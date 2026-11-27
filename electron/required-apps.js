'use strict'

const fs = require('node:fs')
const path = require('node:path')

const PROGRAM_FILES = process.env.ProgramFiles || 'C:\\Program Files'
const PROGRAM_FILES_X86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)'
const LOCAL_APPDATA = process.env.LOCALAPPDATA || ''

const BRAVE_PATHS = [
  path.join(PROGRAM_FILES, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'),
  path.join(PROGRAM_FILES_X86, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'),
  LOCAL_APPDATA && path.join(LOCAL_APPDATA, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'),
  LOCAL_APPDATA && path.join(LOCAL_APPDATA, 'Programs', 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'),
].filter(Boolean)

function firstExisting(paths) {
  return paths.find((target) => target && fs.existsSync(target)) || ''
}

function bravePath() {
  return firstExisting(BRAVE_PATHS)
}

// These are always on the Apps tab and cannot be removed. Keep them in sync with requires.txt.
function permanentApps() {
  return [
    { id: 'brave', name: 'Brave', target: bravePath(), permanent: true },
  ]
}

module.exports = { bravePath, permanentApps }
