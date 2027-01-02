// Bantuan: tombol cepat, kotak saran, dan tentang aplikasi.
import { tr, el, btn, toast, modal, field, select, pref } from './ui.js';
const api = window.pinapdf; let draft = pref.get('saran', { jenis: 'saran', pesan: '', kontak: '' }); const keep = () => pref.set('saran', draft);
function keys() {
  const t = el('dl'); for (const [k, v] of [['Ctrl O', tr`Buka file`], ['Ctrl S', tr`Simpan`], ['F12', tr`Simpan sebagai`], ['Ctrl P', tr`Cetak`], ['Ctrl Shift P', tr`Cetak banyak file`], ['F11', tr`Layar penuh`], ['Ctrl W', tr`Tutup tab`], ['Ctrl Z, Ctrl Y', tr`Urungkan, ulangi`], ['Ctrl F', tr`Cari teks`], ['Ctrl + / - / 0', tr`Perbesar, perkecil, selebar layar`], [tr`Ctrl roda mouse`, tr`Zoom di posisi kursor`], ['Esc', tr`Kembali ke pilih teks`], [tr`Ctrl klik, Shift klik`, tr`Pilih beberapa thumbnail`], ['Ctrl A / X / C / V / D', tr`Di thumbnail: semua, potong, salin, tempel, gandakan`], ['Delete', tr`Di thumbnail: hapus halaman. Di Edit: hapus yang dipilih`], [tr`Shift saat menarik`, tr`Di Edit: garis lurus, ukuran gambar bebas, putar per 15 derajat`]]) t.append(el('dt', '', k), el('dd', '', v)); return t;
}
function feedback() {
  const box = el('div', 'say'), kind = select([['saran', tr`Saran`], ['masalah', tr`Ada masalah`]], draft.jenis), msg = el('textarea'), who = el('input'), state = el('p', 'small state'), send = btn(tr`Kirim`, go, 'main'); msg.rows = 5; msg.maxLength = 2000; msg.value = draft.pesan; msg.id = 'sayMsg'; who.maxLength = 120; who.value = draft.kontak; who.placeholder = tr`Email atau WhatsApp`; state.setAttribute('role', 'status');
  const upd = () => { draft = { jenis: kind.value, pesan: msg.value, kontak: who.value }; keep(); msg.placeholder = kind.value === 'masalah' ? tr`Apa yang Anda lakukan, dan apa yang terjadi?` : tr`Fitur atau perbaikan apa yang Anda inginkan?`; send.disabled = msg.value.trim().length < 3; }; kind.onchange = msg.oninput = who.oninput = upd; upd();
  async function go() {
    send.disabled = true; state.textContent = tr`Mengirim…`; const r = await api.feedback({ ...draft, pesan: draft.pesan.trim() });
    if (r === 'ok') { msg.value = ''; upd(); state.textContent = tr`Terkirim. Terima kasih atas masukannya!`; } else { send.disabled = false; state.textContent = r === 'limit' ? tr`Anda sudah mengirim beberapa pesan. Coba lagi satu jam lagi.` : tr`Belum terkirim. Cek koneksi internet, lalu coba lagi. Tulisan Anda tetap tersimpan.`; }
  }
  const foot = el('div', 'sayfoot'); foot.append(state, send); box.append(field(tr`Jenis`, kind), field(tr`Pesan`, msg), field(tr`Kontak, kalau ingin dibalas (boleh kosong)`, who), el('p', 'small', tr`Yang dikirim hanya isian ini dan versi aplikasi. File Anda tidak ikut terkirim.`), foot); return box;
}
function about({ support, checkUpdate }, close) {
  const d = el('div', 'about'), im = el('img'), t = el('dl'), web = btn('asker.hdt-bersama.web.id', () => api.web(), 'link'), row = el('div', 'bar2'); im.src = 'img/pina.png'; im.alt = ''; const head = el('div', 'abhead'), h = el('div'); h.append(el('h3', '', 'PinaPDF'), el('p', '', tr`Baca, edit, gabung, dan kompres PDF. Gratis.`)); head.append(im, h);
  const add = (k, v) => { const e = el('dd'); e.append(v); t.append(el('dt', '', k), e); }; add(tr`Versi`, api.version); add(tr`Pembuat`, 'ASKER'); add(tr`Web`, web); add(tr`Hak cipta`, '© 2027 ASKER');
  row.append(btn(tr`Periksa update`, () => { close(); checkUpdate(); }, 'line'), btn(tr`Dukung pengembang`, () => { close(); support(); }, 'line')); d.append(head, t, el('p', 'small', tr`PinaPDF memakai Electron, PDF.js, pdf-lib, Tesseract, docx, docx-preview, ExcelJS, PptxGenJS, JSZip, serta font Onest dan Gabarito, sesuai lisensi masing-masing.`), row); return d;
}
export function help(tab, actions) {
  const wrap = el('div', 'help'), nav = el('div', 'htabs'), body = el('div', 'hbody'); nav.setAttribute('role', 'tablist'); const close = () => wrap.closest('dialog').close(), T = [['keys', tr`Tombol cepat`, keys], ['say', tr`Kotak saran`, feedback], ['about', tr`Tentang`, () => about(actions, close)]];
  const open = id => { for (const b of nav.children) b.setAttribute('aria-selected', b.dataset.t === id); body.replaceChildren(T.find(x => x[0] === id)[2]()); if (id === 'say') body.querySelector('textarea').focus(); }; for (const [id, name] of T) { const b = btn(name, () => open(id)); b.dataset.t = id; b.setAttribute('role', 'tab'); nav.append(b); }
  wrap.append(nav, body); modal(tr`Bantuan`, wrap, [[tr`Tutup`, 1]], { wide: true }); open(tab || 'keys');
}
