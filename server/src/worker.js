// Konfirmasi donasi aplikasi-aplikasi ASKER, dijalankan di Cloudflare Workers.
//   POST /saweria        dipanggil Saweria setiap ada donasi
//   GET  /cek?kode=...   dipanggil aplikasi: apakah kode perangkat ini sudah berdonasi?
//   POST /saran          kotak saran di PinaPDF
//   GET  /admin          aplikasi admin: daftar donatur dan konfirmasi manual. Bisa dipasang di PC dan HP.
import { ADMIN, MANIFEST, WORKER } from './admin.js';
import { ICONS } from './icons.js';
import * as tg from './telegram.js';
import { APPS } from './apps.js';
const TABLES = ['CREATE TABLE IF NOT EXISTS donatur (kode TEXT PRIMARY KEY, waktu TEXT, nominal INTEGER, cara TEXT)', 'CREATE TABLE IF NOT EXISTS tanpa_kode (id TEXT PRIMARY KEY, waktu TEXT, nominal INTEGER, nama TEXT, pesan TEXT)', 'CREATE TABLE IF NOT EXISTS saran (id TEXT PRIMARY KEY, waktu TEXT, jenis TEXT, pesan TEXT, kontak TEXT, versi TEXT, asal TEXT)', 'CREATE TABLE IF NOT EXISTS setelan (nama TEXT PRIMARY KEY, isi TEXT)'];
const json = (data, status = 200, lain = {}) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...lain } });
const TERBUKA = { 'Access-Control-Allow-Origin': '*' }; // hanya untuk /cek: aplikasi berbasis web memanggilnya dari alamat masing-masing
const enc = new TextEncoder(), hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
// Kode: AWALAN-XXXX-XXXX. Spasi, tanda hubung, dan huruf kecil dari donatur tetap diterima.
// Yang terakhir di pesan yang dipakai, supaya "PinaWash WASH-E2PM-8UQZ" tidak terbaca dari nama aplikasinya. PINA dicari belakangan karena juga awal nama aplikasi lain.
const PART = '[^A-Z0-9]{0,3}([A-HJ-NP-Z2-9]{4})', pola = awalan => new RegExp(`(?=(${awalan})${PART}${PART}(?![A-Z0-9]))`, 'g'), LAIN = pola(Object.keys(APPS).filter(a => a !== 'PINA').join('|')), PINA = pola('PINA');
export const findCode = text => { const t = String(text || '').toUpperCase(), m = [...t.matchAll(LAIN)].at(-1) || t.matchAll(PINA).next().value; return m ? `${m[1]}-${m[2]}-${m[3]}` : null; };
async function same(a, b) { const [x, y] = await Promise.all([a, b].map(s => crypto.subtle.digest('SHA-256', enc.encode(String(s))))); const p = new Uint8Array(x), q = new Uint8Array(y); let d = 0; for (let i = 0; i < p.length; i++) d |= p[i] ^ q[i]; return d === 0; }
async function signature(d, key) { const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return hex(await crypto.subtle.sign('HMAC', k, enc.encode(['version', 'id', 'amount_raw', 'donator_name', 'donator_email'].map(f => d[f]).join('')))); }
const confirm = (db, kode, waktu, nominal, cara) => db.prepare('INSERT OR IGNORE INTO donatur (kode, waktu, nominal, cara) VALUES (?, ?, ?, ?)').bind(kode, waktu, nominal, cara).run();

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), route = `${req.method} ${url.pathname}`;
    try {
      if (route === 'GET /') return new Response('Server donasi ASKER aktif.');
      if (route === 'GET /admin') return new Response(ADMIN, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; img-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'" } });
      if (route === 'GET /admin.webmanifest') return new Response(MANIFEST, { headers: { 'Content-Type': 'application/manifest+json' } });
      if (route === 'GET /admin-sw.js') return new Response(WORKER, { headers: { 'Content-Type': 'text/javascript', 'Cache-Control': 'no-cache' } });
      const icon = route.match(/^GET \/icon-(192|512)\.png$/); if (icon) return new Response(Uint8Array.from(atob(ICONS[icon[1]]), c => c.charCodeAt(0)), { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' } });
      if (route === 'GET /cek') {
        const kode = findCode(url.searchParams.get('kode')); if (!kode) return json({ ok: false }, 400, TERBUKA); await ready(env.DB);
        return json({ ok: !!await env.DB.prepare('SELECT 1 FROM donatur WHERE kode = ?').bind(kode).first() }, 200, TERBUKA);
      }
      if (route === 'POST /saweria') {
        if (!env.SAWERIA_STREAM_KEY) return json({ error: 'SAWERIA_STREAM_KEY belum diisi' }, 500); const sent = req.headers.get('Saweria-Callback-Signature'); if (!sent) return json({ error: 'tanpa tanda tangan' }, 401);
        let d; try { d = JSON.parse((await req.text()).slice(0, 20000)); } catch { return json({ error: 'bukan JSON' }, 400); } if (!d || !await same(sent, await signature(d, env.SAWERIA_STREAM_KEY))) return json({ error: 'tanda tangan salah' }, 403);
        await ready(env.DB); const kode = findCode(d.message), waktu = new Date().toISOString(), nominal = Math.round(+d.amount_raw) || 0;
        if (kode) await confirm(env.DB, kode, waktu, nominal, 'saweria'); // nama dan email donatur tidak disimpan
        else await env.DB.batch([env.DB.prepare('INSERT OR IGNORE INTO tanpa_kode (id, waktu, nominal, nama, pesan) VALUES (?, ?, ?, ?, ?)').bind(String(d.id), waktu, nominal, String(d.donator_name || '').slice(0, 80), String(d.message || '').slice(0, 300)), env.DB.prepare('DELETE FROM tanpa_kode WHERE waktu < ?').bind(new Date(Date.now() - 90 * 864e5).toISOString())]);
        ctx.waitUntil(tg.kirim(env, tg.donasi(nominal, String(d.donator_name || '').slice(0, 80), String(d.message || '').slice(0, 300), kode))); return json({ ok: true, kode: !!kode });
      }
      if (route === 'POST /saran') {
        let d; try { d = JSON.parse((await req.text()).slice(0, 12000)); } catch { return json({ error: 'bukan JSON' }, 400); } const cut = (v, n) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, n), pesan = cut(d?.pesan, 2000); if (pesan.length < 3) return json({ error: 'kosong' }, 400);
        await ready(env.DB); const now = Date.now(), jam = new Date(now - 36e5).toISOString(), asal = hex(await crypto.subtle.digest('SHA-256', enc.encode(`${env.ADMIN_KEY}|${new Date(now).toISOString().slice(0, 10)}|${req.headers.get('CF-Connecting-IP')}`))).slice(0, 16); // alamat IP tidak disimpan, hanya sidik hariannya untuk membatasi spam
        const [a, b] = await env.DB.batch([env.DB.prepare('SELECT COUNT(*) AS n FROM saran WHERE asal = ? AND waktu > ?').bind(asal, jam), env.DB.prepare('SELECT COUNT(*) AS n FROM saran WHERE waktu > ?').bind(jam)]); if (a.results[0].n >= 5 || b.results[0].n >= 200) return json({ error: 'terlalu sering' }, 429);
        const s = { jenis: d.jenis === 'masalah' ? 'masalah' : 'saran', pesan, kontak: cut(d.kontak, 120), versi: cut(d.versi, 40) };
        await env.DB.prepare('INSERT INTO saran (id, waktu, jenis, pesan, kontak, versi, asal) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(crypto.randomUUID(), new Date(now).toISOString(), s.jenis, pesan, s.kontak, s.versi, asal).run(); ctx.waitUntil(tg.kirim(env, tg.saran(s))); return json({ ok: true });
      }
      if (url.pathname.startsWith('/admin/')) {
        const key = req.headers.get('Authorization') || ''; if (!env.ADMIN_KEY || env.ADMIN_KEY.length < 12 || !await same(key, 'Bearer ' + env.ADMIN_KEY)) return json({ error: 'Kunci admin salah.' }, 401); await ready(env.DB);
        if (route === 'GET /admin/data') { const pilih = APPS[url.searchParams.get('app')] ? url.searchParams.get('app') : '', [a, b, c, s, p] = await env.DB.batch([env.DB.prepare('SELECT COUNT(*) AS n, COALESCE(SUM(nominal), 0) AS total FROM donatur'), env.DB.prepare('SELECT * FROM tanpa_kode ORDER BY waktu DESC LIMIT 100'), env.DB.prepare(`SELECT * FROM donatur ${pilih ? `WHERE substr(kode, 1, 4) = '${pilih}' ` : ''}ORDER BY waktu DESC LIMIT 200`), env.DB.prepare('SELECT id, waktu, jenis, pesan, kontak, versi FROM saran ORDER BY waktu DESC LIMIT 200'), env.DB.prepare('SELECT substr(kode, 1, 4) AS app, COUNT(*) AS n, COALESCE(SUM(nominal), 0) AS total FROM donatur GROUP BY app ORDER BY n DESC')]); return json({ per: p.results, telegram: await tg.status(env), saran: s.results, jumlah: a.results[0].n, total: a.results[0].total, tanpaKode: b.results, donatur: c.results }); }
        if (route === 'POST /admin/konfirmasi') { const q = await req.json(), kode = findCode(q.kode); if (!kode) return json({ error: 'Kode harus berbentuk seperti PINA-XXXX-XXXX atau BELL-XXXX-XXXX.' }, 400); const old = q.id ? await env.DB.prepare('SELECT waktu, nominal FROM tanpa_kode WHERE id = ?').bind(String(q.id)).first() : null; await confirm(env.DB, kode, old?.waktu || new Date().toISOString(), old?.nominal || 0, 'manual'); if (old) await env.DB.prepare('DELETE FROM tanpa_kode WHERE id = ?').bind(String(q.id)).run(); return json({ ok: true, kode }); }
        if (route === 'POST /admin/telegram') { const q = await req.json(); try { return json(await tg.atur(env, q.aksi)); } catch (e) { return json({ error: e.message }, 400); } }
        if (route === 'POST /admin/hapus') { const q = await req.json(); await env.DB.prepare(`DELETE FROM ${q.dari === 'saran' ? 'saran' : 'tanpa_kode'} WHERE id = ?`).bind(String(q.id)).run(); return json({ ok: true }); }
      }
      return json({ error: 'tidak ada' }, 404);
    } catch (e) { console.error(e); return json({ error: 'server bermasalah' }, 500); }
  }
};
let made = null; const ready = db => made ??= db.batch(TABLES.map(t => db.prepare(t))).catch(e => { made = null; throw e; });
