// Kata sandi: mengunci salinan PDF dengan AES-256, dan membuka kunci PDF yang kata sandinya diketahui pengguna.
import { tr, $, el, toast, modal, field, stem } from './ui.js';
import { S, on, commit, bytesOf, isLocked } from './reader.js';
import { PDFDocument, openSource, pagesOf } from './core.js';
const pass = id => { const i = el('input'); i.type = 'password'; i.id = id; i.autocomplete = 'new-password'; i.maxLength = 100; return i; };
const ALL = { printing: 'highResolution', modifying: true, copying: true, annotating: true, fillingForms: true, contentAccessibility: true, documentAssembly: true };
export async function encrypt(bytes, word) { const d = await PDFDocument.load(bytes, { updateMetadata: false }); await d.encrypt({ userPassword: word, ownerPassword: word, permissions: ALL }); return d.save(); }
async function lock(d) {
  const a = pass('pw1'), b = pass('pw2'), bad = el('p', 'small bad'); let word = null; bad.setAttribute('role', 'alert'); bad.hidden = true;
  const ok = () => { const say = a.value.length < 4 ? tr`Kata sandi minimal 4 karakter.` : a.value !== b.value ? tr`Kedua kata sandi belum sama.` : ''; bad.textContent = say; bad.hidden = !say; if (!say) { word = a.value; bad.closest('dialog').close(); } };
  await modal(tr`Kunci PDF`, [tr`Salinan PDF ini hanya bisa dibuka dengan kata sandi. Catat baik-baik: kalau lupa, file itu tidak bisa dibuka lagi, termasuk oleh PinaPDF.`, field(tr`Kata sandi`, a), field(tr`Ulangi kata sandi`, b), bad], [[tr`Batal`, null], [tr`Simpan PDF terkunci`, ok, 'main']]); if (!word) return;
  try { const r = await window.pinapdf.saveAs(tr`${stem(d.name)} (terkunci).pdf`, await encrypt(await bytesOf(d), word), d.path); if (r) toast(tr`${r.name} tersimpan.`, tr`Buka folder`, () => window.pinapdf.reveal()); } catch (x) { console.warn(x); toast(tr`PDF ini gagal dikunci.`); }
}
// Kamus kunci dan tabel lama ikut tersimpan sebagai objek biasa, lalu filenya masih dianggap terkunci saat dibuka lagi
function sweep(c) {
  const { PDFName, PDFDict } = window.PDFLib, latin = new TextDecoder('latin1');
  for (const [ref, o] of c.enumerateIndirectObjects()) {
    const D = o instanceof PDFDict ? o : o.dict, get = k => D instanceof PDFDict ? String(D.get(PDFName.of(k))) : '';
    if (/^\/(XRef|ObjStm)$/.test(get('Type')) || (get('Filter') === '/Standard' && D.has(PDFName.of('O'))) || (o.data instanceof Uint8Array && /\/Type\s*\/XRef/.test(latin.decode(o.data)))) c.delete(ref);
  }
  delete c.trailerInfo.Encrypt;
}
async function unlock(d) {
  const made = new Map(); for (const P of d.pages) { const s = P.src; if (!s.locked || made.has(s)) continue;
    if (!s.password) return modal(tr`Tidak bisa dibuka kuncinya`, tr`Pembuat PDF ini membatasi perubahan, dan filenya terbuka tanpa kata sandi. Minta file aslinya ke pembuatnya.`, [[tr`Mengerti`, 1, 'main']]);
    try { const doc = await PDFDocument.load(s.bytes, { password: s.password, updateMetadata: false }); sweep(doc.context); made.set(s, await openSource(await doc.save())); } catch (x) { console.warn(x); return toast(tr`Kunci PDF ini tidak bisa dibuka.`); } }
  const pages = d.pages.map(P => made.has(P.src) ? { ...pagesOf(made.get(P.src))[P.i], rot: P.rot } : P); commit(d, pages, d.page); label(); toast(tr`Kunci dibuka, dan PDF ini sekarang bisa diubah. Simpan supaya kata sandinya hilang dari file.`);
}
const label = () => { const on1 = !!S.cur && isLocked(S.cur); $('lockT').textContent = on1 ? tr`Buka kunci` : tr`Kunci PDF`; }; on.show.push(label); on.pages.push(label);
$('bLock').onclick = () => { const d = S.cur; on.flush.forEach(f => f()); return isLocked(d) ? unlock(d) : lock(d); };
