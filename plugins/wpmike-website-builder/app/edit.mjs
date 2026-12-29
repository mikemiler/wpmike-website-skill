// Changes texts and pictures directly in the HTML source, without AI and without a DOM.
// The browser names an element as "the n-th <tag> of the page". Every change is refused unless the source shows exactly what the
// user saw, so a wrong place can never be changed. Ported from DirectEdit.php of the online editor.
// All functions return edits: { file, start, end, text }, positions refer to the unchanged source.

const VOID = /^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/i;
export const attrs = `(?:[^>"']|"[^"]*"|'[^']*')*`;
export const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
export const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\u00a0/g, '&nbsp;');
export const escapeAttr = (s) => escapeHtml(s).replace(/"/g, '&quot;');

/** Same length as the source, but without everything that only looks like a tag. */
export const mask = (html) => html.replace(/<!--[\s\S]*?-->|<(script|style|template|textarea|noscript)\b[\s\S]*?<\/\1\s*>/gi, (m) => ' '.repeat(m.length));

export function elements(masked, tag) {
  return [...masked.matchAll(new RegExp(`<${tag}(?=[\\s>/])${attrs}>`, 'gi'))].map((open) => {
    const start = open.index, inner = start + open[0].length;
    if (VOID.test(tag)) return { start, inner, innerEnd: inner, end: inner };
    let depth = 1;
    for (const m of masked.slice(inner).matchAll(new RegExp(`<(/?)${tag}(?=[\\s>/])${attrs}>`, 'gi'))) {
      depth += m[1] ? -1 : 1;
      if (depth === 0) return { start, inner, innerEnd: inner + m.index, end: inner + m.index + m[0].length };
    }
    return null; // never closed
  });
}

/** Header, footer, menu or notice bar (settings.mjs) around a position: these parts are the same on every page. */
export function sharedArea(masked, pos) {
  return ['header', 'footer', 'nav', 'aside'].find((tag) => elements(masked, tag).some((e) => e && e.start <= pos && pos < e.end && (tag !== 'aside' || masked.startsWith('<aside class="notice"', e.start))));
}

/** Does the source text read like the text the user saw? Unknown entities count as any one character. */
function reads(source, text) {
  const plain = norm(source.replace(/<br\s*\/?>/gi, ' ').replace(/&nbsp;|&#160;/gi, ' '));
  const pattern = plain.split(/&#?\w+;/).map(escapeRe).join('.');
  return new RegExp(`^${pattern}$`, 'su').test(norm(text));
}

/**
 * The part of an element that holds the text. node === null: the whole element, which may only contain text and line breaks.
 * node === n: the n-th piece of text directly inside the element, next to other elements.
 */
function textRange(html, masked, el, node, old) {
  if (!el || !norm(old)) return null;
  let range = null;
  const inner = masked.slice(el.inner, el.innerEnd);
  if (node === null) {
    if (!/<(?!br\b)/i.test(inner)) range = [el.inner, el.innerEnd];
  } else {
    let depth = 0, from = 0;
    const pieces = [];
    const add = (to) => { if (depth === 0 && inner.slice(from, to).trim()) pieces.push([el.inner + from, el.inner + to]); };
    for (const m of inner.matchAll(new RegExp(`<(/?)([a-z][a-z0-9-]*)${attrs}>`, 'gi'))) {
      add(m.index);
      if (m[1]) depth--;
      else if (!VOID.test(m[2]) && !m[0].endsWith('/>')) depth++;
      from = m.index + m[0].length;
    }
    add(inner.length);
    range = pieces[node] ?? null;
  }
  return range && reads(html.slice(...range), old) ? range : null;
}

function newInner(html, [start, end], text) {
  const source = html.slice(start, end);
  const lines = text.split('\n').map((l) => escapeHtml(l.replace(/^[ \t]+|[ \t]+$/g, ''))).filter(Boolean);
  return source.match(/^\s*/)[0] + lines.join('<br>') + source.match(/\s*$/)[0];
}

// ---------------------------------------------------------------- Phone numbers and mail addresses

const digits = (s) => s.replace(/\D/g, '');

/** New link target when the user rewrites a visible phone number or mail address. null: the text is only a label. */
function newContact(href, old, text) {
  const [, scheme, address] = href.match(/^(tel:|mailto:)([^?]*)/i) ?? [];
  if (!scheme) return null;
  if (/mailto/i.test(scheme)) return norm(old).toLowerCase() === address.toLowerCase() && /^\S+@\S+\.\S+$/.test(norm(text)) ? { address, next: norm(text) } : null;
  const national = digits(old).replace(/^0+/, '');
  if (national.length < 4 || !digits(address).endsWith(national) || digits(text).length < 4) return null;
  if (/^\s*(\+|00)/.test(text)) return { address, next: `+${digits(text).replace(/^00/, '')}` };
  const prefix = address.trim().startsWith('+') && !/^\s*(\+|00)/.test(old) ? `+${digits(address).slice(0, -national.length)}` : '';
  return { address, next: prefix + (prefix ? digits(text).replace(/^0/, '') : digits(text)) };
}

/** A contact detail changes in every link of the website: the target, and the text where it is written out. */
function contactEdits(pages, { address, next }, old, text) {
  return Object.entries(pages).flatMap(([file, html]) => {
    const masked = mask(html);
    return elements(masked, 'a').filter(Boolean).flatMap((el) => {
      const open = html.slice(el.start, el.inner);
      const changed = open.replace(/(\shref=")(tel:|mailto:)([^"?]*)/i, (m, a, scheme, found) => (found === address ? a + scheme + escapeAttr(next) : m));
      if (changed === open) return [];
      const range = textRange(html, masked, el, null, old);
      const inner = range ? newInner(html, range, text) : html.slice(el.inner, el.innerEnd);
      return [{ file, start: el.start, end: el.end, text: changed + inner + html.slice(el.innerEnd, el.end) }];
    });
  });
}

// ---------------------------------------------------------------- Edits

/** pages: { 'index.html': source }. Texts in header, footer and menu change on every page. Returns null if the place is not found. */
export function editText(pages, { page, tag, index, node = null, old, text }) {
  const html = pages[page];
  if (!html || !/^[a-z][a-z0-9]*$/.test(tag)) return null;
  const masked = mask(html);
  const el = elements(masked, tag)[index];
  const range = textRange(html, masked, el, node, old);
  if (!range) return null;
  const contact = tag === 'a' && node === null && newContact(html.slice(el.start, el.inner).match(/\shref="([^"]*)"/i)?.[1] ?? '', old, text);
  if (contact) return contactEdits(pages, contact, old, text);

  const edit = (file, source, e, r) => ({ file, start: e.start, end: e.end, text: source.slice(e.start, r[0]) + newInner(source, r, text) + source.slice(r[1], e.end) });
  const edits = [edit(page, html, el, range)];
  const area = sharedArea(masked, el.start);
  if (area) {
    const same = (source, m) => elements(m, tag).filter((e) => e && sharedArea(m, e.start) === area && textRange(source, m, e, node, old));
    const position = same(html, masked).findIndex((e) => e.start === el.start);
    for (const [file, source] of Object.entries(pages)) {
      if (file === page) continue;
      const m = mask(source), other = same(source, m)[position];
      if (other) edits.push(edit(file, source, other, textRange(source, m, other, node, old)));
    }
  }
  return edits;
}

export function setAttr(tag, name, value) {
  const found = new RegExp(`(\\s${name}=)("[^"]*"|'[^']*')`, 'i');
  return found.test(tag) ? tag.replace(found, (m, a) => `${a}"${escapeAttr(String(value))}"`) : tag.replace(/\s*\/?>$/, () => ` ${name}="${escapeAttr(String(value))}">`);
}

/** The rule in the style sheet for the part of a picture the user chose. zoom and shape are only notes for the editor, see public/picture.js. */
function viewRule(id, { fit, x, y, zoom, shape }) {
  return `[data-view="${id}"] { object-fit: ${fit} !important; object-position: ${x}% ${y}% !important; --zoom: ${zoom};${shape ? ` --shape: ${shape};${fit === 'contain' ? '' : ' aspect-ratio: var(--shape);'}` : ''} }`;
}

/**
 * image: { src, width, height } of the new picture, or null when the file stays.
 * view: { fit, x, y, zoom, shape } with css: { file, text }, the style sheet of the website, or null when the part that is seen stays.
 */
export function editImage(pages, { page, index, src, alt }, image, view = null, css = null) {
  const html = pages[page];
  if (!html) return null;
  const srcOf = (source, e) => source.slice(e.start, e.end).match(/\ssrc="([^"]*)"/i)?.[1];
  const masked = mask(html);
  const el = elements(masked, 'img')[index];
  if (!el || srcOf(html, el) !== src) return null;
  const shared = sharedArea(masked, el.start); // a logo, for example
  const styles = [];
  let id = null;
  if (view && css) {
    const numbers = [css.text, ...Object.values(pages)].flatMap((s) => [...s.matchAll(/data-view="(\d+)"/g)].map((m) => +m[1]));
    id = html.slice(el.start, el.end).match(/\sdata-view="(\d+)"/)?.[1] ?? Math.max(0, ...numbers) + 1;
    const old = css.text.match(new RegExp(`\\[data-view="${id}"\\] \\{[^}]*\\}`)), rule = viewRule(id, view);
    styles.push(old ? { file: css.file, start: old.index, end: old.index + old[0].length, text: rule } : { file: css.file, start: css.text.length, end: css.text.length, text: `\n/* The user chose this part of the picture in the dashboard */\n${rule}\n` });
  }
  return styles.concat(Object.entries(pages).flatMap(([file, source]) => {
    const m = file === page ? masked : mask(source);
    return elements(m, 'img').filter((e) => (file === page && e.start === el.start) || (shared && srcOf(source, e) === src && sharedArea(m, e.start))).map((e) => {
      let tag = setAttr(source.slice(e.start, e.end), 'alt', alt);
      if (id) tag = setAttr(tag, 'data-view', id);
      if (!image) return { file, start: e.start, end: e.end, text: tag };
      tag = tag.replace(/\s(srcset|sizes)=("[^"]*"|'[^']*')/gi, '');
      for (const [k, v] of Object.entries(image)) tag = setAttr(tag, k, v);
      // Other sizes of the old picture would win over the new one
      const picture = elements(m, 'picture').find((x) => x && x.start < e.start && e.end <= x.innerEnd);
      if (!picture) return { file, start: e.start, end: e.end, text: tag };
      const inside = (a, b) => source.slice(a, b).replace(/\s*<source\b[^>]*>/gi, '');
      return { file, start: picture.start, end: picture.end, text: inside(picture.start, e.start) + tag + inside(e.end, picture.end) };
    });
  }));
}
