using System;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Threading.Tasks;
using System.Windows.Forms;
using LiveCabin.Core;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace LiveCabin
{
    // The window: small, above X-Plane if wanted, and where it was left
    sealed class CabinWindow : Form
    {
        readonly WebView2 web = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.FromArgb(14, 20, 29) };
        readonly Updates updates = new Updates();
        Release found;
        bool busy;
        readonly string url, place = Path.Combine(Program.Folder, "window.txt");

        public CabinWindow(string url)
        {
            this.url = url;
            Text = "Live Cabin";
            BackColor = Color.FromArgb(14, 20, 29);
            AutoScaleMode = AutoScaleMode.Dpi;
            MinimumSize = new Size(380, 240);
            ClientSize = new Size(900, 560);
            StartPosition = FormStartPosition.CenterScreen;
            using (var icon = Assembly.GetExecutingAssembly().GetManifestResourceStream("livecabin.ico"))
                if (icon != null) Icon = new Icon(icon);
            Controls.Add(web);
            Restore();
            Load += async (_, __) =>
            {
                try
                {
                    var options = new CoreWebView2EnvironmentOptions(Performance.Browser);
                    var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Program.Folder, "WebView2"), options);
                    await web.EnsureCoreWebView2Async(env);
                    Performance.Watch(env);
                    var s = web.CoreWebView2.Settings;
                    s.AreDefaultContextMenusEnabled = s.IsStatusBarEnabled = s.IsZoomControlEnabled = s.IsPasswordAutosaveEnabled = s.IsGeneralAutofillEnabled = false;
                    web.CoreWebView2.WebMessageReceived += (___, e) =>
                    {
                        if (!e.Source.StartsWith(url, StringComparison.Ordinal)) return;
                        var m = e.TryGetWebMessageAsString();
                        if (m.StartsWith("keep:", StringComparison.Ordinal)) Program.KeepFlight(m.Substring(5));
                        else if (m == "ontop") TopMost = true;
                        else if (m == "notontop") TopMost = false;
                        else if (m == "hello") { Tell("idle"); seen = null; Seen(); }
                        else if (m == "check" || m == "look") _ = Check(m == "check");
                        else if (m == "install") _ = Install();
                    };
                    // only its own page is shown in it
                    web.CoreWebView2.NavigationStarting += (___, e) => e.Cancel = !e.Uri.StartsWith(url, StringComparison.Ordinal);
                    web.CoreWebView2.NewWindowRequested += (___, e) => e.Handled = true;
                    web.CoreWebView2.Navigate(url);
                }
                catch (Exception e)
                {
                    // no WebView2 on this PC: the browser shows the page just as well, for as long as this window is open
                    web.Visible = false;
                    Controls.Add(new Label { Dock = DockStyle.Fill, ForeColor = Color.FromArgb(236, 231, 220), Padding = new Padding(20), Text = "Live Cabin has opened in your browser, because Microsoft's WebView2 Runtime could not be started here. Keep this window open while you use it.\n\nInstall the WebView2 Runtime from Microsoft to see the cabin in this window.\n\n" + e.Message });
                    try { Process.Start(new ProcessStartInfo(url) { UseShellExecute = true }); } catch (Exception) { }
                }
            };
            // minimised, nothing is drawn
            Resize += (_, __) =>
            {
                bool away = WindowState == FormWindowState.Minimized;
                Performance.Away(away);
                // (WebView2 gives back what memory it can)
                try { if (web.CoreWebView2 != null) web.CoreWebView2.MemoryUsageTargetLevel = away ? CoreWebView2MemoryUsageTargetLevel.Low : CoreWebView2MemoryUsageTargetLevel.Normal; } catch (Exception) { }
                Seen();
            };
            // with another program in front it draws half as often, and not at all while that one covers it
            Activated += (_, __) => Seen();
            Deactivate += (_, __) => Seen();
            looks.Tick += (_, __) => Seen();
            looks.Start();
            FormClosing += (_, __) => Keep();
        }

        readonly Timer looks = new Timer { Interval = 500 };
        string seen;

        // tells the page, when it changes, whether this window is the one in front and whether any of it can be seen
        void Seen()
        {
            if (web.CoreWebView2 == null) return;
            bool front = Form.ActiveForm == this, away = WindowState == FormWindowState.Minimized || !front && !TopMost && Foreground.Covers(this);
            string now = "{\"front\":" + (front ? "true" : "false") + ",\"away\":" + (away ? "true" : "false") + "}";
            if (now == seen) return;
            seen = now;
            Performance.Behind(!front);
            web.CoreWebView2.PostWebMessageAsJson(now);
        }

        // what the page says about updates: { update: { state, current, version, words } }
        void Tell(string state, string words = "") =>
            web.CoreWebView2?.PostWebMessageAsJson("{\"update\":{\"state\":" + Json.Quote(state) + ",\"current\":" + Json.Quote(Updater.Current) + ",\"version\":" + Json.Quote(found?.Version ?? "") + ",\"words\":" + Json.Quote(words) + "}}");

        // asked is whether the button was pressed: the look as the app opens says nothing unless there is a new version
        async Task Check(bool asked)
        {
            if (busy) return;
            busy = true;
            if (asked) Tell("checking");
            try
            {
                found = await updates.Newer(Updater.Current);
                if (found != null) Tell("found", found.Notes.Split('\n')[0].Trim());
                else if (asked) Tell("newest");
            }
            catch (Exception e) { if (asked) Tell("failed", e is System.IO.InvalidDataException ? e.Message : "GitHub could not be reached. Check the connection"); }
            finally { busy = false; }
        }

        async Task Install()
        {
            if (busy || found == null) return;
            busy = true;
            Tell("installing");
            try
            {
                await Updater.Install(updates, found);
                Close();
            }
            catch (Exception e) { Tell("failed", e.Message); }
            finally { busy = false; }
        }

        void Restore()
        {
            try
            {
                var n = File.ReadAllText(place).Split(' ').Select(x => int.Parse(x, CultureInfo.InvariantCulture)).ToArray();
                var r = new Rectangle(n[0], n[1], Math.Max(380, n[2]), Math.Max(240, n[3]));
                // (not on a screen that is no longer there)
                if (!Screen.AllScreens.Any(s => { var x = Rectangle.Intersect(s.WorkingArea, r); return x.Width > 120 && x.Height > 60; })) return;
                StartPosition = FormStartPosition.Manual;
                Bounds = r;
            }
            catch (Exception) { }
        }

        void Keep()
        {
            try
            {
                var r = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
                Directory.CreateDirectory(Program.Folder);
                File.WriteAllText(place, string.Join(" ", new[] { r.X, r.Y, r.Width, r.Height }.Select(x => x.ToString(CultureInfo.InvariantCulture))));
            }
            catch (Exception) { }
        }
    }
}
