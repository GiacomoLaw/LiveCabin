// What does not move, kept as a finished picture at exactly the size it is shown, so that a frame is little more than putting it on the
// screen. It is in strips side by side: changing one person touches one strip, and only those in view are drawn.
const STRIP = 384, MOST = 5.5e6;

const highOf = (s, h) => Math.ceil((2 * (h / 2 / s) + 140) * s);
// whether a still picture at this size has all of the aircraft; else only what is around the view, and no more of the aircraft
// than that need be made for it (web/js/draw.js)
export const whole = (s, h, x0, x1) => (x1 - x0) * s * highOf(s, h) <= MOST;

export class Still {
  constructor(bg) { this.bg = bg; this.strips = []; this.key = null; this.n = 0; this.s = 0; this.last = 0; this.since = 0; }
  // whether it has to be made again to show this
  stale(key, s, view, w, h, x0, x1, t) {
    if (s != this.last) { this.last = s; this.since = t; }
    const hw = w / 2 / s, hh = h / 2 / s, off = this.s / s, moved = this.s == s && (view.y - hh < this.y0 - 0.5 || view.y + hh > this.y1 + 0.5 || Math.max(view.x - hw, x0) < this.x0 - 0.5 || Math.min(view.x + hw, x1) > this.x1 + 0.5);
    return !(this.key == key && !moved && (this.s == s || (t - this.since < 130 && off > 0.7 && off < 1.45)));
  }
  // Made again when what is in it has changed, when the view has left it, or when the zoom has settled on another size. While
  // zooming the one there is gets stretched. bare(c) draws the still part. Says whether it was made again
  fit(key, s, view, w, h, x0, x1, t, bare) {
    if (!this.stale(key, s, view, w, h, x0, x1, t)) return false;
    this.n++;
    const hw = w / 2 / s, hh = h / 2 / s;
    const y0 = Math.floor((view.y - hh - 70) * s) / s, high = highOf(s, h);
    let a = x0, b = x1;
    // (close up it would be very long: then only what is around the view)
    if (!whole(s, h, x0, x1)) { a = Math.max(x0, view.x - hw * 1.8); b = Math.min(x1, view.x + hw * 1.8); }
    a = Math.floor(a * s) / s;
    const long = Math.ceil((b - a) * s), n = Math.ceil(long / STRIP);
    this.strips.length = Math.min(this.strips.length, n);
    for (let i = 0; i < n; i++) {
      const x = (this.strips[i] ||= {});
      for (const k of ["bare", "full"]) {
        x[k] ||= document.createElement("canvas").getContext("2d", { alpha: false });
        if (x[k].canvas.width != STRIP || x[k].canvas.height != high) { x[k].canvas.width = STRIP; x[k].canvas.height = high; }
        x[k].imageSmoothingQuality = "high";
      }
      x.bare.setTransform(1, 0, 0, 1, 0, 0); x.bare.fillStyle = this.bg; x.bare.fillRect(0, 0, STRIP, high);
      x.bare.setTransform(s, 0, 0, s, -i * STRIP - a * s, -y0 * s);
      bare(x.bare);
      x.full.setTransform(1, 0, 0, 1, 0, 0); x.full.drawImage(x.bare.canvas, 0, 0);
    }
    Object.assign(this, { all: a <= x0 + 1 && b >= x1 - 1, key, s, x0: a, x1: a + long / s, y0, y1: y0 + high / s, high });
    return true;
  }
  free() { for (const x of this.strips) for (const k of ["bare", "full"]) if (x[k]) x[k].canvas.width = 0; this.strips.length = 0; this.key = null; }
  // whether it has all that is in view
  covers(s, ox, oy, w, h) { return ox + this.x0 * s <= 0.5 && ox + this.x1 * s >= w - 0.5 && oy + this.y0 * s <= 0.5 && oy + this.y1 * s >= h - 0.5; }
  // the part around [x0, y0, x1, y1] again: as it is with nobody there, and then what over(c) draws, which cannot go outside it
  redo([x0, y0, x1, y1], over) {
    const s = this.s, l = Math.floor((x0 - this.x0) * s), r = Math.ceil((x1 - this.x0) * s), top = Math.max(0, Math.floor((y0 - this.y0) * s)), low = Math.min(this.high, Math.ceil((y1 - this.y0) * s));
    if (low <= top) return;
    this.n++;
    for (let i = Math.max(0, Math.floor(l / STRIP)); i <= Math.floor((r - 1) / STRIP) && i < this.strips.length; i++) {
      const c = this.strips[i].full, a = Math.max(0, l - i * STRIP), b = Math.min(STRIP, r - i * STRIP);
      if (b <= a) continue;
      c.save();
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.beginPath(); c.rect(a, top, b - a, low - top); c.clip();
      c.drawImage(this.strips[i].bare.canvas, a, top, b - a, low - top, a, top, b - a, low - top);
      c.setTransform(s, 0, 0, s, -i * STRIP - this.x0 * s, -this.y0 * s);
      over(c);
      c.restore();
    }
  }
  // onto c, whose middle of the aircraft's own measure is at ox, oy and a centimetre s pixels
  put(c, s, ox, oy, w) {
    const k = s / this.s, y = Math.round(oy + this.y0 * s), high = k == 1 ? this.high : Math.ceil(this.high * k);
    for (let i = 0; i < this.strips.length; i++) {
      const x = Math.round(ox + this.x0 * s + i * STRIP * k), next = Math.round(ox + this.x0 * s + (i + 1) * STRIP * k);
      if (next <= 0 || x >= w) continue;
      if (k == 1) c.drawImage(this.strips[i].full.canvas, x, y); else c.drawImage(this.strips[i].full.canvas, x, y, next - x, high);
    }
  }
}
