// The drawing: the still parts (web/js/scene.js) and each person and thing (web/js/art.js) are SVG in PilotCentre's style, made into
// pictures once and kept, so that a full aircraft costs little to draw beside the simulator.
import { curtains } from "../aboard.js";
import { L_, period } from "../basis.js";
import { cot, COT, cotLook } from "../children.js";
import { above } from "../layout.js";
import { blinds } from "../longhaul.js";
import { showing } from "../reel.js";
import { chosen, era, face, facing, person, setEra, SETTLE, wheels } from "./figures.js";
import { hold, outline, pilotsOf, stowed, who } from "./holdview.js";
import { AROUND_, dark, nightfall, placeOf, shadow, surroundings, windowsOf } from "./outside.js";
import { arrived, dropPictures, fine, insist, picture, put, rr, shown, TAU, tidy, turned, waits } from "./pictures.js";
import { cabinScene, holdScene } from "./scene.js";
import { crewPan, deck747, hold747, upper747 } from "./scene747.js";
import { deck777, hold777 } from "./scene777.js";
import { deckBuilt, holdBuilt } from "./scenefleet.js";
import { clouds, COTS, curtain, CURTAIN, GLOWS, glows, inUse, pictures, seats, signs, smoke, upstairs, within } from "./seats.js";
import { clearOut, Still } from "./still.js";
import { armful, BRIDGE, DOORWAY, helpers, leftOf, litter, luggage, pushed, STAIRS, truckAt, tugAt, worktops } from "./things.js";

const names = new WeakMap();
let named = 0;
const nameOf = (img) => {
  if (!img) return 0;
  let n = names.get(img);
  if (!n) names.set(img, (n = ++named));
  return n;
};
function looks(S, L, still, t, px, close, seen, s, picked) {
  // (to half a pixel, and two degrees)
  const at = (v) => Math.round(v * s * 2),
    out = [still.n, arrived];
  let runs = S.shake > 0.09 || Boolean(L.smoking) || showing(S);
  const one = (p) => {
    const f = face(p, t, px, close);
    out.push(nameOf(f.img), at(p.x), at(p.y), Math.round((p.crew && !p.name ? p.rot : facing(p, t).rot) / 2), p.path.length ? 1 : 0);
  };
  for (const d of L.doors) out.push(S.door[d.id] ? 1 : 0);
  for (const l of L.lavs) out.push(!S.lavs[l.id] ? 0 : within(S, S.lavs[l.id]) ? 2 : 1);
  out.push(S.dark ? 1 : 0, S.hush || S.reel ? Math.round(blinds(S) * 200) : -1, Math.round((S.dim || 0) * 250), S.wake ? 1 : 0, S.lights);
  for (const k of S.carts) if (k.x != k.home && seen(k.x) && !L.carried) out.push(k.k, at(k.x), k.a);
  for (const p of S.people) {
    if (p.st == "out" || p.st == "gone" || p.hidden || p.deck || !seen(p.x)) continue;
    if (p.call || p.cry > 0) runs = true;
    if (p.st != "seat") {
      one(p);
      out.push(p.st, p.bag ? Math.round(p.left * 5) : 0);
    } else if (t - facing(p, t).since <= SETTLE || !still.men.has(p.id)) one(p);
    else if (S.dim > 0.015 && GLOWS[p.k]) out.push(p.id, p.k);
  }
  for (const p of pilotsOf(S, L)) if (seen(p.x)) one(p);
  for (const p of S.people) if (COTS[p.lap?.cot] && seen(p.lap.at[0])) out.push(p.id, p.lap.cot);
  for (const p of S.crew) if (seen(p.x) && !p.deck && !p.hidden) one(p);
  if (S.turn) {
    if (S.turn.truck) out.push(S.turn.truck.door, at(S.turn.truck.y));
    for (const p of S.turn.staff) if (seen(p.x)) one(p);
  }
  if (runs || picked) out.push(Math.floor(t / 50));
  return out.join();
}
export function forget() {
  dropPictures();
  planes.clear();
  stills = new WeakMap();
  for (const c of [...lost_]) {
    under.delete(c);
    lost_.delete(c);
  }
  for (const k in glows) delete glows[k];
  for (const k in clouds) delete clouds[k];
  for (const L of Object.values(layouts_)) {
    L.inside = L.outside = L.above = null;
  }
}
const layouts_ = {};
let stills = new WeakMap();
// the whole aircraft, small, kept for when zooming out goes beyond what there is close up
const under = new WeakMap();
const lost_ = new Set();
function small(still, canvas, name) {
  const had = under.get(canvas);
  if (!still.all || (had?.of == name && had.y1 - had.y0 > still.y1 - still.y0 + 20)) return;
  const k = Math.min(1, 0.4 / still.s),
    w = Math.ceil((still.x1 - still.x0) * still.s * k),
    h = Math.ceil(still.high * k);
  let u = under.get(canvas);
  if (!u) (lost_.add(canvas), under.set(canvas, (u = { c: document.createElement("canvas").getContext("2d") })));
  if (u.c.canvas.width != w || u.c.canvas.height != h || !u.c.canvas.id) {
    u.c.canvas.width = w;
    u.c.canvas.height = h;
  }
  u.c.setTransform(1, 0, 0, 1, 0, 0);
  still.put(u.c, still.s * k, -still.x0 * still.s * k, -still.y0 * still.s * k, w);
  Object.assign(u, { of: name, x0: still.x0, x1: still.x1, y0: still.y0, y1: still.y1 });
}
// the aircraft itself, by its name: read once, and the last few kept
const planes = new Map();
function aircraft(name, svg) {
  let x = planes.get(name);
  if (x) {
    planes.delete(name);
    planes.set(name, x);
    return x;
  }
  planes.set(name, (x = native.scene(svg())));
  while (planes.size > 4) {
    const [k, old] = planes.entries().next().value;
    old.close();
    planes.delete(k);
  }
  return x;
}
export function draw(canvas, S, view, { lod = false, picked = null, t = 0, frame = null, layer = "cabin", calm = false, zooming = false } = {}) {
  setEra(period(S));
  layouts_[S.cfg.layout + S.cfg.smoking] = L_(S);
  const c = canvas.getContext("2d", { alpha: false }),
    dpr = canvas.width / canvas.clientWidth || 1,
    wide = canvas.width,
    tall = canvas.height,
    L = L_(S),
    s = view.k * dpr;
  let px = fine(view.k, dpr);
  tidy();
  let still = stills.get(canvas);
  if (!still) {
    stills.set(canvas, (still = new Still(lod ? "#0e141d" : "#19212e")));
    shown.add(still);
  }
  const where = lod ? "" : placeOf(S);
  if (!lod) still.bg = AROUND_[where];
  const x0 = view.x - wide / 2 / s - 60,
    x1 = view.x + wide / 2 / s + 60,
    seen = (x) => x > x0 && x < x1;
  // the finest there is of the aircraft while a finer one is made
  const big = !L.kin,
    { W, LEN, view: VIEW } = L,
    name = layer == "hold" ? `hold ${big ? L.id : L.aircraft}` : `${layer} ${L.id}${L.smoking ? " smoking" : ""}`,
    draws = () =>
      layer == "hold"
        ? L.built
          ? holdBuilt(L)
          : L.suites
            ? hold777(L)
            : big
              ? hold747(L)
              : holdScene(L)
        : layer == "upper"
          ? upper747(L)
          : L.built
            ? deckBuilt(L)
            : L.suites
              ? deck777(L)
              : big
                ? deck747(L)
                : cabinScene(L);
  // The still picture, made ready to show this view, or moved along to it
  const prepare = (still, view, px, s, more, slowly = false) => {
    still.now = px;
    // (in a browser, where pictures come later, it is made again until they are all there. In the app they are there at once: the clock must not be in the
    // key, or a picture that takes longer than that to make would be begun again for ever)
    const later = !globalThis.native && waits() ? Math.floor(t / 400) : "";
    const bags = layer == "hold" ? S.hold.items.reduce((a, x) => a + (x.st == "in" ? 1 : 0), 0) + S.hold.st + later : "",
      key = [name, where, px, (S.turn || S.stage == "empty") && !lod ? leftOf(S).length + later : "", bags].join("|"),
      ends = [L.bounds.x0 - 40, L.bounds.x1 + 40];
    const bare = (c, a, b, ya, yb) => {
      if (!lod) {
        surroundings(c, L, where, a, b, ya, yb);
        if (where != "sky" && layer != "upper") shadow(c, L);
      }
      // the wings, fading away from the aircraft
      const [w0, w1, w2, w3, w4, far] = L.wing;
      if (layer != "upper" && a < w4 && b > w0)
        for (const up of [-1, 1]) {
          const y = up < 0 ? -14 : W + 14,
            g = c.createLinearGradient(0, y, 0, y + up * far);
          g.addColorStop(0, "#8b95a5");
          g.addColorStop(1, "#8b95a500");
          c.fillStyle = g;
          c.beginPath();
          c.moveTo(w0, y);
          c.quadraticCurveTo(w0 + (w1 - w0) * 0.74, y + up * 14, w1, y + up * 60);
          c.lineTo(w2, y + up * far);
          c.lineTo(w3, y + up * far);
          c.lineTo(w4, y);
          c.closePath();
          c.fill();
          // (the pods behind the Convair's wing, which kept the air from breaking away there)
          if (L.frame?.pods)
            for (const u of [0.3, 0.72]) {
              const x = w4 + (w3 - w4) * u,
                v = y + up * far * u;
              c.fillStyle = `rgba(139,149,165,${1 - u * 0.9})`;
              c.beginPath();
              c.moveTo(x - 150, v);
              c.bezierCurveTo(x - 90, v - 27, x + 60, v - 25, x + 190, v);
              c.bezierCurveTo(x + 60, v + 25, x - 90, v + 27, x - 150, v);
              c.fill();
            }
        }
      c.drawScene(aircraft(name, draws), a, ya, b, yb);
      insist(() => {
        if (layer == "hold") stowed(c, S, px, lod);
        else if ((S.turn || S.stage == "empty") && !lod && layer == "cabin") litter(c, S, L, px);
      });
    };
    if (still.fit(key, s, view, wide, tall, ...ends, t, bare, slowly)) {
      still.of = name;
      still.men = new Map();
      still.px = px;
      still.close = view.k > 0.62;
      return !slowly;
    }
    // (more at a time where they are small)
    if (slowly) {
      for (let n = native?.slow < 1 ? 1 : still.high < 450 ? 4 : still.high < 800 ? 2 : 1; n > 0; n--) if (still.grow(...ends, bare)) return true;
      return false;
    }
    // (whoever is where it is new is put in it again)
    if (still.s == s)
      for (const [a, b] of still.reach(view, wide, ...ends, bare, more))
        for (const [id, m] of still.men || []) if (m.x > a - 220 && m.x < b + 220) still.men.delete(id);
  };
  // Zooming only stretches what there is. Once it has come to rest the picture is made in the new size out of sight, a little with every frame, and
  // takes the place of the other when it is complete. Where the one there is does not reach, a small one of the whole aircraft is under it
  if (!lod) clearOut();
  const calmly = !lod && still.key && still.of == name;
  if (calmly && zooming) {
    if (still.next) {
      shown.delete(still.next);
      still.next.free();
      still.next = null;
    }
    if (!still.held) {
      still.held = true;
      small(still, canvas, name);
    }
    px = still.px;
  } else if (calmly && (still.next || (still.s != s && still.stale(still.key, s, view, wide, tall, L.bounds.x0 - 40, L.bounds.x1 + 40, t)))) {
    still.held = false;
    let next = still.next;
    if (next && (Math.abs(next.for.k - view.k) > view.k * 0.004 || (next.of && next.of != name))) {
      shown.delete(next);
      next.free();
      next = null;
    }
    if (!next) {
      next = still.next = new Still(still.bg);
      next.for = { ...view };
      next.px = px;
      next.born = t;
      shown.add(next);
      native.left = Math.min(native.left, Math.ceil(10 * (native.slow || 1)));
    }
    const v = next.for,
      fresh = fine(v.k, dpr),
      was = native.short,
      first = !next.strips.length;
    native.left = Math.min(native.left, Math.ceil(12 * (native.slow || 1)));
    native.short = false;
    next.now = fresh;
    // (everybody who will be in it)
    let missing = 0;
    const all = prepare(next, v, fresh, v.k * dpr, 0, true);
    const hw = wide / 2 / (v.k * dpr),
      near = (x) => Math.abs(x - v.x) < hw * 1.1 + 80;
    if (!first && layer == "cabin")
      for (const p of [...S.people, ...S.crew])
        if (!p.hidden && !["out", "gone"].includes(p.st) && near(p.x)) {
          face(p, t, fresh, v.k > 0.62);
          if (!p.last?.endsWith(`|${fresh}`)) missing++;
        }
    const late = t - next.born > 900,
      there = all && !first && (!missing || late);
    if (there && !(layer == "cabin" && seats(next, S, L, t, near, false, false, native.slow < 1 ? 1 : 2))) {
      {
        still.next = null;
        shown.delete(still);
        next.gloom = still.gloom;
        next.gloomAt = still.gloomAt;
        still.leave();
        stills.set(canvas, (still = next));
      }
    }
    native.short = native.short || was || Boolean(still.next);
    px = still.px;
  } else if (calmly && still.s != s) {
    still.held = false;
    px = still.px;
  } // (only just at rest)
  else {
    still.held = false;
    if (still.next) {
      shown.delete(still.next);
      still.next.free();
      still.next = null;
    }
    prepare(still, view, px, s, 1);
  }
  const close = view.k > 0.62;
  if (!lod && layer == "cabin") seats(still, S, L, t, seen, calm, zooming);

  const shake = !lod && S.shake > 0.09 ? S.shake * 10 * s : 0,
    ox = Math.round(wide / 2 - view.x * s + Math.sin(t / 47) * shake),
    oy = Math.round(tall / 2 - view.y * s + Math.sin(t / 61) * shake);
  // (it gets dark over a few seconds, not at once)
  const night_ = S.dark ? 1 : 0;
  still.gloom =
    still.gloom == null || Math.abs(t - still.gloomAt) > 4000
      ? night_
      : still.gloom + Math.max(-1, Math.min(1, night_ - still.gloom)) * (1 - Math.exp(-(t - still.gloomAt) / 1600));
  still.gloomAt = t;
  const gloom = Math.abs(still.gloom - night_) < 0.01 ? night_ : still.gloom;
  // nothing in it would look any different: what is on the screen stays. (Once a second it is drawn all the same)
  if (!lod && layer == "cabin") {
    const look = [ox, oy, s, wide, tall, picked, Math.round(gloom * 60)].join() + looks(S, L, still, t, px, close, seen, s, picked);
    if (look == still.look && t - still.drawn < 1000) return false;
    still.look = look;
    still.drawn = t;
  } else still.look = null;
  c.setTransform(1, 0, 0, 1, 0, 0);
  // (those who move are drawn quickly: at the size they are it cannot be told from the best)
  c.imageSmoothingQuality = "low";
  if (!still.covers(s, ox, oy, wide, tall) && !lod) {
    c.fillStyle = still.bg;
    c.fillRect(0, 0, wide, tall);
    const u = under.get(canvas);
    if (u?.of == name) c.drawImage(u.c.canvas, ox + u.x0 * s, oy + u.y0 * s, (u.x1 - u.x0) * s, (u.y1 - u.y0) * s);
  } else if (ox + still.x0 * s > 0 || ox + still.x1 * s < wide || oy + still.y0 * s > 0 || oy + still.y1 * s < tall) {
    c.fillStyle = still.bg;
    c.fillRect(0, 0, wide, tall);
  }
  still.put(c, s, ox, oy, wide);
  c.setTransform(s, 0, 0, s, ox, oy);
  if (layer == "hold") {
    hold(c, S, { picked, t, seen, px, lod });
    if (frame) outline(c, view, frame, L.W);
    return;
  }

  if (layer == "upper") {
    upstairs(c, S, L, { t, px, close, picked, lod });
    if (frame) outline(c, view, frame, L.W);
    return;
  }
  // the doors, and whether each lavatory is locked
  for (const d of L.doors) {
    const y = d.y ? d.y : -14 + (d.in || 0);
    if (S.door[d.id] && d.y && !lod) {
      const img = picture(`${d.id}|${px}`, () => (L.aisles > 1 || (d.id == "1L" && !L.frame?.crewed) ? BRIDGE : STAIRS), DOORWAY, px);
      if (img) {
        c.save();
        c.translate(d.x, d.y);
        put(c, img, DOORWAY);
        c.restore();
      }
    }
    c.fillStyle = S.door[d.id] ? "#8c8f92" : "#8f97a5";
    c.fillRect(d.x - d.w / 2, y + 1, d.w, 12);
    if (!S.door[d.id]) {
      c.fillStyle = "#0004";
      c.fillRect(d.x - d.w / 2, y + 1, 2, 12);
      c.fillRect(d.x + d.w / 2 - 2, y + 1, 2, 12);
    }
  }
  // the windows: dark outside, or with the blind down
  if (!lod && (S.dark || S.hush || S.reel)) {
    const down = blinds(S),
      list = windowsOf(L),
      w2 = big ? 12 : 13.5;
    for (let i = 0; i < list.length; i++) {
      const w = list[i],
        shut = ((i * 61) % 97) / 97 < down * 0.94;
      if ((!shut && !S.dark) || !seen(w.x)) continue;
      c.save();
      c.translate(w.x, w.y);
      c.rotate((w.tilt * Math.PI) / 180);
      c.fillStyle = shut ? "#e6e3dc" : "#141d2e";
      rr(c, -w2, -3.7, 2 * w2, 7.4, 3);
      c.fill();
      if (shut) {
        c.strokeStyle = "#0005";
        c.lineWidth = 1;
        c.stroke();
      }
      c.restore();
    }
  }
  // (somebody is in there: the light is off over what one sees of it, the door is shut, and its edge is red)
  for (const l of L.lavs) {
    const busy = S.lavs[l.id];
    if (busy && !above(l.x) && within(S, busy)) inUse(c, l);
    c.fillStyle = busy ? "#d9574c" : "#aab2bd";
    c.fillRect(...l.gap);
    c.fillStyle = busy ? "#ff7a7a" : "#3ecf6e";
    c.beginPath();
    c.arc(...l.mark, lod ? 10 : 4, 0, TAU);
    c.fill();
  }
  if (S.turn && !lod) truckAt(c, S, L, px, seen);
  if (S.pushed && S.stage == "ready") tugAt(c, S, L, px, seen);
  const people = S.people.filter((p) => !["out", "gone"].includes(p.st) && !p.hidden && !p.deck && !above(p.x) && seen(p.x));
  if (lod) {
    dark(c, S, L);
    nightfall(c, S, L, gloom, true, seen);
    for (const p of people) {
      c.fillStyle = p.call ? "#f0a65a" : p.k == "sleep" ? "#7f93b5" : "#ece7dc";
      c.beginPath();
      c.arc(p.x, p.y, p.st == "seat" ? 14 : 18, 0, TAU);
      c.fill();
    }
    c.fillStyle = "#dfe5ea";
    for (const k of S.carts) if (k.x != k.home && !L.carried && !above(k.x)) c.fillRect(k.x - 36, L.ay(k.a, k.x) - 20, 72, 40);
    for (const p of S.turn?.staff || []) {
      c.fillStyle = "#f0a65a";
      c.beginPath();
      c.arc(p.x, p.y, 21, 0, TAU);
      c.fill();
    }
    for (const p of S.crew)
      if (!p.deck && !p.hidden && !above(p.x)) {
        c.fillStyle = "#e2574c";
        c.beginPath();
        c.arc(p.x, p.y, 21, 0, TAU);
        c.fill();
      }
    if (frame) outline(c, view, frame, L.W);
    return;
  }
  const near = who(S, picked);
  if (close) worktops(c, S, L, px, seen);
  // (a crew seat is folded up until somebody sits on it)
  for (const p of S.crew)
    if (p.item == "sit" && !p.path.length && !p.deck && !p.hidden && seen(p.x)) {
      const j = L.jumps[p.id];
      if (j && Math.abs(j.x - p.x) + Math.abs(j.y - p.y) < 8)
        turned(
          c,
          j,
          picture(`crew seat|${px}`, () => crewPan, [-18, -20, 34, 40], px),
          [-18, -20, 34, 40],
        );
    }
  for (const p of pilotsOf(S, L))
    if (seen(p.x)) {
      if (near == p) chosen(c, p.x, p.y, t);
      person(c, p, t, px, close);
    }
  if (near && !near.deck && !["out", "gone"].includes(near.st) && near.st == "seat") chosen(c, near.x, near.y, t);
  for (const k of S.carts) if (seen(k.x) && k.x != k.home && !L.carried) pushed(c, L, k, px);
  if (near && !near.pilot && !near.deck && near.st != "seat" && !["out", "gone"].includes(near.st)) chosen(c, near.x, near.y, t);
  // (and whoever is just sitting down, until they are settled and in the still picture)
  for (const p of people) if (p.st == "seat" && (t - facing(p, t).since <= SETTLE || !still.men.has(p.id))) person(c, p, t, px, close);
  // (who is in whose arms)
  for (const p of S.people) if (p.st == "led" && p.arms) armful(S.people[+p.carer.slice(1)], p);
  for (const p of people)
    if (p.st != "seat") {
      luggage(c, p, px);
      wheels(c, p, t, px);
      person(c, p, t, px, close);
    }
  for (const p of S.people)
    if (COTS[p.lap?.cot] && seen(p.lap.at[0])) {
      const img = picture(`${cotLook(p)}|${px}`, () => cot(p), COT, px);
      if (img) {
        c.save();
        c.translate(...p.lap.at);
        put(c, img, COT);
        c.restore();
      }
    }
  for (const [x, y] of curtains(S))
    if (seen(x)) {
      const img = picture(`curtain|${px}`, curtain, CURTAIN, px);
      if (img) {
        c.save();
        c.translate(x, y);
        put(c, img, CURTAIN);
        c.restore();
      }
    }
  for (const p of S.crew)
    if (seen(p.x) && !p.deck && !p.hidden) {
      if (near == p && p.st == "seat") chosen(c, p.x, p.y, t);
      person(c, p, t, px, close);
    }
  if (S.turn) helpers(c, S, t, px, close, seen);
  if (L.smoking) smoke(c, S, L, people, t, seen);
  // the dark, and the light of whoever is reading or looking at a screen
  const night = dark(c, S, L);
  nightfall(c, S, L, gloom, false, seen);
  if (L.screens?.length && era) pictures(c, S, L, t, seen);
  for (const p of people) {
    signs(c, p, t, night);
  }
}
