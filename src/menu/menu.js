'use strict'

// The card's own script: it draws the rows the launcher hands it, keeps one of them focused, and
// asks the launcher to run the focused one. Movement comes from the pad (the launcher sends it) or
// from the arrow keys, so the panel can be driven with a keyboard on a desk as well as a couch.

const api = window.netshell

const rowsEl = document.getElementById('rows')
const gameEl = document.getElementById('game')

let items = []
let focus = 0
let canvas = []

function enabledIndexes() {
  return items.reduce((list, item, index) => (item.enabled ? [...list, index] : list), [])
}

function firstEnabled() {
  const open = enabledIndexes()
  return open.length > 0 ? open[0] : -1
}

// The card holds as many rows as it has, so it tells the launcher how tall that is: the menu window
// is the card, and a window kept at a fixed height loses its last rows — Mute among them — as soon as
// one more is added. The launcher caps the request at the screen; the list then scrolls, and reveal()
// keeps the pad's row in view.
function fitToContent() {
  if (!api || typeof api.menuResize !== 'function') return
  const card = document.getElementById('card')
  const gap = parseFloat(getComputedStyle(rowsEl).rowGap) || 0
  // Section labels are rows in the list too, so every direct child is measured rather than the
  // item rows alone; otherwise adding a heading would push Mute off the bottom again.
  const children = Array.from(rowsEl.children)
  let rowsHeight = 0
  for (const child of children) rowsHeight += child.getBoundingClientRect().height
  rowsHeight += gap * Math.max(0, children.length - 1)
  // The head, the hints and the padding are the same whether or not the rows are scrolling.
  const chrome = card.offsetHeight - rowsEl.offsetHeight
  api.menuResize(Math.ceil(chrome + rowsHeight + 20))
}

function reveal() {
  const row = canvas[focus]
  if (row) row.scrollIntoView({ block: 'nearest' })
}

function render() {
  rowsEl.textContent = ''
  let section = ''
  canvas = items.map((item, index) => {
    // The card groups its rows the way it is read: what happens to the game, what happens to the
    // music, and the shell itself. The heading is a list item so the scroll band moves as one.
    if (item.section && item.section !== section) {
      section = item.section
      const heading = document.createElement('li')
      heading.className = 'menu-section'
      heading.setAttribute('role', 'presentation')
      heading.textContent = section
      rowsEl.append(heading)
    }
    const row = document.createElement('li')
    row.className = 'row'
    row.setAttribute('role', 'menuitem')
    row.dataset.index = String(index)
    if (!item.enabled) row.classList.add('disabled')
    if (index === focus) row.classList.add('focused')

    const icon = document.createElement('span')
    icon.className = 'icon'
    icon.setAttribute('aria-hidden', 'true')
    icon.textContent = item.icon || ''
    row.append(icon)

    const label = document.createElement('span')
    label.className = 'label'
    label.textContent = item.label
    row.append(label)

    if (item.detail) {
      const detail = document.createElement('span')
      detail.className = 'detail'
      detail.textContent = item.detail
      row.append(detail)
    }

    // A click is a real mouse, for a desk; the pad goes through the same act().
    row.addEventListener('click', () => {
      focus = index
      render()
      act()
    })

    rowsEl.append(row)
    return row
  })
  fitToContent()
  reveal()
}

function paintFocus() {
  for (const row of canvas) row.classList.toggle('focused', Number(row.dataset.index) === focus)
  reveal()
}

function move(delta) {
  const open = enabledIndexes()
  if (open.length === 0) return
  const at = open.indexOf(focus)
  const from = at === -1 ? (delta > 0 ? -1 : 0) : at
  const next = from + delta
  focus = open[next < 0 ? open.length - 1 : next >= open.length ? 0 : next]
  paintFocus()
}

async function act() {
  const item = items[focus]
  if (!item || !item.enabled) return
  try {
    const result = await api.menuAction(item.id)
    // Resume and Exit game close the card from the launcher's side; the rest leave it open.
    if (!result || result.open !== false) await refresh()
  } catch {
    // a row that failed leaves the card as it is; the next press can try again
  }
}

function apply(state) {
  items = Array.isArray(state && state.items) ? state.items : []
  if (!items.some((item, index) => index === focus && item.enabled)) {
    focus = firstEnabled()
  }
  const game = String((state && state.game) || '')
  gameEl.textContent = game
  gameEl.hidden = game.length === 0
  render()
}

async function refresh() {
  try {
    apply(await api.menuState())
  } catch {
    // the launcher went away with the card; nothing to draw
  }
}

document.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
    move(1)
    event.preventDefault()
  } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
    move(-1)
    event.preventDefault()
  } else if (event.key === 'Enter' || event.key === ' ') {
    act()
    event.preventDefault()
  } else if (event.key === 'Escape' || event.key === 'Backspace') {
    api.menuClose()
    event.preventDefault()
  }
})

if (api && typeof api.onMenuNav === 'function') {
  api.onMenuNav((event) => {
    if (!event) return
    if (event.type === 'move') move(event.delta > 0 ? 1 : -1)
    else if (event.type === 'confirm') act()
  })
}

if (api && typeof api.onMenuState === 'function') api.onMenuState((state) => apply(state))
if (api && typeof api.menuState === 'function') refresh()

// The card wears the shell's theme like every other window: the accent on its focused row, the font
// the user picked, and a wash of the same colour behind the title. The card is hidden rather than
// destroyed between uses, so a theme changed in Settings reaches it while it is out of sight.
if (window.applyNetShellTheme) {
  const applyPrefs = (prefs) => window.applyNetShellTheme(prefs || {})
  if (api && typeof api.prefs === 'function') {
    api.prefs()
      .then(applyPrefs)
      .catch(() => {})
  }
  if (api && typeof api.onPrefs === 'function') api.onPrefs(applyPrefs)
}
