// Daftar file di HP: salinan kerja disimpan di penyimpanan aplikasi (IndexedDB), jadi tetap ada setelah aplikasi ditutup. File aslinya tidak diubah.
const ask = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
let db; const open = () => db ??= new Promise((ok, no) => { const r = indexedDB.open('pinapdf', 1); r.onupgradeneeded = () => { r.result.createObjectStore('isi'); r.result.createObjectStore('daftar', { keyPath: 'id' }); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const use = async (names, mode, f) => { const t = (await open()).transaction(names, mode), out = f(...names.map(n => t.objectStore(n))); await new Promise((ok, no) => { t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); }); return out; };
export const on = !!window.PinaNative; // demo di browser tidak menyimpan apa pun
export const list = async () => on ? (await (await use(['daftar'], 'readonly', s => ask(s.getAll())))).sort((a, b) => b.when - a.when) : [];
export const bytes = async id => await (await use(['isi'], 'readonly', s => ask(s.get(id))));
export const put = (info, data) => on ? use(data ? ['daftar', 'isi'] : ['daftar'], 'readwrite', (d, i) => { d.put(info); if (data) i.put(data, info.id); }) : null;
export const drop = id => on ? use(['daftar', 'isi'], 'readwrite', (d, i) => { d.delete(id); i.delete(id); }) : null;
if (on) navigator.storage?.persist?.().catch(() => {});
