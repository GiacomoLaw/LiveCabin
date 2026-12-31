using System.IO;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using LiveCabin.Core;
using Xunit;

public class Tests
{
    // X-Plane's Web API stood in for: names to values, as JSON
    sealed class FakeXPlane : HttpMessageHandler
    {
        public readonly Dictionary<string, string> Values = new Dictionary<string, string>
        {
            [XPlane.Names[0]] = "51.15", [XPlane.Names[1]] = "-0.18", [XPlane.Names[2]] = "60", [XPlane.Names[3]] = "0", [XPlane.Names[4]] = "0", [XPlane.Names[5]] = "0",
            [XPlane.Names[6]] = "1", [XPlane.Names[7]] = "[0,0]", [XPlane.Names[8]] = "0", ["sim/time/zulu_time_sec"] = "43200.5", ["sim/time/local_date_days"] = "10", [XPlane.PlainBelts] = "1",
        };
        public bool Loaded = true;
        public int Asked;
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage q, CancellationToken c)
        {
            Asked++;
            var path = q.RequestUri.AbsolutePath;
            var names = Values.Keys.ToList();
            if (path.EndsWith("/value")) return Answer("{\"data\":" + Values[names[int.Parse(path.Split('/')[4])]] + "}");
            var asked = q.RequestUri.Query.TrimStart('?').Split('&').Select(x => Uri.UnescapeDataString(x.Split('=')[1])).ToList();
            if (!Loaded || asked.Any(n => !names.Contains(n))) return Answer("{\"error_code\":\"invalid\"}", HttpStatusCode.NotFound);
            return Answer("{\"data\":[" + string.Join(",", asked.Select(n => "{\"id\":" + names.IndexOf(n) + ",\"name\":\"" + n + "\"}")) + "]}");
        }
        static Task<HttpResponseMessage> Answer(string body, HttpStatusCode s = HttpStatusCode.OK) => Task.FromResult(new HttpResponseMessage(s) { Content = new StringContent(body, Encoding.UTF8, "application/json") });
    }
    static readonly DateTime T0 = new DateTime(2026, 6, 1, 12, 0, 0, DateTimeKind.Utc);

    [Fact]
    public async Task ReadsXPlane()
    {
        var x = new FakeXPlane();
        using var xp = new XPlane(x);
        var s = await xp.Read(T0);
        Assert.Equal(51.15, s.Lat);
        Assert.True(s.OnGround && !s.EnginesRunning && s.Belts == true && !s.Paused);
        Assert.Equal(1, s.G); // not known, so none
        Assert.Equal(new DateTime(2026, 1, 11, 12, 0, 0), s.Clock);
        // the ToLiss sign comes before X-Plane's own
        x.Values[XPlane.ToLissBelts] = "0";
        Assert.False((await xp.Read(T0.AddMinutes(1))).Belts);
        x.Values[XPlane.ToLissBelts] = "[1]";
        Assert.True((await xp.Read(T0.AddMinutes(2))).Belts);
        x.Loaded = false;
        using var none = new XPlane(x);
        Assert.Null(await none.Read(T0));
    }

    static Sample At(int sec, bool ground, double agl, double gs, double vs, bool engines = true, double g = 1) =>
        new Sample { Time = T0.AddSeconds(sec), Lat = 51, Lon = 0, AltFt = agl + 200, AglFt = agl, GroundSpeedKt = gs, VerticalSpeedFpm = vs, OnGround = ground, EnginesRunning = engines, G = g };

    [Fact]
    public void GoesInAFolderAndOutAgain()
    {
        var root = Path.Combine(Path.GetTempPath(), "lc-" + Guid.NewGuid().ToString("N"));
        string from = Path.Combine(root, "Downloads", "LiveCabin (1).exe"), to = Path.Combine(root, "Games", "Live Cabin"), exe = Path.Combine(to, Place.Exe);
        Directory.CreateDirectory(Path.GetDirectoryName(from));
        try
        {
            File.WriteAllText(from, "one");
            Place.Put(from, to);
            Assert.Equal("one", File.ReadAllText(exe));
            File.WriteAllText(from, "two");
            Place.Put(from, to);
            Assert.Equal("two", File.ReadAllText(exe));
            Assert.True(File.Exists(from));
            // installed where it already is
            Place.Put(exe, to);
            Assert.Equal("two", File.ReadAllText(exe));
            Assert.True(Place.CanWrite(to));
            Assert.Equal(to, Place.Within(to));
            Assert.Equal(Path.Combine(root, "Live Cabin"), Place.Within(root));
            // what is not the program's own stays
            File.WriteAllText(Path.Combine(to, "mine.txt"), "keep");
            Assert.True(Place.Remove(to));
            Assert.False(File.Exists(exe));
            Assert.True(File.Exists(Path.Combine(to, "mine.txt")));
            File.Delete(Path.Combine(to, "mine.txt"));
            Place.Put(from, to);
            Assert.True(Place.Remove(to));
            Assert.False(Directory.Exists(to));
            foreach (var bad in new[] { "", "  ", "Games", to + "C:\\Games", to + "?", from, Path.GetPathRoot(root) })
                try { Place.Check(bad); Assert.True(false); } catch (InvalidDataException) { }
            Assert.Equal(to, Place.Check(" \"" + to + "\" "));
        }
        finally { Directory.Delete(root, true); }
    }

    [Fact]
    public void FollowsAFlight()
    {
        var t = new Tracker();
        var seen = new List<string>();
        int sec = 0;
        void Fly(int n, bool ground, double agl, double gs, double vs, bool engines = true)
        {
            for (int i = 0; i < n; i++) { t.Take(At(sec += 2, ground, agl, gs, vs, engines)); if (seen.LastOrDefault() != t.Phase) seen.Add(t.Phase); }
        }
        Fly(5, true, 0, 0, 0, false);
        Fly(5, true, 0, 0, 0);
        Fly(20, true, 0, 15, 0);
        Fly(8, true, 0, 110, 0);
        t.Take(At(sec += 2, false, 3, 130, 100)); // a hop on the runway
        Fly(3, true, 0, 135, 0);
        Assert.Equal("takeoff", t.Phase);
        Fly(20, false, 2000, 200, 2200);
        Fly(20, false, 30000, 440, 1500);
        Fly(30, false, 36000, 450, 0);
        Fly(30, false, 20000, 400, -1800);
        Fly(20, false, 1500, 150, -750);
        Fly(1, false, 20, 135, -240);
        Fly(20, true, 0, 60, 0);
        Assert.Contains("\"touch\":-240", t.ToJson());
        Fly(10, true, 0, 0, 0, false);
        Assert.Equal(new[] { "parked", "gate", "taxi", "takeoff", "climb", "cruise", "descent", "approach", "landed", "parked" }, seen);
        Assert.Contains("\"touch\":-240", t.ToJson());
    }

    [Fact]
    public async Task KnowsAPushbackFromTaxiing()
    {
        var x = new FakeXPlane();
        x.Values["sim/flightmodel/position/true_psi"] = "350"; x.Values["sim/flightmodel/position/hpath"] = "165"; x.Values[XPlane.Names[4]] = "1.2";
        using var xp = new XPlane(x);
        Assert.True((await xp.Read(T0)).Backwards);
        x.Values["sim/flightmodel/position/hpath"] = "5";
        Assert.False((await xp.Read(T0.AddSeconds(10))).Backwards);
        var t = new Tracker(); int sec = 0;
        void Move(int n, double gs, bool back, bool engines) { for (int i = 0; i < n; i++) { var s = At(sec += 2, true, 0, gs, 0, engines); s.Backwards = back; t.Take(s); } }
        Move(3, 0, false, false); Assert.False(t.Pushed);
        Move(4, 3, true, false); Assert.True(t.Pushed && t.Phase == "parked"); Assert.Contains("\"back\":true", t.ToJson());
        Move(4, 4, true, true); Assert.Equal("gate", t.Phase);
        Move(5, 0, false, true); Assert.True(t.Pushed); // (stopped, the tug being taken away)
        Move(3, 9, false, true); Assert.True(!t.Pushed && t.Phase == "taxi");
    }

    [Fact]
    public void FeelsRoughAirButNotATurn()
    {
        var t = new Tracker();
        for (int i = 0; i < 30; i++) t.Take(At(i * 2, false, 30000, 440, 0, true, 1.15));
        Assert.True(t.Bump < 0.01);
        for (int i = 30; i < 60; i++) t.Take(At(i * 2, false, 30000, 440, 0, true, i % 2 == 0 ? 1.3 : 0.7));
        Assert.True(t.Bump > 0.25);
    }

    [Fact]
    public async Task ServesOnlyThisPcAndOnlyItsOwnFiles()
    {
        using (var old = Server.At(48329, p => p == "old.html" ? Encoding.UTF8.GetBytes("old") : null))
        {
            Assert.True(old.Reply("GET /old.html HTTP/1.1\r\nHost: 127.0.0.1:48329").Item1.StartsWith("200"));
            Assert.True(old.Reply("GET /index.html HTTP/1.1\r\nHost: 127.0.0.1:48329").Item1.StartsWith("404"));
            Assert.True(Server.At(48329, p => null) == null);
        }
        using var s = new Server(p => p == "index.html" ? Encoding.UTF8.GetBytes("<p>cabin</p>") : null, () => "{\"link\":\"off\"}");
        using var http = new HttpClient(new HttpClientHandler { UseProxy = false });
        Assert.Equal("<p>cabin</p>", await http.GetStringAsync(s.Url));
        Assert.Contains("off", await http.GetStringAsync(s.Url + "state"));
        Assert.Equal(HttpStatusCode.NotFound, (await http.GetAsync(s.Url + "secret.txt")).StatusCode);
        Assert.Equal(HttpStatusCode.MethodNotAllowed, (await http.PostAsync(s.Url, new StringContent(""))).StatusCode);
        var other = new HttpRequestMessage(HttpMethod.Get, s.Url + "state");
        other.Headers.Host = "evil.example";
        Assert.Equal(HttpStatusCode.Forbidden, (await http.SendAsync(other)).StatusCode);
    }

    [Fact]
    public async Task OpenedAgainAtOnceItHasTheSamePort()
    {
        for (int i = 0; i < 3; i++)
        {
            using var s = new Server(p => null, () => "{}");
            Assert.Equal(Server.FirstPort, s.Port);
            using var http = new HttpClient(new HttpClientHandler { UseProxy = false });
            await http.GetStringAsync(s.Url + "state");
        }
    }

    // GitHub stood in for, with the file at another address
    sealed class FakeGitHub : HttpMessageHandler
    {
        public bool None;
        public string Version = "1.2.0", Digest = "sha256:" + string.Concat(System.Security.Cryptography.SHA256.Create().ComputeHash(Encoding.UTF8.GetBytes("new")).Select(b => b.ToString("x2")));
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage q, CancellationToken c)
        {
            var r = new HttpResponseMessage(HttpStatusCode.OK);
            if (q.RequestUri.Host != "api.github.com")
                r.Content = new StringContent("new");
            else if (None) r.StatusCode = HttpStatusCode.NotFound;
            else if (q.RequestUri.AbsolutePath.EndsWith("/latest")) r.Content = new StringContent("{\"tag_name\":\"v" + Version + "\",\"body\":\"Better\",\"assets\":[{\"name\":\"LiveCabin.exe\",\"url\":\"https://api.github.com/a/1\",\"digest\":\"" + Digest + "\"}]}");
            else { r.StatusCode = HttpStatusCode.Redirect; r.Headers.Location = new Uri("https://files.example/x"); }
            return Task.FromResult(r);
        }
    }

    [Fact]
    public async Task FindsAndChecksUpdates()
    {
        var g = new FakeGitHub();
        using var u = new Updates(g);
        var path = System.IO.Path.GetTempFileName();
        var n = await u.Newer("1.1.9");
        Assert.Equal("1.2.0", n.Version);
        Assert.Null(await u.Newer("1.2.0"));
        Assert.Null(await u.Newer("1.10.0"));
        await u.Download(n, path);
        Assert.Equal("new", System.IO.File.ReadAllText(path));
        n.Sha256 = new string('0', 64);
        System.IO.File.Delete(path);
        bool kept = false;
        try { await u.Download(n, path); kept = true; } catch (System.IO.InvalidDataException) { }
        Assert.False(kept || System.IO.File.Exists(path));
        g.None = true;
        bool said = false;
        try { await u.Newer("1.0.0"); } catch (System.IO.InvalidDataException) { said = true; }
        Assert.True(said);
    }

    [Fact]
    public async Task AsksForLittleInTheCruise()
    {
        var x = new FakeXPlane();
        x.Values[XPlane.Outside[0]] = "-3.25"; x.Values[XPlane.Outside[1]] = "0.4"; x.Values[XPlane.Outside[2]] = "0"; x.Values[XPlane.Outside[3]] = "1";
        x.Values["sim/flightmodel/forces/g_nrml"] = "1";
        x.Values["sim/time/sim_speed"] = "1";
        using var l = new Link(new XPlane(x), false);
        var now = T0;
        async Task<int> Minute()
        {
            int before = x.Asked;
            for (int i = 0; i < 30; i++) await l.Once(now = now.AddSeconds(2));
            return x.Asked - before;
        }
        await Minute();
        int parked = await Minute();
        // (asked for by the page, and with everything else left alone meanwhile)
        x.Values[XPlane.FramePeriods[1]] = "0.025";
        Assert.Equal("{\"ms\":25}", await l.Frame(true));
        // the engines are seen to start within a few looks
        x.Values[XPlane.Names[7]] = "[1,1]";
        for (int i = 0; i < 4; i++) await l.Once(now = now.AddSeconds(2));
        Assert.Contains("\"phase\":\"gate\"", l.ToJson(now));
        Assert.Contains("\"temp\":-3.3,\"rain\":0.4,\"snow\":0,\"apu\":true", l.ToJson(now).Replace("-3.2,", "-3.3,"));
        int gate = await Minute();
        x.Values[XPlane.Names[2]] = x.Values[XPlane.Names[3]] = "11000";
        x.Values[XPlane.Names[4]] = "230";
        x.Values[XPlane.Names[6]] = "0";
        x.Values[XPlane.Names[7]] = "[1,1]";
        await Minute();
        int cruise = await Minute();
        Console.WriteLine($"     {parked} requests a minute parked, {gate} on the move, {cruise} in the cruise");
        Assert.True(cruise < 170 && parked < 170 && gate < 330);
        Assert.Contains("\"phase\":\"cruise\"", l.ToJson(now));
        // rough air, a pause and the descent are still noticed
        x.Values["sim/flightmodel/forces/g_nrml"] = "1.4";
        for (int i = 0; i < 4; i++) await l.Once(now = now.AddSeconds(2));
        Assert.False(l.ToJson(now).Contains("\"bump\":0,"));
        x.Values[XPlane.Names[5]] = "-1500";
        for (int i = 0; i < 12; i++) await l.Once(now = now.AddSeconds(2));
        Assert.Contains("\"phase\":\"descent\"", l.ToJson(now));
    }

    [Fact]
    public async Task LinkKeepsTheLastReading()
    {
        var x = new FakeXPlane();
        using var l = new Link(new XPlane(x), false);
        await l.Once(DateTime.UtcNow);
        Assert.Contains("\"link\":\"on\"", l.ToJson(DateTime.UtcNow));
        Json.Parse(l.ToJson(DateTime.UtcNow));
    }
}
