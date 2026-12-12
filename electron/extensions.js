'use strict'

const fs = require('node:fs')
const path = require('node:path')
const { spawn, spawnSync } = require('node:child_process')

// Extensions: programs people write for the launcher, kept out of its repository.
//
// Each extension is a folder under %APPDATA%\NetShell\Extensions\<id>\ with an extension.json in it:
//
//   {
//     "name": "Hello",                  shown on the tile
//     "description": "Says hello",      the line under the name
//     "version": "1.0.0",
//     "kind": "python",                 "python" or "app"
//     "entry": "main.py",               the file Python runs; an app uses its own package.json
//     "glyph": "extension"              the mark the tile draws, or "" to tint from the name
//   }
//
// The folder draws a tile on the launcher's Extensions tab, one row per extension, A to Z.
//
// A python extension is started with the Python on this PC, as a child process of its own, and the
// launcher reads nothing back from it. An app extension is an Electron app folder, started with the launcher's own Electron the same way
// the program rail starts NetShell's programs. Nothing of an extension is loaded in the launcher's
// page or in its main process. A folder without a readable manifest is skipped, so a half-copied
// extension leaves no broken tile behind.

/** The folder extensions are read from, made when it is missing so a first drop has somewhere to go. */
function folder() {
  const { app } = require('electron')
  const root = path.join(app.getPath('appData'), 'NetShell', 'Extensions')
  try {
    fs.mkdirSync(root, { recursive: true })
  } catch {
    // A folder that cannot be made is a folder with no extensions in it.
  }
  return root
}

/** A folder name is the id, so it has to be one: lower case letters, digits, a dash or underscore. */
function isId(name) {
  return /^[a-z0-9][a-z0-9_-]{0,63}$/.test(name)
}

/**
 * What an extension declares about itself, with the defaults its folder implies, or null when the
 * folder is not an extension at all.
 */
function describe(id) {
  if (!isId(id)) return null
  const directory = path.join(folder(), id)
  let manifest = null
  try {
    manifest = JSON.parse(fs.readFileSync(path.join(directory, 'extension.json'), 'utf8'))
  } catch {
    return null
  }
  if (!manifest || typeof manifest !== 'object') return null

  const name = typeof manifest.name === 'string' ? manifest.name.trim() : ''
  if (name.length === 0) return null

  const hasPython = isFile(path.join(directory, 'main.py'))
  const hasPackage = isFile(path.join(directory, 'package.json'))
  const kind = manifest.kind === 'app' || manifest.kind === 'python' ? manifest.kind : hasPackage ? 'app' : 'python'
  if (kind === 'python' && !hasPython) return null
  if (kind === 'app' && !hasPackage) return null

  return {
    id,
    name,
    description: typeof manifest.description === 'string' ? manifest.description.trim() : '',
    version: typeof manifest.version === 'string' ? manifest.version.trim() : '',
    kind,
    entry: typeof manifest.entry === 'string' && manifest.entry.trim().length > 0 ? manifest.entry.trim() : 'main.py',
    glyph: typeof manifest.glyph === 'string' ? manifest.glyph.trim() : '',
    tint: Number.isFinite(manifest.tint) ? manifest.tint : undefined,
    folder: directory,
  }
}

function isFile(target) {
  try {
    return fs.statSync(target).isFile()
  } catch {
    return false
  }
}

/** Every extension on this PC, A to Z by name. */
function list() {
  let names = []
  try {
    names = fs.readdirSync(folder(), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
  } catch {
    return []
  }

  return names
    .filter(isId)
    .map(describe)
    .filter(Boolean)
    .sort((a, b) => a.name.localeCompare(b.name))
}

function read(id) {
  return describe(String(id || ''))
}

/** The Python on this PC: the Windows launcher first, then the plain name on the PATH. */
function python() {
  const candidates = [
    { command: 'py', args: ['-3'] },
    { command: 'python', args: [] },
    { command: 'python3', args: [] },
  ]
  for (const candidate of candidates) {
    const probe = spawnSync(candidate.command, [...candidate.args, '--version'], {
      windowsHide: true,
      encoding: 'utf8',
      timeout: 5000,
    })
    if (probe && probe.status === 0) return candidate
  }
  return null
}

/** Starts an app extension with the launcher's Electron, the way the program rail starts a program. */
function launchApp(extension) {
  const netshellPrograms = require('./netshell-programs')
  const electron = netshellPrograms.runtime()
  if (!electron.ok) return { ok: false, error: `${extension.name} cannot start: ${electron.error}.` }
  const child = spawn(electron.execPath, [extension.folder], { detached: true, stdio: 'ignore' })
  child.unref()
  return { ok: true, pid: child.pid ?? 0 }
}

/** Starts a python extension on its own, as a tool of the user's. */
function launchPython(extension) {
  const interpreter = python()
  if (!interpreter) return { ok: false, error: `Python is not on this PC, so ${extension.name} cannot start.` }
  const child = spawn(interpreter.command, [...interpreter.args, extension.entry], {
    cwd: extension.folder,
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
  })
  child.unref()
  return { ok: true, pid: child.pid ?? 0 }
}

/** The tile's click: an app is opened, a python extension is run as a tool. */
function launch(id) {
  const extension = read(id)
  if (!extension) return { ok: false, error: 'That extension is not installed.' }
  return extension.kind === 'app' ? launchApp(extension) : launchPython(extension)
}

module.exports = {
  folder,
  list,
  read,
  python,
  launch,
}
