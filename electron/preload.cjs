const { contextBridge, ipcRenderer, webUtils } = require('electron');
contextBridge.exposeInMainWorld('pinapdf', {
  onFiles: fn => { ipcRenderer.on('files', (_e, req) => fn(req)); ipcRenderer.send('ready'); },
  read: file => ipcRenderer.invoke('read', file),
  save: (name, bytes, source) => ipcRenderer.invoke('save', name, bytes, source),
  reveal: () => ipcRenderer.send('reveal'),
  pathOf: file => webUtils.getPathForFile(file)
});
