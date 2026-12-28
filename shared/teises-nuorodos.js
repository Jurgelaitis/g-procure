/* ============================================================================
 * G-Procure  shared/teises-nuorodos.js
 * ----------------------------------------------------------------------------
 * Teisės aktų nuorodos VISIEMS moduliams (window.GP_TEISE) - vienas tiesos šaltinis.
 *
 * KODĖL REGISTRAS ATSIRADO (2026-09-23). Išorinis PP-QUAL auditas parodė, kad
 * dauguma PĮ nuorodų moduliuose buvo klaidingos: „PĮ 47 str.“ kvalifikacijai (PĮ 47
 * str. - pirkimo skelbimo rengimas), „PĮ 30 str.“ principams (tai „Tiekėjai“),
 * „PĮ 33 str.“ techninei specifikacijai (tai interesų konfliktas), „PĮ 81 str.“ CPO
 * (tai inovacijų partnerystė). Numeriai kilo iš CLAUDE.md ir keliavo į modulius, iš
 * jų - į AI užklausas ir Word dokumentus. Metodikos „21.1.4 p. koeficientų 0,3 / 0,5
 * / 0,7“ nėra (16 p.: patirtis paprastai iki 0,7 vertės), o jos 8.6 p. modulis laikė
 * panaikintu, nors 2026-06-11 pakeitimas jį išdėstė iš naujo: kiekvienas ūkio
 * subjektas (išskyrus kvazisubtiekėjus) pildo ATSKIRĄ EBVPD.
 *
 * TAISYKLĖS
 *   - Kiekviena nuoroda čia perskaityta e-tar AKTUALIOJE redakcijoje (data - TIKRINTA, o vėliau
 *     įrašytų - jų laukas `tikrinta`; GP_TEISE.tikrinta(raktas)).
 *     Naują nuorodą dėk tik perskaitęs tą straipsnio dalį e-tar, ne iš atminties.
 *   - Moduliai straipsnių numerių patys NErašo: GP_TEISE.cit(raktas, rezimas).
 *     Pasikeitus įstatymui taisoma TIK čia.
 *   - Režimas kaip shared/thresholds.js: "PI" - perkantysis subjektas (PĮ; LITGRID,
 *     Amber Grid, Energy cells), "VPI" - perkančioji organizacija (VPĮ; EPSO-G).
 *     Jei sąvokai prašomo režimo nėra, cit() meta klaidą: geriau neveikiantis
 *     mygtukas, nei LITGRID dokumente atsiradęs VPĮ straipsnis (ar atvirkščiai).
 *   - PĮ 59 str. 1 d. pašalinimo pagrindams ir kvalifikacijai mutatis mutandis taiko
 *     VPĮ 46, 47, 50, 51 str. Todėl PĮ režime tokia nuoroda yra dviguba:
 *     „PĮ 59 str. 1 d. (taikant VPĮ 47 str. 1 d.)“ - pagrindas PĮ, turinys VPĮ.
 *     Laukas `per` - tas PĮ straipsnis, per kurį VPĮ norma taikoma.
 *
 * NAUDOJIMAS
 *   <script src="../shared/teises-nuorodos.js"></script>
 *   GP_TEISE.cit("kvalifikacija", "PI")        -> "PĮ 59 str. 1 d. (taikant VPĮ 47 str. 1 d.)"
 *   GP_TEISE.cit("kvalifikacija", "PI", "en")  -> "PĮ Art. 59(1) (applying VPĮ Art. 47(1))"
 *   GP_TEISE.cit("kvalifikacija", "PI", "lt", { trumpai: true }) -> "PĮ 59 str. 1 d."
 *   GP_TEISE.cit("met_ebvpd")                  -> "Metodikos 8.6 p." (režimas nereikalingas)
 *   GP_TEISE.uzpildyk(document, "PI")          -> užpildo <span data-teise="raktas"></span>
 *   GP_TEISE.normos.patirtiesRiba.reiksme      -> 0.7 (Metodikos skaičiai - tik iš čia)
 *   GP_TEISE.vertesKategorija(v, {maza, tarptautine}) -> {kodas:"vidutine", raktas:"met_vidutine_verte"}
 *
 * Testai: shared/testai.html - registro formatas ir SARGAS: prijungtų modulių
 * failuose neturi likti straipsnių numerių, kurių šiame registre nėra.
 * ==========================================================================*/

;(function (global) {
  "use strict";

  var TIKRINTA = "2026-09-23";

  var AKTAI = {
    PI: {
      trumpai: "PĮ",
      pavadinimas: "Lietuvos Respublikos pirkimų, atliekamų vandentvarkos, energetikos, transporto ar pašto paslaugų srities perkančiųjų subjektų, įstatymas",
      /* Angliškas pavadinimas dokumentams anglų kalba (naudotojo sprendimas 2026-11-13: angliškame vertinimo metodikos priede - pilnas
         įstatymo pavadinimas, ne santrumpa). Oficialaus PĮ vertimo nėra - pavadinimas toks pat kaip G-Procure LT / EN sutarčių tekste. */
      en: "Law on Procurement by Contracting Entities in the Water, Energy, Transport or Postal Services Sectors of the Republic of Lithuania",
      direktyva: "2014/25/ES",
      url: "https://www.e-tar.lt/portal/lt/legalAct/9116a35030a011e78397ae072f58c508/asr"
    },
    VPI: {
      trumpai: "VPĮ",
      pavadinimas: "Lietuvos Respublikos viešųjų pirkimų įstatymas",
      en: "Law on Public Procurement of the Republic of Lithuania",   // kaip LITGRID dvikalbėse pirkimo sąlygose
      direktyva: "2014/24/ES",
      url: "https://www.e-tar.lt/portal/lt/legalAct/TAR.C54AFFAA7622/asr"
    },
    MET: {
      trumpai: "Metodika",
      pavadinimas: "Tiekėjo kvalifikacijos reikalavimų nustatymo metodika",
      patvirtinta: "VPT direktoriaus 2017-06-29 įsakymas Nr. 1S-105",
      patvirtintaEn: "PPO Director's Order No 1S-105 of 29 June 2017",
      // 1S-82 pakeitė 8.6, 8.8, 16.1, 16.2 ir 16.3 p.; iki 2026-07-01 pradėtos
      // procedūros tęsiamos pagal ankstesnę redakciją (įsakymo 2.2 p.).
      redakcija: "2026-06-11 įsakymo Nr. 1S-82 redakcija, galioja nuo 2026-07-01",
      redakcijaEn: "as amended by Order No 1S-82 of 11 June 2026, in force from 1 July 2026",
      url: "https://www.e-tar.lt/portal/lt/legalAct/674ebaf05d7111e79198ffdb108a3753/asr"
    },
    ZALIEJI: {
      trumpai: "Žaliųjų pirkimų tvarkos aprašas",
      pavadinimas: "Aplinkos apsaugos kriterijų taikymo, vykdant žaliuosius pirkimus, tvarkos aprašas",
      patvirtinta: "aplinkos ministro 2011-06-28 įsakymas Nr. D1-508 (2022-12-13 įsakymo Nr. D1-401 redakcija, su 2024-01-16 Nr. D1-17, 2024-10-29 Nr. D1-367, 2025-01-30 Nr. D1-11 ir 2026-02-12 Nr. D1-20 pakeitimais)",
      // Aprašo 1 p.: taiko ir VPĮ perkančiosios organizacijos, ir PĮ perkantieji subjektai.
      url: "https://www.e-tar.lt/portal/lt/legalAct/TAR.4B60A8C9678B/asr"
    },
    // Žaliųjų pirkimų pareiga ir jos išimtys (2026-12-21, naudoja shared/zalieji.js)
    ZALTIKSLAI: {
      trumpai: "Vyriausybės nutarimas Nr. 1133",
      pavadinimas: "Lietuvos Respublikos Vyriausybės 2010 m. liepos 21 d. nutarimas Nr. 1133 „Dėl žaliųjų pirkimų tikslų nustatymo ir įgyvendinimo“",
      redakcija: "suvestinė redakcija nuo 2024-01-27",
      url: "https://www.e-tar.lt/portal/lt/legalAct/TAR.7BD90628EAE1/asr"
    },
    // Prekės, kurioms taikomi energijos vartojimo efektyvumo reikalavimai (2026-12-21, naudoja shared/zalieji.js)
    ENEFEKT: {
      trumpai: "Energijos efektyvumo reikalavimų tvarkos aprašas",
      pavadinimas: "Prekėms, išskyrus kelių transporto priemones, paslaugoms, darbams ir pastatams, įsigyjamiems viešųjų pirkimų, perkančiųjų subjektų atliekamų pirkimų ir koncesijų suteikimo procedūrų metu, keliamų energijos vartojimo efektyvumo rodiklių ir (ar) taikytinų reikalavimų (kriterijų) ir jų taikymo tvarkos aprašas",
      patvirtinta: "energetikos ministro 2015-06-18 įsakymas Nr. 1-154 (2026-05-08 įsakymo Nr. 1-117 redakcija, galioja nuo 2026-05-11)",
      url: "https://www.e-tar.lt/portal/lt/legalAct/7a673940158f11e58569be21ff080a8c/asr"
    },
    // VPĮ „centrinės valdžios institucija“ - į šį sąrašą įrašyta perkančioji organizacija (N.centrines_valdzios).
    // Perskaityta e-tar 2026-09-27: ministerijos, įstaigos prie jų, Seimui ir Vyriausybei atskaitingos institucijos,
    // teismai, kariuomenė ir kt.; UAB EPSO-G, LITGRID AB, AB Amber Grid ir UAB Energy cells jame nėra.
    CVA: {
      trumpai: "Centrinės valdžios institucijų sąrašas",
      pavadinimas: "Centrinių valstybinio administravimo subjektų sistemai priklausančių perkančiųjų organizacijų sąrašas",
      patvirtinta: "ekonomikos ir inovacijų ministro 2003-02-21 įsakymas Nr. 4-72",
      patvirtintaEn: "Order No 4-72 of the Minister of the Economy and Innovation of 21 February 2003",
      redakcija: "suvestinė redakcija nuo 2024-02-07",
      url: "https://www.e-tar.lt/portal/lt/legalAct/TAR.FC53446C3698/asr"
    },
    // Civilinis kodeksas - terminų skaičiavimas (1.121 str., perskaityta e-tar 2026-10-25; PĮ savos terminų pabaigos taisyklės neturi)
    CK: {
      trumpai: "CK",
      pavadinimas: "Lietuvos Respublikos civilinis kodeksas",
      url: "https://www.e-tar.lt/portal/lt/legalAct/TAR.8A39C83848CB/asr"
    },
    // Sandorių atitikties nacionalinio saugumo interesams patikra (13 str.) - į jos 4 d. 1 p. kriterijus nurodo PĮ 50 str. 8 d. ir
    // VPĮ 37 str. 8 d. (perskaityta e-tar 2026-10-21).
    NSOAI: {
      trumpai: "Nacionaliniam saugumui užtikrinti svarbių objektų apsaugos įstatymas",
      pavadinimas: "Lietuvos Respublikos nacionaliniam saugumui užtikrinti svarbių objektų apsaugos įstatymas",
      url: "https://www.e-tar.lt/portal/lt/legalAct/TAR.57E0E8B29108/asr"
    },
    // Kainodaros taisyklių nustatymo metodika (perskaityta e-tar 2026-10-27, PP-market-KPI): ją taiko ir perkančiosios
    // organizacijos, ir perkantieji subjektai (1 p.; mažos vertės pirkime - rekomenduojama), priimta pagal VPĮ ir PĮ.
    KTM: {
      trumpai: "Kainodaros taisyklių nustatymo metodika",
      pavadinimas: "Kainodaros taisyklių nustatymo metodika",
      patvirtinta: "VPT direktoriaus 2017-06-28 įsakymas Nr. 1S-95 (2019-01-24 įsakymo Nr. 1S-13 redakcija)",
      patvirtintaEn: "PPO Director's Order No 1S-95 of 28 June 2017 (as worded by Order No 1S-13 of 24 January 2019)",
      redakcija: "suvestinė redakcija nuo 2022-12-31",
      url: "https://www.e-tar.lt/portal/lt/legalAct/04cbd4205bd811e79198ffdb108a3753/asr"
    },
    // Numatomos pirkimo vertės skaičiavimo metodika (perskaityta e-tar 2026-11-07, PP-plan pertvarka): ją taiko ir perkančiosios
    // organizacijos, ir perkantieji subjektai (1 p.); PĮ 13 str. 5 d. ir VPĮ 5 str. - vertė apskaičiuojama pagal VPT metodiką.
    VVM: {
      trumpai: "Vertės skaičiavimo metodika",
      pavadinimas: "Numatomos viešojo pirkimo ir pirkimo vertės skaičiavimo metodika",
      patvirtinta: "VPT direktoriaus 2017-06-27 įsakymas Nr. 1S-94 (2019-01-24 įsakymo Nr. 1S-14 redakcija)",
      patvirtintaEn: "PPO Director's Order No 1S-94 of 27 June 2017 (as worded by Order No 1S-14 of 24 January 2019)",
      redakcija: "suvestinė redakcija nuo 2024-05-01 (pakeista 2023-12-21 Nr. 1S-176 ir 2024-04-26 Nr. 1S-56)",
      url: "https://www.e-tar.lt/portal/lt/legalAct/b73b69f05bd711e79198ffdb108a3753/asr"
    },
    // Mokėjimo laikotarpiai sutartyse (perskaityta e-tar 2026-12-19): „viešasis subjektas“ šiame įstatyme - perkančioji organizacija pagal VPĮ (2 str. 7 d.)
    MVPI: {
      trumpai: "Mokėjimų vėlavimo prevencijos įstatymas",
      pavadinimas: "Lietuvos Respublikos mokėjimų, atliekamų pagal komercines sutartis, vėlavimo prevencijos įstatymas",
      redakcija: "suvestinė redakcija nuo 2017-07-01",
      url: "https://www.e-tar.lt/portal/lt/legalAct/TAR.3DCC460F8996/asr"
    },
    // VPT prevencinė pirkimo dokumentų peržiūra (perskaityta e-tar 2026-12-19; taikoma nuo 2026-12-04)
    VPTP: {
      trumpai: "VPT prevencijos tvarkos aprašas",
      pavadinimas: "Pirkimų ir koncesijų vykdymą reglamentuojančių teisės aktų pažeidimų prevencijos atlikimo tvarkos aprašas",
      patvirtinta: "VPT direktoriaus 2026-12-03 įsakymas Nr. 1S-151",
      url: "https://www.e-tar.lt/portal/lt/legalAct/fe59abf1ef1411f1a00ce3714d8fe201/asr"
    },
    /* ES aktai, tiesiogiai taikomi ir perkančiosioms organizacijoms, ir perkantiesiems subjektams (2026-11-19, NZIA 25 str. ir kibernetinio
       saugumo reikalavimai - shared/nzia.js, shared/kibernetinis-saugumas.js). Perskaityta lietuviškai ES leidinių biuro saugykloje
       (publications.europa.eu/resource/celex/<CELEX>), konsoliduota redakcija, kur ji yra. `es` - nuorodos forma „Reglamento (ES) ... N str.“. */
    NZIA: {
      es: "Reglamento (ES) 2024/1735", esEn: "Regulation (EU) 2024/1735",
      trumpai: "Poveikio klimatui neutralizavimo pramonės aktas",
      pavadinimas: "2024 m. birželio 13 d. Europos Parlamento ir Tarybos reglamentas (ES) 2024/1735 dėl priemonių sistemos Europos nulinio balanso technologijų gamybos ekosistemai stiprinti sukūrimo (Poveikio klimatui neutralizavimo pramonės aktas)",
      redakcija: "konsoliduota redakcija 2025-08-17 (priedas - Komisijos deleguotojo reglamento (ES) 2025/1463 redakcija)",
      celex: "02024R1735-20250817",
      url: "https://eur-lex.europa.eu/legal-content/LT/TXT/?uri=CELEX:02024R1735-20250817"
    },
    NZIA_IR: {
      es: "Įgyvendinimo reglamento (ES) 2026/718", esEn: "Implementing Regulation (EU) 2026/718",
      trumpai: "Įgyvendinimo reglamentas (ES) 2026/718",
      pavadinimas: "2026 m. kovo 20 d. Komisijos įgyvendinimo reglamentas (ES) 2026/718 (minimalieji aplinkos tvarumo reikalavimai, nurodyti Reglamento (ES) 2024/1735 25 straipsnio 1 dalyje)",
      celex: "32026R0718",
      url: "https://eur-lex.europa.eu/legal-content/LT/TXT/?uri=CELEX:32026R0718"
    },
    NZIA_KOM: {
      es: "Komisijos komunikato C/2025/3236", esEn: "Commission Communication C/2025/3236",
      trumpai: "Komisijos komunikatas dėl priklausomybės (C/2025/3236)",
      pavadinimas: "Komisijos komunikatas, kuriuo pateikiama atnaujinta informacija, kad būtų galima nustatyti į Europos Sąjungą tiekiamų galutinių produktų ir jų pagrindinių specifinių komponentų iš skirtingų trečiųjų valstybių dalis pagal Reglamentą (ES) 2024/1735 (C/2025/3236)",
      celex: "52025XC03236",
      url: "https://eur-lex.europa.eu/legal-content/LT/TXT/?uri=CELEX:52025XC03236"
    },
    NZIA_GAIRES: {
      es: "Komisijos gairių C/2026/4623", esEn: "Commission Guidance C/2026/4623",
      trumpai: "Komisijos gairės dėl 25 straipsnio taikymo (C/2026/4623)",
      pavadinimas: "Komisijos komunikatas „Gairės Europos Parlamento ir Tarybos reglamento (ES) 2024/1735 ... 25 straipsnio taikymo“ (C/2026/4623; teisiškai neprivalomos)",
      celex: "52026XC04623",
      url: "https://eur-lex.europa.eu/legal-content/LT/TXT/?uri=CELEX:52026XC04623"
    },
    NCCS: {
      es: "Deleguotojo reglamento (ES) 2024/1366", esEn: "Delegated Regulation (EU) 2024/1366",
      trumpai: "Tinklo kodeksas dėl kibernetinio saugumo",
      pavadinimas: "2024 m. kovo 11 d. Komisijos deleguotasis reglamentas (ES) 2024/1366, kuriuo Europos Parlamento ir Tarybos reglamentas (ES) 2019/943 papildomas nustatant tinklo kodeksą dėl tarpvalstybinių elektros energijos srautų kibernetinio saugumo aspektų sektorinių taisyklių",
      redakcija: "konsoliduota redakcija 2025-09-14",
      celex: "02024R1366-20250914",
      url: "https://eur-lex.europa.eu/legal-content/LT/TXT/?uri=CELEX:02024R1366-20250914"
    },
    CRA: {
      es: "Reglamento (ES) 2024/2847", esEn: "Regulation (EU) 2024/2847",
      trumpai: "Kibernetinio atsparumo aktas",
      pavadinimas: "2024 m. spalio 23 d. Europos Parlamento ir Tarybos reglamentas (ES) 2024/2847 dėl horizontaliųjų kibernetinio saugumo reikalavimų, keliamų produktams su skaitmeniniais elementais (Kibernetinio atsparumo aktas)",
      celex: "32024R2847",
      url: "https://eur-lex.europa.eu/legal-content/LT/TXT/?uri=CELEX:32024R2847"
    },
    // Kibernetinio saugumo įstatymas (2024 m. nauja redakcija; perskaityta e-tar 2026-11-19) ir jį įgyvendinantis Vyriausybės aprašas
    KSI: {
      trumpai: "Kibernetinio saugumo įstatymas",
      pavadinimas: "Lietuvos Respublikos kibernetinio saugumo įstatymas",
      url: "https://www.e-tar.lt/portal/lt/legalAct/5468a25089ef11e4a98a9f2247652cf4/asr"
    },
    KSA: {
      trumpai: "Kibernetinio saugumo reikalavimų aprašas",
      pavadinimas: "Kibernetinio saugumo reikalavimų aprašas",
      patvirtinta: "Vyriausybės 2018-08-13 nutarimas Nr. 818 „Dėl Lietuvos Respublikos kibernetinio saugumo įstatymo įgyvendinimo“ (suvestinė redakcija)",
      patvirtintaEn: "Government Resolution No 818 of 13 August 2018",
      url: "https://www.e-tar.lt/portal/lt/legalAct/aea15050a53411e8acb39f2e6db7935b/asr"
    }
  };

  /* Nuoroda: { a: aktas, s: straipsnis, d: dalis, p: punktas, per: PĮ nuoroda }.
     Metodikai p - punktas ("8.6"). `bendra` - ta pati abiem režimams.
     `apie` - ką ta vieta iš tikrųjų sako (patikrinta tekste, ne pavadinime).  */
  var PI59 = { a: "PI", s: 59, d: 1 };
  var N = {
    // ---- Principai ir tikslai (PĮ 29 str. / VPĮ 17 str.)
    principai: { apie: "lygiateisiškumo, nediskriminavimo, abipusio pripažinimo, proporcingumo ir skaidrumo principai",
      PI: { a: "PI", s: 29, d: 1 }, VPI: { a: "VPI", s: 17, d: 1 } },
    konkurencija: { apie: "planuojant ir rengiantis pirkimui negalima siekti išvengti įstatymo tvarkos ar dirbtinai sumažinti konkurencijos",
      PI: { a: "PI", s: 29, d: 3 }, VPI: { a: "VPI", s: 17, d: 3 } },
    isipareigojimai: { apie: "vykdant sutartis laikomasi aplinkos apsaugos, socialinės ir darbo teisės įpareigojimų",
      PI: { a: "PI", s: 29, d: 2, p: 2 }, VPI: { a: "VPI", s: 17, d: 2, p: 2 } },
    aplinka: { apie: "siekti kuo mažesnės neigiamos įtakos klimato kaitai ir aplinkai",
      PI: { a: "PI", s: 29, d: 2, p: 4 }, VPI: { a: "VPI", s: 17, d: 2, p: 4 } },

    // ---- Kvalifikacija (VPĮ 47 str.; PĮ subjektams - per PĮ 59 str. 1 d.)
    pasalinimas_ir_kvalifikacija: { apie: "pašalinimo pagrindai ir kvalifikacijos reikalavimai nustatomi mutatis mutandis taikant VPĮ 46, 47, 50 ir 51 straipsnius; perkančiųjų subjektų, kurie nėra perkančiosios organizacijos, pirkimuose VPĮ 46 str. 1, 3 ir 4 dalių sąlygos neprivalomos",
      PI: PI59, VPI: { a: "VPI", s: 45, d: 1, apie: "laimėjusiu nustatomas tik tiekėjo, kuris nėra pašalintas pagal 46 straipsnį ir atitinka kvalifikacijos reikalavimus pagal 47 straipsnį, pasiūlymas (1 dalies 2 ir 3 punktai)" } },
    kvalifikacija: { apie: "būtini kvalifikacijos reikalavimai: negali dirbtinai riboti konkurencijos, turi būti proporcingi, susiję su pirkimo objektu, tikslūs ir aiškūs",
      PI: { a: "VPI", s: 47, d: 1, per: PI59 }, VPI: { a: "VPI", s: 47, d: 1 } },
    metodika: { apie: "kvalifikacijos reikalavimai nustatomi pagal VPT patvirtintą Metodiką",
      PI: { a: "VPI", s: 47, d: 7, per: PI59 }, VPI: { a: "VPI", s: 47, d: 7 } },
    apyvarta: { apie: "reikalaujamos metinės veiklos pajamos ne daugiau kaip 2 kartus didesnės už numatomą pirkimo vertę, išskyrus pagrįstus atvejus",
      PI: { a: "VPI", s: 47, d: 3, p: 1, per: PI59 }, VPI: { a: "VPI", s: 47, d: 3, p: 1 } },
    kvalifikacija_dalims: { apie: "skaidant pirkimą į dalis, reikalavimai nustatomi kiekvienai daliai atskirai",
      PI: { a: "VPI", s: 47, d: 4, per: PI59 }, VPI: { a: "VPI", s: 47, d: 4 } },
    nacsaugumas: { apie: "kai objektas patenka į VPĮ 92 str. 13 d. BVPŽ sąrašą, tiekėjai, jų subtiekėjai ir subjektai, kurių pajėgumais remiamasi (ar juos kontroliuojantys asmenys), negali būti registruoti 92 str. 14 d. sąrašo valstybėse; taikoma gynybos ir strategiškai svarbių sektorių subjektams, Saugiojo tinklo naudotojams ir esminiams subjektams",
      PI: { a: "VPI", s: 47, d: 9, per: PI59 }, VPI: { a: "VPI", s: 47, d: 9 } },
    nacsaugumo_sarasas: { apie: "BVPŽ kodų sąrašas, kuriam taikomi nacionalinio saugumo reikalavimai (į jį nurodo ir PĮ 50 str. 9 d.)",
      bendra: { a: "VPI", s: 92, d: 13 } },
    finansinis_santykis: { apie: "galima atsižvelgti į finansinį santykį (turto ir įsipareigojimų), jei nurodyti skaidrūs, objektyvūs ir nediskriminaciniai vertinimo kriterijai",
      PI: { a: "VPI", s: 47, d: 3, p: 2, per: PI59 }, VPI: { a: "VPI", s: 47, d: 3, p: 2 } },
    draudimas: { apie: "galima reikalauti atitinkamo lygio profesinės civilinės atsakomybės draudimo",
      PI: { a: "VPI", s: 47, d: 3, p: 3, per: PI59 }, VPI: { a: "VPI", s: 47, d: 3, p: 3 } },
    pasalinimas_nemokumas: { apie: "nemokumas, restruktūrizavimo ar bankroto byla, likvidavimas ir pan. - pašalinimo pagrindas (ne kvalifikacijos reikalavimas); tiekėjas nešalinamas, jei pagrįstai įrodo, kad sutartį įvykdys",
      PI: { a: "VPI", s: 46, d: 6, p: 2, per: PI59 }, VPI: { a: "VPI", s: 46, d: 6, p: 2 } },
    vadybos_standartai: { apie: "nepriklausomos įstaigos sertifikatas dėl kokybės vadybos sistemos (Europos standartų serijos) ar aplinkos apsaugos vadybos sistemos (EMAS ar kita); lygiaverčiai sertifikatai pripažįstami",
      PI: { a: "PI", s: 60 }, VPI: { a: "VPI", s: 48 } },

    // Rėmimasis kitų ūkio subjektų pajėgumais (PĮ 62 str., perskaityta e-tar 2026-10-25; PP-salygos ūkio subjektų forma ir DPS 8.4 p.)
    remimasis_pajegumais: { tikrinta: "2026-10-25", apie: "tiekėjas gali remtis kitų ūkio subjektų pajėgumais, kad atitiktų specialaus leidimo ar narystės, finansinio ir ekonominio ar techninio ir profesinio pajėgumo (kvalifikacijos) reikalavimus",
      PI: { a: "PI", s: 62, d: 1 } },
    remimosi_subjektu_patikra: { tikrinta: "2026-10-25", apie: "perkantysis subjektas patikrina, ar ūkio subjektai, kurių pajėgumais remiamasi, tenkina jiems keliamus kvalifikacijos reikalavimus ir ar nėra jų pašalinimo pagrindų; netenkinantį - reikalauja pakeisti",
      PI: { a: "PI", s: 62, d: 4 } },

    // ---- Vidaus sandoriai ir pirkimai iš susijusių įmonių (PP-plan; PĮ 19, 19¹ str., VPĮ 10 str. perskaityti e-tar 2026-12-02).
    // Nuo 2027-01-01 PĮ 19 ir VPĮ 10 str. - nauja redakcija (XV-1132, XV-1131; dalių numeriai kiti), todėl cituojamas visas straipsnis, kurio
    // numeris nesikeičia; 1 dalis nepakito. PĮ 19¹ str. nesikeičia.
    vidaus_sandoriai: { tikrinta: "2026-12-02", apie: "įstatymo reikalavimai netaikomi vidaus sandoriams su kontroliuojama perkančiąja organizacija (PĮ - ir perkančiuoju subjektu), kai tenkinamos visos sąlygos: kontrolė kaip savo padalinio, daugiau kaip 80 procentų vidutinių pajamų iš sutarčių - iš kontroliuojančios, nėra tiesioginio privataus kapitalo",
      PI: { a: "PI", s: 19, d: 1 }, VPI: { a: "VPI", s: 10, d: 1 } },
    vidaus_sandoriai_salygos: { tikrinta: "2026-12-28", apie: "vidaus sandoris - tik išimtiniu atveju (procedūroms, pradedamoms nuo 2027-01-01), kai yra bent viena iš sąlygų: 1) po rinkos konsultacijos, pirkimo procedūros arba konkrečiais duomenimis pagrįstos analizės priimtas motyvuotas sprendimas, kad viešojo pirkimo būdu negalima tinkamai užtikrinti paslaugos nepertraukiamumo, geros kokybės ir prieinamumo; 2) savivaldybė įstatymo nustatytu atveju parenka viešosios paslaugos teikėją (taip pat motyvuotu sprendimu); 3) vidaus administravimui reikalingas paslaugas įsigyja valstybės įmonė arba bendrovė, kurioje valstybės akcijos suteikia daugiau kaip 1/2 balsų. Analizė ir motyvuotas sprendimas rengiami pagal Vyriausybės patvirtintą metodiką",
      PI: { a: "PI", s: 19 }, VPI: { a: "VPI", s: 10 } },
    vidaus_sandoriai_prieziura: { tikrinta: "2026-12-02", apie: "planuojami vidaus sandoriai nurodomi metiniame pirkimų plane, sutartis ir jos pakeitimai skelbiami CVP IS per 15 dienų (ne vėliau kaip iki pirmojo mokėjimo), ataskaita VPT - per 30 dienų nuo kalendorinių metų pabaigos",
      PI: { a: "PI", s: 19 }, VPI: { a: "VPI", s: 10 } },
    susijusi_imone: { tikrinta: "2026-12-02", apie: "įstatymo reikalavimai netaikomi, kai perkantysis subjektas vidaus administravimui perka iš susijusios įmonės, turinčios perkančiojo subjekto ar perkančiosios organizacijos statusą, ir per paskutinius 3 metus bent 80 procentų jos vidutinių pardavimo pajamų iš tos rūšies paslaugų, prekių ar darbų gauta iš perkančiojo subjekto ar kitų su ja susijusių įmonių",
      PI: { a: "PI", s: "19¹", d: 1 } },
    susijusi_imone_prieziura: { tikrinta: "2026-12-02", apie: "planuojami pirkimai iš susijusių įmonių nurodomi metiniame pirkimų plane, sutartis ir jos pakeitimai skelbiami CVP IS per 15 dienų (ne vėliau kaip iki pirmojo mokėjimo), ataskaita VPT - per 30 dienų nuo kalendorinių metų pabaigos",
      PI: { a: "PI", s: "19¹", d: 6 } },

    // ---- Pirkimo dokumentai ir techninė specifikacija (PĮ)
    // VPĮ 35 str. 4 d. ir 2 d. 8 p. perskaityti e-tar 2026-10-27 (PP-ts T1).
    dokumentu_aiskumas: { apie: "pirkimo dokumentai turi būti tikslūs, aiškūs, be dviprasmybių",
      PI: { a: "PI", s: 48, d: 4 }, VPI: { a: "VPI", s: 35, d: 4 } },
    kiekis: { apie: "pirkimo dokumentuose nurodomas objekto pavadinimas, kiekis (apimtis) ir terminai",
      PI: { a: "PI", s: 48, d: 2, p: 8 }, VPI: { a: "VPI", s: 35, d: 2, p: 8 } },
    // VPĮ - 2026-10-03 (centralizuotas LITGRID AB ir UAB „EPSO-G“ pirkimas, PP-salygos); PĮ dalis tą pačią dieną perskaityta iš naujo.
    cpo_argumentai: { tikrinta: "2026-10-03", apie: "pirkimo dokumentuose nurodomi sprendimo nepirkti per CPO argumentai",
      PI: { a: "PI", s: 48, d: 2, p: 34 }, VPI: { a: "VPI", s: 35, d: 2, p: 34 } },
    // VPĮ 37 str. (techninė specifikacija) perskaitytas e-tar 2026-10-27 (PP-ts T1 - ir UAB EPSO-G pagal VPĮ): dalys sutampa su PĮ 50 str.
    ts: { apie: "techninė specifikacija",
      PI: { a: "PI", s: 50 }, VPI: { a: "VPI", s: 37 } },
    ts_proporcingumas: { apie: "ypatybės turi būti susijusios su pirkimo objektu ir proporcingos jo vertei ir tikslams",
      PI: { a: "PI", s: 50, d: 1 }, VPI: { a: "VPI", s: 37, d: 1 } },
    ts_konkurencija: { apie: "techninė specifikacija turi užtikrinti konkurenciją ir nediskriminuoti tiekėjų",
      PI: { a: "PI", s: 50, d: 3 }, VPI: { a: "VPI", s: 37, d: 3 } },
    ts_funkciniai: { apie: "funkciniai reikalavimai turi būti tikslūs, kad tiekėjai galėtų parengti pasiūlymus",
      PI: { a: "PI", s: 50, d: 4, p: 1 }, VPI: { a: "VPI", s: 37, d: 4, p: 1 } },
    // 2026-12-03 (PP-ts specifikacijos būdas) - PĮ 50 str. ir VPĮ 37 str. 4 ir 7 d. perskaitytos e-tar, sutampa
    ts_budai: { tikrinta: "2026-12-03", apie: "techninė specifikacija rengiama apibūdinant norimą rezultatą ar funkcinius reikalavimus, nurodant standartą ar technines specifikacijas arba derinant šiuos būdus",
      PI: { a: "PI", s: 50, d: 4 }, VPI: { a: "VPI", s: 37, d: 4 } },
    ts_rezultato_atitiktis: { tikrinta: "2026-12-03", apie: "nurodžius norimą rezultatą ar funkcinius reikalavimus negalima atmesti pasiūlymo dėl to, kad jis atitinka standartą ar technines specifikacijas, jeigu jose tie reikalavimai nurodyti ir dalyvis įrodo, kad jo prekės, paslaugos ar darbai rezultatą ar reikalavimus atitinka",
      PI: { a: "PI", s: 50, d: 7 }, VPI: { a: "VPI", s: 37, d: 7 } },
    ts_standartai: { apie: "kiekviena nuoroda į standartą pateikiama su žodžiais „arba lygiavertis“",
      PI: { a: "PI", s: 50, d: 4, p: 2 }, VPI: { a: "VPI", s: 37, d: 4, p: 2 } },
    ts_zenklas: { apie: "negalima nurodyti modelio, šaltinio, prekės ženklo, patento, kilmės; išimtis - kai kitaip tiksliai apibūdinti neįmanoma, tada su žodžiais „arba lygiavertis“",
      PI: { a: "PI", s: 50, d: 5 }, VPI: { a: "VPI", s: 37, d: 5 } },
    // 2026-10-21 - perskaityta iš naujo ir papildyta VPĮ (centralizuotiems pirkimams) ir 9 d. (BVPŽ sąrašas) - PP-salygos 1 žingsnio klausimui
    ts_nacsaugumas: { tikrinta: "2026-10-21", apie: "techninėje specifikacijoje reikalaujama, kad prekės, paslaugos ar darbai nekeltų grėsmės nacionaliniam saugumui; subjektas, veikiantis nacionaliniam saugumui užtikrinti strategiškai svarbaus ūkio sektoriaus srityje ar esminis subjektas, šį reikalavimą kelia, kai sandorio pagrindu susidarytų Nacionaliniam saugumui užtikrinti svarbių objektų apsaugos įstatymo 13 str. 4 d. 1 p. nurodytos aplinkybės",
      PI: { a: "PI", s: 50, d: 8 }, VPI: { a: "VPI", s: 37, d: 8 } },
    nacsaugumo_bvpz: { tikrinta: "2026-10-21", apie: "subjektas gynybos ar nacionaliniam saugumui užtikrinti strategiškai svarbaus ūkio sektoriaus srityje, Saugiojo tinklo naudotojas ar esminis subjektas, pirkdamas prekes ar paslaugas, kurių BVPŽ kodai yra VPĮ 92 str. 13 d. sąraše, laiko, kad jos kelia grėsmę nacionaliniam saugumui, kai prekių gamintojas ar jį kontroliuojantis asmuo registruotas 92 str. 14 d. sąraše nurodytose valstybėse ar teritorijose arba paslaugos būtų teikiamos iš jų",
      PI: { a: "PI", s: 50, d: 9 }, VPI: { a: "VPI", s: 37, d: 9 } },
    sandorio_patikros_kriterijai: { tikrinta: "2026-10-21", apie: "sandorio patikros kriterijai: sandorio šaliai suteikiama teisė aptarnauti, gauti prieigą ar kitaip susipažinti su esminio subjekto ar įmonės reikšmingomis ryšių ir informacinėmis sistemomis, jų technologijomis, duomenų bazėmis ar duomenimis; teisė dalyvauti įgyvendinant ypatingos valstybinės svarbos ar valstybei svarbų projektą; teisė eksploatuoti ar valdyti nacionaliniam saugumui užtikrinti svarbius įrenginius ir turtą arba atlikti kitus reikšmingus veiksmus, galinčius turėti jiems įtakos",
      bendra: { a: "NSOAI", s: 13, d: 4, p: 1 } },

    // ---- Planavimas, vertė, dalys (PĮ)
    // 2026-10-15 (PP-ts rinkos konsultacija): 39 str. perskaitytas e-tar visas - 1 d. 1 p. (konsultacijos ir kada privalomos),
    // 3 d. (priemonės, kad padėjęs pasirengti nepažeistų konkurencijos) ir 4 d. (atmetimas tik be pagrindimo); 5 d. neteko galios 2022-04-01
    // VPĮ 27 str. 1 d. 1 p., 3 ir 4 d. (rinkos konsultacijos), 28 str. (dalys), 5 str. (vertė) - perskaityta e-tar 2026-10-27 (PP-ts T1);
    // „apie“ - be „perkantysis subjektas“, kad tiktų abiem įstatymams
    rinkos_konsultacijos: { tikrinta: "2026-10-15", apie: "rengiantis pirkimui galima konsultuotis su rinkos dalyviais; kvietimas ir susijusi informacija skelbiami CVP IS VPT nustatyta tvarka; skelbiamam pirkimui konsultacija privaloma, jeigu per paskutinius 12 mėnesių paskutiniame tokių pačių ar panašių prekių, paslaugų ar darbų skelbiamame pirkime negauta nė vienos arba gauta tik viena tinkama paraiška ar pasiūlymas",
      PI: { a: "PI", s: 39, d: 1, p: 1 }, VPI: { a: "VPI", s: 27, d: 1, p: 1 } },
    rinkos_konsultacijos_informacija: { tikrinta: "2026-10-15", apie: "kai kandidatas ar dalyvis padėjo pasirengti pirkimui, imamasi priemonių, kad nebūtų pažeista konkurencija: jų gauta informacija pateikiama kitiems kandidatams ir dalyviams ir skelbiama CVP IS, nustatomi pakankami pasiūlymų terminai",
      PI: { a: "PI", s: 39, d: 3 }, VPI: { a: "VPI", s: 27, d: 3 } },
    rinkos_konsultacijos_dalyvavimas: { tikrinta: "2026-10-15", apie: "padėjusio pasirengti pirkimui kandidato ar dalyvio paraiška ar pasiūlymas atmetamas tik jeigu jis raštu nepagrindžia, kad išankstinės konsultacijos negalėjo pažeisti konkurencijos",
      PI: { a: "PI", s: 39, d: 4 }, VPI: { a: "VPI", s: 27, d: 4 } },
    dalys: { apie: "pirkimo objekto skaidymas į dalis",
      PI: { a: "PI", s: 40 }, VPI: { a: "VPI", s: 28 } },
    verte: { apie: "numatomos pirkimo vertės skaičiavimas",
      PI: { a: "PI", s: 13 }, VPI: { a: "VPI", s: 5 } },

    // ---- Vertinimas
    vertinimas: { apie: "pasiūlymų vertinimas ir palyginimas",
      PI: { a: "PI", s: 64 }, VPI: { a: "VPI", s: 55 } },
    nmk: { apie: "neįprastai maža pasiūlyta kaina",
      PI: { a: "PI", s: 66 }, VPI: { a: "VPI", s: 57 } },
    // Pasiūlymų vertinimo straipsnio dalys (PP-cost-benefit skaičiuoklė; perskaityta e-tar 2026-10-26 - PĮ 64 ir VPĮ 55 str. dalys sutampa,
    // išskyrus 2 d. ribą: PĮ - 70, VPĮ - 50 proc.; iki tol skaičiuoklė abiem rodė 70 proc.)
    en_kriterijai: { tikrinta: "2026-10-26", apie: "ekonomiškai naudingiausias pasiūlymas išrenkamas pagal kainos ar sąnaudų ir kokybės santykį, sąnaudas (gyvavimo ciklo sąnaudų metodu) arba kainą",
      PI: { a: "PI", s: 64, d: 1 }, VPI: { a: "VPI", s: 55, d: 1 } },
    en_kokybes_santykis: { tikrinta: "2026-10-26", apie: "kainos ar sąnaudų ir kokybės santykis: vertinama kaina ar sąnaudos ir su pirkimo objektu susiję kriterijai - a) techniniai pranašumai, estetinės, funkcinės, socialinės, aplinkosauginės ir inovatyvios charakteristikos; b) paskirtų darbuotojų organizavimas, kvalifikacija ir patirtis, kai tai daro reikšmingą įtaką sutarties įvykdymo kokybei; c) garantinė priežiūra, techninė pagalba, pristatymo sąlygos",
      PI: { a: "PI", s: 64, d: 1, p: 1 }, VPI: { a: "VPI", s: 55, d: 1, p: 1 } },
    en_kaina: { tikrinta: "2026-10-26", apie: "ekonomiškai naudingiausias pasiūlymas išrenkamas pagal kainą",
      PI: { a: "PI", s: 64, d: 1, p: 3 }, VPI: { a: "VPI", s: 55, d: 1, p: 3 } },
    en_tik_kaina_riba: { tikrinta: "2026-10-26", apie: "pirkimų, kuriuose ekonomiškai naudingiausias pasiūlymas išrenkamas tik pagal kainą, vertė per kalendorinius metus negali sudaryti daugiau kaip 70 procentų (PĮ) arba 50 procentų (VPĮ) bendros pirkimų vertės, į kurią neįskaičiuojama mažos vertės pirkimų ir neskelbiamų derybų, atliktų nesilaikant derybų etapų, vertė",
      PI: { a: "PI", s: 64, d: 2 }, VPI: { a: "VPI", s: 55, d: 2 } },
    en_fiksuota_kaina: { tikrinta: "2026-10-26", apie: "vertinant pagal kainos ar sąnaudų ir kokybės santykį, pirkimo dokumentuose galima iš anksto nustatyti fiksuotą kainą ar sąnaudas - tiekėjai konkuruoja tik kokybės kriterijais",
      PI: { a: "PI", s: 64, d: 3 }, VPI: { a: "VPI", s: 55, d: 3 } },
    en_susije_su_objektu: { tikrinta: "2026-10-26", apie: "vertinimo kriterijai susiję su pirkimo objektu, jeigu susiję su perkamais darbais, prekėmis ar paslaugomis bet kokiu atžvilgiu ir bet kuriame jų gyvavimo ciklo etape",
      PI: { a: "PI", s: 64, d: 4 }, VPI: { a: "VPI", s: 55, d: 4 } },
    en_kriteriju_laisve: { tikrinta: "2026-10-26", apie: "vertinimo kriterijai neturi suteikti neribotos pasirinkimo laisvės, turi užtikrinti veiksmingą konkurenciją ir būti patikrinami",
      PI: { a: "PI", s: 64, d: 5 }, VPI: { a: "VPI", s: 55, d: 5 } },
    en_svoriai: { tikrinta: "2026-10-26", apie: "pirkimo dokumentuose nurodomas kiekvieno kriterijaus lyginamasis svoris (konkretus dydis arba intervalas), išskyrus vertinimą tik pagal kainą",
      PI: { a: "PI", s: 64, d: 6 }, VPI: { a: "VPI", s: 55, d: 6 } },
    en_techniniai_pirma: { tikrinta: "2026-10-26", apie: "kai vertinamos techninės charakteristikos nėra kiekybiškai vertinamos, pirmiausia įvertinami tik techniniai duomenys, dalyviams pranešama apie rezultatus ir tik tada atliekamas bendras vertinimas su kaina",
      PI: { a: "PI", s: 64, d: 7 }, VPI: { a: "VPI", s: 55, d: 7 } },
    en_eile: { tikrinta: "2026-10-26", apie: "nustatoma pasiūlymų eilė ekonominio naudingumo mažėjimo tvarka (išskyrus, kai kviečiamas ar pateikia, ar lieka vienas tiekėjas); vienodo naudingumo atveju pirmesnis - anksčiausiai pateikęs",
      PI: { a: "PI", s: 64, d: 8 }, VPI: { a: "VPI", s: 55, d: 8 } },
    gyvavimo_ciklas: { tikrinta: "2026-10-26", apie: "gyvavimo ciklo sąnaudos",
      PI: { a: "PI", s: 65 }, VPI: { a: "VPI", s: 56 } },
    // Gyvavimo ciklo sąnaudos ir išrinkimas pagal sąnaudas (PP-cost-benefit skaičiuoklė nuo 2026-11-12; PĮ 64 str. 1 d. 2 p. ir 65 str.,
    // VPĮ 55 str. 1 d. 2 p. ir 56 str. perskaityti e-tar 2026-11-12 - dalys sutampa)
    en_sanaudos: { tikrinta: "2026-11-12", apie: "ekonomiškai naudingiausias pasiūlymas išrenkamas pagal sąnaudas, kurios apskaičiuojamos pagal gyvavimo ciklo sąnaudų metodą",
      PI: { a: "PI", s: 64, d: 1, p: 2 }, VPI: { a: "VPI", s: 55, d: 1, p: 2 } },
    gcs_isoriniai: { tikrinta: "2026-11-12", apie: "gyvavimo ciklo sąnaudos gali apimti išlaidas, susijusias su išoriniais aplinkos veiksniais (pvz., šiltnamio efektą sukeliančių dujų išmetimu), jeigu įmanoma nustatyti ir patikrinti tokių išlaidų piniginę vertę",
      PI: { a: "PI", s: 65, d: 1, p: 2 }, VPI: { a: "VPI", s: 56, d: 1, p: 2 } },
    gcs_duomenys: { tikrinta: "2026-11-12", apie: "ketinant vertinti sąnaudas pagal gyvavimo ciklo sąnaudų metodą, pirkimo dokumentuose nurodoma, kokius duomenis pasiūlyme turi pateikti tiekėjas ir koks metodas bus taikomas vertinant gyvavimo ciklo sąnaudas pagal tiekėjo pateiktus duomenis",
      PI: { a: "PI", s: 65, d: 2 }, VPI: { a: "VPI", s: 56, d: 2 } },
    gcs_metodo_salygos: { tikrinta: "2026-11-12", apie: "metodas, pagal kurį vertinamos su išoriniais aplinkos veiksniais susijusios sąnaudos, turi būti pagrįstas objektyviai patikrinamais ir nediskriminaciniais kriterijais, informaciją apie jį turi galėti gauti visi suinteresuoti subjektai, o prašomus duomenis pareigingas tiekėjas turi gebėti pateikti įprastomis pastangomis",
      PI: { a: "PI", s: 65, d: 3 }, VPI: { a: "VPI", s: 56, d: 3 } },
    nd_be_etapu: { tikrinta: "2026-10-26", apie: "supaprastinto pirkimo ir socialinių bei kitų specialiųjų paslaugų tarptautinio pirkimo atvejais neskelbiamų derybų sutartis gali būti sudaroma nesilaikant derybų etapų ir kitų procedūrų bei sutarties turinio reikalavimų",
      PI: { a: "PI", s: 80, d: 2 }, VPI: { a: "VPI", s: 72, d: 3 } },

    // ---- Sutartis (PĮ)
    // VPĮ 89 str. 1 d. 1 p. - perskaityta e-tar 2026-10-27 (PP-ts T1)
    sutarties_keitimas: { apie: "pirkimo sutarties keitimas jos galiojimo laikotarpiu",
      PI: { a: "PI", s: 97 }, VPI: { a: "VPI", s: 89 } },
    perziuros_salygos: { apie: "keisti be naujos procedūros galima, kai pakeitimas iš anksto aiškiai, tiksliai ir nedviprasmiškai numatytas peržiūros sąlygose",
      PI: { a: "PI", s: 97, d: 1, p: 1 }, VPI: { a: "VPI", s: 89, d: 1, p: 1 } },
    /* Sutarties keitimas ir vykdymas (PP-sutartys, 2026-11-28): PĮ 97 str., 96 str. 2, 4 ir 5 d., 94 str. 9 d. ir 46 str. 4 d.
       perskaityti e-tar (aktuali suvestinė redakcija) 2026-11-28. VPĮ atitikmenys (UAB „EPSO-G“ - perkančioji organizacija): VPĮ 89 str., 88 str. 2, 4 ir 5 d.,
       86 str. 9 d. ir 33 str. 4 d. perskaityti e-tar (aktuali suvestinė redakcija) 2026-11-29 - sandara ta pati, kur skiriasi tekstas, įrašytas savas aprašas. */
    keitimas_papildomi: { tikrinta: "2026-11-28", apie: "iš to paties tiekėjo galima pirkti papildomų darbų, paslaugų ar prekių, neįtrauktų į pirminį pirkimą, kai tiekėjo pakeitimas negalimas dėl ekonominių ar techninių priežasčių ir sukeltų didelių nepatogumų ar nemažą išlaidų dubliavimą, o atskiro pakeitimo vertė neviršija 50 procentų pradinės sutarties vertės",
      PI: { a: "PI", s: 97, d: 1, p: 2 }, VPI: { a: "VPI", s: 89, d: 1, p: 2 } },
    keitimas_nenumatytos: { tikrinta: "2026-11-28", apie: "pakeitimo būtinybė atsirado dėl aplinkybių, kurių protingas ir apdairus perkantysis subjektas negalėjo numatyti, pakeitimu iš esmės nepakeičiamas sutarties pobūdis ir atskiro pakeitimo vertė neviršija 50 procentų pradinės sutarties vertės",
      PI: { a: "PI", s: 97, d: 1, p: 3 }, VPI: { a: "VPI", s: 89, d: 1, p: 3, apie: "pakeitimo poreikis atsirado dėl aplinkybių, kurių protinga ir apdairi perkančioji organizacija negalėjo numatyti, pakeitimas iš esmės nepakeičia sutarties pobūdžio ir atskiro pakeitimo vertė neviršija 50 procentų pradinės sutarties vertės" } },
    keitimas_salies: { tikrinta: "2026-11-29", apie: "sutarties šalis gali būti pakeičiama nauja šalimi įgyvendinant iš anksto nedviprasmiškai suformuluotą sutarties peržiūros sąlygą, kai dėl pradinio tiekėjo reorganizavimo, atskyrimo, restruktūrizavimo ar bankroto procedūros jo teises ir pareigas perima kitas tiekėjas, atitinkantis pirkimo dokumentuose nustatytus kvalifikacinius reikalavimus, arba kai perkantysis subjektas pats prisiima tiekėjo įsipareigojimus subtiekėjų atžvilgiu",
      PI: { a: "PI", s: 97, d: 1, p: 4 }, VPI: { a: "VPI", s: 89, d: 1, p: 4, apie: "sutarties šalis gali būti pakeičiama nauja šalimi įgyvendinant iš anksto nedviprasmiškai suformuluotą sutarties peržiūros sąlygą, kai dėl pradinio tiekėjo reorganizavimo, atskyrimo, restruktūrizavimo ar bankroto procedūros jo teises ir pareigas perima kitas tiekėjas, atitinkantis pirkimo dokumentuose nustatytus kvalifikacijos reikalavimus, arba kai perkančioji organizacija pati prisiima tiekėjo įsipareigojimus dėl subtiekėjų" } },
    /* PĮ 97 str. 1 d. 4 p. a-c papunkčiai (e-tar, aktuali redakcija, perskaityta 2026-11-29) - PP-sutartys pakeitimo rūšis „Tiekėjo pakeitimas“ */
    keitimas_salies_salyga: { tikrinta: "2026-11-29", apie: "sutarties šalis pakeičiama nauja šalimi įgyvendinant pirkimo dokumentuose iš anksto nedviprasmiškai, laikantis 97 straipsnio 1 dalies 1 punkte nustatytų reikalavimų, suformuluotą sutarties peržiūros sąlygą ar pasirinkimo galimybę",
      PI: { a: "PI", s: 97, d: 1, p: 4, pp: "a" }, VPI: { a: "VPI", s: 89, d: 1, p: 4, pp: "a", apie: "sutarties šalis pakeičiama nauja šalimi įgyvendinant pirkimo dokumentuose iš anksto nedviprasmiškai, laikantis 89 straipsnio 1 dalies 1 punkte nustatytų reikalavimų, suformuluotą sutarties peržiūros sąlygą ar pasirinkimo galimybę" } },
    keitimas_salies_perimimas: { tikrinta: "2026-11-29", apie: "dėl pradinio tiekėjo reorganizavimo, įskaitant jungimą ir skaidymą, atskyrimo, restruktūrizavimo ar bankroto procedūros pradinio tiekėjo teises ir pareigas visiškai arba iš dalies perima kitas tiekėjas, atitinkantis anksčiau pirkimo dokumentuose nustatytus kvalifikacinius reikalavimus; toks tiekėjo pakeitimas negali lemti kitų esminių sutarties pakeitimų ir taip negali būti siekiama išvengti įstatymo taikymo",
      PI: { a: "PI", s: 97, d: 1, p: 4, pp: "b" }, VPI: { a: "VPI", s: 89, d: 1, p: 4, pp: "b", apie: "dėl pradinio tiekėjo reorganizavimo, įskaitant jungimą ir skaidymą, atskyrimo, restruktūrizavimo ar bankroto procedūros pradinio tiekėjo teises ir pareigas visiškai arba iš dalies perima kitas tiekėjas, atitinkantis anksčiau pirkimo dokumentuose nustatytus kvalifikacijos reikalavimus; toks tiekėjo pakeitimas negali lemti kitų esminių sutarties pakeitimų ir taip negali būti siekiama išvengti įstatymo taikymo" } },
    keitimas_salies_subtiekejai: { tikrinta: "2026-11-29", apie: "perkantysis subjektas pats prisiima tiekėjo įsipareigojimus subtiekėjų atžvilgiu; toks sutarties pakeitimas galimas, jeigu pirkimo dokumentuose buvo nustatyta tiesioginio atsiskaitymo su subtiekėjais galimybė, kaip nustatyta 96 straipsnio 2 dalyje",
      PI: { a: "PI", s: 97, d: 1, p: 4, pp: "c" }, VPI: { a: "VPI", s: 89, d: 1, p: 4, pp: "c", apie: "pati perkančioji organizacija prisiima tiekėjo įsipareigojimus dėl subtiekėjų; toks sutarties pakeitimas galimas, jeigu pirkimo dokumentuose buvo nustatyta tiesioginio atsiskaitymo su subtiekėjais galimybė, kaip nustatyta 88 straipsnio 2 dalyje" } },
    keitimas_tiekejo_pakeitimas: { tikrinta: "2026-11-29", apie: "esminiu bet kuriuo atveju laikomas pakeitimas, kai tiekėją pakeičia naujas tiekėjas dėl kitų priežasčių, negu nurodyta įstatyme (97 straipsnio 1 dalies 4 punktas)",
      PI: { a: "PI", s: 97, d: 4, p: 4 }, VPI: { a: "VPI", s: 89, d: 4, p: 4, apie: "esminiu bet kuriuo atveju laikomas pakeitimas, kai tiekėją pakeičia naujas tiekėjas dėl kitų priežasčių, negu nurodyta įstatyme (89 straipsnio 1 dalies 4 punktas)" } },
    keitimas_neesminis: { tikrinta: "2026-11-28", apie: "sutartis gali būti keičiama neatliekant naujos pirkimo procedūros, kai pakeitimas, neatsižvelgiant į jo vertę, nėra esminis",
      PI: { a: "PI", s: 97, d: 1, p: 5 }, VPI: { a: "VPI", s: 89, d: 1, p: 5 } },
    keitimas_mazos_vertes: { tikrinta: "2026-11-28", apie: "sutartis gali būti keičiama netikrinant esminio pakeitimo požymių, kai bendra atskirų pakeitimų pagal šią dalį vertė neviršija tarptautinio pirkimo vertės ribų ir 10 procentų pradinės sutarties vertės prekių ar paslaugų pirkimo atveju arba 15 procentų - darbų pirkimo atveju, o pakeitimu iš esmės nepakeičiamas sutarties pobūdis",
      PI: { a: "PI", s: 97, d: 2 }, VPI: { a: "VPI", s: 89, d: 2 } },
    keitimas_perziureta_verte: { tikrinta: "2026-11-28", apie: "jeigu sutarties vertė buvo peržiūrėta pagal joje nurodytas kainų peržiūros sąlygas, vertės riboms taikyti atsižvelgiama į patikslintą sutarties vertę",
      PI: { a: "PI", s: 97, d: 3 }, VPI: { a: "VPI", s: 89, d: 3 } },
    keitimas_esminis: { tikrinta: "2026-11-28", apie: "pakeitimas laikomas esminiu, kai juo pakeičiamas sutarties bendrasis pobūdis; bet kuriuo atveju - kai nustatoma sąlyga, kuri pradiniame pirkime būtų leidusi priimti kitų dalyvių pasiūlymus ar sudominusi daugiau tiekėjų, kai ekonominė pusiausvyra pasikeičia tiekėjo naudai, kai labai padidėja sutarties apimtis arba kai tiekėją pakeičia naujas tiekėjas ne įstatyme nurodytais atvejais",
      PI: { a: "PI", s: 97, d: 4 }, VPI: { a: "VPI", s: 89, d: 4 } },
    keitimas_naujas_pirkimas: { tikrinta: "2026-11-28", apie: "jeigu sutarties pakeitimas atliekamas kitais atvejais, negu nustatyti įstatyme, turi būti atliekama nauja pirkimo procedūra",
      PI: { a: "PI", s: 97, d: 5 }, VPI: { a: "VPI", s: 89, d: 5 } },
    sutarties_viesinimas: { tikrinta: "2026-11-28", apie: "sudaryta sutartis ir jos pakeitimai, išskyrus neskelbtiną informaciją, paskelbiami CVP IS ne vėliau kaip per 15 dienų nuo sutarties sudarymo ar jos pakeitimo, bet ne vėliau kaip iki pirmojo mokėjimo pagal ją pradžios",
      PI: { a: "PI", s: 94, d: 9 }, VPI: { a: "VPI", s: 86, d: 9 } },
    skelbimas_apie_keitima: { tikrinta: "2026-11-28", apie: "tarptautinio pirkimo atveju skelbimas apie sutarties pakeitimą skelbiamas, kai pirkta papildomų darbų, paslaugų ar prekių arba keista dėl nenumatytų aplinkybių, ne vėliau kaip per 3 darbo dienas po sutarties pakeitimo",
      PI: { a: "PI", s: 46, d: 4 }, VPI: { a: "VPI", s: 33, d: 4, apie: "tarptautinio pirkimo atveju skelbimas apie sutarties pakeitimą skelbiamas, kai pirkta papildomų darbų, paslaugų ar prekių arba keista dėl nenumatytų aplinkybių, ne vėliau kaip per 3 darbo dienas nuo sutarties pakeitimo dienos" } },
    tiesioginis_atsiskaitymas_subtiekejams: { tikrinta: "2026-11-28", apie: "pirkimo dokumentuose nustatoma tiesioginio atsiskaitymo su subtiekėjais galimybė ir tvarka; subtiekėjui pareiškus norą ja pasinaudoti, sudaroma trišalė sutartis tarp perkančiojo subjekto, tiekėjo ir jo subtiekėjo",
      PI: { a: "PI", s: 96, d: 2 }, VPI: { a: "VPI", s: 88, d: 2, apie: "pirkimo dokumentuose nustatoma tiesioginio atsiskaitymo su subtiekėjais galimybė ir tvarka; subtiekėjui pareiškus norą ja pasinaudoti, sudaroma trišalė sutartis tarp perkančiosios organizacijos, tiekėjo ir jo subtiekėjo" } },
    subtiekejai_informavimas: { tikrinta: "2026-11-28", apie: "tiekėjas praneša perkančiajam subjektui žinomų subtiekėjų pavadinimus, kontaktinius duomenis ir atstovus, informuoja apie šios informacijos pasikeitimus visu sutarties vykdymo metu ir apie naujus subtiekėjus, kuriuos ketina pasitelkti vėliau",
      PI: { a: "PI", s: 96, d: 4 }, VPI: { a: "VPI", s: 88, d: 4, apie: "tiekėjas praneša perkančiajai organizacijai žinomų subtiekėjų pavadinimus, kontaktinius duomenis ir atstovus, informuoja apie šios informacijos pasikeitimus visu sutarties vykdymo metu ir apie naujus subtiekėjus, kuriuos ketina pasitelkti vėliau" } },
    subtiekejo_pasalinimo_patikra: { tikrinta: "2026-11-28", apie: "kai tiekėjas nesiremia subtiekėjo pajėgumais, perkantysis subjektas gali patikrinti, ar nėra subtiekėjo pašalinimo pagrindų; jeigu subtiekėjo padėtis atitinka bent vieną pašalinimo pagrindą, reikalauja jį pakeisti reikalavimus atitinkančiu subtiekėju",
      PI: { a: "PI", s: 96, d: 5 }, VPI: { a: "VPI", s: 88, d: 5, apie: "kai tiekėjas nesiremia subtiekėjo pajėgumais, perkančioji organizacija gali patikrinti, ar nėra subtiekėjo pašalinimo pagrindų; jeigu subtiekėjo padėtis atitinka bent vieną pašalinimo pagrindą, reikalauja jį pakeisti reikalavimus atitinkančiu subtiekėju" } },
    atidejimas_netaikomas_vienas: { tikrinta: "2026-10-26", apie: "atidėjimo terminas gali būti netaikomas, kai vienintelis suinteresuotas dalyvis yra tas, su kuriuo sudaroma pirkimo sutartis ar preliminarioji sutartis, ir nėra suinteresuotų kandidatų",
      PI: { a: "PI", s: 94, d: 8, p: 1 }, VPI: { a: "VPI", s: 86, d: 8, p: 1 } },
    // VPĮ 86 str. 8 d. - tie patys terminai (perskaityta e-tar 2026-10-26, PP-graphs grafikas EPSO-G)
    atidejimo_terminas: { tikrinta: "2026-10-26", apie: "sutartis sudaroma ne anksčiau nei po atidėjimo termino: ne trumpesnio kaip 10 dienų (supaprastintuose - 5 darbo dienų; ne elektroninėmis priemonėmis - 15 dienų)",
      PI: { a: "PI", s: 94, d: 8 }, VPI: { a: "VPI", s: 86, d: 8 } },
    pretenzijos_terminai: { apie: "pretenzijos, prašymo ir ieškinio pateikimo terminai",
      PI: { a: "PI", s: 108 } },
    nacsaugumo_maza: { tikrinta: "2026-12-02", apie: "kai mažos vertės pirkimo sutarties vertė neviršija 5 000 Eur be PVM ir prieiga prie reikšmingų ryšių ir informacinių sistemų nesuteikiama, nacionalinio saugumo reikalavimai (PĮ 50 str. 9 d., VPĮ 47 str. 9 d.) gali būti netaikomi, bet perkantysis subjektas iš prieinamų šaltinių įsitikina, kad prekių gamintojas ar paslaugų teikėjas nėra registruoti (fizinis asmuo - nuolat gyvenantis ar turintis pilietybę) VPĮ 92 str. 14 d. numatytame sąraše nurodytose valstybėse ar teritorijose",
      PI: { a: "PI", s: 37, d: 2 } },
    cpo_maza_verte: { tikrinta: "2026-12-02", apie: "pareigos pirkti iš centrinės perkančiosios organizacijos gali būti nesilaikoma, kai atliekamas mažos vertės neskelbiamas pirkimas, kurio numatoma pirkimo sutarties vertė yra mažesnė kaip 15 000 Eur be PVM",
      PI: { a: "PI", s: 37, d: 2 } },
    cpo: { tikrinta: "2026-10-03", apie: "jei CPO kataloge siūlomas objektas atitinka poreikius, sprendimą pirkti ne per katalogą privaloma motyvuoti ir argumentus nurodyti pirkimo dokumentuose",
      PI: { a: "PI", s: 90, d: 2, p: 1 }, VPI: { a: "VPI", s: 82, d: 2, p: 1 } },

    // ---- Organizavimas ir kontrolė (PĮ; VPĮ - kur nurodyta)
    komisija_uzduotys: { apie: "pirkimo procedūroms atlikti sudaroma komisija, jai nustatomos užduotys; komisijos galima nesudaryti, pvz., atliekant mažos vertės pirkimų procedūras",
      PI: { a: "PI", s: 31, d: 1 }, VPI: { a: "VPI", s: 19, d: 1 } },
    komisija: { apie: "Komisija sudaroma iš ne mažiau kaip 3 fizinių asmenų (pirmininkas ir bent 2 nariai)",
      PI: { a: "PI", s: 31, d: 2 }, VPI: { a: "VPI", s: 19, d: 2 } },
    komisija_kvorumas: { tikrinta: "2026-09-27", apie: "Komisijoje turi būti bent vienas asmuo su pirkimų specialisto pažymėjimu; posėdis teisėtas, kai dalyvauja daugiau kaip pusė narių ir bent vienas narys su pažymėjimu, o 3 asmenų Komisijoje - visi nariai (mažos vertės pirkimams pažymėjimo reikalavimas netaikomas)",
      PI: { a: "PI", s: 31, d: 3 }, VPI: { a: "VPI", s: 19, d: 3 } },
    komisija_protokolas: { apie: "komisijos sprendimai įforminami protokolu, kuriame nurodomi sprendimo motyvai ir atskirosios nuomonės",
      PI: { a: "PI", s: 31, d: 5 }, VPI: { a: "VPI", s: 19, d: 5 } },
    nesaliskumas: { tikrinta: "2026-09-27", apie: "perkantysis subjektas, kuris yra perkančioji organizacija, reikalauja konfidencialumo pasižadėjimo, privačių interesų deklaracijos arba nešališkumo deklaracijos (kitam perkančiajam subjektui ši pareiga PĮ nenustatyta)",
      PI: { a: "PI", s: 33, d: 2, p: 1 }, VPI: { a: "VPI", s: 21, d: 2, p: 1, apie: "perkančioji organizacija reikalauja, kad pirkime dalyvaujantys asmenys būtų pasirašę konfidencialumo pasižadėjimą, deklaravę privačius interesus arba pasirašę nešališkumo deklaraciją" } },
    neskelbiamos_derybos: { apie: "neskelbiamų derybų sąlygos",
      PI: { a: "PI", s: 79 }, VPI: { a: "VPI", s: 71 } },
    neskelbiamos_etapai: { tikrinta: "2026-09-27", apie: "neskelbiamų derybų etapai: pasirinkti tiekėjai raštu kviečiami pateikti pasiūlymus; tikrinama, ar nėra pašalinimo pagrindų ir ar tiekėjai atitinka kvalifikacijos reikalavimus; deramasi su dalyviais ir prašoma galutinių pasiūlymų (kai dalyvauja vienas tiekėjas, galutinio pasiūlymo prašyti neprivaloma); įvertinami galutiniai pasiūlymai ir nustatomas laimėtojas",
      PI: { a: "PI", s: 80, d: 1 }, VPI: { a: "VPI", s: 72, d: 2 } },
    // Neskelbiamų derybų pagrindai (PP-salygos 1 žingsnis, 2026-10-24; PĮ 79 str. ir 80 str. 2 d. perskaityti e-tar, aktuali redakcija)
    nd_neivykes: { tikrinta: "2026-10-24", apie: "neskelbiamos derybos, jeigu atviram ar ribotam konkursui, skelbiamoms deryboms, konkurenciniam dialogui ar inovacijų partnerystei nepateikta paraiškų ar pasiūlymų arba visos pateiktos netinkamos, o pirminės pirkimo sąlygos iš esmės nekeičiamos; ketindamas taikyti šį pagrindą, perkantysis subjektas visiems ankstesnio pirkimo kandidatams ir dalyviams praneša, kad jie pateikė netinkamas paraiškas ar pasiūlymus",
      PI: { a: "PI", s: 79, d: 1, p: 1 } },
    nd_tyrimai: { tikrinta: "2026-10-24", apie: "neskelbiamos derybos, jeigu perkama tik mokslo, eksperimentų, studijų, mokslinio ar techninio tobulinimo tikslais, nesiekiant pelno ar padengti tyrimų išlaidų, ir pirkimas neribos konkurencijos vėlesniuose tokiuose pirkimuose",
      PI: { a: "PI", s: 79, d: 1, p: 2 } },
    nd_vienas_tiekejas: { tikrinta: "2026-10-24", apie: "neskelbiamos derybos, jeigu prekes patiekti, paslaugas suteikti ar darbus atlikti gali tik konkretus tiekėjas: kuriamas ar įsigyjamas unikalus meno kūrinys ar meninis atlikimas, konkurencijos nėra dėl techninių priežasčių arba dėl išimtinių teisių, įskaitant intelektinės nuosavybės teises, apsaugos",
      PI: { a: "PI", s: 79, d: 1, p: 3 } },
    nd_alternatyva: { tikrinta: "2026-10-24", apie: "techninių priežasčių ir išimtinių teisių pagrindai taikomi tik tada, kai nėra pagrįstos alternatyvos ar pakaitalo ir konkurencijos nebuvimas nėra sukurtas perkančiojo subjekto dirbtinai sugriežtinus pirkimo reikalavimus",
      PI: { a: "PI", s: 79, d: 2 } },
    nd_skuba: { tikrinta: "2026-10-24", apie: "neskelbiamos derybos, jeigu neišvengiamai būtina pirkimą atlikti ypač skubiai dėl įvykio, kurio perkantysis subjektas negalėjo numatyti, ir atviro, riboto konkurso ar skelbiamų derybų terminų laikytis neįmanoma; ypatingos skubos aplinkybės negali priklausyti nuo perkančiojo subjekto",
      PI: { a: "PI", s: 79, d: 1, p: 4 } },
    nd_prekes: { tikrinta: "2026-10-24", apie: "neskelbiamų derybų būdu prekės taip pat gali būti perkamos: papildomai iš ankstesnio tiekėjo, kai pakeitus tiekėją atsirastų nesuderinamumas ar per dideli techniniai sunkumai, prekių biržoje, trumpalaikėmis ypač palankiomis sąlygomis, iš likviduojamo, restruktūrizuojamo, bankrutuojančio ar bankrutavusio tiekėjo",
      PI: { a: "PI", s: 79, d: 3 } },
    nd_projekto_konkursas: { tikrinta: "2026-10-24", apie: "neskelbiamų derybų būdu paslaugos taip pat gali būti perkamos po projekto konkurso, jeigu sutartis sudaroma pagal projekto konkurso taisykles su jo laimėtoju (kai laimėtojų keli - į derybas kviečiami visi)",
      PI: { a: "PI", s: 79, d: 4 } },
    nd_pakartotinis: { tikrinta: "2026-10-24", apie: "neskelbiamų derybų būdu paslaugos ir darbai taip pat gali būti perkami iš to paties tiekėjo, kai perkamos naujos panašios paslaugos ar darbai tam pačiam projektui, pagrindiniame projekte numatyta papildomų pirkimų apimtis ir sąlygos, o pirminė sutartis sudaryta paskelbus apie pirkimą ir skelbime nurodžius galimybę pirkti papildomai",
      PI: { a: "PI", s: 79, d: 5 } },
    nd_supaprastinti: { tikrinta: "2026-10-24", apie: "supaprastintų pirkimų atvejais neskelbiamų derybų būdu taip pat gali būti perkama (pvz., reprezentacinėms išlaidoms skirtomis lėšomis, darbuotojų mokymo ir konferencijų paslaugos, mažos vertės pirkimai perkančiojo subjekto taisyklėse nustatytais atvejais)",
      PI: { a: "PI", s: 79, d: 6 } },
    nd_po_skelbiamu: { tikrinta: "2026-10-24", apie: "supaprastinto pirkimo atveju neskelbiamos derybos, jeigu skelbiamoms deryboms visos pateiktos paraiškos ar pasiūlymai yra netinkami, o pirminės pirkimo sąlygos iš esmės nekeičiamos; perkantysis subjektas visiems skelbiamų derybų kandidatams ir dalyviams praneša, kad jie pateikė netinkamas paraiškas ar pasiūlymus",
      PI: { a: "PI", s: 79, d: 6, p: 10 } },
    nd_supaprastinimas: { tikrinta: "2026-10-24", apie: "supaprastinto pirkimo ir įstatymo 4 priede nurodytų socialinių ir kitų specialiųjų paslaugų tarptautinio pirkimo atvejais, vykdant neskelbiamas derybas 79 straipsnio 1 dalies 3 ir 4 punktuose, 3, 5 ir 6 dalyse nustatytomis sąlygomis, sutartį galima sudaryti nesilaikant neskelbiamų derybų etapams ir kitų pirkimo procedūroms bei sutarties turiniui ir formai nustatytų reikalavimų; tarptautinio pirkimo atveju to paties galima nesilaikyti ir vykdant neskelbiamas derybas 79 straipsnio 1 dalies 3 punkto sąlygomis, išskyrus reikalavimą sutartį pasirašyti raštu; vykdant neskelbiamas derybas kitais pagrindais, galima nesilaikyti 48 straipsnio 2 dalyje nustatytų pirkimo dokumentams keliamų reikalavimų",
      PI: { a: "PI", s: 80, d: 2 } },
    vidaus_kontrole: { apie: "pirkimų vidaus kontrolė",
      PI: { a: "PI", s: 103, d: 3 }, VPI: { a: "VPI", s: 97, d: 3 } },
    saugojimas: { apie: "pirkimo dokumentų saugojimas (ne trumpiau kaip 4 metai)",
      PI: { a: "PI", s: 103, d: 6 }, VPI: { a: "VPI", s: 97, d: 6 } },

    // VPĮ įrašai protokolams (bendras pirkimas pagal VPĮ, penktas pilotas) - perskaityta e-tar 2026-12-14 (VPĮ suvestinė redakcija).
    // ---- PP-protocol: komisijos sprendimai ir pranešimai tiekėjams (PĮ; perskaityta e-tar 2026-09-27). Iki tol modulis
    //      rašė numerius pats, ir šeši buvo ne tie: 23, 28, 71, 81, 86, 97 str. PĮ reguliuoja visai kitus dalykus
    //      (tai VPĮ numeracija arba jokio akto), o pranešimas apie pretenziją rėmėsi 2017 m. 109 str. 2 d. formuluote.
    eigos_dokumentavimas: { tikrinta: "2026-09-27", apie: "perkantysis subjektas turi dokumentais pagrįsti atliekamo pirkimo eigą, ir kai pirkimas atliekamas elektroninėmis priemonėmis",
      PI: { a: "PI", s: 103, d: 4 }, VPI: { a: "VPI", s: 97, d: 4, apie: "perkančioji organizacija turi dokumentais pagrįsti atliekamo pirkimo eigą, ir kai pirkimas atliekamas elektroninėmis priemonėmis" } },
    dalys_neskaidymas: { tikrinta: "2026-12-14", apie: "neskaidant tarptautinio pirkimo ar statinio statybos darbų ir projektavimo paslaugų pirkimo objekto, sprendimo pagrindimas nurodomas pirkimo dokumentuose (tik VPĮ)",
      VPI: { a: "VPI", s: 28, d: 2 } },
    dalys_sprendimas: { tikrinta: "2026-09-27", apie: "perkantysis subjektas, siekdamas didinti konkurenciją ir atsižvelgdamas į SVV galimybes, priima sprendimą dėl pirkimo objekto skaidymo į dalis (PĮ pagrindimo dėl neskaidymo pirkimo dokumentuose nereikalauja - tai VPĮ nuostata)",
      PI: { a: "PI", s: 40, d: 1 }, VPI: { a: "VPI", s: 28, d: 1, apie: "perkančioji organizacija, siekdama didinti konkurenciją ir atsižvelgdama į SVV galimybes, priima sprendimą dėl pirkimo objekto skaidymo į dalis (neskaidymo pagrindimas - 2 dalis)" } },
    nusisalinimas: { tikrinta: "2026-09-27", apie: "33 str. 1 d. nurodyti asmenys (perkančiojo subjekto, kuris yra perkančioji organizacija, ar pagalbinės pirkimų veiklos paslaugų teikėjo darbuotojai, iniciatoriai, Komisijos nariai, ekspertai, stebėtojai), patekę į interesų konflikto situaciją, privalo nusišalinti ar gali būti nušalinami nuo su pirkimu susijusių sprendimų",
      PI: { a: "PI", s: 33, d: 3 } },
    konfidencialumas: { tikrinta: "2026-09-27", apie: "abejojant dėl pasiūlyme nurodytos informacijos konfidencialumo, privaloma prašyti tiekėjo tai įrodyti per ne trumpesnį kaip 3 darbo dienų terminą",
      PI: { a: "PI", s: 32, d: 3 }, VPI: { a: "VPI", s: 20, d: 3 } },
    vertinimo_principai: { tikrinta: "2026-09-27", apie: "tiekėjo ir jo paraiškos bei pasiūlymo vertinimo bendrieji principai: laimėjusiu nustatomas ekonomiškai naudingiausias pasiūlymas, jei tenkinamos visos 1 d. sąlygos",
      PI: { a: "PI", s: 58 }, VPI: { a: "VPI", s: 45 } },
    pasiulymas_atitinka: { tikrinta: "2026-09-27", apie: "laimėjusiu gali būti nustatytas tik pasiūlymas, atitinkantis skelbime ir pirkimo dokumentuose nustatytus reikalavimus, sąlygas ir kriterijus",
      PI: { a: "PI", s: 58, d: 1, p: 1 }, VPI: { a: "VPI", s: 45, d: 1, p: 1 } },
    kaina_virsija_lesas: { tikrinta: "2026-09-27", apie: "laimėjusiu gali būti nustatytas tik pasiūlymas, kurio kaina neviršija pirkimui skirtų lėšų, nustatytų prieš pradedant pirkimo procedūrą",
      PI: { a: "PI", s: 58, d: 1, p: 5 }, VPI: { a: "VPI", s: 45, d: 1, p: 5 } },
    // Perskaityta e-tar 2026-11-09 (PP-protocol atmetimo raštas pagal atmetimo pagrindą - kelio patikra)
    nepasalintas: { tikrinta: "2026-11-09", apie: "laimėjusiu gali būti nustatytas tik pasiūlymas, kurį pateikęs tiekėjas nėra pašalintas pagal 59 straipsnio 1 dalį",
      PI: { a: "PI", s: 58, d: 1, p: 2 }, VPI: { a: "VPI", s: 45, d: 1, p: 2, apie: "laimėjusiu gali būti nustatytas tik pasiūlymas, kurį pateikęs tiekėjas nėra pašalintas pagal 46 straipsnį" } },
    kvalifikacija_atitinka: { tikrinta: "2026-11-09", apie: "laimėjusiu gali būti nustatytas tik pasiūlymas, kurį pateikęs tiekėjas atitinka pirkimo dokumentuose nustatytus kvalifikacijos reikalavimus",
      PI: { a: "PI", s: 58, d: 1, p: 3 }, VPI: { a: "VPI", s: 45, d: 1, p: 3 } },
    nmk_aplinkybes: { tikrinta: "2026-11-09", apie: "laimėjusiu gali būti nustatytas tik pasiūlymas, dėl kurio nėra 66 straipsnio 3 dalyje nustatytų aplinkybių (nepagrįsta neįprastai maža kaina)",
      PI: { a: "PI", s: 58, d: 1, p: 6 }, VPI: { a: "VPI", s: 45, d: 1, p: 6, apie: "laimėjusiu gali būti nustatytas tik pasiūlymas, dėl kurio nėra 57 straipsnio 3 dalyje nustatytų aplinkybių (nepagrįsta neįprastai maža kaina)" } },
    papildomos_informacijos_terminas: { tikrinta: "2026-10-25", apie: "laiku paprašyta papildoma su pirkimo dokumentais susijusi informacija pateikiama visiems tiekėjams ne vėliau kaip likus 6 dienoms (supaprastinto pirkimo - 4 dienoms) iki pasiūlymų pateikimo termino pabaigos; atviro konkurso pagreitintų procedūrų ir DPS pagrindu atliekamo pirkimo atveju - 4 dienoms, supaprastinto pirkimo pagreitintų procedūrų - 3 dienoms",
      PI: { a: "PI", s: 49, d: 5 }, VPI: { a: "VPI", s: 36, d: 5 } },
    // Perskaityta e-tar 2026-10-26 (PP-report raštai tiekėjams: procedūros baigiasi tik sudarius sutartį; pretenzija - pirmiausia perkančiajam subjektui)
    pabaiga_sutartis: { tikrinta: "2026-10-26", apie: "pirkimo procedūros baigiasi, kai sudaroma pirkimo sutartis ir pateikiamas sutarties įvykdymo užtikrinimas, jeigu jo buvo reikalaujama (arba sudaroma preliminarioji sutartis, sukuriama dinaminė pirkimų sistema)",
      PI: { a: "PI", s: 41, d: 2, p: 1 } },
    pretenzija_pirmiausia: { tikrinta: "2026-10-26", apie: "tiekėjas, norėdamas iki sutarties sudarymo teisme ginčyti perkančiojo subjekto sprendimus ar veiksmus, pirmiausia turi pateikti pretenziją perkančiajam subjektui; mažos vertės pirkimų atveju - raštu tiekėjo pasirinktomis priemonėmis",
      PI: { a: "PI", s: 107, d: 3 } },
    pabaiga_visi_atmesti: { tikrinta: "2026-09-27", apie: "pirkimo procedūros baigiasi, kai atmetamos visos paraiškos ar pasiūlymai",
      PI: { a: "PI", s: 41, d: 2, p: 2 }, VPI: { a: "VPI", s: 29, d: 2, p: 2 } },
    // Perskaityta e-tar 2026-10-26 (PP-report: pažymos sprendimai ir raštai tiekėjams; nacionalinio saugumo dokumentai - Aprašo 31.4 p.)
    pabaiga_nutraukta: { tikrinta: "2026-10-26", apie: "pirkimo procedūros baigiasi, kai nutraukiamos pirkimo procedūros",
      PI: { a: "PI", s: 41, d: 2, p: 3 } },
    pabaiga_negauta: { tikrinta: "2026-10-26", apie: "pirkimo procedūros baigiasi, kai per nustatytą terminą nepateikiama nė vienos paraiškos ar pasiūlymo",
      PI: { a: "PI", s: 41, d: 2, p: 4 } },
    nacsaugumo_dokumentai: { tikrinta: "2026-10-26", apie: "tikrindamas atitiktį nacionalinio saugumo reikalavimams, iš tiekėjo reikalaujama VPT nustatytos formos atitikties deklaracijos, o iš ekonomiškai naudingiausią pasiūlymą pateikusio tiekėjo - steigimo dokumentų, Juridinių asmenų registro išrašo, dalyvių informacinės sistemos išrašo ar kitų dokumentų",
      PI: { a: "PI", s: 52, d: 3 }, VPI: { a: "VPI", s: 51, d: 12 } },
    galiojimo_pratesimas: { tikrinta: "2026-09-27", apie: "pirkimo procedūros metu galima prašyti tiekėjų pratęsti pasiūlymų galiojimą iki konkrečiai nurodyto termino; tiekėjas gali atsisakyti neprarasdamas teisės į galiojimo užtikrinimą",
      PI: { a: "PI", s: 54, d: 2 }, VPI: { a: "VPI", s: 41, d: 2 } },
    // VPĮ dalis perskaityta e-tar 2026-10-27 (PP-negotiation naujo darbuotojo patikra, D9) - tekstas sutampa su PĮ
    nmk_riba: { tikrinta: "2026-10-27", apie: "neįprastai mažą kainą privaloma prašyti pagrįsti; ji visada laikoma neįprastai maža, jei 30 ir daugiau proc. mažesnė už neatmestų ir pirkimui skirtų lėšų neviršijančių pasiūlymų kainų aritmetinį vidurkį",
      PI: { a: "PI", s: 66, d: 1 }, VPI: { a: "VPI", s: 57, d: 1 } },
    informavimas_rezultatai: { tikrinta: "2026-09-27", apie: "per 3 darbo dienas raštu pranešama apie sprendimą nustatyti laimėjusį pasiūlymą, nurodant pasiūlymų eilę, laimėjusį pasiūlymą ir tikslų atidėjimo terminą",
      PI: { a: "PI", s: 68, d: 1 }, VPI: { a: "VPI", s: 58, d: 1 } },
    kvietimas_sudaryti_sutarti: { tikrinta: "2026-09-27", apie: "laimėjęs dalyvis sudaryti sutarties kviečiamas raštu, nurodant laiką, iki kada ją sudaryti",
      PI: { a: "PI", s: 94, d: 1 }, VPI: { a: "VPI", s: 86, d: 1 } },
    sutartis_be_pakeitimu: { tikrinta: "2026-09-27", apie: "sudarant sutartį negali būti keičiama laimėjusio pasiūlymo kaina, sąnaudos ar kitos sąlygos ir pirkimo dokumentuose nustatytos pirkimo sąlygos",
      PI: { a: "PI", s: 94, d: 3 }, VPI: { a: "VPI", s: 86, d: 3 } },
    pretenzijos_terminas: { tikrinta: "2026-09-27", apie: "pretenzija teikiama per 10 dienų (supaprastintų pirkimų - per 5 darbo dienas) nuo rašytinio pranešimo apie sprendimą išsiuntimo; jei pranešimas siųstas ne elektroninėmis priemonėmis - per 15 dienų",
      PI: { a: "PI", s: 108, d: 1, p: 1 }, VPI: { a: "VPI", s: 102, d: 1, p: 1 } },
    pretenzija_sutarties_atidejimas: { tikrinta: "2026-09-27", apie: "gavus pretenziją, sutartis sudaroma ne anksčiau kaip po 10 dienų (supaprastintų - 5 darbo dienų; ne elektroninėmis priemonėmis - 15 dienų) nuo pranešimo apie sprendimą išsiuntimo; pirkimo procedūros sustabdyti nereikalaujama (2017 m. redakcijos „nedelsdamas sustabdo“ pakeista 2022-12-13 įstatymu Nr. XIV-1672)",
      PI: { a: "PI", s: 109, d: 2 }, VPI: { a: "VPI", s: 103, d: 2, apie: "gavus pretenziją, sutartis sudaroma ne anksčiau kaip po 10 dienų (supaprastintų - 5 darbo dienų; ne elektroninėmis priemonėmis - 15 dienų) nuo pranešimo apie sprendimą išsiuntimo" } },
    termino_pabaiga_ne_darbo: { tikrinta: "2026-10-25", apie: "ne darbo ir oficialių švenčių dienos įskaitomos į terminą; jeigu paskutinė termino diena tenka ne darbo ar oficialios šventės dienai, termino pabaigos diena laikoma po jos einanti darbo diena",
      bendra: { a: "CK", s: "1.121", d: 2 } },
    // DPS sukūrimas (perskaityta e-tar 2026-10-25): paraiškų tikrinimo terminas, leidimas dalyvauti visiems atitinkantiems, pranešimas per 3 d. d.
    dps_paraisku_tikrinimas: { tikrinta: "2026-10-25", apie: "dinaminėje pirkimo sistemoje gautos kandidatų paraiškos patikrinamos per ne ilgesnį kaip 10 darbo dienų terminą nuo gavimo; pagrįstais atvejais - iki 15 darbo dienų",
      PI: { a: "PI", s: 87, d: 5, p: 2 }, VPI: { a: "VPI", s: 79, d: 5, p: 2 } },
    // Perskaityta e-tar 2026-10-26 (PP-graphs DPS etapų terminai)
    dps_paraisku_terminas: { tikrinta: "2026-10-26", apie: "dinaminės pirkimo sistemos paraiškų terminas - ne trumpesnis kaip 30 dienų (tarptautinis pirkimas) ar 10 dienų (supaprastintas pirkimas); pagrįstais atvejais - iki 15 ir 7 dienų",
      PI: { a: "PI", s: 87, d: 5, p: 1 } },
    dps_pasiulymu_terminas: { tikrinta: "2026-10-26", apie: "konkretaus pirkimo pagal dinaminę pirkimo sistemą pasiūlymų terminas - ne trumpesnis kaip 10 dienų, supaprastinto pirkimo atveju - 7 dienos nuo kvietimo išsiuntimo",
      PI: { a: "PI", s: 87, d: 5, p: 3 } },
    dps_dalyvavimas: { tikrinta: "2026-10-25", apie: "dinaminėje pirkimo sistemoje leidžiama dalyvauti visiems kandidatams, atitinkantiems nustatytus kvalifikacinius reikalavimus; kandidatų skaičius neribojamas",
      PI: { a: "PI", s: 87, d: 4 }, VPI: { a: "VPI", s: 79, d: 4 } },
    dps_pranesimas: { tikrinta: "2026-10-25", apie: "ne vėliau kaip per 3 darbo dienas nuo sprendimo priėmimo tiekėjui pranešama apie leidimą dalyvauti dinaminėje pirkimo sistemoje arba apie paraiškos atmetimą",
      PI: { a: "PI", s: 87, d: 8 }, VPI: { a: "VPI", s: 79, d: 8 } },
    pretenzijos_nagrinejimas: { tikrinta: "2026-09-27", apie: "pretenzija išnagrinėjama, priimamas motyvuotas sprendimas ir apie jį bei pasikeitusius procedūros terminus raštu pranešama ne vėliau kaip per 6 darbo dienas nuo gavimo",
      PI: { a: "PI", s: 109, d: 3 }, VPI: { a: "VPI", s: 103, d: 3 } },

    // ---- VPT Metodika (abiem režimams; 1 p.: padeda įgyvendinti VPĮ 47 str. 1 d. ir PĮ 59 str. 1 d.)
    met_mvp: { apie: "vykdant mažos vertės pirkimus Metodika neprivaloma, bet nustatant kvalifikacijos reikalavimus rekomenduojama vadovautis jos principais",
      bendra: { a: "MET", p: "1" } },
    // Sąvokos (2 p.). Vertės ribos - shared/thresholds.js; kategorijai - vertesKategorija().
    met_savokos: { apie: "Metodikoje vartojamos sąvokos: didelė, vidutinė ir maža numatoma pirkimo sutarties vertė, ilgalaikė ir trumpalaikė sutartis, kvazisubtiekėjas, subtiekėjas",
      bendra: { a: "MET", p: "2" } },
    met_didele_verte: { apie: "didelė numatoma pirkimo sutarties vertė - lygi tarptautinio pirkimo vertei arba ją viršija",
      bendra: { a: "MET", p: "2.1" } },
    met_ilgalaike: { apie: "ilgalaikė pirkimo sutartis - tiekimo, teikimo ar atlikimo laikotarpis ilgesnis kaip 12 mėnesių",
      bendra: { a: "MET", p: "2.2" } },
    // DĖMESIO: kvazisubtiekėjas - SPECIALISTAS, ne priemones suteikiantis trečiasis asmuo (tai 8.3 p.).
    // 2026-09-23 abu buvo sutapatinti PP-qual instrukcijoje - ištaisyta tą pačią dieną.
    met_kvazisubtiekejai: { apie: "kvazisubtiekėjas - specialistas, kurio kvalifikacija tiekėjas remiasi ir kuris pasiūlymo teikimo metu dar nėra tiekėjo ar ūkio subjekto, kurio pajėgumais remiamasi, darbuotojas, bet bus įdarbintas, jei pasiūlymas laimės",
      bendra: { a: "MET", p: "2.4" } },
    met_maza_verte: { apie: "maža numatoma pirkimo sutarties vertė - neviršija mažos vertės pirkimo vertės",
      bendra: { a: "MET", p: "2.5" } },
    met_trumpalaike: { apie: "trumpalaikė pirkimo sutartis - laikotarpis ne ilgesnis kaip 12 mėnesių",
      bendra: { a: "MET", p: "2.8" } },
    met_vidutine_verte: { apie: "vidutinė numatoma pirkimo sutarties vertė - mažesnė už tarptautinio pirkimo vertę ir didesnė už mažos vertės pirkimo vertę",
      bendra: { a: "MET", p: "2.10" } },
    met_privalo: { apie: "Metodika privalo vadovautis komisijos nariai, pirkimo organizatoriai, iniciatoriai ir ekspertai, rengiantys pirkimo dokumentus ir tikrinantys kvalifikaciją",
      bendra: { a: "MET", p: "4" } },
    met_kitokie: { apie: "laikantis 7 p. principų galima nustatyti kitokius nei Metodikoje reikalavimus ir reikšmes, jei to reikia dėl objekto specifikos, apimties ar ypatingų vykdymo sąlygų; kitokių nei įstatyme nurodyti kvalifikaciją patvirtinančių dokumentų reikalauti negalima",
      bendra: { a: "MET", p: "6" } },
    // Kvalifikacijos reikalavimų nustatymo principai (7 p.)
    met_vienodi_aiskus: { apie: "visiems tiekėjams taikomi vienodi, tikslūs, aiškūs, objektyviai patikrinami, pirkimo dokumentuose nurodyti kvalifikacijos reikalavimai",
      bendra: { a: "MET", p: "7.1" } },
    met_pagrindimas: { apie: "reikalavimai negali dirbtinai riboti konkurencijos, turi būti proporcingi ir susiję su objektu, renkamasi mažiausiai konkurenciją ribojantis; pirkimo vykdytojas turi galėti motyvuotai pagrįsti kiekvieną reikalavimą ir jo reikšmę, vertinama ir reikalavimų visuma",
      bendra: { a: "MET", p: "7.3" } },
    met_tikslas: { apie: "kvalifikacijos reikalavimų tikslas - ne atrinkti aukščiausią kvalifikaciją turinčius tiekėjus, o visus, kurie pajėgūs įvykdyti sutartį",
      bendra: { a: "MET", p: "7.4" } },
    met_vykdymo_dalykas: { apie: "reikalavimai, kurie pagal pobūdį yra sutarties vykdymo dalykas (pvz., kiekvieno objekto draudimas), keliami sutartyje, ne kvalifikacijai",
      bendra: { a: "MET", p: "7.5" } },
    met_aplinkybes: { apie: "reikalavimai nustatomi atsižvelgiant į objekto specifiką, apimtį, sutarties trukmę, apmokėjimo sąlygas ir numatomą vertę",
      bendra: { a: "MET", p: "7.6" } },
    met_nacionaline: { apie: "draudžiami išimtinai su nacionaline priklausomybe susiję reikalavimai; negalima diskriminuoti ES, EEE, Šveicarijos ir viešųjų pirkimų susitarimus pasirašiusių šalių tiekėjų",
      bendra: { a: "MET", p: "7.7" } },
    met_treciuju_priemones: { apie: "tretieji asmenys, kurie sutarties patys nevykdo, o tik suteikia priemones (pvz., išnuomoja patalpas ar įrangą): jų EBVPD ir pašalinimo pagrindų dokumentų neteikiama, bet tiekėjas su pasiūlymu įrodo, kad priemonėmis galės naudotis",
      bendra: { a: "MET", p: "8.3" } },
    met_ebvpd: { apie: "EBVPD - pirminis įrodymas su paraiška ar pasiūlymu; kiekvienas ūkio subjektas (išskyrus kvazisubtiekėjus) užpildo atskirą EBVPD; galima reikalauti ir iš žinomų subtiekėjų",
      bendra: { a: "MET", p: "8.6" } },
    met_dokumentai: { apie: "kvalifikaciją patvirtinančius dokumentus teikia ekonomiškai naudingiausią pasiūlymą pateikęs tiekėjas",
      bendra: { a: "MET", p: "8.7" } },
    met_nacsaugumas: { apie: "tikrinant atitiktį VPĮ 47 str. 9 d. - VPT formos atitikties deklaracija, laimėtojas teikia steigimo dokumentus, JAR išrašą ir kt. (ne senesnius kaip 3 mėn.)",
      bendra: { a: "MET", p: "8.8" } },
    met_fin_tikslas: { apie: "finansinio ir ekonominio pajėgumo vertinimo tikslas - įsitikinti, kad tiekėjas (ne jo patirtis) gebės padengti svarbiausias išlaidas, kol bus apmokėtos sąskaitos, ir įvykdyti reikalavimus, galinčius kilti iš netinkamo sutarties vykdymo",
      bendra: { a: "MET", p: "10" } },
    // 11.1-11.4 p. - į ką atsižvelgiama nustatant finansinius reikalavimus (pirkimo kontekstas AI ir taisyklėms)
    met_fin_trukme_verte: { apie: "sutarties trukmė ir vertė be PVM (ilgalaikei - didžiausia metinė vertė): kuo trumpesnis vykdymo laikotarpis ir didesnė vertė, tuo aukštesnį reikalavimą galima nustatyti",
      bendra: { a: "MET", p: "11.1" } },
    met_fin_apmokejimas: { apie: "apmokėjimo sąlygos (mokėjimų dažnumas, avansas): kuo dažnesnis ir greitesnis apmokėjimas, kuo didesnis avansas, tuo žemesnis finansinis reikalavimas",
      bendra: { a: "MET", p: "11.2" } },
    met_fin_priklausomybe: { apie: "ar nuo sutarties priklauso kitų sutarčių ar pirkimo vykdytojo veiklos vykdymas: kuo labiau priklauso, tuo aukštesnį reikalavimą galima nustatyti; ši aplinkybė nesiejama su skuba, ypač kai ją sukėlė pats pirkimo vykdytojas",
      bendra: { a: "MET", p: "11.3" } },
    met_fin_sektorius: { apie: "sektoriaus ypatumai ir rinkoje veikiančių tiekėjų esamas finansinis pajėgumas - skirtinguose sektoriuose ta pati rodiklio reikšmė gali reikšti skirtingą situaciją",
      bendra: { a: "MET", p: "11.4" } },
    met_dalims: { apie: "kai pirkimo objektas skaidomas į dalis, kvalifikacijos reikalavimai nustatomi kiekvienai daliai atskirai ir gali skirtis",
      bendra: { a: "MET", p: "7.2" } },
    met_finansiniai_veiksniai: { apie: "finansiniai reikalavimai priklauso nuo sutarties trukmės ir vertės (ilgalaikei - pagal didžiausią metinę vertę), apmokėjimo sąlygų, priklausomybės nuo sutarties ir sektoriaus: kuo ilgesnė sutartis ir dažnesnis apmokėjimas, tuo žemesnis reikalavimas",
      bendra: { a: "MET", p: "11" } },
    met_apyvarta: { apie: "metinės pajamos: daugiausia 3 paskutinių finansinių metų (paprastai 1); ne daugiau kaip 2 kartus didesnės už numatomą pirkimo vertę, išskyrus pagrįstus atvejus (priežastys nurodomos pirkimo dokumentuose ar ataskaitoje); skaidant į dalis - kiekvienai daliai",
      bendra: { a: "MET", p: "12" } },
    met_apyvarta_bendros: { apie: "mažos vertės sutarčiai paprastai nenustatoma; trumpalaikei vidutinės ar didelės vertės - ne daugiau kaip 2 kartus vertės; ilgalaikei - pagal didžiausią metinę vertę (36 mėn. tolygiai vykdomai - apie 0,2-0,7 visos vertės, bet ne daugiau kaip 2 kartus didžiausios metinės vertės)",
      bendra: { a: "MET", p: "12.1" } },
    met_mokumas: { apie: "bendrojo mokumo koeficientas (nuosavas kapitalas / įsipareigojimai) - reikšmė nuo 0,5 iki 2; rekomenduojama didelės vertės ilgalaikei sutarčiai",
      bendra: { a: "MET", p: "13.1" } },
    met_einamasis_likvidumas: { apie: "einamojo likvidumo koeficientas - reikšmė nuo 0,5 iki 1,5; rekomenduojama didelės vertės trumpalaikei ar ilgalaikei sutarčiai",
      bendra: { a: "MET", p: "13.2" } },
    met_kritinis_likvidumas: { apie: "kritinio likvidumo koeficientas - reikšmė nuo 0,5 iki 1,5; rekomenduojama didelės vertės trumpalaikei sutarčiai",
      bendra: { a: "MET", p: "13.3" } },
    met_draudimas: { apie: "profesinės civilinės atsakomybės draudimas - kvalifikacijos reikalavimas tik kai teisės aktai įpareigoja draustis (advokatai, antstoliai, auditoriai, notarai ir kt.); kai privaloma apdrausti pagal konkrečią sutartį - tai sutarties vykdymo sąlyga",
      bendra: { a: "MET", p: "14" } },
    met_patirtis: { apie: "patirties reikšmė (vertė, kiekis, apimtis) paprastai ne daugiau kaip 0,7 numatomos vertės, kiekio ar apimties; vertė eurais be PVM",
      bendra: { a: "MET", p: "16" } },
    met_patirtis_darbai: { apie: "darbai: per paskutinius 5 metus, savo jėgomis, svarbiausių darbų atlikimas ir rezultatai tinkami; laikotarpį galima ilginti dėl konkurencijos",
      bendra: { a: "MET", p: "16.1" } },
    met_patirtis_prekes_paslaugos: { tikrinta: "2026-10-07", apie: "prekės ir paslaugos: per paskutinius 3 metus, savo jėgomis; „tinkamai“ reikalauti galima, bet neprivaloma; laikotarpį galima ilginti, jei to reikia tinkamai konkurencijai užtikrinti (objektas išskirtinis, panašūs įsigyjami retai, per 3 metus patenka itin mažai tiekėjų) - tiek, kad konkurencijos pakaktų, įvertinus patirties aktualumą",
      bendra: { a: "MET", p: "16.2" } },
    met_patirtis_misrus: { apie: "perkant skirtingų rūšių objektus - atskiri patirties reikalavimai kiekvienam",
      bendra: { a: "MET", p: "16.3" } },
    met_technikos_specialistai: { apie: "technikos specialistai ir techninės organizacijos: privalomas jų skaičius nenustatomas, negalima reikalauti, kad būtų konkrečioje vietoje",
      bendra: { a: "MET", p: "17" } },
    met_iranga: { apie: "įranga ir kokybės užtikrinimo priemonės: paprastai nenustatomas privalomas kiekis; jei priemones tiekėjas įsigis tik laimėjęs - reikalaujama tik aprašymo ir įrodymų, kad galės jas gauti",
      bendra: { a: "MET", p: "18" } },
    met_personalas: { apie: "personalo išsilavinimas ir kvalifikacija: nurodomos kompetencijos, ne specialistų skaičius (tas pats asmuo gali atlikti kelias funkcijas); patirtį skaičiuoti faktinę, nurodant kaip; išsilavinimas - tik pagal objekto specifiką; kai kvalifikaciją patvirtina atestatas - atskiras išsilavinimo ar patirties reikalavimas nenustatomas",
      bendra: { a: "MET", p: "21" } },
    met_darbuotoju_skaicius: { apie: "vidutinis metinis darbuotojų skaičius - tik ilgalaikei ar didelės vertės sutarčiai, kai stabilus personalo skaičius svarbus tinkamam įvykdymui",
      bendra: { a: "MET", p: "23" } },
    met_irankiai: { apie: "įrankiai, įrenginiai ir techninės priemonės - tik paslaugų ir darbų pirkimuose; paprastai konkrečių nenurodoma ir skaičius nenustatomas",
      bendra: { a: "MET", p: "24" } },
    met_prekiu_kokybe: { apie: "reikalavimas, kad tiekiamų prekių kokybė atitiktų nurodytas specifikacijas ir standartus (patvirtina oficialios kokybės kontrolės institucijos) - tik kai būtina įsitikinti tiekėjo kvalifikacija ir tai nėra techninės specifikacijos reikalavimas",
      bendra: { a: "MET", p: "26" } },

    // ---- Žalieji pirkimai
    zalieji: { apie: "aplinkos apsaugos kriterijų taikymas žaliuosiuose pirkimuose",
      bendra: { a: "ZALIEJI" } },
    // Aprašo 4 p.: pirkimas žaliasis, kai rengiant TS, kvalifikacijos reikalavimus, vertinimo kriterijus
    // ar sutarties sąlygas produktas tenkina BENT VIENĄ 4.1-4.4 papunktį. Žaliojo pirkimo požymis
    // savaime NEREIŠKIA, kad tiekėjui keliamas ISO 14001 ar kitas kvalifikacijos reikalavimas.
    zal_zaliasis: { apie: "pirkimas laikomas žaliuoju, kai rengiant techninę specifikaciją, kvalifikacijos reikalavimus, vertinimo kriterijus ar sutarties sąlygas produktas tenkina bent vieną Aprašo 4.1-4.4 papunktį",
      bendra: { a: "ZALIEJI", p: "4" } },
    zal_produktu_sarasas: { apie: "produktas yra Aprašo 1 priedo sąraše ir atitinka visus jam nustatytus minimalius aplinkos apsaugos kriterijus (2 priedas)",
      bendra: { a: "ZALIEJI", p: "4.1" } },
    zal_zenklas: { apie: "produktas atitinka I tipo ekologinio ženklo reikalavimus (LST EN ISO 14024) ir paženklintas tokiu ženklu arba kitu lygiaverčiu įrodymu",
      bendra: { a: "ZALIEJI", p: "4.2" } },
    zal_vadyba: { apie: "paslaugai ar darbui, kurio nėra produktų sąraše, tiekėjas taiko aplinkos apsaugos vadybos sistemą (LST EN ISO 14001, EMAS ar kitą pagal Europos ar tarptautinius standartus); kiti lygiaverčiai įrodymai priimami supaprastintuose ir socialinių bei kitų specialiųjų paslaugų pirkimuose, kitais atvejais - tik jei tiekėjas dėl nuo jo nepriklausančių objektyvių priežasčių negali laiku pateikti sertifikatų",
      bendra: { a: "ZALIEJI", p: "4.3" } },
    zal_nematerialios: { apie: "žaliuoju laikomas ir tik nematerialaus pobūdžio paslaugų pirkimas be reikšmingo neigiamo poveikio aplinkai (pvz., programavimo ir informacinių sistemų priežiūros, audito, teisinės, konsultavimo, mokymų paslaugos) ir programinės įrangos, licencijų pirkimas",
      bendra: { a: "ZALIEJI", p: "4.4.3" } },
    zal_savi_kriterijai: { apie: "pirkimo vykdytojas gali pats nustatyti su pirkimo objektu susijusius aplinkos apsaugos kriterijus pagal Aprašo aplinkosauginius principus (mažiau išteklių, energijos, pavojingų medžiagų; ilgaamžiškumas; perdirbimas)",
      bendra: { a: "ZALIEJI", p: "4.4.4" } },
    zal_lygiaverciai: { apie: "lygiaverčiai aplinkos apsaugos vadybos įrodymai - tiekėjo taikomų priemonių aprašymas, atitinkantis Aprašo 10.1-10.6 papunkčius (politika, reikšmingi aspektai, tikslai, stebėsena, avarijų planas, kontrolė)",
      bendra: { a: "ZALIEJI", p: "10" } },
    /* Žaliųjų reikalavimų variklis (shared/zalieji.js): perskaityta e-tar 2026-12-21, Aprašo redakcija nuo 2026-05-11 */
    zal_orientacinis: { tikrinta: "2026-12-21", apie: "produkto nėra produktų sąraše, bet jis patenka į orientacinį aplinkosauginių ir aplinkai palankių prekių bei paslaugų sąrašą pagal Komisijos įgyvendinimo reglamentą (ES) 2015/2174",
      bendra: { a: "ZALIEJI", p: "4.4.1" } },
    zal_inovacija: { tikrinta: "2026-12-21", apie: "produkto nėra produktų sąraše, bet perkama inovacija - naujas arba iš esmės pagerintas produktas, paslauga ar procesas, darantis kuo mažesnę neigiamą įtaką aplinkai, palyginti su rinkoje esančiais",
      bendra: { a: "ZALIEJI", p: "4.4.2" } },
    zal_neskelbiami: { tikrinta: "2026-12-21", apie: "vykdant neskelbiamas derybas ar neskelbiamą mažos vertės pirkimą minimalūs aplinkos apsaugos kriterijai taikomi pasirinktinai: žaliasis pirkimas vykdomas pagal bet kurį Aprašo 4 punkto papunktį, nesvarbu, ar produktas yra produktų sąraše",
      bendra: { a: "ZALIEJI", p: "5" } },
    zal_pakuote: { tikrinta: "2026-12-21", apie: "produktų sąraše esančios prekės antrinė pakuotė turi atitikti pakuotėms nustatytus minimalius aplinkos apsaugos kriterijus, nebent tai prieštarauja higienos normoms",
      bendra: { a: "ZALIEJI", p: "6" } },
    zal_didesne_dalis: { tikrinta: "2026-12-21", apie: "kai Aprašo 4.2, 4.3 ar 4.4.4 papunkčių reikalavimai taikomi tik daliai pirkimo objekto, pirkimas yra žaliasis, jeigu tos dalies vertė sudaro daugiau kaip 50 procentų visos pirkimo vertės",
      bendra: { a: "ZALIEJI", p: "7" } },
    zal_kuro_isimtis: { tikrinta: "2026-12-21", apie: "kai kuro ar degalų, atitinkančių minimalius kriterijus, negalima pritaikyti turimai įrangai ar technikai, jų nėra rinkoje arba pirkimas būtų ekonomiškai neracionalus, žaliasis pirkimas gali būti vykdomas pagal kitą Aprašo 4 punkto papunktį",
      bendra: { a: "ZALIEJI", p: "7¹" } },
    zal_maisto_dalis: { tikrinta: "2026-12-21", apie: "per kalendorinius metus ne mažiau kaip 30 procentų perkamų maisto produktų kiekio turi atitikti ekologinės gamybos kriterijų (Aprašo 2 priedo 8.1.1 papunktis)",
      bendra: { a: "ZALIEJI", p: "7²" } },
    zal_irodymai: { tikrinta: "2026-12-21", apie: "galimi atitiktį žaliojo pirkimo reikalavimams įrodantys dokumentai: techniniai dokumentai, deklaracijos, bandymų protokolai, aplinkosauginė produkto deklaracija, nepriklausomos šalies sertifikatas ar kitas lygiavertis dokumentas",
      bendra: { a: "ZALIEJI", p: "9" } },
    zal_statybos_irodymai: { tikrinta: "2026-12-21", apie: "perkant pastatų statybos darbus, medžiagų ir kitų produktų (Aprašo 2 priedo XIII-XVI skyriai) atitiktį pagrindžiančius dokumentus tiekėjas pateikia statybos darbų sutarties vykdymo metu",
      bendra: { a: "ZALIEJI", p: "9¹" } },
    zal_kriterijai: { tikrinta: "2026-12-21", apie: "minimalūs aplinkos apsaugos kriterijai pagal produktų grupes",
      bendra: { a: "ZALIEJI", priedas: "2" } },
    zal_pareiga: { tikrinta: "2026-12-21", apie: "pirkimuose taikomi aplinkos apsaugos kriterijai, išskyrus nutarime nurodytas išimtis: žodžiu sudaromas sutartis, užsienyje vykdomus vystomojo bendradarbiavimo projektus, tam tikrus krašto apsaugos maisto pirkimus ir valstybės rezervo atsargas",
      bendra: { a: "ZALTIKSLAI", p: "1" } },
    enefekt_prekes: { tikrinta: "2026-12-21", apie: "tvarkos aprašo priede nurodytos prekės (išskyrus padangas) turi atitikti vieną iš dviejų aukščiausių energijos vartojimo efektyvumo klasių, prieinamų Europos Sąjungos rinkoje; kai klasių nėra, - ekologinio projektavimo reglamentų kriterijus",
      bendra: { a: "ENEFEKT", p: "4.2.1" } },
    enefekt_padangos: { tikrinta: "2026-12-21", apie: "padangos turi atitikti aukščiausią degalų naudojimo efektyvumo klasę, prieinamą Europos Sąjungos rinkoje; išimtis - dėl saugos ar visuomenės sveikatos",
      bendra: { a: "ENEFEKT", p: "4.2.2" } },
    enefekt_paslaugos: { tikrinta: "2026-12-21", apie: "perkant paslaugas, darbus ar koncesijas reikalavimai taikomi tik naujoms sąraše nurodytoms prekėms, kurias tiekėjas įsigyja sutarčiai vykdyti",
      bendra: { a: "ENEFEKT", p: "4.3" } },
    enefekt_nukrypimas: { tikrinta: "2026-12-21", apie: "nuo energijos efektyvumo reikalavimų galima nukrypti nustatytais atvejais (viešasis saugumas, reikiamos klasės rinkoje nėra, techninis nesuderinamumas)",
      bendra: { a: "ENEFEKT", p: "5" } },
    enefekt_mazos_vertes: { tikrinta: "2026-12-21", apie: "mažos vertės pirkimuose energijos efektyvumo reikalavimai yra rekomendaciniai",
      bendra: { a: "ENEFEKT", p: "11" } },
    enefekt_analize: { tikrinta: "2026-12-21", apie: "nukrypimas nuo energijos efektyvumo reikalavimų pagrindžiamas rašytine analize",
      bendra: { a: "ENEFEKT", p: "13" } },
    // Metodikos 22 p. - aplinkos apsaugos vadybos priemonės kaip TECHNINIO pajėgumo reikalavimas.
    met_aplinkos_vadyba: { apie: "aplinkos apsaugos vadybos priemonės, kurias tiekėjas galės taikyti vykdydamas sutartį: nurodomos konkrečios priemonės, ne reikalaujama sistema ar standartas; detalaus priemonių plano su pasiūlymu nereikalaujama",
      bendra: { a: "MET", p: "22" } },
    // Techninė specifikacija pagal sąvoką apima ir produkto poveikio aplinkai ir klimatui rodiklius.
    ts_savoka: { apie: "techninė specifikacija - produktui ar paslaugai apibūdinti reikalingi duomenys, tarp jų poveikio aplinkai ir klimatui rodikliai",
      PI: { a: "PI", s: 2, d: 27 }, VPI: { a: "VPI", s: 2, d: 34 } },

    /* ---- Taisyklių variklis (shared/taisykles.js, A3) ir skelbimo parengties patikra (A4). Perskaityta e-tar
       aktualioje redakcijoje 2026-09-26 (laukas `tikrinta`). Trumpiausių terminų SKAIČIAI - taisykles.js lentelėje,
       kiekviena eilutė nurodo šiuos raktus. */
    tarptautinis_pirkimas: { tikrinta: "2026-09-26", apie: "tarptautinis pirkimas - numatoma vertė be PVM lygi arba viršija direktyvos ribas (Europos Komisija jas peržiūri kas 2 metus); socialinėms ir kitoms specialiosioms paslaugoms - atskira riba",
      PI: { a: "PI", s: 12, d: 1 }, VPI: { a: "VPI", s: 4, d: 1 } },
    specialiosios_paslaugos: { tikrinta: "2026-11-07", apie: "kai perkamos įstatymo priede nurodytos socialinės ir kitos specialiosios paslaugos, tarptautinio pirkimo riba - atskira, didesnė už prekių ir kitų paslaugų",
      PI: { a: "PI", s: 12, d: 1, p: 2, apie: "kai perkamos įstatymo 4 priede nurodytos socialinės ir kitos specialiosios paslaugos, tarptautiniu pirkimu laikomas pirkimas, kurio numatoma vertė be PVM lygi 1 000 000 Eur arba ją viršija" },
      VPI: { a: "VPI", s: 4, d: 1, p: 2, apie: "kai perkamos įstatymo 2 priede nurodytos socialinės ir kitos specialiosios paslaugos, tarptautiniu pirkimu laikomas pirkimas, kurio numatoma vertė be PVM lygi 750 000 Eur arba ją viršija" } },
    supaprastintas_pirkimas: { tikrinta: "2026-09-26", apie: "supaprastintas pirkimas - numatoma vertė mažesnė už tarptautinio pirkimo ribas, taip pat dalių išimties pirkimas",
      PI: { a: "PI", s: 12, d: 2 }, VPI: { a: "VPI", s: 4, d: 2 } },
    mazos_vertes_pirkimas: { tikrinta: "2026-09-26", apie: "mažos vertės pirkimas - supaprastintas pirkimas, kai prekių ar paslaugų numatoma vertė mažesnė kaip 70 000 Eur, darbų - mažesnė kaip 174 000 Eur (be PVM), taip pat dalių išimties pirkimas",
      PI: { a: "PI", s: 12, d: 3 }, VPI: { a: "VPI", s: 4, d: 3 } },
    centrines_valdzios: { tikrinta: "2026-09-26", apie: "centrinės valdžios institucija - perkančioji organizacija, įrašyta į Vyriausybės įgaliotos institucijos patvirtintą centrinių valstybinio administravimo subjektų sistemai priklausančių perkančiųjų organizacijų sąrašą",
      VPI: { a: "VPI", s: 2, d: 6 } },
    centrines_valdzios_sarasas: { tikrinta: "2026-09-27", apie: "sąrašas, kurį nurodo centrinės valdžios institucijos sąvoka (suvestinė redakcija nuo 2024-02-07): ministerijos, įstaigos prie jų, Seimui ir Vyriausybei atskaitingos institucijos, teismai, kariuomenė ir kt.; UAB EPSO-G, LITGRID AB, AB Amber Grid ir UAB Energy cells jame nėra",
      VPI: { a: "CVA" } },
    verte_dalims: { tikrinta: "2026-09-26", apie: "perkant dalimis, į numatomą vertę įskaičiuojamos visos dalys, o taikomos nuostatos parenkamos pagal bendrą visų dalių vertę",
      PI: { a: "PI", s: 13, d: 7 }, VPI: { a: "VPI", s: 5, d: 7 } },
    dalys_supaprastintai: { tikrinta: "2026-09-26", apie: "nors vertė lygi tarptautinio pirkimo ribai ar ją viršija, atskiroms dalims (prekių ir paslaugų - mažesnėms kaip 80 000 Eur, darbų - mažesnėms kaip 1 000 000 Eur) galima atlikti supaprastintą pirkimą, jei tokių dalių bendra vertė ne didesnė kaip 20 procentų visų dalių vertės",
      PI: { a: "PI", s: 13, d: 8 }, VPI: { a: "VPI", s: 5, d: 8 } },
    dalys_mazos_vertes: { tikrinta: "2026-09-26", apie: "nors vertė lygi mažos vertės pirkimo ribai ar ją viršija, atskiroms dalims, kurių bendra vertė mažesnė kaip 70 000 Eur (prekės, paslaugos) ar 174 000 Eur (darbai), galima atlikti mažos vertės pirkimą",
      PI: { a: "PI", s: 13, d: 9 }, VPI: { a: "VPI", s: 5, d: 9 } },
    terminas_pakankamas: { tikrinta: "2026-09-26", apie: "paraiškų ir pasiūlymų terminas turi būti pakankamas, ne trumpesnis už įstatyme nustatytus trumpiausius ir atsižvelgiantis į pirkimo sudėtingumą",
      PI: { a: "PI", s: 53, d: 1 }, VPI: { a: "VPI", s: 40, d: 1 } },
    terminas_nuo: { tikrinta: "2026-09-26", apie: "trumpiausi terminai skaičiuojami nuo skelbimo apie tarptautinį pirkimą išsiuntimo Europos Sąjungos leidinių biurui, nuo skelbimo apie supaprastintą pirkimą paskelbimo CVP IS arba nuo kvietimo išsiuntimo tiekėjams dienos",
      PI: { a: "PI", s: 53, d: 2 }, VPI: { a: "VPI", s: 40, d: 2 } },
    terminas_ak: { tikrinta: "2026-09-26", apie: "atviro konkurso pasiūlymų terminas - ne trumpesnis kaip 35 dienos (tarptautinis pirkimas) ar 12 dienų (supaprastintas pirkimas)",
      PI: { a: "PI", s: 70, d: 1 }, VPI: { a: "VPI", s: 60, d: 1 } },
    terminas_ak_orientacinis: { tikrinta: "2026-09-26", apie: "paskelbus reguliarų orientacinį skelbimą (PĮ) ar išankstinį informacinį skelbimą (VPĮ) atviro konkurso terminą galima sutrumpinti iki 15 dienų (tarptautinis) ar 7 dienų (supaprastintas)",
      PI: { a: "PI", s: 70, d: 2 }, VPI: { a: "VPI", s: 60, d: 2 } },
    terminas_ak_skuba: { tikrinta: "2026-09-26", apie: "skubos atveju pagreitinta atviro konkurso procedūra: ne trumpiau kaip 15 dienų (tarptautinis) ar 7 dienos (supaprastintas), priežastys nurodomos skelbime",
      PI: { a: "PI", s: 70, d: 3 }, VPI: { a: "VPI", s: 60, d: 3 } },
    terminas_ak_el: { tikrinta: "2026-09-26", apie: "kai skelbime nurodyta, kad pasiūlymai teikiami elektroninėmis priemonėmis, atviro konkurso terminą galima sutrumpinti 5 dienomis (tarptautinis) ar 3 dienomis (supaprastintas)",
      PI: { a: "PI", s: 70, d: 4 }, VPI: { a: "VPI", s: 60, d: 4 } },
    terminas_rk: { tikrinta: "2026-09-26", apie: "riboto konkurso paraiškų terminas - ne trumpesnis kaip 30 dienų (tarptautinis pirkimas) ar 10 dienų (supaprastintas pirkimas)",
      PI: { a: "PI", s: 72, d: 2 }, VPI: { a: "VPI", s: 62, d: 2 } },
    terminas_rk_trumpinimas: { tikrinta: "2026-09-26", apie: "riboto konkurso paraiškų terminą galima sutrumpinti iki 15 dienų (tarptautinis) ar 7 dienų (supaprastintas): PĮ - perkančiojo subjekto vertinimu pagrįstais atvejais, VPĮ - skubos atveju taikant pagreitintą procedūrą",
      PI: { a: "PI", s: 72, d: 3 }, VPI: { a: "VPI", s: 62, d: 7 } },
    terminas_sd: { tikrinta: "2026-09-26", apie: "skelbiamų derybų paraiškų terminas - ne trumpesnis kaip 30 dienų (tarptautinis pirkimas) ar 10 dienų (supaprastintas pirkimas)",
      PI: { a: "PI", s: 74, d: 2 }, VPI: { a: "VPI", s: 65, d: 2 } },
    terminas_sd_trumpinimas: { tikrinta: "2026-09-26", apie: "skelbiamų derybų paraiškų terminą galima sutrumpinti iki 15 dienų (tarptautinis) ar 7 dienų (supaprastintas): PĮ - pagrįstais atvejais, VPĮ - taikant riboto konkurso nuostatas (skubos atveju)",
      PI: { a: "PI", s: 74, d: 3 }, VPI: { a: "VPI", s: 65, d: 4 } },
    // PĮ ir VPĮ normos skiriasi - kiekvienam režimui savas aprašas (perskaityta e-tar 2026-10-28; iki tol vienas tekstas apie abu
    // įstatymus, todėl PĮ subjektui PP-graphs rodė ir VPĮ terminus su PĮ nuoroda)
    terminas_sd_pirminiai: { tikrinta: "2026-10-28", apie: "pirminių pasiūlymų pateikimo terminas skaičiuojamas nuo kvietimų pateikti pasiūlymus išsiuntimo; trumpiausias terminas priklauso nuo įstatymo ir pirkimo rūšies",
      PI: { a: "PI", s: 74, d: 4, apie: "pirminių pasiūlymų pateikimo terminą perkantysis subjektas gali susiderinti su atrinktais kandidatais, jeigu visi jie turės tiek pat laiko pasiūlymams parengti ir pateikti; nesusiderinus - ne trumpesnis kaip 10 dienų (tarptautinis pirkimas) ar 7 dienos (supaprastintas pirkimas) nuo kvietimų pateikti pasiūlymus išsiuntimo" },
      VPI: { a: "VPI", s: 65, d: 3, apie: "pirminių pasiūlymų pateikimo terminas - ne trumpesnis kaip 30 dienų (tarptautinis pirkimas) ar 10 dienų (supaprastintas pirkimas) nuo kvietimų pateikti pasiūlymus išsiuntimo" } },
    sd_be_paraisku: { tikrinta: "2026-11-04", apie: "atlikdamas supaprastintą pirkimą skelbiamų derybų būdu, pirkimo vykdytojas gali neprašyti paraiškų ir leisti visiems tiekėjams pateikti pirminius pasiūlymus",
      PI: { a: "PI", s: 73, d: 2 }, VPI: { a: "VPI", s: 64, d: 1 } },
    // Perskaityta e-tar 2026-10-20 (PP-salygos 1 žingsnio teiginiai apie paraiškų etapą ir derybas; naudotojo sprendimas - patikrinti)
    sd_paraiskos: { tikrinta: "2026-10-20", apie: "skelbiamų derybų būdu paraišką gali pateikti kiekvienas suinteresuotas tiekėjas, o pirminius pasiūlymus teikia tik perkančiojo subjekto pakviesti kandidatai",
      PI: { a: "PI", s: 73, d: 2 }, VPI: { a: "VPI", s: 64, d: 1, apie: "skelbiamų derybų būdu paraišką gali pateikti kiekvienas suinteresuotas tiekėjas, o pirminius pasiūlymus teikia tik perkančiosios organizacijos pakviesti kandidatai" } },
    // Perskaityta e-tar 2026-12-07 (ketvirtas pilotas, PP-protocol kvietimas teikti pirminius pasiūlymus): 73 str. 3 d. 4 p. ir 5 priedo 1 p.
    kvietimas_pasiulymams: { tikrinta: "2026-12-07", apie: "skelbiamose derybose atrinkti kandidatai vienu metu raštu kviečiami pateikti pasiūlymus; kvietime pateikiama įstatymo 5 priedo 1 punkte nurodyta informacija: pirkimo dokumentų interneto adresas, nuoroda į skelbimą, konfidencialios informacijos apsaugos reikalavimai (jei taikoma), pasiūlymo pateikimo termino pabaiga, adresas ir kalba (kalbos), papildomi dokumentai (jei reikia), vertinimo kriterijų lyginamieji svoriai (jei nenurodyti kituose pirkimo dokumentuose), kita reikalinga informacija",
      PI: { a: "PI", s: 73, d: 3, p: 4 }, VPI: { a: "VPI", s: 64, d: 3, p: 4, apie: "skelbiamose derybose atrinkti kandidatai vienu metu raštu kviečiami pateikti pirminius pasiūlymus; kvietime pateikiama įstatymo 3 priedo 1 punkte nurodyta informacija" } },
    // Perskaityta e-tar 2026-12-14 (penktas pilotas, 2 dalis): galutiniams skelbiamų derybų pasiūlymams techninių duomenų vertinimo pirma kainos
    // (PĮ 64 str. 7 d., VPĮ 55 str. 7 d. - en_techniniai_pirma) gali būti netaikoma
    sd_galutiniai_kartu: { tikrinta: "2026-12-14", apie: "skelbiamose derybose vertinant pasiūlymus, kuriuose nurodytos galutinės kainos ar sąnaudos ir galutiniai pagal kainos ar sąnaudų ir kokybės santykį vertinami duomenys, reikalavimas pirma vertinti tik techninius duomenis gali būti netaikomas",
      PI: { a: "PI", s: 73, d: 5 }, VPI: { a: "VPI", s: 64, d: 5 } },
    derybos_derasi: { tikrinta: "2026-10-20", apie: "derybų procedūrose perkantysis subjektas derasi su kiekvienu tiekėju dėl jų pateiktų pirminių ir vėlesnių pasiūlymų ir pirkimo sutarties sąlygų",
      PI: { a: "PI", s: 75, d: 2 } },
    derybos_galima_nesiderti: { tikrinta: "2026-10-20", apie: "perkantysis subjektas gali nesiderėti ir sudaryti pirkimo sutartį su pirminį pasiūlymą pateikusiu tiekėju, jeigu apie tokią galimybę nurodė skelbime apie pirkimą, kvietime patvirtinti susidomėjimą ar kituose pirkimo dokumentuose",
      PI: { a: "PI", s: 75, d: 3 } },
    ak_derybos_draudziamos: { tikrinta: "2026-10-20", apie: "atliekant pirkimą atviro konkurso būdu, derybos tarp pirkimo vykdytojo ir tiekėjų draudžiamos",
      PI: { a: "PI", s: 69, d: 5 }, VPI: { a: "VPI", s: 59, d: 5 } },
    // Perskaityta e-tar 2026-10-27 (PP-negotiation naujo darbuotojo patikra, K6 ir D1)
    ribotas_derybos_draudziamos: { tikrinta: "2026-10-27", apie: "ribotame konkurse derybos tarp pirkimo vykdytojo ir tiekėjų draudžiamos",
      PI: { a: "PI", s: 71, d: 5 }, VPI: { a: "VPI", s: 61, d: 5 } },
    derybos_neatskleisti: { tikrinta: "2026-10-27", apie: "derybų metu tretiesiems asmenims negalima atskleisti jokios iš tiekėjo gautos informacijos be tiekėjo sutikimo, kuriame nurodyta, kokią informaciją leidžiama atskleisti",
      PI: { a: "PI", s: 75, d: 1, p: 1 }, VPI: { a: "VPI", s: 66, d: 1, p: 1 } },
    terminas_kd: { tikrinta: "2026-09-26", apie: "konkurencinio dialogo paraiškų terminas - ne trumpesnis kaip 30 dienų (tarptautinis pirkimas) ar 10 dienų (supaprastintas pirkimas)",
      PI: { a: "PI", s: 77, d: 2 }, VPI: { a: "VPI", s: 69, d: 2 } },
    terminas_kd_trumpinimas: { tikrinta: "2026-09-26", apie: "konkurencinio dialogo paraiškų terminą perkančiojo subjekto vertinimu pagrįstais atvejais galima sutrumpinti iki 15 dienų (tarptautinis) ar 7 dienų (supaprastintas)",
      PI: { a: "PI", s: 77, d: 3 } },
    terminas_ip: { tikrinta: "2026-09-26", apie: "inovacijų partnerystės paraiškų terminas - ne trumpesnis kaip 30 dienų (tarptautinis pirkimas) ar 10 dienų (supaprastintas pirkimas)",
      PI: { a: "PI", s: 82, d: 2 }, VPI: { a: "VPI", s: 74, d: 2 } },
    terminas_ip_trumpinimas: { tikrinta: "2026-09-26", apie: "inovacijų partnerystės paraiškų terminą perkančiojo subjekto vertinimu pagrįstais atvejais galima sutrumpinti iki 15 dienų (tarptautinis) ar 7 dienų (supaprastintas)",
      PI: { a: "PI", s: 82, d: 3 } },
    skelbimo_virsenybe: { tikrinta: "2026-09-26", apie: "skelbimas apie pirkimą yra pirkimo dokumentų dalis; jei jo informacija neatitinka kitų pirkimo dokumentų, teisinga laikoma skelbime nurodyta informacija",
      PI: { a: "PI", s: 48, d: 3 }, VPI: { a: "VPI", s: 35, d: 3 } },
    dokumentu_kalba: { tikrinta: "2026-09-26", apie: "pirkimo dokumentai rengiami vadovaujantis Valstybinės kalbos įstatymu",
      PI: { a: "PI", s: 48, d: 5 }, VPI: { a: "VPI", s: 35, d: 5 } },
    ebvpd_dokumentuose: { tikrinta: "2026-09-26", apie: "pirkimo dokumentuose nurodomas pašalinimo pagrindų nebuvimą ir kvalifikaciją patvirtinančių dokumentų sąrašas ir informacija, kad tiekėjas turi pateikti EBVPD",
      PI: { a: "PI", s: 48, d: 2, p: 5 }, VPI: { a: "VPI", s: 35, d: 2, p: 5 } },
    ts_dokumentuose: { tikrinta: "2026-09-26", apie: "pirkimo dokumentuose turi būti techninė specifikacija",
      PI: { a: "PI", s: 48, d: 2, p: 9 }, VPI: { a: "VPI", s: 35, d: 2, p: 10 } },
    sutartis_dokumentuose: { tikrinta: "2026-09-26", apie: "pirkimo dokumentuose nurodomos siūlomos pirkimo sutarties sąlygos ir (arba) sutarties projektas, jeigu jis parengtas",
      PI: { a: "PI", s: 48, d: 2, p: 13 }, VPI: { a: "VPI", s: 35, d: 2, p: 14 } },
    terminas_dokumentuose: { tikrinta: "2026-09-26", apie: "pirkimo dokumentuose nurodoma pasiūlymų pateikimo termino pabaiga, vieta ir būdas",
      PI: { a: "PI", s: 48, d: 2, p: 19 }, VPI: { a: "VPI", s: 35, d: 2, p: 20 } },
    // Privalomi pirkimo dokumentų elementai (shared/privalomi-elementai.js) - PĮ 48 str. 2 d. ir VPĮ 35 str. 2 d., e-tar 2026-10-07.
    // VPĮ turi papildomą 9 p. (neskaidymo į dalis pagrindimas), todėl nuo jo VPĮ punktų numeriai vienetu didesni; PĮ 31 p. VPĮ atitikmens neturi.
    dok_rengimas: { tikrinta: "2026-10-07", apie: "pirkimo dokumentuose nurodomi pasiūlymų rengimo reikalavimai",
      PI: { a: "PI", s: 48, d: 2, p: 1 }, VPI: { a: "VPI", s: 35, d: 2, p: 1 } },
    dok_pasalinimas_kvalifikacija: { tikrinta: "2026-10-07", apie: "pirkimo dokumentuose nurodomi tiekėjų pašalinimo pagrindai, kvalifikacijos reikalavimai ir, jeigu taikytina, kokybės vadybos ar aplinkos apsaugos vadybos sistemos standartai",
      PI: { a: "PI", s: 48, d: 2, p: 2 }, VPI: { a: "VPI", s: 35, d: 2, p: 2 } },
    dok_teise_verstis: { tikrinta: "2026-10-07", apie: "pirkimo dokumentuose nurodoma, kad jeigu kvalifikacija dėl teisės verstis veikla nebuvo tikrinama ar tikrinama ne visa apimtimi, tiekėjas įsipareigoja, kad sutartį vykdys tik tokią teisę turintys asmenys",
      PI: { a: "PI", s: 48, d: 2, p: 3 }, VPI: { a: "VPI", s: 35, d: 2, p: 3 } },
    dok_nepasalinti: { tikrinta: "2026-10-07", apie: "pirkimo dokumentuose nurodoma informacija apie galimybes nepašalinti iš pirkimo procedūros tiekėjo, neatitinkančio tam tikrų reikalavimų",
      PI: { a: "PI", s: 48, d: 2, p: 6 }, VPI: { a: "VPI", s: 35, d: 2, p: 6 } },
    dok_nesudaryti: { tikrinta: "2026-10-07", apie: "pirkimo dokumentuose nurodoma, kad galima nuspręsti nesudaryti sutarties, jeigu ekonomiškai naudingiausias pasiūlymas neatitinka aplinkos apsaugos, socialinės ir darbo teisės įpareigojimų",
      PI: { a: "PI", s: 48, d: 2, p: 7 }, VPI: { a: "VPI", s: 35, d: 2, p: 7 } },
    dok_kriterijai: { tikrinta: "2026-10-07", apie: "pirkimo dokumentuose nurodomi pasiūlymų vertinimo kriterijai ir sąlygos",
      PI: { a: "PI", s: 48, d: 2, p: 10 }, VPI: { a: "VPI", s: 35, d: 2, p: 11 } },
    dok_teisine_forma: { tikrinta: "2026-10-07", apie: "pirkimo dokumentuose nurodomi teisinės formos reikalavimai, kai reikalaujama, kad laimėjusi tiekėjų grupė įgytų tam tikrą teisinę formą",
      PI: { a: "PI", s: 48, d: 2, p: 14 }, VPI: { a: "VPI", s: 35, d: 2, p: 15 } },
    dok_subtiekimas: { tikrinta: "2026-10-07", apie: "pirkimo dokumentuose nurodomi subtiekimo reikalavimai",
      PI: { a: "PI", s: 48, d: 2, p: 15 }, VPI: { a: "VPI", s: 35, d: 2, p: 16 } },
    dok_alternatyvus: { tikrinta: "2026-10-07", apie: "pirkimo dokumentuose nurodoma, ar leidžiama, neleidžiama ar reikalaujama pateikti alternatyvius pasiūlymus, ir jų reikalavimai",
      PI: { a: "PI", s: 48, d: 2, p: 16 }, VPI: { a: "VPI", s: 35, d: 2, p: 17 } },
    dok_kaina: { tikrinta: "2026-10-07", apie: "pirkimo dokumentuose nurodoma, kaip apskaičiuojama ir išreiškiama kaina ar sąnaudos; į jas įskaitomi visi mokesčiai",
      PI: { a: "PI", s: 48, d: 2, p: 17 }, VPI: { a: "VPI", s: 35, d: 2, p: 18 } },
    dok_uztikrinimas: { tikrinta: "2026-10-07", apie: "pirkimo dokumentuose nurodomi pasiūlymų galiojimo užtikrinimo reikalavimai, jeigu taikytina",
      PI: { a: "PI", s: 48, d: 2, p: 18 }, VPI: { a: "VPI", s: 35, d: 2, p: 19 } },
    dok_paaiskinimai: { tikrinta: "2026-10-07", apie: "pirkimo dokumentuose nurodomi būdai prašyti pirkimo dokumentų paaiškinimų, sužinoti, ar rengiamas susitikimas su tiekėjais, ir būdai patikslinti dokumentus savo iniciatyva",
      PI: { a: "PI", s: 48, d: 2, p: 20 }, VPI: { a: "VPI", s: 35, d: 2, p: 21 } },
    dok_galiojimas: { tikrinta: "2026-10-07", apie: "pirkimo dokumentuose nurodoma data, iki kada turi galioti pasiūlymas, arba galiojimo laikotarpis",
      PI: { a: "PI", s: 48, d: 2, p: 21 }, VPI: { a: "VPI", s: 35, d: 2, p: 22 } },
    dok_susipazinimas: { tikrinta: "2026-10-07", apie: "pirkimo dokumentuose nurodoma susipažinimo su pasiūlymais data (ne elektroninėmis priemonėmis - ir vieta, valanda, minutė)",
      PI: { a: "PI", s: 48, d: 2, p: 22 }, VPI: { a: "VPI", s: 35, d: 2, p: 23 } },
    dok_susipazinimo_procedura: { tikrinta: "2026-10-07", apie: "pirkimo dokumentuose nurodomos susipažinimo su pasiūlymais ir jų nagrinėjimo procedūros",
      PI: { a: "PI", s: 48, d: 2, p: 23 }, VPI: { a: "VPI", s: 35, d: 2, p: 24 } },
    dok_eurais: { tikrinta: "2026-10-07", apie: "pirkimo dokumentuose nurodoma, kad kainos vertinamos eurais, o užsienio valiuta - perskaičiuojama pagal Europos Centrinio Banko (jo neskelbiant - Lietuvos banko) santykį paskutinę pasiūlymų pateikimo termino dieną",
      PI: { a: "PI", s: 48, d: 2, p: 24 }, VPI: { a: "VPI", s: 35, d: 2, p: 25 } },
    dok_kontaktai: { tikrinta: "2026-10-07", apie: "pirkimo dokumentuose nurodomi darbuotojų ar Komisijos narių, įgaliotų palaikyti tiesioginį ryšį su tiekėjais, vardai, pavardės ir kontaktinė informacija",
      PI: { a: "PI", s: 48, d: 2, p: 25 }, VPI: { a: "VPI", s: 35, d: 2, p: 26 } },
    dok_gincai: { tikrinta: "2026-10-07", apie: "pirkimo dokumentuose nurodoma informacija apie atidėjimo termino taikymą ir ginčų nagrinėjimo tvarką",
      PI: { a: "PI", s: 48, d: 2, p: 27 }, VPI: { a: "VPI", s: 35, d: 2, p: 28 } },
    dok_stebetojai: { tikrinta: "2026-10-07", apie: "pirkimo dokumentuose nurodoma, ar į Komisijos posėdžius kviečiami stebėtojai, ir jų dalyvavimo sąlygos",
      PI: { a: "PI", s: 48, d: 2, p: 29 }, VPI: { a: "VPI", s: 35, d: 2, p: 30 } },
    dok_konfidenciali: { tikrinta: "2026-10-07", apie: "pirkimo dokumentuose nurodoma, kad tiekėjas privalo nurodyti, ar pasiūlyme yra konfidencialios informacijos ir kuri informacija konfidenciali",
      PI: { a: "PI", s: 48, d: 2, p: 30 }, VPI: { a: "VPI", s: 35, d: 2, p: 31 } },
    dok_nacsaugumas_patikra: { tikrinta: "2026-10-07", apie: "pirkimo dokumentuose nurodoma, kad jeigu bus atliekama patikra dėl atitikties nacionalinio saugumo interesams, tiekėjas turės pateikti jai reikalingus dokumentus",
      PI: { a: "PI", s: 48, d: 2, p: 33 }, VPI: { a: "VPI", s: 35, d: 2, p: 33 } },
    // Privalomi pirkimo sutarties elementai (shared/sutarties-elementai.js) - PĮ 95 str. 1 d. ir VPĮ 87 str. 2 d., e-tar 2026-10-09.
    // Punktų numeracija sutampa; VPĮ 7 p. papildomai: trukmė su pratęsimu > 6 mėn. - privaloma su mokesčiais nesusijusi kainos peržiūros sąlyga
    // (išskyrus kintamo įkainio ar išlaidų atlyginimo kainodarą). VPĮ 87 str. 1 d. - tipinės VPT sutarčių sąlygos.
    sut_salys: { tikrinta: "2026-10-09", apie: "pirkimo sutartyje nustatomos sutarties šalių teisės ir pareigos",
      PI: { a: "PI", s: 95, d: 1, p: 1 }, VPI: { a: "VPI", s: 87, d: 2, p: 1 } },
    sut_objektas: { tikrinta: "2026-10-09", apie: "pirkimo sutartyje nustatomos perkamos prekės, paslaugos ar darbai, preliminarus, o jeigu įmanoma, - tikslus jų kiekis",
      PI: { a: "PI", s: 95, d: 1, p: 2 }, VPI: { a: "VPI", s: 87, d: 2, p: 2 } },
    sut_kainodara: { tikrinta: "2026-10-09", apie: "pirkimo sutartyje nustatomos kainodaros taisyklės pagal VPT patvirtintą metodiką",
      PI: { a: "PI", s: 95, d: 1, p: 3 }, VPI: { a: "VPI", s: 87, d: 2, p: 3 } },
    sut_mokejimas: { tikrinta: "2026-10-09", apie: "pirkimo sutartyje nustatoma mokėjimo tvarka; mokėjimo laikotarpiai - pagal mokėjimų vėlavimo prevencijos įstatymą",
      PI: { a: "PI", s: 95, d: 1, p: 4 }, VPI: { a: "VPI", s: 87, d: 2, p: 4 } },
    sut_terminai: { tikrinta: "2026-10-09", apie: "pirkimo sutartyje nustatomi sutarties prievolių įvykdymo terminai",
      PI: { a: "PI", s: 95, d: 1, p: 5 }, VPI: { a: "VPI", s: 87, d: 2, p: 5 } },
    sut_uztikrinimas: { tikrinta: "2026-10-09", apie: "pirkimo sutartyje nustatomas sutarties įvykdymo užtikrinimas",
      PI: { a: "PI", s: 95, d: 1, p: 6 }, VPI: { a: "VPI", s: 87, d: 2, p: 6 } },
    // 2026-10-21 (trečioji naujo darbuotojo patikra T3-D3): PĮ 55 str. 1 d. ir VPĮ 42 str. 1 d. (abi - 2022-12-13 įstatymų redakcija) ir CK 6.70 str. 1 d.
    sutarties_uztikrinimo_budai: { tikrinta: "2026-10-21", apie: "gali pareikalauti, kad pasiūlymų galiojimas būtų užtikrinamas, ir privalo pareikalauti, kad pirkimo sutarties įvykdymas būtų užtikrinamas Civilinio kodekso 6.70 straipsnyje nustatytais prievolių įvykdymo užtikrinimo būdais - netesybomis, įkeitimu (hipoteka), laidavimu, garantija, rankpinigiais ar kitais sutartyje numatytais būdais",
      PI: { a: "PI", s: 55, d: 1 }, VPI: { a: "VPI", s: 42, d: 1 } },
    sut_perziura: { tikrinta: "2026-10-09", apie: "pirkimo sutartyje nustatomos sutarties peržiūros sąlygos ar pasirinkimo galimybės, jeigu tai numatoma (VPĮ: trukmė su pratęsimu ilgesnė kaip 6 mėn. - privaloma su mokesčiais nesusijusi kainos peržiūros sąlyga, išskyrus kai perskaičiavimas negalimas, pvz., kintamo įkainio ar išlaidų atlyginimo kainodara)",
      PI: { a: "PI", s: 95, d: 1, p: 7 }, VPI: { a: "VPI", s: 87, d: 2, p: 7 } },
    sut_gincai: { tikrinta: "2026-10-09", apie: "pirkimo sutartyje nustatoma ginčų sprendimo tvarka",
      PI: { a: "PI", s: 95, d: 1, p: 8 }, VPI: { a: "VPI", s: 87, d: 2, p: 8 } },
    sut_nutraukimas: { tikrinta: "2026-10-09", apie: "pirkimo sutartyje nustatomi sutarties nutraukimo atvejai, įskaitant įstatyme nurodytus, ir tvarka",
      PI: { a: "PI", s: 95, d: 1, p: 9 }, VPI: { a: "VPI", s: 87, d: 2, p: 9 } },
    sut_galiojimas: { tikrinta: "2026-10-09", apie: "pirkimo sutartyje nustatomas sutarties galiojimas",
      PI: { a: "PI", s: 95, d: 1, p: 10 }, VPI: { a: "VPI", s: 87, d: 2, p: 10 } },
    sut_subtiekejai: { tikrinta: "2026-10-09", apie: "pirkimo sutartyje nustatomi subtiekėjai, jeigu vykdant sutartį jie pasitelkiami, ir jų keitimo tvarka",
      PI: { a: "PI", s: 95, d: 1, p: 11 }, VPI: { a: "VPI", s: 87, d: 2, p: 11 } },
    sut_atsakingas: { tikrinta: "2026-10-09", apie: "pirkimo sutartyje nustatomas vadovo sprendimu skiriamas asmuo (asmenys), atsakingas už sutarties vykdymą",
      PI: { a: "PI", s: 95, d: 1, p: 12 }, VPI: { a: "VPI", s: 87, d: 2, p: 12 } },
    sut_nacsaugumas: { tikrinta: "2026-10-09", apie: "perkantysis subjektas (perkančioji organizacija), veikiantis nacionaliniam saugumui užtikrinti strategiškai svarbių ūkio sektorių srityse ar laikomas esminiu subjektu, nustato sutarties nutraukimo atvejį, kai Vyriausybė priima sprendimą, kad sutartis neatitinka nacionalinio saugumo interesų",
      PI: { a: "PI", s: 95, d: 3 }, VPI: { a: "VPI", s: 87, d: 4 } },
    // Perskaityta e-tar 2026-12-19: 5 str. - kai pirkėjas yra viešasis subjektas (30 d., iki 60 d. - aiškiai susitarus ir objektyviai pagrindus),
    // 4 str. - tarp ūkio subjektų (iki 60 d., nebent aiškiai susitarta kitaip ir tai nėra nesąžininga kreditoriui).
    mokejimo_laikotarpis: { tikrinta: "2026-12-19", apie: "sutartyje tarp ūkio subjektų mokėjimo laikotarpis - ne ilgesnis kaip 60 kalendorinių dienų, nebent aiškiai susitarta kitaip ir tai nėra nesąžininga kreditoriui",
      PI: { a: "MVPI", s: 4, d: 1 }, VPI: { a: "MVPI", s: 5, d: 3, apie: "kai pirkėjas yra perkančioji organizacija, mokama per 30 kalendorinių dienų nuo sąskaitos gavimo; ilgesnis, bet ne ilgesnis kaip 60 dienų, laikotarpis galimas, tik jeigu dėl to aiškiai susitarta ir tai objektyviai pagrįsta" } },
    vpt_prevencijos_klausimynas: { tikrinta: "2026-12-19", apie: "VPT prevencinės pirkimo dokumentų peržiūros klausimynas: 15 klausimų apie skelbimą, terminą, techninę specifikaciją, kvalifikaciją, vertinimą ir sutarties sąlygas",
      bendra: { a: "VPTP", priedas: true } },
    sut_isimtis: { tikrinta: "2026-10-09", apie: "sutarties turinio reikalavimai gali būti netaikomi raštu sudaromai sutarčiai, kai numatoma vertė mažesnė kaip 15 000 Eur be PVM arba sutarties turinys vienodas visiems tokių prekių, paslaugų ar darbų gavėjams",
      PI: { a: "PI", s: 95, d: 4 }, VPI: { a: "VPI", s: 87, d: 5 } },
    sut_tipines: { tikrinta: "2026-10-09", apie: "pirkimo sutartys sudaromos taikant VPT patvirtintas tipines pirkimo sutarčių sąlygas, išskyrus kai jos netaikytinos ar nepritaikomos (pagrindimas - ataskaitoje)",
      VPI: { a: "VPI", s: 87, d: 1 } },

    /* Vienašalis pirkimo sutarties nutraukimas (PP-sutartys, 2026-12-01): PĮ 98 ir 99 str., VPĮ 90 ir 91 str., VPĮ 46 str. 4 d. 6 p. ir
       Civilinio kodekso 6.209, 6.217, 6.218, 6.221, 6.222 str. perskaityti e-tar (aktuali suvestinė redakcija) 2026-12-01. */
    nutraukimas_istatymas: { tikrinta: "2026-12-01", apie: "perkantysis subjektas gali vienašališkai nutraukti pirkimo sutartį, jeigu ji buvo pakeista pažeidžiant sutarčių keitimo taisykles, paaiškėjo, kad tiekėjas turėjo būti pašalintas iš pirkimo procedūros, Europos Sąjungos Teisingumo Teismas pripažino, kad nebuvo įvykdyti įsipareigojimai pagal direktyvą, arba paaiškėjo įstatyme nurodytos nacionalinio saugumo aplinkybės",
      PI: { a: "PI", s: 98, d: 1 }, VPI: { a: "VPI", s: 90, d: 1, apie: "perkančioji organizacija gali vienašališkai nutraukti pirkimo sutartį, jeigu ji buvo pakeista pažeidžiant sutarčių keitimo taisykles, paaiškėjo, kad tiekėjas turėjo būti pašalintas iš pirkimo procedūros pagal VPĮ 46 straipsnio 1 dalį, Europos Sąjungos Teisingumo Teismas pripažino, kad nebuvo įvykdyti įsipareigojimai pagal direktyvą, arba paaiškėjo įstatyme nurodytos nacionalinio saugumo aplinkybės" } },
    nutraukimas_pakeista: { tikrinta: "2026-12-01", apie: "pirkimo sutartis buvo pakeista pažeidžiant sutarčių keitimo jų galiojimo laikotarpiu taisykles",
      PI: { a: "PI", s: 98, d: 1, p: 1 }, VPI: { a: "VPI", s: 90, d: 1, p: 1 } },
    nutraukimas_pasalinimas: { tikrinta: "2026-12-01", apie: "paaiškėjo, kad tiekėjas, su kuriuo sudaryta pirkimo sutartis, turėjo būti pašalintas iš pirkimo procedūros pagal VPĮ 46 straipsnio 1 dalį (PĮ subjektams - ją taikant kartu su PĮ 59 straipsnio 1 dalimi)",
      PI: { a: "PI", s: 98, d: 1, p: 2 }, VPI: { a: "VPI", s: 90, d: 1, p: 2 } },
    nutraukimas_estt: { tikrinta: "2026-12-01", apie: "paaiškėjo, kad su tiekėju neturėjo būti sudaryta pirkimo sutartis, nes Europos Sąjungos Teisingumo Teismas procese pagal Sutarties dėl Europos Sąjungos veikimo 258 straipsnį pripažino, kad nebuvo įvykdyti įsipareigojimai pagal steigiamąsias sutartis ir pirkimų direktyvą",
      PI: { a: "PI", s: 98, d: 1, p: 3 }, VPI: { a: "VPI", s: 90, d: 1, p: 3 } },
    nutraukimas_nacsaug: { tikrinta: "2026-12-01", apie: "paaiškėjo įstatyme nurodytos nacionalinio saugumo aplinkybės (prekių, paslaugų ar tiekėjo kilmė ir kontrolė iš nepatikimų valstybių)",
      PI: { a: "PI", s: 98, d: 1, p: 4 }, VPI: { a: "VPI", s: 90, d: 1, p: 4 } },
    nutraukimas_tvarka: { tikrinta: "2026-12-01", apie: "nutraukiant sutartį įstatyme nurodytais pagrindais apie nutraukimą tiekėjui iš anksto pranešama per sutartyje nustatytą terminą, o jei jis nenurodytas, - prieš 30 dienų; nutraukimas atleidžia šalis nuo sutarties vykdymo, ginčų nagrinėjimo tvarkos sąlygos lieka galioti, o tiekėjas gali reikalauti grąžinti, ką perdavė, tuo pačiu metu grąžindamas, ką gavo (tęstinės ir dalios sutarties - tik tai, kas gauta po nutraukimo)",
      PI: { a: "PI", s: 98, d: 2 }, VPI: { a: "VPI", s: 90, d: 2 } },
    nutraukimas_kitais: { tikrinta: "2026-12-01", apie: "pirkimo sutartis gali būti nutraukta ir sutartyje nurodytais atvejais bei kitais Civiliniame kodekse nustatytais atvejais ir tvarka",
      PI: { a: "PI", s: 98, d: 3 }, VPI: { a: "VPI", s: 90, d: 3 } },
    nutraukimas_skelbimas: { tikrinta: "2026-12-01", apie: "CVP IS skelbiama informacija apie sutarties neįvykdžiusius ar netinkamai ją įvykdžiusius tiekėjus: pavadinimas, sprendimo nutraukti sutartį dėl esminio pažeidimo (Civilinio kodekso 6.217 straipsnis) priėmimo data ir priežastys, vėliau - kreipimosi į teismą ir teismo sprendimų datos",
      PI: { a: "PI", s: 99, d: 1 }, VPI: { a: "VPI", s: 91, d: 1 } },
    nutraukimas_skelbimo_terminas: { tikrinta: "2026-12-01", apie: "informacija paskelbiama nedelsiant, bet ne anksčiau, negu tiekėjas apie tai informuotas, ir ne vėliau kaip per 10 dienų nuo sprendimo nutraukti sutartį; tiekėjui teismu laimėjus - pašalinama per 10 dienų",
      PI: { a: "PI", s: 99, d: 2 }, VPI: { a: "VPI", s: 91, d: 2 } },
    nutraukimas_informavimas: { tikrinta: "2026-12-01", apie: "nedelsiant, bet ne vėliau kaip per 3 darbo dienas nuo sprendimo nutraukti sutartį dėl esminio pažeidimo tiekėjas informuojamas, kad CVP IS bus paskelbta informacija apie jį; tiekėjas turi teisę CVP IS pateikti paaiškinimą",
      PI: { a: "PI", s: 99, d: 3 }, VPI: { a: "VPI", s: 91, d: 3 } },
    pasalinimas_esminis_pazeidimas: { tikrinta: "2026-12-01", apie: "tiekėjas pašalinamas iš pirkimo procedūros, jeigu per pastaruosius 3 metus dėl esminio pirkimo sutarties pažeidimo (Civilinio kodekso 6.217 straipsnis) buvo nutraukta jo sutartis; PĮ subjektams, kurie nėra perkančiosios organizacijos, šis pagrindas neprivalomas",
      PI: { a: "VPI", s: 46, d: 4, p: 6, per: PI59 }, VPI: { a: "VPI", s: 46, d: 4, p: 6 } },
    ck_esminis_pazeidimas: { tikrinta: "2026-12-01", apie: "šalis gali nutraukti sutartį, jeigu kita šalis jos neįvykdo ar netinkamai įvykdo ir tai yra esminis sutarties pažeidimas",
      bendra: { a: "CK", s: "6.217", d: 1 } },
    ck_esminio_kriterijai: { tikrinta: "2026-12-01", apie: "ar pažeidimas esminis, sprendžiama pagal tai, ar nukentėjusi šalis iš esmės negauna to, ko tikėjosi, ar griežtas sąlygų laikymasis turi esminės reikšmės, ar prievolė neįvykdyta tyčia ar dėl didelio neatsargumo, ar neįvykdymas duoda pagrindą nesitikėti įvykdymo ateityje ir ar pažeidusi šalis patirtų labai didelių nuostolių",
      bendra: { a: "CK", s: "6.217", d: 2 } },
    ck_papildomas_terminas: { tikrinta: "2026-12-01", apie: "kai sutarties įvykdymo terminas praleistas, nukentėjusi šalis gali nutraukti sutartį, jeigu kita šalis jos neįvykdo per papildomai nustatytą terminą",
      bendra: { a: "CK", s: "6.217", d: 3 } },
    ck_papildomo_termino_nustatymas: { tikrinta: "2026-12-01", apie: "jeigu termino praleidimas nėra esminis pažeidimas ir nukentėjusi šalis raštu nustatė protingą papildomą terminą, jam pasibaigus ji gali sutartį nutraukti; pranešime dėl papildomo termino galima nurodyti, kad sutartis bus nutraukta, jeigu per jį neįvykdoma; netaikoma, kai neįvykdyta nedidelė prievolių dalis",
      bendra: { a: "CK", s: "6.209", d: 3 } },
    ck_sutartyje_numatyti: { tikrinta: "2026-12-01", apie: "vienašališkai sutartis gali būti nutraukta joje numatytais atvejais",
      bendra: { a: "CK", s: "6.217", d: 5 } },
    ck_pranesimas_nutraukimas: { tikrinta: "2026-12-01", apie: "nukentėjusi šalis sutartį gali nutraukti vienašališkai, nesikreipdama į teismą; apie nutraukimą iš anksto pranešama per sutartyje nustatytą terminą, o jei jis nenurodytas, - prieš trisdešimt dienų",
      bendra: { a: "CK", s: "6.218", d: 1 } },
    ck_nutraukimo_teise_praranda: { tikrinta: "2026-12-01", apie: "kai sutartį iš esmės pažeidusi šalis iki nutraukimo pasiūlė ją įvykdyti, nukentėjusi šalis praranda teisę vienašališkai nutraukti sutartį, jeigu per protingą terminą nepraneša apie nutraukimą",
      bendra: { a: "CK", s: "6.218", d: 2 } },
    ck_nutraukimo_pasekmes: { tikrinta: "2026-12-01", apie: "sutarties nutraukimas atleidžia abi šalis nuo vykdymo, nepanaikina teisės reikalauti atlyginti nuostolius ir netesybas, o ginčų nagrinėjimo tvarkos sąlygos lieka galioti",
      bendra: { a: "CK", s: "6.221" } },
    ck_restitucija: { tikrinta: "2026-12-01", apie: "nutraukus sutartį, šalis gali reikalauti grąžinti, ką perdavė, tuo pačiu metu grąžindama, ką gavo; tęstinės ir dalios sutarties - tik tai, kas gauta po nutraukimo",
      bendra: { a: "CK", s: "6.222" } },

    // ---- Kainodaros taisyklių nustatymo metodika (VPT 1S-95; perskaityta e-tar 2026-10-27, PP-market-KPI)
    ktm_taikymas: { tikrinta: "2026-10-27", apie: "Metodika vadovaujasi (mažos vertės pirkimo atveju - rekomenduojama vadovautis) perkančiosios organizacijos ir perkantieji subjektai, nustatydami kainodaros taisykles pirkimo dokumentuose ir sutartyse",
      bendra: { a: "KTM", p: "1" } },
    ktm_perziuros_taisykles: { tikrinta: "2026-10-27", apie: "peržiūros taisyklės negali iš esmės pakeisti sutarties pobūdžio ir turi būti iš anksto aiškiai, tiksliai ir nedviprasmiškai suformuluotos pirkimo dokumentuose ir sutartyje: aplinkybės ir statistinių ar kitų rodiklių šaltiniai, perskaičiavimo formulė, peržiūros momentas ir dažnumas, pakeistų kainų įsigaliojimo momentas, prireikus - skirtingos taisyklės skirtingoms sutarties objekto sudėtinėms dalims",
      bendra: { a: "KTM", p: "53" } },
    ktm_formule: { tikrinta: "2026-10-27", apie: "perskaičiavimo formulė (simboliais arba žodžiais); peržiūrint antrą ir vėlesnį kartą ji taikoma tik neišpirktiems kiekiams; formulė gali būti nurodyta ir kainos sudedamosioms dalims, tada pasiūlymo formoje tiekėjai nurodo jų reikšmes ir svarbumą",
      bendra: { a: "KTM", p: "53.2" } },
    ktm_perziura_privaloma: { tikrinta: "2026-10-27", apie: "privaloma numatyti su mokesčių pasikeitimu nesusijusią sutarties kainos peržiūros sąlygą, kai prekių tiekimo, paslaugų teikimo ar darbų atlikimo trukmė kartu su numatytu sutarties pratęsimu ilgesnė negu 6 mėnesiai; netaikoma, kai dėl kainos apskaičiavimo būdo perskaičiavimas negalimas (pvz., kintamo įkainio ar išlaidų atlyginimo kainodara)",
      bendra: { a: "KTM", p: "54" } },

    // ---- Numatomos pirkimo vertės skaičiavimo metodika (VPT 1S-94) ir dalių išimtys kartu (perskaityta e-tar 2026-11-07, PP-plan
    // „Ribos ir grupės“): to paties tipo prekės ir paslaugos - pirmi trys BVPŽ skaitmenys su išimtimis, darbai - pagal objektą
    vvm_paslaugos: { tikrinta: "2026-11-07", apie: "to paties tipo paslaugos - priklausančios tai pačiai paslaugų grupei pagal BVPŽ kodo pirmus tris skaitmenis, išskyrus kai paslaugų teikimo sritis nėra identiška ar panaši arba tokių paslaugų įprastai neteikia vienas tiekėjas",
      bendra: { a: "VVM", p: "2.7" } },
    vvm_prekes: { tikrinta: "2026-11-07", apie: "to paties tipo prekės - priklausančios tai pačiai prekių grupei pagal BVPŽ kodo pirmus tris skaitmenis, išskyrus kai pirmi penki skaitmenys skiriasi ir prekės neskirtos identiškam ar panašiam naudojimui arba tokių prekių savo asortimente įprastai neturi vienas tiekėjas",
      bendra: { a: "VVM", p: "2.9" } },
    vvm_abejojant: { tikrinta: "2026-11-07", apie: "jeigu pirkimo vykdytojas neturi pakankamai duomenų sprendimui, kad sutartys ne to paties tipo, jis turi jas priskirti tam pačiam tipui",
      bendra: { a: "VVM", p: "2.10" } },
    vvm_nereguliarios: { tikrinta: "2026-11-07", apie: "nereguliaraus pobūdžio sutarties, kurios nenumatoma atnaujinti, pirkimo vertė - tos sutarties vertė; reguliaraus ir nereguliaraus pobūdžio to paties tipo sutarčių vertės skaičiuojamos atskirai",
      bendra: { a: "VVM", p: "13" } },
    // 2026-11-29 (PP-plan: mišri pirkimo objekto rūšis) - perskaityta e-tar, suvestinė redakcija
    vvm_misrios: { tikrinta: "2026-11-29", apie: "kai viena pirkimo sutartis sudaroma dėl kelių ne to paties tipo prekių ir (ar) paslaugų, jos vertė - visų jų verčių suma, o skaičiuojant kitų pirkimų vertes ši sutartis laikoma sudaryta dėl to tipo prekių ar paslaugų, kurių vertė didžiausia",
      bendra: { a: "VVM", p: "17" } },
    vvm_finansiniai_metai: { tikrinta: "2026-11-07", apie: "rengiant planus einamiesiems finansiniams metams vertė įprastai skaičiuojama pagal metodikos 14.1 papunktį - pagal metodikos pavyzdį sumuojamos per finansinius metus numatomų sudaryti to paties tipo sutarčių vertės (nepriklausomai nuo to, ar sutartis bus sudaryta, ar tik pradėtos pirkimo procedūros); galima pasirinkti ir 14.2 papunkčio būdą - 12 mėnesių nuo pirmojo prekių pristatymo ar paslaugų suteikimo",
      bendra: { a: "VVM", p: "15" } },
    vvm_darbai: { tikrinta: "2026-11-07", apie: "darbų pirkimo vertė - visų darbų, kurie kartu savarankiškai atlieka vieną ūkinę ar techninę funkciją, sutarčių verčių suma: pagal vieną statinio projektą ar techninę specifikaciją statiniui, o be projekto - identiškų ar panašių (tos pačios veiklos klasės) to paties statinio darbų",
      bendra: { a: "VVM", p: "21" } },
    vvm_darbai_laikotarpis: { tikrinta: "2026-11-07", apie: "vieno projekto darbų sutarčių vertės sumuojamos nepriklausomai nuo laikotarpio, o be projekto - per finansinius metus; šios vertės tarpusavyje nesumuojamos",
      bendra: { a: "VVM", p: "22" } },
    vvm_dalys_kartu: { tikrinta: "2026-11-07", apie: "kai vertė lygi tarptautinio pirkimo ribai ar ją viršija, mažos vertės ir supaprastintų pirkimų dalių bendra vertė - ne daugiau kaip 20 procentų visų dalių ir pirkimų vertės, ir tenkinamos dalių išimčių sąlygos",
      bendra: { a: "VVM", p: "37" } },
    // 2026-12-10 (PP-plan vertės pagrindimo lapas, naudotojo sprendimas „Vertės pagrindimo likučiai“) - metodikos II skyrius, perskaityta e-tar
    // suvestinėje redakcijoje (asr) per Lietuvos viešųjų duomenų jungtį: pagrindinės skaičiavimo taisyklės, kurias lapas taiko
    vvm_visos_sumos: { tikrinta: "2026-12-10", apie: "pirkimo vertė skaičiuojama įtraukiant visas mokėtinas sumas be PVM, nepriklausomai nuo finansavimo šaltinių, įskaitant vertes, galinčias atsirasti dėl sutarties pasirinkimo ir atnaujinimo galimybių, ir pirkimo dokumentuose numatytus prizus ar kitas išmokas kandidatams ar dalyviams",
      bendra: { a: "VVM", p: "4" } },
    vvm_uzfiksuoti: { tikrinta: "2026-12-10", apie: "preliminari pirkimo vertė apskaičiuojama rengiant pirkimų planą, o prieš pirkimo procedūros pradžią patikslinama ir užfiksuojama prieš pirkimą rengiamuose dokumentuose (pvz., pirkimo paraiškoje), įvertinant, ar reikia koreguoti pirkimų planą",
      bendra: { a: "VVM", p: "6" } },
    vvm_skaiciavimo_budas: { tikrinta: "2026-12-10", apie: "vertės skaičiavimo būdas pasirenkamas taip, kad būtų taikoma įstatymo pirkimui nustatyta tvarka: pvz., jei dėl sutartyje numatytų keitimo galimybių (papildomų kiekių) riba būtų viršyta, į tai atsižvelgiama ir pasirenkamas „aukštesnis“ pirkimo būdas",
      bendra: { a: "VVM", p: "8" } },
    vvm_duomenys: { tikrinta: "2026-12-10", apie: "tinkamam vertės skaičiavimui pirkimo vykdytojas turėtų kaupti informaciją apie įvykdytus ir vykdomus pirkimus, sutartis, jų terminus ir faktines vertes, apgalvoti sutarčių sąlygas (terminus, kainodarą, pratęsimą) ir vertę nustatyti remdamasis skaičiuojamosiomis kainomis, panašių pirkimų praktika, rinkos ir kitais tyrimais",
      bendra: { a: "VVM", p: "11" } },
    dalys_isimtys_kartu: { tikrinta: "2026-11-07", apie: "kai numatoma vertė lygi tarptautinio pirkimo ribai ar ją viršija ir naudojamasi supaprastintų bei mažos vertės pirkimų dalims išimtimis, šių dalių bendra vertė - ne didesnė kaip 20 procentų bendros visų pirkimo dalių vertės",
      PI: { a: "PI", s: 13, d: 10 }, VPI: { a: "VPI", s: 5, d: 10 } },
    /* ---- Poveikio klimatui neutralizavimo pramonės aktas (NZIA), 25 str. (2026-11-19, perskaityta LT ES leidinių biuro saugykloje). ES reglamentas -
       ta pati nuoroda abiem įstatymams (`bendra`). Naudoja shared/nzia.js. */
    nzia_technologijos: { tikrinta: "2026-11-19", apie: "nulinio balanso technologijos, kurioms taikomas reglamentas: a) saulės, b) sausumos vėjo ir jūros atsinaujinančiųjų išteklių, c) baterijų ir energijos kaupimo, d) šilumos siurbliai ir geoterminė, e) vandenilio, f) tvarios biodujų ir biometano, g) CCS, h) elektros tinklų technologijos, įskaitant elektros įkrovimo technologijas transporto reikmėms ir tinklo skaitmeninimo technologijas, i) branduolių dalijimosi, j) tvarių alternatyviųjų degalų, k) hidroenergijos technologijos (25 straipsnis taikomas a-k punktams)",
      bendra: { a: "NZIA", s: 4, d: 1 } },
    nzia_priedas: { tikrinta: "2026-11-19", apie: "galutinių produktų ir specifinių komponentų sąrašas; elektros tinklų technologijoms - sausumos ir jūrinės pastotės, perdavimo ir skirstymo kabeliai ir linijos, skirstomieji įrenginiai, grandinės išjungikliai, apsauginės relės, galios transformatoriai, skyrikliai, šynų sistemos, perdavimo ir skirstymo bokštai, pastočių automatizavimo sistemos, išmanieji skaitikliai, FACTS, aukštosios ir vidutinės įtampos galios elektronika; baterijų technologijoms - baterijos, sudėtinės baterijos, baterijų moduliai ir elementai, baterijų valdymo sistemos",
      bendra: { a: "NZIA", vieta: "priedas", vietaEn: "Annex" } },
    nzia_aplinkos: { tikrinta: "2026-11-19", apie: "viešųjų pirkimų procedūroms, kurioms taikomos direktyvos 2014/23/ES, 2014/24/ES arba 2014/25/ES, kai į sutarčių dalyką ar darbų sutartį įtrauktos 4 straipsnio 1 dalies a-k punktų technologijos, taikomi minimalieji privalomi aplinkos tvarumo reikalavimai, nustatyti įgyvendinimo akte",
      bendra: { a: "NZIA", s: 25, d: 1 } },
    nzia_darbai: { tikrinta: "2026-11-19", apie: "darbų pirkimo sutartims, į kurias įtrauktos šios technologijos, taikoma bent viena iš trijų sąlygų: socialinė ar užimtumo sutarties įvykdymo sąlyga, reikalavimas įrodyti atitiktį kibernetinio saugumo reikalavimams arba sutartinis įsipareigojimas laiku pateikti komponentą",
      bendra: { a: "NZIA", s: 25, d: 3 } },
    nzia_socialine: { tikrinta: "2026-11-19", apie: "speciali sąlyga, susijusi su socialiniais ar su užimtumu susijusiais aspektais, išdėstyta kaip sutarčių įvykdymo sąlyga (Direktyvos 2014/25/ES 87 straipsnis)",
      bendra: { a: "NZIA", s: 25, d: 3, p: "a" } },
    nzia_kiber: { tikrinta: "2026-11-19", apie: "reikalavimas įrodyti atitiktį taikytiniems kibernetinio saugumo reikalavimams, nustatytiems Reglamente dėl kibernetinio atsparumo, be kita ko, naudojantis Europos kibernetinio saugumo sertifikavimo schema, kai tai tikslinga ir jei tokia schema yra prieinama",
      bendra: { a: "NZIA", s: 25, d: 3, p: "b" } },
    nzia_laiku: { tikrinta: "2026-11-19", apie: "konkretus sutartinis įsipareigojimas laiku pateikti sutartyje numatytą komponentą, susijusį su nulinio balanso technologijomis, dėl kurio neįvykdymo gali atsirasti pareiga sumokėti mokestį ir kuris viršija nacionalinės teisės reikalavimus",
      bendra: { a: "NZIA", s: 25, d: 3, p: "c" } },
    nzia_atsparumas: { tikrinta: "2026-11-19", apie: "kai Komisija nustatė, kad technologijos ar jos pagrindinių specifinių komponentų iš vienos trečiosios valstybės tiekiama daugiau kaip 50 % (arba bent 40 % ir dalis dvejus metus iš eilės didėjo vidutiniškai bent 10 procentinių punktų), į procedūrą įtraukiamos a-d punktų sąlygos",
      bendra: { a: "NZIA", s: 25, d: 7 } },
    nzia_atsp_a: { tikrinta: "2026-11-19", apie: "sutarties laikotarpiu tiekti ne daugiau kaip 50 % technologijos vertės iš kiekvienos atskiros Komisijos nustatytos trečiosios valstybės",
      bendra: { a: "NZIA", s: 25, d: 7, p: "a" } },
    nzia_atsp_b: { tikrinta: "2026-11-19", apie: "konkurso laimėtojas arba subrangovas iš kiekvienos atskiros Komisijos nustatytos trečiosios valstybės tiesiogiai tiekia ne daugiau kaip 50 % technologijos pagrindinių specifinių komponentų vertės",
      bendra: { a: "NZIA", s: 25, d: 7, p: "b" } },
    nzia_atsp_c: { tikrinta: "2026-11-19", apie: "pareiga perkančiajam subjektui pareikalavus pateikti tinkamus įrodymus dėl a ar b punkto ne vėliau kaip iš karto po sutarties įvykdymo",
      bendra: { a: "NZIA", s: 25, d: 7, p: "c" } },
    nzia_atsp_d: { tikrinta: "2026-11-19", apie: "nesilaikant a ar b punkto - pareiga sumokėti proporcingą mokestį, ne mažesnį kaip 10 % pagal sutartį pateiktų konkrečių nulinio balanso technologijų vertės",
      bendra: { a: "NZIA", s: 25, d: 7, p: "d" } },
    nzia_svp: { tikrinta: "2026-11-19", apie: "sutarčių, kurioms taikomas SVP Sąjungos I priedėlis ir kiti Sąjungai privalomi tarptautiniai susitarimai, atveju 7 dalies a-d punktų reikalavimai netaikomi tuos susitarimus pasirašiusių šalių ekonominės veiklos vykdytojams, jei technologija ar jos komponentai kilę iš tų šalių",
      bendra: { a: "NZIA", s: 25, d: 8 } },
    nzia_isimtis_vienas: { tikrinta: "2026-11-19", apie: "išimties tvarka galima netaikyti 1-4 dalių, jeigu reikalingą technologiją gali tiekti tik konkretus ekonominės veiklos vykdytojas, nėra priimtinos alternatyvos ar pakaitalo, o konkurencijos nebuvimą lėmė ne dirbtinis procedūros parametrų susiaurinimas",
      bendra: { a: "NZIA", s: 25, d: 9, p: "a" } },
    nzia_isimtis_ankstesne: { tikrinta: "2026-11-19", apie: "išimties tvarka galima netaikyti 1-4 dalių, jeigu panašioje procedūroje, pradėtoje per dvejus metus iki naujos, nebuvo pateikta tinkamų pasiūlymų ar tinkamų prašymų dalyvauti",
      bendra: { a: "NZIA", s: 25, d: 9, p: "b" } },
    nzia_isimtis_sanaudos: { tikrinta: "2026-11-19", apie: "išimties tvarka galima netaikyti 1-4 dalių, jeigu jų taikymas įpareigotų įsigyti įrangos, kurios sąnaudos būtų neproporcingos arba dėl kurios atsirastų techninis nesuderinamumas eksploatavimo ir techninės priežiūros srityse",
      bendra: { a: "NZIA", s: 25, d: 9, p: "c" } },
    nzia_sanaudos_20: { tikrinta: "2026-11-19", apie: "galima preziumuoti, kad remiantis objektyviais ir skaidriais duomenimis apskaičiuoti sąnaudų skirtumai, viršijantys 20 %, yra neproporcingi",
      bendra: { a: "NZIA", s: 25, d: 10 } },
    nzia_netinkami: { tikrinta: "2026-11-19", apie: "kai dėl 7 dalies taikymo nebuvo pateikta tinkamų pasiūlymų ar prašymų dalyvauti, išimties tvarka galima naudoti derybas be išankstinio skelbimo arba 7 dalies netaikyti vėlesnėje procedūroje tiems patiems poreikiams",
      bendra: { a: "NZIA", s: 25, d: 11 } },
    nzia_taikymas: { tikrinta: "2026-11-19", apie: "iki 2026-06-30 25 straipsnio 1 dalis taikyta tik centrinių perkančiųjų organizacijų sutartims ir sutartims, kurių vertė - 25 mln. EUR ar didesnė; nuo 2026-06-30 - visoms 1 dalyje nurodytoms procedūroms",
      bendra: { a: "NZIA", s: 49, d: 3 } },
    nzia_vejas: { tikrinta: "2026-11-19", apie: "sausumos ir jūros vėjo technologijų vėjo jėgainių menčių perdirbimo lygis - bent 70 proc.; įrodomas ne vėliau kaip įvykdžius sutartį; taikoma nuo 2026-06-30 (kitoms technologijoms minimaliųjų aplinkos tvarumo reikalavimų įgyvendinimo akte nėra)",
      bendra: { a: "NZIA_IR", s: 2, d: 1 } },
    nzia_priklausomybe: { tikrinta: "2026-11-19", apie: "Komisijos nustatytos tiekimo į Sąjungą iš trečiųjų valstybių dalys; 1 lentelėje didelės priklausomybės atvejai pažymėti paryškintu šriftu; perkantieji subjektai remiasi komunikatu, patys dalių neskaičiuoja; komunikatas atnaujinamas kasmet",
      bendra: { a: "NZIA_KOM", vieta: "1 lentelė", vietaEn: "Table 1" } },
    nzia_gaires: { tikrinta: "2026-11-19", apie: "taikytina teisė - galiojusi kvietimo dalyvauti konkurse paskelbimo ar procedūros pradžios metu; 25 straipsnis taikomas ir DPS bei preliminariosioms sutartims, kurių vertė siekia direktyvų ribas; taikomas, kai į sutarties dalyką įtrauktas galutinis nulinio balanso technologijos produktas; skaidant į dalis - vertinama kiekviena dalis; komunikatas dėl priklausomybės taikytinas nuo 2025-12-30",
      bendra: { a: "NZIA_GAIRES", vieta: "II-III dalys", vietaEn: "Parts II-III" } },
    /* ---- Kibernetinis saugumas (2026-11-19). Kibernetinio saugumo įstatymas ir Vyriausybės aprašas - e-tar per Lietuvos viešųjų duomenų jungtį;
       Tinklo kodeksas dėl kibernetinio saugumo ir Kibernetinio atsparumo aktas - LT ES leidinių biuro saugykloje. Naudoja shared/kibernetinis-saugumas.js */
    ksi_reikalavimai: { tikrinta: "2026-11-19", apie: "kibernetinio saugumo subjektai užtikrina tinklų ir informacinių sistemų atitiktį Vyriausybės tvirtinamiems kibernetinio saugumo reikalavimams; reikalavimai apima ir tiekimo grandinės saugumą (5 p.) bei tinklų ir informacinių sistemų įsigijimo, plėtojimo ir priežiūros saugumą (6 p.)",
      bendra: { a: "KSI", s: 14, d: 5 } },
    ksi_auditas: { tikrinta: "2026-11-19", apie: "kibernetinio saugumo auditas atliekamas ne rečiau kaip kartą per 3 metus",
      bendra: { a: "KSI", s: 14, d: 8 } },
    ksa_tvarka: { tikrinta: "2026-11-19", apie: "kibernetinio saugumo subjekto vadovas nustato tiekimo grandinės saugumo valdymo tvarką, taikomą paslaugų, darbų ar įrangos pirkimams, susijusiems su tinklų ir informacinių sistemų projektavimu, kūrimu, diegimu, naudojimu, priežiūra, modernizavimu ir (ar) kibernetinio saugumo užtikrinimu",
      bendra: { a: "KSA", p: "32" } },
    ksa_atranka: { tikrinta: "2026-11-19", apie: "tinklų ir informacinių sistemų tiekėjų atrankos kriterijai: tiekėjo atitiktis Apraše nustatytiems reikalavimams (33.1), kokybės reikalavimai produktams ir paslaugoms (33.2), prieigų valdymas, įskaitant prieigų laikotarpio ribojimą (33.3)",
      bendra: { a: "KSA", p: "33" } },
    ksa_sutartis: { tikrinta: "2026-11-19", apie: "sutartyse su tiekėjais (įskaitant subtiekėjus) numatoma: atitiktis Aprašui, personalo įgūdžiai ar sertifikatai, pranešimas apie incidentus ir tyrimo ataskaita, audito teisė (ir neplaninio), spragų valdymas, konfidencialumas, paslaugų lygiai (SLA), loginės ir fizinės prieigos lygiai, reikalavimai patalpoms, įrangai ir informacijos perdavimui, šalių teisės ir pareigos (34.1-34.10)",
      bendra: { a: "KSA", p: "34" } },
    ksa_rizika: { tikrinta: "2026-11-19", apie: "tiekimo grandinės saugumo valdymo tvarkoje numatomi tinklų ir informacinių sistemų paslaugų teikėjų rizikos vertinimo reikalavimai",
      bendra: { a: "KSA", p: "35" } },
    ksa_kontrole: { tikrinta: "2026-11-19", apie: "kibernetinio saugumo subjektas vykdo sutartyje su tiekėju nurodytų kibernetinio saugumo reikalavimų įgyvendinimo kontrolę",
      bendra: { a: "KSA", p: "38" } },
    ksa_sarasas: { tikrinta: "2026-11-19", apie: "kibernetinio saugumo subjektas sudaro tiekėjų sąrašą, jį tvarko ir peržiūri pasikeitus sutartims, numatytu periodiškumu ir įvykus reikšmingiems pokyčiams ar incidentams",
      bendra: { a: "KSA", p: "39" } },
    ksa_isigijimas: { tikrinta: "2026-11-19", apie: "tinklų ir informacinių sistemų įsigijimo, plėtojimo ir priežiūros saugumo tvarka apima įsigijimo ir diegimo reikalavimus",
      bendra: { a: "KSA", p: "40.1" } },
    // trečias pilotas (2026-11-20, P3-B7): LITGRID CDE pirkimo TS reikalavo kelių veiksnių tapatumo nustatymo - Aprašo 69 p. 7 lentelė, techninis
    // reikalavimas esminiams ir svarbiems subjektams (perskaityta e-tar 2026-11-20, aktuali redakcija); perkama sistema turi leisti jį įgyvendinti
    ksa_t61: { tikrinta: "2026-11-20", apie: "naudotojas ir administratorius turi patvirtinti savo tapatybę slaptažodžiu ir papildoma tapatumo nustatymo priemone (kelių veiksnių tapatumo nustatymo priemonės)",
      bendra: { a: "KSA", lent: 7, eil: 61 } },
    ksa_terminas: { tikrinta: "2026-11-19", apie: "kibernetinio saugumo reikalavimai įgyvendinami ne vėliau kaip per 12 mėnesių nuo subjekto įregistravimo Kibernetinio saugumo informacinėje sistemoje (techniniai 72 p. reikalavimai - per 24 mėnesius)",
      bendra: { a: "KSA", p: "71" } },
    nccs_tiekimas: { tikrinta: "2026-11-19", apie: "būtinoji kibernetinio saugumo kontrolė tiekimo grandinėje: rekomenduojamos viešojo pirkimo kibernetinio saugumo specifikacijos - tiekėjo darbuotojų asmens patikrinimai, saugaus projektavimo ir gamybos procesai, sandara, kurioje įrenginiai nelaikomi patikimais, tiekėjo prieiga prie turto, neskelbtinos informacijos apsauga, specifikacijos subrangovams, atsekamumas, saugumo naujiniai per visą naudojimo laikotarpį, audito teisė, tiekėjo rizikos profilio vertinimas",
      bendra: { a: "NCCS", s: 33, d: 2, p: "a" } },
    nccs_atranka: { tikrinta: "2026-11-19", apie: "kriterijai atrinkti tiekėjus, galinčius įvykdyti kibernetinio saugumo specifikacijas, ir kriterijai diversifikuoti tiekimo šaltinius bei mažinti susaistymo su pardavėju riziką",
      bendra: { a: "NCCS", s: 33, d: 2, p: "d" } },
    nccs_patikra: { tikrinta: "2026-11-19", apie: "sustiprinta kontrolė: ypatingos svarbos poveikio subjektas viešojo pirkimo metu patikrina, ar IRT produktai, paslaugos ir procesai, kurie bus naudojami kaip ypatingos svarbos poveikio turtas, atitinka kibernetinio saugumo specifikacijas (Europos sertifikavimo schema arba subjekto organizuojamas tikrinimas), ir tai dokumentuoja",
      bendra: { a: "NCCS", s: 33, d: 4 } },
    nccs_taikymas: { tikrinta: "2026-11-19", apie: "kontrolė taikoma didelio poveikio ir ypatingos svarbos poveikio subjektų viešojo pirkimo procesams, pradedamiems praėjus šešiems mėnesiams nuo būtinosios ir sustiprintos kontrolės priemonių patvirtinimo ar atnaujinimo",
      bendra: { a: "NCCS", s: 33, d: 5 } },
    nccs_rekomendacijos: { tikrinta: "2026-11-19", apie: "PSO, padedami ENTSO-E, rengia neprivalomas kibernetinio saugumo viešojo pirkimo rekomendacijas didelio poveikio ir ypatingos svarbos poveikio perimetrų IRT produktams, paslaugoms ir procesams",
      bendra: { a: "NCCS", s: 35, d: 1 } },
    cra_pirkimai: { tikrinta: "2026-11-19", apie: "perkant produktus su skaitmeniniais elementais, valstybės narės užtikrina, kad viešųjų pirkimų procese būtų atsižvelgiama į atitiktį I priedo esminiams kibernetinio saugumo reikalavimams, įskaitant gamintojų gebėjimą veiksmingai valdyti pažeidžiamumus",
      bendra: { a: "CRA", s: 5, d: 2 } },
    cra_palaikymas: { tikrinta: "2026-11-19", apie: "gamintojas nustato palaikymo laikotarpį, atspindintį tikėtiną naudojimo laikotarpį; jis turi būti bent penkeri metai (jei produktas bus naudojamas trumpiau - tikėtinas naudojimo laikas)",
      bendra: { a: "CRA", s: 13, d: 8 } },
    cra_naujiniai: { tikrinta: "2026-11-19", apie: "kiekvienas per palaikymo laikotarpį pateiktas saugumo naujinys lieka prieinamas ne trumpiau kaip 10 metų arba likusį palaikymo laikotarpį (kuris ilgesnis)",
      bendra: { a: "CRA", s: 13, d: 9 } },
    cra_kontaktas: { tikrinta: "2026-11-19", apie: "gamintojas paskiria vieną bendrą kontaktinį punktą, per kurį naudotojai gali tiesiogiai ir greitai susisiekti, be kita ko, pranešti apie pažeidžiamumus",
      bendra: { a: "CRA", s: 13, d: 17 } },
    cra_pabaigos_data: { tikrinta: "2026-11-19", apie: "palaikymo laikotarpio pabaigos data, įskaitant bent mėnesį ir metus, aiškiai nurodoma pirkimo metu",
      bendra: { a: "CRA", s: 13, d: 19 } },
    cra_deklaracija: { tikrinta: "2026-11-19", apie: "gamintojas kartu su produktu pateikia ES atitikties deklaracijos kopiją arba supaprastintą ES atitikties deklaraciją su visos deklaracijos interneto adresu",
      bendra: { a: "CRA", s: 13, d: 20 } },
    cra_sbom: { tikrinta: "2026-11-19", apie: "gamintojas parengia programinės įrangos medžiagų žiniaraštį įprastu ir kompiuterio skaitomu formatu, apimantį bent aukščiausio lygio priklausomybes",
      bendra: { a: "CRA", priedas: "I", dalis: "II", p: "1" } },
    cra_atskleidimas: { tikrinta: "2026-11-19", apie: "gamintojas taiko koordinuoto pažeidžiamumo atskleidimo politiką ir užtikrina jos vykdymą",
      bendra: { a: "CRA", priedas: "I", dalis: "II", p: "5" } },
    cra_nemokami: { tikrinta: "2026-11-19", apie: "saugumo naujiniai išplatinami nedelsiant ir, jei gaminant pagal užsakymą nesusitarta kitaip, nemokamai, su patariamosiomis žinutėmis naudotojams",
      bendra: { a: "CRA", priedas: "I", dalis: "II", p: "8" } },
    cra_taikymas: { tikrinta: "2026-11-19", apie: "reglamentas taikomas nuo 2027-12-11; 14 straipsnis (gamintojų pranešimai apie aktyviai išnaudojamus pažeidžiamumus ir incidentus) - nuo 2026-09-11",
      bendra: { a: "CRA", s: 71, d: 2 } },
    planu_suvestine: { tikrinta: "2026-11-07", apie: "einamųjų kalendorinių metų pirkimų planai parengiami ir patvirtinami, o planuojamų pirkimų suvestinė paskelbiama CVP IS ne vėliau kaip iki kovo 15 dienos, patikslinus planus - ne vėliau kaip per 5 darbo dienas",
      PI: { a: "PI", s: 38, d: 1 }, VPI: { a: "VPI", s: 26, d: 1 } }
  };
  /* Kibernetinio saugumo reikalavimų aprašo 33.1-33.3 ir 34.1-34.10 papunkčiai ir Tinklo kodekso dėl kibernetinio saugumo 33 str. 2 d. a p.
     i-x papunkčiai - po vieną raktą, `apie` - teisės akto tekstas pažodžiui (perskaityta 2026-11-19; shared/kibernetinis-saugumas.js
     reikalavimus rodo šiais žodžiais, ne savo formuluotėmis). */
  [["33.1", "tiekėjo atitiktį Apraše nustatytiems kibernetinio saugumo reikalavimams"],
   ["33.2", "kokybės reikalavimus tinklų ir informacinių sistemų produktams, paslaugoms"],
   ["33.3", "prieigų valdymą, įskaitant prieigų laikotarpio ribojimą"],
   ["34.1", "tiekėjo atitikties šiam Aprašui reikalavimus"],
   ["34.2", "tiekėjo personalui reikalingus įgūdžius ir (ar) mokymus, ir (ar) sertifikatus, ir (ar) kvalifikaciją"],
   ["34.3", "tiekėjo pareigą pranešti kibernetinio saugumo subjektui apie visus didelius ir (ar) kitus incidentus, susijusius su kibernetinio saugumo subjekto tinklų ir informacinėmis sistemomis, kai tik tiekėjas sužino apie incidentą, ir pateikti kibernetinio saugumo subjektui kibernetinio incidento tyrimo ataskaitą"],
   ["34.4", "teisę kibernetinio saugumo subjektui arba jo įgaliotiems paslaugų teikėjams atlikti tiekėjo atitikties Aprašui auditą (įskaitant neplaninį) ir tiekėjo pareigą sudaryti sąlygas tokiam auditui atlikti sutarties vykdymo laikotarpiu ar įvykus dideliam incidentui"],
   ["34.5", "pareigą užtikrinti spragų, keliančių riziką kibernetinio saugumo subjekto tinklams ir informacinėms sistemoms, valdymą"],
   ["34.6", "konfidencialumo ir duomenų neatskleidimo įsipareigojimus"],
   ["34.7", "paslaugų teikimo lygmenis (angl. Service Level Agreement, SLA)"],
   ["34.8", "apibrėžti tiekėjų prieigos (loginės ir fizinės) prie tinklų ir informacinės sistemos lygius ir sąlygas"],
   ["34.9", "numatyti reikalavimus, keliamus tiekėjo patalpoms, įrangai, tinklų ir informacinių sistemų priežiūrai, informacijos perdavimui tinklais"],
   ["34.10", "numatyti tiekėjo ir kibernetinio saugumo subjekto teises ir pareigas"]
  ].forEach(function (x) { N["ksa_" + x[0].replace(".", "_")] = { tikrinta: "2026-11-19", apie: x[1], bendra: { a: "KSA", p: x[0] } }; });
  [["i", "asmens patikrinimus, taikomus tiekėjo darbuotojams, dalyvaujantiems tiekimo grandinėje ir dirbantiems su neskelbtina informacija arba turintiems prieigą prie subjekto didelio poveikio arba ypatingos svarbos poveikio turto; asmens patikrinimai turi būti proporcingi ir griežtai apsiriboti tuo, kas būtina"],
   ["ii", "saugaus ir kontroliuojamo IRT produktų, paslaugų ir procesų projektavimo, kūrimo ir gamybos procesus, kuriais skatinamas IRT produktų, paslaugų ir procesų projektavimas ir kūrimas, apimantis tinkamas technines priemones kibernetiniam saugumui užtikrinti"],
   ["iii", "tinklų ir informacinių sistemų sandarą, kurioje įrenginiai nelaikomi patikimais, net jei jie yra saugiame perimetre, reikalaujama tikrinti visas gaunamas užklausas ir taikomas minimaliosios prieigos teisės principas"],
   ["iv", "tiekėjo prieigą prie subjekto turto"],
   ["v", "sutartines tiekėjo pareigas apsaugoti subjekto neskelbtiną informaciją ir apriboti prieigą prie jos"],
   ["vi", "pagrindines kibernetinio saugumo viešųjų pirkimų specifikacijas tiekėjo subrangovams"],
   ["vii", "kibernetinio saugumo specifikacijų taikymo atsekamumą nuo IRT produktų, paslaugų ar procesų kūrimo ir gamybos iki pateikimo"],
   ["viii", "saugumo naujinių palaikymą per visą IRT produktų, paslaugų ar procesų naudojimo laikotarpį"],
   ["ix", "teisę atlikti tiekėjo projektavimo, kūrimo ir gamybos procesų kibernetinio saugumo auditą"],
   ["x", "tiekėjo rizikos profilio vertinimą"]
  ].forEach(function (x) { N["nccs_a_" + x[0]] = { tikrinta: "2026-11-19", apie: x[1], bendra: { a: "NCCS", s: 33, d: 2, p: "a", pp: x[0] } }; });

  /* VPĮ atitikmenys (2026-09-26) esamiems PĮ raktams: aiškumas ir objekto kiekis - VPĮ 35 str. */
  N.dokumentu_aiskumas.VPI = { a: "VPI", s: 35, d: 4 };
  N.kiekis.VPI = { a: "VPI", s: 35, d: 2, p: 8 };

  /* Metodikos SKAIČIAI - čia, ne moduliuose (CLAUDE.md 10 sk.: koeficientai gyvena shared/).
     Kiekvienas perskaitytas e-tar kartu su nuorodomis; `saltinis` - registro raktas, kurio
     vietoje skaičius parašytas. Keičiant skaičių - patikrink tą vietą e-tar.            */
  var NORMOS = {
    patirtiesRiba:        { reiksme: 0.7, saltinis: "met_patirtis" },          // paprastai ne daugiau kaip 0,7
    pajamuKartai:         { reiksme: 2, saltinis: "met_apyvarta" },            // ne daugiau kaip 2 kartus vertės
    pajamuMetai:          { paprastai: 1, daugiausia: 3, saltinis: "met_apyvarta" },
    pajamu36men:          { nuo: 0.2, iki: 0.7, saltinis: "met_apyvarta_bendros" }, // tik 36 mėn. pavyzdys
    ilgalaikeNuoMen:      { reiksme: 12, saltinis: "met_ilgalaike" },          // ilgesnė kaip 12 mėn.
    mokumas:              { nuo: 0.5, iki: 2, saltinis: "met_mokumas" },
    einamasisLikvidumas:  { nuo: 0.5, iki: 1.5, saltinis: "met_einamasis_likvidumas" },
    kritinisLikvidumas:   { nuo: 0.5, iki: 1.5, saltinis: "met_kritinis_likvidumas" },
    patirtiesMetaiDarbai: { reiksme: 5, saltinis: "met_patirtis_darbai" },
    patirtiesMetaiPrekesPaslaugos: { reiksme: 3, saltinis: "met_patirtis_prekes_paslaugos" }
  };
  (function uzsaldyk(o) { Object.freeze(o); Object.keys(o).forEach(function (k) { if (typeof o[k] === "object") uzsaldyk(o[k]); }); })(NORMOS);

  /* Numatomos pirkimo sutarties vertės kategorija (Metodikos 2.1, 2.5, 2.10 p.).
     ribos = { maza, tarptautine } - iš shared/thresholds.js pagal režimą ir objekto rūšį
     (paduodamos iš išorės, kad šis failas nepriklausytų nuo įkėlimo tvarkos ir būtų testuojamas). */
  function vertesKategorija(verte, ribos) {
    if (!(verte > 0) || !ribos || !(ribos.maza > 0) || !(ribos.tarptautine > 0)) return null;
    if (verte >= ribos.tarptautine) return { kodas: "didele", raktas: "met_didele_verte" };
    if (verte <= ribos.maza) return { kodas: "maza", raktas: "met_maza_verte" };
    return { kodas: "vidutine", raktas: "met_vidutine_verte" };
  }

  // Trumpalaikė (iki 12 mėn. imtinai) ar ilgalaikė sutartis (Metodikos 2.8 ir 2.2 p.); null - nežinoma.
  function sutartiesTrukme(men) {
    if (!(men > 0)) return null;
    return men > NORMOS.ilgalaikeNuoMen.reiksme
      ? { kodas: "ilgalaike", raktas: "met_ilgalaike" }
      : { kodas: "trumpalaike", raktas: "met_trumpalaike" };
  }

  function klaida(tekstas) { throw new Error("GP_TEISE: " + tekstas); }

  // Viena nuoroda -> tekstas. LT: „PĮ 50 str. 4 d. 2 p.“, EN: „PĮ Art. 50(4)(2)“; EN su pilnu pavadinimu (pilnas):
  // „Article 50(4)(2) of the Law on Procurement by Contracting Entities ...“ - dokumentams anglų kalba.
  function formatas(n, kalba, pilnas) {
    var en = kalba === "en";
    if (n.a === "MET") return en ? "Methodology, point " + n.p : "Metodikos " + n.p + " p.";
    if (n.a === "KTM") return en ? "Pricing Rules Methodology, point " + n.p : "Kainodaros taisyklių nustatymo metodikos " + n.p + " p.";
    if (n.a === "VVM") return en ? "Value Calculation Methodology, point " + n.p : "Vertės skaičiavimo metodikos " + n.p + " p.";
    if (n.a === "ZALTIKSLAI") return en ? "Government Resolution No 1133, point " + n.p : "Vyriausybės nutarimo Nr. 1133 " + n.p + " p.";
    if (n.a === "ENEFEKT") return en ? "Energy Efficiency Requirements Procedure (Order No 1-154), point " + n.p : "Energijos efektyvumo reikalavimų tvarkos aprašo (įsakymas Nr. 1-154) " + n.p + " p.";
    if (n.a === "ZALIEJI" && n.priedas) return en ? "Green Procurement Rules, Annex " + n.priedas + (n.p ? ", point " + n.p : "")
      : "Žaliųjų pirkimų tvarkos aprašo " + n.priedas + (n.p ? " priedo " + n.p + " p." : " priedas");
    if (n.a === "ZALIEJI") return n.p
      ? (en ? "Green Procurement Rules, point " + n.p : "Žaliųjų pirkimų tvarkos aprašo " + n.p + " p.")
      : (en ? "Green Procurement Rules (Order No D1-508)" : "Žaliųjų pirkimų tvarkos aprašas (įsakymas Nr. D1-508)");
    if (n.a === "CVA") return en ? "List of central government authorities (Order No 4-72)"
      : "Centrinės valdžios institucijų sąrašas (įsakymas Nr. 4-72)";
    if (n.a === "MVPI") return en ? "Law on the Prevention of Late Payment in Commercial Transactions, Art. " + n.s + (n.d ? "(" + n.d + ")" : "")
      : "Mokėjimų vėlavimo prevencijos įstatymo " + n.s + " str." + (n.d ? " " + n.d + " d." : "");
    if (n.a === "VPTP") return en ? "Annex to the PPO Infringement Prevention Procedure (Order No 1S-151)" : "VPT prevencijos tvarkos aprašo (įsakymas Nr. 1S-151) priedas";
    if (n.a === "NSOAI") return (en ? "Law on the Protection of Objects of Importance to Ensuring National Security, Art. " + n.s
      + (n.d ? "(" + n.d + ")" : "") + (n.p ? "(" + n.p + ")" : "")
      : "Nacionaliniam saugumui užtikrinti svarbių objektų apsaugos įstatymo " + n.s + " str." + (n.d ? " " + n.d + " d." : "") + (n.p ? " " + n.p + " p." : ""));
    if (n.a === "KSA") return n.lent ? (en ? "Cybersecurity Requirements Description, Table " + n.lent + ", row " + n.eil : "Kibernetinio saugumo reikalavimų aprašo " + n.lent + " lentelės " + n.eil + " eil.")
      : en ? "Cybersecurity Requirements Description, point " + n.p : "Kibernetinio saugumo reikalavimų aprašo " + n.p + " p.";
    if (n.a === "KSI") return en ? "Law on Cybersecurity, Art. " + n.s + (n.d ? "(" + n.d + ")" : "") + (n.p ? "(" + n.p + ")" : "")
      : "Kibernetinio saugumo įstatymo " + n.s + " str." + (n.d ? " " + n.d + " d." : "") + (n.p ? " " + n.p + " p." : "");
    // ES aktai (2026-11-19): „Reglamento (ES) 2024/1735 25 str. 7 d. a p.“, priedas - „... I priedo II dalies 1 p.“, komunikatas - vieta tekstu
    var es = AKTAI[n.a] && AKTAI[n.a].es;
    if (es) {
      var akte = AKTAI[n.a];
      if (n.vieta) return (en ? akte.esEn + ", " + n.vietaEn : akte.es + " " + n.vieta);
      if (n.priedas) return en ? akte.esEn + ", Annex " + n.priedas + (n.dalis ? ", Part " + n.dalis : "") + (n.p ? ", point " + n.p : "")
        : akte.es + " " + n.priedas + " priedo" + (n.dalis ? " " + n.dalis + " dalies" : "") + (n.p ? " " + n.p + " p." : "");
      if (!n.s) klaida("netinkama nuoroda " + JSON.stringify(n));
      return en ? akte.esEn + ", Art. " + n.s + (n.d ? "(" + n.d + ")" : "") + (n.p ? "(" + n.p + ")" : "") + (n.pp ? "(" + n.pp + ")" : "")
        : akte.es + " " + n.s + " str." + (n.d ? " " + n.d + " d." : "") + (n.p ? " " + n.p + " p." : "") + (n.pp ? " " + n.pp + " papunktis" : "");
    }
    var akt = AKTAI[n.a];
    if (!akt || !n.s) klaida("netinkama nuoroda " + JSON.stringify(n));
    /* papunktis (nuo 2026-11-29): „PĮ 97 str. 1 d. 4 p. b papunktis“, EN „PĮ Art. 97(1)(4)(b)“ */
    var pp = n.pp ? (en ? "(" + n.pp + ")" : " " + n.pp + " papunktis") : "";
    if (en && pilnas && akt.en) return "Article " + n.s + (n.d ? "(" + n.d + ")" : "") + (n.p ? "(" + n.p + ")" : "") + pp + " of the " + akt.en;
    if (en) return akt.trumpai + " Art. " + n.s + (n.d ? "(" + n.d + ")" : "") + (n.p ? "(" + n.p + ")" : "") + pp;
    return akt.trumpai + " " + n.s + " str." + (n.d ? " " + n.d + " d." : "") + (n.p ? " " + n.p + " p." : "") + pp;
  }

  function irasas(raktas, rezimas) {
    var e = N[raktas];
    if (!e) klaida("nežinoma nuoroda „" + raktas + "“");
    var n = e.bendra || e[rezimas];
    if (!n) klaida("nuorodai „" + raktas + "“ nėra režimo „" + rezimas + "“ (yra: "
      + ["PI", "VPI"].filter(function (r) { return e[r]; }).join(", ") + ")");
    return n;
  }

  /* cit(raktas, rezimas, kalba, { trumpai, pilnas }) - tekstas moduliui.
     trumpai: tik pagrindas be „(taikant ...)“ - antraštėms ir ženkleliams.
     pilnas (tik kalba "en"): PĮ ir VPĮ - pilnu anglišku įstatymo pavadinimu, ne santrumpa (dokumentams anglų kalba). */
  function cit(raktas, rezimas, kalba, parinktys) {
    var n = irasas(raktas, rezimas), pilnas = !!(parinktys && parinktys.pilnas);
    if (!n.per) return formatas(n, kalba, pilnas);
    if (parinktys && parinktys.trumpai) return formatas(n.per, kalba, pilnas);
    return formatas(n.per, kalba, pilnas) + (kalba === "en" ? " (applying " : " (taikant ") + formatas(n, kalba, pilnas) + ")";
  }

  // Kelios nuorodos vienoje eilutėje: „PĮ 29 str. 1 d.; PĮ 50 str. 5 d.“
  function sarasas(raktai, rezimas, kalba) {
    return raktai.map(function (r) { return cit(r, rezimas, kalba); }).join("; ");
  }

  // Režimo įrašas gali turėti savą aprašą (kai PĮ ir VPĮ normos skiriasi) - tada rodomas tik taikomo įstatymo tekstas.
  function apie(raktas, rezimas) {
    var n = irasas(raktas, rezimas);
    return n.apie || N[raktas].apie;
  }

  // Kada įrašas perskaitytas e-tar: savo data (įrašai nuo 2026-09-26) arba bendra TIKRINTA.
  function tikrinta(raktas) {
    if (!N[raktas]) klaida("nežinoma nuoroda „" + raktas + "“");
    return N[raktas].tikrinta || TIKRINTA;
  }

  // e-tar adresas: to akto, kuris nuorodos turinį iš tikrųjų sako.
  function url(raktas, rezimas) { return AKTAI[irasas(raktas, rezimas).a].url; }

  function aktas(kodas) {
    var a = AKTAI[kodas];
    if (!a) klaida("nežinomas aktas „" + kodas + "“");
    var kopija = {};
    for (var k in a) kopija[k] = a[k];
    return kopija;
  }

  /* <span data-teise="raktas"></span> -> nuorodos tekstas. Neprivalomi atributai:
     data-rezimas="PI|VPI" (kitaip - argumentas), data-trumpai (be „taikant“).  */
  function uzpildyk(saknis, rezimas, kalba) {
    var els = (saknis || global.document).querySelectorAll("[data-teise]");
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      el.textContent = cit(el.getAttribute("data-teise"), el.getAttribute("data-rezimas") || rezimas, kalba,
        { trumpai: el.hasAttribute("data-trumpai") });
    }
    return els.length;
  }

  // Visos registre esančios nuorodos (su `per` - atskirai) - sargo testui.
  function visos() {
    var out = [];
    Object.keys(N).forEach(function (k) {
      ["bendra", "PI", "VPI"].forEach(function (r) {
        var n = N[k][r];
        if (!n) return;
        out.push({ raktas: k, rezimas: r, a: n.a, s: n.s, d: n.d, p: n.p });
        if (n.per) out.push({ raktas: k, rezimas: r, a: n.per.a, s: n.per.s, d: n.per.d, p: n.per.p });
      });
    });
    return out;
  }

  global.GP_TEISE = {
    TIKRINTA: TIKRINTA,
    cit: cit,
    sarasas: sarasas,
    apie: apie,
    tikrinta: tikrinta,
    url: url,
    aktas: aktas,
    uzpildyk: uzpildyk,
    raktai: function () { return Object.keys(N); },
    visos: visos,
    normos: NORMOS,
    vertesKategorija: vertesKategorija,
    sutartiesTrukme: sutartiesTrukme
  };
})(typeof window !== "undefined" ? window : this);
