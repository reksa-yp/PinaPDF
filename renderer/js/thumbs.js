// Panel thumbnail: pilih, susun, putar, hapus, salin, sisipkan, pisah, dan ratakan halaman.
import { tr, $, el, icon, btn, toast, menu, modal, field, select, ranges, uid, stem, progress, safeName } from './ui.js';
import { S, on, commit, editable, goTo, pageInfo, loadSource } from './reader.js';
import { openSource, pagesOf, renderPage, viewport, build } from './core.js';
const list = $('tlist'); let clip = [], cuts = null, seen = null, drag = null; const cache = new WeakMap();
const selected = d => d.pages.filter(P => d.sel.has(P.id));
export const target = d => d.sel.size ? selected(d) : [d.pages[d.page - 1]]; // tanpa pilihan: halaman yang sedang dibaca

function draw(d) {
  seen?.disconnect(); if (!d) { list.replaceChildren(); return info(); } const out = [], top = list.scrollTop;
  d.pages.forEach((P, i) => {
    const b = el('button', 'th'), f = el('div'), v = viewport(P, 1), k = Math.min(112 / v.width, 148 / v.height); b.type = 'button'; b.draggable = !cuts; b.P = P; b.dataset.i = i; b.setAttribute('aria-label', tr`Halaman ${i}${1}`);
    f.style.cssText = `width:${v.width * k}px;height:${v.height * k}px`; if (cache.has(P)) f.append(cache.get(P)); if (d.mark === i + 1) f.append(el('i', 'ribbon')); b.append(f, String(i + 1)); out.push(b);
    if (cuts && i < d.pages.length - 1) { const c = btn(null, () => { cuts.has(P.id) ? cuts.delete(P.id) : cuts.add(P.id); c.setAttribute('aria-pressed', cuts.has(P.id)); splitInfo(); }, 'cut'); c.append(icon('cut')); c.setAttribute('aria-pressed', cuts.has(P.id)); c.setAttribute('aria-label', tr`Potong setelah halaman ${i + 1}`); out.push(c); }
  });
  list.replaceChildren(...out); list.scrollTop = top; mark(); pageInfo();
  seen = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { const b = e.target, P = b.P; seen.unobserve(b); if (!cache.has(P)) renderPage(P, 224 / viewport(P, 1).width).then(c => { cache.set(P, c); if (b.isConnected) b.firstChild.prepend(c); }).catch(() => {}); } }, { root: list, rootMargin: '300px' });
  for (const b of list.querySelectorAll('.th')) seen.observe(b);
}
function mark() { const d = S.cur; for (const b of list.querySelectorAll('.th')) b.setAttribute('aria-selected', d.sel.has(b.P.id)); info(); }
function info() {
  const d = S.cur, n = d?.sel.size || 0; $('selN').textContent = n ? tr`${n} dipilih` : ''; $('selNone').hidden = !n; $('selBar').hidden = !n || !!cuts; $('splitBar').hidden = !cuts;
  if (d && document.activeElement !== $('selIn')) { const a = d.pages.map((P, i) => d.sel.has(P.id) ? i + 1 : 0).filter(Boolean), r = []; for (const x of a) { const q = r.at(-1); q && q[1] === x - 1 ? q[1] = x : r.push([x, x]); } $('selIn').value = r.map(q => q[0] === q[1] ? q[0] : q.join('-')).join(', '); }
}
on.show.push(d => { cuts = null; list.scrollTop = 0; draw(d); }); on.pages.push(d => { if (d === S.cur) { if (cuts) endSplit(); else draw(d); } });
list.onclick = e => {
  const b = e.target.closest('.th'), d = S.cur; if (!b || cuts) return b && goTo(+b.dataset.i + 1); const i = +b.dataset.i, id = b.P.id;
  if (e.shiftKey) { const a = d.anchor ?? d.page - 1, [x, y] = a < i ? [a, i] : [i, a]; if (!e.ctrlKey) d.sel.clear(); for (let k = x; k <= y; k++) d.sel.add(d.pages[k].id); }
  else if (e.ctrlKey || e.metaKey) { d.sel.has(id) ? d.sel.delete(id) : d.sel.add(id); d.anchor = i; } else { d.sel = new Set([id]); d.anchor = i; goTo(i + 1); }
  mark(); list.querySelectorAll('.th')[i].focus({ preventScroll: true });
};
$('selIn').onchange = e => { const d = S.cur, t = e.target.value, r = t.trim() ? ranges(t, d.pages.length) : []; if (!r) return toast(tr`Isi antara 1 dan ${d.pages.length}, contoh 2, 5, 8-12.`); d.sel = new Set(r.map(i => d.pages[i].id)); e.target.blur(); mark(); if (r.length) goTo(r[0] + 1); };
$('selIn').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
const all = () => { S.cur.sel = new Set(S.cur.pages.map(P => P.id)); mark(); }, none = () => { S.cur.sel.clear(); mark(); }; $('selAll').onclick = all; $('selNone').onclick = none;

// ---------- Operasi halaman ----------
const fresh = ps => ps.map(P => ({ ...P, id: uid() }));
function insert(at, ps) { const d = S.cur, c = fresh(ps); d.sel = new Set(c.map(P => P.id)); commit(d, [...d.pages.slice(0, at), ...c, ...d.pages.slice(at)], at + 1); }
const after = d => d.sel.size ? d.pages.findLastIndex(P => d.sel.has(P.id)) + 1 : d.page;
export function remove() {
  const d = S.cur; if (!editable()) return; const t = new Set(target(d)), rest = d.pages.filter(P => !t.has(P)); if (!rest.length) return toast(tr`Dokumen harus punya minimal satu halaman.`);
  const at = d.pages.findIndex(P => t.has(P)); commit(d, rest, Math.min(at + 1, rest.length)); toast(tr`${t.size} halaman dihapus.`, tr`Urungkan`, () => $('bUndo').click());
}
export function rotate(by) { const d = S.cur; if (!editable()) return; const t = new Set(target(d)); commit(d, d.pages.map(P => t.has(P) ? { ...P, rot: (P.rot + by + 360) % 360 } : P)); }
const copy = () => { const d = S.cur; if (!editable()) return false; clip = target(d); toast(tr`${clip.length} halaman disalin. Tekan Ctrl V untuk menempel.`); return true; };
const cut = () => { if (target(S.cur).length === S.cur.pages.length) return toast(tr`Dokumen harus punya minimal satu halaman.`); if (copy()) { remove(); toast(tr`${clip.length} halaman dipotong. Tekan Ctrl V untuk menempel.`); } };
const paste = () => { if (!clip.length) return toast(tr`Belum ada halaman yang disalin.`); if (editable()) insert(after(S.cur), clip); }, duplicate = () => { if (editable()) insert(after(S.cur), target(S.cur)); };
async function blank() { // halaman kosong seukuran halaman yang sedang dibuka
  const d = S.cur; if (!editable()) return; const v = viewport(d.pages[d.page - 1], 1), x = await window.PDFLib.PDFDocument.create(); x.addPage([v.width, v.height]); insert(after(d), pagesOf(await openSource(await x.save())));
}
export async function insertFiles(files, at) {
  if (!editable()) return; const d = S.cur, ps = [];
  for (const f of files) { if (!/\.pdf$/i.test(f.name)) { toast(tr`${f.name} bukan PDF, jadi dilewati.`); continue; } const s = await loadSource(f.name, new Uint8Array(await f.arrayBuffer())); if (s?.locked) toast(tr`${f.name} dikunci, jadi tidak bisa disisipkan.`); else if (s) ps.push(...pagesOf(s)); }
  if (ps.length && d === S.cur) { insert(at ?? after(d), ps); toast(tr`${ps.length} halaman disisipkan.`, tr`Urungkan`, () => $('bUndo').click()); }
}
$('selRotL').onclick = () => rotate(-90); $('selRotR').onclick = () => rotate(90); $('selDel').onclick = remove; for (const [i, f] of [['bRot', () => rotate(90)], ['pRotL', () => rotate(-90)], ['pRotR', () => rotate(90)], ['pDel', remove], ['pExt', extract], ['pDup', duplicate], ['pBlank', blank], ['pIns', () => $('fIns').click()]]) $(i).onclick = f;
$('bIns').onclick = () => $('fIns').click(); $('fIns').onchange = e => { const f = [...e.target.files]; e.target.value = ''; insertFiles(f); };
list.oncontextmenu = e => {
  const b = e.target.closest('.th'), d = S.cur; if (!b || cuts) return; e.preventDefault(); if (!d.sel.has(b.P.id)) { d.sel = new Set([b.P.id]); d.anchor = +b.dataset.i; mark(); }
  menu(e.clientX, e.clientY, [[tr`Putar ke kanan`, () => rotate(90)], [tr`Putar ke kiri`, () => rotate(-90)], null, [tr`Potong`, cut], [tr`Salin`, copy], [tr`Tempel setelahnya`, paste], [tr`Gandakan`, duplicate], [tr`Sisipkan PDF setelahnya`, () => $('fIns').click()], null, [tr`Simpan halaman ini jadi PDF baru`, extract], [tr`Hapus`, remove]]);
};
list.onkeydown = e => {
  if (!S.cur || cuts) return; const k = e.key.toLowerCase(), c = e.ctrlKey || e.metaKey, f = c ? { a: all, x: cut, c: copy, v: paste, d: duplicate }[k] : { delete: remove, escape: none }[k];
  if (f) { e.preventDefault(); e.stopPropagation(); f(); list.querySelectorAll('.th')[S.cur.page - 1]?.focus({ preventScroll: true }); return; }
  const go = { arrowdown: 1, arrowup: -1 }[k], now = e.target.closest('.th'); if (go && now) { e.preventDefault(); const n = list.querySelectorAll('.th')[+now.dataset.i + go]; if (n) { n.click(); n.scrollIntoView({ block: 'nearest' }); } }
};
async function extract() { const d = S.cur; if (!editable()) return; const r = await window.pinapdf.saveAs(tr`${stem(d.name)} - sebagian.pdf`, await build(target(d)), d.path); if (r) toast(tr`${r.name} tersimpan.`, tr`Buka folder`, () => window.pinapdf.reveal()); }

// Seret thumbnail untuk menyusun; seret PDF dari Explorer untuk menyisipkan
export const dropIndex = e => { const t = [...list.querySelectorAll('.th')], i = t.findIndex(b => { const r = b.getBoundingClientRect(); return e.clientY < r.top + r.height / 2; }); return i < 0 ? t.length : i; };
export function dropLine(i) { for (const b of list.querySelectorAll('.before,.after')) b.classList.remove('before', 'after'); if (i == null) return; const t = list.querySelectorAll('.th'); i < t.length ? t[i].classList.add('before') : t[i - 1]?.classList.add('after'); }
list.ondragstart = e => { const b = e.target.closest?.('.th'), d = S.cur; if (!b || cuts) return; if (!d.sel.has(b.P.id)) { d.sel = new Set([b.P.id]); mark(); } drag = d; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', 'halaman'); };
list.ondragover = e => { if (drag) { e.preventDefault(); dropLine(dropIndex(e)); } }; list.ondragend = () => { drag = null; dropLine(); };
list.ondrop = e => {
  if (!drag) return; e.preventDefault(); const d = drag, at = dropIndex(e); drag = null; dropLine(); if (d !== S.cur || !editable()) return;
  const mv = selected(d), head = d.pages.slice(0, at).filter(P => !d.sel.has(P.id)), tail = d.pages.slice(at).filter(P => !d.sel.has(P.id)), next = [...head, ...mv, ...tail]; if (next.some((P, i) => P !== d.pages[i])) commit(d, next, head.length + 1);
};

// ---------- Pisah PDF ----------
function endSplit() { cuts = null; $('bSplit').setAttribute('aria-pressed', false); draw(S.cur); }
function splitInfo() { $('splitT').textContent = cuts.size ? tr`Jadi ${cuts.size + 1} file` : tr`Klik gunting di antara halaman`; $('splitOk').disabled = !cuts.size; }
$('bSplit').onclick = () => { if (cuts) return endSplit(); if (!editable()) return; if (S.cur.pages.length < 2) return toast(tr`Dokumen ini hanya punya satu halaman.`); cuts = new Set(); $('side').hidden = false; $('bSplit').setAttribute('aria-pressed', true); draw(S.cur); splitInfo(); };
$('splitNo').onclick = endSplit; addEventListener('keydown', e => { if (e.key === 'Escape' && cuts && !document.querySelector('dialog')) endSplit(); });
$('splitEach').onclick = () => { cuts = new Set(S.cur.pages.slice(0, -1).map(P => P.id)); draw(S.cur); splitInfo(); };
$('splitOk').onclick = async () => {
  const d = S.cur, parts = [[]]; for (const P of d.pages) { parts.at(-1).push(P); if (cuts.has(P.id)) parts.push([]); } let n = 1;
  const rows = parts.map((p, i) => { const inp = el('input'); inp.value = tr`${stem(d.name)} - bagian ${i + 1}.pdf`; const a = n, b = (n += p.length) - 1; return field(a === b ? tr`Halaman ${a}` : tr`Halaman ${a}-${b}`, inp); }), box = el('div', 'many'); box.append(...rows);
  if (!await modal(tr`Pisah menjadi ${parts.length} file`, [tr`File asli tidak diubah.`, box], [[tr`Batal`, null], [tr`Pilih folder dan simpan`, 1, 'main']])) return;
  const names = rows.map((r, i) => (stem(safeName(r.querySelector('input').value)) || tr`bagian ${i + 1}`) + '.pdf'), pr = progress(tr`Memisahkan PDF…`); let r = null, out = [];
  try { for (const [i, p] of parts.entries()) { if (pr.cancelled) break; out.push({ name: names[i], bytes: await build(p) }); pr.set((i + 1) / parts.length); } pr.done(); if (pr.cancelled) return; r = await window.pinapdf.saveMany(out, d.path); } catch (x) { pr.done(); console.warn(x); return toast(tr`Gagal memisahkan PDF.`); }
  if (r) { endSplit(); toast(tr`${r} file tersimpan.`, tr`Buka folder`, () => window.pinapdf.reveal()); }
};

// ---------- Ratakan halaman menjadi gambar ----------
$('bFlat').onclick = async () => {
  const d = S.cur; if (!editable()) return; const t = new Set(d.sel.size ? selected(d) : d.pages), s = select([[150, tr`150 DPI, file kecil`], [300, tr`300 DPI, untuk dicetak`], [600, tr`600 DPI, paling tajam`]], 300);
  if (!await modal(tr`Ratakan halaman`, [tr`${t.size === d.pages.length ? tr`Semua halaman` : tr`${t.size} halaman terpilih`} diubah menjadi gambar, termasuk coretan dan tanda tangannya. Teksnya tidak bisa diblok lagi.`, tr`Hasilnya disimpan sebagai salinan. Dokumen ini tidak berubah.`, field(tr`Ketajaman`, s)], [[tr`Batal`, null], [tr`Simpan salinan`, 1, 'main']])) return;
  const pr = progress(tr`Meratakan halaman…`); let bytes;
  try { bytes = await build(d.pages, { raster: P => { if (pr.cancelled) throw new Error('batal'); return t.has(P) ? +s.value : 0; }, onPage: n => pr.set(n / d.pages.length, tr`Halaman ${n} dari ${d.pages.length}`) }); } catch (x) { if (!pr.cancelled) { console.warn(x); toast(tr`Gagal meratakan halaman.`); } } finally { pr.done(); }
  if (!bytes) return; const r = await window.pinapdf.saveAs(tr`${stem(d.name)} (rata).pdf`, bytes, d.path); if (r) toast(tr`${r.name} tersimpan.`, tr`Buka folder`, () => window.pinapdf.reveal());
};
