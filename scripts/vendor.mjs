// Menyalin library PDF dari node_modules ke renderer/lib supaya aplikasi berjalan offline.
import { cpSync, mkdirSync, rmSync } from 'node:fs';
const lib = 'renderer/lib', pdfjs = 'node_modules/pdfjs-dist';
rmSync(lib, { recursive: true, force: true }); mkdirSync(lib, { recursive: true });
cpSync(`${pdfjs}/legacy/build/pdf.min.mjs`, `${lib}/pdf.min.js`);
cpSync(`${pdfjs}/legacy/build/pdf.worker.min.mjs`, `${lib}/pdf.worker.min.js`);
cpSync(`${pdfjs}/cmaps`, `${lib}/cmaps`, { recursive: true });
cpSync(`${pdfjs}/standard_fonts`, `${lib}/standard_fonts`, { recursive: true });
cpSync(`${pdfjs}/LICENSE`, `${lib}/LICENSE-pdfjs.txt`);
cpSync('node_modules/pdf-lib/dist/pdf-lib.min.js', `${lib}/pdf-lib.min.js`);
cpSync('node_modules/pdf-lib/LICENSE.md', `${lib}/LICENSE-pdf-lib.md`);
