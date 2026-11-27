'use strict'

// The foreground window's executable, for the one mapping that belongs to a single app: L1/R1
// navigate pages with Alt+Left/Alt+Right only while Brave is in front. Windows' own process API
// is used instead of a PowerShell round trip because this is checked on a button edge.

const path = require('node:path')
const koffi = require('koffi')

const PROCESS_QUERY_LIMITED_INFORMATION = 0x1000
const IMAGE_NAME_LIMIT = 32768
const BRAVE_IMAGE = /^brave(?:[-_ ]?(?:beta|dev|nightly))?\.exe$/i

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

function isBraveImage(image) {
  return BRAVE_IMAGE.test(path.win32.basename(String(image || '')))
}

function isForeground() {
  try {
    const windows = load()
    const hwnd = windows.foreground()
    if (!hwnd) return false
    const pid = new Uint32Array(1)
    if (!windows.threadPid(hwnd, pid) || !pid[0]) return false
    const process = windows.openProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid[0])
    if (!process) return false
    try {
      const name = new Uint16Array(IMAGE_NAME_LIMIT)
      const size = new Uint32Array([IMAGE_NAME_LIMIT])
      if (!windows.imageName(process, 0, name, size)) return false
      const used = Math.min(Number(size[0]) || 0, name.length)
      let image = ''
      for (let index = 0; index < used; index += 1) {
        if (!name[index]) break
        image += String.fromCharCode(name[index])
      }
      return isBraveImage(image)
    } finally {
      windows.closeHandle(process)
    }
  } catch {
    return false
  }
}

module.exports = { isForeground, isBraveImage }
