using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Text;
using System.Net;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;
using LiveCabin.Core;

namespace LiveCabin
{
    static class Program
    {
        public static readonly string Folder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Live Cabin");

        // The new version, or this one again, once this has closed. By way of Windows' shell, which hands nothing of this one on to it
        public static void StartAgain(string exe) =>
            Process.Start(new ProcessStartInfo(exe, "--wait-pid " + Process.GetCurrentProcess().Id + " --clean") { UseShellExecute = true, WorkingDirectory = Path.GetDirectoryName(exe) });

        // The flight under way, as it last was, for when the app is opened again
        public static readonly string Flight = Path.Combine(Folder, "flight.json");
        public static void KeepFlight(string json)
        {
            try
            {
                if (json == "") { File.Delete(Flight); return; }
                Directory.CreateDirectory(Folder);
                File.WriteAllText(Flight + ".new", json);
                if (File.Exists(Flight)) File.Replace(Flight + ".new", Flight, null); else File.Move(Flight + ".new", Flight);
            }
            catch (Exception) { }
        }

        [STAThread]
        static void Main(string[] args)
        {
            ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12;
            // started by the version before, which is closing: wait for it
            int from = Array.IndexOf(args, "--wait-pid");
            if (from >= 0 && from + 1 < args.Length && int.TryParse(args[from + 1], out var pid))
                try { Process.GetProcessById(pid).WaitForExit(15000); } catch (Exception) { }
            // Versions up to 1.3.0 start the new one in a way that leaves it holding their port, so that it takes another and cannot find the
            // flight. Started once more it is free of that
            if (from >= 0 && Array.IndexOf(args, "--clean") < 0 && Array.IndexOf(args, "--remove") < 0)
                try { StartAgain(Application.ExecutablePath); return; } catch (Exception) { }
            // (what it does for itself, installing: see Installed.cs)
            string After(string what) { int i = Array.IndexOf(args, what); return i >= 0 && i + 1 < args.Length ? args[i + 1] : null; }
            if (After("--put") is string into)
            {
                try { Place.Put(Application.ExecutablePath, Place.Check(into)); }
                catch (Exception) { Environment.ExitCode = 1; }
                return;
            }
            if (After("--remove") is string outOf)
            {
                Application.EnableVisualStyles();
                Environment.ExitCode = Installed.Remove(outOf);
                return;
            }
            bool off = Array.IndexOf(args, "--uninstall") >= 0;
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            if (off) { Installed.Uninstall(); return; }
            // opened from wherever it was downloaded to. One that has just updated itself goes straight on with the flight
            if (from < 0 && Array.IndexOf(args, "--portable") < 0 && Installed.Ask)
                using (var setup = new SetupWindow())
                {
                    var answer = setup.ShowDialog();
                    if (answer == DialogResult.OK)
                    {
                        StartAgain(Path.Combine(setup.Done, Place.Exe));
                        return;
                    }
                    if (answer != DialogResult.Ignore) return;
                }
            using (var one = new Mutex(true, "Deuterium.LiveCabin", out bool first))
            {
                if (!first)
                {
                    MessageBox.Show("Live Cabin is already open.", "Live Cabin", MessageBoxButtons.OK, MessageBoxIcon.Information);
                    return;
                }
                // X-Plane always comes first for the processor
                Performance.StayOutOfTheWay(Process.GetCurrentProcess());
                Letters.Load(Path.Combine(Folder, "engine", "fonts-1"));
                // (whatever is waited for comes back to this thread, which alone runs the cabin and draws: see CabinWindow.Run)
                WindowsFormsSynchronizationContext.AutoInstall = false;
                SynchronizationContext.SetSynchronizationContext(new WindowsFormsSynchronizationContext());
                Installed.Refresh();
                Updater.ClearOld();
                using (var link = new Link())
                using (var window = new CabinWindow(link))
                {
                    if (Array.IndexOf(args, "--watch") >= 0) window.Watch();
                    window.Run();
                }
                Old();
            }
        }

        public static Stream Open(string name) => Assembly.GetExecutingAssembly().GetManifestResourceStream(name);
        // one of the files inside this one
        public static string Text(string name) { using (var s = new StreamReader(Open(name))) return s.ReadToEnd(); }

        // V8 travels inside the .exe, packed, and is put in the app's own folder, as Windows only loads a library from a file. Under a name of its own for
        // each build of it, so that an update never finds it in use
        public static string EngineFile()
        {
            var dir = Path.Combine(Folder, "engine"); string name;
            using (var s = Open("engine.txt")) using (var r = new StreamReader(s)) name = r.ReadToEnd().Trim();
            var path = Path.Combine(dir, name, "mini_racer.dll"); long size = long.Parse(name.Split('-')[1]);
            if (File.Exists(path) && new FileInfo(path).Length == size) return path;
            Directory.CreateDirectory(Path.GetDirectoryName(path));
            using (var s = Open("engine.bin")) using (var z = new GZipStream(s, CompressionMode.Decompress)) using (var f = File.Create(path + ".new")) z.CopyTo(f);
            if (File.Exists(path)) File.Delete(path); File.Move(path + ".new", path);
            return path;
        }

        // The settings and the last flights, which versions before 2 kept in the browser's own storage. That is a list of changes, with the newest last: what is
        // wanted is the last of them, either a byte or two to a letter
        public static string OldSettings()
        {
            try
            {
                var dir = Path.Combine(Folder, "WebView2", "EBWebView", "Default", "Local Storage", "leveldb"); string best = null;
                foreach (var f in new DirectoryInfo(dir).GetFiles().Where(f => f.Extension == ".log" || f.Extension == ".ldb").OrderBy(f => f.LastWriteTimeUtc))
                {
                    byte[] b; using (var s = new FileStream(f.FullName, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete)) { b = new byte[s.Length]; s.Read(b, 0, b.Length); }
                    var all = Encoding.GetEncoding(28591).GetString(b);
                    for (int i = all.IndexOf("livecabin-prefs", StringComparison.Ordinal); i >= 0; i = all.IndexOf("livecabin-prefs", i + 1, StringComparison.Ordinal))
                    {
                        int p = i + 15, size = 0, shift = 0; while (p < b.Length && shift < 28) { size |= (b[p] & 127) << shift; shift += 7; if (b[p++] < 128) break; }
                        if (size < 3 || p + size > b.Length || b[p] > 1) continue; var text = b[p] == 1 ? all.Substring(p + 1, size - 1) : Encoding.Unicode.GetString(b, p + 1, size - 1);
                        if (text[0] == '{') try { Json.Parse(text); best = text; } catch (Exception) { }
                    }
                }
                return best;
            }
            catch (Exception) { return null; }
        }

        // what versions before 2 needed, and is no longer of use: the browser's own folder above all, which is a large one
        // (not in the first week, in case somebody goes back)
        static void Old()
        {
            try { if ((DateTime.UtcNow - Directory.GetCreationTimeUtc(Path.Combine(Folder, "engine"))).TotalDays < 7) return; } catch (Exception) { return; }
            foreach (var d in new[] { "WebView2" }) try { var p = Path.Combine(Folder, d); if (Directory.Exists(p)) Directory.Delete(p, true); } catch (Exception) { }
            try { foreach (var d in Directory.GetDirectories(Folder, "lib-*")) Directory.Delete(d, true); } catch (Exception) { }
        }
    }
}
