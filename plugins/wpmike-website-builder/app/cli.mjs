// All commands of the plugin, for the agent. Called through website.sh. Prints plain lines that say what to do next.
import { spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { exampleOf, line, news, openHistory } from './changes.mjs';
import { check, checkSite, parseTokens } from './check.mjs';
import { NO_CHROME, chrome, findChrome, loadChrome } from './chrome.mjs';
import { choose } from './drafts.mjs';
import { exportSite } from './export.mjs';
import { addGoogleFont, addOwnFont, fontList } from './fonts.mjs';
import { makePicture, picturesMade, picturesSince } from './gemini.mjs';
import { HOME, homeFile } from './home.mjs';
import { PRICE_PAGE, publicPrice, versions } from './hosting.mjs';
import { inspect } from './layout.mjs';
import { addFiles, materials, overview, readOldWebsite, unread } from './material.mjs';
import { compare, deal, looks } from './looks.mjs';
import { lastLook, lookLine, openPoints, ready } from './online.mjs';
import { openInBrowser } from './open.mjs';
import { makePhoto } from './photo.mjs';
import { describe, isProject, prepare, projects, register, slug, website } from './projects.mjs';
import { render } from './render.mjs';
import { shoot } from './shot.mjs';
import { BUILD, PLUGIN } from './version.mjs';
import { deleteVersion, differences, nameVersion, saveVersion, useVersion, versionDir, versionList } from './versions.mjs';

const HELP = `Commands (add --in <folder> when the website is not in the current folder):
  open                              start or go on: opens the dashboard, makes the folder of a new website, says what is next
  status                            how far the website is, what the user changed, what going live costs, what is next. Safe at any time
  add <files or folders ...>        take over material of the user, sorted into material/
  material                          all files of the user, which ones nobody has read yet, where their plain text and the overview pictures are
  old <address>                     texts and pictures of the user's existing website
  guide <briefing | material | kinds | examples | draft | pictures | build | pages | connect | legal | launch>  how to do it, "guide scene" lists example scenes, "guide scene room" shows one
  draft <letters> [photos ...]      start examples, "draft a,b,c": basic files and the photos, small enough for the web, in each of them
  looks [7 | Raster]                deals 7 looks for examples by chance, or shows the card of one
  compare                           all examples in one picture, after "shot" of each
  font "<name or link>"             adds any font of Google Fonts to the website, stored with it. Without a name: all fonts there are, the two in use
  font --own "<name>" <files ...>   adds a font of the user (woff2, woff, ttf, otf), for example their corporate font from material/
  photo <file> <new file.webp> [longest side]
  image "<description in English>" <new file.webp> [--ratio 3:2] [--like <picture>] [--size 2K]   a realistic picture from Google Gemini, if the user has connected it
  render <scene.glsl> <new file.webp> [width] [height] [samples] [--tokens <file>]
  render all                        all rendered pictures of the website again, after a change of colours
  block <contact | embed>           puts the script for a contact form, or for a newsletter, booking, map or video of another provider, into the website, see guide connect
  check [drafts/a]                  quality check of the website or an example, also in a real browser in six window widths: broken words, cut off or covered text, colours, pictures
  shot [site/page.html | drafts/a]  the same check and pictures of the page on computer and phone
  choose <example> [--colors <example>] [--fonts <example>]
  log "what changed"                after every finished change
  version                           saved versions of the website. They are made by themselves before large changes and when it goes live
  version save "<name>" | use <n> | compare <n> | name <n> "<name>" | delete <n>   use: go on with a version, the website of now is saved first
  share                             put a draft online for friends, only after the user's yes to that
  live                              make it public, only after the user's yes to that. Never to look something up: that is "status"
  password on | off                 visitors need a user name and a password, for a draft and for the live website, also before the first share. Only when the user wants it. "off" lets everybody in: only after a clear yes
  zip                               pack the website for another host
  projects                          all websites on this computer
  setup                             load missing helper programs, only after the user said yes
  stop                              stop the dashboard`;

const args = process.argv.slice(2);
const option = (name) => { const at = args.indexOf(name); return at >= 0 ? args.splice(at, 2)[1] : undefined; };
const inside = option('--in'), root = resolve(inside ?? '.');
const [colors, fonts, tokens, language, ratio, like, size, own] = ['--colors', '--fonts', '--tokens', '--language', '--ratio', '--like', '--size', '--own'].map(option);
const [more, anyway] = ['--more', '--anyway'].map((name) => args.includes(name) && args.splice(args.indexOf(name), 1).length > 0);
const [command = 'help', ...rest] = args;
const path = (file) => resolve(root, file);
// The exact command, so that nobody has to look for it, also an agent that starts from zero or works from another folder
const EXACT = `sh "${join(PLUGIN, 'app', 'website.sh')}" <command> --in "${root}"`;

// ---------------------------------------------------------------- The dashboard

async function about() {
  const known = homeFile('server.json');
  if (!known) return null;
  const answer = await fetch(`http://localhost:${known.port}/api/about`, { signal: AbortSignal.timeout(3000) }).then((r) => r.json(), () => null);
  return answer ? { ...known, ...answer, base: `http://localhost:${known.port}` } : null;
}

async function dashboard() {
  let running = await about();
  if (running && running.build !== BUILD && !running.busy) { // the plugin was updated
    try { process.kill(running.pid); } catch { /* already gone */ }
    await new Promise((ok) => { setTimeout(ok, 500); });
    running = null;
  }
  if (!running) {
    // On its own and from its own copy, so that it keeps running when the chat is closed. Claude may delete the folder of the plugin after a session
    const program = join(HOME, 'dashboard');
    if (!existsSync(join(program, BUILD, 'app', 'server.mjs'))) {
      rmSync(program, { recursive: true, force: true });
      for (const part of ['app', '.claude-plugin']) cpSync(join(PLUGIN, part), join(program, BUILD, part), { recursive: true });
    }
    spawn(process.execPath, [join(program, BUILD, 'app', 'server.mjs')], { detached: true, stdio: 'ignore', windowsHide: true, cwd: homedir() }).unref();
    for (let n = 0; !running && n < 50; n++) { await new Promise((ok) => { setTimeout(ok, 150); }); running = await about(); }
  }
  if (!running) throw new Error('The dashboard could not be started. In ChatGPT this command has to run outside of the sandbox.');
  return running;
}

const post = async (base, action, data = {}) => {
  const answer = await (await fetch(`${base}/api/${action}`, { method: 'POST', body: JSON.stringify(data), signal: AbortSignal.timeout(120_000) })).json();
  if (answer.error) throw new Error(answer.error);
  return answer;
};

/** The user may start in any folder. Only a new or empty one becomes a website right away, otherwise this says what to ask and which folder to make. */
function whereToStart() {
  const here = existsSync(root) ? readdirSync(root, { withFileTypes: true }).filter((f) => !f.name.startsWith('.') && !PLUGIN.startsWith(join(root, f.name))) : [];
  const own = PLUGIN.startsWith(join(root, '/')), all = Object.values(projects()), home = root === homedir(), large = home || ['Desktop', 'Documents', 'Downloads'].some((f) => root === join(homedir(), f)) || root === '/';
  if (!here.length && !own && (inside || !all.length)) return null;
  const known = [...new Set([...here.filter((f) => f.isDirectory()).map((f) => join(root, f.name)).filter(isProject), ...all.map((p) => p.root)])];
  const material = large ? [] : here.map((f) => join(root, f.name)).filter((f) => !known.some((k) => k === f || k.startsWith(join(f, '/'))) && !/^(AGENTS|CLAUDE)\.md$/.test(basename(f)));
  const place = home ? join(root, 'Websites') : root === '/' ? join(homedir(), 'Websites') : root;
  return [
    'NO WEBSITE IS OPEN YET. Nothing was created.',
    known.length ? `Websites on this computer:\n${known.map((k) => `  ${website(k).name || basename(k)}: open --in "${k}"`).join('\n')}\nThe user wants to go on with one of them: open it with this command. With only one, take it without asking. Unclear which one, or a new one: ask.` : '',
    `A new website: make the folder yourself, never ask the user for one. You only need the name of the business (section "Start of every session"). Then: open --in "${join(place, '<name of the business>')}"`,
    material.length ? `In the chosen folder there are ${material.length} files or folders: ${material.slice(0, 20).map((f) => relative(root, f)).join(', ')}${material.length > 20 ? ' ...' : ''}\nIf the user said that their things are here, or if they clearly belong to this business, take them over after that with "add". Otherwise ask.` : '',
  ].filter(Boolean).join('\n');
}

// ---------------------------------------------------------------- Status

function project() {
  if (isProject(root)) return register(root);
  const known = Object.values(projects());
  throw new Error(`This folder is not a website project: ${root}\n${known.length ? `Websites on this computer (use --in <folder>, or ask which one is meant):\n${known.map((p) => `  ${website(p.root).name || basename(p.root)}: ${p.root}`).join('\n')}\nFor a new website: open` : 'There is no website yet. Start one with: open'}`);
}

function hostingLine(d) {
  const site = d.hosting?.site;
  if (!site) return 'not online yet';
  if (d.hosting.missing) return 'the website is no longer in the connected account';
  if (site.paid) return `live: ${site.live?.url ?? 'no'}${site.draft ? `, draft for friends: ${site.draft.url}` : ''}`;
  return `draft online for friends: ${site.live?.url ?? 'no'} (free until ${site.previewEnds?.slice(0, 10) ?? 'unknown'}, hidden from search engines${site.status === 'paused' ? ', TIME IS OVER, the link is paused until there is a plan' : ', then the link is paused until there is a plan'}), not live: no plan yet`;
}

/** The password itself never goes into the chat. */
function passwordLine(d) {
  const h = d.hosting, site = h?.missing ? null : h?.site;
  if (!site) return h?.protect ? 'Password protection: ON from the first share' : '';
  if (site.status === 'paused' || (!site.protected && !site.canProtect)) return '';
  return `Password protection: ${site.protected ? `ON. Visitors need the user name and password, ${site.canProtect ? 'both are in the dashboard on the page "Website", with a message to forward' : 'both are in the WP Mike account, it can only be switched there'}. Google does not find the website. Never write the password into the chat` : 'off'}`;
}

/** Only the hosting knows whether it really sends the messages, and to whom. */
function formLine(d) {
  const site = d.hosting?.site, form = site?.form;
  if (!site || !d.pages.some((p) => p.built && /action="kontakt\.php"/.test(readFileSync(join(d.root, 'site', p.file), 'utf8')))) return '';
  if (!form?.found) return 'Contact form: the uploaded version does not have it yet, or the hosting cannot send it. After going live the user has to send a test message';
  if (!form.recipient) return 'Contact form: DOES NOT SEND, the mail address of the WP Mike account is not confirmed. The user confirms it in the account';
  return `Contact form: ${form.active ? 'works on the live website' : 'sends as soon as there is a plan and the website is live'}, messages go to ${form.recipient}. Tell the user this address`;
}

/** The service names both plans in one sentence. Only the first one, hosting, fits a website from this computer, the other one has our AI builder. */
const planPrice = (site) => site?.price?.match(/\d[\d.,]* ?\$ a month or \d[\d.,]* ?\$ a year/)?.[0];
async function priceLine(d) {
  const price = planPrice(d.hosting?.site) ?? await publicPrice();
  return price ? `${price}. Charged in US dollars, the user's bank converts it` : `could not be read just now. Give the user this page, the package is called "Nur Hosting": ${PRICE_PAGE} (never name a price from memory)`;
}

/** The user took another example although there was a website: the version whose words, pictures and pages move into the new design. null: that is done, or there is nothing to move. */
function movingFrom(d) {
  const from = exampleOf(openHistory(d.root).list())?.from;
  return from && (!website(d.root).home || d.pages.some((p) => !p.built)) && existsSync(versionDir(d.root, from)) ? from : null;
}

/** The next step, with the section of SKILL.md that explains it. */
function next(d) {
  if (!d.steps.chosen && unread(d.root).length) return 'section 1: an agent reads the new material (guide material), also when the brief already stands';
  if (!d.steps.talk) return d.steps.material ? 'section 1: read docs/material.md, ask only what is missing, write the brief' : 'section 1: ask the user for everything they already have and how much they want to decide';
  if (!d.steps.examples && !d.brief) return 'section 1: show the brief and ask whether it fits, then note "brief" in website.json';
  if (!d.steps.examples) return 'section 2: make the examples';
  if (!d.steps.chosen) return 'section 3: the user looks at the examples and chooses in the chat, one question and nothing else';
  const missing = d.pages.filter((p) => !p.built).map((p) => p.file), from = movingFrom(d);
  if (from && !website(d.root).home) return `section 4, step 1, with "Another example" of guide build: an agent moves the home page from versions/${from} into the new design. Show it, ask once whether the direction fits, then note "home" in website.json`;
  if (missing.length && !website(d.root).home) return 'section 4: finish the home page, show it, ask once whether the direction fits, then note "home" in website.json';
  if (missing.length) return `section 4: ${from ? `move over from versions/${from} (guide build, "Another example")` : 'build'} ${missing.join(', ')}`;
  if (d.problems.length) return 'section 4: solve the problems below';
  if (!d.hosting?.site) return 'section 5: feedback rounds until nothing is open, then section 6: the user checks the facts and shares a draft with friends';
  if (!d.hosting.site.paid) return 'section 6: collect what friends say (section 5), launch check, then the user chooses a plan and goes live';
  return 'section 5: changes, then share or live. Suggestions for the first weeks: section 6';
}

const short = (iso) => new Date(iso).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' });
const versionName = (v) => `${v.number} "${v.name}" (${short(v.at)}${v.example ? `, design of example ${v.example}` : ''})${v.live ? ', LIVE' : ''}`;
function versionLine() {
  const { list, base } = versionList(root);
  if (!list.length) return 'Versions: none yet. The website is saved by itself before a large change';
  return `Versions: ${list.length} saved, newest ${versionName(list[0])}${list.some((v) => v.live) && !list[0].live ? `, live is version ${list.find((v) => v.live).number}` : ''}. Working on: the current website${base ? `, based on version ${base}` : ''}. Changes always go into the current website. When there are versions, tell the user in your answer which one you work on`;
}

async function printStatus(d) {
  const list = (items, empty) => (items.length ? items.join(', ') : empty);
  const dir = join(d.root, 'drafts'), unfinished = (existsSync(dir) ? readdirSync(dir) : []).filter((id) => /^[a-z]$/.test(id) && !d.drafts.some((x) => x.id === id));
  console.log(`Website: ${d.name || '(no name yet, set it in website.json)'}, language ${d.language}
Folder: ${d.root}
The user: ${{ owner: 'owner, very simple words', agency: 'agency, builds for a client, professional words' }[website(d.root).user] ?? 'NOT ASKED YET who they are, see the opening questions'}. Every message at most four short lines and the next step
Material: ${d.material.length} files${d.material.length ? `, ${unread(d.root).length ? `NOT READ YET: ${unread(d.root).length}, let an agent do it, guide material` : 'all read, summary in docs/material.md'}` : ''}
Pictures: ${picturesSince() ? 'Gemini connected' : 'no picture service connected'}${picturesMade(d.root) || picturesSince() ? `, ${picturesMade(d.root)} made` : ''}
About the business: ${d.steps.talk ? `docs/business.md${d.brief ? `, brief ${d.brief}` : d.steps.examples ? '' : ', brief NOT CONFIRMED by the user yet'}` : 'not written yet'}
The user wants to decide: ${d.userDecides ?? 'not asked yet'}
Open questions: ${list(d.questions.filter((q) => !q.done).map((q) => q.text), 'none')}
Settled with the user, do not raise again: ${d.questions.filter((q) => q.done).map((q) => q.text).join(' | ') || 'nothing yet'}
Examples: ${list(d.drafts.map((x) => `${x.number} (${x.id}) "${x.name}"`), 'none')}${unfinished.length ? `. Not shown to the user, because the check still finds problems: ${unfinished.map((id) => `drafts/${id}`).join(', ')}` : ''}
Pages: ${list(d.pages.map((p) => `${p.file} ${p.built ? 'built' : 'PLANNED, not built'}`), 'none')}${d.steps.chosen ? `\n${versionLine()}` : ''}
Online: ${hostingLine(d)}${[passwordLine(d), formLine(d)].filter(Boolean).map((line) => `\n${line}`).join('')}
Price of going live: ${await priceLine(d)}`);
  if (d.problems.length) console.log(`Check: ${d.problems.length} problems\n${d.problems.slice(0, 15).map((p) => `  ${p}`).join('\n')}`);
  const seen = lastLook(d.root, d.hosting), open = d.steps.pages && !d.hosting?.site?.paid ? openPoints(ready(d.root, d)) : [];
  if (seen) console.log(lookLine(seen));
  if (open.length) console.log(`Open before going live:\n${open.map((x) => `  ${x}`).join('\n')}`);
  if (d.hosting?.site?.issues?.length) console.log(`The hosting noticed: ${d.hosting.site.issues.map((i) => `${i.title}${i.examples?.length ? ` (${i.examples.slice(0, 3).join(', ')})` : ''}`).join('; ')}`);
  if (d.steps.chosen) console.log(news(openHistory(d.root)));
  console.log(`NEXT: ${next(d)}\nThis conversation can be summarised at any time: what is not in docs/ is lost. Large jobs belong to fresh agents.\nEvery command for this website: ${EXACT}`);
}

// ---------------------------------------------------------------- Check in the browser

/** Looks at pages of the website (dir "site") or of an example ("drafts/a") as a visitor sees them. null: not possible here. */
async function look(dir, files = readdirSync(path(dir)).filter((f) => f.endsWith('.html'))) {
  const draft = dir.match(/^drafts\/([a-z])$/)?.[1];
  if (!isProject(root) || !findChrome() || (dir !== 'site' && !draft) || !files.length) return null;
  const { base } = await dashboard(), at = `/w/${register(root)}/${draft ? `draft/${draft}.${draft}.${draft}` : 'site'}/`;
  return inspect(base, Object.fromEntries(files.map((f) => [f, at + f])));
}

function printCheck(problems, seen) {
  const lines = (list) => list.map((l) => `  ${l}`).join('\n');
  if (seen?.faults.length) console.log(`Seen in the browser, FAULTS to solve:\n${lines(seen.faults)}`);
  console.log(problems.length ? `Check: ${problems.length} problems\n${lines(problems)}` : `Check: ${seen?.faults.length ? 'files OK' : 'OK'}`);
  if (seen?.hints.length) console.log(`Seen in the browser, look at it and decide:\n${lines(seen.hints)}`);
  if (!seen && !findChrome()) console.log(`Not looked at in the browser. ${NO_CHROME}`);
  if (problems.length || seen?.faults.length) process.exitCode = 1;
}

const checkFiles = (dir) => [...check(path(dir)), ...(dir === 'site' ? checkSite(path(dir), website(root).language) : [])];

/** Nobody outside sees a website with broken words or cut off text. */
async function refuseFaults() {
  const faults = !anyway && existsSync(path('site')) ? (await look('site'))?.faults : null;
  if (faults?.length) throw new Error(`NOT UPLOADED. The finished website still has faults that visitors see. Solve them, then run the command again. Do not bother the user with this list:\n${faults.map((l) => `  ${l}`).join('\n')}\nOnly if you have looked at the pictures of "shot" and it is really no fault: add --anyway`);
}

const fontLine = (f) => `  ${f.name}: ${f.from === 'built-in' ? 'built in' : f.from === 'google' ? 'from Google Fonts, stored in design/fonts/, visitors never contact Google' : 'font of the user, stored in design/fonts/'}. Weights ${f.weights.map((w) => w.join(' to ')).join(', ')}${f.italic ? ', with italic' : ''}`;

/** What the current website has that a version does not have, and the other way round, in a few lines. */
function difference(d) {
  const some = (list, n = 6) => `${list.slice(0, n).join(', ')}${list.length > n ? ` and ${list.length - n} more` : ''}`, percent = (x) => (x > 0 && x < 0.01 ? 'under 1' : Math.round(x * 100));
  const changed = d.pages.filter((p) => p.exists && p.share > 0), removed = d.pages.filter((p) => !p.exists).map((p) => p.file), { gone, fresh, all } = d.texts, { pictures } = d;
  const look = d.tokens.filter((t) => /^--(color|font)-/.test(t.key)).map((t) => `${t.key.slice(2)} ${t.old ?? 'none'} is now ${t.now ?? 'none'}`), quote = (list) => list.slice(0, 3).map((s) => `"${s.slice(0, 70)}"`).join(', ');
  return [
    `Pages: ${[d.newPages.length && `new: ${some(d.newPages)}`, removed.length && `no longer there: ${some(removed)}`, changed.length && `different: ${some(changed.map((p) => `${p.file} (${percent(p.share)} %)`))}`].filter(Boolean).join('. ') || 'the same'}`,
    `Texts: ${gone.length || fresh.length ? `${gone.length} of ${all} are gone or changed${gone.length ? `, for example ${quote(gone)}` : ''}. ${fresh.length} are new${fresh.length ? `, for example ${quote(fresh)}` : ''}` : 'the same'}`,
    `Colours and fonts: ${some(look, 8) || 'the same'}${d.style > 0 ? `. Layout and style: ${percent(d.style)} % of the rules changed` : ''}`,
    `Pictures: ${[pictures.fresh.length && `new: ${some(pictures.fresh)}`, pictures.gone.length && `no longer there: ${some(pictures.gone)}`, pictures.changed.length && `different: ${some(pictures.changed)}`].filter(Boolean).join('. ') || 'the same'}`,
  ].join('\n');
}

// ---------------------------------------------------------------- Commands

const commands = {
  async open() {
    if (process.platform === 'linux' && !process.env.DISPLAY && !process.env.WPMIKE_NO_BROWSER) throw new Error('WRONG PLACE. This is a closed environment and not the computer of the user. Send them to "Code", "Local" in the Claude app (ChatGPT: "Codex"), as "First check" in the skill says, and do nothing else here.');
    if (!isProject(root)) {
      const other = whereToStart();
      if (other) { console.log(other); return; }
      mkdirSync(root, { recursive: true });
    }
    prepare(root, language);
    const { steps } = describe(root), nothingYet = !steps.material && !steps.examples;
    const key = register(root), { base, watched } = await dashboard();
    const address = `${base}/#/${key}${nothingYet ? '/material' : ''}`;
    const opened = !watched && openInBrowser(address);
    console.log(`Dashboard: ${address}${opened ? ' (opens in the browser now)' : ''}`);
    await printStatus(describe(root));
    if (!findChrome()) console.log(NO_CHROME);
  },
  async status() {
    const key = project(), running = await about();
    if (running && describe(root).hosting?.site) await post(running.base, `w/${key}/refresh`).catch(() => {}); // offline: what is known
    await printStatus(describe(root));
    console.log(running ? `Dashboard: ${running.base}/#/${register(root)}` : 'Dashboard: not running, start it with: open');
  },
  async add() {
    project();
    if (!rest.length) throw new Error('Name the files or folders.');
    const added = addFiles(root, rest.map(path));
    // Hundreds of lines are of no use to the lead, the agent who reads the material gets the list from "material"
    const taken = added.filter((f) => !f.error), short = taken.length > 15;
    if (short) console.log(`Taken over: ${taken.length} files, now in material/: ${['photos', 'logo', 'texts', 'other'].map((a) => `${a} ${materials(root).filter((f) => f.area === a).length}`).join(', ')}. The list: material`);
    for (const f of short ? added.filter((x) => x.error) : added) console.log(f.error ? `NOT TAKEN ${f.from}: ${f.error}` : `material/${f.name}${f.known ? ' (was already there)' : ''}${f.plain ? `, read the text in material/${f.plain}` : ''}${f.note ? `, ${f.note}` : ''}`);
    if (added.some((f) => /^(photos|logo)\//.test(f.name ?? ''))) {
      const sheets = await overview(root);
      console.log(sheets.length ? `All pictures at a glance, for the agent who reads the material: ${sheets.join(', ')}` : findChrome() ? '' : NO_CHROME);
    }
  },
  material() {
    project();
    const open = unread(root), sheets = existsSync(path('material')) ? readdirSync(path('material')).filter((f) => /^overview-\d+\.png$/.test(f)) : [];
    for (const f of materials(root)) {
      const plain = `material/texts/plain/${basename(f.name)}.txt`;
      console.log(`${open.includes(f.name) ? 'UNREAD ' : ''}material/${f.name} (${Math.ceil(f.size / 1024)} KB)${existsSync(path(plain)) ? `, text: ${plain}` : ''}`);
    }
    console.log(`${sheets.length ? `Overview of the pictures: ${sheets.map((f) => `material/${f}`).join(', ')}\n` : ''}${open.length ? `${open.length} not read yet. Read them as "guide material" says, then name each one in docs/material.md` : 'Everything is read, see docs/material.md'}`);
  },
  async old() {
    project();
    const { pages, photos } = await readOldWebsite(root, rest[0] ?? '');
    console.log(`Texts: ${pages.map((p) => `material/${p}`).join(', ')}\nPictures: ${photos.filter((f) => f.name).length}`);
    if (photos.length) console.log(`At a glance: ${(await overview(root)).join(', ')}`);
  },
  async draft() {
    project();
    const [ids = '', ...photos] = rest, starter = fileURLToPath(new URL('starter', import.meta.url));
    if (!/^[a-z](,[a-z])*$/.test(ids)) throw new Error('Usage: draft a,b,c [photos ...]');
    const list = ids.split(','), taken = list.filter((id) => existsSync(path(`drafts/${id}/index.html`)));
    if (taken.length) throw new Error(`Already there: ${taken.join(', ')}. Use the next letters.`);
    for (const id of list) { cpSync(starter, path(`drafts/${id}`), { recursive: true }); mkdirSync(path(`drafts/${id}/images`), { recursive: true }); }
    console.log(`Started: ${list.map((id) => `drafts/${id}/`).join(', ')} (${readdirSync(starter).join(', ')})`);
    for (const photo of photos) {
      const name = `images/${slug(basename(photo).replace(/\.\w+$/, ''))}.webp`, { width, height, kb } = await makePhoto(path(photo), path(`drafts/${list[0]}/${name}`));
      for (const id of list.slice(1)) cpSync(path(`drafts/${list[0]}/${name}`), path(`drafts/${id}/${name}`));
      console.log(`${name}: width="${width}" height="${height}", ${kb} KB, from ${photo}`);
    }
  },
  guide() {
    const [name, scene] = rest, scenes = join(PLUGIN, 'demo', 'design', 'pictures'), list = (dir, end) => readdirSync(dir).filter((f) => f.endsWith(end)).map((f) => f.slice(0, -end.length));
    if (name === 'scene') return console.log(list(scenes, '.glsl').includes(scene) ? readFileSync(join(scenes, `${scene}.glsl`), 'utf8') : `Example scenes: ${list(scenes, '.glsl').join(', ')}`);
    const guides = join(PLUGIN, 'guides');
    if (!list(guides, '.md').includes(name)) throw new Error(`Guides: ${list(guides, '.md').join(', ')}, scene`);
    console.log(`"website <command>" in this text stands for: ${EXACT}\n\n${readFileSync(join(guides, `${name}.md`), 'utf8')}`);
  },
  looks() {
    const one = looks().find((l) => l.name.toLowerCase() === String(rest[0]).toLowerCase());
    if (rest[0] && !one && !/^\d+$/.test(rest[0])) throw new Error(`Looks: ${looks().map((l) => l.name).join(', ')}`);
    console.log(one ? one.text : deal(root, +(rest[0] ?? 7)).map((l) => l.text).join('\n\n'));
  },
  async compare() { project(); console.log(`Look at it: ${await compare(root)}`); },
  async font() {
    project();
    if (!rest.length && !own) {
      const list = fontList(root), css = existsSync(path('site/tokens.css')) ? parseTokens(readFileSync(path('site/tokens.css'), 'utf8')) : null;
      const used = (token) => { const name = css[token]?.split(',')[0].replace(/["']/g, '').trim(); return `${name}${list.some((f) => f.name === name) ? '' : ' (NOT THERE, add it: font "<name>")'}`; };
      if (css) console.log(`In use: headings ${used('--font-heading')}, texts ${used('--font-body')}`);
      const mine = list.filter((f) => f.from !== 'built-in');
      console.log(`Added: ${mine.length ? `\n${mine.map(fontLine).join('\n')}` : 'none'}\nBuilt in: ${list.filter((f) => f.from === 'built-in').map((f) => f.name).join(', ')}\nAny other one: font "<name or link of Google Fonts>"`);
      return;
    }
    const found = own ? addOwnFont(root, rest.map(path), own) : await addGoogleFont(root, rest.join(' '));
    console.log(`${found.map(fontLine).join('\n')}\nThe value for tokens.css:`);
    for (const f of found) console.log(`  --font-heading: ${f.value};\n  --font-body: ${f.value};`);
    for (const f of found.filter((x) => x.lacks)) console.log(`${f.name} has no ${f.lacks} letters, which this website needs. Better take another font.`);
    if (own) console.log('ASK THE USER ONCE: "Are you allowed to use this font on your website?" The licence for a computer or for print is often not enough, whoever sold or made the font knows. Write the answer into docs/decisions.md. Without a yes take another font.');
  },
  async photo() {
    const [from, to, max] = rest;
    if (!to) throw new Error('Usage: photo <file> <new file.webp> [longest side]');
    const { width, height, kb } = await makePhoto(path(from), path(to), max);
    console.log(`${to}: width="${width}" height="${height}", ${kb} KB`);
  },
  async image() { project(); console.log(await makePicture(root, { text: rest[0], target: rest[1], ratio, like, size, more })); },
  async render() {
    const [scene, out, width, height, samples] = rest;
    if (scene === 'all') return renderAll();
    if (!out) throw new Error('Usage: render <scene.glsl> <new file.webp> [width] [height] [samples] [--tokens <file>]');
    console.log(`${out}: ${width ?? 1200} x ${height ?? 800}, ${await render(path(scene), path(out), { width, height, samples, tokens: path(tokens ?? 'site/tokens.css') })} KB`);
  },
  block() {
    project();
    const [name] = rest, take = (file, to) => { mkdirSync(join(path(to), '..'), { recursive: true }); cpSync(new URL(`blocks/${file}`, import.meta.url), path(to)); return to; };
    if (!['contact', 'embed'].includes(name)) throw new Error('Usage: block contact, or block embed');
    if (!existsSync(path('site/index.html'))) throw new Error('There is no website in site/ yet. Forms and content of other providers come after the choice of an example.');
    const taken = [take(`${name}.js`, `site/${name}.js`)];
    if (name === 'embed' && !existsSync(path('site/embeds/embed.css'))) taken.push(take('embed.css', 'site/embeds/embed.css')); // this one may be changed
    console.log(`Ready: ${taken.join(', ')}. Never change ${name}.js. The HTML for it: guide connect`);
  },
  async check() {
    const dir = (rest[0] ?? 'site').replace(/^\.\/|\/$/g, '');
    if (!existsSync(path(dir))) throw new Error(`There is no folder ${path(dir)}`);
    printCheck(checkFiles(dir), await look(dir));
  },
  async shot() {
    if (!findChrome()) throw new Error(NO_CHROME);
    const key = project(), target = (rest[0] ?? 'site/index.html').replace(/^\.\//, '');
    const embed = target.match(/^(?:site\/)?(embeds\/[\w-]+\.html)$/)?.[1];
    if (embed && existsSync(path(`site/${embed}`))) {
      const out = join(root, 'history', 'shots', `${embed.replace(/\W/g, '-')}.png`);
      mkdirSync(join(out, '..'), { recursive: true });
      rmSync(out, { force: true });
      await chrome(['--virtual-time-budget=15000', '--window-size=640,900', `--screenshot=${out}`, `${(await dashboard()).base}/w/${key}/site/${embed}`]);
      console.log(existsSync(out) ? `What the provider shows, 640 px wide: ${out}\nLook at the picture.` : 'NO PICTURE, try again');
      return;
    }
    const draft = target.match(/^drafts\/([a-z])(?:\/(.*))?$/), page = target.match(/^(?:site\/)?([\w-]+\.html)$/);
    if (!draft && !page) throw new Error('Name an example (drafts/a) or a page (site/index.html).');
    const { base } = await dashboard(), dir = draft ? `drafts/${draft[1]}` : 'site', file = draft ? draft[2] || 'index.html' : page[1];
    if (!existsSync(path(`${dir}/${file}`))) throw new Error(`There is no page ${path(`${dir}/${file}`)}`);
    printCheck(checkFiles(dir), await look(dir, [file]));
    console.log(await shoot(base, `/w/${key}/${draft ? `draft/${draft[1]}.${draft[1]}.${draft[1]}` : 'site'}/${file}`, join(root, 'history', 'shots'), draft ? `draft-${draft[1]}` : page[1].replace('.html', '')));
    console.log('Look at the pictures.');
  },
  choose() { project(); const d = choose(root, rest[0], colors, fonts); console.log(`Example ${d.number} "${d.name}" is now the website in site/.${d.from ? ` The website until now is saved as version ${d.from}. Its words, pictures, pages and settings move into the new design: one agent, guide build, "Another example", first only the home page. Going back at any time, nothing is lost: version use ${d.from}. Online nothing changes until they share or go live.` : ''}`); },
  async version() {
    const key = project(), [what, number, ...words] = rest, name = words.join(' ');
    const forChat = (list) => list.map(line).join('\n');
    if (!what) {
      const { list, left } = versionList(root);
      console.log(versionLine());
      for (const v of list) console.log(`  ${versionName(v)}`);
      if (left.length) console.log(`Changed by the user by hand, NOT in the website since they went back to a version. Ask whether to take them over:\n${forChat(left)}`);
    } else if (what === 'save') {
      const v = saveVersion(root, rest.slice(1).join(' '));
      console.log(v.known ? `This state is already saved as version ${v.number} "${v.name}".` : `Saved as version ${v.number} "${v.name}". The current website goes on as it is.`);
    } else if (what === 'use') {
      const { version, saved, same } = useVersion(root, number, 'agent'), { left } = versionList(root);
      console.log(same ? `The current website is already the same as version ${version.number} "${version.name}".` : `Done. The website goes on with version ${version.number} "${version.name}".${saved ? ` How it was until now is version ${saved.number} "${saved.name}".` : ''} The user can also take this step back in the dashboard. Online nothing has changed until they share or go live: say so.`);
      if (left.length) console.log(`The user changed this by hand after that version, so it is NOT in the website now. Name it in few words and ask whether to take it over:\n${forChat(left)}`);
    } else if (what === 'name') console.log(`Version ${number} is now called "${nameVersion(root, number, name).name}".`);
    else if (what === 'delete') {
      const live = versionList(root).list.find((v) => v.live)?.number;
      if (live === +number && !anyway) throw new Error(`NOT DELETED. Version ${number} is what visitors see right now. Tell the user: deleting it changes nothing online, but then no copy of the live website is left here. Only after a clear yes: version delete ${number} --anyway`);
      const v = deleteVersion(root, number);
      console.log(`Version ${v.number} "${v.name}" is deleted. For 30 days "version use ${v.number}" still brings it back.`);
    } else if (what === 'compare') {
      const { list } = versionList(root), v = list.find((x) => x.number === +number);
      if (!v) throw new Error(`There is no version ${number ?? ''}. Versions: ${list.map(versionName).join(', ') || 'none'}`);
      console.log(`Version ${versionName(v)} and the current website:\n${difference(differences(versionDir(root, v.number), root))}\nSide by side: ${(await dashboard()).base}/#/${key}/versions/${v.number}`);
    } else throw new Error('Usage: version, version save "<name>", version use <n>, version compare <n>, version name <n> "<name>", version delete <n>');
  },
  log() {
    project();
    const history = openHistory(root), before = news(history);
    if (!rest[0]) throw new Error('Usage: log "what changed"');
    const logged = history.recordWork(rest.join(' ')), saved = logged && history.list().findLast((e) => e.by === 'agent' && e.label).version;
    console.log(logged ? `Logged.${saved ? ` This was a large change: the website as it was before is saved as version ${saved}. Tell the user in half a sentence that they can go back to it.` : ''}` : 'Nothing has changed since the last entry.');
    if (!before.startsWith('No changes')) console.log(before);
  },
  async share() {
    const key = project(), { base } = await dashboard();
    if (!(await (await fetch(`${base}/api/state?quiet`)).json()).account) { console.log(await signIn(base)); return; }
    await refuseFaults();
    await finish(base, key, 'share');
  },
  async live() {
    const key = project(), { base } = await dashboard();
    const { account } = await (await fetch(`${base}/api/state?quiet`)).json();
    if (!account) { console.log(await signIn(base)); return; }
    await refuseFaults();
    const open = openPoints(ready(root));
    if (open.length) console.log(`STILL OPEN, tell the user and offer to solve it. They decide whether it goes live anyway:\n${open.map((x) => `  ${x}`).join('\n')}`);
    if (describe(root).hosting) await post(base, `w/${key}/refresh`);
    if (!describe(root).hosting?.site) await finish(base, key, 'share');
    const { hosting } = describe(root), { site } = hosting, late = site.paid || site.status === 'paused' ? 0 : openHistory(root).since(versions(hosting).shared ?? 0).length;
    if (!site.paid) {
      const { opened } = await post(base, `w/${key}/account`);
      console.log(`To go live the user chooses a plan with their domain (price: ${await priceLine(describe(root))}). ${opened ? 'The page for it is open in their browser now.' : 'They open it in the dashboard with the button "Go live".'} You cannot buy it for them. After that the uploaded version is live by itself. Run status when they are done.${late ? ` The uploaded version is without the last ${late} changes: run share now, before they pay, so that they get what they see.` : ''}`);
      return;
    }
    await finish(base, key, 'live');
  },
  async password() {
    const on = { on: true, off: false }[rest[0]];
    if (on === undefined) throw new Error('Usage: password on, password off');
    const key = project(), { base } = await dashboard(), { account } = await (await fetch(`${base}/api/state?quiet`)).json();
    if (describe(root).hosting?.website_id && !account) { console.log(await signIn(base)); return; }
    await post(base, `w/${key}/protect`, { on, by: 'agent' });
    const now = describe(root);
    console.log(`${passwordLine(now) || 'Password protection: off'}\n${!on ? (now.hosting?.site ? 'Everybody can see the website now, without a new upload. Tell the user.' : 'The first share will be open for everybody with the link.')
      : now.hosting?.site?.live ? `Works right now, without a new upload. Protected are the pages. Pictures and other files open for somebody who knows their exact address. The user finds the password here: ${base}/#/${key}` : 'Nothing is online yet. The website gets the password with its first share, then user name and password are in the dashboard.'}`);
  },
  zip() {
    project();
    console.log(`The website is packed, with everything it needs: ${exportSite(root)}`);
    if (existsSync(path('site/contact.js'))) console.log('Tell the user: the contact form sends only with the hosting of WP Mike. Somewhere else their provider has to receive it, or a mail address stands there instead.');
  },
  projects() { const all = Object.values(projects()); console.log(all.length ? all.map((p) => `${website(p.root).name || basename(p.root)}: ${p.root}`).join('\n') : 'There is no website yet.'); },
  async setup() {
    if (findChrome()) { console.log('Everything is there.'); return; }
    console.log('Loading the browser ...');
    await loadChrome();
    console.log('Everything is ready.');
  },
  async stop() { const running = await about(); if (running) process.kill(running.pid); console.log(running ? 'Stopped.' : 'It was not running.'); },
  help() { console.log(HELP); },
};

/** A scene and its picture have the same name. The first line of a scene may say how large it is: // size 1500 1000 */
async function renderAll() {
  project();
  const dir = path('design/pictures'), scenes = (existsSync(dir) ? readdirSync(dir) : []).filter((f) => f.endsWith('.glsl') && existsSync(path(`site/images/${f.replace('.glsl', '.webp')}`)));
  if (!scenes.length) console.log('There is no scene in design/pictures/ with the name of a picture in site/images/.');
  for (const f of scenes) {
    const [, width = 1200, height = 800] = readFileSync(join(dir, f), 'utf8').match(/^\/\/ size (\d+) (\d+)/) ?? [], out = `site/images/${f.replace('.glsl', '.webp')}`;
    try { console.log(`${out}: ${width} x ${height}, ${await render(join(dir, f), path(out), { width, height, samples: 80, tokens: path('site/tokens.css') })} KB`); } catch (e) { console.log(`FAILED ${f}: ${e.message}`); process.exitCode = 1; }
  }
}

async function signIn(base) {
  const { opened } = await post(base, 'account/signIn');
  return `First this computer has to be connected with a WP Mike account. ${opened ? 'The sign-in page is open in the browser now.' : 'The user clicks "Connect account" in the dashboard.'} Tell the user: enter your mail address there, type in the code from the mail (a new account is created that way), then click "Erlauben" (Allow). When they say it is done, run this command again.`;
}

async function finish(base, key, action) {
  await post(base, `w/${key}/${action}`).catch((e) => { if (e.message !== 'already running') throw e; });
  for (let n = 0; n < 400; n++) {
    await new Promise((ok) => { setTimeout(ok, 1000); });
    const { job } = (await (await fetch(`${base}/api/state?quiet&w=${key}`)).json()).project;
    if (job?.step) continue;
    if (job?.error) throw new Error(job.error === 'in review' ? 'WP Mike looks at this version first, it takes up to one working day. Nothing else to do.' : job.error);
    const now = describe(root);
    console.log([`Done. Online: ${hostingLine(now)}`, passwordLine(now), formLine(now), action === 'live' && lookLine(lastLook(root, now.hosting))].filter(Boolean).join('\n'));
    return;
  }
}

try {
  if (!Object.hasOwn(commands, command)) throw new Error(`Unknown command ${command}\n${HELP}`);
  await commands[command]();
} catch (e) {
  console.log(e.message === 'offline' ? 'No connection to WP Mike. Is the computer online?' : e.message);
  process.exitCode = 1;
}
