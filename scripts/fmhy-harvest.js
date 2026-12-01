'use strict'

// The Entertainment shelves carry the free sites catalogued by FMHY (https://fmhy.net/), and this
// rebuilds that list from the wiki's own markdown. electron/fmhy-sites.js is the output, checked in
// so a launcher build never touches the network and the list can be read in a diff.
//
//   node scripts/fmhy-harvest.js            rewrite electron/fmhy-sites.js, saying what changed
//   node scripts/fmhy-harvest.js --dry-run  fetch and report, write nothing
//
// Only the sections that point at a site to watch, listen to or read are taken. FMHY's tools, clients,
// downloaders, torrent indexers, Telegram and Discord channels, apps and store pages are not: these
// shelves want destinations, not utilities. Its NSFW page is not read either.
//
// A page that fails to arrive, or a harvest that comes back far too small, is an error rather than a
// rewrite, so a bad afternoon upstream cannot empty the shelf.

const fs = require('node:fs')
const path = require('node:path')

const root = path.join(__dirname, '..')
const target = path.join(root, 'electron', 'fmhy-sites.js')
const source = 'https://raw.githubusercontent.com/fmhy/edit/main/docs/'
const dryRun = process.argv.includes('--dry-run')
// Below this the harvest is treated as broken rather than thin: FMHY has never listed this few.
const MINIMUM = 500

// The wiki pages read, and on each, the sections whose entries are sites rather than tools. Heading
// names are matched without the ▷ marker FMHY puts in front of them.
const PAGES = {
  video: {
    kind: 'video',
    sections: [
      'Stream Aggregators',
      'P-Stream Forks',
      'Dedicated-Server',
      'Multi-Server',
      'Stream Lounges',
      'Free w/ Ads',
      'Video Streaming',
      'Anime Streaming',
      'Cartoon Streaming',
      'TV Streaming',
      'Drama Streaming',
      'Classics / Public Domain',
      'Film Archives',
      'Live TV',
      'Live Sports',
      'Sports Replays',
    ],
  },
  audio: {
    kind: 'music',
    sections: [
      'Streaming Sites',
      'Genre Specific Streaming',
      'Concerts / Live Performances',
      'DJ Mixes / Livesets',
      'Podcast Streaming',
      'Ambient / Relaxation',
      'Internet Radio',
      'Radio Directories',
      'Genre Specific Radio',
      'Lofi Radio',
      'Royalty Free Music',
      'Media Soundtracks',
      'Game Soundtracks',
      'Download Sites',
      'Genre Specific Ripping',
    ],
  },
  reading: {
    kind: 'books',
    sections: [
      'Public Domain',
      'PDF Search',
      'Calibre Libraries',
      'Light Novels',
      'Fanfiction / Stories',
      'Newspapers',
      'Downloading',
      'Streaming',
      'Comics',
      'Manga',
      'Magazines',
      'Textbooks',
      'STEM Resources',
      'History Books',
      'Quotes / Poetry',
      'Programming Books',
      'Academic Papers',
      'Manuals',
      'Declassified / Leaked Documents',
    ],
  },
}

// Hosts that are a conversation, a repository or a reference rather than a site with a shelf.
const BLOCKED_HOSTS = new Set([
  'reddit.com',
  'github.com',
  'gitlab.com',
  'discord.gg',
  'discord.com',
  't.me',
  'telegram.dog',
  'telegram.me',
  'wikipedia.org',
  'archive.ph',
  'archive.is',
  'rentry.co',
  'rentry.org',
  'pastebin.com',
  'greasyfork.org',
  'chrome.google.com',
  'addons.mozilla.org',
  'apps.apple.com',
  'play.google.com',
  'f-droid.org',
  'sourceforge.net',
  'youtube.com',
  'youtu.be',
  'twitch.tv',
  'fmhy.net',
  'fmhy.pages.dev',
  'twitter.com',
  'x.com',
  'instagram.com',
  'facebook.com',
  'patreon.com',
  'ko-fi.com',
])

// A document, a notebook or a spreadsheet is not a site to put on a shelf.
const NOT_A_SITE = /(^|\.)(google\.com|googleusercontent\.com|notion\.site|notion\.so|airtable\.com|trello\.com|forms\.gle|bit\.ly|tinyurl\.com)$/
// Nothing in this category is going on the shelf, whatever page it came from.
const REFUSED = /(loli|shota|child|underage|preteen)/i
// Link text that is a note about the entry rather than the entry itself.
const NOT_A_NAME = /^(discord|telegram|subreddit|status|github|gitlab|mirrors?|guide|wiki|note|feedback)$/i

function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^(www\d*|m|mobile|old|new)\./i, '').toLowerCase()
  } catch {
    return ''
  }
}

// Angle markers, bold, stars and the word joiners the wiki uses instead of trailing spaces.
function clean(text) {
  return text
    .replace(/[\u200b-\u200f\u2060\ufeff]/g, '')
    .replace(/\*\*|__/g, '')
    .replace(/[⭐🌟🔥]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function cleanHeading(text) {
  return clean(text.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1'))
    .replace(/^[▷►◄▶\s]+/, '')
    .trim()
}

function stringLiteral(value) {
  return "'" + value.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'"
}

// A host or a section name as an id: lower case, runs of anything else as one dash. A section's slug
// is the type its rows carry, so the launcher's sort table can match it.
function slug(text) {
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

async function readPage(page) {
  const response = await fetch(source + page + '.md', { headers: { 'user-agent': 'NetShell FMHY harvest' } })
  if (!response.ok) throw new Error(page + '.md: HTTP ' + response.status)
  return response.text()
}

// Every entry in the chosen sections, in the order the wiki lists it.
function harvest(page, text, config) {
  const wanted = new Set(config.sections)
  const rows = []
  let section = ''
  for (const line of text.split('\n')) {
    const heading = line.match(/^##\s+(.+)$/)
    if (heading) {
      const name = cleanHeading(heading[1])
      section = wanted.has(name) ? name : ''
      continue
    }
    if (!section || !line.startsWith('*')) continue
    const link = line.match(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/)
    if (!link) continue
    const name = clean(link[1])
    const url = link[2]
    const host = hostOf(url)
    if (!host || BLOCKED_HOSTS.has(host) || NOT_A_SITE.test(host)) continue
    if (!name || NOT_A_NAME.test(name) || /^\d+$/.test(name)) continue
    // The star sits before the link, and marks the wiki's own recommendation.
    const starred = /[⭐🌟]/.test(line.slice(0, line.indexOf('[')))
    const notes = line.slice(line.indexOf('](') + 2)
    const tier = /\b(paid|premium|subscription|paywall)\b/i.test(notes) ? 'freemium' : 'free'
    // The section is the site's place inside its kind, and the sort the launcher draws it under.
    rows.push({ page, kind: config.kind, section, type: slug(section), name, url, host, starred, tier })
  }
  return rows
}

// One row per host: the first mention wins, a later starred mention promotes it.
function perHost(rows) {
  const byHost = new Map()
  for (const row of rows) {
    const seen = byHost.get(row.host)
    if (!seen) byHost.set(row.host, row)
    else if (row.starred && !seen.starred) seen.starred = true
  }
  return [...byHost.values()]
}

// Every address NetShell already ships. The FMHY file itself is not read, so a rerun compares against
// the same list every time.
function shippedHosts() {
  const hosts = new Set()
  for (const file of ['apps.js', 'xrated-sites.js']) {
    const text = fs.readFileSync(path.join(root, 'electron', file), 'utf8')
    for (const match of text.matchAll(/url: '(https?:\/\/[^']+)'/g)) {
      const host = hostOf(match[1])
      if (host) hosts.add(host)
    }
  }
  return hosts
}

function moduleText(rows) {
  const label = { video: 'Video', music: 'Music', books: 'Books' }
  const order = ['video', 'music', 'books']
  const blocks = []
  const sorts = {}
  for (const kind of order) {
    const group = rows.filter((row) => row.kind === kind)
    if (!group.length) continue
    const bySection = new Map()
    for (const row of group) {
      if (!bySection.has(row.section)) bySection.set(row.section, [])
      bySection.get(row.section).push(row)
    }
    const lines = ['  // ' + label[kind] + ' — ' + group.length + ', from ' + [...new Set(group.map((row) => row.page))].join(' and ') + '.md']
    for (const [section, list] of bySection) {
      lines.push('  // ' + section + ' — ' + list.length)
      for (const row of list) {
        lines.push(
          '  { id: ' +
            stringLiteral(row.id) +
            ', name: ' +
            stringLiteral(row.name) +
            ', url: ' +
            stringLiteral(row.url) +
            ', kind: ' +
            stringLiteral(row.kind) +
            ', type: ' +
            stringLiteral(row.type) +
            ', tier: ' +
            stringLiteral(row.tier) +
            ' },',
        )
      }
    }
    blocks.push(lines.join('\n'))
    // The sections this kind has rows in, in the order they came: the sorts it is split by.
    sorts[kind] = [...bySection].map(([section, list]) => ({ type: list[0].type, label: section }))
  }
  const perKind = order.map((kind) => label[kind] + ' ' + rows.filter((row) => row.kind === kind).length).join(', ')
  const sortLines = []
  for (const kind of order) {
    if (!sorts[kind]) continue
    sortLines.push("    " + kind + ": [")
    for (const entry of sorts[kind]) {
      sortLines.push('      { type: ' + stringLiteral(entry.type) + ', label: ' + stringLiteral(entry.label) + ' },')
    }
    sortLines.push("    ],")
  }
  return [
    "'use strict'",
    '',
    '// The rest of the Entertainment shelves, taken from FMHY (https://fmhy.net/): its streaming, live TV,',
    '// radio, music and reading pages. Only the sections that point at a site to watch, listen to or read',
    "// were taken; FMHY's tools, clients, torrent indexers, Telegram channels and NSFW page were left out.",
    '// One row per host, no host NetShell already ships, and every row is free or freemium as FMHY lists',
    '// it: a site its notes call paid or subscription is marked freemium.',
    '//',
    '// Every id is prefixed fmhy- so these can be told apart from the shipped few, and nothing here is',
    '// fetched at build time: the list is the harvest, checked into the repo.',
    '//',
    '// Regenerate with npm run fmhy (scripts/fmhy-harvest.js). Edits made here by hand are lost to it.',
    '//',
    '// ' + rows.length + ' sites: ' + perKind + '.',
    '',
    'const sites = [',
    ...blocks,
    ']',
    '',
    '// The FMHY sections those rows came from, in the order the wiki lists them: the sorts each kind is',
    '// split by, label and all. A section with no rows left is not listed, so no empty sort is drawn.',
    'const sorts = {',
    ...sortLines,
    '}',
    '',
    'module.exports = { sites, sorts }',
    '',
  ].join('\n')
}

function previousRows() {
  if (!fs.existsSync(target)) return []
  try {
    const previous = require(target)
    delete require.cache[require.resolve(target)]
    // Older harvests exported the rows on their own.
    return Array.isArray(previous) ? previous : previous.sites || []
  } catch {
    return []
  }
}

async function main() {
  const shipped = shippedHosts()
  const rows = []
  for (const [page, config] of Object.entries(PAGES)) {
    rows.push(...harvest(page, await readPage(page), config))
  }
  const unique = perHost(rows)

  const added = []
  const ids = new Set()
  let shippedOut = 0
  let refusedOut = 0
  for (const row of unique) {
    if (shipped.has(row.host)) {
      shippedOut += 1
      continue
    }
    if (REFUSED.test(row.name) || REFUSED.test(row.host)) {
      refusedOut += 1
      console.log('skipped ' + row.name + ' (' + row.host + ')')
      continue
    }
    let id = 'fmhy-' + slug(row.host)
    let n = 2
    while (ids.has(id)) id = 'fmhy-' + slug(row.host) + '-' + n++
    ids.add(id)
    added.push({ ...row, id })
  }

  if (added.length < MINIMUM) {
    throw new Error('only ' + added.length + ' sites came back; refusing to rewrite the list')
  }

  const before = new Map(previousRows().map((row) => [row.id, row]))
  const after = new Map(added.map((row) => [row.id, row]))
  const fresh = [...after.values()].filter((row) => !before.has(row.id))
  const gone = [...before.values()].filter((row) => !after.has(row.id))

  const kinds = added.reduce((counts, row) => {
    counts[row.kind] = (counts[row.kind] || 0) + 1
    return counts
  }, {})
  console.log('harvested ' + added.length + ' sites from FMHY: ' + JSON.stringify(kinds))
  console.log('left out: ' + shippedOut + ' hosts NetShell already ships, ' + refusedOut + ' refused')
  console.log('new since the file: ' + fresh.length + (fresh.length ? ' (' + fresh.slice(0, 5).map((row) => row.name).join(', ') + ')' : ''))
  console.log('gone since the file: ' + gone.length + (gone.length ? ' (' + gone.slice(0, 5).map((row) => row.name).join(', ') + ')' : ''))

  if (dryRun) {
    console.log('dry run: electron/fmhy-sites.js not written.')
    return
  }
  fs.writeFileSync(target, moduleText(added))
  console.log('wrote ' + path.relative(root, target))
}

main().catch((error) => {
  console.error(error.message)
  process.exit(1)
})
