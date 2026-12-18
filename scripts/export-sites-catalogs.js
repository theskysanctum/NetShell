'use strict'

// Exports the site catalogs that NetStar Shell ships into JSON for the Go
// sites service (internal/core/sites). Run from the repository root:
//
//   node scripts/export-sites-catalogs.js
//
// The Electron files stay the source of truth. The lists of sites, the web
// apps, their categories, the FMHY sorts, the shipped marks and the Adult
// block list are read from them here and written under
// internal/core/sites/data/.

const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const root = path.join(__dirname, '..')
const outDir = path.join(root, 'internal', 'core', 'sites', 'data')
const marksDir = path.join(outDir, 'marks')

function read(rel) {
  return fs.readFileSync(path.join(root, rel), 'utf8')
}

// Reads one JavaScript literal (array or object) assigned to `const NAME = ...`
// out of apps.js without running the rest of the Electron module.
function extractLiteral(source, name) {
  const marker = `const ${name} =`
  const at = source.indexOf(marker)
  if (at < 0) throw new Error(`Could not find ${name} in electron/apps.js`)
  let i = at + marker.length
  while (i < source.length && /\s/.test(source[i])) i += 1
  const start = i
  const open = source[i]
  if (open !== '[' && open !== '{') throw new Error(`${name} is not an array or object literal`)
  let depth = 0
  let quote = ''
  while (i < source.length) {
    const c = source[i]
    const next = source[i + 1]
    if (quote) {
      if (c === '\\') {
        i += 2
        continue
      }
      if (c === quote) quote = ''
      i += 1
      continue
    }
    if (c === '/' && next === '/') {
      const end = source.indexOf('\n', i)
      i = end < 0 ? source.length : end + 1
      continue
    }
    if (c === '/' && next === '*') {
      const end = source.indexOf('*/', i + 2)
      i = end < 0 ? source.length : end + 2
      continue
    }
    if (c === "'" || c === '"' || c === '`') {
      quote = c
      i += 1
      continue
    }
    if (c === '[' || c === '{') depth += 1
    else if (c === ']' || c === '}') {
      depth -= 1
      if (depth === 0) return source.slice(start, i + 1)
    }
    i += 1
  }
  throw new Error(`Unterminated literal for ${name}`)
}

function hostOf(url) {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, '').replace(/\.$/, '')
  } catch {
    return ''
  }
}

function sitesOf(module) {
  if (Array.isArray(module)) return module
  if (module && Array.isArray(module.sites)) return module.sites
  return []
}

function main() {
  const fmhyModule = require(path.join(root, 'electron', 'fmhy-sites.js'))
  const fmhySites = sitesOf(fmhyModule)
  const fmhySorts = Array.isArray(fmhyModule) ? {} : fmhyModule.sorts || {}
  const xrated = sitesOf(require(path.join(root, 'electron', 'xrated-sites.js')))
  const shopping = sitesOf(require(path.join(root, 'electron', 'shopping-sites.js')))
  const indexSites = sitesOf(require(path.join(root, 'electron', 'index-sites.js')))
  const megathread = sitesOf(require(path.join(root, 'electron', 'megathread-sites.js')))
  const adultGames = sitesOf(require(path.join(root, 'electron', 'adultgames-sites.js')))

  const source = read('electron/apps.js')
  const sandbox = {
    FMHY_SITES: fmhySites,
    INDEX_SITES: indexSites,
    MEGATHREAD_SITES: megathread,
  }
  const evaluate = (name) => {
    const literal = extractLiteral(source, name)
    return vm.runInNewContext(`(${literal})`, sandbox, { timeout: 5000 })
  }
  const core = evaluate('CORE_WEBSITES')
  const webApps = evaluate('DEFAULT_WEB_APPS')
  const webAppCategory = evaluate('WEB_APP_CATEGORY')

  if (!Array.isArray(core) || core.length < 1000) throw new Error(`CORE_WEBSITES looks wrong (${core && core.length})`)
  if (!Array.isArray(webApps) || webApps.length < 50) throw new Error(`DEFAULT_WEB_APPS looks wrong (${webApps && webApps.length})`)
  if (!webAppCategory || typeof webAppCategory !== 'object') throw new Error('WEB_APP_CATEGORY looks wrong')

  // The Adult block list: the shelf's own hosts plus the community snapshots,
  // the same set adult-proxy.blockedHosts() builds.
  const general = new Set(fmhySites.map(hostOf).filter(Boolean))
  const loopback = /^(localhost|127\.0\.0\.1|\[::1\]|::1)$/
  const found = new Set()
  for (const row of [...xrated, ...adultGames]) {
    const host = hostOf(row && row.url)
    if (!host || general.has(host) || loopback.test(host)) continue
    found.add(host)
  }
  const allow = ['theindex.moe', 'kawaiifu.com', 'limetorrents.lol']
  const allowed = (name) => allow.some((keep) => name === keep || name.endsWith(`.${keep}`))
  for (const file of ['adult-community.txt', 'gambling-community.txt']) {
    const text = read(path.join('electron', 'data', file))
    for (const line of text.split('\n')) {
      const name = line.trim().toLowerCase()
      if (name && !allowed(name)) found.add(name)
    }
  }
  const adultHosts = [...found].sort()

  fs.mkdirSync(outDir, { recursive: true })
  const catalog = {
    core,
    shopping,
    xrated,
    webApps,
    webAppCategory,
    fmhySorts,
    adultHosts,
  }
  fs.writeFileSync(path.join(outDir, 'catalog.json'), `${JSON.stringify(catalog)}\n`)

  // The shipped marks (assets/sites/<id>.svg|png), copied next to the data so
  // the Go package can embed them. Only a few exist.
  fs.rmSync(marksDir, { recursive: true, force: true })
  const marksSource = path.join(root, 'assets', 'sites')
  let marks = 0
  if (fs.existsSync(marksSource)) {
    fs.mkdirSync(marksDir, { recursive: true })
    for (const name of fs.readdirSync(marksSource)) {
      const extension = path.extname(name).toLowerCase()
      if (extension !== '.svg' && extension !== '.png') continue
      fs.copyFileSync(path.join(marksSource, name), path.join(marksDir, name))
      marks += 1
    }
  }

  console.log(
    `sites: core ${core.length}, shopping ${shopping.length}, xrated ${xrated.length}, ` +
      `web apps ${webApps.length}, adult hosts ${adultHosts.length}, marks ${marks}`,
  )
}

main()
