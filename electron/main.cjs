const { app, BrowserWindow, Menu, clipboard, dialog, ipcMain, nativeImage, net, protocol, session, shell } = require('electron');
const legacy = require('./legacy.cjs');
const { execFileSync, execFile } = require('node:child_process');
const { createHash, randomUUID } = require('node:crypto');
const fs = require('node:fs'), path = require('node:path'), { pathToFileURL } = require('node:url');

const ROOT = path.join(__dirname, '..', 'renderer');
const granted = new Set(); // hanya file yang dibuka pengguna yang boleh dibaca jendela
let win = null, ready = false, waiting = [], lastSaved = null, dirty = 0, lang = 'en';

// PinaPDF.exe a.pdf              -> buka di pembaca
// PinaPDF.exe --combine a.jpg    -> masukkan ke Gabung file
// PinaPDF.exe --printed a.pdf    -> hasil cetak dari printer PinaPDF, dibuka sebagai file baru
// PinaPDF.exe --list daftar.txt  -> sama, daftar path ditulis PinaPDF-Combine.exe (menu klik kanan)
function request(argv) {
  const args = argv.slice(app.isPackaged ? 1 : 2);
  const at = args.indexOf('--list'), target = args.includes('--compress') ? 'comp' : 'join';
  if (at >= 0 && args[at + 1]) {
    const list = path.resolve(args[at + 1]);
    try {
      const files = fs.readFileSync(list, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean);
      if (/^pinapdf-.*\.list$/.test(path.basename(list))) fs.rmSync(list, { force: true });
      return { mode: target, files };
    } catch { return { mode: target, files: [] }; }
  }
  const files = args.filter(a => !a.startsWith('-')).map(a => path.resolve(a)).filter(f => { try { return fs.statSync(f).isFile(); } catch { return false; } });
  return { mode: args.includes('--printed') ? 'print' : args.includes('--compress') ? 'comp' : args.includes('--combine') ? 'join' : files.length ? 'read' : '', files };
}
function deliver(req) {
  if (!req?.mode) return;
  req.files.forEach(f => granted.add(f));
  ready ? win.webContents.send('files', req) : waiting.push(req);
}

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
const first = request(process.argv);
if (!app.requestSingleInstanceLock(first)) app.quit();
else {
  app.on('second-instance', (_e, _argv, _cwd, req) => {
    if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); }
    deliver(req);
  });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(() => {
    const find = url => { const file = path.normalize(path.join(ROOT, decodeURIComponent(new URL(url).pathname))); return file.startsWith(ROOT + path.sep) ? file : null; };
    if (legacy.old) legacy.serve('app', find);
    else protocol.handle('app', req => { const file = find(req.url); return file ? net.fetch(pathToFileURL(file).href) : new Response('', { status: 404 }); });
    session.defaultSession.setSpellCheckerLanguages([]); session.defaultSession.setSpellCheckerEnabled(false); // jangan mengunduh kamus dari internet
    Menu.setApplicationMenu(null); lang = readLang();
    createWindow(); deliver(first); startUpdates();
  });
}

const OLD_WINDOWS = process.platform === 'win32' && parseInt(require('node:os').release()) < 10;
function createWindow() {
  win = new BrowserWindow({
    width: 1200, height: 800, minWidth: 480, minHeight: 420, show: false, backgroundColor: '#102f5e', ...(OLD_WINDOWS ? {} : { titleBarStyle: 'hidden', titleBarOverlay: { color: '#102f5e', symbolColor: '#ffffff', height: 42 } }), // Windows 7 dan 8 memakai bingkai bawaannya
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false, additionalArguments: ['--pina-lang=' + lang, '--pina-version=' + app.getVersion()] }
  });
  win.once('ready-to-show', () => win.show());
  win.on('close', e => { if (dirty) { e.preventDefault(); win.webContents.send('close-request'); } });
  win.webContents.on('render-process-gone', () => { dirty = 0; });
  const self = win; win.on('closed', () => { if (win === self) win = null; });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.loadURL('app://pinapdf/index.html');
}

ipcMain.on('ready', () => { ready = true; for (const r of waiting.splice(0)) win.webContents.send('files', r); });
ipcMain.handle('read', async (_e, file) => {
  if (!granted.has(file)) throw new Error('File tidak diizinkan');
  return fs.promises.readFile(file);
});
function freeName(dir, name) { // Gabungan.pdf, Gabungan (2).pdf, ...
  const { name: base, ext } = path.parse(name); let out = path.join(dir, name);
  for (let n = 2; fs.existsSync(out); n++) out = path.join(dir, `${base} (${n})${ext}`);
  return out;
}
const say = (id, en) => lang === 'id' ? id : en;
const KINDS = { pdf: () => 'PDF', jpg: () => say('Gambar JPG', 'JPG image'), xlsx: () => say('Buku kerja Excel', 'Excel workbook'), png: () => say('Gambar PNG', 'PNG image'), docx: () => say('Dokumen Word', 'Word document'), pptx: () => say('Presentasi PowerPoint', 'PowerPoint presentation'), txt: () => say('Teks', 'Text') };
async function writeSafe(file, bytes) { // tulis ke file sementara dulu supaya file lama tidak rusak bila gagal di tengah jalan
  const tmp = `${file}.${process.pid}.tmp`;
  try { await fs.promises.writeFile(tmp, bytes); await fs.promises.rename(tmp, file); } catch (e) { await fs.promises.rm(tmp, { force: true }); throw e; }
  lastSaved = file;
}
const near = source => source && fs.existsSync(path.dirname(source)) ? path.dirname(source) : app.getPath('documents');
ipcMain.handle('saveAs', async (_e, name, bytes, source, extras = []) => {
  const ext = path.extname(name).slice(1);
  const r = await dialog.showSaveDialog(win, { defaultPath: freeName(near(source), path.basename(name)), filters: [{ name: KINDS[ext]?.() || ext, extensions: [ext] }] });
  if (r.canceled || !r.filePath) return null;
  await writeSafe(r.filePath, bytes); granted.add(r.filePath);
  if (extras.length) { const dir = freeName(path.dirname(r.filePath), path.parse(r.filePath).name + say(' - gambar', ' - images')); fs.mkdirSync(dir); for (const x of extras) fs.writeFileSync(path.join(dir, path.basename(x.name)), x.bytes); }
  if (ext === 'pdf') remember(r.filePath);
  return { path: r.filePath, name: path.basename(r.filePath) };
});
ipcMain.handle('saveTo', async (_e, file, bytes) => {
  if (!granted.has(file) || path.extname(file).toLowerCase() !== '.pdf') throw new Error('File tidak diizinkan');
  await writeSafe(file, bytes);
});
ipcMain.handle('saveMany', async (_e, files, source) => {
  const r = await dialog.showOpenDialog(win, { title: say('Pilih folder', 'Choose a folder'), defaultPath: near(source), properties: ['openDirectory', 'createDirectory'] });
  if (r.canceled || !r.filePaths[0]) return 0;
  for (const f of files) await writeSafe(freeName(r.filePaths[0], path.basename(f.name)), f.bytes);
  return files.length;
});

// Data aplikasi: catatan, tanda tangan, dan riwayat file yang pernah dibuka
const dataFile = name => path.join(app.getPath('userData'), { notes: 'catatan.json', signature: 'tanda-tangan.txt', recent: 'riwayat.json', settings: 'pengaturan.json' }[name]);
const loadData = name => { try { return fs.readFileSync(dataFile(name), 'utf8'); } catch { return null; } };
const recent = () => { try { return JSON.parse(loadData('recent')) || []; } catch { return []; } };
function remember(file) { if (granted.has(file)) fs.writeFileSync(dataFile('recent'), JSON.stringify([file, ...recent().filter(f => f !== file)].slice(0, 500))); }
ipcMain.handle('load', (_e, name) => ['notes', 'signature'].includes(name) ? loadData(name) : null);
ipcMain.handle('store', async (_e, name, text) => {
  if (!['notes', 'signature'].includes(name)) return;
  const keep = lastSaved; if (text == null) await fs.promises.rm(dataFile(name), { force: true }); else await writeSafe(dataFile(name), text); lastSaved = keep;
});
ipcMain.on('grant', (_e, file) => { if (file) granted.add(file); }); // hanya dari File asli, lihat preload
ipcMain.on('remember', (_e, file) => remember(file));
ipcMain.handle('recent', () => recent().slice(0, 30).filter(f => fs.existsSync(f)).slice(0, 5).map(f => ({ path: f, name: path.basename(f), dir: path.basename(path.dirname(f)) })));

// Pengaturan. Bahasa dipilih di installer dan disimpan di registry, supaya menu klik kanan ikut berubah.
const REG = 'HKCU\\Software\\PinaPDF', VERB = 'HKCU\\Software\\Classes\\*\\shell\\PinaPDF.', onWin = () => process.platform === 'win32' && app.isPackaged;
const settings = () => { try { return JSON.parse(loadData('settings')) || {}; } catch { return {}; } };
function readLang() {
  if (onWin()) try { const m = execFileSync('reg', ['query', REG, '/v', 'Language'], { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }).match(/REG_SZ\s+(\w+)/); if (m) return m[1] === 'id' ? 'id' : 'en'; } catch { /* belum ada */ }
  return settings().lang === 'id' ? 'id' : 'en';
}
// Donasi dikonfirmasi lewat server kecil (folder server/). Kode dibuat dari ID mesin yang sudah di-hash, jadi tetap sama setelah pasang ulang.
const DONATION = app.isPackaged ? require('./config.json').donationServer : process.env.PINAPDF_DONATION ?? require('./config.json').donationServer;
function donationCode() {
  const s = settings(); if (s.code) return s.code; let seed = randomUUID();
  if (process.platform === 'win32') try { const m = execFileSync('reg', ['query', 'HKLM\\SOFTWARE\\Microsoft\\Cryptography', '/v', 'MachineGuid', '/reg:64'], { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }).match(/REG_SZ\s+(\S+)/); if (m) seed = m[1]; } catch { /* pakai acak */ }
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', c = [...createHash('sha256').update('PinaPDF donasi ' + seed).digest()].slice(0, 8).map(b => abc[b % 32]).join(''), code = `PINA-${c.slice(0, 4)}-${c.slice(4)}`;
  fs.writeFileSync(dataFile('settings'), JSON.stringify({ ...s, code })); return code;
}
ipcMain.handle('donation', () => DONATION ? { code: donationCode() } : null);
ipcMain.handle('donationCheck', async () => { // true, false, atau null bila server tidak bisa dihubungi
  if (!DONATION) return null;
  try { const r = await legacy.request(`${DONATION}/cek?kode=${donationCode()}`, { signal: AbortSignal.timeout(8000) }); if (!r.ok) return null; const ok = (await r.json()).ok === true; if (ok && !settings().donated) fs.writeFileSync(dataFile('settings'), JSON.stringify({ ...settings(), donated: true })); return ok; } catch { return null; }
});
ipcMain.handle('copyText', (_e, t) => clipboard.writeText(String(t).slice(0, 200)));
ipcMain.handle('settings', () => ({ user: require('node:os').userInfo().username, donated: !!settings().donated, printerAsked: !!settings().printerAsked, updated: process.argv.includes('--updated'), seen: settings().seen || '', old: fs.existsSync(dataFile('settings')) }));
ipcMain.handle('setting', async (_e, key, value) => {
  if (key !== 'lang' && key !== 'printerAsked' && key !== 'seen' && (key !== 'donated' || DONATION)) return; const keep = lastSaved; await writeSafe(dataFile('settings'), JSON.stringify({ ...settings(), [key]: value })); lastSaved = keep;
  if (key === 'lang') { lang = value === 'id' ? 'id' : 'en'; if (onWin()) { execFile('reg', ['add', REG, '/v', 'Language', '/d', lang, '/f'], { windowsHide: true }, () => {}); for (const [v, t] of [['Combine', say('Combine dengan PinaPDF', 'Combine with PinaPDF')], ['Compress', say('Kompres dengan PinaPDF', 'Compress with PinaPDF')]]) execFile('reg', ['query', VERB + v], { windowsHide: true }, e => { if (!e) execFile('reg', ['add', VERB + v, '/ve', '/d', t, '/f'], { windowsHide: true }, () => {}); }); } }
});
ipcMain.on('reload', () => { ready = false; const o = win; createWindow(); o.destroy(); });
ipcMain.on('saweria', () => shell.openExternal('https://saweria.co/reksayp'));
ipcMain.on('web', () => shell.openExternal('https://asker.hdt-bersama.web.id/'));
ipcMain.handle('feedback', async (_e, f) => { // 'ok', 'limit', atau 'error'
  if (!DONATION) return 'error'; try { const r = await legacy.request(`${DONATION}/saran`, { method: 'POST', body: JSON.stringify({ jenis: f.jenis, pesan: f.pesan, kontak: f.kontak, versi: `${app.getVersion()} (${lang})` }), signal: AbortSignal.timeout(12000) }); return r.ok ? 'ok' : r.status === 429 ? 'limit' : 'error'; } catch { return 'error'; }
});

// Word, Excel, dan PowerPoint ke PDF: Microsoft Office, lalu LibreOffice. Bila keduanya tidak ada, halaman memakai mesin bawaan (office.js).
const helper = () => path.join(path.dirname(app.getPath('exe')), 'PinaPDF-Combine.exe'), exec = (f, a, o) => new Promise(r => execFile(f, a, { windowsHide: true, ...o }, e => r(e ? (typeof e.code === 'number' ? e.code : -1) : 0)));
function libre() { const l = process.platform === 'win32' ? ['ProgramFiles', 'ProgramFiles(x86)', 'ProgramW6432'].map(k => process.env[k] && path.join(process.env[k], 'LibreOffice', 'program', 'soffice.exe')) : ['/usr/bin/soffice']; return process.env.PINAPDF_OFFICE === 'none' && !app.isPackaged ? null : l.find(f => f && fs.existsSync(f)); }
const OFFICE = /^(docx?|rtf|odt|xlsx?|ods|pptx?|odp)$/;
ipcMain.handle('toPdf', async (_e, name, bytes) => { // { bytes, by } atau null
  const ext = path.extname(String(name)).slice(1).toLowerCase(); if (!OFFICE.test(ext)) return null; const dir = await fs.promises.mkdtemp(path.join(app.getPath('temp'), 'pinapdf-')), from = path.join(dir, 'dokumen.' + ext), to = path.join(dir, 'dokumen.pdf');
  try {
    await fs.promises.writeFile(from, bytes); const got = async by => { try { const b = await fs.promises.readFile(to); return b.length > 100 ? { bytes: b, by } : null; } catch { return null; } };
    if (onWin() && await exec(helper(), ['--office', from, to], { timeout: 120000 }) === 0) { const r = await got('office'); if (r) return r; }
    const so = libre(); if (so) { await exec(so, ['--headless', '--norestore', '--nolockcheck', '-env:UserInstallation=' + pathToFileURL(path.join(dir, 'profil')).href, '--convert-to', 'pdf', '--outdir', dir, from], { timeout: 180000 }); return got('libre'); } return null;
  } catch { return null; } finally { fs.promises.rm(dir, { recursive: true, force: true, maxRetries: 5 }).catch(() => {}); }
});
ipcMain.handle('htmlToPdf', async (_e, html) => { // jendela tersembunyi tanpa skrip dan tanpa akses internet
  const dir = await fs.promises.mkdtemp(path.join(app.getPath('temp'), 'pinapdf-')), file = path.join(dir, 'cetak.html'), url = pathToFileURL(file).href, ses = session.fromPartition('cetak'); await fs.promises.writeFile(file, String(html)); ses.webRequest.onBeforeRequest((d, cb) => cb({ cancel: !(/^(data|blob):/.test(d.url) || d.url.startsWith(pathToFileURL(app.getPath('temp')).href) && /\/cetak\.html$/.test(d.url)) }));
  const w = new BrowserWindow({ show: false, webPreferences: { session: ses, javascript: false, sandbox: true, contextIsolation: true, nodeIntegration: false } });
  try { await w.loadURL(url); return await w.webContents.printToPDF({ preferCSSPageSize: true, printBackground: true }); } finally { w.destroy(); fs.promises.rm(dir, { recursive: true, force: true }).catch(() => {}); }
});

// Printer virtual "PinaPDF", lihat helper/Printer.cs
const printed = f => path.dirname(f) === path.join(process.env.LOCALAPPDATA || '', 'PinaPDF', 'printed');
ipcMain.on('printed', (_e, file) => { if (granted.has(file) && printed(file)) fs.promises.rm(file, { force: true }).catch(() => {}); });
ipcMain.handle('printer', async () => !onWin() || OLD_WINDOWS ? 'no' : await exec('reg', ['query', REG, '/v', 'Printer']) === 0 ? 'on' : 'off');
ipcMain.handle('printerSet', async (_e, want) => { // { code, why }: 0 berhasil, 1 gagal, 2 izin admin ditolak
  if (!onWin() || OLD_WINDOWS) return { code: 1 }; const code = await exec(helper(), want ? ['--printer-on', app.getPath('exe')] : ['--printer-off'], { timeout: 180000 });
  let why = ''; if (code === 1) try { why = (await fs.promises.readFile(path.join(process.env.LOCALAPPDATA, 'PinaPDF', 'printer', 'gagal.txt'), 'utf8')).replace(/^\uFEFF/, '').trim().slice(0, 600); } catch { /* tidak ada keterangan */ } return { code, why };
});

// Update dari GitHub Releases. Diunduh hanya bila pengguna setuju.
let updater = null, token = null, offered = null;
function notesOf(n) { // catatan rilis berisi daftar Inggris, lalu daftar di bawah judul "Bahasa Indonesia"
  const all = Array.isArray(n) ? n.map(x => x.note).join('\n') : String(n || ''), [en, id] = all.split(/<h\d[^>]*>(?:\s|<[^h][^>]*>)*Bahasa Indonesia[\s\S]*?<\/h\d>/), part = lang === 'id' && id ? id : en, li = part.match(/<li[\s\S]*?<\/li>/g); return linesOf(li ? li.join('\n') : part);
}
const linesOf = s => s.replace(/<\/(li|p|h\d)>|<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').split('\n').map(l => l.replace(/^[\s*#-]+/, '').trim()).filter(Boolean).slice(0, 12);
async function check() {
  if (!updater) return 'none'; try { const r = await updater.checkForUpdates(); if (!r?.isUpdateAvailable) return 'none'; offered = r.updateInfo.version; win?.webContents.send('update', { version: offered, notes: notesOf(r.updateInfo.releaseNotes), current: app.getVersion() }); return 'found'; } catch { return 'error'; }
}
function startUpdates() {
  if (!app.isPackaged || updater) return; updater = require('electron-updater').autoUpdater; updater.autoDownload = false; updater.autoInstallOnAppQuit = false; updater.logger = null; updater.on('error', () => {});
  updater.on('download-progress', p => win?.webContents.send('progress', p.percent / 100)); setTimeout(check, 4000); setInterval(() => { if (!offered) check(); }, 6 * 3600e3);
}
ipcMain.handle('updateCheck', check);
ipcMain.handle('updateDownload', async () => { const { CancellationToken } = require('electron-updater'); token = new CancellationToken(); try { await updater.downloadUpdate(token); return true; } catch { return false; } });
ipcMain.on('updateCancel', () => token?.cancel());
ipcMain.on('updateInstall', () => { dirty = 0; setImmediate(() => updater.quitAndInstall(true, true)); });
ipcMain.handle('reopen', async (_e, file) => {
  if (!granted.has(file) && !recent().includes(file)) return null;
  try { const b = await fs.promises.readFile(file); granted.add(file); return b; } catch { return null; }
});
ipcMain.handle('copyImage', (_e, png) => clipboard.writeImage(nativeImage.createFromBuffer(Buffer.from(png))));
ipcMain.handle('printers', () => win.webContents.getPrintersAsync());
// Cetak: lembar dikirim sebagai gambar ke folder sementara, lalu dicetak helper/Print.cs lewat driver printernya.
const helps = () => onWin() && fs.existsSync(helper()), ask = (args, timeout = 60000) => new Promise(r => execFile(helper(), args, { windowsHide: true, timeout, maxBuffer: 4e6 }, (e, out) => { let data = null; try { data = JSON.parse(out); } catch { /* tanpa keterangan */ } r({ code: e ? (typeof e.code === 'number' ? e.code : -1) : 0, data }); }));
const printTmp = path.join(app.getPath('temp'), 'pinapdf-cetak-' + process.pid), propsOf = name => path.join(printTmp, createHash('sha1').update(String(name)).digest('hex') + '.bin'); app.on('quit', () => { try { fs.rmSync(printTmp, { recursive: true, force: true }); } catch { /* masih dipakai */ } });
ipcMain.handle('printInfo', async (_e, name) => { if (!helps()) return null; fs.mkdirSync(printTmp, { recursive: true }); const r = await ask(['--print-info', String(name), propsOf(name)]); return r.code === 0 ? r.data : null; });
ipcMain.handle('printProps', async (_e, name) => { if (!helps()) return null; fs.mkdirSync(printTmp, { recursive: true }); const b = win.getNativeWindowHandle(), r = await ask(['--print-props', String(name), propsOf(name), String(b.length >= 8 ? b.readBigUInt64LE() : b.readUInt32LE())], 30 * 60e3); return r.code === 0 ? r.data : r.code === 2 ? 'batal' : null; });
const jobs = new Map(); ipcMain.handle('printStart', async () => { fs.mkdirSync(printTmp, { recursive: true }); const dir = await fs.promises.mkdtemp(path.join(printTmp, 'tugas-')), id = randomUUID(); jobs.set(id, { dir, n: 0 }); return id; });
ipcMain.handle('printSheet', async (_e, id, bytes) => { const j = jobs.get(id); await fs.promises.writeFile(path.join(j.dir, String(j.n++).padStart(5, '0') + '.jpg'), bytes); });
ipcMain.handle('printStop', async (_e, id) => { const j = jobs.get(id); jobs.delete(id); if (j) await fs.promises.rm(j.dir, { recursive: true, force: true }).catch(() => {}); });
ipcMain.handle('printGo', async (_e, id, o) => { // { ok, why }
  const j = jobs.get(id); if (!j || !o.sheets.length || o.sheets.length !== j.n) return { ok: false }; const files = o.sheets.map((_, i) => path.join(j.dir, String(i).padStart(5, '0') + '.jpg')), flat = s => String(s).replace(/[\t\r\n]/g, ' ');
  try { return await sendJob(j, o, files, flat); } finally { jobs.delete(id); fs.promises.rm(j.dir, { recursive: true, force: true }).catch(() => {}); }
});
async function sendJob(j, o, files, flat) {
  if (helps()) {
    const saved = propsOf(o.printer), lines = ['printer\t' + flat(o.printer), 'name\t' + flat(o.name), 'copies\t' + Math.max(1, Math.min(999, o.copies | 0)), 'collate\t' + (o.collate ? 1 : 0), 'gray\t' + (o.gray ? 1 : 0), 'duplex\t' + flat(o.duplex), ...(fs.existsSync(saved) ? ['saved\t' + saved] : []), ...(process.env.PINAPDF_PRINT_FILE ? ['file\t' + process.env.PINAPDF_PRINT_FILE] : []), ...o.sheets.map((s, i) => ['sheet', files[i], s.kind | 0, Math.round(s.w), Math.round(s.h), s.land ? 1 : 0, s.auto ? 1 : 0].join('\t'))];
    const file = path.join(j.dir, 'tugas.txt'); await fs.promises.writeFile(file, lines.join('\r\n')); const r = await ask(['--print', file], 60 * 60e3); return { ok: r.code === 0, why: r.data?.error };
  }
  const html = path.join(j.dir, 'cetak.html'), s = o.sheets[0]; await fs.promises.writeFile(html, '<style>@page{margin:0}body{margin:0}img{display:block;width:100vw;height:100vh;object-fit:contain;break-after:page}</style>' + files.map(f => `<img src="${path.basename(f)}">`).join('')); // selain Windows
  const w = new BrowserWindow({ show: false, webPreferences: { javascript: false, sandbox: true } }); try { await w.loadFile(html); return await new Promise(done => w.webContents.print({ silent: true, printBackground: true, margins: { marginType: 'none' }, deviceName: String(o.printer), landscape: !!s.land, color: !o.gray, copies: o.copies, pageSize: { width: Math.round(s.w * 254), height: Math.round(s.h * 254) } }, (ok, why) => done({ ok, why }))); } finally { w.destroy(); }
}
ipcMain.on('dirty', (_e, n) => { dirty = n; });
ipcMain.on('close-now', () => { dirty = 0; win.close(); });
ipcMain.on('revealFile', (_e, f) => { if (granted.has(f)) shell.showItemInFolder(f); });
ipcMain.on('reveal', () => { if (lastSaved) shell.showItemInFolder(lastSaved); });
