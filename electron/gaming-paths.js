'use strict'

// Where the Gaming tab reads from and where emulators are installed.
//
// Both used to be baked in: the ROM root was always ~/NetShell/ROMs, and emulator detection only
// looked in the usual program folders. Neither suits a machine that keeps its games on another
// drive, so both are settings. The games side also takes pools — more folders, on any drive — which
// the library reads as one set, and the emulators side is searched one level down, because that is
// how NetShell Store lays an install out (Emulators/<emulator>/<program folder>/<exe>).

const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { app, dialog } = require('electron')

/** A folder as an absolute path, or '' when there is nothing usable in it. */
function absolute(value) {
  const text = String(value || '').trim()
  return text.length === 0 ? '' : path.resolve(text)
}

function unique(list) {
  const seen = new Set()
  const kept = []
  for (const folder of list) {
    if (!folder) continue
    const key = folder.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    kept.push(folder)
  }
  return kept
}

/** The folders NetShell sets up by default, so a fresh profile needs no choice at all. */
function defaults() {
  const home = os.homedir()
  return {
    romsRoot: path.join(home, 'NetShell', 'ROMs'),
    emulatorsRoot: path.join(home, 'NetShell', 'Emulators'),
    pools: [],
  }
}

function normalize(settings = {}) {
  const base = defaults()
  const romsRoot = absolute(settings.romsRoot) || base.romsRoot
  const emulatorsRoot = absolute(settings.emulatorsRoot) || base.emulatorsRoot
  // A pool that is the games folder itself would list every game twice.
  const pools = unique(Array.isArray(settings.pools) ? settings.pools.map(absolute) : []).filter(
    (folder) => folder.length > 0 && folder.toLowerCase() !== romsRoot.toLowerCase(),
  )
  return { romsRoot, emulatorsRoot, pools }
}

function file() {
  return path.join(app.getPath('userData'), 'gaming.json')
}

function read() {
  try {
    return normalize(JSON.parse(fs.readFileSync(file(), 'utf8')))
  } catch {
    // No file yet, or one half-written by a crash: the defaults are what a fresh profile has.
    return defaults()
  }
}

function write(next) {
  const normalized = normalize(next)
  fs.mkdirSync(path.dirname(file()), { recursive: true })
  fs.writeFileSync(file(), `${JSON.stringify(normalized, null, 2)}\n`, 'utf8')
  return normalized
}

/** Every folder the ROM library reads: the games folder first, then the pools, without repeats. */
function romRoots(settings = read()) {
  return unique([settings.romsRoot, ...settings.pools])
}

/**
 * The folders an emulator may sit in: one per sub-folder of the emulators root, plus the root
 * itself for an emulator put straight there. Detection looks one level into each of them, which is
 * the shape NetShell Store installs (Emulators/retroarch/RetroArch-Win64/retroarch.exe).
 */
function emulatorRoots(settings = read()) {
  const roots = []
  try {
    for (const entry of fs.readdirSync(settings.emulatorsRoot, { withFileTypes: true })) {
      if (entry.isDirectory()) roots.push(path.join(settings.emulatorsRoot, entry.name))
    }
  } catch {
    // Not created yet: the root below is still the default place to look.
  }
  roots.push(settings.emulatorsRoot)
  return roots
}

function exists(folder) {
  try {
    return fs.statSync(folder).isDirectory()
  } catch {
    return false
  }
}

/** The settings as the Advanced pane shows them. */
function describe() {
  const settings = read()
  return {
    ...settings,
    romsRootExists: exists(settings.romsRoot),
    emulatorsRootExists: exists(settings.emulatorsRoot),
    pools: settings.pools.map((folder) => ({ folder, exists: exists(folder) })),
  }
}

const TITLES = {
  roms: 'Choose the games folder',
  emulators: 'Choose the emulators folder',
  pool: 'Add a folder of ROMs',
}

const BUTTONS = {
  roms: 'Use folder',
  emulators: 'Use folder',
  pool: 'Add folder',
}

/** Asks for one of the folders. Nothing is written until the answer is applied. */
async function choose(kind, parent) {
  const title = TITLES[kind]
  if (title === undefined) return { ok: false, error: 'That is not a folder NetShell knows.' }

  const settings = read()
  const defaultPath = kind === 'emulators' ? settings.emulatorsRoot : settings.romsRoot
  const result = await dialog.showOpenDialog(parent || undefined, {
    title,
    buttonLabel: BUTTONS[kind],
    defaultPath,
    properties: ['openDirectory', 'createDirectory'],
  })
  if (result.canceled || result.filePaths.length === 0) return { ok: false, cancelled: true }
  return { ok: true, folder: path.resolve(result.filePaths[0]) }
}

/** Points the games or the emulators at another folder, or adds one more pool. */
function apply(kind, folder) {
  const target = absolute(folder)
  if (target.length === 0) return { ok: false, error: 'Choose a folder first.' }

  const settings = read()
  if (kind === 'roms') write({ ...settings, romsRoot: target })
  else if (kind === 'emulators') write({ ...settings, emulatorsRoot: target })
  else if (kind === 'pool') write({ ...settings, pools: [...settings.pools, target] })
  else return { ok: false, error: 'That is not a folder NetShell knows.' }

  return { ok: true, paths: describe() }
}

function removePool(folder) {
  const target = absolute(folder)
  const settings = read()
  const kept = settings.pools.filter((pool) => pool.toLowerCase() !== target.toLowerCase())
  write({ ...settings, pools: kept })
  return { ok: true, paths: describe() }
}

module.exports = {
  defaults,
  file,
  read,
  write,
  normalize,
  romRoots,
  emulatorRoots,
  describe,
  choose,
  apply,
  removePool,
  absolute,
}
