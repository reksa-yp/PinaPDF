// Gambar yang sudah ada di isi halaman PDF: menemukan letaknya, mengeluarkannya dari halaman, dan menggambarnya lagi di tempat baru.
import { el } from './ui.js';
import { tokens } from './erase.js';
import { stripMarks } from './markup.js';
const L = window.PDFLib, N = L.PDFName.of;
const mul = (a, b) => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3], a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]];
const loaded = new WeakMap(); export const docOf = src => { if (!loaded.has(src)) loaded.set(src, L.PDFDocument.load(src.bytes, { updateMetadata: false }).then(d => stripMarks(d, src))); return loaded.get(src); };
function content(node) {
  const ctx = node.context, C = ctx.lookup(node.get(N('Contents'))), list = C instanceof L.PDFArray ? C.asArray().map(r => ctx.lookup(r)) : C ? [C] : [], parts = list.map(s => s instanceof L.PDFRawStream ? L.decodePDFRawStream(s).decode() : s.getUnencodedContents());
  const b = new Uint8Array(parts.reduce((n, p) => n + p.length + 1, 0)); let at = 0; for (const p of parts) { b.set(p, at); at += p.length; b[at++] = 10; } return b;
}
function* placed(node, b) { // tiap pemakaian gambar di halaman, berurutan: { n, name, m, s, e }
  const ctx = node.context, xo = ctx.lookup(node.Resources()?.get(N('XObject'))); if (!xo?.get) return; let m = [1, 0, 0, 1, 0, 0], a = [], n = 0; const st = [];
  for (const t of tokens(b)) {
    if (t.t !== 'op') { a.push(t); continue; } if (t.v === 'q') st.push(m); else if (t.v === 'Q') m = st.pop() || m; else if (t.v === 'cm') m = mul(a.map(x => x.v), m);
    else if (t.v === 'Do') { const k = a.at(-1), o = ctx.lookup(xo.get(N(String(k?.v)))); if (String(o?.dict?.get(N('Subtype'))) === '/Image') yield { n: n++, name: k.v, ref: xo.get(N(k.v)), m, s: k.s, e: t.e }; } a = [];
  }
}
// Kotak gambar dengan bentuk yang sama seperti objek tambahan: jangkar kiri bawah, lebar, tinggi, sudut. flip = gambar tercermin.
export async function imagesOf(P, every) { // every: termasuk gambar satu halaman penuh
  const page = (await docOf(P.src)).getPage(P.i), size = page.getSize(), out = [];
  for (const { n, ref, m } of placed(page.node, content(page.node))) {
    if (P.cut?.includes(n)) continue; const [a, b, c, d, e, f] = m, w = Math.hypot(a, b), h = Math.hypot(c, d); if (w < 4 || h < 4 || Math.abs(a * c + b * d) > w * h * .02 || !(ref instanceof L.PDFRef)) continue;
    if (!every && w * h > size.width * size.height * .85) continue; // hasil scan atau latar satu halaman penuh tidak ikut tergeser
    const flip = a * d - b * c < 0; out.push({ n, t: 'img', x: flip ? e + c : e, y: flip ? f + d : f, w, h, ang: Math.round(Math.atan2(b, a) * 1800 / Math.PI) / 10, flip, from: { src: P.src, ref } });
  } return out;
}
export function dropImages(out, page, cut) { // menghapus perintah gambar ke-n dari isi halaman
  const node = page.node, b = content(node), chunks = []; let at = 0; for (const p of placed(node, b)) if (cut.includes(p.n)) { chunks.push(b.subarray(at, p.s)); at = p.e; } if (!at) return; chunks.push(b.subarray(at));
  const r = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0)); let p = 0; for (const c of chunks) { r.set(c, p); p += c.length; } node.set(N('Contents'), out.context.obj([out.context.register(out.context.flateStream(r))]));
}
const draw = (a, name, w, h) => [L.pushGraphicsState(), L.concatTransformationMatrix(a.flip ? w : w, 0, 0, a.flip ? -h : h, 0, a.flip ? h : 0), L.drawObject(name), L.popGraphicsState()];
async function bring(out, from, same) { const d = await docOf(from.src); return same ? from.ref : L.PDFObjectCopier.for(d.context, out.context).copy(from.ref); }
// Pratinjau dengan latar tembus: gambar diletakkan sendirian di PDF kecil lalu digambar PDF.js.
export async function preview(a, loadPdf) {
  const d = await L.PDFDocument.create(), k = Math.min(1, 1400 / Math.max(a.w, a.h)) * (Math.max(a.w, a.h) < 400 ? 3 : 2), page = d.addPage([a.w, a.h]), name = page.node.newXObject('Im', await bring(d, a.from)); page.pushOperators(...draw(a, name, a.w, a.h));
  const pdf = await loadPdf(await d.save()), p = await pdf.getPage(1), v = p.getViewport({ scale: k }), c = el('canvas'); c.width = Math.max(1, Math.round(v.width)); c.height = Math.max(1, Math.round(v.height)); await p.render({ canvasContext: c.getContext('2d'), viewport: v, background: 'rgba(0,0,0,0)' }).promise; pdf.destroy(); return c.toDataURL('image/png');
}
export async function stampImage(out, page, a, cache, same) { // memakai data gambar asli, jadi mutu dan ukuran file tidak berubah
  let m = cache.get(a.from.src); if (!m) cache.set(a.from.src, m = new Map()); const key = a.from.ref.toString(); if (!m.has(key)) m.set(key, await bring(out, a.from, same)); const r = a.ang * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), name = page.node.newXObject('PinaIm', m.get(key));
  page.pushOperators(L.pushGraphicsState(), L.concatTransformationMatrix(c, s, -s, c, a.x, a.y), ...draw(a, name, a.w, a.h), L.popGraphicsState());
}
// Halaman tanpa gambar yang dikeluarkan, untuk ditampilkan di layar. PDF asli tidak diubah sampai disimpan.
export async function viewWithout(P, cut, loadPdf) { const d = await L.PDFDocument.create(), [page] = await d.copyPages(await docOf(P.src), [P.i]); d.addPage(page); dropImages(d, page, cut); return (await loadPdf(await d.save())).getPage(1); }
