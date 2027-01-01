// Edit: ubah teks yang ada, tambah teks, gambar, kotak, garis, dan penutup.
// Di layar teks lama ditutup warna latar; saat disimpan hurufnya dihapus dari isi PDF (lihat erase.js).
import { tr, $, el, icon, btn, iconBtn, toast, select, pref, uid } from './ui.js';
import { S, on, setPage, paint, viewOf } from './reader.js';
import { proxy, rotation, sigBox, image, textWidth, FONTS, LINE, BASE, charset } from './core.js';
import { setTool, strip, extra, touches, dragOn } from './tools.js';
const box = $('pages'), COLORS = ['#1a1a19', '#d7261e', '#1557d6', '#0a8a3a', '#ffffff'], CN = [tr`Hitam`, tr`Merah`, tr`Biru`, tr`Hijau`, tr`Putih`];
const style = { font: 'sans', size: 12, c: '#1a1a19', b: false, i: false, ...pref.get('edit', {}) }; let mode = 'pick', sel = null, ed = null; // sel: id objek terpilih, ed: teks yang sedang diketik
const MODES = [['pick', 'text', tr`Pilih atau ubah`], ['text', 'addt', tr`Tambah teks`], ['img', 'img', tr`Gambar`], ['cover', 'cover', tr`Penutup`], ['rect', 'rect', tr`Kotak`], ['line', 'line', tr`Garis`]];
const isBox = a => a.t !== 'ink', rad = d => d * Math.PI / 180;
const local = (a, x, y) => { const r = rad(a.ang), dx = x - a.x, dy = y - a.y; return [dx * Math.cos(r) + dy * Math.sin(r), dy * Math.cos(r) - dx * Math.sin(r)]; };
const sized = a => ({ ...a, w: Math.max(4, ...a.text.split('\n').map(l => textWidth(l, a))), h: a.text.split('\n').length * LINE * a.size });
const keepTop = (a, n) => { const o = sigBox(a)[3], q = sigBox(n)[3]; return { ...n, x: n.x + o[0] - q[0], y: n.y + o[1] - q[1] }; }; // ukuran berubah, pojok kiri atas tetap
const find = id => { const d = S.cur; if (!d || !id) return null; for (let i = 0; i < d.pages.length; i++) { const k = d.pages[i].ann.findIndex(a => a.id === id); if (k >= 0) return { d, i, k, P: d.pages[i], a: d.pages[i].ann[k] }; } return null; };
const change = (f, a) => setPage(f.d, f.i, { ann: f.P.ann.with(f.k, a) }), pageEl = i => box.children[i];
function hit(P, x, y) { return P.ann.findLastIndex(a => { if (!isBox(a)) return touches(a, x, y, 3); if (a.t === 'text' && !a.text) return false; const [u, v] = local(a, x, y); return u >= -2 && u <= a.w + 2 && v >= -2 && v <= a.h + 2; }); }
function pick(id) { if (sel === id) return; const old = find(sel); sel = id; const now = find(id); for (const f of [old, now]) if (f) paint(pageEl(f.i)); if (now?.a.t === 'text') for (const k of ['font', 'size', 'c', 'b', 'i']) style[k] = now.a[k]; strip(); }

// ---------- Teks yang sudah ada di halaman ----------
const runs = new WeakMap();
async function runsOf(P) {
  const key = P.ocr || proxy(P); if (runs.has(key)) return runs.get(key); let items;
  if (P.ocr) items = P.ocr.map(w => ({ s: w.s, x: w.x, y: w.y, w: w.w, size: w.h * .95, ang: w.ang, word: w }));
  else { const t = await proxy(P).getTextContent(); items = t.items.filter(i => i.str?.trim()).map(i => { const m = i.transform; return { s: i.str, x: m[4], y: m[5], w: i.width, size: Math.hypot(m[2], m[3]), ang: Math.round(Math.atan2(m[1], m[0]) * 1800 / Math.PI) / 10, f: i.fontName, fam: t.styles[i.fontName]?.fontFamily || '' }; }); }
  const out = [];
  for (const it of items) { // potongan yang segaris dan berdekatan disatukan
    const r = out.at(-1); if (r && r.ang === it.ang && it.size / r.size < 1.25 && r.size / it.size < 1.25) { const [u, v] = local(r, it.x, it.y), gap = u - r.w; if (Math.abs(v) < r.size * .3 && gap > -r.size * .5 && gap < r.size * 1.2) { r.s += (gap > r.size * .12 && !/\s$/.test(r.s) && !/^\s/.test(it.s) ? ' ' : '') + it.s; r.w = Math.max(r.w, u + it.w); if (it.word) r.words.push(it.word); continue; } }
    out.push({ ...it, words: it.word ? [it.word] : [] });
  }
  for (const r of out) { r.s = r.s.normalize('NFKC').trimEnd(); r.key = [r.x, r.y].map(n => n.toFixed(1)).join(); r.h = r.size * 1.22; const c = rad(r.ang); r.cover = { x: r.x + r.size * .25 * Math.sin(c), y: r.y - r.size * .25 * Math.cos(c), w: r.w + .5, h: r.h, ang: r.ang }; }
  runs.set(key, out); return out;
}
async function runAt(P, x, y) { return (await runsOf(P)).findLast(r => { if (P.ann.some(a => a.key === r.key)) return false; const [u, v] = local(r.cover, x, y); return u >= -1 && u <= r.cover.w + 1 && v >= 0 && v <= r.cover.h; }); }
const hex = (r, g, b) => '#' + [r, g, b].map(n => n.toString(16).padStart(2, '0')).join('');
function colors(pg, b) { // warna latar dan huruf diambil dari gambar halaman
  const c = pg.querySelector('canvas'), v = viewOf(pg), q = sigBox(b).map(p => v.convertToViewportPoint(...p)), xs = q.map(p => p[0]), ys = q.map(p => p[1]), k = pg.dpr, x0 = Math.max(0, Math.floor(Math.min(...xs) * k) - 2), y0 = Math.max(0, Math.floor(Math.min(...ys) * k) - 1), w = Math.min(c.width - x0, Math.ceil((Math.max(...xs) - Math.min(...xs)) * k) + 4), h = Math.min(c.height - y0, Math.ceil((Math.max(...ys) - Math.min(...ys)) * k) + 2);
  if (w < 1 || h < 1) return ['#ffffff', '#000000']; const p = c.getContext('2d').getImageData(x0, y0, w, h).data, top = m => [...m].sort((a, b) => b[1] - a[1])[0]?.[0], ring = new Map(), ink = new Map(), at = i => [p[i], p[i + 1], p[i + 2]], add = (m, s) => m.set(s, (m.get(s) || 0) + 1);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!x || !y || x === w - 1 || y === h - 1) add(ring, at((y * w + x) * 4).join()); const bg = top(ring).split(',').map(Number), far = i => Math.abs(p[i] - bg[0]) + Math.abs(p[i + 1] - bg[1]) + Math.abs(p[i + 2] - bg[2]); let max = 0;
  for (let i = 0; i < p.length; i += 4) max = Math.max(max, far(i)); for (let i = 0; i < p.length; i += 4) if (far(i) > max * .8) add(ink, at(i).join()); return [hex(...bg), max > 40 ? hex(...top(ink).split(',').map(Number)) : '#000000'];
}
function fontOf(P, r) {
  let n = ''; try { if (r.f) { const o = proxy(P).commonObjs.get(r.f); n = `${o.name || ''} ${o.bold || o.black ? 'bold' : ''} ${o.italic ? 'italic' : ''}`; } } catch { /* belum dimuat */ }
  return { font: /cour|mono|consol/i.test(n + r.fam) ? 'mono' : /times|georgia|garamond|cambria|roman|minion|(^|[^s])serif/i.test(n + ' ' + r.fam.replace('sans-serif', '')) ? 'serif' : 'sans', b: /bold|black|heavy|semibold/i.test(n), i: /italic|oblique/i.test(n) };
}

// ---------- Mengetik di halaman ----------
function openEditor(pg, a, { isNew } = {}) {
  flush(); const d = S.cur, i = +pg.dataset.i, t = el('textarea', 'ted'); t.value = a.text; t.spellcheck = false; t.wrap = 'off'; t.setAttribute('aria-label', tr`Isi teks`); ed = { d, pid: d.pages[i].id, pg, a, t, isNew }; sel = a.id; for (const k of ['font', 'size', 'c', 'b', 'i']) style[k] = a[k];
  t.oninput = fit; pg.querySelector('.sel1')?.remove(); hov?.remove(); pg.append(t); paint(pg, d.pages[i].ann.filter(x => x.id !== a.id).concat(a.cover ? [{ ...a, text: '' }] : [])); fit(); t.focus({ preventScroll: true }); if (!isNew) t.select(); strip();
}
function fit() { // letak dan ukuran kotak ketik mengikuti teksnya
  const { a, t, pg } = ed, v = viewOf(pg), n = keepTop(a, sized({ ...a, text: t.value })); ed.a = { ...n, text: a.text }; const [x, y] = v.convertToViewportPoint(...sigBox(n)[3]), k = v.scale;
  t.style.cssText = `left:${x}px;top:${y}px;width:${n.w / (n.sx || 1) * k + a.size * k * .6}px;height:${n.h * k}px;font:${a.i ? 'italic ' : ''}${a.b ? 'bold ' : ''}${a.size * k}px/${LINE} ${FONTS[a.font].css};color:${a.c};background:${a.cover?.c || (a.c === '#ffffff' ? '#8888' : 'transparent')};transform:rotate(${v.rotation - a.ang}deg) scaleX(${a.sx || 1})`;
}
export function flush() {
  if (!ed) return; const { d, pid, a, t, pg, isNew, was } = { ...ed, was: ed.a.text }; ed = null; let text = t.value.replace(/\r/g, '').replace(/\s+$/, ''); t.remove();
  const i = d.pages.findIndex(P => P.id === pid), P = d.pages[i], bad = [...new Set([...text].filter(c => c !== '\n' && !charset.has(c.codePointAt(0))))]; if (bad.length) { text = [...text].map(c => bad.includes(c) ? '?' : c).join(''); toast(tr`Huruf ${bad.slice(0, 5).join(' ')} belum didukung, jadi diganti "?".`); }
  if (!P) return; const k = P.ann.findIndex(x => x.id === a.id), old = P.ann[k]; const n = keepTop(a, sized({ ...a, text })); delete n.words; delete n.touched;
  if (isNew ? !text : text === was && !a.touched) { sel = old ? a.id : null; if (d === S.cur && pg.isConnected) paint(pg); return strip(); } // tidak ada perubahan
  if (!text && !a.cover) { sel = null; return setPage(d, i, { ann: P.ann.toSpliced(k, 1) }); }
  sel = text ? a.id : null; const patch = { ann: k < 0 ? [...P.ann, n] : P.ann.with(k, n) }; if (a.words?.length) patch.ocr = P.ocr.filter(w => !a.words.includes(w)); setPage(d, i, patch); strip();
}
on.flush.push(flush);
function restyle(k, v) {
  style[k] = v; pref.set('edit', { font: style.font, size: style.size, c: style.c, b: style.b, i: style.i }); if (ed) { ed.a = { ...ed.a, [k]: v, touched: true, ...(k === 'font' ? { sx: 1 } : {}) }; ed.a = keepTop(ed.a, sized({ ...ed.a, text: ed.t.value })); fit(); strip(); return ed.t.focus({ preventScroll: true }); }
  const f = find(sel); if (f?.a.t === 'text') { const n = { ...f.a, [k]: v, ...(k === 'font' ? { sx: 1 } : {}) }; change(f, keepTop(f.a, sized(n))); } else if (f && k === 'c') { if (f.a.t === 'ink') change(f, { ...f.a, c: v }); else if (f.a.t === 'rect') change(f, { ...f.a, [f.a.fill ? 'fill' : 'c']: v }); } strip();
}
export function remove() {
  const f = find(sel); if (!f) return false; sel = null; if (f.a.t === 'text' && f.a.cover) change(f, { ...f.a, text: '', w: 4 }); else setPage(f.d, f.i, { ann: f.P.ann.toSpliced(f.k, 1) }); strip(); return true;
}

// ---------- Baris alat ----------
function drawStrip(s) {
  for (const [m, ic, t] of MODES) { const b = btn(t, () => m === 'img' ? $('fImg').click() : (flush(), pick(null), mode = m, strip())); b.prepend(icon(ic)); b.setAttribute('aria-pressed', mode === m); s.append(b); } s.append(el('hr'));
  const f = select(Object.entries(FONTS).map(([k, v]) => [k, v.name]), style.font), z = el('input'); f.setAttribute('aria-label', tr`Jenis huruf`); f.onchange = () => restyle('font', f.value); z.type = 'number'; z.min = 4; z.max = 200; z.step = 'any'; z.value = Math.round(style.size * 10) / 10; z.className = 'num'; z.title = tr`Ukuran huruf`; z.setAttribute('aria-label', tr`Ukuran huruf`); z.onchange = () => { const n = +z.value; if (n >= 4 && n <= 200) restyle('size', n); else z.value = style.size; }; s.append(f, z);
  for (const [k, t, c] of [['b', 'B', tr`Huruf tebal`], ['i', 'I', tr`Huruf miring`]]) { const b = btn(t, () => restyle(k, !style[k]), 'bi ' + k); b.title = c; b.setAttribute('aria-label', c); b.setAttribute('aria-pressed', style[k]); s.append(b); }
  COLORS.forEach((c, n) => { const b = btn(null, () => restyle('c', c), 'sw'); b.style.setProperty('--c', c); b.title = CN[n]; b.setAttribute('aria-label', CN[n]); b.setAttribute('aria-pressed', style.c === c); s.append(b); });
  const any = el('input'); any.type = 'color'; any.value = style.c; any.title = tr`Warna lain`; any.setAttribute('aria-label', tr`Warna lain`); any.onchange = () => restyle('c', any.value); const x = iconBtn('trash', tr`Hapus yang dipilih (Delete)`, () => { flush(); remove(); }); x.disabled = !sel; s.append(any, x);
}
$('fImg').onchange = async e => {
  const f = e.target.files[0], d = S.cur; e.target.value = ''; if (!f || !d) return; let im; try { im = await createImageBitmap(f); } catch { return toast(tr`Gambar itu tidak bisa dibuka.`); } flush();
  const k = Math.min(1, 2400 / Math.max(im.width, im.height)), c = el('canvas'); c.width = Math.max(1, im.width * k); c.height = Math.max(1, im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); const url = /jpe?g$/i.test(f.type) ? c.toDataURL('image/jpeg', .92) : c.toDataURL('image/png'); await image(url);
  const i = d.page - 1, P = d.pages[i], pg = pageEl(i), v = viewOf(pg), R = pg.getBoundingClientRect(), B = box.getBoundingClientRect(), vw = v.width / v.scale, vh = v.height / v.scale, s = Math.min(vw * .5 / c.width, vh * .5 / c.height, .75), w = c.width * s, h = c.height * s, cy = Math.min(R.height - h * v.scale / 2, Math.max(h * v.scale / 2, (Math.max(R.top, B.top) + Math.min(R.bottom, B.bottom)) / 2 - R.top)), [x, y] = v.convertToPdfPoint(v.width / 2 - w * v.scale / 2, cy + h * v.scale / 2), a = { id: uid(), t: 'img', img: url, x, y, w, h, ang: rotation(P) };
  mode = 'pick'; sel = a.id; setPage(d, i, { ann: [...P.ann, a] }); strip();
};

// ---------- Mouse ----------
async function down(e, pg, i, v, at) {
  const d = S.cur, P = d.pages[i], [sx, sy] = at(e), [px, py] = v.convertToPdfPoint(sx, sy), put = ann => { if (d === S.cur && d.pages[i] === P) setPage(d, i, { ann }); }, hd = e.target.closest('.hd');
  if (hd) { const k = P.ann.findIndex(a => a.id === sel), o = P.ann[k]; if (!o) return; let a = o; const tl = sigBox(o)[3], r = rad(o.ang);
    return dragOn(e, pg, ev => { const [X, Y] = v.convertToPdfPoint(...at(ev)), dx = X - tl[0], dy = Y - tl[1]; let w = Math.max(6, dx * Math.cos(r) + dy * Math.sin(r)), h = Math.max(6, dx * Math.sin(r) - dy * Math.cos(r)); if (o.t === 'text') a = keepTop(o, sized({ ...o, size: Math.round(Math.min(200, Math.max(4, o.size * w / o.w)) * 10) / 10 })); else { if (o.t !== 'rect' && !ev.shiftKey) h = w * o.h / o.w; a = keepTop(o, { ...o, w, h }); } paint(pg, P.ann.with(k, a)); placeSel(pg, a, v); }, () => { if (a !== o) { if (a.t === 'text') style.size = a.size; put(P.ann.with(k, a)); strip(); } }); }
  if (mode === 'pick' || (mode === 'text' && hit(P, px, py) >= 0)) {
    const k = hit(P, px, py); if (k < 0) { pick(null); const r = await runAt(P, px, py); if (!r) { if (!(await runsOf(P)).length) toast(tr`Halaman ini tidak punya teks. Kalau hasil scan, jalankan OCR dulu.`); return; } if (d.pages[i] !== P || !pg.isConnected) return;
      const [bg, ink] = colors(pg, r.cover), f = fontOf(P, r), a = { id: uid(), t: 'text', key: r.key, text: r.s, size: Math.round(r.size * 100) / 100, c: ink, ...f, ang: r.ang, cover: { ...r.cover, c: bg }, words: r.words, sx: 1 }; a.sx = Math.min(1.6, Math.max(.6, r.w / Math.max(1, textWidth(r.s, a)))); const c = rad(r.ang), off = (LINE - BASE) * a.size; return openEditor(pg, sized({ ...a, x: r.x + off * Math.sin(c), y: r.y - off * Math.cos(c) })); }
    const o = P.ann[k], again = sel === o.id; let a = o; pick(o.id);
    return dragOn(e, pg, ev => { const [x, y] = at(ev); if (a === o && Math.hypot(x - sx, y - sy) < 4) return; const [X, Y] = v.convertToPdfPoint(x, y), dx = X - px, dy = Y - py; a = o.t === 'ink' ? { ...o, pts: o.pts.map((n, j) => n + (j % 2 ? dy : dx)) } : { ...o, x: o.x + dx, y: o.y + dy }; paint(pg, P.ann.with(k, a)); placeSel(pg, a, v); }, () => { if (a !== o) put(P.ann.with(k, a)); else if (again && o.t === 'text') openEditor(pg, o); });
  }
  if (mode === 'text') { mode = 'pick'; const ang = rotation(P), r = rad(ang), a = sized({ id: uid(), t: 'text', text: '', font: style.font, size: style.size, c: style.c, b: style.b, i: style.i, ang, sx: 1, x: 0, y: 0 }), lift = a.h / 2; return openEditor(pg, { ...a, x: px + lift * Math.sin(r), y: py - lift * Math.cos(r) }, { isNew: true }); }
  const ang = rotation(P); let a = null, m = mode;
  dragOn(e, pg, ev => {
    const [x, y] = at(ev); if (Math.hypot(x - sx, y - sy) < 4) return;
    if (m === 'line') { let X = x, Y = y; if (ev.shiftKey) Math.abs(x - sx) > Math.abs(y - sy) ? Y = sy : X = sx; a = { id: a?.id || uid(), t: 'ink', c: style.c, w: 1.5, a: 1, pts: [px, py, ...v.convertToPdfPoint(X, Y)] }; }
    else { const [X, Y] = v.convertToPdfPoint(Math.min(x, sx), Math.max(y, sy)); a = { id: a?.id || uid(), t: 'rect', x: X, y: Y, w: Math.abs(x - sx) / v.scale, h: Math.abs(y - sy) / v.scale, ang, ...(m === 'cover' ? { fill: a?.fill || colors(pg, { x: px, y: py, w: 2, h: 2, ang })[0] } : { c: style.c, sw: 1.5 }) }; } paint(pg, [...P.ann, a]);
  }, () => { mode = 'pick'; if (a) { sel = a.id; put([...P.ann, a]); } strip(); });
}
function placeSel(pg, a, v) { const s = pg.querySelector('.sel1'); if (s) s.style.cssText = frame(a, v); }
function frame(a, v) {
  if (a.t === 'ink') { const p = []; for (let k = 0; k < a.pts.length; k += 2) p.push(v.convertToViewportPoint(a.pts[k], a.pts[k + 1])); const x = Math.min(...p.map(q => q[0])), y = Math.min(...p.map(q => q[1])), g = a.w * v.scale / 2 + 3; return `left:${x - g}px;top:${y - g}px;width:${Math.max(...p.map(q => q[0])) - x + 2 * g}px;height:${Math.max(...p.map(q => q[1])) - y + 2 * g}px`; }
  const [x, y] = v.convertToViewportPoint(...sigBox(a)[3]); return `left:${x}px;top:${y}px;width:${a.w * v.scale}px;height:${a.h * v.scale}px;transform:rotate(${v.rotation - a.ang}deg)`;
}
on.paint.push((d, P, i, m, v) => { if (!extra.active('edit') || ed) return; const a = P.ann.find(x => x.id === sel); if (!a) return; const s = el('div', 'sel1'); s.style.cssText = frame(a, v); if (isBox(a)) s.append(el('b', 'hd')); m.append(s); });
let hov = null; box.addEventListener('pointermove', async e => { // garis tipis di teks yang bisa diubah
  if (!extra.active('edit') || mode !== 'pick' || ed || e.buttons) { hov?.remove(); hov = null; return; } const pg = e.target.closest('.page'); if (!pg?.drawn) return; const P = S.cur.pages[pg.dataset.i], v = viewOf(pg), R = pg.getBoundingClientRect(), [x, y] = v.convertToPdfPoint(e.clientX - R.left, e.clientY - R.top), r = hit(P, x, y) < 0 && await runAt(P, x, y);
  if (r && hov?.key === r.key && hov.isConnected) return; hov?.remove(); hov = null; if (r && pg.drawn && !ed && extra.active('edit')) { hov = el('div', 'hov'); hov.key = r.key; hov.style.cssText = frame(r.cover, v); pg.append(hov); }
});
// Klik di luar kotak ketik menyelesaikan pengetikan, begitu juga tombol pintas seperti Ctrl S
addEventListener('pointerdown', e => { if (ed && !e.target.closest('.ted,#strip')) flush(); }, true);
addEventListener('keydown', e => {
  if (!extra.active('edit')) return; if (ed) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); flush(); } else if ((e.ctrlKey || e.metaKey) && /^[spwfo0=+-]$/i.test(e.key)) flush(); return; }
  if (e.target.matches('input,textarea,select') || e.target.closest('#tlist,dialog')) return; const f = find(sel); if (!f) return; const g = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], stop = () => { e.preventDefault(); e.stopPropagation(); };
  if (e.key === 'Delete' || e.key === 'Backspace') { stop(); remove(); } else if (e.key === 'Escape') { stop(); pick(null); } else if (e.key === 'Enter' && f.a.t === 'text') { stop(); openEditor(pageEl(f.i), f.a); }
  else if (g) { stop(); const v = viewOf(pageEl(f.i)), k = e.shiftKey ? 10 : 1, o = v.convertToPdfPoint(0, 0), q = v.convertToPdfPoint(g[0] * k * v.scale, g[1] * k * v.scale), dx = q[0] - o[0], dy = q[1] - o[1]; change(f, f.a.t === 'ink' ? { ...f.a, pts: f.a.pts.map((n, j) => n + (j % 2 ? dy : dx)) } : { ...f.a, x: f.a.x + dx, y: f.a.y + dy }); }
}, true);
extra.edit = { strip: drawStrip, down, leave: () => { flush(); mode = 'pick'; const f = find(sel); sel = null; hov?.remove(); if (f) paint(pageEl(f.i)); } };
on.show.push(() => { sel = null; });
