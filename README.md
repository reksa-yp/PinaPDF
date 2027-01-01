# PinaPDF

Aplikasi Windows untuk membaca PDF dan menggabungkan beberapa file menjadi satu PDF. Semua diproses di komputer sendiri, tanpa internet.

## Fitur

- **Baca PDF:** tab, thumbnail, zoom (Ctrl + roda mouse), cari teks, penanda halaman terakhir, PDF berkata sandi.
- **Kelola halaman:** pilih beberapa thumbnail, susun dengan menyeret, putar, hapus, potong, salin, tempel, gandakan, sisipkan PDF lain, urungkan dan ulangi.
- **Pisah:** tandai titik potong di antara thumbnail, lalu simpan menjadi beberapa PDF.
- **Edit:** klik teks yang ada untuk mengubahnya, tambah teks, gambar, kotak, garis, dan penutup. Teks lama dihapus dari isi PDF saat disimpan.
- **Coretan:** pena, stabilo, penghapus, dan tanda tangan (ditulis atau dari foto).
- **OCR:** mengenali teks Indonesia dan Inggris pada hasil scan, tanpa internet.
- **Ratakan:** menyimpan salinan yang halamannya sudah menjadi gambar.
- **Catatan:** kumpulkan teks dan snapshot per topik dengan warna dan sumber, lalu ekspor ke Word atau TXT.
- **Cetak:** pratinjau, rentang halaman, 1-16 halaman per lembar, margin, bolak-balik, hitam putih.
- **Gabung file:** PDF, JPG, PNG, WebP, GIF, BMP, dan TXT. Urutan bisa diseret, halaman bisa dipilih (`1-3, 5`).
- **Menu klik kanan:** pilih beberapa file di File Explorer, klik kanan, **Combine dengan PinaPDF**. Di Windows 11 menunya ada di **Show more options** (Shift + klik kanan).

## Batasan

- PDF yang dikunci hanya bisa dibaca, tidak bisa diubah atau digabung.
- Edit teks bekerja per baris dan memakai Arial, Times New Roman, atau Courier New yang lebarnya disesuaikan dengan font asli. Huruf non-Latin belum didukung.
- Penutup menghapus teks di bawahnya, tetapi tidak menghapus gambar di bawahnya. Untuk hasil scan, pakai Ratakan sesudahnya.
- Setelah PDF disimpan, ditutup, dan dibuka lagi, coretan dan tanda tangan sudah menyatu dengan halaman dan tidak bisa dihapus dengan Penghapus.
- Bila halaman disusun ulang, dihapus, atau digabung, daftar isi (outline) dan formulir isian PDF asal tidak ikut.
- Tanda tangan berupa gambar, bukan tanda tangan digital bersertifikat.

## Menjalankan dari kode

```
npm install
npm start
```

## Membuat installer

Setiap push ke `main` membuat dan menguji installer di GitHub Actions. Hasilnya ada di tab **Actions**, bagian **Artifacts**. Untuk menerbitkannya di halaman Releases, samakan `version` di `package.json` lalu kirim tag:

```
git tag v0.1.0
git push origin v0.1.0
```

Membuat sendiri di Windows: `helper\build.cmd`, lalu `npm run dist`. Hasilnya di folder `dist`.

## Susunan

| Folder | Isi |
| --- | --- |
| `electron/` | Jendela aplikasi, akses file, dan penyimpanan |
| `renderer/` | Tampilan, pembaca, dan penggabung |
| `helper/` | Program kecil pengumpul file dari menu klik kanan |
| `build/` | Ikon dan pendaftaran menu klik kanan di installer |
| `test/` | Uji aplikasi dan uji installer |

Memakai [Electron](https://www.electronjs.org), [PDF.js](https://mozilla.github.io/pdf.js/) (Apache 2.0), [pdf-lib](https://pdf-lib.js.org) (MIT), [Tesseract.js](https://tesseract.projectnaptha.com) (Apache 2.0), dan [docx](https://docx.js.org) (MIT).
