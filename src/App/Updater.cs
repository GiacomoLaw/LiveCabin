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
            var folder = Path.GetDirectoryName(Exe);
            if (Place.CanWrite(folder))
            {
                await updates.Download(u, Exe + ".new");
                Place.Swap(Exe + ".new", Exe, Exe + ".old");
            }
            else
            {
                // in a folder such as Program Files: Windows asks first
                var here = Path.Combine(Program.Folder, "update");
                Directory.CreateDirectory(here);
                var fresh = Path.Combine(here, Place.Exe);
                await updates.Download(u, fresh);
                Installed.PutThere(fresh, folder);
                try { File.Delete(fresh); } catch (Exception) { }
            }
            Process.Start(new ProcessStartInfo(Exe, "--wait-pid " + Process.GetCurrentProcess().Id) { UseShellExecute = false });
        }
    }
}
