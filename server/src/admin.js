import { APPS } from './apps.js';
// Aplikasi admin donasi untuk semua aplikasi ASKER. Bisa dipasang di PC dan HP (PWA).
export const MANIFEST = JSON.stringify({ name: 'ASKER Admin', short_name: 'ASKER Admin', description: 'Donatur dan saran aplikasi ASKER', lang: 'id', id: '/admin', start_url: '/admin', scope: '/', display: 'standalone', background_color: '#102f5e', theme_color: '#102f5e', icons: [192, 512].flatMap(n => ['any', 'maskable'].map(purpose => ({ src: `/icon-${n}.png`, sizes: `${n}x${n}`, type: 'image/png', purpose }))) });
// Halaman admin selalu diambil dari internet. Salinannya hanya dipakai saat tidak ada koneksi; data donasi tidak pernah disimpan.
export const WORKER = `const C = 'admin-2';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(['/admin', '/icon-192.png']))); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => { const p = new URL(e.request.url).pathname; if (e.request.method !== 'GET' || !['/admin', '/icon-192.png'].includes(p)) return; e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(p, k)); } return r; }).catch(() => caches.match(p))); });`;

export const ADMIN = `<!DOCTYPE html>
<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>ASKER Admin</title>
<link rel="manifest" href="/admin.webmanifest"><link rel="icon" href="/icon-192.png"><link rel="apple-touch-icon" href="/icon-192.png"><meta name="theme-color" content="#102f5e"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="ASKER Admin">
<style>
:root{--navy:#102f5e;--mango:#f5b42d;--ink:#14284a;--mute:#56657f;--line:#d5dce8}*{box-sizing:border-box;min-width:0}[hidden]{display:none!important}
body{margin:0;font:16px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--ink);background:#fff}
header{background:var(--navy);color:#fff;padding:calc(12px + env(safe-area-inset-top)) max(16px,calc(50vw - 380px)) 12px;display:flex;align-items:center;gap:10px}header img{width:40px;height:40px;border-radius:10px}h1{font-size:20px;line-height:1.2;margin:0;flex:1}header button{background:#1f447d;color:#fff}
main{max-width:760px;margin:auto;padding:20px 16px calc(40px + env(safe-area-inset-bottom))}h2{font-size:19px;margin:28px 0 4px}p{margin:0 0 12px;color:var(--mute)}
form{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 8px}input:not([type=checkbox]){flex:1 1 200px;font:inherit;min-height:46px;padding:8px 14px;border:1px solid #c4cfdf;border-radius:12px;color:inherit;background:#fff}label{display:flex;gap:8px;align-items:center;flex-basis:100%;color:var(--mute)}input[type=checkbox]{width:20px;height:20px;accent-color:#2f8f4e}
button{font:inherit;font-weight:600;min-height:44px;padding:8px 16px;border:0;border-radius:12px;background:#eef2f8;color:var(--ink);cursor:pointer}button.main{background:var(--mango)}select{font:inherit;min-height:44px;padding:8px 12px;border:1px solid #c4cfdf;border-radius:12px;color:inherit;background:#fff}#per{display:flex;flex-wrap:wrap;gap:4px 20px;color:var(--mute);margin-top:10px}#per b{color:var(--ink)}button:focus-visible,select:focus-visible,input:focus-visible{outline:3px solid #1557a8;outline-offset:2px}
.sum{display:grid;grid-template-columns:1fr 1fr;gap:12px}.sum div{background:#eef2f8;border-radius:16px;padding:14px 18px;color:var(--mute)}.sum b{display:block;font-size:clamp(22px,6vw,30px);line-height:1.2;color:var(--ink);font-variant-numeric:tabular-nums}
ul{list-style:none;margin:0;padding:0}li{border-top:1px solid var(--line);padding:12px 0;display:flex;gap:10px 14px;align-items:center;flex-wrap:wrap}li>div{flex:1 1 220px;overflow-wrap:anywhere}li b{display:block}li b.say{font-weight:500;white-space:pre-wrap}li small{color:var(--mute);font-size:14px}li.new{background:#d9f0de;margin:0 -12px;padding:12px;border-radius:12px;border-color:transparent}.none{color:var(--mute)}
a.main{display:inline-flex;align-items:center;font-weight:600;min-height:44px;padding:8px 16px;border-radius:12px;background:var(--mango);color:var(--ink);text-decoration:none}a.main:focus-visible{outline:3px solid #1557a8;outline-offset:2px}.acts{display:flex;gap:8px;flex-wrap:wrap}@media(max-width:560px){li>div{flex-basis:100%}}
#msg:not(:empty){position:sticky;top:0;z-index:2;background:#fff;padding:10px 0}#msg{min-height:24px;color:var(--ink);font-weight:600;margin:10px 0}#when{font-size:14px;margin-top:10px}
</style></head><body>
<header><img src="/icon-192.png" alt=""><h1>ASKER Admin</h1><button id="inst" hidden>Pasang aplikasi</button><button id="out" hidden>Keluar</button></header>
<main>
<form id="in"><input id="key" type="password" placeholder="Kunci admin" aria-label="Kunci admin" autocomplete="current-password" required><button class="main">Masuk</button><label><input id="keep" type="checkbox" checked>Tetap masuk di perangkat ini</label></form>
<p id="msg" role="status"></p>
<div id="app" hidden>
<div class="sum"><div><b id="n"></b>donatur terkonfirmasi</div><div><b id="t"></b>total lewat kode</div></div>
<p id="when"></p>
<label id="fl">Aplikasi <select id="fil" aria-label="Saring donatur menurut aplikasi"><option value="">Semua aplikasi</option>${Object.entries(APPS).map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></label><div id="per"></div>
<h2>Saran dan masalah</h2><ul id="ide"></ul>
<h2>Konfirmasi manual</h2><p>Untuk donatur yang lupa menulis kode. Minta kode dari pop up di aplikasinya. Awalan kode menunjukkan aplikasinya.</p>
<form id="ok"><input id="kode" placeholder="BELL-XXXX-XXXX" aria-label="Kode donatur" autocapitalize="characters" autocomplete="off" required><button class="main">Konfirmasi</button></form>
<h2>Donasi tanpa kode</h2><ul id="list"></ul>
<h2>Donatur terkonfirmasi</h2><ul id="done"></ul>
<h2>Notifikasi Telegram</h2><p id="tgt"></p><div id="tgb" class="acts"></div>
</div>
<p id="ios" hidden>Untuk memasang di iPhone atau iPad: buka halaman ini di Safari, tekan tombol Bagikan, lalu pilih Tambah ke Layar Utama.</p>
</main>
<script>
const $ = i => document.getElementById(i), rp = n => 'Rp ' + Number(n).toLocaleString('id-ID'), tgl = w => new Date(w).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} } };
let key = store.get('kunci') || '', seen = null;
const APPS = ${JSON.stringify(APPS)}, app = k => APPS[k.slice(0, 4)] || '';
async function call(p, b) { let r; try { r = await fetch(p, { method: b ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + key }, body: b && JSON.stringify(b), cache: 'no-store' }); } catch { throw new Error('Tidak ada koneksi internet.'); } const j = await r.json(); if (!r.ok) { const e = new Error(j.error); e.status = r.status; throw e; } return j; }
const make = (t, x, c) => { const e = document.createElement(t); if (x != null) e.textContent = x; if (c) e.className = c; return e; }, button = (x, f) => { const b = make('button', x); b.type = 'button'; b.onclick = f; return b; };
function row(id, title, sub, acts) { const l = make('li', null, seen && !seen.has(id) ? 'new' : ''), d = make('div'); d.append(make('b', title), make('small', sub)); l.append(d, ...acts); return l; }
async function load() {
  const d = await call('/admin/data?app=' + $('fil').value); $('in').hidden = true; $('app').hidden = $('out').hidden = false; const f = $('fil').value, per = Object.fromEntries(d.per.map(x => [x.app, x])), now1 = f ? per[f] || { n: 0, total: 0 } : { n: d.jumlah, total: d.total }; $('n').textContent = now1.n; $('t').textContent = rp(now1.total); $('per').replaceChildren(...(f ? [] : d.per.map(x => { const s = make('span', (APPS[x.app] || x.app) + ' '); s.append(make('b', x.n)); return s; }))); $('when').textContent = 'Diperbarui ' + new Date().toLocaleTimeString('id-ID') + '. Halaman ini memeriksa donasi dan saran baru tiap 30 detik.';
  $('list').replaceChildren(...(d.tanpaKode.length ? d.tanpaKode.map(x => row(x.id, (x.nama || 'Tanpa nama') + ', ' + rp(x.nominal), tgl(x.waktu) + (x.pesan ? ' · ' + x.pesan : ''), [button('Konfirmasi', () => { pick = x.id; $('msg').textContent = 'Isi kode milik ' + (x.nama || 'donatur ini') + '.'; $('kode').focus(); }), button('Hapus', async () => { if (confirm('Hapus donasi ini dari daftar? Di Saweria tidak terhapus.')) act(() => call('/admin/hapus', { id: x.id }), 'Dihapus dari daftar.'); })])) : [make('li', 'Tidak ada.', 'none')]));
  const dl = d.donatur.filter(x => !f || x.kode.startsWith(f)); $('done').replaceChildren(...(dl.length ? dl.map(x => row(x.kode, x.kode, app(x.kode) + ' · ' + tgl(x.waktu) + ' · ' + (x.nominal ? rp(x.nominal) : 'nominal tidak tercatat') + (x.cara === 'manual' ? ' · manual' : ''), [])) : [make('li', 'Belum ada.', 'none')]));
  $('ide').replaceChildren(...(d.saran.length ? d.saran.map(x => { const l = row(x.id, x.pesan, (x.jenis === 'masalah' ? 'Masalah' : 'Saran') + ' · ' + tgl(x.waktu) + (x.versi ? ' · PinaPDF ' + x.versi : '') + (x.kontak ? ' · Kontak: ' + x.kontak : ''), [button('Hapus', () => { if (confirm('Hapus saran ini?')) act(() => call('/admin/hapus', { id: x.id, dari: 'saran' }), 'Saran dihapus.'); })]); l.querySelector('b').className = 'say'; return l; }) : [make('li', 'Belum ada.', 'none')]));
  telegram(d.telegram);
  const now = new Set([...d.saran.map(x => x.id), ...d.tanpaKode.map(x => x.id), ...d.donatur.map(x => x.kode)]); if (!seen) seen = now; if (document.visibilityState === 'visible') setTimeout(() => { seen = now; }, 20000);
}
let tgLink = '', tgNow = ''; function telegram(s) {
  const now = s + tgLink; if (now === tgNow) return; tgNow = now; const run = (aksi, done) => act(() => call('/admin/telegram', { aksi }).then(r => { if (aksi === 'mulai') tgLink = r.link; else if (aksi !== 'uji') tgLink = ''; }), done);
  const say = (t, ...b) => { $('tgt').textContent = t; $('tgb').replaceChildren(...b); };
  if (s === 'kosong') say('Belum aktif. Isi TELEGRAM_TOKEN di pengaturan Cloudflare dulu.');
  else if (s === 'aktif') say('Aktif. Donasi dan saran baru dikirim ke Telegram Anda.', button('Kirim pesan uji', () => run('uji', 'Pesan uji terkirim.')), button('Putuskan', () => { if (confirm('Hentikan notifikasi Telegram?')) run('putus', 'Telegram diputuskan.'); }));
  else if (!tgLink) { const b = button('Hubungkan Telegram', () => run('mulai', '')); b.className = 'main'; say('Token sudah terisi. Hubungkan dengan akun Telegram Anda.', b); }
  else { const a = make('a', 'Buka bot di Telegram', 'main'); a.href = tgLink; a.target = '_blank'; a.rel = 'noopener noreferrer'; say('Buka bot, tekan Mulai (Start), lalu kembali ke sini.', a, button('Sudah saya tekan', () => run('hubungkan', 'Telegram terhubung.'))); }
}
let pick = null; async function act(f, done) { try { const r = await f(); await load(); $('msg').textContent = typeof done === 'function' ? done(r) : done; } catch (e) { $('msg').textContent = e.message; } }
function leave(m) { key = ''; store.set('kunci', null); $('app').hidden = $('out').hidden = true; $('in').hidden = false; $('key').value = ''; $('msg').textContent = m || ''; }
$('in').onsubmit = async e => { e.preventDefault(); key = $('key').value; try { await load(); $('msg').textContent = ''; if ($('keep').checked) store.set('kunci', key); $('key').value = ''; } catch (x) { $('msg').textContent = x.message; } };
$('ok').onsubmit = e => { e.preventDefault(); const id = pick; pick = null; act(() => call('/admin/konfirmasi', { kode: $('kode').value, id }), r => { $('kode').value = ''; return r.kode + ' dikonfirmasi untuk ' + app(r.kode) + '.'; }); };
$('fil').onchange = () => load().catch(e => $('msg').textContent = e.message);
$('out').onclick = () => leave('Anda sudah keluar.');
const refresh = () => { if (key && !$('app').hidden && document.visibilityState === 'visible') load().catch(e => e.status === 401 ? leave(e.message) : $('when').textContent = e.message); }; setInterval(refresh, 30000); document.addEventListener('visibilitychange', refresh);
if (key) load().catch(e => e.status === 401 ? leave(e.message) : ($('msg').textContent = e.message));
let prompt = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; $('inst').hidden = false; }); addEventListener('appinstalled', () => { $('inst').hidden = true; }); $('inst').onclick = async () => { if (!prompt) return; prompt.prompt(); await prompt.userChoice; prompt = null; $('inst').hidden = true; };
if (/iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone) $('ios').hidden = false;
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/admin-sw.js').catch(() => {});
</script></body></html>`;
