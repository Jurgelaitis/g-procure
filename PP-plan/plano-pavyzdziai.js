/* ============================================================================
 * G-Procure  PP-plan/plano-pavyzdziai.js   (window.GP_PLANO_PAVYZDZIAI)
 *
 * Mokomieji planų pavyzdžiai pagal organizacijos tipą (2026-12-29, naudotojo tikslas - įrankis ir kitoms organizacijoms: iki tol pavyzdys
 * buvo tik EPSO-G grupės, todėl kitai organizacijai rodė nulius). Visi pirkimai ir vardai išgalvoti; kiekviename pavyzdyje - atvejai,
 * kuriuos įrankis turi parodyti: viršyta mažos vertės dalių suma, specialiosios paslaugos, pirkimas be BVPŽ kodo, panašūs pirkimai.
 * Rodoma tik per GP_PAVYZDYS (juosta, neišsaugoma). Grynos funkcijos: nieko nesaugo ir nesiunčia.
 * ========================================================================== */
(function (global) {
  "use strict";

  var TIPAI = [
    { id: "savivaldybe", pav: "Savivaldybė", org: { kodas: "ORG-1", pavadinimas: "Išgalvota savivaldybė", istatymas: "VPI" } },
    { id: "ligonine", pav: "Ligoninė", org: { kodas: "ORG-1", pavadinimas: "Išgalvota ligoninė", istatymas: "VPI" } },
    { id: "mokykla", pav: "Mokykla", org: { kodas: "ORG-1", pavadinimas: "Išgalvota mokykla", istatymas: "VPI" } },
    { id: "vandentvarka", pav: "Vandentvarkos įmonė", org: { kodas: "ORG-1", pavadinimas: "Išgalvota vandentvarkos įmonė", istatymas: "PI" } },
    { id: "grupe", pav: "EPSO-G grupė", org: null }
  ];

  // [rūšis, objektas, vertė, būdas, BVPŽ, padalinys, sutarties mėnuo, diena, kiti laukai]
  var P = "Prekės", S = "Paslaugos", D = "Darbai";
  var EILUTES = {
    savivaldybe: [
      [D, "Gatvės rekonstrukcija su apšvietimu", 1850000, "S-AK", "45233140-2", "Statybos skyrius", 11, 30],
      [D, "Pradinės mokyklos stogo remontas", 160000, "MV-SAB", "45261900-3", "Statybos skyrius", 7, 15],
      [S, "Socialinio darbo paslaugos asmens namuose", 300000, "S-AK", "85312000-9", "Socialinės paramos skyrius", 6, 30],
      [S, "Gatvių valymas ir šlavimas", 145000, "S-AK", "90610000-6", "Ūkio skyrius", 9, 30],
      [S, "Mokinių vežimas specialiuoju transportu", 190000, "S-AK", "60130000-8", "Švietimo skyrius", 8, 20],
      [P, "Nešiojamieji kompiuteriai administracijai", 42000, "MV-SAB", "30213100-6", "Informacinių technologijų skyrius", 9, 15],
      [P, "Planšetiniai kompiuteriai bibliotekoms", 35000, "MV-SAB", "30213200-7", "Kultūros skyrius", 10, 15],
      [P, "Vaikų žaidimų aikštelės įrenginiai", 58000, "MV-SAB", "37535200-9", "Ūkio skyrius", 7, 31],
      [P, "Biuro reikmenys", 9000, "MV-NR", "30192000-1", "Bendrasis skyrius", 6, 30],
      [S, "Statybos techninė priežiūra", 38000, "MV-SAB", "71247000-1", "Statybos skyrius", 8, 15],
      [S, "Inžinerinio projektavimo paslaugos", 26000, "MV-NR", "71320000-7", "Statybos skyrius", 7, 1],
      [S, "Miesto šventės organizavimas", 24000, "MV-NR", "79952000-2", "Kultūros skyrius", 6, 10],
      [S, "Draudimo paslaugos", 31000, "MV-SAB", "66510000-8", "Bendrasis skyrius", 12, 1],
      [S, "Informacinės sistemos priežiūra", 18000, "MV-NR", "", "Informacinių technologijų skyrius", 12, 10]
    ],
    ligonine: [
      [P, "Ultragarso įranga", 240000, "T-AK", "33112200-0", "Diagnostikos skyrius", 10, 30],
      [P, "Farmacijos produktai", 320000, "T-AK", "33600000-6", "Vaistinė", 9, 30],
      [P, "Laboratoriniai reagentai", 95000, "S-AK", "33696500-0", "Laboratorija", 8, 31],
      [P, "Vienkartinės medicinos priemonės", 64000, "MV-SAB", "33140000-3", "Slaugos skyrius", 7, 15],
      [P, "Pirštinės ir tvarsliava", 28000, "MV-NR", "33141000-0", "Slaugos skyrius", 11, 15],
      [S, "Pacientų maitinimas", 280000, "S-AK", "55320000-9", "Ūkio skyrius", 12, 1],
      [S, "Medicinos įrangos priežiūra", 52000, "MV-SAB", "50421000-2", "Technikos skyrius", 9, 1],
      [S, "Medicinos atliekų tvarkymas", 33000, "MV-SAB", "90524000-6", "Ūkio skyrius", 7, 31],
      [S, "Skalbimo paslaugos", 41000, "MV-SAB", "98310000-9", "Ūkio skyrius", 10, 1],
      [P, "Lovos skalbiniai", 17000, "MV-NR", "39512000-4", "Ūkio skyrius", 8, 15],
      [S, "Ligoninės informacinės sistemos priežiūra", 45000, "MV-SAB", "72267000-4", "Informacinių technologijų skyrius", 6, 30],
      [D, "Priimamojo patalpų remontas", 130000, "MV-SAB", "45215140-0", "Technikos skyrius", 11, 20],
      [S, "Darbuotojų kvalifikacijos kėlimas", 12000, "MV-NR", "", "Personalo skyrius", 9, 30]
    ],
    mokykla: [
      [S, "Mokinių maitinimas", 230000, "S-AK", "55524000-9", "Ūkio dalis", 8, 20],
      [P, "Vadovėliai", 21000, "MV-NR", "22112000-8", "Biblioteka", 7, 31],
      [P, "Interaktyvūs ekranai", 39000, "MV-SAB", "30231320-6", "Informacinių technologijų kabinetas", 8, 15],
      [P, "Nešiojamieji kompiuteriai mokytojams", 34000, "MV-SAB", "30213100-6", "Informacinių technologijų kabinetas", 10, 15],
      [P, "Klasių baldai", 27000, "MV-NR", "39160000-1", "Ūkio dalis", 8, 10],
      [P, "Kanceliarinės prekės", 4500, "MV-NZ", "30192000-1", "Raštinė", 9, 10],
      [P, "Popierius", 3200, "MV-NZ", "30197643-5", "Raštinė", 9, 20],
      [S, "Patalpų valymas", 36000, "MV-SAB", "90911200-8", "Ūkio dalis", 12, 15],
      [S, "Pastato apsauga", 14000, "MV-NR", "79710000-4", "Ūkio dalis", 12, 20],
      [D, "Sporto salės remontas", 98000, "MV-SAB", "45212200-8", "Ūkio dalis", 8, 25],
      [S, "Pažintinių išvykų transportas", 8000, "MV-NR", "", "Direktoriaus pavaduotoja ugdymui", 9, 30]
    ],
    vandentvarka: [
      [D, "Nuotekų valymo įrenginių rekonstrukcija", 6200000, "T-SD", "45252100-9", "Statybos skyrius", 12, 15],
      [D, "Vandentiekio tinklų atnaujinimas", 980000, "S-AK", "45231300-8", "Tinklų skyrius", 10, 30],
      [P, "Nuotekų siurbliai", 48000, "MV-SAB", "42122220-8", "Nuotekų skyrius", 8, 31],
      [P, "Vandens siurbliai", 36000, "MV-SAB", "42122000-0", "Vandens gavybos skyrius", 9, 30],
      [P, "Išmanieji vandens skaitikliai", 390000, "S-AK", "38421100-3", "Tinklų skyrius", 11, 15],
      [P, "Vandens valymo chemikalai", 55000, "MV-SAB", "24962000-5", "Vandens gavybos skyrius", 7, 31],
      [P, "Elektra", 850000, "T-AK", "09310000-5", "Energetikos skyrius", 12, 1],
      [S, "Dumblo šalinimas", 120000, "S-AK", "90513900-5", "Nuotekų skyrius", 9, 15],
      [S, "Laboratoriniai vandens tyrimai", 22000, "MV-NR", "71900000-7", "Laboratorija", 6, 30],
      [S, "Siurblių remontas", 29000, "MV-NR", "50511000-0", "Technikos skyrius", 10, 1],
      [P, "Avarinės tarnybos automobilis", 115000, "S-AK", "34144000-8", "Transporto skyrius", 11, 1],
      [P, "Darbo drabužiai", 16000, "MV-NR", "18110000-3", "Darbų saugos tarnyba", 7, 15],
      [S, "Sąskaitų siuntimo paslauga", 19000, "MV-NR", "", "Klientų aptarnavimo skyrius", 12, 10]
    ]
  };

  // EPSO-G grupės pavyzdys (nuo 2026-11-07; iki 2026-12-29 buvo įrankio puslapyje): [nr, įmonė, rūšis, objektas, vertė, būdas, BVPŽ, iniciatorius, padalinys, mėnuo, diena, prioritetas]
  var GRUPE = [
    [1, "LITGRID", P, "Kortelių spausdintuvas", 14900, "MV-NZ", "30232130-4", "Rūta Rūtaitė", "Fizinės saugos skyrius", 6, 30, "Žemas"],
    [13, "LITGRID", P, "Nešiojamieji kompiuteriai", 38000, "MV-SAB", "30213100-6", "Rūta Rūtaitė", "IT skyrius", 9, 15],
    [14, "LITGRID", P, "Monitoriai", 22000, "MV-NR", "30231300-0", "Rūta Rūtaitė", "IT skyrius", 10, 15],
    [2, "LITGRID", S, "Automatizacijos sprendinių kūrimo bei vystymo paslaugos", 1500000, "T-SD", "72200000-7", "Eglė Eglaitė", "Pirkimų skyrius", 12, 15, "Aukštas"],
    [15, "LITGRID", S, "Programinės įrangos priežiūra", 60000, "S-AK", "72267000-4", "Eglė Eglaitė", "IT skyrius", 7, 31],
    [16, "LITGRID", S, "Programinės įrangos palaikymas", 95000, "S-AK", "72261000-2", "Eglė Eglaitė", "IT skyrius", 8, 31],
    [3, "LITGRID", S, "NT nuomos Kaune konsultacinės paslaugos", 50000, "S-AK", "79410000-1", "Lina Linaitė", "Bendrųjų reikalų skyrius", 9, 30],
    [17, "LITGRID", S, "Valdymo konsultacijos", 45000, "MV-SAB", "79411000-8", "Lina Linaitė", "Strategijos skyrius", 10, 30],
    [18, "LITGRID", S, "Transporto priemonių remontas", 30000, "MV-NR", "50110000-9", "Tomas Tomaitis", "Ūkio skyrius", 6, 30],
    [19, "LITGRID", S, "Padangų keitimas ir remontas", 25000, "MV-NR", "50116500-6", "Tomas Tomaitis", "Ūkio skyrius", 8, 31],
    [20, "LITGRID", S, "Automobilių plovimas", 8000, "MV-NZ", "50112300-6", "Tomas Tomaitis", "Ūkio skyrius", 7, 15],
    [21, "LITGRID", P, "Biuro baldai", 18000, "MV-NZ", "39130000-2", "Lina Linaitė", "Bendrųjų reikalų skyrius", 9, 1],
    [9, "LITGRID", D, "Aukštos įtampos linijos rekonstrukcija Vilnius-Kaunas", 8500000, "T-SD", "45231400-9", "Tomas Tomaitis", "Infrastruktūros skyrius", 12, 30, "Aukštas"],
    [22, "LITGRID", D, "Administracinio pastato kapitalinis remontas", 120000, "MV-SAB", "45453000-7", "Lina Linaitė", "Bendrųjų reikalų skyrius", 8, 31],
    [23, "LITGRID", S, "Darbuotojų mokymai", 12000, "MV-NZ", "", "Lina Linaitė", "Personalo skyrius", 6, 15],
    [4, "AMBER", P, "Spausdintuvai biuro reikmėms", 35000, "MV-NR", "30232130-4", "Petras Petraitis", "IT skyrius", 7, 30, "Žemas"],
    [5, "AMBER", S, "IT konsultacijos ir programinės įrangos kūrimas", 850000, "T-AK", "72200000-7", "Marija Marytė", "IT skyrius", 11, 27, "Aukštas"],
    [10, "AMBER", D, "Dujotiekio segmento atnaujinimas", 3200000, "S-AK", "45230000-8", "Gediminas Gediminaitis", "Infrastruktūros skyrius", 12, 15, "Aukštas"],
    [6, "ECELLS", S, "Programinės įrangos plėtra ir palaikymas", 420000, "S-AK", "72200000-7", "Jonas Jonaitis", "IT skyrius", 10, 15],
    [12, "ECELLS", P, "Spausdintuvai ir kompiuterinė technika", 25000, "MV-NR", "30232130-4", "Saulius Saulaitis", "Administracija", 6, 30, "Aukštas"],
    [7, "EPSO-G", S, "Teisinės konsultacijos pirkimų klausimais", 80000, "S-AK", "79100000-5", "Ona Onaitė", "Teisės skyrius", 8, 14],
    [8, "EPSO-G", S, "Audito paslaugos", 60000, "S-AK", "79200000-6", "Algis Algaitis", "Finansų skyrius", 12, 1, "Žemas"],
    [11, "EPSO-G", S, "IT infrastruktūros valdymo paslaugos", 120000, "S-AK", "72200000-7", "Aušra Aušraitė", "IT skyrius", 10, 30]
  ];

  function tipas(id) { return TIPAI.filter(function (t) { return t.id === id; })[0] || null; }

  /* o: { data(men, diena) -> tekstas, budas(kodas) -> pavadinimas } */
  function irasai(id, o) {
    function bendra(r) {
      return Object.assign({ demo: true, cpo: "Ne", cvpis: r.kodas.indexOf("MV-N") === 0 ? "Ne" : "Taip", capex: r.rusis === S ? "OPEX" : "CAPEX",
        kriterijus: r.verte < 50000 ? "Kaina" : "Kainos ir kokybės santykis", busena: "Planuojama", prioritetas: "Vidutinis", esLesos: "Ne", natSaugumas: "Ne" }, r.p);
    }
    if (id === "grupe") return GRUPE.map(function (e) {
      return bendra({ kodas: e[5], rusis: e[2], verte: e[4], p: { id: "d" + e[0], nr: "26PP-" + e[0], imone: e[1], rusis: e[2], objektas: e[3], verte: e[4], budas: o.budas(e[5]), bvpz: e[6],
        iniciatorius: e[7], padalinys: e[8], sutarciesData: o.data(e[9], e[10]), prioritetas: e[11] || "Vidutinis", valdyba: e[5].charAt(0) === "T" ? "Taip" : "Ne",
        esLesos: e[0] === 2 ? "Taip" : "Ne", natSaugumas: e[0] === 9 ? "Taip" : "Ne" } });
    });
    var t = tipas(id); if (!t || !EILUTES[id]) return [];
    return EILUTES[id].map(function (e, i) {
      return bendra({ kodas: e[3], rusis: e[0], verte: e[2], p: { id: "d" + (i + 1), nr: "P-" + (i + 1), imone: t.org.kodas, rusis: e[0], objektas: e[1], verte: e[2], budas: o.budas(e[3]),
        bvpz: e[4], padalinys: e[5], sutarciesData: o.data(e[6], e[7]) } });
    });
  }

  global.GP_PLANO_PAVYZDZIAI = { TIPAI: TIPAI, tipas: tipas, irasai: irasai };
})(typeof window !== "undefined" ? window : this);
