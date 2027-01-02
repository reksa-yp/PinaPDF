// Komentar PDF: sorotan, garis bawah, coretan teks, catatan tempel, pena, dan stempel.
// Disimpan sebagai anotasi PDF standar supaya tetap bisa diubah di sini, di Foxit, dan di Acrobat.
import { uid } from './ui.js';
const L = window.PDFLib, N = s => L.PDFName.of(s), KIND = { hl: 'Highlight', ul: 'Underline', sq: 'Squiggly', st: 'StrikeOut' }, BACK = Object.fromEntries(Object.entries(KIND).map(([k, v]) => [v, k]));
export const isMark = a => a.t === 'mark' || a.t === 'note' || a.t === 'stamp' || a.t === 'ink'; // komentar, bukan isi halaman
export const isSoft = a => (a.t === 'mark' && a.k === 'hl') || (a.t === 'ink' && a.a < 1), HL = .7; // tembus: dikalikan dengan warna halaman
export const NOTE = 20, strokes = a => a.more ? [a.pts, ...a.more] : [a.pts];
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255), hex = c => c?.length === 3 ? '#' + [...c].map(n => Math.round(n).toString(16).padStart(2, '0')).join('') : null, n2 = n => (+n).toFixed(2);
// Garis di bawah atau di tengah teks, dari titik sudut q = [kiri atas, kanan atas, kiri bawah, kanan bawah]
function rule(q, k) { const f = k === 'st' ? .42 : .06, at = (i, j) => [q[j] + (q[i] - q[j]) * f, q[j + 1] + (q[i + 1] - q[j + 1]) * f]; return [at(0, 4), at(2, 6), Math.hypot(q[0] - q[4], q[1] - q[5])]; }
function wave([x0, y0], [x1, y1], h) { const len = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / len, uy = (y1 - y0) / len, s = Math.max(1, h * .1), n = Math.max(2, Math.round(len / (s * 1.6))), out = []; for (let i = 0; i <= n; i++) { const d = len * i / n, o = i % 2 ? s : -s * .2; out.push([x0 + ux * d - uy * o, y0 + uy * d + ux * o]); } return out; }
const lineW = h => Math.max(.5, h * .065), boxOf = pts => { const x = pts.filter((_, i) => !(i % 2)), y = pts.filter((_, i) => i % 2); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; };
export const cornersOf = a => { const r = a.ang * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), p = (u, v) => [a.x + u * c - v * s, a.y + u * s + v * c]; return [p(0, 0), p(a.w, 0), p(a.w, a.h), p(0, a.h)]; };
export function bounds(a) { if (a.t === 'mark') return boxOf(a.quads.flat()); if (a.t === 'note') return [a.x, a.y - NOTE, a.x + NOTE, a.y]; if (a.t === 'ink') { const b = boxOf(strokes(a).flat()), w = a.w / 2 + 1; return [b[0] - w, b[1] - w, b[2] + w, b[3] + w]; } return boxOf(cornersOf(a).flat()); }

// ---------- Di layar ----------
export function inkPath(g, a, v) { for (const p of strokes(a)) { g.beginPath(); for (let k = 0; k < p.length; k += 2) { const [x, y] = v.convertToViewportPoint(p[k], p[k + 1]); k ? g.lineTo(x + .01, y) : g.moveTo(x, y); } g.stroke(); } }
export function drawMark(g, a, v) {
  const P = (x, y) => v.convertToViewportPoint(x, y), line = pts => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...P(...p)) : g.moveTo(...P(...p))); g.stroke(); };
  if (a.t === 'mark') for (const q of a.quads) {
    if (a.k === 'hl') { g.globalAlpha = a.a ?? HL; g.fillStyle = a.c; g.beginPath(); for (const i of [0, 2, 6, 4]) g.lineTo(...P(q[i], q[i + 1])); g.fill(); g.globalAlpha = 1; continue; }
    const [s, e, h] = rule(q, a.k); g.strokeStyle = a.c; g.lineWidth = lineW(h) * v.scale; line(a.k === 'sq' ? wave(s, e, h) : [s, e]);
  } else if (a.t === 'note') {
    const [x, y] = P(a.x, a.y), s = NOTE * v.scale / 20; g.translate(x, y); g.scale(s, s); g.fillStyle = a.c; g.strokeStyle = '#00000099'; g.lineWidth = 1; g.beginPath(); g.moveTo(2, 2); g.lineTo(18, 2); g.lineTo(18, 14); g.lineTo(10, 14); g.lineTo(6, 18.5); g.lineTo(6, 14); g.lineTo(2, 14); g.closePath(); g.fill(); g.stroke(); g.beginPath(); for (const k of [5.5, 8, 10.5]) { g.moveTo(5, k); g.lineTo(k > 10 ? 11 : 15, k); } g.stroke();
  } else if (a.t === 'stamp') {
    const [x, y] = P(a.x, a.y), z = stampText(a); g.translate(x, y); g.rotate((v.rotation - a.ang) * Math.PI / 180); g.scale(v.scale, v.scale); g.translate(0, -a.h); const r = Math.min(a.w, a.h) * .14, b = z.line; g.strokeStyle = g.fillStyle = a.c; g.lineWidth = b; g.globalAlpha = .1; g.beginPath(); g.roundRect ? g.roundRect(b / 2, b / 2, a.w - b, a.h - b, r) : g.rect(b / 2, b / 2, a.w - b, a.h - b); g.fill(); g.globalAlpha = 1; g.stroke(); g.textAlign = 'center';
    for (const l of z.rows) { g.font = `${l.bold ? 'bold ' : ''}${l.size}px Arial,"Liberation Sans",sans-serif`; g.fillText(l.s, a.w / 2, a.h - l.y); } g.textAlign = 'left';
  }
}
const pen = document.createElement('canvas').getContext('2d'), width = (s, bold) => { pen.font = `${bold ? 'bold ' : ''}100px Arial,"Liberation Sans",sans-serif`; return pen.measureText(s).width / 100; };
export function stampText(a) { // ukuran huruf stempel mengikuti kotaknya; y dihitung dari bawah
  const fit = (s, bold, h) => Math.min(h, a.w * .86 / Math.max(.1, width(s, bold))), line = Math.max(1, a.h * .05); if (!a.sub) { const s = fit(a.label, true, a.h * .6); return { line, rows: [{ s: a.label, size: s, bold: true, y: a.h / 2 - s * .36 }] }; }
  const s = fit(a.label, true, a.h * .46), t = fit(a.sub, false, a.h * .2); return { line, rows: [{ s: a.label, size: s, bold: true, y: a.h * .62 - s * .36 }, { s: a.sub, size: t, bold: false, y: a.h * .22 - t * .36 }] };
}
export const stampSize = (label, sub, h = 48) => ({ w: Math.max(h * 1.6, width(label, true) * h * (sub ? .46 : .6) / .86 + 4), h });
const seg = (p, x, y, r) => { for (let k = 0; k < p.length; k += 2) { const ax = p[k], ay = p[k + 1], bx = p[k + 2] ?? ax, by = p[k + 3] ?? ay, l = (bx - ax) ** 2 + (by - ay) ** 2, t = l ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / l)) : 0; if ((ax + t * (bx - ax) - x) ** 2 + (ay + t * (by - ay) - y) ** 2 <= r * r) return true; } return false; };
export function touch(a, x, y, r = 2) { // titik (koordinat PDF) mengenai komentar ini?
  if (a.t === 'ink') return strokes(a).some(p => seg(p, x, y, r + a.w / 2)); if (a.t === 'stamp') { const c = -a.ang * Math.PI / 180, dx = x - a.x, dy = y - a.y, u = dx * Math.cos(c) - dy * Math.sin(c), w = dx * Math.sin(c) + dy * Math.cos(c); return u >= -r && u <= a.w + r && w >= -r && w <= a.h + r; }
  if (a.t === 'note') return x >= a.x - r && x <= a.x + NOTE + r && y <= a.y + r && y >= a.y - NOTE - r; if (a.t === 'mark') return a.quads.some(q => { const b = boxOf(q); return x >= b[0] - r && x <= b[2] + r && y >= b[1] - r && y <= b[3] + r; }); return false;
}

// ---------- Membaca dari PDF ----------
const when = s => { const m = /^D:(\d{4})(\d\d)?(\d\d)?(\d\d)?(\d\d)?(\d\d)?(?:([+-])(\d\d)'?(\d\d)?|Z)?/.exec(s || ''); if (!m) return 0; const t = Date.UTC(+m[1], (m[2] || 1) - 1, m[3] || 1, m[4] || 0, m[5] || 0, m[6] || 0); return m[7] ? t - (m[7] + 1) * ((+m[8]) * 60 + (+m[9] || 0)) * 60e3 : /Z/.test(s) ? t : t + new Date(t).getTimezoneOffset() * 60e3; };
const say = d => (d.contentsObj?.str || '').replace(/\r\n?/g, '\n'), meta = d => ({ who: d.titleObj?.str || '', when: when(d.modificationDate || d.creationDate), text: say(d) });
const flat = p => p.length && typeof p[0] === 'object' ? [...p].flatMap(q => [q.x, q.y]) : [...p];
export async function importMarks(src, proxies, docOf) { // src.notes[i] = komentar halaman itu; aslinya disembunyikan dari gambar halaman
  src.notes = []; src.hide = []; let raw = null; const store = src.pdf.annotationStorage;
  for (const [i, page] of proxies.entries()) {
    let list; try { list = await page.getAnnotations({ intent: 'any' }); } catch { continue; } if (!list.length) continue; const kids = new Map(), by = new Map(list.map(d => [d.id, d])), root = d => { let r = d; for (let k = 0; r.inReplyTo && by.has(r.inReplyTo) && k < 20; k++) r = by.get(r.inReplyTo); return r; };
    for (const d of list) if (d.inReplyTo && by.has(d.inReplyTo)) { const r = root(d).id; kids.set(r, [...(kids.get(r) || []), d]); } const out = [], hide = new Set(), turn = page.rotate;
    for (const d of list) {
      if (d.inReplyTo || !/^\d+R\d*$/.test(d.id) || d.annotationFlags & 2) continue; const re = kids.get(d.id) || []; if (re.some(x => x.subtype !== 'Text' || x.stateModel || x.replyType === 'Group')) continue; const c = hex(d.color), info = { id: uid(), ...meta(d), ...(re.length ? { re: re.map(meta) } : {}) }; let a = null;
      if (BACK[d.subtype] && d.quadPoints?.length) { const quads = [], q = flat(d.quadPoints); for (let k = 0; k < q.length; k += 8) { const [x0, y1, x1, y0] = [q[k], q[k + 1], q[k + 6], q[k + 7]], P = { 0: [x0, y1, x1, y1, x0, y0, x1, y0], 90: [x0, y0, x0, y1, x1, y0, x1, y1], 180: [x1, y0, x0, y0, x1, y1, x0, y1], 270: [x1, y1, x1, y0, x0, y1, x0, y0] }[turn]; quads.push(P); } a = { t: 'mark', k: BACK[d.subtype], c: c || '#ffd400', ...(d.subtype === 'Highlight' ? { a: d.opacity || 1 } : {}), quads }; }
      else if (d.subtype === 'Text') a = { t: 'note', c: c || '#ffd400', x: d.rect[0], y: d.rect[3] };
      else if (d.subtype === 'Ink' && d.inkLists?.length) { const p = d.inkLists.map(flat).filter(x => x.length >= 2).map(x => x.length === 2 ? [...x, ...x] : x); if (p.length) a = { t: 'ink', c: c || '#1a1a19', w: d.borderStyle?.width || 1, a: d.opacity || 1, pts: p[0], ...(p.length > 1 ? { more: p.slice(1) } : {}) }; }
      else if (d.subtype === 'Stamp') { try { raw ??= await docOf(); const ref = L.PDFRef.of(parseInt(d.id)), own = raw.context.lookup(ref)?.get?.(N('PinaPDF')); if (own) { const o = JSON.parse(own.decodeText()); if (o.t === 'stamp' && [o.x, o.y, o.w, o.h, o.ang].every(Number.isFinite)) a = { t: 'stamp', label: String(o.label).slice(0, 60), sub: String(o.sub || '').slice(0, 80), c: /^#[0-9a-f]{6}$/i.test(o.c) ? o.c : '#d7261e', x: o.x, y: o.y, w: o.w, h: o.h, ang: o.ang }; } } catch { /* stempel dari aplikasi lain dibiarkan apa adanya */ } }
      if (!a) continue; out.push({ ...info, ...a }); for (const x of [d, ...re]) { hide.add(x.id); if (x.popupRef) hide.add(x.popupRef); }
    }
    if (out.length) { src.notes[i] = out; src.hide[i] = hide; for (const id of hide) store.setValue(id, { noView: true, noPrint: true }); }
  }
}
export function stripMarks(doc, src) { // anotasi yang sudah diambil alih dibuang dari dokumen pdf-lib
  if (!src.hide?.length) return doc; const pages = doc.getPages(); src.hide.forEach((ids, i) => { const A = pages[i]?.node.Annots(); if (!A) return; const ours = r => r instanceof L.PDFRef && ids.has(r.objectNumber + 'R' + (r.generationNumber || '')); for (let k = A.size() - 1; k >= 0; k--) if (ours(A.get(k)) || ours(doc.context.lookup(A.get(k))?.get?.(N('Parent')))) A.remove(k); /* jendela kecil (Popup) milik komentar itu ikut */ }); return doc;
}

// ---------- Menulis ke PDF ----------
const stamp14 = t => { const d = new Date(t || Date.now()), p = n => String(n).padStart(2, '0'); return `D:${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}Z`; };
export async function writeMarks(out, page, list, fonts) {
  const ctx = out.context, node = page.node, T = s => L.PDFHexString.fromText(s), C = c => ctx.obj(rgb(c)), A = node.Annots() || (() => { const a = ctx.obj([]); node.set(N('Annots'), a); return a; })();
  const look = (ops, box, res = {}, matrix) => ctx.register(ctx.flateStream(ops, { Type: 'XObject', Subtype: 'Form', BBox: box, ...(matrix ? { Matrix: matrix } : {}), Resources: res })), see = (o, mode) => ({ ExtGState: { G: { Type: 'ExtGState', CA: o, ca: o, ...(mode ? { BM: mode } : {}) } } }), col = (c, op) => rgb(c).map(x => x.toFixed(3)).join(' ') + ' ' + op, path = pts => pts.map((p, i) => `${n2(p[0])} ${n2(p[1])} ${i ? 'l' : 'm'}`).join(' ');
  const add = d => { const r = ctx.register(ctx.obj(d)); A.push(r); return r; };
  for (const a of list) {
    const rect = bounds(a), pad = a.t === 'mark' ? 2 : 0, R = [rect[0] - pad, rect[1] - pad, rect[2] + pad, rect[3] + pad], at = stamp14(a.when), d = { Type: 'Annot', Rect: R, P: page.ref, F: 4, C: C(a.c), T: T(a.who || ''), Contents: T(a.text || ''), M: L.PDFString.of(at), CreationDate: L.PDFString.of(at), NM: L.PDFString.of(a.id) };
    if (a.t === 'mark') {
      d.Subtype = KIND[a.k]; d.QuadPoints = a.quads.flat(); const o = a.k === 'hl' ? a.a ?? HL : 1; d.CA = o; let s = '/G gs '; for (const q of a.quads) if (a.k === 'hl') s += `${col(a.c, 'rg')} ${path([[q[0], q[1]], [q[2], q[3]], [q[6], q[7]], [q[4], q[5]]])} h f `; else { const [b, e, h] = rule(q, a.k); s += `${col(a.c, 'RG')} ${n2(lineW(h))} w ${path(a.k === 'sq' ? wave(b, e, h) : [b, e])} S `; } d.AP = { N: look(s, R, see(o, a.k === 'hl' ? 'Multiply' : null)) };
    } else if (a.t === 'ink') {
      d.Subtype = 'Ink'; d.InkList = strokes(a); d.BS = { W: a.w, S: 'S' }; d.CA = a.a; let s = `/G gs 1 J 1 j ${col(a.c, 'RG')} ${n2(a.w)} w `; for (const p of strokes(a)) { const q = []; for (let k = 0; k < p.length; k += 2) q.push([p[k] + (k ? .01 : 0), p[k + 1]]); s += path(q) + ' S '; } d.AP = { N: look(s, R, see(a.a, a.a < 1 ? 'Multiply' : null)) };
    } else if (a.t === 'note') {
      d.Subtype = 'Text'; d.Name = 'Comment'; d.F = 28; d.Open = false; const Y = y => 20 - y; d.AP = { N: look(`${col(a.c, 'rg')} .4 .4 .4 RG 1 w ${path([[2, Y(2)], [18, Y(2)], [18, Y(14)], [10, Y(14)], [6, Y(18.5)], [6, Y(14)], [2, Y(14)]])} h B ${[5.5, 8, 10.5].map(k => path([[5, Y(k)], [k > 10 ? 11 : 15, Y(k)]]) + ' S').join(' ')}`, [0, 0, 20, 20]) };
    } else {
      d.Subtype = 'Stamp'; d.Name = 'PinaPDF'; d.PinaPDF = T(JSON.stringify({ t: 'stamp', label: a.label, sub: a.sub || '', c: a.c, x: a.x, y: a.y, w: a.w, h: a.h, ang: a.ang })); const z = stampText(a), b = z.line / 2, f = fonts.HelveticaBold ??= await out.embedFont(L.StandardFonts.HelveticaBold), g = fonts.Helvetica ??= await out.embedFont(L.StandardFonts.Helvetica), rd = a.ang * Math.PI / 180, r = Math.min(a.w, a.h) * .14, k = r * .45, w = a.w - b, h = a.h - b, safe = (x, font) => { const set = new Set(font.getCharacterSet()); return [...x].map(ch => set.has(ch.codePointAt(0)) ? ch : '?').join(''); };
      const ring = [`${n2(b + r)} ${n2(b)} m ${n2(w - r)} ${n2(b)} l`, `${n2(w - k)} ${n2(b)} ${n2(w)} ${n2(b + k)} ${n2(w)} ${n2(b + r)} c`, `${n2(w)} ${n2(h - r)} l`, `${n2(w)} ${n2(h - k)} ${n2(w - k)} ${n2(h)} ${n2(w - r)} ${n2(h)} c`, `${n2(b + r)} ${n2(h)} l`, `${n2(b + k)} ${n2(h)} ${n2(b)} ${n2(h - k)} ${n2(b)} ${n2(h - r)} c`, `${n2(b)} ${n2(b + r)} l`, `${n2(b)} ${n2(b + k)} ${n2(b + k)} ${n2(b)} ${n2(b + r)} ${n2(b)} c h`].join(' ');
      let s = `q /G gs ${col(a.c, 'rg')} ${ring} f Q ${col(a.c, 'RG')} ${n2(z.line)} w ${ring} S ${col(a.c, 'rg')} `; for (const l of z.rows) { const F = l.bold ? f : g, t = safe(l.s, F); s += `BT /${l.bold ? 'B' : 'H'} ${n2(l.size)} Tf ${n2((a.w - F.widthOfTextAtSize(t, l.size)) / 2)} ${n2(l.y)} Td ${F.encodeText(t)} Tj ET `; }
      d.AP = { N: look(s, [0, 0, a.w, a.h], { ...see(.1), Font: { B: f.ref, H: g.ref } }, [Math.cos(rd), Math.sin(rd), -Math.sin(rd), Math.cos(rd), 0, 0]) };
    }
    const ref = add(d); for (const x of a.re || []) { const t = stamp14(x.when); add({ Type: 'Annot', Subtype: 'Text', Rect: [R[0], R[3] - NOTE, R[0] + NOTE, R[3]], P: page.ref, F: 30, IRT: ref, RT: 'R', Name: 'Comment', C: C(a.c), T: T(x.who || ''), Contents: T(x.text || ''), M: L.PDFString.of(t), CreationDate: L.PDFString.of(t) }); }
  }
}
