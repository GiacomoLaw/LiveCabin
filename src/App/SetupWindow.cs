using System;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Windows.Forms;
using LiveCabin.Core;

namespace LiveCabin
{
    // the app's own colours, in ordinary Windows controls
    abstract class Plain : Form
    {
        protected static readonly Color Ground = Color.FromArgb(14, 20, 29), Card = Color.FromArgb(35, 45, 61), Edge = Color.FromArgb(46, 57, 75), Ink = Color.FromArgb(236, 231, 220), Quiet = Color.FromArgb(168, 161, 150), Accent = Color.FromArgb(127, 168, 230), Bad = Color.FromArgb(255, 122, 122);

        protected Plain(string title, int width, int height)
        {
            AutoScaleDimensions = new SizeF(96, 96);
            AutoScaleMode = AutoScaleMode.Dpi;
            Font = new Font("Segoe UI", 9.75f);
            Text = title;
            BackColor = Ground;
            ForeColor = Ink;
            ClientSize = new Size(width, height);
            FormBorderStyle = FormBorderStyle.FixedDialog;
            MaximizeBox = MinimizeBox = false;
            // (the cabin may be kept on top)
            TopMost = true;
            StartPosition = FormStartPosition.CenterScreen;
            using (var icon = Assembly.GetExecutingAssembly().GetManifestResourceStream("livecabin.ico"))
                if (icon != null) Icon = new Icon(icon);
        }
        protected Label Say(string text, int x, int y, int w, int h, Color? colour = null, float size = 0, FontStyle style = FontStyle.Regular)
        {
            var l = new Label { Text = text, Left = x, Top = y, Width = w, Height = h, ForeColor = colour ?? Ink };
            if (size > 0) l.Font = new Font(Font.FontFamily, size, style);
            Controls.Add(l);
            return l;
        }
        protected Button Press(string text, int x, int y, int w, bool main = false)
        {
            var b = new Button { Text = text, Left = x, Top = y, Width = w, Height = 34, FlatStyle = FlatStyle.Flat, BackColor = main ? Accent : Card, ForeColor = main ? Ground : Ink, UseVisualStyleBackColor = false };
            b.FlatAppearance.BorderColor = main ? Accent : Edge;
            Controls.Add(b);
            return b;
        }
        protected CheckBox Tick(string text, int x, int y, int w, bool on)
        {
            var c = new CheckBox { Text = text, Left = x, Top = y, Width = w, Height = 26, Checked = on, ForeColor = Ink };
            Controls.Add(c);
            return c;
        }
    }

    // Shown when the program is opened from wherever it was downloaded to: where to install it, or to use it without
    sealed class SetupWindow : Plain
    {
        // where it was installed to, if it was
        public string Done { get; private set; }

        public SetupWindow() : base("Live Cabin setup", 560, 318)
        {
            var now = Installed.Folder;
            Say(now == null ? "Install Live Cabin" : "Update Live Cabin", 24, 20, 500, 34, null, 16, FontStyle.Bold);
            Say(now == null ? "Version " + Updater.Current + ", for this Windows user." : "Version " + Updater.Current + " replaces the installed one. A flight under way carries on.", 24, 58, 512, 24, Quiet);
            Say("Install it in", 24, 96, 300, 22);
            var path = new TextBox { Left = 24, Top = 121, Width = 404, Text = now ?? Installed.Usual, BackColor = Card, ForeColor = Ink, BorderStyle = BorderStyle.FixedSingle };
            Controls.Add(path);
            var browse = Press("Browse…", 438, 117, 98);
            var desktop = Tick("Put a shortcut on the desktop", 24, 160, 400, now == null || Installed.OnDesktop);
            var note = Say("It is in the Start menu too, and can be uninstalled from Windows' settings.", 24, 194, 512, 46, Quiet);
            var without = Press("Use it without installing", 24, 262, 196);
            var install = Press(now == null ? "Install" : "Update", 412, 262, 124, true);
            AcceptButton = install;
            browse.Click += (_, __) =>
            {
                using (var d = new FolderBrowserDialog { Description = "Choose where to install Live Cabin", ShowNewFolderButton = true })
                {
                    try { var at = path.Text; while (!string.IsNullOrEmpty(at) && !Directory.Exists(at)) at = Path.GetDirectoryName(at); d.SelectedPath = at ?? ""; } catch (Exception) { }
                    if (d.ShowDialog(this) == DialogResult.OK) path.Text = Place.Within(d.SelectedPath);
                }
            };
            install.Click += (_, __) =>
            {
                Enabled = false;
                note.ForeColor = Quiet; note.Text = "Installing…"; note.Refresh();
                try
                {
                    var folder = Place.Check(path.Text);
                    Installed.Install(folder, desktop.Checked);
                    Done = folder;
                    DialogResult = DialogResult.OK;
                }
                catch (Exception e) { note.ForeColor = Bad; note.Text = e.Message; }
                finally { Enabled = true; }
            };
            without.Click += (_, __) => { Installed.Decline(); DialogResult = DialogResult.Ignore; };
        }
    }

    sealed class UninstallWindow : Plain
    {
        readonly CheckBox all;
        public bool Everything => all.Checked;

        public UninstallWindow() : base("Uninstall Live Cabin", 440, 190)
        {
            Say("Uninstall Live Cabin?", 24, 20, 400, 32, null, 14, FontStyle.Bold);
            Say("It is removed from this PC, with its shortcuts.", 24, 56, 400, 24, Quiet);
            all = Tick("Also remove my settings and any flight under way", 24, 86, 400, false);
            var no = Press("Cancel", 204, 136, 100);
            var yes = Press("Uninstall", 312, 136, 104, true);
            yes.DialogResult = DialogResult.OK; no.DialogResult = DialogResult.Cancel;
            AcceptButton = yes; CancelButton = no;
        }
    }
}
