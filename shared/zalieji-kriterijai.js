/* ============================================================================
 * G-Procure  shared/zalieji-kriterijai.js   (window.GP_ZALIEJI_DUOMENYS)
 *
 * Žaliųjų pirkimų DUOMENYS: produktų grupės (Žaliųjų pirkimų tvarkos aprašo 1 priedas), minimalūs aplinkos apsaugos
 * kriterijai (2 priedas) ir prekės, kurioms taikomi energijos vartojimo efektyvumo reikalavimai (įsakymo Nr. 1-154 priedas).
 * Perskaityta e-tar 2026-12-21 (redakcijos nuo 2026-05-11). Logika - shared/zalieji.js, nuorodos į aprašo punktus - GP_TEISE.
 *
 * SVARBU:
 *  - `t` yra kriterijaus SANTRAUKA lietuviškai ir angliškai, ne oficialus tekstas: ilgi pavojingumo frazių sąrašai ir lentelės
 *    nurodyti kaip „žr. aprašo punktą“ (`zr: true`). EN vertimas neoficialus.
 *  - `bvpz` ir `z` (pavadinimo žodžiai) - G-Procure SIŪLYMAS: aprašas BVPŽ kodų nenustato. Grupę patvirtina žmogus.
 *  - Keičiant - perskaityti aktą iš naujo ir pakeisti `REDAKCIJA`; nepriimtų projektų čia neįrašyti (tik `PROJEKTAI`).
 *
 * Kriterijus: { p - 2 priedo punktas, t: {lt, en}, vieta - siūloma vieta dokumentuose (ts | sutartis),
 *   s: {lt, en} - kada taikomas (jei ne visada), bent: n + is: [...] - pakanka n iš išvardytų, ir: [rinkinių id] - kartu taikomi
 *   kitų rinkinių kriterijai, vadyba: true - aplinkos apsaugos vadybos reikalavimas darbams, irodymai: {lt, en} }
 * ========================================================================== */
(function (global) {
  "use strict";

  var REDAKCIJA = {
    aprasas: { aktas: "ZALIEJI", nuo: "2026-05-11", tikrinta: "2026-12-21" },
    energija: { aktas: "ENEFEKT", nuo: "2026-05-11", tikrinta: "2026-12-21" }
  };

  // 1 priedas: grupių pavadinimai (numeris - priedo punktas)
  var GRUPES = {
    1: { lt: "Popierius ir jo gaminiai", en: "Paper and paper products" },
    2: { lt: "Pakuotės", en: "Packaging" },
    3: { lt: "Biuro įranga ir buitinė technika", en: "Office equipment and household appliances" },
    4: { lt: "Kompiuteriai ir planšetės", en: "Computers and tablets" },
    5: { lt: "Mobilieji telefonai", en: "Mobile phones" },
    6: { lt: "Televizoriai ir monitoriai", en: "Televisions and monitors" },
    7: { lt: "Baldai", en: "Furniture" },
    8: { lt: "Maisto produktai ir maitinimo paslaugos", en: "Food products and catering services" },
    9: { lt: "Tekstilės gaminiai", en: "Textile products" },
    10: { lt: "M ir N kategorijų kelių transporto priemonės", en: "Category M and N road vehicles" },
    11: { lt: "Viešųjų erdvių, želdynų ir želdinių priežiūra", en: "Maintenance of public spaces and green areas" },
    12: { lt: "Pastatų projektavimo paslaugos ir statybos darbai", en: "Building design services and construction works" },
    13: { lt: "Statybinės medžiagos", en: "Construction materials" },
    14: { lt: "Patalpų apšvietimas", en: "Indoor lighting" },
    15: { lt: "Vandens maišytuvai ir dušai", en: "Water taps and showers" },
    16: { lt: "Vandens šildytuvai", en: "Water heaters" },
    17: { lt: "Kelių projektavimas, statyba ir kelio elementai", en: "Road design, construction and road elements" },
    18: { lt: "Elektra", en: "Electricity" },
    19: { lt: "Kuras ir degalai", en: "Fuel" },
    20: { lt: "Padangos", en: "Tyres" },
    21: { lt: "Valymo priemonės ir vidaus patalpų valymo paslaugos", en: "Cleaning products and indoor cleaning services" }
  };

  var FSC = "FSC, PEFC ar lygiavertę miškų sertifikavimo sistemą", FSC_EN = "FSC, PEFC or an equivalent forest certification scheme";
  // Tas pats energijos kriterijus 3, 4.1, 6.1, 22, 25.1 punktuose
  function energija(p) {
    return { p: p, vieta: "ts", energija: true, t: {
      lt: "Prekė, įtraukta į įsakymo Nr. 1-154 prekių sąrašą, atitinka vieną iš dviejų aukščiausių energijos vartojimo efektyvumo klasių, prieinamų Lietuvos rinkoje. Kai klasių jai nenustatyta, - ekologinio projektavimo reglamentuose nustatytus efektyvaus energijos vartojimo kriterijus.",
      en: "A product on the Order No 1-154 list is in one of the two highest energy efficiency classes available on the Lithuanian market. Where no classes apply, it meets the efficient energy use criteria of the ecodesign regulations." } };
  }
  function baterija(p, visada) {
    return { p: p, vieta: "ts", s: visada ? null : { lt: "gaminiams su baterija", en: "products with a battery" }, t: {
      lt: "Bandymais nustatyta baterijos būklė po 300 ciklų - ne mažesnė kaip 80 proc. (LST EN 61960-3 arba lygiavertis standartas).",
      en: "Tested battery health after 300 cycles is at least 80% (LST EN 61960-3 or an equivalent standard)." } };
  }
  function atnaujinta(p) {
    return [
      { p: p + ".1", vieta: "ts", t: { lt: "Atliktas išsamus prekės funkcionalumo patikrinimas.", en: "A comprehensive functionality check has been carried out." },
        irodymai: { lt: "Diagnostikos ataskaita ar dokumentai, kuriuose tikrinami parametrai įvertinti PASS arba lygiaverčiai", en: "Diagnostic report or documents with tested parameters rated PASS or equivalent" } },
      baterija(p + ".2", true),
      { p: p + ".3", vieta: "sutartis", t: { lt: "Prekei suteikiama ne trumpesnė kaip 2 metų garantija.", en: "The product carries a warranty of at least 2 years." } }
    ];
  }
  function vadyba(p) {
    return { p: p, vieta: "sutartis", vadyba: true, t: {
      lt: "Tiekėjas atliekamiems statybos darbams taiko aplinkos apsaugos vadybos sistemą pagal LST EN ISO 14001, EMAS ar kitus Europos arba tarptautiniais standartais pagrįstus aplinkos apsaugos vadybos standartus.",
      en: "The supplier applies an environmental management system to the works under LST EN ISO 14001, EMAS or other environmental management standards based on European or international standards." },
      irodymai: { lt: "Nepriklausomos įstaigos išduotas sertifikatas arba lygiavertis įrodymas, kai jis priimamas", en: "Certificate issued by an independent body, or equivalent evidence where it is accepted" } };
  }
  var EPD = { lt: "Ne mažiau kaip pusę išlaidų statybos produktams sudaro išlaidos produktams, turintiems aplinkosaugines produktų deklaracijas (LST EN 15804, LST EN ISO 14025 arba lygiavertis standartas).",
    en: "At least half of the expenditure on construction products goes to products with environmental product declarations (LST EN 15804, LST EN ISO 14025 or an equivalent standard)." };
  var MEDZIAGOS = ["mediena", "dazai", "termoizoliacija", "gipsas", "plyteles", "langai", "grindys", "lempos", "apsvietimo_projektas", "maisytuvai", "vandens_sildytuvai"];
  var KELIO_ELEMENTAI = ["kelio_zenklai", "gatviu_apsvietimas", "sviesoforai"];
  function kelioKriterijai() {
    return [
      { p: "26.2.1", vieta: "ts", zr: true, t: { lt: "Bent vienam kelio dangos konstrukcijos sluoksniui naudojamos antrinio ar pakartotinio panaudojimo, perdirbtos ar kitos punkte išvardytos medžiagos: arba ne mažesnis kiekis, nei nurodyta 26.2.1.1 papunkčio lentelėje, arba ne mažiau kaip 20 proc. šiltųjų asfalto mišinių (26.2.1.2 papunktis).",
        en: "At least one pavement layer uses recycled, re-used or other materials listed in the point: either no less than the amounts in the table of point 26.2.1.1, or at least 20% warm-mix asphalt (point 26.2.1.2)." } },
      { p: "26.2.2", vieta: "ts", t: { lt: "Nustatomas anglies dioksido pėdsakas arba poveikio aplinkai rodikliai (GWP ir kt.) pagal LST EN 15643, LST EN 17472 arba lygiavertį standartą.",
        en: "The carbon footprint or environmental impact indicators (GWP, etc.) are determined under LST EN 15643, LST EN 17472 or an equivalent standard." } },
      { p: "26.2.3", vieta: "ts", t: EPD }
    ];
  }

  /* Kriterijų rinkiniai. Vienoje grupėje gali būti keli (nauji ir atnaujinti kompiuteriai; projektavimas, statyba, paprastasis remontas).
     tipai - kam taikomas; bvpz - kodų pradžios; z - pavadinimo žodžiai be diakritikų (mažosios). */
  // `platus` - bendresnis BVPŽ, kuris grupę apima tik kaip dalį; `kitas` - pavadinimo žodžiai, rodantys kitą objektą (vien kodas tada grupės nerodo)
  var TINKLAI = "pasto[tc]|skirstykl|elektros .{0,12}lini|kabel|dujotieki|(^|\\s)kv( |$|,)";
  var RINKINIAI = [
    { id: "popierius", gr: 1, tipai: ["prekes"], pav: { lt: "Rašymo, spausdinimo ir kopijavimo popierius", en: "Writing, printing and copying paper" },
      bvpz: ["3019762", "3019763", "3019764", "301993"], z: "(rasymo|spausdin\\S*|kopijav\\S*|biuro) popieri|popieri\\S* (spausdin|kopijav|biur)|^(biuro )?popieri(us|aus)",
      kr: [
        { p: "1.1", vieta: "ts", t: { lt: "Popierius pagamintas iš 100 proc. perdirbto popieriaus plaušų arba ne mažiau kaip 30 proc. jo - pirminės medienos plaušai iš miškų, sertifikuotų pagal " + FSC + ", o kita dalis - perdirbto popieriaus plaušai.",
          en: "The paper is made of 100% recycled fibres, or at least 30% of it is virgin fibre from forests certified under " + FSC_EN + " and the rest is recycled fibre." } },
        { p: "1.2", vieta: "ts", t: { lt: "Popierius nebalintas arba balintas nenaudojant chloro dujų.", en: "The paper is unbleached or bleached without chlorine gas." } }
      ] },
    { id: "higieninis_popierius", gr: 1, tipai: ["prekes"], pav: { lt: "Plonasis (higieninis) popierius", en: "Tissue (hygienic) paper" },
      bvpz: ["3376", "3377"], z: "higienini\\S* popieri|tualetin\\S* popieri|popierin\\S* (rankslu|servetel|nosin)",
      kr: [{ p: "1¹", vieta: "ts", t: { lt: "Pagamintas iš 100 proc. perdirbto popieriaus plaušų ir nebalintas arba balintas nenaudojant chloro dujų.", en: "Made of 100% recycled fibres and unbleached or bleached without chlorine gas." } }] },
    { id: "pakuotes", gr: 2, tipai: ["prekes"], pav: { lt: "Pakuotės", en: "Packaging" },
      bvpz: ["446171", "18937", "1964"], z: "pakuot|pakavimo medziag|kartonin\\S* dez",
      kr: [{ p: "2", vieta: "ts", zr: true, t: { lt: "Pakuotės yra perdirbamosios pagal Mokesčio už aplinkos teršimą įstatymą ir (ar) vienalytės - pagamintos iš vienos rūšies medžiagos (medžiagų ir ženklinimo lentelė - punkte).",
        en: "The packaging is recyclable under the Law on Environmental Pollution Tax and (or) homogeneous, i.e. made of a single material (see the table of materials and markings in the point)." },
        irodymai: { lt: "Tiekėjo ar gamintojo dokumentai, kad pakuotė vienalytė ir paženklinta, atitiktis standartui (pvz., LST EN 13432 arba lygiaverčiam) arba atliekų perdirbėjo dokumentas", en: "Supplier or manufacturer documents showing the packaging is homogeneous and marked, conformity with a standard (e.g. LST EN 13432 or equivalent), or a recycler's document" } }] },
    { id: "biuro_iranga", gr: 3, tipai: ["prekes"], pav: { lt: "Biuro įranga ir buitinė technika", en: "Office equipment and household appliances" },
      bvpz: ["3012", "30232", "3971"], z: "spausdintuv|kopijavimo aparat|daugiafunkc\\S* (irengin|aparat)|skener|saldytuv|skalbykl|indaplov|dziovykl|dulkiu siurbl|buitin\\S* (technik|prietais)|virykl|orkait",
      kr: [energija("3")] },
    { id: "kompiuteriai", gr: 4, tipai: ["prekes"], pav: { lt: "Kompiuteriai, nešiojamieji kompiuteriai ir planšetės (nauji)", en: "Computers, laptops and tablets (new)" },
      bvpz: ["30211", "30212", "30213", "30214", "30215"], z: "kompiuteri(ai|u|s|o)( |$|,)|kompiuterin\\S* (technik|irang)|plansetini|plansec|darbo stot(is|ys|ies|ciu)", ne: "kompiuteri\\S* (program|tinkl)",
      kr: [energija("4.1"),
        { p: "4.2", vieta: "ts", t: { lt: "Įranga turi bent vieną standartinį USB-C lizdą duomenims, suderinamą su USB 2.0 (IEC 62680-1-3:2018 arba lygiavertis standartas).", en: "The equipment has at least one standard USB-C data port backward compatible with USB 2.0 (IEC 62680-1-3:2018 or an equivalent standard)." } },
        baterija("4.3"),
        { p: "4.4", vieta: "ts", s: { lt: "perkant planšetes", en: "when buying tablets" }, t: { lt: "Ne mažiau kaip 50 proc. perkamų planšečių taisomumo klasė ne žemesnė kaip C (Reglamentas (ES) 2023/1669).", en: "At least 50% of the tablets have a repairability class of C or better (Regulation (EU) 2023/1669)." } }
      ] },
    { id: "atnaujinti_kompiuteriai", gr: 4, tipai: ["prekes"], pav: { lt: "Atnaujinti kompiuteriai", en: "Refurbished computers" },
      bvpz: [], z: "atnaujint\\S* (nesiojam\\S* )?kompiuter|refurbished", kr: atnaujinta("4¹") },
    { id: "telefonai", gr: 5, tipai: ["prekes"], pav: { lt: "Mobilieji telefonai (nauji)", en: "Mobile phones (new)" },
      bvpz: ["3225"], z: "mobili\\S* telefon|ismani\\S* telefon|ismaniuj\\S* telefon",
      kr: [
        { p: "5.1", vieta: "ts", t: { lt: "Ne mažiau kaip 50 proc. perkamų telefonų taisomumo klasė ne žemesnė kaip C (Reglamentas (ES) 2023/1669).", en: "At least 50% of the phones have a repairability class of C or better (Regulation (EU) 2023/1669)." } },
        { p: "5.2", vieta: "ts", zr: true, t: { lt: "Spausdintinėse plokštėse nėra punkte nurodytomis pavojingumo frazėmis klasifikuojamų cheminių medžiagų.", en: "Printed circuit boards contain no chemical substances classified under the hazard statements listed in the point." } },
        baterija("5.3", true),
        { p: "5.4", vieta: "ts", t: { lt: "Kiekvienoje sunkesnėje kaip 5 g plastikinėje dalyje yra mažiau kaip 1 000 ppm bromo ir mažiau kaip 1 000 ppm chloro.", en: "Each plastic part heavier than 5 g contains less than 1,000 ppm of bromine and less than 1,000 ppm of chlorine." } }
      ] },
    { id: "atnaujinti_telefonai", gr: 5, tipai: ["prekes"], pav: { lt: "Atnaujinti mobilieji telefonai", en: "Refurbished mobile phones" },
      bvpz: [], z: "atnaujint\\S* (mobili\\S* |ismani\\S* )?telefon", kr: atnaujinta("5¹") },
    { id: "monitoriai", gr: 6, tipai: ["prekes"], pav: { lt: "Televizoriai ir monitoriai", en: "Televisions and monitors" },
      bvpz: ["32323", "32324", "30231"], platus: ["32321", "323212"], z: "televizori|monitori(ai|u|us)( |$|,)|vaizduokl|vaizdo sien|konferencij\\S* sal\\S* .{0,20}irang|audiovizualin|vaizdo konferencij\\S* irang",
      kr: [energija("6.1"),
        { p: "6.2", vieta: "ts", t: { lt: "Produkte nėra gyvsidabrio.", en: "The product contains no mercury." } },
        { p: "6.3", vieta: "ts", zr: true, t: { lt: "Plastikinėse detalėse nėra punkte nurodytomis pavojingumo frazėmis klasifikuojamų cheminių medžiagų.", en: "Plastic parts contain no chemical substances classified under the hazard statements listed in the point." } }] },
    { id: "baldai", gr: 7, tipai: ["prekes"], pav: { lt: "Baldai", en: "Furniture" },
      bvpz: ["391"], z: "(^|\\s)bald(ai|u|us|ais|o|as)( |$|,)|kedes|kedziu|(^|\\s)stal(ai|u|us)( |$|,)|spintel|spintos",
      kr: [
        { p: "7.1", vieta: "ts", s: { lt: "kai balduose yra medienos", en: "where the furniture contains wood" }, t: { lt: "Ne mažiau kaip 80 proc. balduose naudojamos medienos, medienos medžiagų ir gaminių - iš miškų, sertifikuotų pagal " + FSC + ".", en: "At least 80% of the wood, wood materials and wood products comes from forests certified under " + FSC_EN + "." } },
        { p: "7.2", vieta: "ts", s: { lt: "plastikinėms dalims nuo 50 g", en: "for plastic parts of 50 g or more" }, t: { lt: "Visos plastikinės dalys paženklintos kaip tinkamos perdirbti pagal LST EN ISO 11469 arba lygiavertį standartą.", en: "All plastic parts are marked as recyclable under LST EN ISO 11469 or an equivalent standard." } },
        { p: "7.3", vieta: "ts", s: { lt: "kai kamšale yra poliesterio", en: "where the filling contains polyester" }, t: { lt: "Sintetinėse poliesterio medžiagose yra dalis perdirbtų medžiagų.", en: "Synthetic polyester materials include a share of recycled material." } },
        { p: "7.4", vieta: "ts", zr: true, s: { lt: "kai paviršiai dengiami cheminiais mišiniais", en: "where surfaces are coated with chemical mixtures" }, t: { lt: "Paviršių dangose nėra punkte nurodytų pavojingų medžiagų ir chromo (VI) junginių, lakiųjų organinių junginių - ne daugiau kaip 5 proc. masės, formaldehido išmetama ne daugiau kaip 0,05 ppm.", en: "Surface coatings contain no hazardous substances listed in the point and no chromium (VI) compounds, volatile organic compounds do not exceed 5% by mass, and formaldehyde emissions do not exceed 0.05 ppm." } }
      ] },
    { id: "maistas", gr: 8, tipai: ["prekes", "paslaugos"], pav: { lt: "Maisto produktai ir maitinimo paslaugos", en: "Food products and catering services" },
      bvpz: ["15", "032", "0331", "553", "555"], z: "maisto (produkt|prek)|maitinimo paslaug|maitinimas|pietu tiekim",
      kr: [{ p: "8.1", vieta: "ts", bent: 1, t: { lt: "Ne mažiau kaip 30 proc. maisto produktų kiekio (kilogramais, litrais, vienetais) atitinka bent vieną iš kriterijų. Maitinimo paslaugoms naudojamiems produktams - tas pats (8.2 papunktis).", en: "At least 30% of the food by quantity (kilograms, litres, units) meets at least one of the criteria. The same applies to food used in catering services (point 8.2)." },
        is: [
          { p: "8.1.1", t: { lt: "ekologinės gamybos sertifikatas (Reglamentas (ES) 2018/848)", en: "organic production certificate (Regulation (EU) 2018/848)" } },
          { p: "8.1.2", t: { lt: "saugoma geografinė, kilmės vietos ar garantuoto tradicinio gaminio nuoroda", en: "protected geographical indication, designation of origin or traditional speciality guaranteed" } },
          { p: "8.1.3", t: { lt: "ženklas „Kokybė“ arba lygiavertė kitos valstybės narės maisto kokybės sistema", en: "the national „Kokybė“ quality mark or an equivalent food quality scheme of another Member State" } },
          { p: "8.1.4", t: { lt: "žuvims, moliuskams ir vėžiagyviams - tausios žvejybos ar darnios akvakultūros ženklas (MSC, ASC ar lygiavertis)", en: "for fish, molluscs and crustaceans, a sustainable fishing or aquaculture label (MSC, ASC or equivalent)" } }
        ], irodymai: { lt: "Ekologinės gamybos, NKP ar tausios žvejybos sertifikatai, įrašas Sąjungos geografinių nuorodų registre arba lygiaverčiai įrodymai", en: "Organic, national quality or sustainable fishing certificates, an entry in the Union register of geographical indications, or equivalent evidence" } }] },
    { id: "tekstile", gr: 9, tipai: ["prekes"], pav: { lt: "Tekstilės gaminiai (išskyrus darbo rūbus)", en: "Textile products (except workwear)" },
      bvpz: ["395", "192", "183"], isskyrus: ["1811", "1813", "1814"], z: "tekstil\\S* gamin|patalyn|uzuolaid|ranksluosci|uniform",
      kr: [
        { p: "9.1", vieta: "ts", zr: true, s: { lt: "kai bent 80 proc. masės - tekstilės pluoštai", en: "where textile fibres make up at least 80% of the mass" }, t: { lt: "Pluoštuose nėra didelį susirūpinimą keliančių medžiagų (REACH kandidatinis sąrašas), viršijančių 0,1 proc. masės, ir laikomasi 9.1.2 papunkčio medžiagų ribų (azodažikliai, formaldehidas, ftalatai ir kt.).", en: "The fibres contain no substances of very high concern (REACH candidate list) above 0.1% by mass, and the substance limits of point 9.1.2 (azo dyes, formaldehyde, phthalates, etc.) are met." },
          irodymai: { lt: "Bandymų ataskaita, I tipo ekologinis ženklas, OEKO-TEX STANDARD 100 arba lygiavertis įrodymas", en: "Test report, Type I ecolabel, OEKO-TEX STANDARD 100 or equivalent evidence" } },
        { p: "9.2.1", vieta: "ts", s: { lt: "kai yra poliesterio", en: "where polyester is used" }, t: { lt: "Poliesterio pluoštas 100 proc. pagamintas iš perdirbtų atliekų.", en: "Polyester fibre is made of 100% recycled waste." } },
        { p: "9.2.2", vieta: "ts", s: { lt: "kai yra medvilnės", en: "where cotton is used" }, t: { lt: "Medvilnės pluošte ne mažiau kaip 20 proc. organiškai išgautos arba ne mažiau kaip 10 proc. perdirbtos medvilnės.", en: "Cotton fibre contains at least 20% organic cotton or at least 10% recycled cotton." } }
      ] },
    { id: "lengvieji", gr: 10, tipai: ["prekes", "paslaugos"], pav: { lt: "M1, M2 ir N1 kategorijų transporto priemonės (pirkimas, nuoma, lizingas)", en: "Category M1, M2 and N1 vehicles (purchase, rental, leasing)" },
      bvpz: ["34110", "34111", "34113", "34115", "341449", "34136", "60171"], z: "lengv\\S* automobil|elektromobil|automobili\\S* (nuom|lizing|pirkim|isigij)|mikroautobus|furgon",
      kr: [{ p: "10", vieta: "ts", zr: true, t: { lt: "Transporto priemonė atitinka Alternatyviųjų degalų įstatymo 15 straipsnio reikalavimus (netaršios transporto priemonės); to straipsnio 7 dalyje nurodytoms priemonėms kriterijus netaikomas.", en: "The vehicle meets the requirements of Article 15 of the Law on Alternative Fuels (clean vehicles); the criterion does not apply to the vehicles listed in paragraph 7 of that Article." } }] },
    { id: "sunkieji", gr: 10, tipai: ["prekes", "paslaugos"], pav: { lt: "M3, N2 ir N3 kategorijų transporto priemonės (pirkimas, nuoma, lizingas)", en: "Category M3, N2 and N3 vehicles (purchase, rental, leasing)" },
      bvpz: ["3412", "34134", "3414", "6017", "6018"], z: "sunkvezim|krovinin\\S* automobil|autobus",
      kr: [{ p: "11.1", vieta: "ts", bent: 1, t: { lt: "Transporto priemonė atitinka vieną iš kriterijų (Alternatyviųjų degalų įstatymo 15 straipsnio 7 dalyje nurodytoms priemonėms netaikoma).", en: "The vehicle meets one of the criteria (not applicable to vehicles listed in Article 15(7) of the Law on Alternative Fuels)." },
        is: [{ p: "11.1.1", t: { lt: "Alternatyviųjų degalų įstatymo 15 straipsnio reikalavimai (netaršios arba netaršios sunkiosios transporto priemonės)", en: "the requirements of Article 15 of the Law on Alternative Fuels (clean or zero-emission heavy vehicles)" } },
          { p: "11.1.2", t: { lt: "kitais pirkimų atvejais - ne žemesnis kaip „Euro 6“ standartas", en: "in other procurement cases, at least the Euro 6 emission standard" } }] }] },
    { id: "dirvozemis", gr: 11, tipai: ["prekes"], pav: { lt: "Dirvožemio savybes gerinančios medžiagos (trąšos)", en: "Soil improvers (fertilisers)" },
      bvpz: ["244"], z: "tras(os|u)( |$|,)|dirvozem\\S* gerin",
      kr: [{ p: "12", vieta: "ts", t: { lt: "Trąšos ir dirvožemį gerinančios priemonės yra Valstybinės augalininkystės tarnybos sąraše priemonių, tinkamų naudoti ekologinėje gamyboje.", en: "Fertilisers and soil improvers are on the State Plant Service list of products suitable for organic production." } }] },
    { id: "drekinimas", gr: 11, tipai: ["prekes"], pav: { lt: "Drėkinimo sistemos", en: "Irrigation systems" },
      bvpz: ["43323"], z: "drekinimo sistem|laistymo sistem",
      kr: [{ p: "13", vieta: "ts", t: { lt: "Sistemoje reguliuojamas vandens kiekis, įdiegtas laikmatis ir dirvos drėgnumą matuojantis prietaisas.", en: "The system regulates the amount of water and includes a timer and a soil moisture sensor." } }] },
    { id: "zeldynu_technika", gr: 11, tipai: ["prekes"], pav: { lt: "Želdinių ir želdynų priežiūros motorinė technika", en: "Motorised equipment for green area maintenance" },
      bvpz: ["16311"], z: "vejapjov|zoliapjov|krumapjov|zeldyn\\S* .{0,20}technik",
      kr: [{ p: "14.1", vieta: "ts", bent: 1, t: { lt: "Technika su vidaus degimo ar elektros varikliu atitinka bent vieną iš kriterijų.", en: "Equipment with an internal combustion or electric engine meets at least one of the criteria." },
        is: [{ p: "14.1.1", t: { lt: "ne žemesnis kaip „Euro 6“ (Reglamentas (EB) Nr. 715/2007)", en: "at least Euro 6 (Regulation (EC) No 715/2007)" } },
          { p: "14.1.2", t: { lt: "„Euro VI“ (Reglamentas (EB) Nr. 595/2009)", en: "Euro VI (Regulation (EC) No 595/2009)" } },
          { p: "14.1.3", t: { lt: "V etapo variklių reikalavimai (Reglamentas (ES) 2016/1628)", en: "Stage V engine requirements (Regulation (EU) 2016/1628)" } },
          { p: "14.1.4", t: { lt: "akumuliatoriumi ar elektra varoma technika be išmetamųjų teršalų", en: "battery or electrically powered equipment with no emissions" } }] }] },
    { id: "pastatu_projektavimas", gr: 12, tipai: ["paslaugos"], projektavimas: true, pav: { lt: "Pastatų projektavimo paslaugos (nauji, rekonstruojami, kapitališkai remontuojami)", en: "Building design services (new, reconstructed, major repair)" },
      bvpz: ["7122"], platus: ["7124"], kitas: TINKLAI + "|zemes sklyp|inzinerin\\S* tinkl", z: "(pastat|statini|sandeli)\\S* .{0,60}projekt(av|o |a )|projektavim\\S* .{0,60}(pastat|sandeli)|architekt\\S* projekt",
      kr: [
        { p: "15.1", vieta: "ts", ir: MEDZIAGOS, t: { lt: "Projekte numatoma, kad statybinės medžiagos, apšvietimas, vandens maišytuvai, dušai ir vandens šildytuvai atitiks jiems nustatytus minimalius kriterijus.", en: "The design provides that construction materials, lighting, taps, showers and water heaters will meet their minimum criteria." } },
        { p: "15.2", vieta: "ts", s: { lt: "naujos statybos visuomeninės paskirties pastatams (ypatingieji ir neypatingieji)", en: "for new public-use buildings (special and non-special structures)" }, t: { lt: "Pastatas projektuojamas pagal aplinkos ministro patvirtintą medienos ir kitų organinių medžiagų naudojimo visuomeninės paskirties pastatuose metodiką.", en: "The building is designed under the methodology approved by the Minister of Environment for using wood and other organic materials in public buildings." } },
        { p: "15.3", vieta: "ts", s: { lt: "naujiems ypatingiesiems negyvenamosios paskirties pastatams, kuriems taikomi energinio naudingumo reikalavimai", en: "for new special non-residential buildings subject to energy performance requirements" }, t: { lt: "Projektuojant užtikrinama atitiktis pirkimo vykdytojo pasirinktam pastato tvarumo lygiui pagal pasirinktą tvarumo vertinimo sistemą.", en: "The design ensures the building meets the sustainability level chosen by the buyer under the chosen sustainability assessment scheme." } }
      ] },
    { id: "pastatu_statyba", gr: 12, tipai: ["darbai"], pav: { lt: "Pastatų statybos darbai (nauja statyba, rekonstravimas, kapitalinis remontas)", en: "Building works (new construction, reconstruction, major repair)" },
      bvpz: ["4521", "45453"], kitas: "tvor(a|os|u|as)( |$|,)|aptverim", z: "(pastat|sandeli)\\S* .{0,60}(statyb|rekonstr|kapitalin)|(statyb|rekonstr|kapitalin)\\S* .{0,60}(pastat|sandeli)",
      kr: [
        { p: "15.3", vieta: "ts", s: { lt: "naujiems ypatingiesiems negyvenamosios paskirties pastatams, kuriems taikomi energinio naudingumo reikalavimai", en: "for new special non-residential buildings subject to energy performance requirements" }, t: { lt: "Statant užtikrinama atitiktis pirkimo vykdytojo pasirinktam pastato tvarumo lygiui pagal pasirinktą tvarumo vertinimo sistemą.", en: "Construction ensures the building meets the sustainability level chosen by the buyer under the chosen sustainability assessment scheme." } },
        vadyba("15.4"),
        { p: "16¹", vieta: "ts", s: { lt: "visuomeninės paskirties pastatams, suprojektuotiems pagal 15.1 ir 15.2 papunkčius", en: "for public-use buildings designed under points 15.1 and 15.2" }, t: EPD }
      ], papildomai: MEDZIAGOS },
    { id: "pastatu_remontas", gr: 12, tipai: ["darbai"], pav: { lt: "Pastatų paprastojo remonto darbai", en: "Ordinary building repair works" },
      bvpz: ["4541", "4542", "4543", "4544", "4545"], isskyrus: ["45453"], z: "(patalp|pastat|stog|fasad)\\S* .{0,40}(paprast\\S* )?remont|remont\\S* .{0,40}(patalp|pastat|stog|fasad)|paprast\\S* remont",
      kr: [
        { p: "15¹.1", vieta: "ts", ir: MEDZIAGOS, t: { lt: "Remontui naudojamos statybinės medžiagos, apšvietimas, vandens maišytuvai, dušai ir vandens šildytuvai atitinka jiems nustatytus minimalius kriterijus.", en: "Construction materials, lighting, taps, showers and water heaters used for the repair meet their minimum criteria." } },
        { p: "15¹.2", vieta: "ts", t: { lt: "Naudojama mažoji statybinė technika (mažiau kaip 45 kW) varoma elektra arba atitinka V etapo variklių reikalavimus (Reglamentas (ES) 2016/1628).", en: "Small construction machinery (under 45 kW) is electric or meets Stage V engine requirements (Regulation (EU) 2016/1628)." } }
      ] },
    { id: "mediena", gr: 13, tipai: ["prekes"], pav: { lt: "Statybinė mediena ir jos produktai", en: "Construction wood and wood products" },
      bvpz: ["0341", "4419"], isskyrus: ["03413", "441916"], z: "statybin\\S* medien|pjautin\\S* medien|medienos ploks|fanera",
      kr: [
        { p: "16.1", vieta: "ts", t: { lt: "Ne mažiau kaip 80 proc. statiniuose naudojamos medienos, medienos medžiagų ir gaminių - iš miškų, sertifikuotų pagal " + FSC + ".", en: "At least 80% of the wood, wood materials and products used in structures comes from forests certified under " + FSC_EN + "." } },
        { p: "16.2", vieta: "ts", s: { lt: "plokštėms su formaldehido rišikliais", en: "for boards with formaldehyde binders" }, t: { lt: "Formaldehido emisija E1 klasės plokštėms ne didesnė kaip 0,124 mg/m3 (LST EN 13986) arba koncentracija ne didesnė kaip 0,1 ppm (LST EN 717-1), arba pagal lygiaverčius standartus.", en: "Formaldehyde emission for E1 boards does not exceed 0.124 mg/m3 (LST EN 13986), or concentration does not exceed 0.1 ppm (LST EN 717-1), or under equivalent standards." } }
      ] },
    { id: "dazai", gr: 13, tipai: ["prekes"], pav: { lt: "Dažai (patalpų vidaus ir išorės)", en: "Paints (indoor and outdoor)" },
      bvpz: ["448"], isskyrus: ["44811", "44812"], z: "(^|\\s)daz(ai|u)( |$|,)",
      kr: [
        { p: "17.1", vieta: "ts", zr: true, t: { lt: "Lakiųjų organinių junginių paruoštuose dažuose ne daugiau, nei nurodyta punkto lentelėje (pvz., matinėms vidaus sienų ir lubų dangoms - 15 g/l).", en: "Volatile organic compounds in ready-to-use paint do not exceed the limits in the table of the point (e.g. 15 g/l for matt interior wall and ceiling coatings)." } },
        { p: "17.2", vieta: "ts", zr: true, t: { lt: "Punkte nurodytų pavojingų cheminių medžiagų - ne daugiau kaip 0,01 proc. masės.", en: "Hazardous substances listed in the point do not exceed 0.01% by mass." } }
      ] },
    { id: "termoizoliacija", gr: 13, tipai: ["prekes"], pav: { lt: "Termoizoliacinės medžiagos", en: "Thermal insulation materials" },
      bvpz: ["441115"], z: "termoizoliac|silumos izoliac|silumin\\S* izoliac",
      kr: [
        { p: "18.1", vieta: "ts", zr: true, t: { lt: "Produktas neišskiria fluorintų šiltnamio efektą sukeliančių dujų ir punkte nurodytų pavojingų cheminių medžiagų.", en: "The product does not release fluorinated greenhouse gases or the hazardous substances listed in the point." } },
        { p: "18.2", vieta: "ts", s: { lt: "medienos pagrindu pagamintiems produktams", en: "for wood-based products" }, t: { lt: "Naudojama mediena - iš miškų, sertifikuotų pagal " + FSC + ".", en: "The wood used comes from forests certified under " + FSC_EN + "." } }
      ] },
    { id: "gipsas", gr: 13, tipai: ["prekes"], pav: { lt: "Gipso plokštės", en: "Gypsum boards" },
      bvpz: [], z: "gips\\S* (kartono )?ploks|gipskarton",
      kr: [
        { p: "19.1", vieta: "ts", t: { lt: "Gipso plokščių sudėtyje ne mažiau kaip 2 proc. perdirbtų medžiagų.", en: "Gypsum boards contain at least 2% recycled material." } },
        { p: "19.2", vieta: "ts", t: { lt: "Plokščių popierius pagamintas iš 100 proc. perdirbto popieriaus plaušų arba ne daugiau kaip 5 proc. jo - pirminės medienos plaušai iš miškų, sertifikuotų pagal " + FSC + ", o kita dalis - perdirbto popieriaus plaušai.", en: "The board paper is made of 100% recycled fibres, or no more than 5% of it is virgin fibre from forests certified under " + FSC_EN + " and the rest is recycled fibre." } }
      ] },
    { id: "plyteles", gr: 13, tipai: ["prekes"], pav: { lt: "Plytelės", en: "Tiles" },
      bvpz: ["441117"], z: "(keramik\\S*|sienu|grindu|apdailos) plytel|^plytel",
      kr: [
        { p: "20.1", vieta: "ts", zr: true, t: { lt: "Žaliavoje nėra punkte nurodytomis pavojingumo frazėmis klasifikuojamų cheminių medžiagų.", en: "The raw material contains no chemical substances classified under the hazard statements listed in the point." } },
        { p: "20.2", vieta: "ts", s: { lt: "glazūruotoms plytelėms", en: "for glazed tiles" }, t: { lt: "Glazūros prieduose švino ne daugiau kaip 0,5 proc., kadmio - 0,1 proc., stibio - 0,25 proc. glazūrų svorio.", en: "Glaze additives contain no more than 0.5% lead, 0.1% cadmium and 0.25% antimony by weight of the glaze." } }
      ] },
    { id: "langai", gr: 13, tipai: ["prekes"], pav: { lt: "Langai, stoglangiai ir išorinės įstiklintos durys", en: "Windows, roof windows and glazed external doors" },
      bvpz: ["441154", "44221"], z: "(^|\\s)lang(ai|u)( |$|,)|stoglang|istiklint\\S* dur",
      kr: [
        { p: "21.1", vieta: "ts", s: { lt: "kai yra medienos", en: "where wood is used" }, t: { lt: "Ne mažiau kaip 80 proc. langų medienos - iš miškų, sertifikuotų pagal " + FSC + ".", en: "At least 80% of the window wood comes from forests certified under " + FSC_EN + "." } },
        { p: "21.2", vieta: "ts", s: { lt: "plastikinėms detalėms nuo 50 g", en: "for plastic parts of 50 g or more" }, t: { lt: "Švino ar kadmio junginių - ne daugiau kaip 100 ppm.", en: "Lead or cadmium compounds do not exceed 100 ppm." } },
        { p: "21.3", vieta: "ts", s: { lt: "plastikinėms detalėms nuo 50 g", en: "for plastic parts of 50 g or more" }, t: { lt: "Detalės paženklintos pagal LST EN ISO 11469 arba lygiavertį standartą.", en: "The parts are marked under LST EN ISO 11469 or an equivalent standard." } },
        { p: "21.4", vieta: "ts", t: { lt: "Nenaudojamas dujų užpildas, kurio globalinio šiltėjimo potencialas (GWP) per 100 metų didesnis kaip 5.", en: "No gas filling with a global warming potential (GWP) above 5 over 100 years is used." } },
        { p: "21.5", vieta: "ts", zr: true, t: { lt: "Normaliai naudojamas produktas neišskiria punkte nurodytų pavojingų cheminių medžiagų.", en: "In normal use the product does not release the hazardous substances listed in the point." } }
      ] },
    { id: "grindys", gr: 13, tipai: ["prekes"], pav: { lt: "Laminatas, parketas", en: "Laminate and parquet" },
      bvpz: ["441122", "441916"], z: "laminat|parket",
      kr: [
        { p: "21¹.1", vieta: "ts", t: { lt: "Ne mažiau kaip 80 proc. medienos, medienos medžiagų ir gaminių - iš miškų, sertifikuotų pagal " + FSC + ".", en: "At least 80% of the wood, wood materials and products comes from forests certified under " + FSC_EN + "." } },
        { p: "21¹.2", vieta: "ts", t: { lt: "Lakiųjų organinių junginių - ne daugiau kaip 5 proc. masės.", en: "Volatile organic compounds do not exceed 5% by mass." } },
        { p: "21¹.3", vieta: "ts", t: { lt: "Formaldehido išmetama ne daugiau kaip 0,05 ppm.", en: "Formaldehyde emissions do not exceed 0.05 ppm." } }
      ] },
    { id: "lempos", gr: 14, tipai: ["prekes"], pav: { lt: "Elektros lempos", en: "Electric lamps" },
      bvpz: ["3151", "31531", "3153292"], isskyrus: ["31518"], z: "(elektros|led|sviesos) (lemp|lemput|saltini)|^lemp",
      kr: [energija("22")] },
    { id: "apsvietimo_projektas", gr: 14, tipai: ["paslaugos"], projektavimas: true, pav: { lt: "Patalpų apšvietimo projektavimo paslaugos", en: "Indoor lighting design services" },
      bvpz: ["713181"], z: "apsvietim\\S* .{0,30}projekt|projekt\\S* .{0,30}patalp\\S* apsviet",
      kr: [
        { p: "23.1", vieta: "ts", zr: true, s: { lt: "kai apšvietimas įrengiamas visame pastate", en: "where lighting is installed in the whole building" }, t: { lt: "Apšvietimo galios tankis (W/m2) neviršija punkto lentelėje pastato paskirčiai nustatytos vertės.", en: "Lighting power density (W/m2) does not exceed the value set in the table of the point for the type of building." } },
        { p: "23.2", vieta: "ts", zr: true, s: { lt: "kai apšvietimas įrengiamas pastato dalyje ar pavienėje zonoje", en: "where lighting is installed in a part of the building or a single zone" }, t: { lt: "Normuotasis apšvietimo galios tankis (W/m2/100 lx) neviršija punkto lentelėje patalpų paskirčiai nustatytos vertės.", en: "Normalised lighting power density (W/m2/100 lx) does not exceed the value set in the table of the point for the type of premises." } },
        { p: "23.3", vieta: "ts", s: { lt: "patalpoms be natūralaus apšvietimo", en: "for premises without natural light" }, t: { lt: "Įrengiami judesio davikliai ir (ar) laiko relės, išjungiančios apšvietimą, kai patalpoje nėra žmonių.", en: "Motion sensors and (or) time relays switch the lighting off when nobody is present." } },
        { p: "23.4", vieta: "ts", s: { lt: "bendrojo naudojimo patalpoms su natūraliu apšvietimu", en: "for shared premises with natural light" }, t: { lt: "Apšvietimas automatiškai reguliuojamas pagal natūralią šviesą, o arčiausiai langų esančią įrangą galima išjungti atskirai.", en: "Lighting adjusts automatically to natural light, and the fittings closest to windows can be switched off separately." } }
      ] },
    { id: "maisytuvai", gr: 15, tipai: ["prekes"], pav: { lt: "Vandens maišytuvai ir dušai", en: "Water taps and showers" },
      bvpz: ["444111"], z: "vandens maisytuv|santechnik\\S* maisytuv|(^|\\s)dus(ai|u)( |$|,)",
      kr: [{ p: "24.1", vieta: "ts", bent: 1, t: { lt: "Vandens naudojimo trukmė ribojama bent vienu iš būdų.", en: "Water flow time is limited in at least one of the ways." },
        is: [{ p: "24.1.1", t: { lt: "trukmės kontrolė: maišytuvu ne ilgiau kaip 15 s, dušu - 35 s, montuotojas gali nustatyti trukmę", en: "time control: no longer than 15 s for taps and 35 s for showers, adjustable by the installer" } },
          { p: "24.1.2", t: { lt: "davikliai: išsijungia ne vėliau kaip per 2 s (maišytuvas) ar 3 s (dušas), saugos elementas išjungia po 2 min.", en: "sensors: switch-off within 2 s (tap) or 3 s (shower), with a safety cut-off after 2 min" } }] }] },
    { id: "vandens_sildytuvai", gr: 16, tipai: ["prekes"], pav: { lt: "Vandens šildytuvai (iki 400 kW)", en: "Water heaters (under 400 kW)" },
      bvpz: ["397151", "397214"], z: "vandens sildytuv|boileri",
      kr: [energija("25.1"), { p: "25.2", vieta: "sutartis", t: { lt: "Suteikiama ne trumpesnė kaip 4 metų taisymo arba pakeitimo garantija.", en: "A repair or replacement warranty of at least 4 years is provided." } }] },
    { id: "keliu_projektavimas", gr: 17, tipai: ["paslaugos"], projektavimas: true, pav: { lt: "Kelių projektavimo paslaugos (nauji, rekonstruojami, kapitališkai remontuojami)", en: "Road design services (new, reconstructed, major repair)" },
      bvpz: ["713225"], kitas: TINKLAI, z: "(keli|gatv)\\S* .{0,40}projekt(av|o |a )|projektavim\\S* .{0,40}(keli(o|u|as)|gatv)",
      kr: [{ p: "26.2", vieta: "ts", bent: 2, t: { lt: "Taikomi ne mažiau kaip du iš kriterijų. Jei 26.2.1.1 papunkčio kiekiai pritaikyti bent dviem kelio dangos sluoksniams, laikoma, kad reikalavimas įvykdytas.", en: "At least two of the criteria apply. If the quantities of point 26.2.1.1 are applied to at least two pavement layers, the requirement is considered met." }, is: kelioKriterijai() },
        { p: "26.3", vieta: "ts", ir: KELIO_ELEMENTAI, t: { lt: "Projekte numatomi minimalūs kriterijai kelio elementams: ženklams, ženklinimui, triukšmo užtvaroms, gatvių apšvietimui ir eismo signalams.", en: "The design sets minimum criteria for road elements: signs, markings, noise barriers, street lighting and traffic signals." } }] },
    { id: "keliu_statyba", gr: 17, tipai: ["darbai"], pav: { lt: "Kelių statybos darbai (nauja statyba, rekonstravimas, kapitalinis remontas)", en: "Road works (new construction, reconstruction, major repair)" },
      bvpz: ["45233"], kitas: TINKLAI, z: "(^|\\s)(keli(o|u)|gatvi\\S*) .{0,40}(statyb|tiesim|rekonstr|kapitalin)|(statyb|tiesim|rekonstr|kapitalin)\\S* .{0,40}\\s(keli(o|u)|gatv)",
      kr: [vadyba("26.1"),
        { p: "26.2", vieta: "ts", bent: 2, t: { lt: "Taikomi ne mažiau kaip du iš kriterijų. Jei 26.2.1.1 papunkčio kiekiai pritaikyti bent dviem kelio dangos sluoksniams, laikoma, kad reikalavimas įvykdytas.", en: "At least two of the criteria apply. If the quantities of point 26.2.1.1 are applied to at least two pavement layers, the requirement is considered met." }, is: kelioKriterijai() },
        { p: "26.3", vieta: "ts", ir: KELIO_ELEMENTAI, t: { lt: "Numatomi minimalūs kriterijai kelio elementams: ženklams, ženklinimui, triukšmo užtvaroms, gatvių apšvietimui ir eismo signalams.", en: "Minimum criteria are set for road elements: signs, markings, noise barriers, street lighting and traffic signals." } }] },
    { id: "keliu_remontas", gr: 17, tipai: ["darbai"], pav: { lt: "Kelių paprastojo remonto darbai", en: "Ordinary road repair works" },
      bvpz: ["4523314"], kitas: TINKLAI, z: "(^|\\s)(keli(o|u)|gatvi\\S*|asfalt\\S*) .{0,40}remont|remont\\S* .{0,40}\\s(keli(o|u)|gatv|asfalt)",
      kr: [{ p: "29¹", vieta: "ts", bent: 1, ir: KELIO_ELEMENTAI, t: { lt: "Taikomas ne mažiau kaip vienas iš kriterijų, taip pat kelio elementų kriterijai (26.3 papunktis).", en: "At least one of the criteria applies, together with the road element criteria (point 26.3)." }, is: kelioKriterijai() }] },
    { id: "kelio_zenklai", gr: 17, tipai: ["prekes"], pav: { lt: "Kelio ženklai, ženklinimas ir triukšmo užtvaros", en: "Road signs, markings and noise barriers" },
      bvpz: ["349922", "349921", "349282", "34922", "44811", "3492846", "3492847"], z: "keli\\S* zenkl|triuksm\\S* (uztvar|sien)",
      kr: [
        { p: "27.1", vieta: "ts", s: { lt: "kelio ženklams, jei neprieštarauja jų standartams", en: "for road signs, unless contrary to their standards" }, t: { lt: "Naudojami produktai su antrinio ar pakartotinio panaudojimo arba perdirbtomis medžiagomis.", en: "Products contain recycled, re-used or recovered materials." } },
        { p: "27.2", vieta: "ts", s: { lt: "kelių ženklinimui, jei neprieštarauja jo standartams", en: "for road markings, unless contrary to their standards" }, t: { lt: "Lakiųjų organinių junginių ne daugiau kaip 150 g/l; arseno, stibio ir švino stiklo granulėse ir kitose medžiagose - ne daugiau kaip 200 ppm.", en: "Volatile organic compounds do not exceed 150 g/l; arsenic, antimony and lead in glass beads and other materials do not exceed 200 ppm." } },
        { p: "27.3", vieta: "ts", s: { lt: "triukšmo užtvaroms, jei neprieštarauja jų standartams", en: "for noise barriers, unless contrary to their standards" }, t: { lt: "Naudojami produktai su antrinio ar pakartotinio panaudojimo arba perdirbtomis medžiagomis.", en: "Products contain recycled, re-used or recovered materials." } }
      ] },
    { id: "gatviu_apsvietimas", gr: 17, tipai: ["prekes"], pav: { lt: "Gatvių apšvietimo įranga", en: "Street lighting equipment" },
      bvpz: ["349285"], z: "gatvi\\S* (apsvietim|zibint|sviestuv)",
      kr: [{ p: "28", vieta: "ts", zr: true, t: { lt: "LED įranga - 100 proc. (vienetais) LED. Jei perkama ne LED įranga, ji atitinka 28.2 papunkčio veiksmingumo ir gyvsidabrio ribas.", en: "LED equipment is 100% LED (by units). Non-LED equipment meets the efficacy and mercury limits of point 28.2." } }] },
    { id: "sviesoforai", gr: 17, tipai: ["prekes"], pav: { lt: "Kelių eismo signalai ir šviesoforai", en: "Traffic signals and lights" },
      bvpz: ["349961"], z: "sviesofor|eismo signal",
      kr: [{ p: "29", vieta: "ts", t: { lt: "Eismo signalai ir šviesoforai yra 100 proc. (vienetais) LED.", en: "Traffic signals and lights are 100% LED (by units)." } }] },
    { id: "elektra", gr: 18, tipai: ["prekes"], pav: { lt: "Elektra", en: "Electricity" },
      bvpz: ["0931"], z: "elektros energij\\S* (pirkim|tiekim|isigij)|^elektros energij(a|os)$",
      kr: [{ p: "30", vieta: "ts", t: { lt: "Elektra pagaminta iš atsinaujinančių energijos išteklių.", en: "Electricity is produced from renewable energy sources." } }] },
    { id: "kuras", gr: 19, tipai: ["prekes"], kuras: true, pav: { lt: "Kuras (išskyrus gamtines dujas ir šildymui ar maistui ruošti naudojamas suskystintas naftos dujas)", en: "Fuel (except natural gas and LPG used for heating or cooking)" },
      bvpz: ["0911", "03413"], z: "biokur|(^|\\s)kur(as|o)( |$|,)|granuli",
      kr: [{ p: "31", vieta: "ts", t: { lt: "Biomasės kuras (biodujos, biokuras, biometanas, biotepalai, bioalyvos) arba iš atsinaujinančių išteklių pagaminti nebiologiniai skystieji ir dujiniai degalai.", en: "Biomass fuel (biogas, solid biofuel, biomethane, bio-lubricants, bio-oils) or renewable liquid and gaseous fuels of non-biological origin." } }] },
    { id: "degalai", gr: 19, tipai: ["prekes"], kuras: true, pav: { lt: "Degalai", en: "Motor fuels" },
      bvpz: ["09132", "09133", "09134"], z: "degal(ai|u)( |$|,)|benzin(as|o)( |$|,)|dyzelin(as|o)( |$|,)|dyzelin\\S* (kur|degal)|biodyzelin",
      kr: [{ p: "32", vieta: "ts", t: { lt: "Degalai iš atsinaujinančių energijos išteklių, kaip apibrėžta Alternatyviųjų degalų įstatyme.", en: "Fuels from renewable energy sources as defined in the Law on Alternative Fuels." } }] },
    { id: "padangos", gr: 20, tipai: ["prekes"], pav: { lt: "Padangos", en: "Tyres" },
      bvpz: ["34350", "34351", "34352"], z: "padang(os|u)( |$|,)",
      kr: [{ p: "33", vieta: "ts", t: { lt: "Padangos atitinka vieną iš dviejų aukščiausių energijos vartojimo efektyvumo klasių, prieinamų Lietuvos rinkoje. Išimtis - pagrįstas poreikis įsigyti aukščiausios sukibimo su šlapia danga ar triukšmo klasės padangas.", en: "Tyres are in one of the two highest energy efficiency classes available on the Lithuanian market. Exception: a justified need for tyres of the highest wet grip or noise class." } }] },
    { id: "valymo_priemones", gr: 21, tipai: ["prekes"], pav: { lt: "Valymo priemonės", en: "Cleaning products" },
      bvpz: ["3983", "3982"], isskyrus: ["39834"], z: "valymo priemon|valikli|plovikli|skalbikli|buitin\\S* chemij",
      kr: [{ p: "34", vieta: "ts", t: { lt: "Universalūs ir langų valikliai, indų, skalbinių plovikliai ir skalavimo priemonės atitinka I tipo ekologinio ženklo reikalavimus (LST EN ISO 14024) ir yra juo paženklinti arba tai įrodyta lygiaverčiu įrodymu.", en: "All-purpose and window cleaners, dishwashing and laundry detergents and rinse aids meet Type I ecolabel requirements (LST EN ISO 14024) and bear the label or are supported by equivalent evidence." },
        irodymai: { lt: "I tipo ekologinis ženklas (pvz., EU Ecolabel, Nordic Swan, Blue Angel) arba lygiavertis įrodymas", en: "Type I ecolabel (e.g. EU Ecolabel, Nordic Swan, Blue Angel) or equivalent evidence" } }] },
    { id: "valymo_paslaugos", gr: 21, tipai: ["paslaugos"], pav: { lt: "Vidaus patalpų valymo paslaugos", en: "Indoor cleaning services" },
      bvpz: ["90911", "90919"], isskyrus: ["909113"], z: "(patalp|biur|pastat)\\S* .{0,30}valym|valymo paslaug",
      kr: [{ p: "35", vieta: "ts", t: { lt: "Paslaugai naudojamos valymo priemonės atitinka 34 punkto kriterijus, jei tai neprieštarauja higienos normoms ar kitiems specialiesiems (saugos, priežiūros) reikalavimams.", en: "Cleaning products used for the service meet the criteria of point 34, unless contrary to hygiene rules or other special (safety, care) requirements." },
        irodymai: { lt: "Naudojamų priemonių sąrašas ir jų I tipo ekologiniai ženklai arba lygiaverčiai įrodymai", en: "List of products used and their Type I ecolabels or equivalent evidence" } }] }
  ];

  /* Įsakymo Nr. 1-154 priedas: prekės, kurioms taikomi energijos vartojimo efektyvumo reikalavimai (nr - sąrašo eilutė).
     Čia - tik gaminių pavadinimai ir ribos; taikomo ES reglamento ieškoti sąrašo eilutėje. */
  var ENERGIJA = [
    { nr: 1, lt: "Buitinės skalbyklės ir skalbyklės-džiovyklės", en: "Household washing machines and washer-dryers", bvpz: ["397132"], z: "skalbykl|skalbimo masin" },
    { nr: 2, lt: "Buitinės būgninės džiovyklės", en: "Household tumble dryers", bvpz: ["397132"], z: "dziovykl" },
    { nr: 3, lt: "Šaldymo aparatai", en: "Refrigerating appliances", bvpz: ["397111"], z: "saldytuv|saldikl" },
    { nr: 4, lt: "Pramoninės šaldymo spintos", en: "Professional refrigerated cabinets", bvpz: ["42513"], z: "saldymo spint" },
    { nr: 5, lt: "Buitinės indaplovės", en: "Household dishwashers", bvpz: ["397131"], z: "indaplov" },
    { nr: 6, lt: "Buitinės orkaitės, kaitvietės ir gartraukiai", en: "Household ovens, hobs and range hoods", bvpz: ["3971136"], z: "orkait|virykl|kaitviet|gartrauk" },
    { nr: 7, lt: "Elektroniniai vaizduokliai (televizoriai, monitoriai)", en: "Electronic displays (televisions, monitors)", bvpz: ["32323", "32324", "30231"], z: "televizori|monitori(ai|u|us)( |$|,)|vaizduokl|vaizdo sien" },
    { nr: 8, lt: "Šviesos šaltiniai", en: "Light sources", bvpz: ["3151", "3152", "31531"], z: "sviestuv|lemput|lemp(os|u)( |$|,)|sviesos saltin|zibint" },
    { nr: 9, lt: "Oro kondicionieriai iki 12 kW ir ventiliatoriai iki 125 W", en: "Air conditioners up to 12 kW and comfort fans up to 125 W", bvpz: ["397171", "397172", "425122"], z: "kondicionier|oro kondicionavim" },
    { nr: 10, lt: "Gyvenamųjų patalpų vėdinimo įrenginiai", en: "Residential ventilation units", bvpz: ["4252"], z: "gyvenam\\S* patalp\\S* vedinim" },
    { nr: 11, lt: "Patalpų šildytuvai iki 70 kW", en: "Space heaters up to 70 kW", bvpz: ["42515", "446212", "4251111"], z: "silumos siurbl|patalp\\S* sildytuv|sildymo katil" },
    { nr: 12, lt: "Vietiniai patalpų šildytuvai iki 50 kW", en: "Local space heaters up to 50 kW", bvpz: ["397152", "3972131"], z: "vietin\\S* .{0,12}sildytuv|elektrin\\S* sildytuv" },
    { nr: 13, lt: "Vandens šildytuvai iki 70 kW ir karšto vandens talpyklos iki 500 l", en: "Water heaters up to 70 kW and hot water tanks up to 500 l", bvpz: ["397151", "397214"], z: "vandens sildytuv|boileri" },
    { nr: 14, lt: "Kietojo kuro katilai iki 70 kW", en: "Solid fuel boilers up to 70 kW", bvpz: ["446212"], z: "kietojo kuro katil" },
    { nr: 15, lt: "Kompiuteriai, serveriai ir duomenų saugojimo gaminiai", en: "Computers, servers and data storage products", bvpz: ["30211", "30212", "30213", "30214", "30215", "4882", "302331", "30233"], z: "kompiuteri(ai|u|s|o)( |$|,)|serveri(ai|u|us|s)( |$|,)|duomenu saugykl|darbo stot(is|ys|ies|ciu)", ne: "kompiuteri\\S* (program|tinkl)" },
    { nr: 16, lt: "Transformatoriai nuo 1 kVA", en: "Transformers of 1 kVA and above", bvpz: ["3117"], isskyrus: ["31172", "31173"], z: "(galios|skirstom\\S*|savuju reikmiu|jegos)?\\s?(auto)?transformatori(ai|u|us|aus|s|o)( |$|,)", ne: "(srov|itamp|matavim)\\S* (ir itamp\\S* |ir srov\\S* )?transformator|transformatori\\S* (ivad|pastot|alyv|dali|remont|prieziur)",
      pastaba: { lt: "Taikomas Reglamentas (ES) Nr. 548/2014 (pakeistas Reglamentu (ES) 2019/1783); matavimo ir kai kuriems kitiems specialiems transformatoriams jis netaikomas - patikrinkite reglamento taikymo sritį.", en: "Regulation (EU) No 548/2014 (as amended by Regulation (EU) 2019/1783) applies; it does not cover instrument and some other special transformers, so check its scope." } },
    { nr: 17, lt: "Beriebokšliai apytakiniai siurbliai", en: "Glandless circulators", bvpz: ["4212213"], z: "apytakin\\S* siurbl|cirkuliacin\\S* siurbl" },
    { nr: 18, lt: "Gryno vandens siurbliai", en: "Clean water pumps", bvpz: ["42122"], z: "vandens siurbl" },
    { nr: 19, lt: "Pramoniniai ventiliatoriai", en: "Industrial fans", bvpz: ["42522"], z: "ventiliatori" },
    { nr: 20, lt: "Vėdinimo įrenginiai", en: "Ventilation units", bvpz: ["4252"], z: "vedinimo (irengin|irang|sistem)|rekuperat" },
    { nr: 21, lt: "Oro šildymo (iki 1 MW) ir vėsinimo (iki 2 MW) gaminiai", en: "Air heating (up to 1 MW) and cooling (up to 2 MW) products", bvpz: ["42512", "3972131"], z: "vesinimo (irengin|irang|sistem)|saldymo masin|ciler" },
    { nr: 22, lt: "Vietiniai patalpų šildytuvai (buitiniai iki 50 kW, komerciniai iki 300 kW)", en: "Local space heaters (household up to 50 kW, commercial up to 300 kW)", bvpz: ["397152"], z: "vietin\\S* .{0,12}sildytuv" },
    { nr: 23, lt: "Kietojo kuro katilai iki 500 kW", en: "Solid fuel boilers up to 500 kW", bvpz: ["42161", "446212"], z: "kietojo kuro katil" },
    { nr: 24, lt: "Elektros varikliai ir pavaros", en: "Electric motors and variable speed drives", bvpz: ["3111"], z: "elektros varikl|dazni\\S* keitikl" },
    { nr: 25, lt: "Išoriniai maitinimo šaltiniai", en: "External power supplies", bvpz: [], z: "isorin\\S* maitinimo saltin" },
    { nr: 26, lt: "Mobilieji telefonai ir kišeniniai kompiuteriai (planšetės)", en: "Mobile phones and slate tablets", bvpz: ["3225", "302132"], z: "mobili\\S* telefon|ismani\\S* telefon|plansetini|plansec" },
    { nr: 27, lt: "Buitinė ir biuro įranga (budėjimo veiksena)", en: "Household and office equipment (standby mode)", bvpz: ["30232", "3012"], z: "spausdintuv|kopijavimo aparat|daugiafunkc\\S* (irengin|aparat)" },
    { nr: 28, lt: "Padangos", en: "Tyres", bvpz: ["34350", "34351", "34352"], z: "padang(os|u)( |$|,)", padangos: true },
    { nr: 29, lt: "Dulkių siurbliai", en: "Vacuum cleaners", bvpz: ["3971343", "42999"], z: "dulkiu siurbl" },
    { nr: 30, lt: "Vandens šildytuvai iki 400 kW ir karšto vandens talpyklos iki 2 000 l", en: "Water heaters up to 400 kW and hot water tanks up to 2,000 l", bvpz: ["397151", "397214"], z: "vandens sildytuv|boileri" },
    { nr: 31, lt: "Patalpų šildytuvai iki 400 kW", en: "Space heaters up to 400 kW", bvpz: ["42515", "446212"], z: "silumos siurbl|patalp\\S* sildytuv|sildymo katil" },
    { nr: 32, lt: "Suvirinimo įranga", en: "Welding equipment", bvpz: ["42662"], z: "suvirinimo (irang|aparat|irengin)" }
  ];

  /* Savarankiškai nustatomų kriterijų principai (Aprašo 4.4.4 papunktis) */
  var PRINCIPAI = [
    { p: "4.4.4.1", lt: "Sunaudojama mažiau gamtos išteklių ir (ar) yra pakartotinai panaudotų ar perdirbtų medžiagų", en: "Fewer natural resources are used and (or) re-used or recycled materials are included" },
    { p: "4.4.4.2", lt: "Sunaudojama mažiau elektros energijos ir (ar) naudojama energija iš atsinaujinančių išteklių", en: "Less electricity is used and (or) renewable energy is used" },
    { p: "4.4.4.3", lt: "Naudojama mažiau pavojingųjų cheminių medžiagų arba jų nenaudojama, neteršiama aplinka", en: "Fewer or no hazardous chemicals are used and the environment is not polluted" },
    { p: "4.4.4.4", lt: "Prekė ilgaamžė, funkcionali, ji ar jos dalys tinka naudoti daug kartų, lengvai taisomos ar pakeičiamos", en: "The product is durable and functional, and it or its parts can be re-used, easily repaired or replaced" },
    { p: "4.4.4.5", lt: "Atliekomis virtusi prekė tinka paruošti pakartotinai naudoti ar perdirbti", en: "At end of life the product can be prepared for re-use or recycled" }
  ];

  /* Pareigos išimtys (nutarimas Nr. 1133) */
  var ISIMTYS = {
    zodine: { lt: "Sutartis sudaroma žodžiu", en: "The contract is concluded orally" },
    vystomasis: { lt: "Užsienyje vykdomas tarptautinių donorų vystomojo bendradarbiavimo projektas", en: "Development cooperation project of international donors carried out abroad" },
    gynybos_maistas: { lt: "Maistas krašto apsaugos gynybinėms užduotims ar NATO įsipareigojimams", en: "Food for national defence tasks or NATO commitments" },
    rezervas: { lt: "Valstybės rezervo atsargų įsigijimas, rezervavimas ar saugojimas", en: "Purchase, reservation or storage of state reserve stocks" }
  };

  /* Nepriimti projektai: variklis jų NETAIKO, tik primena (PP-teise įrašai). Priėmus - pakeisti duomenis ir šį sąrašą. */
  var PROJEKTAI = [
    { nr: "26-13590", nuo: "2027-02-01", lt: "siūloma pareigą palikti tik produktų grupėms", en: "it is proposed to keep the obligation only for product groups" },
    { nr: "26-13763", nuo: "2027-02-01", lt: "siūloma atsisakyti nematerialių paslaugų kelio ir kuro bei degalų grupės", en: "it is proposed to drop the intangible services path and the fuel group" }
  ];

  global.GP_ZALIEJI_DUOMENYS = {
    REDAKCIJA: REDAKCIJA, GRUPES: GRUPES, RINKINIAI: RINKINIAI, ENERGIJA: ENERGIJA, PRINCIPAI: PRINCIPAI, ISIMTYS: ISIMTYS, PROJEKTAI: PROJEKTAI
  };
})(typeof window !== "undefined" ? window : this);
