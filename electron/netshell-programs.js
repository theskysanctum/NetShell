'use strict'

const fs = require('node:fs')
const path = require('node:path')
const { spawn } = require('node:child_process')

// NetShell's own programs, shipped as permanent tiles on the Apps tab.
//
// Each is a separate repository and a separate Electron app. The launcher does not load their
// code, read their settings or talk to them at runtime: it starts one the way it starts any other
// program, with the one difference that the "executable" is an app folder and the runtime is the
// launcher's own Electron, so a program needs no install step of its own.
//
// A tile exists only while the program's folder does, so a checkout that is missing leaves no dead
// tile behind, and a packaged launcher with no siblings beside it shows none of these.

// Play's tile wears a red Space Invader rather than a Material glyph: eleven by eight pixels of the
// arcade crab, drawn as an SVG so it stays sharp on the plate at any --ui, and red so the rail's one
// game button reads as the one that starts a game.
const INVADER = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 11 8" shape-rendering="crispEdges">' +
    '<path fill="#ef4444" d="M2 0h1v1H2zM8 0h1v1H8z' +
    'M3 1h1v1H3zM7 1h1v1H7z' +
    'M2 2h7v1H2z' +
    'M1 3h2v1H1zM4 3h3v1H4zM8 3h2v1H8z' +
    'M0 4h11v1H0z' +
    'M0 5h1v1H0zM2 5h7v1H2zM10 5h1v1H10z' +
    'M0 6h1v1H0zM2 6h1v1H2zM8 6h1v1H8zM10 6h1v1H10z' +
    'M3 7h2v1H3zM6 7h2v1H6z"/></svg>',
)}`

// The order here is the order of the rail, top to bottom. Store comes first because it is where
// Play and the rest of the family are installed from, so the tile that fixes a missing program sits
// above the programs it can fix; Play follows it.
const PROGRAMS = [
  {
    id: 'netshell-store',
    name: 'NetShell Store',
    label: 'Store',
    folder: 'netshell-store',
    description: 'Installs emulators and tools from plain URLs, then wires them',
    glyph: 'storefront',
  },
  {
    id: 'netshell-play',
    name: 'NetShell Play',
    label: 'Play',
    folder: 'netshell-play',
    // Everything the emulated library needs set up — folders, platform folders, emulators, BIOS and
    // RetroAchievements wiring — is a Manage screen inside Play, which took NetShell ROMs' and
    // NetShell Config's windows over. One tile carries the whole subsystem.
    description: 'The emulated library: a fullscreen pad frontend, with a Manage screen for folders, emulators and RetroAchievements',
    // Play is walked with the pad, so it is not opened without one: with no controller it is a
    // fullscreen shelf nothing can be driven on, and the shell's bar and launcher are held back
    // behind it. The launcher's answer says what to connect instead (see shell:launch-program).
    needsController: true,
    // The Store installs this one too, so its tile stays when the checkout is missing.
    installable: true,
    glyph: 'play_circle',
    // The tile draws this instead of the glyph; the glyph stays for anything that wants a name.
    art: INVADER,
  },
  {
    id: 'netshell-downloads',
    name: 'NetShell Downloads',
    label: 'Downloads',
    folder: 'netshell-downloads',
    description: 'Watches the clipboard and downloads every copied link with aria2',
    // The Store installs this one, so the rail keeps its tile when the checkout is missing.
    installable: true,
    glyph: 'download',
    // Instead of the hue hashed from its name, which lands on violet: Downloads' plate is orange.
    tint: 25,
  },
  {
    id: 'netshell-rgsx',
    name: 'NetShell RGSX',
    label: 'RGSX',
    folder: 'netshell-rgsx',
    description: 'Retro Game Sets Xtra: the RGSX catalogue of platforms and games, downloaded into the platform folders',
    installable: true,
    glyph: 'cloud_download',
  },
  {
    id: 'netshell-escapes',
    name: 'NetShell Escapes',
    label: 'Escapes',
    folder: 'netshell-escapes',
    description: 'Animated desktop wallpapers: web, image, video and application wallpapers, with an editor and a creator',
    installable: true,
    glyph: 'wallpaper',
  },
]

// The programs the rail started, by the pid of the process it spawned. A window's owner is that
// process, so this names a program exactly instead of guessing from what its window calls itself.
const spawned = new Map()

/** The launcher's own app directory. */
function appBase() {
  const { app } = require('electron')
  return app.getAppPath()
}

/** Where a program checked out beside the launcher lives: one folder above its app directory. */
function siblingBase() {
  return path.join(appBase(), '..')
}

/** The places a program may have been checked out: inside the launcher's folder, then beside it. */
function bases(base) {
  if (base !== undefined) return [base]
  return [appBase(), siblingBase()]
}

function directoryFor(program, base) {
  return path.join(base, program.folder)
}

/** The program's folder wherever it was checked out, or '' when it is not on this PC at all. */
function locate(program, base) {
  return bases(base)
    .map((root) => directoryFor(program, root))
    .find(isReady) || ''
}

/** Whether a program is walked with the pad, and so is not opened without a controller in hand. */
function needsController(id) {
  const program = PROGRAMS.find((candidate) => candidate.id === id)
  return Boolean(program && program.needsController)
}

/** A program is runnable when its own package.json is there; an empty folder is not enough. */
function isReady(directory) {
  try {
    return fs.statSync(path.join(directory, 'package.json')).isFile()
  } catch {
    return false
  }
}

/** The programs present on this machine, as the Apps tab's permanent entries. */
function available(base, { packaged = isPackaged() } = {}) {
  // A packaged launcher has no Electron runtime to lend a program, so these tiles could never
  // start anything: showing them would be a row of buttons that only relaunch NetShell.
  if (packaged) return []

  const present = []
  for (const program of PROGRAMS) {
    const directory = locate(program, base)
    // A program the Store installs keeps its tile when it is not on this PC: faded, and a click on
    // it opens the Store. The rail then says what the launcher can have instead of hiding it, which
    // is the only way to find out that Downloads, RGSX or Escapes exist before installing one.
    if (!directory && program.installable !== true) continue
    present.push({
      id: program.id,
      name: program.name,
      label: program.label,
      description: program.description,
      // Each program has its own glyph, since there is no executable to take an icon from; Play
      // has a picture of its own on top of that.
      glyph: program.glyph,
      art: program.art || '',
      // Only a program that names a hue gets one; everything else is tinted from its name.
      tint: program.tint,
      target: directory,
      missing: directory === '',
      installable: program.installable === true,
      permanent: true,
      shipped: true,
    })
  }
  return present
}

function isShipped(id) {
  return PROGRAMS.some((program) => program.id === id)
}

function isPackaged() {
  const { app } = require('electron')
  return Boolean(app && app.isPackaged)
}

/**
 * The Electron runtime a program can be started with, or why there is none.
 *
 * A program is an app folder handed to Electron as its first argument. A packaged NetShell is the
 * opposite of that: its own executable is a self-contained app that ignores extra paths, so starting
 * a program with it would only relaunch the launcher. So the runtime has to be an unpackaged one,
 * and it has to actually be Electron rather than some renamed launcher binary.
 */
function runtime({ execPath = process.execPath, packaged = isPackaged() } = {}) {
  if (packaged) {
    return { ok: false, error: 'this launcher is packaged, so it has no Electron runtime to start a program with' }
  }

  const candidate = String(execPath || '')
  if (candidate.length === 0) return { ok: false, error: 'there is no Electron runtime to start it with' }

  const name = path.basename(candidate).toLowerCase().replace(/\.exe$/, '')
  if (name !== 'electron') {
    return { ok: false, error: `${path.basename(candidate)} is not an Electron runtime, so it would start itself instead of the program` }
  }

  return { ok: true, execPath: candidate }
}

/**
 * Which program a window belongs to, when it is one of ours.
 *
 * All four run on the launcher's own Electron, so every window's executable is electron.exe and no
 * path in it names the program. The window title does: each program sets its window to its own
 * name, which is how the bar can wear the same glyph as the program's tile.
 */
function matchWindow({ title, exe } = {}) {
  const binary = path.basename(String(exe || '')).toLowerCase().replace(/\.exe$/, '')
  if (binary !== 'electron') return null

  const wanted = String(title || '').trim().toLowerCase()
  if (wanted.length === 0) return null

  return PROGRAMS.find((program) => {
    const full = program.name.toLowerCase()
    return wanted === full || wanted.startsWith(`${full} —`) || wanted.startsWith(`${full} -`)
  }) || null
}

/** The program the rail started as this pid, or null when that process is not one of ours. */
function spawnedProgram(pid) {
  const id = spawned.get(Number(pid))
  if (id === undefined) return null
  return PROGRAMS.find((program) => program.id === id) || null
}

/**
 * The program behind a window: the one this launcher started it as, else the one whose name the
 * window carries. A pid is exact, so the title is only the fallback for programs started by hand.
 */
function forWindow({ pid = 0, title = '', exe = '' } = {}) {
  return spawnedProgram(pid) || matchWindow({ title, exe })
}

/** Starts a shipped program with this Electron runtime, detached from the launcher's life. */
function launch(id, options = {}) {
  const program = PROGRAMS.find((candidate) => candidate.id === id)
  if (program === undefined) return { ok: false, error: 'That is not a NetShell program.' }

  const directory = locate(program, options.base)
  if (!directory) {
    return { ok: false, error: `${program.name} is not installed beside the launcher.` }
  }

  const electron = runtime(options)
  if (!electron.ok) return { ok: false, error: `${program.name} cannot start: ${electron.error}.` }

  const child = spawn(electron.execPath, [directory], { detached: true, stdio: 'ignore' })
  if (Number.isInteger(child.pid)) {
    spawned.set(child.pid, program.id)
    // Windows reuses pids, so the entry goes when the program does rather than naming a stranger's
    // window later on.
    child.on('exit', () => spawned.delete(child.pid))
    child.on('error', () => spawned.delete(child.pid))
  }
  child.unref()

  return { ok: true, pid: child.pid ?? 0 }
}

/**
 * Starts a shipped program with its window shut: the launcher does this for Escapes when it opens,
 * so the desktop wallpaper is already drawn before anyone opens the program's panel. The program is
 * handed its own background switch, so this never flashes a window on the screen.
 */
function launchBackground(id, options = {}) {
  const program = PROGRAMS.find((candidate) => candidate.id === id)
  if (program === undefined) return { ok: false, error: 'That is not a NetShell program.' }

  const directory = locate(program, options.base)
  if (!directory) {
    return { ok: false, error: `${program.name} is not installed beside the launcher.` }
  }

  const electron = runtime(options)
  if (!electron.ok) return { ok: false, error: `${program.name} cannot start: ${electron.error}.` }

  // Nothing here is a window this launcher owns, so it is not added to the window-to-program map:
  // the background start ends on its own once the wallpaper host is up.
  const child = spawn(electron.execPath, [directory, '--background'], {
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
  })
  child.unref()
  return { ok: true, pid: child.pid ?? 0 }
}

module.exports = {
  PROGRAMS,
  available,
  isShipped,
  needsController,
  matchWindow,
  spawnedProgram,
  forWindow,
  launch,
  launchBackground,
  runtime,
  appBase,
  siblingBase,
  bases,
  directoryFor,
  locate,
  isReady,
}
