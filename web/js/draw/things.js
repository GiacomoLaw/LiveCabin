// Bags, trolleys, trucks, what is on the worktops, and what is left behind
import { atBin, person } from "./figures.js";
import { picture, put } from "./pictures.js";

// a cabin bag: pulled along behind whoever is walking, or going into the open bin beside them
const CASE = [-20, -15, 40, 30];
const cabinBag = (f) =>
  `<rect x="-15.500" y="-9" width="34" height="22" rx="4" fill="#0005"/><rect x="-17" y="-11" width="34" height="22" rx="4" fill="${f}" stroke="#12161d" stroke-width="1.2"/><path d="M-9 -10V10M9 -10V10" stroke="#fff" stroke-opacity=".25" stroke-width="1.5"/><rect x="-5" y="-2.500" width="10" height="5" rx="2.500" fill="#12161d"/>`;
const BINS = ["#3b4a63", "#23262d", "#6b3f46", "#4d5b4a", "#7a6a52"];
const BIN = [-46, -4, 92, 62];
const openBin =
  '<rect x="-42" y="2" width="84" height="52" rx="5" fill="#0006"/><rect x="-42" y="0" width="84" height="50" rx="5" fill="#dfe3e8" fill-opacity=".9" stroke="#12161d" stroke-width="1.2"/><rect x="-37" y="4" width="74" height="42" rx="3" fill="#59616d"/><path d="M-42 1H42" stroke="#fff" stroke-width="3" stroke-linecap="round"/>';
// the catering truck, raised to the door it is at, with its platform against the aircraft; y is up from there
const TRUCK = [-130, -640, 260, 640];
const truck = `<rect x="-112" y="-618" width="236" height="610" rx="14" fill="#0005"/><rect x="-84" y="-632" width="168" height="112" rx="20" fill="#dfe3e8" stroke="#12161d" stroke-width="2"/><rect x="-70" y="-618" width="140" height="34" rx="9" fill="#26303f"/>
    <rect x="-118" y="-512" width="236" height="386" rx="7" fill="#eef0f3" stroke="#12161d" stroke-width="2.400"/>${[0, 1, 2, 3, 4, 5].map((i) => `<path d="M-116 ${-456 + i * 58}H116" stroke="#0002" stroke-width="3"/>`).join("")}<rect x="-118" y="-346" width="236" height="60" fill="#3f6fa8"/><text x="0" y="-305" style="font:700 34px Archivo,sans-serif;fill:#fff;text-anchor:middle">CATERING</text>
    <rect x="-92" y="-128" width="184" height="122" rx="4" fill="#8b949e" stroke="#12161d" stroke-width="2"/>${[0, 1, 2, 3, 4].map((i) => `<path d="M-90 ${-108 + i * 22}H90" stroke="#0003" stroke-width="2"/>`).join("")}<path d="M-88 -126V-8M88 -126V-8" stroke="#e3b53c" stroke-width="7"/>`;
// the tug that pushes it back, its bar on the nose wheel; it drives off to the side once the aircraft has stopped
const PUSHER = [-250, -80, 290, 160];
const pusher = `<path d="M-60 0H1" stroke="#12161d" stroke-width="10"/><path d="M-60 0H1" stroke="#d9b23c" stroke-width="7"/><rect x="-232" y="-56" width="182" height="118" rx="14" fill="#0005"/><rect x="-236" y="-60" width="182" height="120" rx="13" fill="#e3b53c" stroke="#12161d" stroke-width="2"/><rect x="-226" y="-68" width="40" height="13" rx="5" fill="#23262d"/><rect x="-104" y="-68" width="40" height="13" rx="5" fill="#23262d"/><rect x="-226" y="55" width="40" height="13" rx="5" fill="#23262d"/><rect x="-104" y="55" width="40" height="13" rx="5" fill="#23262d"/><rect x="-178" y="-46" width="66" height="92" rx="8" fill="#26303f" stroke="#12161d" stroke-width="1.500"/><rect x="-170" y="-38" width="50" height="76" rx="5" fill="#dfe5ea"/><circle cx="-145" r="7" fill="#f0a65a" stroke="#12161d"/><path d="M-226 -40V40M-214 -40V40" stroke="#0004" stroke-width="3"/><path d="M-96 -44V44M-82 -44V44" stroke="#0003" stroke-width="3"/>`;
export function tugAt(c, S, L, px, seen) {
  const x = L.bounds.x0 + (L.built || L.suites ? 14 : L.kin ? 16 : 48),
    off = S.pushing ? 0 : Math.max(0, (S.still || 0) - 40),
    y = L.W / 2 - off * 60;
  if (y < -700 || !seen(x - 120)) return;
  const img = picture(`pusher|${px}`, () => pusher, PUSHER, px);
  if (img) {
    c.save();
    c.translate(x - off * 22, y);
    c.rotate(Math.min(0.5, off * 0.12));
    put(c, img, PUSHER);
    c.restore();
  }
}
// what the last flight left on the seats
const LITTER = [
  '<circle cx="-4" cy="2" r="5" fill="#fff" stroke="#9a958a"/><circle cx="-4" cy="2" r="3" fill="#cdbb9a"/>',
  '<rect x="-9" y="-7" width="17" height="13" rx="1" fill="#f5f1e6" stroke="#8d959e" transform="rotate(18)"/><path d="M-5 -2H4M-5 1H2" stroke="#8d959e" transform="rotate(18)"/>',
  '<path d="M-7 -5L6 -7L8 4L-4 6Z" fill="#d8574a" stroke="#0004"/><path d="M-3 -2L4 -3" stroke="#fff" stroke-opacity=".6"/>',
  '<path d="M-14 -13Q0 -18 13 -11Q17 2 12 13Q-2 17 -14 11Q-10 0 -14 -13Z" fill="#3a5a94" stroke="#0004"/><path d="M-8 -8Q2 -2 8 8" stroke="#fff" stroke-opacity=".2" fill="none"/>',
];
export const leftOf = (S) => S.turn?.litter || (S.stage == "empty" && S.mess) || NOTHING;
const NOTHING = [];
export function litter(c, S, L, px) {
  const many = {};
  for (const id of leftOf(S)) {
    const s = L.byId[id];
    if (!s) continue;
    const nth = (many[id] = (many[id] || 0) + 1) - 1,
      i = Math.floor(Math.abs(s.row * 7 + s.y + nth * 3)) % LITTER.length,
      img = picture(`litter ${i}|${px}`, () => LITTER[i], [-20, -20, 40, 40], px);
    if (img) {
      c.save();
      c.translate(s.x - 2 - [0, 22, 8, 30][nth % 4], s.y + [0, 9, -12, -7][nth % 4]);
      c.rotate(s.row + nth * 2);
      put(c, img, [-20, -20, 40, 40]);
      c.restore();
    }
  }
}
export function truckAt(c, S, L, px, seen) {
  const t = S.turn.truck;
  if (t) {
    const x = L.doors.find((d) => d.id == t.door).x;
    if (seen(x) || seen(x - 130) || seen(x + 130)) {
      const img = picture(`truck|${px}`, () => truck, TRUCK, px);
      if (img) {
        c.save();
        c.translate(x, -12 - t.y);
        put(c, img, TRUCK);
        c.restore();
      }
    }
  }
}
export function helpers(c, S, t, px, close, seen) {
  for (const p of S.turn.staff) {
    if (!seen(p.x)) continue;
    if (p.item == "trolley") {
      const img = picture(`cart full|${px}`, () => trolley("meal"), CART, px);
      if (img) {
        c.save();
        c.translate(p.x, p.y);
        c.rotate((p.rot * Math.PI) / 180);
        c.translate(48, 0);
        put(c, img, CART);
        c.restore();
      }
    }
    person(c, p, t, px, close);
  }
}
export function luggage(c, p, px) {
  if (p.wheel && p.st != "roam") return;
  const fetches = p.st == "roam" && !p.path.length && /overhead bin/.test(p.act);
  if (!fetches && (!p.bag || (p.bin === null && p.st == "stow"))) return;
  const at = fetches || atBin(p),
    carried = p.st == "in" || (p.st == "stow" && p.path.length) || p.st == "off" || (p.st == "stand" && !p.path.length && p.left <= 0);
  if (!at && !carried) return;
  const n = +p.id.slice(1) % BINS.length,
    img = picture(`case ${n}|${px}`, () => cabinBag(BINS[n]), CASE, px);
  c.save();
  c.translate(p.x, p.y);
  if (at) {
    if (p.rot != 90) c.scale(1, -1);
    c.translate(0, 34);
    const bin = picture(`bin|${px}`, () => openBin, BIN, px);
    if (bin) put(c, bin, BIN);
    c.translate(0, Math.min(1, Math.max(0, 1 - p.left / 12)) * (p.st == "stow" ? 14 : -14) + (p.st == "stow" ? 8 : 22));
    if (fetches) return c.restore();
  } else {
    c.rotate((p.rot * Math.PI) / 180);
    c.translate(-27, 10);
  }
  if (img) put(c, img, CASE);
  c.restore();
}
const CART = [-42, -24, 84, 48];
const can = (x, y, f) =>
  `<circle cx="${x}" cy="${y}" r="3.700" fill="#dfe5ea" stroke="#6d7781" stroke-width=".7"/><circle cx="${x}" cy="${y}" r="2.500" fill="${f}"/>`;
const cupOf = (x, y, f) =>
  `<circle cx="${x}" cy="${y}" r="3.600" fill="#fff" stroke="#9a958a" stroke-width=".7"/><circle cx="${x}" cy="${y}" r="2.500" fill="${f}"/>`;
function trolley(kind) {
  const top =
    kind == "collect"
      ? `<rect x="-26" y="-12" width="34" height="24" rx="5" fill="#20242b" stroke="#4b535f"/><path d="M-20 -5Q-10 2 -16 8M-6 -8Q2 0 -4 8" fill="none" stroke="#4b535f" stroke-width="1.4"/>${cupOf(16, -6, "#e9e2cf")}${cupOf(24, -2, "#e9e2cf")}${cupOf(18, 6, "#e9e2cf")}`
      : kind == "tea"
        ? `<circle cx="-22" cy="0" r="8" class="cv-steel"/><circle cx="-22" cy="0" r="2.500" class="cv-well"/><circle cx="-3" cy="0" r="8" class="cv-steel"/><circle cx="-3" cy="0" r="2.500" class="cv-well"/>${[0, 1, 2, 3, 4, 5].map((i) => cupOf(14 + (i % 3) * 8, i < 3 ? -5 : 5, "#5a3a22")).join("")}`
        : kind == "duty"
          ? [
              ["#c96f8e", -24],
              ["#c79f1c", -10],
              ["#4b8fd0", 4],
              ["#8a4b3a", 18],
            ]
              .map(
                ([f, x]) =>
                  `<rect x="${x}" y="-9" width="10" height="18" rx="1.500" fill="${f}" stroke="#0004"/><path d="M${x + 5} -9V9" stroke="#fff" stroke-opacity=".5"/>`,
              )
              .join("")
          : `${[0, 1, 2, 3, 4, 5].map((i) => can(-26 + (i % 3) * 8.5, i < 3 ? -5 : 5, ["#d8574a", "#e08a2e", "#4b8fd0", "#5fae7b", "#d8574a", "#f4d774"][i])).join("")}<rect x="0" y="-10" width="8" height="20" rx="3" fill="#2f5d50" stroke="#0005"/>${kind == "meal" ? [0, 1, 2].map((i) => `<rect x="${12 + i * 2}" y="${-9 + i * 1.5}" width="18" height="15" rx="2" fill="#f7f5ef" stroke="#9a958a" stroke-width=".7"/>`).join("") + '<circle cx="24" cy="2" r="5" fill="#a5603a"/>' : [0, 1, 2, 3, 4, 5].map((i) => `<circle cx="${14 + (i % 3) * 8}" cy="${i < 3 ? -5 : 5}" r="3.400" class="cv-glassware"/>`).join("")}`;
  return `<rect x="-40" y="-21" width="80" height="42" rx="6" class="cv-under"/><rect x="-37" y="-18" width="74" height="36" rx="4" class="cv-steel"/><rect x="-32" y="-14" width="64" height="28" rx="3" fill="#aeb7c0" stroke="#6d7781" stroke-width=".8"/>${top}<path d="M-35 -10V10M35 -10V10" stroke="#3c444f" stroke-width="2.600" stroke-linecap="round"/>`;
}
export const DOORWAY = [-62, -14, 124, 150];
export const BRIDGE = `<rect x="-52" y="12" width="104" height="124" rx="4" fill="#0005"/><rect x="-48" y="10" width="96" height="126" rx="3" fill="#7d8590" stroke="#12161d"/><rect x="-40" y="10" width="80" height="126" fill="#5b636f"/>${[26, 44, 62, 80, 98, 116].map((y) => `<path d="M-48 ${y}H48" stroke="#0003" stroke-width="2"/>`).join("")}<path d="M-40 10V136M40 10V136" stroke="#aab2bd" stroke-width="2.500"/><rect x="-54" y="6" width="108" height="14" rx="6" fill="#1c1f25"/>`;
export const STAIRS = `<rect x="-46" y="12" width="92" height="124" rx="4" fill="#0005"/><rect x="-42" y="12" width="84" height="124" rx="3" class="cv-steps"/>${[24, 38, 52, 66, 80, 94, 108, 122].map((y) => `<path class="cv-tread" d="M-36 ${y}H36"/>`).join("")}<path class="cv-rail" d="M-39 12V136M39 12V136"/>`;
export const armful = (q, p) => {
  if (q && q.arms_ != p) Object.defineProperty(q, "arms_", { value: p, writable: true, configurable: true, enumerable: false });
};
// what stands out on the worktops: trays before a meal, glasses and bottles before drinks, something to help yourself to in the night
const TOPS = {
  trays:
    [0, 1, 2]
      .map(
        (i) =>
          `<rect x="${-9 + i * 1.2}" y="${-10 + i * 1.2}" width="17" height="20" rx="2" fill="${["#aeb6bf", "#bcc4cc", "#cbd2d9"][i]}" stroke="#0004" stroke-width=".7"/>`,
      )
      .join("") + '<rect x="-3" y="-4" width="7" height="6" rx="1" fill="#e08a3c"/><circle cx="5" cy="6" r="2.400" fill="#fff"/>',
  bread:
    '<rect x="-9" y="-10" width="18" height="20" rx="5" fill="#a9793f" stroke="#0005"/><path d="M-8 -5H8M-8 0H8M-8 5H8" stroke="#8a5f2e" stroke-width="1"/><ellipse cx="-3" cy="-4" rx="3.800" ry="3" fill="#dcae6b"/><ellipse cx="3" cy="1" rx="3.800" ry="3" fill="#d2a05a"/><ellipse cx="-2" cy="5" rx="3.800" ry="3" fill="#e0b675"/>',
  pots: '<circle cy="-5" r="5.500" fill="#c9d0d7" stroke="#0006"/><circle cy="-5" r="2" fill="#59616d"/><path d="M5 -5h5" stroke="#c9d0d7" stroke-width="2.500"/><circle cy="7" r="5.500" fill="#dfe5ea" stroke="#0006"/><circle cy="7" r="2" fill="#7a4a2b"/><path d="M5 7h5" stroke="#dfe5ea" stroke-width="2.500"/>',
  bottles:
    '<circle cx="-4" cy="-7" r="3.600" fill="#3f7d53" stroke="#0005"/><circle cx="4" cy="-6" r="3.600" fill="#7c2f34" stroke="#0005"/><circle cx="-3" cy="2" r="3.600" fill="#e6c25a" stroke="#0005"/><circle cx="5" cy="3" r="3.600" fill="#9fd0ea" stroke="#0005"/><circle cx="-4" cy="-7" r="1.200" fill="#fff8"/><circle cx="4" cy="-6" r="1.200" fill="#fff8"/><circle cx="0" cy="10" r="3" fill="#e4f0f8" stroke="#8b949d" stroke-width=".7"/>',
  snacks:
    '<rect x="-9" y="-11" width="18" height="22" rx="4" fill="#b98a4e" stroke="#0005"/><rect x="-7" y="-9" width="6" height="8" rx="1" fill="#d8574a"/><rect x="1" y="-8" width="6" height="7" rx="1" fill="#4b9be0"/><circle cx="-3" cy="4" r="3.200" fill="#7fb05a"/><circle cx="4" cy="5" r="3.200" fill="#e0913c"/>',
  water:
    '<circle cx="-3" cy="-6" r="4.200" fill="#9fd0ea" stroke="#0005"/><circle cx="-3" cy="-6" r="1.500" fill="#2f66a8"/><circle cx="4" cy="1" r="3" fill="#fff" stroke="#8b949d" stroke-width=".8"/><circle cx="-2" cy="5" r="3" fill="#fff" stroke="#8b949d" stroke-width=".8"/>',
  cloth:
    '<rect x="-7" y="-9" width="14" height="17" rx="2" fill="#dfe5ea" stroke="#0003" transform="rotate(12)"/><path d="M-6 -3L7 0M-6 2L6 5" stroke="#8fb4d6" stroke-width="1.500"/>',
};
function tops(S) {
  const k = S.svc?.k || S.fine?.k || "";
  if (/meal|snack|dinner|brunch|shop/.test(k)) return ["trays", "bread", "trays", "water", "trays", "bottles"];
  if (/collect|clear/.test(k)) return ["trays", "cloth", "", "trays", "", "cloth"];
  if (k == "tea") return ["pots", "water", "pots", "bread", "pots", "cloth"];
  if (/drinks|after/.test(k)) return ["bottles", "water", "bottles", "bread", "bottles", "water"];
  if (S.hush && !S.wake) return ["snacks", "water", "", "snacks", "water", ""];
  if (["waiting", "boarding"].includes(S.stage)) return ["trays", "", "bottles", "trays", "", "water"];
  if (S.secure || (["ready", "taxi", "takeoff", "taxiin", "climb"].includes(S.stage) && !S.free)) return [];
  return ["water", "", "pots", "", "cloth", "bottles"];
}
export function worktops(c, S, L, px, seen) {
  // (the front of each worktop that is open to the space by a door)
  const all = (L.tops ||= (L.galleys || (L.boxes || []).filter((b) => b[0] == "gal").map((b) => b.at)).flatMap((g, n) => {
    const [x, y, w, h] = g,
      f = Math.min(13, w * 0.16) + 11,
      k = Math.max(1, Math.floor((h - 10) / 40));
    return Array.from({ length: k }, (_, i) => ({
      x: g.open == 180 ? x + w - f : x + f,
      y: y + 5 + ((h - 10) * (i + 0.5)) / k,
      turn: g.open == 180,
      i: i + n * 2,
    }));
  }));
  const list = tops(S);
  if (!list.length) return;
  for (const o of all) {
    const k = list[o.i % list.length];
    if (!k || !seen(o.x)) continue;
    const img = picture(`top ${k}|${px}`, () => TOPS[k], [-14, -14, 28, 28], px);
    if (img) {
      c.save();
      c.translate(o.x, o.y);
      if (o.turn) c.rotate(Math.PI);
      put(c, img, [-14, -14, 28, 28]);
      c.restore();
    }
  }
}
// a trolley in the aisle
export function pushed(c, L, k, px) {
  const kind = k.k.startsWith("collect") ? "collect" : ["tea", "duty", "meal"].includes(k.k) ? k.k : "drinks",
    img = picture(`cart ${kind}|${px}`, () => trolley(kind), CART, px);
  c.save();
  c.translate(k.x, L.ay(k.a, k.x));
  if (img) put(c, img, CART);
  c.restore();
}
