// Dua bahasa. Kunci kamus adalah teks Indonesia yang tertulis di kode: tr`${n} halaman` -> "{0} halaman".
// Nilai kamus Inggris berupa teks dengan {0}, {1}, atau fungsi bila perlu bentuk tunggal dan jamak.
import { en } from './en.js';
export const lang = window.pinapdf.lang === 'id' ? 'id' : 'en';
const fill = (s, a) => s.replace(/\{(\d+)\}/g, (_, i) => a[i]);
function look(key, args) { const v = en[key]; if (v === undefined) { console.error('Belum diterjemahkan: ' + key); return fill(key, args); } return typeof v === 'function' ? v(...args) : fill(v, args); }
export function tr(parts, ...args) { const key = parts.reduce((s, p, i) => s + `{${i - 1}}` + p); return lang === 'id' ? fill(key, args) : look(key, args); }
if (lang === 'en') { // teks tetap di index.html
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), nodes = []; while (w.nextNode()) if (!/^(SCRIPT|STYLE)$/.test(w.currentNode.parentNode.nodeName)) nodes.push(w.currentNode);
  for (const n of nodes) { const k = n.nodeValue.trim(); if (/[a-z]{2}/i.test(k)) n.nodeValue = n.nodeValue.replace(k, look(k, [])); }
  for (const e of document.body.querySelectorAll('[title],[aria-label],[placeholder],[alt]')) for (const a of ['title', 'aria-label', 'placeholder', 'alt']) if (e.getAttribute(a)) e.setAttribute(a, look(e.getAttribute(a), []));
}
document.documentElement.lang = lang;
