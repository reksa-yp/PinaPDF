// Konfirmasi donasi PinaPDF, dijalankan di Cloudflare Workers.
//   POST /saweria        dipanggil Saweria setiap ada donasi
//   GET  /cek?kode=...   dipanggil PinaPDF: apakah kode PC ini sudah berdonasi?
//   GET  /admin          halaman untuk mengonfirmasi donatur yang lupa menulis kode
const TABLES = ['CREATE TABLE IF NOT EXISTS donatur (kode TEXT PRIMARY KEY, waktu TEXT, nominal INTEGER, cara TEXT)', 'CREATE TABLE IF NOT EXISTS tanpa_kode (id TEXT PRIMARY KEY, waktu TEXT, nominal INTEGER, nama TEXT, pesan TEXT)'];
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const enc = new TextEncoder(), hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
// Kode: PINA-XXXX-XXXX. Spasi, tanda hubung, dan huruf kecil dari donatur tetap diterima.
export const findCode = text => { const m = String(text || '').toUpperCase().match(/PINA[^A-Z0-9]{0,3}([A-HJ-NP-Z2-9]{4})[^A-Z0-9]{0,3}([A-HJ-NP-Z2-9]{4})(?![A-Z0-9])/); return m ? `PINA-${m[1]}-${m[2]}` : null; };
async function same(a, b) { const [x, y] = await Promise.all([a, b].map(s => crypto.subtle.digest('SHA-256', enc.encode(String(s))))); const p = new Uint8Array(x), q = new Uint8Array(y); let d = 0; for (let i = 0; i < p.length; i++) d |= p[i] ^ q[i]; return d === 0; }
async function signature(d, key) { const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return hex(await crypto.subtle.sign('HMAC', k, enc.encode(['version', 'id', 'amount_raw', 'donator_name', 'donator_email'].map(f => d[f]).join('')))); }
const confirm = (db, kode, waktu, nominal, cara) => db.prepare('INSERT OR IGNORE INTO donatur (kode, waktu, nominal, cara) VALUES (?, ?, ?, ?)').bind(kode, waktu, nominal, cara).run();

export default {
  async fetch(req, env) {
    const url = new URL(req.url), route = `${req.method} ${url.pathname}`;
    try {
      if (route === 'GET /') return new Response('Server donasi PinaPDF aktif.');
      if (route === 'GET /admin') return new Response(ADMIN, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer' } });
      if (route === 'GET /cek') {
        const kode = findCode(url.searchParams.get('kode')); if (!kode) return json({ ok: false }, 400); await ready(env.DB);
        return json({ ok: !!await env.DB.prepare('SELECT 1 FROM donatur WHERE kode = ?').bind(kode).first() });
      }
      if (route === 'POST /saweria') {
        if (!env.SAWERIA_STREAM_KEY) return json({ error: 'SAWERIA_STREAM_KEY belum diisi' }, 500); const sent = req.headers.get('Saweria-Callback-Signature'); if (!sent) return json({ error: 'tanpa tanda tangan' }, 401);
        let d; try { d = JSON.parse((await req.text()).slice(0, 20000)); } catch { return json({ error: 'bukan JSON' }, 400); } if (!d || !await same(sent, await signature(d, env.SAWERIA_STREAM_KEY))) return json({ error: 'tanda tangan salah' }, 403);
        await ready(env.DB); const kode = findCode(d.message), waktu = new Date().toISOString(), nominal = Math.round(+d.amount_raw) || 0;
        if (kode) await confirm(env.DB, kode, waktu, nominal, 'saweria'); // nama dan email donatur tidak disimpan
        else await env.DB.batch([env.DB.prepare('INSERT OR IGNORE INTO tanpa_kode (id, waktu, nominal, nama, pesan) VALUES (?, ?, ?, ?, ?)').bind(String(d.id), waktu, nominal, String(d.donator_name || '').slice(0, 80), String(d.message || '').slice(0, 300)), env.DB.prepare('DELETE FROM tanpa_kode WHERE waktu < ?').bind(new Date(Date.now() - 90 * 864e5).toISOString())]);
        return json({ ok: true, kode: !!kode });
      }
      if (url.pathname === '/admin/data' || url.pathname === '/admin/konfirmasi') {
        const key = req.headers.get('Authorization') || ''; if (!env.ADMIN_KEY || env.ADMIN_KEY.length < 12 || !await same(key, 'Bearer ' + env.ADMIN_KEY)) return json({ error: 'Kunci admin salah.' }, 401); await ready(env.DB);
        if (route === 'GET /admin/data') { const [a, b] = await env.DB.batch([env.DB.prepare('SELECT COUNT(*) AS n FROM donatur'), env.DB.prepare('SELECT * FROM tanpa_kode ORDER BY waktu DESC LIMIT 100')]); return json({ jumlah: a.results[0].n, tanpaKode: b.results }); }
        if (route === 'POST /admin/konfirmasi') { const q = await req.json(), kode = findCode(q.kode); if (!kode) return json({ error: 'Kode harus berbentuk PINA-XXXX-XXXX.' }, 400); await confirm(env.DB, kode, new Date().toISOString(), 0, 'manual'); if (q.id) await env.DB.prepare('DELETE FROM tanpa_kode WHERE id = ?').bind(String(q.id)).run(); return json({ ok: true, kode }); }
      }
      return json({ error: 'tidak ada' }, 404);
    } catch (e) { console.error(e); return json({ error: 'server bermasalah' }, 500); }
  }
};
let made = null; const ready = db => made ??= db.batch(TABLES.map(t => db.prepare(t))).catch(e => { made = null; throw e; });

const ADMIN = `<!DOCTYPE html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Donasi PinaPDF</title>
<style>body{margin:0;font:16px/1.5 system-ui,sans-serif;color:#14284a;background:#fff}header{background:#102f5e;color:#fff;padding:18px max(16px,calc(50vw - 360px))}h1{font-size:22px;margin:0}main{max-width:720px;margin:auto;padding:20px 16px}form{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 20px}input{flex:1 1 220px;font:inherit;padding:10px 12px;border:1px solid #c4cfdf;border-radius:9px}button{font:inherit;font-weight:600;padding:10px 16px;border:0;border-radius:9px;background:#f5b42d;color:#14284a;cursor:pointer}li{border-top:1px solid #d5dce8;padding:10px 0;list-style:none}ul{padding:0}small{color:#56657f;display:block}#msg{min-height:24px;font-weight:600}</style>
<header><h1>Donasi PinaPDF</h1></header><main><form id="in"><input id="key" type="password" placeholder="Kunci admin" autocomplete="current-password" required><button>Masuk</button></form><p id="msg" role="status"></p>
<div id="app" hidden><p id="n"></p><form id="ok"><input id="kode" placeholder="PINA-XXXX-XXXX" required><button>Konfirmasi kode ini</button></form><h2>Donasi tanpa kode</h2><p>Minta donatur mengirim kode dari pop up PinaPDF, lalu isi di kolom atas.</p><ul id="list"></ul></div></main>
<script>const $=i=>document.getElementById(i);let key='';const call=async(p,b)=>{const r=await fetch(p,{method:b?'POST':'GET',headers:{Authorization:'Bearer '+key},body:b&&JSON.stringify(b)}),j=await r.json();if(!r.ok)throw new Error(j.error);return j};
async function load(){const d=await call('/admin/data');$('in').hidden=true;$('app').hidden=false;$('n').textContent=d.jumlah+' PC sudah terkonfirmasi.';$('list').replaceChildren(...d.tanpaKode.map(x=>{const l=document.createElement('li'),s=document.createElement('small');l.textContent=(x.nama||'Tanpa nama')+', Rp '+x.nominal.toLocaleString('id-ID');s.textContent=new Date(x.waktu).toLocaleString('id-ID')+(x.pesan?' · '+x.pesan:'');l.append(s);return l}))}
$('in').onsubmit=async e=>{e.preventDefault();key=$('key').value;$('msg').textContent='';try{await load()}catch(x){$('msg').textContent=x.message}};
$('ok').onsubmit=async e=>{e.preventDefault();try{const r=await call('/admin/konfirmasi',{kode:$('kode').value});$('kode').value='';$('msg').textContent=r.kode+' dikonfirmasi.';await load()}catch(x){$('msg').textContent=x.message}};</script></html>`;
