// Menjalankan server/src/worker.js secara lokal dengan SQLite bawaan Node sebagai pengganti Cloudflare D1.
import http from 'node:http'; import { createHmac } from 'node:crypto'; import { DatabaseSync } from 'node:sqlite'; import assert from 'node:assert/strict'; import { pathToFileURL } from 'node:url';
import worker, { findCode } from '../server/src/worker.js';
const KEY = 'stream-key-uji', ADMIN = 'kunci-admin-uji-123';
export async function server() {
  const db = new DatabaseSync(':memory:'), stmt = (sql, args = []) => ({ bind: (...a) => stmt(sql, a), run: async () => db.prepare(sql).run(...args), first: async () => db.prepare(sql).get(...args) ?? null, all: async () => ({ results: db.prepare(sql).all(...args) }) }), DB = { prepare: stmt, batch: async l => Promise.all(l.map(s => s.all())) };
  const s = http.createServer(async (q, r) => { const body = []; for await (const c of q) body.push(c); const res = await worker.fetch(new Request('http://x' + q.url, { method: q.method, headers: q.headers, body: body.length ? Buffer.concat(body) : undefined }), { DB, SAWERIA_STREAM_KEY: KEY, ADMIN_KEY: ADMIN }); r.writeHead(res.status, Object.fromEntries(res.headers)); r.end(Buffer.from(await res.arrayBuffer())); });
  await new Promise(r => s.listen(0, '127.0.0.1', r)); return { url: `http://127.0.0.1:${s.address().port}`, close: () => s.close() };
}
let n = 0; export async function donate(url, message, key = KEY) {
  const d = { version: '2022.01', created_at: '2027-01-01T12:00:00+07:00', id: 'uji-' + ++n, type: 'donation', amount_raw: 25000, cut: 1250, donator_name: 'Budi', donator_email: 'budi@example.com', message };
  return (await fetch(url + '/saweria', { method: 'POST', headers: { 'Saweria-Callback-Signature': createHmac('sha256', key).update(d.version + d.id + d.amount_raw + d.donator_name + d.donator_email).digest('hex') }, body: JSON.stringify(d) })).status;
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  assert.equal(findCode('halo pina 7k3f 9qxm ya'), 'PINA-7K3F-9QXM'); assert.equal(findCode('PINA7K3F9QXM'), 'PINA-7K3F-9QXM'); assert.equal(findCode('pinapdf bagus'), null);
  const { url, close } = await server(), cek = async k => (await fetch(`${url}/cek?kode=${k}`)).json(), admin = (p, key, body) => fetch(url + p, { method: body ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + key }, body: body && JSON.stringify(body) });
  assert.deepEqual(await cek('PINA-7K3F-9QXM'), { ok: false }); assert.equal((await fetch(url + '/saweria', { method: 'POST', body: '{}' })).status, 401); assert.equal(await donate(url, 'PINA-7K3F-9QXM', 'salah'), 403); assert.deepEqual(await cek('PINA-7K3F-9QXM'), { ok: false });
  assert.equal(await donate(url, 'semoga sukses pina-7k3f-9qxm'), 200); assert.deepEqual(await cek('PINA-7K3F-9QXM'), { ok: true }); assert.equal(await donate(url, 'lupa kode'), 200);
  assert.equal((await admin('/admin/data', 'salah')).status, 401); const d = await (await admin('/admin/data', ADMIN)).json(); assert.equal(d.jumlah, 1); assert.equal(d.tanpaKode[0].pesan, 'lupa kode'); assert.ok(!JSON.stringify(d).includes('budi@'));
  assert.equal((await admin('/admin/konfirmasi', ADMIN, { kode: 'PINA-AAAA-BBBB', id: d.tanpaKode[0].id })).status, 200); const d2 = await (await admin('/admin/data', ADMIN)).json(); assert.deepEqual([d2.jumlah, d2.total, d2.tanpaKode.length], [2, 50000, 0]); assert.equal((await admin('/admin/hapus', 'salah', { id: 'x' })).status, 401); const man = await (await fetch(url + '/admin.webmanifest')).json(); assert.equal(man.display, 'standalone'); assert.equal((await fetch(url + man.icons[0].src)).headers.get('content-type'), 'image/png'); assert.deepEqual(await cek('PINA-AAAA-BBBB'), { ok: true }); close(); console.log('Server donasi lulus uji');
}
