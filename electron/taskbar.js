'use strict'

const koffi = require('koffi')
const { screen } = require('electron')
const trayHost = require('./tray')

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

// A window can claim its strip of the screen the way the real taskbar does: the shell then takes
// that strip out of the work area, so maximised windows stop at its edge instead of running under
// it. ABM_NEW registers, QUERYPOS lets the shell adjust the rectangle, SETPOS commits it.
const ABM_NEW = 0x00000000
const ABM_REMOVE = 0x00000001
const ABM_QUERYPOS = 0x00000002
const ABM_SETPOS = 0x00000003
const APPBAR_CALLBACK = 0x0401 // WM_APP+1; the shell posts this, Electron ignores it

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
let reserved = null // the window whose strip is taken out of the work area

function load() {
  if (api) return api
  const shell32 = koffi.load('shell32.dll')
  const user32 = koffi.load('user32.dll')
  api = {
    bar: user32.func('uint64 FindWindowA(const char *className, const char *windowName)'),
    message: shell32.func('int64 SHAppBarMessage(uint32 message, _Inout_ APPBARDATA *data)'),
    visible: user32.func('int IsWindowVisible(uint64 hWnd)'),
    show: user32.func('int ShowWindow(uint64 hWnd, int command)'),
  }
  return api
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
  try {
    const { message, visible, show } = load()
    // NetShell hosts a second Shell_TrayWnd for the systray. Only Explorer's real one is touched.
    const hWnd = trayHost.explorerTray()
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
  } catch {
    // A shell that refuses is left alone; the next refresh tries again.
  }
}

function takeOver() {
  try {
    const { message } = load()
    const hWnd = trayHost.explorerTray()
    if (!hWnd) return
    const data = blank()
    data.hWnd = hWnd
    const flags = Number(message(ABM_GETSTATE, data))
    if (restoreTo === null) restoreTo = flags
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

// Claims the bottom strip for a window and returns the rectangle the shell settled on, in the
// same units Electron uses for window bounds.
function reserve(hWnd, heightDip) {
  try {
    const { message } = load()
    const display = screen.getPrimaryDisplay()
    const scale = display.scaleFactor || 1
    const left = Math.round(display.bounds.x * scale)
    const bottom = Math.round((display.bounds.y + display.bounds.height) * scale)

    if (reserved !== hWnd) {
      const join = blank()
      join.hWnd = hWnd
      join.uCallbackMessage = APPBAR_CALLBACK
      if (!Number(message(ABM_NEW, join))) return null
      reserved = hWnd
    }

    const place = blank()
    place.hWnd = hWnd
    place.uEdge = ABE_BOTTOM
    const strip = {
      left,
      top: bottom - Math.round(heightDip * scale),
      right: left + Math.round(display.bounds.width * scale),
      bottom,
    }
    place.rc = { ...strip }
    message(ABM_QUERYPOS, place)
    message(ABM_SETPOS, place)
    // The shell shrinks the requested rectangle to keep clear of another bar — Windows' own taskbar
    // briefly keeps its strip around a fullscreen app, for one — and still snaps this one to the
    // edge. Asking again once the strip is committed gives the rectangle actually settled on, so
    // the window is not left floating above the edge it reserved.
    if (place.rc.top > strip.top) {
      place.rc = { ...strip }
      message(ABM_QUERYPOS, place)
    }

    return {
      x: Math.round(place.rc.left / scale),
      y: Math.round(place.rc.top / scale),
      width: Math.round((place.rc.right - place.rc.left) / scale),
      height: Math.round((place.rc.bottom - place.rc.top) / scale),
    }
  } catch (error) {
    console.warn(`Taskbar: could not reserve space (${String((error && error.message) || error)})`)
    return null
  }
}

function releaseReservation() {
  if (reserved === null) return
  try {
    const { message } = load()
    const data = blank()
    data.hWnd = reserved
    message(ABM_REMOVE, data)
  } catch {
    // The shell drops the reservation when the window goes away.
  } finally {
    reserved = null
  }
}

function reserving() {
  return reserved !== null
}

function release() {
  if (restoreTo === null) return
  try {
    const { message, show } = load()
    const hWnd = trayHost.explorerTray()
    if (hWnd) {
      show(hWnd, SW_SHOW)
      const data = blank()
      data.hWnd = hWnd
      data.lParam = restoreTo
      message(ABM_SETSTATE, data)
    }
  } catch {
    // The shell keeps its current state; this is not worth failing a quit over.
  } finally {
    restoreTo = null
  }
}

module.exports = { takeOver, release, ensureHidden, reserve, releaseReservation, reserving }
