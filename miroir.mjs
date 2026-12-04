// Copie de secours de https://theovmd.com : toutes les pages + fichiers, en site statique.
import fs from 'fs'; import path from 'path';
const ORIGIN = 'https://theovmd.com', OUT = path.resolve('site');
const seeds = ['/', '/zenkub/supprimer-compte', '/confidentialite', '/assistance'];
const pages = new Set(), assets = new Set(), queue = [...seeds];
const clean = (u) => { try { const x = new URL(u, ORIGIN); if (x.origin !== ORIGIN) return null; return decodeURI(x.pathname); } catch { return null; } };
const isAsset = (p) => /\.[a-z0-9]{2,5}\/?$/i.test(p) || p.startsWith('/_next/');
function save(p, buf) { const f = path.join(OUT, p); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, buf); }
function scan(text, base) {
  for (const m of text.matchAll(/(?:href|src|content)=["']([^"']+)["']/g)) add(m[1], base);
  for (const m of text.matchAll(/url\(["']?([^"')]+)["']?\)/g)) add(m[1], base);
  for (const m of text.matchAll(/["'](\/_next\/[^"'\s]+)["']/g)) add(m[1], base);
  for (const m of text.matchAll(/(?:from|import)\s*["'](\.{1,2}\/[^"']+)["']/g)) add(m[1], base);
  for (const m of text.matchAll(/["'](\/[a-z0-9\-_/]*\.(?:png|jpe?g|svg|webp|mp3|mp4|ico|pdf|woff2?))["']/gi)) add(m[1], base);
}
function add(u, base) {
  if (/^(mailto|tel|data|javascript|#)/.test(u) || !/^(\/|https?:|\.)/.test(u) || /\s/.test(u)) return;
  const p = clean(new URL(u, ORIGIN + base).href); if (!p) return;
  if (isAsset(p)) assets.add(p.replace(/\/$/, "")); else if (!pages.has(p) && !queue.includes(p)) queue.push(p);
}
while (queue.length) {
  const p = queue.shift(); if (pages.has(p)) continue; pages.add(p);
  const r = await fetch(ORIGIN + p); if (!r.ok) { console.log('PAGE', r.status, p); continue; }
  if (!(r.headers.get('content-type') || '').includes('html')) { assets.add(p); continue; }
  const html = await r.text(); scan(html, p);
  save(p === '/' ? 'index.html' : p.replace(/\/$/, '') + '/index.html', html);
}
const done = new Set();
for (let i = 0; i < 5; i++) for (const a of [...assets]) {
  if (done.has(a)) continue; done.add(a);
  const r = await fetch(ORIGIN + a); if (!r.ok) { console.log('ASSET', r.status, a); continue; }
  const buf = Buffer.from(await r.arrayBuffer()); save(a, buf);
  if (/\.(css|js)$/.test(a)) scan(buf.toString('utf8'), a);
}
// 404 page
const r404 = await fetch(ORIGIN + '/page-inexistante-secours'); save('404.html', await r404.text());
console.log('pages', [...pages].filter(p => !isAsset(p)).length, 'fichiers', done.size);
console.log([...pages].join('\n'));
