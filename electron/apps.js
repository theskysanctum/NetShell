'use strict'

const fsp = require('node:fs/promises')
const path = require('node:path')
const { randomUUID } = require('node:crypto')
const { spawn } = require('node:child_process')
const { app } = require('electron')

const favicons = require('./favicons')
const { bravePath } = require('./required-apps')
const windowList = require('./windows')

let cache = null
let store = null

// GridShell's built-in Web tab. These are not written to the user's site store: they ship with
// NetShell, cannot be removed, and are shown apart from the sites the user adds.
const DEFAULT_WEBSITES = [
  { id: 'youtube', name: 'YouTube', url: 'https://www.youtube.com/' },
  { id: 'netflix', name: 'Netflix', url: 'https://www.netflix.com/' },
  { id: 'prime-video', name: 'Prime Video', url: 'https://www.primevideo.com/' },
  { id: 'disney-plus', name: 'Disney+', url: 'https://www.disneyplus.com/' },
  { id: 'hulu', name: 'Hulu', url: 'https://www.hulu.com/' },
  { id: 'max', name: 'Max', url: 'https://www.max.com/' },
  { id: 'peacock', name: 'Peacock', url: 'https://www.peacocktv.com/' },
  { id: 'paramount-plus', name: 'Paramount+', url: 'https://www.paramountplus.com/' },
  { id: 'apple-tv-plus', name: 'Apple TV+', url: 'https://tv.apple.com/' },
  { id: 'twitch', name: 'Twitch', url: 'https://www.twitch.tv/' },
  { id: 'crunchyroll', name: 'Crunchyroll', url: 'https://www.crunchyroll.com/' },
  { id: 'youtube-music', name: 'YouTube Music', url: 'https://music.youtube.com/' },
  { id: 'spotify', name: 'Spotify', url: 'https://open.spotify.com/' },
  { id: 'apple-music', name: 'Apple Music', url: 'https://music.apple.com/' },
  { id: 'amazon-music', name: 'Amazon Music', url: 'https://music.amazon.com/' },
  { id: 'pandora', name: 'Pandora', url: 'https://www.pandora.com/' },
  { id: 'soundcloud', name: 'SoundCloud', url: 'https://soundcloud.com/' },
  { id: 'tidal', name: 'Tidal', url: 'https://tidal.com/' },
  { id: 'poki', name: 'Poki', url: 'https://poki.com/' },
  { id: 'crazygames', name: 'CrazyGames', url: 'https://www.crazygames.com/' },
  { id: 'newgrounds', name: 'Newgrounds', url: 'https://www.newgrounds.com/' },
  { id: 'itch-io', name: 'itch.io', url: 'https://itch.io/' },
]

function builtInId(entry) {
  return `builtin:${entry.id}`
}

function canonicalUrl(value) {
  const parsed = new URL(String(value))
  const host = parsed.hostname.toLowerCase().replace(/^www\./, '')
  const pathname = parsed.pathname.replace(/\/+$/, '') || '/'
  return `${parsed.protocol}//${host}${parsed.port ? `:${parsed.port}` : ''}${pathname}${parsed.search}${parsed.hash}`
}

function sameUrl(a, b) {
  try {
    return canonicalUrl(a) === canonicalUrl(b)
  } catch {
    return String(a) === String(b)
  }
}

function isDefaultUrl(url) {
  return DEFAULT_WEBSITES.some((entry) => sameUrl(entry.url, url))
}

// A custom icon is kept as the same data URL the tile already uses. Larger pictures are rejected
// rather than letting one tile bloat the store.
function cleanIcon(value) {
  const icon = String(value || '')
  if (!icon || icon.length > 500000) return ''
  return /^data:image\/(?:png|jpe?g|webp|gif|bmp|x-icon|vnd\.microsoft\.icon);base64,/i.test(icon) ? icon : ''
}

function storePath() {
  return path.join(app.getPath('userData'), 'apps.json')
}

// Only websites live in the store. Older stores may still hold program entries; they are
// read past, so an upgrade loses nothing and the launcher stays web-only.
function isSite(entry) {
  return Boolean(
    entry &&
      typeof entry.id === 'string' &&
      typeof entry.name === 'string' &&
      typeof entry.url === 'string' &&
      entry.url.length > 0,
  )
}

// Keep only the fields a site needs; older stores also carried a browser choice, which is gone.
function siteEntry(entry) {
  return {
    id: entry.id,
    name: entry.name,
    url: entry.url,
    aumid: String(entry.aumid || ''),
    icon: cleanIcon(entry.icon),
  }
}

// The store used to be a bare array of entries; anything older is read as entries, so an
// existing list keeps working.
async function getStore() {
  if (store) return store
  try {
    const parsed = JSON.parse(await fsp.readFile(storePath(), 'utf8'))
    const entries = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed && parsed.entries)
        ? parsed.entries
        : []
    const normalized = entries.filter(isSite).map(siteEntry)
    // An older store may already hold a site that is now one of GridShell's defaults. The default
    // tile wins, so the duplicate is dropped instead of appearing in both grids.
    const kept = normalized.filter((entry) => !isDefaultUrl(entry.url))
    // A valid JSON store can still be null (or a primitive); hasOwnProperty would throw on null.
    const hadDefaultBrowser =
      Boolean(parsed) &&
      !Array.isArray(parsed) &&
      typeof parsed === 'object' &&
      Object.prototype.hasOwnProperty.call(parsed, 'defaultBrowser')
    store = { entries: kept }
    if (hadDefaultBrowser || JSON.stringify(entries) !== JSON.stringify(kept)) {
      // Drop old browser fields and the former defaultBrowser setting when the store is opened.
      try {
        await saveStore()
      } catch {
        // the cleaned in-memory store still works for this session
      }
    }
  } catch {
    store = { entries: [] }
  }
  return store
}

async function saveStore() {
  await fsp.mkdir(path.dirname(storePath()), { recursive: true })
  const data = { entries: store.entries }
  await fsp.writeFile(storePath(), `${JSON.stringify(data, null, 2)}\n`, 'utf8')
  cache = null
}

function spawnDetached(file, args) {
  const child = spawn(file, args, { detached: true, stdio: 'ignore' })
  child.unref()
}

// A --app= window's AppUserModelID is "<browser>.<host>_<path>": the path is kept, the
// query is not, e.g. brave --app=https://en.wikipedia.org/wiki/Electron gives
// "Brave.en.wikipedia.org_/wiki/Electron". Knowing it up front means a site window is
// recognised even when the browser just re-focuses one it already had open.
function expectedAumid(file, url) {
  if (!file) return ''
  const browser = path.basename(file, path.extname(file)).toLowerCase()
  let parsed
  try {
    parsed = new URL(url)
  } catch {
    return ''
  }
  const pathname = parsed.pathname || '/'
  return `${browser}.${parsed.host.toLowerCase()}_${pathname}`.toLowerCase()
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

// A site window that is already open is reused: its handle is raised and maximized instead
// of the browser being asked for a second window of the same address.
async function focusWebApp(aumid) {
  if (!aumid) return false
  let list
  try {
    list = await windowList.webAppWindows()
  } catch {
    return false
  }
  const open = list.find((item) => item.hwnd && String(item.aumid || '').toLowerCase() === aumid)
  if (!open) return false
  const result = await windowList.focus(open.hwnd)
  if (!result || !result.ok) return false
  await windowList.maximize(open.hwnd)
  return true
}

// After Brave creates a new app window, wait for it to appear and maximize it.
async function maximizeNewWebApp(aumid) {
  const deadline = Date.now() + 4000
  while (Date.now() < deadline) {
    let list
    try {
      list = await windowList.webAppWindows()
    } catch {
      return false
    }
    const open = list.find((item) => item.hwnd && String(item.aumid || '').toLowerCase() === aumid)
    if (open) {
      await windowList.maximize(open.hwnd)
      return true
    }
    await delay(100)
  }
  return false
}

async function build() {
  const current = await getStore()
  // Every site gets its own icon, kept as a data URL: the launcher draws it on the tile and the
  // bar draws it on the site's window button instead of the browser's icon. The window id is sent
  // along too, so a running site window can be matched back to its site. This list is never held
  // up by the network: icons that are cached go out with it, and the rest are fetched behind it.
  await favicons.load()
  const brave = bravePath()
  const defaults = DEFAULT_WEBSITES.map((entry) => ({
    id: builtInId(entry),
    name: entry.name,
    url: entry.url,
    aumid: expectedAumid(brave, entry.url),
    builtin: true,
    // A site with no icon to be had still gets its initial, so every tile has artwork.
    icon: favicons.peek(entry.url) || favicons.letter(entry.url, entry.name),
  }))
  const added = current.entries
    .map((entry) => ({
      id: entry.id,
      name: entry.name,
      url: entry.url,
      aumid: String(entry.aumid || ''),
      icon: entry.icon || favicons.peek(entry.url) || favicons.letter(entry.url, entry.name),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))
  for (const entry of [...DEFAULT_WEBSITES, ...current.entries]) favicons.refresh(entry.url)
  return { sites: [...defaults, ...added], defaults, added, built: Date.now() }
}

// Icons arrive after the list has been handed over; whoever is showing the sites is told when one
// does, so a tile or a bar button can fill in without being reloaded.
const iconListeners = new Set()

function onIcons(callback) {
  iconListeners.add(callback)
}

favicons.onChange(async () => {
  cache = null
  let payload
  try {
    payload = await getSites()
  } catch {
    return
  }
  for (const callback of iconListeners) {
    try {
      callback(payload)
    } catch {
      // a listener that throws must not stop the others
    }
  }
})

async function getSites() {
  if (!cache) cache = await build()
  return cache
}

async function launch(id) {
  const current = await getStore()
  const builtIn = DEFAULT_WEBSITES.find((item) => builtInId(item) === id)
  const entry = builtIn || current.entries.find((item) => item.id === id)
  if (!entry) return { ok: false, error: 'Website not found' }

  // Its own window through Brave's app mode. There is no fallback browser: Brave is required.
  const file = bravePath()
  if (!file) return { ok: false, error: 'Brave Browser is required for web apps.' }

  const aumid = expectedAumid(file, entry.url)
  if (!builtIn && entry.aumid !== aumid) {
    // Recorded before the window exists, so a relaunch recognises the window it makes.
    entry.aumid = aumid
    await saveStore()
  }

  if (await focusWebApp(aumid)) return { ok: true }

  try {
    spawnDetached(file, [`--app=${entry.url}`])
  } catch (error) {
    return { ok: false, error: String(error.message || error) }
  }
  await maximizeNewWebApp(aumid)
  return { ok: true }
}

async function addSite(input) {
  const current = await getStore()
  const raw = String((input && input.url) || '').trim()
  if (!raw) return { ok: false, error: 'Enter a web address.' }

  let parsed
  try {
    parsed = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`)
  } catch {
    return { ok: false, error: 'That is not a web address.' }
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'Only web addresses can be added.' }
  }

  const name = String((input && input.name) || '').trim() || parsed.hostname.replace(/^www\./, '')
  const normalized = parsed.toString()
  const already = current.entries.some((entry) => sameUrl(entry.url, normalized)) || isDefaultUrl(normalized)
  if (already) return { ok: false, error: 'That website is already here.' }

  current.entries.push({
    id: randomUUID(),
    url: normalized,
    name,
    aumid: expectedAumid(bravePath(), normalized),
  })
  await saveStore()
  return { ok: true, ...(await getSites()) }
}

async function editSite(id, input) {
  if (DEFAULT_WEBSITES.some((entry) => builtInId(entry) === id)) {
    return { ok: false, error: 'Default websites are permanent.' }
  }
  const current = await getStore()
  const entry = current.entries.find((item) => item.id === id)
  if (!entry) return { ok: false, error: 'That website is not here.' }

  const raw = String((input && input.url) || '').trim()
  if (!raw) return { ok: false, error: 'Enter a web address.' }
  let parsed
  try {
    parsed = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`)
  } catch {
    return { ok: false, error: 'That is not a web address.' }
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'Only web addresses can be added.' }
  }

  const normalized = parsed.toString()
  const already =
    isDefaultUrl(normalized) ||
    current.entries.some((item) => item.id !== id && sameUrl(item.url, normalized))
  if (already) return { ok: false, error: 'That website is already here.' }

  entry.name = String((input && input.name) || '').trim() || entry.name
  entry.url = normalized
  entry.aumid = expectedAumid(bravePath(), normalized)
  if (input && Object.prototype.hasOwnProperty.call(input, 'icon')) entry.icon = cleanIcon(input.icon)
  await saveStore()
  return { ok: true, ...(await getSites()) }
}

async function removeSite(id) {
  if (DEFAULT_WEBSITES.some((entry) => builtInId(entry) === id)) {
    return { ok: false, error: 'Default websites are permanent.' }
  }
  const current = await getStore()
  const remaining = current.entries.filter((entry) => entry.id !== id)
  if (remaining.length === current.entries.length) return { ok: false, error: 'That website is not here.' }
  current.entries = remaining
  await saveStore()
  return { ok: true, ...(await getSites()) }
}

module.exports = {
  getSites,
  onIcons,
  launch,
  addSite,
  editSite,
  removeSite,
}
