// Ekspor PDF menjadi gambar JPG atau PNG, Word, Excel, dan PowerPoint.
import { tr, $, el, toast, modal, menu, field, select, check, ranges, progress, stem } from './ui.js';
import { S, on, editable, isLocked, bytesOf, openAny } from './reader.js';
import { renderPage, toBlob, blobBytes, openSource, pagesOf, loadPdf } from './core.js';
import { imagesOf, preview } from './images.js';
export async function pagePicker() { const r = el('input'); r.placeholder = tr`Semua`; r.title = tr`Contoh: 1-3, 5`; if (S.cur.sel.size) r.value = S.cur.pages.flatMap((P, i) => S.cur.sel.has(P.id) ? [i + 1] : []).join(', '); return r; }
const rangeOk = (r, d, bad) => { const l = ranges(r.value, d.pages.length); bad.hidden = !!l; bad.textContent = l ? '' : tr`Isi antara 1 dan ${d.pages.length}, contoh 1-3, 5`; return l; };
async function ask(title, rows, d) { // mengembalikan nomor halaman terpilih, atau null bila batal
  const r = await pagePicker(), bad = el('p', 'small bad'); let out = null; bad.hidden = true; const ok = () => { out = rangeOk(r, d, bad); if (out) bad.closest('dialog').close(); }; await modal(title, [...rows, field(tr`Halaman`, r), bad], [[tr`Batal`, null], [tr`Simpan`, ok, 'main']]); return out;
}
const done = (r, pr) => { pr?.done(); if (r) toast(tr`${r.name} tersimpan.`, tr`Buka folder`, () => window.pinapdf.reveal()); };
async function images() {
  const d = S.cur, kind = select([['jpg', 'JPG'], ['png', 'PNG']], 'jpg'), dpi = select([[96, tr`96 DPI, untuk layar`], [150, tr`150 DPI, disarankan`], [300, tr`300 DPI, untuk dicetak`]], 150), list = await ask(tr`PDF ke gambar`, [field(tr`Jenis gambar`, kind), field(tr`Ketajaman`, dpi)], d); if (!list) return;
  const pr = progress(tr`Membuat gambar…`), files = [], pad = String(d.pages.length).length; try {
    for (const [k, i] of list.entries()) { if (pr.cancelled) return; pr.set(k / list.length, tr`Membuat gambar ${k + 1} dari ${list.length}`); const c = await renderPage(d.pages[i], dpi.value / 72), b = await blobBytes(await toBlob(c, kind.value === 'jpg' ? 'image/jpeg' : 'image/png', .92)); c.width = 0; files.push({ name: `${stem(d.name)} - ${String(i + 1).padStart(pad, '0')}.${kind.value}`, bytes: b }); }
  } catch (x) { console.warn(x); return toast(tr`Gambar gagal dibuat.`); } finally { pr.done(); }
  if (files.length === 1) return done(await window.pinapdf.saveAs(files[0].name, files[0].bytes, d.path)); const n = await window.pinapdf.saveMany(files, d.path); if (n) toast(tr`${n} gambar tersimpan.`, tr`Buka folder`, () => window.pinapdf.reveal());
}
async function office(kind) {
  const d = S.cur; if (!editable()) return; const one = check(tr`Gabungkan semua halaman dalam satu sheet`, false), word = kind === 'docx', ppt = kind === 'pptx', list = await ask(word ? tr`PDF ke Word` : ppt ? tr`PDF ke PowerPoint` : tr`PDF ke Excel`, [ppt ? tr`Tiap halaman menjadi satu slide. Teks, tabel, dan gambar bisa diedit; garis dan bentuk menjadi latar slide.` : word ? tr`Teks, tabel, dan gambar disusun ulang supaya bisa diedit. Tata letak yang rumit bisa sedikit berubah.` : tr`Tiap tabel dipindahkan ke baris dan kolom. Periksa hasilnya sebelum dipakai menghitung.`, ...(word || ppt ? [] : [one])], d); if (!list) return;
  const pr = progress(tr`Membaca isi PDF…`); try {
    const src = await openSource(await bytesOf(d), null, { marks: false }), all = pagesOf(src), L = await import('./layout.js'), slides = ppt && await import('./to-slides.js'), pages = []; for (const [k, i] of list.entries()) { if (pr.cancelled) return; pr.set(k / list.length, tr`Membaca halaman ${k + 1} dari ${list.length}`); pages.push(ppt ? await slides.prepare(all[i]) : await L.read(all[i], word)); } const empty = pages.filter(p => !p.hasText).length;
    const bytes = ppt ? await slides.write(pages) : word ? await (await import('./to-word.js')).write(pages) : await (await import('./to-excel.js')).write(pages, one.input.checked); src.pdf.destroy(); pr.done(); if (empty === pages.length && !word && !ppt) return toast(tr`Halaman ini tidak punya teks. Kalau hasil scan, jalankan OCR dulu.`, 'OCR', () => $('bOcr').click());
    const r = await window.pinapdf.saveAs(stem(d.name) + '.' + kind, bytes, d.path); if (r) toast(empty ? tr`${r.name} tersimpan. ${empty} halaman tanpa teks; jalankan OCR dulu kalau hasil scan.` : tr`${r.name} tersimpan.`, tr`Buka folder`, () => window.pinapdf.reveal());
  } catch (x) { console.warn(x); toast(tr`PDF ini gagal diubah.`, tr`Lihat sebabnya`, () => modal(tr`PDF ini gagal diubah.`, [`${d.name}: ${x?.message || x}`, tr`Salin tulisan ini ke Bantuan, Kirim saran, supaya bisa diperbaiki.`], [[tr`Tutup`, 1, 'main']])); } finally { pr.done(); }
}
async function plain() { // semua teks ke TXT
  const d = S.cur, pr = progress(tr`Membaca isi PDF…`); try {
    const src = await openSource(await bytesOf(d), null, { marks: false }), out = []; for (const [i, p] of src.proxies.entries()) { if (pr.cancelled) return; pr.set(i / src.proxies.length); out.push((await p.getTextContent()).items.map(t => (t.str || '') + (t.hasEOL ? '\n' : '')).join('').trim()); } src.pdf.destroy(); pr.done();
    if (!out.some(Boolean)) return toast(tr`Halaman ini tidak punya teks. Kalau hasil scan, jalankan OCR dulu.`, 'OCR', () => $('bOcr').click()); return done(await window.pinapdf.saveAs(stem(d.name) + '.txt', new TextEncoder().encode('\uFEFF' + out.join('\n\n').replace(/\n/g, '\r\n')), d.path));
  } catch (x) { console.warn(x); toast(tr`PDF ini gagal dibaca.`); } finally { pr.done(); }
}
async function pictures() { // gambar yang tertanam di PDF, masing-masing satu file
  const d = S.cur, pr = progress(tr`Mengambil gambar…`), files = [], seen = new Set(); try {
    const src = await openSource(await bytesOf(d), null, { marks: false }); for (const [i, P] of pagesOf(src).entries()) { if (pr.cancelled) return; pr.set(i / src.proxies.length); for (const a of await imagesOf(P, true).catch(() => [])) { const k = String(a.from.ref); if (seen.has(k)) continue; seen.add(k); try { const u = await preview(a, loadPdf); files.push({ name: `${stem(d.name)} - ${tr`gambar`} ${files.length + 1}.png`, bytes: Uint8Array.from(atob(u.split(',')[1]), c => c.charCodeAt(0)) }); } catch { /* gambar tidak terbaca */ } } } src.pdf.destroy();
  } catch (x) { console.warn(x); return toast(tr`PDF ini gagal dibaca.`); } finally { pr.done(); } if (!files.length) return toast(tr`Tidak ada gambar terpisah di PDF ini.`);
  if (files.length === 1) return done(await window.pinapdf.saveAs(files[0].name, files[0].bytes, d.path)); const n = await window.pinapdf.saveMany(files, d.path); if (n) toast(tr`${n} gambar tersimpan.`, tr`Buka folder`, () => window.pinapdf.reveal());
}
// Tanpa PDF yang terbuka: pilih bentuknya dulu, lalu filenya
function start(job) {
  const d = S.cur; if (d && !isLocked(d)) return job(); if (d) return toast(tr`PDF ini dikunci. Buka kuncinya dulu, lalu ulangi.`, tr`Buka kunci`, () => $('bLock').click());
  $('fExport').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; if (await openAny(f.name, new Uint8Array(await f.arrayBuffer()), await window.pinapdf.grant(f))) start(job); }; $('fExport').click();
}
for (const [id, job] of [['bToW', () => office('docx')], ['bToX', () => office('xlsx')], ['bToP', () => office('pptx')], ['bToJ', images], ['bToT', plain], ['bToI', pictures]]) $(id).onclick = () => { on.flush.forEach(f => f()); start(job); }; // tab Konversi
$('bExport').onclick = () => {
  on.flush.forEach(f => f()); const from = $('bExport').offsetWidth ? $('bExport') : document.activeElement, r = from.getBoundingClientRect(), go = job => () => start(job);
  menu(r.left, r.bottom + 4, [['Word (.docx)', go(() => office('docx'))], ['Excel (.xlsx)', go(() => office('xlsx'))], ['PowerPoint (.pptx)', go(() => office('pptx'))], null, [tr`Gambar (JPG atau PNG)`, go(images)]]);
};
