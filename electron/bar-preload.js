'use strict'

const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('netshellBar', {
  onWindows: (callback) => {
    ipcRenderer.on('bar:windows', (_event, payload) => callback(payload))
  },
  prefs: () => ipcRenderer.invoke('shell:prefs'),
  onPrefs: (callback) => ipcRenderer.on('shell:prefs-changed', (_event, prefs) => callback(prefs)),
  launcher: () => ipcRenderer.invoke('bar:launcher'),
  settings: (section) => ipcRenderer.invoke('bar:settings', section),
  statusPanel: (kind) => ipcRenderer.invoke('bar:status-panel', kind),
  statusMenu: (kind, point) => ipcRenderer.invoke('bar:status-menu', kind, point),
  onStatusActive: (callback) => ipcRenderer.on('bar:status-active', (_event, kind) => callback(kind)),
  onStatusPaused: (callback) => ipcRenderer.on('bar:status-paused', (_event, paused) => callback(paused)),
  network: () => ipcRenderer.invoke('shell:system-status'),
  audioLevel: () => ipcRenderer.invoke('shell:audio-level'),
  battery: () => ipcRenderer.invoke('shell:battery'),
  setAudioVolume: (value) => ipcRenderer.invoke('shell:audio-volume', 0, value),
  setAudioMute: (mute) => ipcRenderer.invoke('shell:audio-mute', 0, mute),
  tray: () => ipcRenderer.invoke('bar:tray'),
  onTray: (callback) => ipcRenderer.on('bar:tray', (_event, icons) => callback(icons)),
  trayClick: (id, button) => ipcRenderer.invoke('bar:tray-click', id, button),
  press: (key) => ipcRenderer.invoke('bar:press', key),
  close: (key) => ipcRenderer.invoke('bar:close', key),
  navBack: () => ipcRenderer.invoke('bar:nav-back'),
  navForward: () => ipcRenderer.invoke('bar:nav-forward'),
})
