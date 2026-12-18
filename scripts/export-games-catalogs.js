'use strict'

// Exports the Gaming tab's shipped catalogs and the platform table to JSON files
// embedded by the Go packages internal/core/gaming and internal/core/games.
//
// Run from the repository root:
//   node scripts/export-games-catalogs.js
//
// The Electron modules stay the source of truth. The script loads electron/gaming.js
// in a sandbox with small stubs for the Electron-only modules, captures its
// top-level catalog tables, makes install paths portable (%ProgramFiles% style,
// which the Go side expands from the current environment) and bundles the
// launcher logo files as data URLs. Paths and logos are read from the repo so the
// result is the same on any machine.

const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const ROOT = path.resolve(__dirname, '..')
const ELECTRON = path.join(ROOT, 'electron')
const GAMING_OUT = path.join(ROOT, 'internal', 'core', 'gaming', 'data')
const GAMES_OUT = path.join(ROOT, 'internal', 'core', 'games', 'data')

// Build a relative percent-variable path from the absolute path Electron computed
// with this machine's environment, so the JSON works for every user.
const ROOTS = [
  ['ProgramFiles(x86)', process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)'],
  ['ProgramFiles', process.env.ProgramFiles || 'C:\\Program Files'],
  ['ProgramData', process.env.ProgramData || 'C:\\ProgramData'],
  ['LOCALAPPDATA', process.env.LOCALAPPDATA || ''],
  ['APPDATA', process.env.APPDATA || ''],
]

function templatePath(value) {
  let out = String(value || '')
  if (!out) return ''
  for (const [name, root] of ROOTS) {
    if (!root) continue
    const lowerOut = out.toLowerCase()
    const lowerRoot = root.toLowerCase()
    if (lowerOut === lowerRoot || lowerOut.startsWith(lowerRoot + '\\') || lowerOut.startsWith(lowerRoot + '/')) {
      out = `%${name}%` + out.slice(root.length)
      break
    }
  }
  return out
}

function logoDataUrl(file) {
  try {
    if (!file || !fs.existsSync(file)) return ''
    const type = path.extname(file).toLowerCase() === '.svg' ? 'image/svg+xml' : 'image/png'
    return `data:${type};base64,${fs.readFileSync(file).toString('base64')}`
  } catch {
    return ''
  }
}

function loadGamingCatalog() {
  const filename = path.join(ELECTRON, 'gaming.js')
  const source = fs.readFileSync(filename, 'utf8')
  let captured = null
  const stub = new Proxy({}, { get: () => () => {} })
  const sandbox = {
    module: { exports: {} },
    exports: {},
    __dirname: ELECTRON,
    __filename: filename,
    console,
    process: { env: { ...process.env } },
    require: (id) => {
      if (id.startsWith('node:')) return require(id)
      if (id === 'electron') {
        return {
          app: { getPath: () => '' },
          shell: { readShortcutLink: () => ({}) },
        }
      }
      if (id === './webgames-sites') return require(path.join(ELECTRON, 'webgames-sites.js'))
      if (id === './adultgames-sites') return require(path.join(ELECTRON, 'adultgames-sites.js'))
      return stub
    },
    __capture: (value) => {
      captured = value
    },
  }
  const instrumented =
    source +
    '\n;__capture({ CATALOG, ADULT_WEB_GAMES, WEB_GAMES, WEB_GAME_CATEGORY, BUNDLED_LOGOS, STORE_LOGOS });\n'
  vm.runInNewContext(instrumented, sandbox, { filename })
  if (!captured) throw new Error('gaming.js did not give its catalog tables')
  return captured
}

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`, 'utf8')
}

const captured = loadGamingCatalog()

const stores = captured.CATALOG.map((entry) => {
  let logoFile = captured.BUNDLED_LOGOS[entry.id] || ''
  if (!logoFile) {
    for (const extension of ['.svg', '.png']) {
      const candidate = path.join(captured.STORE_LOGOS, `${entry.id}${extension}`)
      if (fs.existsSync(candidate)) {
        logoFile = candidate
        break
      }
    }
  }
  return {
    id: entry.id,
    name: entry.name,
    names: Array.isArray(entry.names) ? entry.names : [],
    url: entry.url || '',
    category: entry.category || '',
    adult: Boolean(entry.adult),
    icon: logoDataUrl(logoFile),
    paths: (entry.paths || []).filter(Boolean).map(templatePath).filter(Boolean),
  }
})

const webGames = captured.WEB_GAMES.map((entry) => ({
  id: entry.id,
  name: entry.name,
  url: entry.url,
  category: entry.category || captured.WEB_GAME_CATEGORY[entry.id] || 'other',
  adult: Boolean(entry.adult),
}))

writeJson(path.join(GAMING_OUT, 'stores.json'), stores)
writeJson(path.join(GAMING_OUT, 'webgames.json'), webGames)

const platformFile = path.join(ROOT, 'vendor', 'netstar-core', 'data', 'platforms.json')
const platformDoc = JSON.parse(fs.readFileSync(platformFile, 'utf8'))
const platforms = (platformDoc.platforms || []).map((platform) => ({
  slug: platform.slug,
  name: platform.name,
  category: platform.category,
}))
writeJson(path.join(GAMES_OUT, 'platforms.json'), platforms)

console.log(`stores: ${stores.length}`)
console.log(`web games: ${webGames.length}`)
console.log(`platforms: ${platforms.length}`)
