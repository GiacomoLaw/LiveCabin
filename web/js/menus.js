// What is on board to eat, by where the aircraft was catered: the airport it leaves from, known by the first letters of its ICAO code.
// breakfast and meal are the hot trays, early and snack what goes with drinks before and after half past ten, drink something from there.
// Every one of them has something without meat.

const MENUS = {
  british: {
    in: "EG EI",
    breakfast: ["a full English breakfast", "scrambled eggs on toast", "porridge with honey"],
    meal: ["chicken and leek pie", "cottage pie", "fish pie", "a vegetable curry"],
    early: ["a bacon roll", "a fruit scone", "porridge"],
    snack: ["a cheese and pickle sandwich", "shortbread", "salt and vinegar crisps", "an egg and cress sandwich"],
    drink: ["English breakfast tea", "a pale ale"],
  },
  french: {
    in: "LF LN",
    breakfast: ["an omelette with herbs", "crêpes with apricot jam", "scrambled eggs with smoked ham"],
    meal: ["coq au vin", "beef bourguignon", "ratatouille with rice"],
    early: ["a croissant", "a pain au chocolat", "brioche with jam"],
    snack: ["a ham and butter baguette", "a slice of quiche", "brie with crackers"],
    drink: ["a glass of Bordeaux", "an espresso"],
  },
  iberian: {
    in: "LE LP GC LX",
    breakfast: ["Spanish omelette", "tomato on toast with olive oil", "scrambled eggs with chorizo"],
    meal: ["chicken with paprika rice", "cod with potatoes", "vegetable paella"],
    early: ["a custard tart", "tomato toast", "a magdalena"],
    snack: ["a Manchego sandwich", "olives and almonds", "a ham bocadillo"],
    drink: ["a glass of Rioja", "a coffee with milk"],
  },
  italian: {
    in: "LI LM",
    breakfast: ["a frittata with courgette", "ricotta pancakes", "eggs with pancetta and tomato"],
    meal: ["lasagne", "aubergine parmigiana", "chicken with lemon and capers"],
    early: ["a cornetto", "focaccia", "an apricot crostata"],
    snack: ["a caprese panino", "taralli", "a slice of focaccia"],
    drink: ["an espresso", "a glass of prosecco"],
  },
  greek: {
    in: "LG LC",
    breakfast: ["yoghurt with honey and walnuts", "eggs with feta and tomato", "an omelette with village sausage"],
    meal: ["moussaka", "chicken souvlaki with rice", "stuffed peppers"],
    early: ["a cheese pie", "a sesame koulouri", "yoghurt with honey"],
    snack: ["a spinach pie", "feta and olives", "a halloumi wrap"],
    drink: ["a Greek coffee", "a glass of Assyrtiko"],
  },
  german: {
    in: "ED ET LO LS EL",
    breakfast: ["rolls with cheese and ham", "bircher muesli", "scrambled eggs with ham and chives"],
    meal: ["schnitzel with potato salad", "cheese spätzle", "beef goulash with dumplings"],
    early: ["a buttered pretzel", "bircher muesli", "a cheese roll"],
    snack: ["a pretzel", "a cheese roll", "apple strudel"],
    drink: ["a wheat beer", "an apple spritzer"],
  },
  dutch: {
    in: "EH EB",
    breakfast: ["bread with cheese and chocolate sprinkles", "a farmer's omelette", "a fried egg with ham on bread"],
    meal: ["beef stew with mash", "chicken in cream sauce", "endive and potato mash"],
    early: ["a slice of spiced cake", "a cheese roll", "currant bread with butter"],
    snack: ["a stroopwafel", "a Gouda sandwich", "a waffle"],
    drink: ["a small lager", "a coffee with milk"],
  },
  nordic: {
    in: "EK EN ES EF BI EE",
    breakfast: ["rye bread with egg and salmon", "skyr with berries", "scrambled eggs with smoked reindeer"],
    meal: ["meatballs with lingonberries", "salmon with dill potatoes", "mushroom stew with barley"],
    early: ["a cinnamon bun", "skyr with berries", "an open cheese sandwich"],
    snack: ["an open rye sandwich", "a cardamom bun", "crispbread with cheese"],
    drink: ["a filter coffee", "a lingonberry juice"],
  },
  central: {
    in: "EP LK LZ LH LR LB LJ LD LQ LY LW LA LU EV EY UK UM BK",
    breakfast: ["scrambled eggs with chives", "curd cheese pancakes", "sausages with mustard and bread"],
    meal: ["pierogi with onions", "chicken paprikash", "stuffed cabbage", "mushroom goulash"],
    early: ["a poppy seed roll", "a cheese burek", "an apple pastry"],
    snack: ["a smoked cheese sandwich", "a cheese burek", "a slice of honey cake"],
    drink: ["a pilsner", "a black tea with lemon"],
  },
  turkish: {
    in: "LT UB UD UG",
    breakfast: ["menemen with bread", "cheese, olives and simit", "eggs with sucuk"],
    meal: ["köfte with bulgur", "chicken shish with rice", "stuffed aubergine"],
    early: ["a simit", "a cheese börek", "yoghurt with honey"],
    snack: ["a cheese börek", "a hummus wrap", "a piece of baklava"],
    drink: ["a Turkish tea", "an ayran"],
  },
  arab: {
    in: "O LL HE HS LV",
    breakfast: ["shakshuka", "ful medames with flatbread", "a chicken sausage and egg plate"],
    meal: ["chicken machboos", "lamb kofta with rice", "vegetable tagine", "falafel with tabbouleh"],
    early: ["labneh with flatbread", "a cheese manakish", "a date biscuit"],
    snack: ["a falafel wrap", "hummus with flatbread", "dates and nuts"],
    drink: ["a cardamom coffee", "a mint lemonade"],
  },
  maghreb: {
    in: "GM DA DT HL",
    breakfast: ["msemen with honey", "eggs with tomato and cumin", "an omelette with merguez"],
    meal: ["chicken tagine with olives", "lamb couscous", "vegetable couscous"],
    early: ["msemen with honey", "a date pastry", "an orange and yoghurt pot"],
    snack: ["a harissa chicken wrap", "an almond pastry", "olives and flatbread"],
    drink: ["a mint tea", "an orange juice"],
  },
  southAfrican: {
    in: "FA FB FY FD FX FV FQ FL FW",
    breakfast: ["eggs with boerewors and tomato", "maize porridge with honey", "scrambled eggs on toast with mushrooms"],
    meal: ["bobotie with yellow rice", "chicken with chakalaka and pap", "a vegetable potjie", "peri-peri chicken with rice"],
    early: ["a buttermilk rusk", "a savoury muffin", "yoghurt with granola"],
    snack: ["biltong and nuts", "a chicken mayo sandwich", "a cheese and chutney sandwich", "a slice of milk tart"],
    drink: ["a rooibos tea", "a glass of pinotage", "a glass of chenin blanc"],
  },
  african: {
    in: "D F G H",
    breakfast: ["plantain with eggs", "an omelette with chapati", "millet porridge with banana"],
    meal: ["jollof rice with chicken", "beef stew with ugali", "vegetable stew with rice", "chicken with fried plantain"],
    early: ["a mandazi", "fresh mango and pineapple", "banana bread"],
    snack: ["a vegetable samosa", "plantain chips", "a meat pie"],
    drink: ["a ginger beer", "a hibiscus drink"],
  },
  indian: {
    in: "VA VE VI VO VC VG VN VQ VR OP OA",
    breakfast: ["masala dosa with chutney", "poha with peanuts", "a masala omelette"],
    meal: ["paneer butter masala with rice", "chicken biryani", "dal makhani with roti", "a chana masala"],
    early: ["an idli with chutney", "a vegetable upma", "a masala omelette roll"],
    snack: ["a vegetable samosa", "a paneer wrap", "masala peanuts"],
    drink: ["a masala chai", "a mango lassi"],
  },
  southeast: {
    in: "VT VV VD VL VY W RP",
    breakfast: ["rice porridge with ginger", "nasi lemak", "fried rice with egg"],
    meal: ["green curry with rice", "chicken satay with rice", "beef rendang", "tofu with basil and rice"],
    early: ["a kaya toast", "fresh papaya and pineapple", "a pandan bun"],
    snack: ["spring rolls", "a pot of noodles", "a curry puff"],
    drink: ["an iced tea", "a coconut water"],
  },
  chinese: {
    in: "Z VH VM RC",
    breakfast: ["congee with spring onions", "steamed buns with egg", "fried noodles with chicken"],
    meal: ["beef with black pepper noodles", "sweet and sour chicken with rice", "braised tofu with rice"],
    early: ["a steamed bun", "a pineapple bun", "a sesame ball"],
    snack: ["dim sum", "a pot of noodles", "an egg tart"],
    drink: ["a jasmine tea", "a soy milk"],
  },
  japanese: {
    in: "RJ RO RK",
    breakfast: ["grilled salmon with rice", "a rolled omelette with rice", "rice porridge with pickles"],
    meal: ["chicken teriyaki with rice", "bibimbap", "a vegetable curry with rice", "soba noodles"],
    early: ["an onigiri", "a melon pan", "a red bean bun"],
    snack: ["an onigiri", "rice crackers", "an egg sandwich"],
    drink: ["a green tea", "a can of lager"],
  },
  oceanian: {
    in: "Y N A",
    breakfast: ["smashed avocado on toast", "corn fritters with tomato", "scrambled eggs with bacon"],
    meal: ["roast lamb with sweet potato", "barramundi with greens", "a pumpkin risotto"],
    early: ["banana bread", "a fruit and yoghurt pot", "a slice of fruit loaf"],
    snack: ["a meat pie", "an Anzac biscuit", "cheese and crackers"],
    drink: ["a flat white", "a glass of sauvignon blanc"],
  },
  american: {
    in: "K C P",
    breakfast: ["pancakes with maple syrup", "scrambled eggs with hash browns", "a breakfast burrito with sausage"],
    meal: ["barbecue chicken with corn", "mac and cheese", "meatballs with mash", "a veggie chilli"],
    early: ["a bagel with cream cheese", "a blueberry muffin", "yoghurt with granola"],
    snack: ["a turkey sandwich", "pretzels", "a chocolate chip cookie"],
    drink: ["a ginger ale", "a tomato juice"],
  },
  caribbean: {
    in: "M T",
    breakfast: ["huevos rancheros", "rice and beans with eggs", "scrambled eggs with ham and plantain"],
    meal: ["jerk chicken with rice and peas", "chicken in mole with rice", "black bean stew"],
    early: ["fresh mango and pineapple", "a sweet concha", "coconut bread"],
    snack: ["a bean burrito", "plantain chips", "a chicken quesadilla"],
    drink: ["a hibiscus water", "a rum punch"],
  },
  latin: {
    in: "S",
    breakfast: ["cheese arepas with eggs", "ham and cheese on toast", "fruit with granola and yoghurt"],
    meal: ["steak with chimichurri", "chicken with rice and beans", "a quinoa and pumpkin stew"],
    early: ["a pão de queijo", "a medialuna", "a guava pastry"],
    snack: ["a cheese empanada", "a beef empanada", "an alfajor"],
    drink: ["a glass of Malbec", "a guava juice"],
  },
};
// where no airport was given
const ANY = {
  breakfast: ["an omelette with tomatoes", "a cooked breakfast", "pancakes with fruit"],
  meal: ["chicken and rice", "pasta with tomato", "a vegetable curry", "beef stew with mash"],
  early: ["a bacon roll", "a croissant", "yoghurt and fruit", "a blueberry muffin", "porridge"],
  snack: ["a cheese toastie", "a sandwich", "crisps and a drink", "a chicken wrap", "nuts and a drink"],
  drink: ["sparkling water"],
};
// What First and Club have instead, by the same kitchens: three starters, three main courses and three desserts, and the last main course and
// the first starter are without meat or fish
const FINE = {
  british: [
    ["heritage tomatoes with goat's curd", "smoked salmon with horseradish", "potted shrimps on toast"],
    ["fillet of beef with a red wine sauce", "roast cod with samphire", "wild mushroom and truffle pithivier"],
    ["apple and blackberry crumble", "sticky toffee pudding", "Stilton with quince"],
  ],
  french: [
    ["a warm goat's cheese salad", "duck terrine with cornichons", "scallops in brown butter"],
    ["duck breast with cherries", "sea bass with fennel", "a gratin of leeks and Comté"],
    ["tarte Tatin", "crème brûlée", "Brie and Roquefort"],
  ],
  iberian: [
    ["chilled almond soup", "cured ham with melon", "grilled octopus with paprika"],
    ["slow-cooked pork cheeks", "monkfish with saffron", "roasted peppers filled with rice"],
    ["crema catalana", "almond cake with orange", "Manchego with quince"],
  ],
  italian: [
    ["burrata with basil", "vitello tonnato", "bresaola with rocket"],
    ["veal with sage and lemon", "sea bream with olives", "pumpkin ravioli in butter"],
    ["tiramisu", "panna cotta with berries", "Pecorino with honey"],
  ],
  greek: [
    ["grilled halloumi with figs", "taramasalata with warm bread", "prawns with ouzo and tomato"],
    ["slow-roast lamb with oregano", "sea bass with lemon potatoes", "baked aubergine with feta"],
    ["orange filo cake", "baklava", "yoghurt with thyme honey"],
  ],
  german: [
    ["white asparagus with herbs", "smoked trout with horseradish", "venison ham with cranberries"],
    ["veal in a morel sauce", "pike-perch with riesling", "chanterelles with bread dumplings"],
    ["Black Forest gateau", "apple strudel", "mountain cheese with grapes"],
  ],
  dutch: [
    ["beetroot with aged Gouda", "smoked eel on toast", "North Sea shrimp cocktail"],
    ["beef tenderloin with mustard", "sole in butter", "a tart of chicory and blue cheese"],
    ["warm apple tart", "stroopwafel ice cream", "aged Gouda with fig bread"],
  ],
  nordic: [
    ["pickled beetroot with goat's cheese", "gravlax with dill", "toast with prawns and roe"],
    ["reindeer with lingonberries", "Arctic char with new potatoes", "barley with wild mushrooms"],
    ["cloudberries with cream", "cardamom cake", "brown cheese with crispbread"],
  ],
  central: [
    ["chilled beetroot soup", "smoked duck with plum", "herring with apple"],
    ["duck with red cabbage", "carp with paprika", "potato dumplings with mushrooms"],
    ["poppy seed cake", "plum dumplings", "a cheese plate with walnuts"],
  ],
  turkish: [
    ["smoked aubergine with yoghurt", "stuffed vine leaves with lamb", "sea bass carpaccio"],
    ["lamb shank with aubergine purée", "grilled sea bream", "artichokes in olive oil"],
    ["pistachio baklava", "rice pudding", "apricots with clotted cream"],
  ],
  arab: [
    ["hummus, moutabal and tabbouleh", "spiced prawns", "lamb kibbeh"],
    ["slow-cooked lamb with saffron rice", "hammour with lime", "stuffed courgettes in tomato"],
    ["dates with mascarpone", "umm ali", "rosewater panna cotta"],
  ],
  maghreb: [
    ["a salad of roasted peppers", "a chicken pastilla", "grilled sardines"],
    ["lamb with prunes and almonds", "sea bass with chermoula", "couscous with seven vegetables"],
    ["orange with cinnamon", "almond pastries", "mint and honey parfait"],
  ],
  southAfrican: [
    ["butternut soup with coconut", "ostrich carpaccio", "smoked snoek pâté"],
    ["springbok loin with a berry sauce", "kingklip with lemon butter", "pumpkin and feta tart"],
    ["malva pudding with custard", "milk tart", "Cape cheeses with fig preserve"],
  ],
  african: [
    ["avocado with mango", "spiced prawns with lime", "grilled chicken skewers"],
    ["beef fillet with a pepper sauce", "tilapia with ginger", "groundnut stew with greens"],
    ["pineapple with vanilla", "coconut cake", "a mango sorbet"],
  ],
  indian: [
    ["paneer tikka", "tandoori prawns", "lamb seekh kebab"],
    ["lamb rogan josh with saffron rice", "Kerala fish curry", "dal makhani with stuffed breads"],
    ["rasmalai", "mango kulfi", "carrot halwa"],
  ],
  southeast: [
    ["green papaya salad", "crab spring rolls", "chicken satay"],
    ["massaman beef curry", "black cod with tamarind", "tofu in red curry"],
    ["mango with sticky rice", "coconut ice cream", "pandan cake"],
  ],
  chinese: [
    ["marinated lotus root and mushrooms", "drunken chicken", "chilled abalone"],
    ["braised short rib with star anise", "steamed cod with ginger", "braised tofu with pak choi"],
    ["mango pudding", "red bean pancakes", "sesame dumplings"],
  ],
  japanese: [
    ["chilled tofu with ginger", "sashimi of sea bream", "seared wagyu with ponzu"],
    ["wagyu sukiyaki with rice", "miso black cod", "vegetable tempura with soba"],
    ["matcha ice cream", "yuzu cheesecake", "strawberries with mochi"],
  ],
  oceanian: [
    ["pumpkin and macadamia salad", "Sydney rock oysters", "kingfish with finger lime"],
    ["lamb rack with rosemary", "barramundi with lemon myrtle", "a tart of goat's cheese and beetroot"],
    ["pavlova with passion fruit", "lamington with raspberries", "Tasmanian cheeses"],
  ],
  american: [
    ["a wedge salad with blue cheese", "a crab cake", "shrimp cocktail"],
    ["filet mignon with a peppercorn sauce", "halibut with sweetcorn", "wild mushroom risotto"],
    ["New York cheesecake", "an ice cream sundae", "key lime pie"],
  ],
  caribbean: [
    ["a salad of mango and avocado", "conch fritters", "ceviche with lime"],
    ["beef fillet with a rum glaze", "red snapper with coconut", "plantain and black bean cakes"],
    ["rum and raisin cake", "coconut flan", "grilled pineapple"],
  ],
  latin: [
    ["hearts of palm salad", "ceviche with sweet potato", "an empanada of slow-cooked beef"],
    ["rib-eye with chimichurri", "sea bass with a corn purée", "quinoa with roasted squash"],
    ["dulce de leche flan", "alfajores with coffee ice cream", "a guava and cheese plate"],
  ],
};
const PLAIN = [
  ["a salad of roasted beetroot", "smoked salmon with lemon", "a chicken terrine with chutney"],
  ["beef fillet with a red wine sauce", "sea bass with fennel", "wild mushroom risotto"],
  ["a chocolate tart", "berries with cream", "a plate of cheese"],
];
const MORNING = [
  ["a fruit plate with yoghurt", "fresh pastries", "bircher muesli"],
  ["eggs Benedict", "smoked salmon with scrambled eggs", "French toast with berries"],
];
// a lighter one before landing, when it is not the morning
const LIGHTER = ["a warm chicken salad", "a plate of smoked fish", "a tomato and mozzarella tart"];
// the menu at the front: { starter, main, pudding }, or for the last meal just main
// (with an airline's own beside it: its starters and desserts, and two of the three main courses)
export function fineMenu(icao, early, light, own, only) {
  // (where all of the food is the airline's own: three of each already, and its breakfast)
  if (only) return early ? { starter: only.early, main: only.breakfast, pudding: only.early } : { starter: own[0], main: own[1], pudding: own[2] };
  const local = FINE[kitchen(icao)] || PLAIN,
    [starter, main, pudding] = own
      ? [
          [own[0][0], own[0][1], local[0].find((x) => !own[0].includes(x) && x != local[0][0]) || local[0][1]],
          [own[1][0], local[1].slice(0, 2).find((x) => x != own[1][0]), own[1][1]],
          [...own[2], local[2].find((x) => !own[2].includes(x))],
        ]
      : local;
  return early ? { starter: MORNING[0], main: MORNING[1], pudding: MORNING[0] } : { starter, main: light ? LIGHTER : main, pudding };
}
// (the longest start of the code that is listed is the one that counts: LT is Turkey, FA South Africa, and any other F the rest of Africa)
const BY = Object.fromEntries(Object.entries(MENUS).flatMap(([k, m]) => m.in.split(" ").map((c) => [c, k])));
export const kitchen = (icao = "") => {
  const c = String(icao || "").toUpperCase();
  return BY[c.slice(0, 2)] || BY[c.slice(0, 1)] || "";
};
export const menuFrom = (icao) => MENUS[kitchen(icao)] || ANY;
// no alcohol is carried out of these
export const dry = (icao = "") => /^(OE|OK|OI|OP|OA|HL)/.test(String(icao || "").toUpperCase());
export const ALCOHOL =
  /Singapore Sling|martini|cava|beer|lager|ale$|pilsner|wine|Bordeaux|Rioja|prosecco|Assyrtiko|pinotage|chenin|sauvignon|Malbec|gin and|rum/;
// what has meat or fish in it
const MEAT =
  /stuffed cabbage|green curry|farmer|open rye|chicken|beef|lamb|ham\b|bacon|sausage|turkey|biltong|boerewors|steak|goulash|schnitzel|meat|fish|cod\b|salmon|barramundi|chorizo|pancetta|merguez|sucuk|reindeer|burger|köfte|kofta|moussaka|lasagne|coq au vin|cottage pie|bobotie|full English|cooked breakfast|rendang|biryani|jollof|satay|dim sum|nasi lemak|curry puff|roast|jerk|bibimbap|machboos|pie, |croque|quiche|merguez|harissa|bourguignon|cottage|spring rolls|crisps and|pork|prawn|lobster|dan dan|duck|snoek/;
export const meatless = (x) => !MEAT.test(x);
// Three of a list, one of them at least without meat: what is loaded for one meal of one flight. r() gives a number from 0 to 1
export function three(list, r) {
  const mixed = list
      .map((x) => [r(), x])
      .sort((a, b) => a[0] - b[0])
      .map((x) => x[1]),
    green = mixed.find(meatless),
    rest = mixed.filter((x) => x != green);
  // (two with meat beside it where there are two)
  rest.sort((a, b) => meatless(a) - meatless(b));
  return [...rest.slice(0, green ? 2 : 3), ...(green ? [green] : [])];
}
