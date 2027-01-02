// Isi pembaruan tiap versi, yang terbaru di atas. Setiap rilis wajib menambah satu entri: test/i18n.test.mjs mencocokkannya dengan package.json dan RELEASE_NOTES.md.
export const changes = [
  { v: '1.5.0', id: [
    'Tampilan baru berwarna biru, dengan file yang terbuka di baris paling atas',
    'Semua alat terlihat sebagai tombol di menu atas, termasuk PDF ke Word, Excel, PowerPoint, dan JPG',
    'Dialog cetak baru: properti printer, halaman ganjil atau genap, skala, poster, beberapa halaman per lembar, buklet, dan cetak bolak-balik',
    'Cetak banyak PDF sekaligus',
    'Sorot, garis bawahi, dan coret teks, atau tempel catatan. Semuanya tetap bisa diubah setelah disimpan, juga di Foxit dan Acrobat',
    'Stempel seperti LUNAS atau DISETUJUI',
    'Daftar komentar dan ringkasan komentar',
    'Tampilan dua halaman, mode malam, layar penuh (F11), dan alat tangan',
    'Header dan footer, halaman kosong, PDF ke teks, ambil gambar, dan info dokumen',
    'Setelah diperbarui, PinaPDF memberi tahu apa saja yang berubah',
  ], en: [
    'New blue look, with your open files in the top row',
    'Every tool is now a labeled button in the top menu, including PDF to Word, Excel, PowerPoint and JPG',
    'New print dialog: printer properties, odd or even pages, scale, posters, several pages per sheet, booklets and two-sided printing',
    'Print several PDFs at once',
    'Highlight, underline and strike through text, or add sticky notes. They stay editable after saving, also in Foxit and Acrobat',
    'Stamps such as PAID or APPROVED',
    'Comment list and comment summary',
    'Two-page view, night mode, full screen (F11) and a hand tool',
    'Headers and footers, blank pages, PDF to text, image extraction and document info',
    'After an update, PinaPDF tells you what changed',
  ] },
  { v: '1.4.1', id: [
    'Ubah PDF ke Word, Excel, atau PowerPoint langsung dari halaman awal',
    'PinaPDF menawarkan pemasangan printer PDF saat dibuka, dan menjelaskan sebabnya kalau Windows menolak',
    'Perbaikan: tombol Ubah PDF tidak bisa diklik saat belum ada file terbuka',
    'Perbaikan: beberapa PDF yang rusak tidak bisa diubah ke PowerPoint',
    'PDF yang terkunci bisa dibuka kuncinya dulu sebelum diubah',
  ], en: [
    'Start converting a PDF to Word, Excel or PowerPoint straight from the start page',
    'PinaPDF offers to set up its PDF printer when it opens, and explains why if Windows refuses',
    'Fixed: Convert PDF was greyed out when no file was open',
    'Fixed: some damaged PDFs could not be converted to PowerPoint',
    'Locked PDFs now offer to unlock before converting',
  ] },
  { v: '1.4.0', id: [
    'Ubah PDF ke Word, Excel, PowerPoint, JPG, atau PNG',
    'Ubah file Word dan Excel ke PDF, atau gabungkan dengan file lain',
    'Printer PinaPDF, untuk menyimpan apa pun yang bisa dicetak menjadi PDF (Windows 10 dan 11)',
    'Kunci PDF dengan kata sandi, atau hapus kata sandi yang Anda ketahui',
    'Nomor halaman, watermark, dan isi formulir',
  ], en: [
    'Convert PDF to Word, Excel, PowerPoint, JPG or PNG',
    'Convert Word and Excel files to PDF, or add them when combining files',
    'PinaPDF printer, which turns anything you can print into a PDF (Windows 10 and 11)',
    'Lock a PDF with a password, or remove a password you know',
    'Page numbers, watermarks and form filling',
  ] },
];
const num = v => String(v).split('.').map(Number); export const newer = (a, b) => { const x = num(a), y = num(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
// Yang belum pernah dilihat. Versi sebelum 1.5.0 tidak mencatat versi terakhir, jadi cukup versi ini saja.
export const since = (seen, now) => changes.filter(c => !newer(c.v, now) && (seen ? newer(c.v, seen) : c.v === now));
