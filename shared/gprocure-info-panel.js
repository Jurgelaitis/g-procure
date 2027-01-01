/* ============================================================================
 * G-Procure · Bendras DVIEJŲ LYGIŲ pagalbos komponentas (Info Panel + Details)
 * ----------------------------------------------------------------------------
 * STANDARTINIS komponentas visiems G-Procure moduliams - VIENAS failas shared/.
 * Iki 2026-09-23 jis gyveno PP-esg/components/, o PP-carbon ir PP-esg turėjo po
 * įterptą jo kopiją, tad taisymai pasiekdavo tik vieną vietą (pvz., siauro ekrano
 * taisyklė buvo tik PP-tiekejams). Kopijų nedaryti - jungti šį failą.
 *
 *  1 lygis - trumpas sutraukiamas blokas modulio viršuje
 *            ("Kas tai ir kaip naudotis"): paskirtis, žingsniai, pastaba.
 *            Būsena (atidaryta/suskleista) išsaugoma naršyklėje.
 *  2 lygis - detali instrukcija MODALINIAME lange (tame pačiame faile):
 *            išsamus paaiškinimas su kontekstu (CSRD/CSDDD), vizuali proceso
 *            schema, sąvokų paaiškinimai su pavyzdžiais ir DUK.
 *
 * Perkėlimas į kitą modulį = keičiamas TIK tekstinis turinys (content) ir
 * schemos žingsniai. Struktūra, stilius, elgsena ir prieinamumas vienodi.
 *
 * Naudojimas:
 * --------------------------------------------------------------------------
 *   <script src="../shared/gprocure-info-panel.js"></script>
 *   <div id="infoPanelMount"></div>
 *
 *   GProcureInfoPanel.mount({
 *     target: '#infoPanelMount',
 *     moduleId: 'pp-esg',            // unikalus -> atskiras būsenos įsiminimas
 *     getLang: () => currentLang,    // funkcija -> 'lt' | 'en'
 *     content: {                     // skiltis pagal numatymą suskleista (2026-10-21; defaultOpen: true - tik testams)
 *       lt: {
 *         title, purpose, stepsTitle, steps:[...], noteTitle, note,
 *         moreLabel,                 // "Plačiau" (nebūtina)
 *         details: {                 // 2 lygis (nebūtina; nėra -> nerodomas "Plačiau")
 *           title, intro,
 *           stepsTitle, steps:[...],    // nebūtina (2026-10-19): išsamūs žingsniai - kai 1 lygyje tik santrauka (PP-salygos)
 *           noteTitle, note,            // nebūtina (2026-10-19): išsami pastaba (kas siunčiama ir saugoma)
 *           processTitle, process:[{title,text}],
 *           conceptsTitle, concepts:[{term,def,example}],
 *           faqTitle, faq:[{q,a}],
 *           closeLabel
 *         }
 *       },
 *       en: { ... }
 *     }
 *   });
 *
 *   GProcureInfoPanel.refresh();     // perjungus kalbą
 *
 *   onMore: function () { ... }     // nebūtina: modulis jau turi išsamią pagalbą (PP-protocol,
 *                                   // PP-negotiation, PP-market-KPI) - „Plačiau“ veda į ją,
 *                                   // o ne į dubliuojantį 2 lygio langą (Q4, 2026-09-26)
 *
 * Naudoja bendrus G-Procure CSS kintamuosius -> automatiškai dera prie modulio.
 *
 * Duomenų šaltiniai (2026-11-24, naudotojo pasiūlymas): įrankiams, kurie jungiasi prie išorinių duomenų bazių ar
 * šaltinių, skiltyje rodomas suskleistas sąrašas „Duomenų šaltiniai: ...“ - kas tai, kokie duomenys ir kaip gaunami
 * (tiesiai iš naršyklės ar per G-Procure serverį). Sąrašas - SALTINIAI ir IRANKIU_SALTINIAI žemiau; įrankiui pradėjus
 * naudoti naują šaltinį (ar nustojus) - taisyti čia (sargas shared/testai.html lygina su įrankių kodu).
 *
 * Vaizdo įrašai (2026-12-10, naudotojo sprendimas): įrankiui, apie kurį yra G-Procure YouTube filmas, skiltyje - eilutė
 * „Vaizdo įrašas apie įrankį (anglų k.): Žiūrėti YouTube“ (VAIZDO_IRASAI žemiau). Tik nuoroda, be įterpto grotuvo.
 * ==========================================================================*/
(function (global) {
  "use strict";

  var STYLE_ID = "gpi-styles";
  var LS_PREFIX = "gprocure.infoPanel.";
  var current = null;        // paskutinė konfigūracija (refresh)
  var modalEl = null;        // modalinio lango DOM (kuriamas vieną kartą)
  var lastFocus = null;      // elementas, į kurį grąžinamas focus uždarius
  var keyHandler = null;

  /* Duomenų šaltiniai (2026-11-24). t - trumpas pavadinimas santraukos eilutei [lt, en]; kaip: "narsykle" - naršyklė kreipiasi į šaltinį pati, "serveris" - kreipiasi G-Procure serveris,
     naršyklė gauna tik rezultatą. Tekstai - tik tai, ką įrankiai tikrai gauna (patikrinta pagal kodą 2026-11-24). */
  var SALTINIAI = {
    fred: { t: ["FRED", "FRED"], kaip: "serveris", nuoroda: "https://fred.stlouisfed.org/",
      lt: ["FRED (Sent Luiso federalinis rezervų bankas)", "Naftos, gamtinių dujų ir metalų kainos (pirminiai šaltiniai - JAV Energetikos informacijos administracija (EIA) ir Tarptautinis valiutos fondas (TVF)), JAV gamintojų ir importo kainų indeksai (JAV darbo statistikos biuras)"],
      en: ["FRED (Federal Reserve Bank of St. Louis)", "Oil, natural gas and metal prices (primary sources: U.S. Energy Information Administration (EIA) and International Monetary Fund (IMF)), U.S. producer and import price indices (U.S. Bureau of Labor Statistics)"] },
    nyfed: { t: ["Niujorko FRB", "New York Fed"], kaip: "serveris", nuoroda: "https://www.newyorkfed.org/research/policy/gscpi",
      lt: ["Niujorko federalinis rezervų bankas", "Pasaulinio tiekimo sutrikimų indeksas (GSCPI)"],
      en: ["Federal Reserve Bank of New York", "Global Supply Chain Pressure Index (GSCPI)"] },
    eurostat: { t: ["Eurostatas", "Eurostat"], kaip: "narsykle", nuoroda: "https://ec.europa.eu/eurostat",
      lt: ["Eurostatas", "ES gamintojų kainų indeksas (plastikai pirminėmis formomis) ir vandens bei oro transporto paslaugų kainų indeksai"],
      en: ["Eurostat", "EU producer price index (plastics in primary forms) and water and air transport services price indices"] },
    /* 2026-11-30: PP-sutartys parengto susitarimo patikra (shared/osp-indeksai.js EUROSTAT) - atskirai, kad rinkos rodiklių įrankio aprašas jo neminėtų */
    eurostat_hicp: { t: ["Eurostatas", "Eurostat"], kaip: "narsykle", nuoroda: "https://ec.europa.eu/eurostat/web/hicp",
      lt: ["Eurostatas", "ES suderintas vartotojų kainų indeksas (Europos Sąjunga, euro zona, Lietuva) - indeksų reikšmėms susitarime palyginti"],
      en: ["Eurostat", "Harmonised index of consumer prices (European Union, euro area, Lithuania) - to compare the index values in the agreement"] },
    comext: { t: ["Comext", "Comext"], kaip: "narsykle", nuoroda: "https://ec.europa.eu/eurostat/web/international-trade-in-goods/database",
      lt: ["Eurostato Comext", "ES importas iš ne ES šalių pagal prekes ir kilmės šalis"],
      en: ["Eurostat Comext", "EU imports from non-EU countries by product and country of origin"] },
    ecb: { t: ["ECB", "ECB"], kaip: "narsykle", nuoroda: "https://data.ecb.europa.eu/",
      lt: ["Europos Centrinis Bankas", "Euro orientacinis kursas JAV doleriui (dolerinėms kainoms perskaičiuoti eurais)"],
      en: ["European Central Bank", "Euro reference exchange rate against the U.S. dollar (to convert dollar prices to euro)"] },
    osp: { t: ["VDA", "State Data Agency"], kaip: "serveris", nuoroda: "https://dataportal.gov.lt/",
      lt: ["Lietuvos duomenų portalas (Valstybės duomenų agentūra)", "Lietuvos vartotojų, gamintojų, paslaugų ir statybos sąnaudų kainų indeksai, darbo užmokestis"],
      en: ["Lithuanian Data Portal (State Data Agency)", "Lithuanian consumer, producer, services and construction cost price indices, wages"] },
    vpt: { t: ["VPT CVP IS", "VPT CVP IS"], kaip: "serveris", nuoroda: "https://viesiejipirkimai.lt/",
      lt: ["Viešųjų pirkimų tarnyba - CVP IS duomenys", "Paskelbti pirkimai: pavadinimai, pirkimo vykdytojai, būdai, terminai, būsenos, BVPŽ kodai, vertės (serverio kopija ne senesnė kaip 6 val.)"],
      en: ["Public Procurement Office - CVP IS data", "Published procurements: titles, contracting authorities and entities, procedures, deadlines, statuses, CPV codes, values (server copy no older than 6 hours)"] },
    cvpis_dok: { t: ["CVP IS dokumentai", "CVP IS documents"], kaip: "serveris", nuoroda: "https://viesiejipirkimai.lt/",
      lt: ["CVP IS pirkimo dokumentai", "Vieši pasirinkto pirkimo dokumentai (ZIP); serveris juos perduoda ir neišsaugo"],
      en: ["CVP IS procurement documents", "Public documents of the selected procurement (ZIP); the server passes them on and does not store them"] },
    vda_sutartys: { t: ["data.gov.lt", "data.gov.lt"], kaip: "serveris", nuoroda: "https://data.gov.lt/",
      lt: ["Valstybės duomenų agentūra (data.gov.lt) - viešųjų pirkimų sutartys", "CVP IS registruotos sutartys: pirkėjai, tiekėjai, vertės, datos (licencija CC BY 4.0)"],
      en: ["State Data Agency (data.gov.lt) - public procurement contracts", "Contracts registered in CVP IS: buyers, suppliers, values, dates (licence CC BY 4.0)"] },
    vpt_sutartys: { t: ["VPT", "VPT"], kaip: "serveris", nuoroda: "https://vpt.lrv.lt/",
      lt: ["Viešųjų pirkimų tarnyba - sutarčių duomenų failai", "Naujausių sutarčių tiekėjai ir pirkimo vykdytojai bei sutarčių ir jų pakeitimų ryšiai; kopija serveryje atnaujinama, kai tarnyba paskelbia naujus failus"],
      en: ["Public Procurement Office - contract data files", "Suppliers and buyers of the latest contracts and links between contracts and their amendments; the server copy is updated when the Office publishes new files"] },
    vda_pirkimai: { t: ["data.gov.lt", "data.gov.lt"], kaip: "serveris", nuoroda: "https://data.gov.lt/",
      lt: ["Valstybės duomenų agentūra (data.gov.lt) - VPT pirkimų ataskaitų duomenys", "Pirkimo vykdytojo sudarytos sutartys ir jų tiekėjai (tiekėjams importuoti)"],
      en: ["State Data Agency (data.gov.lt) - Public Procurement Office procurement report data", "Contracts concluded by the contracting authority or entity and their suppliers (to import suppliers)"] },
    ted: { t: ["TED", "TED"], kaip: "serveris", nuoroda: "https://ted.europa.eu/",
      lt: ["TED (Europos Sąjungos leidinių biuras)", "ES sutarčių sudarymo skelbimai: laimėtojai ir vertės"],
      en: ["TED (Publications Office of the European Union)", "EU contract award notices: winners and values"] },
    rc: { t: ["Registrų centras", "Centre of Registers"], kaip: "serveris", nuoroda: "https://data.gov.lt/",
      lt: ["Registrų centras (data.gov.lt) - juridinių asmenų finansinės ataskaitos", "Pardavimo pajamos - tik suskaičiuoti, kiek įmonių atitiktų ribą (įmonių pavadinimai nerodomi)"],
      en: ["Centre of Registers (data.gov.lt) - financial statements of legal entities", "Sales revenue - only to count how many companies would meet the threshold (company names are not shown)"] },
    rc_statusas: { t: ["Registrų centras", "Centre of Registers"], kaip: "serveris", nuoroda: "https://www.registrucentras.lt/jar/p/",
      lt: ["Registrų centras (data.gov.lt) - Juridinių asmenų registro atvirieji duomenys", "Tiekėjo teisinis statusas pagal įmonės kodą (veikia, reorganizuojamas, bankrutuoja, išregistruotas); duomenys atnaujinami su vėlavimu, būklės data rodoma"],
      en: ["Centre of Registers (data.gov.lt) - Register of Legal Entities open data", "Supplier legal status by company code (active, under reorganisation, going bankrupt, removed); data are updated with a delay, the date is shown"] },
    sank_es: { t: ["ES sankcijos", "EU sanctions"], kaip: "serveris", nuoroda: "https://webgate.ec.europa.eu/fsd/fsf",
      lt: ["ES finansinių sankcijų sąrašas (Europos Komisija)", "Asmenys ir subjektai, kuriems taikomos ES sankcijos (serverio kopija; sąrašo data rodoma rezultate)"],
      en: ["EU financial sanctions list (European Commission)", "Persons and entities subject to EU sanctions (server copy; the list date is shown in the result)"] },
    sank_jt: { t: ["JT sankcijos", "UN sanctions"], kaip: "serveris", nuoroda: "https://main.un.org/securitycouncil/en/content/un-sc-consolidated-list",
      lt: ["JT Saugumo Tarybos konsoliduotas sankcijų sąrašas", "Asmenys ir subjektai, kuriems taikomos JT sankcijos (serverio kopija)"],
      en: ["UN Security Council Consolidated List", "Persons and entities subject to UN sanctions (server copy)"] },
    sank_ofac: { t: ["OFAC", "OFAC"], kaip: "serveris", nuoroda: "https://sanctionssearch.ofac.treas.gov/",
      lt: ["JAV iždo departamento OFAC sąrašai", "SDN ir konsoliduotas sankcijų sąrašai (serverio kopija)"],
      en: ["U.S. Treasury OFAC lists", "SDN and Consolidated sanctions lists (server copy)"] },
    sank_jk: { t: ["JK sankcijos", "UK sanctions"], kaip: "serveris", nuoroda: "https://www.gov.uk/government/publications/the-uk-sanctions-list",
      lt: ["Jungtinės Karalystės sankcijų sąrašas", "Asmenys ir subjektai, kuriems taikomos JK sankcijos (serverio kopija)"],
      en: ["UK Sanctions List", "Persons and entities subject to UK sanctions (server copy)"] }
  };
  /* Kuris įrankis (informacinės skilties moduleId) prie kurių šaltinių jungiasi. Įrankiai be išorinių duomenų - be įrašo (sąrašas nerodomas). */
  var IRANKIU_SALTINIAI = {
    "pp-market-kpi": ["fred", "nyfed", "eurostat", "comext", "ecb", "osp"],
    "pp-tiekejams": ["vpt", "cvpis_dok"],
    "pirkimu-korteles": ["vpt", "ted"]     /* ted - 2026-12-28, „Kiek pasiūlymų tikėtis?“ */,
    "mano-pirkimai": ["vpt"],
    "pp-graphs": ["vpt"],
    "pp-salygos": ["vpt"],     // 2026-12-14 - paketo patikros „Palyginti su CVP IS duomenimis“
    "pp-plan": ["vda_sutartys", "vpt"],     // vpt - 2026-12-31, „Ką skelbėte anksčiau“
    "pp-plan-verte": ["osp"],
    "pp-qual": ["vda_sutartys", "ted", "rc"],
    "pp-ts": ["vpt", "vda_sutartys", "ted"],     // vpt - 2026-12-22, žaliojo pirkimo vedlio „Rinka“
    "pp-sutartys": ["vda_sutartys", "osp", "eurostat_hicp", "rc_statusas"],
    "pp-viesos-sutartys": ["vda_sutartys", "vpt_sutartys", "rc_statusas"],
    "pp-report": ["rc_statusas"],
    "pp-esg": ["sank_es", "sank_jt", "sank_ofac", "sank_jk", "vda_pirkimai"]
  };
  function saltiniai(moduleId) {
    return (IRANKIU_SALTINIAI[moduleId] || []).map(function (id) { return Object.assign({ id: id }, SALTINIAI[id]); }).filter(function (x) { return x.lt; });
  }

  /* Vaizdo įrašai apie įrankius (2026-12-10, naudotojo sprendimas): G-Procure YouTube kanalo (@gprocure) filmai anglų kalba.
     Tik nuoroda naujame skirtuke - įterpto grotuvo nėra, todėl puslapis į YouTube nesikreipia, kol naudotojas nepaspaudžia.
     Naujas filmas apie įrankį - įrašyk čia (moduleId: YouTube ID ir trukmė, kaip ją rodo viešas YouTube puslapis žiūrovams, pvz., grojaraštyje). */
  var VAIZDO_IRASAI = {
    "pp-plan": { id: "70Ps2FUzemY", trukme: "2:24" },
    "pp-market-kpi": { id: "A98T9qs8wEs", trukme: "1:05" },
    "pp-ts": { id: "bTyeZzzzn6w", trukme: "2:38" },
    "pp-qual": { id: "iSPbYYdrRrA", trukme: "2:41" },
    "pp-salygos": { id: "gR0BuVTzteM", trukme: "2:41" },
    "pp-tiekejams": { id: "jXPPFEcjwVA", trukme: "2:47" },
    "pp-cost-benefit-ens": { id: "jJgwatOFDeM", trukme: "2:38" },
    "pp-negotiation": { id: "K4M-0u-xxNA", trukme: "1:19" },
    "pp-carbon": { id: "aI6IwF4XU1k", trukme: "2:46" },
    "pp-sutartys": { id: "ekuQWZdEU3M", trukme: "2:30" }
  };
  function vaizdoIrasas(moduleId) {
    var v = VAIZDO_IRASAI[moduleId];
    return v && /^[A-Za-z0-9_-]{11}$/.test(v.id) ? { id: v.id, trukme: v.trukme, nuoroda: "https://www.youtube.com/watch?v=" + v.id } : null;
  }

  var UI = {
    lt: { collapse: "Suskleisti", expand: "Išskleisti", more: "Plačiau", close: "Uždaryti", aria: "Informacinė skiltis", dialog: "Išsami instrukcija",
          trust: "Kaip G-Procure valdo DI ir saugo duomenis:", ai: "DI valdymas ir rizikų kontrolė", privacy: "Privatumo politika", cookies: "Slapukų nustatymai",
          fb: "Pastebėjote netikslumą ar turite idėją?", fbLink: "Pasiūlykite patobulinimą",
          src: "Duomenų šaltiniai:", srcBy: { narsykle: "gaunama tiesiai iš naršyklės", serveris: "gaunama per G-Procure serverį" },
          srcNote: "„Per G-Procure serverį“ - į šaltinį kreipiasi serveris, o naršyklė gauna tik rezultatą; „tiesiai iš naršyklės“ - jūsų naršyklė kreipiasi į šaltinį pati. Ką įrankis siunčia - privatumo politikoje.", srcLink: "atverti šaltinį",
          video: "Vaizdo įrašas apie įrankį (anglų k.):", videoLink: "Žiūrėti YouTube", videoNew: "atsidaro naujame skirtuke" },
    en: { collapse: "Collapse", expand: "Expand", more: "Learn more", close: "Close", aria: "Information panel", dialog: "Detailed guide",
          trust: "How G-Procure governs AI and protects data:", ai: "AI governance and risk control", privacy: "Privacy", cookies: "Cookie settings",
          fb: "Spotted an inaccuracy or have an idea?", fbLink: "Suggest an improvement",
          src: "Data sources:", srcBy: { narsykle: "fetched directly by your browser", serveris: "fetched via the G-Procure server" },
          srcNote: "“Via the G-Procure server” - the server queries the source and your browser receives only the result; “directly by your browser” - your browser queries the source itself. What the tool sends is described in the privacy policy.", srcLink: "open source",
          video: "Video about this tool:", videoLink: "Watch on YouTube", videoNew: "opens in a new tab" }
  };
  /* Svetainės šaknis (2026-10-05): DI valdymo ir privatumo puslapiai - šaknyje, šis failas - shared/ kataloge. Moduliai - pakatalogiuose,
     šaknies puslapiai (pirkimu-korteles.html) - šaknyje, todėl adresas skaičiuojamas iš šio skripto adreso, ne iš puslapio. */
  var SAKNIS = (function () {
    try { var src = document.currentScript && document.currentScript.src; return src ? new URL("..", src).href : ""; } catch (e) { return ""; }
  })();

  /* ---------------------------------------------------------------- *
   *  CSS (savaiminis įdėjimas; naudoja bendrus modulio kintamuosius)
   * ---------------------------------------------------------------- */
  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    var css = [
      /* --- 1 lygis: trumpas blokas --- */
      ".gpi{background:var(--color-white,#fff);border:1px solid var(--color-graphite-15,#E1E2E4);border-left:4px solid var(--color-emerald,#00A072);border-radius:var(--radius-md,12px);box-shadow:var(--shadow-card,0 1px 2px rgba(46,54,65,.04));margin-bottom:var(--space-3,24px);overflow:hidden}",
      ".gpi-head{display:flex;align-items:center;gap:var(--space-1,8px);padding:14px var(--space-3,24px);cursor:pointer;user-select:none}",
      ".gpi-ic{width:34px;height:34px;border-radius:9px;flex-shrink:0;display:flex;align-items:center;justify-content:center;background:var(--color-green-5,#EFF9F1);color:var(--color-emerald-strong)}",
      ".gpi-ic svg{width:19px;height:19px}",
      ".gpi-titles{flex:1;min-width:0}",
      ".gpi-title{font-size:16px;font-weight:700;color:var(--color-graphite,#2E3641);font-family:var(--font-base,'Nunito Sans',Arial,sans-serif)}",
      ".gpi-purpose{font-size:13px;color:var(--color-graphite-50-strong,#5B6470);margin-top:1px;line-height:1.45}",
      ".gpi-actions{display:flex;align-items:center;gap:8px;flex-shrink:0}",
      ".gpi-btn{display:inline-flex;align-items:center;gap:6px;background:transparent;border:1px solid var(--color-graphite-30,#C7CDD3);color:var(--color-graphite-50-strong,#5B6470);font-family:inherit;font-size:13px;font-weight:700;padding:6px 12px;border-radius:999px;cursor:pointer;transition:all 180ms ease}",
      ".gpi-btn:hover{border-color:var(--color-emerald,#00A072);color:var(--color-emerald-strong)}",
      ".gpi-btn.gpi-more{background:var(--color-emerald-strong);border-color:var(--color-emerald,#00A072);color:#fff}",
      ".gpi-btn.gpi-more:hover{background:var(--color-emerald-strong-hover);border-color:var(--color-emerald-120,#128A76);color:#fff}",
      ".gpi-btn:focus-visible,.gpi-x:focus-visible,.gpi-faq summary:focus-visible{outline:2px solid var(--color-emerald,#00A072);outline-offset:2px}",
      /* Mygtuko ikona be dydžio flex eilutėje gaudavo atsitiktinį dydį: lietuviškai 0 x 0 px
         (nematoma), angliškai 34 x 34 px, ir „Learn more" lūždavo į dvi eilutes (2026-09-23) */
      ".gpi-btn{white-space:nowrap}.gpi-btn svg{width:15px;height:15px;flex-shrink:0}",
      /* Siaurame ekrane mygtukai - į naują eilutę; kitaip pavadinimas ir aprašas suspaudžiami
         į 16-35 px stulpelį po vieną žodį (PP-esg ir PP-carbon telefone) */
      "@media(max-width:640px){.gpi-head{flex-wrap:wrap;align-items:flex-start}.gpi-titles{flex:1 1 calc(100% - 50px)}.gpi-actions{flex-basis:100%;justify-content:flex-start;flex-wrap:wrap}}",   // flex-wrap: 320 px „Suskleisti“ buvo nukirptas (2026-09-29); ikona - ties pavadinimu, mygtukai - kairėje, nuo ikonos krašto (2026-10-17; iki tol ikona - ilgo aprašo viduryje, mygtukai dešinėje)
      /* Telefone žingsniai be 66 px įtraukos po ikona - kitaip tekstui liko ~230 px (Q4, 2026-09-26) */
      "@media(max-width:640px){.gpi .gpi-head{padding:12px 16px}.gpi .gpi-inner{padding:0 16px 16px}}",
      ".gpi-chev{width:15px;height:15px;transition:transform 200ms ease}",
      ".gpi.collapsed .gpi-chev{transform:rotate(-90deg)}",
      ".gpi-body{max-height:3000px;overflow:hidden;transition:max-height 260ms ease,opacity 200ms ease,padding 200ms ease;opacity:1}",
      ".gpi.collapsed .gpi-body{max-height:0;opacity:0;padding-top:0;padding-bottom:0}",
      ".gpi-inner{padding:0 var(--space-3,24px) var(--space-3,24px) calc(var(--space-3,24px) + 34px + var(--space-1,8px))}",
      ".gpi-steps-title{font-size:12px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--color-graphite-50-strong,#5B6470);margin:4px 0 10px}",
      ".gpi-steps{display:grid;gap:10px;margin:0 0 var(--space-2,16px)}",
      "@media(min-width:760px){.gpi-steps{grid-template-columns:1fr 1fr}}",
      ".gpi-step{display:flex;gap:10px;align-items:flex-start}",
      ".gpi-num{width:24px;height:24px;border-radius:50%;flex-shrink:0;background:var(--color-emerald-strong);color:#fff;font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;margin-top:1px}",
      ".gpi-step-tx{font-size:14px;color:var(--color-graphite,#2E3641);line-height:1.45}",
      ".gpi-step-tx b{font-weight:700}",
      ".gpi-note{display:flex;gap:10px;background:var(--color-cyan-5,#E8F7F9);border:1px solid var(--color-graphite-15,#E1E2E4);border-radius:var(--radius-sm,8px);padding:12px 14px;font-size:13px;color:var(--color-graphite,#2E3641);line-height:1.5}",
      ".gpi-note svg{width:18px;height:18px;flex-shrink:0;color:var(--color-blue,#00667D);margin-top:1px}",
      ".gpi-note-title{font-weight:700;display:block;margin-bottom:2px}",
      ".gpi-trust{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;margin-top:10px;font-size:13px;color:var(--color-graphite-50-strong,#5B6470)}",
      ".gpi-trust svg{width:15px;height:15px;flex-shrink:0;color:var(--color-emerald-strong,#007554)}",
      ".gpi-trust a{color:var(--color-emerald-strong,#007554);font-weight:700;text-decoration:underline;text-underline-offset:2px}",
      /* Pasiūlymai (2026-11-28): nuoroda į laiško ruošinį „Kontaktai“ puslapyje su šiuo įrankiu */
      ".gpi-fb{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;margin-top:6px;font-size:13px;color:var(--color-graphite-50-strong,#5B6470)}",
      ".gpi-fb svg{width:15px;height:15px;flex-shrink:0;color:var(--color-emerald-strong,#007554)}",
      ".gpi-fb a{color:var(--color-emerald-strong,#007554);font-weight:700;text-decoration:underline;text-underline-offset:2px}",
      ".gpi-video{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;margin-top:10px;font-size:13px;color:var(--color-graphite-50-strong,#5B6470)}",
      ".gpi-video svg{width:15px;height:15px;flex-shrink:0;color:var(--color-emerald-strong,#007554)}",
      ".gpi-video a{color:var(--color-emerald-strong,#007554);font-weight:700;text-decoration:underline;text-underline-offset:2px}",
      /* Duomenų šaltiniai (2026-11-24): suskleistas sąrašas virš „Kaip G-Procure valdo DI ...“ */
      ".gpi-src{margin-top:10px;font-size:13px;color:var(--color-graphite-50-strong,#5B6470)}",
      ".gpi-src summary{cursor:pointer;display:flex;align-items:center;gap:6px;flex-wrap:wrap;list-style:none;width:fit-content;max-width:100%;border-radius:4px}",
      ".gpi-src summary::-webkit-details-marker{display:none}",
      ".gpi-src summary::after{content:'\\25B8';font-size:12px;transition:transform 150ms ease}",
      ".gpi-src[open] summary::after{transform:rotate(90deg)}",
      ".gpi-src summary svg{width:15px;height:15px;flex-shrink:0;color:var(--color-emerald-strong,#007554)}",
      ".gpi-src-v{color:var(--color-emerald-strong,#007554);font-weight:700;text-decoration:underline;text-underline-offset:2px}",
      ".gpi-src ul{list-style:none;margin:8px 0 0;padding:0;display:grid;gap:8px}",
      "@media(min-width:760px){.gpi-src ul{grid-template-columns:1fr 1fr}}",
      ".gpi-src li{border:1px solid var(--color-graphite-15,#E1E2E4);border-radius:var(--radius-sm,8px);padding:8px 10px;display:flex;flex-direction:column;gap:2px;min-width:0}",
      ".gpi-src li a{color:var(--color-emerald-strong,#007554);font-weight:700;overflow-wrap:anywhere}",
      ".gpi-src-ka{color:var(--color-graphite,#2E3641);line-height:1.4}",
      ".gpi-src-kaip{font-size:12px}",
      ".gpi-src-pastaba{margin:8px 0 0;font-size:12px;line-height:1.4}",
      /* --- 2 lygis: modalinis langas --- */
      ".gpi-overlay{position:fixed;inset:0;z-index:1000;display:none;align-items:flex-start;justify-content:center;padding:var(--space-3,24px);background:rgba(11,18,32,.55);backdrop-filter:blur(3px);overflow-y:auto}",
      ".gpi-overlay.open{display:flex}",
      ".gpi-modal{background:var(--color-white,#fff);width:100%;max-width:880px;border-radius:var(--radius-lg,16px);box-shadow:0 24px 60px rgba(11,18,32,.35);margin:auto;overflow:hidden;animation:gpiPop .22s ease;font-family:var(--font-base,'Nunito Sans',Arial,sans-serif)}",
      "@keyframes gpiPop{from{opacity:0;transform:translateY(10px) scale(.985)}to{opacity:1;transform:none}}",
      ".gpi-hero{position:relative;background:var(--gradient-dark, linear-gradient(120deg,#0B3B33 0%,#0E5247 45%,#00667D 100%));color:#fff;padding:var(--space-4,32px) var(--space-4,32px) var(--space-3,24px)}",
      /* Ant tamsaus gradiento tekstui - tik baltas ir green-15 (smaragdas-50 - 3,7:1, 2026-09-26) */
      ".gpi-hero-tag{display:inline-flex;align-items:center;gap:7px;font-size:12px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--color-green-15,#D7EEDB)}",
      ".gpi-hero-tag svg{width:15px;height:15px}",
      ".gpi-hero h2{font-size:24px;font-weight:700;margin:8px 0 0;line-height:1.2}",
      ".gpi-hero-intro{font-size:14px;line-height:1.6;color:rgba(255,255,255,.88);margin-top:12px;max-width:62ch}",
      ".gpi-x{position:absolute;top:18px;right:18px;width:38px;height:38px;border-radius:10px;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,.12);color:#fff;border:none;cursor:pointer;transition:background 180ms ease}",
      ".gpi-x:hover{background:rgba(255,255,255,.24)}",
      ".gpi-x svg{width:18px;height:18px}",
      ".gpi-mbody{padding:var(--space-4,32px);max-height:calc(90vh - 220px);overflow-y:auto}",
      ".gpi-sec{margin-bottom:var(--space-4,32px)}",
      ".gpi-sec:last-child{margin-bottom:0}",
      ".gpi-h3{font-size:13px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--color-emerald-strong);margin:0 0 16px;display:flex;align-items:center;gap:8px}",
      ".gpi-h3 svg{width:17px;height:17px}",
      /* proceso schema */
      ".gpi-flow{display:flex;gap:0;flex-wrap:wrap}",
      ".gpi-flow-step{flex:1;min-width:150px;position:relative;padding:0 10px;text-align:center}",
      ".gpi-flow-step:not(:last-child)::after{content:'';position:absolute;top:22px;right:-12px;width:24px;height:2px;background:var(--color-graphite-30,#C7CDD3)}",
      "@media(max-width:680px){.gpi-flow{flex-direction:column;gap:4px}.gpi-flow-step{display:flex;text-align:left;gap:12px;padding:8px 0;min-width:0}.gpi-flow-step:not(:last-child)::after{display:none}}",
      ".gpi-flow-node{width:46px;height:46px;border-radius:50%;margin:0 auto 10px;background:var(--color-green-5,#EFF9F1);border:2px solid var(--color-emerald,#00A072);color:var(--color-emerald-strong);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:16px;flex-shrink:0}",
      "@media(max-width:680px){.gpi-flow-node{margin:0}}",
      ".gpi-flow-title{font-size:14px;font-weight:700;color:var(--color-graphite,#2E3641)}",
      ".gpi-flow-text{font-size:13px;color:var(--color-graphite-50-strong,#5B6470);margin-top:3px;line-height:1.4}",
      /* sąvokos */
      ".gpi-concepts{display:grid;gap:12px}",
      "@media(min-width:680px){.gpi-concepts{grid-template-columns:1fr 1fr}}",
      ".gpi-concept{border:1px solid var(--color-graphite-15,#E1E2E4);border-radius:var(--radius-md,12px);padding:14px 16px;background:var(--color-graphite-5,#EFF1F1)}",
      ".gpi-term{font-size:14px;font-weight:700;color:var(--color-graphite,#2E3641);display:flex;align-items:center;gap:8px;flex-wrap:wrap}",
      ".gpi-term .gpi-code{font-size:12px;font-weight:700;background:var(--color-green-15,#D7EEDB);color:var(--color-emerald-strong,#007554);padding:2px 8px;border-radius:6px}",
      ".gpi-def{font-size:13px;color:var(--color-graphite,#2E3641);margin-top:6px;line-height:1.5}",
      /* Pilkame sąvokos fone graphite-50 - 4,1:1, todėl tamsesnis vietinis tonas (6,1:1) */
      ".gpi-ex{font-size:13px;color:#5B6470;margin-top:6px;line-height:1.5;border-left:2px solid var(--color-emerald-50,#16C492);padding-left:10px}",
      ".gpi-ex b{color:var(--color-graphite,#2E3641)}",
      /* DUK */
      ".gpi-faq{display:flex;flex-direction:column;gap:8px}",
      ".gpi-faq details{border:1px solid var(--color-graphite-15,#E1E2E4);border-radius:var(--radius-sm,8px);overflow:hidden;background:#fff}",
      ".gpi-faq summary{list-style:none;cursor:pointer;padding:13px 16px;font-size:14px;font-weight:700;color:var(--color-graphite,#2E3641);display:flex;align-items:center;justify-content:space-between;gap:10px}",
      ".gpi-faq summary::-webkit-details-marker{display:none}",
      ".gpi-faq summary::after{content:'+';font-size:18px;font-weight:700;color:var(--color-emerald-strong);flex-shrink:0;transition:transform 180ms ease}",
      ".gpi-faq details[open] summary::after{content:'\\2212'}",
      ".gpi-faq .gpi-a{padding:0 16px 14px;font-size:13px;color:var(--color-graphite,#2E3641);line-height:1.55}",
      ".gpi-mfoot{display:flex;justify-content:flex-end;gap:8px;padding:var(--space-2,16px) var(--space-4,32px);border-top:1px solid var(--color-graphite-15,#E1E2E4);background:var(--color-graphite-5,#EFF1F1)}",
      ".gpi-close-btn{display:inline-flex;align-items:center;gap:8px;background:var(--color-emerald-strong);color:#fff;border:none;font-family:inherit;font-size:14px;font-weight:700;padding:10px 18px;border-radius:var(--radius-sm,8px);cursor:pointer;transition:background 180ms ease}",
      ".gpi-close-btn:hover{background:var(--color-emerald-strong-hover,#006649)}",
      "body.gpi-noscroll{overflow:hidden}",
      /* Spausdinant skiltis nereikalinga - ji ne dokumento dalis (Q4, 2026-09-26) */
      "@media print{.gpi,.gpi-overlay{display:none!important}}"
    ].join("");
    var el = document.createElement("style");
    el.id = STYLE_ID; el.textContent = css;
    document.head.appendChild(el);
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (m) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m];
    });
  }
  function storageKey(id) { return LS_PREFIX + id; }
  function isOpen(cfg) {
    try {
      var v = localStorage.getItem(storageKey(cfg.moduleId));
      if (v === "open") return true;
      if (v === "closed") return false;
    } catch (e) {}
    // Vieningas principas visuose moduliuose (naudotojo sprendimas 2026-10-21): skiltis pagal numatymą suskleista, naudotojas išskleidžia pats;
    // jo pasirinkimas įsimenamas (slapukų kategorija „nustatymai“). `defaultOpen: true` - tik testams.
    return cfg.defaultOpen === true;
  }
  function setOpen(cfg, open) {
    // Skilties būsena - slapukų kategorija „nustatymai“ (shared/sutikimas.js): išjungus neįrašoma (2026-10-16)
    if (global.GP_SUTIKIMAS && !global.GP_SUTIKIMAS.leidzia("nustatymai")) return;
    try { localStorage.setItem(storageKey(cfg.moduleId), open ? "open" : "closed"); } catch (e) {}
  }

  var ICON_INFO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>';
  var ICON_CHEV = '<svg class="gpi-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';
  var ICON_DB = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/></svg>';
  var ICON_PLAY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="3"/><path d="m10 9 5 3-5 3z"/></svg>';
  var ICON_FB = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z"/><path d="M8.5 11h7M8.5 14.5h4.5"/></svg>';
  var ICON_SHIELD = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 4 6v6c0 5 3.4 7.7 8 10 4.6-2.3 8-5 8-10V6z"/></svg>';
  var ICON_BOOK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>';
  var ICON_FLOW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="5" cy="6" r="3"/><circle cx="19" cy="6" r="3"/><circle cx="12" cy="18" r="3"/><path d="M8 6h8M6.5 8.5 10.5 15M17.5 8.5 13.5 15"/></svg>';
  var ICON_TAG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.6 13.4 12 22l-9-9V4a1 1 0 0 1 1-1h8z"/><path d="M7 7h.01"/></svg>';
  var ICON_Q = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/></svg>';
  var ICON_X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18M6 6l12 12"/></svg>';

  /* ---------------------------------------------------------------- *
   *  1 LYGIS - trumpas blokas
   * ---------------------------------------------------------------- */
  // Suskleistas duomenų šaltinių sąrašas (2026-11-24); be šaltinių - nieko
  function saltiniuHtml(moduleId, lang, ui) {
    var sar = saltiniai(moduleId);
    if (!sar.length) return "";
    var k = lang === "en" ? "en" : "lt";
    var vardai = sar.map(function (x) { return x.t[k === "en" ? 1 : 0]; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
    return '<details class="gpi-src"><summary>' + ICON_DB + '<span class="gpi-src-t">' + esc(ui.src) + '</span> <span class="gpi-src-v">' + esc(vardai.join(", ")) + '</span></summary>' +
      '<ul>' + sar.map(function (x) {
        return '<li><a href="' + esc(x.nuoroda) + '" target="_blank" rel="noopener noreferrer">' + esc(x[k][0]) + '</a>' +
          '<span class="gpi-src-ka">' + esc(x[k][1]) + '</span><span class="gpi-src-kaip">' + esc(ui.srcBy[x.kaip]) + '</span></li>';
      }).join("") + '</ul><p class="gpi-src-pastaba">' + esc(ui.srcNote) + '</p></details>';
  }

  // Nuoroda į filmą apie įrankį (2026-12-10); be filmo - nieko
  function vaizdoHtml(moduleId, ui) {
    var v = vaizdoIrasas(moduleId);
    if (!v) return "";
    return '<div class="gpi-video">' + ICON_PLAY + '<span>' + esc(ui.video) + '</span> <a href="' + esc(v.nuoroda) + '" target="_blank" rel="noopener noreferrer" aria-label="' +
      esc(ui.videoLink + " (" + v.trukme + ", " + ui.videoNew + ")") + '">' + esc(ui.videoLink) + '</a> <span class="gpi-video-t">' + esc(v.trukme) + '</span></div>';
  }

  function render(cfg) {
    injectStyles();
    var lang = (cfg.getLang && cfg.getLang()) || "lt";
    var c = cfg.content[lang] || cfg.content.lt || {};
    var ui = UI[lang] || UI.lt;
    var open = isOpen(cfg);
    var savaPagalba = typeof cfg.onMore === "function";
    var hasDetails = !!c.details || savaPagalba;

    var steps = (c.steps || []).map(function (s, i) {
      return '<div class="gpi-step"><div class="gpi-num">' + (i + 1) + '</div><div class="gpi-step-tx">' + s + '</div></div>';
    }).join("");

    var noteHtml = c.note
      ? '<div class="gpi-note">' + ICON_SHIELD + '<div>' + (c.noteTitle ? '<span class="gpi-note-title">' + esc(c.noteTitle) + '</span>' : "") + c.note + '</div></div>'
      : "";

    var moreBtn = hasDetails
      ? '<button type="button" class="gpi-btn gpi-more" data-gpi-more' + (savaPagalba ? "" : ' aria-haspopup="dialog"') + '>' + ICON_BOOK + '<span>' + esc(c.moreLabel || ui.more) + '</span></button>'
      : "";

    var html =
      '<div class="gpi' + (open ? "" : " collapsed") + '" role="region" aria-label="' + esc(ui.aria) + '">' +
        '<div class="gpi-head">' +
          '<div class="gpi-ic" data-gpi-toggle>' + ICON_INFO + '</div>' +
          '<div class="gpi-titles" data-gpi-toggle>' +
            '<div class="gpi-title">' + esc(c.title || "") + '</div>' +
            (c.purpose ? '<div class="gpi-purpose">' + c.purpose + '</div>' : "") +
          '</div>' +
          '<div class="gpi-actions">' + moreBtn +
            '<button type="button" class="gpi-btn" data-gpi-toggle aria-expanded="' + (open ? "true" : "false") + '">' +
              '<span data-gpi-label>' + esc(open ? ui.collapse : ui.expand) + '</span>' + ICON_CHEV +
            '</button>' +
          '</div>' +
        '</div>' +
        '<div class="gpi-body"><div class="gpi-inner">' +
          (c.stepsTitle ? '<div class="gpi-steps-title">' + esc(c.stepsTitle) + '</div>' : "") +
          '<div class="gpi-steps">' + steps + '</div>' + noteHtml + saltiniuHtml(cfg.moduleId, lang, ui) + vaizdoHtml(cfg.moduleId, ui) +
          '<div class="gpi-trust">' + ICON_SHIELD + '<span>' + esc(ui.trust) + '</span><a href="' +
            // ?irankis=<moduleId> (2026-11-15): DI valdymo puslapis atveria šio įrankio DI funkcijas su savarankiškumo lygiu (shared/di-funkcijos.js)
            esc(SAKNIS + "ai-valdymas.html" + (cfg.irankis || cfg.moduleId ? "?irankis=" + encodeURIComponent(cfg.irankis || cfg.moduleId) : "")) + '">' + esc(ui.ai) +
            '</a><a href="' + esc(SAKNIS + "privatumas.html") + '">' + esc(ui.privacy) + '</a>' +
            // Slapukų nustatymai (2026-10-16): su shared/sutikimas.js atveria nustatymų langą, be jo - slapukų politiką
            '<a href="' + esc(SAKNIS + "slapukai.html#nustatymai") + '" data-gp-slapukai aria-haspopup="dialog">' + esc(ui.cookies) + '</a></div>' +
          // Pasiūlymai (2026-11-28): „Kontaktai“ puslapio laiško ruošinys su pažymėtu šiuo įrankiu (shared/pasiulymai.js)
          '<div class="gpi-fb">' + ICON_FB + '<span>' + esc(ui.fb) + '</span><a href="' +
            esc(SAKNIS + "G-Procure_About.html" + (cfg.irankis || cfg.moduleId ? "?irankis=" + encodeURIComponent(cfg.irankis || cfg.moduleId) : "") + "#pasiulymai") + '">' + esc(ui.fbLink) + '</a></div>' +
        '</div></div>' +
      '</div>';

    var mount = typeof cfg.target === "string" ? document.querySelector(cfg.target) : cfg.target;
    if (!mount) return;
    mount.innerHTML = html;

    var root = mount.querySelector(".gpi");
    var label = mount.querySelector("[data-gpi-label]");
    var toggleBtn = mount.querySelector('.gpi-btn[aria-expanded]');
    function toggle() {
      var nowOpen = root.classList.toggle("collapsed") === false;
      setOpen(cfg, nowOpen);
      if (label) label.textContent = nowOpen ? ui.collapse : ui.expand;
      if (toggleBtn) toggleBtn.setAttribute("aria-expanded", nowOpen ? "true" : "false");
    }
    mount.querySelectorAll("[data-gpi-toggle]").forEach(function (el) {
      el.addEventListener("click", function (e) { e.stopPropagation(); toggle(); });
    });
    var moreEl = mount.querySelector("[data-gpi-more]");
    if (moreEl) moreEl.addEventListener("click", function (e) {
      e.stopPropagation();
      if (savaPagalba) cfg.onMore(); else openDetails(cfg, moreEl);
    });
  }

  /* ---------------------------------------------------------------- *
   *  2 LYGIS - detalus modalinis langas
   * ---------------------------------------------------------------- */
  function buildModalHtml(c, ui) {
    var d = c.details || {};
    var process = (d.process || []).map(function (p, i) {
      return '<div class="gpi-flow-step"><div class="gpi-flow-node">' + (i + 1) + '</div>' +
        '<div><div class="gpi-flow-title">' + esc(p.title) + '</div>' +
        (p.text ? '<div class="gpi-flow-text">' + esc(p.text) + '</div>' : "") + '</div></div>';
    }).join("");
    var concepts = (d.concepts || []).map(function (k) {
      return '<div class="gpi-concept"><div class="gpi-term">' +
        (k.code ? '<span class="gpi-code">' + esc(k.code) + '</span>' : "") + esc(k.term) + '</div>' +
        (k.def ? '<div class="gpi-def">' + k.def + '</div>' : "") +
        (k.example ? '<div class="gpi-ex"><b>' + (ui === UI.en ? "Example" : "Pavyzdys") + ':</b> ' + k.example + '</div>' : "") +
        '</div>';
    }).join("");
    var faq = (d.faq || []).map(function (f) {
      return '<details><summary>' + esc(f.q) + '</summary><div class="gpi-a">' + f.a + '</div></details>';
    }).join("");

    // išsamūs žingsniai ir pastaba (2026-10-19) - kai 1 lygyje rodoma tik santrauka; tie patys stiliai kaip 1 lygyje
    var dsteps = (d.steps || []).map(function (s, i) {
      return '<div class="gpi-step"><div class="gpi-num">' + (i + 1) + '</div><div class="gpi-step-tx">' + s + '</div></div>';
    }).join("");

    var sections = "";
    if (dsteps) sections += '<div class="gpi-sec"><div class="gpi-h3">' + ICON_FLOW + esc(d.stepsTitle || (ui === UI.en ? "How to use" : "Kaip naudotis")) + '</div><div class="gpi-steps">' + dsteps + '</div></div>';
    if (d.note) sections += '<div class="gpi-sec"><div class="gpi-note">' + ICON_SHIELD + '<div>' + (d.noteTitle ? '<span class="gpi-note-title">' + esc(d.noteTitle) + '</span>' : "") + d.note + '</div></div></div>';
    if (process) sections += '<div class="gpi-sec"><div class="gpi-h3">' + ICON_FLOW + esc(d.processTitle || (ui === UI.en ? "How it works" : "Kaip vyksta procesas")) + '</div><div class="gpi-flow">' + process + '</div></div>';
    if (concepts) sections += '<div class="gpi-sec"><div class="gpi-h3">' + ICON_TAG + esc(d.conceptsTitle || (ui === UI.en ? "Key concepts" : "Pagrindinės sąvokos")) + '</div><div class="gpi-concepts">' + concepts + '</div></div>';
    if (faq) sections += '<div class="gpi-sec"><div class="gpi-h3">' + ICON_Q + esc(d.faqTitle || (ui === UI.en ? "FAQ" : "Dažniausi klausimai")) + '</div><div class="gpi-faq">' + faq + '</div></div>';

    return '<div class="gpi-modal" role="dialog" aria-modal="true" aria-labelledby="gpi-dlg-title" tabindex="-1">' +
        '<div class="gpi-hero">' +
          '<button type="button" class="gpi-x" data-gpi-close aria-label="' + esc(ui.close) + '">' + ICON_X + '</button>' +
          '<span class="gpi-hero-tag">' + ICON_BOOK + esc(ui.dialog) + '</span>' +
          '<h2 id="gpi-dlg-title">' + esc(d.title || c.title || "") + '</h2>' +
          (d.intro ? '<div class="gpi-hero-intro">' + d.intro + '</div>' : "") +
        '</div>' +
        '<div class="gpi-mbody">' + sections + '</div>' +
        '<div class="gpi-mfoot"><button type="button" class="gpi-close-btn" data-gpi-close>' + esc(d.closeLabel || ui.close) + '</button></div>' +
      '</div>';
  }

  function focusable(container) {
    return Array.prototype.slice.call(container.querySelectorAll(
      'a[href],button:not([disabled]),textarea,input,select,summary,[tabindex]:not([tabindex="-1"])'
    )).filter(function (el) { return el.offsetParent !== null || el === document.activeElement; });
  }

  function openDetails(cfg, triggerEl) {
    injectStyles();
    var lang = (cfg.getLang && cfg.getLang()) || "lt";
    var c = cfg.content[lang] || cfg.content.lt || {};
    var ui = UI[lang] || UI.lt;
    if (!c.details) return;

    lastFocus = triggerEl || document.activeElement;

    if (!modalEl) {
      modalEl = document.createElement("div");
      modalEl.className = "gpi-overlay";
      document.body.appendChild(modalEl);
      // klikas už lango ribų -> uždaryti
      modalEl.addEventListener("mousedown", function (e) { if (e.target === modalEl) closeDetails(); });
    }
    modalEl.innerHTML = buildModalHtml(c, ui);
    modalEl.classList.add("open");
    document.body.classList.add("gpi-noscroll");

    // uždarymo mygtukai
    modalEl.querySelectorAll("[data-gpi-close]").forEach(function (el) {
      el.addEventListener("click", closeDetails);
    });

    // focus į langą
    var dialog = modalEl.querySelector(".gpi-modal");
    var closeX = modalEl.querySelector(".gpi-x");
    (closeX || dialog).focus();

    // klaviatūra: Esc uždaro, Tab cikluoja viduje (focus trap)
    keyHandler = function (e) {
      if (e.key === "Escape") { e.preventDefault(); closeDetails(); return; }
      if (e.key === "Tab") {
        var f = focusable(modalEl);
        if (!f.length) return;
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", keyHandler, true);
  }

  function closeDetails() {
    if (!modalEl) return;
    modalEl.classList.remove("open");
    modalEl.innerHTML = "";
    document.body.classList.remove("gpi-noscroll");
    if (keyHandler) { document.removeEventListener("keydown", keyHandler, true); keyHandler = null; }
    if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus();
    lastFocus = null;
  }

  var GProcureInfoPanel = {
    mount: function (cfg) { current = cfg; render(cfg); return this; },
    refresh: function () { if (current) render(current); },
    // Duomenų šaltiniai (2026-11-24): sąrašas įrankiui ir visas registras (testams, kitiems puslapiams)
    saltiniai: saltiniai, SALTINIAI: SALTINIAI, IRANKIU_SALTINIAI: IRANKIU_SALTINIAI, vaizdoIrasas: vaizdoIrasas, VAIZDO_IRASAI: VAIZDO_IRASAI,
    open: function () { if (current) { setOpen(current, true); render(current); } },
    collapse: function () { if (current) { setOpen(current, false); render(current); } },
    openDetails: function () { if (current) openDetails(current, null); },
    closeDetails: closeDetails
  };

  global.GProcureInfoPanel = GProcureInfoPanel;
  if (typeof module !== "undefined" && module.exports) module.exports = GProcureInfoPanel;
})(typeof window !== "undefined" ? window : globalThis);
