/* ============================================================================
 * G-Procure  shared/organizacijos.js   (window.GP_ORG)
 * ----------------------------------------------------------------------------
 * PIRKIMO VYKDYTOJŲ REGISTRAS (window.GP_ORG). Įrankis nuo 2026-09-24 skirtas
 * bet kurio CVP IS pirkimo dokumentams: pirkimo vykdytojas ir teisinis režimas
 * (PĮ / VPĮ) atpažįstami iš skelbimo (cvpis.js) ir patvirtinami naudotojo.
 * Šis registras tik PAPILDO: žinomai organizacijai duoda patikrintas viešas
 * nuorodas (pirkimų sąrašas CVP IS, taisyklės, planas) ir sieja ją su žinių
 * bazės šaltiniu (zinios.js, tipas „perkanciojo_taisykles“).
 *
 * Iki 2026-09-26 gyveno PP-tiekejams/. Dabar jį naudoja ir bendra pirkimo kortelė
 * (shared/pirkimo-kortele.js): vykdytojo sąrašas ir tikėtinas režimas imami iš ČIA,
 * tad organizacija ar jos režimas keičiami vienoje vietoje. PP-tiekejams sw.js jį
 * turi sąraše SAVI.
 *
 * TAISYKLĖS:
 *   - Organizacijos taisyklių šaltinis įrašomas TIK perskaitytas ir patikrintas
 *     (data „patikrinta“). Be jo `taisykles: null`, ir sąsaja sako, kad
 *     organizacijos taisyklių registre nėra - ne spėja.
 *   - `rezimasTiketinas` - ką organizacija paprastai taiko; konkretaus pirkimo
 *     režimą lemia SKELBIMAS su direktyva; nacionalinis skelbimas su „Teisinis
 *     pagrindas: Kitas“ režimo nenurodo (2026-10-17: Energy cells 9614756 ir LITGRID
 *     mažos vertės skelbimai - „perkančiosios organizacijos“ formos, o jų pirkimo
 *     dokumentai - „Perkantysis subjektas“ ir PĮ) - tada siūlomas šis režimas,
 *     nepatvirtintas. Nesutapimas su skelbimu rodomas naudotojui, ne nutylimas.
 *   - `cvpisPaieska` - pirkimo vykdytojo lauko reikšmė CVP IS sąrašo adresui;
 *     patikrinta curl 2026-09-24 (sąrašas grąžino šios organizacijos pirkimus).
 *   - `sektorius` (2026-11-20) - veiklos sektorius: "elektra" (elektros perdavimas, elektros energijos kaupimas), "dujos" (dujų perdavimas),
 *     "valdymas" (grupės valdymas). Nuo jo priklauso, ar siūlomi elektros sektoriaus tinklo kodekso dėl kibernetinio saugumo
 *     (Deleguotasis reglamentas (ES) 2024/1366) reikalavimai (shared/kibernetinis-saugumas.js).
 *   - `centrinesValdzios` - ar organizacija įrašyta į centrinės valdžios institucijų
 *     sąrašą (GP_TEISE „centrines_valdzios_sarasas“). Nuo to priklauso VPĮ tarptautinio
 *     pirkimo riba prekėms ir paslaugoms (shared/taisykles.js). Sąrašas perskaitytas e-tar
 *     2026-09-27 (suvestinė redakcija nuo 2024-02-07): nė vienos iš keturių įmonių jame
 *     nėra; EPSO-G tą pačią dieną patvirtino ir pirkimų komanda. Naujai organizacijai
 *     laukas rašomas tik perskaičius sąrašą - be jo variklis tarpinei vertei klausia.
 *   - `jarKodas` (nuo 2026-11-04) - juridinio asmens kodas iš Juridinių asmenų registro (viešųjų duomenų jungtis, patikrinta 2026-11-04); PP-esg tiekėjų paieškai
 *     viešuose sutarčių duomenyse pagal perkantįjį subjektą.
 *   - `rekvizitai` (nuo 2026-10-11) - organizacijos, kaip sutarties šalies, rekvizitai: juridinio asmens kodas, adresas, PVM
 *     mokėtojo kodas, atsiskaitomoji sąskaita, bankas ir jo kodas, telefonas, el. paštas. Rašomi TIK iš pačios organizacijos
 *     dokumentų: LITGRID AB - iš jos sutarčių formų (prekių ir paslaugų pirkimo-pardavimo bei projektavimo ir statybos rangos
 *     sutarčių specialiosios sąlygos, PP-salygos/templates/sutartys/); PP-salygos testai tikrina, kad registras sutampa su
 *     šiomis formomis. Naudoja PP-salygos sutarties generatorius ten, kur formoje pirkimo vykdytojo sąskaita ir bankas palikti
 *     tušti (projektavimo paslaugų sutarties 7.1 punktas) - naudotojo taisyklė 2026-10-11: pirkimo vykdytojo rekvizitai
 *     rengiant sutarties projektą žinomi, todėl įrašomi automatiškai. Kitoms organizacijoms - `null` (formų nėra).
 * ==========================================================================*/
;(function (global) {
  "use strict";

  var PATIKRINTA = "2026-09-24";
  /* mvApklausa (2026-11-06, naudotojo sprendimas): mažos vertės apklausos rūšis pagal įmonės aprašą - kada galima neskelbiama
     apklausa (ir žodžiu) ir kokie punktai; perskaityta iš aprašų. Įmonei, kurios aprašo G-Procure neturi, - null (rūšis nesiūloma).
     neskelbiamaIki - riba eurais be PVM; griezta: true - aprašas sako „mažesnė kaip“ (riba nebeleidžia), be jo - „neviršija“ (imtinai). */

  var ORGANIZACIJOS = [
    { id: "litgrid", pavadinimas: "LITGRID AB", jarKodas: "302564383", atpazinimas: /\blitgrid\b/i, cvpisPaieska: "LITGRID AB", rezimasTiketinas: "PI", centrinesValdzios: false, sektorius: "elektra",
      nuorodos: { taisykles: "https://www.litgrid.eu/index.php/apie-litgrid/litgrid-pirkimai/pirkimu-taisykles/837", planas: "https://www.litgrid.eu/index.php/apie-litgrid/litgrid-pirkimai/pirkimai/829" },
      taisykles: { saltinis: "S3", patikrinta: "2026-09-02", pastaba: { lt: "Mažos vertės pirkimų aprašas ir informacija tiekėjams (LITGRID svetainė).", en: "Low-value procurement rules and supplier information (LITGRID website)." } },
      rekvizitai: { kodas: "302564383", adresas: "Karlo Gustavo Emilio Manerheimo g. 8, LT-05131 Vilnius", pvmKodas: "LT100005748413", saskaita: "LT242150051000021766",
                    bankas: "OP Corporate Bank plc Lietuvos filialas", bankoKodas: "21500", telefonas: "+370 707 02171", elPastas: "info@litgrid.eu",
                    saltinis: "LITGRID AB sutarčių formos (prekių, paslaugų ir rangos sutarčių specialiosios sąlygos)", patikrinta: "2026-10-11" },
      mvApklausa: { neskelbiamaIki: 15000, rastuNuo: 5000,
                    aprasas: { lt: "mažos vertės pirkimų tvarkos aprašą (2025-04-28 įsak. Nr. 25IS-54)", en: "low-value procurement rules (order No. 25IS-54 of 2025-04-28)" },
                    punktai: { neskelbiama: "27.2.2, 29.1 p.", rastu: "27.2.3 p.", virs: "27.1, 27.2.1, 29 p.", visada: "28 p." }, patikrinta: "2026-11-06" },
      patikrinta: PATIKRINTA },
    // Amber Grid (2026-10-22): svetainės „Viešieji pirkimai“ nuoroda „Mažos vertės pirkimų tvarkos aprašas“ veda į nebeveikiantį seną
    // CVP IS adresą (mw.eviesiejipirkimai.lt neatsako), todėl taisyklės neįrašytos - tik pirkimų puslapis.
    // mvApklausa (2026-12-01, naudotojo leidimas): aprašas rastas CVP IS mažos vertės pirkimų aprašų sąraše (per viešųjų duomenų jungtį, viespirkiai.org):
    // keturios redakcijos, naujausia - vadovo 2024-08-30 įsak. Nr. 1-56 (PDF sukurtas 2024-09-04); perskaityta visa. 21 punktas - lentelė su dviem
    // skiltimis (skelbiama ir neskelbiama apklausa), kiekviena savo numeracija: neskelbiama apklausa - kai vertė MAŽESNĖ kaip 15 000 Eur (neskelbiamos
    // skilties 21.2.1 p.; griežta riba), žodžiu arba raštu (21.1.2 p.), ne mažiau kaip 3 tiekėjai su išimtimis (21.1.1 p.), kiti atvejai -
    // 21.2.2-21.2.22 p. (ir motyvuotu Komisijos sprendimu); skelbiama apklausa - visais atvejais (skelbiamos skilties 21.2.1 p.); nacionalinio
    // saugumo apklausos raštu taisyklės (kaip LITGRID 27.2.3 p.) šioje redakcijoje nėra. Jei įmonė paskelbs naujesnę redakciją - perskaityti iš naujo.
    { id: "amber-grid", pavadinimas: "AB Amber Grid", jarKodas: "303090867", atpazinimas: /\bamber\s*grid\b/i, cvpisPaieska: "Amber Grid", rezimasTiketinas: "PI", centrinesValdzios: false, sektorius: "dujos",
      nuorodos: { pirkimai: "https://ambergrid.lt/viesieji-pirkimai/10" }, taisykles: null,
      mvApklausa: { neskelbiamaIki: 15000, griezta: true, tiekejuMin: 3,
                    aprasas: { lt: "mažos vertės pirkimų tvarkos aprašą (2024-08-30 įsak. Nr. 1-56; naujausia viešai rasta redakcija)", en: "low-value procurement rules (order No. 1-56 of 2024-08-30; latest version found publicly)" },
                    punktai: { neskelbiama: "neskelbiamos apklausos 21.1.2, 21.2.1 p.", tiekejai: "21.1.1 p.", virs: "21.2.2-21.2.22 p.", visada: "skelbiamos apklausos 21.2.1 p." },
                    saltinis: "https://viespirkiai.org/failas/49893239", patikrinta: "2026-12-01" },
      // Rekvizitai (2026-11-03): iš įmonės paskelbtų CVP IS sutarčių projektų (specialiosios sąlygos) ir bendrųjų pirkimo sąlygų
      rekvizitai: { kodas: "303090867", adresas: "Laisvės pr. 10, LT-04215 Vilnius", gatve: "Laisvės pr. 10", pastoKodas: "LT-04215", pvmKodas: "LT100007844014", saskaita: "LT71 7044 0600 0790 5969",
                    bankas: "AB SEB bankas", bankoKodas: "70440", telefonas: "+370 5 236 0855", elPastas: "info@ambergrid.lt", incidentuPastas: "cyber@ambergrid.lt",
                    saltinis: "AB „Amber Grid“ paskelbti CVP IS sutarčių projektai ir pirkimo sąlygos", patikrinta: "2026-11-03" },
      patikrinta: "2026-10-22" },
    // EPSO-G (2026-10-22): svetainėje - EPSO-G įmonių grupės pirkimų politika (valdyba 2021-12-21, galioja nuo 2022-02-21; taikoma visoms
    // grupės įmonėms) ir 5 metų reikšmingų pirkimų planas; mažos vertės pirkimų tvarkos aprašo svetainėje nėra
    { id: "epso-g", pavadinimas: "UAB EPSO-G", jarKodas: "302826889", atpazinimas: /\bepso[\s­‐‑-]*g\b/i, cvpisPaieska: "EPSO-G", rezimasTiketinas: "VPI", centrinesValdzios: false, sektorius: "valdymas",
      nuorodos: { pirkimai: "https://epsog.lt/informacija-partneriams", taisykles: "https://epsog.lt/wp-content/uploads/2026/08/20211221_Grupes_Pirkimu_politika.pdf",
                  planas5: "https://epsog.lt/wp-content/uploads/2026/08/EPSO-G_pirkimu_planas.pdf" }, mvApklausa: null,
      taisykles: { saltinis: "S11", patikrinta: "2026-10-22", pav: { lt: "grupės pirkimų politika", en: "group procurement policy" },
                   pastaba: { lt: "EPSO-G įmonių grupės pirkimų politika - principai, planavimas, centralizuoti pirkimai (taikoma visoms grupės įmonėms).", en: "EPSO-G group procurement policy - principles, planning, centralised procurement (applies to all group companies)." } },
      // Rekvizitai (2026-11-30, PP-sutartys pilotas): iš UAB „EPSO-G“ CVP IS paskelbtų 2026 m. susitarimų ir rašto blanko (buveinė, PVM mokėtojo kodas,
      // atsiskaitomoji sąskaita, bankas, bendras el. paštas); telefono blanke - mobilusis numeris, todėl neįrašytas
      rekvizitai: { kodas: "302826889", adresas: "Laisvės pr. 10, LT-04215 Vilnius", gatve: "Laisvės pr. 10", pastoKodas: "LT-04215", pvmKodas: "LT100007031415", saskaita: "LT49 7044 0600 0783 9920",
                    bankas: "AB SEB bankas", bankoKodas: "70440", telefonas: null, elPastas: "info@epsog.lt",
                    saltinis: "UAB „EPSO-G“ CVP IS paskelbti susitarimai ir raštai (2026 m.)", patikrinta: "2026-11-30" },
      patikrinta: "2026-10-22" },
    // Energy cells (2026-10-22): mažos vertės pirkimų tvarkos aprašas (vadovo 2024-07-10 įsak. Nr. 24BV-37) parengtas pagal PĮ
    // („Įstatymas“ - perkančiųjų subjektų įstatymas), todėl ir tikėtinas režimas - PĮ; principus nustato EPSO-G grupės pirkimų politika
    { id: "energy-cells", pavadinimas: "UAB Energy cells", jarKodas: "305689545", atpazinimas: /\benergy[\s­‐‑-]*cells\b/i, cvpisPaieska: "Energy cells", rezimasTiketinas: "PI", centrinesValdzios: false, sektorius: "elektra",
      nuorodos: { pirkimai: "https://energy-cells.eu/viesieji-pirkimai/", taisykles: "https://energy-cells.eu/wp-content/uploads/2024/07/24BV-37_MVPTA_tvirtinimas.pdf" },
      mvApklausa: { neskelbiamaIki: 15000, tiekejuMin: 3,
                    aprasas: { lt: "mažos vertės pirkimų tvarkos aprašą (2024-07-10 įsak. Nr. 24BV-37)", en: "low-value procurement rules (order No. 24BV-37 of 2024-07-10)" },
                    punktai: { prioritetas: "3.15 p.", neskelbiama: "3.24.1, 4.1.2.3 p.", virs: "3.24 p.", tiekejai: "3.23 p." }, patikrinta: "2026-11-06" },
      taisykles: { saltinis: "S12", patikrinta: "2026-10-22", pav: { lt: "mažos vertės pirkimų tvarkos aprašas", en: "low-value procurement rules" },
                   pastaba: { lt: "Mažos vertės pirkimų tvarkos aprašas (2024-07-10 įsak. Nr. 24BV-37), pagal PĮ.", en: "Low-value procurement rules (order No. 24BV-37 of 2024-07-10), under the Utilities Procurement Law (PĮ)." } },
      patikrinta: "2026-10-22" }
  ];

  var REZIMAI = {
    PI:  { lt: "PĮ (perkantysis subjektas)", en: "PĮ (contracting entity, utilities law)", trumpas: "PĮ" },
    VPI: { lt: "VPĮ (perkančioji organizacija)", en: "VPĮ (contracting authority, classic law)", trumpas: "VPĮ" }
  };

  // Organizacija pagal pavadinimą iš skelbimo (arba įvestą ranka); minkštieji brūkšneliai iš PDF suvienodinami
  function rask(pavadinimas) {
    var p = String(pavadinimas || "").replace(/[­‐‑]/g, "-");
    if (!p.trim()) return null;
    return ORGANIZACIJOS.filter(function (o) { return o.atpazinimas.test(p); })[0] || null;
  }
  function pagalId(id) { return ORGANIZACIJOS.filter(function (o) { return o.id === id; })[0] || null; }
  function sarasoUrl(o, nuo) { return global.GP_CVPIS ? global.GP_CVPIS.URL.organizacijosSarasas(o.cvpisPaieska, nuo) : null; }
  // Sutarties šalies rekvizitai pagal organizacijos id arba pavadinimą; nežinomai ar be rekvizitų - null (nespėjama)
  function rekvizitai(kas) { var o = pagalId(kas) || rask(kas); return o && o.rekvizitai ? o.rekvizitai : null; }

  global.GP_ORG = { version: "0.6.0", PATIKRINTA: PATIKRINTA, ORGANIZACIJOS: ORGANIZACIJOS, REZIMAI: REZIMAI, rask: rask, pagalId: pagalId, sarasoUrl: sarasoUrl, rekvizitai: rekvizitai };
})(typeof window !== "undefined" ? window : this);
