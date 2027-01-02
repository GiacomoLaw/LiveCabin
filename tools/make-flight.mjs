// Puts a flight under way where the app finds it when it opens, for trying it out: node tools/make-flight.mjs [layout] [folder]
import { mkdirSync, writeFileSync } from "fs";
import { join } from "path";
import { action, press, step } from "../web/js/cabin.js";
import { create } from "../web/js/flight.js";
import { demoAt } from "../web/js/feed.js";
import { layout, smokable } from "../web/js/layout.js";
const id = process.argv[2] || "rp747",
  to = process.argv[3] || join(process.env.LOCALAPPDATA || ".", "Live Cabin"),
  total = 300,
  now = Date.now(),
  pax = Math.round(layout(id).seats.length * 0.9);
const S = create(
  { real: true, layout: id, pax, dep: "EGLL", from: "London", to: "New York", smoking: smokable(id), number: "TRY1", cargo: 2000, seed: 3 },
  now,
);
let m = 0;
press(S, "board");
while (m < 45) {
  step(S, 2, demoAt(m, total, now));
  if (!["waiting", "boarding"].includes(S.stage)) m += 1 / 30;
  const a = action(S);
  if (a?.[0]) press(S, a[0]);
}
mkdirSync(to, { recursive: true });
writeFileSync(
  join(to, "flight.json"),
  JSON.stringify({
    S,
    flight: { layout: id, pax, number: "TRY1", dep: { icao: "EGLL", name: "London Heathrow" }, arr: { icao: "KJFK", name: "New York" }, mins: total },
    demo: { min: m, rate: 10, at: now },
    at: Date.now(),
  }),
);
console.log(`${id}, ${S.stage}, ${m.toFixed(0)} minutes in, in ${to}`);
