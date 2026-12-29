// The website at WP Mike, without AI: sign-in in the browser (OAuth with PKCE), putting a draft online for friends, going live.
// The sign-in belongs to the user, not to a project, so it is kept in the home folder and never ends up in a project or an export.
//
// Without a plan an upload is a free preview: a public link that search engines do not find, for a few days. The user goes live by choosing
// a plan in the browser. With a plan every upload is a draft with its own link, and publish_draft makes it the live version.
//
// hosting.json: { website_id, uploads: { version: newest history entry in it }, address: public address the newest upload was packed for, picture: the same for the picture of a shared link, site: what the service said last, at,
// protect: true as long as the website shall get a password with its first upload }
// Every address in it is the plain one. The secret link, user name and password of a protected website are only kept in memory, see visitor().
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { exportSite } from './export.mjs';
import { HOME, homeFile, keep, readJson } from './home.mjs';
import { facts, packed } from './online.mjs';

export const SERVICE = process.env.WPMIKE_URL ?? 'https://apps.wpmike.com/websites'; // the variable is for tests
const b64 = (bytes) => bytes.toString('base64url');
let pending = null; // sign-in that is waiting for the user

export const account = () => homeFile('account.json');
export const connected = () => account() !== null;
export const connectedSince = () => (connected() ? account().since ?? new Date(statSync(join(HOME, 'account.json')).mtimeMs).toISOString() : null);
const forget = () => { rmSync(join(HOME, 'account.json'), { force: true }); keys.clear(); tools = null; };

async function call(path, options) {
  const res = await fetch(SERVICE + path, { ...options, signal: AbortSignal.timeout(60_000) }).catch(() => { throw new Error('offline'); });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error_description ?? data.error?.message ?? `HTTP ${res.status}`), { status: res.status });
  return data;
}

/** Address of the sign-in page. A new user gets an account there with the code from the mail. */
export async function startSignIn(redirect) {
  const client = await call('/oauth/register', { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ client_name: 'Website Builder', redirect_uris: [redirect], token_endpoint_auth_method: 'none' }) });
  pending = { client: client.client_id, redirect, verifier: b64(randomBytes(48)), state: b64(randomBytes(16)) };
  return `${SERVICE}/oauth/authorize?${new URLSearchParams({ response_type: 'code', client_id: pending.client, redirect_uri: redirect, state: pending.state,
    code_challenge: b64(createHash('sha256').update(pending.verifier).digest()), code_challenge_method: 'S256' })}`;
}

const token = (client, data, since) => call('/oauth/token', { method: 'POST', body: new URLSearchParams({ client_id: client, ...data }) })
  .then((t) => keep('account.json', { client, access: t.access_token, refresh: t.refresh_token, until: Date.now() + (t.expires_in - 60) * 1000, since }));

/** The browser came back from the sign-in page. Returns false when the user declined. */
export async function finishSignIn(query) {
  const p = pending;
  if (!p || query.get('state') !== p.state) return false;
  pending = null;
  if (!query.get('code')) return false;
  await token(p.client, { grant_type: 'authorization_code', code: query.get('code'), redirect_uri: p.redirect, code_verifier: p.verifier }, new Date().toISOString());
  return true;
}

export async function signOut() {
  const a = account();
  forget();
  if (a) await call('/oauth/revoke', { method: 'POST', body: new URLSearchParams({ token: a.refresh, client_id: a.client }) }).catch(() => {});
}

let refreshing = null; // two requests at the same time must not use the same refresh token twice
async function access() {
  const a = account();
  if (!a) throw Object.assign(new Error('not connected'), { status: 401 });
  if (a.until > Date.now()) return a.access;
  refreshing ??= token(a.client, { grant_type: 'refresh_token', refresh_token: a.refresh }, a.since)
    .catch((e) => { if (e.status === 400 || e.status === 401) forget(); throw e; }).finally(() => { refreshing = null; }); // the sign-in has ended, the dashboard asks for it again
  await refreshing;
  return account().access;
}

const mcp = async (method, params) => call('/mcp', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', authorization: `Bearer ${await access()}` },
  body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }).catch((e) => { if (e.status === 401) forget(); throw e; });
async function tool(name, args) {
  const answer = await mcp('tools/call', { name, arguments: args });
  if (answer.error || answer.result?.isError) throw new Error(answer.error?.message ?? answer.result.content[0].text);
  return answer.result.structuredContent;
}

export const accountWebsites = async () => (await tool('list_websites', {})).websites;

// ---------------------------------------------------------------- The public price

export const PRICE_PAGE = `${SERVICE}/preise`;

/** The price of the package "Nur Hosting", in the words the service uses. Only what stands between its heading and the next list or heading
 * counts, because the page also has the package with our AI builder. null when that is not clear, never a guess. */
export function hostingPrice(html) {
  const text = html.match(/>\s*Nur Hosting\s*<\/h\d>([\s\S]*?)<(?:ul|h\d|\/section)\b/)?.[1].replace(/<[^>]*>|&nbsp;/g, ' ') ?? '';
  const [month, year] = ['Monat', 'Jahr'].map((time) => text.match(new RegExp(`(\\d[\\d.,]*)\\s*\\$\\s*pro ${time}`))?.[1]);
  return month && year ? `${month} $ a month or ${year} $ a year` : null;
}

/** For the time before the first upload. Remembered for a day, a failure for one minute, so that status stays quick. Sends nothing about the user or the website. */
export async function publicPrice() {
  const known = homeFile('price.json');
  if (known && Date.now() - known.at < (known.price ? 24 * 60 : 1) * 60_000) return known.price;
  const html = await fetch(PRICE_PAGE, { headers: { 'user-agent': 'website-builder' }, signal: AbortSignal.timeout(5000) }).then((r) => (r.ok ? r.text() : '')).catch(() => '');
  const price = hostingPrice(html);
  keep('price.json', { at: Date.now(), price });
  return price;
}

// ---------------------------------------------------------------- One website

const link = (root) => readJson(join(root, 'hosting.json')) ?? {};
const plain = (url) => url && url.replace(/[?#].*$/, ''); // the link that opens a protected website has a secret key in it
const save = (root, data) => { writeFileSync(join(root, 'hosting.json'), JSON.stringify(data, null, 2)); return data; };

/** Only what the dashboard needs. The address of the account page carries a key, so it is never stored. */
function remember(root, answer) {
  const { status, live, draft, plan, password_protection: lock } = answer, known = link(root);
  const locked = lock?.on ?? live?.public === false, shown = known.missing ? null : plain(known.site?.live?.url); // an older service only has live.public, and names no address but the secret link
  const url = live && (live.address ?? (live.url.includes('?') && shown ? shown : plain(live.url)));
  if (locked) keys.set(root, { user: lock?.user ?? null, password: lock?.password ?? null, open: live?.url ?? null }); else keys.delete(root);
  return save(root, { ...known, website_id: answer.website_id ?? known.website_id, at: new Date().toISOString(), site: {
    status, paid: !!plan?.paid, price: plan?.price ?? null, previewEnds: plan?.preview_ends_at ?? null,
    live: live ? { version: live.version, url, review: !!live.in_review } : null,
    draft: draft ? { version: draft.version, url: draft.url, review: !!draft.in_review } : null,
    issues: [...(answer.report?.issues ?? [])].slice(0, 20), form: answer.contact_form ?? null,
    protected: locked, canProtect: !!lock,
  } });
}

const ask = (root) => tool('get_website', { website_id: link(root).website_id });

/** Asks the service how things are: a plan was bought, the preview has ended, a draft was published in the account. */
export async function refresh(root) {
  const { website_id } = link(root);
  if (!website_id || !connected()) return null;
  try { return remember(root, await ask(root)); } catch (e) {
    if (/unknown website/i.test(e.message)) save(root, { ...link(root), missing: true }); // deleted, or it belongs to another account
    throw e;
  }
}

/** The page of this website in the account, for the plan, the domain and invoices. */
export const accountPage = async (root) => (link(root).website_id ? (await ask(root)).app_url : `${SERVICE}/`);

// ---------------------------------------------------------------- A password for visitors

const keys = new Map(); // root: { user, password, open: link that opens the website without asking }
let tools = null; // what the service can do
export const visitor = (root) => keys.get(root) ?? null;

const NOT_YET = 'The password protection is not available at WP Mike yet.';
/** Whether the service can do it. Without an account nobody knows yet, then the first upload finds out before anything is online. */
export async function mayProtect(root) {
  const { site, missing } = link(root);
  if (site && !missing) return site.canProtect === true;
  if (!connected()) return true;
  tools ??= (await mcp('tools/list', {})).result.tools.map((x) => x.name);
  return tools.includes('set_password_protection');
}

const setLock = (website_id, on) => tool('set_password_protection', { website_id, on }).catch((e) => { throw /unknown tool/i.test(e.message) ? new Error(`${NOT_YET} Nothing was changed.`) : e; });

/** On or off, at once and without an upload. Before the first upload it is only noted, then the upload starts with it. */
export async function protect(root, on) {
  const { website_id, missing } = link(root);
  if (website_id && !missing) return remember(root, await setLock(website_id, on));
  if (on && !(await mayProtect(root))) throw new Error(`${NOT_YET} Nothing was changed.`);
  const { protect: _, ...known } = link(root);
  return save(root, on ? { ...known, protect: true } : known);
}

/**
 * Uploads site/ as it is now. Without a plan it is the preview, with a plan a draft. covers: newest history entry in it.
 * target: id of a website in the account that this one belongs to, for the first upload. locked: with a password for visitors, true or false, otherwise it stays as it is. onStep('pack' | 'upload' | 'check') tells how far it is.
 */
export async function share(root, { name, language, covers, target = null, locked }, onStep) {
  const { protect: noted, ...before } = link(root), wish = locked ?? noted;
  let known = before.missing ? {} : before;
  if (wish && !(await mayProtect(root))) {
    save(root, before);
    throw new Error(`${NOT_YET} Nothing was uploaded.`);
  }
  onStep('pack');
  const live = known.site?.paid ? plain(known.site.live?.url) : null, picture = plain(known.site?.live?.url) ?? null; // an upload with a plan becomes the live version, so it always names the live address
  let inside;
  const zip = readFileSync(exportSite(root, live, { picture, ours: true, onDone: (dir, redirects) => { inside = facts(root, dir, redirects); } }));
  onStep('upload');
  if (!known.website_id) {
    // Written right away, so that a failed upload does not create a second website next time
    known = save(root, { website_id: target ?? (await tool('create_website', { name, language })).website_id, ...(wish && { protect: true }) });
  }
  const { website_id } = known;
  if (wish) await setLock(website_id, true); // before the files, so that nobody can look in between
  const place = await tool('get_upload_url', { website_id, size_bytes: zip.length });
  const sent = await fetch(place.upload_url, { method: 'PUT', headers: place.headers, body: zip, signal: AbortSignal.timeout(600_000) });
  if (!sent.ok) throw new Error(`Upload: HTTP ${sent.status}`);
  onStep('check');
  let site = await tool('import_upload', { website_id, upload_path: place.upload_path });
  for (let n = 0; site.status === 'processing' && n < 150; n++) {
    await new Promise((ok) => { setTimeout(ok, 2000); });
    site = await tool('get_website', { website_id });
  }
  if (site.status === 'processing') throw new Error('The check takes unusually long. Please try again later.');
  if (site.last_upload?.status === 'failed') throw new Error(site.last_upload.error ?? 'The upload could not be processed.');
  const version = site.draft?.version ?? site.live?.version;
  if (wish === false && site.password_protection?.on) site = await setLock(website_id, false);
  const { protect: _, ...now } = link(root);
  save(root, { ...now, address: live, picture, uploads: { ...known.uploads, [version]: covers } });
  packed(root, version, inside);
  return remember(root, site);
}

/** Makes the uploaded draft the live version. Needs a plan. */
export async function publishDraft(root) {
  const now = remember(root, await ask(root));
  if (!now.site.paid) throw new Error('plan needed');
  if (!now.site.draft) return now;
  if (now.site.draft.review) throw new Error('in review');
  await tool('publish_draft', { website_id: now.website_id, draft_version: now.site.draft.version });
  return remember(root, await ask(root));
}

/** The website has a plan or a new domain, and its files do not name this address yet (for search engines and shared links). */
export const needsAddress = (hosting) => !!hosting?.site?.paid && !!hosting.site.live && hosting.address !== plain(hosting.site.live.url);

/** The first upload does not know its address yet, so messengers show no picture for the link. */
export const needsPicture = (hosting) => !!hosting?.site?.live && !hosting.site.paid && hosting.site.status === 'online' && !hosting.site.live.review && hosting.picture !== plain(hosting.site.live.url);

/** What is where: covers of the live version and of the newest upload. null: not there. */
export function versions(hosting) {
  const site = hosting?.site, covers = (part) => (part ? hosting.uploads?.[part.version] ?? 0 : null);
  return { live: site?.paid ? covers(site.live) : null, shared: covers(site?.draft ?? site?.live) };
}
