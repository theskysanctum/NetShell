'use strict'

// The Games tab's own entries: the games added by hand.
//
// Three kinds, because NetShell starts them in three different ways:
//   pc    an executable or shortcut, started and maximized (launch-maximized.js)
//   rom   a file for one platform, started by the vendored core. The file is one the user chose, so
//         it need not sit under the ROM root: core.library.launchFile starts it where it is
//   web   an address, opened in a Brave app window (apps.launchUrl)
//
// The store is this app's own file, userData/games.json; nothing here is written to the Apps store
// or the site store, so a game is never two entries on two tabs.

const fsp = require('node:fs/promises')
const path = require('node:path')
const { randomUUID } = require('node:crypto')
const { app, dialog } = require('electron')

const apps = require('./apps')
const favicons = require('./favicons')
const roms = require('./roms')
const { launchMaximized } = require('./launch-maximized')
const core = require('../vendor/netshell-core')

const KINDS = ['pc', 'rom', 'web']

let store = null

function storePath() {
  return path.join(app.getPath('userData'), 'games.json')
}

function hasText(value) {
  return typeof value === 'string' && value.trim().length > 0
}

// Only a complete entry is kept: the kind decides which of the three addresses it has to carry.
function isGame(entry) {
  if (!entry || typeof entry.id !== 'string' || !hasText(entry.name)) return false
  if (!KINDS.includes(entry.kind)) return false
  if (entry.kind === 'pc') return hasText(entry.target)
  if (entry.kind === 'rom') return hasText(entry.target) && hasText(entry.platform)
  return hasText(entry.url)
}

// A game's cover lives on its entry, whether it was looked up when the game was added or picked by
// hand later. Only what the tile shows is kept.
function cleanArt(art) {
  if (!art || typeof art.image !== 'string' || art.image.length === 0) return null
  return { title: String(art.title || ''), year: String(art.year || ''), image: art.image }
}

function cleanEntry(entry) {
  return {
    id: entry.id,
    kind: entry.kind,
    name: entry.name.trim(),
    target: entry.kind === 'pc' || entry.kind === 'rom' ? String(entry.target) : '',
    platform: entry.kind === 'rom' ? String(entry.platform) : '',
    url: entry.kind === 'web' ? String(entry.url) : '',
    icon: typeof entry.icon === 'string' ? entry.icon : '',
    art: cleanArt(entry.art),
  }
}

async function getStore() {
  if (store) return store
  try {
    const parsed = JSON.parse(await fsp.readFile(storePath(), 'utf8'))
    const entries = Array.isArray(parsed) ? parsed : Array.isArray(parsed && parsed.entries) ? parsed.entries : []
    store = { entries: entries.filter(isGame).map(cleanEntry) }
  } catch {
    store = { entries: [] }
  }
  return store
}

async function saveStore() {
  await fsp.mkdir(path.dirname(storePath()), { recursive: true })
  await fsp.writeFile(storePath(), `${JSON.stringify({ entries: store.entries }, null, 2)}\n`, 'utf8')
}

let onArtLanded = null

/** Called with the fresh list whenever a background lookup adds a cover. */
function onArt(callback) {
  onArtLanded = typeof callback === 'function' ? callback : null
}

/** The automatic cover: by romset for an emulated game, by title for a PC one. */
async function artFor(entry) {
  if (entry.kind === 'web') return null
  const platform = entry.kind === 'rom' ? core.platforms.find(entry.platform) : undefined
  if (entry.kind === 'rom' && platform === null) return null
  try {
    return cleanArt(
      await core.metadata.lookup({
        game: { id: entry.target, file: path.basename(entry.target), title: entry.name },
        platform,
        igdb: roms.igdbCredentials(),
      }),
    )
  } catch {
    return null
  }
}

/** A pc game's icon is the file's own; a web game's is its site's; a ROM has none until art lands. */
async function iconFor(entry) {
  if (entry.kind === 'pc') {
    try {
      const image = await app.getFileIcon(entry.target, { size: 'large' })
      return image && !image.isEmpty() ? image.toDataURL() : ''
    } catch {
      return ''
    }
  }
  if (entry.kind === 'web') return favicons.peek(entry.url) || favicons.letter(entry.url, entry.name)
  return ''
}

async function list() {
  await favicons.load()
  const current = await getStore()
  // Listing is a disk read: every cover was looked up when its game was added or picked, so opening
  // the tab never waits on the network per game.
  const entries = []
  for (const entry of current.entries) {
    entries.push({ ...entry, icon: entry.icon || (await iconFor(entry)) })
  }
  entries.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))
  for (const entry of current.entries) if (entry.kind === 'web') favicons.refresh(entry.url)
  return { entries }
}

/** The platform table, for the picker in the edit dialog. */
function platforms() {
  return core.platforms.all().map((platform) => ({ slug: platform.slug, name: platform.name, category: platform.category }))
}

/** A ROM's platform is read from its extension; a .zip is an arcade set, which means MAME. */
function guessPlatform(filePath) {
  let extension = ''
  try {
    extension = path.extname(String(filePath || '')).toLowerCase()
  } catch {
    return null
  }
  if (!extension) return null

  let matches = []
  try {
    matches = core.platforms.findByExtension(extension)
  } catch {
    return null
  }
  if (!Array.isArray(matches) || matches.length === 0) return null
  return matches.find((platform) => platform.slug === 'mame') || matches[0]
}

function samePath(a, b) {
  return path.resolve(String(a || '')).toLowerCase() === path.resolve(String(b || '')).toLowerCase()
}

async function addPc(parent, name = '') {
  const result = await dialog.showOpenDialog(parent, {
    title: 'Add a PC game',
    properties: ['openFile'],
    filters: [
      { name: 'Games and shortcuts', extensions: ['exe', 'lnk', 'bat', 'cmd', 'url'] },
      { name: 'Everything', extensions: ['*'] },
    ],
  })
  if (result.canceled || result.filePaths.length === 0) return null

  const current = await getStore()
  const target = result.filePaths[0]
  if (current.entries.some((entry) => entry.kind === 'pc' && samePath(entry.target, target))) {
    return { ok: false, error: 'That game is already here.' }
  }

  const entry = {
    id: randomUUID(),
    kind: 'pc',
    name: String(name || '').trim() || path.basename(target, path.extname(target)),
    target,
    platform: '',
    url: '',
    icon: '',
    art: null,
  }
  current.entries.push(entry)
  await saveStore()
  // The cover is looked up after the answer is on its way, as for an emulated game.
  catchUpArt(entry).catch(() => {})
  return { ok: true, ...(await list()) }
}

/**
 * Adds one ROM file. With a platform slug the picker only offers that platform's extensions; without
 * one the platform is read from whatever file is chosen.
 */
async function addRom(parent, slug = '', name = '') {
  const wanted = String(slug || '')
  const platform = wanted ? core.platforms.find(wanted) : null
  if (wanted && platform === null) return { ok: false, error: `"${wanted}" is not a platform NetShell knows.` }

  const extensions = platform
    ? platform.extensions.map((extension) => extension.replace(/^\./, ''))
    : [...new Set(core.platforms.all().flatMap((entry) => entry.extensions.map((extension) => extension.replace(/^\./, ''))))]

  const result = await dialog.showOpenDialog(parent, {
    title: platform ? `Add a ${platform.name} game` : 'Add an emulated game',
    properties: ['openFile'],
    filters: [{ name: platform ? platform.name : 'Games', extensions }],
  })
  if (result.canceled || result.filePaths.length === 0) return null

  const target = result.filePaths[0]
  const resolved = platform || guessPlatform(target)
  if (!resolved) return { ok: false, error: `Nothing in the platform table plays ${path.basename(target)}.` }

  const current = await getStore()
  if (current.entries.some((entry) => entry.kind === 'rom' && samePath(entry.target, target))) {
    return { ok: false, error: 'That game is already here.' }
  }

  const entry = {
    id: randomUUID(),
    kind: 'rom',
    name: String(name || '').trim() || path.basename(target, path.extname(target)),
    target,
    platform: resolved.slug,
    url: '',
    icon: '',
    art: null,
  }
  current.entries.push(entry)
  await saveStore()
  // The cover is looked up after the answer is on its way, so adding is instant and the tile's art
  // turns up when the lookup finishes.
  catchUpArt(entry).catch(() => {})
  return { ok: true, ...(await list()) }
}

async function addWeb(input = {}) {
  const raw = String(input.url || '').trim()
  if (!raw) return { ok: false, error: 'Enter a web address.' }

  let parsed
  try {
    parsed = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`)
  } catch {
    return { ok: false, error: 'That is not a web address.' }
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'Only web addresses can be added.' }
  }

  const normalized = parsed.toString()
  const current = await getStore()
  if (current.entries.some((entry) => entry.kind === 'web' && entry.url === normalized)) {
    return { ok: false, error: 'That web game is already here.' }
  }

  current.entries.push({
    id: randomUUID(),
    kind: 'web',
    name: String(input.name || '').trim() || parsed.hostname.replace(/^www\./, ''),
    target: '',
    platform: '',
    url: normalized,
    icon: '',
    art: null,
  })
  await saveStore()
  return { ok: true, ...(await list()) }
}

async function update(id, input = {}) {
  const current = await getStore()
  const entry = current.entries.find((item) => item.id === String(id || ''))
  if (!entry) return { ok: false, error: 'That game is not here.' }

  const name = String(input.name || '').trim()
  if (name) entry.name = name

  if (entry.kind === 'web' && hasText(input.url)) {
    let parsed
    try {
      const raw = String(input.url).trim()
      parsed = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`)
    } catch {
      return { ok: false, error: 'That is not a web address.' }
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return { ok: false, error: 'Only web addresses can be added.' }
    entry.url = parsed.toString()
  }

  if (entry.kind === 'pc' && hasText(input.target)) entry.target = String(input.target)

  if (entry.kind === 'rom' && hasText(input.platform)) {
    const platform = core.platforms.find(String(input.platform))
    if (platform === null) return { ok: false, error: `"${input.platform}" is not a platform NetShell knows.` }
    entry.platform = platform.slug
  }

  await saveStore()
  return { ok: true, ...(await list()) }
}

async function remove(id) {
  const current = await getStore()
  const remaining = current.entries.filter((entry) => entry.id !== String(id || ''))
  if (remaining.length === current.entries.length) return { ok: false, error: 'That game is not here.' }
  current.entries = remaining
  await saveStore()
  return { ok: true, ...(await list()) }
}

async function launch(id) {
  const current = await getStore()
  const entry = current.entries.find((item) => item.id === String(id || ''))
  if (!entry) return { ok: false, error: 'That game is not here.' }

  if (entry.kind === 'pc') return launchMaximized(entry.target)
  if (entry.kind === 'web') return apps.launchUrl(entry.url, entry.name, entry.icon)

  try {
    const result = core.library.launchFile({ slug: entry.platform, romPath: entry.target })
    return { ok: true, platform: result.platform, emulator: result.emulator }
  } catch (error) {
    return { ok: false, error: error.message }
  }
}

function notifyArtLanded() {
  if (onArtLanded) onArtLanded()
}

/**
 * Looks up one game's cover and keeps it; true when a cover was stored. A game removed meanwhile, or
 * one whose cover the user picked by hand, is left alone.
 */
async function storeArt(entry) {
  const art = await artFor(entry)
  if (art === null) return false
  const current = await getStore()
  const stored = current.entries.find((item) => item.id === entry.id)
  if (!stored || stored.art) return false
  stored.art = art
  await saveStore()
  return true
}

/** The cover for a game just added, fetched after the add has already answered. */
async function catchUpArt(entry) {
  if (await storeArt(entry)) notifyArtLanded()
}

/**
 * Re-runs the automatic lookup for a game that has none, for games added before IGDB was set up.
 * It never replaces a cover, so a manual pick is safe.
 */
async function refreshArt(id) {
  const current = await getStore()
  const entry = current.entries.find((item) => item.id === String(id || ''))
  if (!entry) return { ok: false, error: 'That game is not here.' }
  if (entry.art) return { ok: false, error: 'That game already has box art.' }
  if (entry.kind === 'web') return { ok: false, error: 'Web games take their icon from their site.' }
  if (!(await storeArt(entry))) return { ok: false, error: 'No box art found. Use Find box art… to pick one.' }
  return { ok: true, ...(await list()) }
}

/**
 * The same retry for every emulated game still without a cover. Four at a time: enough to be quick,
 * few enough that a large library does not arrive at a provider all at once.
 */
async function refreshMissingArt() {
  const current = await getStore()
  const missing = current.entries.filter((entry) => entry.kind !== 'web' && !entry.art)

  for (let index = 0; index < missing.length; index += 4) {
    await Promise.all(missing.slice(index, index + 4).map((entry) => storeArt(entry)))
  }

  const found = missing.filter((entry) => entry.art).length
  if (found > 0) notifyArtLanded()
  return { ok: true, found, remaining: missing.length - found, ...(await list()) }
}

/**
 * The manual scrape: the same search GridShell's cover window runs. Arcade sets go to ArcadeItalia,
 * everything else to IGDB; the caller shows the candidates and the user picks one.
 */
async function scrape(id, query = '') {
  const current = await getStore()
  const entry = current.entries.find((item) => item.id === String(id || ''))
  if (!entry) return { ok: false, error: 'That game is not here.' }

  const platform = entry.kind === 'rom' ? core.platforms.find(entry.platform) : undefined
  try {
    const candidates = await core.metadata.search({
      name: String(query || '').trim() || entry.name,
      platform,
      igdb: roms.igdbCredentials(),
    })
    return { ok: true, candidates }
  } catch (error) {
    return { ok: false, error: error.message }
  }
}

/** Applies one picked candidate to the game's own entry. */
async function applyArt(id, candidate = {}) {
  const current = await getStore()
  const entry = current.entries.find((item) => item.id === String(id || ''))
  if (!entry) return { ok: false, error: 'That game is not here.' }
  if (!candidate || typeof candidate.source !== 'string' || typeof candidate.ref !== 'string') {
    return { ok: false, error: 'Pick one of the covers in the list.' }
  }

  let art
  try {
    art = cleanArt(await core.metadata.resolveCandidate({ candidate }))
  } catch (error) {
    return { ok: false, error: error.message }
  }
  if (art === null) return { ok: false, error: 'That cover could not be read.' }

  entry.art = art
  await saveStore()
  return { ok: true, ...(await list()) }
}

module.exports = {
  list,
  platforms,
  guessPlatform,
  addPc,
  addRom,
  addWeb,
  update,
  remove,
  launch,
  scrape,
  applyArt,
  refreshArt,
  refreshMissingArt,
  onArt,
}
