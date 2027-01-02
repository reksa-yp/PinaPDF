// Catatan: kumpulkan teks dan gambar dari PDF per topik, lalu ekspor ke Word atau TXT.
import { tr, $, el, btn, iconBtn, icon, toast, modal, field, check, select, uid, safeName } from './ui.js';
import { S, on, repaint, reopen, viewOf } from './reader.js';
import { snap } from './tools.js';
import { blobBytes } from './core.js';
const COL = ['#ffd400', '#5be36a', '#5cc8ff', '#ff8ac4', '#ffa64d', '#c49bff'], CN = [tr`Kuning`, tr`Hijau`, tr`Biru`, tr`Merah muda`, tr`Oranye`, tr`Ungu`]; let data = { cur: null, topics: [] }, color = COL[0], hot = null;
const topic = () => data.topics.find(t => t.id === data.cur); let saving = Promise.resolve(); const keep = () => { saving = saving.then(() => window.pinapdf.store('notes', JSON.stringify(data))).catch(() => toast(tr`Catatan gagal disimpan ke komputer ini.`)); };
window.pinapdf.load('notes').then(s => { if (s) try { data = JSON.parse(s); } catch { /* file rusak */ } draw(); repaint(); });

async function ask(titleText, value = '', label = tr`Judul catatan`) { const i = el('input'); i.value = value; return await modal(titleText, field(label, i), [[tr`Batal`, null], [tr`Simpan`, 1, 'main']]) ? i.value.trim() : null; }
async function add() { const t = await ask(tr`Catatan baru`); if (!t) return null; const x = { id: uid(), title: t, items: [] }; data.topics.push(x); data.cur = x.id; keep(); draw(); return x; }
async function take(item) {
  const d = S.cur; $('notes').hidden = false; $('bNotes').setAttribute('aria-pressed', true); const t = topic() || await add(); if (!t) return; t.items.push({ id: uid(), color, file: d.name, path: d.path, ref: '', ...item }); keep(); draw(); repaint(); $('nlist').lastElementChild?.scrollIntoView({ block: 'nearest' }); if (!d.path) toast(tr`Dicatat. Simpan PDF ini supaya catatannya bisa membuka halaman asalnya.`);
}
snap.note = take;
snap.text = () => {
  const s = getSelection(), pg = s.anchorNode?.parentElement?.closest('.page'); if (!String(s).trim() || !pg) return toast(tr`Blok dulu teks di halaman, lalu klik Ambil catatan.`);
  const v = viewOf(pg), r = pg.getBoundingClientRect(), rects = []; for (const q of s.getRangeAt(0).getClientRects()) { const x = q.left - r.left, y = q.top - r.top; if (q.width > 1 && q.height > 1 && x >= -2 && y >= -2 && x + q.width <= r.width + 2 && y + q.height <= r.height + 2 && q.height < r.height / 3) rects.push([...v.convertToPdfPoint(x, y), ...v.convertToPdfPoint(x + q.width, y + q.height)]); }
  take({ type: 'text', text: String(s).replace(/\s*\n\s*/g, ' ').trim(), rects: rects.slice(0, 400), page: +pg.dataset.i + 1 }); s.removeAllRanges();
};
on.paint.push((d, P, i, m, v) => { // sorotan warna di halaman asal; PDF-nya sendiri tidak diubah
  if (!d.path || $('notes').hidden) return; for (const t of data.topics) for (const n of t.items) if (n.path === d.path && n.page === i + 1) for (const q of n.rects || []) {
    const [a, b] = v.convertToViewportPoint(q[0], q[1]), [c, e] = v.convertToViewportPoint(q[2], q[3]), x = el('i', 'nh' + (n.id === hot ? ' hot' : '') + (n.type === 'img' ? ' box' : '')); x.style.cssText = `left:${Math.min(a, c)}px;top:${Math.min(b, e)}px;width:${Math.abs(a - c)}px;height:${Math.abs(b - e)}px;--c:${n.color}`; m.append(x);
  }
});
function draw() {
  const t = topic(); $('ntopic').replaceChildren(...(data.topics.length ? data.topics.map(x => new Option(x.title, x.id, false, x.id === data.cur)) : [new Option(tr`Belum ada catatan`, '')])); for (const b of ['nEdit', 'nDel', 'nExp']) $(b).disabled = !t;
  $('ncol').replaceChildren(...COL.map((c, i) => { const b = btn(null, () => { color = c; draw(); }, 'sw'); b.style.setProperty('--c', c); b.title = CN[i]; b.setAttribute('aria-label', CN[i]); b.setAttribute('aria-pressed', c === color); return b; }));
  if (!t?.items.length) return $('nlist').replaceChildren(el('li', 'hint', tr`Blok teks di PDF lalu klik Ambil catatan, atau pakai Snapshot untuk gambar.`));
  $('nlist').replaceChildren(...t.items.map(n => {
    const li = el('li'), b = btn(null, () => reopen2(n), 'nb'); li.style.setProperty('--c', n.color); if (n.type === 'img') { const im = el('img'); im.src = n.img; im.alt = tr`Potongan halaman ${n.page}`; b.append(im); } else b.append(el('span', '', n.text)); b.append(el('small', '', tr`${n.file}, hal. ${n.page}`)); if (n.ref) b.append(el('small', '', tr`Sumber: ${n.ref}`));
    li.onmouseenter = () => { hot = n.id; repaint(); }; li.onmouseleave = () => { hot = null; repaint(); };
    const a = el('div', 'na'); a.append(btn(n.ref ? tr`Ubah sumber` : tr`Tambah sumber`, async () => { const r = await ask(tr`Sumber kutipan`, n.ref, tr`Referensi`); if (r != null) { n.ref = r; keep(); draw(); } }), iconBtn('trash', tr`Hapus catatan ini`, () => { const k = t.items.indexOf(n); t.items.splice(k, 1); keep(); draw(); repaint(); toast(tr`Catatan dihapus.`, tr`Urungkan`, () => { t.items.splice(k, 0, n); keep(); draw(); repaint(); }); })); li.append(b, a); return li;
  }));
}
function reopen2(n) { if (n.path) return reopen(n.path, n.page); toast(tr`Catatan ini diambil dari PDF yang belum disimpan, jadi halaman asalnya tidak bisa dibuka.`); }
$('bNotes').onclick = () => { const h = $('notes').hidden = !$('notes').hidden; $('bNotes').setAttribute('aria-pressed', !h); repaint(); };
$('nX').onclick = () => $('bNotes').click(); $('nTake').onmousedown = e => e.preventDefault(); $('nTake').onclick = () => S.cur ? snap.text() : toast(tr`Buka PDF dulu.`); $('nAdd').onclick = add; $('ntopic').onchange = e => { data.cur = e.target.value; keep(); draw(); };
$('nEdit').onclick = async () => { const t = topic(), r = await ask(tr`Ganti judul`, t.title); if (r) { t.title = r; keep(); draw(); } };
$('nDel').onclick = async () => { const t = topic(); if (!await modal(tr`Hapus topik ini?`, tr`"${t.title}" dan ${t.items.length} catatan di dalamnya akan dihapus.`, [[tr`Batal`, null], [tr`Hapus`, 1, 'main']])) return; data.topics = data.topics.filter(x => x !== t); data.cur = data.topics.at(-1)?.id || null; keep(); draw(); repaint(); };
$('nExp').onclick = async () => {
  const cs = data.topics.map(t => { const c = check(`${t.title} (${t.items.length})`, t.id === data.cur); c.t = t; return c; }), f = select([['docx', 'Word (.docx)'], ['txt', tr`Teks (.txt)`]], 'docx'), many = el('div', 'many'); many.append(...cs);
  if (!await modal(tr`Ekspor catatan`, [many, field(tr`Format`, f)], [[tr`Batal`, null], [tr`Simpan`, 1, 'main']])) return; const ts = cs.filter(c => c.input.checked).map(c => c.t).filter(t => t.items.length); if (!ts.length) return toast(tr`Topik yang dipilih masih kosong.`);
  const name = (safeName(ts.length === 1 ? ts[0].title : tr`Catatan PinaPDF`) || tr`Catatan`) + '.' + f.value, png = u => Uint8Array.from(atob(u.split(',')[1]), c => c.charCodeAt(0));
  try {
    let bytes, extras = [];
    if (f.value === 'docx') {
      const D = await import('../lib/docx.mjs'), kids = [];
      for (const t of ts) { kids.push(new D.Paragraph({ text: t.title, heading: D.HeadingLevel.HEADING_1 })); for (const n of t.items) {
        const dot = new D.TextRun({ text: '● ', color: n.color.slice(1) }); if (n.type === 'img') { const k = Math.min(1, 440 / (n.w * 96 / 72)); kids.push(new D.Paragraph({ children: [dot, new D.ImageRun({ type: 'png', data: png(n.img), transformation: { width: Math.round(n.w * 96 / 72 * k), height: Math.round(n.h * 96 / 72 * k) } })] })); } else kids.push(new D.Paragraph({ children: [dot, new D.TextRun(n.text)] }));
        kids.push(new D.Paragraph({ spacing: { after: 200 }, children: [new D.TextRun({ text: tr`${n.file}, hal. ${n.page}${n.ref ? tr`. Sumber: ${n.ref}` : ''}`, italics: true, size: 18, color: '5D5D59' })] })); } }
      bytes = await blobBytes(await D.Packer.toBlob(new D.Document({ creator: 'PinaPDF', sections: [{ children: kids }] })));
    } else { let s = '', k = 0; for (const t of ts) { s += t.title + '\n' + '='.repeat(t.title.length) + '\n\n'; for (const n of t.items) { if (n.type === 'img') { const g = `gambar-${++k}.png`; extras.push({ name: g, bytes: png(n.img) }); s += `[${g}]`; } else s += n.text; s += tr`\n(${n.file}, hal. ${n.page}${n.ref ? tr`. Sumber: ${n.ref}` : ''})\n\n`; } } bytes = new TextEncoder().encode('\uFEFF' + s.replace(/\n/g, '\r\n')); }
    const r = await window.pinapdf.saveAs(name, bytes, S.cur?.path, extras); if (r) toast(tr`${r.name} tersimpan.`, tr`Buka folder`, () => window.pinapdf.reveal());
  } catch (x) { console.warn(x); toast(tr`Ekspor gagal. Cek apakah file itu sedang dibuka di aplikasi lain.`); }
};
draw();
