import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { readJson } from './home.mjs';

export const PLUGIN = join(import.meta.dirname, '..');
export const VERSION = readJson(join(PLUGIN, '.claude-plugin', 'plugin.json')).version;

/** Changes with every change of the program, wherever it lies. */
export const BUILD = `${VERSION}-${readdirSync(import.meta.dirname, { recursive: true }).filter((f) => /\.(mjs|js|css|html)$/.test(f)).sort()
  .reduce((sum, f) => sum.update(readFileSync(join(import.meta.dirname, f))), createHash('sha256')).digest('hex').slice(0, 12)}`;
