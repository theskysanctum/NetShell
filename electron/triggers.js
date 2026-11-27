'use strict'

const fsp = require('node:fs/promises')
const path = require('node:path')
const { app } = require('electron')

// DualSense trigger-motor presets. These are the static effects DS4Windows exposes: a fixed
// resistance, a pulse and a full-click stop. A real game normally owns these motors; NetShell uses
// the virtual Xbox pad, so on the desktop it can only offer a fixed effect.
const MODES = new Set(['off', 'rigid', 'pulse', 'fullClick'])
const DEFAULTS = { mode: 'off', strength: 60 }

let cache = null

function filePath() {
  return path.join(app.getPath('userData'), 'triggers.json')
}

// Anything missing or wrong falls back to the default, so a hand-edited file cannot leave the
// trigger motors in an unknown mode.
function clean(input) {
  const mode = input && MODES.has(input.mode) ? input.mode : DEFAULTS.mode
  const strength = Number(input && input.strength)
  return {
    mode,
    strength: Number.isFinite(strength) ? Math.max(0, Math.min(100, Math.round(strength))) : DEFAULTS.strength,
  }
}

async function load() {
  if (cache) return cache
  try {
    cache = clean(JSON.parse(await fsp.readFile(filePath(), 'utf8')))
  } catch {
    cache = { ...DEFAULTS }
  }
  return cache
}

async function get() {
  return { ...(await load()) }
}

async function set(input) {
  const next = clean({ ...(await load()), ...(input || {}) })
  cache = next
  try {
    await fsp.mkdir(path.dirname(filePath()), { recursive: true })
    await fsp.writeFile(filePath(), `${JSON.stringify(next, null, 2)}\n`, 'utf8')
  } catch {
    // The choice still applies for this session even if it cannot be written.
  }
  return next
}

module.exports = { get, set, DEFAULTS, MODES }
