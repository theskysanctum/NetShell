'use strict'

// NetShell's pointer, system-wide: an accent dot that breathes inside a turning black-and-white
// ring. Windows draws the pointer itself, so the dot is a real system cursor — an animated .ani
// built from the chosen accent (see cursor-format.js) and handed to SetSystemCursor by the window
// helper. Only the standard arrow is replaced unless the user asks for the text and link cursors to
// be replaced too; a dot over an I-beam costs more than it gains.
//
// The helper puts the user's own cursor back when it exits, so not even a killed NetShell leaves the
// dot behind for the session. The size and motion are part of the file, so a display or accessibility
// change rebuilds it instead of leaving Windows to stretch a 32px frame.

const fs = require('node:fs')
const path = require('node:path')
const { app } = require('electron')
const format = require('./cursor-format')
const windowList = require('./windows')

let applied = null // { key, accent, options, files }

// The arrow keeps the plain dot; text and links get the dot with a line through it.
const SHAPES = [
  { name: 'netshell-pointer.ani', shape: 'dot' },
  { name: 'netshell-pointer-text.ani', shape: 'crossed' },
  { name: 'netshell-pointer-hand.ani', shape: 'crossed' },
]

function folder() {
  return path.join(app.getPath('userData'), 'cursor')
}

function normalise(options = {}) {
  const size = Number(options.size)
  const motion = String(options.motion || '')
  const shapes = String(options.shapes || '')
  return {
    size: [32, 48, 64].includes(size) ? size : 32,
    motion: ['spin', 'slow', 'still'].includes(motion) ? motion : 'spin',
    shapes: shapes === 'arrow' ? 'arrow' : 'all',
  }
}

// The frames are a few milliseconds of pixel work, so they are only drawn again when the accent,
// size, motion or shape set changes.
async function apply(accent, options = {}) {
  const next = normalise(options)
  const colour = String(accent || '').toLowerCase()
  const key = `${colour}|${next.size}|${next.motion}|${next.shapes}`
  if (applied && applied.key === key) return { ok: true }

  // Changing from the full set to the arrow alone has to put text and links back as well, and the
  // helper has one call that restores them all. A brief native cursor while the new files are
  // written is better than a stale crossed dot left on a link.
  if (applied) await restore()

  const chosen = next.shapes === 'arrow' ? SHAPES.slice(0, 1) : SHAPES
  const files = chosen.map((entry) => path.join(folder(), entry.name))
  try {
    fs.mkdirSync(folder(), { recursive: true })
    chosen.forEach((entry, index) => {
      fs.writeFileSync(files[index], format.build(colour, entry.shape, next))
    })
  } catch (error) {
    return { ok: false, error: `could not write the pointer: ${error.message}` }
  }
  const result = await windowList.systemCursor(files)
  if (result.ok) applied = { key, accent: colour, options: next, files }
  return result
}

// The user's own cursor comes back.
function restore() {
  applied = null
  return windowList.systemCursor(null)
}

// Startup: a pointer left behind by a NetShell that was killed is put back first, so a restart never
// mistakes the leftover dot for the desktop's own cursor and adopts it as the thing to restore.
async function start(accent, options) {
  try {
    await restore()
  } catch {
    // A desktop pointer that could not be put back now must not keep the dot from going on.
  }
  return apply(accent, options)
}

// A display, DPI or cursor-size change can make Windows forget the custom cursor. The files are
// already on disk, but rebuilding them is cheap and guarantees the selected size is the one drawn.
async function reapply() {
  if (!applied) return { ok: false, error: 'the pointer has not been applied' }
  const { accent, options } = applied
  applied = null
  return apply(accent, options)
}

function status() {
  return {
    applied: Boolean(applied),
    size: applied ? applied.options.size : 0,
    motion: applied ? applied.options.motion : '',
    shapes: applied ? applied.options.shapes : '',
  }
}

module.exports = { apply, restore, start, reapply, status }
