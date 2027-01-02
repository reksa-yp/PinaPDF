// Pembaca: tab dokumen, tampilan halaman, zoom, cari, urungkan, dan simpan.
import { tr, $, el, icon, iconBtn, btn, toast, modal, pref, stem } from './ui.js';
import { isSoft } from './markup.js';
import { pdfjs, openSource, pagesOf, proxy, rotation, viewport, renderPage, drawAnn, image, pageText, paintPage, build, report } from './core.js';
export const S = { docs: [], cur: null };
export const on = { show: [], paint: [], pages: [], flush: [] }; // pengait untuk modul lain
const PX = 96 / 72, box = $('pages'); let run = 0, seen = null;
export const isLocked = d => d.pages.some(P => P.src.locked);
export const dirty = d => d.pages !== d.saved;
export function editable(d = S.cur) { if (!d) return false; if (isLocked(d)) { toast(tr`PDF ini dikunci, jadi hanya bisa dibaca.`); return false; } return true; }
const reportDirty = () => window.pinapdf.dirty(S.docs.filter(dirty).length);

export async function askPassword(name, wrong) {
  const i = el('input'); i.type = 'password'; i.id = 'pwI'; i.setAttribute('aria-label', tr`Kata sandi PDF`); i.autocomplete = 'off';
  return await modal(tr`PDF ini dikunci`, [wrong ? tr`Kata sandi salah, coba lagi.` : tr`Masukkan kata sandi untuk membuka ${name}.`, i], [[tr`Batal`, null], [tr`Buka`, 'ok', 'main']]) ? i.value : null;
}
export async function loadSource(name, bytes) {
  let cancelled = false;
  try { return await openSource(bytes, async w => { const p = await askPassword(name, w); cancelled = p == null; return p; }); }
  catch { if (!cancelled) toast(tr`${name} tidak bisa dibuka. File mungkin rusak atau bukan PDF.`); return null; }
}
export async function openBytes(name, bytes, path, { unsaved, page } = {}) {
  const open = path && S.docs.find(d => d.path === path); if (open) { show(open); if (page) goTo(page); return open; }
  const src = await loadSource(name, bytes); if (!src) return null;
  const pages = pagesOf(src), d = { name, path: path || null, pages, saved: unsaved ? null : pages, undo: [], redo: [], zoom: pref.get('zoom', 'width'), page: 1, top: 0, sel: new Set(), hits: [], hit: -1 };
  if (path) { d.mark = pref.get('mark:' + path, 0); window.pinapdf.remember(path); }
  d.page = Math.min(pages.length, page || d.mark || 1); S.docs.push(d); show(d); return d;
}
export async function openAny(name, bytes, path) { // Word, Excel, dan PowerPoint diubah dulu menjadi PDF baru
  const { isOffice, officeToPdf, pdfName, simpleNote } = await import('./office.js'); if (!isOffice(name)) return openBytes(name, bytes, path); const pdf = await officeToPdf(name, bytes); if (!pdf) return null;
  const d = await openBytes(pdfName(name), pdf, null, { unsaved: true }); if (d) { d.near = path; toast([tr`${name} sudah menjadi PDF. Simpan untuk menyimpannya.`, simpleNote()].filter(Boolean).join(' '), tr`Simpan`, () => save(d)); } return d;
}
export async function openFiles(files, join) {
  for (const f of files) {
    if (/\.(docx?|rtf|odt|xlsx?|ods|pptx?|odp)$/i.test(f.name)) { await openAny(f.name, new Uint8Array(await f.arrayBuffer()), await window.pinapdf.grant(f)); continue; }
    if (!/\.pdf$/i.test(f.name) && f.type !== 'application/pdf') { toast(tr`${f.name} bukan PDF. Pakai Gabung file untuk mengubahnya jadi PDF.`, tr`Gabung file`, () => join([f])); continue; }
    await openBytes(f.name, new Uint8Array(await f.arrayBuffer()), await window.pinapdf.grant(f));
  }
}
export const title = () => { const d = S.cur; return d ? (dirty(d) ? '* ' : '') + d.name + ' - PinaPDF' : 'PinaPDF'; };
export function show(d) {
  on.flush.forEach(f => f());
  S.cur = d; $('fbar').hidden = true; $('q').value = ''; if (d) { d.hits = []; d.hit = -1; }
  for (const c of document.querySelectorAll('[data-doc]')) c.disabled = !d; $('fname').textContent = d?.name || '';
  document.body.classList.toggle('nodoc', !d); if (!d) { run++; seen?.disconnect(); $('pg').value = ''; $('pn').textContent = ''; empty(); } else layout();
  chrome(); on.show.forEach(f => f(d));
}
async function empty() { // halaman awal
  const e = el('div', 'start'), art = el('div', 'art'), im = el('img'), w = el('div', 'do'), acts = el('div', 'big'), rec = el('div', 'recent'), ul = el('ul'); im.src = 'img/pina.png'; im.alt = ''; art.append(im);
  const act = (ic, title, sub, id, main) => { const b = btn(null, () => $(id).click(), main ? 'act main' : 'act'), t = el('span'); t.append(el('b', '', title), sub); b.append(icon(ic), t); acts.append(b); };
  act('open', tr`Buka PDF`, tr`Baca, edit, dan atur halaman`, 'bOpen', true); act('join', tr`Gabung file`, tr`Satukan PDF, gambar, dan teks`, 'mJoin'); act('press', tr`Kompres PDF`, tr`Perkecil ukuran file tanpa mengubah teks`, 'mComp'); act('out', tr`PDF ke Word, Excel, PowerPoint`, tr`Ubah PDF supaya isinya bisa diedit`, 'bExport'); act('office', tr`Word atau Excel ke PDF`, tr`Ubah dokumen Office menjadi PDF`, 'bOffice');
  rec.append(el('h3', '', tr`Terakhir dibuka`), ul); w.append(el('h2', '', tr`Mau mengerjakan apa?`), el('p', '', tr`Seret file ke mana saja di jendela ini, atau pilih di bawah.`), acts, rec); e.append(art, w); box.replaceChildren(e);
  const list = await window.pinapdf.recent(); if (!e.isConnected) return; if (!list.length) return ul.append(el('li', 'none', tr`File yang Anda buka akan muncul di sini.`));
  for (const f of list) { const li = el('li'), b = btn(null, () => reopen(f.path), 'rf'); b.append(el('b', '', f.name), el('small', '', f.dir)); b.title = f.path; li.append(b); ul.append(li); }
}
export async function reopen(path, page) {
  const name = path.split(/[\\/]/).pop(); const open = S.docs.find(d => d.path === path); if (open) { if (S.cur !== open) show(open); if (page) goTo(page); return open; }
  const bytes = await window.pinapdf.reopen(path); if (!bytes) { toast(tr`${name} tidak ditemukan. Mungkin sudah dipindah atau diganti nama.`, tr`Cari file`, () => $('fRead').click()); return null; }
  return openBytes(name, new Uint8Array(bytes), path, { page });
}
function chrome() { // tab, judul, tombol urungkan
  const d = S.cur; document.title = title(); reportDirty(); $('tabs').hidden = !S.docs.length;
  $('tabs').replaceChildren(...S.docs.map(x => {
    const t = el('div', 'tab' + (x === d ? ' on' : '')), n = btn((dirty(x) ? '* ' : '') + x.name, async () => { if (x === S.cur) return; await settle.f?.(); show(x); }, 'n'); n.title = (x.path || x.name) + (dirty(x) ? tr`\nAda perubahan yang belum disimpan` : '');
    t.append(n, iconBtn('x', tr`Tutup ${x.name}`, () => closeDoc(x))); return t;
  }));
  $('bUndo').disabled = !d?.undo.length; $('bRedo').disabled = !d?.redo.length; $('bMark').setAttribute('aria-pressed', !!d?.mark && d.mark === d.page);
}
export const settle = { f: null }; // isian formulir yang belum dipasang
export async function closeDoc(d) {
  if (!d) return true; await settle.f?.(); on.flush.forEach(f => f());
  if (dirty(d)) {
    const a = await modal(tr`Simpan perubahan?`, tr`${d.name} punya perubahan yang belum disimpan.`, [[tr`Batal`, null], [tr`Jangan simpan`, 'no'], [tr`Simpan`, 'yes', 'main']]);
    if (!a || (a === 'yes' && !await save(d))) return false;
  }
  const i = S.docs.indexOf(d); if (i < 0) return true; S.docs.splice(i, 1); if (d === S.cur) show(S.docs[Math.min(i, S.docs.length - 1)] || null); else chrome(); return true;
}

// Isi file di disk sudah diganti (misalnya setelah dikompres): muat ulang tab ini dari isi barunya.
export async function replaceDoc(d, bytes) {
  const src = await loadSource(d.name, bytes); if (!src) return; d.pages = d.saved = pagesOf(src); d.undo = []; d.redo = []; d.sel = new Set(); d.page = Math.min(d.page, d.pages.length); if (d === S.cur) show(d); else chrome();
}

// ---------- Perubahan, urungkan, simpan ----------
export function commit(d, pages, page) {
  d.undo.push({ pages: d.pages, page: d.page }); if (d.undo.length > 100) d.undo.shift(); d.redo = []; apply(d, pages, page);
}
function apply(d, pages, page) {
  const old = d.pages; d.pages = pages; const alive = new Set(pages.map(P => P.id)); for (const id of d.sel) if (!alive.has(id)) d.sel.delete(id);
  const light = old.length === pages.length && pages.every((P, i) => P.src === old[i].src && P.i === old[i].i && P.rot === old[i].rot && P.ocr === old[i].ocr && P.view === old[i].view);
  if (page) { d.page = page; d.top = 0; } d.page = Math.min(d.page, pages.length); if (d !== S.cur) return chrome();
  if (light) { for (const e of box.children) if (pages[e.dataset.i] !== old[e.dataset.i]) paint(e); if (page) goTo(page, true); } else { d.hits = []; d.hit = -1; layout(); }
  chrome(); on.pages.forEach(f => f(d));
}
export const setPage = (d, i, patch) => commit(d, d.pages.with(i, { ...d.pages[i], ...patch }));
function travel(from, to) { const d = S.cur; if (!d?.[from].length) return; const s = d[from].pop(); d[to].push({ pages: d.pages, page: d.page }); apply(d, s.pages, s.pages.length === d.pages.length ? 0 : s.page); }
export const undo = () => travel('undo', 'redo'), redo = () => travel('redo', 'undo');
export async function bytesOf(d) { return d.pages[0].src.locked && !dirty(d) ? d.pages[0].src.bytes : build(d.pages); }
export async function save(d = S.cur, as) {
  if (!d) return false; await settle.f?.(); on.flush.forEach(f => f()); if (!as && d.path && !dirty(d)) { toast(tr`Tidak ada perubahan baru.`); return true; }
  if (isLocked(d)) { editable(d); return false; }
  const pages = d.pages;
  try {
    const bytes = await build(pages);
    if (!as && d.path) await window.pinapdf.saveTo(d.path, bytes);
    else { const r = await window.pinapdf.saveAs(d.name, bytes, d.path || d.near); if (!r) return false; d.path = r.path; d.name = r.name; d.mark = pref.get('mark:' + r.path, 0); $('fname').textContent = S.cur?.name || ''; }
    d.saved = pages; chrome(); toast(tr`${d.name} tersimpan.${report.left ? tr` Sebagian teks lama hanya tertutup, jadi masih bisa dicari.` : ''}`, tr`Buka folder`, () => window.pinapdf.reveal()); return true;
  } catch (x) { console.warn(x); toast(tr`Gagal menyimpan. Cek apakah file itu sedang dibuka di aplikasi lain.`); return false; }
}

// ---------- Tampilan halaman ----------
export const spread = { v: pref.get('spread', 1) }; // 1 = satu halaman, 2 = berdampingan, 3 = berdampingan dengan sampul sendiri
const mate = (d, i) => { if (spread.v < 2) return -1; const k = spread.v === 3 ? 1 : 0, j = (i - k) % 2 === 0 && i >= k ? i + 1 : i - 1; return spread.v === 3 && !i || j < 0 || j >= d.pages.length ? -1 : j; }, GAP = 10;
function scaleOf(d) {
  if (typeof d.zoom === 'number') return d.zoom;
  const st = getComputedStyle(box), w = box.clientWidth - parseFloat(st.paddingLeft) * 2 - (spread.v > 1 ? GAP + 2 : 0), h = box.clientHeight - parseFloat(st.paddingTop) * 2, v0 = viewport(d.pages[d.page - 1], PX), m = mate(d, d.page - 1), v1 = m >= 0 ? viewport(d.pages[m], PX) : null, v = { width: spread.v > 1 ? v0.width + (v1?.width ?? v0.width) : v0.width, height: Math.max(v0.height, v1?.height || 0) };
  return Math.min(4, Math.max(.1, d.zoom === 'page' ? Math.min(w / v.width, h / v.height) : w / v.width));
}
function drawZoom(d) {
  const o = [['width', tr`Selebar layar`], ['page', tr`Satu halaman`], ...[.5, .75, 1, 1.25, 1.5, 2, 3, 4].map(v => [v, v * 100 + '%'])];
  if (typeof d.zoom === 'number' && !o.some(x => x[0] === d.zoom)) o.push([d.zoom, Math.round(d.zoom * 100) + '%']);
  $('zoom').replaceChildren(...o.map(([v, t]) => new Option(t, v, false, v === d.zoom)));
}
let want = 0; let moved = -1e3; box.addEventListener('scroll', () => { if (performance.now() - laid > 300) moved = performance.now(); }, { passive: true }); let laid = 0; // saat digulir cepat, halaman yang hanya lewat tidak digambar
export function layout() {
  on.flush.forEach(f => f()); const d = S.cur, id = ++run; if (!d || !box.clientWidth) return; d.scale = scaleOf(d); drawZoom(d); seen?.disconnect();
  const keep = d.page, part = d.top, left = box.doc === d && box.scrollWidth > box.clientWidth ? (box.scrollLeft + box.clientWidth / 2) / box.scrollWidth : .5;
  const list = d.pages.map((P, i) => { const v = viewport(P, PX * d.scale), e = el('div', 'page'); e.style.cssText = `width:${Math.floor(v.width)}px;height:${Math.floor(v.height)}px;--scale-factor:${PX * d.scale}`; e.dataset.i = i; if (spread.v > 1) e.style.gridColumn = (spread.v === 3 ? i % 2 ? 1 : 2 : i % 2 + 1); return e; }); box.dataset.spread = spread.v;
  for (const e of box.children) clear(e); box.replaceChildren(...list); box.doc = d; laid = performance.now();
  const e = list[keep - 1]; box.scrollTop = e.offsetTop - 12 + part * e.offsetHeight; box.scrollLeft = left * box.scrollWidth - box.clientWidth / 2;
  seen = new IntersectionObserver(es => { for (const x of es) if (!x.isIntersecting) clear(x.target); else if (performance.now() - moved > 150) drawPage(d, x.target, id); else if (!x.target.wait) x.target.wait = setTimeout(() => { x.target.wait = 0; drawPage(d, x.target, id); }, 60); }, { root: box, rootMargin: '600px 3000px' });
  list.forEach(x => seen.observe(x)); pageInfo();
}
function clear(e) { clearTimeout(e.wait); e.wait = 0; for (const c of e.querySelectorAll('canvas')) c.width = c.height = 0; e.task?.cancel(); e.task = e.layer = null; e.drawn = false; e.replaceChildren(); }
export const viewOf = e => viewport(S.cur.pages[e.dataset.i], PX * S.cur.scale);
async function drawPage(d, e, id) {
  if (e.drawn || id !== run) return; e.drawn = true; const P = d.pages[e.dataset.i], v = viewport(P, PX * d.scale), dpr = Math.min(Math.max(1, devicePixelRatio || 1), 2, Math.sqrt(16e6 / (v.width * v.height)));
  const c = el('canvas'), marks = el('div', 'marks'), hl = el('canvas', 'ov hl'), ov = el('canvas', 'ov top1'), layer = el('div', 'textLayer'); e.dpr = dpr;
  for (const x of [c, hl, ov]) { x.width = Math.floor(v.width * dpr); x.height = Math.floor(v.height * dpr); } e.append(c, hl, marks, ov, layer); paint(e);
  try {
    e.task = paintPage(P, { canvasContext: c.getContext('2d'), viewport: v, transform: [dpr, 0, 0, dpr, 0, 0] }); await e.task.promise;
    let t; if (P.ocr) t = ocrLayer(P, v, layer); else { t = new pdfjs.TextLayer({ textContentSource: await proxy(P).getTextContent(), container: layer, viewport: v }); await t.render(); }
    if (id !== run || !layer.isConnected) return; e.layer = t; paintHits(e);
  } catch (x) { if (x?.name !== 'RenderingCancelledException') console.warn(x); }
}
function ocrLayer(P, v, layer) { // kata hasil OCR sebagai teks transparan yang bisa diblok
  const g = el('canvas').getContext('2d'); g.font = '100px sans-serif'; const divs = [], strs = [];
  for (const w of P.ocr) {
    const s = el('span', 'w', w.s + ' '), [x, y] = v.convertToViewportPoint(w.x, w.y), h = w.h * v.scale, tw = g.measureText(w.s).width / 100 * h || 1;
    s.style.cssText = `left:${x}px;top:${y - h}px;font-size:${h}px;line-height:${h}px;transform-origin:0 100%;transform:rotate(${v.rotation - w.ang}deg) scaleX(${w.w * v.scale / tw})`; layer.append(s); divs.push(s); strs.push(w.s + ' ');
  }
  return { textDivs: divs, textContentItemsStr: strs };
}
export async function paint(e, live) { // coretan, sorotan catatan, pita penanda
  if (!e.drawn) return; const P = S.cur.pages[e.dataset.i], ov = e.querySelector('.top1'), hl = e.querySelector('.hl'), ann = live || P.ann; if (!ov) return;
  for (const a of ann) if (a.img) await image(a.img);
  for (const [c, soft] of [[hl, true], [ov, false]]) { const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.scale(e.dpr, e.dpr); drawAnn(g, ann.filter(a => isSoft(a) === soft), viewOf(e)); } // sorotan di lapisan yang dikalikan dengan halaman, jadi teksnya tetap gelap
  if (live) return; const m = e.querySelector('.marks'); m.replaceChildren(); if (S.cur.mark === +e.dataset.i + 1) m.append(el('i', 'ribbon')); on.paint.forEach(f => f(S.cur, P, +e.dataset.i, m, viewOf(e)));
}
export const repaint = () => { for (const e of box.children) if (e.drawn) paint(e); };
export function goTo(n) { const d = S.cur; if (!d) return; n = Math.min(d.pages.length, Math.max(1, n)); const e = box.children[n - 1]; if (!e) return; box.scrollTop = e.offsetTop - 12; d.page = want = n; d.top = 0; pageInfo(); }
function pageInfo() {
  const d = S.cur; if (document.activeElement !== $('pg')) $('pg').value = d.page; $('pn').textContent = '/ ' + d.pages.length;
  $('bPrev').disabled = d.page <= 1; $('bNext').disabled = d.page >= d.pages.length; $('bMark').setAttribute('aria-pressed', d.mark === d.page);
  const old = $('tlist').querySelector('.th.on'), now = $('tlist').querySelectorAll('.th')[d.page - 1];
  if (old !== now) { old?.classList.remove('on'); if (now) { now.classList.add('on'); const a = now.offsetTop, t = $('tlist'); if (a < t.scrollTop || a + now.offsetHeight > t.scrollTop + t.clientHeight) t.scrollTop = a - 40; } }
}
export { pageInfo };
box.addEventListener('scroll', () => {
  const d = S.cur; if (!d || !box.clientHeight || !box.children[0]?.classList.contains('page') || box.children.length !== d.pages.length) return;
  const mid = box.scrollTop + box.clientHeight * .35; let lo = 0, hi = box.children.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; box.children[m].offsetTop <= mid ? lo = m : hi = m - 1; } if (lo && mate(d, lo) === lo - 1) lo--;
  const end = box.scrollTop + box.clientHeight >= box.scrollHeight - 2 && box.scrollTop > 0; d.page = (end ? box.children.length - 1 : lo) + 1; if (spread.v > 1 && want > 0 && mate(d, d.page - 1) === want - 1) d.page = want; const e = box.children[d.page - 1]; d.top = (box.scrollTop + 12 - e.offsetTop) / e.offsetHeight; pageInfo();
});
export function setZoom(z) { const d = S.cur; if (!d) return; d.zoom = z; pref.set('zoom', z); layout(); }
export const zoomBy = f => { if (S.cur) setZoom(Math.min(4, Math.max(.25, Math.round(S.cur.scale * f * 100) / 100))); };
box.addEventListener('wheel', e => { // Ctrl + roda: zoom di posisi kursor
  if (!e.ctrlKey || !S.cur) return; e.preventDefault(); const p = e.target.closest('.page'), r = p?.getBoundingClientRect(), fx = r && (e.clientX - r.left) / r.width, fy = r && (e.clientY - r.top) / r.height, i = p?.dataset.i; zoomBy(e.deltaY < 0 ? 1.15 : 1 / 1.15);
  if (p) { const q = box.children[i].getBoundingClientRect(); box.scrollTop += q.top + fy * q.height - e.clientY; box.scrollLeft += q.left + fx * q.width - e.clientX; }
}, { passive: false });
let lastW = 0; const ro = new ResizeObserver(() => { const d = S.cur; if (!d || !box.clientWidth || typeof d.zoom === 'number' || (box.clientWidth === lastW && d.zoom !== 'page')) return; lastW = box.clientWidth; layout(); }); ro.observe(box);

$('bPrev').onclick = () => goTo(S.cur.page - 1); $('bNext').onclick = () => goTo(S.cur.page + 1);
$('pg').onchange = e => { const n = parseInt(e.target.value); e.target.blur(); n ? goTo(n) : pageInfo(); }; $('pg').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
$('bIn').onclick = () => zoomBy(1.2); $('bOut').onclick = () => zoomBy(1 / 1.2); $('zoom').onchange = e => setZoom(isNaN(e.target.value) ? e.target.value : +e.target.value);
$('bUndo').onclick = undo; $('bRedo').onclick = redo; $('bSave').onclick = () => save(); $('bSaveAs').onclick = () => save(S.cur, true);
$('bMark').onclick = () => {
  const d = S.cur; if (!d.path) return toast(tr`Simpan dulu PDF ini, baru halamannya bisa ditandai.`); d.mark = d.mark === d.page ? 0 : d.page; pref.set('mark:' + d.path, d.mark);
  repaint(); on.pages.forEach(f => f(d)); pageInfo(); toast(d.mark ? tr`Halaman ${d.mark} ditandai. PDF ini akan terbuka di halaman itu.` : tr`Penanda dihapus.`);
};

// ---------- Pencarian ----------
let findRun = 0, qt;
async function find(q) {
  const d = S.cur, id = ++findRun; d.hits = []; d.hit = -1; q = q.toLowerCase();
  if (q) for (const [i, P] of d.pages.entries()) { const t = (await pageText(P)).join('').toLowerCase(); if (id !== findRun || d !== S.cur) return; for (let at = t.indexOf(q); at >= 0; at = t.indexOf(q, at + q.length)) d.hits.push({ i, a: at, b: at + q.length }); }
  toHit(d.hits.length ? Math.max(0, d.hits.findIndex(h => h.i >= d.page - 1)) : -1);
}
function toHit(n) {
  const d = S.cur; d.hit = n; $('fn').textContent = d.hits.length ? tr`${n + 1} dari ${d.hits.length}` : $('q').value ? tr`Tidak ditemukan` : ''; for (const e of box.children) if (e.layer) paintHits(e);
  if (n < 0) return; const e = box.children[d.hits[n].i]; if (!e.layer) goTo(d.hits[n].i + 1); else e.querySelector('mark.cur')?.scrollIntoView({ block: 'center', inline: 'nearest' });
}
function paintHits(e) {
  const divs = e.layer.textDivs, hits = S.cur.hits.map((h, n) => ({ ...h, n })).filter(h => h.i === +e.dataset.i); let at = 0;
  e.layer.textContentItemsStr.forEach((s, k) => {
    const a = at, b = at += s.length, mine = hits.filter(h => h.a < b && h.b > a), div = divs[k]; if (!div) return; if (!mine.length) { if (div.querySelector('mark')) div.textContent = s; return; }
    const out = []; let p = 0; for (const h of mine) { const x = Math.max(0, h.a - a), y = Math.min(s.length, h.b - a); out.push(s.slice(p, x), el('mark', h.n === S.cur.hit ? 'cur' : '', s.slice(x, y))); p = y; } div.replaceChildren(...out, s.slice(p));
  });
}
export const openFind = () => { if (!S.cur) return; $('fbar').hidden = false; $('q').focus(); $('q').select(); };
const closeFind = () => { $('fbar').hidden = true; $('q').value = ''; if (S.cur) find(''); }, step = n => { const d = S.cur; if (d?.hits.length) toHit((d.hit + n + d.hits.length) % d.hits.length); };
$('bFind').onclick = openFind; $('fX').onclick = closeFind; $('fN').onclick = () => step(1); $('fP').onclick = () => step(-1);
$('q').oninput = () => { clearTimeout(qt); qt = setTimeout(() => S.cur && find($('q').value), 200); }; $('q').onkeydown = e => { if (e.key === 'Enter') step(e.shiftKey ? -1 : 1); if (e.key === 'Escape') closeFind(); };
