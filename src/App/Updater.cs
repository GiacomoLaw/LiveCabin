using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using LiveCabin.Core;

namespace LiveCabin
{
    // Updates the app when asked to: the new .exe is downloaded beside this one, checked, swapped in for it and started
    static class Updater
    {
        static readonly string KeyFile = Path.Combine(Program.Folder, "github.txt");
        static readonly byte[] Salt = Encoding.UTF8.GetBytes("Live Cabin");
        static string Exe => Application.ExecutablePath;

        public static string Current
        {
            get { var v = Assembly.GetExecutingAssembly().GetName().Version; return v.Major + "." + v.Minor + "." + v.Build; }
        }

        // The GitHub token, for a private repository: kept by Windows for this user alone (DPAPI)
        public static string Token
        {
            get
            {
                try { return Encoding.UTF8.GetString(ProtectedData.Unprotect(Convert.FromBase64String(File.ReadAllText(KeyFile)), Salt, DataProtectionScope.CurrentUser)); }
                catch (Exception) { return null; }
            }
            set
            {
                Directory.CreateDirectory(Program.Folder);
                if (string.IsNullOrEmpty(value)) File.Delete(KeyFile);
                else File.WriteAllText(KeyFile, Convert.ToBase64String(ProtectedData.Protect(Encoding.UTF8.GetBytes(value), Salt, DataProtectionScope.CurrentUser)));
            }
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
                await updates.Download(u, Token, fresh);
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

        // Asks for the token in a box of its own, never on the page. True when there is one to try.
        public static bool AskToken(IWin32Window owner)
        {
            using (var f = new Form { Text = "GitHub access", FormBorderStyle = FormBorderStyle.FixedDialog, MaximizeBox = false, MinimizeBox = false, StartPosition = FormStartPosition.CenterParent, AutoScaleMode = AutoScaleMode.Dpi, ClientSize = new Size(440, 190), Font = SystemFonts.MessageBoxFont, TopMost = true })
            {
                var words = new Label { Location = new Point(14, 12), Size = new Size(412, 78), Text = "The LiveCabin repository is private, so GitHub needs a token to show its releases.\n\nMake a fine-grained token with access to LiveCabin only and Contents: Read-only, and paste it here. Windows keeps it for your account alone." };
                var box = new TextBox { Location = new Point(14, 98), Width = 412, UseSystemPasswordChar = true };
                var link = new LinkLabel { Location = new Point(14, 128), AutoSize = true, Text = "Make a token on GitHub" };
                link.LinkClicked += (_, __) => { try { Process.Start(new ProcessStartInfo("https://github.com/settings/personal-access-tokens/new") { UseShellExecute = true }); } catch (Exception) { } };
                var ok = new Button { Text = "Save", DialogResult = DialogResult.OK, Location = new Point(262, 154), Width = 78 };
                var no = new Button { Text = "Cancel", DialogResult = DialogResult.Cancel, Location = new Point(348, 154), Width = 78 };
                f.Controls.AddRange(new Control[] { words, box, link, ok, no });
                f.AcceptButton = ok;
                f.CancelButton = no;
                if (f.ShowDialog(owner) != DialogResult.OK || box.Text.Trim() == "") return false;
                Token = box.Text.Trim();
                return true;
            }
        }
    }
}
