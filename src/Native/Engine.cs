using System;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

namespace LiveCabin.Native
{
    // V8 by itself, in this process, which runs the cabin (web/js). It is the mini_racer library: https://github.com/bpcreech/PyMiniRacer
    public sealed unsafe class Engine : IDisposable
    {
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)] static extern IntPtr LoadLibrary(string path);
        // (.NET's own way of waiting lets Windows call this thread in between, such as when another window comes to the front, and that would ask the
        // engine for something else before it had answered)
        [DllImport("kernel32.dll")] static extern uint WaitForSingleObject(IntPtr handle, uint ms);
        const string Lib = "mini_racer.dll";
        [DllImport(Lib, CallingConvention = CallingConvention.Cdecl)] static extern void mr_init_v8(byte[] flags, byte[] icu);
        [DllImport(Lib, CallingConvention = CallingConvention.Cdecl)] static extern ulong mr_init_context(Called back);
        [DllImport(Lib, CallingConvention = CallingConvention.Cdecl)] static extern void mr_free_context(ulong c);
        [DllImport(Lib, CallingConvention = CallingConvention.Cdecl)] static extern ulong mr_eval(ulong c, Value* code, ulong id);
        [DllImport(Lib, CallingConvention = CallingConvention.Cdecl)] static extern Value* mr_alloc_string_val(ulong c, byte[] s, ulong n, byte type);
        [DllImport(Lib, CallingConvention = CallingConvention.Cdecl)] static extern void mr_free_value(ulong c, Value* v);
        [DllImport(Lib, CallingConvention = CallingConvention.Cdecl)] static extern void mr_low_memory_notification(ulong c);
        [UnmanagedFunctionPointer(CallingConvention.Cdecl)] delegate void Called(ulong id, Value* v);
        [StructLayout(LayoutKind.Sequential, Pack = 1)] struct Value { public long Bits; public ulong Length; public byte Type; }

        readonly Called back; readonly AutoResetEvent done = new AutoResetEvent(false); IntPtr ready; ulong context, asked; Value* answer; readonly int mine = Thread.CurrentThread.ManagedThreadId;
        public Engine(string dll)
        {
            if (LoadLibrary(dll) == IntPtr.Zero) throw new InvalidOperationException("The cabin's engine could not be loaded (" + Marshal.GetLastWin32Error() + ")");
            // (one thread for all of it, and a heap that stays small. On that one thread what runs often is also compiled, which took up to fifty milliseconds in
            // the middle of a frame: so only what is small is, and only a little at a time. With a thread beside it for that, it falls over on Windows)
            mr_init_v8(Bytes("--single-threaded --expose-gc --max-semi-space-size=2 --max-optimized-bytecode-size=1000 --max-inlined-bytecode-size-cumulative=200"), Bytes("")); ready = done.SafeWaitHandle.DangerousGetHandle(); back = (id, v) => { if (id == asked) { answer = v; done.Set(); } else mr_free_value(context, v); }; context = mr_init_context(back);
        }
        static byte[] Bytes(string s) { var b = new byte[Encoding.UTF8.GetByteCount(s) + 1]; Encoding.UTF8.GetBytes(s, 0, s.Length, b, 0); return b; }
        Value* Ask(string code)
        {
            if (Thread.CurrentThread.ManagedThreadId != mine) throw new InvalidOperationException("The cabin was asked for something by another thread");
            var b = Bytes(code); var c = mr_alloc_string_val(context, b, (ulong)b.Length - 1, 5); asked++; mr_eval(context, c, asked); WaitForSingleObject(ready, 0xffffffff); mr_free_value(context, c);
            if (answer->Type >= 200) { var s = Text(answer); mr_free_value(context, answer); throw new InvalidOperationException(s); } return answer;
        }
        static string Text(Value* v) => v->Bits == 0 ? "" : Encoding.UTF8.GetString((byte*)v->Bits, (int)v->Length);
        public string String(string code) { var v = Ask(code); var s = v->Type == 5 ? Text(v) : v->Type == 1 || v->Type == 11 ? null : v->Type == 4 ? BitConverter.Int64BitsToDouble(v->Bits).ToString(System.Globalization.CultureInfo.InvariantCulture) : v->Bits.ToString(); mr_free_value(context, v); return s; }
        public double Number(string code) { var v = Ask(code); double d = v->Type == 4 ? BitConverter.Int64BitsToDouble(v->Bits) : v->Type == 3 || v->Type == 2 ? v->Bits : double.NaN; mr_free_value(context, v); return d; }
        // (never freed: it is where the drawing is put, for as long as the app runs)
        public float* Buffer(string code, out int floats) { var v = Ask(code); floats = (int)(v->Length / 4); return (float*)v->Bits; }
        [DllImport(Lib, CallingConvention = CallingConvention.Cdecl)] static extern Value* mr_heap_stats(ulong c);
        public string Heap() { var v = mr_heap_stats(context); var s = Text(v); mr_free_value(context, v); return s; }
        public void Tidy() => mr_low_memory_notification(context);
        public static string Quote(string s) { var o = new StringBuilder(s.Length + 16).Append('"'); foreach (char c in s) { if (c == '"' || c == '\\') o.Append('\\').Append(c); else if (c < 32 || c == 0x2028 || c == 0x2029) o.Append("\\u").Append(((int)c).ToString("x4")); else o.Append(c); } return o.Append('"').ToString(); }
        public void Dispose() { if (context != 0) mr_free_context(context); context = 0; }
    }
}
