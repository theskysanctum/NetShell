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
    folder: 'netshell-setup',
    description: 'First run: platform folders, emulator detection, BIOS and RetroAchievements wiring',
  },
  {
    id: 'netshell-roms',
    name: 'NetShell ROMs',
    folder: 'netshell-roms',
    description: "Browses the platform folders and launches a pick with that platform's emulator",
  },
  {
    id: 'netshell-store',
    name: 'NetShell Store',
    folder: 'netshell-store',
    description: 'Installs emulators and tools from plain URLs, then wires them',
  },
  {
    id: 'netshell-downloads',
    name: 'NetShell Downloads',
    folder: 'netshell-downloads',
    description: 'An aria2 queue for links, magnets and torrents that files ROMs into the platform folders',
  },
]

/** Where the sibling programs live: one folder above the launcher's own app directory. */
function siblingBase() {
  const { app } = require('electron')
  return path.join(app.getAppPath(), '..')
}

function directoryFor(program, base) {
  return path.join(base, program.folder)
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
function available(base = siblingBase(), { packaged = isPackaged() } = {}) {
  // A packaged launcher has no Electron runtime to lend a program, so these tiles could never
  // start anything: showing them would be a row of buttons that only relaunch NetShell.
  if (packaged) return []

  return PROGRAMS.filter((program) => isReady(directoryFor(program, base))).map((program) => ({
    id: program.id,
    name: program.name,
    description: program.description,
    target: directoryFor(program, base),
    permanent: true,
    shipped: true,
  }))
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

  const directory = directoryFor(program, options.base ?? siblingBase())
  if (!isReady(directory)) {
    return { ok: false, error: `${program.name} is not installed beside the launcher.` }
  }

  const electron = runtime(options)
  if (!electron.ok) return { ok: false, error: `${program.name} cannot start: ${electron.error}.` }

  const child = spawn(electron.execPath, [directory], { detached: true, stdio: 'ignore' })
  child.unref()

  return { ok: true }
}

module.exports = { PROGRAMS, available, isShipped, launch, runtime, siblingBase, directoryFor, isReady }
