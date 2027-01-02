// Mencari dan mengubah isi asli PDF: baris teks dan gambar. Cara kerjanya sama dengan renderer/js/edit.js di Windows.
import { proxy, sigBox, textWidth, FONTS, LINE, BASE, charset, loadPdf, image } from './engine/core.js';
import { imagesOf, preview, viewWithout } from './engine/images.js';
import { uid } from './engine/ui.js';
const rad = d => d * Math.PI / 180;
export const local = (a, x, y) => { const r = rad(a.ang), dx = x - a.x, dy = y - a.y; return [dx * Math.cos(r) + dy * Math.sin(r), dy * Math.cos(r) - dx * Math.sin(r)]; };
export const sized = a => ({ ...a, w: Math.max(4, ...a.text.split('\n').map(l => textWidth(l, a))), h: a.text.split('\n').length * LINE * a.size });
export const keepTop = (a, n) => { const o = sigBox(a)[3], q = sigBox(n)[3]; return { ...n, x: n.x + o[0] - q[0], y: n.y + o[1] - q[1] }; }; // pojok kiri atas tetap

const runs = new WeakMap();
export async function runsOf(P) { // potongan teks yang segaris dan berdekatan disatukan
  const key = P.ocr || proxy(P); if (runs.has(key)) return runs.get(key); const t = P.ocr ? { items: P.ocr } : await key.getTextContent(), out = [];
  for (const i of t.items) {
    if (!(i.str ?? i.s)?.trim()) continue; const m = i.transform, it = P.ocr ? { s: i.s, x: i.x, y: i.y, w: i.w, size: i.h * .95, ang: i.ang, word: i } : { s: i.str, x: m[4], y: m[5], w: i.width, size: Math.hypot(m[2], m[3]), ang: Math.round(Math.atan2(m[1], m[0]) * 1800 / Math.PI) / 10, f: i.fontName, fam: t.styles[i.fontName]?.fontFamily || '' }, r = out.at(-1);
    if (r && r.ang === it.ang && it.size / r.size < 1.25 && r.size / it.size < 1.25) { const [u, v] = local(r, it.x, it.y), gap = u - r.w; if (Math.abs(v) < r.size * .3 && gap > -r.size * .5 && gap < r.size * 1.2) { r.s += (gap > r.size * .12 && !/\s$/.test(r.s) && !/^\s/.test(it.s) ? ' ' : '') + it.s; r.w = Math.max(r.w, u + it.w); if (it.word) r.words.push(it.word); continue; } } out.push({ ...it, words: it.word ? [it.word] : [] });
  }
  for (const r of out) { r.s = r.s.normalize('NFKC').trimEnd(); r.key = [r.x, r.y].map(n => n.toFixed(1)).join(); const c = rad(r.ang); r.cover = { x: r.x + r.size * .25 * Math.sin(c), y: r.y - r.size * .25 * Math.cos(c), w: r.w + .5, h: r.size * 1.22, ang: r.ang }; }
  runs.set(key, out); return out;
}
export const fresh = (P, list) => list.filter(r => !P.ann.some(a => a.key === r.key)); // baris yang belum pernah diubah
export const inBox = (a, x, y, r = 3) => { const [u, v] = local(a, x, y); return u >= -r && u <= a.w + r && v >= -r && v <= a.h + r; };
const pics = new WeakMap(); export function picsOf(P) { const k = proxy(P); if (!pics.has(k)) pics.set(k, imagesOf(P).catch(() => [])); return pics.get(k); }

const hex = s => '#' + s.split(',').map(n => (+n).toString(16).padStart(2, '0')).join('');
function colors(c, v, b) { // warna latar dan huruf diambil dari gambar halaman
  const q = sigBox(b).map(p => v.convertToViewportPoint(...p)), xs = q.map(p => p[0]), ys = q.map(p => p[1]), x0 = Math.max(0, Math.floor(Math.min(...xs)) - 2), y0 = Math.max(0, Math.floor(Math.min(...ys)) - 1), w = Math.min(c.width - x0, Math.ceil(Math.max(...xs) - Math.min(...xs)) + 4), h = Math.min(c.height - y0, Math.ceil(Math.max(...ys) - Math.min(...ys)) + 2); if (w < 1 || h < 1) return ['#ffffff', '#000000'];
  const p = c.getContext('2d').getImageData(x0, y0, w, h).data, ring = new Map(), ink = new Map(), at = i => `${p[i]},${p[i + 1]},${p[i + 2]}`, add = (m, s) => m.set(s, (m.get(s) || 0) + 1), top = m => [...m].sort((a, b) => b[1] - a[1])[0]?.[0];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!x || !y || x === w - 1 || y === h - 1) add(ring, at((y * w + x) * 4)); const bg = top(ring), B = bg.split(',').map(Number), far = i => Math.abs(p[i] - B[0]) + Math.abs(p[i + 1] - B[1]) + Math.abs(p[i + 2] - B[2]); let max = 0;
  for (let i = 0; i < p.length; i += 4) max = Math.max(max, far(i)); for (let i = 0; i < p.length; i += 4) if (far(i) > max * .8) add(ink, at(i)); return [hex(bg), max > 40 ? hex(top(ink)) : '#000000'];
}
export function fontOf(P, r) { let n = ''; try { const o = proxy(P).commonObjs.get(r.f); n = `${o.name || ''} ${o.bold || o.black ? 'bold' : ''} ${o.italic ? 'italic' : ''}`; } catch { /* belum dimuat */ } return { font: /cour|mono|consol/i.test(n + r.fam) ? 'mono' : /times|georgia|garamond|cambria|roman|minion|(^|[^s])serif/i.test(n + ' ' + (r.fam || '').replace('sans-serif', '')) ? 'serif' : 'sans', b: /bold|black|heavy|semibold/i.test(n), i: /italic|oblique/i.test(n) }; }
export function objectOf(P, r, canvas, v) { // baris teks asli menjadi objek yang bisa diketik dan digeser; kertas di bawahnya ditutup warna latar
  const [bg, ink] = colors(canvas, v, r.cover), a = { id: uid(), t: 'text', key: r.key, text: r.s, size: Math.round(r.size * 100) / 100, c: ink, ...fontOf(P, r), ang: r.ang, cover: { ...r.cover, c: bg }, words: r.words, sx: 1 }; a.sx = Math.min(1.6, Math.max(.6, r.w / Math.max(1, textWidth(r.s, a)))); const c = rad(r.ang), off = (LINE - BASE) * a.size; return sized({ ...a, x: r.x + off * Math.sin(c), y: r.y - off * Math.cos(c) });
}
export const newText = (x, y, ang) => sized({ id: uid(), t: 'text', text: '', font: 'sans', size: 14, c: '#14284a', b: false, i: false, ang, sx: 1, x, y });
export const plain = s => [...s.replace(/\r/g, '').replace(/\s+$/, '')].map(c => c === '\n' || charset.has(c.codePointAt(0)) ? c : '?').join('');
export async function takeOut(P, a) { // gambar dikeluarkan dari isi halaman supaya bisa digeser
  const img = await preview(a, loadPdf); await image(img); const cut = [...(P.cut || []), a.n], { n: _n, ...o } = a; return { page: { ...P, cut, view: await viewWithout(P, cut, loadPdf) }, a: { ...o, id: uid(), img } };
}
export { sigBox, FONTS };
