'use strict'

const fsp = require('node:fs/promises')
const path = require('node:path')
const { app } = require('electron')

// The launcher's own look: its UI font, the accent colour used for selection and buttons, how
// much the overlay dims the desktop behind it, and the launcher button's NetShell-style glyph or
// custom image. They are saved next to the other NetShell stores.
const DEFAULTS = {
  uiFont: 'gaming',
  // Kiosk mode leaves NetShell with no way out of its own menus: the power menu drops Exit NetShell
  // and the quit action refuses. Everything else stays usable, and Settings can turn it back off.
  kiosk: false,
  // The picked theme colour. When it is set it makes all three colours at once (see src/theme.js);
  // empty means the separate accent/secondary/backdrop saved before the picker existed.
  palette: '',
  accent: '#38bdf8',
  // The theme's other two colours: the secondary gradients turn towards, and the backdrop the grid
  // floats over. An empty secondary means "follow the accent", which is how the gradients were drawn
  // before the colour had its own control; the backdrop is black unless picked in Settings → Theme.
  secondary: '',
  backdrop: '#000000',
  // 90% opaque, the darkest this setting goes: the desktop still reads through the grid, and the
  // floor of 60% keeps the tiles legible over whatever is behind them.
  dim: 0.9,
  startIcon: 'grid_view',
  startIconImage: '',
  startIconImageName: '',
}

// NetShell's UiFontChoice: Gaming = Exo 2, Default = Roboto, plus Rajdhani and Orbitron.
// Existing 'default' and 'custom' values become the gaming default when read.
const UI_FONTS = new Set(['gaming', 'roboto', 'rajdhani', 'orbitron'])
// NetShell's curated gallery: Apps, Grid and Dashboard (e5c3, e9b0, e871).
const START_ICONS = new Set(['apps', 'grid_view', 'dashboard'])
const MAX_ICON_CHARS = 400000

let cache = null
// Preference writes are serialized: a fast accent/font/dim sequence must merge into the latest
// saved values instead of two calls both starting from the same older object.
let writeQueue = Promise.resolve()

function filePath() {
  return path.join(app.getPath('userData'), 'settings.json')
}

function clean(input) {
  const uiFont = String((input && input.uiFont) || '')
  const accent = String((input && input.accent) || '').toLowerCase()
  const palette = String((input && input.palette) || '').toLowerCase()
  const secondary = String((input && input.secondary) || '').toLowerCase()
  const backdrop = String((input && input.backdrop) || '').toLowerCase()
  const dim = Number(input && input.dim)
  const startIcon = String((input && input.startIcon) || '')
  const image = String((input && input.startIconImage) || '')
  const startIconImage =
    /^data:image\/(?:png|jpeg|webp|gif);base64,/i.test(image) && image.length <= MAX_ICON_CHARS ? image : ''
  return {
    kiosk: Boolean(input && input.kiosk),
    uiFont: UI_FONTS.has(uiFont) ? uiFont : DEFAULTS.uiFont,
    palette: /^#[0-9a-f]{6}$/.test(palette) ? palette : '',
    accent: /^#[0-9a-f]{6}$/.test(accent) ? accent : DEFAULTS.accent,
    secondary: /^#[0-9a-f]{6}$/.test(secondary) ? secondary : '',
    backdrop: /^#[0-9a-f]{6}$/.test(backdrop) ? backdrop : DEFAULTS.backdrop,
    dim: Number.isFinite(dim) ? Math.max(0.6, Math.min(0.9, Math.round(dim * 100) / 100)) : DEFAULTS.dim,
    startIcon: START_ICONS.has(startIcon) ? startIcon : DEFAULTS.startIcon,
    startIconImage,
    startIconImageName: startIconImage ? String((input && input.startIconImageName) || '').slice(0, 120) : '',
  }
}

async function get() {
  if (cache) return cache
  try {
    cache = clean(JSON.parse(await fsp.readFile(filePath(), 'utf8')))
  } catch {
    cache = { ...DEFAULTS }
  }
  return cache
}

function set(input) {
  const run = writeQueue.then(async () => {
    const next = clean({ ...(await get()), ...input })
    cache = next
    try {
      await fsp.mkdir(path.dirname(filePath()), { recursive: true })
      await fsp.writeFile(filePath(), `${JSON.stringify(next, null, 2)}\n`, 'utf8')
    } catch {
      // The choice still applies for this session even if it cannot be written.
    }
    return next
  })
  // Keep the queue usable after a failed read/write while still returning that failure to the caller.
  writeQueue = run.catch(() => {})
  return run
}

module.exports = { get, set, DEFAULTS }
