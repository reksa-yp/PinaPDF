// Pengganti jembatan Windows (preload.cjs): menyimpan file, menyimpan data, dan mengubah HTML ke PDF di HP.
import { toast } from './engine/ui.js';
import { host } from './engine/reader.js';
const api = window.pinapdf, down = window.claude?.use?.('downloads').catch(() => null), mem = {}, key = k => 'pinapdf:' + k;
const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
export async function zip(files) { if (!window.JSZip) await script('lib/jszip.min.js'); const z = new window.JSZip(); for (const f of files) z.file(f.name, f.bytes); return z.generateAsync({ type: 'uint8array' }); }
export async function keep(name, bytes) { // benar-benar menulis file ke perangkat
  const data = new Blob([bytes], { type: /\.pdf$/i.test(name) ? 'application/pdf' : 'application/octet-stream' }); if (self === top && !window.claude) { const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = name; a.click(); return true; }
  const s = await down; if (!s) { toast('Menyimpan tidak tersedia di tampilan ini. Di aplikasinya, file masuk ke folder pilihan Anda.'); return false; } try { await s.save({ filename: name, data }); return true; } catch { toast('File belum tersimpan.'); return false; }
}
Object.assign(api, {
  version: '1.5.0', grant: async () => null, settings: async () => ({}), remember() {}, toPdf: async () => null, reveal() {}, revealFile() { toast('File ada di daftar Beranda.'); },
  async saveAs(name, bytes, _near, extras = []) { host.ready(name, bytes, extras); return null; }, // hasilnya ditawarkan di lembar bawah: Simpan, Buka, Bagikan
  async saveMany(files) { host.ready(`${files[0].name.replace(/( - [^-]*)?\.[^.]+$/, '')}.zip`, await zip(files), [], files); return 0; },
  async load(k) { try { return localStorage.getItem(key(k)) ?? mem[k] ?? null; } catch { return mem[k] ?? null; } }, async store(k, v) { mem[k] = v; try { v == null ? localStorage.removeItem(key(k)) : localStorage.setItem(key(k), v); } catch { /* penuh */ } },
  async htmlToPdf(h) { return (await import('./html-pdf.js')).htmlToPdf(h); }, async copyImage() {}
});
