'use strict'

const fsp = require('node:fs/promises')
const path = require('node:path')
const { app } = require('electron')

// The pad's lights: a lightbar colour and a five-bit player dot pattern, where the bits are the
// dots left to right in front of the touchpad. 0x04 is the centre dot, the way one controller
// looks on a console.
const DEFAULTS = { colour: '#0000ff', pattern: 0x04 }

let cache = null

function filePath() {
  return path.join(app.getPath('userData'), 'leds.json')
}

// Anything missing or wrong falls back to the default, so a hand-edited file cannot leave the
// pad unlit.
function clean(input) {
  const colour = String((input && input.colour) || '').toLowerCase()
  const pattern = Number(input && input.pattern)
  return {
    colour: /^#[0-9a-f]{6}$/.test(colour) ? colour : DEFAULTS.colour,
    pattern: Number.isInteger(pattern) && pattern >= 0 && pattern <= 0x1f ? pattern : DEFAULTS.pattern,
  }
}

function cleanStore(input) {
  const store = { ...clean(input), profiles: {} }
  const profiles = input && input.profiles
  if (!profiles || typeof profiles !== 'object' || Array.isArray(profiles)) return store
  for (const [key, value] of Object.entries(profiles)) {
    if (key) store.profiles[String(key)] = clean(value)
  }
  return store
}

async function load() {
  if (cache) return cache
  try {
    cache = cleanStore(JSON.parse(await fsp.readFile(filePath(), 'utf8')))
  } catch {
    cache = cleanStore({})
  }
  return cache
}

// A controller profile stores the same two values as the global fallback. With no key (or an
// unknown one) the fallback is returned, so a newly connected pad still gets sensible lights.
async function get(key) {
  const store = await load()
  const profile = key ? store.profiles[String(key)] : null
  return clean(profile || store)
}

async function set(input, key) {
  const store = await load()
  const id = key ? String(key) : ''
  const next = clean({ ...(id ? store.profiles[id] : store), ...(input || {}) })
  if (id) store.profiles[id] = next
  else {
    store.colour = next.colour
    store.pattern = next.pattern
  }
  cache = store
  try {
    await fsp.mkdir(path.dirname(filePath()), { recursive: true })
    await fsp.writeFile(filePath(), `${JSON.stringify(store, null, 2)}\n`, 'utf8')
  } catch {
    // The choice still applies for this session even if it cannot be written.
  }
  return next
}

module.exports = { get, set, DEFAULTS }
