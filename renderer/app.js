import { tr, $, el, toast, modal } from './js/ui.js';
import { S, on, replaceDoc, openFiles, openAny, openBytes, show, closeDoc, save, undo, redo, openFind, zoomBy, setZoom, layout, title, dirty } from './js/reader.js';
import { insertFiles, dropIndex, dropLine } from './js/thumbs.js';
import { copySnap, setTool } from './js/tools.js';
import './js/edit.js'; import './js/comments.js'; import './js/view.js'; import './js/notes.js'; import './js/ocr.js'; import './js/secure.js'; import './js/stamps.js'; import './js/form.js'; import './js/export.js'; import * as C from './js/compress.js';
import { help as openHelp } from './js/help.js';
import { checkUpdate, languageMenu, onInstall, support, setFeedback, whatsNew } from './js/welcome.js'; import { print, batch } from './js/print.js';
import * as J from './js/join.js'; import './js/printer.js'; import './js/docinfo.js';

const VIEWS = { read: 'vRead', join: 'vJoin', comp: 'vComp' }; let view = 'read';
// Kelompok alat di bilah atas
let group = 'home'; const tabs = [...document.querySelectorAll('[data-rb]')];
function marks() { const r = !$('vRead').hidden; for (const b of tabs) b.setAttribute('aria-selected', r && b.dataset.rb === group); $('mJoin').setAttribute('aria-selected', view === 'join'); $('mComp').setAttribute('aria-selected', view === 'comp'); for (const g of document.querySelectorAll('.grp')) g.hidden = g.dataset.g !== group; document.body.dataset.g = group; }
const holds = (g, t) => !!document.querySelector(`.grp[data-g=${g}] [data-tool=${t}],.grp[data-g=${g}] [data-for="[data-tool=${t}]"]`); // alat tetap aktif bila ada juga di tab yang dibuka
for (const b of tabs) b.onclick = () => { const t = $('pages').dataset.tool; if (b.dataset.rb !== group && t !== 'text' && t !== 'hand' && !holds(b.dataset.rb, t)) setTool('text'); group = b.dataset.rb; mode('read'); };
// Jalan pintas di pita: meneruskan klik ke tombol aslinya, dan ikut menyala saat tombol aslinya menyala
for (const b of document.querySelectorAll('[data-for]')) { const to = document.querySelector(b.dataset.for), sync = () => { const p = to.getAttribute('aria-pressed'); p === null ? b.removeAttribute('aria-pressed') : b.setAttribute('aria-pressed', p); }; b.onclick = () => to.click(); sync(); new MutationObserver(sync).observe(to, { attributes: true, attributeFilter: ['aria-pressed'] }); }
$('tabs').addEventListener('click', e => { if (view !== 'read' && e.target.closest('.n')) mode('read'); }); // tab file ada di kepala jendela, jadi bisa dipilih dari tampilan mana pun
$('bFileOpen').onclick = () => $('fRead').click(); $('bCloseDoc').onclick = () => closeDoc(S.cur); $('zW').onclick = () => setZoom('width'); $('zP').onclick = () => setZoom('page'); $('z1').onclick = () => setZoom(1);
function mode(m) { view = m; for (const k in VIEWS) $(VIEWS[k]).hidden = k !== m; marks(); if (m === 'read' && S.cur) layout(); J.hooks.title(); }
J.hooks.title = C.hooks.title = () => { openButtons(); const n = J.items.length, c = C.items.length; document.title = view === 'join' ? (n ? tr`Gabung ${n} file - PinaPDF` : tr`Gabung file - PinaPDF`) : view === 'comp' ? (c ? tr`Kompres ${c} file - PinaPDF` : tr`Kompres PDF - PinaPDF`) : title(); };
const adder = () => view === 'comp' ? C : J; // daftar yang sedang tampil
J.hooks.open = r => { mode('read'); openBytes(r.name, r.bytes, null, { unsaved: true }); };
const join = f => { mode('join'); J.addFiles(f); }, read = f => { mode('read'); openFiles(f, join); };
$('mJoin').onclick = () => mode('join'); $('bOpen').onclick = () => $('fRead').click(); $('fRead').onchange = e => { const f = [...e.target.files]; e.target.value = ''; read(f); };
$('bOffice').onclick = () => $('fOffice').click(); $('fOffice').onchange = e => { const f = [...e.target.files]; e.target.value = ''; read(f); };
$('bSide').onclick = () => { $('side').hidden = !$('side').hidden; };
const help = tab => openHelp(typeof tab === 'string' ? tab : 'keys', { support, checkUpdate }); setFeedback(() => help('say'));
$('bHelp').onclick = help; $('hKeys').onclick = () => help('keys'); $('hSay').onclick = () => help('say'); $('hInfo').onclick = () => help('about'); $('hUpd').onclick = () => checkUpdate(); $('hNew').onclick = () => whatsNew(); $('hSup').onclick = () => support();
addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]')) return; const k = e.key.toLowerCase(), c = e.ctrlKey || e.metaKey, reading = !$('vRead').hidden, typing = e.target.matches('input,textarea,select'), go = f => { e.preventDefault(); f(); };
  if (k === 'f1') return go(help); if (c && k === 'o') return go(() => $({ read: 'fRead', join: 'fJoin', comp: 'fComp' }[view]).click()); if (!reading || !S.cur) return;
  if (k === 'f12') return go(() => save(S.cur, true)); if (k === 'escape' && !typing) return setTool('text'); if (!c) return;
  if (k === 'c' && !typing && !String(getSelection())) return copySnap() && e.preventDefault(); if (typing && 'zy'.includes(k)) return;
  const f = { s: () => save(S.cur, e.shiftKey), p: e.shiftKey ? batch : () => print(), w: () => closeDoc(S.cur), z: e.shiftKey ? redo : undo, y: redo, f: openFind, '=': () => zoomBy(1.2), '+': () => zoomBy(1.2), '-': () => zoomBy(1 / 1.2), 0: () => setZoom('width') }[k]; if (f) go(f);
});

// Seret file dari Explorer: ke thumbnail = sisipkan, ke tempat lain = buka atau tambah ke daftar
let depth = 0; const files = e => [...(e.dataTransfer?.types || [])].includes('Files'), side = e => !$('vRead').hidden && S.cur && e.target.closest?.('#tlist'), off = () => { depth = 0; $('drop').hidden = true; dropLine(); };
addEventListener('dragenter', e => { if (files(e)) { depth++; $('drop').textContent = $('vRead').hidden ? tr`Lepas untuk menambah ke daftar` : tr`Lepas untuk membuka PDF`; $('drop').hidden = !!side(e); } });
addEventListener('dragleave', e => { if (files(e) && --depth <= 0) off(); });
addEventListener('dragover', e => { if (!files(e)) return; e.preventDefault(); const s = side(e); $('drop').hidden = !!s; dropLine(s ? dropIndex(e) : null); });
addEventListener('drop', e => { if (!files(e)) return; e.preventDefault(); const f = [...e.dataTransfer.files], s = side(e), i = s && dropIndex(e); off(); s ? insertFiles(f, i) : view === 'read' ? read(f) : adder().addFiles(f); });

// Kirim isi dokumen yang terbuka ke Gabung file atau Kompres PDF
// PDF yang sedang terbuka langsung masuk, termasuk perubahan yang belum disimpan. Tidak perlu dipilih lagi.
async function addOpen(list, docs) {
  on.flush.forEach(f => f()); const { bytesOf } = await import('./js/reader.js'); for (const d of docs) { if (!d || list.items.some(i => i.doc === d && i.rev === d.pages)) continue; let b; try { b = await bytesOf(d); } catch { toast(tr`${d.name} dikunci, jadi dilewati.`); continue; } const k = list.items.findIndex(i => i.doc === d || (d.path && i.path === d.path)); if (k >= 0) list.items.splice(k, 1); await list.addBytes(d.name, b, d.path); Object.assign(list.items.at(-1), { doc: d, rev: d.pages }); } openButtons();
}
const notIn = list => S.docs.filter(d => !list.items.some(i => i.doc === d && i.rev === d.pages)); function openButtons() { $('jOpen').hidden = !notIn(J).length; $('cOpen').hidden = !notIn(C).length; }
const compress = async () => { mode('comp'); if (S.cur && !C.busy()) await addOpen(C, [S.cur]); }; $('bOpt').onclick = $('mComp').onclick = compress; $('jOpen').onclick = () => addOpen(J, notIn(J)); $('cOpen').onclick = () => addOpen(C, notIn(C));
C.hooks.replaced = replaceDoc; C.hooks.docOf = it => S.docs.find(d => d === it.doc || (it.path && d.path === it.path));
$('bToJoin').onclick = async () => { const d = S.cur, { bytesOf } = await import('./js/reader.js'); try { const b = await bytesOf(d); mode('join'); await J.addBytes(d.name, b, d.path); } catch { toast(tr`PDF ini dikunci, jadi tidak bisa digabung.`); } };

if (innerWidth <= 720) $('side').hidden = true; marks(); show(null); J.drawList(); J.hooks.title();
let queue = Promise.resolve(); window.pinapdf.onFiles(r => { queue = queue.then(() => fromExplorer(r)); });
async function fromExplorer({ mode: m, files }) {
  const name = f => f.split(/[\\/]/).pop(), fresh = m === 'print'; if (fresh) m = 'read'; mode(m); if (m !== 'read') files.sort((a, b) => name(a).localeCompare(name(b), 'id', { numeric: true })); // Windows tidak menjamin urutan pilihan
  for (const f of files) { let b; try { b = new Uint8Array(await window.pinapdf.read(f)); } catch { toast(tr`${name(f)} tidak bisa dibaca.`); continue; } if (fresh) { await openBytes(name(f), b, null, { unsaved: true }); window.pinapdf.printed(f); continue; } await (m === 'read' ? openAny(name(f), b, f) : adder().addBytes(name(f), b, f)); }
}
const closeAll = async () => { for (const d of S.docs.filter(dirty)) { mode('read'); show(d); if (!await closeDoc(d)) return false; } return true; };
window.pinapdf.onCloseRequest(async () => { if (await closeAll()) window.pinapdf.closeNow(); }); onInstall(closeAll); languageMenu(() => !S.docs.length && !J.items.length && !C.items.length);
