'use strict'

const fs = require('node:fs')
const path = require('node:path')
const { app, nativeImage, shell } = require('electron')

const apps = require('./apps')
const favicons = require('./favicons')
const { launchMaximized } = require('./launch-maximized')
const programs = require('./programs')
const parental = require('./parental')
const recomps = require('./recomps')
const storefronts = require('./storefronts')
const padGuard = require('./pad-guard')

const PROGRAM_FILES = process.env.ProgramFiles || 'C:\\Program Files'
const PROGRAM_FILES_X86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)'
const LOCAL_APPDATA = process.env.LOCALAPPDATA || ''

// The Gaming tab's launchers are a fixed set, in this order: every one here is always on the tab,
// whether or not it is installed. One whose executable is found at a usual install place, or in the
// Apps tab (which is how a launcher installed anywhere else turns up), is live and carries the name
// and logo that entry has. One with a shop address but no client on this PC opens that address
// instead, so a storefront without its launcher installed is still one click from its games. Another
// storefront is one more line here.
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
    url: 'https://store.steampowered.com/',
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
    url: 'https://heroicgameslauncher.com/',
  },
  // RecompLauncher is a launcher rather than a shop, but it sits among the stores because that is
  // where it is pressed: its Recomps chip on the Games tab reads the library this tile opens. Where
  // its program is found comes from the recomps module, so the tile and that chip cannot disagree.
  {
    id: 'recomplauncher',
    name: 'RecompLauncher',
    names: ['recomplauncher', 'recomp launcher'],
    paths: recomps.launcherPaths(),
    url: 'https://github.com/elripalda/RecompLauncher/releases/latest',
  },
  {
    id: 'epic',
    name: 'Epic Games',
    names: ['epic games launcher', 'epicgameslauncher', 'epic games'],
    paths: [
      path.join(PROGRAM_FILES_X86, 'Epic Games', 'Launcher', 'Portal', 'Binaries', 'Win64', 'EpicGamesLauncher.exe'),
      path.join(PROGRAM_FILES, 'Epic Games', 'Launcher', 'Portal', 'Binaries', 'Win64', 'EpicGamesLauncher.exe'),
    ],
    url: 'https://store.epicgames.com/',
  },
  {
    id: 'gog',
    name: 'GOG Galaxy',
    names: ['gog galaxy', 'galaxyclient', 'gog'],
    paths: [
      path.join(PROGRAM_FILES_X86, 'GOG Galaxy', 'GalaxyClient.exe'),
      path.join(PROGRAM_FILES, 'GOG Galaxy', 'GalaxyClient.exe'),
      LOCAL_APPDATA && path.join(LOCAL_APPDATA, 'Programs', 'GOG Galaxy', 'GalaxyClient.exe'),
    ],
    url: 'https://www.gog.com/galaxy',
  },
  {
    id: 'ubisoft',
    name: 'Ubisoft Connect',
    names: ['ubisoft connect', 'ubisoftconnect', 'uplay'],
    paths: [
      path.join(PROGRAM_FILES_X86, 'Ubisoft', 'Ubisoft Game Launcher', 'UbisoftConnect.exe'),
      path.join(PROGRAM_FILES, 'Ubisoft', 'Ubisoft Game Launcher', 'UbisoftConnect.exe'),
    ],
    url: 'https://ubisoftconnect.com/',
  },
  {
    id: 'ea',
    name: 'EA app',
    names: ['ea app', 'ea desktop', 'eadesktop', 'origin'],
    paths: [
      path.join(PROGRAM_FILES, 'Electronic Arts', 'EA Desktop', 'EA Desktop', 'EADesktop.exe'),
      path.join(PROGRAM_FILES_X86, 'Electronic Arts', 'EA Desktop', 'EA Desktop', 'EADesktop.exe'),
      path.join(PROGRAM_FILES_X86, 'Origin', 'Origin.exe'),
    ],
    url: 'https://www.ea.com/ea-app',
  },
  {
    id: 'amazon',
    name: 'Amazon Games',
    names: ['amazon games', 'amazon games app', 'amazon games launcher'],
    paths: [LOCAL_APPDATA && path.join(LOCAL_APPDATA, 'Amazon Games', 'App', 'Amazon Games.exe')],
    url: 'https://gaming.amazon.com/',
  },
  {
    id: 'itch',
    name: 'itch.io',
    names: ['itch', 'itch.io'],
    paths: [
      LOCAL_APPDATA && path.join(LOCAL_APPDATA, 'Programs', 'itch', 'itch.exe'),
      LOCAL_APPDATA && path.join(LOCAL_APPDATA, 'itch', 'itch.exe'),
    ],
    url: 'https://itch.io/app',
  },
  // Flashpoint keeps a browser-game archive rather than a library this tab can read, so the tile is
  // its launcher: one install holds tens of thousands of played-in-the-browser games and animations.
  {
    id: 'flashpoint',
    name: 'Flashpoint',
    names: ['flashpoint', 'flashpoint archive', 'flashpoint infinity'],
    paths: [
      LOCAL_APPDATA && path.join(LOCAL_APPDATA, 'Flashpoint', 'Flashpoint.exe'),
      LOCAL_APPDATA && path.join(LOCAL_APPDATA, 'Programs', 'Flashpoint', 'Flashpoint.exe'),
      path.join('C:\\', 'Flashpoint', 'Flashpoint.exe'),
      path.join(PROGRAM_FILES, 'Flashpoint', 'Flashpoint.exe'),
    ],
    url: 'https://flashpointarchive.org/',
  },
  {
    id: 'battlenet',
    name: 'Battle.net',
    names: ['battle.net', 'battlenet'],
    paths: [
      path.join(PROGRAM_FILES_X86, 'Battle.net', 'Battle.net Launcher.exe'),
      path.join(PROGRAM_FILES, 'Battle.net', 'Battle.net Launcher.exe'),
    ],
    url: 'https://download.battle.net/',
  },
  {
    id: 'rockstar',
    name: 'Rockstar',
    names: ['rockstar games launcher', 'rockstargameslauncher'],
    paths: [
      path.join(PROGRAM_FILES, 'Rockstar Games', 'Launcher', 'Launcher.exe'),
      path.join(PROGRAM_FILES_X86, 'Rockstar Games', 'Launcher', 'Launcher.exe'),
    ],
    url: 'https://socialclub.rockstargames.com/rockstar-games-launcher',
  },
  // The adult storefronts are shops and downloaders rather than launchers with a library to read, so
  // their tile is the shop itself. They are the ones parental controls hide.
  { id: 'nutaku', name: 'Nutaku', names: ['nutaku'], paths: [], url: 'https://www.nutaku.net/', adult: true },
  { id: 'kagura', name: 'Kagura Games', names: ['kagura games'], paths: [], url: 'https://www.kaguragames.com/', adult: true },
  { id: 'dlsite', name: 'DLsite', names: ['dlsite', 'dlsite nest'], paths: [], url: 'https://www.dlsite.com/', adult: true },
  { id: 'jast', name: 'JAST USA', names: ['jast usa', 'jastusa'], paths: [], url: 'https://jastusa.com/', adult: true },
  { id: 'mangagamer', name: 'MangaGamer', names: ['mangagamer'], paths: [], url: 'https://www.mangagamer.com/', adult: true },
]

// The web games. They used to sit on the Web tab as websites, but they are games: they live on the
// Games tab now and open in Brave's app mode, exactly as the sites on the Entertainment tab do.
const WEB_GAMES = [
  // The arcades and portals.
  { id: 'poki', name: 'Poki', url: 'https://poki.com/' },
  { id: 'crazygames', name: 'CrazyGames', url: 'https://www.crazygames.com/' },
  { id: 'newgrounds', name: 'Newgrounds', url: 'https://www.newgrounds.com/' },
  { id: 'armor-games', name: 'Armor Games', url: 'https://armorgames.com/' },
  { id: 'kongregate', name: 'Kongregate', url: 'https://www.kongregate.com/' },
  { id: 'game-jolt', name: 'Game Jolt', url: 'https://gamejolt.com/' },
  { id: 'miniclip', name: 'Miniclip', url: 'https://www.miniclip.com/' },
  { id: 'coolmath-games', name: 'Coolmath Games', url: 'https://www.coolmathgames.com/' },
  { id: 'y8', name: 'Y8', url: 'https://www.y8.com/' },
  { id: 'friv', name: 'Friv', url: 'https://www.friv.com/' },
  { id: 'silvergames', name: 'Silvergames', url: 'https://www.silvergames.com/' },
  { id: 'addicting-games', name: 'Addicting Games', url: 'https://www.addictinggames.com/' },
  { id: 'agame', name: 'Agame', url: 'https://www.agame.com/' },
  { id: 'nitrome', name: 'Nitrome', url: 'https://www.nitrome.com/' },
  { id: 'html5games', name: 'HTML5 Games', url: 'https://html5games.com/' },
  { id: 'kizi', name: 'Kizi', url: 'https://www.kizi.com/' },
  { id: 'primarygames', name: 'PrimaryGames', url: 'https://www.primarygames.com/' },
  { id: 'gamesgames', name: 'Gamesgames', url: 'https://www.gamesgames.com/' },
  { id: 'spele', name: 'Spele', url: 'https://www.spele.nl/' },
  { id: 'gameflare', name: 'Gameflare', url: 'https://www.gameflare.com/' },
  { id: 'freeonlinegames', name: 'Free Online Games', url: 'https://www.freeonlinegames.com/' },
  { id: 'pogo', name: 'Pogo', url: 'https://www.pogo.com/' },
  { id: 'neopets', name: 'Neopets', url: 'https://www.neopets.com/' },
  { id: '4399', name: '4399', url: 'https://www.4399.com/' },
  { id: 'internet-arcade', name: 'Internet Arcade', url: 'https://archive.org/details/internetarcade' },
  // The worlds and the browser games with their own site.
  { id: 'roblox', name: 'Roblox', url: 'https://www.roblox.com/' },
  { id: 'minecraft-classic', name: 'Minecraft Classic', url: 'https://classic.minecraft.net/' },
  { id: 'slither', name: 'Slither.io', url: 'https://slither.io/' },
  { id: 'agar', name: 'Agar.io', url: 'https://agar.io/' },
  { id: 'diep', name: 'Diep.io', url: 'https://diep.io/' },
  { id: 'shellshock', name: 'Shell Shockers', url: 'https://shellshock.io/' },
  { id: 'krunker', name: 'Krunker', url: 'https://krunker.io/' },
  { id: 'zombs-royale', name: 'Zombs Royale', url: 'https://zombsroyale.io/' },
  { id: 'venge', name: 'Venge', url: 'https://venge.io/' },
  { id: 'bloxd', name: 'Bloxd.io', url: 'https://bloxd.io/' },
  // The games that are played with other people.
  { id: 'chess-com', name: 'Chess.com', url: 'https://www.chess.com/' },
  { id: 'lichess', name: 'Lichess', url: 'https://lichess.org/' },
  { id: 'board-game-arena', name: 'Board Game Arena', url: 'https://boardgamearena.com/' },
  { id: 'skribbl', name: 'Skribbl.io', url: 'https://skribbl.io/' },
  { id: 'gartic-phone', name: 'Gartic Phone', url: 'https://garticphone.com/' },
  { id: 'codenames', name: 'Codenames', url: 'https://codenames.game/' },
  // The puzzles and the ones to pass five minutes with.
  { id: 'geo-guessr', name: 'GeoGuessr', url: 'https://www.geoguessr.com/' },
  { id: 'seterra', name: 'Seterra', url: 'https://seterra.com/' },
  { id: 'nyt-games', name: 'NYT Games', url: 'https://www.nytimes.com/games' },
  { id: 'sudoku', name: 'Sudoku.com', url: 'https://sudoku.com/' },
  { id: '2048', name: '2048', url: 'https://play2048.co/' },
  { id: 'minesweeper', name: 'Minesweeper', url: 'https://minesweeper.online/' },
  { id: 'solitaired', name: 'Solitaired', url: 'https://solitaired.com/' },
  { id: 'cardgames-io', name: 'CardGames.io', url: 'https://cardgames.io/' },
  { id: 'tetris', name: 'Tetris', url: 'https://tetris.com/play-tetris' },
]

// The games Steam has installed. A launcher tile is not a game, so the Steam library is read from
// the manifests Steam keeps: every library folder the client knows about, then each game's name and
// the cover Steam cached for it. A game installed on a second drive turns up the same way.
const STEAM_LIMIT = 120
// Steam's own runtimes ride in the same manifests but play nothing.
const NOT_A_GAME = /(^proton|steam linux runtime|common redistributables|steamworks common)/i

const steamCovers = new Map() // appid -> data URL

function steamClients() {
  const steam = CATALOG.find((entry) => entry.id === 'steam')
  const found = []
  for (const target of steam.paths.map(expand)) {
    if (!exists(target)) continue
    const root = path.dirname(target)
    if (!found.includes(root)) found.push(root)
  }
  return found
}

function vdfPaths(text) {
  const paths = []
  const pattern = /"path"\s+"([^"]+)"/g
  let match
  while ((match = pattern.exec(text)) !== null) paths.push(match[1].replace(/\\\\/g, '\\'))
  return paths
}

// The Steam libraries on this PC: the client's own folder, plus every folder libraryfolders.vdf
// lists, which is how a game installed on another drive gets here.
function steamLibraries(clients) {
  const libraries = []
  for (const client of clients) {
    if (!libraries.includes(client)) libraries.push(client)
    const file = path.join(client, 'steamapps', 'libraryfolders.vdf')
    let text = ''
    try {
      text = fs.readFileSync(file, 'utf8')
    } catch {
      continue
    }
    for (const library of vdfPaths(text)) if (!libraries.includes(library)) libraries.push(library)
  }
  return libraries
}

function steamManifest(file) {
  let text = ''
  try {
    text = fs.readFileSync(file, 'utf8')
  } catch {
    return null
  }
  const pick = (key) => {
    const match = text.match(new RegExp(`"${key}"\\s+"([^"]*)"`))
    return match ? match[1] : ''
  }
  const appid = pick('appid')
  const name = pick('name')
  if (!appid || !name) return null
  if (NOT_A_GAME.test(name) || /^steamworks shared$/i.test(pick('installdir'))) return null
  return { appid, name }
}

// Steam's cached cover for a game, shrunk to a tile's size: the portrait cover when the client has
// it, its wider header when it does not, and a lettered tile only when neither is there.
function steamCover(client, appid) {
  if (steamCovers.has(appid)) return steamCovers.get(appid)
  let url = ''
  for (const file of ['library_600x900.jpg', 'header.jpg']) {
    const target = path.join(client, 'appcache', 'librarycache', appid, file)
    if (!exists(target)) continue
    try {
      const image = nativeImage.createFromPath(target)
      // A tile's cover is a hundred pixels tall on the biggest layout, so this is already sharp and
      // a whole library of them still crosses the IPC in one go.
      if (!image.isEmpty()) url = image.resize({ width: 120 }).toDataURL()
    } catch {
      url = ''
    }
    if (url) break
  }
  steamCovers.set(appid, url)
  return url
}

// Every installed Steam game, A to Z. Read afresh on each listing, so a game bought or uninstalled
// while NetShell runs turns up (or goes) on the next open.
function installedSteamGames() {
  const clients = steamClients()
  const games = []
  const seen = new Set()
  for (const library of steamLibraries(clients)) {
    const apps = path.join(library, 'steamapps')
    let files = []
    try {
      files = fs.readdirSync(apps)
    } catch {
      continue
    }
    for (const file of files.sort()) {
      if (!/^appmanifest_\d+\.acf$/i.test(file)) continue
      const manifest = steamManifest(path.join(apps, file))
      if (!manifest || seen.has(manifest.appid)) continue
      seen.add(manifest.appid)
      games.push({
        id: `steam:${manifest.appid}`,
        kind: 'store',
        store: 'Steam',
        name: manifest.name,
        // Steam starts a game from its id, so this is the whole of launching one.
        target: `steam://rungameid/${manifest.appid}`,
        launch: 'url',
        cover: clients.length ? steamCover(clients[0], manifest.appid) : '',
      })
    }
  }
  games.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
  return games.slice(0, STEAM_LIMIT)
}

// Icons are read once per run: this list is asked for when the launcher opens its page.
const icons = new Map() // executable -> data URL

// A launcher's own mark. It wins over the executable's icon: Windows hands back a small icon, which
// looks soft on a TV, while these are the launchers' real logos.
const ASSETS = path.join(__dirname, '..', 'assets')
const BUNDLED_LOGOS = {
  steam: path.join(ASSETS, 'steam.svg'),
  heroic: path.join(ASSETS, 'heroic.png'),
}
// The storefront marks, one file per catalog id, so a shop can be given its logo by dropping a file
// in — an SVG drawn by hand or a PNG taken from the shop's own icon. One without a file here wears
// its shop's own favicon instead.
const STORE_LOGOS = path.join(ASSETS, 'store')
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

function logoFile(id) {
  if (BUNDLED_LOGOS[id]) return BUNDLED_LOGOS[id]
  for (const extension of ['.svg', '.png']) {
    const file = path.join(STORE_LOGOS, `${id}${extension}`)
    if (exists(file)) return file
  }
  return ''
}

function bundledLogo(id) {
  const file = logoFile(id)
  if (!file) return ''
  if (logos.has(id)) return logos.get(id)
  let url = ''
  try {
    const type = path.extname(file).toLowerCase() === '.svg' ? 'image/svg+xml' : 'image/png'
    url = `data:${type};base64,${fs.readFileSync(file).toString('base64')}`
  } catch {
    url = ''
  }
  logos.set(id, url)
  return url
}

// A storefront with no bundled mark wears the shop's own icon, fetched the way the web games' are:
// the cached one now, and a fresh one on the next open when this is the first look.
function storeFavicon(url, name) {
  const known = favicons.peek(url)
  if (known) return known
  favicons.refresh(url)
  return favicons.letter(url, name)
}

// What the last listing found, so pressing a launcher does not rebuild the list (and refresh the web
// games' favicons) just to read a target that is already known.
let snapshot = null

// A game the stores scanned in is not the user's own entry, so what the Edit dialog changes about it
// is kept beside the scanner rather than in it: a name and whether it asks for the pad guard, keyed
// by the id the scanner gives it. The store itself is never written to.
let overrides = null

function overridesFile() {
  return path.join(app.getPath('userData'), 'store-games.json')
}

function loadOverrides() {
  if (overrides) return overrides
  try {
    const data = JSON.parse(fs.readFileSync(overridesFile(), 'utf8'))
    overrides = data && typeof data.games === 'object' && data.games ? data.games : {}
  } catch {
    overrides = {}
  }
  return overrides
}

function saveOverrides() {
  try {
    fs.mkdirSync(path.dirname(overridesFile()), { recursive: true })
    fs.writeFileSync(overridesFile(), `${JSON.stringify({ games: overrides }, null, 2)}\n`, 'utf8')
  } catch {
    // The edit still shows for this run; it is remembered next time only when the write works.
  }
}

/**
 * A scanned game with what the Edit dialog changed about it, and the scanner's own name kept beside
 * it as `noticeName` so typing that name back is how an override is undone.
 */
function withOverride(game) {
  // The scanner's own name and the default (guarded) come first, so an override that has just been
  // removed really goes back to them instead of leaving the last edited values in place.
  const next = { ...game, noticeName: game.noticeName || game.name, padGuard: true }
  next.name = next.noticeName
  const override = loadOverrides()[game.id]
  if (!override) return next
  if (override.name) next.name = override.name
  if (typeof override.padGuard === 'boolean') next.padGuard = override.padGuard
  return next
}

async function list() {
  let apps = []
  try {
    apps = (await programs.list()).programs
  } catch {
    // the Apps list only widens what is found; the usual install places still count
  }
  // The adult stores belong to the X-rated section, which only exists once a PIN has been set and the
  // switch is off. While it does not, they are left out of the list itself: not drawn, and their
  // names never reach the page.
  const parentalControls = await parental.state().catch(() => ({ pinSet: false, hidden: false }))
  const xratedGone = !parentalControls.pinSet || parentalControls.hidden
  const games = []
  for (const entry of CATALOG) {
    if (xratedGone && entry.adult) continue
    const added = inApps(entry, apps)
    const target = added ? added.target : entry.paths.map(expand).find(exists) || ''
    const bundled = bundledLogo(entry.id)
    // Nothing to read an icon from until the launcher is there; then its shop's icon, then its
    // initial, stands in.
    const icon =
      bundled || (target && ((added && added.icon) || (await iconOf(target)))) || (entry.url ? storeFavicon(entry.url, entry.name) : '')
    games.push({
      id: entry.id,
      name: entry.name,
      target,
      // The shop the tile opens when its client is not installed here.
      url: entry.url || '',
      // Adult shops get their own chip on the Games tab, and parental controls take them away.
      adult: Boolean(entry.adult),
      icon,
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
  // Behind the list, a few at a time: the Web chip ships fifty games, and asking for every icon at
  // once floods the network and rewrites the icon cache that many times in a row.
  refreshWebGameIcons()

  // The games the stores have installed here, drawn under the launchers: Steam's read from its own
  // manifests, the rest from wherever each storefront keeps its list.
  const installed = [...installedSteamGames(), ...(await storefronts.installed())].map(withOverride)
  installed.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
  for (const game of installed) {
    if (game.cover || game.icon) continue
    // A store that gives its games a folder and an exe has an icon to read from it.
    if (game.launch === 'exe' && game.target) game.icon = await iconOf(game.target)
  }

  snapshot = { games, webGames, installed }
  return snapshot
}

const ICON_BATCH = 6

/** Fetches the missing web game icons a batch at a time, without holding the list up behind them. */
async function refreshWebGameIcons() {
  for (let index = 0; index < WEB_GAMES.length; index += ICON_BATCH) {
    const batch = WEB_GAMES.slice(index, index + ICON_BATCH)
    await Promise.all(batch.map((entry) => favicons.refresh(entry.url).catch(() => {})))
  }
}

/**
 * The Edit dialog for a game the stores scanned in: a name and the pad guard are kept as an override
 * beside the scanner, never written into it, and the answer is the whole scanned list so the grid can
 * be redrawn from one reply.
 */
async function updateScanned(id, input = {}) {
  const key = String(id || '')
  const found = snapshot || (await list())
  const game = (found.installed || []).find((item) => item.id === key)
  if (!game) return { ok: false, error: 'That game is not here.' }

  const stored = loadOverrides()
  const next = { ...(stored[key] || {}) }
  const name = String(input.name || '').trim()
  // Typed back to the store's own name, the override is dropped rather than kept as a copy of it.
  if (name && name !== game.noticeName) next.name = name
  else delete next.name
  const wasGuarded = game.padGuard !== false
  // Guarded is the default, so only the opt-out is written down: switching it back on clears the
  // line rather than leaving a copy of the default in the file.
  if (typeof input.padGuard === 'boolean') {
    if (input.padGuard === false) next.padGuard = false
    else delete next.padGuard
  }

  if (Object.keys(next).length > 0) stored[key] = next
  else delete stored[key]
  saveOverrides()

  Object.assign(game, withOverride({ ...game }))
  // Switched off, the guard goes with it: whatever its last launch wrote down is dropped and any of
  // its windows still held are let go, so a restart does not keep the pad away on its behalf.
  if (wasGuarded && game.padGuard === false && game.launch === 'exe') await padGuard.forget(game.target)
  return { ok: true, games: found.installed }
}

// A store's own protocol link (steam://, uplay://, com.epicgames.launcher://) is how its games are
// started, so the launcher is what plays them rather than NetShell finding an exe.
async function openStoreTarget(target) {
  try {
    await shell.openExternal(String(target))
  } catch {
    return { ok: false, error: 'That store could not start the game.' }
  }
  return { ok: true }
}

async function launch(id) {
  const key = String(id || '')
  // A web game opens in Brave's app mode, the same path a website on the Web tab takes.
  if (key.startsWith('web:')) {
    const entry = WEB_GAMES.find((item) => `web:${item.id}` === key)
    if (!entry) return { ok: false, error: 'That web game is not here.' }
    return apps.launchUrl(entry.url)
  }

  const found = snapshot || (await list())

  // A game a storefront has installed: its exe is started, or its store is asked to start it.
  const mine = (found.installed || []).find((item) => item.id === key)
  if (mine) {
    if (!mine.target) return { ok: false, error: `${mine.name} is not installed here.` }
    // A store game started from its own exe asks for the pad guard the way a game added by hand
    // does. One started through the store's protocol link has no exe to hold by name — the store's
    // launcher is what starts it — so the switch is not offered for those.
    const guarded = mine.launch === 'exe' && mine.padGuard !== false
    if (guarded) await padGuard.arm(mine.name, mine.target)
    const result = mine.launch === 'url' ? await openStoreTarget(mine.target) : await launchMaximized(mine.target)
    if (guarded && !result.ok) padGuard.cancel()
    return result
  }

  const game = found.games.find((item) => item.id === key)
  if (!game) return { ok: false, error: 'That app is not installed.' }
  // A storefront with no client on this PC opens its shop, so the tile is never a dead end.
  if (!game.target && game.url) return apps.launchUrl(game.url)
  // openPath starts the executable, or follows a shortcut; the helper then maximizes its window.
  return launchMaximized(game.target)
}

module.exports = { list, launch, updateScanned, overridesFile, WEB_GAMES }
