'use strict'

const { shell } = require('electron')
const windowList = require('./windows')

const WAIT_MS = 15000
const FOCUS_WAIT_MS = 2000
const POLL_MS = 200

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

// Follow a launch without holding up the launcher. A slow-starting game still gets maximized
// when its window appears; only a foreground change in the first couple of seconds is treated
// as a window that was already open.
async function maximizeWhenReady(before, beforeFocused) {
  const deadline = Date.now() + WAIT_MS
  const focusDeadline = Date.now() + FOCUS_WAIT_MS
  let fallback = 0

  while (Date.now() < deadline) {
    let current
    try {
      current = await windowList.windows()
    } catch {
      return
    }

    const added = current.items.filter((item) => !before.has(String(item.hwnd)))
    if (added.length) {
      for (const item of added) await windowList.maximize(item.hwnd)
      return
    }

    if (Date.now() < focusDeadline) {
      if (!fallback) {
        const focused = Number(current.focusedWindow) || 0
        if (focused && focused !== beforeFocused) fallback = focused
      }
    } else if (fallback) {
      await windowList.maximize(fallback)
      return
    }
    await delay(POLL_MS)
  }

  if (fallback) await windowList.maximize(fallback)
}

// Launch through the shell, then maximize the window the app created. The watch continues in
// the background so a launcher click is not held up by an app or game that starts slowly.
async function launchMaximized(target) {
  let before = null
  let beforeFocused = 0
  try {
    const initial = await windowList.windows()
    before = new Set(initial.items.map((item) => String(item.hwnd)))
    beforeFocused = Number(initial.focusedWindow) || 0
  } catch {
    // Without a snapshot there is no safe way to identify a new window.
  }

  let failure
  try {
    failure = await shell.openPath(target)
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error) }
  }
  if (failure) return { ok: false, error: failure }

  if (before) maximizeWhenReady(before, beforeFocused).catch(() => {})
  return { ok: true }
}

module.exports = { launchMaximized }
