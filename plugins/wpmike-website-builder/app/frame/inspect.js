// Used by layout.mjs only: opens a local page in several window widths at once and looks for faults a visitor would see.
// The findings go into data-findings of this window, the files of the page stay as they are.
const q = new URLSearchParams(location.search), src = q.get('src') ?? '/', SCREEN = { phone: 844, computer: 900 };
const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
const letters = (s) => s.replace(/[^\p{L}\p{N}]/gu, '');
const short = (s) => { const t = s.replace(/\u00AD/g, '').replace(/\s+/g, ' ').trim(); return t.length > 60 ? `${t.slice(0, 57)}...` : t; };

// ---------------------------------------------------------------- Colours

const colors = new Map();
/** Any CSS colour as [red, green, blue, alpha from 0 to 1]. */
function rgba(css) {
  if (!colors.has(css)) {
    pen.clearRect(0, 0, 1, 1);
    pen.fillStyle = 'transparent';
    pen.fillStyle = css;
    pen.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = pen.getImageData(0, 0, 1, 1).data;
    colors.set(css, [r, g, b, a / 255]);
  }
  return colors.get(css);
}
const over = (top, below, alpha = top[3]) => [0, 1, 2].map((i) => top[i] * alpha + below[i] * (1 - alpha));
const light = (c) => { const [r, g, b] = c.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

// ---------------------------------------------------------------- One page in one width

function inspect(doc, width, screen) {
  const win = doc.defaultView, root = doc.documentElement, phone = width < 600, found = [];
  const style = memo((el) => win.getComputedStyle(el));
  const box = memo((el) => el.getBoundingClientRect());
  const visible = memo((el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }));
  const opacity = memo((el) => (el ? +style(el).opacity * opacity(el.parentElement) : 1));
  const heading = (el) => el.closest('h1, h2, h3, h4, h5, h6, [role="heading"]');
  const decoration = (el) => Boolean(el.closest('[aria-hidden="true"]'));
  const say = (kind, el, text = '', detail = '') => found.push({ kind, where: name(el), text: short(text), detail });

  // Text as a visitor reads it: every block with its words, every word with the pieces it was broken into
  const blocks = [];
  function read(el, block) {
    for (const node of el.childNodes) {
      if (node.nodeType === 3) { if (visible(el)) { block.parts.push({ node, el, from: block.text.length }); block.text += node.data; } continue; }
      if (node.nodeType !== 1 || /^(script|style|noscript|template|select|textarea|iframe|video|canvas|object)$/i.test(node.tagName)) continue;
      const { display, float, position } = style(node);
      if (display === 'none') continue;
      if (/^br$/i.test(node.tagName)) block.text += '\n';
      else if (/^wbr$/i.test(node.tagName)) block.text += '\u200B';
      else if (display === 'contents' || (float === 'none' && !/absolute|fixed/.test(position) && (display === 'inline' || (display.startsWith('inline') && heading(node) && node !== heading(node))))) read(node, block);
      else {
        block.text += '\n';
        const own = { el: node, text: '', parts: [] };
        blocks.push(own);
        read(node, own);
        block.text += '\n';
      }
    }
  }
  const all = { el: doc.body, text: '', parts: [] };
  blocks.push(all);
  read(doc.body, all);

  const range = doc.createRange();
  const nextLine = (a, b) => b.left < a.right - 1 && b.top > a.top + 2;
  const rects = (block, from, to) => block.parts.filter((p) => p.from < to && p.from + p.node.length > from).flatMap((p) => {
    range.setStart(p.node, Math.max(0, from - p.from));
    range.setEnd(p.node, Math.min(p.node.length, to - p.from));
    return [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0).map((r) => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom, el: p.el }));
  });
  const FREE = /[-\u2010\u2012-\u2014/|\u00AD\u200B\u2026?!]/, ANYWHERE = /[\p{Ideographic}\p{Script=Hiragana}\p{Script=Katakana}\p{Extended_Pictographic}]/u;

  function broken(block, from, to) { // positions inside a word where a new line starts
    const out = [];
    let last = null;
    for (let i = from; i < to; i++) {
      const r = rects(block, i, i + 1).at(-1); // the first letter after a hyphen also names the hyphen
      if (!r) continue;
      if (last && nextLine(last, r)) out.push(i);
      last = r;
    }
    return out;
  }
  /** Hyphenation leaves a hyphen, a word that is simply too long does not: without the emergency break only the first one remains. */
  function hyphenated(block, from, to, at) {
    const { style: own } = block.el, before = [own.overflowWrap, own.wordBreak];
    if (style(block.el).hyphens !== 'auto') return false;
    [own.overflowWrap, own.wordBreak] = ['normal', 'normal'];
    const still = broken(block, from, to).includes(at);
    [own.overflowWrap, own.wordBreak] = before;
    return still;
  }

  const pieces = [];
  for (const block of blocks) {
    [block.pieces, block.broken] = [[], []];
    for (const { 0: word, index } of block.text.matchAll(/\S+/g)) {
      const parts = rects(block, index, index + word.length);
      if (!parts.length) continue;
      const breaks = parts.some((r, i) => i && nextLine(parts[i - 1], r)) ? broken(block, index, index + word.length) : [];
      const size = parseFloat(style(parts[0].el).fontSize);
      for (const at of breaks) {
        const [before, after] = [block.text[at - 1], block.text[at]];
        const alone = heading(block.el) && [block.text.slice(index, at), block.text.slice(at, index + word.length)].some((part) => letters(part).length < 2); // "E-" at the end of a line of a headline
        if (!alone && (FREE.test(before) || /[\u2012-\u2014]/.test(after) || ANYWHERE.test(before + after))) continue;
        if (!heading(block.el) && size < 28 && hyphenated(block, index, index + word.length, at)) continue;
        block.broken.push([parts[0].el, word, `${short(block.text.slice(index, at))} | ${short(block.text.slice(at, index + word.length))}`]);
        break;
      }
      const ends = [index, ...breaks, index + word.length];
      for (let i = 1; i < ends.length; i++) {
        for (const r of rects(block, ends[i - 1], ends[i]).filter((a, n, list) => !list.slice(n + 1).some((b) => nextLine(a, b)))) block.pieces.push(ink({ ...r, block, text: block.text.slice(ends[i - 1], ends[i]) }));
      }
    }
    for (const { node, el } of block.parts) { // a comma that slips away from the link before it
      const before = node.previousSibling;
      if (!/^[,.;:!?)]/.test(node.data) || before?.nodeType !== 1 || !visible(before)) continue;
      range.setStart(node, 0);
      range.setEnd(node, 1);
      const a = [...before.getClientRects()].pop(), b = range.getBoundingClientRect();
      if (a && b.width && b.top >= a.bottom - 4) block.broken.push([el, before.textContent + node.data[0], `the line starts with "${node.data[0]}"`]);
    }
    pieces.push(...block.pieces);
  }

  /** Where the letters really are: the box of a line is higher than its letters. */
  function ink(p) {
    const s = style(p.el);
    p.size = parseFloat(s.fontSize);
    p.high = [p.top, p.bottom];
    if (s.writingMode !== 'horizontal-tb') return p;
    pen.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    const m = measure(pen.font, s.textTransform === 'uppercase' ? p.text.toUpperCase() : p.text), scale = (p.bottom - p.top) / (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent);
    if (p.el.ownerSVGElement) p.size *= scale;
    p.high = [p.top + scale * (m.fontBoundingBoxAscent - m.actualBoundingBoxAscent), p.top + scale * (m.fontBoundingBoxAscent + m.actualBoundingBoxDescent)];
    return p;
  }

  // Everything around an element that cuts off what sticks out of it
  const frames = memo((el) => {
    const out = [], free = { x: false, y: false };
    let { position } = style(el);
    for (let e = el; e && e !== doc.body && e !== root; e = e.parentElement) {
      const s = style(e);
      if (e !== el && position === 'absolute' && s.position === 'static' && s.transform === 'none') continue;
      if (e !== el) position = s.position;
      if (!/^inline$|contents/.test(s.display) && (s.overflowX !== 'visible' || s.overflowY !== 'visible')) {
        const b = box(e), left = b.left + e.clientLeft, top = b.top + e.clientTop, f = { el: e, left, top, right: left + e.clientWidth, bottom: top + e.clientHeight };
        if (/auto|scroll/.test(s.overflowX) && e.scrollWidth > e.clientWidth) free.x = true;
        if (/auto|scroll/.test(s.overflowY) && e.scrollHeight > e.clientHeight) free.y = true;
        if (free.x || s.overflowX === 'visible') [f.left, f.right] = [-1e6, 1e6];
        if (free.y || s.overflowY === 'visible') [f.top, f.bottom] = [-1e6, 1e6];
        out.push(f);
      }
      if (position === 'fixed') break;
    }
    if (!free.x) out.push({ el: root, left: 0, right: root.clientWidth, top: 0, bottom: 1e6 });
    return out;
  });
  const inside = (p, f) => p.right > f.left + 1 && p.left < f.right - 1 && p.high[1] > f.top + 1 && p.high[0] < f.bottom - 1;
  const cuts = (p, f) => p.left < f.left - 2 || p.right > f.right + 2 || p.high[0] < f.top - 1.5 || p.high[1] > f.bottom + 1.5;

  // 2. The page is wider than the window
  const extra = root.scrollWidth - root.clientWidth, hides = [root, doc.body].some((el) => /hidden|clip/.test(style(el).overflowX)), wide = extra > 1 && !hides;
  if (wide) {
    const reaches = (el, right) => right >= root.scrollWidth - 2 && !frames(el).some((f) => f.el !== root && right > f.right + 1);
    const some = [...doc.body.querySelectorAll('*')].filter(visible), word = pieces.find((p) => reaches(p.el, p.right));
    const el = word?.el ?? some.findLast((e) => reaches(e, box(e).right)) ?? some.findLast((e) => e.scrollWidth > e.clientWidth && reaches(e, box(e).left + e.scrollWidth)) ?? doc.body; // the last one: something drawn with ::before or ::after
    say('wide', el, word?.text ?? '', `by ${extra} px`);
  }

  // 1. Broken words, 3. text cut off, text sticking out of its own box. Text that is completely hidden does not count
  for (const block of blocks) {
    const lost = block.pieces.filter((p) => !frames(p.el).every((f) => inside(p, f)));
    block.pieces = block.pieces.filter((p) => !lost.includes(p));
    if (block.pieces.length) for (const word of block.broken) say('broken', ...word);
    if (decoration(block.el)) continue;
    const cut = block.pieces.map((p) => ({ p, f: frames(p.el).find((f) => cuts(p, f)) })).filter(({ f }) => f && !(f.el === root && wide));
    if (cut.length) say('cut', cut[0].p.el, cut.map(({ p }) => p.text).join(' '), cut[0].f.el === root ? 'at the edge of the window' : `by ${name(cut[0].f.el)}`);
    else if (lost.length && block.pieces.length && !wide) say('cut', lost[0].el, lost.map((p) => p.text).join(' '), 'not visible at all');
    if (phone && !wide && !cut.length) { const edge = block.pieces.find((p) => p.right > width - 5 && frames(p.el).length === 1); if (edge) say('edge', edge.el, edge.text); }
    const own = coloured(block.el);
    if (!own) continue;
    const b = box(own), out = block.pieces.filter((p) => !(wide && p.right > root.clientWidth) && (p.left < b.left - 2 || p.right > b.right + 2 || p.high[0] < b.top - 1.5 || p.high[1] > b.bottom + 1.5));
    if (out.length && !cut.length) say('out', out[0].el, out.map((p) => p.text).join(' '), `out of ${name(own)}`);
  }
  /** The box with its own colour or line this text belongs to. */
  function coloured(el) {
    for (let e = el; e && e !== doc.body; e = e.parentElement) {
      const s = style(e);
      if (s.display === 'inline' || e.ownerSVGElement || (/auto|scroll/.test(s.overflowX) && e.scrollWidth > e.clientWidth)) return null;
      if (rgba(s.backgroundColor)[3] > 0.05 || (parseFloat(s.borderLeftWidth) && parseFloat(s.borderRightWidth) && rgba(s.borderLeftColor)[3] > 0.05)) return e;
      if (/absolute|fixed/.test(s.position)) return null;
    }
    return null;
  }
  const seen = blocks.flatMap((b) => b.pieces).filter((p) => rgba(style(p.el).color)[3] * opacity(p.el) > 0.02);

  // 4. and 7. What lies above and below the text. Only the visible part of a window can be asked, so screen by screen
  const extraRules = new win.CSSStyleSheet();
  extraRules.replaceSync('* { pointer-events: auto !important; scroll-behavior: auto !important; }');
  doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, extraRules];
  const pictures = new Set(), covered = new Set();
  const height = root.scrollHeight, drawings = [...doc.querySelectorAll('svg')].filter((el) => visible(el)).map((el) => box(el)), drawn = new Set();
  for (let top = 0; top < height; top += screen) {
    if (top) { if (top === screen) unpin(); win.scrollTo(0, top); }
    const y0 = win.scrollY;
    for (const p of seen) {
      if (p.asked) continue;
      const x = Math.min(Math.max((p.left + p.right) / 2, 1), root.clientWidth - 1), y = (p.high[0] + p.high[1]) / 2 - y0;
      if (y < 0 || y >= screen) continue;
      p.asked = true;
      const stack = doc.elementsFromPoint(x, y), at = stack.indexOf(p.el);
      if (at < 0) { p.gone = true; continue; } // cut away by a shape
      if (decoration(p.el)) continue;
      const lid = stack.slice(0, at).find((el) => paints(el, x, y));
      if (lid) { p.gone = true; if (!covered.has(p.block)) { covered.add(p.block); say('covered', p.el, p.text, `by ${name(lid)}`); } continue; }
      ground(p, stack.slice(at), x, y);
      if (!p.el.ownerSVGElement && !drawn.has(p.block.el) && drawings.some((b) => b.left < p.right && b.right > p.left && b.top < p.bottom && b.bottom > p.top)) {
        for (let px = p.left + 1; px < p.right; px += 2) if (doc.elementsFromPoint(px, y).some((el) => el.isPointInFill && opacity(el) > 0.1 && style(el).stroke !== 'none' && !filled(el, px, y))) { drawn.add(p.block.el); say('lines', p.el, p.text); break; }
      }
    }
  }
  win.scrollTo(0, 0);

  function unpin() {
    for (const el of doc.body.querySelectorAll('*')) {
      const { position } = win.getComputedStyle(el);
      if (position === 'sticky') Object.assign(el.style, { position: 'relative', inset: 'auto' });
      if (position === 'fixed' && el.offsetHeight < screen / 2) el.style.display = 'none';
    }
  }
  function picture(el) { return /^(img|video|canvas)$/i.test(el.tagName) || /url\(/.test(style(el).backgroundImage); }
  function paints(el, x, y) {
    if (opacity(el) < 0.5) return false;
    if (/^img$/i.test(el.tagName)) return solid(el, x, y);
    if (picture(el)) return true;
    const s = style(el);
    if (el.ownerSVGElement) return !s.fill.startsWith('url') && filled(el, x, y)?.[3] > 0.5; // a gradient is mostly light or shadow, see-through
    return rgba(s.backgroundColor)[3] > 0.5;
  }
  /** The colour of a drawn shape at this place, null when there is only its line or nothing. */
  function filled(el, x, y) {
    const s = style(el);
    if (!el.isPointInFill || s.fill === 'none' || !el.isPointInFill(new DOMPoint(x, y).matrixTransform(el.getScreenCTM().inverse()))) return null;
    return s.fill.startsWith('url') ? [128, 128, 128, 1] : [...rgba(s.fill).slice(0, 3), rgba(s.fill)[3] * s.fillOpacity];
  }
  /** Is there really something in the picture at this place, or is it see-through? */
  function solid(img, x, y) {
    const b = box2(img), s = style(img), { naturalWidth: w, naturalHeight: h } = img;
    if (!w || !h) return false;
    const fit = { contain: Math.min(b.width / w, b.height / h), cover: Math.max(b.width / w, b.height / h) }[s.objectFit], [sx, sy] = fit ? [fit, fit] : [b.width / w, b.height / h];
    const [px, py] = s.objectPosition.split(' ').map((v) => parseFloat(v) / 100 || 0);
    pen.clearRect(0, 0, 1, 1);
    pen.drawImage(img, -(x - b.left - (b.width - w * sx) * px), -(y - b.top - (b.height - h * sy) * py), w * sx, h * sy);
    return pen.getImageData(0, 0, 1, 1).data[3] > 128;
  }
  function box2(el) { return el.getBoundingClientRect(); } // after scrolling

  function ground(p, stack, x, y) {
    const s = style(p.el), layers = [];
    if (p.el.ownerSVGElement && s.stroke !== 'none' && s.paintOrder.startsWith('stroke')) { layers.push({ color: rgba(s.stroke) }); stack = []; } // letters with their own light edge
    let photo = s.backgroundClip === 'text';
    for (const el of stack) {
      const e = style(el);
      if (e.mixBlendMode !== 'normal') photo = true;
      for (const part of ['::before', '::after']) { // cannot be asked for its place, so only when it is large enough to lie behind the text
        const b = win.getComputedStyle(el, part);
        if (b.content === 'none' || b.position !== 'absolute' || parseFloat(b.width) < p.right - p.left || parseFloat(b.height) < (p.bottom - p.top) * 0.6) continue;
        if (b.backgroundImage !== 'none') photo = true; else if (rgba(b.backgroundColor)[3] > 0.02) layers.push({ color: rgba(b.backgroundColor), maybe: true });
      }
      if (e.backgroundImage !== 'none' && e.backgroundClip !== 'text') { photo = true; break; }
      if (picture(el) && (!/^img$/i.test(el.tagName) || solid(el, x, y))) { photo = true; break; }
      const color = el.ownerSVGElement ? filled(el, x, y) : [...rgba(e.backgroundColor)];
      if (color && el.ownerSVGElement && e.fill.startsWith('url')) { photo = true; break; }
      if (!color) continue;
      color[3] *= opacity(el);
      if (color[3] > 0.02) layers.push({ color });
      if (color[3] > 0.98) break;
    }
    if (photo) { pictures.add(p.block.el); return; }
    const flat = (list) => list.reduceRight((below, { color }) => over(color, below), [255, 255, 255]);
    const ink = rgba(p.el.ownerSVGElement ? s.fill : s.webkitTextFillColor), needs = p.size >= 24 ? 3 : 4.5;
    const values = [flat(layers.filter((l) => !l.maybe)), flat(layers)].map((b) => contrast(over(ink, b, ink[3] * opacity(p.el)), b)), best = Math.max(...values);
    if (best < needs - 0.05 && letters(p.text)) { p.pale = true; if (!p.block.pale) { p.block.pale = true; say('contrast', p.el, p.block.text, `${best.toFixed(1)}:1, needs ${needs}:1`); } }
  }
  for (const el of pictures) say('photo', el, blocks.find((b) => b.el === el)?.text ?? '');

  // 4. Text over text
  const lying = seen.filter((p) => !p.gone && !decoration(p.el) && letters(p.text).length > 1).sort((a, b) => a.high[0] - b.high[0]), pairs = new Set();
  lying.forEach((a, i) => {
    for (let j = i + 1; j < lying.length && lying[j].high[0] < a.high[1]; j++) {
      const b = lying[j], same = a.block === b.block || (heading(a.el) && heading(a.el) === heading(b.el));
      const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.high[1], b.high[1]) - b.high[0], size = Math.min(a.size, b.size);
      if (w <= 3 || h <= Math.max(2, size * (same ? 0.25 : 0.12)) || pairs.has(a.block)) continue;
      pairs.add(a.block);
      say('over', a.el, `${a.text} / ${b.text}`, same ? 'lines too close' : `and ${name(b.el)}`);
    }
  });

  // 5. Pictures
  for (const img of doc.images) {
    if (!visible(img) || !box(img).width) continue;
    const file = decodeURIComponent((img.currentSrc || img.src).split('/').pop()), s = style(img), w = img.truth?.width ?? img.naturalWidth, h = img.truth?.height ?? img.naturalHeight;
    if (!img.complete || !w) { say('missing', img, file); continue; }
    if (/\.svg$/i.test(file)) continue;
    const bw = img.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight), bh = img.clientHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom);
    if (!bw || !bh) continue;
    if (s.objectFit === 'fill' && Math.abs(bw / bh / (w / h) - 1) > 0.04) say('squeezed', img, file, `shown ${Math.round(bw)} x ${Math.round(bh)}, real ${w} x ${h}`);
    const grown = s.objectFit === 'contain' ? Math.min(bw / w, bh / h) : Math.max(bw / w, bh / h);
    if (grown > 1.3) say('enlarged', img, file, `${grown.toFixed(1)} times its real size of ${w} x ${h}`);
  }

  // 6. On the phone. A header in several rows looks bad in a middle width too
  if (phone) {
    const small = new Set();
    for (const p of seen) if (!p.gone && p.size < 13.9 && letters(p.text) && !small.has(p.el) && !decoration(p.el)) { small.add(p.el); say('small', p.el, p.el.textContent, `${+p.size.toFixed(1)} px`); }
    for (const el of doc.querySelectorAll('a[href], button, summary, input:not([type="hidden"]), select, [role="button"]')) {
      const b = box(el);
      if (!visible(el) || b.height >= 39.5 || b.width < 2 || b.right <= 0 || b.bottom <= 0 || frames(el).some((f) => b.right <= f.left || b.left >= f.right || b.top >= f.bottom || b.bottom <= f.top)) continue;
      if (el.closest('label') && box(el.closest('label')).height >= 39.5) continue; // the words beside a small tick box can be hit too
      let line = el;
      while (style(line).display === 'inline' && line.parentElement) line = line.parentElement;
      const links = [...line.querySelectorAll('a, button')].map((a) => letters(a.textContent)).join('');
      if (line === el || letters(line.textContent) === links) say('target', el, el.textContent || el.getAttribute('aria-label') || '', `${Math.round(b.height)} px`);
    }
  }
  const header = [...doc.querySelectorAll('header')].find((h) => !h.closest('main, article, section') && visible(h));
  if (header && !header.querySelector('h1')) {
    const rows = [...header.querySelectorAll('a, button')].filter((el) => visible(el) && box(el).height && box(el).bottom > 0 && box(el).right > 0).map((el) => box(el)).sort((a, b) => a.top - b.top)
      .reduce((list, b) => { const last = list.at(-1); if (last && b.top < last - 4) list[list.length - 1] = Math.max(last, b.bottom); else list.push(b.bottom); return list; }, []).length;
    if ((phone && box(header).height > 92) || rows > 1) say('header', header, '', `${Math.round(box(header).height)} px high${rows > 1 ? `, ${rows} rows` : ''}`);
  }

  // 8. Holes
  const spans = seen.filter((p) => !p.gone).map((p) => p.high);
  for (const el of doc.body.querySelectorAll('*')) {
    if (!visible(el)) continue;
    const b = box(el), s = style(el);
    if (b.width < 8 || b.height < 8 || b.right <= 0 || b.left >= width) continue;
    if (/^(img|video|canvas|svg|iframe|input|hr)$/i.test(el.tagName) || /url\(/.test(s.backgroundImage) || (b.width < width * 0.9 && b.height < screen * 2 && (rgba(s.backgroundColor)[3] > 0.05 || parseFloat(s.borderTopWidth)))) spans.push([b.top, b.bottom]);
  }
  let end = 0, last = null;
  for (const [from, to] of [...spans.sort((a, b) => a[0] - b[0]), [height, height]]) {
    if (from - end > screen * 0.7) say('hole', doc.body, '', `${Math.round(from - end)} px empty from ${Math.round(end)} px on`);
    if (to > end) end = to;
  }

  // 9. Headlines
  for (const h of doc.querySelectorAll('h1, h2, h3')) {
    const words = blocks.filter((b) => h.contains(b.el)).flatMap((b) => b.pieces).filter((p) => !p.gone), lines = [];
    for (const p of words) { if (!lines.length || nextLine(lines.at(-1).at(-1), p)) lines.push([p]); else lines.at(-1).push(p); }
    if (lines.length > 1 && !lines.at(-1)[0].block.broken.length && lines.at(-1).length === 1 && letters(lines.at(-1)[0].text).length < 4) say('lonely', h, h.textContent, `last line "${lines.at(-1)[0].text}"`);
    if (phone && lines.length > 5) say('tall', h, h.textContent, `${lines.length} lines`);
  }
  return found;

  function name(el) {
    if (el === root || el === doc.body) return el.tagName.toLowerCase();
    const own = (e) => (e.id && !e.ownerSVGElement ? `#${e.id}` : `${e.tagName.toLowerCase()}${e.classList.length ? `.${e.classList[0]}` : ''}`);
    if (el.id) return own(el);
    let up = el.parentElement;
    while (up && up !== doc.body && !up.id && !up.classList.length) up = up.parentElement;
    return up && up !== doc.body ? `${up.id ? `#${up.id}` : `.${up.classList[0]}`} ${own(el)}` : own(el);
  }
}

function memo(work) { const known = new Map(); return (key) => { if (!known.has(key)) known.set(key, work(key)); return known.get(key); }; }
const sizes = new Map();
function measure(font, text) { const key = `${font}|${text}`; if (!sizes.has(key)) sizes.set(key, pen.measureText(text)); return sizes.get(key); }

// ---------------------------------------------------------------- All widths

const wait = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
const loaded = (img) => img.complete || new Promise((ok) => { img.addEventListener('load', ok); img.addEventListener('error', ok); });
async function ready(page, screen) {
  const doc = page.contentDocument, win = page.contentWindow;
  await doc.fonts.ready;
  for (const img of doc.images) img.loading = 'eager';
  for (let y = 0; y < doc.documentElement.scrollHeight; y += screen * 0.8) { win.scrollTo(0, y); await wait(40); } // some things only appear when a visitor gets there
  win.scrollTo(0, 0);
  await Promise.all([...doc.images].map(async (img) => {
    await loaded(img);
    if (img.srcset || img.closest('picture')) { img.truth = Object.assign(new Image(), { src: img.currentSrc }); await loaded(img.truth); } // with several sizes the browser names the size on the page, not the one of the file
  }));
  await doc.fonts.ready;
  await wait(500);
}

const widths = q.get('widths').split(',').map(Number);
document.body.style.gridAutoFlow = 'column';
if (src.startsWith('/') && !src.startsWith('//')) {
  Promise.all(widths.map((width) => new Promise((ok) => {
    const screen = width < 600 ? SCREEN.phone : SCREEN.computer, page = Object.assign(document.createElement('iframe'), { width, height: screen, title: `${width}`, src });
    page.addEventListener('load', async () => {
      try { await ready(page, screen); ok(inspect(page.contentDocument, width, screen).map((f) => ({ ...f, width }))); } catch (e) { ok([{ kind: 'error', where: '', text: e.message, detail: e.stack.split('\n')[1]?.trim() ?? '', width }]); }
    });
    document.body.append(page);
  }))).then((all) => {
    const meant = all[0].some((f) => f.kind === 'header'); // several rows in the widest window are part of the design
    document.documentElement.dataset.findings = btoa(encodeURIComponent(JSON.stringify(all.flat().filter((f) => !(meant && f.kind === 'header' && f.width >= 600)))));
  });
}
