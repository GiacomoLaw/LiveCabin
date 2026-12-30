using System;
using System.ComponentModel;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using LiveCabin.Core;
using Microsoft.Win32;

namespace LiveCabin
{
    // Live Cabin as an installed program: where it is, its shortcuts, and its entry under Installed apps in Windows' settings.
    // It is for this user only, so nothing needs an administrator unless the folder chosen does.
    static class Installed
    {
        const string Key = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\LiveCabin";
        static readonly string Declined = Path.Combine(Program.Folder, "not-installed.txt");

        public static string Me => Application.ExecutablePath;
        public static string Usual => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", Place.Name);
        static string StartMenu => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), Place.Name + ".lnk");
        static string Desktop => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), Place.Name + ".lnk");
        public static bool OnDesktop => File.Exists(Desktop);

        // the folder it is installed in, or null
        public static string Folder
        {
            get
            {
                try
                {
                    using (var k = Registry.CurrentUser.OpenSubKey(Key))
                    {
                        var f = k?.GetValue("InstallLocation") as string;
                        return !string.IsNullOrEmpty(f) && File.Exists(Path.Combine(f, Place.Exe)) ? f : null;
                    }
                }
                catch (Exception) { return null; }
            }
        }
        public static bool IsMe => Folder is string f && Same(Path.Combine(f, Place.Exe), Me);
        static bool Same(string a, string b) => string.Equals(Path.GetFullPath(a), Path.GetFullPath(b), StringComparison.OrdinalIgnoreCase);

        // whether to offer to install: not where it is installed, nor where that was turned down before
        public static bool Ask
        {
            get
            {
                if (IsMe) return false;
                try { return !File.Exists(Declined) || !Same(File.ReadAllText(Declined).Trim(), Me); } catch (Exception) { return true; }
            }
        }
        public static void Decline()
        {
            try { Directory.CreateDirectory(Program.Folder); File.WriteAllText(Declined, Me); } catch (Exception) { }
        }

        public static void Install(string folder, bool desktop)
        {
            folder = Place.Check(folder);
            var before = Folder;
            CloseOthers();
            PutThere(Me, folder);
            Register(folder);
            var exe = Path.Combine(folder, Place.Exe);
            Shortcut(StartMenu, exe);
            if (desktop) Shortcut(Desktop, exe); else Drop(Desktop);
            // moved to another folder: the program does not stay behind in the last one
            if (before != null && !Same(before, folder) && !Same(Path.Combine(before, Place.Exe), Me)) Place.Remove(before);
        }

        // Puts a program in place, asking Windows for permission where the folder is one that needs it, such as Program Files
        public static void PutThere(string from, string folder)
        {
            if (Place.CanWrite(folder)) { Place.Put(from, folder); return; }
            if (Elevated(from, "--put " + Quote(folder)) != 0) throw new InvalidDataException("It could not be put in that folder. Choose another one");
        }
        static int Elevated(string exe, string args)
        {
            try
            {
                using (var p = Process.Start(new ProcessStartInfo(exe, args) { UseShellExecute = true, Verb = "runas" }))
                {
                    p.WaitForExit();
                    return p.ExitCode;
                }
            }
            catch (Win32Exception) { throw new InvalidDataException("Windows did not give permission for that folder. Choose another one, or try again and answer Yes"); }
        }
        // (a backslash before the last quotation mark would take it away)
        static string Quote(string path) => "\"" + path.TrimEnd('\\') + "\"";

        // What the entry in Windows' settings says; kept up to date by each version as it opens
        public static void Register(string folder)
        {
            var exe = Path.Combine(folder, Place.Exe);
            using (var k = Registry.CurrentUser.CreateSubKey(Key))
            {
                k.SetValue("DisplayName", Place.Name);
                k.SetValue("DisplayVersion", Updater.Current);
                k.SetValue("Publisher", "Deuterium");
                k.SetValue("DisplayIcon", exe);
                k.SetValue("InstallLocation", folder);
                k.SetValue("UninstallString", Quote(exe) + " --uninstall");
                k.SetValue("URLInfoAbout", "https://github.com/GiacomoLaw/LiveCabin");
                k.SetValue("EstimatedSize", (int)(new FileInfo(File.Exists(exe) ? exe : Me).Length / 1024), RegistryValueKind.DWord);
                k.SetValue("NoModify", 1, RegistryValueKind.DWord);
                k.SetValue("NoRepair", 1, RegistryValueKind.DWord);
            }
        }
        public static void Refresh()
        {
            try { if (IsMe) Register(Folder); } catch (Exception) { }
        }

        [ComImport, Guid("00021401-0000-0000-C000-000000000046")]
        class ShellLink { }

        [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("000214F9-0000-0000-C000-000000000046")]
        interface IShellLink
        {
            void GetPath([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder file, int max, IntPtr find, uint flags);
            void GetIDList(out IntPtr list);
            void SetIDList(IntPtr list);
            void GetDescription([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder text, int max);
            void SetDescription([MarshalAs(UnmanagedType.LPWStr)] string text);
            void GetWorkingDirectory([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder folder, int max);
            void SetWorkingDirectory([MarshalAs(UnmanagedType.LPWStr)] string folder);
            void GetArguments([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder args, int max);
            void SetArguments([MarshalAs(UnmanagedType.LPWStr)] string args);
            void GetHotkey(out short key);
            void SetHotkey(short key);
            void GetShowCmd(out int show);
            void SetShowCmd(int show);
            void GetIconLocation([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder icon, int max, out int index);
            void SetIconLocation([MarshalAs(UnmanagedType.LPWStr)] string icon, int index);
            void SetRelativePath([MarshalAs(UnmanagedType.LPWStr)] string path, uint reserved);
            void Resolve(IntPtr window, uint flags);
            void SetPath([MarshalAs(UnmanagedType.LPWStr)] string file);
        }

        static void Shortcut(string at, string exe)
        {
            try
            {
                Directory.CreateDirectory(Path.GetDirectoryName(at));
                var link = (IShellLink)new ShellLink();
                link.SetPath(exe);
                link.SetWorkingDirectory(Path.GetDirectoryName(exe));
                link.SetDescription("Shows what the cabin of your airliner is doing in X-Plane 12");
                link.SetIconLocation(exe, 0);
                ((IPersistFile)link).Save(at, true);
            }
            catch (Exception) { } // (it can still be opened from its folder)
        }
        static void Drop(string file) { try { File.Delete(file); } catch (Exception) { } }

        // One that is open is asked to close, as with its own X, and keeps its flight for the next to carry on
        public static void CloseOthers()
        {
            int me = Process.GetCurrentProcess().Id;
            foreach (var p in Process.GetProcessesByName(Path.GetFileNameWithoutExtension(Place.Exe)).Where(p => p.Id != me))
                using (p)
                    try { if (p.CloseMainWindow() && !p.WaitForExit(10000)) throw new InvalidDataException("Live Cabin is open and did not close. Close it, then try again"); }
                    catch (InvalidOperationException) { } // (it has just closed)
        }

        // asked for from Windows' settings
        public static void Uninstall()
        {
            var folder = Folder ?? Path.GetDirectoryName(Me);
            using (var w = new UninstallWindow())
            {
                if (w.ShowDialog() != DialogResult.OK) return;
                try
                {
                    CloseOthers();
                    // a program cannot take itself away while it runs, so a copy of it does
                    var copy = Path.Combine(Path.GetTempPath(), "LiveCabin-uninstall.exe");
                    File.WriteAllBytes(copy, File.ReadAllBytes(Me));
                    var start = new ProcessStartInfo(copy, "--remove " + Quote(folder) + " --wait-pid " + Process.GetCurrentProcess().Id) { UseShellExecute = false };
                    if (!Place.CanWrite(folder)) { start.UseShellExecute = true; start.Verb = "runas"; }
                    Process.Start(start);
                }
                catch (Exception e)
                {
                    MessageBox.Show(e is Win32Exception ? "Windows did not give permission, so nothing was removed." : e.Message, Place.Name, MessageBoxButtons.OK, MessageBoxIcon.Warning);
                    return;
                }
                Drop(StartMenu); Drop(Desktop);
                try { Registry.CurrentUser.DeleteSubKeyTree(Key, false); } catch (Exception) { }
                if (w.Everything)
                    for (int i = 0; i < 8; i++)
                        try { if (Directory.Exists(Program.Folder)) Directory.Delete(Program.Folder, true); break; }
                        catch (Exception) { Thread.Sleep(500); } // (WebView2 takes a moment to let go)
            }
        }
        public static int Remove(string folder)
        {
            bool gone = false;
            for (int i = 0; i < 40 && !(gone = Place.Remove(folder)); i++) Thread.Sleep(500);
            MessageBox.Show(gone ? "Live Cabin has been removed." : "Live Cabin has been removed from Windows, but its file could not be deleted. You can delete it yourself:\n\n" + Path.Combine(folder, Place.Exe), Place.Name, MessageBoxButtons.OK, gone ? MessageBoxIcon.Information : MessageBoxIcon.Warning);
            return gone ? 0 : 1;
        }
    }
}
