// Notifikasi Telegram (opsional). Aktif kalau TELEGRAM_TOKEN diisi dan bot sudah dihubungkan dari halaman admin.
import { appOf, jenisOf } from './apps.js';
const enc = new TextEncoder(), rp = n => 'Rp ' + Number(n).toLocaleString('id-ID');
async function api(env, cara, isi = {}) { // token ada di alamat, jadi alamat tidak pernah ditulis ke log atau pesan error
  let r, j; try { r = await fetch(`${env.TELEGRAM_API || 'https://api.telegram.org'}/bot${env.TELEGRAM_TOKEN.trim()}/${cara}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(isi), signal: AbortSignal.timeout(8000) }); j = await r.json(); } catch { throw new Error('Telegram tidak bisa dihubungi. Coba lagi.'); }
  if (!j.ok) throw new Error(r.status === 401 || r.status === 404 ? 'Token bot salah. Periksa TELEGRAM_TOKEN di Cloudflare.' : r.status === 403 ? 'Bot diblokir. Buka bot di Telegram, lalu tekan Mulai.' : 'Telegram menolak (' + r.status + ').'); return j.result;
}
// Kode pasangan: hanya orang yang membuka halaman admin yang bisa menghubungkan Telegram-nya.
async function pair(env) { const k = await crypto.subtle.importKey('raw', enc.encode(env.ADMIN_KEY), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return [...new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode('telegram|' + env.TELEGRAM_TOKEN)))].slice(0, 12).map(x => x.toString(16).padStart(2, '0')).join(''); }
const chat = async env => (await env.DB.prepare("SELECT isi FROM setelan WHERE nama = 'telegram'").first())?.isi;
export const status = async env => !env.TELEGRAM_TOKEN ? 'kosong' : await chat(env) ? 'aktif' : 'siap';
export async function atur(env, aksi) {
  if (!env.TELEGRAM_TOKEN) throw new Error('TELEGRAM_TOKEN belum diisi di Cloudflare.');
  if (aksi === 'mulai') return { link: `https://t.me/${(await api(env, 'getMe')).username}?start=${await pair(env)}` };
  if (aksi === 'hubungkan') {
    const kode = '/start ' + await pair(env), m = (await api(env, 'getUpdates', { offset: -100, allowed_updates: ['message'] })).map(u => u.message).findLast(m => m?.chat?.type === 'private' && m.text === kode);
    if (!m) throw new Error('Belum terbaca. Buka bot lewat tombol tadi, tekan Mulai, lalu coba lagi.');
    await api(env, 'sendMessage', { chat_id: m.chat.id, text: 'ASKER Admin terhubung. Donasi dan saran baru akan dikirim ke sini.' });
    await env.DB.prepare("INSERT OR REPLACE INTO setelan (nama, isi) VALUES ('telegram', ?)").bind(String(m.chat.id)).run(); return { ok: true };
  }
  if (aksi === 'putus') { await env.DB.prepare("DELETE FROM setelan WHERE nama = 'telegram'").run(); return { ok: true }; }
  if (aksi === 'uji') { const id = await chat(env); if (!id) throw new Error('Telegram belum terhubung.'); await api(env, 'sendMessage', { chat_id: id, text: 'Pesan uji dari ASKER Admin.' }); return { ok: true }; }
  throw new Error('Perintah tidak dikenal.');
}
// Telegram yang bermasalah tidak boleh menggagalkan pencatatan donasi atau saran.
export async function kirim(env, text) { try { if (!env.TELEGRAM_TOKEN) return; const id = await chat(env); if (id) await api(env, 'sendMessage', { chat_id: id, text, link_preview_options: { is_disabled: true } }); } catch (e) { console.error('telegram:', e.message); } }
export const donasi = (nominal, nama, pesan, kode) => `${kode ? appOf(kode) + '\n' : ''}${jenisOf(kode)} baru: ${rp(nominal)}\nDari: ${nama || 'Tanpa nama'}${pesan ? '\nPesan: ' + pesan : ''}\n\n${kode ? 'Kode ' + kode + ' dikonfirmasi otomatis.' : 'Tanpa kode. Konfirmasi manual di halaman admin.'}`;
export const saran = s => `PinaPDF\n${s.jenis === 'masalah' ? 'Laporan masalah' : 'Saran baru'}\n\n${s.pesan}\n${s.kontak ? '\nKontak: ' + s.kontak : ''}${s.versi ? '\nVersi ' + s.versi : ''}`;
