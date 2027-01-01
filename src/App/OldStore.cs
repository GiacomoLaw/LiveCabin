using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;
using LiveCabin.Core;

namespace LiveCabin
{
    // Reads one value out of where a browser keeps what its pages put by: LevelDB. Its tables (.ldb) are blocks of keys with their values, most of them
    // packed with Snappy, and its log (.log) is the newest of it, as it came. Of each key the one with the highest number counts
    static class OldStore
    {
        public static string Find(string dir, string key)
        {
            string best = null; ulong top = 0; var want = Encoding.GetEncoding(28591).GetBytes(key);
            void Take(byte[] k, int n, byte[] v, int at, int size, ulong order) { if (n != want.Length || size < 3 || order < top) return; for (int i = 0; i < n; i++) if (k[i] != want[i]) return; var s = v[at] == 1 ? Encoding.GetEncoding(28591).GetString(v, at + 1, size - 1) : Encoding.Unicode.GetString(v, at + 1, size - 1); try { Json.Parse(s); best = s; top = order; } catch (Exception) { } }
            try
            {
                foreach (var f in new DirectoryInfo(dir).GetFiles())
                    try
                    {
                        if (f.Extension != ".ldb" && f.Extension != ".log") continue; byte[] b; using (var s = new FileStream(f.FullName, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete)) { b = new byte[s.Length]; int got = 0, r; while (got < b.Length && (r = s.Read(b, got, b.Length - got)) > 0) got += r; }
                        if (f.Extension == ".log") Log(b, Take); else Table(b, Take);
                    }
                    catch (Exception) { }
            }
            catch (Exception) { }
            return best;
        }
        delegate void Found(byte[] key, int n, byte[] from, int at, int size, ulong order);
        static int Var(byte[] b, ref int i) { int r = 0, s = 0; while (true) { byte c = b[i++]; r |= (c & 127) << s; s += 7; if (c < 128) return r; } }
        static ulong Order(byte[] k, int at) => BitConverter.ToUInt64(k, at) >> 8;

        static void Table(byte[] b, Found take)
        {
            int i = b.Length - 48; Var(b, ref i); Var(b, ref i); int at = Var(b, ref i), size = Var(b, ref i);
            Each(Block(b, at, size), (k, n, v, p, z) => { int q = p, a = Var(v, ref q), s = Var(v, ref q); Each(Block(b, a, s), (k2, n2, v2, p2, z2) => { if (k2[n2 - 8] == 1) take(k2, n2 - 8, v2, p2, z2, Order(k2, n2 - 8)); }); });
        }
        static byte[] Block(byte[] b, int at, int size) { if (b[at + size] == 1) return Unpack(b, at, size); var r = new byte[size]; Buffer.BlockCopy(b, at, r, 0, size); return r; }
        static void Each(byte[] d, Action<byte[], int, byte[], int, int> f)
        {
            int end = d.Length - 4 - 4 * BitConverter.ToInt32(d, d.Length - 4), i = 0; var k = new byte[4096];
            while (i < end) { int same = Var(d, ref i), more = Var(d, ref i), size = Var(d, ref i); if (same + more > k.Length) Array.Resize(ref k, same + more); Buffer.BlockCopy(d, i, k, same, more); i += more; f(k, same + more, d, i, size); i += size; }
        }
        static byte[] Unpack(byte[] b, int i, int size)
        {
            int end = i + size, o = 0; var r = new byte[Var(b, ref i)];
            while (i < end)
            {
                int t = b[i++], n; if ((t & 3) == 0) { n = t >> 2; if (n > 59) { int more = n - 59; n = 0; for (int k = 0; k < more; k++) n |= b[i++] << 8 * k; } n++; Buffer.BlockCopy(b, i, r, o, n); i += n; o += n; continue; }
                int back; if ((t & 3) == 1) { n = (t >> 2 & 7) + 4; back = t >> 5 << 8 | b[i++]; } else if ((t & 3) == 2) { n = (t >> 2) + 1; back = b[i] | b[i + 1] << 8; i += 2; } else { n = (t >> 2) + 1; back = BitConverter.ToInt32(b, i); i += 4; }
                for (; n > 0; n--, o++) r[o] = r[o - back];
            }
            return r;
        }
        // in pieces of 32 KB, each with a list of records, which may go on from one to the next
        static void Log(byte[] b, Found take)
        {
            var all = new MemoryStream(); for (int i = 0; i + 7 <= b.Length;) { int left = 32768 - i % 32768; if (left < 7) { i += left; continue; } int n = b[i + 4] | b[i + 5] << 8, kind = b[i + 6]; if (kind == 0 || i + 7 + n > b.Length) { i += left; continue; } if (kind < 3) all.SetLength(0); all.Write(b, i + 7, n); i += 7 + n; if (kind == 1 || kind == 4) try { Batch(all.ToArray(), take); } catch (Exception) { } }
        }
        static void Batch(byte[] d, Found take) { ulong order = BitConverter.ToUInt64(d, 0); for (int i = 12; i < d.Length; order++) { int kind = d[i++], n = Var(d, ref i); var k = new byte[n]; Buffer.BlockCopy(d, i, k, 0, n); i += n; if (kind != 1) continue; int size = Var(d, ref i); take(k, n, d, i, size, order); i += size; } }
    }
}
