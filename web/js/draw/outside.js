// What is around the aircraft, and the dark inside it
import { blinds } from "../longhaul.js";
import { rr, TAU } from "./pictures.js";
import { windows320 } from "./scene.js";
import { inside747, windows747 } from "./scene747.js";
import { inside777, windows777 } from "./scene777.js";
import { insideBuilt, windowsBuilt } from "./scenefleet.js";

// the dark in the cabin, which stops at its walls; warmer as it comes up in the morning. Gives how dark it is
export function dark(c, S, L) {
  const night = S.dim > 0.015 ? S.dim : 0;
  if (!night) return 0;
  c.fillStyle = `rgba(${S.wake && S.lights == "Coming up" ? "58,28,34" : "10,20,40"},${night})`;
  if (L.kin) c.fillRect(0, 0, L.LEN, L.W);
  else c.fill((L.inside ||= new Path2D(L.built ? insideBuilt(L) : L.suites ? inside777(L) : inside747(L))));
  return night;
}
// The night outside: the skin of the aircraft, its wings and tail go dark with the sky, while what is inside keeps its own light. The windows
// show warm where the blinds are up, and there are the lights at the ends of the wings, red on the left and green on the right, and the tail
export function nightfall(c, S, L, g, lod, seen) {
  if (g < 0.02) return;
  if (!L.outside) {
    L.outside = new Path2D();
    L.outside.rect(-9000, -9000, 30000, 18000);
    if (L.kin) L.outside.rect(0, 0, L.LEN, L.W);
    else L.outside.addPath((L.inside ||= new Path2D(L.built ? insideBuilt(L) : L.suites ? inside777(L) : inside747(L))));
  }
  c.fillStyle = `rgba(7,12,24,${0.7 * g})`;
  c.fill(L.outside, "evenodd");
  if (!lod) {
    const down = blinds(S),
      list = windowsOf(L),
      w2 = L.kin ? 13.5 : 12,
      warm = 0.8 * g * Math.max(0.12, 1 - (S.dim || 0) * 1.7);
    c.fillStyle = `rgba(255,217,158,${warm})`;
    for (let i = 0; i < list.length; i++) {
      const w = list[i];
      if (((i * 61) % 97) / 97 < down * 0.94 || !seen(w.x)) continue;
      c.save();
      c.translate(w.x, w.y);
      c.rotate((w.tilt * Math.PI) / 180);
      rr(c, -w2, -3.7, 2 * w2, 7.4, 3);
      c.fill();
      c.restore();
    }
  }
  const [, , w2, w3, , far] = L.wing,
    tip = (w2 + w3) / 2,
    lamp = (x, y, f, r) => {
      const h = c.createRadialGradient(x, y, 1, x, y, r);
      h.addColorStop(0, `rgba(${f},${0.95 * g})`);
      h.addColorStop(0.25, `rgba(${f},${0.4 * g})`);
      h.addColorStop(1, `rgba(${f},0)`);
      c.fillStyle = h;
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fill();
    };
  lamp(tip, L.W + 14 + far * 0.86, "255,70,60", 70);
  lamp(tip, -14 - far * 0.86, "80,255,130", 70);
  lamp(L.bounds.x1 - 30, L.W / 2, "255,250,235", 60);
}
// What is under and around the aircraft: the concrete of the stand, in slabs, with the line it came in along and the edge of the bay; the asphalt of a
// taxiway; or the sky, with the haze far below and a few clouds. It is part of the still picture, so it costs nothing while it is looked at
export const AROUND_ = { stand: "#4b5057", taxi: "#3c4046", sky: "#3d5a78" };
export const placeOf = (S) =>
  ["climb", "cruise", "descent", "approach"].includes(S.stage)
    ? "sky"
    : ["waiting", "boarding", "parked", "leaving", "turn", "empty"].includes(S.stage) || (S.stage == "ready" && !S.pushed)
      ? "stand"
      : "taxi";
export function surroundings(c, L, where, a_, b_, ya, yb) {
  const m = L.W / 2,
    x0 = -1600,
    x1 = L.LEN + 1800,
    in_ = (x, q) => x + q > a_ && x - q < b_,
    n = (i) => {
      const v = Math.sin(i * 127.1 + 31.7) * 43758.5453;
      return v - Math.floor(v);
    };
  if (where == "sky") {
    for (let i = 0; i < 46; i++) {
      const x = x0 + n(i) * (x1 - x0),
        y = m + (n(i + 50) - 0.5) * 2600,
        q = 160 + n(i + 100) * 420,
        a = 0.05 + n(i + 150) * 0.1;
      if (!in_(x, q) || y + q < ya || y - q > yb) continue;
      const g = c.createRadialGradient(x, y, 1, x, y, q);
      g.addColorStop(0, `rgba(226,236,246,${a.toFixed(3)})`);
      g.addColorStop(0.55, `rgba(214,227,240,${(a * 0.55).toFixed(3)})`);
      g.addColorStop(1, "rgba(205,220,236,0)");
      c.fillStyle = g;
      c.beginPath();
      c.arc(x, y, q, 0, TAU);
      c.fill();
    }
    return;
  }
  if (where == "stand") {
    // (slabs of seven and a half metres, each a little lighter or darker than the next)
    const d = 375;
    for (let i = Math.floor(a_ / d); i * d < b_; i++)
      for (let j = -5; j < 5; j++) {
        if (m + (j + 1) * d < ya || m + j * d > yb) continue;
        const v = n(i * 13 + j * 7);
        c.fillStyle = v > 0.5 ? `rgba(255,255,255,${((v - 0.5) * 0.07).toFixed(3)})` : `rgba(0,0,0,${((0.5 - v) * 0.12).toFixed(3)})`;
        c.fillRect(i * d, m + j * d, d, d);
      }
    c.fillStyle = "rgba(20,24,30,.42)";
    for (let i = Math.floor(a_ / d); i * d < b_ + 4; i++) c.fillRect(i * d - 2, m - 5 * d, 4, 10 * d);
    for (let j = -5; j <= 5; j++) c.fillRect(x0, m + j * d - 2, x1 - x0, 4);
  }
  c.fillStyle = where == "stand" ? "#d9b13b" : "#c9a234";
  c.fillRect(x0, m - 8, x1 - x0, 16);
}
// (the aircraft's own shadow on the ground, softer towards its edge)
export function shadow(c, L) {
  const a = L.bounds.x0 + 60,
    w = L.bounds.x1 - L.bounds.x0 - 130;
  for (let i = 0; i < 6; i++) {
    c.fillStyle = "rgba(0,0,0,.075)";
    rr(c, a - 40 + i * 12, -14 - 66 + i * 11, w + 80 - i * 24, L.W + 28 + 132 - i * 22, 90);
    c.fill();
  }
}
export const windowsOf = (L) => (L.windows ||= (L.built ? windowsBuilt : L.suites ? windows777 : !L.kin ? windows747 : windows320)(L));
