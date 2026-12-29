// Pictures of a page of the website, as a visitor sees it: the whole page on a computer and on a phone, and whether it is wider than the phone.
import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { chrome } from './chrome.mjs';

const VIEWS = {
  computer: { w: 1280, h: 900, cols: 1, rows: 2, gap: 0, scale: 0.75, order: 'two screens per picture' }, // smaller, because every picture costs the user's credit, and still easy to read
  phone: { w: 390, h: 844, cols: 4, rows: 2, gap: 10, scale: 1, order: 'eight screens per picture, read each row from left to right' },
};
const AT_ONCE = 4; // browsers at the same time

/** base: address of the dashboard, path: page on it. Returns the lines to print. */
export async function shoot(base, path, dir, name) {
  mkdirSync(dir, { recursive: true });
  const lines = await Promise.all(Object.entries(VIEWS).map(async ([view, { w, h, cols, rows, gap, scale, order }]) => {
    const load = (start, count, height, ...flags) => chrome(['--disable-gpu', '--virtual-time-budget=5000', `--force-device-scale-factor=${scale}`, `--window-size=${w * cols + gap * (cols - 1)},${height}`, ...flags,
      `${base}/frame/index.html?${new URLSearchParams({ src: path, w, h, cols, rows: count, start, gap })}`]);
    const old = new RegExp(`^${name}-${view}-\\d+\\.png$`);
    for (const f of readdirSync(dir)) if (old.test(f)) rmSync(join(dir, f)); // the page may be shorter now
    const dom = await load(0, 1, h, '--dump-dom');
    const overflow = dom.match(/data-overflow="([^"]*)"/)?.[1], height = +(dom.match(/data-height="(\d+)"/)?.[1] ?? 0);
    if (!overflow) return `${view}: the page could not be opened`;
    const step = cols * rows, screens = Math.ceil(height / h);
    const shot = async (start, n) => {
      const out = join(dir, `${name}-${view}-${n + 1}.png`);
      const count = Math.min(rows, Math.ceil((screens - start) / cols));
      await load(start, count, Math.min(h * count + gap * (count - 1), height - start * h), `--screenshot=${out}`); // nothing empty below the end of the page
      return `  ${start * h} to ${Math.min(height, (start + step) * h)} px: ${existsSync(out) ? out : 'NO PICTURE, try again'}`;
    };
    const starts = Array.from({ length: Math.ceil(screens / step) }, (_, n) => n * step), files = [];
    while (files.length < starts.length) files.push(...await Promise.all(starts.slice(files.length, files.length + AT_ONCE).map((start, n) => shot(start, files.length + n))));
    const wide = overflow === 'none' ? 'nothing is too wide' : `TOO WIDE by ${overflow}`;
    return [`${view} (${w} px, page is ${height} px high): ${wide}. The whole page, ${order}:`, ...files].join('\n');
  }));
  return lines.join('\n');
}
