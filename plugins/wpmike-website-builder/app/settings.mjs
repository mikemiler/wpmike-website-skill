// What the agent sets once and the user may want to change by hand: titles for Google, menu, addresses, icon, logo, business data, colours,
// code of others, redirects and the notice bar. Everything stands in the plain files of the website, so agents and the editor see it too.
// Each change is a new version of some files. Only the lines that differ are written and logged, so it can be taken back later on its own.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { freeName, newPicture, styleSheet } from './actions.mjs';
import { openHistory } from './changes.mjs';
import { contrast, contrastProblems, parseTokens } from './check.mjs';
import { attrs, editImage, elements, escapeAttr, escapeHtml, escapeRe, mask, norm, setAttr, sharedArea } from './edit.mjs';
import { readJson } from './home.mjs';
import { htmlFiles, slug, website } from './projects.mjs';

const LEGAL = /^(impressum|datenschutz|privacy)\.html$/, FIXED = /^(index|impressum|datenschutz|privacy)\.html$/;
const MAX_HEAD = 20_000;
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', shy: '', auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß', ndash: '–', middot: '·' };
export const plain = (s) => norm(String(s ?? '').replace(/<[^>]*>/g, ' ').replace(/&(?:#(\d+)|(\w+));/g, (all, n, name) => (n ? String.fromCodePoint(+n) : ENTITIES[name] ?? all)));
const line = (value, max) => norm(value).slice(0, max);

/** All pages and own scripts: { 'index.html': source } */
function files(root) {
  const scripts = readdirSync(join(root, 'site')).filter((f) => f.endsWith('.js'));
  return Object.fromEntries([...htmlFiles(root), ...scripts].map((f) => [f, readFileSync(join(root, 'site', f), 'utf8')]));
}
const onlyPages = (all) => Object.fromEntries(Object.entries(all).filter(([f]) => f.endsWith('.html')));
const each = (all, change) => Object.fromEntries(Object.entries(all).map(([f, source]) => [f, change(source, f)]));

// ---------------------------------------------------------------- Saving

/** Where two versions of a file differ, as small as possible, so that taking one change back leaves the others alone. */
export function differences(file, before, after) {
  const a = before.split(/(?<=\n)/), b = after.split(/(?<=\n)/), out = [];
  let top = 0, end = 0;
  while (top < a.length && top < b.length && a[top] === b[top]) top++;
  while (end < a.length - top && end < b.length - top && a.at(-1 - end) === b.at(-1 - end)) end++;
  const old = a.slice(top, a.length - end), now = b.slice(top, b.length - end);
  const same = Array.from({ length: old.length + 1 }, () => new Uint32Array(now.length + 1)); // longest common lines from here on
  for (let i = old.length - 1; i >= 0; i--) for (let j = now.length - 1; j >= 0; j--) same[i][j] = old[i] === now[j] ? same[i + 1][j + 1] + 1 : Math.max(same[i + 1][j], same[i][j + 1]);
  let at = a.slice(0, top).join('').length, i = 0, j = 0;
  const add = (x, y) => { // one place, without what is the same at its start and end
    let s = 0, e = 0;
    while (s < x.length && s < y.length && x[s] === y[s]) s++;
    while (e < x.length - s && e < y.length - s && x.at(-1 - e) === y.at(-1 - e)) e++;
    if (x !== y) out.push({ file, start: at + s, end: at + x.length - e, text: y.slice(s, y.length - e) });
    at += x.length;
  };
  while (i < old.length || j < now.length) {
    const x = [], y = [];
    while ((i < old.length || j < now.length) && !(i < old.length && j < now.length && old[i] === now[j])) {
      if (j >= now.length || (i < old.length && same[i + 1][j] >= same[i][j + 1])) x.push(old[i++]); else y.push(now[j++]);
    }
    if (x.length === y.length) x.forEach((l, n) => add(l, y[n])); else add(x.join(''), y.join(''));
    while (i < old.length && j < now.length && old[i] === now[j]) { at += old[i++].length; j++; }
  }
  return out;
}

/** next: new versions of files in site/ and of website.json. */
function save(root, entry, next, added, moved) {
  const edits = Object.entries(next).flatMap(([f, after]) => differences(f, readFileSync(join(root, f === 'website.json' ? f : `site/${f}`), 'utf8'), after));
  return !edits.length && !moved ? true : openHistory(root).apply({ by: 'user', kind: 'settings', ...entry }, edits, added, moved);
}

// ---------------------------------------------------------------- Head of a page

const metaRe = (name) => new RegExp(`<meta(?=\\s)(?=${attrs}\\s(?:name|property)=["']${escapeRe(name)}["'])${attrs}>`, 'i');
const content = (tag) => tag?.match(/\scontent=(?:"([^"]*)"|'([^']*)')/i)?.slice(1).find((v) => v !== undefined);
const meta = (html, name) => plain(content(html.match(metaRe(name))?.[0]));
/** Only the line for search engines counts, the word may also stand in a text or in code of others. */
export const hiddenFromGoogle = (html) => /noindex/i.test(content(html.match(metaRe('robots'))?.[0]) ?? '');
/** What visitors, messengers and Google read in the head of a page. */
export function headOf(html) {
  const link = (rel) => hrefOf(html.match(new RegExp(`<link(?=\\s)(?=${attrs}\\srel=["'](?:shortcut )?${rel}["'])${attrs}>`, 'i'))?.[0] ?? '') ?? null;
  return { title: titleOf(html), description: meta(html, 'description'), shareTitle: meta(html, 'og:title'), shareText: meta(html, 'og:description'), sharePicture: meta(html, 'og:image'), canonical: link('canonical'), icon: link('icon'), hidden: hiddenFromGoogle(html) };
}
export const beforeHeadEnd = (html, lines) => html.replace(/[ \t]*<\/head>/i, (end) => `${lines}\n${end}`);
/** value null: the line goes away. */
function setMeta(html, name, value) {
  const old = html.match(metaRe(name));
  if (value === null) return old ? html.replace(new RegExp(`[ \\t]*${escapeRe(old[0])}[ \\t]*\\n?`), '') : html;
  if (old) return html.slice(0, old.index) + setAttr(old[0], 'content', value) + html.slice(old.index + old[0].length);
  return beforeHeadEnd(html, `<meta ${/^og:/.test(name) ? 'property' : 'name'}="${name}" content="${escapeAttr(value)}">`);
}
const titleOf = (html) => plain(html.match(/<title>([\s\S]*?)<\/title>/i)?.[1]);

function seo(root, { page, title, description }) {
  const all = files(root), old = { title: titleOf(all[page]), description: meta(all[page], 'description') }, now = { title: line(title, 200), description: line(description, 400) };
  if (!now.title) throw new Error('empty');
  let html = /<title>/i.test(all[page]) ? all[page].replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${escapeHtml(now.title)}</title>`) : beforeHeadEnd(all[page], `<title>${escapeHtml(now.title)}</title>`);
  html = setMeta(html, 'description', now.description);
  // The text for a shared link follows, unless it has its own words
  for (const what of ['title', 'description']) if ([old[what], ''].includes(meta(all[page], `og:${what}`))) html = setMeta(html, `og:${what}`, now[what]);
  const changed = ['title', 'description'].filter((w) => now[w] !== old[w]);
  return save(root, { what: 'seo', page, label: changed.map((w) => now[w]).join(' / '), note: `for Google ${changed.map((w) => `${w} "${now[w]}"`).join(', ')}` }, { [page]: html });
}

function social(root, { page, title, description, file }) {
  const html = files(root)[page], now = { title: line(title, 200) || titleOf(html), description: line(description, 400) || meta(html, 'description') };
  const picture = file && newPicture(root, `social-${page.replace('.html', '')}`, file.data);
  let next = html;
  for (const set of ['og', 'twitter']) {
    for (const [what, value] of Object.entries({ ...now, ...(picture && { image: picture.name }) })) if (set === 'og' || metaRe(`${set}:${what}`).test(html)) next = setMeta(next, `${set}:${what}`, value);
  }
  if (picture) for (const name of ['og:image:width', 'og:image:height', 'og:image:type', 'og:image:alt', 'twitter:image:alt']) next = setMeta(next, name, null); // they describe the old picture
  return save(root, { what: 'social', page, label: [now.title, picture?.name.slice(7)].filter(Boolean).join(', '), note: `for shared links title "${now.title}", description "${now.description}", picture "${picture?.name ?? meta(html, 'og:image')}"` }, { [page]: next }, picture ? { [picture.name]: picture.bytes } : {});
}

function hidden(root, { page, on }) {
  const html = files(root)[page];
  return save(root, { what: 'hidden', page, on: !!on, label: '', note: on ? 'hidden from search engines (robots noindex)' : 'may be found by search engines again (no noindex)' }, { [page]: setMeta(html, 'robots', on ? 'noindex' : null) });
}

// ---------------------------------------------------------------- Menu

const pageOf = (href) => href?.match(/^(?:\.\/)?([\w-]+\.html)$/)?.[1] ?? null;
const hrefOf = (tag) => tag.match(/\shref=["']([^"']*)["']/i)?.[1];

/** The menu in the header: its entries with their place in the source. undefined: the page has none. null: too special to change it by hand. */
export function menuOf(html) {
  const m = mask(html), header = elements(m, 'header')[0], nav = header && elements(m, 'nav').find((n) => n && n.start > header.start && n.end < header.end);
  if (!nav) return undefined;
  const inner = m.slice(nav.inner, nav.innerEnd), links = elements(m, 'a').filter((a) => a && a.start >= nav.inner && a.end <= nav.innerEnd), rows = elements(m, 'li').filter((l) => l && l.start >= nav.inner && l.end <= nav.innerEnd);
  if (!links.length || (rows.length && rows.length !== links.length) || (inner.match(/<[uo]l\b/gi) ?? []).length > 1) return null;
  if (norm(links.reduceRight((rest, a) => rest.slice(0, a.start - nav.inner) + rest.slice(a.end - nav.inner), inner).replace(/<\/?(?:ul|ol|li)\b[^>]*>/gi, ''))) return null; // something else is in between
  return links.map((a, n) => {
    const tag = html.slice(a.start, a.inner), inside = html.slice(a.inner, a.innerEnd), href = hrefOf(tag);
    return { ...(rows[n] ?? a), a, tag, text: plain(inside), simple: !inside.includes('<'), page: pageOf(href), button: /\sclass="[^"]*\b(?:btn|button|cta)\b/i.test(tag) || /^(?:tel|mailto|https?):/i.test(href ?? '') };
  });
}

/** The same menu on every page, otherwise null. */
function menus(pages) {
  const list = Object.entries(each(pages, menuOf)).filter(([, m]) => m !== undefined), first = pages['index.html'] && menuOf(pages['index.html']);
  const key = (m) => m?.map((i) => i.text).join('|');
  return first && list.every(([, m]) => m && key(m) === key(first)) ? { items: first, pages: Object.fromEntries(list) } : null;
}

/** Links to a page in header, footer or menu that carry its name. */
const nameLinks = (html, page) => { const m = mask(html); return elements(m, 'a').filter((a) => a && sharedArea(m, a.start) && pageOf(hrefOf(html.slice(a.start, a.inner))) === page && !html.slice(a.inner, a.innerEnd).includes('<')).map((a) => ({ ...a, text: plain(html.slice(a.inner, a.innerEnd)) })); };

function menuEntry(html, items, name, page, current) {
  const free = items.filter((i) => !i.button && i.simple), model = free.find((i) => i.page && !/\sclass=/.test(i.tag)) ?? free.find((i) => !/\sclass=/.test(i.tag)) ?? free[0];
  const at = items.findLastIndex((i) => i.page && !i.button), after = at >= 0 ? at : items.findLastIndex((i) => !i.button), next = items[Math.max(0, after)];
  const link = (tag) => `${setAttr(tag.replace(/\s(?:aria-current|id)="[^"]*"/gi, ''), 'href', page).replace(/>$/, current ? ' aria-current="page">' : '>')}${escapeHtml(name)}</a>`;
  const entry = model ? html.slice(model.start, model.a.start) + link(model.tag) + html.slice(model.a.end, model.end) : link('<a href="">');
  const gap = items.length > 1 ? html.slice(items[0].end, items[1].start) : '';
  return after >= 0 ? html.slice(0, next.end) + gap + entry + html.slice(next.end) : html.slice(0, next.start) + entry + gap + html.slice(next.start);
}

function menu(root, { page, name, show }) {
  const all = onlyPages(files(root)), known = menus(all), label = line(name, 60);
  if (!label) throw new Error('empty');
  if (!known || LEGAL.test(page)) return false;
  const old = known.items.find((i) => i.page === page && !i.button), was = old?.text ?? nameLinks(all['index.html'], page)[0]?.text;
  if (old && !old.simple) return false;
  if (old && !show && known.items.length < 2) return false;
  const current = Object.entries(known.pages).some(([f, items]) => items.some((i) => i.page === f && /\saria-current=/.test(i.tag)));
  const next = each(all, (html, file) => {
    let out = html;
    if (was && was !== label) for (const a of nameLinks(html, page).filter((l) => l.text === was).reverse()) out = out.slice(0, a.inner) + escapeHtml(label) + out.slice(a.innerEnd);
    const items = known.pages[file] && menuOf(out);
    if (!items) return out;
    const at = items.findIndex((i) => i.page === page && !i.button);
    if (show && at < 0) return menuEntry(out, items, label, page, current && file === page);
    if (!show && at >= 0) return at ? out.slice(0, items[at - 1].end) + out.slice(items[at].end) : out.slice(0, items[0].start) + out.slice(items[1].start);
    return out;
  });
  return save(root, { what: 'menu', page, on: !!show, label, note: show ? `in the menu as "${label}"` : `not in the menu${was !== label ? `, its links are called "${label}"` : ''}` }, next);
}

/** An entry changes places with the one after it. */
function order(root, { index }) {
  const all = onlyPages(files(root)), known = menus(all), a = known?.items[index], b = known?.items[index + 1];
  if (!a || !b || a.button || b.button) return false;
  const next = each(all, (html, file) => {
    const [x, y] = known.pages[file]?.slice(index, index + 2) ?? [];
    return x ? html.slice(0, x.start) + html.slice(y.start, y.end) + html.slice(x.end, y.start) + html.slice(x.start, x.end) + html.slice(y.end) : html;
  });
  const names = menuOf(next['index.html']).map((i) => i.text).join(', ');
  return save(root, { what: 'order', label: names, note: `order of the menu: ${names}` }, next);
}

// ---------------------------------------------------------------- Address of a page, redirects of old addresses

/** website.json is written by people and agents, so its form stays. */
function withRedirects(root, change) {
  const file = readFileSync(join(root, 'website.json'), 'utf8'), json = JSON.parse(file), list = change({ ...json.redirects });
  const text = JSON.stringify(list, null, 2).replace(/\n/g, '\n  '), found = file.match(/"redirects"\s*:\s*\{[^{}]*\}/);
  const next = found ? file.replace(found[0], () => `"redirects": ${text}`) : file.replace(/\s*\}\s*$/, () => `,\n  "redirects": ${text}\n}\n`);
  return JSON.stringify(JSON.parse(next).redirects) === JSON.stringify(list) ? next : `${JSON.stringify({ ...json, redirects: list }, null, 2)}\n`;
}

function address(root, { page, address: wanted }) {
  const to = `${slug(String(wanted ?? '').trim().replace(/\.html?$/i, '')).slice(0, 80)}.html`, all = files(root);
  if (FIXED.test(page) || !String(wanted ?? '').trim()) throw new Error('empty');
  if (to === page) return { file: to };
  if (all[to] || FIXED.test(to) || existsSync(headFile(root, to)) || website(root).pages.some((p) => p.file === to)) throw new Error('address taken');
  const links = new RegExp(`(["'\`])(\\./)?${escapeRe(page)}(?=[#?"'\`])`, 'g'), next = each(all, (source) => source.replace(links, (m, quote, here = '') => quote + here + to));
  const online = !!readJson(join(root, 'hosting.json'))?.site;
  let json = readFileSync(join(root, 'website.json'), 'utf8').replace(new RegExp(`"${escapeRe(page)}(#[^"]*)?"(?!\\s*:)`, 'g'), (m, hash = '') => `"${to}${hash}"`);
  if (online || website(root).redirects?.[`/${to}`]) {
    json = withRedirects(root, (list) => { // links to the page still have the old name here, they are replaced below
      delete list[`/${to}`];
      return online ? { ...list, [`/${page}`]: page } : list;
    }).replace(new RegExp(`"${escapeRe(page)}(#[^"]*)?"(?!\\s*:)`, 'g'), (m, hash = '') => `"${to}${hash}"`);
  }
  save(root, { what: 'address', page: to, old: page, label: to, note: `this page was ${page} before. File, links and website.json are done${online ? ', the old address leads to the new one' : ''}` }, { ...next, 'website.json': json }, {}, { from: `site/${page}`, to: `site/${to}` });
  return { file: to };
}

function redirects(root, { from, to, remove }) {
  if (remove) return save(root, { what: 'redirects', on: false, label: String(remove), note: `redirect of ${remove} removed` }, { 'website.json': withRedirects(root, (list) => { delete list[remove]; return list; }) });
  let path;
  try { path = decodeURIComponent(String(from ?? '').trim().replace(/^(?:https?:)?\/\/[^/]*|^[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}(?=\/)/i, '').split(/[?#]/)[0]); } catch { path = ''; }
  const parts = path.split('/').filter((p) => p && !/^\.+$/.test(p)), pages = htmlFiles(root);
  if (!parts.length || path.length > 300 || /["<>\\]/.test(path)) throw new Error('bad address');
  if (!pages.includes(to)) throw new Error('bad target');
  if (parts.length === 1 && pages.includes(parts[0])) throw new Error('address taken');
  const old = `/${parts.join('/')}${path.endsWith('/') ? '/' : ''}`;
  return save(root, { what: 'redirects', on: true, label: `${old} → ${to}`, note: `the old address ${old} leads to ${to} (website.json)` }, { 'website.json': withRedirects(root, (list) => ({ ...list, [old]: to })) });
}

// ---------------------------------------------------------------- Small icon and logo

/** A drawing that only draws: no scripts, nothing from other places. */
export function cleanSvg(bytes) {
  const svg = bytes.toString('utf8');
  if (!/<svg[\s>]/i.test(svg) || bytes.length > 500_000) throw new Error('not a picture');
  if (/<(?:script|foreignObject|iframe|object|embed|audio|video|set|animate)\b|<!ENTITY|<\?xml-stylesheet|\son\w+\s*=|javascript:|@import/i.test(svg)) throw new Error('unsafe drawing');
  if ([...svg.matchAll(/(?:href|src)\s*=\s*["']\s*([^"']*)|url\(\s*["']?\s*([^"')]*)/gi)].some(([, a, b]) => !/^(?:#|data:image\/(?:png|jpe?g|webp);|$)/i.test(a ?? b))) throw new Error('unsafe drawing');
  return bytes;
}
const picture = (root, title, file) => (file.svg ? { name: freeName(root, title, 'svg'), bytes: cleanSvg(Buffer.from(String(file.data), 'base64')) } : newPicture(root, title, file.data));

function icon(root, { file, touch }) {
  const main = picture(root, 'icon', file), phone = newPicture(root, 'icon-phone', touch);
  const lines = `<link rel="icon" href="${main.name}"${file.svg ? ' type="image/svg+xml"' : ' type="image/png"'}>\n<link rel="apple-touch-icon" href="${phone.name}">`;
  const next = each(onlyPages(files(root)), (html) => {
    let done = false;
    const out = html.replace(new RegExp(`[ \\t]*<link(?=\\s)(?=${attrs}\\srel=["'](?:shortcut |mask-|apple-touch-)?icon(?:-precomposed)?["'])${attrs}>[ \\t]*\\n?`, 'gi'), () => { if (done) return ''; done = true; return `${lines}\n`; });
    return done ? out : beforeHeadEnd(html, lines);
  });
  return save(root, { what: 'icon', label: main.name.slice(7), note: `small icon for the browser tab is ${main.name}, for phones ${phone.name}, on every page` }, next, { [main.name]: main.bytes, [phone.name]: phone.bytes });
}

/** The picture in the header, outside of the menu. null: the name is lettering or a drawing inside of the page. */
export function logoOf(html) {
  const m = mask(html), header = elements(m, 'header')[0], navs = elements(m, 'nav').filter(Boolean), images = elements(m, 'img');
  const index = header ? images.findIndex((i) => i.start > header.start && i.end < header.end && !navs.some((n) => n.start < i.start && i.end < n.end)) : -1;
  if (index < 0) return null;
  const tag = html.slice(images[index].start, images[index].end), attr = (name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`, 'i'))?.[1];
  return attr('src') ? { index, src: attr('src'), alt: plain(attr('alt')), width: +attr('width') || 0, height: +attr('height') || 0 } : null;
}

function logo(root, { file }) {
  const pages = onlyPages(files(root)), old = logoOf(pages['index.html']), css = styleSheet(root, pages['index.html']);
  if (!old || !css) return false;
  const now = picture(root, 'logo', file), ratio = Math.min(20, Math.max(0.05, file.width / file.height || 1)), height = old.height || 60;
  const edits = editImage(pages, { page: 'index.html', index: old.index, src: old.src, alt: old.alt }, { src: now.name, width: Math.round(height * ratio), height }, { fit: 'contain', x: 50, y: 50, zoom: 1 }, css);
  return edits ? openHistory(root).apply({ by: 'user', kind: 'settings', what: 'logo', label: now.name.slice(7), note: `the logo in header and footer is ${now.name}` }, edits, { [now.name]: now.bytes }) : false;
}

// ---------------------------------------------------------------- Business data

const GAP = '(?:[\\s()/.\\-\\u2010-\\u2013\\u00a0]|&nbsp;|&#160;|&#8209;|&thinsp;|<wbr>){0,4}', BREAK = '(?:[\\s,\\u00a0]|&nbsp;|&#160;|<[^<>]{1,80}>){1,8}', SPACE = '(?:\\s|\\u00a0|&nbsp;|&#160;)+';
const COUNTRY = /^(?:1|7|2[07]|3[0-469]|4[013-9]|5[1-8]|6[0-6]|8[1246]|9[0-58]|\d{3})/; // country codes have one to three digits
const digits = (s) => s.replace(/\D/g, '');

/** Country code and the number behind it, without the zero that is only dialled inside of the country (Italy keeps it). */
export function readPhone(text, country = null) {
  const all = digits(text.replace(/\(0\)/, '')), abroad = /^\D*(?:\+|00)/.test(text), rest = all.replace(/^00/, '');
  const code = !abroad ? country : country && rest.startsWith(country) ? country : rest.match(COUNTRY)?.[0] ?? country;
  return { code, abroad, number: (abroad ? rest.slice(code?.length ?? 0) : all).replace(code === '39' ? /^$/ : /^0/, '') };
}
const phoneRe = ({ code, number }) => `(?<![\\d+])\\(?(?:(?:\\+|00)?${code ? `${code}${GAP}(?:\\(0\\)${GAP})?` : '(?!)'}|0)?${[...number].join(GAP)}(?!\\d)`;
const flexible = (s) => escapeRe(s).replace(/ /g, SPACE).replace(/stra(?:ß|ss)e|str\\\./gi, '(?:stra(?:ß|ss|&szlig;)e|str\\.)').replace(/&/g, '&(?:amp;)?');
const WORD = ['(?<![\\p{L}\\p{N}])', '(?![\\p{L}\\p{N}])'];

/** One rule for each changed value: what to look for and what to write there. json: inside of structured data, where other characters are special. */
function rules(old, now) {
  const out = [], add = (field, re, to) => out.push({ field, re: new RegExp(re, 'giu'), to });
  const text = (value, json) => (json ? JSON.stringify(value).slice(1, -1).replace(/</g, '\\u003c') : escapeHtml(value));
  if (old.phone) {
    const was = readPhone(old.phone.link), is = readPhone(now.phone, was.code), short = is.abroad ? now.phone : now.phone.trim();
    const long = is.abroad || !is.code ? short : `+${is.code} ${short.replace(/^\(?0?/, '').replace(/^(\d+)\)/, '$1')}`;
    add('phone', phoneRe(was), (found, json, before) => {
      const open = found.startsWith('(') && !found.includes(')') ? '(' : '', body = found.slice(open.length);
      if (/^\+?\d+$/.test(body) && /(?:tel:|sms:|"|wa\.me\/|phone=)$/.test(before)) return is.code && !/^0(?!0)/.test(body) ? `${body[0] === '+' ? '+' : ''}${is.code}${is.number}` : digits(short); // for programs
      return open + (/^\(?(?:\+|00)/.test(body) ? long : short);
    });
  }
  if (old.mail) {
    const [name, domain] = old.mail.value.split('@'), [newName, newDomain] = now.mail.split('@');
    add('mail', `(?<![\\w.+-])${escapeRe(name)}((?:<wbr>|&shy;)?(?:@|&#64;|&commat;|%40|\\s*[([]at[)\\]]\\s*)(?:<wbr>|&shy;)?)${escapeRe(domain)}(?![\\w-]|\\.\\w)`, (found) => newName + found.slice(name.length, found.length - domain.length) + newDomain);
  }
  if (old.street) {
    add('street', WORD[0] + flexible(old.street.value) + WORD[1], (found, json) => text(now.street, json));
    for (const url of [encodeURIComponent, (s) => encodeURIComponent(s).replace(/%20/g, '+')]) if (url(old.street.value) !== old.street.value) add('street', escapeRe(url(old.street.value)), () => url(now.street));
  }
  if (old.zip && old.town) { // the town alone also stands in sentences, only the address is certain
    const [zip, town] = [old.zip.value, old.town.value], both = (a, b) => `${WORD[0]}(${a})(${BREAK})(${b})${WORD[1]}`;
    add('zip', both(escapeRe(zip), flexible(town)), (found, json, before, [, gap]) => text(now.zip, json) + gap + text(now.town, json));
    add('zip', both(flexible(town), escapeRe(zip)), (found, json, before, [, gap]) => text(now.town, json) + gap + text(now.zip, json));
    add('zip', `(?<="postalCode"\\s{0,3}:\\s{0,3}")${escapeRe(zip)}(?=")`, () => text(now.zip, true));
    add('town', `(?<="addressLocality"\\s{0,3}:\\s{0,3}")${escapeRe(town)}(?=")`, () => text(now.town, true));
    for (const gap of ['%20', '+']) add('zip', escapeRe(`${zip}${gap}${encodeURIComponent(town).replace(/%20/g, gap)}`), () => `${encodeURIComponent(now.zip).replace(/%20/g, gap)}${gap}${encodeURIComponent(now.town).replace(/%20/g, gap)}`);
  }
  return out;
}

/** Writes the new values into every page and counts the places: { phone: { places, pages } } */
function exchange(all, old, now) {
  const list = rules(old, now), found = {};
  const next = each(all, (source, file) => source.split(/(<script\b[^>]*ld\+json[^>]*>[\s\S]*?<\/script>)/i).map((part, n) => list.reduce((text, { field, re, to }) => text.replace(re, (match, ...rest) => {
    const at = rest.findIndex((r) => typeof r === 'number');
    ((found[field] ??= { places: 0, pages: new Set() }).places++, found[field].pages.add(file));
    return to(match, n % 2 === 1, rest[at + 1].slice(Math.max(0, rest[at] - 10), rest[at]), rest.slice(0, at));
  }), part)).join(''));
  return { next, found: Object.fromEntries(Object.entries(found).map(([k, v]) => [k, { places: v.places, pages: v.pages.size }])) };
}

/** Structured data of a page, all objects in it. */
function structured(html) {
  const out = [], walk = (x) => { if (x && typeof x === 'object') { if (!Array.isArray(x)) out.push(x); Object.values(x).forEach(walk); } };
  for (const m of html.matchAll(/<script[^>]+ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) try { walk(JSON.parse(m[1])); } catch { /* the check names it */ }
  return out;
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
/** What the home page says in its structured data, written the way visitors see it. */
export function business(all) {
  const data = structured(all['index.html'] ?? ''), place = data.map((x) => x.address).find((a) => a?.streetAddress) ?? {}, first = (key) => data.map((x) => x[key]).find((v) => v && typeof v === 'string');
  const html = Object.values(onlyPages(all)).join('\n'), often = (list) => [...list.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map())].sort((a, b) => b[1] - a[1])[0]?.[0];
  const links = (scheme) => often([...html.matchAll(new RegExp(`href="${scheme}:([^"?]+)`, 'gi'))].map((m) => m[1]));
  const tel = first('telephone') ?? links('tel'), mail = first('email')?.replace(/^mailto:/, '') ?? links('mailto'), out = {};
  if (tel && digits(tel).length >= 6) {
    const link = links('tel'), full = /^\s*(?:\+|00)/.test(tel) || !link || !digits(link).endsWith(readPhone(tel).number) ? tel : link; // with the country code if it is known anywhere
    const seen = [...html.replace(/<[^>]*>/g, ' ').matchAll(new RegExp(phoneRe(readPhone(full)), 'gu'))].map((m) => plain(m[0])).filter((x) => !/^\+?\d+$/.test(x));
    out.phone = { value: often(seen) ?? tel, link: full };
  }
  if (/^[^\s@"<>]+@[^\s@"<>]+$/.test(mail ?? '')) out.mail = { value: mail };
  for (const [name, key] of [['street', 'streetAddress'], ['zip', 'postalCode'], ['town', 'addressLocality']]) if (place[key]) out[name] = { value: norm(place[key]) };
  const { found } = exchange(all, out, Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.value])));
  for (const [k, v] of Object.entries(out)) Object.assign(v, found[k] ?? { places: 0, pages: 0 });
  if (out.town && out.zip) {
    const text = (s) => plain(s.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')), whole = Object.values(onlyPages(all)).map(text).join(' ');
    const count = (re) => (whole.match(new RegExp(re, 'giu')) ?? []).length, town = escapeRe(out.town.value), zip = escapeRe(out.zip.value);
    Object.assign(out.town, out.zip, { value: out.town.value, sentences: Math.max(0, count(WORD[0] + town + WORD[1]) - count(`${zip}[\\s,]+${town}|${town}[\\s,]+${zip}`)) });
  }
  const hours = data.flatMap((x) => x.openingHoursSpecification ?? []).map((h) => ({ days: [h.dayOfWeek ?? []].flat().map((d) => DAYS.indexOf(String(d).split('/').pop())).filter((d) => d >= 0).sort(), opens: h.opens, closes: h.closes })).filter((h) => h.days.length && h.opens);
  return { ...out, hours };
}

function changeBusiness(root, data) {
  const all = files(root), old = business(all), now = {}, names = ['phone', 'mail', 'street', 'zip', 'town'].filter((k) => old[k]);
  for (const k of names) {
    now[k] = line(data[k], 100);
    if (!now[k]) throw new Error('empty');
  }
  if (now.phone && (!/^[+\d\s()/.\-–]+$/.test(now.phone) || digits(now.phone).length < 6 || digits(now.phone).length > 16)) throw new Error('bad phone');
  if (now.mail && !/^[\w.+%-]+@[\w-]+(\.[\w-]+)+$/.test(now.mail)) throw new Error('bad mail');
  const changed = names.filter((k) => now[k] !== old[k].value), some = (k) => changed.includes(k), wanted = { phone: some('phone'), mail: some('mail'), street: some('street'), zip: some('zip') || some('town'), town: some('zip') || some('town') };
  const { next, found } = exchange(all, Object.fromEntries(names.filter((k) => wanted[k]).map((k) => [k, old[k]])), now);
  const places = Object.values(found).reduce((n, f) => n + f.places, 0);
  if (!places) return false;
  // Written in a way that was not recognised, for example with other tags in between
  const bare = Object.values(onlyPages(next)).map((h) => h.replace(/<[^>]*>/g, '')).join('\n').replaceAll(now.street ?? '\n\n', ''), left = rules({ ...(some('phone') && { phone: old.phone }), ...(some('mail') && { mail: old.mail }), ...(some('street') && { street: old.street }) }, now).reduce((n, { re }) => n + (bare.match(re) ?? []).length, 0);
  const name = { phone: 'phone', mail: 'mail address', street: 'street', zip: 'postcode', town: 'town' };
  save(root, { what: 'business', label: changed.map((k) => now[k]).join(', '), note: `${changed.map((k) => `${name[k]} "${old[k].value}" is now "${now[k]}"`).join(', ')}, changed on every page. Change docs/business.md too${some('town') ? ' and look for sentences with the old town' : ''}` }, next);
  return { places, left };
}

// ---------------------------------------------------------------- Colours

export const COLORS = ['primary', 'accent', 'bg', 'text'];
const hex = (value) => { const m = String(value ?? '').trim().match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i)?.[1].toLowerCase(); return m ? `#${m.length === 3 ? [...m].map((c) => c + c).join('') : m}` : null; };
const blend = (color, target, part) => `#${[1, 3, 5].map((i) => Math.round(parseInt(color.slice(i, i + 2), 16) * (1 - part) + target * part).toString(16).padStart(2, '0')).join('')}`;

/** Colours that meet on the website: what the style sheet puts on each other, and coloured words. Only what is readable now has to stay it. */
function meetings(tokens, css) {
  const pairs = new Set(), color = (rules_, prop) => rules_.match(new RegExp(`(?:^|[;\\s])${prop}\\s*:\\s*var\\(--color-([\\w-]+)\\)\\s*(?:;|$)`))?.[1];
  for (const [, , inside] of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const text = color(inside, 'color'), area = color(inside, 'background(?:-color)?');
    if (text && area) pairs.add(`${text} ${area}`);
    else if (text === 'primary' || text === 'accent') for (const ground of ['bg', 'surface', 'deep']) pairs.add(`${text} ${ground}`);
  }
  const value = (n) => hex(tokens[`--color-${n}`]);
  return [...pairs].map((p) => p.split(' ')).filter(([a, b]) => value(a) && value(b) && contrast(value(a), value(b)) >= 4.5);
}

/** wanted: { primary: '#..' }. Text on coloured areas, quiet text and headings follow by themselves. bad: colours that cannot be read that way, with the nearest one that can (null: none). */
export function fitColors(tokens, css, wanted) {
  const get = (set, n) => hex(set[`--color-${n}`]), pairs = meetings(tokens, css);
  const broken = (set) => contrastProblems(set).length + pairs.filter(([a, b]) => contrast(get(set, a), get(set, b)) < 4.5).length;
  const closest = (from, works) => { for (let n = 0; n <= 100; n++) for (const target of [0, 255]) { const c = blend(from, target, n / 100); if (works(c)) return c; } return null; };
  const complete = (colors) => {
    const set = { ...tokens };
    for (const [n, value] of Object.entries(colors)) set[`--color-${n}`] = value;
    if (colors.text && get(tokens, 'heading') === get(tokens, 'text')) set['--color-heading'] = colors.text;
    for (const area of ['primary', 'accent']) {
      const on = `--color-on-${area}`;
      if (colors[area] && contrast(get(set, `on-${area}`), colors[area]) < 4.5) set[on] = ['heading', 'bg', 'deep', 'on-deep'].map((n) => get(set, n)).concat('#ffffff', '#000000').find((c) => contrast(c, colors[area]) >= 4.5);
    }
    const quiet = (c) => contrast(c, get(set, 'bg')) >= 4.5 && contrast(c, get(set, 'surface')) >= 4.5;
    if (!quiet(get(set, 'muted'))) set['--color-muted'] = closest(get(set, 'muted'), quiet) ?? get(set, 'muted');
    return set;
  };
  const set = complete(wanted), start = broken(tokens), bad = {}; // faults that were there before are not the user's
  if (broken(set) > start) for (const n of Object.keys(wanted)) bad[n] = closest(wanted[n], (c) => broken(complete({ ...wanted, [n]: c })) <= start);
  return { tokens: Object.fromEntries(Object.entries(set).filter(([k, v]) => v !== tokens[k])), bad };
}

function readColors(root, colors) {
  const site = (f) => readFileSync(join(root, 'site', f), 'utf8'), source = site('tokens.css'), tokens = parseTokens(source), wanted = {};
  for (const n of COLORS) {
    if (colors?.[n] === undefined) continue;
    if (!hex(colors[n])) throw new Error('bad colour');
    if (hex(colors[n]) !== hex(tokens[`--color-${n}`])) wanted[n] = hex(colors[n]);
  }
  return { source, tokens, wanted, ...fitColors(tokens, site('style.css'), wanted), before: tokens };
}
export const tryColors = (root, { colors }) => { const { tokens, bad } = readColors(root, colors); return { tokens, bad }; };

function colors(root, data) {
  const { source, tokens, wanted, bad } = readColors(root, data.colors);
  if (Object.keys(bad).length) throw new Error('hard to read');
  if (!Object.keys(wanted).length) return true;
  let css = source;
  for (const [name, value] of Object.entries(tokens)) css = css.replace(new RegExp(`(${escapeRe(name)}\\s*:\\s*)[^;}]+(?![\\s\\S]*${escapeRe(name)}\\s*:)`), (m, start) => start + value);
  const names = Object.entries(wanted).map(([n, v]) => `${n} ${v}`).join(', ');
  return save(root, { what: 'colors', label: Object.values(wanted).join(', '), note: `colours in site/tokens.css: ${names}` }, { 'tokens.css': css });
}

// ---------------------------------------------------------------- Code of others for <head>

/** For every page, or for one page. */
export const headFile = (root, page) => (page ? join(root, 'design', 'head', page) : join(root, 'design', 'head.html'));
const codeIn = (file) => (existsSync(file) ? readFileSync(file, 'utf8').trim() : '');
/** The page as visitors get it: first the code for the whole website, then the code of this page. It never stands in site/, so the editor and the agents do not meet it. */
export const headCode = (root, page) => [headFile(root), headFile(root, page)].map(codeIn).filter(Boolean).join('\n');
export const withHead = (root, page, html) => { const code = headCode(root, page); return code ? beforeHeadEnd(html, code) : html; };
/** Only what a browser accepts in <head>. Anything else would end the head and show up on the page. */
export function checkHead(code) {
  if (code.length > MAX_HEAD) throw new Error('code too long');
  const rest = code.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '').replace(new RegExp(`<(?:meta|link)(?=\\s)${attrs}>`, 'gi'), '');
  if (/<\/?(?:head|body|html)\b/i.test(code) || rest.trim()) throw new Error(/<(?:script|style|noscript)\b|<!--/i.test(rest) ? 'code cut off' : 'not for the head');
}

function head(root, { code, page }) {
  const text = String(code ?? '').replace(/\r\n?/g, '\n').trim(), file = headFile(root, page), old = codeIn(file);
  checkHead(text);
  if (text === old) return true;
  const history = openHistory(root);
  history.newest(); // logs what others did before
  mkdirSync(dirname(file), { recursive: true });
  if (text) writeFileSync(file, `${text}\n`); else rmSync(file);
  return history.record({ by: 'user', kind: 'settings', what: 'head', ...(page && { page }), on: !!text, label: '', note: text ? `own code for <head> of ${page ? 'this page only is in design/head/' : 'every page is in design/head.html'}. It is added when the website is packed, never copy it into site/. Does the privacy page name these services?` : `own code for <head> of ${page ? 'this page only' : 'every page'} removed` });
}

// ---------------------------------------------------------------- Notice bar

const NOTICE = /<aside class="notice"[^>]*>[\s\S]*?<\/aside>\n?[ \t]*/, NOTICE_CSS = /\n*\/\* Notice bar above the header[\s\S]*?\/\* End of the notice bar \*\/\n?/;
function noticeOf(html) {
  const bar = html.match(NOTICE)?.[0], link = bar?.match(/<a\b[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/i);
  return bar ? { on: true, text: plain(bar.replace(link?.[0] ?? '', '')), page: link?.[1] ?? '', word: plain(link?.[2]) } : null;
}

/** Where the bar goes: before the header, or before the box around it, which may have a margin. */
function aboveHeader(m) {
  const header = elements(m, 'header')[0], box = header && ['div', 'section'].flatMap((n) => elements(m, n)).filter((e) => e?.start < header.start && e.end > header.start).sort((a, b) => a.start - b.start)[0];
  return header && { start: (box ?? header).start, boxed: !!box };
}

/** How the header stands on the page. A bar above it needs to know: a header that lies over the first picture would lie over the bar too. */
export function headerStyle(html, css) {
  const m = mask(html), header = elements(m, 'header')[0], main = m.search(/<main\b/i);
  if (!header || (main >= 0 && header.start > main)) return null;
  const names = ['header', ...(m.slice(header.start, header.inner).match(/\sclass="([^"]*)"/)?.[1].split(/\s+/).filter(Boolean) ?? []).map((c) => `.${c}`)], own = [], body = [], plainCss = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const wide = [...plainCss.matchAll(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g)].map((x) => [x.index, x.index + x[0].length]);
  let over = false, mixed = false;
  for (const { index, 1: selector, 2: rule } of plainCss.matchAll(/([^{}]+)\{([^{}]*)\}/g)) for (const s of selector.split(',').map((x) => x.trim())) {
    if (names.includes(s) || names.includes(s.replace(/^header(?=\.)/, '')) || names.includes(s.replace(/^body\s*>?\s*/, ''))) {
      const place = rule.match(/(?:^|[;\s])position\s*:\s*(\w+)/)?.[1], lies = /^(?:fixed|absolute)$/.test(place);
      if (place && wide.some(([from, to]) => index >= from && index < to)) mixed ||= lies !== over; else if (place) over = lies;
      own.push(rule);
    }
    if (s === 'body') body.push(rule);
  }
  const has = (list, re) => list.some((r) => re.test(r)), fixed = has(own, /position\s*:\s*fixed/);
  if (mixed || (over && aboveHeader(m).boxed)) return null; // over the picture on one screen and above it on the other
  if (has(body, /display\s*:\s*(?:flex|grid|inline)/) || (fixed && has(body, /padding(?:-top|-block)?\s*:\s*(?!0)/))) return null;
  return { over, dark: has(own, /background[^;]*var\(--color-deep\)/) };
}

const noticeCss = ({ over, dark }) => `
/* Notice bar above the header, set by the user in the dashboard */
.notice { position: relative; z-index: 1; padding: var(--space-2xs) var(--space-m); background: var(--color-${dark ? 'accent' : 'deep'}); color: var(--color-on-${dark ? 'accent' : 'deep'}); font-size: var(--text-small); line-height: 1.45; text-align: center; }
.notice p { max-width: none; margin: 0; color: inherit; font-size: inherit; hyphens: manual; }
.notice a { padding-block: var(--space-2xs); color: inherit; font-weight: 700; text-decoration: underline; text-underline-offset: 0.2em; white-space: nowrap; }
${over ? '.notice + header { position: absolute !important; top: auto !important; }\n' : ''}/* End of the notice bar */
`;

function notice(root, { on, text, page, word }) {
  const all = onlyPages(files(root)), css = styleSheet(root, all['index.html']), words = line(text, 200), target = all[page] ? page : '';
  if (on && !words) throw new Error('empty');
  const without = css?.text.replace(NOTICE_CSS, '\n').replace(/\n+$/, '\n'), style = css && headerStyle(all['index.html'], without);
  if (on && !style) return false;
  const link = target ? ` <a href="${target}">${escapeHtml(line(word, 30) || 'Mehr dazu')}</a>` : '';
  const next = each(all, (html) => {
    const old = html.match(NOTICE), clean = old ? html.replace(NOTICE, '') : html, top = aboveHeader(mask(clean));
    return on && top ? `${clean.slice(0, top.start)}<aside class="notice" aria-label="${website(root).language === 'de' ? 'Hinweis' : 'Notice'}"><p>${escapeHtml(words)}${link}</p></aside>\n${clean.slice(0, top.start).match(/[ \t]*$/)[0]}${clean.slice(top.start)}` : clean;
  });
  return save(root, { what: 'notice', on: !!on, label: on ? words : '', ...(on && { notice: { text: words, page: target, word: line(word, 30) } }), note: on ? `notice bar above the header of every page: "${words}"` : 'notice bar removed' }, { ...next, ...(css && { [css.file]: on ? without + noticeCss(style) : NOTICE_CSS.test(css.text) ? without : css.text }) });
}

// ---------------------------------------------------------------- For the dashboard

/** Everything the page "Einstellungen" shows. */
export function settings(root) {
  if (!existsSync(join(root, 'site', 'index.html'))) return null; // no website yet
  const all = files(root), pages = onlyPages(all);
  const known = menus(pages), json = website(root), last = openHistory(root).list().findLast((e) => e.notice)?.notice;
  return {
    pages: Object.fromEntries(Object.entries(pages).map(([file, html]) => {
      const title = titleOf(html), description = meta(html, 'description'), own = (what, same) => { const v = meta(html, `og:${what}`); return v === same ? '' : v; }, entry = known?.items.find((i) => i.page === file && !i.button);
      return [file, { title, description, social: { title: own('title', title), description: own('description', description), image: meta(html, 'og:image') }, hidden: hiddenFromGoogle(html), fixed: FIXED.test(file), legal: LEGAL.test(file), head: codeIn(headFile(root, file)),
        menu: known && !LEGAL.test(file) && (!entry || entry.simple) ? { shown: !!entry, name: entry?.text ?? nameLinks(pages['index.html'], file)[0]?.text ?? '' } : null }];
    })),
    menu: known?.items.map(({ text, button }) => ({ text, button })) ?? null,
    icon: hrefOf(pages['index.html'].match(new RegExp(`<link(?=\\s)(?=${attrs}\\srel=["'](?:shortcut )?icon["'])${attrs}>`, 'i'))?.[0] ?? '') ?? null,
    logo: logoOf(pages['index.html']),
    business: business(all),
    head: codeIn(headFile(root)),
    redirects: Object.entries(json.redirects ?? {}).map(([from, to]) => ({ from, to })),
    notice: noticeOf(pages['index.html']) ?? { on: false, text: '', page: '', word: '', ...last },
  };
}

const CHANGES = { seo, social, hidden, menu, order, address, redirects, icon, logo, business: changeBusiness, colors, head, notice };
/** Returns false when this cannot be changed by hand. Then nothing is written. */
export function change(root, data) {
  if (!Object.hasOwn(CHANGES, data.what)) throw new Error('not found');
  if (data.page && data.what !== 'notice' && !htmlFiles(root).includes(data.page)) throw new Error('not found');
  const result = CHANGES[data.what](root, data);
  return result?.id ? true : result ?? false;
}
