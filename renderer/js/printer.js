// Printer virtual: mencetak dari program lain langsung menjadi PDF di PinaPDF.
import { tr, $, el, toast, modal } from './ui.js';
const api = window.pinapdf;
const steps = () => { const o = el('ol', 'steps'); for (const s of [tr`Di program apa pun, pilih Cetak (Ctrl P).`, tr`Pilih printer bernama PinaPDF, lalu cetak.`, tr`Hasilnya terbuka di PinaPDF, tinggal disimpan.`]) o.append(el('li', '', s)); return o; };
async function dialog(now, close) {
  const want = await modal(tr`Printer PinaPDF`, now === 'on' ? [tr`Printer PinaPDF sudah terpasang.`, steps()] : [tr`Pasang printer bernama PinaPDF supaya dokumen dari program mana pun bisa dijadikan PDF.`, steps(), el('p', 'small', tr`Windows akan meminta izin admin satu kali.`)], [[close, null], now === 'on' ? [tr`Copot printer`, 'off', 'line'] : [tr`Pasang printer`, 'on', 'main']]); if (!want) return;
  toast(want === 'on' ? tr`Memasang printer…` : tr`Mencopot printer…`); const { code, why } = await api.printerSet(want === 'on');
  if (code === 0) return toast(want === 'on' ? tr`Printer PinaPDF siap dipakai dari program apa pun.` : tr`Printer PinaPDF sudah dicopot.`); if (code === 2) return toast(tr`Izin admin tidak diberikan, jadi tidak ada yang diubah.`);
  return modal(tr`Printer gagal diatur`, [tr`Pastikan fitur Microsoft Print to PDF aktif di Windows, atau tanyakan admin komputer ini.`, ...(why ? [el('p', 'small', tr`Pesan dari Windows: ${why}`)] : [])], [[tr`Tutup`, 1, 'main']]);
}
$('bVirt').onclick = async () => { const now = await api.printer(); if (now === 'no') return modal(tr`Printer PinaPDF`, tr`Printer PDF memakai komponen bawaan Windows 10 dan 11, jadi tidak tersedia di Windows ini.`, [[tr`Mengerti`, 1, 'main']]); return dialog(now, tr`Tutup`); };
// Ditawarkan satu kali saat aplikasi dibuka, karena memasangnya butuh izin admin
setTimeout(async () => { const s = await api.settings(); if (s.printerAsked || await api.printer() !== 'off') return; while (document.querySelector('dialog[open]')) await new Promise(r => setTimeout(r, 700)); await api.setting('printerAsked', true); dialog('off', tr`Nanti saja`); }, 2500);
