'use strict'

const path = require('node:path')
const { BrowserWindow, app, screen } = require('electron')

const appStore = require('./apps')
const favicons = require('./favicons')
const programs = require('./programs')
const netshellPrograms = require('./netshell-programs')
const fullscreen = require('./fullscreen')
const appbar = require('./taskbar')
const ui = require('./ui')
const windowList = require('./windows')

// NetShell's own taskbar: a strip along the bottom edge that lists the windows that are open and
// brings one forward when clicked. Windows' own bar is auto-hidden while NetShell runs (see
// taskbar.js), and this one claims its strip the same way the real bar does: the work area shrinks,
// so maximised windows stop above it instead of running underneath.
const BASE_HEIGHT = 46
const MIN_HEIGHT = 52
const POLL_MS = 1500

let barWin = null
let timer = null
let recreateTimer = null
let listeners = false
let busy = false
let lastPayload = ''
let hiddenForFullscreen = false
let statusPaused = false
let statusActive = ''
let lastGap = -1
let lastFocusedWindow = '0' // handle of the foreground window at the last poll
const icons = new Map() // executable path -> data URL, so each icon is read once
const windowIcons = new Map() // window handle -> data URL of the icon that window shows
const groups = new Map() // group key -> its windows, from the last poll
const lastUsed = new Map() // group key -> the window its button dealt with last

// The bar grows with the display rather than staying a desktop-sized 46px strip: its clock and
// window labels must remain readable from across a room. 52px is the floor even at 720p.
function height() {
  return Math.max(MIN_HEIGHT, Math.round(BASE_HEIGHT * ui.metrics().scale))
}

function barBounds() {
  const area = screen.getPrimaryDisplay().bounds
  const strip = height()
  return { x: area.x, y: area.y + area.height - strip, width: area.width, height: strip }
}

// The window's handle as a number, for the shell's appbar messages.
function handle() {
  const buffer = barWin.getNativeWindowHandle()
  return buffer.length >= 8 ? buffer.readBigUInt64LE(0) : BigInt(buffer.readUInt32LE(0))
}

// The shell's own rectangle wins: it owns the work area and may adjust the strip it gives us.
// Windows rounds the reserved strip to the work area, which can leave a couple of desktop pixels
// exposed above the bar. Extend the window by exactly that gap so an accent line can cover it.
function place() {
  if (!barWin || barWin.isDestroyed()) return
  const rect = appbar.reserve(handle(), height()) || barBounds()
  const area = screen.getPrimaryDisplay().workArea
  const gap = Math.max(0, Math.round(rect.y - (area.y + area.height)))
  // The shell may also commit a shorter strip than the one asked for, which leaves a sliver of
  // desktop under the bar. Take the window down to the screen edge as well, so the strip is always
  // filled even when the committed rectangle stops short of it.
  const display = screen.getPrimaryDisplay().bounds
  const tail = Math.max(0, Math.round(display.y + display.height - (rect.y + rect.height)))
  barWin.setBounds({ ...rect, y: rect.y - gap, height: rect.height + gap + tail })
  if (gap !== lastGap) {
    lastGap = gap
    if (!barWin.webContents.isLoading()) barWin.webContents.send('bar:gap', gap)
  }
}

function layout() {
  if (!barWin || barWin.isDestroyed()) return
  place()
}

// A fresh bar window starts from nothing: no comparison with the window that went away, and no
// icons remembered for windows that may be gone too.
function reset() {
  lastPayload = ''
  icons.clear()
  windowIcons.clear()
  groups.clear()
  lastUsed.clear()
}

// Shown without focus so whatever the user was typing in keeps it, and re-asserted as topmost in
// case Windows dropped that while a fullscreen app came and went.
function show() {
  if (!barWin || barWin.isDestroyed()) return
  barWin.setAlwaysOnTop(true, 'screen-saver')
  if (typeof barWin.showInactive === 'function') barWin.showInactive()
  else barWin.show()
}

function create() {
  barWin = new BrowserWindow({
    ...barBounds(),
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    skipTaskbar: true,
    alwaysOnTop: true,
    // Clicking the bar must not take focus from the window the click is meant for.
    focusable: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    thickFrame: false,
    webPreferences: {
      preload: path.join(__dirname, 'bar-preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })
  barWin.setAlwaysOnTop(true, 'screen-saver')
  place()
  barWin.loadFile(path.join(__dirname, '..', 'src', 'bar', 'index.html'))
  barWin.webContents.on('did-finish-load', () => {
    barWin.webContents.send('bar:status-paused', statusPaused)
    barWin.webContents.send('bar:status-active', statusActive)
    barWin.webContents.send('bar:gap', Math.max(0, lastGap))
  })
  show()
  barWin.on('closed', () => {
    barWin = null
    // The bar is meant to be on screen while NetShell runs: if something closed it, it comes back.
    // One recreate is ever pending, so a window that closes twice cannot stack windows or timers.
    if (!timer || recreateTimer) return
    recreateTimer = setTimeout(() => {
      recreateTimer = null
      if (barWin || !timer) return
      reset()
      start()
    }, 1000)
  })
  // Ready only once the shell has taken the strip, so the window never sits over a maximised app.
  barWin.on('ready-to-show', place)
}

// The icon a window draws for itself, read once per window. The handle alone is not a safe key —
// Windows recycles them — so the process id is part of it. Windows with nothing of their own are
// not remembered, since they may draw one later.
async function windowIcon(window) {
  const hwnd = String((window && window.hwnd) || '')
  if (!hwnd) return ''
  const key = `${hwnd}:${String((window && window.pid) || '')}`
  const known = windowIcons.get(key)
  if (known) return known
  let url = ''
  try {
    url = await windowList.icon(hwnd)
  } catch {
    url = ''
  }
  if (url) windowIcons.set(key, url)
  return url
}

// The program's own icon, and its initial when Windows will not give one (a window whose program
// has no readable path, or an executable that has since been deleted).
async function programIcon(group) {
  const key = group.exe ? String(group.exe).toLowerCase() : `process:${String(group.process || '').toLowerCase()}`
  const known = icons.get(key)
  if (known) return known
  let url = ''
  if (group.exe) {
    try {
      const image = await app.getFileIcon(group.exe, { size: 'small' })
      if (image && !image.isEmpty()) url = image.toDataURL()
    } catch {
      url = ''
    }
  }
  const picture =
    url && url.startsWith('data:image/')
      ? url
      : favicons.letterFor(
          group.process || path.basename(String(group.exe || '')) || 'App',
          group.exe || group.process || key,
        )
  icons.set(key, picture)
  return picture
}

// One button per app. Windows of the same program share it, except web app windows: each site is
// its own thing, so those keep a button each.
function groupWindows(items, focusedPid, focusedHwnd) {
  const byKey = new Map()
  const focused = String(focusedHwnd || '')
  for (const item of items) {
    const web = windowList.isWebApp(item)
    const exe = String(item.exe || '').toLowerCase()
    const key = web ? `web:${item.hwnd}` : `app:${exe || String(item.process || '').toLowerCase() || item.hwnd}`
    let group = byKey.get(key)
    if (!group) {
      group = {
        key,
        exe: item.exe || '',
        process: item.process || '',
        aumid: item.aumid || '',
        windows: [],
        foreground: null,
        web,
      }
      byKey.set(key, group)
    }
    group.windows.push({ hwnd: item.hwnd, title: item.title, pid: item.pid, aumid: item.aumid || '' })
    // A pid is not enough: a browser's web app and its regular window share one, so another
    // Chromium window could make this group look focused and turn the click into a minimise.
    const isFocused = focused && focused !== '0' ? String(item.hwnd) === focused : item.pid === focusedPid
    if (isFocused) group.foreground = item.hwnd
  }
  return [...byKey.values()]
}

function appName(group) {
  const name = group.process || path.basename(group.exe, path.extname(group.exe))
  return name ? name.charAt(0).toUpperCase() + name.slice(1) : 'Window'
}

function windowsPath(value) {
  return String(value || '')
    .replace(/\//g, '\\')
    .replace(/\\+$/, '')
    .toLowerCase()
}

// The Apps entry a group belongs to, when it has one. An entry points at a program's executable,
// and a launcher can start the window's program from a folder next to it — RetroBat's entry is
// RetroBat.exe while its window belongs to emulationstation\emulationstation.exe — so an .exe entry
// covers its own folder and one folder beneath it, and the nearest folder wins. Anything deeper is
// a launcher's games tree (Steam, Epic, GOG), where each window is its own program.
function appFor(group, entries) {
  const exe = windowsPath(group.exe)
  if (!exe) return null
  let inFolder = null
  let folderDepth = -1
  for (const entry of entries) {
    const target = windowsPath(entry.target)
    if (!target) continue
    if (target === exe) return entry
    if (!target.endsWith('.exe')) continue
    const cut = target.lastIndexOf('\\')
    if (cut <= 0) continue
    const folder = target.slice(0, cut)
    if (!exe.startsWith(`${folder}\\`)) continue
    // The entry's own folder, or one folder beneath it: deeper than that is a games tree.
    const inside = exe.slice(folder.length + 1).split('\\')
    if (inside.length > 2 || inside.some((part) => !part)) continue
    const depth = folder.split('\\').length
    if (depth > folderDepth) {
      inFolder = entry
      folderDepth = depth
    }
  }
  return inFolder
}

// What a button shows: the site's icon for a web app window, else what the window itself draws
// (where Electron apps keep their logo), else the executable's icon, else the program's initial.
async function pictureFor(group, sites) {
  if (group.web) {
    const aumid = String(group.aumid || '').toLowerCase()
    const site = aumid ? sites.find((entry) => String(entry.aumid || '').toLowerCase() === aumid) : null
    if (site) return site.icon || favicons.peek(site.url) || favicons.letter(site.url, site.name)
  }
  return (await windowIcon(group.windows[0])) || (await programIcon(group))
}

async function build() {
  const found = await windowList.windows()
  let sites = []
  try {
    sites = (await appStore.getSites()).sites
  } catch {
    // the site list is only needed for icons; the bar still lists the windows
  }
  let entries = []
  try {
    entries = (await programs.list()).programs
  } catch {
    // the Apps list is only needed for the names and logos it holds
  }
  // The launcher and this bar are not apps; nothing in their list is the user's work.
  lastFocusedWindow = String(found.focusedWindow || '0')
  const mine = found.items.filter((item) => item.pid !== process.pid)
  const list = groupWindows(mine, found.focused, found.focusedWindow)
  const items = []
  for (const group of list) {
    // A window whose program was added to the Apps tab wears that tile's name and logo, so the
    // button says what the user calls the thing rather than what the window calls itself.
    const app = group.web ? null : appFor(group, entries)
    // NetShell's own programs share the launcher's Electron, so no path in them matches an Apps
    // entry: the process the rail started says which program it is, and the window title covers
    // one started by hand. Either way the button wears the glyph that program's tile wears.
    const shipped =
      app === null && !group.web
        ? netshellPrograms.forWindow({
            pid: group.windows[0].pid,
            title: group.windows[0].title,
            exe: group.exe,
          })
        : null
    const named = app ?? shipped
    items.push({
      key: group.key,
      title: (named && named.name) || (group.windows.length === 1 ? group.windows[0].title : appName(group)),
      count: group.windows.length,
      icon: (app && app.icon) || (shipped ? '' : await pictureFor(group, sites)),
      glyph: (app && app.glyph) || (shipped && shipped.glyph) || '',
      active: Boolean(group.foreground),
      web: group.web,
    })
  }
  groups.clear()
  for (const group of list) groups.set(group.key, group)
  return { items }
}

// The window a button acts on when none of its own has the foreground: the next one in turn.
function nextWindow(group) {
  const last = lastUsed.get(group.key)
  const index = group.windows.findIndex((item) => item.hwnd === last)
  return group.windows[(index + 1) % group.windows.length] || null
}

// A click decides on the foreground as it is now, not as the last poll saw it.
async function currentGroup(key) {
  try {
    await build()
  } catch {
    // the window helper may be restarting; the last list is better than nothing
  }
  return groups.get(String(key))
}

// Left click: maximise what is behind the button, minimise it if it already has the foreground.
async function press(key) {
  const group = await currentGroup(key)
  if (!group || group.windows.length === 0) return { ok: false }
  const current = group.foreground
    ? group.windows.find((item) => item.hwnd === group.foreground)
    : nextWindow(group)
  if (!current) return { ok: false }
  const target = current.hwnd
  // Nothing has taken the foreground since the button raised it, so this click puts it away again.
  // The foreground has to be the bar itself, not just this process: NetShell's fake Progman also
  // belongs to this process, but clicking a button from the bare desktop must raise the app.
  const raisedByUs =
    lastUsed.get(group.key) === target && (lastFocusedWindow === '0' || lastFocusedWindow === String(handle()))
  lastUsed.set(group.key, target)

  let putAway = Boolean(group.foreground)
  if (!putAway && raisedByUs) {
    const info = await windowList.state(target)
    putAway = info.maximized && !info.minimized
  }
  const result = putAway ? await windowList.minimize(target) : await windowList.maximize(target)
  setTimeout(refresh, 400)
  return result
}

// Which window a button stands for right now: its foreground window, or the next one in turn.
async function target(key) {
  const group = await currentGroup(key)
  if (!group || group.windows.length === 0) return null
  const picked = group.foreground
    ? group.windows.find((item) => item.hwnd === group.foreground)
    : nextWindow(group)
  if (!picked) return null
  lastUsed.set(group.key, picked.hwnd)
  return { hwnd: picked.hwnd, title: picked.title }
}

// Right click: close the window behind the button, once the user has said yes. The handle is the
// one the question named, so a window that changed in the meantime is never the one closed.
async function closeWindow(hwnd) {
  const handle = String(hwnd || '')
  if (!handle) return { ok: false }
  const result = await windowList.close(handle)
  setTimeout(refresh, 400)
  return result
}

// A fullscreen app owns the screen, so the bar steps aside until that window is gone from the
// foreground. Its reserved strip stays claimed, so nothing else resizes around it meanwhile.
//
// Hiding waits for a second poll: a foreground that is fullscreen for a moment only — an alt-tab,
// a dialog on top of a game — would otherwise make the bar blink out and back.
const HIDE_AFTER_POLLS = 2
let fullscreenPolls = 0

function syncVisibility() {
  if (!barWin || barWin.isDestroyed()) return
  const full = fullscreen.isFullscreenOnPrimary()
  fullscreenPolls = full ? fullscreenPolls + 1 : 0
  const hide = full && fullscreenPolls >= HIDE_AFTER_POLLS
  if (hide === hiddenForFullscreen) return
  hiddenForFullscreen = hide
  if (hide) barWin.hide()
  else {
    // The display can have changed while the bar was away, and the shell may have kept a strip for
    // itself meanwhile: the bar goes back to the edge it reserved before it is shown again.
    place()
    show()
  }
}

// The bar asks for nothing: it is pushed a fresh list whenever the set of windows changes.
async function refresh() {
  if (!barWin || barWin.isDestroyed()) return
  // The shell can put its bar back (a display change, say); it is not wanted while NetShell runs.
  appbar.ensureHidden()
  syncVisibility()
  if (busy) return
  if (barWin.webContents.isLoading()) return
  busy = true
  try {
    const next = await build()
    const key = JSON.stringify(next)
    if (key === lastPayload) return
    lastPayload = key
    barWin.webContents.send('bar:windows', next)
  } catch {
    // the window helper may be restarting; the next tick tries again
  } finally {
    busy = false
  }
}

function start() {
  if (!barWin) create()
  if (!listeners) {
    listeners = true
    screen.on('display-metrics-changed', layout)
    screen.on('display-added', layout)
    screen.on('display-removed', layout)
  }
  if (!timer) timer = setInterval(refresh, POLL_MS)
  refresh()
}

// The tray host pushes its icons through this when apps add or remove a notification icon.
function sendTray(icons) {
  if (!barWin || barWin.isDestroyed() || barWin.webContents.isLoading()) return
  barWin.webContents.send('bar:tray', icons)
}

// The launcher and the quick controls are the only things polling system state at that moment.
function setStatusPaused(paused) {
  statusPaused = Boolean(paused)
  if (barWin && !barWin.isDestroyed() && !barWin.webContents.isLoading()) {
    barWin.webContents.send('bar:status-paused', statusPaused)
  }
}

// Keep the matching status button lit while its quick controls are open.
function setStatusActive(kind) {
  statusActive = String(kind || '')
  if (barWin && !barWin.isDestroyed() && !barWin.webContents.isLoading()) {
    barWin.webContents.send('bar:status-active', statusActive)
  }
}

function stop() {
  if (timer) {
    clearInterval(timer)
    timer = null
  }
  if (recreateTimer) {
    clearTimeout(recreateTimer)
    recreateTimer = null
  }
  if (listeners) {
    listeners = false
    screen.removeListener('display-metrics-changed', layout)
    screen.removeListener('display-added', layout)
    screen.removeListener('display-removed', layout)
  }
  // Giving the strip back before the window goes away keeps the work area correct even if the
  // shell would not clean up by itself.
  appbar.releaseReservation()
  if (barWin && !barWin.isDestroyed()) barWin.destroy()
  barWin = null
}

module.exports = {
  height,
  start,
  stop,
  press,
  target,
  closeWindow,
  sendTray,
  setStatusPaused,
  setStatusActive,
  build,
  groupWindows,
  pictureFor,
  reserved: () => appbar.reserving(),
}
