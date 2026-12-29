// Going online: what is still open before, choosing the plan, waiting for it, and what was found on the live website afterwards.
// app.js gives everything it shares in "app".
import { day, t } from './strings.js';
import { esc, link, say } from './html.js';

/** Messages of the service that a user can meet, in simple words. */
const SERVICE = [[/larger than 200 MB/i, 'tooBig'], [/more than 2,000 files/i, 'tooManyFiles'], [/too many|many versions/i, 'tooOften'], [/still being (?:processed|built)|already running/i, 'stillRunning'], [/website is paused/i, 'overTitle'], [/no more uploads/i, 'noUploads'], [/not available at WP Mike yet\. Nothing was uploaded/i, 'passNotYetShare'], [/not available at WP Mike yet/i, 'passNotYet'],
  [/unusually long/i, 'slowCheck'], [/^Upload: HTTP|^HTTP \d|could not be processed|not possible right now|did not work just now/i, 'serviceDown']];
export const serviceMessage = (text) => { const key = SERVICE.find(([re]) => re.test(text))?.[1]; return key ? t(key) : text; };

export function goingOnline(app) {
  const { site, hosting, button, pass } = app;

  // -------------------------------------------------------------- Before
  function point(p) {
    const list = (names, n = 3) => names.slice(0, n).join(', ') + (names.length > n ? ` ${t('andMore', { n: names.length - n })}` : '');
    if (p.id === 'legal') return p.ok ? t('readyLegal') : t('openLegal', { what: [...p.missing.map((f) => t('legalMissing', { name: t(f === 'impressum.html' ? 'imprint' : 'privacy') })), ...p.lacks.map((l) => t(`legalNo_${l}`)), ...(p.asked.length ? [t('legalAsked', { question: list(p.asked.map((q) => q.replace(/\s*(?:\([^()]*\))?[.\s]*$/, '')), 2) })] : [])].join(', ') });
    if (p.id === 'gaps') return p.ok ? t('readyGaps') : t('openGaps', { names: list(p.names) });
    if (p.id === 'check') return p.ok ? t('readyCheck') : t(p.n === 1 ? 'openCheckOne' : 'openCheck', { n: p.n });
    if (p.id === 'pages') return t('openPages', { names: list(p.names) });
    if (p.id === 'password') return t('openPassword');
    if (p.id === 'form') return p.ok ? (p.mail ? t('readyFormTo', { mail: p.mail }) : t('readyForm')) : t('openForm');
    return p.ok ? t('readyGoogle') : t('openGoogle');
  }
  const row = (p) => `<li class="${p.ok ? 'ok' : 'open'}">${p.ok ? app.OK : app.OPEN}<span>${esc(point(p))}${p.ok || !['form', 'google'].includes(p.id) ? '' : p.id === 'form' ? ` <button class="link-btn" type="button" data-do="accountPage">${t('openAccount')}</button>` : ` <a class="link-btn" href="#/${app.key()}/settings/index.html">${t('changeIt')}</a>`}</span></li>`;
  function checklist(points) {
    const open = points.filter((p) => !p.ok).sort((a, b) => (b.id === 'google') - (a.id === 'google')), forChat = open.filter((p) => !['form', 'google', 'password'].includes(p.id));
    return `<section class="before" aria-label="${t('beforeTitle')}"><p class="before-title">${t(open.length ? 'beforeOpen' : 'beforeTitle')}</p><ul class="checks">${[...open, ...points.filter((p) => p.ok)].map(row).join('')}</ul>${forChat.length ? `${say(t('sayBefore', { what: forChat.map((p) => t(`about_${p.id}`)).join(', ') }))}<p class="small muted next-text">${t('beforeAnyway')}</p>` : ''}</section>`;
  }

  /** The first page: everything that is still open, in one place. First what the website lacks, then what only the user knows. */
  function todo() {
    const { questions, ready, problems, user } = site(), asked = questions.filter((q) => !q.done), first = 4;
    if (!ready.length && !asked.length) return '';
    const points = ready.map((p) => (p.id === 'legal' ? { ...p, asked: [], ok: !p.missing.length && !p.lacks.length } : p)).filter((p) => !p.ok && p.id !== 'password'); // what is asked stands below anyway
    const rows = (list) => `<ul class="checks">${list.map((q) => `<li class="ask"><i aria-hidden="true"></i><span>${esc(q.text)}</span></li>`).join('')}</ul>`;
    return `<section class="card panel"><h2>${t('todoTitle')}</h2>
      ${points.length ? `<ul class="checks">${points.map(row).join('')}</ul>${user === 'agency' && problems.length ? `<details class="todo-more" id="todo-check"><summary>${t('todoCheck')}</summary><ul class="small">${problems.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></details>` : ''}` : ready.length ? `<ul class="checks"><li class="ok">${app.OK}<span>${t('todoReady')}</span></li></ul>` : ''}
      ${asked.length ? `<h3>${t('todoAsked', { n: asked.length })}</h3>${rows(asked.slice(0, first))}${asked.length > first ? `<details class="todo-more" id="todo-asked"><summary>${t('todoMore', { n: asked.length - first })}</summary>${rows(asked.slice(first))}</details>` : ''}` : ''}
      ${points.length || asked.length ? `<p class="small muted next-text">${t('todoHint')}</p>${say(t('sayTodo'))}` : ''}${ready.length ? `<p class="small muted next-text">${t('checkLegal')}</p>` : ''}</section>`;
  }

  // -------------------------------------------------------------- Afterwards
  const NAMES = (names, what) => names.slice(0, 3).map((f) => (['redirect', 'file', 'sitemap'].includes(what) ? f : site().pages.find((p) => p.file === f)?.title ?? f)).join(', ') + (names.length > 3 ? ` ${t('andMore', { n: names.length - 3 })}` : '');
  const missing = (look) => Object.entries(look.problems).map(([what, names]) => `${t(`look_${what}`)}${what === 'sitemap' ? '' : ` (${NAMES(names, what)})`}`).join(', ');
  const open = (look) => look && (look.waiting || Object.keys(look.problems ?? {}).length > 0); // locked: nobody can look, there is nothing to solve
  /** What the look at the live website found, in one or two lines. */
  function lookText(look) {
    if (!look) return '';
    if (look.waiting) return t('lookWaiting');
    if (look.locked) return t('lookLocked');
    return open(look) ? t('lookOpen', { what: missing(look) }) : t('lookOk', { n: look.pages });
  }

  const planPrice = (price) => { const m = (price ?? hosting()?.price)?.match(/(\d[\d.,]* ?\$) a month or (\d[\d.,]* ?\$) a year/); return m ? t('planPrice', { month: m[1], year: m[2] }) : ''; };
  /** Websites in the account that this one could belong to, asked only once. */
  const targets = () => (site().hosting?.website_id && !site().hosting.missing ? [] : (app.state().account?.websites ?? []).filter((w) => w.source === 'upload'));
  function choice(bare) {
    const row = (value, name, note, on) => `<label class="choice"><input type="radio" name="target" value="${esc(value)}"${on ? ' checked' : ''}><span><b>${esc(name)}</b><span class="small muted">${esc(note)}</span></span></label>`;
    const list = targets();
    return list.length ? `<p class="muted">${t('which')}</p>${row('', t('newOne'), site().name, true)}${list.map((w) => row(w.website_id, t('replace', { name: w.name }), bare(w.url), false)).join('')}` : '';
  }

  const dialogs = {
    plan: () => [t('planTitle'), `<p>${t('planText', { price: planPrice(app.dlg().price) })}</p>${app.steps([t('plan1'), t('plan2'), t('plan3')])}${pass.choice(app.dlg().protect)}${checklist(app.dlg().points)}`, button('openPlan', 'openPlan', true) + button('close', 'notYet')],
    which: () => [t('whichTitle'), choice(app.bare), button('openPlan', 'goOn', true) + button('close', 'cancel')],
    planWait: () => [t('planWaitTitle'), `<p>${t('planWaitText')}</p><p class="small muted">${hosting()?.status === 'paused' ? t('planWaitNo') : t('planWaitNoDraft', { date: hosting()?.previewEnds ? day(hosting().previewEnds) : '' })}</p>`, button('openPlan', 'openPlanAgain') + button('close', 'cancel')],
    live: () => {
      const list = site().history.filter((e) => site().waiting.live?.includes(e.id));
      return [list.length ? t('liveConfirm', { changes: app.changes(list.length) }) : t('liveConfirmPlain'), `<p>${t('liveConfirmText')}</p>${pass.choice(app.dlg().protect)}${checklist(app.dlg().points)}${list.length ? `<div class="before"><p class="before-title">${t('whatChanges')}</p><div class="log">${app.log(list, false)}</div></div>` : ''}`, button('liveNow', 'liveNow', true) + button('close', 'notYet')];
    },
    nowLive: () => {
      const { look } = site(), url = hosting().live?.url, locked = hosting().protected;
      return [t('nowLive'), `<span class="linkbox">${esc(url ?? '')}</span><p>${t(look?.waiting ? 'nowLiveSoon' : locked ? 'nowLivePass' : 'nowLiveText')} ${lookText(look) || t('domainNote')}</p>${locked ? pass.give() : ''}${open(look) && !look.waiting ? say(t('sayLook', { what: missing(look) })) : ''}${hosting().form?.active && site().history.filter((e) => e.kind === 'publish').length < 2 ? `<p>${t('formTest', { mail: esc(hosting().form.recipient) })}</p>` : ''}`,
        pass.open(t('openSite'), 'btn btn-primary') + (open(look) ? button('lookAgain', 'lookAgain') : '') + button('close', 'done')];
    },
    review: () => [t('reviewTitle'), `<p>${t(hosting()?.paid ? 'reviewTextPaid' : 'reviewText')}</p>`, button('close', 'done', true)],
  };

  let wish; // password or not, chosen before the sign-in and the upload
  const actions = {
    /** Shows first what it costs and what is still open. Signing in and uploading come after the yes. */
    live: async () => {
      if (app.state().account && hosting() && !site().hosting.missing) await app.act('refresh');
      const { points, price, protect } = await app.act('ready');
      wish = undefined;
      app.dialog({ name: hosting()?.paid && !site().hosting.missing ? 'live' : 'plan', points, price, protect });
    },
    /** One click for everything that is needed until the page with the plans is open: account, upload of the newest version, browser. */
    openPlan: async () => {
      const box = document.querySelector('#dialog [name=target]:checked'), h = site().hosting?.missing ? null : hosting();
      wish = pass.chosen() ?? wish;
      if (!app.state().account) { app.dialog({ name: 'connect', then: 'openPlan' }); return; }
      if (h?.live?.review) { app.dialog({ name: 'review' }); return; }
      if (!h || (h.status !== 'paused' && site().waiting.shared?.length)) { // what they pay for is what they see here
        if (!h && !app.state().account.websites) await app.send('account/websites').catch(() => {});
        if (!box && targets().length) { app.dialog({ name: 'which' }); return; }
        await app.start('share', { target: box?.value || null, protect: h && !wish ? undefined : wish }, 'openPlan'); // open for everybody only once it is live
        return;
      }
      if (wish && !pass.on()) await app.act('protect', { on: true });
      await app.act('account');
      app.dialog({ name: 'planWait' });
    },
    liveNow: () => app.start('live', { protect: pass.chosen() }),
    lookAgain: async () => { await app.act('compare'); if (app.dlg()) app.dialog({ name: 'nowLive' }); else app.toast(lookText(site().look) || t('offline')); },
  };

  /** The plan was bought. The user said yes to going live, so changes made since the upload go along. */
  async function paid() {
    if (wish === false && pass.on()) { wish = undefined; await app.act('protect', { on: false }).catch(() => {}); }
    if (site().job?.step) app.dialog({ name: 'job' });
    else if (site().waiting.live?.length && !hosting().live?.review) app.start('live');
    else app.dialog({ name: hosting().live?.review ? 'review' : 'nowLive' });
  }

  /** Before the first upload: both ways, side by side. */
  const ways = () => `<dl class="ways"><div><dt>${button('share', 'share', true)}</dt><dd>${t('wayShare')}</dd></div><div><dt>${button('live', 'goLive', true)}</dt><dd>${t('wayLive')}</dd></div></dl>`;
  return { dialogs, actions, paid, ways, todo, choice, lookText: () => (open(site().look) ? lookText(site().look) : ''), lookSay: () => (open(site().look) && !site().look.waiting ? say(t('sayLook', { what: missing(site().look) })) : '') };
}
