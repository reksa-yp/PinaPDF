// Nomor halaman dan watermark. Keduanya menjadi teks tambahan biasa di tiap halaman, dengan tag supaya bisa diganti atau dihapus lagi.
import { tr, $, el, btn, toast, modal, field, select, ranges, pref, uid } from './ui.js';
import { S, commit, editable, on } from './reader.js';
import { rotation, viewport, renderPage, textWidth, LINE, charset } from './core.js';
const sized = a => ({ ...a, w: Math.max(4, textWidth(a.text, a)), h: LINE * a.size }), base = { t: 'text', font: 'sans', b: false, i: false, sx: 1 };
// x, y: titik tengah teks pada tampilan halaman (72 per inci, dari kiri atas). up: sudut miring ke atas
function place(P, a, x, y, up = 0) { const v = viewport(P, 1), [cx, cy] = v.convertToPdfPoint(x, y), ang = (rotation(P) + up) % 360, r = ang * Math.PI / 180, c = Math.cos(r), s = Math.sin(r); return { ...a, id: uid(), ang, x: cx - (a.w / 2 * c - a.h / 2 * s), y: cy - (a.w / 2 * s + a.h / 2 * c) }; }
const SPOTS = [['bc', tr`Bawah tengah`], ['br', tr`Bawah kanan`], ['bl', tr`Bawah kiri`], ['tc', tr`Atas tengah`], ['tr', tr`Atas kanan`], ['tl', tr`Atas kiri`]];
const number = (P, o, n, last) => { const v = viewport(P, 1), a = sized({ ...base, tag: 'no', c: '#333333', size: o.size, text: { n: `${n}`, of: `${n} / ${last}`, page: tr`Halaman ${n}`, pageof: tr`Halaman ${n} dari ${last}` }[o.form] }), m = Math.min(28, v.height * .05); return place(P, a, o.spot[1] === 'c' ? v.width / 2 : o.spot[1] === 'l' ? m * 1.4 + a.w / 2 : v.width - m * 1.4 - a.w / 2, o.spot[0] === 't' ? m : v.height - m); };
const DENS = { light: .12, mid: .22, dark: .4 };
function water(P, o) { const v = viewport(P, 1), up = o.dir === 'up' ? Math.atan2(v.height, v.width) * 180 / Math.PI : 0, span = o.dir === 'up' ? Math.hypot(v.width, v.height) * .62 : v.width * .74, a = { ...base, tag: 'wm', b: true, c: o.c, o: DENS[o.dens], size: 100, text: o.text }; a.size = Math.round(Math.min(150, 100 * span / textWidth(o.text, a)) * 10) / 10; return place(P, sized(a), v.width / 2, v.height / 2, up); }
const without = (P, tag) => P.ann.some(a => a.tag === tag) ? P.ann.filter(a => a.tag !== tag) : P.ann;

// Dialog dengan pratinjau halaman yang sedang dibuka
async function ask(title, tag, controls, make, run) {
  const d = S.cur, view = el('div', 'prev'), side = el('div'), wrap = el('div', 'two'), range = el('input'), bad = el('p', 'small bad'); range.placeholder = tr`Semua`; range.title = tr`Contoh: 1-3, 5`; range.setAttribute('aria-label', tr`Halaman`); bad.hidden = true; let id = 0, go = null;
  const draw = async () => { const me = ++id, P = d.pages[d.page - 1], list = ranges(range.value, d.pages.length); bad.hidden = !!list; bad.textContent = list ? '' : tr`Isi antara 1 dan ${d.pages.length}, contoh 1-3, 5`; if (!list) return; const a = make(P, d.page - 1, list), c = await renderPage({ ...P, ann: [...without(P, tag), ...[a].flat().filter(Boolean)] }, 300 / viewport(P, 1).width); if (me === id) view.replaceChildren(c); };
  side.append(...controls, field(tr`Halaman`, range), bad); side.oninput = side.onchange = draw; wrap.append(view, side); const had = d.pages.some(P => P.ann.some(a => a.tag === tag)), close = v => { go = v; wrap.closest('dialog').close(); };
  const p = modal(title, wrap, [...(had ? [[tr`Hapus dari semua halaman`, () => close('no'), 'line']] : []), [tr`Batal`, null], [tr`Pasang`, () => ranges(range.value, d.pages.length) && run() !== false ? close('yes') : draw(), 'main']], { wide: true }); draw(); await p; if (!go || d !== S.cur) return;
  const list = go === 'no' ? [] : ranges(range.value, d.pages.length), set = new Set(list); commit(d, d.pages.map((P, i) => { const ann = without(P, tag), a = set.has(i) && make(P, i, list); return a ? { ...P, ann: [...ann, ...[a].flat()] } : ann === P.ann ? P : { ...P, ann }; }));
  toast(go === 'no' ? tr`Sudah dihapus dari semua halaman.` : tr`Dipasang di ${list.length} halaman.`, tr`Urungkan`, () => $('bUndo').click());
}
const start = () => { on.flush.forEach(f => f()); return editable(); };
$('bNum').onclick = () => {
  if (!start()) return; const o = { spot: 'bc', form: 'n', size: 11, ...pref.get('nomor', {}) }, spot = select(SPOTS, o.spot), form = select([['n', '1'], ['of', '1 / 10'], ['page', tr`Halaman 1`], ['pageof', tr`Halaman 1 dari 10`]], o.form), size = select([[9, tr`Kecil`], [11, tr`Sedang`], [14, tr`Besar`]], o.size), from = el('input'); from.type = 'number'; from.min = 0; from.max = 99999; from.value = 1;
  const now = () => ({ spot: spot.value, form: form.value, size: +size.value }), first = () => Math.max(0, Math.min(99999, parseInt(from.value) || 0));
  return ask(tr`Nomor halaman`, 'no', [field(tr`Letak`, spot), field(tr`Tulisan`, form), field(tr`Ukuran`, size), field(tr`Mulai dari angka`, from)], (P, i, list) => { const k = list.indexOf(i); return k < 0 ? null : number(P, now(), first() + k, first() + list.length - 1); }, () => pref.set('nomor', now()));
};
$('bWater').onclick = () => {
  if (!start()) return; const o = { text: tr`RAHASIA`, c: '#d7261e', dens: 'mid', dir: 'up', ...pref.get('watermark', {}) }, text = el('input'); text.value = o.text; text.maxLength = 60; const c = select([['#d7261e', tr`Merah`], ['#333333', tr`Hitam`], ['#1557d6', tr`Biru`]], o.c), dens = select([['light', tr`Tipis`], ['mid', tr`Sedang`], ['dark', tr`Tebal`]], o.dens), dir = select([['up', tr`Miring`], ['flat', tr`Mendatar`]], o.dir);
  const now = () => ({ text: [...text.value.trim()].map(x => charset.has(x.codePointAt(0)) ? x : '?').join(''), c: c.value, dens: dens.value, dir: dir.value });
  return ask(tr`Watermark`, 'wm', [field(tr`Tulisan`, text), field(tr`Warna`, c), field(tr`Ketebalan`, dens), field(tr`Arah`, dir)], (P, i, list) => now().text && list.includes(i) ? water(P, now()) : null, () => { if (!now().text) { text.focus(); return false; } pref.set('watermark', now()); });
};
// Kepala dan kaki halaman: tulisan di kiri, tengah, atau kanan. {hal} dan {semua} diganti nomor halaman
$('bHead').onclick = () => {
  if (!start()) return; const o = { h: '', f: '', at: 'c', size: 10, ...pref.get('kepala', {}) }, h = el('input'), f = el('input'), pos = select([['l', tr`Kiri`], ['c', tr`Tengah`], ['r', tr`Kanan`]], o.at), size = select([[8, tr`Kecil`], [10, tr`Sedang`], [13, tr`Besar`]], o.size); h.value = o.h; f.value = o.f; h.maxLength = f.maxLength = 120; h.placeholder = tr`Contoh: PT Contoh Jaya`; f.placeholder = tr`Contoh: Halaman {hal} dari {semua}`;
  const now = () => ({ h: h.value.trim(), f: f.value.trim(), at: pos.value, size: +size.value }), clean = s => [...s].map(x => charset.has(x.codePointAt(0)) ? x : '?').join('');
  return ask(tr`Kepala dan kaki halaman`, 'hf', [field(tr`Tulisan atas`, h), field(tr`Tulisan bawah`, f), field(tr`Letak`, pos), field(tr`Ukuran`, size)], (P, i, list) => { const n = now(); if (!list.includes(i) || !(n.h || n.f)) return null; const v = viewport(P, 1), m = Math.min(28, v.height * .05), out = []; for (const [s, y] of [[n.h, m], [n.f, v.height - m]]) if (s) { const a = sized({ ...base, tag: 'hf', c: '#333333', size: n.size, text: clean(s.replaceAll('{hal}', i + 1).replaceAll('{semua}', S.cur.pages.length)) }); out.push(place(P, a, n.at === 'c' ? v.width / 2 : n.at === 'l' ? m * 1.4 + a.w / 2 : v.width - m * 1.4 - a.w / 2, y)); } return out; }, () => { if (!now().h && !now().f) { h.focus(); return false; } pref.set('kepala', now()); });
};
