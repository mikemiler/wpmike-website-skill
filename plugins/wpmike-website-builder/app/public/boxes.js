// "Inhalt einfügen": content of other providers (newsletter form, calendar, map, video) or any HTML, put into the page by click, without AI.
// First the place between two sections, then the code. A click on a box changes, moves or removes it. The server does the work, see app/embeds.mjs.
// The code itself never runs here: the preview shows the closed box, only its own window at another address loads it.
import { bind, esc, link, ownWindow, say } from './html.js';
import { t } from './strings.js';

const $ = (id) => document.getElementById(id);
const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const PROBLEMS = { empty: 'boxEmpty', long: 'boxLong', noCode: 'boxNoCode', link: 'boxLink', linkMap: 'boxLinkMap', page: 'boxPage', cut: 'codeCut', noPlace: 'boxNoPlace', noScript: 'boxNoScript', head: 'boxHead', form: 'boxForm', provider: 'boxProvider', name: 'boxName' };

export const boxHint = () => `<div class="ed-hint" id="pickHint" hidden><p role="status"><strong>${t('pickTitle')}</strong> ${t('pickText')}</p><button class="btn btn-sm" type="button" id="pickCancel">${t('cancel')}</button></div>`;
export const boxLayer = () => `<div class="places" id="places" hidden></div><dialog class="dialog box-dialog" id="box" aria-labelledby="boxTitle"></dialog>`;

/** frame: the preview. ask(action, data) answers without saving, save(data) changes the website and returns an error, or null when it worked. */
export function createBoxes(frame, { ask, save, setEditing, toast, base, key, pageFile }) {
  let picking = null, places = [], shown = null, then = null, asked = 0, timer; // picking: { box }, the box that moves or null. shown: what the open dialog is about. then: what follows when it is closed
  const doc = () => frame.contentDocument, dialog = $('box');
  const boxes = () => [...doc().querySelectorAll('[data-embed]')];
  const nameOf = (el) => { const box = el.querySelector('[data-embed]'); return norm(el.querySelector('h1,h2,h3')?.textContent).slice(0, 60) || box?.dataset.provider || norm(el.textContent).slice(0, 40) || t('popArea'); };

  // ---------------------------------------------------------------- The place

  /** The sections of the page: what stands next to each other in <main>, also when there is another element around all of it. */
  function sections() {
    let parent = doc().querySelector('main') ?? doc().body;
    for (;;) {
      const list = [...parent.children].filter((el) => !el.matches('script,style,link,template,noscript,header,footer,nav,dialog,.notice,.skip') && el.getBoundingClientRect().height > 0);
      if (list.length !== 1 || list[0].tagName !== 'DIV' || list[0].matches('.embed-place, [data-embed]')) return list;
      [parent] = list;
    }
  }
  function draw() {
    const list = sections(), own = picking.box && list.findIndex((el) => el.contains(boxes()[picking.box.index]) && el.matches('.embed-place, section:not(:has(h1, h2))'));
    places = list.map((el, n) => ({ el, next: list[n + 1] })).filter((_, n) => !(own >= 0) || (n !== own && n !== own - 1)); // behind itself or where it is already
    $('places').innerHTML = places.map(({ el }, n) => `<button type="button" class="place" data-n="${n}" aria-label="${esc(t('pickAfter', { name: nameOf(el) }))}"><span>${t('pickHere')}</span></button>`).join('');
    place();
    const { clientHeight } = $('places'), top = (b) => parseFloat(b.style.top);
    const all = [...$('places').children];
    if (all.length && !all.some((b) => top(b) > 20 && top(b) < clientHeight - 20)) show(all.sort((a, b) => Math.abs(top(a)) - Math.abs(top(b)))[0]);
  }
  /** The buttons lie over the preview and follow it. */
  function place() {
    if (!picking) return;
    const scale = frame.getBoundingClientRect().width / frame.offsetWidth;
    [...$('places').children].forEach((b) => { const { el, next } = places[b.dataset.n], end = el.getBoundingClientRect().bottom; b.style.top = `${(next ? (end + next.getBoundingClientRect().top) / 2 : end) * scale}px`; });
  }
  function show(b) {
    const scale = frame.getBoundingClientRect().width / frame.offsetWidth;
    frame.contentWindow.scrollBy({ top: (parseFloat(b.style.top) - $('places').clientHeight / 2) / scale, behavior: 'instant' });
    place();
    $('stage').scrollTop = 0;
    b.scrollIntoView({ block: 'center' }); // on a phone the browser has scrolled the whole page to where the button was
  }
  function pick(box = null) {
    if (!sections().length) { toast(t('pickNone')); return; }
    picking = { box };
    setEditing(false);
    $('editHint').hidden = true;
    $('pickHint').hidden = $('places').hidden = false;
    draw();
    if (!places.length) { stop(); toast(t('pickNone')); return; }
    $('places').querySelector('button').focus({ preventScroll: true });
  }
  function stop() {
    if (!picking) return;
    picking = null;
    $('places').innerHTML = '';
    $('pickHint').hidden = $('places').hidden = true;
    $('editHint').hidden = false;
    setEditing(true);
  }

  $('places').addEventListener('focusin', (e) => { const b = e.target.closest('button'), top = parseFloat(b.style.top); if (top < 20 || top > $('places').clientHeight - 20) show(b); });
  $('places').addEventListener('wheel', (e) => frame.contentWindow.scrollBy(0, e.deltaY), { passive: true });
  $('places').addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const { el } = places[b.dataset.n], same = [...doc().getElementsByTagName(el.tagName)], where = nameOf(el), after = { tag: el.localName, index: same.indexOf(el), count: same.length }, { box } = picking;
    if (!box) { open({ after, where }); return; }
    stop();
    const error = await save({ do: 'move', ...box, after, where });
    toast(error ?? t('boxMoved'));
  });
  $('pickCancel').addEventListener('click', stop);
  $('boxAdd').addEventListener('click', () => pick());
  frame.closest('.view-editor').addEventListener('keydown', (e) => { if (e.key === 'Escape' && picking && !dialog.open) { stop(); $('boxAdd').focus(); } });

  // ---------------------------------------------------------------- The code and the words

  const input = (name, value, max) => `<div class="set-field" data-words><label for="box-${name}">${t(`box_f_${name}`)}</label><input type="text" id="box-${name}" name="${name}" maxlength="${max}" value="${esc(value)}"></div>`;
  const choice = (value, title, text, on) => `<label class="choice"><input type="radio" name="load" value="${value}"${on ? ' checked' : ''}><span><b>${t(title)}</b><span class="small muted" data-load-text="${value}">${text}</span></span></label>`;
  /** next: { after, where } for a new box, or { index, name, box } for one that is there. */
  function open(next) {
    const { box } = shown = next;
    dialog.innerHTML = `<form class="set-form" id="boxForm"><h2 id="boxTitle">${box ? t('boxChange', { name: esc(box.provider || t('boxOwn')) }) : t('boxAdd')}</h2>
      ${box?.places > 1 ? `<p class="small muted">${t('boxPlaces', { n: box.places })}</p>` : ''}
      <div class="set-field"><label for="box-code">${t('boxCode')}</label><textarea id="box-code" class="set-code" rows="5" spellcheck="false" autocapitalize="none" placeholder="${t('boxExample')}" aria-describedby="boxState">${esc(box?.code)}</textarea></div>
      <div id="boxState" role="status"></div>
      <fieldset class="box-words" id="boxWords" hidden><legend class="sr-only">${t('boxWords')}</legend><div class="set-form" data-foreign>${choice('click', 'loadClick', t('loadClickText'), !box?.now)}${choice('now', 'loadNow', '', box?.now)}</div>
        <p class="small muted" data-words>${t('boxWords')}</p>${input('heading', box?.heading ?? '', 120)}<div class="set-field" data-words><label for="box-text">${t('box_f_text')}</label><textarea id="box-text" name="text" rows="4" maxlength="600">${esc(box?.text ?? '')}</textarea></div>${input('button', box?.button ?? '', 40)}
        <div class="set-field" data-foreign><label for="box-provider">${t('box_f_provider')}</label><input type="text" id="box-provider" name="provider" maxlength="60" value="${esc(box?.provider ?? '')}"></div></fieldset>
      <p class="ed-error" id="boxError" role="alert"></p>
      <div class="links"><button class="btn btn-primary" type="submit" id="boxSave" disabled>${t(box ? 'save' : 'boxPut')}</button>${box ? `<button class="btn btn-ghost" type="button" data-box="move">${t('boxMove')}</button><button class="btn btn-ghost" type="button" data-box="remove">${t('removeIt')}</button>` : ''}<button class="btn btn-ghost" type="button" data-box="close">${t('cancel')}</button></div></form>`;
    const { heading, text } = box ?? {};
    if (heading === null) $('box-heading').closest('[data-words]').remove();
    if (text === null) $('box-text').closest('[data-words]').remove();
    dialog.showModal();
    if (box) { shown.found = box; fill(); } else $('box-code').focus();
  }
  const field = (name) => $('boxForm').elements[name];
  const now = () => field('load').value === 'now';

  /** Shows what fits to the code: the words of the box, and the choice when it loads. */
  function fill() {
    const { found, box } = shown, good = !!found && !found.problem;
    $('boxWords').hidden = $('boxSave').disabled = !good;
    if (!good) return;
    const suggest = (name, value) => { if (field(name) && !('typed' in field(name).dataset)) field(name).value = value; };
    if (!box) for (const name of ['provider', 'heading', 'button']) suggest(name, found[name]);
    if (box && now() === box.now) suggest('text', box.text); else suggest('text', (found.words ?? found.text)[now() ? 'now' : 'click'].replaceAll(found.provider || '\n', norm(field('provider').value) || found.provider));
    const hide = now() || !found.foreign; // what loads at once replaces the words right away
    dialog.querySelectorAll('[data-foreign]').forEach((el) => { el.hidden = !found.foreign; });
    dialog.querySelectorAll('[data-words]').forEach((el) => { el.hidden = hide; });
    dialog.querySelector('[data-load-text=now]').textContent = t('loadNowText', { name: norm(field('provider').value) || t('boxSomebody') });
  }
  async function look() {
    const mine = ++asked, code = $('box-code').value.trim(), { box } = shown;
    const found = !code ? { problem: 'empty' } : box && norm(code) === norm(box.code) ? box : await ask('readCode', { code, page: pageFile() }).catch(() => null);
    if (mine !== asked || !found || !dialog.open) return;
    shown.found = found;
    $('boxError').textContent = '';
    $('boxState').innerHTML = !code || found === box ? '' : found.problem ? problem(found.problem) : `<p class="small box-ok">${found.foreign ? t('boxFound', { name: esc(found.provider) }) : t('boxFoundOwn')}${found.added ? ` ${t('boxAdded')}` : ''}</p>`;
    fill();
  }
  const problem = (what) => `<p class="small set-warn">${esc(t(PROBLEMS[what]))}</p>${what === 'head' || what === 'noPlace' ? `<p class="small"><a href="#/${key}/settings/code">${t('boxToHead')}</a></p>` : ''}${what === 'form' ? say(t('sayBoxButton')) : ''}`;

  dialog.addEventListener('input', (e) => {
    if (e.target.id === 'box-code') { $('boxSave').disabled = true; clearTimeout(timer); timer = setTimeout(look, 250); return; }
    if (e.target.name !== 'load') e.target.dataset.typed = '';
    fill();
  });
  dialog.addEventListener('submit', async (e) => {
    e.preventDefault();
    const { box, after, where, index, name, found } = shown, data = Object.fromEntries(['heading', 'text', 'button', 'provider'].map((k) => [k, field(k)?.value ?? ''])), loads = now();
    $('boxSave').disabled = true;
    const error = await save({ do: box ? 'change' : 'add', ...(box ? { index, name } : { after, where }), code: $('box-code').value, ...data, now: loads });
    if (error) { $('boxError').textContent = PROBLEMS[error.replace(/^box /, '')] ? t(PROBLEMS[error.replace(/^box /, '')]) : error; $('boxSave').disabled = false; return; }
    stop();
    if (found.foreign && (!box || box.now !== loads || box.provider !== data.provider)) done(data.provider, loads); else { dialog.close(); toast(t('saved')); }
  });
  /** What is left to do: a look at it, and the privacy page. */
  function done(provider, loads) {
    dialog.innerHTML = `<h2 id="boxTitle">${t('boxDone')}</h2><p>${t('boxTry', { link: link(ownWindow(base, pageFile()), t('headWindow')) })}</p><p>${t('boxPrivacy', { name: esc(provider) })}</p>${say(t(loads ? 'sayBoxNow' : 'sayBoxClick', { name: provider }))}<div class="actions"><button class="btn btn-primary" type="button" data-box="close">${t('done')}</button></div>`;
    bind(dialog);
    dialog.querySelector('[data-box=close]').focus();
  }
  dialog.addEventListener('click', async (e) => {
    const what = e.target.closest('[data-box]')?.dataset.box, { index, name } = shown ?? {};
    if (!what) return;
    if (what === 'remove') { const error = await save({ do: 'remove', index, name }); if (error) { $('boxError').textContent = error; return; } toast(t('boxRemoved')); }
    if (what === 'move') then = () => pick({ index, name });
    dialog.close();
  });
  dialog.addEventListener('close', () => { shown = null; dialog.innerHTML = ''; stop(); then?.(); then = null; });

  /** A click on a box in the preview. otherwise: what the click means if the box does not have the usual form. */
  async function clicked(el, otherwise) {
    const index = boxes().indexOf(el), name = el.dataset.embed, { box } = await ask('readBox', { page: pageFile(), index, name }).catch(() => ({}));
    if (box) open({ index, name, box }); else otherwise();
  }
  /** After every page load in the frame. */
  function attach() {
    doc().addEventListener('click', (e) => { if (picking) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
    frame.contentWindow.addEventListener('scroll', place, { passive: true });
    if (picking) draw();
  }
  return { attach, place, clicked, isOpen: () => !!picking || dialog.open };
}
