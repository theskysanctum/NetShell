'use strict'

// NetShell's notifications, ported from GridShell's ScreenshotToastWindow: a dark card in the
// top-right corner of the working area with the accent as a hairline, sliding in from the right
// while it fades up, gone again after a few seconds. It never takes the keyboard or the foreground
// — Notifications are not something to be interrupted by — and clicking one runs its action.
//
// One transparent window holds the cards, sized to exactly the stack they make, so nothing of the
// desktop behind is covered and no click is swallowed outside a card.

const path = require('node:path')
const { BrowserWindow, ipcMain, screen } = require('electron')
const ui = require('./ui')

const CARD_WIDTH = 300
const CARD_HEIGHT = 64
const GAP = 8
const MARGIN = 20
const VISIBLE_MS = 3000
const LEAVE_MS = 220
const MAX_CARDS = 3

let win = null
let cards = [] // { id, title, text, icon, action }
const timers = new Map()
const leaving = new Set()
let nextId = 1
let displayListeners = false

function stackHeight() {
  const { scale } = ui.metrics()
  const count = Math.max(1, cards.length)
  return count * Math.round(CARD_HEIGHT * scale) + (count - 1) * Math.round(GAP * scale)
}

function frame() {
  const { scale, area } = ui.metrics()
  const width = Math.round(CARD_WIDTH * scale)
  const height = stackHeight()
  const margin = Math.round(MARGIN * scale)
  return {
    width,
    height,
    // GridShell puts it at the top right of the working area: right edge less its width, 20 in.
    x: Math.round(area.x + area.width - width - margin),
    y: Math.round(area.y + margin),
  }
}

// Windows can drop the bounds a hidden, frameless window was given and show it at the top left
// instead, and it only settles once the window is really on screen. Re-applying the frame after the
// show — and once more a moment later — puts it where it belongs.
function settle() {
  if (!win || win.isDestroyed()) return
  const area = frame()
  const place = (height) => {
    if (!win || win.isDestroyed()) return
    win.setBounds({ ...area, height })
  }
  place(area.height)
  setTimeout(() => place(area.height + 1), 60)
  setTimeout(() => place(area.height), 140)
}

function push() {
  if (!win || win.isDestroyed()) return
  win.webContents.send(
    'toast:cards',
    cards.map((card) => ({ id: card.id, title: card.title, text: card.text, icon: card.icon })),
  )
}

function open() {
  if (win && !win.isDestroyed()) {
    if (!win.isVisible()) win.showInactive()
    return
  }
  const bounds = frame()
  win = new BrowserWindow({
    ...bounds,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    // A notification must never take the keyboard from what the user is doing.
    focusable: false,
    hasShadow: false,
    title: 'NetShell notification',
    webPreferences: {
      preload: path.join(__dirname, 'toast-preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })
  win.setAlwaysOnTop(true, 'screen-saver')
  win.loadFile(path.join(__dirname, '..', 'src', 'toast', 'index.html'))
  win.once('ready-to-show', () => {
    if (!win || win.isDestroyed()) return
    win.setBounds(frame())
    win.showInactive()
    settle()
    push()
  })
  win.on('closed', () => {
    win = null
  })
  if (!displayListeners) {
    displayListeners = true
    const relayout = () => {
      if (!win || win.isDestroyed()) return
      win.setBounds(frame())
    }
    screen.on('display-metrics-changed', relayout)
    screen.on('display-added', relayout)
    screen.on('display-removed', relayout)
  }
}

function remove(id) {
  const index = cards.findIndex((card) => card.id === id)
  if (index < 0) return
  cards.splice(index, 1)
  const timer = timers.get(id)
  if (timer) clearTimeout(timer)
  timers.delete(id)
  leaving.add(id)
  push()
  // The card fades out where it is first; the window only shrinks once that has played.
  setTimeout(() => {
    leaving.delete(id)
    if (!win || win.isDestroyed()) return
    if (!cards.length) {
      // Closed rather than hidden: a transparent window left behind would still swallow clicks in
      // the corner it covers.
      win.close()
      return
    }
    win.setBounds(frame())
  }, LEAVE_MS)
}

/**
 * Raises a notification: a title, a line of text, a Material icon name, and an action to run when
 * the card is clicked. It goes on top of any others and disappears after three seconds unless the
 * caller asks for longer.
 */
function show(input) {
  const source = input || {}
  const id = nextId++
  const card = {
    id,
    title: String(source.title || '').slice(0, 120),
    text: String(source.text || '').slice(0, 300),
    icon: String(source.icon || 'notifications').slice(0, 40),
    action: typeof source.action === 'function' ? source.action : null,
  }
  cards.push(card)
  while (cards.length > MAX_CARDS) {
    const gone = cards.shift()
    const timer = timers.get(gone.id)
    if (timer) clearTimeout(timer)
    timers.delete(gone.id)
  }
  const duration = Number(source.duration)
  timers.set(id, setTimeout(() => remove(id), Number.isFinite(duration) && duration > 0 ? duration : VISIBLE_MS))
  open()
  if (win && !win.isDestroyed()) {
    win.setBounds(frame())
    push()
  }
  return id
}

/** Takes every card away at once, for a shell that is closing. */
function clear() {
  for (const timer of timers.values()) clearTimeout(timer)
  timers.clear()
  cards = []
  if (win && !win.isDestroyed()) win.close()
}

ipcMain.on('toast:action', (_event, id) => {
  const card = cards.find((entry) => entry.id === Number(id))
  remove(Number(id))
  if (card && card.action) {
    try {
      card.action()
    } catch {
      // a notification's action is not worth crashing the shell over
    }
  }
})

ipcMain.on('toast:ready', () => push())

module.exports = { show, clear }
