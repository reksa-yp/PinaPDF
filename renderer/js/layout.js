// Membaca susunan halaman PDF: baris, tabel, dan gambar, sebagai bahan untuk Word dan Excel. Satuan: 1/72 inci, dari kiri atas halaman.
import { proxy, rotation, viewport, renderPage, loadPdf } from './core.js';
import { runsOf, fontOf } from './edit.js';
import { imagesOf, preview } from './images.js';
const OFFICE = /^(Calibri Light|Calibri|Cambria|Candara|Carlito|Corbel|Consolas|Constantia|Segoe ?UI|Tahoma|Verdana|Georgia|Trebuchet ?MS|Century ?Gothic|Garamond|Book ?Antiqua|Palatino ?Linotype|Franklin ?Gothic|Comic ?Sans|Impact|Aptos|Arial ?Narrow)/i;
function faceOf(P, r) { try { const m = proxy(P).commonObjs.get(r.f).name.replace(/^[A-Z]{6}\+/, '').replace(/[-_]/g, ' ').match(OFFICE); if (!m) return null; const n = m[1].toLowerCase().replace(/ /g, ''); return { calibrilight: 'Calibri Light', carlito: 'Calibri', segoeui: 'Segoe UI', trebuchetms: 'Trebuchet MS', centurygothic: 'Century Gothic', bookantiqua: 'Book Antiqua', palatinolinotype: 'Palatino Linotype', franklingothic: 'Franklin Gothic Medium', comicsans: 'Comic Sans MS', arialnarrow: 'Arial Narrow' }[n] || m[1][0].toUpperCase() + m[1].slice(1).toLowerCase(); } catch { return null; } }
const hex = p => '#' + p.map(n => n.toString(16).padStart(2, '0')).join(''), mode = m => [...m].sort((a, b) => b[1] - a[1])[0]?.[0];
// Warna latar dan warna huruf diambil dari gambar halaman
export function paint(g, k, r) {
  const x0 = Math.max(0, Math.floor((r.x - 1) * k)), y0 = Math.max(0, Math.floor(r.top * k)), w = Math.min(g.canvas.width - x0, Math.ceil((r.w + 2) * k)), h = Math.min(g.canvas.height - y0, Math.ceil(r.h * k)); if (w < 2 || h < 2) return ['#ffffff', '#000000'];
  const p = g.getImageData(x0, y0, w, h).data, ring = new Map(), ink = new Map(), at = i => `${p[i]},${p[i + 1]},${p[i + 2]}`, add = (m, s) => m.set(s, (m.get(s) || 0) + 1); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!x || !y || x === w - 1 || y === h - 1) add(ring, at((y * w + x) * 4));
  const bg = mode(ring).split(',').map(Number), far = i => Math.abs(p[i] - bg[0]) + Math.abs(p[i + 1] - bg[1]) + Math.abs(p[i + 2] - bg[2]); let max = 0; for (let i = 0; i < p.length; i += 4) max = Math.max(max, far(i)); if (max < 60) return [hex(bg), '#000000']; for (let i = 0; i < p.length; i += 4) if (far(i) > max * .85) add(ink, at(i)); return [hex(bg), hex(mode(ink).split(',').map(Number))];
}
// Ada garis mendatar sepanjang tabel di antara dua baris?
function ruled(g, k, x0, x1, y0, y1) { const a = Math.max(0, Math.round(x0 * k)), w = Math.min(g.canvas.width - a, Math.round((x1 - x0) * k)), t = Math.max(0, Math.round(y0 * k)), h = Math.min(g.canvas.height - t, Math.round((y1 - y0) * k)); if (w < 8 || h < 2) return false; const p = g.getImageData(a, t, w, h).data, row = y => { let s = 0; for (let x = 0; x < w; x += 4) { const i = (y * w + x) * 4; s += p[i] + p[i + 1] + p[i + 2]; } return s / Math.ceil(w / 4) / 3; }; let lo = 255, hi = 0; for (let y = 0; y < h; y++) { const v = row(y); lo = Math.min(lo, v); hi = Math.max(hi, v); } return hi - lo > 14; }
// Kolom = rentang mendatar yang tidak pernah ditembus teks di baris-baris itu
function columns(rows) { const s = rows.flatMap(r => r.cells.map(c => [c.x, c.x + c.w])).sort((a, b) => a[0] - b[0]), out = []; for (const [a, b] of s) { const l = out.at(-1); if (l && a < l[1] + 2) l[1] = Math.max(l[1], b); else out.push([a, b]); } return out; }
const near = (cols, c) => { const m = c.x + c.w / 2; let best = 0, d = 1e9; cols.forEach(([a, b], i) => { const e = m < a ? a - m : m > b ? m - b : 0; if (e < d) { d = e; best = i; } }); return best; };
function table(rows, g, k) {
  const cols = columns(rows.filter(r => r.cells.length > 1)), x0 = cols[0][0], x1 = cols.at(-1)[1], grid = rows.map(r => { const line = cols.map(() => []); for (const c of r.cells) line[near(cols, c)].push(c); return line; }); let lines = 0; for (let i = 0; i + 1 < rows.length; i++) if (ruled(g, k, x0, x1, rows[i].base + rows[i].size * .28, rows[i + 1].top)) lines++;
  const align = cols.map(([a, b], i) => { const cs = grid.flatMap(r => r[i]), dev = f => cs.reduce((s, c) => s + Math.abs(f(c)), 0) / (cs.length || 1), L = dev(c => c.x - a), R = dev(c => c.x + c.w - b), C = dev(c => c.x + c.w / 2 - (a + b) / 2); return L <= R + 1 && L <= C + 1 ? 'left' : R <= C ? 'right' : 'center'; });
  return { t: 'table', top: rows[0].top, bottom: rows.at(-1).bottom, x: x0, base: rows.map(r => r.base), cols, grid, align, border: lines >= Math.max(1, (rows.length - 1) * .5) };
}
export async function read(P, rich, slides) { // slides: bahan mentah untuk to-slides.js
  const v = viewport(P, 1), k = Math.min(2, 3000 / Math.max(v.width, v.height)), c = await renderPage(P, k), g = c.getContext('2d', { willReadFrequently: true }), rot = rotation(P), cells = []; await proxy(P).getOperatorList();
  for (const r of await runsOf(P)) { if (!r.s.trim() || ![r.x, r.y, r.w, r.size].every(Number.isFinite) || r.size < .5) continue; const turn = ((r.ang - rot) % 360 + 360) % 360, flat = turn < 3 || turn > 357, [x, y] = v.convertToViewportPoint(r.x, r.y); if (!flat) { if (rich) cells.push({ s: r.s, x, base: y, w: r.w, size: r.size, turned: true, turn, top: y - r.size, h: r.size, ...(slides ? { ...fontOf(P, r), face: faceOf(P, r) } : {}) }); continue; } const o = { s: r.s.trim(), x, base: y, w: r.w, size: r.size, top: y - r.size * .8, h: r.size * 1.05, ...fontOf(P, r), ...(slides ? { face: faceOf(P, r) } : {}) }; [o.bg, o.c] = paint(g, k, o); cells.push(o); }
  const raw = slides && [...cells]; const rows = []; for (const q of cells.filter(x => !x.turned).sort((a, b) => a.base - b.base || a.x - b.x)) { const r = rows.at(-1); if (r && Math.abs(q.base - r.base) < Math.min(q.size, r.size) * .45) { r.cells.push(q); r.size = Math.max(r.size, q.size); r.top = Math.min(r.top, q.top); } else rows.push({ base: q.base, size: q.size, top: q.top, cells: [q] }); }
  for (const r of rows) { r.cells.sort((a, b) => a.x - b.x); r.bottom = r.base + r.size * .28; }
  const out = []; for (let i = 0; i < rows.length;) {
    if (rows[i].cells.length < 2) { out.push({ t: 'line', ...rows[i], cell: rows[i].cells[0] }); i++; continue; }
    let j = i, end = i; while (j < rows.length && (j === i || rows[j].top - rows[j - 1].bottom < rows[j].size * 2.6)) { if (rows[j].cells.length > 1) end = j; else if (j - end > 2) break; j++; }
    let part = rows.slice(i, end + 1); i = end + 1; const many = part.filter(r => r.cells.length > 1); let cols = columns(many); if (cols.length < 2) { for (const r of part) for (const q of r.cells) out.push({ t: 'line', ...r, cell: q }); continue; }
    const long = many.flatMap(r => r.cells).reduce((n, q) => n + q.s.length, 0) / many.flatMap(r => r.cells).length; // koran: dua atau tiga kolom teks panjang, dibaca per kolom
    if (cols.length < 4 && long > 32 && many.length > 5) { cols.forEach((_, n) => { for (const r of part) for (const q of r.cells) if (near(cols, q) === n) out.push({ t: 'line', ...r, top: q.top, base: q.base, size: q.size, cell: q, col: cols[n] }); }); continue; }
    out.push(table(part, g, k));
  }
  for (const q of cells.filter(x => x.turned)) out.push({ t: 'line', top: q.top, bottom: q.base, base: q.base, size: q.size, cell: { ...q, c: '#000000', bg: '#ffffff', font: 'sans' } });
  if (slides) return { w: v.width, h: v.height, hasText: cells.length > 0, cells: raw, tables: out.filter(x => x.t === 'table'), canvas: c, k };
  const page = { w: v.width, h: v.height, items: out, hasText: cells.length > 0 };
  if (rich) { if (!page.hasText) page.scan = c.toDataURL('image/jpeg', .85); else for (const a of await imagesOf(P).catch(() => [])) { try { const cs = Math.cos(a.ang * Math.PI / 180), sn = Math.sin(a.ang * Math.PI / 180), q = [[0, 0], [a.w, 0], [a.w, a.h], [0, a.h]].map(([X, Y]) => v.convertToViewportPoint(a.x + X * cs - Y * sn, a.y + X * sn + Y * cs)), xs = q.map(p => p[0]), ys = q.map(p => p[1]); out.push({ t: 'img', url: await preview(a, loadPdf), x: Math.min(...xs), top: Math.min(...ys), bottom: Math.max(...ys), cx: (Math.min(...xs) + Math.max(...xs)) / 2, w: a.w, h: a.h, turn: (rot - a.ang + 360) % 360 }); } catch { /* gambar tidak terbaca */ } } }
  if (rich && !out.some(x => x.col)) out.sort((a, b) => a.top - b.top); c.width = 0; return page;
}
