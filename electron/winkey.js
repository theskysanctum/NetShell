'use strict'

const path = require('node:path')
const { spawn } = require('node:child_process')
const { app } = require('electron')

// scripts/winkey.ps1 installs a low-level keyboard hook: the bare Windows key belongs to NetShell
// while it runs, and Win+<key> combinations still reach Windows. The helper says "win" on a tap;
// this turns that into the launcher's toggle.
let child = null
let buffer = ''
let stopped = false

function handleLine(line, onWinKey) {
  const text = line.trim()
  if (!text) return
  if (text === 'win') onWinKey()
  else if (text === 'error') console.warn('Windows key: the keyboard hook could not be installed')
}

function startChild(onWinKey) {
  if (child || stopped) return
  const script = path.join(app.getAppPath(), 'scripts', 'winkey.ps1')
  const proc = spawn(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-NoLogo', '-ExecutionPolicy', 'Bypass', '-File', script],
    { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] },
  )
  child = proc
  proc.stdout.setEncoding('utf8')
  proc.stdout.on('data', (chunk) => {
    buffer += chunk
    let index
    while ((index = buffer.indexOf('\n')) >= 0) {
      handleLine(buffer.slice(0, index), onWinKey)
      buffer = buffer.slice(index + 1)
    }
  })
  proc.stderr.on('data', () => {})
  proc.on('error', () => {
    child = null
  })
  proc.on('exit', () => {
    if (child === proc) child = null
    // The hook goes away with the process; bring it back unless we are shutting down.
    if (!stopped) setTimeout(() => startChild(onWinKey), 1500)
  })
}

function start(onWinKey) {
  stopped = false
  startChild(onWinKey)
}

function stop() {
  stopped = true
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

module.exports = { start, stop }
