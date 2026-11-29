'use strict'

const koffi = require('koffi')
const { nativeImage } = require('electron')

// Cairo Desktop and ManagedShell keep a hidden Shell_TrayWnd of their own. Windows hands tray
// registrations to the first top-level window with that class, so hosting this window lets
// NetShell receive the same WM_COPYDATA tray messages Explorer does. The original message is
// forwarded to Explorer's real tray, so apps keep working in both places.
const WM_COPYDATA = 0x004a
const WM_WINDOWPOSCHANGED = 0x0047
const WM_NCCREATE = 0x0081
const WM_CREATE = 0x0001
const SW_HIDE = 0
const HWND_TOPMOST = 0xffffffffffffffffn
const HWND_BROADCAST = 0xffffn
const SWP_NOSIZE = 0x0001
const SWP_NOMOVE = 0x0002
const SWP_NOACTIVATE = 0x0010
const WS_POPUP = 0x80000000
const WS_CHILD = 0x40000000
const WS_CLIPCHILDREN = 0x02000000
const WS_CLIPSIBLINGS = 0x04000000
const WS_EX_TOPMOST = 0x00000008
const WS_EX_TOOLWINDOW = 0x00000080
const NIM_DELETE = 2
const NIM_SETVERSION = 4
const NIF_TIP = 0x00000004
const NIF_STATE = 0x00000008
const NIS_HIDDEN = 0x00000001
const NIN_SELECT = 0x0400
// Explorer's own speaker icon. NetShell draws its own volume control, so the system one is kept
// out of the notification area instead of appearing twice.
const WINDOWS_VOLUME_GUID = '7820ae73-23e3-4229-82c1-e41cb67d5b9c'
// The battery meter is part of the taskbar rather than a notification icon, and the taskbar goes
// with NetShell's own bar. What this catches is a battery icon Windows or a maker's battery tool
// registers in the notification area: NetShell draws the charge itself, so that one would be the
// second battery on the bar.
const WINDOWS_STATUS_TITLE = /^(speaker|speakers|volume|battery|battery meter|battery status|power|power meter)(?::\s*\d+%)?$/i
const WM_LBUTTONUP = 0x0202
const WM_RBUTTONUP = 0x0205
const WM_CONTEXTMENU = 0x007b

const WNDPROC = koffi.proto('int64 __stdcall NetShellTrayWndProc(uint64 hwnd, uint32 msg, uint64 wParam, uint64 lParam)')
const WNDCLASS = koffi.struct('NETSHELL_TRAY_WNDCLASS', {
  style: 'uint32',
  lpfnWndProc: koffi.pointer(WNDPROC),
  cbClsExtra: 'int32',
  cbWndExtra: 'int32',
  hInstance: 'uint64',
  hIcon: 'uint64',
  hCursor: 'uint64',
  hbrBackground: 'uint64',
  lpszMenuName: 'str16',
  lpszClassName: 'str16',
})
const COPYDATASTRUCT = koffi.struct('NETSHELL_TRAY_COPYDATA', {
  dwData: 'uint64',
  cbData: 'uint32',
  _pad: 'uint32',
  lpData: 'uint64',
})
// The shell sends the legacy 956-byte NOTIFYICONDATAW layout in SHELLTRAYDATA, even on x64:
// HWND and HICON are 32-bit fields there. ManagedShell's SafeNotifyIconData uses the same layout.
const NOTIFYICONDATA = koffi.struct('NETSHELL_TRAY_NOTIFYICONDATA', {
  cbSize: 'uint32',
  hWnd: 'uint32',
  uID: 'uint32',
  uFlags: 'uint32',
  uCallbackMessage: 'uint32',
  hIcon: 'uint32',
  szTip: koffi.array('uint16', 128),
  dwState: 'uint32',
  dwStateMask: 'uint32',
  szInfo: koffi.array('uint16', 256),
  uVersion: 'uint32',
  szInfoTitle: koffi.array('uint16', 64),
  dwInfoFlags: 'uint32',
  guidItem: koffi.struct('NETSHELL_TRAY_GUID', {
    Data1: 'uint32',
    Data2: 'uint16',
    Data3: 'uint16',
    Data4: koffi.array('uint8', 8),
  }),
  hBalloonIcon: 'uint32',
})
const SHELLTRAYDATA = koffi.struct('NETSHELL_TRAY_SHELLTRAYDATA', {
  dwUnknown: 'uint32',
  dwMessage: 'uint32',
  nid: NOTIFYICONDATA,
})
const WINDOWPOS = koffi.struct('NETSHELL_TRAY_WINDOWPOS', {
  hwnd: 'uint64',
  hwndInsertAfter: 'uint64',
  x: 'int32',
  y: 'int32',
  cx: 'int32',
  cy: 'int32',
  flags: 'uint32',
})
const ICONINFO = koffi.struct('NETSHELL_TRAY_ICONINFO', {
  fIcon: 'int32',
  xHotspot: 'uint32',
  yHotspot: 'uint32',
  _pad: 'uint32',
  hbmMask: 'uint64',
  hbmColor: 'uint64',
})
const BITMAP = koffi.struct('NETSHELL_TRAY_BITMAP', {
  bmType: 'int32',
  bmWidth: 'int32',
  bmHeight: 'int32',
  bmWidthBytes: 'int32',
  bmPlanes: 'uint16',
  bmBitsPixel: 'uint16',
  _pad: 'uint32',
  bmBits: 'uint64',
})
const BITMAPINFOHEADER = koffi.struct('NETSHELL_TRAY_BITMAPINFOHEADER', {
  biSize: 'uint32',
  biWidth: 'int32',
  biHeight: 'int32',
  biPlanes: 'uint16',
  biBitCount: 'uint16',
  biCompression: 'uint32',
  biSizeImage: 'uint32',
  biXPelsPerMeter: 'int32',
  biYPelsPerMeter: 'int32',
  biClrUsed: 'uint32',
  biClrImportant: 'uint32',
})
const BITMAPINFO = koffi.struct('NETSHELL_TRAY_BITMAPINFO', {
  bmiHeader: BITMAPINFOHEADER,
  bmiColors: koffi.array('uint32', 1),
})

let api = null
let callback = null
let trayHwnd = 0n
let notifyHwnd = 0n
let started = false
let onChange = null
const icons = new Map()
let lastIconHandle = new Map()
let pending = null

function wide(value) {
  const parts = Array.from(value || [])
  const end = parts.findIndex((char) => char === 0)
  return parts
    .slice(0, end < 0 ? parts.length : end)
    .map((char) => String.fromCharCode(Number(char)))
    .join('')
}

function guidText(guid) {
  if (!guid || (!guid.Data1 && !guid.Data2 && !guid.Data3 && !guid.Data4.some(Boolean))) return ''
  const bytes = Array.from(guid.Data4 || [])
    .map((byte) => Number(byte).toString(16).padStart(2, '0'))
    .join('')
  return `${Number(guid.Data1).toString(16).padStart(8, '0')}-${Number(guid.Data2).toString(16).padStart(4, '0')}-${Number(guid.Data3).toString(16).padStart(4, '0')}-${bytes.slice(0, 4)}-${bytes.slice(4)}`
}

function load() {
  if (api) return api
  const user32 = koffi.load('user32.dll')
  const gdi32 = koffi.load('gdi32.dll')
  const kernel32 = koffi.load('kernel32.dll')
  api = {
    RegisterClassW: user32.func('uint16 RegisterClassW(NETSHELL_TRAY_WNDCLASS *wndClass)'),
    UnregisterClassW: user32.func('int32 UnregisterClassW(str16 className, uint64 instance)'),
    CreateWindowExW: user32.func(
      'uint64 CreateWindowExW(uint32 exStyle, str16 className, str16 windowName, uint32 style, int32 x, int32 y, int32 width, int32 height, uint64 parent, uint64 menu, uint64 instance, void *param)',
    ),
    // The class atom, unlike its name, is private to this process even when Explorer owns a class
    // with the same name. CreateWindowEx is called through this atom form for Shell_TrayWnd.
    CreateWindowAtomW: user32.func('CreateWindowExW', 'uint64', [
      'uint32',
      'uint64',
      'str16',
      'uint32',
      'int32',
      'int32',
      'int32',
      'int32',
      'uint64',
      'uint64',
      'uint64',
      'void *',
    ]),
    DestroyWindow: user32.func('int32 DestroyWindow(uint64 hwnd)'),
    DefWindowProcW: user32.func('int64 DefWindowProcW(uint64 hwnd, uint32 msg, uint64 wParam, uint64 lParam)'),
    ShowWindow: user32.func('int32 ShowWindow(uint64 hwnd, int32 command)'),
    SetWindowPos: user32.func('int32 SetWindowPos(uint64 hwnd, uint64 after, int32 x, int32 y, int32 cx, int32 cy, uint32 flags)'),
    FindWindowExW: user32.func('uint64 FindWindowExW(uint64 parent, uint64 after, str16 className, str16 windowName)'),
    SendMessageW: user32.func('int64 SendMessageW(uint64 hwnd, uint32 msg, uint64 wParam, uint64 lParam)'),
    SendNotifyMessageW: user32.func('int32 SendNotifyMessageW(uint64 hwnd, uint32 msg, uint64 wParam, uint64 lParam)'),
    RegisterWindowMessageW: user32.func('uint32 RegisterWindowMessageW(str16 name)'),
    GetIconInfo: user32.func('int32 GetIconInfo(uint64 icon, _Out_ NETSHELL_TRAY_ICONINFO *info)'),
    GetDC: user32.func('uint64 GetDC(uint64 hwnd)'),
    ReleaseDC: user32.func('int32 ReleaseDC(uint64 hwnd, uint64 dc)'),
    GetObjectW: gdi32.func('int32 GetObjectW(uint64 object, int32 size, _Out_ NETSHELL_TRAY_BITMAP *bitmap)'),
    GetDIBits: gdi32.func(
      'int32 GetDIBits(uint64 dc, uint64 bitmap, uint32 start, uint32 lines, void *bits, NETSHELL_TRAY_BITMAPINFO *info, uint32 usage)',
    ),
    DeleteObject: gdi32.func('int32 DeleteObject(uint64 object)'),
    GetModuleHandleW: kernel32.func('uint64 GetModuleHandleW(str16 name)'),
  }
  return api
}

function notifyChanged() {
  if (!onChange) return
  // Coalesce a burst of registrations into one bar update instead of one per icon.
  if (pending) return
  pending = setImmediate(() => {
    pending = null
    try {
      onChange(list())
    } catch {
      // a closed bar must not take the tray host down with it
    }
  })
}

function isWindowsStatusIcon(icon) {
  if (String(icon.guid || '').toLowerCase() === WINDOWS_VOLUME_GUID) return true
  return WINDOWS_STATUS_TITLE.test(String(icon.title || '').trim())
}

function list() {
  return [...icons.values()]
    .filter((icon) => !icon.hidden && !isWindowsStatusIcon(icon))
    .map((icon) => ({
      id: icon.id,
      title: icon.title,
      icon: icon.icon,
    }))
}

function iconFromHandle(handle) {
  if (!handle) return ''
  try {
    const n = load()
    const info = koffi.alloc(ICONINFO, 1)
    if (!n.GetIconInfo(handle, info)) return ''
    const bitmap = koffi.alloc(BITMAP, 1)
    const color = koffi.decode(info, ICONINFO).hbmColor
    if (!color || !n.GetObjectW(color, koffi.sizeof(BITMAP), bitmap)) {
      if (color) n.DeleteObject(color)
      const mask = koffi.decode(info, ICONINFO).hbmMask
      if (mask) n.DeleteObject(mask)
      return ''
    }
    const size = koffi.decode(bitmap, BITMAP)
    const width = Number(size.bmWidth)
    const height = Number(size.bmHeight)
    if (!width || !height) {
      n.DeleteObject(color)
      const mask = koffi.decode(info, ICONINFO).hbmMask
      if (mask) n.DeleteObject(mask)
      return ''
    }
    const pixels = koffi.alloc('uint8', width * height * 4)
    const header = koffi.alloc(BITMAPINFO, 1)
    koffi.encode(header, BITMAPINFO, {
      bmiHeader: {
        biSize: koffi.sizeof(BITMAPINFOHEADER),
        biWidth: width,
        biHeight: -height,
        biPlanes: 1,
        biBitCount: 32,
        biCompression: 0,
        biSizeImage: width * height * 4,
      },
      bmiColors: [0],
    })
    const dc = n.GetDC(0n)
    let drawn = 0
    try {
      drawn = n.GetDIBits(dc, color, 0, height, pixels, header, 0)
    } finally {
      n.ReleaseDC(0n, dc)
    }
    n.DeleteObject(color)
    const mask = koffi.decode(info, ICONINFO).hbmMask
    if (mask) n.DeleteObject(mask)
    if (!drawn) return ''
    const bytes = Buffer.from(koffi.decode(pixels, 'uint8', width * height * 4))
    let hasAlpha = false
    for (let index = 3; index < bytes.length; index += 4) {
      if (bytes[index]) {
        hasAlpha = true
        break
      }
    }
    if (!hasAlpha) {
      for (let index = 3; index < bytes.length; index += 4) bytes[index] = 255
    }
    const image = nativeImage.createFromBitmap(bytes, { width, height })
    return image && !image.isEmpty() ? image.toDataURL() : ''
  } catch {
    return ''
  }
}

function applyNotification(message, raw) {
  const nid = raw && raw.nid
  if (!nid) return
  const hwnd = nid.hWnd ? String(nid.hWnd) : ''
  const guid = guidText(nid.guidItem)
  const id = guid || `${hwnd}:${Number(nid.uID) || 0}`
  if (message === NIM_DELETE) {
    icons.delete(id)
    lastIconHandle.delete(id)
    notifyChanged()
    return
  }
  const existing = icons.get(id)
  if (message === NIM_SETVERSION) {
    // Apps can register an icon first and choose NOTIFYICON_VERSION_4 later.
    if (existing) existing.version = Number(nid.uVersion) || 0
    return
  }
  const handle = nid.hIcon ? String(nid.hIcon) : ''
  let icon = existing ? existing.icon : ''
  if (handle && lastIconHandle.get(id) !== handle) {
    const next = iconFromHandle(nid.hIcon)
    if (next) icon = next
    lastIconHandle.set(id, handle)
  }
  const tip = nid.uFlags & NIF_TIP ? wide(nid.szTip) : ''
  const title = tip || (existing && existing.title) || 'Tray icon'
  // Keep the owner details for clicks, but do not show an icon the app has asked to hide. A tip or
  // icon update does not repeat the state flags, so it must not clear an existing hidden state.
  const hidden =
    nid.uFlags & NIF_STATE ? Boolean(nid.dwState & NIS_HIDDEN) : Boolean(existing && existing.hidden)
  if (hidden && !existing) return
  icons.set(id, {
    id,
    hwnd: nid.hWnd,
    uID: Number(nid.uID) || 0,
    callbackMessage: Number(nid.uCallbackMessage) || 0,
    version: Number(nid.uVersion) || 0,
    guid,
    title,
    icon: icon || '',
    hidden,
  })
  notifyChanged()
}

function forwardCopyData(lParam) {
  if (!lParam) return
  try {
    const n = load()
    let hwnd = 0n
    // Skip this spy; the next Shell_TrayWnd belongs to Explorer.
    for (;;) {
      hwnd = n.FindWindowExW(0n, hwnd, 'Shell_TrayWnd', null)
      if (!hwnd || hwnd !== trayHwnd) break
    }
    if (hwnd) n.SendMessageW(hwnd, WM_COPYDATA, 0n, lParam)
  } catch {
    // Explorer is not running, or its tray has gone; NetShell still owns the icons it received.
  }
}

function onCopyData(lParam) {
  try {
    const n = load()
    const data = koffi.decode(lParam, COPYDATASTRUCT)
    if (Number(data.dwData) !== 1 || !data.lpData) {
      forwardCopyData(lParam)
      return 0n
    }
    const message = koffi.decode(data.lpData, SHELLTRAYDATA)
    applyNotification(Number(message.dwMessage), message)
    // Explorer keeps its own (hidden) tray in sync, so restore/reparenting it later still works.
    forwardCopyData(lParam)
    return 1n
  } catch {
    return 0n
  }
}

function wndProc(hwnd, msg, wParam, lParam) {
  try {
    const n = load()
    if (msg === WM_COPYDATA) return onCopyData(lParam)
    if (msg === WM_WINDOWPOSCHANGED) {
      const pos = koffi.decode(lParam, WINDOWPOS)
      // The shell may try to show a tray host; it stays invisible in NetShell.
      if (Number(pos.flags) & 0x0040) n.ShowWindow(hwnd, SW_HIDE)
      return 0n
    }
    if (msg === WM_NCCREATE || msg === WM_CREATE) return 1n
    return n.DefWindowProcW(hwnd, msg, wParam, lParam)
  } catch {
    return 0n
  }
}

function createClass(name, instance) {
  const n = load()
  const wc = koffi.alloc(WNDCLASS, 1)
  koffi.encode(wc, WNDCLASS, {
    style: 0x8, // CS_DBLCLKS, as the shell's own tray class uses
    lpfnWndProc: callback,
    hInstance: instance,
    lpszClassName: name,
  })
  return n.RegisterClassW(wc)
}

function start(handler) {
  if (started) return { ok: true }
  onChange = typeof handler === 'function' ? handler : null
  icons.clear()
  lastIconHandle.clear()
  try {
    const n = load()
    callback = koffi.register(wndProc, koffi.pointer(WNDPROC))
    const instance = n.GetModuleHandleW(null)
    const trayAtom = createClass('Shell_TrayWnd', instance)
    if (!trayAtom) throw new Error('Windows would not register the tray window class.')
    trayHwnd = n.CreateWindowAtomW(
      WS_EX_TOPMOST | WS_EX_TOOLWINDOW,
      trayAtom,
      '',
      WS_POPUP | WS_CLIPCHILDREN | WS_CLIPSIBLINGS,
      0,
      0,
      0,
      0,
      0n,
      0n,
      instance,
      null,
    )
    if (!trayHwnd) throw new Error('Windows would not create the tray window.')
    // Being topmost makes Shell_NotifyIcon find this host before Explorer's taskbar.
    n.SetWindowPos(trayHwnd, HWND_TOPMOST, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE)

    const notifyAtom = createClass('TrayNotifyWnd', instance)
    if (notifyAtom) {
      notifyHwnd = n.CreateWindowAtomW(
        0,
        notifyAtom,
        '',
        WS_CHILD | WS_CLIPCHILDREN | WS_CLIPSIBLINGS,
        0,
        0,
        0,
        0,
        trayHwnd,
        0n,
        instance,
        null,
      )
    }
    started = true
    // Cairo sends TaskbarCreated after taking the tray so existing apps register their icons again.
    const taskbarCreated = n.RegisterWindowMessageW('TaskbarCreated')
    if (taskbarCreated) n.SendNotifyMessageW(HWND_BROADCAST, taskbarCreated, 0n, 0n)
    notifyChanged()
    return { ok: true }
  } catch (error) {
    stop()
    return { ok: false, error: String((error && error.message) || error) }
  }
}

function stop() {
  const n = api
  if (n) {
    try {
      if (notifyHwnd) n.DestroyWindow(notifyHwnd)
      if (trayHwnd) n.DestroyWindow(trayHwnd)
      const instance = n.GetModuleHandleW(null)
      n.UnregisterClassW('TrayNotifyWnd', instance)
      n.UnregisterClassW('Shell_TrayWnd', instance)
    } catch {
      // The windows are going away with the process anyway.
    }
  }
  notifyHwnd = 0n
  trayHwnd = 0n
  started = false
  if (callback) {
    try {
      koffi.unregister(callback)
    } catch {
      // already unregistered
    }
    callback = null
  }
  if (pending) {
    clearImmediate(pending)
    pending = null
  }
  icons.clear()
  lastIconHandle.clear()
}

function click(id, button) {
  const icon = icons.get(String(id || ''))
  if (!icon || !icon.hwnd || !icon.callbackMessage) return { ok: false }
  const n = load()
  const mouse = button === 'right' ? WM_RBUTTONUP : WM_LBUTTONUP
  // Version 4 puts the mouse message in wParam and the icon id in the high word of lParam; older
  // icons use the id as wParam. Explorer sends NIN_SELECT / WM_CONTEXTMENU after the button too.
  const send = (message) => {
    const wp = icon.version > 3 ? message : icon.uID
    const lp = message | ((icon.version > 3 ? icon.uID : 0) << 16)
    n.SendNotifyMessageW(icon.hwnd, icon.callbackMessage, BigInt(wp), BigInt(lp))
  }
  send(mouse)
  if (button === 'right') {
    if (icon.version >= 3) send(WM_CONTEXTMENU)
  } else if (icon.version >= 3) {
    send(NIN_SELECT)
  }
  return { ok: true }
}

function ownHandle() {
  return trayHwnd
}

function explorerTray() {
  try {
    const n = load()
    let hwnd = 0n
    for (;;) {
      hwnd = n.FindWindowExW(0n, hwnd, 'Shell_TrayWnd', null)
      if (!hwnd) return 0n
      if (hwnd !== trayHwnd) return hwnd
    }
  } catch {
    return 0n
  }
}

module.exports = { start, stop, icons: list, click, ownHandle, explorerTray }
