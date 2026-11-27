'use strict'

const api = window.netshell
const input = document.getElementById('search')
const gridEl = document.getElementById('grid')
const defaultGridEl = document.getElementById('default-grid')
const programsEl = document.getElementById('programs')
const emptyEl = document.getElementById('empty')
const romsEl = document.getElementById('roms')
const romPlatformsEl = document.getElementById('rom-platforms')
const romGamesEl = document.getElementById('rom-games')
const romsNoteEl = document.getElementById('roms-note')
const powerButton = document.getElementById('power')
const powerMenu = document.getElementById('power-menu')
const addButton = document.getElementById('add')
const addWrap = addButton.parentElement
const addMenu = document.getElementById('add-menu')
const siteForm = document.getElementById('site-form')
const appForm = document.getElementById('app-form')
const appName = document.getElementById('app-name')
const siteUrl = document.getElementById('site-url')
const siteName = document.getElementById('site-name')
const siteError = document.getElementById('site-error')
const editForm = document.getElementById('edit-form')
const editTitle = document.getElementById('edit-title')
const editName = document.getElementById('edit-name')
const editUrl = document.getElementById('edit-url')
const editTargetRow = document.getElementById('edit-target-row')
const editTarget = document.getElementById('edit-target')
const editBrowse = document.getElementById('edit-browse')
const editIconPreview = document.getElementById('edit-icon-preview')
const editIconChoose = document.getElementById('edit-icon-choose')
const editIconReset = document.getElementById('edit-icon-reset')
const editError = document.getElementById('edit-error')
const editRemove = document.getElementById('edit-remove')
const editCancel = document.getElementById('edit-cancel')
const tabApps = document.getElementById('tab-apps')
const tabWeb = document.getElementById('tab-web')
const tabGaming = document.getElementById('tab-gaming')
const settingsButton = document.getElementById('settings-button')
const settingsView = document.getElementById('settings')
const settingsBack = document.getElementById('settings-back')
const settingsTabs = Array.from(document.querySelectorAll('.settings-tab'))
const settingsPanes = Array.from(document.querySelectorAll('.settings-pane'))
const settingsHeading = document.getElementById('settings-heading')
const settingsSubtitle = document.getElementById('settings-subtitle')
const ledColour = document.getElementById('led-colour')
const ledDots = document.getElementById('led-dots')
const ledNote = document.getElementById('led-note')
const ledProfileNote = document.getElementById('led-profile-note')
const ledReset = document.getElementById('led-reset')
const pointerEnabled = document.getElementById('pointer-enabled')
const pointerSpeed = document.getElementById('pointer-speed')
const pointerSpeedValue = document.getElementById('pointer-speed-value')
const pointerDeadzone = document.getElementById('pointer-deadzone')
const pointerDeadzoneValue = document.getElementById('pointer-deadzone-value')
const pointerCurve = document.getElementById('pointer-curve')
const pointerCurveValue = document.getElementById('pointer-curve-value')
const triggerMode = document.getElementById('trigger-mode')
const triggerStrength = document.getElementById('trigger-strength')
const triggerStrengthValue = document.getElementById('trigger-strength-value')
const uiFontSelect = document.getElementById('ui-font')
const accentSwatches = document.getElementById('accent-swatches')
const accentCustom = document.getElementById('accent-custom')
const backdropDim = document.getElementById('backdrop-dim')
const backdropDimValue = document.getElementById('backdrop-dim-value')
const controllerStatus = document.getElementById('controller-status')
const aboutVersion = document.getElementById('about-version')
const aboutElectron = document.getElementById('about-electron')
const switchShell = document.getElementById('switch-shell')
const switchShellNote = document.getElementById('switch-shell-note')
const startIconsEl = document.getElementById('start-icons')
const startImagePreview = document.getElementById('start-image-preview')
const startImageName = document.getElementById('start-image-name')
const startImageBrowse = document.getElementById('start-image-browse')
const startImageClear = document.getElementById('start-image-clear')
const wifiStatus = document.getElementById('wifi-status')
const wifiDetail = document.getElementById('wifi-detail')
const wifiScan = document.getElementById('wifi-scan')
const wifiDisconnect = document.getElementById('wifi-disconnect')
const wifiRadio = document.getElementById('wifi-radio')
const wifiNote = document.getElementById('wifi-note')
const wifiNetworks = document.getElementById('wifi-networks')
const wifiPassword = document.getElementById('wifi-password')
const wifiPasswordTitle = document.getElementById('wifi-password-title')
const wifiPasswordInput = document.getElementById('wifi-password-input')
const wifiPasswordConnect = document.getElementById('wifi-password-connect')
const wifiPasswordCancel = document.getElementById('wifi-password-cancel')
const wifiPasswordError = document.getElementById('wifi-password-error')
const bluetoothStatus = document.getElementById('bluetooth-status')
const bluetoothDetail = document.getElementById('bluetooth-detail')
const bluetoothRadio = document.getElementById('bluetooth-radio')
const bluetoothScan = document.getElementById('bluetooth-scan')
const bluetoothNote = document.getElementById('bluetooth-note')
const bluetoothDevices = document.getElementById('bluetooth-devices')
const audioOutputStatus = document.getElementById('audio-output-status')
const audioInputStatus = document.getElementById('audio-input-status')
const audioOutputDevices = document.getElementById('audio-output-devices')
const audioInputDevices = document.getElementById('audio-input-devices')
const audioOutputVolume = document.getElementById('audio-output-volume')
const audioInputVolume = document.getElementById('audio-input-volume')
const audioOutputLevel = document.getElementById('audio-output-level')
const audioInputLevel = document.getElementById('audio-input-level')
const audioOutputMute = document.getElementById('audio-output-mute')
const audioInputMute = document.getElementById('audio-input-mute')
const displayStatus = document.getElementById('display-status')
const displayMonitors = document.getElementById('display-monitors')
const displayNote = document.getElementById('display-note')
const displayBrightness = document.getElementById('display-brightness')
const displayBrightnessValue = document.getElementById('display-brightness-value')
const displayBrightnessNote = document.getElementById('display-brightness-note')
const powerStatus = document.getElementById('power-status')
const powerDetail = document.getElementById('power-detail')
const powerPlans = document.getElementById('power-plans')
const powerActions = document.getElementById('power-actions')

let wifiState = {}
let bluetoothState = {}
let pendingWifi = null
let wifiScanning = false
let bluetoothScanning = false
let audioState = { output: { devices: [], level: 0, mute: false }, input: { devices: [], level: 0, mute: false } }
let powerState = { battery: null, plans: [], active: '' }
let powerActionsBuilt = false
let windowedMode = false
let shellState = 'netshell'

const POWER_ACTIONS = [
  { id: 'lock', label: 'Lock' },
  { id: 'sleep', label: 'Sleep' },
  { id: 'restart', label: 'Restart' },
  { id: 'shutdown', label: 'Shut down', danger: true },
]

// Exiting is only available in windowed mode; while NetShell is the shell there is no quit action.
function powerActionList() {
  return windowedMode ? [...POWER_ACTIONS, { id: 'exit', label: 'Exit NetShell' }] : POWER_ACTIONS
}

let sites = []
let apps = []
let games = []
let defaultVisible = []
let addedVisible = []
let programsVisible = []
let romState = { root: '', platforms: [] }
let romPlatform = ''
let romsLoaded = false
let romsLoading = false
let loaded = false
let editing = null
let tab = 'apps' // the Apps tab is the launcher's front page

// The pad's lights: a lightbar colour and a five-bit dot pattern, matching electron/leds.js.
const DEFAULT_LEDS = { colour: '#0000ff', pattern: 0x04 }
let leds = { ...DEFAULT_LEDS }
let ledTimer = null
let ledsMirrored = false

// The controller pointer: the left stick and triggers driving the desktop mouse, and its feel.
// The mapping itself lives in electron/pointer.js; this only holds the saved choices.
let pointer = { enabled: true, speed: 18, deadzone: 0.15, curve: 1.3 }
let pointerTimer = null

// The DualSense trigger motors use a fixed preset; the virtual Xbox pad cannot forward game effects.
let triggerEffects = { mode: 'off', strength: 60 }
let triggerTimer = null

function matches(item, query) {
  if (tab === 'web') return item.name.toLowerCase().includes(query) || item.url.toLowerCase().includes(query)
  // A program's tile shows its shorter label, so searching for what is on the tile finds it.
  const label = String(item.label || '').toLowerCase()
  return item.name.toLowerCase().includes(query) || label.includes(query)
}

const nameCollator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true })

function alphabetical(list) {
  return list.slice().sort((a, b) => nameCollator.compare(String(a.name || ''), String(b.name || '')))
}

function groupsForTab() {
  if (tab === 'web') {
    return {
      defaults: sites.filter((site) => site.builtin),
      added: sites.filter((site) => !site.builtin),
    }
  }
  if (tab === 'apps') {
    // NetShell's own programs have their own rail beside the grid, so the grid holds the rest.
    return {
      defaults: apps.filter((program) => program.permanent && !program.shipped),
      added: apps.filter((program) => !program.permanent),
    }
  }
  return { defaults: games, added: [] }
}

function applyFilter() {
  const query = input.value.trim().toLowerCase()
  const groups = groupsForTab()
  const pick = (list) => (query ? list.filter((item) => matches(item, query)) : list)
  // The Web tab's built-in sites and the gaming roster read A to Z; the Apps tab keeps its shipped
  // order, and user-added tiles are alphabetical on every tab.
  const sortDefaults = tab === 'web' || tab === 'gaming'
  defaultVisible = sortDefaults ? alphabetical(pick(groups.defaults)) : pick(groups.defaults)
  addedVisible = alphabetical(pick(groups.added))
  programsVisible = tab === 'apps' ? pick(apps.filter((program) => program.shipped)) : []
  render()
}

function icon(name) {
  const glyph = document.createElement('span')
  glyph.className = 'icon'
  glyph.textContent = name
  return glyph
}

// The site's own logo, via Google's favicon service; a globe glyph stands in when there is no
// address to ask about or the image cannot be fetched.
function logoUrl(url) {
  try {
    return `https://www.google.com/s2/favicons?sz=64&domain=${encodeURIComponent(new URL(url).hostname)}`
  } catch {
    return ''
  }
}

function iconNode(site) {
  const globe = document.createElement('span')
  globe.className = 'globe'
  // The icon NetShell already fetched for this site; the favicon service is the live fallback
  // while that first fetch is still running, and a globe glyph covers the sites that have neither.
  const src = (site && site.icon) || (site ? logoUrl(site.url) : '')
  if (!src) {
    globe.append(icon('public'))
    return globe
  }
  const logo = document.createElement('img')
  logo.className = 'tile-logo'
  logo.alt = ''
  logo.decoding = 'async'
  logo.src = src
  logo.addEventListener('error', () => globe.replaceChildren(icon('public')))
  globe.append(logo)
  return globe
}

function tileFor(item) {
  if (tab === 'web') return siteTile(item)
  if (tab === 'gaming') return gameTile(item)
  return appTile(item)
}

function tileShell(item, label) {
  const tile = document.createElement('button')
  tile.type = 'button'
  tile.className = 'tile'
  tile.setAttribute('role', 'option')
  tile.title = label
  return tile
}

function tileRemove(item, onRemove) {
  const remove = document.createElement('span')
  remove.className = 'tile-remove'
  remove.setAttribute('role', 'button')
  remove.setAttribute('aria-label', `Remove ${item.name}`)
  remove.title = `Remove ${item.name}`
  remove.append(icon('close'))
  remove.addEventListener('click', async (event) => {
    event.stopPropagation()
    if (api) await onRemove()
  })
  return remove
}

function tileEdit(item, onEdit) {
  const edit = document.createElement('span')
  edit.className = 'tile-edit'
  edit.setAttribute('role', 'button')
  edit.setAttribute('aria-label', `Edit ${item.name}`)
  edit.title = `Edit ${item.name}`
  edit.append(icon('edit'))
  edit.addEventListener('click', (event) => {
    event.stopPropagation()
    onEdit()
  })
  return edit
}

function siteTile(site) {
  const tile = tileShell(site, `${site.name} — ${site.url}`)

  const iconWrap = document.createElement('span')
  iconWrap.className = 'tile-icon'
  iconWrap.append(iconNode(site))

  const name = document.createElement('span')
  name.className = 'tile-name'
  name.textContent = site.name

  tile.append(iconWrap, name)
  if (!site.builtin) {
    tile.append(
      tileEdit(site, () => openEdit('site', site)),
      tileRemove(site, async () => {
        const result = await api.removeSite(site.id)
        if (result && result.ok) setSites(result)
      }),
    )
  }
  tile.addEventListener('click', () => launchSite(site))
  return tile
}

// The icon Windows gave the program when it was added; a glyph stands in when there is none.
function appIconNode(program) {
  const wrap = document.createElement('span')
  wrap.className = 'globe'
  if (program.icon) {
    const image = document.createElement('img')
    image.className = 'app-icon'
    image.alt = ''
    image.src = program.icon
    wrap.append(image)
  } else {
    // A program with no icon of its own draws its glyph, which NetShell's own programs set.
    wrap.append(icon(program.glyph || 'apps'))
  }
  return wrap
}

function appTile(program) {
  // NetShell's own programs carry a short label for the tile; the full name is kept for messages.
  const label = program.label || program.name
  const tile = tileShell(program, label)

  const iconWrap = document.createElement('span')
  iconWrap.className = 'tile-icon'
  iconWrap.append(appIconNode(program))

  const name = document.createElement('span')
  name.className = 'tile-name'
  name.textContent = label

  tile.append(iconWrap, name)
  if (!program.permanent) {
    tile.append(tileEdit(program, () => openEdit('app', program)))
    const remove = tileRemove(program, async () => {
      const result = await api.removeProgram(program.id)
      if (result && result.ok) setApps(result)
    })
    tile.append(remove)
  }
  tile.addEventListener('click', () => launchProgram(program))
  return tile
}

// A game tile's picture: the launcher's own icon when it is on this PC, its initial when it is not.
function gameIconNode(game) {
  const wrap = document.createElement('span')
  wrap.className = 'globe'
  if (game.icon) {
    const image = document.createElement('img')
    image.className = 'app-icon'
    image.alt = ''
    image.src = game.icon
    wrap.append(image)
  } else {
    const initial = document.createElement('span')
    initial.className = 'tile-initial'
    initial.textContent = (String(game.name || '').trim().charAt(0) || '?').toUpperCase()
    wrap.append(initial)
  }
  return wrap
}

// A launcher on the Gaming tab. The set is fixed, so there is nothing to remove; one that is not on
// this PC yet is dimmed and does nothing until it is installed.
function gameTile(game) {
  const missing = !game.target
  const tile = tileShell(game, missing ? `${game.name} — not on this PC` : game.name)
  if (missing) tile.classList.add('missing')

  const iconWrap = document.createElement('span')
  iconWrap.className = 'tile-icon'
  iconWrap.append(gameIconNode(game))

  const name = document.createElement('span')
  name.className = 'tile-name'
  name.textContent = game.name

  tile.append(iconWrap, name)
  if (!missing) tile.addEventListener('click', () => launchGame(game))
  return tile
}

function render() {
  renderRoms()
  defaultGridEl.textContent = ''
  gridEl.textContent = ''
  programsEl.textContent = ''
  defaultGridEl.hidden = true
  gridEl.hidden = true
  programsEl.hidden = true
  document.body.classList.remove('has-programs')

  if (!api) {
    emptyEl.hidden = false
    emptyEl.textContent = 'This window only works inside NetShell. Start it with npm start.'
    return
  }

  if (!loaded) {
    emptyEl.hidden = false
    emptyEl.textContent = 'Loading…'
    return
  }

  if (!defaultVisible.length && !addedVisible.length && !programsVisible.length) {
    emptyEl.hidden = false
    if (input.value.trim()) {
      const what = tab === 'web' ? 'web apps' : tab === 'gaming' ? 'gaming apps' : 'apps'
      emptyEl.textContent = `No matching ${what}`
    } else {
      // The Gaming roster is fixed, so that tab only ever comes up empty through a search.
      emptyEl.textContent = tab === 'web' ? 'No web apps yet — add a website with +' : 'No apps yet — add a program with +'
    }
    return
  }

  emptyEl.hidden = true
  const appendTiles = (items, target) => {
    if (!items.length) return
    target.hidden = false
    const fragment = document.createDocumentFragment()
    items.forEach((item) => fragment.append(tileFor(item)))
    target.append(fragment)
  }
  appendTiles(defaultVisible, defaultGridEl)
  appendTiles(addedVisible, gridEl)
  appendTiles(programsVisible, programsEl)
  // The grid keeps clear of the rail: it sits in the right margin, outside the scrolling area.
  document.body.classList.toggle('has-programs', !programsEl.hidden)
}

// The Gaming tab's ROM library: a column of platforms, and the chosen platform's games in the grid
// beside it. The scan is the launcher's own (electron/roms.js), so the tab works with only the
// launcher installed.

async function loadRoms() {
  if (!api || typeof api.roms !== 'function' || romsLoading) return
  romsLoading = true
  try {
    romState = await api.roms()
  } catch {
    romState = { root: '', platforms: [] }
  }
  romsLoading = false
  romsLoaded = true
  // Keep the platform that was picked; fall back to the first one when it has gone.
  if (!romState.platforms.some((platform) => platform.slug === romPlatform)) {
    romPlatform = romState.platforms.length > 0 ? romState.platforms[0].slug : ''
  }
  renderRoms()
}

function romPlatformButton(platform) {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'rom-platform'
  button.setAttribute('role', 'tab')
  button.setAttribute('aria-selected', String(platform.slug === romPlatform))
  button.title = platform.emulator
    ? `${platform.name} — ${platform.emulator}`
    : `${platform.name} — no emulator set up`

  const name = document.createElement('span')
  name.className = 'rom-platform-name'
  name.textContent = platform.name

  const count = document.createElement('span')
  count.className = 'rom-count'
  count.textContent = String(platform.count)

  button.append(name, count)
  button.addEventListener('click', () => {
    romPlatform = platform.slug
    romsNoteEl.hidden = true
    renderRoms()
  })
  return button
}

// A ROM has no icon of its own, so its tile wears the game's initial, the way a launcher that is not
// installed here does.
function romTile(platform, game) {
  const tile = tileShell(game, `${game.title} — ${platform.name}`)

  const iconWrap = document.createElement('span')
  iconWrap.className = 'tile-icon'
  const globe = document.createElement('span')
  globe.className = 'globe'
  const initial = document.createElement('span')
  initial.className = 'tile-initial'
  initial.textContent = (game.title.trim().charAt(0) || '?').toUpperCase()
  globe.append(initial)
  iconWrap.append(globe)

  const name = document.createElement('span')
  name.className = 'tile-name'
  name.textContent = game.title

  tile.append(iconWrap, name)
  // No emulator for the platform yet: the tile stays readable and says why it cannot start.
  if (!platform.emulator) tile.classList.add('missing')
  tile.addEventListener('click', async () => {
    const result = await api.launchRom(platform.slug, game.path)
    if (result && result.ok === false) {
      romsNoteEl.hidden = false
      romsNoteEl.textContent = result.error
    }
  })
  return tile
}

function renderRoms() {
  romsEl.hidden = tab !== 'gaming' || !romsLoaded
  if (romsEl.hidden) return

  const query = input.value.trim().toLowerCase()
  const platform = romState.platforms.find((item) => item.slug === romPlatform) || romState.platforms[0]

  romPlatformsEl.textContent = ''
  romPlatformsEl.hidden = romState.platforms.length === 0
  if (!romPlatformsEl.hidden) {
    const buttons = document.createDocumentFragment()
    romState.platforms.forEach((item) => buttons.append(romPlatformButton(item)))
    romPlatformsEl.append(buttons)
  }

  romGamesEl.textContent = ''
  if (!platform) {
    romGamesEl.hidden = true
    romsNoteEl.hidden = false
    romsNoteEl.textContent = `No ROMs in ${romState.root || 'the ROM root'} yet — a folder per platform with games in it is all it takes.`
    return
  }

  const games = query
    ? platform.games.filter((game) => game.title.toLowerCase().includes(query))
    : platform.games

  romGamesEl.hidden = games.length === 0
  romsNoteEl.hidden = games.length > 0
  if (games.length === 0) {
    romsNoteEl.textContent = query
      ? `No ${platform.name} games match "${input.value.trim()}"`
      : `No ${platform.name} games`
    return
  }

  const tiles = document.createDocumentFragment()
  games.forEach((game) => tiles.append(romTile(platform, game)))
  romGamesEl.append(tiles)
}

async function launchProgram(program) {
  if (!api) return
  await api.launchProgram(program.id)
  input.value = ''
  applyFilter()
}

async function launchGame(game) {
  if (!api) return
  await api.launchGame(game.id)
  input.value = ''
  applyFilter()
}

async function launchSite(site) {
  if (!api) return
  await api.launch(site.id)
  input.value = ''
  applyFilter()
  input.focus()
}

function buildPowerMenu() {
  powerMenu.textContent = ''
  for (const action of powerActionList()) {
    const item = document.createElement('button')
    item.type = 'button'
    item.className = action.danger ? 'power-item danger' : 'power-item'
    item.textContent = action.label
    item.addEventListener('click', async () => {
      powerMenu.hidden = true
      if (api) await api.action(action.id)
    })
    powerMenu.append(item)
  }
}

function setSites(result) {
  const all = Array.isArray(result && result.sites) ? result.sites : []
  const defaults = Array.isArray(result && result.defaults) ? result.defaults : all.filter((site) => site.builtin)
  const added = Array.isArray(result && result.added) ? result.added : all.filter((site) => !site.builtin)
  sites = [...defaults, ...added]
  loaded = true
  applyFilter()
}

function setApps(result) {
  apps = Array.isArray(result && result.programs) ? result.programs : []
  loaded = true
  applyFilter()
}

async function loadPrograms() {
  if (!api) return
  try {
    setApps(await api.programs())
  } catch {
    setApps({ programs: [] })
  }
}

async function loadGames() {
  if (!api) return
  let result
  try {
    result = await api.gaming()
  } catch {
    return // keep what is on screen; the next open tries again
  }
  const next = Array.isArray(result && result.games) ? result.games : []
  // A launcher installed while NetShell ran turns up on the next open; when nothing changed the tab
  // is left as it is, so an open list is not rebuilt.
  if (JSON.stringify(next) === JSON.stringify(games)) return
  games = next
  loaded = true
  applyFilter()
}

// An icon that was still being fetched when the list arrived: swap it in without disturbing the
// text being searched for.
function mergeIcons(result) {
  const list = Array.isArray(result && result.sites) ? result.sites : []
  if (!list.length) return
  const byId = new Map(list.map((site) => [site.id, site]))
  let changed = false
  sites = sites.map((site) => {
    const next = byId.get(site.id)
    if (next && next.icon && next.icon !== site.icon) {
      changed = true
      return { ...site, icon: next.icon }
    }
    return site
  })
  if (!changed || tab !== 'web') return
  applyFilter()
}

async function loadSites() {
  if (!api) {
    render()
    return
  }
  try {
    setSites(await api.sites())
  } catch {
    setSites({ sites: [] })
  }
}

// Newer DualSense revisions wire the outer two LEDs together and the inner two together, so only
// symmetrical patterns can light. Mirroring a mask shows what the pad will actually do.
function mirroredBits(pattern) {
  return (
    ((pattern & 0x01) << 4) |
    ((pattern & 0x10) >> 4) |
    ((pattern & 0x02) << 2) |
    ((pattern & 0x08) >> 2) |
    (pattern & 0x04)
  )
}

// The pad decides which selections are possible, so its capabilities are read with the settings.
async function syncLedCaps() {
  if (api) {
    try {
      const caps = await api.ledCaps()
      ledsMirrored = Boolean(caps && caps.mirrored)
    } catch {
      ledsMirrored = false
    }
  }
  ledNote.hidden = !ledsMirrored
  ledNote.textContent = ledsMirrored ? 'This pad lights its dots in mirror pairs, so patterns stay symmetrical.' : ''
  if (ledsMirrored) {
    const mirrored = mirroredBits(leds.pattern)
    if (mirrored !== leds.pattern) {
      leds.pattern = mirrored
      await applyLeds()
      return
    }
  }
  renderLeds()
}

function buildLeds() {
  for (let bit = 0; bit < 5; bit += 1) {
    const dot = document.createElement('button')
    dot.type = 'button'
    dot.className = 'led-dot'
    dot.dataset.bit = String(bit)
    dot.setAttribute('aria-pressed', 'false')
    dot.setAttribute('aria-label', `Player dot ${bit + 1}`)
    dot.addEventListener('click', () => {
      // On a mirrored pad a click picks the pair, since an odd selection could never be shown.
      leds.pattern ^= ledsMirrored ? (1 << bit) | (1 << (4 - bit)) : 1 << bit
      renderLeds()
      applyLeds()
    })
    ledDots.append(dot)
  }
}

function renderLeds() {
  ledColour.value = leds.colour
  ledDots.querySelectorAll('.led-dot').forEach((dot) => {
    dot.setAttribute('aria-pressed', String(Boolean(leds.pattern & (1 << Number(dot.dataset.bit)))))
  })
}

async function applyLeds() {
  clearTimeout(ledTimer)
  if (!api) return
  const saved = await api.setLeds({ colour: leds.colour, pattern: leds.pattern })
  if (saved) leds = { colour: saved.colour, pattern: saved.pattern }
  renderLeds()
}

// The colour input fires on every step of a drag; the pad only needs the settled value.
function applyLedsSoon() {
  clearTimeout(ledTimer)
  ledTimer = setTimeout(applyLeds, 150)
}

// A different controller has its own saved values, so they are read whenever the Controller pane
// is opened rather than only once at start-up.
async function refreshLeds() {
  if (api) {
    try {
      const saved = await api.leds()
      if (saved) leds = { colour: saved.colour, pattern: saved.pattern }
    } catch {
      // keep the current values
    }
  }
  await syncLedCaps()
}

async function loadLeds() {
  buildLeds()
  renderLeds()
  await refreshLeds()
}

function renderPointer() {
  pointerEnabled.checked = pointer.enabled
  pointerSpeed.value = String(pointer.speed)
  pointerSpeed.disabled = !pointer.enabled
  pointerSpeedValue.textContent = String(pointer.speed)
  pointerDeadzone.value = String(Math.round(pointer.deadzone * 100))
  pointerDeadzone.disabled = !pointer.enabled
  pointerDeadzoneValue.textContent = `${Math.round(pointer.deadzone * 100)}%`
  pointerCurve.value = String(pointer.curve)
  pointerCurve.disabled = !pointer.enabled
  pointerCurveValue.textContent = `${Number(pointer.curve).toFixed(2)}×`
}

async function applyPointer() {
  if (!api) return
  // The values here are what was asked for; the reply is only the store's clamped copy, so it is
  // not written back over a change made while the request was in flight.
  await api.setPointer({
    enabled: pointer.enabled,
    speed: pointer.speed,
    deadzone: pointer.deadzone,
    curve: pointer.curve,
  })
  renderPointer()
}

// A slider fires on every step of a drag; the mapping only needs the settled value.
function applyPointerSoon() {
  clearTimeout(pointerTimer)
  pointerTimer = setTimeout(applyPointer, 150)
}

async function loadPointer() {
  renderPointer()
  if (!api) return
  try {
    const saved = await api.pointer()
    if (saved) pointer = { ...pointer, ...saved }
  } catch {
    // keep the defaults
  }
  renderPointer()
}

function renderTriggerEffects() {
  triggerMode.value = triggerEffects.mode
  triggerStrength.value = String(triggerEffects.strength)
  triggerStrengthValue.textContent = `${triggerEffects.strength}%`
  triggerStrength.disabled = triggerEffects.mode !== 'fullClick'
}

async function applyTriggerEffects() {
  if (!api) return
  await api.setTriggers({ mode: triggerEffects.mode, strength: triggerEffects.strength })
  renderTriggerEffects()
}

// The slider fires on every step of a drag; the saved preset only needs the settled value.
function applyTriggerEffectsSoon() {
  clearTimeout(triggerTimer)
  triggerTimer = setTimeout(applyTriggerEffects, 150)
}

async function loadTriggerEffects() {
  renderTriggerEffects()
  if (!api) return
  try {
    const saved = await api.triggers()
    if (saved) triggerEffects = { ...triggerEffects, ...saved }
  } catch {
    // keep the defaults
  }
  renderTriggerEffects()
}

pointerEnabled.addEventListener('change', () => {
  pointer.enabled = pointerEnabled.checked
  renderPointer()
  applyPointer()
})

pointerSpeed.addEventListener('input', () => {
  pointer.speed = Number(pointerSpeed.value)
  pointerSpeedValue.textContent = String(pointer.speed)
  applyPointerSoon()
})

pointerDeadzone.addEventListener('input', () => {
  pointer.deadzone = Number(pointerDeadzone.value) / 100
  pointerDeadzoneValue.textContent = `${Math.round(pointer.deadzone * 100)}%`
  applyPointerSoon()
})

pointerCurve.addEventListener('input', () => {
  pointer.curve = Number(pointerCurve.value)
  pointerCurveValue.textContent = `${Number(pointer.curve).toFixed(2)}×`
  applyPointerSoon()
})

triggerMode.addEventListener('change', () => {
  triggerEffects.mode = triggerMode.value
  renderTriggerEffects()
  applyTriggerEffects()
})

triggerStrength.addEventListener('input', () => {
  triggerEffects.strength = Number(triggerStrength.value)
  triggerStrengthValue.textContent = `${triggerEffects.strength}%`
  applyTriggerEffectsSoon()
})

// The settings sheet's sections. Only the title and subtitle change with the section; the
// controls stay in the page, so their ids keep working with the code that already knows them.
const SYSTEM_PANES = new Set(['audio', 'wifi', 'bluetooth'])
const SECTIONS = {
  input: { title: 'Input', subtitle: 'How the controller drives the desktop.' },
  controller: { title: 'Controller', subtitle: 'The connected pad, its triggers and its lights.' },
  theme: { title: 'Theme', subtitle: 'Font, accent colour, start button and backdrop dimming.' },
  wifi: { title: 'Wi-Fi', subtitle: 'Wireless networks, radio and saved profiles.' },
  bluetooth: { title: 'Bluetooth', subtitle: 'Radio, paired devices and pairing.' },
  audio: { title: 'Audio', subtitle: 'Output, input, volume and mute.' },
  display: { title: 'Display', subtitle: 'Monitors, resolution and the primary display.' },
  power: { title: 'Power', subtitle: 'Battery, power plans and shut down actions.' },
  advanced: { title: 'Advanced', subtitle: 'Windows shell handoff.' },
  about: { title: 'About', subtitle: 'Version and shortcuts.' },
}
let settingsVisible = false
let section = 'input'
let settingsOrigin = 'launcher'

// The saved look: NetShell's UI font choice, an accent colour, backdrop dimming, and the
// NetShell-style start button glyph or custom image.
const DEFAULT_PREFS = {
  uiFont: 'gaming',
  accent: '#f2f2f2',
  dim: 0.35,
  startIcon: 'grid_view',
  startIconImage: '',
  startIconImageName: '',
}
let prefs = { ...DEFAULT_PREFS }
let prefsTimer = null

function showSection(name) {
  if (!SECTIONS[name]) return
  section = name
  for (const tab of settingsTabs) tab.setAttribute('aria-selected', String(tab.dataset.section === name))
  for (const pane of settingsPanes) pane.hidden = pane.dataset.pane !== name
  settingsHeading.textContent = SECTIONS[name].title
  settingsSubtitle.textContent = SECTIONS[name].subtitle
  const closeLauncher = settingsOrigin === 'bar' && SYSTEM_PANES.has(name)
  const backLabel = closeLauncher ? 'Close the launcher' : 'Back to the launcher'
  settingsBack.title = backLabel
  settingsBack.setAttribute('aria-label', backLabel)
  if (name === 'controller') {
    // A different pad may be attached since the settings were last opened, with its own lights.
    refreshLeds()
    refreshController()
  }
  if (name === 'wifi') {
    refreshWifi().then(() => {
      if (wifiState.radioOn && !wifiScanning) scanNetworks()
    })
  }
  if (name === 'bluetooth') refreshBluetooth()
  if (name === 'audio') refreshAudio()
  if (name === 'display') refreshDisplay()
  if (name === 'power') refreshPower()
}

function openSettings(name, origin = 'launcher') {
  powerMenu.hidden = true
  closeAddMenu()
  settingsOrigin = origin
  settingsVisible = true
  document.body.classList.add('settings-open')
  settingsView.hidden = false
  showSection(name || section)
  settingsBack.focus()
}

function closeSettings() {
  if (!settingsVisible) return
  settingsVisible = false
  settingsView.hidden = true
  document.body.classList.remove('settings-open')
  input.focus()
}

// A status control's pane is an exit from the launcher; the same sections opened from Settings
// still return to the grid. A Wi-Fi password prompt is the first layer to leave.
function leaveSettings() {
  if (settingsVisible && section === 'wifi' && !wifiPassword.hidden) {
    closeWifiPassword()
    return
  }
  if (settingsOrigin === 'bar' && SYSTEM_PANES.has(section) && api && typeof api.hide === 'function') {
    api.hide()
    return
  }
  closeSettings()
}

async function refreshController() {
  if (!api) return
  try {
    const status = await api.controller()
    if (status && status.controller) {
      controllerStatus.textContent = `${status.controller} over ${status.transport || 'USB'}`
      controllerStatus.classList.add('online')
      ledProfileNote.textContent = 'Lights are saved separately for this controller.'
      ledReset.disabled = false
    } else {
      controllerStatus.textContent = (status && status.failure) || 'No controller connected'
      controllerStatus.classList.remove('online')
      ledProfileNote.textContent = 'Connect a controller to give it its own lights.'
      ledReset.disabled = true
    }
  } catch {
    controllerStatus.textContent = 'No controller connected'
    controllerStatus.classList.remove('online')
    ledProfileNote.textContent = 'Connect a controller to give it its own lights.'
    ledReset.disabled = true
  }
}

function applyTheme() {
  // Shared with the bar, keyboard and confirm windows (src/theme.js), so they all use the same
  // accent and the same black chrome.
  if (typeof window.applyNetShellTheme === 'function') window.applyNetShellTheme(prefs)
}

function renderTheme() {
  uiFontSelect.value = prefs.uiFont || 'gaming'
  accentCustom.value = prefs.accent
  for (const swatch of accentSwatches.querySelectorAll('.accent-swatch')) {
    swatch.setAttribute('aria-pressed', String(swatch.dataset.accent === prefs.accent))
  }
  backdropDim.value = String(Math.round(prefs.dim * 100))
  backdropDimValue.textContent = `${Math.round(prefs.dim * 100)}%`
  renderStartIcon()
}

function renderStartIcon() {
  const image = String(prefs.startIconImage || '')
  const hasImage = Boolean(image)
  for (const button of startIconsEl.querySelectorAll('.start-icon')) {
    button.setAttribute('aria-pressed', String(!hasImage && button.dataset.icon === prefs.startIcon))
  }
  startImagePreview.hidden = !hasImage
  if (hasImage) startImagePreview.src = image
  else startImagePreview.removeAttribute('src')
  startImageName.textContent = hasImage
    ? `Custom image${prefs.startIconImageName ? ` — ${prefs.startIconImageName}` : ''}`
    : 'No custom image — pick a glyph above, or browse.'
  startImageClear.hidden = !hasImage
}

async function savePrefs(patch) {
  prefs = { ...prefs, ...patch }
  applyTheme()
  renderTheme()
  if (!api) return
  try {
    // The store clamps to the same ranges these controls allow, so its reply is not written back
    // over a newer choice made while the request was in flight.
    await api.setPrefs(patch)
  } catch {
    // the choice still applies for this session
  }
}

// A slider or colour picker fires on every step of a drag; the file only needs the settled value.
// The whole current pair is saved, so a quick accent-then-dim change cannot lose the first one.
function savePrefsSoon(patch) {
  prefs = { ...prefs, ...patch }
  applyTheme()
  renderTheme()
  clearTimeout(prefsTimer)
  prefsTimer = setTimeout(
    () =>
      savePrefs({
        accent: prefs.accent,
        dim: prefs.dim,
        startIcon: prefs.startIcon,
        startIconImage: prefs.startIconImage,
        startIconImageName: prefs.startIconImageName,
      }),
    150,
  )
}

const ACCENTS = ['#f2f2f2', '#a78bfa', '#2dd4bf', '#4ade80', '#fbbf24', '#fb7185']
const START_ICONS = [
  { id: 'apps', label: 'Apps' },
  { id: 'grid_view', label: 'Grid' },
  { id: 'dashboard', label: 'Dashboard' },
]

function buildAccents() {
  for (const accent of ACCENTS) {
    const swatch = document.createElement('button')
    swatch.type = 'button'
    swatch.className = 'accent-swatch'
    swatch.dataset.accent = accent
    swatch.title = accent
    swatch.setAttribute('aria-label', `Accent colour ${accent}`)
    swatch.style.background = accent
    swatch.addEventListener('click', () => savePrefs({ accent }))
    accentSwatches.append(swatch)
  }
}

// NetShell's three curated glyphs, in its order. Choosing one drops a custom image.
function buildStartIcons() {
  for (const choice of START_ICONS) {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'start-icon'
    button.dataset.icon = choice.id
    button.title = choice.label
    button.setAttribute('aria-label', `Start button: ${choice.label}`)
    const glyph = document.createElement('span')
    glyph.className = 'icon'
    glyph.textContent = choice.id
    button.append(glyph)
    button.addEventListener('click', () =>
      savePrefs({ startIcon: choice.id, startIconImage: '', startIconImageName: '' }),
    )
    startIconsEl.append(button)
  }
}

async function loadPrefs() {
  buildAccents()
  buildStartIcons()
  renderTheme()
  if (!api) {
    applyTheme()
    return
  }
  try {
    const saved = await api.prefs()
    if (saved) prefs = { ...DEFAULT_PREFS, ...saved }
  } catch {
    // keep the defaults
  }
  applyTheme()
  renderTheme()
}

function renderShellSetting() {
  if (!switchShell) return
  switchShell.disabled = windowedMode
  const active = shellState === 'netshell' && !windowedMode
  switchShell.textContent = active ? 'Switch to Explorer' : 'Switch to NetShell'
  switchShellNote.textContent = windowedMode
    ? 'NetShell is running in a window; Explorer is already the shell.'
    : active
      ? "NetShell is the shell. Switch back to Explorer's taskbar; NetShell keeps running so you can switch back."
      : 'Explorer is the shell. Switch NetShell back into the taskbar; the launcher stays available.'
}

async function loadInfo() {
  if (!api) return
  try {
    const info = await api.info()
    if (info && info.version) aboutVersion.textContent = info.version
    if (info && info.electron) aboutElectron.textContent = info.electron
    const nextWindowed = Boolean(info && info.windowed)
    if (nextWindowed !== windowedMode) {
      windowedMode = nextWindowed
      buildPowerMenu()
      powerActions.textContent = ''
      powerActionsBuilt = false
      buildPowerActions()
    }
    shellState = info && info.shell === 'explorer' ? 'explorer' : 'netshell'
    renderShellSetting()
  } catch {
    // these are labels only
  }
}

// Wi-Fi and the other system panes are read only when their pane is open, so a launcher that
// stays on screen does not keep spawning native tools. The bar has its own lighter status poll.
function actionButton(label, onClick, secondary = false) {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = secondary ? 'network-connect secondary' : 'network-connect'
  button.textContent = label
  button.addEventListener('click', onClick)
  return button
}

function renderWifi(wifi) {
  wifiState = wifi || {}
  const available = Boolean(wifiState.available)
  const connected = Boolean(wifiState.connected)
  const radioOn = Boolean(wifiState.radioOn)
  const supported = wifiState.radioSupported !== false
  wifiRadio.checked = radioOn
  wifiRadio.disabled = !available || !supported
  wifiStatus.textContent = !available ? 'No adapter' : !radioOn ? 'Radio off' : connected ? 'Connected' : 'Not connected'
  wifiStatus.classList.toggle('online', connected)
  if (!available) {
    wifiDetail.textContent = 'No wireless adapter was found on this PC.'
  } else if (!radioOn) {
    wifiDetail.textContent = 'The Wi-Fi radio is off. Turn it on to scan for networks.'
  } else if (connected) {
    wifiDetail.textContent = [wifiState.ssid, wifiState.signal !== null ? `${wifiState.signal}%` : '', wifiState.band]
      .filter(Boolean)
      .join(' · ')
  } else {
    wifiDetail.textContent = `State: ${wifiState.state || 'unknown'}${wifiState.interfaceName ? ` · ${wifiState.interfaceName}` : ''}`
  }
  wifiDisconnect.hidden = !connected
  wifiScan.disabled = !available || !radioOn || !supported || wifiScanning
  if (!available) wifiNote.textContent = 'Wi-Fi is unavailable on this PC.'
  else if (!radioOn) wifiNote.textContent = 'Turn the radio on to scan.'
}

function renderWifiNetworks(networks) {
  wifiNetworks.textContent = ''
  const list = Array.isArray(networks) ? networks : []
  wifiNetworks.hidden = !list.length
  for (const network of list) {
    const row = document.createElement('div')
    row.className = 'network-row'

    const glyph = document.createElement('span')
    glyph.className = 'icon'
    glyph.setAttribute('aria-hidden', 'true')
    glyph.textContent = network.secured ? 'lock' : 'wifi'

    const name = document.createElement('span')
    name.className = 'network-name'
    name.textContent = network.ssid

    const meta = document.createElement('span')
    meta.className = 'network-meta'
    if (network.connected) meta.textContent = 'Connected'
    else {
      meta.textContent = [network.saved ? 'Saved' : 'Not saved', network.signal !== null ? `${network.signal}%` : '']
        .filter(Boolean)
        .join(' · ')
    }

    row.append(glyph, name, meta)
    const actions = document.createElement('span')
    actions.className = 'network-actions'
    if (!network.connected) {
      actions.append(actionButton(network.saved ? 'Connect' : 'Join', () => connectNetwork(network)))
    }
    if (network.saved && !network.connected) {
      actions.append(actionButton('Forget', () => forgetNetwork(network), true))
    }
    row.append(actions)
    wifiNetworks.append(row)
  }
}

async function refreshWifi() {
  if (!api || typeof api.wifiStatus !== 'function') return
  try {
    renderWifi(await api.wifiStatus())
  } catch {
    wifiStatus.textContent = 'Unavailable'
    wifiStatus.classList.remove('online')
  }
}

async function scanNetworks() {
  if (!api || typeof api.scanWifi !== 'function' || wifiScanning) return
  wifiScanning = true
  wifiScan.disabled = true
  wifiNote.textContent = 'Scanning for networks…'
  try {
    const result = await api.scanWifi()
    if (result) {
      if (result.wifi) renderWifi(result.wifi)
      renderWifiNetworks(result.networks)
      if (result.error) wifiNote.textContent = result.error
      else if (!result.networks || !result.networks.length) wifiNote.textContent = 'No networks were found.'
      else wifiNote.textContent = 'Choose a network to connect. Saved networks keep their saved password.'
    }
  } catch {
    wifiNote.textContent = 'Windows could not scan for networks.'
  } finally {
    wifiScanning = false
    wifiScan.disabled = !wifiState.available || !wifiState.radioOn || wifiState.radioSupported === false
  }
}

function openWifiPassword(network) {
  pendingWifi = network
  wifiPasswordTitle.textContent = `Enter the password for ${network.ssid}.`
  wifiPasswordInput.value = ''
  wifiPasswordError.hidden = true
  wifiPasswordError.textContent = ''
  wifiPassword.hidden = false
  wifiPasswordInput.focus()
}

function closeWifiPassword() {
  pendingWifi = null
  wifiPassword.hidden = true
  wifiPasswordInput.value = ''
  wifiPasswordError.hidden = true
}

async function connectNetwork(network, password = '') {
  if (!api || typeof api.connectWifi !== 'function') return
  if (network.secured && !network.saved && !password) {
    openWifiPassword(network)
    return
  }
  wifiNote.textContent = `Connecting to ${network.ssid}…`
  try {
    const result = await api.connectWifi({ ...network, password })
    if (result && result.ok) {
      closeWifiPassword()
      if (result.status) renderWifi(result.status)
      await scanNetworks()
      wifiNote.textContent = `Connected to ${network.ssid}.`
    } else if (result && result.needsPassword) {
      openWifiPassword(network)
    } else {
      wifiNote.textContent = (result && result.error) || 'Windows could not connect to that network.'
      if (!wifiPassword.hidden) {
        wifiPasswordError.textContent = wifiNote.textContent
        wifiPasswordError.hidden = false
      }
    }
  } catch {
    wifiNote.textContent = 'Windows could not connect to that network.'
  }
}

async function forgetNetwork(network) {
  if (!api || typeof api.forgetWifi !== 'function') return
  const name = network.profile || network.ssid
  wifiNote.textContent = `Forgetting ${name}…`
  try {
    const result = await api.forgetWifi(name)
    if (result && result.ok) {
      if (result.status) renderWifi(result.status)
      await scanNetworks()
      wifiNote.textContent = `Forgot ${name}.`
    } else {
      wifiNote.textContent = (result && result.error) || 'Windows could not forget that network.'
    }
  } catch {
    wifiNote.textContent = 'Windows could not forget that network.'
  }
}

async function disconnectNetwork() {
  if (!api || typeof api.disconnectWifi !== 'function') return
  wifiNote.textContent = 'Disconnecting…'
  try {
    const result = await api.disconnectWifi()
    if (result && result.ok) {
      if (result.status) renderWifi(result.status)
      wifiNetworks.hidden = true
      wifiNote.textContent = 'Disconnected from Wi-Fi.'
    } else {
      wifiNote.textContent = (result && result.error) || 'Windows could not disconnect Wi-Fi.'
    }
  } catch {
    wifiNote.textContent = 'Windows could not disconnect Wi-Fi.'
  }
}

async function toggleWifiRadio() {
  if (!api || typeof api.setWifiRadio !== 'function') return
  const on = wifiRadio.checked
  wifiRadio.disabled = true
  wifiNote.textContent = on ? 'Turning Wi-Fi on…' : 'Turning Wi-Fi off…'
  try {
    const result = await api.setWifiRadio(on)
    if (result && result.status) renderWifi(result.status)
    if (!result || !result.ok) wifiNote.textContent = (result && result.error) || 'Windows rejected the radio change.'
    else if (on) await scanNetworks()
    else {
      wifiNetworks.hidden = true
      wifiNote.textContent = 'The Wi-Fi radio is off.'
    }
  } catch {
    wifiNote.textContent = 'Windows rejected the radio change.'
  } finally {
    wifiRadio.disabled = !wifiState.available || wifiState.radioSupported === false
  }
}

function renderBluetooth(bluetooth) {
  bluetoothState = bluetooth || {}
  const available = Boolean(bluetoothState.available)
  const on = Boolean(bluetoothState.on)
  bluetoothRadio.checked = on
  bluetoothRadio.disabled = !available
  bluetoothStatus.textContent = !available ? 'No hardware' : on ? 'On' : 'Off'
  bluetoothStatus.classList.toggle('online', on)
  if (!available) bluetoothDetail.textContent = 'No Bluetooth hardware was found on this PC.'
  else if (on) bluetoothDetail.textContent = `The Bluetooth radio is on. ${bluetoothState.devices ? bluetoothState.devices.length : 0} paired device(s).`
  else bluetoothDetail.textContent = 'The Bluetooth radio is off. Turn it on to find devices.'
  bluetoothScan.disabled = !available || !on || bluetoothScanning
}

function renderBluetoothDevices(devices) {
  bluetoothDevices.textContent = ''
  const list = Array.isArray(devices) ? devices : []
  bluetoothDevices.hidden = !list.length
  for (const device of list) {
    const row = document.createElement('div')
    row.className = 'network-row'

    const glyph = document.createElement('span')
    glyph.className = 'icon'
    glyph.setAttribute('aria-hidden', 'true')
    glyph.textContent = 'bluetooth'

    const name = document.createElement('span')
    name.className = 'network-name'
    name.textContent = device.name || device.id

    const meta = document.createElement('span')
    meta.className = 'network-meta'
    meta.textContent = device.connected ? 'Connected' : device.remembered ? 'Paired' : 'Nearby'

    const actions = document.createElement('span')
    actions.className = 'network-actions'
    actions.append(
      device.remembered
        ? actionButton('Unpair', () => unpairBluetooth(device), true)
        : actionButton('Pair', () => pairBluetooth(device)),
    )
    row.append(glyph, name, meta, actions)
    bluetoothDevices.append(row)
  }
}

async function refreshBluetooth() {
  if (!api || typeof api.bluetoothStatus !== 'function') return
  try {
    const status = await api.bluetoothStatus()
    renderBluetooth(status)
    renderBluetoothDevices(status && status.devices)
    if (status && !status.available) bluetoothNote.textContent = 'Bluetooth needs compatible hardware to work.'
  } catch {
    bluetoothStatus.textContent = 'Unavailable'
    bluetoothStatus.classList.remove('online')
  }
}

async function discoverBluetooth() {
  if (!api || typeof api.discoverBluetooth !== 'function' || bluetoothScanning) return
  bluetoothScanning = true
  bluetoothScan.disabled = true
  bluetoothNote.textContent = 'Looking for nearby Bluetooth devices…'
  try {
    const result = await api.discoverBluetooth()
    if (result && result.status) renderBluetooth(result.status)
    renderBluetoothDevices(result && result.devices)
    if (result && result.error) bluetoothNote.textContent = result.error
    else bluetoothNote.textContent = `Found ${result && result.devices ? result.devices.length : 0} nearby device(s).`
  } catch {
    bluetoothNote.textContent = 'Windows could not search for Bluetooth devices.'
  } finally {
    bluetoothScanning = false
    bluetoothScan.disabled = !bluetoothState.available || !bluetoothState.on
  }
}

async function pairBluetooth(device) {
  if (!api || typeof api.pairBluetooth !== 'function') return
  bluetoothNote.textContent = `Pairing ${device.name || device.id}. Complete the Windows prompt…`
  try {
    const result = await api.pairBluetooth(device.id)
    if (result && result.status) renderBluetooth(result.status)
    if (result && result.ok) {
      bluetoothNote.textContent = `Paired ${device.name || device.id}.`
      await refreshBluetooth()
    } else {
      bluetoothNote.textContent = (result && result.error) || 'Windows could not pair that device.'
    }
  } catch {
    bluetoothNote.textContent = 'Windows could not pair that device.'
  }
}

async function unpairBluetooth(device) {
  if (!api || typeof api.unpairBluetooth !== 'function') return
  bluetoothNote.textContent = `Removing ${device.name || device.id}…`
  try {
    const result = await api.unpairBluetooth(device.id)
    if (result && result.status) renderBluetooth(result.status)
    if (result && result.ok) {
      bluetoothNote.textContent = `Removed ${device.name || device.id}.`
      await refreshBluetooth()
    } else {
      bluetoothNote.textContent = (result && result.error) || 'Windows could not remove that device.'
    }
  } catch {
    bluetoothNote.textContent = 'Windows could not remove that device.'
  }
}

async function toggleBluetoothRadio() {
  if (!api || typeof api.setBluetoothRadio !== 'function') return
  const on = bluetoothRadio.checked
  bluetoothRadio.disabled = true
  bluetoothNote.textContent = on ? 'Turning Bluetooth on…' : 'Turning Bluetooth off…'
  try {
    const result = await api.setBluetoothRadio(on)
    if (result && result.status) renderBluetooth(result.status)
    if (!result || !result.ok) bluetoothNote.textContent = (result && result.error) || 'Windows rejected the radio change.'
    else if (!on) bluetoothDevices.hidden = true
  } catch {
    bluetoothNote.textContent = 'Windows rejected the radio change.'
  } finally {
    bluetoothRadio.disabled = !bluetoothState.available
  }
}

function renderAudioSide(side, data, devicesEl, statusEl, volumeEl, levelEl, muteEl) {
  const flow = side === 'output' ? 0 : 1
  const devices = Array.isArray(data && data.devices) ? data.devices : []
  const current = devices.find((device) => device.default)
  statusEl.textContent = current ? current.name : 'No default device'
  statusEl.classList.toggle('online', Boolean(current))
  devicesEl.textContent = ''
  devicesEl.hidden = !devices.length
  for (const device of devices) {
    const row = document.createElement('div')
    row.className = 'network-row'
    const glyph = document.createElement('span')
    glyph.className = 'icon'
    glyph.setAttribute('aria-hidden', 'true')
    glyph.textContent = flow === 0 ? 'speaker' : 'mic'
    const name = document.createElement('span')
    name.className = 'network-name'
    name.textContent = device.name
    const meta = document.createElement('span')
    meta.className = 'network-meta'
    meta.textContent = device.default ? 'Default' : ''
    row.append(glyph, name, meta)
    if (!device.default) {
      const actions = document.createElement('span')
      actions.className = 'network-actions'
      actions.append(actionButton('Use', () => setAudioDefault(flow, device.id)))
      row.append(actions)
    }
    devicesEl.append(row)
  }
  const level = Math.round((Number(data && data.level) || 0) * 100)
  volumeEl.value = String(level)
  levelEl.textContent = `${level}%`
  volumeEl.disabled = !current
  muteEl.disabled = !current
  muteEl.textContent = data && data.mute ? 'Unmute' : 'Mute'
}

function renderAudio(result) {
  audioState = result && result.ok ? result : audioState
  const output = audioState.output || { devices: [], level: 0, mute: false }
  const input = audioState.input || { devices: [], level: 0, mute: false }
  renderAudioSide('output', output, audioOutputDevices, audioOutputStatus, audioOutputVolume, audioOutputLevel, audioOutputMute)
  renderAudioSide('input', input, audioInputDevices, audioInputStatus, audioInputVolume, audioInputLevel, audioInputMute)
}

async function refreshAudio() {
  if (!api || typeof api.audioStatus !== 'function') return
  try {
    renderAudio(await api.audioStatus())
  } catch {
    audioOutputStatus.textContent = 'Unavailable'
    audioInputStatus.textContent = 'Unavailable'
  }
}

async function setAudioDefault(flow, id) {
  if (!api || typeof api.setAudioDefault !== 'function') return
  const result = await api.setAudioDefault(flow, id)
  if (result && result.status) renderAudio(result.status)
  else await refreshAudio()
}

let audioVolumeTimer = null
function setAudioVolumeSoon(flow, value) {
  const level = Math.round(Number(value) || 0)
  const label = flow === 0 ? audioOutputLevel : audioInputLevel
  label.textContent = `${level}%`
  clearTimeout(audioVolumeTimer)
  audioVolumeTimer = setTimeout(async () => {
    if (!api || typeof api.setAudioVolume !== 'function') return
    await api.setAudioVolume(flow, level / 100)
  }, 150)
}

async function toggleAudioMute(flow) {
  if (!api || typeof api.setAudioMute !== 'function') return
  const side = flow === 0 ? audioState.output : audioState.input
  await api.setAudioMute(flow, !(side && side.mute))
  await refreshAudio()
}

async function refreshDisplay() {
  if (!api || typeof api.displayStatus !== 'function') return
  try {
    renderDisplay(await api.displayStatus())
  } catch {
    displayStatus.textContent = 'Unavailable'
    displayNote.textContent = 'Windows could not read the connected displays.'
  }
  await refreshBrightness()
}

async function refreshBrightness() {
  if (!api || typeof api.displayBrightness !== 'function') return
  try {
    renderBrightness(await api.displayBrightness())
  } catch {
    renderBrightness({ supported: false, error: 'Windows could not read the display brightness.' })
  }
}

function renderBrightness(state) {
  const supported = Boolean(state && state.supported && Number.isFinite(Number(state.percent)))
  displayBrightness.disabled = !supported
  if (!supported) {
    displayBrightnessValue.textContent = '—'
    displayBrightnessNote.textContent = (state && state.error) || 'This display does not expose a brightness control.'
    return
  }
  const percent = Math.max(0, Math.min(100, Math.round(Number(state.percent))))
  displayBrightness.value = String(percent)
  displayBrightnessValue.textContent = `${percent}%`
  displayBrightnessNote.textContent =
    state.source === 'wmi'
      ? 'Built-in panel brightness, controlled through the display driver.'
      : 'External monitor brightness, controlled through DDC/CI.'
}

displayBrightness.addEventListener('input', () => {
  displayBrightnessValue.textContent = `${displayBrightness.value}%`
})

displayBrightness.addEventListener('change', async () => {
  if (!api || typeof api.setDisplayBrightness !== 'function') return
  const value = Number(displayBrightness.value)
  displayBrightness.disabled = true
  displayBrightnessNote.textContent = 'Changing display brightness…'
  const result = await api.setDisplayBrightness(value)
  if (result && result.ok) {
    renderBrightness(result.brightness)
    displayBrightnessNote.textContent = `Brightness set to ${displayBrightness.value}%.`
  } else {
    renderBrightness({ supported: false, error: (result && result.error) || 'Windows could not change the brightness.' })
  }
})

async function renderDisplay(monitors) {
  const list = Array.isArray(monitors) ? monitors : []
  displayMonitors.textContent = ''
  displayMonitors.hidden = !list.length
  displayStatus.textContent = list.length ? `${list.length} display${list.length === 1 ? '' : 's'}` : 'No displays'
  displayStatus.classList.toggle('online', list.length > 0)
  displayNote.textContent = 'Changes apply immediately and are kept by Windows.'
  for (const monitor of list) {
    const row = document.createElement('div')
    row.className = 'network-row display-row'
    const glyph = document.createElement('span')
    glyph.className = 'icon'
    glyph.setAttribute('aria-hidden', 'true')
    glyph.textContent = 'monitor'
    const info = document.createElement('span')
    info.className = 'network-name display-name'
    info.textContent = monitor.name
    const meta = document.createElement('span')
    meta.className = 'network-meta'
    meta.textContent = `${monitor.width}×${monitor.height} @ ${monitor.refresh} Hz${monitor.primary ? ' · Primary' : ''}`

    const actions = document.createElement('span')
    actions.className = 'network-actions display-actions'
    const select = document.createElement('select')
    select.className = 'setting-select'
    select.setAttribute('aria-label', `Resolution for ${monitor.name}`)
    let modes = []
    try {
      modes = await api.displayModes(monitor.deviceName)
    } catch {
      modes = []
    }
    for (const mode of modes) {
      const option = document.createElement('option')
      option.value = `${mode.width}x${mode.height}@${mode.refresh}`
      option.textContent = `${mode.width} × ${mode.height} · ${mode.refresh} Hz`
      select.append(option)
    }
    select.value = `${monitor.width}x${monitor.height}@${monitor.refresh}`
    select.disabled = !modes.length
    select.addEventListener('change', () => changeDisplayMode(monitor, select.value))
    actions.append(select)
    if (!monitor.primary) {
      actions.append(actionButton('Make primary', () => setPrimaryDisplay(monitor), true))
    }
    row.append(glyph, info, meta, actions)
    displayMonitors.append(row)
  }
}

async function changeDisplayMode(monitor, value) {
  const match = /^(\d+)x(\d+)@(\d+)$/.exec(String(value || ''))
  if (!match || !api || typeof api.setDisplayMode !== 'function') return
  displayNote.textContent = 'Applying display mode…'
  const result = await api.setDisplayMode({
    deviceName: monitor.deviceName,
    width: Number(match[1]),
    height: Number(match[2]),
    refresh: Number(match[3]),
  })
  if (result && result.ok) {
    displayNote.textContent = 'Display mode applied.'
    await refreshDisplay()
  } else {
    displayNote.textContent = (result && result.error) || 'Windows rejected that display mode.'
  }
}

async function setPrimaryDisplay(monitor) {
  if (!api || typeof api.setPrimaryDisplay !== 'function') return
  displayNote.textContent = 'Moving the primary display…'
  const result = await api.setPrimaryDisplay(monitor.deviceName)
  if (result && result.ok) {
    displayNote.textContent = `${monitor.name} is now the primary display.`
    await refreshDisplay()
  } else {
    displayNote.textContent = (result && result.error) || 'Windows rejected the primary display change.'
  }
}

function renderPower(state) {
  powerState = state || { battery: null, plans: [], active: '' }
  const battery = powerState.battery
  if (!battery || !battery.present) {
    powerStatus.textContent = battery && battery.ac ? 'AC power' : 'No battery'
    powerDetail.textContent = 'This PC is running on AC power.'
  } else {
    const percent = battery.percent === null || battery.percent === undefined ? '—' : `${battery.percent}%`
    powerStatus.textContent = percent
    powerStatus.classList.toggle('online', Boolean(battery.ac || battery.charging))
    powerDetail.textContent = [
      battery.ac ? 'On AC power' : 'On battery',
      battery.charging ? 'charging' : battery.ac ? 'not charging' : 'discharging',
    ].join(' · ')
  }
  powerPlans.textContent = ''
  const plans = Array.isArray(powerState.plans) ? powerState.plans : []
  powerPlans.hidden = !plans.length
  for (const plan of plans) {
    const row = document.createElement('div')
    row.className = 'network-row'
    const glyph = document.createElement('span')
    glyph.className = 'icon'
    glyph.setAttribute('aria-hidden', 'true')
    glyph.textContent = 'bolt'
    const name = document.createElement('span')
    name.className = 'network-name'
    name.textContent = plan.name
    const meta = document.createElement('span')
    meta.className = 'network-meta'
    meta.textContent = plan.id === powerState.active ? 'Active' : ''
    row.append(glyph, name, meta)
    if (plan.id !== powerState.active) {
      const actions = document.createElement('span')
      actions.className = 'network-actions'
      actions.append(actionButton('Use', () => setPowerPlan(plan.id)))
      row.append(actions)
    }
    powerPlans.append(row)
  }
}

async function refreshPower() {
  if (!api || typeof api.powerStatus !== 'function') return
  try {
    renderPower(await api.powerStatus())
  } catch {
    powerStatus.textContent = 'Unavailable'
    powerDetail.textContent = 'Windows could not read the power state.'
  }
}

async function setPowerPlan(id) {
  if (!api || typeof api.setPowerPlan !== 'function') return
  const result = await api.setPowerPlan(id)
  if (result && result.status) renderPower(result.status)
  else await refreshPower()
}

function buildPowerActions() {
  if (powerActionsBuilt) return
  powerActionsBuilt = true
  for (const action of powerActionList()) {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = action.danger ? 'setting-button danger' : 'setting-button'
    button.textContent = action.label
    button.addEventListener('click', () => {
      if (api && typeof api.action === 'function') api.action(action.id)
    })
    powerActions.append(button)
  }
}

// Esc steps out of the sheet first; the launcher itself closes on the next one.
document.addEventListener(
  'keydown',
  (event) => {
    if (!settingsVisible || event.key !== 'Escape') return
    event.preventDefault()
    event.stopPropagation()
    leaveSettings()
  },
  true,
)

function closeAddMenu() {
  addMenu.hidden = true
  addMenu.classList.remove('editing')
  appName.value = ''
  editForm.hidden = true
  editing = null
  siteError.hidden = true
  siteError.textContent = ''
  editError.hidden = true
  editError.textContent = ''
}

function showAddError(message) {
  siteError.textContent = message
  siteError.hidden = !message
}

function showEditError(message) {
  editError.textContent = message
  editError.hidden = !message
}

function renderEditIcon() {
  if (!editing) return
  editIconPreview.textContent = ''
  if (editing.kind === 'site') {
    editIconPreview.append(iconNode({ icon: editing.icon, url: editUrl.value || editing.item.url }))
  } else {
    editIconPreview.append(appIconNode({ icon: editing.icon }))
  }
}

function openEdit(kind, item) {
  if (!api || (kind !== 'site' && kind !== 'app')) return
  editing = { kind, id: item.id, item, icon: String(item.icon || ''), iconChanged: false }
  showAddError('')
  showEditError('')
  appForm.hidden = true
  siteForm.hidden = true
  editForm.hidden = false
  addMenu.hidden = false
  addMenu.classList.add('editing')
  editTitle.textContent = kind === 'site' ? 'Edit website' : 'Edit program'
  editName.value = item.name
  editUrl.hidden = kind !== 'site'
  editUrl.value = kind === 'site' ? item.url : ''
  editTargetRow.hidden = kind !== 'app'
  editTarget.value = kind === 'app' ? item.target : ''
  editIconChoose.hidden = false
  editIconReset.hidden = false
  renderEditIcon()
  if (kind === 'site') editUrl.focus()
  else editName.focus()
}

async function saveEditedEntry() {
  if (!api || !editing) return
  const current = editing
  const payload = { name: editName.value }
  if (current.kind === 'site') payload.url = editUrl.value
  else payload.target = editTarget.value
  if (current.iconChanged) payload.icon = current.icon
  try {
    const result =
      current.kind === 'site'
        ? await api.editSite(current.id, payload)
        : await api.editProgram(current.id, payload)
    if (!result || !result.ok) {
      showEditError((result && result.error) || 'That entry could not be saved.')
      return
    }
    if (current.kind === 'site') setSites(result)
    else setApps(result)
    closeAddMenu()
    input.focus()
  } catch {
    showEditError('That entry could not be saved.')
  }
}

// Each tab adds its own kind of thing: a program asks for an optional name before the picker, a
// website asks for its address.
addButton.addEventListener('click', (event) => {
  event.stopPropagation()
  if (!addMenu.hidden) {
    closeAddMenu()
    return
  }
  showAddError('')
  editing = null
  editForm.hidden = true
  addMenu.classList.remove('editing')
  appForm.hidden = tab !== 'apps'
  siteForm.hidden = tab !== 'web'
  addMenu.hidden = false
  if (tab === 'apps') appName.focus()
  else siteUrl.focus()
})

// The name is only a label; leaving it empty uses the file's own name.
appForm.addEventListener('submit', async (event) => {
  event.preventDefault()
  if (!api) return
  const result = await api.addProgram(appName.value)
  if (result && result.ok) {
    appName.value = ''
    closeAddMenu()
    setApps(result)
    input.focus()
  }
})

editForm.addEventListener('submit', (event) => {
  event.preventDefault()
  saveEditedEntry()
})

editCancel.addEventListener('click', closeAddMenu)

editForm.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return
  event.preventDefault()
  closeAddMenu()
  input.focus()
})

editBrowse.addEventListener('click', async () => {
  if (!api || !editing || editing.kind !== 'app') return
  const result = await api.pickProgramTarget()
  if (result && result.ok) {
    editTarget.value = result.target
    showEditError('')
  } else if (result && result.error) {
    showEditError(result.error)
  }
})

editIconChoose.addEventListener('click', async () => {
  if (!api || !editing) return
  const result = await api.pickIcon()
  if (result && result.ok) {
    editing.icon = result.dataUrl
    editing.iconChanged = true
    renderEditIcon()
    showEditError('')
  } else if (result && result.error) {
    showEditError(result.error)
  }
})

editIconReset.addEventListener('click', () => {
  if (!editing) return
  editing.icon = ''
  editing.iconChanged = true
  renderEditIcon()
})

editRemove.addEventListener('click', async () => {
  if (!api || !editing) return
  const current = editing
  try {
    const result =
      current.kind === 'site'
        ? await api.removeSite(current.id)
        : await api.removeProgram(current.id)
    if (!result || !result.ok) {
      showEditError((result && result.error) || 'That entry could not be removed.')
      return
    }
    if (current.kind === 'site') setSites(result)
    else setApps(result)
    closeAddMenu()
    input.focus()
  } catch {
    showEditError('That entry could not be removed.')
  }
})

function switchTab(next) {
  if (tab === next) return
  tab = next
  tabApps.setAttribute('aria-selected', String(tab === 'apps'))
  tabWeb.setAttribute('aria-selected', String(tab === 'web'))
  tabGaming.setAttribute('aria-selected', String(tab === 'gaming'))
  input.placeholder = tab === 'apps' ? 'Search apps' : tab === 'web' ? 'Search web apps' : 'Search games'
  // The Gaming tab's list is built in (electron/gaming.js), so there is nothing to add there.
  addWrap.hidden = tab === 'gaming'
  if (tab === 'gaming' && !romsLoaded) loadRoms()
  const addLabel = tab === 'apps' ? 'Add a program' : 'Add a website'
  addButton.title = addLabel
  addButton.setAttribute('aria-label', addLabel)
  input.value = ''
  closeAddMenu()
  applyFilter()
  input.focus()
}

settingsButton.addEventListener('click', () => openSettings())
settingsBack.addEventListener('click', () => leaveSettings())
for (const tab of settingsTabs) tab.addEventListener('click', () => showSection(tab.dataset.section))

async function toggleShellMode() {
  if (!api || typeof api.switchShell !== 'function' || switchShell.disabled) return
  const next = shellState === 'netshell' ? 'explorer' : 'netshell'
  switchShell.disabled = true
  switchShellNote.textContent = next === 'explorer' ? 'Switching to Windows Explorer…' : 'Switching to NetShell…'
  try {
    const result = await api.switchShell()
    if (result && result.mode) shellState = result.mode
    else if (result && result.ok) shellState = next
    if (result && !result.ok) switchShellNote.textContent = result.error || 'The shell could not be switched.'
  } catch {
    switchShellNote.textContent = 'The shell could not be switched.'
  }
  renderShellSetting()
}

switchShell.addEventListener('click', toggleShellMode)
accentCustom.addEventListener('input', () => savePrefsSoon({ accent: accentCustom.value }))
backdropDim.addEventListener('input', () => savePrefsSoon({ dim: Number(backdropDim.value) / 100 }))

uiFontSelect.addEventListener('change', () => savePrefs({ uiFont: uiFontSelect.value }))

startImageBrowse.addEventListener('click', async () => {
  if (!api || typeof api.pickStartIcon !== 'function') return
  const result = await api.pickStartIcon()
  if (result && result.ok) {
    await savePrefs({ startIconImage: result.dataUrl, startIconImageName: result.name || '' })
  } else if (result && result.error) {
    startImageName.textContent = result.error
  }
})

startImageClear.addEventListener('click', () => {
  savePrefs({ startIconImage: '', startIconImageName: '' })
})

wifiScan.addEventListener('click', () => scanNetworks())
wifiDisconnect.addEventListener('click', () => disconnectNetwork())
wifiRadio.addEventListener('change', () => toggleWifiRadio())
wifiPasswordCancel.addEventListener('click', () => closeWifiPassword())
wifiPasswordConnect.addEventListener('click', () => {
  if (pendingWifi) connectNetwork(pendingWifi, wifiPasswordInput.value)
})
wifiPasswordInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && pendingWifi) {
    event.preventDefault()
    connectNetwork(pendingWifi, wifiPasswordInput.value)
  }
})
bluetoothScan.addEventListener('click', () => discoverBluetooth())
bluetoothRadio.addEventListener('change', () => toggleBluetoothRadio())
audioOutputVolume.addEventListener('input', () => setAudioVolumeSoon(0, audioOutputVolume.value))
audioInputVolume.addEventListener('input', () => setAudioVolumeSoon(1, audioInputVolume.value))
audioOutputMute.addEventListener('click', () => toggleAudioMute(0))
audioInputMute.addEventListener('click', () => toggleAudioMute(1))

ledColour.addEventListener('input', () => {
  leds.colour = ledColour.value
  renderLeds()
  applyLedsSoon()
})

ledReset.addEventListener('click', async () => {
  leds = { ...DEFAULT_LEDS }
  renderLeds()
  await applyLeds()
})

siteForm.addEventListener('submit', async (event) => {
  event.preventDefault()
  if (!api) return
  const result = await api.addSite({ url: siteUrl.value, name: siteName.value })
  if (result && result.ok) {
    siteUrl.value = ''
    siteName.value = ''
    closeAddMenu()
    setSites(result)
    input.focus()
  } else if (result && result.error) {
    showAddError(result.error)
  }
})

input.addEventListener('input', applyFilter)

input.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return
  event.preventDefault()
  // First Escape drops the filter (or an open panel), a second one puts the launcher away.
  if (!addMenu.hidden) {
    closeAddMenu()
  } else if (input.value) {
    input.value = ''
    applyFilter()
  } else if (api && api.hide) {
    api.hide()
  }
})

powerButton.addEventListener('click', (event) => {
  event.stopPropagation()
  powerMenu.hidden = !powerMenu.hidden
})

document.addEventListener('click', (event) => {
  if (!powerMenu.hidden && !powerMenu.contains(event.target) && !powerButton.contains(event.target)) {
    powerMenu.hidden = true
  }
  if (!addMenu.hidden && !addMenu.contains(event.target) && !addButton.contains(event.target)) {
    closeAddMenu()
  }
})

// Typing should reach the search box as soon as the launcher has focus, unless the settings
// sheet is the thing being used.
window.addEventListener('focus', () => {
  if (!settingsVisible) input.focus()
})

tabApps.addEventListener('click', () => switchTab('apps'))
tabWeb.addEventListener('click', () => switchTab('web'))
tabGaming.addEventListener('click', () => switchTab('gaming'))

buildPowerMenu()
buildPowerActions()
loadPrefs()
loadInfo()
loadLeds()
loadPointer()
loadTriggerEffects()
loadPrograms()
loadSites()
loadGames()
if (api && typeof api.onSites === 'function') api.onSites((payload) => mergeIcons(payload))
let motionFrame = 0
if (api && typeof api.onShown === 'function') {
  api.onShown(() => {
    // Wait for the shown window's first frame, so the parked state is what the transition starts
    // from; then removing it plays NetShell's 320ms slide back in.
    cancelAnimationFrame(motionFrame)
    motionFrame = requestAnimationFrame(() => {
      document.body.classList.remove('booting', 'closing')
      loadInfo()
      loadGames()
    })
  })
}
if (api && typeof api.onClosing === 'function') {
  api.onClosing(() => {
    cancelAnimationFrame(motionFrame)
    document.body.classList.add('closing')
  })
}
if (api && typeof api.onOpenSettings === 'function') {
  api.onOpenSettings((name, origin) => openSettings(SECTIONS[name] ? name : undefined, origin || 'tray'))
}
if (api && typeof api.onHidden === 'function') api.onHidden(() => closeSettings())
input.focus()
