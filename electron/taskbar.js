'use strict'

const fs = require('node:fs')
const path = require('node:path')
const koffi = require('koffi')
const { app, screen } = require('electron')
const { backupPath, readJsonSync, writeJsonSync } = require('./store-file')

// While NetShell runs Explorer's taskbar has its auto-hide trigger disabled and is hidden, so it
// cannot wake up over NetShell's bar. On quit the original flags and window state are restored.
// The shell's appbar messages do this live, without restarting Explorer: ABM_GETSTATE reads the
// flags, ABM_SETSTATE sets them.
const ABM_GETSTATE = 0x00000004
const ABM_SETSTATE = 0x0000000a
const ABM_GETTASKBARPOS = 0x00000005
const ABS_AUTOHIDE = 0x01
const ABE_BOTTOM = 3
const SW_HIDE = 0
const SW_SHOW = 5

// Explorer keeps its strip out of the work area even while its taskbar is hidden, so maximised
// windows stop above NetShell's bar and a strip of desktop shows when the bar slides away. Instead
// of claiming a strip of its own, the work area is widened to the whole display: no window has to
// resize, and the original area is put back when Explorer's bar returns.
const SPI_GETWORKAREA = 0x0030
const SPI_SETWORKAREA = 0x002f

const NS_RECT = koffi.struct('NS_RECT', {
  left: 'int32',
  top: 'int32',
  right: 'int32',
  bottom: 'int32',
})

const APPBARDATA = koffi.struct('APPBARDATA', {
  cbSize: 'uint32',
  // An HWND is just an address; keeping it as an integer avoids marshalling a pointer.
  hWnd: 'uint64',
  uCallbackMessage: 'uint32',
  uEdge: 'uint32',
  rc: NS_RECT,
  lParam: 'int64',
})

let api = null
let restoreTo = null // the taskbar's own flags, from before the launcher changed them
let announced = false
let restoreArea = null // the work area from before it was widened to the display
// Set by release(). A bar refresh already in flight can reach ensureHidden() after shutdown has
// restored Windows' taskbar; without this it would hide it again and write a fresh crash marker,
// which the next start would then "recover" from.
let stopped = false

// A crash cannot run release(), so the state that was there before the takeover is written beside
// the other NetShell stores. The next start puts it back before taking the taskbar again; otherwise
// the already-hidden state would be recorded as the user's own and auto-hide would stay off.
function statePath() {
  return path.join(app.getPath('userData'), 'taskbar-state.json')
}

function saveState() {
  try {
    writeJsonSync(statePath(), { restoreTo, restoreArea })
  } catch {
    // The next start can still read the taskbar as it finds it; this is only a safety net.
  }
}

function clearState() {
  // The crash marker is transient, unlike the other stores: its .bak copy must go with it, or the
  // next start reads the backup and "recovers" a taskbar that was in fact restored cleanly.
  for (const file of [statePath(), backupPath(statePath())]) {
    try {
      fs.unlinkSync(file)
    } catch {
      // that copy was not there
    }
  }
}

/** Puts back a taskbar left behind by a NetShell that did not reach will-quit. */
function recover() {
  if (restoreTo !== null || restoreArea !== null) return false
  try {
    const saved = readJsonSync(statePath())
    restoreTo = saved && saved.restoreTo !== undefined ? saved.restoreTo : null
    restoreArea = saved && saved.restoreArea ? saved.restoreArea : null
  } catch {
    return false
  }
  if (restoreTo === null && restoreArea === null) return false
  release()
  console.log('Taskbar: restored the state a previous run left behind')
  return true
}

function load() {
  if (api) return api
  const shell32 = koffi.load('shell32.dll')
  const user32 = koffi.load('user32.dll')
  api = {
    bar: user32.func('uint64 FindWindowA(const char *className, const char *windowName)'),
    message: shell32.func('int64 SHAppBarMessage(uint32 message, _Inout_ APPBARDATA *data)'),
    visible: user32.func('int IsWindowVisible(uint64 hWnd)'),
    show: user32.func('int ShowWindow(uint64 hWnd, int command)'),
    settings: user32.func('int SystemParametersInfoW(uint32 action, uint32 param, _Inout_ NS_RECT *rect, uint32 winIni)'),
  }
  return api
}

// Explorer's own taskbar window: the one whose flags are read and whose state is put back. NetShell
// no longer hosts a Shell_TrayWnd of its own, so the class name finds the real taskbar.
function explorerTray() {
  try {
    return load().bar('Shell_TrayWnd', null)
  } catch {
    return 0n
  }
}

function blank() {
  return {
    cbSize: koffi.sizeof(APPBARDATA),
    hWnd: 0n,
    uCallbackMessage: 0,
    uEdge: 0,
    rc: { left: 0, top: 0, right: 0, bottom: 0 },
    lParam: 0,
  }
}

// Hiding the window is not enough: with auto-hide still enabled, the shell reacts to a pointer at
// the bottom edge by briefly showing the taskbar over NetShell's bar. Turning the edge trigger off
// as well keeps it away, and release() restores the user's original setting.
function ensureHidden() {
  if (stopped) return
  try {
    const { message, visible, show } = load()
    const hWnd = explorerTray()
    if (!hWnd) return
    // A failed takeover has no original state to put back, so it must not change the setting.
    if (restoreTo !== null) {
      const state = blank()
      state.hWnd = hWnd
      const flags = Number(message(ABM_GETSTATE, state))
      if (flags & ABS_AUTOHIDE) {
        state.lParam = flags & ~ABS_AUTOHIDE
        message(ABM_SETSTATE, state)
      }
    }
    if (Number(visible(hWnd))) show(hWnd, SW_HIDE)
    widenWorkArea()
  } catch {
    // A shell that refuses is left alone; the next refresh tries again.
  }
}

// Apps read the work area when they maximise, so widening it needs no broadcast — and must not
// send one: Explorer answers WM_SETTINGCHANGE by claiming its strip again, which put the work area
// straight back. Widening only when it is narrower keeps this quiet on every poll.
function widenWorkArea() {
  const { settings } = load()
  const current = blank().rc
  if (!Number(settings(SPI_GETWORKAREA, 0, current, 0))) return
  const display = screen.getPrimaryDisplay()
  const scale = display.scaleFactor || 1
  const bounds = display.bounds
  const full = {
    left: Math.round(bounds.x * scale),
    top: Math.round(bounds.y * scale),
    right: Math.round((bounds.x + bounds.width) * scale),
    bottom: Math.round((bounds.y + bounds.height) * scale),
  }
  const same =
    current.left === full.left &&
    current.top === full.top &&
    current.right === full.right &&
    current.bottom === full.bottom
  if (same) return
  if (restoreArea === null) {
    restoreArea = { ...current }
    saveState()
  }
  settings(SPI_SETWORKAREA, 0, full, 0)
}

function takeOver() {
  try {
    // A marker from a killed run is settled first, so the flags read below are the user's own.
    // recover() releases, which stops further touches; taking over is what starts them again.
    recover()
    stopped = false
    const { message } = load()
    const hWnd = explorerTray()
    if (!hWnd) return
    const data = blank()
    data.hWnd = hWnd
    const flags = Number(message(ABM_GETSTATE, data))
    if (restoreTo === null) {
      restoreTo = flags
      saveState()
    }
    ensureHidden()
    if (!announced) {
      announced = true
      // Windows 11 only draws the taskbar along the bottom edge and offers no way to move it, so
      // the position is read and reported rather than forced; a bar that a shell tweaker has moved
      // is left where the user put it.
      const position = blank()
      position.hWnd = hWnd
      message(ABM_GETTASKBARPOS, position)
      const edge = ['left', 'top', 'right', 'bottom'][position.uEdge] || 'unknown'
      if (position.uEdge !== ABE_BOTTOM) {
        console.warn(`Taskbar: the bar is at the ${edge} edge; Windows 11 keeps it at the bottom`)
      }
      console.log('Taskbar: hidden while the launcher is open')
    }
  } catch (error) {
    console.warn(`Taskbar: takeover unavailable (${String((error && error.message) || error)})`)
  }
}

function release() {
  stopped = true
  if (restoreArea) {
    try {
      load().settings(SPI_SETWORKAREA, 0, restoreArea, 0)
    } catch {
      // The bar's strip is not worth failing a quit over.
    }
    restoreArea = null
  }
  if (restoreTo !== null) {
    try {
      const { message, show } = load()
      const hWnd = explorerTray()
      if (hWnd) {
        show(hWnd, SW_SHOW)
        const data = blank()
        data.hWnd = hWnd
        data.lParam = restoreTo
        message(ABM_SETSTATE, data)
      }
    } catch {
      // The shell keeps its current state; this is not worth failing a quit over.
    }
  }
  restoreTo = null
  clearState()
}

module.exports = { takeOver, release, recover, ensureHidden }
