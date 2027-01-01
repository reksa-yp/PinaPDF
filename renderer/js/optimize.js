// Perkecil file: gambar diturunkan resolusinya sesuai ukuran tampilnya lalu dijadikan JPEG. Teks dan garis tidak disentuh.
import { tr, $, el, toast, modal, sizeText, stem } from './ui.js';
import { S, on, isLocked, editable } from './reader.js';
import { build, toBlob, blobBytes } from './core.js';
import { tokens } from './erase.js';
const L = window.PDFLib, N = L.PDFName.of, LEVELS = [['high', tr`Kualitas tinggi`, tr`Gambar 220 DPI, tetap bagus saat dicetak`, 220, .85], ['mid', tr`Seimbang`, tr`Gambar 150 DPI, untuk email dan WhatsApp`, 150, .74], ['low', tr`Paling kecil`, tr`Gambar 96 DPI, untuk dibaca di layar`, 96, .55]];
const num = o => o instanceof L.PDFNumber ? o.asNumber() : 0, mul = (a, b) => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3], a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]];
const bytesOf = s => s instanceof L.PDFRawStream ? L.decodePDFRawStream(s).decode() : s.getUnencodedContents();

function usage(doc) { // ukuran tampil terbesar (dalam titik) untuk tiap gambar
  const ctx = doc.context, max = new Map();
  const walk = (data, res, m, depth) => {
    const xo = res && ctx.lookup(res.get(N('XObject'))); if (!xo?.get) return; const st = []; let a = [];
    for (const t of tokens(data)) {
      if (t.t !== 'op') { a.push(t.v); continue; } if (t.v === 'q') st.push(m); else if (t.v === 'Q') m = st.pop() || m; else if (t.v === 'cm') m = mul(a, m);
      else if (t.v === 'Do') { const ref = xo.get(N(String(a.at(-1)))), o = ctx.lookup(ref), sub = String(o?.dict?.get(N('Subtype'))); if (sub === '/Image') { const s = [Math.hypot(m[0], m[1]), Math.hypot(m[2], m[3])], p = max.get(o) || [0, 0]; max.set(o, [Math.max(p[0], s[0]), Math.max(p[1], s[1])]); } else if (sub === '/Form' && depth < 6) { const M = ctx.lookup(o.dict.get(N('Matrix'))), f = M ? M.asArray().map(x => num(ctx.lookup(x))) : [1, 0, 0, 1, 0, 0]; try { walk(bytesOf(o), ctx.lookup(o.dict.get(N('Resources'))) || res, mul(f, m), depth + 1); } catch { /* lewati */ } } }
      a = [];
    }
  };
  for (const page of doc.getPages()) { const n = page.node, C = ctx.lookup(n.get(N('Contents'))), list = C instanceof L.PDFArray ? C.asArray().map(r => ctx.lookup(r)) : C ? [C] : []; try { const parts = list.map(bytesOf), b = new Uint8Array(parts.reduce((s, p) => s + p.length + 1, 0)); let at = 0; for (const p of parts) { b.set(p, at); at += p.length; b[at++] = 10; } walk(b, n.Resources(), [1, 0, 0, 1, 0, 0], 0); } catch (x) { console.warn('ukuran gambar:', x.message); } }
  return max;
}
function unpredict(d, dict, ctx, colors, bpc, w) { // prediktor PNG pada Flate
  let p = ctx.lookup(dict.get(N('DecodeParms'))); if (p instanceof L.PDFArray) p = p.size() === 1 ? ctx.lookup(p.get(0)) : null; const k = p ? num(ctx.lookup(p.get(N('Predictor')))) || 1 : 1; if (k === 1) return d; if (k < 10) return null;
  const c = num(ctx.lookup(p.get(N('Colors')))) || 1, b = num(ctx.lookup(p.get(N('BitsPerComponent')))) || 8, col = num(ctx.lookup(p.get(N('Columns')))) || 1, bpp = Math.max(1, c * b >> 3), row = Math.ceil(c * b * col / 8), rows = Math.floor(d.length / (row + 1)), o = new Uint8Array(rows * row);
  for (let y = 0; y < rows; y++) { const f = d[y * (row + 1)], s = y * (row + 1) + 1, t = y * row; for (let x = 0; x < row; x++) { const A = x >= bpp ? o[t + x - bpp] : 0, B = y ? o[t + x - row] : 0, C = x >= bpp && y ? o[t + x - row - bpp] : 0; let v = 0; if (f === 1) v = A; else if (f === 2) v = B; else if (f === 3) v = A + B >> 1; else if (f === 4) { const q = A + B - C, pa = Math.abs(q - A), pb = Math.abs(q - B), pc = Math.abs(q - C); v = pa <= pb && pa <= pc ? A : pb <= pc ? B : C; } o[t + x] = d[s + x] + v; } } return o;
}
function space(cs, ctx) { // { n, lut } untuk ruang warna yang aman diubah
  cs = ctx.lookup(cs); const name = String(cs); if (/^\/(DeviceGray|CalGray|G)$/.test(name)) return { n: 1 }; if (/^\/(DeviceRGB|RGB)$/.test(name)) return { n: 3 }; if (!(cs instanceof L.PDFArray)) return null; const k = String(ctx.lookup(cs.get(0)));
  if (k === '/CalGray') return { n: 1 }; if (k === '/CalRGB') return { n: 3 }; if (k === '/ICCBased') { const n = num(ctx.lookup(ctx.lookup(cs.get(1)).dict.get(N('N')))); return n === 1 || n === 3 ? { n } : null; }
  if (k === '/Indexed') { const base = space(cs.get(1), ctx), t = ctx.lookup(cs.get(3)); if (!base || base.lut) return null; return { n: 1, lut: t.asBytes ? t.asBytes() : bytesOf(t), m: base.n }; } return null;
}
async function pixels(s, ctx) { // gambar PDF -> kanvas, atau null bila jenisnya sebaiknya dibiarkan
  const d = s.dict, get = k => ctx.lookup(d.get(N(k))), w = num(get('Width')), h = num(get('Height')), F = get('Filter'), f = F instanceof L.PDFArray ? F.asArray().map(x => String(ctx.lookup(x))) : F ? [String(F)] : []; if (w * h < 4096 || w * h > 120e6 || get('ImageMask') || get('Decode') || get('Mask') instanceof L.PDFArray) return null; const c = el('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true });
  if (f.length === 1 && f[0] === '/DCTDecode') { const sp = space(d.get(N('ColorSpace')), ctx); if (!sp || sp.lut) return null; const b = await createImageBitmap(new Blob([s.contents], { type: 'image/jpeg' }), { colorSpaceConversion: 'none', imageOrientation: 'none' }).catch(() => null); if (!b) return null; g.drawImage(b, 0, 0, w, h); b.close(); return { c, jpeg: true, n: sp.n }; }
  if (f.some(x => x !== '/FlateDecode' && x !== '/LZWDecode') || num(get('BitsPerComponent')) !== 8) return null; const sp = space(d.get(N('ColorSpace')), ctx); if (!sp) return null; const raw = unpredict(bytesOf(s), d, ctx, sp.n, 8, w); if (!raw || raw.length < w * h * sp.n) return null;
  const im = g.createImageData(w, h), o = im.data; for (let i = 0, j = 0; i < w * h; i++, j += 4) { if (sp.lut) { const q = raw[i] * sp.m; o[j] = sp.lut[q]; o[j + 1] = sp.lut[q + (sp.m === 3 ? 1 : 0)]; o[j + 2] = sp.lut[q + (sp.m === 3 ? 2 : 0)]; } else if (sp.n === 1) o[j] = o[j + 1] = o[j + 2] = raw[i]; else { o[j] = raw[i * 3]; o[j + 1] = raw[i * 3 + 1]; o[j + 2] = raw[i * 3 + 2]; } o[j + 3] = 255; } g.putImageData(im, 0, 0); return { c, n: sp.n };
}
function shrink(c, k) { // turunkan bertahap supaya halus
  while (k < 1) { const s = Math.max(k, .5), t = el('canvas'); t.width = Math.max(1, Math.round(c.width * s)); t.height = Math.max(1, Math.round(c.height * s)); const g = t.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, t.width, t.height); c.width = 0; c = t; k /= s; if (k > .995) break; } return c;
}
function sweep(doc) { // buang objek yang tidak dipakai lagi
  const ctx = doc.context, seen = new Set(), todo = [ctx.trailerInfo.Root, ctx.trailerInfo.Info].filter(Boolean);
  while (todo.length) { const o = todo.pop(); if (o instanceof L.PDFRef) { if (seen.has(o)) continue; seen.add(o); const v = ctx.lookup(o); if (v) todo.push(v); } else if (o instanceof L.PDFDict) for (const [, v] of o.entries()) todo.push(v); else if (o instanceof L.PDFArray) todo.push(...o.asArray()); else if (o?.dict) todo.push(o.dict); }
  for (const [r] of ctx.enumerateIndirectObjects()) if (!seen.has(r)) ctx.delete(r);
}
export async function optimize(bytes, dpi, q, { cancelled = () => false, onStep = () => {} } = {}) {
  const doc = await L.PDFDocument.load(bytes, { updateMetadata: false }), ctx = doc.context, used = usage(doc), all = ctx.enumerateIndirectObjects().filter(([, o]) => o instanceof L.PDFRawStream && String(o.dict.get(N('Subtype'))) === '/Image'), masks = new Set(all.map(([, o]) => ctx.lookup(o.dict.get(N('SMask')))).filter(Boolean));
  const pagePt = Math.max(...doc.getPages().map(p => Math.max(...Object.values(p.getSize())))); let n = 0;
  for (const [ref, s] of all) {
    if (cancelled()) return null; onStep(n++ / all.length); const get = k => ctx.lookup(s.dict.get(N(k))), w = num(get('Width')), h = num(get('Height')), show = used.get(s) || [pagePt, pagePt], k = Math.min(1, Math.max(show[0] / 72 * dpi / w, show[1] / 72 * dpi / h)), isMask = masks.has(s); let r = null; try { r = isMask && k > .9 ? null : await pixels(s, ctx); } catch (x) { console.warn('gambar dilewati:', x.message); } if (!r) continue;
    const scale = k < .9 ? k : 1, c = scale < 1 ? shrink(r.c, scale) : r.c; let data, dict = { Type: 'XObject', Subtype: 'Image', Width: c.width, Height: c.height, BitsPerComponent: 8 };
    if (isMask) { const p = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, g = new Uint8Array(c.width * c.height); for (let i = 0; i < g.length; i++) g[i] = p[i * 4]; const f = ctx.flateStream(g, { ...dict, ColorSpace: 'DeviceGray' }); if (f.contents.length < s.contents.length) ctx.assign(ref, f); }
    else { data = await blobBytes(await toBlob(c, 'image/jpeg', q)); if (data.length < s.contents.length * .95) { const o = ctx.stream(data, { ...dict, ColorSpace: 'DeviceRGB', Filter: 'DCTDecode' }); for (const key of ['SMask', 'Mask', 'Interpolate', 'Intent', 'OC', 'StructParent']) { const v = s.dict.get(N(key)); if (v) o.dict.set(N(key), v); } ctx.assign(ref, o); } } c.width = 0;
  }
  for (const p of doc.getPages()) { p.node.delete(N('Thumb')); p.node.delete(N('PieceInfo')); } sweep(doc); const out = await doc.save({ useObjectStreams: true }); return out.length < bytes.length ? out : bytes;
}

async function dialog() {
  const d = S.cur; if (!d) return toast(tr`Buka PDF yang ingin diperkecil dulu.`, tr`Buka PDF`, () => $('fRead').click()); if (isLocked(d)) return editable(d); on.flush.forEach(f => f());
  let src; try { src = await build(d.pages); } catch (x) { console.warn(x); return toast(tr`Gagal memperkecil PDF ini.`); }
  let pick = 'mid', job = 0, res = null; const done = new Map(), g = el('div', 'levels'); g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-label', tr`Tingkat kompresi`); const now = el('b', '', sizeText(src.length)), then = el('b'), bar = el('i'), note = el('p', 'note'), box = el('div', 'meter');
  for (const [id, name, sub] of LEVELS) { const l = el('label', 'level'), i = el('input'), t = el('span'); i.type = 'radio'; i.name = 'lvl'; i.value = id; i.checked = id === pick; i.onchange = () => { pick = id; run(); }; t.append(el('b', '', name), sub); l.append(i, t); g.append(l); }
  const a = el('div'), b = el('div'); a.append(el('span', '', tr`Sekarang`), now); b.append(el('span', '', tr`Menjadi`), then); const track = el('div', 'track'); track.append(bar); box.append(a, b, track, note);
  const body = [g, box, el('p', 'small', tr`Teks tetap tajam dan bisa dicari. Hanya gambar yang dikompres. File asli tidak diubah.`)], open = modal(tr`Perkecil file`, body, [[tr`Batal`, null], [tr`Simpan salinan`, 1, 'main']]), main = [...document.querySelectorAll('dialog .main')].at(-1); let closed = false; open.then(() => { closed = true; });
  async function run() {
    const id = ++job, [key, , , dpi, q] = LEVELS.find(x => x[0] === pick); main.disabled = true; res = null; if (!done.has(key)) { then.textContent = '…'; bar.style.width = '100%'; note.textContent = tr`Menghitung ukuran…`; note.className = 'note'; try { const r = await optimize(src, dpi, q, { cancelled: () => closed || id !== job }); if (r) done.set(key, r); } catch (x) { console.warn(x); if (id === job) note.textContent = tr`Gagal memperkecil PDF ini.`; return; } }
    if (closed || id !== job || !done.has(key)) return; const r = done.get(key), pct = Math.round((1 - r.length / src.length) * 100), ok = pct >= 1; then.textContent = sizeText(r.length); bar.style.width = Math.max(2, 100 - pct) + '%'; note.textContent = ok ? tr`Lebih kecil ${pct}%` : tr`PDF ini sudah ringkas. Tingkat ini tidak membuatnya lebih kecil.`; note.className = 'note' + (ok ? ' good' : ''); main.disabled = !ok; res = ok ? r : null;
  }
  run(); if (!await open || !res) return;
  try { const r = await window.pinapdf.saveAs(tr`${stem(d.name)} (kecil).pdf`, res, d.path); if (r) toast(tr`${r.name} tersimpan, ${sizeText(src.length - res.length)} lebih kecil.`, tr`Buka folder`, () => window.pinapdf.reveal()); } catch { toast(tr`Gagal menyimpan. Cek apakah file itu sedang dibuka di aplikasi lain.`); }
}
$('bOpt').onclick = dialog; export { dialog as openOptimizer };
