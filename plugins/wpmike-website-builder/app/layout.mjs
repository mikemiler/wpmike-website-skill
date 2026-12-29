// Looks at pages in a real browser, in several window widths, and names what a visitor would see as a fault:
// broken words, cut off text, text over text. What the files alone cannot show, see check.mjs for the rest.
import { chrome } from './chrome.mjs';

const WIDTHS = [1440, 1280, 1024, 768, 390, 320];
const AT_ONCE = 3; // browsers at the same time

/** What is found, in the order of the list: faults have to be solved, hints are to be looked at. "once": all places in one line. */
const KINDS = {
  error: { fault: true, title: 'the page could not be looked at', fix: 'Run the command again. If it stays, a script of the page fails' },
  broken: { fault: true, title: 'word broken in the middle', fix: 'Smaller letters at this width so that the longest word fits (clamp() with a smaller vw value), a shorter word, or &shy; between two parts of a long word (&#8209; instead of the hyphen in E-Mail). Never overflow-wrap or automatic hyphens in a headline' },
  wide: { fault: true, title: 'page wider than the window', fix: 'This element is too wide: smaller letters, max-width: 100%, min-width: 0 in a grid or flex row, or fewer columns at this width' },
  cut: { fault: true, title: 'text cut off', fix: 'More room for the box (no fixed height, padding), smaller letters, or no overflow: hidden there' },
  out: { fault: true, title: 'text sticks out of its box', fix: 'Let the box grow with its text (min-height instead of height, flex-wrap), or smaller letters' },
  over: { fault: true, title: 'text over text', fix: 'Give each text its own place: more space, no negative margin or absolute position at this width, a larger line-height within a headline' },
  covered: { fault: true, title: 'text covered', fix: 'Move the text or what lies on it, or put the text on top with z-index' },
  missing: { fault: true, title: 'picture not loaded', fix: 'Check the file name and whether the file is a picture' },
  squeezed: { fault: true, title: 'picture distorted', fix: 'object-fit: cover, or height: auto with the real width and height' },
  enlarged: { fault: true, title: 'picture larger than its file', fix: 'Take the picture again from the original with a larger longest side, or show it smaller' },
  contrast: { fault: true, title: 'text hard to read', fix: 'The colour token that belongs to this background, for example --color-on-deep on --color-deep' },
  edge: { title: 'text touches the edge of the window', fix: 'Something in this block is too wide for the phone and pushes it to the edge, often a button or a price that cannot wrap' },
  photo: { once: true, title: 'text on a picture or gradient', fix: 'Look at it in the pictures: readable in every width?' },
  small: { once: true, title: 'very small text on the phone', fix: 'At least 14 px, better 16' },
  target: { once: true, title: 'hard to hit with a finger', fix: 'At least 44 px high: min-height with display: inline-flex, or padding' },
  lines: { title: 'text crosses the lines of a drawing', fix: 'Look at it: move the drawing or the text when it disturbs' },
  header: { title: 'header breaks into rows', fix: 'One row: on the phone only the name and the menu button. Show the menu button up to a larger width (starter: 900px) when the links do not fit' },
  hole: { title: 'large empty area', fix: 'Look at it: is this wanted, or did something not appear there?' },
  lonely: { title: 'headline ends with one short word', fix: 'text-wrap: balance, &nbsp; before the last word, or other words' },
  tall: { title: 'headline with more than 5 lines on the phone', fix: 'Smaller letters on the phone or fewer words' },
};

/** base: address of the dashboard, pages: { name: path on it }. Returns { faults, hints } as lines to print, the same thing in several places is one line. */
export async function inspect(base, pages) {
  const todo = Object.entries(pages), found = [];
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    for (let next = todo.shift(); next; next = todo.shift()) {
      const [page, src] = next;
      found.push(...(await look(base, src)).map((f) => ({ ...f, page })));
    }
  }));
  const names = Object.keys(pages), kinds = Object.keys(KINDS), groups = new Map();
  for (const f of found.sort((a, b) => names.indexOf(a.page) - names.indexOf(b.page) || b.width - a.width)) {
    const key = `${f.kind}|${KINDS[f.kind].once ? '' : f.where}`, g = groups.get(key) ?? { kind: f.kind, places: new Set(), texts: new Set(), details: new Set(), widths: new Set(), pages: new Set() };
    g.places.add(f.where);
    g.texts.add(f.text);
    g.details.add(f.detail);
    g.widths.add(f.width);
    g.pages.add(f.page);
    groups.set(key, g);
  }
  const some = (set, max, quote = '') => { const list = [...set].filter(Boolean); return list.slice(0, max).map((t) => `${quote}${t}${quote}`).join(', ') + (list.length > max ? ` and ${list.length - max} more` : ''); };
  const line = (g) => [names.length > 1 && (g.pages.size === names.length ? 'every page' : some(g.pages, 4)), `${[...g.widths].sort((a, b) => b - a).join(', ')} px`, `${KINDS[g.kind].title}: ${[some(g.places, 4), some(g.texts, 3, '"'), g.details.size && some(g.details, 2) ? `(${some(g.details, 2)})` : ''].filter(Boolean).join(' ')}`].filter(Boolean).join(' | ');
  const lines = (fault) => kinds.filter((k) => Boolean(KINDS[k].fault) === fault).flatMap((k) => {
    const list = [...groups.values()].filter((g) => g.kind === k).map(line);
    return list.length ? [...list, `  -> ${KINDS[k].fix}`] : [];
  });
  return { faults: lines(true), hints: lines(false) };
}

async function look(base, src) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const dom = await chrome(['--disable-gpu', '--force-prefers-reduced-motion', '--virtual-time-budget=20000', `--window-size=${WIDTHS.reduce((a, b) => a + b)},900`, '--dump-dom', `${base}/frame/inspect.html?${new URLSearchParams({ src, widths: WIDTHS })}`], { timeout: 20_000 }); // now and then a browser hangs
    const data = dom.match(/data-findings="([^"]*)"/)?.[1];
    if (data) return JSON.parse(decodeURIComponent(Buffer.from(data, 'base64').toString()));
  }
  return [{ kind: 'error', where: '', text: '', detail: '', width: WIDTHS[0] }];
}
