using System;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace LiveCabin
{
    // The window: small, above X-Plane if wanted, and where it was left
    sealed class CabinWindow : Form
    {
        readonly WebView2 web = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.FromArgb(14, 20, 29) };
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
                    // the page goes on at full pace while X-Plane is in front of it
                    var options = new CoreWebView2EnvironmentOptions("--disable-background-timer-throttling --disable-backgrounding-occluded-windows --disable-renderer-backgrounding --autoplay-policy=no-user-gesture-required");
                    var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Program.Folder, "WebView2"), options);
                    await web.EnsureCoreWebView2Async(env);
                    var s = web.CoreWebView2.Settings;
                    s.AreDefaultContextMenusEnabled = s.IsStatusBarEnabled = s.IsZoomControlEnabled = s.IsPasswordAutosaveEnabled = s.IsGeneralAutofillEnabled = false;
                    web.CoreWebView2.WebMessageReceived += (___, e) =>
                    {
                        if (!e.Source.StartsWith(url, StringComparison.Ordinal)) return;
                        var m = e.TryGetWebMessageAsString();
                        if (m == "ontop") TopMost = true;
                        else if (m == "notontop") TopMost = false;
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
            FormClosing += (_, __) => Keep();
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
