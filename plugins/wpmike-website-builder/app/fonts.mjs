// The fonts a website can use: the built-in ones (fonts.css), any Google font and the fonts of the user. All of them lie next to the website:
// a Google font is loaded once, by this computer. Visitors never contact Google.
// design/fonts/<family>/  the font files, their licence and fonts.css: a first line with the value for tokens.css, then one line for each file
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openHistory } from './changes.mjs';
import { parseTokens } from './check.mjs';
import { slug, website } from './projects.mjs';
import { readFont } from './sfnt.mjs';

const APP = dirname(fileURLToPath(import.meta.url));
const KINDS = { serif: ['Fraunces', 'Playfair Display', 'Lora', 'DM Serif Display', 'Roboto Slab', 'Besley', 'Platypi', 'Vollkorn', 'Literata', 'Cardo'], monospace: ['IBM Plex Mono', 'JetBrains Mono'], cursive: ['Amatic SC'] };
const TOKENS = { headings: '--font-heading', texts: '--font-body' };

/** code and values are for the dashboard, which says it in the user's language. */
const fail = (code, message, values = {}) => { throw Object.assign(new Error(message), { font: { problem: code, ...values } }); };

// ---------------------------------------------------------------- What is there

const folder = (root, ...parts) => join(root, 'design', 'fonts', ...parts);
const faces = (css) => css.split('\n').filter((l) => l.startsWith('@font-face'));
const familyOf = (face) => face.match(/font-family: "([^"]+)"/)[1];
const fileOf = (face) => face.match(/url\("([^"]+)"\)/)[1];
const weightOf = (face) => face.match(/font-weight: (\d+)(?: (\d+))?/).slice(1).filter(Boolean).map(Number);
const builtIn = () => faces(readFileSync(join(APP, 'fonts.css'), 'utf8'));
const added = (root) => (existsSync(folder(root)) ? readdirSync(folder(root)).sort() : []).map((d) => folder(root, d, 'fonts.css')).filter(existsSync).map((f) => readFileSync(f, 'utf8'));
const family = (lines, value, from) => ({ name: familyOf(lines[0]), value, from, weights: [...new Set(lines.map((l) => weightOf(l).join(' ')))].map((w) => w.split(' ').map(Number)), italic: lines.some((l) => l.includes('font-style: italic')) });

/** Every font the website can use, the added ones first. value: what belongs into tokens.css, from: built-in, google or own. */
export function fontList(root) {
  const own = added(root).map((css) => family(faces(css), css.match(/^\/\* (".+?", [a-z-]+)/)[1], css.includes('from Google Fonts') ? 'google' : 'own')), names = new Map();
  for (const l of builtIn()) names.set(familyOf(l), [...(names.get(familyOf(l)) ?? []), l]);
  return [...own, ...[...names].map(([name, lines]) => family(lines, `"${name}", ${Object.keys(KINDS).find((k) => KINDS[k].includes(name)) ?? 'sans-serif'}`, 'built-in'))];
}

/** fonts.css of a website or an example while it is made: everything there is. The browser only loads what a page uses. */
export const fontsCss = (root) => `${[...builtIn(), ...added(root).flatMap(faces)].join('\n')}\n`;

/** The file behind "fonts/<...>" in fonts.css: added fonts have a folder each, the built-in ones lie side by side. */
export const fontPlace = (root, path) => (path.split('/').length > 2 ? [join(root, 'design'), path] : [APP, path]);

const names = (value) => String(value ?? '').split(',').map((n) => n.trim().replace(/^["']|["']$/g, ''));

function inUse(root, name) {
  const file = join(root, 'site', 'tokens.css');
  return existsSync(file) && Object.entries(parseTokens(readFileSync(file, 'utf8'))).some(([k, v]) => k.startsWith('--font-') && names(v).includes(name));
}

/** Puts the fonts that tokens.css uses into a packed website, with their licences: these ask to travel with the font. */
export function packFonts(root, out) {
  const tokens = parseTokens(readFileSync(join(out, 'tokens.css'), 'utf8')), used = Object.entries(tokens).filter(([k]) => k.startsWith('--font-')).flatMap(([, v]) => names(v));
  const lines = faces(fontsCss(root)).filter((l) => used.includes(familyOf(l)));
  mkdirSync(join(out, 'fonts'), { recursive: true });
  writeFileSync(join(out, 'fonts.css'), `${lines.join('\n')}\n`);
  const copy = (file) => { const [base, path] = fontPlace(root, file); mkdirSync(dirname(join(out, file)), { recursive: true }); writeFileSync(join(out, file), readFileSync(join(base, path))); };
  for (const file of lines.map(fileOf)) copy(file);
  for (const dir of new Set(lines.map((l) => dirname(fileOf(l))))) {
    const [base, path] = fontPlace(root, `${dir}/x`);
    for (const f of readdirSync(dirname(join(base, path)))) if (f.endsWith('.txt')) copy(`${dir}/${f}`);
  }
}

// ---------------------------------------------------------------- Google fonts

const SOURCES = ['fonts.google.com', 'fonts.googleapis.com', 'fonts.gstatic.com', 'raw.githubusercontent.com'];
const BROWSER = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'; // others get older and larger files
const LICENCES = [['ofl', 'OFL.txt', 'SIL Open Font License'], ['apache', 'LICENSE.txt', 'Apache License'], ['ufl', 'UFL.txt', 'Ubuntu Font Licence'], ['ufl', 'LICENCE.txt', 'Ubuntu Font Licence']];
const SCRIPTS = { ru: 'cyrillic', uk: 'cyrillic', bg: 'cyrillic', sr: 'cyrillic', mk: 'cyrillic', be: 'cyrillic', kk: 'cyrillic', el: 'greek', vi: 'vietnamese', he: 'hebrew', ar: 'arabic', fa: 'arabic', ur: 'arabic', hi: 'devanagari', mr: 'devanagari', ne: 'devanagari', bn: 'bengali', ta: 'tamil', th: 'thai', ka: 'georgian', hy: 'armenian', ja: 'japanese', ko: 'korean', zh: 'chinese' };
const MB = 1024 * 1024;

/** null: not there. */
async function load(url, max) {
  const { protocol, host, pathname, search } = new URL(url), test = process.env.WPMIKE_FONTS_URL; // the variable is for tests
  if (protocol !== 'https:' || !SOURCES.includes(host)) throw new Error(`Not a place for fonts: ${host}`);
  let status = '';
  try {
    const res = await fetch(test ? `${test}/${host}${pathname}${search}` : url, { redirect: 'error', headers: { 'user-agent': BROWSER }, signal: AbortSignal.timeout(30_000) });
    if (res.status === 404) return null;
    status = ` (HTTP ${res.status})`;
    if (res.ok) {
      const chunks = [];
      let size = 0;
      for await (const chunk of res.body) { size += chunk.length; if (size > max) break; chunks.push(chunk); }
      if (size <= max) return Buffer.concat(chunks);
      status = ' (the file is too large)';
    }
  } catch { /* no connection, too slow, cut off */ }
  return fail('offline', `${host} did not answer as expected${status}. Is the computer online? In ChatGPT this command has to run outside of the sandbox. Nothing was changed.`);
}

/** The families in a name, a link to a font or a piece of code that Google Fonts gives out. */
function wanted(input) {
  const text = String(input ?? '').trim().slice(0, 5000).replace(/&amp;/g, '&');
  if (/^[\p{L}\d][\p{L}\d ]*$/u.test(text)) return [text.replace(/ +/g, ' ')];
  const found = [];
  for (const [link] of text.matchAll(/(?<![\w.-])(?:https?:)?(?:\/\/)?fonts\.(?:google|googleapis)\.com\/[^\s"'<>()]+/gi)) {
    let url;
    try { url = new URL(link.replace(/^(?:https?:)?(?:\/\/)?/i, 'https://')); } catch { continue; }
    const page = url.pathname.match(/\/specimen\/([^/]+)/)?.[1];
    if (page) try { found.push(decodeURIComponent(page.replace(/\+/g, ' '))); } catch { /* a broken link */ }
    for (const key of ['family', 'selection.family']) for (const list of url.searchParams.getAll(key)) found.push(...list.split('|').map((f) => f.split(':')[0]));
  }
  const list = [...new Set(found.map((f) => f.trim()).filter((f) => /^[\p{L}\d][\p{L}\d ]*$/u.test(f)))];
  return list.length ? list : fail('link', 'This is neither the name of a font nor a link to one. The user opens the font on https://fonts.google.com and copies its name or the address of that page, for example https://fonts.google.com/specimen/Nunito+Sans');
}

const plain = (name) => name.toLowerCase().replace(/ /g, '');
/** The three names that share the most pairs of letters with the wanted one. */
function similar(all, name) {
  const pairs = (s) => new Set(Array.from({ length: Math.max(0, s.length - 1) }, (_, i) => s.slice(i, i + 2))), a = pairs(plain(name));
  return all.map((n) => { const b = pairs(plain(n)); return [n, (2 * [...a].filter((p) => b.has(p)).length) / (a.size + b.size || 1)]; }).filter(([, s]) => s > 0.45).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([n]) => n);
}

/** What to order: the whole range of weights if the family has one, otherwise the weights nearest to normal, half bold, bold and black. Italic letters for running text only. */
function order({ family: name, fonts, axes = [] }) {
  const range = axes.find((a) => a.tag === 'wght'), upright = Object.keys(fonts).filter((k) => !k.endsWith('i')).map(Number), italic = Object.keys(fonts).filter((k) => k.endsWith('i')).map(parseFloat);
  const near = (list, goals) => (list.length ? [...new Set(goals.map((g) => list.reduce((a, b) => (Math.abs(b - g) < Math.abs(a - g) ? b : a))))].sort((a, b) => a - b) : []);
  const pick = (list, goals) => (range && list.length ? [`${range.min}..${range.max}`] : near(list, goals));
  const [normal, slanted] = [pick(upright, [400, 600, 700, 900]), pick(italic, [400])];
  const what = slanted.length ? `ital,wght@${[...normal.map((w) => `0,${w}`), ...slanted.map((w) => `1,${w}`)].join(';')}` : `wght@${normal.join(';')}`;
  return `https://fonts.googleapis.com/css2?family=${encodeURIComponent(name).replace(/%20/g, '+')}:${what}&display=swap`;
}

async function licence(name) {
  for (const [dir, file, title] of LICENCES) {
    const text = await load(`https://raw.githubusercontent.com/google/fonts/main/${dir}/${plain(name)}/${file}`, MB);
    if (text && new RegExp(title.replace(/ /g, '\\s+'), 'i').test(text)) return { file, title, text };
  }
  return fail('licence', `No free licence was found for "${name}", so it was not loaded. Choose another font.`, { name });
}

async function download(entry, language) {
  const { file, title, text } = await licence(entry.family), script = SCRIPTS[language], many = ['japanese', 'korean', 'chinese'].includes(script); // these come in a hundred numbered parts
  const css = String(await load(order(entry), 2 * MB)), parts = [];
  for (const [, label, rules] of css.matchAll(/\/\* ([^*]+) \*\/\s*@font-face \{([^}]*)\}/g)) {
    if (!(/^(latin|latin-ext|fallback)$/.test(label) || (script && label.startsWith(script)) || (many && /^\[\d+\]$/.test(label)))) continue;
    const get = (rule) => rules.match(new RegExp(`${rule}: ([^;]+);`))?.[1].trim(), italic = get('font-style') === 'italic', weight = get('font-weight'), url = rules.match(/url\((https:[^)]+)\)/)?.[1], range = get('unicode-range');
    if (!url || !/^\d+( \d+)?$/.test(weight) || (range && !/^[U+0-9A-F?, -]+$/i.test(range))) continue;
    parts.push({ url, italic, weight, range, file: `${slug(entry.family)}-${label.replace(/\W/g, (c) => (c === '-' ? c : ''))}-${weight.replace(' ', '-')}${italic ? '-italic' : ''}.woff2` });
  }
  if (!parts.length || parts.length > 500) fail('letters', `"${entry.family}" has no letters for this website. Choose another font.`, { name: entry.family });
  const todo = [...parts];
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (let p = todo.shift(); p; p = todo.shift()) {
      p.bytes = await load(p.url, 3 * MB);
      if (!p.bytes || readFont(p.bytes)?.type !== 'woff2') { todo.length = 0; fail('offline', 'Google did not send a font file. Try again later. Nothing was changed.'); }
    }
  }));
  const kind = { Serif: 'serif', 'Sans Serif': 'sans-serif', Monospace: 'monospace', Handwriting: 'cursive' }[entry.category] ?? (/^(Slab )?Serif$/.test(entry.stroke) ? 'serif' : 'sans-serif');
  return { name: entry.family, kind, about: `from Google Fonts, ${title}, see ${file}`, parts, texts: { [file]: text }, lacks: script && !entry.subsets.some((s) => s.startsWith(script)) ? script : null };
}

/** nameOrLink: "Nunito Sans", a link to a font or the code of Google Fonts, also with several families. Returns the fonts as in fontList. by: who gets the entry in the history. */
export async function addGoogleFont(root, nameOrLink, by = null) {
  const here = () => fontList(root), find = (list, name, key = 'name') => list.find((f) => plain(f[key]) === plain(name)), result = wanted(nameOrLink), missing = result.filter((n) => !find(here(), n));
  const lacks = {};
  if (missing.length) {
    const list = String(await load('https://fonts.google.com/metadata/fonts', 20 * MB));
    let all = [];
    try { all = JSON.parse(list.slice(list.indexOf('{'))).familyMetadataList; } catch { fail('offline', 'The list of Google Fonts could not be read. Try again later. Nothing was changed.'); }
    const loaded = [];
    for (const name of missing) {
      const entry = find(all, name, 'family'), others = entry ? [] : similar(all.map((f) => f.family), name);
      if (!entry) fail('unknown', `Google Fonts has no font "${name}".${others.length ? ` Similar names: ${others.join(', ')}` : ''}`, { name, others });
      loaded.push(entry);
    }
    const language = String(website(root).language).toLowerCase().split('-')[0], fonts = [];
    for (const entry of loaded) fonts.push(await download(entry, language));
    store(root, fonts, by);
    for (const f of fonts) lacks[f.name] = f.lacks;
  }
  return result.map((n) => find(here(), n)).map((f) => ({ ...f, lacks: lacks[f.name] ?? null }));
}

/** Writes the files, fonts.css last: only then the font counts as there. */
function store(root, fonts, by) {
  const history = by && openHistory(root);
  if (by) history.record({ by: 'agent', kind: 'work', label: '' }); // what somebody else did meanwhile stays an own entry
  for (const { name, kind, about, parts, texts = {}, keep = [] } of fonts) {
    const dir = slug(name);
    mkdirSync(folder(root, dir), { recursive: true });
    for (const p of parts) writeFileSync(folder(root, dir, p.file), p.bytes);
    for (const [file, text] of Object.entries(texts)) writeFileSync(folder(root, dir, file), text);
    const lines = parts.map((p) => `@font-face { font-family: "${name}"; src: url("fonts/${dir}/${p.file}") format("${p.format ?? 'woff2'}"); font-weight: ${p.weight};${p.italic ? ' font-style: italic;' : ''} font-display: swap;${p.range ? ` unicode-range: ${p.range};` : ''} }`);
    writeFileSync(folder(root, dir, 'fonts.css'), `/* "${name}", ${kind}: ${about} */\n${[...keep, ...lines].join('\n')}\n`);
  }
  if (by) history.record({ by, kind: 'fontadd', label: fonts.map((f) => f.name).join(', '), ...(fonts.some((f) => inUse(root, f.name)) && { used: true }) }); // more files of a font that visitors see already
}

// ---------------------------------------------------------------- Fonts of the user

const WEIGHTS = [[/thin|hairline/i, 100], [/(extra|ultra)[ _-]?light/i, 200], [/light/i, 300], [/(semi|demi)[ _-]?bold|demi/i, 600], [/(extra|ultra)[ _-]?bold|heavy/i, 800], [/bold/i, 700], [/black/i, 900], [/medium/i, 500], [/regular|normal|book|roman/i, 400]];
const FORMATS = ['woff2', 'woff', 'truetype', 'opentype']; // the best one first

/** Files of the user, as they are: paths or { name, bytes }. Without a name the fonts are called what their files say. They need the right to use them on a website. */
export function addOwnFont(root, files, name = null, by = null) {
  const families = new Map(), taken = fontList(root);
  for (const given of files) {
    const { name: from, bytes } = typeof given === 'string' ? { name: basename(given), bytes: existsSync(given) ? readFileSync(given) : fail('file', `${given} is not there.`, { name: given }) } : { name: basename(String(given.name)), bytes: given.bytes };
    const font = bytes.length <= 20 * MB ? readFont(bytes) : null, stem = from.replace(/\.\w+$/, '');
    if (!font) fail('file', `${from} is not a font for websites. Possible are woff2, woff, ttf and otf up to 20 MB.`, { name: from });
    const style = stem.match(/[ _-].*/)?.[0] ?? stem; // "Blackmore-Regular" is not black
    // Many files wrongly say 400 inside, then their name counts
    const weight = font.range?.join(' ') ?? String(font.weight && font.weight !== 400 ? font.weight : style.match(/(?<!\d)[1-9]00(?!\d)/)?.[0] ?? WEIGHTS.find(([re]) => re.test(style))?.[1] ?? 400);
    const label = String(name ?? font.family ?? stem.split(/[_-]/)[0]).replace(/[^\p{L}\p{N} _-]/gu, ' ').replace(/ +/g, ' ').trim().slice(0, 60);
    if (!/\p{L}/u.test(label)) fail('file', `Give the font a name: font --own "<name>" ${from}`, { name: from });
    const key = `${weight}${font.italic || /italic|oblique|kursiv/i.test(stem) || /It$/.test(stem) ? ' italic' : ''}`, faceList = families.get(label) ?? families.set(label, { kind: font.kind, faces: new Map() }).get(label), before = faceList.faces.get(key);
    if (!before || FORMATS.indexOf(font.type) <= FORMATS.indexOf(before.format)) faceList.faces.set(key, { weight, italic: key.endsWith('italic'), format: font.type, bytes });
  }
  if (!families.size) fail('file', 'Name the font files of the user.', { name: '' });
  const fonts = [...families].map(([label, { kind, faces: list }]) => {
    const known = taken.find((f) => plain(f.name) === plain(label) || slug(f.name) === slug(label)), title = known?.name ?? label, dir = slug(title);
    if (known && known.from !== 'own') fail('taken', `"${title}" is there already (${known.from}). Use it, or give these files another name.`, { name: title });
    const parts = [...list.values()].map((p) => ({ ...p, file: `${dir}-${p.weight.replace(' ', '-')}${p.italic ? '-italic' : ''}.${{ truetype: 'ttf', opentype: 'otf' }[p.format] ?? p.format}` }));
    // Further files of the same family come on top, the same weight is replaced
    const same = (l) => parts.some((p) => p.weight === weightOf(l).join(' ') && p.italic === l.includes('font-style: italic')), old = known ? faces(readFileSync(folder(root, dir, 'fonts.css'), 'utf8')) : [];
    for (const l of old.filter(same)) rmSync(join(root, 'design', fileOf(l)), { force: true });
    return { name: title, kind, about: 'font of the user, with their own licence', parts, keep: old.filter((l) => !same(l)) };
  });
  store(root, fonts, by);
  return fonts.map((f) => fontList(root).find((x) => x.name === f.name));
}

// ---------------------------------------------------------------- Dashboard

/** Problems are an answer and no failure, the dashboard says them in the user's language. */
const answer = async (work) => { try { return { fonts: (await work()).map((f) => f.name) }; } catch (e) { if (!e.font) throw e; return { ok: false, ...e.font }; } };
export const googleFont = (root, { name }) => answer(() => addGoogleFont(root, name, 'user'));
export const ownFont = (root, { files, allowed }) => answer(() => (allowed === true ? addOwnFont(root, files.slice(0, 30).map((f) => ({ name: f.name, bytes: Buffer.from(String(f.data), 'base64') })), null, 'user') : fail('allowed', 'not allowed')));

/** The user takes a font for the headings or the texts. One entry in the history, also when the headings get another weight because the font does not have the old one. */
export function chooseFont(root, { role, name }) {
  const font = fontList(root).find((f) => f.name === name), token = Object.hasOwn(TOKENS, role) && TOKENS[role], file = join(root, 'site', 'tokens.css');
  if (!font || !token || !existsSync(file)) throw new Error('unknown font');
  const css = readFileSync(file, 'utf8'), clean = css.replace(/\/\*[\s\S]*?\*\//g, (c) => ' '.repeat(c.length)), tokens = parseTokens(css), history = openHistory(root);
  const set = (key, text) => { const m = [...clean.matchAll(new RegExp(`${key}\\s*:\\s*([^;}]+)`, 'g'))].at(-1), start = m.index + m[0].length - m[1].length; return { file: 'tokens.css', start, end: start + m[1].trimEnd().length, text: String(text) }; };
  if (!tokens[token]) return false;
  const edits = [set(token, font.value)], now = +tokens['--weight-heading'];
  let weight;
  if (role === 'headings' && now) {
    const last = history.list().findLast((e) => e.kind === 'font' && e.weight), goal = last?.weight.now === now ? last.weight.goal : now; // a look at a font with one weight must not change the next one
    const near = font.weights.map(([a, b = a]) => Math.min(b, Math.max(a, goal))).reduce((a, b) => (Math.abs(b - goal) < Math.abs(a - goal) ? b : a));
    if (near !== now) edits.push(set('--weight-heading', near));
    weight = { goal, now: near };
  }
  history.apply({ by: 'user', kind: 'font', where: role, old: names(tokens[token])[0], label: name, ...(weight && { weight }) }, edits);
  return true;
}

/** Is this the entry of an added font that the website uses now? Then it cannot be taken back yet. */
export function fontNeeded(root, id) {
  const entry = openHistory(root).list().find((e) => e.id === id && e.kind === 'fontadd');
  return !!entry && entry.label.split(', ').some((n) => inUse(root, n));
}
