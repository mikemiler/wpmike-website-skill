// Small helpers that turn data into HTML. Everything that comes from files goes through esc().
import { t } from './strings.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const link = (url, text, look = '') => (/^(https?:\/\/|\/)/.test(url ?? '') ? `<a${look ? ` class="${look}"` : ''} href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}</a>` : '');
/** The website in its own window. The other address keeps the code of others there away from this dashboard, see server.mjs. */
export const ownWindow = (base, file) => `http://127.0.0.1:${location.port}${base}/site/${file}`;
/** A sentence for the chat, ready to copy. */
export const say = (text) => `<div class="say"><q>${esc(text)}</q><button class="btn btn-ghost btn-sm" type="button" data-do="copy" data-text="${esc(text)}">${t('copy')}</button></div>`;

/** The part of Markdown that the docs use: headings, lists, tables, bold. */
export function md(source) {
  const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`(.+?)`/g, '$1').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
  const out = [];
  let list = null, table = null, text = null;
  const close = () => {
    if (list) out.push(`<ul>${list.map((l) => `<li>${l}</li>`).join('')}</ul>`);
    if (table) out.push(`<table>${table.map((cells) => `<tr>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>`);
    if (text) out.push(`<p>${text.join(' ')}</p>`);
    list = table = text = null;
  };
  for (const line of source.replace(/<!--[\s\S]*?-->/g, '').split('\n').map((l) => l.trim())) {
    const heading = line.match(/^(#{1,4}) (.+)/), item = line.match(/^(?:[-*]|\d+\.) (?:\[[ x]\] )?(.+)/i);
    if (heading) { close(); out.push(`<h${Math.min(3, heading[1].length)}>${inline(heading[2])}</h${Math.min(3, heading[1].length)}>`); } else if (item) { if (!list) close(); (list ??= []).push(inline(item[1])); } else if (line.startsWith('|')) {
      if (!table) close();
      table ??= [];
      if (!/^[|\s:-]+$/.test(line)) table.push(line.replace(/^\||\|$/g, '').split('|').map((c) => inline(c.trim())));
    } else if (!line) close(); else { if (!text) close(); (text ??= []).push(inline(line)); }
  }
  close();
  return out.join('');
}

/** Previews start here, so that unchanged ones do not flicker, and the design shows its own lettering. */
export function bind(root, version = 0) {
  for (const f of root.querySelectorAll('iframe[data-src]')) f.src = `${f.dataset.src}?${Math.round(version)}`;
  for (const el of root.querySelectorAll('[data-font]')) Object.assign(el.style, { fontFamily: el.dataset.font, fontWeight: el.dataset.weight ?? '' });
}
