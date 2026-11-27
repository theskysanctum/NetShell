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
function available(base = siblingBase()) {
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

/** Starts a shipped program with this Electron runtime, detached from the launcher's life. */
function launch(id, { base = siblingBase(), execPath = process.execPath } = {}) {
  const program = PROGRAMS.find((candidate) => candidate.id === id)
  if (program === undefined) return { ok: false, error: 'That is not a NetShell program.' }

  const directory = directoryFor(program, base)
  if (!isReady(directory)) {
    return { ok: false, error: `${program.name} is not installed beside the launcher.` }
  }

  const child = spawn(execPath, [directory], { detached: true, stdio: 'ignore' })
  child.unref()

  return { ok: true }
}

module.exports = { PROGRAMS, available, isShipped, launch, siblingBase, directoryFor, isReady }
