// Membuat RELEASE_NOTES.md dari renderer/js/changes.js. Aplikasi mengambil bagian sesuai bahasanya untuk popup pembaruan.
import fs from 'node:fs'; import { changes } from '../renderer/js/changes.js';
const c = changes[0], list = a => a.map(x => '- ' + x).join('\n');
export const notes = `${list(c.en)}

64-bit Windows 10 and 11: download PinaPDF-Setup. 32-bit Windows 10, Windows 7 and 8: download PinaPDF-Setup-Win7, and only open PDFs you trust, because its engine no longer gets security fixes.

Windows may show a SmartScreen warning because the installer is not signed yet: choose More info, then Run anyway.

## Bahasa Indonesia

${list(c.id)}

Windows 10 dan 11 64-bit: unduh PinaPDF-Setup. Windows 10 32-bit, Windows 7, dan 8: unduh PinaPDF-Setup-Win7, dan buka hanya PDF yang Anda percaya, karena mesinnya tidak lagi mendapat perbaikan keamanan.

Windows mungkin menampilkan peringatan SmartScreen karena installer belum ditandatangani: pilih More info, lalu Run anyway.
`;
if (process.argv[1]?.endsWith('notes.mjs')) fs.writeFileSync('RELEASE_NOTES.md', notes);
