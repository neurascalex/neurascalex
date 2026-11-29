import fs from 'fs';
import path from 'path';

const upload = path.resolve('..', 'NeuraScaleX-Version-Two-v5', 'upload');
const origin = 'https://www.neurascalex.com';

function walk(dir, base = '') {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = `${base}/${entry.name}`;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, rel));
    else if (entry.name.endsWith('.html')) out.push({ full, rel });
  }
  return out;
}

function pagePath(rel) {
  if (rel === '/index.html') return '/';
  if (rel.endsWith('/index.html')) return rel.slice(0, -'index.html'.length);
  if (rel === '/404.html') return '/404';
  return null;
}

function meta(html, name) {
  const re = new RegExp(`<meta\\s+name="${name}"\\s+content="([^"]*)"`, 'i');
  const alt = new RegExp(`<meta\\s+content="([^"]*)"\\s+name="${name}"`, 'i');
  const m = html.match(re) || html.match(alt);
  return m ? decode(m[1]) : '';
}

function decode(value) {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function rewrite(html, urlPath) {
  const base = origin + (urlPath.endsWith('/') ? urlPath : `${urlPath}/`);
  return html.replace(/(href|src)="([^"]*)"/g, (match, attr, url) => {
    if (!url || /^(https?:|mailto:|tel:|#|\/\/)/i.test(url)) return match;
    const abs = new URL(url, base);
    if (abs.origin !== origin) return match;
    return `${attr}="${abs.pathname}${abs.search}${abs.hash}"`;
  });
}

const pages = {};
for (const file of walk(upload)) {
  const html = fs.readFileSync(file.full, 'utf8');
  const key = pagePath(file.rel);
  if (!key) continue;
  if (/http-equiv="refresh"/i.test(html)) continue;
  const body = html.match(/<body[^>]*>([\s\S]*)<\/body>/i);
  if (!body) continue;
  const title = decode((html.match(/<title>([^<]*)<\/title>/i) || [])[1] || 'NeuraScaleX');
  pages[key] = {
    title,
    description: meta(html, 'description'),
    robots: meta(html, 'robots') || 'index,follow',
    html: rewrite(body[1], key === '/' ? '/' : key),
  };
}

const outDir = path.resolve('content');
fs.mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, 'pages.generated.ts');
const source = `/* Generated from NeuraScaleX-Version-Two-v5. Do not edit by hand. */\nexport interface V5Page {\n  title: string;\n  description: string;\n  robots: string;\n  html: string;\n}\n\nexport const v5Pages: Record<string, V5Page> = ${JSON.stringify(pages)};\n`;
fs.writeFileSync(outFile, source);
console.log(`Wrote ${Object.keys(pages).length} pages`);
console.log(Object.keys(pages).sort().join('\n'));
