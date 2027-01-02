// Gabung file: PDF, gambar, dan TXT menjadi satu PDF.
import { tr, $, el, icon, iconBtn, toast, sizeText, ranges, safeName } from './ui.js';
import { PDFDocument, StandardFonts, loadPdf, toBlob } from './core.js';
export let items = []; let result = null, busy = false; export const hooks = { open: null, title: () => {} };

async function decodeImage(bytes, type) {
  const url = URL.createObjectURL(new Blob([bytes], { type })), im = new Image();
  try { im.src = url; await im.decode(); } finally { URL.revokeObjectURL(url); } return im;
}
function imageCanvas(im, max, white) {
  const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = el('canvas'); c.width = Math.max(1, im.naturalWidth * k); c.height = Math.max(1, im.naturalHeight * k);
  const g = c.getContext('2d'); if (white) { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); } g.drawImage(im, 0, 0, c.width, c.height); return c;
}
async function firstPage(pdf) { const p = await pdf.getPage(1), v = p.getViewport({ scale: 104 / p.getViewport({ scale: 1 }).width }), c = el('canvas'); c.width = v.width; c.height = v.height; await p.render({ canvasContext: c.getContext('2d'), viewport: v }).promise; return c; }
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
export async function addBytes(name, bytes, path) {
  const ext = (name.match(/\.([^.]+)$/)?.[1] || '').toLowerCase(), it = { name, path, size: bytes.length, bytes, range: '', pages: 1, kind: 'pdf', note: '' };
  try {
    if (ext === 'pdf') {
      try { await PDFDocument.load(bytes, { updateMetadata: false }); } catch (x) { if (/encrypt/i.test(x.message)) it.err = tr`PDF dikunci, jadi tidak bisa digabung. Hapus proteksinya dulu.`; else throw x; }
      if (!it.err) { const p = await loadPdf(bytes); it.pages = p.numPages; it.pic = await firstPage(p); p.destroy(); }
    } else if (/^(jpe?g|png|webp|gif|bmp)$/.test(ext)) {
      it.kind = ext === 'png' ? 'png' : 'img'; it.mime = 'image/' + (ext === 'jpg' ? 'jpeg' : ext); it.pic = imageCanvas(await decodeImage(bytes, it.mime), 128);
    } else if (ext === 'txt') {
      const t = await textToPdf(new TextDecoder().decode(bytes)); it.bytes = t.bytes; if (t.lost) it.note = tr`${t.lost} karakter non-Latin diganti "?"`;
      const p = await loadPdf(t.bytes); it.pages = p.numPages; it.pic = await firstPage(p); p.destroy();
    } else if (/^(docx?|rtf|odt|xlsx?|ods|pptx?|odp)$/.test(ext)) {
      const { officeToPdf, simpleNote } = await import('./office.js'), b = await officeToPdf(name, bytes); if (!b) it.err = tr`File ini tidak bisa diubah ke PDF.`; else { it.bytes = b; it.note = simpleNote() && tr`Tata letak disusun tanpa Microsoft Office`; const p = await loadPdf(b); it.pages = p.numPages; it.pic = await firstPage(p); p.destroy(); }
    } else it.err = tr`Jenis file ini tidak didukung.`;
  } catch { it.err = tr`File rusak atau tidak bisa dibaca.`; }
  if (it.err) it.pages = 0; items.push(it); drawList();
}
export async function addFiles(files) { for (const f of files) await addBytes(f.name, new Uint8Array(await f.arrayBuffer()), await window.pinapdf.grant(f)); }
const count = it => it.err ? 0 : ranges(it.range, it.pages)?.length ?? NaN;
function summary() {
  result = null; $('done').hidden = true; const ok = items.filter(i => !i.err), n = items.reduce((a, i) => a + count(i), 0), bad = items.length - ok.length;
  $('sum').replaceChildren(isNaN(n) ? tr`Cek nomor halaman` : ok.length ? tr`${ok.length} file, ${n} halaman` : tr`Belum ada file`, el('span', '', bad ? tr`${bad} file bermasalah akan dilewati.` : tr`File digabung sesuai urutan daftar.`));
  $('go').disabled = busy || !ok.length || isNaN(n); $('jClear').disabled = $('jSort').disabled = !items.length;
}
let dragged = null;
function move(from, to) { if (to < 0 || to >= items.length) return; items.splice(to, 0, items.splice(from, 1)[0]); drawList(); }
export function drawList() {
  const rows = items.map((it, i) => {
    const r = el('li', 'row'), g = el('span', 'g'), pic = el('div', 'pic'), t = el('div', 't'), b = el('div', 'b'); g.append(icon('grip')); g.title = tr`Seret untuk mengubah urutan`; if (it.pic) pic.append(it.pic);
    const info = el('small', it.err ? 'bad' : ''), base = tr`${it.pages} halaman, ${sizeText(it.size)}${it.note ? '. ' + it.note : ''}`; info.textContent = it.err || base; t.append(el('b', '', it.name), info); r.append(g, pic, t);
    if (it.pages > 1) {
      const l = el('label', '', tr`Halaman `), inp = el('input'); inp.id = 'r' + i; inp.placeholder = tr`Semua`; inp.value = it.range; inp.title = tr`Contoh: 1-3, 5`;
      inp.oninput = () => { it.range = inp.value; const bad = isNaN(count(it)); info.className = bad ? 'bad' : ''; info.textContent = bad ? tr`Isi antara 1 dan ${it.pages}, contoh 1-3, 5` : base; summary(); }; l.append(inp); r.append(l); if (isNaN(count(it))) inp.oninput();
    }
    const u = iconBtn('up', tr`Naikkan`, () => move(i, i - 1)), d = iconBtn('down', tr`Turunkan`, () => move(i, i + 1)); u.disabled = !i; d.disabled = i === items.length - 1;
    b.append(u, d, iconBtn('x', tr`Hapus dari daftar`, () => { items.splice(i, 1); drawList(); toast(tr`${it.name} dihapus dari daftar.`, tr`Urungkan`, () => { items.splice(i, 0, it); drawList(); }); })); r.append(b);
    g.onpointerdown = () => r.draggable = true; r.ondragstart = e => { dragged = i; r.classList.add('drag'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', it.name); };
    r.ondragend = () => { dragged = null; drawList(); }; r.ondragover = e => { if (dragged != null) { e.preventDefault(); r.classList.add('over'); } }; r.ondragleave = () => r.classList.remove('over');
    r.ondrop = e => { if (dragged != null) { e.preventDefault(); const f = dragged; dragged = null; move(f, i); } };
    return r;
  });
  const h = el('li', 'hint', tr`Seret PDF, gambar (JPG, PNG, WebP, GIF, BMP), atau TXT ke sini.`);
  $('list').replaceChildren(...rows, h); summary(); hooks.title();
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
    out.setProducer('PinaPDF'); const bytes = await out.save(); let name = safeName($('oName').value) || tr`Gabungan`; if (!/\.pdf$/i.test(name)) name += '.pdf';
    const pages = out.getPageCount(), want = ok.reduce((a, i) => a + count(i), 0);
    if (pages !== want || (await PDFDocument.load(bytes)).getPageCount() !== want) throw new Error(tr`Jumlah halaman hasil tidak cocok`);
    busy = false; summary(); result = { name, bytes, source: ok.find(i => i.path)?.path }; $('doneT').textContent = tr`Selesai. ${name}, ${pages} halaman, ${sizeText(bytes.length)}.`; $('done').hidden = false;
  } catch (x) { console.error(x); busy = false; summary(); toast(tr`Penggabungan gagal. Coba keluarkan file satu per satu untuk mencari penyebabnya.`); }
  pg.hidden = true; $('vJoin').inert = false; if (result) { $('dSave').focus(); $('done').scrollIntoView({ block: 'nearest' }); }
}
$('jAdd').onclick = () => $('fJoin').click(); $('fJoin').onchange = e => { const f = [...e.target.files]; e.target.value = ''; addFiles(f); };
$('jSort').onclick = () => { items.sort((a, b) => a.name.localeCompare(b.name, 'id', { numeric: true })); drawList(); };
$('jClear').onclick = () => { const old = items; items = []; drawList(); toast(tr`Daftar dikosongkan.`, tr`Urungkan`, () => { items = old.concat(items); drawList(); }); };
$('oName').value = tr`Gabungan` + '.pdf'; $('go').onclick = combine; $('oName').oninput = $('oSize').onchange = summary;
$('dSave').onclick = async () => {
  try { const r = await window.pinapdf.saveAs(result.name, result.bytes, result.source); if (r) toast(tr`${r.name} tersimpan.`, tr`Buka folder`, () => window.pinapdf.reveal()); }
  catch { toast(tr`Gagal menyimpan. Cek apakah file itu sedang dibuka di aplikasi lain.`); }
}; $('dOpen').onclick = () => hooks.open(result);

