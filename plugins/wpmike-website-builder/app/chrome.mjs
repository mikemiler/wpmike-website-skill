// The browser of this computer, used without a window: screenshots, rendered pictures, photos as WebP.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { HOME } from './home.mjs';

const VERSION = '159.0.8154.112';
const MD5 = { arm64: 'EZ9/lhp01MrOrjhyE6yK0A==', x64: '6ojTmEBGDqliEQ+hOhb9gw==' };
const arch = process.arch === 'arm64' ? 'arm64' : 'x64';
const own = join(HOME, 'browser', `chrome-headless-shell-mac-${arch}`, 'chrome-headless-shell');

const mac = (name) => `/Applications/${name}.app/Contents/MacOS/${name}`;
export const findChrome = () => (process.env.WPMIKE_CHROME ? [process.env.WPMIKE_CHROME] // for tests
  : [mac('Google Chrome'), mac('Brave Browser'), mac('Microsoft Edge'), mac('Chromium'), own,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium']).find((f) => existsSync(f));

export const NO_CHROME = 'HELPER MISSING: a browser for pictures and screenshots. Ask the user: "For pictures and the phone check I need a small browser without a window (about 100 MB, from Google). It only goes into its own folder. May I load it?" After a yes run the command: setup';

/** Only for macOS without any Chrome: loads Google's official build without a window. */
export async function loadChrome() {
  if (process.platform !== 'darwin') throw new Error('Ask the user to install Google Chrome from https://www.google.com/chrome/');
  const base = process.env.WPMIKE_CHROME_URL ?? 'https://storage.googleapis.com/chrome-for-testing-public';
  const res = await fetch(`${base}/${VERSION}/mac-${arch}/chrome-headless-shell-mac-${arch}.zip`, { signal: AbortSignal.timeout(600_000) });
  if (!res.ok) throw new Error(`The browser could not be loaded (HTTP ${res.status}).`);
  const bytes = Buffer.from(await res.arrayBuffer());
  if (createHash('md5').update(bytes).digest('base64') !== (process.env.WPMIKE_CHROME_SUM ?? MD5[arch])) throw new Error('The loaded file is not the expected one, so it was not used. Try again later.');
  mkdirSync(HOME, { recursive: true });
  const tmp = mkdtempSync(join(HOME, 'load.'));
  try {
    writeFileSync(join(tmp, 'browser.zip'), bytes);
    mkdirSync(join(tmp, 'browser'));
    execFileSync('tar', ['-xf', join(tmp, 'browser.zip'), '-C', join(tmp, 'browser')]);
    rmSync(join(HOME, 'browser'), { recursive: true, force: true });
    renameSync(join(tmp, 'browser'), join(HOME, 'browser'));
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

/** Runs Chrome with its own temporary profile and returns what it prints. It sometimes ends with an error code although everything is done, so only the result counts. */
export async function chrome(args, { timeout = 60_000 } = {}) {
  const file = findChrome();
  if (!file) throw new Error(NO_CHROME);
  const profile = mkdtempSync(join(tmpdir(), 'website-chrome-'));
  try {
    return await new Promise((ok, fail) => {
      const child = spawn(file, ['--headless=new', '--hide-scrollbars', '--no-first-run', '--allow-file-access-from-files', `--user-data-dir=${profile}`, ...args], { stdio: ['ignore', 'pipe', 'ignore'] });
      const out = [];
      const timer = setTimeout(() => child.kill('SIGKILL'), timeout);
      child.stdout.on('data', (c) => out.push(c));
      child.on('error', fail);
      child.on('close', () => { clearTimeout(timer); ok(Buffer.concat(out).toString()); });
    });
  } finally { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}
