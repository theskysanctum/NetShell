'use strict'

const fs = require('node:fs')
const path = require('node:path')
const { spawn } = require('node:child_process')

// NetShell's own programs, shipped as permanent tiles on the Apps tab.
//
// Each is a separate repository and a separate Electron app. The launcher does not load their
// code, read their settings or talk to them at runtime: it starts one the way it starts any other
// program, with the one difference that the "executable" is an app folder and the runtime is the
// launcher's own Electron, so a program needs no install step of its own.
//
// A tile exists only while the program's folder does, so a checkout that is missing leaves no dead
// tile behind, and a packaged launcher with no siblings beside it shows none of these.

const PROGRAMS = [
  {
    id: 'netshell-setup',
    name: 'NetShell Setup',
    // The rail is narrow and already NetShell's own, so its tiles drop the prefix.
    label: 'Config',
    folder: 'netshell-setup',
    description: 'First run: platform folders, emulator detection, BIOS and RetroAchievements wiring',
    glyph: 'settings',
  },
  {
    id: 'netshell-roms',
    name: 'NetShell ROMs',
    label: 'ROMs',
    folder: 'netshell-roms',
    description: "Browses the platform folders and launches a pick with that platform's emulator",
    glyph: 'sports_esports',
  },
  {
    id: 'netshell-store',
    name: 'NetShell Store',
    label: 'Store',
    folder: 'netshell-store',
    description: 'Installs emulators and tools from plain URLs, then wires them',
    glyph: 'storefront',
  },
  {
    id: 'netshell-downloads',
    name: 'NetShell Downloads',
    label: 'Downloads',
    folder: 'netshell-downloads',
    description: 'An aria2 queue for links, magnets and torrents that files ROMs into the platform folders',
    glyph: 'download',
  },
]

/** The launcher's own app directory. */
function appBase() {
  const { app } = require('electron')
  return app.getAppPath()
}

/** Where a program checked out beside the launcher lives: one folder above its app directory. */
function siblingBase() {
  return path.join(appBase(), '..')
}

/** The places a program may have been checked out: inside the launcher's folder, then beside it. */
function bases(base) {
  if (base !== undefined) return [base]
  return [appBase(), siblingBase()]
}

function directoryFor(program, base) {
  return path.join(base, program.folder)
}

/** The program's folder wherever it was checked out, or '' when it is not on this PC at all. */
function locate(program, base) {
  return bases(base)
    .map((root) => directoryFor(program, root))
    .find(isReady) || ''
}

/** A program is runnable when its own package.json is there; an empty folder is not enough. */
function isReady(directory) {
  try {
    return fs.statSync(path.join(directory, 'package.json')).isFile()
  } catch {
    return false
  }
}

/** The programs present on this machine, as the Apps tab's permanent entries. */
function available(base, { packaged = isPackaged() } = {}) {
  // A packaged launcher has no Electron runtime to lend a program, so these tiles could never
  // start anything: showing them would be a row of buttons that only relaunch NetShell.
  if (packaged) return []

  const present = []
  for (const program of PROGRAMS) {
    const directory = locate(program, base)
    if (!directory) continue
    present.push({
      id: program.id,
      name: program.name,
      label: program.label,
      description: program.description,
      // Each program has its own glyph, since there is no executable to take an icon from.
      glyph: program.glyph,
      target: directory,
      permanent: true,
      shipped: true,
    })
  }
  return present
}

function isShipped(id) {
  return PROGRAMS.some((program) => program.id === id)
}

function isPackaged() {
  const { app } = require('electron')
  return Boolean(app && app.isPackaged)
}

/**
 * The Electron runtime a program can be started with, or why there is none.
 *
 * A program is an app folder handed to Electron as its first argument. A packaged NetShell is the
 * opposite of that: its own executable is a self-contained app that ignores extra paths, so starting
 * a program with it would only relaunch the launcher. So the runtime has to be an unpackaged one,
 * and it has to actually be Electron rather than some renamed launcher binary.
 */
function runtime({ execPath = process.execPath, packaged = isPackaged() } = {}) {
  if (packaged) {
    return { ok: false, error: 'this launcher is packaged, so it has no Electron runtime to start a program with' }
  }

  const candidate = String(execPath || '')
  if (candidate.length === 0) return { ok: false, error: 'there is no Electron runtime to start it with' }

  const name = path.basename(candidate).toLowerCase().replace(/\.exe$/, '')
  if (name !== 'electron') {
    return { ok: false, error: `${path.basename(candidate)} is not an Electron runtime, so it would start itself instead of the program` }
  }

  return { ok: true, execPath: candidate }
}

/** Starts a shipped program with this Electron runtime, detached from the launcher's life. */
function launch(id, options = {}) {
  const program = PROGRAMS.find((candidate) => candidate.id === id)
  if (program === undefined) return { ok: false, error: 'That is not a NetShell program.' }

  const directory = locate(program, options.base)
  if (!directory) {
    return { ok: false, error: `${program.name} is not installed beside the launcher.` }
  }

  const electron = runtime(options)
  if (!electron.ok) return { ok: false, error: `${program.name} cannot start: ${electron.error}.` }

  const child = spawn(electron.execPath, [directory], { detached: true, stdio: 'ignore' })
  child.unref()

  return { ok: true }
}

module.exports = { PROGRAMS, available, isShipped, launch, runtime, appBase, siblingBase, bases, directoryFor, locate, isReady }
