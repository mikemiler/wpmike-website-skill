// Looks for the examples. Chance deals them, not the assistant: left alone it takes the same few looks for every business.
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chrome } from './chrome.mjs';

const FILE = join(import.meta.dirname, '..', 'guides', 'looks.md');

/** Every card: name, light or dark, first font, whole text. */
export function looks() {
  return readFileSync(FILE, 'utf8').split(/^## /m).slice(1).map((card) => {
    const [name, facts] = card.split('\n');
    const [tone, fonts] = facts.split(' | ');
    return { name, tone, font: fonts.replace(/ (\d+|italic|light).*|,.*/, ''), text: `## ${card.trim()}` };
  });
}

/** Looks that examples of this website already have. */
function used(root) {
  const dir = join(root, 'drafts');
  if (!existsSync(dir)) return [];
  return readdirSync(dir).map((d) => join(dir, d, 'draft.json')).filter(existsSync).map((f) => { try { return JSON.parse(readFileSync(f, 'utf8')).look; } catch { return null; } });
}

/** n different looks, none used before, no font twice as long as that is possible. */
export function deal(root, n) {
  const taken = used(root), cards = looks().filter((c) => !taken.includes(c.name)).map((c) => [Math.random(), c]).sort((a, b) => a[0] - b[0]).map(([, c]) => c);
  const first = cards.filter((c, i) => cards.findIndex((x) => x.font === c.font) === i);
  return [...first, ...cards.filter((c) => !first.includes(c))].slice(0, n);
}

/** All examples next to each other in one picture, from the latest pictures of "shot". */
export async function compare(root) {
  const dir = join(root, 'history', 'shots'), files = existsSync(dir) ? readdirSync(dir) : [];
  const letters = [...new Set(files.map((f) => f.match(/^draft-([a-z])-computer-1\.png$/)?.[1]).filter(Boolean))].sort();
  if (letters.length < 2) throw new Error('Take the pictures first: shot drafts/a, shot drafts/b ...');
  const page = join(dir, 'compare.html'), out = join(dir, 'compare.png');
  writeFileSync(page, `<!DOCTYPE html><meta charset="utf-8"><title>Examples</title><link rel="stylesheet" href="${pathToFileURL(join(import.meta.dirname, 'frame', 'compare.css'))}">
${letters.map((l) => `<figure><figcaption>${l}</figcaption>${files.filter((f) => new RegExp(`^draft-${l}-computer-[123]\\.png$`).test(f)).sort().map((f) => `<img src="${f}" alt="">`).join('')}</figure>`).join('\n')}`);
  await chrome(['--disable-gpu', '--virtual-time-budget=3000', `--window-size=${letters.length * 390 - 10},1500`, `--screenshot=${out}`, pathToFileURL(page).href]);
  rmSync(page);
  return out;
}
