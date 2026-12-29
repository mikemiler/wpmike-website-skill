// History of one website project: what the user changed by hand, what the AI agent changed, and undo for each single change.
// history/changes.jsonl  one line per change, oldest first
// history/current/       copy of site/ and design/ as of the last entry, so that unlogged work is noticed
// history/current/website.json  the same for the old addresses in it, they are part of an upload too
// history/<id>/          old files of bigger changes
import { appendFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { beforeWork, duringWork, keepState, versionUndone, workLogged } from './versions.mjs';

const AREAS = ['site', 'design'];
const CHANGES = new Set(['text', 'image', 'font', 'settings', 'work', 'choose', 'version', 'undo']); // the other entries do not change the website
const same = (a, b) => existsSync(a) && existsSync(b) && readFileSync(a).equals(readFileSync(b));
/** Files in design/ that are part of an upload. Rules and components are only for the agents. */
const visible = (file) => /^(?:site\/|design\/(?:head\.html$|head\/|fonts\/))/.test(file.replaceAll('\\', '/'));
const count = (text, part) => text.split(part).length - 1;
/** All files of a state of the website, base is the folder with site/ and design/ in it. */
export const filesOf = (base) => AREAS.flatMap((area) => (existsSync(join(base, area)) ? readdirSync(join(base, area), { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && f.name !== '.DS_Store').map((f) => join(f.parentPath, f.name).slice(base.length + 1)) : []));

export function openHistory(root) {
  const dir = (...parts) => join(root, 'history', ...parts);
  const log = dir('changes.jsonl');
  const files = filesOf;
  /** All entries, oldest first. A label that was added later is already put in its place. */
  function list() {
    const all = existsSync(log) ? readFileSync(log, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
    const joined = new Set();
    for (const { of, label, files, first, version, joins = [] } of all.filter((e) => e.kind === 'label')) {
      Object.assign(all.find((e) => e.id === of), { label }, version && { version }, files && { files }, first && { first });
      joins.forEach((id) => joined.add(id));
    }
    return all.filter((e) => e.kind !== 'label' && !joined.has(e.id));
  }
  const put = (from, to) => { mkdirSync(dirname(to), { recursive: true }); cpSync(from, to); };

  function append(entry, state = true) {
    const last = existsSync(log) ? JSON.parse(readFileSync(log, 'utf8').trimEnd().split('\n').at(-1)).id : 0;
    const full = { id: Math.max(Date.now(), last + 1), at: new Date().toISOString(), ...entry };
    mkdirSync(dir(), { recursive: true });
    appendFileSync(log, `${JSON.stringify(full)}\n`);
    if (state && existsSync(dir('current'))) keepState(root, dir('current'));
    return full;
  }

  /** Logs everything that differs from the last known state as one change. Returns null when nothing differs. */
  function record(entry) {
    const names = [...new Set([...files(root), ...files(dir('current'))])].filter((f) => !same(join(root, f), dir('current', f)));
    if (!names.length) return null;
    const first = !existsSync(dir('current')), outside = entry.kind === 'work' && !entry.label && !first;
    if (outside) beforeWork(root, list().at(-1)?.id ?? 0);
    const full = append({ ...entry, files: names.map((file) => ({ file, before: existsSync(dir('current', file)), after: existsSync(join(root, file)) })), ...(first && { first }) });
    for (const { file, before, after } of full.files) {
      if (before) put(dir('current', file), dir(String(full.id), 'before', file));
      if (after) { put(join(root, file), dir(String(full.id), 'after', file)); put(join(root, file), dir('current', file)); } else rmSync(dir('current', file));
    }
    if (outside) duringWork(root);
    if (entry.kind === 'version') keepRedirects(); // they came with the version
    return full;
  }

  /** Old addresses stand in website.json, next to much that nobody sees. */
  const redirects = (base) => { try { return JSON.parse(readFileSync(join(base, 'website.json'), 'utf8')).redirects ?? {}; } catch { return {}; } };
  const redirected = () => JSON.stringify(redirects(root)) !== JSON.stringify(redirects(dir('current')));
  const keepRedirects = () => { if (existsSync(join(root, 'website.json'))) put(join(root, 'website.json'), dir('current', 'website.json')); };

  /** Work that nobody has logged yet: it was not done in the dashboard. Keeps the entries of the user clean. */
  function recordOutside() {
    const other = redirected();
    if (other) {
      const now = redirects(root), old = redirects(dir('current')), fresh = Object.keys(now).filter((k) => now[k] !== old[k]), gone = Object.keys(old).filter((k) => !(k in now));
      append({ by: 'agent', kind: 'settings', what: 'redirects', on: fresh.length > 0, label: (fresh.length ? fresh.map((k) => `${k} → ${now[k]}`) : gone).join(', '), note: `old addresses in website.json: ${fresh.length ? `new ${fresh.join(', ')}` : `removed ${gone.join(', ')}`}` }, false); // the state before is still needed, see beforeWork
      keepRedirects();
    }
    const work = record({ by: 'agent', kind: 'work', label: '' });
    if (other && !work) keepState(root, dir('current'));
    return work;
  }

  /** Logs finished work of the agent. Steps that the dashboard has already noticed meanwhile become one entry with it, so one click takes all of it back. The entry names the version that keeps the website as it was before, if the work was large. */
  function recordWork(label) {
    const old = redirected();
    recordOutside();
    const all = list(), run = all.slice(all.findLastIndex((e) => e.kind !== 'work' || e.label) + 1), last = run.at(-1);
    if (!last) return old;
    const merged = new Map();
    for (const e of run) for (const f of e.files) merged.set(f.file, { before: f.before, from: e.id, ...merged.get(f.file), after: f.after, to: e.id });
    for (const [file, f] of merged) {
      if (f.before && f.from !== last.id) put(dir(String(f.from), 'before', file), dir(String(last.id), 'before', file));
      if (f.after && f.to !== last.id) put(dir(String(f.to), 'after', file), dir(String(last.id), 'after', file));
    }
    const version = workLogged(root, label);
    append({ by: 'agent', kind: 'label', of: last.id, label, ...(version && { version }), joins: run.slice(0, -1).map((e) => e.id), ...(run.some((e) => e.first) && { first: true }),
      files: [...merged].filter(([, f]) => f.before || f.after).map(([file, { before, after }]) => ({ file, before, after })) });
    return true;
  }

  /** Does the agent forget to log, the dashboard does it, as soon as nobody has written for a while. */
  function recordQuiet(seconds = 20) {
    const newest = Math.max(0, ...files(root).map((f) => statSync(join(root, f)).mtimeMs));
    if (redirected() || (newest > (list().at(-1)?.id ?? 0) && Date.now() - newest > seconds * 1000)) recordOutside();
  }

  /** A page gets another file name, also in the copy of the last known state. Its own code for <head> goes along. */
  const move = (...names) => { for (const [from, to] of [names, names.map((f) => f.replace(/^site/, 'design/head'))]) for (const base of [root, dir('current')]) if (existsSync(join(base, from))) renameSync(join(base, from), join(base, to)); };

  /** Writes small edits (see edit.mjs) into site/ or website.json and keeps the exact old and new source for undo. added: new pictures and what else may stay after undo, { path: bytes }. moved: { from, to }, a page that is renamed.
   * whole: files that come or, with null, go with this change, and with undo again: { path: text }. */
  function apply(entry, edits, added = {}, moved = null, whole = {}) {
    recordOutside();
    for (const [name, bytes] of Object.entries(added)) {
      mkdirSync(dirname(join(root, 'site', name)), { recursive: true });
      writeFileSync(join(root, 'site', name), bytes);
    }
    const text = {}, patches = [];
    // From the end to the start, so that the positions of the remaining edits stay right
    for (const e of [...edits].sort((a, b) => b.start - a.start)) {
      const file = e.file === 'website.json' ? e.file : `site/${e.file}`;
      const html = text[file] ?? readFileSync(join(root, file), 'utf8');
      const next = html.slice(0, e.start) + e.text + html.slice(e.end);
      if (next === html) continue;
      const shift = next.length - html.length;
      let [a, b] = [e.start, e.end];
      while (count(next, next.slice(a, b + shift)) !== 1) { a = Math.max(0, a - 30); b = Math.min(html.length, b + 30); }
      patches.push({ file: file === moved?.from ? moved.to : file, before: html.slice(a, b), after: next.slice(a, b + shift) });
      text[file] = next;
    }
    if (!patches.length && !moved) return null;
    for (const [file, content] of Object.entries(text)) { writeFileSync(join(root, file), content); }
    if (moved) move(moved.from, moved.to);
    const comes = Object.entries(whole).map(([name, content]) => ({ file: `site/${name}`, before: existsSync(join(root, 'site', name)), after: content !== null }));
    for (const { file, after } of comes) if (after) { mkdirSync(dirname(join(root, file)), { recursive: true }); writeFileSync(join(root, file), whole[file.slice(5)]); }
    for (const file of files(root)) if (!same(join(root, file), dir('current', file))) put(join(root, file), dir('current', file)); // includes a new picture
    keepRedirects();
    const full = append({ ...entry, patches, ...(moved && { moved }), ...(comes.length && { files: comes }) });
    for (const { file, after } of comes) {
      put(join(root, file), dir(String(full.id), after ? 'after' : 'before', file));
      if (!after) for (const base of [root, dir('current')]) rmSync(join(base, file));
    }
    return full;
  }

  /** Takes one change back, all of it or nothing. Returns false when the same place was changed again later. */
  function undo(id) {
    const all = list(), entry = all.find((e) => e.id === id);
    if (!entry || !(entry.patches || entry.files) || entry.first || all.some((e) => e.kind === 'undo' && e.of === id)) throw new Error('cannot undo');
    recordOutside();
    if (entry.moved && (!existsSync(join(root, entry.moved.to)) || existsSync(join(root, entry.moved.from)))) return false;
    const text = {};
    for (const { file, before, after } of [...(entry.patches ?? [])].reverse()) {
      const html = text[file] ?? (existsSync(join(root, file)) ? readFileSync(join(root, file), 'utf8') : '');
      if (count(html, after) !== 1) return false;
      text[file] = html.replace(after, () => before);
    }
    const old = (f, when) => dir(String(id), when, f);
    if ((entry.files ?? []).some((f) => (f.after ? !same(join(root, f.file), old(f.file, 'after')) : existsSync(join(root, f.file))))) return false;
    for (const [file, content] of Object.entries(text)) writeFileSync(join(root, file), content);
    for (const f of entry.files ?? []) if (f.before) put(old(f.file, 'before'), join(root, f.file)); else rmSync(join(root, f.file));
    for (const file of [...Object.keys(text), ...(entry.files ?? []).map((f) => f.file)]) {
      if (existsSync(join(root, file))) put(join(root, file), dir('current', file)); else rmSync(dir('current', file), { force: true });
    }
    if (entry.moved) move(entry.moved.to, entry.moved.from);
    if (entry.kind === 'version') versionUndone(root, entry);
    keepRedirects();
    append({ by: 'user', kind: 'undo', of: id, label: entry.label, page: entry.moved ? entry.moved.from.slice(5) : entry.page });
    return true;
  }

  /** The newest entry an upload would contain. Edits made during the upload are not part of it. */
  const newest = () => { recordOutside(); return list().at(-1)?.id ?? 0; };

  /** Newest first, for the dashboard. */
  function view() {
    const all = list(), undone = new Set(all.filter((e) => e.kind === 'undo').map((e) => e.of));
    return all.filter((e) => e.kind !== 'undo').reverse().slice(0, 100)
      .map(({ patches, files: changed, first, joins, moved, note, state, ...e }) => ({ ...e, undone: undone.has(e.id), canUndo: !!(patches || changed) && !first && !undone.has(e.id) }));
  }

  /** Changes that are not part of an upload yet: ids, newest first. Something done and undone in between does not count. */
  function since(covers) {
    const all = list(), undone = new Set(all.filter((e) => e.kind === 'undo').map((e) => e.of));
    const shown = (e) => (CHANGES.has(e.kind) || e.used) && (e.kind !== 'work' || !e.files || e.files.some((f) => visible(f.file)));
    const unlogged = redirected() || files(root).some((f) => visible(f) && Math.floor(statSync(join(root, f)).mtimeMs) > (all.at(-1)?.id ?? 0) && !same(join(root, f), dir('current', f)));
    return [...(unlogged ? [0] : []), ...all.filter((e) => shown(e) && e.id > covers && (e.kind === 'undo' ? e.of <= covers : !undone.has(e.id))).map((e) => e.id).reverse()];
  }

  // Projects from before the history existed: take the current state as the starting point
  if (existsSync(join(root, 'site')) && !existsSync(dir('current'))) {
    for (const file of files(root)) put(join(root, file), dir('current', file));
    keepState(root, dir('current'));
  }
  if (existsSync(dir('current')) && !existsSync(dir('current', 'website.json'))) keepRedirects();
  return { list, append, record, recordWork, recordQuiet, apply, undo, view, newest, since };
}

// ---------------------------------------------------------------- For the agent

/** The entry of the example the website is made of, also after going back to a version. */
export function exampleOf(all, until = Infinity) {
  const known = all.filter((e) => e.id <= until), undone = new Set(known.filter((e) => e.kind === 'undo').map((e) => e.of));
  const last = known.findLast((e) => ['choose', 'version'].includes(e.kind) && !undone.has(e.id));
  return last?.kind === 'version' ? exampleOf(all, last.covers) : last ?? null;
}

/** Changes the user made by hand. now: those the website has. left: those it lost with the last step to a saved version from before them.
 * Was the same place changed several times, only the result counts. */
export function byHand(all) {
  const undone = new Set(all.filter((e) => e.kind === 'undo').map((e) => e.of)), then = [[0, []]];
  let now = [], left = [];
  for (const e of all) {
    if (undone.has(e.id)) continue;
    if (e.kind === 'version') { const had = then.findLast(([id]) => id <= e.covers)[1]; left = now.filter((x) => !had.includes(x)); now = had; } else if (e.kind === 'choose') now = e.from ? now : []; /* with from, these words move into the new design */ else if (e.by === 'user' && e.kind !== 'undo' && CHANGES.has(e.kind)) now = [...now, e];
    then.push([e.id, now]);
  }
  const last = [];
  for (const e of left) {
    const before = last.findIndex((x) => x.kind === e.kind && x.page === e.page && e.old !== undefined && x.label === e.old);
    last.push(before < 0 ? e : { ...e, old: last.splice(before, 1)[0].old });
  }
  return { now, left: last };
}

export function line(e) {
  const where = [e.page, e.where].filter(Boolean).join(', ');
  const what = { text: () => `text "${e.old}" is now "${e.label}"`, image: () => `picture "${e.old}" is now "${e.src}", description "${e.label}"${e.view ? `, the user chose what is seen of it (${e.view}, rule [data-view] in the style sheet)` : ''}`, settings: () => e.note, undo: () => `took back: ${e.label || 'a change by the agent'}`,
    font: () => `font "${e.old}" is now "${e.label}" (site/tokens.css)`, fontadd: () => `added the font ${e.label} (design/fonts/)`,
    version: () => `went on with the saved version ${e.number} "${e.label}": site/ and design/ are as they were then`,
    choose: () => `chose example "${e.label}"`, share: () => `put a draft online: ${e.url}`, publish: () => `the website is live: ${e.url}`, protect: () => `switched the password protection ${e.on ? 'ON, visitors need user name and password' : 'OFF, everybody can see the website'}`, material: () => `added files to material/: ${e.label}`, work: () => e.label || 'files changed outside the dashboard' }[e.kind]();
  return `- ${e.at.slice(0, 16).replace('T', ' ')} ${e.by}${where ? ` (${where})` : ''}: ${what}`;
}

/** What the user did since the agent's last own entry. Work the agent forgot to log would otherwise hide changes of the user. */
export function news(history) {
  const every = history.list(), { now, left } = byHand(every), all = every.filter((e) => e.by !== 'user' || e.kind === 'undo' || !CHANGES.has(e.kind) || e.kind === 'version' || now.includes(e));
  const start = all.findLastIndex((e) => e.by === 'agent' && e.label) + 1, fresh = all.slice(start).filter((e) => e.by === 'user');
  const lost = fresh.some((e) => e.kind === 'version') && left.length ? `\nNOT in the website any more, because the version is older than these changes by hand. Ask the user whether to take them over:\n${left.map(line).join('\n')}` : '';
  // Settings are easily lost when a page is built again, so they are named every time
  const undone = new Set(all.filter((e) => e.kind === 'undo').map((e) => e.of)), moves = all.filter((e) => e.moved && !undone.has(e.id));
  const today = (e) => moves.reduce((x, m) => (m.id > e.id && m.moved.from === `site/${x.page}` ? { ...x, page: m.moved.to.slice(5) } : x), e); // the page may have another name now
  const last = new Map(all.filter((e) => e.kind === 'settings' && !undone.has(e.id)).map(today).map((e) => [`${e.what} ${e.page ?? ''} ${e.box ?? ''}`, e]));
  const standing = [...last.values()].filter((e) => !fresh.some((x) => x.id === e.id)), keep = standing.length ? `\nSet by the user in the dashboard before. It stays, also when a page is built again or a new one is added, unless the user asked for something else since:\n${standing.map(line).join('\n')}` : '';
  return (fresh.length ? `The user did this in the dashboard. Keep these words and pictures. If a fact changed (phone, price, opening hours, name), check the other places that mention it.\n${fresh.map(line).join('\n')}${lost}` : 'No changes by the user since your last entry.') + keep;
}
