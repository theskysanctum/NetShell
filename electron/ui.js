'use strict'

const { screen } = require('electron')

// NetShell is used as a living-room shell as often as a desktop one. The short side of the work
// area drives the window sizes so a 720p display gets the same readable proportions as a 4K one,
// and a rotated display gets the same treatment as the landscape version.
const SHORT_SIDE = 900
const MIN_SCALE = 1
const MAX_SCALE = 2.4

function metrics(display) {
  const target = display || screen.getPrimaryDisplay()
  const area = target.workArea
  const shortSide = Math.max(1, Math.min(area.width, area.height))
  const scale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, shortSide / SHORT_SIDE))
  return {
    scale,
    area,
    portrait: area.height > area.width,
  }
}

function px(value, display) {
  return Math.round(Number(value || 0) * metrics(display).scale)
}

module.exports = { metrics, px, SHORT_SIDE, MIN_SCALE, MAX_SCALE }
