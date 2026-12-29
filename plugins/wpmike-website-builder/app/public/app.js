// The dashboard. It shows what is in the project folders and offers only what the local server does by itself, without AI.
// Address: #/ (all websites), #/account, #/<website>, #/<website>/<section>
import { boxHint, boxLayer, createBoxes } from './boxes.js';
import { createEditor } from './editor.js';
import { fontActions, fontCard, loadFonts } from './fonts.js';
import { bind, esc, link, md, ownWindow, say } from './html.js';
import { colorCard, menuCard, setNote, settingText, settingsView, startSettings } from './settings.js';
import { goingOnline, serviceMessage } from './online.js';
import { passwords } from './password.js';
import { day, setLanguage, t, when } from './strings.js';
import { compareView, followCompare, fitCompare, savedLine, startCompare, versionActions, versionDialogs, versionsView } from './versions.js';

const $ = (s, root = document) => root.querySelector(s);
const icon = (path) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
const OK = icon('<path d="M5 13l4 4L19 7"/>'), OPEN = icon('<path d="M12 6v8M12 18v.01"/>');
const ICONS = { text: icon('<path d="M4 20h4L19 9l-4-4L4 16z"/>'), image: icon('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 17l-5-5-9 8"/>'), work: icon('<path d="M4 5h16v11H9l-5 4z"/>'),
  font: icon('<path d="M4 20l7-16h2l7 16M7 14h10"/>'), choose: OK, version: icon('<path d="M4 9V4M4 9h5M4.5 9a8 8 0 1 1-.5 5"/>'), share: icon('<path d="M12 15V4M8 8l4-4 4 4M5 14v6h14v-6"/>'), publish: icon('<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c3 3 3 14 0 17c-3-3-3-14 0-17"/>'), material: icon('<path d="M4 6h6l2 2h8v11H4z"/>'), protect: icon('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'), settings: icon('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.5"/><circle cx="8" cy="17" r="2.5"/>') };
const KIND = { text: 'kindText', image: 'kindImage', font: 'kindFont', fontadd: 'kindFontAdd', work: 'kindWork', choose: 'kindChoose', version: 'kindVersion', share: 'kindShare', publish: 'kindPublish', material: 'kindMaterial', protect: 'passTitle' };
const SECTIONS = { '': 'tabSite', pages: 'tabPages', design: 'tabDesign', settings: 'tabSettings', drafts: 'tabDrafts', material: 'tabMaterial', versions: 'tabVersions' };

let state = null, shown = '', key = '', section = '', editor = null, boxes = null, here = location.hash;
const ui = { page: 'index.html', mode: 'edit', device: innerWidth < 600 ? 'phone' : 'computer', mix: {}, side: localStorage.getItem('side') !== 'closed' };
const site = () => state.project;
const base = () => `/w/${key}`;
const hosting = (w = site()) => w?.hosting?.site ?? null;
const changes = (n) => (n === 1 ? t('changesOne') : t('changesMany', { n }));

// ---------------------------------------------------------------- Server

async function api(path, options) {
  const asked = key;
  const res = await fetch(path, options).catch(() => { throw new Error('gone'); });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
  if (asked === key && (data.state ?? data.websites)) take(data.state ?? data); // else the user has gone to another website meanwhile
  return data;
}
const send = (path, data = {}) => api(`/api/${path}?w=${encodeURIComponent(key)}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
const act = (action, data) => send(`w/${key}/${action}`, data);

let toastTimer;
function toast(text) {
  $('#toast').textContent = text;
  $('#toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('#toast').hidden = true; }, 5000);
}
const message = (e) => ({ offline: t('offline'), gone: t('stopped'), 'plan needed': t('planTitle'), 'in review': t('reviewTitle'), 'gemini key': t('geminiKey'), 'gemini busy': t('geminiBusy'), 'gemini limit': t('geminiBusy'), 'gemini offline': t('geminiOffline'), 'gemini model': t('geminiModel') }[e.message ?? e] ?? serviceMessage(e.message ?? e));

// ---------------------------------------------------------------- State and address

function take(next) {
  state = next;
  $('#stopped').hidden = true;
  const now = JSON.stringify({ ...next, project: next.project && { ...next.project, job: null } });
  if (now !== shown) { shown = now; update(); }
  followDialog();
}

function readAddress() {
  const [, a = '', b = ''] = location.hash.split('/');
  key = a === 'account' ? '' : a;
  if (b === 'business') history.replaceState(null, '', `#/${a}/settings/about`); // until 1.3 these were own pages
  section = a === 'account' ? 'account' : b === 'history' ? 'versions' : b === 'business' ? 'settings' : b;
}

async function navigate() {
  if ($('#app [data-dirty]') && location.hash !== here) { // what the user typed is not lost without a word
    const to = location.hash;
    history.replaceState(null, '', here);
    dialog({ name: 'unsaved', to });
    return;
  }
  here = location.hash;
  readAddress();
  if (dlg && dlg.name !== 'job') dialog(null); // a link in it leads to another page
  shown = '';
  editor = null;
  setNote(null);
  document.querySelectorAll('[data-dirty]').forEach((f) => delete f.dataset.dirty);
  await load();
  scrollTo(0, 0);
  if (key && state?.project?.hosting) act('refresh').catch(() => {});
  if (!key && state?.account) send('account/websites').catch(() => {});
}
const load = () => api(`/api/state?w=${encodeURIComponent(key)}`).catch((e) => { if (e.message === 'gone') { $('#stopped').textContent = t('stopped'); $('#stopped').hidden = false; } });

function update() {
  setLanguage(site()?.language ?? state.websites[0]?.language ?? (navigator.language.startsWith('de') ? 'de' : 'en'));
  document.title = `${site()?.name || t('appName')} (${t('local')})`; // the account online looks much alike
  $('#local').textContent = t('local');
  $('.local').title = t('localText');
  $('#appName').textContent = t('appName');
  const account = $('#account');
  account.classList.toggle('is-on', !!state.account);
  account.innerHTML = `<i aria-hidden="true"></i><span>${state.account ? t('connected') : t('connect')}</span>`;
  if (editor && section === 'edit') { updateEditor(); return; }
  if (section === 'settings' && $('#app [data-dirty]')) return; // the user is typing, nothing is taken away
  if (comparing() && $('.cmp')) { followCompare(site(), comparing()); return; }
  if (key && !site()) { location.hash = '#/'; return; }
  const open = [...document.querySelectorAll('#app details[open]')].map((d) => d.id), at = scrollY, active = document.activeElement?.id;
  const typed = [...document.querySelectorAll('#app input[id]:not([type=file])')].filter((f) => f.value !== f.defaultValue || f.checked !== f.defaultChecked).map((f) => [f.id, f.value, f.checked]);
  $('#app').innerHTML = section === 'account' ? accountView() : !key ? overview() : section === 'edit' ? editorView() : comparing() ? compareView(site(), base(), comparing()) : `<div class="page">${head()}${VIEWS[section]?.() ?? VIEWS['']()}</div>`;
  for (const [id, value, checked] of typed) { const f = document.getElementById(id); if (f) Object.assign(f, { value, checked }); } // something new arrived while the user was typing
  open.forEach((id) => { if (id) document.getElementById(id)?.setAttribute('open', ''); });
  after();
  if (active) document.getElementById(active)?.focus({ preventScroll: true });
  scrollTo(0, at);
}

/** The version whose comparison is open. */
const comparing = () => section === 'versions' && site()?.versions.list.find((v) => v.number === +location.hash.split('/')[3]);

/** What HTML alone cannot do: scaled previews, colours and lettering of the design. */
function after() {
  bind($('#app'), site()?.version ?? 0);
  fit();
  const tab = $('.tabs .on'); // on a phone not all of them fit
  if (tab) tab.parentElement.scrollLeft = tab.offsetLeft - (tab.parentElement.clientWidth - tab.offsetWidth) / 2;
  if (section === 'edit') startEditor();
  if (comparing()) startCompare();
  if (section === 'material') startDrop();
  if (section === 'design' && site()) loadFonts(`${base()}/site/fonts.css?${Math.round(site().version)}`);
  if (['settings', 'pages', 'design'].includes(section)) startSettings($('#app'), { act, toast, message, site: site(), base: base(), render: () => { shown = ''; update(); } });
}
function fit() {
  for (const box of document.querySelectorAll('.thumb')) $('iframe', box)?.style.setProperty('transform', `scale(${box.clientWidth / 1280})`);
  fitEditor();
  fitCompare();
}

// ---------------------------------------------------------------- All websites

const thumb = (src, href, label) => `<a class="thumb" href="${esc(href)}" aria-label="${esc(label)}"><iframe data-src="${esc(src)}" title="${esc(label)}" tabindex="-1" scrolling="no" loading="lazy"></iframe></a>`;

function badge(w) {
  const h = hosting(w), one = (text, kind = '') => `<span class="badge ${kind}">${t(text)}</span>`;
  if (!w.built && !w.pages?.some((p) => p.built)) return one('badgeStarted');
  if (!h || w.hosting.missing) return one('badgeLocal');
  if (h.draft?.review || h.live?.review) return one('badgeReview', 'badge-warn');
  if (h.paid) return h.protected ? one('badgeLivePass', 'badge-warn') : one('badgeLive', 'badge-ok');
  return h.status === 'paused' ? one('badgeOver', 'badge-warn') : one(h.protected ? 'badgeDraftPass' : 'badgeDraft', 'badge-warn');
}
const bare = (url) => String(url ?? '').replace(/^https?:\/\//, '').replace(/[?#].*$/, '').replace(/\/$/, '');

function overview() {
  const cards = state.websites.map((w) => {
    if (w.broken) return `<article class="card site"><h2>${esc(w.name)}</h2><p class="muted small">${esc(t('broken', { error: w.broken }))}</p></article>`;
    const h = hosting(w), n = (h?.paid ? w.waiting.live : w.waiting.shared)?.length ?? 0, name = w.name || t('unnamed');
    return `<article class="card site">${w.built ? thumb(`/w/${w.key}/site/index.html`, `#/${w.key}`, name) : ''}<div>${badge(w)}</div><h2>${esc(name)}</h2>
      <p class="muted small">${h?.live ? esc(bare(h.live.url)) : esc(w.folder)}</p>${n ? `<p class="mine-todo small">${t(h.paid ? 'notLive' : 'notShared', { changes: changes(n) })}</p>` : ''}
      <div class="row"><a class="btn btn-primary" href="#/${w.key}">${t('manage')}</a>${w.built ? `<a class="btn btn-ghost" href="#/${w.key}/edit">${t('edit')}</a>` : ''}</div></article>`;
  });
  const others = state.account?.websites ?? [];
  return `<div class="page"><div class="page-head"><div><h1>${t('appName')}</h1><p class="muted">${t('overviewIntro')}</p></div></div>
    <div class="sites">${cards.join('')}<article class="card new-site"><h2>${t('newSite')}</h2><p class="muted">${t('newSiteText')}</p>${say(t('newSiteSay'))}</article></div>
    ${others.length ? `<section class="others"><h2>${t('onlyAccount')}</h2><div class="card rows">${others.map((w) => `<div><span class="txt"><b>${esc(w.name)}</b><span class="muted small">${esc(bare(w.url))}</span></span></div>`).join('')}</div>
      <p class="links others-link">${link(`${state.service}/`, t('openAccount'), 'btn btn-ghost btn-sm')}</p></section>` : ''}</div>`;
}

// ---------------------------------------------------------------- One website

function head() {
  const tabs = Object.entries(SECTIONS).map(([id, text]) => `<a href="#/${key}${id ? `/${id}` : ''}"${id === section ? ' class="on" aria-current="page"' : ''}>${t(text)}</a>`).join('');
  return `<p class="back-row"><a class="link-btn" href="#/">← ${t('appName')}</a></p><h1 class="site-name">${esc(site().name || t('unnamed'))}</h1><nav class="tabs">${tabs}</nav>`;
}

/** What is online, and the one or two buttons that make sense now. */
function status() {
  const h = hosting(), s = site(), n = s.waiting;
  const box = (title, text, buttons = '', more = '') => `<div class="card status-bar"><div class="status-text">${badge(s)}<p class="status-title">${title}</p><p class="muted small">${text}</p></div>${buttons ? `<div class="status-actions">${buttons}</div>` : ''}${more}</div>`;
  const button = (action, text, main) => `<button class="btn ${main ? 'btn-primary' : 'btn-ghost'}" type="button" data-do="${action}">${t(text)}</button>`;
  if (!s.steps.chosen) return box(t('startedTitle'), t('startedText'));
  if (!h || s.hosting.missing) return `<div class="card status-bar"><div class="status-text">${badge(s)}<p class="status-title">${t(h ? 'missingTitle' : 'localTitle')}</p>${h ? `<p class="muted small">${t('missingText')}</p>` : ''}${online.ways()}</div>${pass.part()}</div>`;
  if (h.live?.review && !h.paid) return box(t('reviewTitle'), t('reviewText'));
  if (!h.paid) return h.status === 'paused' ? box(t('overTitle'), t('overText'), button('live', 'choosePlan', true))
    : box(t('draftTitle'), t('draftText', { date: h.previewEnds ? day(h.previewEnds) : '' }), button('copyDraft', 'copyLink', false) + button('live', 'goLive', true), pass.part());
  return box(h.draft?.review ? t('reviewTitle') : t('liveTitle'), h.draft?.review ? t('reviewTextPaid') : `${n.live?.length ? t('liveOld') : t('liveSame')} ${online.lookText()}`, pass.open(t('openSite'), 'btn btn-ghost') + (online.lookText() ? button('lookAgain', 'lookAgain') : ''), pass.part()) + online.lookSay();
}

function banner() {
  const h = hosting(), s = site();
  if (!h || s.hosting.missing || h.status === 'paused') return '';
  const n = (h.paid ? s.waiting.live : s.waiting.shared)?.length ?? 0;
  if (!n || (h.draft?.review && !s.waiting.shared?.length)) return '';
  const fresh = h.draft && !s.waiting.shared?.length; // the uploaded draft has everything
  return `<div class="draft-banner"><div class="draft-text"><strong>${t(h.paid ? 'notLive' : 'notShared', { changes: changes(n) })}</strong><span class="muted small">${t(h.paid ? 'notLiveText' : 'notSharedText')}</span></div>
    <div class="draft-actions">${h.paid ? `<button class="btn btn-primary" type="button" data-do="live">${t('goLive')}</button><button class="btn btn-ghost" type="button" data-do="${fresh ? 'copyDraft' : 'share'}">${t(fresh ? 'copyLink' : 'share')}</button>` : `<button class="btn btn-primary" type="button" data-do="share">${t('shareAgain')}</button>`}</div></div>`;
}

function progress() {
  const s = site(), h = hosting(), done = { material: s.steps.material || s.steps.talk, talk: s.steps.talk, examples: s.steps.examples, chosen: s.steps.chosen, pages: s.pages.length > 1 && s.pages.every((p) => p.built), shared: !!h, live: !!h?.paid };
  const names = { material: 'stepMaterial', talk: 'stepTalk', examples: 'stepExamples', chosen: 'stepChosen', pages: 'stepPages', shared: 'stepShared', live: 'stepLive' };
  const now = Object.keys(done).find((k) => !done[k]);
  if (!now) return '';
  const words = { material: 'sayMaterial', talk: 'sayGoOn', examples: 'sayExamples', chosen: 'sayChoose', pages: 'sayPages' }[now];
  return `<section class="card panel"><h2>${t('stepsTitle')}</h2><ul class="checks">${Object.entries(done).map(([k, ok]) => `<li class="${ok ? 'ok' : k === now ? 'now' : 'todo'}">${ok ? OK : '<i aria-hidden="true"></i>'}<span>${t(names[k])}</span></li>`).join('')}</ul>${words ? `<p class="small muted next-text">${t('nextInChat')}</p>${say(t(words))}` : ''}</section>`;
}

const VIEWS = {
  '': () => {
    const s = site(), h = hosting();
    const side = `<div class="site-side">${status()}${online.todo()}${progress()}${s.steps.chosen ? `<section class="card panel"><h2>${t('bigTitle')}</h2><p class="small muted">${t('bigText')}</p>${say(t('sayBig'))}${s.drafts.length > 1 ? `<a class="small" href="#/${key}/drafts">${t('otherDesign')}</a>` : ''}</section>` : ''}
      <section class="card panel"><h2>${t('linkTitle')}</h2><dl class="facts"><dt>${t('folder')}</dt><dd>${esc(s.folder)}</dd>${h?.live ? `<dt>${t('address')}</dt><dd>${esc(bare(h.live.url))}</dd>` : ''}${h?.form?.found ? `<dt>${t('contactForm')}</dt><dd>${h.form.recipient ? t(h.form.active ? 'formTo' : 'formLater', { mail: esc(h.form.recipient) }) : t('formOff')}</dd>` : ''}${s.history.find((e) => e.kind === 'share') ? `<dt>${t('lastUpload')}</dt><dd>${when(s.history.find((e) => e.kind === 'share').at)}</dd>` : ''}</dl>
        ${h ? `<p class="small muted">${t('accountText')}</p>` : ''}<div class="links"><button class="btn btn-ghost btn-sm" type="button" data-do="folder">${t('openFolder')}</button>${h ? `<button class="btn btn-ghost btn-sm" type="button" data-do="accountPage">${t('openAccount')}</button>` : ''}</div></section>
      ${s.steps.chosen ? `<details class="card acc" id="zip"><summary><h3>${t('zipTitle')}</h3></summary><p class="small muted">${t('zipText')}</p><button class="btn btn-ghost" type="button" data-do="zip">${t('zip')}</button></details>` : ''}</div>`;
    if (!s.steps.chosen) return side;
    return `<div class="site-top"><div class="card site-card">${thumb(`${base()}/site/index.html`, `#/${key}/edit`, t('viewLarge'))}
      <div class="site-body"><div class="site-addr"><p class="site-url">${h?.live ? pass.open(bare(h.live.url)) : t('noAddress')}</p></div>${banner()}
      <div class="change-btns"><a class="btn ${banner() || !h ? 'btn-ghost' : 'btn-primary'}" href="#/${key}/edit">${t('editSite')}</a>${link(ownWindow(base(), 'index.html'), t('newWindow'), 'btn btn-ghost')}</div>${savedLine(s)}</div></div>${side}</div>`;
  },

  settings: () => settingsView(site(), base(), key, location.hash.split('/')[3]),

  pages: () => {
    const { pages } = site();
    if (!pages.length) return empty('pagesEmpty', 'sayGoOn');
    return `<div class="stack"><div class="pages">${pages.map((p) => `<article class="card page-card${p.built ? '' : ' is-planned'}">${p.built ? thumb(`${base()}/site/${p.file}`, `#/${key}/edit/${p.file}`, p.title) : ''}
      <div class="head"><h2>${esc(p.title)}</h2><span class="badge ${p.built ? 'badge-ok' : ''}">${t(p.built ? 'built' : 'planned')}</span></div>${p.purpose ? `<p class="muted small">${esc(p.purpose)}</p>` : ''}${p.built ? link(ownWindow(base(), p.file), t('newWindow'), 'link-btn small') : ''}
      ${p.sections?.length ? `<ol>${p.sections.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}${p.seo?.title ? `<div class="search-look"><b>${esc(p.seo.title)}</b>${esc(p.seo.description)}</div>` : ''}${p.built ? `<a class="btn btn-ghost" href="#/${key}/settings/${esc(p.file)}">${t('pageSettings')}</a>` : ''}</article>`).join('')}</div>
      ${menuCard(site())}
      <section class="card panel"><p class="small muted">${t('pagesHint')}</p>${say(t('sayPage'))}</section></div>`;
  },

  design: () => {
    const { tokens, components, rules, images } = site().design;
    if (!tokens) return empty('designEmpty', 'sayGoOn');
    return `<div class="stack">
      ${site().settings ? colorCard(site(), base()) : ''}
      ${fontCard(site().design, site().fonts)}
      ${images.length ? `<section class="card panel"><h2>${t('pictures')}</h2><div class="gallery">${images.map((f) => `<figure><img src="${base()}/site/images/${encodeURIComponent(f)}" alt="" loading="lazy"><figcaption>${esc(f)}</figcaption></figure>`).join('')}</div></section>` : ''}
      ${components ? `<section class="card panel"><h2>${t('blocks')}</h2><p class="small muted">${t('blocksText')}</p><iframe class="blocks" data-src="${base()}/design/components.html" title="${t('blocks')}"></iframe></section>` : ''}
      ${rules.trim() ? `<section class="card panel"><h2>${t('rules')}</h2><div class="md">${md(rules.replace(/^# .*\n/, ''))}</div></section>` : ''}</div>`;
  },

  drafts: () => {
    const { drafts, steps, versions } = site(), chosen = steps.chosen ? versions.example : null; // chosen: there is a website, another example means another design for it
    if (!drafts.length) return empty('draftsEmpty', 'sayGoOn');
    return `<p class="muted">${t(steps.chosen ? 'draftsLater' : 'draftsText')}</p><div class="drafts">${[...drafts].reverse().sort((a, b) => b.round - a.round || a.number - b.number).map((d) => {
      const mix = { colors: d.id, fonts: d.id, ...ui.mix[d.id] }, src = `${base()}/draft/${d.id}.${mix.colors}.${mix.fonts}/index.html`;
      const number = (id) => drafts.find((x) => x.id === id)?.number;
      const extra = [mix.colors !== d.id && t('sayColors', { n: number(mix.colors) }), mix.fonts !== d.id && t('sayFonts', { n: number(mix.fonts) })].filter(Boolean).join(` ${t('and')} `);
      const select = (what, label) => `<label>${t(label)}<select data-mix="${d.id}" data-what="${what}">${drafts.map((x) => `<option value="${x.id}"${x.id === mix[what] ? ' selected' : ''}>${t('ofExample', { n: x.number })}</option>`).join('')}</select></label>`;
      const wish = chosen === d.number ? extra && t('sayMix', { what: extra }) : [t(steps.chosen ? 'saySwitch' : 'sayTake', { n: d.number }), extra].filter(Boolean).join(', ');
      const made = chosen !== d.number && versions.list.find((v) => v.example === d.number);
      return `<article class="card${chosen === d.number ? ' is-chosen' : ''}"><a class="thumb" href="${src}" target="_blank" rel="noopener" aria-label="${esc(d.name)}"><iframe data-src="${src}" title="${esc(d.name)}" tabindex="-1" scrolling="no"></iframe></a>
        <div>${chosen === d.number ? `<span class="badge badge-ok">${t('chosen')}</span>` : d.recommended ? `<span class="badge">${t('recommended')}</span>` : ''}</div><h2>${t('example', { n: d.number })}: ${esc(d.name)}</h2><p class="small muted">${esc(d.idea)}</p>
        ${drafts.length > 1 ? `<div class="mix">${select('colors', 'colorsOf')}${select('fonts', 'fontsOf')}</div>` : ''}${made ? `<a class="small" href="#/${key}/versions/${made.number}">${t('madeBefore', { n: made.number })}</a>` : ''}${wish ? say(wish) : ''}</article>`;
    }).join('')}</div>${steps.chosen ? `<section class="card panel drafts-more"><h2>${t('moreTitle')}</h2><p class="small muted">${t('moreText')}</p>${say(t('sayMore'))}</section>` : ''}`;
  },

  material: () => {
    const { material } = site(), url = (f) => `${base()}/material/${f.name.split('/').map(encodeURIComponent).join('/')}`, name = (f) => f.name.split('/').slice(1).join('/');
    const groups = ['photos', 'logo', 'texts', 'old-website', 'other'].map((area) => [area, material.filter((f) => f.area === area)]).filter(([, list]) => list.length);
    return `<div class="stack"><section class="card drop" id="drop"><p>${t('materialText')}</p><label class="btn btn-primary">${t('pickFiles')}<input type="file" id="files" multiple class="sr-only"></label><button class="link-btn" type="button" data-do="folder">${t('openFolder')}</button><p class="small muted" id="dropState" role="status"></p></section>
      ${picturesCard()}
      ${groups.map(([area, list]) => `<section class="card panel"><h2>${t(area)}</h2>${['photos', 'logo'].includes(area) ? `<div class="gallery">${list.map((f) => `<figure${area === 'logo' ? ' class="is-logo"' : ''}><img src="${url(f)}" alt="" loading="lazy"><figcaption>${esc(name(f))}</figcaption></figure>`).join('')}</div>`
    : `<ul class="files">${list.map((f) => `<li>${link(url(f), name(f))}</li>`).join('')}</ul>`}</section>`).join('')}</div>`;
  },

  versions: () => `<div class="stack">${versionsView(site(), base(), { thumb, log })}<section class="card panel"><h2>${t('historyTitle')}</h2><p class="muted">${t('historyText')}</p><div class="log">${log(site().history) || `<p>${t('historyEmpty')}</p>`}</div></section></div>`,
};
/** Google Gemini. The key goes from this field to the local server and never comes back. */
function picturesCard() {
  const n = site().picturesMade, made = n === 1 ? t('picturesOne') : n ? t('picturesMany', { n }) : t('picturesNone');
  if (state.pictures.since) return `<section class="card panel"><div class="title-row"><h2>${t('picturesTitle')}</h2><span class="badge badge-ok">${t('picturesOn')}</span></div><p>${made}</p><p class="small muted">${t('picturesNext')}</p>${say(t('sayPictures'))}
    <div class="links"><button class="btn btn-ghost" type="button" data-do="disconnectPictures">${t('picturesOff')}</button></div><p class="small muted next-text">${t('picturesOffText')}</p></section>`;
  return `<section class="card panel"><h2>${t('picturesTitle')}</h2><p>${t('picturesText')}</p><p class="small muted">${t('picturesCost')}</p>
    ${steps([`<span>${t('pictures1', { link: link('https://aistudio.google.com/apikey', t('picturesLink')) })}</span>`, t('pictures2'), t('pictures3')])}
    <form class="key-form" id="pictureForm"><label for="pictureKey">${t('picturesKey')}</label><input type="password" id="pictureKey" autocomplete="off" spellcheck="false" aria-describedby="pictureNote pictureError"><button class="btn btn-primary" type="submit" data-do="connectPictures">${t('picturesConnect')}</button></form>
    <p class="ed-error" id="pictureError" role="alert"></p><p class="small muted" id="pictureNote">${t('picturesSafe')}</p><p class="small muted">${t('picturesChatGpt')}</p></section>`;
}
const empty = (text, words) => `<section class="card empty"><p>${t(text)}</p>${say(t(words))}</section>`;

function log(list, tools = true) {
  return list.map((e) => {
    const page = site().pages.find((p) => p.file === e.page)?.title;
    const text = e.kind === 'work' ? e.label || t('workNoName') : e.kind === 'share' || e.kind === 'publish' ? bare(e.url) : e.kind === 'choose' ? `${t('example', { n: e.number })}: ${e.label}` : e.kind === 'font' ? `${t(e.where === 'headings' ? 'fontHeading' : 'fontBody')}: ${e.label}` : e.kind === 'version' ? `${t('version', { n: e.number })}: ${e.label}` : e.kind === 'settings' ? settingText(e) : e.kind === 'protect' ? t(e.on ? 'switchedOn' : 'switchedOff') : e.label;
    return `<div class="ed-item ed-hist${e.undone ? ' is-undone' : ''}"><span class="ed-num" aria-hidden="true">${ICONS[e.kind] ?? ICONS.work}</span><div class="ed-item-body"><div class="ed-where">${[t(e.kind === 'settings' ? `set_${e.what}` : KIND[e.kind] ?? 'kindWork'), page, when(e.at), e.undone && t('isUndone')].filter(Boolean).map(esc).join(', ')}</div><div class="ed-text">${esc(text)}</div>${e.version && site().versions.list.some((v) => v.number === e.version) ? `<a class="small" href="#/${key}/versions/${e.version}">${t('savedBefore', { n: e.version })}</a>` : ''}</div>
      ${tools && e.canUndo ? `<div class="ed-item-tools"><button class="btn btn-ghost btn-sm" type="button" data-do="undo" data-id="${e.id}">${t('undo')}</button></div>` : ''}</div>`;
  }).join('');
}

// ---------------------------------------------------------------- Account

function accountView() {
  if (!state.account) { setTimeout(() => { location.hash = '#/'; }); return ''; }
  const line = (ok, text) => `<li class="${ok ? 'ok' : 'open'}">${ok ? OK : OPEN}<span>${t(text)}</span></li>`;
  return `<div class="page"><p class="back-row"><a class="link-btn" href="#/">← ${t('appName')}</a></p><div class="page-head"><h1>${t('accountTitle')}</h1></div><div class="two">
    <section class="card panel"><h2>${t('connection')}</h2><dl class="facts"><dt>${t('since')}</dt><dd>${day(state.account.since)}</dd><dt>${t('validFor')}</dt><dd>${t('thisComputer')}</dd></dl><p class="small muted">${t('accountText')}</p>
      <div class="links">${link(`${state.service}/`, t('openAccount'), 'btn btn-ghost')}<button class="btn btn-ghost" type="button" data-do="signOut">${t('disconnect')}</button></div><p class="small muted next-text">${t('disconnectText')}</p></section>
    <section class="card panel"><h2>${t('mayTitle')}</h2><ul class="checks">${line(true, 'maySee')}${line(true, 'mayUpload')}${line(false, 'mayNot')}</ul></section></div></div>`;
}

// ---------------------------------------------------------------- Editor

function editorView() {
  const s = site(), wanted = location.hash.split('/')[3];
  if (!s.pages.some((p) => p.built)) { setTimeout(() => { location.hash = `#/${key}`; }); return ''; }
  if (wanted) ui.page = wanted;
  if (!s.pages.some((p) => p.built && p.file === ui.page)) ui.page = 'index.html';
  const seg = (name, value, label) => `<button type="button" data-${name}="${value}" class="${ui[name] === value ? 'on' : ''}" aria-pressed="${ui[name] === value}">${t(label)}</button>`;
  return `<div class="view-editor"><div class="ed-bar"><a class="link-btn" href="#/${key}">← ${t('back')}</a>
      <div class="ed-tabs">${s.pages.filter((p) => p.built).map((p) => `<button type="button" class="ed-tab${p.file === ui.page ? ' on' : ''}" data-page="${esc(p.file)}">${esc(p.title)}</button>`).join('')}</div><span class="ed-spacer"></span><a class="link-btn" id="pageSettings" href="#/${key}/settings/${esc(ui.page)}">${t('pageSettings')}</a>
      ${link(ownWindow(base(), ui.page), t('newWindow'), 'link-btn ed-open')}<div class="seg" role="group">${seg('mode', 'edit', 'modeEdit')}${seg('mode', 'view', 'modeView')}</div><div class="seg" role="group">${seg('device', 'computer', 'computer')}${seg('device', 'phone', 'phone')}</div></div>
    <div class="ed-main"><div class="ed-stage${ui.mode === 'edit' ? ' is-editing' : ''}">${ui.mode === 'edit' ? boxHint() : ''}<div class="ed-hint" id="editHint"${ui.mode === 'edit' ? '' : ' hidden'}><p><strong>${t('editOn')}</strong> ${t('hint')}</p><button class="btn btn-sm" type="button" id="boxAdd">${t('boxAdd')}</button><button class="btn btn-sm" type="button" data-mode="view">${t('editDone')}</button></div>
      <div class="ed-frame-wrap" id="stage"><iframe id="frame" title="${esc(s.name)}"></iframe><div class="mark" id="hoverMark" hidden></div><div class="mark mark-on" id="selectMark" hidden></div><form class="ed-pop" id="pop" hidden></form>${ui.mode === 'edit' ? boxLayer() : ''}</div></div>
      <aside class="ed-side${ui.side ? '' : ' is-closed'}"><div class="ed-side-head"><div class="ed-side-title"><strong>${t('sideTitle')}</strong><div class="muted small">${t('sideText')}</div></div><button class="ed-side-toggle" type="button" data-do="side" title="${t(ui.side ? 'sideClose' : 'sideOpen')}" aria-expanded="${ui.side}"><span aria-hidden="true">»</span><span class="ed-side-word">${t('sideTitle')}</span></button></div><div class="ed-pane" id="edList"></div><div class="ed-foot" id="edFoot"></div></aside></div></div>`;
}
function editorSide() {
  const s = site(), h = hosting(), ids = (h?.paid ? s.waiting.live : s.waiting.shared) ?? null;
  const list = s.history.filter((e) => ['text', 'image', 'font', 'settings', 'work', 'choose', 'version'].includes(e.kind)), open = ids ? list.filter((e) => ids.includes(e.id)) : [], rest = list.filter((e) => !open.includes(e));
  $('#edList').innerHTML = `${open.length ? `<p class="ed-group">${t('notOnline')}</p>${log(open)}` : ''}${rest.length ? `<p class="ed-group">${t(ids ? 'already' : 'soFar')}</p>${log(rest)}` : ''}`;
  const n = ids?.length ?? 0;
  const full = (action, text, main) => `<button class="btn ${main ? 'btn-primary' : 'btn-ghost'} ed-full" type="button" data-do="${action}">${t(text)}</button>`;
  $('#edFoot').innerHTML = !h?.paid ? h?.status === 'paused' ? full('live', 'choosePlan', true) : `${ids && !n ? `<p class="small muted">${t('liveSame')}</p>` : full('share', ids ? 'shareAgain' : 'share', true)}${full('live', 'goLive', false)}`
    : n ? full('live', 'goLive', true) + full('share', 'share', false) : `<p class="small muted">${t('liveSame')}</p>`;
}
let frameVersion = 0;
function startEditor() {
  if (!$('#frame')) return;
  editor = createEditor($('#frame'), { save: async (action, data) => {
    try {
      const { ok } = await act(action, data);
      if (!ok) return t('saveFailed');
      reloadFrame();
      toast(t('saved'));
      return null;
    } catch (e) { return message(e); }
  }, original: (name) => `${base()}/original/${encodeURIComponent(name)}`, readable: async (data) => (await act('readable', { data })).data, pageName: () => site().pages.find((p) => p.file === ui.page)?.title ?? '', onBox: (el, otherwise) => boxes.clicked(el, otherwise) });
  boxes = ui.mode === 'edit' ? createBoxes($('#frame'), { ask: act, setEditing: editor.setEditing, toast, base: base(), key, pageFile: () => ui.page, save: async (data) => {
    try {
      const { ok } = await act('embed', { page: ui.page, ...data });
      if (!ok) return t('saveFailed');
      reloadFrame();
      return null;
    } catch (e) { return e.message === 'empty' ? t('notEmpty') : message(e); }
  } }) : null;
  editor.setEditing(ui.mode === 'edit');
  $('#frame').addEventListener('load', onFrameLoad);
  frameVersion = site().version;
  $('#frame').src = `${base()}/site/${ui.page}`;
  editorSide();
  fitEditor();
}
function onFrameLoad() {
  const file = $('#frame').contentWindow.location.pathname.split('/').pop() || 'index.html';
  if (file !== ui.page && site().pages.some((p) => p.file === file)) { // the user followed a link
    ui.page = file;
    document.querySelectorAll('[data-page]').forEach((b) => b.classList.toggle('on', b.dataset.page === file));
    $('.ed-open').href = ownWindow(base(), file);
    $('#pageSettings').href = `#/${key}/settings/${file}`;
  }
  $('#frame').contentWindow.scrollTo(0, ui.scroll ?? 0);
  ui.scroll = 0;
  editor.attach();
  boxes?.attach();
}
function reloadFrame() {
  frameVersion = site().version;
  ui.scroll = $('#frame').contentWindow.scrollY;
  $('#frame').contentWindow.location.reload();
}
function updateEditor() {
  editorSide();
  if (site().version !== frameVersion && !editor.isOpen() && !boxes?.isOpen()) reloadFrame();
}
function fitEditor() {
  const stage = $('#stage'), frame = $('#frame');
  if (!stage) return;
  const main = $('.ed-main'), w = ui.device === 'phone' ? 390 : Math.max(1280, stage.clientWidth);
  if (innerWidth >= 900) main.style.height = `${Math.max(520, innerHeight - main.getBoundingClientRect().top - scrollY)}px`;
  const scale = Math.min(1, stage.clientWidth / w);
  Object.assign(frame.style, { width: `${w}px`, height: `${stage.clientHeight / scale}px`, transform: `translateX(-50%) scale(${scale})` });
  editor?.place();
  boxes?.place();
}

// ---------------------------------------------------------------- Files dropped into the material

function startDrop() {
  const drop = $('#drop');
  if (!drop) return;
  drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('is-over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('is-over'));
  drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('is-over'); filesOf(e.dataTransfer).then(addFiles); });
  $('#files').addEventListener('change', (e) => addFiles([...e.target.files]));
}
/** Dropped files, also those in dropped folders. */
async function filesOf(transfer) {
  const entries = [...transfer.items].map((i) => i.webkitGetAsEntry?.()).filter(Boolean), files = [];
  if (!entries.length) return [...transfer.files];
  const read = async (entry) => {
    if (entry.name.startsWith('.')) return;
    if (entry.isFile) { files.push(await new Promise((ok, no) => { entry.file(ok, no); })); return; }
    const reader = entry.createReader();
    for (let list; (list = await new Promise((ok, no) => { reader.readEntries(ok, no); })).length;) for (const e of list) await read(e); // at most 100 at a time
  };
  for (const entry of entries) await read(entry);
  return files;
}
async function addFiles(files) {
  const failed = [], where = key;
  let count = 0;
  for (const [n, file] of files.entries()) {
    if ($('#dropState')) $('#dropState').textContent = t('uploading', { n: n + 1, all: files.length });
    try {
      const { added } = await api(`/api/w/${where}/material?name=${encodeURIComponent(file.name)}`, { method: 'POST', body: file });
      count += added.filter((f) => f.name).length;
      failed.push(...added.filter((f) => f.error).map(() => file.name));
    } catch { failed.push(file.name); }
  }
  if (count) send(`w/${where}/overview`).catch(() => {});
  dialog({ name: 'added', count, failed });
}

// ---------------------------------------------------------------- Dialogs: connect, share, go live

let dlg = null;
function dialog(next) {
  dlg = next;
  const box = $('#dialog');
  if (!dlg) { box.close(); return; }
  const [title, body, buttons] = DIALOGS[dlg.name](dlg);
  box.innerHTML = `<h2 id="dialogTitle">${title}</h2>${body}${buttons ? `<div class="actions">${buttons}</div>` : ''}`;
  bind(box);
  if (!box.open) { box.showModal(); $('.actions .btn', box)?.focus({ preventScroll: true }); } // not the first button of the text
}
const button = (action, text, main = false) => `<button class="btn ${main ? 'btn-primary' : 'btn-ghost'}" type="button" data-do="${action}">${t(text)}</button>`;
const steps = (list, at = -1) => `<ol class="steps-list">${list.map((x, i) => `<li class="${at < 0 ? '' : i < at ? 'is-done' : i === at ? 'is-active' : 'is-open'}">${x}</li>`).join('')}</ol>`;
const manual = () => (dlg.url ? `<p class="small muted next-text">${link(dlg.url, t('notOpened'))}</p>` : '');

const DIALOGS = {
  unsaved: () => [t('unsavedTitle'), `<p>${t('unsavedText')}</p>`, button('close', 'unsavedStay', true) + button('leave', 'unsavedLeave')],
  connect: () => [t('connectTitle'), `<p>${t('connectText')}</p>${steps([t('connect1'), t('connect2'), t('connect3')])}`, button('signIn', 'signIn', true) + button('close', 'later')],
  waiting: () => [t('waitTitle'), `<p>${t('waitText')}</p>${manual()}`, button('close', 'cancel')],
  share: () => {
    const n = site().problems.length;
    return [t('shareTitle'), `<p>${t('shareText')}</p>${hosting()?.paid ? '' : `<p>${hosting()?.previewEnds && !site().hosting.missing ? t('shareFreeUntil', { date: day(hosting().previewEnds) }) : t('shareFree')}</p>`}${n ? `<p class="small muted">${t('problemsWarn', { n })}</p>` : ''}
      ${online.choice(bare)}${hosting()?.paid ? '' : pass.choice(dlg.protect)}`, button('shareNow', 'shareNow', true) + button('close', 'cancel')];
  },
  job: () => {
    const { job } = site(), live = job?.kind === 'live', names = ['pack', 'upload', 'check', ...(live ? ['live', 'look'] : [])];
    return [t(dlg.then ? 'jobPrepare' : live ? 'jobLive' : 'jobShare'), `${steps([t('jobPack'), t('jobUpload'), t('jobCheck'), ...(live ? [t('jobSwitch'), t('jobLook')] : [])], Math.max(0, names.indexOf(job?.step)))}<p class="small muted next-text">${t('jobTime')}</p>`, ''];
  },
  shared: () => {
    const h = hosting();
    if (h.live?.review || h.draft?.review) return DIALOGS.review();
    const locked = !h.paid && h.protected, date = h.previewEnds ? day(h.previewEnds) : '';
    return [t('sharedTitle'), `<span class="linkbox">${esc(draftLink())}</span><p>${h.paid ? t('sharedTextPaid') : t(locked ? 'sharedTextPass' : 'sharedText', { date })}</p>${locked ? pass.give() : ''}`, `${locked ? '' : button('copyDraft', 'copyLink', true)}${locked ? pass.open(t('openDraft'), 'btn btn-ghost') : link(draftLink(), t('openDraft'), 'btn btn-ghost')}${button('close', 'done')}`];
  },
  failed: () => [t('failed'), `<p><b>${esc(dlg.error)}</b></p><p class="muted">${t('failedText')}</p>`, button(dlg.again, 'retry', true) + button('close', 'close')],
  added: () => [t('tabMaterial'), `<p>${t('uploaded', { n: dlg.count })}</p>${dlg.failed.length ? `<p>${t('notTaken', { names: esc([...new Set(dlg.failed)].join(', ')) })}</p>` : ''}${dlg.count ? say(t('sayUploaded')) : ''}`, button('close', 'done')],
};
Object.assign(DIALOGS, versionDialogs({ site, button }));
const pass = passwords({ site, hosting, key: () => key, dialog, act, button, toast });
Object.assign(DIALOGS, pass.dialogs);
const online = goingOnline({ site, hosting, state: () => state, key: () => key, dlg: () => dlg, dialog, act, send, start, button, steps, changes, log, toast, bare, pass, OK, OPEN });
Object.assign(DIALOGS, online.dialogs);
const draftLink = () => { const h = hosting(); return (h.paid ? h.draft?.url : h.live?.url) ?? ''; };

/** Goes on by itself when something happened outside: signed in, plan chosen, upload finished. */
function followDialog() {
  if (!dlg) return;
  if (dlg.name === 'waiting' && state.account) { const { then } = dlg; dialog(null); if (then) go(then); return; }
  if (dlg.name === 'planWait') {
    if (hosting()?.paid) online.paid();
    else if (Date.now() - (dlg.asked ?? 0) > 6000) { dlg.asked = Date.now(); act('refresh').catch(() => {}); }
    return;
  }
  if (dlg.name !== 'job' || !site()) return;
  const { job } = site();
  if (job?.error) stopped(job.error, dlg.then ?? (job.kind === 'live' ? 'live' : 'share'));
  else if (job?.done && dlg.then && !hosting().live?.review) { const { then } = dlg; dialog(null); go(then); } else if (job?.done) dialog({ name: job.kind === 'live' ? 'nowLive' : 'shared' });
  else if (job?.step !== dlg.step) dialog({ ...dlg, step: job?.step });
}

// ---------------------------------------------------------------- Clicks

/** then: what goes on by itself after the upload. */
async function start(action, data, then) {
  try { await act(action, data); dialog({ name: 'job', then }); } catch (e) { stopped(e.message, then ?? (action === 'live' ? 'live' : 'share')); }
}
/** Some errors are only the next step. */
function stopped(error, again) {
  if (error === 'not connected') dialog({ name: 'connect', then: again });
  else if (error === 'in review') dialog({ name: 'review' });
  else if (error === 'plan needed') go('live');
  else dialog({ name: 'failed', error: message(error), again });
}
const go = (action) => Promise.resolve(DO[action]()).catch((e) => stopped(e.message, action));
const DO = {
  copy: (b) => { navigator.clipboard.writeText(b.dataset.text).then(() => toast(t('copied')), () => {}); },
  copyDraft: () => { navigator.clipboard.writeText(draftLink()).then(() => toast(t(hosting().protected && !hosting().paid ? 'linkCopiedPass' : 'linkCopied')), () => {}); },
  side: (b) => { // the page in the frame stays as it is, only its size changes
    ui.side = !ui.side;
    localStorage.setItem('side', ui.side ? 'open' : 'closed');
    $('.ed-side').classList.toggle('is-closed', !ui.side);
    b.setAttribute('aria-expanded', ui.side);
    b.title = t(ui.side ? 'sideClose' : 'sideOpen');
    fitEditor();
  },
  undo: async (b) => { const { ok } = await act('undo', { id: +b.dataset.id }); toast(t(ok ? 'undone' : 'undoFailed')); if (ok && $('#frame')) { if (site().pages.some((p) => p.built && p.file === ui.page)) reloadFrame(); else refreshEditor(); } }, // the page may have its old address again
  folder: () => act('folder'),
  accountPage: () => act('account'),
  zip: async () => { await act('zip'); toast(t('zipDone')); },
  close: () => dialog(null),
  leave: () => { const { to } = dlg; document.querySelectorAll('#app [data-dirty]').forEach((f) => delete f.dataset.dirty); dialog(null); location.hash = to; },
  signIn: async () => { const { then } = dlg; const { url } = await send('account/signIn'); dialog({ name: 'waiting', url, then }); },
  signOut: async () => { await send('account/signOut'); toast(t('disconnected')); location.hash = '#/'; },
  connectPictures: async () => {
    $('#pictureError').textContent = '';
    try { await send('account/connectPictures', { key: $('#pictureKey').value }); toast(t('picturesNow')); } catch (e) { $('#pictureError').textContent = message(e); }
  },
  disconnectPictures: async () => { await send('account/disconnectPictures'); toast(t('picturesGone')); },
  share: async () => {
    if (!state.account) { dialog({ name: 'connect', then: 'share' }); return; }
    if (!site().hosting?.website_id && !state.account.websites) await send('account/websites').catch(() => {});
    if (!site()) await load();
    dialog({ name: 'share', protect: (await act('mayProtect')).protect });
  },
  shareNow: () => start('share', { target: $('#dialog [name=target]:checked')?.value || null, protect: pass.chosen() }),
};

Object.assign(DO, versionActions({ act, toast, dialog, site, dlg: () => dlg }));
Object.assign(DO, pass.actions);
Object.assign(DO, online.actions);
Object.assign(DO, fontActions({ act, toast, draw: () => { shown = ''; if (site()) update(); } }));

document.addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (b.id === 'account') { if (state.account) location.hash = '#/account'; else dialog({ name: 'connect' }); return; }
  if (d.page) { ui.page = d.page; ui.scroll = 0; refreshEditor(); } else if (d.mode) { ui.mode = d.mode; refreshEditor(); } else if (d.device) { ui.device = d.device; refreshEditor(); }
  if (!d.do) return;
  b.disabled = true;
  try { await DO[d.do](b); } catch (error) { if (dlg) stopped(error.message, d.do); else toast(message(error)); } finally { b.disabled = false; }
});
function refreshEditor() {
  if (location.hash.split('/')[3]) history.replaceState(null, '', `#/${key}/edit`);
  $('#app').innerHTML = editorView();
  after();
}
document.addEventListener('submit', (e) => { if (e.target.id === 'pictureForm') e.preventDefault(); }); // the button does it
document.addEventListener('change', (e) => {
  const { mix, what } = e.target.dataset;
  if (!mix) return;
  ui.mix[mix] = { ...ui.mix[mix], [what]: e.target.value };
  shown = '';
  update();
});
$('#dialog').addEventListener('close', () => { if (!$('#dialog').open) dlg = null; }); // comes late while another tab is in front, the next dialog may be open already
$('#dialog').addEventListener('cancel', (e) => { if (dlg?.name === 'job') e.preventDefault(); });
addEventListener('dragover', (e) => e.preventDefault()); // a file dropped next to the box must not replace the dashboard
addEventListener('drop', (e) => e.preventDefault());
addEventListener('resize', fit);
addEventListener('hashchange', navigate);
addEventListener('focus', () => { if (site()?.hosting && !dlg) act('refresh').catch(() => {}); });
setInterval(load, 2000);
navigate();
