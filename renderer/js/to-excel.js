// Menulis hasil layout.js menjadi buku kerja Excel, dan mengenali angka dengan penulisan Indonesia maupun Inggris.
import { lang } from './i18n.js';
let lib; export const excel = () => lib ??= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'lib/exceljs.min.js'; s.onload = () => ok(window.ExcelJS); s.onerror = no; document.head.append(s); });
const ID = /^\d{1,3}(\.\d{3})+(,\d+)?$|^\d+,\d{1,2}$/, EN = /^\d{1,3}(,\d{3})+(\.\d+)?$|^\d+\.\d{1,2}$/, TIGA = /^\d{1,3}\.\d{3}$|^\d{1,3},\d{3}$/;
function style(all) { let a = 0, b = 0; for (const s of all) { const t = s.replace(/[^\d.,]/g, ''); if (TIGA.test(t)) continue; if (ID.test(t)) a++; else if (EN.test(t)) b++; } return a === b ? lang : a > b ? 'id' : 'en'; } // "1.250" bisa berarti dua hal, jadi gaya dokumennya dilihat dulu
export function value(s, how) { // { v, fmt } atau teks apa adanya
  const m = s.trim().match(/^(\()?(-)?\s*(Rp\.?|IDR|USD|US\$|\$|€)?\s*(-)?([\d.,]+)(%)?(,-)?(\))?$/i); if (!m || !/\d/.test(m[5])) return { v: s }; let t = m[5].replace(/[.,]$/, ''); if (/^0\d/.test(t)) return { v: s }; // nomor telepon dan kode
  const [th, de] = how === 'id' ? ['.', ','] : [',', '.'], ok = /^\d{1,15}$/.test(t) || (how === 'id' ? /^(\d{1,3}(\.\d{3})+|\d+)(,\d+)?$/ : /^(\d{1,3}(,\d{3})+|\d+)(\.\d+)?$/).test(t); if (!ok || t.replace(/\D/g, '').length > 15) return { v: s };
  const plain = /^\d+$/.test(t) && !m[3] && !m[6], dec = t.split(de)[1]?.length || 0; let n = Number(t.split(th).join('').replace(de, '.')); if (m[1] || m[2] || m[4]) n = -n; if (m[6]) n /= 100; const body = (plain ? '0' : '#,##0') + (dec ? '.' + '0'.repeat(dec) : ''); return { v: n, fmt: m[6] ? '0' + (dec ? '.' + '0'.repeat(dec) : '') + '%' : m[3] ? `"${m[3].replace(/"/g, '')} "${body}` : body };
}
export async function write(pages, single) {
  const X = await excel(), wb = new X.Workbook(), how = style(pages.flatMap(p => p.items.flatMap(i => i.t === 'table' ? i.grid.flat(2).map(c => c.s) : []))); wb.creator = 'PinaPDF'; let ws, r = 0; const wide = new Map();
  pages.forEach((p, n) => {
    if (!ws || !single) { ws = wb.addWorksheet(single ? 'PDF' : (lang === 'id' ? 'Halaman ' : 'Page ') + (n + 1)); r = 0; wide.set(ws, []); } const w = wide.get(ws); let last = null;
    const put = (row, col, cs, al) => { if (!cs.length) return; const s = cs.map(q => q.s).join(' '), c = ws.getCell(row, col), { v, fmt } = value(s, how), q = cs[0]; c.value = v; if (fmt) c.numFmt = fmt; c.font = { name: 'Arial', size: Math.min(20, Math.max(8, Math.round(q.size))), bold: !!q.b, italic: !!q.i, color: { argb: 'FF' + q.c.slice(1).toUpperCase() } }; if (q.bg !== '#ffffff') c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + q.bg.slice(1).toUpperCase() } }; if (al && typeof v === 'string') c.alignment = { horizontal: al }; if (al) w[col] = Math.max(w[col] || 0, s.length * (q.size > 13 ? 1.3 : 1.1)); };
    for (const it of p.items) { if (it.t === 'img') continue; if (last && it.top - last > 14) r++; last = it.bottom; if (it.t === 'line') { put(++r, 1, [it.cell]); continue; } for (const row of it.grid) { r++; row.forEach((cs, i) => { put(r, i + 1, cs, it.align[i]); if (it.border) ws.getCell(r, i + 1).border = Object.fromEntries(['top', 'left', 'bottom', 'right'].map(e => [e, { style: 'thin', color: { argb: 'FFBFC8D6' } }])); }); } } if (single) r++;
  });
  for (const [s, w] of wide) w.forEach((n, i) => { if (i) s.getColumn(i).width = Math.min(60, Math.max(9, n + 2)); }); return new Uint8Array(await wb.xlsx.writeBuffer());
}
