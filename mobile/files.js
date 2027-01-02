// Gambar dan teks biasa menjadi bahan PDF. Sama dengan renderer/js/join.js.
import { PDFDocument, StandardFonts } from './engine/core.js';
import { el } from './engine/ui.js';
export function imageCanvas(im, max) { const k = Math.min(1, max / Math.max(im.width, im.height)), c = el('canvas'); c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k)); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); return c; }
export async function textToPdf(text) {
  const pdf = await PDFDocument.create(), font = await pdf.embedFont(StandardFonts.Helvetica), ok = new Set(font.getCharacterSet()), size = 11, W = 595.28, H = 841.89, M = 56, wide = s => font.widthOfTextAtSize(s, size) > W - 2 * M; let page, y = 0;
  const line = s => { if (!page || y < M) { page = pdf.addPage([W, H]); y = H - M - size; } if (s) page.drawText(s, { x: M, y, size, font }); y -= size * 1.45; };
  for (const raw of text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n')) { let row = ''; for (let word of [...raw].map(c => ok.has(c.codePointAt(0)) ? c : '?').join('').split(/(?<= )/)) { if (row && wide(row + word)) { line(row); row = ''; } while (wide(word)) { let n = word.length; while (wide(word.slice(0, n))) n--; line(word.slice(0, n)); word = word.slice(n); } row += word; } line(row); } return pdf.save();
}
