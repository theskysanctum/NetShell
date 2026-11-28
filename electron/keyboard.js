'use strict'

// The on-screen keyboard: a controller-navigable key grid that types into whatever window has
// focus. It follows the PS3 XMB keyboard: a
// large staggered key grid, a text preview with a caret above it, and a hint line. The window never
// takes focus (focusable: false, shown inactive), ignores the mouse, and every key goes out through
// SendInput, so it works system-wide instead of only inside NetShell.
//
// Controls: D-pad moves, A types the selected key, X is backspace, Y is space, R3 is
// shift (tap for one key, double-tap to lock), the right stick moves the window around, and B closes
// it. Select/Back + Y opens it from anywhere, and so does Ctrl+Alt+K.

const path = require('node:path')
const { BrowserWindow, ipcMain, screen } = require('electron')

const gamepad = require('./gamepad')
const sendinput = require('./sendinput')
const ui = require('./ui')

const PAD_MS = 16
const NAV_FIRST_MS = 400 // a held D-pad direction waits this long before repeating
const NAV_REPEAT_MS = 120
const MOVE_DEADZONE = 0.2
const MOVE_PER_TICK = 14 // the right stick's window movement, px per tick at full deflection
const WIDTH = 880
const HEIGHT = 520

const BUTTON = { A: 0, B: 1, X: 2, Y: 3, BACK: 4, R3: 8, UP: 11, DOWN: 12, LEFT: 13, RIGHT: 14 }
const DIRECTIONS = [
  [BUTTON.UP, 'up'],
  [BUTTON.DOWN, 'down'],
  [BUTTON.LEFT, 'left'],
  [BUTTON.RIGHT, 'right'],
]

const runtime = {
  win: null,
  open: false,
  timer: null,
  beforeOpen: () => {},
  lastButtons: [],
  nav: null, // the direction being repeated, and when it next fires
  navAt: 0,
  nintendo: null, // whether the hint labels need Nintendo's swapped face buttons
}

function isOpen() {
  return runtime.open
}

function sendAction(action) {
  if (runtime.win && !runtime.win.isDestroyed()) runtime.win.webContents.send('keyboard:action', action)
}

function sendHint(nintendo) {
  if (runtime.win && !runtime.win.isDestroyed()) runtime.win.webContents.send('keyboard:hint', Boolean(nintendo))
}

function frame() {
  const { scale, area } = ui.metrics()
  const margin = Math.round(24 * scale)
  const width = Math.max(320, Math.min(Math.round(WIDTH * scale), area.width - margin * 2))
  const height = Math.max(260, Math.min(Math.round(HEIGHT * scale), area.height - margin * 2))
  return {
    x: Math.round(area.x + Math.max(0, (area.width - width) / 2)),
    y: Math.round(area.y + Math.max(0, (area.height - height) / 2)),
    width,
    height,
  }
}

function create() {
  const initial = frame()
  runtime.win = new BrowserWindow({
    ...initial,
    width: initial.width,
    height: initial.height,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    // Never takes focus from the window the text is going to, the way NetShell's WS_EX_NOACTIVATE
    // keyboard does not.
    focusable: false,
    webPreferences: {
      preload: path.join(__dirname, 'keyboard-preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })
  // A controller drives it; a click would land in whatever is underneath, not on a key.
  runtime.win.setIgnoreMouseEvents(true)
  runtime.win.loadFile(path.join(__dirname, '..', 'src', 'keyboard', 'index.html'))
  runtime.win.on('closed', () => {
    runtime.win = null
    runtime.open = false
  })
}

function open() {
  if (runtime.open) return
  if (!runtime.win) create()
  runtime.open = true
  runtime.nav = null
  runtime.nintendo = null
  // The launcher's own overlay is the focused window while it is up; putting it away first means
  // the text goes to the app that was in front before.
  runtime.beforeOpen()

  runtime.win.setBounds(frame())
  const show = () => {
    if (!runtime.win || runtime.win.isDestroyed()) return
    sendAction('reset')
    sendHint(false)
    runtime.win.showInactive()
    runtime.win.setAlwaysOnTop(true, 'screen-saver')
    settle()
  }
  if (runtime.win.webContents.isLoading()) runtime.win.webContents.once('did-finish-load', show)
  else show()
}

// Windows can drop the bounds a hidden, frameless window was given and show it at the top left
// instead. Re-applying the frame once it is on screen — and once more a moment later — settles it
// in the middle of the display, where the controller expects to find it.
function settle() {
  if (!runtime.win || runtime.win.isDestroyed()) return
  const area = frame()
  const place = (height) => {
    if (!runtime.win || runtime.win.isDestroyed()) return
    runtime.win.setBounds({ ...area, height })
  }
  // A transparent window keeps the surface it was first drawn on until it is resized, so the frame
  // is applied and then nudged by a pixel and back: that relayout is what moves the painted content
  // to where the window actually is, instead of leaving it at the top left of the screen.
  place(area.height)
  setTimeout(() => place(area.height + 1), 60)
  setTimeout(() => place(area.height), 140)
}

function close() {
  runtime.open = false
  runtime.nav = null
  if (runtime.win && !runtime.win.isDestroyed()) runtime.win.hide()
}

function toggle() {
  if (runtime.open) close()
  else open()
}

// The right stick drags the window, with a radial deadzone so a resting stick leaves it alone.
function relayoutKeyboard() {
  if (!runtime.open || !runtime.win || runtime.win.isDestroyed()) return
  runtime.win.setBounds(frame())
}

function moveWindow(axes) {
  if (!runtime.win || runtime.win.isDestroyed()) return
  const x = Number(axes[2]) / 32767
  const y = Number(axes[3]) / 32767
  const travel = Math.hypot(x, y)
  if (travel < MOVE_DEADZONE) return
  const scale = Math.min(1, (travel - MOVE_DEADZONE) / (1 - MOVE_DEADZONE)) / travel
  const step = Math.round(MOVE_PER_TICK * ui.metrics().scale)
  const dx = Math.round(x * scale * step)
  const dy = Math.round(y * scale * step)
  if (!dx && !dy) return

  const bounds = runtime.win.getBounds()
  const area = screen.getPrimaryDisplay().workArea
  runtime.win.setBounds({
    x: Math.max(area.x, Math.min(area.x + area.width - bounds.width, bounds.x + dx)),
    y: Math.max(area.y, Math.min(area.y + area.height - bounds.height, bounds.y + dy)),
    width: bounds.width,
    height: bounds.height,
  })
}

function poll() {
  const sample = gamepad.read()
  const buttons = (sample && sample.buttons) || []
  const now = Date.now()
  const pressed = (button) => Boolean(buttons[button]) && !runtime.lastButtons[button]
  const nintendo = Boolean(sample && sample.nintendo)
  if (nintendo !== runtime.nintendo) {
    runtime.nintendo = nintendo
    sendHint(nintendo)
  }

  if (!runtime.open) {
    // Select/Back + Y opens it from anywhere. Y alone would fire all the time, so it needs the
    // other button held with it.
    if (buttons[BUTTON.Y] && buttons[BUTTON.BACK] && !runtime.lastButtons[BUTTON.Y]) open()
    runtime.lastButtons = buttons
    return
  }

  const held = DIRECTIONS.find(([button]) => buttons[button])
  if (held) {
    if (runtime.nav !== held[1]) {
      runtime.nav = held[1]
      runtime.navAt = now + NAV_FIRST_MS
      sendAction(held[1])
    } else if (now >= runtime.navAt) {
      runtime.navAt = now + NAV_REPEAT_MS
      sendAction(held[1])
    }
  } else {
    runtime.nav = null
  }

  if (pressed(BUTTON.A)) sendAction('accept')
  if (pressed(BUTTON.X)) sendAction('backspace')
  if (pressed(BUTTON.Y)) sendAction('space')
  if (pressed(BUTTON.R3)) sendAction('shift')
  if (pressed(BUTTON.B)) close()

  if (sample && Array.isArray(sample.axes)) moveWindow(sample.axes)
  runtime.lastButtons = buttons
}

function start(options) {
  if (runtime.timer) return
  runtime.beforeOpen = (options && options.beforeOpen) || (() => {})
  const fromKeyboard = (event) =>
    Boolean(runtime.win && !runtime.win.isDestroyed() && event.sender === runtime.win.webContents)

  ipcMain.on('keyboard:type', (event, text) => {
    if (fromKeyboard(event)) sendinput.typeText(String(text))
  })
  ipcMain.on('keyboard:key', (event, vk) => {
    if (fromKeyboard(event)) sendinput.pressOnce(Number(vk))
  })
  ipcMain.on('keyboard:combo', (event, vk, modifiers) => {
    if (!fromKeyboard(event)) return
    sendinput.press(Number(vk), Array.isArray(modifiers) ? modifiers.map(Number) : [])
  })
  ipcMain.on('keyboard:close', (event) => {
    if (fromKeyboard(event)) close()
  })
  screen.on('display-metrics-changed', relayoutKeyboard)
  screen.on('display-added', relayoutKeyboard)
  screen.on('display-removed', relayoutKeyboard)
  runtime.timer = setInterval(poll, PAD_MS)
}

function stop() {
  if (runtime.timer) {
    clearInterval(runtime.timer)
    runtime.timer = null
  }
  runtime.open = false
  if (runtime.win && !runtime.win.isDestroyed()) runtime.win.destroy()
  runtime.win = null
}

module.exports = { start, stop, toggle, isOpen }
