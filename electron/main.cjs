const { app, BrowserWindow, Menu, dialog, ipcMain, net, protocol, shell } = require('electron');
const fs = require('node:fs'), path = require('node:path'), { pathToFileURL } = require('node:url');

const ROOT = path.join(__dirname, '..', 'renderer');
const granted = new Set(); // hanya file yang dibuka pengguna yang boleh dibaca jendela
let win = null, ready = false, waiting = [], lastSaved = null;

// PinaPDF.exe a.pdf              -> buka di pembaca
// PinaPDF.exe --combine a.jpg    -> masukkan ke Gabung file
// PinaPDF.exe --list daftar.txt  -> sama, daftar path ditulis PinaPDF-Combine.exe (menu klik kanan)
function request(argv) {
  const args = argv.slice(app.isPackaged ? 1 : 2);
  const at = args.indexOf('--list');
  if (at >= 0 && args[at + 1]) {
    const list = path.resolve(args[at + 1]);
    try {
      const files = fs.readFileSync(list, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean);
      if (/^pinapdf-.*\.list$/.test(path.basename(list))) fs.rmSync(list, { force: true });
      return { mode: 'join', files };
    } catch { return { mode: 'join', files: [] }; }
  }
  const files = args.filter(a => !a.startsWith('-')).map(a => path.resolve(a)).filter(f => { try { return fs.statSync(f).isFile(); } catch { return false; } });
  return { mode: args.includes('--combine') ? 'join' : files.length ? 'read' : '', files };
}
function deliver(req) {
  if (!req?.mode) return;
  req.files.forEach(f => granted.add(f));
  ready ? win.webContents.send('files', req) : waiting.push(req);
}

// Di sebagian driver kartu grafis, jendela tampil hitam. Aplikasi ini cukup digambar oleh CPU.
app.disableHardwareAcceleration();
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
    protocol.handle('app', req => {
      const file = path.normalize(path.join(ROOT, decodeURIComponent(new URL(req.url).pathname)));
      return file.startsWith(ROOT + path.sep) ? net.fetch(pathToFileURL(file).href) : new Response('', { status: 404 });
    });
    Menu.setApplicationMenu(null);
    win = new BrowserWindow({
      width: 1200, height: 800, minWidth: 480, minHeight: 420, show: false, backgroundColor: '#dededa',
      icon: path.join(__dirname, 'icon.png'),
      webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false }
    });
    win.once('ready-to-show', () => win.show());
    win.on('closed', () => { win = null; });
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', e => e.preventDefault());
    deliver(first);
    win.loadURL('app://pinapdf/index.html');
  });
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
ipcMain.handle('save', async (_e, name, bytes, source) => {
  const dir = source && fs.existsSync(path.dirname(source)) ? path.dirname(source) : app.getPath('documents');
  const r = await dialog.showSaveDialog(win, { defaultPath: freeName(dir, path.basename(name)), filters: [{ name: 'PDF', extensions: ['pdf'] }] });
  if (r.canceled || !r.filePath) return null;
  await fs.promises.writeFile(r.filePath, bytes);
  lastSaved = r.filePath; return path.basename(r.filePath);
});
ipcMain.on('reveal', () => { if (lastSaved) shell.showItemInFolder(lastSaved); });
