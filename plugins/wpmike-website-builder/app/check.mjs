// Static quality check for a draft or the finished website. No dependencies.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const COLORS = ['bg', 'surface', 'text', 'muted', 'heading', 'primary', 'on-primary', 'accent', 'on-accent', 'deep', 'on-deep', 'line'].map((n) => `--color-${n}`);
const OTHER = ['--font-heading', '--font-body', '--weight-heading', '--tracking-heading', '--text-hero', '--text-h2', '--text-h3', '--text-lead',
  '--text-body', '--text-small', '--space-2xs', '--space-xs', '--space-s', '--space-m', '--space-l', '--space-xl', '--space-section', '--container',
  '--radius-button', '--radius-card', '--shadow'];
const PAIRS = [['text', 'bg'], ['text', 'surface'], ['muted', 'bg'], ['muted', 'surface'], ['heading', 'bg'], ['heading', 'surface'],
  ['on-primary', 'primary'], ['on-accent', 'accent'], ['on-deep', 'deep']];
const TOKEN_ONLY = /^(margin|padding|gap|row-gap|column-gap|font-size|font-family|font|border-radius|box-shadow)(-|$)/;

export function parseTokens(css) {
  const tokens = {};
  for (const m of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(--[a-z0-9-]+)\s*:\s*([^;}]+)/g)) tokens[m[1]] = m[2].trim();
  return tokens;
}

export function luminance(hex) {
  let h = hex.replace('#', '');
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  const [r, g, b] = [0, 2, 4].map((i) => {
    const v = parseInt(h.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

export function contrastProblems(tokens) {
  const out = [];
  for (const [fg, bg] of PAIRS) {
    const a = tokens[`--color-${fg}`], b = tokens[`--color-${bg}`];
    if (!a || !b) continue;
    const c = contrast(a, b);
    if (c < 4.5) out.push(`contrast ${fg} on ${bg} is ${c.toFixed(2)}, needs 4.5`);
  }
  return out;
}

function checkTokens(css) {
  const t = parseTokens(css);
  const out = [...COLORS, ...OTHER].filter((n) => !t[n]).map((n) => `tokens.css: ${n} is missing`);
  for (const n of COLORS) if (t[n] && !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(t[n])) out.push(`tokens.css: ${n} must be a plain hex colour`);
  return out.length ? out : contrastProblems(t).map((p) => `tokens.css: ${p}`);
}

function checkStyle(css) {
  const out = [];
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
  if (/@import|url\(\s*['"]?(https?:)?\/\//i.test(clean)) out.push('style.css: external resource');
  for (const [, selector, rules] of clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const breaks = rules.match(/word-break\s*:\s*break-(?:all|word)/i) ?? (/(^|[\s,>+~(])h[1-6]\b/i.test(selector) && rules.match(/(?:overflow-wrap|word-wrap)\s*:\s*(?:anywhere|break-word)|hyphens\s*:\s*auto/i));
    if (breaks) out.push(`style.css: "${breaks[0]}" in "${selector.trim().replace(/\s+/g, ' ')}" breaks words anywhere. Size a headline for its longest word, &shy; shows where a very long one may be divided`);
  }
  for (const m of clean.matchAll(/([a-z-]+)\s*:\s*([^;{}]+)(?=[;}])/gi)) {
    const [prop, value] = [m[1].toLowerCase(), m[2].trim()];
    if (/#[0-9a-f]{3,8}\b|\b(rgb|hsl|oklch|lab)a?\(|\b(white|black)\b/i.test(value)) out.push(`style.css: fixed colour in "${prop}: ${value}"`);
    if (!TOKEN_ONLY.test(prop)) continue;
    if (prop === 'font-family' && !/var\(|inherit/.test(value)) out.push(`style.css: fixed font in "${prop}: ${value}"`);
    const free = /^(margin|padding|gap|row-gap|column-gap)/.test(prop) ? value.replace(/clamp\((?:[^()]|\([^()]*\))*\)/g, '') : value; // spacing that grows with the window is fine
    const fixed = [...free.matchAll(/(-?[\d.]+)(px|rem|vw|vh)\b/g)].some((n) => n[2] !== 'px' || Math.abs(+n[1]) > 3);
    if (fixed) out.push(`style.css: use a token in "${prop}: ${value}"`);
  }
  return out;
}

/** A page carried by very large type needs no picture. The sign is a token, so that it survives the choice of an example. */
function isPoster(dir) {
  const [tokens, style] = ['tokens.css', 'style.css'].map((f) => readFileSync(join(dir, f), 'utf8'));
  const sizes = [...(parseTokens(tokens)['--text-poster'] ?? '').matchAll(/([\d.]+)(?:vw|cqi|cqw)\b/g)].map((m) => +m[1]);
  return Math.max(0, ...sizes) >= 8 && /font-size\s*:[^;}]*var\(--text-poster\)/.test(style);
}

function checkPage(dir, file, html) {
  const out = [];
  const say = (m) => out.push(`${file}: ${m}`);
  const head = (re) => (html.match(re)?.[1] ?? '').trim();
  if (!/^<!doctype html>/i.test(html.trim())) say('doctype is missing');
  if (!/<html[^>]+lang=/i.test(html)) say('lang is missing');
  if (!/<meta[^>]+name="viewport"/i.test(html)) say('viewport is missing');
  const title = head(/<title>([\s\S]*?)<\/title>/i), desc = head(/<meta[^>]+name="description"[^>]+content="([^"]*)"/i);
  if (!title || title.length > 65) say(`title has ${title.length} characters, needs 1 to 65`);
  if (desc.length < 70 || desc.length > 165) say(`description has ${desc.length} characters, needs 70 to 165`);
  const h1 = (html.match(/<h1[\s>]/gi) ?? []).length;
  if (h1 !== 1) say(`${h1} h1 headings, needs exactly 1`);
  if (/\sstyle\s*=\s*"/i.test(html)) say('style attribute');
  if (/\son[a-z]+\s*=\s*"/i.test(html)) say('inline event handler');
  if (/<script(?![^>]*(src=|application\/ld\+json))/i.test(html)) say('inline script');
  if (/<(?:iframe|object|embed)\b/i.test(html)) say('content of another provider directly in the page. It belongs into embeds/, behind a button: website guide connect');
  if (/<(?:img|script|link(?![^>]*rel="(?:canonical|alternate)")|source|video)\b[^>]+(?:src|href)="(https?:)?\/\//i.test(html)) say('external resource');
  if (/(?:fill|stroke|stop-color)="#|(?:fill|stroke|stop-color)="(?:white|black|rgb)/i.test(html)) say('fixed colour in an SVG, use var(--color-...) in a class');
  if (/—|&mdash;|\s--\s/.test(html)) say('em dash or double hyphen in the text');
  if (/lorem ipsum|\bTODO\b|\bXXX\b|\[[A-Z][^\]]{2,40}\]/.test(html.replace(/<script[\s\S]*?<\/script>/g, ''))) say('placeholder text');
  for (const m of html.matchAll(/<img\b[^>]*>/gi)) if (!/\salt=/.test(m[0]) || !/\swidth=/.test(m[0])) say('image without alt or width');
  if (file === 'index.html') {
    const wide = (re, min) => [...html.matchAll(re)].filter((m) => +m[1] >= min).length;
    const large = wide(/<img\b[^>]*\swidth="(\d+)"/gi, 600) + wide(/<svg\b[^>]*\sviewBox="\S+ \S+ ([\d.]+)/gi, 300);
    if (!large && !isPoster(dir)) say('no large picture, needs at least one');
  }
  for (const m of html.matchAll(/\s(?:href|src)="([^"]+)"/gi)) {
    const url = m[1];
    if (/^(https?:|mailto:|tel:|data:)/i.test(url)) continue;
    const [path, hash] = url.split('#');
    const target = path || file;
    if (target !== 'fonts.css' && !existsSync(join(dir, target))) say(`link to missing file ${url}`);
    else if (hash && target.endsWith('.html')) {
      const page = path ? readFileSync(join(dir, target), 'utf8') : html;
      if (!new RegExp(`\\sid="${hash.replace(/[^\w-]/g, '')}"`).test(page)) say(`link to missing anchor ${url}`);
    }
  }
  return out;
}

/** Own scripts: the hosting blocks nothing, but visitors' privacy and the click editor need this. The editor finds a text by counting elements, so a script must not add any. */
function checkScript(file, js) {
  const code = js.replace(/\/\*[\s\S]*?\*\/|(^|\s)\/\/.*$/gm, ' '), out = [];
  if (/['"`](https?:)?\/\/|\bfetch\s*\(|XMLHttpRequest|\bimport\b|sendBeacon/.test(code)) out.push(`${file}: loads or sends something, a script works with the page only`);
  if (/localStorage|sessionStorage|document\.cookie/.test(code)) out.push(`${file}: stores something on the visitor's device`);
  if (/createElement|innerHTML|outerHTML|insertAdjacent|cloneNode|\.(append|appendChild|prepend|before|after|remove|replaceWith|replaceChildren|insertBefore)\s*\(/.test(code.replace(/classList\.remove/g, ''))) out.push(`${file}: adds, moves or removes elements. Write everything into the HTML and only show, hide and mark it`);
  return out;
}

const BLOCKS = ['contact.js', 'embed.js']; // from the plugin: they may do what own scripts may not, so they have to be exactly these files
const checkBlock = (dir, file) => (readFileSync(join(dir, file)).equals(readFileSync(new URL(`blocks/${file}`, import.meta.url))) ? []
  : [`${file}: is not the file of the plugin any more. Put it back with "website block ${file.slice(0, -3)}". An own script needs another name`]);

export function check(dir) {
  const missing = ['index.html', 'tokens.css', 'style.css'].filter((f) => !existsSync(join(dir, f)));
  if (missing.length) return missing.map((f) => `${f} is missing`);
  const read = (f) => readFileSync(join(dir, f), 'utf8');
  const pages = readdirSync(dir).filter((f) => f.endsWith('.html')), scripts = readdirSync(dir).filter((f) => f.endsWith('.js'));
  return [...checkTokens(read('tokens.css')), ...checkStyle(read('style.css')), ...scripts.flatMap((f) => (BLOCKS.includes(f) ? checkBlock(dir, f) : checkScript(f, read(f)))), ...pages.flatMap((f) => checkPage(dir, f, read(f)))];
}

// ---------------------------------------------------------------- Contact form and content of other providers, see guides/connect.md

const noComments = (html) => html.replace(/<!--[\s\S]*?-->/g, '');
const words = (html) => html.replace(/<(script|style)\b[\s\S]*?<\/\1\s*>|<[^>]*>/gi, ' ').replace(/&amp;/g, '&').replace(/&shy;/g, '').replace(/\s+/g, ' ');
/** All start tags with this name (a regular expression): { tag, at, end, name of attribute: value }. */
const tags = (html, name) => [...html.matchAll(new RegExp(`<(${name})(?=[\\s>/])((?:[^>"']|"[^"]*"|'[^']*')*)>`, 'gi'))].map((m) => ({ tag: m[1].toLowerCase(), at: m.index, end: m.index + m[0].length,
  ...Object.fromEntries([...m[2].matchAll(/([a-z][\w-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/gi)].map(([, k, a, b, c]) => [k.toLowerCase(), a ?? b ?? c ?? ''])) }));
/** Addresses of others in a piece of code. */
export const hosts = (html) => [...noComments(html).matchAll(/(?:https?:|["'(=])\\?\/\\?\/([a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,})/gi)].map((m) => m[1].toLowerCase()).filter((h) => !/(^|\.)(w3|schema)\.org$/.test(h));
/** A form that the browser itself would send to another server, or nobody. The hosting blocks that. */
export function plainForm(html) {
  const page = noComments(html), foreign = (url) => /^(https?:)?\/\//.test(url ?? ''), forms = tags(page, 'form'), scripts = tags(page, 'script').filter((s) => s.src !== '../embed.js');
  return forms.length > 0 && !scripts.some((s) => foreign(s.src)) && (!scripts.length || forms.some((f) => foreign(f.action)));
}
const loads = (html, script) => tags(html, 'script').some((s) => s.src === script && 'defer' in s);

/** The hosting sends exactly this form. Everything it needs is named at once. */
function checkForms(file, page, css, legal) {
  const forms = tags(page, 'form').map((f) => ({ ...f, html: page.slice(f.at, page.indexOf('</form>', f.at) < 0 ? undefined : page.indexOf('</form>', f.at)) }));
  const isContact = (f) => f.action === 'kontakt.php' || /(^|\s)contact-form(\s|$)/.test(f.class ?? ''), contact = forms.filter(isContact), out = [];
  if (contact.length < forms.length) out.push(`${file}: a form that is not the contact form. The hosting sends no other form. Newsletter, booking and the like: website guide connect`);
  if (contact.length > 1) out.push(`${file}: ${contact.length} contact forms, one per page is enough`);
  if (!contact.length) return out;
  const [form] = contact, missing = [], need = (ok, what) => { if (!ok) missing.push(what); };
  const fields = tags(form.html, 'input|textarea|select'), field = (name) => fields.find((f) => f.name === name) ?? {};
  const labels = [...form.html.matchAll(/<label\b[\s\S]*?<\/label>/gi)].map((m) => ({ at: m.index, end: m.index + m[0].length, for: tags(m[0], 'label')[0].for, html: m[0] }));
  const labelOf = (f) => labels.find((l) => (f.id && l.for === f.id) || (l.at < f.at && f.at < l.end));
  need(/(^|\s)contact-form(\s|$)/.test(form.class ?? ''), 'class="contact-form"');
  need(form.action === 'kontakt.php' && /^post$/i.test(form.method ?? ''), 'action="kontakt.php" method="post"');
  for (const text of ['ok', 'error', 'limit', 'later']) need(form[`data-${text}`]?.trim(), `the message data-${text}`);
  need('required' in field('name'), 'field name="name", required');
  need(field('email').type === 'email' && 'required' in field('email'), 'field name="email" type="email", required');
  need(field('nachricht').tag === 'textarea' && 'required' in field('nachricht'), 'textarea name="nachricht", required');
  need(field('datenschutz').type === 'checkbox' && field('datenschutz').value === '1' && 'required' in field('datenschutz'), 'checkbox name="datenschutz" value="1", required');
  need(labelOf(field('datenschutz'))?.html.includes(`href="${legal}`), `link to ${legal} in the label of the checkbox`);
  need(field('ts').type === 'hidden', '<input type="hidden" name="ts" value="">');
  need(/class="hp"(?:(?!<\/div>)[\s\S])*name="website"/.test(form.html) && /\.hp\s*\{[^}]*position\s*:\s*absolute/.test(css), 'field name="website" in <div class="hp">, moved out of sight in style.css with position: absolute');
  for (const f of fields.filter((x) => !/^[a-z_]{2,30}$/.test(x.name ?? '') || /^(file|password|submit|image)$/.test(x.type))) missing.push(`a field that can be sent instead of "${f.name ?? f.id ?? f.type ?? f.tag}": names with 2 to 30 small letters or _, no files and passwords`);
  for (const f of fields.filter((x) => x.type !== 'hidden' && !labelOf(x))) missing.push(`a label for "${f.name}"`);
  need(tags(form.html, '\\w+').some((t) => t.role === 'status'), 'an empty element with role="status" for the messages');
  need(tags(form.html, 'button').some((b) => (b.type ?? 'submit') === 'submit'), 'button type="submit"');
  need(tags(page, '\\w+').some((t) => t.id === 'kontakt'), 'id="kontakt" on the section around the form');
  need(loads(page, 'contact.js'), '<script src="contact.js" defer></script>, from "website block contact"');
  const secret = form.html.replace(/<[^>]*>/g, ' ').match(/passwort|password|kennwort|kreditkarte|credit card|\bpin\b|\btan\b|\biban\b|\bbic\b|kontonummer|steuer-?id|personalausweis/i)?.[0]; // the hosting takes such a form for a trap and never sends it
  if (secret) out.push(`${file}: the contact form mentions "${secret}". The hosting blocks forms that ask for secret data, also as a warning. Take it out`);
  if (missing.length) out.push(`${file}: contact form without ${missing.join('; ')}. The whole form: website guide connect`);
  return out;
}

/** Content of other providers: only behind a button, and named in the privacy page. */
function checkEmbeds(dir, pages, legal) {
  const folder = join(dir, 'embeds'), files = existsSync(folder) ? readdirSync(folder).filter((f) => f.endsWith('.html')) : [], used = new Set(), providers = new Set(), out = [];
  for (const [file, page] of Object.entries(pages)) {
    const boxes = tags(page, '\\w+').filter((t) => 'data-embed' in t);
    if (/\shref="embeds\//i.test(page)) out.push(`${file}: link into embeds/. Only the box with the button may open it`);
    if (boxes.length && !loads(page, 'embed.js')) out.push(`${file}: <script src="embed.js" defer></script> is missing, from "website block embed"`);
    for (const box of boxes) {
      const name = box['data-embed'], provider = box['data-provider']?.trim(), button = page.indexOf('</button>', box.end), ask = button < 0 ? '' : page.slice(box.end, button), missing = [];
      used.add(`${name}.html`);
      if (provider) providers.add(provider);
      if (!files.includes(`${name}.html`)) missing.push(`the page embeds/${name}.html`);
      if (!provider) { if (!files.includes(`${name}.html`) || hosts(readFileSync(join(folder, `${name}.html`), 'utf8')).length) missing.push('data-provider, the name of the provider'); } else if (!words(ask).includes(provider)) missing.push(`"${provider}" in the text above the button`);
      if (!box['data-title']?.trim()) missing.push('data-title for screen readers');
      if (!/<button\b/i.test(ask) || /data-embed=/.test(ask)) missing.push('a button that loads the content');
      if (missing.length) out.push(`${file}: box "${name}" without ${missing.join('; ')}. The whole box: website guide connect`);
    }
  }
  for (const file of files) {
    const page = noComments(readFileSync(join(folder, file), 'utf8')), say = (m) => out.push(`embeds/${file}: ${m}`);
    if (!used.has(file)) say('no page has a box for it. Make one, or delete the file');
    if (!tags(page, 'meta').some((m) => m.name === 'robots' && /noindex/i.test(m.content))) say('<meta name="robots" content="noindex"> is missing');
    if (!loads(page, '../embed.js')) say('<script src="../embed.js" defer></script> is missing');
    if (plainForm(page)) say('a plain form without the script of the provider. The hosting does not send it: take the iframe or script version, or a button to the page of the provider, see website guide connect');
  }
  const text = pages[legal] && words(pages[legal]);
  if (text) for (const p of providers) if (!text.toLowerCase().includes(p.toLowerCase())) out.push(`${legal}: says nothing about ${p}, see website guide legal`);
  if (text && providers.size && /bindet keine Inhalte anderer Anbieter ein/.test(text)) out.push(`${legal}: still says that there is no content of other providers, see website guide legal`);
  return out;
}

/** Additional rules for the finished website: what search engines, AI answers, visitors and the hosting need. */
export function checkSite(dir, language) {
  const read = (f) => readFileSync(join(dir, f), 'utf8');
  const pages = readdirSync(dir).filter((f) => f.endsWith('.html')), html = Object.fromEntries(pages.map((f) => [f, read(f)]));
  if (!html['index.html']) return [];
  const out = [], seen = {};
  for (const [file, page] of Object.entries(html)) {
    for (const [what, re] of [['title', /<title>([\s\S]*?)<\/title>/i], ['description', /<meta[^>]+name="description"[^>]+content="([^"]*)"/i]]) {
      const value = page.match(re)?.[1].trim();
      if (value && seen[what + value]) out.push(`${file}: same ${what} as ${seen[what + value]}`); else seen[what + value] = file;
    }
    if (!/<meta[^>]+property="og:title"/i.test(page)) out.push(`${file}: og:title is missing`);
    for (const m of page.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) { try { JSON.parse(m[1]); } catch { out.push(`${file}: structured data is not valid JSON`); } }
    if (!/<link[^>]+rel="icon"/i.test(page)) out.push(`${file}: small icon for the browser tab is missing`);
  }
  if (!/application\/ld\+json/i.test(html['index.html'])) out.push('index.html: structured data about the business is missing');
  const legal = language === 'de' ? ['impressum.html', 'datenschutz.html'] : ['privacy.html'], privacy = legal.at(-1), clean = Object.fromEntries(pages.map((f) => [f, noComments(html[f])]));
  for (const file of pages) out.push(...checkForms(file, clean[file], read('style.css'), privacy));
  if (clean[privacy] && pages.some((f) => /<form\b/i.test(clean[f])) && !clean[privacy].includes('id="contact-form"')) out.push(`${privacy}: the part about the contact form is missing, its heading has id="contact-form", see website guide legal`);
  out.push(...checkEmbeds(dir, clean, privacy));
  for (const file of legal) {
    if (!html[file]) { out.push(`${file} is missing`); continue; }
    for (const page of pages) if (page !== file && !html[page].includes(`href="${file}"`)) out.push(`${page}: no link to ${file}`);
  }
  return out;
}
