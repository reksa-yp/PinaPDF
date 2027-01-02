// Aplikasi yang memakai server ini. Awalan kode menunjukkan asal donasinya; awalan yang sudah dipakai jangan diubah.
// Menambah aplikasi: cukup tambah satu baris di sini, awalannya 4 huruf.
export const APPS = { PINA: 'PinaPDF', BELL: 'BELLin', LANT: 'Lantunin', QURN: 'Al-Quran', PNIT: 'PinaIT', WASH: 'PinaWash' };
export const appOf = kode => APPS[String(kode || '').slice(0, 4)] || '';
// Al-Quran memakai kata "infaq", bukan "donasi".
export const jenisOf = kode => String(kode || '').startsWith('QURN') ? 'Infaq' : 'Donasi';
