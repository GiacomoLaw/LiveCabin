using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using Microsoft.Web.WebView2.Core;

namespace LiveCabin
{
    // Keeps the app out of X-Plane's way: the lowest priority, so that it only has the processor when nothing else wants it, and Windows'
    // efficiency mode (EcoQoS), for this program and for each of those that WebView2 runs for it.
    static class Performance
    {
        [StructLayout(LayoutKind.Sequential)]
        struct PowerThrottling { public uint Version, ControlMask, StateMask; }

        [DllImport("kernel32.dll", SetLastError = true)]
        static extern bool SetProcessInformation(IntPtr process, int infoClass, ref PowerThrottling info, uint size);

        // No graphics card at all: the page is drawn by the processor, so that the whole card and its memory are X-Plane's.
        public const string Browser = "--disable-gpu --disable-gpu-compositing --disable-background-timer-throttling --autoplay-policy=no-user-gesture-required";

        public static void StayOutOfTheWay(Process p)
        {
            try { p.PriorityClass = ProcessPriorityClass.Idle; } catch (Exception) { }
            try
            {
                var eco = new PowerThrottling { Version = 1, ControlMask = 1, StateMask = 1 };
                SetProcessInformation(p.Handle, 4, ref eco, (uint)Marshal.SizeOf(typeof(PowerThrottling)));
            }
            catch (Exception) { } // (Windows without efficiency mode: the priority does it)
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
            All();
        }
    }
}
