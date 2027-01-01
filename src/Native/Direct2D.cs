using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;

namespace LiveCabin.Native
{
    [StructLayout(LayoutKind.Sequential)] public struct Pt { public float X, Y; public Pt(double x, double y) { X = (float)x; Y = (float)y; } }
    [StructLayout(LayoutKind.Sequential)] public struct Box { public float L, T, R, B; public Box(double l, double t, double r, double b) { L = (float)l; T = (float)t; R = (float)r; B = (float)b; } }
    [StructLayout(LayoutKind.Sequential)] public struct Rgba { public float R, G, B, A; public Rgba(double r, double g, double b, double a) { R = (float)r; G = (float)g; B = (float)b; A = (float)a; } public static Rgba Of(int rgb, double a = 1) => new Rgba((rgb >> 16 & 255) / 255.0, (rgb >> 8 & 255) / 255.0, (rgb & 255) / 255.0, a); }
    [StructLayout(LayoutKind.Sequential)] public struct Round { public Box Rect; public float RX, RY; }
    [StructLayout(LayoutKind.Sequential)] public struct Oval { public Pt C; public float RX, RY; }
    [StructLayout(LayoutKind.Sequential)] public struct Stop { public float At; public Rgba C; }

    // Two by three: x' = A x + C y + E, y' = B x + D y + F
    [StructLayout(LayoutKind.Sequential)]
    public struct Mat
    {
        public float A, B, C, D, E, F;
        public Mat(double a, double b, double c, double d, double e, double f) { A = (float)a; B = (float)b; C = (float)c; D = (float)d; E = (float)e; F = (float)f; }
        public static readonly Mat One = new Mat(1, 0, 0, 1, 0, 0);
        public static Mat Move(double x, double y) => new Mat(1, 0, 0, 1, x, y);
        public static Mat Scale(double x, double y) => new Mat(x, 0, 0, y, 0, 0);
        public static Mat Turn(double deg) { double r = deg * Math.PI / 180, c = Math.Cos(r), s = Math.Sin(r); return new Mat(c, s, -s, c, 0, 0); }
        // m inside this one: m is done first
        public Mat In(Mat m) => new Mat(A * m.A + C * m.B, B * m.A + D * m.B, A * m.C + C * m.D, B * m.C + D * m.D, A * m.E + C * m.F + E, B * m.E + D * m.F + F);
    }

    // The little of Direct2D that is needed, called by its place in each object's table of functions. No library comes with it: it is part of Windows
    public static unsafe class D2D
    {
        [DllImport("d2d1.dll")] static extern int D2D1CreateFactory(int threads, ref Guid id, IntPtr options, out IntPtr factory);
        [DllImport("dwrite.dll")] static extern int DWriteCreateFactory(int kind, ref Guid id, out IntPtr factory);
        public static IntPtr Factory { get; private set; }
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern IntPtr GetModuleHandle(string name);
        [DllImport("kernel32.dll", CharSet = CharSet.Ansi)] static extern IntPtr GetProcAddress(IntPtr module, string name);
        // (Wine, where it is tried out, wants the colours of a gradient multiplied by how opaque they are, which Windows does itself)
        public static readonly bool Wine = GetProcAddress(GetModuleHandle("ntdll.dll"), "wine_get_version") != IntPtr.Zero;
        static IntPtr write;
        static readonly Dictionary<int, IntPtr> strokes = new Dictionary<int, IntPtr>(), fonts = new Dictionary<int, IntPtr>();

        public static void* Slot(IntPtr o, int i) => (*(void***)o)[i];
        public static void Free(ref IntPtr o) { if (o != IntPtr.Zero) ((delegate* unmanaged[Stdcall]<IntPtr, uint>)Slot(o, 2))(o); o = IntPtr.Zero; }
        public static void Must(int hr, string what) { if (hr < 0) throw new COMException(what + " could not be made (" + hr.ToString("x8") + ")", hr); }

        public static void Start()
        {
            if (Factory != IntPtr.Zero) return;
            var g = new Guid("06152247-6f50-465a-9245-118bfd3b6007");
            Must(D2D1CreateFactory(0, ref g, IntPtr.Zero, out var f), "Direct2D"); Factory = f;
            g = new Guid("b859ee5a-d838-4b5b-a2e8-1adc7d93db48");
            if (DWriteCreateFactory(0, ref g, out write) < 0) write = IntPtr.Zero;
        }

        // round or square ends and corners
        public static IntPtr Stroke(bool roundEnds, bool roundCorners)
        {
            int k = (roundEnds ? 1 : 0) + (roundCorners ? 2 : 0);
            if (strokes.TryGetValue(k, out var had)) return had;
            int* p = stackalloc int[7]; p[0] = p[1] = p[2] = roundEnds ? 2 : 0; p[3] = roundCorners ? 2 : Wine ? 1 : 3; // (a sharp corner that would stick out far is cut off, as SVG has it)
             ((float*)p)[4] = 4; p[5] = 0; ((float*)p)[6] = 0;
            IntPtr s; Must(((delegate* unmanaged[Stdcall]<IntPtr, int*, float*, int, IntPtr*, int>)Slot(Factory, 11))(Factory, p, null, 0, &s), "A stroke");
            return strokes[k] = s;
        }

        // centred on the point it is given
        public static IntPtr Font(int size, int weight)
        {
            if (write == IntPtr.Zero) return IntPtr.Zero;
            int k = size * 1000 + weight;
            if (fonts.TryGetValue(k, out var had)) return had;
            IntPtr f = IntPtr.Zero;
            fixed (char* family = "Segoe UI", locale = "en-gb")
                if (((delegate* unmanaged[Stdcall]<IntPtr, char*, IntPtr, int, int, int, float, char*, IntPtr*, int>)Slot(write, 15))(write, family, IntPtr.Zero, weight, 0, 5, size, locale, &f) < 0) f = IntPtr.Zero;
            if (f != IntPtr.Zero)
            {
                ((delegate* unmanaged[Stdcall]<IntPtr, int, int>)Slot(f, 3))(f, 2);
                ((delegate* unmanaged[Stdcall]<IntPtr, int, int>)Slot(f, 4))(f, 2);
                ((delegate* unmanaged[Stdcall]<IntPtr, int, int>)Slot(f, 5))(f, 1);
            }
            return fonts[k] = f;
        }

        // d: a list of commands, M L Q C Z each followed by its numbers, as Svg.Path gives it
        public static IntPtr Geometry(List<float> d, bool evenOdd = false)
        {
            IntPtr g, s; Must(((delegate* unmanaged[Stdcall]<IntPtr, IntPtr*, int>)Slot(Factory, 10))(Factory, &g), "A shape");
            Must(((delegate* unmanaged[Stdcall]<IntPtr, IntPtr*, int>)Slot(g, 17))(g, &s), "A shape");
            ((delegate* unmanaged[Stdcall]<IntPtr, int, void>)Slot(s, 3))(s, evenOdd ? 0 : 1);
            var begin = (delegate* unmanaged[Stdcall]<IntPtr, Pt, int, void>)Slot(s, 5); var end = (delegate* unmanaged[Stdcall]<IntPtr, int, void>)Slot(s, 8);
            var line = (delegate* unmanaged[Stdcall]<IntPtr, Pt, void>)Slot(s, 10); var cubic = (delegate* unmanaged[Stdcall]<IntPtr, Pt*, void>)Slot(s, 11); var quad = (delegate* unmanaged[Stdcall]<IntPtr, Pt*, void>)Slot(s, 12);
            bool open = false; Pt* p = stackalloc Pt[3]; Pt start = default;
            for (int i = 0; i < d.Count;)
            {
                switch ((char)d[i++])
                {
                    case 'M': if (open) end(s, 0); start = new Pt(d[i], d[i + 1]); i += 2; begin(s, start, 0); open = true; break;
                    case 'L': if (!open) { begin(s, start, 0); open = true; } line(s, new Pt(d[i], d[i + 1])); i += 2; break;
                    case 'Q': if (!open) { begin(s, start, 0); open = true; } p[0] = new Pt(d[i], d[i + 1]); p[1] = new Pt(d[i + 2], d[i + 3]); i += 4; quad(s, p); break;
                    case 'C': if (!open) { begin(s, start, 0); open = true; } p[0] = new Pt(d[i], d[i + 1]); p[1] = new Pt(d[i + 2], d[i + 3]); p[2] = new Pt(d[i + 4], d[i + 5]); i += 6; cubic(s, p); break;
                    case 'Z': if (open) end(s, 1); open = false; break;
                }
            }
            if (open) end(s, 0);
            ((delegate* unmanaged[Stdcall]<IntPtr, int>)Slot(s, 9))(s); Free(ref s);
            return g;
        }
        public static Box Bounds(IntPtr g) { Box b; ((delegate* unmanaged[Stdcall]<IntPtr, Mat*, Box*, int>)Slot(g, 4))(g, null, &b); return b; }
    }

    // Something to draw on: the window, or a picture kept on the graphics card
    public sealed unsafe class Target : IDisposable
    {
        public IntPtr At; IntPtr solid, bitmap;
        public int Wide { get; private set; } public int High { get; private set; }
        readonly Dictionary<Gradient, IntPtr> made = new Dictionary<Gradient, IntPtr>();
        Target(IntPtr at, int w, int h) { At = at; Wide = w; High = h; ((delegate* unmanaged[Stdcall]<IntPtr, float, float, void>)D2D.Slot(at, 51))(at, 96, 96); }

        public static Target Window(IntPtr hwnd, int w, int h)
        {
            D2D.Start();
            int* r = stackalloc int[7]; for (int i = 0; i < 7; i++) r[i] = 0;
            long* p = stackalloc long[3]; p[0] = (long)hwnd; ((int*)p)[2] = w; ((int*)p)[3] = h; ((int*)p)[4] = 1; ((int*)p)[5] = 0;
            IntPtr t; D2D.Must(((delegate* unmanaged[Stdcall]<IntPtr, int*, long*, IntPtr*, int>)D2D.Slot(D2D.Factory, 14))(D2D.Factory, r, p, &t), "The window's drawing");
            return new Target(t, w, h);
        }
        public Target Picture(int w, int h)
        {
            float* size = stackalloc float[2]; size[0] = w; size[1] = h; int* px = stackalloc int[2]; px[0] = w; px[1] = h; int* f = stackalloc int[2]; f[0] = 87; f[1] = 1;
            IntPtr t; D2D.Must(((delegate* unmanaged[Stdcall]<IntPtr, float*, int*, int*, int, IntPtr*, int>)D2D.Slot(At, 12))(At, size, px, f, 0, &t), "A picture");
            return new Target(t, w, h);
        }
        IntPtr Bitmap { get { if (bitmap == IntPtr.Zero) { IntPtr b; D2D.Must(((delegate* unmanaged[Stdcall]<IntPtr, IntPtr*, int>)D2D.Slot(At, 57))(At, &b), "A picture"); bitmap = b; } return bitmap; } }
        public void Resize(int w, int h) { int* p = stackalloc int[2]; p[0] = w; p[1] = h; D2D.Must(((delegate* unmanaged[Stdcall]<IntPtr, int*, int>)D2D.Slot(At, 58))(At, p), "The window's drawing"); Wide = w; High = h; }
        public void Dispose() { foreach (var b in made.Values) { var x = b; D2D.Free(ref x); } made.Clear(); D2D.Free(ref solid); D2D.Free(ref bitmap); D2D.Free(ref At); }

        public void Begin() => ((delegate* unmanaged[Stdcall]<IntPtr, void>)D2D.Slot(At, 48))(At);
        public int End() => ((delegate* unmanaged[Stdcall]<IntPtr, IntPtr, IntPtr, int>)D2D.Slot(At, 49))(At, IntPtr.Zero, IntPtr.Zero);
        public void Clear(Rgba c) => ((delegate* unmanaged[Stdcall]<IntPtr, Rgba*, void>)D2D.Slot(At, 47))(At, &c);
        public void Set(Mat m) => ((delegate* unmanaged[Stdcall]<IntPtr, Mat*, void>)D2D.Slot(At, 30))(At, &m);
        public void Clip(Box b) => ((delegate* unmanaged[Stdcall]<IntPtr, Box*, int, void>)D2D.Slot(At, 45))(At, &b, 1);
        public void Unclip() => ((delegate* unmanaged[Stdcall]<IntPtr, void>)D2D.Slot(At, 46))(At);

        public IntPtr Solid(Rgba c)
        {
            if (solid == IntPtr.Zero) { IntPtr b; D2D.Must(((delegate* unmanaged[Stdcall]<IntPtr, Rgba*, IntPtr, IntPtr*, int>)D2D.Slot(At, 8))(At, &c, IntPtr.Zero, &b), "A colour"); return solid = b; }
            ((delegate* unmanaged[Stdcall]<IntPtr, Rgba*, void>)D2D.Slot(solid, 8))(solid, &c); return solid;
        }
        public IntPtr Shade(bool radial, float[] at, Stop[] stops)
        {
            var all = stops; if (D2D.Wine) { all = (Stop[])all.Clone(); for (int i = 0; i < all.Length; i++) { all[i].C.R *= all[i].C.A; all[i].C.G *= all[i].C.A; all[i].C.B *= all[i].C.A; } }
            IntPtr set, x; fixed (Stop* s = all) D2D.Must(((delegate* unmanaged[Stdcall]<IntPtr, Stop*, int, int, int, IntPtr*, int>)D2D.Slot(At, 9))(At, s, all.Length, 0, 0, &set), "A gradient");
            float* p = stackalloc float[6]; p[0] = at[0]; p[1] = at[1]; if (radial) { p[2] = p[3] = 0; p[4] = at[2]; p[5] = at[3]; } else { p[2] = at[2]; p[3] = at[3]; }
            D2D.Must(((delegate* unmanaged[Stdcall]<IntPtr, float*, IntPtr, IntPtr, IntPtr*, int>)D2D.Slot(At, radial ? 11 : 10))(At, p, IntPtr.Zero, set, &x), "A gradient");
            D2D.Free(ref set); return x;
        }
        public static void Opacity(IntPtr brush, float much) => ((delegate* unmanaged[Stdcall]<IntPtr, float, void>)D2D.Slot(brush, 4))(brush, much);
        // A gradient over a box. It is made once in a square of one, and stretched to where it is wanted
        public IntPtr Shade(Gradient g, Box b, double opacity)
        {
            if (!made.TryGetValue(g, out var brush)) made[g] = brush = Shade(g.Radial, g.Radial ? new[] { g.X1, g.Y1, g.X2, g.X2 } : new[] { g.X1, g.Y1, g.X2, g.Y2 }, g.Stops);
            var m = new Mat(Math.Max(b.R - b.L, 0.001f), 0, 0, Math.Max(b.B - b.T, 0.001f), b.L, b.T);
            ((delegate* unmanaged[Stdcall]<IntPtr, Mat*, void>)D2D.Slot(brush, 5))(brush, &m); ((delegate* unmanaged[Stdcall]<IntPtr, float, void>)D2D.Slot(brush, 4))(brush, (float)opacity);
            return brush;
        }

        public void Fill(Box b, IntPtr brush) => ((delegate* unmanaged[Stdcall]<IntPtr, Box*, IntPtr, void>)D2D.Slot(At, 17))(At, &b, brush);
        public void Fill(Box b, Rgba c) => Fill(b, Solid(c));
        public void Fill(Round r, IntPtr brush) => ((delegate* unmanaged[Stdcall]<IntPtr, Round*, IntPtr, void>)D2D.Slot(At, 19))(At, &r, brush);
        public void Line(Round r, IntPtr brush, float w) => ((delegate* unmanaged[Stdcall]<IntPtr, Round*, IntPtr, float, IntPtr, void>)D2D.Slot(At, 18))(At, &r, brush, w, IntPtr.Zero);
        public void Fill(Oval o, IntPtr brush) => ((delegate* unmanaged[Stdcall]<IntPtr, Oval*, IntPtr, void>)D2D.Slot(At, 21))(At, &o, brush);
        public void Line(Oval o, IntPtr brush, float w) => ((delegate* unmanaged[Stdcall]<IntPtr, Oval*, IntPtr, float, IntPtr, void>)D2D.Slot(At, 20))(At, &o, brush, w, IntPtr.Zero);
        public void Fill(IntPtr shape, IntPtr brush) => ((delegate* unmanaged[Stdcall]<IntPtr, IntPtr, IntPtr, IntPtr, void>)D2D.Slot(At, 23))(At, shape, brush, IntPtr.Zero);
        public void Line(IntPtr shape, IntPtr brush, float w, IntPtr style) => ((delegate* unmanaged[Stdcall]<IntPtr, IntPtr, IntPtr, float, IntPtr, void>)D2D.Slot(At, 22))(At, shape, brush, w, style);
        public void Word(string s, double x, double y, int size, int weight, Rgba c)
        {
            var f = D2D.Font(size, weight); if (f == IntPtr.Zero) return;
            var b = new Box(x - 200, y - 20, x + 200, y + 20); fixed (char* p = s) ((delegate* unmanaged[Stdcall]<IntPtr, char*, int, IntPtr, Box*, IntPtr, int, int, void>)D2D.Slot(At, 27))(At, p, s.Length, f, &b, Solid(c), 0, 0);
        }
        // another picture as something to fill with. inside is where in this one it will be used, which it does not go by
        public IntPtr Brush(Target t, Mat inside)
        {
            int* p = stackalloc int[3]; p[0] = p[1] = 0; p[2] = 1; double d = inside.A * inside.D - inside.B * inside.C; var back = new Mat(inside.D / d, -inside.B / d, -inside.C / d, inside.A / d, (inside.C * inside.F - inside.D * inside.E) / d, (inside.B * inside.E - inside.A * inside.F) / d);
            byte* q = stackalloc byte[28]; *(float*)q = 1; *(Mat*)(q + 4) = back; IntPtr b; D2D.Must(((delegate* unmanaged[Stdcall]<IntPtr, IntPtr, int*, byte*, IntPtr*, int>)D2D.Slot(At, 7))(At, t.Bitmap, p, q, &b), "A picture"); return b;
        }
        public void Put(Target t, Box to, Box from, float opacity = 1) => ((delegate* unmanaged[Stdcall]<IntPtr, IntPtr, Box*, float, int, Box*, void>)D2D.Slot(At, 26))(At, t.Bitmap, &to, opacity, 1, &from);
    }
}
