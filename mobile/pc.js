// Pengganti jembatan Windows (preload.cjs): menyimpan, membagikan, dan mencetak lewat Android (PinaNative), atau mengunduh bila dibuka di browser.
import { toast } from './engine/ui.js';
import { host } from './engine/reader.js';
const api = window.pinapdf, N = window.PinaNative, down = N ? null : window.claude?.use?.('downloads').catch(() => null), mem = {}, key = k => 'pinapdf:' + k;
const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
export const info = N ? JSON.parse(N.info()) : { versi: '1.0.0', play: false, demo: true };
export async function zip(files) { if (!window.JSZip) await script('lib/jszip.min.js'); const z = new window.JSZip(); for (const f of files) z.file(f.name, f.bytes); return z.generateAsync({ type: 'uint8array' }); }
const wait = new Map(); window.dariAndroid = (jenis, isi) => { if (jenis === 'selesai') { wait.get(isi.id)?.(isi.ok); wait.delete(isi.id); } else dispatchEvent(new CustomEvent('android:' + jenis, { detail: isi })); };
const MIME = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', zip: 'application/zip', txt: 'text/plain', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' };
async function send(name, bytes, what, size = [0, 0]) { // jembatan Android hanya menerima teks, jadi isinya dikirim sepotong-sepotong
  const id = N.mulai(name, MIME[name.split('.').pop().toLowerCase()] || 'application/octet-stream'), PART = 768 * 1024; for (let i = 0; i < bytes.length; i += PART) { const p = bytes.subarray(i, i + PART); let s = ''; for (let k = 0; k < p.length; k += 32768) s += String.fromCharCode(...p.subarray(k, k + 32768)); if (!N.potong(id, btoa(s))) { toast('Penyimpanan HP penuh, jadi file belum tersimpan.'); return false; } if (i && !(i / PART % 4)) await new Promise(r => setTimeout(r)); }
  return new Promise(ok => { wait.set(id, ok); N.selesai(id, what, Math.round(size[0]), Math.round(size[1])); });
}
export async function keep(name, bytes) { // benar-benar menulis file ke perangkat
  if (N) return send(name, bytes, 'simpan'); const data = new Blob([bytes], { type: MIME[name.split('.').pop()] || 'application/octet-stream' }); if (self === top && !window.claude) { const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = name; a.click(); return true; }
  const s = await down; if (!s) { toast('Menyimpan tidak tersedia di tampilan ini. Di aplikasinya, file masuk ke folder pilihan Anda.'); return false; } try { await s.save({ filename: name, data }); return true; } catch { toast('File belum tersimpan.'); return false; }
}
export const share = (name, bytes) => N ? send(name, bytes, 'bagi') : toast('Di aplikasi aslinya, menu berbagi Android terbuka: WhatsApp, email, Drive, dan lainnya.');
export const print = (name, bytes, size) => send(name, bytes, 'cetak', size);
export const copy = async s => { if (N) return N.salin(s); await navigator.clipboard.writeText(s); };
export const visit = url => N ? N.buka(url) : window.open(url, '_blank', 'noopener');
Object.assign(api, {
  version: info.versi, grant: async () => null, settings: async () => ({}), remember() {}, toPdf: async () => null, reveal() {}, revealFile() { toast('File ada di daftar Beranda.'); },
  async saveAs(name, bytes, _near, extras = []) { host.ready(name, bytes, extras); return null; }, // hasilnya ditawarkan di lembar bawah: Simpan, Buka, Bagikan
  async saveMany(files) { host.ready(`${files[0].name.replace(/( - [^-]*)?\.[^.]+$/, '')}.zip`, await zip(files), [], files); return 0; },
  async load(k) { try { return localStorage.getItem(key(k)) ?? mem[k] ?? null; } catch { return mem[k] ?? null; } }, async store(k, v) { mem[k] = v; try { v == null ? localStorage.removeItem(key(k)) : localStorage.setItem(key(k), v); } catch { /* penuh */ } },
  async htmlToPdf(h) { return (await import('./html-pdf.js')).htmlToPdf(h); }, async copyImage() {}
});
