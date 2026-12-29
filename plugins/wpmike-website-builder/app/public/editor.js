// Changing texts and pictures by click, inside the preview. Taken from the online editor, without everything that needs AI.
// Works on the document in the preview frame, but never adds anything to it: frames and popup belong to the dashboard.
import { esc, say } from './html.js';
import { createPicture, pictureHtml } from './picture.js';
import { t } from './strings.js';

const PICK = 'h1,h2,h3,h4,h5,h6,p,li,a,button,img,blockquote,address,dt,dd,td,th,label,figcaption,summary,span,strong,em,b,i,small,time,cite,div';
const $ = (id) => document.getElementById(id);
const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
// Hard spaces stay visible to the code, so that "1 x 1 Meter" keeps them
const tidy = (s) => s.replace(/[ \t\n\r\f]+/g, ' ').replace(/^ | $/g, '');

/** The frame shows the page. save(action, data) sends a change and returns an error text, or null when it worked. original and readable: see picture.js. onBox(element, otherwise): a click on content of other providers, see boxes.js */
export function createEditor(frame, { save, pageName, original, readable, onBox }) {
  let editing = false, target = null, picture = null;
  const doc = () => frame.contentDocument;

  const isLeaf = (el) => norm(el.textContent) !== '' && [...el.children].every((c) => c.tagName === 'BR');
  const indexOf = (el) => [...doc().getElementsByTagName(el.tagName)].indexOf(el);

  const alpha = (color) => +(color.match(/\/\s*([\d.]+)\)$/) ?? color.match(/^rgba\(.*,\s*([\d.]+)\)$/) ?? [0, 1])[1];
  /** The picture somebody sees at this place, also behind text and thin veils of colour, but not one that is covered. */
  function pictureAt({ clientX: x, clientY: y }) {
    const style = (el) => frame.contentWindow.getComputedStyle(el);
    // Pictures that let clicks through are missing in elementsFromPoint
    const quiet = [...doc().images].filter((i) => { const r = i.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom && style(i).pointerEvents === 'none' && style(i).visibility === 'visible'; });
    const stack = doc().elementsFromPoint(x, y), img = stack.find((el) => el.tagName === 'IMG') ?? quiet[0];
    // What contains the picture lies behind it, even if a veil in front of it (::after) reports the same element
    const covered = img && stack.slice(0, stack.includes(img) ? stack.indexOf(img) : undefined).some((el) => !el.contains(img) && alpha(style(el).backgroundColor) > 0.85);
    return covered ? null : img ?? null;
  }
  /** Is the click on the words themselves? The box of a headline is as wide as its column, far beyond its last word. */
  function onWords(el, { clientX: x, clientY: y }) {
    const range = doc().createRange();
    range.selectNodeContents(el);
    return [...range.getClientRects()].some((r) => x >= r.left - 8 && x <= r.right + 8 && y >= r.top - 8 && y <= r.bottom + 8);
  }

  /** What a click at this place means: a picture, the text of an element, or one piece of text next to other elements. */
  function find(event) {
    const el = event.target.closest?.(PICK);
    const behind = () => { const img = pictureAt(event); return img ? { el: img, kind: 'image' } : null; };
    if (!el || el.closest('svg')) return behind();
    if (el.tagName === 'IMG') return { el, kind: 'image' };
    if (isLeaf(el)) {
      const seen = onWords(el, event) ? null : behind(), button = el.closest('a,button,summary,label'); // a button belongs to its words up to the edge
      if (seen && (!button || button.contains(seen.el))) return seen;
      const text = [...el.childNodes].map((c) => (c.nodeName === 'BR' ? '\n' : c.nodeType === 3 ? c.nodeValue.replace(/\n/g, ' ') : '')).join('').split('\n').map(tidy).filter(Boolean).join('\n');
      return { el, kind: 'text', node: null, text, picture: pictureAt(event) };
    }
    const pieces = [...el.childNodes].filter((c) => c.nodeType === 3 && norm(c.nodeValue));
    const range = doc().createRange();
    const node = pieces.findIndex((c) => { range.selectNodeContents(c); return [...range.getClientRects()].some((r) => event.clientX >= r.left - 3 && event.clientX <= r.right + 3 && event.clientY >= r.top - 3 && event.clientY <= r.bottom + 3); });
    if (node >= 0) return { el, kind: 'text', node, piece: pieces[node], text: tidy(pieces[node].nodeValue), picture: pictureAt(event) };
    return behind() ?? (el.tagName === 'DIV' ? null : { el, kind: 'none' });
  }

  const boxAt = (event) => event.target.closest?.('[data-embed]');

  function whereIs(el) {
    if (el.closest('header')) return t('inHeader');
    if (el.closest('footer')) return t('inFooter');
    return norm(el.closest('section,article,aside,main')?.querySelector('h1,h2,h3')?.textContent).slice(0, 60);
  }

  // ---------------------------------------------------------------- Frames and popup, placed over the scaled page

  function rectOf(found) {
    const range = found.piece && doc().createRange();
    if (range) range.selectNodeContents(found.piece);
    const r = (range || found.el).getBoundingClientRect(), f = frame.getBoundingClientRect(), box = $('stage').getBoundingClientRect();
    const scale = f.width / frame.offsetWidth;
    return { left: f.left - box.left + r.left * scale, top: f.top - box.top + r.top * scale, width: r.width * scale, height: r.height * scale };
  }

  function mark(box, found) {
    box.hidden = !found;
    if (!found) return;
    const rect = rectOf(found);
    box.hidden = !rect.width; // the page is just loading
    for (const [k, v] of Object.entries(rect)) box.style[k] = `${v}px`;
  }

  function place() {
    if (!target) return;
    mark($('selectMark'), target);
    const r = rectOf(target), pop = $('pop'), gap = 10;
    const W = $('stage').clientWidth, H = $('stage').clientHeight, w = pop.offsetWidth, h = pop.offsetHeight;
    const x = (v) => Math.max(8, Math.min(v, W - w - 8)), y = (v) => Math.max(8, Math.min(v, H - h - 8));
    let spot = [x(r.left), y(r.top + r.height + gap)];
    if (r.top + r.height + gap + h > H - 8) {
      if (r.top - gap - h >= 8) spot = [x(r.left), r.top - gap - h];
      else if (r.left + r.width + gap + w <= W - 8) spot = [r.left + r.width + gap, y(r.top)];
      else if (r.left - gap - w >= 8) spot = [r.left - gap - w, y(r.top)];
    }
    [pop.style.left, pop.style.top] = spot.map((v) => `${v}px`);
  }

  function open(found) {
    target = found;
    picture = null;
    const { el, kind } = found, where = whereIs(el), every = el.closest('header,footer,nav,.notice') ? `<p class="small muted">${t('everyPage')}</p>` : '';
    const tools = `<p class="ed-error" id="popError" role="alert"></p><div class="ed-pop-tools"><button class="btn btn-ghost btn-sm" type="button" data-close>${t('cancel')}</button><button class="btn btn-primary btn-sm" type="submit" id="popSave">${t('save')}</button></div>`;
    $('pop').innerHTML = `<div class="ed-pop-head"><div><div class="ed-pop-page">${esc(where || pageName())}</div><div class="ed-pop-label">${t(kind === 'image' ? 'popImage' : kind === 'text' ? 'popText' : 'popArea')}</div></div><button class="ed-x" type="button" data-close aria-label="${t('close')}">×</button></div>
      ${kind === 'text' ? `<textarea id="popText" maxlength="2000" aria-label="${t('popText')}">${esc(found.text)}</textarea>${every}${found.picture ? `<button class="link-btn small" type="button" data-behind>${t('behindText')}</button>` : ''}${tools}`
    : kind === 'image' ? `${pictureHtml()}<label class="small" for="popAlt">${t('imageAlt')}</label><input type="text" id="popAlt" maxlength="200" value="${esc(el.alt)}"><p class="small muted" id="altCheck" hidden>${t('altCheck')}</p>${every}${tools}`
      : `<p class="small">${t('onlyChat')}</p>${say(t('sayArea', { name: where || pageName() }))}`}`;
    $('pop').classList.toggle('ed-pop-picture', kind === 'image');
    $('toast').hidden = true; // it would lie on top of the buttons
    $('pop').hidden = false;
    if (kind === 'text') $('popText').style.height = `${Math.min(260, $('popText').scrollHeight + 4)}px`;
    if (kind === 'image') { picture = createPicture($('pop'), el, { original, readable, changed: place }); $('popFile').addEventListener('change', takePicture); }
    mark($('hoverMark'), null);
    place();
    ($('pop').querySelector('textarea, [data-pic=stage]') ?? $('pop').querySelector('[data-close]')).focus();
  }

  function close() {
    target = null;
    picture = null;
    $('pop').hidden = true;
    mark($('selectMark'), null);
    mark($('hoverMark'), null);
  }

  // ---------------------------------------------------------------- Pictures

  async function takePicture() {
    const [file] = $('popFile').files, now = picture;
    if (!file) return;
    $('popError').textContent = '';
    try { await now.take(file); if (picture === now) $('altCheck').hidden = false; } catch { if (picture === now) $('popError').textContent = t('badImage'); }
    if (picture !== now) return;
    $('popFile').value = ''; // the same file may be chosen again
    place();
  }

  // ---------------------------------------------------------------- Saving

  $('pop').addEventListener('submit', async (e) => {
    e.preventDefault();
    const { el, kind, node, text } = target;
    const common = { page: frame.contentWindow.location.pathname.split('/').pop() || 'index.html', index: indexOf(el), where: whereIs(el) };
    let action, data;
    if (kind === 'text') {
      const value = $('popText').value.trim();
      if (!value) { $('popError').textContent = t('emptyText'); return; }
      if (value === text) { close(); return; }
      [action, data] = ['text', { ...common, tag: el.localName, node, old: text, text: value }];
    } else {
      const alt = $('popAlt').value.trim();
      $('popSave').disabled = true;
      const made = await picture.result().catch(() => 'bad');
      if (target?.el !== el) return; // closed meanwhile
      $('popSave').disabled = false;
      if (made === 'bad') { $('popError').textContent = t('badImage'); return; }
      if (!made && alt === el.alt) { if (!$('popError').textContent) close(); return; } // a picture that could not be read is not forgotten silently
      [action, data] = ['image', { ...common, src: el.getAttribute('src'), alt, ...made }];
    }
    $('popSave').disabled = true;
    const error = await save(action, data);
    if (error) { $('popSave').disabled = false; $('popError').textContent = error; } else close();
  });
  $('pop').addEventListener('click', (e) => { if (e.target.closest('[data-close]')) close(); else if (e.target.closest('[data-behind]')) open({ el: target.picture, kind: 'image' }); });
  // The dashboard around the page. mousedown, because marking text may start in the popup and end outside
  frame.closest('.view-editor').addEventListener('mousedown', (e) => { if (target && !e.target.closest('#pop')) close(); });
  $('pop').addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) $('pop').requestSubmit();
  });

  /** After every page load in the frame. */
  function attach() {
    const d = doc();
    d.addEventListener('mousemove', (e) => { if (editing && !target) mark($('hoverMark'), boxAt(e) ? { el: boxAt(e) } : find(e)); });
    d.documentElement.addEventListener('mouseleave', () => mark($('hoverMark'), null));
    d.addEventListener('click', (e) => {
      if (editing) {
        if ([...e.target.labels ?? []].some((l) => l.contains(target?.el))) { $('popText')?.focus(); return; } // the click on words beside a tick box, passed on to the box by the browser
        if (target) { // a click next to the open popup only closes it
          e.preventDefault();
          e.stopImmediatePropagation();
          close();
          return;
        }
        if (e.target.matches?.('input, textarea, select')) return;
        const field = e.target.closest?.('label')?.control; // the label of a text field would take the focus away from the popup
        if (e.target.closest?.('a') || (field && !/^(radio|checkbox|range)$/.test(field.type)) || !e.target.closest?.('[aria-pressed], label, svg')) { // choices of an interactive page react here too, otherwise the texts behind them could not be reached
          e.preventDefault();
          e.stopImmediatePropagation();
        }
        const found = find(e), otherwise = () => { if (found) open(found); };
        if (boxAt(e)) { mark($('hoverMark'), null); onBox(boxAt(e), otherwise); } else otherwise();
      } else if (/^(https?:|mailto:|tel:|\/\/)/i.test(e.target.closest?.('a[href]')?.getAttribute('href') ?? '')) e.preventDefault(); // the preview never leaves the website
    }, true);
    d.addEventListener('submit', (e) => e.preventDefault(), true);
    frame.contentWindow.addEventListener('scroll', () => { mark($('hoverMark'), null); place(); }, { passive: true });
  }

  return { attach, place, close, isOpen: () => target !== null, setEditing: (on) => { editing = on; if (!on) close(); } };
}
