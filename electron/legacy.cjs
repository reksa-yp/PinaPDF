// Versi Windows 7 memakai Electron 22 (Chromium 108), versi terakhir yang mendukung Windows 7.
// File ini mengisi fungsi yang belum ada di sana. Di Electron baru tidak mengubah apa pun.
const { net, protocol } = require('electron'), fs = require('node:fs');
const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', png: 'image/png', svg: 'image/svg+xml', woff2: 'font/woff2', json: 'application/json', wasm: 'application/wasm' };
// light-dark() dan color-mix() baru ada di Chromium 123 dan 111
function oldCss(css) {
  const light = [], dark = []; css = css.replace(/color-mix\(in srgb,\s*var\(--c\)[^)]*\)/g, 'transparent;box-shadow:inset 0 -3px var(--c)')
    .replace(/light-dark\(([^(),]+|[^(),]+\([^()]*\)),\s*([^(),]+|[^(),]+\([^()]*\))\)/g, (_m, a, b) => { const n = `--ld${light.length}`; light.push(`${n}:${a}`); dark.push(`${n}:${b}`); return `var(${n})`; });
  return `:root{${light.join(';')}}@media(prefers-color-scheme:dark){:root{${dark.join(';')}}}\n${css}`;
}
function serve(scheme, find) {
  protocol.registerBufferProtocol(scheme, (req, done) => {
    const file = find(req.url); if (!file) return done({ statusCode: 404, data: Buffer.alloc(0) });
    fs.readFile(file, (e, data) => { if (e) return done({ statusCode: 404, data: Buffer.alloc(0) }); const ext = file.split('.').pop().toLowerCase(); done({ mimeType: TYPES[ext] || 'application/octet-stream', charset: /^(html|js|mjs|css|json|svg)$/.test(ext) ? 'utf-8' : undefined, data: ext === 'css' && file.endsWith('style.css') ? Buffer.from(oldCss(data.toString('utf8'))) : data }); });
  });
}
const request = (url, { method = 'GET', body, signal } = {}) => net.fetch ? net.fetch(url, { method, body, signal }) : new Promise((ok, fail) => {
  const r = net.request({ url, method }); r.on('error', fail); signal?.addEventListener('abort', () => { r.abort(); fail(new Error('timeout')); });
  r.on('response', s => { const all = []; s.on('data', c => all.push(c)); s.on('error', fail); s.on('end', () => ok({ ok: s.statusCode >= 200 && s.statusCode < 300, status: s.statusCode, json: async () => JSON.parse(Buffer.concat(all).toString('utf8')) })); }); if (body) r.write(body); r.end();
});
module.exports = { serve, request, old: !protocol.handle };
