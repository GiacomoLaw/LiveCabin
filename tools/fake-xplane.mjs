// Stands in for X-Plane's Web API (http://localhost:8086), for trying the app with no simulator: an A320 parked at Gatwick, or
// with "fly" flown from there to Nice in a few minutes.   node tools/fake-xplane.mjs [fly]
import http from "node:http";
import { demoAt } from "../web/js/feed.js";
const began = Date.now(),
  fly = process.argv.includes("fly");
const now = () => {
  const e = demoAt(fly ? ((Date.now() - began) / 6e4) * 15 : 0, 95),
    k = Math.min(1, Math.max(0, (e.total - e.toGo) / e.total));
  return {
    "sim/flightmodel/position/latitude": 51.148 - 7.48 * k,
    "sim/flightmodel/position/longitude": -0.19 + 7.4 * k,
    "sim/flightmodel/position/elevation": (e.alt + 200) / 3.2808,
    "sim/flightmodel/position/y_agl": e.alt / 3.2808,
    "sim/flightmodel/position/groundspeed": e.gs / 1.9438,
    "sim/flightmodel/position/vh_ind_fpm": { climb: 2000, descent: -1800, approach: -800 }[e.phase] || 0,
    "sim/flightmodel/failures/onground_any": e.alt < 1 ? 1 : 0,
    "sim/flightmodel/engine/ENGN_running": [+e.engines, +e.engines],
    "sim/time/paused": 0,
    "sim/flightmodel/forces/g_nrml": 1 + (Math.random() - 0.5) * e.bump * 3,
    "sim/time/sim_speed": 1,
    "sim/time/zulu_time_sec": 43200,
    "sim/time/local_date_days": 150,
    "AirbusFBW/SeatBeltSignsOn": +e.belts,
  };
};
const names = Object.keys(now());
http
  .createServer((q, r) => {
    const u = new URL(q.url, "http://localhost:8086"),
      one = u.pathname.match(/^\/api\/v1\/datarefs\/(\d+)\/value$/),
      send = (s, v) => {
        r.writeHead(s, { "Content-Type": "application/json" });
        r.end(JSON.stringify(v));
      };
    if (one) return send(200, { data: now()[names[one[1]]] });
    const asked = u.searchParams.getAll("filter[name]");
    if (u.pathname != "/api/v1/datarefs" || asked.some((n) => !names.includes(n))) return send(404, { error_code: "invalid_dataref_name" });
    send(200, { data: asked.map((name) => ({ id: names.indexOf(name), name })) });
  })
  .listen(8086, "localhost", () => console.log("Standing in for X-Plane on http://localhost:8086"));
