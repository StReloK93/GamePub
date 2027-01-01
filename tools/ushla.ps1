# Sichqonchani oyin oynasi turgan ekranda ushlab turadi (Windows ClipCursor). Oyin oldinda bolmasa (Alt+Tab) yoki yopilsa, darrov qoyib yuboradi.
param([int]$Ota = 0)
$ErrorActionPreference = 'Stop'
try {
  Add-Type -TypeDefinition @'
using System;
using System.Text;
using System.Runtime.InteropServices;
public static class Ushla {
  [StructLayout(LayoutKind.Sequential)] public struct R { public int L, T, Rt, B; }
  [StructLayout(LayoutKind.Sequential)] public struct M { public int n; public R all, work; public int f; }
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out R r);
  [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr h, int f);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool GetMonitorInfo(IntPtr m, ref M i);
  [DllImport("user32.dll")] static extern bool ClipCursor(ref R r);
  [DllImport("user32.dll")] static extern bool ClipCursor(IntPtr r);
  [DllImport("user32.dll")] static extern bool GetClipCursor(out R r);
  [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr c);
  [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
  static bool held;
  public static void Start() { try { if (!SetProcessDpiAwarenessContext(new IntPtr(-4))) SetProcessDPIAware(); } catch { try { SetProcessDPIAware(); } catch { } } }
  public static void Free() { if (held) { held = false; ClipCursor(IntPtr.Zero); } }
  public static void Step() {
    IntPtr h = GetForegroundWindow(); StringBuilder s = new StringBuilder(256); if (h != IntPtr.Zero) GetWindowText(h, s, 256);
    if (!s.ToString().StartsWith("OyinUstaxonasi")) { Free(); return; }
    R w; M m = new M(); m.n = Marshal.SizeOf(typeof(M)); if (!GetWindowRect(h, out w) || !GetMonitorInfo(MonitorFromWindow(h, 2), ref m)) return;
    R q; q.L = Math.Max(w.L, m.all.L); q.T = Math.Max(w.T, m.all.T); q.Rt = Math.Min(w.Rt, m.all.Rt); q.B = Math.Min(w.B, m.all.B); if (q.Rt - q.L < 200 || q.B - q.T < 200) { Free(); return; }
    R c; if (held && GetClipCursor(out c) && c.L == q.L && c.T == q.T && c.Rt == q.Rt && c.B == q.B) return; held = ClipCursor(ref q);
  }
}
'@
  [Ushla]::Start()
} catch { Write-Output 'yoq'; exit 1 }
Write-Output 'tayyor'
try { $n = 0; while ($true) { [Ushla]::Step(); Start-Sleep -Milliseconds 40; $n++; if ($Ota -and $n % 25 -eq 0 -and -not (Get-Process -Id $Ota -ErrorAction SilentlyContinue)) { break } } } finally { [Ushla]::Free() }
