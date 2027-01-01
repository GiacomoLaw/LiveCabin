using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Text;
using System.Linq;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using LiveCabin.Core;

namespace LiveCabin
{
    // The colours, the letters and the measure of everything in the window
    static class Look
    {
        public static readonly Color Back = C(0x0e141d), Card = C(0x19212e), Card2 = C(0x232d3d), Fore = C(0xece7dc), Mute = C(0xa8a196), Line = C(0x2e394b), Blue = C(0x7fa8e6), On = C(0x0b1220), Amber = C(0xf0a65a), Good = C(0x3ecf6e), Bad = C(0xff7a7a);
        static Color C(int c) => Color.FromArgb(255, c >> 16 & 255, c >> 8 & 255, c & 255);
        [DllImport("user32.dll")] static extern uint GetDpiForWindow(IntPtr w);
        [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr w, int what, ref int value, int size);
        public static float Scale = 1;
        public static int S(double v) => (int)Math.Round(v * Scale);
        public static float Dpi(IntPtr w) { try { var d = GetDpiForWindow(w); return d == 0 ? 1 : d / 96f; } catch (Exception) { return 1; } }
        [DllImport("uxtheme.dll", CharSet = CharSet.Unicode)] static extern int SetWindowTheme(IntPtr w, string a, string b);
        // (dark scroll bars too)
        public static void Scrolls(Control c) { void Do() { try { SetWindowTheme(c.Handle, "DarkMode_Explorer", null); } catch (Exception) { } } if (c.IsHandleCreated) Do(); c.HandleCreated += (_, __) => Do(); }
        // a dark title bar, as the rest is
        public static void Dark(IntPtr w) { try { int on = 1; if (DwmSetWindowAttribute(w, 20, ref on, 4) != 0) DwmSetWindowAttribute(w, 19, ref on, 4); } catch (Exception) { } }
        static readonly Dictionary<int, Font> fonts = new Dictionary<int, Font>();
        public static Font Text(double size = 13, bool bold = false) { int k = S(size) * 2 + (bold ? 1 : 0); return fonts.TryGetValue(k, out var f) ? f : fonts[k] = Letters.Font(false, S(size), bold); }
        // the wider one, for what heads something
        static readonly Dictionary<int, Font> heads = new Dictionary<int, Font>();
        public static Font Head(double size) { int k = S(size); return heads.TryGetValue(k, out var f) ? f : heads[k] = Letters.Font(true, k, true); }
        public const TextFormatFlags One = TextFormatFlags.NoPrefix | TextFormatFlags.NoPadding | TextFormatFlags.SingleLine | TextFormatFlags.VerticalCenter, Wrap = TextFormatFlags.NoPrefix | TextFormatFlags.NoPadding | TextFormatFlags.WordBreak;
        static readonly Dictionary<(string, Font), int> wide = new Dictionary<(string, Font), int>();
        public static int Wide(string s, Font f) { if (wide.TryGetValue((s, f), out var w)) return w; if (wide.Count > 3000) wide.Clear(); return wide[(s, f)] = TextRenderer.MeasureText(s, f, new Size(9999, 99), One).Width; }
        public static GraphicsPath Round(Rectangle r, int q) { var p = new GraphicsPath(); int d = Math.Max(1, q * 2); p.AddArc(r.X, r.Y, d, d, 180, 90); p.AddArc(r.Right - d, r.Y, d, d, 270, 90); p.AddArc(r.Right - d, r.Bottom - d, d, d, 0, 90); p.AddArc(r.X, r.Bottom - d, d, d, 90, 90); p.CloseFigure(); return p; }
    }

    // Archivo, which comes with the app: for Windows' own drawing of words, for the controls, and as shapes for the words in the pictures
    static class Letters
    {
        [DllImport("gdi32.dll", CharSet = CharSet.Unicode)] static extern int AddFontResourceEx(string file, uint how, IntPtr none);
        static readonly PrivateFontCollection own = new PrivateFontCollection(); static FontFamily plain, head;
        public static void Load(string dir)
        {
            foreach (var n in new[] { "archivo.ttf", "archivo-bold.ttf", "archivo-head.ttf" })
                try
                {
                    var f = System.IO.Path.Combine(dir, n); using (var s = Program.Open(n)) if (!System.IO.File.Exists(f) || new System.IO.FileInfo(f).Length != s.Length) { System.IO.Directory.CreateDirectory(dir); using (var o = System.IO.File.Create(f)) s.CopyTo(o); }
                    AddFontResourceEx(f, 0x10, IntPtr.Zero); own.AddFontFile(f);
                }
                catch (Exception) { } // (Windows' own will do)
            foreach (var f in own.Families) if (f.Name == "Archivo Cabin") plain = f; else if (f.Name == "Archivo Cabin Head") head = f;
            LiveCabin.Native.Svg.Letters = Shape;
        }
        public static Font Font(bool wide, int size, bool bold)
        {
            try { var f = wide ? head : plain; if (f != null) return new Font(f, size, bold ? FontStyle.Bold : FontStyle.Regular, GraphicsUnit.Pixel); } catch (Exception) { }
            return new Font("Segoe UI", size, bold ? FontStyle.Bold : FontStyle.Regular, GraphicsUnit.Pixel);
        }
        // M L C Z, each with its numbers, for a word in the middle of x, and on or about y
        static List<float> Shape(string s, double x, double y, int size, bool bold, bool centred, bool about)
        {
            var o = new List<float>(); var f = plain ?? FontFamily.GenericSansSerif; var style = bold ? FontStyle.Bold : FontStyle.Regular; float up = size * f.GetCellAscent(style) / (float)f.GetEmHeight(style);
            using (var p = new GraphicsPath()) using (var how = (StringFormat)StringFormat.GenericTypographic.Clone())
            {
                how.Alignment = centred ? StringAlignment.Center : StringAlignment.Near; p.AddString(s, f, (int)style, size, new PointF((float)x, (float)(y - up + (about ? size * .263 : 0))), how); if (p.PointCount == 0) return o; var at = p.PathPoints; var kind = p.PathTypes;
                for (int i = 0; i < at.Length; i++)
                {
                    int k = kind[i] & 7; if (k == 3) { o.Add('C'); for (int j = 0; j < 3; j++) { o.Add(at[i + j].X); o.Add(at[i + j].Y); } i += 2; } else { o.Add(k == 0 ? 'M' : 'L'); o.Add(at[i].X); o.Add(at[i].Y); }
                    if ((kind[i] & 0x80) != 0) o.Add('Z');
                }
            }
            return o;
        }
    }

    // what a part of the window is made of, as the cabin's own side gives it
    static class Made
    {
        public static List<object> List(object o) => o as List<object> ?? new List<object>();
        public static string Str(object o) => o is string s ? s : o is double d ? Json.Number(d) : "";
        public static string At(object o, int i) { var l = List(o); return i < l.Count ? Str(l[i]) : ""; }
        public static object Of(object o, string k) => Json.Get(o, k);
        public static string Text(object o, string k) => Str(Json.Get(o, k));
        public static double Num(object o, string k) => Json.Get(o, k) is double d ? d : 0;
    }

    // (drawn in one go, so nothing flickers)
    class Sheet : Control
    {
        public Sheet() { SetStyle(ControlStyles.OptimizedDoubleBuffer | ControlStyles.AllPaintingInWmPaint | ControlStyles.UserPaint | ControlStyles.ResizeRedraw, true); BackColor = Look.Back; ForeColor = Look.Fore; }
    }

    sealed class Btn : Sheet
    {
        public string Do = "", Kind = ""; bool over, down; public static readonly ToolTip Hints = new ToolTip();
        public Btn() { SetStyle(ControlStyles.Selectable | ControlStyles.StandardClick, true); SetStyle(ControlStyles.StandardDoubleClick, false); TabStop = true; AccessibleRole = AccessibleRole.PushButton; }
        public Btn(string act, string words, string kind = "") : this() { Set(act, words, kind, ""); }
        public void Set(string act, string words, string kind, string hint)
        {
            if (Do == act && Text == words && Kind == kind) return; Do = act; Text = words; Kind = kind; Enabled = !kind.Contains("x"); AccessibleName = words; Hints.SetToolTip(this, hint); Invalidate();
        }
        bool Big => Kind.Contains("p") || Kind.Contains("b");
        public Size Fit() => new Size(Look.Wide(Text, Look.Text(13, Big)) + Look.S(22), Look.S(28));
        // (one at a time: Windows does not always say that the pointer has left)
        static Btn under; protected override void OnMouseEnter(EventArgs e) { if (under != null && under != this) { under.over = under.down = false; under.Invalidate(); } under = this; over = true; Invalidate(); base.OnMouseEnter(e); }
        protected override void OnMouseLeave(EventArgs e) { over = down = false; Invalidate(); base.OnMouseLeave(e); }
        protected override void OnMouseDown(MouseEventArgs e) { down = true; Invalidate(); base.OnMouseDown(e); }
        protected override void OnMouseUp(MouseEventArgs e) { down = false; Invalidate(); base.OnMouseUp(e); }
        protected override void OnGotFocus(EventArgs e) { Invalidate(); base.OnGotFocus(e); } protected override void OnLostFocus(EventArgs e) { Invalidate(); base.OnLostFocus(e); }
        protected override void OnKeyDown(KeyEventArgs e) { if (e.KeyCode == Keys.Space || e.KeyCode == Keys.Enter) { OnClick(EventArgs.Empty); e.Handled = true; } base.OnKeyDown(e); }
        protected override bool IsInputKey(Keys k) => k == Keys.Enter || base.IsInputKey(k);
        protected override void OnPaint(PaintEventArgs e)
        {
            var g = e.Graphics; g.Clear(Parent?.BackColor ?? Look.Back); g.SmoothingMode = SmoothingMode.AntiAlias; var r = new Rectangle(0, 0, Width - 1, Height - 1); bool main = Kind.Contains("p"), sign = Kind.Contains("b"), on = Kind.Contains("o");
            var fill = main ? Look.Blue : sign ? Look.Amber : down ? Look.Line : Look.Card2; var edge = Focused && ShowFocusCues ? Look.Fore : main || sign ? fill : on ? Look.Amber : over ? Look.Mute : Look.Line; var ink = main || sign ? Look.On : on ? Look.Amber : Look.Fore; if (!Enabled) ink = Look.Mute;
            using (var p = Look.Round(r, Look.S(7))) { using (var b = new SolidBrush(fill)) g.FillPath(b, p); using (var q = new Pen(edge, Focused && ShowFocusCues ? 2 : 1)) g.DrawPath(q, p); }
            TextRenderer.DrawText(g, Text, Look.Text(13, Big), ClientRectangle, ink, Look.One | TextFormatFlags.HorizontalCenter);
        }
    }

    // how much of something, 0 to 100: dragged, clicked, turned with the wheel or moved with the arrows
    sealed class Slide : Sheet
    {
        public string Do = ""; int value = -1; bool held, over; public Action<string, int, bool> Slid;
        public Slide() { SetStyle(ControlStyles.Selectable, true); TabStop = true; AccessibleRole = AccessibleRole.Slider; Cursor = Cursors.Hand; }
        public void Set(string act, int to, string hint) { Do = act; AccessibleName = hint; if (held) return; if (value != to) { value = to; Invalidate(); } Btn.Hints.SetToolTip(this, $"{hint}: {value}%"); }
        public Size Fit() => new Size(Look.S(96), Look.S(28));
        int Edge => Look.S(9);
        void To(int v, bool end) { v = Math.Max(0, Math.Min(100, v)); if (v == value && !end) return; value = v; Invalidate(); Update(); Slid?.Invoke(Do, v, end); }
        int At(int x) => (int)Math.Round(100.0 * (x - Edge) / Math.Max(1, Width - 2 * Edge));
        protected override void OnMouseDown(MouseEventArgs e) { if (e.Button == MouseButtons.Left) { Focus(); held = true; To(At(e.X), false); } base.OnMouseDown(e); }
        protected override void OnMouseMove(MouseEventArgs e) { if (held) To(At(e.X), false); base.OnMouseMove(e); }
        protected override void OnMouseUp(MouseEventArgs e) { if (held) { held = false; To(At(e.X), true); } base.OnMouseUp(e); }
        protected override void OnMouseWheel(MouseEventArgs e) { To(value + Math.Sign(e.Delta) * 5, true); base.OnMouseWheel(e); }
        protected override void OnMouseEnter(EventArgs e) { over = true; Invalidate(); base.OnMouseEnter(e); } protected override void OnMouseLeave(EventArgs e) { over = false; Invalidate(); base.OnMouseLeave(e); }
        protected override void OnGotFocus(EventArgs e) { Invalidate(); base.OnGotFocus(e); } protected override void OnLostFocus(EventArgs e) { Invalidate(); base.OnLostFocus(e); }
        protected override bool IsInputKey(Keys k) => k == Keys.Left || k == Keys.Right || base.IsInputKey(k);
        protected override void OnKeyDown(KeyEventArgs e) { if (e.KeyCode == Keys.Left || e.KeyCode == Keys.Right) { To(value + (e.KeyCode == Keys.Right ? 5 : -5), true); e.Handled = true; } base.OnKeyDown(e); }
        protected override void OnPaint(PaintEventArgs e)
        {
            var g = e.Graphics; g.Clear(Parent?.BackColor ?? Look.Back); g.SmoothingMode = SmoothingMode.AntiAlias; int h = Look.S(5), y = (Height - h) / 2, x = Edge + (Width - 2 * Edge) * Math.Max(0, value) / 100, q = Look.S(over || held ? 7 : 6);
            using (var p = Look.Round(new Rectangle(Edge, y, Width - 2 * Edge, h), h / 2)) using (var b = new SolidBrush(Look.Line)) g.FillPath(b, p); if (x - Edge > h) using (var p = Look.Round(new Rectangle(Edge, y, x - Edge, h), h / 2)) using (var b = new SolidBrush(Look.Amber)) g.FillPath(b, p);
            using (var b = new SolidBrush(Look.Fore)) g.FillEllipse(b, x - q, Height / 2 - q, 2 * q, 2 * q); if (Focused && ShowFocusCues) using (var p = new Pen(Look.Amber, 2)) g.DrawEllipse(p, x - q - 2, Height / 2 - q - 2, 2 * q + 4, 2 * q + 4);
        }
    }

    // a menu in the app's own colours, with a tick by what is on
    sealed class Menu : ContextMenuStrip
    {
        public Menu() { Renderer = new Drawn(); BackColor = Look.Card; ForeColor = Look.Fore; Font = Look.Text(13); ShowImageMargin = false; ShowCheckMargin = false; Padding = new Padding(Look.S(4)); DropShadowEnabled = true; }
        public void Add(string act, string words, string kind, Action<string> press)
        {
            if (act == "-") { Items.Add(new ToolStripSeparator { AutoSize = false, Height = Look.S(9), Width = Look.S(200) }); return; }
            var i = new ToolStripMenuItem(words) { Tag = kind.Contains("o"), AutoSize = false, Size = new Size(Look.Wide(words, Look.Text(13)) + Look.S(58), Look.S(32)), ForeColor = Look.Fore, AccessibleName = words, Checked = kind.Contains("o") }; i.Click += (_, __) => press(act); Items.Add(i);
            int w = Items.OfType<ToolStripMenuItem>().Max(x => x.Width); foreach (ToolStripItem x in Items) x.Width = w;
        }
        sealed class Drawn : ToolStripRenderer
        {
            protected override void OnRenderToolStripBackground(ToolStripRenderEventArgs e) => e.Graphics.Clear(Look.Card);
            protected override void OnRenderToolStripBorder(ToolStripRenderEventArgs e) { using (var p = new Pen(Look.Line)) e.Graphics.DrawRectangle(p, 0, 0, e.ToolStrip.Width - 1, e.ToolStrip.Height - 1); }
            protected override void OnRenderMenuItemBackground(ToolStripItemRenderEventArgs e) { if (!e.Item.Selected) return; e.Graphics.SmoothingMode = SmoothingMode.AntiAlias; using (var p = Look.Round(new Rectangle(Look.S(2), 0, e.Item.Width - Look.S(5), e.Item.Height - 1), Look.S(6))) using (var b = new SolidBrush(Look.Card2)) e.Graphics.FillPath(b, p); }
            protected override void OnRenderSeparator(ToolStripSeparatorRenderEventArgs e) { using (var p = new Pen(Look.Line)) e.Graphics.DrawLine(p, Look.S(10), e.Item.Height / 2, e.Item.Width - Look.S(10), e.Item.Height / 2); }
            protected override void OnRenderItemCheck(ToolStripItemImageRenderEventArgs e) { }
            protected override void OnRenderItemText(ToolStripItemTextRenderEventArgs e)
            {
                var g = e.Graphics; int h = e.Item.Height; bool on = e.Item.Tag is bool b && b; if (on) { g.SmoothingMode = SmoothingMode.AntiAlias; using (var p = new Pen(Look.Amber, Look.S(2))) g.DrawLines(p, new[] { new Point(Look.S(13), h / 2), new Point(Look.S(17), h / 2 + Look.S(4)), new Point(Look.S(25), h / 2 - Look.S(5)) }); }
                TextRenderer.DrawText(g, e.Text, Look.Text(13), new Rectangle(Look.S(36), 0, e.Item.Width - Look.S(40), h), on ? Look.Amber : Look.Fore, Look.One);
            }
        }
    }

    // Words and buttons in a row, or in more than one where there is no room
    sealed class Bar : Sheet
    {
        public Action<string> Press; sealed class Word { public string S; public Color C; public bool Bold, Fills, Dot; public Rectangle At; public double Size = 13; public Font F => Size > 14 ? Look.Head(Size) : Look.Text(Size, Bold); } readonly List<object> items = new List<object>(); readonly List<Btn> spare = new List<Btn>(); const int pad = 7;
        public Bar(Color? back = null) { if (back.HasValue) BackColor = back.Value; }
        readonly List<object> next = new List<object>(); int used;
        public Bar Start() { next.Clear(); used = 0; sliding = false; return this; }
        public Bar Say(string s, Color? c = null, bool bold = false, bool fills = false, double size = 13) { if (s != "" || fills) next.Add(new Word { S = s, C = c ?? Look.Fore, Bold = bold, Fills = fills, Size = size }); return this; }
        public Bar Dot(Color c) { next.Add(new Word { S = "", C = c, Dot = true }); return this; }
        // ("#" is a word between the buttons, and "~" something that slides)
        Slide slide; bool sliding; public Action<string, int, bool> Slid;
        public Bar Buttons(object list)
        {
            foreach (var b in Made.List(list))
            {
                string act = Made.At(b, 0), words = Made.At(b, 1); if (act == "#") { if (words == "") Say("", null, false, true); else Say(words, Look.Mute); continue; }
                if (act == "~") { if (slide == null) { slide = new Slide { Slid = (k_, v, end) => Slid?.Invoke(k_, v, end) }; Controls.Add(slide); } slide.Set(words, int.Parse(Made.At(b, 2)), Made.At(b, 3)); sliding = true; next.Add(slide); continue; }
                if (used == spare.Count) { var n = new Btn(); n.Click += (s, _) => Press?.Invoke(((Btn)s).Do); spare.Add(n); Controls.Add(n); }
                var k = spare[used++]; k.Set(act, words, Made.At(b, 2), Made.At(b, 3)); next.Add(k);
            }
            return this;
        }
        public void Done() { items.Clear(); items.AddRange(next); for (int i = 0; i < spare.Count; i++) spare[i].Visible = i < used; if (slide != null) slide.Visible = sliding; Place(Width, true); Invalidate(); }
        // how far something has got, 0 to 1, as a bar along the bottom; below 0 there is none
        double level = -1; public double Level { get => level; set { if (level == value) return; bool was = level >= 0; level = value; if (was != value >= 0) Place(Width, true); Invalidate(); } }
        public Control Where(string act) => spare.Take(used).FirstOrDefault(b => b.Do == act);
        // puts everything in its place, and says how high that is
        public int Place(int width, bool really = false)
        {
            int p = Look.S(pad), gap = Look.S(6), h = Look.S(28), y = p, i = 0; if (items.Count == 0) return 0;
            while (i < items.Count)
            {
                // as many as go in this row
                int from = i, x = Look.S(10), fills = 0, room = width - Look.S(10);
                while (i < items.Count) { int w = WideOf(items[i], true); if (i > from && x + w > room) break; x += w + gap; if (items[i] is Word q && q.Fills) fills++; i++; }
                int left = Math.Max(0, room - x + gap); x = Look.S(10);
                for (int k = from; k < i; k++)
                {
                    int w = WideOf(items[k], true); if (items[k] is Word q && q.Fills && fills > 0) { w += left; left = 0; fills = 0; }
                    if (really) { if (items[k] is Control b) b.SetBounds(x, y, w, h); else ((Word)items[k]).At = new Rectangle(x, y, w, h); } x += w + gap;
                }
                y += h + gap;
            }
            return y - gap + p + (level >= 0 ? Look.S(13) : 0);
        }
        static int WideOf(object o, bool least) => o is Btn b ? b.Fit().Width : o is Slide s ? s.Fit().Width : o is Word w ? w.Dot ? Look.S(9) : w.Fills && least ? Math.Min(Look.S(170), Look.Wide(w.S, w.F)) : Look.Wide(w.S, w.F) : 0;
        protected override void OnResize(EventArgs e) { Place(Width, true); base.OnResize(e); }
        protected override void OnPaint(PaintEventArgs e)
        {
            e.Graphics.Clear(BackColor); e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
            foreach (var o in items) if (o is Word w) { if (w.Dot) { using (var b = new SolidBrush(w.C)) e.Graphics.FillEllipse(b, w.At.X, w.At.Y + w.At.Height / 2 - Look.S(4), Look.S(8), Look.S(8)); } else TextRenderer.DrawText(e.Graphics, w.S, w.F, w.At, w.C, Look.One | TextFormatFlags.EndEllipsis); }
            if (level < 0) return; int h = Look.S(7), wide = Width - Look.S(20); var r = new Rectangle(Look.S(10), Height - h - Look.S(10), wide, h); if (wide < h * 2) return;
            using (var p = Look.Round(r, h / 2)) using (var b = new SolidBrush(Look.Line)) e.Graphics.FillPath(b, p);
            r.Width = (int)(wide * Math.Min(1, level)); if (r.Width >= h) using (var p = Look.Round(r, h / 2)) using (var b = new SolidBrush(Look.Blue)) e.Graphics.FillPath(b, p);
        }
    }

    // Lines of words, one below the other, which can be scrolled; in boxes side by side where there are several
    sealed class Lines : Sheet
    {
        public Action<string> Press; readonly VScrollBar bar = new VScrollBar { Dock = DockStyle.Right, Visible = false }; List<object> lines = new List<object>(); List<object> boxes; object top; int high; readonly List<(Rectangle, string)> spots = new List<(Rectangle, string)>();
        public int Margin_ = 10;
        public Lines() { Controls.Add(bar); Look.Scrolls(bar); bar.Scroll += (_, __) => Invalidate(); SetStyle(ControlStyles.Selectable, true); }
        public void Set(object l, bool fromTop = false) { lines = Made.List(l); boxes = null; Measure(fromTop); }
        public void Review(object r) { top = r; boxes = Made.List(Made.Of(r, "boxes")); Measure(true); }
        void Measure(bool fromTop)
        {
            using (var g = CreateGraphics()) { high = Draw(g, false, 0); bool want = high > Height; if (want != bar.Visible) { bar.Visible = want; high = Draw(g, false, 0); } }
            bar.LargeChange = Math.Max(1, Height); bar.SmallChange = Look.S(30); bar.Maximum = Math.Max(0, high - 1); int most = Math.Max(0, high - Height); if (fromTop || bar.Value > most) bar.Value = fromTop ? 0 : most; Invalidate();
        }
        protected override void OnResize(EventArgs e) { base.OnResize(e); if (Width > 0 && Height > 0 && IsHandleCreated) Measure(false); }
        protected override void OnMouseWheel(MouseEventArgs e) { if (bar.Visible) { bar.Value = Math.Max(0, Math.Min(Math.Max(0, high - Height), bar.Value - Math.Sign(e.Delta) * Look.S(54))); Invalidate(); } }
        protected override void OnMouseDown(MouseEventArgs e) { Focus(); foreach (var (r, k) in spots) if (r.Contains(e.Location)) { Press?.Invoke(k); return; } base.OnMouseDown(e); }
        protected override void OnPaint(PaintEventArgs e) { e.Graphics.Clear(BackColor); spots.Clear(); Draw(e.Graphics, true, -(bar.Visible ? bar.Value : 0)); }
        int Draw(Graphics g, bool really, int y)
        {
            int start = y, m = Look.S(Margin_), w = Width - (bar.Visible ? bar.Width : 0) - 2 * m; if (w < 40) return 0; y += m;
            if (boxes == null) { foreach (var l in lines) y = Line(g, really, l, m, y, w); return y + m - start; }
            // how it went: what it came to, and then a box for each thing
            int wide = Math.Min(w, Look.S(920)), x0 = m + (w - wide) / 2, big = Look.S(74); double mood = Made.Num(top, "mood");
            if (really) { TextRenderer.DrawText(g, Json.Number(mood) + "%", Look.Head(36), new Rectangle(x0, y - Look.S(2), Look.S(104), Look.S(50)), mood < 45 ? Look.Bad : mood < 65 ? Look.Amber : Look.Good, Look.One); }
            int tx = x0 + Look.S(104), ty = y; foreach (var (t, f, c) in new[] { (Made.Text(top, "words"), Look.Head(20), Look.Fore), (Made.Text(top, "about"), Look.Text(13), Look.Mute), (Made.Text(top, "beside"), Look.Text(13), Look.Fore) }) if (t != "") ty = Say(g, really, t, f, c, tx, ty, wide - Look.S(104)) + Look.S(2);
            y = Math.Max(y + big, ty) + Look.S(10); int n = Math.Max(1, wide / Look.S(270)), gap = Look.S(10), cw = (wide - (n - 1) * gap) / n; var at = Enumerable.Repeat(y, n).ToArray();
            foreach (var b in boxes)
            {
                int c = Array.IndexOf(at, at.Min()), x = x0 + c * (cw + gap), yy = at[c], p = Look.S(11), end = Box(g, false, b, x + p, yy + p, cw - 2 * p) + p;
                if (really && end > 0 && yy < Height) { g.SmoothingMode = SmoothingMode.AntiAlias; using (var path = Look.Round(new Rectangle(x, yy, cw - 1, end - yy), Look.S(9))) using (var f = new SolidBrush(Look.Card)) using (var q = new Pen(Look.Line)) { g.FillPath(f, path); g.DrawPath(q, path); } Box(g, true, b, x + p, yy + p, cw - 2 * p); }
                at[c] = end + gap;
            }
            return at.Max() + m - start;
        }
        int Box(Graphics g, bool really, object b, int x, int y, int w) { y = Say(g, really, Made.Text(b, "title"), Look.Text(13, true), Look.Amber, x, y, w) + Look.S(5); foreach (var l in Made.List(Made.Of(b, "lines"))) y = Line(g, really, l, x, y, w); return y; }
        int Say(Graphics g, bool really, string s, Font f, Color c, int x, int y, int w)
        {
            int h = TextRenderer.MeasureText(g, s, f, new Size(w, 99999), Look.Wrap).Height; if (really && y + h > 0 && y < Height) TextRenderer.DrawText(g, s, f, new Rectangle(x, y, w, h + 2), c, Look.Wrap); return y + h;
        }
        int Line(Graphics g, bool really, object l, int x, int y, int w)
        {
            string k = Made.At(l, 0), s = Made.At(l, 1); int gap = Look.S(3);
            switch (k)
            {
                case "h": return Say(g, really, s, Look.Head(16), Look.Fore, x, y, w) + gap;
                case "m": return Say(g, really, s, Look.Text(13), Look.Mute, x, y, w) + gap;
                case "b": return Say(g, really, s, Look.Text(13, true), Look.Fore, x, y, w) + gap;
                case "t": return Say(g, really, s, Look.Text(13), Look.Amber, x, y, w) + gap;
                case "+": { int e = Say(g, really, s, Look.Text(13), Look.Blue, x, y + gap, w); if (really) spots.Add((new Rectangle(x, y, w, e - y), "diary")); return e + gap; }
                case "%": { double v = double.Parse(s, System.Globalization.CultureInfo.InvariantCulture); int h = Look.S(5); if (really) { using (var b = new SolidBrush(Look.Line)) g.FillRectangle(b, x, y + gap, w, h); using (var b = new SolidBrush(v < 45 ? Look.Bad : v < 65 ? Look.Amber : Look.Good)) g.FillRectangle(b, x, y + gap, (int)(w * v / 100), h); } return y + h + 3 * gap; }
                case "k": { var v = Made.At(l, 2); int vw = Look.Wide(v, Look.Text(13, true)), e = Say(g, really, s, Look.Text(13), Look.Mute, x, y, w - vw - Look.S(8)); if (really) TextRenderer.DrawText(g, v, Look.Text(13, true), new Point(x + w - vw, y), Look.Fore, TextFormatFlags.NoPrefix | TextFormatFlags.NoPadding); return e + gap; }
                case "p": return Say(g, really, s, Look.Text(13), Look.Fore, x, y, w) + gap;
                // the log: when, what, and what kind of thing it is
                default: { int t = Look.S(44); var c = Made.At(l, 2); int e = Say(g, really, s, Look.Text(13, c == "mark"), c == "mark" ? Look.Amber : c == "pa" ? Look.Blue : Look.Fore, x + t, y, w - t); if (really && y < Height && e > 0) TextRenderer.DrawText(g, k, Look.Text(13), new Point(x, y), Look.Mute, TextFormatFlags.NoPrefix | TextFormatFlags.NoPadding); return e + gap; }
            }
        }
    }

    // where the cabin is drawn: by the graphics card, and by nothing else
    sealed class Scene : Control
    {
        public Action Uncovered; public Scene() { SetStyle(ControlStyles.Opaque | ControlStyles.UserPaint | ControlStyles.AllPaintingInWmPaint | ControlStyles.Selectable, true); TabStop = true; AccessibleName = "The cabin from above. Drag to move, scroll to zoom, click a person"; }
        protected override void OnPaint(PaintEventArgs e) => Uncovered?.Invoke();
        protected override bool IsInputKey(Keys k) => k == Keys.Left || k == Keys.Right || k == Keys.Up || k == Keys.Down || base.IsInputKey(k);
    }

    // somewhere to type, with what it is for in it until something is typed
    sealed class Field : TextBox
    {
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr SendMessage(IntPtr w, int m, IntPtr a, string s);
        readonly string cue; public bool Setting;
        public Field(string cue) { this.cue = cue; BorderStyle = BorderStyle.FixedSingle; BackColor = Look.Card2; ForeColor = Look.Fore; Font = Look.Text(14); AccessibleName = cue; }
        protected override void OnHandleCreated(EventArgs e) { base.OnHandleCreated(e); SendMessage(Handle, 0x1501, (IntPtr)1, cue); }
        // (all of it is chosen as one comes to it, so that typing takes its place)
        bool fresh; protected override void OnEnter(EventArgs e) { base.OnEnter(e); fresh = true; SelectAll(); }
        protected override void OnMouseUp(MouseEventArgs e) { base.OnMouseUp(e); if (fresh && SelectionLength == 0) SelectAll(); fresh = false; }
        protected override bool ProcessCmdKey(ref Message m, Keys k) { if (k == (Keys.Control | Keys.A)) { SelectAll(); return true; } return base.ProcessCmdKey(ref m, k); }
        public void Put(string s) { if (Text == s) return; Setting = true; Text = s; Setting = false; }
    }
    sealed class Pick : ComboBox
    {
        public readonly List<string> Keys_ = new List<string>(); public bool Setting; string was = "";
        public Pick() { DropDownStyle = ComboBoxStyle.DropDownList; FlatStyle = FlatStyle.Flat; BackColor = Look.Card2; ForeColor = Look.Fore; Font = Look.Text(14); DrawMode = DrawMode.OwnerDrawFixed; MaxDropDownItems = 16; Look.Scrolls(this); }
        public void Put(object list)
        {
            var l = Made.List(list); var s = string.Join("|", l.Select(x => Made.At(x, 0) + Made.At(x, 1))); Setting = true;
            if (s != was) { was = s; Keys_.Clear(); Items.Clear(); foreach (var x in l) { Keys_.Add(Made.At(x, 0)); Items.Add(Made.At(x, 1)); } }
            int on = l.FindIndex(x => Made.At(x, 2) == "1"); if (on >= 0 && SelectedIndex != on) SelectedIndex = on; Setting = false;
        }
        protected override void OnDrawItem(DrawItemEventArgs e)
        {
            if (e.Index < 0) return; bool on = (e.State & DrawItemState.Selected) != 0 && (e.State & DrawItemState.ComboBoxEdit) == 0; using (var b = new SolidBrush(on ? Look.Blue : Look.Card2)) e.Graphics.FillRectangle(b, e.Bounds);
            TextRenderer.DrawText(e.Graphics, Items[e.Index].ToString(), Font, new Rectangle(e.Bounds.X + Look.S(4), e.Bounds.Y, e.Bounds.Width, e.Bounds.Height), on ? Look.On : Look.Fore, Look.One);
        }
    }
    sealed class Tick : Sheet
    {
        bool on; public Action<bool> Changed; public bool On { get => on; set { if (on == value) return; on = value; Invalidate(); } }
        public Tick(string words) { Text = words; SetStyle(ControlStyles.Selectable, true); TabStop = true; AccessibleRole = AccessibleRole.CheckButton; AccessibleName = words; }
        public Size Fit() => new Size(Look.Wide(Text, Look.Text(13)) + Look.S(30), Look.S(26));
        void Turn() { On = !On; Changed?.Invoke(On); }
        protected override void OnMouseDown(MouseEventArgs e) { Focus(); Turn(); base.OnMouseDown(e); } protected override void OnKeyDown(KeyEventArgs e) { if (e.KeyCode == Keys.Space) Turn(); base.OnKeyDown(e); }
        protected override void OnGotFocus(EventArgs e) { Invalidate(); base.OnGotFocus(e); } protected override void OnLostFocus(EventArgs e) { Invalidate(); base.OnLostFocus(e); }
        protected override void OnPaint(PaintEventArgs e)
        {
            var g = e.Graphics; g.Clear(Parent.BackColor); g.SmoothingMode = SmoothingMode.AntiAlias; int s = Look.S(17), y = (Height - s) / 2;
            using (var p = Look.Round(new Rectangle(1, y, s, s), Look.S(4))) using (var b = new SolidBrush(on ? Look.Blue : Look.Card2)) using (var q = new Pen(Focused && ShowFocusCues ? Look.Fore : on ? Look.Blue : Look.Mute)) { g.FillPath(b, p); g.DrawPath(q, p); }
            if (on) using (var q = new Pen(Look.On, Look.S(2))) g.DrawLines(q, new[] { new PointF(1 + s * .24f, y + s * .52f), new PointF(1 + s * .43f, y + s * .72f), new PointF(1 + s * .78f, y + s * .3f) });
            TextRenderer.DrawText(g, Text, Look.Text(13), new Rectangle(s + Look.S(8), 0, Width, Height), Look.Fore, Look.One);
        }
    }
    // a cabin to choose, with a small plan of it
    sealed class CabinCard : Sheet
    {
        static readonly Color[] Kinds = { Color.FromArgb(224, 190, 120), Look.Blue, Look.Blue, Color.FromArgb(196, 140, 214), Color.FromArgb(104, 178, 140) };
        object o; public string Key => Made.Text(o, "k"); bool On => Made.Num(o, "on") == 1; public Action<string> Chosen;
        public CabinCard() { SetStyle(ControlStyles.Selectable, true); TabStop = true; AccessibleRole = AccessibleRole.RadioButton; BackColor = Look.Card; }
        public void Set(object cabin) { o = cabin; AccessibleName = Made.Text(o, "name") + ", " + Made.Text(o, "seats") + " seats"; Invalidate(); }
        protected override void OnMouseDown(MouseEventArgs e) { Focus(); Chosen?.Invoke(Key); } protected override void OnKeyDown(KeyEventArgs e) { if (e.KeyCode == Keys.Space || e.KeyCode == Keys.Enter) Chosen?.Invoke(Key); base.OnKeyDown(e); }
        protected override void OnGotFocus(EventArgs e) { Invalidate(); base.OnGotFocus(e); } protected override void OnLostFocus(EventArgs e) { Invalidate(); base.OnLostFocus(e); }
        protected override void OnPaint(PaintEventArgs e)
        {
            var g = e.Graphics; g.Clear(Parent.BackColor); if (o == null) return; g.SmoothingMode = SmoothingMode.AntiAlias; int p = Look.S(10);
            using (var path = Look.Round(new Rectangle(0, 0, Width - 1, Height - 1), Look.S(9))) using (var b = new SolidBrush(On ? Look.Card2 : Look.Card)) using (var q = new Pen(On ? Look.Amber : Focused ? Look.Fore : Look.Line, On ? 2 : 1)) { g.FillPath(b, path); g.DrawPath(q, path); }
            var seats = Made.Text(o, "seats") + " seats"; int sw = Look.Wide(seats, Look.Text(13)); TextRenderer.DrawText(g, Made.Text(o, "name"), Look.Text(13, true), new Rectangle(p, Look.S(7), Width - sw - 3 * p, Look.S(20)), Look.Fore, Look.One | TextFormatFlags.EndEllipsis); TextRenderer.DrawText(g, seats, Look.Text(13), new Rectangle(Width - sw - p, Look.S(7), sw + 4, Look.S(20)), Look.Mute, Look.One);
            // the outline, and every seat in the colour of its class
            var l = Made.Of(o, "plan"); double x0 = Made.Num(l, "x0"), x1 = Made.Num(l, "x1"), W = Made.Num(l, "W"), nose = Made.Num(l, "nose"), tail = Made.Num(l, "tail"); int top = Look.S(32), high = Height - top - Look.S(28); double k = Math.Min((Width - 2 * p) / (x1 - x0), high / (W + 28)), ox = (Width - (x1 - x0) * k) / 2 - x0 * k, oy = top + (high - W * k) / 2;
            PointF P(double x, double y) => new PointF((float)(ox + x * k), (float)(oy + y * k));
            using (var h = new GraphicsPath())
            {
                h.AddBezier(P(x0, W / 2), P(x0 + nose * .18, W * .12), P(x0 + nose * .6, 0), P(x0 + nose, 0)); h.AddLine(P(x0 + nose, 0), P(tail, 0)); h.AddBezier(P(tail, 0), P(tail + (x1 - tail) * .5, 0), P(x1 - 60, W * .36), P(x1, W * .42)); h.AddLine(P(x1, W * .42), P(x1, W * .58)); h.AddBezier(P(x1, W * .58), P(x1 - 60, W * .64), P(tail + (x1 - tail) * .5, W), P(tail, W)); h.AddLine(P(tail, W), P(x0 + nose, W)); h.AddBezier(P(x0 + nose, W), P(x0 + nose * .6, W), P(x0 + nose * .18, W * .88), P(x0, W / 2)); h.CloseFigure();
                using (var b = new SolidBrush(Look.Back)) using (var q = new Pen(Color.FromArgb(90, 104, 126))) { g.FillPath(b, h); g.DrawPath(q, h); }
            }
            int c = 0; foreach (var list in Made.List(Made.Of(l, "seats"))) { var s = Made.List(list); using (var b = new SolidBrush(Kinds[Math.Min(c, 4)])) for (int i = 0; i + 1 < s.Count; i += 2) { var a = P((double)s[i] - 24, (double)s[i + 1] - 17); g.FillRectangle(b, a.X, a.Y, Math.Max(1.5f, (float)(46 * k)), Math.Max(1.2f, (float)(34 * k))); } c++; }
            var names = Made.List(Made.Of(o, "classes")); bool tight = names.Sum(n => Look.Wide(Made.At(n, 1), Look.Text(12)) + Look.S(24)) > Width - 2 * p; int x = p; foreach (var n in names) { int i = (int)double.Parse(Made.At(n, 0)); var t = Made.At(n, 1); if (tight) t = t.Replace("Premium Economy", "Premium").Replace("World Traveller Plus", "WT Plus").Replace("World Traveller", "WT"); int y = Height - Look.S(24); using (var b = new SolidBrush(Kinds[Math.Min(i, 4)])) g.FillRectangle(b, x, y + Look.S(5), Look.S(8), Look.S(8)); TextRenderer.DrawText(g, t, Look.Text(12), new Rectangle(x + Look.S(12), y, Width - x - Look.S(12), Look.S(18)), Look.Mute, Look.One | TextFormatFlags.EndEllipsis); x += Look.Wide(t, Look.Text(12)) + Look.S(24); if (x > Width - p) break; }
        }
    }
}
