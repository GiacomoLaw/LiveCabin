// What the app's JavaScript would otherwise have from a browser: a clock, waiting, and something to draw on. Loaded before anything else
import { Canvas, Path2D, picture, scene } from "./canvas.js";

const waits = [];
let n = 0;
globalThis.host = {
  time: 0,
  // whatever it is time for
  turn() {
    for (let i = 0; i < waits.length;)
      if (waits[i].at <= this.time) {
        const w = waits.splice(i, 1)[0];
        w.f(...w.a);
      } else i++;
  },
};
globalThis.performance = { now: () => host.time };
globalThis.setTimeout = (f, ms = 0, ...a) => {
  waits.push({ id: ++n, at: host.time + ms, f, a });
  return n;
};
globalThis.clearTimeout = (id) => {
  const i = waits.findIndex((w) => w.id == id);
  if (i >= 0) waits.splice(i, 1);
};
globalThis.document = { createElement: () => new Canvas() };
globalThis.Path2D = Path2D;
// (the cabin is plain data)
globalThis.structuredClone = (o) => JSON.parse(JSON.stringify(o));
globalThis.native = { left: 30, picture, scene };
// (the engine comes without the world's languages)
Number.prototype.toLocaleString = function () {
  const [a, b] = String(+this).split(".");
  return a.replace(/\B(?=(\d{3})+$)/g, ",") + (b ? "." + b : "");
};
String.prototype.localeCompare = function (o) {
  const a = this.split(/(\d+)/),
    b = String(o).split(/(\d+)/);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i] ?? "",
      y = b[i] ?? "";
    if (x == y) continue;
    return i % 2 ? x - y : x.toLowerCase() < y.toLowerCase() ? -1 : 1;
  }
  return 0;
};
