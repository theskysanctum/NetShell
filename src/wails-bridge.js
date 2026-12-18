'use strict'

// Wails bridge for the existing launcher page.
//
// Under Electron the preload script has already set window.netstar, so this
// file does nothing. Under the Wails shell (cmd/netstar-launcher) it gives the
// page the same window.netstar shape. Real shell calls go through Wails
// bindings to the Go Shell service; calls the Wails shell does not implement
// yet return empty results so the page still loads with its defaults.
;(() => {
  if (window.netstar) return

  const SERVICE = 'github.com/theskysanctum/netstar-launcher/internal/core/shell.Shell.'
  let runtimePromise = null
  let warned = false

  function loadRuntime() {
    if (!runtimePromise) runtimePromise = import('/wails/runtime.js')
    return runtimePromise
  }

  async function call(method, ...args) {
    try {
      const runtime = await loadRuntime()
      return await runtime.Call.ByName(SERVICE + method, ...args)
    } catch (error) {
      if (!warned) {
        warned = true
        console.warn('NetStar Wails bridge: a backend call failed.', method, error)
        if (method !== 'Log') {
          call('Log', `bridge call failed: ${method}: ${(error && error.message) || error}`).catch(() => {})
        }
      }
      throw error
    }
  }

  // Listen for a Wails event and hand its data to the page callback.
  function on(eventName, callback) {
    let active = true
    let off = null
    loadRuntime()
      .then((runtime) => {
        if (!active) return
        off = runtime.Events.On(eventName, (event) => {
          callback(event ? event.data : undefined)
        })
      })
      .catch(() => {})
    return () => {
      active = false
      if (off) off()
    }
  }

  const platform =
    navigator.platform && navigator.platform.startsWith('Win')
      ? 'win32'
      : navigator.platform && navigator.platform.startsWith('Mac')
        ? 'darwin'
        : 'linux'

  // A page error goes to the launcher log so a blank shelf can be explained.
  const report = (text) => {
    call('Log', String(text)).catch(() => {})
  }
  window.addEventListener('error', (event) => {
    report(`error: ${event.message} (${event.filename}:${event.lineno})`)
  })
  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason
    report(`rejection: ${(reason && (reason.stack || reason.message)) || reason}`)
  })

  const target = {
    user: '',
    platform,

    // Shell calls implemented by internal/core/shell.
    prefs: () => call('Prefs').then((saved) => saved || {}),
    setPrefs: (input) => call('SetPrefs', input || {}),
    apiKeys: () => call('ApiKeys').then((keys) => keys || {}),
    setApiKeys: (input) => call('SetApiKeys', input || {}),
    launcherPlace: () => call('LauncherPlace'),
    setLauncherPlace: (input) => call('SetLauncherPlace', input || {}),
    recents: () => call('Recents').then((items) => items || []),
    addRecent: (entry) => call('AddRecent', entry || {}).then((items) => items || []),
    clearRecents: () => call('ClearRecents').then((items) => items || []),
    parental: () => call('Parental'),
    setParental: (input) => call('SetParental', input || {}),
    unlockParental: (pin) => call('UnlockParental', String(pin || '')),
    checkParental: (pin) => call('CheckParental', String(pin || '')),
    lockParental: () => call('LockParental'),
    gamingPaths: () => call('GamingPaths'),
    chooseGamingPath: (kind) => call('ChooseGamingPath', String(kind || '')),
    removeGamingPool: (folder) => call('RemoveGamingPool', String(folder || '')),
    info: () => call('Info'),
    capabilities: () => call('Capabilities'),
    hide: () => call('Hide'),
    quit: () => call('Quit'),
    action: (id) => {
      if (id === 'quit') return call('Quit')
      if (id === 'hide') return call('Hide')
      return Promise.resolve(undefined)
    },

    // Events the Go shell emits. The window is already visible when the page
    // loads, and the native show event can fire before this listener exists,
    // so play the opening once on load as well. The page removes its booting
    // state in this callback; without it the whole page stays off screen.
    onShown: (callback) => {
      const off = on('shell:shown', () => callback())
      requestAnimationFrame(() => callback())
      return off
    },
    onClosing: (callback) => on('shell:closing', () => callback()),
    onPrefs: (callback) => on('shell:prefs-changed', (saved) => callback(saved)),
    onParental: (callback) => on('shell:parental', () => callback()),
    onOpenSettings: (callback) => on('shell:open-settings', (section) => callback(section)),

    // Stores that the portable services do not serve yet.
    sites: () => Promise.resolve({ sites: [], defaults: [], added: [], webApps: [], sorts: {} }),
    programs: () => Promise.resolve({ programs: [] }),
    extensions: () => Promise.resolve([]),
    gaming: () => Promise.resolve({ games: [], webGames: [] }),
    myGames: () => Promise.resolve([]),
    gamePlatforms: () => Promise.resolve([]),
    leds: () => Promise.resolve(null),
    triggers: () => Promise.resolve(null),
    pointer: () => Promise.resolve(null),
    controller: () => Promise.resolve({ controller: null }),
    displays: () => Promise.resolve([]),
    launchProgram: () =>
      Promise.resolve({ ok: false, error: 'Starting programs is not available in the Wails shell yet.' }),
    launchGame: () =>
      Promise.resolve({ ok: false, error: 'Starting games is not available in the Wails shell yet.' }),
    launchEmulation: () =>
      Promise.resolve({ ok: false, error: 'Starting games is not available in the Wails shell yet.' }),
    launchMyGame: () =>
      Promise.resolve({ ok: false, error: 'Starting games is not available in the Wails shell yet.' }),
    launch: () =>
      Promise.resolve({ ok: false, error: 'Starting programs is not available in the Wails shell yet.' }),
  }

  // Any call the Wails shell does not implement yet resolves to undefined.
  // The page checks every result and keeps its defaults on an empty answer.
  window.netstar = new Proxy(target, {
    get(object, property) {
      if (property in object || typeof property !== 'string') return object[property]
      return () => Promise.resolve(undefined)
    },
  })
})()
