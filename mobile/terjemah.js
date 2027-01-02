// Bahasa Inggris untuk layar HP. Teks Indonesia di layar diganti menurut kamus sebelum tampil; isi dokumen dan nama file dilewati.
import { kamus, pola } from './kamus.js';
import { en } from './engine/en.js';
const SKIP = '#pages,#rName,.quote,#nlist,textarea,.file .nm b,script,style,.raw', belum = window.belumTerjemah = new Set();
const hasil = new Set(); // yang sudah diterjemahkan tidak dibaca lagi
export const T = s => { const k = s.trim(); if (hasil.has(k) || !/[a-z]{2}/i.test(k)) return s; const v = kamus[k] ?? (typeof en[k] === 'string' ? en[k] : null) ?? pola.reduce((a, [r, t]) => a ?? (r.test(k) ? k.replace(r, t) : null), null); if (v == null) { belum.add(k); return s; } hasil.add(v); return s.replace(k, () => v); };
export function pasang() {
  const teks = n => { if (n.parentElement?.closest(SKIP)) return; const v = T(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; }, atr = e => { for (const a of ['placeholder', 'aria-label', 'alt']) { const s = e.getAttribute(a); if (s) { const v = T(s); if (v !== s) e.setAttribute(a, v); } } };
  const semua = n => { if (n.nodeType === 3) return teks(n); if (n.nodeType !== 1) return; atr(n); for (const e of n.querySelectorAll('[placeholder],[aria-label],[alt]')) atr(e); const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT); while (w.nextNode()) teks(w.currentNode); };
  semua(document.body); new MutationObserver(l => { for (const m of l) if (m.type === 'childList') m.addedNodes.forEach(semua); else if (m.type === 'characterData') teks(m.target); else atr(m.target); }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'aria-label', 'alt'] });
}
