// Catatan rilis Android dari mobile/baru.js. Gagal kalau versi di mobile/versi.json belum punya catatan.
import fs from 'node:fs'; import { baru } from '../mobile/baru.js';
const { versi, kode } = JSON.parse(fs.readFileSync(new URL('../mobile/versi.json', import.meta.url), 'utf8')), b = baru[0];
if (b.v !== versi || !(kode > 0) || b.id.length !== b.en.length) { console.error(`mobile/baru.js belum berisi catatan versi ${versi}`); process.exit(1); }
const l = a => a.map(x => '- ' + x).join('\n');
console.log(`${l(b.en)}\n\nFor Android 8 and newer. Download the APK below and open it to install. Android may ask you to allow installs from your browser first.\n\n## Bahasa Indonesia\n\n${l(b.id)}\n\nUntuk Android 8 ke atas. Unduh APK di bawah, lalu buka untuk memasang. Android mungkin meminta Anda mengizinkan pemasangan dari browser dulu.`);
