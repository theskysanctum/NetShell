'use strict'

const path = require('node:path')
const { spawn } = require('node:child_process')
const { app, nativeImage } = require('electron')

// A website's own icon, kept as a data URL so it can be drawn inside NetShell (whose pages may not
// load remote images) and shown on the bar without a round trip each time.
//
// The fetching runs in icons-worker.js, its own Node process: this side only reads the copy the
// worker hands over and hands the tiles that copy, so nothing here ever waits on the network,
// decodes an image or writes the cache. Icons older than a week are fetched again so a site that
// redesigns its icon updates eventually, but the old one stays on screen until the new one arrives,
// and a site with no icon to be had is remembered for the week too rather than asked again on every
// launch. The worker keeps to its own pace, a few sites at a time, and it is the only writer of the
// cache file, so two icons landing at the same moment cannot lose each other.
const WORKER = path.join(__dirname, 'icons-worker.js')
const START_TIMEOUT_MS = 5000

// Cache keys are origins ("https://example.com"), so two schemes or ports never collide.
const cache = new Map() // origin -> { icon: data URL or '', at: ms }, mirrored from the worker
const listeners = new Set()
// Every icon is drawn in the same square, so every icon is kept at the same size: 32 pixels, the size
// a tile draws. A 180-pixel touch icon, an .ico holding four images and a 16-pixel favicon then take
// the same room in the cache, in this process and in the page.
const ICON_SIZE = 32
// A resized icon goes back to the worker, which is the cache file's only writer. They are sent a few
// at a time, so a start with a full cache does not push the whole thing down the pipe at once.
const storeQueue = []
let storeTimer = null
let resizedAny = false
let worker = null
let loading = null
let output = ''
let dead = false

function cachePath() {
  return path.join(app.getPath('userData'), 'favicon-cache.json')
}

function originOf(url) {
  try {
    return new URL(String(url || '')).origin
  } catch {
    return ''
  }
}

function hostOf(url) {
  try {
    return new URL(String(url || '')).hostname.toLowerCase()
  } catch {
    return ''
  }
}

// Called whenever a newly fetched icon has been stored, with the origin it belongs to.
function onChange(callback) {
  listeners.add(callback)
}

function notify(origin) {
  for (const listener of listeners) {
    try {
      listener(origin)
    } catch {
      // a listener that throws must not stop the others
    }
  }
}

function take(entry) {
  if (!entry || typeof entry !== 'object') return
  const origin = String(entry[0] || '')
  const value = entry[1] || {}
  if (!origin) return
  const raw = typeof value.icon === 'string' && value.icon.startsWith('data:image/') ? value.icon : ''
  const icon = shrink(raw)
  const at = Number(value.at) || 0
  cache.set(origin, { icon, at })
  if (icon !== raw) queueStore(origin, icon, at)
}

// One size for every icon. A vector is left alone (it is small and stays sharp), and one that is
// already inside the square is left alone too, so the second start reads the cache without doing
// anything to it. The smaller of the two is kept: a re-encode that came out bigger is no saving.
// A frame stored as a bitmap: a header, then rows of 32-bit colour, bottom row first, with the alpha
// in the fourth byte. Skia wants its colours premultiplied, so a transparent pixel carries none.
function bitmapFrame(buffer, offset, width, height) {
  const headerSize = buffer.readUInt32LE(offset)
  if (headerSize < 40) return null
  const headerWidth = Math.abs(buffer.readInt32LE(offset + 4))
  const stored = buffer.readInt32LE(offset + 8)
  const topDown = stored < 0
  const headerHeight = Math.floor(Math.abs(stored) / 2)
  const wide = headerWidth || width
  const tall = headerHeight || height
  const stride = wide * 4
  const start = offset + headerSize
  if (!wide || !tall || start + stride * tall > buffer.length) return null
  const out = Buffer.alloc(stride * tall)
  for (let row = 0; row < tall; row += 1) {
    const from = start + (topDown ? row : tall - 1 - row) * stride
    const to = row * stride
    for (let x = 0; x < wide; x += 1) {
      const blue = buffer[from + x * 4]
      const green = buffer[from + x * 4 + 1]
      const red = buffer[from + x * 4 + 2]
      const alpha = buffer[from + x * 4 + 3]
      out[to + x * 4] = Math.round((blue * alpha) / 255)
      out[to + x * 4 + 1] = Math.round((green * alpha) / 255)
      out[to + x * 4 + 2] = Math.round((red * alpha) / 255)
      out[to + x * 4 + 3] = alpha
    }
  }
  return nativeImage.createFromBitmap(out, { width: wide, height: tall })
}

// A .ico is a small container of pictures, one per size, and Chromium will not open one from a data
// URL. The largest frame it can open is used: a PNG frame as it is, a 32-bit bitmap frame unpacked
// here. That is the picture a tile would have shown anyway, at the size the site meant for a screen.
function icoFrame(icon) {
  const comma = icon.indexOf(',')
  if (comma < 0) return null
  let buffer
  try {
    buffer = Buffer.from(icon.slice(comma + 1), 'base64')
  } catch {
    return null
  }
  if (buffer.length < 22 || buffer.readUInt16LE(0) !== 0 || buffer.readUInt16LE(2) !== 1) return null
  const count = buffer.readUInt16LE(4)
  let best = null
  for (let index = 0; index < count; index += 1) {
    const at = 6 + index * 16
    if (at + 16 > buffer.length) break
    const width = buffer[at] || 256
    const height = buffer[at + 1] || 256
    const size = buffer.readUInt32LE(at + 8)
    const offset = buffer.readUInt32LE(at + 12)
    if (!size || offset + size > buffer.length) continue
    if (best && width * height <= best.width * best.height) continue
    const data = buffer.subarray(offset, offset + size)
    if (data.length > 9 && data[0] === 0x89 && data[1] === 0x50) {
      best = { width, height, image: nativeImage.createFromBuffer(data) }
      continue
    }
    // A frame stored as a bitmap, which has to be unpacked here.
    if (size >= 40 && buffer.readUInt16LE(offset + 14) === 32) {
      const image = bitmapFrame(buffer, offset, width, height)
      if (image && !image.isEmpty()) best = { width, height, image }
    }
  }
  return best ? best.image : null
}

// A mark with nothing in it is no mark at all. Some sites answer with an empty vector or a one-pixel
// picture; drawn in a tile, that is a hole. An empty icon makes the tile show the site's letter, which
// is what the tile does when no icon was ever found.
function blank(icon) {
  if (icon.startsWith('data:image/svg')) {
    const body = icon.slice(icon.indexOf(',') + 1)
    if (body.length > 400) return false
    return !/<(path|circle|rect|polygon|polyline|line|ellipse|text|image|use)\b/i.test(body)
  }
  return false
}

function shrink(icon) {
  if (!icon || !icon.startsWith('data:image/')) return icon
  if (blank(icon)) return ''
  if (icon.startsWith('data:image/svg')) return icon
  try {
    let image = nativeImage.createFromDataURL(icon)
    if (image.isEmpty()) image = icoFrame(icon)
    // A short icon that will not open is one of the empty answers some sites send: it draws nothing.
    if (!image || image.isEmpty()) return icon.length <= 400 ? '' : icon
    const size = image.getSize()
    if (size.width < 4 || size.height < 4) return ''
    if (size.width <= ICON_SIZE && size.height <= ICON_SIZE) return icon
    // Height first, so a wide logo keeps its shape, then a very wide one is brought back in.
    let resized = image.resize({ height: ICON_SIZE, quality: 'best' })
    if (resized.getSize().width > ICON_SIZE * 2) resized = image.resize({ width: ICON_SIZE * 2, quality: 'best' })
    const png = resized.toDataURL()
    return png.length < icon.length ? png : icon
  } catch {
    return icon
  }
}

function queueStore(origin, icon, at) {
  if (!origin) return
  resizedAny = true
  storeQueue.push([origin, icon || '', Number.isFinite(Number(at)) ? Number(at) : Date.now()])
  if (storeTimer) return
  storeTimer = setTimeout(flushStore, 1000)
  storeTimer.unref?.()
}

function flushStore() {
  storeTimer = null
  if (!storeQueue.length) return
  const icons = storeQueue.splice(0, 400)
  send({ op: 'store', icons })
  if (storeQueue.length) {
    storeTimer = setTimeout(flushStore, 200)
    storeTimer.unref?.()
  } else if (resizedAny) {
    // The page was handed the icons as they were, so it is told once, after the resizing has settled,
    // to take the resized ones. One word for the whole cache, not one per icon.
    resizedAny = false
    notify('')
  }
}

function handle(line, ready) {
  let message = null
  try {
    message = JSON.parse(line)
  } catch {
    return
  }
  if (!message || typeof message !== 'object') return
  if (message.ev === 'icons') {
    for (const entry of message.icons || []) take(entry)
    return
  }
  if (message.ev === 'ready') {
    ready()
    return
  }
  if (message.ev !== 'icon' || !message.origin) return
  const origin = String(message.origin)
  const raw = typeof message.icon === 'string' ? message.icon : ''
  const icon = shrink(raw)
  const at = Number(message.at) || Date.now()
  const previous = (cache.get(origin) || {}).icon || ''
  cache.set(origin, { icon, at })
  if (icon !== raw) queueStore(origin, icon, at)
  if (icon && icon !== previous) notify(origin)
}

// Starts the worker once. Resolves when it has handed over the cache it read, or after a few
// seconds without it — a launcher that cannot start the worker still draws its tiles, with the
// initial in place of the icons it would have had.
function start() {
  if (loading) return loading
  // A worker that ended before it ever handed over its cache is not started again: the launcher
  // draws initials instead, rather than spawning a process per request that never answers.
  if (dead) return Promise.resolve()
  loading = new Promise((resolve) => {
    let settled = false
    const finish = () => {
      if (settled) return
      settled = true
      resolve()
    }
    const timer = setTimeout(finish, START_TIMEOUT_MS)
    let child = null
    try {
      child = spawn(process.execPath, [WORKER, cachePath()], {
        env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'ignore'],
      })
    } catch {
      dead = true
      clearTimeout(timer)
      finish()
      return
    }
    worker = child
    child.stdout.setEncoding('utf8')
    child.stdout.on('data', (chunk) => {
      output += chunk
      let newline = output.indexOf('\n')
      while (newline >= 0) {
        const line = output.slice(0, newline).trim()
        output = output.slice(newline + 1)
        newline = output.indexOf('\n')
        if (line) handle(line, () => {
          clearTimeout(timer)
          finish()
        })
      }
    })
    child.on('error', () => {
      dead = true
      clearTimeout(timer)
      finish()
    })
    child.stdin.on('error', () => {
      // the worker has gone; the next request starts another
    })
    child.on('exit', () => {
      if (!settled) dead = true
      clearTimeout(timer)
      finish()
      worker = null
      loading = null
      output = ''
    })
  })
  return loading
}

function send(payload) {
  if (!worker || !worker.stdin.writable) return
  try {
    worker.stdin.write(`${JSON.stringify(payload)}\n`)
  } catch {
    // the worker has gone; the next request starts another
  }
}

// The launcher's copy of the cache, read by the worker. Awaited before tiles are drawn, so the
// icons that were already cached are there on the first frame.
function load() {
  return start()
}

// The icon already known for a site, without touching the network. '' while there is none.
function peek(url) {
  const origin = originOf(url)
  if (!origin) return ''
  return (cache.get(origin) || {}).icon || ''
}

// Asks the worker for this site's icon when it has none, or when it is old. Returns at once: the
// worker fetches a few at a time and keeps to its own pace, so asking for a whole catalogue does
// not put a burst of requests on the network, and nothing here waits for an answer.
function refresh(url) {
  if (!originOf(url)) return Promise.resolve()
  const started = start()
  send({ op: 'fetch', urls: [url] })
  return started
}

// Anything without an icon of its own — a site behind a verification page, a window whose program
// NetShell cannot read — still gets one: its initial in a shade of grey, so it sits with the rest of
// the black-and-white icon set.
function letterFor(label, seed) {
  const text = String(label || '').trim() || '?'
  const initial = text.charAt(0).toUpperCase()
  let hash = 0
  for (const character of String(seed || '') || text) hash = (hash * 31 + character.charCodeAt(0)) % 360
  const shade = 18 + (hash % 12)
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">` +
    `<rect width="64" height="64" rx="16" fill="rgb(${shade},${shade + 2},${shade + 5})"/>` +
    `<text x="32" y="43" text-anchor="middle" font-family="Segoe UI, Inter, Arial, sans-serif" ` +
    `font-size="34" font-weight="600" fill="#f2f5f9">${initial}</text></svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

function letter(url, name) {
  const host = hostOf(url)
  return letterFor(name || host, host)
}

module.exports = { load, peek, refresh, letter, letterFor, onChange }
