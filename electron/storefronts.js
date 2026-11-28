'use strict'

// The games the other storefronts have installed here. Each one keeps its list in its own place —
// Epic in JSON manifests under ProgramData, GOG and Ubisoft in the registry — so every reader below
// is small and pure, and electron/gaming.js is what hands the result to the launcher.
//
// A game comes back the way the Games tab draws it: an id, the store it came from, its name, and a
// target. A target that is a local executable is started directly; one that is a protocol link
// (uplay://, com.epicgames.launcher://) asks the store to start it.

const fs = require('node:fs')
const path = require('node:path')
const { execFile } = require('node:child_process')
const { promisify } = require('node:util')

const run = promisify(execFile)
const PROGRAM_DATA = process.env.ProgramData || 'C:\\ProgramData'
const GOG_KEY = 'HKLM\\SOFTWARE\\WOW6432Node\\GOG.com\\Games'
const UBISOFT_KEY = 'HKLM\\SOFTWARE\\WOW6432Node\\Ubisoft\\Launcher\\Installs'

// `reg query /s` never fails loudly here: a store that is not installed simply has no key. It runs
// off the main thread, so opening the launcher is not held up by three process starts.
async function readRegistry(key) {
  try {
    const { stdout } = await run('reg', ['query', key, '/s'], {
      windowsHide: true,
      timeout: 4000,
      maxBuffer: 4 * 1024 * 1024,
    })
    return stdout
  } catch {
    // A key that is not there is the normal answer, so reg's own complaint is dropped.
    return ''
  }
}

// Its output is a tree of `HKEY…` lines and `    name    REG_SZ    value` lines. This turns it into
// one block per key with its values, which is all the readers need.
function parseRegistry(text) {
  const entries = []
  let current = null
  for (const line of String(text || '').split(/\r?\n/)) {
    if (!line.trim()) continue
    if (/^HKEY_/i.test(line)) {
      current = { key: line.trim(), values: {} }
      entries.push(current)
      continue
    }
    const match = line.match(/^\s+(.+?)\s{2,}(REG_\w+)\s{2,}(.*)$/)
    if (match && current) current.values[match[1]] = match[3]
  }
  return entries
}

function nameOfKey(key) {
  return path.basename(String(key || '').replace(/[\\/]+$/, ''))
}

// Epic leaves one .item JSON file per installed game, holding where it is and how to start it. Its
// own protocol link is the way back in when the exe is not where the manifest says.
function epicGames(manifests = path.join(PROGRAM_DATA, 'Epic', 'EpicGamesLauncher', 'Data', 'Manifests')) {
  let files = []
  try {
    files = fs.readdirSync(manifests)
  } catch {
    return []
  }
  const games = []
  for (const file of files.sort()) {
    if (!file.toLowerCase().endsWith('.item')) continue
    let item
    try {
      item = JSON.parse(fs.readFileSync(path.join(manifests, file), 'utf8'))
    } catch {
      continue
    }
    const name = String(item.DisplayName || '').trim()
    const install = String(item.InstallLocation || '')
    if (!name || !install) continue
    // The launcher, the engine and its services install the same way but are not games.
    if (/^(epic games launcher|unreal engine|epic online services)/i.test(name)) continue
    const exe = String(item.LaunchExecutable || '')
    const app = String(item.AppName || '')
    const target = exe ? path.join(install, exe) : app ? `com.epicgames.launcher://apps/${app}?action=launch&silent=true` : ''
    if (!target) continue
    games.push({
      id: `epic:${item.CatalogItemId || app || name}`,
      kind: 'store',
      store: 'Epic Games',
      name,
      target,
      launch: exe ? 'exe' : 'url',
    })
  }
  return games
}

// GOG keeps every installed game under one registry key with its name, folder and exe.
function gogGames(output = '') {
  const games = []
  for (const entry of parseRegistry(output)) {
    const name = entry.values.gameName
    const folder = entry.values.path
    const exe = entry.values.exe
    if (!name || !folder || !exe) continue
    games.push({
      id: `gog:${nameOfKey(entry.key)}`,
      kind: 'store',
      store: 'GOG',
      name,
      target: path.join(folder, exe),
      launch: 'exe',
    })
  }
  return games
}

// Ubisoft's registry knows where a game is installed and nothing else about it, so the folder name
// is its label and its own protocol link is what starts it.
function ubisoftGames(output = '') {
  const games = []
  for (const entry of parseRegistry(output)) {
    const install = String(entry.values.InstallDir || '').trim()
    if (!install) continue
    const id = nameOfKey(entry.key)
    games.push({
      id: `uplay:${id}`,
      kind: 'store',
      store: 'Ubisoft Connect',
      name: path.basename(install.replace(/[\\/]+$/, '')) || `Ubisoft game ${id}`,
      target: `uplay://launch/${id}/0`,
      launch: 'url',
    })
  }
  return games
}

/** Every game the other storefronts have installed here, A to Z. */
async function installed() {
  const [gog, ubisoft] = await Promise.all([readRegistry(GOG_KEY), readRegistry(UBISOFT_KEY)])
  const games = [...epicGames(), ...gogGames(gog), ...ubisoftGames(ubisoft)]
  games.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
  return games
}

module.exports = { installed, epicGames, gogGames, ubisoftGames, parseRegistry, readRegistry }
