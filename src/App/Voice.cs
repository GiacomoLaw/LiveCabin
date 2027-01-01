using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;

namespace LiveCabin
{
    // Reads the announcements aloud: a two-tone chime, and then what was said. All of it is made before the flight (Kokoro.cs), so that here it is only
    // played. What is not there is read by the voices that Windows has: a woman's or a man's for the crew, and another for the flight deck
    sealed class Voice : IDisposable
    {
        sealed class Said { public string Voice, Plain, Text; public string[] Parts; public DateTime At; }
        readonly LinkedList<Said> line = new LinkedList<Said>(); readonly AutoResetEvent come = new AutoResetEvent(false); Thread reader; volatile bool over; volatile int run; volatile float loud = .8f;
        // how far making them has got, in words; told on the thread this was made on
        public Action<string> Word; readonly SynchronizationContext home = SynchronizationContext.Current;
        public double Loud { get => loud; set => loud = (float)Math.Max(0, Math.Min(1, value)); }

        // ---------- made ready ----------
        Process maker; string wanted = ""; int tries; System.Windows.Forms.Timer again;
        public void Prepare(string list)
        {
            again?.Stop(); wanted = list; tries = 0; Begin();
        }
        // (a moment later, as it may be in the middle of being told to do this)
        void Told(string s) => home?.Post(_ => Word?.Invoke(s), null);
        bool All() => wanted.Split('\n').Select(l => l.Split('\t')).All(l => l.Length < 2 || File.Exists(Kokoro.Clip(l[0], l[1])));
        void Begin()
        {
            Stop(); if (wanted == "" || All()) { Told(""); return; }
            try
            {
                Directory.CreateDirectory(Kokoro.Dir); var f = Path.Combine(Kokoro.Dir, "list.txt"); File.WriteAllText(f, wanted);
                var p = new Process { StartInfo = new ProcessStartInfo(Application.ExecutablePath, $"--voice \"{f}\" {Process.GetCurrentProcess().Id}") { UseShellExecute = false, RedirectStandardOutput = true, CreateNoWindow = true }, EnableRaisingEvents = true };
                p.OutputDataReceived += (_, e) => { var s = e.Data; home?.Post(x => { if (p != maker) return; if (s != null) Heard(s); }, null); };
                p.Exited += (_, __) => home?.Post(x => { if (p == maker) Ended(); }, null);
                p.Start(); maker = p; Performance.Last(p); p.BeginOutputReadLine(); Told("Getting the voices ready");
            }
            catch (Exception e) { Program.Wrong(e); Told(""); }
        }
        void Heard(string s)
        {
            var w = s.Trim().Split(' ');
            if (w[0] == "get") Told($"Getting the voice once, {w[1]}%"); else if (w[0] == "made") Told($"Recording the crew, {w[1]} of {w[2]}");
        }
        void Ended()
        {
            maker = null; if (wanted == "" || All()) { Told(""); return; }
            // (no connection, perhaps: a few more goes, each a good while after the last)
            Told("Windows' voice for now"); if (++tries > 5) return; if (again == null) { again = new System.Windows.Forms.Timer(); again.Tick += (_, __) => { again.Stop(); Begin(); }; } again.Interval = 60000 * tries; again.Start();
        }
        void Stop() { var p = maker; maker = null; if (p != null) try { if (!p.HasExited) p.Kill(); p.Dispose(); } catch (Exception) { } }

        // ---------- played ----------
        public void Say(string text, string[] parts, string voice, string plain)
        {
            lock (line) { line.AddLast(new Said { Text = text, Parts = parts, Voice = voice, Plain = plain, At = DateTime.UtcNow }); while (line.Count > 3) line.RemoveFirst(); }
            if (reader == null) { reader = new Thread(Read) { IsBackground = true, Name = "Voice" }; reader.SetApartmentState(ApartmentState.STA); reader.Start(); } come.Set();
        }
        // the chime by itself
        public void Chime() => Say("", new string[0], "", "chime");
        public void Hush() { run++; lock (line) line.Clear(); }
        public void Dispose() { over = true; Hush(); come.Set(); again?.Dispose(); Stop(); }
        void Read()
        {
            while (!over)
            {
                Said s = null; lock (line) if (line.Count > 0) { s = line.First.Value; line.RemoveFirst(); }
                if (s == null) { come.WaitOne(); continue; }
                // (one that has waited too long, as when time goes by faster, is left out)
                if ((DateTime.UtcNow - s.At).TotalSeconds > 45) continue; int me = run;
                try { var there = s.Parts.Select(p => Kokoro.Clip(s.Voice, p)).Where(File.Exists).ToList(); if (there.Count < s.Parts.Length && maker != null) there.Clear(); // (not half of it while the rest is being made)
                    Play(Sound(there, s.Plain == "deck"), () => over || me != run); if (there.Count == 0 && s.Plain != "chime" && !over && me == run) Windows(s, () => over || me != run); } catch (Exception e) { Program.Wrong(e); }
            }
        }
        const int Rate = 24000;
        // the chime and the sentences after it, as the loudspeakers of a cabin have them: no deep or very high notes, and evened out; the flight deck's has less still
        static float[] Sound(List<string> clips, bool deck)
        {
            var all = new List<float>(Rate * 20); void Tone(double hz, double at, double[] to) { for (int i = 0; i < Rate * 1.45; i++) { double t = i / (double)Rate; to[(int)(at * Rate) + i] += Math.Sin(2 * Math.PI * hz * t) * .22 * (t < .02 ? t / .02 : Math.Pow(.001 / .22, (t - .02) / 1.38)); } }
            var bell = new double[(int)(Rate * 2.1)]; Tone(1175, 0, bell); Tone(880, .55, bell); int start = (int)(Rate * 1.6); foreach (var b in bell) all.Add((float)b);
            var low = new Filter(deck ? 330 : 210, true); var high = new Filter(deck ? 3600 : 5600, false); double level = 0; int at = start;
            foreach (var f in clips)
            {
                // (without the quiet before and after it: how long there is between two sentences is settled here)
                var b = File.ReadAllBytes(f); int from = 0, to = b.Length & ~1; bool Quiet(int i) => Math.Abs((int)(short)(b[i] | b[i + 1] << 8)) < 300; while (from < to && Quiet(from)) from += 2; while (to > from && Quiet(to - 2)) to -= 2; from = Math.Max(0, from - 2400); to = Math.Min(b.Length & ~1, to + 4800);
                for (int i = from; i < to; i += 2, at++)
                {
                    double x = high.Next(low.Next((short)(b[i] | b[i + 1] << 8) / 32768.0)), a = Math.Abs(x); level += (a - level) * (a > level ? .014 : .00017);
                    double gain = level > .05 ? Math.Pow(.05 / level, .55) : 1; x = Math.Tanh(x * gain * (deck ? 2.6 : 2.3)); if (at < all.Count) all[at] += (float)x; else all.Add((float)x);
                }
                for (int i = 0; i < Rate * .25; i++, at++) if (at >= all.Count) all.Add(0);
            }
            return all.ToArray();
        }
        sealed class Filter
        {
            readonly double a, b, c, d, e; double x1, x2, y1, y2;
            public Filter(double hz, bool above) { double w = 2 * Math.PI * hz / Rate, s = Math.Sin(w) / 1.414, k = Math.Cos(w), n = 1 + s; if (above) { a = c = (1 + k) / 2 / n; b = -(1 + k) / n; } else { a = c = (1 - k) / 2 / n; b = (1 - k) / n; } d = -2 * k / n; e = (1 - s) / n; }
            public double Next(double x) { double y = a * x + b * x1 + c * x2 - d * y1 - e * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; }
        }

        [StructLayout(LayoutKind.Sequential, Pack = 2)] struct Format { public ushort Tag, Channels; public uint Rate, Bytes; public ushort Align, Bits, Extra; }
        [StructLayout(LayoutKind.Sequential)] struct Head { public IntPtr Data; public uint Length, Recorded; public IntPtr User; public uint Flags, Loops; public IntPtr Next, Own; }
        [DllImport("winmm.dll")] static extern int waveOutOpen(out IntPtr o, uint device, ref Format f, IntPtr back, IntPtr user, uint how); [DllImport("winmm.dll")] static extern int waveOutPrepareHeader(IntPtr o, IntPtr h, int size); [DllImport("winmm.dll")] static extern int waveOutWrite(IntPtr o, IntPtr h, int size); [DllImport("winmm.dll")] static extern int waveOutUnprepareHeader(IntPtr o, IntPtr h, int size); [DllImport("winmm.dll")] static extern int waveOutReset(IntPtr o); [DllImport("winmm.dll")] static extern int waveOutClose(IntPtr o);
        [DllImport("avrt.dll", CharSet = CharSet.Unicode)] static extern IntPtr AvSetMmThreadCharacteristics(string task, ref uint index); [DllImport("avrt.dll")] static extern bool AvRevertMmThreadCharacteristics(IntPtr h);
        // a little at a time, so that the slider works on what is being said
        void Play(float[] sound, Func<bool> stop)
        {
            const int Block = 1200, Many = 6; var f = new Format { Tag = 1, Channels = 1, Rate = Rate, Bytes = Rate * 2, Align = 2, Bits = 16 }; if (waveOutOpen(out var o, 0xffffffff, ref f, IntPtr.Zero, IntPtr.Zero, 0) != 0) return;
            // (the app is below everything else while X-Plane is in front, and this little must still be in time)
            uint task = 0; IntPtr audio = IntPtr.Zero; try { audio = AvSetMmThreadCharacteristics("Audio", ref task); } catch (Exception) { }
            int size = Marshal.SizeOf(typeof(Head)); var heads = new IntPtr[Many]; var data = new IntPtr[Many]; var b = new short[Block]; var used = new bool[Many]; float now = loud;
            try
            {
                for (int i = 0; i < Many; i++) { data[i] = Marshal.AllocHGlobal(Block * 2); heads[i] = Marshal.AllocHGlobal(size); Marshal.StructureToPtr(new Head { Data = data[i], Length = Block * 2 }, heads[i], false); waveOutPrepareHeader(o, heads[i], size); }
                bool Free(int i) => !used[i] || ((Head)Marshal.PtrToStructure(heads[i], typeof(Head))).Flags % 2 == 1;
                for (int at = 0, i = 0; at < sound.Length && !stop(); i = (i + 1) % Many)
                {
                    while (!Free(i) && !stop()) Thread.Sleep(15); if (stop()) break; float to = loud;
                    for (int k = 0; k < Block; k++, at++) { now += (to - now) * .004f; b[k] = (short)(Math.Max(-1, Math.Min(1, at < sound.Length ? sound[at] * now * now * 1.3f : 0)) * 32000); }
                    Marshal.Copy(b, 0, data[i], Block); waveOutWrite(o, heads[i], size); used[i] = true;
                }
                for (int i = 0; i < Many; i++) while (!Free(i) && !stop()) Thread.Sleep(15);
            }
            finally { waveOutReset(o); for (int i = 0; i < Many; i++) { waveOutUnprepareHeader(o, heads[i], size); Marshal.FreeHGlobal(heads[i]); Marshal.FreeHGlobal(data[i]); } waveOutClose(o); if (audio != IntPtr.Zero) AvRevertMmThreadCharacteristics(audio); }
        }

        // ---------- the voices of Windows ----------
        dynamic sp; bool tried; readonly Dictionary<string, object> voices = new Dictionary<string, object>();
        void Start()
        {
            if (tried) return; tried = true;
            try
            {
                sp = Activator.CreateInstance(Type.GetTypeFromProgID("SAPI.SpVoice")); var all = new List<dynamic>();
                // (the newer voices of Windows are kept in a place of their own)
                foreach (var id in new[] { @"HKEY_LOCAL_MACHINE\SOFTWARE\Microsoft\Speech_OneCore\Voices", @"HKEY_LOCAL_MACHINE\SOFTWARE\Microsoft\Speech\Voices" })
                    try { dynamic c = Activator.CreateInstance(Type.GetTypeFromProgID("SAPI.SpObjectTokenCategory")); c.SetId(id, false); foreach (dynamic t in c.EnumerateTokens("", "")) all.Add(t); } catch (Exception) { }
                object Best(string gender, object not) { object best = null; int top = -1; foreach (var t in all) { string l = "", g = ""; try { l = t.GetAttribute("Language"); g = t.GetAttribute("Gender"); } catch (Exception) { continue; } int s = (l.StartsWith("809") ? 4 : l.EndsWith("09") ? 2 : 0) + (string.Equals(g, gender, StringComparison.OrdinalIgnoreCase) ? 3 : 0) - (ReferenceEquals(t, not) ? 1 : 0); if (s > top) { top = s; best = t; } } return best; }
                voices["her"] = Best("Female", null); voices["him"] = Best("Male", null); voices["deck"] = Best("Male", voices["him"]);
            }
            catch (Exception) { sp = null; }
        }
        void Windows(Said s, Func<bool> stop)
        {
            Start(); if (sp == null) return;
            try { if (voices.TryGetValue(s.Plain, out var v) && v != null) { try { sp.Voice = (dynamic)v; } catch (Exception) { } } sp.Volume = (int)(loud * 100); sp.Speak(s.Text, 1 | 16); while (!(bool)sp.WaitUntilDone(100)) { sp.Volume = (int)(loud * 100); if (stop()) { sp.Speak("", 1 | 2); break; } } } catch (Exception) { }
        }
    }
}
