'use strict'

// RecompLauncher's own library, read the way that launcher records it: its data folder holds
// library.json, whose `installed` map is keyed by each recomp's id and names the game and the folder
// it was unpacked into. A game is started by asking RecompLauncher for it —
// `recomplauncher.exe --play <id>`, the same command its own desktop and Steam shortcuts use — so
// play time, saves, updates and Big Picture stay its business instead of being copied here.

const fs = require('node:fs')
const path = require('node:path')
const { spawn } = require('node:child_process')

const { launchAndMaximize } = require('./launch-maximized')

const ROAMING_APPDATA = process.env.APPDATA || ''
const LOCAL_APPDATA = process.env.LOCALAPPDATA || ''
const PROGRAM_FILES = process.env.ProgramFiles || 'C:\\Program Files'
const PROGRAM_FILES_X86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)'
const DATA_FOLDER = 'com.recomplauncher.app'

/** The launcher's data folder, where library.json and the saved choices live. */
function dataFolder() {
  return ROAMING_APPDATA ? path.join(ROAMING_APPDATA, DATA_FOLDER) : ''
}

/**
 * The places the launcher's own program can be: its setup installs for the current user, which is
 * Local AppData, and both program folders are checked as well for a copy installed for everyone.
 * The Gaming tab's tile for it is found from the same list, so the two cannot drift apart.
 */
function launcherPaths() {
  return [
    LOCAL_APPDATA && path.join(LOCAL_APPDATA, 'RecompLauncher', 'recomplauncher.exe'),
    path.join(PROGRAM_FILES, 'RecompLauncher', 'recomplauncher.exe'),
    path.join(PROGRAM_FILES_X86, 'RecompLauncher', 'recomplauncher.exe'),
  ].filter(Boolean)
}

/** The launcher's own program, or '' when it is not on this PC. */
function launcherPath() {
  for (const candidate of launcherPaths()) if (fs.existsSync(candidate)) return candidate
  return ''
}

function readLibrary() {
  const folder = dataFolder()
  if (!folder) return null
  try {
    return JSON.parse(fs.readFileSync(path.join(folder, 'library.json'), 'utf8'))
  } catch {
    return null
  }
}

/**
 * What RecompLauncher has installed, in the shape the Games tab draws: one entry per recomp, named
 * the way its library names it and carrying the id its launcher starts it by. Nothing installed and
 * no launcher at all are told apart, so the Recomps chip can say which it is.
 */
function list() {
  const launcher = launcherPath()
  const library = readLibrary()
  const installed = (library && library.installed) || {}
  const games = []
  for (const [key, entry] of Object.entries(installed)) {
    if (!entry || typeof entry !== 'object') continue
    games.push({
      id: `recomp:${key}`,
      kind: 'recomp',
      recompId: String(entry.id || key),
      name: String(entry.name || entry.game || key),
      folder: String(entry.path || ''),
      version: String(entry.version || entry.tag || ''),
    })
  }
  games.sort((left, right) => left.name.localeCompare(right.name, undefined, { numeric: true }))
  return {
    available: Boolean(launcher),
    launcher,
    libraryDir: String((library && library.settings && library.settings.library_dir) || ''),
    games,
  }
}

/** Asks RecompLauncher to play one recomp, the way its own shortcuts start a game. */
function launch(id) {
  const launcher = launcherPath()
  if (!launcher) return Promise.resolve({ ok: false, error: 'RecompLauncher is not installed on this PC.' })
  const wanted = String(id || '').trim()
  if (!wanted) return Promise.resolve({ ok: false, error: 'No recomp was named.' })
  // RecompLauncher opens its own window for an id it does not know, which looks like a launch, so the
  // id has to be one its library still lists: a recomp removed since the tile was drawn is refused
  // here instead of quietly bringing the launcher up.
  const { games } = list()
  if (!games.length) return Promise.resolve({ ok: false, error: 'RecompLauncher has no recomps installed.' })
  if (!games.some((game) => game.recompId.toLowerCase() === wanted.toLowerCase())) {
    return Promise.resolve({ ok: false, error: 'That recomp is not in RecompLauncher any more.' })
  }
  return launchAndMaximize(
    () =>
      new Promise((resolve) => {
        let child = null
        try {
          // Detached: RecompLauncher outlives the click and brings the game up itself.
          child = spawn(launcher, ['--play', wanted], { detached: true, stdio: 'ignore' })
        } catch (error) {
          resolve({ ok: false, error: String((error && error.message) || error) })
          return
        }
        child.once('error', (error) => resolve({ ok: false, error: String((error && error.message) || error) }))
        child.once('spawn', () => {
          child.unref()
          resolve({ ok: true })
        })
      }),
  )
}

module.exports = { list, launch, launcherPath, launcherPaths, dataFolder }
