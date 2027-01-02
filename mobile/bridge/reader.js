// Jembatan: modul fitur dari versi Windows (renderer/js) memanggil fungsi ini, dan app.js yang mengisinya lewat host.
import { toast, tr, pref } from './ui.js';
import { openSource, build, viewport } from './core.js';
export const S = { docs: [], cur: null }, on = { show: [], paint: [], pages: [], flush: [] }, host = {}, settle = { f: null }, spread = { v: pref.get('spread', 1) };
export const isLocked = d => d.pages.some(P => P.src.locked);
export function editable(d = S.cur) { if (!d) return false; if (isLocked(d)) { toast(tr`PDF ini dikunci, jadi hanya bisa dibaca.`, tr`Buka kunci`, () => document.getElementById('bLock').click()); return false; } return true; }
export async function loadSource(name, bytes) { let stop = false; try { return await openSource(bytes, async w => { const p = await host.askPass(name)(w); stop = p == null; return p; }); } catch { if (!stop) toast(tr`${name} tidak bisa dibuka. File mungkin rusak atau bukan PDF.`); return null; } }
export const commit = (d, pages, page) => host.commit(d, pages, page), setPage = (d, i, o) => host.commit(d, d.pages.with(i, { ...d.pages[i], ...o }));
export const viewOf = e => viewport(S.cur.pages[e.dataset.i], e.clientWidth / viewport(S.cur.pages[e.dataset.i], 1).width);
export const goTo = n => host.goTo(n), repaint = () => host.repaint(), save = d => host.save(d), openBytes = (name, bytes) => host.openBytes(name, bytes);
export async function bytesOf(d) { return isLocked(d) ? d.pages[0].src.bytes : build(d.pages); }
export async function openAny(name, bytes) { const { isOffice, officeToPdf, pdfName, simpleNote } = await import('./office.js'); if (!isOffice(name)) return openBytes(name, bytes); const pdf = await officeToPdf(name, bytes); if (!pdf) return null; const d = await openBytes(pdfName(name), pdf); if (d) toast([tr`${name} sudah menjadi PDF. Simpan untuk menyimpannya.`, simpleNote()].filter(Boolean).join(' ')); return d; }
export const reopen = (path, page) => host.reopen(path, page);
