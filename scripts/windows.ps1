# NetShell window helper.
# Long-lived process: reads one command per line on stdin, writes one JSON line to stdout.
#   poll    -> { "type": "windows", "items": [...], "focused": <pid> }
#   focus:H -> { "type": "ack", "ok": true|false }   (brings window H forward, un-minimising it)
#   quit    -> exits

[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = 'SilentlyContinue'

# Window icons are handed over as PNGs; System.Drawing does the conversion.
Add-Type -AssemblyName System.Drawing

Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

public class NsWindows {
    private delegate bool EnumProc(IntPtr hWnd, IntPtr lParam);

    [DllImport("user32.dll")]
    private static extern bool EnumWindows(EnumProc callback, IntPtr lParam);

    [DllImport("user32.dll")]
    private static extern bool IsWindowVisible(IntPtr hWnd);

    [DllImport("user32.dll", EntryPoint = "GetWindowTextW", CharSet = CharSet.Unicode)]
    private static extern int GetWindowTextW(IntPtr hWnd, StringBuilder text, int maxCount);

    [DllImport("user32.dll", EntryPoint = "GetWindowTextLengthW", CharSet = CharSet.Unicode)]
    private static extern int GetWindowTextLengthW(IntPtr hWnd);

    [DllImport("user32.dll")]
    private static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);

    [DllImport("user32.dll", EntryPoint = "GetWindowLongW")]
    private static extern int GetWindowLongW(IntPtr hWnd, int index);

    [DllImport("user32.dll")]
    private static extern IntPtr GetForegroundWindow();

    [DllImport("user32.dll")]
    private static extern IntPtr GetShellWindow();

    [DllImport("shell32.dll")]
    private static extern int SHGetPropertyStoreForWindow(IntPtr hwnd, ref Guid iid, out IPropertyStore store);

    [ComImport, Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IPropertyStore
    {
        int GetCount(out uint count);
        int GetAt(uint index, out PROPERTYKEY key);
        int GetValue(ref PROPERTYKEY key, out PROPVARIANT value);
        int SetValue(ref PROPERTYKEY key, ref PROPVARIANT value);
        int Commit();
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct PROPERTYKEY { public Guid fmtid; public uint pid; }

    [StructLayout(LayoutKind.Sequential)]
    private struct PROPVARIANT
    {
        public ushort vt; public ushort reserved1; public ushort reserved2; public ushort reserved3;
        public IntPtr pointer; public IntPtr pointer2;
    }

    private static readonly Guid IID_IPropertyStore = new Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99");
    private static readonly Guid GUID_AppUserModel = new Guid("9F4C2855-9F79-4B39-A8D0-E1D42DE1D5F3");

    public static List<string[]> List() {
        List<string[]> found = new List<string[]>();
        EnumWindows(delegate(IntPtr hWnd, IntPtr lParam) {
            if (!IsWindowVisible(hWnd)) return true;

            int length = GetWindowTextLengthW(hWnd);
            if (length <= 0) return true;

            StringBuilder sb = new StringBuilder(length + 2);
            GetWindowTextW(hWnd, sb, sb.Capacity);
            string title = sb.ToString().Trim();
            if (title.Length == 0) return true;

            int exStyle = GetWindowLongW(hWnd, -20);
            if ((exStyle & 0x00000080) != 0) return true; // WS_EX_TOOLWINDOW

            uint pid;
            GetWindowThreadProcessId(hWnd, out pid);
            if (pid == 0) return true;

            RECT bounds;
            if (!GetWindowRect(hWnd, out bounds)) return true;
            found.Add(new string[] {
                hWnd.ToInt64().ToString(), pid.ToString(), title, AppUserModelId(hWnd),
                (bounds.right - bounds.left).ToString(), (bounds.bottom - bounds.top).ToString()
            });
            return true;
        }, IntPtr.Zero);
        return found;
    }

    // Chromium gives an installed web app's window an AppUserModelID of
    // "<browser>.<app id>", while a plain browser window carries just "<browser>".
    public static string AppUserModelId(IntPtr hwnd)
    {
        try
        {
            Guid iid = IID_IPropertyStore;
            IPropertyStore store;
            if (SHGetPropertyStoreForWindow(hwnd, ref iid, out store) != 0 || store == null) return "";
            PROPERTYKEY key = new PROPERTYKEY();
            key.fmtid = GUID_AppUserModel;
            key.pid = 5; // PKEY_AppUserModel_ID
            PROPVARIANT value;
            if (store.GetValue(ref key, out value) != 0) return "";
            if (value.vt != 31 || value.pointer == IntPtr.Zero) return ""; // VT_LPWSTR
            return Marshal.PtrToStringUni(value.pointer) ?? "";
        }
        catch
        {
            return "";
        }
    }

    public static uint ForegroundPid() {
        IntPtr handle = GetForegroundWindow();
        if (handle == IntPtr.Zero) return 0;
        uint pid;
        GetWindowThreadProcessId(handle, out pid);
        return pid;
    }

    public static long ForegroundHandle() {
        return GetForegroundWindow().ToInt64();
    }

    // No shell window means nothing else owns the shell, so NetShell is the shell.
    public static bool NoShellRunning() {
        return GetShellWindow() == IntPtr.Zero;
    }


    [DllImport("user32.dll")]
    private static extern bool IsIconic(IntPtr hWnd);

    [DllImport("user32.dll")]
    private static extern bool IsZoomed(IntPtr hWnd);

    [DllImport("user32.dll")]
    private static extern bool ShowWindow(IntPtr hWnd, int command);

    [DllImport("user32.dll")]
    private static extern bool SetForegroundWindow(IntPtr hWnd);

    [DllImport("user32.dll")]
    private static extern void keybd_event(byte virtualKey, byte scanCode, uint flags, UIntPtr extraInfo);

    [DllImport("user32.dll")]
    private static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);

    [StructLayout(LayoutKind.Sequential)]
    public struct RECT { public int left; public int top; public int right; public int bottom; }

    [DllImport("user32.dll")]
    private static extern bool PostMessageW(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern IntPtr SendMessageW(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam);

    [DllImport("user32.dll", EntryPoint = "GetClassLongPtrW")]
    private static extern IntPtr GetClassLongPtrW(IntPtr hWnd, int index);

    // The icon a window shows is often better than the one on its .exe: Electron apps in particular
    // carry their logo on the window while the executable has none. The window's own icon is asked
    // for first, then the one its window class was registered with.
    public static IntPtr WindowIcon(long handle)
    {
        IntPtr hWnd = new IntPtr(handle);
        if (hWnd == IntPtr.Zero) return IntPtr.Zero;
        const uint WM_GETICON = 0x007F;
        IntPtr icon = SendMessageW(hWnd, WM_GETICON, new IntPtr(1), IntPtr.Zero); // ICON_BIG
        if (icon != IntPtr.Zero) return icon;
        icon = SendMessageW(hWnd, WM_GETICON, new IntPtr(2), IntPtr.Zero); // ICON_SMALL2
        if (icon != IntPtr.Zero) return icon;
        icon = GetClassLongPtrW(hWnd, -14); // GCLP_HICON
        if (icon != IntPtr.Zero) return icon;
        return GetClassLongPtrW(hWnd, -34); // GCLP_HICONSM
    }

    // A site that is already open is focused, not resized: its own size and state stay.
    // Windows only lets a foreground process take the foreground away; a synthetic Alt tap gives
    // this helper the recent input Windows wants before it asks.
    public static bool Focus(long handle) {
        IntPtr hWnd = new IntPtr(handle);
        if (hWnd == IntPtr.Zero) return false;
        if (IsIconic(hWnd)) ShowWindow(hWnd, 9); // SW_RESTORE
        IntPtr front = GetForegroundWindow();
        if (front == hWnd) return true;

        // A background helper cannot normally take the foreground from a Chromium window. A
        // synthetic Alt tap gives this thread the recent input Windows wants, without clicking
        // or otherwise disturbing the foreground app.
        keybd_event(0x12, 0, 0, UIntPtr.Zero); // VK_MENU
        keybd_event(0x12, 0, 2, UIntPtr.Zero); // KEYEVENTF_KEYUP
        SetForegroundWindow(hWnd);
        // Activation is posted, not immediate. Report what the user will actually see, so the
        // bar does not hide the launcher on a no-op.
        for (int attempt = 0; attempt < 30; attempt++) {
            if (GetForegroundWindow() == hWnd) return true;
            Thread.Sleep(10);
        }
        return false;
    }

    // A click on NetShell's bar: bring the window up maximised, or put it away when it already has
    // the foreground.
    public static bool Maximize(long handle)
    {
        IntPtr hWnd = new IntPtr(handle);
        if (hWnd == IntPtr.Zero) return false;
        if (IsIconic(hWnd)) ShowWindow(hWnd, 9); // SW_RESTORE comes before maximising
        ShowWindow(hWnd, 3); // SW_MAXIMIZE
        return Focus(handle);
    }

    public static bool Minimize(long handle)
    {
        IntPtr hWnd = new IntPtr(handle);
        if (hWnd == IntPtr.Zero) return false;
        return ShowWindow(hWnd, 6); // SW_MINIMIZE
    }

    public static bool Minimized(long handle)
    {
        IntPtr hWnd = new IntPtr(handle);
        return hWnd != IntPtr.Zero && IsIconic(hWnd);
    }

    public static bool Maximized(long handle)
    {
        IntPtr hWnd = new IntPtr(handle);
        return hWnd != IntPtr.Zero && IsZoomed(hWnd);
    }

    // Closing is asked for, not forced: the window gets WM_CLOSE and can still prompt to save.
    public static bool Close(long handle)
    {
        IntPtr hWnd = new IntPtr(handle);
        if (hWnd == IntPtr.Zero) return false;
        return PostMessageW(hWnd, 0x0010, IntPtr.Zero, IntPtr.Zero); // WM_CLOSE
    }
}
'@

$stdin = [Console]::In
$stdout = [Console]::Out

while ($true) {
    $line = $stdin.ReadLine()
    if ($null -eq $line) { break }
    $line = $line.Trim()
    if ($line -eq '') { continue }

    if ($line -eq 'quit') { break }

    # "<command> <requestId>" - the id is echoed back so late replies are ignored by the client.
    $parts = $line -split '\s+', 2
    $command = $parts[0]
    $requestId = if ($parts.Length -gt 1) { $parts[1].Trim() } else { '' }

    if ($command -eq 'poll') {
        $items = @()
        foreach ($w in [NsWindows]::List()) {
            $processId = [int]$w[1]
            $proc = Get-Process -Id $processId
            if ($null -eq $proc) { continue }
            $items += [pscustomobject]@{
                hwnd    = [int64]$w[0]
                pid     = $processId
                title   = $w[2]
                aumid   = $w[3]
                width   = [int]$w[4]
                height  = [int]$w[5]
                process = $proc.ProcessName
                exe     = $proc.Path
            }
        }
        $payload = @{
            type    = 'windows'
            id      = $requestId
            items   = @($items)
            focused = [int][NsWindows]::ForegroundPid()
            focusedWindow = [int64][NsWindows]::ForegroundHandle()
            shell   = [bool][NsWindows]::NoShellRunning()
        }
        $stdout.WriteLine(($payload | ConvertTo-Json -Compress -Depth 4))
    }
    elseif ($command -like 'focus:*') {
        $handle = [int64]0
        [void][int64]::TryParse($command.Substring(6), [ref]$handle)
        $ok = $false
        if ($handle -ne 0) {
            $ok = [NsWindows]::Focus($handle)
        }
        $stdout.WriteLine((@{ type = 'ack'; id = $requestId; ok = $ok } | ConvertTo-Json -Compress))
    }
    elseif ($command -like 'maximize:*') {
        $handle = [int64]0
        [void][int64]::TryParse($command.Substring(9), [ref]$handle)
        $ok = $false
        if ($handle -ne 0) {
            $ok = [NsWindows]::Maximize($handle)
        }
        $stdout.WriteLine((@{ type = 'ack'; id = $requestId; ok = $ok } | ConvertTo-Json -Compress))
    }
    elseif ($command -like 'minimize:*') {
        $handle = [int64]0
        [void][int64]::TryParse($command.Substring(9), [ref]$handle)
        $ok = $false
        if ($handle -ne 0) {
            $ok = [NsWindows]::Minimize($handle)
        }
        $stdout.WriteLine((@{ type = 'ack'; id = $requestId; ok = $ok } | ConvertTo-Json -Compress))
    }
    elseif ($command -like 'icon:*') {
        $handle = [int64]0
        [void][int64]::TryParse($command.Substring(5), [ref]$handle)
        $reply = @{ type = 'ack'; id = $requestId; ok = $false; png = '' }
        if ($handle -ne 0) {
            try {
                $hIcon = [NsWindows]::WindowIcon($handle)
                if ($hIcon -ne [IntPtr]::Zero) {
                    $icon = [System.Drawing.Icon]::FromHandle($hIcon)
                    $bitmap = $icon.ToBitmap()
                    $stream = New-Object System.IO.MemoryStream
                    $bitmap.Save($stream, [System.Drawing.Imaging.ImageFormat]::Png)
                    $reply = @{
                        type = 'ack'; id = $requestId; ok = $true
                        png = [Convert]::ToBase64String($stream.ToArray())
                        width = $bitmap.Width; height = $bitmap.Height
                    }
                    $stream.Dispose()
                    $bitmap.Dispose()
                }
            } catch {
                # a window with no icon to give stays without one
            }
        }
        $stdout.WriteLine(($reply | ConvertTo-Json -Compress))
    }
    elseif ($command -like 'state:*') {
        $handle = [int64]0
        [void][int64]::TryParse($command.Substring(6), [ref]$handle)
        $reply = @{ type = 'ack'; id = $requestId; ok = $false; minimized = $false; maximized = $false }
        if ($handle -ne 0) {
            $reply = @{
                type = 'ack'; id = $requestId; ok = $true
                minimized = [bool][NsWindows]::Minimized($handle)
                maximized = [bool][NsWindows]::Maximized($handle)
            }
        }
        $stdout.WriteLine(($reply | ConvertTo-Json -Compress))
    }
    elseif ($command -like 'close:*') {
        $handle = [int64]0
        [void][int64]::TryParse($command.Substring(6), [ref]$handle)
        $ok = $false
        if ($handle -ne 0) {
            $ok = [NsWindows]::Close($handle)
        }
        $stdout.WriteLine((@{ type = 'ack'; id = $requestId; ok = $ok } | ConvertTo-Json -Compress))
    }
    else {
        $stdout.WriteLine((@{ type = 'error'; id = $requestId; message = 'unknown command' } | ConvertTo-Json -Compress))
    }

    $stdout.Flush()
}
