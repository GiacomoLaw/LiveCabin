using System;
using System.Collections.Generic;
using System.Linq;

namespace LiveCabin.Native
{
    // Draws what web/js/native/canvas.js has put in its list, on the window and on pictures kept on the graphics card
    public sealed unsafe class Painter : IDisposable
    {
        sealed class Image { public Target On; public Sheet In; public Box At; public int W, H; }
        // small pictures, all of one size side by side, so that a full cabin is drawn in a few goes
        sealed class Sheet { public Target On; public int X, Y, High, Live; public readonly Dictionary<long, Stack<Box>> Free = new Dictionary<long, Stack<Box>>(); }
        sealed class Line { public readonly List<float> D = new List<float>(); public IntPtr Plain, Odd; }
        const int Side = 1024;
        readonly Svg svg; readonly IntPtr hwnd; Target win, strip; int wide, high, stripHigh;
        readonly Dictionary<int, Image> images = new Dictionary<int, Image>(); readonly Dictionary<int, IntPtr> shades = new Dictionary<int, IntPtr>(); readonly Dictionary<int, Line> lines = new Dictionary<int, Line>();
        readonly Dictionary<int, Svg.Scene> scenes = new Dictionary<int, Svg.Scene>();
        readonly Dictionary<int, Shade> recipes = new Dictionary<int, Shade>(); readonly List<Sheet> sheets = new List<Sheet>();
        sealed class Shade { public bool Radial; public float[] At; public Stop[] Stops; public readonly Dictionary<Target, IntPtr> Made = new Dictionary<Target, IntPtr>(); }
        public Painter(IntPtr hwnd, string css, string defs) { this.hwnd = hwnd; svg = new Svg(css, defs); }
        public void Dispose() => Drop();

        // whether everything has to be made anew, and JavaScript told so
        public bool Lost { get; private set; } = true;
        void Drop()
        {
            foreach (var i in images.Values) if (i.In == null) i.On.Dispose(); images.Clear(); foreach (var s in sheets) s.On.Dispose(); sheets.Clear();
            foreach (var r in recipes.Values) foreach (var b in r.Made.Values) { var x = b; D2D.Free(ref x); } recipes.Clear();
            foreach (var x in scenes.Values) x.Dispose(); scenes.Clear();
            foreach (var l in lines.Values) { D2D.Free(ref l.Plain); D2D.Free(ref l.Odd); } lines.Clear(); strip?.Dispose(); strip = null; win?.Dispose(); win = null; Lost = true;
        }
        // after something has gone wrong with the graphics card: it is all made anew the next time
        public void Reset() { try { Drop(); } catch (Exception) { } Lost = true; }
        // the cabin takes all of the window but the strip along the top
        public void Size(int w, int h, int top)
        {
            if (w < 1 || h < 1) return;
            if (win == null) { win = Target.Window(hwnd, w, h); } else if (w != wide || h != high) win.Resize(w, h);
            if (strip == null || w != wide || top != stripHigh) { strip?.Dispose(); strip = win.Picture(w, Math.Max(1, top)); }
            wide = w; high = h; stripHigh = top;
        }
        public void Ready() => Lost = false;
        public string Held => $"{images.Count} pictures, {sheets.Count} sheets, {images.Values.Count(i => i.In == null)} large, {recipes.Count} shades, {lines.Count} lines, {Bytes / 1048576} MB";
        public long Bytes { get { long n = sheets.Count * (long)Side * Side * 4; foreach (var i in images.Values) if (i.In == null) n += (long)i.W * i.H * 4; return n; } }

        // what took how long in the last list, in milliseconds: making pictures, strips and people, reading the aircraft, and handing it all over
        public readonly Dictionary<string, double> Spent = new Dictionary<string, double>(); readonly System.Diagnostics.Stopwatch watch = System.Diagnostics.Stopwatch.StartNew();
        void Spend(string what, double from) { Spent.TryGetValue(what, out var had); Spent[what] = had + watch.Elapsed.TotalMilliseconds - from; }
        // the window's picture has to be put back: it is drawn as it was
        public void Draw(float* d, Func<int, string> text)
        {
            Spent.Clear(); int n = (int)d[0], i = 2, words = 0; Target on = null; bool opened = false; var off = Mat.One; Mat m = Mat.One; var stack = 0; int open = 0;
            // (what was cut off is let go of before a picture is finished: Windows will not have it otherwise, and everything would have to be made anew)
            void Loose() { while (open > 0) { on.Unclip(); open--; } }
            void To(Target t) { if (on == t) return; if (on != null) Loose(); if (on != null && on != win) { double f = watch.Elapsed.TotalMilliseconds; D2D.Must(on.End(), "A picture"); Spend("finishing", f); } on = t; if (t == win) { if (!opened) { win.Begin(); opened = true; } } else t.Begin(); }
            while (i < n)
            {
                int op = (int)d[i++]; double began = op == 2 || op == 4 || op >= 14 ? watch.Elapsed.TotalMilliseconds : 0;
                switch (op)
                {
                    case 1: { int id = (int)d[i++]; var t = id == 1 ? win : id == 2 ? strip : images.TryGetValue(id, out var im) ? im.On : null; if (t == null) { i = n; break; } To(t); off = id == 1 ? Mat.Move(0, stripHigh) : Mat.One; if (id == 1 && stack == 0) { on.Set(Mat.One); on.Clip(new Box(0, stripHigh, wide, high)); stack = 1; } break; }
                    case 2: { int id = (int)d[i], w = (int)d[i + 1], h = (int)d[i + 2]; i += 3; var t = win.Picture(w, h); images[id] = new Image { On = t, At = new Box(0, 0, w, h), W = w, H = h }; t.Begin(); t.Clear(default); D2D.Must(t.End(), "A picture"); break; }
                    case 3: { int id = (int)d[i++]; if (images.TryGetValue(id, out var im)) { if (on == im.On && im.In == null) To(win); Free(im); images.Remove(id); } break; }
                    case 4: { int id = (int)d[i]; var s = text(words++); Make(id, s, d + i + 1); i += 8; break; }
                    case 5: m = new Mat(d[i], d[i + 1], d[i + 2], d[i + 3], d[i + 4], d[i + 5]); i += 6; on.Set(off.In(m)); break;
                    case 6: Shape(on, d, ref i); break;
                    case 7:
                        {
                            if (images.TryGetValue((int)d[i], out var im)) { var q = im.At; float sx = (q.R - q.L) / im.W, sy = (q.B - q.T) / im.H; on.Put(im.On, new Box(d[i + 6], d[i + 7], d[i + 6] + d[i + 8], d[i + 7] + d[i + 9]), new Box(q.L + d[i + 2] * sx, q.T + d[i + 3] * sy, q.L + (d[i + 2] + d[i + 4]) * sx, q.T + (d[i + 3] + d[i + 5]) * sy), d[i + 1]); }
                            i += 10; break;
                        }
                    case 8: on.Clip(new Box(d[i], d[i + 1], d[i] + d[i + 2], d[i + 1] + d[i + 3])); open++; i += 4; break;
                    case 9: if (open > 0) { on.Unclip(); open--; } break;
                    case 10: { int id = (int)d[i++]; var s = new Shade { Radial = d[i++] == 1, At = new[] { d[i], d[i + 1], d[i + 2], d[i + 3] } }; i += 4; s.Stops = new Stop[(int)d[i++]]; for (int k = 0; k < s.Stops.Length; k++, i += 5) s.Stops[k] = new Stop { At = d[i], C = new Rgba(d[i + 1], d[i + 2], d[i + 3], d[i + 4]) }; recipes[id] = s; break; }
                    case 11: { var l = new Line(); int id = (int)d[i++], svgs = (int)d[i++], k = (int)d[i++]; for (int e = i + k; i < e; i++) l.D.Add(d[i]); for (; svgs > 0; svgs--) l.D.AddRange(Svg.Path(text(words++))); lines[id] = l; break; }
                    case 12: { on.Clip(new Box(d[i], d[i + 1], d[i] + d[i + 2], d[i + 1] + d[i + 3])); i += 4; on.Clear(default); on.Unclip(); break; }
                    case 13: { i++; int id = (int)d[i++]; if (recipes.TryGetValue(id, out var s)) { foreach (var b in s.Made.Values) { var x = b; D2D.Free(ref x); } recipes.Remove(id); } break; }
                    case 14: scenes[(int)d[i++]] = svg.Read(text(words++)); break;
                    case 15: { if (scenes.TryGetValue((int)d[i], out var x)) svg.Play(on, x, off.In(m), new Box(d[i + 1], d[i + 2], d[i + 3], d[i + 4])); i += 5; on.Set(off.In(m)); break; }
                    case 16: { int id = (int)d[i++]; if (scenes.TryGetValue(id, out var x)) { x.Dispose(); scenes.Remove(id); } break; }
                    default: throw new InvalidOperationException("The drawing could not be read at " + i);
                }
                if (began > 0) Spend(op == 2 ? "new strips" : op == 4 ? "people" : op == 14 ? "reading" : "aircraft", began);
            }
            if (on != null) Loose(); if (on != null && on != win) D2D.Must(on.End(), "A picture");
            if (!opened) { win.Begin(); stack = 0; }
            if (stack > 0) win.Unclip();
            win.Set(Mat.One); win.Put(strip, new Box(0, 0, wide, stripHigh), new Box(0, 0, wide, stripHigh));
            double shown = watch.Elapsed.TotalMilliseconds; int hr = win.End(); Spend("showing", shown); if (hr == unchecked((int)0x8899000C)) Drop(); else D2D.Must(hr, "The cabin");
        }
        IntPtr Brush(Target on, int shade, float* c)
        {
            if (shade == 0 || !recipes.TryGetValue(shade, out var s)) return on.Solid(new Rgba(c[0], c[1], c[2], c[3]));
            if (!s.Made.TryGetValue(on, out var b)) s.Made[on] = b = on.Shade(s.Radial, s.At, s.Stops); Target.Opacity(b, c[3]); return b;
        }
        void Shape(Target on, float* d, ref int i)
        {
            int kind = (int)d[i], shade = (int)d[i + 2]; float w = d[i + 1]; var b = Brush(on, shade, d + i + 3); bool odd = d[i + 7] == 1; int n = (int)d[i + 8]; i += 9; float* v = d + i; i += n;
            switch (kind)
            {
                case 0: { var r = new Box(v[0], v[1], v[0] + v[2], v[1] + v[3]); if (w > 0) on.Line(new Round { Rect = r }, b, w); else on.Fill(r, b); break; }
                case 1: { var r = new Round { Rect = new Box(v[0], v[1], v[0] + v[2], v[1] + v[3]), RX = v[4], RY = v[4] }; if (w > 0) on.Line(r, b, w); else on.Fill(r, b); break; }
                case 2: { var o = new Oval { C = new Pt(v[0], v[1]), RX = v[2], RY = v[3] }; if (w > 0) on.Line(o, b, w); else on.Fill(o, b); break; }
                case 3: { var l = new List<float>(n); for (int k = 0; k < n; k++) l.Add(v[k]); var g = D2D.Geometry(l, odd); if (w > 0) on.Line(g, b, w, D2D.Stroke(false, false)); else on.Fill(g, b); D2D.Free(ref g); break; }
                case 4: { if (!lines.TryGetValue((int)v[0], out var l)) break; if (odd) { if (l.Odd == IntPtr.Zero) l.Odd = D2D.Geometry(l.D, true); } else if (l.Plain == IntPtr.Zero) l.Plain = D2D.Geometry(l.D); var g = odd ? l.Odd : l.Plain; if (w > 0) on.Line(g, b, w, IntPtr.Zero); else on.Fill(g, b); break; }
            }
        }

        // ---------- pictures ----------
        void Free(Image m)
        {
            if (m.In == null) { foreach (var s in recipes.Values) if (s.Made.TryGetValue(m.On, out var b)) { D2D.Free(ref b); s.Made.Remove(m.On); } m.On.Dispose(); return; }
            var k = (long)m.W << 32 | (uint)m.H; if (!m.In.Free.TryGetValue(k, out var f)) m.In.Free[k] = f = new Stack<Box>(); f.Push(m.At);
            if (--m.In.Live == 0) { m.In.Free.Clear(); m.In.X = m.In.Y = m.In.High = 0; if (sheets.Count > 1 && m.In != sheets[0]) { m.In.On.Dispose(); sheets.Remove(m.In); } }
        }
        void Make(int id, string s, float* v)
        {
            float x = v[0], y = v[1], w = v[2], h = v[3]; int W = (int)v[4], H = (int)v[5]; bool big = v[6] == 1 || W > Side / 2 || H > Side / 2;
            if (big) { var t = win.Picture(W, H); t.Begin(); t.Clear(default); svg.Draw(t, s, Mat.Scale(W / (double)w, H / (double)h).In(Mat.Move(-x, -y))); t.Set(Mat.One); D2D.Must(t.End(), "A picture"); images[id] = new Image { On = t, At = new Box(0, 0, W, H), W = W, H = H }; return; }
            long k = (long)W << 32 | (uint)H; Sheet on = null; Box at = default;
            foreach (var q in sheets) if (q.Free.TryGetValue(k, out var f) && f.Count > 0) { on = q; at = f.Pop(); break; }
            if (on == null)
            {
                foreach (var q in sheets) { if (q.X + W + 2 > Side) { if (q.Y + q.High + H + 2 > Side) continue; q.X = 0; q.Y += q.High; q.High = 0; } if (q.Y + H + 2 <= Side) { on = q; break; } }
                if (on == null) { sheets.Add(on = new Sheet { On = win.Picture(Side, Side) }); on.On.Begin(); on.On.Clear(default); D2D.Must(on.On.End(), "A sheet"); }
                at = new Box(on.X + 1, on.Y + 1, on.X + 1 + W, on.Y + 1 + H); on.X += W + 2; on.High = Math.Max(on.High, H + 2);
            }
            on.Live++; var o = on.On; o.Begin(); o.Set(Mat.One); o.Clip(at); o.Clear(default); svg.Draw(o, s, Mat.Move(at.L, at.T).In(Mat.Scale(W / (double)w, H / (double)h)).In(Mat.Move(-x, -y))); o.Set(Mat.One); o.Unclip(); D2D.Must(o.End(), "A picture");
            images[id] = new Image { On = o, In = on, At = at, W = W, H = H };
        }
    }
}
