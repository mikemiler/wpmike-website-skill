// Real pictures from Google Gemini, on the user's own key and credit. The key comes only from the field in the dashboard, is kept in the home folder
// like the sign-in, and is never printed: not in a log, not in an error of Google, not in a file of the website.
import { randomUUID } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { NO_CHROME, findChrome } from './chrome.mjs';
import { HOME, homeFile, keep } from './home.mjs';
import { inTemp, makePhoto } from './photo.mjs';

const GOOGLE = process.env.WPMIKE_GEMINI_URL ?? 'https://generativelanguage.googleapis.com/v1beta'; // the variable is for tests
/** Best first, with the price of one picture in US cents. The first one that Google offers for this key is used. */
const MODELS = { 'gemini-nano-banana-3': { '1K': 3, '2K': 5 }, 'gemini-nano-banana-2.1': { '1K': 3, '2K': 5 }, 'gemini-3.1-flash-image': { '1K': 7, '2K': 10 }, 'gemini-3-pro-image': { '1K': 13, '2K': 13 } };
const RATIOS = ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9'];
const LIMIT = 40; // pictures per website, then the user is asked

const FIELD = 'the dashboard, page "Material", "Real pictures" (German: "Echte Bilder")';
/** What the agent reads. The dashboard gets only the short codes and has its own words for the user. */
const SAY = {
  'gemini none': `No picture service is connected. The user can connect Google Gemini in ${FIELD}. Offer it once at most, then go on with the other sources in: guide pictures`,
  'gemini key': `Google does not accept the key. Tell the user: open ${FIELD}, disconnect and paste a new key, a brand-new one may need a minute. Never ask for the key in the chat. Go on without generated pictures meanwhile.`,
  'gemini credit': 'The credit at Google is used up, nothing was charged for this picture. Tell the user: top it up at https://aistudio.google.com/apikey (billing), then say so here. Go on without generated pictures meanwhile.',
  'gemini limit': 'Google refused this picture: too many in a short time, or billing is not set up for this key yet. Wait a minute and try once more, one picture at a time. If it happens again tell the user: open https://aistudio.google.com/apikey, click "Set up billing" next to the key and load credit (usually from 5 dollars), then say so here.',
  'gemini busy': 'Google cannot answer at the moment. Try once more in a minute, then go on without generated pictures and tell the user that you will add them later.',
  'gemini offline': 'No connection to Google. Is the computer online? In ChatGPT this program has to run outside of the sandbox.',
  'gemini model': 'Google offers no picture model for this key. Tell the user: make a new key at https://aistudio.google.com/apikey and paste it into the field in the dashboard.',
};
const problem = (code) => Object.assign(new Error(SAY[code]), { code });

const known = () => homeFile('gemini.json');
export const picturesSince = () => known()?.since ?? null;
export const disconnectPictures = () => rmSync(join(HOME, 'gemini.json'), { force: true });

async function google(key, path, options = {}) {
  let res, data;
  try {
    res = await fetch(`${GOOGLE}/${path}`, { redirect: 'error', signal: AbortSignal.timeout(options.body ? 300_000 : 20_000), ...options, headers: { 'x-goog-api-key': key, ...options.headers } });
    data = await res.json().catch(() => ({}));
  } catch (e) { throw e.name === 'TimeoutError' ? Object.assign(problem('gemini busy'), { late: true }) : problem('gemini offline'); }
  if (res.ok) return data;
  const { code, message = '' } = data.error ?? {}, text = `${code} ${message}`;
  if (blocked(text)) throw new Error(blocked(text));
  if (res.status === 402 || /payment_required/i.test(text)) throw problem('gemini credit');
  if (res.status === 401 || ([400, 403].includes(res.status) && (!options.body || /api.?key/i.test(text)))) throw problem('gemini key');
  if ([403, 429].includes(res.status)) throw problem('gemini limit');
  if (res.status >= 500) throw problem('gemini busy');
  throw new Error(`Google did not accept this: ${message.replaceAll(key, '...').slice(0, 300) || `HTTP ${res.status}`}`);
}

/** Google made no picture because of its content. null when that is not the reason. */
function blocked(text) {
  const reason = text.match(/image_safety|image_prohibited_content|image_recitation|no_image/i)?.[0].toLowerCase();
  return reason ? `Google made no picture of this description (${reason}). The user does not have to do anything. ${reason === 'image_recitation' ? 'It came too close to an existing work: leave out names of artists, brands and places.' : 'Describe it once more in other words: only things, material and light, no children, no bare skin, no injuries, no real persons, no brands.'} If it fails again, choose another motif.` : null;
}

/** The best picture model for this key. Costs nothing, so it is also the test of a new key. */
async function model(key) {
  const { models = [] } = await google(key, 'models?pageSize=1000');
  const best = Object.keys(MODELS).find((name) => models.some((m) => m.name === `models/${name}`));
  if (!best) throw problem('gemini model');
  return best;
}

/** Called by the dashboard with what the user pasted. */
export async function connectPictures(value) {
  const key = String(value ?? '').trim();
  try {
    if (!/^[\w.-]{20,300}$/.test(key)) throw problem('gemini key');
    await model(key);
  } catch (e) { throw new Error(e.code ?? 'gemini busy'); }
  keep('gemini.json', { key, since: new Date().toISOString() });
}

// One line per picture, written before the picture is ordered, so that several orders at the same time count too
const book = (root) => join(root, 'history', 'pictures.log');
function orders(root) {
  const lines = existsSync(book(root)) ? readFileSync(book(root), 'utf8').split('\n') : [], failed = new Set(lines.filter((l) => l.startsWith('failed ')).map((l) => l.split(' ')[1]));
  return lines.filter((l) => l.startsWith('order ')).map((l) => l.split(' ')[1]).filter((id) => !failed.has(id));
}
export const picturesMade = (root) => orders(root).length;

/** target: site/images/x.webp or drafts/a/images/x.webp. like: a picture whose style is taken over, or that is changed as described. Returns a line for the agent. */
export async function makePicture(root, { text, target, ratio = '3:2', size = '1K', like, more }) {
  const file = relative(root, resolve(root, target ?? '')).split(sep).join('/'), [, area, draft, name] = file.match(/^(site|drafts\/([a-z]))\/(?:[\w-]+\/)*([\w-]+)\.webp$/) ?? [];
  if (!text?.trim() || !area) throw new Error('Usage: image "<description in English>" <site/images/name.webp | drafts/a/images/name.webp> [--ratio 3:2] [--like <picture>] [--size 2K]');
  if (!RATIOS.includes(ratio)) throw new Error(`--ratio is one of ${RATIOS.join(', ')}`);
  if (!['1K', '2K'].includes(size)) throw new Error('--size is 1K (about 1250 px wide) or 2K (about 2500 px, for pictures wider than half of the page)');
  if (like && !existsSync(resolve(root, like))) throw new Error(`No file ${like}`);
  if (!findChrome()) throw new Error(NO_CHROME); // before anything costs money
  const key = known()?.key;
  if (!key) throw problem('gemini none');

  const id = randomUUID(), note = (word) => { mkdirSync(join(root, 'history'), { recursive: true }); appendFileSync(book(root), `${word} ${id} ${file}\n`); };
  let paid = false;
  note('order');
  try {
    if (!more && orders(root).indexOf(id) >= LIMIT) throw new Error(`This website already has ${LIMIT} generated pictures. Each one costs the user money: tell them how many there are, what you still need and about what it costs, and ask. After a yes add --more to the command, and ask again after 20 more.`);
    return await inTemp(async (dir) => {
      const input = [{ type: 'text', text }];
      if (like) { // smaller, and without the place and device a phone stores in a photo
        const copy = join(dir, 'like.webp');
        await makePhoto(resolve(root, like), copy);
        input.push({ type: 'image', mime_type: 'image/webp', data: readFileSync(copy).toString('base64') });
      }
      const best = await model(key);
      const answer = await google(key, 'interactions', { method: 'POST', headers: { 'content-type': 'application/json', 'api-revision': '2026-05-20' },
        body: JSON.stringify({ model: best, store: false, input, response_format: { type: 'image', mime_type: 'image/jpeg', aspect_ratio: ratio, image_size: size } }) });
      const picture = (answer.steps ?? []).filter((s) => s.type === 'model_output').flatMap((s) => s.content ?? []).findLast((c) => c.type === 'image' && c.data);
      if (!picture) throw new Error(blocked(JSON.stringify(answer)) ?? blocked('no_image'));
      paid = true;
      const raw = join(dir, picture.mime_type === 'image/png' ? 'picture.png' : 'picture.jpg');
      writeFileSync(raw, Buffer.from(picture.data, 'base64'));
      const { width, height, kb } = await makePhoto(raw, resolve(root, file), size === '2K' ? 2000 : 1600);
      const words = join('design', 'pictures', `${draft ? `${draft}-` : ''}${name}.txt`);
      mkdirSync(join(root, 'design', 'pictures'), { recursive: true });
      writeFileSync(join(root, words), `${file} --ratio ${ratio} --size ${size}${like ? ` --like ${like}` : ''}\n\n${text.trim()}\n`);
      return `${file}: width="${width}" height="${height}", ${kb} KB, ${best}, about ${MODELS[best][size]} US cents. Picture ${picturesMade(root)} of this website.\nLook at it now, hands, tools and proportions first. The description is kept in ${words}`;
    });
  } catch (e) { if (!paid && !e.late) note('failed'); throw e; } // after a timeout Google may have charged it
}
