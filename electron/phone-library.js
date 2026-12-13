'use strict'

// The launcher's own shelves, for a phone.
//
// NetShell Connect shows the same things the launcher draws — Applications, Extensions, Games, Hubs,
// Media and Shopping, in the order its tab row draws them — with the same sub-menus under them, and
// starts one on the computer when a tile is tapped.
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
const extensions = require('./extensions')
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

// The top levels, in the order the launcher's tab row draws them. A level with no sub-menu of its own
// carries no chips: the phone opens its tiles straight away, the way its tab opens one list.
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
  { id: 'extensions', label: 'Extensions', chips: [] },
  {
    id: 'games',
    label: 'Games',
    chips: [
      { id: 'stores', label: 'Stores' },
      { id: 'titles', label: 'Titles' },
    ],
  },
  { id: 'hubs', label: 'Hubs', chips: HUB_CHIPS },
  { id: 'media', label: 'Media', chips: [] },
  { id: 'shopping', label: 'Shopping', desktopOnly: true, chips: shopChips() },
]

// The sub-menu a shelf opens on. A shelf with none has no sub-menu to name, so the answer is empty.
function firstChip(entry) {
  return entry && entry.chips.length ? entry.chips[0].id : ''
}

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

// Extensions are the user's own programs in their own folder, so one list holds them all: the
// launcher's Extensions tab has no chips either.
async function extensionTiles() {
  try {
    const rows = extensions.list()
    return (Array.isArray(rows) ? rows : []).map((row) => ({
      id: String(row.id ?? ''),
      name: text(row, ['name', 'title'], 'Untitled'),
      detail: row.kind === 'app' ? 'App' : 'Tool',
      kind: 'extension',
    }))
  } catch {
    return []
  }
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

// Titles is the library, and the library is platforms: this PC's own games, the web games, then the
// emulated platforms A to Z, the way the launcher's Titles shelf draws them. A tile carries its
// platform in `group` and its platform's name in `groupLabel`, so the phone can draw the platform row
// without a second list of its own. The scan is the most expensive read here: a failure is an empty
// shelf, never an error the phone has to read.
async function titleTiles() {
  const groups = []
  const groupOf = (id, label) => {
    const known = groups.find((row) => row.id === id)
    if (known) return known
    const fresh = { id, label, tiles: [] }
    groups.push(fresh)
    return fresh
  }
  try {
    const store = (await games.list()) || {}
    for (const row of store.entries || []) {
      if (!row || row.kind === 'web') continue
      groupOf('pc', 'This PC').tiles.push({
        id: String(row.id ?? ''),
        name: text(row, ['name', 'title', 'label'], 'Untitled'),
        detail: text(row, ['platform'], ''),
        kind: 'added-game',
      })
    }
  } catch {}
  try {
    const snapshot = (await gaming.list()) || {}
    for (const row of snapshot.webGames || []) {
      if (!row || row.adult) continue
      groupOf('web', 'Web Games').tiles.push({
        id: String(row.id ?? ''),
        name: text(row, ['name', 'title', 'label'], 'Untitled'),
        detail: '',
        kind: 'game',
      })
    }
  } catch {}
  try {
    const result = (await emulation.scan()) || {}
    const platforms = [...(result.platforms || [])].sort((a, b) =>
      String(a.name || '').localeCompare(String(b.name || ''), undefined, { sensitivity: 'base' }),
    )
    for (const platform of platforms) {
      const label = text(platform, ['name', 'title'], String(platform.slug || 'Games'))
      for (const game of platform.games || []) {
        const file = String(game.path ?? game.file ?? game.rom ?? '')
        groupOf(String(platform.slug || label), label).tiles.push({
          id: `${platform.slug}:${file || game.name}`,
          name: text(game, ['name', 'title', 'label'], 'Untitled'),
          detail: label,
          kind: 'emulation',
        })
      }
    }
  } catch {}
  // A to Z inside a platform, in the numbers-aware order the launcher reads a shelf in.
  const tiles = []
  for (const group of groups) {
    group.tiles.sort((a, b) =>
      String(a.name).localeCompare(String(b.name), undefined, { numeric: true, sensitivity: 'base' }),
    )
    for (const tile of group.tiles) tiles.push({ ...tile, group: group.id, groupLabel: group.label })
  }
  return tiles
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
  const wanted = entry.chips.some((row) => row.id === chip) ? chip : firstChip(entry)
  if (entry.id === 'apps') {
    if (wanted === 'web') {
      const { webApps } = await siteGroups()
      return webApps.map((site) => siteTile(site, 'site'))
    }
    return programTiles()
  }
  if (entry.id === 'extensions') return extensionTiles()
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
      count = (await shelfTiles(shelf.id, firstChip(shelf))).length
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

// The platforms a list carries, in the order it lists them, with their counts.
function groupsOf(list) {
  const groups = []
  for (const tile of list) {
    if (!tile.group) continue
    const known = groups.find((row) => row.id === tile.group)
    if (known) known.count += 1
    else groups.push({ id: tile.group, label: tile.groupLabel || tile.group, count: 1 })
  }
  return groups
}

/**
 * One shelf, one sort, narrowed to one platform or to a search. The sort itself is read once and kept
 * for a few seconds; the platform and the search narrow the answer here, because a library of
 * thousands of games is more than a phone should receive in one message.
 */
async function tiles(shelf, chip, group, query) {
  const wanted = String(shelf || '')
  const entry = SHELVES.find((row) => row.id === wanted)
  if (!entry) return { groups: [], tiles: [], group: '' }
  const chosen = entry.chips.some((row) => row.id === chip) ? String(chip) : firstChip(entry)
  const list = await cached(`${wanted}:${chosen}`, () => shelfTiles(wanted, chosen))
  const groups = groupsOf(list)
  const asked = groups.some((row) => row.id === group) ? String(group) : ''
  const chosenGroup = asked || (groups.length ? groups[0].id : '')
  const text = String(query || '').trim().toLowerCase()
  // A search looks through the whole sort, across platforms: it is what a person turns to when they
  // do not know which platform a title is filed under.
  const rows = text
    ? list.filter((tile) => String(tile.name || '').toLowerCase().includes(text))
    : list.filter((tile) => !chosenGroup || !tile.group || tile.group === chosenGroup)
  return { groups, tiles: rows, group: chosenGroup }
}

// A tap on a tile starts the same thing the launcher starts. The kind says which module owns it,
// because an id is only unique inside its own shelf. The sort the tile was tapped from is read first,
// so an emulated title is looked for in the library rather than in the stores; a page that sends only
// the tile has every sort of the shelf searched instead.
async function launch(shelf, chipOrId, maybeId) {
  const entry = SHELVES.find((row) => row.id === String(shelf || ''))
  if (!entry) return { ok: false, error: 'That shelf is not offered.' }
  if (entry.desktopOnly && (await consoleView())) {
    return {
      ok: false,
      error: `The computer is in the console view, which leaves ${entry.label} to the desktop view. Open the desktop view on the computer first.`,
    }
  }
  const fromSort = typeof maybeId === 'string'
  const id = fromSort ? maybeId : chipOrId
  const sorts = entry.chips.length ? entry.chips.map((row) => row.id) : ['']
  const tapped = fromSort && entry.chips.some((row) => row.id === chipOrId) ? String(chipOrId) : ''
  const order = tapped ? [tapped, ...sorts.filter((row) => row !== tapped)] : sorts
  let tile = null
  for (const sort of order) {
    const list = await shelfTiles(entry.id, sort)
    tile = list.find((row) => row.id === String(id ?? ''))
    if (tile) break
  }
  if (!tile) return { ok: false, error: 'That tile is no longer on the computer.' }
  try {
    if (tile.kind === 'program') return (await programs.launch(tile.id)) || { ok: true }
    if (tile.kind === 'extension') return (await extensions.launch(tile.id)) || { ok: true }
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
