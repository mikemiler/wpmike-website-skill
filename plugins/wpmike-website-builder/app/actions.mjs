// What the user can do in the dashboard with one website. Everything is finished right here, nothing waits for an AI.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { openHistory } from './changes.mjs';
import { editImage, editText, norm } from './edit.mjs';
import { fontNeeded } from './fonts.mjs';
import { connected, needsAddress, needsPicture, protect, publishDraft, refresh, share, versions } from './hosting.mjs';
import { readJson } from './home.mjs';
import { inTemp, toJpeg } from './photo.mjs';
import { compare, lookAgain } from './online.mjs';
import { htmlFiles, website } from './projects.mjs';
import { afterUpload, beforeUpload, deleteVersion, keepLive, nameVersion, saveVersion, useVersion } from './versions.mjs';

const IMAGE_START = { webp: /^RIFF....WEBP/s, jpg: /^\xff\xd8\xff/, png: /^\x89PNG/ };
const clean = (value, max) => String(value ?? '').replace(/\r/g, '').trim().slice(0, max);
const index = (value) => { if (!Number.isInteger(value) || value < 0) throw new Error('bad position'); return value; };
const sources = (root) => Object.fromEntries(htmlFiles(root).map((f) => [f, readFileSync(join(root, 'site', f), 'utf8')]));

/** Returns false when the place cannot be changed by hand. Then nothing is written. */
export function text(root, data) {
  const value = clean(data.text, 2000);
  if (!value) throw new Error('empty');
  const edits = editText(sources(root), { page: data.page, tag: data.tag, index: index(data.index), node: data.node === null ? null : index(data.node), old: data.old, text: value });
  if (!edits) return false;
  openHistory(root).apply({ by: 'user', kind: 'text', page: data.page, where: clean(data.where, 80), old: norm(data.old), label: norm(value) }, edits);
  return true;
}

/** The style sheet the page uses: style.css, or the last one of its own. */
export function styleSheet(root, html) {
  const own = [...String(html).matchAll(/<link\b[^>]*\shref="([\w-]+\.css)"/gi)].map((m) => m[1]).filter((f) => existsSync(join(root, 'site', f)));
  const file = own.includes('style.css') ? 'style.css' : own.at(-1);
  return file ? { file, text: readFileSync(join(root, 'site', file), 'utf8') } : null;
}

const between = (value, min, max) => { if (!Number.isFinite(value) || value < min || value > max) throw new Error('bad view'); return Math.round(value * 100) / 100; };
function cleanView({ fit, x, y, zoom, shape }) {
  if (!['cover', 'contain', 'fill'].includes(fit)) throw new Error('bad view');
  return { fit, x: between(x, 0, 100), y: between(y, 0, 100), zoom: between(zoom, 1, 10), shape: shape && `${between(shape[0], 1, 20000)} / ${between(shape[1], 1, 20000)}` };
}

/** Photos of an iPhone (HEIC) as JPEG, because most browsers cannot read them. */
export const readable = (root, { data }) => inTemp((dir) => {
  const from = join(dir, 'photo.heic'), to = join(dir, 'photo.jpg'), bytes = Buffer.from(String(data), 'base64');
  if (process.platform !== 'darwin' || !/^....ftyp(hei|hev|mif|msf)/s.test(bytes.subarray(0, 12).toString('latin1'))) throw new Error('not a picture');
  writeFileSync(from, bytes);
  toJpeg(from, to);
  return { data: readFileSync(to).toString('base64') };
});

/** A new picture for the website: { name, bytes }. A readable file name helps search engines, and no existing file is replaced, so that undo works. */
export function newPicture(root, title, data) {
  const bytes = Buffer.from(String(data), 'base64');
  const type = Object.keys(IMAGE_START).find((t) => IMAGE_START[t].test(bytes.subarray(0, 12).toString('latin1')));
  if (!type) throw new Error('not a picture');
  return { name: freeName(root, title, type), bytes };
}
export function freeName(root, title, type) {
  const base = norm(title).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').normalize('NFKD').replace(/[^a-z0-9]+/g, '-').slice(0, 50).replace(/^-|-$/g, '') || 'image';
  let name = `images/${base}.${type}`;
  for (let n = 2; existsSync(join(root, 'site', name)); n++) name = `images/${base}-${n}.${type}`;
  return name;
}

export function image(root, data) {
  const alt = norm(data.alt).slice(0, 200);
  let picture = null;
  const added = {};
  if (data.file) {
    const { name, bytes } = newPicture(root, alt || data.file.name, data.file.data);
    picture = { src: name, width: index(data.file.width), height: index(data.file.height) };
    added[name] = bytes;
  }
  const pages = sources(root), css = data.view ? styleSheet(root, pages[data.page]) : null, view = css && cleanView(data.view);
  if (data.view && !css && !data.file) return false;
  const edits = editImage(pages, { page: data.page, index: index(data.index), src: data.src, alt }, picture, view, css);
  if (!edits) return false;
  if (picture && data.original) { // the website gets the part, the whole picture stays here, so that the user can zoom out again
    const keep = join(root, 'history', 'originals');
    mkdirSync(keep, { recursive: true });
    writeFileSync(join(keep, basename(picture.src)), Buffer.from(String(data.original), 'base64'));
  }
  openHistory(root).apply({ by: 'user', kind: 'image', page: data.page, where: clean(data.where, 80), old: data.src, src: picture?.src ?? data.src, label: alt, ...(view && { view: view.fit }) }, edits, added);
  return true;
}

export const undo = (root, { id }) => !fontNeeded(root, id) && openHistory(root).undo(id);

export const version = {
  save: (root, { name }) => { const { number, known } = saveVersion(root, name); return { number, known }; },
  use: (root, { number }) => { const { saved } = useVersion(root, number, 'user'); return { saved: saved?.number ?? null }; },
  name: (root, { number, name }) => { nameVersion(root, number, name); },
  delete: (root, { number }) => { deleteVersion(root, number); },
};

// ---------------------------------------------------------------- Going online, runs in the background

const jobs = new Map(); // root: { kind, step, error, done }
export const job = (root) => { const now = jobs.get(root), j = now?.quiet ?? now; return j ? { kind: j.kind, step: j.step, error: j.error, done: j.done } : null; };
export const busy = () => [...jobs.values()].some((j) => j.step);

function run(root, kind, work, auto = false) {
  const before = jobs.get(root);
  if (before?.step && !before.auto) throw new Error('already running');
  if (!connected()) throw new Error('not connected');
  if (!htmlFiles(root).length) throw new Error('There is no website yet.');
  const state = { kind, step: 'pack', error: null, done: false, auto };
  jobs.set(root, state);
  // Something the dashboard does on its own never stops the user, it is only finished first
  state.end = Promise.resolve(before?.end).then(() => work((step) => { state.step = step; })).then(() => { state.done = true; }, (e) => { state.error = e.message; }).finally(() => { state.step = null; });
}

const wish = (value) => (typeof value === 'boolean' ? value : undefined);
const locked = (root) => { const h = readJson(join(root, 'hosting.json')); return !!(h?.site?.protected ?? h?.protect); };

async function upload(root, { target = null, pass } = {}, onStep, log = true) {
  const { name, language } = website(root);
  const history = openHistory(root), covers = history.newest(), had = locked(root);
  beforeUpload(root);
  const result = await share(root, { name: name || 'Website', language, covers, target, locked: pass }, onStep);
  afterUpload(root, (result.site.draft ?? result.site.live)?.version ?? null, covers);
  if (result.site.protected !== had) history.append({ by: 'user', kind: 'protect', on: result.site.protected, label: '' });
  if (log) history.append({ by: 'user', kind: 'share', label: '', url: (result.site.draft ?? result.site.live)?.url ?? '', covers });
  return result;
}

/** A link for friends. protect: with a password or without, otherwise it stays as it is. */
export function shareSite(root, { target, protect: pass } = {}) {
  run(root, 'share', (onStep) => upload(root, { target: /^[0-9a-f-]{36}$/.test(target ?? '') ? target : null, pass: wish(pass) }, onStep));
  const first = jobs.get(root);
  first.end.then(() => { // the link works already. Now that its address is known, the same website goes up once more, for the picture in messengers
    if (jobs.get(root) !== first || first.error || !needsPicture(readJson(join(root, 'hosting.json'))) || !Object.values(sources(root)).some((html) => /og:image"/.test(html))) return;
    run(root, 'share', (onStep) => upload(root, {}, onStep, false), true);
    jobs.get(root).quiet = first;
  }).catch(() => {});
}

async function setProtection(root, on, by) {
  const had = locked(root);
  await protect(root, on);
  if (had === on) return;
  const history = openHistory(root);
  history.newest(); // changes that nobody has logged yet come first, a newer entry would hide them
  history.append({ by, kind: 'protect', on, label: '' });
}

/** The password for visitors. It is no change of the website, so nothing is uploaded. */
export async function password(root, { on, by }) {
  if (typeof on !== 'boolean') throw new Error('on or off');
  const now = jobs.get(root);
  if (now?.step && !now.auto) throw new Error('already running');
  await now?.end;
  await setProtection(root, on, by === 'agent' ? 'agent' : 'user');
  compare(root).catch(() => {}); // like a visitor, with or without the password
}

/** Only with a plan. Uploads first if something has changed since the last draft. */
export const goLive = (root, { protect: pass } = {}, auto = false) => run(root, 'live', async (onStep) => {
  if (wish(pass)) await setProtection(root, true, 'user'); // first, so that nobody sees the new version without it
  const history = openHistory(root), hosting = readJson(join(root, 'hosting.json')), before = versions(hosting);
  if (before.shared === null || history.since(before.shared).length || needsAddress(hosting)) await upload(root, {}, onStep);
  onStep('live');
  const result = await publishDraft(root);
  if (wish(pass) === false && result.site.protected) await setProtection(root, false, 'user');
  history.append({ by: 'user', kind: 'publish', label: '', url: result.site.live?.url ?? '', covers: versions(result).live ?? 0 });
  keepLive(root, versions(result).live ?? 0);
  onStep('look');
  await compare(root).catch(() => null); // it is live, whatever this finds
}, auto);

const settled = new Set();
/** Asks how things are online. Right after the user chose a plan or a domain, the same website is uploaded once more with its final address in it. */
export async function look(root) {
  const hosting = await refresh(root);
  keepLive(root, versions(hosting).live ?? 0);
  lookAgain(root);
  if (!needsAddress(hosting) || hosting.site.draft || hosting.site.live.review || jobs.get(root)?.step) return true;
  const once = `${root} ${hosting.site.live.url}`;
  if (settled.has(once) || openHistory(root).since(versions(hosting).live).length) return true; // changes only go live when the user says so
  settled.add(once);
  goLive(root, {}, true);
  return true;
}
