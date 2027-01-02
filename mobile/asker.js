// Dukungan Saweria, update, yang baru, saran, dan bahasa. Versi Google Play tidak memuat Saweria dan cek update: keduanya diurus Play.
import { $, el, icon, toast, modal, field, select, pref } from './engine/ui.js';
import { lang, tr } from './engine/i18n.js';
import { baru, newer } from './baru.js';
import { info, copy, visit } from './pc.js';
const SERVER = 'https://pinapdf-donasi.reksayp.workers.dev', N = window.PinaNative, code = N?.kode() || 'PINA-DEMO-HP22'; let ui = null, timer = 0;
const list = a => { const u = el('ul', 'news'); for (const x of a) u.append(el('li', '', x)); return u; };
export const sayaSudah = () => pref.get('donasi', '') === code;
async function cek() { if (sayaSudah()) return true; try { const r = await fetch(`${SERVER}/cek?kode=${code}`, { cache: 'no-store', signal: AbortSignal.timeout(8000) }); if (!r.ok) return null; const ok = (await r.json()).ok === true; if (ok) pref.set('donasi', code); return ok; } catch { return null; } }
function thanks() { clearInterval(timer); timer = 0; if ($('sheet').querySelector('.kode')) ui.shut(); toast(tr`Terima kasih atas dukungannya! Pesan ini tidak akan muncul lagi.`); }
export function dukung() {
  if (sayaSudah()) return ui.sheet(tr`Aplikasi ini gratis`, tr`Terima kasih, Anda sudah mendukung PinaPDF.`, [ui.btns([tr`Tutup`, ui.shut, 'main'])]);
  const say = el('p', 'state'), box = el('div', 'kode'), b = el('button', 'line', tr`Salin kode`), ol = el('ol', 'langkah'), qr = el('img', 'qr'); say.setAttribute('role', 'status'); b.onclick = async () => { await copy(code); say.textContent = tr`Kode disalin. Tempel di kolom pesan Saweria.`; }; box.append(el('b', '', code), b); qr.src = 'img/saweria-qr.png'; qr.alt = tr`QR Saweria`;
  for (const [t, ...x] of [[tr`Salin kode ini (wajib)`, box], [tr`Buka Saweria dan isi nominalnya`], [tr`Masukkan kode ke kolom pesan`], [tr`Selesaikan pembayaran`]]) { const li = el('li', '', t); li.append(...x); ol.append(li); }
  const go = async () => { await copy(code); say.textContent = tr`Kode sudah disalin. Tempel di kolom pesan Saweria. Menunggu donasi Anda…`; const until = Date.now() + 18e5; clearInterval(timer); timer = setInterval(async () => { if (Date.now() > until) { clearInterval(timer); timer = 0; } else if (await cek()) thanks(); }, 6000); visit('https://saweria.co/reksayp'); };
  const check = async () => { say.textContent = tr`Memeriksa donasi…`; const r = await cek(); if (r) thanks(); else say.textContent = r === null ? tr`Tidak bisa memeriksa donasi. Cek koneksi internet.` : tr`Donasi dengan kode ini belum masuk. Coba lagi sebentar lagi.`; };
  ui.sheet(tr`Aplikasi ini gratis`, tr`PinaPDF bisa dipakai tanpa biaya. Kalau aplikasi ini membantu, dukung pengembangannya lewat Saweria. Nominalnya bebas.`, [ol, say, ui.btns([tr`Salin kode dan buka Saweria`, go, 'main']), ui.btns([tr`Nanti saja`, ui.shut], [tr`Saya sudah donasi`, check])]);
}
export const yangBaru = (l = baru.slice(0, 1)) => ui.sheet(tr`Yang baru di PinaPDF ${l[0].v}`, '', [...l.flatMap((c, i) => [...(i ? [el('h2', '', tr`Versi ${c.v}`)] : []), list(c[lang])]), ui.btns([tr`Mengerti`, ui.shut, 'main'])]);
function notes(body) { const [en, id] = String(body || '').split(/^#+\s*Bahasa Indonesia\s*$/m); return ((lang === 'id' && id) || en).split('\n').filter(l => /^\s*[-*] /.test(l)).map(l => l.replace(/^\s*[-*] /, '').trim()).slice(0, 12); }
export async function cekUpdate(diam) { // rilis Android di GitHub memakai tag android-1.2.3
  if (info.play) return; if (!diam) toast(tr`Memeriksa update…`); try {
    const r = await fetch('https://api.github.com/repos/reksa-yp/PinaPDF/releases?per_page=20', { signal: AbortSignal.timeout(10000) }); if (!r.ok) throw 0; let best = null; for (const x of await r.json()) { const v = /^android-(\d+\.\d+\.\d+)$/.exec(x.tag_name)?.[1], apk = x.assets?.find(a => /\.apk$/.test(a.name))?.browser_download_url; if (v && apk?.startsWith('https://github.com/reksa-yp/PinaPDF/') && !x.draft && newer(v, best?.v || info.versi)) best = { v, apk, isi: notes(x.body) }; }
    pref.set('cek', Date.now()); if (!best) return diam || toast(tr`PinaPDF sudah versi terbaru.`); ui.sheet(tr`PinaPDF ${best.v} sudah tersedia`, tr`Versi yang terpasang sekarang ${info.versi}.`, [list(best.isi), el('p', '', 'File dan catatan Anda tetap ada setelah diperbarui.'), ui.btns([tr`Nanti saja`, ui.shut], ['Unduh', () => { ui.shut(); visit(best.apk); toast('Setelah selesai diunduh, buka file APK-nya untuk memasang.'); }, 'main'])]);
  } catch { if (!diam) toast(tr`Tidak bisa memeriksa update. Cek koneksi internet.`); }
}
export async function saran() {
  const d = pref.get('saran', {}), t = el('textarea'), j = select([['saran', 'Saran'], ['masalah', 'Masalah']], d.jenis || 'saran'), k = el('input'); t.rows = 4; t.maxLength = 2000; k.maxLength = 120; t.value = d.pesan || ''; k.value = d.kontak || ''; const now = () => ({ jenis: j.value, pesan: t.value.trim(), kontak: k.value.trim() }); for (const x of [t, j, k]) x.oninput = () => pref.set('saran', now());
  if (!await modal('Kirim saran', [field('Jenis', j), field('Pesan', t), field('Kontak (boleh kosong)', k)], [['Batal', null], ['Kirim', 1, 'main']])) return; const s = now(); if (s.pesan.length < 3) return toast('Tulis dulu pesannya.'); if (!N) return toast('Di demo ini saran belum terkirim. Di aplikasinya, saran langsung masuk ke ASKER.');
  toast('Mengirim…'); addEventListener('android:saran', e => { if (e.detail.ok) { pref.set('saran', {}); toast('Terima kasih, sarannya sudah terkirim.'); } else toast('Saran belum terkirim. Tulisannya tersimpan, coba lagi nanti.'); }, { once: true }); N.saran(JSON.stringify({ ...s, versi: `Android ${info.versi}` }));
}
export async function bahasa() { const s = select([['id', 'Bahasa Indonesia'], ['en', 'English']], lang); if (await modal('Bahasa', field('Bahasa aplikasi', s), [['Batal', null], ['Simpan', 1, 'main']]) && s.value !== lang) { localStorage.setItem('pinapdf:lang', s.value); await ui.flush(); location.reload(); } }
export const tentang = () => ui.sheet('PinaPDF untuk Android', `${tr`Versi ${info.versi}`}. © 2027 ASKER`, [el('p', '', 'Semua file dikerjakan di HP Anda dan tidak diunggah.'), ...(info.play ? [] : []), ui.item('home', 'asker.hdt-bersama.web.id', '', () => visit('https://asker.hdt-bersama.web.id/pinapdf/')), ui.item('info', 'Kebijakan privasi', '', () => visit('https://asker.hdt-bersama.web.id/pinapdf/privasi/')), ui.btns([tr`Tutup`, ui.shut, 'main'])]);
export async function mulai(x) { // saat aplikasi dibuka: yang baru setelah update, lalu update, lalu ajakan dukungan
  ui = x; if (info.demo) return; const seen = pref.get('versi', ''); pref.set('versi', info.versi); if (seen && newer(info.versi, seen)) return yangBaru(baru.filter(c => newer(c.v, seen))); if (x.busy()) return; if (Date.now() - pref.get('cek', 0) > 864e5) await cekUpdate(true); if (info.play || !seen || sayaSudah() || !$('sheet').hidden) return; if (await cek()) return; if (!x.busy() && $('sheet').hidden) dukung();
}
