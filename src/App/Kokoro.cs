using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Net.Http;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using LiveCabin.Core;

namespace LiveCabin
{
    // Makes sentences into sound with Kokoro, a small neural voice, as PilotCentre does. It is a program of its own (LiveCabin.exe --voice), which
    // makes what is on a list, puts each in a file and is gone again, with all the memory it took: one thread, and below everything else on the PC.
    // eSpeak NG says how the words are pronounced, ONNX Runtime runs the voice. The voice itself (about 90 MB) comes from Hugging Face, once
    static unsafe class Kokoro
    {
        public static string Dir => Path.Combine(Program.Folder, "voice");
        const string From = "https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/", Model = "onnx/model_quantized.onnx", ModelSha = "fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478";
        const int Rate = 24000, Most = 300; // megabytes of sentences that are kept

        // where a sentence by a voice is, or will be: 16 bits a sample, 24000 a second, and nothing else
        public static string Clip(string voice, string text) { using (var h = SHA256.Create()) return Path.Combine(Dir, "said", voice, string.Concat(h.ComputeHash(Encoding.UTF8.GetBytes(text)).Take(12).Select(b => b.ToString("x2"))) + ".pcm"); }

        // (gone at once: the libraries have nothing worth tidying up, and not all of them can do it in any order)
        [DllImport("kernel32.dll")] static extern IntPtr GetCurrentProcess(); [DllImport("kernel32.dll")] static extern bool TerminateProcess(IntPtr p, uint code);
        public static void Leave(int code) => TerminateProcess(GetCurrentProcess(), (uint)code);

        // what is on the list: a voice, a tab and a sentence on every line. Tells on the way how far it is
        public static int Make(string list, int parent)
        {
            void Tell(string s) { Console.Out.WriteLine(s); Console.Out.Flush(); }
            try
            {
                Performance.Last(Process.GetCurrentProcess()); Process app = null; try { app = Process.GetProcessById(parent); } catch (Exception) { } bool Alone() => parent > 0 && (app == null || app.HasExited);
                var all = File.ReadAllLines(list).Select(l => l.Split('\t')).Where(l => l.Length == 2).ToList(); var todo = all.Where(l => !File.Exists(Clip(l[0], l[1]))).ToList();
                foreach (var l in all) { var f = Clip(l[0], l[1]); if (File.Exists(f)) try { File.SetLastWriteTimeUtc(f, DateTime.UtcNow); } catch (Exception) { } }
                // (most of it comes inside the app, recorded already)
                if (todo.Count > 0) { Libraries("opus.dll"); foreach (var g in todo.GroupBy(l => l[0])) Opus.Unpack(g.Key, g.ToDictionary(l => Path.GetFileNameWithoutExtension(Clip(l[0], l[1])), l => Clip(l[0], l[1]))); todo = todo.Where(l => !File.Exists(Clip(l[0], l[1]))).ToList(); }
                if (todo.Count > 0)
                {
                    var model = Fetch(Model, ModelSha, 0, p => Tell("get " + p), Alone); var words = Fetch("tokenizer.json", null, 0, null, Alone);
                    var vocab = ((Dictionary<string, object>)Json.Get(Json.Get(Json.Parse(File.ReadAllText(words)), "model"), "vocab")).ToDictionary(x => x.Key, x => (long)(double)x.Value);
                    Libraries("vcruntime140.dll", "vcruntime140_1.dll", "msvcp140.dll", "msvcp140_1.dll", "onnxruntime.dll", "espeak-ng.dll"); var run = new Runner(model); int n = 0;
                    foreach (var g in todo.Select((l, i) => (l, i)))
                    {
                        if (Alone()) return 1;
                        Tell($"made {n} {todo.Count}"); var (voice, text) = (g.l[0], g.l[1]); var style = File.ReadAllBytes(Fetch($"voices/{voice}.bin", null, 510 * 256 * 4, null, Alone));
                        var ids = new List<long> { 0 }; foreach (char c in Sounds(text, voice[0] == 'a')) if (ids.Count < 509 && vocab.TryGetValue(c.ToString(), out var id)) ids.Add(id); ids.Add(0);
                        var like = new float[256]; Buffer.BlockCopy(style, Math.Min(Math.Max(ids.Count - 2, 0), 509) * 1024, like, 0, 1024);
                        var wave = run.Say(ids.ToArray(), like); var to = new byte[wave.Length * 2]; for (int i = 0; i < wave.Length; i++) { short v = (short)(Math.Max(-1, Math.Min(1, wave[i])) * 32767); to[2 * i] = (byte)v; to[2 * i + 1] = (byte)(v >> 8); }
                        var f = Clip(voice, text); Directory.CreateDirectory(Path.GetDirectoryName(f)); File.WriteAllBytes(f + ".new", to); if (File.Exists(f)) File.Delete(f); File.Move(f + ".new", f); n++;
                    }
                }
                // (the ones that were longest not of any use go)
                long kept = 0; foreach (var f in new DirectoryInfo(Path.Combine(Dir, "said")).GetFiles("*", SearchOption.AllDirectories).OrderByDescending(f => f.LastWriteTimeUtc)) if ((kept += f.Length) > Most * 1048576L) f.Delete();
                Tell("done"); return 0;
            }
            catch (Exception e) { Program.Wrong(e); Tell("failed"); return 1; }
        }

        // ---------- what it needs ----------
        static string Fetch(string name, string sha, long size, Action<int> tell, Func<bool> alone)
        {
            var f = Path.Combine(Dir, name.Replace('/', Path.DirectorySeparatorChar)); if (File.Exists(f) && (size == 0 || new FileInfo(f).Length == size)) return f;
            Directory.CreateDirectory(Path.GetDirectoryName(f)); var part = f + ".new";
            using (var http = new HttpClient { Timeout = TimeSpan.FromMinutes(2) }) using (var r = http.GetAsync(From + name, HttpCompletionOption.ResponseHeadersRead).Result)
            {
                r.EnsureSuccessStatusCode(); long all = r.Content.Headers.ContentLength ?? 0, got = 0; int last = -1;
                using (var s = r.Content.ReadAsStreamAsync().Result) using (var o = File.Create(part))
                {
                    var b = new byte[65536];
                    while (true)
                    {
                        var read = s.ReadAsync(b, 0, b.Length); if (!read.Wait(40000)) throw new IOException("The voice stopped coming"); if (read.Result == 0) break; o.Write(b, 0, read.Result); got += read.Result;
                        int p = all > 0 ? (int)(100 * got / all) : 0; if (p != last) { last = p; tell?.Invoke(p); if (alone()) throw new OperationCanceledException(); }
                    }
                }
                if (all > 0 && got != all || size > 0 && got != size) throw new InvalidDataException("Not all of the voice came: " + name);
            }
            if (sha != null) using (var h = SHA256.Create()) using (var s = File.OpenRead(part)) if (string.Concat(h.ComputeHash(s).Select(x => x.ToString("x2"))) != sha) throw new InvalidDataException("The voice is not the one it should be");
            if (File.Exists(f)) File.Delete(f); File.Move(part, f); return f;
        }

        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)] static extern IntPtr LoadLibraryEx(string path, IntPtr none, uint how);
        // (they come inside the app, and are put on the disk the first time)
        static readonly HashSet<string> loaded = new HashSet<string>();
        public static void Libraries(params string[] wanted)
        {
            string name; using (var r = new StreamReader(Program.Open("speech.txt"))) name = r.ReadToEnd().Trim(); var dir = Path.Combine(Program.Folder, "engine", "speech-" + name);
            if (!File.Exists(Path.Combine(dir, "ready")))
            {
                Directory.CreateDirectory(dir);
                using (var z = new GZipStream(Program.Open("speech.bin"), CompressionMode.Decompress)) using (var r = new BinaryReader(z))
                    while (true) { var head = r.ReadBytes(8); if (head.Length < 8) break; var f = Path.Combine(dir, Encoding.UTF8.GetString(r.ReadBytes(BitConverter.ToInt32(head, 0))).Replace('/', Path.DirectorySeparatorChar)); Directory.CreateDirectory(Path.GetDirectoryName(f)); File.WriteAllBytes(f, r.ReadBytes(BitConverter.ToInt32(head, 4))); }
                File.WriteAllText(Path.Combine(dir, "ready"), "");
            }
            foreach (var l in wanted) if (loaded.Add(l) && LoadLibraryEx(Path.Combine(dir, l), IntPtr.Zero, 8) == IntPtr.Zero && !l.StartsWith("vc") && !l.StartsWith("ms")) throw new InvalidOperationException($"{l} could not be loaded ({Marshal.GetLastWin32Error()})");
            if (wanted.Contains("espeak-ng.dll") && espeak_Initialize(1, 0, Utf(dir), 0x8000) < 0) throw new InvalidOperationException("How English is pronounced could not be read");
        }

        // ---------- how it is pronounced (as kokoro-js has it, so that it sounds the same) ----------
        [DllImport("espeak-ng.dll", CallingConvention = CallingConvention.Cdecl)] static extern int espeak_Initialize(int output, int length, byte[] path, int how);
        [DllImport("espeak-ng.dll", CallingConvention = CallingConvention.Cdecl)] static extern int espeak_SetVoiceByName(byte[] name);
        [DllImport("espeak-ng.dll", CallingConvention = CallingConvention.Cdecl)] static extern IntPtr espeak_TextToPhonemes(ref IntPtr text, int utf8, int ipa);
        static byte[] Utf(string s) => Encoding.UTF8.GetBytes(s + "\0");
        static string Text(IntPtr p) { int n = 0; while (Marshal.ReadByte(p, n) != 0) n++; var b = new byte[n]; Marshal.Copy(p, b, 0, n); return Encoding.UTF8.GetString(b); }
        static string Plain(string s)
        {
            string R(string t, string a, string b) => Regex.Replace(t, a, b);
            s = s.Replace('\u2018', '\'').Replace('\u2019', '\'').Replace('\u201c', '"').Replace('\u201d', '"'); s = R(s, @"  +", " "); s = R(s, @"\bD[Rr]\.(?= [A-Z])", "Doctor"); s = R(s, @"\bMr\.", "Mister"); s = R(s, @"\bMs\.", "Miss"); s = R(s, @"\bMrs\.", "Mrs"); s = R(s, @"(?<=\d),(?=\d)", ""); s = R(s, @"(?<=\d)-(?=\d)", " to ");
            s = R(s, @"(?<=[BCDFGHJ-NP-TV-Z])'?s\b", "'S"); s = R(s, @"(?<=X')S\b", "s"); return s.Trim();
        }
        static string Sounds(string text, bool american)
        {
            espeak_SetVoiceByName(Utf(american ? "en-us" : "en")); var o = new StringBuilder(); string t = Plain(text); int at = 0;
            void Say(string w) { if (w == "") return; var h = Marshal.AllocHGlobal(Encoding.UTF8.GetByteCount(w) + 1); var b = Utf(w); Marshal.Copy(b, 0, h, b.Length); var p = h; var parts = new List<string>(); while (p != IntPtr.Zero) { var r = espeak_TextToPhonemes(ref p, 1, 2); if (r == IntPtr.Zero) break; var s = Text(r).Trim(); if (s != "") parts.Add(s); } Marshal.FreeHGlobal(h); o.Append(string.Join(" ", parts)); }
            foreach (Match m in Regex.Matches(t, @"(\s*[;:,.!?¡¿—…""«»“”(){}\[\]]+\s*)+")) { Say(t.Substring(at, m.Index - at)); o.Append(m.Value); at = m.Index + m.Length; } Say(t.Substring(at));
            var q = o.ToString().Replace("ʲ", "j").Replace("r", "ɹ").Replace("x", "k").Replace("ɬ", "l"); q = Regex.Replace(q, "(?<=[a-zɹː])(?=hˈʌndɹɪd)", " "); q = Regex.Replace(q, @" z(?=[;:,.!?¡¿—…""«»“” ]|$)", "z"); if (american) q = Regex.Replace(q, "(?<=nˈaɪn)ti(?!ː)", "di"); return q.Trim();
        }

        // ---------- the voice ----------
        // ONNX Runtime by its C functions, which are in a table: the numbers are their places in it (onnxruntime_c_api.h, 1.20)
        sealed class Runner
        {
            [DllImport("onnxruntime.dll")] static extern IntPtr* OrtGetApiBase();
            [UnmanagedFunctionPointer(CallingConvention.StdCall)] delegate IntPtr* Api_(uint version);
            [UnmanagedFunctionPointer(CallingConvention.StdCall)] delegate IntPtr One(IntPtr a); [UnmanagedFunctionPointer(CallingConvention.StdCall)] delegate IntPtr Out(out IntPtr a); [UnmanagedFunctionPointer(CallingConvention.StdCall)] delegate IntPtr Int(IntPtr a, int b); [UnmanagedFunctionPointer(CallingConvention.StdCall)] delegate IntPtr Get(IntPtr a, out IntPtr b);
            [UnmanagedFunctionPointer(CallingConvention.StdCall)] delegate IntPtr Env_(int level, byte[] name, out IntPtr env); [UnmanagedFunctionPointer(CallingConvention.StdCall)] delegate IntPtr Session_(IntPtr env, [MarshalAs(UnmanagedType.LPWStr)] string path, IntPtr how, out IntPtr session); [UnmanagedFunctionPointer(CallingConvention.StdCall)] delegate IntPtr Info_(int kind, int mem, out IntPtr info);
            [UnmanagedFunctionPointer(CallingConvention.StdCall)] delegate IntPtr Tensor_(IntPtr info, void* data, UIntPtr bytes, long* shape, UIntPtr sizes, int type, out IntPtr value); [UnmanagedFunctionPointer(CallingConvention.StdCall)] delegate IntPtr Run_(IntPtr session, IntPtr how, IntPtr* names, IntPtr* values, UIntPtr n, IntPtr* outs, UIntPtr m, IntPtr* results); [UnmanagedFunctionPointer(CallingConvention.StdCall)] delegate IntPtr Count_(IntPtr shape, out UIntPtr n);
            readonly IntPtr* api; readonly IntPtr session, info, names, style, speed, wave; T F<T>(int i) => Marshal.GetDelegateForFunctionPointer<T>(api[i]);
            void Must(IntPtr status) { if (status == IntPtr.Zero) return; var s = Text(F<One>(2)(status)); F<One>(93)(status); throw new InvalidOperationException("The voice: " + s); }
            static IntPtr Name(string s) { var b = Utf(s); var p = Marshal.AllocHGlobal(b.Length); Marshal.Copy(b, 0, p, b.Length); return p; }
            public Runner(string model)
            {
                api = Marshal.GetDelegateForFunctionPointer<Api_>(OrtGetApiBase()[0])(20); if (api == null) throw new InvalidOperationException("What runs the voice is another version");
                Must(F<Env_>(3)(3, Utf("voice"), out var env)); Must(F<Out>(10)(out var how));
                // (one thread, and no more memory held on to than it takes)
                Must(F<Int>(24)(how, 1)); Must(F<Int>(25)(how, 1)); Must(F<Int>(23)(how, 99)); Must(F<One>(17)(how)); Must(F<One>(19)(how));
                Must(F<Session_>(7)(env, model, how, out session)); Must(F<Info_>(69)(1, 0, out info)); names = Name("input_ids"); style = Name("style"); speed = Name("speed"); wave = Name("waveform");
            }
            IntPtr Tensor(void* data, int bytes, long* shape, int sizes, int type) { Must(F<Tensor_>(49)(info, data, (UIntPtr)(uint)bytes, shape, (UIntPtr)(uint)sizes, type, out var v)); return v; }
            public float[] Say(long[] ids, float[] like)
            {
                float one = 1; long* a = stackalloc long[] { 1, ids.Length }, b = stackalloc long[] { 1, 256 }, c = stackalloc long[] { 1 }; IntPtr* n = stackalloc IntPtr[] { names, style, speed }, v = stackalloc IntPtr[3], o = stackalloc IntPtr[] { wave }, r = stackalloc IntPtr[1]; r[0] = IntPtr.Zero;
                fixed (long* i = ids) fixed (float* l = like)
                {
                    v[0] = Tensor(i, ids.Length * 8, a, 2, 7); v[1] = Tensor(l, 1024, b, 2, 1); v[2] = Tensor(&one, 4, c, 1, 1);
                    Must(F<Run_>(9)(session, IntPtr.Zero, n, v, (UIntPtr)3, o, (UIntPtr)1, r)); Must(F<Get>(65)(r[0], out var shape)); Must(F<Count_>(64)(shape, out var count)); F<One>(99)(shape); Must(F<Get>(51)(r[0], out var data));
                    var w = new float[(int)count]; Marshal.Copy(data, w, 0, w.Length); F<One>(96)(r[0]); for (int k = 0; k < 3; k++) F<One>(96)(v[k]); return w;
                }
            }
        }
    }
}
