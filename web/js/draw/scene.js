// What does not move: the A320 cut open, cabin or hold, in the manner of a maker's floor plan, as SVG in the same shaded leather, stone and
// carpet as PilotCentre's jets. web/js/draw.js makes a picture of it once and puts the people on top.
import { CSS, DEFS, GALLEY } from "./art.js";
import { BOTTOM, HOLDS, TOP } from "../hold.js";
import { AISLE, W } from "../layout.js";

const VIEW = [-336, -40, 3370, 450]; // x, y, wide and high
const VARS =
  ":root{--cv-hull:#eceef1;--cv-floor:#4c4e54;--cv-runner:#5d6068;--cv-wood:#8b8f96;--cv-leather:#50628a;--cv-leather2:#303f60;--cv-table:#c4c1bd;--cv-win:#bfe0fb;--vfr:#3ecf6e;--bad:#ff7a7a}";
const OWN =
  ".word{font:600 15px Archivo,system-ui,sans-serif;fill:#f5f1e6;text-anchor:middle;dominant-baseline:middle}.dim{fill:#cfd4dc}.cv-zzz text{fill:#fff;font:700 13px Archivo,system-ui,sans-serif}.cv-crewseat .cv-shell{fill:#474b53}.cv-crewseat .cv-cush,.cv-crewseat .cv-arm,.cv-crewseat .cv-back{fill:#5f636c}";
export const wrap = (inner, [x, y, w, h], px, more = "") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" width="${Math.round(w * px)}" height="${Math.round(h * px)}"><style>${VARS}${CSS}${OWN}${more}</style><defs>${DEFS}</defs>${inner}</svg>`;
export const box = (x, y, w, h, r, cls, more = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" class="${cls}"${more}/>`;
export const fill = (x, y, w, h, r, f, more = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}"${more}/>`;
export const round = (x, y, r, cls) => `<circle cx="${x}" cy="${y}" r="${r}" class="${cls}"/>`;
export const line = (d, s, w = 1) => `<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
export const under = (x, y, w, h, r) => box(x - 5, y - 5, w + 10, h + 10, r + 5, "cv-under") + box(x - 2, y - 2, w + 4, h + 4, r + 2, "cv-under");
export const word = (x, y, t, c = "") => `<text class="word ${c}" x="${x}" y="${y}">${t}</text>`;
// a seat facing the nose, x and y its middle: h from there to the outside of an arm
// seats in other colours, light and dark, than the blue leather they have by themselves
const SHADES = (DEFS.match(/<linearGradient id="cv(?:shell|cush|arm|back)".*?<\/linearGradient>/g) || []).join("");
export const dye = ([a, b], inner) => {
  const k = a.slice(1);
  return `<g style="--cv-leather:${a};--cv-leather2:${b}"><defs>${SHADES.replace(/id="(\w+)"/g, `id="$1${k}"`)}</defs></g>${inner.replace(/class="cv-(shell|cush|arm|back)"/g, `class="cv-$1" style="fill:url(#cv$1${k})"`)}`;
};
function seat(s) {
  const eco = s.cls != "biz",
    h = eco ? 24 : 31,
    i = h - 5;
  return `<g transform="translate(${s.x} ${s.y}) rotate(180)">
    <path class="cv-shell" d="M-18 ${-h}Q-35 ${-h} -37 ${-h + 11}V${h - 11}Q-35 ${h} -18 ${h}H${eco ? 12 : 18}V${-h}Z"/>
    ${box(-20, -i, eco ? 41 : 48, 2 * i, 7, "cv-cush")}<path class="cv-pipe" d="M-14 ${-i + 3}Q${eco ? 9 : 14} ${-i + 2} ${eco ? 15 : 21} ${-i * 0.5}Q${eco ? 18 : 25} 0 ${eco ? 15 : 21} ${i * 0.5}Q${eco ? 9 : 14} ${i - 2} -14 ${i - 3}"/><path class="cv-pipe" d="M3 ${-i + 3}Q6 0 3 ${i - 3}" opacity=".45"/>
    ${box(-17, -h - 1, eco ? 31 : 40, eco ? 5.5 : 8, 2.6, "cv-arm")}${box(-17, h - (eco ? 4.5 : 7), eco ? 31 : 40, eco ? 5.5 : 8, 2.6, "cv-arm")}
    <path class="cv-back" d="M-21 ${-h + 3}Q-33 ${-h + 4} -34 ${-h + 13}V${h - 13}Q-33 ${h - 4} -21 ${h - 3}Q-15 ${h - 6} -15 ${h - 12}V${-h + 12}Q-15 ${-h + 6} -21 ${-h + 3}Z"/>
    ${box(-31, -12, 13, 24, 5, "cv-back")}<path d="M-29 -9.500V9.500" stroke="#fff" stroke-opacity=".28" stroke-width="1.6" stroke-linecap="round"/>${fill(-37.5, -h * 0.55, 2, h * 1.1, 1, "#0006")}</g>`;
}
// the back of a seat on its own, for one that is reclined, around its middle
export function seatBack(biz) {
  const h = biz ? 31 : 24;
  return `<g transform="rotate(180)"><path class="cv-shell" d="M-18 ${-h}Q-35 ${-h} -37 ${-h + 11}V${h - 11}Q-35 ${h} -18 ${h}Q-12 0 -18 ${-h}Z"/><path class="cv-back" d="M-19 ${-h + 3}Q-33 ${-h + 4} -34 ${-h + 13}V${h - 13}Q-33 ${h - 4} -19 ${h - 3}Q-9 ${h - 6} -9 ${h - 12}V${-h + 12}Q-9 ${-h + 6} -19 ${-h + 3}Z"/>
    ${box(-31, -12, 13, 24, 5, "cv-back")}<path d="M-29 -9.500V9.500" stroke="#fff" stroke-opacity=".28" stroke-width="1.6" stroke-linecap="round"/></g>`;
}
// a trolley put away, seen from above
const stowed = (x, y, w, h) =>
  `${box(x, y, w, h, 2.5, "cv-steel")}${fill(x + 3, y + 3, w - 6, h - 6, 1.5, "none", ' stroke="#6d7781" stroke-opacity=".55"')}${fill(x + w / 2 - 7, y + h - 6, 14, 3, 1.5, "#4b545f")}`;
export const loo = (x, y, up) =>
  `<g transform="translate(${x} ${y}) scale(.82 ${up ? 0.82 : -0.82})">${box(-24, 0, 48, 20, 4, "cv-china")}<path class="cv-china" d="M-17 16H17Q20 50 0 52Q-20 50 -17 16Z"/><path class="cv-pipe" d="M-12 20H12Q14 44 0 46Q-14 44 -12 20Z"/></g>`;
export const lavBox = ({ x, y, w, h }) =>
  `${under(x, y, w, h, 3)}${box(x, y, w, h, 3, "cv-cut")}${box(x + 5, y + 5, w - 10, h - 10, 1, "cv-tiles cv-speckled")}`;
export const basin = (x, y) =>
  `${box(x - 15, y, 30, 40, 3, "cv-wood")}${box(x - 13.5, y, 27, 37, 2, "cv-stone")}${round(x, y + 21, 10, "cv-steel")}${round(x, y + 21, 2, "cv-well")}<path class="cv-tap" d="M${x} ${y + 4}V${y + 13}"/>${box(x - 10, y, 20, 2.5, 1, "cv-mirror")}`;
// the forward one against the side of the aircraft, the aft ones against its rear wall
function lavatory(l) {
  const { x, y, w, h } = l;
  if (l.id == "fwd" || (l.y > AISLE && l.y + h > W - 10 && w < 100))
    return `${lavBox(l)}${loo(x + w - 29, y + h - 5, false)}<g transform="translate(0 ${2 * (y + h) - 10}) scale(1 -1)">${basin(x + 21, y + h - 5)}</g>`;
  if (w < 100) return `${lavBox(l)}${loo(x + w - 29, y + 5, true)}${basin(x + 21, y + 5)}`;
  return `${lavBox(l)}<g transform="translate(${x + w - 5} ${y + h * 0.36}) rotate(90)">${loo(0, 0, true)}</g>${basin(x + 58, y + 5)}${l.id == "aftL" ? `<path d="M${x + 60} ${y + h - 9}H${x + w - 12}" stroke="#dfe5ea" stroke-width="4" stroke-linecap="round"/>` : ""}`;
}
// the windscreen, the instrument panel, and the two seats with the pedestal between them
function flightDeck() {
  const m = W / 2,
    n = (v) => Math.round(v * 10) / 10,
    top = (t) => [n(-186 + 118 * Math.abs(t) ** 2.3), n(m + t * (m - 5))],
    foot = (t) => [n(-232 + 150 * Math.abs(t) ** 2.3), n(m + t * (m + 1))],
    along = (e, a, b) => Array.from({ length: 13 }, (_, i) => e(a + ((b - a) * i) / 12).join(" ")),
    pane = (a, b) => `<path class="cv-glass" d="M${[...along(top, a, b), ...along(foot, b, a)].join("L")}Z"/>`,
    wide = 236;
  const screen = (y, k) =>
    `<g transform="translate(-158 ${y - 21})">${box(0, 0, 15, 42, 1.5, "cv-screen")}${k ? `<path class="cv-route" d="M3 30L8 19L12 23"/>` : `${box(1.5, 1.5, 6.5, 39, 1, "cv-skyline")}${box(8, 1.5, 5.5, 39, 1, "cv-ground")}`}</g>`;
  const chair = (y) =>
    `<g class="cv-crewseat" transform="translate(-92 ${y}) rotate(180)">${under(-39, -27, 62, 54, 12)}<path class="cv-shell" d="M19 -27H-22Q-39 -27 -40 -10V10Q-39 27 -22 27H19Q24 27 24 23V-23Q24 -27 19 -27Z"/>${box(-22, -20, 50, 40, 8, "cv-cush")}<path class="cv-pipe" d="M-18 -17Q10 -19 20 -9Q24 0 20 9Q10 19 -18 17"/>${box(-20, -26, 42, 8, 4, "cv-arm")}${box(-20, 18, 42, 8, 4, "cv-arm")}<path class="cv-back" d="M-24 -22Q-36 -21 -37 -8V8Q-36 21 -24 22Q-18 19 -18 12V-12Q-18 -19 -24 -22Z"/></g>`;
  return `<path class="cv-deck" d="M0 4L${along(top, -1, 1).join("L")}L0 ${W - 4}Z"/>${pane(-1, -0.7)}${pane(-0.66, -0.02)}${pane(0.02, 0.66)}${pane(0.7, 1)}<path class="cv-joint" d="M-279 ${m - 62}Q-292 ${m} -279 ${m + 62}"/>
    ${box(-86, 14, 78, 24, 4, "cv-console")}${box(-86, W - 38, 78, 24, 4, "cv-console")}
    <path class="cv-panel" d="M-138 ${m - wide / 2}H-154Q-170 ${m - wide / 2} -172 ${m - 70}Q-176 ${m} -172 ${m + 70}Q-170 ${m + wide / 2} -154 ${m + wide / 2}H-138Z"/>${screen(m - 86, 0)}${screen(m - 38, 1)}${screen(m + 38, 1)}${screen(m + 86, 0)}
    ${box(-138, m - 17, 92, 34, 4, "cv-console")}${box(-133, m - 13, 15, 26, 1.5, "cv-screen")}<path class="cv-lever" d="M-108 ${m - 6}h10M-108 ${m + 6}h10"/>${[-88, -78, -68].map((x) => fill(x, m - 11, 6, 22, 1, "#3c444f")).join("")}
    ${chair(m - 68)}${chair(m + 68)}${round(-124, 42, 4.5, "cv-well")}${round(-124, W - 42, 4.5, "cv-well")}`;
}
const hullOf = (
  LEN,
) => `<path class="cv-hull" d="M${LEN + 18} -14H-66C-170 -14 -322 84 -322 ${AISLE}C-322 ${W - 84} -170 ${W + 14} -66 ${W + 14}H${LEN + 18}C${LEN + 118} ${W + 10} ${LEN + 205} ${W - 40} ${LEN + 262} ${AISLE + 74}V${AISLE - 74}C${LEN + 205} 40 ${LEN + 118} -10 ${LEN + 18} -14Z"/>
  <path class="cv-joint" d="M${LEN + 28} -10V${W + 10}M${LEN + 128} 14V${W - 14}M${LEN + 214} 58V${W - 58}"/><path d="M${LEN + 40} ${AISLE}H${LEN + 256}" stroke="#0002" stroke-width="3"/>`;
// where the windows are along both sides, by their middles
export function windows320(L) {
  const out = [];
  for (let x = 252; x < L.end - 30; x += 53.3) out.push({ x: x + 13.5, y: -7.75, tilt: 0 }, { x: x + 13.5, y: W + 7.75, tilt: 0 });
  return out;
}
const plate = (x, y, t) =>
  `${fill(x - 46, y - 9, 92, 18, 3, "#12161d", ' stroke="#f0a65a" stroke-width="1"')}<text x="${x}" y="${y + 1}" style="font:700 11px Archivo,system-ui,sans-serif;fill:#f0a65a;text-anchor:middle;dominant-baseline:middle">${t}</text>`;
// the line between those who smoke and those who do not, in each class, and the signs over the aisles
export const divided = (L, half, MID) =>
  !L.smoking
    ? ""
    : [...new Set(L.rows.map((r) => r.cls))]
        .map((cls) => {
          const list = L.seats.filter((s) => s.cls == cls && s.smoke);
          if (!list.length) return "";
          const x = Math.min(...list.map((s) => s.x)) - (cls == "first" ? 53 : 47),
            h = half(x) - 22;
          return (
            line(`M${x} ${MID - h}V${MID + h}`, "#f0a65a", 1.6) +
            Array.from({ length: L.aisles }, (_, a) => plate(x - 52, L.ay(a, x - 52), "No smoking") + plate(x + 52, L.ay(a, x + 52), "Smoking")).join(
              "",
            )
          );
        })
        .join("");
export function cabinScene(L) {
  const start = 238,
    { end, LEN, more } = L,
    hull = hullOf(LEN),
    wall = (x, a, b) => box(x - 7, a, 14, b - a, 1, "cv-under") + box(x - 4.5, a, 9, b - a, 1.5, "cv-cut"),
    vinyl = "#8c8f92";
  const windows = [];
  for (let x = start + 14; x < end - 30; x += 53.3) windows.push(box(x, -11.5, 27, 7.5, 3.4, "cv-win"), box(x, W + 4, 27, 7.5, 3.4, "cv-win"));
  const all = [...L.seats, ...L.blocked],
    shade = L.rows
      .flatMap((r) =>
        (r.cls == "biz"
          ? [
              [17, 125],
              [228, 125],
            ]
          : [
              [9, 148],
              [213, 148],
            ]
        )
          .map(([y, h]) => {
            const ys = all.filter((s) => s.row == r.n && s.y > y && s.y < y + h).map((s) => s.y - 24.5);
            return r.cls == "biz" || ys.length == 3 ? [y, h] : [Math.min(...ys), Math.max(...ys) - Math.min(...ys) + 49];
          })
          .map(([y, h]) => under(r.x - (r.cls == "biz" ? 26 : 20), y, r.cls == "biz" ? 63 : 57, h, 9)),
      )
      .join("");
  // the middle seat of Club, kept free, with a table over it
  const free = L.blocked
    .map(
      (s) =>
        `${under(s.x - 13, s.y - 15, 27, 30, 3)}${box(s.x - 13, s.y - 15, 27, 30, 3, "cv-table")}${round(s.x - 6, s.y - 8, 3.4, "cv-well")}${round(s.x - 6, s.y + 8, 3.4, "cv-well")}<path class="cv-joint" d="M${s.x + 1} ${s.y - 14}V${s.y + 14}"/>`,
    )
    .join("");
  const fold = (x, a, b) => {
    const n = Math.round((b - a) / 9);
    return `<path d="M${x} ${a}${Array.from({ length: n }, (_, i) => `q${i % 2 ? -5 : 5} ${(b - a) / n / 2} 0 ${(b - a) / n}`).join("")}" fill="none" stroke="#0004" stroke-width="7.500"/><path d="M${x} ${a}${Array.from({ length: n }, (_, i) => `q${i % 2 ? -5 : 5} ${(b - a) / n / 2} 0 ${(b - a) / n}`).join("")}" fill="none" stroke="#33476f" stroke-width="5"/>`;
  };
  return `${hull}${flightDeck()}${box(0, 0, LEN, W, 3, "cv-floor")}
    ${fill(2, 2, start - 4, W - 4, 2, vinyl)}${fill(end, 2, LEN - end - 2, W - 4, 2, vinyl)}${[
      [4, 13],
      [end + 6, 8],
    ]
      .flatMap(([a, n]) => Array.from({ length: n }, (_, i) => line(`M${a + i * 17} 108V262`, "#0000000f", 1)))
      .join("")}
    ${fill(start, AISLE - 25, end - start, 50, 0, "#5b5e66")}${line(`M${start} ${AISLE - 25}H${end}M${start} ${AISLE + 25}H${end}`, "#e8e2b0", 1.3)}
    ${box(start, 0, end - start, 6, 0, "cv-cut")}${box(start, W - 6, end - start, 6, 0, "cv-cut")}${windows.join("")}
    ${shade}${
      L.dye
        ? ["biz", "eco"]
            .map((k) =>
              dye(
                L.dye[k],
                all
                  .filter((s) => s.cls == k)
                  .map(seat)
                  .join(""),
              ),
            )
            .join("")
        : all.map(seat).join("")
    }${free}
    ${L.rows.map((r) => `<text x="${r.x + 2}" y="${AISLE + 1}" style="font:600 13px Archivo,system-ui,sans-serif;fill:#ffffff52;text-anchor:middle;dominant-baseline:middle">${r.n}</text>${r.exit ? [-13.5, W + 8.5].map((y) => fill(r.x - 58, y, 42, 5, 1, "#2f9e55")).join("") + [-11, W - 0.5].map((y) => fill(r.x - 60, y, 46, 11, 2, "none", ' stroke="#0005" stroke-width="1.2"')).join("") : ""}`).join("")}
    ${L.mids.map((x) => fill(x - 48, 2, 96, W - 4, 0, vinyl) + Array.from({ length: 5 }, (_, i) => line(`M${x - 38 + i * 19} 8V${W - 8}`, "#0000000f", 1)).join("")).join("")}
    ${L.id == "ba319" ? `${under(end - 142, 5, 134, 128, 3)}${box(end - 142, 5, 134, 128, 3, "cv-cut")}${[0, 1, 2].map((i) => box(end - 137, 10 + i * 41, 124, 37, 2, "cv-cut2")).join("")}` : ""}
    ${L.curtain ? fold(L.curtain, 7, AISLE - 28) + fold(L.curtain, AISLE + 28, W - 7) : ""}
    ${L.lavs.map(lavatory).join("")}
    ${under(4, 2, 92, 98, 3)}${box(4, 2, 92, 98, 3, "cv-wood")}${box(5.5, 2, 89, 43, 2, "cv-stone")}<g transform="translate(5.500 2) scale(.593 .68)">${GALLEY.short}</g>${[0, 1, 2].map((i) => stowed(6.5 + i * 29.5, 48, 28, 50)).join("")}
    ${under(190, 4, 44, 132, 3)}${box(190, 4, 44, 132, 3, "cv-wood")}${box(191.5, 6, 41, 128, 2, "cv-stone")}<g transform="translate(191.500 134) rotate(-90) scale(.85 .66)">${GALLEY.short}</g>
    ${under(190, 236, 44, W - 240, 3)}${box(190, 236, 44, W - 240, 3, "cv-cut")}${[0, 1, 2].map((i) => box(195, 241 + i * 41, 34, 37, 2, "cv-cut2") + line(`M193 ${252 + i * 41}v12`, "#6d7781", 2)).join("")}
    <g transform="translate(${more} 0)">${L.back == "flex" ? `${under(2610, 4, 137, 126, 3)}${box(2610, 4, 137, 126, 3, "cv-wood")}${box(2699, 6, 48, 122, 2, "cv-stone")}<g transform="translate(2747 7) rotate(90) scale(.8 .76)">${GALLEY.short}</g>${[0, 1, 2, 3].map((i) => `<g transform="translate(2697 ${7 + i * 30.5}) rotate(90)">${stowed(0, 0, 29, 83)}</g>`).join("")}` : `${under(2630, 4, 117, W - 8, 3)}${box(2630, 4, 117, W - 8, 3, "cv-wood")}${box(2699, 6, 48, W - 12, 2, "cv-stone")}<g transform="translate(2747 8) rotate(90) scale(1.52 .76)">${GALLEY.long}</g>${Array.from({ length: 11 }, (_, i) => `<g transform="translate(2697 ${8 + i * 32.3}) rotate(90)">${stowed(0, 0, 30.5, 64)}</g>`).join("")}`}</g>
    ${wall(0, 0, 150)}${wall(0, 220, W)}${L.back == "flex" ? wall(end - 2, 4, 108) + wall(end - 2, 262, W - 4) : ""}
    ${divided(L, () => W / 2 + 14, W / 2)}${(L.bulk || []).map(([x, y]) => box(x - 4, y - 19, 8, 38, 1.5, "cv-cut")).join("")}${Object.values(L.jumps)
      .map(
        (j) =>
          `<g class="cv-crewseat" transform="translate(${j.x} ${j.y}) rotate(${j.rot})">${under(-24, -18, 17, 36, 4)}${box(-24, -18, 10, 36, 3.5, "cv-back")}${box(-15, -15, 6, 30, 2.5, "cv-cush")}</g>`,
      )
      .join("")}`;
}
// the hold: frames and floor panels, with the wing box, the main gear and the avionics between the compartments
export function holdScene(L) {
  const { LEN, more, shift } = L,
    hull = hullOf(LEN),
    COMPS = L.holds || HOLDS.a320;
  const wheel = (x, y) =>
    `${under(x - 34, y - 13, 68, 26, 8)}${fill(x - 34, y - 13, 68, 26, 9, "#1c1f25", ' stroke="#000"')}${[-6, 0, 6].map((d) => line(`M${x - 28} ${y + d}H${x + 28}`, "#3a3f49", 1.4)).join("")}${fill(x - 9, y - 13, 18, 26, 2, "#8b949e")}`;
  const bay = (x, w, inner, name) =>
    `${under(x, 34, w, W - 68, 8)}${fill(x, 34, w, W - 68, 8, "#3a414c", ' stroke="#12161d"')}${inner}${name ? word(x + w / 2, W - 52, name, "dim") : ""}`;
  // (under the flight deck: the radar in the nose, and the nose gear in its bay)
  const nose = `<path d="M-4 6H-66C-160 6 -262 96 -268 ${AISLE}C-262 ${W - 96} -160 ${W - 6} -66 ${W - 6}H-4Z" fill="#59616d" stroke="#0007"/>${line(`M-276 ${AISLE - 58}Q-290 ${AISLE} -276 ${AISLE + 58}`, "#8b949e", 7)}${line(`M-272 ${AISLE}H-232`, "#8b949e", 6)}
    ${under(-190, AISLE - 62, 150, 124, 8)}${fill(-190, AISLE - 62, 150, 124, 8, "#3a414c", ' stroke="#12161d"')}${line(`M-116 ${AISLE - 30}V${AISLE + 30}`, "#aab2bd", 9)}${line(`M-116 ${AISLE}H-54`, "#aab2bd", 9)}${[-28, 28].map((d) => `${fill(-142, AISLE + d - 10, 52, 20, 8, "#1c1f25", ' stroke="#000"')}${fill(-123, AISLE + d - 10, 14, 20, 2, "#8b949e")}`).join("")}${word(-115, AISLE + 78, "Nose gear", "dim")}`;
  return `${hull}${nose}${fill(0, 0, LEN, W, 4, "#59616d", ' stroke="#0007"')}${Array.from({ length: Math.floor((LEN - 40) / 54) }, (_, i) => line(`M${30 + i * 54} 2V${W - 2}`, "#0000002e", 5) + line(`M${33 + i * 54} 2V${W - 2}`, "#ffffff1c", 1.5)).join("")}
    ${box(-4.5, 0, 9, W, 1.5, "cv-cut")}
    ${bay(96, 250, [0, 1, 2, 3].flatMap((i) => [58, 176].map((y) => `${under(116 + i * 55, y, 44, 100, 2)}${fill(116 + i * 55, y, 44, 100, 2, "#20252d", ' stroke="#59616e"')}${[0, 1, 2, 3, 4, 5].map((j) => fill(120 + i * 55, y + 6 + j * 15.5, 36, 11, 1, "#4a525e") + fill(150 + i * 55, y + 9 + j * 15.5, 3, 3, 1.5, (i * 3 + j * 5) % 7 ? "#3ecf6e" : "#f0a65a")).join("")}`)).join(""), "Avionics")}
    <g transform="translate(${shift} 0)">${bay(908, 268, `${fill(928, 56, 228, 222, 10, "#7d8793", ' stroke="#20262f"')}${[1, 2, 3].map((i) => line(`M${928 + i * 57} 60V274`, "#0004", 2)).join("")}${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => round(944 + i * 28.5, 68, 2, "cv-well") + round(944 + i * 28.5, 266, 2, "cv-well")).join("")}`, "Centre tank")}
    ${bay(1200, 208, `${line("M1304 60V270", "#aab2bd", 12)}${line("M1304 60V270", "#e2e6eb", 4)}${wheel(1304, 82)}${wheel(1304, 122)}${wheel(1304, 208)}${wheel(1304, 248)}`, "Main gear")}</g>
    ${COMPS.map((c) => {
      const w = c.x1 - c.x0,
        h = BOTTOM - TOP;
      return `${under(c.x0 - 8, TOP - 10, w + 16, h + 20, 6)}${fill(c.x0 - 8, TOP - 10, w + 16, h + 20, 6, "#c9ced5", ' stroke="#0006"')}${fill(c.x0 - 3, TOP - 5, w + 6, h + 10, 3, "#9aa3ae", ' stroke="#0003"')}${Array.from({ length: Math.floor(w / 61) }, (_, i) => line(`M${c.x0 + (i + 1) * 61} ${TOP - 4}V${BOTTOM + 4}`, "#0003", 1.2) + Array.from({ length: 5 }, (_, j) => `<circle cx="${c.x0 + 30 + i * 61}" cy="${TOP + 25 + j * 51}" r="3" fill="#dfe4ea" stroke="#59616d" stroke-width=".8"/>`).join("")).join("")}${word(c.x0 + w / 2, BOTTOM + 34, `${c.name}, ${c.no.includes("and") ? "compartments" : "compartment"} ${c.no}`, "dim")}`;
    }).join("")}
    <g transform="translate(${more} 0)">${fill(2500, 60, 190, 250, 10, "#3a414c", ' stroke="#12161d"')}${fill(2524, 90, 60, 190, 26, "#dfe5ea", ' stroke="#6d7781"')}${fill(2604, 90, 60, 190, 26, "#dfe5ea", ' stroke="#6d7781"')}${word(2595, 296, "Water and waste", "dim")}</g>`;
}
export const dial = (x, y) =>
  fill(x - 6, y - 9, 12, 18, 2, "#0c1118", ' stroke="#59616e" stroke-width=".8"') + line(`M${x} ${y - 5}V${y + 5}`, "#6fb7d8", 1.2);
