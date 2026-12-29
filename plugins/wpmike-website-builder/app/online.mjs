// Going online, before and after: what is still open before visitors come, and whether everything that was packed can be seen on the internet.
// history/online.json: { packed: the newest upload, live: what is live, result: what the last look at the live website found }
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readJson } from './home.mjs';
import { visitor } from './hosting.mjs';
import { describe, htmlFiles } from './projects.mjs';
import { headCode, headOf } from './settings.mjs';

// ---------------------------------------------------------------- Before

const words = (html) => html.replace(/<!--[\s\S]*?-->|<(script|style|svg)\b[\s\S]*?<\/\1>/gi, '').replace(/&shy;|&#173;|&#8209;|\u00ad/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
/** Gaps the agents and people leave in texts. The first ones count anywhere, the others only at the end of a short text, "Danach folgt die Montage" is none. */
const GAPS = [/\[[^\][<>]{2,60}\]|\blorem ipsum\b|\b(?:TODO|TBD|TBA|XXX+)\b|_{4,}|\bPlatzhalter\b|\bplaceholder\b|\bfehl(?:t|en) noch\b|\bstill missing\b|\bbitte (?:ergänzen|eintragen|einsetzen)\b|\b(?:Muster|Beispiel)(?:stra(?:ß|ss)e|weg|stadt|firma|mann|frau)\b|@[\w.-]*\bexample\b/i,
  /^(?!(?:was|wie|wer|dann|danach|darauf|daraufhin|es)\b)(?:\S+\s+){0,6}(?:folg(?:t|en)(?: noch| bald| in Kürze| demnächst)?|(?:wird|werden)(?: noch)? (?:ergänzt|nachgereicht|nachgetragen|eingetragen)|noch (?:offen|unbekannt|nicht bekannt|zu klären)|(?:to|will) follow(?: soon)?|to be (?:added|announced|confirmed)|coming soon)[\s.…!)]*$/i];

/** The first gap of each page: { 'kontakt.html': 'Telefonnummer folgt' } */
export function gaps(root) {
  const found = {};
  for (const file of htmlFiles(root)) {
    const html = words(readFileSync(join(root, 'site', file), 'utf8')), texts = html.slice(Math.max(0, html.search(/<body\b/i))).replace(/<\/?(?:a|b|strong|em|i|span|small|wbr)\b[^>]*>/gi, '').split(/<[^>]*>/).map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
    const gap = texts.map((s) => (GAPS[0].test(s) ? (s.length > 70 ? s.match(GAPS[0])[0] : s) : GAPS[1].test(s) ? s : null)).find(Boolean);
    if (gap) found[file] = gap;
  }
  return found;
}

/** What to look at before everybody can see the website: [{ id, ok, names }]. Nothing here stops the user. */
export function ready(root, d = describe(root)) {
  const german = d.language === 'de', pages = htmlFiles(root), read = (f) => readFileSync(join(root, 'site', f), 'utf8'), title = (f) => d.pages.find((p) => p.file === f)?.title || f;
  const legal = german ? ['impressum.html', 'datenschutz.html'] : ['privacy.html'], missing = legal.filter((f) => !pages.includes(f)), found = gaps(root);
  const lacks = legal.filter((f) => pages.includes(f)).flatMap((f) => { // what cannot be right without: a way to write, a place
    const html = words(read(f)), text = (html.match(/<main\b[\s\S]*<\/main>/i)?.[0] ?? html).replace(/<[^>]*>/g, ' ');
    return [...(/@|\(at\)/.test(text) ? [] : ['mail']), ...(!german || /\b(?:\d{5}|(?!19\d\d|20\d\d)\d{4})\s+\p{Lu}/u.test(text) ? [] : ['place'])]; // postcode and town, no year
  });
  const asked = d.questions.filter((q) => !q.done && /impressum|datenschutz|rechtlich|legal notice|privacy|imprint/i.test(q.text)).map((q) => q.text);
  const form = pages.some((f) => /action="kontakt\.php"/.test(read(f))), known = d.hosting?.site?.form, locked = d.hosting?.site?.protected || d.hosting?.protect, unbuilt = d.pages.filter((p) => !p.built).map((p) => p.title);
  return [
    { id: 'legal', ok: !missing.length && !lacks.length && !asked.length, missing, lacks: [...new Set(lacks)], asked },
    { id: 'gaps', ok: !Object.keys(found).length, names: Object.entries(found).map(([f, text]) => `${title(f)}: „${text}“`) },
    { id: 'check', ok: !d.problems.length, n: d.problems.length },
    ...(unbuilt.length ? [{ id: 'pages', ok: false, names: unbuilt }] : []),
    ...(form ? [{ id: 'form', ok: !known?.found || !!known.recipient, mail: known?.recipient ?? null }] : []),
    ...(locked ? [{ id: 'password', ok: false }] : []),
    ...(locked && !headOf(read('index.html')).hidden ? [] : [{ id: 'google', ok: !headOf(read('index.html')).hidden }]), // it may, but not as long as there is a password
  ];
}

/** The same for the assistant, one line for each open point. */
export const openPoints = (points) => points.filter((p) => !p.ok).map((p) => ({
  legal: () => `legal pages: ${[p.missing.length && `missing ${p.missing.join(', ')}`, p.lacks.length && `without ${p.lacks.map((l) => ({ mail: 'a mail address', place: 'a street and town' }[l])).join(', ')}`, p.asked.length && `open questions: ${p.asked.join(' / ')}`].filter(Boolean).join('; ')}`,
  gaps: () => `gaps in the texts: ${p.names.join(', ')}`, check: () => `${p.n} problems of the check, see status`, pages: () => `planned pages that are not there: ${p.names.join(', ')}`,
  form: () => 'contact form does not send: the mail address of the WP Mike account is not confirmed', google: () => 'THE HOME PAGE IS HIDDEN FROM GOOGLE (noindex), the user switches it on in the dashboard under Settings ("Einstellungen"), pages and Google, home page',
  password: () => 'the password protection is on: visitors need user name and password, Google does not find the website. Is that still wanted? The user switches it in the dashboard',
}[p.id]()));

// ---------------------------------------------------------------- After

const file = (root) => join(root, 'history', 'online.json'), known = (root) => readJson(file(root)) ?? {};
const save = (root, data) => { mkdirSync(join(root, 'history'), { recursive: true }); writeFileSync(file(root), JSON.stringify({ ...known(root), ...data })); };

/** What visitors and Google should get, read from the packed files. */
export function facts(root, dir, redirects) {
  const files = readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name).slice(dir.length + 1).replaceAll('\\', '/')), read = (f) => readFileSync(join(dir, f), 'utf8');
  const pages = files.filter((f) => /^[^/]+\.html$/.test(f) && f !== '404.html' && !/http-equiv="refresh"/.test(read(f)));
  return { pages: Object.fromEntries(pages.map((f) => [f, { ...headOf(read(f)), code: headCode(root, f) }])), redirects, sitemap: files.includes('sitemap.xml') ? read('sitemap.xml') : '', files: files.filter((f) => !f.endsWith('.html') || f.startsWith('embeds/')) };
}
export const packed = (root, version, what) => save(root, { packed: { version, ...what } });

/** What the last look found, for the version that is live now. */
export function lastLook(root, hosting) {
  const { result } = known(root), live = hosting?.site?.paid && hosting.site.live;
  return result && live && result.version === live.version && result.url === live.url ? result : null;
}

const same = (a, b) => String(a ?? '').trim() === String(b ?? '').trim();
async function visit(url, method = 'GET', key = null) {
  const res = await fetch(url, { method, headers: { 'cache-control': 'no-cache', 'user-agent': 'website-builder', ...(key && { cookie: `ws_vorschau=${key}` }) }, signal: AbortSignal.timeout(15_000) });
  return { ok: res.ok, status: res.status, hidden: /noindex/i.test(res.headers.get('x-robots-tag') ?? ''), text: method === 'GET' ? await res.text() : '' };
}
const all = async (list, work) => { const todo = [...list]; await Promise.all(Array.from({ length: 8 }, async () => { for (let x = todo.shift(); x !== undefined; x = todo.shift()) await work(x); })); };

/** { waiting } as long as another page or nothing answers there, { locked } when the password keeps us out too, otherwise { problems: { title: ['page.html'], ... } } */
async function look(base, want, key) {
  const at = (path) => new URL(path.split('/').map(encodeURIComponent).join('/'), base).href, problems = {}, add = (what, name) => { (problems[what] ??= []).push(name); };
  const get = (url, method) => visit(url, method, key).catch(() => null), home = await get(base), first = home?.ok && headOf(home.text), index = want.pages['index.html'];
  if (home?.status === 401) return { locked: true };
  if (!first || (!same(first.title, index.title) && !same(first.canonical, index.canonical))) return { waiting: true };
  await all(Object.entries(want.pages), async ([name, page]) => {
    const res = name === 'index.html' ? home : await get(at(name));
    if (!res?.ok) { add('page', name); return; }
    const now = headOf(res.text);
    for (const what of ['title', 'description', 'canonical', 'icon']) if (!same(now[what], page[what])) add(what, name);
    if (['shareTitle', 'shareText', 'sharePicture'].some((what) => !same(now[what], page[what]))) add('share', name);
    if (page.code && res.text.split(page.code).length !== 2) add('head', name);
    if ((now.hidden || res.hidden) && !page.hidden) add('hidden', name);
  });
  await all(Object.entries(want.redirects), async ([from, to]) => {
    const res = await get(new URL(from, base).href);
    if (!res?.ok || !same(headOf(res.text).title, want.pages[to]?.title)) add('redirect', from);
  });
  if (want.sitemap && !same((await get(at('sitemap.xml')))?.text, want.sitemap)) add('sitemap', 'sitemap.xml');
  await all(want.files, async (name) => { if (!(await get(at(name), 'HEAD'))?.ok) add('file', name); });
  return { problems };
}

/** Looks at the live website like a visitor and compares it with what was packed. Returns null when it is not known what it should be, for example after an upload from another computer. */
export async function compare(root) {
  const { site } = readJson(join(root, 'hosting.json')) ?? {}, data = known(root);
  if (!site?.paid || !site.live || site.live.review) return null;
  const { url, version } = site.live, want = [data.packed, data.live].find((x) => x?.version === version);
  if (!want) return null;
  const key = site.protected ? visitor(root)?.open?.match(/[?&]vorschau=([^&#]+)/)?.[1] : null;
  let found = await look(url, want, key);
  if (found.problems && Object.keys(found.problems).length) { await new Promise((ok) => { setTimeout(ok, 3000); }); found = await look(url, want, key); } // a server may still give out the version before
  const result = { at: Date.now(), url, version, pages: Object.keys(want.pages).length, ...found };
  save(root, { live: want, result });
  return result;
}

const looking = new Set();
/** Looks again by itself as long as something is open, at most every ten minutes. */
export function lookAgain(root) {
  const { site } = readJson(join(root, 'hosting.json')) ?? {}, last = lastLook(root, { site });
  if (looking.has(root) || !site?.paid || !site.live || (last && ((last.problems && !Object.keys(last.problems).length) || Date.now() - last.at < 600_000))) return;
  looking.add(root);
  compare(root).catch(() => {}).finally(() => looking.delete(root));
}

/** One line for the assistant. */
export function lookLine(result) {
  if (!result) return '';
  if (result.waiting) return `Looked at ${result.url}: the new version cannot be seen there yet. That is no error: a new domain needs up to a day. Ask the user to click "Look again" in the dashboard later, or run status then`;
  if (result.locked) return `Not looked at ${result.url}: it is protected with a password`;
  const open = Object.entries(result.problems), what = { page: 'pages that do not answer', title: 'other title', description: 'other description', canonical: 'other canonical address', icon: 'other small icon', share: 'other title, text or picture for shared links', head: 'code of design/head.html missing or changed', hidden: 'HIDDEN FROM GOOGLE by mistake', redirect: 'old addresses that do not lead to their page', sitemap: 'wrong', file: 'files that are missing' };
  return open.length ? `Looked at ${result.url}: NOT AS PACKED. ${open.map(([k, names]) => `${what[k]}: ${names.slice(0, 5).join(', ')}${names.length > 5 ? ` and ${names.length - 5} more` : ''}`).join('; ')}` : `Looked at ${result.url}: all ${result.pages} pages are there as packed, with titles, pictures for shared links, icon, list of pages for Google and redirects`;
}
