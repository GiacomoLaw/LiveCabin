// Takes the figures, the galley and the styles of the drawing from PilotCentre's live cabin, so that the people here are the same ones, and
// writes them to web/js/draw/art.js. Only needed again to add a pose:   node tools/build-art.mjs ../pilotcentre
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const from = path.resolve(process.argv[2] || "../pilotcentre"),
  load = (f) => import(pathToFileURL(path.join(from, f)));
globalThis.document ??= { getElementById: () => ({ addEventListener() {} }), addEventListener() {}, querySelectorAll: () => [] };
globalThis.addEventListener ??= () => {};
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { figure } = await load("js/cabin/cabinacts.js"),
  { DEFS } = await load("js/cabin/cabinart.js"),
  { galleyTop } = await load("js/cabin/galleywork.js");

const SEATED = [
    "none",
    "belted",
    "rest",
    "talk",
    "window",
    "scroll",
    "message",
    "book",
    "magazine",
    "music",
    "handfilm",
    "laptop",
    "crossword",
    "draw",
    "eat",
    "eatgreens",
    "snack",
    "drink",
    "sip",
    "grip",
    "sick",
    "sleep",
    "controls",
    "listen",
    "yawn",
    "mobile",
    "tablet",
    "podcast",
    "pictures",
    "sudoku",
    "journal",
    "notes",
    "papers",
    "lunchbox",
    "shoes",
    "cream",
    "stretch",
    "watch",
    "rummage",
    "brushhair",
    "makeup",
    "ears",
    "crumbs",
    "readaloud",
    "toycar",
    "stickers",
    "giggle",
  ],
  STANDING = [
    "none",
    "walk",
    "stow",
    "check",
    "offer",
    "greet",
    "wave",
    "demo",
    "work",
    "prepare",
    "pour",
    "tea",
    "help",
    "collect",
    "coffee",
    "stock",
    "crate",
    "gather",
    "tidyup",
    "talk",
    "list",
    "stretch",
    "hoover",
    "wipedown",
  ],
  SIDED = ["window", "stow"];
// the movements, as places to fill in: how far along (0 to 1) each is decides the frame
const GONE = ["leaf", "rise", "flash", "come"],
  TURNS = ["tilt", "sweep"],
  STILL = ["wide", "turnover", "stow", "upright", "spin", "press"];
const still = (s) =>
  s
    .replace(/<g class="cvm" style="animation-name:cvm-(\w+);[^"]*?--x:([-\d.]+)px;--y:([-\d.]+)px;[^"]*"/g, (_, k, x, y) =>
      GONE.includes(k)
        ? '<g display="none"'
        : STILL.includes(k)
          ? "<g"
          : TURNS.includes(k)
            ? `<g transform="rotate({${x}})"`
            : `<g transform="translate({${x}} {${["nod", "back"].includes(k) ? 0 : y}})"`,
    )
    .replace(/<g class="cv-step cv-step2">/g, '<g transform="translate({-9})"><g transform="translate(4 0)">')
    .replace(/<g class="cv-step">/g, '<g transform="translate({9})"><g transform="translate(-5 0)">')
    .replace(/<g class="cv-voice"[^>]*>.*?<\/g>/g, "")
    .replace(/ style="animation-delay:[^"]*"/g, "")
    .replace(/ class="cv-(hand|sleep)"/g, "")
    .replace(/ class="cv-lit cv-flick"/g, ' class="cv-lit"')
    .replace(/\s+/g, " ");
// (the two groups of a step are closed as two)
const steps = (s) => s.replace(/(<g transform="translate\(\{-?9\}\)"><g transform="translate\(-?\d 0\)"><rect [^>]*\/>)<\/g>/g, "$1</g></g>");
const figures = {};
const make = (item, k, h, long) => {
  const f = figure({ id: "p1", item, place: { k }, top: "#T", hair: "#H", skin: "#S", long, tray: false }, h);
  return { legs: steps(still(f.legs)), top: steps(still(f.top)) };
};
for (const [k, list] of [
  ["seat", SEATED],
  ["stand", STANDING],
])
  for (const item of list)
    for (const h of SIDED.includes(item) ? [-1, 1] : [0])
      for (const long of [false, true]) figures[`${k}.${item}.${h}.${long ? 1 : 0}`] = make(item, k, h, long);
// most of it is the same with long hair, so only what differs is kept: the hair behind the head
for (const id of Object.keys(figures))
  if (id.endsWith(".1")) {
    const a = figures[id.slice(0, -1) + "0"],
      b = figures[id],
      hair = b.top.match(/<ellipse cx="-4" rx="10.500" ry="11.500" fill="#H"\/>/);
    if (hair && b.top.replace(hair[0], "") == a.top) {
      a.top = b.top.replace(hair[0], "[long]");
    }
    delete figures[id];
  }

const css = fs.readFileSync(path.join(from, "css/style.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, ""),
  rules = [];
for (const m of css.matchAll(/(^|\n)(\.(?:s|cv)-[\w-]+(?:,\s*\.(?:s|cv)-[\w-]+)*)\s*\{([^}]*)\}/g))
  if (!/cv-(list|log|story|belts|signs|clear|head2|frame2|scroll|last)\b/.test(m[2]))
    rules.push(
      `${m[2].replace(/\s+/g, "")}{${m[3]
        .replace(/\s+/g, " ")
        .replace(/transition:[^;]*;/g, "")
        .trim()}}`,
    );
const galley = (w) => still(galleyTop({ x: 0, y: 0, w, h: 62 }));
const out = `// Written by tools/build-art.mjs from PilotCentre's live cabin: do not change it here.
// {n} is a movement of n, as far as it has got; #T, #H and #S are the clothes, hair and skin; [long] is long hair.
export const FIGURES = ${JSON.stringify(figures)};
export const DEFS = ${JSON.stringify(DEFS)};
export const CSS = ${JSON.stringify(rules.join(""))};
export const GALLEY = ${JSON.stringify({ short: galley(150), long: galley(230) })};
`;
fs.writeFileSync("web/js/draw/art.js", out);
console.log(`${Object.keys(figures).length} figures, ${Math.round(out.length / 1024)} KB`);
if (/undefined|NaN/.test(out)) console.warn("Something is undefined in it");
