// The card "Fonts" on the page Design: what the website uses, another font for headings or texts, any Google font, own files.
import { esc, link, say } from './html.js';
import { t } from './strings.js';

const ROLES = { headings: ['--font-heading', 'fontHeading', 'type-big'], texts: ['--font-body', 'fontBody', 'type-text'] };
const ui = { busy: false, error: '', fresh: [] }; // survives when the page is drawn again meanwhile
const nameOf = (value) => String(value ?? '').split(',')[0].replace(/["']/g, '').trim();
const problem = ({ problem: code, name = '', others = [] }) => t({ unknown: others.length ? 'fontSimilar' : 'fontUnknown', link: 'fontLink', offline: 'fontOffline', licence: 'fontLicence', letters: 'fontLetters', taken: 'fontTaken', allowed: 'fontAllowFirst' }[code] ?? 'fontFile', { name, others: others.join(', ') });

const take = (role, name, label, on = false) => `<button type="button" data-do="font" data-role="${role}" data-name="${esc(name)}" aria-pressed="${on}">${label}</button>`;

export function fontCard({ tokens }, fonts) {
  const roles = Object.entries(ROLES).map(([role, [token, title, look]]) => {
    const now = nameOf(tokens[token]);
    return `<div class="font-role"><p class="muted small">${t(title)}: <b>${esc(now)}</b></p><p class="${look}" data-font="${esc(tokens[token])}"${role === 'headings' ? ` data-weight="${esc(tokens['--weight-heading'])}"` : ''}>${t('pangram')}</p>
      <details id="fonts-${role}"><summary>${t(role === 'headings' ? 'fontOtherHeading' : 'fontOtherBody')}</summary><div class="font-list" role="group" aria-label="${t(title)}">${fonts.map((f) => take(role, f.name, `<span data-font="${esc(f.value)}">${esc(f.name)}</span>${f.from === 'built-in' ? '' : `<small>${t('fontAdded')}</small>`}`, f.name === now)).join('')}</div></details></div>`;
  }).join('');
  const fresh = ui.fresh.filter((name) => fonts.some((f) => f.name === name)).map((name) => `<div class="font-fresh"><p>${t('fontReady', { name: esc(name) })}</p>${Object.entries(ROLES).map(([role, [, title]]) => `<button class="btn btn-ghost btn-sm" type="button" data-do="font" data-role="${role}" data-name="${esc(name)}">${t(title)}</button>`).join('')}</div>`).join('');
  return `<section class="card panel" id="fontCard"><h2>${t('lettering')}</h2><div class="type">${roles}</div>
    <form class="key-form" id="fontForm"><label for="fontName">${t('fontGoogle')}</label><input type="text" id="fontName" autocomplete="off" spellcheck="false" placeholder="Nunito Sans" aria-describedby="fontNote fontError"><button class="btn btn-primary" type="submit" data-do="googleFont"${ui.busy ? ' disabled' : ''}>${t('fontAdd')}</button></form>
    <p class="small muted" id="fontNote">${t('fontGoogleText')} ${link('https://fonts.google.com', t('fontGoogleOpen'))}</p>
    <div role="status">${ui.busy ? `<p>${t('fontLoading')}</p>` : fresh}</div><p class="ed-error" id="fontError" role="alert">${esc(ui.error)}</p>
    <details id="fonts-own"><summary>${t('fontOwn')}</summary><p class="small muted">${t('fontOwnText')}</p><label class="choice"><input type="checkbox" id="fontAllowed"><span>${t('fontAllowed')}</span></label>
      <label class="btn btn-ghost">${t('pickFiles')}<input type="file" id="fontFiles" class="sr-only" multiple accept=".woff2,.woff,.ttf,.otf"></label></details>
    <p class="small muted next-text">${t('fontCheck')}</p>${say(t('sayFontCheck'))}</section>`;
}

/** The fonts of this website, so that the dashboard can show each name in its own letters. */
export function loadFonts(href) {
  const sheet = document.getElementById('siteFonts') ?? document.head.appendChild(Object.assign(document.createElement('link'), { id: 'siteFonts', rel: 'stylesheet' }));
  if (sheet.getAttribute('href') !== href) sheet.href = href;
}

const base64 = (file) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1] ?? ''); r.onerror = no; r.readAsDataURL(file); });

/** act: sends to the server, draw: shows the page again, toast: a short message. */
export function fontActions({ act, draw, toast }) {
  async function add(work) {
    if (ui.busy) return;
    Object.assign(ui, { busy: true, error: '', fresh: [] });
    draw();
    try {
      const answer = await work();
      if (answer.problem) ui.error = problem(answer); else ui.fresh = answer.fonts;
    } catch (e) { ui.error = e.message === 'gone' ? t('stopped') : e.message; } finally { ui.busy = false; draw(); }
  }
  document.addEventListener('change', (e) => {
    if (e.target.id !== 'fontFiles') return;
    const files = [...e.target.files], allowed = document.getElementById('fontAllowed').checked;
    e.target.value = '';
    if (!allowed) { ui.error = t('fontAllowFirst'); draw(); return; }
    add(async () => act('ownFont', { allowed, files: await Promise.all(files.map(async (f) => ({ name: f.name, data: await base64(f) }))) }));
  });
  addEventListener('hashchange', () => Object.assign(ui, { error: '', fresh: [] }));
  document.addEventListener('submit', (e) => { if (e.target.id === 'fontForm') e.preventDefault(); }); // the button does it
  return {
    googleFont: async () => {
      const name = document.getElementById('fontName').value;
      await add(() => act('googleFont', { name }));
      if (ui.fresh.length && document.getElementById('fontName')) document.getElementById('fontName').value = '';
    },
    font: async (b) => {
      const { role, name } = b.dataset, at = b.closest('.font-list')?.scrollTop;
      const { ok } = await act('font', { role, name });
      toast(t(ok ? 'saved' : 'saveFailed'));
      const again = document.querySelector(`.font-list [data-role="${role}"][data-name="${CSS.escape(name)}"]`);
      if (at === undefined || !again) return;
      again.closest('.font-list').scrollTop = at;
      again.focus({ preventScroll: true });
    },
  };
}
