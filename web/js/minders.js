// Small children, and whoever leads or carries them
import { firstName, L_, legs, little, seatOf, toSeat } from "./basis.js";

export function carer(S, p) {
  if (p.carer === undefined) {
    const list = S.people.filter((q) => q.group == p.group && !q.child && !q.wheel),
      kids = S.people.filter((q) => q.group == p.group && little(q));
    p.carer = list.length ? list[kids.indexOf(p) % list.length].id : null;
  }
  return p.carer ? S.people[+p.carer.slice(1)] : null;
}
// they go along: in their arms, where nobody else is and nothing else is held, or by the hand
export function takeAlong(S, q, kids) {
  for (const p of kids) {
    const arms = p.age < 3 && !q.lap && !S.people.some((x) => x.st == "led" && x.arms && x.carer == q.id);
    q.tow = !arms;
    if (p.st != "seat") Object.assign(p, { x: q.x, y: q.y });
    Object.assign(p, {
      st: "led",
      arms,
      hidden: arms,
      k: "",
      path: [],
      rec: false,
      tray: false,
      tilt: 0,
      act: arms
        ? `Being carried by ${firstName(q)}`
        : q.bag && !S.airAt
          ? `Following ${firstName(q)} to their seat`
          : `Holding ${firstName(q)}'s hand`,
    });
  }
}
// a step behind them; and once they have got where they are going, on to their own seat
export function ledAlong(S, dt) {
  for (const p of S.people)
    if (p.st == "led") {
      const q = carer(S, p);
      if (!q || q.st == "gone") {
        p.st = "gone";
        p.hidden = false;
        continue;
      }
      if (["seat", "shuffle", "stow"].includes(q.st) && !(q.st == "stow" && q.path.length)) {
        Object.assign(p, {
          hidden: false,
          st: S.stage == "boarding" ? "shuffle" : "back",
          x: q.x,
          y: q.st == "seat" ? L_(S).ay(seatOf(S, q).a, legs(seatOf(S, q))) : q.y,
          act: "Being helped into the seat",
        });
        p.path = toSeat(S, p);
        continue;
      }
      p.hidden = p.arms || Boolean(q.hidden);
      if (p.arms || Math.abs(q.x - p.x) > 900) {
        p.x = q.x;
        p.y = q.y;
        p.going = false;
        continue;
      }
      const dx = q.x - p.x,
        dy = q.y - p.y,
        d = Math.hypot(dx, dy),
        go = Math.min(d - (q.bag && (q.st == "in" || q.st == "off") ? 64 : 33), 130 * dt);
      p.going = go > 0.2;
      if (go > 0) {
        p.x += (dx / d) * go;
        p.y += (dy / d) * go;
      }
      if (d > 1) p.rot = (Math.atan2(dy, dx) * 180) / Math.PI;
    }
}
export const inTow = (S, q) => S.people.filter((p) => p.st == "led" && p.carer == q.id);
// how far the nearest person ahead in the aisle leaves room for, among the list of those in it. (Those coming the other way squeeze past)
export function room(list, p, gap = 44) {
  if (!p.path.length || Math.abs(p.path[0][0] - p.x) < 1) return 1e9;
  const dir = Math.sign(p.path[0][0] - p.x);
  let best = 1e9;
  for (const q of list)
    if (q != p && Math.abs(q.y - p.y) < 40 && !(q.path.length && q.st != "stow" && (q.path[0][0] - q.x) * dir < -1)) {
      const d = (q.x - p.x) * dir;
      if (d > 0 || (d == 0 && q.id < p.id)) best = Math.min(best, d - gap - (q.tow && q.bag && (q.st == "in" || q.st == "off") ? 40 : 0));
    }
  return best;
}
