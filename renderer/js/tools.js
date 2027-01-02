// Alat di halaman: pilih teks, snapshot, pena, stabilo, penghapus, tanda tangan.
import { tr, $, el, btn, toast, menu, modal, check, pref, stem, uid } from './ui.js';
import { S, on, editable, setPage, paint, viewOf } from './reader.js';
import { isMark, touch } from './markup.js';
import { renderPage, rotation, sigBox, image, toBlob, blobBytes } from './core.js';
const box = $('pages'); export const opt = { hl: { c: '#ffd400' }, ul: { c: '#1557d6' }, sq: { c: '#d7261e' }, st: { c: '#d7261e' }, note: { c: '#ffd400' }, pen: { c: '#1a1a19', w: 1.5 }, mark: { c: '#ffd400', w: 14 }, erase: { w: 12 }, ...pref.get('tools', {}) };
const INK4 = ['#d7261e', '#1557d6', '#0a8a3a', '#1a1a19'], SOFT = ['#ffd400', '#5be36a', '#5cc8ff', '#ff8ac4'], PICK = ['text', 'hl', 'ul', 'sq', 'st'], SET = { hl: { c: SOFT }, ul: { c: INK4 }, sq: { c: INK4 }, st: { c: INK4 }, note: { c: SOFT }, pen: { c: ['#1a1a19', '#1557d6', '#d7261e', '#0a8a3a'], w: [[.8, tr`Tipis`], [1.5, tr`Sedang`], [3, tr`Tebal`]] }, mark: { c: ['#ffd400', '#5be36a', '#5cc8ff', '#ff8ac4'], w: [[8, tr`Tipis`], [14, tr`Sedang`], [22, tr`Tebal`]] }, erase: { w: [[5, tr`Kecil`], [12, tr`Sedang`], [24, tr`Besar`]] } };
const NAMES = { '#1a1a19': tr`Hitam`, '#1557d6': tr`Biru`, '#d7261e': tr`Merah`, '#0a8a3a': tr`Hijau`, '#ffd400': tr`Kuning`, '#5be36a': tr`Hijau`, '#5cc8ff': tr`Biru`, '#ff8ac4': tr`Merah muda` };
export let tool = 'text', sig = null; export const extra = { active: t => tool === t, tools: {}, strips: {}, menu: null };
export const snap = { note: null }; // note: fungsi dari notes.js
window.pinapdf.load('signature').then(async s => { if (s) { await image(s); sig = s; strip(); } });

export function setTool(t) { if (!['text', 'snap', 'hand'].includes(t) && !editable()) return; if (tool === 'edit' && t !== 'edit') extra.edit.leave(); tool = t; box.dataset.tool = t; box.toggleAttribute('data-pick', PICK.includes(t)); for (const b of document.querySelectorAll('[data-tool]')) if (b !== box) b.setAttribute('aria-pressed', b.dataset.tool === t); strip(); }
for (const b of document.querySelectorAll('button[data-tool]')) b.onclick = () => setTool(tool === b.dataset.tool ? 'text' : b.dataset.tool);
on.show.push(d => { if (!d || tool !== 'text') setTool('text'); });
export function strip() { // baris pilihan warna dan ukuran
  const s = $('strip'), o = SET[tool]; s.hidden = !o && tool !== 'sign' && tool !== 'snap' && tool !== 'edit' && !extra.strips[tool]; s.replaceChildren(); if (s.hidden) return; if (tool === 'edit') return extra.edit.strip(s); if (extra.strips[tool]) return extra.strips[tool](s);
  const put = (k, v) => { opt[tool] = { ...opt[tool], [k]: v }; pref.set('tools', opt); strip(); };
  for (const c of o?.c || []) { const b = btn(null, () => put('c', c), 'sw'); b.style.setProperty('--c', c); b.title = NAMES[c]; b.setAttribute('aria-label', NAMES[c]); b.setAttribute('aria-pressed', opt[tool].c === c); s.append(b); }
  for (const [w, t] of o?.w || []) { const b = btn(t, () => put('w', w)); b.setAttribute('aria-pressed', opt[tool].w === w); s.append(b); }
  if (tool === 'erase') s.append(el('span', 'tip', tr`Menghapus coretan, sorotan, dan garis yang disentuh.`));
  if (PICK.includes(tool) && tool !== 'text') s.append(el('span', 'tip', tr`Blok teks di halaman untuk menandainya.`)); if (tool === 'note') s.append(el('span', 'tip', tr`Klik di halaman untuk menempel catatan.`));
  if (tool === 'snap') s.append(el('span', 'tip', tr`Seret kotak di halaman untuk mengambil gambarnya.`));
  if (tool === 'sign') {
    if (sig) { const im = el('img'); im.src = sig; im.alt = tr`Tanda tangan tersimpan`; s.append(im); }
    s.append(btn(sig ? tr`Ganti` : tr`Buat tanda tangan`, manage, sig ? 'line' : 'main')); if (sig) s.append(btn(tr`Hapus`, dropSig), el('span', 'tip', tr`Klik halaman untuk menempel, atau seret untuk mengatur lebarnya. Klik kanan tanda tangan untuk mengubah ukuran.`));
  }
}
async function dropSig() { if (await modal(tr`Hapus tanda tangan tersimpan?`, tr`Tanda tangan yang sudah ditempel di dokumen tidak berubah.`, [[tr`Batal`, null], [tr`Hapus`, 1, 'main']])) { sig = null; window.pinapdf.store('signature', null); strip(); } }
async function manage() {
  const c = el('canvas', 'pad'), g = c.getContext('2d'), up = el('input'), white = check(tr`Hapus latar putih dari gambar`, true); c.width = 900; c.height = 340; g.lineWidth = 6; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#14213d'; up.type = 'file'; up.accept = '.png,.jpg,.jpeg,.webp'; up.hidden = true; let down = false, used = false, photo = null;
  const at = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; }, wipe = () => { g.clearRect(0, 0, c.width, c.height); used = false; photo = null; };
  c.onpointerdown = e => { if (photo) wipe(); down = used = true; c.setPointerCapture(e.pointerId); g.beginPath(); g.moveTo(...at(e)); }; c.onpointermove = e => { if (down) { g.lineTo(...at(e)); g.stroke(); } }; c.onpointerup = () => { down = false; };
  const place = () => { g.clearRect(0, 0, c.width, c.height); const k = Math.min(c.width / photo.width, c.height / photo.height); g.drawImage(photo, (c.width - photo.width * k) / 2, (c.height - photo.height * k) / 2, photo.width * k, photo.height * k); if (white.input.checked) { const d = g.getImageData(0, 0, c.width, c.height), p = d.data; for (let i = 0; i < p.length; i += 4) { const l = Math.min(p[i], p[i + 1], p[i + 2]); if (l > 150) p[i + 3] = Math.min(p[i + 3], Math.max(0, (225 - l) * 3.4)); } g.putImageData(d, 0, 0); } used = true; };
  up.onchange = async () => { const f = up.files[0]; up.value = ''; if (!f) return; try { photo = await createImageBitmap(f); place(); } catch { toast(tr`Gambar itu tidak bisa dibuka.`); } }; white.input.onchange = () => { if (photo) place(); };
  const row = el('div', 'bar2'); row.append(btn(tr`Pilih gambar`, () => up.click(), 'line'), btn(tr`Bersihkan`, wipe), white);
  if (!await modal(tr`Tanda tangan`, [tr`Tulis di kotak ini, atau pilih foto tanda tangan. Ini gambar biasa, bukan tanda tangan digital bersertifikat.`, c, row, up], [[tr`Batal`, null], [tr`Pakai`, 1, 'main']], { wide: true }) || !used) return;
  const p = g.getImageData(0, 0, c.width, c.height).data; let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (p[(y * c.width + x) * 4 + 3] > 12) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < 0) return toast(tr`Tanda tangannya masih kosong.`); const t = el('canvas'); t.width = x1 - x0 + 9; t.height = y1 - y0 + 9; t.getContext('2d').drawImage(c, 4 - x0, 4 - y0);
  sig = t.toDataURL('image/png'); await image(sig); window.pinapdf.store('signature', sig); strip();
}

// ---------- Gerakan di halaman ----------
const inv = (v, x, y) => v.convertToPdfPoint(x, y);
function hitSig(P, x, y) { // x, y koordinat PDF
  return P.ann.findLastIndex(a => { if (a.t !== 'sig') return false; const r = -a.ang * Math.PI / 180, dx = x - a.x, dy = y - a.y, u = dx * Math.cos(r) - dy * Math.sin(r), w = dx * Math.sin(r) + dy * Math.cos(r); return u >= 0 && u <= a.w && w >= 0 && w <= a.h; });
}
export const touches = (a, x, y, r) => isMark(a) && a.t !== 'note' && a.t !== 'stamp' && touch(a, x, y, r);
box.addEventListener('pointerdown', e => {
  const pg = e.target.closest('.page'), d = S.cur; if (!pg || !pg.drawn || e.button || PICK.includes(tool) || e.target.closest('.ted')) return; e.preventDefault();
  const i = +pg.dataset.i, P = d.pages[i], v = viewOf(pg), r0 = pg.getBoundingClientRect(), at = ev => { const r = pg.getBoundingClientRect(); return [Math.max(0, Math.min(r.width, ev.clientX - r.left)), Math.max(0, Math.min(r.height, ev.clientY - r.top))]; }, [sx, sy] = at(e), [px, py] = inv(v, sx, sy);
  if (tool === 'edit') return extra.edit.down(e, pg, i, v, at); if (extra.tools[tool]) return extra.tools[tool](e, pg, i, v, at);
  let move, up; const put = ann => { if (d === S.cur && d.pages[i] === P) setPage(d, i, { ann }); };
  if (tool === 'pen' || tool === 'mark') {
    const a = { id: uid(), when: Date.now(), who: pref.get('author', ''), t: 'ink', c: opt[tool].c, w: opt[tool].w, a: tool === 'mark' ? .4 : 1, pts: [px, py, px, py] };
    move = ev => { for (const q of ev.getCoalescedEvents?.().length ? ev.getCoalescedEvents() : [ev]) a.pts.push(...inv(v, ...at(q))); paint(pg, [...P.ann, a]); }; paint(pg, [...P.ann, a]); up = () => put([...P.ann, a]);
  } else if (tool === 'erase') {
    let left = P.ann; const rub = (x, y) => { const [X, Y] = inv(v, x, y), n = left.filter(a => !touches(a, X, Y, opt.erase.w / 2)); if (n.length !== left.length) { left = n; paint(pg, left); } }; rub(sx, sy); move = ev => rub(...at(ev)); up = () => { if (left !== P.ann) put(left); };
  } else if (tool === 'sign') {
    const h = hitSig(P, px, py); let a;
    if (h >= 0) { const o = P.ann[h]; a = o; move = ev => { const [X, Y] = inv(v, ...at(ev)); a = { ...o, x: o.x + X - px, y: o.y + Y - py }; paint(pg, P.ann.with(h, a)); }; up = () => { if (a !== o) put(P.ann.with(h, a)); }; }
    else {
      if (!sig) return manage(); image(sig).then(im => { const k = im.naturalHeight / im.naturalWidth, mk = w => { const [x, y] = inv(v, sx, sy + w * k * v.scale); return { id: uid(), t: 'sig', img: sig, x, y, w, h: w * k, ang: rotation(P) }; }; a = mk(140); sized = mk; }); let sized = null;
      move = ev => { const [x] = at(ev); if (sized && x - sx > 12) { a = sized((x - sx) / v.scale); paint(pg, [...P.ann, a]); } }; up = async () => { await image(sig); await 0; put([...P.ann, a]); };
    }
  } else if (tool === 'snap') {
    const b = el('div', 'rubber'); pg.append(b); let q = [sx, sy, 0, 0]; move = ev => { const [x, y] = at(ev); q = [Math.min(x, sx), Math.min(y, sy), Math.abs(x - sx), Math.abs(y - sy)]; b.style.cssText = `left:${q[0]}px;top:${q[1]}px;width:${q[2]}px;height:${q[3]}px`; };
    up = async ev => {
      if (q[2] < 6 || q[3] < 6) return b.remove(); const f = 300 / 72 / v.scale; let c = null;
      const shot = async () => { if (!c) { const full = await renderPage(P, 300 / 72), k = full.width / v.width; c = el('canvas'); c.width = Math.round(q[2] * k); c.height = Math.round(q[3] * k); c.getContext('2d').drawImage(full, -q[0] * k, -q[1] * k); full.width = 0; } return c; };
      const png = async () => blobBytes(await toBlob(await shot())), rect = [...inv(v, q[0], q[1]), ...inv(v, q[0] + q[2], q[1] + q[3])];
      const acts = { copy: async () => { await window.pinapdf.copyImage(await png()); toast(tr`Gambar disalin.`); }, save: async () => { const r = await window.pinapdf.saveAs(tr`${stem(d.name)} - hal ${i + 1}.png`, await png(), d.path); if (r) toast(tr`${r.name} tersimpan.`); } };
      last?.remove(); last = b; lastCopy = acts.copy; const crop = { i, rect: q.map(n => n / v.scale) };
      menu(ev.clientX, ev.clientY, [[tr`Salin gambar`, acts.copy], [tr`Simpan sebagai PNG`, acts.save], [tr`Cetak potongan ini`, () => extra.print({ crop })], [tr`Tambah ke catatan`, async () => snap.note({ type: 'img', img: (await shot()).toDataURL('image/png'), w: q[2] / v.scale, h: q[3] / v.scale, rects: [rect], page: i + 1 })]]);
    };
  }
  if (move) dragOn(e, pg, move, up);
});
export function dragOn(e, pg, move, up) {
  box.setPointerCapture(e.pointerId); const end = ev => { box.removeEventListener('pointermove', move); box.removeEventListener('pointerup', end); box.removeEventListener('pointercancel', stop); up(ev); }, stop = () => { box.removeEventListener('pointermove', move); box.removeEventListener('pointerup', end); box.removeEventListener('pointercancel', stop); paint(pg); };
  box.addEventListener('pointermove', move); box.addEventListener('pointerup', end); box.addEventListener('pointercancel', stop);
}
let last = null, lastCopy = null; export const clearSnap = () => { last?.remove(); last = lastCopy = null; }; export const copySnap = () => lastCopy && last?.isConnected ? (lastCopy(), true) : false;
box.addEventListener('pointerdown', clearSnap, true);
box.addEventListener('mousedown', e => { if (!PICK.includes(tool) && !e.target.closest('.ted') && e.target.closest('.page')) e.preventDefault(); }); // fokus jangan direbut dari kotak ketik
box.addEventListener('contextmenu', e => {
  const pg = e.target.closest('.page'); if (!pg?.drawn) return; const d = S.cur, i = +pg.dataset.i, P = d.pages[i], v = viewOf(pg), r = pg.getBoundingClientRect(), h = hitSig(P, ...inv(v, e.clientX - r.left, e.clientY - r.top)); e.preventDefault();
  if (h >= 0) { const a = P.ann[h], size = k => () => { const [x, y] = sigBox(a)[3], t = { ...a, w: a.w * k, h: a.h * k }, n = sigBox(t)[3]; setPage(d, i, { ann: P.ann.with(h, { ...t, x: t.x + x - n[0], y: t.y + y - n[1] }) }); }; return menu(e.clientX, e.clientY, [[tr`Perkecil 25%`, size(.75)], [tr`Perbesar 25%`, size(1.25)], [tr`Perbesar 2 kali`, size(2)], null, [tr`Hapus tanda tangan`, () => setPage(d, i, { ann: P.ann.toSpliced(h, 1) })]]); }
  const mk = extra.menu?.(pg, e); if (mk) return menu(e.clientX, e.clientY, mk);
  const t = String(getSelection()); if (t.trim()) menu(e.clientX, e.clientY, [[tr`Salin teks`, () => document.execCommand('copy')], [tr`Sorot`, () => extra.mark('hl')], [tr`Garis bawah`, () => extra.mark('ul')], [tr`Coret`, () => extra.mark('st')], null, [tr`Tambah ke catatan`, () => snap.text()]]);
});
