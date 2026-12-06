/* ============================================================================
 * PP-market-KPI  litgrid-formos.js   (window.GP_KPI_FORMOS)
 * ----------------------------------------------------------------------------
 * Kainos peržiūros taisyklės LITGRID sutarčių formose (2026-12-03, naudotojo sprendimas): LITGRID pirkimui apžvalga rodo tą pačią
 * taisyklę, kuri jau yra sutarties projekte, o ne kitą variantą; kitoms įmonėms - VPT tipinių sutarčių sąlygos.
 * Tekstai - pažodžiui iš PP-salygos/templates/sutartys/<failas>.docx (brūkšniai suvienodinti); formulės, kurios formoje įdėtos kaip
 * objektai, pradedamos „=“. Pakeitus formą, testas „LITGRID formų tekstai“ (testai.html) krinta - tada pataisyk čia.
 *   indeksai - pagal kuriuos keičiama kaina; lemia - kurio pokytis lemia, ar perskaičiuojama (tuščia - paties indekso);
 *   riba %, nemaziau (true - „ne mažiau kaip“, false - „daugiau kaip“), tarpas mėn.;
 *   apvalinimas: ind - indekso reikšmės, k - pokytis procentais, K - koeficientas (skaitmenys po kablelio); nenurodyta - formoje nėra.
 * Projektavimo ir statybos rangos formos (PSR_LT_BS) taisyklė sutampa su statybos rangos (SR_LT_BS) - tikrina testas.
 * ==========================================================================*/
(function (global) {
  "use strict";
  var FORMOS = {
    prekes: { id: "prekes", failas: "PREKES_LT_SS", punktas: "5.3.1.2", pav: { lt: "prekių pirkimo-pardavimo sutarties specialiosios sąlygos", en: "special terms of the goods contract" },
      indeksai: ["vki"], lemia: "", riba: 5, nemaziau: false, tarpas: 6, apvalinimas: { ind: 4, k: 1 },
      zingsniai: [
        ["5.3.1.2.4. Atlikdamos Sutarties kainos / įkainių peržiūrą Šalys vadovaujasi Valstybės duomenų agentūros viešai Oficialiosios statistikos portale paskelbtais Rodiklių duomenų bazės duomenimis. Iš kitos Šalies nereikalaujama pateikti oficialaus Valstybės duomenų agentūros išduoto dokumento ar patvirtinimo.",
         "k - pagal vartotojų kainų indeksą (indeksas: „Vartojimo prekės ir paslaugos“) apskaičiuotas Vartojimo prekių ir paslaugų kainų pokytis (padidėjimas arba sumažėjimas) (%). „k“ reikšmė skaičiuojama pagal formulę:"],
        ["5.3.1.2.1. bet kuri Sutarties šalis Sutarties galiojimo metu turi teisę inicijuoti Sutarties kainos / įkainių peržiūrą (keitimą) ne anksčiau kaip po 6 (šešių) mėnesių nuo Sutarties įsigaliojimo dienos (jeigu peržiūra jau buvo atlikta - nuo susitarimo dėl paskutinio perskaičiavimo pagal šį Specialiųjų sąlygų punktą įsigaliojimo dienos), jeigu Vartojimo prekių ir paslaugų kainų pokytis (k), apskaičiuotas kaip nustatyta 5.3.1.2.6 papunktyje, viršija 5 procentus.",
         "Tuo atveju, jei nuo (galutinio) pasiūlymo pateikimo iki galimos Sutarties sudarymo dienos yra praėję daugiau nei 6 (šeši) mėnesiai, Sutartyje numatytos kainos / įkainių perskaičiavimas (keitimas) gali būti atliktas Sutarties sudarymo dieną."],
        ["5.3.1.2.2. Sutarties kaina / įkainiai peržiūrimi tik tai Sutarties daliai, kuri nėra išpirkta, t. y., Prekėms, kurios nėra priimtos ir apmokėtos. Vėlesnė Sutarties kainos / įkainių peržiūra negali apimti laikotarpio, už kurį jau buvo atlikta peržiūra.",
         "5.3.1.2.3. Jeigu Prekių tiekimas vėluoja dėl Tiekėjo kaltės, uždelstų pristatyti Prekių kaina / įkainiai nėra perskaičiuojami dėl kainų lygio kilimo (negali būti didinami), tačiau yra perskaičiuojami dėl kainų lygio kritimo (gali būti mažinami).",
         "5.3.1.2.10. Sutarties kaina / įkainiai neperskaičiuojami, jei Sutarties kainodara kintamas įkainis arba vykdymo išlaidų atlyginimas."],
        ["5.3.1.2.6. Nauja Sutarties kaina / įkainiai apskaičiuojami pagal žemiau pateiktą formulę:",
         "=a1 = a × (1 + k / 100)",
         ", kur a - kaina / įkainis (Eur be PVM) (jei peržiūra jau buvo atlikta, tai po paskutinio perskaičiavimo)",
         "a1 - perskaičiuota (pakeista) kaina / įkainis (Eur be PVM)",
         "=k = (Ind_naujausias - Ind_pradžia) / Ind_pradžia × 100",
         ", (proc.) kur",
         "Indnaujausias - kreipimosi dėl kainos / įkainių peržiūros išsiuntimo kitai šaliai dieną paskelbtas naujausias „Vartojimo prekės ir paslaugos“ indeksas.",
         "Indpradžia - laikotarpio pradžios datos (mėnesio) „Vartojimo prekės ir paslaugos“ indeksas. Pirmojo perskaičiavimo atveju laikotarpio pradžia (mėnuo) yra Sutarties įsigaliojimo dienos mėnuo. Antrojo ir vėlesnių perskaičiavimų atveju laikotarpio pradžia (mėnuo) yra paskutinio perskaičiavimo metu naudotos paskelbto atitinkamo indekso reikšmės mėnuo.",
         "5.3.1.2.7. Skaičiavimams indeksų reikšmės imamos keturių skaitmenų po kablelio tikslumu. Apskaičiuotas pokytis (k) tolimesniems skaičiavimams naudojamas suapvalinus iki vieno skaitmens po kablelio, o apskaičiuotas įkainis „a1“ suapvalinamas iki dviejų skaitmenų po kablelio."],
        ["5.3.1.2.5. Šalys privalo susitarime nurodyti vartojimo prekių ir paslaugų indekso reikšmę laikotarpio pradžioje ir jo nustatymo datą, indekso reikšmę laikotarpio pabaigoje ir jo nustatymo datą, kainų pokytį (k), perskaičiuotą Sutarties kainą / įkainius, perskaičiuotą Pradinės Sutarties vertę.",
         "5.3.1.2.8. Šalis, siekianti Sutarties kainos / įkainių peržiūros, privalo raštu kreiptis į kitą Šalį ir prašyme pateikti visą reikalingą informaciją: Sutarties pavadinimą, numerį, datą, neperduotų ir neapmokėtų Prekių sąrašą su kiekiais, Indekso reikšmes su nuorodomis į viešus šaltinius Valstybės duomenų agentūros Oficialiosios statistikos portale, kita svarbi informacija. Prašyme Šalis neturi teisės nurodyti kito Indekso ar prašyti perskaičiavimo pagal kitą Indeksą nei nurodytas šioje procedūroje.",
         "5.3.1.2.9. Susitarimas turi būti sudarytas per 30 (trisdešimt) dienų nuo Šalies pateikto tinkamo prašymo perskaičiuoti Sutarties kainą / įkainius gavimo dienos. Jei Prekės pristatomos po prašymo pateikimo, tačiau susitarimas dar nėra sudarytas, pristatytų Prekių kainoms/ įkainiams taikomos peržiūrėtos kainos / įkainiai."]
      ] },
    paslaugos: { id: "paslaugos", failas: "PASLAUGOS_LT_SS", punktas: "5.3.1.2", pav: { lt: "paslaugų pirkimo-pardavimo sutarties specialiosios sąlygos", en: "special terms of the services contract" },
      indeksai: ["vki"], lemia: "", riba: 5, nemaziau: false, tarpas: 6, apvalinimas: { ind: 4, k: 1 },
      zingsniai: [
        ["5.3.1.2.4. Atlikdamos Sutarties kainos / įkainių peržiūrą Šalys vadovaujasi Valstybės duomenų agentūros viešai Oficialiosios statistikos portale paskelbtais Rodiklių duomenų bazės duomenimis. Iš kitos Šalies nereikalaujama pateikti oficialaus Valstybės duomenų agentūros išduoto dokumento ar patvirtinimo.",
         "k - pagal vartotojų kainų indeksą (indeksas: „Vartojimo prekės ir paslaugos“) apskaičiuotas Vartojimo prekių ir paslaugų kainų pokytis (padidėjimas arba sumažėjimas) (%). „k“ reikšmė skaičiuojama pagal formulę:"],
        ["5.3.1.2.1. Bet kuri Sutarties Šalis Sutarties galiojimo metu turi teisę inicijuoti Sutarties kainos / įkainių peržiūrą (keitimą) ne anksčiau kaip po 6 (šešių) mėnesių nuo Sutarties įsigaliojimo dienos (jeigu peržiūra jau buvo atlikta - nuo Susitarimo dėl paskutinio perskaičiavimo pagal šį Specialiųjų sąlygų punktą įsigaliojimo dienos), jeigu Vartojimo prekių ir paslaugų kainų pokytis (k), apskaičiuotas kaip nustatyta 5.3.1.2.6 punkte, viršija 5 procentus. Tuo atveju, jei nuo (galutinio) pasiūlymo pateikimo iki Sutarties sudarymo dienos yra praėję daugiau nei 6 (šeši) mėnesiai, Sutartyje numatytos kainos / įkainių perskaičiavimas (keitimas) gali būti atliktas Sutarties sudarymo dieną. Sutarties kainos / įkainių peržiūra atliekama ne rečiau kaip kas 6 (šešis) mėnesius."],
        ["5.3.1.2.2. Sutarties kaina / įkainiai peržiūrimi tik tai Sutarties daliai, kuri nėra išpirkta, t. y. Paslaugoms, kurios nėra priimtos ir apmokėtos. Vėlesnė Sutarties kainos / įkainių peržiūra negali apimti laikotarpio, už kurį jau buvo atlikta peržiūra.",
         "5.3.1.2.3. Jeigu Paslaugų teikimas vėluoja dėl Tiekėjo kaltės, uždelstų suteikti Paslaugų kaina / įkainiai nėra perskaičiuojami dėl kainų lygio kilimo (gali būti mažinami, tačiau negali būti didinami).",
         "5.3.1.2.10. Sutarties kaina / įkainiai neperskaičiuojami, jei Sutarties kainodara - kintamas įkainis arba vykdymo išlaidų atlyginimas."],
        ["5.3.1.2.6. Nauja Sutarties kaina / įkainiai apskaičiuojami pagal žemiau pateiktą formulę:",
         "=a1 = a × (1 + k / 100)",
         ", kur a - kaina / įkainis (Eur be PVM) (jei peržiūra jau buvo atlikta, tai po paskutinio perskaičiavimo)",
         "a1 - perskaičiuota (pakeista) kaina / įkainis (Eur be PVM)",
         "=k = (Ind_naujausias - Ind_pradžia) / Ind_pradžia × 100",
         ", (proc.) kur",
         "Indnaujausias - kreipimosi dėl kainos / įkainių peržiūros išsiuntimo kitai Šaliai dieną paskelbtas naujausias „Vartojimo prekės ir paslaugos“ indeksas.",
         "Indpradžia - laikotarpio pradžios datos (mėnesio) „Vartojimo prekės ir paslaugos“ indeksas. Pirmojo perskaičiavimo atveju laikotarpio pradžia (mėnuo) yra paskutinės pirkimo, kurio pagrindu sudaryta Sutartis, pasiūlymų pateikimo termino dienos mėnuo (taikoma, jei perskaičiavimas atliekamas esant aplinkybei, kad nuo (galutinio) pasiūlymo pateikimo iki Sutarties sudarymo dienos yra praėję daugiau nei 6 (šeši) mėnesiai)/ Sutarties įsigaliojimo dienos mėnuo. Antrojo ir vėlesnių perskaičiavimų atveju laikotarpio pradžia (mėnuo) yra paskutinio perskaičiavimo metu naudotos paskelbto atitinkamo indekso reikšmės mėnuo.",
         "5.3.1.2.7. Skaičiavimams indeksų reikšmės imamos keturių skaitmenų po kablelio tikslumu. Apskaičiuotas pokytis (k) tolimesniems skaičiavimams naudojamas suapvalinus iki vieno skaitmens po kablelio, o apskaičiuotas įkainis „a1“ suapvalinamas iki dviejų skaitmenų po kablelio."],
        ["5.3.1.2.5. Šalys privalo Susitarime nurodyti vartojimo prekių ir paslaugų indekso reikšmę laikotarpio pradžioje ir jo nustatymo datą, indekso reikšmę laikotarpio pabaigoje ir jo nustatymo datą, kainų pokytį (k), perskaičiuotą Sutarties kainą / įkainius, perskaičiuotą Pradinės Sutarties vertę.",
         "5.3.1.2.8. Šalis, siekianti Sutarties kainos / įkainių peržiūros, privalo raštu kreiptis į kitą Šalį ir prašyme pateikti visą reikalingą informaciją: Sutarties pavadinimą, numerį, datą, neperduotų ir neapmokėtų Paslaugų sąrašą su kiekiais, indekso reikšmes su nuorodomis į viešus šaltinius Valstybės duomenų agentūros Oficialiosios statistikos portale, kita svarbi informacija. Prašyme Šalis neturi teisės nurodyti kito indekso ar prašyti perskaičiavimo pagal kitą indeksą nei nurodytas šioje procedūroje.",
         "5.3.1.2.9. Susitarimas turi būti sudarytas per 30 (trisdešimt) dienų nuo Šalies pateikto tinkamo prašymo perskaičiuoti Sutarties kainą / įkainius gavimo dienos. Jei Paslaugos suteikiamos po prašymo pateikimo, tačiau susitarimas dar nėra sudarytas, suteiktų Paslaugų kainoms/ įkainiams taikomos peržiūrėtos kainos / įkainiai.",
         "5.3.1.2.11. Susitarimu Šalys neturi teisės keisti procedūroje nurodytos tvarkos ar kitų Sutarties nuostatų, išskyrus, jei keitimas atliekamas pagal VPĮ / PĮ nuostatas."]
      ] },
    pps: { id: "pps", failas: "PPS_LT_BS", punktas: "5.1", pav: { lt: "projektavimo paslaugų sutarties bendrosios sąlygos", en: "general terms of the design services contract" },
      indeksai: ["sski_du"], lemia: "", riba: 5, nemaziau: true, tarpas: 6, apvalinimas: {},
      zingsniai: [
        ["Sutarties kaina bet kurios iš Šalių rašytiniu prašymu gali būti perskaičiuojama, jei Valstybės duomenų agentūros Oficialios statistikos portalo (www.osp.stat.gov.lt) skelbiamo mėnesinio darbo užmokesčio ir pridėtinių išlaidų indekso (toliau - Indeksas) reikšmė per 6 (šešis) mėnesius ar ilgesnį laikotarpį pakinta ne mažiau kaip 5 proc."],
        ["Laikotarpis skaičiuojamas nuo pasiūlymų pateikimo Pirkime termino pabaigos dienos (arba nuo paskutinio Sutarties kainos perskaičiavimo dėl Indekso pokyčio, jei Sutarties kaina buvo perskaičiuota) iki paskutinio Akto datos."],
        ["Sutarties kaina perskaičiuojama dėl Indekso pokyčio, pagal Sutartį Užsakovui neperduotų (neužaktuotų) Paslaugų vertę padauginant iš Indekso pokyčio koeficiento, kuris apskaičiuojamas pagal toliau nurodytą formulę:"],
        ["K = IPb / IPr, kur:",
         "K - Indekso pokyčio koeficientas;",
         "IPr - Indekso reikšmė laikotarpio pradžioje;",
         "IPb - Indekso reikšmė laikotarpio pabaigoje."],
        ["Šalys privalo sudaryti susitarimą dėl Sutarties kainos perskaičiavimo per mėnesį nuo Šalies prašymo kitai Šaliai perskaičiuoti Sutarties kainą gavimo dienos. Susitarime turi būti nurodyta Indekso reikšmė laikotarpio pradžioje ir jos nustatymo data, Indekso reikšmė laikotarpio pabaigoje ir jos nustatymo data, Indekso pokyčio koeficientas, perskaičiuota fiksuotos kainos suma, perskaičiuota Pradinė Sutarties kaina, perskaičiuota Sutarties įvykdymo užtikrinimo (jei taikomas) ir projektuotojo civilinės atsakomybės draudimo suma."]
      ] },
    sr: { id: "sr", failas: "SR_LT_BS", punktas: "7.3", pav: { lt: "statybos rangos sutarties bendrosios sąlygos", en: "general terms of the construction contract" },
      indeksai: ["sski_med", "sski_mas", "sski_du"], lemia: "sski_visos", riba: 5, nemaziau: true, tarpas: 6, apvalinimas: { ind: 4, K: 3 },
      zingsniai: [
        ["Sutarties kainos perskaičiavimui naudojamas ne Valstybinės duomenų agentūros Oficialios statistikos portalo skelbiamas Bendras Indeksas, o atskirų „medžiagų ir gaminių“, „mašinų ir mechanizmų darbo“, „darbo užmokesčio ir pridėtinių išlaidų“ indeksai (toliau - Konkretus Indeksas)."],
        ["Jei Valstybinės duomenų agentūros Oficialios statistikos portalo (www.osp.stat.gov.lt) skelbiamo Statybos sąnaudų elementų kainų indekso „Visos statybos sąnaudos“ (toliau - Bendras Indeksas) reikšmė per 6 mėnesių arba ilgesnį laikotarpį, kuris skaičiuojamas nuo pasiūlymų Pirkimui pateikimo termino pabaigos dienos (arba nuo paskutinio Sutarties kainos perskaičiavimo momento dėl Bendro Indekso pokyčio, jei Sutarties kaina buvo perskaičiuojama) iki paskutinio Atliktų darbų akto pagal Sutartį sudarymo dienos, pakinta 5 % arba daugiau, bet kurios iš Šalių iniciatyva gali būti perskaičiuojama Sutarties kaina."],
        ["Vėlesnis Sutarties kainos perskaičiavimas negali apimti laikotarpio, už kurį jau buvo atliktas perskaičiavimas.",
         "Rangovui mokėtinos sumos bus perskaičiuojamos tik už tuos Darbus, kurie bus priimti po Sutarties Šalių susitarimo dėl Sutarties kainos (įkainio) peržiūrėjimo įsigaliojimo. Rangovas išrašomose PVM sąskaitose faktūrose nurodo Darbų žiniaraštyje/Rangovo Pirkimo metu pateiktame pasiūlyme nurodytas kainas/įkainius, Konkretaus Indekso pokyčio koeficientą ir jų sandaugos sumą, kurią turi sumokėti Užsakovas.",
         "Jeigu Darbai vėluoja dėl priežasčių, dėl kurių Rangovas neįgyja teisės į Darbų atlikimo termino pratęsimą (arba atleidimą nuo atsakomybės už Darbų atlikimo termino praleidimą), uždelstų statybos darbų kaina neperskaičiuojama dėl kainų lygio kilimo, bet turi būti perskaičiuojama dėl kainų lygio kritimo.",
         "Gali būti perskaičiuojama Sutarties kaina (įkainiai) be PVM kaina (įkainiai) tik tiems statybos darbams, kurie nėra faktiškai atlikti ir nurodyti Atliktų darbų akte iki prašymo peržiūrėti Sutarties kainą (įkainius) gavimo dienos, o už kitus, nei statybos darbai, darbus (pavyzdžiui, darbo, Projekto parengimą, inžinerinius (geologinius, geotechninius) tyrimus, projektavimą, dokumentacijos gavimą, statybą leidžiančių dokumentų gavimą, statybos užbaigimą ir pan.) mokėtinos sumos negali būti perskaičiuojamos. Vėlesnis kainų arba įkainių perskaičiavimas negali apimti laikotarpio, už kurį jau buvo atliktas perskaičiavimas."],
        ["Sutarties kaina dėl Bendro Indekso pasikeitimo perskaičiuojama Rangovui mokėtinas sumas padauginant iš Konkretaus Indekso pokyčio koeficiento, kuris apskaičiuojamas pagal toliau nurodytą formulę:",
         "K = IPb / IPr",
         "Kur: K - Konkretaus Indekso pokyčio koeficientas",
         "IPr - Konkretaus Indekso reikšmė laikotarpio pradžioje (i. Pirmo Sutarties kainos (įkainių) peržiūrai taikomas Pirkime galutinių pasiūlymų pateikimo termino pabaigos dieną (mėnesį) apskaičiuotas (skelbtas) Indeksas; ii. Jei buvo atlikta Sutarties kainos (įkainių) peržiūra, taikomas Sutarties kainos (įkainių) perskaičiavimo metu naudotos paskelbto atitinkamo Indekso reikšmės mėnuo);",
         "Antrojo ir vėlesnių perskaičiavimų atveju laikotarpio pradžia (mėnuo) yra paskutinio perskaičiavimo metu naudotos paskelbto atitinkamo indekso reikšmės mėnuo.",
         "IPb - Konkretaus Indekso reikšmė laikotarpio pabaigoje (Šalies kreipimosi dėl kainos (įkainių) peržiūros tinkamo Akto (kai įgyta tokia teisė pagal Sutarties nuostatas), perskaičiuoti Sutarties kainą (įkainius), gavimo dieną paskutinis žinomas (naujausias) Indeksas).",
         "Kainos peržiūros Indekso reikšmė nurodoma ir taikoma 4 skaičių po kablelio tikslumu (Perskaičiavimo koeficiento reikšmė nurodoma ir taikoma 3 skaičių po kablelio tikslumu)."],
        ["Sutarties kainos perskaičiavimu suinteresuota Šalis parengia Rangovui mokėtinų sumų perskaičiavimo aktą (toliau - „Aktas“), kuriame nurodo: Bendro Indekso reikšmę laikotarpio pradžioje ir jos nustatymo datą, Bendro Indekso reikšmę laikotarpio pabaigoje ir jos nustatymo datą, Bendro Indekso pokytį procentais, Konkretaus Indekso reikšmę laikotarpio pradžioje ir jos nustatymo datą, Konkretaus Indekso reikšmę laikotarpio pabaigoje ir jos nustatymo datą, Konkretaus Indekso pokyčio koeficientą, perskaičiuotą Sutarties kainą ir perskaičiuotus įkainius (įskaitant Darbų žiniaraštyje nurodytus įkainius), perskaičiuotą Banko garantijos sumą, perskaičiuotą statybos darbų ir Rangovo civilinės atsakomybės privalomojo draudimo sumą bei kitą perskaičiavimui reikšmingą informaciją. Šalis Aktą pasirašo ir pateikia jį kitai Šaliai. Šalys privalo sudaryti susitarimą dėl Sutarties kainos perskaičiavimo per 1 (vieną) mėnesį nuo tinkamai parengto Akto pateikimo kitai Šaliai. Šis terminas Šalių susitarimu gali būti pratęstas ne ilgiau nei 1 (vieno) mėnesio laikotarpio dėl objektyvių priežasčių (pvz. kai būtina gauti Šalies valdymo organų pritarimus ir pan.)."]
      ] },
    eks: { id: "eks", failas: "EKS_LT_BS", punktas: "7.3", pav: { lt: "eksploatavimo darbų sutarties bendrosios sąlygos", en: "general terms of the operation works contract" },
      indeksai: ["sski_visos", "sski_du", "sski_med"], lemia: "sski_visos", riba: 5, nemaziau: true, tarpas: 6, apvalinimas: {},
      zingsniai: [
        ["Sutarties kainos perskaičiavimui naudojamas Bendras Indeksas, o atskirų Įkainių perskaičiavimui „medžiagų ir gaminių“ ir „darbo užmokesčio ir pridėtinių išlaidų“ indeksai (toliau - Konkretus Indeksas)."],
        ["Jei Valstybės duomenų agentūros (www.stat.gov.lt) skelbiamo Statybos sąnaudų elementų kainų indekso „Visos statybos sąnaudos“ (toliau - Bendras Indeksas) reikšmė per 6 mėnesių arba ilgesnį laikotarpį, kuris skaičiuojamas nuo pasiūlymų Pirkimui pateikimo termino pabaigos dienos (arba nuo paskutinio Sutarties kainos perskaičiavimo dėl Bendro Indekso pokyčio, jei Sutarties kaina buvo perskaičiuojama) iki paskutinės Atliktų darbų pažymos pagal Sutartį sudarymo dienos, pakinta 5 % arba daugiau, bet kurios iš Šalių iniciatyva gali būti perskaičiuojama Sutarties kaina ir įkainiai."],
        ["Perskaičiuoti Įkainiai bus taikomi už tuos Darbus, kurie bus atlikti vėliau nei Sutarties pakeitimo sudarymo mėnesio 25 diena."],
        ["Darbų įkainių perskaičiavimui naudojamas „darbo užmokesčio ir pridėtinių išlaidų“ Konkretus indeksas, o Medžiagų įkainių perskaičiavimui naudojamas „medžiagų ir gaminių“ Konkretus indeksas. Įkainiai dėl Bendro Indekso pasikeitimo perskaičiuojami Sutarties Įkainius padauginant iš Konkretaus Indekso pokyčio koeficiento, kuris apskaičiuojamas pagal toliau nurodytą formulę:",
         "K = IPb / IPr",
         "Kur: K - Konkretaus Indekso pokyčio koeficientas;",
         "IPr - Konkretaus Indekso reikšmė laikotarpio pradžioje;",
         "IPb - Konkretaus Indekso reikšmė laikotarpio pabaigoje.",
         "Darbų įkainių perskaičiavimui naudojamas „darbo užmokesčio ir pridėtinių išlaidų“ Konkretus indeksas, o Medžiagų įkainių perskaičiavimui naudojamas „medžiagų ir gaminių“ Konkretus indeksas. Sutarties kaina dėl Bendro indekso perskaičiuojama likusią neaktuotą Sutarties kainą padauginant iš Bendro Indekso pokyčio koeficiento, kuris apskaičiuojamas pagal toliau nurodytą formulę:",
         "K = IPb / IPr",
         "Kur: K - Bendro Indekso pokyčio koeficientas;",
         "IPr - Bendro Indekso reikšmė laikotarpio pradžioje;",
         "IPb - Bendro Indekso reikšmė laikotarpio pabaigoje."],
        ["Sutarties kainos perskaičiavimu suinteresuota Šalis parengia Rangovui mokėtinų sumų perskaičiavimo aktą (toliau - „Perskaičiavimo aktas“), kuriame nurodo: Bendro Indekso reikšmę laikotarpio pradžioje ir jos nustatymo datą, Bendro Indekso reikšmę laikotarpio pabaigoje ir jos nustatymo datą, Bendro Indekso pokytį procentais, Konkretaus Indekso reikšmę laikotarpio pradžioje ir jos nustatymo datą, Konkretaus Indekso reikšmę laikotarpio pabaigoje ir jos nustatymo datą, Konkretaus Indekso pokyčio koeficientą, perskaičiuotą Sutarties kainą ir perskaičiuotus Darbų įkainius, bei kitą perskaičiavimui reikšmingą informaciją. Šalis Perskaičiavimo aktą pasirašo ir pateikia jį kitai Šaliai. Šalys privalo sudaryti susitarimą dėl Sutarties kainos perskaičiavimo per mėnesį nuo tinkamai parengto Perskaičiavimo akto pateikimo kitai Šaliai. Šis terminas Šalių susitarimu gali būti pratęstas dėl objektyvių priežasčių (pvz. kai būtina gauti Šalies valdymo organų pritarimus ir pan.)."]
      ] }
  };
  /* Kuri forma: pagal pirkimo rūšį ir rinką. Programinės įrangos diegimas, nors pavadintas darbais, - paslaugų sutartis. */
  function parink(rusis, profilis) {
    if (rusis === "prekes") return FORMOS.prekes;
    if (rusis === "paslaugos") return profilis === "projektavimas" ? FORMOS.pps : FORMOS.paslaugos;
    if (rusis === "darbai") return profilis === "eksploatacija" ? FORMOS.eks : profilis === "programine" ? FORMOS.paslaugos : FORMOS.sr;
    return null;
  }
  global.GP_KPI_FORMOS = { FORMOS: FORMOS, parink: parink };
})(typeof window !== "undefined" ? window : this);
