// Isi formulir PDF: kolom asli ditampilkan sebagai isian di atas halaman, lalu nilainya ditulis ke PDF.
import { tr, $, el, btn, toast } from './ui.js';
import { S, on, commit, editable, viewOf, loadSource, goTo, settle } from './reader.js';
import { PDFDocument, proxy, loadPdf, pagesOf, charset } from './core.js';
import { viewWithout } from './images.js';
const box = $('pages'); let state = null; // { d, values: Map(src -> Map(nama -> nilai)) }
const notes = new WeakMap(), widgets = P => { const p = proxy(P); if (!notes.has(p)) notes.set(p, p.getAnnotations().then(l => l.filter(a => a.subtype === 'Widget' && a.fieldName && !a.readOnly && !a.hidden && (a.fieldType === 'Tx' || a.fieldType === 'Ch' || (a.fieldType === 'Btn' && (a.checkBox || a.radioButton)))))); return notes.get(p); };
const valuesOf = src => { if (!state.values.has(src)) state.values.set(src, new Map()); return state.values.get(src); };
async function draw(pg) {
  pg.querySelector('.forms')?.remove(); if (!state || !pg.drawn) return; const P = S.cur.pages[pg.dataset.i], v = viewOf(pg), list = await widgets(P); if (!state || !pg.isConnected || pg.querySelector('.forms')) return; const layer = el('div', 'forms'), vals = valuesOf(P.src), put = (n, x) => { vals.set(n, x); for (const e of layer.parentNode?.querySelectorAll('.forms [data-n]') || []) if (e.dataset.n === n && e.sync) e.sync(); };
  for (const a of list) {
    const [x1, y1, x2, y2] = v.convertToViewportRectangle(a.rect), n = a.fieldName, now = () => vals.has(n) ? vals.get(n) : a.fieldType === 'Ch' ? (Array.isArray(a.fieldValue) ? a.fieldValue[0] : a.fieldValue) || '' : a.radioButton || a.checkBox ? a.fieldValue : String(a.fieldValue ?? ''), h = Math.abs(y2 - y1); let i;
    if (a.fieldType === 'Tx') { i = el(a.multiLine ? 'textarea' : 'input'); i.value = now(); if (a.maxLen) i.maxLength = a.maxLen; if (a.password) i.type = 'password'; i.oninput = () => put(n, i.value); i.sync = () => { if (i.value !== now()) i.value = now(); }; i.style.fontSize = Math.max(8, Math.min(a.multiLine ? 14 * v.scale : 40, a.multiLine ? (a.defaultAppearanceData?.fontSize || 11) * v.scale : h * .62)) + 'px'; }
    else if (a.fieldType === 'Ch') { i = el('select'); i.append(new Option('', '')); for (const o of a.options || []) i.append(new Option(o.displayValue, o.exportValue)); i.value = now(); i.onchange = () => put(n, i.value); i.sync = () => { i.value = now(); }; i.style.fontSize = Math.max(9, h * .55) + 'px'; }
    else { const val = a.radioButton ? a.buttonValue : a.exportValue, is = () => now() === val; i = el('input'); i.type = a.radioButton ? 'radio' : 'checkbox'; if (a.radioButton) i.name = 'f' + pg.dataset.i + n; i.checked = is(); i.onchange = () => put(n, a.radioButton || i.checked ? val : 'Off'); i.sync = () => { i.checked = is(); }; }
    i.dataset.n = n; i.setAttribute('aria-label', a.alternativeText || n); i.title = a.alternativeText || ''; i.style.cssText += `left:${Math.min(x1, x2)}px;top:${Math.min(y1, y2)}px;width:${Math.abs(x2 - x1)}px;height:${h}px`; layer.append(i);
  }
  pg.append(layer);
}
const redraw = () => { for (const e of box.children) if (e.classList.contains('page')) draw(e); }; on.paint.push((_d, _P, i) => { if (state) queueMicrotask(() => draw(box.children[i])); });
function bar() { const s = $('formBar'); s.hidden = !state; $('bForm').setAttribute('aria-pressed', !!state); document.body.classList.toggle('filling', !!state); }
async function start() {
  const d = S.cur; on.flush.forEach(f => f()); if (!editable()) return; let first = -1; for (const [i, P] of d.pages.entries()) if ((await widgets(P)).length) { first = i; break; }
  if (first < 0) return toast(tr`PDF ini tidak punya kolom isian. Pakai Tambah teks untuk menulis di atasnya.`, tr`Tambah teks`, () => { document.querySelector('[data-rb=edit]').click(); document.querySelector('button[data-tool=edit]').click(); document.querySelector('#strip button:nth-child(2)').click(); });
  state = { d, values: new Map() }; bar(); if (!(await widgets(d.pages[d.page - 1])).length) goTo(first + 1); redraw();
}
function stop() { if (!state) return; state = null; bar(); for (const e of box.querySelectorAll('.forms')) e.remove(); }
async function finish() {
  const { d, values } = state, edits = [...values].filter(([, m]) => m.size); if (!edits.length) return stop(); const made = new Map(); let lost = false;
  const clean = s => [...String(s)].map(c => c === '\n' || charset.has(c.codePointAt(0)) ? c : (lost = true, '?')).join('');
  try {
    for (const [src, m] of edits) {
      const doc = await PDFDocument.load(src.bytes, { updateMetadata: false }), form = doc.getForm();
      for (const [n, v] of m) { const f = form.getField(n); if (f.setText) { f.setText(clean(v) || undefined); if (f.isMultiline()) small(f); } else if (f.check) v && v !== 'Off' ? f.check() : f.uncheck(); else if (f.select) { if (!v) f.clear?.(); else pickOption(f, v); } }
      made.set(src, await loadSource(d.name, await doc.save()));
    }
    const pages = []; for (const P of d.pages) { const s = made.get(P.src); if (!s) { pages.push(P); continue; } const Q = { ...P, src: s }; delete Q.view; if (P.cut) Q.view = await viewWithout(Q, P.cut, loadPdf); pages.push(Q); } stop(); commit(d, pages, d.page); toast(lost ? tr`Isian dipasang. Sebagian huruf belum didukung, jadi diganti "?".` : tr`Isian dipasang. Simpan PDF supaya tidak hilang.`);
  } catch (x) { console.warn(x); toast(tr`Isian tidak bisa dipasang di PDF ini.`); }
}
// Ukuran huruf otomatis di kolom banyak baris membuat huruf raksasa, jadi ditetapkan 11
function small(f) { for (const x of [f.acroField, ...f.acroField.getWidgets()]) { const a = x.getDefaultAppearance(), n = a && +(/([\d.]+)\s+Tf/.exec(a)?.[1] ?? 11); if (n === 0 || n > 18) x.setDefaultAppearance(a.replace(/[\d.]+(\s+Tf)/, '11$1')); } }
function pickOption(f, v) { // nilai ekspor dan tulisan pilihan bisa berbeda
  const L = window.PDFLib; if (f instanceof L.PDFRadioGroup) { const o = f.acroField.getOnValues(), i = o.findIndex(x => x.decodeText() === v), names = f.getOptions(); return f.select(names[i] ?? v); } const o = f.acroField.getOptions().find(x => (x.value.decodeText?.() ?? '') === v); f.select((o?.display || o?.value)?.decodeText() ?? v);
}
$('bForm').onclick = () => state ? finish() : start(); $('formOk').onclick = finish; $('formNo').onclick = stop; on.show.push(stop); settle.f = async () => { if (state) await finish(); };
