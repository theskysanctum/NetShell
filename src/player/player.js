'use strict'

// The Media Center's player: one film, the pad's few controls, and nothing else on screen.

const api = window.player
const film = document.getElementById('film')
const band = document.getElementById('band')
const noteEl = document.getElementById('note')
const nameEl = document.getElementById('name')
const timeEl = document.getElementById('time')
const fillEl = document.getElementById('fill')

const HINT = 'A play or pause · ← → ten seconds · ↑ ↓ volume · B close'
const FADE_MS = 2600

let fadeTimer = 0
let noteTimer = 0

function showBand(message) {
  band.classList.add('on')
  if (message) {
    noteEl.textContent = message
    noteEl.classList.add('on')
    clearTimeout(noteTimer)
    noteTimer = setTimeout(() => noteEl.classList.remove('on'), FADE_MS)
  }
  clearTimeout(fadeTimer)
  fadeTimer = setTimeout(() => band.classList.remove('on'), FADE_MS)
}

function clock(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '--:--'
  const total = Math.floor(seconds)
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const secs = total % 60
  const pad = (value) => String(value).padStart(2, '0')
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(secs)}` : `${minutes}:${pad(secs)}`
}

function paint() {
  const length = film.duration
  const at = film.currentTime
  timeEl.textContent = Number.isFinite(length) ? `${clock(at)} / ${clock(length)}` : clock(at)
  fillEl.style.width = Number.isFinite(length) && length > 0 ? `${Math.min(100, (at / length) * 100)}%` : '0%'
}

function open(file) {
  // The library's rule names the film, so the plate and the player say the same words.
  nameEl.textContent = window.MediaTitle.titleOf(file)
  film.src = `file:///${file.replace(/\\/g, '/').replace(/^\/+/, '')}`
  film.volume = 1
  film.play().catch(() => {
    // A codec the window cannot play is said plainly rather than left as a black screen.
    showBand('This file cannot be played here.')
  })
  paint()
  showBand(HINT)
}

function toggle() {
  if (film.paused) {
    film.play().catch(() => showBand('This file cannot be played here.'))
    showBand(HINT)
  } else {
    film.pause()
    showBand(HINT)
  }
}

function seek(seconds) {
  if (!Number.isFinite(film.duration)) return
  film.currentTime = Math.max(0, Math.min(film.duration, film.currentTime + seconds))
  paint()
  showBand(`${seconds > 0 ? 'Forward' : 'Back'} ${Math.abs(seconds)}s · ${clock(film.currentTime)}`)
}

function volume(delta) {
  film.volume = Math.max(0, Math.min(1, Math.round((film.volume + delta) * 10) / 10))
  showBand(`Volume ${Math.round(film.volume * 100)}%`)
}

if (api) {
  api.onOpen((file) => open(file))
  api.onAction((action) => {
    if (action === 'toggle') toggle()
    else if (action === 'seek-back') seek(-10)
    else if (action === 'seek-forward') seek(10)
    else if (action === 'volume-up') volume(0.1)
    else if (action === 'volume-down') volume(-0.1)
  })
}

film.addEventListener('timeupdate', paint)
film.addEventListener('loadedmetadata', paint)
film.addEventListener('play', () => showBand(''))
film.addEventListener('pause', () => showBand('Paused'))
film.addEventListener('ended', () => showBand('The end'))
// A click on the picture is the same as A, so a mouse can drive it too.
film.addEventListener('click', toggle)
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') api.close()
  else if (event.key === ' ') toggle()
  else if (event.key === 'ArrowLeft') seek(-10)
  else if (event.key === 'ArrowRight') seek(10)
})

if (window.applyNetShellTheme) {
  if (api && typeof api.prefs === 'function') {
    api.prefs()
      .then((prefs) => window.applyNetShellTheme(prefs || {}))
      .catch(() => {})
  }
}

showBand(HINT)
