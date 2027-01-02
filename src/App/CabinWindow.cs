using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Net.Http;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading.Tasks;
using System.Windows.Forms;
using LiveCabin.Core;
using LiveCabin.Native;

namespace LiveCabin
{
    // The window: small, above X-Plane if wanted, and where it was left. The cabin itself is worked out by web/js, run by Engine, and drawn by Painter
    sealed class CabinWindow : Form
    {
        [DllImport("user32.dll")] static extern uint MsgWaitForMultipleObjects(uint n, IntPtr[] h, bool all, uint ms, uint mask);
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern IntPtr CreateWaitableTimerExW(IntPtr security, string name, uint flags, uint access); [DllImport("kernel32.dll")] static extern bool SetWaitableTimer(IntPtr timer, ref long due, int period, IntPtr done, IntPtr arg, bool resume);
        [DllImport("gdi32.dll", CharSet = CharSet.Unicode)] static extern IntPtr CreateDC(string driver, string device, string output, IntPtr mode); [DllImport("gdi32.dll")] static extern int GetDeviceCaps(IntPtr dc, int what); [DllImport("gdi32.dll")] static extern bool DeleteDC(IntPtr dc);
        readonly Engine js; readonly Painter painter; readonly unsafe float* list; readonly Link link; readonly Updates updates = new Updates(); readonly Voice voice = new Voice(); Release found; bool busy;
        readonly Stopwatch clock = Stopwatch.StartNew(); readonly string place = Path.Combine(Program.Folder, "window.txt"), prefs = Path.Combine(Program.Folder, "settings.json");
        readonly Bar head = new Bar(), update = new Bar(Look.Card), act = new Bar(), tools = new Bar(); readonly Sheet edge = new Sheet { BackColor = Look.Line }, edge2 = new Sheet { BackColor = Look.Line }; readonly Bar reviewBar = new Bar(); readonly Lines review = new Lines(), who = new Lines { BackColor = Look.Card }, log = new Lines(); readonly Btn unpick = new Btn("unpick", "×"); readonly Facts facts = new Facts(); readonly Scene scene = new Scene(); readonly Found finds = new Found(); readonly SetupPage setup; readonly NextForm next;
        string page = ""; bool front, away, repaint = true, turning; bool closing; double moved, due, ticked, looked, stated, tidied; static readonly CultureInfo I = CultureInfo.InvariantCulture; static readonly HttpClient web = new HttpClient { Timeout = TimeSpan.FromSeconds(15) };

        public unsafe CabinWindow(Link link)
        {
            this.link = link; Text = "Live Cabin"; BackColor = Look.Back; ForeColor = Look.Fore; AutoScaleMode = AutoScaleMode.None; KeyPreview = true; Look.Scale = Look.Dpi(Handle); Look.Dark(Handle);
            MinimumSize = new Size(Look.S(400), Look.S(300)); ClientSize = new Size(Look.S(1010), Look.S(660)); var wa = Screen.FromHandle(Handle).WorkingArea; StartPosition = FormStartPosition.Manual; Location = new Point(wa.X + Math.Max(0, (wa.Width - Width) / 2), wa.Y + Math.Max(0, (wa.Height - Height) / 2));
            using (var icon = Program.Open("livecabin.ico")) if (icon != null) Icon = new Icon(icon);
            js = new Engine(Program.EngineFile()); js.String(Program.Text("app.js") + ";0"); list = js.Buffer("app.buffer()", out _); painter = new Painter(scene.Handle, js.String("app.styles()"), js.String("app.defs()"));
            setup = new SetupPage(finds, Press, Set, k => Made.List(Json.Parse(js.String("app.found(" + Engine.Quote(k) + ")")))); next = new NextForm(finds, Press, Set, k => Made.List(Json.Parse(js.String("app.found(" + Engine.Quote(k) + ")"))));
            foreach (var c in new Control[] { finds, head, update, setup, reviewBar, review, next, act, scene, tools, facts, edge, edge2, unpick, who, log }) Controls.Add(c);
            foreach (var b in new[] { head, update, act, tools, reviewBar }) b.Press = Press; head.Slid = (k, n, end) => { voice.Loud = n / 100.0; if (end) Set(k, n.ToString(I)); }; voice.Word = s => { if (IsDisposed || Disposing) return; js.String($"app.voice({Engine.Quote(s)});''"); Take(); }; who.Press = log.Press = Press; unpick.Click += (_, __) => Press("unpick");
            reviewBar.Start().Say("How the flight went", Look.Fore, true, true, 15).Buttons(new List<object> { new List<object> { "reviewed", "Close", "p" } }).Done();
            Mouse(); scene.Uncovered = () => repaint = true;
            Restore(); string Read(string f) { try { return Engine.Quote(File.ReadAllText(f)); } catch (Exception) { return "null"; } }
            var saved = Read(prefs); if (!saved.Contains("moved")) { var old = Program.OldSettings(); if (old != null && !saved.Contains("form")) saved = Engine.Quote(old); }
            js.String($"app.start({T},{saved},{Read(Program.Flight)});''"); Told("idle"); Take();
            Activated += (_, __) => Seen(); Deactivate += (_, __) => Seen(); Resize += (_, __) => { Seen(); Lay(); }; FormClosing += (_, __) => { closing = true; Keep(); try { js.String("app.S&&app.press(" + T + ",'keep')"); Take(); } catch (Exception) { } };
            // (while the window is dragged or a menu is open, Windows runs things itself: this goes on all the same)
            var also = new Timer { Interval = 40 }; also.Tick += (_, __) => Turn(); also.Start(); Lay(); _ = Check(false);
        }
        string T => clock.Elapsed.TotalMilliseconds.ToString("0.00", I);
        protected override void Dispose(bool all) { if (all) { painter?.Dispose(); voice.Dispose(); note?.Dispose(); gone?.Dispose(); } base.Dispose(all); }

        // ---------- what is pressed, and what comes of it ----------
        void Press(string k) { if (k == "about") { About(); return; } if (k == "more") { More(); return; } js.String($"app.press({T},{Engine.Quote(k)});''"); due = 0; Take(); }
        void Set(string k, string v) { js.String($"app.set({Engine.Quote(k)},{Engine.Quote(v)});''"); Take(); }
        void Take()
        {
            var s = js.String("app.take()"); if (string.IsNullOrEmpty(s)) return; var all = Json.Parse(s); foreach (var m in Made.List(Made.Of(all, "messages"))) Message(Made.At(m, 0), Made.At(m, 1)); var ui = Made.Of(all, "ui") as Dictionary<string, object>; if (ui == null || ui.Count == 0) return; bool lay = false;
            foreach (var p in ui)
                switch (p.Key)
                {
                    case "page": page = Made.Str(p.Value); lay = true; repaint = true; break;
                    case "head": { menu = Made.List(Made.Of(p.Value, "menu")); var l = Made.Of(p.Value, "link"); head.Start().Say(Made.Text(p.Value, "name"), Look.Fore, true, false, 15).Say(Made.Text(p.Value, "stage"), Look.Amber, true).Dot(Made.At(l, 0) == "on" ? Look.Good : Look.Amber).Say(Made.At(l, 1), Look.Mute).Say("", null, false, true).Buttons(Made.Of(p.Value, "buttons")).Done(); lay = true; break; }
                    case "update": update.Start(); if (p.Value != null) update.Say(Made.Text(p.Value, "words"), Look.Fore, false, true).Buttons(Made.Of(p.Value, "buttons")); update.Done(); lay = true; break;
                    case "act": act.Start().Buttons(Made.Of(p.Value, "left")).Say(Made.Text(p.Value, "note"), Made.Num(p.Value, "good") == 1 ? Look.Good : Look.Fore, Made.Num(p.Value, "good") == 1, true).Buttons(Made.Of(p.Value, "buttons")).Done(); lay = true; break;
                    case "tools": tools.Start().Buttons(p.Value).Done(); lay = true; break;
                    case "facts": facts.Set(p.Value); lay = true; break;
                    case "who": { bool was = picked; picked = p.Value != null; who.Set(p.Value, false); lay |= was != picked; break; }
                    case "log": log.Set(p.Value); break;
                    case "next": hasNext = p.Value != null; if (hasNext) next.Set(p.Value); lay = true; break;
                    case "setup": if (p.Value != null) setup.Set(p.Value); break;
                    case "review": if (p.Value != null) review.Review(p.Value); break;
                }
            if (lay) Lay();
        }
        bool picked, hasNext;
        void Message(string k, string v)
        {
            switch (k)
            {
                case "prefs": Write(prefs, v); if (Made.Of(Json.Parse(v), "volume") is double loud) voice.Loud = loud; break;
                case "keep": { double began = clock.Elapsed.TotalMilliseconds; var kept = js.String("app.kept()"); Took("putting the flight by", began); if (kept != null) Program.KeepFlight(kept, closing); break; }
                case "ontop": TopMost = v == "1"; break;
                case "speak": { var p = Json.Parse(v); voice.Say(Made.Text(p, "text"), Made.List(Made.Of(p, "parts")).ConvertAll(Made.Str).ToArray(), Made.Text(p, "voice"), Made.Text(p, "plain")); break; }
                case "voices": voice.Prepare(v); break;
                case "hush": voice.Hush(); break;
                case "report": { bool ok = false; try { Clipboard.SetText(Report(v)); ok = true; } catch (Exception) { } BeginInvoke((Action)(() => { if (IsDisposed) return; js.String($"app.reported({(ok ? "true" : "false")});''"); Take(); })); break; }
                case "notify": { var p = v.Split(new[] { '\n' }, 3); if (p[0] != "") voice.Chime(); Notify(p[1], p[2]); break; }
                case "issue": try { Process.Start(new ProcessStartInfo("https://github.com/GiacomoLaw/LiveCabin/issues/new") { UseShellExecute = true }); } catch (Exception) { } break;
                case "fault": Program.Wrong(new InvalidOperationException(v)); break;
                case "check": _ = Check(true); break;
                case "install": _ = Install(); break;
                case "ask": { var p = v.Split(new[] { '\n' }, 3); _ = Answer(p[0], p[1], p[2]); break; }
            }
        }
        static void Write(string f, string s) { try { Directory.CreateDirectory(Program.Folder); File.WriteAllText(f + ".new", s); if (File.Exists(f)) File.Replace(f + ".new", f, null); else File.Move(f + ".new", f); } catch (Exception) { } }
        async Task Answer(string id, string what, string arg)
        {
            string a = null;
            try { if (what == "airports") { await Task.Yield(); a = Program.Text("airports.json"); } else if (what == "simbrief") a = await web.GetStringAsync("https://www.simbrief.com/api/xml.fetcher.php?" + arg + "&json=1"); } catch (Exception) { }
            if (IsDisposed) return; js.String($"app.answer({id},{(a == null ? "null" : Engine.Quote(a))});''"); due = 0; Take();
        }

        // ---------- the drawing ----------
        int High => scene.Height - StripHigh; int StripHigh => Math.Min(Look.S(46), scene.Height / 4);
        // One look at whether it is time for something; gives how long there is until the next, in milliseconds
        public double Turn()
        {
            if (turning || IsDisposed) return 20; turning = true;
            try { return Go(); }
            // (something wrong with one frame is no reason to close: the drawing is made anew, and what happened is written down)
            catch (Exception e) { Program.Wrong(e); painter.Reset(); double t = clock.Elapsed.TotalMilliseconds; due = Math.Max(due, t + Math.Min(5000, 200 * ++wrong)); ticked = t; return 100; }
            finally { turning = false; }
        }
        int wrong;
        unsafe double Go()
        {
            {
                double t = clock.Elapsed.TotalMilliseconds; busyAt = Worked(); if (t - looked > 500) { looked = t; Seen(); Performance.Hand(front && !away && t - hand < 2000); } if (t - stated > 1000) { stated = t; js.String($"app.state({T},{Engine.Quote(link.ToJson(DateTime.UtcNow))});''"); }
                bool shown = page == "flight" && !away && scene.Width > 8 && High > 8;
                if (shown && t >= due)
                {
                    painter.Size(scene.Width, scene.Height, StripHigh); if (painter.Lost) { js.String($"app.lost({T});''"); painter.Ready(); repaint = false; } else if (repaint) { js.String("app.again();''"); repaint = false; }
                    Gap(t); double began = clock.Elapsed.TotalMilliseconds, wait = js.Number($"app.frame({T},{scene.Width},{High},{StripHigh},{Look.Scale.ToString(I)},{Beat(t).ToString("0.###", I)},{drawing.ToString("0.#", I)})");
                    if (wait > 0) { List<object> words = list[1] > 0 ? Made.List(Json.Parse(js.String("app.strings()"))) : null; Took("cabin", began); began = clock.Elapsed.TotalMilliseconds; painter.Draw(list, i => (string)words[i]); Took("drawing", began); drawing = Math.Max(clock.Elapsed.TotalMilliseconds - began - (painter.Spent.TryGetValue("showing", out var sh) ? sh : 0), drawing * .6); foreach (var x in painter.Spent) Took("- " + x.Key, clock.Elapsed.TotalMilliseconds - x.Value); frames++; if (watched && clock.Elapsed.TotalMilliseconds - t > worst) { worst = clock.Elapsed.TotalMilliseconds - t; why = $"{worst:0.0}: cabin {began - t:0.0}, " + string.Join(", ", painter.Spent.Select(x => $"{x.Key} {x.Value:0.0}")); } if (wrong > 0 && frames % 200 == 0) wrong = 0; } wait = Math.Abs(wait); due = (t - due < wait * .4 ? due : t) + wait; // (from when it was due, not from when it began: that way they stay in step)
                }
                if (t - ticked > (front || !shown ? 500 : 1000)) { ticked = t; double began = clock.Elapsed.TotalMilliseconds; js.String($"app.tick({T},{(shown ? "false" : "true")});''"); Take(); Took("once a second", began); // (only while nobody is looking closely: everything waits for it)
                    if (t - tidied > 300000 && (!front || away) && t - moved > 20000) { tidied = t; began = clock.Elapsed.TotalMilliseconds; js.Tidy(); Took("tidying", began); } }
                double left = Math.Min(shown ? due : double.MaxValue, ticked + 500) - clock.Elapsed.TotalMilliseconds; return Math.Max(0, Math.Min(500, left));
            }
        }
        // what took longest lately, by what it was, for finding out what holds it up: also in the report of a problem
        readonly Dictionary<string, (double Most, double Ever, int Long)> times = new Dictionary<string, (double, double, int)>();
        // (and how much of a long one was work: the rest of it somebody else had the processor, which X-Plane may have whenever it wants it)
        [DllImport("kernel32.dll")] static extern bool GetThreadTimes(IntPtr thread, out long made, out long over, out long system, out long user); [DllImport("kernel32.dll")] static extern IntPtr GetCurrentThread();
        static double Worked() => GetThreadTimes(GetCurrentThread(), out _, out _, out var a, out var b) ? (a + b) / 1e4 : 0; double busyAt; readonly Dictionary<string, double> work = new Dictionary<string, double>();
        void Took(string what, double from) { double ms = clock.Elapsed.TotalMilliseconds - from; times.TryGetValue(what, out var w); if (ms > 60 && ms > w.Ever) work[what] = Math.Min(ms, Worked() - busyAt); times[what] = (Math.Max(w.Most, ms), Math.Max(w.Ever, ms), w.Long + (ms > 20 ? 1 : 0)); }
        // (and how evenly frames follow one another while somebody has a hand on it: only for Watch)
        readonly List<double> gaps = new List<double>(); double drew = -1e9, worst; string why = ""; bool watched;
        void Gap(double t) { if (watched && t - hand < 1200 && t - drew < 200) gaps.Add(t - drew); drew = t; }
        string Even() { if (gaps.Count < 5) return ""; gaps.Sort(); var s = $"a frame every {gaps.Average():0.0} (half under {gaps[gaps.Count / 2]:0.0}, 95 in 100 under {gaps[gaps.Count * 95 / 100]:0.0}, most {gaps[gaps.Count - 1]:0.0}), "; gaps.Clear(); s += "the longest " + why + "; "; worst = 0; why = ""; return s; }
        string Slow(bool lately) { var s = string.Join(", ", times.Select(x => $"{x.Key} {(lately ? x.Value.Most : x.Value.Ever):0.0}{(x.Value.Long > 0 ? $" ({x.Value.Long} over 20)" : "")}{(!lately && work.TryGetValue(x.Key, out var d) ? $" [{d:0} of it work]" : "")}")); if (lately) foreach (var k in times.Keys.ToList()) times[k] = (0, times[k].Ever, times[k].Long); return s; }
        // (for finding out what it takes: a line every five seconds)
        public void Watch() { watched = true; var w = new Timer { Interval = 5000 }; w.Tick += (_, __) => { using (var p = Process.GetCurrentProcess()) Console.WriteLine($"{T} private {p.PrivateMemorySize64 / 1048576} set {p.WorkingSet64 / 1048576} net {GC.GetTotalMemory(false) / 1048576} cpu {p.TotalProcessorTime.TotalSeconds:0.0} frames {frames} | {painter.Held} | ms: {Even()}{Slow(true)} | {js.Heap()} {js.String("app.memory()")}"); }; w.Start(); }
        int frames;
        public void Run() { Show(); while (Created) { Application.DoEvents(); if (!Created) break; double ms = Turn(); Wait(ms); } }
        // Waits for as long as it says, or until there is something to do. Left to itself Windows wakes it up 64 times a second at the most, so that a wait of
        // one millisecond can take sixteen, and the next frame comes too late for the screen: a timer of its own keeps to the time. (On an older Windows
        // without one, a short wait is none at all)
        readonly IntPtr[] bell = { CreateWaitableTimerExW(IntPtr.Zero, null, 2, 0x1f0003) };
        void Wait(double ms)
        {
            if (ms < .25) return;
            if (ms < 60 && bell[0] != IntPtr.Zero) { long until = -(long)(ms * 10000); if (SetWaitableTimer(bell[0], ref until, 0, IntPtr.Zero, IntPtr.Zero, false)) { MsgWaitForMultipleObjects(1, bell, false, 500, 0x1cff); return; } }
            if (bell[0] == IntPtr.Zero && ms < 3 && front) return; MsgWaitForMultipleObjects(0, null, false, (uint)Math.Ceiling(ms), 0x1cff);
        }
        // how long the screen it is on shows each picture, in milliseconds
        double beat = 1000 / 60.0, asked = -1e9, drawing, hand = -1e9;
        double Beat(double t)
        {
            if (t - asked < 10000) return beat; asked = t; var dc = CreateDC(null, Screen.FromHandle(Handle).DeviceName, null, IntPtr.Zero); int hz = dc == IntPtr.Zero ? 60 : GetDeviceCaps(dc, 116); if (dc != IntPtr.Zero) DeleteDC(dc);
            return beat = 1000.0 / (hz < 24 || hz > 500 ? 60 : hz);
        }

        // (the next frame as soon as the screen can show it, and not one for every move of a mouse that tells of a thousand a second)
        void Soon() => due = Math.Min(due, drew + Math.Max(5.9, beat * .85));
        void Mouse()
        {
            Point from = default; double moved = 0, vx = 0, vy = 0, when = 0, near = 0; bool held = false, inStrip = false; string N(double v) => v.ToString("0.##", I); double D(double v) => v / Look.Scale;
            void Held() { bool first = clock.Elapsed.TotalMilliseconds - hand > 2000; hand = clock.Elapsed.TotalMilliseconds; if (first && front) Performance.Hand(true); }
            scene.MouseDown += (_, e) => { scene.Focus(); Held(); if (e.Button != MouseButtons.Left) return; from = e.Location; moved = 0; held = true; vx = vy = 0; when = clock.Elapsed.TotalMilliseconds; js.String("app.still();''"); inStrip = e.Y < StripHigh; if (inStrip) { js.String($"app.strip({T},{N(D(e.X))});''"); Soon(); } };
            scene.MouseMove += (_, e) => { double now = clock.Elapsed.TotalMilliseconds; this.moved = now; if (!held) { if (!front && now - near > 500) { near = now; js.String($"app.touch({T});''"); } return; } { double dt = Math.Max(1, now - when), k = Math.Min(1, dt / 45); vx += ((e.X - from.X) / dt - vx) * k; vy += ((e.Y - from.Y) / dt - vy) * k; when = now; } if (inStrip) { js.String($"app.strip({T},{N(D(e.X))});''"); Soon(); return; } moved += Math.Abs(e.X - from.X) + Math.Abs(e.Y - from.Y); if (moved > 5) { Held(); js.String($"app.drag({T},{N(D(e.X - from.X))},{N(D(e.Y - from.Y))});''"); Soon(); } from = e.Location; };
            scene.MouseUp += (_, e) => { if (!held) return; held = false; if (!inStrip && moved <= 5) { js.String($"app.pick({T},{N(D(e.X))},{N(D(e.Y - StripHigh))});''"); Soon(); } else if (!inStrip && clock.Elapsed.TotalMilliseconds - when < 60) { js.String($"app.fling({T},{N(D(vx))},{N(D(vy))});''"); Soon(); } Take(); };
            scene.MouseWheel += (_, e) => { Held(); js.String($"app.zoom({T},{Math.Exp(e.Delta * .0014).ToString("0.####", I)},{N(D(e.X))},{N(D(Math.Max(0, e.Y - StripHigh)))});''"); Soon(); };
            scene.KeyDown += (_, e) => { int x = e.KeyCode == Keys.Left ? 1 : e.KeyCode == Keys.Right ? -1 : 0, y = e.KeyCode == Keys.Up ? 1 : e.KeyCode == Keys.Down ? -1 : 0; if (x != 0 || y != 0) js.String($"app.drag({T},{x * 90},{y * 60});''"); else if (e.KeyCode == Keys.Oemplus || e.KeyCode == Keys.Add) Press("in"); else if (e.KeyCode == Keys.OemMinus || e.KeyCode == Keys.Subtract) Press("out"); else return; e.Handled = true; Soon(); Take(); };
            scene.Resize += (_, __) => { repaint = true; due = 0; };
        }

        // ---------- where everything goes ----------
        void Lay()
        {
            if (WindowState == FormWindowState.Minimized || setup == null) return; int w = ClientSize.Width, h = ClientSize.Height, y = 0; void At(Control c, int x, int top, int wide, int high, bool on = true) { on &= wide > 0 && high > 0; if (on) c.SetBounds(x, top, wide, high); c.Visible = on; }
            int hh = head.Place(w); At(head, 0, 0, w, hh); y += hh; int uh = update.Place(w); At(update, 0, y, w, uh, uh > 0); y += uh; At(edge, 0, y, w, 1); y++; bool flight = page == "flight", over = page == "review";
            At(setup, 0, y, w, h - y, page == "setup"); int rh = reviewBar.Place(w); At(reviewBar, 0, y, w, rh, over); At(review, 0, y + rh, w, h - y - rh, over);
            int nh = flight && hasNext ? next.Place(w, false) : 0; At(next, 0, y, w, nh, nh > 0); int top = y + nh, ah = act.Place(w); At(act, 0, top, w, ah, flight); top += ah; int th = tools.Place(w), fh = facts.Place(w), below = Math.Max(Look.S(70), Math.Min(Look.S(picked ? 260 : 170), (int)((h - top) * (picked ? .42 : .26)))), low = h - below;
            At(log, picked ? Look.S(340) : 0, low, w - (picked ? Look.S(340) : 0), below, flight && (!picked || w > Look.S(520))); int pw = w > Look.S(520) ? Look.S(340) : w; At(who, 0, low, pw, below, flight && picked); At(unpick, pw - Look.S(42), low + Look.S(5), Look.S(26), Look.S(24), flight && picked); if (picked) unpick.BringToFront();
            At(edge2, 0, low - 1, w, 1, flight); At(facts, 0, low - 1 - fh, w, fh, flight); At(tools, 0, low - 1 - fh - th, w, th, flight); At(scene, 0, top, w, low - 1 - fh - th - top, flight); if (!flight && !picked) finds.Close();
        }
        protected override void WndProc(ref System.Windows.Forms.Message m)
        {
            // on to a screen with another measure
            if (m.Msg == 0x2e0) { Look.Scale = ((int)m.WParam & 0xffff) / 96f; var r = (int[])new int[4]; Marshal.Copy(m.LParam, r, 0, 4); Bounds = Rectangle.FromLTRB(r[0], r[1], r[2], r[3]); foreach (Control c in All(this)) if (c is Field || c is Pick) c.Font = Look.Text(14); Lay(); setup.PerformLayout(); Invalidate(true); repaint = true; return; }
            base.WndProc(ref m);
        }
        static IEnumerable<Control> All(Control c) => c.Controls.Cast<Control>().SelectMany(x => new[] { x }.Concat(All(x)));

        // whether this window is the one in front, and whether any of it can be seen: behind X-Plane it draws less often, and not at all while covered
        void Seen()
        {
            if (js == null) return; bool f = ActiveForm == this, a = WindowState == FormWindowState.Minimized || !f && !TopMost && Foreground.Covers(this);
            if (f != front || looked == 0) { front = f; js.String($"app.front({(f ? "true" : "false")});''"); Performance.Behind(!f); } if (a != away) { away = a; Performance.Away(a); if (!a) { repaint = true; due = 0; } }
        }

        // ---------- updates ----------
        void Told(string state, string words = "") { js.String("app.update(" + Engine.Quote("{\"state\":" + Json.Quote(state) + ",\"current\":" + Json.Quote(Updater.Current) + ",\"version\":" + Json.Quote(found?.Version ?? "") + ",\"words\":" + Json.Quote(words) + "}") + ");''"); Take(); }
        // asked is whether the button was pressed: the look as the app opens says nothing unless there is a new version
        async Task Check(bool asked)
        {
            if (busy) return; busy = true; if (asked) Told("checking");
            try { found = await updates.Newer(Updater.Current); if (IsDisposed) return; if (found != null) Told("found", found.Notes.Split('\n')[0].Trim()); else if (asked) Told("newest"); }
            catch (Exception e) { if (asked && !IsDisposed) Told("failed", e is InvalidDataException ? e.Message : "GitHub could not be reached. Check the connection"); }
            finally { busy = false; }
        }
        async Task Install()
        {
            if (busy || found == null) return; busy = true; void Tell(double full, string words) { if (IsDisposed) return; update.Level = full; Told("installing", words); update.Update(); }
            Tell(0, $"Downloading version {found.Version}…");
            try { await Updater.Install(updates, found, Tell); Close(); }
            catch (Exception e) { update.Level = -1; if (!IsDisposed) Told("failed", e is InvalidDataException ? e.Message.TrimEnd('.') : e is System.Net.Http.HttpRequestException || e is OperationCanceledException || e is IOException && e.InnerException is System.Net.WebException ? "The download stopped. Check the connection and try again" : e.Message.TrimEnd('.')); } finally { busy = false; }
        }

        // ---------- telling whoever is flying ----------
        [StructLayout(LayoutKind.Sequential)] struct Flash { public int Size; public IntPtr W; public int How, Times, Every; } [DllImport("user32.dll")] static extern bool FlashWindowEx(ref Flash f);
        NotifyIcon note; Timer gone;
        // as a notification of Windows, with a chime of its own (a game in full screen can keep Windows' quiet), and the button on the taskbar lights up
        void Notify(string title, string words)
        {
            try { if (!Focused && ActiveForm != this) { var f = new Flash { Size = Marshal.SizeOf(typeof(Flash)), W = Handle, How = 2 | 12, Times = 5 }; FlashWindowEx(ref f); } } catch (Exception) { }
            try
            {
                if (note == null) { note = new NotifyIcon { Icon = Icon, Text = "Live Cabin" }; void Front(object _, EventArgs __) { if (WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Normal; Activate(); } note.BalloonTipClicked += Front; note.Click += Front; gone = new Timer { Interval = 30000 }; gone.Tick += (_, __) => { gone.Stop(); note.Visible = false; }; }
                note.Visible = true; note.ShowBalloonTip(10000, title, words, ToolTipIcon.None); gone.Stop(); gone.Start();
            }
            catch (Exception e) { Program.Wrong(e); }
        }

        // ---------- the menu, and the report ----------
        List<object> menu = new List<object>(); Menu open;
        void More()
        {
            var at = head.Where("more"); if (at == null) return; open?.Dispose(); open = new Menu(); foreach (var m in menu) open.Add(Made.At(m, 0), Made.At(m, 1), Made.At(m, 2), Press); open.Show(at, new Point(at.Width, at.Height + Look.S(4)), ToolStripDropDownDirection.BelowLeft);
        }
        // What this version wrote down, each thing once with how often and when; and of those before it, which may long have been put right, only how many
        static string Faults(string all)
        {
            var list = System.Text.RegularExpressions.Regex.Split(all, @"(?m)^(?=\d{4}-\d\d-\d\d \d\d:\d\d:\d\d )").Where(x => x.Length > 20).Select(x => { var n = x.IndexOf('\n'); var top = (n < 0 ? x : x.Substring(0, n)).Trim(); return (At: top.Substring(0, Math.Min(19, top.Length)), Of: top.Length > 20 ? top.Substring(20).Split(' ')[0] : "", What: n < 0 ? "" : x.Substring(n).Trim()); }).ToList();
            var now = list.Where(x => x.Of == Updater.Current.ToString()).ToList(); int old = list.Count - now.Count;
            var s = string.Join("\n\n", now.GroupBy(x => x.What).OrderByDescending(g => g.Last().At).Select(g => (g.Count() > 1 ? $"{g.Count()} times, from {g.First().At} to {g.Last().At}" : g.First().At) + "\n" + g.Key)); if (s.Length > 6000) s = s.Substring(0, 6000) + "…";
            return (s == "" ? "none in this version" : s) + (old > 0 ? $"\n\n({old} from versions before this one left out)" : "");
        }
        // (without the name of whoever's PC it is, which is in the paths)
        string Report(string cabin)
        {
            string wrong = "none"; try { var f = Path.Combine(Program.Folder, "errors.txt"); if (File.Exists(f)) { var all = File.ReadAllText(f); wrong = Faults(all); } } catch (Exception) { }
            string windows = ""; try { using (var k = Microsoft.Win32.Registry.LocalMachine.OpenSubKey(@"SOFTWARE\Microsoft\Windows NT\CurrentVersion")) windows = $"{k.GetValue("DisplayVersion")} {k.GetValue("CurrentBuild")}"; } catch (Exception) { }
            long mb = 0; try { using (var p = Process.GetCurrentProcess()) mb = p.PrivateMemorySize64 / 1048576; } catch (Exception) { }
            var s = $"Live Cabin {Updater.Current}\nWindows {windows}, {Look.Scale * 100:0}%, {Screen.AllScreens.Length} screens\n{cabin}\nRunning for {clock.Elapsed.TotalMinutes:0} minutes, {mb} MB, {frames} frames\nLongest, ms: {Slow(false)}\n\nErrors:\n{wrong.Trim()}";
            var me = Environment.UserName; if (me.Length > 2) s = System.Text.RegularExpressions.Regex.Replace(s, @"(?<=[\\/])" + System.Text.RegularExpressions.Regex.Escape(me) + @"(?=[\\/])", "someone", System.Text.RegularExpressions.RegexOptions.IgnoreCase); return s.Replace("\r", "").Replace("\n", "\r\n");
        }

        void About()
        {
            using (var f = new Form { Text = "Licences and credits", BackColor = Look.Back, StartPosition = FormStartPosition.CenterParent, ClientSize = new Size(Look.S(620), Look.S(460)), TopMost = TopMost, ShowInTaskbar = false })
            { f.Controls.Add(new TextBox { Multiline = true, ReadOnly = true, ScrollBars = ScrollBars.Vertical, Dock = DockStyle.Fill, BackColor = Look.Back, ForeColor = Look.Fore, BorderStyle = BorderStyle.None, Font = Look.Text(12.5), Text = Program.Text("third-party.txt").Replace("\r", "").Replace("\n", "\r\n") }); Look.Dark(f.Handle); f.ShowDialog(this); }
        }

        void Restore()
        {
            try
            {
                var n = File.ReadAllText(place).Split(' ').Select(x => int.Parse(x, I)).ToArray(); var r = new Rectangle(n[0], n[1], Math.Max(380, n[2]), Math.Max(240, n[3]));
                // (not on a screen that is no longer there)
                if (!Screen.AllScreens.Any(s => { var x = Rectangle.Intersect(s.WorkingArea, r); return x.Width > 120 && x.Height > 60; })) return;
                StartPosition = FormStartPosition.Manual; Bounds = r;
            }
            catch (Exception) { }
        }
        void Keep() { var r = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds; Write(place, string.Join(" ", new[] { r.X, r.Y, r.Width, r.Height }.Select(x => x.ToString(I)))); }
    }

    // a few numbers, each with its name
    sealed class Facts : Sheet
    {
        List<object> all = new List<object>(); public void Set(object l) { all = Made.List(l); Invalidate(); }
// each with what it is below it; those that come to nothing are fainter
        IEnumerable<(string, string, int, int, int)> Each(int w)
        {
            int most = 0, least = 0, x = Look.S(12), y = Look.S(7); var wide = all.Select(f => Math.Max(Look.Wide(Made.At(f, 0), Look.Text(11.5)), Look.Wide(Made.At(f, 1), Look.Text(15, true)))).ToList(); least = wide.Sum(); most = all.Count; if (most == 0) yield break;
            // (spread out over the row where there is room)
            int gap = Math.Max(Look.S(14), Math.Min(Look.S(30), (w - 2 * x - least) / Math.Max(1, most - 1)));
            for (int i = 0; i < all.Count; i++) { if (x > Look.S(12) && x + wide[i] > w - Look.S(8)) { x = Look.S(12); y += Look.S(41); } yield return (Made.At(all[i], 0), Made.At(all[i], 1), x, y, wide[i]); x += wide[i] + gap; }
        }
        public int Place(int w) { int y = 0; foreach (var f in Each(w)) y = f.Item4; return all.Count == 0 ? 0 : y + Look.S(42); }
        protected override void OnPaint(PaintEventArgs e) { e.Graphics.Clear(BackColor); const TextFormatFlags F = TextFormatFlags.NoPrefix | TextFormatFlags.NoPadding; foreach (var (k, v, x, y, _) in Each(Width)) { TextRenderer.DrawText(e.Graphics, v, Look.Text(15, true), new Point(x, y), v == "0" ? Look.Dim : Look.Fore, F); TextRenderer.DrawText(e.Graphics, k, Look.Text(11.5), new Point(x, y + Look.S(19)), Look.Mute, F); } }
    }
}
