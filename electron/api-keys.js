'use strict'

// API credentials for the services NetShell uses, kept in the app's own profile as
// userData/api.json — never in the app folder, so they cannot be committed or shipped.
//
// Settings → API is the only editor. IGDB's pair is handed to the vendored core for box art; the
// other two are stored for the features that use them. Environment variables still win for IGDB, so
// a development run can keep its keys out of the profile.

const fs = require('node:fs')
const path = require('node:path')
const { app } = require('electron')

const SERVICES = {
  igdb: ['clientId', 'clientSecret'],
  realdebrid: ['token'],
  retroachievements: ['username', 'key'],
}

function filePath() {
  return path.join(app.getPath('userData'), 'api.json')
}

// Only the known services and fields, as trimmed strings: a hand-edited file cannot smuggle
// anything else into the store.
function clean(input) {
  const keys = {}
  for (const [service, fields] of Object.entries(SERVICES)) {
    const given = input && typeof input[service] === 'object' ? input[service] : {}
    keys[service] = {}
    for (const field of fields) {
      keys[service][field] = typeof given[field] === 'string' ? given[field].trim() : ''
    }
  }
  return keys
}

function get() {
  try {
    return clean(JSON.parse(fs.readFileSync(filePath(), 'utf8')))
  } catch {
    return clean(null)
  }
}

function set(input) {
  const keys = clean(input)
  try {
    fs.mkdirSync(path.dirname(filePath()), { recursive: true })
    fs.writeFileSync(filePath(), `${JSON.stringify(keys, null, 2)}\n`, 'utf8')
  } catch {
    return { ok: false, error: 'Those keys could not be saved.' }
  }
  return { ok: true, keys }
}

module.exports = { get, set }
