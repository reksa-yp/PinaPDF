// Inti dokumen. Dokumen = daftar halaman { id, src, i, rot, ann, ocr } yang tidak pernah diubah di tempat,
// sehingga Urungkan cukup menyimpan daftar lama. PDF baru ditulis saat menyimpan (build).
import * as pdfjs from '../lib/pdf.min.js';
import { el, uid } from './ui.js';
import { eraseText } from './erase.js';
import { dropImages, stampImage, docOf } from './images.js';
import { isMark, isSoft, drawMark, inkPath, importMarks, stripMarks, writeMarks } from './markup.js';
const LIB = new URL('../lib/', import.meta.url).href;
pdfjs.GlobalWorkerOptions.workerSrc = LIB + 'pdf.worker.min.js';
export { pdfjs, LIB };
const L = window.PDFLib; export const { PDFDocument, StandardFonts, degrees, rgb } = L;

export function loadPdf(bytes, onPassword) {
  const task = pdfjs.getDocument({ data: bytes.slice(), isEvalSupported: false, cMapUrl: LIB + 'cmaps/', cMapPacked: true, standardFontDataUrl: LIB + 'standard_fonts/' });
  if (onPassword) task.onPassword = async (set, why) => { const p = await onPassword(why === 2); p == null ? task.destroy() : set(p); };
  return task.promise;
}
export async function openSource(bytes, onPassword, { marks = true } = {}) { // marks: komentar PDF menjadi objek yang bisa diubah
  let password = null; const pdf = await loadPdf(bytes, onPassword && (async w => password = await onPassword(w))), proxies = [];
  for (let i = 1; i <= pdf.numPages; i++) proxies.push(await pdf.getPage(i));
  const perms = await pdf.getPermissions(); // null = tidak dienkripsi
  const src = { pdf, bytes, proxies, password, locked: perms !== null, canPrint: perms === null || perms.includes(4), images: {} }; if (marks) try { await importMarks(src, proxies, () => PDFDocument.load(bytes, { updateMetadata: false })); } catch (x) { console.warn('komentar:', x.message); } return src;
}
export const pagesOf = src => src.proxies.map((_, i) => ({ id: uid(), src, i, rot: 0, ann: src.notes?.[i] || [], ocr: null }));
export const proxy = P => P.view || P.src.proxies[P.i]; // view: tampilan halaman setelah gambarnya dikeluarkan
export const rotation = P => (proxy(P).rotate + P.rot) % 360;
export const viewport = (P, scale) => proxy(P).getViewport({ scale, rotation: rotation(P) });

const images = new Map(); // gambar tanda tangan: dataURL -> HTMLImageElement
export async function image(url) { if (!images.has(url)) { const im = new Image(); im.src = url; await im.decode(); images.set(url, im); } return images.get(url); }

// Teks tambahan memakai font standar PDF, yang lebarnya sama dengan Arial, Times New Roman, dan Courier New.
export const LINE = 1.2, BASE = .95; // tinggi baris dan letak garis dasar, kali ukuran huruf
export const FONTS = { sans: { name: 'Arial', css: 'Arial,"Liberation Sans",Helvetica,sans-serif', pdf: ['Helvetica', 'HelveticaBold', 'HelveticaOblique', 'HelveticaBoldOblique'] }, serif: { name: 'Times New Roman', css: '"Times New Roman","Liberation Serif",Times,serif', pdf: ['TimesRoman', 'TimesRomanBold', 'TimesRomanItalic', 'TimesRomanBoldItalic'] }, mono: { name: 'Courier New', css: '"Courier New","Liberation Mono",Courier,monospace', pdf: ['Courier', 'CourierBold', 'CourierOblique', 'CourierBoldOblique'] } };
export let charset = new Set(); PDFDocument.create().then(d => d.embedFont(StandardFonts.Helvetica)).then(f => { charset = new Set(f.getCharacterSet()); });
const ruler = el('canvas').getContext('2d'), cssFont = (a, px) => `${a.i ? 'italic ' : ''}${a.b ? 'bold ' : ''}${px}px ${FONTS[a.font].css}`;
export const textWidth = (s, a) => { ruler.font = cssFont(a, 100); return ruler.measureText(s).width / 100 * a.size * (a.sx || 1); };

// Coretan disimpan dalam koordinat PDF, jadi tetap pas saat zoom atau diputar.
export function drawAnn(g, ann, v) {
  for (const a of ann) {
    g.save();
    if (a.t === 'ink') { g.globalAlpha = a.a; g.strokeStyle = a.c; g.lineWidth = a.w * v.scale; g.lineCap = g.lineJoin = 'round'; inkPath(g, a, v); }
    else if (isMark(a)) drawMark(g, a, v);
    else if (a.t === 'rect' || a.t === 'text') {
      const put = (b, f) => { const [x, y] = v.convertToViewportPoint(b.x, b.y); g.save(); g.translate(x, y); g.rotate((v.rotation - b.ang) * Math.PI / 180); f(b.w * v.scale, b.h * v.scale); g.restore(); };
      if (a.cover) put(a.cover, (w, h) => { g.fillStyle = a.cover.c; g.fillRect(0, -h, w, h); });
      if (a.t === 'rect') put(a, (w, h) => { if (a.fill) { g.fillStyle = a.fill; g.fillRect(0, -h, w, h); } else { g.strokeStyle = a.c; g.lineWidth = a.sw * v.scale; g.strokeRect(0, -h, w, h); } });
      else if (a.text) put(a, (w, h) => { const px = a.size * v.scale; g.scale(a.sx || 1, 1); g.font = cssFont(a, px); g.fillStyle = a.c; g.globalAlpha = a.o ?? 1; a.text.split('\n').forEach((l, k) => g.fillText(l, 0, -h + (k * LINE + BASE) * px)); });
    } else if (images.has(a.img)) {
      const [x, y] = v.convertToViewportPoint(a.x, a.y); g.translate(x, y); g.rotate((v.rotation - a.ang) * Math.PI / 180); g.drawImage(images.get(a.img), 0, -a.h * v.scale, a.w * v.scale, a.h * v.scale);
    }
    g.restore();
  }
}
// Sudut-sudut tanda tangan dalam koordinat PDF: anchor kiri bawah, diputar berlawanan jarum jam sebesar ang.
export function sigBox(a) { const r = a.ang * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), p = (u, v) => [a.x + u * c - v * s, a.y + u * s + v * c]; return [p(0, 0), p(a.w, 0), p(a.w, a.h), p(0, a.h)]; }

const VIEW = pdfjs.AnnotationMode.ENABLE_STORAGE; // anotasi yang diambil alih (src.hide) tidak ikut digambar
export const paintPage = (P, o) => proxy(P).render({ annotationMode: VIEW, ...o });
export async function renderPage(P, scale, { ann = true, print = false, signal } = {}) { // print: ikon catatan tempel tidak ikut
  let v = viewport(P, scale); const k = Math.min(1, Math.sqrt(40e6 / (v.width * v.height))); if (k < 1) v = viewport(P, scale * k);
  const c = el('canvas'); c.width = Math.max(1, Math.round(v.width)); c.height = Math.max(1, Math.round(v.height));
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  const t = paintPage(P, { canvasContext: g, viewport: v }); if (signal) signal.cancel = () => t.cancel(); await t.promise;
  if (ann) { const list = print ? P.ann.filter(a => a.t !== 'note') : P.ann; for (const a of list) if (a.img) await image(a.img); g.globalCompositeOperation = 'multiply'; drawAnn(g, list.filter(isSoft), v); g.globalCompositeOperation = 'source-over'; drawAnn(g, list.filter(a => !isSoft(a)), v); } return c;
}
// Hanya sebagian isi halaman, untuk cetak: doc (tanpa komentar), stamp (dengan stempel), form (isian saja), notes (komentar saja)
const only = new WeakMap(); async function partOf(P, what) {
  const m = only.get(P) || {}; only.set(P, m); return m[what] ??= (async () => {
    const d = await PDFDocument.create(), from = await docOf(P.src), [page] = await d.copyPages(from, [P.i]); d.addPage(page); const A = page.node.Annots(), type = r => String(d.context.lookup(r)?.get(L.PDFName.of('Subtype'))).slice(1); if (P.cut) dropImages(d, page, P.cut);
    const keep = { doc: t => t === 'Widget' || t === 'Link', stamp: t => t === 'Widget' || t === 'Link' || t === 'Stamp', form: t => t === 'Widget', notes: t => t !== 'Widget' && t !== 'Link' && t !== 'Popup' && t !== 'Text' }[what]; if (A) for (let i = A.size() - 1; i >= 0; i--) if (!keep(type(A.get(i)))) A.remove(i);
    if (what === 'form' || what === 'notes') page.node.delete(L.PDFName.of('Contents')); return (await loadPdf(await d.save())).getPage(1);
  })();
}
export async function renderOnly(P, scale, what) {
  const view = await partOf(P, what), ann = P.ann.filter(a => what === 'doc' ? !isMark(a) : what === 'stamp' ? !isMark(a) || a.t === 'stamp' : what === 'notes' ? isMark(a) : false); return renderPage({ ...P, view, ann }, scale, { print: true });
}
export const toBlob = (c, type = 'image/png', q) => new Promise(r => c.toBlob(r, type, q));
export const blobBytes = async b => new Uint8Array(await b.arrayBuffer());

const textCache = new WeakMap();
export async function pageText(P) { // urutan string yang sama dengan lapisan teks di layar
  if (P.ocr) return P.ocr.map(w => w.s + ' ');
  const p = proxy(P); if (!textCache.has(p)) textCache.set(p, p.getTextContent().then(t => t.items.filter(x => x.str !== undefined).map(x => x.str))); return textCache.get(p);
}

export const report = { left: false }; // true bila ada teks asli yang hanya tertutup, tidak terhapus
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
async function stamp(out, page, P, fonts, same) {
  const marks = P.ann.filter(isMark); if (marks.length) await writeMarks(out, page, marks, fonts); P = { ...P, ann: P.ann.filter(a => !isMark(a)) };
  if (!P.ann.length && !P.ocr && !P.cut) return; if (P.cut) dropImages(out, page, P.cut);
  const ctx = out.context, node = page.node; node.normalize();
  const gone = P.ann.filter(a => a.cover || (a.t === 'rect' && a.fill)).map(a => a.cover || a); // teks di bawah editan dan penutup benar-benar dihapus dari PDF
  if (gone.length) { let hits; try { hits = await eraseText(out, page, gone); } catch (x) { console.warn('hapus teks:', x.message); hits = gone.map(() => 0); } if (P.ann.filter(a => a.cover).some(a => !hits[gone.indexOf(a.cover)])) report.left = true; }
  node.wrapContentStreams(ctx.getPushGraphicsStateContentStream(), ctx.getPopGraphicsStateContentStream()); // isi lama tidak boleh menggeser coretan
  const ops = []; const { pushGraphicsState: q, popGraphicsState: Q } = L;
  if (P.ocr) {
    fonts.ocr ??= await out.embedFont(StandardFonts.Helvetica); const f = fonts.ocr; fonts.set ??= new Set(f.getCharacterSet()); const name = node.newFontDictionary('PinaOCR', f.ref);
    ops.push(q(), L.beginText(), L.setTextRenderingMode(L.TextRenderingMode.Invisible), L.setFontAndSize(name, 1));
    for (const w of P.ocr) {
      const s = [...w.s].map(c => fonts.set.has(c.codePointAt(0)) ? c : '?').join(''), r = w.ang * Math.PI / 180, kx = w.w / Math.max(.01, f.widthOfTextAtSize(s, 1)), ky = w.h;
      ops.push(L.setTextMatrix(kx * Math.cos(r), kx * Math.sin(r), -ky * Math.sin(r), ky * Math.cos(r), w.x, w.y), L.showText(f.encodeText(s)));
    }
    ops.push(L.endText(), Q());
  }
  page.pushOperators(...ops); ops.length = 0;
  const box = b => { const r = b.ang * Math.PI / 180, c = Math.cos(r), s = Math.sin(r); return L.concatTransformationMatrix(c, s, -s, c, b.x, b.y); };
  for (const a of P.ann) { ops.length = 0; if (a.t === 'rect' || a.t === 'text') {
    if (a.cover) ops.push(q(), box(a.cover), L.setFillingRgbColor(...hex(a.cover.c)), L.rectangle(0, 0, a.cover.w, a.cover.h), L.fill(), Q());
    if (a.t === 'rect') ops.push(q(), box(a), ...(a.fill ? [L.setFillingRgbColor(...hex(a.fill)), L.rectangle(0, 0, a.w, a.h), L.fill()] : [L.setStrokingRgbColor(...hex(a.c)), L.setLineWidth(a.sw), L.rectangle(0, 0, a.w, a.h), L.stroke()]), Q());
    else if (a.text) {
      const key = FONTS[a.font].pdf[(a.b ? 1 : 0) + (a.i ? 2 : 0)], f = fonts[key] ??= await out.embedFont(StandardFonts[key]), name = node.newFontDictionary('PinaF', f.ref);
      const see = a.o == null ? [] : [L.setGraphicsState(node.newExtGState('PinaWM', ctx.register(ctx.obj({ Type: 'ExtGState', ca: a.o }))))];
      ops.push(q(), ...see, box(a), L.beginText(), L.setFillingRgbColor(...hex(a.c)), L.setFontAndSize(name, a.size)); a.text.split('\n').forEach((l, k) => { if (l) ops.push(L.setTextMatrix(a.sx || 1, 0, 0, 1, 0, a.h - (k * LINE + BASE) * a.size), L.showText(f.encodeText(l))); }); ops.push(L.endText(), Q());
    }
  }
  if (ops.length) page.pushOperators(...ops);
  if (a.from) await stampImage(out, page, a, fonts.copied ??= new Map(), same && a.from.src === P.src);
  else if (a.img) { fonts[a.img] ??= await (a.img.startsWith('data:image/jpeg') ? out.embedJpg(a.img) : out.embedPng(a.img)); page.drawImage(fonts[a.img], { x: a.x, y: a.y, width: a.w, height: a.h, rotate: degrees(a.ang) }); } }
}
const asRead = P => P.ann === P.src.notes?.[P.i] || (!P.ann.length && !P.src.notes?.[P.i]); // komentar masih sama dengan di file
// Menulis daftar halaman menjadi byte PDF.
// raster: fungsi P -> canvas bila halaman itu harus dijadikan gambar (Ratakan).
export async function build(pages, { raster, onPage } = {}) {
  const src0 = pages[0].src; if (pages.some(P => P.src.locked)) throw new Error('locked');
  const same = pages.length === src0.proxies.length && pages.every((P, k) => P.src === src0 && P.i === k);
  if (same && !raster && pages.every(P => !P.rot && asRead(P) && !P.ocr && !P.cut)) return src0.bytes;
  report.left = false; const fonts = {}; let out, list;
  if (same && !raster) { out = stripMarks(await PDFDocument.load(src0.bytes, { updateMetadata: false }), src0); list = out.getPages(); } // bookmark, form, dan metadata asli tetap ada
  else {
    out = await PDFDocument.create(); list = []; const loaded = new Map(), groups = new Map(), seen = new Map();
    for (const [k, P] of pages.entries()) { // salinan ganda halaman yang sama harus terpisah supaya coretannya tidak ikut
      if (raster?.(P)) continue; const key = P.src, n = seen.get(key)?.get(P.i) || 0; if (!seen.has(key)) seen.set(key, new Map()); seen.get(key).set(P.i, n + 1);
      if (!groups.has(key)) groups.set(key, []); (groups.get(key)[n] ??= []).push([k, P.i]);
    }
    for (const [src, rounds] of groups) { if (!loaded.has(src)) loaded.set(src, stripMarks(await PDFDocument.load(src.bytes, { updateMetadata: false }), src)); for (const r of rounds) { const got = await out.copyPages(loaded.get(src), r.map(x => x[1])); r.forEach((x, j) => { list[x[0]] = got[j]; }); } }
    for (const [k, P] of pages.entries()) {
      const dpi = raster?.(P);
      if (dpi) { const v = viewport(P, 1), c = await renderPage(P, dpi / 72), im = await out.embedJpg(await blobBytes(await toBlob(c, 'image/jpeg', .92))); c.width = 0; out.addPage([v.width, v.height]).drawImage(im, { x: 0, y: 0, width: v.width, height: v.height }); }
      else out.addPage(list[k]); onPage?.(k + 1);
    }
  }
  for (const [k, P] of pages.entries()) if (!raster?.(P)) { if (P.rot) list[k].setRotation(degrees(rotation(P))); await stamp(out, list[k], P, fonts, same && !raster); }
  return out.save();
}
