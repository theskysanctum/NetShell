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
let reported = 0

// What the film is doing, handed to the main process so the phone's media remote can show it: the
// title comes from the file there, so only the playing state travels.
function report() {
  if (!api || typeof api.state !== 'function') return
  const now = Date.now()
  if (now - reported < 900) return
  reported = now
  api.state({ playing: !film.paused && !film.ended, ended: film.ended })
}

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

// Starts the film, saying plainly what happened when the webview refuses: a blocked autoplay is a
// press of A away, while a codec the window cannot play is named as such.
function playFilm() {
  const attempt = film.play()
  if (!attempt || typeof attempt.catch !== 'function') return
  attempt.catch((error) => {
    if (error && error.name === 'NotAllowedError') {
      showBand('Press A or click the picture to play.')
      report()
    } else {
      showBand('This file cannot be played here.')
    }
  })
}

// info comes from the Go player state: the title, the file path and the local stream URL. The
// stream URL carries a one-use token, so the page never sees the file's folder.
function open(info) {
  const data = info && typeof info === 'object' ? info : {}
  const src = String(data.src || '')
  if (!src) return
  const fallbackTitle = data.file && window.MediaTitle ? window.MediaTitle.titleOf(data.file) : ''
  nameEl.textContent = String(data.title || fallbackTitle || 'Film')
  film.volume = 1
  if (film.getAttribute('src') === src) {
    // The same film was asked for again: start it from the top.
    film.currentTime = 0
    playFilm()
    paint()
    showBand(HINT)
    reported = 0
    report()
    return
  }
  film.src = src
  playFilm()
  paint()
  showBand(HINT)
  reported = 0
  report()
}

function toggle() {
  if (film.paused) {
    playFilm()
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
  api.onOpen((info) => open(info))
  api.onAction((action) => {
    if (action === 'toggle') toggle()
    else if (action === 'seek-back') seek(-10)
    else if (action === 'seek-forward') seek(10)
    else if (action === 'volume-up') volume(0.1)
    else if (action === 'volume-down') volume(-0.1)
  })
}

film.addEventListener('timeupdate', () => {
  paint()
  report()
})
film.addEventListener('loadedmetadata', () => {
  paint()
  reported = 0
  report()
})
film.addEventListener('play', () => {
  showBand('')
  reported = 0
  report()
})
film.addEventListener('pause', () => {
  showBand('Paused')
  report()
})
film.addEventListener('ended', () => {
  showBand('The end')
  report()
})
// A click on the picture is the same as A, so a mouse can drive it too.
film.addEventListener('click', toggle)
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    if (api) api.close()
  } else if (event.key === ' ') {
    event.preventDefault()
    toggle()
  } else if (event.key === 'ArrowLeft') seek(-10)
  else if (event.key === 'ArrowRight') seek(10)
  else if (event.key === 'ArrowUp') {
    event.preventDefault()
    volume(0.1)
  } else if (event.key === 'ArrowDown') {
    event.preventDefault()
    volume(-0.1)
  }
})

if (window.applyNetStarTheme) {
  if (api && typeof api.prefs === 'function') {
    api.prefs()
      .then((prefs) => window.applyNetStarTheme(prefs || {}))
      .catch(() => {})
  }
}

showBand(HINT)
