using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using LiveCabin.Core;

namespace LiveCabin
{
    // Updates the app when asked to: the new .exe is downloaded beside this one, checked, swapped in for it and started
    static class Updater
    {
        static string Exe => Application.ExecutablePath;

        public static string Current
        {
            get { var v = Assembly.GetExecutingAssembly().GetName().Version; return v.Major + "." + v.Minor + "." + v.Build; }
        }

        // what the version before left behind
        public static void ClearOld()
        {
            for (int i = 0; i < 6; i++)
            {
                try
                {
                    File.Delete(Exe + ".old");
                    File.Delete(Exe + ".new");
                    return;
                }
                catch (Exception) { Thread.Sleep(400); }
            }
        }

        public static async Task Install(Updates updates, Release u)
        {
            string fresh = Exe + ".new", old = Exe + ".old";
            try
            {
                await updates.Download(u, fresh);
                File.Delete(old);
                // Windows lets a running program's file be renamed, though not replaced
                File.Move(Exe, old);
                try { File.Move(fresh, Exe); }
                catch (Exception)
                {
                    File.Move(old, Exe);
                    throw;
                }
            }
            catch (UnauthorizedAccessException)
            {
                throw new InvalidDataException("Live Cabin cannot change its own folder. Move LiveCabin.exe to a folder of yours, such as Documents");
            }
            Process.Start(new ProcessStartInfo(Exe, "--wait-pid " + Process.GetCurrentProcess().Id) { UseShellExecute = false });
        }
    }
}
