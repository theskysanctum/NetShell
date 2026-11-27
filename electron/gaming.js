'use strict'

const fs = require('node:fs')
const path = require('node:path')
const { app } = require('electron')

const { launchMaximized } = require('./launch-maximized')
const programs = require('./programs')

const PROGRAM_FILES = process.env.ProgramFiles || 'C:\\Program Files'
const PROGRAM_FILES_X86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)'
const LOCAL_APPDATA = process.env.LOCALAPPDATA || ''
const PROFILE = process.env.USERPROFILE || ''

// The Gaming tab's tiles are a fixed set, in this order: every launcher here is always on the tab,
// whether or not it is installed here. One whose executable is found at a usual install place, or
// in the Apps tab (which is how a launcher installed anywhere else turns up — RetroBat under
// D:\Games, say), is live and carries the name and logo that entry has; the rest stay as dimmed
// tiles. Epic and GOG games are left to Heroic, so neither has a tile of its own. Another launcher is
// one more line here.
const CATALOG = [
  {
    id: 'retrobat',
    name: 'RetroBat',
    names: ['retrobat'],
    paths: [
      PROFILE && path.join(PROFILE, 'RetroBat', 'RetroBat.exe'),
      'C:\\RetroBat\\RetroBat.exe',
      'D:\\RetroBat\\RetroBat.exe',
    ],
  },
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
      LOCAL_APPDATA && path.join(LOCAL_APPDATA, 'Programs', 'heroic', 'Heroic.exe'),
      LOCAL_APPDATA && path.join(LOCAL_APPDATA, 'Programs', 'Heroic', 'Heroic.exe'),
      LOCAL_APPDATA && path.join(LOCAL_APPDATA, 'Programs', 'Heroic Games Launcher', 'Heroic.exe'),
      path.join(PROGRAM_FILES, 'Heroic Games Launcher', 'Heroic.exe'),
      path.join(PROGRAM_FILES_X86, 'Heroic Games Launcher', 'Heroic.exe'),
    ],
  },
  {
    id: 'playnite',
    name: 'Playnite',
    names: ['playnite'],
    paths: [
      LOCAL_APPDATA && path.join(LOCAL_APPDATA, 'Playnite', 'Playnite.DesktopApp.exe'),
      LOCAL_APPDATA && path.join(LOCAL_APPDATA, 'Programs', 'Playnite', 'Playnite.DesktopApp.exe'),
      path.join(PROGRAM_FILES, 'Playnite', 'Playnite.DesktopApp.exe'),
    ],
  },
]

// Icons are read once per run: this list is asked for when the launcher opens its page.
const icons = new Map() // executable -> data URL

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
      icon: target ? (added && added.icon) || (await iconOf(target)) : '',
    })
  }
  return { games }
}

async function launch(id) {
  const found = await list()
  const game = found.games.find((item) => item.id === String(id || ''))
  if (!game) return { ok: false, error: 'That app is not installed.' }
  // openPath starts the executable, or follows a shortcut; the helper then maximizes its window.
  return launchMaximized(game.target)
}

module.exports = { list, launch }
