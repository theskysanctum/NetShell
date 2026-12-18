'use strict'

// Copies the emulation tables the Go shell embeds into internal/core/emulation/data.
// Run with: node scripts/export-emulation-data.js
//
// Sources (read only, never edited):
//   vendor/netstar-core/data/platforms.json   platform table (slug, name, extensions)
//   vendor/netstar-core/data/cores.json       RetroArch core map
//   electron/data/batocera-systems.json       Batocera's default emulator table
//
// The output files are checked into internal/core/emulation/data so the Go
// package can embed them with go:embed. Re-run this script when the JS tables
// change.

const fs = require('node:fs')
const path = require('node:path')

const root = path.join(__dirname, '..')
const out = path.join(root, 'internal', 'core', 'emulation', 'data')

const files = [
  ['vendor/netstar-core/data/platforms.json', 'platforms.json'],
  ['vendor/netstar-core/data/cores.json', 'cores.json'],
  ['electron/data/batocera-systems.json', 'batocera-systems.json'],
]

fs.mkdirSync(out, { recursive: true })

for (const [source, target] of files) {
  const from = path.join(root, source)
  const to = path.join(out, target)
  const bytes = fs.readFileSync(from)
  // Validate that the file is JSON before copying it.
  JSON.parse(bytes.toString('utf8'))
  fs.writeFileSync(to, bytes)
  console.log(`${source} -> ${path.relative(root, to)} (${bytes.length} bytes)`)
}
