'use strict'

const fs = require('node:fs')
const path = require('node:path')
const { app } = require('electron')

const apps = require('./apps')
const favicons = require('./favicons')
const { launchMaximized } = require('./launch-maximized')
const programs = require('./programs')

const PROGRAM_FILES = process.env.ProgramFiles || 'C:\\Program Files'
const PROGRAM_FILES_X86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)'
const LOCAL_APPDATA = process.env.LOCALAPPDATA || ''

// The Gaming tab's tiles are a fixed set, in this order: every launcher here is always on the tab,
// whether or not it is installed here. One whose executable is found at a usual install place, or
// in the Apps tab (which is how a launcher installed anywhere else turns up), is live and carries
// the name and logo that entry has; the rest stay as dimmed tiles. Epic and GOG games are left to
// Heroic, so neither has a tile of its own. Another launcher is one more line here.
const CATALOG = [
  {
    id: 'steam',
    name: 'Steam',
    names: ['steam'],
    paths: [
      path.join(PROGRAM_FILES_X86, 'Steam', 'steam.exe'),
      path.join(PROGRAM_FILES, 'Steam', 'steam.exe'),
      LOCAL_APPDATA && path.join(LOCAL_APPDATA, 'Programs', 'Steam', 'steam.exe'),
    ],
  },
  {
    id: 'heroic',
    name: 'Heroic',
    names: ['heroic', 'heroic games launcher'],
    paths: [
      LOCAL_APPDATA && path.join(LOCAL_APPDATA, 'Programs', 'Heroic', 'Heroic.exe'),
      LOCAL_APPDATA && path.join(LOCAL_APPDATA, 'Programs', 'Heroic Games Launcher', 'Heroic.exe'),
      path.join(PROGRAM_FILES, 'Heroic Games Launcher', 'Heroic.exe'),
      path.join(PROGRAM_FILES_X86, 'Heroic Games Launcher', 'Heroic.exe'),
    ],
  },
]

// The web games. They used to sit on the Web tab as websites, but they are games: they live on the
// Games tab now and open in Brave's app mode, exactly as the sites on the Entertainment tab do.
const WEB_GAMES = [
  { id: 'poki', name: 'Poki', url: 'https://poki.com/' },
  { id: 'crazygames', name: 'CrazyGames', url: 'https://www.crazygames.com/' },
  { id: 'newgrounds', name: 'Newgrounds', url: 'https://www.newgrounds.com/' },
  { id: 'itch-io', name: 'itch.io', url: 'https://itch.io/' },
]

// Icons are read once per run: this list is asked for when the launcher opens its page.
const icons = new Map() // executable -> data URL

// A launcher's own mark. It wins over the executable's icon: Windows hands back a small icon, which
// looks soft on a TV, while these are the launchers' real logos.
const ASSETS = path.join(__dirname, '..', 'assets')
const BUNDLED_LOGOS = {
  steam: path.join(ASSETS, 'steam.svg'),
  heroic: path.join(ASSETS, 'heroic.png'),
}
const logos = new Map() // id -> data URL

function expand(value) {
  return String(value || '').replace(/%([^%]+)%/g, (match, name) => process.env[name] ?? match)
}

function exists(target) {
  if (!target) return false
  try {
    fs.accessSync(target)
    return true
  } catch {
    return false
  }
}

// The Apps entry for this launcher, when the user added it: it says where the thing lives and
// carries the icon its tile shows.
function inApps(entry, list) {
  return list.find((program) => {
    const name = String(program.name || '').trim().toLowerCase()
    if (entry.names.includes(name)) return true
    const target = String(program.target || '')
    const file = path.basename(target, path.extname(target)).toLowerCase()
    return Boolean(file) && entry.names.includes(file)
  })
}

async function iconOf(target) {
  const known = icons.get(target)
  if (known !== undefined) return known
  let url = ''
  try {
    const image = await app.getFileIcon(target, { size: 'large' })
    if (image && !image.isEmpty()) url = image.toDataURL()
  } catch {
    url = ''
  }
  icons.set(target, url)
  return url
}

function bundledLogo(id) {
  if (!BUNDLED_LOGOS[id]) return ''
  if (logos.has(id)) return logos.get(id)
  let url = ''
  try {
    const type = path.extname(BUNDLED_LOGOS[id]).toLowerCase() === '.svg' ? 'image/svg+xml' : 'image/png'
    url = `data:${type};base64,${fs.readFileSync(BUNDLED_LOGOS[id]).toString('base64')}`
  } catch {
    url = ''
  }
  logos.set(id, url)
  return url
}

// What the last listing found, so pressing a launcher does not rebuild the list (and refresh the web
// games' favicons) just to read a target that is already known.
let snapshot = null

async function list() {
  let apps = []
  try {
    apps = (await programs.list()).programs
  } catch {
    // the Apps list only widens what is found; the usual install places still count
  }
  const games = []
  for (const entry of CATALOG) {
    const added = inApps(entry, apps)
    const target = added ? added.target : entry.paths.map(expand).find(exists) || ''
    games.push({
      id: entry.id,
      name: entry.name,
      target,
      // Nothing to read an icon from until the launcher is there; its initial stands in.
      icon: bundledLogo(entry.id) || (target && ((added && added.icon) || (await iconOf(target)))) || '',
    })
  }
  // A web game's tile wears the site's icon, fetched the way the Web tab's did.
  await favicons.load()
  const webGames = WEB_GAMES.map((entry) => ({
    id: `web:${entry.id}`,
    kind: 'web',
    // Shipped, so it is drawn like a launcher tile: permanent, with no edit or remove buttons.
    builtin: true,
    name: entry.name,
    url: entry.url,
    icon: favicons.peek(entry.url) || favicons.letter(entry.url, entry.name),
  }))
  for (const entry of WEB_GAMES) favicons.refresh(entry.url)

  snapshot = { games, webGames }
  return snapshot
}

async function launch(id) {
  const key = String(id || '')
  // A web game opens in Brave's app mode, the same path a website on the Web tab takes.
  if (key.startsWith('web:')) {
    const entry = WEB_GAMES.find((item) => `web:${item.id}` === key)
    if (!entry) return { ok: false, error: 'That web game is not here.' }
    return apps.launchUrl(entry.url, entry.name, entry.icon)
  }

  const found = snapshot || (await list())
  const game = found.games.find((item) => item.id === key)
  if (!game) return { ok: false, error: 'That app is not installed.' }
  // openPath starts the executable, or follows a shortcut; the helper then maximizes its window.
  return launchMaximized(game.target)
}

module.exports = { list, launch, WEB_GAMES }
