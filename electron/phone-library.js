'use strict'

// The launcher's own shelves, for a phone.
//
// NetShell Connect shows the same things the launcher draws — Applications, Games, Hubs, Media and
// Shopping — with the same sub-menus under them, and starts one on the computer when a tile is tapped.
// Nothing here keeps a list of its own: every shelf is built from the module the launcher itself
// reads, so a program added on the computer turns up on the phone without a second copy of the data,
// and a launch goes through the same function the launcher calls.
//
// The console view is the launcher's controller layout, and it turns two shelves off: Applications and
// Shopping belong to the desktop view only. The phone follows that: the shelves say they are off, and
// a tap on one of their tiles is refused with a sentence instead of starting something the computer
// itself would not show.

const appList = require('./apps')
const programs = require('./programs')
const gaming = require('./gaming')
const games = require('./games')
const media = require('./media')
const emulation = require('./emulation')
const player = require('./player')
const shops = require('./shopping-sites')
const preferences = require('./settings')

// The sub-menus under each shelf, as the launcher's own chips read. Hubs keeps the launcher's five
// kinds in its order; Shopping is built from the kinds of shop that ship with it.
const HUB_CHIPS = [
  { id: 'video', label: 'Video' },
  { id: 'music', label: 'Music' },
  { id: 'social', label: 'Social' },
  { id: 'cloud', label: 'Cloud' },
  { id: 'books', label: 'Books' },
]

function shopChips() {
  const seen = new Map()
  for (const shop of Array.isArray(shops) ? shops : []) {
    const type = String(shop.type || 'other')
    if (!seen.has(type)) seen.set(type, { id: type, label: type.charAt(0).toUpperCase() + type.slice(1) })
  }
  return [...seen.values()]
}

const SHELVES = [
  {
    id: 'apps',
    label: 'Applications',
    // The console view keeps its own two tabs; these two belong to the desktop view.
    desktopOnly: true,
    chips: [
      { id: 'native', label: 'Native' },
      { id: 'web', label: 'Web' },
    ],
  },
  {
    id: 'games',
    label: 'Games',
    chips: [
      { id: 'stores', label: 'Stores' },
      { id: 'titles', label: 'Titles' },
    ],
  },
  { id: 'hubs', label: 'Hubs', chips: HUB_CHIPS },
  { id: 'media', label: 'Media', chips: [{ id: 'films', label: 'Films' }] },
  { id: 'shopping', label: 'Shopping', desktopOnly: true, chips: shopChips() },
]

// A shelf is only read when it is asked for, and the answer is kept for a few seconds: a phone that
// changes chips quickly must not rescan folders for each tap.
const CACHE_MS = 15000
const cache = new Map()

function cached(key, read) {
  const now = Date.now()
  const kept = cache.get(key)
  if (kept && now - kept.at < CACHE_MS) return kept.value
  const value = read()
  cache.set(key, { at: now, value })
  return value
}

// A tile needs a name and a short second line. Modules name their rows slightly differently, so the
// first field that holds something wins rather than a shape being assumed.
function text(row, fields, fallback) {
  for (const field of fields) {
    const value = row && row[field]
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return fallback
}

function siteHost(url) {
  try {
    return new URL(String(url)).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

function siteTile(site, kind) {
  return {
    id: String(site.id ?? site.key ?? ''),
    name: text(site, ['name', 'title', 'label'], 'Untitled'),
    detail: siteHost(site.url) || text(site, ['section', 'category'], ''),
    kind,
  }
}

// The sites the launcher holds, split the way its shelves split them: the web applications belong to
// Applications, the shops to Shopping, and everything else to Hubs.
async function siteGroups() {
  const result = (await appList.getSites()) || {}
  const all = Array.isArray(result.sites) ? result.sites : []
  const webApps = Array.isArray(result.webApps) ? result.webApps : all.filter((site) => site.section === 'apps')
  // The shops are built-ins that ship with the launcher, so they are read from their own file: no
  // site the user added can turn into one, and none of them can be edited away.
  const shopIds = new Set(shops.map((shop) => String(shop.id)))
  const hubs = all.filter((site) => !webApps.includes(site) && !shopIds.has(String(site.id)))
  return { webApps, hubs }
}

async function programTiles() {
  const list = await programs.list()
  const rows = Array.isArray(list) ? list : Array.isArray(list && list.programs) ? list.programs : []
  return rows
    .filter((row) => row && (row.id !== undefined || row.path))
    .map((row) => ({
      id: String(row.id ?? row.path ?? ''),
      name: text(row, ['name', 'title', 'label'], 'Untitled'),
      detail: text(row, ['category', 'path'], 'Program'),
      kind: 'program',
    }))
}

// The Games tab's Stores chip: the shops it lists, its web games, and the games added on this
// computer. Titles is the emulated library, which the launcher opens from the same row of chips.
async function storeTiles() {
  const tiles = []
  try {
    const snapshot = (await gaming.list()) || {}
    for (const row of [...(snapshot.games || []), ...(snapshot.webGames || [])]) {
      if (!row) continue
      tiles.push({
        id: String(row.id ?? ''),
        name: text(row, ['name', 'title', 'label'], 'Untitled'),
        detail: text(row, ['category', 'kind'], 'Game'),
        kind: 'game',
      })
    }
  } catch {}
  try {
    const store = (await games.list()) || {}
    for (const row of store.entries || []) {
      if (!row) continue
      tiles.push({
        id: String(row.id ?? ''),
        name: text(row, ['name', 'title', 'label'], 'Untitled'),
        detail: text(row, ['platform', 'category'], 'Game'),
        kind: 'added-game',
      })
    }
  } catch {}
  return tiles
}

function shopTiles(chip) {
  const wanted = String(chip || '')
  return (Array.isArray(shops) ? shops : [])
    .filter((shop) => String(shop.type || 'other') === wanted)
    .map((shop) => ({
      id: String(shop.id ?? ''),
      name: text(shop, ['name', 'title', 'label'], 'Untitled'),
      detail: text(shop, ['type', 'kind'], 'Shop'),
      kind: 'shop',
    }))
}

async function mediaTiles() {
  const result = (await media.read()) || {}
  const rows = Array.isArray(result.items) ? result.items : []
  return rows.map((row) => ({
    id: String(row.file ?? row.path ?? row.id ?? ''),
    name: text(row, ['title', 'name'], media.titleOf(row) || 'Untitled'),
    detail: text(row, ['folder'], 'Film'),
    kind: 'film',
  }))
}

// The library is the one shelf the launcher reads on demand, so its scan is the most expensive thing
// here. A failure to scan is an empty shelf, never an error the phone has to read.
async function titleTiles() {
  try {
    const result = (await emulation.scan()) || {}
    // The library is the platforms the scan found, each with its games: a tile carries both, because
    // a platform slug alone does not name the game and a file alone does not say how to start it.
    const tiles = []
    for (const platform of result.platforms || []) {
      for (const game of platform.games || []) {
        const file = String(game.path ?? game.file ?? game.rom ?? '')
        tiles.push({
          id: `${platform.slug}:${file || game.name}`,
          name: text(game, ['name', 'title', 'label'], 'Untitled'),
          detail: text(platform, ['name', 'title'], 'Game'),
          kind: 'emulation',
        })
      }
    }
    return tiles
  } catch {
    return []
  }
}

async function hubTiles(chip) {
  const { hubs } = await siteGroups()
  const wanted = String(chip || '')
  return hubs.filter((site) => String(site.kind || '') === wanted).map((site) => siteTile(site, 'site'))
}

// One shelf, one chip. An empty or unknown chip reads the shelf's first one, so a phone that has not
// caught up still gets tiles rather than an empty page.
async function shelfTiles(shelf, chip) {
  const entry = SHELVES.find((row) => row.id === shelf)
  if (!entry) return []
  const wanted = entry.chips.some((row) => row.id === chip) ? chip : entry.chips[0].id
  if (entry.id === 'apps') {
    if (wanted === 'web') {
      const { webApps } = await siteGroups()
      return webApps.map((site) => siteTile(site, 'site'))
    }
    return programTiles()
  }
  if (entry.id === 'games') return wanted === 'titles' ? titleTiles() : storeTiles()
  if (entry.id === 'hubs') return hubTiles(wanted)
  if (entry.id === 'media') return mediaTiles()
  if (entry.id === 'shopping') return shopTiles(wanted)
  return []
}

// The launcher's view: the console view is the controller layout, and its two hidden shelves are the
// desktop view's own.
async function consoleView() {
  try {
    const prefs = await preferences.get()
    return Boolean(prefs && prefs.menuStyle === 'consoleui')
  } catch {
    return false
  }
}

async function shelves() {
  const console_ = await consoleView()
  const counts = []
  for (const shelf of SHELVES) {
    let count = 0
    try {
      count = (await shelfTiles(shelf.id, shelf.chips[0].id)).length
    } catch {
      count = 0
    }
    counts.push({
      id: shelf.id,
      label: shelf.label,
      count,
      chips: shelf.chips,
      // True while the computer is in the console view and this shelf is one it does not draw.
      desktopOnly: Boolean(shelf.desktopOnly && console_),
    })
  }
  return counts
}

async function tiles(shelf, chip) {
  const wanted = String(shelf || '')
  const entry = SHELVES.find((row) => row.id === wanted)
  if (!entry) return []
  const chosen = entry.chips.some((row) => row.id === chip) ? String(chip) : entry.chips[0].id
  return cached(`${wanted}:${chosen}`, () => shelfTiles(wanted, chosen))
}

// A tap on a tile starts the same thing the launcher starts. The kind says which module owns it,
// because an id is only unique inside its own shelf.
async function launch(shelf, id) {
  const entry = SHELVES.find((row) => row.id === String(shelf || ''))
  if (!entry) return { ok: false, error: 'That shelf is not offered.' }
  if (entry.desktopOnly && (await consoleView())) {
    return {
      ok: false,
      error: `The computer is in the console view, which leaves ${entry.label} to the desktop view. Open the desktop view on the computer first.`,
    }
  }
  const all = await tiles(shelf)
  let tile = all.find((row) => row.id === String(id ?? ''))
  // A tile from another chip of the same shelf is still that shelf's tile.
  if (!tile && entry.id === 'apps') {
    const { webApps } = await siteGroups()
    const site = webApps.find((row) => String(row.id) === String(id))
    if (site) tile = siteTile(site, 'site')
  }
  if (!tile) return { ok: false, error: 'That tile is no longer on the computer.' }
  try {
    if (tile.kind === 'program') return (await programs.launch(tile.id)) || { ok: true }
    if (tile.kind === 'game') return (await gaming.launch(tile.id)) || { ok: true }
    if (tile.kind === 'added-game') return (await games.launch(tile.id)) || { ok: true }
    if (tile.kind === 'film') {
      const file = media.filePath(tile.id) || tile.id
      return (await player.open(file)) || { ok: true }
    }
    if (tile.kind === 'emulation') {
      // The id is "<platform>:<file>", which is what the library needs to start the right emulator
      // with the right game.
      const split = tile.id.indexOf(':')
      const slug = split > 0 ? tile.id.slice(0, split) : ''
      const romPath = split > 0 ? tile.id.slice(split + 1) : ''
      return (await emulation.launch(slug, romPath)) || { ok: true }
    }
    // A site, a web application or a shop: the launcher opens it in the site window.
    return (await appList.launch(tile.id)) || { ok: true }
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || 'It could not start.') }
  }
}

module.exports = { shelves, tiles, launch, SHELVES }
