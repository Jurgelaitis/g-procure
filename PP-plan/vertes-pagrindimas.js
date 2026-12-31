/* ============================================================================
 * G-Procure  PP-plan/vertes-pagrindimas.js   (window.GP_VERTES)
 * ----------------------------------------------------------------------------
 * Numatomos pirkimo vertės pagrindimo lapas (2026-12-08). Naudotojo sprendimas „Kurti lapą be DI“ po vertės pagrindimo bandymo
 * (2026-12-07, keturi baigti LITGRID pirkimai): vertę geriausiai pagrindžia savo ankstesnio laimėjusio pasiūlymo kaina, perskaičiuota pagal
 * kainų indeksą ir apimtį, o DI įvertis be duomenų klaidino. Todėl tai SKAIČIAVIMAS SU ŠALTINIAIS, ne kainos spėjimas:
 *   - žmogus pasirenka bazes ir pagrindinę bazę, indeksų svorius, apimties pokytį, rezervą ir galutinę vertę;
 *   - įrankis perskaičiuoja PVM ir laikotarpį, gauna indeksų reikšmes (shared/osp-indeksai.js - tik rinkinio kodas ir laikotarpis),
 *     sudeda, patikrina ribas (GP_TAISYKLES.kategorija) ir parodo, kuri prielaida lemia pirkimo rūšį, sudaro Word priedą.
 * Kainų pokytis skaičiuojamas iki paskutinio paskelbto indekso mėnesio (arba iki žmogaus nurodytos datos) - prognozių nėra. DI nenaudojamas,
 * į G-Procure serverį siunčiamas tik indekso rinkinio kodas ir laikotarpis (nuo 2026-12-31, gaunant indeksus); lapas saugomas tik šioje naršyklėje (RAKTAS), vertė į kortelę - tik žmogaus veiksmu (GP_KORTELE.irasykVerte).
 *
 * 2 schema (2026-12-08, lapo bandymas su 4 pirkimais, naudotojo pasirinkimas „A + svarbiausios B“):
 *   - sutarties trukmė - VISA su pratęsimais (kaip kortelėje), pratęsimai - „iš jos“ (Word priedui); anksčiau pratęsimai buvo pridedami;
 *   - lubos turi savo PVM žymą; apimties pokytis ir „kito objekto sutartis“ - kiekvienai bazei; laikotarpis privalomas;
 *   - ranka įrašyto rodiklio pokytis - kiekvienam bazės kainų mėnesiui, su mėnesiu „iki“; data „iki“ visam skaičiavimui;
 *   - kai užfiksuota vertė skiriasi nuo apskaičiuotos daugiau nei NUOKRYPIS arba lemia kitą pirkimo rūšį - priežastis privaloma;
 *   - laukų reikšmės tikrinamos tikrink(): „130.000“ = 130 000, „0,8 mln.“ ir „3 metai“ - klaida, ne tyli reikšmė.
 *   1 schemos lapai perkeliami forma() viduje (migruok1).
 * Po lapo bandymo (naudotojo „Darykime B11, B10 ir B6, tada B9“, 2026-12-08): lapų be kortelės gali būti keli (id „be-korteles-...“,
 * senas vienintelis „be-korteles“ lieka), lapą galima priskirti kortelei (priskirk, salink); įstatymas siūlomas pagal vykdytoją
 * (GP_ORG rezimasTiketinas, „Siūloma (nepatvirtinta)“, kol žmogus patvirtina); rinkos konsultacijoje - įkainiai x bendras kiekis;
 * ribose - ar pirkimo rūšis keičiasi lyginant su ankstesne sutartimi (lubos) ir ką rūšis reiškia (rusiesPrasme). Schema ta pati (2) -
 * nauji laukai neprivalomi, senuose lapuose jų nėra.
 *
 * Naudotojo „Darykime C3 ir C2“ (2026-12-08): Word priede rinkos konsultacijos dalyviai - kodais (dalyviuKodai, GP_UZKODAVIMAS.kodas),
 * pavadinimai lieka lape; ribose - įkainis, nuo kurio apskaičiuota vertė pasiekia ribą (luzioIkainiai, kai pagrindinė bazė turi vieną įkainį).
 *
 * Naudotojo „Darykime C5“ (2026-12-09): lapas ir Word priedas ir angliškai - kalba("en"), tekstai per tr(); žr. „Kalba“ žemiau.
 *
 * Grynos funkcijos: forma(L), tikrink(rusis, tekstas), bazesSuma(b), indeksoPokytis(L, menuo), skaiciuok(L), ribos(L, s), nuokrypis(L, s),
 * trukumai(L, s), santrauka(L, s), dokumentas(L, s, o) -> { pavadinimas, blokai } (Word ir testams). Saugykla: skaityk(o), irasyk(id, L, o).
 * Word: docx(dok) -> Promise<Blob>.
 * ========================================================================== */
;(function (global) {
  "use strict";

  var RAKTAS = "gprocure.vertesPagrindimas";
  var SCHEMA = 2;
  var BE_KORTELES = "be-korteles";
  var KITA_ORG = "_kita";

  /* Bazių rūšys (bandymo ataskaitos 5 skyrius: a, b, c, d, e). laikotarpis - kokiam laikotarpiui skaičiuota suma (privaloma);
     apimtis - numatyta „perskaičiuoti apimtį“ (kiekiai x įkainiai, konsultacija ir sąmata jau skaičiuojami naujai apimčiai);
     analogas - galima pažymėti „kito objekto sutartis“. */
  var TIPAI = {
    pasiulymas: { pav: "Ankstesnės sutarties laimėjusio pasiūlymo kaina", laikotarpis: true, apimtis: true, lubos: true, analogas: true,
      pvz: "pvz., 2023 m. sutartis Nr. 23-001, laimėjusio pasiūlymo kaina" },
    islaidos: { pav: "Faktinės išlaidos pagal ankstesnę sutartį", laikotarpis: true, apimtis: true, analogas: true,
      pvz: "pvz., 2025 m. išlaidos pagal apskaitą (sutartis Nr. 23-001)" },
    ikainiai: { pav: "Kiekiai x įkainiai", laikotarpis: false, apimtis: false, eilutes: true,
      pvz: "pvz., poreikio žiniaraštis 2026-11 ir galiojančios sutarties įkainiai" },
    konsultacija: { pav: "Rinkos konsultacijos preliminarios kainos", laikotarpis: true, apimtis: false, kainos: true,
      pvz: "pvz., 2026-10 rinkos konsultacija, 3 dalyviai" },
    samata: { pav: "Sąmata", laikotarpis: false, apimtis: false,
      pvz: "pvz., techninio projekto sąmata, 2026-09" }
  };
  var TIPU_TVARKA = ["pasiulymas", "islaidos", "ikainiai", "konsultacija", "samata"];

  /* Indeksai - Lietuvos duomenų portalo (shared/osp-indeksai.js KATALOGAS ir PAPILDOMI); kitas rodiklis įrašomas ranka su šaltiniu.
     Siūloma pagal objekto rūšį - rodoma kaip „Siūloma (nepatvirtinta)“, kol žmogus nepatvirtina. ETIKETES - trumpi pavadinimai sąraše
     (telefone ilgi statybos sąnaudų pavadinimai nesiskyrė); dokumente - pilni (rodiklioPav). */
  var RODIKLIAI = ["vki", "vmdu", "pki_viso", "pki_inz", "pki_it", "gki", "gki_be_naftos", "gki_elektros", "gki_elektronikos",
    "sski_visos", "sski_du", "sski_med", "sski_mas"];
  var ETIKETES = {
    vki: "Vartotojų kainos (VKI)", vmdu: "Darbo užmokestis (VMDU, ketv.)",
    pki_viso: "Paslaugų kainos: visos (ketv.)", pki_inz: "Paslaugų kainos: inžinerija (ketv.)", pki_it: "Paslaugų kainos: IT (ketv.)",
    gki: "Gamintojų kainos: pramonė", gki_be_naftos: "Gamintojų kainos: be naftos produktų", gki_elektros: "Gamintojų kainos: elektros įranga",
    gki_elektronikos: "Gamintojų kainos: elektronika", sski_visos: "Statybos sąnaudos: visos", sski_du: "Statybos sąnaudos: darbo užmokestis",
    sski_med: "Statybos sąnaudos: medžiagos", sski_mas: "Statybos sąnaudos: mašinos", ranka: "Kitas rodiklis (įrašytas ranka)"
  };
  var SIULOMI = { prekes: "vki", paslaugos: "vki", paslaugos_it: "vki", darbai: "sski_visos" };

  var KAT_PAV = { mazos_vertes: "mažos vertės pirkimas", supaprastintas: "supaprastintas pirkimas", tarptautinis: "tarptautinis pirkimas" };
  var REZIMAI = { PI: "Pirkimų, atliekamų vandentvarkos, energetikos, transporto ar pašto paslaugų srities perkančiųjų subjektų įstatymas",
    VPI: "Viešųjų pirkimų įstatymas" };
  var VYKDYTOJO_ROLE = { PI: "Perkantysis subjektas", VPI: "Perkančioji organizacija" };
  var OBJEKTAI = { prekes: "Prekės", paslaugos: "Paslaugos", paslaugos_it: "Paslaugos (IT / IS)", darbai: "Darbai", misrus: "Mišrus pirkimas" };

  /* Kalba (C5, naudotojo „Darykime C5“, 2026-12-09): lapo tekstai ir Word priedas - lietuviškai arba angliškai. Sąsaja nustato kalba("en");
     visi žmogui skirti tekstai renkami per tr(lt, en) arba en() šakas. Lietuviški žodynai (TIPAI, ETIKETES, OBJEKTAI...) lieka tie patys -
     angliški šalia, o tekstai imami per tipoPav, objektoPav, rodiklioEtikete. Sumos angliškai - „EUR 432 000“, dešimtainis taškas (kaip
     GP_TAISYKLES anglų kalba); mėnuo žodžiais - GP_OSP_INDEKSAI.menuoZodziais(m, "en"); įstatymo pavadinimas - GP_TEISE.aktas(...).en. */
  var KALBA = "lt";
  function kalba(l) { if (l === "lt" || l === "en") KALBA = l; return KALBA; }
  function en() { return KALBA === "en"; }
  function tr(lt, e) { return KALBA === "en" ? e : lt; }
  var TIPAI_EN = {
    pasiulymas: { pav: "Winning tender price under the previous contract", pvz: "e.g., 2023 contract No 23-001, winning tender price" },
    islaidos: { pav: "Actual expenditure under the previous contract", pvz: "e.g., 2025 expenditure per accounting records (contract No 23-001)" },
    ikainiai: { pav: "Quantities x unit prices", pvz: "e.g., 2026-11 needs schedule and unit prices of the current contract" },
    konsultacija: { pav: "Preliminary prices from market consultation", pvz: "e.g., 2026-10 market consultation, 3 participants" },
    samata: { pav: "Cost estimate", pvz: "e.g., technical design cost estimate, 2026-09" }
  };
  var ETIKETES_EN = {
    vki: "Consumer prices (CPI)", vmdu: "Average wages (quarterly)",
    pki_viso: "Service prices: total (quarterly)", pki_inz: "Service prices: engineering (quarterly)", pki_it: "Service prices: IT (quarterly)",
    gki: "Producer prices: industry", gki_be_naftos: "Producer prices: excl. petroleum products", gki_elektros: "Producer prices: electrical equipment",
    gki_elektronikos: "Producer prices: electronics", sski_visos: "Construction costs: total", sski_du: "Construction costs: wages",
    sski_med: "Construction costs: materials", sski_mas: "Construction costs: machinery", ranka: "Other indicator (entered manually)"
  };
  var KAT_PAV_EN = { mazos_vertes: "low-value procurement", supaprastintas: "simplified procurement", tarptautinis: "international procurement" };
  var VYKDYTOJO_ROLE_EN = { PI: "Contracting entity", VPI: "Contracting authority" };
  var OBJEKTAI_EN = { prekes: "Supplies", paslaugos: "Services", paslaugos_it: "Services (IT / IS)", darbai: "Works", misrus: "Mixed procurement" };
  function tipoPav(t) { return en() && TIPAI_EN[t] ? TIPAI_EN[t].pav : TIPAI[t] ? TIPAI[t].pav : t; }
  function tipoPvz(t) { return en() && TIPAI_EN[t] ? TIPAI_EN[t].pvz : TIPAI[t] ? TIPAI[t].pvz : ""; }
  function objektoPav(o) { return (en() ? OBJEKTAI_EN : OBJEKTAI)[o] || ""; }
  function rolePav(r) { return (en() ? VYKDYTOJO_ROLE_EN : VYKDYTOJO_ROLE)[r] || ""; }
  /* Taikomo įstatymo pavadinimas: lietuviškai - REZIMAI, angliškai - GP_TEISE.aktas(...).en (kaip PP-qual angliškame priede) */
  function rezimoPav(r) {
    if (!en()) return REZIMAI[r] || "";
    var T = global.GP_TEISE;
    try { return r && T && T.aktas ? T.aktas(r).en || "" : ""; } catch (e) { return ""; }
  }
  function rezimoTrumpai(r) { return r === "PI" ? tr("PĮ", "the Utilities Procurement Law") : r === "VPI" ? tr("VPĮ", "the Public Procurement Law") : r; }
  var ARTI_RIBOS = 0.1;      // 10 % iki ribos ar virš jos - parodoma, kiek liko (bandymas: 450 000 prie 432 000)
  var NUOKRYPIS = 0.1;       // užfiksuota vertė skiriasi nuo apskaičiuotos daugiau - priežastis privaloma (naudotojo pasirinkimas 2026-12-08)
  var LAIKOTARPIU_SKIRTUMAS = 3;   // rodiklių paskutiniai mėnesiai skiriasi daugiau (mėn.) - parodoma (ketvirtiniai vėluoja iki ketvirčio)
  var MAZA_KAINA = 1000;     // konsultacijos kaina mažesnė - gali būti įkainis, ne kaina už visą apimtį (parodoma, neblokuoja)
  var MAX_DALIU = 20;
  var MAX_EILUCIU = 200;   // kiekių ir įkainių eilučių vienoje bazėje        // pirkimo dalių lape (B8)

  /* ---------------------------------------------------------------- pagalbinės */
  function tekstas(v, n) { var s = v == null ? "" : String(v).replace(/\s+/g, " ").trim(); return n ? s.slice(0, n) : s; }
  function skaicius(v) {
    if (v == null || v === "") return null;
    if (typeof v === "number") return isFinite(v) ? v : null;
    var M = global.GP_MONEY, n = M ? M.parseSkaicius(v) : parseFloat(String(v).replace(",", "."));
    return n != null && isFinite(n) ? n : null;
  }
  function teigiamas(v) { var n = skaicius(v); return n != null && n > 0 ? n : null; }
  function intervale(v, min, max) { var n = skaicius(v); return n != null && n > min && (max == null || n <= max) ? n : null; }
  function menuo(v) {
    var m = /^(\d{4})-(\d{2})$/.exec(tekstas(v));
    return m && +m[2] >= 1 && +m[2] <= 12 && +m[1] >= 2000 && +m[1] <= 2100 ? m[0] : "";
  }
  function centai(n) { return Math.round(n * 100) / 100; }
  // PVM tarifas - shared/money.js (vienoje vietoje visiems įrankiams, 2026-12-10)
  function pvm() { var M = global.GP_MONEY; return M && M.pvmTarifas ? M.pvmTarifas() : null; }
  /* „432 000 Eur“; angliškai - „EUR 432 000“, centai po taško (C5) */
  function eur(n) {
    var M = global.GP_MONEY, s = n == null || !isFinite(n) ? "-" : n === 0 ? "0" : (M ? M.formatEUR(Math.abs(n)) : Math.abs(n).toFixed(2));
    if (en()) return s === "-" ? "-" : (n < 0 ? "-" : "") + "EUR " + s.replace(",", ".");
    return (n < 0 ? "-" : "") + s + " Eur";
  }
  /* Skaičius su dešimtainiu skyrikliu pagal kalbą: 2,5 / 2.5 */
  function sk(v) { return en() ? String(v) : String(v).replace(".", ","); }
  function proc(x, zenklas) {
    if (x == null || !isFinite(x)) return "-";
    var v = Math.round(x * 1000) / 10, s = sk(Math.abs(v));
    return (v > 0 && zenklas ? "+" : v < 0 ? "-" : "") + s + tr(" %", "%");
  }
  function procSk(p) { return proc(p / 100, true); }
  /* Įrašyti procentai („rezervas 15 %“, svoris): 15 % / 15% */
  function procTekstu(v) { return sk(v) + tr(" %", "%"); }
  function idx(n) { return sk(Math.round(n * 1000) / 1000); }
  /* Kiekis žmogui: 1500 -> „1 500“, 1.5 -> „1,5“ (angliškai „1.5“; tūkstančiai - tarpu, kaip sumose) */
  function kiekisTekstu(n) {
    if (n == null || !isFinite(n)) return "-";
    var d = String(Math.round(Math.abs(n) * 1000) / 1000).split("."), sv = d[0].replace(/\B(?=(\d{3})+(?!\d))/g, " ");
    return (n < 0 ? "-" : "") + sv + (d[1] ? tr(",", ".") + d[1] : "");
  }
  /* Mėnesių skaičius: „36 mėn.“ / „36 months“ */
  function menTekstu(n) { return n + tr(" mėn.", n === 1 ? " month" : " months"); }
  function osp() { return global.GP_OSP_INDEKSAI || null; }
  function rodiklioPav(id) {
    if (id === "ranka") return rodiklioEtikete("ranka");
    var O = osp();
    if (O && O.pavadinimas) return O.pavadinimas(id, KALBA) || id;
    var a = O && (O.aprasas ? O.aprasas(id) : O.KATALOGAS[id]);
    return a ? a.pav : id;
  }
  function rodiklioEtikete(id) { return (en() ? ETIKETES_EN[id] : ETIKETES[id]) || rodiklioPav(id); }
  function menuoTekstu(m) { var O = osp(); return m && O ? O.menuoZodziais(m, KALBA) : m || ""; }
  /* Mėnuo, kurio rodiklio reikšmė atitinka bazės mėnesį (ketvirtiniam - paskutinis ketvirčio mėnuo) */
  function serijosMenuo(id, m) { var O = osp(); return m && O && O.serijosMenuo ? O.serijosMenuo(id, m) || m : m; }
  function menesiuTarp(a, b) { var O = osp(); return O ? O.menesiuTarp(a, b) : null; }
  /* ISO laiko žyma -> vietinė data „2026-12-08“ (toISOString - UTC: po vidurnakčio Lietuvoje būtų vakarykštė) */
  function data(iso) {
    var d = iso ? new Date(iso) : null, W = global.GP_WORKDAYS;
    if (!d || isNaN(d.getTime())) return String(iso || "").slice(0, 10);
    return W && W.isoLocal ? W.isoLocal(d) : String(iso).slice(0, 10);
  }
  /* Šiandiena vietos laiku (GP_WORKDAYS; be jo - naršyklės vietinė data, ne UTC) */
  function siandien() {
    var W = global.GP_WORKDAYS;
    if (W && W.siandien) return W.siandien();
    var d = new Date();
    return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
  }
  function naujasId(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  /* Lapas be kortelės: senas vienintelis „be-korteles“ arba „be-korteles-<id>“ (nuo 2026-12-08 - keli; bandymas: antras pirkimas perrašydavo pirmą) */
  function laisvas(id) { return typeof id === "string" && (id === BE_KORTELES || id.indexOf(BE_KORTELES + "-") === 0); }
  function naujasLaisvas() { return BE_KORTELES + "-" + naujasId(""); }
  function organizacija(id) { var G = global.GP_ORG; return id && id !== KITA_ORG && G ? G.pagalId(id) : null; }
  function vykdytojoPav(P) { var o = organizacija(P.vykdytojas); return o ? o.pavadinimas : P.vykdytojas === KITA_ORG ? P.vykdytojoPav : ""; }
  /* Įstatymas, kurį organizacija paprastai taiko (GP_ORG rezimasTiketinas). Konkretaus pirkimo įstatymą lemia skelbimas ir pirkimo
     dokumentai, todėl lape tai tik siūlymas (rezimasSiuloma), kol žmogus nepatvirtina. */
  function siulomasRezimas(vykdytojas) { var o = organizacija(vykdytojas); return o && (o.rezimasTiketinas === "PI" || o.rezimasTiketinas === "VPI") ? o.rezimasTiketinas : ""; }
  /* Pasiūlo įstatymą pagal vykdytoją, jei jo nėra arba jis dar tik siūlomas; žmogaus pasirinkto nekeičia. Keičia P. */
  function siulykRezima(P) {
    if (P.rezimas && !P.rezimasSiuloma) return P;
    var s = siulomasRezimas(P.vykdytojas);
    if (s) { P.rezimas = s; P.rezimasSiuloma = true; }
    else if (P.rezimasSiuloma) { P.rezimas = ""; P.rezimasSiuloma = false; }
    return P;
  }

  /* ---------------------------------------------------------------- laukų tikrinimas */
  /* Žmogaus įvestas tekstas -> { v, klaida }. Tuščias - { v: null }. Neatpažintas - klaida, ne tyli reikšmė (bandymas: „130.000“ buvo 130,
     „0,8 mln.“ - 0,80, „3 metai“ - 3). Sumos - GP_MONEY.sumaLauke (tūkstančių taškai ir tarpai, „EUR“, „be PVM“). */
  var KLAIDOS = {
    suma: "Neatpažinta suma - įrašykite skaičių eurais, pvz., 120 000 arba 1 250,50 (be „mln.“ ir be minuso).",
    kiekis: "Neatpažintas skaičius - įrašykite teigiamą skaičių, pvz., 12 arba 1,5.",
    men1: "Įrašykite sveiką mėnesių skaičių, pvz., 36.",
    men0: "Įrašykite sveiką mėnesių skaičių (0, jei nėra), pvz., 12.",
    proc: "Įrašykite skaičių procentais, pvz., 10 arba -5.",
    proc0: "Įrašykite skaičių procentais (0 arba daugiau), pvz., 10.",
    apimtis: "Įrašykite skaičių procentais (didesnį už -100), pvz., 15 arba -20.",
    svoris: "Svoris - skaičius nuo 0 iki 100 procentų, pvz., 60.",
    menuo: "Įrašykite mėnesį formatu 2023-05.",
    trukme: "Trukmė turi būti bent 1 mėnuo.",
    rezervas: "Rezervas negali būti neigiamas.",
    pokytis: "Pokytis negali būti -100 % ar mažesnis."
  };
  var KLAIDOS_EN = {
    suma: "Amount not recognised - enter a number in euros, e.g., 120 000 or 1 250.50 (no “m” and no minus).",
    kiekis: "Number not recognised - enter a positive number, e.g., 12 or 1.5.",
    men1: "Enter a whole number of months, e.g., 36.",
    men0: "Enter a whole number of months (0 if none), e.g., 12.",
    proc: "Enter a percentage, e.g., 10 or -5.",
    proc0: "Enter a percentage (0 or more), e.g., 10.",
    apimtis: "Enter a percentage (greater than -100), e.g., 15 or -20.",
    svoris: "Weight - a number from 0 to 100 per cent, e.g., 60.",
    menuo: "Enter the month as 2023-05.",
    trukme: "The duration must be at least 1 month.",
    rezervas: "The reserve cannot be negative.",
    pokytis: "The change cannot be -100% or less."
  };
  function klaida(k) { return (en() ? KLAIDOS_EN : KLAIDOS)[k]; }
  /* Rodiklio reikšmių gavimo klaida (C5, 2026-12-09): lape įrašomas ir klaidos kodas (`klaidaKodas`: GP_OSP_INDEKSAI klaidos rūšis arba
     „nepaskelbta:YYYY-MM“), kad tekstas būtų rodomas ta kalba, kuria rodomas lapas; senuose įrašuose kodo nėra - rodomas įrašytas tekstas. */
  function klaidosKodas(k) {
    k = String(k == null ? "" : k);
    return /^(rysys|saltinis|pjuvis|laikotarpis|indeksas)$/.test(k) || /^nepaskelbta:\d{4}-(0[1-9]|1[0-2])$/.test(k) ? k : "";
  }
  function nepaskelbta(iki) {
    return tr("Iki " + iki + " šio rodiklio reikšmių nepaskelbta - pasirinkite vėlesnę datą „Skaičiuoti iki“ arba kitą rodiklį.",
      "No values of this indicator were published by " + iki + " - choose a later “Calculate up to” date or another indicator.");
  }
  function dedKlaida(d) {
    if (!d || !d.klaida) return "";
    var k = d.klaidaKodas || "", m = /^nepaskelbta:(.+)$/.exec(k);
    if (m) return nepaskelbta(m[1]);
    return k && osp() ? osp().klaidosTekstas(k, KALBA, d.rodiklis) : d.klaida;
  }
  function tikrink(rusis, v) {
    var s = v == null ? "" : String(v).trim();
    if (!s) return { v: null, klaida: "" };
    var M = global.GP_MONEY, n;
    if (rusis === "suma" || rusis === "kiekis") {
      n = M ? M.sumaLauke(s) : null;
      return n > 0 ? { v: n, klaida: "" } : { v: null, klaida: klaida(rusis) };
    }
    if (rusis === "menuo") return menuo(s) ? { v: menuo(s), klaida: "" } : { v: null, klaida: klaida("menuo") };
    if (rusis === "men1" || rusis === "men0") {
      if (!/^\d{1,3}$/.test(s.replace(/\s*(?:mėn\.?|mo\.?|months?)$/i, ""))) return { v: null, klaida: klaida(rusis) };
      n = parseInt(s, 10);
      return rusis === "men1" && n < 1 ? { v: null, klaida: klaida("trukme") } : { v: n, klaida: "" };
    }
    // procentai: skaičius su ženklu, gali būti „%“; raidės ir kiti ženklai - klaida
    var p = s.replace(/\s*%$/, "");
    if (!/^[+-]?\s*\d[\d\s.,]*$/.test(p)) return { v: null, klaida: klaida(rusis) || klaida("proc") };
    n = M ? M.parseSkaicius(p.replace(/^\+\s*/, "")) : parseFloat(p.replace(",", "."));
    if (n == null || !isFinite(n)) return { v: null, klaida: klaida(rusis) || klaida("proc") };
    if (rusis === "proc0" && n < 0) return { v: null, klaida: klaida("rezervas") };
    if (rusis === "apimtis" && n <= -100) return { v: null, klaida: klaida("apimtis") };
    if (rusis === "svoris" && !(n > 0 && n <= 100)) return { v: null, klaida: klaida("svoris") };
    if (rusis === "proc" && n <= -100) return { v: null, klaida: klaida("pokytis") };
    return { v: n, klaida: "" };
  }

  /* ---------------------------------------------------------------- sandara */
  function tuscias(o) {
    o = o || {};
    return forma({ kortele: o.kortele || "", pirkimas: o.pirkimas || {} });
  }
  /* Skirtingi bazių ir kiekių bei įkainių eilučių kainų mėnesiai ("" - bazė be mėnesio), surūšiuoti; ranka įrašyto rodiklio pokytis įrašomas
     kiekvienam. Eilutė be savo mėnesio - bazės mėnuo. */
  function baziuMenesiai(bazes) {
    var o = [];
    (bazes || []).forEach(function (b) {
      var bm = menuo(b && b.menuo), eil = b && b.tipas === "ikainiai" && Array.isArray(b.eilutes) ? b.eilutes : [];
      var sav = eil.map(function (e) { return menuo(e && e.menuo); }).filter(function (m) { return m; });
      if (!sav.length || eil.some(function (e) { return e && !menuo(e.menuo); })) o.push(bm);
      o = o.concat(sav);
    });
    return o.filter(function (m, i, a) { return a.indexOf(m) === i; }).sort();
  }
  /* 1 schemos lapas (2026-12-08 v1) -> 2 schema: trukmė su pratęsimais, lubų PVM - kaip bazės, bendras apimties pokytis - kiekvienai
     pažymėtai bazei, tuščias laikotarpis - visa nauja sutartis (taip v1 ir skaičiavo), ranka įrašytas pokytis - kiekvienam bazės mėnesiui. */
  function migruok1(L) {
    var P = Object.assign({}, L.pirkimas || {}), A = L.apimtis || {}, t = teigiamas(P.trukmeMen), pr = skaicius(P.pratesimaiMen);
    if (t) P.trukmeMen = t + (pr > 0 ? pr : 0);
    var nl = teigiamas(P.trukmeMen);
    var bazes = (Array.isArray(L.bazes) ? L.bazes : []).map(function (b) {
      if (!b || !TIPAI[b.tipas]) return b;
      var T = TIPAI[b.tipas], n = Object.assign({}, b), ap = typeof b.apimtis === "boolean" ? b.apimtis : T.apimtis;
      if (T.lubos) n.lubosSuPvm = b.suPvm === true;
      if (T.laikotarpis && !teigiamas(b.laikotarpisMen) && nl) n.laikotarpisMen = nl;
      n.apimtis = ap;
      if (ap) { n.apimtisProc = A.proc; n.apimtisPriezastis = A.priezastis; }
      return n;
    });
    var men = baziuMenesiai(bazes), I = Object.assign({}, L.indeksas || {});
    I.dedamosios = (Array.isArray(I.dedamosios) ? I.dedamosios : []).map(function (d) {
      if (!d || d.rodiklis !== "ranka") return d;
      var n = Object.assign({}, d), pk = skaicius(d.pokytis);
      n.pokyciai = {}; if (pk != null) men.forEach(function (m) { n.pokyciai[m] = pk; });
      return n;
    });
    var G = Object.assign({}, L.galutine || {});
    if (G.patvirtinta) { G.rezimas = P.rezimas; G.objektas = P.objektas; }
    return Object.assign({}, L, { schema: SCHEMA, pirkimas: P, bazes: bazes, indeksas: I, galutine: G });
  }
  /* Nepatikimi duomenys (saugykla, kitas skirtukas) -> lapas su visais laukais. Nežinomi laukai atmetami. */
  /* Vidinis numeris (bazės, dalies, pasirinkimo): tik raidės, skaičiai, „-“ ir „_“ - jis patenka į laukų id ir atributus. Iki 2026-12-23 iš
     suklastotos atsarginės kopijos svetimas tekstas galėjo patekti į puslapį kaip HTML. Nuorodos tarp įrašų tvarkomos taip pat, todėl nesutrūksta. */
  function numeris(v) { return tekstas(v, 40).replace(/[^A-Za-z0-9_-]/g, ""); }
  function forma(L) {
    L = L && typeof L === "object" && !Array.isArray(L) ? L : {};
    if (L.schema === 1) L = migruok1(L);
    var P = L.pirkimas && typeof L.pirkimas === "object" ? L.pirkimas : {};
    var I = L.indeksas && typeof L.indeksas === "object" ? L.indeksas : {};
    var R = L.rezervas && typeof L.rezervas === "object" ? L.rezervas : {};
    var G = L.galutine && typeof L.galutine === "object" ? L.galutine : {};
    // pirkimo dalys (B8, lapo bandymas): kiekvienai daliai - savo bazės, pagrindinė bazė, pasirinkimo galimybės ir vertė; rūšį lemia visų dalių vertė
    var dalys = (Array.isArray(L.dalys) ? L.dalys : []).filter(function (d) { return d && typeof d === "object"; }).slice(0, MAX_DALIU).map(function (d) {
      return { id: numeris(d.id) || naujasId("dl"), pavadinimas: tekstas(d.pavadinimas, 200), pagrindine: numeris(d.pagrindine) };
    }).filter(function (d, i, a) { return a.map(function (x) { return x.id; }).indexOf(d.id) === i; });
    var dids = dalys.map(function (d) { return d.id; });
    function dalisOk(v) { v = numeris(v); return dids.indexOf(v) >= 0 ? v : ""; }
    var bazes = (Array.isArray(L.bazes) ? L.bazes : []).filter(function (b) { return b && TIPAI[b.tipas]; }).slice(0, 12).map(function (b) {
      var t = TIPAI[b.tipas], ap = typeof b.apimtis === "boolean" ? b.apimtis : t.apimtis;
      var o = {
        id: numeris(b.id) || naujasId("b"), tipas: b.tipas, dalis: dalisOk(b.dalis), saltinis: tekstas(b.saltinis, 300), menuo: menuo(b.menuo),
        suma: teigiamas(b.suma), suPvm: b.suPvm === true, laikotarpisMen: t.laikotarpis ? teigiamas(b.laikotarpisMen) : null,
        lubos: t.lubos ? teigiamas(b.lubos) : null, lubosSuPvm: t.lubos ? b.lubosSuPvm === true : false,
        apimtis: ap, apimtisProc: ap ? intervale(b.apimtisProc, -100) : null, apimtisPriezastis: ap ? tekstas(b.apimtisPriezastis, 300) : "",
        analogas: t.analogas ? b.analogas === true : false, itraukti: b.itraukti !== false,
        eilutes: t.eilutes ? (Array.isArray(b.eilutes) ? b.eilutes : []).slice(0, MAX_EILUCIU).map(function (e) {
          e = e || {};
          // B7: kainų mėnuo eilutėje (kitoks nei bazės - pokytis skaičiuojamas nuo jo); „įkainis nežinomas“ - pozicija lieka aprėpčiai, į sumą neįtraukiama
          var o = { pav: tekstas(e.pav, 200), kiekis: skaicius(e.kiekis), ikainis: skaicius(e.ikainis), saltinis: tekstas(e.saltinis, 200), menuo: menuo(e.menuo) };
          if (e.nezinomas === true) { o.nezinomas = true; o.ikainis = null; }
          return o;
        }) : [],
        kainos: t.kainos ? (Array.isArray(b.kainos) ? b.kainos : []).slice(0, 30).map(function (e) {
          e = e || {};
          return { dalyvis: tekstas(e.dalyvis, 80), kaina: skaicius(e.kaina), ikainis: skaicius(e.ikainis) };
        }) : []
      };
      // rinkos konsultacija: dalyviai pateikė įkainius (pvz., Eur/val.) - kaina = įkainis x bendras kiekis (lapo bandymas, inovacijų pirkimas)
      if (t.kainos) { o.ikainiai = b.ikainiai === true; o.kiekis = teigiamas(b.kiekis); o.vienetas = tekstas(b.vienetas, 20); o.kiekioPagrindimas = tekstas(b.kiekioPagrindimas, 300); }
      return o;
    });
    var ids = bazes.map(function (b) { return b.id; });
    dalys.forEach(function (d) { if (!bazes.some(function (b) { return b.id === d.pagrindine && b.dalis === d.id; })) d.pagrindine = ""; });
    // dalių numatomos vertės (žmogaus); visa vertė - jų suma, kai įrašytos visos
    var Gd = G.dalys && typeof G.dalys === "object" && !Array.isArray(G.dalys) ? G.dalys : {}, gd = {};
    var GdN = {}; Object.keys(Gd).slice(0, 100).forEach(function (id) { GdN[numeris(id)] = Gd[id]; });
    dids.forEach(function (id) { var v = teigiamas(GdN[id]); if (v) gd[id] = centai(v); });
    var gv = teigiamas(G.verte);
    if (dalys.length) gv = dids.every(function (id) { return gd[id] > 0; }) ? centai(dids.reduce(function (a, id) { return a + gd[id]; }, 0)) : null;
    var ded = (Array.isArray(I.dedamosios) ? I.dedamosios : []).slice(0, 6).filter(function (d) {
      return d && (d.rodiklis === "ranka" || RODIKLIAI.indexOf(d.rodiklis) >= 0);
    }).map(function (d) {
      var r = {}, pk = {}, ranka = d.rodiklis === "ranka";
      if (!ranka && d.reiksmes && typeof d.reiksmes === "object" && !Array.isArray(d.reiksmes)) Object.keys(d.reiksmes).slice(0, 60).forEach(function (m) {
        var v = teigiamas(d.reiksmes[m]); if (menuo(m) && v) r[m] = v;
      });
      if (ranka && d.pokyciai && typeof d.pokyciai === "object" && !Array.isArray(d.pokyciai)) Object.keys(d.pokyciai).slice(0, 12).forEach(function (m) {
        var v = intervale(d.pokyciai[m], -100); if ((m === "" || menuo(m)) && v != null) pk[m] = v;
      });
      return { id: numeris(d.id) || naujasId("d"), rodiklis: d.rodiklis, svoris: skaicius(d.svoris),
        pokyciai: ranka ? pk : {}, iki: ranka ? menuo(d.iki) : "", saltinis: ranka ? tekstas(d.saltinis, 300) : "",
        reiksmes: ranka ? {} : r, paskutinis: ranka ? "" : menuo(d.paskutinis), gautaIki: ranka ? "" : menuo(d.gautaIki),
        gauta: ranka ? "" : tekstas(d.gauta, 30), klaida: ranka ? "" : tekstas(d.klaida, 300),
        klaidaKodas: ranka || !d.klaida ? "" : klaidosKodas(d.klaidaKodas) };
    });
    var org = tekstas(P.vykdytojas, 40), rz = P.rezimas === "PI" || P.rezimas === "VPI" ? P.rezimas : "";
    return {
      schema: SCHEMA,
      kortele: tekstas(L.kortele, 60),
      pirkimas: { pavadinimas: tekstas(P.pavadinimas, 300), numeris: tekstas(P.numeris, 60),
        vykdytojas: org === KITA_ORG || organizacija(org) ? org : "", vykdytojoPav: org === KITA_ORG ? tekstas(P.vykdytojoPav, 200) : "",
        rezimas: rz, rezimasSiuloma: !!rz && P.rezimasSiuloma === true,
        objektas: OBJEKTAI[P.objektas] ? P.objektas : "", bvpz: tekstas(P.bvpz, 40),
        trukmeMen: teigiamas(P.trukmeMen), pratesimaiMen: (function (v) { var n = skaicius(v); return n != null && n >= 0 ? n : null; })(P.pratesimaiMen) },
      dalys: dalys,
      bazes: bazes,
      pagrindine: ids.indexOf(numeris(L.pagrindine)) >= 0 ? numeris(L.pagrindine) : "",
      indeksas: { budas: I.budas === "taikyti" || I.budas === "netaikyti" ? I.budas : "", priezastis: tekstas(I.priezastis, 300),
        siuloma: I.siuloma === true, iki: menuo(I.iki), dedamosios: ded },
      rezervas: { proc: (function (v) { var n = skaicius(v); return n != null && n >= 0 ? n : null; })(R.proc), priezastis: tekstas(R.priezastis, 300) },
      pasirinkimai: (Array.isArray(L.pasirinkimai) ? L.pasirinkimai : []).slice(0, 20).map(function (x) {
        x = x || {};
        return { id: numeris(x.id) || naujasId("p"), apibudinimas: tekstas(x.apibudinimas, 300), suma: teigiamas(x.suma), dalis: dalisOk(x.dalis) };
      }),
      galutine: { verte: gv, dalys: gd, patvirtinta: tekstas(G.patvirtinta, 30), apskaiciuota: teigiamas(G.apskaiciuota),
        priezastis: tekstas(G.priezastis, 500), rezimas: G.rezimas === "PI" || G.rezimas === "VPI" ? G.rezimas : "", objektas: OBJEKTAI[G.objektas] ? G.objektas : "" },
      atnaujinta: tekstas(L.atnaujinta, 30)
    };
  }

  /* Pirkimo duomenys iš kortelės (tik faktai, kurie kortelėje yra). Kortelės trukmė - su pratęsimais; kiek iš jos pratęsimai, kortelė nesako. */
  function isKorteles(k) {
    k = k || {};
    var v = tekstas(k.vykdytojas, 200), o = organizacija(v);
    return { pavadinimas: tekstas(k.pavadinimas, 300), numeris: tekstas(k.numeris, 60),
      vykdytojas: o ? o.id : v ? KITA_ORG : "", vykdytojoPav: o ? "" : v,
      rezimas: k.rezimas === "PI" || k.rezimas === "VPI" ? k.rezimas : "",
      objektas: OBJEKTAI[k.objektas] ? k.objektas : "", bvpz: tekstas(k.bvpz, 40),
      trukmeMen: teigiamas(k.trukmeMen), pratesimaiMen: null };
  }
  /* Kortelės faktai pildo tik tuščius lapo laukus; kortelės įstatymas pakeičia tik siūlomą (ne žmogaus pasirinktą). Keičia Pl. */
  function papildyk(Pl, k) {
    var P = isKorteles(k);
    if (!Pl.vykdytojas && P.vykdytojas) { Pl.vykdytojas = P.vykdytojas; Pl.vykdytojoPav = P.vykdytojoPav; }
    Object.keys(P).forEach(function (f) {
      if (f === "vykdytojas" || f === "vykdytojoPav") return;
      if ((Pl[f] == null || Pl[f] === "") && P[f] != null && P[f] !== "") Pl[f] = P[f];
    });
    if (Pl.rezimasSiuloma && P.rezimas) { Pl.rezimas = P.rezimas; Pl.rezimasSiuloma = false; }
    return Pl;
  }
  /* Kortelės dalių pavadinimai: null - nenurodyta, [] - neskaidomas */
  function kortelesDalys(k) {
    return k && Array.isArray(k.dalys) ? k.dalys.filter(function (d) { return d && typeof d === "object"; }).map(function (d) { return tekstas(d.pavadinimas, 200); }) : null;
  }
  /* Kortelės dalys pildo lapą be dalių (bazės ir pasirinkimai lieka nepriskirti - tai trūkumai). Keičia L; -> ar pridėta */
  function papildykDalis(L, k) {
    var kd = kortelesDalys(k);
    if (L.dalys && L.dalys.length || !kd || kd.length < 2) return false;
    L.dalys = kd.slice(0, MAX_DALIU).map(function (p) { return { id: naujasId("dl"), pavadinimas: p, pagrindine: "" }; });
    return true;
  }
  /* Lapas be kortelės -> kortelės lapas (lapo bandymas: užpildyto lapo nebuvo galima susieti su vėliau sukurta kortele) */
  function priskirk(L, k) {
    var n = forma(L);
    n.kortele = tekstas(k && k.id, 60);
    papildyk(n.pirkimas, k);
    papildykDalis(n, k);
    return forma(n);
  }
  /* Ar lape nėra žmogaus skaičiavimo (kortelės faktai neskaičiuojami) - tokį lapą priskiriant galima perrašyti */
  function arTuscias(L) {
    L = forma(L);
    return !L.bazes.length && !L.galutine.verte && !L.indeksas.budas && L.rezervas.proc == null && !L.pasirinkimai.length;
  }
  /* Kuo lapo pirkimo duomenys skiriasi nuo kortelės (kai abiejose reikšmė yra): [{ laukas, pav, lape, kortele, verte }]; verte - lemia vertę ar ribas */
  var KORT_LAUKAI = [["pavadinimas", "pirkimo objektas"], ["numeris", "pirkimo numeris"], ["vykdytojas", "pirkimo vykdytojas"], ["rezimas", "taikomas įstatymas", 1],
    ["objektas", "objekto rūšis", 1], ["bvpz", "BVPŽ kodas"], ["trukmeMen", "sutarties trukmė su pratęsimais", 1]];
  var KORT_LAUKAI_EN = { pavadinimas: "procurement object", numeris: "procurement number", vykdytojas: "procuring organisation", rezimas: "applicable law",
    objektas: "type of object", bvpz: "CPV code", trukmeMen: "contract duration including extensions", dalys: "procurement lots" };
  function kortelesSkirtumai(L, k) {
    if (!k) return [];
    var P = forma(L).pirkimas, K = isKorteles(k), out = [];
    function rodyk(f, v, p) {
      if (f === "rezimas") return v === "PI" ? tr("PĮ", "Utilities Procurement Law") : v === "VPI" ? tr("VPĮ", "Public Procurement Law") : v;
      if (f === "objektas") return objektoPav(v) || v;
      if (f === "trukmeMen") return menTekstu(v);
      if (f === "vykdytojas") return vykdytojoPav(p) || v;
      return v;
    }
    KORT_LAUKAI.forEach(function (x) {
      var f = x[0], a = P[f], b = K[f];
      if (f === "vykdytojas") { a = vykdytojoPav(P); b = vykdytojoPav(K); }
      if (a == null || a === "" || b == null || b === "" || a === b) return;
      out.push({ laukas: f, pav: tr(x[1], KORT_LAUKAI_EN[f]), lape: rodyk(f, P[f], P), kortele: rodyk(f, K[f], K), verte: !!x[2] });
    });
    // dalys: kortelėje kitos arba „neskaidomas“ - vertės (ir dalių verčių) į kortelę neįrašome, kol žmogus nesuderina
    var kd = kortelesDalys(k), ld = forma(L).dalys.map(function (d) { return d.pavadinimas; });
    function dt(a) { return a.length ? a.length + " (" + a.map(function (p, i) { return (i + 1) + ". " + (p || tr("be pavadinimo", "untitled")); }).join("; ") + ")" : tr("neskaidomas", "not divided into lots"); }
    if (kd && (ld.length || kd.length > 1) && kd.join("\n") !== ld.join("\n")) out.push({ laukas: "dalys", pav: tr("pirkimo dalys", KORT_LAUKAI_EN.dalys), lape: dt(ld), kortele: dt(kd), verte: true });
    return out;
  }

  /* Siūlomi kainų rodikliai pagal objekto rūšį: [{ rodiklis, svoris: 100 }] arba [] (mišriam - siūlymo nėra). */
  function siulomi(objektas) {
    var r = SIULOMI[objektas];
    return r ? [{ id: naujasId("d"), rodiklis: r, svoris: 100, pokyciai: {}, iki: "", saltinis: "", reiksmes: {}, paskutinis: "", gautaIki: "", gauta: "", klaida: "", klaidaKodas: "" }] : [];
  }

  /* ---------------------------------------------------------------- skaičiavimas */
  function mediana(a) {
    var s = a.slice().sort(function (x, y) { return x - y; }), n = s.length;
    if (!n) return null;
    return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
  }
  /* Bazės suma be PVM (prieš perskaičiavimus): { ok, suma, pradine, pvm, detales } */
  function bazesSuma(b) {
    var p = pvm(), pradine = null, det = {};
    if (b.tipas === "ikainiai") {
      var geros = b.eilutes.filter(function (e) { return e.kiekis > 0 && e.ikainis > 0; });   // „nežinomas“ - įkainis išvalytas (forma)
      det.eilutes = geros.length; det.blogos = b.eilutes.filter(function (e) { return !e.nezinomas && (e.pav || e.kiekis != null || e.ikainis != null) && !(e.kiekis > 0 && e.ikainis > 0); }).length;
      // B7: pozicijos, kurių įkainis nežinomas, - aprėpčiai („bazė apima 5 iš 13 pozicijų“), į sumą neįtraukiamos
      det.nezinomos = b.eilutes.filter(function (e) { return e.nezinomas && (e.pav || e.kiekis != null); }).length;
      det.pozicijos = geros.length + det.nezinomos;
      // sumos pagal eilutės kainų mėnesį ("" - bazės mėnuo); pokytis skaičiuojamas kiekvienai grupei (bazesIndeksas)
      det.menesiai = {};
      geros.forEach(function (e) { var m = e.menuo && e.menuo !== b.menuo ? e.menuo : ""; det.menesiai[m] = (det.menesiai[m] || 0) + e.kiekis * e.ikainis; });
      pradine = geros.length ? geros.reduce(function (s, e) { return s + e.kiekis * e.ikainis; }, 0) : null;
    } else if (b.tipas === "konsultacija" && b.ikainiai) {
      var ik = b.kainos.map(function (e) { return e.ikainis; }).filter(function (x) { return x > 0; });
      det.ikainiai = true; det.n = ik.length; det.kiekis = b.kiekis; det.vienetas = b.vienetas; det.mazos = 0;
      if (ik.length) { det.ikMin = Math.min.apply(null, ik); det.ikMax = Math.max.apply(null, ik); det.ikMediana = mediana(ik); }
      if (ik.length && b.kiekis > 0) { det.min = det.ikMin * b.kiekis; det.max = det.ikMax * b.kiekis; det.mediana = det.ikMediana * b.kiekis; pradine = det.mediana; }
    } else if (b.tipas === "konsultacija") {
      var k = b.kainos.map(function (e) { return e.kaina; }).filter(function (x) { return x > 0; });
      det.n = k.length;
      det.mazos = b.kainos.filter(function (e) { return e.kaina > 0 && e.kaina < MAZA_KAINA * (b.suPvm && p > 0 ? 1 + p : 1); }).length;
      if (k.length) { det.min = Math.min.apply(null, k); det.max = Math.max.apply(null, k); det.mediana = mediana(k); pradine = det.mediana; }
    } else pradine = b.suma;
    if (!(pradine > 0)) return { ok: false, suma: null, pradine: null, pvm: b.suPvm, detales: det };
    if (b.suPvm && !(p > 0)) return { ok: false, suma: null, pradine: pradine, pvm: true, detales: det, klaida: "pvm" };
    var dalink = b.suPvm ? 1 + p : 1;
    return { ok: true, suma: pradine / dalink, pradine: pradine, pvm: b.suPvm, detales: det };
  }

  /* Kainų pokytis nuo bazės mėnesio iki paskutinio gauto (paskelbto iki datos „iki“) kiekvieno rodiklio mėnesio (svertinis):
     { pokytis, dalys: [{ rodiklis, svoris, pokytis, nuo, iki, a, b, pastaba }], ok, trukumai: [kodas] } */
  function indeksoPokytis(L, men) {
    var I = L.indeksas, out = { pokytis: 0, dalys: [], ok: true, trukumai: [] };
    if (I.budas !== "taikyti") { out.ok = I.budas === "netaikyti"; if (!out.ok) out.trukumai.push("budas"); return out; }
    if (!I.dedamosios.length) { out.ok = false; out.trukumai.push("dedamosios"); return out; }
    I.dedamosios.forEach(function (d) {
      var w = d.svoris > 0 ? d.svoris : 0, x = { rodiklis: d.rodiklis, svoris: w, pokytis: null };
      if (d.rodiklis === "ranka") {
        var pk = d.pokyciai[men || ""];
        if (pk == null) { out.ok = false; out.trukumai.push("ranka"); }
        else { x.pokytis = pk / 100; x.nuo = men || ""; x.iki = d.iki; }
      } else if (!men) { out.ok = false; out.trukumai.push("menuo"); }
      else if (!d.paskutinis) { out.ok = false; out.trukumai.push("reiksmes"); }
      else {
        var sm = serijosMenuo(d.rodiklis, men);
        if (sm >= d.paskutinis) { x.pokytis = 0; x.nuo = men; x.iki = d.paskutinis; x.pastaba = "naujesne"; }
        else {
          var a = d.reiksmes[sm], b = d.reiksmes[d.paskutinis];
          if (!(a > 0 && b > 0)) { out.ok = false; out.trukumai.push("reiksmes"); }
          else { x.pokytis = b / a - 1; x.nuo = sm; x.iki = d.paskutinis; x.a = a; x.b = b; }
        }
      }
      out.dalys.push(x);
      if (x.pokytis != null) out.pokytis += (w / 100) * x.pokytis;
    });
    return out;
  }

  /* Naujos sutarties laikotarpis - visa trukmė su pratęsimais (kaip kortelėje) */
  function naujasLaikotarpis(L) { return L.pirkimas.trukmeMen > 0 ? L.pirkimas.trukmeMen : null; }

  /* Visas skaičiavimas. Sumos - eurais be PVM; galutinė apskaičiuota vertė - centais. */
  /* Bazės kainų pokytis. Kiekiai x įkainiai, kai eilutėse nurodyti kiti kainų mėnesiai (B7): kiekvienai mėnesio grupei - savo pokytis, bazės
     pokytis - svertinis pagal grupių sumas (grupes: [{ menuo, svoris, pokytis, ok, dalys }]); eilutė be savo mėnesio - bazės mėnuo. */
  function bazesIndeksas(L, b, s) {
    var M = s.detales && s.detales.menesiai;
    if (L.indeksas.budas !== "taikyti" || !M || !Object.keys(M).some(function (m) { return m; })) return indeksoPokytis(L, b.menuo);
    var viso = Object.keys(M).reduce(function (a, m) { return a + M[m]; }, 0), out = { pokytis: 0, dalys: [], ok: true, trukumai: [], grupes: [] };
    Object.keys(M).map(function (m) { return m || b.menuo || ""; }).sort().forEach(function (m) {
      var ip = indeksoPokytis(L, m), w = viso > 0 ? M[m === b.menuo && M[""] != null ? "" : m] / viso : 0;
      out.grupes.push({ menuo: m, svoris: w, pokytis: ip.pokytis, ok: ip.ok, dalys: ip.dalys });
      out.pokytis += w * ip.pokytis;
      if (!ip.ok) out.ok = false;
      ip.trukumai.forEach(function (t) { if (out.trukumai.indexOf(t) < 0) out.trukumai.push(t); });
    });
    return out;
  }

  function skaiciuok(L) {
    L = forma(L);
    var nl = naujasLaikotarpis(L);
    var bazes = L.bazes.map(function (b, i) {
      var s = bazesSuma(b), x = { id: b.id, nr: i + 1, tipas: b.tipas, itraukta: b.itraukti, ok: s.ok, suma: s.suma, pradine: s.pradine, pvm: s.pvm, detales: s.detales, klaida: s.klaida || "" };
      x.faktorius = 1;
      if (b.laikotarpisMen && nl) x.faktorius = nl / b.laikotarpisMen;
      x.indeksas = bazesIndeksas(L, b, s);
      x.apimtis = b.apimtis && b.apimtisProc != null ? b.apimtisProc : 0;
      x.perskaiciuota = s.ok ? s.suma * x.faktorius * (1 + x.indeksas.pokytis) * (1 + x.apimtis / 100) : null;
      if (b.lubos && s.ok) { var p = pvm(), lb = b.lubosSuPvm ? (p > 0 ? b.lubos / (1 + p) : null) : b.lubos; if (lb) x.lubos = { suma: lb, santykis: lb / s.suma - 1 }; }
      return x;
    });
    var rezProc = L.rezervas.proc != null ? L.rezervas.proc : 0;
    var pas = L.pasirinkimai.reduce(function (s, p) { return s + (p.suma > 0 ? p.suma : 0); }, 0);
    var G = L.galutine, uzf = !!(G.verte && G.patvirtinta);
    if (L.dalys.length) {
      // dalimis: kiekvienai daliai - jos pagrindinė bazė + rezervas + jos pasirinkimai; visa vertė - dalių suma (+ pasirinkimai be dalies - tai trūkumas)
      var dalys = L.dalys.map(function (d, i) {
        var mano = bazes.filter(function (x) { return L.bazes[x.nr - 1].dalis === d.id; });
        var pg = d.pagrindine ? mano.filter(function (x) { return x.id === d.pagrindine; })[0] : mano.length === 1 ? mano[0] : null;
        var t = pg && pg.perskaiciuota != null ? pg.perskaiciuota : null, r = t != null ? t * rezProc / 100 : null;
        var ps = L.pasirinkimai.reduce(function (s, p) { return s + (p.dalis === d.id && p.suma > 0 ? p.suma : 0); }, 0);
        var a = t != null ? centai(t + r + ps) : null;
        return { id: d.id, nr: i + 1, pavadinimas: d.pavadinimas, bazes: mano.map(function (x) { return x.nr; }), pagrindine: pg ? pg.id : "",
          intervalas: intervalas(mano), taskas: t, rezervas: r, pasirinkimai: ps, apskaiciuota: a, verte: uzf && G.dalys[d.id] > 0 ? G.dalys[d.id] : a };
      });
      var visos = dalys.every(function (x) { return x.taskas != null; });
      var be = L.pasirinkimai.reduce(function (s, p) { return s + (!p.dalis && p.suma > 0 ? p.suma : 0); }, 0);
      var ap = visos ? centai(dalys.reduce(function (s, x) { return s + x.apskaiciuota; }, 0) + be) : null;
      return { laikotarpis: nl, bazes: bazes, pagrindine: "", intervalas: null, dalys: dalys, pasirinkimaiBeDaliu: be,
        taskas: visos ? dalys.reduce(function (s, x) { return s + x.taskas; }, 0) : null, rezervoProc: rezProc,
        rezervas: visos ? dalys.reduce(function (s, x) { return s + x.rezervas; }, 0) : null, pasirinkimai: pas, apskaiciuota: ap, verte: uzf ? G.verte : ap };
    }
    var pagr = L.pagrindine ? bazes.filter(function (x) { return x.id === L.pagrindine; })[0] : bazes.length === 1 ? bazes[0] : null;
    var taskas = pagr && pagr.perskaiciuota != null ? pagr.perskaiciuota : null;
    var rez = taskas != null ? taskas * rezProc / 100 : null;
    var apsk = taskas != null ? centai(taskas + rez + pas) : null;
    return {
      laikotarpis: nl, bazes: bazes, pagrindine: pagr ? pagr.id : "", intervalas: intervalas(bazes), dalys: [], pasirinkimaiBeDaliu: 0,
      taskas: taskas, rezervoProc: rezProc, rezervas: rez, pasirinkimai: pas, apskaiciuota: apsk,
      verte: uzf ? G.verte : apsk
    };
  }
  /* Įtrauktų perskaičiuotų bazių intervalas: { min, max, n } arba null */
  function intervalas(bazes) {
    var t = bazes.filter(function (x) { return x.itraukta && x.perskaiciuota != null; }).map(function (x) { return x.perskaiciuota; });
    return t.length ? { min: Math.min.apply(null, t), max: Math.max.apply(null, t), n: t.length } : null;
  }

  /* Rodiklių paskutiniai naudoti mėnesiai: [{ rodiklis, iki }] ir ar jie skiriasi daugiau nei LAIKOTARPIU_SKIRTUMAS mėn. */
  function rodikliuLaikotarpiai(L) {
    L = forma(L);
    var I = L.indeksas, v = [];
    if (I.budas !== "taikyti") return { rodikliai: v, skiriasi: false };
    I.dedamosios.forEach(function (d) {
      var iki = d.rodiklis === "ranka" ? d.iki : d.paskutinis;
      if (iki) v.push({ rodiklis: d.rodiklis, iki: iki });
    });
    var ms = v.map(function (x) { return x.iki; }).sort(), sk = ms.length > 1 ? menesiuTarp(ms[0], ms[ms.length - 1]) : 0;
    return { rodikliai: v, skiriasi: sk != null && sk > LAIKOTARPIU_SKIRTUMAS };
  }
  function laikotarpiuTekstas(L) {
    var r = rodikliuLaikotarpiai(L);
    if (!r.skiriasi) return "";
    if (en()) return "The latest months of the indicators differ by more than " + menTekstu(LAIKOTARPIU_SKIRTUMAS) + ": " + r.rodikliai.map(function (x) {
      return rodiklioEtikete(x.rodiklis) + " - up to " + x.iki; }).join(", ") + ". Changes over different periods are combined.";
    return "Rodiklių paskutiniai mėnesiai skiriasi daugiau nei " + LAIKOTARPIU_SKIRTUMAS + " mėn.: " + r.rodikliai.map(function (x) {
      return rodiklioEtikete(x.rodiklis) + " - iki " + x.iki; }).join(", ") + ". Pokytis sujungiamas už skirtingus laikotarpius.";
  }

  /* ---------------------------------------------------------------- ribos */
  function katPav(k) { return (en() ? KAT_PAV_EN : KAT_PAV)[k] || ""; }
  function kategorijosArgs(P, v) {
    return { verte: v, rezimas: P.rezimas, objektas: P.objektas, vykdytojas: organizacija(P.vykdytojas) ? P.vykdytojas : "" };
  }
  /* Pirkimo rūšis pagal vertę ir kuri prielaida ją lemia:
     { kodas, pav, verte, ribos, arti: [{ riba, pav, skirtumas }], lemia: [{ prielaida, tekstas }], ankstesne, truksta, misrus }.
     ankstesne - ankstesnės sutarties vertės (lubų, be PVM) rūšis pagal dabartines ribas: { nr, verte, kodas, pav, keiciasi }
     (lapo bandymas: iniciatorius nežinojo, ar pirkimas tos pačios rūšies kaip anksčiau). Kito objekto sutartis nelyginama. */
  function ribos(L, s) {
    L = forma(L); s = s || skaiciuok(L);
    var T = global.GP_TAISYKLES, P = L.pirkimas, v = s.verte;
    if (!T || !T.kategorija) return { kodas: null, truksta: ["taisykles"] };
    var tk = [];
    if (!(v > 0)) tk.push("verte");
    if (!P.rezimas) tk.push("rezimas");
    if (!P.objektas) tk.push("objektas");
    if (tk.length) return { kodas: null, truksta: tk };
    var kat = function (x) { return T.kategorija(kategorijosArgs(P, x)); };
    var k = kat(v);
    if (k.misrus) return { kodas: null, misrus: true, truksta: [] };
    if (!k.kodas) return { kodas: null, truksta: k.truksta || [] };
    var rb = k.ribos, out = { kodas: k.kodas, pav: katPav(k.kodas), verte: v, ribos: { maza: rb.maza, tarptautine: rb.tarptautine }, arti: [], lemia: [], cva: !!k.cva,
      galiojimas: k.galiojimas || null };   // ES ribų galiojimas skaičiavimo dienai (GP_TAISYKLES, 2026-12-10)
    [["tarptautine", "tarptautinio pirkimo rib"], ["maza", "mažos vertės pirkimo rib"]].forEach(function (r) {
      var riba = rb[r[0]], d = (v - riba) / riba;
      if (Math.abs(d) <= ARTI_RIBOS) out.arti.push({ riba: riba, pav: r[1], kodas: r[0], skirtumas: d });
    });
    function variantas(pr, a, b, tA, tB) {
      if (!(a > 0 && b > 0)) return;
      var ka = kat(a).kodas, kb = kat(b).kodas;
      if (ka && kb && ka !== kb) out.lemia.push({ prielaida: pr, tekstas: tA + " - " + eur(a) + " (" + katPav(ka) + "), " + tB + " - " + eur(b) + " (" + katPav(kb) + ")" });
    }
    // dalimis ankstesnė sutartis gali būti tik vienos dalies - visų dalių rūšis su ja nelyginama
    var ank = L.dalys.length ? null : s.bazes.filter(function (x) { var b = L.bazes[x.nr - 1]; return x.lubos && x.lubos.suma > 0 && !(b && b.analogas); })[0];
    if (ank) {
      var ka = kat(ank.lubos.suma).kodas;
      if (ka) out.ankstesne = { nr: ank.nr, verte: centai(ank.lubos.suma), kodas: ka, pav: katPav(ka), keiciasi: ka !== k.kodas };
    }
    if (s.taskas != null) {
      var be = centai(s.taskas + s.pasirinkimai), su = centai(s.taskas + s.rezervas + s.pasirinkimai);
      if (s.rezervas > 0) variantas("rezervas", be, su, tr("be rezervo", "without the reserve"), tr("su rezervu", "with it"));
      if (s.pasirinkimai > 0) variantas("pasirinkimai", centai(s.taskas + s.rezervas), su, tr("be pasirinkimo galimybių", "without the options"), tr("su jomis", "with them"));
      var r = 1 + s.rezervoProc / 100;
      if (s.intervalas && s.intervalas.n > 1) variantas("baze", centai(s.intervalas.min * r + s.pasirinkimai), centai(s.intervalas.max * r + s.pasirinkimai),
        tr("pagal mažiausią perskaičiuotą bazę", "based on the lowest recalculated base"), tr("pagal didžiausią", "based on the highest"));
      if (s.dalys.some(function (x) { return x.intervalas && x.intervalas.n > 1; })) {
        var mn = s.pasirinkimai, mx = s.pasirinkimai;
        s.dalys.forEach(function (x) { var iv = x.intervalas || { min: x.taskas, max: x.taskas }; mn += iv.min * r; mx += iv.max * r; });
        variantas("baze", centai(mn), centai(mx), tr("pagal mažiausias perskaičiuotas dalių bazes", "based on the lowest recalculated bases of the lots"), tr("pagal didžiausias", "based on the highest"));
      }
    }
    if (s.dalys.length) out.dalys = { sarasas: s.dalys.map(function (x) { return { nr: x.nr, pavadinimas: x.pavadinimas, verte: x.verte }; }), isimtys: daliuIsimtys(L, s, k.kodas, rb) };
    out.luzis = luzioIkainiai(L, s, out.ribos);
    return out;
  }
  /* C2 (lapo bandymas, inovacijų pirkimas: „432 000 atitinka 96 Eur/val.“): įkainis, nuo kurio APSKAIČIUOTA vertė pasiekia ribą, kai kiti dydžiai
     nekeičiami. Tik pagrindinė bazė (be dalių - lapo, dalimis - kiekvienos dalies) su vienu įkainiu: rinkos konsultacija įkainiais (dalyvių įkainių
     mediana) arba kiekiai x įkainiai su viena pozicija. Vertė tiesiškai priklauso nuo įkainio: V(ik) = A + P x (1 + rezervas) x (ik / ik0 - 1)
     (A - apskaičiuota vertė, P - perskaičiuota bazė). Riba pasiekiama, kai V >= riba (GP_TAISYKLES.kategorija); įkainis - centais aukštyn.
     Rodomos tik gretimos ribos (žemiau ir aukščiau apskaičiuotos vertės); riba, kurios nepasiekia jokiu teigiamu įkainiu, praleidžiama.
     -> [{ baze, dalis, tipas, ikainis, vienetas, suPvm, pozicija, dalyviai: [įkainiai], ribos: [{ kodas, pav, riba, ikainis, virs, dalyviu }] }] */
  function luzioIkainiai(L, s, rb) {
    var o = [];
    if (!rb || !(s.apskaiciuota > 0)) return o;
    var r = 1 + s.rezervoProc / 100, A = s.apskaiciuota, Ac = Math.round(A * 100);
    var kand = s.dalys.length ? s.dalys.map(function (d) { return { id: d.pagrindine, dalis: d.nr }; }) : [{ id: s.pagrindine, dalis: null }];
    kand.forEach(function (k) {
      var x = s.bazes.filter(function (y) { return k.id && y.id === k.id; })[0], b = x ? L.bazes[x.nr - 1] : null, ik0, e;
      if (!x || !x.ok || !(x.perskaiciuota > 0)) return;
      e = { baze: x.nr, dalis: k.dalis, tipas: b.tipas, vienetas: "", suPvm: !!b.suPvm, pozicija: "", dalyviai: null, ribos: [] };
      if (b.tipas === "konsultacija" && b.ikainiai) {
        ik0 = x.detales.ikMediana; e.vienetas = b.vienetas;
        e.dalyviai = b.kainos.map(function (z) { return z.ikainis; }).filter(function (z) { return z > 0; });
      } else if (b.tipas === "ikainiai" && x.detales.eilutes === 1) {
        var g = b.eilutes.filter(function (z) { return !z.nezinomas && z.kiekis > 0 && z.ikainis > 0; })[0];
        ik0 = g.ikainis; e.pozicija = g.pav;
      } else return;
      if (!(ik0 > 0)) return;
      e.ikainis = ik0;
      var P = x.perskaiciuota * r;
      function V(c) { return Math.round((A + P * (c / 100 / ik0 - 1)) * 100); }   // vertė centais, kai įkainis c centų
      [["maza", "mažos vertės pirkimo riba"], ["tarptautine", "tarptautinio pirkimo riba"]].forEach(function (q) {
        var R = rb[q[0]], Rc = Math.round(R * 100);
        if (!(R > 0)) return;
        if (q[0] === "maza" ? Ac >= Math.round(rb.tarptautine * 100) : Ac < Math.round(rb.maza * 100)) return;   // ne gretima riba
        var c = Math.ceil(ik0 * (1 + (R - A) / P) * 100 - 1e-6), i;
        for (i = 0; i < 5 && c > 1 && V(c - 1) >= Rc; i++) c--;
        for (i = 0; i < 5 && V(c) < Rc; i++) c++;
        if (c < 1 || V(c) < Rc || (c > 1 && V(c - 1) >= Rc)) return;
        var ik = c / 100, virs = Rc > Ac;
        e.ribos.push({ kodas: q[0], pav: q[1], riba: R, ikainis: ik, virs: virs,
          dalyviu: e.dalyviai ? e.dalyviai.filter(function (z) { return virs ? z >= ik : z < ik; }).length : null });
      });
      if (e.ribos.length) o.push(e);
    });
    return o;
  }
  /* Dalies išimties riba (prekės ir paslaugos / darbai) - GP_TAISYKLES.dalys; null - nežinoma */
  function dalisRiba(P) {
    var T = global.GP_TAISYKLES, D = T && T.dalys && P.rezimas ? T.dalys(P.rezimas) : null;
    return D && P.objektas ? (P.objektas === "darbai" ? D.darbai : D.prekes_paslaugos) : null;
  }
  /* Dalių išimtys (PĮ 13 str. 8-10 d., VPĮ 5 str. 8-10 d.; GP_TEISE dalys_mazos_vertes, dalys_supaprastintai, dalys_isimtys_kartu). Tik faktai -
     kurias dalis pirkti kita tvarka, sprendžia žmogus. Sumos lyginamos centais (kaip plano grupėse).
     -> null (visas pirkimas mažos vertės) | { riba, proc, maza, mazos: { nr, suma, mazesne }, supaprastintos?: { nr, suma, leistina, telpa } } */
  function daliuIsimtys(L, s, kodas, rb) {
    var T = global.GP_TAISYKLES, D = T && T.dalys ? T.dalys(L.pirkimas.rezimas) : null, riba = dalisRiba(L.pirkimas);
    if (!D || !riba || kodas === "mazos_vertes") return null;
    function c(v) { return Math.round((v || 0) * 100); }
    function sum(a) { return a.reduce(function (z, x) { return z + c(x.verte); }, 0); }
    function nr(x) { return x.nr; }
    var visoC = sum(s.dalys), maz = s.dalys.filter(function (x) { return x.verte > 0 && c(x.verte) < c(rb.maza); }), mazC = sum(maz);
    var out = { riba: riba, proc: D.dalisProc, maza: rb.maza, mazos: { nr: maz.map(nr), suma: mazC / 100, mazesne: mazC < c(rb.maza) } };
    if (kodas === "tarptautinis") {
      // mažos vertės dalys (9 d.) mažesnės ir už dalies išimties ribą, todėl 10 d. suma - visų dalių, mažesnių už ją
      var sup = s.dalys.filter(function (x) { return x.verte > 0 && c(x.verte) < c(riba); }), supC = sum(sup);
      out.supaprastintos = { nr: sup.map(nr), suma: supC / 100, leistina: Math.floor(visoC * D.dalisProc / 100) / 100, dalis: visoC > 0 ? supC / visoC : 0,
        telpa: supC * 100 <= visoC * D.dalisProc };
    }
    return out;
  }

  /* Užfiksuota vertė prieš apskaičiuotą: { skirtumas, kitaRusis, reikia } arba null (nėra ko lyginti).
     reikia - skiriasi daugiau nei NUOKRYPIS arba lemia kitą pirkimo rūšį: tada priežastis privaloma. */
  function nuokrypis(L, s) {
    L = forma(L); s = s || skaiciuok(L);
    var G = L.galutine, T = global.GP_TAISYKLES, P = L.pirkimas;
    if (!(G.verte > 0) || !(s.apskaiciuota > 0)) return null;
    var d = G.verte / s.apskaiciuota - 1, kr = false;
    if (T && T.kategorija && P.rezimas && P.objektas) {
      var a = T.kategorija(kategorijosArgs(P, G.verte)).kodas, b = T.kategorija(kategorijosArgs(P, s.apskaiciuota)).kodas;
      kr = !!(a && b && a !== b);
    }
    // dalimis - ir kiekviena dalis: skiriasi daugiau nei NUOKRYPIS arba atsiduria kitoje dalies išimties ribos pusėje
    var rd = dalisRiba(P), dl = [];
    (s.dalys || []).forEach(function (x) {
      var g = G.dalys[x.id];
      if (!(g > 0 && x.apskaiciuota > 0)) return;
      var dd = g / x.apskaiciuota - 1, kt = !!(rd && (g < rd) !== (x.apskaiciuota < rd));
      dl.push({ id: x.id, nr: x.nr, skirtumas: dd, kitaRiba: kt, riba: rd, reikia: Math.abs(dd) > NUOKRYPIS + 1e-9 || kt });
    });
    var bendras = Math.abs(d) > NUOKRYPIS + 1e-9 || kr;
    return { skirtumas: d, kitaRusis: kr, dalys: dl, bendras: bendras, reikia: bendras || dl.some(function (x) { return x.reikia; }) };
  }
  /* Kodėl reikia priežasties (trūkumui ir lapui): „numatoma vertė nuo apskaičiuotos skiriasi ...; 2 dalies vertė ...“ */
  function nuokrypioTekstas(nk) {
    var t = [];
    if (nk.bendras) t.push(tr("numatoma vertė nuo apskaičiuotos skiriasi ", "the estimated value differs from the calculated value by ") + proc(nk.skirtumas, true) +
      (nk.kitaRusis ? tr(" ir lemia kitą pirkimo rūšį", " and leads to a different type of procurement") : ""));
    nk.dalys.filter(function (x) { return x.reikia; }).forEach(function (x) {
      t.push(tr(x.nr + " dalies vertė nuo apskaičiuotos skiriasi ", "the value of lot " + x.nr + " differs from the calculated value by ") + proc(x.skirtumas, true) +
        (x.kitaRiba ? tr(" ir lemia, ar dalis mažesnė už ", " and determines whether the lot is below ") + eur(x.riba) : ""));
    });
    return t.join("; ");
  }

  /* ---------------------------------------------------------------- ko trūksta */
  /* [{ id, tekstas, laukas }] - kol sąrašas netuščias, vertės užfiksuoti negalima (jokių tylių numatytųjų). */
  function trukumai(L, s) {
    L = forma(L); s = s || skaiciuok(L);
    var out = [], P = L.pirkimas, I = L.indeksas, men = baziuMenesiai(L.bazes);
    function t(id, tx, laukas) { out.push({ id: id, tekstas: tx, laukas: laukas || "" }); }
    if (!P.vykdytojas) t("vykdytojas", tr("Nurodykite pirkimo vykdytoją - jis rašomas Word priede.", "Select the procuring organisation - it is shown in the Word annex."), "vpVykdytojas");
    else if (P.vykdytojas === KITA_ORG && !P.vykdytojoPav) t("vykdytojas", tr("Įrašykite pirkimo vykdytojo pavadinimą.", "Enter the name of the procuring organisation."), "vpVykdytojoPav");
    if (!P.rezimas) t("rezimas", tr("Nurodykite taikomą įstatymą - pagal jį tikrinamos vertės ribos.", "Select the applicable law - the value thresholds depend on it."), "vpRezimas");
    else if (P.rezimasSiuloma) t("rezimas-siuloma", tr("Patvirtinkite taikomą įstatymą - jis pasiūlytas pagal pirkimo vykdytoją, o konkretaus pirkimo įstatymą lemia skelbimas ir pirkimo dokumentai.",
      "Confirm the applicable law - it is suggested from the procuring organisation, while the law of a specific procurement is set by the notice and the procurement documents."), "vpRezimas");
    if (!P.objektas) t("objektas", tr("Nurodykite pirkimo objekto rūšį.", "Select the type of procurement object."), "vpObjektas");
    if (!P.trukmeMen) t("trukme", tr("Įrašykite visą sutarties trukmę su pratęsimais mėnesiais.", "Enter the full contract duration including extensions, in months."), "vpTrukme");
    if (P.pratesimaiMen == null) t("pratesimai", tr("Įrašykite, kiek mėnesių iš visos trukmės sudaro pratęsimai (0, jei jų nėra).", "Enter how many months of the full duration are extensions (0 if none)."), "vpPratesimai");
    else if (P.trukmeMen && P.pratesimaiMen >= P.trukmeMen) t("pratesimai-ilgis", tr("Pratęsimai turi būti trumpesni už visą sutarties trukmę su pratęsimais.", "Extensions must be shorter than the full contract duration including extensions."), "vpPratesimai");
    if (!L.bazes.length) t("bazes", tr("Pridėkite bent vieną bazę - nuo jos skaičiuojama vertė.", "Add at least one base - the value is calculated from it."), "vpPridetiBaze");
    L.bazes.forEach(function (b, i) {
      var x = s.bazes[i], nr = tr("Bazė ", "Base ") + (i + 1) + ": ", lid = "vpB-" + b.id + "-", T = TIPAI[b.tipas];
      if (!b.saltinis) t("saltinis-" + b.id, nr + tr("nurodykite šaltinį (dokumentą, iš kurio paimta suma).", "state the source (the document the amount comes from)."), lid + "saltinis");
      if (!x.ok) {
        if (x.klaida === "pvm") t("pvm-" + b.id, nr + tr("PVM tarifas nežinomas - įrašykite sumą be PVM.", "the VAT rate is unknown - enter the amount excluding VAT."), lid + "suma");
        else if (b.tipas === "ikainiai") t("suma-" + b.id, nr + tr("įrašykite bent vieną eilutę su kiekiu ir įkainiu.", "enter at least one line with a quantity and a unit price."), lid + "eilutes");
        else if (b.tipas === "konsultacija" && b.ikainiai && !b.kiekis) t("kiekis-" + b.id, nr + tr("įrašykite bendrą kiekį, iš kurio dauginami dalyvių įkainiai.", "enter the total quantity by which the participants' unit prices are multiplied."), lid + "kiekis");
        else if (b.tipas === "konsultacija" && b.ikainiai) t("suma-" + b.id, nr + tr("įrašykite bent vieno dalyvio įkainį.", "enter the unit price of at least one participant."), lid + "kainos");
        else if (b.tipas === "konsultacija") t("suma-" + b.id, nr + tr("įrašykite bent vieną dalyvio kainą.", "enter at least one participant's price."), lid + "kainos");
        else t("suma-" + b.id, nr + tr("įrašykite sumą.", "enter the amount."), lid + "suma");
      }
      if (b.tipas === "konsultacija" && b.ikainiai && b.kiekis && !b.kiekioPagrindimas)
        t("kiekis-pagrindimas-" + b.id, nr + tr("nurodykite, iš kur bendras kiekis (pvz., techninė specifikacija, ankstesnės sutarties apimtis).", "state where the total quantity comes from (e.g., technical specification, scope of the previous contract)."), lid + "kiekioPagrindimas");
      if (x.detales && x.detales.blogos) t("eil-" + b.id, nr + tr(x.detales.blogos + " eil. be kiekio ar įkainio - užpildykite, pažymėkite „įkainis nežinomas“ arba pašalinkite.",
        x.detales.blogos + (x.detales.blogos === 1 ? " line" : " lines") + " without a quantity or unit price - fill in, mark “unit price unknown” or remove."), lid + "eilutes");
      if (T.laikotarpis && !b.laikotarpisMen) t("laikotarpis-" + b.id, nr + tr("nurodykite, kokiam laikotarpiui (mėnesiais) skaičiuota suma - ji perskaičiuojama visai naujos sutarties trukmei.", "state the period (in months) the amount covers - it is recalculated for the full duration of the new contract."), lid + "laikotarpisMen");
      else if (b.laikotarpisMen && !s.laikotarpis) t("laik-" + b.id, nr + tr("skaičiuota " + b.laikotarpisMen + " mėn. - įrašykite naujos sutarties trukmę, kad būtų galima perskaičiuoti.", "calculated for " + menTekstu(b.laikotarpisMen) + " - enter the duration of the new contract so that it can be recalculated."), "vpTrukme");
      // eilutės su savo kainų mėnesiu bazės mėnesio nereikia (B7)
      var emen = x.detales && x.detales.menesiai, eSav = emen && Object.keys(emen).some(function (m) { return m; });
      if (I.budas === "taikyti" && !b.menuo && !(eSav && emen[""] == null) && I.dedamosios.some(function (d) { return d.rodiklis !== "ranka"; }))
        t("menuo-" + b.id, nr + (eSav ? tr("nurodykite bazės kainų mėnesį - jis taikomas eilutėms be kainų mėnesio (arba įrašykite mėnesį kiekvienai eilutei).", "state the price month of the base - it applies to lines without a price month (or enter a month for each line).") :
          tr("nurodykite kainų mėnesį (pvz., pasiūlymo pateikimo mėnesį) - nuo jo skaičiuojamas kainų pokytis.", "state the price month (e.g., the month the tender was submitted) - the price change is calculated from it.")), lid + "menuo");
      if (b.analogas && !b.apimtis) t("analogas-" + b.id, nr + tr("kito objekto sutartis - pažymėkite „Perskaičiuoti apimtį“ ir įrašykite, kuo šio pirkimo apimtis skiriasi (0 %, jei tokia pati).", "contract for another object - tick “Adjust the scope” and enter how the scope of this procurement differs (0% if the same)."), lid + "apimtis");
      if (b.apimtis) {
        if (b.apimtisProc == null) t("apimtis-" + b.id, nr + tr("įrašykite apimties pokytį procentais (0, jei apimtis nesikeičia).", "enter the change in scope as a percentage (0 if the scope does not change)."), lid + "apimtisProc");
        else if ((b.apimtisProc !== 0 || b.analogas) && !b.apimtisPriezastis)
          t("apimtis-priezastis-" + b.id, nr + (b.analogas ? tr("nurodykite, kuo objektai skiriasi ar kodėl jie palyginami.", "state how the objects differ or why they are comparable.") : tr("nurodykite, kas keičiasi apimtyje ir kodėl.", "state what changes in the scope and why.")), lid + "apimtisPriezastis");
      }
    });
    if (L.dalys.length) {
      if (L.dalys.length === 1) t("dalys-viena", tr("Pirkimas su viena dalimi neskaidomas - pridėkite antrą dalį arba pašalinkite dalį.", "A procurement with one lot is not divided - add a second lot or remove the lot."), "vpPridetiDali");
      L.dalys.forEach(function (d, j) {
        var nr = tr("Dalis ", "Lot ") + (j + 1) + ": ", mano = L.bazes.filter(function (b) { return b.dalis === d.id; }), pg = mano.filter(function (b) { return b.id === d.pagrindine; })[0];
        if (!d.pavadinimas) t("dalis-pav-" + d.id, nr + tr("įrašykite pavadinimą.", "enter the name."), "vpL-" + d.id + "-pavadinimas");
        if (!mano.length) t("dalis-bazes-" + d.id, nr + tr("priskirkite jai bent vieną bazę (2 skyrius, laukas „Dalis“).", "assign at least one base to it (section 2, field “Lot”)."), L.bazes.length ? "vpB-" + L.bazes[0].id + "-dalis" : "vpPridetiBaze");
        else if (mano.length > 1 && !pg) t("dalis-pagr-" + d.id, nr + tr("pasirinkite pagrindinę bazę - nuo jos skaičiuojama dalies vertė.", "choose the main base - the value of the lot is calculated from it."), "vpB-" + mano[0].id + "-pagr");
        else if (pg && mano.length > 1 && !pg.itraukti) t("dalis-pagr-itraukta-" + d.id, nr + tr("pagrindinė bazė turi būti įtraukta į intervalą.", "the main base must be included in the range."), "vpB-" + pg.id + "-itraukti");
      });
      L.bazes.forEach(function (b, i) { if (!b.dalis) t("baze-dalis-" + b.id, tr("Bazė " + (i + 1) + ": pasirinkite, kuriai daliai ji priklauso.", "Base " + (i + 1) + ": choose the lot it belongs to."), "vpB-" + b.id + "-dalis"); });
      L.pasirinkimai.forEach(function (p, j) { if (!p.dalis) t("pas-dalis-" + p.id, tr("Pasirinkimo galimybė " + (j + 1) + ": pasirinkite, kuriai daliai ji priklauso.", "Option " + (j + 1) + ": choose the lot it belongs to."), "vpP-" + p.id + "-dalis"); });
    } else {
      if (L.bazes.length > 1 && !L.pagrindine) t("pagrindine", tr("Pasirinkite pagrindinę bazę - nuo jos skaičiuojama vertė, kitos rodomos kaip intervalas.", "Choose the main base - the value is calculated from it, the others are shown as a range."), "vpBazes");
      if (L.bazes.length > 1 && L.pagrindine && !s.bazes.filter(function (x) { return x.id === L.pagrindine; })[0].itraukta)
        t("pagrindine-itraukta", tr("Pagrindinė bazė turi būti įtraukta į intervalą.", "The main base must be included in the range."), "vpBazes");
    }
    if (!I.budas) t("indeksas", tr("Kainų pokytis: pasirinkite, ar taikyti kainų indeksus.", "Price change: choose whether to apply price indices."), "vpIndeksasTaikyti");
    else if (I.budas === "netaikyti") { if (!I.priezastis) t("indeksas-priezastis", tr("Kainų pokytis netaikomas: nurodykite priežastį.", "Price change not applied: state the reason."), "vpIndeksasPriezastis"); }
    else {
      if (!I.dedamosios.length) t("dedamosios", tr("Kainų pokytis: pridėkite bent vieną rodiklį.", "Price change: add at least one indicator."), "vpDedamosios");
      if (I.siuloma) t("siuloma", tr("Kainų pokytis: patvirtinkite siūlomą rodiklį arba pakeiskite jį.", "Price change: confirm the suggested indicator or change it."), "vpDedamosios");
      var w = I.dedamosios.reduce(function (a, d) { return a + (d.svoris > 0 ? d.svoris : 0); }, 0);
      if (I.dedamosios.length && Math.abs(w - 100) > 0.01) t("svoriai", tr("Kainų pokytis: rodiklių svorių suma turi būti 100 % (dabar ", "Price change: the weights of the indicators must add up to 100% (now ") + procTekstu(Math.round(w * 100) / 100) + ").", "vpDedamosios");
      I.dedamosios.forEach(function (d, j) {
        var nr = tr("Rodiklis ", "Indicator ") + (j + 1) + ": ";
        if (d.rodiklis === "ranka") {
          men.forEach(function (m) {
            if (d.pokyciai[m] == null) t("ded-pokytis-" + d.id + "-" + (m || "be"), nr + tr("įrašykite kainų pokytį procentais" + (m ? " nuo " + m : "") + ".", "enter the price change as a percentage" + (m ? " from " + m : "") + "."), "vpD-" + d.id + "-pokytis-" + (m || "be"));
          });
          if (!men.length && !Object.keys(d.pokyciai).length) t("ded-pokytis-" + d.id, nr + tr("įrašykite kainų pokytį procentais.", "enter the price change as a percentage."), "vpDedamosios");
          if (!d.iki) t("ded-iki-" + d.id, nr + tr("nurodykite, iki kurio mėnesio skaičiuotas pokytis.", "state the month up to which the change is calculated."), "vpD-" + d.id + "-iki");
          if (!d.saltinis) t("ded-saltinis-" + d.id, nr + tr("nurodykite pokyčio šaltinį.", "state the source of the change."), "vpD-" + d.id + "-saltinis");
        } else if (d.klaida) t("ded-klaida-" + d.id, nr + tr("reikšmių gauti nepavyko - bandykite dar kartą arba pasirinkite „Kitas rodiklis (įrašytas ranka)“.", "the values could not be retrieved - try again or choose “Other indicator (entered manually)”."), "vpGautiIndeksus");
        else if (d.paskutinis && d.gautaIki !== I.iki) t("ded-iki-pasikeite-" + d.id, nr + tr("pakeista data „Skaičiuoti iki“ - gaukite indekso reikšmes iš naujo.", "the “Calculate up to” date has changed - retrieve the index values again."), "vpGautiIndeksus");
        else {
          var reikia = L.bazes.some(function (b) { var sm = serijosMenuo(d.rodiklis, b.menuo); return b.menuo && (!d.paskutinis || (sm < d.paskutinis && !d.reiksmes[sm])); });
          if (reikia) t("ded-reiksmes-" + d.id, nr + tr("gaukite indekso reikšmes (spauskite „Gauti indeksų reikšmes“).", "retrieve the index values (press “Get index values”)."), "vpGautiIndeksus");
        }
      });
    }
    if (L.rezervas.proc == null) t("rezervas", tr("Rezervas: įrašykite procentus (0, jei rezervo nėra).", "Reserve: enter a percentage (0 if there is no reserve)."), "vpRezervas");
    else if (L.rezervas.proc > 0 && !L.rezervas.priezastis) t("rezervas-priezastis", tr("Rezervas: nurodykite priežastį (pvz., avarijos, užsakymai pagal poreikį).", "Reserve: state the reason (e.g., emergencies, orders as needed)."), "vpRezervasPriezastis");
    L.pasirinkimai.forEach(function (p, j) {
      if (!p.apibudinimas || !(p.suma > 0)) t("pas-" + p.id, tr("Pasirinkimo galimybė " + (j + 1) + ": įrašykite apibūdinimą ir sumą.", "Option " + (j + 1) + ": enter the description and the amount."), "vpP-" + p.id + "-apibudinimas");
    });
    var nk = nuokrypis(L, s);
    if (nk && nk.reikia && !L.galutine.priezastis) { var nt = nuokrypioTekstas(nk); t("nuokrypis", nt.charAt(0).toUpperCase() + nt.slice(1) + tr(" - nurodykite priežastį.", " - state the reason."), "vpNuokrypisPriezastis"); }
    return out;
  }

  /* ---------------------------------------------------------------- įklijavimas iš Excel (B7) */
  /* Stulpelių tvarka - kaip lapo lentelėje „Kiekiai ir įkainiai“ */
  var IKL_STULPELIAI = ["pav", "kiekis", "ikainis", "saltinis", "menuo"];
  var IKL_PAV = { pav: "Pozicija", kiekis: "Kiekis", ikainis: "Įkainis", saltinis: "Įkainio šaltinis", menuo: "Kainų mėnuo" };
  var IKL_PAV_EN = { pav: "Item", kiekis: "Quantity", ikainis: "Unit price", saltinis: "Unit price source", menuo: "Price month" };
  function iklPav(f) { return (en() ? IKL_PAV_EN : IKL_PAV)[f] || f; }
  var NEZINOMAS = /^(-|\u2013|\u2014|\?|n\/?a|ne\u017einoma[s]?|n\u0117ra)$/i;   // „-“, „?“, „n/a“, „nežinomas“, „nėra“
  /* Excel ir kitų lentelių tekstas: eilutės - naujos eilutės, stulpeliai - tabuliacija, langelis su nauja eilute - kabutėse.
     -> [[langelis]] be tuščių eilučių; tarpai suglaudinti. */
  function lentelesLangeliai(t) {
    t = String(t == null ? "" : t);
    var rows = [], row = [], cell = "", i = 0, q = false;
    while (i < t.length) {
      var c = t.charAt(i);
      if (q) {
        if (c === '"' && t.charAt(i + 1) === '"') { cell += '"'; i += 2; }
        else if (c === '"') { q = false; i++; }
        else { cell += c; i++; }
        continue;
      }
      if (c === '"' && cell === "") { q = true; i++; }
      else if (c === "\t") { row.push(cell); cell = ""; i++; }
      else if (c === "\r" || c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; i += c === "\r" && t.charAt(i + 1) === "\n" ? 2 : 1; }
      else { cell += c; i++; }
    }
    if (q) rows = t.split(/\r\n|\r|\n/).map(function (l) { return l.split("\t"); });   // neuždarytos kabutės - be jų
    else if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
    return rows.map(function (r) { return r.map(function (x) { return x.replace(/\s+/g, " ").trim(); }); }).filter(function (r) { return r.some(function (x) { return x; }); });
  }
  function iklMenuo(v) {
    var m = /^(\d{4})\s*[-./]\s*(\d{1,2})(?:\s*[-./]\s*\d{1,2})?\.?$/.exec(v);
    return m ? menuo(m[1] + "-" + (m[2].length === 1 ? "0" : "") + m[2]) : "";
  }
  /* Įklijuotas tekstas -> eilutės. nuo - stulpelis, į kurį įklijuota (IKL_STULPELIAI indeksas). Antraštės eilutė (kiekio ir įkainio langeliai -
     ne skaičiai) praleidžiama; stulpelis po įkainio, kurio skaičiai lygūs kiekis x įkainis, - sumos stulpelis, praleidžiamas; įkainis „-“, „?“,
     „nežinomas“ - įkainis nežinomas; tuščias įkainis lieka tuščias (sprendžia žmogus). Neatpažinta reikšmė - klaidos[laukas] = { tekstas, klaida }.
     -> { eilutes: [{ laukai: [laukas], pav, kiekis, ikainis, saltinis, menuo, nezinomas, klaidos }], antraste: [langelis] | null, suma, perteklius } */
  function iklijuok(tekstas, nuo) {
    nuo = Math.max(0, Math.min(IKL_STULPELIAI.length - 1, nuo | 0));
    var rows = lentelesLangeliai(tekstas), out = { eilutes: [], antraste: null, suma: false, perteklius: 0 };
    var M = global.GP_MONEY, ki = 1 - nuo, ii = 2 - nuo;
    function sk(v) { return M && v ? M.sumaLauke(v) : null; }
    if (rows.length) {
      var a = [ki, ii].filter(function (j) { return j >= 0 && j < rows[0].length; });
      if (a.length && a.every(function (j) { return rows[0][j] && !sk(rows[0][j]) && !NEZINOMAS.test(rows[0][j]); })) out.antraste = rows.shift();
    }
    if (nuo <= 1) {   // sumos stulpelis po įkainio
      var sj = 3 - nuo, tinka = 0, netinka = 0;
      rows.forEach(function (r) {
        if (sj >= r.length || !r[sj] || NEZINOMAS.test(r[sj])) return;
        var sm = sk(r[sj]), k = sk(r[ki]), ik = sk(r[ii]);
        if (/^0+(?:[.,]0+)?(?:\s*(?:€|eur))?$/i.test(r[sj]) && !(k > 0 && ik > 0)) return;   // Excel formulė be įkainio - 0
        if (sm != null && k > 0 && ik > 0 && Math.abs(sm - k * ik) <= Math.max(0.011, k * 0.0051)) tinka++; else netinka++;
      });
      if (tinka && !netinka) { out.suma = true; rows = rows.map(function (r) { return r.slice(0, sj).concat(r.slice(sj + 1)); }); }
    }
    out.eilutes = rows.map(function (r) {
      var e = { laukai: [], pav: "", kiekis: null, ikainis: null, saltinis: "", menuo: "", nezinomas: false, klaidos: {} };
      r.forEach(function (v, j) {
        var f = IKL_STULPELIAI[nuo + j];
        if (!f) { if (v) out.perteklius = Math.max(out.perteklius, nuo + j - IKL_STULPELIAI.length + 1); return; }
        e.laukai.push(f);
        if (f === "pav" || f === "saltinis") e[f] = v.slice(0, 200);
        else if (f === "ikainis" && NEZINOMAS.test(v)) e.nezinomas = true;
        else if (f === "menuo") { if (v) { e.menuo = iklMenuo(v); if (!e.menuo) e.klaidos.menuo = { tekstas: v, klaida: klaida("menuo") + tr(" Įklijuota: „" + v + "“.", " Pasted: “" + v + "”.") }; } }
        else if (v) { var x = tikrink(f === "kiekis" ? "kiekis" : "suma", v); if (x.klaida) e.klaidos[f] = { tekstas: v, klaida: x.klaida }; else e[f] = x.v; }
      });
      return e;
    });
    return out;
  }

  /* ---------------------------------------------------------------- tekstai */
  function bazesPav(b) { return tipoPav(b.tipas); }
  /* 1 pozicija, 2 pozicijos, 10 pozicijų; kilmininkas - „iš 21 pozicijos“, „iš 13 pozicijų“; angliškai - 1 item, 2 items */
  function pozicijos(n, kilm) {
    if (en()) return n + (n === 1 ? " item" : " items");
    var d = n % 100, v = n % 10; return n + " " + (v === 1 && d !== 11 ? (kilm ? "pozicijos" : "pozicija") : !kilm && v >= 2 && v <= 9 && (d < 10 || d >= 20) ? "pozicijos" : "pozicijų");
  }
  /* Kiekių ir įkainių bazės aprėptis, kai dalies pozicijų įkainis nežinomas (B7) */
  function aprepties(det) {
    return tr("bazė apima " + det.eilutes + " iš " + pozicijos(det.pozicijos, true) + " - įkainis nežinomas: " + pozicijos(det.nezinomos),
      "the base covers " + det.eilutes + " of " + pozicijos(det.pozicijos) + " - unit price unknown: " + pozicijos(det.nezinomos));
  }
  /* „3 dalyv.“ / „3 participants'“ (bazės eigai) */
  function dalyviu(n) { return tr(n + " dalyv.", n + (n === 1 ? " participant's" : " participants'")); }
  /* Kaip perskaičiuota viena bazė - žodžiais (lapui ir Word priedui). Tuščias masyvas - perskaičiavimų nėra.
     o.word - be sumos skaičiavimo (eilučių suma, dalyvių mediana, PVM): Word lentelėje jie turi savo stulpelį ar lentelę. */
  function bazesEiga(L, s, x, o) {
    var b = L.bazes.filter(function (y) { return y.id === x.id; })[0], d = [], w = !!(o && o.word);
    if (!x.ok) return [tr("suma neįrašyta", "amount not entered")];
    if (b.tipas === "ikainiai" && x.detales.nezinomos) d.push(aprepties(x.detales));
    if (b.tipas === "ikainiai" && !w) d.push(tr(x.detales.eilutes + " eil. kiekių ir įkainių sandaugų suma ", "sum of quantity x unit price over " + x.detales.eilutes + (x.detales.eilutes === 1 ? " line " : " lines ")) + eur(x.pradine));
    var vnt = b.vienetas ? " " + b.vienetas : "";
    if (w && b.tipas === "konsultacija") { /* Word - dalyvių lentelėje */ }
    else if (b.tipas === "konsultacija" && x.detales.ikainiai) d.push(dalyviu(x.detales.n) + tr(" įkainių mediana ", x.detales.n === 1 ? " unit price " : " median unit price ") + ikainisTekstu(x.detales.ikMediana, b.vienetas) + " x " + kiekisTekstu(b.kiekis) + vnt +
      " = " + eur(x.pradine) + (x.detales.n > 1 ? tr(" (įkainiai nuo ", " (unit prices from ") + ikainisTekstu(x.detales.ikMin, b.vienetas) + tr(" iki ", " to ") + ikainisTekstu(x.detales.ikMax, b.vienetas) + (x.pvm ? tr(", su PVM", ", incl. VAT") : "") + ")" : ""));
    else if (b.tipas === "konsultacija") d.push(dalyviu(x.detales.n) + tr(" kainų mediana ", x.detales.n === 1 ? " price " : " median price ") + eur(x.pradine) +
      (x.detales.n > 1 ? tr(" (nuo ", " (from ") + eur(x.detales.min) + tr(" iki ", " to ") + eur(x.detales.max) + (x.pvm ? tr(", su PVM", ", incl. VAT") : "") + ")" : ""));
    if (x.pvm && !w) d.push(tr("su PVM ", "incl. VAT ") + eur(x.pradine) + " / " + sk(1 + pvm()) + " = " + eur(x.suma) + tr(" be PVM", " excl. VAT"));
    if (b.laikotarpisMen) {
      if (!s.laikotarpis) d.push(tr("laikotarpis " + b.laikotarpisMen + " mėn. - neperskaičiuota (nėra naujos sutarties trukmės)", "period of " + menTekstu(b.laikotarpisMen) + " - not recalculated (no duration of the new contract)"));
      else if (b.laikotarpisMen === s.laikotarpis) d.push(tr("laikotarpis tas pats - " + s.laikotarpis + " mėn.", "same period - " + menTekstu(s.laikotarpis)));
      else d.push(tr("laikotarpis " + b.laikotarpisMen + " mėn. perskaičiuotas " + s.laikotarpis + " mėn.", "period of " + menTekstu(b.laikotarpisMen) + " recalculated to " + menTekstu(s.laikotarpis)) + " (x " + idx(x.faktorius) + ")");
    }
    if (L.indeksas.budas === "taikyti") {
      if (x.indeksas.ok && x.indeksas.grupes) d.push(tr("kainų pokytis ", "price change ") + proc(x.indeksas.pokytis, true) + tr(" (svertinis pagal eilučių kainų mėnesius: ", " (weighted by the price months of the lines: ") +
        x.indeksas.grupes.map(function (g) { return (g.menuo || tr("be mėnesio", "no month")) + " " + proc(g.pokytis, true) + ", " + proc(g.svoris) + tr(" sumos", " of the amount"); }).join("; ") + ")");
      else if (x.indeksas.ok) d.push(tr("kainų pokytis ", "price change ") + proc(x.indeksas.pokytis, true) + (b.menuo ? tr(" nuo ", " from ") + b.menuo : ""));
      else d.push(tr("kainų pokytis neapskaičiuotas", "price change not calculated"));
    }
    if (b.apimtis) d.push((b.analogas ? tr("kito objekto sutartis, apimties skirtumas ", "contract for another object, difference in scope ") : tr("apimties pokytis ", "change in scope ")) +
      (b.apimtisProc != null ? procSk(b.apimtisProc) : tr("neįrašytas", "not entered")));
    return d;
  }

  /* Įkainis su vienetu: „85 Eur/val.“ (be vieneto - „85 Eur“; angliškai - „EUR 85/h“) */
  function ikainisTekstu(n, vnt) { return eur(n) + (vnt ? "/" + vnt : ""); }
  /* Ankstesnio ciklo lubų ir laimėjusio pasiūlymo santykis - informacija rezervo sprendimui */
  function lubuTekstas(lb) {
    var lygi = Math.abs(lb.santykis) < 0.0005;
    if (en()) return "the value of the previous contract (ceiling) excl. VAT, " + eur(lb.suma) + ", " + (lygi ? "equals the winning tender price"
      : "was " + proc(Math.abs(lb.santykis)) + (lb.santykis > 0 ? " higher" : " lower") + " than the winning tender price");
    return "ankstesnės sutarties vertė (lubos) be PVM " + eur(lb.suma) + (lygi ? " lygi laimėjusio pasiūlymo kainai"
      : " buvo " + proc(Math.abs(lb.santykis)) + (lb.santykis > 0 ? " didesnė" : " mažesnė") + " už laimėjusio pasiūlymo kainą");
  }
  /* Faktai, kuriuos verta matyti prie rezultato (ne vertinimai): mažos konsultacijos kainos, darbų analogas be sąmatos, rodiklių laikotarpiai */
  function pastabos(L, s) {
    L = forma(L); s = s || skaiciuok(L);
    var o = [];
    s.bazes.forEach(function (x) {
      if (x.tipas === "konsultacija" && x.detales && x.detales.mazos) o.push(tr("Bazė " + x.nr + ": " + x.detales.mazos + " dalyv. kaina mažesnė nei " + eur(MAZA_KAINA) +
        ". Lentelėje įrašomos kainos už visą pirkimo apimtį; jei dalyviai pateikė įkainius (pvz., Eur/val.), pažymėkite „Dalyviai pateikė įkainius“ ir įrašykite bendrą kiekį.",
        "Base " + x.nr + ": the price of " + x.detales.mazos + (x.detales.mazos === 1 ? " participant" : " participants") + " is below " + eur(MAZA_KAINA) +
        ". The table records prices for the full scope of the procurement; if participants gave unit prices (e.g., EUR/h), tick “Participants gave unit prices” and enter the total quantity."));
    });
    s.bazes.forEach(function (x) {
      if (x.tipas === "ikainiai" && x.ok && x.detales.nezinomos) o.push(tr("Bazė " + x.nr + " apima " + x.detales.eilutes + " iš " + pozicijos(x.detales.pozicijos, true) +
        " - įkainis nežinomas: " + pozicijos(x.detales.nezinomos) + ". Nežinomo įkainio pozicijų kaina į bazės sumą neįtraukta" + (x.itraukta && s.bazes.length > 1 ? ", o bazė įtraukta į intervalą" : "") + ".",
        "Base " + x.nr + " covers " + x.detales.eilutes + " of " + pozicijos(x.detales.pozicijos) + " - unit price unknown: " + pozicijos(x.detales.nezinomos) +
        ". The price of items with an unknown unit price is not included in the base amount" + (x.itraukta && s.bazes.length > 1 ? ", and the base is included in the range" : "") + "."));
    });
    var pagr = L.bazes.filter(function (b) { return b.id === s.pagrindine; })[0];
    if (L.pirkimas.objektas === "darbai" && pagr && pagr.analogas && !L.bazes.some(function (b) { return b.tipas === "samata"; }))
      o.push(tr("Pagrindinė bazė - kito objekto sutartis. Darbų vertę pagal projektą ar žiniaraštį galima skaičiuoti bazėje „Sąmata“ arba „Kiekiai x įkainiai“.",
        "The main base is a contract for another object. The value of works under a design or a bill of quantities can be calculated in the base “Cost estimate” or “Quantities x unit prices”."));
    var lt = laikotarpiuTekstas(L);
    if (lt) o.push(lt);
    return o;
  }

  /* Santrauka kortelės lauko kilmei (iki 300 ženklų). */
  function santrauka(L, s) {
    L = forma(L); s = s || skaiciuok(L);
    var pagr = s.bazes.filter(function (x) { return x.id === s.pagrindine; })[0], b = pagr ? L.bazes[pagr.nr - 1] : null, d = [];
    if (s.dalys.length) d.push(s.dalys.length + tr(" dal.: ", " lots: ") + s.dalys.map(function (x) { return (x.pavadinimas || tr(x.nr + " dalis", "lot " + x.nr)) + " " + (x.verte ? eur(x.verte) : "-"); }).join(", "));
    if (b && pagr.ok) { var tp = tipoPav(b.tipas); d.push(tr("bazė - ", "base - ") + tp.charAt(0).toLowerCase() + tp.slice(1) + (b.analogas ? tr(" (kito objekto)", " (another object)") : "") + " " + eur(pagr.suma) + (b.menuo ? " (" + b.menuo + ")" : "") +
      (pagr.detales.nezinomos ? " (" + pagr.detales.eilutes + tr(" iš ", " of ") + pozicijos(pagr.detales.pozicijos, true) + ")" : "")); }
    if (L.indeksas.budas === "taikyti" && pagr && pagr.indeksas.ok) d.push(tr("kainų pokytis ", "price change ") + proc(pagr.indeksas.pokytis, true));
    if (L.indeksas.budas === "netaikyti") d.push(tr("kainų pokytis netaikytas", "price change not applied"));
    if (b && b.apimtis && b.apimtisProc) d.push(tr("apimtis ", "scope ") + procSk(b.apimtisProc));
    if (L.rezervas.proc) d.push(tr("rezervas ", "reserve ") + procTekstu(L.rezervas.proc));
    if (s.pasirinkimai) d.push(tr("pasirinkimo galimybės ", "options ") + eur(s.pasirinkimai));
    if (s.apskaiciuota) d.push(tr("apskaičiuota ", "calculated ") + eur(s.apskaiciuota));
    if (L.galutine.patvirtinta && L.galutine.verte) d.push(tr("užfiksuota ", "recorded ") + eur(L.galutine.verte) + " (" + data(L.galutine.patvirtinta) + ")");
    var t = tr("Vertės pagrindimo lapas: ", "Value justification sheet: ") + d.join("; ") + ".";
    if (t.length > 300) t = t.slice(0, 297).replace(/\s+\S*$/, "") + "...";
    return t;
  }

  /* Dokumento blokai (Word priedui ir testams): { pavadinimas, blokai: [{ t: antraste|centras|p|lentele|parasai, ... }] }. Kalba - kalba() (C5). */
  function dokumentas(L, s, o) {
    L = forma(L); s = s || skaiciuok(L); o = o || {};
    var P = L.pirkimas, bl = [], O = osp(), rb = ribos(L, s), T = global.GP_TEISE, I = L.indeksas;
    var diena = o.data || siandien(), org = vykdytojoPav(P), KD = dalyviuKodai(L);
    var suPvm = function (t) { return t ? tr(" (su PVM)", " (incl. VAT)") : tr(" (be PVM)", " (excl. VAT)"); };
    var bePav = tr("be pavadinimo", "untitled"), beMen = tr("be mėnesio", "no month");
    // C3: rinkos konsultacijos dalyviai - kodais, eilutės be kodo (tuščios) praleidžiamos
    function dalyviuEilutes(b, f) {
      var k = KD[b.id] || [];
      return b.kainos.map(function (e, j) { return k[j] ? [k[j]].concat(f(e)) : null; }).filter(Boolean);
    }
    if (org) bl.push({ t: "centras", pusjuodis: true, tekstas: org });
    bl.push({ t: "antraste", tekstas: tr("NUMATOMOS PIRKIMO VERTĖS SKAIČIAVIMAS", "CALCULATION OF THE ESTIMATED PROCUREMENT VALUE") });
    if (P.pavadinimas) bl.push({ t: "centras", tekstas: P.pavadinimas });
    bl.push({ t: "centras", tekstas: diena });
    bl.push({ t: "p", pusjuodis: true, tekstas: tr("1. Pirkimas", "1. Procurement") });
    var trk = P.trukmeMen ? menTekstu(P.trukmeMen) + (P.pratesimaiMen ? tr(" (iš jų pratęsimai - " + P.pratesimaiMen + " mėn.)", " (of which extensions - " + menTekstu(P.pratesimaiMen) + ")") :
      P.pratesimaiMen === 0 ? tr(" (pratęsimų nėra)", " (no extensions)") : "") : "-";
    bl.push({ t: "lentele", plociai: [35, 65], eilutes: [
      [rolePav(P.rezimas) || tr("Pirkimo vykdytojas", "Procuring organisation"), org || "-"],
      [tr("Pirkimo numeris", "Procurement number"), P.numeris || "-"],
      [tr("Pirkimo objektas", "Procurement object"), P.pavadinimas || "-"],
      [tr("Taikomas įstatymas", "Applicable law"), rezimoPav(P.rezimas) || "-"],
      [tr("Objekto rūšis", "Type of object"), objektoPav(P.objektas) || "-"],
      [tr("BVPŽ kodas", "CPV code"), P.bvpz || "-"],
      [tr("Sutarties trukmė su pratęsimais", "Contract duration including extensions"), trk]]
      .concat(L.dalys.length ? [[tr("Pirkimo dalys", "Procurement lots"), L.dalys.map(function (d, j) { return (j + 1) + ". " + (d.pavadinimas || bePav); }).join("; ")]] : []) });
    bl.push({ t: "p", pusjuodis: true, tekstas: tr("2. Bazės (sumos be PVM)", "2. Bases (amounts excl. VAT)") });
    bl.push({ t: "lentele", plociai: [10, 27, 12, 17, 18, 16], antrastes: tr(["Nr.", "Bazė ir šaltinis", "Kainų mėnuo", "Suma be PVM", "Perskaičiavimas", "Perskaičiuota"],
      ["No", "Base and source", "Price month", "Amount excl. VAT", "Recalculation", "Recalculated"]),
      eilutes: s.bazes.map(function (x) {
        var b = L.bazes[x.nr - 1], dl = s.dalys.filter(function (y) { return y.id === b.dalis; })[0];
        return [String(x.nr) + (dl ? " (" + tr(dl.nr + " d.", "lot " + dl.nr) + (dl.bazes.length > 1 && x.id === dl.pagrindine ? tr(", pagr.", ", main") : "") + ")" : s.bazes.length > 1 && x.id === s.pagrindine ? tr(" (pagr.)", " (main)") : "") + (x.itraukta ? "" : tr(" (neįtr.)", " (excl.)")),
          bazesPav(b) + (b.analogas ? tr(" (kito objekto sutartis)", " (contract for another object)") : "") + ". " + (b.saltinis || tr("šaltinis nenurodytas", "source not stated")) + (b.apimtis && b.apimtisPriezastis ? tr(" Apimtis: ", " Scope: ") + b.apimtisPriezastis + "." : ""),
          b.menuo || "-", x.ok ? eur(x.suma) : "-", bazesEiga(L, s, x, { word: true }).join("; ") || tr("nėra", "none"),
          x.perskaiciuota != null ? eur(x.perskaiciuota) : "-"];
      }) });
    L.bazes.forEach(function (b, i) {
      var x = s.bazes[i];
      if (b.tipas === "ikainiai" && b.eilutes.length) {
        var em = b.eilutes.some(function (e) { return e.menuo; });
        bl.push({ t: "p", tekstas: tr("Bazės " + (i + 1) + " kiekiai ir įkainiai" + (b.suPvm ? " (įkainiai su PVM)" : " (be PVM)"), "Base " + (i + 1) + " quantities and unit prices" + (b.suPvm ? " (unit prices incl. VAT)" : " (excl. VAT)")) +
          (x.detales.nezinomos ? "; " + aprepties(x.detales) + tr(". Nežinomo įkainio pozicijos į sumą neįtrauktos", ". Items with an unknown unit price are not included in the amount") : "") + ":" });
        bl.push({ t: "lentele", plociai: em ? [28, 10, 14, 12, 14, 22] : [34, 12, 16, 16, 22],
          antrastes: tr(["Pozicija", "Kiekis", "Įkainis"], ["Item", "Quantity", "Unit price"]).concat(em ? [tr("Kainų mėnuo", "Price month")] : []).concat(tr(["Suma", "Įkainio šaltinis"], ["Amount", "Unit price source"])),
          eilutes: b.eilutes.map(function (e) {
            var gera = !e.nezinomas && e.kiekis > 0 && e.ikainis > 0;
            return [e.pav || "-", e.kiekis != null ? kiekisTekstu(e.kiekis) : "-", e.nezinomas ? tr("nežinomas", "unknown") : e.ikainis != null ? eur(e.ikainis) : "-"]
              .concat(em ? [e.menuo || b.menuo || "-"] : []).concat([gera ? eur(e.kiekis * e.ikainis) : "-", e.saltinis || "-"]);
          }) });
      }
      var kd = b.tipas === "konsultacija" && (KD[b.id] || []).some(Boolean);
      if (kd && b.ikainiai) {
        var kiek = b.kiekis ? kiekisTekstu(b.kiekis) + (b.vienetas ? " " + b.vienetas : "") : "-", kp = b.kiekioPagrindimas ? " (" + b.kiekioPagrindimas.replace(/\.$/, "") + ")" : "";
        bl.push({ t: "p", tekstas: tr("Bazės " + (i + 1) + " rinkos konsultacijos įkainiai" + suPvm(b.suPvm) + "; bendras kiekis " + kiek + kp + "; kaina - įkainis x kiekis, naudojama mediana " + (x.ok ? eur(x.pradine) : "-") + " (dalyviai nurodyti kodais):",
          "Base " + (i + 1) + " market consultation unit prices" + suPvm(b.suPvm) + "; total quantity " + kiek + kp + "; price - unit price x quantity, the median " + (x.ok ? eur(x.pradine) : "-") + " is used (participants are shown by codes):") });
        bl.push({ t: "lentele", plociai: [46, 27, 27], antrastes: tr(["Dalyvis", "Įkainis", "Kaina už visą kiekį"], ["Participant", "Unit price", "Price for the total quantity"]), eilutes: dalyviuEilutes(b, function (e) {
          return [e.ikainis > 0 ? ikainisTekstu(e.ikainis, b.vienetas) : "-", e.ikainis > 0 && b.kiekis > 0 ? eur(e.ikainis * b.kiekis) : "-"]; }) });
      } else if (kd) {
        bl.push({ t: "p", tekstas: tr("Bazės " + (i + 1) + " rinkos konsultacijos kainos už visą apimtį" + suPvm(b.suPvm) + "; naudojama mediana " + (x.ok ? eur(x.pradine) : "-") + " (dalyviai nurodyti kodais):",
          "Base " + (i + 1) + " market consultation prices for the full scope" + suPvm(b.suPvm) + "; the median " + (x.ok ? eur(x.pradine) : "-") + " is used (participants are shown by codes):") });
        bl.push({ t: "lentele", plociai: [60, 40], antrastes: tr(["Dalyvis", "Kaina"], ["Participant", "Price"]), eilutes: dalyviuEilutes(b, function (e) { return [e.kaina > 0 ? eur(e.kaina) : "-"]; }) });
      }
      if (x.ok && x.pvm) bl.push({ t: "p", tekstas: tr("Bazė " + (i + 1) + ": suma su PVM " + eur(x.pradine) + " perskaičiuota be PVM pagal standartinį " + Math.round(pvm() * 100) + " % tarifą - " + eur(x.suma) + ".",
        "Base " + (i + 1) + ": the amount incl. VAT of " + eur(x.pradine) + " is converted to excl. VAT at the standard " + Math.round(pvm() * 100) + "% rate - " + eur(x.suma) + ".") });
      if (x.lubos) bl.push({ t: "p", tekstas: tr("Bazė ", "Base ") + (i + 1) + ": " + lubuTekstas(x.lubos) + (b.lubosSuPvm ? tr(" (įrašyta su PVM ", " (entered incl. VAT: ") + eur(b.lubos) + ")" : "") + "." });
    });
    bl.push({ t: "p", pusjuodis: true, tekstas: tr("3. Kainų pokytis", "3. Price change") });
    if (I.budas === "netaikyti") bl.push({ t: "p", tekstas: tr("Kainų pokytis netaikytas. Priežastis: ", "The price change is not applied. Reason: ") + (I.priezastis || "-") + "." });
    else if (I.budas === "taikyti") {
      bl.push({ t: "lentele", plociai: [34, 10, 32, 24], antrastes: tr(["Rodiklis", "Svoris", "Reikšmės ir šaltinis", "Pokytis"], ["Indicator", "Weight", "Values and source", "Change"]),
        eilutes: I.dedamosios.map(function (d) {
          var sal;
          if (d.rodiklis === "ranka") sal = (d.saltinis || "-") + (d.iki ? tr("; iki ", "; up to ") + d.iki : "");
          else {
            var ms = baziuMenesiai(L.bazes).map(function (m) { return serijosMenuo(d.rodiklis, m); }).filter(function (m, j, a) { return m && a.indexOf(m) === j; }).sort();
            sal = ms.map(function (m) { return m + ": " + (d.reiksmes[m] ? idx(d.reiksmes[m]) : m >= d.paskutinis ? tr("naujesnis už paskutinį gautą", "later than the latest retrieved") : "-"); }).join("; ") +
              (d.paskutinis ? "; " + d.paskutinis + tr(" (paskutinis", " (latest") + (I.iki ? tr(" iki ", " up to ") + I.iki : tr(" paskelbtas", " published")) + "): " + (d.reiksmes[d.paskutinis] ? idx(d.reiksmes[d.paskutinis]) : "-") : "") +
              ". " + (O ? O.SALTINIS[KALBA] : tr("Lietuvos duomenų portalas", "Lithuanian Data Portal")) + (d.gauta ? tr(", gauta ", ", retrieved ") + data(d.gauta) : "");
          }
          var pk = s.bazes.map(function (x) {
            function vienas(dl, pav) {
              var y = dl.filter(function (z) { return z.rodiklis === d.rodiklis; })[0];
              var per = y && y.nuo != null ? " (" + (y.nuo || beMen) + " - " + (y.iki || "?") + ")" : "";
              return pav + per + ": " + (y && y.pokytis != null ? proc(y.pokytis, true) : "-");
            }
            // eilutės su kitais kainų mėnesiais (B7) - kiekvienai grupei
            if (x.indeksas.grupes) return x.indeksas.grupes.map(function (g) { return vienas(g.dalys, tr("bazė " + x.nr + ", eilutės ", "base " + x.nr + ", lines ") + (g.menuo || beMen)); }).join("; ");
            return vienas(x.indeksas.dalys, tr("bazė ", "base ") + x.nr);
          }).join("; ");
          return [rodiklioPav(d.rodiklis), d.svoris != null ? procTekstu(d.svoris) : "-" + tr(" %", "%"), sal, pk];
        }) });
      bl.push({ t: "p", tekstas: (I.iki ? tr("Pokytis skaičiuotas nuo bazės kainų mėnesio iki paskutinio rodiklio mėnesio, paskelbto iki " + I.iki + ".", "The change is calculated from the price month of the base to the latest month of the indicator published by " + I.iki + ".") :
        tr("Pokytis skaičiuotas nuo bazės kainų mėnesio iki paskutinio paskelbto kiekvieno rodiklio mėnesio.", "The change is calculated from the price month of the base to the latest published month of each indicator.")) +
        tr(" Kiekvieno rodiklio laikotarpis nurodytas lentelėje; vėlesnis kainų pokytis neprognozuojamas.", " The period of each indicator is shown in the table; later price changes are not forecast.") });
      var lt = laikotarpiuTekstas(L);
      if (lt) bl.push({ t: "p", tekstas: lt });
    } else bl.push({ t: "p", tekstas: tr("Nenuspręsta.", "Not decided.") });
    bl.push({ t: "p", pusjuodis: true, tekstas: tr("4. Rezervas ir pasirinkimo galimybės", "4. Reserve and options") });
    bl.push({ t: "p", tekstas: tr("Rezervas: ", "Reserve: ") + (L.rezervas.proc != null ? procTekstu(L.rezervas.proc) : "-") + (s.rezervas ? " (" + eur(s.rezervas) + ")" : "") +
      (L.rezervas.priezastis ? " - " + L.rezervas.priezastis : "") + "." });
    if (L.pasirinkimai.length && L.dalys.length) bl.push({ t: "lentele", plociai: [60, 12, 28], antrastes: tr(["Pasirinkimo galimybė", "Dalis", "Suma be PVM"], ["Option", "Lot", "Amount excl. VAT"]),
      eilutes: L.pasirinkimai.map(function (p) { var dl = s.dalys.filter(function (y) { return y.id === p.dalis; })[0]; return [p.apibudinimas || "-", dl ? String(dl.nr) : "-", p.suma ? eur(p.suma) : "-"]; }) });
    else if (L.pasirinkimai.length) bl.push({ t: "lentele", plociai: [70, 30], antrastes: tr(["Pasirinkimo galimybė", "Suma be PVM"], ["Option", "Amount excl. VAT"]),
      eilutes: L.pasirinkimai.map(function (p) { return [p.apibudinimas || "-", p.suma ? eur(p.suma) : "-"]; }) });
    else bl.push({ t: "p", tekstas: tr("Pasirinkimo galimybių nėra.", "There are no options.") });
    bl.push({ t: "p", pusjuodis: true, tekstas: tr("5. Rezultatas", "5. Result") });
    var pagr = s.bazes.filter(function (x) { return x.id === s.pagrindine; })[0], rez = [], uzf = !!(L.galutine.patvirtinta && L.galutine.verte), neuzf = tr("neužfiksuota", "not recorded");
    if (s.dalys.length) {
      bl.push({ t: "lentele", plociai: [24, 17, 13, 14, 16, 16], antrastes: tr(["Dalis", "Pagrindinė bazė (perskaičiuota)", "Rezervas", "Pasirinkimo galimybės", "Apskaičiuota vertė", "Numatoma vertė"],
        ["Lot", "Main base (recalculated)", "Reserve", "Options", "Calculated value", "Estimated value"]),
        eilutes: s.dalys.map(function (x) {
          var pb = s.bazes.filter(function (y) { return y.id === x.pagrindine; })[0];
          return [x.nr + ". " + (x.pavadinimas || bePav), x.taskas != null ? (pb && x.bazes.length > 1 ? tr("bazė ", "base ") + pb.nr + ": " : "") + eur(x.taskas) : "-",
            x.rezervas != null ? eur(x.rezervas) : "-", eur(x.pasirinkimai), x.apskaiciuota ? eur(x.apskaiciuota) : "-", uzf && L.galutine.dalys[x.id] ? eur(L.galutine.dalys[x.id]) : neuzf];
        }) });
      rez.push([tr("Visų dalių pagrindinės bazės (perskaičiuotos)", "Main bases of all lots (recalculated)"), s.taskas != null ? eur(s.taskas) : "-"]);
    } else {
      if (s.intervalas && s.intervalas.n > 1) rez.push([tr("Perskaičiuotų bazių intervalas", "Range of recalculated bases"), eur(s.intervalas.min) + " - " + eur(s.intervalas.max) + " (" + s.intervalas.n + tr(" baz.)", " bases)")]);
      rez.push([s.bazes.length > 1 ? tr("Pagrindinė bazė (perskaičiuota)", "Main base (recalculated)") : tr("Perskaičiuota bazė", "Recalculated base"), pagr ? (s.bazes.length > 1 ? tr("bazė ", "base ") + pagr.nr + ": " : "") + eur(s.taskas) : "-"]);
    }
    rez.push([tr("Rezervas", "Reserve"), s.rezervas != null ? eur(s.rezervas) : "-"], [tr("Pasirinkimo galimybės", "Options"), eur(s.pasirinkimai)],
      [s.dalys.length ? tr("Apskaičiuota visų dalių vertė", "Calculated value of all lots") : tr("Apskaičiuota vertė", "Calculated value"), s.apskaiciuota ? eur(s.apskaiciuota) : "-"],
      [s.dalys.length ? tr("Numatoma pirkimo vertė be PVM (visų dalių)", "Estimated procurement value excl. VAT (all lots)") : tr("Numatoma pirkimo vertė be PVM", "Estimated procurement value excl. VAT"),
        uzf ? eur(L.galutine.verte) + tr(" (užfiksuota ", " (recorded ") + data(L.galutine.patvirtinta) + ")" : neuzf]);
    bl.push({ t: "lentele", plociai: [55, 45], paskutinePusjuode: true, eilutes: rez });
    var dsk = uzf ? s.dalys.filter(function (x) { return x.apskaiciuota && L.galutine.dalys[x.id] && Math.abs(L.galutine.dalys[x.id] - x.apskaiciuota) >= 0.01; }) : [];
    if (uzf && s.apskaiciuota && (Math.abs(L.galutine.verte - s.apskaiciuota) >= 0.01 || dsk.length))
      bl.push({ t: "p", tekstas: tr("Numatoma vertė nuo apskaičiuotos skiriasi ", "The estimated value differs from the calculated value by ") + eur(L.galutine.verte - s.apskaiciuota).replace(/^(?!-)/, "+") + " (" + proc(L.galutine.verte / s.apskaiciuota - 1, true) + ")" +
        (dsk.length ? tr("; dalys: ", "; lots: ") + dsk.map(function (x) { return x.nr + " - " + proc(L.galutine.dalys[x.id] / x.apskaiciuota - 1, true); }).join(", ") : "") +
        (L.galutine.priezastis ? tr(". Priežastis: ", ". Reason: ") + L.galutine.priezastis.replace(/\.$/, "") : "") + "." });
    pastabos(L, s).filter(function (x) { return x !== laikotarpiuTekstas(L); }).forEach(function (x) { bl.push({ t: "p", tekstas: x }); });
    bl.push({ t: "p", pusjuodis: true, tekstas: tr("6. Pirkimo rūšis pagal vertę", "6. Type of procurement by value") });
    ribuTekstai(L, rb).forEach(function (x) { bl.push({ t: "p", tekstas: x }); });
    var mt = metodikosTaikymas();
    if (mt) bl.push({ t: "p", tekstas: mt });
    var nuor = "", vvm = null;
    try { nuor = T && P.rezimas ? T.cit("verte", P.rezimas, KALBA, { pilnas: true }) : ""; } catch (e) { nuor = ""; }
    try { vvm = T && T.aktas ? T.aktas("VVM") : null; } catch (e) { vvm = null; }
    // angliškai - metodikos pavadinimas modulio tekstu ir GP_TEISE patvirtintaEn (kaip PP-qual angliškame priede)
    if (nuor && vvm) nuor += en() ? (vvm.patvirtintaEn ? " and the Methodology for Calculating the Estimated Value of Public Procurement and Procurement (" + vvm.patvirtintaEn + ")" : "")
      : " ir " + vvm.pavadinimas + " (" + vvm.patvirtinta + ")";
    bl.push({ t: "p", tekstas: tr("Sumos - eurais be PVM.", "Amounts are in euros excluding VAT.") + (nuor ? tr(" Numatomos pirkimo vertės skaičiavimo taisyklės - ", " Rules for calculating the estimated procurement value - ") + nuor.replace(/\.?$/, ".") : "") +
      tr(" Skaičiuota G-Procure prototipu be dirbtinio intelekto; bazes, svorius, rezervą ir vertę pasirinko ir užfiksavo rengėjas.",
        " Calculated with a G-Procure prototype without artificial intelligence; the bases, weights, reserve and value were chosen and recorded by the preparer.") });
    bl.push({ t: "parasai", kaire: tr("Parengė:\n(pareigos, vardas, pavardė, parašas)", "Prepared by:\n(position, name, surname, signature)"), desine: tr("Data:", "Date:") });
    return { pavadinimas: tr("Numatomos pirkimo vertės skaičiavimas", "Calculation of the estimated procurement value") + (P.pavadinimas ? " - " + P.pavadinimas : ""), blokai: bl };
  }

  /* Kaip lapas taiko Vertės skaičiavimo metodikos punktus - visos sumos, duomenys, skaičiavimo būdas, fiksavimas (2026-12-10, naudotojo „Vertės pagrindimo likučiai“): Word priedo 6 skyriui.
     Punktų numeriai - tik GP_TEISE (cit); bent vieno nėra registre - sakinys nerašomas visai (ne dalinis). */
  function metodikosTaikymas() {
    var T = global.GP_TEISE, c = {};
    try { ["vvm_visos_sumos", "vvm_duomenys", "vvm_skaiciavimo_budas", "vvm_uzfiksuoti"].forEach(function (r) { c[r] = " (" + T.cit(r, null, KALBA) + ")"; }); }
    catch (e) { return ""; }
    return tr("Taikytos metodikos nuostatos: į vertę įtraukiamos visos mokėtinos sumos be PVM, įskaitant pasirinkimo galimybes" + c.vvm_visos_sumos +
      "; bazės nustatomos remiantis ankstesnėmis sutartimis ir faktinėmis išlaidomis, rinkos konsultacija, kiekiais ir įkainiais ar sąmata" + c.vvm_duomenys +
      "; pirkimo rūšis patikrinta su rezervu, pasirinkimo galimybėmis ir bazių intervalu ir be jų" + c.vvm_skaiciavimo_budas +
      "; vertė patikslinama ir užfiksuojama prieš pirkimo procedūros pradžią" + c.vvm_uzfiksuoti + ".",
      "Provisions of the Methodology applied: the value includes all amounts payable excluding VAT, including options" + c.vvm_visos_sumos +
      "; the bases are set on the basis of previous contracts and actual expenditure, a market consultation, quantities and unit prices or a cost estimate" + c.vvm_duomenys +
      "; the type of procurement was checked with and without the reserve, the options and the range of bases" + c.vvm_skaiciavimo_budas +
      "; the value is refined and recorded before the procurement procedure starts" + c.vvm_uzfiksuoti + ".");
  }

  /* C3 (lapo bandymas): Word priede rinkos konsultacijos dalyviai - kodais (GP_UZKODAVIMAS.kodas: „Dalyvis A“, „Dalyvis B“...), pavadinimai lieka
     tik lape šioje naršyklėje. Tas pats pavadinimas visose bazėse - tas pats kodas (raidžių dydis, kabutės ir tarpai nesvarbūs); eilutė be
     pavadinimo ir be kainos (įkainių režime - be įkainio) kodo negauna ir į Word nepatenka. -> { <bazės id>: [kodas arba "" kiekvienai eilutei] } */
  function dalyviuKodai(L) {
    L = forma(L);
    var U = global.GP_UZKODAVIMAS, M = {}, n = 0, o = {};
    L.bazes.forEach(function (b) {
      if (b.tipas !== "konsultacija") return;
      o[b.id] = b.kainos.map(function (e, j) {
        var v = String(e.dalyvis || "").toLowerCase().replace(/[„“”"'«»]/g, "").replace(/\s+/g, " ").trim();
        if (!v && !(b.ikainiai ? e.ikainis > 0 : e.kaina > 0)) return "";
        var r = v ? "v:" + v : "e:" + b.id + ":" + j;
        if (!(r in M)) { M[r] = U && U.kodas ? U.kodas(n, tr("Dalyvis ", "Participant ")) : tr("Dalyvis ", "Participant ") + (n + 1); n++; }
        return M[r];
      });
    });
    return o;
  }

  /* Ribų patikros sakiniai (lapui ir Word priedui). */
  function ribuTekstaiLt(L, rb) {
    var o = [];
    if (rb.misrus) return ["Mišriam pirkimui rūšis pagal vertę šiame lape nenustatoma - ją lemia pagrindinė pirkimo dalis (žr. pirkimų plano „Ribos ir grupės“)."];
    if (!rb.kodas) return ["Pirkimo rūšis nenustatyta - trūksta duomenų (" + (rb.truksta || []).map(function (x) {
      return { verte: "vertės", rezimas: "taikomo įstatymo", objektas: "objekto rūšies", taisykles: "taisyklių failo" }[x] || x; }).join(", ") + ")."];
    var TE = global.GP_TEISE, rz = L.pirkimas.rezimas, D = rb.dalys, I = D && D.isimtys;
    function cit(r) { try { return TE ? " (" + TE.cit(r, rz) + ")" : ""; } catch (e) { return ""; } }
    // „2 dalies“ / „2 ir 3 dalių“ (kilm.), „2 dalis“ / „2 ir 3 dalys“ (vard.)
    function nrs(a, vard) { return (a.length === 1 ? a[0] : a.slice(0, -1).join(", ") + " ir " + a[a.length - 1]) + (a.length === 1 ? (vard ? " dalis" : " dalies") : (vard ? " dalys" : " dalių")); }
    o.push("Pagal " + (D ? "visų " + D.sarasas.length + " dalių " : "") + "vertę " + eur(rb.verte) + " - " + rb.pav + " (mažos vertės pirkimo riba " + eur(rb.ribos.maza) + ", tarptautinio - " + eur(rb.ribos.tarptautine) + ").");
    if (D) {
      o.push("Perkant dalimis, į vertę įskaičiuojamos visos dalys, o taikomos nuostatos parenkamos pagal visų dalių vertę" + cit("verte_dalims") + ". Dalių vertės: " +
        D.sarasas.map(function (x) { return x.nr + ". " + (x.pavadinimas || "be pavadinimo") + " - " + (x.verte > 0 ? eur(x.verte) : "neapskaičiuota"); }).join("; ") + ".");
      if (I && I.mazos.nr.length) o.push("Mažos vertės pirkimo tvarka galima atskiroms dalims, kurių bendra vertė mažesnė už mažos vertės pirkimo ribą" + cit("dalys_mazos_vertes") + ": " +
        nrs(I.mazos.nr) + " vertė " + (I.mazos.nr.length > 1 ? "kartu " : "") + eur(I.mazos.suma) + " - " + (I.mazos.mazesne ? "mažesnė už " : "ne mažesnė už ") + eur(I.maza) + ".");
      if (I && I.supaprastintos) o.push("Supaprastinto pirkimo tvarka galima atskiroms dalims, kurių kiekviena mažesnė nei " + eur(I.riba) + cit("dalys_supaprastintai") +
        ", jei šių ir mažos vertės tvarka perkamų dalių bendra vertė ne didesnė kaip " + I.proc + " % visų dalių vertės" + cit("dalys_isimtys_kartu") + " - " + eur(I.supaprastintos.leistina) + ". " +
        (I.supaprastintos.nr.length ? (I.supaprastintos.nr.length > 1 ? "Mažesnės" : "Mažesnė") + " nei " + eur(I.riba) + ": " + nrs(I.supaprastintos.nr, true) +
          (I.supaprastintos.nr.length > 1 ? ", kartu " : ", ") + eur(I.supaprastintos.suma) + " (" + proc(I.supaprastintos.dalis) + " visų dalių vertės) - " + (I.supaprastintos.telpa ? "neviršija " : "viršija ") + I.proc + " %."
          : "Nė viena dalis nėra mažesnė nei " + eur(I.riba) + "."));
    }
    if (rb.cva) o.push("Rūšis priklauso nuo to, ar pirkimo vykdytojas yra centrinės valdžios institucijų sąraše.");
    if (rb.galiojimas && !rb.galiojimas.galioja) o.push("ES tarptautinio pirkimo vertės ribos šiame lape taikomos nuo " + rb.galiojimas.nuo + " iki " + rb.galiojimas.iki +
      ", o skaičiavimo diena - " + rb.galiojimas.data + ": pirkimo rūšį patikrinkite pagal tuo metu taikomas ribas.");
    rb.arti.forEach(function (a) {
      o.push(a.skirtumas ? "Vertė " + proc(Math.abs(a.skirtumas)) + " " + (a.skirtumas < 0 ? "mažesnė" : "didesnė") + " už " + a.pav + "ą (" + eur(a.riba) + ")."
        : "Vertė lygi " + a.pav + "ai (" + eur(a.riba) + ").");
    });
    rb.lemia.forEach(function (x) { o.push("Rūšį lemia prielaida: " + x.tekstas + "."); });
    (rb.luzis || []).forEach(function (x) {
      // „Eur/val.“ - vienetas su tašku: sakinio taškas nekartojamas
      var it = function (v) { return ikainisTekstu(v, x.vienetas); }, d = x.dalyviai, sak = function (t) { return /\.$/.test(t) ? t : t + "."; };
      o.push(sak("Įkainis" + (x.suPvm ? " su PVM" : "") + ", nuo kurio pasiekiama riba (" + (x.dalis ? x.dalis + " dalies bazė " : "bazė ") + x.baze + ", kiti dydžiai nekeičiami): " +
        x.ribos.map(function (q) { return q.pav.replace(/ riba$/, "") + " (" + eur(q.riba) + ") - " + it(q.ikainis); }).join(", ")) + " " + sak("Dabar - " +
        (x.tipas === "konsultacija" ? (d.length > 1 ? "dalyvių įkainių mediana " : "vienintelio dalyvio įkainis ") : x.pozicija ? "pozicijos „" + x.pozicija + "“ įkainis " : "įkainis ") + it(x.ikainis) +
        (d && d.length > 1 ? "; dalyvių įkainiai nuo " + it(Math.min.apply(null, d)) + " iki " + it(Math.max.apply(null, d)) + ", " + x.ribos.map(function (q) {
          return (q.virs ? "ne mažesnis kaip " : "mažesnis nei ") + it(q.ikainis) + " - " + q.dalyviu + " iš " + d.length; }).join(", ") : "")));
    });
    if (rb.ankstesne) o.push("Lyginant su ankstesne sutartimi (bazė " + rb.ankstesne.nr + ", vertė " + eur(rb.ankstesne.verte) + " be PVM - pagal dabartines ribas " + rb.ankstesne.pav + "): pirkimo rūšis " +
      (rb.ankstesne.keiciasi ? "keičiasi." : "nesikeičia."));
    var P = L.pirkimas, bv = String(P.bvpz || "").replace(/\D/g, "").slice(0, 3);
    if (bv && P.objektas !== "darbai") o.push("Jei tais pačiais metais perkama ir kitų to paties tipo prekių ar paslaugų (BVPŽ " + bv + "...), rūšį lemia jų bendra vertė - patikrinkite pirkimų plano skirtuke „Ribos ir grupės“.");
    if (P.objektas === "darbai") o.push("Darbų atveju rūšį lemia visų to paties objekto darbų vertė - patikrinkite pirkimų plano skirtuke „Ribos ir grupės“.");
    return o;
  }

  /* Ribų patikros sakiniai angliškai (C5) - tie patys faktai kaip ribuTekstaiLt */
  var RIBA_EN = { maza: "low-value threshold", tarptautine: "international threshold" };
  function ribuTekstaiEn(L, rb) {
    var o = [], RG = "the “Thresholds and groups” tab of the procurement plan";
    if (rb.misrus) return ["For a mixed procurement the type by value is not set on this sheet - it depends on the main part of the procurement (see " + RG + ")."];
    if (!rb.kodas) return ["The type of procurement is not determined - data missing (" + (rb.truksta || []).map(function (x) {
      return { verte: "value", rezimas: "applicable law", objektas: "type of object", taisykles: "rules file" }[x] || x; }).join(", ") + ")."];
    var TE = global.GP_TEISE, rz = L.pirkimas.rezimas, D = rb.dalys, I = D && D.isimtys;
    // angliškai - pilnas įstatymo pavadinimas, ne santrumpa (naudotojo sprendimas 2026-11-13 dėl angliškų priedų)
    function cit(r) { try { return TE ? " (" + TE.cit(r, rz, "en", { pilnas: true }) + ")" : ""; } catch (e) { return ""; } }
    function nrs(a) { return (a.length === 1 ? "lot " + a[0] : "lots " + a.slice(0, -1).join(", ") + " and " + a[a.length - 1]); }
    o.push("Based on the value" + (D ? " of all " + D.sarasas.length + " lots" : "") + " of " + eur(rb.verte) + " - " + rb.pav + " (low-value threshold " + eur(rb.ribos.maza) + ", international threshold " + eur(rb.ribos.tarptautine) + ").");
    if (D) {
      o.push("When purchasing in lots, all lots are included in the value and the applicable rules follow the value of all lots" + cit("verte_dalims") + ". Values of the lots: " +
        D.sarasas.map(function (x) { return x.nr + ". " + (x.pavadinimas || "untitled") + " - " + (x.verte > 0 ? eur(x.verte) : "not calculated"); }).join("; ") + ".");
      if (I && I.mazos.nr.length) o.push("The low-value procedure may be used for individual lots whose combined value is below the low-value threshold" + cit("dalys_mazos_vertes") + ": " +
        (I.mazos.nr.length > 1 ? "the combined value of " : "the value of ") + nrs(I.mazos.nr) + " is " + eur(I.mazos.suma) + " - " + (I.mazos.mazesne ? "below " : "not below ") + eur(I.maza) + ".");
      if (I && I.supaprastintos) o.push("The simplified procedure may be used for individual lots each below " + eur(I.riba) + cit("dalys_supaprastintai") +
        ", if the combined value of these lots and the lots purchased by the low-value procedure is no more than " + I.proc + "% of the value of all lots" + cit("dalys_isimtys_kartu") + " - " + eur(I.supaprastintos.leistina) + ". " +
        (I.supaprastintos.nr.length ? "Below " + eur(I.riba) + ": " + nrs(I.supaprastintos.nr) + (I.supaprastintos.nr.length > 1 ? ", combined " : ", ") + eur(I.supaprastintos.suma) + " (" + proc(I.supaprastintos.dalis) + " of the value of all lots) - " + (I.supaprastintos.telpa ? "does not exceed " : "exceeds ") + I.proc + "%."
          : "No lot is below " + eur(I.riba) + "."));
    }
    if (rb.cva) o.push("The type depends on whether the procuring organisation is on the list of central government authorities.");
    if (rb.galiojimas && !rb.galiojimas.galioja) o.push("The EU international procurement thresholds on this sheet apply from " + rb.galiojimas.nuo + " to " + rb.galiojimas.iki +
      ", while the calculation date is " + rb.galiojimas.data + ": check the type of procurement against the thresholds applicable at that time.");
    rb.arti.forEach(function (a) {
      var rp = RIBA_EN[a.kodas] || a.pav;
      o.push(a.skirtumas ? "The value is " + proc(Math.abs(a.skirtumas)) + (a.skirtumas < 0 ? " below" : " above") + " the " + rp + " (" + eur(a.riba) + ")."
        : "The value equals the " + rp + " (" + eur(a.riba) + ").");
    });
    rb.lemia.forEach(function (x) { o.push("The type is determined by an assumption: " + x.tekstas + "."); });
    (rb.luzis || []).forEach(function (x) {
      var it = function (v) { return ikainisTekstu(v, x.vienetas); }, d = x.dalyviai, sak = function (t) { return /\.$/.test(t) ? t : t + "."; };
      o.push(sak("Unit price" + (x.suPvm ? " incl. VAT" : "") + " at which the threshold is reached (" + (x.dalis ? "base " + x.baze + " of lot " + x.dalis : "base " + x.baze) + ", other values unchanged): " +
        x.ribos.map(function (q) { return (RIBA_EN[q.kodas] || q.pav) + " (" + eur(q.riba) + ") - " + it(q.ikainis); }).join(", ")) + " " + sak("Currently - " +
        (x.tipas === "konsultacija" ? (d.length > 1 ? "the median unit price of the participants " : "the unit price of the only participant ") : x.pozicija ? "the unit price of item “" + x.pozicija + "” " : "the unit price ") + it(x.ikainis) +
        (d && d.length > 1 ? "; participants' unit prices from " + it(Math.min.apply(null, d)) + " to " + it(Math.max.apply(null, d)) + ", " + x.ribos.map(function (q) {
          return (q.virs ? "not less than " : "less than ") + it(q.ikainis) + " - " + q.dalyviu + " of " + d.length; }).join(", ") : "")));
    });
    if (rb.ankstesne) o.push("Compared with the previous contract (base " + rb.ankstesne.nr + ", value " + eur(rb.ankstesne.verte) + " excl. VAT - " + rb.ankstesne.pav + " under the current thresholds): the type of procurement " +
      (rb.ankstesne.keiciasi ? "changes." : "does not change."));
    var P = L.pirkimas, bv = String(P.bvpz || "").replace(/\D/g, "").slice(0, 3);
    if (bv && P.objektas !== "darbai") o.push("If other supplies or services of the same type (CPV " + bv + "...) are purchased in the same year, the type depends on their combined value - check " + RG + ".");
    if (P.objektas === "darbai") o.push("For works, the type depends on the value of all works for the same object - check " + RG + ".");
    return o;
  }
  /* Ribų patikros sakiniai (lapui ir Word priedui) - pagal kalbą */
  function ribuTekstai(L, rb) { return en() ? ribuTekstaiEn(L, rb) : ribuTekstaiLt(L, rb); }

  /* Ką pirkimo rūšis reiškia praktiškai (lapui, „?“ prie ribų): trumpiausias atviro konkurso pasiūlymų terminas (GP_TAISYKLES.TERMINAI,
     perskaityta e-tar) ir planavimo trukmė pagal standartines trukmes (GP_TRUKMES - vidaus planavimo įvertis, ne teisės akto terminas).
     Lapo bandymas: iniciatoriui rūšies pavadinimas nieko nesakė. -> [sakiniai] */
  /* Skaičius su „diena“ tinkamu linksniu: 1, 21 diena; 2-9, 22-29 dienos; 10-20, 30 dienų (gyvai buvo „12 dienos“) */
  function dienuTekstu(n) {
    if (en()) return n + (n === 1 ? " day" : " days");
    var d = n % 100, v = n % 10; return n + " " + (v === 1 && d !== 11 ? "diena" : v >= 2 && v <= 9 && (d < 10 || d >= 20) ? "dienos" : "dienų");
  }
  function rusiesPrasme(rb, rezimas, diena) {
    if (!rb || !rb.kodas) return [];
    var T = global.GP_TAISYKLES, TR = global.GP_TRUKMES, M = global.GP_METHODS, o = [];
    var budas = rb.kodas === "tarptautinis" ? "T-AK" : rb.kodas === "supaprastintas" ? "S-AK" : "MV-SAB";
    if (rb.kodas === "mazos_vertes") o.push(tr("Mažos vertės pirkimo terminų įstatymas nenustato - pirkimas vykdomas pagal organizacijos mažos vertės pirkimų tvarkos aprašą.",
      "The law sets no time limits for low-value procurement - it follows the organisation's rules for low-value procurement."));
    else {
      var tl = T && T.TERMINAI && T.TERMINAI.atviras && T.TERMINAI.atviras[rezimas], r = rb.kodas === "tarptautinis" ? "T" : "S";
      if (tl) o.push(tr("Trumpiausias pasiūlymų terminas atvirame konkurse - " + dienuTekstu(tl.bazinis[r]) + " nuo skelbimo (" + dienuTekstu(tl.el[r]) + ", jei skelbime nurodytos elektroninės priemonės).",
        "The minimum time limit for tenders in an open procedure is " + dienuTekstu(tl.bazinis[r]) + " from the notice (" + dienuTekstu(tl.el[r]) + " if the notice states that electronic means are used)."));
    }
    var v = TR && TR.numatyta ? TR.numatyta(diena || siandien()) : null, tk = v && v.trukmes[budas];
    var pav = M && M.label ? M.label(budas, en() ? { kalba: "en" } : rb.kodas === "mazos_vertes" ? { forma: "trumpas" } : null) : "";
    if (tk && pav) o.push(en() ? "Planning estimate based on the standard " + v.metai + " procurement durations: “" + pav + "” takes about " + tk.total +
      " working days (preparation - " + tk.prep + ", procedure up to the contract - " + tk.exec + "). This is not a statutory time limit." :
      "Planavimo įvertis pagal standartines " + v.metai + " m. pirkimų trukmes: " + pav.charAt(0).toLowerCase() + pav.slice(1) + " - apie " + tk.total +
      " darbo d. (pasirengimas - " + tk.prep + ", procedūra iki sutarties - " + tk.exec + "). Tai ne teisės akto terminas.");
    return o;
  }

  /* ---------------------------------------------------------------- saugykla */
  function sandara(v) {
    if (!v || typeof v !== "object" || Array.isArray(v)) return "įraše nėra lapų";
    if (typeof v.schema !== "number") return "nenurodyta įrašo formato versija";
    if (!v.lapai || typeof v.lapai !== "object" || Array.isArray(v.lapai)) return "įraše nėra lapų";
    return true;
  }
  /* -> { busena: yra | nera | sugadinta | neprieinama, lapai: { id: L }, r }. 1 schemos lapai perkeliami forma() viduje. */
  function skaityk(o) {
    o = o || {};
    var S = global.GP_SAUGYKLA;
    if (!S) return { busena: "neprieinama", lapai: {}, r: { busena: "neprieinama", kodas: "neprieinama", klaida: "shared/saugykla.js neprijungtas" } };
    var r = S.skaityk(RAKTAS, { saugykla: o.saugykla, tikrink: sandara });
    if (r.busena !== "yra") return { busena: r.busena, lapai: {}, r: r };
    var lapai = {};
    Object.keys(r.reiksme.lapai).slice(0, 500).forEach(function (id) { lapai[id] = forma(r.reiksme.lapai[id]); });
    return { busena: "yra", lapai: lapai, r: r };
  }
  /* Įrašo vieną lapą (kitus palieka - jie turi savo schemos žymą ir perkeliami skaitant). Neperskaitoma saugykla neperrašoma. -> { ok } | { ok: false, r } */
  function irasyk(id, L, o) {
    o = o || {};
    var S = global.GP_SAUGYKLA;
    if (!S) return { ok: false, r: { ok: false, kodas: "neprieinama", klaida: "shared/saugykla.js neprijungtas" } };
    var r = S.skaityk(RAKTAS, { saugykla: o.saugykla, tikrink: sandara });
    if (r.busena === "sugadinta" || r.busena === "neprieinama") return { ok: false, r: r };
    var v = r.busena === "yra" ? r.reiksme : { schema: SCHEMA, lapai: {} };
    var n = forma(L);
    n.atnaujinta = new Date().toISOString();
    v.lapai[id || BE_KORTELES] = n;
    var w = S.rasyk(RAKTAS, { schema: Math.max(SCHEMA, v.schema || 0), lapai: v.lapai }, { saugykla: o.saugykla });
    return w.ok ? { ok: true, lapas: n } : { ok: false, r: w };
  }

  /* Ištrina vieną lapą (priskirtą kortelei ar žmogaus ištrintą lapą be kortelės). Neperskaitoma saugykla neperrašoma. -> { ok } | { ok: false, r } */
  function salink(id, o) {
    o = o || {};
    var S = global.GP_SAUGYKLA;
    if (!S) return { ok: false, r: { ok: false, kodas: "neprieinama", klaida: "shared/saugykla.js neprijungtas" } };
    var r = S.skaityk(RAKTAS, { saugykla: o.saugykla, tikrink: sandara });
    if (r.busena === "nera") return { ok: true };
    if (r.busena !== "yra") return { ok: false, r: r };
    var v = r.reiksme;
    if (!Object.prototype.hasOwnProperty.call(v.lapai, id)) return { ok: true };
    delete v.lapai[id];
    var w = S.rasyk(RAKTAS, { schema: Math.max(SCHEMA, v.schema || 0), lapai: v.lapai }, { saugykla: o.saugykla });
    return w.ok ? { ok: true } : { ok: false, r: w };
  }

  /* ---------------------------------------------------------------- indeksų reikšmės */
  /* Gauna reikšmes visiems OSP rodikliams nuo seniausio bazės mėnesio iki datos „iki“ (tuščia - šio mėnesio) ir įrašo į lapą tik reikalingus
     mėnesius: bazių mėnesių (ketvirtiniam - ketvirčio) ir paskutinio iki datos „iki“. -> Promise<{ L, klaidos: [{ rodiklis, tekstas }] }>.
     Siunčiamas tik rinkinio kodas ir laikotarpis (shared/osp-indeksai.js). */
  function gaukIndeksus(L, o) {
    o = o || {};
    L = forma(L);
    var O = osp();
    if (!O) return Promise.reject(new Error(tr("Indeksų failas neįsikėlė - perkraukite puslapį.", "The index file did not load - reload the page.")));
    var men = L.bazes.map(function (b) { return b.menuo; }).filter(Boolean).sort();
    var ikiZ = L.indeksas.iki, iki = ikiZ || o.iki || siandien().slice(0, 7);
    var nuo = men.length ? men[0] : iki;
    if (nuo > iki) nuo = iki;
    var ids = L.indeksas.dedamosios.filter(function (d) { return d.rodiklis !== "ranka"; }).map(function (d) { return d.rodiklis; })
      .filter(function (x, i, a) { return a.indexOf(x) === i; });
    var gauta = new Date().toISOString(), klaidos = [];
    return Promise.all(ids.map(function (id) {
      return O.gauk(id, nuo, iki, { fetch: o.fetch, signal: o.signal }).then(function (r) { return { id: id, r: r }; });
    })).then(function (rez) {
      rez.forEach(function (x) {
        L.indeksas.dedamosios.forEach(function (d) {
          if (d.rodiklis !== x.id) return;
          if (!x.r.ok) {
            if (x.r.rusis === "atsaukta") return;
            d.klaida = O.klaidosTekstas(x.r.rusis, KALBA, x.id); d.klaidaKodas = klaidosKodas(x.r.rusis); d.reiksmes = {}; d.paskutinis = ""; d.gauta = ""; d.gautaIki = "";
            klaidos.push({ rodiklis: x.id, tekstas: d.klaida });
            return;
          }
          var visi = Object.keys(x.r.reiksmes || {}).filter(function (m) { return m <= iki; }).sort(), p = visi[visi.length - 1];
          if (!p) {
            d.klaida = nepaskelbta(iki); d.klaidaKodas = klaidosKodas("nepaskelbta:" + iki); d.reiksmes = {}; d.paskutinis = ""; d.gauta = ""; d.gautaIki = "";
            klaidos.push({ rodiklis: x.id, tekstas: d.klaida });
            return;
          }
          var r = {};
          men.map(function (m) { return serijosMenuo(x.id, m); }).concat([p]).forEach(function (m) { if (x.r.reiksmes[m] && m <= iki) r[m] = x.r.reiksmes[m]; });
          d.reiksmes = r; d.paskutinis = p; d.gauta = gauta; d.gautaIki = ikiZ; d.klaida = ""; d.klaidaKodas = "";
        });
      });
      return { L: L, klaidos: klaidos };
    });
  }

  /* ---------------------------------------------------------------- Word */
  var A4 = { w: 11906, h: 16838 }, PARASTES = { top: 1134, bottom: 1134, left: 1701, right: 567 }, PLOTIS = A4.w - PARASTES.left - PARASTES.right;
  /* Skaičiai ir „Eur“ nelūžta (kaip PP-sutartys/dokumentas.js) */
  function nelauzomi(t) { return String(t).replace(/(\d) (?=\d{3}(?!\d))/g, "$1\u00a0").replace(/(\d) (?=%|Eur\b)/g, "$1\u00a0").replace(/\bEUR (?=-?\d)/g, "EUR\u00a0"); }
  function docx(dok) {
    if (!global.docx || !global.GP_DOCX_STILIAI) return Promise.reject(new Error(tr("Word biblioteka neįsikėlė", "The Word library did not load")));
    var S = global.GP_DOCX_STILIAI, D = S.oficialus(global.docx), ch = [];
    function run(t, p) { return new D.TextRun(Object.assign({ text: nelauzomi(t == null ? "" : t) }, p || {})); }
    function eilutes(t, p) {   // „\n“ - nauja eilutė toje pačioje pastraipoje
      return String(t).split("\n").map(function (x, i) { return run(x, Object.assign({ break: i ? 1 : 0 }, p || {})); });
    }
    function par(vaikai, p) { return new D.Paragraph(Object.assign({ children: vaikai, spacing: { after: 120 }, alignment: D.AlignmentType.BOTH }, p || {})); }
    function lentele(b) {
      var w = b.plociai.map(function (x) { return Math.floor(PLOTIS * x / 100); });
      w[w.length - 1] += PLOTIS - w.reduce(function (a, x) { return a + x; }, 0);
      function cele(t, i, pus, fonas) {
        return new D.TableCell({ children: [new D.Paragraph({ children: [run(t, pus ? { bold: true } : null)], alignment: D.AlignmentType.LEFT })],
          width: { size: w[i], type: D.WidthType.DXA }, shading: fonas ? S.fonas(D) : undefined, verticalAlign: D.VerticalAlign.TOP,
          margins: { top: 60, bottom: 60, left: 100, right: 100 } });
      }
      var rows = [], n = b.eilutes.length;
      if (b.antrastes) rows.push(new D.TableRow({ tableHeader: true, cantSplit: true, children: b.antrastes.map(function (x, i) { return cele(x, i, true, true); }) }));
      b.eilutes.forEach(function (r, ri) {
        var pus = b.paskutinePusjuode && ri === n - 1;
        rows.push(new D.TableRow({ cantSplit: true, children: r.map(function (c, i) { return cele(c, i, pus || (!b.antrastes && i === 0), !b.antrastes && i === 0); }) }));
      });
      ch.push(new D.Table({ columnWidths: w, width: { size: PLOTIS, type: D.WidthType.DXA }, layout: D.TableLayoutType.FIXED, rows: rows }));
      ch.push(new D.Paragraph({ children: [run("")], spacing: { after: 60 } }));
    }
    dok.blokai.forEach(function (b, i, visi) {
      var kitas = visi[i + 1] || {};
      if (b.t === "antraste") ch.push(par([run(b.tekstas, { bold: true })], { alignment: D.AlignmentType.CENTER, spacing: { after: 120 }, keepNext: true }));
      else if (b.t === "centras") ch.push(par([run(b.tekstas, b.pusjuodis ? { bold: true } : null)], { alignment: D.AlignmentType.CENTER, spacing: { after: kitas.t === "centras" || kitas.t === "antraste" ? 0 : 240 } }));
      else if (b.t === "p") ch.push(par([run(b.tekstas, b.pusjuodis ? { bold: true } : null)], { keepNext: b.pusjuodis || /:$/.test(b.tekstas) ? true : undefined,
        spacing: { before: b.pusjuodis ? 200 : 0, after: 120 } }));
      else if (b.t === "lentele") lentele(b);
      else if (b.t === "parasai") {
        var be = { style: D.BorderStyle.NONE, size: 0, color: "auto" }, rem = { top: be, bottom: be, left: be, right: be }, p = Math.floor(PLOTIS / 2);
        var c = function (t, plotis) { return new D.TableCell({ children: [new D.Paragraph({ children: eilutes(t), alignment: D.AlignmentType.LEFT, spacing: { before: 360, after: 360 } })], width: { size: plotis, type: D.WidthType.DXA }, borders: rem }); };
        ch.push(new D.Table({ columnWidths: [p, PLOTIS - p], width: { size: PLOTIS, type: D.WidthType.DXA }, layout: D.TableLayoutType.FIXED,
          borders: { top: be, bottom: be, left: be, right: be, insideHorizontal: be, insideVertical: be },
          rows: [new D.TableRow({ cantSplit: true, children: [c(b.kaire, p), c(b.desine, PLOTIS - p)] })] }));
      }
    });
    // puslapių numeriai poraštėje (priedas prie paraiškos ar bylos gali būti kelių puslapių)
    var porastes = D.Footer && D.PageNumber ? { default: new D.Footer({ children: [new D.Paragraph({ alignment: D.AlignmentType.CENTER,
      children: [new D.TextRun({ children: [D.PageNumber.CURRENT], size: 18 })] })] }) } : undefined;
    var doc = new D.Document({ creator: "G-Procure", title: dok.pavadinimas || "",
      externalStyles: S.xml({ font: "Arial", size: 20, oficialus: true, kalba: KALBA }),
      sections: [{ properties: { page: { size: { width: A4.w, height: A4.h }, margin: PARASTES } }, footers: porastes, children: ch }] });
    return D.Packer.toBlob(doc);
  }
  /* Dokumento tekstas (testams ir peržiūrai): blokai eilutėmis, lentelės - langeliai per „ | “. */
  function dokumentoTekstas(dok) {
    return dok.blokai.map(function (b) {
      if (b.t === "lentele") return (b.antrastes ? [b.antrastes] : []).concat(b.eilutes).map(function (r) { return r.join(" | "); }).join("\n");
      if (b.t === "parasai") return b.kaire + "  " + b.desine;
      return b.tekstas;
    }).join("\n");
  }

  global.GP_VERTES = {
    RAKTAS: RAKTAS, SCHEMA: SCHEMA, BE_KORTELES: BE_KORTELES, KITA_ORG: KITA_ORG, TIPAI: TIPAI, TIPU_TVARKA: TIPU_TVARKA, RODIKLIAI: RODIKLIAI, ETIKETES: ETIKETES,
    SIULOMI: SIULOMI, OBJEKTAI: OBJEKTAI, REZIMAI: REZIMAI, KAT_PAV: KAT_PAV, ARTI_RIBOS: ARTI_RIBOS, NUOKRYPIS: NUOKRYPIS, MAZA_KAINA: MAZA_KAINA, PLOTIS: PLOTIS,
    tuscias: tuscias, forma: forma, migruok1: migruok1, dedKlaida: dedKlaida, tikrink: tikrink, isKorteles: isKorteles, kortelesSkirtumai: kortelesSkirtumai, siulomi: siulomi, naujasId: naujasId,
    laisvas: laisvas, naujasLaisvas: naujasLaisvas, papildyk: papildyk, priskirk: priskirk, arTuscias: arTuscias, salink: salink,
    kortelesDalys: kortelesDalys, papildykDalis: papildykDalis, dalisRiba: dalisRiba, daliuIsimtys: daliuIsimtys, nuokrypioTekstas: nuokrypioTekstas, MAX_DALIU: MAX_DALIU,
    siulomasRezimas: siulomasRezimas, siulykRezima: siulykRezima, rusiesPrasme: rusiesPrasme, dienuTekstu: dienuTekstu, ikainisTekstu: ikainisTekstu,
    IKL_STULPELIAI: IKL_STULPELIAI, IKL_PAV: IKL_PAV, MAX_EILUCIU: MAX_EILUCIU, iklijuok: iklijuok, aprepties: aprepties, pozicijos: pozicijos,
    baziuMenesiai: baziuMenesiai, bazesSuma: bazesSuma, indeksoPokytis: indeksoPokytis, skaiciuok: skaiciuok, ribos: ribos, luzioIkainiai: luzioIkainiai, dalyviuKodai: dalyviuKodai, nuokrypis: nuokrypis, trukumai: trukumai,
    rodikliuLaikotarpiai: rodikliuLaikotarpiai, pastabos: pastabos, vykdytojoPav: vykdytojoPav, serijosMenuo: serijosMenuo,
    bazesEiga: bazesEiga, lubuTekstas: lubuTekstas, santrauka: santrauka, dokumentas: dokumentas, dokumentoTekstas: dokumentoTekstas, ribuTekstai: ribuTekstai, metodikosTaikymas: metodikosTaikymas,
    rodiklioPav: rodiklioPav, rodiklioEtikete: rodiklioEtikete, menuoTekstu: menuoTekstu, eur: eur, proc: proc, data: data, kiekisTekstu: kiekisTekstu,
    skaityk: skaityk, irasyk: irasyk, gaukIndeksus: gaukIndeksus, docx: docx,
    kalba: kalba, tr: tr, tipoPav: tipoPav, tipoPvz: tipoPvz, objektoPav: objektoPav, iklPav: iklPav, laikotarpiuTekstas: laikotarpiuTekstas, menTekstu: menTekstu,
    procTekstu: procTekstu, sk: sk
  };
})(typeof window !== "undefined" ? window : this);
