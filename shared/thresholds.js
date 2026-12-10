/* ==================== VPT VERTĖS RIBOS ====================
 * Tarptautinio pirkimo ribos (intl_goods, intl_goods_cva, intl_works) - ES: Komisija jas peržiūri kas 2 metus
 * (nuo sausio 1 d.), galiojimo laikotarpis - GALIOJA. Pasikeitus atnaujink TIK šį failą (vienas tiesos šaltinis
 * visiems moduliams) ir GALIOJA; pasibaigus GALIOJA, GP_TAISYKLES.ribuGaliojimas() įspėja naudotoją.
 *
 * VPI - perkančioji organizacija (VPĮ, klasikinė direktyva 2014/24/ES)
 * PI  - perkantysis subjektas (PĮ sektorinis, direktyva 2014/25/ES)
 *
 * Visos vertės - EUR be PVM.
 * Naudojimas: window.GP_THRESHOLDS.VPI.intl_goods ir t. t.
 */
window.GP_THRESHOLDS = {
  VPI: { intl_goods: 216000, intl_goods_cva: 140000, intl_special: 750000, intl_works: 5404000, mv_goods: 70000, mv_works: 174000 },
  PI:  { intl_goods: 432000, intl_special: 1000000, intl_works: 5404000, mv_goods: 70000, mv_works: 174000 },
  // ES ribų galiojimas (perskaityta lietuviškai ES leidinių biuro saugykloje 2026-12-10): Komisijos deleguotasis reglamentas (ES) 2025/2150
  // (Direktyva 2014/25/ES 15 str.: 432 000 ir 5 404 000 EUR) ir (ES) 2025/2152 (Direktyva 2014/24/ES 4 str.: 5 404 000, 140 000 ir 216 000 EUR) -
  // „dėl 2026-2027 m. ... ribų“, taikomi nuo 2026-01-01. Specialiųjų paslaugų (intl_special) ir mažos vertės (mv_*) ribų šie reglamentai nekeičia,
  // todėl jų galiojimas čia neribojamas. Naujas laikotarpis - nauji skaičiai ir nauja GALIOJA (nuo, iki, aktai).
  GALIOJA: { nuo: "2026-01-01", iki: "2027-12-31", ribos: ["intl_goods", "intl_goods_cva", "intl_works"],
             aktai: ["Komisijos deleguotasis reglamentas (ES) 2025/2150", "Komisijos deleguotasis reglamentas (ES) 2025/2152"],
             aktaiEn: ["Commission Delegated Regulation (EU) 2025/2150", "Commission Delegated Regulation (EU) 2025/2152"] },
  // Dalių išimtis (abu įstatymai, GP_TEISE "dalys_supaprastintai"; perskaityta e-tar 2026-09-26): tarptautinės vertės
  // pirkimo dalims, kurių kiekviena mažesnė už šias sumas, galima supaprastinta tvarka, jei jų bendra vertė
  // ne didesnė kaip dalisProc procentų visų dalių vertės. Skaičiai įrašyti pačiame įstatyme (ne VPT peržiūrimi).
  DALYS: { prekes_paslaugos: 80000, darbai: 1000000, dalisProc: 20 },
  // Pirkimo sutarties turinio reikalavimų išimtis (PĮ 95 str. 4 d. / VPĮ 87 str. 5 d., GP_TEISE "sut_isimtis"; perskaityta e-tar
  // 2026-10-09): reikalavimai gali būti netaikomi raštu sudaromai sutarčiai, kurios numatoma vertė mažesnė už šią sumą. Įrašyta įstatyme.
  SUTARTIS: { reikalavimaiNuo: 15000 },
  // Centrinė perkančioji organizacija (PĮ 37 str. 2 d., GP_TEISE "cpo_maza_verte"; perskaityta e-tar 2026-12-02): pareigos pirkti iš jos gali būti
  // nesilaikoma mažos vertės neskelbiamame pirkime, kurio numatoma sutarties vertė MAŽESNĖ už šią sumą (lygi - pareiga galioja). Įrašyta įstatyme.
  CPO: { nebutinaIki: 15000 },
  // Pirkimų tik pagal kainą metinės vertės riba, procentais nuo bendros pirkimų vertės (PĮ 64 str. 2 d. / VPĮ 55 str. 2 d.,
  // GP_TEISE "en_tik_kaina_riba"; perskaityta e-tar 2026-10-26). Įrašyta įstatyme; VPĮ riba 50 proc. - 2021-09-30 įstatymo Nr. XIV-545 redakcija.
  TIK_KAINA: { PI: 70, VPI: 50 },
  // Standartinis PVM tarifas (Pridėtinės vertės mokesčio įstatymo 2 straipsnio 32 dalis: „Standartinis PVM tarifas - 21 procento PVM
  // tarifas“; 19 straipsnio 1 dalis - kada jis taikomas; perskaityta e-tar aktualioje redakcijoje 2026-10-13). Naudoja PP-salygos sutarties
  // projekto kainos eilutės (PVM ir suma su PVM apskaičiuojami iš rengėjo įrašytos sumos be PVM) ir PP-report bei PP-protocol (sumos su ir be PVM, nuo 2026-10-14).
  MOKESCIAI: { pvmStandartinis: 0.21 },
  // EPSO-G politikos slenkstis kastu-naudos analizei (pp-cost-benefit).
  // PASTABA: politikos (ne istatymo) riba, diskusines stadijos - tikslinti patvirtinus.
  CBA: { privaloma: 20000000, rekomenduojama: 10000000 }
};
