// A canvas without a browser, as much of one as draw.js and still.js use. What is drawn goes into one long list of numbers, which the app (native/
// Painter.cs) draws with the graphics card. 32-bit numbers, as they are what Direct2D takes.

export const buffer = new SharedArrayBuffer(4 * 1.5e6);
const out = new Float32Array(buffer);
// [0] how many numbers there are, [1] how many pieces of text go with them
let n = 2,
  last = 0;
export const strings = [];
const OP = {
  target: 1,
  make: 2,
  free: 3,
  picture: 4,
  matrix: 5,
  shape: 6,
  image: 7,
  clip: 8,
  unclip: 9,
  gradient: 10,
  path: 11,
  clear: 12,
  forget: 13,
  scene: 14,
  play: 15,
  drop: 16,
};
const put = (...v) => {
  for (let i = 0; i < v.length; i++) out[n++] = v[i];
};
export const begin = () => {
  n = 2;
  last = 0;
  strings.length = 0;
  now = [NaN];
};
export const end = () => {
  out[0] = n;
  out[1] = strings.length;
  return n > 2;
};
const colours = new Map();
function colour(s) {
  let c = colours.get(s);
  if (c) return c;
  if (s[0] == "#") {
    const k = s.length <= 5 ? 1 : 2,
      h = (i) => parseInt(k == 1 ? s[i + 1] + s[i + 1] : s.substr(1 + i * 2, 2), 16) / 255,
      a = s.length == 5 || s.length == 9;
    c = [h(0), h(1), h(2), a ? h(3) : 1];
  } else {
    const v = s
      .slice(s.indexOf("(") + 1, -1)
      .split(",")
      .map(Number);
    c = [v[0] / 255, v[1] / 255, v[2] / 255, v[3] ?? 1];
  }
  if (colours.size > 4000) colours.clear();
  colours.set(s, c);
  return c;
}
// gradients are made once for as long as they look the same
const shades = new Map();
let named = 0;
class Gradient {
  constructor(round, at) {
    this.round = round;
    this.at = at;
    this.stops = [];
  }
  addColorStop(o, c) {
    this.stops.push(o, ...colour(c));
  }
  get id() {
    const key = (this.round ? "r" : "l") + [...this.at, ...this.stops].map((v) => Math.round(v * 500)).join();
    let id = shades.get(key);
    if (id) {
      shades.delete(key);
      shades.set(key, id);
      return id;
    }
    if (shades.size > 90) {
      const [k, old] = shades.entries().next().value;
      shades.delete(k);
      put(OP.forget, 1, old);
    }
    shades.set(key, (id = ++named));
    put(OP.gradient, id, this.round ? 1 : 0, ...this.at, this.stops.length / 5, ...this.stops);
    return id;
  }
}
// M L Q C Z, by their own codes, each followed by its numbers
class Line {
  constructor() {
    this.d = [];
    this.one = null;
    this.x = this.y = this.sx = this.sy = 0;
  }
  more() {
    const o = this.one;
    if (!o) return;
    this.one = null;
    if (o[0] == 1) this.round_(...o.slice(1));
    else if (o[0] == 2) this.oval_(...o.slice(1), 0, 2 * Math.PI, false);
    else this.box_(...o.slice(1));
  }
  simple(o) {
    if (this.d.length || this.one) {
      this.more();
      const was = this.d;
      this.one = o;
      this.more();
    } else this.one = o;
  }
  moveTo(x, y) {
    this.more();
    this.d.push(77, x, y);
    this.x = this.sx = x;
    this.y = this.sy = y;
  }
  lineTo(x, y) {
    this.more();
    this.d.push(this.d.length ? 76 : 77, x, y);
    this.x = x;
    this.y = y;
  }
  quadraticCurveTo(a, b, x, y) {
    this.more();
    this.d.push(81, a, b, x, y);
    this.x = x;
    this.y = y;
  }
  bezierCurveTo(a, b, e, f, x, y) {
    this.more();
    this.d.push(67, a, b, e, f, x, y);
    this.x = x;
    this.y = y;
  }
  closePath() {
    this.more();
    this.d.push(90);
    this.x = this.sx;
    this.y = this.sy;
  }
  rect(x, y, w, h) {
    this.simple([0, x, y, w, h]);
  }
  roundRect(x, y, w, h, r) {
    this.simple([1, x, y, w, h, r]);
  }
  arc(x, y, r, a = 0, b = 2 * Math.PI, back = false) {
    if (Math.abs(b - a) >= 6.283) this.simple([2, x, y, r, r]);
    else {
      this.more();
      this.oval_(x, y, r, r, a, b, back);
    }
  }
  ellipse(x, y, rx, ry, turn, a, b) {
    if (turn || Math.abs(b - a) < 6.283) throw Error("only whole ellipses");
    this.simple([2, x, y, rx, ry]);
  }
  box_(x, y, w, h) {
    this.d.push(77, x, y, 76, x + w, y, 76, x + w, y + h, 76, x, y + h, 90);
    this.x = this.sx = x;
    this.y = this.sy = y;
  }
  round_(x, y, w, h, r) {
    const k = r * 0.5523;
    this.d.push(
      77,
      x + r,
      y,
      76,
      x + w - r,
      y,
      67,
      x + w - r + k,
      y,
      x + w,
      y + r - k,
      x + w,
      y + r,
      76,
      x + w,
      y + h - r,
      67,
      x + w,
      y + h - r + k,
      x + w - r + k,
      y + h,
      x + w - r,
      y + h,
      76,
      x + r,
      y + h,
      67,
      x + r - k,
      y + h,
      x,
      y + h - r + k,
      x,
      y + h - r,
      76,
      x,
      y + r,
      67,
      x,
      y + r - k,
      x + r - k,
      y,
      x + r,
      y,
      90,
    );
  }
  oval_(x, y, rx, ry, a, b, back) {
    let d = b - a;
    if (back && d > 0) d -= 2 * Math.PI;
    if (!back && d < 0) d += 2 * Math.PI;
    const m = Math.max(1, Math.ceil(Math.abs(d) / (Math.PI / 2) - 1e-6)),
      h = d / m,
      k = (4 / 3) * Math.tan(h / 4);
    this.d.push(this.d.length && this.d.at(-1) != 90 ? 76 : 77, x + rx * Math.cos(a), y + ry * Math.sin(a));
    for (let i = 0; i < m; i++) {
      const p = a + i * h,
        e = p + h;
      this.d.push(
        67,
        x + rx * (Math.cos(p) - k * Math.sin(p)),
        y + ry * (Math.sin(p) + k * Math.cos(p)),
        x + rx * (Math.cos(e) + k * Math.sin(e)),
        y + ry * (Math.sin(e) - k * Math.cos(e)),
        x + rx * Math.cos(e),
        y + ry * Math.sin(e),
      );
    }
    if (Math.abs(d) >= 6.283) this.d.push(90);
  }
}
// kept by the app too, once they have been used. May be made of an SVG path
let lines = 0;
export class Path2D extends Line {
  constructor(s) {
    super();
    this.svg = s ? [s] : [];
  }
  addPath(p) {
    p.more();
    this.d.push(...p.d);
    this.svg.push(...p.svg);
  }
  ready() {
    if (this.id) return this.id;
    this.more();
    this.id = ++lines;
    put(OP.path, this.id, this.svg.length, this.d.length, ...this.d);
    strings.push(...this.svg);
    return this.id;
  }
}
let now = [NaN],
  images = 0;
class Context {
  constructor(canvas) {
    this.canvas = canvas;
    this.back = [];
    this.reset();
  }
  reset() {
    this.m = [1, 0, 0, 1, 0, 0];
    this.fillStyle = this.strokeStyle = "#000";
    this.lineWidth = 1;
    this.globalAlpha = 1;
    this.line = new Line();
    this.clips = 0;
    this.globalCompositeOperation = "source-over";
    this.back.length = 0;
  }
  save() {
    this.back.push([this.m, this.fillStyle, this.strokeStyle, this.lineWidth, this.globalAlpha, this.clips, this.globalCompositeOperation]);
  }
  restore() {
    const b = this.back.pop();
    if (!b) return;
    const clips = this.clips;
    [this.m, this.fillStyle, this.strokeStyle, this.lineWidth, this.globalAlpha, this.clips, this.globalCompositeOperation] = b;
    if (clips > this.clips) {
      this.here();
      for (let i = this.clips; i < clips; i++) put(OP.unclip);
    }
  }
  setTransform(a, b, c, d, e, f) {
    this.m = [a, b, c, d, e, f];
  }
  transform(a, b, c, d, e, f) {
    const m = this.m;
    this.m = [
      m[0] * a + m[2] * b,
      m[1] * a + m[3] * b,
      m[0] * c + m[2] * d,
      m[1] * c + m[3] * d,
      m[0] * e + m[2] * f + m[4],
      m[1] * e + m[3] * f + m[5],
    ];
  }
  translate(x, y) {
    this.transform(1, 0, 0, 1, x, y);
  }
  scale(x, y) {
    this.transform(x, 0, 0, y, 0, 0);
  }
  rotate(a) {
    const c = Math.cos(a),
      s = Math.sin(a);
    this.transform(c, s, -s, c, 0, 0);
  }
  // onto this one, and in its own place
  here() {
    if (last != this.canvas.id) {
      put(OP.target, (last = this.canvas.id));
      now = [NaN];
    }
    const m = this.m;
    if (m[0] != now[0] || m[1] != now[1] || m[2] != now[2] || m[3] != now[3] || m[4] != now[4] || m[5] != now[5]) {
      put(OP.matrix, ...m);
      now = m;
    }
  }
  beginPath() {
    this.line = new Line();
  }
  moveTo(x, y) {
    this.line.moveTo(x, y);
  }
  lineTo(x, y) {
    this.line.lineTo(x, y);
  }
  quadraticCurveTo(...a) {
    this.line.quadraticCurveTo(...a);
  }
  bezierCurveTo(...a) {
    this.line.bezierCurveTo(...a);
  }
  closePath() {
    this.line.closePath();
  }
  rect(...a) {
    this.line.rect(...a);
  }
  roundRect(...a) {
    this.line.roundRect(...a);
  }
  arc(...a) {
    this.line.arc(...a);
  }
  ellipse(...a) {
    this.line.ellipse(...a);
  }
  // kind (0 box, 1 round box, 2 oval, 3 path, 4 one that is kept), 0 filled or the width of its line, what with, how opaque
  shape(l, paint, wide, odd = false) {
    const g = paint instanceof Gradient ? paint.id : 0,
      kept = l instanceof Path2D && l.ready(),
      c = g ? [0, 0, 0, this.globalAlpha] : colour(paint),
      a = g ? c[3] : c[3] * this.globalAlpha;
    this.here();
    if (kept) return put(OP.shape, 4, wide, g, c[0], c[1], c[2], a, odd ? 1 : 0, 1, kept);
    if (l.one) {
      const [k, ...v] = l.one;
      return put(OP.shape, k, wide, g, c[0], c[1], c[2], a, 0, v.length, ...v);
    }
    if (l.d.length) put(OP.shape, 3, wide, g, c[0], c[1], c[2], a, odd ? 1 : 0, l.d.length, ...l.d);
  }
  fill(a, b) {
    const l = a instanceof Line ? a : this.line;
    this.shape(l, this.fillStyle, 0, a == "evenodd" || b == "evenodd");
  }
  stroke(a) {
    this.shape(a instanceof Line ? a : this.line, this.strokeStyle, this.lineWidth);
  }
  fillRect(x, y, w, h) {
    const l = new Line();
    l.one = [0, x, y, w, h];
    this.shape(l, this.fillStyle, 0);
  }
  clearRect(x, y, w, h) {
    this.here();
    put(OP.clear, x, y, w, h);
  }
  clip() {
    const o = this.line.one;
    if (!o || o[0]) throw Error("only boxes can be clipped to");
    this.here();
    put(OP.clip, ...o.slice(1));
    this.clips++;
  }
  // a scene (below), of which only what is in this box is wanted
  drawScene(x, a, b, e, f) {
    if (!x.id) return;
    this.here();
    put(OP.play, x.id, a, b, e, f);
  }
  createLinearGradient(a, b, c, d) {
    return new Gradient(false, [a, b, c, d]);
  }
  createRadialGradient(a, b, r0, x, y, r) {
    return new Gradient(true, [x, y, r, r]);
  }
  drawImage(i, ...v) {
    const id = i.canvas ? i.canvas.id : i.id;
    if (!id || !i.width) return;
    this.here();
    if (v.length == 2) put(OP.image, id, this.globalAlpha, 0, 0, i.width, i.height, v[0], v[1], i.width, i.height);
    else if (v.length == 4) put(OP.image, id, this.globalAlpha, 0, 0, i.width, i.height, ...v);
    else put(OP.image, id, this.globalAlpha, ...v);
  }
}
// what can be drawn on. The window's own are given an id by the app: 1 is the cabin, 2 the strip
export class Canvas {
  #w = 0;
  #h = 0;
  #c = null;
  constructor(id = 0) {
    this.id = id;
    this.own = !id;
    this.clientWidth = this.clientHeight = 0;
  }
  get width() {
    return this.#w;
  }
  set width(v) {
    this.#w = v;
    this.again();
  }
  get height() {
    return this.#h;
  }
  set height(v) {
    this.#h = v;
    this.again();
  }
  again() {
    this.#c?.reset();
    if (!this.own) return;
    if (this.id) put(OP.free, this.id);
    this.id = 0;
    if (this.#w && this.#h) {
      this.id = 100 + ++images;
      put(OP.make, this.id, this.#w, this.#h);
      if (last == this.id) last = 0;
    }
  }
  getContext() {
    return (this.#c ||= new Context(this));
  }
  // (when what was on the graphics card is gone)
  lost() {
    this.#w = this.#h = 0;
    this.id = this.own ? 0 : this.id;
  }
}
// a picture made of SVG. box is what of it is shown, and px how fine
export function picture(svg, [x, y, w, h], px, big) {
  const id = 100 + ++images,
    width = Math.ceil(w * px),
    height = Math.ceil(h * px);
  // (one with nothing in it shows nothing, and is no reason to stop)
  strings.push(typeof svg == "string" && svg ? svg : "<g></g>");
  put(OP.picture, id, x, y, w, h, width, height, big ? 1 : 0);
  return {
    id,
    width,
    height,
    close() {
      if (!this.id) return;
      put(OP.free, this.id);
      this.id = this.width = this.height = 0;
    },
  };
}
// A drawing that is read once, and then drawn from at any size, as much of it as is asked for
let scenes_ = 0;
export function scene(svg) {
  const id = ++scenes_;
  strings.push(svg);
  put(OP.scene, id);
  return {
    id,
    close() {
      if (this.id) put(OP.drop, this.id);
      this.id = 0;
    },
  };
}
export function lost() {
  shades.clear();
  lines += 1000;
  now = [NaN];
}
