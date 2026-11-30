'use strict'

// Kodi, as the launcher's header button starts it.
//
// Kodi is not one of NetShell's programs: it is a Windows application NetShell Store installs, and
// once it is on the PC the shell only has to start it. Where it lives depends on how it got there,
// so the folders are tried in the order the shell would have put it in: the emulators folder first,
// where the Store's Kodi entry installs it (<emulatorsRoot>/kodi), then the places Kodi's own
// installer uses when someone runs it by hand.

const fs = require('node:fs')
const path = require('node:path')
const { spawn } = require('node:child_process')

const gamingPaths = require('./gaming-paths')

/** Every place Kodi may have been installed, most likely first. */
function candidates() {
  const { emulatorsRoot } = gamingPaths.read()
  const programFiles = process.env.ProgramFiles || 'C:\\Program Files'
  const programFilesX86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)'
  // A per-user install from Kodi's own installer lands here, where there is no Program Files to
  // write to; the variable is absent on a machine that has never had one.
  const localAppData = process.env.LOCALAPPDATA || ''

  return [
    path.join(emulatorsRoot, 'kodi', 'kodi.exe'),
    path.join(programFiles, 'Kodi', 'kodi.exe'),
    path.join(programFilesX86, 'Kodi', 'kodi.exe'),
    localAppData.length > 0 ? path.join(localAppData, 'Programs', 'Kodi', 'kodi.exe') : '',
  ].filter((candidate) => candidate.length > 0)
}

function isFile(file) {
  try {
    return fs.statSync(file).isFile()
  } catch {
    return false
  }
}

/** The executable on this PC, or '' when Kodi is not installed. */
function find() {
  return candidates().find(isFile) || ''
}

/** Starts Kodi detached, so it outlives the launcher rather than closing with it. */
function launch() {
  const exe = find()
  if (exe.length === 0) {
    return { ok: false, error: 'Kodi is not installed yet — the Store has it.' }
  }

  const child = spawn(exe, [], { detached: true, stdio: 'ignore' })
  child.unref()
  return { ok: true, pid: child.pid ?? 0 }
}

module.exports = { candidates, find, launch }
