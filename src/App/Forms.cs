using System;
using System.Collections.Generic;
using System.Drawing;
using System.Linq;
using System.Windows.Forms;

namespace LiveCabin
{
    // the airports that fit what is being typed, below where it is typed
    sealed class Found : ListBox
    {
        readonly List<string> codes = new List<string>(); Field of; public Action<Field, string> Chosen;
        public Found() { Visible = false; BorderStyle = BorderStyle.FixedSingle; BackColor = Look.Card; ForeColor = Look.Fore; IntegralHeight = false; TabStop = false; SetStyle(ControlStyles.Selectable, false); MouseMove += (_, e) => { int i = IndexFromPoint(e.Location); if (i >= 0) SelectedIndex = i; }; MouseDown += (_, e) => { int i = IndexFromPoint(e.Location); if (i >= 0) Take(i); }; }
        void Take(int i) { var f = of; var c = codes[i]; Close(); Chosen?.Invoke(f, c); }
        public void Close() { Visible = false; of = null; }
        public void Open(Field f, List<object> list)
        {
            if (list.Count == 0) { Close(); return; }
            of = f; Font = Look.Text(13); ItemHeight = Look.S(22); codes.Clear(); Items.Clear(); foreach (var x in list) { codes.Add(Made.At(x, 0)); Items.Add(Made.At(x, 1)); }
            var at = Parent.PointToClient(f.Parent.PointToScreen(new Point(f.Left, f.Bottom))); SetBounds(at.X, at.Y, Math.Max(f.Width, Look.S(300)), Font.Height * list.Count + Look.S(8)); BringToFront(); Visible = true;
        }
        // whether the key was for the list
        public bool Key(Keys k)
        {
            if (!Visible) return false; if (k == Keys.Escape) { Close(); return true; } if (k == Keys.Down || k == Keys.Up) { SelectedIndex = Math.Max(0, Math.Min(Items.Count - 1, SelectedIndex + (k == Keys.Down ? 1 : -1))); return true; }
            if (k == Keys.Enter && SelectedIndex >= 0) { Take(SelectedIndex); return true; } return false;
        }
    }

    // What the flight is, before it begins
    sealed class SetupPage : Sheet
    {
        readonly Field sb = new Field("SimBrief username or Pilot ID"), dep = new Field("ICAO code or city"), arr = new Field("ICAO code or city"), number = new Field("Optional"), pax = new Field(""), bags = new Field("Worked out for you"), cargo = new Field("");
        readonly Pick craft = new Pick(), service = new Pick(), load = new Pick(); readonly Tick both = new Tick("Use the aft door too"), quick = new Tick("Quick boarding and loading"); readonly SwitchCard smoking = new SwitchCard();
        readonly Btn plan = new Btn("sbgo", "Fill in from SimBrief"), open = new Btn("open", "Open the cabin", "p"), demo = new Btn("demo", "Try a demo flight"), last = new Btn("review", "Your last flight");
        // (what scrolls, and what stays at the bottom)
        readonly Sheet body = new Sheet(), foot = new Sheet { BackColor = Look.Card }, edge = new Sheet { BackColor = Look.Line }; readonly Slim bar = new Slim();
        readonly List<CabinCard> cards = new List<CabinCard>(); readonly Dictionary<Control, Label> names = new Dictionary<Control, Label>(); readonly Label depHint = L(12), arrHint = L(12), length = L(13); readonly Found found; readonly Action<string, string> set; readonly Func<string, List<object>> find; double filled = -1;
        static Label L(double size, bool bold = false) => new Label { AutoSize = false, Font = Look.Text(size, bold), ForeColor = bold ? Look.Fore : Look.Mute, UseMnemonic = false };
        public SetupPage(Found found, Action<string> press, Action<string, string> set, Func<string, List<object>> find)
        {
            this.found = found; this.set = set; this.find = find; BackColor = Look.Back; Controls.Add(edge); Controls.Add(foot); Controls.Add(bar); Controls.Add(body); bar.Scrolled = () => { found.Close(); body.Top = -bar.Value; }; body.Controls.Add(depHint); body.Controls.Add(arrHint); foot.Controls.Add(length); length.TextAlign = ContentAlignment.MiddleLeft; length.AutoEllipsis = true; length.BackColor = Look.Card;
            void Named(Control c, string n) { var l = L(12.5); l.Text = n; names[c] = l; body.Controls.Add(l); body.Controls.Add(c); if (c is Field f) f.Named(n); else c.AccessibleName = n; c.Enter += (_, __) => Show(c); }
            Named(sb, "SimBrief"); body.Controls.Add(plan); Named(dep, "From"); Named(arr, "To"); Named(number, "Flight number"); Named(pax, "Passengers"); Named(craft, "Aircraft"); Named(service, "Type of airline"); Named(bags, "Checked bags"); Named(cargo, "Cargo, kg"); Named(load, "Hold");
            foreach (var t in new Control[] { smoking, both, quick }) { body.Controls.Add(t); t.Enter += (_, __) => Show(t); } both.Changed = on => set("both", on ? "1" : ""); smoking.Changed = on => set("smoking", on ? "1" : ""); quick.Changed = on => set("quick", on ? "1" : "");
            foreach (var b in new[] { open, demo, last }) foot.Controls.Add(b); foreach (var b in new[] { plan, open, demo, last }) b.Click += (s, _) => { Commit(); press(((Btn)s).Do); };
            foreach (var (f, k) in new[] { (sb, "sb"), (dep, "dep"), (arr, "arr"), (number, "number"), (bags, "bags"), (cargo, "cargo"), (pax, "pax") })
            {
                bool place = k == "dep" || k == "arr"; if (place || k == "sb") f.TextChanged += (_, __) => { if (f.Setting) return; set(k, f.Text); if (place) found.Open(f, find(k)); }; else f.Leave += (_, __) => set(k, f.Text);
                if (place) f.Leave += (_, __) => BeginInvoke((Action)found.Close); f.KeyDown += (_, e) => { if (found.Key(e.KeyCode)) { e.Handled = e.SuppressKeyPress = true; } else if (e.KeyCode == Keys.Enter) { e.SuppressKeyPress = true; Commit(); press(k == "sb" ? "sbgo" : "open"); } };
            }
            foreach (var (p, k) in new[] { (craft, "craft"), (service, "service"), (load, "load") }) p.Chosen = v => { Commit(); set(k, v); };
            found.Chosen += (f, c) => { if (f == dep || f == arr) { f.Put(c); set(f == dep ? "dep" : "arr", c); } };
        }
        // whatever is in the boxes, before it is used
        void Commit() { set("number", number.Text); set("pax", pax.Text); set("bags", bags.Text); set("cargo", cargo.Text); }
        public void Set(object m)
        {
            bool again = Made.Num(m, "filled") != filled; filled = Made.Num(m, "filled"); void T(Field f, string k) { if (again || !f.Focused) f.Put(Made.Text(m, k)); }
            T(sb, "sb"); T(dep, "dep"); T(arr, "arr"); T(number, "number"); T(pax, "pax"); T(bags, "bags"); T(cargo, "cargo"); depHint.Text = Made.Text(m, "depHint"); arrHint.Text = Made.Text(m, "arrHint"); length.Text = Made.Text(m, "length"); length.ForeColor = Made.Num(m, "bad") == 1 ? Look.Bad : Look.Mute;
            craft.Put(Made.Of(m, "crafts")); service.Put(Made.Of(m, "services")); var loads = Made.List(Made.Of(m, "loads")); load.Put(loads); load.Visible = names[load].Visible = loads.Count > 0;
            var b = Made.Text(m, "both"); both.Visible = b != ""; if (b != "") both.Text = b; both.On = Made.Num(m, "bothOn") == 1; var re = Made.List(Made.Of(m, "retro")); smoking.Set(Made.Str(re[0]), Made.Str(re[1])); smoking.Visible = Made.Num(m, "smoking") > 0; smoking.On = Made.Num(m, "smoking") == 2; quick.On = Made.Num(m, "quick") == 1; last.Visible = Made.Num(m, "last") == 1;
            var c = Made.List(Made.Of(m, "cabins")); while (cards.Count < c.Count) { var n = new CabinCard { Chosen = k => { Commit(); set("layout", k); } }; cards.Add(n); body.Controls.Add(n); } for (int i = 0; i < cards.Count; i++) { cards[i].Visible = i < c.Count; if (i < c.Count) cards[i].Set(c[i]); }
            count = c.Count; PerformLayout();
        }
        int count;
        protected override void OnLayout(LayoutEventArgs e)
        {
            base.OnLayout(e); if (count == 0 || ClientSize.Width < 50) return; int S(double v) => Look.S(v); int fh = S(54), wide = ClientSize.Width, room = Math.Max(1, ClientSize.Height - fh - 1), w = Math.Min(S(760), wide - S(32)), x = Math.Max(S(16), (wide - w) / 2), half = (w - S(14)) / 2, y = S(14), x2 = x + half + S(14); bool two = w > S(430); if (!two) { half = w; x2 = x; }
            body.SuspendLayout(); const int H = 32; int pw = plan.Fit().Width; names[sb].SetBounds(x, y, w, S(18)); sb.SetBounds(x, y + S(20), w - pw - S(8), S(H)); plan.SetBounds(x + w - pw, y + S(20), pw, S(H)); y += S(66);
            int Put(Control c, int px, int py, int pwide, Label hint = null) { names[c].SetBounds(px, py, pwide, S(18)); c.SetBounds(px, py + S(20), pwide, S(H)); if (hint == null) return py + S(66); hint.SetBounds(px, py + S(55), pwide, S(17)); return py + S(80); }
            void Pair(Control a, Control b, Label ha = null, Label hb = null) { int y1 = Put(a, x, y, half, ha); y = two ? Math.Max(y1, Put(b, x2, y, half, hb)) : Put(b, x, y1, half, hb); }
            bool said = depHint.Text != "" || arrHint.Text != ""; depHint.Visible = arrHint.Visible = said; Pair(dep, arr, said ? depHint : null, said ? arrHint : null); Pair(number, pax); y = Put(craft, x, y, w) - S(4); int ch = S(116);
            for (int i = 0; i < count; i++) { int c = two ? i % 2 : 0; cards[i].SetBounds(c == 0 ? x : x2, y, half, ch); if (!two || c == 1 || i == count - 1) y += ch + S(12); }
            if (smoking.Visible) { int high = smoking.High(w); smoking.SetBounds(x, y, w, high); y += high + S(14); }
            y += S(2); y = Put(service, x, y, w); Pair(bags, cargo); if (load.Visible) y = Put(load, x, y, w); int tx = x; foreach (var t in new[] { both, quick }) { if (!t.Visible) continue; int tw = t.Fit().Width; if (tx > x && tx + tw > x + w) { tx = x; y += S(28); } t.SetBounds(tx, y, tw, S(26)); tx += tw + S(18); }
            y += S(42); int bw = S(12); bar.SetBounds(wide - bw - 1, 0, bw, room); bar.Visible = y > room; bar.Fit(y, room); body.SetBounds(0, -bar.Value, wide - (bar.Visible ? bw + 1 : 0), y); body.ResumeLayout(false);
            // what begins it is always there, and how long the flight is beside it
            edge.SetBounds(0, room, wide, 1); foot.SetBounds(0, room + 1, wide, fh); int rx = x + w; foreach (var b in new[] { open, demo, last }) { if (!b.Visible) continue; int n = b.Fit().Width + (b == open ? S(16) : 0); rx -= n; bool fits = rx >= S(8); b.SetBounds(fits ? rx : -n, S(11), n, S(H)); rx -= S(8); } length.SetBounds(x, S(11), Math.Max(0, rx - x - S(6)), S(H));
        }
        // (what is not shown yet says that none of it is)
        protected override void OnVisibleChanged(EventArgs e) { base.OnVisibleChanged(e); if (Visible) PerformLayout(); }
        // whatever one comes to with the keyboard is brought into view
        void Show(Control c) { int m = Look.S(40); if (c.Top - m < bar.Value) bar.Go(c.Top - m); else if (c.Bottom + m > bar.Value + bar.Page) bar.Go(c.Bottom + m - bar.Page); }
        protected override void OnMouseWheel(MouseEventArgs e) { bar.By(-e.Delta / 120.0 * Look.S(90)); base.OnMouseWheel(e); }
    }

    // The next flight of a turnaround, or where to divert to: a row above the cabin
    sealed class NextForm : Sheet
    {
        readonly Field sb = new Field("SimBrief username or Pilot ID"), arr = new Field("ICAO code or city"), number = new Field("Optional"), pax = new Field(""), bags = new Field("Worked out"), cargo = new Field(""); readonly Btn plan = new Btn("sbgo", "Import from SimBrief", "p"), ok = new Btn("confirm", "Confirm"), stay = new Btn("stay", "Cancel"), change = new Btn("change", "Change");
        readonly (Field, string, string, int)[] all; string kind = "", title = "", hint = "", note = ""; bool bad; double filled = -1; readonly Dictionary<Field, Rectangle> named = new Dictionary<Field, Rectangle>(); Rectangle titleAt, hintAt;
        public NextForm(Found found, Action<string> press, Action<string, string> set, Func<string, List<object>> find)
        {
            BackColor = Look.Card; all = new[] { (arr, "arr", "To", 130), (number, "number", "Flight number", 110), (pax, "pax", "Passengers", 90), (bags, "bags", "Checked bags", 100), (cargo, "cargo", "Cargo, kg", 90) }; Controls.Add(sb); foreach (var (f, k, n, _) in all) { Controls.Add(f); f.Named(n); }
            void Commit() { if (kind == "form") foreach (var (f, k, _, __) in all) if (k != "arr") set(k, f.Text); }
            foreach (var b in new[] { plan, ok, stay, change }) { Controls.Add(b); b.Click += (s, _) => { Commit(); press(((Btn)s).Do); }; }
            sb.TextChanged += (_, __) => { if (!sb.Setting) set("sb", sb.Text); }; sb.KeyDown += (_, e) => { if (e.KeyCode == Keys.Enter) { e.SuppressKeyPress = true; Commit(); press("sbgo"); } };
            arr.TextChanged += (_, __) => { if (arr.Setting) return; set("arr", arr.Text); found.Open(arr, find("arr")); }; arr.Leave += (_, __) => BeginInvoke((Action)found.Close);
            foreach (var (f, k, _, __) in all) f.KeyDown += (s, e) => { if (found.Key(e.KeyCode)) e.Handled = e.SuppressKeyPress = true; else if (e.KeyCode == Keys.Enter) { e.SuppressKeyPress = true; Commit(); press(kind == "divert" ? "tell" : "confirm"); } };
            found.Chosen += (f, c) => { if (f == arr) { arr.Put(c); set("arr", c); } };
        }
        public void Set(object m)
        {
            string was = kind; kind = Made.Text(m, "kind"); bool again = was != kind || Made.Num(m, "filled") != filled; filled = Made.Num(m, "filled"); title = kind == "divert" ? "Divert to" : kind == "form" ? Made.Text(m, "title") : Made.Text(m, "words"); hint = Made.Text(m, "hint"); note = Made.Text(m, "note"); bad = Made.Num(m, "bad") == 1;
            foreach (var (f, k, _, __) in all) { f.Visible = kind == "form" || kind == "divert" && k == "arr"; if (again || !f.Focused) f.Put(Made.Text(m, k)); } sb.Visible = plan.Visible = kind == "form"; if (again || !sb.Focused) sb.Put(Made.Text(m, "sb"));
            ok.Visible = kind != "set"; ok.Set(kind == "divert" ? "tell" : "confirm", kind == "divert" ? "Tell the cabin" : "Confirm", "p", ""); stay.Visible = kind == "divert"; change.Visible = kind == "set"; if (kind == "set") change.Set("change", Made.Text(m, "button"), title.StartsWith("No") ? "p" : "", "");
            Place(Width, true); Invalidate(); if (kind == "divert" && was != "divert") arr.Focus();
        }
        public int Place(int w, bool really)
        {
            int S(double v) => Look.S(v); int x = S(10), y = S(8); void At(Control c, int px, int py, int pw, int h = 28) { if (really) c.SetBounds(px, py, pw, S(h)); } named.Clear(); int tw = Look.Wide(title, Look.Text(13, true)) + S(4);
            if (kind == "set") { int cw = change.Fit().Width; At(change, w - cw - S(10), y, cw); titleAt = new Rectangle(x, y, w - cw - S(30), S(28)); hintAt = Rectangle.Empty; return S(44); }
            titleAt = new Rectangle(x, y, tw, S(28));
            if (kind == "form") { int pw = plan.Fit().Width, sx = x + tw + S(8), sw = Math.Min(S(240), w - sx - pw - S(18)); if (sw < S(100)) { y += S(32); sx = x; sw = w - pw - S(28); } At(sb, sx, y, sw); At(plan, sx + sw + S(6), y, pw); y += S(36); } else x += tw + S(8);
            int top = kind == "form" ? S(17) : 0, left = S(10); foreach (var (f, k, n, wide) in all) { if (kind != "form" && k != "arr") continue; int fw = S(wide); if (x > left && x + fw > w - S(10)) { x = left; y += S(34) + top; } if (top > 0) named[f] = new Rectangle(x, y, fw, top); At(f, x, y + top, fw); x += fw + S(8); }
            foreach (var b in new[] { ok, stay }) { if (!(b == ok || kind == "divert")) continue; int bw = b.Fit().Width; if (x + bw > w - S(10)) { x = left; y += S(34) + top; } At(b, x, y + top, bw); x += bw + S(6); }
            y += S(32) + top; hintAt = new Rectangle(left, y, w - S(20), S(18)); return y + S(22);
        }
        protected override void OnResize(EventArgs e) { Place(Width, true); base.OnResize(e); }
        protected override void OnPaint(PaintEventArgs e)
        {
            var g = e.Graphics; g.Clear(BackColor); TextRenderer.DrawText(g, title, Look.Text(13, true), titleAt, Look.Fore, Look.One | TextFormatFlags.EndEllipsis); if (note != "") TextRenderer.DrawText(g, note, Look.Text(13), new Rectangle(titleAt.X + Look.Wide(title, Look.Text(13, true)) + Look.S(10), titleAt.Y, Math.Max(0, titleAt.Width - Look.Wide(title, Look.Text(13, true)) - Look.S(10)), titleAt.Height), Look.Mute, Look.One | TextFormatFlags.EndEllipsis);
            foreach (var (f, _, n, __) in all) if (named.TryGetValue(f, out var r)) TextRenderer.DrawText(g, n, Look.Text(12), r, Look.Mute, Look.One); if (hintAt != Rectangle.Empty) TextRenderer.DrawText(g, hint, Look.Text(12.5), hintAt, bad ? Look.Bad : Look.Mute, Look.One | TextFormatFlags.EndEllipsis);
        }
    }
}
