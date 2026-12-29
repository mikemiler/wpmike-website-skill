// Renders a picture from a described 3D scene with real light and shadow, in the colours of the design. No AI, no cost, no internet:
// the graphics card of this computer does it. Scene format: guides/pictures.md
// The colours come from site/tokens.css of the project (or from another tokens.css), so after a change of colours the same command
// makes the matching picture.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseTokens } from './check.mjs';
import { chrome } from './chrome.mjs';

const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).toFixed(4);
const include = (path) => readFileSync(path, 'utf8').replace(/^#include "([\w.-]+)"$/gm, (_, name) => include(join(dirname(path), name)));
const text = (s) => s.replace(/<\/script/gi, '');

/** samples: 10 for a first look, 80 for the finished picture. */
export async function render(file, out, { width = 1200, height = 800, samples = 10, tokens }) {
  if (!existsSync(file)) throw new Error(`No scene ${file}`);
  if (!existsSync(tokens)) throw new Error(`No colours found at ${tokens}. For an example add: --tokens drafts/a/tokens.css`);
  const colors = Object.entries(parseTokens(readFileSync(tokens, 'utf8'))).filter(([n, v]) => n.startsWith('--color-') && /^#[0-9a-f]{6}$/i.test(v))
    .map(([n, v]) => `const vec3 ${n.slice(8).replace(/-/g, '_').toUpperCase()} = vec3(${[1, 3, 5].map((i) => linear(parseInt(v.slice(i, i + 2), 16) / 255))});`).join('\n');
  const dir = mkdtempSync(join(tmpdir(), 'picture-'));
  try {
    const script = pathToFileURL(join(dirname(fileURLToPath(import.meta.url)), 'render', 'render.js')).href;
    writeFileSync(join(dir, 'page.html'), `<!DOCTYPE html><html data-width="${+width}" data-height="${+height}" data-samples="${+samples}"><meta charset="utf-8">
<script type="text/plain" id="colors">${colors}</script><script type="text/plain" id="scene">${text(include(resolve(file)))}</script><script src="${script}"></script></html>`);
    const dom = await chrome(['--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-watchdog', '--timeout=900000', '--dump-dom', pathToFileURL(join(dir, 'page.html')).href], { timeout: 900_000 });
    const picture = dom.match(/data-picture="data:image\/webp;base64,([^"]+)"/)?.[1];
    if (!picture) throw new Error((dom.match(/data-error="([^"]*)"/)?.[1] || 'The picture could not be rendered. Try a simpler scene or a smaller size.').replace(/&quot;/g, '"').replace(/&amp;/g, '&'));
    const bytes = Buffer.from(picture, 'base64');
    mkdirSync(dirname(resolve(out)), { recursive: true });
    writeFileSync(out, bytes);
    return Math.round(bytes.length / 1024);
  } finally { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}
