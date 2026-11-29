'use strict'

// The Gaming tab's ROM grid: what is in the NetShell ROM root, one platform at a time, and the art
// that goes on its tiles.
//
// The reading, the resolving and the metadata are the vendored core's (core.library,
// core.metadata) — the same code NetShell ROMs runs — so both programs see one library and one
// answer per platform. This file is only the launcher's own part: which folder to read, a short
// cache so opening the tab twice is cheap, where art comes from and how long it is kept, and
// turning the core's refusals into the sentence the grid shows.
//
// Box art is a network answer about a file that is not going to move, so it is kept in this app's
// userData/metadata.json: a re-scan shows it with the network down, and a platform costs one batch
// of requests ever.
//
// IGDB is the one source that needs credentials. The pair is entered in Settings → API (see
// api-keys.js), or set NETSHELL_IGDB_CLIENT_ID and NETSHELL_IGDB_CLIENT_SECRET for a development
// run. Without them every non-arcade tile keeps its initial; arcade tiles still get their title
// snapshot, year and maker, because ArcadeItalia needs no key.
//
// Where those folders are is the user's choice, kept in this app's own userData (gaming-paths.js):
// the games folder, any number of drive pools read as one library, and the emulators folder NetShell
// Store installs into. Nothing here reads another NetShell program's settings file; the folders are
// shared, and a program's per-platform emulator registry stays its own.

const fs = require('node:fs')
const apiKeys = require('./api-keys')
const gamingPaths = require('./gaming-paths')
const { launchAndMaximize, launchMaximized } = require('./launch-maximized')
const path = require('node:path')

const { app } = require('electron')
const core = require('../vendor/netshell-core')

// Opening the tab twice in a row should not walk 195 folders twice.
const CACHE_MS = 10000

// One fill looks up at most this many games, four at a time; the rest keep their initial until the
// next visit picks them up from where this one stopped.
const MAX_ART = 60
const ART_CONCURRENCY = 4

let cached = null
let artCache = null

/**
 * Every emulator on this PC, including the ones NetShell Store installed under its own folder.
 *
 * The core looks in the usual program folders, which is not where NetShell puts an emulator: the
 * store unpacks one into <emulators>/<emulator>/<program folder>/. Its own folder is searched one
 * level down, so a RetroArch installed there is found exactly like one installed by hand.
 */
function detectEmulators(settings = gamingPaths.read()) {
  return core.wiring.detectEmulators({ extraRoots: gamingPaths.emulatorRoots(settings) })
}

function isInside(root, romPath) {
  const base = path.resolve(root).toLowerCase()
  const file = path.resolve(romPath).toLowerCase()
  return file === base || file.startsWith(`${base}${path.sep}`)
}

/** The folder a ROM was read from, which is the root its platform must be launched against. */
function rootFor(romPath, roots) {
  return roots.find((root) => isInside(root, romPath)) || ''
}

/**
 * The library, in the shape the Gaming tab draws: platforms sorted by name, each with its games.
 *
 * The games folder and every pool are read as one library: a platform that appears in two of them
 * is listed once with both sets of games, so splitting a collection across drives does not split
 * it on screen.
 */
function scan() {
  if (cached !== null && Date.now() - cached.at < CACHE_MS) return cached.state

  const settings = gamingPaths.read()
  const roots = gamingPaths.romRoots(settings)
  const found = detectEmulators(settings)
  const merged = new Map()
  let coreVersion = null
  let totalGames = 0

  for (const root of roots) {
    let base
    try {
      base = core.library.scan({ romsRoot: root, found })
    } catch {
      // A missing or unreadable pool costs its own games, not the rest of the library.
      continue
    }
    if (coreVersion === null) coreVersion = base.coreVersion
    totalGames += base.totalGames

    for (const platform of base.platforms) {
      const entry = merged.get(platform.slug)
      if (entry === undefined) {
        merged.set(platform.slug, { ...platform, games: [...platform.games] })
        continue
      }
      entry.games = [...entry.games, ...platform.games]
      entry.count = entry.games.length
      if (entry.launcher === null && platform.launcher !== null) entry.launcher = platform.launcher
    }
  }

  const state = {
    root: settings.romsRoot,
    roots,
    pools: settings.pools,
    emulatorsRoot: settings.emulatorsRoot,
    coreVersion,
    totalGames,
    // Emulators on this PC, so the Emulated row can list them even before any ROM folder exists.
    emulators: found.map((emulator) => ({
      id: emulator.id,
      name: emulator.name,
      exePath: emulator.exePath,
    })),
    platforms: [...merged.values()]
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((platform) => ({
        slug: platform.slug,
        name: platform.name,
        category: platform.category,
        folder: platform.folder,
        count: platform.count,
        emulator: platform.launcher === null ? null : platform.launcher.name,
        games: platform.games,
      })),
  }

  cached = { at: Date.now(), state }
  return state
}

/** The settings changed, so the next scan reads the folders it names rather than this answer. */
function invalidate() {
  cached = null
}

/**
 * Starts one ROM with the emulator the core resolves for its platform, then brings the emulator's
 * window up full screen like every other window NetShell opens.
 */
function launch(slug, romPath) {
  return launchAndMaximize(async () => {
    try {
      // The core only starts a ROM inside the root it was given, so the ROM's own root is used.
      const root = rootFor(romPath, gamingPaths.romRoots())
      if (!root) return { ok: false, error: 'That game is not in one of the game folders.' }
      const result = core.library.launch({ romsRoot: root, slug, romPath })
      return { ok: true, platform: result.platform, emulator: result.emulator }
    } catch (error) {
      return { ok: false, error: error.message }
    }
  })
}

/**
 * Opens an emulator's own window. The Emulated row lists what is installed on this PC, and its tiles
 * are a way into the emulator itself — its settings, its own menu, adding a game — so the row is not
 * a dead end until the first ROM exists.
 */
async function launchEmulator(name) {
  const wanted = String(name || '').trim()
  if (!wanted) return { ok: false, error: 'No emulator was named.' }
  const emulator = detectEmulators().find((found) => found.name === wanted || found.id === wanted)
  if (!emulator) return { ok: false, error: `${wanted} is not installed on this PC.` }
  if (!emulator.exePath) return { ok: false, error: `${emulator.name} has no program NetShell can start.` }
  const result = await launchMaximized(emulator.exePath)
  if (result && result.ok === false) return result
  // The caller is told which executable it opened: the controller bridge stays out of the way until
  // that emulator's window is gone.
  return { ok: true, name: emulator.name, exePath: emulator.exePath }
}

function igdbCredentials() {
  const fromEnv = {
    clientId: process.env.NETSHELL_IGDB_CLIENT_ID || '',
    clientSecret: process.env.NETSHELL_IGDB_CLIENT_SECRET || '',
  }
  if (fromEnv.clientId && fromEnv.clientSecret) return fromEnv

  const { igdb } = apiKeys.get()
  return { clientId: igdb.clientId, clientSecret: igdb.clientSecret }
}

function artFile() {
  return path.join(app.getPath('userData'), 'metadata.json')
}

function currentArt() {
  if (artCache !== null) return artCache
  try {
    artCache = JSON.parse(fs.readFileSync(artFile(), 'utf8'))
    if (artCache === null || typeof artCache !== 'object') artCache = {}
  } catch {
    artCache = {}
  }
  return artCache
}

// The same key the grid's art is kept under: platform and the game's path.
function artKey(slug, romPath) {
  return `${slug}:${romPath}`
}

function saveArt() {
  try {
    fs.mkdirSync(path.dirname(artFile()), { recursive: true })
    fs.writeFileSync(artFile(), `${JSON.stringify(artCache, null, 2)}\n`)
  } catch {
    // a read-only profile still shows the art for this visit; it just will not remember it
  }
}

/**
 * The art for the games asked about: what is already known, plus one batch of lookups for what is
 * not. Keyed by the game's path, the same id the grid uses. A game with no match is remembered as
 * null so it is not asked for again.
 */
async function art(slug, ids) {
  const platform = scan().platforms.find((item) => item.slug === String(slug || ''))
  if (!platform) return {}

  const wanted = new Set(Array.isArray(ids) ? ids.map(String) : [])
  const known = currentArt()
  const found = {}
  const missing = []

  for (const game of platform.games) {
    if (wanted.size > 0 && !wanted.has(game.id)) continue
    const cachedEntry = known[artKey(platform.slug, game.id)]
    if (cachedEntry === undefined) missing.push(game)
    else if (cachedEntry !== null) found[game.id] = cachedEntry
  }

  if (missing.length === 0) return found

  const looked = await core.metadata.enrich({
    games: missing,
    platform,
    igdb: igdbCredentials(),
    max: MAX_ART,
    concurrency: ART_CONCURRENCY,
  })

  let changed = false
  for (const game of missing) {
    const metadata = looked[game.id] ?? null
    known[artKey(platform.slug, game.id)] = metadata
    changed = true
    if (metadata !== null) found[game.id] = metadata
  }
  if (changed) saveArt()

  return found
}

module.exports = { scan, launch, launchEmulator, art, igdbCredentials, invalidate, detectEmulators }
