// OCR: mengenali teks pada halaman hasil scan, sepenuhnya di komputer ini.
import { tr, $, el, toast, modal, field, select, check, progress } from './ui.js';
import { S, commit, editable } from './reader.js';
import { target } from './thumbs.js';
import { LIB, renderPage, rotation, viewport, pageText } from './core.js';
$('bOcr').onclick = async () => {
  const d = S.cur; if (!editable()) return; const some = d.sel.size > 0;
  const lang = select([['ind+eng', tr`Indonesia dan Inggris`], ['ind', tr`Indonesia`], ['eng', tr`Inggris`]], 'ind+eng'), dpi = select([[150, tr`150 DPI, cepat`], [300, tr`300 DPI, disarankan`], [400, tr`400 DPI, untuk huruf kecil`]], 300), skip = check(tr`Lewati halaman yang sudah punya teks`, true);
  if (!await modal(tr`Kenali teks (OCR)`, [some ? tr`${d.sel.size} halaman terpilih akan dibaca.` : tr`Semua ${d.pages.length} halaman akan dibaca. Untuk sebagian saja, pilih dulu thumbnailnya.`, field(tr`Bahasa`, lang), field(tr`Ketajaman`, dpi), skip], [[tr`Batal`, null], [tr`Mulai`, 1, 'main']])) return;
  const todo = some ? target(d) : d.pages, pr = progress(tr`Menyiapkan OCR…`), found = new Map(); let skipped = 0, blank = 0, failed = 0, worker, n = 0;
  try {
    const T = await import('../lib/tesseract/tesseract.esm.min.js');
    worker = await (T.createWorker || T.default.createWorker)(lang.value.split('+'), 1, { workerPath: LIB + 'tesseract/worker.min.js', corePath: LIB + 'tesseract', langPath: LIB + 'tesseract', workerBlobURL: false, cacheMethod: 'none', logger: m => { if (m.status === 'recognizing text') pr.set((n + m.progress) / todo.length); } });
    for (const P of todo) {
      if (pr.cancelled) break; pr.set(n / todo.length, tr`Membaca halaman ${n + 1} dari ${todo.length}`);
      if (skip.input.checked && (await pageText(P)).join('').trim().length > 2) { skipped++; n++; continue; }
      try {
        const c = await renderPage(P, dpi.value / 72, { ann: false }), k = c.width / viewport(P, 1).width, v = viewport(P, k), { data } = await worker.recognize(c, {}, { blocks: true }), words = [];
        for (const b of data.blocks || []) for (const p of b.paragraphs) for (const l of p.lines) for (const [j, w] of l.words.entries()) { if (!w.text.trim() || w.confidence < 25) continue; const { y0, y1 } = l.bbox, { x0 } = w.bbox, nx = l.words[j + 1]?.bbox.x0 ?? Infinity, x1 = Math.max(x0 + 1, Math.min(w.bbox.x1, nx - (y1 - y0) * .25)), [x, y] = v.convertToPdfPoint(x0, y1 - (y1 - y0) * .2); words.push({ s: w.text, x, y, w: (x1 - x0) / k, h: (y1 - y0) / k * .95, ang: rotation(P) }); }
        c.width = 0; words.length ? found.set(P.id, words) : blank++;
      } catch (x) { console.warn(x); failed++; } n++;
    }
  } catch (x) { console.warn(x); pr.done(); return toast(tr`OCR tidak bisa dijalankan.`); } finally { worker?.terminate(); }
  pr.done(); if (found.size && S.docs.includes(d)) commit(d, d.pages.map(P => found.has(P.id) ? { ...P, ocr: found.get(P.id) } : P));
  const parts = [tr`${found.size} halaman dikenali.`, skipped && tr`${skipped} halaman dilewati karena sudah punya teks.`, blank && tr`${blank} halaman tidak berisi teks yang terbaca.`, failed && tr`${failed} halaman gagal.`, pr.cancelled && tr`Proses dihentikan sebelum selesai.`].filter(Boolean);
  await modal(tr`OCR selesai`, [parts.join(' '), ...(found.size ? [tr`Teksnya sudah bisa dicari dan disalin. Periksa lagi hasilnya, lalu simpan PDF supaya tetap ada.`] : [])], [[tr`Tutup`, 1, 'main']]);
};
