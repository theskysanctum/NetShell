'use strict'

// A community list of adult names, kept as a just-in-case layer behind the shelf's own list.
//
// The shelf only knows the sites and games NetShell lists. Someone can reach an adult site that is
// not in the catalog at all, so a community list of adult domains is shipped beside it: Steven
// Black's porn-only hosts file, names only, taken as a snapshot at build time rather than fetched at
// start (a start that waits on the network is slow, and fails with no network).
//
//   source: https://github.com/StevenBlack/hosts  (alternates/porn-only/hosts)
//   taken:  12 December 2026, 76,837 names
//
// To refresh it, replace `data/adult-community.txt` with a new snapshot: one name per line, sorted.

const fs = require('node:fs')
const path = require('node:path')

const FILE = path.join(__dirname, 'data', 'adult-community.txt')

// Names the community list catches that are not adult, and that NetShell offers as general sites
// elsewhere in the launcher. Blocking them would be a surprise, so they stay open while the shelf
// is shut, the same way Newgrounds is left open on the shelf's own list.
const ALLOW = new Set(['theindex.moe', 'kawaiifu.com', 'limetorrents.lol'])

function allowed(name) {
  for (const keep of ALLOW) if (name === keep || name.endsWith(`.${keep}`)) return true
  return false
}

let cached = null

/** The names in the list, read once. A missing file leaves the block with the shelf's own hosts. */
function names() {
  if (cached) return cached
  const found = new Set()
  try {
    for (const line of fs.readFileSync(FILE, 'utf8').split('\n')) {
      const name = line.trim().toLowerCase()
      if (name && !allowed(name)) found.add(name)
    }
  } catch {
    // no list on disk: the shelf's own hosts still stand
  }
  cached = found
  return cached
}

module.exports = { names, ALLOW, filePath: FILE }
