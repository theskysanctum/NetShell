#!/usr/bin/env node
'use strict'

// NetShell Connect on its own, without the shell:
//
//   node netshell-connect.js                  serve the phone app on this network
//   node netshell-connect.js --data-dir DIR   keep its files somewhere else, such as a NetShell profile
//
// It listens on port 8787, prints the address and pairing code, and stops with Ctrl+C. Everything a
// phone can do inside NetShell works here too: pairing, the trackpad and keyboard, the clipboard both
// ways, pings and notifications. The clipboard is the one Windows keeps, read and written through
// PowerShell and clip.exe, so nothing needs a window.
//
// The file NetShell keeps its paired phones in is %APPDATA%\netshell\netconnect.json; this entry keeps
// its own list in %APPDATA%\NetShell Connect unless --data-dir points at the shell's profile, which is how
// the same phone stays paired with both.

const os = require('node:os')
const path = require('node:path')
const { execFileSync } = require('node:child_process')

const netconnect = require('./electron/netshell-connect')

const roaming = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming')
const flag = process.argv.indexOf('--data-dir')
const dataDir = flag !== -1 && process.argv[flag + 1] ? process.argv[flag + 1] : path.join(roaming, 'NetShell Connect')

function clipboardRead() {
  try {
    return execFileSync('powershell.exe', ['-NoProfile', '-Command', 'Get-Clipboard -Raw'], {
      encoding: 'utf8',
      windowsHide: true,
    })
  } catch {
    return ''
  }
}

function clipboardWrite(text) {
  try {
    execFileSync('clip.exe', [], { input: text, windowsHide: true })
  } catch {
    // nothing to do: a clipboard Windows will not take leaves the phone's copy where it was
  }
}

netconnect.configure({ dataDir, clipboard: { read: clipboardRead, write: clipboardWrite } })

netconnect.on('devices', (devices) => {
  const connected = devices.filter((device) => device.reachable).length
  console.log(`NetShell Connect: ${devices.length} phone${devices.length === 1 ? '' : 's'} paired, ${connected} connected`)
})
netconnect.on('ping', (ping) => console.log(`NetShell Connect: ${ping.name} is looking for you`))
netconnect.on('clipboard', (clip) => console.log(`NetShell Connect: ${clip.device.name} sent its clipboard`))
netconnect.on('notify', (note) => console.log(`NetShell Connect: ${note.title || 'notification'} — ${note.text || ''}`))
netconnect.on('warn', (message) => console.warn(`NetShell Connect: ${message}`))

console.log(`NetShell Connect standalone, files in ${dataDir}`)
netconnect.start()

process.on('SIGINT', () => {
  netconnect.stop()
  process.exit(0)
})
