'use strict'

const fs = require('node:fs')
const path = require('node:path')
const { app } = require('electron')

const apps = require('./apps')
const favicons = require('./favicons')
const { launchMaximized } = require('./launch-maximized')
const programs = require('./programs')
const parental = require('./parental')
// The browser games FMHY's gaming page files by genre: each row carries the category it is drawn
// under, so the Web chip's strip sorts them without a second table in here.
const WEB_GAMES_FMHY = require('./webgames-sites')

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
  // RecompLauncher is a launcher rather than a shop, so its tile opens its own window; its usual
  // per-user and per-machine install places are enough to find it.
  {
    id: 'recomplauncher',
    name: 'RecompLauncher',
    names: ['recomplauncher', 'recomp launcher'],
    paths: [
      LOCAL_APPDATA && path.join(LOCAL_APPDATA, 'RecompLauncher', 'recomplauncher.exe'),
      path.join(PROGRAM_FILES, 'RecompLauncher', 'recomplauncher.exe'),
      path.join(PROGRAM_FILES_X86, 'RecompLauncher', 'recomplauncher.exe'),
    ],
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

// The adult browser games and portals, drawn on the Games tab's Adult chip beside the adult shops.
// The shops NetShell already ships (Nutaku, DLsite, Kagura, JAST, MangaGamer) and the adult sites on the
// Entertainment tab (Gamcore, F95zone, Nutaku) are not repeated here: one site is one tile, and the
// chip that is open is the place to find it.
const ADULT_WEB_GAMES = [
  { id: 'bestporngames', name: 'Best Porn Games', url: 'https://bestporngames.com/', adult: true },
  { id: 'funny-games-adult', name: 'Funny Games · Adult', url: 'https://www.funny-games.biz/adult.html', adult: true },
  { id: 'mopoga', name: 'Mopoga', url: 'https://mopoga.com/', adult: true },
  { id: 'lewdzone', name: 'Lewdzone', url: 'https://lewdzone.com/', adult: true },
  { id: 'hentai-heroes', name: 'Hentai Heroes', url: 'https://www.hentaiheroes.com/', adult: true },
  { id: 'playclassic-adult', name: 'Play Classic · Adult', url: 'https://playclassic.games/theme/adult', adult: true },
  { id: 'itch-adult', name: 'itch.io · Adult', url: 'https://itch.io/games/tag-adult', adult: true },
  { id: 'lustnexus', name: 'LustNexus', url: 'https://lustnexus.com/', adult: true },
  { id: 'sexgames-cc', name: 'SexGames.cc', url: 'https://www.sexgames.cc/', adult: true },
  { id: 'comdotgame', name: 'Comdotgame', url: 'https://www.comdotgame.com/', adult: true },
  { id: 'lewd-ninja', name: 'Lewd.ninja', url: 'https://lewdninja.com/', adult: true },
  { id: 'games-of-desire', name: 'Games of Desire', url: 'https://www.gamesofdesire.com/', adult: true },
  { id: 'erogames', name: 'EroGames', url: 'https://www.erogames.com/', adult: true },
  // The communities, forums and hubs the portals point at: F95zone and its neighbours, where the games
  // are catalogued, patched and talked over rather than just listed.
  { id: 'f95zone', name: 'F95zone', url: 'https://f95zone.to/', adult: true },
  { id: 'lewdcorner', name: 'LewdCorner', url: 'https://lewdcorner.com/', adult: true },
  { id: 'loverslab', name: 'LoversLab', url: 'https://www.loverslab.com/', adult: true },
  { id: 'fenoxo-forums', name: 'Fenoxo Forums', url: 'https://forum.fenoxo.com/', adult: true },
  { id: 'fenoxo-games', name: 'Fenoxo Games', url: 'https://www.fenoxo.com/play-games/', adult: true },
  { id: 'im3d', name: 'im3D', url: 'https://im3d.com/', adult: true },
  { id: 'eroticgames', name: 'EroticGames.com', url: 'https://www.eroticgames.com/', adult: true },
  { id: 'sexgames-xxx', name: 'SexGames.xxx', url: 'https://sexgames.xxx/', adult: true },
  // More portals, then the niches that the big portals file too shallowly: otome and furry have shelves
  // of their own. FapForFun answers a challenge to anything without a browser, so a fetch sees its
  // interstitial while Brave gets the site.
  { id: 'fapforfun', name: 'FapForFun', url: 'https://fapforfun.net/', adult: true },
  { id: 'lewdspot', name: 'Lewdspot', url: 'https://lewdspot.com/', adult: true },
  { id: 'hentaigames-app', name: 'Hentai Games', url: 'https://www.hentaigames.app/', adult: true },
  { id: 'otome', name: 'Otome', url: 'https://otome.com/', adult: true },
  { id: 'otome-games', name: 'Otome Games Online', url: 'https://otome.gg/', adult: true },
  { id: 'playfurrygames', name: 'PlayFurryGames', url: 'https://playfurrygames.com/', adult: true },
  { id: 'kemono-games', name: 'Kemono Games', url: 'https://kemono.games/', adult: true },
  // Every other site Best Porn Games lists, one tile each: see electron/adultgames-sites.js.
  // `npm run adultgames` rereads its front page and rewrites that file.
  ...require('./adultgames-sites'),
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
  // The rest of the browser games, harvested from FMHY's gaming page: see electron/webgames-sites.js.
  // They carry their own category, the same ids the Games strip uses.
  ...WEB_GAMES_FMHY,
  // The adult browser games. They are web games like the rest — they open in Brave's app mode — but
  // they are only in the list while the parental section is open, so a locked launcher has neither
  // their names nor their addresses to draw.
  ...ADULT_WEB_GAMES,
]

// Where each shipped web game sits on the Games tab's Web category strip. The hand-added ones carry
// their own category in games.json; anything not named here is Other.
const WEB_GAME_CATEGORY = {
  poki: 'arcade',
  crazygames: 'arcade',
  newgrounds: 'arcade',
  'armor-games': 'arcade',
  kongregate: 'arcade',
  'game-jolt': 'arcade',
  miniclip: 'arcade',
  'coolmath-games': 'arcade',
  y8: 'arcade',
  friv: 'arcade',
  silvergames: 'arcade',
  'addicting-games': 'arcade',
  agame: 'arcade',
  nitrome: 'arcade',
  html5games: 'arcade',
  kizi: 'arcade',
  primarygames: 'arcade',
  gamesgames: 'arcade',
  spele: 'arcade',
  gameflare: 'arcade',
  freeonlinegames: 'arcade',
  pogo: 'arcade',
  neopets: 'arcade',
  4399: 'arcade',
  'internet-arcade': 'arcade',
  roblox: 'adventure',
  'minecraft-classic': 'adventure',
  slither: 'arcade',
  agar: 'arcade',
  diep: 'arcade',
  shellshock: 'action',
  krunker: 'action',
  'zombs-royale': 'action',
  venge: 'action',
  bloxd: 'adventure',
  'chess-com': 'strategy',
  lichess: 'strategy',
  'board-game-arena': 'tabletop',
  skribbl: 'tabletop',
  'gartic-phone': 'tabletop',
  codenames: 'tabletop',
  'geo-guessr': 'puzzle',
  seterra: 'puzzle',
  'nyt-games': 'puzzle',
  sudoku: 'puzzle',
  2048: 'puzzle',
  minesweeper: 'puzzle',
  solitaired: 'puzzle',
  'cardgames-io': 'tabletop',
  tetris: 'arcade',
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

async function list() {
  let apps = []
  try {
    apps = (await programs.list()).programs
  } catch {
    // the Apps list only widens what is found; the usual install places still count
  }
  // The adult stores belong to the Adult section, which only exists once a PIN has been set and the
  // switch is off. While it does not, they are left out of the list itself: not drawn, and their
  // names never reach the page.
  const parentalControls = await parental.state().catch(() => ({ pinSet: false, hidden: false, unlocked: false }))
  // The stores are allowed by the switch and opened by the session unlock; a locked launcher lists
  // them nowhere at all.
  const xratedGone = !parentalControls.pinSet || parentalControls.hidden || !parentalControls.unlocked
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
  const webGames = WEB_GAMES.filter((entry) => !(xratedGone && entry.adult)).map((entry) => ({
    id: `web:${entry.id}`,
    kind: 'web',
    // Shipped, so it is drawn like a launcher tile: permanent, with no edit or remove buttons.
    builtin: true,
    name: entry.name,
    url: entry.url,
    category: entry.category || WEB_GAME_CATEGORY[entry.id] || 'other',
    // The adult ones sit on the Adult chip, and parental controls take them away with the shops.
    adult: Boolean(entry.adult),
    icon: favicons.peek(entry.url) || favicons.letter(entry.url, entry.name),
  }))
  // Behind the list, a few at a time: the Web chip ships four hundred-odd games, and asking for every
  // icon at once floods the network and rewrites the icon cache that many times in a row. Icons already
  // in the cache are skipped, so only a first run, or a week's worth of them, does the round of fetches.
  refreshWebGameIcons(xratedGone)

  snapshot = { games, webGames }
  return snapshot
}

const ICON_BATCH = 6
const ICON_PAUSE_MS = 140
const ICON_NOTIFY_MS = 250

/**
 * Fetches the missing web game icons a batch at a time, without holding the list up behind them. An
 * adult game is not asked for while the parental section is shut: a locked launcher does not reach out
 * to those sites, and the tile is not in the list to wear the icon anyway.
 */
let iconRefresh = null
let iconRefreshIncludesAdult = false
let iconRefreshAgain = false

async function fetchWebGameIcons(xratedGone) {
  const wanted = WEB_GAMES.filter((entry) => !(xratedGone && entry.adult))
  for (let index = 0; index < wanted.length; index += ICON_BATCH) {
    const batch = wanted.slice(index, index + ICON_BATCH)
    await Promise.all(batch.map((entry) => favicons.refresh(entry.url).catch(() => {})))
    // A pause between batches keeps the fetches from crowding out the pointer while the launcher
    // is being used; icons already in the cache skip the fetch and cost nothing here.
    await new Promise((resolve) => setTimeout(resolve, ICON_PAUSE_MS))
  }
}

async function refreshWebGameIcons(xratedGone) {
  // One round of fetches at a time: the list is asked for on startup and again when the parental
  // section is opened, and a second round would only queue behind the first.
  if (iconRefresh) {
    // A round started while the Adult section was shut has no adult addresses in it, so unlocking
    // asks for a wider round that follows this one — the new tiles get their icons in this
    // session, not at the next restart.
    if (!xratedGone && !iconRefreshIncludesAdult) iconRefreshAgain = true
    return iconRefresh
  }
  const guard = (async () => {
    try {
      let includesAdult = !xratedGone
      do {
        iconRefreshIncludesAdult = includesAdult
        iconRefreshAgain = false
        await fetchWebGameIcons(!includesAdult)
        includesAdult = true
      } while (iconRefreshAgain)
    } finally {
      iconRefresh = null
      iconRefreshIncludesAdult = false
      iconRefreshAgain = false
    }
  })()
  iconRefresh = guard
  return guard
}

const iconListeners = new Set()

// A fetched icon reaches the drawn tiles through this, so the Adult tiles fill in one by one
// instead of waiting for the list to be asked for again.
function onGameIcons(callback) {
  iconListeners.add(callback)
}

let iconNotifyTimer = null
const iconDirty = new Set()

// The fetch reports the origin it just stored, so only the tiles on that origin are looked at:
// walking all eleven hundred for every icon would parse eleven hundred URLs per icon.
favicons.onChange((origin) => {
  if (!snapshot) return
  for (const game of snapshot.webGames) {
    if (!game.url.startsWith(origin)) continue
    const icon = favicons.peek(game.url)
    if (icon && icon !== game.icon) {
      game.icon = icon
      iconDirty.add(game)
    }
  }
  if (!iconDirty.size || iconNotifyTimer) return
  // Icons land a handful at a time; the tiles are told once per moment rather than once per icon,
  // so a first run does not rebuild the Games grid hundreds of times in a row.
  iconNotifyTimer = setTimeout(() => {
    iconNotifyTimer = null
    const icons = [...iconDirty].map((game) => ({ id: game.id, icon: game.icon }))
    iconDirty.clear()
    for (const callback of iconListeners) {
      try {
        callback(icons)
      } catch {
        // a listener that throws must not stop the others
      }
    }
  }, ICON_NOTIFY_MS)
})

async function launch(id) {
  const key = String(id || '')
  // A web game opens in Brave's app mode, the same path a website on the Web tab takes.
  if (key.startsWith('web:')) {
    const entry = WEB_GAMES.find((item) => `web:${item.id}` === key)
    if (!entry) return { ok: false, error: 'That web game is not here.' }
    return apps.launchUrl(entry.url)
  }

  const found = snapshot || (await list())

  const game = found.games.find((item) => item.id === key)
  if (!game) return { ok: false, error: 'That app is not installed.' }
  // A storefront with no client on this PC opens its shop, so the tile is never a dead end.
  if (!game.target && game.url) return apps.launchUrl(game.url)
  // openPath starts the executable, or follows a shortcut; the helper then maximizes its window.
  return launchMaximized(game.target)
}

module.exports = { list, launch, WEB_GAMES, onGameIcons }
