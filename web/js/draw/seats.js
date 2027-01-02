// The seats with whoever is in them, the toilets, the smoke and the signs, the film, and the upper deck
import { lapLook } from "../children.js";
import { above, ABOVE } from "../layout.js";
import { showing } from "../reel.js";
import { deep } from "../sleep.js";
import { chosen, era, face, facing, inView, person, SETTLE } from "./figures.js";
import { pilotsOf, who } from "./holdview.js";
import { BACK, picture, put, rr, TAU, turned } from "./pictures.js";
import { dye, seatBack } from "./scene.js";
import { CLOTH, clothOf, DEEP, deepSeat, insideUpper, rug, seatBack747 } from "./scene747.js";
import { bed, BED, duvet, seatBack777 } from "./scene777.js";
import { backBuilt, clothBuilt } from "./scenefleet.js";
import { luggage, pushed } from "./things.js";

// the light of whoever is reading, or looking at a screen
const WARM = "rgba(255,226,172,.42)";
const COOL = "rgba(150,196,255,.32)";
export const GLOWS = {
  ...Object.fromEntries(["read", "mag", "puzzle", "sudoku", "journal", "study", "papers"].map((k) => [k, WARM])),
  ...Object.fromEntries(["laptop", "film", "phone", "game", "pictures", "plan"].map((k) => [k, COOL])),
};
export const glows = {};
function glow(colour) {
  if (glows[colour]) return glows[colour];
  const e = document.createElement("canvas"),
    c = e.getContext("2d"),
    g = c.createRadialGradient(44, 44, 2, 44, 44, 44);
  e.width = e.height = 88;
  g.addColorStop(0, colour);
  g.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, 88, 88);
  return (glows[colour] = e);
}
// Draws the cabin into a canvas. view: { x, y, k } is the middle of what is shown and how many pixels a centimetre is
// Whoever is in a seat is part of the still picture too, and only drawn again when they do something else or move a little, a few of them a
// frame, so that a full cabin costs no more than an empty one
// (what comes out from under a seat, as far as it has come)
const part = (c, p, img, far) => {
  if (img) {
    c.save();
    c.translate(p.x, p.y);
    c.rotate((p.rot * Math.PI) / 180);
    c.translate((far - 1) * 24, 0);
    put(c, img, DEEP);
    c.restore();
  }
};
// bit by bit: into a picture that nobody sees yet, a strip or two with every frame. Gives how many are left
export function seats(still, S, L, t, seen, calm, hold = false, bits = 0) {
  // (a few times a second, all at once: touching the picture is what costs. Whoever is not in it yet, or has got up, does not wait for that)
  const { men, px, close } = still,
    due = !hold && (t - (still.seated || 0) >= (calm ? 400 : 105) || !men.size),
    again = [];
  if (due) still.seated = t;
  let few = 24;
  const backOf = (o) =>
    picture(
      `back ${L.built || L.aircraft == "b747" || L.dye ? L.id : L.kin || L.aircraft} ${o.cls}|${px}`,
      () =>
        L.built
          ? backBuilt(L, o)
          : L.suites
            ? seatBack777(o.cls)
            : L.aircraft == "b747"
              ? seatBack747(o.cls != "eco", clothOf(o))
              : L.dye
                ? dye(L.dye[o.cls == "biz" ? "biz" : "eco"], seatBack(o.cls == "biz"))
                : seatBack(o.cls == "biz"),
      BACK,
      px,
    );
  // (beds are only there once their pictures are)
  const made = (L.suites || L.beds) && Boolean(picture(`bed|${px}`, bed, BED, px) && picture(`duvet|${px}`, duvet, BED, px)),
    flat = (p) => p.tilt > 0 && ((made && (p.k == "sleep" || p.k == "bed")) || deep(L.byId[p.seat]));
  // (one in First from before there were beds, which goes back until it is nearly flat)
  const under = (o) => picture(`deep ${L.id}|${px}`, () => deepSeat(L.built ? clothBuilt(L, o) : CLOTH[clothOf(o)]), DEEP, px),
    over = (p) => {
      const n = +p.id.slice(1) % 3;
      return picture(`rug ${n}|${px}`, () => rug(["#8c6a5c", "#5d6f88", "#a39a86"][n]), DEEP, px);
    };
  for (const p of S.people) {
    const was = men.get(p.id);
    if (!due && (was ? p.st == "seat" && !p.hidden : p.st != "seat")) continue;
    const on = p.st == "seat" && !p.hidden && p.x > still.x0 - 60 && p.x < still.x1 + 60 && t - facing(p, t).since > SETTLE;
    if (!on) {
      if (was) {
        men.delete(p.id);
        again.push(was);
      }
      continue;
    }
    if (was && was.p == p && !(was.f.img && !was.f.img.width) && (few <= 0 || !seen(p.x))) continue;
    const f = (seen(p.x) ? inView : face)(p, t, px, close),
      o = L.byId[p.seat];
    if (!f.img) continue; // (out of view, and not made yet: the next time)
    const tilt = p.tilt > 0 && !o.suite && !backOf(o) ? 0 : p.tilt || 0;
    if (was && was.f.img == f.img && was.tilt == tilt && was.p == p && was.flat == flat(p) && was.lap == (p.lap && lapLook(p))) continue;
    if (was) few--;
    const now = { p, f, tilt, flat: flat(p), lap: p.lap && lapLook(p), x: p.x, y: p.y };
    men.set(p.id, now);
    again.push(now);
  }
  if (!again.length && !still.todo?.length) return 0;
  const all = [...men.values()].sort((a, b) => a.x - b.x || a.y - b.y),
    near = (a, b) => {
      const w = a.flat || b.flat;
      return Math.abs(a.x - b.x) < (w ? 215 : 135) && Math.abs(a.y - b.y) < (w ? 165 : 90);
    };
  const those = (c, list) => {
    // (a suite's seat goes flat)
    for (const { p, tilt } of list)
      if (tilt > 0 && L.byId[p.seat].suite && (p.k == "sleep" || p.k == "bed"))
        turned(c, p, picture(`bed|${px}`, bed, BED, px), BED, L.byId[p.seat].slim);
    // From the tail forward, so that a back that is reclined, a little further aft, goes over the table of whoever sits behind it
    for (let i = list.length - 1; i >= 0; i--) {
      const { p, f, tilt } = list[i],
        o = L.byId[p.seat],
        img = tilt > 0 && !o.suite && backOf(o);
      const low = tilt > 0 && deep(o);
      if (low) part(c, p, under(o), tilt);
      if (img) {
        c.save();
        c.translate(p.x + tilt * (low ? 18 : 10), p.y);
        put(c, img, BACK);
        c.restore();
      }
      person(c, p, t, px, close, f, p.rot, low ? tilt * 1.8 : tilt);
      if (low && p.k == "sleep" && !p.child) part(c, p, over(p), tilt);
      if (tilt > 0 && p.k == "sleep" && o.suite) turned(c, p, picture(`duvet|${px}`, duvet, BED, px), BED, o.slim);
    }
  };
  if (again.length > 40 && bits) still.todo = still.strips.map((_, i) => i);
  else if (again.length > 40) {
    still.todo = null;
    still.redo([still.x0, still.y0, still.x1, still.y1], (c) => those(c, all));
    return 0;
  }
  if (still.todo?.length) {
    for (let n = bits || still.todo.length; n > 0 && still.todo.length; n--) {
      const [a, b] = still.strip(still.todo.shift());
      still.redo([a, still.y0, b, still.y1], (c) =>
        those(
          c,
          all.filter((m) => m.x > a - 220 && m.x < b + 220),
        ),
      );
    }
    if (again.length > 40) return still.todo.length;
  }
  for (const a of again) {
    const around = a.flat ? WIDE : AROUND,
      list = all.filter((b) => near(a, b));
    still.redo([a.x - around[0], a.y - around[1], a.x + around[2], a.y + around[3]], (c) => those(c, list));
  }
  return still.todo?.length || 0;
}
// Cigarettes: a glow, and the smoke going up from it; and the haze over the rows where they smoke
function cigarette(c, p, t) {
  const n = +p.id.slice(1),
    a = (p.rot * Math.PI) / 180,
    x = p.x + Math.cos(a) * 21 - Math.sin(a) * 9,
    y = p.y + Math.sin(a) * 21 + Math.cos(a) * 9,
    draw = Math.max(0, Math.sin(t / 1900 + n));
  c.strokeStyle = "#f7f4ec";
  c.lineWidth = 2.4;
  c.beginPath();
  c.moveTo(x - Math.cos(a) * 9, y - Math.sin(a) * 9);
  c.lineTo(x, y);
  c.stroke();
  c.fillStyle = `rgb(255,${110 + 90 * draw},50)`;
  c.beginPath();
  c.arc(x, y, 1.7 + draw, 0, TAU);
  c.fill();
  for (let i = 0; i < 4; i++) {
    const u = (t / 4200 + i / 4 + n * 0.13) % 1;
    c.fillStyle = `rgba(226,229,233,${0.3 * (1 - u) * Math.min(1, u * 6)})`;
    c.beginPath();
    c.arc(x + Math.sin(u * 5 + n + i) * 9 * u + u * 14, y - u * 22, 3 + u * 15, 0, TAU);
    c.fill();
  }
}
// (made small a few times a second and stretched, which is all that something so soft needs)
export const clouds = {};
function haze(c, id, x0, x1, y0, y1, much, t) {
  if (much < 0.03) return;
  const m = (clouds[id] ||= { at: -1e9, c: document.createElement("canvas").getContext("2d") }),
    w = x1 - x0,
    h = y1 - y0,
    k = 1 / 12;
  if (Math.abs(t - m.at) > 220) {
    m.at = t;
    const W_ = Math.ceil(w * k),
      H_ = Math.ceil(h * k);
    m.c.setTransform(1, 0, 0, 1, 0, 0);
    // (cleared, and not made anew each time)
    if (m.c.canvas.width != W_ || m.c.canvas.height != H_) {
      m.c.canvas.width = W_;
      m.c.canvas.height = H_;
    } else m.c.clearRect(0, 0, W_, H_);
    const g = glow("rgba(214,217,222,.5)"),
      n = Math.max(3, Math.round(w / 170));
    m.c.scale(k, k);
    for (let i = 0; i < n; i++)
      for (const q of [0, 1]) {
        const r = 330 + ((i * 53) % 90),
          x = ((i + 0.5) / n) * w + Math.sin(t / 9000 + i * 2 + q) * 34,
          y = (q ? 0.7 : 0.3) * h + Math.cos(t / 11000 + i + q * 3) * 26;
        m.c.drawImage(g, x - r / 2, y - r / 2, r, r);
      }
  }
  c.globalAlpha = Math.min(0.5, much * 0.55);
  c.drawImage(m.c.canvas, x0, y0, w, h);
  c.globalAlpha = 1;
}
export function smoke(c, S, L, people, t, seen) {
  for (const p of people) if (p.k == "smoke") cigarette(c, p, t);
  for (const cls in S.haze || {}) {
    if (cls == "up") continue;
    const xs = ((L.puffs ||= {})[cls] ||= L.seats.filter((s) => s.smoke && s.cls == cls).map((s) => s.x));
    if (xs.length) haze(c, cls, Math.min(...xs) - 150, Math.max(...xs) + 110, 14, L.W - 14, S.haze[cls], t);
  }
}
// what shows over somebody in the dark, or when they want something: a screen or a lamp, a call bell, and crying
export function signs(c, p, t, night) {
  if (night && p.st == "seat" && GLOWS[p.k] && !(era && p.k == "film")) put(c, glow(GLOWS[p.k]), [p.x - 66, p.y - 44, 88, 88]);
  if (p.call) {
    const g = c.createRadialGradient(p.x + 26, p.y, 1, p.x + 26, p.y, 17);
    g.addColorStop(0, "rgba(255,190,90,.9)");
    g.addColorStop(1, "rgba(255,190,90,0)");
    c.fillStyle = g;
    c.beginPath();
    c.arc(p.x + 26, p.y, 17, 0, TAU);
    c.fill();
    c.fillStyle = "#ffd48a";
    c.beginPath();
    c.arc(p.x + 26, p.y, 4.5 + Math.sin(t / 250), 0, TAU);
    c.fill();
  }
  if (p.cry > 0) {
    c.strokeStyle = "#fff";
    c.lineWidth = 2;
    const a = (t / 700) % 1;
    c.globalAlpha = 1 - a;
    c.beginPath();
    c.arc(p.x, p.y, 16 + a * 18, 0, TAU);
    c.stroke();
    c.globalAlpha = 1;
  }
}
// the upper deck: the pilots with their flight engineer, whoever is in the lounge, and the crew there
export function upstairs(c, S, L, { t, px, close, picked, lod }) {
  const up = [...S.people, ...S.crew].filter((p) => (p.deck || above(p.x)) && !p.hidden && !["out", "gone"].includes(p.st)),
    near = who(S, picked),
    at = (p, f) => {
      if (!above(p.x)) return f();
      c.save();
      c.translate(-ABOVE, 0);
      f();
      c.restore();
    };
  if (lod) {
    for (const p of up) {
      c.fillStyle = p.crew ? "#e2574c" : "#ece7dc";
      c.beginPath();
      c.arc(above(p.x) ? p.x - ABOVE : p.x, p.y, 20, 0, TAU);
      c.fill();
    }
    return;
  }
  for (const p of pilotsOf(S, L, 1)) {
    if (near == p) chosen(c, p.x, p.y, t);
    person(c, p, t, px, close);
  }
  if (!S.pilots)
    for (const [i, [x, y, rot]] of [
      [514, 243, 180],
      [514, 367, 180],
      [640, 210, 270],
    ].entries())
      person(
        c,
        {
          crew: true,
          pilot: true,
          id: "pi" + i,
          item: "sit",
          act: "",
          rot,
          x,
          y,
          path: [],
          top: "#e9ecf2",
          hair: ["#3a2a20", "#4a3324", "#8b8782"][i],
          skin: ["#e2b48f", "#c98f66", "#e2b48f"][i],
        },
        t,
        px,
        close,
      );
  if (near && up.includes(near)) at(near, () => chosen(c, near.x, near.y, t));
  for (const l of L.lavs)
    if (above(l.x))
      at(l, () => {
        if (within(S, S.lavs[l.id])) inUse(c, l);
        c.fillStyle = S.lavs[l.id] ? "#d9574c" : "#aab2bd";
        c.fillRect(...l.gap);
        c.fillStyle = S.lavs[l.id] ? "#ff7a7a" : "#3ecf6e";
        c.beginPath();
        c.arc(...l.mark, 4, 0, TAU);
        c.fill();
      });
  for (const k of S.carts) if (above(k.x) && k.x != k.home) at(k, () => pushed(c, L, k, px));
  for (const p of [...up].sort((a, b) => (b.st == "seat") - (a.st == "seat") || b.x - a.x))
    at(p, () => {
      const o = !p.crew && p.st == "seat" && p.tilt > 0 && L.byId[p.seat],
        img = o && picture(`back ${L.id} ${o.cls}|${px}`, () => seatBack747(true, clothOf(o)), BACK, px);
      if (img) {
        c.save();
        c.translate(p.x + p.tilt * 10, p.y);
        put(c, img, BACK);
        c.restore();
      }
      if (p.st != "seat") luggage(c, p, px);
      person(c, p, t, px, close);
    });
  const night = S.dim > 0.015 && !L.smoking ? S.dim : 0;
  if (night) {
    c.fillStyle = `rgba(10,20,40,${night})`;
    c.fill((L.above ||= new Path2D(insideUpper)));
  }
  for (const p of up) if (!p.crew) at(p, () => signs(c, p, t, night));
  if (L.smoking) {
    for (const p of up) if (p.k == "smoke") cigarette(c, p, t);
    if (S.haze) haze(c, "up", 900, 1450, 150, 460, S.haze.up, t);
  }
}
const AROUND = [64, 44, 66, 44];
const WIDE = [122, 84, 66, 84];
// The film: a screen at the front of each part of the cabin, rolled up when there is none, and the light of the projector in the ceiling going to it over
// everybody's heads. What is on it changes from shot to shot, and flickers as it did
const SHOTS = [
  [255, 236, 200],
  [150, 190, 255],
  [255, 190, 120],
  [210, 225, 235],
  [120, 160, 210],
  [255, 214, 160],
  [190, 220, 180],
  [235, 235, 235],
];
export function pictures(c, S, L, t, seen) {
  const on = showing(S),
    stuck = S.reel?.stuck,
    m = L.W / 2,
    shot = Math.floor(t / 2600 + Math.sin(t / 9100) * 0.8),
    h = ((shot * 2654435761) >>> 0) / 2 ** 32;
  const lit = stuck ? 0 : (0.55 + 0.45 * h) * (0.94 + 0.06 * Math.sin(t / 21)),
    [r, g, b] = SHOTS[Math.floor(h * 97) % SHOTS.length];
  for (const q of L.screens) {
    if (!seen(q.x) && !seen(q.lamp)) continue;
    const half = Math.min(54, L.W * 0.1);
    c.fillStyle = "#14181f";
    c.fillRect(q.x - 5, m - half - 3, 7, 2 * half + 6);
    // (the projector, in the ceiling)
    c.globalAlpha = on ? 0.85 : 0.4;
    c.fillStyle = "#1b2029";
    rr(c, q.lamp - 4, m - 13, 34, 26, 4);
    c.fill();
    c.strokeStyle = "#59616e";
    c.lineWidth = 1.5;
    c.stroke();
    c.fillStyle = on && lit ? "#fff6dd" : "#59616e";
    c.beginPath();
    c.arc(q.lamp - 4, m, 4.5, 0, TAU);
    c.fill();
    c.globalAlpha = 1;
    if (!on) continue;
    c.fillStyle = lit ? `rgb(${(r * lit) | 0},${(g * lit) | 0},${(b * lit) | 0})` : "#8f959c";
    c.fillRect(q.x - 2, m - half, 6, 2 * half);
    if (!lit) continue;
    c.save();
    c.globalCompositeOperation = "lighter";
    const beam = c.createLinearGradient(q.lamp, 0, q.x, 0),
      a = lit * (L.smoking ? 0.2 : 0.12);
    beam.addColorStop(0, `rgba(${r},${g},${b},${a * 1.5})`);
    beam.addColorStop(0.25, `rgba(${r},${g},${b},${a * 0.7})`);
    beam.addColorStop(1, `rgba(${r},${g},${b},${a * 0.8})`);
    c.fillStyle = beam;
    c.beginPath();
    c.moveTo(q.lamp - 6, m - 3);
    c.lineTo(q.x + 4, m - half);
    c.lineTo(q.x + 4, m + half);
    c.lineTo(q.lamp - 6, m + 3);
    c.closePath();
    c.fill();
    const glow_ = c.createRadialGradient(q.x + 4, m, 8, q.x + 4, m, 180);
    glow_.addColorStop(0, `rgba(${r},${g},${b},${lit * 0.34})`);
    glow_.addColorStop(1, `rgba(${r},${g},${b},0)`);
    c.fillStyle = glow_;
    c.beginPath();
    c.arc(q.x + 4, m, 180, -Math.PI / 2, Math.PI / 2);
    c.fill();
    c.restore();
  }
}
export const within = (S, id) => Boolean(id && (S.people[+id.slice(1)] || S.pilots?.find((p) => p.id == id))?.hidden);
export const COTS = { up: 1, in: 1 };
// a curtain across an aisle, seen from above: its folds
export const CURTAIN = [-8, -30, 16, 60];
export const curtain = () =>
  `<path d="M0 -28q7 3.500 0 7t0 7t0 7t0 7t0 7t0 7t0 7t0 7" fill="none" stroke="#0005" stroke-width="7" stroke-linecap="round" transform="translate(1.500 1.500)"/><path d="M0 -28q7 3.500 0 7t0 7t0 7t0 7t0 7t0 7t0 7t0 7" fill="none" stroke="#4a5a7c" stroke-width="5.500" stroke-linecap="round" stroke-linejoin="round"/><path d="M0 -28q7 3.500 0 7t0 7t0 7t0 7t0 7t0 7t0 7t0 7" fill="none" stroke="#6d7ea3" stroke-width="1.600"/>`;
export function inUse(c, l) {
  c.fillStyle = "rgba(22,28,40,.6)";
  rr(c, l.x + 3, l.y + 3, l.w - 6, l.h - 6, 3);
  c.fill();
  const x = l.x + l.w / 2,
    y = l.y + l.h / 2;
  c.fillStyle = "#d9574c";
  c.beginPath();
  c.arc(x, y, 15, 0, TAU);
  c.fill();
  c.fillStyle = "#fff";
  c.beginPath();
  c.arc(x, y - 5, 3.6, 0, TAU);
  c.fill();
  rr(c, x - 5, y - 0.5, 10, 9, 3.5);
  c.fill();
}
