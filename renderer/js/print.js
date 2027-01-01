// Cetak: pilih halaman, tata letak, dan printer, dengan pratinjau.
import { tr, $, el, iconBtn, toast, modal, field, select, check, ranges, pref, progress } from './ui.js';
import { S, on } from './reader.js';
import { renderPage, viewport, toBlob } from './core.js';
const MM = 72 / 25.4, PAPER = { A4: [210, 297], F4: [215, 330], A3: [297, 420], A5: [148, 210], Letter: [215.9, 279.4], Legal: [215.9, 355.6] }, GRID = { 1: [1, 1], 2: [1, 2], 4: [2, 2], 6: [2, 3], 9: [3, 3], 16: [4, 4] };
function plan(o, pages) { // lembar = [{w,h,cells:[{P,x,y,w,h}]}] dalam titik
  const [a, b] = PAPER[o.paper].map(x => x * MM), out = [], m = o.margin * MM, gap = o.per > 1 ? 8 : 0;
  for (let i = 0; i < pages.length; i += o.per) {
    const set = pages.slice(i, i + o.per), v0 = viewport(set[0], 1), wide = v0.width > v0.height; let land = o.dir === 'auto' ? (o.per === 2 || o.per === 6 ? !wide : wide) : o.dir === 'land'; if (o.dir === 'auto' && out.length) land = out[0].land;
    const w = land ? b : a, h = land ? a : b; let [c, r] = GRID[o.per]; if (land) [c, r] = [r, c]; const cw = (w - 2 * m - gap * (c - 1)) / c, ch = (h - 2 * m - gap * (r - 1)) / r;
    out.push({ w, h, land, cells: set.map((P, k) => { const v = viewport(P, 1), x = m + (k % c) * (cw + gap), y = m + Math.floor(k / c) * (ch + gap), s = Math.min(cw / v.width, ch / v.height), W = v.width * s, H = v.height * s; return { P, s, x: x + (cw - W) / 2, y: y + (ch - H) / 2, w: W, h: H }; }) });
  } return out;
}
async function sheet(s, k, o) {
  const c = el('canvas'), g = c.getContext('2d'); c.width = Math.round(s.w * k); c.height = Math.round(s.h * k); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); if (o.gray) g.filter = 'grayscale(1)';
  for (const q of s.cells) { const im = await renderPage(q.P, q.s * k); g.drawImage(im, q.x * k, q.y * k, q.w * k, q.h * k); im.width = 0; if (o.border) { g.strokeStyle = '#000'; g.lineWidth = k * .6; g.strokeRect(q.x * k, q.y * k, q.w * k, q.h * k); } } return c;
}
export async function print() {
  const d = S.cur; if (!d) return; on.flush.forEach(f => f()); if (d.pages.some(P => !P.src.canPrint)) return toast(tr`Pemilik PDF ini tidak mengizinkan pencetakan.`);
  const printers = await window.pinapdf.printers(), P0 = pref.get('print', {}), sel = d.sel.size;
  const f = { dev: select(printers.length ? printers.map(p => [p.name, p.displayName]) : [['', tr`Tidak ada printer`]], printers.some(p => p.name === P0.dev) ? P0.dev : printers.find(p => p.isDefault)?.name), scope: select([['all', tr`Semua (${d.pages.length} halaman)`], ['cur', tr`Halaman ini (${d.page})`], ...(sel ? [['sel', tr`Terpilih (${sel} halaman)`]] : []), ['some', tr`Halaman tertentu`]], sel ? 'sel' : 'all'), range: el('input'), paper: select(Object.keys(PAPER).map(k => [k, k]), P0.paper || 'A4'), dir: select([['auto', tr`Otomatis`], ['port', tr`Tegak`], ['land', tr`Mendatar`]], 'auto'), per: select([1, 2, 4, 6, 9, 16].map(n => [n, tr`${n} halaman`]), 1), margin: select([[0, tr`Tanpa margin`], [5, '5 mm'], [10, '10 mm'], [20, '20 mm']], P0.margin ?? 5), duplex: select([['simplex', tr`Satu sisi`], ['longEdge', tr`Bolak-balik, sisi panjang`], ['shortEdge', tr`Bolak-balik, sisi pendek`]], P0.duplex || 'simplex'), copies: el('input') };
  f.range.placeholder = '1-3, 5'; f.copies.type = 'number'; f.copies.min = 1; f.copies.max = 99; f.copies.value = 1; const gray = check(tr`Hitam putih`, P0.gray || false), border = check(tr`Garis tepi halaman`, false), rangeF = field(tr`Nomor halaman`, f.range), pv = el('div', 'pv'), pt = el('span'), nav = el('div', 'bar2'); let at = 0, job = 0, sheets = [], sent = null;
  const form = el('div', 'pf'); form.append(field(tr`Printer`, f.dev), field(tr`Yang dicetak`, f.scope), rangeF, field(tr`Kertas`, f.paper), field(tr`Arah`, f.dir), field(tr`Per lembar`, f.per), field(tr`Margin`, f.margin), field(tr`Sisi`, f.duplex), field(tr`Jumlah salinan`, f.copies), gray, border); nav.append(iconBtn('up', tr`Lembar sebelumnya`, () => { at--; show(); }), iconBtn('down', tr`Lembar berikutnya`, () => { at++; show(); }), pt); const side = el('div', 'ps'), two = el('div', 'pw2'); side.append(pv, nav); two.append(form, side);
  const opt = () => ({ paper: f.paper.value, dir: f.dir.value, per: +f.per.value, margin: +f.margin.value, gray: gray.input.checked, border: border.input.checked }), chosen = () => ({ all: () => d.pages, cur: () => [d.pages[d.page - 1]], sel: () => d.pages.filter(P => d.sel.has(P.id)), some: () => f.range.value.trim() ? ranges(f.range.value, d.pages.length)?.map(i => d.pages[i]) || [] : [] })[f.scope.value]();
  async function show() { const id = ++job; rangeF.hidden = f.scope.value !== 'some'; sheets = plan(opt(), chosen()); at = Math.max(0, Math.min(at, sheets.length - 1)); pt.textContent = sheets.length ? tr`Lembar ${at + 1} dari ${sheets.length}` : tr`Isi nomor halaman, contoh 1-3, 5`; nav.children[0].disabled = !at; nav.children[1].disabled = at >= sheets.length - 1; if (!sheets.length) return pv.replaceChildren(); const c = await sheet(sheets[at], 300 / Math.max(sheets[at].w, sheets[at].h) * Math.min(2, devicePixelRatio || 1), opt()); if (id === job) pv.replaceChildren(c); }
  form.oninput = form.onchange = show; show();
  const open = modal(tr`Cetak`, two, [[tr`Batal`, null], [tr`Cetak`, 1, 'main']], { wide: true }); if (!printers.length) document.querySelector('dialog .main').disabled = true; if (!await open) return; job++; sheets = plan(opt(), chosen()); if (!sheets.length) return toast(tr`Belum ada halaman yang dipilih untuk dicetak.`);
  const o = opt(); pref.set('print', { dev: f.dev.value, paper: o.paper, margin: o.margin, duplex: f.duplex.value, gray: o.gray }); const pr = progress(tr`Menyiapkan cetakan…`), urls = [], host = $('sheets'); host.replaceChildren();
  try {
    for (const [i, s] of sheets.entries()) { if (pr.cancelled) return; const c = await sheet(s, 200 / 72, o), u = URL.createObjectURL(await toBlob(c, 'image/jpeg', .92)); c.width = 0; urls.push(u); const im = el('img'); im.src = u; host.append(im); await im.decode(); pr.set((i + 1) / sheets.length, tr`Menyiapkan lembar ${i + 1} dari ${sheets.length}`); }
    pr.done(); sent = await window.pinapdf.print({ deviceName: f.dev.value, paper: PAPER[o.paper].map(x => Math.round(x * 1000)), landscape: sheets[0].land, copies: Math.max(1, Math.min(99, +f.copies.value || 1)), duplexMode: f.duplex.value, color: !o.gray }); toast(sent ? tr`Dikirim ke printer.` : tr`Cetak gagal. Cek apakah printer menyala dan terhubung.`);
  } catch (x) { console.warn(x); toast(tr`Cetak gagal.`); } finally { if (pr.cancelled || sent === null) try { pr.done(); } catch { /* sudah ditutup */ } urls.forEach(u => URL.revokeObjectURL(u)); host.replaceChildren(); }
}
$('bPrint').onclick = print;
