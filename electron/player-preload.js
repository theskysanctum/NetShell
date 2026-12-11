'use strict'

const { contextBridge, ipcRenderer } = require('electron')

// The player page's whole surface: the film to open, the pad's actions, and the way out.
contextBridge.exposeInMainWorld('player', {
  onOpen: (callback) => ipcRenderer.on('player:open', (_event, file) => callback(String(file))),
  onAction: (callback) => ipcRenderer.on('player:action', (_event, action) => callback(String(action))),
  close: () => ipcRenderer.send('player:close'),
  prefs: () => ipcRenderer.invoke('shell:prefs'),
})
