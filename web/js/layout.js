// The cabin of the A320 seen from above, in centimetres: x runs aft from the cockpit door, y across from the right-hand
// side (seat F, at the top) to the left (seat A, at the bottom), so the nose is to the left as in PilotCentre.
// The aircraft follows British Airways' seat map of the A320: 30 rows, the overwing exits ahead of rows 11 and 12, a toilet and a galley ahead of
// the forward doors with a cupboard and a second galley behind them, and two toilets and the aft galley behind the aft doors.
export const LEN = 2751, W = 370, AISLE = 185;
// The layouts to choose from. To add an airline, add it here: club is how many rows have their middle seats kept free, ahead of the curtain.
export const LAYOUTS = {
  ba: { name: "British Airways", club: 12 },
  eco: { name: "Full economy", club: 0 },
};
export const FIRST = "ba";
const AT = { A: 337, B: 287, C: 237, D: 133, E: 83, F: 33 };

export function layout(id = FIRST) {
  if (!LAYOUTS[id]) id = FIRST;
  const { club } = LAYOUTS[id], rows = [], seats = [], blocked = [];
  for (let n = 1, x = 292; n <= 30; n++, x += 72.6) {
    const exit = n == 11 || n == 12;
    if (exit) x += 11;
    rows.push({ n, x, exit, cls: n <= club ? "club" : "eco" });
    for (const [l, y] of Object.entries(AT)) {
      const middle = l == "B" || l == "E", s = { id: n + l, row: n, l, x, y, cls: n <= club ? "club" : "eco", exit, window: l == "A" || l == "F", aisle: l == "C" || l == "D", middle };
      (middle && n <= club ? blocked : seats).push(s);
    }
  }
  return {
    id, name: "Airbus A320", club, rows, seats, blocked, byId: Object.fromEntries(seats.map((s) => [s.id, s])),
    curtain: club ? rows[club - 1].x + 38 : null,
    // boxes, and the way in from the aisle; mark is where the sign beside the door is
    lavs: [
      { id: "fwd", name: "forward", x: 6, y: 262, w: 88, h: 104, way: [[50, 235], [50, 312]], gap: [26, 259.5, 48, 5], mark: [84, 262] },
      { id: "aftL", name: "aft left", x: 2612, y: 252, w: 134, h: 114, way: [[2586, 306], [2650, 306]], gap: [2609.5, 282, 5, 48], mark: [2612, 340] },
      { id: "aftR", name: "aft centre", x: 2612, y: 134, w: 134, h: 114, way: [[2586, 191], [2650, 191]], gap: [2609.5, 167, 5, 48], mark: [2612, 225] },
    ],
    doors: [
      { id: "1L", x: 142, y: W, w: 82 }, { id: "1R", x: 142, y: 0, w: 82 },
      { id: "4L", x: 2526, y: W, w: 82 }, { id: "4R", x: 2526, y: 0, w: 82 },
    ],
    // where each works in the galley: two by the forward doors, two at the aft one
    posts: { cc1: { x: 166, y: 74, rot: 0 }, cc2: { x: 52, y: 140, rot: 270 }, cc3: { x: 2584, y: 96, rot: 0 }, cc4: { x: 2584, y: 44, rot: 0 } },
    // and where they sit for takeoff and landing
    jumps: { cc1: { x: 110, y: 330, rot: 0 }, cc2: { x: 110, y: 288, rot: 0 }, cc3: { x: 2596, y: 250, rot: 180 }, cc4: { x: 2596, y: 132, rot: 180 } },
    firstX: rows[0].x, lastX: rows[29].x,
  };
}
