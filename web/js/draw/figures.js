// The people: how each of them sits, stands or moves, and drawing them
import { FIGURES } from "./art.js";
import { babySeat, grow, heldChild, heldLook, lapBaby, lapLook, lookOf, stage, topOf } from "../children.js";
import { insist, kept, picture, put, TAU } from "./pictures.js";

// (no screens in the seats or in anybody's hands on a flight of that time)
export let era = false;
export const setEra = (on) => {
  era = on;
};
const PLACE = [-46, -46, 112, 92];
const SEATED = {
  read: "book",
  phone: "scroll",
  film: "handfilm",
  music: "music",
  window: "window",
  sleep: "sleep",
  talk: "talk",
  mag: "magazine",
  laptop: "laptop",
  puzzle: "crossword",
  rest: "rest",
  eat: "eat",
  drink: "drink",
  scared: "grip",
  cry: "grip",
  smoke: "yawn",
  podcast: "podcast",
  pictures: "pictures",
  game: "mobile",
  sudoku: "sudoku",
  journal: "journal",
  study: "notes",
  plan: "tablet",
  papers: "papers",
  ownfood: "lunchbox",
  shoes: "shoes",
  cream: "cream",
  stretch: "stretch",
  watch: "watch",
  rummage: "rummage",
  brushhair: "brushhair",
  makeup: "makeup",
  ears: "ears",
  wipe: "crumbs",
  yawn: "yawn",
  readaloud: "readaloud",
  toycar: "toycar",
  stickers: "stickers",
  giggle: "giggle",
  bed: "crumbs",
  queasy: "rest",
  sick: "rest",
};
const CREW = { serve: "offer", galley: "prepare", demo: "demo" };
// at an overhead bin with a bag, on the way in or out
export const atBin = (p) => p.bag && !p.path.length && (p.st == "stow" || (p.st == "stand" && p.left > 0));
// what one of the crew has in their hands, on the way to somebody or beside them: tablecloths, plates of food, glasses, or what was finished with
const carried = (p) =>
  !p.crew || p.cart || p.item != "serve"
    ? ""
    : /hot towel/.test(p.act)
      ? "towels"
      : /activity pack/.test(p.act)
        ? "packs"
        : /tablecloths|^Laying the table/.test(p.act)
          ? "linen"
          : /^(Clearing away|Taking the finished)/.test(p.act)
            ? "empty"
            : /^(Bringing drinks|Bringing coffee|Coming round with welcome|Offering .* welcome)/.test(p.act)
              ? "glasses"
              : /^(Bringing the|Serving )/.test(p.act)
                ? "plates"
                : "";
const PLATE = (y, f) => `<circle cx="29" cy="${y}" r="7.200" class="cv-plate"/>${f}`;
const FOOD = (y) => `<circle cx="28" cy="${y - 1}" r="2.700" fill="#c98a4b"/><circle cx="31" cy="${y + 1.5}" r="2" fill="#7fa65a"/>`;
// what is in front of whoever is at work in a galley: an open oven with the trays in it, a trolley being filled, or a row of glasses
const AT_WORK = {
  oven: '<rect x="20" y="-19" width="26" height="38" rx="3" fill="#20252d" stroke="#0008"/><rect x="23" y="-16" width="20" height="32" rx="2" fill="#ff9c3f" opacity=".38"/><path d="M24 -10H42M24 -2H42M24 6H42M24 13H42" stroke="#d8dde3" stroke-width="3.500"/><rect x="13" y="-19" width="7" height="38" rx="2" fill="#aab2bd" stroke="#0005"/>',
  trolley:
    '<rect x="20" y="-17" width="30" height="34" rx="4" fill="#c3cad2" stroke="#0007"/><rect x="24" y="-13" width="22" height="26" rx="2" fill="#7f8893"/><path d="M26 -8H44M26 -1H44M26 6H44" stroke="#eef1f4" stroke-width="4"/>',
  glasses:
    '<rect x="20" y="-20" width="20" height="40" rx="2" fill="#cfd5dc" stroke="#0004"/>' +
    [-14, -5, 4, 13].flatMap((y) => [26, 34].map((x) => `<circle cx="${x}" cy="${y}" r="3.500" class="cv-glassful"/>`)).join(""),
};
const HOLDS = {
  towels: `<rect x="18" y="-14" width="19" height="28" rx="3" fill="#cfd5dc" stroke="#0005"/>${[-10, -4.5, 1, 6.5].map((y) => `<rect x="21" y="${y}" width="13" height="4.600" rx="2.300" fill="#fff" stroke="#0003" stroke-width=".7"/>`).join("")}`,
  packs:
    '<rect x="20" y="-12" width="15" height="20" rx="1.500" fill="#f2b632" stroke="#0005" transform="rotate(8 27 0)"/><rect x="22" y="-9" width="15" height="20" rx="1.500" fill="#3f8fc4" stroke="#0005"/><circle cx="29.500" cy="0" r="3.600" fill="#fff" opacity=".85"/>',
  linen: '<rect x="19" y="-13" width="17" height="26" rx="2" fill="#fbfaf6" stroke="#0004"/><path d="M27.500 -13V13M19 0H36" stroke="#0002"/>',
  plates: PLATE(-8, FOOD(-8)) + PLATE(8, FOOD(8)),
  empty:
    '<rect x="18" y="-14" width="20" height="28" rx="3" fill="#aab2bd" stroke="#0005"/>' +
    PLATE(-5, "") +
    '<circle cx="31" cy="9" r="3.200" class="cv-glassful"/>',
  glasses: `<rect x="18" y="-14" width="19" height="28" rx="3" fill="#cfd5dc" stroke="#0005"/>${[
    [23, -8],
    [32, -6],
    [24, 2],
    [32, 8],
  ]
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.400" class="cv-glassful"/>`)
    .join("")}`,
};
const LAID =
  '<rect x="23" y="-19" width="21" height="38" rx="1.500" fill="#fbfaf6"/><path d="M31 -13V-6M34 -13V-6M31 6V13M35 6V13" stroke="#9aa3ad" stroke-width="1.500" stroke-linecap="round"/><rect x="24" y="-3.500" width="4" height="7" rx="1" fill="#d9d2c3"/><circle cx="39.500" cy="-13" r="3" class="cv-glassful"/>';
const working = (p) =>
  !p.crew || p.cart || p.path?.length || p.item != "galley"
    ? ""
    : /oven/.test(p.act)
      ? "oven"
      : /oading the trolley|trolley ready/.test(p.act)
        ? "trolley"
        : /^(Filling the jugs|Pouring|Getting the glasses)/.test(p.act)
          ? "glasses"
          : "";
function pose(p) {
  if (p.crew) {
    if (p.pilot)
      return p.item != "sit" ? ["stand", p.path.length ? "walk" : "stand"] : ["seat", p.place === 2 || p.place === 3 ? "belted" : "controls"];
    if (p.item == "sit") return ["seat", /^(Eating|Having a proper)/.test(p.act) ? "eat" : p.act.includes("tea") ? "sip" : "belted"];
    if (p.item == "clean") return ["stand", "wipedown"];
    if (p.item == "vacuum") return ["stand", "hoover"];
    if (carried(p)) return ["stand", "offer"];
    if (p.path.length) return ["stand", /Checking belts|Walking|Collecting the last/.test(p.act) ? "check" : /water/.test(p.act) ? "offer" : "walk"];
    if (p.cart)
      return [
        "stand",
        p.act.startsWith("Collecting") ? "gather" : p.act.startsWith("Taking") ? "walk" : p.act.startsWith("Tea") ? "coffee" : "offer",
      ];
    if (/Welcom|goodbye/.test(p.act)) return ["stand", "greet"];
    if (/oven|trolley ready|Loading the trolley/.test(p.act) && !p.cart) return ["stand", "stock"];
    if (/^(Filling|Pouring|Getting the glasses)/.test(p.act)) return ["stand", "pour"];
    if (/^(Counting|Checking the list|Filling in)/.test(p.act)) return ["stand", "list"];
    if (/^(Carrying|Lifting)/.test(p.act)) return ["stand", "crate"];
    if (/^(Wiping|Tidying the galley)/.test(p.act)) return ["stand", "tidyup"];
    if (/coffee|Making/.test(p.act)) return ["stand", "tea"];
    if (/Checking|Helping/.test(p.act)) return ["stand", "check"];
    if (/asked|wants|Looking after/.test(p.act)) return ["stand", "talk"];
    return ["stand", CREW[p.item] || (p.item == "galley" ? "work" : "none")];
  }
  if (p.chair != null && p.up == 3) return ["seat", { smoke: "yawn", drink: "drink", mag: "magazine" }[p.k] || "talk"];
  if (p.st == "roam" && !p.path.length)
    return ["stand", /overhead bin/.test(p.act) ? "stow" : /talk|water/.test(p.act) ? "talk" : "stretch", p.rot == 90 ? 1 : -1];
  if (p.wheel && ["in", "off"].includes(p.st)) return ["seat", "none"];
  if (p.st == "led") return ["stand", p.going ? "walk" : "none"];
  if (p.st != "seat") return atBin(p) ? ["stand", "stow", p.rot == 90 ? 1 : -1] : ["stand", p.path.length ? "walk" : "none"];
  if (p.sick) return ["seat", "sick"];
  if (p.child && p.age < 9 && p.k == "read") return ["seat", "draw"];
  if (p.k == "eat" && p.have?.k == "snack") return ["seat", "snack"];
  if (p.k == "eat" && p.sleepy > 0.6) return ["seat", "eatgreens"];
  if (p.k == "drink" && p.have?.k == "tea") return ["seat", "sip"];
  if (p.k == "phone" && p.sleepy > 0.5) return ["seat", "message"];
  if (p.k == "window") return ["seat", "window", p.side > 0 ? -1 : 1];
  return ["seat", era && p.k == "film" ? "music" : SEATED[p.k] || "belted"];
}
const TABLED = ["laptop", "crossword", "sudoku", "journal", "papers", "stickers", "draw", "eat", "eatgreens", "snack"];
const TABLE =
  '<rect x="20" y="-21.500" width="27" height="43" rx="4" class="cv-under"/><rect x="22" y="-20" width="23" height="40" rx="3" class="cv-table"/><path class="cv-joint" d="M24 0H43"/>';
const VEST = '<path d="M-9 -13H8M-9 13H8" stroke="#eef58a" stroke-width="4.500" stroke-linecap="round" fill="none"/>';
const HAT = '<circle cx="-1" r="11" fill="#f4f1ea" stroke="#0003"/><path d="M8 -7Q15 0 8 7Z" fill="#f4f1ea" stroke="#0003"/>';
const SCARF = (p) =>
  `${p.batik ? '<path d="M-9 -15q3 3 0 6M-3 -18q3 3 0 6M-10 9q3 3 0 6M-3 12q3 3 0 6M-13 -4q3 4 0 8" stroke="#f3e2b0" stroke-opacity=".75" stroke-width="1.800" fill="none" stroke-linecap="round"/>' : ""}${p.trim ? `<path d="M-11 -17H4M-11 17H4" stroke="${p.trim}" stroke-width="1.800" stroke-linecap="round"/>` : ""}<path d="M2 -14.500L12.500 -9L6 -4H13L16.500 0L13 4H6L12.500 9L2 14.500L-1 10V-10Z" fill="${p.scarf || "#c9463d"}" stroke="#0004" stroke-width=".7"/>`;
// amount is how far through its little movement it is: 0 to 1, or from one foot ahead to the other, -1 to 1, for whoever walks
function figure(p, amount) {
  const [k, item, h = 0] = pose(p),
    f = FIGURES[`${k}.${item}.${h}.0`] || FIGURES[`${k}.${item}.0.0`] || FIGURES[`${k}.none.0.0`],
    tray = k == "seat" && (!p.crew || item == "eat") && (TABLED.includes(item) || ((p.have || p.tray) && item != "sleep")),
    kid = stage(p);
  if (kid == 1 && k == "seat") return babySeat(p, amount);
  const table = `${tray ? TABLE + (p.laid ? (p.have ? LAID.slice(0, LAID.indexOf("<path")) : LAID) : "") : ""}${tray && p.have && !TABLED.includes(item) ? `<circle cx="36" cy="-11" r="4" class="cv-glassful"/>${p.have.k == "meal" ? '<circle cx="33" cy="6" r="8" class="cv-plate"/>' : ""}` : ""}`;
  let s = kid ? grow(p, k == "seat", f.legs, table, f.top) : f.legs + table + f.top;
  s = s
    .replace(/\{([-\d.]+)\}/g, (_, n) => +(n * amount).toFixed(2))
    .replaceAll("#T", topOf(p))
    .replaceAll("#H", p.hair)
    .replaceAll("#S", p.skin)
    .replace("[long]", p.long ? `<ellipse cx="-4" rx="10.500" ry="11.500" fill="${p.hair}"/>` : "");
  // (something over the eyes, and a pillow round the neck)
  if (item == "sleep" && p.neck)
    s = s.replace(
      '<g transform="translate(-7 0) rotate(0)">',
      '<path d="M-1 -15.500Q-25 -15 -25 0Q-25 15 -1 15.500" fill="none" stroke="#56657d" stroke-width="7.500" stroke-linecap="round"/><path d="M-1 -15.500Q-25 -15 -25 0Q-25 15 -1 15.500" fill="none" stroke="#7485a0" stroke-width="3" stroke-linecap="round"/>$&',
    );
  if (item == "sleep" && p.mask)
    s = s.replace(
      /<path class="cv-lids"[^>]*\/>/,
      '<path d="M1.500 -10.300V10.300" stroke="#1d2330" stroke-width="1.400"/><rect x="1.800" y="-7.600" width="5.600" height="15.200" rx="2.700" fill="#28303f" stroke="#0006" stroke-width=".7"/>',
    );
  if (!p.crew && k == "seat" && /hot towel/.test(p.act))
    s +=
      '<rect x="19" y="-7" width="11" height="14" rx="3" fill="#fff" stroke="#0003" stroke-width=".8"/><path d="M22 -4V4M26 -4V4" stroke="#0001"/>';
  if (carried(p)) s += HOLDS[carried(p)];
  if (p.k == "sick" || p.bagged)
    s +=
      '<path d="M9 -8L25 -10Q28 0 25 10L9 8Q6 0 9 -8Z" fill="#f4f1ea" stroke="#8d959e" stroke-width="1"/><path d="M10 -6Q13 0 10 6" stroke="#8d959e" stroke-width="1.200" fill="none"/><path d="M18 -7V7" stroke="#4b7fb5" stroke-width="2"/>';
  if (working(p)) s = AT_WORK[working(p)] + s;
  if (p.vest) s = s.replace(/(<ellipse[^>]*class="cv-round"\/>)/, `$1${VEST}`) + HAT;
  else if (p.crew && !p.pilot) s = s.replace(/(<ellipse[^>]*class="cv-round"\/>)/, (m) => m + SCARF(p));
  return s;
}
// How somebody moves: the feet in an even stride; those at work without a break; and in a seat a movement of about a second now and then,
// each with a time of their own. In steps fine enough to look smooth, and few enough to keep a picture of each
const BUSY = ["eat", "drink", "game", "laptop", "draw", "toycar", "stickers", "puzzle", "sudoku", "journal", "brushhair", "makeup"];
function motion(p, t, n, close) {
  if (p.path.length && facing(p, t).walks > t) return Math.round(Math.sin((t / 880 + n * 0.37) * TAU) * 4) / 4;
  if (!close || p.k == "sleep") return 0;
  // (at any time about a third of those in their seats are fidgeting; the rest sit still for a while)
  if (!p.crew && (Math.floor(t / 24000 + n * 0.618) + n) % 3) return 0;
  const long = p.crew ? 1300 : BUSY.includes(p.k) ? 2100 + (n % 5) * 260 : 3400 + (n % 7) * 620,
    u = ((t + n * 977) % long) / (p.crew ? 1300 : 1050);
  return u < 1 ? Math.round(Math.sin(u * Math.PI) ** 2 * 4) / 4 : 0;
}
// Which way somebody faces as they are drawn, turning there rather than at once; and since when they have been in their seat
const turns = new WeakMap();
export const SETTLE = 450;
export function facing(p, t) {
  let r = turns.get(p);
  if (!r) turns.set(p, (r = { rot: p.rot, t, st: p.st, since: -1e9, x: p.x, y: p.y, walks: 0 }));
  if (r.st != p.st) {
    if (p.st == "seat") r.since = t;
    r.st = p.st;
  }
  if (Math.abs(p.x - r.x) + Math.abs(p.y - r.y) > 0.4) {
    r.x = p.x;
    r.y = p.y;
    r.walks = t + 220;
  }
  const off = ((((p.rot - r.rot) % 360) + 540) % 360) - 180;
  r.rot = Math.abs(off) < 0.5 ? p.rot : r.rot + off * (1 - Math.exp(-Math.min(100, t - r.t) / 95));
  r.t = t;
  return r;
}
export function face(p, t, px, close) {
  const n = p.crew ? p.id?.charCodeAt(2) || 3 : +p.id.slice(1),
    amount = motion(p, t, n, close),
    at = pose(p),
    look = [
      at.join(),
      p.top,
      p.hair,
      p.skin,
      p.long,
      lookOf(p),
      p.vest,
      p.crew ? p.scarf || 1 : 0,
      p.have ? (p.have.k == "meal" ? 2 : 1) : 0,
      (p.tray ? 1 : 0) + (p.laid ? 2 : 0),
      carried(p),
      working(p),
      p.k == "sick" || p.bagged ? "bag" : "",
      p.k == "sleep" ? (p.mask ? "m" : "") + (p.neck ? "n" : "") : !p.crew && /hot towel/.test(p.act) ? "t" : "",
    ].join("|"),
    key = `${look}|${amount}|${px}`;
  // (one who is moving, in between two pictures: the last there was of them, rather than another size)
  const last = p.last && p.last != key && kept.get(p.last)?.img,
    near = last?.width && p.last.endsWith(`|${px}`) && globalThis.native?.left <= 0 && !kept.has(key);
  const img = near ? ((native.short = true), last) : picture(key, () => figure(p, amount), PLACE, px) || last;
  if (img && kept.get(key)?.img) Object.defineProperty(p, "last", { value: key, writable: true, configurable: true, enumerable: false });
  return { img, at };
}
export const inView = (p, t, px, close) => insist(() => face(p, t, px, close));
export function person(
  c,
  p,
  t,
  px,
  close,
  { img, at } = inView(p, t, px, close),
  rot = p.crew && !p.name ? p.rot : facing(p, t).rot,
  tilt = p.tilt || 0,
) {
  c.save();
  c.translate(p.x + (at[0] == "seat" && !p.crew ? -3 + tilt * 7 : 0), p.y);
  c.rotate((rot * Math.PI) / 180);
  c.scale(0.9, 0.9);
  if (img) put(c, img, PLACE);
  else {
    c.fillStyle = p.top;
    c.beginPath();
    c.ellipse(-8, 0, 12, 21, 0, 0, TAU);
    c.fill();
    c.fillStyle = p.hair;
    c.beginPath();
    c.arc(-6, 0, 10, 0, TAU);
    c.fill();
  }
  const held = p.st && p.st != "seat" && !p.crew && p.arms_;
  if (held && close) {
    const img = picture(`${heldLook(held)}|${px}`, () => heldChild(held), PLACE, px);
    if (img) put(c, img, PLACE);
  }
  if (p.lap && p.lap.cot != "in" && close) {
    const img = picture(`${lapLook(p)}|${px}`, () => lapBaby(p), PLACE, px);
    if (img) put(c, img, PLACE);
  }
  c.restore();
}
// the wheelchair somebody is brought on board or fetched in
const CHAIR = [-34, -30, 68, 60];
const chair = `<rect x="-22" y="-20" width="38" height="42" rx="6" fill="#0005"/><rect x="-24" y="-26" width="34" height="6" rx="3" fill="#23262d" stroke="#12161d"/><rect x="-24" y="20" width="34" height="6" rx="3" fill="#23262d" stroke="#12161d"/><rect x="-20" y="-19" width="34" height="38" rx="5" fill="#2f6f78" stroke="#12161d" stroke-width="1.4"/><rect x="-24" y="-18" width="7" height="36" rx="3" fill="#3c444f" stroke="#12161d"/><path d="M-24 -14H-31M-24 14H-31" stroke="#aab2bd" stroke-width="3" stroke-linecap="round"/><path d="M14 -12H24M14 12H24" stroke="#aab2bd" stroke-width="3"/><rect x="20" y="-15" width="8" height="12" rx="2" fill="#4b545f" stroke="#12161d"/><rect x="20" y="3" width="8" height="12" rx="2" fill="#4b545f" stroke="#12161d"/>`;
export function wheels(c, p, t, px) {
  if (!p.wheel || !["in", "off"].includes(p.st)) return;
  const img = picture(`wheelchair|${px}`, () => chair, CHAIR, px);
  if (!img) return;
  c.save();
  c.translate(p.x, p.y);
  c.rotate((facing(p, t).rot * Math.PI) / 180);
  put(c, img, CHAIR);
  c.restore();
}
export function chosen(c, x, y, t) {
  c.strokeStyle = "#f0a65a";
  c.lineWidth = 3.5;
  c.globalAlpha = 0.75 + 0.25 * Math.sin(t / 300);
  c.beginPath();
  c.arc(x, y, 34, 0, TAU);
  c.stroke();
  c.globalAlpha = 1;
}
