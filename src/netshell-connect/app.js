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
  el('tabs').hidden = false
  el('title').textContent = host || 'NetShell Connect'
  showScreen(screen)
}

function showPair(noteText) {
  mainSection.hidden = true
  el('tabs').hidden = true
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
const tabs = [...document.querySelectorAll('.tab')]
let screen = 'mouse'

function showScreen(name) {
  screen = name
  for (const item of screens) item.hidden = item.dataset.screen !== name
  for (const item of tabs) item.classList.toggle('on', item.dataset.tab === name)
  document.body.dataset.screen = name
  // The phone's keyboard belongs to the keys screen, so leaving it puts that keyboard away too.
  if (name !== 'keys') el('typing').blur()
  if (name === 'phone') renderNotifyState()
}

for (const tab of tabs) {
  tab.addEventListener('click', () => showScreen(tab.dataset.tab))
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
    return
  }
  if (!socket || socket.readyState > WebSocket.OPEN) connect()
})

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {})
  })
}

renderNotifyState()
connect()
