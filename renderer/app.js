import * as pdfjs from './lib/pdf.min.js';
const LIB = new URL('./lib/', import.meta.url).href;
pdfjs.GlobalWorkerOptions.workerSrc = new URL('./lib/pdf.worker.min.js', import.meta.url).href;
const { PDFDocument, StandardFonts, rgb, degrees } = window.PDFLib;
const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const icon = id => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); s.setAttribute('class', 'i'); u.setAttribute('href', '#' + id); s.append(u); return s; };
const iconBtn = (id, label, fn) => { const b = el('button', 'ic'); b.append(icon(id)); b.title = label; b.setAttribute('aria-label', label); b.onclick = fn; return b; };
const sizeText = n => n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(1).replace('.', ',') + ' MB';
const PX = 96 / 72;

const title = () => { const n = items.length; document.title = $('vRead').hidden ? (n ? `Gabung ${n} file - PinaPDF` : 'Gabung file - PinaPDF') : cur ? cur.name + ' - PinaPDF' : 'PinaPDF'; };

let toastTimer;
function toast(text, action, fn) {
  const t = $('toast'); t.replaceChildren(el('span', '', text)); t.hidden = false;
  if (action) { const b = el('button', '', action); b.onclick = () => { t.hidden = true; fn(); }; t.append(b); }
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.hidden = true, 6000);
}

function mode(m) {
  $('vRead').hidden = m !== 'read'; $('vJoin').hidden = m !== 'join';
  $('mRead').setAttribute('aria-selected', m === 'read'); $('mJoin').setAttribute('aria-selected', m === 'join');
  if (m === 'read' && cur) layout(); title();
}
$('mRead').onclick = () => mode('read'); $('mJoin').onclick = () => mode('join');

// ---------- Menyimpan file ----------
async function saveFile(name, bytes, source) {
  try {
    const saved = await window.pinapdf.save(name, bytes, source);
    if (saved) toast(saved + ' tersimpan.', 'Buka folder', () => window.pinapdf.reveal());
  } catch { toast('Gagal menyimpan. Cek apakah file itu sedang dibuka di aplikasi lain.'); }
}

// ---------- Pembaca ----------
const docs = []; let cur = null, run = 0, seen, seenT;
const box = $('pages'), thumbs = $('thumbs');

function askPassword(name, wrong) {
  return new Promise(res => {
    const d = $('pw'); $('pwT').textContent = wrong ? 'Kata sandi salah, coba lagi.' : 'Masukkan kata sandi untuk membuka ' + name + '.';
    $('pwI').value = ''; d.returnValue = ''; d.onclose = () => res(d.returnValue === 'ok' ? $('pwI').value : null);
    $('pwN').onclick = () => d.close('no'); d.showModal(); $('pwI').focus();
  });
}
function loadPdf(bytes, onPassword) {
  const task = pdfjs.getDocument({ data: bytes.slice(), isEvalSupported: false, cMapUrl: LIB + 'cmaps/', cMapPacked: true, standardFontDataUrl: LIB + 'standard_fonts/' });
  if (onPassword) task.onPassword = async (set, why) => { const p = await onPassword(why === 2); p == null ? task.destroy() : set(p); };
  return task.promise;
}
async function openBytes(name, bytes, path) {
  let pdf;
  let cancelled = false;
  try { pdf = await loadPdf(bytes, async w => { const p = await askPassword(name, w); cancelled = p == null; return p; }); }
  catch { if (!cancelled) toast(name + ' tidak bisa dibuka. File mungkin rusak atau bukan PDF.'); return; }
  const pages = [];
  for (let i = 1; i <= pdf.numPages; i++) pages.push(await pdf.getPage(i));
  const d = { name, bytes, path, pdf, pages, zoom: 'width', rot: 0, page: 1, top: 0, text: [], hits: [], hit: -1 };
  docs.push(d); show(d);
}
async function openFiles(files) {
  mode('read');
  for (const f of files) {
    if (!/\.pdf$/i.test(f.name) && f.type !== 'application/pdf') { toast(f.name + ' bukan PDF. Pakai Gabung file untuk mengubahnya jadi PDF.', 'Gabung file', () => { mode('join'); addFiles([f]); }); continue; }
    await openBytes(f.name, new Uint8Array(await f.arrayBuffer()), window.pinapdf.pathOf(f));
  }
}
function show(d) {
  cur = d; title(); drawTabs(); $('fbar').hidden = true; $('q').value = '';
  if (d) { d.hits = []; d.hit = -1; }
  for (const c of $('bar').querySelectorAll('button,input,select')) if (c.id !== 'bOpen') c.disabled = !d;
  if (!d) {
    run++; seen?.disconnect(); seenT?.disconnect(); thumbs.replaceChildren(); $('pg').value = ''; $('pn').textContent = '';
    const e = el('div', 'empty'), b = el('button', 'main', 'Buka PDF'); b.onclick = () => $('fRead').click();
    e.append(el('h2', '', 'Belum ada PDF terbuka'), el('p', '', 'Pilih file, atau seret PDF ke jendela ini.'), b); box.replaceChildren(e); return;
  }
  layout(); drawThumbs();
}
function drawTabs() {
  $('tabs').hidden = !docs.length;
  $('tabs').replaceChildren(...docs.map(d => {
    const t = el('div', 'tab' + (d === cur ? ' on' : '')), n = el('button', 'n', d.name); n.title = d.name; n.onclick = () => { if (d !== cur) show(d); };
    t.append(n, iconBtn('x', 'Tutup ' + d.name, () => { const i = docs.indexOf(d); docs.splice(i, 1); d.pdf.destroy(); if (d === cur) show(docs[Math.min(i, docs.length - 1)] || null); else drawTabs(); }));
    return t;
  }));
}
const rotOf = (d, p) => (p.rotate + d.rot) % 360;
function scaleOf(d) {
  if (typeof d.zoom === 'number') return d.zoom;
  const style = getComputedStyle(box), w = box.clientWidth - parseFloat(style.paddingLeft) * 2, h = box.clientHeight - parseFloat(style.paddingTop) * 2;
  const v = d.pages[d.page - 1].getViewport({ scale: PX, rotation: rotOf(d, d.pages[d.page - 1]) });
  const s = d.zoom === 'page' ? Math.min(w / v.width, h / v.height) : w / v.width;
  return Math.min(4, Math.max(.1, s));
}
function drawZoom(s) {
  const z = $('zoom'), opts = [['width', 'Selebar layar'], ['page', 'Satu halaman'], ...[.5, .75, 1, 1.25, 1.5, 2, 3, 4].map(v => [v, v * 100 + '%'])];
  if (typeof cur.zoom === 'number' && !opts.some(o => o[0] === cur.zoom)) opts.push([cur.zoom, Math.round(cur.zoom * 100) + '%']);
  z.replaceChildren(...opts.map(([v, t]) => new Option(t, v, false, v === cur.zoom))); cur.scale = s;
}
function layout() {
  const d = cur, id = ++run, s = scaleOf(d); drawZoom(s); seen?.disconnect();
  const keep = d.page, part = d.top;
  const list = d.pages.map((p, i) => {
    const v = p.getViewport({ scale: PX * s, rotation: rotOf(d, p) }), e = el('div', 'page');
    e.style.cssText = `width:${Math.floor(v.width)}px;height:${Math.floor(v.height)}px;--scale-factor:${PX * s}`; e.dataset.i = i; return e;
  });
  box.replaceChildren(...list);
  const first = list[keep - 1]; box.scrollTop = first.offsetTop - 12 + part * first.offsetHeight;
  seen = new IntersectionObserver(es => { for (const e of es) e.isIntersecting ? drawPage(d, e.target, s, id) : (clearPage(e.target), d.pages[e.target.dataset.i].cleanup()); }, { root: box, rootMargin: '600px 0px' });
  list.forEach(e => seen.observe(e)); pageInfo();
}
function clearPage(e) { const c = e.querySelector('canvas'); if (c) c.width = c.height = 0; e.task?.cancel(); // lepaskan memori halaman yang sudah jauh
  e.task = null; e.drawn = false; e.layer = null; e.replaceChildren(); }
async function drawPage(d, e, s, id) {
  if (e.drawn) return; e.drawn = true;
  const p = d.pages[e.dataset.i], v = p.getViewport({ scale: PX * s, rotation: rotOf(d, p) });
  const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(16e6 / (v.width * v.height))), c = el('canvas');
  c.width = Math.floor(v.width * dpr); c.height = Math.floor(v.height * dpr);
  const layer = el('div', 'textLayer'); e.append(c, layer);
  try {
    e.task = p.render({ canvasContext: c.getContext('2d'), viewport: v, transform: [dpr, 0, 0, dpr, 0, 0] }); await e.task.promise;
    const tl = new pdfjs.TextLayer({ textContentSource: await p.getTextContent(), container: layer, viewport: v }); await tl.render();
    if (id !== run || !layer.isConnected) return; e.layer = tl; paintHits(e);
  } catch (x) { if (x?.name !== 'RenderingCancelledException') console.warn(x); }
}
function drawThumbs() {
  const d = cur; seenT?.disconnect();
  const list = d.pages.map((p, i) => {
    const b = el('button', 'th'), f = el('div'), v = p.getViewport({ scale: 1, rotation: rotOf(d, p) }), k = Math.min(104 / v.width, 140 / v.height);
    f.style.cssText = `width:${v.width * k}px;height:${v.height * k}px`; b.append(f, String(i + 1)); b.setAttribute('aria-label', 'Halaman ' + (i + 1));
    b.onclick = () => { goTo(i + 1); if (innerWidth <= 640) thumbs.hidden = true; }; b.dataset.i = i; return b;
  });
  thumbs.replaceChildren(...list);
  seenT = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { seenT.unobserve(e.target); const f = e.target.firstChild, p = d.pages[e.target.dataset.i]; thumb(p, 210, rotOf(d, p)).then(c => f.replaceChildren(c)).catch(() => {}); } }, { root: thumbs, rootMargin: '300px' });
  list.forEach(b => seenT.observe(b)); pageInfo();
}
async function thumb(p, w, rotation = p.rotate) {
  const v0 = p.getViewport({ scale: 1, rotation }), v = p.getViewport({ scale: w / v0.width, rotation }), c = el('canvas');
  c.width = v.width; c.height = v.height; await p.render({ canvasContext: c.getContext('2d'), viewport: v }).promise; return c;
}
function goTo(n) { if (!cur) return; n = Math.min(cur.pages.length, Math.max(1, n)); box.scrollTop = box.children[n - 1].offsetTop - 12; cur.page = n; cur.top = 0; pageInfo(); }
function pageInfo() {
  if (document.activeElement !== $('pg')) $('pg').value = cur.page;
  $('pn').textContent = '/ ' + cur.pages.length; $('bPrev').disabled = cur.page <= 1; $('bNext').disabled = cur.page >= cur.pages.length;
  const old = thumbs.querySelector('.on'), now = thumbs.children[cur.page - 1];
  if (old !== now) { old?.classList.remove('on'); if (now) { now.classList.add('on'); const a = now.offsetTop - thumbs.offsetTop; if (a < thumbs.scrollTop || a + now.offsetHeight > thumbs.scrollTop + thumbs.clientHeight) thumbs.scrollTop = a - 40; } }
}
box.addEventListener('scroll', () => {
  if (!cur || $('vRead').hidden || !box.children[0]?.classList.contains('page')) return;
  const mid = box.scrollTop + box.clientHeight * .35; let lo = 0, hi = box.children.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; box.children[m].offsetTop <= mid ? lo = m : hi = m - 1; }
  const atEnd = box.scrollTop + box.clientHeight >= box.scrollHeight - 2 && box.scrollTop > 0;
  cur.page = (atEnd ? box.children.length - 1 : lo) + 1; const e = box.children[cur.page - 1]; cur.top = (box.scrollTop + 12 - e.offsetTop) / e.offsetHeight; pageInfo();
});
function zoomBy(f) { if (!cur) return; cur.zoom = Math.min(4, Math.max(.25, Math.round(cur.scale * f * 100) / 100)); layout(); }
$('bOpen').onclick = () => $('fRead').click();
$('fRead').onchange = e => { const f = [...e.target.files]; e.target.value = ''; openFiles(f); };
$('bSide').onclick = () => { thumbs.hidden = !thumbs.hidden; };
$('bPrev').onclick = () => goTo(cur.page - 1); $('bNext').onclick = () => goTo(cur.page + 1);
$('pg').onchange = e => { const n = parseInt(e.target.value); e.target.blur(); n ? goTo(n) : pageInfo(); };
$('pg').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
$('bIn').onclick = () => zoomBy(1.2); $('bOut').onclick = () => zoomBy(1 / 1.2);
$('zoom').onchange = e => { const v = e.target.value; cur.zoom = isNaN(v) ? v : +v; layout(); };
$('bRot').onclick = () => { cur.rot = (cur.rot + 90) % 360; layout(); drawThumbs(); };
$('bToJoin').onclick = async () => { const d = cur; mode('join'); await addBytes(d.name, d.bytes, d.path); };
let lastW = 0; const ro = new ResizeObserver(() => { if (box.clientWidth === lastW && cur?.zoom !== 'page') return; lastW = box.clientWidth; if (cur && !$('vRead').hidden && typeof cur.zoom !== 'number') layout(); }); ro.observe(box);

// Pencarian teks
let findRun = 0;
async function find(q) {
  const d = cur, id = ++findRun; d.hits = []; d.hit = -1; q = q.toLowerCase();
  if (q) for (let i = 0; i < d.pages.length; i++) {
    d.text[i] ??= (await d.pages[i].getTextContent()).items.filter(x => x.str !== undefined).map(x => x.str).join('').toLowerCase();
    if (id !== findRun || d !== cur) return;
    for (let at = d.text[i].indexOf(q); at >= 0; at = d.text[i].indexOf(q, at + q.length)) d.hits.push({ i, a: at, b: at + q.length });
  }
  const n = d.hits.findIndex(h => h.i >= d.page - 1); toHit(d.hits.length ? Math.max(0, n) : -1);
}
function toHit(n) {
  const d = cur; d.hit = n; $('fn').textContent = d.hits.length ? `${n + 1} dari ${d.hits.length}` : $('q').value ? 'Tidak ditemukan' : '';
  for (const e of box.children) if (e.layer) paintHits(e);
  if (n < 0) return; const i = d.hits[n].i; const e = box.children[i];
  if (!e.layer) goTo(i + 1); else e.querySelector('mark.cur')?.scrollIntoView({ block: 'center', inline: 'nearest' });
}
function paintHits(e) {
  const divs = e.layer.textDivs, strs = e.layer.textContentItemsStr, hits = cur.hits.map((h, n) => ({ ...h, n })).filter(h => h.i === +e.dataset.i); let at = 0;
  strs.forEach((s, k) => {
    const a = at, b = at += s.length, mine = hits.filter(h => h.a < b && h.b > a), div = divs[k]; if (!div) return;
    if (!mine.length) { if (div.querySelector('mark')) div.textContent = s; return; }
    const out = []; let p = 0;
    for (const h of mine) { const x = Math.max(0, h.a - a), y = Math.min(s.length, h.b - a); out.push(s.slice(p, x), el('mark', h.n === cur.hit ? 'cur' : '', s.slice(x, y))); p = y; }
    div.replaceChildren(...out, s.slice(p));
  });
}
const openFind = () => { if (!cur) return; $('fbar').hidden = false; $('q').focus(); $('q').select(); };
const closeFind = () => { $('fbar').hidden = true; $('q').value = ''; if (cur) find(''); };
const step = n => { if (cur?.hits.length) toHit((cur.hit + n + cur.hits.length) % cur.hits.length); };
$('bFind').onclick = openFind; $('fX').onclick = closeFind; $('fN').onclick = () => step(1); $('fP').onclick = () => step(-1);
let qt; $('q').oninput = () => { clearTimeout(qt); qt = setTimeout(() => cur && find($('q').value), 200); };
$('q').onkeydown = e => { if (e.key === 'Enter') step(e.shiftKey ? -1 : 1); if (e.key === 'Escape') closeFind(); };
addEventListener('keydown', e => {
  if (!(e.ctrlKey || e.metaKey)) return; const k = e.key.toLowerCase();
  if (k === 'o') { e.preventDefault(); ($('vRead').hidden ? $('fJoin') : $('fRead')).click(); }
  if ($('vRead').hidden || !cur) return;
  if (k === 'f') { e.preventDefault(); openFind(); } else if (k === '=' || k === '+') { e.preventDefault(); zoomBy(1.2); } else if (k === '-') { e.preventDefault(); zoomBy(1 / 1.2); } else if (k === '0') { e.preventDefault(); cur.zoom = 'width'; layout(); }
});

// ---------- Gabung file ----------
let items = [], result = null, busy = false;
function ranges(text, n) { // "1-3, 5" -> [0,1,2,4]; null bila salah
  if (!text.trim()) return [...Array(n).keys()]; const out = [];
  for (const part of text.split(',')) {
    const m = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/); if (!m) return null; const a = +m[1], b = +(m[2] || m[1]); if (!a || a > n || b > n || b < a) return null;
    for (let i = a; i <= b; i++) out.push(i - 1);
  }
  return out;
}
async function decodeImage(bytes, type) {
  const url = URL.createObjectURL(new Blob([bytes], { type })), im = new Image();
  try { im.src = url; await im.decode(); } finally { URL.revokeObjectURL(url); } return im;
}
function imageCanvas(im, max, white) {
  const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = el('canvas'); c.width = Math.max(1, im.naturalWidth * k); c.height = Math.max(1, im.naturalHeight * k);
  const g = c.getContext('2d'); if (white) { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); } g.drawImage(im, 0, 0, c.width, c.height); return c;
}
async function textToPdf(text) { // font standar PDF hanya memuat huruf Latin
  const pdf = await PDFDocument.create(), font = await pdf.embedFont(StandardFonts.Helvetica), ok = new Set(font.getCharacterSet()), size = 11, W = 595.28, H = 841.89, M = 56; let lost = 0, page, y = 0;
  const line = s => { if (!page || y < M) { page = pdf.addPage([W, H]); y = H - M - size; } if (s) page.drawText(s, { x: M, y, size, font }); y -= size * 1.45; };
  for (const raw of text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n')) {
    const s = [...raw].map(c => ok.has(c.codePointAt(0)) ? c : (lost++, '?')).join(''); let row = '';
    for (let word of s.split(/(?<= )/)) {
      if (row && font.widthOfTextAtSize(row + word, size) > W - 2 * M) { line(row); row = ''; }
      while (font.widthOfTextAtSize(word, size) > W - 2 * M) { let n = word.length; while (font.widthOfTextAtSize(word.slice(0, n), size) > W - 2 * M) n--; line(word.slice(0, n)); word = word.slice(n); }
      row += word;
    }
    line(row);
  }
  return { bytes: await pdf.save(), lost };
}
async function addBytes(name, bytes, path) {
  const ext = (name.match(/\.([^.]+)$/)?.[1] || '').toLowerCase(), it = { name, path, size: bytes.length, bytes, range: '', pages: 1, kind: 'pdf', note: '' };
  try {
    if (ext === 'pdf') {
      try { await PDFDocument.load(bytes, { updateMetadata: false }); } catch (x) { if (/encrypt/i.test(x.message)) it.err = 'PDF dikunci, jadi tidak bisa digabung. Hapus proteksinya dulu.'; else throw x; }
      if (!it.err) { const p = await loadPdf(bytes); it.pages = p.numPages; it.pic = await thumb(await p.getPage(1), 104); p.destroy(); }
    } else if (/^(jpe?g|png|webp|gif|bmp)$/.test(ext)) {
      it.kind = ext === 'png' ? 'png' : 'img'; it.mime = 'image/' + (ext === 'jpg' ? 'jpeg' : ext); it.pic = imageCanvas(await decodeImage(bytes, it.mime), 128);
    } else if (ext === 'txt') {
      const t = await textToPdf(new TextDecoder().decode(bytes)); it.bytes = t.bytes; if (t.lost) it.note = `${t.lost} karakter non-Latin diganti "?"`;
      const p = await loadPdf(t.bytes); it.pages = p.numPages; it.pic = await thumb(await p.getPage(1), 104); p.destroy();
    } else if (/^(docx?|xlsx?|pptx?)$/.test(ext)) it.err = 'File Office belum bisa digabung di versi ini.';
    else it.err = 'Jenis file ini tidak didukung.';
  } catch { it.err = 'File rusak atau tidak bisa dibaca.'; }
  if (it.err) it.pages = 0; items.push(it); drawList();
}
async function addFiles(files) { for (const f of files) await addBytes(f.name, new Uint8Array(await f.arrayBuffer()), window.pinapdf.pathOf(f)); }
const count = it => it.err ? 0 : ranges(it.range, it.pages)?.length ?? NaN;
function summary() {
  result = null; $('done').hidden = true; const ok = items.filter(i => !i.err), n = items.reduce((a, i) => a + count(i), 0), bad = items.length - ok.length;
  $('sum').replaceChildren(isNaN(n) ? 'Cek nomor halaman' : ok.length ? `${ok.length} file, ${n} halaman` : 'Belum ada file', el('span', '', bad ? `${bad} file bermasalah akan dilewati.` : 'File digabung sesuai urutan daftar.'));
  $('go').disabled = busy || !ok.length || isNaN(n); $('jClear').disabled = $('jSort').disabled = !items.length;
}
let dragged = null;
function move(from, to) { if (to < 0 || to >= items.length) return; items.splice(to, 0, items.splice(from, 1)[0]); drawList(); }
function drawList() {
  const rows = items.map((it, i) => {
    const r = el('li', 'row'), g = el('span', 'g'), pic = el('div', 'pic'), t = el('div', 't'), b = el('div', 'b'); g.append(icon('grip')); g.title = 'Seret untuk mengubah urutan'; if (it.pic) pic.append(it.pic);
    const info = el('small', it.err ? 'bad' : ''), base = `${it.pages} halaman, ${sizeText(it.size)}${it.note ? '. ' + it.note : ''}`; info.textContent = it.err || base; t.append(el('b', '', it.name), info); r.append(g, pic, t);
    if (it.pages > 1) {
      const l = el('label', '', 'Halaman '), inp = el('input'); inp.id = 'r' + i; inp.placeholder = 'Semua'; inp.value = it.range; inp.title = 'Contoh: 1-3, 5';
      inp.oninput = () => { it.range = inp.value; const bad = isNaN(count(it)); info.className = bad ? 'bad' : ''; info.textContent = bad ? `Isi antara 1 dan ${it.pages}, contoh 1-3, 5` : base; summary(); }; l.append(inp); r.append(l); if (isNaN(count(it))) inp.oninput();
    }
    const u = iconBtn('up', 'Naikkan', () => move(i, i - 1)), d = iconBtn('down', 'Turunkan', () => move(i, i + 1)); u.disabled = !i; d.disabled = i === items.length - 1;
    b.append(u, d, iconBtn('x', 'Hapus dari daftar', () => { items.splice(i, 1); drawList(); toast(it.name + ' dihapus dari daftar.', 'Urungkan', () => { items.splice(i, 0, it); drawList(); }); })); r.append(b);
    g.onpointerdown = () => r.draggable = true; r.ondragstart = e => { dragged = i; r.classList.add('drag'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', it.name); };
    r.ondragend = () => { dragged = null; drawList(); }; r.ondragover = e => { if (dragged != null) { e.preventDefault(); r.classList.add('over'); } }; r.ondragleave = () => r.classList.remove('over');
    r.ondrop = e => { if (dragged != null) { e.preventDefault(); const f = dragged; dragged = null; move(f, i); } };
    return r;
  });
  const h = el('li', 'hint', 'Seret PDF, gambar (JPG, PNG, WebP, GIF, BMP), atau TXT ke sini.');
  $('list').replaceChildren(...rows, h); summary(); title();
}
async function combine() {
  busy = true; summary(); const pg = $('prog'); pg.hidden = false; pg.value = 0; $('vJoin').inert = true;
  try {
    const out = await PDFDocument.create(), ok = items.filter(i => !i.err), paper = { a4: [595.28, 841.89], f4: [609.45, 935.43] }[$('oSize').value];
    for (const [n, it] of ok.entries()) {
      if (it.kind === 'pdf') { const src = await PDFDocument.load(it.bytes, { updateMetadata: false }); for (const p of await out.copyPages(src, ranges(it.range, it.pages))) out.addPage(p); }
      else {
        let im;
        if (it.kind === 'png') im = await out.embedPng(it.bytes);
        else { const c = imageCanvas(await decodeImage(it.bytes, it.mime), 4000, true); const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .92)); im = await out.embedJpg(await blob.arrayBuffer()); } // lewat canvas agar arah foto HP benar
        if (!paper) out.addPage([im.width * .75, im.height * .75]).drawImage(im, { x: 0, y: 0, width: im.width * .75, height: im.height * .75 });
        else { const [w, h] = im.width > im.height ? [paper[1], paper[0]] : paper, k = Math.min((w - 48) / im.width, (h - 48) / im.height, .75 * 2); out.addPage([w, h]).drawImage(im, { x: (w - im.width * k) / 2, y: (h - im.height * k) / 2, width: im.width * k, height: im.height * k }); }
      }
      pg.value = (n + 1) / ok.length; await new Promise(r => setTimeout(r));
    }
    out.setProducer('PinaPDF'); const bytes = await out.save(); let name = $('oName').value.trim().replace(/[\\/:*?"<>|]/g, '-') || 'Gabungan'; if (!/\.pdf$/i.test(name)) name += '.pdf';
    const pages = out.getPageCount(), want = ok.reduce((a, i) => a + count(i), 0);
    if (pages !== want || (await PDFDocument.load(bytes)).getPageCount() !== want) throw new Error('Jumlah halaman hasil tidak cocok');
    busy = false; summary(); result = { name, bytes, source: ok.find(i => i.path)?.path }; $('doneT').textContent = `Selesai. ${name}, ${pages} halaman, ${sizeText(bytes.length)}.`; $('done').hidden = false;
  } catch (x) { console.error(x); busy = false; summary(); toast('Penggabungan gagal. Coba keluarkan file satu per satu untuk mencari penyebabnya.'); }
  pg.hidden = true; $('vJoin').inert = false; if (result) { $('dSave').focus(); $('done').scrollIntoView({ block: 'nearest' }); }
}
$('jAdd').onclick = () => $('fJoin').click(); $('fJoin').onchange = e => { const f = [...e.target.files]; e.target.value = ''; addFiles(f); };
$('jSort').onclick = () => { items.sort((a, b) => a.name.localeCompare(b.name, 'id', { numeric: true })); drawList(); };
$('jClear').onclick = () => { const old = items; items = []; drawList(); toast('Daftar dikosongkan.', 'Urungkan', () => { items = old.concat(items); drawList(); }); };
$('go').onclick = combine; $('oName').oninput = $('oSize').onchange = summary;
$('dSave').onclick = () => saveFile(result.name, result.bytes, result.source); $('dOpen').onclick = () => { mode('read'); openBytes(result.name, result.bytes); };

// Seret file ke jendela
let depth = 0; const hasFiles = e => [...(e.dataTransfer?.types || [])].includes('Files');
addEventListener('dragenter', e => { if (hasFiles(e)) { depth++; $('drop').textContent = $('vRead').hidden ? 'Lepas untuk menambah ke daftar' : 'Lepas untuk membuka PDF'; $('drop').hidden = false; } });
addEventListener('dragleave', e => { if (hasFiles(e) && --depth <= 0) { depth = 0; $('drop').hidden = true; } });
addEventListener('dragover', e => { if (hasFiles(e)) e.preventDefault(); });
addEventListener('drop', e => { if (!hasFiles(e)) return; e.preventDefault(); depth = 0; $('drop').hidden = true; const f = [...e.dataTransfer.files]; $('vRead').hidden ? addFiles(f) : openFiles(f); });

// ---------- Mulai ----------
if (innerWidth <= 640) thumbs.hidden = true;
show(null); drawList();
let queue = Promise.resolve();
window.pinapdf.onFiles(({ mode: m, files }) => { queue = queue.then(() => fromExplorer(m, files)); });
async function fromExplorer(m, files) {
  const name = f => f.split(/[\\/]/).pop();
  mode(m);
  if (m === 'join') files.sort((a, b) => name(a).localeCompare(name(b), 'id', { numeric: true })); // Windows tidak menjamin urutan pilihan
  for (const f of files) {
    let bytes; try { bytes = new Uint8Array(await window.pinapdf.read(f)); } catch { toast(name(f) + ' tidak bisa dibaca.'); continue; }
    await (m === 'join' ? addBytes(name(f), bytes, f) : openBytes(name(f), bytes, f));
  }
}
