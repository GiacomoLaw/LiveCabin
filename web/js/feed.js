// What the aircraft is doing: read from X-Plane by the app (/state), or flown by itself for the demo.
const RAD = Math.PI / 180;
export function distance(a, b) {
  const h = Math.sin(((b.lat - a.lat) * RAD) / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(((b.lon - a.lon) * RAD) / 2) ** 2;
  return 2 * 3440.065 * Math.asin(Math.min(1, Math.sqrt(h)));
}
// how high the sun is, in degrees, at a time and place
export function sunHeight(ms, lat, lon) {
  const d = new Date(ms), day = (Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5,
    dec = -23.44 * Math.cos(((day + 10) * 2 * Math.PI) / 365.25), hour = (d.getUTCHours() + d.getUTCMinutes() / 60 + lon / 15 - 12) * 15;
  return Math.asin(Math.sin(lat * RAD) * Math.sin(dec * RAD) + Math.cos(lat * RAD) * Math.cos(dec * RAD) * Math.cos(hour * RAD)) / RAD;
}
// about how long the flight takes, in minutes in the air
export const flightTime = (nm) => Math.max(25, Math.round(nm / 7.3 + 18));

// X-Plane's clock where a reading comes without it: on from the last that had one, and the PC's own only if there never was one. The two can be
// twelve hours apart, and the cabin would go from night to day and back
let known = null;
const clockOf = (now) => (known && now >= known.at && now - known.at < 36e5 ? known.clock + now - known.at : now);
// a reading from the app as the cabin takes it
export function fromSim(r, flight, now = Date.now()) {
  const nm = flight.dep && flight.arr ? distance(flight.dep, flight.arr) : 700, total = flight.mins || flightTime(nm),
    left = flight.arr && r.lat != null ? distance(r, flight.arr) : nm;
  const air = !r.ground, // (at the speed of the cruise while it is still climbing to it)
    pace = r.phase == "climb" ? Math.max(r.gs, 420) : r.gs > 120 ? r.gs : 400, toGo = air ? Math.max(1, (left / Math.max(pace, 160)) * 60 + (left > 40 ? 6 : 2)) : total,
    clock = r.clock || clockOf(now);
  if (r.clock) known = { clock: r.clock, at: now };
  return { phase: r.phase, alt: r.alt, agl: r.agl, gs: r.gs, vs: r.vs, belts: r.belts ?? null, bump: r.bump || 0, engines: r.engines, push: r.back || false, touch: r.touch || 0, out: r.temp ?? null, rain: r.rain || 0, snow: r.snow || 0, apu: r.apu || false,
    dark: r.lat == null ? false : sunHeight(clock, r.lat, r.lon) < -3, toGo, total, left, now: clock, hour: (((clock / 36e5) % 24) + (r.lon || 0) / 15 + 24) % 24 };
}

// ---------- the demo flight ----------
// [minute, phase, altitude, ground speed]; the cruise is as long as the flight needs
export function demoAt(min, total = 95, at = 0) {
  // (19 minutes up, and 26 down)
  const cruise = Math.max(5, total - 45), t0 = 12, points = [
    [0, "gate", 0, 0], [1.5, "gate", 0, 3], [3, "gate", 0, 0], [4, "taxi", 0, 12], [t0 - 0.7, "takeoff", 0, 90], [t0, "climb", 0, 150], [t0 + 5, "climb", 11000, 300], [t0 + 19, "cruise", 36000, 450],
    [t0 + 19 + cruise, "descent", 36000, 450], [t0 + 19 + cruise + 16, "descent", 9500, 300], [t0 + 19 + cruise + 20, "approach", 4000, 210], [t0 + total, "landed", 0, 120],
    [t0 + total + 1, "landed", 0, 20], [t0 + total + 6, "parked", 0, 0], [1e9, "parked", 0, 0]];
  const i = points.findIndex((p, i) => min >= p[0] && min < points[i + 1][0]), a = points[Math.max(0, i)], b = points[Math.max(0, i) + 1],
    k = Math.min(1, (min - a[0]) / Math.max(0.01, b[0] - a[0])), alt = b[0] > 1e8 ? 0 : a[2] + (b[2] - a[2]) * k, up = min >= t0 && min < t0 + total,
    into = min - t0 - 19, rough = up && into > cruise * 0.55 && into < cruise * 0.55 + 4;
  return { phase: a[1], alt, agl: alt, gs: a[3] + (b[0] > 1e8 ? 0 : (b[3] - a[3]) * k), vs: 0, push: min >= 1.5 && min < 4, engines: min > 2.4 && min < t0 + total + 6, belts: a[1] == "parked" ? min < t0 + total + 6.6 : up ? alt < 10000 || rough : true,
    bump: rough ? 0.24 : up && alt < 9000 ? 0.05 : 0.01, touch: 138, dark: false, out: up ? Math.max(-50, 12 - alt / 500) : 12, rain: min < t0 + 3 ? 0.4 : 0, snow: 0, apu: true, toGo: up ? t0 + total - min : total, total, hour: 11, now: at + min * 6e4, over: min > t0 + total + 6 };
}

// What the app costs X-Plane: its frame times, in turns with the app at work and at rest
export function compare(work, rest) {
  // (each turn's middle value, and then how each pair differs)
  const mid = (l) => { const s = [...l].sort((a, b) => a - b), n = s.length >> 1; return s.length % 2 ? s[n] : (s[n - 1] + s[n]) / 2; }, w = work.map(mid), r = rest.map(mid), d = w.map((x, i) => x - r[i]), mean = (l) => l.reduce((a, b) => a + b, 0) / l.length, by = mean(d),
    err = Math.sqrt(d.reduce((a, x) => a + (x - by) ** 2, 0) / (d.length - 1) / d.length);
  return { work: 1000 / mean(w), rest: 1000 / mean(r), by, err, clear: Math.abs(by) > 2.6 * err && Math.abs(by) > 0.05 };
}
