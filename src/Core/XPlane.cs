using System;
using System.Collections.Generic;
using System.Linq;
using System.Net.Http;
using System.Threading.Tasks;

namespace LiveCabin.Core
{
    // One look at the aircraft, in feet, knots and feet a minute
    public sealed class Sample
    {
        public DateTime Time;
        public double Lat, Lon, AltFt, AglFt, GroundSpeedKt, VerticalSpeedFpm, G = 1;
        public int Rate = 1;
        public bool OnGround, EnginesRunning, Paused, Backwards;
        // whether the seatbelt sign is lit; null where the aircraft does not say
        public bool? Belts;
        public DateTime? Clock;
        // outside: degrees, and how hard it rains or snows from 0 to 1; and whether the APU runs. Null where X-Plane does not say
        public double? Temp, Rain, Snow, Apu;

        // the same a little later
        public Sample At(DateTime now)
        {
            var s = (Sample)MemberwiseClone();
            if (Clock.HasValue) s.Clock = Clock.Value + (now - Time);
            s.Time = now;
            return s;
        }
    }

    // X-Plane 12's own Web API on this PC (http://localhost:8086, on by default since 12.1.1), read as Deuterium Sim Link
    // does. Nothing is installed in X-Plane: each dataref's id is looked up by name once a flight is loaded, and then a
    // few small local requests read their values every two seconds.
    public sealed class XPlane : IDisposable
    {
        public const string Base = "http://localhost:8086";
        public static readonly string[] Names =
        {
            "sim/flightmodel/position/latitude",
            "sim/flightmodel/position/longitude",
            "sim/flightmodel/position/elevation", // metres above sea level
            "sim/flightmodel/position/y_agl", // metres above the ground
            "sim/flightmodel/position/groundspeed", // metres a second
            "sim/flightmodel/position/vh_ind_fpm",
            "sim/flightmodel/failures/onground_any",
            "sim/flightmodel/engine/ENGN_running", // one per engine
            "sim/time/paused",
        };
        // Each looked for by itself, as X-Plane answers a list with a name it does not know with an error for all of it.
        public static readonly string[] Extras = { "sim/flightmodel/forces/g_nrml", "sim/time/sim_speed", "sim/time/zulu_time_sec", "sim/time/local_date_days", "sim/flightmodel/position/true_psi", "sim/flightmodel/position/hpath" };
        // the weather and the APU, looked at twice a minute
        public static readonly string[] Outside = { "sim/weather/aircraft/temperature_ambient_deg_c", "sim/weather/aircraft/precipitation_on_aircraft_ratio", "sim/weather/aircraft/snow_on_aircraft_ratio", "sim/cockpit2/electrical/APU_running" };
        readonly double?[] outside = new double?[4];
        DateTime outsideLooked, slowLooked;
        Sample before;
        // how long X-Plane takes over a frame, in seconds: only asked for while the page measures what the app costs
        public static readonly string[] FramePeriods = { "sim/time/framerate_period", "sim/operation/misc/frame_rate_period" };
        // What changes slowly, or need not be known at once, is asked for every six seconds: where it is, how high, whether the engines run, and the
        // rate of time. X-Plane answers each of these between two of its own frames, so the fewer the better.
        static readonly TimeSpan Slowly = TimeSpan.FromSeconds(5.5);
        static readonly int[] Slow = { 0, 1, 2, 7 };
        // The seatbelt sign: the ToLiss Airbuses are taken to say whether theirs is lit under a name of their own; others
        // use X-Plane's switch (1 on, 0 off, 2 automatic). Looked for again now and then, as an aircraft may be changed.
        public const string ToLissBelts = "AirbusFBW/SeatBeltSignsOn", PlainBelts = "sim/cockpit2/switches/fasten_seat_belts";
        const double FtPerM = 3.280839895, KtPerMs = 1.943844492;
        static readonly TimeSpan LookAgain = TimeSpan.FromSeconds(20);

        readonly HttpClient http;
        Dictionary<string, long> ids;
        readonly Dictionary<string, long?> extra = new Dictionary<string, long?>();
        string beltName;
        long? beltId;
        DateTime beltsLooked;

        public XPlane(HttpMessageHandler handler = null)
        {
            http = handler == null ? new HttpClient(new HttpClientHandler { UseProxy = false }) : new HttpClient(handler);
            http.BaseAddress = new Uri(Base);
            http.Timeout = TimeSpan.FromSeconds(4);
        }

        public void Dispose() => http.Dispose();

        async Task<object> Get(string path)
        {
            using (var r = await http.GetAsync(path).ConfigureAwait(false))
            {
                if (!r.IsSuccessStatusCode) throw new XPlaneException((int)r.StatusCode);
                return Json.Parse(await r.Content.ReadAsStringAsync().ConfigureAwait(false));
            }
        }

        static IEnumerable<KeyValuePair<string, long>> Found(object answer)
        {
            if (Json.Get(answer, "data") is List<object> list)
                foreach (var d in list)
                    if (Json.Get(d, "name") is string n && Json.Get(d, "id") is double id) yield return new KeyValuePair<string, long>(n, (long)id);
        }

        async Task<long?> Find(string name)
        {
            try
            {
                foreach (var f in Found(await Get("/api/v1/datarefs?filter%5Bname%5D=" + Uri.EscapeDataString(name)).ConfigureAwait(false)))
                    if (f.Key == name) return f.Value;
            }
            catch (XPlaneException) { }
            return null;
        }

        async Task<bool> Lookup()
        {
            if (ids != null) return true;
            object found;
            try
            {
                found = await Get("/api/v1/datarefs?" + string.Join("&", Names.Select(n => "filter%5Bname%5D=" + Uri.EscapeDataString(n)))).ConfigureAwait(false);
            }
            catch (XPlaneException e) when (e.Status == 404)
            {
                return false;
            }
            var map = Found(found).GroupBy(x => x.Key).ToDictionary(g => g.Key, g => g.First().Value);
            if (Names.Any(n => !map.ContainsKey(n))) return false;
            extra.Clear();
            foreach (var n in Extras.Concat(Outside)) extra[n] = await Find(n).ConfigureAwait(false);
            beltsLooked = outsideLooked = slowLooked = DateTime.MinValue;
            before = null;
            ids = map;
            return true;
        }

        async Task<object> Value(long id) => Json.Get(await Get("/api/v1/datarefs/" + id + "/value").ConfigureAwait(false), "data");

        async Task<double?> Extra(string name)
        {
            if (!extra.TryGetValue(name, out var id) || !id.HasValue) return null;
            try { return Num(await Value(id.Value).ConfigureAwait(false)); }
            catch (XPlaneException) { return null; }
        }

        static double Num(object v) => v is double d ? d : v is bool b ? (b ? 1 : 0) : v is List<object> l && l.Count > 0 ? Num(l[0]) : 0;

        async Task<bool?> Belts(double altFt, DateTime now)
        {
            if (now - beltsLooked > LookAgain)
            {
                beltsLooked = now;
                beltName = ToLissBelts;
                beltId = await Find(ToLissBelts).ConfigureAwait(false);
                if (!beltId.HasValue)
                {
                    beltName = PlainBelts;
                    beltId = await Find(PlainBelts).ConfigureAwait(false);
                }
            }
            if (!beltId.HasValue) return null;
            try
            {
                var at = Math.Round(Num(await Value(beltId.Value).ConfigureAwait(false)));
                // on automatic, it is taken to be lit below 10,000 ft
                return beltName == ToLissBelts ? at > 0 : at == 1 || at == 2 && altFt < 10000;
            }
            catch (XPlaneException)
            {
                beltsLooked = DateTime.MinValue;
                return null;
            }
        }

        public async Task<double?> FramePeriod()
        {
            foreach (var n in FramePeriods)
            {
                if (!extra.ContainsKey(n)) extra[n] = await Find(n).ConfigureAwait(false);
                if (await Extra(n).ConfigureAwait(false) is double p && p > 0.0005 && p < 2) return p;
            }
            return null;
        }

        // One sample, or null while X-Plane has no flight loaded. Throws when X-Plane cannot be reached. Given the last one (level in the
        // cruise, where little changes), only the g-force and whether it is paused are asked for, and the rest is as it was.
        public async Task<Sample> Read(DateTime now, Sample last = null)
        {
            try
            {
                if (last != null && ids != null)
                {
                    var same = last.At(now);
                    same.G = await Extra(Extras[0]).ConfigureAwait(false) ?? 1;
                    same.Paused = Num(await Value(ids[Names[8]]).ConfigureAwait(false)) != 0;
                    return same;
                }
                if (!await Lookup().ConfigureAwait(false)) return null;
                var v = new object[Names.Length];
                // (every time when time goes by faster, as it is soon somewhere else)
                bool every = before == null || before.Rate > 1 || now - slowLooked >= Slowly || now < slowLooked;
                for (int i = 0; i < v.Length; i++) if (every || Array.IndexOf(Slow, i) < 0) v[i] = await Value(ids[Names[i]]).ConfigureAwait(false);
                var s = new Sample
                {
                    Time = now, Lat = Num(v[0]), Lon = Num(v[1]), AltFt = Num(v[2]) * FtPerM, AglFt = Num(v[3]) * FtPerM, GroundSpeedKt = Num(v[4]) * KtPerMs,
                    VerticalSpeedFpm = Num(v[5]), OnGround = Num(v[6]) != 0, EnginesRunning = v[7] is List<object> e ? e.Any(x => Num(x) != 0) : Num(v[7]) != 0, Paused = Num(v[8]) != 0,
                };
                s.G = await Extra(Extras[0]).ConfigureAwait(false) ?? 1;
                // moving slowly on the ground: is it the other way from where it points, as when it is pushed back?
                if (s.OnGround && s.GroundSpeedKt > 0.4 && s.GroundSpeedKt < 12 && await Extra(Extras[4]).ConfigureAwait(false) is double nose && await Extra(Extras[5]).ConfigureAwait(false) is double way)
                    s.Backwards = Math.Abs(Math.IEEERemainder(way - nose, 360)) > 110;
                if (!every)
                {
                    var b = before.At(now);
                    s.Lat = b.Lat; s.Lon = b.Lon; s.AltFt = b.AltFt + s.VerticalSpeedFpm * (now - slowLooked).TotalMinutes; s.EnginesRunning = b.EnginesRunning; s.Rate = b.Rate; s.Clock = b.Clock;
                }
                else
                {
                    slowLooked = now;
                    s.Rate = (int)Math.Max(1, Math.Min(16, await Extra(Extras[1]).ConfigureAwait(false) ?? 1));
                double? secs = await Extra(Extras[2]).ConfigureAwait(false), days = await Extra(Extras[3]).ConfigureAwait(false);
                // X-Plane has no year, so it is this one
                if (secs >= 0 && secs <= 86400 && days >= 0 && days <= 366)
                    s.Clock = new DateTime(now.Year, 1, 1, 0, 0, 0, DateTimeKind.Utc).AddDays(Math.Floor(days.Value)).AddSeconds(Math.Floor(secs.Value));
                // (missed this time: it goes on from the last one. The PC's own clock may well say that it is day in the middle of X-Plane's night)
                else if (before != null && before.Clock.HasValue) s.Clock = before.At(now).Clock;
                before = s;
                }
                s.Belts = await Belts(s.AltFt, now).ConfigureAwait(false);
                if (now - outsideLooked >= TimeSpan.FromSeconds(30))
                {
                    outsideLooked = now;
                    for (int i = 0; i < Outside.Length; i++) outside[i] = await Extra(Outside[i]).ConfigureAwait(false);
                }
                s.Temp = outside[0]; s.Rain = outside[1]; s.Snow = outside[2]; s.Apu = outside[3];
                return s;
            }
            catch (Exception)
            {
                // a restart of X-Plane gives new ids
                ids = null;
                throw;
            }
        }
    }

    public sealed class XPlaneException : Exception
    {
        public readonly int Status;
        public XPlaneException(int status) : base("X-Plane answered " + status) => Status = status;
    }
}
