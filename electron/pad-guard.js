'use strict'

// A PC game NetShell starts can be guarded for as long as it runs: while one of its windows is open
// the bridge's virtual pad stays unplugged and the pointer mapping stands aside, the way both do for
// NetShell Play and the emulators.
//
// The game is held by the program it runs, not by whatever opens next. A tile's target is resolved
// to the program behind it — a shortcut's own target for a .lnk — and only windows running an
// executable of that name are held, so a message box, a store, or anything else that opens in the
// same few seconds is left alone. The name rather than the whole path is what counts, because a
// Windows app can be started by a stub that hands off to its packaged copy.

const path = require('node:path')
const { execFile } = require('node:child_process')
const { promisify } = require('node:util')

const windowList = require('./windows')

const run = promisify(execFile)

const ARM_MS = 20000 // how long a launch is watched for the game's first window

const holds = new Map() // hwnd -> the game's name, one entry per window the game has open
let pending = null // { label, image, expiresAt }

// The executable name a target resolves to, or '' when there is none to hold: anything but an .exe
// or a shortcut to one is left unguarded rather than guessed at.
async function programName(target) {
  const file = String(target || '')
  if (/\.exe$/i.test(file)) return path.win32.basename(file)
  if (!/\.lnk$/i.test(file)) return ''

  try {
    const { stdout } = await run(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        `(New-Object -ComObject WScript.Shell).CreateShortcut('${file.replace(/'/g, "''")}').TargetPath`,
      ],
      { windowsHide: true, timeout: 5000 },
    )
    const resolved = String(stdout || '').trim()
    return /\.exe$/i.test(resolved) ? path.win32.basename(resolved) : ''
  } catch {
    return ''
  }
}

/**
 * Starts watching for a game's windows. Called before the game is started, so its very first window
 * is already inside the watch; a target with no executable behind it leaves the guard off, which is
 * the same as the game never asking for it.
 */
async function arm(label, target) {
  const name = await programName(target)
  pending = name
    ? { label: String(label || ''), image: name.toLowerCase(), expiresAt: Date.now() + ARM_MS }
    : null
}

/** The launch failed, so there is no game to watch for. */
function cancel() {
  pending = null
}

/** One look at the window list, from the pad watch: forget closed windows and hold the game's. */
function observe(items) {
  const list = Array.isArray(items) ? items : []
  const open = new Set(list.map((item) => String(item.hwnd)))
  for (const hwnd of [...holds.keys()]) if (!open.has(hwnd)) holds.delete(hwnd)

  if (!pending) return
  if (Date.now() > pending.expiresAt) {
    pending = null
    return
  }

  for (const item of list) {
    const exe = path.win32.basename(String(item.exe || '')).toLowerCase()
    if (exe && exe === pending.image) holds.set(String(item.hwnd), pending.label)
  }
}

/** Whether this window belongs to a guarded game. */
function matches(item) {
  return holds.has(String(item && item.hwnd))
}

module.exports = { arm, cancel, observe, matches }
