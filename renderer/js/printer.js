// Printer virtual: mencetak dari program lain langsung menjadi PDF di PinaPDF.
import { tr, $, el, toast, modal } from './ui.js';
$('bVirt').onclick = async () => {
  const now = await window.pinapdf.printer(); if (now === 'no') return modal(tr`Printer PinaPDF`, tr`Printer PDF memakai komponen bawaan Windows 10 dan 11, jadi tidak tersedia di Windows ini.`, [[tr`Mengerti`, 1, 'main']]);
  const steps = el('ol', 'steps'); for (const s of [tr`Di program apa pun, pilih Cetak (Ctrl P).`, tr`Pilih printer bernama PinaPDF, lalu cetak.`, tr`Hasilnya terbuka di PinaPDF, tinggal disimpan.`]) steps.append(el('li', '', s));
  const want = await modal(tr`Printer PinaPDF`, now === 'on' ? [tr`Printer PinaPDF sudah terpasang.`, steps] : [tr`Pasang printer bernama PinaPDF supaya dokumen dari program mana pun bisa dijadikan PDF.`, steps, el('p', 'small', tr`Windows akan meminta izin admin satu kali.`)], [[tr`Tutup`, null], now === 'on' ? [tr`Copot printer`, 'off', 'line'] : [tr`Pasang printer`, 'on', 'main']]); if (!want) return;
  toast(want === 'on' ? tr`Memasang printer…` : tr`Mencopot printer…`); const r = await window.pinapdf.printerSet(want === 'on'); toast(r === 0 ? (want === 'on' ? tr`Printer PinaPDF siap dipakai dari program apa pun.` : tr`Printer PinaPDF sudah dicopot.`) : r === 2 ? tr`Izin admin tidak diberikan, jadi tidak ada yang diubah.` : tr`Gagal. Pastikan fitur Microsoft Print to PDF aktif di Windows, atau tanyakan admin komputer ini.`);
};
