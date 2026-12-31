using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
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

        [DllImport("kernel32", CharSet = CharSet.Unicode, SetLastError = true)]
        static extern IntPtr LoadLibrary(string path);

        // The new version, or this one again, once this has closed. By way of Windows' shell, which hands nothing of this one on to it
        public static void StartAgain(string exe) =>
            Process.Start(new ProcessStartInfo(exe, "--wait-pid " + Process.GetCurrentProcess().Id + " --clean") { UseShellExecute = true, WorkingDirectory = Path.GetDirectoryName(exe) });

        // The flight under way, as the page last gave it: kept in a file, so that it does not depend on the page's own storage
        static readonly string Flight = Path.Combine(Folder, "flight.json");
        public static void KeepFlight(string json)
        {
            try
            {
                if (json == "") { File.Delete(Flight); return; }
                Directory.CreateDirectory(Folder);
                File.WriteAllText(Flight + ".new", json);
                if (File.Exists(Flight)) File.Replace(Flight + ".new", Flight, null); else File.Move(Flight + ".new", Flight);
            }
            catch (Exception) { } // (the page's own storage has it too)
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
            bool serve = Array.IndexOf(args, "--serve") >= 0, off = Array.IndexOf(args, "--uninstall") >= 0;
            if (off || !serve)
            {
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
            }
            if (off) { Installed.Uninstall(); return; }
            // opened from wherever it was downloaded to. One that has just updated itself goes straight on with the flight
            if (!serve && from < 0 && Array.IndexOf(args, "--portable") < 0 && Installed.Ask)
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
                using (var link = new Link())
                using (var server = new Server(Page, () => link.ToJson(DateTime.UtcNow), link.Frame))
                {
                    // (for looking at it in a browser, or testing: no window, only the page)
                    if (serve)
                    {
                        Console.WriteLine(server.Url);
                        Thread.Sleep(Timeout.Infinite);
                    }
                    if (from >= 0 && server.Port == Server.FirstPort)
                        for (int p = 1; p <= 2; p++)
                            if (Server.At(Server.FirstPort + p, path => path == "old.html" ? Page(path) : null) is Server old) Old.Add(old);
                    Installed.Refresh();
                    Unpack();
                    Updater.ClearOld();
                    Open(server.Url);
                }
            }
        }

        static byte[] Resource(string name)
        {
            using (var s = Assembly.GetExecutingAssembly().GetManifestResourceStream(name))
            {
                if (s == null) return null;
                var m = new MemoryStream();
                s.CopyTo(m);
                return m.ToArray();
            }
        }

        static readonly Dictionary<string, byte[]> pages = new Dictionary<string, byte[]>();
        // Where versions up to 1.3.0 may have left a flight (see app.js): opened only just after an update
        static readonly List<Server> Old = new List<Server>();
        static byte[] Page(string path)
        {
            if (path == "old.json") return System.Text.Encoding.ASCII.GetBytes("[" + string.Join(",", Old.ConvertAll(s => s.Port.ToString())) + "]");
            if (path == "kept.json") try { return File.ReadAllBytes(Flight); } catch (Exception) { return null; }
            lock (pages) return pages.TryGetValue(path, out var b) ? b : pages[path] = Resource("web/" + path);
        }

        // The WebView2 files travel inside the .exe: the two .NET ones are read from there, and the loader is put in the
        // app's own folder, as Windows only loads those from a file.
        static void Unpack()
        {
            AppDomain.CurrentDomain.AssemblyResolve += (_, e) =>
            {
                var b = Resource("lib/" + new AssemblyName(e.Name).Name + ".dll");
                return b == null ? null : Assembly.Load(b);
            };
            try
            {
                var dir = Path.Combine(Folder, "lib-" + Assembly.GetExecutingAssembly().GetName().Version);
                var path = Path.Combine(dir, "WebView2Loader.dll");
                var loader = Resource("lib/WebView2Loader.dll");
                Directory.CreateDirectory(dir);
                if (!File.Exists(path) || new FileInfo(path).Length != loader.Length) File.WriteAllBytes(path, loader);
                LoadLibrary(path);
            }
            catch (Exception) { }
        }

        // (a method of its own, so that WebView2 is only looked for once Unpack has said where it is)
        [MethodImpl(MethodImplOptions.NoInlining)]
        static void Open(string url) => Application.Run(new CabinWindow(url));
    }
}
