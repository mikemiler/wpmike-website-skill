// The examples the user chooses from, and mixing them.
import { cpSync, existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { exampleOf, openHistory } from './changes.mjs';
import { check, parseTokens } from './check.mjs';
import { beforeChoice } from './versions.mjs';

const FONT_TOKENS = ['--font-heading', '--font-body', '--weight-heading', '--tracking-heading'];

/** Only examples that pass the check. The number is what the user says in the chat: "I take number 2". */
export function drafts(root) {
  const dir = join(root, 'drafts');
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((id) => /^[a-z]$/.test(id) && existsSync(join(dir, id, 'draft.json')) && check(join(dir, id)).length === 0)
    .map((id) => ({ ...JSON.parse(readFileSync(join(dir, id, 'draft.json'), 'utf8')), id, number: id.charCodeAt(0) - 96 }));
}

/** tokens.css of an example, optionally with the colours and the fonts of other examples. */
export function mixedCss(root, id, colors = id, fonts = id) {
  const load = (d) => parseTokens(readFileSync(join(root, 'drafts', d, 'tokens.css'), 'utf8'));
  const out = load(id);
  Object.assign(out, Object.fromEntries(Object.entries(load(colors)).filter(([k]) => k.startsWith('--color-'))));
  const f = load(fonts);
  for (const k of FONT_TOKENS) out[k] = f[k];
  return `:root {\n${Object.entries(out).map(([k, v]) => `  ${k}: ${v};`).join('\n')}\n}\n`;
}

/** The user has chosen: puts the example into site/, with the colours and the lettering of others if wanted.
 * Was there a website already, it is saved. from: the version whose words, pictures and pages now move into the new design. */
export function choose(root, id, colors = id, fonts = id) {
  const site = join(root, 'site'), list = drafts(root);
  const find = (d) => list.find((x) => x.id === d || String(x.number) === d)?.id;
  const wanted = [id, colors, fonts];
  [id, colors, fonts] = wanted.map(find);
  if (!id || !colors || !fonts) {
    const hidden = wanted.map((d) => (/^\d+$/.test(d) ? String.fromCharCode(96 + +d) : d)).find((d) => /^[a-z]$/.test(d) && !find(d) && existsSync(join(root, 'drafts', d)));
    if (hidden) throw new Error(`Example ${hidden} is there, but not ready. Solve this first, then choose again:\n${(check(join(root, 'drafts', hidden)).join('\n') || 'draft.json is missing').replace(/^/gm, '  ')}`);
  }
  if (!id || !colors || !fonts) throw new Error(`Unknown example. Available: ${list.map((d) => `${d.id} (number ${d.number}, ${d.name})`).join(', ') || 'none. Only examples that pass the check count'}`);
  const history = openHistory(root), chosen = list.find((d) => d.id === id);
  history.record({ by: 'agent', kind: 'work', label: '' });
  const from = beforeChoice(root, history, `${chosen.number}: ${chosen.name}`) ?? exampleOf(history.list())?.from ?? null;
  if (from) { // the design system and the yes to the home page belong to the old design
    for (const f of ['rules.md', 'components.html', 'components.css']) rmSync(join(root, 'design', f), { force: true });
    const file = join(root, 'website.json'), { home, ...rest } = JSON.parse(readFileSync(file, 'utf8'));
    if (home) writeFileSync(file, `${JSON.stringify(rest, null, 2)}\n`);
  }
  rmSync(site, { recursive: true, force: true });
  cpSync(join(root, 'drafts', id), site, { recursive: true });
  rmSync(join(site, 'draft.json'));
  writeFileSync(join(site, 'tokens.css'), mixedCss(root, id, colors, fonts));
  history.record({ by: 'agent', kind: 'choose', number: chosen.number, label: chosen.name, ...(from && { from }) });
  return { ...chosen, from };
}
