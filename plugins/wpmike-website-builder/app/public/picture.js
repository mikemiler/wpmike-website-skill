// The part of a picture that is seen in its place on the page: how it fits, how close it is, and where it sits.
// Fit and place become a rule in the style sheet, so that computer and phone both follow it. Zooming cuts the file itself with the
// proportions it had, because browsers cannot zoom into a picture without a frame around it.
import { t } from './strings.js';

const MAX_SIDE = 2000, MAX_ORIGINAL = 3000, MAX_ZOOM = 4, MAX_HEIGHT = 240;
const limit = (v, min, max) => Math.min(max, Math.max(min, v));

/** How the page shows this picture now. shape: width and height of its place when nothing but the picture itself decides them. */
function readPlace(img) {
  const cs = getComputedStyle(img), own = 'view' in img.dataset, before = img.getAttribute('style');
  const pad = (a, b) => parseFloat(cs[a]) + parseFloat(cs[b]);
  const width = Math.max(1, img.clientWidth - pad('paddingLeft', 'paddingRight')), height = Math.max(1, img.clientHeight - pad('paddingTop', 'paddingBottom'));
  const noted = own ? cs.getPropertyValue('--shape').split('/').map(Number) : [], auto = cs.aspectRatio.startsWith('auto');
  const zoom = own ? +cs.getPropertyValue('--zoom') || 1 : 1, fit = cs.objectFit, position = cs.objectPosition.split(' ').map((p) => (p.endsWith('%') ? limit(parseFloat(p) / 100, 0, 1) : 0.5));
  let shape = noted.length === 2 ? noted : null;
  if (!shape && auto) { // does the place change with the picture? Tried and taken back at once, nobody sees it
    const size = `${img.offsetWidth} ${img.offsetHeight}`;
    img.style.setProperty('transition', 'none', 'important');
    img.style.setProperty('aspect-ratio', width > height ? '1 / 9' : '9 / 1', 'important');
    if (`${img.offsetWidth} ${img.offsetHeight}` !== size) shape = [width, height];
    if (before === null) img.removeAttribute('style'); else img.setAttribute('style', before);
  }
  return { width, height, shape, zoom, x: position[0], y: position[1] ?? 0.5, fit: fit === 'fill' && own ? 'fill' : ['contain', 'scale-down'].includes(fit) ? 'contain' : 'cover' };
}

export async function load(url) {
  const image = new Image();
  image.src = url;
  await image.decode();
  if (!image.naturalWidth) throw new Error('not a picture');
  return image;
}

export const base64 = (blob) => new Promise((ok, fail) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = fail; r.readAsDataURL(blob); });

/** A part of a picture as a new file, which also removes the location a phone stores in photos. */
async function cut(image, { x, y, w, h }, max, { drawing, photo }) {
  const scale = drawing ? max / Math.max(w, h) : Math.min(1, max / Math.max(w, h));
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(h * scale)) });
  canvas.getContext('2d').drawImage(image, x, y, w, h, 0, 0, canvas.width, canvas.height);
  const write = (type, quality) => new Promise((ok) => { canvas.toBlob(ok, type, quality); });
  let blob = await write('image/webp', 0.85);
  if (blob.type !== 'image/webp' && photo) blob = await write('image/jpeg', 0.88); // Safari cannot write WebP, and PNG is far too large for photos
  return { width: canvas.width, height: canvas.height, data: await base64(blob) };
}

/** Controls inside the popup. img: the picture in the preview. original(name): address of the whole picture. readable(data): a photo the browser cannot read, as JPEG. */
export function createPicture(pop, img, { original, readable, changed }) {
  const place = readPlace(img), view = { fit: place.fit, x: place.x, y: place.y, zoom: 1 };
  const $ = (name) => pop.querySelector(`[data-pic="${name}"]`);
  const stage = $('stage'), shown = $('shown'), slider = $('zoom');
  let height = 0, image = null, kind = {}, fresh = null, touched = false, cutBefore = false;

  const box = () => (place.shape && view.fit === 'contain' && image ? [image.naturalWidth, image.naturalHeight] : place.shape ?? [place.width, place.height]);
  /** Size of the picture inside of a place of this size. */
  function sized(bw, bh) {
    if (view.fit === 'fill') return [bw, bh];
    const scale = Math[view.fit === 'cover' ? 'max' : 'min'](bw / image.naturalWidth, bh / image.naturalHeight) * view.zoom;
    return [image.naturalWidth * scale, image.naturalHeight * scale];
  }

  function draw() {
    if (!image) return;
    const [w, h] = box(), room = stage.parentElement.clientWidth, bw = Math.min(room, (MAX_HEIGHT * w) / h), bh = (bw * h) / w, [iw, ih] = sized(bw, bh);
    Object.assign(stage.style, { width: `${bw}px`, height: `${bh}px` });
    Object.assign(shown.style, { width: `${iw}px`, height: `${ih}px`, left: `${(bw - iw) * view.x}px`, top: `${(bh - ih) * view.y}px` });
    const moves = Math.abs(bw - iw) > 1 || Math.abs(bh - ih) > 1;
    stage.classList.toggle('moves', moves);
    pop.querySelectorAll('[data-fit]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.fit === view.fit));
    $('fitText').textContent = t(view.fit === 'cover' ? 'fitCoverText' : view.fit === 'fill' ? 'fitFillText' : place.shape ? 'fitWholeFreeText' : 'fitWholeText');
    $('moveText').textContent = view.fit === 'fill' ? '' : t(moves ? 'picMove' : 'picMoveFirst');
    slider.value = view.zoom;
    $('out').disabled = view.fit !== 'cover';
    $('in').disabled = view.fit === 'cover' && view.zoom >= MAX_ZOOM;
    const onPage = place.width / bw; // pixels on the page for each pixel here
    $('blurry').hidden = kind.drawing || view.zoom === 1 || (iw * onPage) / image.naturalWidth < 1.4;
    if (pop.offsetHeight !== height) { height = pop.offsetHeight; changed(); } // it stays inside of the window when it grows
  }

  function set(values) {
    if (!image) return;
    Object.assign(view, values);
    if (view.fit !== 'cover') view.zoom = 1;
    touched = true;
    draw();
  }

  /** The middle of what is seen stays in the middle. */
  function zoomTo(zoom) {
    if (!image) return;
    const [bw, bh] = place.shape ?? [place.width, place.height];
    if (view.fit !== 'cover') { if (zoom <= 1) return; set({ fit: 'cover', x: 0.5, y: 0.5 }); }
    const [iw, ih] = sized(bw, bh), cx = (bw / 2 - (bw - iw) * view.x) / iw, cy = (bh / 2 - (bh - ih) * view.y) / ih;
    view.zoom = limit(zoom, 1, MAX_ZOOM);
    const [nw, nh] = sized(bw, bh), spot = (b, n, c, old) => (n - b < 0.5 ? old : limit((c * n - b / 2) / (n - b), 0, 1));
    set({ x: spot(bw, nw, cx, view.x), y: spot(bh, nh, cy, view.y) });
  }
  // One step further out than "fills the place" is the whole picture
  const zoomOut = () => { if (view.fit === 'cover' && view.zoom <= 1) set({ fit: 'contain', x: 0.5, y: 0.5 }); else zoomTo(view.zoom / 1.25); };

  function moveBy(dx, dy) {
    const step = (room, now, d) => (Math.abs(room) < 1 ? now : limit(now + d / room, 0, 1));
    set({ x: step(stage.clientWidth - shown.offsetWidth, view.x, dx), y: step(stage.clientHeight - shown.offsetHeight, view.y, dy) });
  }

  stage.addEventListener('pointerdown', (e) => {
    if (!image || view.fit === 'fill') return;
    e.preventDefault();
    stage.focus();
    stage.setPointerCapture(e.pointerId);
    let [x, y] = [e.clientX, e.clientY];
    const move = (m) => { moveBy(m.clientX - x, m.clientY - y); [x, y] = [m.clientX, m.clientY]; };
    stage.addEventListener('pointermove', move);
    const end = () => { stage.removeEventListener('pointermove', move); };
    stage.addEventListener('pointerup', end, { once: true });
    stage.addEventListener('pointercancel', end, { once: true });
  });
  stage.addEventListener('wheel', (e) => { e.preventDefault(); if (e.deltaY < 0 || view.zoom > 1) zoomTo(view.zoom * Math.exp(-limit(e.deltaY, -50, 50) / 150)); }, { passive: false });
  stage.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[e.key];
    if (d) { e.preventDefault(); if (view.fit !== 'fill') moveBy(...d); }
  });
  slider.addEventListener('input', () => zoomTo(+slider.value));
  $('in').addEventListener('click', () => (view.fit === 'cover' ? zoomTo(view.zoom * 1.25) : set({ fit: 'cover', x: 0.5, y: 0.5 })));
  $('out').addEventListener('click', zoomOut);
  pop.querySelectorAll('[data-fit]').forEach((b) => b.addEventListener('click', () => set({ fit: b.dataset.fit, x: 0.5, y: 0.5, zoom: 1 })));

  function use(next, url, how) {
    image = next;
    kind = how;
    shown.src = url;
    pop.querySelector('[data-pic="tools"]').hidden = false;
    draw();
  }

  const typeOf = (name) => ({ drawing: /\.svg$/i.test(name), photo: /\.(jpe?g|hei[cf])$/i.test(name) });
  const now = img.currentSrc || img.src, name = decodeURIComponent(new URL(now).pathname.split('/').pop());
  const ready = (async () => {
    if (place.zoom > 1) {
      try {
        const url = original(name), whole = await load(url);
        view.zoom = place.zoom;
        cutBefore = true;
        if (!fresh) use(whole, url, typeOf(name));
        return;
      } catch { view.zoom = 1; } // without the whole picture it goes on from the part
    }
    const own = await load(now);
    if (!fresh) use(own, now, typeOf(name));
  })().catch(() => {});

  /** Another picture from the computer of the user. Throws when it cannot be read. */
  async function take(file) {
    let url = URL.createObjectURL(file), next;
    try { next = await load(url); } catch (e) {
      if (!/\.hei[cf]$/i.test(file.name) && !/hei[cf]/.test(file.type)) throw e;
      url = `data:image/jpeg;base64,${await readable(await base64(file))}`;
      next = await load(url);
    }
    await ready;
    fresh = file.name.replace(/\.[^.]*$/, '');
    Object.assign(view, { fit: place.fit === 'fill' ? 'cover' : place.fit, x: 0.5, y: 0.5, zoom: 1 });
    use(next, url, typeOf(file.name));
  }

  /** What has to be saved, or null when nothing is different. */
  async function result() {
    if (!image || !(fresh || touched)) return null;
    view.zoom = Math.round(view.zoom * 100) / 100;
    const w = image.naturalWidth / view.zoom, h = image.naturalHeight / view.zoom, percent = (v) => Math.round(v * 10000) / 100;
    const out = { view: { fit: view.fit, x: percent(view.x), y: percent(view.y), zoom: view.zoom, shape: place.shape } };
    if (fresh || view.zoom > 1 || cutBefore) {
      const part = await cut(image, { x: (image.naturalWidth - w) * view.x, y: (image.naturalHeight - h) * view.y, w, h }, MAX_SIDE, kind);
      const width = +img.getAttribute('width') || part.width; // a small picture without a size in the style sheet stays small
      out.file = { name: fresh ?? name.replace(/\.[^.]*$/, ''), width, height: Math.max(1, Math.round((width * part.height) / part.width)), data: part.data };
      if (view.zoom > 1) out.original = (await cut(image, { x: 0, y: 0, w: image.naturalWidth, h: image.naturalHeight }, MAX_ORIGINAL, kind)).data;
    }
    return out;
  }

  return { take, result, draw };
}

const icon = (inner) => `<svg viewBox="0 0 32 24" width="32" height="24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">${inner}</svg>`;
const FITS = { cover: ['fitCover', '<rect x="5" y="4" width="22" height="16" rx="2" fill="currentColor" fill-opacity=".25"/><path d="M1 1h30v22H1z" stroke-dasharray="3 3" stroke-width="1.2"/>'], contain: ['fitWhole', '<rect x="2" y="3" width="28" height="18" rx="2"/><rect x="9" y="3" width="14" height="18" fill="currentColor" fill-opacity=".25"/>'], fill: ['fitFill', '<rect x="2" y="3" width="28" height="18" rx="2" fill="currentColor" fill-opacity=".25"/><path d="M12 12H6m2.5-2.5L6 12l2.5 2.5M20 12h6m-2.5-2.5L26 12l-2.5 2.5"/>'] };

export const pictureHtml = () => `<div class="pic-room"><div class="pic-stage" data-pic="stage" tabindex="0" role="group" aria-label="${t('picStage')}"><img data-pic="shown" alt="" draggable="false"></div></div>
  <label class="btn btn-ghost btn-sm">${t('otherImage')}<input type="file" id="popFile" accept="image/*,.heic,.heif" class="sr-only"></label>
  <div class="pic-tools" data-pic="tools" hidden>
    <div class="pic-zoom"><button type="button" data-pic="out" aria-label="${t('zoomOut')}" title="${t('zoomOut')}">−</button><input type="range" data-pic="zoom" min="1" max="${MAX_ZOOM}" step="0.01" value="1" aria-label="${t('zoom')}"><button type="button" data-pic="in" aria-label="${t('zoomIn')}" title="${t('zoomIn')}">+</button></div>
    <p class="small muted" data-pic="moveText"></p><p class="small pic-warn" data-pic="blurry" hidden>${t('picBlurry')}</p>
    <div class="pic-fits" role="group" aria-label="${t('fitTitle')}">${Object.entries(FITS).map(([fit, [label, inner]]) => `<button type="button" data-fit="${fit}" aria-pressed="false">${icon(inner)}<span>${t(label)}</span></button>`).join('')}</div>
    <p class="small muted" data-pic="fitText"></p></div>`;
