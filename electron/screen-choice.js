'use strict'

// Which display NetShell lives on. Windows' taskbar is hidden on its own primary display; the shell's
// windows follow the display picked in Settings → Display, so a television can be the screen that is
// used without moving Windows' primary display around.

const { screen, BrowserWindow } = require('electron')

let chosen = ''

function set(id) {
  chosen = String(id || '')
}

function displays() {
  return screen.getAllDisplays()
}

function display() {
  const list = displays()
  return list.find((entry) => String(entry.id) === chosen) || screen.getPrimaryDisplay()
}

function workArea() {
  return display().workArea
}

function bounds() {
  return display().bounds
}

// What Settings → Display lists: the displays Electron can actually draw on, with a stable id.
function choices() {
  const current = String(display().id)
  return displays().map((entry, index) => ({
    id: String(entry.id),
    label: entry.label || `Display ${index + 1}`,
    primary: String(screen.getPrimaryDisplay().id) === String(entry.id),
    current: String(entry.id) === current,
    width: entry.bounds.width,
    height: entry.bounds.height,
    scale: entry.scaleFactor,
  }))
}

// Windows are moved as one set when the chosen display changes or a monitor is plugged in.
function relayoutAll(overlay) {
  const area = bounds()
  if (overlay && !overlay.isDestroyed()) {
    overlay.setBounds(area)
  }
  for (const win of BrowserWindow.getAllWindows()) {
    if (win.isDestroyed() || win === overlay) continue
    // Small panels place themselves from their own frame functions on the next show; moving the
    // full-screen launcher is the part that matters here. A bar or menu that is open is asked to
    // place itself by its own module.
    win.emit('netshell:display-changed')
  }
}

module.exports = { set, display, displays, workArea, bounds, choices, relayoutAll }
