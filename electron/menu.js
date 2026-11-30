'use strict'

// The panel Select+Start opens: a small card in the middle of the screen over whatever is playing,
// so a game can be left, the music stopped and the pointer put back without reaching for a keyboard.
//
// It takes the focus — a focused window is what a d-pad can drive — which means the game behind it
// loses the keyboard for as long as the panel is up. That is also why leaving the game happens after
// the panel has hidden again: Alt+F4 goes to the window in front, and the window in front has to be
// the game, not this card.

const { BrowserWindow, ipcMain, screen } = require('electron')

const gamepad = require('./gamepad')
const pointer = require('./pointer')
const toast = require('./toast')
const windows = require('./windows')

const WIDTH = 460
const HEIGHT = 516
const NAV_MS = 50
const FIRST_REPEAT_MS = 380
const REPEAT_MS = 140
const REFOCUS_MS = 250 // long enough for the game to be the window in front again

// SDL3's gamepad button order, the same one the launcher's samples use.
const BUTTON = { A: 0, B: 1, BACK: 4, START: 6, UP: 11, DOWN: 12 }
const DIRECTION_DEADZONE = 0.55

const ROWS = [
  { id: 'resume', label: 'Resume', icon: 'play_arrow' },
  { id: 'exit-game', label: 'Exit game', icon: 'power_settings_new', needsGame: true },
  { id: 'media-playpause', label: 'Play / Pause', icon: 'pause' },
  { id: 'media-next', label: 'Next track', icon: 'skip_next' },
  { id: 'media-prev', label: 'Previous track', icon: 'skip_previous' },
  { id: 'pointer', label: 'Controller pointer', icon: 'sports_esports' },
  { id: 'volume-up', label: 'Volume up', icon: 'volume_up' },
  { id: 'volume-down', label: 'Volume down', icon: 'volume_down' },
  { id: 'volume-mute', label: 'Mute', icon: 'volume_off' },
]

// What each row asks the Windows helper for: the keyboard's own media and volume keys, so whatever is
// playing answers them and NetShell never has to know who that is.
const KEYS = {
  'media-playpause': 'playpause',
  'media-next': 'next',
  'media-prev': 'prev',
  'volume-up': 'volup',
  'volume-down': 'voldown',
  'volume-mute': 'mute',
}

let win = null
let timer = null
let started = false
let deps = {
  preload: '',
  page: '',
  gameInFront: async () => null,
  exitGame: async () => ({ ok: false }),
  readPad: null,
}
let gameWindow = null
let held = { direction: '', since: 0, last: 0 }
let pressed = { confirm: false, back: false, combo: false }

function create() {
  if (win && !win.isDestroyed()) return win
  win = new BrowserWindow({
    width: WIDTH,
    height: HEIGHT,
    show: false,
    frame: false,
    // The card is rounded, so the window behind it has to be see-through.
    transparent: true,
    backgroundColor: '#00000000',
    skipTaskbar: true,
    alwaysOnTop: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    hasShadow: true,
    webPreferences: {
      preload: deps.preload,
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  })
  win.loadFile(deps.page)
  return win
}

function place() {
  const { workArea } = screen.getPrimaryDisplay()
  win.setBounds({
    x: Math.round(workArea.x + (workArea.width - WIDTH) / 2),
    y: Math.round(workArea.y + (workArea.height - HEIGHT) / 2),
    width: WIDTH,
    height: HEIGHT,
  })
}

function isOpen() {
  return Boolean(win && !win.isDestroyed() && win.isVisible())
}

async function pointerEnabled() {
  try {
    return Boolean((await pointer.get()).enabled)
  } catch {
    return false
  }
}

/** What the card shows: every row, which of them can act, and the pointer's state. */
async function state() {
  const pointerOn = await pointerEnabled()
  return {
    game: gameWindow === null ? '' : String(gameWindow.title || ''),
    items: ROWS.map((row) => ({
      id: row.id,
      label: row.label,
      icon: row.icon,
      detail: row.id === 'pointer' ? (pointerOn ? 'On' : 'Off') : '',
      enabled: row.needsGame ? gameWindow !== null : true,
    })),
  }
}

function push(target, channel, payload) {
  if (!target || target.isDestroyed()) return
  try {
    target.webContents.send(channel, payload)
  } catch {
    // a window that is going away has nothing to be told
  }
}

async function refresh() {
  push(win, 'menu:state', await state())
  return { ok: true }
}

function stopPolling() {
  if (timer) {
    clearInterval(timer)
    timer = null
  }
  held = { direction: '', since: 0, last: 0 }
  pressed = { confirm: false, back: false, combo: false }
}

function readSample() {
  try {
    return deps.readPad ? deps.readPad() : gamepad.read()
  } catch {
    return null
  }
}

/**
 * The pad that opened the panel is usually still holding Select+Start when the card appears, and this
 * poll would read that as a fresh press and shut it again at once. So the buttons the pad is holding
 * count as already seen: the panel closes on the next press of the pair, not on the one that opened it.
 */
function prime() {
  const sample = readSample()
  if (!sample) return
  const buttons = sample.buttons || []
  const down = (index) => Boolean(buttons[index])
  pressed = {
    confirm: down(BUTTON.A),
    back: down(BUTTON.B),
    combo: down(BUTTON.START) && down(BUTTON.BACK),
  }
}

function poll() {
  const sample = readSample()
  if (!sample) {
    pressed = { confirm: false, back: false, combo: false }
    return
  }

  const buttons = sample.buttons || []
  const axes = sample.axes || []
  const down = (index) => Boolean(buttons[index])
  const now = Date.now()

  // Select+Start closes the panel it opened, from the pad that opened it.
  const combo = down(BUTTON.START) && down(BUTTON.BACK)
  if (combo && !pressed.combo) {
    pressed.combo = true
    close()
    return
  }
  pressed.combo = combo

  // B is the way out of the card. Select on its own is not: after the pair that opened the panel, one
  // of the two buttons is always let go first, and that must not count as leaving.
  const back = down(BUTTON.B)
  if (back && !pressed.back) {
    pressed.back = true
    close()
    return
  }
  pressed.back = back

  const y = Number(axes[1] || 0) / 32767
  let direction = ''
  if (down(BUTTON.UP) || y < -DIRECTION_DEADZONE) direction = 'up'
  else if (down(BUTTON.DOWN) || y > DIRECTION_DEADZONE) direction = 'down'

  if (direction !== held.direction) {
    held = { direction, since: now, last: now }
    if (direction) push(win, 'menu:nav', { type: 'move', delta: direction === 'up' ? -1 : 1 })
  } else if (direction && now - held.since >= FIRST_REPEAT_MS && now - held.last >= REPEAT_MS) {
    held.last = now
    push(win, 'menu:nav', { type: 'move', delta: direction === 'up' ? -1 : 1 })
  }

  const confirm = down(BUTTON.A)
  if (confirm && !pressed.confirm) push(win, 'menu:nav', { type: 'confirm' })
  pressed.confirm = confirm
}

function startPolling() {
  if (timer) return
  held = { direction: '', since: 0, last: 0 }
  prime()
  timer = setInterval(poll, NAV_MS)
}

async function open() {
  const window = create()
  // Captured before the panel takes the focus, because afterwards the window in front is this one.
  gameWindow = await deps.gameInFront()
  place()
  window.show()
  window.focus()
  startPolling()
  push(window, 'menu:state', await state())
  return { open: true }
}

function close() {
  stopPolling()
  if (win && !win.isDestroyed()) win.hide()
  return { open: false }
}

async function toggle() {
  if (isOpen()) return close()
  return open()
}

async function run(id) {
  if (id === 'resume') return close()

  if (id === 'exit-game') {
    const game = gameWindow
    // Hidden first: the game gets the focus back, so the keystroke lands on it and not on this card.
    close()
    if (game === null) return { ok: false }
    // The focus does not always come back at the same speed — a game that was in exclusive
    // fullscreen, or a window manager with its own idea about it — so the request is repeated a
    // couple of times rather than reported as failed after the first look.
    for (let attempt = 0; attempt < 3; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, attempt === 0 ? REFOCUS_MS : 350))
      const ack = await deps.exitGame(game.hwnd)
      if (ack && ack.ok) return { ok: true }
    }
    console.log(`Controller: Select+Start could not close "${game.title || ''}"`)
    return { ok: false }
  }

  if (id === 'pointer') {
    try {
      const current = await pointer.get()
      const next = await pointer.set({ enabled: !current.enabled })
      toast.show({
        title: 'Controller pointer',
        text: next.enabled
          ? 'On — the stick moves the desktop pointer again.'
          : 'Off — the pad no longer moves the desktop pointer.',
        icon: 'sports_esports',
      })
    } catch {
      // The switch still applies for this session even when the setting cannot be written.
    }
    return refresh()
  }

  const key = KEYS[id]
  if (key !== undefined) {
    await windows.mediaKey(key)
    return refresh()
  }

  return { ok: false }
}

function init(options = {}) {
  deps = { ...deps, ...options }
  if (started) return
  started = true
  ipcMain.handle('menu:state', async () => state())
  ipcMain.handle('menu:action', async (_event, id) => run(String(id || '')))
  ipcMain.handle('menu:close', async () => close())
}

module.exports = { init, toggle, open, close, isOpen, state, run }
