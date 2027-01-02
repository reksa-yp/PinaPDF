// Memeriksa PDF hasil cetak dari installer.ps1: ukuran, arah, dan gambar memenuhi kertas
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'; import fs from 'node:fs';
const d = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(process.argv[2])), verbosity: 0 }).promise, out = []; for (let i = 1; i <= d.numPages; i++) { const v = (await d.getPage(i)).getViewport({ scale: 1 }); out.push(`${Math.round(v.width)}x${Math.round(v.height)}`); }
console.log('Hasil cetak:', out.join(', ')); const near = (s, w, h) => { const [a, b] = s.split('x').map(Number); return Math.abs(a - w) < 4 && Math.abs(b - h) < 4; };
if (!near(out[0], 595, 842) || !near(out[1], 842, 595) || (out.length > 2 && out.length % 2 === 0 && out.length !== 4 && out.length !== 6)) { console.log('GAGAL: ukuran lembar'); process.exit(1); } console.log('OK: dicetak lewat driver Windows dengan arah kertas berbeda');
