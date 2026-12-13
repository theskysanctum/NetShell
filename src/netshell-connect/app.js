'use strict'

// The phone side of NetShell Connect: the computer's shelves, and a trackpad and a keyboard for it. It
// talks to the shell over a WebSocket on the same origin it was loaded from, so there is nothing to
// configure beyond the pairing code.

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
  el('title').textContent = host || 'NetShell Connect'
  showScreen(screen)
}

function showPair(noteText) {
  mainSection.hidden = true
  el('back').hidden = true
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
// One row per remote, as Unified Remote lists them: a row opens its own screen, and the arrow in the
// header comes back to the list.
const remotes = [...document.querySelectorAll('[data-remote]')]
// The list is the app's first screen; the shelves are one of the remotes on it.
let screen = 'home'

function showScreen(name) {
  screen = name
  for (const item of screens) item.hidden = item.dataset.screen !== name
  document.body.dataset.screen = name
  el('back').hidden = name === 'home'
  // The phone's keyboard belongs to the keys screen, so leaving it puts that keyboard away too.
  if (name !== 'keys') el('typing').blur()
  // The shelves are three steps: the list, one level's sorts, then one sort's tiles. Each step reads
  // what the computer says as it opens, so a view changed on the computer shows here.
  if (name === 'shelves') openShelves()
  else if (name === 'sorts') renderSortList()
  else if (name === 'tiles') openTiles()
}

// The phone's own Back key is the header's arrow: each remote is a step in the history, so Back goes
// up to the list, and only the list itself leaves the app. The arrow presses Back rather than moving
// the screen itself, so the two never disagree.
for (const remote of remotes) {
  remote.addEventListener('click', () => {
    history.pushState({ screen: remote.dataset.remote }, '')
    showScreen(remote.dataset.remote)
  })
}

el('back').addEventListener('click', () => history.back())

window.addEventListener('popstate', (event) => {
  showScreen((event.state && event.state.screen) || 'home')
})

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
    // Nothing can answer a question now.
    clearPending()
    setState('Reconnecting…', 'off')
    retry = Math.min(retry + 1, 5)
    connectTimer = setTimeout(connect, retry * 800)
  })

  socket.addEventListener('error', () => {
    // A close follows, which is where the retry is scheduled.
  })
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
      say('Paired.')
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
    case 'ping':
      document.body.classList.remove('pinged')
      void document.body.offsetWidth
      document.body.classList.add('pinged')
      if (navigator.vibrate) navigator.vibrate([40, 60, 40])
      say('The computer is pinging you.')
      break
    case 'clip':
      // The clipboard lives on the keyboard remote: the computer's text lands in the field, where it
      // can be read, copied by hand, or sent straight back.
      showClipboard(String(message.text || ''))
      break
    case 'clip':
      // The clipboard lives on the keyboard remote: the computer's text lands in the field, where it
      // can be read, copied by hand, or sent straight back.
      showClipboard(String(message.text || ''))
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
      if (document.body.dataset.screen === 'shelves') openShelves()
      else if (document.body.dataset.screen === 'tiles') openTiles()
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
// A finger moves by parts of a pixel on a phone screen, and a cursor moves by whole ones. The parts
// are kept here and added to the next event, so a slow, careful drag still moves the pointer instead
// of being rounded away one event at a time.
let carryX = 0
let carryY = 0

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
    carryX = 0
    carryY = 0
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
  carryX += dx * PIXELS
  carryY += dy * PIXELS
  const stepX = Math.trunc(carryX)
  const stepY = Math.trunc(carryY)
  if (!stepX && !stepY) return
  carryX -= stepX
  carryY -= stepY
  send({ t: 'move', dx: stepX, dy: stepY })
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
  carryX = 0
  carryY = 0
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

// The clipboard, two taps: the computer's text comes into the field, and the field's text goes back
// as the computer's clipboard. The field is where text lives on this remote, so the two share it.
function showClipboard(text) {
  if (!text) {
    say("The computer's clipboard is empty.")
    return
  }
  const field = el('typing')
  field.value = text
  field.select()
  // A browser on plain http may take this, and ignores the refusal where it may not.
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).catch(() => {})
  say("Copied from the computer's clipboard.")
}

el('clip-get').addEventListener('click', () => {
  if (send({ t: 'clip-get' })) say("Reading the computer's clipboard…")
  else say('The computer is not connected.')
})

el('clip-send').addEventListener('click', () => {
  const field = el('typing')
  const text = field.value
  if (!text) {
    say('Type something first.')
    return
  }
  if (!send({ t: 'clip', text })) {
    say('The computer is not connected.')
    return
  }
  field.value = ''
  say("Copied to the computer's clipboard.")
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

// --- What the phone says about itself -------------------------------------------------------

// Only the installed Android app has a native side; a browser forwards no notifications.
const bridge = window.NetConnect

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

// --- Shelves: the top levels, their sorts, then their tiles --------------------------------------
//
// The launcher's shelf row is three steps deep, and the phone walks the same steps: the top levels in
// the order its tab row draws them (Applications, Extensions, Games, Hubs, Media, Shopping), the sorts
// of the level in view (Native and Web under Applications, Stores and Titles under Games), and the
// tiles of one sort. A level with a single list has no step of its own and opens its tiles straight
// away. A sort whose tiles carry platforms, as Titles does, draws that row above the grid, and the
// search field narrows what is already on the phone.

// What the screens read before the computer has answered. The answer replaces this list on every
// visit, because the computer also says which levels its console view leaves to the desktop view.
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
  { id: 'extensions', label: 'Extensions', desktopOnly: false, chips: [] },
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
  { id: 'media', label: 'Media', desktopOnly: false, chips: [] },
  {
    id: 'shopping',
    label: 'Shopping',
    desktopOnly: false,
    chips: [
      { id: 'marketplaces', label: 'Marketplaces' },
      { id: 'electronics', label: 'Electronics' },
      { id: 'computers', label: 'Computers' },
      { id: 'hobbies', label: 'Hobbies' },
      { id: 'home', label: 'Home' },
      { id: 'fashion', label: 'Fashion' },
    ],
  },
]

const CONSOLE_NOTE =
  'The computer is in the console view, so this shelf is for the desktop view. Open the desktop view on the computer to use it.'

let shelvesList = FALLBACK_SHELVES
let shelf = 'apps'
let chip = 'native'
let platform = ''
let tilesRequest = 0
let searchTimer = null

// The shelf in view, as the computer last described it.
function shelfEntry() {
  return shelvesList.find((entry) => entry.id === shelf) || shelvesList[0]
}

function shelfChips() {
  const entry = shelfEntry()
  return entry && Array.isArray(entry.chips) ? entry.chips : []
}

function shelfLabel() {
  const entry = shelfEntry()
  return entry ? entry.label : 'Shelves'
}

function chipLabel() {
  const sort = shelfChips().find((row) => row.id === chip)
  return sort ? sort.label : ''
}

// The two steps above the tiles are lists of rows, drawn the way the remotes are: one full-width row
// per thing, with its name and a short line under it.
function renderRows(box, entries, pick) {
  box.textContent = ''
  for (const entry of entries) {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'remote'
    button.setAttribute('role', 'listitem')
    const text = document.createElement('span')
    text.className = 'remote-text'
    const name = document.createElement('strong')
    name.textContent = entry.label
    text.append(name)
    if (entry.detail) {
      const line = document.createElement('span')
      line.textContent = entry.detail
      text.append(line)
    }
    button.append(text)
    button.addEventListener('click', () => pick(entry))
    box.append(button)
  }
}

// The top levels, with the count the computer gave, and a word about one its console view leaves off.
function renderShelfList() {
  const entries = shelvesList.map((entry) => ({
    id: entry.id,
    label: entry.label,
    detail: entry.desktopOnly
      ? 'Off while the computer is in the console view'
      : entry.count
        ? entry.count === 1
          ? '1 item'
          : `${entry.count} items`
        : 'Empty',
  }))
  renderRows(el('shelf-list'), entries, (entry) => openShelf(entry.id))
}

function renderSortList() {
  el('sort-title').textContent = shelfLabel()
  const entries = shelfChips().map((entry) => ({ id: entry.id, label: entry.label }))
  renderRows(el('sort-list'), entries, (entry) => openSort(entry.id))
}

// One step down, always through history, so the header arrow and the phone's Back key agree.
function step(name) {
  history.pushState({ screen: name }, '')
  showScreen(name)
}

function openShelf(id) {
  shelf = id
  platform = ''
  el('tiles-search').value = ''
  const chips = shelfChips()
  chip = chips.length ? chips[0].id : ''
  step(chips.length > 1 ? 'sorts' : 'tiles')
}

function openSort(id) {
  chip = id
  platform = ''
  el('tiles-search').value = ''
  step('tiles')
}

function tilesNote(text) {
  const line = el('tiles-note')
  line.textContent = text
  line.hidden = !text
}

// The platforms of the sort in view, in the order the computer listed them. A sort without them, or
// with a single one, draws no row: there would be nothing to choose. A search steps the row aside,
// because its answer comes from every platform at once.
function renderPlatforms(groups) {
  const box = el('platforms')
  if (!groups.some((row) => row.id === platform)) platform = groups.length ? groups[0].id : ''
  box.hidden = Boolean(el('tiles-search').value.trim()) || groups.length < 2
  box.textContent = ''
  for (const group of groups) {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'chip'
    button.dataset.platform = group.id
    button.setAttribute('role', 'tab')
    button.textContent = group.label
    button.addEventListener('click', () => {
      if (platform === group.id) return
      platform = group.id
      loadTiles()
    })
    box.append(button)
  }
  markPlatforms()
}

function markPlatforms() {
  const box = el('platforms')
  if (!box) return
  for (const tab of box.querySelectorAll('.chip')) {
    const on = tab.dataset.platform === platform
    tab.classList.toggle('on', on)
    tab.setAttribute('aria-selected', on ? 'true' : 'false')
  }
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
    // The second line says what the tile is: a platform, a host, a program's folder. Under a platform
    // row it would repeat the name already pressed, so a tile of that platform leaves it off.
    if (tile.detail && (el('platforms').hidden || tile.group !== platform)) {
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
  const result = await call('library.launch', shelf, chip, tile.id)
  if (!result.ok) {
    tilesNote(result.error)
    return
  }
  const answer = result.value || {}
  tilesNote(answer.ok === false ? answer.error || `${tile.name} did not start.` : `Launched ${tile.name}`)
}

// What the computer answered for the sort in view: its platforms, and the tiles of the platform in
// view, or of a search that was made across all of them.
function showTiles(answer) {
  const groups = Array.isArray(answer.groups) ? answer.groups : []
  const tiles = Array.isArray(answer.tiles) ? answer.tiles : []
  const searched = el('tiles-search').value.trim()
  if (answer.group && !groups.some((row) => row.id === platform)) platform = answer.group
  renderPlatforms(groups)
  renderTiles(tiles)
  if (tiles.length > 0) tilesNote('')
  else tilesNote(searched ? `Nothing here matches “${searched}”.` : 'Nothing on this shelf yet.')
}

async function loadTiles() {
  const entry = shelfEntry()
  const query = el('tiles-search').value.trim()
  el('tiles-title').textContent = chipLabel() ? `${shelfLabel()} · ${chipLabel()}` : shelfLabel()
  // A shelf the computer's console view leaves to the desktop view is not asked for at all: the phone
  // says why it is empty instead of showing tiles that would be refused.
  if (entry && entry.desktopOnly) {
    ++tilesRequest
    el('tiles-grid').textContent = ''
    el('platforms').hidden = true
    tilesNote(CONSOLE_NOTE)
    return
  }
  const request = ++tilesRequest
  tilesNote('Loading…')
  el('tiles-grid').textContent = ''
  // The computer narrows the list, because a sort can hold thousands of titles: one platform, or the
  // matches of a search that spans them all.
  const result = await call('library.tiles', shelf, chip, query ? '' : platform, query)
  if (request !== tilesRequest) return
  if (!result.ok) {
    tilesNote(result.error)
    return
  }
  showTiles(result.value || {})
}

// The shelves are read again on every visit: the computer may have changed its view since the last
// one, and that changes which levels are off.
async function refreshShelves() {
  const result = await call('library.shelves')
  if (!result.ok || !Array.isArray(result.value) || result.value.length === 0) return
  shelvesList = result.value
  // The level or the sort the phone was on may be gone from the answer, so both are checked.
  if (!shelvesList.some((entry) => entry.id === shelf)) shelf = shelvesList[0].id
  const chips = shelfChips()
  if (!chips.some((entry) => entry.id === chip)) chip = chips.length ? chips[0].id : ''
}

async function openShelves() {
  await refreshShelves()
  renderShelfList()
}

async function openTiles() {
  await refreshShelves()
  el('tiles-search').value = ''
  platform = ''
  await loadTiles()
}

// A pause of a fifth of a second sends one ask per word rather than one per letter.
el('tiles-search').addEventListener('input', () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => loadTiles(), 220)
})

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

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') {
    // A finger that goes away with the page is not still dragging: let go before the socket does.
    releaseGesture()
    pointers.clear()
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

loadTheme()
connect()
