'use strict'

const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('netshellConfirm', {
  prefs: () => ipcRenderer.invoke('shell:prefs'),
  answer: (close) => ipcRenderer.send('confirm:answer', Boolean(close)),
})
