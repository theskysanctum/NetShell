'use strict'

// The one place every NetShell window gets its colours and font from. One picked palette colour makes
// the whole shell: the accent for selection, focus and the pointer; a deeper version of it as the
// secondary every gradient turns towards; and a near-black version as the backdrop. Each arrives as
// six shades, and the fills are a contrast-checked ramp of them so white text always reads.
;(() => {
  const DEFAULT_ACCENT = '#38bdf8'
  const DEFAULT_SECONDARY = '#747474'
  const DEFAULT_BACKDROP = '#000000'
  const DEFAULT_FONT = 'gaming'
  const SYSTEM_FALLBACK = '"Segoe UI Variable Display", "Segoe UI", system-ui, -apple-system, sans-serif'
  const ROBOTO = `"NetShell Roboto", ${SYSTEM_FALLBACK}`

  // The eighteen themes Settings → Theme offers. Each one is a single colour: it becomes the accent,
  // a deeper version of it becomes the secondary every gradient turns towards, and a near-black
  // version of it becomes the backdrop. None of them is white, and neither is any shade they expand
  // into, so the shell is always in colour.
  const PALETTES = [
    '#ff2d55',
    '#fb6fba',
    '#f43f5e',
    '#ff7849',
    '#f59e0b',
    '#eab308',
    '#a3e635',
    '#4ade80',
    '#10b981',
    '#2dd4bf',
    '#06b6d4',
    '#38bdf8',
    '#3b82f6',
    '#6366f1',
    '#8b5cf6',
    '#a855f7',
    '#d946ef',
    '#94a3b8',
  ]
  // NetShell's UiFontResolver, translated to CSS. Roboto remains an explicit fallback so a
  // missing glyph in another face lands on the default instead of tofu.
  const FONT_STACKS = {
    gaming: `"NetShell Exo 2", ${ROBOTO}`,
    roboto: ROBOTO,
    rajdhani: `"NetShell Rajdhani", ${ROBOTO}`,
    orbitron: `"NetShell Orbitron", ${ROBOTO}`,
  }

  const WHITE = [255, 255, 255]

  function parts(hex) {
    const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(hex || ''))
    return match ? [parseInt(match[1], 16), parseInt(match[2], 16), parseInt(match[3], 16)] : null
  }

  function rgb(rgbParts) {
    return rgbParts.map((value) => Math.round(Math.max(0, Math.min(255, value)))).join(', ')
  }

  function toHex(rgbParts) {
    return `#${rgbParts
      .map((value) => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, '0'))
      .join('')}`
  }

  // Until a secondary is picked it follows the accent the way it always has: the accent at 48%,
  // which is what the accent gradients were drawn with before the colour had its own control.
  function derivedSecondary(hex) {
    const value = parts(hex) || WHITE
    return toHex(value.map((channel) => channel * 0.48))
  }

  // NetShell derives every other shade by multiplying the chosen color, rather than layering it at
  // partial opacity. 0.48 is its secondary/glow color, and 0.82-0.88 its outline.
  function shade(hex, factor) {
    const value = parts(hex) || WHITE
    return `rgb(${value.map((channel) => Math.round(channel * factor)).join(', ')})`
  }

  // The lighter half of the scale is mixed towards white instead, which keeps a dark colour's
  // lifted shades recognisably its own colour.
  function lift(hex, amount) {
    const value = parts(hex) || WHITE
    return toHex(value.map((channel) => channel + (255 - channel) * amount))
  }

  // Six shades of one colour: three lighter, the colour itself, two sunk below it. The lighter ones
  // move the colour's own lightness instead of mixing in white — a theme never washes out to white.
  function toHsl(hex) {
    const [r, g, b] = (parts(hex) || WHITE).map((value) => value / 255)
    const max = Math.max(r, g, b)
    const min = Math.min(r, g, b)
    const l = (max + min) / 2
    if (max === min) return { h: 0, s: 0, l }
    const d = max - min
    const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    const h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) * 60 : max === g ? ((b - r) / d + 2) * 60 : ((r - g) / d + 4) * 60
    return { h, s, l }
  }

  function fromHsl(h, s, l) {
    const c = (1 - Math.abs(2 * l - 1)) * s
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
    const m = l - c / 2
    const base =
      h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]
    return toHex(base.map((value) => (value + m) * 255))
  }

  // 0.72 is the ceiling: the lightest shade of any theme is a strong tint of its colour, never white.
  const LIGHTEST = 0.72

  function shades(hex) {
    const { h, s, l } = toHsl(hex)
    const lighter = (share) => fromHsl(h, s, Math.min(LIGHTEST, Math.max(0.16, l + (LIGHTEST - l) * share)))
    return [lighter(1), lighter(0.66), lighter(0.33), String(hex).toLowerCase(), shade(hex, 0.7), shade(hex, 0.45)]
  }

  // White text has to stay readable on every fill, whatever palette is picked. A relative luminance of
  // 0.16 is about 5:1 against white, comfortably above the 4.5:1 the guidelines ask for.
  const FILL_LUMINANCE = 0.16

  function luminanceOf(rgbParts) {
    const channels = rgbParts.map((value) => {
      const channel = value / 255
      return channel <= 0.03928 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4)
    })
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
  }

  // The accent itself stays as bright as it was picked — it draws the pointer, the rings and the rules,
  // where no text sits. A fill is the same colour darkened only as far as white text needs, so a bright
  // palette keeps its identity instead of being replaced by a generic dark one.
  function fillColour(hex) {
    const { h, s, l } = toHsl(hex)
    let level = l
    while (level > 0.05 && luminanceOf(parts(fromHsl(h, s, level))) > FILL_LUMINANCE) level -= 0.01
    return fromHsl(h, s, level)
  }

  // A fill ramp that only ever gets darker from the brightest tone white text allows, so every stop of
  // a gradient fill is safe, not just its ends.
  function fillShades(hex) {
    const { h, s, l } = toHsl(fillColour(hex))
    return [0, 0.04, 0.08, 0.13, 0.19, 0.27].map((drop) => fromHsl(h, s, Math.max(0.04, l - drop)))
  }

  // A palette colour is the whole theme: itself, a deeper version for gradients, a near-black version
  // of the same hue for the surface.
  function paletteTheme(hex) {
    const { h, s, l } = toHsl(hex)
    return {
      accent: String(hex).toLowerCase(),
      secondary: fromHsl(h, s, Math.max(0.2, l - 0.18)),
      backdrop: fromHsl(h, Math.min(0.55, s * 0.8), 0.055),
    }
  }

  // Surfaces want a tighter ramp: a backdrop of black would otherwise start at near-white, and the
  // scrim would wash the launcher pale. These six stay close to the chosen colour, lightest first.
  function surfaceShades(hex) {
    return [lift(hex, 0.16), lift(hex, 0.1), lift(hex, 0.05), hex, shade(hex, 0.78), shade(hex, 0.55)]
  }

  function colour(value, fallback) {
    const hex = String(value || '').toLowerCase()
    return /^#[0-9a-f]{6}$/.test(hex) ? hex : fallback
  }

  function apply(prefs) {
    const input = prefs || {}
    // A picked palette wins over the three separate colours, which are still read for the settings
    // saved before the picker became eighteen swatches.
    const palette = colour(input.palette, '')
    const fromPalette = palette ? paletteTheme(palette) : null
    const accent = fromPalette ? fromPalette.accent : colour(input.accent, DEFAULT_ACCENT)
    const secondary = fromPalette ? fromPalette.secondary : colour(input.secondary, derivedSecondary(accent))
    const backdrop = fromPalette ? fromPalette.backdrop : colour(input.backdrop, DEFAULT_BACKDROP)
    const dim = Number(input.dim)
    const font = Object.prototype.hasOwnProperty.call(FONT_STACKS, input.uiFont) ? input.uiFont : DEFAULT_FONT
    const root = document.documentElement
    const channels = parts(accent) || WHITE
    const secondaryChannels = parts(secondary) || WHITE

    root.style.setProperty('--accent', accent)
    // The secondary is its own colour now, not a darkened copy of the accent: it is what the
    // gradients turn towards and what the glow is drawn from.
    root.style.setProperty('--accent-secondary', secondary)
    root.style.setProperty('--accent-line', shade(accent, 0.85))
    root.style.setProperty('--accent-glow', `rgba(${rgb(secondaryChannels)}, 0.85)`)
    root.style.setProperty('--accent-soft', `rgba(${rgb(channels)}, 0.14)`)
    // NetShell's text is white everywhere, on a fill as much as on the chrome.
    root.style.setProperty('--accent-ink', '#ffffff')

    // Each of the three colours keeps its own six-shade scale. The backdrop's shades also carry
    // their channels, because the scrim is drawn from them at the opacity --scrim sets.
    const accentShades = shades(accent)
    const secondaryShades = shades(secondary)
    const backdropShades = surfaceShades(backdrop)
    accentShades.forEach((value, index) => root.style.setProperty(`--shade-${(index + 1) * 100}`, value))
    backdropShades.forEach((value, index) => {
      root.style.setProperty(`--backdrop-${(index + 1) * 100}`, value)
      root.style.setProperty(`--backdrop-${(index + 1) * 100}-rgb`, rgb(parts(value) || [0, 0, 0]))
    })
    root.style.setProperty('--backdrop', backdrop)
    root.style.setProperty('--backdrop-rgb', rgb(parts(backdrop) || [0, 0, 0]))

    // All eighteen swatches blended into one band: the accent's six, then the secondary's six, then
    // the backdrop's six. Every shell gradient is drawn from this band, so the shell runs through
    // every colour the theme offers rather than two of them.
    const band = [...accentShades, ...secondaryShades, ...backdropShades]
    const stops = band
      .map((value, index) => `${value} ${Math.round((index / (band.length - 1)) * 100)}%`)
      .join(', ')
    root.style.setProperty('--blend', `linear-gradient(150deg, ${stops})`)
    root.style.setProperty('--blend-reverse', `linear-gradient(330deg, ${stops})`)
    // Filled buttons and tabs — everything white text sits on — use the contrast-safe ramp of the
    // accent and the secondary, so every stop of the gradient is readable rather than only its ends.
    root.style.setProperty('--accent-fill', fillColour(accent))
    const fillStops = [...fillShades(accent), ...fillShades(secondary)]
      .map((value, index, list) => `${value} ${Math.round((index / (list.length - 1)) * 100)}%`)
      .join(', ')
    root.style.setProperty('--blend-fill', `linear-gradient(150deg, ${fillStops})`)
    root.style.setProperty('--blend-fill-reverse', `linear-gradient(330deg, ${fillStops})`)
    root.style.setProperty('--blend-ring', `conic-gradient(from var(--tile-angle), ${stops})`)
    root.style.setProperty('--blend-rule', `linear-gradient(90deg, transparent, ${stops}, transparent)`)

    // The backdrop surface: its six shades as one gradient rather than a flat colour, used where a
    // panel sits over the desktop (the settings sheet). Near-opaque so text keeps its contrast.
    const panel = backdropShades
      .map((value, index) => `rgba(${rgb(parts(value) || [0, 0, 0])}, ${index < 3 ? 0.94 : 0.97})`)
      .join(', ')
    root.style.setProperty('--backdrop-panel', `linear-gradient(150deg, ${panel})`)

    root.style.setProperty('--font', FONT_STACKS[font])
    if (Number.isFinite(dim)) root.style.setProperty('--scrim', String(dim))
    return { accent, secondary, backdrop, font }
  }

  window.NetShell = window.NetShell || {}
  window.NetShell.PALETTES = PALETTES
  window.NetShell.DEFAULT_ACCENT = DEFAULT_ACCENT
  window.NetShell.DEFAULT_SECONDARY = DEFAULT_SECONDARY
  window.NetShell.DEFAULT_BACKDROP = DEFAULT_BACKDROP
  window.NetShell.applyTheme = apply
  window.applyNetShellTheme = apply
})()
