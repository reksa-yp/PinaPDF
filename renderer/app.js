import { $, el, toast, modal } from './js/ui.js';
import { S, openFiles, openBytes, show, closeDoc, save, undo, redo, openFind, zoomBy, setZoom, layout, title, dirty } from './js/reader.js';
import { insertFiles, dropIndex, dropLine } from './js/thumbs.js';
import { copySnap, setTool } from './js/tools.js';
import './js/edit.js'; import './js/notes.js'; import './js/ocr.js'; import { print } from './js/print.js';
import * as J from './js/join.js';

function mode(m) {
  const r = m === 'read'; $('vRead').hidden = !r; $('vJoin').hidden = r; $('mRead').setAttribute('aria-selected', r); $('mJoin').setAttribute('aria-selected', !r); if (r && S.cur) layout(); J.hooks.title();
}
J.hooks.title = () => { const n = J.items.length; document.title = $('vRead').hidden ? (n ? `Gabung ${n} file - PinaPDF` : 'Gabung file - PinaPDF') : title(); };
J.hooks.open = r => { mode('read'); openBytes(r.name, r.bytes, null, { unsaved: true }); };
const join = f => { mode('join'); J.addFiles(f); }, read = f => { mode('read'); openFiles(f, join); };
$('mRead').onclick = () => mode('read'); $('mJoin').onclick = () => mode('join'); $('bOpen').onclick = () => $('fRead').click(); $('fRead').onchange = e => { const f = [...e.target.files]; e.target.value = ''; read(f); };
$('bSide').onclick = () => { $('side').hidden = !$('side').hidden; };
function help() {
  const t = el('dl'); for (const [k, v] of [['Ctrl O', 'Buka file'], ['Ctrl S', 'Simpan'], ['F12', 'Simpan sebagai'], ['Ctrl P', 'Cetak'], ['Ctrl W', 'Tutup tab'], ['Ctrl Z, Ctrl Y', 'Urungkan, ulangi'], ['Ctrl F', 'Cari teks'], ['Ctrl + / - / 0', 'Perbesar, perkecil, selebar layar'], ['Ctrl roda mouse', 'Zoom di posisi kursor'], ['Esc', 'Kembali ke pilih teks'], ['Ctrl klik, Shift klik', 'Pilih beberapa thumbnail'], ['Ctrl A / X / C / V / D', 'Di thumbnail: semua, potong, salin, tempel, gandakan'], ['Delete', 'Di thumbnail: hapus halaman. Di Edit: hapus yang dipilih'], ['Shift saat menarik', 'Di Edit: garis lurus, ukuran gambar bebas']]) t.append(el('dt', '', k), el('dd', '', v));
  modal('Tombol cepat', t, [['Tutup', 1, 'main']], { wide: true });
}
$('bHelp').onclick = help;
addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]')) return; const k = e.key.toLowerCase(), c = e.ctrlKey || e.metaKey, reading = !$('vRead').hidden, typing = e.target.matches('input,textarea,select'), go = f => { e.preventDefault(); f(); };
  if (k === 'f1') return go(help); if (c && k === 'o') return go(() => $(reading ? 'fRead' : 'fJoin').click()); if (!reading || !S.cur) return;
  if (k === 'f12') return go(() => save(S.cur, true)); if (k === 'escape' && !typing) return setTool('text'); if (!c) return;
  if (k === 'c' && !typing && !String(getSelection())) return copySnap() && e.preventDefault(); if (typing && 'zy'.includes(k)) return;
  const f = { s: () => save(S.cur, e.shiftKey), p: print, w: () => closeDoc(S.cur), z: e.shiftKey ? redo : undo, y: redo, f: openFind, '=': () => zoomBy(1.2), '+': () => zoomBy(1.2), '-': () => zoomBy(1 / 1.2), 0: () => setZoom('width') }[k]; if (f) go(f);
});

// Seret file dari Explorer: ke thumbnail = sisipkan, ke tempat lain = buka atau tambah ke daftar
let depth = 0; const files = e => [...(e.dataTransfer?.types || [])].includes('Files'), side = e => !$('vRead').hidden && S.cur && e.target.closest?.('#tlist'), off = () => { depth = 0; $('drop').hidden = true; dropLine(); };
addEventListener('dragenter', e => { if (files(e)) { depth++; $('drop').textContent = $('vRead').hidden ? 'Lepas untuk menambah ke daftar' : 'Lepas untuk membuka PDF'; $('drop').hidden = !!side(e); } });
addEventListener('dragleave', e => { if (files(e) && --depth <= 0) off(); });
addEventListener('dragover', e => { if (!files(e)) return; e.preventDefault(); const s = side(e); $('drop').hidden = !!s; dropLine(s ? dropIndex(e) : null); });
addEventListener('drop', e => { if (!files(e)) return; e.preventDefault(); const f = [...e.dataTransfer.files], s = side(e), i = s && dropIndex(e); off(); s ? insertFiles(f, i) : $('vRead').hidden ? J.addFiles(f) : read(f); });

// Kirim isi dokumen yang terbuka ke Gabung file
$('bToJoin').onclick = async () => { const d = S.cur, { bytesOf } = await import('./js/reader.js'); try { const b = await bytesOf(d); mode('join'); await J.addBytes(d.name, b, d.path); } catch { toast('PDF ini dikunci, jadi tidak bisa digabung.'); } };

if (innerWidth <= 720) $('side').hidden = true; show(null); J.drawList(); J.hooks.title();
let queue = Promise.resolve(); window.pinapdf.onFiles(r => { queue = queue.then(() => fromExplorer(r)); });
async function fromExplorer({ mode: m, files }) {
  const name = f => f.split(/[\\/]/).pop(); mode(m); if (m === 'join') files.sort((a, b) => name(a).localeCompare(name(b), 'id', { numeric: true })); // Windows tidak menjamin urutan pilihan
  for (const f of files) { let b; try { b = new Uint8Array(await window.pinapdf.read(f)); } catch { toast(name(f) + ' tidak bisa dibaca.'); continue; } await (m === 'join' ? J.addBytes(name(f), b, f) : openBytes(name(f), b, f)); }
}
window.pinapdf.onCloseRequest(async () => { for (const d of S.docs.filter(dirty)) { mode('read'); show(d); if (!await closeDoc(d)) return; } window.pinapdf.closeNow(); });
