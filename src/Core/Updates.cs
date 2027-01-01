using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Security.Cryptography;
using System.Threading.Tasks;

namespace LiveCabin.Core
{
    public sealed class Release
    {
        public string Version, Notes, Url, Sha256;
    }

    // The newest release on GitHub, whose repository is public
    public sealed class Updates : IDisposable
    {
        public const string Latest = "https://api.github.com/repos/GiacomoLaw/LiveCabin/releases/latest", File = "LiveCabin.exe";
        readonly HttpClient http;

        public Updates(HttpMessageHandler handler = null)
        {
            // (redirects are followed by hand below, so that every address is seen to be a secure one)
            http = new HttpClient(handler ?? new HttpClientHandler { AllowAutoRedirect = false }) { Timeout = TimeSpan.FromMinutes(3) };
        }

        public void Dispose() => http.Dispose();

        async Task<HttpResponseMessage> Get(string url, string accept)
        {
            for (int i = 0; i < 5; i++)
            {
                var at = new Uri(url);
                if (at.Scheme != "https") throw new InvalidDataException("GitHub gave an address that is not secure");
                var q = new HttpRequestMessage(HttpMethod.Get, at);
                q.Headers.UserAgent.ParseAdd("LiveCabin");
                q.Headers.Accept.ParseAdd(accept);
                var r = await http.SendAsync(q, HttpCompletionOption.ResponseHeadersRead).ConfigureAwait(false);
                if ((int)r.StatusCode < 300 || (int)r.StatusCode > 399 || r.Headers.Location == null) return r;
                url = new Uri(at, r.Headers.Location).ToString();
                r.Dispose();
            }
            throw new InvalidDataException("GitHub kept sending it elsewhere");
        }

        // The newest release if it is newer than current, or null
        public async Task<Release> Newer(string current)
        {
            using (var r = await Get(Latest, "application/vnd.github+json").ConfigureAwait(false))
            {
                if (r.StatusCode == HttpStatusCode.NotFound) throw new InvalidDataException("There is no release to be seen on GitHub yet");
                if (r.StatusCode == HttpStatusCode.Forbidden || (int)r.StatusCode == 429) throw new InvalidDataException("GitHub is not answering just now. Try again in an hour");
                if (!r.IsSuccessStatusCode) throw new InvalidDataException("GitHub answered " + (int)r.StatusCode);
                var j = Json.Parse(await r.Content.ReadAsStringAsync().ConfigureAwait(false));
                var version = (Json.Get(j, "tag_name") as string ?? "").TrimStart('v');
                if (Compare(version, current) <= 0) return null;
                var file = (Json.Get(j, "assets") as List<object>)?.FirstOrDefault(a => Json.Get(a, "name") as string == File);
                var digest = Json.Get(file, "digest") as string;
                if (!(Json.Get(file, "url") is string url) || digest == null || !digest.StartsWith("sha256:", StringComparison.Ordinal)) throw new InvalidDataException("The newest release has no program to download yet");
                return new Release { Version = version, Notes = (Json.Get(j, "body") as string ?? "").Trim(), Url = url, Sha256 = digest.Substring(7) };
            }
        }

        // (as long as something keeps coming, a slow line may take its time over it)
        public TimeSpan Patience = TimeSpan.FromSeconds(40);

        // Downloads it to path, and keeps it only if it is the file GitHub has on record. Meanwhile it tells how much has come, and of how much (0: not known)
        public async Task Download(Release u, string path, IProgress<(long Got, long All)> far = null)
        {
            using (var r = await Get(u.Url, "application/octet-stream").ConfigureAwait(false))
            {
                if (!r.IsSuccessStatusCode) throw new InvalidDataException("GitHub answered " + (int)r.StatusCode);
                long all = r.Content.Headers.ContentLength ?? 0;
                byte[] bytes;
                using (var from = await r.Content.ReadAsStreamAsync().ConfigureAwait(false))
                using (var to = new MemoryStream())
                {
                    var part = new byte[65536];
                    far?.Report((0, all));
                    while (true)
                    {
                        var read = from.ReadAsync(part, 0, part.Length);
                        if (await Task.WhenAny(read, Task.Delay(Patience)).ConfigureAwait(false) != read)
                        {
                            _ = read.ContinueWith(t => t.Exception, TaskContinuationOptions.OnlyOnFaulted);
                            throw new InvalidDataException("The download stopped halfway. Check the connection and try again");
                        }
                        int n = await read.ConfigureAwait(false);
                        if (n == 0) break;
                        to.Write(part, 0, n);
                        far?.Report((to.Length, all));
                    }
                    bytes = to.ToArray();
                }
                string sha;
                using (var h = SHA256.Create()) sha = string.Concat(h.ComputeHash(bytes).Select(b => b.ToString("x2")));
                if (!string.Equals(sha, u.Sha256, StringComparison.OrdinalIgnoreCase)) throw new InvalidDataException("The download was not the file GitHub has on record, so it was not used");
                System.IO.File.WriteAllBytes(path, bytes);
            }
        }

        // 1.10.0 comes after 1.9.0; something that is not a version comes before every one that is
        public static int Compare(string a, string b)
        {
            int[] Parts(string v)
            {
                var p = (v ?? "").Split('.');
                var n = new int[3];
                for (int i = 0; i < 3; i++)
                    if (i < p.Length && !int.TryParse(p[i], NumberStyles.None, CultureInfo.InvariantCulture, out n[i])) return new[] { -1, 0, 0 };
                return n;
            }
            int[] x = Parts(a), y = Parts(b);
            for (int i = 0; i < 3; i++) if (x[i] != y[i]) return x[i].CompareTo(y[i]);
            return 0;
        }
    }
}
