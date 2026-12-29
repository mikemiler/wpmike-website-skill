// Contact form: says what happened to a message, and before the website is live that sending works later.
// Part of the plugin, put here by "website block contact". Never change it: all texts stand in the form (data-ok, data-error, data-limit, data-later).
{
  const forms = [...document.querySelectorAll('form.contact-form')], buttonOf = (form) => form.querySelector('button:not([type="button"])');
  const local = /^(localhost|127\.0\.0\.1|)$/.test(location.hostname); // on the user's own computer nothing is ever sent
  const answer = { __proto__: null, ok: 'ok', fehler: 'error', limit: 'limit' }[new URLSearchParams(location.search).get('formular')];
  let sent = null, kept = null;

  const say = (form, what) => {
    const status = form.querySelector('[role="status"]');
    status.textContent = form.dataset[what];
    status.dataset.state = what; // for the look: [data-state="error"]
    status.tabIndex = -1;
    status.focus(); // brings the answer into view, and screen readers read it
  };

  // What was typed travels in the name of the window: it is gone with the tab, nothing is stored on the device
  try { kept = JSON.parse(window.name).contactForm; } catch { /* empty, or the name belongs to somebody else */ }
  if (kept) window.name = '';

  for (const form of forms) {
    form.elements.ts.value = Date.now();
    form.addEventListener('submit', (e) => {
      sent = form;
      if (local) { e.preventDefault(); say(form, 'later'); return; }
      const { ts, website, datenschutz, ...values } = Object.fromEntries(new FormData(form));
      window.name = JSON.stringify({ contactForm: { form: forms.indexOf(form), values } });
      buttonOf(form).disabled = true; // a double click would send it twice
    });
  }
  // The hosting forbids sending until there is a plan
  document.addEventListener('securitypolicyviolation', (e) => {
    if (e.effectiveDirective !== 'form-action' || !sent) return;
    window.name = '';
    buttonOf(sent).disabled = false;
    say(sent, 'later');
  });
  addEventListener('pageshow', (e) => { if (e.persisted) for (const form of forms) buttonOf(form).disabled = false; }); // the visitor came back with the back button

  const form = forms[kept?.form ?? 0];
  if (answer && form) {
    if (answer !== 'ok') for (const [name, value] of Object.entries(kept?.values ?? {})) if (form.elements[name]) form.elements[name].value = value;
    history.replaceState(null, '', location.pathname + location.hash); // loading the page again does not repeat the answer
    addEventListener('load', () => setTimeout(() => say(form, answer), 100)); // after the jump to #kontakt, which would take the focus away again
  }
}
