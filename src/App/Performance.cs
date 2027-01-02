using System;
using System.Diagnostics;
using System.Runtime.InteropServices;

namespace LiveCabin
{
    // Keeps the app out of X-Plane's way, in three ways:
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

        // after everything else on the PC, for what has all the time there is
        public static void Last(Process p)
        {
            try { p.PriorityClass = ProcessPriorityClass.Idle; } catch (Exception) { }
            try { var eco = new PowerThrottling { Version = 1, ControlMask = 1, StateMask = 1 }; SetProcessInformation(p.Handle, 4, ref eco, (uint)Marshal.SizeOf(typeof(PowerThrottling))); } catch (Exception) { }
        }

        static bool away, behind, hand;

        // whether the window is out of sight
        public static void Away(bool on)
        {
            if (away == on) return;
            away = on;
            StayOutOfTheWay(Process.GetCurrentProcess());
        }

        // whether another program, X-Plane mostly, is in front. (X-Plane has work of its own at a low priority, such as loading scenery)
        public static void Behind(bool on)
        {
            if (behind == on) return;
            behind = on;
            StayOutOfTheWay(Process.GetCurrentProcess());
        }

        // While somebody drags or zooms the cabin it is not held back to save power, and for two seconds after: on a processor that is, the picture would stutter
        // under the hand. It still comes after everything else on the PC that is at the usual priority
        public static void Hand(bool on)
        {
            if (hand == on) return;
            hand = on;
            StayOutOfTheWay(Process.GetCurrentProcess());
        }

        public static void StayOutOfTheWay(Process p)
        {
            try { p.PriorityClass = away || behind ? ProcessPriorityClass.Idle : ProcessPriorityClass.BelowNormal; } catch (Exception) { }
            try
            {
                var eco = new PowerThrottling { Version = 1, ControlMask = 1, StateMask = hand && !away && !behind ? 0u : 1u };
                SetProcessInformation(p.Handle, 4, ref eco, (uint)Marshal.SizeOf(typeof(PowerThrottling)));
            }
            catch (Exception) { } // (Windows without efficiency mode: the priority does it)
            // (0 is idle and 1 below normal)
            try { D3DKMTSetProcessSchedulingPriorityClass(p.Handle, away ? 0 : 1); } catch (Exception) { }
        }
    }
}
