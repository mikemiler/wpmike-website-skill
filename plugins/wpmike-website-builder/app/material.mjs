// Everything the user hands over, sorted into material/: photos, logo, texts, other. Originals are copied, never moved or changed.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { basename, dirname, extname, join, relative, resolve } from 'node:path';
import { findChrome } from './chrome.mjs';
import { contactSheets, toJpeg } from './photo.mjs';

const PHOTO = /\.(jpe?g|png|webp|gif|avif|heic|heif|tiff?)$/i;
const DRAWN = /\.(svg|ai|eps)$/i;
const TEXT = /\.(pdf|docx?|rtf|odt|txt|md|html?|csv|xlsx?|pptx?|pages|numbers|key|eml)$/i;
const CONVERT = /\.(docx?|rtf|odt|html?)$/i; // macOS turns these into plain text
const PROJECT = new Set(['material', 'docs', 'drafts', 'site', 'design', 'versions', 'history', 'export', 'website.json', 'hosting.json', 'AGENTS.md', 'CLAUDE.md']);
const MAX_FILES = 400;

export const area = (name) => (DRAWN.test(name) || (PHOTO.test(name) && /logo|signet/i.test(name)) ? 'logo' : PHOTO.test(name) ? 'photos' : TEXT.test(name) ? 'texts' : 'other');

function collect(path, root, out = []) {
  const info = lstatSync(path), name = basename(path);
  if (info.isSymbolicLink() || (name.startsWith('.') && path !== root)) return out;
  if (!info.isDirectory()) { out.push(path); return out; }
  if (/\.(app|photoslibrary)$/i.test(name) || name === 'node_modules' || name === '__MACOSX') return out;
  if (path !== root && existsSync(join(path, 'website.json'))) return out; // another website
  // Pages documents can be folders
  if (/\.(pages|numbers|key|rtfd)$/i.test(name)) { out.push(path); return out; }
  for (const f of readdirSync(path)) {
    if (path === root && PROJECT.has(f)) continue;
    collect(join(path, f), root, out);
    if (out.length > MAX_FILES) throw new Error(`There are more than ${MAX_FILES} files in it. Name the files or the folder that belong to the website.`);
  }
  return out;
}

/** Everything in material/, for the dashboard and the overview. */
export function materials(root) {
  const base = join(root, 'material');
  if (!existsSync(base)) return [];
  return readdirSync(base, { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && !f.name.startsWith('.'))
    .map((f) => { const path = join(f.parentPath, f.name), name = relative(base, path).split('\\').join('/'); return { name, area: name.split('/')[0], size: statSync(path).size }; })
    .filter((f) => ['photos', 'logo', 'texts', 'other', 'old-website'].includes(f.area) && !/^texts\/plain\//.test(f.name)).sort((a, b) => a.name.localeCompare(b.name));
}

/** Files nobody has read yet: whoever reads the material names every file once in docs/material.md (or material-1.md and so on). */
export function unread(root) {
  const docs = join(root, 'docs'), notes = (existsSync(docs) ? readdirSync(docs) : []).filter((f) => /^material.*\.md$/.test(f)).map((f) => readFileSync(join(docs, f), 'utf8').normalize('NFC')).join('\n');
  return materials(root).map((f) => f.name).filter((name) => !notes.includes(basename(name).normalize('NFC')));
}

/** Copies files into the right folder. Returns [{ name, from, note }], name relative to material/. The same file twice is taken once. */
export function addFiles(root, paths) {
  const result = [];
  for (const given of paths) {
    const path = resolve(given);
    if (!existsSync(path)) { result.push({ from: given, error: 'not found' }); continue; }
    if ([homedir(), join(homedir(), 'Desktop'), join(homedir(), 'Documents'), join(homedir(), 'Downloads')].includes(path)) throw new Error(`${given} holds many other things too. Name the files or the folder that belong to the website.`);
    for (const file of collect(path, root)) result.push(...addFile(root, file));
  }
  return result;
}

function addFile(root, file) {
  if (extname(file).toLowerCase() === '.zip') return unpack(root, file);
  const info = statSync(file), folder = area(file);
  if (info.isDirectory()) return [{ from: file, error: 'this kind of file cannot be read. Ask the user to save it as PDF' }];
  const raw = /\.(heic|heif|tiff?)$/i.test(file) && process.platform === 'darwin';
  let name = basename(file).normalize('NFC').replace(/[\\/:*?"<>|#%]+/g, '-');
  if (raw) name = name.replace(/\.[^.]+$/, '.jpg');
  const dir = join(root, 'material', folder), ext = extname(name), stem = name.slice(0, name.length - ext.length);
  mkdirSync(dir, { recursive: true });
  for (let n = 2; existsSync(join(dir, name)); n++) {
    if (!raw && statSync(join(dir, name)).size === info.size && readFileSync(join(dir, name)).equals(readFileSync(file))) return [{ name: `${folder}/${name}`, from: file, known: true }];
    name = `${stem}-${n}${ext}`;
  }
  try { if (raw) toJpeg(file, join(dir, name)); else copyFileSync(file, join(dir, name)); } catch { return [{ from: file, error: 'could not be read' }]; }
  const entry = { name: `${folder}/${name}`, from: file };
  if (CONVERT.test(name) && process.platform === 'darwin') {
    const plain = `texts/plain/${name}.txt`;
    mkdirSync(join(dir, 'plain'), { recursive: true });
    try { execFileSync('textutil', ['-convert', 'txt', '-encoding', 'UTF-8', join(dir, name), '-output', join(root, 'material', plain)], { stdio: 'ignore' }); entry.plain = plain; } catch { entry.note = 'the text could not be taken out, ask for a PDF'; }
  } else if (/\.(xlsx?|pptx?|pages|numbers|key|ai|eps)$/i.test(name)) entry.note = 'you cannot read this format, ask for a PDF if it matters';
  return [entry];
}

function unpack(root, file) {
  const dir = mkdtempSync(join(tmpdir(), 'website-zip-'));
  try {
    execFileSync('tar', ['-xf', file, '-C', dir], { stdio: 'ignore' });
    return collect(dir, null).flatMap((f) => addFile(root, f)).map((e) => ({ ...e, from: `${file} > ${basename(e.from)}` }));
  } catch (e) { return [{ from: file, error: /more than/.test(e.message) ? e.message : 'the ZIP could not be opened' }]; } finally { rmSync(dir, { recursive: true, force: true }); }
}

/** One picture with all photos, so that the agent sees what is there without opening every single one. */
export function overview(root) {
  const files = materials(root).filter((f) => ['photos', 'logo'].includes(f.area) && !/\.(ai|eps)$/i.test(f.name)).map((f) => ({ path: join(root, 'material', f.name), name: f.name.split('/').slice(1).join('/') }));
  if (!files.length || !findChrome()) return [];
  for (const f of readdirSync(join(root, 'material'))) if (/^overview-\d+\.png$/.test(f)) rmSync(join(root, 'material', f));
  return contactSheets(files, join(root, 'material'));
}

// ---------------------------------------------------------------- The user's existing website

const words = (html) => html.replace(/<(script|style|noscript|svg)\b[\s\S]*?<\/\1\s*>|<!--[\s\S]*?-->/gi, ' ')
  .replace(/<h([1-6])\b[^>]*>/gi, (_, n) => `\n\n${'#'.repeat(n)} `).replace(/<li\b[^>]*>/gi, '\n- ').replace(/<\/(p|div|section|li|h\d|tr|address)>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&([aouAOU])uml;/g, (_, c) => ({ a: 'ä', o: 'ö', u: 'ü', A: 'Ä', O: 'Ö', U: 'Ü' }[c])).replace(/&szlig;/g, 'ß')
  .split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();

/** Texts and larger pictures of the user's own old website: up to 12 pages and 40 pictures. */
export async function readOldWebsite(root, address) {
  const start = new URL(/^https?:/i.test(address) ? address : `https://${address}`), host = start.host.replace(/^www\./, '');
  const get = (url) => fetch(url, { signal: AbortSignal.timeout(20_000), headers: { 'user-agent': 'Mozilla/5.0 (website import by its owner)' } });
  const queue = [start.href], seen = new Set(queue), pictures = new Set(), pages = [];
  const dir = join(root, 'material', 'old-website');
  mkdirSync(dir, { recursive: true });
  while (queue.length && pages.length < 12) {
    const url = queue.shift(), res = await get(url).catch(() => null);
    if (!res?.ok || !/html/.test(res.headers.get('content-type') ?? '')) { if (url === start.href) throw new Error(`The website could not be opened${res ? ` (HTTP ${res.status})` : ''}. Use your own tool to read it, or ask for the texts.`); continue; }
    const html = await res.text(), base = new URL(res.url);
    const name = `${base.pathname.replace(/^\/|\/$/g, '').replace(/\.\w+$/, '').replace(/[^\w-]+/g, '-') || 'start'}.md`;
    const title = words(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '');
    writeFileSync(join(dir, name), `Address: ${base.href}\nTitle: ${title}\nDescription: ${html.match(/<meta[^>]+name="description"[^>]+content="([^"]*)"/i)?.[1] ?? ''}\n\n${words(html.replace(/<head[\s\S]*?<\/head>/i, ''))}\n`);
    pages.push(name);
    for (const m of html.matchAll(/<a\b[^>]*\shref="([^"#]+)/gi)) {
      try { const link = new URL(m[1].replace(/&amp;/g, '&'), base); link.hash = ''; link.search = ''; if (link.host.replace(/^www\./, '') === host && /^https?:$/.test(link.protocol) && !/\.(pdf|jpe?g|png|webp|zip)$/i.test(link.pathname) && !seen.has(link.href)) { seen.add(link.href); queue.push(link.href); } } catch { /* not an address */ }
    }
    for (const m of html.matchAll(/<img\b[^>]*?\s(?:data-src|src)="([^"]+)"/gi)) { try { const u = new URL(m[1].replace(/&amp;/g, '&'), base); if (/^https?:$/.test(u.protocol)) pictures.add(u.href); } catch { /* not an address */ } }
  }
  const tmp = mkdtempSync(join(tmpdir(), 'website-old-')), files = [];
  try {
    for (const url of [...pictures].slice(0, 60)) {
      const res = await get(url).catch(() => null);
      if (!res?.ok || files.length >= 40) continue;
      const bytes = Buffer.from(await res.arrayBuffer()), type = (res.headers.get('content-type') ?? '').match(/image\/(jpeg|png|webp|svg|gif|avif)/)?.[1];
      const logo = /logo/i.test(url);
      if (!type || (bytes.length < 15_000 && !logo)) continue; // icons
      const file = join(tmp, `${decodeURIComponent(new URL(url).pathname.split('/').pop()).replace(/\.\w+$/, '').replace(/[^\p{L}\d_-]+/gu, '-') || 'photo'}.${type === 'jpeg' ? 'jpg' : type}`);
      writeFileSync(file, bytes);
      files.push(file);
    }
    return { pages: pages.map((p) => `old-website/${p}`), photos: files.length ? addFiles(root, files) : [] };
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
