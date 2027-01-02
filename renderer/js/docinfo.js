// Info dokumen, buka folder, dan menghapus info (judul, pembuat, aplikasi) dari file.
import { tr, $, el, toast, modal, sizeText } from './ui.js';
import { S, on, commit, bytesOf, editable, isLocked, save } from './reader.js';
import { PDFDocument, openSource, pagesOf, viewport } from './core.js';
const mm = n => Math.round(n * 25.4 / 72), day = s => { const m = /^D:(\d{4})(\d\d)?(\d\d)?/.exec(s || ''); return m ? [m[3], m[2], m[1]].filter(Boolean).join('/') : ''; };
$('bProps').onclick = async () => {
  const d = S.cur, src = d.pages[0].src, m = await src.pdf.getMetadata().catch(() => ({ info: {} })), i = m.info || {}, v = viewport(d.pages[0], 1), t = el('dl', 'props'); let size = src.bytes.length; if (d.pages.some(P => P.src !== src)) size = 0;
  for (const [k, x] of [[tr`Nama file`, d.name], [tr`Letak`, d.path || tr`Belum disimpan`], [tr`Jumlah halaman`, d.pages.length], [tr`Ukuran halaman`, `${mm(v.width)} x ${mm(v.height)} mm`], [tr`Ukuran file`, size ? sizeText(size) : ''], [tr`Judul`, i.Title], [tr`Pembuat`, i.Author], [tr`Dibuat dengan`, [i.Creator, i.Producer].filter(Boolean).join(', ')], [tr`Tanggal dibuat`, day(i.CreationDate)], [tr`Versi PDF`, i.PDFFormatVersion], [tr`Terkunci`, isLocked(d) ? tr`Ya` : tr`Tidak`]]) if (x) t.append(el('dt', '', k), el('dd', '', String(x))); await modal(tr`Info dokumen`, t, [[tr`Tutup`, 1, 'main']]);
};
$('bFolder').onclick = () => { const d = S.cur; d.path ? window.pinapdf.revealFile(d.path) : toast(tr`PDF ini belum disimpan.`, tr`Simpan`, () => save(d)); };
$('bMeta').onclick = async () => {
  const d = S.cur; if (!editable()) return; on.flush.forEach(f => f()); if (!await modal(tr`Hapus info dokumen?`, tr`Judul, pembuat, dan nama aplikasi dihapus dari PDF ini. Isi halaman dan komentar tidak berubah.`, [[tr`Batal`, null], [tr`Hapus`, 1, 'main']])) return;
  try { const doc = await PDFDocument.load(await bytesOf(d), { updateMetadata: false }), c = doc.context, N = s => window.PDFLib.PDFName.of(s); if (c.trailerInfo.Info) { const o = c.lookup(c.trailerInfo.Info); for (const [k] of [...(o?.entries?.() || [])]) o.delete(k); } doc.catalog.delete(N('Metadata')); const src = await openSource(await doc.save()); commit(d, pagesOf(src), d.page); toast(tr`Info dokumen dihapus. Simpan supaya berlaku di file.`, tr`Urungkan`, () => $('bUndo').click()); } catch (x) { console.warn(x); toast(tr`Info dokumen gagal dihapus.`); }
};
