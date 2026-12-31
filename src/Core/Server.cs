using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Threading.Tasks;

namespace LiveCabin.Core
{
    // The page's own files and the latest reading, for the window: only on this PC (127.0.0.1), only to be read, and only
    // when asked for by that name, so no website can look in.
    public sealed class Server : IDisposable
    {
        public const int FirstPort = 48320;
        readonly TcpListener listener;
        readonly Func<string, byte[]> file;
        readonly Func<string> state;
        readonly Func<bool, Task<string>> frame;
        volatile bool closed;
        public int Port { get; }
        public string Url => "http://127.0.0.1:" + Port + "/";
        static readonly Dictionary<string, string> Types = new Dictionary<string, string>
        {
            [".html"] = "text/html; charset=utf-8", [".js"] = "text/javascript; charset=utf-8", [".css"] = "text/css; charset=utf-8",
            [".json"] = "application/json", [".svg"] = "image/svg+xml", [".woff2"] = "font/woff2", [".txt"] = "text/plain; charset=utf-8",
        };

        [DllImport("kernel32.dll", SetLastError = true)]
        static extern bool SetHandleInformation(IntPtr handle, uint mask, uint flags);

        // At one port and no other; null when that is taken
        public static Server At(int port, Func<string, byte[]> file)
        {
            var l = new TcpListener(IPAddress.Loopback, port);
            try { l.Start(); } catch (SocketException) { return null; }
            return new Server(l, port, file);
        }
        Server(TcpListener at, int port, Func<string, byte[]> file)
        {
            listener = at; Port = port; this.file = file; state = () => "{}";
            try { SetHandleInformation(listener.Server.Handle, 1, 0); } catch (Exception) { }
            Task.Run(Accept);
        }

        public Server(Func<string, byte[]> file, Func<string> state, Func<bool, Task<string>> frame = null)
        {
            this.frame = frame;
            this.file = file;
            this.state = state;
            // The same port each time, as what the page keeps goes by it: tried for a few seconds, in case the last one is still closing,
            // before another is taken
            for (int i = 0; ; i++)
            {
                int p = FirstPort + Math.Max(0, i - 10);
                try
                {
                    listener = new TcpListener(IPAddress.Loopback, p);
                    listener.Start();
                    Port = p;
                    // Programs that this one starts would otherwise be handed the port too, and keep it taken after this one has closed
                    try { SetHandleInformation(listener.Server.Handle, 1, 0); } catch (Exception) { } // (not on Windows)
                    break;
                }
                catch (SocketException) when (i < 30)
                {
                    if (i < 10) Thread.Sleep(300);
                }
            }
            Task.Run(Accept);
        }

        async Task Accept()
        {
            while (!closed)
            {
                TcpClient c;
                try { c = await listener.AcceptTcpClientAsync().ConfigureAwait(false); }
                catch (Exception) { if (closed) return; continue; }
                _ = Task.Run(() => Answer(c));
            }
        }

        async Task Answer(TcpClient c)
        {
            using (c)
                try
                {
                    var net = c.GetStream();
                    var buffer = new byte[16384];
                    int n = 0;
                    string head = null;
                    // (a connection opened and left quiet is dropped)
                    using (var late = new Timer(_ => c.Close(), null, 10000, Timeout.Infinite))
                        while (head == null)
                        {
                            int got = await net.ReadAsync(buffer, n, buffer.Length - n).ConfigureAwait(false);
                            if (got == 0) return;
                            n += got;
                            var text = Encoding.ASCII.GetString(buffer, 0, n);
                            if (text.Contains("\r\n\r\n")) head = text;
                            else if (n == buffer.Length) return;
                        }
                    var (status, type, body) = Reply(head);
                    var top = "HTTP/1.1 " + status + "\r\nContent-Type: " + type + "\r\nContent-Length: " + body.Length + "\r\nCache-Control: no-cache\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n";
                    var bytes = Encoding.ASCII.GetBytes(top);
                    await net.WriteAsync(bytes, 0, bytes.Length).ConfigureAwait(false);
                    await net.WriteAsync(body, 0, body.Length).ConfigureAwait(false);
                    await net.FlushAsync().ConfigureAwait(false);
                    // the browser hangs up first, so that no half-closed connection holds on to the port when the app is opened again
                    using (var late = new Timer(_ => c.Close(), null, 2000, Timeout.Infinite))
                        while (await net.ReadAsync(buffer, 0, buffer.Length).ConfigureAwait(false) > 0) { }
                }
                catch (Exception) { }
        }

        public (string, string, byte[]) Reply(string head)
        {
            var none = Encoding.ASCII.GetBytes("Not found");
            var lines = head.Split(new[] { "\r\n" }, StringSplitOptions.None);
            var first = lines[0].Split(' ');
            string host = null;
            foreach (var l in lines)
                if (l.StartsWith("Host:", StringComparison.OrdinalIgnoreCase)) host = l.Substring(5).Trim();
            if (host != "127.0.0.1:" + Port) return ("403 Forbidden", "text/plain", Encoding.ASCII.GetBytes("Forbidden"));
            if (first.Length < 2 || first[0] != "GET") return ("405 Method Not Allowed", "text/plain", none);
            var path = first[1].Split('?')[0].TrimStart('/');
            if (path == "state") return ("200 OK", "application/json", Encoding.UTF8.GetBytes(state()));
            if (path == "frame" && frame != null) return ("200 OK", "application/json", Encoding.UTF8.GetBytes(frame(first[1].EndsWith("?quiet")).GetAwaiter().GetResult()));
            if (path == "") path = "index.html";
            var body = file(path);
            return body == null || !Types.TryGetValue(Path.GetExtension(path), out var type) ? ("404 Not Found", "text/plain", none) : ("200 OK", type, body);
        }

        public void Dispose()
        {
            closed = true;
            listener.Stop();
        }
    }
}
