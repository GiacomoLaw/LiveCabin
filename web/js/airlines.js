// What makes a flight one airline's rather than another's: what its crew wear and are called, what it brings from its own kitchen wherever it
// leaves from, and how it says hello. Singapore Airlines', Cathay Pacific's, Japan Airlines' and Iberia's colours are as they describe them;
// the others are close to theirs, or a guess.
//   crew, lead      what most of them wear, and whoever is in charge; men where they wear something else; rank for those with a colour for each
//   food            of its own, in the same kinds as menus.js; fine: [starters, main courses, desserts] for First and Business, the last main
//                   course without meat or fish
const DARK = ["#1b1a1c", "#1b1a1c", "#2b211b", "#3a2a22"], ASIA = ["#f0c9a8", "#f5d7bd", "#e8bf98"], ASIA_S = ["#f0c9a8", "#e2b48f", "#c98f66", "#a06a45"];
const AIR = {
  ba: { pyjamas: "#4a5573", name: "British Airways", icao: "BAW SHT CFE", iata: "BA", crew: "#1f2947", lead: "#1f2947", scarf: "#c8323c", leadScarf: "#eef0f4", hello: "Good {part}, and welcome on board this British Airways flight", bye: "On behalf of the whole crew, thank you for flying with British Airways",
    first: "Charlotte James Sophie Daniel Emily Thomas Olivia Harriet Callum Imogen Rhys Fiona Hamish Bethan Gareth Priya", last: "Whitfield Harding Barnes Thornton Sutcliffe Pearce Lloyd Doyle Campbell Ashworth Patel Hussain",
    food: { breakfast: ["a full English breakfast", "porridge with honey"], meal: ["chicken and leek pie", "cauliflower cheese with greens"], early: ["a bacon roll", "a fruit pot"], snack: ["a scone with jam and cream", "a cheddar and chutney sandwich"], drink: ["a gin and tonic", "a pot of tea"] },
    fine: [["heritage tomatoes with goat's curd", "smoked salmon with horseradish"], ["fillet of beef with a red wine sauce", "wild mushroom and truffle pithivier"], ["sticky toffee pudding", "Stilton with quince"]] },
  saa: { name: "South African Airways", icao: "SAA", iata: "SA", crew: "#24355c", lead: "#24355c", scarf: "#e38b2c", leadScarf: "#3f8fc4", hello: "Sanibonani, dumelang, goeie dag. Good {part}, and welcome on board South African Airways", bye: "Thank you for flying South African Airways. Siyabonga, and travel safely",
    first: "Thandi Sipho Nomsa Lerato Johan Zanele Bongani Annelie Themba Palesa Pieter Nandi Kagiso Lindiwe Riaan Ayanda", last: "Nkosi Dlamini Botha Mokoena Naidoo Khumalo van Wyk Molefe Pillay Ndlovu Steyn Mahlangu",
    food: { breakfast: ["eggs with boerewors and tomato", "maize porridge with honey"], meal: ["bobotie with yellow rice", "a vegetable potjie"], early: ["a buttermilk rusk", "a savoury muffin"], snack: ["biltong and nuts", "a slice of milk tart"], drink: ["a rooibos tea", "a glass of pinotage", "a glass of chenin blanc"] },
    fine: [["butternut soup with coconut", "smoked snoek pâté"], ["springbok loin with a berry sauce", "pumpkin and feta tart"], ["malva pudding with custard", "Cape cheeses with fig preserve"]] },
  iberia: { pyjamas: "#7b6f63", name: "Iberia", icao: "IBE IBS ANE", iata: "IB", crew: "#24304f", lead: "#24304f", scarf: "#d0202e", leadScarf: "#f2bd2b", trim: "#f2bd2b", hello: "Buenos días y bienvenidos a bordo. Good {part}, and welcome on board Iberia", bye: "Gracias por volar con Iberia. Thank you for flying with us",
    first: "Carmen Javier Lucía Álvaro Marta Sergio Elena Rubén Pilar Íñigo Sara Diego Nuria Jorge Alba Pablo", last: "García Fernández Moreno Jiménez Navarro Ortega Vázquez Romero Iglesias Santos Delgado Prieto",
    food: { breakfast: ["Spanish omelette", "tomato on toast with olive oil"], meal: ["chicken with paprika rice", "chickpea and spinach stew"], early: ["a croissant with quince", "fresh orange segments"], snack: ["a cured ham roll", "olives and almonds"], drink: ["a glass of Rioja", "a glass of cava"] },
    fine: [["chilled almond soup", "cured ham with melon"], ["slow-cooked pork cheeks", "roasted peppers filled with rice"], ["crema catalana", "Manchego with quince"]] },
  cathay: { pyjamas: "#7f8f86", hair: DARK, skin: ASIA, name: "Cathay Pacific", icao: "CPA", iata: "CX", crew: "#b52a33", lead: "#6d1f34", men: "#6d6a48", scarf: "#f3ead6", leadScarf: "#dcc79a", hello: "Nei hou. Good {part}, and welcome on board Cathay Pacific", bye: "Thank you for flying Cathay Pacific. Do je, and goodbye",
    first: "Mei Ka-ho Wing Siu-ling Kelvin Phoebe Yan Jason Karen Man-kit Vivian Wai Joyce Tsz-hin Cherry Raymond", last: "Chan Wong Lee Cheung Lau Ho Ng Leung Yeung Tam Kwok Fung",
    food: { breakfast: ["congee with spring onions", "steamed rice rolls with sesame"], meal: ["dan dan noodles", "char siu pork with rice", "braised tofu with rice"], early: ["a pineapple bun", "fresh fruit"], snack: ["a barbecue pork bun", "an egg tart"], drink: ["a Hong Kong milk tea", "a kiwi and coconut cooler"] },
    fine: [["marinated lotus root and mushrooms", "smoked duck with plum"], ["braised short rib with star anise", "braised tofu with pak choi"], ["mango pudding", "sesame dumplings"]] },
  sia: { pyjamas: "#6d7690", hair: DARK, skin: ASIA_S, name: "Singapore Airlines", icao: "SIA", iata: "SQ", crew: "#2a4f9e", lead: "#5f3b7c", rank: ["#5f3b7c", "#b2303c", "#2c7a57", "#2c7a57"], men: "#25304f", batik: true, scarf: "#e9d9b0", hello: "Selamat datang. Good {part}, and a very warm welcome on board Singapore Airlines", bye: "Thank you for flying with Singapore Airlines. We hope to see you again soon",
    first: "Siti Wei-Ling Hui-Min Farah Jun-Jie Nurul Priya Amirah Kai Shu-Fen Rizal Jasmine Deepa Hafiz Xin-Yi Marcus", last: "Tan Lim Lee Ng Goh Rahman Ong Koh Teo Nair Ismail Chua",
    food: { breakfast: ["nasi lemak", "rice porridge with ginger"], meal: ["Hainanese chicken rice", "prawn laksa", "tofu with basil and rice"], early: ["a kaya toast", "fresh papaya and pineapple"], snack: ["chicken satay", "a vegetable curry puff"], drink: ["a Singapore Sling", "a Milo"] },
    fine: [["green papaya salad", "chicken satay with peanut sauce"], ["lobster thermidor", "tofu in red curry"], ["pandan cake", "mango with sticky rice"]] },
  ana: { pyjamas: "#7d8894", hair: DARK, skin: ASIA, name: "ANA", icao: "ANA AKX", iata: "NH", crew: "#8a919c", lead: "#8a919c", scarf: "#2a66b8", leadScarf: "#d6739a", hello: "Konnichiwa. Good {part}, and welcome on board ANA", bye: "Arigatou gozaimashita. Thank you for flying with ANA",
    first: "Sakura Haruto Yui Ren Aoi Kenta Misaki Sota Hina Takumi Nanami Riku Ayaka Daiki Mio Shun", last: "Sato Suzuki Takahashi Tanaka Watanabe Ito Yamamoto Nakamura Kobayashi Kato Yoshida Mori",
    food: { breakfast: ["grilled salmon with rice", "a rolled omelette with rice"], meal: ["beef curry with rice", "chicken teriyaki with rice", "soba noodles"], early: ["an onigiri with plum", "a melon pan"], snack: ["a bowl of udon", "rice crackers"], drink: ["a green tea", "a kabosu citrus drink"] },
    fine: [["chilled tofu with ginger", "sashimi of sea bream"], ["wagyu sukiyaki with rice", "vegetable tempura with soba"], ["matcha ice cream", "strawberries with mochi"]] },
  jal: { pyjamas: "#9a958b", hair: DARK, skin: ASIA, name: "Japan Airlines", icao: "JAL JTA", iata: "JL", crew: "#23252e", lead: "#e9e6de", scarf: "#cf2f37", leadScarf: "#cf2f37", hello: "Konnichiwa. Good {part}, and welcome on board Japan Airlines", bye: "Arigatou gozaimashita. Thank you for flying with Japan Airlines",
    first: "Yuki Hiroshi Emi Kaito Naomi Satoshi Rina Kenji Megumi Yuto Chika Ryo Akane Tatsuya Saori Makoto", last: "Kimura Hayashi Shimizu Saito Matsumoto Inoue Fujita Okada Hasegawa Murakami Ishikawa Ogawa",
    food: { breakfast: ["grilled salmon with rice", "rice porridge with pickles"], meal: ["beef bowl with rice", "chicken teriyaki with rice", "a vegetable curry with rice"], early: ["an onigiri with plum", "a red bean bun"], snack: ["a pot of udon", "rice crackers"], drink: ["a green tea", "a cup of Sky Time"] },
    fine: [["chilled tofu with ginger", "seared wagyu with ponzu"], ["miso black cod", "vegetable tempura with soba"], ["yuzu cheesecake", "matcha ice cream"]] },
  link: { name: "Airlink", icao: "LNK", iata: "4Z", crew: "#2d3a4b", lead: "#2d3a4b", scarf: "#2fa39a", hello: "Good {part}, and welcome on board this Airlink flight", bye: "Thank you for flying Airlink. Enjoy the rest of your day",
    first: "Thandi Sipho Nomsa Lerato Johan Zanele Bongani Annelie Themba Palesa", last: "Nkosi Dlamini Botha Mokoena Naidoo Khumalo van Wyk Molefe Pillay Ndlovu", food: null },
  retro: { name: "", crew: "#a5572b", lead: "#7c2f27", scarf: "#efb14a", leadScarf: "#efb14a", hello: "Good {part}, and welcome aboard", bye: "Thank you for flying with us", food: { breakfast: ["pancakes with maple syrup"], meal: ["roast beef carved at the trolley", "mac and cheese"], early: ["a blueberry muffin"], snack: ["a club sandwich with turkey"], drink: ["a dry martini", "a coffee"] }, fine: null },
};
// the men among those names, for whoever has something else to wear
export const HIM = new Set("James Daniel Thomas Callum Rhys Hamish Gareth Sipho Johan Bongani Themba Pieter Kagiso Riaan Javier Álvaro Sergio Rubén Íñigo Diego Jorge Pablo Ka-ho Kelvin Jason Man-kit Tsz-hin Raymond Jun-Jie Kai Rizal Hafiz Marcus Haruto Ren Kenta Sota Takumi Riku Daiki Shun Hiroshi Kaito Satoshi Kenji Yuto Ryo Tatsuya Makoto Oliver George Noah Arthur Leo Theo Jack Luca Mateo Louis Hugo Felix Jonas Marco Paolo Omar Arjun Wei Adam Tomas Emil Erik Yusuf Henry Ivan Samuel Finn".split(" "));
// (navy with red, as in the years of that service)
AIR.jal83 = { ...AIR.jal, icao: "", iata: "", crew: "#223059", lead: "#223059" };
const LINE = { ba: "ba", ba319: "ba", ba321: "ba", ba77w: "ba", ba772: "ba", saa: "saa", ib346: "iberia", cx346: "cathay", cx77w: "cathay", cx321: "cathay", sq77w: "sia", ana77w: "ana", ana773: "ana", jal77w: "jal", jal773: "jal", jal747: "jal83", link135: "link", rp747: "retro" };
const NONE = { name: "", crew: "#26365a", lead: "#6b2436", scarf: "#c9463d", hello: "Good {part}, and welcome on board", bye: "Thank you for flying with us" };
// whose flight it is: by its cabin, or in one that is nobody's by the letters of the flight number
export function airlineOf(cfg) {
  const own = LINE[cfg?.layout]; if (own) return AIR[own];
  const code = String(cfg?.number || "").toUpperCase(), by = code.match(/^([A-Z]{3})\d/)?.[1], two = code.match(/^([A-Z\d]{2})\d/)?.[1];
  return Object.values(AIR).find((a) => (by && a.icao?.split(" ").includes(by)) || (!by && two && a.iata == two)) || NONE;
}
// what each of the crew wears: n is their place among them, him whether it is a man's
export const wears = (A, n, him) => ({ top: him && A.men ? A.men : A.rank?.[n] || (n ? A.crew : A.lead), scarf: him && A.rank ? A.rank[n] || A.crew : (!n && A.leadScarf) || A.scarf, ...(A.batik && !him ? { batik: true } : {}), ...(A.trim ? { trim: A.trim } : {}) });
export const hello = (S, A) => A.hello.replace("{part}", S.hour >= 4 && S.hour < 12 ? "morning" : S.hour >= 12 && S.hour < 18 ? "afternoon" : "evening");
