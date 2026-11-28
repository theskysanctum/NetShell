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
// Nothing here reads another NetShell program's settings: the ROM root is the folder every one of
// them defaults to, so a machine set up by NetShell Setup needs no second copy of that choice.

const fs = require('node:fs')
const os = require('node:os')
const apiKeys = require('./api-keys')
const { launchAndMaximize } = require('./launch-maximized')
const path = require('node:path')

const { app } = require('electron')
const core = require('../vendor/netshell-core')

const ROM_ROOT = path.join(os.homedir(), 'NetShell', 'ROMs')

// Opening the tab twice in a row should not walk 195 folders twice.
const CACHE_MS = 10000

// One fill looks up at most this many games, four at a time; the rest keep their initial until the
// next visit picks them up from where this one stopped.
const MAX_ART = 60
const ART_CONCURRENCY = 4

let cached = null
let artCache = null

/** The library, in the shape the Gaming tab draws: platforms sorted by name, each with its games. */
function scan() {
  if (cached !== null && Date.now() - cached.at < CACHE_MS) return cached.state

  const base = core.library.scan({ romsRoot: ROM_ROOT })
  const state = {
    root: ROM_ROOT,
    coreVersion: base.coreVersion,
    totalGames: base.totalGames,
    platforms: base.platforms.map((platform) => ({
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

/**
 * Starts one ROM with the emulator the core resolves for its platform, then brings the emulator's
 * window up full screen like every other window NetShell opens.
 */
function launch(slug, romPath) {
  return launchAndMaximize(async () => {
    try {
      const result = core.library.launch({ romsRoot: ROM_ROOT, slug, romPath })
      return { ok: true, platform: result.platform, emulator: result.emulator }
    } catch (error) {
      return { ok: false, error: error.message }
    }
  })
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

module.exports = { scan, launch, art, igdbCredentials, ROM_ROOT }
