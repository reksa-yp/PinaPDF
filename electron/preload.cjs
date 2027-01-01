const { contextBridge, ipcRenderer: ipc, webUtils } = require('electron');
contextBridge.exposeInMainWorld('pinapdf', {
  onFiles: fn => { ipc.on('files', (_e, req) => fn(req)); ipc.send('ready'); },
  onCloseRequest: fn => ipc.on('close-request', () => fn()),
  closeNow: () => ipc.send('close-now'),
  dirty: n => ipc.send('dirty', n),
  grant: file => { const p = webUtils.getPathForFile(file); ipc.send('grant', p); return p; },
  remember: file => ipc.send('remember', file),
  read: file => ipc.invoke('read', file),
  reopen: file => ipc.invoke('reopen', file),
  last: () => ipc.invoke('last'),
  saveAs: (name, bytes, source, extras) => ipc.invoke('saveAs', name, bytes, source, extras),
  saveTo: (file, bytes) => ipc.invoke('saveTo', file, bytes),
  saveMany: (files, source) => ipc.invoke('saveMany', files, source),
  reveal: () => ipc.send('reveal'),
  load: name => ipc.invoke('load', name),
  store: (name, text) => ipc.invoke('store', name, text),
  copyImage: png => ipc.invoke('copyImage', png),
  printers: () => ipc.invoke('printers'),
  print: options => ipc.invoke('print', options)
});
