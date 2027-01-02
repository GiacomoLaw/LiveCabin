// What is said on any flight, whoever is on it and wherever it goes: node tools/common.mjs <voice>, a voice, a tab and a sentence on every line. The
// Voice workflow records it, and it comes inside the app (web/voices). What has a name or a place in it is made on the PC
import { create } from "../web/js/flight.js";
import { LAYOUTS, smokable } from "../web/js/layout.js";
import { CAST, lines } from "../web/js/lines.js";
export const VOICES = Object.values(CAST).flatMap((c) => Object.values(c).flat());
export function common(voice) {
  const us = CAST.us.her.includes(voice) || CAST.us.him.includes(voice),
    all = new Set();
  for (const layout of Object.keys(LAYOUTS))
    for (const smoking of smokable(layout) ? [true, false] : [false])
      for (const service of ["full", "budget"]) {
        if (["rp747", "aa990"].includes(layout) != us) continue;
        const of = (to, seed) => {
          const S = create({ layout, smoking, service, to, pax: 5, dep: "EGLL", from: "London", cargo: 0, seed }, 0);
          S.alts = [to + " Two"];
          S.crew[0].name = to + " Smith";
          return [50, 100, ...Array.from({ length: 12 }, (_, i) => 160 + i * 80)].flatMap((m) => lines(S, m).map(([t]) => t));
        };
        const other = new Set(of("Oslo", 2));
        for (const t of of("Rome", 1)) if (other.has(t)) all.add(t);
      }
  return [...all];
}
if (process.argv[2])
  console.log(
    common(process.argv[2])
      .map((t) => process.argv[2] + "\t" + t)
      .join("\n"),
  );
