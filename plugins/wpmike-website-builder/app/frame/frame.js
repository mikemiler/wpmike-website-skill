// Used by shot.mjs only: shows a local page screen by screen in a fixed width, and reports its height and whether it is too wide.
// Everything set here lives in this window only, the files of the page stay as they are.
const q = new URLSearchParams(location.search);
const [w, h, cols, rows, start, gap] = ['w', 'h', 'cols', 'rows', 'start', 'gap'].map((k) => +q.get(k));
const src = q.get('src') ?? '/';
document.body.style.gridTemplateColumns = `repeat(${cols}, ${w}px)`;
document.body.style.gap = `${gap}px`;

/** Sticky and fixed bars would cover the content of every screen, so they are shown on the first one only. Fixed backgrounds stay, and large things that stand still while the text passes by. */
function unpin(doc) {
  for (const el of doc.body.querySelectorAll('*')) {
    const { position } = doc.defaultView.getComputedStyle(el);
    if (position === 'sticky' && el.offsetHeight < h / 3) Object.assign(el.style, { position: 'relative', inset: 'auto' });
    if (position === 'fixed' && el.offsetHeight < h / 2) el.style.display = 'none';
  }
}

for (let n = 0; src.startsWith('/') && !src.startsWith('//') && n < cols * rows; n++) {
  // With its address from the start: an empty frame would report "load" too early
  const page = Object.assign(document.createElement('iframe'), { width: w, height: h, title: `Screen ${n + 1}`, src });
  page.addEventListener('load', async () => {
    const doc = page.contentDocument;
    await doc.fonts.ready; // other letters, other line breaks, other height
    const root = doc.documentElement, top = (start + n) * h;
    const extra = Math.max(root.scrollWidth, doc.body.scrollWidth) - root.clientWidth;
    root.style.scrollBehavior = 'auto';
    if (n === 0) Object.assign(document.body.dataset, { overflow: extra > 1 ? `${extra}px` : 'none', height: root.scrollHeight });
    if (top >= root.scrollHeight) { page.remove(); return; }
    if (top) unpin(doc);
    page.contentWindow.scrollTo(0, top);
    const seen = Math.max(0, top + h - root.scrollHeight); // the last screen cannot scroll far enough: cut off what the one before already shows
    Object.assign(page.style, { clipPath: `inset(${seen}px 0 0)`, translate: `0 ${-seen}px` });
  });
  document.body.append(page);
}
