// Tampilan baca: dua halaman berdampingan, latar halaman, dan layar penuh.
import { tr, $, pref, toast } from './ui.js';
import { S, on, layout, goTo, setZoom, spread } from './reader.js';
import { setTool, extra, dragOn } from './tools.js';
const box = $('pages'), TONE = [['tNormal', 'normal'], ['tNight', 'night'], ['tWarm', 'warm']]; let tone = pref.get('tone', 'normal'), before = null; const dye = () => { box.dataset.tone = tone; }; dye();
const light = () => { for (const k of [1, 2, 3]) $('v' + k).setAttribute('aria-pressed', spread.v === k); for (const [id, k] of TONE) $(id).setAttribute('aria-pressed', tone === k); }; light();
for (const k of [1, 2, 3]) $('v' + k).onclick = () => { spread.v = k; pref.set('spread', k); light(); layout(); }; for (const [id, k] of TONE) $(id).onclick = () => { tone = k; pref.set('tone', k); dye(); light(); }; $('bFull').onclick = () => full();
extra.tools.hand = e => { const x = e.clientX, y = e.clientY, l = box.scrollLeft, t = box.scrollTop, move = ev => { box.scrollLeft = l - ev.clientX + x; box.scrollTop = t - ev.clientY + y; }; dragOn(e, e.target.closest('.page'), move, () => {}); }; // tangan: geser halaman
export async function full() { if (document.fullscreenElement) return document.exitFullscreen(); if (!S.cur) return; setTool('text'); before = S.cur.zoom; try { await document.documentElement.requestFullscreen(); toast(tr`Tekan Esc untuk keluar. Panah kiri dan kanan untuk pindah halaman.`); } catch { /* ditolak sistem */ } }
document.addEventListener('fullscreenchange', () => { const yes = !!document.fullscreenElement; document.body.classList.toggle('full', yes); if (S.cur) { const n = S.cur.page; setZoom(yes ? 'page' : before || 'width'); setTimeout(() => goTo(n), 80); } });
addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]') || e.target.matches('input,textarea,select')) return; if (e.key === 'F11') { e.preventDefault(); return full(); } if (!document.fullscreenElement || !S.cur) return;
  const d = S.cur, step = spread.v > 1 ? 2 : 1, k = { ArrowRight: step, PageDown: step, ' ': step, ArrowDown: step, ArrowLeft: -step, PageUp: -step, ArrowUp: -step }[e.key]; if (k) { e.preventDefault(); goTo(d.page + k); } else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); goTo(e.key === 'Home' ? 1 : d.pages.length); }
});
