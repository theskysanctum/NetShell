'use strict'

const api = window.netshell
const input = document.getElementById('search')
const gridEl = document.getElementById('grid')
const gridRuleEl = document.getElementById('grid-rule')
const webGamesGrid = document.getElementById('web-games-grid')
const webGridRuleEl = document.getElementById('web-grid-rule')
const gameFiltersEl = document.getElementById('game-filters')
const webFiltersEl = document.getElementById('web-filters')
const webKindButtons = Array.from(document.querySelectorAll('#web-filters .game-filter'))
const xratedTypesEl = document.getElementById('xrated-types')
const appsFiltersEl = document.getElementById('apps-filters')
const appsKindButtons = Array.from(document.querySelectorAll('#apps-filters .game-filter'))
const webXratedChip = document.querySelector('#web-filters .game-filter[data-kind="xrated"]')
const gameFilterButtons = Array.from(document.querySelectorAll('#game-filters .game-filter'))
const defaultGridEl = document.getElementById('default-grid')
const programsEl = document.getElementById('programs')
const emptyEl = document.getElementById('empty')
const romsEl = document.getElementById('roms')
const romPlatformsEl = document.getElementById('rom-platforms')
const romGamesEl = document.getElementById('rom-games')
const romsNoteEl = document.getElementById('roms-note')
const gamesNoteEl = document.getElementById('games-note')
const gameForm = document.getElementById('game-form')
const addPcGame = document.getElementById('add-pc-game')
const addRomGame = document.getElementById('add-rom-game')
const addRomPlatform = document.getElementById('add-rom-platform')
const gameError = document.getElementById('game-error')
const editKindRow = document.getElementById('edit-kind-row')
const editSiteKind = document.getElementById('edit-site-kind')
const editXratedOption = editSiteKind.querySelector('option[value="xrated"]')
const editPlatformRow = document.getElementById('edit-platform-row')
const editPlatform = document.getElementById('edit-platform')
const powerButton = document.getElementById('power')
const powerMenu = document.getElementById('power-menu')
const addButton = document.getElementById('add')
const addWrap = addButton.parentElement
const addMenu = document.getElementById('add-menu')
const siteForm = document.getElementById('site-form')
const gameKinds = document.getElementById('game-kinds')
const gamePanel = document.getElementById('game-panel')
const gameBack = document.getElementById('game-back')
const gameRomPanel = document.getElementById('game-rom-panel')
const gameWebForm = document.getElementById('game-web-form')
const gameWebUrl = document.getElementById('game-web-url')
const gameWebName = document.getElementById('game-web-name')
const addRomKind = document.getElementById('add-rom-kind')
const gameKindNote = document.getElementById('game-kind-note')
const addWebKind = document.getElementById('add-web-kind')
const artRow = document.getElementById('art-row')
const editArtLookup = document.getElementById('edit-art-lookup')
const editScrape = document.getElementById('edit-scrape')
const scrapePanel = document.getElementById('scrape-panel')
const scrapeQuery = document.getElementById('scrape-query')
const scrapeSearch = document.getElementById('scrape-search')
const scrapeNote = document.getElementById('scrape-note')
const scrapeResults = document.getElementById('scrape-results')
const artNote = document.getElementById('art-note')
const artNoteText = document.getElementById('art-note-text')
const artNoteButton = document.getElementById('art-note-button')
const appForm = document.getElementById('app-form')
const appKinds = document.getElementById('app-kinds')
const appPanel = document.getElementById('app-panel')
const appBack = document.getElementById('app-back')
const programForm = document.getElementById('program-form')
const addProgramKind = document.getElementById('add-program-kind')
const addWebappKind = document.getElementById('add-webapp-kind')
const appError = document.getElementById('app-error')
const appName = document.getElementById('app-name')
const webappForm = document.getElementById('webapp-form')
const webappUrl = document.getElementById('webapp-url')
const webappName = document.getElementById('webapp-name')
const webappError = document.getElementById('webapp-error')
const siteUrl = document.getElementById('site-url')
const siteName = document.getElementById('site-name')
const siteKind = document.getElementById('site-kind')
const siteXratedOption = siteKind.querySelector('option[value="xrated"]')
const siteType = document.getElementById('site-type')
const editSiteType = document.getElementById('edit-site-type')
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
const apiForm = document.getElementById('api-form')
const apiNote = document.getElementById('api-note')
const xratedChip = document.querySelector('.game-filter[data-filter="xrated"]')
const parentalEnabled = document.getElementById('parental-enabled')
const parentalPin = document.getElementById('parental-pin')
const parentalNewPin = document.getElementById('parental-new-pin')
const parentalNote = document.getElementById('parental-note')
const parentalStatus = document.getElementById('parental-status')
const parentalSave = document.getElementById('parental-save')
const parentalRemove = document.getElementById('parental-remove')
const apiIgdbId = document.getElementById('api-igdb-id')
const apiIgdbSecret = document.getElementById('api-igdb-secret')
const apiRealDebridToken = document.getElementById('api-real-debrid-token')
const apiRetroUsername = document.getElementById('api-retro-username')
const apiRetroKey = document.getElementById('api-retro-key')
const linkDevices = document.getElementById('link-devices')
const linkNote = document.getElementById('link-note')
const linkCopy = document.getElementById('link-copy')
const linkPing = document.getElementById('link-ping')
const linkClipNote = document.getElementById('link-clip-note')
const netAddress = document.getElementById('net-address')
const netCopy = document.getElementById('net-copy')
const netQr = document.getElementById('net-qr')
const netAppQr = document.getElementById('net-app-qr')
const netAppUrl = document.getElementById('net-app-url')
const netAppBuild = document.getElementById('net-app-build')
const netAppCheck = document.getElementById('net-app-check')
const netAppCopy = document.getElementById('net-app-copy')
const netCode = document.getElementById('net-code')
const netNewCode = document.getElementById('net-new-code')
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
const pointerScroll = document.getElementById('pointer-scroll')
const pointerScrollValue = document.getElementById('pointer-scroll-value')
const pointerSpin = document.getElementById('pointer-spin')
const pointerSpinValue = document.getElementById('pointer-spin-value')
const triggerModeLeft = document.getElementById('trigger-mode-left')
const triggerStrengthLeft = document.getElementById('trigger-strength-left')
const triggerStrengthLeftValue = document.getElementById('trigger-strength-left-value')
const triggerModeRight = document.getElementById('trigger-mode-right')
const triggerStrengthRight = document.getElementById('trigger-strength-right')
const triggerStrengthRightValue = document.getElementById('trigger-strength-right-value')
const uiFontSelect = document.getElementById('ui-font')
// Theme → Theme colour: one hundred and twenty-eight swatches, each one colour blended through three
// tones of itself.
const paletteSwatches = document.getElementById('palette-swatches')
const paletteShades = document.getElementById('palette-shades')
const backdropDim = document.getElementById('backdrop-dim')
const backdropDimValue = document.getElementById('backdrop-dim-value')
const backdropImagePreview = document.getElementById('backdrop-image-preview')
const backdropImageName = document.getElementById('backdrop-image-name')
const backdropImageBrowse = document.getElementById('backdrop-image-browse')
const backdropImageClear = document.getElementById('backdrop-image-clear')
const backdropBlur = document.getElementById('backdrop-blur')
const backdropBlurValue = document.getElementById('backdrop-blur-value')
const ringSpeed = document.getElementById('ring-speed')
const ringSpeedValue = document.getElementById('ring-speed-value')
const controllerStatus = document.getElementById('controller-status')
const aboutVersion = document.getElementById('about-version')
const aboutElectron = document.getElementById('about-electron')
const gamingRomsRoot = document.getElementById('gaming-roms-root')
const gamingEmulatorsRoot = document.getElementById('gaming-emulators-root')
const gamingRomsChange = document.getElementById('gaming-roms-change')
const gamingEmulatorsChange = document.getElementById('gaming-emulators-change')
const gamingPools = document.getElementById('gaming-pools')
const gamingPoolAdd = document.getElementById('gaming-pool-add')
const gamingPathsNote = document.getElementById('gaming-paths-note')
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
const kioskToggle = document.getElementById('kiosk-toggle')
const kioskNote = document.getElementById('kiosk-note')

let wifiState = {}
let bluetoothState = {}
let pendingWifi = null
let wifiScanning = false
let bluetoothScanning = false
let audioState = { output: { devices: [], level: 0, mute: false }, input: { devices: [], level: 0, mute: false } }
let powerState = { battery: null, plans: [], active: '' }
let powerActionsBuilt = false
let windowedMode = false
// The folders Games and the emulators are read from, as the Advanced pane last showed them.
let gamingPathsState = null

const POWER_ACTIONS = [
  { id: 'lock', label: 'Lock' },
  { id: 'sleep', label: 'Sleep' },
  { id: 'signout', label: 'Sign out' },
  { id: 'restart', label: 'Restart' },
  { id: 'shutdown', label: 'Shut down', danger: true },
]

// Closing NetShell is safe now that Explorer is always the shell underneath: the bar hands the
// taskbar back and the desktop is still there, so the way out is offered whether or not there is a
// tray icon to quit from. Kiosk mode is the one thing that takes it away again.
function powerActionList() {
  if (prefs.kiosk) return POWER_ACTIONS
  return [...POWER_ACTIONS, { id: 'exit', label: 'Exit NetShell' }]
}

// Kiosk mode is the one preference that changes a menu rather than the look, so its switch says what
// it will do next and the power menus are rebuilt the moment it changes.
function renderKiosk() {
  if (!kioskToggle) return
  kioskToggle.textContent = prefs.kiosk ? 'Turn off kiosk mode' : 'Turn on kiosk mode'
  kioskToggle.title = prefs.kiosk
    ? 'Offer Exit NetShell in the power menu again'
    : 'Take Exit NetShell out of the power menu'
  kioskNote.textContent = prefs.kiosk
    ? 'Kiosk mode is on: the power menu has no Exit NetShell, so the bar stays up until this switch is turned off.'
    : 'Kiosk mode hides Exit NetShell from the power menu, so the bar cannot be closed from NetShell itself. Everything else stays usable, and this switch turns it back off.'
}

// Both places that draw the actions come from the same list, so both are rebuilt together.
function refreshPowerActions() {
  buildPowerMenu()
  powerActions.textContent = ''
  powerActionsBuilt = false
  buildPowerActions()
}

kioskToggle.addEventListener('click', async () => {
  await savePrefs({ kiosk: !prefs.kiosk })
  refreshPowerActions()
})

let sites = []
let webApps = []
let apps = []
let games = []
let defaultVisible = []
let webVisible = []
let addedVisible = []
let programsVisible = []
let romState = { root: '', platforms: [] }
let romPlatform = ''
let romsLoaded = false
let romsLoading = false
let romArtToken = 0
let webGames = []
let myGames = []
// The games the storefronts have installed here, drawn with the user's own games below the launchers.
let storeGames = []
let platformChoices = null
let loaded = false
let artLookupRunning = false
// The kind chip pressed on the Games tab: the stores, since there is no "everything" view.
let gameFilter = 'store'
// The chip pressed on the Entertainment tab: video first, since that is most of what ships.
let webFilter = 'video'
// Which sort of X-rated site the grid is showing. There is no "All" tab: the strip is a choice of
// one, and this is it.
let xratedType = 'tube'
// The chip pressed on the Applications tab: the programs on this PC, not the web applications.
let appsFilter = 'native'
// Whether the X-rated section belongs on the Games tab at all: it is there only while a PIN is set and
// the switch in Settings is off.
let xratedVisible = false
// RecompLauncher's library, for the Recomps chip: read from that launcher's own file the first time
// the chip is used, and refreshed whenever the Games tab is reopened.
let recompGames = []
let recompAvailable = false
let recompsLoaded = false
let recompsLoading = false
let editing = null
let tab = 'gaming' // Games is the launcher's front page

// The pad's lights: a lightbar colour and a five-bit dot pattern, matching electron/leds.js.
const DEFAULT_LEDS = { colour: '#0000ff', pattern: 0x04 }
let leds = { ...DEFAULT_LEDS }
let ledTimer = null
let ledsMirrored = false

// The controller pointer: the left stick and triggers driving the desktop mouse, and its feel.
// The mapping itself lives in electron/pointer.js; this only holds the saved choices.
let pointer = { enabled: true, speed: 18, deadzone: 0.15, curve: 1.3, scroll: 6, spin: 0.22 }
let pointerTimer = null

// The DualSense trigger motors use a fixed preset each; the virtual Xbox pad cannot forward game
// effects.
let triggerEffects = { left: { mode: 'off', strength: 60 }, right: { mode: 'off', strength: 60 } }
let triggerTimer = null

function matches(item, query) {
  if (tab === 'web') return item.name.toLowerCase().includes(query) || item.url.toLowerCase().includes(query)
  // A web game and a manually added game both carry an address worth searching.
  if (item.url) return item.name.toLowerCase().includes(query) || String(item.url).toLowerCase().includes(query)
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
    // The Entertainment chips split the sites the way the Games chips split the games: a site has one
    // kind, and the chip that is pressed is the only one drawn. A site older stores wrote without a
    // kind is a video site.
    const kindOf = (site) => site.kind || 'video'
    // Inside X-Rated the type strip narrows it one more step, so a tube never sits beside a booru or
    // a studio. Web applications live on the Applications tab and never on this one.
    const here = (site) =>
      site.section !== 'apps' &&
      kindOf(site) === webFilter &&
      (webFilter !== 'xrated' || (site.type || 'other') === xratedType)
    return {
      defaults: sites.filter((site) => site.builtin && here(site)),
      added: sites.filter((site) => !site.builtin && here(site)),
    }
  }
  if (tab === 'apps') {
    // The Applications tab has two chips. Web is only the web applications; Native is the programs —
    // NetShell's own in the rail beside the grid, the permanent ones, and whatever was picked off
    // this PC by hand.
    if (appsFilter === 'web') return { defaults: [], web: webApps, added: [] }
    return {
      defaults: apps.filter((program) => program.permanent && !program.shipped),
      added: apps.filter((program) => !program.permanent),
    }
  }
  // Games is three groups in order: the launchers and shops NetShell knows, the web games it ships,
  // and the games themselves — the ones the stores have installed and whatever was added by hand.
  // Each group gets its own place in the grid.
  return { defaults: games, web: webGames, added: [...storeGames, ...myGames] }
}

// What the Games tab says with nothing to show. The Recomps chip's emptiness is RecompLauncher's
// doing — nothing installed, or nothing to install them with — so it says which.
function emptyGamesText() {
  if (gameFilter === 'recomp') {
    return recompAvailable
      ? 'No recomps yet — install them in RecompLauncher'
      : 'No recomps yet — RecompLauncher is not installed'
  }
  if (gameFilter === 'xrated') {
    return 'Nothing here — parental controls keep the X-rated stores off this tab'
  }
  return 'No games yet — add one with +'
}

// What the Entertainment tab says with nothing to show, in the words of the chip pressed.
const WEB_KIND_WORDS = { video: 'video', music: 'music', social: 'social', cloud: 'cloud', xrated: 'X-rated' }

// The X-rated grid is split by what each site is, down a strip on the left. There is no "All": the
// strip is a choice of one sort of site, and the grid under it holds only that. The order is the
// order the shipped list is grouped in.
const XRATED_TYPES = [
  { type: 'tube', label: 'Tubes', one: 'tube' },
  { type: 'studio', label: 'Studios', one: 'studio' },
  { type: 'cam', label: 'Cams', one: 'cam' },
  { type: 'ai', label: 'AI', one: 'AI' },
  { type: 'leak', label: 'Leaks', one: 'leak' },
  { type: 'chat', label: 'Chat', one: 'chat' },
  { type: 'vr', label: 'VR', one: 'VR' },
  { type: 'hookup', label: 'Hookups', one: 'hookup' },
  { type: 'booru', label: 'Boorus', one: 'booru' },
  { type: 'board', label: 'Boards', one: 'image board' },
  // Where a hand-added site lands when it is not filed under one of the others. It only gets a tab
  // while something is in it, so a site can never end up with nowhere to be seen.
  { type: 'other', label: 'Other', one: 'X-rated' },
]
const XRATED_TYPE_WORD = new Map(XRATED_TYPES.map((entry) => [entry.type, entry.one]))

function emptyWebText() {
  if (webFilter === 'xrated') {
    return `No ${XRATED_TYPE_WORD.get(xratedType) || 'X-rated'} sites yet — add one with +`
  }
  return `No ${WEB_KIND_WORDS[webFilter] || 'entertainment'} sites yet — add one with +`
}

// What the Applications tab says with nothing to show, in the words of the chip pressed.
function emptyAppsText() {
  return appsFilter === 'web'
    ? 'No web applications yet — add one with +'
    : 'No applications yet — add a program with +'
}

// A storefront in the catalog carries no kind of its own, so Stores is what it counts as; everything
// else says what it is. A game a store has installed is a PC game as far as the chips are concerned,
// so PC shows those and the games added by hand alike. The adult shops have a chip of their own, so
// Stores is the rest of them.
function gameKind(item) {
  if (item.adult) return 'xrated'
  if (item.kind === 'store') return 'pc'
  return item.kind || 'store'
}

// The emulators the ROM library can start a game with, one entry per emulator, from the platforms
// the scan found. A platform with no emulator set up has nothing to start, so it is left out.
function emulatorDefaults() {
  // What the scan found on this PC, so a tile can start the emulator's own program rather than only
  // naming it: exePath is the path the Emulated row opens.
  const installed = new Map((romState.emulators || []).map((emulator) => [emulator.name, emulator]))
  const byName = new Map()
  for (const platform of romState.platforms || []) {
    if (!platform.emulator) continue
    const entry = byName.get(platform.emulator) || {
      id: `emulator:${platform.emulator}`,
      kind: 'emulator',
      name: platform.emulator,
      exePath: (installed.get(platform.emulator) || {}).exePath || '',
      platforms: [],
    }
    entry.platforms.push(platform)
    byName.set(platform.emulator, entry)
  }
  // An emulator on this PC with no platform of its own still belongs on the row: before the first
  // game is added, what is installed is the only thing the row can usefully show.
  for (const emulator of romState.emulators || []) {
    if (byName.has(emulator.name)) continue
    byName.set(emulator.name, {
      id: `emulator:${emulator.name}`,
      kind: 'emulator',
      name: emulator.name,
      exePath: emulator.exePath || '',
      platforms: [],
    })
  }
  return [...byName.values()]
}

function applyFilter() {
  const query = input.value.trim().toLowerCase()
  const groups = groupsForTab()
  const pick = (list) => (query ? list.filter((item) => matches(item, query)) : list)
  // The kind chips narrow the Games tab to one sort of tile; a chip is always pressed.
  const narrow = (list) =>
    tab === 'gaming' ? list.filter((item) => gameKind(item) === gameFilter) : list
  // The Web tab's built-in sites and the gaming roster read A to Z; the Apps tab keeps its shipped
  // order, and user-added tiles are alphabetical on every tab.
  const sortDefaults = tab === 'web' || tab === 'gaming'
  // Under Emulated the shipped row is the emulators themselves, not the launchers and web games
  // that belong to the other kinds.
  defaultVisible =
    tab === 'gaming' && gameFilter === 'rom'
      ? alphabetical(pick(emulatorDefaults()))
      : tab === 'gaming' && gameFilter === 'recomp'
        ? alphabetical(pick(recompGames))
        : sortDefaults
        ? alphabetical(narrow(pick(groups.defaults)))
        : narrow(pick(groups.defaults))
  webVisible = alphabetical(narrow(pick(groups.web || [])))
  addedVisible = alphabetical(narrow(pick(groups.added)))
  // NetShell's own programs ride in the fixed rail on every tab, clear of the tile groups — except
  // under the Web chip, which is only about web applications.
  programsVisible =
    tab === 'apps' && appsFilter === 'web' ? [] : pick(apps.filter((program) => program.shipped))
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

// A tile with no artwork of its own gets a colour rather than a grey plate. The hue comes from its
// name, so the same site or game is the same colour every time the grid is drawn.
function tintGlobe(globe, seed, tint) {
  let hue = 0
  for (const char of String(seed || '')) hue = (hue * 31 + char.codePointAt(0)) % 360
  // A program can name its own hue — Downloads does — and everything else keeps the hashed one.
  if (Number.isFinite(tint)) hue = tint
  globe.style.background = `linear-gradient(145deg, hsl(${hue} 72% 56%), hsl(${(hue + 34) % 360} 68% 38%))`
  globe.style.color = '#ffffff'
  return globe
}

function iconNode(site) {
  const globe = document.createElement('span')
  globe.className = 'globe'
  // The icon NetShell already fetched for this site; the favicon service is the live fallback
  // while that first fetch is still running, and a globe glyph covers the sites that have neither.
  const src = (site && site.icon) || (site ? logoUrl(site.url) : '')
  const seed = (site && (site.name || site.url)) || ''
  if (!src) {
    tintGlobe(globe, seed)
    globe.append(icon('public'))
    return globe
  }
  const logo = document.createElement('img')
  logo.className = 'tile-logo'
  logo.alt = ''
  logo.decoding = 'async'
  logo.src = src
  logo.addEventListener('error', () => {
    tintGlobe(globe, seed)
    globe.replaceChildren(icon('public'))
  })
  globe.append(logo)
  return globe
}

function tileFor(item) {
  if (tab === 'web') return siteTile(item)
  // A web application is a tile with an address, so it opens the same way a website does.
  if (tab === 'apps' && item.url) return siteTile(item)
  if (tab === 'gaming') {
    if (item.kind === 'store') return storeTile(item)
    if (item.kind === 'emulator') return emulatorTile(item)
    if (item.kind === 'recomp') return recompTile(item)
    // A shipped web game is permanent; a web game added by hand is the user's to edit and remove.
    if (item.kind === 'web') return item.builtin ? webGameTile(item) : myGameTile(item)
    if (item.kind === 'pc' || item.kind === 'rom') return myGameTile(item)
    return gameTile(item)
  }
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
    // A program with no icon of its own draws its glyph, which NetShell's own programs set, on a plate
    // tinted from its name rather than a grey one.
    tintGlobe(wrap, program.name || program.id, program.tint)
    wrap.append(icon(program.glyph || 'apps'))
  }
  return wrap
}

function appTile(program) {
  // NetShell's own programs carry a short label for the tile; the full name is kept for messages.
  const label = program.label || program.name
  // Faded means the Store can install it, so its tooltip says that rather than "not on this PC".
  const status = program.missing
    ? program.installable
      ? `${label} — not installed`
      : `${label} — not on this PC`
    : label
  const tile = tileShell(program, status)
  if (program.missing) tile.classList.add('missing')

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
  tile.addEventListener('click', () => {
    // A program whose file is gone cannot start. The family's own three are installed from the
    // Store, so a faded one opens the Store; anything else says what is wrong.
    if (program.missing) {
      if (program.installable) {
        showGamesNote(`${label} is not installed — the Store installs it.`)
        launchProgram({ id: 'netshell-store', name: 'NetShell Store', label: 'Store' })
        return
      }
      showGamesNote(
        program.permanent
          ? `${label} is not on this PC.`
          : `${label} is not on this PC any more — use Edit to point it at the program.`,
      )
      return
    }
    launchProgram(program)
  })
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
    tintGlobe(wrap, game.name)
    const initial = document.createElement('span')
    initial.className = 'tile-initial'
    initial.textContent = (String(game.name || '').trim().charAt(0) || '?').toUpperCase()
    wrap.append(initial)
  }
  return wrap
}

// An emulator on the Emulated filter: it stands for every platform it can start, and a click opens
// the emulator itself, so what is installed can be set up before a first game exists. The platforms
// it covers are listed in its title, and picking one of them below narrows the library.
function emulatorTile(emulator) {
  const platforms = emulator.platforms.length
  const games = emulator.platforms.reduce((total, platform) => total + platform.count, 0)
  const idle = platforms === 0
  const tile = tileShell(
    emulator,
    idle
      ? `${emulator.name} — installed, no games for it yet`
      : `${emulator.name} — ${platforms} ${platforms === 1 ? 'platform' : 'platforms'}, ${games} ${games === 1 ? 'game' : 'games'}`,
  )

  const iconWrap = document.createElement('span')
  iconWrap.className = 'tile-icon'
  const globe = document.createElement('span')
  globe.className = 'globe'
  tintGlobe(globe, emulator.name)
  globe.append(icon('sports_esports'))
  iconWrap.append(globe)

  const name = document.createElement('span')
  name.className = 'tile-name'
  name.textContent = emulator.name

  tile.append(iconWrap, name)
  tile.addEventListener('click', async () => {
    if (!emulator.exePath) {
      romsNoteEl.hidden = false
      romsNoteEl.textContent = `${emulator.name} has no program NetShell can start.`
      return
    }
    const result = await api.launchEmulator(emulator.name)
    if (result && result.ok === false) {
      romsNoteEl.hidden = false
      romsNoteEl.textContent = result.error
    }
  })
  return tile
}

// A recomp RecompLauncher has installed. It is neither an emulator nor a storefront: the tile starts
// the game through that launcher, which is what keeps its updates, saves and play time in one place.
function recompTile(game) {
  const tile = tileShell(
    game,
    `${game.name} — a recomp in RecompLauncher${game.version ? ` (${game.version})` : ''}`,
  )

  const iconWrap = document.createElement('span')
  iconWrap.className = 'tile-icon'
  const globe = document.createElement('span')
  globe.className = 'globe'
  tintGlobe(globe, game.name)
  globe.append(romInitial(game.name))
  iconWrap.append(globe)

  const name = document.createElement('span')
  name.className = 'tile-name'
  name.textContent = game.name

  tile.append(iconWrap, name)
  tile.addEventListener('click', async () => {
    const result = await api.launchRecomp(game.recompId)
    if (result && result.ok === false) showGamesNote(result.error)
  })
  return tile
}

// A launcher on the Gaming tab. The set is fixed, so there is nothing to remove; one that is not on
// this PC yet is dimmed and does nothing until it is installed.
function gameTile(game) {
  // A shop with an address is still worth a click without its client installed: the tile opens the
  // shop, and only a launcher with neither an exe nor an address is dimmed.
  const missing = !game.target && !game.url
  const tile = tileShell(game, missing ? `${game.name} — not on this PC` : game.name)
  if (missing) tile.classList.add('missing')

  const iconWrap = document.createElement('span')
  iconWrap.className = 'tile-icon'
  iconWrap.append(gameIconNode(game))

  const name = document.createElement('span')
  name.className = 'tile-name'
  name.textContent = game.name

  tile.append(iconWrap, name)
  tile.addEventListener('click', () => {
    if (missing) {
      showGamesNote(`${game.name} is not installed here.`)
      return
    }
    showGamesNote('')
    launchGame(game)
  })
  return tile
}

function render() {
  renderRoms()
  renderArtNote()
  defaultGridEl.textContent = ''
  webGamesGrid.textContent = ''
  gridEl.textContent = ''
  programsEl.textContent = ''
  defaultGridEl.hidden = true
  webGamesGrid.hidden = true
  gridEl.hidden = true
  webGridRuleEl.hidden = true
  gridRuleEl.hidden = true
  gameFiltersEl.hidden = tab !== 'gaming'
  appsFiltersEl.hidden = tab !== 'apps'
  webFiltersEl.hidden = tab !== 'web'
  // The type strip is the left column of the X-rated grid: there while that chip is pressed and the
  // parental section is open, gone the moment another chip is or the section is shut.
  const showXratedTypes = tab === 'web' && webFilter === 'xrated' && xratedVisible
  xratedTypesEl.hidden = !showXratedTypes
  document.body.classList.toggle('has-xrated-types', showXratedTypes)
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

  if (!defaultVisible.length && !webVisible.length && !addedVisible.length && !programsVisible.length) {
    emptyEl.hidden = false
    if (input.value.trim()) {
      const what = tab === 'web' ? 'entertainment' : tab === 'gaming' ? 'games' : 'applications'
      emptyEl.textContent = `No matching ${what}`
    } else {
      emptyEl.textContent =
        tab === 'web'
          ? emptyWebText()
          : tab === 'gaming'
            ? emptyGamesText()
            : emptyAppsText()
    }
    return
  }

  emptyEl.hidden = true
  const appendTiles = (items, target, build = tileFor) => {
    if (!items.length) return
    target.hidden = false
    const fragment = document.createDocumentFragment()
    items.forEach((item) => fragment.append(build(item)))
    target.append(fragment)
  }
  appendTiles(defaultVisible, defaultGridEl)
  webGamesGrid.setAttribute('aria-label', tab === 'apps' ? 'Web applications' : 'Web games')
  appendTiles(webVisible, webGamesGrid)
  appendTiles(addedVisible, gridEl)
  // One line between the launchers and the web games, one before the user's own. Applications and
  // Entertainment keep their line even before anything has been added; Games draws it only when
  // there is something below it.
  webGridRuleEl.hidden = !(defaultVisible.length && webVisible.length)
  gridRuleEl.hidden =
    defaultVisible.length + webVisible.length === 0 || (addedVisible.length === 0 && tab === 'gaming')
  // The rail holds NetShell's own programs on every tab, so it always draws the program tile.
  appendTiles(programsVisible, programsEl, appTile)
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
  // The Emulated row is drawn from the library, so the grid needs the emulators that just arrived.
  if (tab === 'gaming' && gameFilter === 'rom') applyFilter()
}

// RecompLauncher's library, for the Recomps chip. It is read from that launcher's own file rather
// than kept in parallel: the tiles are what it has installed, and a click asks it to play the game,
// so its updates, saves and play time stay in one place.
async function loadRecomps() {
  if (!api || typeof api.recomps !== 'function' || recompsLoading) return
  recompsLoading = true
  try {
    const state = await api.recomps()
    recompGames = (state && state.games) || []
    recompAvailable = Boolean(state && state.available)
  } catch {
    recompGames = []
    recompAvailable = false
  }
  recompsLoading = false
  recompsLoaded = true
  if (tab === 'gaming' && gameFilter === 'recomp') applyFilter()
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

function romInitial(title) {
  const initial = document.createElement('span')
  initial.className = 'tile-initial'
  initial.textContent = (String(title || '').trim().charAt(0) || '?').toUpperCase()
  return initial
}

// Art arrives after the grid is drawn: ArcadeItalia and IGDB are network answers, and a tile that
// waits for one would leave the grid empty on a slow line. The initial stands in until it lands.
function applyRomArt(tile, game, platform, art) {
  const globe = tile.querySelector('.globe')
  if (art.image && globe) {
    const image = document.createElement('img')
    image.className = 'app-icon'
    image.alt = ''
    image.loading = 'lazy'
    image.decoding = 'async'
    image.src = art.image
    image.addEventListener('error', () => {
      tintGlobe(globe, game.title)
      globe.replaceChildren(romInitial(game.title))
    })
    globe.replaceChildren(image)
  }

  const parts = [art.title || game.title, art.year, art.maker].filter(Boolean)
  tile.title = `${parts.join(' · ')} — ${platform.name}`
}

async function fillRomArt(platform, tiles) {
  if (!api || typeof api.romArt !== 'function' || tiles.length === 0) return
  const token = romArtToken

  let art = {}
  try {
    art = await api.romArt(platform.slug, tiles.map(({ game }) => game.id))
  } catch {
    return
  }
  // A later render (another platform, another search) owns the grid now.
  if (token !== romArtToken || !art) return

  for (const { game, tile } of tiles) {
    const found = art[game.id]
    if (found) applyRomArt(tile, game, platform, found)
  }
}

function renderRoms() {
  // The library is the Emulated view, so the launcher, web and PC filters put it away entirely.
  const visible = tab === 'gaming' && romsLoaded && gameFilter === 'rom'
  romsEl.hidden = !visible
  if (!visible) return
  // Any art still on its way belongs to the tiles this render is about to replace.
  romArtToken += 1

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
    const where = (romState.roots || []).length > 1 ? 'any of the game folders' : romState.root || 'the games folder'
    romsNoteEl.textContent = `No ROMs in ${where} yet — a folder per platform with games in it is all it takes.`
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

  const tiles = []
  const fragment = document.createDocumentFragment()
  for (const game of games) {
    const tile = romTile(platform, game)
    tiles.push({ game, tile })
    fragment.append(tile)
  }
  romGamesEl.append(fragment)
  fillRomArt(platform, tiles)
}

async function launchProgram(program) {
  if (!api) return
  showGamesNote('')
  const result = await api.launchProgram(program.id)
  if (result && result.ok === false) {
    showGamesNote(result.error || `${program.label || program.name} could not start.`)
  }
  input.value = ''
  applyFilter()
}

// A game a store has installed: it is on the tab because it is on the PC, so its tile carries the
// cover the store cached for it (or its icon), and a click asks that store to start it.
function storeTile(game) {
  const tile = tileShell(game, `${game.name} — installed in ${game.store || 'Steam'}`)

  const iconWrap = document.createElement('span')
  iconWrap.className = 'tile-icon'
  if (game.cover) {
    const cover = document.createElement('img')
    cover.className = 'tile-art'
    cover.alt = ''
    cover.src = game.cover
    iconWrap.append(cover)
  } else {
    iconWrap.append(gameIconNode(game))
  }

  const name = document.createElement('span')
  name.className = 'tile-name'
  name.textContent = game.name

  tile.append(iconWrap, name)
  tile.addEventListener('click', () => launchGame(game))
  return tile
}

// A web game on the Games tab: the same site icon a Web tile wears, opened by Brave in app mode.
function webGameTile(game) {
  const tile = tileShell(game, `${game.name} — ${game.url}`)

  const iconWrap = document.createElement('span')
  iconWrap.className = 'tile-icon'
  iconWrap.append(iconNode({ icon: game.icon, url: game.url }))

  const name = document.createElement('span')
  name.className = 'tile-name'
  name.textContent = game.name

  tile.append(iconWrap, name)
  tile.addEventListener('click', () => launchGame(game))
  return tile
}

function platformLabel(slug) {
  const known = (platformChoices || []).find((platform) => platform.slug === slug)
  return known ? known.name : String(slug || '')
}

function showGamesNote(message) {
  gamesNoteEl.hidden = !message
  gamesNoteEl.textContent = message || ''
}

// How many emulated games still have no cover, with one button to retry them all: this is the way
// back for a library added before IGDB was set up.
function renderArtNote() {
  const missing = tab === 'gaming' && loaded ? myGames.filter((game) => game.kind !== 'web' && !game.art).length : 0
  artNote.hidden = missing === 0
  if (missing === 0) return
  artNoteText.textContent = missing === 1 ? '1 game has no box art.' : `${missing} games have no box art.`
  artNoteButton.disabled = artLookupRunning
  artNoteButton.textContent = artLookupRunning ? 'Looking…' : 'Look up box art'
}

// A game added by hand: its own icon when the file or the site has one, its initial until art
// lands, and the edit and remove buttons every entry the user made carries.
function myGameTile(game) {
  const detail = game.kind === 'rom' ? platformLabel(game.platform) : game.kind === 'web' ? game.url : game.target
  const tile = tileShell(game, `${game.name} — ${detail}`)

  const iconWrap = document.createElement('span')
  iconWrap.className = 'tile-icon'
  if (game.art && game.art.image) {
    // The same cover the scanned library shows, so one game looks the same wherever it is listed.
    const cover = document.createElement('img')
    cover.className = 'tile-art'
    cover.alt = ''
    cover.src = game.art.image
    iconWrap.append(cover)
  } else {
    const globe = document.createElement('span')
    globe.className = 'globe'
    if (game.icon) {
      const image = document.createElement('img')
      image.className = 'app-icon'
      image.alt = ''
      image.src = game.icon
      globe.append(image)
    } else {
      tintGlobe(globe, game.name)
      globe.append(romInitial(game.name))
    }
    iconWrap.append(globe)
  }

  const name = document.createElement('span')
  name.className = 'tile-name'
  name.textContent = game.name

  tile.append(iconWrap, name)
  tile.append(tileEdit(game, () => openEdit('game', game)))
  tile.append(
    tileRemove(game, async () => {
      const result = await api.removeGame(game.id)
      if (result && result.ok) setMyGames(result)
    }),
  )
  tile.addEventListener('click', async () => {
    showGamesNote('')
    const result = await api.launchMyGame(game.id)
    if (result && result.ok === false) showGamesNote(result.error || `${game.name} could not start.`)
  })
  return tile
}

function setMyGames(result) {
  myGames = Array.isArray(result && result.entries) ? result.entries : []
  loaded = true
  applyFilter()
}

async function loadMyGames() {
  if (!api || typeof api.myGames !== 'function') return
  try {
    setMyGames(await api.myGames())
  } catch {
    // the tab keeps whatever it already had; the next open asks again
  }
}

async function loadPlatformChoices() {
  if (platformChoices !== null || !api || typeof api.gamePlatforms !== 'function') return platformChoices || []
  try {
    platformChoices = await api.gamePlatforms()
  } catch {
    platformChoices = []
  }
  return platformChoices
}

// "mame" is what an arcade zip belongs to, so it is the first thing the add menu offers.
function preferredPlatformSlug() {
  const choices = platformChoices || []
  return choices.some((platform) => platform.slug === 'mame') ? 'mame' : String((choices[0] && choices[0].slug) || '')
}

function fillPlatformOptions(select, selected) {
  select.textContent = ''
  for (const platform of platformChoices || []) {
    const option = document.createElement('option')
    option.value = platform.slug
    option.textContent = platform.name
    if (platform.slug === selected) option.selected = true
    select.append(option)
  }
  if (platformChoices === null) loadPlatformChoices().then(() => fillPlatformOptions(select, selected))
}

async function launchGame(game) {
  if (!api) return
  await api.launchGame(game.id)
  input.value = ''
  applyFilter()
}

async function launchSite(site) {
  if (!api) return
  showGamesNote('')
  const result = await api.launch(site.id)
  // Without Brave there is no site window; the note says why rather than the click doing nothing.
  if (result && result.ok === false) showGamesNote(result.error || `${site.name} could not open.`)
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
      if (api) await api.action(action.id).catch(() => {})
    })
    powerMenu.append(item)
  }
}

function setSites(result) {
  const all = Array.isArray(result && result.sites) ? result.sites : []
  const defaults = Array.isArray(result && result.defaults) ? result.defaults : all.filter((site) => site.builtin)
  const added = Array.isArray(result && result.added)
    ? result.added
    : all.filter((site) => !site.builtin && site.section !== 'apps')
  const webAppsList = Array.isArray(result && result.webApps)
    ? result.webApps
    : all.filter((site) => !site.builtin && site.section === 'apps')
  // The Entertainment tab draws from `sites`; the Applications tab's web applications are kept
  // apart so they do not turn up in both grids.
  sites = [...defaults, ...added]
  webApps = webAppsList
  loaded = true
  renderXratedTypes()
  applyFilter()
}

// The strip down the left of the X-rated grid: one tab per sort of site that has any, with how many
// sites it holds. The counts are totals, not the search's results, so the strip never moves under
// someone's fingers while they type.
let xratedTypeButtons = []

function xratedCounts() {
  const counts = new Map()
  for (const site of sites) {
    if (site.section === 'apps' || (site.kind || 'video') !== 'xrated') continue
    const type = site.type || 'other'
    counts.set(type, (counts.get(type) || 0) + 1)
  }
  return counts
}

function firstXratedType() {
  const counts = xratedCounts()
  const first = XRATED_TYPES.find((entry) => counts.get(entry.type))
  return first ? first.type : XRATED_TYPES[0].type
}

function renderXratedTypes() {
  const counts = xratedCounts()
  // A sort with nothing in it gets no tab, so the strip is never a column of dead ends.
  const shown = XRATED_TYPES.filter((entry) => counts.get(entry.type))
  if (!shown.some((entry) => entry.type === xratedType)) {
    xratedType = shown.length ? shown[0].type : XRATED_TYPES[0].type
  }
  xratedTypesEl.textContent = ''
  xratedTypeButtons = []
  for (const entry of shown) {
    const tabButton = document.createElement('button')
    tabButton.type = 'button'
    tabButton.className = 'xrated-type'
    tabButton.setAttribute('role', 'tab')
    tabButton.setAttribute('aria-selected', String(entry.type === xratedType))
    tabButton.dataset.type = entry.type
    const label = document.createElement('span')
    label.textContent = entry.label
    const count = document.createElement('span')
    count.className = 'xrated-type-count'
    count.textContent = String(counts.get(entry.type) || 0)
    tabButton.append(label, count)
    tabButton.addEventListener('click', () => {
      xratedType = entry.type
      for (const button of xratedTypeButtons) {
        button.setAttribute('aria-selected', String(button.dataset.type === xratedType))
      }
      applyFilter()
    })
    xratedTypesEl.append(tabButton)
    xratedTypeButtons.push(tabButton)
  }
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

/**
 * The Store installs a program while the launcher waits behind it, so the rail is read again when
 * the launcher comes back to the front. It is not polled: a re-read rebuilds the grid, and doing that
 * on a timer would move the focus out from under whoever is browsing. Nothing changed, nothing is
 * redrawn.
 */
async function refreshProgramsIfChanged() {
  if (!api) return
  try {
    const result = await api.programs()
    const next = Array.isArray(result && result.programs) ? result.programs : []
    const key = (list) => list.map((program) => program.id).sort().join('|')
    if (key(next) !== key(apps)) setApps(result)
  } catch {
    // the rail keeps what it has; the next focus tries again
  }
}

window.addEventListener('focus', refreshProgramsIfChanged)

async function loadGames() {
  if (!api) return
  loadPlatformChoices()
  loadMyGames()
  let result
  try {
    result = await api.gaming()
  } catch {
    return // keep what is on screen; the next open tries again
  }
  const next = Array.isArray(result && result.games) ? result.games : []
  const nextWeb = Array.isArray(result && result.webGames) ? result.webGames : []
  const nextStore = Array.isArray(result && result.installed) ? result.installed : []
  // A launcher or a game installed while NetShell ran turns up on the next open; when nothing
  // changed the tab is left as it is, so an open list is not rebuilt.
  if (
    JSON.stringify(next) === JSON.stringify(games) &&
    JSON.stringify(nextWeb) === JSON.stringify(webGames) &&
    JSON.stringify(nextStore) === JSON.stringify(storeGames)
  )
    return
  games = next
  webGames = nextWeb
  storeGames = nextStore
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
  const merged = (entries) =>
    entries.map((site) => {
      const next = byId.get(site.id)
      if (next && next.icon && next.icon !== site.icon) {
        changed = true
        return { ...site, icon: next.icon }
      }
      return site
    })
  sites = merged(sites)
  webApps = merged(webApps)
  if (!changed || (tab !== 'web' && tab !== 'apps')) return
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
  pointerScroll.value = String(pointer.scroll)
  pointerScroll.disabled = !pointer.enabled
  pointerScrollValue.textContent = String(pointer.scroll)
  pointerSpin.value = String(Math.round(pointer.spin * 100))
  pointerSpin.disabled = !pointer.enabled
  pointerSpinValue.textContent = `${Math.round(pointer.spin * 100)}%`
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
    scroll: pointer.scroll,
    spin: pointer.spin,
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
  for (const [mode, strength, label, effect] of [
    [triggerModeLeft, triggerStrengthLeft, triggerStrengthLeftValue, triggerEffects.left],
    [triggerModeRight, triggerStrengthRight, triggerStrengthRightValue, triggerEffects.right],
  ]) {
    mode.value = effect.mode
    strength.value = String(effect.strength)
    label.textContent = `${effect.strength}%`
    strength.disabled = effect.mode === 'off'
  }
}

async function applyTriggerEffects() {
  if (!api) return
  const saved = await api.setTriggers({ left: triggerEffects.left, right: triggerEffects.right })
  if (saved && saved.left && saved.right) {
    triggerEffects = { left: { ...saved.left }, right: { ...saved.right } }
  }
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
    if (saved && saved.left && saved.right) {
      triggerEffects = { left: { ...saved.left }, right: { ...saved.right } }
    }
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

pointerScroll.addEventListener('input', () => {
  pointer.scroll = Number(pointerScroll.value)
  pointerScrollValue.textContent = String(pointer.scroll)
  applyPointerSoon()
})

pointerSpin.addEventListener('input', () => {
  pointer.spin = Number(pointerSpin.value) / 100
  pointerSpinValue.textContent = `${Math.round(pointer.spin * 100)}%`
  applyPointerSoon()
})

for (const [side, mode] of [
  ['left', triggerModeLeft],
  ['right', triggerModeRight],
]) {
  mode.addEventListener('change', () => {
    triggerEffects[side].mode = mode.value
    renderTriggerEffects()
    applyTriggerEffects()
  })
}

for (const [side, strength, label] of [
  ['left', triggerStrengthLeft, triggerStrengthLeftValue],
  ['right', triggerStrengthRight, triggerStrengthRightValue],
]) {
  strength.addEventListener('input', () => {
    triggerEffects[side].strength = Number(strength.value)
    label.textContent = `${triggerEffects[side].strength}%`
    applyTriggerEffectsSoon()
  })
}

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
  devices: { title: 'Devices', subtitle: 'The NetConnect phone app, and the phones paired with this computer.' },
  family: { title: 'Family', subtitle: 'The PIN that brings the X-rated section to the Games tab, and keeps it away.' },
  api: { title: 'API', subtitle: 'Keys for the services NetShell talks to.' },
  advanced: {
    title: 'Advanced',
    subtitle: 'Where games and emulators live.',
  },
  about: { title: 'About', subtitle: 'Version and shortcuts.' },
}
let settingsVisible = false
let section = 'input'
let settingsOrigin = 'launcher'

// The saved look: NetShell's UI font choice, an accent colour, backdrop dimming, and the
// NetShell-style start button glyph or custom image.
const DEFAULT_PREFS = {
  kiosk: false,
  uiFont: 'gaming',
  palette: '',
  accent: '#38bdf8',
  secondary: '',
  dim: 0.9,
  backdropImage: '',
  backdropImageName: '',
  backdropBlur: 0,
  ringSpeed: 2.6,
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
  if (name === 'family') refreshParental()
  if (name === 'api') refreshApiKeys()
  if (name === 'advanced') refreshGamingPaths()
}

// The keys live in the profile (api-keys.js); the fields are the only way in or out.
async function refreshApiKeys() {
  if (!api || typeof api.apiKeys !== 'function') return
  try {
    const keys = await api.apiKeys()
    apiIgdbId.value = (keys.igdb && keys.igdb.clientId) || ''
    apiIgdbSecret.value = (keys.igdb && keys.igdb.clientSecret) || ''
    apiRealDebridToken.value = (keys.realdebrid && keys.realdebrid.token) || ''
    apiRetroUsername.value = (keys.retroachievements && keys.retroachievements.username) || ''
    apiRetroKey.value = (keys.retroachievements && keys.retroachievements.key) || ''
    apiNote.hidden = true
  } catch {
    // the fields keep whatever is in them; saving still reports its own failure
  }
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
  // A saved palette is the theme; older settings only have the accent, and that is what they picked.
  const chosen = String(prefs.palette || prefs.accent || '').toLowerCase()
  if (paletteSwatches) {
    for (const swatch of paletteSwatches.querySelectorAll('.palette-swatch')) {
      swatch.setAttribute('aria-pressed', String(swatch.dataset.colour === chosen))
    }
  }
  renderShades()
  renderBackdrop()
  renderStartIcon()
}

function renderBackdrop() {
  const ring = Number(prefs.ringSpeed)
  ringSpeed.value = String(Number.isFinite(ring) ? ring : 2.6)
  ringSpeedValue.textContent = `${(Number.isFinite(ring) ? ring : 2.6).toFixed(1)} s per lap`
  const dim = Number(prefs.dim)
  backdropDim.value = String(Math.round((Number.isFinite(dim) ? dim : 0.9) * 100))
  backdropDimValue.textContent = `${Math.round((Number.isFinite(dim) ? dim : 0.9) * 100)}%`
  const blur = Number(prefs.backdropBlur)
  backdropBlur.value = String(Number.isFinite(blur) ? blur : 0)
  backdropBlurValue.textContent = `${Number.isFinite(blur) ? blur : 0} px`
  const image = String(prefs.backdropImage || '')
  const hasImage = Boolean(image)
  backdropImagePreview.hidden = !hasImage
  if (hasImage) backdropImagePreview.src = image
  else backdropImagePreview.removeAttribute('src')
  backdropImageName.textContent = hasImage
    ? `Picture${prefs.backdropImageName ? ` — ${prefs.backdropImageName}` : ''}`
    : 'No picture — optional.'
  backdropImageClear.hidden = !hasImage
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
  renderKiosk()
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
        palette: prefs.palette,
        accent: prefs.accent,
        secondary: prefs.secondary,
        dim: prefs.dim,
        backdropImage: prefs.backdropImage,
        backdropImageName: prefs.backdropImageName,
        backdropBlur: prefs.backdropBlur,
        ringSpeed: prefs.ringSpeed,
        startIcon: prefs.startIcon,
        startIconImage: prefs.startIconImage,
        startIconImageName: prefs.startIconImageName,
      }),
    150,
  )
}

// The theme colours, kept in src/theme.js beside the tokens they feed, so every window offers the same
// set. Picking one makes the shell's accent, its secondary and its backdrop from that single colour.
// This short fallback only matters if theme.js failed to load at all.
const PALETTES = (window.NetShell && window.NetShell.PALETTES) || [
  '#ff2d55',
  '#fb6fba',
  '#f43f5e',
  '#ff7849',
  '#f59e0b',
  '#eab308',
  '#a3e635',
  '#4ade80',
  '#10b981',
  '#2dd4bf',
  '#06b6d4',
  '#38bdf8',
  '#3b82f6',
  '#6366f1',
  '#8b5cf6',
  '#a855f7',
  '#d946ef',
  '#94a3b8',
]
const SHADE_NAMES = ['100', '200', '300', '400', '500', '600']
const START_ICONS = [
  { id: 'apps', label: 'Apps' },
  { id: 'grid_view', label: 'Grid' },
  { id: 'dashboard', label: 'Dashboard' },
]

function buildPalettes() {
  if (!paletteSwatches) return
  PALETTES.forEach((colour, index) => {
    const swatch = document.createElement('button')
    swatch.type = 'button'
    swatch.className = 'palette-swatch'
    swatch.dataset.colour = colour
    swatch.title = colour
    swatch.setAttribute('aria-label', `Theme colour ${colour}`)
    // The swatch's glow and ring are the colour itself; the three tones inside it are made in CSS.
    swatch.style.setProperty('--swatch', colour)
    // A short stagger so the rows assemble instead of appearing all at once; it is capped so the
    // last of the sixty-four is not left waiting.
    swatch.style.animationDelay = `${Math.min(index * 12, 480)}ms`
    swatch.addEventListener('click', () => savePrefs({ palette: colour, accent: colour }))
    paletteSwatches.append(swatch)
  })
}

// The six shades the picked colour expands into. They are read back from the tokens theme.js just
// set, so the strip always shows what the shell is actually drawing with.
function renderShades() {
  if (!paletteShades) return
  if (!paletteShades.children.length) {
    for (const name of SHADE_NAMES) {
      const chip = document.createElement('div')
      chip.className = 'shade-chip'
      chip.dataset.shade = name
      const fill = document.createElement('i')
      const label = document.createElement('span')
      label.textContent = name
      chip.append(fill, label)
      paletteShades.append(chip)
    }
  }
  const style = getComputedStyle(document.documentElement)
  for (const chip of paletteShades.children) {
    const fill = chip.querySelector('i')
    if (fill) fill.style.background = style.getPropertyValue(`--shade-${chip.dataset.shade}`).trim()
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
  buildPalettes()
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
  renderKiosk()
  // The menu was drawn from the defaults before the saved preferences arrived, so kiosk mode only
  // takes Exit NetShell away here.
  refreshPowerActions()
}


// The folders Games and the emulators are read from. A folder that is not on this PC yet is still
// shown as chosen: it is where the games will go, and hiding it would look like the setting was lost.
function renderGamingPaths(state) {
  if (!state || !gamingRomsRoot) return
  gamingPathsState = state

  gamingRomsRoot.textContent = state.romsRoot || '—'
  gamingRomsRoot.classList.toggle('missing', state.romsRootExists === false)
  gamingEmulatorsRoot.textContent = state.emulatorsRoot || '—'
  gamingEmulatorsRoot.classList.toggle('missing', state.emulatorsRootExists === false)

  gamingPools.textContent = ''
  const pools = Array.isArray(state.pools) ? state.pools : []
  for (const pool of pools) {
    const row = document.createElement('li')
    row.className = 'gaming-pool'
    row.classList.toggle('missing', pool.exists === false)

    const folder = document.createElement('span')
    folder.className = 'gaming-pool-path'
    folder.textContent = pool.folder

    const remove = document.createElement('button')
    remove.type = 'button'
    remove.className = 'setting-button'
    remove.textContent = 'Remove'
    remove.title = `Stop reading ${pool.folder}`
    remove.addEventListener('click', () => changeGamingPath('remove-pool', pool.folder))

    row.append(folder, remove)
    gamingPools.append(row)
  }
  gamingPools.hidden = pools.length === 0

  gamingPathsNote.hidden = pools.length > 0
  gamingPathsNote.textContent =
    'No pools yet. A folder on another drive is read beside the games folder, as one library.'
}

async function refreshGamingPaths() {
  if (!api || typeof api.gamingPaths !== 'function') return
  try {
    renderGamingPaths(await api.gamingPaths())
  } catch {
    // the pane keeps what it was last shown
  }
}

// One folder is chosen or dropped, and the library is read again so the tab behind the sheet agrees
// with the pane the moment the sheet is closed.
async function changeGamingPath(action, folder) {
  if (!api) return
  try {
    let result = null
    if (action === 'remove-pool') result = await api.removeGamingPool(folder)
    else result = await api.chooseGamingPath(action)

    if (!result) return
    if (result.cancelled) {
      if (gamingPathsState) renderGamingPaths(gamingPathsState)
      return
    }
    if (!result.ok) {
      gamingPathsNote.hidden = false
      gamingPathsNote.textContent = result.error || 'That folder could not be used.'
      return
    }

    if (result.paths) renderGamingPaths(result.paths)
    gamingPathsNote.hidden = false
    gamingPathsNote.textContent = 'Saved. The game library is being read again.'
    await loadRoms()
    if (tab === 'gaming' && gameFilter === 'rom') applyFilter()
  } catch {
    gamingPathsNote.hidden = false
    gamingPathsNote.textContent = 'That folder could not be used.'
  }
}

// The programs rail hangs below the header, so the header measures itself and publishes its height
// the way the bar does. The search box grows with the UI scale, so a constant here would put the
// rail over the corner buttons again on any display where the header is taller than that constant.
let headerHeightObserver = null
function watchHeaderHeight() {
  if (headerHeightObserver) return
  const header = document.querySelector('.home-header')
  if (!header) return
  headerHeightObserver = new ResizeObserver(() => {
    const height = Math.ceil(header.getBoundingClientRect().height)
    document.documentElement.style.setProperty('--header-height', `${height}px`)
  })
  headerHeightObserver.observe(header)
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
    // The launcher covers the whole screen, so its content is held above the bar by this much.
    const barHeight = Math.max(0, Math.round(Number(info && info.barHeight) || 0))
    document.documentElement.style.setProperty('--bar-height', `${barHeight}px`)
    watchHeaderHeight()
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
      // The shell can be going away with the session: a refused action is not worth an unhandled
      // rejection in the page.
      if (api && typeof api.action === 'function') api.action(action.id).catch(() => {})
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
  appKinds.hidden = false
  appPanel.hidden = true
  programForm.hidden = true
  webappForm.hidden = true
  webappUrl.value = ''
  webappName.value = ''
  webappError.hidden = true
  editForm.hidden = true
  scrapePanel.hidden = true
  scrapeResults.textContent = ''
  scrapeNote.hidden = true
  gameWebUrl.value = ''
  gameWebName.value = ''
  editing = null
  siteError.hidden = true
  siteError.textContent = ''
  webappError.hidden = true
  webappError.textContent = ''
  editError.hidden = true
  editError.textContent = ''
}

function showAddError(message) {
  siteError.textContent = message
  siteError.hidden = !message
}

// A program add can fail after the picker closes (the same file is already here), so it needs its
// own line: the site form's error is hidden while the Apps form is on screen.
function showAppError(message) {
  appError.textContent = message
  appError.hidden = !message
}

function showWebAppError(message) {
  webappError.textContent = message
  webappError.hidden = !message
}

function clearAddErrors() {
  showAddError('')
  showAppError('')
  showWebAppError('')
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
  if (!api || (kind !== 'site' && kind !== 'app' && kind !== 'game')) return
  editing = { kind, id: item.id, item, icon: String(item.icon || ''), iconChanged: false }
  clearAddErrors()
  showEditError('')
  appForm.hidden = true
  webappForm.hidden = true
  siteForm.hidden = true
  gameForm.hidden = true
  scrapePanel.hidden = true
  scrapeResults.textContent = ''
  scrapeNote.hidden = true
  scrapeNote.textContent = ''
  editForm.hidden = false
  addMenu.hidden = false
  addMenu.classList.add('editing')

  const isWeb = kind === 'game' && item.kind === 'web'
  const isPc = kind === 'game' && item.kind === 'pc'
  const isRom = kind === 'game' && item.kind === 'rom'

  editTitle.textContent =
    kind === 'site'
      ? tab === 'apps'
        ? 'Edit web application'
        : 'Edit website'
      : kind === 'game'
        ? 'Edit game'
        : 'Edit program'
  editName.value = item.name
  editUrl.hidden = kind !== 'site' && !isWeb
  editUrl.value = kind === 'site' ? item.url : isWeb ? item.url : ''
  // A website is edited with the chip it belongs to; a web application has no chip of its own.
  editKindRow.hidden = kind !== 'site' || tab === 'apps'
  if (kind === 'site') editSiteKind.value = item.kind || 'video'
  if (kind === 'site') editSiteType.value = item.type || 'other'
  syncTypeSelects()
  editTargetRow.hidden = kind !== 'app' && !isPc
  editTarget.value = kind === 'app' ? item.target : isPc ? item.target : ''
  editPlatformRow.hidden = !isRom
  if (isRom) fillPlatformOptions(editPlatform, item.platform)
  artRow.hidden = kind !== 'game'
  // Retrying the automatic lookup is only offered where there is nothing to replace.
  editArtLookup.hidden = kind !== 'game' || Boolean(item.art)
  // A game's icon comes from its file or its site, so the icon buttons are for the other two kinds.
  editIconChoose.hidden = kind === 'game'
  editIconReset.hidden = kind === 'game'
  renderEditIcon()
  if (!editUrl.hidden) editUrl.focus()
  else editName.focus()
}

async function saveEditedEntry() {
  if (!api || !editing) return
  const current = editing
  const payload = { name: editName.value }
  if (current.kind === 'site') {
    payload.url = editUrl.value
    payload.kind = editSiteKind.value
    if (editSiteKind.value === 'xrated') payload.type = editSiteType.value || 'other'
  }
  else if (current.kind === 'game') {
    if (!editUrl.hidden) payload.url = editUrl.value
    if (!editTargetRow.hidden) payload.target = editTarget.value
    if (!editPlatformRow.hidden) payload.platform = editPlatform.value
  } else payload.target = editTarget.value
  if (current.iconChanged) payload.icon = current.icon
  try {
    const result =
      current.kind === 'site'
        ? await api.editSite(current.id, payload)
        : current.kind === 'game'
          ? await api.editGame(current.id, payload)
          : await api.editProgram(current.id, payload)
    if (!result || !result.ok) {
      showEditError((result && result.error) || 'That entry could not be saved.')
      return
    }
    if (current.kind === 'site') setSites(result)
    else if (current.kind === 'game') setMyGames(result)
    else setApps(result)
    closeAddMenu()
    input.focus()
  } catch {
    showEditError('That entry could not be saved.')
  }
}

// The Games + offers three kinds, one at a time: a PC game opens its picker straight away; an
// emulated game asks for the platform first (a .chd is eighteen platforms, a .zip every arcade
// board), a web game asks for its address.
// The Applications + picks a kind first, like the Games +: one small form at a time, with Back
// returning to the two choices.
function resetAppMenu() {
  appKinds.hidden = false
  appPanel.hidden = true
  programForm.hidden = true
  webappForm.hidden = true
  showAppError('')
  showWebAppError('')
}

function showAppPanel(kind) {
  appKinds.hidden = true
  appPanel.hidden = false
  programForm.hidden = kind !== 'program'
  webappForm.hidden = kind !== 'web'
  showAppError('')
  showWebAppError('')
  if (kind === 'program') appName.focus()
  else webappUrl.focus()
}

function resetGameMenu() {
  gameKinds.hidden = false
  gamePanel.hidden = true
  gameRomPanel.hidden = true
  gameWebForm.hidden = true
  gameError.hidden = true
}

function showGamePanel(kind) {
  gameKinds.hidden = true
  gamePanel.hidden = false
  gameRomPanel.hidden = kind !== 'rom'
  gameWebForm.hidden = kind !== 'web'
  gameError.hidden = true
  if (kind === 'rom') {
    fillPlatformOptions(addRomPlatform, addRomPlatform.value || preferredPlatformSlug())
    addRomGame.focus()
  } else {
    gameWebUrl.focus()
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
  clearAddErrors()
  editing = null
  editForm.hidden = true
  addMenu.classList.remove('editing')
  appForm.hidden = tab !== 'apps'
  gameForm.hidden = tab !== 'gaming'
  siteForm.hidden = tab !== 'web'
  gameError.hidden = true
  // The Games + adds what the chip in view adds, the way the Applications one does: a PC game opens
  // the program picker, an emulated game asks for its platform, a web game asks for its address.
  // Stores and Recomps are not an add target of their own, so they keep the three kinds.
  if (tab === 'gaming') {
    if (gameFilter === 'pc') {
      addMenu.hidden = true
      addPcGameNow(true)
      return
    }
    if (gameFilter === 'rom') showGamePanel('rom')
    else if (gameFilter === 'web') showGamePanel('web')
    else resetGameMenu()
  }
  if (tab === 'apps') {
    // The chip in view is the kind the + adds, so there is no kind to pick first.
    resetAppMenu()
    showAppPanel(appsFilter === 'web' ? 'web' : 'program')
  }
  addMenu.hidden = false
  if (tab === 'web') {
    // The chip in view is the section the new site belongs to.
    siteKind.value = webFilter
    siteUrl.focus()
  }
})

// The name is only a label; leaving it empty uses the file's own name.
programForm.addEventListener('submit', async (event) => {
  event.preventDefault()
  if (!api) return
  const result = await api.addProgram(appName.value)
  if (result && result.ok) {
    appName.value = ''
    closeAddMenu()
    setApps(result)
    input.focus()
  } else if (result && result.error) {
    showAppError(result.error)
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

// What the Games + adds, in the words of the chip pressed. Stores and Recomps are where games sit
// once added rather than where one is added, so their + offers all three kinds.
const GAME_ADD_LABELS = {
  store: 'Add a game',
  recomp: 'Add a game',
  xrated: 'Add an M+ game for PC',
  pc: 'Add a PC game',
  rom: 'Add an emulated game',
  web: 'Add a web game',
}

function gamesAddLabel() {
  return GAME_ADD_LABELS[gameFilter] || 'Add a game'
}

// What the + offers on what is in view. The X-Rated section is for M+ games on PC, so its button says
// that and its menu offers the one kind with a line saying what belongs there, rather than listing
// every way to add a game.
function syncAddLabel() {
  const xrated = tab === 'gaming' && gameFilter === 'xrated'
  const label =
    tab === 'apps'
      ? appsFilter === 'web'
        ? 'Add a web application'
        : 'Add a program'
      : tab === 'gaming'
        ? gamesAddLabel()
        : 'Add a website'
  addButton.title = label
  addButton.setAttribute('aria-label', label)
  addPcGame.textContent = xrated ? 'Add an M+ game for PC…' : 'Add a PC game…'
  addRomKind.hidden = xrated
  addWebKind.hidden = xrated
  gameKindNote.hidden = !xrated
  gameKindNote.textContent = xrated ? 'This section is for M+ games on PC.' : ''
}

function switchTab(next) {
  if (tab === next) return
  tab = next
  tabApps.setAttribute('aria-selected', String(tab === 'apps'))
  tabWeb.setAttribute('aria-selected', String(tab === 'web'))
  tabGaming.setAttribute('aria-selected', String(tab === 'gaming'))
  input.placeholder = tab === 'apps' ? 'Search applications' : tab === 'web' ? 'Search entertainment' : 'Search games'
  // Every tab adds something now: programs, websites, and games (PC, emulated or web).
  addWrap.hidden = false
  if (tab === 'gaming' && !romsLoaded) loadRoms()
  syncAddLabel()
  input.value = ''
  closeAddMenu()
  // The note belongs to the tab that raised it.
  showGamesNote('')
  applyFilter()
  input.focus()
}

settingsButton.addEventListener('click', () => openSettings())
settingsBack.addEventListener('click', () => leaveSettings())

apiForm.addEventListener('submit', async (event) => {
  event.preventDefault()
  if (!api || typeof api.setApiKeys !== 'function') return
  try {
    const result = await api.setApiKeys({
      igdb: { clientId: apiIgdbId.value, clientSecret: apiIgdbSecret.value },
      realdebrid: { token: apiRealDebridToken.value },
      retroachievements: { username: apiRetroUsername.value, key: apiRetroKey.value },
    })
    apiNote.textContent = result && result.ok ? 'Saved.' : (result && result.error) || 'Those keys could not be saved.'
  } catch {
    apiNote.textContent = 'Those keys could not be saved.'
  }
  apiNote.hidden = false
})

// Parental controls are read from the main process whenever the pane opens: it says whether the
// controls are on and whether a PIN is set, never what the PIN is. The switch always shows what is
// saved rather than what was clicked, so a wrong PIN leaves the controls where they were.
let parentalSaved = { pinSet: false, hidden: false }

async function refreshParental() {
  if (!api || typeof api.parental !== 'function') return
  try {
    const state = await api.parental()
    parentalSaved = { pinSet: Boolean(state && state.pinSet), hidden: Boolean(state && state.hidden) }
  } catch {
    parentalSaved = { pinSet: false, hidden: false }
  }
  renderParental()
}

// The Games tab's X-Rated chip follows the saved state, not the click: it is there only while a PIN is
// set and the switch off, and a chip that is gone cannot leave its tiles on screen.
async function refreshParentalGate() {
  if (!api || typeof api.parental !== 'function') return
  let state = null
  try {
    state = await api.parental()
  } catch {
    state = null
  }
  xratedVisible = Boolean(state && state.pinSet && !state.hidden)
  xratedChip.hidden = !xratedVisible
  if (!xratedVisible && gameFilter === 'xrated') {
    gameFilter = 'store'
    for (const chip of gameFilterButtons) chip.setAttribute('aria-pressed', String(chip.dataset.filter === gameFilter))
    syncAddLabel()
    if (tab === 'gaming') applyFilter()
  }
  // The Entertainment tab has the same X-rated chip, and the add form's section list follows it.
  webXratedChip.hidden = !xratedVisible
  siteXratedOption.hidden = !xratedVisible
  siteXratedOption.disabled = !xratedVisible
  editXratedOption.hidden = !xratedVisible
  editXratedOption.disabled = !xratedVisible
  if (!xratedVisible && webFilter === 'xrated') {
    webFilter = 'video'
    for (const chip of webKindButtons) chip.setAttribute('aria-pressed', String(chip.dataset.kind === webFilter))
    if (tab === 'web') applyFilter()
  }
}

function renderParental() {
  // The switch is the section being shown, not the controls being on: on puts it on the Games tab,
  // off keeps it away. Read the other way round it looked like the switch that enables the PIN, and
  // turning it on was what took the section off the tab.
  parentalEnabled.checked = !parentalSaved.hidden
  parentalPin.value = ''
  parentalNewPin.value = ''
  // A new PIN and a removal only mean something once a PIN is in use.
  parentalNewPin.hidden = !parentalSaved.pinSet
  parentalRemove.hidden = !parentalSaved.pinSet
  parentalPin.placeholder = parentalSaved.pinSet ? 'Current PIN' : '4 to 8 digits'
  parentalStatus.textContent = !parentalSaved.pinSet ? 'No PIN' : parentalSaved.hidden ? 'Hidden' : 'Shown'
  parentalStatus.classList.toggle('online', parentalSaved.pinSet && !parentalSaved.hidden)
  parentalNote.hidden = false
  parentalNote.textContent = !parentalSaved.pinSet
    ? 'Choose a PIN to bring the X-rated section to the Games tab. Without one it never appears.'
    : parentalSaved.hidden
      ? 'Enter the PIN to change any of this. The section stays off the Games tab while this switch is off.'
      : 'Enter the PIN to change any of this, or a new one below to change the PIN.'
  parentalSave.textContent = parentalSaved.pinSet ? 'Save' : 'Set PIN'
  parentalSave.disabled = false
  parentalRemove.disabled = false
}

// Saving the pane and removing the PIN are the same trip: the main process checks the PIN, and the
// pane shows what came back rather than what was clicked.
async function applyParental(input) {
  if (!api || typeof api.setParental !== 'function' || parentalSave.disabled) return
  parentalSave.disabled = true
  parentalRemove.disabled = true
  let result
  try {
    result = await api.setParental(input)
  } catch {
    result = { ok: false, error: 'That PIN could not be saved.' }
  }
  if (!result || result.ok === false) {
    // A wrong PIN changed nothing, so the switch goes back to the state that is actually saved.
    parentalEnabled.checked = !parentalSaved.hidden
    parentalSave.disabled = false
    parentalRemove.disabled = false
    parentalNote.textContent = (result && result.error) || 'That PIN could not be saved.'
    parentalPin.select()
    return
  }
  parentalSaved = { pinSet: false, hidden: false, ...(result.state || {}) }
  renderParental()
  parentalNote.textContent = !parentalSaved.pinSet
    ? 'Removed. The X-rated section is away from the Games tab.'
    : parentalSaved.hidden
      ? 'Saved. The X-rated section is off the Games tab while this switch is off.'
      : 'Saved. The X-rated section is on the Games tab.'
  // The stores and the X-rated sites are filtered where those lists are built, so both are read
  // again, and the chips follow the saved state as it is now.
  loadGames()
  loadSites()
  refreshParentalGate()
}

parentalSave.addEventListener('click', () =>
  applyParental({
    hidden: !parentalEnabled.checked,
    pin: parentalPin.value.trim(),
    newPin: parentalNewPin.value.trim(),
  }),
)

parentalRemove.addEventListener('click', () =>
  applyParental({ remove: true, pin: parentalPin.value.trim() }),
)

for (const tab of settingsTabs) tab.addEventListener('click', () => showSection(tab.dataset.section))

gamingRomsChange.addEventListener('click', () => changeGamingPath('roms'))
gamingEmulatorsChange.addEventListener('click', () => changeGamingPath('emulators'))
gamingPoolAdd.addEventListener('click', () => changeGamingPath('pool'))
backdropDim.addEventListener('input', () => savePrefsSoon({ dim: Number(backdropDim.value) / 100 }))
backdropBlur.addEventListener('input', () => savePrefsSoon({ backdropBlur: Number(backdropBlur.value) }))
ringSpeed.addEventListener('input', () => savePrefsSoon({ ringSpeed: Number(ringSpeed.value) }))

backdropImageBrowse.addEventListener('click', async () => {
  if (!api || typeof api.pickBackdrop !== 'function') return
  const result = await api.pickBackdrop()
  if (result && result.ok) {
    await savePrefs({ backdropImage: result.dataUrl, backdropImageName: result.name || '' })
  } else if (result && result.error) {
    backdropImageName.textContent = result.error
  }
})

backdropImageClear.addEventListener('click', () => {
  savePrefs({ backdropImage: '', backdropImageName: '' })
})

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

// Only the X-rated kind is split further, so its type select is only on screen for that kind — in the
// add form when X-rated is picked, and in the edit form when the site being edited is already one.
function syncTypeSelects() {
  siteType.hidden = siteKind.value !== 'xrated'
  editSiteType.hidden = editKindRow.hidden || editSiteKind.value !== 'xrated'
}

siteKind.addEventListener('change', syncTypeSelects)
editSiteKind.addEventListener('change', syncTypeSelects)

siteForm.addEventListener('submit', async (event) => {
  event.preventDefault()
  if (!api) return
  // A website is added to the section its form shows; a web game has no section of its own.
  const input =
    tab === 'gaming'
      ? { url: siteUrl.value, name: siteName.value }
      : {
          url: siteUrl.value,
          name: siteName.value,
          kind: siteKind.value,
          type: siteKind.value === 'xrated' ? siteType.value || 'other' : '',
        }
  const result = tab === 'gaming' ? await api.addWebGame(input) : await api.addSite(input)
  if (result && result.ok) {
    siteUrl.value = ''
    siteName.value = ''
    closeAddMenu()
    if (tab === 'gaming') setMyGames(result)
    else {
      // Land on the tab the new site belongs to, so a site added to X-rated is in front of the person
      // who added it instead of behind another tab.
      if (siteKind.value === 'xrated' && webFilter === 'xrated') xratedType = siteType.value || 'other'
      setSites(result)
    }
    input.focus()
  } else if (result && result.error) {
    showAddError(result.error)
  }
})

appBack.addEventListener('click', resetAppMenu)
addProgramKind.addEventListener('click', () => showAppPanel('program'))
addWebappKind.addEventListener('click', () => showAppPanel('web'))

// A web application is a site from the Applications tab: same store, its own section.
webappForm.addEventListener('submit', async (event) => {
  event.preventDefault()
  if (!api) return
  const result = await api.addSite({ url: webappUrl.value, name: webappName.value, section: 'apps' })
  if (result && result.ok) {
    webappUrl.value = ''
    webappName.value = ''
    closeAddMenu()
    setSites(result)
    input.focus()
  } else if (result && result.error) {
    showWebAppError(result.error)
  }
})

// The two pickers behind the Games tab's +. A cancelled dialog comes back as null, which is not an
// error: the menu simply stays where it was.
// A PC game is chosen with the program dialog, so there is no small form for it: the kind button and
// the Games + under the PC chip both come straight here.
async function addPcGameNow(fromChip) {
  if (!api) return
  gameError.hidden = true
  const result = await api.addPcGame('')
  if (!result) return
  if (!result.ok) {
    const message = result.error || 'That game could not be added.'
    // From the chip there is no form open to put the message in, so the grid's own note carries it.
    if (fromChip) {
      closeAddMenu()
      showGamesNote(message)
      return
    }
    gameError.textContent = message
    gameError.hidden = false
    addMenu.hidden = false
    return
  }
  setMyGames(result)
  closeAddMenu()
  input.focus()
}

addPcGame.addEventListener('click', addPcGameNow)

addRomGame.addEventListener('click', async () => {
  if (!api) return
  gameError.hidden = true
  const result = await api.addRomGame(addRomPlatform.value)
  if (!result) return
  if (!result.ok) {
    gameError.textContent = result.error || 'That game could not be added.'
    gameError.hidden = false
    return
  }
  setMyGames(result)
  closeAddMenu()
  input.focus()
})

addRomKind.addEventListener('click', () => showGamePanel('rom'))
addWebKind.addEventListener('click', () => showGamePanel('web'))
gameBack.addEventListener('click', resetGameMenu)

gameWebForm.addEventListener('submit', async (event) => {
  event.preventDefault()
  if (!api) return
  gameError.hidden = true
  const result = await api.addWebGame({ url: gameWebUrl.value, name: gameWebName.value })
  if (!result) return
  if (!result.ok) {
    gameError.textContent = result.error || 'That web game could not be added.'
    gameError.hidden = false
    return
  }
  setMyGames(result)
  closeAddMenu()
  input.focus()
})

// The manual scrape works the way GridShell's cover window does: a title, a list of candidates with
// their thumbs, and one pick that is kept for this game alone.
function renderScrapeCandidates(candidates) {
  scrapeResults.textContent = ''
  for (const candidate of candidates) {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'scrape-candidate'
    button.title = candidate.title

    const thumb = document.createElement('span')
    thumb.className = 'scrape-thumb'
    if (candidate.image) {
      const image = document.createElement('img')
      image.src = candidate.image
      image.alt = ''
      image.loading = 'lazy'
      thumb.append(image)
    }
    const label = document.createElement('span')
    label.className = 'scrape-label'
    label.textContent = candidate.year ? `${candidate.title} (${candidate.year})` : candidate.title

    button.append(thumb, label)
    button.addEventListener('click', () => applyScrapedArt(candidate))
    scrapeResults.append(button)
  }
  if (candidates.length === 0) {
    scrapeNote.textContent = 'No covers found. Try another title.'
    scrapeNote.hidden = false
  }
}

async function runScrape() {
  if (!api || !editing || editing.kind !== 'game') return
  scrapeResults.textContent = ''
  scrapeNote.textContent = 'Searching…'
  scrapeNote.hidden = false
  try {
    const result = await api.scrapeGame(editing.id, scrapeQuery.value)
    if (!result || !result.ok) {
      scrapeNote.textContent = (result && result.error) || 'That search failed.'
      return
    }
    scrapeNote.hidden = true
    renderScrapeCandidates(Array.isArray(result.candidates) ? result.candidates : [])
  } catch {
    scrapeNote.textContent = 'That search failed.'
  }
}

async function applyScrapedArt(candidate) {
  if (!api || !editing || editing.kind !== 'game') return
  scrapeNote.textContent = 'Saving…'
  scrapeNote.hidden = false
  try {
    const result = await api.applyGameArt(editing.id, candidate)
    if (!result || !result.ok) {
      scrapeNote.textContent = (result && result.error) || 'That cover could not be saved.'
      return
    }
    // The pick is the end of it, the way the cover window closes on a choice.
    setMyGames(result)
    scrapeNote.hidden = true
    closeAddMenu()
    input.focus()
  } catch {
    scrapeNote.textContent = 'That cover could not be saved.'
  }
}

artNoteButton.addEventListener('click', async () => {
  if (!api || artLookupRunning) return
  artLookupRunning = true
  renderArtNote()
  try {
    const result = await api.refreshMissingGameArt()
    if (result && result.entries) setMyGames(result)
    if (result && result.found === 0) showGamesNote('No box art found for the games still missing it.')
  } catch {
    showGamesNote('That lookup failed.')
  } finally {
    artLookupRunning = false
    renderArtNote()
  }
})

editArtLookup.addEventListener('click', async () => {
  if (!api || !editing || editing.kind !== 'game') return
  const label = editArtLookup.textContent
  editArtLookup.disabled = true
  editArtLookup.textContent = 'Looking…'
  try {
    const result = await api.refreshGameArt(editing.id)
    if (!result || !result.ok) {
      showEditError((result && result.error) || 'That lookup failed.')
      return
    }
    setMyGames(result)
    closeAddMenu()
    input.focus()
  } catch {
    showEditError('That lookup failed.')
  } finally {
    editArtLookup.disabled = false
    editArtLookup.textContent = label
  }
})

editScrape.addEventListener('click', () => {
  if (!editing || editing.kind !== 'game') return
  scrapePanel.hidden = false
  scrapeQuery.value = editName.value.trim() || editing.item.name
  runScrape()
})

scrapeSearch.addEventListener('click', runScrape)

scrapeQuery.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter') return
  event.preventDefault()
  runScrape()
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

for (const button of gameFilterButtons) {
  button.addEventListener('click', () => {
    gameFilter = button.dataset.filter || 'store'
    for (const chip of gameFilterButtons) chip.setAttribute('aria-pressed', String(chip === button))
    // A note outlives its chip otherwise: the + on the new chip reports in the same place.
    showGamesNote('')
    if (gameFilter === 'recomp' && !recompsLoaded) loadRecomps()
    syncAddLabel()
    applyFilter()
  })
}

// The Applications chips, the same way: Native is the programs and Web is the web applications.
for (const button of appsKindButtons) {
  button.addEventListener('click', () => {
    appsFilter = button.dataset.apps || 'native'
    for (const chip of appsKindButtons) chip.setAttribute('aria-pressed', String(chip === button))
    // A form opened for one kind does not stay open for the other.
    closeAddMenu()
    syncAddLabel()
    applyFilter()
  })
}

// The Entertainment chips work the same way: one is always pressed, and it is what the grid holds.
for (const button of webKindButtons) {
  button.addEventListener('click', () => {
    webFilter = button.dataset.kind || 'video'
    // Pressing X-Rated starts at the first sort rather than remembering the last one: a filter nobody
    // can see themselves setting is a filter that hides tiles for no visible reason.
    if (webFilter === 'xrated') xratedType = firstXratedType()
    for (const chip of webKindButtons) chip.setAttribute('aria-pressed', String(chip === button))
    applyFilter()
  })
}

tabApps.addEventListener('click', () => switchTab('apps'))
tabWeb.addEventListener('click', () => switchTab('web'))
tabGaming.addEventListener('click', () => switchTab('gaming'))

// A controller's shoulders step along the same strip, left to right as the tabs are drawn:
// Applications, Games, Entertainment, wrapping at either end. L1 arrives as 'left', R1 as 'right'.
const TAB_ORDER = ['apps', 'gaming', 'web']
function stepTab(step) {
  // The settings sheet covers the tabs, so a shoulder press there belongs to whatever it has open.
  if (settingsVisible) return
  const index = TAB_ORDER.indexOf(tab)
  switchTab(TAB_ORDER[(index + step + TAB_ORDER.length) % TAB_ORDER.length])
}
if (api && typeof api.onTabStep === 'function') {
  api.onTabStep((direction) => stepTab(direction === 'left' ? -1 : 1))
}

// A controller's triggers step along the kind chips under the tabs: Stores, PC, Emulated, Recomps,
// X-Rated and Web in Games, and the row the current tab shows. The chip is clicked rather than set
// here, so the filter, its note and the + label all go through the one path a click takes. L2 arrives
// as 'left', R2 as 'right', and a hidden chip is stepped over rather than selected.
const KIND_ROWS = { apps: appsKindButtons, gaming: gameFilterButtons, web: webKindButtons }
function stepKind(step) {
  if (settingsVisible) return
  const chips = (KIND_ROWS[tab] || []).filter((chip) => !chip.hidden)
  if (!chips.length) return
  const pressed = chips.findIndex((chip) => chip.getAttribute('aria-pressed') === 'true')
  const index = pressed < 0 ? 0 : (pressed + step + chips.length) % chips.length
  chips[index].click()
}
if (api && typeof api.onKindStep === 'function') {
  api.onKindStep((direction) => stepKind(direction === 'left' ? -1 : 1))
}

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
loadRoms()
loadRecomps()
syncAddLabel()
refreshParentalGate()
if (api && typeof api.onSites === 'function') api.onSites((payload) => mergeIcons(payload))
// A cover looked up in the background after a game was added.
if (api && typeof api.onGames === 'function') api.onGames((payload) => setMyGames(payload))
let motionFrame = 0
if (api && typeof api.onShown === 'function') {
  api.onShown(() => {
    // Wait for the shown window's first frame, so the parked state is what the transition starts
    // from; then removing it plays NetShell's 320ms slide back in.
    cancelAnimationFrame(motionFrame)
    motionFrame = requestAnimationFrame(() => {
      document.body.classList.remove('booting', 'closing')
      // Every open starts on Games, wherever the launcher was left.
      switchTab('gaming')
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

// --- Devices: NetConnect, the phone app this computer serves on the network --------------------

let linkList = []
let linkInfo = { address: '', port: 0, code: '' }

function showQr(image, source) {
  if (!image) return
  image.hidden = !source
  if (source && image.src !== source) image.src = source
}

function renderLinkInfo() {
  if (netAddress) netAddress.value = linkInfo.address ? `http://${linkInfo.address}:${linkInfo.port}/` : ''
  // The download address is typed or pasted when the phone's camera cannot scan the code. It points
  // at this computer rather than GitHub, so the phone only needs the network it is already on.
  if (netAppUrl) netAppUrl.value = linkInfo.download || ''
  // The build being handed out, and how fresh the look for a newer one is.
  if (netAppBuild) netAppBuild.textContent = describeAppBuild(linkInfo)
  if (netCode) netCode.textContent = linkInfo.code || '------'
  // One QR downloads the app, the other opens it with the address and the current code, so both are
  // redrawn whenever the address or the code changes.
  showQr(netQr, linkInfo.qr)
  showQr(netAppQr, linkInfo.appQr)
}

// A time in words, near enough: the pane only has to answer "when was it last here".
function linkAgo(iso) {
  const at = Date.parse(String(iso || ''))
  if (!Number.isFinite(at)) return 'just now'
  const seconds = Math.max(0, Math.round((Date.now() - at) / 1000))
  if (seconds < 60) return 'just now'
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`
  const days = Math.round(hours / 24)
  return `${days} day${days === 1 ? '' : 's'} ago`
}

// Which build this computer would hand a phone, when it last looked for a newer one, and whether the
// look after that failed — an old check and a failed one are different things to see.
function describeAppBuild(info) {
  const build = info.appBuild ? `Serving NetConnect ${info.appBuild}` : 'No build of NetConnect downloaded yet'
  // A successful check rewrites the note without the failure, so anything left here is the last word.
  const parts = []
  if (info.appCheckedAt) parts.push(`last checked for a newer one ${linkAgo(new Date(info.appCheckedAt).toISOString())}`)
  if (info.appCheckFailedAt) {
    parts.push(`the check ${linkAgo(new Date(info.appCheckFailedAt).toISOString())} failed: ${info.appCheckWhy || 'no reason given'}`)
  }
  return `${build} · ${parts.length ? parts.join(', and ') : 'not checked for a newer one yet'}.`
}

/**
 * One line that separates "the phone is not here" from "the phone is here but nothing arrives":
 * when it was last connected, when it last forwarded a notification, and the reason the phone itself
 * gave for not forwarding — a browser page, or notification access it has not been granted.
 */
function describeLinkDevice(device) {
  const presence = device.reachable
    ? 'connected now'
    : device.lastSeen
      ? `last connected ${linkAgo(device.lastSeen)}`
      : 'not connected since it was paired'
  const history = device.lastNotify
    ? `last notification ${linkAgo(device.lastNotify)}`
    : 'no notifications received yet'

  let reason = ''
  if (device.reachable && device.native === false) {
    reason = 'It is the page in a browser, which cannot read notifications — install and open the NetConnect app once so it can relay them.'
  } else if (device.reachable && device.notifications === false) {
    reason = 'The phone has not allowed notification access, so nothing is being forwarded.'
  } else if (device.reachable && device.native === null) {
    reason = 'It connected without saying whether it is the app or a browser — reopen NetConnect on the phone so it reports itself.'
  } else if (device.reachable && device.native === true && device.notifications !== true) {
    reason = 'The app is here but did not say whether it may read notifications; open its Phone notifications card on the phone.'
  } else if (!device.reachable) {
    // The socket is the page's, so only the pad and clipboard need it; the app relays notifications on
    // its own and keeps doing so while it is closed.
    reason = 'The page is not connected, so the trackpad, keyboard and clipboard are unavailable; phone notifications still arrive with the app closed.'
  }

  const sentence = `${presence.charAt(0).toUpperCase()}${presence.slice(1)} · ${history}.`
  return reason ? `${sentence} ${reason}` : sentence
}

function renderLinkDevices() {
  if (!linkDevices) return
  linkDevices.textContent = ''
  linkNote.textContent = linkList.length
    ? ''
    : 'No phones paired yet. Open the address above on a phone and type the code.'
  for (const device of linkList) {
    const row = document.createElement('div')
    row.className = 'link-device'
    const name = document.createElement('span')
    name.className = 'link-device-name'
    name.textContent = device.name
    const state = document.createElement('span')
    state.className = 'link-device-state'
    state.textContent = device.reachable ? 'Connected' : 'Paired, away'
    row.append(name, state)
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'site-secondary'
    button.textContent = 'Forget'
    button.addEventListener('click', async () => {
      linkInfo = (await api.linkRemove(device.id)) || linkInfo
      linkList = linkInfo.devices || []
      renderLinkInfo()
      renderLinkDevices()
    })
    row.append(button)
    const detail = document.createElement('span')
    detail.className = 'link-device-detail'
    detail.textContent = describeLinkDevice(device)
    row.append(detail)
    linkDevices.append(row)
  }
}

async function refreshLinkDevices() {
  if (!api || typeof api.linkDevices !== 'function') return
  try {
    linkInfo = (await api.linkState()) || linkInfo
    linkList = linkInfo.devices || []
  } catch {
    linkList = []
  }
  renderLinkInfo()
  renderLinkDevices()
}

if (api && typeof api.linkDevices === 'function') {
  // The list carries the phones, and each change can also rotate the pairing code, so the whole
  // state is read again rather than the list alone.
  api.onLinkDevices(() => refreshLinkDevices())
  // The times above are relative, so the list is redrawn while the pane is open even when the phone
  // has not changed anything.
  window.setInterval(() => {
    const pane = document.querySelector('[data-pane="devices"]')
    if (!pane || pane.hidden || document.hidden) return
    refreshLinkDevices()
  }, 30000)
  api.onLinkClipboard((clip) => {
    if (linkClipNote) linkClipNote.textContent = `Clipboard from ${clip.device.name}: ${String(clip.text).slice(0, 80)}`
  })
  if (netCopy) {
    netCopy.addEventListener('click', () => {
      netAddress.select()
      // A selection copy needs no clipboard permission in the launcher window.
      if (document.execCommand('copy')) {
        netCopy.textContent = 'Copied'
        window.setTimeout(() => {
          netCopy.textContent = 'Copy'
        }, 1400)
      }
    })
  }
  if (netAppCopy) {
    netAppCopy.addEventListener('click', () => {
      netAppUrl.select()
      // A selection copy needs no clipboard permission in the launcher window.
      if (document.execCommand('copy')) {
        netAppCopy.textContent = 'Copied'
        window.setTimeout(() => {
          netAppCopy.textContent = 'Copy'
        }, 1400)
      }
    })
  }
  if (netNewCode) {
    netNewCode.addEventListener('click', async () => {
      linkInfo = (await api.linkNewCode()) || linkInfo
      linkList = linkInfo.devices || []
      renderLinkInfo()
      renderLinkDevices()
    })
  }
  if (netAppCheck) {
    // Asks for the check the pane normally waits ten minutes for, and says so while it runs.
    netAppCheck.addEventListener('click', async () => {
      if (netAppCheck.disabled) return
      netAppCheck.disabled = true
      netAppCheck.textContent = 'Checking…'
      try {
        await api.linkCheckApp()
      } finally {
        netAppCheck.disabled = false
        netAppCheck.textContent = 'Check now'
        refreshLinkDevices()
      }
    })
  }
  if (linkCopy) {
    linkCopy.addEventListener('click', async () => {
      const sent = await api.linkClipboard()
      linkClipNote.textContent = sent ? `Sent to ${sent} phone${sent === 1 ? '' : 's'}.` : 'No phone is connected.'
    })
  }
  if (linkPing) {
    linkPing.addEventListener('click', async () => {
      const sent = await api.linkPing()
      linkClipNote.textContent = sent ? `Pinged ${sent} phone${sent === 1 ? '' : 's'}.` : 'No phone is connected.'
    })
  }
  api.onOpenSettings(() => refreshLinkDevices())
  refreshLinkDevices()
}

input.focus()
