// PinaPDF untuk layar HP. Mesin PDF (engine/) sama persis dengan versi Windows: renderer/js.
import { openSource, pagesOf, renderPage, viewport, build, drawAnn, proxy, rotation, PDFDocument, toBlob, blobBytes, loadPdf } from './engine/core.js';
import { $, el, icon, sizeText, stem, uid, toast, ranges, pref, modal, field, select } from './engine/ui.js';
import { S, on, host, commit, editable, bytesOf, isLocked, openAny, loadSource } from './engine/reader.js';
import { isSoft, isMark, HL, touch, stampSize, drawMark, bounds } from './engine/markup.js';
import { optimize } from './engine/optimize.js';
import { btn, check, progress } from './engine/ui.js';
import { fitSize } from './engine/optimize.js';
import { snap } from './engine/tools.js';
import { isOffice, officeToPdf, pdfName } from './engine/office.js';
import { imageCanvas, textToPdf } from './files.js';
import { keep, zip, share, print, copy, info } from './pc.js';
import * as store from './store.js';
import * as asker from './asker.js';
import { lang } from './engine/i18n.js';
import { pasang, T } from './terjemah.js';
import { printDocs } from './print.js';
import './engine/secure.js';
import './engine/ocr.js';
import './engine/form.js';
import './engine/stamps.js';
import './engine/docinfo.js';
import './engine/export.js';
import './engine/notes.js';
import { runsOf, picsOf, fresh, inBox, objectOf, newText, sized, keepTop, plain, takeOut, sigBox } from './edit.js';

let tab = 'home', tool = null, zoom = 1, night = false, work = null;
if (lang === 'en' || window.kumpul) pasang(); const L2 = (id, en) => lang === 'id' ? id : en; // nama file hasil
const LOC = lang === 'id' ? 'id-ID' : 'en-GB';
const act = (b, fn) => { b.onclick = fn; return b; };
const ib = (id, label, fn) => { const b = el('button', 'ic'); b.type = 'button'; b.setAttribute('aria-label', label); b.append(icon(id)); return act(b, fn); };
const names = (a, b) => { const s = el('span', 'nm'); s.append(el('b', '', a), el('small', '', b)); return s; };
const show = id => { for (const s of document.querySelectorAll('.scr')) s.hidden = s.id !== id; };

// Tanpa ini, goresan cepat dianggap gulungan dan ketukan sesudahnya tidak dihitung
const still = n => n.addEventListener('touchstart', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
// ---------- Lembar bawah ----------
let onShut = null, lastFocus = null, shown = 0;
function sheet(title, text, parts, { shut } = {}) { if ($('sheet').hidden) lastFocus = document.activeElement; const s = $('sheet'); shown = performance.now(); $('toast').hidden = true; s.replaceChildren(el('h2', '', title)); s.setAttribute('aria-label', title); if (text) s.append(el('p', '', text)); s.append(...parts); onShut = shut || null; $('veil').hidden = s.hidden = false; s.scrollTop = 0; s.focus({ preventScroll: true }); }
function shut() { if ($('sheet').hidden || onShut === false) return; $('veil').hidden = $('sheet').hidden = true; const f = onShut; onShut = null; f?.(); lastFocus?.focus?.({ preventScroll: true }); }
$('veil').onclick = () => { if (performance.now() - shown > 400) shut(); }; // ketukan yang membuka lembar tidak boleh langsung menutupnya lagi
 addEventListener('keydown', e => { if (e.key === 'Escape') shut(); });
const item = (ic, a, b, fn) => { const r = el('button', 'tl'); r.append(icon(ic), b ? names(a, b) : el('span', '', a)); return act(r, () => { shut(); fn(); }); };
const btns = (...b) => { const d = el('div', 'btns'); for (const [t, fn, c] of b) d.append(act(el('button', c || 'line', t), fn)); return d; };
function waiting(title) { const p = el('progress'); p.max = 1; sheet(title, 'Dikerjakan di HP Anda, tanpa internet.', [p], { shut: false }); onShut = false; return v => { p.value = v; }; }
const unwait = () => { onShut = null; shut(); };

// ---------- Dokumen ----------
const askPass = name => wrong => new Promise(r => { const i = el('input'); i.type = 'password'; i.setAttribute('aria-label', 'Kata sandi'); let v = null; const ok = () => { v = i.value; shut(); }; i.onkeydown = e => { if (e.key === 'Enter') ok(); }; sheet(name + ' terkunci', wrong ? 'Kata sandinya belum cocok. Coba lagi.' : 'Masukkan kata sandi untuk membukanya.', [i, btns(['Batal', shut], ['Buka', ok, 'main'])], { shut: () => r(v) }); i.focus(); });
const make = (o, pages) => ({ star: false, mark: 0, page: 1, sel: new Set(), undo: [], redo: [], ...o, pages, path: 'PinaPDF/' + o.id, get src() { return this.pages[0].src; } }); // path: penanda untuk buku catatan
async function addDoc(name, bytes, when = Date.now()) { const src = await loadSource(name, bytes); if (!src) return null; const d = make({ id: uid(), name, size: bytes.length, when }, pagesOf(src)); S.docs.unshift(d); await remember(d, src.bytes); return d; }
const count = d => d.pages?.length ?? d.n, shutDoc = d => d.pages ? isLocked(d) : d.locked;
async function need(d) { if (d.pages) return true; const b = await store.bytes(d.id).catch(() => null), src = b && await loadSource(d.name, b); if (!b) toast('File ini tidak ada lagi di HP.'); if (!src) return false; d.pages = pagesOf(src); return true; }
async function remember(d, bytes) { // daftar Beranda, dan isinya bila berubah
  if (!store.on) return; try { if (!d.thumb && d.pages) { const c = await thumbOf(d.pages[0], 46), k = Math.min(1, 132 / Math.max(c.width, c.height)), t = el('canvas'); t.width = Math.max(1, c.width * k); t.height = Math.max(1, c.height * k); t.getContext('2d').drawImage(c, 0, 0, t.width, t.height); d.thumb = t.toDataURL('image/jpeg', .8); } await store.put({ id: d.id, name: d.name, size: d.size, when: d.when, star: d.star, mark: d.mark, n: count(d), locked: shutDoc(d), thumb: d.thumb }, bytes); } catch (x) { console.warn(x); toast('Penyimpanan HP penuh, jadi perubahan belum tersimpan di aplikasi.'); }
}
let saveT = 0, saving = Promise.resolve(); const later = d => { d.changed = true; clearTimeout(saveT); saveT = setTimeout(flush, 2500); };
function flush() { clearTimeout(saveT); return saving = saving.then(async () => { for (const d of S.docs.filter(d => d.changed && d.pages)) { d.changed = false; try { const b = await bytesOf(d); d.size = b.length; d.thumb = null; await remember(d, b); } catch (x) { console.warn(x); } } }); }
addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
const ago = t => { if (typeof t === 'string') return t; const m = Date.now() - t, a = new Date(t), b = new Date(); if (m < 9e4) return 'Baru saja'; if (a.toDateString() === b.toDateString()) return 'Hari ini'; b.setDate(b.getDate() - 1); return a.toDateString() === b.toDateString() ? 'Kemarin' : a.toLocaleDateString(LOC, { day: 'numeric', month: 'short' }); };
async function thumbOf(P, w) { const v = viewport(P, 1); return renderPage(P, w / Math.max(v.width, v.height * .75) * Math.min(2, devicePixelRatio || 1)); }
function pic(d) { const b = el('span', 'pic'), P = d.pages?.[0]; if (!P) { if (d.thumb) b.append(Object.assign(new Image(), { src: d.thumb, alt: '' })); return b; } if (d.picOf === P && d.pic) { const c = el('canvas'); c.width = d.pic.width; c.height = d.pic.height; c.getContext('2d').drawImage(d.pic, 0, 0); b.append(c); } else thumbOf(P, 46).then(c => { d.pic = c; d.picOf = P; b.replaceChildren(c); }).catch(() => {}); return b; }

// ---------- Beranda ----------
function fileRow(d) {
  const r = el('div', 'file'), b = el('button'); b.append(pic(d), names(d.name, `${count(d)} halaman, ${sizeText(d.size)}, ${ago(d.when)}`)); act(b, () => open(d)); r.append(b); if (d.star) { const s = el('span', 'st'); s.append(icon('star')); r.append(s); } r.append(ib('more', 'Menu ' + d.name, () => docMenu(d))); return r;
}
const has = id => () => { shut(); $(id).click(); }, mode = t => () => { if (editable()) setTool(t); };
// Semua alat, dikelompokkan seperti tab di versi Windows. d = butuh dokumen yang terbuka
const ALL = [
  ['Buat dan gabung', [['join', 'Gabung file', d => startJoin(false, d), 0], ['imgs', 'Foto ke PDF', () => startJoin(true), 0], ['press', 'Kompres PDF', d => startPress(d), 0], ['ft', 'Word atau Excel ke PDF', () => $('fOffice').click(), 0]]],
  ['Ubah format', [['fw', 'PDF ke Word', has('bToW')], ['fx', 'PDF ke Excel', has('bToX')], ['fp', 'PDF ke PowerPoint', has('bToP')], ['img', 'PDF ke JPG atau PNG', has('bToJ')], ['ft', 'PDF ke teks', has('bToT')], ['imgs', 'Ambil gambar', has('bToI')], ['ocr', 'Kenali teks (OCR)', has('bOcr')]]],
  ['Edit isi', [['edit', 'Ubah teks dan gambar', mode('edit')], ['addt', 'Tambah teks', () => { if (editable()) { setTool('edit'); addText(); } }], ['img', 'Tambah gambar', () => { if (editable()) $('fPut').click(); }], ['rect', 'Kotak', mode('rect')], ['line', 'Garis', mode('line')]]],
  ['Komentar', [['hl', 'Sorot', mode('hl')], ['ul', 'Garis bawah', mode('ul')], ['sq', 'Garis gelombang', mode('sq')], ['st', 'Coret teks', mode('st')], ['bub', 'Catatan tempel', mode('note')], ['pen', 'Pena', mode('pen')], ['mark', 'Stabilo', mode('mark')], ['erase', 'Penghapus', mode('erase')], ['stamp', 'Stempel', () => editable() && askStamp()], ['list', 'Daftar komentar', () => host.comments()], ['sum', 'Ringkasan komentar', () => summary(S.cur)], ['note', 'Buku catatan', has('bNotes')]]],
  ['Halaman', [['view', 'Atur halaman', () => organize()], ['ins', 'Sisipkan PDF', () => editable() && $('fIns').click()], ['blank', 'Halaman kosong', () => blankPage()], ['cut', 'Pisah PDF', () => split()], ['head', 'Kepala dan kaki', has('bHead')], ['one', 'Nomor halaman', has('bNum')], ['flag', 'Watermark', has('bWater')]]],
  ['Formulir dan tanda tangan', [['keys', 'Isi formulir', has('bForm')], ['sign', 'Tanda tangan', () => editable() && askSign()], ['flat', 'Ratakan', () => flatten()]]],
  ['Lindungi dan hapus', [['keys', 'Kunci atau buka kunci', has('bLock')], ['cover', 'Penutup', mode('cover')], ['black', 'Hitamkan teks', mode('black')], ['clean', 'Hapus info dokumen', has('bMeta')]]],
  ['Baca dan cetak', [['find', 'Cari teks', () => $('rFind').click()], ['text', 'Pilih dan salin teks', () => setTool('text')], ['snap', 'Potret bagian halaman', () => setTool('snap')], ['eye', 'Tampilan', () => viewSheet()], ['print', 'Cetak', () => S.cur && printDocs([S.cur])], ['print2', 'Cetak banyak', () => printMany(), 0], ['info', 'Info dokumen', has('bProps')]]],
  ['Bantuan', [['help', 'Cara pakai', () => guide(), 0], ['bub', 'Kirim saran', asker.saran, 0], ['flag', 'Yang baru', () => asker.yangBaru(), 0], ['text', 'Bahasa', asker.bahasa, 0], ...(info.play ? [] : [['dl', 'Cek update', () => asker.cekUpdate(), 0], ['heart', 'Dukung PinaPDF', asker.dukung, 0]]), ['info', 'Tentang', asker.tentang, 0]]]
];
const toolList = (run, from = ALL) => from.flatMap(([g, l]) => { const d = el('div', 'kit'); for (const t of l) { const b = el('button'); b.append(icon(t[0]), el('span', '', t[1])); d.append(act(b, () => run(t))); } return [el('h2', '', g), d]; });
host.allTools = () => { setTool(null); sheet('Semua alat', '', toolList(t => { shut(); t[2](t[3] === 0 ? (t[1] === 'Gabung file' || t[1] === 'Kompres PDF' ? S.cur : undefined) : S.cur); })); };
const fromHome = t => t[3] === 0 ? t[2]() : pickDoc(t[1] + ': pilih PDF', async d => { await open(d); t[2](); }), quick = n => ALL.flatMap(g => g[1]).find(t => t[1] === n);
function home() {
  const b = $('hbody'), q = $('hq').value.trim().toLowerCase(); b.replaceChildren(); $('fab').hidden = tab === 'tools'; $('hq').placeholder = tab === 'tools' ? 'Cari alat' : 'Cari file';
  for (const t of document.querySelectorAll('[data-tab]')) t.setAttribute('aria-selected', t.dataset.tab === tab);
  if (tab === 'tools') { const l = ALL.map(([g, x]) => [g, x.filter(t => t[1].toLowerCase().includes(q) || g.toLowerCase().includes(q))]).filter(x => x[1].length); b.append(...toolList(fromHome, l)); if (!l.length) { const n = el('div', 'none'); n.append(el('b', '', 'Alatnya tidak ditemukan'), 'Coba kata lain, misalnya gabung atau kunci.'); b.append(n); } return; }
  if (tab === 'home' && !q) { const k = el('div', 'quick'); for (const [n, short] of [['Ubah teks dan gambar', 'Edit PDF'], ['Gabung file', 'Gabung'], ['Kompres PDF', 'Kompres'], ['Foto ke PDF', 'Foto ke PDF'], ['PDF ke Word', 'Ke Word'], ['Tanda tangan', 'Tanda tangan']]) { const t = quick(n), c = el('button'); c.append(icon(t[0]), short); k.append(act(c, () => fromHome(t))); } b.append(k); }
  const l = S.docs.filter(d => (q || tab !== 'star' || d.star) && d.name.toLowerCase().includes(q)); b.append(el('h2', '', q ? 'Hasil pencarian' : tab === 'star' ? 'Berbintang' : 'Terakhir dibuka')); for (const d of l) b.append(fileRow(d));
  if (!l.length) { const n = el('div', 'none'); n.append(el('b', '', q ? 'Tidak ada yang cocok' : 'Belum ada file di sini'), q ? 'Coba kata lain dari nama filenya.' : tab === 'star' ? 'Buka menu titik tiga di sebuah file, lalu pilih Beri bintang.' : 'Ketuk tombol + untuk membuka PDF.'); b.append(n); }
}
for (const t of document.querySelectorAll('[data-tab]')) t.onclick = () => { tab = t.dataset.tab; $('hq').value = ''; home(); $('hbody').scrollTop = 0; };
$('hq').oninput = home;
const goHome = () => { flush().then(() => { if (!$('home').hidden) home(); }); S.cur = null; setTool(null); show('home'); home(); };
$('fab').onclick = () => sheet('Mau mulai dari mana?', '', [item('folder', 'Buka file', 'PDF, Word, atau Excel dari perangkat', () => $('fPdf').click()), item('imgs', 'Foto ke PDF', 'Ambil foto atau pilih dari galeri', () => startJoin(true)), item('join', 'Gabung file', 'Satukan PDF dan foto', () => startJoin()), item('press', 'Kompres PDF', 'Perkecil ukuran file', () => startPress())]);
$('fPdf').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) await openAny(f.name, new Uint8Array(await f.arrayBuffer())); };
$('fOffice').onchange = $('fPdf').onchange;
const pickDoc = (title, fn) => !S.docs.length ? ($('fPdf').click()) : sheet(title, '', S.docs.map(d => { const r = el('button', 'tl'); r.append(pic(d), names(d.name, `${count(d)} halaman`)); return act(r, async () => { shut(); if (await need(d)) fn(d); }); }));
function docMenu(d, inside) {
  sheet(d.name, `${count(d)} halaman, ${sizeText(d.size)}`, [item('dl', 'Simpan ke perangkat', '', () => saveDoc(d)), item('share', 'Bagikan', '', () => shareDoc(d)), item('print', 'Cetak', '', async () => { if (await need(d)) printDocs([d]); }), ...(inside ? [item('redo', 'Ulangi', d.redo.length ? '' : 'Tidak ada yang bisa diulangi', redo), item('eye', 'Tampilan', 'Dua halaman, mode malam, layar penuh', viewSheet), item('flag', d.mark === d.page ? 'Hapus penanda halaman ini' : 'Tandai halaman ini', '', () => { d.mark = d.mark === d.page ? 0 : d.page; remember(d); toast(d.mark ? `Halaman ${d.mark} ditandai.` : 'Penanda dihapus.'); }), ...(d.mark && d.mark !== d.page ? [item('flag', `Ke halaman ${d.mark} yang ditandai`, '', () => host.goTo(d.mark))] : [])] : []), item('press', 'Kompres', '', async () => { if (await need(d)) startPress(d); }), item('join', 'Gabung dengan file lain', '', async () => { if (await need(d)) startJoin(false, d); }), item('star', d.star ? 'Hapus bintang' : 'Beri bintang', '', () => { d.star = !d.star; remember(d); if (!inside) home(); }), item('pen', 'Ganti nama', '', () => rename(d)), item('info', 'Info dokumen', '', async () => { if (!inside && !await open(d)) return; $('bProps').click(); }),
    ...(inside ? [] : [item('trash', 'Hapus dari daftar', '', () => { erase(d); })])]);
}
async function erase(d) { if (store.on && !await modal('Hapus dari PinaPDF?', 'Salinan di dalam aplikasi dihapus, termasuk perubahan yang belum Anda simpan ke perangkat. File aslinya tetap ada.', [['Batal', null], ['Hapus', 1, 'main']])) return; S.docs.splice(S.docs.indexOf(d), 1); store.drop(d.id); home(); toast('Dihapus dari daftar. File aslinya tetap ada.'); }
async function shareDoc(d) { if (await need(d)) share(d.name, await bytesOf(d)); }
async function rename(d) { const i = el('input'); i.value = stem(d.name); if (await modal('Ganti nama', field('Nama file', i), [['Batal', null], ['Simpan', 1, 'main']]) && i.value.trim()) { d.name = stem(i.value.trim()) + '.pdf'; remember(d); S.cur === d ? head() : home(); } }
async function saveDoc(d) { try { if (!await need(d)) return; if (await keep(d.name, await bytesOf(d))) toast(`${d.name} tersimpan.`); } catch (x) { console.warn(x); toast('File belum tersimpan.'); } }
host.ready = (name, bytes, extras, files) => { // hasil sebuah alat
  const pdf = /\.pdf$/i.test(name), many = files && files.length > 1; sheet(many ? `${files.length} file sudah jadi` : 'File sudah jadi', many ? `Dibungkus dalam ${name}, ${sizeText(bytes.length)}.` : `${name}, ${sizeText(bytes.length)}.`, [btns(...(pdf ? [['Buka', async () => { shut(); const d = await host.openBytes(name, bytes); if (!d) return; }]] : []), ['Simpan', async () => { shut(); if (await keep(extras?.length ? name.replace(/\.[^.]+$/, '.zip') : name, extras?.length ? await zip([{ name, bytes }, ...extras]) : bytes)) toast(`${name} tersimpan.`); }, 'main']), item('share', 'Bagikan', '', async () => share(extras?.length ? name.replace(/\.[^.]+$/, '.zip') : name, extras?.length ? await zip([{ name, bytes }, ...extras]) : bytes))]);
};
host.printed = async (name, bytes, n, size) => { if (!info.demo) return print(name, bytes, size); const d = host.ready; d(name, bytes); $('sheet').querySelector('h2').textContent = 'Siap dicetak'; $('sheet').querySelector('p').textContent = `${n} lembar. Di aplikasi aslinya, pilihan printer Android langsung terbuka.`; };

// ---------- Membaca ----------
const pagesEl = $('pages'); let seen = null, renderT = 0, numT = 0, two = 0; // two: 0 satu halaman, 1 berdampingan, 2 berdampingan dengan sampul terpisah
async function open(d) {
  if (!await need(d)) return false; S.cur = d; zoom = 1; show('read'); if (S.docs[0] !== d) { S.docs.splice(S.docs.indexOf(d), 1); S.docs.unshift(d); } d.when = Date.now(); remember(d); $('fbar').hidden = true; finds = []; on.show.forEach(f => f(d)); setTool(null); layout(); pagesEl.scrollTop = 0; pagesEl.scrollLeft = 0; where(); return true;
}
const fitW = () => pagesEl.clientWidth;
function size(b) { const v = viewport(b.P, 1), w = two ? (fitW() - 6) / 2 * zoom : fitW() * zoom; b.style.width = w + 'px'; b.style.height = w * v.height / v.width + 'px'; }
function layout() {
  seen?.disconnect(); seen = new IntersectionObserver(l => { for (const e of l) { e.target.near = e.isIntersecting; if (e.isIntersecting) paint(e.target); else { e.target.done = null; e.target.drawn = false; e.target.querySelector('.pg')?.remove(); } } }, { root: pagesEl, rootMargin: '120% 0px' });
  pagesEl.replaceChildren(...S.cur.pages.map((P, i) => { const b = el('div', 'page'); b.P = P; b.i = i; b.dataset.i = i; b.append(el('canvas', 'ov')); size(b); pen(b); seen.observe(b); return b; })); head();
}
function head() { $('rName').textContent = S.cur.name; $('rInfo').textContent = `${S.cur.pages.length} halaman`; $('rUndo').disabled = !S.cur.undo.length; }
async function paint(b) {
  const P = b.P, z = zoom * (two ? .5 : 1); if (b.done?.P === P && b.done.z === z) return; const mine = b.done = { P, z }; const v = viewport(P, 1);
  try { const c = await renderPage(P, Math.min(4, b.clientWidth / v.width * Math.min(2.5, devicePixelRatio || 1))); if (b.done !== mine) return; c.className = 'pg'; b.querySelector('.pg')?.remove(); b.prepend(c); b.drawn = true; over(b, liveOf(b)); layer(b); } catch (x) { if (b.done === mine) b.done = null; console.warn(x.message); }
}
function layer(b) { b.querySelector('.lay')?.remove(); if (b.P !== S.cur?.pages[b.i]) return; const m = el('div', 'lay'); b.append(m); const v = viewport(b.P, b.clientWidth / viewport(b.P, 1).width); for (const f of on.paint) f(S.cur, b.P, b.i, m, v); }
function over(b, live) { // coretan yang sedang dibuat dan hasil pencarian
  const c = b.querySelector('.ov'), r = Math.min(2, devicePixelRatio || 1), W = Math.round(b.clientWidth * r); c.width = W; c.height = Math.round(b.clientHeight * r); const g = c.getContext('2d'), v = viewport(b.P, W / viewport(b.P, 1).width);
  const f = finds.map((q, n) => ({ ...q, n })).filter(q => q.P === b.P).map(q => ({ t: 'mark', k: 'hl', c: q.n === fi ? '#ff9800' : '#ffe14d', a: .75, quads: q.quads })), all = live ? [...f, live] : f; c.classList.toggle('soft', all.every(isSoft)); if (all.length) drawAnn(g, all, v); if (tool === 'edit' && E?.b !== b) outline(b, g, v);
}
function where() { const m = pagesEl.scrollTop + pagesEl.clientHeight * .4; let n = 1; for (const b of pagesEl.children) if (b.offsetTop <= m) n = b.i + 1; if (S.cur) { S.cur.page = n; $('num').textContent = `${n} / ${S.cur.pages.length}`; $('num').classList.remove('off'); clearTimeout(numT); numT = setTimeout(() => $('num').classList.add('off'), 1600); } }
pagesEl.onscroll = where; new ResizeObserver(() => { if (S.cur && !$('read').hidden) setZoom(zoom, 0, 0); }).observe(pagesEl);
function setZoom(z, x, y) {
  z = Math.max(.35, Math.min(6, z)); const k = z / zoom, sx = (pagesEl.scrollLeft + x) * k - x, sy = (pagesEl.scrollTop + y - 10) * k + 10 - y; zoom = z; for (const b of pagesEl.children) if (b.P) size(b); pagesEl.scrollLeft = sx; pagesEl.scrollTop = sy; clearTimeout(renderT); renderT = setTimeout(() => { for (const b of pagesEl.children) if (b.near) { paint(b); if (liveOf(b)) over(b, E.a); } }, 160);
}
let pinch = null; const mid = t => { const r = pagesEl.getBoundingClientRect(); return [(t[0].clientX + t[1].clientX) / 2 - r.left, (t[0].clientY + t[1].clientY) / 2 - r.top, Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)]; };
pagesEl.addEventListener('touchstart', e => { if (e.touches.length === 2) { pinch = mid(e.touches); drop?.(); e.preventDefault(); } else if (DRAW.includes(tool) && e.cancelable && !e.target.closest('.forms')) e.preventDefault(); }, { passive: false });
pagesEl.addEventListener('touchmove', e => { if (pinch && e.touches.length === 2) { e.preventDefault(); const m = mid(e.touches); pagesEl.scrollLeft += pinch[0] - m[0]; pagesEl.scrollTop += pinch[1] - m[1]; setZoom(zoom * m[2] / pinch[2], m[0], m[1]); pinch = m; } }, { passive: false });
pagesEl.addEventListener('touchend', () => { pinch = null; }); pagesEl.addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); const r = pagesEl.getBoundingClientRect(); setZoom(zoom * Math.exp(-e.deltaY / 300), e.clientX - r.left, e.clientY - r.top); }, { passive: false });

// ---------- Mengubah ----------
host.askPass = n => askPass(n); host.save = d => saveDoc(d); host.repaint = () => { for (const b of pagesEl.children) if (b.near && b.drawn) layer(b); };
host.goTo = n => { const b = pagesEl.children[n - 1]; if (b) { pagesEl.scrollTop = b.offsetTop - 8; where(); } };
host.openBytes = async (name, bytes) => { const d = await addDoc(name, bytes); if (d) await open(d); return d; };
host.reopen = async (path, page) => { const d = S.docs.find(d => d.path === path); if (!d) return toast('PDF asalnya sudah tidak ada di daftar.'); if (d !== S.cur) await open(d); show('read'); host.goTo(page); };
host.commit = (d, pages, page) => { d.undo.push(d.pages); d.redo = []; host.apply(d, pages, page); };
host.apply = (d, pages, page) => { d.pages = pages; later(d); const ids = new Set(pages.map(P => P.id)); for (const id of d.sel) if (!ids.has(id)) d.sel.delete(id); if (d === S.cur) { if (page) d.page = page; refresh(); if (page && !$('read').hidden) host.goTo(Math.min(page, pages.length)); } if (!$('org').hidden) grid(); on.pages.forEach(f => f(d)); };
const patch = (i, o) => commit(S.cur, S.cur.pages.map((P, k) => k === i ? { ...P, ...o } : P));
function refresh() {
  const old = [...pagesEl.children].map(b => b.P.id).join(), now = S.cur.pages.map(P => P.id).join(); S.cur.page = Math.min(S.cur.page, S.cur.pages.length);
  if (old !== now || [...pagesEl.children].some((b, i) => b.P.rot !== S.cur.pages[i].rot)) { const t = pagesEl.scrollTop; layout(); pagesEl.scrollTop = t; } else for (const b of pagesEl.children) if (b.P !== S.cur.pages[b.i]) { b.P = S.cur.pages[b.i]; b.drawn = false; if (b.near) paint(b); else b.done = null; }
  head(); where();
}
function travel(a, b) { const d = S.cur, p = d?.[a].pop(); if (!p) return; d[b].push(d.pages); host.apply(d, p); }
const undo = () => { if (E) { settle(); setTool('edit'); } travel('undo', 'redo'); }, redo = () => travel('redo', 'undo');
$('rUndo').onclick = $('oUndo').onclick = $('bUndo').onclick = undo; $('rBack').onclick = () => tool ? setTool(null) : goHome(); $('rMore').onclick = () => docMenu(S.cur, true);
const addAnn = (i, a) => commit(S.cur, S.cur.pages.map((P, k) => k === i ? { ...P, ann: [...P.ann, { id: uid(), when: Date.now(), who: pref.get('author', ''), ...a }] } : P));

const SOFT = ['#ffd400', '#7ddc6f', '#7cc4ff', '#ff9ec2'], HARD = ['#d3261c', '#1557a8', '#1b7237', '#14284a'], SAY = { '#ffd400': 'kuning', '#7ddc6f': 'hijau', '#7cc4ff': 'biru', '#ff9ec2': 'merah muda', '#d3261c': 'merah', '#1557a8': 'biru', '#1b7237': 'hijau', '#14284a': 'biru tua' };
const MARKUP = [['hl', 'hl', 'Sorot', 'Geser di atas teks'], ['ul', 'ul', 'Garis bawah', 'Geser di atas teks'], ['sq', 'sq', 'Gelombang', 'Geser di atas teks'], ['st', 'st', 'Coret', 'Geser di atas teks'], ['pen', 'pen', 'Pena', 'Coret di halaman'], ['mark', 'mark', 'Stabilo', 'Coret di halaman'], ['erase', 'erase', 'Penghapus', 'Usap coretan untuk menghapusnya'], ['note', 'bub', 'Catatan', 'Ketuk letak catatannya'], ['stamp', 'stamp', 'Stempel'], ['list', 'list', 'Daftar']];
const SHAPES = [['addt', 'Teks'], ['img', 'Gambar'], ['rect', 'Kotak'], ['line', 'Garis'], ['cover', 'Penutup'], ['black', 'Hitamkan']], DRAW = ['hl', 'ul', 'sq', 'st', 'text', 'pen', 'mark', 'erase', 'rect', 'line', 'cover', 'black', 'snap'], TEXTY = ['hl', 'ul', 'sq', 'st', 'text'];
const palette = t => ['hl', 'mark', 'note'].includes(t) ? SOFT : ['ul', 'sq', 'st', 'pen', 'rect', 'line'].includes(t) ? HARD : [], color = { hl: '#ffd400', mark: '#ffd400', note: '#ffd400', ul: '#1557a8', sq: '#d3261c', st: '#d3261c', pen: '#d3261c', rect: '#d3261c', line: '#d3261c' };
const swatches = (list, now, pick) => list.map(c => { const b = el('button', 'sw'); b.style.setProperty('--c', c); b.setAttribute('aria-label', 'Warna ' + (SAY[c] || '')); b.setAttribute('aria-pressed', c === now); return act(b, () => pick(c)); });
const chip = (ic, text, on, fn) => { const b = el('button', 'chip'); b.append(icon(ic), text); b.setAttribute('aria-pressed', !!on); return act(b, fn); };
function setTool(t) {
  if (E) settle(); if (t) $('toast').hidden = true; tool = t; $('put')?.remove(); placing = null; for (const b of pagesEl.children) if (b.near) over(b); const o = $('opt'), draw = DRAW.includes(t); pagesEl.classList.toggle('draw', draw); $('tb').hidden = !!t; o.hidden = !t; o.className = ''; o.replaceChildren(); if (t === 'edit') return editBar(o); if (!t || t === 'put') return;
  const m = MARKUP.find(x => x[0] === t), row = el('div', 'rw'), low = el('div', 'rw lo'), hint = m?.[3] || { text: 'Geser di atas teks yang mau disalin', snap: 'Tarik kotak di bagian yang mau diambil', rect: 'Tarik untuk membuat kotak', line: 'Tarik untuk membuat garis', cover: 'Tarik di atas bagian yang mau ditutup', black: 'Tarik di atas teks yang mau dihitamkan' }[t]; o.className = 'col';
  if (m) { for (const [k, ic, n] of MARKUP) row.append(chip(ic, n, k === t, () => k === 'stamp' ? askStamp() : k === 'list' ? host.comments() : setTool(k))); o.append(row); requestAnimationFrame(() => row.querySelector('[aria-pressed=true]')?.scrollIntoView({ inline: 'center', block: 'nearest' })); }
  low.append(el('p', '', hint), ...swatches(palette(t), color[t], c => { color[t] = c; setTool(t); }), act(el('button', 'main', 'Selesai'), () => setTool(['rect', 'line', 'cover', 'black'].includes(t) ? 'edit' : null))); o.append(low);
}
for (const b of document.querySelectorAll('#tb [data-tool]')) b.onclick = () => { const t = b.dataset.tool; if (t === 'all') return host.allTools(); if (!editable()) return; if (t === 'org') organize(); else if (t === 'sign') askSign(); else setTool(t); };

// Letak tiap potongan teks dalam koordinat PDF
const words = new WeakMap();
function textOf(P) { const p = P.ocr || proxy(P); if (!words.has(p)) words.set(p, P.ocr ? Promise.resolve(P.ocr.map(w => { const c = Math.cos(w.ang * Math.PI / 180), d = Math.sin(w.ang * Math.PI / 180); return { s: w.s, x: w.x, y: w.y, u: [c, d], n: [-d, c], w: w.w, h: w.h }; })) : p.getTextContent().then(t => t.items.filter(x => x.str?.trim()).map(x => { const [a, b, c, d, e, f] = x.transform, l = Math.hypot(a, b) || 1, m = Math.hypot(c, d) || 1, h = x.height || m; return { s: x.str, x: e, y: f, u: [a / l, b / l], n: [c / m, d / m], w: x.width, h }; }))); return words.get(p); }
// Lebar huruf tidak sama, jadi letak huruf ke-i diukur, bukan dibagi rata
const rul = el('canvas').getContext('2d'); rul.font = '100px Arial,"Liberation Sans",Roboto,sans-serif'; const frac = (s, i) => i <= 0 ? 0 : i >= s.length ? 1 : rul.measureText(s.slice(0, i)).width / (rul.measureText(s).width || 1), charAt = (s, f) => { let i = 0; while (i < s.length - 1 && frac(s, i + 1) <= f) i++; return i; };
const quad = (t, a, b) => { const at = (k, o) => [t.x + t.u[0] * k + t.n[0] * o, t.y + t.u[1] * k + t.n[1] * o], x0 = t.w * a, x1 = t.w * b, top = t.h * .92, low = -t.h * .24; return [...at(x0, top), ...at(x1, top), ...at(x0, low), ...at(x1, low)]; };
const said = (list, p, q) => { if (p[0] > q[0] || (p[0] === q[0] && p[1] > q[1])) [p, q] = [q, p]; let out = ''; for (let i = p[0]; i <= q[0]; i++) { const s = list[i].s; let a = 0, b = s.length; if (i === p[0]) { a = charAt(s, p[1]); while (a > 0 && s[a - 1] !== ' ') a--; } if (i === q[0]) { b = Math.max(a, charAt(s, q[1])) + 1; while (b < s.length && s[b] !== ' ') b++; } out += (out ? ' ' : '') + s.slice(a, b); } return out.trim(); };
const paperAt = (c, v, [x, y]) => { const [X, Y] = v.convertToViewportPoint(x, y), p = c.getContext('2d').getImageData(Math.max(0, Math.min(c.width - 1, Math.round(X))), Math.max(0, Math.min(c.height - 1, Math.round(Y))), 1, 1).data; return '#' + [p[0], p[1], p[2]].map(n => n.toString(16).padStart(2, '0')).join(''); };
function near(list, x, y) { // potongan teks terdekat dan letaknya, 0 sampai 1
  let best = null, bd = 1e9; list.forEach((t, i) => { const dx = x - t.x, dy = y - t.y, k = dx * t.u[0] + dy * t.u[1], o = dx * t.n[0] + dy * t.n[1], ox = k < 0 ? -k : k > t.w ? k - t.w : 0, oy = o < -t.h * .3 ? -t.h * .3 - o : o > t.h ? o - t.h : 0, d = ox + oy * 4; if (d < bd) { bd = d; best = [i, Math.max(0, Math.min(1, k / (t.w || 1)))]; } }); return best;
}
function span(list, p, q) { // dibulatkan ke kata utuh
  if (p[0] > q[0] || (p[0] === q[0] && p[1] > q[1])) [p, q] = [q, p]; const out = [];
  for (let i = p[0]; i <= q[0]; i++) { const t = list[i], n = t.s.length; let a = 0, b = n; if (i === p[0]) { a = charAt(t.s, p[1]); while (a > 0 && t.s[a - 1] !== ' ') a--; } if (i === q[0]) { b = Math.max(a, charAt(t.s, q[1])) + 1; while (b < n && t.s[b] !== ' ') b++; } out.push(quad(t, frac(t.s, a), frac(t.s, b))); } return out;
}
let drop = null; const rubs = (a, x, y) => isMark(a) && a.t !== 'note' && a.t !== 'stamp' && touch(a, x, y, 7);
function pen(b) {
  let live = null, from = null, list = null, start = null, left = null, p0 = null; const vw = () => viewport(b.P, b.clientWidth / viewport(b.P, 1).width), at = e => { const r = b.getBoundingClientRect(); return vw().convertToPdfPoint(Math.max(0, Math.min(r.width, e.clientX - r.left)), Math.max(0, Math.min(r.height, e.clientY - r.top))); };
  const end = () => { live = from = start = left = null; drop = null; over(b); };
  b.onpointerdown = async e => {
    if (!e.isPrimary || e.button || e.target.closest('.forms')) return; start = [e.clientX, e.clientY, e.timeStamp]; if (!DRAW.includes(tool)) return; b.setPointerCapture(e.pointerId); const p = p0 = at(e), t = tool; drop = end;
    if (t === 'pen' || t === 'mark') { live = { t: 'ink', c: color[t], w: t === 'pen' ? 2 : 14, a: t === 'pen' ? 1 : .4, pts: [...p, ...p] }; over(b, live); } else if (t === 'line') live = { t: 'ink', c: color.line, w: 1.5, a: 1, pts: [...p, ...p] }; else if (t === 'erase') { left = b.P.ann; live = { t: 'erase' }; }
    else if (!TEXTY.includes(t)) { const c = b.querySelector('.pg'); live = { t: 'rect', x: p[0], y: p[1], w: 0, h: 0, ang: rotation(b.P), ...(t === 'rect' ? { c: color.rect, sw: 1.5 } : t === 'snap' ? { c: '#1557a8', sw: 1.2 } : { fill: t === 'black' ? '#000000' : c ? paperAt(c, viewport(b.P, c.width / viewport(b.P, 1).width), p) : '#ffffff' }) }; }
    else { live = { t: 'mark', k: t === 'text' ? 'hl' : t, c: t === 'text' ? '#7cc4ff' : color[t], ...(t === 'hl' || t === 'text' ? { a: HL } : {}), quads: [] }; const mine = live; list = await textOf(b.P); if (live === mine) { from = near(list, ...p); if (!from) { toast('Halaman ini tidak punya teks. Kalau hasil scan, jalankan OCR dulu.', 'OCR', () => $('bOcr').click()); end(); } } }
  };
  b.onpointermove = e => {
    if (!live) return; const p = at(e); if (live.t === 'erase') { const n = left.filter(a => !rubs(a, ...p)); if (n.length !== left.length) { left = n; const keep = b.P; b.P = { ...keep, ann: n }; paint(b); b.P = keep; } return; }
    if (live.t === 'ink') { if (tool === 'line') live.pts = [...p0, ...p]; else live.pts.push(...p); } else if (live.t === 'rect') { const r = b.getBoundingClientRect(), v = vw(), x0 = start[0] - r.left, y0 = start[1] - r.top, x1 = Math.max(0, Math.min(r.width, e.clientX - r.left)), y1 = Math.max(0, Math.min(r.height, e.clientY - r.top)), [x, y] = v.convertToPdfPoint(Math.min(x0, x1), Math.max(y0, y1)); Object.assign(live, { x, y, w: Math.abs(x1 - x0) / v.scale, h: Math.abs(y1 - y0) / v.scale }); } else if (from) { const to = near(list, ...p); live.quads = span(list, from, to); live.said = said(list, from, to); } else return; over(b, live);
  };
  b.onpointerup = e => {
    const s = start, a = live, t = tool, rest = left, tap = s && Math.hypot(e.clientX - s[0], e.clientY - s[1]) < 8 && e.timeStamp - s[2] < 400, was = b.P.ann; end(); if (!s) return;
    if (a?.t === 'erase') { if (rest !== was) patch(b.i, { ann: rest }); return; } if (a) { const { said: words, ...c } = a; if (t === 'text') { if (c.quads.length) host.picked(b.i, words, c.quads); return; } if (t === 'snap') { if (c.w > 6 && c.h > 6) host.snapped(b.i, c); return; } if (c.t === 'ink' ? c.pts.length > 6 || t === 'line' : c.t === 'rect' ? c.w > 3 && c.h > 3 : c.quads.length) addAnn(b.i, c); if (['rect', 'line', 'cover', 'black'].includes(t)) setTool('edit'); return; }
    if (!tap) return; if (!tool) onTap(b, at(e), e); else if (tool === 'edit' && E?.kind !== 'text') tapEdit(b, at(e)); else if (tool === 'note') { const [x, y] = at(e); addAnn(b.i, { t: 'note', c: color.note, x: x - 10, y: y + 10, text: '' }); setTool(null); host.card(b.i, S.cur.pages[b.i].ann.at(-1).id); }
  };
  b.onpointercancel = end;
}
let tapT = 0; function onTap(b, [x, y], e) {
  if ($('phone').classList.contains('full')) return unfull();
  if (e.timeStamp - tapT < 320) { tapT = 0; const r = pagesEl.getBoundingClientRect(); return setZoom(zoom > 1.2 ? 1 : 2.2, e.clientX - r.left, e.clientY - r.top); } tapT = e.timeStamp;
  const hit = [...b.P.ann].reverse().find(a => isMark(a) ? touch(a, x, y, 6) : a.img && x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h); if (!hit || S.cur.src.locked) return;
  host.card(b.i, hit.id);
}

// Stempel dan tanda tangan: ditaruh dulu, digeser dan diperbesar, lalu ditempel
let placing = null;
// ---------- Kotak pilihan: geser, ubah ukuran (titik sudut), dan putar (pegangan atas) ----------
// m: titik tengah, lebar, tinggi, dan putaran searah jarum jam, pada tampilan halaman berskala 1
const spot = (v, a) => { const q = sigBox(a).map(p => v.convertToViewportPoint(...p)); let r = ((v.rotation - a.ang) % 360 + 360) % 360; if (r > 180) r -= 360; return { cx: (q[0][0] + q[2][0]) / 2, cy: (q[0][1] + q[2][1]) / 2, w: a.w, h: a.h, r }; };
const toPdf = (v, m) => { const t = m.r * Math.PI / 180, c = Math.cos(t), d = Math.sin(t), [x, y] = v.convertToPdfPoint(m.cx - m.w / 2 * c - m.h / 2 * d, m.cy - m.w / 2 * d + m.h / 2 * c); return { x, y, w: m.w, h: m.h, ang: ((v.rotation - m.r) % 360 + 360) % 360 }; };
function frame(b, v, m, node, { size = true, turn = true, moved, tap } = {}) {
  $('put')?.remove(); const p = el('div'), knob = el('i'), spin = el('u'), ratio = m.h / m.w; p.id = 'put'; still(p); if (node) p.append(node); if (size) p.append(knob); if (turn) { spin.append(icon('rot')); p.append(spin); }
  const draw = () => { m.cx = Math.max(0, Math.min(v.width, m.cx)); m.cy = Math.max(0, Math.min(v.height, m.cy)); p.style.cssText = `left:${(m.cx - m.w / 2) / v.width * 100}%;top:${(m.cy - m.h / 2) / v.height * 100}%;width:${m.w / v.width * 100}%;height:${m.h / v.height * 100}%;transform:rotate(${m.r}deg)`; }; b.append(p); spin.className = (m.cy - m.h / 2) * b.clientWidth / v.width < 52 ? 'low' : ''; draw(); let g = null;
  p.onpointerdown = e => { e.stopPropagation(); p.setPointerCapture(e.pointerId); const R = b.getBoundingClientRect(), k = b.clientWidth / v.width, c = [R.left + m.cx * k, R.top + m.cy * k]; g = { x: e.clientX, y: e.clientY, m: { ...m }, k, c, d: Math.hypot(e.clientX - c[0], e.clientY - c[1]) || 1, t: e.timeStamp, go: false, what: e.target === knob ? 'size' : e.target.closest?.('u') ? 'turn' : 'move' }; };
  p.onpointermove = e => {
    if (!g) return; const dx = e.clientX - g.x, dy = e.clientY - g.y; if (!g.go && Math.hypot(dx, dy) < 4) return; g.go = true;
    if (g.what === 'move') { m.cx = g.m.cx + dx / g.k; m.cy = g.m.cy + dy / g.k; } else if (g.what === 'size') { m.w = Math.max(14, Math.min(v.width * 1.5, g.m.w * Math.hypot(e.clientX - g.c[0], e.clientY - g.c[1]) / g.d)); m.h = m.w * ratio; }
    else { let a = Math.atan2(e.clientY - g.c[1], e.clientX - g.c[0]) * 180 / Math.PI + (spin.className ? -90 : 90); const n = Math.round(a / 90) * 90; a = Math.abs(a - n) < 4 ? n : Math.round(a); m.r = a > 180 ? a - 360 : a <= -180 ? a + 360 : a; } draw(); moved?.(m);
  };
  p.onpointerup = p.onpointercancel = e => { e.stopPropagation(); const q = g; g = null; if (e.type === 'pointerup' && q && !q.go && q.what === 'move' && e.timeStamp - q.t < 400) tap?.(); }; return draw;
}
const centre = (b, v, h) => Math.max(8, Math.min(v.height - h - 8, (pagesEl.scrollTop + pagesEl.clientHeight * .5 - b.offsetTop) / (b.clientWidth / v.width) - h / 2));
function place(node, w, h, done, after = null) { // w dan h dalam titik PDF
  setTool('put'); const b = pagesEl.children[S.cur.page - 1], v = viewport(b.P, 1), m = { cx: v.width / 2, cy: centre(b, v, h) + h / 2, w, h, r: 0 }; placing = m; frame(b, v, m, node);
  $('opt').replaceChildren(el('p', '', 'Geser, putar, atau tarik titik sudutnya'), act(el('button', '', 'Batal'), () => setTool(after)), act(el('button', 'main', 'Tempel'), () => { const a = { ...done, ...toPdf(v, m) }; setTool(after); addAnn(b.i, a); }));
}

// ---------- Edit isi: teks, gambar, dan objek yang sudah ada ----------
let E = null; // { b, P (halaman semula), a, old, page, was, kind: 'sel' dipilih, 'text' sedang diketik }
const INKS = ['#14284a', '#d3261c', '#1557a8', '#1b7237'], movable = a => (a.t === 'text' && a.text) || a.img || a.t === 'rect' || a.t === 'stamp' || a.t === 'ink', liveOf = b => E?.b === b && !E.a.img ? E.a : undefined;
function editBar(o) { const row = el('div', 'rw'), low = el('div', 'rw lo'); o.className = 'col'; for (const [ic, n] of SHAPES) row.append(chip(ic === 'black' ? 'cover' : ic, n, false, () => ic === 'addt' ? addText() : ic === 'img' ? $('fPut').click() : setTool(ic))); low.append(el('p', '', 'Ketuk teks atau gambar yang mau diubah'), act(el('button', 'main', 'Selesai'), () => setTool(null))); o.append(row, low); for (const b of pagesEl.children) if (b.near) over(b); }
async function outline(b, g, v) { // garis tipis: bagian yang bisa diketuk
  const P = b.P, list = [...fresh(P, await runsOf(P)).map(r => r.cover), ...await picsOf(P), ...P.ann.filter(a => movable(a) && a.t !== 'ink')]; if (P !== b.P || tool !== 'edit' || E?.b === b) return; g.save(); g.strokeStyle = '#1557a8'; g.globalAlpha = .5; g.lineWidth = v.scale * .6; for (const a of list) { g.beginPath(); sigBox(a).forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...v.convertToViewportPoint(...p))); g.closePath(); g.stroke(); } g.restore();
}
async function tapEdit(b, [x, y]) {
  if (E) { settle(); setTool('edit'); } const P = b.P, old = P.ann.findLast(a => movable(a) && (a.t === 'ink' ? touch(a, x, y, 6) : inBox(a, x, y))); if (old) return choose(b, old, old);
  const r = fresh(P, await runsOf(P)).findLast(r => inBox(r.cover, x, y)), im = r ? null : (await picsOf(P)).findLast(a => inBox(a, x, y)); if (b.P !== P || tool !== 'edit' || E) return;
  if (r) { const c = b.querySelector('.pg'); if (c) choose(b, objectOf(P, r, c, viewport(P, c.width / viewport(P, 1).width))); } else if (im) { try { const t = await takeOut(P, im); if (b.P === P && tool === 'edit' && !E) choose(b, t.a, null, t.page); } catch (x) { console.warn(x); toast('Gambar ini tidak bisa diubah.'); } }
  else if (!(await runsOf(P)).length) toast('Halaman ini tidak punya teks. Kalau hasil scan, jalankan OCR dulu.', 'OCR', () => $('bOcr').click());
}
const mark = a => JSON.stringify([a.x, a.y, a.w, a.h, a.ang, a.size, a.text, a.c, a.b, a.pts]); // untuk mengetahui ada perubahan atau tidak
function begin(b, a, old, kind, page) { $('toast').hidden = true; E = { b, P: b.P, a, old, kind, page: page || b.P, was: mark(a) }; b.P = { ...E.page, ann: E.page.ann.filter(x => x !== old) }; b.done = null; paint(b); over(b, liveOf(b)); for (const o of pagesEl.children) if (o.near && o !== b) over(o); }
function closeEdit() { const { b, P } = E; E = null; $('edt').hidden = true; $('put')?.remove(); if (b.isConnected && b.P !== S.cur?.pages[b.i]) { b.P = S.cur?.pages[b.i] || P; b.done = null; paint(b); } }
function keepObject(a) { const used = a?.words; if (a) { a = { ...a }; delete a.words; } const { b, old, page } = E, i = b.i, ann = page.ann.filter(x => x !== old); closeEdit(); patch(i, { cut: page.cut, view: page.view, ann: a ? [...ann, a] : ann, ...(used?.length && page.ocr ? { ocr: page.ocr.filter(w => !used.includes(w)) } : {}) }); return a; }
const settle = () => E.kind === 'sel' && mark(E.a) !== E.was ? keepObject(E.a) : closeEdit(); // pindah atau putar langsung tersimpan; Urungkan membatalkannya
function removeObject() { const a = E.a; keepObject(a.t === 'text' && a.cover ? { ...a, text: '', w: 4 } : null); setTool('edit'); }
function choose(b, a, old = null, page) { begin(b, a, old, 'sel', page); grip(); }
function grip() { // memasang kotak pilihan untuk E
  E.kind = 'sel'; $('edt').hidden = true; const { b, a } = E, v = viewport(b.P, 1), o = $('opt'), text = a.t === 'text', ink = a.t === 'ink'; let m;
  if (ink) { const q = bounds(a), [x0, y0] = v.convertToViewportPoint(q[0], q[1]), [x1, y1] = v.convertToViewportPoint(q[2], q[3]); m = { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: Math.abs(x1 - x0), h: Math.abs(y1 - y0), r: 0 }; } else m = spot(v, a);
  const from = { ...m }, moved = () => { if (ink) { const p = v.convertToPdfPoint(from.cx, from.cy), q = v.convertToPdfPoint(m.cx, m.cy), by = l => l.map((n, k) => n + q[k % 2] - p[k % 2]); E.a = { ...a, pts: by(a.pts), ...(a.more ? { more: a.more.map(by) } : {}) }; } else E.a = { ...a, ...toPdf(v, m), ...(text ? { size: Math.round(a.size * m.w / from.w * 10) / 10 } : {}) }; if (!a.img) over(b, E.a); };
  const draw = frame(b, v, m, a.img ? Object.assign(new Image(), { src: a.img, alt: '' }) : null, { size: !ink, turn: !ink, moved, tap: text ? () => type() : null }); over(b, liveOf(b)); const low = el('div', 'rw'), turn = ib('rot', 'Putar 90 derajat', () => { m.r = m.r + 90 > 180 ? m.r - 270 : m.r + 90; draw(); moved(); });
  low.append(ib('trash', text ? 'Hapus teks' : 'Hapus', removeObject), ...(ink ? [] : [turn]), ...(text ? [chip('edit', 'Ubah teks', false, () => type())] : []), el('span', 'sp'), act(el('button', 'main', 'Selesai'), () => { settle(); setTool('edit'); })); o.className = 'col'; o.hidden = false; o.replaceChildren(low);
}
function type(isNew) { // mengetik: kotaknya di atas supaya tidak tertutup papan ketik
  E.kind = 'text'; const { b, a } = E, v = viewport(b.P, 1), t = $('eT'); t.value = a.text; $('opt').hidden = true; const m = spot(v, a), draw = frame(b, v, m, null, { size: false, turn: false, moved: () => { const g = toPdf(v, m); E.a = { ...E.a, x: g.x, y: g.y }; over(b, E.a); } });
  const up = () => { E.a = { ...keepTop(E.a, sized({ ...E.a, text: t.value || ' ' })), text: t.value }; Object.assign(m, spot(v, E.a)); draw(); over(b, E.a); $('eS').textContent = String(Math.round(E.a.size * 10) / 10); $('eB').setAttribute('aria-pressed', E.a.b); for (const s of document.querySelectorAll('#eC .sw')) s.setAttribute('aria-pressed', s.c === E.a.c); }; t.oninput = up;
  const set = o => { E.a = keepTop(E.a, sized({ ...E.a, ...o, text: t.value || ' ' })); up(); }; $('eM').onclick = () => set({ size: Math.max(4, Math.round(E.a.size) - 1) }); $('eP').onclick = () => set({ size: Math.min(200, Math.round(E.a.size) + 1) }); $('eB').onclick = () => set({ b: !E.a.b }); $('eC').replaceChildren(...[...new Set([a.c, ...INKS])].slice(0, 4).map((c, i) => { const s = el('button', 'sw'); s.c = c; s.style.setProperty('--c', c); s.setAttribute('aria-label', i ? 'Warna ' + (SAY[c] || i) : 'Warna semula'); return act(s, () => set({ c })); }));
  const quit = () => { closeEdit(); setTool('edit'); }; $('eD').hidden = !!isNew; $('eD').onclick = removeObject; $('eX').onclick = () => { if (isNew) return quit(); E.a = a; grip(); };
  $('eOk').onclick = () => { const text = plain(t.value), swapped = text !== t.value.replace(/\s+$/, ''); if (!text) return isNew ? quit() : removeObject(); const n = keepTop(E.a, sized({ ...E.a, text })), i = b.i; if (!isNew && mark(n) === E.was) { E.a = n; return grip(); } const kept = keepObject(n), pg = pagesEl.children[i], now = S.cur.pages[i].ann.find(x => x.id === kept.id); if (now) choose(pg, now, now); if (swapped) toast('Huruf yang belum didukung diganti tanda tanya.'); };
  $('edt').hidden = false; up(); requestAnimationFrame(() => { if (!E) return; const k = b.clientWidth / v.width; if (k * a.size < 15) setZoom(Math.min(3, zoom * 16 / (k * a.size)), 0, 0); const z = b.clientWidth / v.width; pagesEl.scrollTop = b.offsetTop + (m.cy - m.h / 2) * z - 70; pagesEl.scrollLeft = (m.cx - m.w / 2) * z - 24; over(b, E.a); }); t.focus({ preventScroll: true }); if (!isNew) t.setSelectionRange(t.value.length, t.value.length);
}
function addText() { if (E) { settle(); } const b = pagesEl.children[S.cur.page - 1], v = viewport(b.P, 1), [x, y] = v.convertToPdfPoint(v.width * .15, centre(b, v, 20) + 17); begin(b, newText(x, y, rotation(b.P)), null, 'text'); type(true); }
host.move = (i, id) => { setTool('edit'); const b = pagesEl.children[i], a = S.cur.pages[i].ann.find(x => x.id === id); if (a) choose(b, a, a); };
$('fPut').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const p = await photo(f), img = p.pic.toDataURL('image/jpeg', .88), k = Math.min(260 / p.w, 260 / p.h); place(Object.assign(new Image(), { src: img, alt: '' }), p.w * k, p.h * k, { t: 'img', img }, 'edit'); } catch { toast('Gambar itu tidak bisa dibuka.'); } };
const STOCK = (lang === 'id' ? ['LUNAS', 'DISETUJUI', 'DITERIMA', 'DITOLAK', 'RAHASIA', 'SALINAN', 'DRAF'] : ['PAID', 'APPROVED', 'RECEIVED', 'REJECTED', 'CONFIDENTIAL', 'COPY', 'DRAFT']).map((s, i) => [s, ['#c0261c', '#1b7237', '#1557a8', '#c0261c', '#c0261c', '#1557a8', '#56627a'][i]]);
function askStamp() {
  const d = el('div', 'sts'), own = pref.get('stempel', []), dated = check('Sertakan nama dan tanggal', pref.get('stempel-tgl', true)); dated.input.onchange = () => pref.set('stempel-tgl', dated.input.checked);
  const use = (s, c) => { shut(); const sub = dated.input.checked ? plain([pref.get('author', ''), new Date().toLocaleDateString(LOC, { day: 'numeric', month: 'short', year: 'numeric' })].filter(Boolean).join(', ')) : '', z = stampSize(s, sub, 54), a = { t: 'stamp', label: s, sub, c }, k = 4, cv = el('canvas'); cv.width = z.w * k; cv.height = z.h * k; drawMark(cv.getContext('2d'), { ...a, x: 0, y: 0, ...z, ang: 0 }, { scale: k, rotation: 0, convertToViewportPoint: (x, y) => [x * k, (z.h - y) * k] }); place(cv, z.w, z.h, a); };
  for (const [s, c] of [...own, ...STOCK]) { const b = el('button', '', s); b.style.setProperty('--c', c); d.append(act(b, () => use(s, c))); }
  sheet('Pilih stempel', '', [d, dated, item('plus', 'Buat stempel sendiri', '', async () => { const t = el('input'), c = select([['#c0261c', 'Merah'], ['#1557a8', 'Biru'], ['#1b7237', 'Hijau'], ['#14284a', 'Biru tua']], '#c0261c'); t.maxLength = 40; if (await modal('Buat stempel', [field('Tulisan', t), field('Warna', c)], [['Batal', null], ['Simpan', 1, 'main']]) && t.value.trim()) { pref.set('stempel', [[plain(t.value), c.value], ...own].slice(0, 12)); askStamp(); } }), ...(own.length ? [item('trash', 'Hapus stempel buatan sendiri', '', () => { pref.set('stempel', []); askStamp(); })] : [])]);
}
let mySign = null; const keepSign = s => { mySign = s; window.pinapdf.store('signature', s && JSON.stringify(s)); }; window.pinapdf.load('signature').then(s => { try { mySign = s ? JSON.parse(s) : null; } catch { /* rusak */ } });
const useSign = s => place(Object.assign(new Image(), { src: s.img, alt: '' }), 150, 150 * s.h / s.w, { t: 'sig', img: s.img });
function askSign() {
  if (!mySign) return drawNew(); const im = el('div', 'mine'); im.append(Object.assign(new Image(), { src: mySign.img, alt: 'Tanda tangan tersimpan' })); sheet('Tanda tangan', 'Ini gambar biasa, bukan tanda tangan digital bersertifikat.', [im, btns(['Pakai yang ini', () => { shut(); useSign(mySign); }, 'main']), item('pen', 'Buat yang baru', '', drawNew), item('trash', 'Hapus dari HP ini', '', () => { keepSign(null); toast('Tanda tangan tersimpan sudah dihapus. Yang sudah ditempel tidak berubah.'); })]);
}
function drawNew() {
  const c = el('canvas'); still(c); c.id = 'pad'; let down = false, last = null; const g = c.getContext('2d'), k = 3, set = () => { g.strokeStyle = '#14284a'; g.lineWidth = 2.6 * k; g.lineCap = g.lineJoin = 'round'; }, wipe = () => { c.width = c.width; set(); };
  const done = () => { const p = g.getImageData(0, 0, c.width, c.height).data; let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2) if (p[(y * c.width + x) * 4 + 3] > 12) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } if (x1 < 0) return toast('Goreskan tanda tangan Anda dulu.'); const t = el('canvas'); t.width = x1 - x0 + 17; t.height = y1 - y0 + 17; t.getContext('2d').drawImage(c, 8 - x0, 8 - y0); keepSign({ img: t.toDataURL('image/png'), w: t.width, h: t.height }); shut(); useSign(mySign); };
  sheet('Tanda tangan di sini', 'Goreskan dengan jari, atau ambil dari foto.', [c, btns(['Ulangi', wipe], ['Pakai', done, 'main']), (() => { const r = el('button', 'tl'); r.append(icon('imgs'), names('Ambil dari foto', 'Latar putihnya dihapus otomatis')); return act(r, () => $('fSign').click()); })()]); c.width = c.clientWidth * k; c.height = c.clientHeight * k; set();
  $('fSign').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const im = await createImageBitmap(f); wipe(); const z = Math.min(c.width / im.width, c.height / im.height); g.drawImage(im, (c.width - im.width * z) / 2, (c.height - im.height * z) / 2, im.width * z, im.height * z); const d = g.getImageData(0, 0, c.width, c.height), p = d.data; for (let i = 0; i < p.length; i += 4) { const l = Math.min(p[i], p[i + 1], p[i + 2]); if (l > 150) p[i + 3] = Math.min(p[i + 3], Math.max(0, (225 - l) * 3.4)); } g.putImageData(d, 0, 0); } catch { toast('Gambar itu tidak bisa dibuka.'); } };
  const at = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * k, (e.clientY - r.top) * k]; }; c.onpointerdown = e => { c.setPointerCapture(e.pointerId); down = true; last = at(e); }; c.onpointermove = e => { if (!down) return; const p = at(e); g.beginPath(); g.moveTo(...last); g.lineTo(...p); g.stroke(); last = p; }; c.onpointerup = c.onpointercancel = () => { down = false; };
}

// ---------- Komentar ----------
const KINDS = { hl: 'Sorotan', ul: 'Garis bawah', sq: 'Garis gelombang', st: 'Coret teks', note: 'Catatan tempel', stamp: 'Stempel', rect: 'Kotak', sig: 'Tanda tangan', sign: 'Tanda tangan' }, kind = a => a.t === 'ink' ? (a.a < 1 ? 'Stabilo' : 'Coretan pena') : a.t === 'rect' && a.fill ? 'Penutup' : KINDS[a.k || a.t] || 'Objek', when = t => t ? new Date(t).toLocaleString(LOC, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
host.card = (i, id) => {
  const d = S.cur, a0 = d.pages[i].ann.find(a => a.id === id); if (!a0) return; const put = o => { const P = d.pages[i], a = P.ann.find(x => x.id === id); if (a) commit(d, d.pages.map((Q, k) => k === i ? { ...Q, ann: Q.ann.map(x => x === a ? { ...a, ...o, when: Date.now() } : x) } : Q)); }, parts = [], talk = isMark(a0), t = el('textarea'), re = el('input');
  if (talk) { t.value = a0.text || ''; t.placeholder = 'Tulis komentar'; t.rows = 3; t.setAttribute('aria-label', 'Isi komentar'); parts.push(t); for (const q of a0.re || []) { const b = el('div', 're'); b.append(el('small', '', [q.who, when(q.when)].filter(Boolean).join(', ')), el('p', '', q.text)); parts.push(b); } if (a0.text) { re.placeholder = 'Balas'; re.setAttribute('aria-label', 'Balas'); parts.push(re); } }
  const soft = (a0.t === 'mark' && a0.k === 'hl') || a0.t === 'note' || (a0.t === 'ink' && a0.a < 1), row = el('div', 'btns sws'), key = a0.fill ? 'fill' : 'c'; if (a0.t !== 'sig') { row.append(...swatches(a0.fill ? ['#ffffff', '#000000'] : soft ? SOFT : HARD, a0[key], c => { done = true; const text = t.value.trim(); shut(); put({ [key]: c, ...(talk && text !== (a0.text || '') ? { text } : {}) }); })); parts.push(row); } let done = false;
  if (['stamp', 'sig', 'rect'].includes(a0.t)) parts.push(item('hand', 'Pindahkan, ubah ukuran, atau putar', '', () => host.move(i, id))); parts.push(btns(['Hapus', () => { done = true; shut(); commit(d, d.pages.map((Q, k) => k === i ? { ...Q, ann: Q.ann.filter(x => x.id !== id) } : Q)); }], ['Selesai', shut, 'main']));
  sheet(kind(a0) + (a0.t === 'stamp' ? ' ' + a0.label : ''), [a0.who, when(a0.when)].filter(Boolean).join(', '), parts, { shut: () => { if (done || !talk) return; const text = t.value.trim(), ans = re.value.trim(), o = {}; if (text !== (a0.text || '')) o.text = text; if (ans) o.re = [...(a0.re || []), { who: pref.get('author', ''), when: Date.now(), text: ans }]; if (Object.keys(o).length) put(o); } }); if (a0.t === 'note' && !a0.text) t.focus();
};
const comments = d => d.pages.flatMap((P, i) => P.ann.filter(isMark).map(a => ({ a, i, P })));
host.comments = () => {
  const l = comments(S.cur), who = el('input'); who.value = pref.get('author', ''); who.placeholder = 'Nama Anda di komentar'; who.setAttribute('aria-label', 'Nama Anda di komentar'); who.onchange = () => pref.set('author', who.value.trim().slice(0, 60)); setTool(null);
  sheet(l.length ? `${l.length} komentar` : 'Belum ada komentar', l.length ? '' : 'Pakai Sorot, Garis bawah, atau Catatan untuk menandai dokumen.', [who, ...l.map(({ a, i }) => { const r = el('button', 'tl'), dot = el('span', 'dot'); dot.style.background = a.c; r.append(dot, names(a.t === 'stamp' ? a.label : a.text || kind(a), [`Halaman ${i + 1}`, kind(a), a.who].filter(Boolean).join(', '))); return act(r, () => { shut(); host.goTo(i + 1); host.card(i, a.id); }); }), ...(l.length ? [btns(['Buat ringkasan PDF', () => { shut(); summary(S.cur); }, 'main'])] : [])]);
};
async function summary(d) {
  const l = comments(d); if (!l.length) return toast('PDF ini belum punya komentar.'); const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`); let html = '', last = -1;
  for (const { a, i, P } of l) { if (i !== last) html += `<h2>${L2('Halaman', 'Page')} ${i + 1}</h2>`; last = i; let t = ''; if (a.t === 'mark') { const w = await textOf(P), q = a.quads; t = q.length ? said(w, near(w, q[0][4] + 1, (q[0][1] + q[0][5]) / 2), near(w, q.at(-1)[6] - 1, (q.at(-1)[3] + q.at(-1)[7]) / 2)) : ''; } html += `<div class="c" style="border-color:${a.c}"><b>${esc(L2(kind(a), T(kind(a))))}${a.t === 'stamp' ? ': ' + esc(a.label) : ''}</b> <small>${esc([a.who, when(a.when)].filter(Boolean).join(', '))}</small>${t ? `<blockquote>${esc(t)}</blockquote>` : ''}${a.text ? `<p>${esc(a.text)}</p>` : ''}${(a.re || []).map(r => `<p class="r">${esc((r.who ? r.who + ': ' : '') + r.text)}</p>`).join('')}</div>`; }
  try { const pdf = await window.pinapdf.htmlToPdf(`<style>@page{size:A4;margin:18mm}h1{font-size:18pt;margin:0 0 4mm}h2{font-size:13pt;margin:7mm 0 2mm}.c{border-left:3px solid;padding:0 0 0 3mm;margin:0 0 4mm}small{color:#5b6475}blockquote{margin:1mm 0;color:#444}p{margin:1mm 0;white-space:pre-wrap}.r{margin-left:6mm}</style><h1>${L2('Ringkasan komentar', 'Comment summary')}</h1><small>${esc(d.name)}</small>${html}`); await host.openBytes(free(`${L2('Ringkasan komentar', 'Comment summary')} - ${stem(d.name)}.pdf`), pdf); } catch (x) { console.warn(x); toast('Ringkasan gagal dibuat.'); }
}
// ---------- Pilih teks dan potret ----------
host.picked = (i, text, quads) => { const mark = k => () => { shut(); addAnn(i, { t: 'mark', k, c: color[k], ...(k === 'hl' ? { a: HL } : {}), quads }); }; sheet('Teks terpilih', '', [el('p', 'quote', text), btns(['Salin', async () => { try { await copy(text); shut(); toast('Teks disalin.'); } catch { toast('Teks tidak bisa disalin di tampilan ini.'); } }, 'main']), item('note', 'Masukkan ke buku catatan', '', () => snap.note({ type: 'text', text, rects: quads.map(q => [q[4], q[5], q[2], q[3]]), page: i + 1 })), item('hl', 'Sorot', '', mark('hl')), item('ul', 'Garis bawah', '', mark('ul')), item('st', 'Coret', '', mark('st'))]); };
host.snapped = async (i, a) => {
  const P = S.cur.pages[i], full = await renderPage(P, 300 / 72), v = viewport(P, full.width / viewport(P, 1).width), q = sigBox(a).map(p => v.convertToViewportPoint(...p)), x = Math.min(...q.map(p => p[0])), y = Math.min(...q.map(p => p[1])), c = el('canvas'); c.width = Math.round(a.w * v.scale); c.height = Math.round(a.h * v.scale); c.getContext('2d').drawImage(full, -x, -y); full.width = 0; const view = el('div', 'shot'); view.append(c);
  sheet('Potongan halaman', '', [view, btns(['Simpan PNG', async () => { const b = await blobBytes(await toBlob(c)); shut(); if (await keep(`${stem(S.cur.name)} - ${L2('hal', 'page')} ${i + 1}.png`, b)) toast('Gambar tersimpan.'); }, 'main']), item('note', 'Masukkan ke buku catatan', '', () => snap.note({ type: 'img', img: c.toDataURL('image/png'), w: a.w, h: a.h, rects: [[a.x, a.y, a.x + a.w, a.y + a.h]], page: i + 1 })), item('print', 'Cetak potongan ini', '', () => printDocs([S.cur], { crop: { w: a.w, h: a.h, n: i + 1, name: '', canvas: c } }))]);
};

// ---------- Cari teks ----------
let finds = [], fi = 0, findT;
async function find() {
  const q = $('fq').value.trim().toLowerCase(), d = S.cur; finds = []; fi = 0; if (q) for (const P of d.pages) for (const t of await textOf(P)) { const s = t.s.toLowerCase(); let i = -1; while ((i = s.indexOf(q, i + 1)) >= 0) finds.push({ P, quads: [quad(t, frac(t.s, i), frac(t.s, i + q.length))] }); } if (d !== S.cur || $('fq').value.trim().toLowerCase() !== q) return; goFind(0);
}
function goFind(n) { fi = finds.length ? (n + finds.length) % finds.length : 0; $('fn').textContent = !$('fq').value.trim() ? '' : finds.length ? `${fi + 1} dari ${finds.length}` : 'Tidak ada'; for (const b of pagesEl.children) over(b); const f = finds[fi]; if (!f) return; const b = [...pagesEl.children].find(x => x.P === f.P); if (!b) return; const v = viewport(b.P, b.clientWidth / viewport(b.P, 1).width), [, y] = v.convertToViewportPoint(f.quads[0][0], f.quads[0][1]); pagesEl.scrollTop = b.offsetTop + y - pagesEl.clientHeight * .35; }
$('rFind').onclick = () => { setTool(null); $('fbar').hidden = false; $('fq').focus(); }; $('fX').onclick = () => { $('fbar').hidden = true; $('fq').value = ''; find(); }; $('fq').oninput = () => { clearTimeout(findT); findT = setTimeout(find, 200); }; $('fNext').onclick = () => goFind(fi + 1); $('fq').onkeydown = e => { if (e.key === 'Enter') goFind(fi + 1); };

// ---------- Atur halaman ----------
const fresh2 = l => l.map(P => ({ ...P, id: uid() })), after = d => d.sel.size ? d.pages.findLastIndex(P => d.sel.has(P.id)) + 1 : d.page;
function organize() { setTool(null); if (!editable()) return; S.cur.sel = new Set(); show('org'); grid(); }
const thumbs = new WeakMap();
function grid() {
  const d = S.cur; $('oGrid').replaceChildren(...d.pages.map((P, i) => { const b = el('button'), w = el('div'); b.append(w, String(i + 1)); b.setAttribute('aria-pressed', d.sel.has(P.id)); b.setAttribute('aria-label', 'Halaman ' + (i + 1)); if (thumbs.has(P)) w.append(thumbs.get(P)); else thumbOf(P, 110).then(c => { thumbs.set(P, c); w.replaceChildren(c); }); return act(b, () => { d.sel.has(P.id) ? d.sel.delete(P.id) : d.sel.add(P.id); b.setAttribute('aria-pressed', d.sel.has(P.id)); bar(); }); })); bar();
}
function bar() { const n = S.cur.sel.size; $('oInfo').textContent = n ? `${n} dari ${S.cur.pages.length} dipilih` : 'Ketuk halaman untuk memilih'; for (const b of document.querySelectorAll('[data-o]')) b.disabled = !n && !['ins', 'blank', 'split', 'all'].includes(b.dataset.o); $('oUndo').disabled = !S.cur.undo.length; }
$('oBack').onclick = () => { S.cur.sel.clear(); show('read'); setZoom(zoom, 0, 0); };
function insert(list) { const d = S.cur, c = fresh2(list), at = after(d); d.sel = new Set(c.map(P => P.id)); commit(d, [...d.pages.slice(0, at), ...c, ...d.pages.slice(at)], at + 1); }
async function blankPage() { const d = S.cur; if (!editable()) return; const v = viewport(d.pages[d.page - 1], 1), x = await PDFDocument.create(); x.addPage([v.width, v.height]); insert(pagesOf(await openSource(await x.save()))); toast('Halaman kosong ditambahkan.'); }
$('fIns').onchange = async e => { const l = [...e.target.files]; e.target.value = ''; const ps = []; for (const f of l) { const s = await loadSource(f.name, new Uint8Array(await f.arrayBuffer())); if (s?.locked) toast(f.name + ' dikunci, jadi tidak bisa disisipkan.'); else if (s) ps.push(...pagesOf(s)); } if (ps.length) { insert(ps); toast(`${ps.length} halaman disisipkan.`); } };
async function split() {
  const d = S.cur; if (!editable()) return; if (d.pages.length < 2) return toast('Dokumen ini hanya punya satu halaman.'); const how = select([['each', 'Satu file tiap halaman'], ['every', 'Tiap beberapa halaman'], ['after', 'Setelah halaman tertentu']], 'each'), n = el('input'), f = field('Jumlah halaman', n), bad = el('p', 'small bad'); n.inputMode = 'numeric'; n.value = 2; bad.hidden = true; const sync = () => { f.hidden = how.value === 'each'; f.firstChild.nodeValue = how.value === 'every' ? 'Jumlah halaman tiap file' : 'Potong setelah halaman (contoh 2, 5)'; }; how.onchange = sync; sync(); let cuts = null;
  const ok = () => { const N = d.pages.length; if (how.value === 'each') cuts = [...Array(N - 1).keys()].map(i => i + 1); else if (how.value === 'every') { const k = parseInt(n.value); cuts = k > 0 && k < N ? [...Array(Math.ceil(N / k) - 1).keys()].map(i => (i + 1) * k) : null; } else { const q = n.value.trim() && ranges(n.value, N - 1); cuts = q ? [...new Set(q)].map(i => i + 1).sort((a, b) => a - b) : null; } bad.hidden = !!cuts; bad.textContent = `Isi antara 1 dan ${N - 1}.`; if (cuts) bad.closest('dialog').close(); };
  await modal('Pisah PDF', ['File aslinya tidak berubah.', field('Cara memisah', how), f, bad], [['Batal', null], ['Pisahkan', ok, 'main']]); if (!cuts) return; const files = [], edge = [0, ...cuts, d.pages.length], pr = progress('Memisahkan PDF…'); try { for (let i = 0; i < edge.length - 1; i++) { if (pr.cancelled) return; pr.set(i / (edge.length - 1)); files.push({ name: `${stem(d.name)} - ${L2('bagian', 'part')} ${i + 1}.pdf`, bytes: await build(d.pages.slice(edge[i], edge[i + 1])) }); } } catch (x) { console.warn(x); return toast('PDF gagal dipisahkan.'); } finally { pr.done(); } const here = S.cur; for (const q of files.slice(0, 20).reverse()) await addDoc(q.name, q.bytes); S.cur = here; window.pinapdf.saveMany(files);
}
async function flatten() {
  const d = S.cur; if (!editable()) return; const q = select([[150, '150 DPI, file kecil'], [300, '300 DPI, untuk dicetak'], [600, '600 DPI, paling tajam']], 300); if (!await modal('Ratakan halaman', ['Semua halaman diubah menjadi gambar, termasuk coretan dan tanda tangannya. Teksnya tidak bisa dipilih lagi.', 'Hasilnya disimpan sebagai salinan. Dokumen ini tidak berubah.', field('Ketajaman', q)], [['Batal', null], ['Buat salinan', 1, 'main']])) return;
  const pr = progress('Meratakan halaman…'); try { const bytes = await build(d.pages, { raster: () => { if (pr.cancelled) throw new Error('batal'); return +q.value; }, onPage: n => pr.set(n / d.pages.length, `Halaman ${n} dari ${d.pages.length}`) }); pr.done(); host.ready(`${stem(d.name)} ${L2('(rata)', '(flat)')}.pdf`, bytes); } catch (x) { if (!pr.cancelled) { console.warn(x); toast('Halaman gagal diratakan.'); } } finally { pr.done(); }
}
for (const b of document.querySelectorAll('[data-o]')) b.onclick = async () => {
  const d = S.cur, o = b.dataset.o, p = [...d.pages], on = P => d.sel.has(P.id), spin = n => p.forEach((P, i) => { if (on(P)) { p[i] = { ...P, rot: (P.rot + n + 360) % 360 }; } });
  if (o === 'all') { d.sel = d.sel.size === p.length ? new Set() : new Set(p.map(P => P.id)); return grid(); } if (o === 'ins') return $('fIns').click(); if (o === 'blank') return blankPage(); if (o === 'split') return split();
  if (o === 'left') { for (let i = 1; i < p.length; i++) if (on(p[i]) && !on(p[i - 1])) [p[i - 1], p[i]] = [p[i], p[i - 1]]; } else if (o === 'right') { for (let i = p.length - 2; i >= 0; i--) if (on(p[i]) && !on(p[i + 1])) [p[i + 1], p[i]] = [p[i], p[i + 1]]; }
  else if (o === 'rot') spin(90); else if (o === 'rotl') spin(-90); else if (o === 'dup') return insert(p.filter(on));
  else if (o === 'del') { if (d.sel.size === p.length) return toast('Sisakan minimal satu halaman.'); commit(d, p.filter(P => !on(P))); return toast('Halaman dihapus.', 'Urungkan', undo); }
  else if (o === 'cut') return host.ready(`${stem(d.name)} - ${L2('sebagian', 'pages')}.pdf`, await build(p.filter(on)));
  if (p.some((P, i) => P !== d.pages[i])) commit(d, p);
};

// ---------- Gabung dan foto ke PDF ----------
const SIZES = { a4: [595.28, 841.89], f4: [609.45, 935.43] };
async function photo(f) { const c = imageCanvas(await createImageBitmap(f), 2400); return { name: f.name, jpg: await blobBytes(await toBlob(c, 'image/jpeg', .88)), pic: c, w: c.width, h: c.height }; }
function startJoin(photos, d) { setTool(null); if (d && isLocked(d)) return toast('PDF ini terkunci. Buka kuncinya dulu.'); work = { join: true, photos, items: d ? [{ name: d.name, d, range: '' }] : [], back: S.cur, size: 'a4', out: photos ? L2('Foto', 'Photos') : L2('Gabungan', 'Combined') }; show('work'); drawWork(); if (photos) $('fImg').click(); }
async function addFiles(l) {
  for (const f of l) try { const b = new Uint8Array(await f.arrayBuffer()); if (/^image\//.test(f.type)) { work.items.push(await photo(f)); continue; } let bytes = b, name = f.name; if (isOffice(name)) { bytes = await officeToPdf(name, b); if (!bytes) continue; name = pdfName(name); } else if (/\.txt$/i.test(name) || f.type === 'text/plain') { bytes = await textToPdf(new TextDecoder().decode(b)); name = pdfName(name); } const d = await addDoc(name, bytes); if (!d) continue; if (isLocked(d)) toast(name + ' dikunci, jadi tidak bisa dipakai.'); else if (work.join) work.items.push({ name, d, range: '' }); else work.list.push(d); } catch (x) { console.warn(x); toast(f.name + ' tidak bisa dibaca.'); } drawWork();
}
for (const i of ['fMix', 'fImg', 'fMany']) $(i).onchange = e => { const l = [...e.target.files]; e.target.value = ''; addFiles(l); };
function addSheet() {
  const mine = d => work.join ? work.items.some(x => x.d === d) : work.list.includes(d), rest = S.docs.filter(d => !shutDoc(d) && !mine(d)); sheet(work.join ? 'Tambah ke gabungan' : 'Tambah PDF', '', [item('folder', work.join ? 'PDF, Word, Excel, teks, atau gambar' : 'PDF dari perangkat', '', () => $(work.join ? 'fMix' : 'fMany').click()), ...(work.join ? [item('imgs', 'Foto dari kamera atau galeri', '', () => $('fImg').click())] : []), ...rest.map(d => { const r = el('button', 'tl'); r.append(pic(d), names(d.name, `${count(d)} halaman`)); return act(r, async () => { if (!await need(d)) return; work.join ? work.items.push({ name: d.name, d, range: '' }) : work.list.push(d); drawWork(); rest.length > 1 ? addSheet() : shut(); }); }), btns(['Selesai', shut, 'main'])]);
}
function drawWork() {
  const b = $('wBody'); b.replaceChildren(); if (!work.join) return drawPress(b); const count = x => x.d ? ranges(x.range, x.d.pages.length)?.length ?? 0 : 1, sum = () => { const n = work.items.reduce((s, x) => s + count(x), 0); $('wInfo').textContent = work.items.length ? `${work.items.length} file, ${n} halaman` : 'Urutannya bisa digeser'; }; $('wName').textContent = work.photos ? 'Foto ke PDF' : 'Gabung file'; sum();
  for (const x of work.items) {
    const r = el('div', 'row'), g = ib('grip', 'Geser urutan ' + x.name), p = el('span', 'pic'); g.className = 'ic g'; r.x = x; const q = x.d ? pic(x.d) : (p.append(x.pic), p), nm = names(x.name, x.d ? `${x.d.pages.length} halaman` : 'Foto, 1 halaman'); if (x.d?.pages.length > 1) { const i = el('input', 'rg'); i.value = x.range; i.placeholder = 'Semua halaman'; i.setAttribute('aria-label', 'Halaman yang dipakai dari ' + x.name); i.oninput = () => { x.range = i.value; i.classList.toggle('no', !ranges(i.value, x.d.pages.length)); sum(); }; nm.append(i); }
    r.append(g, q, nm, ib('x', 'Keluarkan ' + x.name, () => { work.items.splice(work.items.indexOf(x), 1); drawWork(); })); lift(g, r); b.append(r);
  }
  if (!work.items.length) { const e = el('div', 'none'); e.append(el('b', '', work.photos ? 'Belum ada foto' : 'Belum ada file'), work.photos ? 'Ambil foto dokumen atau pilih dari galeri. Satu foto menjadi satu halaman.' : 'Tambahkan PDF, foto, Word, Excel, atau teks yang mau disatukan.'); b.append(e); }
  const a = el('button', 'line add'); a.append(icon('plus'), work.photos ? 'Tambah foto' : 'Tambah file'); b.append(act(a, () => work.photos ? $('fImg').click() : addSheet()));
  if (work.items.length) { const o = el('div', 'set'), n = el('input'), z = select([['a4', 'A4, gambar di tengah'], ['f4', 'F4, gambar di tengah'], ['fit', 'Ikuti ukuran gambar']], work.size); n.value = work.out; n.oninput = () => { work.out = n.value; }; z.onchange = () => { work.size = z.value; }; o.append(field('Nama file hasil', n)); if (work.items.some(x => !x.d)) o.append(field('Ukuran halaman foto', z)); if (work.items.length > 2) o.append(btn('Urutkan menurut nama', () => { work.items.sort((a, b) => a.name.localeCompare(b.name, 'id', { numeric: true })); drawWork(); }, 'line')); b.append(o); }
  $('wGo').textContent = work.photos ? 'Buat PDF' : 'Gabungkan jadi PDF'; $('wGo').disabled = work.items.length < 1; $('wGo').onclick = doJoin;
}
function lift(g, r) { // geser untuk mengurutkan; panah atas dan bawah untuk papan ketik
  let y = 0; const move = (a, b) => { const l = work.items; l.splice(b, 0, ...l.splice(a, 1)); }; g.onpointerdown = e => { g.setPointerCapture(e.pointerId); y = e.clientY; r.classList.add('lift'); };
  g.onpointermove = e => { if (!r.classList.contains('lift')) return; let d = e.clientY - y; const p = r.previousElementSibling, n = r.nextElementSibling, i = work.items.indexOf(r.x); if (p?.x && d < -p.offsetHeight / 2) { y -= p.offsetHeight; d += p.offsetHeight; move(i, i - 1); r.after(p); } else if (n?.x && d > n.offsetHeight / 2) { y += n.offsetHeight; d -= n.offsetHeight; move(i, i + 1); r.before(n); } r.style.transform = `translateY(${d}px)`; }; g.onpointerup = g.onpointercancel = () => { r.classList.remove('lift'); r.style.transform = ''; };
  g.onkeydown = e => { const k = { ArrowUp: -1, ArrowDown: 1 }[e.key], i = work.items.indexOf(r.x); if (!k || i + k < 0 || i + k >= work.items.length) return; e.preventDefault(); move(i, i + k); drawWork(); $('wBody').querySelectorAll('.g')[i + k].focus(); };
}
async function doJoin() {
  const w = work; if (w.items.some(x => x.d && !ranges(x.range, x.d.pages.length))) return toast('Nomor halamannya belum tepat. Contoh yang benar: 1-3, 5.'); const set = waiting('Menyusun PDF'); try {
    const out = await PDFDocument.create(), l = w.items; for (const [i, x] of l.entries()) { set((i + .3) / l.length); if (x.d) { const s = await PDFDocument.load(await bytesOf(x.d), { updateMetadata: false }); for (const p of await out.copyPages(s, ranges(x.range, x.d.pages.length))) out.addPage(p); } else { const im = await out.embedJpg(x.jpg); if (w.size === 'fit') { const k = Math.min(1, 1200 / Math.max(x.w, x.h)); out.addPage([x.w * k, x.h * k]).drawImage(im, { x: 0, y: 0, width: x.w * k, height: x.h * k }); continue; } const [A, B] = SIZES[w.size], [W, H] = x.w > x.h ? [B, A] : [A, B], k = Math.min((W - 40) / x.w, (H - 40) / x.h); out.addPage([W, H]).drawImage(im, { x: (W - x.w * k) / 2, y: (H - x.h * k) / 2, width: x.w * k, height: x.h * k }); } }
    const bytes = await out.save(), d = await addDoc(free((stem(w.out.trim()) || L2('Gabungan', 'Combined')) + '.pdf'), bytes); unwait(); result(w.photos ? 'PDF sudah jadi' : 'File sudah digabung', `${d.pages.length} halaman, ${sizeText(bytes.length)}.`, d);
  } catch (x) { console.warn(x); unwait(); toast('Penggabungan gagal. Coba keluarkan file yang terakhir ditambahkan.'); }
}
const free = n => { let k = 1, s = n; while (S.docs.some(d => d.name === s)) s = `${stem(n)} ${++k}.pdf`; return s; };
function result(title, text, d, big) { sheet(title, '', [...(big ? [el('div', 'big', big)] : []), el('p', '', text), btns(['Simpan', () => { shut(); saveDoc(d); }], ['Buka', () => { shut(); open(d); }, 'main']), item('share', 'Bagikan ke WhatsApp, email, dan lainnya', '', () => shareDoc(d))]); }

// ---------- Kompres ----------
const LEVELS = [['Kualitas tinggi', 'Tetap bagus saat dicetak', 220, .85], ['Seimbang', 'Untuk email dan WhatsApp', 150, .74], ['Paling kecil', 'Untuk dibaca di layar', 96, .55], ['Target ukuran', 'Diusahakan tidak lebih dari ukuran ini']];
function startPress(d) { const go = d => { if (isLocked(d)) return toast('PDF ini terkunci. Buka kuncinya dulu.'); setTool(null); work = { list: [d], level: 1, max: pref.get('max', 2), back: S.cur }; show('work'); drawWork(); }; d ? go(d) : pickDoc('Kompres yang mana?', go); }
function drawPress(b) {
  const l = work.list; $('wName').textContent = 'Kompres PDF'; $('wInfo').textContent = l.length > 1 ? `${l.length} file` : 'File aslinya tidak diubah'; for (const d of l) { const r = el('div', 'row'); r.append(el('span', 'gap'), pic(d), names(d.name, `${d.pages.length} halaman, ${sizeText(d.size)}`)); if (l.length > 1) r.append(ib('x', 'Keluarkan ' + d.name, () => { l.splice(l.indexOf(d), 1); drawWork(); })); b.append(r); }
  const a = el('button', 'line add'); a.append(icon('plus'), 'Tambah file'); b.append(act(a, addSheet)); LEVELS.forEach(([n, s], i) => { const q = el('label', 'lv'), c = el('input'), t = names(n, s); c.type = 'radio'; c.name = 'lv'; c.checked = i === work.level; c.onchange = () => { work.level = i; if (m) m.hidden = i !== 3; }; q.append(c, t); let m = null; if (i === 3) { m = el('span', 'mb'); const k = el('input'); k.inputMode = 'decimal'; k.value = String(work.max).replace('.', ','); k.setAttribute('aria-label', 'Target ukuran dalam MB'); k.oninput = () => { work.max = parseFloat(k.value.replace(',', '.')) || 0; }; k.onfocus = () => { c.checked = true; work.level = 3; }; m.append(k, 'MB'); t.append(m); } b.append(q); });
  $('wGo').textContent = l.length > 1 ? `Kompres ${l.length} file` : 'Kompres'; $('wGo').disabled = !l.length; $('wGo').onclick = async () => {
    const w = work, lv = LEVELS[w.level]; if (w.level === 3) { if (!(w.max >= .05 && w.max <= 1000)) return toast('Isi target antara 0,05 dan 1000 MB.'); pref.set('max', w.max); } const set = waiting(l.length > 1 ? 'Mengompres file' : 'Mengompres ' + l[0].name), done = []; let from = 0, to = 0, miss = 0;
    try { for (const [i, d] of l.entries()) { const step = v => set((i + v) / l.length), a = await bytesOf(d); let z; if (w.level === 3) { const f = await fitSize(a, w.max * 1e6, { onStep: step }); z = f.bytes; if (!f.fit) miss++; } else z = await optimize(a, lv[2], lv[3], { onStep: step }); from += a.length; if (z.length > a.length * .97) { to += a.length; continue; } to += z.length; done.push(await addDoc(free(stem(d.name) + L2(' kecil.pdf', ' small.pdf')), z)); }
      unwait(); if (!done.length) return toast(l.length > 1 ? 'Semua file ini sudah ringkas.' : 'File ini sudah ringkas, jadi tidak bisa diperkecil lagi.'); const text = (done.length > 1 ? `${done.length} file baru ada di Beranda. ` : 'Teksnya tetap tajam. Disimpan sebagai file baru. ') + (miss ? 'Sebagian belum mencapai target; itu ukuran terkecil yang bisa.' : ''), big = `${sizeText(from)} menjadi ${sizeText(to)}`, h = 'Lebih kecil ' + Math.round((1 - to / from) * 100) + '%';
      if (done.length === 1) result(h, text, done[0], big); else sheet(h, '', [el('div', 'big', big), el('p', '', text), btns(['Ke Beranda', () => { shut(); goHome(); }], ['Simpan semua', async () => { shut(); if (await keep(L2('PDF terkompres.zip', 'Compressed PDFs.zip'), await zip(await Promise.all(done.map(async d => ({ name: d.name, bytes: await bytesOf(d) })))))) toast('Semua file tersimpan.'); }, 'main'])]);
    } catch (x) { console.warn(x); unwait(); toast('File ini tidak bisa dikompres.'); }
  };
}
$('wBack').onclick = () => { const b = work.back; work = null; if (b && S.docs.includes(b)) { S.cur = b; show('read'); setZoom(zoom, 0, 0); } else goHome(); };

// ---------- Cetak banyak, tampilan, bantuan ----------
async function printMany() { const box = el('div', 'many'), cs = S.docs.filter(d => !d.pages || d.src.canPrint).map(d => { const c = check(d.name, d === S.cur); c.d = d; return c; }); box.append(...cs); if (!await modal('Cetak banyak', box, [['Batal', null], ['Lanjut', 1, 'main']])) return; const l = []; for (const c of cs) if (c.input.checked && await need(c.d)) l.push(c.d); l.length ? printDocs(l) : toast('Pilih minimal satu dokumen.'); }
function seg(title, list, now, pick) { const d = el('div', 'seg'); d.append(el('span', '', title)); const r = el('div'); for (const [v, t] of list) { const b = el('button', '', t); b.setAttribute('aria-pressed', v === now); r.append(act(b, () => { pick(v); for (const x of r.children) x.setAttribute('aria-pressed', x === b); })); } d.append(r); return d; }
let tone = pref.get('tone', 'normal'); const dye = () => { pagesEl.dataset.tone = tone; }; dye();
const natural = w => { const b = pagesEl.children[S.cur.page - 1], v = viewport(b.P, 1), base = two ? (fitW() - 6) / 2 : fitW(); return w === 'page' ? Math.min(1, (pagesEl.clientHeight - 24) * v.width / v.height / base) : w === 'real' ? v.width * 96 / 72 / base : 1; };
function viewSheet() {
  sheet('Tampilan', '', [seg('Susunan', [[0, 'Satu halaman'], [1, 'Dua halaman'], [2, 'Dua, sampul terpisah']], two, v => { two = v; pagesEl.className = v ? 'two' + (v === 2 ? ' cov' : '') : ''; const p = S.cur.page; zoom = 1; layout(); host.goTo(p); }), seg('Warna', [['normal', 'Biasa'], ['night', 'Malam'], ['warm', 'Nyaman']], tone, v => { tone = v; pref.set('tone', v); dye(); }), seg('Ukuran', [['width', 'Selebar layar'], ['page', 'Satu layar'], ['real', 'Ukuran asli']], null, v => { const p = S.cur.page; setZoom(natural(v), 0, 0); host.goTo(p); }), item('rot', 'Putar halaman ini', '', () => { if (!editable()) return; const d = S.cur; commit(d, d.pages.map((P, i) => i === d.page - 1 ? { ...P, rot: (P.rot + 90) % 360 } : P)); }), item('full', 'Layar penuh', 'Ketuk halaman untuk keluar', () => { setTool(null); $('phone').classList.add('full'); window.PinaNative ? PinaNative.penuh(true) : document.documentElement.requestFullscreen?.().catch(() => {}); })]);
}
const unfull = () => { $('phone').classList.remove('full'); window.PinaNative?.penuh(false); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); };
const guide = () => sheet('Cara pakai', '', [['Perbesar', 'Cubit dengan dua jari, atau ketuk dua kali.'], ['Geser saat mencoret', 'Pakai dua jari. Satu jari untuk menggambar.'], ['Ubah komentar', 'Ketuk sorotan, coretan, stempel, atau catatan.'], ['Ubah isi', 'Pilih Edit, lalu ketuk teks atau gambar yang bergaris biru.'], ['Batalkan', 'Ketuk panah melengkung di kanan atas.']].map(([a, b]) => { const r = el('div', 'tl'); r.append(names(a, b)); return r; }));

// ---------- Mulai ----------
const fitDialogs = () => { const r = $('phone').getBoundingClientRect(), s = document.documentElement.style; s.setProperty('--px', r.left + 'px'); s.setProperty('--pw', r.width + 'px'); s.setProperty('--pb', innerHeight - r.bottom + 'px'); s.setProperty('--ph', r.height + 'px'); }; new ResizeObserver(fitDialogs).observe($('phone')); addEventListener('resize', fitDialogs); fitDialogs();
$('putText').onclick = () => { setTool('edit'); addText(); };
// File yang dibuka atau dibagikan dari aplikasi lain
async function incoming(l) {
  const files = []; for (const x of l) try { const r = await fetch(x.url); if (!r.ok) throw 0; files.push(new File([await r.blob()], x.nama, { type: x.jenis })); } catch { toast(x.nama + ' tidak bisa dibuka.'); } if (!files.length) return; shut();
  if (files.length === 1 && !/^image\//.test(files[0].type)) return openAny(files[0].name, new Uint8Array(await files[0].arrayBuffer())); startJoin(false); work.photos = files.every(f => /^image\//.test(f.type)); if (work.photos) work.out = L2('Foto', 'Photos'); await addFiles(files);
}
addEventListener('android:masuk', () => { const l = JSON.parse(window.PinaNative.masuk()); if (l.length) incoming(l); });
// Tombol kembali Android: menutup yang paling atas dulu. false = keluar dari aplikasi
window.kembali = () => {
  const d = [...document.querySelectorAll('dialog[open]')].at(-1); if (d) { if (d.dispatchEvent(new Event('cancel', { cancelable: true }))) d.close(); return true; } if (!$('sheet').hidden) { shut(); return true; }
  for (const [see, go] of [['#notes', '#nX'], ['#edt', '#eX'], ['#formBar', '#formNo'], ['#org', '#oBack'], ['#work', '#wBack']]) if (!document.querySelector(see).hidden) { document.querySelector(go).click(); return true; }
  if ($('phone').classList.contains('full')) { unfull(); return true; } if (!$('fbar').hidden) { $('fX').click(); return true; } if (!$('read').hidden) { $('rBack').click(); return true; } if (tab !== 'home' || $('hq').value) { tab = 'home'; $('hq').value = ''; home(); return true; } return false;
};
if (info.demo) { $('hbody').append(el('div', 'none', 'Menyiapkan file contoh')); const { samples } = await import('./samples.js'); for (const [n, f, w] of samples) try { await addDoc(n, await f(), w); if (!$('home').hidden) home(); } catch (x) { console.warn(n, x.message); } S.docs.find(d => /Katalog/.test(d.name)).star = true; }
else { document.body.classList.add('asli'); try { for (const r of await store.list()) S.docs.push(make(r, null)); } catch (x) { console.warn(x); } }
if (!S.cur && !work) home(); const first = window.PinaNative ? JSON.parse(window.PinaNative.masuk()) : []; if (first.length) incoming(first);
asker.mulai({ sheet, shut, btns, item, flush, busy: () => !!S.cur || !!work || !!first.length }); window.siap = true;
