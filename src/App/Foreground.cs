using System;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Text;
using System.Windows.Forms;

namespace LiveCabin
{
    // The window of whatever program is in front, such as X-Plane over the whole screen
    static class Foreground
    {
        [StructLayout(LayoutKind.Sequential)]
        struct Box { public int Left, Top, Right, Bottom; }

        [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
        [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr window, out Box box);
        [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr window, int index);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr window, StringBuilder name, int size);

        // whether it hides all of ours
        public static bool Covers(Form ours)
        {
            try
            {
                IntPtr w = GetForegroundWindow();
                if (w == IntPtr.Zero || w == ours.Handle || !GetWindowRect(w, out var b)) return false;
                // (one that can be seen through hides nothing)
                const int Layered = 0x80000, Transparent = 0x20;
                if ((GetWindowLong(w, -20) & (Layered | Transparent)) != 0) return false;
                // (the desktop itself is behind everything, though it can be the one in front)
                var name = new StringBuilder(64);
                GetClassName(w, name, name.Capacity);
                string n = name.ToString();
                if (n == "Progman" || n == "WorkerW" || n == "Shell_TrayWnd") return false;
                return Rectangle.FromLTRB(b.Left, b.Top, b.Right, b.Bottom).Contains(ours.Bounds);
            }
            catch (Exception) { return false; }
        }
    }
}
