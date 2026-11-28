// NetShell's own windows draw the pointer themselves: the native pointer is hidden in these pages
// (theme.css) and the accent dot takes its place, breathing in step with the system cursor the rest
// of the desktop shows. Only the position is set from here; the dot's look lives in theme.css so it
// picks up the accent the theme already applies.
;(function () {
  const dot = document.createElement('div')
  dot.id = 'netshell-dot'
  dot.appendChild(document.createElement('i'))
  dot.style.display = 'none'

  // Text fields and links get the crossed dot, the shape their system cursors have.
  const CROSSED = 'input, textarea, select, [contenteditable], a, button, [role="button"]'

  function place(event) {
    dot.style.transform = `translate3d(${event.clientX}px, ${event.clientY}px, 0)`
    dot.style.display = 'block'
    dot.classList.toggle('is-crossed', Boolean(event.target instanceof Element && event.target.closest(CROSSED)))
    // The native pointer is only hidden from the moment the dot can stand in for it.
    document.documentElement.classList.add('netshell-pointer')
  }

  function away() {
    dot.style.display = 'none'
  }

  document.addEventListener('pointermove', place, { passive: true })
  document.addEventListener('pointerdown', place, { passive: true })
  // Past this window's edge the system cursor takes over, so the dot goes with the pointer. Losing
  // focus is not the pointer leaving: the dot would vanish over a window that still has the mouse
  // on it, and the native pointer is hidden here.
  document.addEventListener('pointerleave', away)

  document.body.appendChild(dot)
})()
