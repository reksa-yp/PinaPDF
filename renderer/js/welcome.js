// Dukungan lewat Saweria, pemberitahuan update, dan pilihan bahasa.
import { tr, $, el, btn, toast, modal, menu, progress } from './ui.js';
import { lang } from './i18n.js'; import { changes, since } from './changes.js';
const api = window.pinapdf; let donated = true; const idle = async () => { while (document.querySelector('dialog[open]')) await new Promise(r => setTimeout(r, 700)); };
let openFeedback = () => {}; export const setFeedback = f => { openFeedback = f; };
let watch = 0; function thanks() { donated = true; clearInterval(watch); watch = 0; $('bSup').hidden = true; document.querySelector('dialog.sup')?.close(); toast(tr`Terima kasih atas dukungannya! Pesan ini tidak akan muncul lagi.`); }
function waitDonation() { // setelah Saweria dibuka, cek tiap 6 detik selama 30 menit walau dialog sudah ditutup
  const until = Date.now() + 30 * 60e3; clearInterval(watch); watch = setInterval(async () => { if (Date.now() > until) { clearInterval(watch); watch = 0; } else if (await api.donationCheck() && !donated) thanks(); }, 6000);
}
export async function support(auto) {
  if (auto && donated) return; await idle(); const don = donated ? null : await api.donation(), im = el('img'), logo = el('img'), head = el('div', 'hero'), q = el('div', 'qr'), link = btn('saweria.co/reksayp', () => go(), 'link'), p = el('p', 'small'); logo.src = 'img/pina.png'; logo.alt = ''; im.src = 'img/saweria-qr.png'; im.alt = tr`QR Saweria`; head.append(logo); q.append(im);
  const [a, b] = tr`Pindai QR ini, atau buka ${'\u0000'}.`.split('\u0000'); p.append(a, link, b); const extra = [], state = el('p', 'small state'); state.setAttribute('role', 'status');
  const copy = async () => { await api.copyText(don.code); state.textContent = tr`Kode disalin. Tempel di kolom pesan Saweria.`; }, go = async () => { if (don) { await copy(); state.textContent = tr`Kode sudah disalin. Tempel di kolom pesan Saweria. Menunggu donasi Anda…`; waitDonation(); } api.saweria(); };
  if (don) { // tata cara: kode wajib ikut di pesan Saweria supaya donasinya bisa dikonfirmasi
    const ol = el('ol', 'steps'), box = el('div', 'code'), step = (t, sub, ...x) => { const li = el('li'), d = el('div'); d.append(el('b', '', t), ...(sub ? [el('span', '', sub)] : []), ...x); li.append(d); ol.append(li); }; box.append(el('b', '', don.code), btn(tr`Salin kode`, copy, 'line'));
    step(tr`Salin kode ini (wajib)`, '', box); step(tr`Buka Saweria dan isi nominalnya`, tr`Lewat tombol di bawah, atau pindai QR dengan HP.`); step(tr`Masukkan kode ke kolom pesan`, tr`Dari HP, ketik kodenya persis seperti di atas.`); step(tr`Selesaikan pembayaran`, tr`Biarkan PinaPDF terbuka. Pop up ini hilang sendiri setelah donasi masuk.`);
    const two = el('div', 'how'), left = el('div'); left.append(q, p); two.append(left, ol); extra.push(two, el('p', 'small warn', tr`Tanpa kode, donasi Anda tidak bisa dikonfirmasi otomatis.`), state);
  }
  if (donated) extra.push(el('p', 'small ok', tr`Terima kasih, Anda sudah mendukung PinaPDF.`));
  const say = el('p', 'small sayline'), [s1, s2] = tr`Punya saran atau menemukan masalah? ${'\u0000'}`.split('\u0000'); say.append(s1, btn(tr`Tulis di kotak saran`, () => { document.querySelector('dialog.sup')?.close(); openFeedback(); }, 'link'), s2 || ''); extra.push(say);
  const check = async () => { state.textContent = tr`Memeriksa donasi…`; const r = await api.donationCheck(); if (r) thanks(); else state.textContent = r === null ? tr`Tidak bisa memeriksa donasi. Cek koneksi internet.` : tr`Donasi dengan kode ini belum masuk. Coba lagi sebentar lagi.`; };
  const r = await modal(tr`Aplikasi ini gratis`, [head, tr`PinaPDF bisa dipakai tanpa biaya. Kalau aplikasi ini membantu, dukung pengembangannya lewat Saweria. Nominalnya bebas.`, ...(don ? [] : [q, p]), ...extra], [[donated ? tr`Tutup` : tr`Nanti saja`, null], ...(donated ? [] : [[tr`Saya sudah donasi`, don ? check : 'done']]), [don ? tr`Salin kode dan buka Saweria` : tr`Buka Saweria`, go, 'main']], { cls: don ? 'sup withcode' : 'sup' });
  if (r === 'done') { await api.setting('donated', true); thanks(); }
}
let busy = false, flushAll = async () => true; export const onInstall = f => { flushAll = f; };
async function offer({ version, notes, current }) {
  if (busy) return; busy = true; await idle(); const list = el('ul', 'notes'); for (const n of notes) list.append(el('li', '', n));
  if (!await modal(tr`PinaPDF ${version} sudah tersedia`, [tr`Versi yang terpasang sekarang ${current}.`, ...(notes.length ? [list] : [])], [[tr`Nanti saja`, null], [tr`Unduh dan pasang`, 1, 'main']])) { busy = false; return; }
  const pr = progress(tr`Mengunduh PinaPDF ${version}…`), timer = setInterval(() => { if (pr.cancelled) api.updateCancel(); }, 300); api.onProgress(v => pr.set(v)); const ok = await api.updateDownload(); clearInterval(timer); pr.done(); busy = false; if (pr.cancelled) return; if (!ok) return toast(tr`Update gagal diunduh. Cek koneksi internet, lalu coba lagi.`);
  if (await modal(tr`Update siap dipasang`, tr`PinaPDF akan ditutup sebentar, lalu terbuka lagi.`, [[tr`Nanti saja`, null], [tr`Pasang sekarang`, 1, 'main']]) && await flushAll()) api.updateInstall();
}
export async function checkUpdate() { toast(tr`Memeriksa update…`); const r = await api.updateCheck(); if (r === 'none') toast(tr`PinaPDF sudah versi terbaru.`); else if (r === 'error') toast(tr`Tidak bisa memeriksa update. Cek koneksi internet.`); else $('toast').hidden = true; }
api.onUpdate(offer);
const listOf = a => { const u = el('ul', 'notes'); for (const n of a) u.append(el('li', '', n)); return u; };
export async function whatsNew(list = changes) { // setelah update: hanya yang belum pernah dilihat. Dari menu Bantuan: semuanya
  await idle(); const one = list.length === 1, box = el('div', 'news'); for (const c of list) { if (!one) box.append(el('h3', '', tr`Versi ${c.v}`)); box.append(listOf(c[lang] || c.en)); }
  await modal(one ? tr`Yang baru di PinaPDF ${list[0].v}` : tr`Yang baru di PinaPDF`, [box], [[tr`Mengerti`, null, 'main']], { cls: 'newsd' });
}
const LANGS = [['en', 'English'], ['id', 'Bahasa Indonesia']]; $('langT').textContent = lang.toUpperCase();
export const languageMenu = canReload => { $('bLang').onclick = e => { const r = e.currentTarget.getBoundingClientRect(); menu(r.left, r.bottom + 4, LANGS.map(([k, n]) => [(k === lang ? '✓ ' : '') + n, async () => { if (k === lang) return; await api.setting('lang', k); canReload() ? api.reload() : toast(tr`Bahasa berubah setelah PinaPDF dibuka lagi.`); }])); }; };
$('bSup').onclick = () => support(); api.settings().then(async s => { donated = !!s.donated; $('bSup').hidden = donated;
  const news = s.old ? since(s.seen, api.version) : []; if (s.seen !== api.version) await api.setting('seen', api.version); if (news.length) setTimeout(() => whatsNew(news), 600); // pemasangan pertama tidak perlu daftar perubahan
  if (!donated) setTimeout(async () => { if (await api.donationCheck()) return thanks(); if (!s.updated && !news.length) support(true); }, 900); }); // donatur yang memasang ulang dikenali dari kodenya
