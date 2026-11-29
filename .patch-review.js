const fs = require('node:fs')

const ROOT = 'C:/NetShell'
const read = (file) => fs.readFileSync(`${ROOT}/${file}`, 'utf8')
const write = (file, text) => fs.writeFileSync(`${ROOT}/${file}`, text, 'utf8')

function patch(file, pairs) {
  let text = read(file)
  const crlf = text.includes('\r\n')
  for (const [from, to, what] of pairs) {
    const before = text
    text = text.replace(from, to)
    if (text === before && crlf) text = text.replace(from.replace(/\n/g, '\r\n'), to.replace(/\n/g, '\r\n'))
    if (text === before) throw new Error(`${file}: missed ${what}`)
  }
  write(file, text)
}

patch('src/desktop/desktop.js', [
  [
    `let windowedMode = false
// Whether Windows starts NetShell at sign-in, read from this user's own shell setting.
// The folders Games and the emulators are read from, as the Advanced pane last showed them.`,
    `let windowedMode = false
// The folders Games and the emulators are read from, as the Advanced pane last showed them.`,
    'dangling comment',
  ],
  [
    `  // The way out of shell mode: ending the session is what brings the desktop's own shell back.
  { id: 'signout', label: 'Sign out' },`,
    `  { id: 'signout', label: 'Sign out' },`,
    'signout comment',
  ],
  [
    `// Exiting is only available in windowed mode; while NetShell is the shell there is no quit action.
function powerActionList() {
  return windowedMode ? [...POWER_ACTIONS, { id: 'exit', label: 'Exit NetShell' }] : POWER_ACTIONS
}`,
    `// Closing NetShell is safe now that Explorer is always the shell underneath: the bar hands the
// taskbar back and the desktop is still there, so the way out is offered whether or not there is a
// tray icon to quit from.
function powerActionList() {
  return [...POWER_ACTIONS, { id: 'exit', label: 'Exit NetShell' }]
}`,
    'power action list',
  ],
  [
    `    subtitle: 'Where games and emulators live, and the shell Windows starts at sign-in.',`,
    `    subtitle: 'Where games and emulators live.',`,
    'advanced subtitle',
  ],
])

patch('electron/main.js', [
  [
    `// Quitting while NetShell is the shell takes the taskbar and the desktop with it, so the session is
// handed back to Explorer first. The check has to be synchronous: will-quit cannot wait, and a
// second explorer.exe while Explorer is already up would open a folder window.`,
    `// If Explorer has gone while the bar was up, quitting would leave the session with no taskbar and no
// desktop, so it is started again on the way out. The check has to be synchronous: will-quit cannot
// wait, and a second explorer.exe while Explorer is already up would open a folder window instead.`,
    'handDesktopBack comment',
  ],
  [
    `// Ending the session is the way out of shell mode: signing out leaves Explorer (or whatever is set
// to start at sign-in) to come back, where quitting NetShell would leave no shell at all.`,
    `// Ending the session: these are Windows' own commands, run only after the confirmation below, and
// NetShell is started by hand, so nothing here comes back until the user launches it again.`,
    'power commands comment',
  ],
  [
    `    case 'exit':
      // Normal NetShell is the shell; quitting it belongs to windowed mode.
      if (!WINDOWED) return { ok: false, error: 'Exit is unavailable while NetShell is the shell.' }
      setTimeout(() => app.quit(), 0)
      return { ok: true }`,
    `    case 'exit':
      // Quitting is always safe: Explorer is the shell, and the bar hands the taskbar back on its way
      // out (see will-quit).
      setTimeout(() => app.quit(), 0)
      return { ok: true }`,
    'dead exit guard',
  ],
  [
    `  // Windows is ending the session: nothing here may delay it, and Explorer should not be started on
  // the way out because the sign-in shell takes over from the sign-in screen.`,
    `  // Windows is ending the session: nothing here may delay it, and Explorer should not be started on
  // the way out because the next sign-in brings its own.`,
    'session-end comment',
  ],
  [
    `    // In shell mode the bar is the taskbar; a tray icon would only add a NetShell entry to
    // NetShell's own notification area. Windowed mode keeps it for access from Explorer's tray.`,
    `    // With the bar up, its own notification area replaces Explorer's, so a tray icon would only
    // double it; windowed mode keeps the tray for access from Explorer's corner.`,
    'tray comment',
  ],
])

patch('electron/bar.js', [
  [
    `  // Whether the bar window exists at all, which is what the shell's start-up check asks.`,
    `  // Whether the bar window exists at all, which is what the start-up check asks.`,
    'bar comment',
  ],
])

console.log('review cleanups applied')
