// Isi pembaruan tiap versi Android, yang terbaru di atas. test/android.test.mjs menolak versi yang belum punya catatan.
export const baru = [
  { v: '1.0.0', id: ['PinaPDF pertama untuk Android', 'Edit teks dan gambar, komentar, stempel, dan tanda tangan', 'Ubah PDF ke Word, Excel, PowerPoint, atau gambar', 'Gabung, kompres, kunci, OCR, formulir, dan cetak, semuanya tanpa internet'],
    en: ['The first PinaPDF for Android', 'Edit text and images, and add comments, stamps and signatures', 'Convert PDF to Word, Excel, PowerPoint or images', 'Combine, compress, lock, OCR, forms and printing, all without internet'] }
];
const num = v => String(v).split('.').map(Number); export const newer = (a, b) => { const x = num(a), y = num(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
