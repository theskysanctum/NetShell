'use strict'

// NetShell's pointer, system-wide: an accent dot that breathes. Windows draws the pointer itself,
// so the dot is a real system cursor — an animated .ani built from the chosen accent (see
// cursor-format.js) and handed to SetSystemCursor by the window helper. Only the standard arrow is
// replaced: the I-beam over text and the hand over links keep their shapes, because a dot there
// costs more than it gains. The helper puts the user's own cursor back when it exits, so not even a
// killed NetShell leaves the dot behind for the session.

const fs = require('node:fs')
const path = require('node:path')
const { app } = require('electron')
const format = require('./cursor-format')
const windowList = require('./windows')

let applied = null // { accent, files }
// Set while a pad-driven screen — Play, or a game — is in front and the pointer is drawn as nothing.
let hidden = false

// The arrow keeps the plain dot; text and links get the dot with a line through it.
const SHAPES = [
  { name: 'netshell-pointer.ani', shape: 'dot' },
  { name: 'netshell-pointer-text.ani', shape: 'crossed' },
  { name: 'netshell-pointer-hand.ani', shape: 'crossed' },
]

function folder() {
  return path.join(app.getPath('userData'), 'cursor')
}

// The frames are a few milliseconds of pixel work, so they are only drawn again when the accent
// changes.
async function apply(accent) {
  const key = String(accent || '').toLowerCase()
  if (applied && applied.accent === key) return { ok: true }
  // A screen that is hiding the pointer keeps hiding it: the accent is remembered for the way back.
  if (hidden) {
    applied = { accent: key, files: [] }
    return { ok: true }
  }
  const files = SHAPES.map((entry) => path.join(folder(), entry.name))
  try {
    fs.mkdirSync(folder(), { recursive: true })
    SHAPES.forEach((entry, i) => fs.writeFileSync(files[i], format.build(key, entry.shape)))
  } catch (error) {
    return { ok: false, error: `could not write the pointer: ${error.message}` }
  }
  const result = await windowList.systemCursor(files)
  if (result.ok) applied = { accent: key, files }
  return result
}

// The user's own cursor comes back.
function restore() {
  applied = null
  hidden = false
  return windowList.systemCursor(null)
}

/**
 * Draws no pointer at all, for a pad-driven screen.
 *
 * Play and a running game are operated from the pad, and a cursor parked on the picture is the one
 * thing on it the pad cannot move. All three shapes are replaced with a cursor that draws nothing,
 * through the same helper call that draws the dot, so the way back is the same call too.
 */
async function hide() {
  if (hidden) return { ok: true }
  const file = path.join(folder(), 'netshell-pointer-blank.cur')
  try {
    fs.mkdirSync(folder(), { recursive: true })
    fs.writeFileSync(file, format.build('', 'blank'))
  } catch (error) {
    return { ok: false, error: `could not write the blank pointer: ${error.message}` }
  }
  try {
    const result = await windowList.systemCursor([file, file, file])
    if (result.ok) hidden = true
    return result
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error) }
  }
}

/** The dot comes back, drawn again from the accent that was last applied. */
async function show() {
  if (!hidden) return { ok: true }
  const accent = (applied && applied.accent) || ''
  hidden = false
  applied = null // the pointers are the blank one now, so the frames have to be handed back
  try {
    return await apply(accent)
  } catch (error) {
    // Never leave the desktop without a pointer because the swap failed on the way back.
    hidden = false
    return { ok: false, error: String((error && error.message) || error) }
  }
}

// Startup: a pointer left behind by a NetShell that was killed is put back first, so a restart never
// mistakes the leftover dot for the desktop's own cursor and adopts it as the thing to restore.
async function start(accent) {
  try {
    await restore()
  } catch {
    // A desktop pointer that could not be put back now must not keep the dot from going on.
  }
  return apply(accent)
}

module.exports = { apply, restore, start, hide, show }
