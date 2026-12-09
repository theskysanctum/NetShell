'use strict'

// NetShell can install its own updates. It asks GitHub for the newest build release, downloads that
// release's installer, closes itself, and a small PowerShell helper runs the setup quietly and starts
// the launcher again when the install is done.
//
// The setup installs for every user, so Windows shows one "Do you want to allow this app to make
// changes?" prompt. Nothing here can avoid that prompt: it is the same one the download page's
// installer asks for. Until it is answered the launcher is already closing, which is the point: the
// old copy is out of the way before its files are replaced.

const fs = require('node:fs')
const fsp = require('node:fs/promises')
const path = require('node:path')
const { spawn } = require('node:child_process')
const { app } = require('electron')
const buildInfo = require('./build-info')

const RELEASES = 'https://api.github.com/repos/theskysanctum/NetShell/releases?per_page=10'
const HEADERS = { 'User-Agent': 'NetShell-launcher', Accept: 'application/vnd.github+json' }

// One install at a time: a second click while the first download runs would race the same file.
let busy = false

// The release workflow publishes one build-N release per commit. The update check only needs the
// newest of those, and a development checkout has no number to compare, so it simply reads as older.
async function check() {
  const current = buildInfo.info()
  try {
    const response = await fetch(RELEASES, { headers: HEADERS, signal: AbortSignal.timeout(10000) })
    if (!response.ok) return { ok: false, error: `GitHub answered ${response.status}.` }
    const releases = await response.json()
    const latest = (Array.isArray(releases) ? releases : []).find((release) => /^build-\d+/.test(String(release.tag_name)))
    if (!latest) return { ok: false, error: 'No NetShell build release was found.' }
    const number = Number((String(latest.tag_name).match(/\d+/) || [0])[0]) || 0
    // The installer is the one file on the release, so the newest build is the setup itself.
    const asset = (Array.isArray(latest.assets) ? latest.assets : []).find((item) => /\.exe$/i.test(String(item.name)))
    return {
      ok: true,
      current,
      latest: {
        tag: String(latest.tag_name),
        name: String(latest.name || latest.tag_name),
        url: String(latest.html_url || ''),
        number,
        publishedAt: String(latest.published_at || ''),
        setup: asset
          ? {
              name: path.basename(String(asset.name)),
              url: String(asset.browser_download_url || ''),
              size: Number(asset.size) || 0,
            }
          : null,
      },
      newer: number > current.number,
    }
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error) }
  }
}

function setupFolder() {
  return path.join(app.getPath('temp'), 'netshell-update')
}

// A download that came back as a web page instead of a program is thrown away rather than handed to
// Windows: the first two bytes of a program are what every Windows setup starts with.
async function looksLikeProgram(file) {
  const head = Buffer.alloc(2)
  const handle = await fsp.open(file, 'r')
  try {
    await handle.read(head, 0, 2, 0)
  } finally {
    await handle.close()
  }
  return head[0] === 0x4d && head[1] === 0x5a
}

async function download(setup, onStatus) {
  const folder = setupFolder()
  await fsp.mkdir(folder, { recursive: true })
  const file = path.join(folder, setup.name)
  const response = await fetch(setup.url, {
    headers: { 'User-Agent': 'NetShell-launcher' },
    redirect: 'follow',
    signal: AbortSignal.timeout(10 * 60 * 1000),
  })
  if (!response.ok || !response.body) throw new Error(`GitHub answered ${response.status} for the installer.`)
  const total = Number(response.headers.get('content-length')) || setup.size || 0
  const handle = await fsp.open(file, 'w')
  let received = 0
  let told = 0
  try {
    for await (const chunk of response.body) {
      await handle.write(chunk)
      received += chunk.length
      // A message every quarter of a second is enough to keep the note moving without flooding it.
      if (Date.now() - told > 250) {
        told = Date.now()
        onStatus({ phase: 'download', name: setup.name, received, total })
      }
    }
  } finally {
    await handle.close()
  }
  if (total && received !== total) throw new Error('The installer download stopped before the end.')
  if (!(await looksLikeProgram(file))) throw new Error('GitHub answered with a web page instead of the installer.')
  return file
}

// Where the setup puts the launcher. A copy that was installed sits in that folder already — it has
// the uninstaller beside it — and anything else is a development checkout, so the setup's own default
// folder is where the launcher will be afterwards. The silent install keeps the folder of the copy it
// replaces, so this is the folder the launcher comes back from.
function launchTarget() {
  const here = app.getAppPath()
  const installed = fs.existsSync(path.join(here, 'unins000.exe'))
  const root = installed ? here : path.join(process.env.ProgramFiles || 'C:\\Program Files', 'NetShell')
  return {
    exe: path.join(root, 'node_modules', 'electron', 'dist', 'electron.exe'),
    dir: root,
    // The copy that is running now. An update that does not go through starts this one again, so a
    // refused permission prompt or a failed setup never leaves the PC with no launcher.
    previous: { exe: process.execPath, dir: here },
  }
}

// The helper waits for this launcher to end before it opens the setup, runs it with its wizard off,
// and starts the new copy. When the setup does not go through — the permission prompt was answered
// with No, it failed, or the new copy is not where it should be — the copy that was here starts
// again instead, so the PC is never left with no launcher. It is started detached so it outlives the
// process that starts it; hidden, because all it has to show is the setup's own progress and the
// permission prompt.
const HELPER = `param([int]$LauncherPid, [string]$Setup, [string]$Launch, [string]$Folder, [string]$Previous, [string]$PreviousFolder)

# The launcher has to be gone before its files are replaced. This waits for the copy this was started
# from to end, and gives up after a minute rather than waiting on a process that never closes.
$deadline = (Get-Date).AddSeconds(60)
while ((Get-Date) -lt $deadline) {
  if (-not (Get-Process -Id $LauncherPid -ErrorAction SilentlyContinue)) { break }
  Start-Sleep -Milliseconds 200
}

# /SILENT keeps the wizard off the screen. /CLOSEAPPLICATIONS lets the setup close a launcher that is
# still open, and /NORESTART keeps Windows itself out of it. The permission prompt is Windows asking
# for the install that this copy cannot make for the whole PC on its own, and answering it with No
# comes back here as an error, not as a setup that ran.
# /SUPPRESSMSGBOXES keeps a message the setup would put up from waiting for an answer nobody can see:
# a setup that cannot go on then ends with an error code instead of hanging, and the copy that was
# running starts again below.
$installed = $false
try {
  $result = Start-Process -FilePath $Setup -ArgumentList '/SILENT', '/SUPPRESSMSGBOXES', '/CLOSEAPPLICATIONS', '/NORESTART' -Verb RunAs -PassThru -Wait -ErrorAction Stop
  $installed = ($null -ne $result) -and ($result.ExitCode -eq 0)
} catch {
  $installed = $false
}

Start-Sleep -Milliseconds 500

# The new copy when the install went through, and otherwise the copy that was running before it, so
# NetShell always comes back and the update can be tried again from its About pane.
if ($installed -and $Launch -and (Test-Path -LiteralPath $Launch)) {
  Start-Process -FilePath $Launch -ArgumentList '.' -WorkingDirectory $Folder
} elseif ($Previous -and (Test-Path -LiteralPath $Previous)) {
  Start-Process -FilePath $Previous -ArgumentList '.' -WorkingDirectory $PreviousFolder
}
`

async function writeHelper() {
  const folder = setupFolder()
  await fsp.mkdir(folder, { recursive: true })
  const file = path.join(folder, 'install-update.ps1')
  await fsp.writeFile(file, HELPER, 'utf8')
  return file
}

// The helper has to be running before this launcher closes: it waits for that close, so a helper that
// never started would leave nothing to install the update and nothing on the screen. Windows tells
// this as 'spawn' when the helper is up and 'error' when PowerShell is not there to start it, so the
// answer waits for one of the two.
function startHelper(file, setup, target) {
  return new Promise((resolve) => {
    let child
    try {
      child = spawn(
        'powershell.exe',
        [
          '-NoProfile',
          '-NonInteractive',
          '-ExecutionPolicy',
          'Bypass',
          '-WindowStyle',
          'Hidden',
          '-File',
          file,
          '-LauncherPid',
          String(process.pid),
          '-Setup',
          setup,
          '-Launch',
          target.exe,
          '-Folder',
          target.dir,
          '-Previous',
          target.previous.exe,
          '-PreviousFolder',
          target.previous.dir,
        ],
        { detached: true, stdio: 'ignore', windowsHide: true },
      )
    } catch (error) {
      resolve({ ok: false, error: String((error && error.message) || error) })
      return
    }
    child.once('error', (error) => resolve({ ok: false, error: String((error && error.message) || error) }))
    child.once('spawn', () => {
      child.unref()
      resolve({ ok: true })
    })
  })
}

/**
 * Downloads the newest build's installer and starts the helper that installs it. The caller quits
 * this launcher once this answers ok: the helper is waiting for exactly that, and nothing quits when
 * the helper does not start.
 */
async function install(onStatus = () => {}) {
  if (busy) return { ok: false, error: 'An update is already being installed.' }
  busy = true
  try {
    const found = await check()
    if (!found.ok) return found
    if (!found.newer) return { ok: false, error: 'This is already the newest build.' }
    if (!found.latest.setup) return { ok: false, error: 'That release has no installer to download.' }

    onStatus({ phase: 'download', name: found.latest.setup.name, received: 0, total: found.latest.setup.size })
    const setup = await download(found.latest.setup, onStatus)
    const helper = await writeHelper()
    const target = launchTarget()
    onStatus({ phase: 'install', name: found.latest.setup.name })
    const started = await startHelper(helper, setup, target)
    if (!started.ok) {
      return { ok: false, error: `The update helper did not start, so NetShell stays open. ${started.error}` }
    }
    return { ok: true, setup, install: found.latest.number }
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error) }
  } finally {
    busy = false
  }
}

module.exports = { check, install }
