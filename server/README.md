# Konfirmasi donasi aplikasi ASKER

Program kecil untuk Cloudflare Workers (paket gratis). Saweria memberi tahu program ini setiap ada donasi, lalu aplikasinya mengecek apakah kode perangkatnya sudah berdonasi.

Dipakai bersama oleh PinaPDF (`PINA-`), BELLin (`BELL-`), Lantunin (`LANT-`), Al-Quran (`QURN-`), PinaIT (`PNIT-`), dan PinaWash (`WASH-`). Daftarnya ada di `src/apps.js`.

## Memasang

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/reksa-yp/PinaPDF/tree/main/server)

1. Klik tombol di atas, masuk atau daftar di Cloudflare, lalu hubungkan GitHub.
2. Isi `SAWERIA_STREAM_KEY` dengan stream key dari dashboard Saweria, dan `ADMIN_KEY` dengan kata sandi buatan sendiri (minimal 12 karakter). Jangan simpan keduanya di repository.
3. Tunggu sampai selesai. Alamatnya berbentuk `https://pinapdf-donasi.NAMA.workers.dev`. Bila dibuka, muncul tulisan "Server donasi ASKER aktif."
4. Di dashboard Saweria, isi webhook dengan `https://pinapdf-donasi.NAMA.workers.dev/saweria`.
5. Kirim notifikasi uji dari Saweria. Buka alamat tadi ditambah `/admin`, masuk dengan `ADMIN_KEY`, dan pastikan notifikasinya muncul di daftar.
6. Isi alamat itu di `electron/config.json` (`donationServer`), tanpa garis miring di akhir, lalu buat installer baru.

Selama `donationServer` kosong, PinaPDF memakai tombol "Saya sudah donasi" tanpa pengecekan.

## Aplikasi admin

Buka `/admin` di alamat server. Di Chrome atau Edge, klik **Pasang aplikasi**. Di iPhone, buka lewat Safari, tekan Bagikan, lalu **Tambah ke Layar Utama**.

## Donatur lupa menulis kode

Donasinya muncul di `/admin`. Minta kode dari pop up di aplikasinya, lalu isi di halaman itu.

## Kotak saran

Saran dan laporan masalah dari PinaPDF muncul di `/admin`. Satu pengguna dibatasi 5 kiriman per jam.

## Notifikasi Telegram

Opsional. Donasi dan saran baru dikirim ke Telegram Anda.

1. Di Telegram, buka **@BotFather**, kirim `/newbot`, lalu salin token yang diberikan.
2. Di Cloudflare, buka Worker ini, **Settings**, **Variables and Secrets**, lalu tambah `TELEGRAM_TOKEN` dengan jenis **Secret**. Jangan simpan token di repository.
3. Di `/admin`, bagian **Notifikasi Telegram**, klik **Hubungkan Telegram** dan ikuti langkahnya.

## Data yang disimpan

Untuk donasi dengan kode: kode, waktu, dan nominal. Untuk donasi tanpa kode: nama, pesan, waktu, dan nominal, dihapus setelah 90 hari. Email donatur tidak pernah disimpan. Untuk saran: isi pesan, kontak bila diisi, dan versi aplikasi. Alamat IP tidak disimpan. Bila Telegram aktif, nama dan pesan donatur serta isi saran juga dikirim ke chat Telegram Anda.
