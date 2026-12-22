const { desktopCapturer, screen } = require('electron')
const { spawn } = require('child_process')

let inputHelperProc = null
let helperPlatform = ''
let controlAuthorized = false

const WIN_HELPER_PS = `
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public class NvvInput {
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int X, int Y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint dwFlags, int dx, int dy, int dwData, UIntPtr dwExtraInfo);
  [DllImport("user32.dll")] public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);
  [DllImport("user32.dll")] public static extern int GetSystemMetrics(int nIndex);
}
"@
[Console]::InputEncoding = [System.Text.Encoding]::UTF8
while ($true) {
  $line = [Console]::In.ReadLine()
  if ($null -eq $line) { break }
  if ([string]::IsNullOrWhiteSpace($line)) { continue }
  try {
    $cmd = $line | ConvertFrom-Json
    $t = [string]$cmd.t
    if ($t -eq "move") {
      $w = [NvvInput]::GetSystemMetrics(0)
      $h = [NvvInput]::GetSystemMetrics(1)
      $x = [int][Math]::Round([double]$cmd.x * [Math]::Max(1, $w - 1))
      $y = [int][Math]::Round([double]$cmd.y * [Math]::Max(1, $h - 1))
      [NvvInput]::SetCursorPos($x, $y) | Out-Null
    } elseif ($t -eq "down" -or $t -eq "up") {
      $w = [NvvInput]::GetSystemMetrics(0)
      $h = [NvvInput]::GetSystemMetrics(1)
      $x = [int][Math]::Round([double]$cmd.x * [Math]::Max(1, $w - 1))
      $y = [int][Math]::Round([double]$cmd.y * [Math]::Max(1, $h - 1))
      [NvvInput]::SetCursorPos($x, $y) | Out-Null
      $b = [int]$cmd.b
      $flag = 0
      if ($t -eq "down") {
        if ($b -eq 0) { $flag = 0x0002 } elseif ($b -eq 2) { $flag = 0x0008 } elseif ($b -eq 1) { $flag = 0x0020 }
      } else {
        if ($b -eq 0) { $flag = 0x0004 } elseif ($b -eq 2) { $flag = 0x0010 } elseif ($b -eq 1) { $flag = 0x0040 }
      }
      if ($flag -ne 0) { [NvvInput]::mouse_event([uint32]$flag, 0, 0, 0, [UIntPtr]::Zero) }
    } elseif ($t -eq "wheel") {
      $dy = [int]$cmd.dy
      [NvvInput]::mouse_event(0x0800, 0, 0, $dy, [UIntPtr]::Zero)
    } elseif ($t -eq "key") {
      $vk = [byte]([int]$cmd.vk)
      if ($vk -gt 0) {
        $flags = if ($cmd.down) { 0 } else { 0x0002 }
        [NvvInput]::keybd_event($vk, 0, [uint32]$flags, [UIntPtr]::Zero)
      }
    }
  } catch {}
}
`

const LINUX_HELPER_PY = `
import sys, json, ctypes
x11 = ctypes.cdll.LoadLibrary("libX11.so.6")
xtst = ctypes.cdll.LoadLibrary("libXtst.so.6")
x11.XOpenDisplay.restype = ctypes.c_void_p
x11.XStringToKeysym.argtypes = [ctypes.c_char_p]
x11.XStringToKeysym.restype = ctypes.c_ulong
x11.XKeysymToKeycode.argtypes = [ctypes.c_void_p, ctypes.c_ulong]
x11.XKeysymToKeycode.restype = ctypes.c_uint
dpy = x11.XOpenDisplay(None)
if not dpy:
  sys.exit(1)
scr = x11.XDefaultScreen(dpy)
w = x11.XDisplayWidth(dpy, scr)
h = x11.XDisplayHeight(dpy, scr)
for raw in sys.stdin:
  raw = raw.strip()
  if not raw:
    continue
  try:
    cmd = json.loads(raw)
    t = cmd.get("t")
    if t == "move":
      x = int(round(float(cmd.get("x", 0)) * max(1, w - 1)))
      y = int(round(float(cmd.get("y", 0)) * max(1, h - 1)))
      xtst.XTestFakeMotionEvent(dpy, -1, x, y, 0)
      x11.XFlush(dpy)
    elif t in ("down", "up"):
      x = int(round(float(cmd.get("x", 0)) * max(1, w - 1)))
      y = int(round(float(cmd.get("y", 0)) * max(1, h - 1)))
      xtst.XTestFakeMotionEvent(dpy, -1, x, y, 0)
      b = int(cmd.get("b", 0))
      btn = 1 if b == 0 else (3 if b == 2 else 2)
      xtst.XTestFakeButtonEvent(dpy, btn, 1 if t == "down" else 0, 0)
      x11.XFlush(dpy)
    elif t == "wheel":
      dy = int(cmd.get("dy", 0))
      btn = 4 if dy > 0 else 5
      xtst.XTestFakeButtonEvent(dpy, btn, 1, 0)
      xtst.XTestFakeButtonEvent(dpy, btn, 0, 0)
      x11.XFlush(dpy)
    elif t == "key":
      ks_name = str(cmd.get("ks") or "")
      if ks_name:
        ks = x11.XStringToKeysym(ks_name.encode("utf-8"))
        if ks:
          kc = x11.XKeysymToKeycode(dpy, ks)
          if kc:
            xtst.XTestFakeKeyEvent(dpy, kc, 1 if cmd.get("down") else 0, 0)
            x11.XFlush(dpy)
  except Exception:
    pass
`

const VK_MAP = {
  Backspace: 0x08,
  Tab: 0x09,
  Enter: 0x0d,
  NumpadEnter: 0x0d,
  ShiftLeft: 0x10,
  ShiftRight: 0x10,
  ControlLeft: 0x11,
  ControlRight: 0x11,
  AltLeft: 0x12,
  AltRight: 0x12,
  Escape: 0x1b,
  Space: 0x20,
  PageUp: 0x21,
  PageDown: 0x22,
  End: 0x23,
  Home: 0x24,
  ArrowLeft: 0x25,
  ArrowUp: 0x26,
  ArrowRight: 0x27,
  ArrowDown: 0x28,
  Delete: 0x2e,
  MetaLeft: 0x5b,
  Minus: 0xbd,
  Equal: 0xbb,
  BracketLeft: 0xdb,
  BracketRight: 0xdd,
  Backslash: 0xdc,
  Semicolon: 0xba,
  Quote: 0xde,
  Comma: 0xbc,
  Period: 0xbe,
  Slash: 0xbf,
  Backquote: 0xc0
}

const X11_KEYSYM_MAP = {
  Backspace: 'BackSpace',
  Tab: 'Tab',
  Enter: 'Return',
  NumpadEnter: 'Return',
  ShiftLeft: 'Shift_L',
  ShiftRight: 'Shift_R',
  ControlLeft: 'Control_L',
  ControlRight: 'Control_R',
  AltLeft: 'Alt_L',
  AltRight: 'Alt_R',
  Escape: 'Escape',
  Space: 'space',
  PageUp: 'Prior',
  PageDown: 'Next',
  End: 'End',
  Home: 'Home',
  ArrowLeft: 'Left',
  ArrowUp: 'Up',
  ArrowRight: 'Right',
  ArrowDown: 'Down',
  Delete: 'Delete',
  MetaLeft: 'Super_L',
  Minus: 'minus',
  Equal: 'equal',
  BracketLeft: 'bracketleft',
  BracketRight: 'bracketright',
  Backslash: 'backslash',
  Semicolon: 'semicolon',
  Quote: 'apostrophe',
  Comma: 'comma',
  Period: 'period',
  Slash: 'slash',
  Backquote: 'grave'
}

function resolveWinVk(code) {
  if (!code) return 0
  if (VK_MAP[code]) return VK_MAP[code]
  if (/^Key([A-Z])$/.test(code)) return code.charCodeAt(3)
  if (/^Digit([0-9])$/.test(code)) return code.charCodeAt(5)
  if (/^F([1-9]|1[0-2])$/.test(code)) return 0x6f + Number(code.slice(1))
  return 0
}

function resolveX11Keysym(code) {
  if (!code) return ''
  if (X11_KEYSYM_MAP[code]) return X11_KEYSYM_MAP[code]
  if (/^Key([A-Z])$/.test(code)) return code[3].toLowerCase()
  if (/^Digit([0-9])$/.test(code)) return code[5]
  if (/^F([1-9]|1[0-2])$/.test(code)) return code
  return ''
}

async function getDesktopScreenSources() {
  const sources = await desktopCapturer.getSources({
    types: ['screen'],
    thumbnailSize: { width: 160, height: 90 }
  })
  const primary = screen.getPrimaryDisplay()
  return sources.map((s, idx) => ({
    id: s.id,
    name: s.name || `屏幕 ${idx + 1}`,
    width: primary.size?.width || 1920,
    height: primary.size?.height || 1080,
    scaleFactor: primary.scaleFactor || 1
  }))
}

function startInputHelper() {
  controlAuthorized = true
  if (inputHelperProc && !inputHelperProc.killed) return { ok: true }
  try {
    if (process.platform === 'win32') {
      helperPlatform = 'win32'
      inputHelperProc = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', WIN_HELPER_PS], {
        stdio: ['pipe', 'ignore', 'ignore'],
        windowsHide: true
      })
    } else if (process.platform === 'linux') {
      helperPlatform = 'linux'
      inputHelperProc = spawn('python3', ['-u', '-c', LINUX_HELPER_PY], {
        stdio: ['pipe', 'ignore', 'ignore'],
        env: { ...process.env }
      })
    } else {
      return { ok: false, error: '当前系统暂不支持远程键鼠注入' }
    }
    inputHelperProc.on('exit', () => {
      inputHelperProc = null
    })
    inputHelperProc.on('error', () => {
      inputHelperProc = null
    })
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err.message }
  }
}

function stopInputHelper() {
  controlAuthorized = false
  if (inputHelperProc && !inputHelperProc.killed) {
    try {
      inputHelperProc.stdin?.end()
      inputHelperProc.kill()
    } catch {
      // ignore
    }
  }
  inputHelperProc = null
  return { ok: true }
}

function injectRemoteInput(evt = {}) {
  if (!controlAuthorized) return { ok: false, error: '未授权远程控制' }
  if (!inputHelperProc || inputHelperProc.killed || !inputHelperProc.stdin) {
    startInputHelper()
  }
  if (!inputHelperProc || !inputHelperProc.stdin) return { ok: false }

  const payload = { t: evt.t }
  if (evt.t === 'move' || evt.t === 'down' || evt.t === 'up') {
    payload.x = Math.max(0, Math.min(1, Number(evt.x) || 0))
    payload.y = Math.max(0, Math.min(1, Number(evt.y) || 0))
    if (evt.t !== 'move') payload.b = Number(evt.b) || 0
  } else if (evt.t === 'wheel') {
    payload.dy = Math.max(-600, Math.min(600, Number(evt.dy) || 0))
  } else if (evt.t === 'key') {
    payload.down = Boolean(evt.down)
    if (helperPlatform === 'win32') {
      payload.vk = resolveWinVk(String(evt.code || ''))
      if (!payload.vk) return { ok: false }
    } else {
      payload.ks = resolveX11Keysym(String(evt.code || ''))
      if (!payload.ks) return { ok: false }
    }
  } else {
    return { ok: false }
  }

  try {
    inputHelperProc.stdin.write(`${JSON.stringify(payload)}\n`)
    return { ok: true }
  } catch {
    return { ok: false }
  }
}

module.exports = {
  getDesktopScreenSources,
  startInputHelper,
  stopInputHelper,
  injectRemoteInput
}
