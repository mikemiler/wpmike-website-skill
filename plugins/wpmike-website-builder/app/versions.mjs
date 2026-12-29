// Saved versions: complete copies of earlier states of the website, so that nobody loses a website they liked.
// There is only one website that goes on, site/ and design/. Going on with a version saves the current website first, then puts the version in its place.
// versions/<number>/       site/, design/ and state.json (pages and redirects of website.json)
// versions/versions.json   { last, base, run, uploaded, list: [{ number, name, at, reason, auto, covers, sum, online }] }
//   covers: newest history entry in it, online: numbers of this state at the hosting, base: version the website went on with
// versions/candidate/      the website before the work that goes on right now (run). It becomes a version as soon as the work turns out to be large
// versions/uploaded/       what was uploaded last. It becomes a version when it goes live
import { createHash } from 'node:crypto';
import { constants, copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { byHand, exampleOf, filesOf, openHistory } from './changes.mjs';
import { parseTokens } from './check.mjs';
import { readJson } from './home.mjs';
import { website } from './projects.mjs';

const PAUSE = 3_600_000, KEPT = 30 * 24 * 3_600_000;
const at = (root, ...parts) => join(root, 'versions', ...parts);
const bin = (root, number) => join(root, 'history', 'deleted', String(number));
const text = (file) => (existsSync(file) ? readFileSync(file, 'utf8') : '');

function read(root) {
  const file = at(root, 'versions.json');
  return { last: 0, base: null, run: null, uploaded: null, list: [], ...(existsSync(file) && JSON.parse(readFileSync(file, 'utf8'))) };
}
function write(root, data) { // in one step: the dashboard reads it all the time
  mkdirSync(at(root), { recursive: true });
  writeFileSync(at(root, 'versions.new'), JSON.stringify(data, null, 2));
  renameSync(at(root, 'versions.new'), at(root, 'versions.json'));
}

/** Names are read by the user, so they are in the language of the website. */
const words = (root, en, de) => (website(root).language === 'de' ? de : en);
const today = (root) => new Date().toLocaleDateString(words(root, 'en-GB', 'de-DE'), { day: 'numeric', month: 'long' });
const clean = (name) => { const s = String(name ?? '').replace(/\s+/g, ' ').trim(); return s.length > 80 ? `${s.slice(0, 79).trimEnd()}…` : s; };

// ---------------------------------------------------------------- States

/** The parts of website.json that belong to the state of the website. */
const stateOf = (root) => { const { pages, redirects } = website(root); return { pages, redirects }; };
function setState(root, state) {
  const file = join(root, 'website.json'), all = JSON.parse(readFileSync(file, 'utf8')), before = JSON.stringify(all);
  for (const key of ['pages', 'redirects']) if (state[key] === undefined) delete all[key]; else all[key] = state[key];
  if (JSON.stringify(all) !== before) writeFileSync(file, `${JSON.stringify(all, null, 2)}\n`);
}
/** Next to the copy of the last known state, see changes.mjs. */
export const keepState = (root, dir) => writeFileSync(join(dir, 'state.json'), JSON.stringify(stateOf(root)));

/** Clones where the disk can do that: the copy of a picture then needs no space. */
function copy(root, from, to) {
  rmSync(to, { recursive: true, force: true });
  for (const file of filesOf(from)) { mkdirSync(dirname(join(to, file)), { recursive: true }); copyFileSync(join(from, file), join(to, file), constants.COPYFILE_FICLONE); }
  mkdirSync(to, { recursive: true });
  writeFileSync(join(to, 'state.json'), from !== root && text(join(from, 'state.json')) || JSON.stringify(stateOf(root)));
}

const sumOf = (dir) => filesOf(dir).map((f) => f.split('\\').join('/')).sort().reduce((sum, f) => sum.update(`${f}\0${statSync(join(dir, f)).size}\0`).update(readFileSync(join(dir, f))), createHash('sha256')).digest('hex');

const sums = new Map(); // the dashboard asks every second
function sumNow(root) {
  const files = filesOf(root), stamp = files.map((f) => { const { mtimeMs, size } = statSync(join(root, f)); return `${f} ${mtimeMs} ${size}`; }).join('\n');
  if (sums.get(root)?.stamp !== stamp) sums.set(root, { stamp, sum: sumOf(root) });
  return sums.get(root).sum;
}

/** Keeps the state in the folder from. The same content is never kept twice: then the version that has it is the answer. null: there is no website in it. */
function add(root, from, { name, online, ...entry }) {
  if (!existsSync(join(from, 'site', 'index.html'))) return null;
  const data = read(root), sum = sumOf(from), known = data.list.find((v) => v.sum === sum && !v.deleted);
  const version = known ?? { number: data.last + 1, name, at: new Date().toISOString(), ...entry, sum };
  if (!known) { copy(root, from, at(root, String(version.number))); data.last = version.number; data.list.push(version); } else if (known.auto && (entry.reason === 'hand' || (entry.reason === 'live' && known.reason === 'live'))) Object.assign(known, { name, auto: entry.auto });
  if (online !== undefined) version.online = [...new Set([...(version.online ?? []), online])];
  for (const v of data.list.filter((x) => x.deleted && Date.now() - x.deleted > KEPT)) { rmSync(bin(root, v.number), { recursive: true, force: true }); data.list.splice(data.list.indexOf(v), 1); }
  write(root, data);
  return { ...version, known: !!known };
}

// ---------------------------------------------------------------- What is different

const pieces = (html) => html.replace(/<!--[\s\S]*?-->/g, '').split(/(?<=>)|(?=<)/).map((p) => p.replace(/\s+/g, ' ').trim()).filter(Boolean);
const rules = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '').split(/[{};]/).map((p) => p.replace(/\s+/g, ' ').trim()).filter(Boolean);
const spoken = (html) => pieces(html.replace(/<(head|script|style|svg)\b[\s\S]*?<\/\1\s*>/gi, '')).filter((p) => !p.startsWith('<') && /[\p{L}\d]/u.test(p));
/** The part of the old pieces that is no longer there. New pieces do not count: what is only added takes nothing away. */
function gone(old, now) {
  const left = new Map();
  for (const p of now) left.set(p, (left.get(p) ?? 0) + 1);
  return old.filter((p) => { const n = left.get(p) ?? 0; if (n) left.set(p, n - 1); return !n; });
}
const LOOK = /^--(color|font)-/;
const share = (part, all) => (all.length ? part.length / all.length : 0);

/** a: the older state, b: the newer one. Both are folders with site/ in them. */
export function differences(a, b) {
  const site = (dir) => filesOf(dir).filter((f) => f.startsWith('site')).map((f) => f.slice(5)), [old, now] = [site(a), site(b)];
  const load = (dir, f) => text(join(dir, 'site', f)), css = (dir, list) => rules(list.filter((f) => f.endsWith('.css') && f !== 'tokens.css').map((f) => load(dir, f)).join('\n'));
  const page = (f) => /^[^/\\]+\.html$/.test(f), pages = old.filter(page).map((file) => { const was = pieces(load(a, file)), lost = gone(was, pieces(load(b, file))); return { file, was, lost, share: share(lost, was), exists: now.includes(file) }; });
  const style = css(a, old), styleLost = gone(style, css(b, now)), [ta, tb] = [a, b].map((dir) => parseTokens(load(dir, 'tokens.css')));
  const tokens = [...new Set([...Object.keys(ta), ...Object.keys(tb)])].filter((k) => ta[k] !== tb[k]), picture = (f) => /\.(webp|jpe?g|png|gif|svg|avif)$/i.test(f);
  const says = (dir, list) => list.filter(page).flatMap((f) => spoken(load(dir, f))), [sa, sb] = [says(a, old), says(b, now)];
  return {
    pages, newPages: now.filter((f) => page(f) && !old.includes(f)),
    lost: share([...pages.flatMap((p) => p.lost), ...styleLost], [...pages.flatMap((p) => p.was), ...style]), style: share(styleLost, style),
    tokens: tokens.map((key) => ({ key, old: ta[key], now: tb[key] })), look: share(tokens.filter((k) => k in ta && LOOK.test(k)), Object.keys(ta).filter((k) => LOOK.test(k))),
    texts: { all: sa.length, gone: gone(sa, sb), fresh: gone(sb, sa) },
    pictures: { gone: old.filter((f) => picture(f) && !now.includes(f)), fresh: now.filter((f) => picture(f) && !old.includes(f)),
      changed: old.filter((f) => picture(f) && now.includes(f) && !readFileSync(join(a, 'site', f)).equals(readFileSync(join(b, 'site', f)))) },
  };
}

/** Large is work that takes away more than a quarter of the whole website or of three pages, or that gives it another look: half of its colours and fonts, or a quarter of them and of the style rules.
 * Tried with the histories of 14 real websites: a round of wishes takes away 0 to 14 percent, building further pages nothing. */
function large(a, b) {
  if (!existsSync(join(a, 'site', 'index.html'))) return false;
  const d = differences(a, b), much = 0.25;
  return d.lost > much || d.pages.filter((p) => p.share > much).length >= 3 || d.look > 0.5 || (d.style > much && d.look > much);
}

// ---------------------------------------------------------------- Before large work, by itself

/** The history is about to note work of the agent that nobody has logged yet: history/current is the website before it.
 * Several steps shortly after each other count together, one wish is often logged in many small ones. */
export function beforeWork(root, covers) {
  const data = read(root), { run } = data;
  if (run && !((run.logged || run.version) && Date.now() - run.at > PAUSE)) return;
  copy(root, join(root, 'history', 'current'), at(root, 'candidate'));
  write(root, { ...data, run: { covers, at: Date.now(), version: null, logged: false } });
}

/** Saves it right when the work gets large, also when it is never logged. */
export function duringWork(root) {
  const { run } = read(root);
  if (!run) return;
  let { version, own } = run;
  if (!version && large(at(root, 'candidate'), root)) {
    const saved = add(root, at(root, 'candidate'), { name: words(root, `Before the changes of ${today(root)}`, `Vor den Änderungen vom ${today(root)}`), reason: 'work', auto: true, covers: run.covers });
    if (saved) { version = saved.number; own = !saved.known; }
  }
  write(root, { ...read(root), run: { ...run, version, own, logged: false, at: Date.now() } });
}

/** The work has a name now. Returns the number of the version that was saved before it, or null. */
export function workLogged(root, label) {
  const data = read(root), { run } = data;
  if (!run) return null;
  const version = data.list.find((v) => v.number === run.version && !v.deleted);
  if (version?.auto && run.own) version.name = clean(words(root, `Before: ${label}`, `Vor: ${label}`));
  if (!run.version) { write(root, { ...data, run: { ...run, logged: true, at: Date.now() } }); return null; }
  write(root, { ...data, base: null });
  endRun(root);
  return version?.number ?? null;
}
function endRun(root) {
  rmSync(at(root, 'candidate'), { recursive: true, force: true });
  write(root, { ...read(root), run: null });
}

/** Another example is about to become the website. Returns the number of the version that keeps the website, or null: nobody has worked on it. */
export function beforeChoice(root, history, name) {
  const all = history.list(), last = all.findLast((e) => e.kind === 'choose')?.id ?? 0;
  const saved = existsSync(join(root, 'site', 'index.html')) && (!last || history.since(last).length) ? add(root, root, { name: clean(words(root, `Before the example ${name}`, `Vor dem Beispiel ${name}`)), reason: 'choose', auto: true, covers: all.at(-1)?.id ?? 0 }) : null;
  write(root, { ...read(root), base: null });
  endRun(root);
  return saved?.number ?? null;
}

// ---------------------------------------------------------------- Live

/** Before an upload: this is what goes online, whatever is changed meanwhile. */
export const beforeUpload = (root) => copy(root, root, at(root, 'uploading'));
/** number: what the hosting calls it. */
export function afterUpload(root, number, covers) {
  rmSync(at(root, 'uploaded'), { recursive: true, force: true });
  renameSync(at(root, 'uploading'), at(root, 'uploaded'));
  write(root, { ...read(root), uploaded: { number, covers } });
}

/** What visitors see is a version. Called whenever the hosting has said what is live: the user may also have chosen a plan or published in the account. */
export function keepLive(root, covers) {
  const site = readJson(join(root, 'hosting.json'))?.site, data = read(root), number = site?.live?.version;
  if (!site?.paid || !number || site.live.review || data.list.some((v) => v.online?.includes(number))) return;
  const known = data.uploaded?.number === number;
  if (!known && openHistory(root).since(covers).length) return; // changed since, and nobody has kept it
  for (const v of data.list) if (v.auto && v.reason === 'live') v.name = v.name.replace(/^Live since .*/, `Live until ${today(root)}`).replace(/^Live seit .*/, `Live bis ${today(root)}`);
  write(root, data);
  add(root, known ? at(root, 'uploaded') : root, { name: words(root, `Live since ${today(root)}`, `Live seit ${today(root)}`), reason: 'live', auto: true, covers: known ? data.uploaded.covers : covers, online: number });
}

// ---------------------------------------------------------------- What the user can do

function find(data, number) {
  const version = data.list.find((v) => v.number === +number);
  if (!version) throw new Error(`There is no version ${number}. Versions: ${data.list.filter((v) => !v.deleted).map((v) => `${v.number} "${v.name}"`).join(', ') || 'none'}`);
  return version;
}

/** For the dashboard and the commands, newest first. next: the number of the next version, same: the version that is the same as the current website. example: the number of the example it is made of. left: changes by hand that are not in the website any more, because the user went back to a version from before them. */
export function versionList(root) {
  const data = read(root), site = readJson(join(root, 'hosting.json'))?.site, live = site?.paid ? site.live?.version : null;
  const history = openHistory(root).list(), back = history.findLastIndex((e) => e.kind === 'version');
  const pages = (number) => {
    const dir = at(root, String(number)), known = readJson(join(dir, 'state.json'))?.pages ?? [];
    return existsSync(join(dir, 'site')) ? readdirSync(join(dir, 'site')).filter((f) => f.endsWith('.html')).map((file) => ({ file, title: known.find((p) => p.file === file)?.title || file })) : [];
  };
  const sum = data.list.length ? sumNow(root) : null;
  return { base: data.base, example: exampleOf(history)?.number ?? null, next: data.last + 1, same: data.list.find((v) => v.sum === sum && !v.deleted)?.number ?? null, list: data.list.filter((v) => !v.deleted).map(({ number, name, at: when, reason, online, covers }) => ({ number, name, at: when, reason, example: exampleOf(history, covers)?.number ?? null, live: !!live && !!online?.includes(live), pages: pages(number) })).reverse(),
    left: back < 0 || history.slice(back + 1).some((e) => e.by === 'agent' && e.label) ? [] : byHand(history).left.map(({ id, kind, page, where, what, old, label, note }) => ({ id, kind, page, where, what, old, label, note })) };
}

export function saveVersion(root, name) {
  const covers = openHistory(root).newest(), wanted = clean(name);
  const version = add(root, root, { name: wanted || words(root, `As of ${today(root)}`, `Stand vom ${today(root)}`), reason: 'hand', auto: !wanted, covers });
  if (!version) throw new Error('There is no website yet.');
  return version;
}

/** Goes on with a version. by: who gets the entry in the history. Returns { version, saved, same }: saved is the version that keeps the website as it was until now. */
export function useVersion(root, number, by) {
  const history = openHistory(root);
  history.record({ by: 'agent', kind: 'work', label: '' }); // what nobody has logged stays an own entry
  const data = read(root);
  let version = find(data, number);
  if (version.deleted) { // the user changed their mind
    const twin = data.list.find((v) => v.sum === version.sum && !v.deleted);
    if (twin) version = twin; else { renameSync(bin(root, version.number), at(root, String(version.number))); delete version.deleted; write(root, data); }
  }
  const dir = at(root, String(version.number)), same = sumOf(root) === version.sum;
  const saved = same ? null : add(root, root, { name: words(root, `Before going back to version ${version.number}`, `Vor dem Zurückgehen zu Version ${version.number}`), reason: 'back', auto: true, covers: history.list().at(-1)?.id ?? 0 });
  endRun(root);
  const before = stateOf(root), after = JSON.parse(readFileSync(join(dir, 'state.json'), 'utf8'));
  if (!same) {
    copy(root, dir, at(root, 'next')); // first the whole copy, then the change: the website is never half there
    for (const area of ['site', 'design']) {
      rmSync(join(root, area), { recursive: true, force: true });
      if (existsSync(at(root, 'next', area))) renameSync(at(root, 'next', area), join(root, area));
    }
    rmSync(at(root, 'next'), { recursive: true, force: true });
    setState(root, after);
    history.record({ by, kind: 'version', number: version.number, label: version.name, covers: version.covers, base: data.base, state: { before, after } });
  }
  write(root, { ...read(root), base: version.number });
  return { version, saved, same };
}
/** The history has put the files back, this is the rest of it. */
export function versionUndone(root, entry) {
  setState(root, entry.state.before);
  write(root, { ...read(root), base: entry.base ?? null });
}

export function nameVersion(root, number, name) {
  const data = read(root), version = find(data, number);
  if (!clean(name)) throw new Error('The name must not be empty.');
  Object.assign(version, { name: clean(name), auto: false });
  write(root, data);
  return version;
}

/** Its files stay in history/deleted/ for 30 days. Until then "use" brings it back. */
export function deleteVersion(root, number) {
  const data = read(root), version = find(data, number);
  if (version.deleted) return version;
  mkdirSync(dirname(bin(root, version.number)), { recursive: true });
  renameSync(at(root, String(version.number)), bin(root, version.number));
  version.deleted = Date.now();
  write(root, { ...data, base: data.base === version.number ? null : data.base });
  return version;
}

/** For the comparison: the folder of a version. */
export const versionDir = (root, number) => at(root, String(number));
