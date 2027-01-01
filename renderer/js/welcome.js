// Dukungan lewat Saweria, pemberitahuan update, dan pilihan bahasa.
import { tr, $, el, btn, toast, modal, menu, progress } from './ui.js';
import { lang } from './i18n.js';
const api = window.pinapdf; let donated = true; const idle = async () => { while (document.querySelector('dialog[open]')) await new Promise(r => setTimeout(r, 700)); };
export async function support(auto) {
  if (auto && donated) return; await idle(); const im = el('img'), logo = el('img'), head = el('div', 'hero'), q = el('div', 'qr'), link = btn('saweria.co/reksayp', () => api.saweria(), 'link'), p = el('p', 'small'); logo.src = 'img/pina.png'; logo.alt = ''; im.src = 'img/saweria-qr.png'; im.alt = tr`QR Saweria`; head.append(logo); q.append(im);
  const [a, b] = tr`Pindai QR ini, atau buka ${'\u0000'}.`.split('\u0000'); p.append(a, link, b);
  const r = await modal(tr`Aplikasi ini gratis`, [head, tr`PinaPDF bisa dipakai tanpa biaya. Kalau aplikasi ini membantu, dukung pengembangannya lewat Saweria. Nominalnya bebas.`, q, p, ...(donated ? [el('p', 'small ok', tr`Terima kasih, Anda sudah mendukung PinaPDF.`)] : [])], [[donated ? tr`Tutup` : tr`Nanti saja`, null], ...(donated ? [] : [[tr`Saya sudah donasi`, 'done']]), [tr`Buka Saweria`, () => { api.saweria(); }, 'main']], { cls: 'sup' });
  if (r === 'done') { donated = true; $('bSup').hidden = true; await api.setting('donated', true); toast(tr`Terima kasih atas dukungannya! Pesan ini tidak akan muncul lagi.`); }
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
const LANGS = [['en', 'English'], ['id', 'Bahasa Indonesia']]; $('langT').textContent = lang.toUpperCase();
export const languageMenu = canReload => { $('bLang').onclick = e => { const r = e.currentTarget.getBoundingClientRect(); menu(r.left, r.bottom + 4, LANGS.map(([k, n]) => [(k === lang ? '✓ ' : '') + n, async () => { if (k === lang) return; await api.setting('lang', k); canReload() ? api.reload() : toast(tr`Bahasa berubah setelah PinaPDF dibuka lagi.`); }])); }; };
$('bSup').onclick = () => support(); api.settings().then(s => { donated = !!s.donated; $('bSup').hidden = donated; if (!donated && !s.updated) setTimeout(() => support(true), 900); });
