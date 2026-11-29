'use strict'

const gamepad = require('./gamepad')

// SDL3's START/MENU button, the same one NetShell uses for ToggleMenu, and its Select/Back button.
// Both are edge-triggered, so a held button opens the launcher once and pressing the pair switches
// the controller pointer once, not on every poll.
const START_BUTTON = 6
const SELECT_BUTTON = 4
const POLL_MS = 50

let timer = null
let last = false

function start(options) {
  if (timer) return { running: true }
  const onStart = (options && options.onStart) || (() => {})
  const onInputToggle = (options && options.onInputToggle) || (() => {})
  const shouldHandle = (options && options.shouldHandle) || (() => true)
  const read = (options && options.sample) || (() => gamepad.read())
  timer = setInterval(() => {
    let sample = null
    try {
      sample = read()
    } catch {
      sample = null
    }
    if (!sample) {
      last = false
      return
    }
    const buttons = (sample && sample.buttons) || []
    const startPressed = Boolean(buttons[START_BUTTON])
    // Select+Start is the pointer's switch, so START with Select held must not also open the launcher.
    if (startPressed && Boolean(buttons[SELECT_BUTTON])) {
      if (!last) onInputToggle()
      last = true
      return
    }
    const pressed = startPressed && shouldHandle()
    if (pressed && !last) onStart()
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
