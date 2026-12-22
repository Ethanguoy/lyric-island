import { useEffect, useRef } from 'react'
import { reportCaughtError, usePluginProcesses } from '@nonsplayer/plugin-sdk'

/**
 * The Windows taskbar is a topmost window and takes the top of the topmost
 * z-order band whenever it is clicked. The host's `alwaysOnTop` flag cannot
 * re-raise an already-topmost window, so after any taskbar interaction the
 * capsule would disappear behind the taskbar.
 *
 * This tiny hidden helper re-asserts HWND_TOPMOST only when the capsule area is
 * actually covered by the taskbar (checked through WindowFromPoint), so it does
 * not fight the Start menu, flyouts or other apps. It exits by itself when the
 * plugin window is gone. When processes cannot be spawned the capsule still
 * works, it just sits under the taskbar after a taskbar click.
 */
const TITLE_ESCAPED = '\\u6B4C\\u8BCD\\u7075\\u52A8\\u5C9B'

const HELPER_SCRIPT = String.raw`
$ErrorActionPreference = 'SilentlyContinue'
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
public static class IslandTop {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
  [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X, Y; }
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern IntPtr FindWindowW(string cls, string title);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(POINT p);
  [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr h, uint flags);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetClassNameW(IntPtr h, StringBuilder sb, int n);
  [DllImport("user32.dll", SetLastError=true)] static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint flags);
  const string TITLE = "${TITLE_ESCAPED}";
  const string OUR_CLASS = "Tauri Window";
  const uint SWP = 0x0001 | 0x0002 | 0x0010; // NOSIZE | NOMOVE | NOACTIVATE
  static string ClassOf(IntPtr h) {
    if (h == IntPtr.Zero) return "";
    var sb = new StringBuilder(256);
    GetClassNameW(h, sb, 256);
    return sb.ToString();
  }
  static bool IsTaskbar(IntPtr root) {
    string c = ClassOf(root);
    return c == "Shell_TrayWnd" || c == "Shell_SecondaryTrayWnd";
  }
  public static void Run() {
    int misses = 0;
    while (misses < 40) {
      IntPtr h = FindWindowW(OUR_CLASS, TITLE);
      if (h == IntPtr.Zero || !IsWindowVisible(h)) {
        misses++;
        Thread.Sleep(180);
        continue;
      }
      misses = 0;
      try {
        RECT r;
        if (GetWindowRect(h, out r)) {
          // Capsule rect inside the outer window: client starts at (+8,+1) and the page pads 5px.
          int capLeft = r.Left + 13;
          int capTop = r.Top + 6;
          int capW = (r.Right - r.Left) - 26;
          int capH = (r.Bottom - r.Top) - 16;
          IntPtr taskbar = FindWindowW("Shell_TrayWnd", null);
          RECT tr;
          if (taskbar != IntPtr.Zero && GetWindowRect(taskbar, out tr) && tr.Top > tr.Bottom - 200) {
            bool overlaps = (r.Bottom - 6) > tr.Top && r.Top < tr.Bottom;
            if (overlaps && capW > 0 && capH > 0) {
              POINT p;
              p.X = capLeft + capW / 2;
              p.Y = capTop + capH / 2;
              IntPtr under = WindowFromPoint(p);
              IntPtr root = under == IntPtr.Zero ? IntPtr.Zero : GetAncestor(under, 2);
              if (root != h && IsTaskbar(root)) {
                SetWindowPos(h, new IntPtr(-1), 0, 0, 0, 0, SWP);
              }
            }
          }
        }
      } catch { }
      Thread.Sleep(180);
    }
  }
}
'@
[IslandTop]::Run()
`

function encodePowerShell(script: string): string {
  // `-EncodedCommand` expects base64 of UTF-16LE text. Only ASCII characters
  // are present (the window title uses C# \u escapes), so char codes fit a byte.
  let binary = ''
  for (let index = 0; index < script.length; index += 1) {
    const code = script.charCodeAt(index)
    binary += String.fromCharCode(code & 0xff, (code >> 8) & 0xff)
  }
  return btoa(binary)
}

let cachedArgs: string[] | null = null

function powershellArgs(): string[] {
  if (cachedArgs === null) {
    cachedArgs = [
      '-NoLogo',
      '-NoProfile',
      '-NonInteractive',
      '-WindowStyle',
      'Hidden',
      '-ExecutionPolicy',
      'Bypass',
      '-EncodedCommand',
      encodePowerShell(HELPER_SCRIPT)
    ]
  }
  return cachedArgs
}

/** Keeps the window above the Windows taskbar while `active` is true. */
export function useTaskbarGuard(active: boolean): void {
  const processes = usePluginProcesses()
  const processesRef = useRef(processes)
  processesRef.current = processes

  useEffect(() => {
    if (!active) return
    if (typeof navigator === 'undefined' || !/Windows/i.test(navigator.userAgent)) return
    let disposed = false
    let processId: number | null = null

    const start = async () => {
      try {
        const spawned = await processesRef.current.spawn({
          program: 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe',
          args: powershellArgs(),
          cwd: 'C:\\Windows\\System32'
        })
        if (disposed) {
          await processesRef.current.dispose(spawned.id).catch(() => undefined)
          return
        }
        processId = spawned.id
      } catch (cause) {
        reportCaughtError('lyric-island.taskbar-guard.spawn', cause)
      }
    }
    void start()

    return () => {
      disposed = true
      const id = processId
      processId = null
      if (id !== null) {
        void processesRef.current.dispose(id).catch(() => undefined)
      }
    }
  }, [active, processes])
}
