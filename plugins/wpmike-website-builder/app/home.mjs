// Files that belong to this computer and not to a website: list of projects, sign-in, running server, loaded helper programs.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const HOME = process.env.WPMIKE_HOME ?? join(homedir(), '.wpmike-websites'); // the variable is for tests
export const readJson = (file, fallback = null) => { try { return JSON.parse(readFileSync(file, 'utf8')); } catch (e) { if (existsSync(file) && fallback === undefined) throw e; return fallback; } };
export const homeFile = (name) => readJson(join(HOME, name));
export function keep(name, data) {
  mkdirSync(HOME, { recursive: true, mode: 0o700 });
  writeFileSync(join(HOME, name), JSON.stringify(data, null, 2), { mode: 0o600 });
}
