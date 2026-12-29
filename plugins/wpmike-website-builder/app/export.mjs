// Packs the finished website for our hosting or any other host: export/website/ and export/website.zip.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { packFonts } from './fonts.mjs';
import { website } from './projects.mjs';
import { hiddenFromGoogle, withHead } from './settings.mjs';

const write = (file, text) => { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, text); };

/** website.json "redirects": { "/old/address/": "page.html" }. Links and search results of the old website keep working. Returns the ones that were written.
 * ours: our hosting answers /old with old.html, while a folder of that name only works there as /old/. Other hosts need the folder. */
function redirects(root, out, address, ours) {
  const done = {};
  for (const [from, to] of Object.entries(website(root).redirects ?? {})) {
    let parts;
    try { parts = decodeURIComponent(from.split(/[?#]/)[0]).split('/').filter((p) => p && !/^\.+$/.test(p)); } catch { continue; }
    const page = join(out, String(to).split('#')[0]);
    if (!parts.length || !existsSync(page)) continue;
    if (!/\.html?$/i.test(parts.at(-1))) { if (ours && !/\/$|\.\w+$/.test(from)) parts.push(`${parts.pop()}.html`); else parts.push('index.html'); }
    const file = join(out, ...parts), target = `${'../'.repeat(parts.length - 1)}${to}`, html = readFileSync(page, 'utf8'), head = (re) => html.match(re)?.[0] ?? '';
    if (existsSync(file)) continue;
    write(file, `<!DOCTYPE html>\n<html lang="${website(root).language}">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n${head(/<title>[^<]*<\/title>/i)}\n${head(/<meta[^>]+name="description"[^>]*>/i)}
<meta http-equiv="refresh" content="0; url=${target}">\n<link rel="canonical" href="${address ? new URL(to === 'index.html' ? '/' : to, address).href : target}">\n</head>\n<body><a href="${target}">${head(/(?<=<title>)[^<]*/i) || to}</a></body>\n</html>\n`);
    done[from] = String(to).split('#')[0];
  }
  return done;
}

/** For addresses that do not exist: a page in the design of the website instead of an error of the server. Made from the legal notice, the simplest page there is. */
function notFound(root, out) {
  const file = join(out, '404.html'), model = ['impressum.html', 'privacy.html', 'datenschutz.html'].map((f) => join(out, f)).find(existsSync), german = website(root).language === 'de';
  if (existsSync(file) || !model) return;
  const html = readFileSync(model, 'utf8'), [, open, inner] = html.match(/(<main\b[^>]*>)([\s\S]*?)<\/main>/i) ?? [], boxes = inner?.match(/^((?:\s*<(?:div|section|article)\b[^>]*>)*)\s*(<h1\b[^>]*>)/i);
  if (!boxes) return;
  const [title, text, home] = german ? ['Diese Seite gibt es nicht', 'Vielleicht hat sich die Adresse geändert. Alles Weitere steht auf der Startseite.', 'Zur Startseite'] : ['This page does not exist', 'Perhaps the address has changed. You find everything else on the home page.', 'To the home page'];
  const ends = [...boxes[1].matchAll(/<(\w+)/g)].map(([, tag]) => `</${tag}>`).reverse().join('');
  write(file, html.replace(/<main\b[\s\S]*?<\/main>/i, () => `${open}${boxes[1]}\n${boxes[2]}${title}</h1>\n<p>${text}</p>\n<p><a href="index.html">${home}</a></p>\n${ends}</main>`)
    .replace(/<title>[^<]*<\/title>/i, `<title>${title}</title>`).replace(/[ \t]*<meta[^>]+(?:property="og:|name="(?:description|robots|twitter:))[^>]*>\n?|[ \t]*<link[^>]+rel="canonical"[^>]*>\n?/gi, '')
    .replace(/<head>/i, `<head>\n<base href="/">\n<meta name="robots" content="noindex">\n<meta name="description" content="${text}">`)); // it is also shown for addresses in folders, where its files would not be found
}

/** The picture of a shared link needs its whole address, messengers show none otherwise. */
const wholePictures = (html, address) => html.replace(/<meta[^>]+(?:property|name)="(?:og:image(?::url|:secure_url)?|twitter:image)"[^>]*>/gi, (tag) => tag.replace(/(\scontent=")(?!https?:|data:)([^"]+)/i, (_, start, src) => start + new URL(src, address).href));

/** Returns the path of the ZIP file. address: the public address of a live website, for search engines. picture: the address of a draft, only for the picture of a shared link.
 * ours: it is packed for our hosting. onDone gets the folder and the redirects. */
export function exportSite(root, address = null, { picture = address, ours = false, onDone } = {}) {
  const out = join(root, 'export', 'website'), zip = join(root, 'export', 'website.zip');
  rmSync(out, { recursive: true, force: true });
  rmSync(zip, { force: true });
  cpSync(join(root, 'site'), out, { recursive: true, filter: (f) => !f.endsWith('.DS_Store') });

  packFonts(root, out); // only the fonts the website uses

  const pages = readdirSync(out).filter((f) => f.endsWith('.html') && f !== '404.html'), found = pages.filter((f) => !hiddenFromGoogle(readFileSync(join(out, f), 'utf8')));
  notFound(root, out);
  for (const f of pages) {
    const page = join(out, f);
    let html = readFileSync(page, 'utf8');
    if (picture) html = wholePictures(html, picture);
    // The public address belongs into every page
    if (address) {
      const url = new URL(f === 'index.html' ? '/' : f, address).href;
      html = html.replace(/\s*<link[^>]+rel="canonical"[^>]*>|\s*<meta[^>]+property="og:url"[^>]*>/gi, '').replace(/\s*<\/head>/i, () => `\n<link rel="canonical" href="${url}">\n<meta property="og:url" content="${url}">\n</head>`);
    }
    // Own code of the user (statistics, Search Console), last, so that it stays as it is. It never stands in site/, so the editor and the agents do not meet it
    writeFileSync(page, withHead(root, f, html));
  }
  if (address) {
    writeFileSync(join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${found.map((f) => `<url><loc>${new URL(f === 'index.html' ? '/' : f, address).href}</loc></url>`).join('\n')}\n</urlset>\n`);
    if (!existsSync(join(out, 'robots.txt'))) writeFileSync(join(out, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${new URL('/sitemap.xml', address).href}\n`);
  }
  const moved = redirects(root, out, address, ours);
  onDone?.(out, moved);

  // tar is part of macOS and Windows and writes ZIP files there; on Linux it is zip
  const names = readdirSync(out);
  if (process.platform === 'linux') execFileSync('zip', ['-qr', zip, ...names], { cwd: out });
  else execFileSync('tar', ['-a', '-cf', zip, ...names], { cwd: out });
  return zip;
}
