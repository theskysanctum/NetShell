'use strict'

// The one place every NetShell window gets its accent and font from. The surfaces themselves are
// black; the accent is only for selection, focus and the keyboard caret, the way GridShell uses it.
;(() => {
  const DEFAULT_ACCENT = '#f2f2f2'
  const DEFAULT_FONT = 'gaming'
  const SYSTEM_FALLBACK = '"Segoe UI Variable Display", "Segoe UI", system-ui, -apple-system, sans-serif'
  const ROBOTO = `"NetShell Roboto", ${SYSTEM_FALLBACK}`

  // GridShell's UiFontResolver, translated to CSS. Roboto remains an explicit fallback so a
  // missing glyph in another face lands on the default instead of tofu.
  const FONT_STACKS = {
    gaming: `"NetShell Exo 2", ${ROBOTO}`,
    roboto: ROBOTO,
    rajdhani: `"NetShell Rajdhani", ${ROBOTO}`,
    orbitron: `"NetShell Orbitron", ${ROBOTO}`,
  }

  function parts(hex) {
    const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(hex || ''))
    return match ? [parseInt(match[1], 16), parseInt(match[2], 16), parseInt(match[3], 16)] : null
  }

  // GridShell derives every other accent shade by multiplying the chosen color, rather than
  // layering it at partial opacity. 0.48 is its secondary/glow color, and 0.82-0.88 its outline.
  function shade(hex, factor) {
    const rgb = parts(hex) || [255, 255, 255]
    return `rgb(${rgb.map((value) => Math.round(value * factor)).join(', ')})`
  }

  function luminance(hex) {
    const rgb = parts(hex)
    if (!rgb) return 1
    return (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255
  }

  window.applyNetShellTheme = (prefs) => {
    const input = prefs || {}
    const accent = parts(input.accent) ? String(input.accent).toLowerCase() : DEFAULT_ACCENT
    const dim = Number(input.dim)
    const font = Object.prototype.hasOwnProperty.call(FONT_STACKS, input.uiFont) ? input.uiFont : DEFAULT_FONT
    const root = document.documentElement
    const rgb = parts(accent) || [255, 255, 255]
    const secondary = rgb.map((value) => Math.round(value * 0.48))
    root.style.setProperty('--accent', accent)
    root.style.setProperty('--accent-secondary', shade(accent, 0.48))
    root.style.setProperty('--accent-line', shade(accent, 0.85))
    root.style.setProperty('--accent-glow', `rgba(${secondary.join(', ')}, 0.85)`)
    // Text drawn on an accent fill: dark on light accents, light on dark ones.
    root.style.setProperty('--accent-ink', luminance(accent) > 0.55 ? '#0a0a0a' : '#f5f5f5')
    root.style.setProperty('--font', FONT_STACKS[font])
    if (Number.isFinite(dim)) root.style.setProperty('--scrim', String(dim))
  }
})()
