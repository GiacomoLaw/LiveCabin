// The still parts of the 747-200: the main deck fitted out as on United's seat map, the upper deck, and the holds.
import { GALLEY } from "./art.js";
import { COMPS747 } from "../hold.js";
import { ABOVE } from "../layout.js";
import { basin, box, divided, fill, lavBox, line, loo, round, under, word } from "./scene.js";

const W = 610;
const MID = 305;
// half as wide as the aircraft is at x, from the middle to its skin
export const half = (x) => 319 * (x < 760 ? Math.max(0, 1 - ((760 - x) / 655) ** 2) ** 0.7 : 1) - (x > 5000 ? 0.00036 * (x - 5000) ** 2 : 0);
// the outline between two places, some way inside the skin; and the whole of it from the nose to the tail cone
export const outlines = (half, MID, nose, tail) => {
  const edge = (side, from, to, less = 0, n = 90) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const u = i / n,
        k = from < to ? u ** 1.7 : 1 - (1 - u) ** 1.7,
        x = from + (to - from) * k;
      return `${x.toFixed(0)} ${(MID + side * Math.max(0, half(x) - less)).toFixed(0)}`;
    }).join("L");
  return {
    body: (a, b, less) => `M${edge(-1, a, b, less)}L${edge(1, b, a, less)}Z`,
    // (a short tail cone is drawn in proportion)
    hull: (LEN) => {
      const a = LEN - 20,
        T = LEN + tail,
        h = half(a),
        f = tail < 450 ? tail / 570 : 1,
        q = Math.min(34, h * 0.3);
      return `<path class="cv-hull" d="M${edge(-1, nose, a)}C${a + 180 * f} ${MID - h * 0.56} ${a + 380 * f} ${MID - h * 0.3} ${T} ${MID - q}V${MID + q}C${a + 380 * f} ${MID + h * 0.3} ${a + 180 * f} ${MID + h * 0.56} ${a} ${(MID + h).toFixed(0)}L${edge(1, a, nose)}Z"/><path class="cv-joint" d="M${a + 80 * f} ${MID - h * 0.76}V${MID + h * 0.76}M${a + 260 * f} ${MID - h * 0.44}V${MID + h * 0.44}"/><path d="M${LEN + 20} ${MID}H${T - 6}" stroke="#0002" stroke-width="3"/>`;
    },
  };
};
const { body, hull: hullOf } = outlines(half, MID, 104, 530);
// what the seats are covered in, light and dark: a colour for each class, and brown for where the crew rest
export const CLOTH = {
  pale: ["#b3aba1", "#7d766d"],
  blue: ["#4f7590", "#304c61"],
  orange: ["#a06f46", "#6b4829"],
  brown: ["#5a4a40", "#382d26"],
  navy: ["#36415a", "#222b3e"],
  slate: ["#566075", "#363e4f"],
  ink: ["#33486e", "#1f2e4b"],
  royal: ["#34568c", "#203862"],
  wine: ["#7c3b40", "#4f2429"],
  jade: ["#2f625e", "#1c4442"],
  umber: ["#4b3a34", "#2e2320"],
  coal: ["#474b55", "#2c2f37"],
};
export const clothOf = (s) => s.cloth || { first: "pale", biz: "blue", eco: "orange" }[s.cls];
export const shape = (first, [a, b]) => {
  const h = first ? 30 : 24.5,
    i = h - 5,
    f = first ? 20 : 14,
    st = ' stroke="#0007" stroke-width="1"';
  return `<path d="M-18 ${-h}Q-35 ${-h} -37 ${-h + 11}V${h - 11}Q-35 ${h} -18 ${h}H${f}V${-h}Z" fill="${b}"${st}/>${fill(-20, -i, f + 27, 2 * i, 7, a, st)}<path d="M-14 ${-i + 3}Q${f - 4} ${-i + 2} ${f + 1} 0Q${f - 4} ${i - 2} -14 ${i - 3}M3 ${-i + 3}V${i - 3}" fill="none" stroke="#fff" stroke-opacity=".22"/>
    ${fill(-17, -h - 1, f + 18, first ? 8 : 5.5, 2.6, b, st)}${fill(-17, h - (first ? 7 : 4.5), f + 18, first ? 8 : 5.5, 2.6, b, st)}`;
};
export const back = (first, [a, b]) => {
  const h = first ? 30 : 24.5;
  return `<path d="M-19 ${-h + 3}Q-33 ${-h + 4} -34 ${-h + 13}V${h - 13}Q-33 ${h - 4} -19 ${h - 3}Q-11 ${h - 6} -11 ${h - 12}V${-h + 12}Q-11 ${-h + 6} -19 ${-h + 3}Z" fill="${a}" stroke="#0008"/>${fill(-31, -12, 12, 24, 5, "#efe9dc", ' stroke="#0004"')}`;
};
// A seat in First that goes back until it is nearly flat: what is between the back and the seat then, and what comes up for the legs; and the blanket over
// somebody asleep in one. Both as the one who sits there faces
export const DEEP = [-52, -32, 124, 64];
export const deepSeat = ([a, b]) =>
  `${fill(-50, -25, 40, 50, 5, a, ' stroke="#0006"')}<path d="M-46 -22H-14M-46 22H-14" stroke="#fff" stroke-opacity=".16"/>${fill(22, -21, 36, 42, 7, b, ' stroke="#0007"')}${fill(25, -18, 30, 36, 5, a, ' stroke="#0003"')}<path d="M35 -16V16M45 -16V16" stroke="#0002" stroke-width="1.500"/>`;
export const rug = (c) =>
  `<path d="M4 -21Q0 0 4 21H36Q50 19 60 15V-15Q50 -19 36 -21Z" fill="${c}" stroke="#0005"/><path d="M4 -21Q0 0 4 21L13 21Q8 0 13 -21Z" fill="#fff" fill-opacity=".28"/><path d="M25 -14Q35 -3 30 12M43 -12Q50 0 45 11" fill="none" stroke="#0002" stroke-width="2"/>`;
// the back of a seat by itself, for one that is reclined
export const seatBack747 = (first, cloth) =>
  `<g transform="rotate(180)"><path d="M-18 ${first ? -30 : -24.5}Q-36 ${first ? -30 : -24.5} -37 0Q-36 ${first ? 30 : 24.5} -18 ${first ? 30 : 24.5}Z" fill="${CLOTH[cloth][1]}"/>${back(first, CLOTH[cloth])}</g>`;
export const wall = (x, a, b) => box(x - 7, a, 14, b - a, 1, "cv-under") + box(x - 4.5, a, 9, b - a, 1.5, "cv-cut");
// a folding seat for the crew, up against the wall behind it; pan is what comes down when somebody sits on it
export const crewSeat = (j) =>
  `<g class="cv-crewseat" transform="translate(${j.x} ${j.y}) rotate(${j.rot})">${under(-24, -18, 17, 36, 4)}${box(-24, -18, 10, 36, 3.5, "cv-back")}${box(-15, -15, 6, 30, 2.5, "cv-cush")}</g>`;
export const crewPan = `<rect x="-15" y="-16" width="27" height="32" rx="6" fill="#0006"/><rect x="-16" y="-17" width="27" height="34" rx="6" fill="#59616d" stroke="#12161d"/><path d="M-9 -13H6M-9 13H6" stroke="#fff" stroke-opacity=".14" stroke-width="2"/>`;
const spiral = (x, y, r) =>
  `${under(x - r, y - r, 2 * r, 2 * r, r)}${round(x, y, r, "cv-cut")}${Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2,
      b = ((i + 1) / 14) * Math.PI * 2,
      k = r - 5;
    return `<path d="M${x} ${y}L${(x + k * Math.cos(a)).toFixed(1)} ${(y + k * Math.sin(a)).toFixed(1)}A${k} ${k} 0 0 1 ${(x + k * Math.cos(b)).toFixed(1)} ${(y + k * Math.sin(b)).toFixed(1)}Z" fill="hsl(215 8% ${26 + i * 1.7}%)" stroke="#0006"/>`;
  }).join("")}${round(x, y, 8, "cv-steel")}<circle cx="${x}" cy="${y}" r="${r - 3}" fill="none" stroke="#d9b45a" stroke-width="3"/>`;
// (flip: the counter is on the side towards the tail)
export const galley = (x, y, w, h, flip) => {
  if (flip) return `<g transform="translate(${2 * x + w} 0) scale(-1 1)">${galley(x, y, w, h)}</g>`;
  // from the front: the doors of the trolleys under the worktop, the worktop with the ovens, coffee makers, glasses and sink, and the cupboards
  const f = Math.min(13, w * 0.16),
    top = Math.min(58, w * 0.6),
    rest = w - f - top - 4,
    n = Math.max(1, Math.round((h - 6) / 31)),
    each = (h - 6) / n,
    long = h > 145,
    at = x + f + top + 2;
  const carts = Array.from({ length: n }, (_, i) => {
    const b = y + 3 + i * each;
    return `${fill(x + 2, b + 1, f + 3, each - 2, 2, "#c5ccd4", ' stroke="#0007" stroke-width=".8"')}${fill(x + 3, b + 3, 2.5, each - 6, 1, "#eef1f4")}${fill(x + 6.5, b + each / 2 - 5, 2.6, 10, 1.2, "#59616d")}${round(x + 7.8, b + 5.5, 1.5, "cv-well")}<circle cx="${x + 7.8}" cy="${b + each - 5.5}" r="1.500" fill="${["#d8574a", "#5fae7b", "#5fae7b"][i % 3]}"/>`;
  }).join("");
  const m = Math.max(1, Math.round((h - 6) / 37)),
    deep = rest > 34 ? [0, rest / 2] : [0],
    cups =
      rest < 8
        ? ""
        : deep
            .map((q, r) =>
              Array.from({ length: m }, (_, i) => {
                const b = y + 3 + (i * (h - 6)) / m,
                  k = (h - 6) / m,
                  wd = rest / deep.length - 2;
                return `${box(at + q, b, wd, k - 2, 2, "cv-steel")}${fill(at + q + 2.5, b + 2.5, wd - 5, k - 7, 1.5, "#ffffff22", ' stroke="#0003" stroke-width=".7"')}${fill(at + q + 3, b + k / 2 - 5, 2.4, 9, 1, "#59616d")}${(i + r) % 3 == 1 ? fill(at + q + wd / 2 - 2, b + 6, Math.min(9, wd / 3), 5, 1, "#d9b23c") : ""}`;
              }).join(""),
            )
            .join("");
  return `${under(x, y, w, h, 3)}${box(x, y, w, h, 3, "cv-wood")}${carts}${box(x + f, y + 2, top, h - 4, 2, "cv-stone")}<g transform="translate(${x + f + top - 1} ${y + 3}) rotate(90) scale(${((h - 6) / (long ? 238 : 138)).toFixed(3)} ${(top / 60).toFixed(3)})">${long ? GALLEY.long : GALLEY.short}</g>${cups}`;
};
export const closet = (x, y, w, h) =>
  `${under(x, y, w, h, 3)}${box(x, y, w, h, 3, "cv-cut")}${Array.from({ length: Math.floor(h / 40) }, (_, i) => box(x + 4, y + 4 + i * 40, w - 8, 34, 2, "cv-cut2")).join("")}`;
export const lavatory = (l) =>
  `${lavBox(l)}${l.up ? `<g transform="translate(0 ${2 * l.y + l.h}) scale(1 -1)">` : "<g>"}${loo(l.x + l.w - 29, l.y + l.h - 5, false)}<g transform="translate(0 ${2 * (l.y + l.h) - 10}) scale(1 -1)">${basin(l.x + 21, l.y + l.h - 5)}</g></g>`;
// (galleys, lavatories, closets and the stairs as the map has them; X is where the crew rest, by the duty free)
const royalFit = (L) => {
  const rest = [
    [4130, 138],
    [4130, 90],
    [4130, 42],
    [4214, 138],
    [4214, 90],
    [4214, 42],
  ]
    .map(
      ([x, y]) =>
        `<g transform="translate(${x} ${y}) rotate(180)" opacity=".75">${shape(false, CLOTH.brown)}${back(false, CLOTH.brown)}</g>${line(`M${x - 22} ${y - 15}L${x + 22} ${y + 15}M${x + 22} ${y - 15}L${x - 22} ${y + 15}`, "#e8e2b0", 2.4)}`,
    )
    .join("");
  // (without the lounge there is a row of seats more on the right, where those for the crew and the duty free are)
  if (L.id == "jal747")
    return `${closet(214, 266, 26, 78)}${spiral(846, MID, 44)}${galley(984, 215, 112, 180)}${closet(1100, 215, 60, 180)}${closet(1158, 492, 76, 104)}${galley(984, 16, 82, 104)}${closet(1158, 16, 76, 104)}
    ${galley(1622, 210, 92, 190)}${wall(1722, 30, 128)}${wall(1722, 196, 412)}${wall(1722, 482, W - 30)}${galley(1836, 200, 100, 212)}${wall(1950, 24, 134)}${wall(1950, 200, 408)}${wall(1950, 476, W - 24)}${wall(3036, 24, 126)}${wall(3036, 482, W - 24)}
    ${galley(3905, 212, 76, 186, true)}${wall(3988, 24, 134)}${wall(3988, 476, W - 24)}${galley(4096, 212, 210, 186)}${closet(5512, 424, 56, 62)}${closet(5512, 124, 56, 62)}${closet(5712, 240, 26, 130)}`;
  if (L.id == "b747")
    return `${closet(214, 266, 26, 78)}${spiral(846, MID, 44)}${galley(984, 215, 112, 180)}${closet(1100, 215, 60, 180)}${closet(1158, 492, 76, 104)}${galley(984, 16, 82, 104)}${closet(1158, 16, 76, 104)}${wall(1246, 24, 134)}${wall(1246, 196, 414)}${wall(1246, 476, W - 24)}
    ${galley(1622, 210, 92, 190)}${wall(1722, 30, 128)}${wall(1722, 196, 412)}${wall(1722, 482, W - 30)}${galley(1836, 200, 124, 212)}${wall(2540, 24, 134)}${wall(2540, 200, 408)}${wall(2540, 476, W - 24)}${wall(3036, 24, 126)}${wall(3036, 482, W - 24)}
    ${galley(3905, 212, 76, 186, true)}${galley(4096, 212, 210, 186)}${closet(5512, 424, 56, 62)}${closet(5512, 124, 56, 62)}${closet(5712, 240, 26, 130)}`;
  return `${closet(214, 266, 26, 78)}${spiral(846, MID, 44)}${galley(984, 215, 112, 180)}${closet(1100, 215, 60, 180)}${closet(1158, 492, 76, 104)}${galley(984, 16, 82, 104)}${closet(1158, 16, 76, 104)}
    ${galley(1622, 210, 92, 190)}${wall(1722, 30, 128)}${wall(1722, 196, 412)}${wall(1722, 482, W - 30)}${galley(1836, 200, 124, 212)}${wall(3036, 24, 126)}${wall(3036, 482, W - 24)}
    ${galley(3905, 212, 76, 186, true)}${galley(4096, 212, 210, 186)}${closet(4312, 212, 110, 186)}${rest}${under(4262, 14, 160, 148, 4)}${box(4262, 14, 160, 148, 4, "cv-wood")}${Array.from({ length: 8 }, (_, i) => fill(4272 + (i % 4) * 37, 24 + Math.floor(i / 4) * 66, 30, 54, 2, ["#6b3f46", "#3b4a63", "#7a6a52", "#4d5b4a"][(i * 3) % 4], ' stroke="#0006"')).join("")}${word(4342, 178, "Duty free", "dim")}
    ${closet(5512, 424, 56, 62)}${closet(5512, 124, 56, 62)}${closet(5712, 240, 26, 130)}`;
};
// where the windows are along both sides, from x0 to x1
export function windowsAt(L, half, MID, x0, x1, gap) {
  const out = [];
  for (let x = x0; x < x1; x += gap)
    for (const side of [-1, 1])
      if (!L.doors.some((d) => Math.abs(d.x - x - 12) < 71))
        out.push({ x: x + 12, y: MID + side * (half(x + 12) - 6), tilt: (Math.atan2(half(x + 24) - half(x), 24) * 180 * side) / Math.PI });
  return out;
}
// what is inside, for the dark to fall on
export const inside747 = (L) => body(150, L.LEN - 10, 12);
export const windows747 = (L) => windowsAt(L, half, MID, 330, 5560, 51);
export function deck747(L) {
  const { LEN } = L,
    vinyl = 5520,
    kinds = {},
    id = (s) => {
      const c = clothOf(s),
        k = s.cls + c;
      kinds[k] ||= [s.cls != "eco", CLOTH[c]];
      return k;
    };
  const seats = L.seats.map((s) => `<use href="#${id(s)}" x="${-s.x}" y="${-s.y.toFixed(1)}"/>`).join(""),
    windows = [];
  for (const { x, y, tilt } of windows747(L))
    windows.push(`<g transform="translate(${x} ${y.toFixed(1)}) rotate(${tilt.toFixed(1)})">${box(-12, -3.5, 24, 7, 3, "cv-win")}</g>`);
  const lane = (a, x0, x1) =>
    Array.from({ length: 120 }, (_, i) => {
      const x = x0 + ((x1 - x0) * i) / 119;
      return `${x.toFixed(0)} ${L.ay(a, x).toFixed(0)}`;
    }).join("L");
  return `${hullOf(LEN)}<defs>${Object.entries(kinds)
    .map(([k, [f, c]]) => `<g id="${k}" >${shape(f, c)}${back(f, c)}</g>`)
    .join("")}<clipPath id="in"><path d="${body(150, LEN - 10, 12)}"/></clipPath></defs>
    <g clip-path="url(#in)">${box(90, 0, LEN, W, 3, "cv-floor")}${[...L.cross.map((x) => [x - 46, 92]), [vinyl, LEN - vinyl]].map(([x, w]) => fill(x, 0, w, W, 0, "#8c8f92") + Array.from({ length: Math.floor(w / 17) }, (_, i) => line(`M${x + 6 + i * 17} 8V${W - 8}`, "#0000000f", 1)).join("")).join("")}
    ${[0, 1].map((a) => `<path d="M${lane(a, 300, vinyl - 5)}" fill="none" stroke="#e8e2b0" stroke-width="45"/><path d="M${lane(a, 300, vinyl - 5)}" fill="none" stroke="#5b5e66" stroke-width="42.600"/>`).join("")}${L.cross.map((x) => [0, 1].map((a) => fill(x - 46, L.ay(a, x) - 24, 92, 48, 0, "#8c8f92")).join("")).join("")}</g>
    <path d="${body(150, LEN - 10, 12)}" fill="none" stroke="#dfe3e8" stroke-width="5"/>${windows.join("")}
    ${L.seats.map((s) => under(s.x - 18, s.y - 22, 52, 44, 8)).join("")}<g transform="rotate(180)">${seats}</g>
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
    ${L.bulk.map(([x, y]) => wall(x, y - 19, y + 19)).join("")}${royalFit(L)}${L.lavs.map(lavatory).join("")}${Object.values(L.jumps).map(crewSeat).join("")}
    ${divided(L, half, MID)}`;
}
// upstairs, with the outline of the deck below: the flight deck for three, the stairs, and the lounge
const upperSkin = (m) =>
  `M330 ${m}C334 ${m - 88} 420 ${m - 156} 560 ${m - 168}H1330Q1440 ${m - 160} 1470 ${m - 90}V${m + 90}Q1440 ${m + 160} 1330 ${m + 168}H560C420 ${m + 156} 334 ${m + 88} 330 ${m}Z`;
export const insideUpper = upperSkin(MID);
export function upper747(L) {
  const U = L.upper,
    m = MID,
    skin = insideUpper;
  const seat = (x, y, r) =>
    `<g class="cv-crewseat" transform="translate(${x} ${y}) rotate(${r})">${under(-39, -25, 58, 50, 12)}<path class="cv-shell" d="M17 -25H-20Q-37 -25 -38 -9V9Q-37 25 -20 25H17Z"/>${box(-20, -18, 46, 36, 8, "cv-cush")}<path class="cv-back" d="M-22 -20Q-34 -19 -35 -8V8Q-34 19 -22 20Q-16 17 -16 11V-11Q-16 -17 -22 -20Z"/></g>`;
  const chair = (s) =>
    `${under(s.x - 27, s.y - 27, 54, 54, 27)}${round(s.x, s.y, 29, "cv-under")}<g transform="translate(${s.x} ${s.y}) rotate(${s.rot})"><path d="M20 -24Q-30 -30 -31 0Q-30 30 20 24Z" fill="#6f5c30" stroke="#0007"/>${fill(-20, -19, 42, 38, 12, "#a48a4d", ' stroke="#0006"')}<path d="M-19 -22Q-31 -18 -31 0Q-31 18 -19 22Q-13 12 -13 0Q-13 -12 -19 -22Z" fill="#b59b5e" stroke="#0006"/></g>`;
  const lounge =
    () => `${under(1105, m - 26, 110, 52, 24)}${fill(1105, m - 26, 110, 52, 24, "#7a5230", ' stroke="#0007"')}${fill(1112, m - 19, 96, 38, 17, "#97683f")}${[1130, 1148, 1170, 1190].map((x, i) => round(x, m + (i % 2 ? 6 : -7), 4, "cv-glassware")).join("")}${U.seats.map(chair).join("")}
    ${under(1405, m - 60, 40, 120, 6)}${fill(1405, m - 60, 40, 120, 6, "#5a3a24", ' stroke="#0007"')}${[-44, -26, -8, 10, 28, 46].map((d, i) => round(1425, m + d, 5, "cv-steel")).join("")}
    ${word(560, m + 214, "Flight deck", "dim")}${word(1110, m + 214, L.smoking ? "Smokers' lounge and bar, First Class only" : "Lounge and bar, First Class only", "dim")}`;
  // or sixteen seats, with a toilet and a small galley ahead of them
  const cabin = () => {
    const list = L.seats.filter((s) => s.x > 6500);
    return `${list.map((s) => under(s.x - ABOVE - 18, s.y - 24, 54, 48, 9)).join("")}${fill(884, m - 24, 540, 48, 0, "#5b5e66")}${list.map((s) => `<g transform="translate(${s.x - ABOVE} ${s.y}) rotate(180)">${shape(true, CLOTH[clothOf(s)])}${back(true, CLOTH[clothOf(s)])}</g>`).join("")}${[81, 82, 83, 84].map((n) => word(list.find((s) => s.row == n).x - ABOVE, m + 1, n, "dim")).join("")}
    ${L.lavs
      .filter((l) => l.x > 6500)
      .map((l) => lavatory({ ...l, x: l.x - ABOVE }))
      .join(
        "",
      )}${galley(796, m - 145, 84, 96, true)}${closet(1412, m + 34, 36, 88)}${crewSeat({ ...L.jumps.cc13, x: L.jumps.cc13.x - ABOVE })}${word(560, m + 214, "Flight deck", "dim")}${word(1160, m + 214, "Business, upstairs", "dim")}`;
  };
  const dial = (x, y) => round(x, y, 5.5, "cv-well") + line(`M${x} ${y}l3 -3`, "#dfe5ea", 1);
  return `<g opacity=".35">${hullOf(L.LEN)}</g><path d="${skin}" class="cv-hull"/><defs><clipPath id="up"><path d="${skin}"/></clipPath></defs>
    <g clip-path="url(#up)">${fill(300, 120, 470, 370, 0, "#3b4048")}${box(770, 120, 720, 370, 0, "cv-floor")}</g><path d="${skin}" fill="none" stroke="#dfe3e8" stroke-width="6"/>
    ${[
      [-1, -0.55],
      [-0.5, -0.04],
      [0.04, 0.5],
      [0.55, 1],
    ]
      .map(([a, b]) => {
        const p = (t, k) => `${(372 + k + 86 * Math.abs(t) ** 2).toFixed(0)} ${(m + t * 126).toFixed(0)}`;
        return `<path class="cv-glass" d="M${p(a, 0)}L${p((a + b) / 2, 0)}L${p(b, 0)}L${p(b, 34)}L${p((a + b) / 2, 34)}L${p(a, 34)}Z"/>`;
      })
      .join("")}
    ${fill(436, m - 92, 26, 184, 6, "#23272e", ' stroke="#0008"')}${[-76, -60, -44, -14, 0, 14, 44, 60, 76].map((d) => dial(449, m + d)).join("")}${box(470, m - 15, 74, 30, 4, "cv-console")}${[482, 494, 506, 518].map((x) => fill(x, m - 9, 5, 18, 1, "#aab2bd")).join("")}${seat(520, m - 62, 180)}${seat(520, m + 62, 180)}
    ${fill(590, m - 158, 104, 26, 4, "#23272e", ' stroke="#0008"')}${[606, 622, 638, 654, 670].map((x) => dial(x, m - 145)).join("")}${seat(640, m - 100, 270)}${seat(690, m + 96, 180)}${wall(766, m - 164, m - 24)}${wall(766, m + 24, m + 164)}
    ${spiral(U.stairs[0], m, 46)}${[900, 960, 1020, 1080, 1140, 1200, 1260, 1320].flatMap((x) => [box(x, m - 168, 26, 7, 3, "cv-win"), box(x, m + 161, 26, 7, 3, "cv-win")]).join("")}
    ${U.bar ? lounge() : cabin()}`;
}
export const floorOf = (c, W = 610) => {
  const w = c.x1 - c.x0;
  return `${under(c.x0 - 8, 48, w + 16, W - 96, 6)}${fill(c.x0 - 8, 48, w + 16, W - 96, 6, "#c9ced5", ' stroke="#0006"')}${fill(c.x0 - 3, 53, w + 6, W - 106, 3, "#9aa3ae", ' stroke="#0003"')}${Array.from({ length: Math.floor(w / 80) }, (_, i) => line(`M${c.x0 + (i + 1) * 80} 54V${W - 54}`, "#0003", 1.2) + [100, 170, 240, W - 240, W - 170, W - 100].map((y) => `<circle cx="${c.x0 + 40 + i * 80}" cy="${y}" r="3.500" fill="#dfe4ea" stroke="#59616d" stroke-width=".8"/>`).join("")).join("")}${word(c.x0 + w / 2, W - 28, `${c.name}, compartment${/and/.test(c.no) ? "s" : ""} ${c.no}`, "dim")}`;
};
export const wheel = (x, y) =>
  `${under(x - 38, y - 14, 76, 28, 8)}${fill(x - 38, y - 14, 76, 28, 9, "#1c1f25", ' stroke="#000"')}${fill(x - 10, y - 14, 20, 28, 2, "#8b949e")}`;
export function hold747(L) {
  const LEN = L.LEN,
    bay = (x, w, inner, name) =>
      `${under(x, 60, w, W - 120, 10)}${fill(x, 60, w, W - 120, 10, "#3a414c", ' stroke="#12161d"')}${inner}${word(x + w / 2, W - 80, name, "dim")}`,
    truck = (x, y) =>
      line(`M${x - 46} ${y}H${x + 46}`, "#aab2bd", 9) + [-46, 46].flatMap((d) => [wheel(x + d, y - 24), wheel(x + d, y + 24)]).join("");
  return `${hullOf(LEN)}<path d="${body(150, LEN - 10, 10)}" fill="#59616d" stroke="#0007"/>${Array.from({ length: 96 }, (_, i) => {
    const x = 230 + i * 55,
      h = half(x) - 14;
    return line(`M${x} ${(MID - h).toFixed(0)}V${(MID + h).toFixed(0)}`, "#0000002e", 5);
  }).join("")}
    ${under(560, MID - 74, 210, 148, 10)}${fill(560, MID - 74, 210, 148, 10, "#3a414c", ' stroke="#12161d"')}${wheel(660, MID - 26)}${wheel(660, MID + 26)}${line(`M660 ${MID - 14}V${MID + 14}`, "#aab2bd", 9)}${word(665, MID + 96, "Nose gear", "dim")}
    ${fill(830, 120, 190, 370, 8, "#3a414c", ' stroke="#12161d"')}${Array.from({ length: 12 }, (_, i) => fill(842 + (i % 3) * 58, 134 + Math.floor(i / 3) * 78, 50, 66, 2, "#20252d", ' stroke="#59616e"')).join("")}${word(925, 512, "Electronics", "dim")}
    ${bay(2410, 420, `${fill(2440, 96, 360, W - 220, 10, "#7d8793", ' stroke="#20262f"')}${[1, 2, 3].map((i) => line(`M${2440 + i * 90} 100V${W - 128}`, "#0004", 2)).join("")}`, "Centre tank")}
    ${bay(2850, 296, `${truck(2960, 150)}${truck(2960, W - 200)}${truck(3070, 240)}${truck(3070, W - 290)}`, "Wing and body gear")}
    ${COMPS747.map((c) => floorOf(c)).join("")}`;
}
