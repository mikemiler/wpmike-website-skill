// The password for visitors: the switch, what to pass on, and the choice before going online. The server does it at once, nothing is uploaded.
// app.js gives everything it shares in "app".
import { t } from './strings.js';
import { esc, link } from './html.js';

export function passwords(app) {
  const { site, hosting, button } = app;
  const known = () => (site().hosting?.missing ? null : hosting());
  /** On, or noted for the first upload. */
  const on = () => !!(known() ? known().protected : site().hosting?.protect);

  /** Opens a protected website without asking: the address in the page stays the plain one, for copying, only the click goes another way. */
  const open = (text, look) => { const html = link(known()?.live?.url, text, look); return known()?.protected ? html.replace('<a ', `<a data-open="${esc(app.key())}" `) : html; };

  const row = (name, value) => `<dt>${t(name)}</dt><dd><code>${esc(value)}</code><button class="link-btn" type="button" data-do="copyPlain" data-text="${esc(value)}" aria-label="${t('copyWhat', { what: t(name) })}">${t('copy')}</button></dd>`;
  const letter = ({ user, password }) => t('passMessage', { url: known().live.url, user, password });
  /** User name, password and a message to forward. */
  function give() {
    const who = site().visitor;
    if (!known()?.canProtect) return `<p class="small muted">${t('passInAccount')}</p>`;
    if (!who || !known().live) return `<p class="small muted">${t('passUnknown')}</p>`;
    return `<dl class="facts pass">${row('passUser', who.user)}${row('passWord', who.password)}</dl><div class="say pass-letter"><q>${esc(letter(who))}</q><button class="btn btn-ghost btn-sm" type="button" data-do="copyPlain" data-text="${esc(letter(who))}">${t('copyMessage')}</button></div>`;
  }

  /** Part of the status box. Nothing as long as nobody can see the website anyway. */
  function part() {
    const h = known(), is = on();
    if (h ? h.status === 'paused' || (h.live?.review && !h.paid) || !(is || h.canProtect) : !is) return '';
    const toggle = h && !h.canProtect ? '' : `<button class="switch" type="button" role="switch" id="passSwitch" aria-checked="${is}" aria-describedby="passText" data-do="password"><i aria-hidden="true"></i><span>${t('passTitle')}</span></button>`;
    return `<div class="pass-part">${toggle}<p class="small muted" id="passText">${t(!is ? 'passOff' : h ? 'passOn' : 'passNoted')}</p>${is && h ? `${give()}<p class="small muted">${t('passFiles')}</p>` : ''}</div>`;
  }

  /** Before going online: for everybody, or only with a password. can: the service offers it. */
  const choice = (can) => { // what was chosen before stays chosen
    const row = (value, name, note, checked) => `<label class="choice"><input type="radio" name="protect" value="${value}"${checked ? ' checked' : ''}><span><b>${t(name)}</b><span class="small muted">${t(note)}</span></span></label>`;
    return can ? `<fieldset class="who"><legend>${t('whoTitle')}</legend>${row('off', 'whoAll', 'whoAllText', !on())}${row('on', 'whoPass', 'whoPassText', on())}</fieldset>` : '';
  };
  /** true, false, or undefined when it was not asked. */
  const chosen = () => { const box = document.querySelector('#dialog [name=protect]:checked'); return box ? box.value === 'on' : undefined; };

  const dialogs = {
    passOff: () => [t('passOffTitle'), `<p>${t(known()?.paid ? 'passOffLive' : 'passOffDraft')}</p>`, button('passwordOff', 'passOffNow', true) + button('close', 'cancel')],
  };
  const actions = {
    password: async () => {
      if (on() && known()) { app.dialog({ name: 'passOff' }); return; }
      await app.act('protect', { on: !on() });
      app.toast(t(on() ? 'passIsOn' : 'passNotNoted'));
      document.querySelector('#passSwitch')?.focus({ preventScroll: true }); // the page was drawn again
    },
    passwordOff: async () => { await app.act('protect', { on: false }); app.dialog(null); app.toast(t(known()?.paid ? 'passIsOffLive' : 'passIsOffDraft')); },
    copyPlain: (b) => { navigator.clipboard.writeText(b.dataset.text).then(() => app.toast(t('copiedPlain')), () => {}); },
  };
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[data-open]');
    if (!a) return;
    e.preventDefault();
    window.open(`/open/${encodeURIComponent(a.dataset.open)}`, '_blank', 'noopener');
  });
  return { on, open, give, part, choice, chosen, dialogs, actions };
}
