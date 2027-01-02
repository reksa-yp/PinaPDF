// Tampilan baca: dua halaman berdampingan, latar halaman, dan layar penuh.
import { tr, $, menu, pref, toast } from './ui.js';
import { S, on, layout, goTo, setZoom, spread } from './reader.js';
import { setTool } from './tools.js';
const box = $('pages'), TONE = [['normal', tr`Latar biasa`], ['night', tr`Mode malam`], ['warm', tr`Nyaman di mata`]]; let tone = pref.get('tone', 'normal'), before = null; const dye = () => { box.dataset.tone = tone; }; dye();
const tick = (yes, t) => (yes ? '✓ ' : '') + t, sides = v => () => { spread.v = v; pref.set('spread', v); layout(); };
$('bView').onclick = () => { const r = $('bView').getBoundingClientRect(); menu(r.left, r.bottom + 4, [[tick(spread.v === 1, tr`Satu halaman`), sides(1)], [tick(spread.v === 2, tr`Dua halaman berdampingan`), sides(2)], [tick(spread.v === 3, tr`Dua halaman, sampul terpisah`), sides(3)], null, ...TONE.map(([k, t]) => [tick(tone === k, t), () => { tone = k; pref.set('tone', k); dye(); }]), null, [tr`Layar penuh (F11)`, full]]); };
export async function full() { if (document.fullscreenElement) return document.exitFullscreen(); if (!S.cur) return; setTool('text'); before = S.cur.zoom; try { await document.documentElement.requestFullscreen(); toast(tr`Tekan Esc untuk keluar. Panah kiri dan kanan untuk pindah halaman.`); } catch { /* ditolak sistem */ } }
document.addEventListener('fullscreenchange', () => { const yes = !!document.fullscreenElement; document.body.classList.toggle('full', yes); if (S.cur) { const n = S.cur.page; setZoom(yes ? 'page' : before || 'width'); setTimeout(() => goTo(n), 80); } });
addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]') || e.target.matches('input,textarea,select')) return; if (e.key === 'F11') { e.preventDefault(); return full(); } if (!document.fullscreenElement || !S.cur) return;
  const d = S.cur, step = spread.v > 1 ? 2 : 1, k = { ArrowRight: step, PageDown: step, ' ': step, ArrowDown: step, ArrowLeft: -step, PageUp: -step, ArrowUp: -step }[e.key]; if (k) { e.preventDefault(); goTo(d.page + k); } else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); goTo(e.key === 'Home' ? 1 : d.pages.length); }
});
