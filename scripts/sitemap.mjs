// Generuje public/sitemap.xml ze wszystkich indeksowalnych stron (*.html bez noindex).
// Adresy bez ".html" (Cloudflare Pages przekierowuje /strona.html → /strona).
// lastmod = data ostatniego commita pliku; plik zmieniony i niezatwierdzony = dzisiaj.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const SITE = 'https://dziuralodz.pl';
const PUB = path.resolve(import.meta.dirname, '..', 'public');
const today = new Date().toISOString().slice(0, 10);
const git = args => { try { return execFileSync('git', args, { cwd: PUB, encoding: 'utf8' }).trim(); } catch { return ''; } };

const files = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) { if (!e.name.startsWith('.') && e.name !== 'vendor') walk(f); }
    else if (e.name.endsWith('.html')) files.push(f);
  }
})(PUB);

const urls = files
  .filter(f => !/<meta name="robots" content="[^"]*noindex/.test(fs.readFileSync(f, 'utf8')))
  .map(f => {
    const rel = path.relative(PUB, f).split(path.sep).join('/');
    const loc = rel === 'index.html' ? '/' : '/' + rel.replace(/\.html$/, '');
    const dirty = git(['status', '--porcelain', '--', f]);
    const lastmod = dirty ? today : (git(['log', '-1', '--format=%cs', '--', f]) || today);
    return { loc: SITE + loc, lastmod };
  })
  .sort((a, b) => (a.loc === SITE + '/' ? -1 : b.loc === SITE + '/' ? 1 : a.loc.localeCompare(b.loc)));

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url>\n    <loc>${u.loc}</loc>\n    <lastmod>${u.lastmod}</lastmod>\n  </url>`).join('\n')}
</urlset>
`;
fs.writeFileSync(path.join(PUB, 'sitemap.xml'), xml);
console.log(`sitemap.xml: ${urls.length} adresów`);
