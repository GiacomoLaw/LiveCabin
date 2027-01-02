// The still parts of the 777s: the main deck as on British Airways' seat maps, with the flight deck ahead of it, and the holds
import { HOLDS } from "../hold.js";
import { taper } from "../layout777.js";
import { box, dial, fill, line, round, under, word } from "./scene.js";
import { back, closet, CLOTH, crewSeat, floorOf, galley, lavatory, outlines, shape, wall, wheel, windowsAt } from "./scene747.js";

const W = 590;
const MID = 295;
const TAIL = 610;
// half as wide as the aircraft is at x, from the middle to its skin
const halfOf = (LEN) => (x) => 309 * (x < 800 ? Math.max(0, 1 - ((800 - x) / 820) ** 1.9) ** 0.75 : 1) - taper(LEN, x);
const cloth777 = { first: "navy", biz: "slate", plus: "ink", eco: "royal" };
// how large a seat is beside the 747's
const SIZE = { plus: 1.08, eco: 0.96 };
const sized = (cls, s) => `<g transform="scale(${SIZE[cls]})">${s}</g>`;
export const seatBack777 = (cls) => {
  const c = CLOTH[cloth777[cls]],
    k = SIZE[cls];
  return `<g transform="rotate(180) scale(${k})"><path d="M-18 -24.500Q-36 -24.500 -37 0Q-36 24.500 -18 24.500Z" fill="${c[1]}"/>${back(false, c)}</g>`;
};
// A suite, facing right, with the aisle below: its shell with the door in the side, the seat, the place for the feet under the screen, and the
// table beside it
export function suite(first, c = CLOTH[first ? "navy" : "slate"]) {
  const w = first ? 38 : 32,
    f = first ? 128 : 101,
    n = first ? 27 : 18,
    dark = "#2a3140";
  return `${fill(-46, -w - 1, 40, 2 * w + 2, 16, "#0003")}<path d="M-28 ${-w}H34Q52 ${-w} 62 ${-n - 3}L${f} ${-n}V${n}L62 ${n + 3}Q52 ${w} 34 ${w}H-28Q-46 ${w} -46 ${w - 18}V${-w + 18}Q-46 ${-w} -28 ${-w}Z" fill="#8f949c" stroke="${dark}" stroke-width="3.500"/>
    <path d="M58 ${-n + 1}L${f - 5} ${-n + 4}V${n - 4}L58 ${n - 1}Z" fill="${c[1]}" stroke="#0005"/>${fill(66, -n + 7, f - 78, 2 * n - 14, 5, c[0], ' stroke="#0004"')}${fill(f - 5, -n + 3, 4, 2 * n - 6, 1.5, "#0c1118", ' stroke="#0007"')}
    ${fill(8, -w + 2, 42, first ? 11 : 8, 3, first ? "#8a6a4a" : "#c9c4ba", ' stroke="#0005"')}${round(16, -w + (first ? 7.5 : 6), 2.6, "cv-glassware")}
    <g transform="scale(${first ? 0.98 : 0.88})">${shape(false, c)}${back(false, c)}</g>
    <path d="M-22 ${w}H22" stroke="${first ? "#b79a72" : "#dfe3e8"}" stroke-width="3.500"/><path d="M26 ${w}H50" stroke="#5b5e66" stroke-width="4.500"/>`;
}
// what it is made into for the night, and what goes over whoever is in it
export const BED = [-48, -32, 160, 64];
export const bed = () =>
  `<path d="M-36 -24Q-40 0 -36 24H44Q62 20 96 15V-15Q62 -20 44 -24Z" fill="#eceae4" stroke="#0006"/>${fill(-33, -16, 24, 32, 8, "#fff", ' stroke="#0003"')}`;
export const duvet = () =>
  `<path d="M7 -23Q3 0 7 23H44Q62 20 95 15V-15Q62 -20 44 -23Z" fill="#e3e6ec" stroke="#0005"/><path d="M7 -23Q3 0 7 23L17 23Q12 0 17 -23Z" fill="#f7f8fa" stroke="#0002"/><path d="M28 -16Q40 -4 34 14M54 -12Q62 0 56 12M74 -8Q80 2 76 9" fill="none" stroke="#0000001c" stroke-width="2"/>`;
function flightDeck() {
  const m = MID,
    seat = (x, y) =>
      `<g class="cv-crewseat" transform="translate(${x} ${y}) rotate(180)">${under(-39, -25, 58, 50, 12)}<path class="cv-shell" d="M17 -25H-20Q-37 -25 -38 -9V9Q-37 25 -20 25H17Z"/>${box(-20, -18, 46, 36, 8, "cv-cush")}<path class="cv-back" d="M-22 -20Q-34 -19 -35 -8V8Q-34 19 -22 20Q-16 17 -16 11V-11Q-16 -17 -22 -20Z"/></g>`,
    pane = (a, b) => {
      const p = (t, k) => `${(118 + k + 92 * Math.abs(t) ** 1.8).toFixed(0)} ${(m + t * (118 + k * 0.5)).toFixed(0)}`;
      return `<path class="cv-glass" d="M${p(a, 0)}L${p((a + b) / 2, 0)}L${p(b, 0)}L${p(b, 34)}L${p((a + b) / 2, 34)}L${p(a, 34)}Z"/>`;
    };
  return `${[
    [-1, -0.55],
    [-0.5, -0.04],
    [0.04, 0.5],
    [0.55, 1],
  ]
    .map(([a, b]) => pane(a, b))
    .join("")}${fill(196, m - 100, 26, 200, 6, "#23272e", ' stroke="#0008"')}${[-74, -56, -9, 9, 56, 74].map((d) => dial(210, m + d)).join("")}
    ${box(228, m - 17, 96, 34, 4, "cv-console")}${[242, 254, 266, 278].map((x) => fill(x, m - 10, 5, 20, 1, "#aab2bd")).join("")}${seat(291, m - 57)}${seat(291, m + 57)}${seat(388, m - 80)}${wall(434, m - 150, m - 6)}${wall(434, m + 44, m + 150)}`;
}
export const inside777 = (L) => outlines(halfOf(L.LEN), MID, -18, TAIL).body(14, L.LEN - 6, 13);
export const windows777 = (L) => windowsAt(L, halfOf(L.LEN), MID, 760, L.LEN - 220, 53);
export function deck777(L) {
  const { LEN, fit: P } = L,
    half = halfOf(LEN),
    { body, hull } = outlines(half, MID, -18, TAIL),
    inside = body(14, LEN - 6, 13),
    windows = [];
  for (const { x, y, tilt } of windows777(L))
    windows.push(`<g transform="translate(${x} ${y.toFixed(1)}) rotate(${tilt.toFixed(1)})">${box(-12, -3.5, 24, 7, 3, "cv-win")}</g>`);
  const lane = (a) =>
      Array.from({ length: 120 }, (_, i) => {
        const x = 762 + ((LEN - 1022) * i) / 119;
        return `${x.toFixed(0)} ${L.ay(a, x).toFixed(0)}`;
      }).join("L"),
    suites = L.seats.filter((s) => s.suite),
    plain = L.seats.filter((s) => !s.suite),
    parts = P.walls.map((x) => wall(x, 14, 128) + wall(x, 188, 402) + wall(x, 462, W - 14)).join(""),
    // the centre of the suites is divided all the way along
    middle =
      P.club.map(([n0, n1, x]) => fill(x - 88, MID - 3, (n1 - n0) * 111 + 124, 6, 2, "#dfe3e8", ' stroke="#0007"')).join("") +
      fill(764, MID - 4, 392, 8, 2, "#b79a72", ' stroke="#0007"');
  return `${hull(LEN)}<defs><g id="sf">${suite(true)}</g><g id="sc">${suite(false)}</g>${["plus", "eco"].map((k) => `<g id="s${k}">${sized(k, shape(false, CLOTH[cloth777[k]]) + back(false, CLOTH[cloth777[k]]))}</g>`).join("")}<clipPath id="in"><path d="${inside}"/></clipPath></defs>
    <g clip-path="url(#in)">${box(0, 0, LEN, W, 3, "cv-floor")}${fill(0, 0, 440, W, 0, "#3b4048")}${P.floor.map(([x, w]) => fill(x, 0, w, W, 0, "#8c8f92") + Array.from({ length: Math.floor(w / 17) }, (_, i) => line(`M${x + 6 + i * 17} 8V${W - 8}`, "#0000000f", 1)).join("")).join("")}
    ${[0, 1].map((a) => `<path d="M${lane(a)}" fill="none" stroke="#c9d2e2" stroke-opacity=".5" stroke-width="42"/><path d="M${lane(a)}" fill="none" stroke="#4d525d" stroke-width="40"/>`).join("")}${P.floor
      .slice(1)
      .map(([x, w]) => [0, 1].map((a) => fill(x, L.ay(a, x + w / 2) - 34, w, 68, 0, "#8c8f92")).join(""))
      .join("")}</g>
    <path d="${inside}" fill="none" stroke="#dfe3e8" stroke-width="5"/>${windows.join("")}${flightDeck()}
    ${middle}${suites.map((s) => `<use href="#${s.cls == "first" ? "sf" : "sc"}" transform="translate(${s.x} ${s.y.toFixed(1)}) rotate(${s.rot}) scale(1 ${s.rot < 180 ? 1 : -1})"/>`).join("")}
    ${plain.map((s) => under(s.x - 18, s.y - 22, 52, 44, 8)).join("")}<g transform="rotate(180)">${plain.map((s) => `<use href="#s${s.cls}" x="${-s.x}" y="${-s.y.toFixed(1)}"/>`).join("")}</g>
    ${L.rows
      .map((r) =>
        [0, 1]
          .filter((a) => L.seats.some((s) => s.row == r.n && s.a == a))
          .map(
            (a) =>
              `<text x="${r.x + 2}" y="${(L.ay(a, r.x) + 1).toFixed(0)}" style="font:600 13px Archivo,system-ui,sans-serif;fill:#ffffff5c;text-anchor:middle;dominant-baseline:middle">${r.n}</text>`,
          )
          .join(""),
      )
      .join("")}
    ${parts}${L.galleys.map((g) => galley(...g, g.open == 180)).join("")}${closet(704, 215, 48, 160)}${P.closets.map((g) => closet(...g)).join("")}
    
    ${L.bulk.map(([x, y]) => wall(x, y - 19, y + 19)).join("")}${L.lavs.map((l) => (l.ahead ? `<g transform="translate(${2 * l.x + l.w} 0) scale(-1 1)">${lavatory(l)}</g>` : lavatory(l))).join("")}${Object.values(L.jumps).map(crewSeat).join("")}`;
}
export function hold777(L) {
  const { LEN } = L,
    half = halfOf(LEN),
    { body, hull } = outlines(half, MID, -18, TAIL),
    comps = HOLDS[L.aircraft],
    aft = comps[1].x0,
    fwd = comps[0].x1,
    bay = (x, w, inner, name) =>
      `${under(x, 60, w, W - 120, 10)}${fill(x, 60, w, W - 120, 10, "#3a414c", ' stroke="#12161d"')}${inner}${word(x + w / 2, W - 80, name, "dim")}`,
    // six wheels to each leg
    leg = (x, y) =>
      line(`M${x - 104} ${y}H${x + 104}`, "#aab2bd", 10) + [-104, 0, 104].map((d) => wheel(x + d, y - 27) + wheel(x + d, y + 27)).join(""),
    tank = aft - fwd - 460;
  return `${hull(LEN)}<path d="${body(14, LEN - 6, 11)}" fill="#59616d" stroke="#0007"/>${Array.from(
    { length: Math.floor((LEN - 240) / 55) },
    (_, i) => {
      const x = 130 + i * 55,
        h = half(x) - 15;
      return line(`M${x} ${(MID - h).toFixed(0)}V${(MID + h).toFixed(0)}`, "#0000002e", 5);
    },
  ).join("")}
    ${under(420, MID - 74, 210, 148, 10)}${fill(420, MID - 74, 210, 148, 10, "#3a414c", ' stroke="#12161d"')}${wheel(520, MID - 26)}${wheel(520, MID + 26)}${line(`M520 ${MID - 14}V${MID + 14}`, "#aab2bd", 9)}${word(525, MID + 96, "Nose gear", "dim")}
    ${fill(680, 110, 170, 370, 8, "#3a414c", ' stroke="#12161d"')}${Array.from({ length: 12 }, (_, i) => fill(690 + (i % 3) * 52, 124 + Math.floor(i / 3) * 78, 45, 66, 2, "#20252d", ' stroke="#59616e"')).join("")}${word(765, 502, "Electronics", "dim")}
    ${bay(fwd + 30, tank, `${fill(fwd + 60, 96, tank - 60, W - 220, 10, "#7d8793", ' stroke="#20262f"')}${Array.from({ length: Math.floor((tank - 60) / 120) - 1 }, (_, i) => line(`M${fwd + 60 + (i + 1) * 120} 100V${W - 128}`, "#0004", 2)).join("")}`, "Centre tank")}
    ${bay(fwd + tank + 50, 380, leg(fwd + tank + 240, 160) + leg(fwd + tank + 240, W - 210), "Main gear")}${comps.map((c) => floorOf(c, W)).join("")}`;
}
