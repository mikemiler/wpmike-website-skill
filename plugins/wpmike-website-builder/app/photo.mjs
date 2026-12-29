// Photos for the website: smaller, as WebP, without the place and device a phone stores in them.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chrome } from './chrome.mjs';

const page = (attributes, script, body = '') => `<!DOCTYPE html><html ${attributes}><meta charset="utf-8"><body>${body}<script>${script}</script></body></html>`;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export async function inTemp(work) {
  const dir = mkdtempSync(join(tmpdir(), 'website-photo-'));
  try { return await work(dir); } finally { rmSync(dir, { recursive: true, force: true }); }
}

/** A photo from a phone (HEIC) or scanner as JPEG, macOS only. */
export const toJpeg = (from, to) => execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '92', from, '--out', to], { stdio: 'ignore' });

/** Returns { width, height, kb }. The picture is never made larger than the original. */
export function makePhoto(from, to, max = 1600) {
  const source = resolve(from), target = resolve(to);
  if (!existsSync(source)) throw new Error(`No file ${from}`);
  if (extname(target) !== '.webp') throw new Error('The new file has to end with .webp');
  return inTemp(async (dir) => {
    let input = source;
    if (/\.(heic|heif|tiff?)$/i.test(source)) { input = join(dir, 'photo.jpg'); toJpeg(source, input); }
    const file = join(dir, 'page.html');
    writeFileSync(file, page('', `const img = document.images[0], root = document.documentElement;
      onload = () => { try { const s = Math.min(1, ${+max} / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        root.dataset.size = c.width + 'x' + c.height; root.dataset.photo = c.toDataURL('image/webp', .82); } catch (e) { root.dataset.error = e.message; } };`, `<img src="${esc(pathToFileURL(input).href)}" alt="">`));
    const dom = await chrome(['--disable-gpu', '--dump-dom', pathToFileURL(file).href]);
    const data = dom.match(/data-photo="data:image\/webp;base64,([^"]+)"/)?.[1], size = dom.match(/data-size="(\d+)x(\d+)"/);
    if (!data || !+size?.[1]) throw new Error(`${from} could not be read as a picture.`);
    const bytes = Buffer.from(data, 'base64');
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, bytes);
    return { width: +size[1], height: +size[2], kb: Math.round(bytes.length / 1024) };
  });
}

/** Small pictures of many photos with their names, twelve on each sheet, so that all of them can be looked at quickly. */
export async function contactSheets(files, dir) {
  const sheets = [];
  for (let n = 0; n < files.length; n += 12) {
    await inTemp(async (tmp) => {
      const out = join(dir, `overview-${n / 12 + 1}.png`), part = files.slice(n, n + 12);
      writeFileSync(join(tmp, 'page.html'), page('', '', `<link rel="stylesheet" href="${pathToFileURL(join(import.meta.dirname, 'frame', 'sheet.css')).href}">${part.map((f) => `<figure><img src="${esc(pathToFileURL(f.path).href)}" alt=""><figcaption>${esc(f.name)}</figcaption></figure>`).join('')}`));
      await chrome(['--disable-gpu', '--virtual-time-budget=8000', `--window-size=1480,${Math.ceil(part.length / 4) * 310 + 10}`, `--screenshot=${join(tmp, 'out.png')}`, pathToFileURL(join(tmp, 'page.html')).href]);
      if (existsSync(join(tmp, 'out.png'))) { copyFileSync(join(tmp, 'out.png'), out); sheets.push(out); }
    });
  }
  return sheets;
}
