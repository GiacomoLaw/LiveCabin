using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices;

namespace LiveCabin
{
    // The sentences that are said on any flight come inside the app (web/voices, a file for each voice), made small with Opus. Each is the first twelve
    // bytes of its name, how many samples it has and how many bytes follow, and then pieces of 60 milliseconds, each with its length ahead of it
    static unsafe class Opus
    {
        [DllImport("opus.dll", CallingConvention = CallingConvention.Cdecl)] static extern IntPtr opus_encoder_create(int rate, int channels, int use, out int error);
        [DllImport("opus.dll", CallingConvention = CallingConvention.Cdecl)] static extern int opus_encoder_ctl(IntPtr e, int what, int value);
        [DllImport("opus.dll", CallingConvention = CallingConvention.Cdecl)] static extern int opus_encode(IntPtr e, short* from, int samples, byte* to, int most);
        [DllImport("opus.dll", CallingConvention = CallingConvention.Cdecl)] static extern void opus_encoder_destroy(IntPtr e);
        [DllImport("opus.dll", CallingConvention = CallingConvention.Cdecl)] static extern IntPtr opus_decoder_create(int rate, int channels, out int error);
        [DllImport("opus.dll", CallingConvention = CallingConvention.Cdecl)] static extern int opus_decode(IntPtr d, byte* from, int length, short* to, int samples, int mend);
        [DllImport("opus.dll", CallingConvention = CallingConvention.Cdecl)] static extern void opus_decoder_destroy(IntPtr d);
        const int Rate = 24000, Piece = 1440;

        public static void Unpack(string voice, Dictionary<string, string> wanted)
        {
            using (var s = Assembly.GetExecutingAssembly().GetManifestResourceStream(voice + ".bin"))
            {
                if (s == null) return; var r = new BinaryReader(s);
                while (true)
                {
                    var id = r.ReadBytes(12); if (id.Length < 12) return; int samples = r.ReadInt32(), length = r.ReadInt32(); if (!wanted.TryGetValue(string.Concat(id.Select(b => b.ToString("x2"))), out var file)) { s.Seek(length, SeekOrigin.Current); continue; }
                    var all = r.ReadBytes(length); var o = new short[samples + Piece]; int at = 0, got = 0; var d = opus_decoder_create(Rate, 1, out int error); if (error != 0) return;
                    try { fixed (byte* p = all) fixed (short* q = o) while (at + 2 <= length && got < samples) { int n = p[at] | p[at + 1] << 8; at += 2; int k = opus_decode(d, p + at, n, q + got, Piece, 0); if (k <= 0) break; got += k; at += n; } } finally { opus_decoder_destroy(d); }
                    if (got < samples) continue; var b = new byte[samples * 2]; Buffer.BlockCopy(o, 0, b, 0, b.Length); Directory.CreateDirectory(Path.GetDirectoryName(file)); File.WriteAllBytes(file + ".new", b); if (File.Exists(file)) File.Delete(file); File.Move(file + ".new", file);
                }
            }
        }

        // all on the list that is there, a file for each voice
        public static void Pack(string list, string dir)
        {
            Directory.CreateDirectory(dir); var buffer = new byte[4000];
            foreach (var g in File.ReadAllLines(list).Select(l => l.Split('\t')).Where(l => l.Length == 2).GroupBy(l => l[0]))
                using (var w = new BinaryWriter(File.Create(Path.Combine(dir, g.Key + ".bin"))))
                    foreach (var l in g)
                    {
                        var file = Kokoro.Clip(l[0], l[1]); var b = File.ReadAllBytes(file); var x = new short[b.Length / 2]; Buffer.BlockCopy(b, 0, x, 0, x.Length * 2);
                        // (without the quiet around it, but for a little)
                        int from = 0, to = x.Length; while (from < to && Math.Abs((int)x[from]) < 300) from++; while (to > from && Math.Abs((int)x[to - 1]) < 300) to--; from = Math.Max(0, from - 1200); to = Math.Min(x.Length, to + 2400); int n = to - from; var o = new MemoryStream();
                        // (what comes out is a little behind what goes in: that much more goes in at the end)
                        var e = opus_encoder_create(Rate, 1, 2048, out int error); if (error != 0) throw new InvalidOperationException("Opus " + error); opus_encoder_ctl(e, 4002, 16000); opus_encoder_ctl(e, 4010, 10); opus_encoder_ctl(e, 4024, 3001);
                        var part = new short[Piece]; fixed (short* p = part) fixed (byte* q = buffer) for (int at = 0; at < n; at += Piece) { for (int i = 0; i < Piece; i++) part[i] = at + i < n ? x[from + at + i] : (short)0; int k = opus_encode(e, p, Piece, q, buffer.Length); if (k < 0) throw new InvalidOperationException("Opus " + k); o.WriteByte((byte)k); o.WriteByte((byte)(k >> 8)); o.Write(buffer, 0, k); }
                        opus_encoder_destroy(e); var name = Path.GetFileNameWithoutExtension(file); for (int i = 0; i < 24; i += 2) w.Write(Convert.ToByte(name.Substring(i, 2), 16)); w.Write(n); w.Write((int)o.Length); w.Write(o.ToArray());
                    }
        }
    }
}
