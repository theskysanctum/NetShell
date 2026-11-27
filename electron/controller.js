'use strict'

const gamepad = require('./gamepad')

// SDL3's START/MENU button, the same one GridShell uses for ToggleMenu. It is edge-triggered so
// holding the button opens the launcher once instead of flickering it every poll.
const START_BUTTON = 6
const POLL_MS = 50

let timer = null
let last = false

function start(options) {
  if (timer) return { running: true }
  const onStart = (options && options.onStart) || (() => {})
  const shouldHandle = (options && options.shouldHandle) || (() => true)
  timer = setInterval(() => {
    let sample = null
    try {
      sample = gamepad.read()
    } catch {
      sample = null
    }
    if (!sample) {
      last = false
      return
    }
    const pressed = Boolean(sample.buttons && sample.buttons[START_BUTTON])
    if (pressed && !last && shouldHandle()) onStart()
    last = pressed
  }, POLL_MS)
  return { running: true }
}

function stop() {
  if (timer) {
    clearInterval(timer)
    timer = null
  }
  last = false
}

module.exports = { start, stop }
