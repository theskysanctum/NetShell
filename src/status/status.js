'use strict'

const api = window.netshell
const panelInfo = {
  audio: { title: 'Audio', icon: 'volume_up' },
  wifi: { title: 'Wi-Fi', icon: 'wifi' },
  bluetooth: { title: 'Bluetooth', icon: 'bluetooth' },
  notifications: { title: 'Notifications', icon: 'notifications' },
}
const requestedPanel = new URLSearchParams(location.search).get('panel')
const panel = panelInfo[requestedPanel] ? requestedPanel : 'audio'

const statusTitle = document.getElementById('status-title')
const statusIcon = document.getElementById('status-icon')
const statusClose = document.getElementById('status-close')
const openSettings = document.getElementById('open-settings')
const audioPane = document.getElementById('audio-pane')
const wifiPane = document.getElementById('wifi-pane')
const bluetoothPane = document.getElementById('bluetooth-pane')
const audioStatus = document.getElementById('audio-status')
const audioVolume = document.getElementById('audio-volume')
const audioLevel = document.getElementById('audio-level')
const audioMute = document.getElementById('audio-mute')
const audioDevice = document.getElementById('audio-device')
const audioDevices = document.getElementById('audio-devices')
const wifiStatus = document.getElementById('wifi-status')
const wifiRadio = document.getElementById('wifi-radio')
const wifiScan = document.getElementById('wifi-scan')
const wifiNote = document.getElementById('wifi-note')
const wifiList = document.getElementById('wifi-list')
const wifiPassword = document.getElementById('wifi-password')
const wifiPasswordTitle = document.getElementById('wifi-password-title')
const wifiPasswordInput = document.getElementById('wifi-password-input')
const wifiPasswordConnect = document.getElementById('wifi-password-connect')
const wifiPasswordCancel = document.getElementById('wifi-password-cancel')
const wifiPasswordError = document.getElementById('wifi-password-error')
const bluetoothStatus = document.getElementById('bluetooth-status')
const bluetoothRadio = document.getElementById('bluetooth-radio')
const bluetoothScan = document.getElementById('bluetooth-scan')
const bluetoothNote = document.getElementById('bluetooth-note')
const bluetoothList = document.getElementById('bluetooth-list')
const notificationsPane = document.getElementById('notifications-pane')
const notificationsList = document.getElementById('notifications-list')
const notificationsCount = document.getElementById('notifications-count')
const notificationsEmpty = document.getElementById('notifications-empty')
const notificationsClear = document.getElementById('notifications-clear')

let audioState = { output: { devices: [], level: 0, mute: false } }
let wifiState = {}
let pendingWifi = null
let wifiScanning = false
let bluetoothState = {}
let bluetoothScanning = false
let statusVisible = false

function icon(name) {
  const span = document.createElement('span')
  span.className = 'icon'
  span.setAttribute('aria-hidden', 'true')
  span.textContent = name
  return span
}

function setPill(element, text, online = false) {
  element.textContent = text
  element.classList.toggle('online', Boolean(online))
}

function addDeviceRow(list, glyph, name, meta, action) {
  const row = document.createElement('div')
  row.className = 'device-row'
  row.append(icon(glyph))

  const title = document.createElement('span')
  title.className = 'device-name'
  title.textContent = name
  row.append(title)

  if (meta) {
    const detail = document.createElement('span')
    detail.className = 'device-meta'
    detail.textContent = meta
    row.append(detail)
  }
  if (action) row.append(action)
  list.append(row)
}

function smallButton(label, onClick, primary = false) {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = primary ? 'status-button primary' : 'status-button'
  button.textContent = label
  button.addEventListener('click', onClick)
  return button
}

/* ---------------------------------------------------------------- audio */

function renderAudio(result) {
  if (!result || !result.ok) {
    setPill(audioStatus, 'Unavailable')
    return
  }
  audioState = result
  const output = result.output || { devices: [], level: 0, mute: false }
  const devices = Array.isArray(output.devices) ? output.devices : []
  const current = devices.find((device) => device.default)
  setPill(audioStatus, current ? current.name : 'No default output', Boolean(current))
  const level = Math.round((Number(output.level) || 0) * 100)
  audioVolume.value = String(level)
  audioLevel.textContent = `${level}%`
  audioVolume.disabled = !current
  audioMute.disabled = !current
  audioMute.textContent = output.mute ? 'Unmute' : 'Mute'
  audioDevice.textContent = output.mute ? 'Muted' : ''

  audioDevices.textContent = ''
  for (const device of devices) {
    const use = device.default
      ? null
      : smallButton('Use', async () => {
          const changed = await api.setAudioDefault(0, device.id)
          if (changed && changed.status) renderAudio(changed.status)
          else await refreshAudio()
        })
    addDeviceRow(audioDevices, device.default ? 'speaker' : 'audio_file', device.name, device.default ? 'Default' : '', use)
  }
}

async function refreshAudio() {
  if (!api || typeof api.audioStatus !== 'function') return
  try {
    renderAudio(await api.audioStatus())
  } catch {
    setPill(audioStatus, 'Unavailable')
  }
}

audioVolume.addEventListener('input', () => {
  audioLevel.textContent = `${audioVolume.value}%`
})
audioVolume.addEventListener('change', async () => {
  if (!api || typeof api.setAudioVolume !== 'function') return
  await api.setAudioVolume(0, Number(audioVolume.value) / 100)
  await refreshAudio()
})
audioMute.addEventListener('click', async () => {
  if (!api || typeof api.setAudioMute !== 'function') return
  const output = audioState.output || { mute: false }
  await api.setAudioMute(0, !output.mute)
  await refreshAudio()
})

/* ---------------------------------------------------------------- Wi-Fi */

function closeWifiPassword() {
  pendingWifi = null
  wifiPassword.hidden = true
  wifiPasswordInput.value = ''
  wifiPasswordError.hidden = true
  wifiPasswordError.textContent = ''
}

function openWifiPassword(network) {
  pendingWifi = network
  wifiPasswordTitle.textContent = `Password for ${network.ssid}`
  wifiPasswordInput.value = ''
  wifiPasswordError.hidden = true
  wifiPassword.hidden = false
  wifiPasswordInput.focus()
}

function renderWifi(wifi) {
  wifiState = wifi || {}
  const available = Boolean(wifiState.available)
  const radioOn = Boolean(wifiState.radioOn)
  const connected = Boolean(wifiState.connected)
  const supported = wifiState.radioSupported !== false
  const signal = wifiState.signal === null || wifiState.signal === undefined ? '' : ` · ${wifiState.signal}%`
  wifiRadio.checked = radioOn
  wifiRadio.disabled = !available || !supported
  setPill(
    wifiStatus,
    !available ? 'No adapter' : !radioOn ? 'Radio off' : connected ? `${wifiState.ssid}${signal}` : 'Not connected',
    connected,
  )
  wifiScan.disabled = !available || !radioOn || !supported || wifiScanning
  if (!available) wifiNote.textContent = 'No wireless adapter was found.'
  else if (!radioOn) wifiNote.textContent = 'Turn the radio on to scan.'
}

function renderWifiNetworks(networks) {
  wifiList.textContent = ''
  const list = Array.isArray(networks) ? networks : []
  if (!list.length) return
  for (const network of list) {
    const action = network.connected
      ? null
      : smallButton(
          network.saved || !network.secured ? 'Connect' : 'Join',
          () => connectNetwork(network),
          true,
        )
    const meta = network.connected
      ? 'Connected'
      : [
          network.saved ? 'Saved' : network.secured ? 'Secured' : 'Open',
          network.signal === null || network.signal === undefined ? '' : `${network.signal}%`,
        ]
          .filter(Boolean)
          .join(' · ')
    addDeviceRow(wifiList, network.secured ? 'lock' : 'wifi', network.ssid, meta, action)
  }
}

async function scanNetworks() {
  if (!api || typeof api.scanWifi !== 'function' || wifiScanning) return
  wifiScanning = true
  wifiScan.disabled = true
  wifiNote.textContent = 'Scanning…'
  try {
    const result = await api.scanWifi()
    if (result && result.wifi) renderWifi(result.wifi)
    renderWifiNetworks(result && result.networks)
    if (result && result.error) wifiNote.textContent = result.error
    else {
      const count = result && Array.isArray(result.networks) ? result.networks.length : 0
      wifiNote.textContent = count ? `${count} network${count === 1 ? '' : 's'}` : 'No networks found.'
    }
  } catch {
    wifiNote.textContent = 'Windows could not scan for networks.'
  } finally {
    wifiScanning = false
    wifiScan.disabled = !wifiState.available || !wifiState.radioOn || wifiState.radioSupported === false
  }
}

async function refreshWifi(scan = false) {
  if (!api || typeof api.wifiStatus !== 'function') return
  try {
    const status = await api.wifiStatus()
    renderWifi(status)
    if (scan && status && status.radioOn) await scanNetworks()
  } catch {
    setPill(wifiStatus, 'Unavailable')
  }
}

async function connectNetwork(network, password = '') {
  if (!api || typeof api.connectWifi !== 'function') return
  if (network.secured && !network.saved && !password) {
    openWifiPassword(network)
    return
  }
  wifiNote.textContent = `Connecting to ${network.ssid}…`
  try {
    const result = await api.connectWifi({ ...network, password })
    if (result && result.status) renderWifi(result.status)
    if (result && result.ok) {
      closeWifiPassword()
      await scanNetworks()
      wifiNote.textContent = `Connected to ${network.ssid}.`
    } else if (result && result.needsPassword) {
      openWifiPassword(network)
    } else {
      wifiNote.textContent = (result && result.error) || 'Windows could not connect.'
      if (!wifiPassword.hidden) {
        wifiPasswordError.textContent = wifiNote.textContent
        wifiPasswordError.hidden = false
      }
    }
  } catch {
    wifiNote.textContent = 'Windows could not connect.'
  }
}

wifiRadio.addEventListener('change', async () => {
  if (!api || typeof api.setWifiRadio !== 'function') return
  wifiRadio.disabled = true
  const on = wifiRadio.checked
  wifiNote.textContent = on ? 'Turning Wi-Fi on…' : 'Turning Wi-Fi off…'
  try {
    const result = await api.setWifiRadio(on)
    if (result && result.status) renderWifi(result.status)
    if (!result || !result.ok) wifiNote.textContent = (result && result.error) || 'Windows rejected that change.'
    else if (on) await scanNetworks()
    else {
      wifiList.textContent = ''
      wifiNote.textContent = 'Wi-Fi is off.'
    }
  } catch {
    wifiNote.textContent = 'Windows rejected that change.'
  } finally {
    wifiRadio.disabled = !wifiState.available || wifiState.radioSupported === false
  }
})
wifiScan.addEventListener('click', scanNetworks)
wifiPasswordConnect.addEventListener('click', () => {
  if (pendingWifi) connectNetwork(pendingWifi, wifiPasswordInput.value)
})
wifiPasswordCancel.addEventListener('click', closeWifiPassword)
wifiPasswordInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    event.preventDefault()
    if (pendingWifi) connectNetwork(pendingWifi, wifiPasswordInput.value)
  }
})

/* ------------------------------------------------------------ bluetooth */

function renderBluetooth(status) {
  bluetoothState = status || {}
  const available = Boolean(bluetoothState.available)
  const on = Boolean(bluetoothState.on)
  bluetoothRadio.checked = on
  bluetoothRadio.disabled = !available
  setPill(bluetoothStatus, !available ? 'No hardware' : on ? 'On' : 'Off', on)
  bluetoothScan.disabled = !available || !on || bluetoothScanning
  if (!available) bluetoothNote.textContent = 'No Bluetooth hardware.'
  else if (!on) bluetoothNote.textContent = 'Turn Bluetooth on to find devices.'

  bluetoothList.textContent = ''
  const devices = Array.isArray(bluetoothState.devices) ? bluetoothState.devices : []
  for (const device of devices) {
    const action = smallButton(
      device.remembered ? 'Unpair' : 'Pair',
      () => (device.remembered ? unpairBluetooth(device) : pairBluetooth(device)),
      !device.remembered,
    )
    addDeviceRow(
      bluetoothList,
      'bluetooth',
      device.name || device.id,
      device.connected ? 'Connected' : device.remembered ? 'Paired' : 'Nearby',
      action,
    )
  }
}

async function refreshBluetooth() {
  if (!api || typeof api.bluetoothStatus !== 'function') return
  try {
    renderBluetooth(await api.bluetoothStatus())
  } catch {
    setPill(bluetoothStatus, 'Unavailable')
  }
}

async function discoverBluetooth() {
  if (!api || typeof api.discoverBluetooth !== 'function' || bluetoothScanning) return
  bluetoothScanning = true
  bluetoothScan.disabled = true
  bluetoothNote.textContent = 'Looking for devices…'
  try {
    const result = await api.discoverBluetooth()
    if (result && result.status) renderBluetooth(result.status)
    if (result && result.error) bluetoothNote.textContent = result.error
    else {
      const count = result && Array.isArray(result.devices) ? result.devices.length : 0
      bluetoothNote.textContent = `${count} nearby device${count === 1 ? '' : 's'}.`
    }
  } catch {
    bluetoothNote.textContent = 'Windows could not search for devices.'
  } finally {
    bluetoothScanning = false
    bluetoothScan.disabled = !bluetoothState.available || !bluetoothState.on
  }
}

async function pairBluetooth(device) {
  if (!api || typeof api.pairBluetooth !== 'function') return
  bluetoothNote.textContent = `Pairing ${device.name || device.id}…`
  try {
    const result = await api.pairBluetooth(device.id)
    if (result && result.status) renderBluetooth(result.status)
    bluetoothNote.textContent = result && result.ok ? `Paired ${device.name || device.id}.` : (result && result.error) || 'Could not pair.'
  } catch {
    bluetoothNote.textContent = 'Could not pair.'
  }
}

async function unpairBluetooth(device) {
  if (!api || typeof api.unpairBluetooth !== 'function') return
  try {
    const result = await api.unpairBluetooth(device.id)
    if (result && result.status) renderBluetooth(result.status)
    bluetoothNote.textContent = result && result.ok ? `Removed ${device.name || device.id}.` : (result && result.error) || 'Could not remove.'
  } catch {
    bluetoothNote.textContent = 'Could not remove.'
  }
}

bluetoothRadio.addEventListener('change', async () => {
  if (!api || typeof api.setBluetoothRadio !== 'function') return
  bluetoothRadio.disabled = true
  const on = bluetoothRadio.checked
  try {
    const result = await api.setBluetoothRadio(on)
    if (result && result.status) renderBluetooth(result.status)
    if (!result || !result.ok) bluetoothNote.textContent = (result && result.error) || 'Windows rejected that change.'
  } catch {
    bluetoothNote.textContent = 'Windows rejected that change.'
  } finally {
    bluetoothRadio.disabled = !bluetoothState.available
  }
})
bluetoothScan.addEventListener('click', discoverBluetooth)

/* --------------------------------------------------------- notifications */

// The list the toast window keeps: a card is on screen for three seconds, and what it said reads
// here afterwards. Opening the panel marks it read, which is what the bar's badge counts.
function timeAgo(at) {
  const seconds = Math.max(0, Math.round((Date.now() - Number(at)) / 1000))
  if (seconds < 60) return 'just now'
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.round(minutes / 60)
  return `${hours} h ago`
}

// One row per notification, kept between polls. The panel refreshes every couple of seconds while it
// is open, and rebuilding the list each time would take the keyboard and D-pad focus with it, so rows
// are added, removed and relabelled in place and focus is left where the reader put it.
const noticeRows = new Map() // id -> { row, open, glyph, title, text, meta }

function updateNotice(entry, item) {
  const name = item.title || 'Notification'
  entry.open.title = name
  entry.open.setAttribute('aria-label', `Open ${name}`)
  entry.title.textContent = name
  entry.text.textContent = item.text || ''
  entry.text.hidden = !item.text
  entry.glyph.textContent = item.icon || 'notifications'
  entry.meta.textContent = timeAgo(item.at)
  entry.dismiss.setAttribute('aria-label', `Dismiss ${name}`)
}

function noticeRow(item) {
  const row = document.createElement('div')
  row.className = 'notice'

  const open = document.createElement('button')
  open.type = 'button'
  open.className = 'notice-open'

  const glyph = icon(item.icon || 'notifications')
  glyph.classList.add('notice-icon')

  const body = document.createElement('span')
  body.className = 'notice-body'
  const title = document.createElement('span')
  title.className = 'notice-title'
  const text = document.createElement('span')
  text.className = 'notice-text'
  body.append(title, text)

  const meta = document.createElement('span')
  meta.className = 'notice-meta'
  open.append(glyph, body, meta)
  open.addEventListener('click', async () => {
    if (api && typeof api.notificationsActivate === 'function') await api.notificationsActivate(item.id)
    refreshNotifications()
  })

  const dismiss = document.createElement('button')
  dismiss.type = 'button'
  dismiss.className = 'notice-dismiss'
  dismiss.title = 'Dismiss'
  dismiss.append(icon('close'))
  dismiss.addEventListener('click', async () => {
    if (api && typeof api.notificationsDismiss === 'function') await api.notificationsDismiss(item.id)
    refreshNotifications()
  })

  row.append(open, dismiss)
  const entry = { row, open, glyph, title, text, meta, dismiss }
  updateNotice(entry, item)
  return entry
}

function renderNotifications(state) {
  const items = Array.isArray(state && state.items) ? state.items : []
  const keep = new Set(items.map((item) => item.id))
  const active = document.activeElement
  let lostFocus = false

  // Only what is gone is taken away; everything else keeps its element, and with it its focus.
  for (const [id, entry] of noticeRows) {
    if (keep.has(id)) continue
    if (entry.row.contains(active)) lostFocus = true
    entry.row.remove()
    noticeRows.delete(id)
  }

  // Newest first, so the list is walked in order and each row put where it belongs.
  let previous = null
  for (const item of items) {
    let entry = noticeRows.get(item.id)
    if (!entry) {
      entry = noticeRow(item)
      noticeRows.set(item.id, entry)
    } else {
      updateNotice(entry, item)
    }
    const target = previous ? previous.nextSibling : notificationsList.firstChild
    if (target !== entry.row) notificationsList.insertBefore(entry.row, target)
    previous = entry.row
  }

  notificationsCount.textContent = items.length ? `${items.length} recent` : 'Nothing yet'
  notificationsEmpty.hidden = items.length > 0
  notificationsClear.disabled = !items.length

  // The row that had focus can be the one that was just dismissed: move to the row that took its
  // place, or to Clear all, rather than dropping focus on the page.
  if (lostFocus) {
    const next = notificationsList.querySelector('.notice-open')
    const fallback = next || (!notificationsClear.disabled ? notificationsClear : statusClose)
    if (fallback) fallback.focus()
  }
}

async function refreshNotifications() {
  if (!api || typeof api.notificationsState !== 'function') return
  try {
    renderNotifications(await api.notificationsState())
    if (statusVisible && typeof api.notificationsSeen === 'function') await api.notificationsSeen()
  } catch {
    // the list keeps what it last showed
  }
}

notificationsClear.addEventListener('click', async () => {
  if (api && typeof api.notificationsClear === 'function') await api.notificationsClear()
  refreshNotifications()
})

/* --------------------------------------------------------------- shared */

const info = panelInfo[panel] || panelInfo.audio
statusTitle.textContent = info.title
statusIcon.textContent = info.icon
document.title = `NetShell ${info.title}`
document.body.dataset.panel = panel
audioPane.hidden = panel !== 'audio'
wifiPane.hidden = panel !== 'wifi'
bluetoothPane.hidden = panel !== 'bluetooth'
notificationsPane.hidden = panel !== 'notifications'
// The notifications list has no settings page of its own.
if (panel === 'notifications') openSettings.hidden = true

if (api && typeof api.prefs === 'function' && typeof window.applyNetShellTheme === 'function') {
  const applyPrefs = (next) => window.applyNetShellTheme(next || {})
  api.prefs().then(applyPrefs).catch(() => {})
  if (typeof api.onPrefs === 'function') api.onPrefs(applyPrefs)
}

statusClose.addEventListener('click', () => {
  if (api && typeof api.closeStatus === 'function') api.closeStatus()
})
openSettings.addEventListener('click', () => {
  if (api && typeof api.openSettings === 'function') api.openSettings(panel)
})

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return
  event.preventDefault()
  if (panel === 'wifi' && !wifiPassword.hidden) {
    closeWifiPassword()
    return
  }
  if (api && typeof api.closeStatus === 'function') api.closeStatus()
}, true)

// The controller navigates the same focusable controls a keyboard Tab reaches.
function focusable() {
  return [...document.querySelectorAll('button:not(:disabled), input:not(:disabled)')].filter(
    (element) => element.offsetParent !== null,
  )
}
let focusIndex = -1
function moveFocus(direction) {
  const active = document.activeElement
  if (active && active.matches('input[type="range"]') && (direction === 'left' || direction === 'right')) {
    const step = Number(active.step) || 1
    const next = Number(active.value) + (direction === 'right' ? step : -step)
    active.value = String(Math.max(Number(active.min) || 0, Math.min(Number(active.max) || 100, next)))
    active.dispatchEvent(new Event('input', { bubbles: true }))
    active.dispatchEvent(new Event('change', { bubbles: true }))
    return
  }
  const list = focusable()
  if (!list.length) return
  const current = list.indexOf(active)
  focusIndex = current >= 0 ? current : 0
  const step = direction === 'up' || direction === 'left' ? -1 : 1
  focusIndex = (focusIndex + step + list.length) % list.length
  list[focusIndex].focus()
}
function acceptFocus() {
  const element = document.activeElement
  if (!element) return
  if (element.matches('button')) element.click()
  else if (element.matches('input[type="checkbox"]')) element.click()
}
if (api && typeof api.onStatusNav === 'function') {
  api.onStatusNav((action) => {
    if (action === 'accept') acceptFocus()
    else if (action === 'up' || action === 'down' || action === 'left' || action === 'right') moveFocus(action)
  })
}

function refresh() {
  if (!statusVisible || document.hidden) return
  if (panel === 'audio') refreshAudio()
  else if (panel === 'wifi') refreshWifi()
  else if (panel === 'bluetooth') refreshBluetooth()
  else refreshNotifications()
}
if (api && typeof api.onStatusVisible === 'function') {
  api.onStatusVisible((visible) => {
    statusVisible = Boolean(visible)
    if (statusVisible) refresh()
  })
}

if (panel === 'audio') refreshAudio()
if (panel === 'wifi') refreshWifi(true)
if (panel === 'bluetooth') refreshBluetooth()
if (panel === 'notifications') refreshNotifications()
setInterval(refresh, panel === 'audio' ? 2000 : panel === 'notifications' ? 2500 : 5000)
setTimeout(() => {
  const controls = focusable()
  const first = controls.find((element) => element !== statusClose) || controls[0]
  if (first) first.focus()
}, 60)
