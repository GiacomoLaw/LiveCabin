// The drawing: the still parts (web/js/scene.js) and each person and thing (web/js/art.js) are SVG in PilotCentre's style, made into
// pictures once and kept, so that a full aircraft costs little to draw beside the simulator.
import { ABOVE, above } from "./layout.js";
import { curtains } from "./aboard.js";
import { COT, cot, cotLook, babySeat, grow, heldChild, heldLook, lapBaby, lapLook, lookOf, stage, topOf } from "./children.js";
import { FIGURES } from "./art.js";
import { L_, period } from "./cabin.js";
import { compsOf, DOLLY, sides } from "./hold.js";
import { CLOTH, clothOf, crewPan, DEEP, deepSeat, deck747, hold747, inside747, insideUpper, rug, seatBack747, upper747, windows747 } from "./scene747.js";
import { BED, bed, cloth777, deck777, duvet, hold777, inside777, seatBack777, windows777 } from "./scene777.js";
import { blinds } from "./longhaul.js";
import { showing } from "./reel.js";
import { backBuilt, deckBuilt, holdBuilt, insideBuilt, windowsBuilt, clothBuilt } from "./scenefleet.js";
import { deep } from "./sleep.js";
import { clearOut, Still } from "./still.js";
import { dye, cabinScene, holdScene, windows320, wrap, seatBack } from "./scene.js";

const TAU = Math.PI * 2, rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };

// ---------- pictures ----------
// Pictures of people and things together take up no more than this, and go when they have not been shown for longest. The whole aircraft is
// kept only at the size it is being shown.
const STAYS = /^(back |top |crew seat|bed\||duvet\|)/, kept = new Map(), MOST = 34e6, shown = new Set();
let held = 0, tidied = 0;
export const memory = () => ({ pictures: [...kept.values()].filter((x) => x.img && !x.big).length, held: Math.round(held / 1e6), aircraft: [...kept.values()].filter((x) => x.img && x.big).reduce((a, x) => a + (x.img.width * x.img.height * 4) / 1e6, 0), strips: [...shown].map((s) => (s.strips.length * 384 * s.high * 8) / 1e6) });
function tidy() {
  const now = performance.now();
  if (now - tidied < 400) return;
  tidied = now;
  // (what is left over from making them is a great deal, which the browser does not see as such: the app lets the page clear it away)
  if (globalThis.gc && !making && !queue.length && made && now - swept > (made > 25 ? 3500 : now - lately > 2500 ? 8000 : 30000)) { made = 0; swept = now; globalThis.gc({ type: "major", execution: "async" }); }
  for (const [k, x] of kept) if (x.big && x.img && now - x.at > 2500) { x.img.close?.(); kept.delete(k); }
  // (never one that is part of what is on the screen, nor the backs and beds of those lying down: without theirs the seat would come up again)
  const used = new Set(), sizes = new Set(); for (const s of shown) { sizes.add(s.now); for (const m of s.men?.values() || []) used.add(m.f.img); }
  // those of a size nothing is shown at any more
  for (const [k, x] of kept) if (x.img && !x.big && !sizes.has(x.px) && !used.has(x.img) && now - x.at > 4000) { held -= x.size; x.img.close?.(); kept.delete(k); }
  if (held < MOST) return;
  for (const [k, x] of [...kept].filter(([k, x]) => x.img && !x.big && !used.has(x.img) && !STAYS.test(k) && now - x.at > 2000).sort((a, b) => a[1].used - b[1].used)) {
    if (held < MOST * 0.75) break;
    held -= x.size; x.img.close?.(); kept.delete(k);
  }
}
// (somebody who is in view is made at once, however many there are: never a stand-in for them)
let must = false; const SIZES = [2.6, 1.8, 1.4, 1.1, 0.8, 0.55];
let arrived = 0;
// whether some pictures are still being made
const waits = () => making || queue.length || globalThis.native?.short || globalThis.native?.was;
let made = 0, lately = 0, swept = 0, making = 0, clock = 0;
const queue = [];
// a picture by its name; null until it is ready. svg() gives it, box is [x, y, wide, high] and px how fine it is
function picture(key, svg, box, px, first = false) {
  const had = kept.get(key);
  if (had) { had.used = ++clock; had.at = performance.now(); return had.img; }
  tidy();
  // (in the app it is made there and then, natively; a great many at once over a few frames)
  const host = globalThis.native;
  // (beyond that, the same one in another size does until then)
  if (host && !first && host.left-- <= 0) { host.short = true; const like = key.slice(0, key.lastIndexOf("|") + 1); for (const q of SIZES) { const k = q != px && kept.get(like + q); if (k?.img?.width) { k.at = performance.now(); return k.img; } } if (!must) { arrived++; return null; } }
  const slot = { px, img: null, at: performance.now(), size: 0, used: ++clock, box, big: first };
  kept.set(key, slot);
  if (host) { slot.img = host.picture(svg(), box, px, first); arrived++; if (!first) held += slot.size = slot.img.width * slot.img.height * 4; return slot.img; }
  const job = { key, slot, svg, box, px, first };
  first ? queue.unshift(job) : queue.push(job);
  // (those asked for in the same frame are made together)
  if (first) next(); else if (!soon) soon = setTimeout(() => { soon = 0; next(); }, 0);
  return null;
}
// What it takes to make a picture is mostly the document around it, so the small ones are made a dozen at a time, side by side in one
const SHEET = 12;
let soon = 0;
function next() {
  while (making < 4 && queue.length) {
    const one = queue.shift(), jobs = [one];
    if (!one.first) for (let i = 0; i < queue.length && jobs.length < SHEET; ) if (!queue[i].first && queue[i].px == one.px) jobs.push(queue.splice(i, 1)[0]); else i++;
    make(jobs);
  }
}
async function make(jobs) {
  making++;
  const { px, first } = jobs[0], size = jobs.map(({ box: [, , w, h] }) => [Math.ceil(w * px), Math.ceil(h * px)]), high = Math.max(...size.map((x) => x[1])), at = [];
  let wide = 0; for (const [w] of size) { at.push(wide); wide += w + 2; }
  try {
    const i = new Image(), cells = first ? jobs[0].svg() : jobs.map(({ svg, box: [x, y, w, h] }, n) => `<svg x="${at[n]}" y="0" width="${size[n][0]}" height="${size[n][1]}" viewBox="${x} ${y} ${w} ${h}" preserveAspectRatio="none">${svg()}</svg>`).join("");
    i.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(first ? wrap(cells, jobs[0].box, px) : wrap(cells, [0, 0, wide, high], 1));
    await i.decode();
    if (first) jobs[0].slot.img = await createImageBitmap(i);
    else {
      const all = await createImageBitmap(i);
      await Promise.all(jobs.map(async ({ slot }, n) => { slot.img = await createImageBitmap(all, at[n], 0, ...size[n]); held += slot.size = slot.img.width * slot.img.height * 4; }));
      all.close();
    }
    i.src = "";
  } catch { for (const { key, slot } of jobs) if (!slot.img) kept.delete(key); }
  making--; arrived++;
  made += first ? 26 : 1; lately = performance.now();
  next();
}
// (one that was let go of is made again as soon as it is asked for)
const put = (c, img, [x, y, w, h]) => img.width && c.drawImage(img, x, y, w, h);
// how fine: a few steps only, so zooming does not make everything again
const fine = (k, dpr) => { const want = k * dpr; return want <= 0.55 ? 0.55 : want <= 0.8 ? 0.8 : want <= 1.1 ? 1.1 : want <= 1.4 ? 1.4 : want <= 1.8 ? 1.8 : 2.6; };

// ---------- people ----------
// (no screens in the seats or in anybody's hands on a flight of that time)
let era = false;
const PLACE = [-46, -46, 112, 92], SEATED = { read: "book", phone: "scroll", film: "handfilm", music: "music", window: "window", sleep: "sleep", talk: "talk", mag: "magazine", laptop: "laptop", puzzle: "crossword", rest: "rest", eat: "eat", drink: "drink", scared: "grip", cry: "grip", smoke: "yawn",
  podcast: "podcast", pictures: "pictures", game: "mobile", sudoku: "sudoku", journal: "journal", study: "notes", plan: "tablet", papers: "papers", ownfood: "lunchbox", shoes: "shoes", cream: "cream", stretch: "stretch", watch: "watch", rummage: "rummage", brushhair: "brushhair", makeup: "makeup", ears: "ears", wipe: "crumbs", yawn: "yawn", readaloud: "readaloud", toycar: "toycar", stickers: "stickers", giggle: "giggle", bed: "crumbs", queasy: "rest", sick: "rest" },
  CREW = { serve: "offer", galley: "prepare", demo: "demo" };
// at an overhead bin with a bag, on the way in or out
const atBin = (p) => p.bag && !p.path.length && (p.st == "stow" || (p.st == "stand" && p.left > 0));
// what one of the crew has in their hands, on the way to somebody or beside them: tablecloths, plates of food, glasses, or what was finished with
const carried = (p) => (!p.crew || p.cart || p.item != "serve" ? "" : /hot towel/.test(p.act) ? "towels" : /activity pack/.test(p.act) ? "packs" : /tablecloths|^Laying the table/.test(p.act) ? "linen" : /^(Clearing away|Taking the finished)/.test(p.act) ? "empty" : /^(Bringing drinks|Bringing coffee|Coming round with welcome|Offering .* welcome)/.test(p.act) ? "glasses" : /^(Bringing the|Serving )/.test(p.act) ? "plates" : "");
const PLATE = (y, f) => `<circle cx="29" cy="${y}" r="7.200" class="cv-plate"/>${f}`, FOOD = (y) => `<circle cx="28" cy="${y - 1}" r="2.700" fill="#c98a4b"/><circle cx="31" cy="${y + 1.5}" r="2" fill="#7fa65a"/>`,
  // what is in front of whoever is at work in a galley: an open oven with the trays in it, a trolley being filled, or a row of glasses
  AT_WORK = { oven: '<rect x="20" y="-19" width="26" height="38" rx="3" fill="#20252d" stroke="#0008"/><rect x="23" y="-16" width="20" height="32" rx="2" fill="#ff9c3f" opacity=".38"/><path d="M24 -10H42M24 -2H42M24 6H42M24 13H42" stroke="#d8dde3" stroke-width="3.500"/><rect x="13" y="-19" width="7" height="38" rx="2" fill="#aab2bd" stroke="#0005"/>', trolley: '<rect x="20" y="-17" width="30" height="34" rx="4" fill="#c3cad2" stroke="#0007"/><rect x="24" y="-13" width="22" height="26" rx="2" fill="#7f8893"/><path d="M26 -8H44M26 -1H44M26 6H44" stroke="#eef1f4" stroke-width="4"/>', glasses: '<rect x="20" y="-20" width="20" height="40" rx="2" fill="#cfd5dc" stroke="#0004"/>' + [-14, -5, 4, 13].flatMap((y) => [26, 34].map((x) => `<circle cx="${x}" cy="${y}" r="3.500" class="cv-glassful"/>`)).join("") },
  HOLDS = { towels: `<rect x="18" y="-14" width="19" height="28" rx="3" fill="#cfd5dc" stroke="#0005"/>${[-10, -4.5, 1, 6.5].map((y) => `<rect x="21" y="${y}" width="13" height="4.600" rx="2.300" fill="#fff" stroke="#0003" stroke-width=".7"/>`).join("")}`, packs: '<rect x="20" y="-12" width="15" height="20" rx="1.500" fill="#f2b632" stroke="#0005" transform="rotate(8 27 0)"/><rect x="22" y="-9" width="15" height="20" rx="1.500" fill="#3f8fc4" stroke="#0005"/><circle cx="29.500" cy="0" r="3.600" fill="#fff" opacity=".85"/>', linen: '<rect x="19" y="-13" width="17" height="26" rx="2" fill="#fbfaf6" stroke="#0004"/><path d="M27.500 -13V13M19 0H36" stroke="#0002"/>', plates: PLATE(-8, FOOD(-8)) + PLATE(8, FOOD(8)), empty: '<rect x="18" y="-14" width="20" height="28" rx="3" fill="#aab2bd" stroke="#0005"/>' + PLATE(-5, "") + '<circle cx="31" cy="9" r="3.200" class="cv-glassful"/>', glasses: `<rect x="18" y="-14" width="19" height="28" rx="3" fill="#cfd5dc" stroke="#0005"/>${[[23, -8], [32, -6], [24, 2], [32, 8]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.400" class="cv-glassful"/>`).join("")}` },
  LAID = '<rect x="23" y="-19" width="21" height="38" rx="1.500" fill="#fbfaf6"/><path d="M31 -13V-6M34 -13V-6M31 6V13M35 6V13" stroke="#9aa3ad" stroke-width="1.500" stroke-linecap="round"/><rect x="24" y="-3.500" width="4" height="7" rx="1" fill="#d9d2c3"/><circle cx="39.500" cy="-13" r="3" class="cv-glassful"/>';
const working = (p) => (!p.crew || p.cart || p.path?.length || p.item != "galley" ? "" : /oven/.test(p.act) ? "oven" : /oading the trolley|trolley ready/.test(p.act) ? "trolley" : /^(Filling the jugs|Pouring|Getting the glasses)/.test(p.act) ? "glasses" : "");
function pose(p) {
  if (p.crew) {
    if (p.pilot) return p.item != "sit" ? ["stand", p.path.length ? "walk" : "stand"] : ["seat", p.place === 2 || p.place === 3 ? "belted" : "controls"];
    if (p.item == "sit") return ["seat", /^(Eating|Having a proper)/.test(p.act) ? "eat" : p.act.includes("tea") ? "sip" : "belted"];
    if (p.item == "clean") return ["stand", "wipedown"];
    if (p.item == "vacuum") return ["stand", "hoover"];
    if (carried(p)) return ["stand", "offer"];
    if (p.path.length) return ["stand", /Checking belts|Walking|Collecting the last/.test(p.act) ? "check" : /water/.test(p.act) ? "offer" : "walk"];
    if (p.cart) return ["stand", p.act.startsWith("Collecting") ? "gather" : p.act.startsWith("Taking") ? "walk" : p.act.startsWith("Tea") ? "coffee" : "offer"];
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
  if (p.st == "roam" && !p.path.length) return ["stand", /overhead bin/.test(p.act) ? "stow" : /talk|water/.test(p.act) ? "talk" : "stretch", p.rot == 90 ? 1 : -1];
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
const TABLE = '<rect x="20" y="-21.500" width="27" height="43" rx="4" class="cv-under"/><rect x="22" y="-20" width="23" height="40" rx="3" class="cv-table"/><path class="cv-joint" d="M24 0H43"/>',
  VEST = '<path d="M-9 -13H8M-9 13H8" stroke="#eef58a" stroke-width="4.500" stroke-linecap="round" fill="none"/>', HAT = '<circle cx="-1" r="11" fill="#f4f1ea" stroke="#0003"/><path d="M8 -7Q15 0 8 7Z" fill="#f4f1ea" stroke="#0003"/>',
  SCARF = (p) => `${p.batik ? '<path d="M-9 -15q3 3 0 6M-3 -18q3 3 0 6M-10 9q3 3 0 6M-3 12q3 3 0 6M-13 -4q3 4 0 8" stroke="#f3e2b0" stroke-opacity=".75" stroke-width="1.800" fill="none" stroke-linecap="round"/>' : ""}${p.trim ? `<path d="M-11 -17H4M-11 17H4" stroke="${p.trim}" stroke-width="1.800" stroke-linecap="round"/>` : ""}<path d="M2 -14.500L12.500 -9L6 -4H13L16.500 0L13 4H6L12.500 9L2 14.500L-1 10V-10Z" fill="${p.scarf || "#c9463d"}" stroke="#0004" stroke-width=".7"/>`;
// amount is how far through its little movement it is: 0 to 1, or from one foot ahead to the other, -1 to 1, for whoever walks
function figure(p, amount) {
  const [k, item, h = 0] = pose(p), f = FIGURES[`${k}.${item}.${h}.0`] || FIGURES[`${k}.${item}.0.0`] || FIGURES[`${k}.none.0.0`], tray = k == "seat" && (!p.crew || item == "eat") && (TABLED.includes(item) || ((p.have || p.tray) && item != "sleep")), kid = stage(p);
  if (kid == 1 && k == "seat") return babySeat(p, amount);
  const table = `${tray ? TABLE + (p.laid ? p.have ? LAID.slice(0, LAID.indexOf("<path")) : LAID : "") : ""}${tray && p.have && !TABLED.includes(item) ? `<circle cx="36" cy="-11" r="4" class="cv-glassful"/>${p.have.k == "meal" ? '<circle cx="33" cy="6" r="8" class="cv-plate"/>' : ""}` : ""}`;
  let s = kid ? grow(p, k == "seat", f.legs, table, f.top) : f.legs + table + f.top;
  s = s.replace(/\{([-\d.]+)\}/g, (_, n) => +(n * amount).toFixed(2)).replaceAll("#T", topOf(p)).replaceAll("#H", p.hair).replaceAll("#S", p.skin).replace("[long]", p.long ? `<ellipse cx="-4" rx="10.500" ry="11.500" fill="${p.hair}"/>` : "");
  // (something over the eyes, and a pillow round the neck)
  if (item == "sleep" && p.neck) s = s.replace('<g transform="translate(-7 0) rotate(0)">', '<path d="M-1 -15.500Q-25 -15 -25 0Q-25 15 -1 15.500" fill="none" stroke="#56657d" stroke-width="7.500" stroke-linecap="round"/><path d="M-1 -15.500Q-25 -15 -25 0Q-25 15 -1 15.500" fill="none" stroke="#7485a0" stroke-width="3" stroke-linecap="round"/>$&');
  if (item == "sleep" && p.mask) s = s.replace(/<path class="cv-lids"[^>]*\/>/, '<path d="M1.500 -10.300V10.300" stroke="#1d2330" stroke-width="1.400"/><rect x="1.800" y="-7.600" width="5.600" height="15.200" rx="2.700" fill="#28303f" stroke="#0006" stroke-width=".7"/>');
  if (!p.crew && k == "seat" && /hot towel/.test(p.act)) s += '<rect x="19" y="-7" width="11" height="14" rx="3" fill="#fff" stroke="#0003" stroke-width=".8"/><path d="M22 -4V4M26 -4V4" stroke="#0001"/>';
  if (carried(p)) s += HOLDS[carried(p)];
  if (p.k == "sick" || p.bagged) s += '<path d="M9 -8L25 -10Q28 0 25 10L9 8Q6 0 9 -8Z" fill="#f4f1ea" stroke="#8d959e" stroke-width="1"/><path d="M10 -6Q13 0 10 6" stroke="#8d959e" stroke-width="1.200" fill="none"/><path d="M18 -7V7" stroke="#4b7fb5" stroke-width="2"/>';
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
  const long = p.crew ? 1300 : BUSY.includes(p.k) ? 2100 + (n % 5) * 260 : 3400 + (n % 7) * 620, u = ((t + n * 977) % long) / (p.crew ? 1300 : 1050);
  return u < 1 ? Math.round(Math.sin(u * Math.PI) ** 2 * 4) / 4 : 0;
}
// Which way somebody faces as they are drawn, turning there rather than at once; and since when they have been in their seat
const turns = new WeakMap(), SETTLE = 450;
function facing(p, t) {
  let r = turns.get(p);
  if (!r) turns.set(p, (r = { rot: p.rot, t, st: p.st, since: -1e9, x: p.x, y: p.y, walks: 0 }));
  if (r.st != p.st) { if (p.st == "seat") r.since = t; r.st = p.st; }
  if (Math.abs(p.x - r.x) + Math.abs(p.y - r.y) > 0.4) { r.x = p.x; r.y = p.y; r.walks = t + 220; }
  const off = ((((p.rot - r.rot) % 360) + 540) % 360) - 180;
  r.rot = Math.abs(off) < 0.5 ? p.rot : r.rot + off * (1 - Math.exp(-Math.min(100, t - r.t) / 95));
  r.t = t;
  return r;
}
function face(p, t, px, close) {
  const n = p.crew ? p.id?.charCodeAt(2) || 3 : +p.id.slice(1), amount = motion(p, t, n, close), at = pose(p),
    look = [at.join(), p.top, p.hair, p.skin, p.long, lookOf(p), p.vest, p.crew ? p.scarf || 1 : 0, p.have ? p.have.k == "meal" ? 2 : 1 : 0, (p.tray ? 1 : 0) + (p.laid ? 2 : 0), carried(p), working(p), p.k == "sick" || p.bagged ? "bag" : "", p.k == "sleep" ? (p.mask ? "m" : "") + (p.neck ? "n" : "") : !p.crew && /hot towel/.test(p.act) ? "t" : ""].join("|"), key = `${look}|${amount}|${px}`;
  // (one who is moving, in between two pictures: the last there was of them, rather than another size)
  const last = p.last && p.last != key && kept.get(p.last)?.img, near = last?.width && p.last.endsWith(`|${px}`) && globalThis.native?.left <= 0 && !kept.has(key);
  const img = near ? ((native.short = true), last) : picture(key, () => figure(p, amount), PLACE, px) || last;
  if (img && kept.get(key)?.img) Object.defineProperty(p, "last", { value: key, writable: true, configurable: true, enumerable: false });
  return { img, at };
}
function inView(p, t, px, close) { const was = must; must = true; try { return face(p, t, px, close); } finally { must = was; } }
function person(c, p, t, px, close, { img, at } = inView(p, t, px, close), rot = p.crew && !p.name ? p.rot : facing(p, t).rot, tilt = p.tilt || 0) {
  c.save();
  c.translate(p.x + (at[0] == "seat" && !p.crew ? -3 + tilt * 7 : 0), p.y);
  c.rotate((rot * Math.PI) / 180);
  c.scale(0.9, 0.9);
  if (img) put(c, img, PLACE);
  else { c.fillStyle = p.top; c.beginPath(); c.ellipse(-8, 0, 12, 21, 0, 0, TAU); c.fill(); c.fillStyle = p.hair; c.beginPath(); c.arc(-6, 0, 10, 0, TAU); c.fill(); }
  const held = p.st && p.st != "seat" && !p.crew && p.arms_;
  if (held && close) { const img = picture(`${heldLook(held)}|${px}`, () => heldChild(held), PLACE, px); if (img) put(c, img, PLACE); }
  if (p.lap && p.lap.cot != "in" && close) { const img = picture(`${lapLook(p)}|${px}`, () => lapBaby(p), PLACE, px); if (img) put(c, img, PLACE); }
  c.restore();
}
// the wheelchair somebody is brought on board or fetched in
const CHAIR = [-34, -30, 68, 60], chair = `<rect x="-22" y="-20" width="38" height="42" rx="6" fill="#0005"/><rect x="-24" y="-26" width="34" height="6" rx="3" fill="#23262d" stroke="#12161d"/><rect x="-24" y="20" width="34" height="6" rx="3" fill="#23262d" stroke="#12161d"/><rect x="-20" y="-19" width="34" height="38" rx="5" fill="#2f6f78" stroke="#12161d" stroke-width="1.4"/><rect x="-24" y="-18" width="7" height="36" rx="3" fill="#3c444f" stroke="#12161d"/><path d="M-24 -14H-31M-24 14H-31" stroke="#aab2bd" stroke-width="3" stroke-linecap="round"/><path d="M14 -12H24M14 12H24" stroke="#aab2bd" stroke-width="3"/><rect x="20" y="-15" width="8" height="12" rx="2" fill="#4b545f" stroke="#12161d"/><rect x="20" y="3" width="8" height="12" rx="2" fill="#4b545f" stroke="#12161d"/>`;
function wheels(c, p, t, px) {
  if (!p.wheel || !["in", "off"].includes(p.st)) return;
  const img = picture(`wheelchair|${px}`, () => chair, CHAIR, px); if (!img) return;
  c.save(); c.translate(p.x, p.y); c.rotate((facing(p, t).rot * Math.PI) / 180); put(c, img, CHAIR); c.restore();
}
// a cabin bag: pulled along behind whoever is walking, or going into the open bin beside them
const CASE = [-20, -15, 40, 30], cabinBag = (f) => `<rect x="-15.500" y="-9" width="34" height="22" rx="4" fill="#0005"/><rect x="-17" y="-11" width="34" height="22" rx="4" fill="${f}" stroke="#12161d" stroke-width="1.2"/><path d="M-9 -10V10M9 -10V10" stroke="#fff" stroke-opacity=".25" stroke-width="1.5"/><rect x="-5" y="-2.500" width="10" height="5" rx="2.500" fill="#12161d"/>`,
  BINS = ["#3b4a63", "#23262d", "#6b3f46", "#4d5b4a", "#7a6a52"], BIN = [-46, -4, 92, 62],
  openBin = '<rect x="-42" y="2" width="84" height="52" rx="5" fill="#0006"/><rect x="-42" y="0" width="84" height="50" rx="5" fill="#dfe3e8" fill-opacity=".9" stroke="#12161d" stroke-width="1.2"/><rect x="-37" y="4" width="74" height="42" rx="3" fill="#59616d"/><path d="M-42 1H42" stroke="#fff" stroke-width="3" stroke-linecap="round"/>';
// the catering truck, raised to the door it is at, with its platform against the aircraft; y is up from there
const TRUCK = [-130, -640, 260, 640], truck = `<rect x="-112" y="-618" width="236" height="610" rx="14" fill="#0005"/><rect x="-84" y="-632" width="168" height="112" rx="20" fill="#dfe3e8" stroke="#12161d" stroke-width="2"/><rect x="-70" y="-618" width="140" height="34" rx="9" fill="#26303f"/>
    <rect x="-118" y="-512" width="236" height="386" rx="7" fill="#eef0f3" stroke="#12161d" stroke-width="2.400"/>${[0, 1, 2, 3, 4, 5].map((i) => `<path d="M-116 ${-456 + i * 58}H116" stroke="#0002" stroke-width="3"/>`).join("")}<rect x="-118" y="-346" width="236" height="60" fill="#3f6fa8"/><text x="0" y="-305" style="font:700 34px Archivo,sans-serif;fill:#fff;text-anchor:middle">CATERING</text>
    <rect x="-92" y="-128" width="184" height="122" rx="4" fill="#8b949e" stroke="#12161d" stroke-width="2"/>${[0, 1, 2, 3, 4].map((i) => `<path d="M-90 ${-108 + i * 22}H90" stroke="#0003" stroke-width="2"/>`).join("")}<path d="M-88 -126V-8M88 -126V-8" stroke="#e3b53c" stroke-width="7"/>`;
// the tug that pushes it back, its bar on the nose wheel; it drives off to the side once the aircraft has stopped
const PUSHER = [-250, -80, 290, 160], pusher = `<path d="M-60 0H1" stroke="#12161d" stroke-width="10"/><path d="M-60 0H1" stroke="#d9b23c" stroke-width="7"/><rect x="-232" y="-56" width="182" height="118" rx="14" fill="#0005"/><rect x="-236" y="-60" width="182" height="120" rx="13" fill="#e3b53c" stroke="#12161d" stroke-width="2"/><rect x="-226" y="-68" width="40" height="13" rx="5" fill="#23262d"/><rect x="-104" y="-68" width="40" height="13" rx="5" fill="#23262d"/><rect x="-226" y="55" width="40" height="13" rx="5" fill="#23262d"/><rect x="-104" y="55" width="40" height="13" rx="5" fill="#23262d"/><rect x="-178" y="-46" width="66" height="92" rx="8" fill="#26303f" stroke="#12161d" stroke-width="1.500"/><rect x="-170" y="-38" width="50" height="76" rx="5" fill="#dfe5ea"/><circle cx="-145" r="7" fill="#f0a65a" stroke="#12161d"/><path d="M-226 -40V40M-214 -40V40" stroke="#0004" stroke-width="3"/><path d="M-96 -44V44M-82 -44V44" stroke="#0003" stroke-width="3"/>`;
function tugAt(c, S, L, px, seen) {
  const x = L.bounds.x0 + (L.built || L.suites ? 14 : L.kin ? 16 : 48), off = S.pushing ? 0 : Math.max(0, (S.still || 0) - 40), y = L.W / 2 - off * 60;
  if (y < -700 || !seen(x - 120)) return;
  const img = picture(`pusher|${px}`, () => pusher, PUSHER, px); if (img) { c.save(); c.translate(x - off * 22, y); c.rotate(Math.min(0.5, off * 0.12)); put(c, img, PUSHER); c.restore(); }
}
// what the last flight left on the seats
const LITTER = ['<circle cx="-4" cy="2" r="5" fill="#fff" stroke="#9a958a"/><circle cx="-4" cy="2" r="3" fill="#cdbb9a"/>', '<rect x="-9" y="-7" width="17" height="13" rx="1" fill="#f5f1e6" stroke="#8d959e" transform="rotate(18)"/><path d="M-5 -2H4M-5 1H2" stroke="#8d959e" transform="rotate(18)"/>', '<path d="M-7 -5L6 -7L8 4L-4 6Z" fill="#d8574a" stroke="#0004"/><path d="M-3 -2L4 -3" stroke="#fff" stroke-opacity=".6"/>', '<path d="M-14 -13Q0 -18 13 -11Q17 2 12 13Q-2 17 -14 11Q-10 0 -14 -13Z" fill="#3a5a94" stroke="#0004"/><path d="M-8 -8Q2 -2 8 8" stroke="#fff" stroke-opacity=".2" fill="none"/>'];
const leftOf = (S) => S.turn?.litter || (S.stage == "empty" && S.mess) || NOTHING, NOTHING = [];
function litter(c, S, L, px) {
  const many = {}; for (const id of leftOf(S)) { const s = L.byId[id]; if (!s) continue; const nth = (many[id] = (many[id] || 0) + 1) - 1, i = Math.floor(Math.abs(s.row * 7 + s.y + nth * 3)) % LITTER.length, img = picture(`litter ${i}|${px}`, () => LITTER[i], [-20, -20, 40, 40], px); if (img) { c.save(); c.translate(s.x - 2 - [0, 22, 8, 30][nth % 4], s.y + [0, 9, -12, -7][nth % 4]); c.rotate(s.row + nth * 2); put(c, img, [-20, -20, 40, 40]); c.restore(); } }
}
function truckAt(c, S, L, px, seen) {
  const t = S.turn.truck;
  if (t) { const x = L.doors.find((d) => d.id == t.door).x; if (seen(x) || seen(x - 130) || seen(x + 130)) { const img = picture(`truck|${px}`, () => truck, TRUCK, px); if (img) { c.save(); c.translate(x, -12 - t.y); put(c, img, TRUCK); c.restore(); } } }
}
function helpers(c, S, t, px, close, seen) {
  for (const p of S.turn.staff) {
    if (!seen(p.x)) continue;
    if (p.item == "trolley") { const img = picture(`cart full|${px}`, () => trolley("meal"), CART, px); if (img) { c.save(); c.translate(p.x, p.y); c.rotate((p.rot * Math.PI) / 180); c.translate(48, 0); put(c, img, CART); c.restore(); } }
    person(c, p, t, px, close);
  }
}
function luggage(c, p, px) {
  if (p.wheel && p.st != "roam") return;
  const fetches = p.st == "roam" && !p.path.length && /overhead bin/.test(p.act);
  if (!fetches && (!p.bag || (p.bin === null && p.st == "stow"))) return;
  const at = fetches || atBin(p), carried = p.st == "in" || (p.st == "stow" && p.path.length) || p.st == "off" || (p.st == "stand" && !p.path.length && p.left <= 0);
  if (!at && !carried) return;
  const n = +p.id.slice(1) % BINS.length, img = picture(`case ${n}|${px}`, () => cabinBag(BINS[n]), CASE, px);
  c.save(); c.translate(p.x, p.y);
  if (at) {
    if (p.rot != 90) c.scale(1, -1);
    c.translate(0, 34);
    const bin = picture(`bin|${px}`, () => openBin, BIN, px); if (bin) put(c, bin, BIN);
    c.translate(0, Math.min(1, Math.max(0, 1 - p.left / 12)) * (p.st == "stow" ? 14 : -14) + (p.st == "stow" ? 8 : 22));
    if (fetches) return c.restore();
  } else { c.rotate((p.rot * Math.PI) / 180); c.translate(-27, 10); }
  if (img) put(c, img, CASE);
  c.restore();
}
function chosen(c, x, y, t) { c.strokeStyle = "#f0a65a"; c.lineWidth = 3.5; c.globalAlpha = 0.75 + 0.25 * Math.sin(t / 300); c.beginPath(); c.arc(x, y, 34, 0, TAU); c.stroke(); c.globalAlpha = 1; }

// ---------- things ----------
const CART = [-42, -24, 84, 48], can = (x, y, f) => `<circle cx="${x}" cy="${y}" r="3.700" fill="#dfe5ea" stroke="#6d7781" stroke-width=".7"/><circle cx="${x}" cy="${y}" r="2.500" fill="${f}"/>`, cupOf = (x, y, f) => `<circle cx="${x}" cy="${y}" r="3.600" fill="#fff" stroke="#9a958a" stroke-width=".7"/><circle cx="${x}" cy="${y}" r="2.500" fill="${f}"/>`;
function trolley(kind) {
  const top = kind == "collect" ? `<rect x="-26" y="-12" width="34" height="24" rx="5" fill="#20242b" stroke="#4b535f"/><path d="M-20 -5Q-10 2 -16 8M-6 -8Q2 0 -4 8" fill="none" stroke="#4b535f" stroke-width="1.4"/>${cupOf(16, -6, "#e9e2cf")}${cupOf(24, -2, "#e9e2cf")}${cupOf(18, 6, "#e9e2cf")}`
    : kind == "tea" ? `<circle cx="-22" cy="0" r="8" class="cv-steel"/><circle cx="-22" cy="0" r="2.500" class="cv-well"/><circle cx="-3" cy="0" r="8" class="cv-steel"/><circle cx="-3" cy="0" r="2.500" class="cv-well"/>${[0, 1, 2, 3, 4, 5].map((i) => cupOf(14 + (i % 3) * 8, i < 3 ? -5 : 5, "#5a3a22")).join("")}`
    : kind == "duty" ? [["#c96f8e", -24], ["#c79f1c", -10], ["#4b8fd0", 4], ["#8a4b3a", 18]].map(([f, x]) => `<rect x="${x}" y="-9" width="10" height="18" rx="1.500" fill="${f}" stroke="#0004"/><path d="M${x + 5} -9V9" stroke="#fff" stroke-opacity=".5"/>`).join("")
    : `${[0, 1, 2, 3, 4, 5].map((i) => can(-26 + (i % 3) * 8.5, i < 3 ? -5 : 5, ["#d8574a", "#e08a2e", "#4b8fd0", "#5fae7b", "#d8574a", "#f4d774"][i])).join("")}<rect x="0" y="-10" width="8" height="20" rx="3" fill="#2f5d50" stroke="#0005"/>${kind == "meal" ? [0, 1, 2].map((i) => `<rect x="${12 + i * 2}" y="${-9 + i * 1.5}" width="18" height="15" rx="2" fill="#f7f5ef" stroke="#9a958a" stroke-width=".7"/>`).join("") + '<circle cx="24" cy="2" r="5" fill="#a5603a"/>' : [0, 1, 2, 3, 4, 5].map((i) => `<circle cx="${14 + (i % 3) * 8}" cy="${i < 3 ? -5 : 5}" r="3.400" class="cv-glassware"/>`).join("")}`;
  return `<rect x="-40" y="-21" width="80" height="42" rx="6" class="cv-under"/><rect x="-37" y="-18" width="74" height="36" rx="4" class="cv-steel"/><rect x="-32" y="-14" width="64" height="28" rx="3" fill="#aeb7c0" stroke="#6d7781" stroke-width=".8"/>${top}<path d="M-35 -10V10M35 -10V10" stroke="#3c444f" stroke-width="2.600" stroke-linecap="round"/>`;
}
const DOORWAY = [-62, -14, 124, 150], BRIDGE = `<rect x="-52" y="12" width="104" height="124" rx="4" fill="#0005"/><rect x="-48" y="10" width="96" height="126" rx="3" fill="#7d8590" stroke="#12161d"/><rect x="-40" y="10" width="80" height="126" fill="#5b636f"/>${[26, 44, 62, 80, 98, 116].map((y) => `<path d="M-48 ${y}H48" stroke="#0003" stroke-width="2"/>`).join("")}<path d="M-40 10V136M40 10V136" stroke="#aab2bd" stroke-width="2.500"/><rect x="-54" y="6" width="108" height="14" rx="6" fill="#1c1f25"/>`,
  STAIRS = `<rect x="-46" y="12" width="92" height="124" rx="4" fill="#0005"/><rect x="-42" y="12" width="84" height="124" rx="3" class="cv-steps"/>${[24, 38, 52, 66, 80, 94, 108, 122].map((y) => `<path class="cv-tread" d="M-36 ${y}H36"/>`).join("")}<path class="cv-rail" d="M-39 12V136M39 12V136"/>`;

const shade = (w, h, r, f, more) => `<rect x="${-w / 2 + 1.5}" y="${-h / 2 + 2}" width="${w}" height="${h}" rx="${r}" fill="#0005"/><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${r}" fill="${f}" stroke="#12161d" stroke-width="1.2"/><rect x="${-w / 2 + 1.2}" y="${-h / 2 + 1.2}" width="${w - 2.4}" height="${h * 0.42}" rx="${Math.max(0, r - 1)}" fill="#fff" opacity=".13"/>${more}`;
function piece(x) {
  if (x.uld) return `<rect x="-76" y="-120" width="152" height="240" rx="6" class="cv-under"/><rect x="-73" y="-118" width="146" height="236" rx="4" fill="#b9c0c8" stroke="#4b545f" stroke-width="2"/>${[0, 1, 2, 3].map((i) => `<rect x="-67" y="${-111 + i * 56}" width="134" height="52" rx="2" class="cv-cut2" stroke="#7a8492" stroke-width="1"/>`).join("")}<path d="M-73 -118L-58 -103M73 -118L58 -103M-73 118L-58 103M73 118L58 103" stroke="#6d7781" stroke-width="4"/><rect x="-46" y="-22" width="92" height="44" rx="3" fill="#f5f1e6" stroke="#8d959e"/><text x="0" y="-5" style="font:700 17px sans-serif;fill:#1f2f45;text-anchor:middle">${x.what}</text><text x="0" y="13" style="font:600 13px sans-serif;fill:#48505e;text-anchor:middle">${x.kg} kg</text>`;
  if (x.pet) return shade(52, 36, 5, "#aab2bd", `<rect x="-21" y="-13" width="42" height="26" rx="3" fill="#2a2f3a"/><ellipse cx="-3" cy="0" rx="12" ry="7.500" fill="#8a5d34"/><circle cx="9" cy="0" r="6" fill="#9b6b3e"/><path d="M6 -5L3 -10L10 -6zM6 5L3 10L10 6z" fill="#6b4a32"/>${[-14, -7, 0, 7, 14].map((d) => `<path d="M${d} -13V13" stroke="#cfd5dc" stroke-width="1.300"/>`).join("")}`);
  if (x.what == "Pushchair") return shade(54, 26, 8, "#3b4454", '<path d="M-24 -13V13M20 -13V13" stroke="#aab2bd" stroke-width="2.500"/><circle cx="-20" cy="-14" r="5" fill="#1c1f25" stroke="#8b949e"/><circle cx="-20" cy="14" r="5" fill="#1c1f25" stroke="#8b949e"/><rect x="-10" y="-9" width="24" height="18" rx="6" fill="#59698a"/>');
  if (x.what == "Golf clubs") return shade(58, 19, 7, x.colour, '<path d="M-12 -9V9M8 -9V9" stroke="#fff" stroke-opacity=".3" stroke-width="2"/><circle cx="25" cy="-4" r="4" fill="#1c1f25"/><circle cx="26" cy="4" r="4" fill="#4b8fd0"/>');
  if (x.what == "Pair of skis") return shade(60, 14, 6, x.colour, '<path d="M-26 0H26" stroke="#fff" stroke-opacity=".4" stroke-width="2"/><path d="M-10 -7V7M10 -7V7" stroke="#12161d" stroke-width="3"/>');
  if (x.what == "Surfboard bag") return shade(60, 24, 12, "#cfd5dc", '<path d="M-28 0H28" stroke="#4b8fd0" stroke-width="2.500"/>');
  if (x.what == "Guitar case") return `<path d="M-27 0Q-27 -16 -12 -14Q-4 -13 0 -8L26 -5V5L0 8Q-4 13 -12 14Q-27 16 -27 0Z" fill="#23262d" stroke="#0008" stroke-width="1.400"/><path d="M-22 -3Q-20 -10 -12 -9" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="1.500"/>`;
  if (x.cargo) return shade(53, 41, 2, x.colour, '<path d="M-26 0H26" stroke="#0003" stroke-width="1.200"/><rect x="-26" y="-3.500" width="52" height="7" fill="#e6d3ac" opacity=".7"/><rect x="8" y="6" width="13" height="10" fill="#f5f1e6" stroke="#0004" stroke-width=".6"/><path d="M10 9H19M10 12H16" stroke="#48505e" stroke-width=".9"/>');
  const tag = '<path d="M22 -2L29 4" stroke="#f5f1e6" stroke-width="3.500"/>';
  if (x.what == "Holdall") return shade(52, 27, 11, x.colour, `<path d="M-13 -13V13M13 -13V13" stroke="#0006" stroke-width="3"/><path d="M-13 -6Q0 -12 13 -6M-13 6Q0 12 13 6" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="2"/>${tag}`);
  if (x.what == "Rucksack") return shade(48, 31, 10, x.colour, `<rect x="-17" y="-9" width="20" height="18" rx="5" fill="#0003" stroke="#fff" stroke-opacity=".2"/><path d="M8 -14V14" stroke="#0005" stroke-width="2.500"/>${tag}`);
  return shade(52, 33, 5, x.colour, `<path d="M-14 -15V15M14 -15V15" stroke="#fff" stroke-opacity=".22" stroke-width="1.600"/><rect x="-8" y="-3" width="16" height="6" rx="3" fill="#12161d"/><rect x="-6" y="-1.800" width="12" height="1.500" rx=".7" fill="#fff" opacity=".35"/>${tag}`);
}
function thing(c, x, px, picked, t) {
  const box = x.uld ? [-80, -124, 160, 248] : [-34, -26, 68, 52], lift = x.st == "in" ? (x.to.k || 0) * 3.5 : 0, img = picture(`i${x.uld ? x.code : [x.what, x.colour].join()}|${px}`, () => piece(x), box, px);
  c.save(); c.translate(x.x + lift, x.y - lift);
  if (img) put(c, img, box); else { c.fillStyle = x.colour; rr(c, -x.w / 2 + 3, -x.h / 2 + 2, x.w - 6, x.h - 4, 5); c.fill(); }
  if (picked) { c.strokeStyle = "#f0a65a"; c.lineWidth = 4; rr(c, -x.w / 2 - 2, -x.h / 2 - 2, x.w + 4, x.h + 4, 7); c.globalAlpha = 0.75 + 0.25 * Math.sin(t / 300); c.stroke(); c.globalAlpha = 1; }
  c.restore();
}
const WAGON = [-84, -50, 190, 100], wagon = '<rect x="-80" y="-44" width="160" height="90" rx="7" fill="#0005"/><path d="M78 0H104" stroke="#aab2bd" stroke-width="6"/><circle cx="102" cy="0" r="4.500" fill="#1c1f25"/><rect x="-78" y="-46" width="156" height="90" rx="6" fill="#6d7681" stroke="#12161d" stroke-width="1.400"/><rect x="-72" y="-40" width="144" height="78" rx="3" fill="#4a525e" stroke="#0006"/><path d="M-36 -40V38M0 -40V38M36 -40V38" stroke="#0004" stroke-width="1.500"/><path d="M-78 -40V38M78 -40V38" stroke="#e3b53c" stroke-width="4"/>',
  TUG = [-10, -44, 130, 88], tug = '<rect x="2" y="-30" width="112" height="66" rx="10" fill="#0005"/><rect x="8" y="-38" width="26" height="12" rx="5" fill="#1c1f25"/><rect x="8" y="26" width="26" height="12" rx="5" fill="#1c1f25"/><rect x="78" y="-38" width="26" height="12" rx="5" fill="#1c1f25"/><rect x="78" y="26" width="26" height="12" rx="5" fill="#1c1f25"/><rect x="2" y="-32" width="112" height="64" rx="9" class="cv-cut2" stroke="#12161d" stroke-width="1.400"/><rect x="62" y="-26" width="46" height="52" rx="6" fill="#dfe3e8" stroke="#0003"/><path d="M70 -20V20M78 -20V20" stroke="#0002" stroke-width="2"/><rect x="14" y="-24" width="40" height="48" rx="5" fill="#3a414c"/><circle cx="50" cy="-11" r="7" fill="none" stroke="#12161d" stroke-width="3"/><rect x="2" y="-32" width="7" height="64" rx="3" fill="#e3b53c"/>';

// (the bags already in, which stay as they are until the next one comes)
function stowed(c, S, px, lod) {
  const H = S.hold;
  if (lod) { for (const x of H.items) if (x.st == "in") { c.fillStyle = x.colour; c.fillRect(x.x - x.w / 2 + 3, x.y - x.h / 2 + 2, x.w - 6, x.h - 4); } return; }
  // (the ones under others are not seen)
  const top = new Map(); for (const x of H.items) if (x.st == "in") { const k = x.to.x + "," + x.to.y; top.set(k, [...(top.get(k) || []), x]); }
  for (const list of top.values()) for (const x of list) thing(c, x, px, false, 0);
}
function hold(c, S, { picked, t, seen, px, lod }) {
  const H = S.hold, COMPS = compsOf(S), [TOP, BOTTOM] = sides(S), deep = BOTTOM - TOP;
  for (const k of COMPS) {
    const open = H.doors[k.id];
    if (!open) { c.fillStyle = "#8f97a5"; c.fillRect(k.door - k.w / 2, -13, k.w, 9); c.fillStyle = "#0004"; c.fillRect(k.door - k.w / 2, -13, 2, 9); c.fillRect(k.door + k.w / 2 - 2, -13, 2, 9); continue; }
    c.fillStyle = "#9aa3ae"; c.fillRect(k.door - k.w / 2, -16, k.w, TOP + 12);
    c.fillStyle = "#0002"; c.fillRect(k.door - k.w / 2, -16, 4, TOP + 8); c.fillRect(k.door + k.w / 2 - 4, -16, 4, TOP + 8);
    if (lod) continue;
    // the loader, and the dollies with their tug
    const mine = H.items.filter((x) => x.comp == k.id), on = H.st != "unloading" && !H.off, big = H.uld && k.id != "bulk", w = big ? 172 : 64, y0 = big ? DOLLY + 126 : DOLLY + 48, y1 = 16;
    c.fillStyle = "#0005"; rr(c, k.door - w / 2 - 14, y0 - 4, w + 32, y1 - y0 + 12, 9); c.fill();
    c.fillStyle = "#1c1f25"; for (const y of [y0 + 14, y1 - 50]) for (const x of [k.door - w / 2 - 17, k.door + w / 2 + 6]) { rr(c, x, y, 11, 30, 4); c.fill(); }
    let g = c.createLinearGradient(k.door - w / 2 - 12, 0, k.door + w / 2 + 12, 0); g.addColorStop(0, "#f0c659"); g.addColorStop(0.5, "#dba92c"); g.addColorStop(1, "#b98718");
    c.fillStyle = g; rr(c, k.door - w / 2 - 12, y0, w + 24, y1 - y0, 7); c.fill(); c.strokeStyle = "#12161d"; c.lineWidth = 1.4; c.stroke();
    c.fillStyle = "#2a2f38"; c.fillRect(k.door - w / 2, y0 + 5, w, y1 - y0 - 10);
    c.save(); c.beginPath(); c.rect(k.door - w / 2, y0 + 5, w, y1 - y0 - 10); c.clip(); c.strokeStyle = "#ffffff1f"; c.lineWidth = 2; for (let y = y0 - 16 + (((t / 14) % 16) * (on ? 1 : -1) + 16) % 16; y < y1; y += 16) { c.beginPath(); c.moveTo(k.door - w / 2, y); c.lineTo(k.door + w / 2, y); c.stroke(); } c.restore();
    const out = mine.filter((x) => x.st == (on ? "wait" : "out"));
    if (big) out.slice(0, 2).forEach((x, i) => thing(c, { ...x, st: "", x: k.door + 196 + i * 164, y: DOLLY + 24 }, px, x.id == picked, t));
    else {
      const n = k.id == "bulk" ? 1 : 3, art = picture(`wagon|${px}`, () => wagon, WAGON, px), pull = picture(`tug|${px}`, () => tug, TUG, px);
      for (let i = 0; i < n; i++) {
        const x = k.door + i * 184;
        c.save(); c.translate(x, DOLLY - 4); if (art) put(c, art, WAGON); c.restore();
        out.slice(i * 12, (i + 1) * 12).forEach((b, j) => { const l = Math.floor(j / 6); c.save(); c.translate(x - 46 + (j % 3) * 46 + l * 3, DOLLY - 22 + (Math.floor(j / 3) % 2) * 37 - l * 3); c.scale(0.8, 0.95); thing(c, { ...b, st: "", x: 0, y: 0 }, px, false, t); c.restore(); });
      }
      c.save(); c.translate(k.door + n * 184 - 76, DOLLY - 4); if (pull) put(c, pull, TUG); c.restore();
    }
  }
  if (lod) { for (const x of H.items) if (x.st == "go") { c.fillStyle = x.colour; c.fillRect(x.x - x.w / 2 + 3, x.y - x.h / 2 + 2, x.w - 6, x.h - 4); } return; }
  for (const x of H.items) if (x.st == "in" && x.id == picked) thing(c, x, px, true, t);
  for (const x of H.items) if (x.st == "go" && seen(x.x)) thing(c, x, px, x.id == picked, t);
  // those who load it: one at the dollies, one who stows each piece as it comes
  for (const [i, k] of COMPS.entries()) {
    if (!H.doors[k.id]) continue;
    const big = H.uld && k.id != "bulk", going = H.items.filter((x) => x.comp == k.id && x.st == "go"), x = going.filter((x) => x.y > TOP - 20)[0], who = { crew: true, vest: true, top: "#e8722a", hair: "#3a2a20", long: false, act: "" };
    const lone = { ...who, id: "lo" + i, skin: ["#e2b48f", "#8a5a3a", "#c98f66"][i], item: "", path: [], x: k.door - (big ? 118 : 56), y: big ? -70 : DOLLY + 44, rot: big ? 0 : -40 };
    lone.act = "Checking"; person(c, lone, t, px, true);
    const left = x?.path[0]?.[0] < x?.x, away = big ? 100 : 46, at = x ? [x.x + (left ? away : -away) * (x.path.length > 1 || Math.abs(x.path[0]?.[0] - x.x) > 5 ? 1 : 0.9), x.y] : [k.door + 20, 200];
    person(c, { ...who, id: "in" + i, skin: ["#c98f66", "#e2b48f", "#744a31"][i], item: "galley", path: x ? [1] : [], x: Math.max(k.x0 + 14, Math.min(k.x1 - 14, at[0])), y: Math.max(TOP + 16, at[1]), rot: left ? 180 : 0 }, t, px, true);
  }
  // the net over it all, once the doors are shut
  if (H.st == "stowed") for (const k of COMPS) {
    const own = H.items.filter((x) => x.comp == k.id && !x.uld); if (!own.length) continue;
    const a = Math.min(...own.map((x) => x.x)) - 34, b = Math.max(...own.map((x) => x.x)) + 34; c.save(); c.beginPath(); c.rect(a, TOP - 4, b - a, deep + 8); c.clip(); c.strokeStyle = "#1b202990"; c.lineWidth = 1.6; c.beginPath(); for (let x = a - deep; x < b + deep; x += 24) { c.moveTo(x, TOP - 4); c.lineTo(x + deep, TOP + deep + 4); c.moveTo(x + deep, TOP - 4); c.lineTo(x, TOP + deep + 4); } c.stroke(); c.restore();
  }
}

const BACK = [-42, -36, 84, 72], turned = (c, p, img, box, slim = 1) => { if (img) { c.save(); c.translate(p.x, p.y); c.rotate((p.rot * Math.PI) / 180); c.scale(1, slim); put(c, img, box); c.restore(); } };
// ---------- the whole of it ----------
// the light of whoever is reading, or looking at a screen
const WARM = "rgba(255,226,172,.42)", COOL = "rgba(150,196,255,.32)", GLOWS = { ...Object.fromEntries(["read", "mag", "puzzle", "sudoku", "journal", "study", "papers"].map((k) => [k, WARM])), ...Object.fromEntries(["laptop", "film", "phone", "game", "pictures", "plan"].map((k) => [k, COOL])) }, glows = {};
function glow(colour) {
  if (glows[colour]) return glows[colour];
  const e = document.createElement("canvas"), c = e.getContext("2d"), g = c.createRadialGradient(44, 44, 2, 44, 44, 44);
  e.width = e.height = 88; g.addColorStop(0, colour); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(0, 0, 88, 88);
  return (glows[colour] = e);
}
function outline(c, view, f, W) { c.strokeStyle = "#f0a65a"; c.lineWidth = 2.5 / view.k; c.fillStyle = "#f0a65a1c"; rr(c, f.x0, -24, f.x1 - f.x0, W + 48, 12); c.fill(); c.stroke(); }
// Draws the cabin into a canvas. view: { x, y, k } is the middle of what is shown and how many pixels a centimetre is
// Whoever is in a seat is part of the still picture too, and only drawn again when they do something else or move a little, a few of them a
// frame, so that a full cabin costs no more than an empty one
// (what comes out from under a seat, as far as it has come)
const part = (c, p, img, far) => { if (img) { c.save(); c.translate(p.x, p.y); c.rotate((p.rot * Math.PI) / 180); c.translate((far - 1) * 24, 0); put(c, img, DEEP); c.restore(); } };
// bit by bit: into a picture that nobody sees yet, a strip or two with every frame. Gives how many are left
function seats(still, S, L, t, seen, calm, hold = false, bits = 0) {
  // (a few times a second, all at once: touching the picture is what costs. Whoever is not in it yet, or has got up, does not wait for that)
  const { men, px, close } = still, due = !hold && (t - (still.seated || 0) >= (calm ? 400 : 105) || !men.size), again = [];
  if (due) still.seated = t;
  let few = 24;
  const backOf = (o) => picture(`back ${L.built || L.aircraft == "b747" || L.dye ? L.id : L.kin || L.aircraft} ${o.cls}|${px}`, () => (L.built ? backBuilt(L, o) : L.suites ? seatBack777(o.cls) : L.aircraft == "b747" ? seatBack747(o.cls != "eco", clothOf(o)) : L.dye ? dye(L.dye[o.cls == "biz" ? "biz" : "eco"], seatBack(o.cls == "biz")) : seatBack(o.cls == "biz")), BACK, px);
  // (beds are only there once their pictures are)
  const made = (L.suites || L.beds) && Boolean(picture(`bed|${px}`, bed, BED, px) && picture(`duvet|${px}`, duvet, BED, px)), flat = (p) => p.tilt > 0 && ((made && (p.k == "sleep" || p.k == "bed")) || deep(L.byId[p.seat]));
  // (one in First from before there were beds, which goes back until it is nearly flat)
  const under = (o) => picture(`deep ${L.id}|${px}`, () => deepSeat(L.built ? clothBuilt(L, o) : CLOTH[clothOf(o)]), DEEP, px), over = (p) => { const n = +p.id.slice(1) % 3; return picture(`rug ${n}|${px}`, () => rug(["#8c6a5c", "#5d6f88", "#a39a86"][n]), DEEP, px); };
  for (const p of S.people) {
    const was = men.get(p.id); if (!due && (was ? p.st == "seat" && !p.hidden : p.st != "seat")) continue;
    const on = p.st == "seat" && !p.hidden && p.x > still.x0 - 60 && p.x < still.x1 + 60 && t - facing(p, t).since > SETTLE;
    if (!on) { if (was) { men.delete(p.id); again.push(was); } continue; }
    if (was && was.p == p && !(was.f.img && !was.f.img.width) && (few <= 0 || !seen(p.x))) continue;
    const f = (seen(p.x) ? inView : face)(p, t, px, close), o = L.byId[p.seat]; if (!f.img) continue; // (out of view, and not made yet: the next time)
    const tilt = p.tilt > 0 && !o.suite && !backOf(o) ? 0 : p.tilt || 0;
    if (was && was.f.img == f.img && was.tilt == tilt && was.p == p && was.flat == flat(p) && was.lap == (p.lap && lapLook(p))) continue;
    if (was) few--;
    const now = { p, f, tilt, flat: flat(p), lap: p.lap && lapLook(p), x: p.x, y: p.y };
    men.set(p.id, now); again.push(now);
  }
  if (!again.length && !still.todo?.length) return 0;
  const all = [...men.values()].sort((a, b) => a.x - b.x || a.y - b.y), near = (a, b) => { const w = a.flat || b.flat; return Math.abs(a.x - b.x) < (w ? 215 : 135) && Math.abs(a.y - b.y) < (w ? 165 : 90); };
  const those = (c, list) => {
    // (a suite's seat goes flat)
    for (const { p, tilt } of list) if (tilt > 0 && L.byId[p.seat].suite && (p.k == "sleep" || p.k == "bed")) turned(c, p, picture(`bed|${px}`, bed, BED, px), BED, L.byId[p.seat].slim);
    // From the tail forward, so that a back that is reclined, a little further aft, goes over the table of whoever sits behind it
    for (let i = list.length - 1; i >= 0; i--) {
      const { p, f, tilt } = list[i], o = L.byId[p.seat], img = tilt > 0 && !o.suite && backOf(o);
      const low = tilt > 0 && deep(o); if (low) part(c, p, under(o), tilt);
      if (img) { c.save(); c.translate(p.x + tilt * (low ? 18 : 10), p.y); put(c, img, BACK); c.restore(); }
      person(c, p, t, px, close, f, p.rot, low ? tilt * 1.8 : tilt);
      if (low && p.k == "sleep" && !p.child) part(c, p, over(p), tilt);
      if (tilt > 0 && p.k == "sleep" && o.suite) turned(c, p, picture(`duvet|${px}`, duvet, BED, px), BED, o.slim);
    }
  };
  if (again.length > 40 && bits) still.todo = still.strips.map((_, i) => i);
  else if (again.length > 40) { still.todo = null; still.redo([still.x0, still.y0, still.x1, still.y1], (c) => those(c, all)); return 0; }
  if (still.todo?.length) {
    for (let n = bits || still.todo.length; n > 0 && still.todo.length; n--) { const [a, b] = still.strip(still.todo.shift()); still.redo([a, still.y0, b, still.y1], (c) => those(c, all.filter((m) => m.x > a - 220 && m.x < b + 220))); }
    if (again.length > 40) return still.todo.length;
  }
  for (const a of again) { const around = a.flat ? WIDE : AROUND, list = all.filter((b) => near(a, b)); still.redo([a.x - around[0], a.y - around[1], a.x + around[2], a.y + around[3]], (c) => those(c, list)); }
  return still.todo?.length || 0;
}
// Cigarettes: a glow, and the smoke going up from it; and the haze over the rows where they smoke
function cigarette(c, p, t) {
  const n = +p.id.slice(1), a = (p.rot * Math.PI) / 180, x = p.x + Math.cos(a) * 21 - Math.sin(a) * 9, y = p.y + Math.sin(a) * 21 + Math.cos(a) * 9, draw = Math.max(0, Math.sin(t / 1900 + n));
  c.strokeStyle = "#f7f4ec"; c.lineWidth = 2.4; c.beginPath(); c.moveTo(x - Math.cos(a) * 9, y - Math.sin(a) * 9); c.lineTo(x, y); c.stroke();
  c.fillStyle = `rgb(255,${110 + 90 * draw},50)`; c.beginPath(); c.arc(x, y, 1.7 + draw, 0, TAU); c.fill();
  for (let i = 0; i < 4; i++) { const u = (t / 4200 + i / 4 + n * 0.13) % 1; c.fillStyle = `rgba(226,229,233,${0.3 * (1 - u) * Math.min(1, u * 6)})`; c.beginPath(); c.arc(x + Math.sin(u * 5 + n + i) * 9 * u + u * 14, y - u * 22, 3 + u * 15, 0, TAU); c.fill(); }
}
// (made small a few times a second and stretched, which is all that something so soft needs)
const clouds = {};
function haze(c, id, x0, x1, y0, y1, much, t) {
  if (much < 0.03) return;
  const m = (clouds[id] ||= { at: -1e9, c: document.createElement("canvas").getContext("2d") }), w = x1 - x0, h = y1 - y0, k = 1 / 12;
  if (Math.abs(t - m.at) > 220) {
    m.at = t; const W_ = Math.ceil(w * k), H_ = Math.ceil(h * k); m.c.setTransform(1, 0, 0, 1, 0, 0);
    // (cleared, and not made anew each time)
    if (m.c.canvas.width != W_ || m.c.canvas.height != H_) { m.c.canvas.width = W_; m.c.canvas.height = H_; } else m.c.clearRect(0, 0, W_, H_);
    const g = glow("rgba(214,217,222,.5)"), n = Math.max(3, Math.round(w / 170));
    m.c.scale(k, k);
    for (let i = 0; i < n; i++) for (const q of [0, 1]) { const r = 330 + ((i * 53) % 90), x = ((i + 0.5) / n) * w + Math.sin(t / 9000 + i * 2 + q) * 34, y = (q ? 0.7 : 0.3) * h + Math.cos(t / 11000 + i + q * 3) * 26; m.c.drawImage(g, x - r / 2, y - r / 2, r, r); }
  }
  c.globalAlpha = Math.min(0.5, much * 0.55);
  c.drawImage(m.c.canvas, x0, y0, w, h);
  c.globalAlpha = 1;
}
function smoke(c, S, L, people, t, seen) {
  for (const p of people) if (p.k == "smoke") cigarette(c, p, t);
  for (const cls in S.haze || {}) {
    if (cls == "up") continue;
    const xs = (L.puffs ||= {})[cls] ||= L.seats.filter((s) => s.smoke && s.cls == cls).map((s) => s.x);
    if (xs.length) haze(c, cls, Math.min(...xs) - 150, Math.max(...xs) + 110, 14, L.W - 14, S.haze[cls], t);
  }
}
const armful = (q, p) => { if (q && q.arms_ != p) Object.defineProperty(q, "arms_", { value: p, writable: true, configurable: true, enumerable: false }); };
// what stands out on the worktops: trays before a meal, glasses and bottles before drinks, something to help yourself to in the night
const TOPS = { trays: [0, 1, 2].map((i) => `<rect x="${-9 + i * 1.2}" y="${-10 + i * 1.2}" width="17" height="20" rx="2" fill="${["#aeb6bf", "#bcc4cc", "#cbd2d9"][i]}" stroke="#0004" stroke-width=".7"/>`).join("") + '<rect x="-3" y="-4" width="7" height="6" rx="1" fill="#e08a3c"/><circle cx="5" cy="6" r="2.400" fill="#fff"/>',
  bread: '<rect x="-9" y="-10" width="18" height="20" rx="5" fill="#a9793f" stroke="#0005"/><path d="M-8 -5H8M-8 0H8M-8 5H8" stroke="#8a5f2e" stroke-width="1"/><ellipse cx="-3" cy="-4" rx="3.800" ry="3" fill="#dcae6b"/><ellipse cx="3" cy="1" rx="3.800" ry="3" fill="#d2a05a"/><ellipse cx="-2" cy="5" rx="3.800" ry="3" fill="#e0b675"/>',
  pots: '<circle cy="-5" r="5.500" fill="#c9d0d7" stroke="#0006"/><circle cy="-5" r="2" fill="#59616d"/><path d="M5 -5h5" stroke="#c9d0d7" stroke-width="2.500"/><circle cy="7" r="5.500" fill="#dfe5ea" stroke="#0006"/><circle cy="7" r="2" fill="#7a4a2b"/><path d="M5 7h5" stroke="#dfe5ea" stroke-width="2.500"/>',
  bottles: '<circle cx="-4" cy="-7" r="3.600" fill="#3f7d53" stroke="#0005"/><circle cx="4" cy="-6" r="3.600" fill="#7c2f34" stroke="#0005"/><circle cx="-3" cy="2" r="3.600" fill="#e6c25a" stroke="#0005"/><circle cx="5" cy="3" r="3.600" fill="#9fd0ea" stroke="#0005"/><circle cx="-4" cy="-7" r="1.200" fill="#fff8"/><circle cx="4" cy="-6" r="1.200" fill="#fff8"/><circle cx="0" cy="10" r="3" fill="#e4f0f8" stroke="#8b949d" stroke-width=".7"/>',
  snacks: '<rect x="-9" y="-11" width="18" height="22" rx="4" fill="#b98a4e" stroke="#0005"/><rect x="-7" y="-9" width="6" height="8" rx="1" fill="#d8574a"/><rect x="1" y="-8" width="6" height="7" rx="1" fill="#4b9be0"/><circle cx="-3" cy="4" r="3.200" fill="#7fb05a"/><circle cx="4" cy="5" r="3.200" fill="#e0913c"/>',
  water: '<circle cx="-3" cy="-6" r="4.200" fill="#9fd0ea" stroke="#0005"/><circle cx="-3" cy="-6" r="1.500" fill="#2f66a8"/><circle cx="4" cy="1" r="3" fill="#fff" stroke="#8b949d" stroke-width=".8"/><circle cx="-2" cy="5" r="3" fill="#fff" stroke="#8b949d" stroke-width=".8"/>',
  cloth: '<rect x="-7" y="-9" width="14" height="17" rx="2" fill="#dfe5ea" stroke="#0003" transform="rotate(12)"/><path d="M-6 -3L7 0M-6 2L6 5" stroke="#8fb4d6" stroke-width="1.500"/>' };
function tops(S) {
  const k = S.svc?.k || S.fine?.k || "";
  if (/meal|snack|dinner|brunch|shop/.test(k)) return ["trays", "bread", "trays", "water", "trays", "bottles"];
  if (/collect|clear/.test(k)) return ["trays", "cloth", "", "trays", "", "cloth"];
  if (k == "tea") return ["pots", "water", "pots", "bread", "pots", "cloth"];
  if (/drinks|after/.test(k)) return ["bottles", "water", "bottles", "bread", "bottles", "water"];
  if (S.hush && !S.wake) return ["snacks", "water", "", "snacks", "water", ""];
  if (["waiting", "boarding"].includes(S.stage)) return ["trays", "", "bottles", "trays", "", "water"];
  if (S.secure || ["ready", "taxi", "takeoff", "taxiin", "climb"].includes(S.stage) && !S.free) return [];
  return ["water", "", "pots", "", "cloth", "bottles"];
}
function worktops(c, S, L, px, seen) {
  // (the front of each worktop that is open to the space by a door)
  const all = (L.tops ||= (L.galleys || (L.boxes || []).filter((b) => b[0] == "gal").map((b) => b.at)).flatMap((g, n) => { const [x, y, w, h] = g, f = Math.min(13, w * 0.16) + 11, k = Math.max(1, Math.floor((h - 10) / 40)); return Array.from({ length: k }, (_, i) => ({ x: g.open == 180 ? x + w - f : x + f, y: y + 5 + ((h - 10) * (i + 0.5)) / k, turn: g.open == 180, i: i + n * 2 })); }));
  const list = tops(S); if (!list.length) return;
  for (const o of all) { const k = list[o.i % list.length]; if (!k || !seen(o.x)) continue; const img = picture(`top ${k}|${px}`, () => TOPS[k], [-14, -14, 28, 28], px); if (img) { c.save(); c.translate(o.x, o.y); if (o.turn) c.rotate(Math.PI); put(c, img, [-14, -14, 28, 28]); c.restore(); } }
}
// a trolley in the aisle
function pushed(c, L, k, px) { const kind = k.k.startsWith("collect") ? "collect" : ["tea", "duty", "meal"].includes(k.k) ? k.k : "drinks", img = picture(`cart ${kind}|${px}`, () => trolley(kind), CART, px); c.save(); c.translate(k.x, L.ay(k.a, k.x)); if (img) put(c, img, CART); c.restore(); }
// what shows over somebody in the dark, or when they want something: a screen or a lamp, a call bell, and crying
function signs(c, p, t, night) {
  if (night && p.st == "seat" && GLOWS[p.k] && !(era && p.k == "film")) put(c, glow(GLOWS[p.k]), [p.x - 66, p.y - 44, 88, 88]);
  if (p.call) { const g = c.createRadialGradient(p.x + 26, p.y, 1, p.x + 26, p.y, 17); g.addColorStop(0, "rgba(255,190,90,.9)"); g.addColorStop(1, "rgba(255,190,90,0)"); c.fillStyle = g; c.beginPath(); c.arc(p.x + 26, p.y, 17, 0, TAU); c.fill(); c.fillStyle = "#ffd48a"; c.beginPath(); c.arc(p.x + 26, p.y, 4.5 + Math.sin(t / 250), 0, TAU); c.fill(); }
  if (p.cry > 0) { c.strokeStyle = "#fff"; c.lineWidth = 2; const a = (t / 700) % 1; c.globalAlpha = 1 - a; c.beginPath(); c.arc(p.x, p.y, 16 + a * 18, 0, TAU); c.stroke(); c.globalAlpha = 1; }
}
// the upper deck: the pilots with their flight engineer, whoever is in the lounge, and the crew there
function upstairs(c, S, L, { t, px, close, picked, lod }) {
  const up = [...S.people, ...S.crew].filter((p) => (p.deck || above(p.x)) && !p.hidden && !["out", "gone"].includes(p.st)), near = who(S, picked), at = (p, f) => { if (!above(p.x)) return f(); c.save(); c.translate(-ABOVE, 0); f(); c.restore(); };
  if (lod) { for (const p of up) { c.fillStyle = p.crew ? "#e2574c" : "#ece7dc"; c.beginPath(); c.arc(above(p.x) ? p.x - ABOVE : p.x, p.y, 20, 0, TAU); c.fill(); } return; }
  for (const p of pilotsOf(S, L, 1)) { if (near == p) chosen(c, p.x, p.y, t); person(c, p, t, px, close); }
  if (!S.pilots) for (const [i, [x, y, rot]] of [[514, 243, 180], [514, 367, 180], [640, 210, 270]].entries()) person(c, { crew: true, pilot: true, id: "pi" + i, item: "sit", act: "", rot, x, y, path: [], top: "#e9ecf2", hair: ["#3a2a20", "#4a3324", "#8b8782"][i], skin: ["#e2b48f", "#c98f66", "#e2b48f"][i] }, t, px, close);
  if (near && up.includes(near)) at(near, () => chosen(c, near.x, near.y, t));
  for (const l of L.lavs) if (above(l.x)) at(l, () => { if (within(S, S.lavs[l.id])) inUse(c, l); c.fillStyle = S.lavs[l.id] ? "#d9574c" : "#aab2bd"; c.fillRect(...l.gap); c.fillStyle = S.lavs[l.id] ? "#ff7a7a" : "#3ecf6e"; c.beginPath(); c.arc(...l.mark, 4, 0, TAU); c.fill(); });
  for (const k of S.carts) if (above(k.x) && k.x != k.home) at(k, () => pushed(c, L, k, px));
  for (const p of [...up].sort((a, b) => (b.st == "seat") - (a.st == "seat") || b.x - a.x)) at(p, () => {
    const o = !p.crew && p.st == "seat" && p.tilt > 0 && L.byId[p.seat], img = o && picture(`back ${L.id} ${o.cls}|${px}`, () => seatBack747(true, clothOf(o)), BACK, px);
    if (img) { c.save(); c.translate(p.x + p.tilt * 10, p.y); put(c, img, BACK); c.restore(); }
    if (p.st != "seat") luggage(c, p, px);
    person(c, p, t, px, close);
  });
  const night = S.dim > 0.015 && !L.smoking ? S.dim : 0;
  if (night) { c.fillStyle = `rgba(10,20,40,${night})`; c.fill((L.above ||= new Path2D(insideUpper))); }
  for (const p of up) if (!p.crew) at(p, () => signs(c, p, t, night));
  if (L.smoking) { for (const p of up) if (p.k == "smoke") cigarette(c, p, t); if (S.haze) haze(c, "up", 900, 1450, 150, 460, S.haze.up, t); }
}
// Everything that draw puts over the still picture, in a line of text: as long as that stays the same, so does the picture. Whatever goes on
// moving by itself is in it by the clock, twenty times a second
const pilotsOf = (S, L, up = 0) => (S.pilots ? S.pilots.filter((p) => !p.hidden && Boolean(p.deck) == Boolean(up)) : up ? [] : plainPilots(L));
// (of a flight from before they were anybody)
const plainPilots = (L) => (L.flying ||= (L.pilots || []).map(([x, y], i) => ({ crew: true, pilot: true, id: "pi" + i, item: "sit", act: "", rot: 180, x, y, path: [], top: "#e9ecf2", hair: i ? "#4a3324" : "#3a2a20", skin: i ? "#c98f66" : "#e2b48f" })));
const names = new WeakMap(); let named = 0;
const nameOf = (img) => { if (!img) return 0; let n = names.get(img); if (!n) names.set(img, (n = ++named)); return n; };
function looks(S, L, still, t, px, close, seen, s, picked) {
  // (to half a pixel, and two degrees)
  const at = (v) => Math.round(v * s * 2), out = [still.n, arrived];
  let runs = S.shake > 0.09 || Boolean(L.smoking) || showing(S);
  const one = (p) => { const f = face(p, t, px, close); out.push(nameOf(f.img), at(p.x), at(p.y), Math.round((p.crew && !p.name ? p.rot : facing(p, t).rot) / 2), p.path.length ? 1 : 0); };
  for (const d of L.doors) out.push(S.door[d.id] ? 1 : 0);
  for (const l of L.lavs) out.push(!S.lavs[l.id] ? 0 : within(S, S.lavs[l.id]) ? 2 : 1);
  out.push(S.dark ? 1 : 0, S.hush || S.reel ? Math.round(blinds(S) * 200) : -1, Math.round((S.dim || 0) * 250), S.wake ? 1 : 0, S.lights);
  for (const k of S.carts) if (k.x != k.home && seen(k.x) && !L.carried) out.push(k.k, at(k.x), k.a);
  for (const p of S.people) {
    if (p.st == "out" || p.st == "gone" || p.hidden || p.deck || !seen(p.x)) continue;
    if (p.call || p.cry > 0) runs = true;
    if (p.st != "seat") { one(p); out.push(p.st, p.bag ? Math.round(p.left * 5) : 0); }
    else if (t - facing(p, t).since <= SETTLE || !still.men.has(p.id)) one(p);
    else if (S.dim > 0.015 && GLOWS[p.k]) out.push(p.id, p.k);
  }
  for (const p of pilotsOf(S, L)) if (seen(p.x)) one(p);
  for (const p of S.people) if (COTS[p.lap?.cot] && seen(p.lap.at[0])) out.push(p.id, p.lap.cot);
  for (const p of S.crew) if (seen(p.x) && !p.deck && !p.hidden) one(p);
  if (S.turn) { if (S.turn.truck) out.push(S.turn.truck.door, at(S.turn.truck.y)); for (const p of S.turn.staff) if (seen(p.x)) one(p); }
  if (runs || picked) out.push(Math.floor(t / 50));
  return out.join();
}
// everything there was on the graphics card is gone: it is all made again
// (what is on the window has been lost, and nothing else: it is put there again)
export const again = () => { for (const s of shown) s.look = null; };
export function forget() { kept.clear(); planes.clear(); held = 0; stills = new WeakMap(); shown.clear(); for (const c of [...lost_]) { under.delete(c); lost_.delete(c); } for (const k in glows) delete glows[k]; for (const k in clouds) delete clouds[k]; for (const L of Object.values(layouts_)) { L.inside = L.outside = L.above = null; } }
const layouts_ = {};
let stills = new WeakMap(); const AROUND = [64, 44, 66, 44], WIDE = [122, 84, 66, 84];
// the dark in the cabin, which stops at its walls; warmer as it comes up in the morning. Gives how dark it is
function dark(c, S, L) {
  const night = S.dim > 0.015 ? S.dim : 0;
  if (!night) return 0;
  c.fillStyle = `rgba(${S.wake && S.lights == "Coming up" ? "58,28,34" : "10,20,40"},${night})`;
  if (L.kin) c.fillRect(0, 0, L.LEN, L.W); else c.fill((L.inside ||= new Path2D(L.built ? insideBuilt(L) : L.suites ? inside777(L) : inside747(L))));
  return night;
}
// The night outside: the skin of the aircraft, its wings and tail go dark with the sky, while what is inside keeps its own light. The windows
// show warm where the blinds are up, and there are the lights at the ends of the wings, red on the left and green on the right, and the tail
function nightfall(c, S, L, g, lod, seen) {
  if (g < 0.02) return;
  if (!L.outside) { L.outside = new Path2D(); L.outside.rect(-9000, -9000, 30000, 18000); if (L.kin) L.outside.rect(0, 0, L.LEN, L.W); else L.outside.addPath(L.inside ||= new Path2D(L.built ? insideBuilt(L) : L.suites ? inside777(L) : inside747(L))); }
  c.fillStyle = `rgba(7,12,24,${0.7 * g})`; c.fill(L.outside, "evenodd");
  if (!lod) {
    const down = blinds(S), list = windowsOf(L), w2 = L.kin ? 13.5 : 12, warm = 0.8 * g * Math.max(0.12, 1 - (S.dim || 0) * 1.7);
    c.fillStyle = `rgba(255,217,158,${warm})`;
    for (let i = 0; i < list.length; i++) { const w = list[i]; if (((i * 61) % 97) / 97 < down * 0.94 || !seen(w.x)) continue; c.save(); c.translate(w.x, w.y); c.rotate((w.tilt * Math.PI) / 180); rr(c, -w2, -3.7, 2 * w2, 7.4, 3); c.fill(); c.restore(); }
  }
  const [, , w2, w3, , far] = L.wing, tip = (w2 + w3) / 2, lamp = (x, y, f, r) => { const h = c.createRadialGradient(x, y, 1, x, y, r); h.addColorStop(0, `rgba(${f},${0.95 * g})`); h.addColorStop(0.25, `rgba(${f},${0.4 * g})`); h.addColorStop(1, `rgba(${f},0)`); c.fillStyle = h; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
  lamp(tip, L.W + 14 + far * 0.86, "255,70,60", 70); lamp(tip, -14 - far * 0.86, "80,255,130", 70); lamp(L.bounds.x1 - 30, L.W / 2, "255,250,235", 60);
}
// the whole aircraft, small, kept for when zooming out goes beyond what there is close up
const under = new WeakMap(), lost_ = new Set();
function small(still, canvas, name) {
  const had = under.get(canvas); if (!still.all || had?.of == name && had.y1 - had.y0 > still.y1 - still.y0 + 20) return;
  const k = Math.min(1, 0.4 / still.s), w = Math.ceil((still.x1 - still.x0) * still.s * k), h = Math.ceil(still.high * k); let u = under.get(canvas); if (!u) lost_.add(canvas), under.set(canvas, (u = { c: document.createElement("canvas").getContext("2d") }));
  if (u.c.canvas.width != w || u.c.canvas.height != h || !u.c.canvas.id) { u.c.canvas.width = w; u.c.canvas.height = h; }
  u.c.setTransform(1, 0, 0, 1, 0, 0); still.put(u.c, still.s * k, -still.x0 * still.s * k, -still.y0 * still.s * k, w); Object.assign(u, { of: name, x0: still.x0, x1: still.x1, y0: still.y0, y1: still.y1 });
}
// What is under and around the aircraft: the concrete of the stand, in slabs, with the line it came in along and the edge of the bay; the asphalt of a
// taxiway; or the sky, with the haze far below and a few clouds. It is part of the still picture, so it costs nothing while it is looked at
const AROUND_ = { stand: "#4b5057", taxi: "#3c4046", sky: "#3d5a78" };
const placeOf = (S) => (["climb", "cruise", "descent", "approach"].includes(S.stage) ? "sky" : ["waiting", "boarding", "parked", "leaving", "turn", "empty"].includes(S.stage) || (S.stage == "ready" && !S.pushed) ? "stand" : "taxi");
function surroundings(c, L, where, a_, b_, ya, yb) {
  const m = L.W / 2, x0 = -1600, x1 = L.LEN + 1800, in_ = (x, q) => x + q > a_ && x - q < b_, n = (i) => { const v = Math.sin(i * 127.1 + 31.7) * 43758.5453; return v - Math.floor(v); };
  if (where == "sky") {
    for (let i = 0; i < 46; i++) { const x = x0 + n(i) * (x1 - x0), y = m + (n(i + 50) - 0.5) * 2600, q = 160 + n(i + 100) * 420, a = 0.05 + n(i + 150) * 0.1; if (!in_(x, q) || y + q < ya || y - q > yb) continue; const g = c.createRadialGradient(x, y, 1, x, y, q); g.addColorStop(0, `rgba(226,236,246,${a.toFixed(3)})`); g.addColorStop(0.55, `rgba(214,227,240,${(a * 0.55).toFixed(3)})`); g.addColorStop(1, "rgba(205,220,236,0)"); c.fillStyle = g; c.beginPath(); c.arc(x, y, q, 0, TAU); c.fill(); }
    return;
  }
  if (where == "stand") {
    // (slabs of seven and a half metres, each a little lighter or darker than the next)
    const d = 375; for (let i = Math.floor(a_ / d); i * d < b_; i++) for (let j = -5; j < 5; j++) { if (m + (j + 1) * d < ya || m + j * d > yb) continue; const v = n(i * 13 + j * 7); c.fillStyle = v > 0.5 ? `rgba(255,255,255,${((v - 0.5) * 0.07).toFixed(3)})` : `rgba(0,0,0,${((0.5 - v) * 0.12).toFixed(3)})`; c.fillRect(i * d, m + j * d, d, d); }
    c.fillStyle = "rgba(20,24,30,.42)"; for (let i = Math.floor(a_ / d); i * d < b_ + 4; i++) c.fillRect(i * d - 2, m - 5 * d, 4, 10 * d); for (let j = -5; j <= 5; j++) c.fillRect(x0, m + j * d - 2, x1 - x0, 4);
  }
  c.fillStyle = where == "stand" ? "#d9b13b" : "#c9a234"; c.fillRect(x0, m - 8, x1 - x0, 16);
}
// the aircraft itself, by its name: read once, and the last few kept
const planes = new Map();
function aircraft(name, svg) {
  let x = planes.get(name); if (x) { planes.delete(name); planes.set(name, x); return x; }
  planes.set(name, (x = native.scene(svg()))); while (planes.size > 4) { const [k, old] = planes.entries().next().value; old.close(); planes.delete(k); } return x;
}
// (the aircraft's own shadow on the ground, softer towards its edge)
function shadow(c, L) { const a = L.bounds.x0 + 60, w = L.bounds.x1 - L.bounds.x0 - 130; for (let i = 0; i < 6; i++) { c.fillStyle = "rgba(0,0,0,.075)"; rr(c, a - 40 + i * 12, -14 - 66 + i * 11, w + 80 - i * 24, L.W + 28 + 132 - i * 22, 90); c.fill(); } }
const windowsOf = (L) => (L.windows ||= (L.built ? windowsBuilt : L.suites ? windows777 : !L.kin ? windows747 : windows320)(L));
export function draw(canvas, S, view, { lod = false, picked = null, t = 0, frame = null, layer = "cabin", calm = false, zooming = false } = {}) {
  era = period(S);
  layouts_[S.cfg.layout + S.cfg.smoking] = L_(S);
  const c = canvas.getContext("2d", { alpha: false }), dpr = canvas.width / canvas.clientWidth || 1, wide = canvas.width, tall = canvas.height, L = L_(S), s = view.k * dpr; let px = fine(view.k, dpr);
  tidy();
  let still = stills.get(canvas); if (!still) { stills.set(canvas, (still = new Still(lod ? "#0e141d" : "#19212e"))); shown.add(still); }
  const where = lod ? "" : placeOf(S); if (!lod) still.bg = AROUND_[where];
  const x0 = view.x - wide / 2 / s - 60, x1 = view.x + wide / 2 / s + 60, seen = (x) => x > x0 && x < x1;
  // the finest there is of the aircraft while a finer one is made
  const big = !L.kin, { W, LEN, view: VIEW } = L, name = layer == "hold" ? `hold ${big ? L.id : L.aircraft}` : `${layer} ${L.id}${L.smoking ? " smoking" : ""}`,
    draws = () => (layer == "hold" ? (L.built ? holdBuilt(L) : L.suites ? hold777(L) : big ? hold747(L) : holdScene(L)) : layer == "upper" ? upper747(L) : L.built ? deckBuilt(L) : L.suites ? deck777(L) : big ? deck747(L) : cabinScene(L));
  // The still picture, made ready to show this view, or moved along to it
  const prepare = (still, view, px, s, more, slowly = false) => {
    still.now = px;
    // (in a browser, where pictures come later, it is made again until they are all there. In the app they are there at once: the clock must not be in the
    // key, or a picture that takes longer than that to make would be begun again for ever)
    const later = !globalThis.native && waits() ? Math.floor(t / 400) : "";
    const bags = layer == "hold" ? S.hold.items.reduce((a, x) => a + (x.st == "in" ? 1 : 0), 0) + S.hold.st + later : "", key = [name, where, px, (S.turn || S.stage == "empty") && !lod ? leftOf(S).length + later : "", bags].join("|"), ends = [L.bounds.x0 - 40, L.bounds.x1 + 40];
    const bare = (c, a, b, ya, yb) => {
      if (!lod) { surroundings(c, L, where, a, b, ya, yb); if (where != "sky" && layer != "upper") shadow(c, L); }
      // the wings, fading away from the aircraft
      const [w0, w1, w2, w3, w4, far] = L.wing;
      if (layer != "upper" && a < w4 && b > w0) for (const up of [-1, 1]) {
        const y = up < 0 ? -14 : W + 14, g = c.createLinearGradient(0, y, 0, y + up * far); g.addColorStop(0, "#8b95a5"); g.addColorStop(1, "#8b95a500");
        c.fillStyle = g; c.beginPath(); c.moveTo(w0, y); c.quadraticCurveTo(w0 + (w1 - w0) * 0.74, y + up * 14, w1, y + up * 60); c.lineTo(w2, y + up * far); c.lineTo(w3, y + up * far); c.lineTo(w4, y); c.closePath(); c.fill();
        // (the pods behind the Convair's wing, which kept the air from breaking away there)
        if (L.frame?.pods) for (const u of [0.3, 0.72]) { const x = w4 + (w3 - w4) * u, v = y + up * far * u; c.fillStyle = `rgba(139,149,165,${1 - u * 0.9})`; c.beginPath(); c.moveTo(x - 150, v); c.bezierCurveTo(x - 90, v - 27, x + 60, v - 25, x + 190, v); c.bezierCurveTo(x + 60, v + 25, x - 90, v + 27, x - 150, v); c.fill(); }
      }
      c.drawScene(aircraft(name, draws), a, ya, b, yb);
      const had = must; must = true;
      try { if (layer == "hold") stowed(c, S, px, lod); else if ((S.turn || S.stage == "empty") && !lod && layer == "cabin") litter(c, S, L, px); } finally { must = had; }
    };
    if (still.fit(key, s, view, wide, tall, ...ends, t, bare, slowly)) { still.of = name; still.men = new Map(); still.px = px; still.close = view.k > 0.62; return !slowly; }
    // (more at a time where they are small)
    if (slowly) { for (let n = native?.slow < 1 ? 1 : still.high < 450 ? 4 : still.high < 800 ? 2 : 1; n > 0; n--) if (still.grow(...ends, bare)) return true; return false; }
    // (whoever is where it is new is put in it again)
    if (still.s == s) for (const [a, b] of still.reach(view, wide, ...ends, bare, more)) for (const [id, m] of still.men || []) if (m.x > a - 220 && m.x < b + 220) still.men.delete(id);
  };
  // Zooming only stretches what there is. Once it has come to rest the picture is made in the new size out of sight, a little with every frame, and
  // takes the place of the other when it is complete. Where the one there is does not reach, a small one of the whole aircraft is under it
  if (!lod) clearOut();
  const calmly = !lod && still.key && still.of == name;
  if (calmly && zooming) {
    if (still.next) { shown.delete(still.next); still.next.free(); still.next = null; }
    if (!still.held) { still.held = true; small(still, canvas, name); }
    px = still.px;
  } else if (calmly && (still.next || still.s != s && still.stale(still.key, s, view, wide, tall, L.bounds.x0 - 40, L.bounds.x1 + 40, t))) {
    still.held = false;
    let next = still.next; if (next && (Math.abs(next.for.k - view.k) > view.k * 0.004 || next.of && next.of != name)) { shown.delete(next); next.free(); next = null; }
    if (!next) { next = still.next = new Still(still.bg); next.for = { ...view }; next.px = px; next.born = t; shown.add(next); native.left = Math.min(native.left, Math.ceil(10 * (native.slow || 1))); }
    const v = next.for, fresh = fine(v.k, dpr), was = native.short, first = !next.strips.length; native.left = Math.min(native.left, Math.ceil(12 * (native.slow || 1))); native.short = false; next.now = fresh;
    // (everybody who will be in it)
    let missing = 0; const all = prepare(next, v, fresh, v.k * dpr, 0, true);
    const hw = wide / 2 / (v.k * dpr), near = (x) => Math.abs(x - v.x) < hw * 1.1 + 80;
    if (!first && layer == "cabin") for (const p of [...S.people, ...S.crew]) if (!p.hidden && !["out", "gone"].includes(p.st) && near(p.x)) { face(p, t, fresh, v.k > 0.62); if (!p.last?.endsWith(`|${fresh}`)) missing++; }
    const late = t - next.born > 900, there = all && !first && (!missing || late);
    if (there && !(layer == "cabin" && seats(next, S, L, t, near, false, false, native.slow < 1 ? 1 : 2))) {
      { still.next = null; shown.delete(still); next.gloom = still.gloom; next.gloomAt = still.gloomAt; still.leave(); stills.set(canvas, (still = next)); }
    }
    native.short = native.short || was || Boolean(still.next); px = still.px;
  } else if (calmly && still.s != s) { still.held = false; px = still.px; } // (only just at rest)
  else { still.held = false; if (still.next) { shown.delete(still.next); still.next.free(); still.next = null; } prepare(still, view, px, s, 1); }
  const close = view.k > 0.62;
  if (!lod && layer == "cabin") seats(still, S, L, t, seen, calm, zooming);

  const shake = !lod && S.shake > 0.09 ? S.shake * 10 * s : 0, ox = Math.round(wide / 2 - view.x * s + Math.sin(t / 47) * shake), oy = Math.round(tall / 2 - view.y * s + Math.sin(t / 61) * shake);
  // (it gets dark over a few seconds, not at once)
  const night_ = S.dark ? 1 : 0; still.gloom = still.gloom == null || Math.abs(t - still.gloomAt) > 4000 ? night_ : still.gloom + Math.max(-1, Math.min(1, night_ - still.gloom)) * (1 - Math.exp(-(t - still.gloomAt) / 1600)); still.gloomAt = t;
  const gloom = Math.abs(still.gloom - night_) < 0.01 ? night_ : still.gloom;
  // nothing in it would look any different: what is on the screen stays. (Once a second it is drawn all the same)
  if (!lod && layer == "cabin") {
    const look = [ox, oy, s, wide, tall, picked, Math.round(gloom * 60)].join() + looks(S, L, still, t, px, close, seen, s, picked);
    if (look == still.look && t - still.drawn < 1000) return false;
    still.look = look; still.drawn = t;
  } else still.look = null;
  c.setTransform(1, 0, 0, 1, 0, 0);
  // (those who move are drawn quickly: at the size they are it cannot be told from the best)
  c.imageSmoothingQuality = "low";
  if (!still.covers(s, ox, oy, wide, tall) && !lod) { c.fillStyle = still.bg; c.fillRect(0, 0, wide, tall); const u = under.get(canvas); if (u?.of == name) c.drawImage(u.c.canvas, ox + u.x0 * s, oy + u.y0 * s, (u.x1 - u.x0) * s, (u.y1 - u.y0) * s); }
  else if (ox + still.x0 * s > 0 || ox + still.x1 * s < wide || oy + still.y0 * s > 0 || oy + still.y1 * s < tall) { c.fillStyle = still.bg; c.fillRect(0, 0, wide, tall); }
  still.put(c, s, ox, oy, wide);
  c.setTransform(s, 0, 0, s, ox, oy);
  if (layer == "hold") { hold(c, S, { picked, t, seen, px, lod }); if (frame) outline(c, view, frame, L.W); return; }

  if (layer == "upper") { upstairs(c, S, L, { t, px, close, picked, lod }); if (frame) outline(c, view, frame, L.W); return; }
  // the doors, and whether each lavatory is locked
  for (const d of L.doors) {
    const y = d.y ? d.y : -14 + (d.in || 0);
    if (S.door[d.id] && d.y && !lod) { const img = picture(`${d.id}|${px}`, () => (L.aisles > 1 || (d.id == "1L" && !L.frame?.crewed) ? BRIDGE : STAIRS), DOORWAY, px); if (img) { c.save(); c.translate(d.x, d.y); put(c, img, DOORWAY); c.restore(); } }
    c.fillStyle = S.door[d.id] ? "#8c8f92" : "#8f97a5"; c.fillRect(d.x - d.w / 2, y + 1, d.w, 12);
    if (!S.door[d.id]) { c.fillStyle = "#0004"; c.fillRect(d.x - d.w / 2, y + 1, 2, 12); c.fillRect(d.x + d.w / 2 - 2, y + 1, 2, 12); }
  }
  // the windows: dark outside, or with the blind down
  if (!lod && (S.dark || S.hush || S.reel)) {
    const down = blinds(S), list = windowsOf(L), w2 = big ? 12 : 13.5;
    for (let i = 0; i < list.length; i++) { const w = list[i], shut = ((i * 61) % 97) / 97 < down * 0.94; if ((!shut && !S.dark) || !seen(w.x)) continue; c.save(); c.translate(w.x, w.y); c.rotate((w.tilt * Math.PI) / 180); c.fillStyle = shut ? "#e6e3dc" : "#141d2e"; rr(c, -w2, -3.7, 2 * w2, 7.4, 3); c.fill(); if (shut) { c.strokeStyle = "#0005"; c.lineWidth = 1; c.stroke(); } c.restore(); }
  }
  // (somebody is in there: the light is off over what one sees of it, the door is shut, and its edge is red)
  for (const l of L.lavs) { const busy = S.lavs[l.id]; if (busy && !above(l.x) && within(S, busy)) inUse(c, l); c.fillStyle = busy ? "#d9574c" : "#aab2bd"; c.fillRect(...l.gap); c.fillStyle = busy ? "#ff7a7a" : "#3ecf6e"; c.beginPath(); c.arc(...l.mark, lod ? 10 : 4, 0, TAU); c.fill(); }
  if (S.turn && !lod) truckAt(c, S, L, px, seen);
  if (S.pushed && S.stage == "ready") tugAt(c, S, L, px, seen);
  const people = S.people.filter((p) => !["out", "gone"].includes(p.st) && !p.hidden && !p.deck && !above(p.x) && seen(p.x));
  if (lod) {
    dark(c, S, L); nightfall(c, S, L, gloom, true, seen);
    for (const p of people) { c.fillStyle = p.call ? "#f0a65a" : p.k == "sleep" ? "#7f93b5" : "#ece7dc"; c.beginPath(); c.arc(p.x, p.y, p.st == "seat" ? 14 : 18, 0, TAU); c.fill(); }
    c.fillStyle = "#dfe5ea"; for (const k of S.carts) if (k.x != k.home && !L.carried && !above(k.x)) c.fillRect(k.x - 36, L.ay(k.a, k.x) - 20, 72, 40);
    for (const p of S.turn?.staff || []) { c.fillStyle = "#f0a65a"; c.beginPath(); c.arc(p.x, p.y, 21, 0, TAU); c.fill(); }
    for (const p of S.crew) if (!p.deck && !p.hidden && !above(p.x)) { c.fillStyle = "#e2574c"; c.beginPath(); c.arc(p.x, p.y, 21, 0, TAU); c.fill(); }
    if (frame) outline(c, view, frame, L.W);
    return;
  }
  const near = who(S, picked);
  if (close) worktops(c, S, L, px, seen);
  // (a crew seat is folded up until somebody sits on it)
  for (const p of S.crew) if (p.item == "sit" && !p.path.length && !p.deck && !p.hidden && seen(p.x)) { const j = L.jumps[p.id]; if (j && Math.abs(j.x - p.x) + Math.abs(j.y - p.y) < 8) turned(c, j, picture(`crew seat|${px}`, () => crewPan, [-18, -20, 34, 40], px), [-18, -20, 34, 40]); }
  for (const p of pilotsOf(S, L)) if (seen(p.x)) { if (near == p) chosen(c, p.x, p.y, t); person(c, p, t, px, close); }
  if (near && !near.deck && !["out", "gone"].includes(near.st) && near.st == "seat") chosen(c, near.x, near.y, t);
  for (const k of S.carts) if (seen(k.x) && k.x != k.home && !L.carried) pushed(c, L, k, px);
  if (near && !near.pilot && !near.deck && near.st != "seat" && !["out", "gone"].includes(near.st)) chosen(c, near.x, near.y, t);
  // (and whoever is just sitting down, until they are settled and in the still picture)
  for (const p of people) if (p.st == "seat" && (t - facing(p, t).since <= SETTLE || !still.men.has(p.id))) person(c, p, t, px, close);
  // (who is in whose arms)
  for (const p of S.people) if (p.st == "led" && p.arms) armful(S.people[+p.carer.slice(1)], p);
  for (const p of people) if (p.st != "seat") { luggage(c, p, px); wheels(c, p, t, px); person(c, p, t, px, close); }
  for (const p of S.people) if (COTS[p.lap?.cot] && seen(p.lap.at[0])) { const img = picture(`${cotLook(p)}|${px}`, () => cot(p), COT, px); if (img) { c.save(); c.translate(...p.lap.at); put(c, img, COT); c.restore(); } }
  for (const [x, y] of curtains(S)) if (seen(x)) { const img = picture(`curtain|${px}`, curtain, CURTAIN, px); if (img) { c.save(); c.translate(x, y); put(c, img, CURTAIN); c.restore(); } }
  for (const p of S.crew) if (seen(p.x) && !p.deck && !p.hidden) { if (near == p && p.st == "seat") chosen(c, p.x, p.y, t); person(c, p, t, px, close); }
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
// The film: a screen at the front of each part of the cabin, rolled up when there is none, and the light of the projector in the ceiling going to it over
// everybody's heads. What is on it changes from shot to shot, and flickers as it did
const SHOTS = [[255, 236, 200], [150, 190, 255], [255, 190, 120], [210, 225, 235], [120, 160, 210], [255, 214, 160], [190, 220, 180], [235, 235, 235]];
function pictures(c, S, L, t, seen) {
  const on = showing(S), stuck = S.reel?.stuck, m = L.W / 2, shot = Math.floor(t / 2600 + Math.sin(t / 9100) * 0.8), h = ((shot * 2654435761) >>> 0) / 2 ** 32;
  const lit = stuck ? 0 : (0.55 + 0.45 * h) * (0.94 + 0.06 * Math.sin(t / 21)), [r, g, b] = SHOTS[Math.floor(h * 97) % SHOTS.length];
  for (const q of L.screens) {
    if (!seen(q.x) && !seen(q.lamp)) continue;
    const half = Math.min(54, L.W * 0.1);
    c.fillStyle = "#14181f"; c.fillRect(q.x - 5, m - half - 3, 7, 2 * half + 6);
    // (the projector, in the ceiling)
    c.globalAlpha = on ? 0.85 : 0.4; c.fillStyle = "#1b2029"; rr(c, q.lamp - 4, m - 13, 34, 26, 4); c.fill(); c.strokeStyle = "#59616e"; c.lineWidth = 1.5; c.stroke(); c.fillStyle = on && lit ? "#fff6dd" : "#59616e"; c.beginPath(); c.arc(q.lamp - 4, m, 4.5, 0, TAU); c.fill(); c.globalAlpha = 1;
    if (!on) continue;
    c.fillStyle = lit ? `rgb(${r * lit | 0},${g * lit | 0},${b * lit | 0})` : "#8f959c"; c.fillRect(q.x - 2, m - half, 6, 2 * half);
    if (!lit) continue;
    c.save(); c.globalCompositeOperation = "lighter";
    const beam = c.createLinearGradient(q.lamp, 0, q.x, 0), a = lit * (L.smoking ? 0.2 : 0.12); beam.addColorStop(0, `rgba(${r},${g},${b},${a * 1.5})`); beam.addColorStop(0.25, `rgba(${r},${g},${b},${a * 0.7})`); beam.addColorStop(1, `rgba(${r},${g},${b},${a * 0.8})`);
    c.fillStyle = beam; c.beginPath(); c.moveTo(q.lamp - 6, m - 3); c.lineTo(q.x + 4, m - half); c.lineTo(q.x + 4, m + half); c.lineTo(q.lamp - 6, m + 3); c.closePath(); c.fill();
    const glow_ = c.createRadialGradient(q.x + 4, m, 8, q.x + 4, m, 180); glow_.addColorStop(0, `rgba(${r},${g},${b},${lit * 0.34})`); glow_.addColorStop(1, `rgba(${r},${g},${b},0)`);
    c.fillStyle = glow_; c.beginPath(); c.arc(q.x + 4, m, 180, -Math.PI / 2, Math.PI / 2); c.fill();
    c.restore();
  }
}
const within = (S, id) => Boolean(id && (S.people[+id.slice(1)] || S.pilots?.find((p) => p.id == id))?.hidden);
const COTS = { up: 1, in: 1 };
// a curtain across an aisle, seen from above: its folds
const CURTAIN = [-8, -30, 16, 60], curtain = () => `<path d="M0 -28q7 3.500 0 7t0 7t0 7t0 7t0 7t0 7t0 7t0 7" fill="none" stroke="#0005" stroke-width="7" stroke-linecap="round" transform="translate(1.500 1.500)"/><path d="M0 -28q7 3.500 0 7t0 7t0 7t0 7t0 7t0 7t0 7t0 7" fill="none" stroke="#4a5a7c" stroke-width="5.500" stroke-linecap="round" stroke-linejoin="round"/><path d="M0 -28q7 3.500 0 7t0 7t0 7t0 7t0 7t0 7t0 7t0 7" fill="none" stroke="#6d7ea3" stroke-width="1.600"/>`;
function inUse(c, l) {
  c.fillStyle = "rgba(22,28,40,.6)"; rr(c, l.x + 3, l.y + 3, l.w - 6, l.h - 6, 3); c.fill();
  const x = l.x + l.w / 2, y = l.y + l.h / 2; c.fillStyle = "#d9574c"; c.beginPath(); c.arc(x, y, 15, 0, TAU); c.fill();
  c.fillStyle = "#fff"; c.beginPath(); c.arc(x, y - 5, 3.6, 0, TAU); c.fill(); rr(c, x - 5, y - 0.5, 10, 9, 3.5); c.fill();
}
const who = (S, id) => id && (S.crew.find((p) => p.id == id) || S.people.find((p) => p.id == id) || S.pilots?.find((p) => p.id == id));
