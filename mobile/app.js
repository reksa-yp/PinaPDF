// PinaPDF untuk layar HP. Mesin PDF (engine/) sama persis dengan versi Windows: renderer/js.
import { openSource, pagesOf, renderPage, viewport, build, drawAnn, proxy, rotation, PDFDocument, toBlob, blobBytes, loadPdf } from './engine/core.js';
import { $, el, icon, sizeText, stem, uid } from './engine/ui.js';
import { isSoft, isMark, HL, touch, stampSize, drawMark } from './engine/markup.js';
import { optimize } from './engine/optimize.js';
import { samples } from './samples.js';
import { runsOf, picsOf, fresh, inBox, objectOf, newText, sized, keepTop, plain, takeOut, sigBox } from './edit.js';

const docs = []; let cur = null, tab = 'home', tool = null, zoom = 1, night = false, work = null;
const save = window.claude?.use?.('downloads').catch(() => null);
const act = (b, fn) => { b.onclick = fn; return b; };
const ib = (id, label, fn) => { const b = el('button', 'ic'); b.type = 'button'; b.setAttribute('aria-label', label); b.append(icon(id)); return act(b, fn); };
const names = (a, b) => { const s = el('span', 'nm'); s.append(el('b', '', a), el('small', '', b)); return s; };
const show = id => { for (const s of document.querySelectorAll('.scr')) s.hidden = s.id !== id; };
let tt; function toast(s) { $('toast').textContent = s; $('toast').hidden = false; clearTimeout(tt); tt = setTimeout(() => { $('toast').hidden = true; }, 3800); }

// ---------- Lembar bawah ----------
let onShut = null, lastFocus = null;
function sheet(title, text, parts, { shut } = {}) { if ($('sheet').hidden) lastFocus = document.activeElement; const s = $('sheet'); s.replaceChildren(el('h2', '', title)); s.setAttribute('aria-label', title); if (text) s.append(el('p', '', text)); s.append(...parts); onShut = shut || null; $('veil').hidden = s.hidden = false; s.scrollTop = 0; s.focus({ preventScroll: true }); }
function shut() { if ($('sheet').hidden || onShut === false) return; $('veil').hidden = $('sheet').hidden = true; const f = onShut; onShut = null; f?.(); lastFocus?.focus?.({ preventScroll: true }); }
$('veil').onclick = shut; addEventListener('keydown', e => { if (e.key === 'Escape') shut(); });
const item = (ic, a, b, fn) => { const r = el('button', 'tl'); r.append(icon(ic), b ? names(a, b) : el('span', '', a)); return act(r, () => { shut(); fn(); }); };
const btns = (...b) => { const d = el('div', 'btns'); for (const [t, fn, c] of b) d.append(act(el('button', c || 'line', t), fn)); return d; };
function waiting(title) { const p = el('progress'); p.max = 1; sheet(title, 'Dikerjakan di HP Anda, tanpa internet.', [p], { shut: false }); onShut = false; return v => { p.value = v; }; }
const unwait = () => { onShut = null; shut(); };

// ---------- Dokumen ----------
const askPass = name => wrong => new Promise(r => { const i = el('input'); i.type = 'password'; i.setAttribute('aria-label', 'Kata sandi'); let v = null; const ok = () => { v = i.value; shut(); }; i.onkeydown = e => { if (e.key === 'Enter') ok(); }; sheet(name + ' terkunci', wrong ? 'Kata sandinya belum cocok. Coba lagi.' : 'Masukkan kata sandi untuk membukanya.', [i, btns(['Batal', shut], ['Buka', ok, 'main'])], { shut: () => r(v) }); i.focus(); });
async function addDoc(name, bytes, when = 'Baru saja') {
  const src = await openSource(bytes, askPass(name)), d = { id: uid(), name, src, pages: pagesOf(src), undo: [], size: bytes.length, when, star: false, page: 1 }; docs.unshift(d); return d;
}
const bytesOf = d => build(d.pages);
async function thumbOf(P, w) { const v = viewport(P, 1); return renderPage(P, w / Math.max(v.width, v.height * .75) * Math.min(2, devicePixelRatio || 1)); }
function pic(d) { const b = el('span', 'pic'), P = d.pages[0]; if (d.picOf === P && d.pic) { const c = el('canvas'); c.width = d.pic.width; c.height = d.pic.height; c.getContext('2d').drawImage(d.pic, 0, 0); b.append(c); } else thumbOf(P, 46).then(c => { d.pic = c; d.picOf = P; b.replaceChildren(c); }).catch(() => {}); return b; }

// ---------- Beranda ----------
function fileRow(d) {
  const r = el('div', 'file'), b = el('button'); b.append(pic(d), names(d.name, `${d.pages.length} halaman, ${sizeText(d.size)}, ${d.when}`)); act(b, () => open(d)); r.append(b); if (d.star) { const s = el('span', 'st'); s.append(icon('star')); r.append(s); } r.append(ib('more', 'Menu ' + d.name, () => docMenu(d))); return r;
}
const TOOLS = [['edit', 'Edit isi PDF', 'Ubah teks dan gambar yang ada', () => pickDoc('Edit dokumen yang mana?', async d => { await open(d); if (editable()) setTool('edit'); })], ['join', 'Gabung file', 'Satukan PDF dan foto jadi satu', () => startJoin()], ['press', 'Kompres PDF', 'Perkecil untuk email dan WhatsApp', () => startPress()], ['imgs', 'Foto ke PDF', 'Dari kamera atau galeri', () => startJoin(true)], ['sign', 'Tanda tangan', 'Bubuhkan di dokumen', () => pickDoc('Tanda tangani yang mana?', async d => { await open(d); setTool('sign'); })], ['hl', 'Sorot dan coret', 'Tandai bagian penting', () => pickDoc('Tandai dokumen yang mana?', async d => { await open(d); setTool('hl'); })], ['view', 'Atur halaman', 'Urutkan, putar, pisahkan, hapus', () => pickDoc('Atur halaman yang mana?', async d => { await open(d); organize(); })]];
function home() {
  const b = $('hbody'), q = $('hq').value.trim().toLowerCase(); b.replaceChildren(); $('fab').hidden = tab === 'tools';
  for (const t of document.querySelectorAll('[data-tab]')) t.setAttribute('aria-selected', t.dataset.tab === tab);
  if (tab === 'tools' && !q) { b.append(el('h2', '', 'Semua alat')); for (const [i, a, s, f] of TOOLS) { const r = el('button', 'tl'); r.append(icon(i), names(a, s), icon('right')); b.append(act(r, f)); } return; }
  if (tab === 'home' && !q) { const k = el('div', 'quick'); for (const [i, a, , f] of TOOLS.slice(0, 5)) { const c = el('button'); c.append(icon(i), a); k.append(act(c, f)); } b.append(k); }
  const l = docs.filter(d => (q || tab !== 'star' || d.star) && d.name.toLowerCase().includes(q)); b.append(el('h2', '', q ? 'Hasil pencarian' : tab === 'star' ? 'Berbintang' : 'Terakhir dibuka')); for (const d of l) b.append(fileRow(d));
  if (!l.length) { const n = el('div', 'none'); n.append(el('b', '', q ? 'Tidak ada yang cocok' : 'Belum ada file berbintang'), q ? 'Coba kata lain dari nama filenya.' : 'Buka menu titik tiga di sebuah file, lalu pilih Beri bintang.'); b.append(n); }
}
for (const t of document.querySelectorAll('[data-tab]')) t.onclick = () => { tab = t.dataset.tab; $('hq').value = ''; home(); };
$('hq').oninput = home;
const goHome = () => { cur = null; setTool(null); show('home'); home(); };
$('fab').onclick = () => sheet('Mau mulai dari mana?', '', [item('folder', 'Buka PDF', 'Pilih file dari perangkat', () => $('fPdf').click()), item('imgs', 'Foto ke PDF', 'Ambil foto atau pilih dari galeri', () => startJoin(true)), item('join', 'Gabung file', 'Satukan PDF dan foto', () => startJoin()), item('press', 'Kompres PDF', 'Perkecil ukuran file', () => startPress())]);
$('fPdf').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { open(await addDoc(f.name, new Uint8Array(await f.arrayBuffer()))); } catch { toast('File ini tidak bisa dibuka. Pastikan filenya PDF dan tidak rusak.'); } };
const pickDoc = (title, fn) => sheet(title, '', docs.map(d => { const r = el('button', 'tl'); r.append(pic(d), names(d.name, `${d.pages.length} halaman`)); return act(r, () => { shut(); fn(d); }); }));
function docMenu(d, inside) {
  sheet(d.name, `${d.pages.length} halaman, ${sizeText(d.size)}`, [item('share', 'Bagikan', '', () => toast('Di aplikasi aslinya, menu berbagi Android terbuka: WhatsApp, email, Drive, dan lainnya.')), item('dl', 'Simpan ke perangkat', '', () => saveDoc(d)), item('star', d.star ? 'Hapus bintang' : 'Beri bintang', '', () => { d.star = !d.star; if (!inside) home(); }),
    ...(inside ? [item('moon', night ? 'Matikan mode malam' : 'Mode malam', '', () => { night = !night; $('pages').classList.toggle('night', night); })] : []), item('press', 'Kompres', '', () => startPress(d)), item('join', 'Gabung dengan file lain', '', () => startJoin(false, d)), ...(inside ? [] : [item('trash', 'Hapus dari daftar', '', () => { docs.splice(docs.indexOf(d), 1); home(); toast('Dihapus dari daftar. File aslinya tetap ada.'); })])]);
}
async function saveDoc(d) {
  try { const bytes = d.src.locked ? d.src.bytes : await bytesOf(d), s = await save; if (!s) return toast('Menyimpan tidak tersedia di tampilan ini. Di aplikasinya, file masuk ke folder pilihan Anda.'); await s.save({ filename: d.name, data: new Blob([bytes], { type: 'application/pdf' }) }); }
  catch { toast('File belum tersimpan.'); }
}

// ---------- Membaca ----------
const pagesEl = $('pages'); let seen = null, renderT = 0, numT = 0;
async function open(d) {
  cur = d; zoom = 1; show('read'); if (docs[0] !== d) { docs.splice(docs.indexOf(d), 1); docs.unshift(d); } d.when = 'Baru saja'; $('fbar').hidden = true; finds = []; setTool(null); layout(); pagesEl.scrollTop = 0; pagesEl.scrollLeft = 0; where();
}
const fitW = () => pagesEl.clientWidth;
function size(b) { const v = viewport(b.P, 1), w = fitW() * zoom; b.style.width = w + 'px'; b.style.height = w * v.height / v.width + 'px'; }
function layout() {
  seen?.disconnect(); seen = new IntersectionObserver(l => { for (const e of l) { e.target.near = e.isIntersecting; if (e.isIntersecting) paint(e.target); else { e.target.key = null; e.target.querySelector('.pg')?.remove(); } } }, { root: pagesEl, rootMargin: '120% 0px' });
  pagesEl.replaceChildren(...cur.pages.map((P, i) => { const b = el('div', 'page'); b.P = P; b.i = i; b.append(el('canvas', 'ov')); size(b); pen(b); seen.observe(b); return b; })); head();
}
function head() { $('rName').textContent = cur.name; $('rInfo').textContent = `${cur.pages.length} halaman`; $('rUndo').disabled = !cur.undo.length; }
async function paint(b) {
  const k = b.P.id + '|' + zoom.toFixed(2) + '|' + b.P.rot + '|' + b.P.ann.length + '|' + (b.P.ann.at(-1)?.id || '') + '|' + (b.P.cut || '') + '|' + b.P.ann.map(a => a.id).join('').length + (b.P.rev || ''); if (b.key === k) return; b.key = k; const v = viewport(b.P, 1);
  try { const c = await renderPage(b.P, Math.min(4, b.clientWidth / v.width * Math.min(2.5, devicePixelRatio || 1))); if (b.key !== k) return; c.className = 'pg'; b.querySelector('.pg')?.remove(); b.prepend(c); over(b, E?.b === b && E.kind === 'text' ? E.a : undefined); } catch (x) { if (b.key === k) b.key = null; console.warn(x.message); }
}
function over(b, live) { // coretan yang sedang dibuat dan hasil pencarian
  const c = b.querySelector('.ov'), r = Math.min(2, devicePixelRatio || 1), W = Math.round(b.clientWidth * r); c.width = W; c.height = Math.round(b.clientHeight * r); const g = c.getContext('2d'), v = viewport(b.P, W / viewport(b.P, 1).width);
  const f = finds.map((q, n) => ({ ...q, n })).filter(q => q.P === b.P).map(q => ({ t: 'mark', k: 'hl', c: q.n === fi ? '#ff9800' : '#ffe14d', a: .75, quads: q.quads })), all = live ? [...f, live] : f; c.classList.toggle('soft', all.every(isSoft)); if (all.length) drawAnn(g, all, v); if (tool === 'edit' && !E) outline(b, g, v);
}
function where() { const m = pagesEl.scrollTop + pagesEl.clientHeight * .4; let n = 1; for (const b of pagesEl.children) if (b.offsetTop <= m) n = b.i + 1; if (cur) { cur.page = n; $('num').textContent = `${n} / ${cur.pages.length}`; $('num').classList.remove('off'); clearTimeout(numT); numT = setTimeout(() => $('num').classList.add('off'), 1600); } }
pagesEl.onscroll = where; new ResizeObserver(() => { if (cur && !$('read').hidden) setZoom(zoom, 0, 0); }).observe(pagesEl);
function setZoom(z, x, y) {
  z = Math.max(1, Math.min(5, z)); const k = z / zoom, sx = (pagesEl.scrollLeft + x) * k - x, sy = (pagesEl.scrollTop + y - 10) * k + 10 - y; zoom = z; for (const b of pagesEl.children) if (b.P) size(b); pagesEl.scrollLeft = sx; pagesEl.scrollTop = sy; clearTimeout(renderT); renderT = setTimeout(() => { for (const b of pagesEl.children) if (b.near) { paint(b); if (E?.b === b && E.kind === 'text') over(b, E.a); } }, 160);
}
let two = null; const mid = t => { const r = pagesEl.getBoundingClientRect(); return [(t[0].clientX + t[1].clientX) / 2 - r.left, (t[0].clientY + t[1].clientY) / 2 - r.top, Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)]; };
pagesEl.addEventListener('touchstart', e => { if (e.touches.length === 2) { two = mid(e.touches); drop?.(); e.preventDefault(); } }, { passive: false });
pagesEl.addEventListener('touchmove', e => { if (two && e.touches.length === 2) { e.preventDefault(); const m = mid(e.touches); pagesEl.scrollLeft += two[0] - m[0]; pagesEl.scrollTop += two[1] - m[1]; setZoom(zoom * m[2] / two[2], m[0], m[1]); two = m; } }, { passive: false });
pagesEl.addEventListener('touchend', () => { two = null; }); pagesEl.addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); const r = pagesEl.getBoundingClientRect(); setZoom(zoom * Math.exp(-e.deltaY / 300), e.clientX - r.left, e.clientY - r.top); }, { passive: false });

// ---------- Mengubah ----------
const editable = () => { if (cur.src.locked) { toast('PDF ini dikunci pemiliknya, jadi tidak bisa diubah.'); return false; } return true; };
const patch = (i, o) => commit(cur.pages.map((P, k) => k === i ? { ...P, ...o } : P));
function commit(pages) { cur.undo.push(cur.pages); cur.pages = pages; refresh(); }
function refresh() {
  const old = [...pagesEl.children].map(b => b.P.id).join(), now = cur.pages.map(P => P.id).join(); cur.page = Math.min(cur.page, cur.pages.length);
  if (old !== now || [...pagesEl.children].some((b, i) => b.P.rot !== cur.pages[i].rot)) { const t = pagesEl.scrollTop; layout(); pagesEl.scrollTop = t; } else for (const b of pagesEl.children) if (b.P !== cur.pages[b.i]) { b.P = cur.pages[b.i]; if (b.near) paint(b); else b.key = null; }
  head(); where();
}
function undo() { const p = cur?.undo.pop(); if (!p) return; cur.pages = p; refresh(); if (!$('org').hidden) grid(); }
$('rUndo').onclick = $('oUndo').onclick = undo; $('rBack').onclick = () => tool ? setTool(null) : goHome(); $('rMore').onclick = () => docMenu(cur, true);
const addAnn = (i, a) => commit(cur.pages.map((P, k) => k === i ? { ...P, ann: [...P.ann, { id: uid(), when: Date.now(), who: '', ...a }] } : P));

const COLORS = { hl: ['#ffd400', '#7ddc6f', '#7cc4ff', '#ff9ec2'], pen: ['#d3261c', '#1557a8', '#1b7237', '#14284a'] }, color = { hl: '#ffd400', pen: '#d3261c' };
function setTool(t) {
  if (E) closeEdit(); tool = t; $('put')?.remove(); placing = null; for (const b of pagesEl.children) if (b.near) over(b); const o = $('opt'), draw = t === 'hl' || t === 'pen'; pagesEl.classList.toggle('draw', draw); $('tb').hidden = !!t; o.hidden = !t; o.replaceChildren(); if (t === 'edit') return editBar(o); if (!draw) return;
  const p = el('p', '', t === 'hl' ? 'Geser di atas teks' : 'Coret di halaman'); o.append(p); for (const c of COLORS[t]) { const b = el('button', 'sw'); b.style.setProperty('--c', c); b.setAttribute('aria-label', 'Warna ' + { '#ffd400': 'kuning', '#7ddc6f': 'hijau', '#7cc4ff': 'biru', '#ff9ec2': 'merah muda', '#d3261c': 'merah', '#1557a8': 'biru', '#1b7237': 'hijau', '#14284a': 'biru tua' }[c]); b.setAttribute('aria-pressed', c === color[t]); o.append(act(b, () => { color[t] = c; setTool(t); })); } o.append(act(el('button', 'main', 'Selesai'), () => setTool(null)));
}
for (const b of document.querySelectorAll('[data-tool]')) b.onclick = () => { const t = b.dataset.tool; if (!editable()) return; if (t === 'org') organize(); else if (t === 'edit') setTool('edit'); else if (t === 'stamp') askStamp(); else if (t === 'sign') askSign(); else setTool(t); };

// Letak tiap potongan teks dalam koordinat PDF
const words = new WeakMap();
function textOf(P) { const p = proxy(P); if (!words.has(p)) words.set(p, p.getTextContent().then(t => t.items.filter(x => x.str?.trim()).map(x => { const [a, b, c, d, e, f] = x.transform, l = Math.hypot(a, b) || 1, m = Math.hypot(c, d) || 1, h = x.height || m; return { s: x.str, x: e, y: f, u: [a / l, b / l], n: [c / m, d / m], w: x.width, h }; }))); return words.get(p); }
// Lebar huruf tidak sama, jadi letak huruf ke-i diukur, bukan dibagi rata
const rul = el('canvas').getContext('2d'); rul.font = '100px Arial,"Liberation Sans",Roboto,sans-serif'; const frac = (s, i) => i <= 0 ? 0 : i >= s.length ? 1 : rul.measureText(s.slice(0, i)).width / (rul.measureText(s).width || 1), charAt = (s, f) => { let i = 0; while (i < s.length - 1 && frac(s, i + 1) <= f) i++; return i; };
const quad = (t, a, b) => { const at = (k, o) => [t.x + t.u[0] * k + t.n[0] * o, t.y + t.u[1] * k + t.n[1] * o], x0 = t.w * a, x1 = t.w * b, top = t.h * .92, low = -t.h * .24; return [...at(x0, top), ...at(x1, top), ...at(x0, low), ...at(x1, low)]; };
function near(list, x, y) { // potongan teks terdekat dan letaknya, 0 sampai 1
  let best = null, bd = 1e9; list.forEach((t, i) => { const dx = x - t.x, dy = y - t.y, k = dx * t.u[0] + dy * t.u[1], o = dx * t.n[0] + dy * t.n[1], ox = k < 0 ? -k : k > t.w ? k - t.w : 0, oy = o < -t.h * .3 ? -t.h * .3 - o : o > t.h ? o - t.h : 0, d = ox + oy * 4; if (d < bd) { bd = d; best = [i, Math.max(0, Math.min(1, k / (t.w || 1)))]; } }); return best;
}
function span(list, p, q) { // dibulatkan ke kata utuh
  if (p[0] > q[0] || (p[0] === q[0] && p[1] > q[1])) [p, q] = [q, p]; const out = [];
  for (let i = p[0]; i <= q[0]; i++) { const t = list[i], n = t.s.length; let a = 0, b = n; if (i === p[0]) { a = charAt(t.s, p[1]); while (a > 0 && t.s[a - 1] !== ' ') a--; } if (i === q[0]) { b = Math.max(a, charAt(t.s, q[1])) + 1; while (b < n && t.s[b] !== ' ') b++; } out.push(quad(t, frac(t.s, a), frac(t.s, b))); } return out;
}
let drop = null;
function pen(b) {
  let live = null, from = null, list = null, start = null; const at = e => { const r = b.getBoundingClientRect(), v = viewport(b.P, b.clientWidth / viewport(b.P, 1).width); return v.convertToPdfPoint(e.clientX - r.left, e.clientY - r.top); };
  const end = () => { live = from = start = null; drop = null; over(b); };
  b.onpointerdown = async e => { if (!e.isPrimary || e.button) return; start = [e.clientX, e.clientY, e.timeStamp]; if (tool === 'pen') { b.setPointerCapture(e.pointerId); const p = at(e); live = { t: 'ink', c: color.pen, w: 2, a: 1, pts: [...p, ...p] }; drop = end; over(b, live); } else if (tool === 'hl') { b.setPointerCapture(e.pointerId); const p = at(e); drop = end; live = { t: 'mark', k: 'hl', c: color.hl, a: HL, quads: [] }; const mine = live; list = await textOf(b.P); if (live === mine) { from = near(list, ...p); if (!from) { toast('Tidak ada teks di halaman ini untuk disorot.'); end(); } } } };
  b.onpointermove = e => { if (!live) return; const p = at(e); if (live.t === 'ink') live.pts.push(...p); else if (from) live.quads = span(list, from, near(list, ...p)); else return; over(b, live); };
  b.onpointerup = e => { const s = start, a = live, tap = s && Math.hypot(e.clientX - s[0], e.clientY - s[1]) < 8 && e.timeStamp - s[2] < 400; end(); if (!s) return; if (a) { if (a.t === 'ink' ? a.pts.length > 6 : a.quads.length) addAnn(b.i, a); return; } if (tap && !tool) onTap(b, at(e), e); else if (tap && tool === 'edit' && !E) tapEdit(b, at(e)); };
  b.onpointercancel = end;
}
let tapT = 0; function onTap(b, [x, y], e) {
  if (e.timeStamp - tapT < 320) { tapT = 0; const r = pagesEl.getBoundingClientRect(); return setZoom(zoom > 1.2 ? 1 : 2.2, e.clientX - r.left, e.clientY - r.top); } tapT = e.timeStamp;
  const hit = [...b.P.ann].reverse().find(a => isMark(a) ? touch(a, x, y, 6) : a.img && x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h); if (!hit || cur.src.locked) return;
  const what = { mark: 'Sorotan', ink: 'Coretan', stamp: 'Stempel ' + (hit.label || ''), note: 'Catatan' }[hit.t] || 'Tanda tangan'; sheet(what, hit.text || '', [...(hit.t === 'mark' || hit.t === 'ink' ? [(() => { const d = el('div', 'btns'); for (const c of COLORS[hit.t === 'mark' ? 'hl' : 'pen']) { const s = el('button', 'sw'); s.style.setProperty('--c', c); s.style.flex = 'none'; s.setAttribute('aria-label', 'Ganti warna'); d.append(act(s, () => { shut(); commit(cur.pages.map((P, i) => i === b.i ? { ...P, ann: [...P.ann.filter(a => a !== hit), { ...hit, id: uid(), c }] } : P)); })); } return d; })()] : []), item('trash', 'Hapus', '', () => commit(cur.pages.map((P, i) => i === b.i ? { ...P, ann: P.ann.filter(a => a !== hit) } : P)))]);
}

// Stempel dan tanda tangan: ditaruh dulu, digeser dan diperbesar, lalu ditempel
let placing = null;
function frame(b, v, m, node, resize, moved) { // kotak putus-putus: digeser dengan jari, titik biru mengubah ukuran. m dalam titik halaman
  $('put')?.remove(); const p = el('div'), w = m.w, h = m.h; p.id = 'put'; if (node) p.append(node); const knob = el('i'); if (resize) p.append(knob);
  const draw = () => { if (resize) { m.w = Math.max(24, Math.min(v.width, m.w)); m.h = m.w * h / w; } m.x = Math.max(0, Math.min(Math.max(0, v.width - m.w), m.x)); m.y = Math.max(0, Math.min(Math.max(0, v.height - m.h), m.y)); p.style.cssText = `left:${m.x / v.width * 100}%;top:${m.y / v.height * 100}%;width:${m.w / v.width * 100}%;height:${m.h / v.height * 100}%`; }; b.append(p); draw(); let g = null;
  p.onpointerdown = e => { e.stopPropagation(); p.setPointerCapture(e.pointerId); g = [e.clientX, e.clientY, { ...m }, e.target === knob]; }; p.onpointermove = e => { if (!g) return; const k = b.clientWidth / v.width, dx = (e.clientX - g[0]) / k, dy = (e.clientY - g[1]) / k; if (g[3]) m.w = g[2].w + Math.max(dx, dy * w / h); else { m.x = g[2].x + dx; m.y = g[2].y + dy; } draw(); moved?.(m); }; p.onpointerup = p.onpointercancel = e => { e.stopPropagation(); g = null; }; return draw;
}
const centre = (b, v, h) => Math.max(8, Math.min(v.height - h - 8, (pagesEl.scrollTop + pagesEl.clientHeight * .5 - b.offsetTop) / (b.clientWidth / v.width) - h / 2));
function place(node, w, h, done, after = null) { // w dan h dalam titik PDF
  setTool('put'); const b = pagesEl.children[cur.page - 1], v = viewport(b.P, 1), m = { x: (v.width - w) / 2, y: centre(b, v, h), w, h }; placing = m; frame(b, v, m, node, true);
  $('opt').replaceChildren(el('p', '', 'Geser ke tempatnya, tarik titik biru untuk ukuran'), act(el('button', '', 'Batal'), () => setTool(after)), act(el('button', 'main', 'Tempel'), () => { const [x, y] = v.convertToPdfPoint(m.x, m.y + m.h); setTool(after); addAnn(b.i, { ...done, x, y, w: m.w, h: m.h, ang: rotation(b.P) }); }));
}

// ---------- Edit isi: teks dan gambar yang sudah ada ----------
let E = null; // { b, P (halaman semula), a, old, kind }
const INKS = ['#14284a', '#d3261c', '#1557a8', '#1b7237'];
function editBar(o) { const t = el('button', 'line'), g = el('button', 'line'); t.append(icon('addt'), 'Teks'); g.append(icon('img'), 'Gambar'); o.append(act(t, addText), act(g, () => $('fPut').click()), el('span', 'sp'), act(el('button', 'main', 'Selesai'), () => setTool(null))); for (const b of pagesEl.children) if (b.near) over(b); toast('Ketuk teks atau gambar yang mau diubah.'); }
async function outline(b, g, v) { // garis tipis: bagian yang bisa diketuk
  const P = b.P, list = [...fresh(P, await runsOf(P)).map(r => r.cover), ...await picsOf(P), ...P.ann.filter(a => (a.t === 'text' && a.text) || a.img)]; if (P !== b.P || tool !== 'edit' || E) return; g.save(); g.strokeStyle = '#1557a8'; g.globalAlpha = .5; g.lineWidth = v.scale * .6; for (const a of list) { g.beginPath(); sigBox(a).forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...v.convertToViewportPoint(...p))); g.closePath(); g.stroke(); } g.restore();
}
async function tapEdit(b, [x, y]) {
  const P = b.P, old = P.ann.findLast(a => ((a.t === 'text' && a.text) || a.img) && inBox(a, x, y)); if (old) return old.t === 'text' ? editText(b, old, old) : editPic(b, old, old);
  const r = fresh(P, await runsOf(P)).findLast(r => inBox(r.cover, x, y)); const im = r ? null : (await picsOf(P)).findLast(a => inBox(a, x, y)); if (b.P !== P || tool !== 'edit' || E) return;
  if (r) { const c = b.querySelector('.pg'); if (c) editText(b, objectOf(P, r, c, viewport(P, c.width / viewport(P, 1).width))); } else if (im) { try { const t = await takeOut(P, im); if (b.P === P && tool === 'edit' && !E) editPic(b, t.a, null, t.page); } catch (x) { console.warn(x); toast('Gambar ini tidak bisa diubah.'); } }
  else if (!(await runsOf(P)).length) toast('Halaman ini berupa gambar hasil scan, jadi teksnya belum bisa diubah.');
}
const spot = (v, a) => { const [x, y] = v.convertToViewportPoint(...sigBox(a)[3]); return { x, y, w: a.w, h: a.h }; };
function begin(b, a, old, kind, page) { $('toast').hidden = true; E = { b, P: b.P, a, old, kind, page: page || b.P }; b.P = { ...E.page, ann: E.page.ann.filter(x => x !== old), rev: uid() }; b.key = null; paint(b); $('opt').hidden = true; for (const o of pagesEl.children) if (o.near && o !== b) over(o); }
function closeEdit() { const { b, P } = E; E = null; $('edt').hidden = true; $('put')?.remove(); if (b.isConnected && b.P !== cur?.pages[b.i]) { b.P = cur?.pages[b.i] || P; b.key = null; paint(b); } }
function finish(a) { const { b, old, page } = E, i = b.i, ann = page.ann.filter(x => x !== old); closeEdit(); patch(i, { cut: page.cut, view: page.view, ann: a ? [...ann, a] : ann }); setTool('edit'); $('toast').hidden = true; }
function editText(b, a, old = null, isNew) {
  begin(b, a, old, 'text'); const v = viewport(b.P, 1), t = $('eT'), was = JSON.stringify(a); t.value = a.text; let m = spot(v, a), redraw = null; const flat = ((rotation(b.P) - a.ang) % 360 + 360) % 360 < 1;
  const up = () => { const n = keepTop(E.a, sized({ ...E.a, text: t.value || ' ' })); E.a = { ...n, text: t.value }; if (flat) { Object.assign(m, spot(v, n)); m.w = Math.max(16, m.w); redraw ??= frame(b, v, m, null, false, q => { const [x, y] = v.convertToPdfPoint(q.x, q.y + E.a.h); E.a = { ...E.a, x, y }; over(b, E.a); }); redraw(); } over(b, E.a); $('eS').textContent = Math.round(E.a.size * 10) / 10 + ''; $('eB').setAttribute('aria-pressed', E.a.b); for (const s of document.querySelectorAll('#eC .sw')) s.setAttribute('aria-pressed', s.c === E.a.c); };
  E.up = up; t.oninput = up; const set = o => { E.a = keepTop(E.a, sized({ ...E.a, ...o, text: t.value || ' ' })); up(); }; $('eM').onclick = () => set({ size: Math.max(4, Math.round(E.a.size) - 1) }); $('eP').onclick = () => set({ size: Math.min(200, Math.round(E.a.size) + 1) }); $('eB').onclick = () => set({ b: !E.a.b }); $('eC').replaceChildren(...[...new Set([a.c, ...INKS])].slice(0, 4).map((c, i) => { const s = el('button', 'sw'); s.c = c; s.style.setProperty('--c', c); s.setAttribute('aria-label', i ? 'Warna ' + i : 'Warna semula'); return act(s, () => set({ c })); }));
  $('eD').hidden = !!isNew; $('eD').onclick = () => a.cover ? finish({ ...E.a, text: '', w: 4 }) : finish(null); $('eX').onclick = () => { closeEdit(); setTool('edit'); }; $('eOk').onclick = () => { const text = plain(t.value), swapped = text !== t.value.replace(/\s+$/, ''); if (isNew && !text) { closeEdit(); return setTool('edit'); } const n = text || !a.cover ? keepTop(E.a, sized({ ...E.a, text })) : { ...E.a, text: '', w: 4 }; if (JSON.stringify(n) === was) { closeEdit(); return setTool('edit'); } finish(text || a.cover ? n : null); if (swapped) toast('Huruf yang belum didukung diganti tanda tanya.'); };
  $('edt').hidden = false; up(); requestAnimationFrame(() => { if (!E) return; const k = b.clientWidth / v.width; if (k * a.size < 15) setZoom(Math.min(3, zoom * 16 / (k * a.size)), 0, 0); const z = b.clientWidth / v.width; pagesEl.scrollTop = b.offsetTop + m.y * z - 70; pagesEl.scrollLeft = m.x * z - 24; over(b, E.a); }); t.focus({ preventScroll: true }); if (isNew) return; t.setSelectionRange(t.value.length, t.value.length);
}
function addText() { const b = pagesEl.children[cur.page - 1], v = viewport(b.P, 1), [x, y] = v.convertToPdfPoint(v.width * .15, centre(b, v, 20) + 17); editText(b, newText(x, y, rotation(b.P)), null, true); }
async function editPic(b, a, old, page) {
  begin(b, a, old, 'pic', page); const v = viewport(b.P, 1), m = spot(v, a), flat = ((rotation(b.P) - a.ang) % 360 + 360) % 360 < 1, n = Object.assign(new Image(), { src: a.img, alt: '' }); if (flat) frame(b, v, m, n, true); else over(b, a);
  const o = $('opt'); o.hidden = false; const d = ib('trash', 'Hapus gambar', () => finish(null)); o.replaceChildren(d, el('p', '', flat ? 'Geser, atau tarik titik biru' : 'Gambar miring hanya bisa dihapus'), act(el('button', '', 'Batal'), () => { closeEdit(); setTool('edit'); }), act(el('button', 'main', 'Simpan'), () => { if (!flat) { closeEdit(); return setTool('edit'); } const [x, y] = v.convertToPdfPoint(m.x, m.y + m.h); finish({ ...a, x, y, w: m.w, h: m.h }); }));
}
$('fPut').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const p = await photo(f), img = p.pic.toDataURL('image/jpeg', .88), k = Math.min(260 / p.w, 260 / p.h); place(Object.assign(new Image(), { src: img, alt: '' }), p.w * k, p.h * k, { t: 'img', img }, 'edit'); } catch { toast('Gambar itu tidak bisa dibuka.'); } };
function askStamp() {
  const d = el('div', 'sts'), today = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }); for (const [s, c] of [['LUNAS', '#c0261c'], ['DISETUJUI', '#1b7237'], ['DITOLAK', '#c0261c'], ['SALINAN', '#1557a8'], ['RAHASIA', '#c0261c'], ['DITERIMA', '#1b7237']]) { const b = el('button', '', s); b.style.setProperty('--c', c); d.append(act(b, () => { shut(); const z = stampSize(s, today, 54), a = { t: 'stamp', label: s, sub: today, c }, k = 4, cv = el('canvas'); cv.width = z.w * k; cv.height = z.h * k; drawMark(cv.getContext('2d'), { ...a, x: 0, y: 0, ...z, ang: 0 }, { scale: k, rotation: 0, convertToViewportPoint: (x, y) => [x * k, (z.h - y) * k] }); place(cv, z.w, z.h, a); })); }
  sheet('Pilih stempel', 'Tanggal hari ini ikut tertulis.', [d]);
}
let mySign = null;
function askSign() {
  const use = s => place(Object.assign(new Image(), { src: s.img, alt: '' }), 150, 150 * s.h / s.w, { t: 'sign', img: s.img }); if (mySign) return sheet('Tanda tangan', '', [item('sign', 'Pakai tanda tangan terakhir', '', () => use(mySign)), item('pen', 'Buat yang baru', '', drawNew)]); drawNew();
  function drawNew() {
    const c = el('canvas'); c.id = 'pad'; let down = false, any = false, last = null, box = [1e9, 1e9, 0, 0]; const ok = btns(['Ulangi', () => { c.width = c.width; set(); any = false; box = [1e9, 1e9, 0, 0]; }], ['Pakai', () => { if (!any) return toast('Goreskan tanda tangan Anda dulu.'); const q = 8, x = Math.max(0, box[0] - q), y = Math.max(0, box[1] - q), w = Math.min(c.width, box[2] + q) - x, h = Math.min(c.height, box[3] + q) - y, t = el('canvas'); t.width = w; t.height = h; t.getContext('2d').drawImage(c, -x, -y); mySign = { img: t.toDataURL('image/png'), w, h }; shut(); use(mySign); }, 'main']);
    sheet('Tanda tangan di sini', 'Goreskan dengan jari.', [c, ok]); const g = c.getContext('2d'), k = 3; c.width = c.clientWidth * k; c.height = c.clientHeight * k; const set = () => { g.strokeStyle = '#14284a'; g.lineWidth = 2.6 * k; g.lineCap = g.lineJoin = 'round'; }; set();
    const at = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * k, (e.clientY - r.top) * k]; }; c.onpointerdown = e => { c.setPointerCapture(e.pointerId); down = true; last = at(e); }; c.onpointermove = e => { if (!down) return; const p = at(e); g.beginPath(); g.moveTo(...last); g.lineTo(...p); g.stroke(); for (const s of [last, p]) box = [Math.min(box[0], s[0]), Math.min(box[1], s[1]), Math.max(box[2], s[0]), Math.max(box[3], s[1])]; last = p; any = true; }; c.onpointerup = c.onpointercancel = () => { down = false; };
  }
}

// ---------- Cari teks ----------
let finds = [], fi = 0, findT;
async function find() {
  const q = $('fq').value.trim().toLowerCase(), d = cur; finds = []; fi = 0; if (q) for (const P of d.pages) for (const t of await textOf(P)) { const s = t.s.toLowerCase(); let i = -1; while ((i = s.indexOf(q, i + 1)) >= 0) finds.push({ P, quads: [quad(t, frac(t.s, i), frac(t.s, i + q.length))] }); } if (d !== cur || $('fq').value.trim().toLowerCase() !== q) return; goFind(0);
}
function goFind(n) { fi = finds.length ? (n + finds.length) % finds.length : 0; $('fn').textContent = !$('fq').value.trim() ? '' : finds.length ? `${fi + 1} dari ${finds.length}` : 'Tidak ada'; for (const b of pagesEl.children) over(b); const f = finds[fi]; if (!f) return; const b = [...pagesEl.children].find(x => x.P === f.P); if (!b) return; const v = viewport(b.P, b.clientWidth / viewport(b.P, 1).width), [, y] = v.convertToViewportPoint(f.quads[0][0], f.quads[0][1]); pagesEl.scrollTop = b.offsetTop + y - pagesEl.clientHeight * .35; }
$('rFind').onclick = () => { setTool(null); $('fbar').hidden = false; $('fq').focus(); }; $('fX').onclick = () => { $('fbar').hidden = true; $('fq').value = ''; find(); }; $('fq').oninput = () => { clearTimeout(findT); findT = setTimeout(find, 200); }; $('fNext').onclick = () => goFind(fi + 1); $('fq').onkeydown = e => { if (e.key === 'Enter') goFind(fi + 1); };

// ---------- Atur halaman ----------
let sel = new Set();
function organize() { setTool(null); if (!editable()) return; sel = new Set(); show('org'); grid(); }
function grid() {
  sel = new Set([...sel].filter(id => cur.pages.some(P => P.id === id))); $('oGrid').replaceChildren(...cur.pages.map((P, i) => { const b = el('button'), w = el('div'); b.append(w, String(i + 1)); b.setAttribute('aria-pressed', sel.has(P.id)); b.setAttribute('aria-label', 'Halaman ' + (i + 1)); thumbOf(P, 110).then(c => w.replaceChildren(c)); return act(b, () => { sel.has(P.id) ? sel.delete(P.id) : sel.add(P.id); b.setAttribute('aria-pressed', sel.has(P.id)); bar(); }); })); bar();
}
function bar() { $('oInfo').textContent = sel.size ? `${sel.size} halaman dipilih` : 'Ketuk halaman untuk memilih'; for (const b of document.querySelectorAll('[data-o]')) b.disabled = !sel.size; $('oUndo').disabled = !cur.undo.length; }
$('oBack').onclick = () => { show('read'); setZoom(zoom, 0, 0); };
for (const b of document.querySelectorAll('[data-o]')) b.onclick = async () => {
  const o = b.dataset.o, p = [...cur.pages], on = P => sel.has(P.id);
  if (o === 'left') { for (let i = 1; i < p.length; i++) if (on(p[i]) && !on(p[i - 1])) [p[i - 1], p[i]] = [p[i], p[i - 1]]; } else if (o === 'right') { for (let i = p.length - 2; i >= 0; i--) if (on(p[i]) && !on(p[i + 1])) [p[i + 1], p[i]] = [p[i], p[i + 1]]; }
  else if (o === 'rot') p.forEach((P, i) => { if (on(P)) p[i] = { ...P, rot: (P.rot + 90) % 360 }; });
  else if (o === 'del') { if (sel.size === p.length) return toast('Sisakan minimal satu halaman.'); commit(p.filter(P => !on(P))); grid(); return toast('Halaman dihapus. Ketuk panah di atas untuk membatalkan.'); }
  else if (o === 'cut') { const bytes = await build(p.filter(on)), d = await addDoc(stem(cur.name) + ' (pisahan).pdf', bytes), from = cur; docs.splice(docs.indexOf(from), 1); docs.unshift(from); return result('Halaman dipisahkan', `${d.pages.length} halaman menjadi file baru. File aslinya tidak berubah.`, d); }
  if (p.some((P, i) => P !== cur.pages[i])) { commit(p); grid(); }
};

// ---------- Gabung dan foto ke PDF ----------
async function photo(f) { const im = await createImageBitmap(f), k = Math.min(1, 2400 / Math.max(im.width, im.height)), c = el('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); return { name: f.name, jpg: await blobBytes(await toBlob(c, 'image/jpeg', .88)), pic: c, w: c.width, h: c.height }; }
function startJoin(photos, d) { setTool(null); work = { join: true, photos, items: d ? [{ name: d.name, d }] : [], back: cur }; show('work'); drawWork(); if (photos) $('fImg').click(); }
async function addFiles(l) {
  for (const f of l) try { if (/^image\//.test(f.type)) work.items.push(await photo(f)); else { const d = await addDoc(f.name, new Uint8Array(await f.arrayBuffer())); if (d.src.locked) toast(f.name + ' dikunci, jadi tidak bisa digabung.'); else work.items.push({ name: f.name, d }); } } catch { toast(f.name + ' tidak bisa dibaca.'); } drawWork();
}
for (const i of ['fMix', 'fImg']) $(i).onchange = e => { const l = [...e.target.files]; e.target.value = ''; addFiles(l); };
function addSheet() { sheet('Tambah ke gabungan', '', [item('folder', 'PDF atau gambar dari perangkat', '', () => $('fMix').click()), item('imgs', 'Foto dari kamera atau galeri', '', () => $('fImg').click()), ...docs.filter(d => !d.src.locked && !work.items.some(x => x.d === d)).map(d => { const r = el('button', 'tl'); r.append(pic(d), names(d.name, `${d.pages.length} halaman`)); return act(r, () => { work.items.push({ name: d.name, d }); drawWork(); work.items.length < docs.length ? addSheet() : shut(); }); }), btns(['Selesai', shut, 'main'])]); }
function drawWork() {
  const b = $('wBody'); b.replaceChildren(); if (!work.join) return drawPress(b); const n = work.items.reduce((s, x) => s + (x.d?.pages.length || 1), 0); $('wName').textContent = work.photos ? 'Foto ke PDF' : 'Gabung file'; $('wInfo').textContent = work.items.length ? `${work.items.length} file, ${n} halaman` : 'Urutannya bisa digeser';
  for (const x of work.items) { const r = el('div', 'row'), g = ib('grip', 'Geser urutan ' + x.name), p = el('span', 'pic'); g.className = 'ic g'; r.x = x; const q = x.d ? pic(x.d) : (p.append(x.pic), p); r.append(g, q, names(x.name, x.d ? `${x.d.pages.length} halaman` : 'Foto, 1 halaman'), ib('x', 'Keluarkan ' + x.name, () => { work.items.splice(work.items.indexOf(x), 1); drawWork(); })); lift(g, r); b.append(r); }
  if (!work.items.length) { const e = el('div', 'none'); e.append(el('b', '', work.photos ? 'Belum ada foto' : 'Belum ada file'), work.photos ? 'Ambil foto dokumen atau pilih dari galeri. Satu foto menjadi satu halaman A4.' : 'Tambahkan PDF dan foto yang mau disatukan.'); b.append(e); }
  const a = el('button', 'line add'); a.append(icon('plus'), work.photos ? 'Tambah foto' : 'Tambah file'); b.append(act(a, () => work.photos ? $('fImg').click() : addSheet())); $('wGo').textContent = work.photos ? 'Buat PDF' : 'Gabungkan jadi PDF'; $('wGo').disabled = work.items.length < (work.photos ? 1 : 2); $('wGo').onclick = doJoin;
}
function lift(g, r) { // geser untuk mengurutkan; panah atas dan bawah untuk papan ketik
  let y = 0; const move = (a, b) => { const l = work.items; l.splice(b, 0, ...l.splice(a, 1)); }; g.onpointerdown = e => { g.setPointerCapture(e.pointerId); y = e.clientY; r.classList.add('lift'); };
  g.onpointermove = e => { if (!r.classList.contains('lift')) return; let d = e.clientY - y; const p = r.previousElementSibling, n = r.nextElementSibling, i = work.items.indexOf(r.x); if (p?.x && d < -p.offsetHeight / 2) { y -= p.offsetHeight; d += p.offsetHeight; move(i, i - 1); p.before(r); g.setPointerCapture(e.pointerId); } else if (n?.x && d > n.offsetHeight / 2) { y += n.offsetHeight; d -= n.offsetHeight; move(i, i + 1); n.after(r); g.setPointerCapture(e.pointerId); } r.style.transform = `translateY(${d}px)`; }; g.onpointerup = () => { r.classList.remove('lift'); r.style.transform = ''; };
  g.onkeydown = e => { const k = { ArrowUp: -1, ArrowDown: 1 }[e.key], i = work.items.indexOf(r.x); if (!k || i + k < 0 || i + k >= work.items.length) return; e.preventDefault(); move(i, i + k); drawWork(); $('wBody').querySelectorAll('.g')[i + k].focus(); };
}
async function doJoin() {
  const set = waiting('Menyusun PDF'), photos = work.photos; try {
    const out = await PDFDocument.create(), l = work.items; for (const [i, x] of l.entries()) { set((i + .3) / l.length); if (x.d) { const s = await PDFDocument.load(await bytesOf(x.d), { updateMetadata: false }); for (const p of await out.copyPages(s, s.getPageIndices())) out.addPage(p); } else { const im = await out.embedJpg(x.jpg), [W, H] = x.w > x.h ? [841.89, 595.28] : [595.28, 841.89], k = Math.min((W - 40) / x.w, (H - 40) / x.h); out.addPage([W, H]).drawImage(im, { x: (W - x.w * k) / 2, y: (H - x.h * k) / 2, width: x.w * k, height: x.h * k }); } }
    const bytes = await out.save(), d = await addDoc(free(photos ? 'Foto.pdf' : 'Gabungan.pdf'), bytes); unwait(); result(photos ? 'PDF sudah jadi' : 'File sudah digabung', `${d.pages.length} halaman, ${sizeText(bytes.length)}.`, d);
  } catch (x) { console.warn(x); unwait(); toast('Penggabungan gagal. Coba keluarkan file yang terakhir ditambahkan.'); }
}
const free = n => { let k = 1, s = n; while (docs.some(d => d.name === s)) s = `${stem(n)} ${++k}.pdf`; return s; };
function result(title, text, d, big) { sheet(title, '', [...(big ? [el('div', 'big', big)] : []), Object.assign(el('p', '', text)), btns(['Simpan', () => { shut(); saveDoc(d); }], ['Buka', () => { shut(); open(d); }, 'main']), item('share', 'Bagikan ke WhatsApp, email, dan lainnya', '', () => toast('Di aplikasi aslinya, menu berbagi Android terbuka di sini.'))]); }

// ---------- Kompres ----------
const LEVELS = [['Kualitas tinggi', 'Tetap bagus saat dicetak', 220, .85], ['Seimbang', 'Untuk email dan WhatsApp', 150, .74], ['Paling kecil', 'Untuk dibaca di layar', 96, .55]];
function startPress(d) { const go = d => { if (d.src.locked) return toast('PDF ini terkunci, jadi tidak bisa dikompres.'); setTool(null); work = { d, level: 1, back: cur }; show('work'); drawWork(); }; d ? go(d) : pickDoc('Kompres yang mana?', go); }
function drawPress(b) {
  const d = work.d; $('wName').textContent = 'Kompres PDF'; $('wInfo').textContent = 'File aslinya tidak diubah'; const r = el('div', 'row'); r.style.cssText = 'padding:14px 16px;gap:14px;border:0'; r.append(pic(d), names(d.name, `${d.pages.length} halaman, ${sizeText(d.size)}`)); b.append(r);
  LEVELS.forEach(([n, s], i) => { const l = el('label', 'lv'), c = el('input'); c.type = 'radio'; c.name = 'lv'; c.checked = i === work.level; c.onchange = () => { work.level = i; }; l.append(c, names(n, s)); b.append(l); }); $('wGo').textContent = 'Kompres'; $('wGo').disabled = false; $('wGo').onclick = async () => {
    const set = waiting('Mengompres ' + d.name), [, , dpi, q] = LEVELS[work.level]; try { const from = await bytesOf(d), out = await optimize(from, dpi, q, { onStep: set }); unwait(); if (out.length > from.length * .97) return toast('File ini sudah ringkas, jadi tidak bisa diperkecil lagi.'); const n = await addDoc(free(stem(d.name) + ' kecil.pdf'), out); result('Lebih kecil ' + Math.round((1 - out.length / from.length) * 100) + '%', 'Teksnya tetap tajam. Disimpan sebagai file baru.', n, `${sizeText(from.length)} menjadi ${sizeText(out.length)}`); } catch (x) { console.warn(x); unwait(); toast('File ini tidak bisa dikompres.'); }
  };
}
$('wBack').onclick = () => { const b = work.back; work = null; if (b && docs.includes(b)) { cur = b; show('read'); setZoom(zoom, 0, 0); } else goHome(); };

// ---------- Mulai ----------
$('hbody').append(el('div', 'none', 'Menyiapkan file contoh')); for (const [n, f, w] of samples) try { await addDoc(n, await f(), w); if ($('home').hidden === false) home(); } catch (x) { console.warn(n, x.message); } docs[1] && (docs[1].star = true); if (!cur && !work) home();
