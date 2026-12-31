using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;

namespace LiveCabin.Core
{
    // Follows the flight from one sample to the next: its phase, how it touched down, and how rough the air is.
    public sealed class Tracker
    {
        const int Window = 15; // samples of g-force, half a minute of them
        readonly Queue<double> g = new Queue<double>();
        bool airborne, reachedCruise, onGround = true;
        int other, backs;
        // pushed back from the gate, until it moves forward by itself
        public bool Pushed { get; private set; }
        double vs, touch, falling;
        public string Phase { get; private set; } = "parked";
        public Sample Last { get; private set; }

        public void Take(Sample s)
        {
            // set down somewhere else: another flight
            if (Last != null && Math.Abs(s.Lat - Last.Lat) + Math.Abs(s.Lon - Last.Lon) > 0.25 * Math.Max(1, (s.Time - Last.Time).TotalSeconds / 30))
            {
                airborne = reachedCruise = false;
                touch = 0;
                g.Clear();
                onGround = s.OnGround;
            }
            if (Last == null) { onGround = s.OnGround; vs = s.VerticalSpeedFpm; }
            // a bounce is not a takeoff: it takes two samples running to change
            if (s.OnGround != onGround) { if (++other >= 2) { onGround = s.OnGround; other = 0; } } else other = 0;
            if (!s.Paused)
            {
                vs += (s.VerticalSpeedFpm - vs) * 0.35;
                if (!s.OnGround) falling = s.AglFt < 60 ? s.VerticalSpeedFpm : 0;
                if (Last != null && !Last.OnGround && s.OnGround) touch = Math.Min(0, falling); // (0 where it was not seen low enough to say)
                if (!onGround)
                {
                    if (!airborne) { airborne = true; reachedCruise = false; }
                    g.Enqueue(s.G);
                    while (g.Count > Window) g.Dequeue();
                }
                else g.Clear();
            }
            if (!onGround || airborne) { Pushed = false; backs = 0; }
            else if (s.Backwards) { if (++backs >= 2) Pushed = true; }
            else { backs = 0; if (s.GroundSpeedKt > 3) Pushed = false; }
            Phase = PhaseOf(s);
            if (Phase == "cruise") reachedCruise = true;
            // parked after a flight: the next one starts afresh (the touchdown is kept until then)
            if (Phase == "parked" && airborne) { airborne = false; reachedCruise = false; }
            if (Phase == "takeoff") touch = 0;
            Last = s;
        }

        string PhaseOf(Sample s)
        {
            if (onGround)
            {
                if (!s.EnginesRunning && s.GroundSpeedKt < 30) return "parked";
                if (airborne) return "landed";
                if (s.GroundSpeedKt < 3 || Pushed) return "gate";
                return s.GroundSpeedKt < 40 ? "taxi" : "takeoff";
            }
            if (vs > 400) return s.AglFt < 3000 && reachedCruise ? "approach" : "climb";
            if (vs < -400) return s.AglFt < 3000 ? "approach" : "descent";
            if (s.AglFt < 3000) return reachedCruise ? "approach" : "climb";
            // level on the way up or down is not the cruise, unless it stays low
            return "cruise";
        }

        // Level and high up in the cruise, or parked with the engines off, where hardly anything is worth asking for at every look
        public bool Settled => Last != null && !Last.Paused && (Phase == "cruise" ? Last.AglFt > 10000 && Math.Abs(vs) < 150 : Phase == "parked" && Last.GroundSpeedKt < 1);

        // How far the g-force strays from its average: about 0.01 in smooth air
        public double Bump
        {
            get
            {
                if (g.Count < 4) return 0;
                double mean = g.Average();
                return Math.Sqrt(g.Average(x => (x - mean) * (x - mean)));
            }
        }

        public string ToJson()
        {
            var s = Last;
            var b = new StringBuilder("{\"phase\":").Append(Json.Quote(Phase));
            void Num(string k, double v) => b.Append(",\"").Append(k).Append("\":").Append(Json.Number(double.IsNaN(v) || double.IsInfinity(v) ? 0 : v));
            void Is(string k, bool v) => b.Append(",\"").Append(k).Append("\":").Append(v ? "true" : "false");
            Num("lat", s.Lat); Num("lon", s.Lon); Num("alt", Math.Round(s.AltFt)); Num("agl", Math.Round(s.AglFt)); Num("gs", Math.Round(s.GroundSpeedKt)); Num("vs", Math.Round(vs));
            Num("bump", Math.Round(Bump, 3)); Num("touch", Math.Round(touch)); Num("rate", s.Rate);
            Is("ground", onGround); Is("back", Pushed); Is("engines", s.EnginesRunning); Is("paused", s.Paused);
            if (s.Temp.HasValue) Num("temp", Math.Round(s.Temp.Value, 1));
            if (s.Rain.HasValue) Num("rain", Math.Round(s.Rain.Value, 2));
            if (s.Snow.HasValue) Num("snow", Math.Round(s.Snow.Value, 2));
            if (s.Apu.HasValue) Is("apu", s.Apu.Value > 0);
            if (s.Belts.HasValue) Is("belts", s.Belts.Value);
            if (s.Clock.HasValue) Num("clock", Math.Round((s.Clock.Value - new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc)).TotalMilliseconds));
            return b.Append('}').ToString();
        }
    }
}
