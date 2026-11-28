'use strict'

const { execFile } = require('node:child_process')
const { app } = require('electron')

// Windows starts the command in this key when the user signs in, and a per-user value wins over the
// machine's own shell, so NetShell can be the shell from sign-in without administrator rights and
// without changing what every other account on this PC starts.
//
// It is the shell NetShell already builds at runtime — its bar, its notification area, its
// Progman/WorkerW desktop — with nothing of Explorer's behind it, which is the state the app has been
// simulating since it started hiding Explorer's taskbar.
const KEY = 'HKCU\\Software\\Microsoft\\Windows NT\\CurrentVersion\\Winlogon'
const VALUE = 'Shell'

// The command Windows runs at sign-in: this same program, with the app folder when it is an
// unpackaged checkout started through Electron, the way `electron .` starts it now.
function command() {
  const exe = `"${process.execPath}"`
  if (app.isPackaged) return exe
  return `${exe} "${app.getAppPath().replace(/[\\/]+$/, '')}"`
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
  const next = await status()
  return { ...next, ok: !next.active }
}

module.exports = { status, enable, disable, command }
