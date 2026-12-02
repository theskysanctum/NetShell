'use strict'

const path = require('node:path')
const { app, net } = require('electron')
const { readJson, writeJson } = require('./store-file')

// A website's own icon, kept as a data URL so it can be drawn inside NetShell (whose pages may not
// load remote images) and shown on the bar without a round trip each time.
//
// Nothing here ever waits on the network: the cached icon is handed out straight away and a fetch
// runs in the background, telling interested callers when it lands. Icons older than TTL_MS are
// fetched again so a site that redesigns its icon updates eventually, but the old one stays on
// screen until the new one arrives. A site with no icon to be had is also remembered for a week,
// so it is not asked again on every launch.
const TTL_MS = 7 * 24 * 60 * 60 * 1000
const TIMEOUT_MS = 2500
const MAX_BYTES = 512 * 1024
const MAX_HTML = 400 * 1024

// Cache keys are origins ("https://example.com"), so two schemes or ports never collide.
const cache = new Map() // origin -> { icon: data URL or '', at: ms }
const inflight = new Map() // origin -> pending promise, so one site is asked once
const attempted = new Set() // sites looked at during this run
const listeners = new Set()
let loading = null
let saveTimer = null
// A batch of icons used to rewrite the whole cache once per icon; the write is now one per few
// seconds, so a launch that fetches hundreds of them does not spend its time on the disk.
const SAVE_MS = 4000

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

// Read once; the rest of the module works from memory after that.
function load() {
  if (loading) return loading
  loading = (async () => {
    try {
      const data = await readJson(cachePath(), null)
      for (const [key, value] of Object.entries(data || {})) {
        const origin = key.includes('://') ? key : `https://${key}`
        if (typeof value === 'string' && value.startsWith('data:image/')) {
          // Written before icons had a date: treat it as old and refresh it in the background.
          cache.set(origin, { icon: value, at: 0 })
        } else if (value && typeof value.at === 'number') {
          const icon = typeof value.icon === 'string' && value.icon.startsWith('data:image/') ? value.icon : ''
          cache.set(origin, { icon, at: Number(value.at) || 0 })
        }
      }
    } catch {
      // no cache yet
    }
  })()
  return loading
}

async function save() {
  try {
    const data = {}
    for (const [origin, entry] of cache) {
      if (entry && Number.isFinite(entry.at)) data[origin] = { icon: entry.icon || '', at: entry.at }
    }
    await writeJson(cachePath(), data)
  } catch {
    // a cache that cannot be written is only a slower start next time
  }
}

// The write that a fetched icon asks for, at most once every few seconds: an icon lost to a kill
// is fetched again next time, which is cheaper than a disk write per icon.
function saveLater() {
  if (saveTimer) return
  saveTimer = setTimeout(() => {
    saveTimer = null
    save().catch(() => {})
  }, SAVE_MS)
}

// The icon already known for a site, without touching the network. '' while there is none.
function peek(url) {
  const origin = originOf(url)
  if (!origin) return ''
  return (cache.get(origin) || {}).icon || ''
}

function stale(origin) {
  const entry = cache.get(origin)
  if (!entry) return true
  return Date.now() - (entry.at || 0) > TTL_MS
}

async function download(url) {
  try {
    const response = await net.fetch(new URL(url).toString(), { signal: AbortSignal.timeout(TIMEOUT_MS) })
    if (!response || !response.ok) return ''
    const type = String(response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase()
    if (!type.startsWith('image/')) return ''
    const buffer = Buffer.from(await response.arrayBuffer())
    if (!buffer.length || buffer.length > MAX_BYTES) return ''
    return `data:${type};base64,${buffer.toString('base64')}`
  } catch {
    return ''
  }
}

// The icon a page points at itself: <link rel="icon">, "shortcut icon", apple-touch-icon, in
// whatever form. This is where sites that do not serve /favicon.ico keep their artwork.
async function iconFromPage(origin) {
  let html = ''
  try {
    const response = await net.fetch(`${origin}/`, { signal: AbortSignal.timeout(TIMEOUT_MS) })
    if (!response || !response.ok) return ''
    const type = String(response.headers.get('content-type') || '').toLowerCase()
    if (type && !type.includes('html')) return ''
    html = (await response.text()).slice(0, MAX_HTML)
  } catch {
    return ''
  }

  const hrefs = []
  for (const tag of html.match(/<link\b[^>]*>/gi) || []) {
    const rel = (tag.match(/\brel\s*=\s*["']?([^"'>]+)["']?/i) || [])[1] || ''
    if (!/\bicon\b/i.test(rel) && !/apple-touch-icon/i.test(rel)) continue
    const href = (tag.match(/\bhref\s*=\s*["']([^"']+)["']/i) || [])[1]
    if (!href) continue
    try {
      hrefs.push(new URL(href, `${origin}/`).toString())
    } catch {
      // a link that does not resolve is not an icon
    }
  }
  for (const href of hrefs.slice(0, 4)) {
    const icon = await download(href)
    if (icon) return icon
  }
  return ''
}

async function fetchIcon(origin) {
  // The well-known address first, then whatever the page declares, then the usual alternatives,
  // and only then the third-party services, which answer for the sites they already know.
  const direct = await download(`${origin}/favicon.ico`)
  if (direct) return direct

  const declared = await iconFromPage(origin)
  if (declared) return declared

  for (const file of ['/apple-touch-icon.png', '/favicon.png', '/favicon.svg']) {
    const icon = await download(`${origin}${file}`)
    if (icon) return icon
  }

  const host = hostOf(origin)
  const [google, duck] = await Promise.all([
    download(`https://www.google.com/s2/favicons?sz=64&domain=${encodeURIComponent(host)}`),
    download(`https://icons.duckduckgo.com/ip3/${encodeURIComponent(host)}.ico`),
  ])
  return google || duck || ''
}

// Starts a background fetch when this site has no icon or its icon is old. Resolves when the fetch
// is done (so a test can wait), but callers do not have to wait for it.
async function refresh(url) {
  const origin = originOf(url)
  if (!origin) return
  await load()
  if (!stale(origin)) return
  if (inflight.has(origin)) return inflight.get(origin)
  if (attempted.has(origin)) return
  attempted.add(origin)

  const task = fetchIcon(origin).then(async (icon) => {
    inflight.delete(origin)
    const previous = (cache.get(origin) || {}).icon || ''
    // Nothing to be had: the old icon stays and the site is left alone for a while.
    const value = icon || previous
    cache.set(origin, { icon: value, at: Date.now() })
    saveLater()
    if (!icon || icon === previous) return
    for (const listener of listeners) {
      try {
        listener(origin)
      } catch {
        // a listener that throws must not stop the others
      }
    }
  })
  inflight.set(origin, task)
  return task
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

// Called whenever a newly fetched icon has been stored.
function onChange(callback) {
  listeners.add(callback)
}

module.exports = { load, peek, refresh, letter, letterFor, onChange, TTL_MS }
