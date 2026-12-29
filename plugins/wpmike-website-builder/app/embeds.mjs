// Content of others, put into a page by click: newsletter form, booking, map, video or any piece of HTML. The same form as in guides/connect.md,
// so that agents and the check understand it: the code in its own small page site/embeds/<name>.html, a box in the website, embed.js loads the page into it.
// What a box needs (embed.js, its line in the head, its rules in the style sheet) stays when a box is taken back, others may need it too.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { styleSheet } from './actions.mjs';
import { openHistory } from './changes.mjs';
import { hosts, plainForm } from './check.mjs';
import { attrs, elements, escapeAttr, escapeHtml, mask, norm, setAttr, sharedArea } from './edit.mjs';
import { htmlFiles, slug, website } from './projects.mjs';
import { beforeHeadEnd, headFile, plain } from './settings.mjs';

const MAX = 200_000; // the HTML version of a newsletter form brings its whole style sheet
const line = (value, max) => norm(value).slice(0, max);
const sources = (root) => Object.fromEntries(htmlFiles(root).map((f) => [f, readFileSync(join(root, 'site', f), 'utf8')]));
const language = (root) => (website(root).language === 'de' ? 'de' : 'en');

// ---------------------------------------------------------------- What the code is

const PROVIDERS = [[/mailerlite\.com|ml-embedded/i, 'MailerLite', 'newsletter'], [/list-manage\.com|mailchimp\.com/i, 'Mailchimp', 'newsletter'], [/sibforms\.com|brevo\.com|sendinblue\.com/i, 'Brevo', 'newsletter'],
  [/klick-?tipp\.com/i, 'KlickTipp', 'newsletter'], [/activehosted\.com|activecampaign\.com/i, 'ActiveCampaign', 'newsletter'], [/cleverreach\.(?:com|de)/i, 'CleverReach', 'newsletter'], [/rapidmail\.(?:com|de)/i, 'rapidmail', 'newsletter'],
  [/calendly\.com/i, 'Calendly', 'booking'], [/\/\/(?:app\.)?cal\.com/i, 'Cal.com', 'booking'], [/calendar\.google\.com/i, 'Google Kalender', 'booking'], [/simplybook\./i, 'SimplyBook.me', 'booking'],
  [/google\.[a-z.]+\/maps|maps\.google/i, 'Google Maps', 'map'], [/openstreetmap\.org/i, 'OpenStreetMap', 'map'], [/youtube(?:-nocookie)?\.com|youtu\.be/i, 'YouTube', 'video'], [/vimeo\.com/i, 'Vimeo', 'video'],
  [/docs\.google\.com\/forms/i, 'Google Forms', 'form'], [/typeform\.com/i, 'Typeform', 'form'], [/tally\.so/i, 'Tally', 'form'], [/jotform\.com/i, 'Jotform', 'form'], [/spotify\.com/i, 'Spotify', 'other']];
// Statistics, advertising pixels, proof of ownership and chat windows show nothing at their place in the page
const HEAD = /googletagmanager\.com|google-analytics\.com|\bgtag\(|\bfbq\(|connect\.facebook\.net|\b_paq\b|matomo|hotjar|clarity\.ms|plausible\.io|snap\.licdn|analytics\.tiktok|google-site-verification|tawk\.to|crisp\.chat|intercom|userlike|tidio/i;

/** Words for the box: title for screen readers, heading, what it is, button. No "du" or "Sie": nothing in the files says for sure how the website speaks. */
const WORDS = {
  newsletter: { height: 420, de: ['Anmeldung zum Newsletter', 'Newsletter', 'Die Anmeldung', 'Anmeldung laden'], en: ['Newsletter sign-up', 'Newsletter', 'The sign-up form', 'Load the sign-up form'] },
  booking: { height: 700, de: ['Terminbuchung', 'Termin vereinbaren', 'Der Kalender', 'Termine anzeigen'], en: ['Booking', 'Book an appointment', 'The calendar', 'Show appointments'] },
  map: { height: 450, de: ['Karte', 'Anfahrt', 'Die Karte', 'Karte anzeigen'], en: ['Map', 'How to find us', 'The map', 'Show the map'] },
  video: { height: 400, de: ['Video', '', 'Das Video', 'Video laden'], en: ['Video', '', 'The video', 'Load the video'] },
  form: { height: 600, de: ['Formular', '', 'Das Formular', 'Formular laden'], en: ['Form', '', 'The form', 'Load the form'] },
  other: { height: 400, de: ['Inhalt', '', 'Dieser Inhalt', 'Inhalt laden'], en: ['Content', '', 'This content', 'Load the content'] },
};
const PRIVACY = { de: ['datenschutz.html', 'Datenschutzerklärung', 'Mehr dazu in der Datenschutzerklärung.'], en: ['privacy.html', 'privacy policy', 'More about this in the privacy policy.'] };

function suggest(root, code) {
  const known = PROVIDERS.find(([re]) => re.test(code)), addresses = hosts(code), foreign = addresses.length > 0 || !!known, lang = language(root);
  const provider = known?.[1] ?? (code.match(/\ssrc=["'](?:https?:)?\/\/([\w.-]+)/i)?.[1] ?? addresses[0] ?? '').toLowerCase().split('.').slice(-2).join('.');
  const kind = known?.[2] ?? 'other', [title, heading, what, button] = WORDS[kind][lang], more = existsSync(join(root, 'site', PRIVACY[lang][0])) ? ` ${PRIVACY[lang][2]}` : '';
  const click = lang === 'de' ? `${what} kommt von ${provider} und lädt erst nach einem Klick auf den Knopf. ${provider} erfährt dann zum Beispiel die IP-Adresse.` : `${what} comes from ${provider} and only loads after a click on the button. ${provider} then learns the IP address, for example.`;
  const now = !foreign ? (lang === 'de' ? 'Dieser Inhalt wird geladen.' : 'This content is loading.') : `${what} ${lang === 'de' ? 'kommt von' : 'comes from'} ${provider}.${more}`;
  return { provider, foreign, title, heading, button, text: { click: click + more, now }, height: +(code.match(/<iframe\b[^>]*\sheight=["']?(\d{2,4})(?:px)?["'\s>]/i)?.[1] ?? WORDS[kind].height) };
}

/** A pasted address instead of code, where the way to the code is certain. */
function fromLink(url) {
  const youtube = url.match(/^(?:https?:\/\/)?(?:www\.|m\.)?(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:\S*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]{11})(?![\w-])/)?.[1], vimeo = url.match(/^(?:https?:\/\/)?(?:www\.|player\.)?vimeo\.com\/(?:video\/)?(\d+)(?:\/(\w+)|\S*[?&]h=(\w+))?/);
  const video = (src) => `<iframe src="${src}" width="560" height="315" title="Video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`;
  if (youtube) return video(`https://www.youtube-nocookie.com/embed/${youtube}`);
  if (vimeo) return video(`https://player.vimeo.com/video/${vimeo[1]}?${vimeo[2] ?? vimeo[3] ? `h=${vimeo[2] ?? vimeo[3]}&amp;` : ''}dnt=1`);
  if (/^(?:https:\/\/)?calendly\.com\/[\w-]+(?:\/[\w-]+)?\/?$/.test(url)) return `<div class="calendly-inline-widget" data-url="https://${url.replace(/^https:\/\//, '')}" style="min-width:320px;height:700px;"></div>\n<script type="text/javascript" src="https://assets.calendly.com/assets/external/widget.js" async></script>`;
  return null;
}

const UNIVERSAL = /<script\b[^>]*>(?:(?!<\/script)[\s\S])*mailerlite\.com\/js\/universal\.js[\s\S]*?<\/script\s*>/i;
/** Looks at pasted code. Returns { code, ...suggested words }, or { problem }: why it cannot work that way, the dashboard has a sentence for each. */
export function readCode(root, data) {
  let code = String(data.code ?? '').replace(/\r\n?/g, '\n').trim(), added = false;
  if (!code) return { problem: 'empty' };
  if (code.length > MAX) return { problem: 'long' };
  if (!code.includes('<')) {
    const link = /^(?:https?:\/\/|www\.)?[\w-]+(?:\.[\w-]+)+(?:[/?#]\S*)?$/i.test(code), made = link && fromLink(code);
    if (!made) return { problem: !link ? 'noCode' : /google\.[a-z.]+\/maps|maps\.(?:google|app)/i.test(code) ? 'linkMap' : 'link' };
    code = made;
  }
  const seen = code.replace(/<!--[\s\S]*?-->/g, ''), rest = seen.replace(/<(script|style|noscript|iframe|textarea|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '');
  if (/<!doctype|<\/?(?:html|head|body)\b/i.test(rest)) return { problem: 'page' };
  if (/<(?:script|style|noscript|iframe|textarea|template)\b|<!--|<[a-z/][^>]*$/i.test(rest)) return { problem: 'cut' };
  // MailerLite gives two parts. The first one may already be in the head, as their guide says, but the box is a page of its own
  const script = UNIVERSAL.test(code), place = /\bml-embedded\b/.test(rest);
  if (script && !place) return { problem: 'noPlace' };
  if (place && !script) {
    const own = [headFile(root), ...(htmlFiles(root).includes(data.page) ? [headFile(root, data.page)] : [])].map((f) => (existsSync(f) ? readFileSync(f, 'utf8').match(UNIVERSAL)?.[0] : null)).find(Boolean);
    if (!own) return { problem: 'noScript' };
    code = `${own}\n${code}`;
    added = true;
  }
  const visible = /<(?:iframe|form)\b/i.test(seen.replace(/<(script|noscript)\b[\s\S]*?<\/\1\s*>/gi, '')) || PROVIDERS.some(([re]) => re.test(code));
  const empty = !/<(?!meta\b|link\b)[a-z]/i.test(rest) && !/<script\b[^>]*\ssrc=|document\.write/i.test(seen); // nothing in it that anybody could see
  if (!visible && (HEAD.test(code) || empty) && /<[a-z]/i.test(seen)) return { problem: 'head' };
  if (plainForm(code)) return { problem: 'form' };
  code = code.replace(/\/\/(?:www\.)?youtube\.com(?=\/embed\/)/g, '//www.youtube-nocookie.com').replace(/(player\.vimeo\.com\/video\/\d+)(\?[^"'\s<>]*)?/g, (all, url, query = '') => (/[?&;]dnt=1/.test(query) ? all : `${url}${query ? `${query}&amp;` : '?'}dnt=1`));
  return { code, added, ...suggest(root, code) };
}

// ---------------------------------------------------------------- Boxes in the source

/** All boxes of a page, in the order the browser finds them. */
function boxes(html) {
  const m = mask(html);
  return [...m.matchAll(new RegExp(`<([a-z][a-z0-9]*)(?=\\s)(?=${attrs}\\sdata-embed="([\\w-]+)")${attrs}>`, 'gi'))].map((tag) => {
    const el = elements(m, tag[1]).find((e) => e?.start === tag.index);
    return el && { ...el, name: tag[2], tag: html.slice(el.start, el.inner), source: html.slice(el.start, el.end) };
  });
}
const attr = (tag, name) => plain(tag.match(new RegExp(`\\s${name}="([^"]*)"`, 'i'))?.[1]);
// In each: start tag, content, end tag
const HEADING = /(<h[2-6]\b[^>]*>)([\s\S]*?)(<\/h[2-6]>)/i, TEXT = /(<p\b[^>]*>)([\s\S]*?)(<\/p>)/i, BUTTON = /(<button\b[^>]*>)([\s\S]*?)(<\/button>)/i, BODY = /(<body\b[^>]*>\n?)([\s\S]*?)(\n?<\/body>\s*(?:<\/html>\s*)?$)/i;
const LINK = /<a\b[^>]*>([^<]*)<\/a>/i;
const page = (root, name) => join(root, 'site', 'embeds', `${name}.html`);

/** The words of a box. null: it holds something that cannot be written back safely. */
function wordsOf(source) {
  const read = (inside) => (inside === undefined || inside.includes('<') ? null : plain(inside)), text = source.match(TEXT)?.[2].replace(LINK, '$1'); // one link in the text is fine
  return { heading: HEADING.test(source) ? read(source.match(HEADING)[2]) : '', text: source.match(/<p\b/gi)?.length === 1 ? read(text) : null, button: read(source.match(BUTTON)?.[2]) };
}

/** The box the user clicked, for changing it. {}: it does not have the usual form. */
export function readBox(root, { page: file, index, name }) {
  const all = sources(root), box = all[file] && boxes(all[file])[index];
  if (box?.name !== name || !existsSync(page(root, name))) return {};
  const code = readFileSync(page(root, name), 'utf8').match(BODY)?.[2], found = wordsOf(box.source);
  if (code === undefined || found.button === null) return {};
  return { box: { ...found, code, provider: attr(box.tag, 'data-provider'), foreign: hosts(code).length > 0, words: suggest(root, code).text, now: attr(box.tag, 'data-load') === 'now', places: Object.values(all).flatMap(boxes).filter((b) => b?.name === name).length } };
}

// ---------------------------------------------------------------- Changes

export const RULES = [[/\.embed\s*[{,]/, `.embed { display: grid; justify-items: start; gap: var(--space-s); padding: var(--space-l); border-radius: var(--radius-card); background: var(--color-surface); color: var(--color-text); }
.embed .btn { border: 0; font: inherit; font-weight: 700; cursor: pointer; }
.embed:has(iframe) { padding: 0; background: transparent; } /* loaded: the content gets the whole width */`],
[/\.embed-place\s*[{,]/, '.embed-place { width: 100%; max-width: var(--container); margin-inline: auto; padding: var(--space-l) var(--space-m); } /* a box between two sections */']];
const block = (file) => readFileSync(new URL(`blocks/${file}`, import.meta.url));

/** embed.js, if it is not there or from an older version of the plugin. */
const script = (root) => { const file = join(root, 'site', 'embed.js'); return existsSync(file) && readFileSync(file).equals(block('embed.js')) ? {} : { 'embed.js': block('embed.js') }; };
/** Everything a page with a box needs and does not have yet: { path: content }. null: the website has no style sheet of its own. */
function needs(root, file, html) {
  const css = styleSheet(root, html), missing = css && RULES.filter(([re]) => !re.test(css.text)).map(([, rules]) => rules).join('\n');
  return css && { ...script(root),
    ...(!existsSync(join(root, 'site', 'embeds', 'embed.css')) && { 'embeds/embed.css': block('embed.css') }),
    ...(missing && { [css.file]: `${css.text.trimEnd()}\n\n/* Box for content of other providers, embed.js loads it */\n${missing}\n` }),
    ...(!/<script\b[^>]*\ssrc="embed\.js"/i.test(html) && { [file]: beforeHeadEnd(html, '<script src="embed.js" defer></script>') }) };
}

const wrap = (box) => `<div class="embed-place">\n${box}\n</div>`;
/** The place behind the n-th <tag> of the page. null: the source has changed meanwhile. */
function placeOf(html, { tag, index, count } = {}) {
  if (!/^[a-z][a-z0-9]*$/.test(tag)) return null;
  const m = mask(html), all = elements(m, tag), el = all[index];
  return el && all.length === count && !sharedArea(m, el.start) ? el.end : null;
}

/** What the user typed, or an error with the reason. */
function values(data, foreign) {
  const out = { provider: foreign ? line(data.provider, 60) : '', heading: line(data.heading, 120), text: line(data.text, 600), button: line(data.button, 40), now: !!data.now || !foreign };
  if (foreign && !out.provider) throw new Error('box provider');
  if (!out.button) throw new Error('empty');
  return out;
}
/** Visitors have to read who gets their data before they click, the check wants it too. */
const named = (text, provider) => { if (!text.includes(provider)) throw new Error('box name'); return text; };
/** The words for the privacy page in the text are a link. old: the one that was there. */
function withLink(root, text, old) {
  const [file, word] = PRIVACY[language(root)], [tag, inside] = old ?? (existsSync(join(root, 'site', file)) ? [`<a href="${file}">${word}</a>`, word] : ['', '']), at = tag ? text.lastIndexOf(plain(inside)) : -1;
  return at < 0 ? escapeHtml(text) : escapeHtml(text.slice(0, at)) + tag + escapeHtml(text.slice(at + plain(inside).length));
}

const save = (root, entry, edits, added, whole) => !!openHistory(root).apply({ by: 'user', kind: 'settings', what: 'embed', ...entry }, edits, added, null, whole);
const note = (v, name) => `the box "${name}" with content of ${v.provider || 'the user'} (site/embeds/${name}.html, see guide connect)${v.provider ? `${v.now ? ', it loads without a click, so it needs the consent of the visitors' : ''}. Does the privacy page say so?` : ''}`;

function add(root, data) {
  const read = readCode(root, data), file = data.page, was = sources(root)[file];
  if (read.problem) throw new Error(`box ${read.problem}`);
  const v = values(data, read.foreign), extra = needs(root, file, was), html = extra?.[file] ?? was, at = placeOf(html, data.after);
  if (!extra || at === null) return false;
  const base = slug(v.provider || read.title).slice(0, 40), title = v.provider ? `${read.title} ${language(root) === 'de' ? 'von' : 'from'} ${v.provider}` : read.title;
  let name = base;
  for (let n = 2; existsSync(page(root, name)); n++) name = `${base}-${n}`;
  const small = `<!DOCTYPE html>\n<html lang="${website(root).language}">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<meta name="robots" content="noindex">\n<title>${escapeHtml(title)}</title>\n<link rel="stylesheet" href="../fonts.css">\n<link rel="stylesheet" href="../tokens.css">\n<link rel="stylesheet" href="embed.css">\n<script src="../embed.js" defer></script>\n</head>\n<body>\n${read.code}\n</body>\n</html>\n`;
  const box = `<div class="embed" data-embed="${name}"${v.provider ? ` data-provider="${escapeAttr(v.provider)}"` : ''} data-title="${escapeAttr(read.title)}" data-height="${read.height}"${v.now ? ' data-load="now"' : ''}>
${v.heading ? `  <h3>${escapeHtml(v.heading)}</h3>\n` : ''}  <p>${withLink(root, named(v.text || read.text.now, v.provider))}</p>
  <button class="btn" type="button">${escapeHtml(v.button)}</button>
</div>`;
  return save(root, { page: file, box: name, act: 'add', label: v.provider || read.title, note: `put in by click${data.where ? ` after "${line(data.where, 80)}"` : ''}: ${note(v, name)}` }, [{ file, start: at, end: at, text: `\n\n${wrap(box)}` }], extra, { [`embeds/${name}.html`]: small });
}

/** The code, the words, and whether it loads at once. The same box on other pages changes too. */
function edit(root, data) {
  const all = sources(root), { box } = readBox(root, data);
  if (!box) return false;
  const read = norm(data.code) === norm(box.code) ? box : readCode(root, data);
  if (read.problem) throw new Error(`box ${read.problem}`);
  const v = values(data, read.foreign), { source } = boxes(all[data.page])[data.index], open = source.match(new RegExp(`^<${attrs}>`))[0];
  let tag = v.provider ? setAttr(open, 'data-provider', v.provider) : open.replace(/\sdata-provider="[^"]*"/i, '');
  tag = v.now ? setAttr(tag, 'data-load', 'now') : tag.replace(/\sdata-load="[^"]*"/i, '');
  let next = tag + source.slice(open.length);
  const fill = (re, inside) => { next = next.replace(re, (_, start, old, end) => start + inside(old) + end); };
  if (box.heading !== null && v.heading !== box.heading) {
    if (!v.heading) next = next.replace(new RegExp(`\\s*${HEADING.source}`, 'i'), '');
    else if (box.heading) fill(HEADING, () => escapeHtml(v.heading));
    else next = next.replace(/([ \t]*)<p\b/i, (p, gap) => `${gap}<h3>${escapeHtml(v.heading)}</h3>\n${p}`);
  }
  if (box.text !== null && v.text !== box.text) fill(TEXT, (old) => withLink(root, v.text, old.match(LINK)));
  if (v.button !== box.button) fill(BUTTON, () => escapeHtml(v.button));
  named(plain(next.slice(tag.length)), v.provider);
  const edits = next === source ? [] : Object.entries(all).flatMap(([file, html]) => boxes(html).filter((b) => b?.source === source).map((b) => ({ file, start: b.start, end: b.end, text: next })));
  if (read.code !== box.code) { const m = readFileSync(page(root, data.name), 'utf8').match(BODY), start = m.index + m[1].length; edits.push({ file: `embeds/${data.name}.html`, start, end: start + m[2].length, text: read.code }); }
  return !edits.length || save(root, { page: data.page, box: data.name, act: 'change', label: v.provider || v.heading || data.name, note: `changed by click: ${note(v, data.name)}` }, edits, script(root));
}

/** The box together with everything around it that holds nothing else. */
function alone(html, box) {
  const m = mask(html), around = ['div', 'section', 'article', 'aside'].flatMap((t) => elements(m, t)).filter((e) => e && e.start < box.start && e.end > box.end).sort((a, b) => b.start - a.start);
  let out = { start: box.start, end: box.end };
  for (const e of around) { if ((html.slice(e.inner, out.start) + html.slice(out.end, e.innerEnd)).trim()) break; out = { start: e.start, end: e.end }; }
  return out;
}
/** With the empty line before it. */
const cut = (html, { start, end }) => ({ start: start - html.slice(0, start).match(/\s*$/)[0].length, end, text: '' });

function move(root, data) {
  const file = data.page, was = sources(root)[file];
  if (boxes(was)[data.index]?.name !== data.name) return false;
  const extra = needs(root, file, was), html = extra?.[file] ?? was, at = placeOf(html, data.after);
  if (!extra || at === null) return false;
  const box = boxes(html)[data.index], old = alone(html, box), whole = html.slice(old.start, old.end), gone = cut(html, old);
  if (at >= gone.start && at <= gone.end) return true; // it stands there already
  return save(root, { page: file, box: data.name, act: 'move', label: attr(box.tag, 'data-provider') || data.name, note: `moved by click${data.where ? `, now after "${line(data.where, 80)}"` : ''}: the box "${data.name}"` },
    [{ file, ...gone }, { file, start: at, end: at, text: `\n\n${/^<(?:section\b|div class="embed-place")/.test(whole) ? whole : wrap(box.source)}` }], extra);
}

function remove(root, data) {
  const all = sources(root), html = all[data.page], box = boxes(html)[data.index];
  if (box?.name !== data.name) return false;
  const last = Object.values(all).flatMap(boxes).filter((b) => b?.name === data.name).length === 1 && existsSync(page(root, data.name)), provider = attr(box.tag, 'data-provider');
  return save(root, { page: data.page, box: data.name, act: 'remove', on: false, label: provider || data.name, note: `removed by click: the box "${data.name}"${provider ? `. Is ${provider} still named in the privacy page?` : ''}` }, [{ file: data.page, ...cut(html, alone(html, box)) }], {}, last ? { [`embeds/${data.name}.html`]: null } : {});
}

const DO = { add, change: edit, move, remove };
/** Returns false when this place or box cannot be changed by click. Then nothing is written. */
export function embed(root, data) {
  if (!Object.hasOwn(DO, data.do) || !htmlFiles(root).includes(data.page)) throw new Error('not found');
  return DO[data.do](root, data);
}
