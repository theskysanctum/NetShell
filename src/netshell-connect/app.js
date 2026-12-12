'use strict'

// The phone side of NetShell Connect: a trackpad and a keyboard for the computer, plus clipboard and the
// odd ping. It talks to the shell over a WebSocket on the same origin it was loaded from, so there
// is nothing to configure beyond the pairing code.

const el = (id) => document.getElementById(id)
const pairSection = el('pair')
const mainSection = el('main')
const note = el('log')

// Cursor pixels per CSS pixel of finger travel, and wheel units per pixel of a two-finger drag.
const PIXELS = 1.8
const WHEEL_PER_PIXEL = 1.5

// The token and the name were kept under the program's first name. A phone paired before the rename
// still has those, so they are read when the new keys are not there yet and written forward under the
// new name, which keeps this page and the computer's device list agreeing about the same token.
function storedValue(key) {
  const current = localStorage.getItem(`netshell-connect-${key}`)
  if (current !== null) return current
  const legacy = localStorage.getItem(`netconnect-${key}`)
  if (legacy === null) return ''
  storeValue(key, legacy)
  return legacy
}

function storeValue(key, value) {
  localStorage.setItem(`netshell-connect-${key}`, value)
  localStorage.removeItem(`netconnect-${key}`)
}

function clearValue(key) {
  localStorage.removeItem(`netshell-connect-${key}`)
  localStorage.removeItem(`netconnect-${key}`)
}

const stored = {
  token: storedValue('token'),
  name: storedValue('name'),
}

// A QR code from the computer carries the address and the code, so opening that link is enough. The
// app opens the address with the code in the query string; a browser link may carry it as a hash.
const linkedCode =
  new URLSearchParams(location.search).get('code') ||
  new URLSearchParams(location.hash.replace(/^#/, '')).get('code') ||
  ''

let socket = null
let retry = 0
let connectTimer = null

function say(text) {
  if (note) note.textContent = text
}

function setState(text, mode) {
  el('state').textContent = text
  const dot = el('dot')
  dot.classList.toggle('on', mode === 'on')
  dot.classList.toggle('off', mode === 'off')
}

function deviceName() {
  if (stored.name) return stored.name
  const agent = navigator.userAgent
  if (/Android/i.test(agent)) return 'Android phone'
  if (/iPhone|iPad|iPod/i.test(agent)) return 'iPhone'
  return 'Phone'
}

function showPaired(host) {
  pairSection.hidden = true
  mainSection.hidden = false
  el('dock').hidden = false
  el('tabs').hidden = false
  el('tools').hidden = false
  el('title').textContent = host || 'NetShell Connect'
  showScreen(screen)
}

function showPair(noteText) {
  mainSection.hidden = true
  el('dock').hidden = true
  el('tabs').hidden = true
  el('tools').hidden = true
  pairSection.hidden = false
  if (noteText) {
    const line = el('pair-note')
    line.hidden = false
    line.textContent = noteText
  }
  el('code').focus()
}

function send(message) {
  if (!socket || socket.readyState !== WebSocket.OPEN) return false
  socket.send(JSON.stringify(message))
  return true
}

// --- Asking the computer for something --------------------------------------------------------
//
// Everything the phone wants from NetShell itself goes through one shape: a call with a method and
// its arguments, answered by one result carrying the same id. The desktop side decides which methods
// exist, so the phone never has to know how the launcher reads its shelves or starts a tile.

const NOT_CONNECTED = 'Not connected to the computer yet.'
const pending = new Map()
let callCount = 0

/**
 * Ask the computer and wait for its answer. A lost answer resolves as a failure rather than leaving
 * the screen on "Loading…" for good, and the entry is dropped after five seconds either way.
 */
function call(method, ...args) {
  if (!socket || socket.readyState !== WebSocket.OPEN) return Promise.resolve({ ok: false, error: NOT_CONNECTED })
  const id = `c${++callCount}`
  return new Promise((resolve) => {
    const entry = { resolve }
    entry.timer = setTimeout(() => {
      if (!pending.delete(id)) return
      resolve({ ok: false, error: 'The computer did not answer.' })
    }, 5000)
    pending.set(id, entry)
    send({ t: 'call', id, method, args })
  })
}

// A pad report is sent twenty-five times a second while a finger is down, and every one of them would
// be a promise nobody is waiting on: it goes out and its result is ignored.
function callNoWait(method, ...args) {
  if (!socket || socket.readyState !== WebSocket.OPEN) return
  send({ t: 'call', id: `c${++callCount}`, method, args })
}

function settlePending(message) {
  const entry = pending.get(message.id)
  if (!entry) return
  pending.delete(message.id)
  clearTimeout(entry.timer)
  entry.resolve(
    message.ok
      ? { ok: true, value: message.value }
      : { ok: false, error: message.error || 'The computer refused that.' },
  )
}

function clearPending() {
  for (const entry of pending.values()) {
    clearTimeout(entry.timer)
    entry.resolve({ ok: false, error: NOT_CONNECTED })
  }
  pending.clear()
}

// The installed app relays notifications on its own, in the background, so it needs the pairing token
// the page holds. A browser has no bridge and simply pairs as before.
function rememberTokenOnPhone(token) {
  const bridge = window.NetConnect
  if (!bridge || typeof bridge.rememberToken !== 'function') return
  try {
    bridge.rememberToken(String(token || ''))
  } catch {
    // An older build without the method still pairs; only background relaying is missing.
  }
}

// --- Screens ----------------------------------------------------------------------------------
//
// One function per screen. The trackpad and the keyboard each own a whole-window screen: a finger on
// the pad and a keyboard rising over the key grid have no business sharing a height.

const screens = [...document.querySelectorAll('.screen')]
// The header keys open the trackpad, the keyboard and the rest; the shelf tabs along the bottom open
// the tiles. Two kinds of control, two places, like the launcher.
const tools = [...document.querySelectorAll('.key')]
// The launcher's own shape: the shelves are the first thing the app shows, the way the launcher
// opens on its tiles.
let screen = 'tiles'

function showScreen(name) {
  screen = name
  for (const item of screens) item.hidden = item.dataset.screen !== name
  for (const item of tools) item.classList.toggle('on', item.dataset.tool === name)
  markShelves()
  document.body.dataset.screen = name
  // The phone's keyboard belongs to the keys screen, so leaving it puts that keyboard away too.
  if (name !== 'keys') el('typing').blur()
  if (name === 'phone') renderNotifyState()
  if (name === 'tiles') openTiles()
  // The pad is the one screen that takes the whole display; every other screen gives it back.
  setPadFull(name === 'gamepad')
  // A pad left behind while the screen changes must not keep holding a button on the computer.
  if (name !== 'gamepad') releasePad()
}

for (const key of tools) {
  key.addEventListener('click', () => {
    showScreen(key.dataset.tool)
    // Asking for the display has to happen inside the tap that opened the pad, or the browser
    // refuses it. A screen that changes on its own never asks.
    if (key.dataset.tool === 'gamepad') setPadFull(true, { ask: true })
  })
}

// --- The pad, full screen sideways ------------------------------------------------------------
//
// A controller wants every pixel and the phone held on its side. Fullscreen and the orientation lock
// are both optional: a browser that refuses them (most desktops do) gets the pad drawn as large as
// the page allows, and nothing else changes.
function setPadFull(on, options) {
  const ask = Boolean(options && options.ask)
  document.body.classList.toggle('pad-full', on)
  if (on) {
    if (ask && document.documentElement.requestFullscreen) {
      const asked = document.documentElement.requestFullscreen()
      if (asked && asked.catch) asked.catch(() => {})
    }
    if (ask && window.screen.orientation && typeof window.screen.orientation.lock === 'function') {
      const locked = window.screen.orientation.lock('landscape')
      if (locked && locked.catch) locked.catch(() => {})
    }
    return
  }
  if (document.fullscreenElement && document.exitFullscreen) {
    const left = document.exitFullscreen()
    if (left && left.catch) left.catch(() => {})
  }
  if (window.screen.orientation && typeof window.screen.orientation.unlock === 'function') {
    try {
      window.screen.orientation.unlock()
    } catch {
      // An orientation that was never locked has nothing to unlock.
    }
  }
}

// --- Connection -------------------------------------------------------------------------------

function connect() {
  clearTimeout(connectTimer)
  const url = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`
  setState('Connecting…', '')
  socket = new WebSocket(url)

  socket.addEventListener('open', () => {
    retry = 0
    setState('Connected', 'on')
    if (stored.token) {
      rememberTokenOnPhone(stored.token)
      send({ t: 'hello', token: stored.token, ...announcement() })
      return
    }
    showPair()
    if (/^\d{6}$/.test(linkedCode)) {
      el('code').value = linkedCode
      pairWith(linkedCode)
    }
  })

  socket.addEventListener('message', (event) => {
    let message
    try {
      message = JSON.parse(event.data)
    } catch {
      return
    }
    handle(message)
  })

  socket.addEventListener('close', () => {
    socket = null
    // Nothing can answer a question now, and a pad that is holding a button must let go.
    clearPending()
    releasePad()
    setState('Reconnecting…', 'off')
    retry = Math.min(retry + 1, 5)
    connectTimer = setTimeout(connect, retry * 800)
  })

  socket.addEventListener('error', () => {
    // A close follows, which is where the retry is scheduled.
  })
}

// --- Replies from the computer --------------------------------------------------------------

const replies = []

function renderReplies() {
  const box = el('replies')
  const list = el('replies-list')
  if (!box || !list) return
  box.hidden = replies.length === 0
  list.textContent = ''
  for (const reply of replies) {
    const item = document.createElement('li')
    item.className = 'reply'
    const head = document.createElement('p')
    head.className = 'reply-head'
    head.textContent = reply.title ? `Answer to “${reply.title}”` : 'Reply from the computer'
    const body = document.createElement('p')
    body.className = 'reply-text'
    body.textContent = reply.text
    item.append(head, body)
    list.append(item)
  }
}

function handle(message) {
  switch (message.t) {
    case 'paired':
      stored.token = message.token
      storeValue('token', message.token)
      storeValue('name', deviceName())
      rememberTokenOnPhone(message.token)
      // The code has been spent; keeping it in the address bar would only confuse a reload.
      if (location.hash || location.search) history.replaceState(null, '', location.pathname)
      showPaired(message.host)
      say('Paired. The trackpad and keyboard are ready.')
      break
    case 'welcome':
      // The token the phone's background relay posts with, in case the app lost it (a reinstall of
      // the page, say) while the app still had it.
      rememberTokenOnPhone(stored.token)
      showPaired(message.host)
      break
    case 'expired':
      stored.token = ''
      clearValue('token')
      rememberTokenOnPhone('')
      showPair('This phone is not paired any more. Pair it again with the code on the computer.')
      // A fresh QR still works even when the phone was holding an old token.
      if (/^\d{6}$/.test(linkedCode)) {
        el('code').value = linkedCode
        pairWith(linkedCode)
      }
      break
    case 'denied':
      showPair(message.reason || 'The computer refused that.')
      break
    case 'clip':
      el('clip').value = message.text || ''
      if (navigator.clipboard && message.text) navigator.clipboard.writeText(message.text).catch(() => {})
      say('Clipboard from the computer.')
      break
    case 'ping':
      document.body.classList.remove('pinged')
      void document.body.offsetWidth
      document.body.classList.add('pinged')
      if (navigator.vibrate) navigator.vibrate([40, 60, 40])
      say('The computer is pinging you.')
      break
    case 'result':
      settlePending(message)
      break
    case 'theme':
      // The computer can repaint itself while the phone is open; when it says so, the phone follows.
      applyTheme(message.theme || message)
      break
    case 'state':
      // The computer can change its view while the phone is open, and the view decides which shelves
      // are off. The screen that draws them reads the list again.
      if (document.body.dataset.screen === 'tiles') openTiles()
      break
    case 'reply':
      // The computer answering a notification this phone sent: it stays on the Computer screen, so it
      // can be read again after the buzz.
      replies.unshift({ title: message.title || '', text: message.text || '' })
      if (replies.length > 10) replies.length = 10
      renderReplies()
      if (navigator.vibrate) navigator.vibrate([30, 40, 30])
      say('The computer replied.')
      break
    default:
      break
  }
}

// --- Trackpad ---------------------------------------------------------------------------------

const pad = el('pad')
const pointers = new Map()
let gesture = null
let wheelRun = 0

function releaseGesture() {
  if (!gesture) return
  clearTimeout(gesture.hold)
  if (gesture.dragging) send({ t: 'mouse', button: 'left', down: false })
  gesture = null
  wheelRun = 0
}

pad.addEventListener('pointerdown', (event) => {
  event.preventDefault()
  try {
    pad.setPointerCapture(event.pointerId)
  } catch {
    // A pointer that cannot be captured still tracks while the finger is down.
  }
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })

  if (pointers.size === 1) {
    gesture = { id: event.pointerId, at: Date.now(), moved: 0, dragging: false, multi: false }
    // Holding still presses the button, so the finger can drag a window or select text.
    gesture.hold = setTimeout(() => {
      if (!gesture || gesture.moved > 10 || scrolling) return
      gesture.dragging = true
      send({ t: 'mouse', button: 'left', down: true })
      if (navigator.vibrate) navigator.vibrate(15)
    }, 450)
    return
  }

  if (gesture) {
    if (gesture.dragging) {
      gesture.dragging = false
      send({ t: 'mouse', button: 'left', down: false })
    }
    clearTimeout(gesture.hold)
    gesture.multi = true
  }
})

pad.addEventListener('pointermove', (event) => {
  const previous = pointers.get(event.pointerId)
  if (!previous) return
  const dx = event.clientX - previous.x
  const dy = event.clientY - previous.y
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
  if (!dx && !dy) return

  if (pointers.size >= 2) {
    wheelRun += dy
    if (Math.abs(wheelRun) >= 3) {
      // Fingers up scroll the page down: the wheel counts the other way.
      send({ t: 'wheel', amount: Math.round(-wheelRun * WHEEL_PER_PIXEL) })
      wheelRun = 0
    }
    return
  }

  if (gesture) gesture.moved += Math.abs(dx) + Math.abs(dy)
  if (scrolling) {
    // The page follows the finger, the way a touch list does.
    wheelRun += dy
    if (Math.abs(wheelRun) >= 2) {
      send({ t: 'wheel', amount: Math.round(wheelRun * WHEEL_PER_PIXEL) })
      wheelRun = 0
    }
    return
  }
  send({ t: 'move', dx: Math.round(dx * PIXELS), dy: Math.round(dy * PIXELS) })
})

function finishPointer(event) {
  if (!pointers.delete(event.pointerId)) return
  if (pointers.size > 0) return
  if (!gesture) return
  clearTimeout(gesture.hold)
  const quick = Date.now() - gesture.at < 350
  const still = gesture.moved < 10
  if (gesture.dragging) send({ t: 'mouse', button: 'left', down: false })
  else if (quick && still && !scrolling) send({ t: 'click', button: gesture.multi ? 'right' : 'left' })
  gesture = null
  wheelRun = 0
}

pad.addEventListener('pointerup', finishPointer)
pad.addEventListener('pointercancel', finishPointer)

// One finger is enough for everything: dragging moves the pointer, tapping clicks, holding drags,
// and this switch turns the same drag into scrolling instead of waiting for a second finger.
let scrolling = false
const scrollToggle = el('scroll-toggle')

scrollToggle.addEventListener('click', () => {
  scrolling = !scrolling
  scrollToggle.classList.toggle('on', scrolling)
  scrollToggle.setAttribute('aria-pressed', String(scrolling))
  say(scrolling ? 'Dragging the pad scrolls now.' : 'Dragging the pad moves the pointer.')
})

el('left-click').addEventListener('click', () => send({ t: 'click', button: 'left' }))
el('right-click').addEventListener('click', () => send({ t: 'click', button: 'right' }))

// --- Keyboard ---------------------------------------------------------------------------------

const typing = el('typing')
const mods = new Set()
let typed = ''
let composing = false

function renderMods() {
  for (const button of document.querySelectorAll('.mod')) {
    button.classList.toggle('on', mods.has(button.dataset.mod))
  }
}

function typeIn(text) {
  if (!text) return
  if (mods.size && text.length === 1) {
    send({ t: 'combo', key: text, modifiers: [...mods] })
    mods.clear()
    renderMods()
    return
  }
  send({ t: 'type', text })
}

// The field mirrors what the computer has received. Insertions are typed, deletions are backspaces,
// and a replacement is the difference between the two.
function flushTyping() {
  const value = typing.value
  if (value === typed) return
  if (value.length >= typed.length && value.startsWith(typed)) {
    typeIn(value.slice(typed.length))
  } else {
    let prefix = 0
    while (prefix < value.length && prefix < typed.length && value[prefix] === typed[prefix]) prefix += 1
    for (let index = typed.length; index > prefix; index -= 1) send({ t: 'key', key: 'backspace' })
    typeIn(value.slice(prefix))
  }
  typed = value
}

// A phone keyboard builds a word before committing it — swipe typing, autocorrect and accented
// letters all arrive that way. Nothing goes out while it is composing, so the computer sees the
// finished word instead of every half-formed candidate.
typing.addEventListener('compositionstart', () => {
  composing = true
})

typing.addEventListener('compositionend', () => {
  composing = false
  flushTyping()
})

typing.addEventListener('input', (event) => {
  if (composing || event.isComposing) return
  flushTyping()
})

typing.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter') return
  // Enter is a key on the computer, not a new line in this box.
  event.preventDefault()
  send({ t: 'key', key: 'enter' })
})

for (const button of document.querySelectorAll('.mod')) {
  button.addEventListener('click', () => {
    const name = button.dataset.mod
    if (mods.has(name)) mods.delete(name)
    else mods.add(name)
    renderMods()
  })
}

for (const button of document.querySelectorAll('[data-key]')) {
  button.addEventListener('click', () => send({ t: 'key', key: button.dataset.key }))
}

for (const button of document.querySelectorAll('[data-combo]')) {
  button.addEventListener('click', () => {
    const [key, modifier] = button.dataset.combo.split(':')
    send({ t: 'combo', key, modifiers: modifier ? [modifier] : [] })
  })
}

// The phone's own keyboard only comes up on a tap, never by itself, so the arrow is how it is asked
// for again after it has been put away. The field above it is where its finished words arrive.
el('raise-keys').addEventListener('click', () => {
  typing.focus()
  say('The phone keyboard types into the computer.')
})

// --- Phone notifications -------------------------------------------------------------------

// Only the installed Android app has a native side; in a browser this card explains itself.
const bridge = window.NetConnect
const notifyState = el('notify-state')
const notifyEnable = el('notify-enable')

function notificationAccess() {
  if (!bridge || typeof bridge.notificationsEnabled !== 'function') return null
  try {
    return bridge.notificationsEnabled() === true
  } catch {
    return null
  }
}

/**
 * What this side can say about itself when it connects: whether an installed app is carrying the page
 * (a browser has no native half and cannot forward notifications) and whether Android has allowed
 * notification access. Settings → Devices on the computer repeats it, so a phone that is connected
 * but silent can be told apart from a phone that never arrives.
 */
function announcement() {
  const native = Boolean(bridge && typeof bridge.notificationsEnabled === 'function')
  if (!native) return { native: false, notifications: null }
  try {
    return { native: true, notifications: bridge.notificationsEnabled() === true }
  } catch {
    return { native: true, notifications: null }
  }
}

function renderNotifyState() {
  if (!notifyState) return
  const enabled = notificationAccess()
  if (enabled === null) {
    notifyState.textContent = "This phone's notifications are forwarded by the installed NetShell Connect app."
    if (notifyEnable) notifyEnable.hidden = true
    return
  }
  notifyState.textContent = enabled
    ? 'Notifications from this phone appear on the computer.'
    : 'Allow notification access and what this phone shows will appear on the computer.'
  if (notifyEnable) notifyEnable.hidden = enabled
}

// The installed app relays notifications itself, in the background, so the page no longer carries a
// hook for them: all it does is report whether access is granted.

// Called when the phone comes back from the notification-access screen.
window.netconnectRenderNotifications = renderNotifyState

if (notifyEnable) {
  notifyEnable.addEventListener('click', () => {
    if (!bridge || typeof bridge.enableNotifications !== 'function') return
    bridge.enableNotifications()
    setTimeout(renderNotifyState, 1500)
  })
}

// --- Tiles: the launcher's shelves ---------------------------------------------------------------
//
// The shelves are the launcher's own: Applications, Games, Titles, Hubs, Media and Shopping. The
// computer reads them from the same stores it draws on its screen, so a site added on the computer
// turns up here without the phone knowing anything about it.

// What the tabs read before the computer has answered: the launcher's five shelves and their
// sub-menus. The answer replaces this list on every visit to the screen, because the computer also
// says which shelves its console view leaves to the desktop view.
const FALLBACK_SHELVES = [
  {
    id: 'apps',
    label: 'Applications',
    desktopOnly: false,
    chips: [
      { id: 'native', label: 'Native' },
      { id: 'web', label: 'Web' },
    ],
  },
  {
    id: 'games',
    label: 'Games',
    desktopOnly: false,
    chips: [
      { id: 'stores', label: 'Stores' },
      { id: 'titles', label: 'Titles' },
    ],
  },
  {
    id: 'hubs',
    label: 'Hubs',
    desktopOnly: false,
    chips: [
      { id: 'video', label: 'Video' },
      { id: 'music', label: 'Music' },
      { id: 'social', label: 'Social' },
      { id: 'cloud', label: 'Cloud' },
      { id: 'books', label: 'Books' },
    ],
  },
  { id: 'media', label: 'Media', desktopOnly: false, chips: [{ id: 'films', label: 'Films' }] },
  { id: 'shopping', label: 'Shopping', desktopOnly: false, chips: [{ id: 'marketplaces', label: 'Marketplaces' }] },
]

const CONSOLE_NOTE =
  'The computer is in the console view, so this shelf is for the desktop view. Open the desktop view on the computer to use it.'

let shelvesList = FALLBACK_SHELVES
let shelf = 'apps'
let chip = 'native'
let tilesRequest = 0

// The shelf in view, as the computer last described it.
function shelfEntry() {
  return shelvesList.find((entry) => entry.id === shelf) || shelvesList[0]
}

function shelfChips() {
  const entry = shelfEntry()
  return entry && Array.isArray(entry.chips) ? entry.chips : []
}

// The tabs carry the shelf name only, the way the launcher's own tabs do: a count beside every name is
// clutter in a row this narrow. A shelf the console view does not draw says Off after its name.
function renderShelves() {
  const box = el('shelves')
  box.textContent = ''
  for (const entry of shelvesList) {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'tab'
    button.dataset.shelf = entry.id
    button.setAttribute('role', 'tab')
    button.textContent = entry.desktopOnly ? `${entry.label} · Off` : entry.label
    button.addEventListener('click', () => {
      shelf = entry.id
      const chips = shelfChips()
      chip = chips.length ? chips[0].id : ''
      markShelves()
      renderChips()
      // A tab is a way back to the tiles from any screen: the launcher opens its grid whatever else
      // was on top, and so does this.
      if (screen !== 'tiles') {
        showScreen('tiles')
        return
      }
      loadTiles()
    })
    box.append(button)
  }
  markShelves()
}

function markShelves() {
  const box = el('shelves')
  if (!box) return
  for (const tab of box.querySelectorAll('.tab')) {
    const entry = shelvesList.find((row) => row.id === tab.dataset.shelf)
    const on = tab.dataset.shelf === shelf && screen === 'tiles'
    tab.classList.toggle('on', on)
    tab.classList.toggle('off', Boolean(entry && entry.desktopOnly))
    tab.setAttribute('aria-selected', on ? 'true' : 'false')
  }
}

// The sub-menus under the shelf in view: Native and Web under Applications, Stores and Titles under
// Games, one per shelf. A shelf with a single kind draws none.
function renderChips() {
  const box = el('chips')
  if (!box) return
  const chips = shelfChips()
  box.textContent = ''
  box.hidden = chips.length < 2
  for (const entry of chips) {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'chip'
    button.dataset.chip = entry.id
    button.setAttribute('role', 'tab')
    button.textContent = entry.label
    button.addEventListener('click', () => {
      if (chip === entry.id) return
      chip = entry.id
      markChips()
      loadTiles()
    })
    box.append(button)
  }
  markChips()
}

function markChips() {
  const box = el('chips')
  if (!box) return
  for (const tab of box.querySelectorAll('.chip')) {
    const on = tab.dataset.chip === chip
    tab.classList.toggle('on', on)
    tab.setAttribute('aria-selected', on ? 'true' : 'false')
  }
}

function tilesNote(text) {
  const line = el('tiles-note')
  line.textContent = text
  line.hidden = !text
}

function renderTiles(tiles) {
  const grid = el('tiles-grid')
  grid.textContent = ''
  for (const tile of tiles) {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'tile'
    button.setAttribute('role', 'listitem')
    const name = document.createElement('span')
    name.className = 'tile-name'
    name.textContent = tile.name || 'Untitled'
    button.append(name)
    if (tile.detail) {
      const detail = document.createElement('span')
      detail.className = 'tile-detail'
      detail.textContent = tile.detail
      button.append(detail)
    }
    button.addEventListener('click', () => launchTile(tile))
    grid.append(button)
  }
}

async function launchTile(tile) {
  tilesNote(`Starting ${tile.name}…`)
  const result = await call('library.launch', shelf, tile.id)
  if (!result.ok) {
    tilesNote(result.error)
    return
  }
  const answer = result.value || {}
  tilesNote(answer.ok === false ? answer.error || `${tile.name} did not start.` : `Launched ${tile.name}`)
}

async function loadTiles() {
  // A shelf the computer's console view leaves to the desktop view is not asked for at all: the phone
  // says why it is empty instead of showing tiles that would be refused.
  const entry = shelfEntry()
  if (entry && entry.desktopOnly) {
    ++tilesRequest
    el('tiles-grid').textContent = ''
    tilesNote(CONSOLE_NOTE)
    return
  }
  const request = ++tilesRequest
  tilesNote('Loading…')
  el('tiles-grid').textContent = ''
  const result = await call('library.tiles', shelf, chip)
  if (request !== tilesRequest) return
  if (!result.ok) {
    tilesNote(result.error)
    return
  }
  const tiles = Array.isArray(result.value) ? result.value : []
  renderTiles(tiles)
  tilesNote(tiles.length === 0 ? 'Nothing on this shelf yet.' : '')
}

// The shelves are read again on every visit: the computer may have changed its view since the last
// one, and that changes which tabs are off.
async function refreshShelves() {
  const result = await call('library.shelves')
  if (!result.ok || !Array.isArray(result.value) || result.value.length === 0) return
  shelvesList = result.value
  // The shelf or the kind the phone was on may be gone from the answer, so both are checked.
  if (!shelvesList.some((entry) => entry.id === shelf)) shelf = shelvesList[0].id
  const chips = shelfChips()
  if (!chips.some((entry) => entry.id === chip)) chip = chips.length ? chips[0].id : ''
}

async function openTiles() {
  await refreshShelves()
  renderShelves()
  renderChips()
  await loadTiles()
}

// --- Pad: the phone as a controller --------------------------------------------------------------
//
// NetShell already exposes an Xbox 360 pad to Windows through ViGEmBus; this screen feeds that pad.
// State goes out at most every 40 ms while something is held, and one final centred report lets go of
// every button on the computer when the last finger lifts.

const padState = { leftX: 0, leftY: 0, rightX: 0, rightY: 0, leftTrigger: 0, rightTrigger: 0, buttons: new Set() }
const PAD_INTERVAL = 40
let padTimer = null
let padDirty = false

function padMessage() {
  return {
    leftX: padState.leftX,
    leftY: padState.leftY,
    rightX: padState.rightX,
    rightY: padState.rightY,
    leftTrigger: padState.leftTrigger,
    rightTrigger: padState.rightTrigger,
    buttons: [...padState.buttons],
  }
}

function flushPad() {
  if (!padDirty) return
  padDirty = false
  callNoWait('pad.set', padMessage())
}

function padChanged() {
  padDirty = true
  if (padTimer) return
  padTimer = setInterval(flushPad, PAD_INTERVAL)
}

// Releasing everything: the final report is centred, so no button stays down on the computer if the
// last finger lifts or the screen changes.
function releasePad() {
  clearInterval(padTimer)
  padTimer = null
  padDirty = false
  const held = padState.buttons.size > 0
  const moved = padState.leftX || padState.leftY || padState.rightX || padState.rightY
  padState.buttons.clear()
  padState.leftX = 0
  padState.leftY = 0
  padState.rightX = 0
  padState.rightY = 0
  padState.leftTrigger = 0
  padState.rightTrigger = 0
  for (const knob of document.querySelectorAll('.gp-stick .gp-knob')) knob.style.transform = ''
  if (!held && !moved) return
  callNoWait('pad.set', padMessage())
}

function bindStick(element) {
  const knob = element.querySelector('.gp-knob')
  const side = element.dataset.stick === 'right' ? 'right' : 'left'
  let pointer = null

  const place = (dx, dy) => {
    const radius = element.clientWidth / 2 - knob.clientWidth / 2 - 6
    const distance = Math.hypot(dx, dy)
    const scale = distance > radius ? radius / distance : 1
    const x = dx * scale
    const y = dy * scale
    knob.style.transform = `translate(${x}px, ${y}px)`
    padState[`${side}X`] = Number((x / radius).toFixed(3))
    padState[`${side}Y`] = Number((y / radius).toFixed(3))
    element.setAttribute('aria-valuenow', String(padState[`${side}X`]))
  }

  element.addEventListener('pointerdown', (event) => {
    event.preventDefault()
    pointer = event.pointerId
    try {
      element.setPointerCapture(pointer)
    } catch {
      // A pointer that cannot be captured still tracks while the finger is down.
    }
    const box = element.getBoundingClientRect()
    place(event.clientX - (box.left + box.width / 2), event.clientY - (box.top + box.height / 2))
    padChanged()
  })

  element.addEventListener('pointermove', (event) => {
    if (pointer !== event.pointerId) return
    const box = element.getBoundingClientRect()
    place(event.clientX - (box.left + box.width / 2), event.clientY - (box.top + box.height / 2))
    padChanged()
  })

  const lift = (event) => {
    if (pointer !== event.pointerId) return
    pointer = null
    knob.style.transform = ''
    padState[`${side}X`] = 0
    padState[`${side}Y`] = 0
    element.setAttribute('aria-valuenow', '0')
    padDirty = true
    flushPad()
    if (padState.buttons.size === 0 && !padState.leftX && !padState.leftY && !padState.rightX && !padState.rightY) {
      clearInterval(padTimer)
      padTimer = null
    }
  }

  element.addEventListener('pointerup', lift)
  element.addEventListener('pointercancel', lift)
}

for (const element of document.querySelectorAll('.gp-stick')) bindStick(element)

for (const button of document.querySelectorAll('[data-pad-button]')) {
  const name = button.dataset.padButton
  const press = (event) => {
    event.preventDefault()
    button.classList.add('on')
    padState.buttons.add(name)
    padChanged()
  }
  const lift = () => {
    button.classList.remove('on')
    padState.buttons.delete(name)
    padChanged()
  }
  button.addEventListener('pointerdown', press)
  button.addEventListener('pointerup', lift)
  button.addEventListener('pointercancel', lift)
  button.addEventListener('pointerleave', lift)
}

// --- The rest of the phone app -----------------------------------------------------------------

function pairWith(code) {
  if (!/^\d{6}$/.test(code)) {
    const line = el('pair-note')
    line.hidden = false
    line.textContent = 'The code is six digits.'
    return false
  }
  if (!send({ t: 'pair', code, name: deviceName(), ...announcement() })) return false
  el('pair-button').disabled = true
  setTimeout(() => {
    el('pair-button').disabled = false
  }, 1500)
  return true
}

el('pair-button').addEventListener('click', () => {
  pairWith(el('code').value.trim())
})

// The same page already open in a browser or a WebView can be handed a new code without a reload.
window.addEventListener('hashchange', () => {
  const code = new URLSearchParams(location.hash.replace(/^#/, '')).get('code') || ''
  if (!/^\d{6}$/.test(code)) return
  showPair()
  el('code').value = code
  pairWith(code)
})

el('code').addEventListener('keydown', (event) => {
  if (event.key === 'Enter') el('pair-button').click()
})

el('clip-send').addEventListener('click', () => {
  const text = el('clip').value
  if (!text) {
    say('Nothing to send.')
    return
  }
  if (send({ t: 'clip', text })) say("Sent to the computer's clipboard.")
})

el('clip-get').addEventListener('click', () => {
  if (send({ t: 'clip-get' })) say('Asking the computer for its clipboard…')
})

el('ping').addEventListener('click', () => {
  if (send({ t: 'ping' })) say('Pinged the computer.')
})

el('note-send').addEventListener('click', () => {
  const text = el('note-text').value.trim()
  if (!text) {
    say('Type a message first.')
    return
  }
  if (send({ t: 'notify', text })) {
    say('Notification sent.')
    el('note-text').value = ''
  }
})

el('forget').addEventListener('click', () => {
  send({ t: 'forget' })
  stored.token = ''
  clearValue('token')
  rememberTokenOnPhone('')
  showPair('This phone forgot the computer.')
})

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') {
    // A finger that goes away with the page is not still dragging: let go before the socket does.
    releaseGesture()
    pointers.clear()
    releasePad()
    setPadFull(false)
    return
  }
  if (!socket || socket.readyState > WebSocket.OPEN) connect()
})

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {})
  })
}

// --- The computer's theme --------------------------------------------------------------------
//
// The phone wears the computer's colour, so the two look like one thing. The theme is served as
// plain JSON at /theme.json, before pairing on purpose: a colour is no secret, and a phone that
// waited for a pairing would flash its own blue first. Every value is checked here, so a missing
// file, an empty answer or a field that is not a colour leaves the phone as it was.

const HEX = /^#[0-9a-f]{6}$/i
const FONT_STACKS = {
  gaming: '"Bahnschrift", "Segoe UI Variable Display", system-ui, "Roboto Condensed", sans-serif',
  clean: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  mono: 'ui-monospace, "Cascadia Mono", "Consolas", monospace',
}

function shadeOf(colour, towards, amount) {
  const from = parseInt(colour.slice(1), 16)
  const to = parseInt(towards.slice(1), 16)
  const blend = (a, b) => Math.round(a + (b - a) * amount)
  const parts = [
    blend((from >> 16) & 255, (to >> 16) & 255),
    blend((from >> 8) & 255, (to >> 8) & 255),
    blend(from & 255, to & 255),
  ]
  return `#${parts.map((part) => part.toString(16).padStart(2, '0')).join('')}`
}

function applyTheme(theme) {
  const source = theme && typeof theme === 'object' ? theme : {}
  // The palette is the colour the person picked; the accent is what an older setting held.
  const colour = HEX.test(String(source.palette || ''))
    ? String(source.palette)
    : HEX.test(String(source.accent || ''))
      ? String(source.accent)
      : ''
  const root = document.documentElement.style
  if (colour) {
    const value = parseInt(colour.slice(1), 16)
    const r = (value >> 16) & 255
    const g = (value >> 8) & 255
    const b = value & 255
    root.setProperty('--accent', colour)
    root.setProperty('--shade-400', colour)
    root.setProperty('--shade-300', shadeOf(colour, '#ffffff', 0.35))
    root.setProperty('--shade-200', shadeOf(colour, '#ffffff', 0.6))
    root.setProperty('--shade-100', shadeOf(colour, '#ffffff', 0.82))
    root.setProperty('--shade-500', shadeOf(colour, '#000000', 0.35))
    root.setProperty('--shade-600', shadeOf(colour, '#000000', 0.6))
    root.setProperty('--accent-soft', `rgb(${r} ${g} ${b} / 0.10)`)
    root.setProperty('--accent-line', `rgb(${r} ${g} ${b} / 0.45)`)
    root.setProperty('--accent-glow', `rgb(${r} ${g} ${b} / 0.8)`)
    // A pale accent needs dark text on it, a deep one white, so a button stays readable.
    root.setProperty('--accent-ink', 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#08131a' : '#ffffff')
  }
  const font = FONT_STACKS[String(source.font || '').toLowerCase()]
  if (font) root.setProperty('--font-stack', font)
}

async function loadTheme() {
  try {
    const answer = await fetch('theme.json', { cache: 'no-store' })
    if (answer.ok) applyTheme(await answer.json())
  } catch {
    // A computer that does not answer its theme leaves the phone wearing its own colours.
  }
}

renderNotifyState()
loadTheme()
connect()
