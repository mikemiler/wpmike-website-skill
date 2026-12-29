// The page "Einstellungen": what the agent sets once and the user may change by hand. One area at a time, or everything about one page.
// Address: #/<website>/settings/<area> or /<page.html>. The colours are the first card of the page Design.
// Every form is saved by the local server right away (app/settings.mjs). What cannot be done safely is a sentence for the chat.
import { esc, link, md, ownWindow, say } from './html.js';
import { base64, load } from './picture.js';
import { colorName, t } from './strings.js';

const TITLE = [1, 65], DESCRIPTION = [70, 165], SHARE = [1200, 630]; // the same limits as in check.mjs
const COLORS = { primary: 'colorPrimary', accent: 'colorAccent', bg: 'colorBg', text: 'colorText' };
const DATA = { phone: ['phoneNumber', 'tel'], mail: ['mailAddress', 'email'], street: ['street', 'text'], zip: ['zip', 'text'], town: ['town', 'text'] };
const ERRORS = { empty: 'notEmpty', 'address taken': 'addressTaken', 'bad address': 'badAddress', 'bad phone': 'badPhone', 'bad mail': 'badMail', 'bad colour': 'badColor', 'hard to read': 'colorNone', 'code too long': 'codeLong', 'code cut off': 'codeCut', 'not for the head': 'codeWrong', 'unsafe drawing': 'unsafeDrawing', 'not a picture': 'badImage' };
let note = null; // { form, html }: what the user should know after saving. It stays until they go to another page
export const setNote = (next) => { note = next; };

// ---------------------------------------------------------------- Parts

const field = (name, label, value, more = '', type = 'text') => `<div class="set-field"><label for="set-${name}">${label}</label><input type="${type}" id="set-${name}" name="${name}" value="${esc(value)}" ${more}></div>`;
const area = (name, label, value, more = '') => `<div class="set-field"><label for="set-${name}">${label}</label><textarea id="set-${name}" name="${name}" ${more}>${esc(value)}</textarea></div>`;
const check = (name, label, on, text = '') => `<label class="choice"><input type="checkbox" name="${name}"${on ? ' checked' : ''}><span><b>${label}</b>${text ? `<span class="small muted">${text}</span>` : ''}</span></label>`;
/** A form with its own button. It can be clicked as soon as something is different. */
const form = (what, inner, button = 'save') => `<form class="set-form" data-set="${what}">${inner}<p class="ed-error" data-error role="alert"></p>${button ? `<button class="btn btn-primary" type="submit" disabled>${t(button)}</button>` : ''}<div class="set-note" role="status">${note?.form === what ? note.html : ''}</div></form>`;
const card = (title, inner, more = '') => `<section class="card panel set-card"><h2>${t(title)}</h2>${inner}${more}</section>`;
const quiet = (text) => `<p class="small muted">${text}</p>`;
const host = (site) => String(site.hosting?.site?.live?.url ?? '').replace(/^https?:\/\//, '').replace(/[/?#].*$/, '') || t('yourAddress');
const upload = (id, label, accept) => `<label class="btn btn-ghost">${t(label)}<input type="file" id="${id}" accept="${accept}" class="sr-only"></label>`;

export function settingText(e) {
  if (e.what === 'hidden') return t(e.on ? 'hiddenOn' : 'hiddenOff');
  if (e.what === 'head') return t(e.on ? 'headOn' : 'headOff');
  if (e.what === 'embed') return t(`box_${e.act}`, { name: e.label });
  if (e.on === false) return e.what === 'menu' ? t('menuOff', { name: e.label }) : e.what === 'notice' ? t('noticeOff') : t('redirectOff', { name: e.label });
  return e.label;
}

// ---------------------------------------------------------------- One page

function pageView(site, base, key, file) {
  const s = site.settings.pages[file], name = site.pages.find((p) => p.file === file)?.title ?? file, address = file === 'index.html' ? '' : file;
  const icon = site.settings.icon ? `<img src="${base}/site/${esc(site.settings.icon)}" alt="" width="18" height="18">` : '';
  const google = card('googleTitle', form('seo', `${quiet(t('googleText'))}<div class="set-google" aria-hidden="true"><p class="set-google-site">${icon}<span>${esc(host(site))}${address ? ` › ${esc(file.replace('.html', ''))}` : ''}</span></p><p class="set-google-title" data-show="title"></p><p class="set-google-text" data-show="description"></p></div>
    ${field('title', t('fieldTitle'), s.title, 'maxlength="200" aria-describedby="count-title"')}<p class="set-count" id="count-title" data-count="title"></p>
    ${area('description', t('fieldDescription'), s.description, 'maxlength="400" rows="3" aria-describedby="count-description"')}<p class="set-count" id="count-description" data-count="description"></p>`),
  s.legal ? '' : form('hidden', check('on', t('hideTitle'), s.hidden, `${t('hideText')}${file === 'index.html' ? ` <b>${t('hideHome')}</b>` : ''}`), null));
  const pictures = site.design.images.filter((f) => !/^(icon|social)-/.test(f));
  const share = card('shareLook', form('social', `${quiet(t('shareLookText'))}<div class="set-share"><div class="set-share-picture">${s.social.image ? `<img data-share src="${/^https?:/.test(s.social.image) ? '' : `${base}/site/`}${esc(s.social.image)}" alt="">` : `<span class="small muted" data-empty>${t('noPicture')}</span>`}<canvas width="${SHARE[0]}" height="${SHARE[1]}" hidden></canvas></div><div class="set-share-text" aria-hidden="true"><span class="small muted">${esc(host(site))}</span><b data-show="title"></b><span class="small" data-show="description"></span></div></div>
    <div data-crop hidden><label class="small" for="set-crop">${t('cropMove')}</label><input type="range" id="set-crop" min="0" max="1" step="0.01" value="0.5"><p class="small pic-warn" data-small hidden>${t('pictureSmall')}</p><button class="link-btn small" type="button" data-act="oldPicture">${t('cancelPicture')}</button></div>
    <details class="set-pick" id="pick"><summary>${t('pickPicture')}</summary><div class="set-pick-in">${upload('set-share-file', 'fromComputer', 'image/*,.heic,.heif')}
      ${pictures.length ? `<p class="small muted">${t('fromSite')}</p><div class="set-pictures">${pictures.map((f) => `<button type="button" data-act="picture" data-name="${esc(f)}" aria-label="${esc(f)}"><img src="${base}/site/images/${encodeURIComponent(f)}" alt="" loading="lazy"></button>`).join('')}</div>` : ''}</div></details>
    ${field('title2', t('fieldTitle'), s.social.title, `maxlength="200" placeholder="${t('sameAsGoogle')}"`)}${area('description2', t('fieldDescription'), s.social.description, `maxlength="400" rows="2" placeholder="${t('sameAsGoogle')}"`)}`));
  const menu = card('menuTitle', s.menu ? form('menu', `${check('show', t('menuShow'), s.menu.shown)}${field('name', t('menuName'), s.menu.name || (s.menu.shown ? '' : name), 'maxlength="60"')}${quiet(t('menuNote'))}`) : s.legal ? quiet(t('menuLegal')) : quiet(t('menuUnsure')) + say(t('sayMenu', { name })));
  const where = card('addressTitle', s.fixed ? `<p class="set-fixed">${esc(host(site))}/${esc(address)}</p>${quiet(t('addressFixed'))}` : form('address', `<div class="set-field"><label for="set-address">${t('addressLabel')}</label><div class="set-address"><span>/</span><input type="text" id="set-address" name="address" value="${esc(file.replace('.html', ''))}" maxlength="80" autocapitalize="none" spellcheck="false"><span>.html</span></div></div>${quiet(t('addressText'))}`));
  return `<p class="set-top"><a class="link-btn" href="#/${key}/settings/pages">← ${t('allPages')}</a><a class="link-btn" href="#/${key}/edit/${esc(file)}">${t('editSite')}</a></p><h2 class="set-title">${t('pageSettings')}: ${esc(name)}</h2>
    <div class="set-page" data-file="${esc(file)}"><div class="stack">${google}${menu}${where}${codeCard(site, base, key, file)}</div><div class="stack">${share}</div></div>`;
}

// ---------------------------------------------------------------- The whole website

const dayName = (n) => new Date(2024, 0, 1 + n).toLocaleDateString(document.documentElement.lang === 'de' ? 'de-DE' : 'en-GB', { weekday: 'long' }); // 1 January 2024 was a Monday
const days = (list) => (list.length > 2 && list.at(-1) - list[0] === list.length - 1 ? `${dayName(list[0])} ${t('to')} ${dayName(list.at(-1))}` : list.map(dayName).join(', '));

function dataCard({ business }) {
  const known = Object.keys(DATA).filter((k) => business[k]), missing = Object.keys(DATA).filter((k) => !business[k]).map((k) => t(DATA[k][0])).join(', ');
  const found = ({ places, pages }) => (places === 1 ? t('foundOne') : t(pages === 1 ? 'foundManyOne' : 'foundMany', { n: places, pages }));
  const row = (k) => `<div class="set-data set-data-${k}">${field(k, t(DATA[k][0]), business[k].value, `maxlength="100" aria-describedby="found-${k}"`, DATA[k][1])}<p class="set-count" id="found-${k}">${found(business[k])}</p></div>`;
  const moved = business.town?.sentences ? `<div data-moved hidden><p class="small">${t('townSentences', { n: business.town.sentences, town: esc(business.town.value) })}</p>${say(t('sayTown'))}</div>` : '';
  const hours = card('hours', `${quiet(t(business.hours.length ? 'hoursText' : 'hoursNone'))}${business.hours.length ? `<dl class="facts">${business.hours.map((h) => `<dt>${esc(days(h.days))}</dt><dd>${esc(h.opens)} ${t('to')} ${esc(h.closes)}</dd>`).join('')}</dl>` : ''}${say(t('sayHours'))}`);
  return card('dataTitle', `${known.length ? form('business', `${quiet(t('dataText'))}<div class="set-grid">${known.map(row).join('')}</div>${moved}`) : ''}${missing ? `<div class="set-part">${quiet(t('dataMissing', { names: missing }))}${say(t('sayMissing', { names: missing }))}</div>` : ''}`) + hours;
}

function pictureCards({ icon, logo }, base) {
  const shown = (src) => `<img src="${base}/site/${esc(src)}" alt="">`;
  return `<div class="two">${card('iconTitle', form('icon', `${quiet(t('iconText'))}<div class="set-icon">${icon ? `${shown(icon)}${shown(icon)}` : `<span class="small muted">${t('iconNone')}</span>`}</div>${upload('set-icon', 'iconPick', '.svg,image/*,.heic,.heif')}`, null))}
    ${card('logoTitle', logo ? form('logo', `${quiet(t('logoText'))}<div class="set-logo">${shown(logo.src)}</div>${upload('set-logo', 'logoPick', '.svg,image/*,.heic,.heif')}`, null) : `<p class="small muted">${t('logoWords')}</p>${say(t('sayLogo'))}`)}</div>`;
}

/** On the page Design: the four colours the user can choose, and all others of the design system, which follow. */
export function colorCard(site, base) {
  const { tokens } = site.design, others = Object.entries(tokens).filter(([k]) => k.startsWith('--color-') && !COLORS[k.slice(8)]);
  const row = ([id, label]) => { const value = long(tokens[`--color-${id}`]); return `<div class="set-color"><input type="color" id="color-${id}" data-color="${id}" value="${esc(value)}"><label for="color-${id}">${t(label)}</label><input type="text" id="code-${id}" data-code="${id}" value="${esc(value)}" maxlength="7" spellcheck="false" autocapitalize="none" aria-label="${t('colorValue', { name: t(label) })}"><div class="set-bad" data-bad="${id}" role="status"></div></div>`; };
  return card('colors', `<div class="set-colors">${form('colors', `${quiet(t('colorsText'))}${Object.entries(COLORS).map(row).join('')}`)}<div class="thumb set-look"><iframe id="look" data-src="${base}/site/index.html" title="${t('preview')}"></iframe></div></div>
    <div class="set-part">${quiet(t('colorsNote'))}<div class="swatches">${others.map(([k, v]) => `<div class="swatch"><svg viewBox="0 0 10 10" preserveAspectRatio="none" role="img" aria-label="${esc(v)}"><rect width="10" height="10" fill="${esc(v)}"/></svg><b>${esc(colorName(k.slice(8)))}</b><span class="muted small">${esc(v)}</span></div>`).join('')}</div>${say(t('sayColor'))}</div>`);
}
const long = (hex) => (/^#[0-9a-f]{3}$/i.test(hex ?? '') ? `#${[...hex.slice(1)].map((c) => c + c).join('')}` : hex ?? '#000000').toLowerCase();

const pageOptions = (site, chosen) => site.pages.filter((p) => p.built).map((p) => `<option value="${esc(p.file)}"${p.file === chosen ? ' selected' : ''}>${esc(p.title)}</option>`).join('');
const pick = (name, label, options) => `<div class="set-field"><label for="set-${name}">${label}</label><select id="set-${name}" name="${name}">${options}</select></div>`;

const noticeCard = (site) => { const n = site.settings.notice; return card('noticeTitle', form('notice', `${quiet(t('noticeText'))}${check('on', t('noticeOn'), n.on)}${field('text', t('noticeWords'), n.text, `maxlength="200" placeholder="${t('noticeExample')}"`)}<div class="set-grid">${pick('page', t('noticeLink'), `<option value="">${t('noLink')}</option>${pageOptions(site, n.page)}`)}${field('word', t('noticeWord'), n.word, `maxlength="30" placeholder="${t('more')}"`)}</div>`)); };

const nameOf = (site, file) => site.pages.find((p) => p.file === file)?.title ?? file;

/** Own code for <head>: for the whole website or one page. file: on the settings of this page only for it. */
function codeCard(site, base, key, file) {
  const { head, pages } = site.settings, code = file ? pages[file].head : head, own = Object.keys(pages).filter((f) => pages[f].head);
  const place = (name, value) => `<li><span><b>${esc(name)}</b></span><button class="btn btn-ghost btn-sm" type="button" data-act="showCode" data-name="${esc(value)}" aria-label="${esc(t('changeCode', { name }))}">${t('change')}</button><button class="btn btn-ghost btn-sm" type="button" data-act="removeCode" data-name="${esc(value)}" aria-label="${esc(t('removeRedirect', { name }))}">${t('remove')}</button></li>`;
  const list = !file && (head || own.length) ? `<ul class="set-redirects">${head ? place(t('wholeSite'), '') : ''}${own.map((f) => place(nameOf(site, f), f)).join('')}</ul>` : '';
  const where = file ? '' : `<div class="set-field"><label for="set-place">${t('codeWhere')}</label><select id="set-place" name="place"><option value="">${t('wholeSite')}</option>${pageOptions(site)}</select></div>`;
  const some = file ? code || head : head || own.length;
  return card(file ? 'headPage' : 'headTitle', `${quiet(esc(t('headText')))}${list}${form('head', `${where}${area('code', t('headLabel'), code, 'class="set-code" rows="7" maxlength="20000" spellcheck="false" autocapitalize="none" aria-describedby="code-trust"')}<p class="small muted" id="code-trust">${t('headTrust')}</p>`)}
    ${file && head ? `<p class="small muted next-text">${t('headAlso', { link: `<a href="#/${key}/settings/code">${t('headWhole')}</a>` })}</p>` : ''}
    ${some ? `<div class="set-part">${quiet(t('headLook', { link: link(ownWindow(base, file ?? own[0] ?? 'index.html'), t('headWindow')) }))}${quiet(t('headConsent'))}${say(t('sayHead'))}</div>` : ''}
    <p class="small muted next-text">${t('headVisible', { link: `<a href="#/${key}/edit${file ? `/${esc(file)}` : ''}">${t('boxAdd')}</a>` })}</p>`);
}

function redirectCard(site) {
  const { redirects } = site.settings, name = (to) => { const [file, hash] = to.split('#'); return `${nameOf(site, file)}${hash ? ` #${hash}` : ''}`; };
  return card('redirectsTitle', `${quiet(t('redirectsText'))}${redirects.length ? `<ul class="set-redirects">${redirects.map((r) => `<li><span><b>${esc(r.from)}</b> → ${esc(name(r.to))}</span><button class="btn btn-ghost btn-sm" type="button" data-act="removeRedirect" data-name="${esc(r.from)}" aria-label="${esc(t('removeRedirect', { name: r.from }))}">${t('remove')}</button></li>`).join('')}</ul>` : ''}
    ${form('redirects', `<div class="set-grid">${field('from', t('redirectFrom'), '', 'maxlength="300" autocapitalize="none" spellcheck="false"')}${pick('to', t('redirectTo'), pageOptions(site))}</div>`, 'add')}`);
}

/** Every page with what is special about it. A click opens its settings. */
function pageList(site, key) {
  const mark = (text, look = '') => `<span class="set-mark${look}">${t(text)}</span>`;
  return card('areaPages', `${quiet(t('pagesPick'))}<ul class="set-pages">${site.pages.filter((p) => p.built).map((p) => {
    const s = site.settings.pages[p.file];
    return `<li><a href="#/${key}/settings/${esc(p.file)}"><span class="set-pages-name"><b>${esc(p.title)}</b><span class="small muted">${esc(s.title)}</span></span><span class="set-marks">${s.menu ? mark(s.menu.shown ? 'markMenu' : 'markNoMenu', s.menu.shown ? ' is-on' : '') : ''}${s.hidden ? mark('hiddenOn', ' is-off') : mark('markFound', ' is-on')}${s.head ? mark('markCode', ' is-code') : ''}</span></a></li>`;
  }).join('')}</ul>`);
}

/** What the assistant has understood and decided. Changed in the chat only, everything else follows from it. */
function aboutCards({ docs }) {
  if (!docs.business.trim()) return `<section class="card empty"><p>${t('businessEmpty')}</p>${say(t('sayMaterial'))}</section>`;
  return `<section class="card doc md">${md(docs.business)}</section>${docs.decisions.trim() ? card('decisionsTitle', `<div class="md small">${md(docs.decisions.replace(/^# .*\n/, ''))}</div>`) : ''}
    <section class="card panel">${quiet(t('businessWrong'))}${say(t('sayBusiness'))}</section>`;
}

const AREAS = { contact: ['areaContact', (site) => dataCard(site.settings)], about: ['areaAbout', aboutCards], logo: ['areaLogo', (site, base) => pictureCards(site.settings, base)], pages: ['areaPages', (site, base, key) => pageList(site, key)], notice: ['noticeTitle', noticeCard],
  code: ['areaCode', (site, base, key) => codeCard(site, base, key)], redirects: ['redirectsTitle', redirectCard] };

export function settingsView(site, base, key, place) {
  if (!site.settings || !site.design.tokens) return `<div class="stack">${aboutCards(site)}${site.docs.business.trim() ? `<section class="card empty"><p>${t('settingsEmpty')}</p>${say(t('sayGoOn'))}</section>` : ''}</div>`;
  if (site.settings.pages[place]) return pageView(site, base, key, place);
  const now = Object.hasOwn(AREAS, place ?? '') ? place : 'contact', to = (id) => `#/${key}/settings/${id}`;
  return `<div class="set-layout"><nav class="set-nav" aria-label="${t('tabSettings')}">${Object.entries(AREAS).map(([id, [name]]) => `<a id="area-${id}" href="${to(id)}"${id === now ? ' class="on" aria-current="page"' : ''}>${t(name)}</a>`).join('')}</nav>
    <div class="set-field set-jump"><label for="set-area">${t('areaPick')}</label><select id="set-area">${Object.entries(AREAS).map(([id, [name]]) => `<option value="${to(id)}"${id === now ? ' selected' : ''}>${t(name)}</option>`).join('')}</select></div>
    <div class="stack">${AREAS[now][1](site, base, key)}</div></div>`;
}

/** Order of the menu, below the list of pages. */
export function menuCard(site) {
  if (!site.settings) return '';
  const { menu } = site.settings, free = menu?.filter((i) => !i.button) ?? [];
  if (menu && free.length < 2) return '';
  if (!menu) return card('orderTitle', quiet(t('menuUnsure')) + say(t('sayOrder')));
  const arrow = (n, by, label, name, off) => `<button class="set-arrow" type="button" data-act="move" data-index="${n}" data-by="${by}" aria-label="${esc(t(label, { name }))}"${off ? ' disabled' : ''}>${by < 0 ? '↑' : '↓'}</button>`;
  const fixed = (n, by) => !menu[n + by] || menu[n + by].button;
  return card('orderTitle', `${quiet(t('orderText'))}<ol class="set-order">${menu.map((i, n) => `<li><span>${esc(i.text)}${i.button ? ` <span class="small muted">${t('orderButton')}</span>` : ''}</span>${i.button ? '' : arrow(n, -1, 'moveUp', i.text, fixed(n, -1)) + arrow(n, 1, 'moveDown', i.text, fixed(n, 1))}</li>`).join('')}</ol>`);
}

// ---------------------------------------------------------------- Pictures

const canvasOf = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const write = async (canvas, type, quality) => base64(await new Promise((ok) => { canvas.toBlob(ok, type, quality); }));
/** whole: nothing is cut off, with a margin. Otherwise the picture fills the area, at: which part is seen, 0 to 1. */
function paint(canvas, image, { whole = false, at = 0.5, ground = null, margin = 0 } = {}) {
  const { width: w, height: h } = canvas, g = canvas.getContext('2d'), scale = Math[whole ? 'min' : 'max'](w / image.naturalWidth, h / image.naturalHeight) * (1 - margin), iw = image.naturalWidth * scale, ih = image.naturalHeight * scale;
  g.clearRect(0, 0, w, h);
  if (ground) { g.fillStyle = ground; g.fillRect(0, 0, w, h); }
  g.drawImage(image, (w - iw) * at, (h - ih) * at, iw, ih);
  return canvas;
}

/** Starts what needs a script, after every new drawing of the page. act(action, data) talks to the local server. */
export function startSettings(root, { act, toast, message, site, base, render }) {
  const $ = (s, el = root) => el.querySelector(s), all = (s, el = root) => [...el.querySelectorAll(s)];
  const file = $('[data-file]')?.dataset.file;
  let shared = null; // the new picture for a shared link: { image, at }

  const open = async (picked) => {
    try { return await load(URL.createObjectURL(picked)); } catch (e) {
      if (!/hei[cf]/i.test(`${picked.name} ${picked.type}`)) throw new Error('not a picture');
      return load(`data:image/jpeg;base64,${(await act('readable', { data: await base64(picked) })).data}`);
    }
  };

  /** Saves and says what happened. after(answer) may leave a note that stays. */
  async function save(el, data, after) {
    const button = $('[type=submit]', el), error = $('[data-error]', el), dirty = 'dirty' in el.dataset;
    if (error) error.textContent = '';
    if (button) button.disabled = true;
    delete el.dataset.dirty; // the answer brings the new state, then the page is drawn again
    try {
      const answer = await act('settings', { what: el.dataset.set, ...(file && { page: file }), ...data });
      if (!answer.ok) throw new Error('set failed');
      note = after?.(answer) ?? null;
      if (!note) toast(t('saved'));
      render();
    } catch (e) {
      if (dirty) el.dataset.dirty = '';
      if (button) button.disabled = false;
      const text = e.message === 'set failed' ? t(el.dataset.set === 'notice' ? 'noticeChat' : 'setFailed') : ERRORS[e.message] ? t(ERRORS[e.message]) : message(e);
      if (!error) { toast(text); return; }
      error.textContent = text;
      if (e.message === 'set failed' && el.dataset.set === 'notice') $('.set-note', el).innerHTML = say(t('sayNotice') + el.elements.text.value);
    }
  }

  // ---------------------------------------------------------------- Title and description

  function showWords() {
    for (const el of all('[data-set=seo], [data-set=social]')) {
      const own = el.dataset.set === 'social', seo = $('[data-set=seo]').elements;
      for (const what of ['title', 'description']) $(`[data-show=${what}]`, el).textContent = (own && el.elements[`${what}2`].value.trim()) || seo[what].value.trim();
    }
    for (const [what, [min, max]] of [['title', TITLE], ['description', DESCRIPTION]]) {
      const n = $('[data-set=seo]').elements[what].value.trim().length, el = $(`[data-count=${what}]`), state = !n && what === 'title' ? 'countNone' : n > max ? 'countLong' : n < min ? 'countShort' : 'countOk';
      el.textContent = t(state, { n, min, max });
      el.classList.toggle('is-off', state !== 'countOk');
    }
  }

  // ---------------------------------------------------------------- Picture of a shared link

  function showShared() {
    const el = $('[data-set=social]'), canvas = $('canvas', el), old = $('[data-share], [data-empty]', el);
    canvas.hidden = !shared;
    if (old) old.hidden = !!shared;
    $('[data-crop]', el).hidden = !shared;
    if (!shared) return;
    paint(canvas, shared.image, { at: shared.at, ground: '#ffffff' });
    $('[data-small]', el).hidden = shared.image.naturalWidth >= SHARE[0] / 2 || /\.svg$/i.test(shared.name);
  }
  async function takeShared(source, name) {
    const el = $('[data-set=social]');
    $('[data-error]', el).textContent = '';
    try { shared = { image: await source(), at: 0.5, name }; } catch { $('[data-error]', el).textContent = t('badImage'); return; }
    $('#set-crop').value = 0.5;
    $('#pick').open = false;
    changed(el);
    showShared();
  }

  // ---------------------------------------------------------------- Colours

  let timer, asked = 0;
  function chosen() { return Object.fromEntries(all('[data-code]').map((i) => [i.dataset.code, i.value.trim()])); }
  async function showColors() {
    const colors = chosen(), wrong = Object.keys(colors).filter((k) => !/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.test(colors[k])), el = $('[data-set=colors]'), now = ++asked;
    all('[data-bad]').forEach((b) => { b.innerHTML = wrong.includes(b.dataset.bad) ? `<p class="small set-warn">${t('badColor')}</p>` : ''; });
    $('[type=submit]', el).disabled = true;
    if (wrong.length) return;
    const answer = await act('tryColors', { colors }).catch(() => null);
    if (!answer || now !== asked || !el.isConnected) return;
    const style = $('#look').contentDocument?.documentElement.style;
    for (const k of Object.keys(site.design.tokens).filter((n) => n.startsWith('--color-'))) if (answer.tokens[k]) style?.setProperty(k, answer.tokens[k]); else style?.removeProperty(k);
    for (const [k, near] of Object.entries(answer.bad)) $(`[data-bad=${k}]`).innerHTML = near ? `<p class="small set-warn">${t('colorBad')}</p><button class="btn btn-ghost btn-sm" type="button" data-act="color" data-name="${k}" data-value="${near}"><svg viewBox="0 0 10 10" width="18" height="18" aria-hidden="true"><rect width="10" height="10" rx="2" fill="${near}"/></svg>${t('takeColor', { color: near })}</button>` : `<p class="small set-warn">${t('colorNone')}</p>`;
    const same = !Object.keys(answer.tokens).length;
    if (same) delete el.dataset.dirty;
    $('[type=submit]', el).disabled = same || Object.keys(answer.bad).length > 0;
  }
  const setColor = (id, value) => { const code = long(value.startsWith('#') ? value : `#${value}`); $(`[data-code=${id}]`).value = value; if (/^#[0-9a-f]{6}$/.test(code)) $(`[data-color=${id}]`).value = code; };

  // ---------------------------------------------------------------- Own code

  const codeOf = (place) => (place ? site.settings.pages[place].head : site.settings.head);
  let codePlace = '';
  /** Another place was chosen. What is new in the field goes along, the code that is saved there stays above it. */
  function showCode(el, place) {
    const old = codeOf(codePlace), typed = el.elements.code.value.trim(), fresh = typed.startsWith(old) ? typed.slice(old.length).trim() : typed;
    el.elements.code.value = [codeOf(place), 'dirty' in el.dataset && fresh].filter(Boolean).join('\n');
    el.elements.place.value = place;
    codePlace = place;
  }

  // ---------------------------------------------------------------- What happens when

  function changed(el) {
    el.dataset.dirty = '';
    const button = $('[type=submit]', el);
    if (button) button.disabled = false;
  }

  const SAVE = {
    seo: (e) => [{ title: e.title.value, description: e.description.value }],
    social: async (e) => [{ title: e.title2.value, description: e.description2.value, ...(shared && { file: { data: await write(paint(canvasOf(...SHARE), shared.image, { at: shared.at, ground: '#ffffff' }), 'image/jpeg', 0.86) } }) }],
    menu: (e) => [{ name: e.name.value, show: e.show.checked }, () => (e.show.checked ? { form: 'menu', html: `<p class="small">${t('menuLook')}</p>` } : null)],
    address: (e) => [{ address: e.address.value }, (answer) => { if (answer.file !== file) location.hash = location.hash.replace(/[^/]*$/, answer.file); }],
    business: (e) => [Object.fromEntries(Object.keys(DATA).filter((k) => e[k]).map((k) => [k, e[k].value])), ({ places, left }) => places && { form: 'business', html: `<p class="small"><b>${t('dataDone', { n: places })}</b></p>${left ? `<p class="small">${t('dataLeft', { n: left })}</p>${say(t('sayLeft'))}` : ''}` }],
    colors: () => [{ colors: chosen() }],
    notice: (e) => [{ on: e.on.checked, text: e.text.value, page: e.page.value, word: e.word.value || t('more') }],
    head: (e) => [{ code: e.code.value, ...(e.place?.value && { page: e.place.value }) }],
    redirects: (e) => [{ from: e.from.value, to: e.to.value }],
  };
  for (const el of all('form[data-set]')) {
    el.addEventListener('submit', async (e) => { e.preventDefault(); if (!SAVE[el.dataset.set]) return; const [data, after] = await SAVE[el.dataset.set](el.elements); save(el, data, after); });
    el.addEventListener('input', (e) => {
      const what = el.dataset.set, input = e.target;
      if (input.type === 'file' || input.id === 'set-crop') return;
      if (what === 'hidden') { save(el, { on: input.checked }); return; }
      if (what === 'colors') {
        if (input.dataset.color) $(`[data-code=${input.dataset.color}]`).value = input.value; else setColor(input.dataset.code, input.value);
        el.dataset.dirty = '';
        clearTimeout(timer);
        timer = setTimeout(showColors, 120);
        return;
      }
      if (input.id === 'set-place') { showCode(el, input.value); return; }
      changed(el);
      if (what === 'seo' || what === 'social') showWords();
      if (what === 'business' && $('[data-moved]')) $('[data-moved]').hidden = el.elements.town.value.trim() === site.settings.business.town.value;
      if (what === 'notice' && input.name === 'text' && !site.settings.notice.on) el.elements.on.checked = input.value.trim() !== ''; // who writes a notice wants to see it
    });
  }
  if ($('[data-set=seo]')) showWords();
  $('#set-crop')?.addEventListener('input', (e) => { shared.at = +e.target.value; showShared(); });
  $('#set-share-file')?.addEventListener('change', (e) => { const [picked] = e.target.files; if (picked) takeShared(() => open(picked), picked.name); });

  /** Icon and logo are saved as soon as a file is chosen. A drawing stays a drawing. */
  const onFile = (id, make) => $(id)?.addEventListener('change', async (e) => {
    const [picked] = e.target.files, el = e.target.closest('form'), svg = picked && (picked.type === 'image/svg+xml' || /\.svg$/i.test(picked.name));
    if (!picked) return;
    el.dataset.dirty = ''; // no redraw while the file is read, and an error stays to be seen
    $('[data-error]', el).textContent = '';
    let image;
    try { image = await open(picked); } catch { $('[data-error]', el).textContent = t('badImage'); return; }
    const [data, after] = await make(image, svg ? { svg: true, data: await base64(picked) } : null);
    save(el, data, after);
    e.target.value = '';
  });
  onFile('#set-icon', async (image, svg) => [{ file: svg ?? { data: await write(paint(canvasOf(256, 256), image, { whole: true }), 'image/png') }, touch: await write(paint(canvasOf(180, 180), image, { whole: true, ground: '#ffffff', margin: 0.12 }), 'image/png') }]);
  onFile('#set-logo', async (image, svg) => {
    const { naturalWidth: width, naturalHeight: height } = image, old = site.settings.logo, scale = Math.min(1, 1000 / Math.max(width, height)), change = old.width && old.height ? (width / height) / (old.width / old.height) : 1;
    return [{ file: { ...(svg ?? { data: await write(paint(canvasOf(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))), image), 'image/webp', 0.92) }), width, height } }, () => (change > 1.5 || change < 0.67 ? { form: 'logo', html: `<p class="small">${t('logoShape')}</p>${say(t('sayLogoShape'))}` } : null)];
  });

  const CLICK = {
    picture: (b) => takeShared(() => load(`${base}/site/images/${encodeURIComponent(b.dataset.name)}`), b.dataset.name),
    oldPicture: () => { shared = null; showShared(); },
    color: (b) => { setColor(b.dataset.name, b.dataset.value); showColors(); },
    showCode: (b) => { const el = $('[data-set=head]'); showCode(el, b.dataset.name); el.elements.code.focus(); },
    removeCode: (b) => save($('[data-set=head]'), { code: '', ...(b.dataset.name && { page: b.dataset.name }) }),
    removeRedirect: (b) => save($('[data-set=redirects]'), { remove: b.dataset.name }),
    move: async (b) => {
      const index = +b.dataset.index, by = +b.dataset.by;
      all('[data-act=move]').forEach((x) => { x.disabled = true; });
      try { const { ok } = await act('settings', { what: 'order', index: by < 0 ? index - 1 : index }); toast(t(ok ? 'saved' : 'setFailed')); } catch (e) { toast(message(e)); }
      render();
      const place = `[data-act=move][data-index="${index + by}"]`; // the same entry again, for people who use the keyboard
      (document.querySelector(`${place}[data-by="${by}"]:not([disabled])`) ?? document.querySelector(`${place}:not([disabled])`))?.focus();
    },
  };
  $('#set-area')?.addEventListener('change', (e) => { const { value } = e.target; e.target.value = [...e.target.options].find((o) => o.defaultSelected).value; location.hash = value; }); // the address decides, unsaved input may hold it back
  all('[data-act]').forEach((b) => b.addEventListener('click', () => CLICK[b.dataset.act](b)));
  $('[data-set=colors]')?.addEventListener('click', (e) => { const b = e.target.closest('[data-act=color]'); if (b) CLICK.color(b); });
  // The preview can be scrolled, but it never goes to another page
  $('#look')?.addEventListener('load', (e) => { e.target.contentDocument.addEventListener('click', (c) => c.preventDefault(), true); if ('dirty' in $('[data-set=colors]').dataset) showColors(); });
  if (all('[data-code]').some((i) => i.value !== i.defaultValue)) { $('[data-set=colors]').dataset.dirty = ''; showColors(); } // drawn again while the user was choosing
}
