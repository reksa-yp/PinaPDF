import { tr, $, el, toast, modal } from './js/ui.js';
import { S, on, openFiles, openBytes, show, closeDoc, save, undo, redo, openFind, zoomBy, setZoom, layout, title, dirty } from './js/reader.js';
import { insertFiles, dropIndex, dropLine } from './js/thumbs.js';
import { copySnap, setTool } from './js/tools.js';
import './js/edit.js'; import './js/notes.js'; import './js/ocr.js'; import * as C from './js/compress.js';
import { checkUpdate, languageMenu, onInstall, support } from './js/welcome.js'; import { print } from './js/print.js';
import * as J from './js/join.js';

const VIEWS = { read: 'vRead', join: 'vJoin', comp: 'vComp' }; let view = 'read';
// Kelompok alat di bilah atas
let group = 'home'; const EDIT = ['edit', 'pen', 'mark', 'erase', 'sign'], tabs = [...document.querySelectorAll('[data-rb]')];
function marks() { const r = !$('vRead').hidden; for (const b of tabs) b.setAttribute('aria-selected', r && b.dataset.rb === group); $('mJoin').setAttribute('aria-selected', view === 'join'); $('mComp').setAttribute('aria-selected', view === 'comp'); for (const g of document.querySelectorAll('.grp')) g.hidden = g.dataset.g !== group; document.body.dataset.g = group; }
for (const b of tabs) b.onclick = () => { if (b.dataset.rb !== group && EDIT.includes($('pages').dataset.tool) && b.dataset.rb !== 'edit') setTool('text'); group = b.dataset.rb; mode('read'); };
function mode(m) { view = m; for (const k in VIEWS) $(VIEWS[k]).hidden = k !== m; marks(); if (m === 'read' && S.cur) layout(); J.hooks.title(); }
J.hooks.title = C.hooks.title = () => { const n = J.items.length, c = C.items.length; document.title = view === 'join' ? (n ? tr`Gabung ${n} file - PinaPDF` : tr`Gabung file - PinaPDF`) : view === 'comp' ? (c ? tr`Kompres ${c} file - PinaPDF` : tr`Kompres PDF - PinaPDF`) : title(); };
const adder = () => view === 'comp' ? C : J; // daftar yang sedang tampil
J.hooks.open = r => { mode('read'); openBytes(r.name, r.bytes, null, { unsaved: true }); };
const join = f => { mode('join'); J.addFiles(f); }, read = f => { mode('read'); openFiles(f, join); };
$('mJoin').onclick = () => mode('join'); $('mComp').onclick = () => mode('comp'); $('bOpen').onclick = () => $('fRead').click(); $('fRead').onchange = e => { const f = [...e.target.files]; e.target.value = ''; read(f); };
$('bSide').onclick = () => { $('side').hidden = !$('side').hidden; };
function help() {
  const t = el('dl'); for (const [k, v] of [['Ctrl O', tr`Buka file`], ['Ctrl S', tr`Simpan`], ['F12', tr`Simpan sebagai`], ['Ctrl P', tr`Cetak`], ['Ctrl W', tr`Tutup tab`], ['Ctrl Z, Ctrl Y', tr`Urungkan, ulangi`], ['Ctrl F', tr`Cari teks`], ['Ctrl + / - / 0', tr`Perbesar, perkecil, selebar layar`], [tr`Ctrl roda mouse`, tr`Zoom di posisi kursor`], ['Esc', tr`Kembali ke pilih teks`], [tr`Ctrl klik, Shift klik`, tr`Pilih beberapa thumbnail`], ['Ctrl A / X / C / V / D', tr`Di thumbnail: semua, potong, salin, tempel, gandakan`], ['Delete', tr`Di thumbnail: hapus halaman. Di Edit: hapus yang dipilih`], [tr`Shift saat menarik`, tr`Di Edit: garis lurus, ukuran gambar bebas`]]) t.append(el('dt', '', k), el('dd', '', v));
  modal(tr`Tombol cepat`, [t, el('p', 'small', tr`PinaPDF versi ${window.pinapdf.version}. Powered by ASKER.`)], [[tr`Dukung pengembang`, () => { document.querySelector('dialog').close(); support(); }], [tr`Periksa update`, () => { document.querySelector('dialog').close(); checkUpdate(); }], [tr`Tutup`, 1, 'main']], { wide: true });
}
$('bHelp').onclick = help;
addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]')) return; const k = e.key.toLowerCase(), c = e.ctrlKey || e.metaKey, reading = !$('vRead').hidden, typing = e.target.matches('input,textarea,select'), go = f => { e.preventDefault(); f(); };
  if (k === 'f1') return go(help); if (c && k === 'o') return go(() => $({ read: 'fRead', join: 'fJoin', comp: 'fComp' }[view]).click()); if (!reading || !S.cur) return;
  if (k === 'f12') return go(() => save(S.cur, true)); if (k === 'escape' && !typing) return setTool('text'); if (!c) return;
  if (k === 'c' && !typing && !String(getSelection())) return copySnap() && e.preventDefault(); if (typing && 'zy'.includes(k)) return;
  const f = { s: () => save(S.cur, e.shiftKey), p: print, w: () => closeDoc(S.cur), z: e.shiftKey ? redo : undo, y: redo, f: openFind, '=': () => zoomBy(1.2), '+': () => zoomBy(1.2), '-': () => zoomBy(1 / 1.2), 0: () => setZoom('width') }[k]; if (f) go(f);
});

// Seret file dari Explorer: ke thumbnail = sisipkan, ke tempat lain = buka atau tambah ke daftar
let depth = 0; const files = e => [...(e.dataTransfer?.types || [])].includes('Files'), side = e => !$('vRead').hidden && S.cur && e.target.closest?.('#tlist'), off = () => { depth = 0; $('drop').hidden = true; dropLine(); };
addEventListener('dragenter', e => { if (files(e)) { depth++; $('drop').textContent = $('vRead').hidden ? tr`Lepas untuk menambah ke daftar` : tr`Lepas untuk membuka PDF`; $('drop').hidden = !!side(e); } });
addEventListener('dragleave', e => { if (files(e) && --depth <= 0) off(); });
addEventListener('dragover', e => { if (!files(e)) return; e.preventDefault(); const s = side(e); $('drop').hidden = !!s; dropLine(s ? dropIndex(e) : null); });
addEventListener('drop', e => { if (!files(e)) return; e.preventDefault(); const f = [...e.dataTransfer.files], s = side(e), i = s && dropIndex(e); off(); s ? insertFiles(f, i) : view === 'read' ? read(f) : adder().addFiles(f); });

// Kirim isi dokumen yang terbuka ke Gabung file atau Kompres PDF
$('bOpt').onclick = async () => { const d = S.cur; if (!d) return mode('comp'); on.flush.forEach(f => f()); const { bytesOf } = await import('./js/reader.js'); let b; try { b = await bytesOf(d); } catch { return toast(tr`PDF ini dikunci, jadi hanya bisa dibaca.`); } mode('comp'); const k = C.items.findIndex(i => i.path && i.path === d.path); if (k >= 0) C.items.splice(k, 1); await C.addBytes(d.name, b, d.path); };
$('bToJoin').onclick = async () => { const d = S.cur, { bytesOf } = await import('./js/reader.js'); try { const b = await bytesOf(d); mode('join'); await J.addBytes(d.name, b, d.path); } catch { toast(tr`PDF ini dikunci, jadi tidak bisa digabung.`); } };

if (innerWidth <= 720) $('side').hidden = true; marks(); show(null); J.drawList(); J.hooks.title();
let queue = Promise.resolve(); window.pinapdf.onFiles(r => { queue = queue.then(() => fromExplorer(r)); });
async function fromExplorer({ mode: m, files }) {
  const name = f => f.split(/[\\/]/).pop(); mode(m); if (m !== 'read') files.sort((a, b) => name(a).localeCompare(name(b), 'id', { numeric: true })); // Windows tidak menjamin urutan pilihan
  for (const f of files) { let b; try { b = new Uint8Array(await window.pinapdf.read(f)); } catch { toast(tr`${name(f)} tidak bisa dibaca.`); continue; } await (m === 'read' ? openBytes(name(f), b, f) : adder().addBytes(name(f), b, f)); }
}
const closeAll = async () => { for (const d of S.docs.filter(dirty)) { mode('read'); show(d); if (!await closeDoc(d)) return false; } return true; };
window.pinapdf.onCloseRequest(async () => { if (await closeAll()) window.pinapdf.closeNow(); }); onInstall(closeAll); languageMenu(() => !S.docs.length && !J.items.length && !C.items.length);
