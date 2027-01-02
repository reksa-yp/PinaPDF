// Menulis hasil layout.js menjadi dokumen Word. Satu bagian (section) per halaman PDF supaya ukuran kertasnya sama.
import * as D from '../lib/docx.mjs';
const tw = n => Math.round(n * 20), FACE = { sans: 'Arial', serif: 'Times New Roman', mono: 'Courier New' }, dark = bg => parseInt(bg.slice(1, 3), 16) + parseInt(bg.slice(3, 5), 16) + parseInt(bg.slice(5, 7), 16) < 380;
const run = (q, text = q.s, shade = true) => new D.TextRun({ text, font: FACE[q.font] || 'Arial', size: Math.max(8, Math.round(q.size * 2)), bold: q.b, italics: q.i, color: q.c.slice(1), ...(shade && q.bg !== '#ffffff' && dark(q.bg) ? { shading: { type: D.ShadingType.CLEAR, fill: q.bg.slice(1) } } : {}) });
const none = { style: D.BorderStyle.NONE, size: 0, color: 'auto' }, thin = { style: D.BorderStyle.SINGLE, size: 4, color: 'BFC8D6' }, data = url => Uint8Array.from(atob(url.split(',')[1]), c => c.charCodeAt(0));
function table(t) {
  const edge = t.cols.map((c, i) => i ? (t.cols[i - 1][1] + c[0]) / 2 : c[0] - 5), width = edge.map((e, i) => Math.max(20, (edge[i + 1] ?? t.cols[i][1] + 8) - e)), line = t.border ? thin : none;
  return new D.Table({ width: { size: tw(width.reduce((a, b) => a + b, 0)), type: D.WidthType.DXA }, columnWidths: width.map(tw), layout: D.TableLayoutType.FIXED, borders: { top: line, bottom: line, left: line, right: line, insideHorizontal: line, insideVertical: line }, rows: t.grid.map((r, n) => { const fill = r.flat()[0]?.bg, tint = fill && fill !== '#ffffff' && r.flat().every(q => q.bg === fill); const pitch = t.base[n + 1] ? t.base[n + 1] - t.base[n] : n ? t.base[n] - t.base[n - 1] : 0; return new D.TableRow({ ...(pitch ? { height: { value: tw(Math.min(pitch, 120)), rule: D.HeightRule.ATLEAST } } : {}), tableHeader: n === 0 && !!tint, children: r.map((cs, i) => new D.TableCell({ width: { size: tw(width[i]), type: D.WidthType.DXA }, verticalAlign: D.VerticalAlign.CENTER, margins: { top: 50, bottom: 50, left: 90, right: 90 }, ...(tint ? { shading: { type: D.ShadingType.CLEAR, fill: fill.slice(1) } } : {}), children: [new D.Paragraph({ alignment: D.AlignmentType[t.align[i].toUpperCase()], children: cs.flatMap((q, j) => [...(j ? [new D.TextRun(' ')] : []), run(q, q.s, !tint)]) })] })) }); }) });
}
function paragraphs(items, L, R) { // baris yang bersambung disatukan menjadi paragraf
  const out = []; for (const it of items) {
    const p = out.at(-1), q = it.cell, x1 = q && q.x + q.w; if (it.t !== 'line') { out.push(it); continue; } const lim = it.col || [L, R], wide = lim[1] - lim[0], mid = (lim[0] + lim[1]) / 2;
    if (p?.t === 'para' && p.lim[0] === lim[0] && Math.abs(q.size - p.size) < .6 && it.base - p.base < q.size * 1.75 && it.base > p.base && q.b === p.q.at(-1).b && q.bg === p.q.at(-1).bg && Math.abs(q.x - p.left) < q.size * .6 && p.x1 > lim[0] + wide * .8 && !/^([•\-–*]|\d+[.)])\s?/.test(q.s)) { p.q.push(q); p.base = it.base; p.bottom = it.bottom; p.x1 = x1; continue; }
    const c = Math.abs((q.x + x1) / 2 - mid) < 3 && q.x - lim[0] > wide * .06, r = !c && lim[1] - x1 < 3 && q.x - lim[0] > wide * .4; out.push({ t: 'para', q: [q], size: q.size, top: it.top, base: it.base, bottom: it.bottom, left: q.x, x1, lim, align: c ? 'CENTER' : r ? 'RIGHT' : 'LEFT', indent: c || r ? 0 : Math.max(0, q.x - lim[0]) });
  } return out;
}
export async function write(pages) {
  const sections = pages.map(p => {
    const xs = p.items.flatMap(i => i.t === 'table' ? [[i.cols[0][0], i.cols.at(-1)[1]]] : i.t === 'img' ? [[i.x, i.x + (i.bottom - i.top ? 2 * (i.cx - i.x) : i.w)]] : [[i.cell.x, i.cell.x + i.cell.w]]), L = Math.max(18, Math.min(p.w * .3, ...xs.map(x => x[0]))), R = Math.min(p.w - 18, Math.max(p.w * .7, ...xs.map(x => x[1]))), top = Math.max(14, Math.min(p.h * .25, ...p.items.map(i => i.top))), kids = [], size = { width: tw(p.w), height: tw(p.h), orientation: D.PageOrientation.PORTRAIT };
    if (p.scan) return { properties: { page: { size, margin: { top: 0, bottom: 0, left: 0, right: 0, header: 0, footer: 0 } } }, children: [new D.Paragraph({ spacing: { line: 240 }, children: [new D.ImageRun({ type: 'jpg', data: data(p.scan), transformation: { width: p.w * 4 / 3 * .985, height: p.h * 4 / 3 * .985 } })] })] };
    let y = top; for (const it of paragraphs(p.items, L, R)) {
      const gap = Math.max(0, Math.min(200, it.top - y)); y = it.bottom;
      if (it.t === 'table') { kids.push(new D.Paragraph({ spacing: { before: 0, after: 0, line: Math.max(20, tw(gap - Math.max(0, ((it.base[1] || it.base[0]) - it.base[0] - 12) / 2))), lineRule: D.LineRuleType.EXACT }, children: [] }), table(it)); continue; }
      if (it.t === 'img') { const k = Math.min(1, (R - L) / it.w), c = Math.abs(it.cx - p.w / 2) < p.w * .04; kids.push(new D.Paragraph({ alignment: c ? D.AlignmentType.CENTER : D.AlignmentType.LEFT, indent: { left: c ? 0 : tw(Math.max(0, it.x - L)) }, spacing: { before: tw(gap), after: 0 }, children: [new D.ImageRun({ type: 'png', data: data(it.url), transformation: { width: it.w * k * 4 / 3, height: it.h * k * 4 / 3, rotation: Math.round(it.turn) } })] })); continue; }
      const pitch = it.q.length > 1 ? (it.base - it.q[0].base) / (it.q.length - 1) : it.size * 1.15; kids.push(new D.Paragraph({ alignment: D.AlignmentType[it.align], indent: { left: tw(it.indent) }, spacing: { before: tw(gap), after: 0, line: Math.max(20, tw(Math.max(pitch, it.size * 1.1))), lineRule: D.LineRuleType.AT_LEAST }, children: it.q.map((q, i) => run(q, q.s + (i < it.q.length - 1 ? ' ' : ''))) }));
    }
    return { properties: { page: { size, margin: { top: tw(top), bottom: tw(Math.max(14, Math.min(40, p.h * .05))), left: tw(L), right: tw(p.w - R), header: 200, footer: 200 } } }, children: kids.length ? kids : [new D.Paragraph('')] };
  });
  const doc = new D.Document({ creator: 'PinaPDF', styles: { default: { document: { run: { font: 'Arial', size: 22 } } } }, sections }); return new Uint8Array(await (await D.Packer.toBlob(doc)).arrayBuffer());
}
