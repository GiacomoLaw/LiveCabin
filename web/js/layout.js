// The cabin of the A320 seen from above, in centimetres: x runs aft from the cockpit door, y across from the right-hand
// side (seat F, at the top) to the left (seat A, at the bottom), so the nose is to the left as in PilotCentre.
// Every layout has a toilet and a galley ahead of the forward doors with a cupboard and a second galley behind them. At the back there are
// two kinds: "flex", with the toilets and the galley all behind the aft doors, and "classic", with a toilet on each side ahead of them and a
// galley right across behind.
export const LEN = 2751, W = 370, AISLE = 185;
const SIX = { A: 337, B: 287, C: 237, D: 133, E: 83, F: 33 }, FOUR = { A: 322, C: 259, D: 111, F: 48 };
const from = (a, b, but = []) => Array.from({ length: b - a + 1 }, (_, i) => a + i).filter((n) => !but.includes(n));

// The layouts to choose from. To add an airline, add it here. Each part of its cabin, from the front: its rows, how far apart they are (cm),
// "eco" six across, "club" the same with the middle seats kept free, or "biz" four across in wider seats; and gap, before its first row.
export const LAYOUTS = {
  // from British Airways' seat map: 30 rows, Club in 1 to 12, overwing exits ahead of 11 and 12
  ba: { name: "British Airways", front: "Club", back: "flex", exits: [11, 12], extra: 11, parts: [{ cls: "club", rows: from(1, 12), pitch: 72.6 }, { cls: "eco", rows: from(13, 30), pitch: 72.6 }] },
  // from South African Airways' seat map: 24 in business at 39 inches and 114 in economy at 31, with no rows 7 to 10 or 13
  saa: { name: "South African Airways", front: "business", back: "classic", exits: [12, 14], extra: 0, parts: [{ cls: "biz", rows: from(1, 6), pitch: 99 }, { cls: "eco", rows: from(11, 30, [13]), pitch: 78.7, gap: 46 }] },
  eco: { name: "Full economy", back: "flex", exits: [11, 12], extra: 11, parts: [{ cls: "eco", rows: from(1, 30), pitch: 72.6 }] },
};
export const FIRST = "ba";

const BACK = {
  flex: {
    end: 2470, queue: 2556,
    lavs: [
      { id: "aftL", name: "aft left", x: 2612, y: 252, w: 134, h: 114, way: [[2586, 306], [2650, 306]], gap: [2609.5, 282, 5, 48], mark: [2612, 340] },
      { id: "aftR", name: "aft centre", x: 2612, y: 134, w: 134, h: 114, way: [[2586, 191], [2650, 191]], gap: [2609.5, 167, 5, 48], mark: [2612, 225] },
    ],
    posts: { cc3: { x: 2584, y: 96, rot: 0 }, cc4: { x: 2584, y: 44, rot: 0 } },
    jumps: { cc3: { x: 2596, y: 250, rot: 180 }, cc4: { x: 2596, y: 132, rot: 180 } },
  },
  classic: {
    end: 2386, queue: 2380,
    lavs: [
      { id: "aftL", name: "aft left", x: 2390, y: 262, w: 92, h: 104, way: [[2436, 235], [2436, 312]], gap: [2412, 259.5, 48, 5], mark: [2472, 262] },
      { id: "aftR", name: "aft right", x: 2390, y: 4, w: 92, h: 104, way: [[2436, 135], [2436, 58]], gap: [2412, 105.5, 48, 5], mark: [2472, 108] },
    ],
    posts: { cc3: { x: 2604, y: 232, rot: 0 }, cc4: { x: 2604, y: 138, rot: 0 } },
    jumps: { cc3: { x: 2500, y: 318, rot: 0 }, cc4: { x: 2500, y: 52, rot: 0 } },
  },
};

export function layout(id = FIRST) {
  if (!LAYOUTS[id]) id = FIRST;
  const plan = LAYOUTS[id], back = BACK[plan.back], rows = [], seats = [], blocked = [];
  let x = 292 - plan.parts[0].pitch;
  for (const part of plan.parts)
    part.rows.forEach((n, i) => {
      const exit = plan.exits.includes(n);
      x += part.pitch + (i ? 0 : part.gap || 0) + (exit ? plan.extra : 0);
      rows.push({ n, x, exit, cls: part.cls });
      for (const [l, y] of Object.entries(part.cls == "biz" ? FOUR : SIX)) {
        const middle = l == "B" || l == "E", s = { id: n + l, row: n, l, x, y, cls: part.cls, exit, window: l == "A" || l == "F", aisle: l == "C" || l == "D", middle };
        (middle && part.cls == "club" ? blocked : seats).push(s);
      }
    });
  // seats that do not go back: the last row, and those with an exit behind them
  rows.forEach((r, i) => { r.fixed = i == rows.length - 1 || rows[i + 1].exit; });
  for (const s of seats) s.fixed = rows.find((r) => r.n == s.row).fixed;
  const ahead = rows.filter((r) => r.cls != "eco"), last = ahead[ahead.length - 1];
  return {
    id, name: "Airbus A320", back: plan.back, end: back.end, queue: back.queue, rows, seats, blocked, byId: Object.fromEntries(seats.map((s) => [s.id, s])),
    // who uses the toilet at the front, and where the curtain hangs
    ahead: last ? last.n : 0, front: Math.max(ahead.length, plan.back == "flex" ? 9 : 6), curtain: last ? last.x + (last.cls == "biz" ? 52 : 38) : null,
    // boxes, and the way in from the aisle; mark is where the sign beside the door is
    lavs: [{ id: "fwd", name: "forward", x: 6, y: 262, w: 88, h: 104, way: [[50, 235], [50, 312]], gap: [26, 259.5, 48, 5], mark: [84, 262] }, ...back.lavs],
    doors: [
      { id: "1L", x: 142, y: W, w: 82 }, { id: "1R", x: 142, y: 0, w: 82 },
      { id: "4L", x: 2526, y: W, w: 82 }, { id: "4R", x: 2526, y: 0, w: 82 },
    ],
    // where each works in the galley: two by the forward doors, two at the aft one
    posts: { cc1: { x: 166, y: 74, rot: 0 }, cc2: { x: 52, y: 140, rot: 270 }, ...back.posts },
    // and where they sit for takeoff and landing
    jumps: { cc1: { x: 110, y: 330, rot: 0 }, cc2: { x: 110, y: 288, rot: 0 }, ...back.jumps },
    firstX: rows[0].x, lastX: rows[rows.length - 1].x,
  };
}
