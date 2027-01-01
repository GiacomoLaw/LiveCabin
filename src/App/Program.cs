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
using System.Threading.Tasks;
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
        // (written beside everything else, one after another, so that the cabin does not wait for the disk; but before it closes)
        static readonly object writing = new object(); static string latest;
        public static void KeepFlight(string json, bool now)
        {
            latest = json; if (now) Write(json); else Task.Run(() => { lock (writing) if (ReferenceEquals(latest, json)) Write(json); });
        }
        static void Write(string json)
        {
            lock (writing)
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
            // (making the voices: see Kokoro.cs)
            if (args.Length > 1 && args[0] == "--voice") { Kokoro.Leave(Kokoro.Make(args[1], args.Length > 2 && int.TryParse(args[2], out var app) ? app : 0)); return; }
            // (and what comes inside the app: recorded by the Voice workflow)
            if (args.Length > 2 && args[0] == "--voice-pack") { int bad = Kokoro.Make(args[1], 0); if (bad == 0) { Kokoro.Libraries("opus.dll"); Opus.Pack(args[1], args[2]); } Kokoro.Leave(bad); return; }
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
            Application.SetUnhandledExceptionMode(UnhandledExceptionMode.CatchException);
            Application.ThreadException += (_, e) => Wrong(e.Exception);
            AppDomain.CurrentDomain.UnhandledException += (_, e) => Wrong(e.ExceptionObject as Exception);
            TaskScheduler.UnobservedTaskException += (_, e) => e.SetObserved();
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

        // What went wrong, and when, in a file of its own, so that it can be found out
        static int told;
        public static void Wrong(Exception e)
        {
            if (e == null || ++told > 200) return;
            try { var f = Path.Combine(Folder, "errors.txt"); Directory.CreateDirectory(Folder); if (File.Exists(f) && new FileInfo(f).Length > 300000) File.Delete(f); File.AppendAllText(f, $"{DateTime.Now:yyyy-MM-dd HH:mm:ss} {Updater.Current} {Environment.OSVersion.Version}\r\n{e}\r\n\r\n"); } catch (Exception) { }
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

        // The settings and the last flights, which versions before 2 kept in the browser's own storage (see OldStore)
        public static string OldSettings() => OldStore.Find(Path.Combine(Folder, "WebView2", "EBWebView", "Default", "Local Storage", "leveldb"), "_http://127.0.0.1:48320\0\u0001livecabin-prefs");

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
