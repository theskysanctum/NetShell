'use strict'

const fsp = require('node:fs/promises')
const path = require('node:path')
const { randomUUID } = require('node:crypto')
const { spawn } = require('node:child_process')
const { app } = require('electron')

const favicons = require('./favicons')
const { launchAndMaximize } = require('./launch-maximized')
const { bravePath } = require('./required-apps')

let cache = null
let store = null

// NetShell's built-in Web tab. These are not written to the user's site store: they ship with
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
// A site is either an Entertainment website or a web application from the Applications tab. Older
// entries carry no section, and they are entertainment websites.
function siteEntry(entry) {
  return {
    id: entry.id,
    name: entry.name,
    url: entry.url,
    icon: cleanIcon(entry.icon),
    section: entry.section === 'apps' ? 'apps' : 'web',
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
    // An older store may already hold a site that is now one of NetShell's defaults. The default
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

async function build() {
  const current = await getStore()
  // Every site gets its own icon, kept as a data URL: the launcher draws it on the tile and the
  // bar draws it on the site's window button instead of the browser's icon. This list is never held
  // up by the network: icons that are cached go out with it, and the rest are fetched behind it.
  await favicons.load()
  const defaults = DEFAULT_WEBSITES.map((entry) => ({
    id: builtInId(entry),
    name: entry.name,
    url: entry.url,
    builtin: true,
    // A site with no icon to be had still gets its initial, so every tile has artwork.
    icon: favicons.peek(entry.url) || favicons.letter(entry.url, entry.name),
  }))
  const listed = (entries) =>
    entries
      .map((entry) => ({
        id: entry.id,
        name: entry.name,
        url: entry.url,
        icon: entry.icon || favicons.peek(entry.url) || favicons.letter(entry.url, entry.name),
      }))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))
  // The Applications tab keeps its own web applications, apart from the Entertainment websites.
  const webApps = listed(current.entries.filter((entry) => entry.section === 'apps'))
  const added = listed(current.entries.filter((entry) => entry.section !== 'apps'))
  for (const entry of [...DEFAULT_WEBSITES, ...current.entries]) favicons.refresh(entry.url)
  return { sites: [...defaults, ...added, ...webApps], defaults, added, webApps, built: Date.now() }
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
  return launchUrl(entry.url)
}

/**
 * Opens an address in a Brave app window. There is no fallback browser: Brave is required. The Games
 * tab's web games come through here too, so "open a web app" has one definition in the launcher.
 *
 * --app= gives the page with no browser chrome, and the window is brought up full screen the way
 * every other window NetShell opens is: a page is never left floating.
 */
async function launchUrl(url) {
  const file = bravePath()
  if (!file) return { ok: false, error: 'Brave Browser is required for web apps.' }
  return launchAndMaximize(async () => {
    spawnDetached(file, [`--app=${url}`])
    return { ok: true }
  })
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
  const section = input && input.section === 'apps' ? 'apps' : 'web'
  const normalized = parsed.toString()
  const already = current.entries.some((entry) => sameUrl(entry.url, normalized)) || isDefaultUrl(normalized)
  if (already) return { ok: false, error: 'That website is already here.' }

  current.entries.push({
    id: randomUUID(),
    url: normalized,
    name,
    section,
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
  launchUrl,
  addSite,
  editSite,
  removeSite,
}
