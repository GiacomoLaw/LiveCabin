using System;
using System.Threading;
using System.Threading.Tasks;

namespace LiveCabin.Core
{
    // Reads X-Plane every two seconds, and keeps the latest for the page
    public sealed class Link : IDisposable
    {
        readonly XPlane xp;
        readonly CancellationTokenSource stop = new CancellationTokenSource();
        readonly object gate = new object();
        Tracker tracker = new Tracker();
        string reading, state = "off";
        DateTime at;
        int looks;
        DateTime quietTo;

        // (run is off for the tests, which take each look themselves)
        public Link(XPlane xp = null, bool run = true)
        {
            this.xp = xp ?? new XPlane();
            if (run) Task.Run(Run);
        }

        async Task Run()
        {
            while (!stop.IsCancellationRequested)
            {
                if (DateTime.UtcNow < quietTo) { await Task.Delay(250).ConfigureAwait(false); continue; }
                bool there = await Once(DateTime.UtcNow).ConfigureAwait(false);
                try { await Task.Delay(there ? 2000 : 5000, stop.Token).ConfigureAwait(false); }
                catch (OperationCanceledException) { return; }
            }
        }

        public async Task<bool> Once(DateTime now)
        {
            try
            {
                // in a settled cruise, or parked, everything is asked for at every fourth look only
                bool all = !tracker.Settled || ++looks % 4 == 0;
                var s = await xp.Read(now, all ? null : tracker.Last).ConfigureAwait(false);
                lock (gate)
                {
                    if (s == null) { state = "loading"; return true; }
                    tracker.Take(s);
                    reading = tracker.ToJson();
                    at = now;
                    state = "on";
                }
                return true;
            }
            catch (Exception)
            {
                lock (gate) state = "off";
                return false;
            }
        }

        // X-Plane's own frame time, in milliseconds, for the page to compare; quiet leaves X-Plane alone otherwise for a while
        public async Task<string> Frame(bool quiet)
        {
            if (quiet) quietTo = DateTime.UtcNow.AddSeconds(2.5); else quietTo = DateTime.MinValue;
            try { var p = await xp.FramePeriod().ConfigureAwait(false); return p.HasValue ? "{\"ms\":" + Json.Number(Math.Round(p.Value * 1000, 3)) + "}" : "{}"; }
            catch (Exception) { return "{}"; }
        }

        public string ToJson(DateTime now)
        {
            lock (gate)
                return "{\"link\":" + Json.Quote(state) + (reading == null ? "" : ",\"age\":" + Json.Number(Math.Max(0, (now - at).TotalSeconds)) + ",\"reading\":" + reading) + "}";
        }

        public void Dispose()
        {
            stop.Cancel();
            xp.Dispose();
        }
    }
}
