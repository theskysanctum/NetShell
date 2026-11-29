'use strict'

// The foreground window's executable, read straight from Windows. Two things ask: brave.js, for the
// back/forward mapping that belongs to one app, and the controller bridge, which steps out of the
// way when an emulator has the screen. Windows' own process API is used instead of a PowerShell
// round trip because the bridge asks on a short poll.

const koffi = require('koffi')

const PROCESS_QUERY_LIMITED_INFORMATION = 0x1000
const IMAGE_NAME_LIMIT = 32768

let api = null

function load() {
  if (api) return api
  const user32 = koffi.load('user32.dll')
  const kernel32 = koffi.load('kernel32.dll')
  api = {
    foreground: user32.func('uint64 GetForegroundWindow()'),
    threadPid: user32.func('uint32 GetWindowThreadProcessId(uint64 hWnd, _Out_ uint32 *pid)'),
    openProcess: kernel32.func('uint64 OpenProcess(uint32 access, int inherit, uint32 pid)'),
    imageName: kernel32.func(
      'int QueryFullProcessImageNameW(uint64 process, uint32 flags, _Out_ uint16 *name, _Inout_ uint32 *size)',
    ),
    closeHandle: kernel32.func('int CloseHandle(uint64 handle)'),
  }
  return api
}

/** The full path of the executable whose window is in front, or '' when there is none. */
function image() {
  try {
    const windows = load()
    const hwnd = windows.foreground()
    if (!hwnd) return ''
    const pid = new Uint32Array(1)
    if (!windows.threadPid(hwnd, pid) || !pid[0]) return ''
    const process = windows.openProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid[0])
    if (!process) return ''
    try {
      const name = new Uint16Array(IMAGE_NAME_LIMIT)
      const size = new Uint32Array([IMAGE_NAME_LIMIT])
      if (!windows.imageName(process, 0, name, size)) return ''
      const used = Math.min(Number(size[0]) || 0, name.length)
      let found = ''
      for (let index = 0; index < used; index += 1) {
        if (!name[index]) break
        found += String.fromCharCode(name[index])
      }
      return found
    } finally {
      windows.closeHandle(process)
    }
  } catch {
    return ''
  }
}

module.exports = { image }
