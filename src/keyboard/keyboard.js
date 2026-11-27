'use strict'

// The on-screen keyboard page: it draws GridShell's key grid, keeps the selection, shift, caps and
// modifier state, and hands every key to the main process to be typed into the focused window. All
// navigation arrives as actions from electron/keyboard.js, since the window itself never has focus.

const api = window.keyboard
const beforeEl = document.getElementById('before')
const afterEl = document.getElementById('after')
const rowsEl = document.getElementById('rows')
const hintEl = document.getElementById('hint')

const VK = {
  TAB: 0x09,
  ENTER: 0x0d,
  BACK: 0x08,
  LEFT: 0x25,
  UP: 0x26,
  RIGHT: 0x27,
  DOWN: 0x28,
  SPACE: 0x20,
  CTRL: 0x11,
  ALT: 0x12,
  WIN: 0x5b,
}

const SHIFT_TAP_MS = 350 // a second tap inside this window locks (caps lock)
const NORMAL_HINT = 'D-pad move · R-stick move window · A type · X backspace · Y space · R3 shift · B close'
const NINTENDO_HINT = 'D-pad move · R-stick move window · B type · Y backspace · X space · R3 shift · A close'

function charKey(char, shifted) {
  return { label: char, shift: shifted || '', action: 'char', char }
}

// GridShell's layout, row for row: symbol row on its own, then numbers, qwerty, home, letters, the
// lone Up key, and the modifiers + space + arrow cluster. The indents keep the stagger of a real
// keyboard and line Up over Down.
const LAYOUT = [
  { indent: 0, keys: '~!@#$%^&*()_+'.split('').map((char) => charKey(char)) },
  {
    indent: 0,
    keys: [
      charKey('`'),
      ...'1234567890-='.split('').map((char) => charKey(char)),
      { label: 'Bksp', action: 'backspace', compact: '⌫' },
    ],
  },
  {
    indent: 0,
    keys: [
      { label: 'Tab', action: 'key', vk: VK.TAB },
      ...'qwertyuiop'.split('').map((char) => charKey(char)),
      charKey('[', '{'),
      charKey(']', '}'),
      charKey('\\', '|'),
    ],
  },
  {
    indent: 0,
    keys: [
      { label: 'Shift', action: 'shift', compact: '⇧' },
      ...'asdfghjkl'.split('').map((char) => charKey(char)),
      charKey(';', ':'),
      charKey("'", '"'),
      { label: 'Enter', action: 'key', vk: VK.ENTER, compact: '⏎' },
    ],
  },
  {
    indent: 40,
    keys: [
      ...'zxcvbnm'.split('').map((char) => charKey(char)),
      charKey(',', '<'),
      charKey('.', '>'),
      charKey('/', '?'),
    ],
  },
  { indent: 500, keys: [{ label: 'Up', action: 'key', vk: VK.UP, compact: '↑' }] },
  {
    indent: 120,
    keys: [
      { label: 'Ctrl', action: 'modifier', vk: VK.CTRL },
      { label: 'Alt', action: 'modifier', vk: VK.ALT },
      { label: 'Win', action: 'modifier', vk: VK.WIN, compact: '⊞' },
      { label: 'Space', action: 'space', wide: true },
      { label: 'Left', action: 'key', vk: VK.LEFT, compact: '←' },
      { label: 'Down', action: 'key', vk: VK.DOWN, compact: '↓' },
      { label: 'Right', action: 'key', vk: VK.RIGHT, compact: '→' },
      { label: 'Done', action: 'done', compact: 'OK' },
    ],
  },
]

let selectedRow = 0
let selectedCol = 0
let text = ''
let cursor = 0
let shift = false
let caps = false
let lastShiftAt = 0
const modifiers = new Set()

const keyEls = []
for (const row of LAYOUT) {
  const rowEl = document.createElement('div')
  rowEl.className = 'row'
  rowEl.style.setProperty('--indent', `${row.indent}px`)
  const elements = []
  for (const key of row.keys) {
    const el = document.createElement('span')
    el.className = key.wide ? 'key action wide' : key.action !== 'char' ? 'key action' : 'key'
    const label = document.createElement('span')
    label.className = 'label'
    label.textContent = key.label
    el.append(label)
    if (key.shift) {
      const badge = document.createElement('span')
      badge.className = 'badge'
      badge.textContent = key.shift
      el.append(badge)
    }
    if (key.compact) {
      el.classList.add('compact-label')
      const compact = document.createElement('span')
      compact.className = 'compact'
      compact.textContent = key.compact
      el.append(compact)
    }
    rowEl.append(el)
    elements.push({ el, label })
  }
  rowsEl.append(rowEl)
  keyEls.push(elements)
}

function shiftedChar(key) {
  if (key.shift) return shift ? key.shift : key.char
  return shift ? key.char.toUpperCase() : key.char
}

function render() {
  keyEls.forEach((row, rowIndex) => {
    row.forEach((entry, colIndex) => {
      const key = LAYOUT[rowIndex].keys[colIndex]
      entry.el.classList.toggle('selected', rowIndex === selectedRow && colIndex === selectedCol)
      entry.el.classList.toggle(
        'on',
        (key.action === 'modifier' && modifiers.has(key.vk)) || (key.action === 'shift' && (shift || caps)),
      )
      if (key.action === 'char' && /[a-z]/.test(key.char)) {
        entry.label.textContent = shift ? key.char.toUpperCase() : key.char
      }
    })
  })
  beforeEl.textContent = text.slice(0, cursor)
  afterEl.textContent = text.slice(cursor)
}

function insert(char) {
  text = text.slice(0, cursor) + char + text.slice(cursor)
  cursor += 1
}

function toggleShift() {
  const now = Date.now()
  const double = now - lastShiftAt <= SHIFT_TAP_MS
  lastShiftAt = now
  if (caps) {
    // Any tap while locked turns it off entirely.
    caps = false
    shift = false
  } else if (double) {
    caps = true
    shift = true
  } else {
    shift = !shift
  }
}

// A modifier combination runs a command instead of typing text, so nothing is previewed.
function command(vk) {
  api.combo(vk, [...modifiers])
  modifiers.clear()
}

function press(key) {
  switch (key.action) {
    case 'char': {
      if (modifiers.size && /[a-z0-9]/i.test(key.char)) {
        command(key.char.toUpperCase().charCodeAt(0))
      } else {
        const char = shiftedChar(key)
        api.type(char)
        insert(char)
        if (shift && !caps) shift = false
      }
      break
    }
    case 'key': {
      if (key.vk === VK.LEFT) cursor = Math.max(0, cursor - 1)
      else if (key.vk === VK.RIGHT) cursor = Math.min(text.length, cursor + 1)
      if (modifiers.size) command(key.vk)
      else api.key(key.vk)
      break
    }
    case 'space':
      if (modifiers.size) command(VK.SPACE)
      else {
        api.type(' ')
        insert(' ')
      }
      break
    case 'backspace':
      api.key(VK.BACK)
      if (cursor > 0) {
        text = text.slice(0, cursor - 1) + text.slice(cursor)
        cursor -= 1
      }
      break
    case 'modifier':
      if (modifiers.has(key.vk)) modifiers.delete(key.vk)
      else modifiers.add(key.vk)
      break
    case 'shift':
      toggleShift()
      break
    case 'done':
      api.close()
      break
    default:
      break
  }
  render()
}

function move(rowDelta, colDelta) {
  const nextRow = Math.min(LAYOUT.length - 1, Math.max(0, selectedRow + rowDelta))
  selectedRow = nextRow
  selectedCol = Math.min(LAYOUT[nextRow].keys.length - 1, Math.max(0, selectedCol + colDelta))
  render()
}

// A fresh keyboard each time it opens: it is typing into a new, unknown context, not continuing a
// previous session.
function reset() {
  text = ''
  cursor = 0
  shift = false
  caps = false
  lastShiftAt = 0
  selectedRow = 0
  selectedCol = 0
  modifiers.clear()
  render()
}

const ACTIONS = {
  up: () => move(-1, 0),
  down: () => move(1, 0),
  left: () => move(0, -1),
  right: () => move(0, 1),
  accept: () => press(LAYOUT[selectedRow].keys[selectedCol]),
  backspace: () => press({ action: 'backspace' }),
  space: () => press({ action: 'space' }),
  shift: () => {
    toggleShift()
    render()
  },
  reset,
}

// The selected key and the panel edge use the same accent as the launcher.
function applyPrefs(prefs) {
  if (typeof window.applyNetShellTheme === 'function') window.applyNetShellTheme(prefs || {})
}

if (api) {
  if (api.prefs) api.prefs().then(applyPrefs).catch(() => applyPrefs({}))
  if (api.onPrefs) api.onPrefs(applyPrefs)
  if (api.onHint) {
    api.onHint((nintendo) => {
      hintEl.textContent = nintendo ? NINTENDO_HINT : NORMAL_HINT
    })
  }
  api.onAction((action) => {
    const run = ACTIONS[action]
    if (run) run()
  })
}

render()
