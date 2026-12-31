using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using Microsoft.Web.WebView2.Core;

namespace LiveCabin
{
    // Keeps the app out of X-Plane's way, for this program and each of those that WebView2 runs for it:
    // - below it in priority for the processor, so that X-Plane always goes first, and at the very bottom while anything else is in front
    // - in Windows' efficiency mode (EcoQoS), which on a processor with two kinds of core leaves the fast ones to X-Plane
    // - below it in priority for the graphics card too, which draws the page: X-Plane is mostly held up by the processor, so that is
    //   the one to spare
    static class Performance
    {
        [StructLayout(LayoutKind.Sequential)]
        struct PowerThrottling { public uint Version, ControlMask, StateMask; }

        [DllImport("kernel32.dll", SetLastError = true)]
        static extern bool SetProcessInformation(IntPtr process, int infoClass, ref PowerThrottling info, uint size);

        [DllImport("gdi32.dll")]
        static extern int D3DKMTSetProcessSchedulingPriorityClass(IntPtr process, int priority);

        public const string Browser = "--js-flags=--expose-gc --disable-background-timer-throttling --autoplay-policy=no-user-gesture-required";

        static bool away, behind;
        static Action all;

        // whether the window is out of sight
        public static void Away(bool on)
        {
            if (away == on) return;
            away = on;
            StayOutOfTheWay(Process.GetCurrentProcess());
            all?.Invoke();
        }

        // whether another program, X-Plane mostly, is in front. (X-Plane has work of its own at a low priority, such as loading scenery)
        public static void Behind(bool on)
        {
            if (behind == on) return;
            behind = on;
            StayOutOfTheWay(Process.GetCurrentProcess());
            all?.Invoke();
        }

        public static void StayOutOfTheWay(Process p)
        {
            try { p.PriorityClass = away || behind ? ProcessPriorityClass.Idle : ProcessPriorityClass.BelowNormal; } catch (Exception) { }
            try
            {
                var eco = new PowerThrottling { Version = 1, ControlMask = 1, StateMask = 1 };
                SetProcessInformation(p.Handle, 4, ref eco, (uint)Marshal.SizeOf(typeof(PowerThrottling)));
            }
            catch (Exception) { } // (Windows without efficiency mode: the priority does it)
            // (0 is idle and 1 below normal)
            try { D3DKMTSetProcessSchedulingPriorityClass(p.Handle, away ? 0 : 1); } catch (Exception) { }
        }

        // WebView2 starts some of its programs later, and starts them again, so each is seen to as it comes
        public static void Watch(CoreWebView2Environment env)
        {
            void All()
            {
                try
                {
                    foreach (var i in env.GetProcessInfos())
                        try { using (var p = Process.GetProcessById(i.ProcessId)) StayOutOfTheWay(p); } catch (Exception) { }
                }
                catch (Exception) { } // (an older WebView2 cannot say which they are)
            }
            try { env.ProcessInfosChanged += (_, __) => All(); } catch (Exception) { }
            all = All;
            All();
        }
    }
}
