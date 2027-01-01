using System;
using System.Diagnostics;
using System.Globalization;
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

        public static async Task Install(Updates updates, Release u, Action<double, string> tell)
        {
            // most of the bar is the download; the rest goes by in a moment, or waits for Windows to be told yes
            string Mb(long n) => (n / 1048576.0).ToString("0.0", CultureInfo.InvariantCulture);
            int last = -1, at = 0; bool down = true;
            var far = new Progress<(long Got, long All)>(p =>
            {
                int pct = p.All > 0 ? (int)(100 * p.Got / p.All) : 0, now = Environment.TickCount;
                if (!down || p.Got < p.All && last >= 0 && now - at < 100) return;
                last = pct; at = now;
                tell(p.All > 0 ? .9 * p.Got / p.All : 0, p.All > 0 ? $"Downloading version {u.Version}: {Mb(p.Got)} of {Mb(p.All)} MB, {pct}%" : $"Downloading version {u.Version}: {Mb(p.Got)} MB");
            });
            async Task Step(double full, string words) { down = false; tell(full, words); await Task.Delay(250); }
            var folder = Path.GetDirectoryName(Exe);
            if (Place.CanWrite(folder))
            {
                await updates.Download(u, Exe + ".new", far);
                await Step(.95, $"Installing version {u.Version}…");
                Place.Swap(Exe + ".new", Exe, Exe + ".old");
            }
            else
            {
                // in a folder such as Program Files: Windows asks first
                var here = Path.Combine(Program.Folder, "update");
                Directory.CreateDirectory(here);
                var fresh = Path.Combine(here, Place.Exe);
                await updates.Download(u, fresh, far);
                await Step(.95, $"Installing version {u.Version}. Windows asks for permission: answer Yes…");
                Installed.PutThere(fresh, folder);
                try { File.Delete(fresh); } catch (Exception) { }
            }
            await Step(1, $"Version {u.Version} is in place. Live Cabin closes and opens again by itself…");
            Program.StartAgain(Exe);
        }
    }
}
