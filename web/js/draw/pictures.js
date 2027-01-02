// Pictures of people and things: made once from SVG (art.js), kept while they are shown, and let go when they take up too much
import { wrap } from "./scene.js";

export const TAU = Math.PI * 2;
export const rr = (c, x, y, w, h, r) => {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
};
// Pictures of people and things together take up no more than this, and go when they have not been shown for longest. The whole aircraft is
// kept only at the size it is being shown.
const STAYS = /^(back |top |crew seat|bed\||duvet\|)/;
export const kept = new Map();
const MOST = 34e6;
export const shown = new Set();
let held = 0,
  tidied = 0;
export const memory = () => ({
  pictures: [...kept.values()].filter((x) => x.img && !x.big).length,
  held: Math.round(held / 1e6),
  aircraft: [...kept.values()].filter((x) => x.img && x.big).reduce((a, x) => a + (x.img.width * x.img.height * 4) / 1e6, 0),
  strips: [...shown].map((s) => (s.strips.length * 384 * s.high * 8) / 1e6),
});
export function tidy() {
  const now = performance.now();
  if (now - tidied < 400) return;
  tidied = now;
  // (what is left over from making them is a great deal, which the browser does not see as such: the app lets the page clear it away)
  if (globalThis.gc && !making && !queue.length && made && now - swept > (made > 25 ? 3500 : now - lately > 2500 ? 8000 : 30000)) {
    made = 0;
    swept = now;
    globalThis.gc({ type: "major", execution: "async" });
  }
  for (const [k, x] of kept)
    if (x.big && x.img && now - x.at > 2500) {
      x.img.close?.();
      kept.delete(k);
    }
  // (never one that is part of what is on the screen, nor the backs and beds of those lying down: without theirs the seat would come up again)
  const used = new Set(),
    sizes = new Set();
  for (const s of shown) {
    sizes.add(s.now);
    for (const m of s.men?.values() || []) used.add(m.f.img);
  }
  // those of a size nothing is shown at any more
  for (const [k, x] of kept)
    if (x.img && !x.big && !sizes.has(x.px) && !used.has(x.img) && now - x.at > 4000) {
      held -= x.size;
      x.img.close?.();
      kept.delete(k);
    }
  if (held < MOST) return;
  for (const [k, x] of [...kept]
    .filter(([k, x]) => x.img && !x.big && !used.has(x.img) && !STAYS.test(k) && now - x.at > 2000)
    .sort((a, b) => a[1].used - b[1].used)) {
    if (held < MOST * 0.75) break;
    held -= x.size;
    x.img.close?.();
    kept.delete(k);
  }
}
// (somebody who is in view is made at once, however many there are: never a stand-in for them)
// (what is drawn in here has to be there at once, and does not wait for a quieter frame)
let must = false;
export const insist = (f) => {
  const was = must;
  must = true;
  try {
    return f();
  } finally {
    must = was;
  }
};
const SIZES = [2.6, 1.8, 1.4, 1.1, 0.8, 0.55];
export let arrived = 0;
// whether some pictures are still being made
export const waits = () => making || queue.length || globalThis.native?.short || globalThis.native?.was;
let made = 0,
  lately = 0,
  swept = 0,
  making = 0,
  clock = 0;
const queue = [];
// a picture by its name; null until it is ready. svg() gives it, box is [x, y, wide, high] and px how fine it is
export function picture(key, svg, box, px, first = false) {
  const had = kept.get(key);
  if (had) {
    had.used = ++clock;
    had.at = performance.now();
    return had.img;
  }
  tidy();
  // (in the app it is made there and then, natively; a great many at once over a few frames)
  const host = globalThis.native;
  // (beyond that, the same one in another size does until then)
  if (host && !first && host.left-- <= 0) {
    host.short = true;
    const like = key.slice(0, key.lastIndexOf("|") + 1);
    for (const q of SIZES) {
      const k = q != px && kept.get(like + q);
      if (k?.img?.width) {
        k.at = performance.now();
        return k.img;
      }
    }
    if (!must) {
      arrived++;
      return null;
    }
  }
  const slot = { px, img: null, at: performance.now(), size: 0, used: ++clock, box, big: first };
  kept.set(key, slot);
  if (host) {
    slot.img = host.picture(svg(), box, px, first);
    arrived++;
    if (!first) held += slot.size = slot.img.width * slot.img.height * 4;
    return slot.img;
  }
  const job = { key, slot, svg, box, px, first };
  first ? queue.unshift(job) : queue.push(job);
  // (those asked for in the same frame are made together)
  if (first) next();
  else if (!soon)
    soon = setTimeout(() => {
      soon = 0;
      next();
    }, 0);
  return null;
}
// What it takes to make a picture is mostly the document around it, so the small ones are made a dozen at a time, side by side in one
const SHEET = 12;
let soon = 0;
function next() {
  while (making < 4 && queue.length) {
    const one = queue.shift(),
      jobs = [one];
    if (!one.first)
      for (let i = 0; i < queue.length && jobs.length < SHEET;)
        if (!queue[i].first && queue[i].px == one.px) jobs.push(queue.splice(i, 1)[0]);
        else i++;
    make(jobs);
  }
}
async function make(jobs) {
  making++;
  const { px, first } = jobs[0],
    size = jobs.map(({ box: [, , w, h] }) => [Math.ceil(w * px), Math.ceil(h * px)]),
    high = Math.max(...size.map((x) => x[1])),
    at = [];
  let wide = 0;
  for (const [w] of size) {
    at.push(wide);
    wide += w + 2;
  }
  try {
    const i = new Image(),
      cells = first
        ? jobs[0].svg()
        : jobs
            .map(
              ({ svg, box: [x, y, w, h] }, n) =>
                `<svg x="${at[n]}" y="0" width="${size[n][0]}" height="${size[n][1]}" viewBox="${x} ${y} ${w} ${h}" preserveAspectRatio="none">${svg()}</svg>`,
            )
            .join("");
    i.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(first ? wrap(cells, jobs[0].box, px) : wrap(cells, [0, 0, wide, high], 1));
    await i.decode();
    if (first) jobs[0].slot.img = await createImageBitmap(i);
    else {
      const all = await createImageBitmap(i);
      await Promise.all(
        jobs.map(async ({ slot }, n) => {
          slot.img = await createImageBitmap(all, at[n], 0, ...size[n]);
          held += slot.size = slot.img.width * slot.img.height * 4;
        }),
      );
      all.close();
    }
    i.src = "";
  } catch {
    for (const { key, slot } of jobs) if (!slot.img) kept.delete(key);
  }
  making--;
  arrived++;
  made += first ? 26 : 1;
  lately = performance.now();
  next();
}
// (one that was let go of is made again as soon as it is asked for)
export const put = (c, img, [x, y, w, h]) => img.width && c.drawImage(img, x, y, w, h);
// how fine: a few steps only, so zooming does not make everything again
export const fine = (k, dpr) => {
  const want = k * dpr;
  return want <= 0.55 ? 0.55 : want <= 0.8 ? 0.8 : want <= 1.1 ? 1.1 : want <= 1.4 ? 1.4 : want <= 1.8 ? 1.8 : 2.6;
};
export const BACK = [-42, -36, 84, 72];
export const turned = (c, p, img, box, slim = 1) => {
  if (img) {
    c.save();
    c.translate(p.x, p.y);
    c.rotate((p.rot * Math.PI) / 180);
    c.scale(1, slim);
    put(c, img, box);
    c.restore();
  }
};
// everything there was on the graphics card is gone: it is all made again
// (what is on the window has been lost, and nothing else: it is put there again)
export const dropPictures = () => {
  kept.clear();
  held = 0;
  shown.clear();
};
export const again = () => {
  for (const s of shown) s.look = null;
};
