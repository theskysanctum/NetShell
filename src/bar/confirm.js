'use strict'

const api = window.netshellConfirm

if (api && api.prefs) {
  api.prefs()
    .then((prefs) => window.applyNetShellTheme(prefs || {}))
    .catch(() => {})
}

// The window's own title is handed over in the query string by electron/confirm.js.
const title = new URLSearchParams(window.location.search).get('title') || 'this window'
document.getElementById('name').textContent = title
document.title = `NetShell close: ${title}`

const answer = (close) => {
  if (api) api.answer(close)
}

document.getElementById('accept').addEventListener('click', () => answer(true))
document.getElementById('cancel').addEventListener('click', () => answer(false))
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') answer(false)
})
document.getElementById('cancel').focus()
