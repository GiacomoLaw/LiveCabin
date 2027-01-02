// Where the people on board are from, and so what they are called: most from where the flight leaves or where it goes, and some from anywhere.
//   in      what the letters of the airports there begin with: the longest that fits counts
//   her, him, last    names; skin and hair    the usual ones, from those in people.js
//   mix     how many of those who live there have a name from somewhere else

const FAIR = ["#f0c9a8", "#f5d7bd", "#f5d7bd", "#e2b48f"];
const OLIVE = ["#f0c9a8", "#e2b48f", "#e2b48f", "#c98f66"];
const EAST = ["#f0c9a8", "#f5d7bd", "#e8bf98"];
const WARM = ["#e2b48f", "#c98f66", "#c98f66", "#a06a45"];
const DEEP = ["#744a31", "#744a31", "#a06a45", "#5d3a27"];
const LIGHT = ["#4a3426", "#6e4a2c", "#b08a4f", "#b08a4f", "#7a3b22", "#2b211b"];
const BROWN = ["#2b211b", "#4a3426", "#4a3426", "#6e4a2c", "#1b1a1c"];
const DARK = ["#1b1a1c", "#1b1a1c", "#2b211b"];
const P = (her, him, last, skin, hair, more = {}) => ({
  her: her.split(" "),
  him: him.split(" "),
  last: last.split(" ").map((x) => x.replaceAll("_", " ")),
  skin,
  hair,
  ...more,
});
export const PLACES = {
  british: P(
    "Amelia Isla Grace Ella Ruth Alice Hannah Lucy Emily Sophie Jessica Claire Helen Megan Rebecca Gemma Nicola Poppy",
    "Oliver George Arthur Leo Theo Jack Henry Samuel Finn Thomas Daniel Callum Gareth Simon Ben Harry Rhys Stuart",
    "Hughes Carter Bennett Shaw Murphy Walsh Ward Ellis Price Marsh Reid Fox Lowe Grant Cooper Turner Morgan Fraser Hill Baker",
    FAIR,
    LIGHT,
    { in: "EG", mix: 0.24 },
  ),
  irish: P(
    "Aoife Niamh Ciara Saoirse Orla Sinéad Róisín Clodagh Emma Gráinne",
    "Cian Oisín Conor Seán Pádraig Darragh Eoin Declan Liam Fionn",
    "Murphy Kelly O'Sullivan Walsh Byrne Ryan O'Connor Doyle Gallagher Nolan Kavanagh",
    FAIR,
    LIGHT,
    { in: "EI", mix: 0.14 },
  ),
  french: P(
    "Camille Chloé Manon Léa Inès Élodie Juliette Margaux Claire Aurélie Louise Pauline",
    "Louis Hugo Lucas Antoine Julien Mathieu Nicolas Baptiste Clément Étienne Romain Gabriel",
    "Moreau Lefèvre Dubois Girard Laurent Roux Fontaine Chevalier Mercier Garnier Faure Blanc",
    OLIVE,
    BROWN,
    { in: "LF NW NT TF FM", mix: 0.2 },
  ),
  german: P(
    "Lena Hanna Klara Sophie Katharina Greta Julia Anja Franziska Lea Heike Sabine",
    "Felix Jonas Lukas Maximilian Stefan Matthias Tobias Jan Florian Moritz Uwe Andreas",
    "Schmidt Weber Fischer Keller Wagner Becker Hoffmann Schäfer Huber Brunner Vogel Krause",
    FAIR,
    LIGHT,
    { in: "ED ET LO LS", mix: 0.18 },
  ),
  dutch: P(
    "Sanne Fleur Lotte Emma Anouk Femke Marieke Lieke Eva Ilse",
    "Daan Sem Bram Lars Jeroen Pieter Thijs Maarten Wout Ruben",
    "de_Vries Jansen Bakker Visser Smit Peeters Janssens Mertens van_Dijk Vermeulen Willems",
    FAIR,
    LIGHT,
    { in: "EH EB EL", mix: 0.2 },
  ),
  nordic: P(
    "Astrid Freja Ingrid Elsa Maja Sofie Linnea Aino Signe Helmi Nora Karin",
    "Erik Lars Emil Nils Oskar Mikkel Anders Magnus Johan Eero Henrik Sven",
    "Jensen Lindgren Hansen Johansson Nilsen Larsen Berg Virtanen Andersen Dahl Korhonen Holm",
    FAIR,
    ["#b08a4f", "#b08a4f", "#6e4a2c", "#4a3426"],
    { in: "EK ES EN EF BI EV EY EE", mix: 0.14 },
  ),
  spanish: P(
    "Lucía Marta Carmen Elena Sara Paula Laura Nuria Pilar Alba Cristina Inés",
    "Pablo Mateo Javier Álvaro Diego Sergio Jorge Rubén Hugo Carlos Íñigo Miguel",
    "García Torres Fernández Moreno Jiménez Navarro Romero Ortega Vidal Serrano Castro Ramos",
    OLIVE,
    BROWN,
    { in: "LE GC GE", mix: 0.14 },
  ),
  portuguese: P(
    "Ana Beatriz Inês Mariana Catarina Joana Sofia Carolina Rita Larissa",
    "João Tiago Rui Miguel Gonçalo Pedro Diogo Rafael Bruno Thiago",
    "Silva Costa Santos Ferreira Oliveira Pereira Almeida Carvalho Ribeiro Lopes",
    OLIVE,
    BROWN,
    { in: "LP", mix: 0.14 },
  ),
  italian: P(
    "Giulia Chiara Sofia Martina Francesca Alessia Elisa Valentina Federica Beatrice",
    "Luca Marco Paolo Matteo Lorenzo Andrea Davide Alessandro Giovanni Stefano",
    "Rossi Ferrari Russo Bianchi Romano Colombo Ricci Marino Greco Conti Gallo",
    OLIVE,
    BROWN,
    { in: "LI LM", mix: 0.12 },
  ),
  greek: P(
    "Eleni Maria Katerina Sofia Dimitra Ioanna Despina Zoe",
    "Nikos Giorgos Dimitris Kostas Yannis Petros Andreas Stavros",
    "Papadopoulos Nikolaidis Georgiou Ioannou Pappas Christou Makris Vlachos",
    OLIVE,
    DARK,
    { in: "LG LC", mix: 0.12 },
  ),
  turkish: P(
    "Elif Zeynep Ayşe Defne Merve Selin Esra Derya",
    "Mehmet Emre Can Mustafa Burak Kerem Ali Murat",
    "Yılmaz Kaya Demir Çelik Şahin Aydın Arslan Doğan",
    OLIVE,
    DARK,
    { in: "LT UB UG UD", mix: 0.14 },
  ),
  slavic: P(
    "Anna Katarzyna Petra Ivana Zuzana Magda Jana Milena Ana Ewa Tereza Olena",
    "Tomasz Jakub Petr Ivan Marek Nikola Luka Piotr Ondřej Milan Andriy Filip",
    "Novak Kowalski Horvat Nowak Dvořák Wójcik Kovács Petrović Marković Popescu Ivanov Szabó",
    FAIR,
    LIGHT,
    { in: "EP LK LZ LH LR LB LD LJ LQ LY LW LA LU BK U", mix: 0.1 },
  ),
  arab: P(
    "Fatima Aisha Layla Noor Mariam Salma Huda Yasmin Rania Dalia",
    "Omar Yusuf Ahmed Khalid Hassan Karim Tariq Sami Ibrahim Faisal",
    "Al-Sayed Haddad Mansour Khalil Nasser Rahman Saleh Aziz Farouk Hamdan",
    WARM,
    DARK,
    { in: "O HE HL HS DT DA GM", mix: 0.34 },
  ),
  israeli: P(
    "Noa Yael Tamar Maya Shira Michal Rotem Avital",
    "Eitan Yonatan Amir Gal Oren Ido Lior Nadav",
    "Cohen Levi Mizrahi Peretz Biton Friedman Katz Shapira",
    OLIVE,
    BROWN,
    { in: "LL", mix: 0.12 },
  ),
  indian: P(
    "Priya Ananya Kavya Meera Deepa Nisha Pooja Sunita Aditi Lakshmi",
    "Arjun Rahul Vikram Rohan Sanjay Amit Karthik Imran Ravi Nikhil",
    "Patel Sharma Khan Singh Iyer Reddy Gupta Mehta Nair Fernando Chowdhury Kapoor",
    ["#c98f66", "#a06a45", "#a06a45", "#744a31"],
    DARK,
    { in: "V OP OA", mix: 0.08 },
  ),
  japanese: P(
    "Yuki Sakura Aoi Hina Misaki Ayaka Mio Emi Naomi Rina",
    "Haruto Kenta Sota Takumi Daiki Hiroshi Kaito Satoshi Kenji Ryo",
    "Tanaka Sato Suzuki Takahashi Watanabe Ito Yamamoto Nakamura Kobayashi Kato",
    EAST,
    DARK,
    { in: "RJ RO", mix: 0.06 },
  ),
  korean: P(
    "Ji-woo Seo-yeon Min-ji Soo-jin Ha-eun Yuna Eun-ji Hye-jin",
    "Min-jun Ji-hoon Seung-ho Hyun-woo Dong-hyun Tae-yang Joon Sung-min",
    "Kim Lee Park Choi Jung Kang Cho Yoon Lim Han",
    EAST,
    DARK,
    { in: "RK ZK", mix: 0.05 },
  ),
  chinese: P(
    "Mei Xin-Yi Li-Na Jing Yan Hui-Min Siu-ling Wen Ying Fang",
    "Wei Jun-Jie Hao Ming Kai Ka-ho Lei Tao Zhi-Wei Jian",
    "Chen Wong Li Zhang Liu Huang Lin Wu Chan Cheung Zhao Lau",
    EAST,
    DARK,
    { in: "Z VH VM RC", mix: 0.08 },
  ),
  southeast: P(
    "Siti Mai Linh Ploy Dewi Maria Nurul Anong Thu Angel",
    "Rizal Minh Somchai Budi Jose Hafiz Tuan Anan Agus Mark",
    "Nguyen Tran Santos Reyes Rahman Ismail Wijaya Tan Suwan Pham Cruz Lim",
    ["#e8bf98", "#e2b48f", "#c98f66", "#a06a45"],
    DARK,
    { in: "W RP VT VV VD VL VY", mix: 0.22 },
  ),
  southafrican: P(
    "Thandi Nomsa Lerato Zanele Annelie Palesa Nandi Elmarie Ayesha Chantelle",
    "Sipho Johan Bongani Themba Pieter Kagiso Riaan Ryan Imraan Lwazi",
    "Nkosi Dlamini Botha Mokoena Naidoo Khumalo van_Wyk Molefe Pillay Ndlovu Steyn Smith",
    ["#744a31", "#744a31", "#a06a45", "#f0c9a8", "#c98f66"],
    DARK,
    { in: "FA FB FD FX FY FV FL FQ FW", mix: 0.1 },
  ),
  african: P(
    "Amina Ngozi Wanjiru Abena Esi Chiamaka Achieng Tigist Fatou Adaeze",
    "Kwame Chidi Kamau Emeka Otieno Kofi Dawit Moussa Tunde Juma",
    "Okafor Mensah Mwangi Adeyemi Diallo Kamau Tesfaye Owusu Otieno Traoré Balogun",
    DEEP,
    DARK,
    { in: "F H D G", mix: 0.14 },
  ),
  american: P(
    "Emma Olivia Madison Ashley Jennifer Megan Hannah Samantha Brooke Nicole Jasmine Lauren",
    "Noah Ethan Jacob Tyler Ryan Brandon Michael Kevin Justin Marcus Logan Scott",
    "Johnson Miller Davis Wilson Anderson Taylor Moore Jackson Thompson Harris Clark Robinson",
    ["#f0c9a8", "#f5d7bd", "#e2b48f", "#a06a45", "#744a31"],
    [...LIGHT, "#1b1a1c"],
    { in: "K C P", mix: 0.3 },
  ),
  latin: P(
    "Valentina Camila Gabriela Daniela Mariana Andrea Ximena Renata Luz Paola",
    "Santiago Alejandro Andrés Luis Juan Carlos Emiliano Felipe Óscar Ricardo",
    "Rodríguez Martínez López Hernández González Pérez Ramírez Flores Gómez Díaz Vargas Rojas",
    ["#f0c9a8", "#e2b48f", "#c98f66", "#a06a45"],
    BROWN,
    { in: "S M", mix: 0.08 },
  ),
  brazilian: P(
    "Larissa Beatriz Juliana Fernanda Camila Letícia Amanda Bruna",
    "Thiago Rafael Gustavo Felipe Bruno Lucas Leandro Vinícius",
    "Silva Santos Oliveira Souza Lima Pereira Costa Ferreira Rocha Barbosa",
    ["#f0c9a8", "#e2b48f", "#c98f66", "#a06a45", "#744a31"],
    BROWN,
    { in: "SB SD SN SS SW SI SJ", mix: 0.08 },
  ),
  caribbean: P(
    "Shanice Keisha Alicia Simone Marcia Tamara Renée Joy",
    "Andre Jermaine Devon Marlon Tyrone Winston Dwayne Delroy",
    "Campbell Williams Brown Charles Joseph Baptiste Clarke Gordon",
    DEEP,
    DARK,
    { in: "MK TA TB TG TL TN TT TV MY MW MB", mix: 0.2 },
  ),
  australian: P(
    "Charlotte Matilda Ruby Chloe Zoe Lauren Kirsty Bronte Tahlia Georgia",
    "Jack Lachlan Cooper Riley Angus Mitchell Hamish Lachie Brett Callum",
    "Smith Jones Williams Brown Wilson Taylor Campbell Kelly Mitchell Robinson Ngata Walker",
    FAIR,
    LIGHT,
    { in: "Y NZ", mix: 0.26 },
  ),
  pacific: P(
    "Mele Sina Losa Hina Teuila Salote Vaimiti Moana",
    "Sione Tama Manu Ioane Semisi Teva Viliami Sosefo",
    "Tuilagi Fonoti Tupou Leota Taufa Naufahu Vakauta Wamytan",
    WARM,
    DARK,
    { in: "N A", mix: 0.24 },
  ),
};
const BY = new Map(Object.entries(PLACES).flatMap(([k, p]) => p.in.split(" ").map((c) => [c, k])));
const ALL = Object.keys(PLACES);
export const placeOf = (icao) => {
  const c = String(icao || "").toUpperCase();
  return BY.get(c.slice(0, 2)) || BY.get(c.slice(0, 1)) || "";
};
// how many are from where it leaves, and how many from where it goes: on the way to a holiday nearly all of them live where it leaves
const FROM = { holiday: [0.76, 0.12], ski: [0.76, 0.12], home: [0.12, 0.76], weekend: [0.62, 0.26] };
// Gives everyone their name, a group at a time. r is a line of chances of its own, so that the rest of the flight is as it would have been
export function nameAll(people, cfg, r) {
  const a = placeOf(cfg.dep),
    b = placeOf(cfg.arr),
    one = (list) => list[Math.floor(r() * list.length)];
  if (!a && !b) return;
  const [out, back] = FROM[cfg.trip] || [0.46, 0.42],
    home = () => {
      const x = r(),
        k = x < out ? a || b : x < out + back ? b || a : one(ALL);
      return r() < PLACES[k].mix ? one(ALL) : k;
    };
  const groups = new Map(),
    used = new Set(),
    taken = new Map();
  for (const p of people) groups.set(p.group, [...(groups.get(p.group) || []), p]);
  for (const list of groups.values()) {
    const first = home(),
      { kind } = list[0],
      surname = [one(PLACES[first].last), one(PLACES[first].last), one(PLACES[first].last)].sort(
        (x, y) => (taken.get(x) || 0) - (taken.get(y) || 0),
      )[0],
      shared = kind == "family" || (kind == "couple" && r() < 0.6),
      start = r() < 0.5;
    if (shared) taken.set(surname, (taken.get(surname) || 0) + list.length);
    list.forEach((p, i) => {
      // (friends and couples are mostly from the same place, colleagues less often)
      const W = PLACES[shared || !i || r() < (kind == "work" ? 0.6 : 0.85) ? first : home()],
        her = (kind == "couple" || (kind == "family" && !p.child)) && i < 2 && r() < 0.94 ? start == !i : r() < 0.5;
      let name;
      for (let k = 0; k < 60; k++) {
        name = `${one(her ? W.her : W.him)} ${shared ? surname : one(W.last)}`;
        if (!used.has(name)) break;
      }
      used.add(name);
      p.name = name;
      p.skin = one(W.skin);
      if (!/8b8782|d8d2c6/.test(p.hair)) p.hair = one(W.hair);
      p.long = r() < (her ? (p.age > 60 ? 0.4 : 0.82) : 0.04);
    });
  }
}
