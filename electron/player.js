'use strict'

// The Media Center's player: a full-screen window with the film in it, driven by the pad.
//
// The window takes the focus, so the pad that drives it is read here and nowhere else while it is
// up: A plays and pauses, left and right seek ten seconds, up and down change the volume, and B
// closes. A window that is closed any other way — Alt+F4, the taskbar — reports the same thing.

const path = require('node:path')
const { BrowserWindow, ipcMain, screen } = require('electron')

const gamepad = require('./gamepad')
const screenChoice = require('./screen-choice')

const POLL_MS = 16
const SEEK_SECONDS = 10
const VOLUME_STEP = 0.1
const SEEK_REPEAT_MS = 220
const VOLUME_REPEAT_MS = 140
const BUTTON = { A: 0, B: 1, UP: 11, DOWN: 12, LEFT: 13, RIGHT: 14 }

const runtime = {
  win: null,
  file: '',
  timer: null,
  lastButtons: [],
  held: { direction: '', since: 0, last: 0 },
}

function isOpen() {
  return Boolean(runtime.win && !runtime.win.isDestroyed() && runtime.win.isVisible())
}

function send(channel, payload) {
  if (runtime.win && !runtime.win.isDestroyed()) runtime.win.webContents.send(channel, payload)
}

function frame() {
  const area = screenChoice.bounds()
  return { x: area.x, y: area.y, width: area.width, height: area.height }
}

function startPolling() {
  if (runtime.timer) return
  runtime.lastButtons = []
  runtime.timer = setInterval(poll, POLL_MS)
}

function stopPolling() {
  if (runtime.timer) {
    clearInterval(runtime.timer)
    runtime.timer = null
  }
  runtime.held = { direction: '', since: 0, last: 0 }
}

function press(action) {
  send('player:action', action)
}

function poll() {
  const sample = gamepad.read()
  if (!sample) {
    runtime.lastButtons = []
    return
  }
  const buttons = sample.buttons || []
  const down = (index) => Boolean(buttons[index])
  const pressed = (index) => down(index) && !runtime.lastButtons[index]
  const now = Date.now()

  if (pressed(BUTTON.A)) press('toggle')
  if (pressed(BUTTON.B)) close()

  let direction = ''
  if (down(BUTTON.LEFT)) direction = 'left'
  else if (down(BUTTON.RIGHT)) direction = 'right'
  else if (down(BUTTON.UP)) direction = 'up'
  else if (down(BUTTON.DOWN)) direction = 'down'
  if (direction !== runtime.held.direction) {
    runtime.held = { direction, since: now, last: now }
    if (direction) step(direction)
  } else if (direction) {
    const wait = direction === 'up' || direction === 'down' ? VOLUME_REPEAT_MS : SEEK_REPEAT_MS
    if (now - runtime.held.since >= wait && now - runtime.held.last >= wait) {
      runtime.held.last = now
      step(direction)
    }
  }
  runtime.lastButtons = buttons
}

function step(direction) {
  if (direction === 'left') press('seek-back')
  else if (direction === 'right') press('seek-forward')
  else if (direction === 'up') press('volume-up')
  else if (direction === 'down') press('volume-down')
}

/** Opens the player on a file, or closes it when the file is the one already playing. */
function open(file) {
  const target = String(file || '')
  if (!target) return { ok: false, error: 'No film to play.' }
  if (isOpen()) {
    runtime.file = target
    send('player:open', target)
    runtime.win.focus()
    return { ok: true, file: target }
  }
  const bounds = frame()
  runtime.file = target
  runtime.win = new BrowserWindow({
    ...bounds,
    show: false,
    frame: false,
    backgroundColor: '#000000',
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    title: 'NetShell media',
    webPreferences: {
      preload: path.join(__dirname, 'player-preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })
  runtime.win.setAlwaysOnTop(true, 'screen-saver')
  runtime.win.loadFile(path.join(__dirname, '..', 'src', 'player', 'index.html'))
  runtime.win.once('ready-to-show', () => {
    if (!runtime.win || runtime.win.isDestroyed()) return
    runtime.win.setBounds(frame())
    runtime.win.show()
    runtime.win.focus()
    send('player:open', runtime.file)
    startPolling()
  })
  runtime.win.on('closed', () => {
    stopPolling()
    runtime.win = null
    runtime.file = ''
  })
  return { ok: true, file: target }
}

function close() {
  stopPolling()
  if (runtime.win && !runtime.win.isDestroyed()) runtime.win.destroy()
  runtime.win = null
  runtime.file = ''
  return { ok: true, open: false }
}

function start() {
  ipcMain.on('player:close', (event) => {
    if (runtime.win && !runtime.win.isDestroyed() && event.sender === runtime.win.webContents) close()
  })
}

module.exports = { open, close, start, isOpen }
