// The dashboard for all websites on this computer: look at them, change texts and pictures, share a draft, go live.
// Everything here is done by this server right away. No click ever waits for an AI, wishes belong into the chat.
// Node only, no dependencies, reachable from this computer only. Started and stopped by cli.mjs, runs on its own in the background.
import { createWriteStream, existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { basename, dirname, extname, join, normalize, sep } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import * as act from './actions.mjs';
import { openHistory } from './changes.mjs';
import { mixedCss } from './drafts.mjs';
import { embed, readBox, readCode } from './embeds.mjs';
import { exportSite } from './export.mjs';
import { chooseFont, fontList, fontPlace, fontsCss, googleFont, ownFont } from './fonts.mjs';
import { connectPictures, disconnectPictures, picturesMade, picturesSince } from './gemini.mjs';
import { homeFile, keep, readJson } from './home.mjs';
import { SERVICE, accountPage, accountWebsites, connected, connectedSince, finishSignIn, mayProtect, publicPrice, refresh, signOut, startSignIn, versions, visitor } from './hosting.mjs';
import { addFiles, overview } from './material.mjs';
import { compare, lastLook, ready } from './online.mjs';
import { openInBrowser, showFolder } from './open.mjs';
import { describe, projects } from './projects.mjs';
import { change, settings, tryColors, withHead } from './settings.mjs';
import { BUILD, VERSION } from './version.mjs';
import { versionDir, versionList } from './versions.mjs';

const APP = dirname(fileURLToPath(import.meta.url));
const FIRST_PORT = +(process.env.WPMIKE_PORT ?? 4321);
const IDLE_HOURS = 3; // without an open dashboard it stops by itself
const NO_FORMS = { 'content-security-policy': "form-action 'none'" }; // like the hosting before there is a plan, see blocks/contact.js
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.txt': 'text/plain', '.md': 'text/plain', '.pdf': 'application/pdf',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.avif': 'image/avif', '.mp4': 'video/mp4' };

let port = 0, lastPage = 0, lastRequest = Date.now();
const others = { list: null, at: 0 }; // websites that are only in the account

// ---------------------------------------------------------------- What the page shows

const cache = new Map(); // describing a website reads all its files, so the open page does it at most once a second
function full(key, root) {
  const known = cache.get(key);
  if (known && Date.now() - known.time < 900) return known.data;
  const history = openHistory(root);
  history.recordQuiet();
  const about = describe(root), v = versions(about.hosting), pass = about.hosting?.site?.protected && visitor(root);
  const data = { key, ...about, picturesMade: picturesMade(root), fonts: fontList(root), history: history.view(), settings: settings(root), versions: versionList(root), job: act.job(root), look: lastLook(root, about.hosting), ready: about.steps.chosen ? ready(root, about) : [],
    visitor: pass?.password ? { user: pass.user, password: pass.password } : null, // without the secret link, see /open/
    waiting: { live: v.live === null ? null : history.since(v.live), shared: v.shared === null ? null : history.since(v.shared) } };
  cache.set(key, { time: Date.now(), data });
  return data;
}

const brief = ({ key, name, language, folder, pages, steps, hosting, waiting }) => ({ key, name, language, folder, built: pages.some((p) => p.built), steps, hosting, waiting });

function state(key) {
  const all = projects(), websites = [];
  for (const [k, { root }] of Object.entries(all)) try { websites.push(brief(full(k, root))); } catch (e) { websites.push({ key: k, name: basename(root), folder: root, broken: e.message }); }
  let project = null;
  if (all[key]) try { project = full(key, all[key].root); } catch { /* shown as broken in the list */ }
  const linked = new Set(websites.map((w) => w.hosting?.website_id));
  return { version: VERSION, websites, project, account: connected() ? { since: connectedSince(), websites: others.list?.filter((w) => !linked.has(w.website_id)) ?? null } : null, pictures: { since: picturesSince() }, service: SERVICE };
}

// ---------------------------------------------------------------- What the user can do

const ACTIONS = {
  text: act.text,
  image: act.image,
  readable: act.readable,
  settings: change,
  embed,
  undo: act.undo,
  font: chooseFont,
  googleFont,
  ownFont,
  share: act.shareSite,
  live: (root, data) => act.goLive(root, data),
  protect: act.password,
  mayProtect: async (root) => ({ protect: await mayProtect(root).catch(() => false) }),
  versionSave: act.version.save,
  versionUse: act.version.use,
  versionName: act.version.name,
  versionDelete: act.version.delete,
  refresh: act.look,
  ready: async (root) => ({ points: ready(root), price: readJson(join(root, 'hosting.json'))?.site?.price ?? await publicPrice(), protect: await mayProtect(root).catch(() => false) }),
  compare: async (root) => { await compare(root); },
  folder: (root) => showFolder(root),
  account: async (root) => { const url = await accountPage(root); return { opened: openInBrowser(url) }; },
  zip: (root) => { exportSite(root); return showFolder(join(root, 'export')); },
};

const ACCOUNT = {
  signIn: async () => { const url = await startSignIn(`http://localhost:${port}/connected`); return { url, opened: openInBrowser(url) }; },
  signOut: async () => { others.list = null; await signOut(); },
  websites: async () => { if (connected() && Date.now() - others.at > 30_000) { others.at = Date.now(); others.list = await accountWebsites(); } },
  connectPictures: ({ key }) => connectPictures(key), // Google Gemini, the only way in for the key. No answer ever contains it
  disconnectPictures,
};

const LOOK = { tryColors, readCode, readBox }; // answers while the user is choosing, nothing is saved

/** Files dropped into the dashboard. They are sorted the same way as files from the chat. */
async function receive(root, req, name) {
  const dir = mkdtempSync(join(tmpdir(), 'website-upload-'));
  try {
    const file = join(dir, basename(name.replace(/\\/g, '/')).replace(/^\.+/, '') || 'file');
    if (+(req.headers['content-length'] ?? 0) > 300_000_000) throw new Error('too large');
    await pipeline(req, createWriteStream(file));
    const added = addFiles(root, [file]);
    const fresh = added.filter((f) => f.name && !f.known);
    if (fresh.length) openHistory(root).append({ by: 'user', kind: 'material', label: fresh.map((f) => f.name).join(', ') });
    return { added: added.map(({ from, ...f }) => f) };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

// ---------------------------------------------------------------- HTTP

function json(res, status, data) {
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(JSON.stringify(data));
}

function file(res, base, path, headers = {}) {
  const at = normalize(join(base, path));
  if (!at.startsWith(base + sep) || !existsSync(at) || !statSync(at).isFile()) return json(res, 404, { error: 'not found' });
  const type = TYPES[extname(at).toLowerCase()] ?? 'application/octet-stream';
  res.writeHead(200, { 'content-type': /^text|json|svg/.test(type) ? `${type}; charset=utf-8` : type, 'cache-control': 'no-store', ...headers });
  res.end(readFileSync(at));
}

async function body(req, max) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) { size += chunk.length; if (size > max) throw new Error('too large'); chunks.push(chunk); }
  return size ? JSON.parse(Buffer.concat(chunks).toString()) : {};
}

async function post(req, res, path, query) {
  const [, , area, key, name] = path.split('/'); // /api/account/<action> or /api/w/<key>/<action>
  let result;
  if (area === 'account' && Object.hasOwn(ACCOUNT, key)) result = await ACCOUNT[key](await body(req, 1000));
  else {
    const root = projects()[key]?.root;
    if (area !== 'w' || !root) return json(res, 404, { error: 'not found' });
    if (name === 'material') result = await receive(root, req, query.get('name') ?? 'file');
    else if (name === 'overview') result = { sheets: (await overview(root)).length };
    else if (Object.hasOwn(LOOK, name)) return json(res, 200, LOOK[name](root, await body(req, 1_000_000)));
    else if (Object.hasOwn(ACTIONS, name)) result = await ACTIONS[name](root, await body(req, ['image', 'readable', 'ownFont', 'settings', 'embed'].includes(name) ? 60_000_000 : 20_000));
    else return json(res, 404, { error: 'not found' });
    cache.delete(key);
  }
  return json(res, 200, { ok: result !== false, ...(typeof result === 'object' ? result : {}), state: state(area === 'w' ? key : query.get('w')) });
}

const server = http.createServer(async (req, res) => {
  lastRequest = Date.now();
  try {
    // Only this computer and only our own page: blocks DNS rebinding and other websites
    const { host, origin } = req.headers, outside = host === `127.0.0.1:${port}`;
    if (!outside && host !== `localhost:${port}`) return json(res, 403, { error: 'forbidden' });
    if (origin && origin !== `http://${host}`) return json(res, 403, { error: 'forbidden' });
    const url = new URL(req.url, 'http://localhost');
    const path = decodeURIComponent(url.pathname);
    // Code of others only runs at the second address, for the browser a stranger that cannot use the dashboard: pages in embeds/, and the website in its own window with the user's code for <head>
    if (outside && !/^\/w\/[^/]+\/(site|version\/\d+)\//.test(path)) { res.writeHead(302, { location: `http://localhost:${port}/` }); return res.end(); }
    if (/^(?:cross|same)-site$/.test(req.headers['sec-fetch-site'] ?? '') && path.startsWith('/api/')) return json(res, 403, { error: 'forbidden' });
    // Every page in a folder of the website, not only "embeds": the disk also finds it as "Embeds" or "x/../embeds"
    if (!outside && /^\/w\/[^/]+\/(site|version\/\d+)\/.*[/\\].*\.html$/i.test(path)) { res.writeHead(302, { location: `http://127.0.0.1:${port}${url.pathname}` }); return res.end(); }

    if (path === '/api/about') return json(res, 200, { build: BUILD, watched: Date.now() - lastPage < 6000, busy: act.busy() });
    if (path === '/api/state') { if (!url.searchParams.has('quiet')) lastPage = Date.now(); return json(res, 200, state(url.searchParams.get('w'))); }
    if (path.startsWith('/api/')) return req.method === 'POST' ? await post(req, res, path, url.searchParams) : json(res, 405, { error: 'not allowed' });
    const opened = path.match(/^\/open\/([^/]+)$/)?.[1], place = projects()[opened]?.root;
    if (place) { // a protected website, without typing the password. The secret link never stands in the page, where it could be copied by mistake
      if (!visitor(place)) await refresh(place).catch(() => {});
      const to = visitor(place)?.open ?? readJson(join(place, 'hosting.json'))?.site?.live?.url;
      if (!/^https?:\/\//.test(to ?? '')) return json(res, 404, { error: 'not found' });
      res.writeHead(302, { location: to, 'cache-control': 'no-store' });
      return res.end();
    }
    if (path === '/connected') {
      const ok = await finishSignIn(url.searchParams).catch(() => false);
      others.at = 0;
      res.writeHead(302, { location: ok ? '/connected.html' : '/connected.html#no' });
      return res.end();
    }

    const website = path.match(/^\/w\/([^/]+)\/(site|draft|design|material|original|version\/\d+)\/(.*)$/);
    if (website) {
      const [, key, place, rest] = website, saved = place.match(/^version\/(\d+)/)?.[1], area = saved ? 'site' : place;
      const project = projects()[key]?.root, root = project && saved ? versionDir(project, saved) : project; // a version has the same folders, also its own fonts
      if (!root) return json(res, 404, { error: 'not found' });
      const shared = rest.match(/(?:^|\/)(fonts(?:\.css$|\/.*))/); // the website gets its own copy when it is packed
      if (shared && area !== 'material') {
        if (shared[1] !== 'fonts.css') return file(res, ...fontPlace(root, shared[1]));
        res.writeHead(200, { 'content-type': 'text/css; charset=utf-8', 'cache-control': 'no-store' });
        return res.end(fontsCss(root));
      }
      // Files of others, an old website for example, must not be able to use this server
      if (area === 'material') return file(res, join(root, 'material'), rest, { 'content-security-policy': 'sandbox' });
      if (area === 'original') return file(res, join(root, 'history', 'originals'), rest);
      if (area === 'draft') {
        // /draft/<id>.<colours>.<fonts>/<file>: the mix lives in the path, so relative links in the page keep working
        const m = rest.match(/^([a-z])\.([a-z])\.([a-z])\/(.*)$/);
        if (!m) return json(res, 404, { error: 'not found' });
        const [, id, colors, fonts, name] = m;
        if (name === 'tokens.css') { res.writeHead(200, { 'content-type': 'text/css', 'cache-control': 'no-store' }); return res.end(mixedCss(root, id, colors, fonts)); }
        return file(res, join(root, 'drafts', id), name || 'index.html', NO_FORMS);
      }
      if (area === 'design' && /\.html$/i.test(rest) && rest !== 'components.html') return json(res, 404, { error: 'not found' }); // the user's code for <head> must not run here
      const page = rest || 'index.html';
      if (outside && /^[\w-]+\.html$/.test(page) && existsSync(join(root, 'site', page))) {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', ...NO_FORMS });
        return res.end(withHead(root, page, readFileSync(join(root, 'site', page), 'utf8')));
      }
      return file(res, join(root, area), page, NO_FORMS);
    }
    if (path === '/fonts.css' || path.startsWith('/fonts/')) return file(res, APP, path.slice(1));
    if (path.startsWith('/frame/')) return file(res, join(APP, 'frame'), path.slice(7));
    return file(res, join(APP, 'public'), path === '/' ? 'index.html' : path.slice(1), { 'content-security-policy': "frame-ancestors 'none'" }); // nobody puts the dashboard into a frame and catches clicks for it
  } catch (e) {
    if (!res.headersSent) json(res, 400, { error: e.message }); else res.end();
  }
});

function listen(at) {
  server.once('error', (e) => { if (e.code === 'EADDRINUSE' && at < FIRST_PORT + 50) listen(at + 1); else throw e; });
  server.listen(at, '127.0.0.1', () => {
    ({ port } = server.address());
    keep('server.json', { port, pid: process.pid });
    setInterval(() => { if (Date.now() - lastRequest > IDLE_HOURS * 3_600_000 && !act.busy()) process.exit(0); }, 60_000);
  });
}
process.on('exit', () => { if (homeFile('server.json')?.pid === process.pid) keep('server.json', null); });
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => process.exit(0));
listen(FIRST_PORT);
