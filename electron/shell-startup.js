'use strict'

const fs = require('node:fs')
const fsp = require('node:fs/promises')
const path = require('node:path')
const { execFile } = require('node:child_process')
const { app } = require('electron')

// Windows starts the command in this key when the user signs in, and a per-user value wins over the
// machine's own shell, so NetShell can be the shell from sign-in without administrator rights and
// without changing what every other account on this PC starts.
//
// What is registered is a small PowerShell wrapper, not the app. A shell that fails to start leaves a
// session with no taskbar, no desktop and no way back, so the wrapper starts NetShell, waits for it to
// say its bar is on screen, and starts Explorer when that never happens: a bad start costs the
// NetShell shell, never the desktop.
const KEY = 'HKCU\\Software\\Microsoft\\Windows NT\\CurrentVersion\\Winlogon'
const VALUE = 'Shell'

function scriptPath() {
  return path.join(app.getPath('userData'), 'shell-start.ps1')
}

function readyPath() {
  return path.join(app.getPath('userData'), 'shell-ready.json')
}

// What the registry holds: the wrapper, run without a profile and with no console window.
function command() {
  return `powershell.exe -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "${scriptPath()}"`
}

// PowerShell string literals escape a quote by doubling it.
function quote(value) {
  return String(value).replace(/'/g, "''")
}

function wrapper() {
  // A packaged NetShell is its own executable; an unpackaged checkout is started the way
  // `electron .` starts it, with the app folder as the argument.
  const start = app.isPackaged
    ? `Start-Process -FilePath '${quote(process.execPath)}' -PassThru`
    : `Start-Process -FilePath '${quote(process.execPath)}' -ArgumentList '${quote(app.getAppPath().replace(/[\\/]+$/, ''))}' -PassThru`
  return `# NetShell's sign-in entry point, written by Settings -> Advanced.
# Windows starts this command instead of Explorer. NetShell writes the ready file once its bar is on
# screen; if that never happens this starts Explorer, because a session with no shell is a blank
# screen with no way back.
$ErrorActionPreference = 'SilentlyContinue'
$ready = '${quote(readyPath())}'
$explorer = Join-Path $env:SystemRoot 'explorer.exe'

Remove-Item -LiteralPath $ready -Force
$shell = ${start}

for ($i = 0; $i -lt 60; $i++) {
  if (Test-Path -LiteralPath $ready) {
    if ($shell) { while (-not $shell.HasExited) { Start-Sleep -Milliseconds 1000 } }
    exit
  }
  if ($shell -and $shell.HasExited) { break }
  Start-Sleep -Milliseconds 500
}

Start-Process -FilePath $explorer
`
}

function reg(args) {
  return new Promise((resolve, reject) => {
    execFile('reg.exe', args, { windowsHide: true }, (error, stdout) => {
      if (error) reject(error)
      else resolve(String(stdout || ''))
    })
  })
}

// The value as it stands. A PC that has never been asked has none, which means Explorer.
async function read() {
  try {
    const text = await reg(['query', KEY, '/v', VALUE])
    // reg prints the value on its own line: "    Shell    REG_SZ    <command>".
    const line = text.split(/\r?\n/).find((entry) => /^\s*Shell\s+REG_/i.test(entry))
    return line ? line.replace(/^\s*Shell\s+REG_\w+\s*/i, '').trim() : ''
  } catch {
    return ''
  }
}

// The registry keeps the command as it was typed, and it can be entered with or without the quotes,
// so the comparison is on the words rather than on the exact string.
function normalised(value) {
  return String(value || '').replace(/"/g, '').replace(/\s+/g, ' ').trim().toLowerCase()
}

async function status() {
  const value = await read()
  return { ok: true, value, command: command(), active: normalised(value) === normalised(command()) }
}

// The answer is what the registry says afterwards, not reg.exe's exit code: a value that did not take
// must not read as success.
async function enable() {
  try {
    await fsp.mkdir(path.dirname(scriptPath()), { recursive: true })
    await fsp.writeFile(scriptPath(), wrapper(), 'utf8')
    await reg(['add', KEY, '/v', VALUE, '/t', 'REG_SZ', '/d', command(), '/f'])
  } catch {
    // reported by the status that follows
  }
  const next = await status()
  return { ...next, ok: next.active }
}

// Removing the value leaves the machine's own shell in charge, which is Explorer unless something
// else has claimed it.
async function disable() {
  try {
    await reg(['delete', KEY, '/v', VALUE, '/f'])
  } catch {
    // there was nothing to remove
  }
  try {
    await fsp.rm(scriptPath(), { force: true })
  } catch {
    // a leftover wrapper is harmless without a value pointing at it
  }
  notReady()
  const next = await status()
  return { ...next, ok: !next.active }
}

// Told to the wrapper by the app once its bar is actually on screen; until then the wrapper's timeout
// is what decides. A marker that cannot be written is a start the wrapper should not trust.
function markReady() {
  try {
    fs.mkdirSync(path.dirname(readyPath()), { recursive: true })
    fs.writeFileSync(readyPath(), `${JSON.stringify({ ready: true, pid: process.pid })}\n`, 'utf8')
  } catch {
    // the wrapper starts Explorer instead, which is the safe way to fail
  }
}

function notReady() {
  try {
    fs.rmSync(readyPath(), { force: true })
  } catch {
    // nothing to clear
  }
}

module.exports = { status, enable, disable, command, markReady, notReady, scriptPath, readyPath }
