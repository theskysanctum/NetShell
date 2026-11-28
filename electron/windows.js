'use strict'

// Talks to scripts/windows.ps1, a long-lived PowerShell process that
// enumerates real top-level windows and focuses them on request.
// One request line in, one JSON line out.

const path = require('node:path')
const { spawn } = require('node:child_process')
const { app } = require('electron')

const PENDING_LIMIT = 8

// Windows' own input window and Settings are normal top-level windows, so without this
// they turn up as windows a program owns. They belong to the OS, not to the user's work.
const HIDDEN_PROCESSES = new Set(['TextInputHost', 'SystemSettings'])
const HIDDEN_TITLES = new Set(['Windows Input Experience'])

// UWP windows are hosted by ApplicationFrameHost, and Settings leaves a frame titled
// "Settings" behind after it closes, which is the one that kept reappearing.
const HIDDEN_HOSTED_TITLES = new Set(['Settings'])

function isShellWindow(item) {
  if (HIDDEN_PROCESSES.has(item.process) || HIDDEN_TITLES.has(item.title)) return true
  return item.process === 'ApplicationFrameHost' && HIDDEN_HOSTED_TITLES.has(item.title)
}

// Windows with no area are background hosts, not apps: ShellExperienceHost keeps a 0x0
// UWP window for Windows' own flyouts. Only a size that is actually reported as zero
// counts: a payload without sizes must not make every window look empty.
function hasNoArea(item) {
  if (!Number.isFinite(item.width) || !Number.isFinite(item.height)) return false
  return item.width <= 0 || item.height <= 0
}

// Chromium browsers mark a web app window with an AppUserModelID of "<browser>.<app id>";
// the browser's own windows carry just "<browser>".
const CHROMIUM_PROCESSES = new Set(['brave', 'chrome', 'chromium', 'msedge', 'opera', 'vivaldi', 'thorium'])

function isWebApp(item) {
  const process = String(item.process || '').toLowerCase()
  if (!CHROMIUM_PROCESSES.has(process)) return false
  const aumid = String(item.aumid || '').toLowerCase()
  // The browser's own window can carry "<exe name>" ("brave.exe"); a web app never does.
  return aumid.startsWith(`${process}.`) && aumid !== `${process}.exe`
}

let child = null
let buffer = ''
let seq = 0
let stopped = false
let unavailable = false
const pending = new Map()

function failPending(error) {
  const entries = [...pending.values()]
  pending.clear()
  for (const entry of entries) {
    clearTimeout(entry.timer)
    entry.reject(error)
  }
}

// Responses are matched by request id, so a late reply can never resolve a newer request.
function handleLine(line) {
  let message
  try {
    message = JSON.parse(line)
  } catch {
    return
  }
  const id = String(message.id)
  const entry = pending.get(id)
  if (!entry) return
  pending.delete(id)
  clearTimeout(entry.timer)
  entry.resolve(message)
}

function onStdout(chunk) {
  buffer += chunk
  let index
  while ((index = buffer.indexOf('\n')) >= 0) {
    const line = buffer.slice(0, index).trim()
    buffer = buffer.slice(index + 1)
    if (line) handleLine(line)
  }
}

function startChild() {
  if (child || stopped || unavailable) return
  const script = path.join(app.getAppPath(), 'scripts', 'windows.ps1')
  const proc = spawn(
    'powershell.exe',
    // The helper's last argument is this app's pid: it puts the pointer back if the app vanishes.
    ['-NoProfile', '-NonInteractive', '-NoLogo', '-ExecutionPolicy', 'Bypass', '-File', script, String(process.pid)],
    { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] },
  )
  child = proc
  proc.stdout.setEncoding('utf8')
  proc.stderr.setEncoding('utf8')
  proc.stdout.on('data', onStdout)
  proc.stderr.on('data', () => {})
  proc.on('error', () => {
    unavailable = true
    child = null
    failPending(new Error('window helper unavailable'))
  })
  proc.on('exit', () => {
    if (child === proc) child = null
    failPending(new Error('window helper exited'))
    if (!stopped && !unavailable) setTimeout(startChild, 1500)
  })
}

function request(command, timeoutMs = 4000) {
  startChild()
  if (!child) return Promise.reject(new Error('window helper unavailable'))
  if (pending.size >= PENDING_LIMIT) return Promise.reject(new Error('window helper busy'))
  seq += 1
  const id = String(seq)
  return new Promise((resolve, reject) => {
    const entry = {
      resolve,
      reject,
      timer: setTimeout(() => {
        pending.delete(id)
        reject(new Error('window helper timeout'))
      }, timeoutMs),
    }
    pending.set(id, entry)
    try {
      child.stdin.write(`${command} ${id}\n`)
    } catch (error) {
      clearTimeout(entry.timer)
      pending.delete(id)
      reject(error)
    }
  })
}

/**
 * Every window the user could switch to, with the executable behind it so a taskbar button can
 * show its icon, and the pid of the window that currently has focus.
 */
async function windows() {
  const response = await request('poll', 8000)
  const list = Array.isArray(response.items) ? response.items : []
  return {
    items: list
      .filter((item) => item && typeof item.pid === 'number' && !isShellWindow(item) && !hasNoArea(item))
      .map((item) => ({
        hwnd: String(item.hwnd),
        pid: item.pid,
        title: String(item.title || ''),
        process: String(item.process || ''),
        exe: String(item.exe || ''),
        aumid: String(item.aumid || ''),
      })),
    focused: Number(response.focused) || 0,
    focusedWindow: String(response.focusedWindow || 0),
  }
}

async function ack(command) {
  try {
    const response = await request(command, 5000)
    return { ok: Boolean(response.ok) }
  } catch {
    return { ok: false }
  }
}

// Brings one window forward without resizing it, for a site that is already open.
async function focus(hwnd) {
  const handle = String(hwnd || '')
  return handle ? ack(`focus:${handle}`) : { ok: false }
}

// NetShell's bar: a click maximises, a second click minimises, a right click closes.
async function maximize(hwnd) {
  const handle = String(hwnd || '')
  return handle ? ack(`maximize:${handle}`) : { ok: false }
}

async function minimize(hwnd) {
  const handle = String(hwnd || '')
  return handle ? ack(`minimize:${handle}`) : { ok: false }
}

// Back and Forward in one named window, for the bar's arrows: the helper brings that window to the
// front and sends Alt+Left / Alt+Right into it. It answers false when the window would not take the
// foreground, because a keystroke sent to a window in the background never arrives.
async function navigate(hwnd, direction) {
  const handle = String(hwnd || '')
  if (!handle) return { ok: false }
  return ack(`nav:${handle}:${direction === 'forward' ? 'forward' : 'back'}`)
}

async function close(hwnd) {
  const handle = String(hwnd || '')
  return handle ? ack(`close:${handle}`) : { ok: false }
}

// The icon the window itself shows, as a PNG data URL ('' when it has none). Better than the .exe's
// icon for programs that carry their artwork only on the window.
async function icon(hwnd) {
  const handle = String(hwnd || '')
  if (!handle) return ''
  try {
    const response = await request(`icon:${handle}`, 6000)
    if (!response || !response.ok || typeof response.png !== 'string' || !response.png) return ''
    return `data:image/png;base64,${response.png}`
  } catch {
    return ''
  }
}

// Whether a window is currently put away or filling the screen.
async function state(hwnd) {
  const handle = String(hwnd || '')
  const idle = { ok: false, minimized: false, maximized: false }
  if (!handle) return idle
  try {
    const response = await request(`state:${handle}`, 5000)
    return {
      ok: Boolean(response.ok),
      minimized: Boolean(response.minimized),
      maximized: Boolean(response.maximized),
    }
  } catch {
    return idle
  }
}

// Replaces the arrow, text and hand cursors with the given files, in that order; null puts all three
// back. The helper owns the swap, so it also undoes it when it exits.
async function systemCursor(files) {
  const paths = files ? [files[0], files[1], files[2]].map((file) => String(file || '')) : ['', '', '']
  return ack(`cursor:"${paths.join('|')}"`)
}

function stop() {
  stopped = true
  failPending(new Error('window helper stopped'))
  if (!child) return
  try {
    child.stdin.write('quit\n')
  } catch {
    // already gone
  }
  try {
    child.kill()
  } catch {
    // already gone
  }
  child = null
}

module.exports = {
  windows,
  isWebApp,
  focus,
  maximize,
  minimize,
  close,
  navigate,
  state,
  icon,
  systemCursor,
  stop,
}
