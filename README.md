# PinaPDF

Aplikasi Windows untuk membaca PDF dan menggabungkan beberapa file menjadi satu PDF. Semua diproses di komputer sendiri, tanpa internet.

## Fitur

- **Baca PDF:** tab, thumbnail, zoom, putar, cari teks, PDF berkata sandi.
- **Gabung file:** PDF, JPG, PNG, WebP, GIF, BMP, dan TXT. Urutan bisa diseret, halaman bisa dipilih (`1-3, 5`).
- **Menu klik kanan:** pilih beberapa file di File Explorer, klik kanan, **Combine dengan PinaPDF**. Di Windows 11 menunya ada di **Show more options** (Shift + klik kanan).

PDF yang dikunci bisa dibaca, tetapi tidak bisa digabung. Bookmark PDF asal tidak ikut ke hasil gabungan.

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

Memakai [Electron](https://www.electronjs.org), [PDF.js](https://mozilla.github.io/pdf.js/) (Apache 2.0), dan [pdf-lib](https://pdf-lib.js.org) (MIT).
