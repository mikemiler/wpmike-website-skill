// The websites on this computer and what is in their folders. A project is a folder with website.json, everything else is optional:
//   website.json   { name, language, userDecides, brief, pages: [{ file, title, purpose, sections }] }
//   docs/          business.md (what it is about), questions.md (- [ ] open, - [x] answered), decisions.md
//   material/      what the user handed over      drafts/  the examples     site/  the website     design/  the design system
//   versions/      saved versions                 history/       every change                   hosting.json  the link to the account
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { homedir } from 'node:os';
import { check, checkSite, parseTokens } from './check.mjs';
import { drafts } from './drafts.mjs';
import { homeFile, keep, readJson } from './home.mjs';
import { materials } from './material.mjs';

export const isProject = (root) => existsSync(join(root, 'website.json'));
const text = (file) => (existsSync(file) ? readFileSync(file, 'utf8') : '');
export const slug = (s) => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'website';

/** { key: { root } }, only folders that still exist. The most recently opened comes first. */
export function projects() {
  return Object.fromEntries(Object.entries(homeFile('projects.json') ?? {}).filter(([, p]) => isProject(p.root)).sort((a, b) => b[1].opened - a[1].opened));
}

export function register(folder) {
  const root = resolve(folder), all = homeFile('projects.json') ?? {};
  let key = Object.keys(all).find((k) => all[k].root === root);
  if (!key) {
    const base = slug(basename(root));
    key = base;
    for (let n = 2; all[key]; n++) key = `${base}-${n}`;
  }
  all[key] = { root, opened: Date.now() };
  keep('projects.json', all);
  return key;
}

const NOTE = `# This folder is a website

It is made with the plugin "WP Mike Website Builder". Start every session with its skill \`website\` before you answer or change anything:
it shows how far the website is, what the user changed by hand and what is still open, and it logs your work so that the user can take it back.
Never change \`site/\` or \`design/\` without it. If the skill is missing, read \`../plugin/skills/website/SKILL.md\` and follow it. If that does not exist either, tell the user that the plugin has to be switched on again.

| Folder | Content |
|---|---|
| \`docs/\` | What the material says, what the business is about, open questions, decisions. This counts, not what an earlier conversation remembers |
| \`website.json\` | Name, language, how much the user wants to decide, pages with their message and sections |
| \`material/\` | Photos, logo and texts of the user |
| \`drafts/\` | The examples from the beginning |
| \`design/\` | Design system: building blocks, rules, pictures |
| \`site/\` | The website itself |
| \`versions/\` | Saved versions of the website, made before large changes and when it goes live. Never edit it, see \`website version\` |
| \`history/\` | Every change. Never edit it |
| \`hosting.json\` | Link to the hosting account |
`;

/** Makes a new folder ready. Files that exist stay as they are. */
export function prepare(root, language) {
  for (const dir of ['material', 'docs']) mkdirSync(join(root, dir), { recursive: true });
  const files = { 'website.json': `${JSON.stringify({ name: '', language: language ?? (/^de/i.test(Intl.DateTimeFormat().resolvedOptions().locale) ? 'de' : 'en'), pages: [] }, null, 2)}\n`, 'AGENTS.md': NOTE, 'CLAUDE.md': '@AGENTS.md\n' };
  for (const [name, content] of Object.entries(files)) if (!existsSync(join(root, name))) writeFileSync(join(root, name), content);
}

export const website = (root) => ({ name: '', language: 'en', pages: [], ...readJson(join(root, 'website.json'), undefined) });

const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').replace(/&amp;/g, '&').trim();
export const htmlFiles = (root) => (existsSync(join(root, 'site', 'index.html')) ? readdirSync(join(root, 'site')).filter((f) => f.endsWith('.html')).sort((a, b) => (b === 'index.html') - (a === 'index.html') || a.localeCompare(b)) : []);

/** Planned pages first, in their order, then pages that exist without being planned. */
function pages(root, planned) {
  const built = htmlFiles(root), list = planned.map((p) => ({ title: p.file, purpose: '', sections: [], ...p, built: built.includes(p.file) }));
  for (const file of built) if (!list.some((p) => p.file === file)) list.push({ file, title: '', purpose: '', sections: [], built: true });
  return list.map((p) => {
    if (!p.built) return p;
    const html = text(join(root, 'site', p.file));
    const seo = { title: norm(html.match(/<title>([\s\S]*?)<\/title>/i)?.[1]), description: norm(html.match(/<meta[^>]+name="description"[^>]+content="([^"]*)"/i)?.[1]) };
    return { ...p, title: p.title || seo.title.split(/[|:]/)[0].trim() || p.file, seo };
  });
}

export function design(root) {
  const css = text(join(root, 'site', 'tokens.css')), dir = join(root, 'design', 'pictures'), images = join(root, 'site', 'images');
  return {
    tokens: css ? parseTokens(css) : null,
    components: existsSync(join(root, 'design', 'components.html')),
    rules: text(join(root, 'design', 'rules.md')),
    scenes: existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.glsl')) : [],
    images: existsSync(images) ? readdirSync(images).filter((f) => /\.(webp|jpe?g|png|svg|avif)$/i.test(f)) : [],
  };
}

const questions = (root) => [...text(join(root, 'docs', 'questions.md')).matchAll(/^\s*[-*] \[( |x)\] (.+)$/gim)].map((m) => ({ done: m[1] !== ' ', text: m[2].trim() }));

/** How far the website is. Read from the files, so it is always true, also in a new session. */
export function describe(root) {
  const site = website(root), list = pages(root, site.pages), examples = drafts(root), built = list.some((p) => p.built);
  const problems = built ? [...check(join(root, 'site')), ...checkSite(join(root, 'site'), site.language),
    ...Object.entries(site.redirects ?? {}).filter(([, to]) => /^[\w-]+\.html/.test(to) && !existsSync(join(root, 'site', to.split('#')[0]))).map(([from, to]) => `website.json: the old address ${from} leads to ${to}, which does not exist`)] : [];
  return {
    root, folder: root.replace(homedir(), '~'), name: site.name, language: site.language, user: site.user, userDecides: site.userDecides, brief: site.brief, pages: list, drafts: examples,
    docs: Object.fromEntries(['business', 'decisions'].map((d) => [d, text(join(root, 'docs', `${d}.md`))])),
    questions: questions(root), material: materials(root), design: design(root), problems,
    hosting: readJson(join(root, 'hosting.json')),
    steps: { material: materials(root).length > 0, talk: !!text(join(root, 'docs', 'business.md')).trim(), examples: examples.length > 0 || built, chosen: built, pages: built && list.every((p) => p.built) && list.length > 1 && problems.length === 0 },
    version: ['site', 'drafts', 'design'].flatMap((d) => (existsSync(join(root, d)) ? readdirSync(join(root, d), { recursive: true }).map((f) => statSync(join(root, d, f)).mtimeMs) : [])).reduce((a, b) => Math.max(a, b), 0),
  };
}
