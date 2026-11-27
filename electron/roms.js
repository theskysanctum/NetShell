'use strict'

// The Gaming tab's ROM grid: what is in the NetShell ROM root, one platform at a time.
//
// The reading and the resolving are the vendored core's (core.library), the same code NetShell ROMs
// runs, so both programs see one library and one answer per platform. This file is only the
// launcher's own part: which folder to read, a short cache so opening the tab twice is cheap, and
// turning the core's errors into the sentence the grid shows.
//
// Nothing here reads another NetShell program's settings: the ROM root is the folder every one of
// them defaults to, so a machine set up by NetShell Setup needs no second copy of that choice.

const os = require('node:os')
const path = require('node:path')

const core = require('../vendor/netshell-core')

const ROM_ROOT = path.join(os.homedir(), 'NetShell', 'ROMs')

// Opening the tab twice in a row should not walk 195 folders twice.
const CACHE_MS = 10000
let cached = null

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

/** Starts one ROM with the emulator the core resolves for its platform. */
function launch(slug, romPath) {
  try {
    const result = core.library.launch({ romsRoot: ROM_ROOT, slug, romPath })
    return { ok: true, platform: result.platform, emulator: result.emulator }
  } catch (error) {
    return { ok: false, error: error.message }
  }
}

module.exports = { scan, launch, ROM_ROOT }
