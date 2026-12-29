// The page "Versions": the current website, earlier states of it, and two of them next to each other.
import { esc, link, say } from './html.js';
import { day, t } from './strings.js';

const $ = (s) => document.querySelector(s);
const ui = { page: 'index.html', device: innerWidth < 600 ? 'phone' : 'computer', shown: 'now', ratio: 0 };
const quiet = (action, text, n) => `<button class="link-btn small" type="button" data-do="${action}" data-n="${n}">${t(text)}</button>`;

export function versionsView(s, base, { thumb, log }) {
  const { list, base: from, same, left } = s.versions;
  if (!s.steps.chosen) return '';
  const cards = list.map((v) => `<article class="card site version">${thumb(`${base}/version/${v.number}/index.html`, `#/${s.key}/versions/${v.number}`, `${t('version', { n: v.number })}, ${t('compare')}`)}
      <div class="title-row"><h2>${t('version', { n: v.number })}</h2>${v.live ? `<span class="badge badge-ok">${t('versionLive')}</span>` : ''}</div><p>${esc(v.name)}<span class="muted small">${day(v.at)}</span></p>
      <div class="row"><button class="btn btn-ghost btn-sm" type="button" data-do="versionUse" data-n="${v.number}">${t('goOn')}</button><a class="btn btn-ghost btn-sm" href="#/${s.key}/versions/${v.number}">${t('compare')}</a></div>
      <div class="quiet">${link(`${base}/version/${v.number}/index.html`, t('look'), 'link-btn small')}${quiet('versionName', 'rename', v.number)}${quiet('versionDelete', 'remove', v.number)}</div></article>`).join('');
  const changed = s.history.filter((e) => left.some((l) => l.id === e.id));
  return `<p class="muted versions-text">${t('versionsText')}</p>
    ${changed.length ? `<section class="card panel"><h2>${t('leftTitle')}</h2><p class="small muted">${t('leftText')}</p><div class="log">${log(changed, false)}</div>${say(t('sayLeft', { list: words(left) }))}</section>` : ''}
    <div class="sites"><article class="card site is-current">${thumb(`${base}/site/index.html`, `#/${s.key}/edit`, t('current'))}
      <div class="title-row"><h2>${t('current')}</h2></div><p>${t('currentText')} ${same ? t('currentSame', { n: same }) : from ? t('currentBase', { n: from }) : ''}</p>
      <div class="row"><button class="btn btn-primary" type="button" data-do="versionSave">${t('versionSave')}</button></div>
      <div class="quiet">${link(`${base}/site/index.html`, t('look'), 'link-btn small')}<a class="link-btn small" href="#/${s.key}/edit">${t('editSite')}</a></div></article>${cards}</div>`;
}

/** What the assistant needs to make the changes again. */
function words(left) {
  const cut = (x) => { const s = String(x ?? ''); return s.length > 90 ? `${s.slice(0, 89)}…` : s; };
  const list = left.slice(0, 5).map(({ kind, old, label, note }) => (kind === 'text' || kind === 'font' ? t('isNow', { old: cut(old), now: cut(label) }) : `${t(kind === 'image' ? 'popImage' : 'tabSite')}: ${cut(label || note)}`));
  return [...list, left.length > 5 && t('andMore', { n: left.length - 5 })].filter(Boolean).join('; ');
}

/** On the page of the website. */
export function savedLine({ key, versions: { list } }) {
  return list.length ? `<a class="small" href="#/${key}/versions">${list.length === 1 ? t('savedOne') : t('savedMany', { n: list.length })}</a>` : '';
}

// ---------------------------------------------------------------- Two next to each other

let open = null; // { site, base, version, stamp }
const places = () => ({ now: `${open.base}/site`, then: `${open.base}/version/${open.version.number}` });
const has = (side, file) => (side === 'now' ? open.site.pages.some((p) => p.built && p.file === file) : open.version.pages.some((p) => p.file === file));

export function compareView(site, base, version) {
  open = { site, base, version, stamp: site.version };
  const files = [...new Set([...site.pages.filter((p) => p.built).map((p) => p.file), ...version.pages.map((p) => p.file)])], title = (f) => [...site.pages, ...version.pages].find((p) => p.file === f)?.title || f;
  if (!files.includes(ui.page)) ui.page = 'index.html';
  const seg = (what, label, options) => `<div class="seg cmp-${what}" role="group" aria-label="${t(label)}">${options.map(([value, text]) => `<button type="button" data-do="compareSet" data-what="${what}" data-value="${value}" class="${ui[what] === value ? 'on' : ''}" aria-pressed="${ui[what] === value}">${text}</button>`).join('')}</div>`;
  const side = (id, name, about) => `<section class="cmp-side${ui.shown === id ? ' is-shown' : ''}" data-side="${id}"><header><strong>${name}</strong><span class="muted small">${about}</span></header><div class="cmp-stage"><iframe title="${name}"></iframe><p class="cmp-none" hidden>${t('versionNoPage')}</p></div></section>`;
  const name = t('version', { n: version.number });
  return `<div class="view-editor cmp"><div class="ed-bar"><a class="link-btn" href="#/${site.key}/versions">← ${t('tabVersions')}</a>
      <label class="cmp-page"><span class="sr-only">${t('pageLabel')}</span><select id="comparePage">${files.map((f) => `<option value="${esc(f)}"${f === ui.page ? ' selected' : ''}>${esc(title(f))}</option>`).join('')}</select></label><span class="ed-spacer"></span>
      ${seg('shown', 'shownLabel', [['now', t('currentBadge')], ['then', name]])}${seg('device', 'sizeLabel', [['computer', t('computer')], ['phone', t('phone')]])}
      <button class="btn btn-ghost btn-sm" type="button" data-do="versionUse" data-n="${version.number}">${t('goOn')}</button></div>
    <div class="cmp-main">${side('now', t('current'), '')}${side('then', name, `${esc(version.name)}, ${day(version.at)}`)}</div></div>`;
}

const frame = (side) => $(`[data-side="${side}"] iframe`);
const other = (side) => (side === 'now' ? 'then' : 'now');
const room = (win) => win.document.documentElement.scrollHeight - win.innerHeight;
const expected = {}; // where a page was sent: its own scroll event must not send the other one back
function follow(side) {
  const win = frame(side)?.contentWindow;
  if (!win?.document.documentElement) return;
  expected[side] = Math.max(0, room(win)) * ui.ratio;
  win.scrollTo({ top: expected[side], behavior: 'instant' });
}

function show(side) {
  const there = has(side, ui.page), f = frame(side);
  f.hidden = !there;
  f.nextElementSibling.hidden = there;
  if (there) f.src = `${places()[side]}/${ui.page}?${Math.round(open.stamp)}`;
}

export function startCompare() {
  for (const side of ['now', 'then']) {
    frame(side).addEventListener('load', () => {
      const win = frame(side).contentWindow;
      let file;
      try { file = win.location.pathname.split('/').pop() || 'index.html'; } catch { return; } // a link led to another website
      if (win.location.protocol === 'about:') return;
      if (file !== ui.page && has(side, file)) { // a click on a link: the other one goes there too
        Object.assign(ui, { page: file, ratio: 0 });
        $('#comparePage').value = file;
        show(other(side));
      }
      follow(side);
      win.addEventListener('scroll', () => {
        if (Math.abs(win.scrollY - (expected[side] ?? -9)) < 2 || room(win) <= 0) return;
        delete expected[side];
        ui.ratio = win.scrollY / room(win);
        follow(other(side));
      }, { passive: true });
    });
    show(side);
  }
  fitCompare();
}

/** The website goes on while the user compares: only the page that has changed is loaded again. */
export function followCompare(site, version) {
  const changed = site.version !== open.stamp;
  Object.assign(open, { site, version, stamp: site.version });
  if (changed) show('now');
}

export function fitCompare() {
  const main = $('.cmp-main');
  if (!main) return;
  main.style.height = `${Math.max(420, innerHeight - main.getBoundingClientRect().top - scrollY)}px`;
  for (const stage of main.querySelectorAll('.cmp-stage')) {
    const w = ui.device === 'phone' ? 390 : 1280, scale = Math.min(1, stage.clientWidth / w);
    Object.assign(stage.firstElementChild.style, { width: `${w}px`, height: `${stage.clientHeight / scale}px`, transform: `translateX(-50%) scale(${scale})` });
  }
  for (const side of ['now', 'then']) follow(side); // another width, another height
}

document.addEventListener('change', (e) => {
  if (e.target.id !== 'comparePage') return;
  Object.assign(ui, { page: e.target.value, ratio: 0 });
  for (const side of ['now', 'then']) show(side);
});

// ---------------------------------------------------------------- Dialogs and clicks

export function versionDialogs({ site, button }) {
  const one = (n) => site().versions.list.find((v) => v.number === n), field = (label, value = '') => `<label class="version-name">${t(label)}<input type="text" id="versionName" maxlength="80" autocomplete="off" value="${esc(value)}"></label>`;
  const online = () => (site().hosting?.site ? ` ${t('versionUseOnline')}` : '');
  return {
    versionSave: () => [t('versionSaveTitle'), `<p>${t('versionSaveText')}</p>${field('versionNameFree')}`, button('versionSaveNow', 'versionSave', true) + button('close', 'cancel')],
    versionUse: ({ n }) => { const { same, next } = site().versions; return [t('versionUseTitle', { n }), `<p>${same ? t('versionUseSame', { n: same }) : t('versionUseText', { n: next })}${online()}</p>`, button('versionUseNow', 'goOn', true) + button('close', 'cancel')]; },
    versionName: ({ n }) => [t('versionNameTitle', { n }), field('versionName', one(n)?.name), button('versionNameNow', 'save', true) + button('close', 'cancel')],
    versionDelete: ({ n }) => [t('versionDeleteTitle', { n }), `<p><b>${esc(one(n)?.name)}</b></p>${one(n)?.live ? `<p>${t('versionDeleteLive')}</p>` : ''}<p>${t('versionDeleteText')}</p>`, button('versionDeleteNow', 'remove', true) + button('close', 'cancel')],
  };
}

export function versionActions({ act, toast, dialog, site, dlg }) {
  const ask = (name) => (b) => { dialog({ name, n: +b.dataset.n }); if (['versionSave', 'versionName'].includes(name)) $('#versionName').select(); };
  const done = async (work, text) => { const n = dlg()?.n, answer = await work(n); dialog(null); toast(text(answer, n)); };
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'versionName') { e.preventDefault(); $('#dialog .btn-primary').click(); } });
  return {
    versionSave: ask('versionSave'), versionName: ask('versionName'), versionDelete: ask('versionDelete'),
    versionUse: (b) => { const n = +b.dataset.n; if (site().versions.same === n) toast(t('versionIsNow')); else ask('versionUse')(b); },
    versionSaveNow: () => done(() => act('versionSave', { name: $('#versionName').value }), ({ number, known }) => t(known ? 'versionKnown' : 'versionSaved', { n: number })),
    versionUseNow: () => done(async (n) => { await act('versionUse', { number: n }); location.hash = `#/${site().key}/versions`; }, (_, n) => t('versionUsed', { n })),
    versionNameNow: () => done((n) => act('versionName', { number: n, name: $('#versionName').value }), () => t('versionNamed')),
    versionDeleteNow: () => done((n) => act('versionDelete', { number: n }), (_, n) => t('versionDeleted', { n })),
    compareSet: ({ dataset: { what, value } }) => {
      ui[what] = value;
      for (const b of document.querySelectorAll(`[data-what="${what}"]`)) { b.classList.toggle('on', b.dataset.value === value); b.setAttribute('aria-pressed', b.dataset.value === value); }
      for (const s of document.querySelectorAll('[data-side]')) s.classList.toggle('is-shown', s.dataset.side === ui.shown);
      fitCompare();
    },
  };
}
