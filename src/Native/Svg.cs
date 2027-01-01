using System;
using System.Collections.Generic;
using System.Globalization;
using System.Text;

namespace LiveCabin.Native
{
    public sealed class Gradient { public bool Radial; public float X1, Y1, X2, Y2; public Stop[] Stops; }

    // Draws the app's own pictures, which are SVG, with Direct2D. Only what they use: shapes, paths, groups, gradients, words, and the styles by class
    public sealed class Svg
    {
        struct Paint { public bool None; public Rgba C; public Gradient G; }
        struct Style
        {
            public Paint Fill, Line; public double Width, FillA, LineA, Opacity; public bool Ends, Corners, Hidden, Centred, About; public int Size, Weight;
            public static Style Plain => new Style { Fill = new Paint { C = new Rgba(0, 0, 0, 1) }, Line = new Paint { None = true }, Width = 1, FillA = 1, LineA = 1, Opacity = 1, Size = 13, Weight = 400 };
        }
        sealed class Rule { public string[] Path; public KeyValuePair<string, string>[] Do; }
        readonly Dictionary<string, List<Rule>> rules = new Dictionary<string, List<Rule>>();
        readonly Dictionary<string, string> vars = new Dictionary<string, string>();
        readonly Dictionary<string, Gradient> shades = new Dictionary<string, Gradient>();
        static readonly CultureInfo C = CultureInfo.InvariantCulture;

        public Svg(string css, string defs)
        {
            for (int i = 0; i < css.Length;)
            {
                int a = css.IndexOf('{', i), b = a < 0 ? -1 : css.IndexOf('}', a); if (b < 0) break;
                var what = Declared(css.Substring(a + 1, b - a - 1));
                foreach (var one in css.Substring(i, a - i).Split(','))
                {
                    var path = one.Trim().Split(new[] { ' ' }, StringSplitOptions.RemoveEmptyEntries); if (path.Length == 0) continue;
                    if (path[0] == ":root") { foreach (var d in what) vars[d.Key] = d.Value; continue; }
                    var last = path[path.Length - 1]; if (!rules.TryGetValue(last, out var l)) rules[last] = l = new List<Rule>(); l.Add(new Rule { Path = path, Do = what });
                }
                i = b + 1;
            }
            Shades(defs);
        }
        void Shades(string defs)
        {
            Gradient g = null; string id = null; var stops = new List<Stop>();
            foreach (var t in Tags(defs))
            {
                if (t.Name.EndsWith("Gradient"))
                {
                    if (t.Close) { g.Stops = stops.ToArray(); shades[id] = g; continue; }
                    id = t["id"]; stops.Clear(); g = new Gradient { Radial = t.Name[0] == 'r' };
                    if (g.Radial) { g.X1 = (float)t.N("cx", .5); g.Y1 = (float)t.N("cy", .5); g.X2 = (float)t.N("r", .5); } else { g.X1 = (float)t.N("x1"); g.Y1 = (float)t.N("y1"); g.X2 = (float)t.N("x2", 1); g.Y2 = (float)t.N("y2"); }
                }
                else if (t.Name == "stop")
                {
                    var c = new Rgba(0, 0, 0, 1); double o = 1;
                    void Do(string k, string v) { if (k == "stop-color") c = Colour(v); else if (k == "stop-opacity") o = Num(v); }
                    foreach (var r in rules.TryGetValue("." + t["class"], out var l) ? l : new List<Rule>()) foreach (var d in r.Do) Do(d.Key, d.Value);
                    c.A *= (float)o; stops.Add(new Stop { At = (float)t.N("offset"), C = c });
                }
            }
        }
        static KeyValuePair<string, string>[] Declared(string s)
        {
            var l = new List<KeyValuePair<string, string>>();
            foreach (var d in s.Split(';')) { int c = d.IndexOf(':'); if (c > 0) l.Add(new KeyValuePair<string, string>(d.Substring(0, c).Trim(), d.Substring(c + 1).Trim())); }
            return l.ToArray();
        }
        static double Num(string s) { s = s.Trim(); int n = s.Length; while (n > 0 && !(char.IsDigit(s[n - 1]) || s[n - 1] == '.')) n--; return double.TryParse(s.Substring(0, n), NumberStyles.Float, C, out var v) ? v : 0; }

        // #rgb, #rrggbbaa, rgb(r g b / a), rgba(r,g,b,a), var(--x), color-mix(in srgb, a x%, b y%), white, black
        public Rgba Colour(string s)
        {
            s = s.Trim();
            if (s.StartsWith("#"))
            {
                int H(int i, int n) => Convert.ToInt32(n == 1 ? new string(s[i], 2) : s.Substring(i, 2), 16);
                int k = s.Length <= 5 ? 1 : 2; bool a = s.Length == 5 || s.Length == 9;
                return new Rgba(H(1, k) / 255.0, H(1 + k, k) / 255.0, H(1 + 2 * k, k) / 255.0, a ? H(1 + 3 * k, k) / 255.0 : 1);
            }
            if (s == "white") return new Rgba(1, 1, 1, 1); if (s == "black") return new Rgba(0, 0, 0, 1); if (s == "transparent") return default;
            if (s.StartsWith("var(")) return vars.TryGetValue(s.Substring(4, s.Length - 5).Split(',')[0].Trim(), out var v) ? Colour(v) : new Rgba(0, 0, 0, 1);
            if (s.StartsWith("rgb")) { var p = s.Substring(s.IndexOf('(') + 1).TrimEnd(')').Split(new[] { ' ', ',', '/' }, StringSplitOptions.RemoveEmptyEntries); return new Rgba(Num(p[0]) / 255, Num(p[1]) / 255, Num(p[2]) / 255, p.Length > 3 ? Num(p[3]) : 1); }
            if (s.StartsWith("color-mix("))
            {
                var p = s.Substring(10, s.Length - 11).Split(','); double? share = null; int of = 0; var c = new Rgba[2];
                for (int i = 0; i < 2; i++) { var w = p[i + 1].Trim(); int q = w.LastIndexOf(' '); if (w.EndsWith("%")) { share = Num(w.Substring(q + 1).TrimEnd('%')) / 100; of = i; w = w.Substring(0, q); } c[i] = Colour(w); }
                double b = share == null ? .5 : of == 1 ? share.Value : 1 - share.Value, a = 1 - b;
                return new Rgba(c[0].R * a + c[1].R * b, c[0].G * a + c[1].G * b, c[0].B * a + c[1].B * b, c[0].A * a + c[1].A * b);
            }
            return new Rgba(0, 0, 0, 1);
        }

        // ---------- reading it ----------
        sealed class Tag
        {
            public string Name, Text; public bool Close, Empty; public int From, To; public readonly List<KeyValuePair<string, string>> All = new List<KeyValuePair<string, string>>();
            public string this[string k] { get { foreach (var a in All) if (a.Key == k) return a.Value; return null; } }
            public double N(string k, double or = 0) { var v = this[k]; return v == null ? or : Num(v); }
        }
        static IEnumerable<Tag> Tags(string s)
        {
            for (int i = s.IndexOf('<'); i >= 0; i = s.IndexOf('<', i))
            {
                var t = new Tag { From = i }; i++; if (s[i] == '/') { t.Close = true; i++; }
                int a = i; while (char.IsLetterOrDigit(s[i])) i++; t.Name = s.Substring(a, i - a);
                while (s[i] != '>')
                {
                    if (s[i] == '/') { t.Empty = true; i++; continue; }
                    if (char.IsWhiteSpace(s[i])) { i++; continue; }
                    a = i; while (s[i] != '=' && s[i] != '>' && s[i] != ' ' && s[i] != '/') i++;
                    var k = s.Substring(a, i - a); if (s[i] != '=') continue;
                    i += 2; a = i; i = s.IndexOf('"', i); t.All.Add(new KeyValuePair<string, string>(k, s.Substring(a, i - a))); i++;
                }
                i++; t.To = i; if (t.Name == "text" && !t.Close) { int e = s.IndexOf('<', i); t.Text = s.Substring(i, e - i); }
                yield return t;
            }
        }
        static List<double> Numbers(string s, int i = 0)
        {
            var l = new List<double>();
            while (i < s.Length)
            {
                char c = s[i]; if (!(char.IsDigit(c) || c == '-' || c == '.' || c == '+')) { i++; continue; }
                int a = i++; bool dot = c == '.';
                while (i < s.Length && (char.IsDigit(s[i]) || s[i] == '.' && !dot || s[i] == 'e' || (s[i] == '-' || s[i] == '+') && s[i - 1] == 'e')) { if (s[i] == '.') dot = true; i++; }
                l.Add(double.Parse(s.Substring(a, i - a), NumberStyles.Float, C));
            }
            return l;
        }
        static Mat Transform(string s)
        {
            var m = Mat.One;
            foreach (var part in s.Split(')'))
            {
                int o = part.IndexOf('('); if (o < 0) continue; var k = part.Substring(0, o).Trim(' ', ','); var n = Numbers(part, o);
                if (k == "translate") m = m.In(Mat.Move(n[0], n.Count > 1 ? n[1] : 0)); else if (k == "scale") m = m.In(Mat.Scale(n[0], n.Count > 1 ? n[1] : n[0]));
                else if (k == "rotate") { if (n.Count > 2) m = m.In(Mat.Move(n[1], n[2])).In(Mat.Turn(n[0])).In(Mat.Move(-n[1], -n[2])); else m = m.In(Mat.Turn(n[0])); }
                else if (k == "matrix") m = m.In(new Mat(n[0], n[1], n[2], n[3], n[4], n[5]));
            }
            return m;
        }
        // a path, with everything in it made absolute, and only M L Q C Z left
        public static List<float> Path(string d)
        {
            var o = new List<float>(); double x = 0, y = 0, sx = 0, sy = 0, cx = 0, cy = 0;
            for (int i = 0; i < d.Length;)
            {
                char k = d[i++]; if (!char.IsLetter(k)) continue; int a = i; while (i < d.Length && (!char.IsLetter(d[i]) || d[i] == 'e')) i++;
                var n = Numbers(d.Substring(a, i - a)); bool rel = char.IsLower(k); char u = char.ToUpperInvariant(k); int p = 0;
                void Add(char c, params double[] v) { o.Add(c); foreach (var q in v) o.Add((float)q); }
                if (u == 'Z') { Add('Z'); x = sx; y = sy; cx = x; cy = y; continue; }
                do
                {
                    double bx = rel ? x : 0, by = rel ? y : 0;
                    switch (u)
                    {
                        case 'M': x = bx + n[p++]; y = by + n[p++]; sx = x; sy = y; Add('M', x, y); u = 'L'; cx = x; cy = y; break;
                        case 'L': x = bx + n[p++]; y = by + n[p++]; Add('L', x, y); cx = x; cy = y; break;
                        case 'H': x = bx + n[p++]; Add('L', x, y); cx = x; cy = y; break;
                        case 'V': y = by + n[p++]; Add('L', x, y); cx = x; cy = y; break;
                        case 'Q': cx = bx + n[p]; cy = by + n[p + 1]; x = bx + n[p + 2]; y = by + n[p + 3]; p += 4; Add('Q', cx, cy, x, y); break;
                        case 'T': cx = 2 * x - cx; cy = 2 * y - cy; x = bx + n[p++]; y = by + n[p++]; Add('Q', cx, cy, x, y); break;
                        case 'C': { double x1 = bx + n[p], y1 = by + n[p + 1]; cx = bx + n[p + 2]; cy = by + n[p + 3]; x = bx + n[p + 4]; y = by + n[p + 5]; p += 6; Add('C', x1, y1, cx, cy, x, y); break; }
                        case 'S': { double x1 = 2 * x - cx, y1 = 2 * y - cy; cx = bx + n[p]; cy = by + n[p + 1]; x = bx + n[p + 2]; y = by + n[p + 3]; p += 4; Add('C', x1, y1, cx, cy, x, y); break; }
                        case 'A': Arc(o, x, y, n[p], n[p + 1], n[p + 2], n[p + 3] != 0, n[p + 4] != 0, x = bx + n[p + 5], y = by + n[p + 6]); p += 7; cx = x; cy = y; break;
                        default: p = n.Count; break;
                    }
                } while (p < n.Count);
            }
            return o;
        }
        static void Arc(List<float> o, double x0, double y0, double rx, double ry, double turn, bool large, bool sweep, double x, double y)
        {
            double f = turn * Math.PI / 180, c = Math.Cos(f), s = Math.Sin(f), dx = (x0 - x) / 2, dy = (y0 - y) / 2, a = c * dx + s * dy, b = -s * dx + c * dy, l = a * a / (rx * rx) + b * b / (ry * ry);
            if (l > 1) { rx *= Math.Sqrt(l); ry *= Math.Sqrt(l); }
            double q = Math.Sqrt(Math.Max(0, (rx * rx * ry * ry - rx * rx * b * b - ry * ry * a * a) / (rx * rx * b * b + ry * ry * a * a))) * (large == sweep ? -1 : 1), u = q * rx * b / ry, v = -q * ry * a / rx, mx = c * u - s * v + (x0 + x) / 2, my = s * u + c * v + (y0 + y) / 2;
            double t0 = Math.Atan2((b - v) / ry, (a - u) / rx), d = Math.Atan2((-b - v) / ry, (-a - u) / rx) - t0; if (sweep && d < 0) d += 2 * Math.PI; if (!sweep && d > 0) d -= 2 * Math.PI;
            int n = (int)Math.Ceiling(Math.Abs(d) / (Math.PI / 2)); double h = d / n, k = 4 / 3.0 * Math.Tan(h / 4);
            for (int i = 0; i < n; i++)
            {
                double p = t0 + i * h, e = p + h; void At(double X, double Y) { o.Add((float)(c * rx * X - s * ry * Y + mx)); o.Add((float)(s * rx * X + c * ry * Y + my)); }
                o.Add('C'); At(Math.Cos(p) - k * Math.Sin(p), Math.Sin(p) + k * Math.Cos(p)); At(Math.Cos(e) + k * Math.Sin(e), Math.Sin(e) - k * Math.Cos(e)); At(Math.Cos(e), Math.Sin(e));
            }
        }

        // ---------- drawing it ----------
        // a word as a shape
        public static Func<string, double, double, int, bool, bool, bool, List<float>> Letters;
        Paint PaintOf(string v)
        {
            if (v == "none" || v == "transparent") return new Paint { None = true };
            if (v.StartsWith("url(#")) return shades.TryGetValue(v.Substring(5, v.IndexOf(')') - 5), out var g) ? new Paint { G = g } : new Paint { None = true };
            return new Paint { C = Colour(v) };
        }
        void Do(ref Style s, string k, string v)
        {
            switch (k)
            {
                case "fill": s.Fill = PaintOf(v); break;
                case "stroke": s.Line = PaintOf(v); break;
                case "stroke-width": s.Width = Num(v); break;
                case "fill-opacity": s.FillA = Num(v); break;
                case "stroke-opacity": s.LineA = Num(v); break;
                case "opacity": s.Opacity *= Num(v); break;
                case "stroke-linecap": s.Ends = v == "round"; break;
                case "stroke-linejoin": s.Corners = v == "round"; break;
                case "text-anchor": s.Centred = v == "middle"; break;
                case "dominant-baseline": s.About = v == "middle" || v == "central"; break;
                case "display": s.Hidden |= v == "none"; break;
                case "font-weight": s.Weight = (int)Num(v); break;
                case "font": { var p = v.Split(' '); s.Weight = (int)Num(p[0]); s.Size = (int)Num(p[1]); break; }
            }
        }
        bool Inside(Rule r, List<string[]> around)
        {
            int n = r.Path.Length - 2; for (int i = around.Count - 1; i >= 0 && n >= 0; i--) foreach (var c in around[i]) if ("." + c == r.Path[n]) { n--; break; }
            return n < 0;
        }
        static readonly string[] Nothing = new string[0];
        // One shape of a drawing: a box, a round box, an oval or a path, where it is, and what it is filled and lined with. Or the beginning (4) and the end
        // (5) of what is cut out with a path
        sealed class Item { public int Kind; public Box At, Seen; public float RX, RY, W, FillA, LineA; public IntPtr Shape, Ends; public Mat M; public Paint Fill, Line; }
        // A drawing that has been read, to be drawn from at any size
        public sealed class Scene : IDisposable { internal readonly List<object> Items = new List<object>(); public void Dispose() { foreach (Item i in Items) D2D.Free(ref i.Shape); Items.Clear(); } }
        public Scene Read(string svg) { var x = new Scene(); Draw(null, svg, Mat.One, Style.Plain, new List<string[]>(), new Dictionary<string, string>(), new Dictionary<string, List<float>>(), x.Items); return x; }
        // as much of it as is in the box, which is in its own measure; at is where it goes
        public void Play(Target on, Scene x, Mat at, Box want)
        {
            int skip = 0; var cut = new Stack<(Target, Item)>();
            foreach (Item i in x.Items)
            {
                if (i.Kind == 5) { if (skip > 0) { skip--; continue; } var (back, of) = cut.Pop(); var m = at.In(of.M); on.Set(Mat.One); D2D.Must(on.End(), "A picture"); var brush = back.Brush(on, m); back.Set(m); back.Fill(of.Shape, brush); D2D.Free(ref brush); on.Dispose(); on = back; continue; }
                if (skip > 0) { if (i.Kind == 4) skip++; continue; }
                if (i.Seen.R < want.L || i.Seen.L > want.R || i.Seen.B < want.T || i.Seen.T > want.B) { if (i.Kind == 4) skip = 1; continue; }
                if (i.Kind == 4) { cut.Push((on, i)); var apart = on.Picture(on.Wide, on.High); apart.Begin(); apart.Clear(default); on = apart; continue; }
                on.Set(at.In(i.M)); Put(on, i);
            }
        }
        static void Put(Target on, Item i)
        {
            IntPtr Brush(Paint p, double o) { if (p.G != null) return on.Shade(p.G, i.At, o); var c = p.C; c.A *= (float)o; return on.Solid(c); }
            bool fill = !i.Fill.None, line = !i.Line.None && i.W > 0;
            if (i.Kind == 0 || i.Kind == 1) { var r = new Round { Rect = i.At, RX = i.RX, RY = i.RY }; if (fill) { if (i.Kind == 1) on.Fill(r, Brush(i.Fill, i.FillA)); else on.Fill(i.At, Brush(i.Fill, i.FillA)); } if (line) on.Line(r, Brush(i.Line, i.LineA), i.W); }
            else if (i.Kind == 2) { var e = new Oval { C = new Pt((i.At.L + i.At.R) / 2, (i.At.T + i.At.B) / 2), RX = i.RX, RY = i.RY }; if (fill) on.Fill(e, Brush(i.Fill, i.FillA)); if (line) on.Line(e, Brush(i.Line, i.LineA), i.W); }
            else { if (fill) on.Fill(i.Shape, Brush(i.Fill, i.FillA)); if (line) on.Line(i.Shape, Brush(i.Line, i.LineA), i.W, i.Ends); }
        }
        // where a shape is in the whole of the drawing, with the line around it
        static Box Where(Box b, Mat m, double w)
        {
            double l = double.MaxValue, t = l, r = double.MinValue, o = r; foreach (var (x, y) in new[] { (b.L - w, b.T - w), (b.R + w, b.T - w), (b.L - w, b.B + w), (b.R + w, b.B + w) }) { double X = m.A * x + m.C * y + m.E, Y = m.B * x + m.D * y + m.F; l = Math.Min(l, X); r = Math.Max(r, X); t = Math.Min(t, Y); o = Math.Max(o, Y); } return new Box(l, t, r, o);
        }
        public void Draw(Target on, string svg, Mat at) => Draw(on, svg, at, Style.Plain, new List<string[]>(), new Dictionary<string, string>(), new Dictionary<string, List<float>>(), null);
        // named: what can be used again by its name. cuts: what can be cut out with. kept: where it is put instead of being drawn
        void Draw(Target on, string svg, Mat at, Style s0, List<string[]> around, Dictionary<string, string> named, Dictionary<string, List<float>> cuts, List<object> kept)
        {
            var styles = new Stack<Style>(); var mats = new Stack<Mat>(); var m0 = at; int skip = 0, defs = 0; var own_ = new Stack<Dictionary<string, string>>(); var cut = new Stack<(int, Target, IntPtr, Mat)>();
            foreach (var t in Tags(svg))
            {
                if (t.Name == "defs") { if (!t.Close) { defs = t.To; skip++; } else { skip--; Defined(svg.Substring(defs, t.From - defs), named, cuts); } continue; }
                if (t.Name == "title") { if (t.Close) skip--; else if (!t.Empty) skip++; continue; }
                if (skip > 0) continue;
                if (t.Close) { if (t.Name != "g") continue; s0 = styles.Pop(); m0 = mats.Pop(); around.RemoveAt(around.Count - 1); var v = own_.Pop(); if (v != null) foreach (var k in v) if (k.Value == null) vars.Remove(k.Key); else vars[k.Key] = k.Value;
                    // (what was cut is drawn apart, and then put in its place through the hole)
                    if (cut.Count > 0 && cut.Peek().Item1 == styles.Count) { if (kept != null) { cut.Pop(); kept.Add(new Item { Kind = 5 }); continue; } var (_, back, hole, m1) = cut.Pop(); on.Set(Mat.One); D2D.Must(on.End(), "A picture"); var brush = back.Brush(on, m1); back.Set(m1); back.Fill(hole, brush); D2D.Free(ref brush); D2D.Free(ref hole); on.Dispose(); on = back; }
                    continue; }
                // what it says of itself, then what its class says, then its own style
                var s = s0; double group = s0.Opacity; s.Opacity = 1; var m = m0; string own = null; var cls = Nothing;
                foreach (var a in t.All) if (a.Key == "class") cls = a.Value.Split(new[] { ' ' }, StringSplitOptions.RemoveEmptyEntries); else if (a.Key == "style") own = a.Value; else if (a.Key == "transform") m = m0.In(Transform(a.Value)); else Do(ref s, a.Key, a.Value);
                double attr = s.Opacity; bool ruled = false;
                void By(string key, ref Style z) { if (rules.TryGetValue(key, out var l)) foreach (var r in l) if (r.Path.Length == 1 || Inside(r, around)) foreach (var d in r.Do) { if (d.Key == "opacity") { if (!ruled) { ruled = true; attr = z.Opacity; z.Opacity = 1; } } Do(ref z, d.Key, d.Value); } }
                By(t.Name, ref s);
                // (in the order they stand in the styles, which for two of them on one thing is the same as in its name)
                foreach (var c in cls) By("." + c, ref s);
                if (own != null) foreach (var d in Declared(own)) Do(ref s, d.Key, d.Value);
                s.Opacity *= group;
                if (t.Name == "g") { if (t.Empty) continue; Dictionary<string, string> v = null;
                    if (own != null && own.Contains("--")) { v = new Dictionary<string, string>(); foreach (var d in Declared(own)) if (d.Key.StartsWith("--")) { v[d.Key] = vars.TryGetValue(d.Key, out var was) ? was : null; vars[d.Key] = d.Value; } }
                    var c = t["clip-path"]; if (c != null && cuts.TryGetValue(c.Substring(5).TrimEnd(')'), out var edge)) { if (kept != null) { var hole = D2D.Geometry(edge); cut.Push((styles.Count, null, IntPtr.Zero, m)); kept.Add(new Item { Kind = 4, Shape = hole, M = m, Seen = Where(D2D.Bounds(hole), m, 0) }); } else { cut.Push((styles.Count, on, D2D.Geometry(edge), m)); var apart = on.Picture(on.Wide, on.High); apart.Begin(); apart.Clear(default); on = apart; } }
                    own_.Push(v); styles.Push(s0); mats.Push(m0); around.Add(cls); s0 = s; m0 = m; continue; }
                if (t.Name == "use") { if (named.TryGetValue((t["href"] ?? "#").Substring(1), out var what)) Draw(on, what, m.In(Mat.Move(t.N("x"), t.N("y"))), s, around, named, cuts, kept); continue; }
                if (s.Hidden || s.Opacity <= 0) continue;
                var o = new Item { M = m, W = (float)s.Width, FillA = (float)(s.Opacity * s.FillA), LineA = (float)(s.Opacity * s.LineA), Fill = s.Fill, Line = s.Line };
                if (t.Name == "rect")
                {
                    double x = t.N("x"), y = t.N("y"), wide = t.N("width"), high = t.N("height"), rx = t.N("rx", t.N("ry")); if (wide <= 0 || high <= 0) continue;
                    o.Kind = rx > 0 ? 1 : 0; o.At = new Box(x, y, x + wide, y + high); o.RX = (float)Math.Min(rx, wide / 2); o.RY = (float)Math.Min(t.N("ry", rx), high / 2);
                }
                else if (t.Name == "circle" || t.Name == "ellipse") { double rx = t.N("r", t.N("rx")), ry = t.N("r", t.N("ry")), x = t.N("cx"), y = t.N("cy"); o.Kind = 2; o.RX = (float)rx; o.RY = (float)ry; o.At = new Box(x - rx, y - ry, x + rx, y + ry); }
                else if (t.Name == "path") { var d = t["d"]; if (string.IsNullOrEmpty(d)) continue; o.Kind = 3; o.Shape = D2D.Geometry(Path(d)); o.Ends = D2D.Stroke(s.Ends, s.Corners); if (kept != null || s.Fill.G != null || s.Line.G != null) o.At = D2D.Bounds(o.Shape); }
                else if (t.Name == "text" && !s.Fill.None)
                {
                    var d = Letters?.Invoke(t.Text.Replace("&amp;", "&"), t.N("x"), t.N("y"), s.Size, s.Weight >= 600, s.Centred, s.About); if (d == null || d.Count == 0) continue;
                    o.Kind = 3; o.Shape = D2D.Geometry(d); o.Line = new Paint { None = true }; if (kept != null) o.At = D2D.Bounds(o.Shape);
                }
                else continue;
                if (kept != null) { o.Seen = Where(o.At, m, o.Line.None ? 0 : o.W * 2); kept.Add(o); } else { on.Set(m); Put(on, o); D2D.Free(ref o.Shape); }
            }
        }

        void Defined(string s, Dictionary<string, string> named, Dictionary<string, List<float>> cuts)
        {
            if (s.Contains("Gradient")) Shades(s); int deep = 0, from = 0; string id = null, cutting = null;
            foreach (var t in Tags(s))
            {
                if (t.Name == "clipPath") cutting = t.Close ? null : t["id"]; else if (cutting != null && t.Name == "path") cuts[cutting] = Path(t["d"]);
                if (t.Name != "g" || t.Empty) continue; if (!t.Close) { if (deep++ == 0) { from = t.To; id = t["id"]; } } else if (--deep == 0 && id != null) named[id] = s.Substring(from, t.From - from);
            }
        }

        // {3.5} in a picture is how far something in it moves: this much of it
        public static string Moved(string svg, double amount)
        {
            int i = svg.IndexOf('{'); if (i < 0) return svg; var o = new StringBuilder(svg.Length); int from = 0;
            for (; i >= 0; i = svg.IndexOf('{', from)) { int e = svg.IndexOf('}', i); o.Append(svg, from, i - from).Append((double.Parse(svg.Substring(i + 1, e - i - 1), NumberStyles.Float, C) * amount).ToString("0.##", C)); from = e + 1; }
            return o.Append(svg, from, svg.Length - from).ToString();
        }
    }
}
