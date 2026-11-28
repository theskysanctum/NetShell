'use strict'

// The one place every NetShell window gets its accent and font from. The surfaces themselves are
// black and grey; the accent is for selection, focus and the keyboard caret, the way NetShell uses
// it — and it arrives as six shades, so a button can be a gradient of the choice rather than a flat
// rectangle of it.
;(() => {
  const DEFAULT_ACCENT = '#f2f2f2'
  const DEFAULT_FONT = 'gaming'
  const SYSTEM_FALLBACK = '"Segoe UI Variable Display", "Segoe UI", system-ui, -apple-system, sans-serif'
  const ROBOTO = `"NetShell Roboto", ${SYSTEM_FALLBACK}`

  // The accents Settings → Theme offers: white, violet, teal, green, amber, rose. Every window reads
  // this list, so a colour added here shows up in the picker without a second copy anywhere.
  const ACCENTS = ['#f2f2f2', '#a78bfa', '#2dd4bf', '#4ade80', '#fbbf24', '#fb7185']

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

  // NetShell derives every other accent shade by multiplying the chosen color, rather than
  // layering it at partial opacity. 0.48 is its secondary/glow color, and 0.82-0.88 its outline.
  function shade(hex, factor) {
    const value = parts(hex) || WHITE
    return `rgb(${value.map((channel) => Math.round(channel * factor)).join(', ')})`
  }

  // The lighter half of the scale is mixed towards white instead, which keeps a dark accent's
  // lifted shades recognisably its own colour.
  function lift(hex, amount) {
    const value = parts(hex) || WHITE
    return toHex(value.map((channel) => channel + (255 - channel) * amount))
  }

  function luminance(hex) {
    const value = parts(hex)
    if (!value) return 1
    return (0.2126 * value[0] + 0.7152 * value[1] + 0.0722 * value[2]) / 255
  }

  function apply(prefs) {
    const input = prefs || {}
    const accent = parts(input.accent) ? String(input.accent).toLowerCase() : DEFAULT_ACCENT
    const dim = Number(input.dim)
    const font = Object.prototype.hasOwnProperty.call(FONT_STACKS, input.uiFont) ? input.uiFont : DEFAULT_FONT
    const root = document.documentElement
    const channels = parts(accent) || WHITE
    const secondary = channels.map((value) => Math.round(value * 0.48))

    root.style.setProperty('--accent', accent)
    root.style.setProperty('--accent-secondary', shade(accent, 0.48))
    root.style.setProperty('--accent-line', shade(accent, 0.85))
    root.style.setProperty('--accent-glow', `rgba(${secondary.join(', ')}, 0.85)`)
    root.style.setProperty('--accent-soft', `rgba(${rgb(channels)}, 0.14)`)
    // Text drawn on an accent fill: dark on light accents, light on dark ones.
    root.style.setProperty('--accent-ink', luminance(accent) > 0.55 ? '#0a0a0a' : '#f5f5f5')

    // Six shades of the one accent: three lifted with white, the accent itself, two sunk below it.
    root.style.setProperty('--shade-100', lift(accent, 0.82))
    root.style.setProperty('--shade-200', lift(accent, 0.62))
    root.style.setProperty('--shade-300', lift(accent, 0.36))
    root.style.setProperty('--shade-400', accent)
    root.style.setProperty('--shade-500', shade(accent, 0.7))
    root.style.setProperty('--shade-600', shade(accent, 0.45))

    root.style.setProperty('--font', FONT_STACKS[font])
    if (Number.isFinite(dim)) root.style.setProperty('--scrim', String(dim))
    return { accent, font }
  }

  window.NetShell = window.NetShell || {}
  window.NetShell.ACCENTS = ACCENTS
  window.NetShell.DEFAULT_ACCENT = DEFAULT_ACCENT
  window.NetShell.applyTheme = apply
  window.applyNetShellTheme = apply
})()
