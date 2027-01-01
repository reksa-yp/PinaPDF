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
cpSync('node_modules/docx/dist/index.mjs', `${lib}/docx.mjs`); cpSync('node_modules/docx/LICENSE', `${lib}/LICENSE-docx.txt`);
const ocr = `${lib}/tesseract`; mkdirSync(ocr);
for (const f of ['tesseract.esm.min.js', 'worker.min.js']) cpSync(`node_modules/tesseract.js/dist/${f}`, `${ocr}/${f}`);
for (const v of ['', '-simd', '-relaxedsimd']) cpSync(`node_modules/tesseract.js-core/tesseract-core${v}-lstm.wasm.js`, `${ocr}/tesseract-core${v}-lstm.wasm.js`);
for (const l of ['ind', 'eng']) cpSync(`node_modules/@tesseract.js-data/${l}/4.0.0_best_int/${l}.traineddata.gz`, `${ocr}/${l}.traineddata.gz`);
cpSync('node_modules/tesseract.js-core/LICENSE', `${ocr}/LICENSE-tesseract.txt`);
