import { tr } from './i18n.js';
export { tr };
export const $ = id => document.getElementById(id);
export const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
export const icon = id => { const n = 'http://www.w3.org/2000/svg', s = document.createElementNS(n, 'svg'), u = document.createElementNS(n, 'use'); s.setAttribute('class', 'i'); u.setAttribute('href', '#i-' + id); s.append(u); return s; };
export const btn = (text, fn, cls = '') => { const b = el('button', cls, text); b.type = 'button'; b.onclick = fn; return b; };
export const iconBtn = (id, label, fn) => { const b = btn(null, fn, 'ic'); b.append(icon(id)); b.title = label; b.setAttribute('aria-label', label); return b; };
export const sizeText = n => n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(1).replace('.', ',') + ' MB';
export const uid = () => crypto.randomUUID();
export const pref = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* penuh */ } } };
export const safeName = s => s.trim().replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-').replace(/[. ]+$/, '');
export const stem = s => s.replace(/\.pdf$/i, '');

let toastTimer;
export function toast(text, action, fn) {
  const t = $('toast'); t.replaceChildren(el('span', '', text)); t.hidden = false;
  if (action) t.append(btn(action, () => { t.hidden = true; fn(); }));
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.hidden = true, 6000);
}

// Menu kecil di posisi kursor. Isi: [label, fungsi] atau null untuk garis.
export function menu(x, y, items) {
  const m = $('menu'); m.replaceChildren(...items.map(i => i ? btn(i[0], () => { closeMenu(); i[1](); }) : el('hr'))); m.hidden = false;
  m.style.left = Math.max(4, Math.min(x, innerWidth - m.offsetWidth - 8)) + 'px'; m.style.top = Math.max(4, Math.min(y, innerHeight - m.offsetHeight - 8)) + 'px';
  m.querySelector('button')?.focus({ preventScroll: true });
}
export const closeMenu = () => { $('menu').hidden = true; };
addEventListener('pointerdown', e => { if (!e.target.closest('#menu')) closeMenu(); }, true);
addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
addEventListener('blur', closeMenu);

// Dialog. Tombol: [label, nilai, kelas]. Hasil: nilai tombol, atau null bila ditutup.
export function modal(title, body, buttons, { wide, cls } = {}) {
  return new Promise(res => {
    const d = el('dialog', wide ? 'wide' : cls || ''), f = el('form'), row = el('div', 'acts'); f.method = 'dialog'; let out = null;
    const pick = v => { if (typeof v === 'function') return v(); out = v; d.close(); }; // tombol berupa fungsi tidak menutup dialog
    const main = buttons.find(b => b[2] === 'main');
    for (const [label, value, cls] of buttons) row.append(btn(label, () => pick(value), cls || 'line'));
    f.onsubmit = e => { e.preventDefault(); if (main) pick(main[1]); };
    f.append(el('h2', '', title), ...[body].flat().map(b => typeof b === 'string' ? el('p', '', b) : b), row); d.append(f); document.body.append(d);
    d.onclose = () => { d.remove(); res(out); }; d.showModal(); (d.querySelector('input:not([type=checkbox]),select,textarea') || d.querySelector('.main') || d.querySelector('button')).focus();
  });
}
export function field(label, input) { const l = el('label', 'fld', label); l.append(input); return l; }
export function select(opts, value) { const s = el('select'); for (const [v, t] of opts) s.append(new Option(t, v, false, String(v) === String(value))); return s; }
export function check(label, on) { const l = el('label', 'chk'), i = el('input'); i.type = 'checkbox'; i.checked = on; l.append(i, label); l.input = i; return l; }
export function progress(text) {
  const d = el('dialog'), p = el('progress'), t = el('p', '', text), c = { cancelled: false }; p.max = 1; p.value = 0;
  const b = btn(tr`Batal`, () => { c.cancelled = true; b.disabled = true; }, 'line'), row = el('div', 'acts'); row.append(b); d.append(t, p, row); d.oncancel = e => { e.preventDefault(); c.cancelled = true; }; document.body.append(d); d.showModal();
  c.set = (v, s) => { p.value = v; if (s) t.textContent = s; }; c.done = () => { if (d.isConnected) { d.close(); d.remove(); } }; return c;
}

// "1-3, 5" -> [0,1,2,4]; kosong = semua; null bila salah
export function ranges(text, n) {
  if (!text.trim()) return [...Array(n).keys()]; const out = [];
  for (const part of text.split(',')) {
    const m = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/); if (!m) return null; const a = +m[1], b = +(m[2] || m[1]); if (!a || a > n || b > n || b < a) return null;
    for (let i = a; i <= b; i++) out.push(i - 1);
  }
  return out;
}
