// Menata halaman di lembar kertas. Semua ukuran dalam titik (1/72 inci), dihitung dari kiri atas kertas.
// Masukan: items [{ w, h, ... }], o = pilihan, paper = { w, h, m: [kiri, atas, kanan, bawah] } untuk posisi tegak.
// Keluaran: [{ w, h, land, area, cells: [{ it, x, y, s, turn, clip }], frames, marks, labels }]
const sideways = ([l, t, r, b]) => { const a = Math.max(t, b), c = Math.max(l, r); return [a, c, a, c]; };
function blank(paper, land) {
  const w = land ? paper.h : paper.w, h = land ? paper.w : paper.h, m = land ? sideways(paper.m) : paper.m;
  return { w, h, land, paper, area: { x: m[0], y: m[1], w: Math.max(10, w - m[0] - m[2]), h: Math.max(10, h - m[1] - m[3]) }, cells: [], frames: [], marks: [], labels: [] };
}
const wide = it => it.w > it.h, land = (o, it) => o.dir === 'auto' ? wide(it) : o.dir === 'land';
// Menaruh satu halaman di kotak: s = skala, atau 'fit' / 'reduce'
function put(it, box, scale, o) {
  const turn = o.rotate && it.w !== it.h && wide(it) !== box.w > box.h, w = turn ? it.h : it.w, h = turn ? it.w : it.h, k = Math.min(box.w / w, box.h / h), s = scale === 'fit' ? k : scale === 'reduce' ? Math.min(1, k) : scale;
  return { it, s, turn, w: w * s, h: h * s, x: o.center ? box.x + (box.w - w * s) / 2 : box.x, y: o.center ? box.y + (box.h - h * s) / 2 : box.y };
}
const corners = (c, n = 12, gap = 4) => { const q = []; for (const [x, dx] of [[c.x, -1], [c.x + c.w, 1]]) for (const [y, dy] of [[c.y, -1], [c.y + c.h, 1]]) q.push([x + dx * gap, y, x + dx * (gap + n), y], [x, y + dy * gap, x, y + dy * (gap + n)]); return q; };

function scaled(items, o, paper, fitPaper) {
  return items.map(it => {
    const p = o.source && fitPaper ? fitPaper(it) || paper : paper, s = blank(p, o.source && p !== paper ? wide(it) : land(o, it)), full = { x: 0, y: 0, w: s.w, h: s.h };
    const c = put(it, o.scale === 'fit' || o.scale === 'reduce' ? s.area : o.center ? full : s.area, o.scale === 'none' ? 1 : o.scale === 'custom' ? o.percent / 100 : o.scale, o); s.cells.push(c); if (o.bleed) s.marks.push(...corners(c)); return s;
  });
}
function tiled(items, o, paper) { // halaman besar dibagi ke beberapa lembar
  const out = [], z = o.zoom / 100, ov = o.overlap * 72; for (const it of items) {
    const W = it.w * z, H = it.h * z, grid = l => { const a = blank(paper, l).area, sx = Math.max(20, a.w - ov), sy = Math.max(20, a.h - ov); return { l, a, sx, sy, c: Math.max(1, Math.ceil((W - ov) / sx - .001)), r: Math.max(1, Math.ceil((H - ov) / sy - .001)) }; };
    let g = grid(land(o, it)); const sheetW = g.l ? paper.h : paper.w, sheetH = g.l ? paper.w : paper.h; if (W <= sheetW + 1 && H <= sheetH + 1) { out.push(...scaled([it], { ...o, scale: 'custom', percent: o.zoom, source: false }, paper)); continue; } // tidak lebih besar dari kertas
    if (o.dir === 'auto') { const b = grid(!g.l); if (b.c * b.r < g.c * g.r) g = b; }
    for (let r = 0; r < g.r; r++) for (let c = 0; c < g.c; c++) {
      const s = blank(paper, g.l), a = s.area, one = g.c * g.r === 1, x0 = one && o.center ? a.x + (a.w - W) / 2 : a.x - c * g.sx, y0 = one && o.center ? a.y + (a.h - H) / 2 : a.y - r * g.sy; s.cells.push({ it, s: z, turn: false, x: x0, y: y0, w: W, h: H, clip: a });
      if (o.cut && !one) for (const [x, on] of [[a.x + ov / 2, c > 0], [a.x + a.w - ov / 2, c < g.c - 1]]) if (on) s.marks.push([x, a.y, x, a.y + 14], [x, a.y + a.h - 14, x, a.y + a.h]);
      if (o.cut && !one) for (const [y, on] of [[a.y + ov / 2, r > 0], [a.y + a.h - ov / 2, r < g.r - 1]]) if (on) s.marks.push([a.x, y, a.x + 14, y], [a.x + a.w - 14, y, a.x + a.w, y]);
      if (o.label && !one) s.labels.push({ x: a.x + 18, y: a.y + 10, text: `${it.name || ''} - ${it.n} (${r + 1},${c + 1})` }); out.push(s);
    }
  } return out;
}
function several(items, o, paper) { // beberapa halaman per lembar
  const out = [], per = o.cols * o.rows, gap = o.gap * 72 / 25.4; for (let i = 0; i < items.length; i += per) {
    const set = items.slice(i, i + per), fits = l => { const a = blank(paper, l).area, cw = (a.w - gap * (o.cols - 1)) / o.cols, ch = (a.h - gap * (o.rows - 1)) / o.rows; return Math.min(cw / set[0].w, ch / set[0].h); };
    let l = o.dir === 'land'; if (o.dir === 'auto') l = out.length ? out[0].land : fits(true) > fits(false); const C = o.cols, R = o.rows;
    const s = blank(paper, l), a = s.area, cw = (a.w - gap * (C - 1)) / C, ch = (a.h - gap * (R - 1)) / R; set.forEach((it, k) => {
      const down = o.order[0] === 'v'; let c = down ? Math.floor(k / R) : k % C, r = down ? k % R : Math.floor(k / C); if (o.order[1] === 'r') c = C - 1 - c;
      const q = put(it, { x: a.x + c * (cw + gap), y: a.y + r * (ch + gap), w: cw, h: ch }, 'fit', { ...o, center: true }); s.cells.push(q); if (o.border) s.frames.push(q); if (o.bleed) s.marks.push(...corners(q, 6, 2));
    }); out.push(s);
  } return out;
}
export const leaves = n => Math.ceil(n / 4); // jumlah kertas buklet
function booklet(items, o, paper) {
  const n = leaves(items.length) * 4, get = k => items[k] || null, out = [], from = Math.max(1, o.from || 1), to = Math.min(n / 4, o.to || n / 4), gut = o.gutter * 72 / 25.4;
  for (let s = from - 1; s < to; s++) for (const side of ['front', 'back']) {
    if (o.subset !== 'both' && o.subset !== side) continue; let pair = side === 'front' ? [n - 1 - 2 * s, 2 * s] : [2 * s + 1, n - 2 - 2 * s]; if (o.bind === 'right') pair.reverse();
    const sh = blank(paper, true), a = sh.area, half = a.w / 2 - gut / 2; pair.forEach((k, i) => { const it = get(k); if (!it) return; const box = { x: i ? a.x + a.w / 2 + gut / 2 : a.x, y: a.y, w: half, h: a.h }, c = put(it, box, 'fit', { center: true, rotate: o.rotate }); c.x = i ? box.x : box.x + box.w - c.w; sh.cells.push(c); if (o.border) sh.frames.push(c); }); out.push(sh);
  } return out;
}
export function plan(items, o, paper, fitPaper) { return ({ scale: scaled, tile: tiled, multi: several, booklet })[o.mode](items, o, paper, fitPaper); }

// Urutan halaman: semua/ganjil/genap dari rentang, lalu dibalik bila diminta. Ganjil dan genap menurut nomor halaman aslinya.
export const order = (items, subset, reverse) => { const r = items.filter(x => subset === 'odd' ? x.n % 2 : subset === 'even' ? !(x.n % 2) : true); return reverse ? r.reverse() : r; };
