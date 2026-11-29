'use strict'

// Parental controls for the Games tab's X-rated section. Two things are kept: a PIN, and whether the
// section is hidden from the Games tab. The section is only there at all once a PIN has been set, so
// a PC where nobody has set one has no way into those stores; the switch then keeps it away while the
// PIN stays in use. Only a salted scrypt hash of the PIN is written, so the file cannot be read to
// learn it, and changing the PIN, moving the switch or removing the PIN all need it.

const crypto = require('node:crypto')
const fsp = require('node:fs/promises')
const path = require('node:path')
const { app } = require('electron')

const EMPTY = { pinSet: false, salt: '', hash: '', hidden: false }
const PIN = /^\d{4,8}$/

let cache = null
// Saves are serialized, so two quick clicks cannot both start from the same older state.
let writeQueue = Promise.resolve()

function filePath() {
  return path.join(app.getPath('userData'), 'parental.json')
}

function clean(input) {
  const salt = String((input && input.salt) || '')
  const hash = String((input && input.hash) || '')
  // A PIN needs both halves of the hash; without one there is no section to hide either.
  const pinSet = Boolean(salt && hash)
  // Files written when the PIN and the switch were one setting said `enabled`; that was the switch.
  const wanted = input && input.hidden !== undefined ? input.hidden : input && input.enabled
  return { pinSet, salt: pinSet ? salt : '', hash: pinSet ? hash : '', hidden: pinSet ? Boolean(wanted) : false }
}

async function read() {
  if (cache) return cache
  try {
    cache = clean(JSON.parse(await fsp.readFile(filePath(), 'utf8')))
  } catch {
    cache = { ...EMPTY }
  }
  return cache
}

function write(next) {
  const run = writeQueue.then(async () => {
    cache = next
    try {
      await fsp.mkdir(path.dirname(filePath()), { recursive: true })
      await fsp.writeFile(filePath(), `${JSON.stringify(next, null, 2)}\n`, 'utf8')
    } catch {
      // The choice still applies for this session even if it cannot be written.
    }
    return next
  })
  writeQueue = run.catch(() => {})
  return run
}

function hashPin(pin, salt) {
  return crypto.scryptSync(pin, salt, 32).toString('hex')
}

/** Whether the digits match the saved PIN. The PIN itself is not saved, so this is the only check. */
function matches(saved, pin) {
  if (!saved.pinSet) return true
  const candidate = Buffer.from(hashPin(pin, saved.salt), 'hex')
  const known = Buffer.from(saved.hash, 'hex')
  return known.length === candidate.length && crypto.timingSafeEqual(known, candidate)
}

/** What the pane and the Games tab ask about: whether a PIN is set, and whether the section is hidden. */
async function state() {
  const saved = await read()
  return { pinSet: saved.pinSet, hidden: saved.hidden }
}

/**
 * The pane's one action: set or change the PIN, move the switch, or remove the PIN. With no PIN set,
 * the digits in the PIN field become the new one. With a PIN set, that field is the current PIN and
 * every change needs it, so neither the switch nor the PIN can be moved without it.
 */
async function save(input = {}) {
  const saved = await read()
  const pin = String(input.pin || '').trim()
  const next = String(input.newPin || '').trim()

  if (saved.pinSet && !matches(saved, pin)) return { ok: false, error: 'That PIN is not right.' }

  // Removing the PIN takes the X-rated section away with it, which is where no PIN leaves it.
  if (input.remove === true) {
    await write({ ...EMPTY })
    return { ok: true, state: await state() }
  }

  const chosen = saved.pinSet ? next : pin
  if (!saved.pinSet && !chosen) return { ok: false, error: 'Choose a PIN of 4 to 8 digits.' }
  if (chosen && !PIN.test(chosen)) return { ok: false, error: 'A PIN is 4 to 8 digits.' }

  const salt = chosen ? crypto.randomBytes(16).toString('hex') : saved.salt
  const hash = chosen ? hashPin(chosen, salt) : saved.hash
  await write(clean({ pinSet: true, salt, hash, hidden: Boolean(input.hidden) }))
  return { ok: true, state: await state() }
}

module.exports = { state, save, filePath }
