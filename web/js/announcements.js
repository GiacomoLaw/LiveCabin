// What is said aloud, from the cabin and from the flight deck, and how it is put where it is heard
import { airlineOf, hello } from "./airlines.js";
import { say } from "./basis.js";
import { heard } from "./sleep.js";

// (deck: whether it is said from the flight deck, as anything that says so is, and what the captain tells the crew)
const DECK = /this is the flight deck|from the flight deck|^Cabin crew, (seats|10 minutes)|Cabin crew, please be seated/;
export const pa = (S, title, text, deck = DECK.test(text)) => {
  S.said = { title, text, at: S.t };
  S.events.push({ title, text, deck });
  say(S, title, "pa");
  heard(S);
};
// what is on the menu: by the time of day where the aircraft is, and by where it was catered (menus.js)
// What is said. All of it is in lines.js too, which has the voice make it before the flight
// (after a diversion it is not named: what is said has been made ready before the flight, see lines.js)
const to_ = (S, word) => (S.cfg.to && !S.diverted ? ` ${word} ${S.cfg.to}` : "");
export const WELCOME = (S) =>
  `${hello(S, airlineOf(S.cfg))}${to_(S, "to")}. My name is ${S.crew[0]?.name.split(" ")[0]}, and I am in charge of the cabin today. Please make sure that your bags are in the overhead bins or under the seat in front of you, and that your seatbelt is fastened.`;
export const GOODBYE = (S) =>
  `Ladies and gentlemen, welcome${to_(S, "to")}. Please stay in your seats until the seatbelt sign is off. ${airlineOf(S.cfg).bye}.`;
export const SAFETY = "Ladies and gentlemen, please give the crew your full attention for this safety demonstration.";
export const ROUGH =
  "Ladies and gentlemen, we are passing through some turbulence. Please return to your seats and fasten your seatbelts. Cabin crew, please be seated.";
export const TEN = "Cabin crew, 10 minutes to landing. Please take your seats.";
export const FORTY = (S) =>
  `Ladies and gentlemen, this is the flight deck. We expect to land${to_(S, "in")} in about 40 minutes. The cabin crew will be finishing their service, and the seatbelt sign will be switched on in about 20 minutes, so please use the toilet before then if you need to.`;
export const TWENTY = (S) =>
  `Ladies and gentlemen, we expect to land${to_(S, "in")} in about 20 minutes, and the seatbelt sign is now on. Please return to your seat, fasten your seatbelt, put your seat upright and your table away, and open your window blind.`;
export const SERVED = {
  drinks: "Ladies and gentlemen, we will shortly be coming through the cabin with a selection of drinks.",
  snack: "Ladies and gentlemen, we will shortly be coming through the cabin with drinks and snacks.",
  snack2: "Ladies and gentlemen, before we land we will be serving another snack.",
  meal: "Ladies and gentlemen, your meal is on its way.",
  meal2: "Ladies and gentlemen, before we land we will be serving another meal.",
  tea: "Ladies and gentlemen, we will now be serving tea and coffee.",
  shop: "Ladies and gentlemen, we will shortly be coming through the cabin with hot and cold food, snacks and drinks to buy. We take cards and contactless.",
  shop2: "Ladies and gentlemen, we are coming through the cabin once more with food and drinks to buy.",
  gifts: "Ladies and gentlemen, we are now coming through the cabin with gifts and scratch cards.",
  duty: "Ladies and gentlemen, our duty free selection is now on its way through the cabin.",
};
export const PLAIN = {
  takeoff: "Cabin crew, seats for takeoff.",
  landing:
    "Ladies and gentlemen, we are preparing for landing. Please return to your seat, fasten your seatbelt, put your seat upright and your table away, and open your window blind.",
};
// to the flight deck, once there is nothing left to wait for
export const READY = "Flight deck, this is the cabin. Everyone is on board, the hold is closed and the doors are armed. We are ready to go.";
export const SOON = "Ladies and gentlemen, the seatbelt sign will be switched on shortly. If you need to use the toilet, please do so now.";
// how long there is still to go, as a captain says it
const roughly = (m) => {
  const h = Math.round(m / 30) / 2;
  return m >= 55 && m < 65
    ? "an hour"
    : m < 85
      ? `${Math.round(m / 10) * 10} minutes`
      : h == 1.5
        ? "an hour and a half"
        : h % 1
          ? `${Math.floor(h)} and a half hours`
          : `${h} hours`;
};
// (all of it from the flight deck: that is in its first line)
export const captain = (S, part, alt, left) =>
  [
    `Good ${part} from the flight deck.`,
    alt ? `We are at ${alt.toLocaleString("en-GB")} feet.` : "",
    left ? `We expect to land in about ${roughly(left)}.` : "",
    "Sit back and enjoy the flight.",
  ]
    .filter(Boolean)
    .join(" ");
