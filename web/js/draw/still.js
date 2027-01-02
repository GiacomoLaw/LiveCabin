// What does not move, kept as a finished picture at exactly the size it is shown, so that a frame is little more than putting it on the
// screen. It is in strips side by side: changing one person touches one strip, and only those in view are drawn. Where the whole aircraft would be
// too much there are strips for what is around the view: as that moves, one is added at the edge it moves towards, and the others stay as they are.

const STRIP = 256;
const MOST = 5.5e6;
const OVER = 220;
const highOf = (s, h) => Math.ceil((2 * (h / 2 / s) + OVER) * s);
// whether a still picture at this size has all of the aircraft
const whole = (s, h, x0, x1) => (x1 - x0) * s * highOf(s, h) <= MOST;
const old = [];
export const clearOut = (n = 1) => {
  while (n-- > 0 && old.length) {
    const x = old.pop();
    for (const k of ["bare", "full"]) if (x[k]) x[k].canvas.width = 0;
  }
};
export class Still {
  constructor(bg) {
    this.bg = bg;
    this.strips = [];
    this.spare = [];
    this.key = null;
    this.n = 0;
    this.s = 0;
    this.last = 0;
    this.since = 0;
    this.i = 0;
  }
  // the first and the last strip (not included) that reach from a to b
  span(s, a, b) {
    return [Math.floor((a * s) / STRIP), Math.ceil((b * s) / STRIP)];
  }
  // whether it has to be made again to show this: it is of something else or of another size, or what is in view is nowhere near it
  stale(key, s, view, w, h, x0, x1, t) {
    if (s != this.last) {
      this.last = s;
      this.since = t;
    }
    const hw = w / 2 / s,
      hh = h / 2 / s,
      off = this.s / s,
      [a, b] = this.span(s, Math.max(view.x - hw, x0), Math.min(view.x + hw, x1)),
      gone = this.s == s && (view.y - hh < this.y0 - 0.5 || view.y + hh > this.y1 + 0.5 || a > this.i + this.strips.length || b < this.i);
    return !(this.key == key && !gone && (this.s == s || (t - this.since < 130 && off > 0.7 && off < 1.45)));
  }
  // one strip, by its number along the aircraft, with the still part on it. bare(c, a, b) draws that part, of which only what is from a to b is seen
  make(i, bare) {
    const { s, high } = this,
      x = this.spare.pop() || {};
    for (const k of ["bare", "full"]) {
      x[k] ||= document.createElement("canvas").getContext("2d", { alpha: false });
      if (x[k].canvas.width != STRIP || x[k].canvas.height != high) {
        x[k].canvas.width = STRIP;
        x[k].canvas.height = high;
      }
      x[k].imageSmoothingQuality = "high";
    }
    x.bare.setTransform(1, 0, 0, 1, 0, 0);
    x.bare.fillStyle = this.bg;
    x.bare.fillRect(0, 0, STRIP, high);
    x.bare.setTransform(s, 0, 0, s, -i * STRIP, -this.y0 * s);
    bare(x.bare, (i * STRIP) / s, ((i + 1) * STRIP) / s, this.y0, this.y1);
    x.full.setTransform(1, 0, 0, 1, 0, 0);
    x.full.drawImage(x.bare.canvas, 0, 0);
    return x;
  }
  ends(x0, x1) {
    const { i, s } = this;
    this.x0 = (i * STRIP) / s;
    this.x1 = ((i + this.strips.length) * STRIP) / s;
    this.all = this.x0 <= x0 + 1 && this.x1 >= x1 - 1;
    this.n++;
  }
  // Made again when it is stale. Says whether it was
  // (slowly: only the middle of it, and the rest with grow, which adds one strip a time and says whether that was all)
  fit(key, s, view, w, h, x0, x1, t, bare, slowly = false) {
    if (!this.stale(key, s, view, w, h, x0, x1, t)) return false;
    const hw = w / 2 / s,
      hh = h / 2 / s,
      high = highOf(s, h),
      all = whole(s, h, x0, x1);
    if (high != this.high) this.free();
    this.spare.push(...this.strips);
    this.strips = [];
    Object.assign(this, { key, s, high, y0: Math.floor((view.y - hh - OVER / 2) * s) / s });
    this.y1 = this.y0 + high / s;
    let [a, b] = (this.want = all ? this.span(s, x0, x1) : this.span(s, Math.max(x0, view.x - hw * 1.1), Math.min(x1, view.x + hw * 1.1)));
    if (slowly) {
      a = Math.max(a, Math.min(b - 1, Math.floor((view.x * s) / STRIP)));
      b = a + 1;
    }
    this.i = a;
    for (let i = a; i < b; i++) this.strips.push(this.make(i, bare));
    this.ends(x0, x1);
    this.clear(4);
    return true;
  }
  grow(x0, x1, bare) {
    const [a, b] = this.want,
      end = this.i + this.strips.length;
    if (this.i <= a && end >= b) return true;
    if (end < b && (this.i <= a || b - end >= this.i - a)) this.strips.push(this.make(end, bare));
    else {
      this.strips.unshift(this.make(this.i - 1, bare));
      this.i--;
    }
    this.ends(x0, x1);
    return this.i <= a && this.i + this.strips.length >= b;
  }
  // What has come into view is added, and one strip more for each time it is asked, to where the view may go next; what is far behind is let go of.
  // Gives what was added: [from, to] along the aircraft
  reach(view, w, x0, x1, bare, more = 1) {
    if (this.all || !this.strips.length) return [];
    const { s } = this,
      hw = w / 2 / s,
      at = (k) => this.span(s, Math.max(x0, view.x - hw * k), Math.min(x1, view.x + hw * k)),
      [a, b] = at(1),
      [wa, wb] = at(2.1),
      [fa, fb] = at(3),
      new_ = [],
      add = (i) => {
        new_.push([(i * STRIP) / s, ((i + 1) * STRIP) / s]);
        return this.make(i, bare);
      };
    while (this.i + this.strips.length > fb && this.strips.length > 1) this.spare.push(this.strips.pop());
    while (this.i < fa && this.strips.length > 1) {
      this.spare.push(this.strips.shift());
      this.i++;
    }
    while (this.i > a) {
      this.strips.unshift(add(this.i - 1));
      this.i--;
    }
    while (this.i + this.strips.length < b) this.strips.push(add(this.i + this.strips.length));
    // (the way it is going first)
    for (; more > 0; more--) {
      const l = this.i - wa,
        r = wb - this.i - this.strips.length;
      if (l <= 0 && r <= 0) break;
      if (r >= l) this.strips.push(add(this.i + this.strips.length));
      else {
        this.strips.unshift(add(this.i - 1));
        this.i--;
      }
    }
    if (new_.length) {
      this.ends(x0, x1);
      this.clear(3);
    }
    return new_;
  }
  clear(most) {
    while (this.spare.length > most) {
      const x = this.spare.pop();
      for (const k of ["bare", "full"]) if (x[k]) x[k].canvas.width = 0;
    }
  }
  // (what it was made of is let go of a little at a time: a great many pictures at once take as long as a frame)
  leave() {
    old.push(...this.strips, ...this.spare);
    this.strips = [];
    this.spare = [];
    this.key = null;
  }
  strip(i) {
    return [((this.i + i) * STRIP) / this.s, ((this.i + i + 1) * STRIP) / this.s];
  }
  free() {
    this.spare.push(...this.strips);
    this.strips = [];
    this.clear(0);
    this.key = null;
  }
  // whether it has all that is in view
  covers(s, ox, oy, w, h) {
    return ox + this.x0 * s <= 0.5 && ox + this.x1 * s >= w - 0.5 && oy + this.y0 * s <= 0.5 && oy + this.y1 * s >= h - 0.5;
  }
  // the part around [x0, y0, x1, y1] again: as it is with nobody there, and then what over(c) draws, which cannot go outside it
  redo([x0, y0, x1, y1], over) {
    const s = this.s,
      l = Math.floor((x0 - this.x0) * s),
      r = Math.ceil((x1 - this.x0) * s),
      top = Math.max(0, Math.floor((y0 - this.y0) * s)),
      low = Math.min(this.high, Math.ceil((y1 - this.y0) * s));
    if (low <= top) return;
    this.n++;
    for (let i = Math.max(0, Math.floor(l / STRIP)); i <= Math.floor((r - 1) / STRIP) && i < this.strips.length; i++) {
      const c = this.strips[i].full,
        a = Math.max(0, l - i * STRIP),
        b = Math.min(STRIP, r - i * STRIP);
      if (b <= a) continue;
      c.save();
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.beginPath();
      c.rect(a, top, b - a, low - top);
      c.clip();
      c.drawImage(this.strips[i].bare.canvas, a, top, b - a, low - top, a, top, b - a, low - top);
      c.setTransform(s, 0, 0, s, -(this.i + i) * STRIP, -this.y0 * s);
      over(c);
      c.restore();
    }
  }
  // onto c, whose middle of the aircraft's own measure is at ox, oy and a centimetre s pixels
  put(c, s, ox, oy, w) {
    const k = s / this.s,
      y = Math.round(oy + this.y0 * s),
      high = k == 1 ? this.high : Math.ceil(this.high * k);
    for (let i = 0; i < this.strips.length; i++) {
      const x = Math.round(ox + this.x0 * s + i * STRIP * k),
        next = Math.round(ox + this.x0 * s + (i + 1) * STRIP * k);
      if (next <= 0 || x >= w) continue;
      if (k == 1) c.drawImage(this.strips[i].full.canvas, x, y);
      else c.drawImage(this.strips[i].full.canvas, x, y, next - x, high);
    }
  }
}
