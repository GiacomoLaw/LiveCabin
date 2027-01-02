// The hold and what is in it, and the outline of what can be seen
import { compsOf, DOLLY, sides } from "../hold.js";
import { person } from "./figures.js";
import { picture, put, rr } from "./pictures.js";

const shade = (w, h, r, f, more) =>
  `<rect x="${-w / 2 + 1.5}" y="${-h / 2 + 2}" width="${w}" height="${h}" rx="${r}" fill="#0005"/><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${r}" fill="${f}" stroke="#12161d" stroke-width="1.2"/><rect x="${-w / 2 + 1.2}" y="${-h / 2 + 1.2}" width="${w - 2.4}" height="${h * 0.42}" rx="${Math.max(0, r - 1)}" fill="#fff" opacity=".13"/>${more}`;
function piece(x) {
  if (x.uld)
    return `<rect x="-76" y="-120" width="152" height="240" rx="6" class="cv-under"/><rect x="-73" y="-118" width="146" height="236" rx="4" fill="#b9c0c8" stroke="#4b545f" stroke-width="2"/>${[0, 1, 2, 3].map((i) => `<rect x="-67" y="${-111 + i * 56}" width="134" height="52" rx="2" class="cv-cut2" stroke="#7a8492" stroke-width="1"/>`).join("")}<path d="M-73 -118L-58 -103M73 -118L58 -103M-73 118L-58 103M73 118L58 103" stroke="#6d7781" stroke-width="4"/><rect x="-46" y="-22" width="92" height="44" rx="3" fill="#f5f1e6" stroke="#8d959e"/><text x="0" y="-5" style="font:700 17px sans-serif;fill:#1f2f45;text-anchor:middle">${x.what}</text><text x="0" y="13" style="font:600 13px sans-serif;fill:#48505e;text-anchor:middle">${x.kg} kg</text>`;
  if (x.pet)
    return shade(
      52,
      36,
      5,
      "#aab2bd",
      `<rect x="-21" y="-13" width="42" height="26" rx="3" fill="#2a2f3a"/><ellipse cx="-3" cy="0" rx="12" ry="7.500" fill="#8a5d34"/><circle cx="9" cy="0" r="6" fill="#9b6b3e"/><path d="M6 -5L3 -10L10 -6zM6 5L3 10L10 6z" fill="#6b4a32"/>${[-14, -7, 0, 7, 14].map((d) => `<path d="M${d} -13V13" stroke="#cfd5dc" stroke-width="1.300"/>`).join("")}`,
    );
  if (x.what == "Pushchair")
    return shade(
      54,
      26,
      8,
      "#3b4454",
      '<path d="M-24 -13V13M20 -13V13" stroke="#aab2bd" stroke-width="2.500"/><circle cx="-20" cy="-14" r="5" fill="#1c1f25" stroke="#8b949e"/><circle cx="-20" cy="14" r="5" fill="#1c1f25" stroke="#8b949e"/><rect x="-10" y="-9" width="24" height="18" rx="6" fill="#59698a"/>',
    );
  if (x.what == "Golf clubs")
    return shade(
      58,
      19,
      7,
      x.colour,
      '<path d="M-12 -9V9M8 -9V9" stroke="#fff" stroke-opacity=".3" stroke-width="2"/><circle cx="25" cy="-4" r="4" fill="#1c1f25"/><circle cx="26" cy="4" r="4" fill="#4b8fd0"/>',
    );
  if (x.what == "Pair of skis")
    return shade(
      60,
      14,
      6,
      x.colour,
      '<path d="M-26 0H26" stroke="#fff" stroke-opacity=".4" stroke-width="2"/><path d="M-10 -7V7M10 -7V7" stroke="#12161d" stroke-width="3"/>',
    );
  if (x.what == "Surfboard bag") return shade(60, 24, 12, "#cfd5dc", '<path d="M-28 0H28" stroke="#4b8fd0" stroke-width="2.500"/>');
  if (x.what == "Guitar case")
    return `<path d="M-27 0Q-27 -16 -12 -14Q-4 -13 0 -8L26 -5V5L0 8Q-4 13 -12 14Q-27 16 -27 0Z" fill="#23262d" stroke="#0008" stroke-width="1.400"/><path d="M-22 -3Q-20 -10 -12 -9" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="1.500"/>`;
  if (x.cargo)
    return shade(
      53,
      41,
      2,
      x.colour,
      '<path d="M-26 0H26" stroke="#0003" stroke-width="1.200"/><rect x="-26" y="-3.500" width="52" height="7" fill="#e6d3ac" opacity=".7"/><rect x="8" y="6" width="13" height="10" fill="#f5f1e6" stroke="#0004" stroke-width=".6"/><path d="M10 9H19M10 12H16" stroke="#48505e" stroke-width=".9"/>',
    );
  const tag = '<path d="M22 -2L29 4" stroke="#f5f1e6" stroke-width="3.500"/>';
  if (x.what == "Holdall")
    return shade(
      52,
      27,
      11,
      x.colour,
      `<path d="M-13 -13V13M13 -13V13" stroke="#0006" stroke-width="3"/><path d="M-13 -6Q0 -12 13 -6M-13 6Q0 12 13 6" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="2"/>${tag}`,
    );
  if (x.what == "Rucksack")
    return shade(
      48,
      31,
      10,
      x.colour,
      `<rect x="-17" y="-9" width="20" height="18" rx="5" fill="#0003" stroke="#fff" stroke-opacity=".2"/><path d="M8 -14V14" stroke="#0005" stroke-width="2.500"/>${tag}`,
    );
  return shade(
    52,
    33,
    5,
    x.colour,
    `<path d="M-14 -15V15M14 -15V15" stroke="#fff" stroke-opacity=".22" stroke-width="1.600"/><rect x="-8" y="-3" width="16" height="6" rx="3" fill="#12161d"/><rect x="-6" y="-1.800" width="12" height="1.500" rx=".7" fill="#fff" opacity=".35"/>${tag}`,
  );
}
function thing(c, x, px, picked, t) {
  const box = x.uld ? [-80, -124, 160, 248] : [-34, -26, 68, 52],
    lift = x.st == "in" ? (x.to.k || 0) * 3.5 : 0,
    img = picture(`i${x.uld ? x.code : [x.what, x.colour].join()}|${px}`, () => piece(x), box, px);
  c.save();
  c.translate(x.x + lift, x.y - lift);
  if (img) put(c, img, box);
  else {
    c.fillStyle = x.colour;
    rr(c, -x.w / 2 + 3, -x.h / 2 + 2, x.w - 6, x.h - 4, 5);
    c.fill();
  }
  if (picked) {
    c.strokeStyle = "#f0a65a";
    c.lineWidth = 4;
    rr(c, -x.w / 2 - 2, -x.h / 2 - 2, x.w + 4, x.h + 4, 7);
    c.globalAlpha = 0.75 + 0.25 * Math.sin(t / 300);
    c.stroke();
    c.globalAlpha = 1;
  }
  c.restore();
}
const WAGON = [-84, -50, 190, 100];
const wagon =
  '<rect x="-80" y="-44" width="160" height="90" rx="7" fill="#0005"/><path d="M78 0H104" stroke="#aab2bd" stroke-width="6"/><circle cx="102" cy="0" r="4.500" fill="#1c1f25"/><rect x="-78" y="-46" width="156" height="90" rx="6" fill="#6d7681" stroke="#12161d" stroke-width="1.400"/><rect x="-72" y="-40" width="144" height="78" rx="3" fill="#4a525e" stroke="#0006"/><path d="M-36 -40V38M0 -40V38M36 -40V38" stroke="#0004" stroke-width="1.500"/><path d="M-78 -40V38M78 -40V38" stroke="#e3b53c" stroke-width="4"/>';
const TUG = [-10, -44, 130, 88];
const tug =
  '<rect x="2" y="-30" width="112" height="66" rx="10" fill="#0005"/><rect x="8" y="-38" width="26" height="12" rx="5" fill="#1c1f25"/><rect x="8" y="26" width="26" height="12" rx="5" fill="#1c1f25"/><rect x="78" y="-38" width="26" height="12" rx="5" fill="#1c1f25"/><rect x="78" y="26" width="26" height="12" rx="5" fill="#1c1f25"/><rect x="2" y="-32" width="112" height="64" rx="9" class="cv-cut2" stroke="#12161d" stroke-width="1.400"/><rect x="62" y="-26" width="46" height="52" rx="6" fill="#dfe3e8" stroke="#0003"/><path d="M70 -20V20M78 -20V20" stroke="#0002" stroke-width="2"/><rect x="14" y="-24" width="40" height="48" rx="5" fill="#3a414c"/><circle cx="50" cy="-11" r="7" fill="none" stroke="#12161d" stroke-width="3"/><rect x="2" y="-32" width="7" height="64" rx="3" fill="#e3b53c"/>';
// (the bags already in, which stay as they are until the next one comes)
export function stowed(c, S, px, lod) {
  const H = S.hold;
  if (lod) {
    for (const x of H.items)
      if (x.st == "in") {
        c.fillStyle = x.colour;
        c.fillRect(x.x - x.w / 2 + 3, x.y - x.h / 2 + 2, x.w - 6, x.h - 4);
      }
    return;
  }
  // (the ones under others are not seen)
  const top = new Map();
  for (const x of H.items)
    if (x.st == "in") {
      const k = x.to.x + "," + x.to.y;
      top.set(k, [...(top.get(k) || []), x]);
    }
  for (const list of top.values()) for (const x of list) thing(c, x, px, false, 0);
}
export function hold(c, S, { picked, t, seen, px, lod }) {
  const H = S.hold,
    COMPS = compsOf(S),
    [TOP, BOTTOM] = sides(S),
    deep = BOTTOM - TOP;
  for (const k of COMPS) {
    const open = H.doors[k.id];
    if (!open) {
      c.fillStyle = "#8f97a5";
      c.fillRect(k.door - k.w / 2, -13, k.w, 9);
      c.fillStyle = "#0004";
      c.fillRect(k.door - k.w / 2, -13, 2, 9);
      c.fillRect(k.door + k.w / 2 - 2, -13, 2, 9);
      continue;
    }
    c.fillStyle = "#9aa3ae";
    c.fillRect(k.door - k.w / 2, -16, k.w, TOP + 12);
    c.fillStyle = "#0002";
    c.fillRect(k.door - k.w / 2, -16, 4, TOP + 8);
    c.fillRect(k.door + k.w / 2 - 4, -16, 4, TOP + 8);
    if (lod) continue;
    // the loader, and the dollies with their tug
    const mine = H.items.filter((x) => x.comp == k.id),
      on = H.st != "unloading" && !H.off,
      big = H.uld && k.id != "bulk",
      w = big ? 172 : 64,
      y0 = big ? DOLLY + 126 : DOLLY + 48,
      y1 = 16;
    c.fillStyle = "#0005";
    rr(c, k.door - w / 2 - 14, y0 - 4, w + 32, y1 - y0 + 12, 9);
    c.fill();
    c.fillStyle = "#1c1f25";
    for (const y of [y0 + 14, y1 - 50])
      for (const x of [k.door - w / 2 - 17, k.door + w / 2 + 6]) {
        rr(c, x, y, 11, 30, 4);
        c.fill();
      }
    let g = c.createLinearGradient(k.door - w / 2 - 12, 0, k.door + w / 2 + 12, 0);
    g.addColorStop(0, "#f0c659");
    g.addColorStop(0.5, "#dba92c");
    g.addColorStop(1, "#b98718");
    c.fillStyle = g;
    rr(c, k.door - w / 2 - 12, y0, w + 24, y1 - y0, 7);
    c.fill();
    c.strokeStyle = "#12161d";
    c.lineWidth = 1.4;
    c.stroke();
    c.fillStyle = "#2a2f38";
    c.fillRect(k.door - w / 2, y0 + 5, w, y1 - y0 - 10);
    c.save();
    c.beginPath();
    c.rect(k.door - w / 2, y0 + 5, w, y1 - y0 - 10);
    c.clip();
    c.strokeStyle = "#ffffff1f";
    c.lineWidth = 2;
    for (let y = y0 - 16 + ((((t / 14) % 16) * (on ? 1 : -1) + 16) % 16); y < y1; y += 16) {
      c.beginPath();
      c.moveTo(k.door - w / 2, y);
      c.lineTo(k.door + w / 2, y);
      c.stroke();
    }
    c.restore();
    const out = mine.filter((x) => x.st == (on ? "wait" : "out"));
    if (big) out.slice(0, 2).forEach((x, i) => thing(c, { ...x, st: "", x: k.door + 196 + i * 164, y: DOLLY + 24 }, px, x.id == picked, t));
    else {
      const n = k.id == "bulk" ? 1 : 3,
        art = picture(`wagon|${px}`, () => wagon, WAGON, px),
        pull = picture(`tug|${px}`, () => tug, TUG, px);
      for (let i = 0; i < n; i++) {
        const x = k.door + i * 184;
        c.save();
        c.translate(x, DOLLY - 4);
        if (art) put(c, art, WAGON);
        c.restore();
        out.slice(i * 12, (i + 1) * 12).forEach((b, j) => {
          const l = Math.floor(j / 6);
          c.save();
          c.translate(x - 46 + (j % 3) * 46 + l * 3, DOLLY - 22 + (Math.floor(j / 3) % 2) * 37 - l * 3);
          c.scale(0.8, 0.95);
          thing(c, { ...b, st: "", x: 0, y: 0 }, px, false, t);
          c.restore();
        });
      }
      c.save();
      c.translate(k.door + n * 184 - 76, DOLLY - 4);
      if (pull) put(c, pull, TUG);
      c.restore();
    }
  }
  if (lod) {
    for (const x of H.items)
      if (x.st == "go") {
        c.fillStyle = x.colour;
        c.fillRect(x.x - x.w / 2 + 3, x.y - x.h / 2 + 2, x.w - 6, x.h - 4);
      }
    return;
  }
  for (const x of H.items) if (x.st == "in" && x.id == picked) thing(c, x, px, true, t);
  for (const x of H.items) if (x.st == "go" && seen(x.x)) thing(c, x, px, x.id == picked, t);
  // those who load it: one at the dollies, one who stows each piece as it comes
  for (const [i, k] of COMPS.entries()) {
    if (!H.doors[k.id]) continue;
    const big = H.uld && k.id != "bulk",
      going = H.items.filter((x) => x.comp == k.id && x.st == "go"),
      x = going.filter((x) => x.y > TOP - 20)[0],
      who = { crew: true, vest: true, top: "#e8722a", hair: "#3a2a20", long: false, act: "" };
    const lone = {
      ...who,
      id: "lo" + i,
      skin: ["#e2b48f", "#8a5a3a", "#c98f66"][i],
      item: "",
      path: [],
      x: k.door - (big ? 118 : 56),
      y: big ? -70 : DOLLY + 44,
      rot: big ? 0 : -40,
    };
    lone.act = "Checking";
    person(c, lone, t, px, true);
    const left = x?.path[0]?.[0] < x?.x,
      away = big ? 100 : 46,
      at = x ? [x.x + (left ? away : -away) * (x.path.length > 1 || Math.abs(x.path[0]?.[0] - x.x) > 5 ? 1 : 0.9), x.y] : [k.door + 20, 200];
    person(
      c,
      {
        ...who,
        id: "in" + i,
        skin: ["#c98f66", "#e2b48f", "#744a31"][i],
        item: "galley",
        path: x ? [1] : [],
        x: Math.max(k.x0 + 14, Math.min(k.x1 - 14, at[0])),
        y: Math.max(TOP + 16, at[1]),
        rot: left ? 180 : 0,
      },
      t,
      px,
      true,
    );
  }
  // the net over it all, once the doors are shut
  if (H.st == "stowed")
    for (const k of COMPS) {
      const own = H.items.filter((x) => x.comp == k.id && !x.uld);
      if (!own.length) continue;
      const a = Math.min(...own.map((x) => x.x)) - 34,
        b = Math.max(...own.map((x) => x.x)) + 34;
      c.save();
      c.beginPath();
      c.rect(a, TOP - 4, b - a, deep + 8);
      c.clip();
      c.strokeStyle = "#1b202990";
      c.lineWidth = 1.6;
      c.beginPath();
      for (let x = a - deep; x < b + deep; x += 24) {
        c.moveTo(x, TOP - 4);
        c.lineTo(x + deep, TOP + deep + 4);
        c.moveTo(x + deep, TOP - 4);
        c.lineTo(x, TOP + deep + 4);
      }
      c.stroke();
      c.restore();
    }
}
export function outline(c, view, f, W) {
  c.strokeStyle = "#f0a65a";
  c.lineWidth = 2.5 / view.k;
  c.fillStyle = "#f0a65a1c";
  rr(c, f.x0, -24, f.x1 - f.x0, W + 48, 12);
  c.fill();
  c.stroke();
}
// Everything that draw puts over the still picture, in a line of text: as long as that stays the same, so does the picture. Whatever goes on
// moving by itself is in it by the clock, twenty times a second
export const pilotsOf = (S, L, up = 0) => (S.pilots ? S.pilots.filter((p) => !p.hidden && Boolean(p.deck) == Boolean(up)) : up ? [] : plainPilots(L));
// (of a flight from before they were anybody)
const plainPilots = (L) =>
  (L.flying ||= (L.pilots || []).map(([x, y], i) => ({
    crew: true,
    pilot: true,
    id: "pi" + i,
    item: "sit",
    act: "",
    rot: 180,
    x,
    y,
    path: [],
    top: "#e9ecf2",
    hair: i ? "#4a3324" : "#3a2a20",
    skin: i ? "#c98f66" : "#e2b48f",
  })));
export const who = (S, id) => id && (S.crew.find((p) => p.id == id) || S.people.find((p) => p.id == id) || S.pilots?.find((p) => p.id == id));
