// Kompres PDF: satu atau banyak file, dengan tingkat kompresi atau target ukuran.
import { tr, $, el, iconBtn, toast, modal, sizeText, stem, pref } from './ui.js';
import { loadPdf } from './core.js';
import { optimize, fitSize } from './optimize.js';
const LEVELS = [['high', tr`Kualitas tinggi`, tr`Gambar 220 DPI, tetap bagus saat dicetak`, 220, .85], ['mid', tr`Seimbang`, tr`Gambar 150 DPI, untuk email dan WhatsApp`, 150, .74], ['low', tr`Paling kecil`, tr`Gambar 96 DPI, untuk dibaca di layar`, 96, .55], ['fit', tr`Target ukuran`, tr`Tiap file diusahakan tidak lebih dari ukuran ini`]];
export const items = [], hooks = { title: () => {}, replaced: null, docOf: () => null }; let level = pref.get('level', 'mid'), run = null; const good = () => items.filter(i => !i.err), ready = () => items.filter(i => i.out);
const limit = () => { const n = parseFloat(String($('cMax').value).replace(',', '.')); return n >= .05 && n <= 1000 ? n * 1e6 : 0; }; // 1 MB = 1.000.000 byte, supaya lolos di situs mana pun

for (const [id, name, sub] of LEVELS) { const l = el('label', 'level'), i = el('input'), t = el('span'); i.type = 'radio'; i.name = 'lvl'; i.value = id; i.checked = id === level; i.onchange = () => { level = id; pref.set('level', id); reset(); }; t.append(el('b', '', name), sub); l.append(i, t); $('cLevels').append(l); }
$('cMax').value = pref.get('max', 2); $('cMax').oninput = () => { if (limit()) pref.set('max', $('cMax').value); reset(); };
function reset() { for (const i of items) { i.out = null; i.note = ''; i.bad = false; } draw(); }

async function thumb(bytes) { const pdf = await loadPdf(bytes), p = await pdf.getPage(1), v = p.getViewport({ scale: 104 / p.getViewport({ scale: 1 }).width }), c = el('canvas'); c.width = v.width; c.height = v.height; await p.render({ canvasContext: c.getContext('2d'), viewport: v }).promise; const pages = pdf.numPages; pdf.destroy(); return { pic: c, pages }; }
export async function addBytes(name, bytes, path) {
  const it = { name, bytes, path, size: bytes.length }; if (!/\.pdf$/i.test(name)) it.err = tr`Hanya PDF yang bisa dikompres. Ubah dulu lewat Gabung file.`;
  else try { await window.PDFLib.PDFDocument.load(bytes, { updateMetadata: false }); Object.assign(it, await thumb(bytes)); } catch (x) { it.err = /encrypt/i.test(x.message) ? tr`PDF dikunci, jadi tidak bisa dikompres. Hapus proteksinya dulu.` : tr`File rusak atau tidak bisa dibaca.`; }
  items.push(it); draw();
}
export async function addFiles(files) { for (const f of files) await addBytes(f.name, new Uint8Array(await f.arrayBuffer()), await window.pinapdf.grant(f)); }

export const busy = () => !!run;
function draw() {
  $('cList').replaceChildren(...items.map((it, k) => {
    const r = el('li', 'row'), pic = el('div', 'pic'), t = el('div', 't'), s = el('small', it.err || it.bad ? 'bad' : it.out ? 'good' : ''); if (it.pic) pic.append(it.pic); s.textContent = it.err || it.note || tr`${it.pages} halaman, ${sizeText(it.size)}${''}`; t.append(el('b', '', it.name), s); r.append(pic, t);
    if (it.out) { const z = el('div', 'size'); z.append(el('s', '', sizeText(it.size)), el('b', '', sizeText(it.out.length))); r.append(z); }
    if (it.part != null) { const p = el('progress'); p.max = 1; p.value = it.part; r.append(p); it.bar = p; }
    const x = iconBtn('x', tr`Hapus dari daftar`, () => { items.splice(k, 1); draw(); }); x.disabled = !!run; r.append(x); return r;
  }), el('li', 'hint', tr`Seret satu atau beberapa PDF ke sini.`)); side(); hooks.title();
}
function side() {
  const g = good(), d = ready(), a = d.reduce((n, i) => n + i.size, 0), b = d.reduce((n, i) => n + i.out.length, 0), total = g.reduce((n, i) => n + i.size, 0); $('cMaxBox').hidden = level !== 'fit'; $('cAdd').disabled = $('cClear').disabled = !!run; if (!items.length) $('cClear').disabled = true; for (const i of $('cLevels').querySelectorAll('input')) i.disabled = !!run; $('cMax').disabled = !!run;
  $('cSum').replaceChildren(d.length ? tr`${sizeText(a)} menjadi ${sizeText(b)}` : g.length ? tr`${g.length} file, ${sizeText(total)}` : tr`Belum ada file`, el('span', '', d.length ? tr`Lebih kecil ${Math.round((1 - b / a) * 100)}%` : tr`Teks tetap tajam dan bisa dicari. Hanya gambar yang dikompres. File asli tidak diubah.`));
  $('cGo').hidden = !run && d.length > 0; $('cGo').textContent = run ? tr`Hentikan` : tr`Kompres`; $('cGo').classList.toggle('main', !run); $('cGo').classList.toggle('line', !!run); $('cGo').disabled = !run && (!g.length || (level === 'fit' && !limit())); $('cSave').hidden = $('cAgain').hidden = !!run || !d.length; $('cOver').hidden = !!run || d.length !== 1 || !d[0].path; $('cSave').lastChild.textContent = d.length > 1 ? tr`Simpan ${d.length} file ke folder` : tr`Simpan PDF`;
}
async function start() {
  const job = run = { stop: false }, [, , , dpi, q] = LEVELS.find(l => l[0] === level), max = limit(); for (const it of good()) { it.out = null; it.note = ''; it.bad = false; }
  for (const it of good()) {
    if (job.stop) break; it.part = 0; draw(); await new Promise(r => setTimeout(r)); const o = { cancelled: () => job.stop, onStep: v => { it.part = v; if (it.bar) it.bar.value = v; } };
    try {
      const r = level === 'fit' ? await fitSize(it.bytes, max, o) : { bytes: await optimize(it.bytes, dpi, q, o), fit: true }; if (r?.bytes) {
        const less = r.bytes.length < it.size * .99; if (less) it.out = r.bytes; const pct = Math.round((1 - r.bytes.length / it.size) * 100);
        it.note = level === 'fit' && !r.fit ? (less ? tr`Target tidak tercapai. Ini ukuran terkecil yang bisa dicapai.` : tr`PDF ini tidak bisa dibuat lebih kecil lagi.`) : less ? tr`Lebih kecil ${pct}%` : level === 'fit' ? tr`Ukurannya sudah di bawah target.` : tr`PDF ini sudah ringkas. Tingkat ini tidak membuatnya lebih kecil.`; it.bad = level === 'fit' && !r.fit;
      }
    } catch (x) { console.warn(x); it.note = tr`Gagal memperkecil PDF ini.`; it.bad = true; } it.part = null; it.bar = null;
  }
  run = null; draw(); if (!job.stop && !ready().length) toast(tr`Tidak ada file yang bisa diperkecil dengan pilihan ini.`);
}
async function save() {
  const d = ready(), saved = d.reduce((n, i) => n + i.size - i.out.length, 0), used = new Set(), name = i => { const b = tr`${stem(i.name)} (kecil).pdf`; let n = b; for (let k = 2; used.has(n.toLowerCase()); k++) n = `${stem(b)} ${k}.pdf`; used.add(n.toLowerCase()); return n; };
  try {
    if (d.length === 1) { const r = await window.pinapdf.saveAs(name(d[0]), d[0].out, d[0].path); if (r) toast(tr`${r.name} tersimpan, ${sizeText(saved)} lebih kecil.`, tr`Buka folder`, () => window.pinapdf.reveal()); }
    else { const n = await window.pinapdf.saveMany(d.map(i => ({ name: name(i), bytes: i.out })), d[0].path); if (n) toast(tr`${n} file tersimpan, total ${sizeText(saved)} lebih kecil.`, tr`Buka folder`, () => window.pinapdf.reveal()); }
  } catch { toast(tr`Gagal menyimpan. Cek apakah file itu sedang dibuka di aplikasi lain.`); }
}
async function replace() {
  const it = ready()[0], d = hooks.docOf(it); if (d && d.pages !== d.saved && d.pages !== it.rev) return toast(tr`PDF ini berubah setelah dikompres. Kompres ulang dulu.`);
  if (!await modal(tr`Ganti file asli?`, tr`${it.name} akan diganti dengan versi ${sizeText(it.out.length)}. Kualitas gambar yang lama tidak bisa dikembalikan.`, [[tr`Batal`, null], [tr`Ganti file asli`, 1, 'main']])) return;
  try { await window.pinapdf.saveTo(it.path, it.out); } catch { return toast(tr`Gagal menyimpan. Cek apakah file itu sedang dibuka di aplikasi lain.`); }
  const out = it.out, was = it.size; if (d) await hooks.replaced(d, out); items.splice(items.indexOf(it), 1); await addBytes(it.name, out, it.path); if (d) Object.assign(items.at(-1), { doc: d, rev: d.pages }); hooks.title(); toast(tr`${it.name} diganti, ${sizeText(was - out.length)} lebih kecil.`, tr`Buka folder`, () => window.pinapdf.reveal());
}
$('cOver').onclick = replace; $('cAdd').onclick = () => $('fComp').click(); $('fComp').onchange = e => { const f = [...e.target.files]; e.target.value = ''; addFiles(f); }; $('cClear').onclick = () => { const old = items.splice(0); draw(); toast(tr`Daftar dikosongkan.`, tr`Urungkan`, () => { items.unshift(...old); draw(); }); };
$('cGo').onclick = () => { if (run) run.stop = true; else start(); }; $('cSave').onclick = save; $('cAgain').onclick = reset; draw();
