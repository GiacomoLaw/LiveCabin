// The still parts of the aircraft built in fleet.js: any of their cabins, and their holds, from the same description
import { halfOf, taperOf } from "../fleet.js";
import { HOLDS } from "../hold.js";
import { box, dial, divided, fill, line, under, word } from "./scene.js";
import { back, closet, CLOTH, crewSeat, galley, lavatory, outlines, shape, wall, wheel, windowsAt } from "./scene747.js";
import { suite } from "./scene777.js";

const shapeOf = (L) =>
  (L.lines ||= (() => {
    const half = halfOf(L.frame),
      twin = L.aisles > 1;
    return { half, twin, MID: L.W / 2, ...outlines(half, L.W / 2, -18, twin ? 610 : 300) };
  })());
const big = (s) => ["first", "biz"].includes(s.cls);
const cloth = (L, cls) => CLOTH[L.cloth[cls]];
const scale = (s) => s.sp / (big(s) ? 63 : 50);
export const insideBuilt = (L) => shapeOf(L).body(14, L.LEN - 6, 13);
export const windowsBuilt = (L) => windowsAt(L, shapeOf(L).half, L.W / 2, L.frame.start + 90, L.LEN - (L.aisles > 1 ? 230 : 160), 52);
export const clothBuilt = (L, s) => cloth(L, s.cls);
export const backBuilt = (L, s) => {
  const c = cloth(L, s.cls),
    b = big(s),
    h = b ? 30 : 24.5;
  return `<g transform="rotate(180) scale(1 ${scale(s)})"><path d="M-18 ${-h}Q-36 ${-h} -37 0Q-36 ${h} -18 ${h}Z" fill="${c[1]}"/>${back(b, c)}</g>`;
};
function flightDeck(L) {
  const { half, MID: m, twin } = shapeOf(L),
    x = L.pilots[0][0],
    gap = L.pilots[0][1] - m,
    wide = Math.min(118, half(x - 80) * 0.62),
    door = L.frame.start - 6,
    seat = (y) =>
      `<g class="cv-crewseat" transform="translate(${x + 6} ${y}) rotate(180)">${under(-39, -25, 58, 50, 12)}<path class="cv-shell" d="M17 -25H-20Q-37 -25 -38 -9V9Q-37 25 -20 25H17Z"/>${box(-20, -18, 46, 36, 8, "cv-cush")}<path class="cv-back" d="M-22 -20Q-34 -19 -35 -8V8Q-34 19 -22 20Q-16 17 -16 11V-11Q-16 -17 -22 -20Z"/></g>`,
    pane = (a, b) => {
      const p = (t, k) => `${(x - 158 + k + wide * 0.75 * Math.abs(t) ** 1.8).toFixed(0)} ${(m + t * (wide + k * 0.5)).toFixed(0)}`;
      return `<path class="cv-glass" d="M${p(a, 0)}L${p((a + b) / 2, 0)}L${p(b, 0)}L${p(b, 32)}L${p((a + b) / 2, 32)}L${p(a, 32)}Z"/>`;
    };
  return `${[
    [-1, -0.55],
    [-0.5, -0.04],
    [0.04, 0.5],
    [0.55, 1],
  ]
    .map(([a, b]) => pane(a, b))
    .join(
      "",
    )}${fill(x - 89, m - wide * 0.85, 26, wide * 1.7, 6, "#23272e", ' stroke="#0008"')}${[-0.62, -0.42, -0.09, 0.09, 0.42, 0.62].map((d) => dial(x - 76, m + d * wide * 1.15)).join("")}
    ${box(x - 57, m - Math.min(17, gap - 27), 92, 2 * Math.min(17, gap - 27), 4, "cv-console")}${[-43, -31, -19, -7].map((d) => fill(x + d, m - Math.min(10, gap - 32), 5, 2 * Math.min(10, gap - 32), 1, "#aab2bd")).join("")}${seat(m - gap)}${seat(m + gap)}${L.engineer ? `${box(x + 40, m - 118, 66, 20, 3, "cv-console")}${[0, 1, 2, 3, 4].map((i) => fill(x + 45 + i * 12, m - 114, 8, 12, 1.5, i % 2 ? "#6fb7d8" : "#aab2bd")).join("")}<g transform="translate(${x + 68} ${m - 56}) rotate(90) translate(${-x} ${-m})">${seat(m)}</g>` : ""}${twin ? [-64, 64].map((d) => `<g transform="translate(${Math.min(x + 92, L.cockpit[0] - 36) - x} 0)">${seat(m + d)}</g>`).join("") : ""}
    ${wall(door, m - half(door) + 18, m - 26)}${wall(door, m + 26, m + half(door) - 18)}`;
}
// two sofas for two, across a low table with a lamp and a glass or two on it
function sofas(L) {
  const { x, w, y, h } = L.lounge,
    [a, b, d] = cloth(L, "first"),
    m = y + h / 2,
    one = (v, back) =>
      `${under(v, y, 58, h, 9)}${fill(v, y, 58, h, 9, b, ' stroke="#12161d" stroke-width="1.500"')}${fill(back ? v + 2 : v + 14, y + 7, 42, h - 14, 7, a, ' stroke="#0005"')}${line(`M${back ? v + 2 : v + 14} ${m}H${back ? v + 44 : v + 56}`, "#0006", 2)}${fill(back ? v + 44 : v + 2, y + 9, 12, h - 18, 5, d || b, ' stroke="#0004"')}`;
  return `${fill(x + 2, y - 6, w - 4, h + 8, 6, "#3c3a42")}${one(x + 4, false)}${one(x + w - 62, true)}${under(x + w / 2 - 20, m - 40, 40, 80, 10)}${fill(x + w / 2 - 20, m - 40, 40, 80, 10, "#7a5230", ' stroke="#0007"')}${fill(x + w / 2 - 15, m - 35, 30, 70, 7, "#97683f")}<circle cx="${x + w / 2}" cy="${m}" r="8" fill="#f3e3b8" stroke="#0004"/><circle cx="${x + w / 2 - 5}" cy="${m - 22}" r="4" fill="#dfeaf2" fill-opacity=".8"/><circle cx="${x + w / 2 + 6}" cy="${m + 21}" r="4" fill="#dfeaf2" fill-opacity=".8"/>`;
}
export function deckBuilt(L) {
  const { LEN, W } = L,
    { half, twin, MID, body, hull } = shapeOf(L),
    inside = insideBuilt(L),
    kinds = {},
    thin = taperOf(L.frame),
    lane = (a) =>
      Array.from({ length: 160 }, (_, i) => {
        const x = L.frame.start + 60 + ((L.lastX + 40 - L.frame.start - 60) * i) / 159;
        return `${x.toFixed(0)} ${L.ay(a, x).toFixed(0)}`;
      }).join("L"),
    of = (s) => {
      const k = `s${s.cls}`;
      kinds[k] ||= s.suite
        ? `<g transform="scale(1 ${s.slim || 1})">${suite(s.cls == "first", cloth(L, s.cls))}</g>`
        : `<g transform="scale(${big(s) ? 1 : 0.98} ${scale(s).toFixed(3)})">${shape(big(s), cloth(L, s.cls))}${back(big(s), cloth(L, s.cls))}</g>`;
      return k;
    };
  // (the table beside each seat of its own, with the screen's edge ahead of it)
  const shelf = (s) => {
    const y = s.y + (s.shelf > 0 ? 33 : -61);
    return `${under(s.x - 62, y, 96, 28, 6)}${fill(s.x - 62, y, 96, 28, 6, "#a39c90", ' stroke="#2a3140" stroke-width="2"')}${fill(s.x - 57, y + 5, 48, 18, 4, "#c4bcae")}${fill(s.x + 6, y + 7, 20, 14, 3, "#7d776d")}`;
  };
  const seats =
    L.seats
      .filter((s) => s.shelf)
      .map(shelf)
      .join("") +
    L.seats.map((s) => (s.suite ? "" : under(s.x - 18, s.y - 22, 52, 44, 8))).join("") +
    L.seats
      .map((s) => {
        const flip = s.rot % 180 ? s.rot < 180 : s.side > 0 == (s.rot == 180);
        return `<use href="#${of(s)}" transform="translate(${s.x.toFixed(1)} ${s.y.toFixed(1)}) rotate(${s.rot})${s.suite && !flip ? " scale(1 -1)" : ""}"/>`;
      })
      .join("");
  const win = windowsBuilt(L)
      .map(
        ({ x, y, tilt }) =>
          `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${tilt.toFixed(1)})">${box(-12, -3.5, 24, 7, 3, "cv-win")}</g>`,
      )
      .join(""),
    vinyl = "#8c8f92",
    aisle = twin ? 40 : 38;
  return `${hull(LEN)}<defs>${Object.entries(kinds)
    .map(([k, v]) => `<g id="${k}">${v}</g>`)
    .join("")}<clipPath id="in"><path d="${inside}"/></clipPath></defs>
    <g clip-path="url(#in)">${box(0, 0, LEN, W, 3, "cv-floor")}${fill(0, 0, L.frame.start, W, 0, "#3b4048")}
    ${Array.from({ length: L.aisles }, (_, a) => `<path d="M${lane(a)}" fill="none" stroke="#c9d2e2" stroke-opacity=".5" stroke-width="${aisle + 2}"/><path d="M${lane(a)}" fill="none" stroke="#4d525d" stroke-width="${aisle}"/>`).join("")}
    ${[...L.floor, [L.lastX + 44, LEN - L.lastX - 44]].map(([x, w]) => fill(x, 0, w, W, 0, vinyl) + Array.from({ length: Math.floor(w / 17) }, (_, i) => line(`M${x + 6 + i * 17} 8V${W - 8}`, "#0000000f", 1)).join("")).join("")}</g>
    <path d="${inside}" fill="none" stroke="#dfe3e8" stroke-width="5"/>${win}${flightDeck(L)}
    ${seats}
    ${L.rows
      .map(
        (r) =>
          Array.from({ length: L.aisles }, (_, a) => a)
            .filter((a) => L.seats.some((s) => s.row == r.n && s.a == a))
            .map(
              (a) =>
                `<text x="${(r.x + 2).toFixed(0)}" y="${(L.ay(a, r.x) + 1).toFixed(0)}" style="font:600 13px Archivo,system-ui,sans-serif;fill:#ffffff5c;text-anchor:middle;dominant-baseline:middle">${r.n}</text>`,
            )
            .join("") +
          (r.exit
            ? [-1, 1]
                .map((q) => {
                  const y = MID + q * (half(r.x) - 6);
                  return fill(r.x - 62, y - 3, 44, 6, 1, "#2f9e55");
                })
                .join("")
            : ""),
      )
      .join("")}
    ${L.walls
      .map((x) => {
        const h = half(x) - 16,
          gaps = Array.from({ length: L.aisles }, (_, a) => L.ay(a, x)).sort((a, b) => a - b);
        let y = MID - h;
        const out = [];
        for (const g of gaps) {
          out.push(wall(x, y, g - 27));
          y = g + 27;
        }
        return out.join("") + wall(x, y, MID + h);
      })
      .join("")}
    ${L.boxes
      .map(({ at, ...b }) => [Object.values(b), at?.open])
      .map(([[what, x, y, w, h], open]) => (what == "gal" && w > 45 && h > 60 ? galley(x, y, w, h, open == 180) : closet(x, y, w, h)))
      .join(
        "",
      )}${L.lavs.map(lavatory).join("")}${divided(L, half, MID)}${L.bulk.map(([x, y]) => wall(x, y - 19, y + 19)).join("")}${Object.values(L.jumps).map(crewSeat).join("")}${L.lounge ? sofas(L) : ""}`;
}
export function holdBuilt(L) {
  const { LEN, W } = L,
    { half, twin, MID, body, hull } = shapeOf(L),
    comps = L.holds || HOLDS[L.aircraft],
    [top, low] = L.sides,
    start = L.frame.start,
    bay = (x, w, inner, name) =>
      `${under(x, top + 6, w, low - top - 12, 8)}${fill(x, top + 6, w, low - top - 12, 8, "#3a414c", ' stroke="#12161d"')}${inner}${name ? word(x + w / 2, low + 14, name, "dim") : ""}`,
    first = comps.find((c) => c.id == "fwd"),
    aft = comps.find((c) => c.id == "aft"),
    gear = L.frame.gear || aft.x0 - 240,
    leg = (y) =>
      twin
        ? line(`M${gear - 50} ${y}H${gear + 50}`, "#aab2bd", 9) + [-50, 50].map((d) => wheel(gear + d, y - 24) + wheel(gear + d, y + 24)).join("")
        : wheel(gear, y - 15) + wheel(gear, y + 15),
    tank0 = (first?.x1 ?? start + 500) + 30,
    tank1 = gear - (twin ? 130 : 70),
    nose = start - (twin ? 20 : 30),
    wide = twin ? 210 : 150;
  return `${hull(LEN)}<path d="${body(14, LEN - 6, 11)}" fill="#59616d" stroke="#0007"/>${Array.from(
    { length: Math.floor((LEN - 240) / 55) },
    (_, i) => {
      const x = 130 + i * 55,
        h = half(x) - 15;
      return h > 20 ? line(`M${x} ${(MID - h).toFixed(0)}V${(MID + h).toFixed(0)}`, "#0000002e", 5) : "";
    },
  ).join("")}
    ${under(nose - wide / 2, MID - 60, wide, 120, 10)}${fill(nose - wide / 2, MID - 60, wide, 120, 10, "#3a414c", ' stroke="#12161d"')}${wheel(nose, MID - 24)}${wheel(nose, MID + 24)}${line(`M${nose} ${MID - 14}V${MID + 14}`, "#aab2bd", 9)}${word(nose, MID + 76, "Nose gear", "dim")}
    ${tank1 - tank0 > 90 ? bay(tank0, tank1 - tank0, fill(tank0 + 16, top + 26, tank1 - tank0 - 32, low - top - 64, 10, "#7d8793", ' stroke="#20262f"'), twin ? "Centre tank" : "Tank") : ""}
    ${bay(gear - (twin ? 118 : 56), twin ? 236 : 112, leg(MID - (low - top) * 0.27) + leg(MID + (low - top) * 0.27), "Main gear")}${comps.map((c) => floorIn(c, top, low)).join("")}`;
}
const floorIn = (c, top, low) => {
  const w = c.x1 - c.x0,
    h = low - top;
  return `${under(c.x0 - 8, top - 8, w + 16, h + 16, 6)}${fill(c.x0 - 8, top - 8, w + 16, h + 16, 6, "#c9ced5", ' stroke="#0006"')}${fill(c.x0 - 3, top - 3, w + 6, h + 6, 3, "#9aa3ae", ' stroke="#0003"')}${Array.from({ length: Math.floor(w / 80) }, (_, i) => line(`M${c.x0 + (i + 1) * 80} ${top}V${low}`, "#0003", 1.2)).join("")}${word(c.x0 + w / 2, low + 22, c.name, "dim")}`;
};
