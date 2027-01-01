/* ============================================================================
 * G-Procure  shared/pirkimo-kortele.js   (window.GP_KORTELE)
 * ----------------------------------------------------------------------------
 * BENDRA PIRKIMO KORTELĖ (tobulinimo planas A1, 2026-09-26). Vienas pirkimo
 * įrašas, kurį skaito visi moduliai: pavadinimas, vertė, būdas, vykdytojas ir
 * režimas įvedami VIENĄ kartą, o ne kiekviename įrankyje iš naujo.
 *
 * KAS ČIA:
 *  - schema ir jos versija (SCHEMA), naujo įrašo numatytosios reikšmės;
 *  - saugykla: kortelės gyvena TIK šioje naršyklėje (localStorage, raktas
 *    „gprocure.korteles“), per shared/saugykla.js; patenka į atsarginę kopiją
 *    (shared/backup.js ZENKLAI);
 *  - tikrinimas žmogui (kas privaloma, kas neteisingo formato) ir santrauka;
 *  - sąsaja modulio viršuje: pasirinkiklis, kortelės langas ir laukų susiejimas
 *    (kortelės reikšmės įrašomos į TUŠČIUS modulio laukus, skirtingos - tik
 *    parodomos, niekas neperrašoma be žmogaus paspaudimo).
 *
 * TAISYKLĖS:
 *  - Neperskaitoma saugykla NIEKADA nevirsta „kortelių nėra“ ir niekada
 *    neperrašoma: issaugok() tada grąžina klaidą (kaip Q3 būsenos).
 *  - Įrašoma skaitant iš naujo ir keičiant TIK vieną kortelę pagal id - kitame
 *    lange pakeista kita kortelė nedingsta.
 *  - Nežinomi laukai (naujesnės schemos) paliekami - senas puslapis jų netrina.
 *  - Moduliai, kurie savo rezultatų nesaugo (PP-qual, PP-salygos, PP-graphs),
 *    kortelę tik SKAITO: jiems sąsaja rodoma be „Nauja“ ir „Redaguoti“.
 *  - Vykdytojai ir jų tikėtinas režimas - iš shared/organizacijos.js, būdai - iš
 *    shared/procurement-methods.js, sumos - per shared/money.js. Čia jų nekartoti.
 *  - Režimą lemia skelbimas, ne organizacija: kortelėje jis atskiras laukas, o
 *    nesutapimas su tikėtinu tik parodomas (ne taisomas).
 *
 * Nieko nesiunčia į serverį.
 * ==========================================================================*/
(function (global) {
  "use strict";

  var SCHEMA = 1;
  var RAKTAS = "gprocure.korteles";

  /* Testams: ?saugykla=testine - kortelės laikomos tik atmintyje, tikri duomenys neliečiami (kaip PP-teise; tai automatiniams
     testams - žmogus bando bandymų aplinkoje, shared/bandymu-aplinka.js). Tik vietoje (localhost, 127.0.0.1): svetainėje
     parametras nepaisomas, kad nuoroda negalėtų priversti dirbti neišsaugant (saugumo auditas G-10, 2026-11-23). naudokSaugykla(s) - paduoti savo (netikrą) saugyklą. */
  var TESTINE = false;
  try { TESTINE = /[?&]saugykla=testine(&|$)/.test(global.location.search) && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(global.location.hostname); } catch (e) {}
  function atmintine() {
    var d = {};
    return {
      get length() { return Object.keys(d).length; },
      key: function (i) { return Object.keys(d)[i] || null; },
      getItem: function (k) { return Object.prototype.hasOwnProperty.call(d, k) ? d[k] : null; },
      setItem: function (k, v) { d[k] = String(v); },
      removeItem: function (k) { delete d[k]; }
    };
  }
  var pakeista = null, testine = null;
  function saug(o) {
    if (o && o.saugykla) return o.saugykla;
    if (pakeista) return pakeista;
    if (TESTINE) return testine || (testine = atmintine());
    return undefined;   // GP_SAUGYKLA ima localStorage
  }
  function naudokSaugykla(s) { pakeista = s || null; }
  /* Parinktys su numatytosiomis (rašymo funkcijų šaltinis): paduotos parinktys pirmesnės. */
  function su(o, numatyta) { return Object.assign({}, numatyta, o || {}); }

  /* ---------------------------------------------------------------- žodynai */
  var OBJEKTAI = [
    { id: "prekes", lt: "Prekės", en: "Supplies" },
    { id: "paslaugos", lt: "Paslaugos", en: "Services" },
    { id: "paslaugos_it", lt: "Paslaugos (IT / IS)", en: "Services (IT / IS)" },
    { id: "darbai", lt: "Darbai", en: "Works" },
    { id: "misrus", lt: "Mišrus pirkimas", en: "Mixed contract" }
  ];
  var BUSENOS = [
    { id: "planuojamas", lt: "Planuojamas", en: "Planned" },
    { id: "rengiamas", lt: "Rengiami dokumentai", en: "Documents in preparation" },
    { id: "paskelbtas", lt: "Paskelbtas", en: "Published" },
    { id: "vertinamas", lt: "Vertinami pasiūlymai", en: "Tenders under evaluation" },
    { id: "sutartis", lt: "Sudaryta sutartis", en: "Contract signed" },
    { id: "nutrauktas", lt: "Nutrauktas", en: "Cancelled" }
  ];
  var REZIMAI = { PI: { lt: "PĮ", en: "PĮ" }, VPI: { lt: "VPĮ", en: "VPĮ" } };
  /* Pirkimo sprendimai, kuriuos klausė keli moduliai (2026-11-09, kelio patikra ir naudotojo „kortelės laukams pritariu“): įvedami
     vieną kartą kortelėje ar plane, moduliai pildo savo laukus. "" - nenurodyta (numatytųjų nėra). */
  var KRITERIJAI = [
    { id: "kaina", lt: "Kaina", en: "Price" },
    { id: "kainos_kokybe", lt: "Kainos ir kokybės santykis", en: "Best price-quality ratio" },
    { id: "sanaudos", lt: "Sąnaudos", en: "Cost" },
    { id: "sanaudu_kokybe", lt: "Sąnaudų ir kokybės santykis", en: "Cost-quality ratio" }
  ];
  var TAIP_NE = [{ id: "taip", lt: "Taip", en: "Yes" }, { id: "ne", lt: "Ne", en: "No" }];
  var KVALIFIKACIJA = [
    { id: "pasalinimas", lt: "Tik pašalinimo pagrindai", en: "Exclusion grounds only" },
    { id: "kvalifikacija", lt: "Pašalinimo pagrindai ir kvalifikacija", en: "Exclusion grounds and qualification" }
  ];
  var CPO = [
    { id: "per_cpo", lt: "Perkama per CPO LT katalogą", en: "Purchased through the CPO LT catalogue" },
    { id: "nenaudojama", lt: "Kataloge yra, bet perkama ne per jį (motyvai - pirkimo dokumentuose)", en: "Available in the catalogue but not used (reasons in the procurement documents)" },
    { id: "nera", lt: "CPO LT kataloge nėra", en: "Not available in the CPO LT catalogue" }
  ];
  /* esLesos (2026-11-12, antras pilotas su tikrais pirkimais) - ar pirkimas finansuojamas ES lėšomis: "taip" / "ne" / null (nenurodyta;
     senos kortelės be lauko - null). Šaltiniai - kortelės forma, CVP IS duomenys (euFunding), PP-plan „ES lėšos“. */
  /* Prekių duomenų reikalavimai (2026-11-19, krypties 4 etapas, naudotojo „Darome“): ką pirkimo vykdytojas, rengdamas pirkimą,
     nusprendė reikalauti iš tiekėjų apie siūlomas prekes - kilmės šalies, anglies pėdsako deklaracijos (EPD ar GWP), skaitmeninio
     gaminio paso nuorodos ar identifikatoriaus - ir ar pirkimui taikomi Reglamento (ES) 2024/1735 (nulinio balanso technologijos)
     viešųjų pirkimų reikalavimai. Tai sprendimai, ne pasiūlymuose gauti duomenys (sutarties valdymas praleidžiamas, naudotojo
     sprendimas 2026-11-14). "" - nenurodyta (numatytųjų nėra; senos kortelės be laukų - ""). */
  var REIKALAVIMAS = [
    { id: "taip", lt: "Reikalaujama", en: "Required" },
    { id: "ne", lt: "Nereikalaujama", en: "Not required" },
    { id: "netaikoma", lt: "Netaikoma šiam pirkimui", en: "Not applicable to this procurement" }
  ];
  var NZIA = [
    { id: "taikoma", lt: "Taikomi", en: "Apply" },
    { id: "netaikoma", lt: "Netaikomi", en: "Do not apply" },
    { id: "neivertinta", lt: "Dar neįvertinta - reikia teisės specialisto vertinimo", en: "Not yet assessed - a legal assessment is needed" }
  ];
  var PREKIU_LAUKAI = ["kilmesReikalavimas", "pedsakoReikalavimas", "pasoReikalavimas", "nziaTaikymas"];
  /* Kibernetinis saugumas (2026-11-20, po trečio piloto - naudotojo „pradėkime nuo kibernetinio saugumo laukų pirkimo kortelėje“): tie patys
     trys klausimai kaip GP_KIBER.KLAUSIMAI (pirkimo sąlygų generatoriaus 1 žingsnis, TS asistentas, tikrinimo skirtukas) - atsakius kortelėje
     įrankiai nebeklausia iš naujo. "taip" / "ne" / "" (nenurodyta; numatytųjų nėra). kiberKritinis - tik elektros sektoriaus įmonei (GP_ORG
     `sektorius`), kitai įrankiai jo nenaudoja. */
  var KIBER_LAUKAI = ["kiberIrt", "kiberSkaitmeniniai", "kiberKritinis"];
  var SPRENDIMAI = { kriterijus: KRITERIJAI, zaliasis: TAIP_NE, nacsaugumas: TAIP_NE, kvalifikacija: KVALIFIKACIJA, cpo: CPO, esLesos: TAIP_NE,
    kilmesReikalavimas: REIKALAVIMAS, pedsakoReikalavimas: REIKALAVIMAS, pasoReikalavimas: REIKALAVIMAS, nziaTaikymas: NZIA,
    kiberIrt: TAIP_NE, kiberSkaitmeniniai: TAIP_NE, kiberKritinis: TAIP_NE };

  /* Laukų pavadinimai žmogui (pranešimams ir kortelės formai). */
  var LAUKAI = {
    pavadinimas: { lt: "Pavadinimas", en: "Title" },
    numeris: { lt: "Numeris", en: "Number" },
    cvpisNr: { lt: "CVP IS numeris", en: "CVP IS number" },
    vykdytojas: { lt: "Pirkimo vykdytojas", en: "Contracting body" },
    kitiPirkejai: { lt: "Kartu perkančios įmonės", en: "Joint buyers" },     // 2026-12-14 - žr. kituPirkejuForma
    rezimas: { lt: "Taikomas įstatymas", en: "Legal regime" },
    objektas: { lt: "Objektas", en: "Subject" },
    bvpz: { lt: "BVPŽ kodas", en: "CPV code" },
    verte: { lt: "Vertė", en: "Value" },
    budas: { lt: "Būdas", en: "Procedure" },
    dalys: { lt: "Dalys", en: "Lots" },
    trukmeMen: { lt: "Sutarties trukmė", en: "Contract duration" },
    pradzia: { lt: "Pirkimo pradžios data", en: "Start date" },
    paskelbimas: { lt: "Paskelbimo data", en: "Publication date" },
    sutartiesData: { lt: "Planuojama sutarties sudarymo data", en: "Planned contract signing date" },
    grafikas: { lt: "Pirkimo grafikas", en: "Procurement schedule" },
    vertinimas: { lt: "Vertinimo metodika", en: "Evaluation methodology" },
    derybos: { lt: "Derybų apimtis", en: "Negotiation scope" },
    zaliasisSprendimas: { lt: "Žaliojo pirkimo sprendimas", en: "Green procurement decision" },     // 2026-12-21 - žr. zaliojoForma
    panasiosSutartys: { lt: "Panašios sutartys", en: "Similar contracts" },     // 2027-01-01 - žr. panasiuForma
    derybuRezultatai: { lt: "Derybų rezultatai", en: "Negotiation results" },     // 2026-12-07 - žr. derybuRezultatuForma
    pasiulymuTerminas: { lt: "Pasiūlymų ar paraiškų terminas", en: "Tender deadline" },
    pirminiuTerminas: { lt: "Pirminių pasiūlymų terminas", en: "Initial tender deadline" },     // 2026-12-07 - žr. TERMINU_ETAPAI
    galutiniuTerminas: { lt: "Galutinių pasiūlymų terminas", en: "Final tender deadline" },
    iniciatorius: { lt: "Iniciatorius", en: "Initiator" },
    organizatorius: { lt: "Organizatorius", en: "Organiser" },
    organizatoriausKontaktai: { lt: "Organizatoriaus kontaktai", en: "Organiser's contact details" },
    kriterijus: { lt: "Vertinimo kriterijus", en: "Award criterion" },
    zaliasis: { lt: "Žaliasis pirkimas", en: "Green procurement" },
    nacsaugumas: { lt: "Susijęs su nacionaliniu saugumu", en: "Related to national security" },
    kvalifikacija: { lt: "Tiekėjų patikra", en: "What is checked" },
    cpo: { lt: "CPO LT katalogas", en: "CPO LT catalogue" },
    esLesos: { lt: "Finansuojama ES lėšomis", en: "Financed from EU funds" },
    kilmesReikalavimas: { lt: "Prekių kilmės šalies nurodymas", en: "Country of origin of goods" },
    pedsakoReikalavimas: { lt: "Anglies pėdsako deklaracija (EPD ar GWP)", en: "Carbon footprint declaration (EPD or GWP)" },
    pasoReikalavimas: { lt: "Skaitmeninio gaminio paso nuoroda ar identifikatorius", en: "Digital product passport link or identifier" },
    nziaTaikymas: { lt: "Nulinio balanso technologijų reikalavimai (Reglamentas (ES) 2024/1735)", en: "Net-zero technology requirements (Regulation (EU) 2024/1735)" },
    kiberIrt: { lt: "Susijęs su tinklų ir informacinėmis sistemomis", en: "Related to network and information systems" },
    kiberSkaitmeniniai: { lt: "Produktai su skaitmeniniais elementais", en: "Products with digital elements" },
    kiberKritinis: { lt: "Ypatingos svarbos poveikio turtas (elektros sektoriaus tinklo kodeksas)", en: "Critical-impact asset (electricity network code)" },
    busena: { lt: "Būsena", en: "Status" }
  };

  function kalba() {
    var l = typeof document !== "undefined" ? (document.documentElement.getAttribute("lang") || "lt") : "lt";
    return /^en/i.test(l) ? "en" : "lt";
  }
  function pav(zodynas, id, l) {
    for (var i = 0; i < zodynas.length; i++) if (zodynas[i].id === id) return zodynas[i][l || kalba()];
    return "";
  }
  function laukoPav(laukas, l) { var x = LAUKAI[laukas] || PAPILDOMI_LAUKAI[laukas]; return x ? x[l || kalba()] : laukas; }
  /* „Pavadinimas“ -> „pavadinimas“ sąrašo viduryje; santrumpos (BVPŽ, CVP IS) lieka. */
  function mazaja(s) { return /^.[a-ząčęėįšųūž]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s; }

  function vykdytojai() {
    var o = global.GP_ORG && global.GP_ORG.ORGANIZACIJOS;
    return (o || []).map(function (x) { return { id: x.id, pavadinimas: x.pavadinimas, rezimas: x.rezimasTiketinas || "" }; });
  }
  function vykdytojas(id) {
    var v = vykdytojai();
    for (var i = 0; i < v.length; i++) if (v[i].id === id) return v[i];
    return null;
  }

  /* Bendras pirkimas (2026-12-14, penktas pilotas): kitos grupės įmonės, kurioms perkama kartu su vykdytoju - tik žinomi kodai
     (shared/organizacijos.js), be paties vykdytojo ir pasikartojimų; nė vienos - null. Taikomas įstatymas iš jų nenustatomas. */
  function kituPirkejuForma(x, vyk) {
    if (!Array.isArray(x)) return null;
    var out = vykdytojai().map(function (o) { return o.id; }).filter(function (id) { return id !== vyk && x.indexOf(id) >= 0; });
    return out.length ? out : null;
  }

  /* ---------------------------------------------------------------- schema */
  function naujasId() {
    return "k-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6);
  }
  /* Tekstiniai laukai (visada eilutė, "" - nenurodyta). */
  var TEKSTAI = ["pavadinimas", "numeris", "cvpisNr", "vykdytojas", "rezimas", "objektas", "bvpz", "budas",
                 "pradzia", "paskelbimas", "sutartiesData", "pasiulymuTerminas", "pirminiuTerminas", "galutiniuTerminas", "iniciatorius", "organizatorius", "busena",
                 "organizatoriausKontaktai", "kriterijus", "zaliasis", "nacsaugumas", "kvalifikacija", "cpo",
                 "kilmesReikalavimas", "pedsakoReikalavimas", "pasoReikalavimas", "nziaTaikymas", "kiberIrt", "kiberSkaitmeniniai", "kiberKritinis"];

  function tuscia(laukai) {
    var dabar = new Date().toISOString();
    var k = {
      id: naujasId(), sukurta: dabar, atnaujinta: dabar,
      pavadinimas: "", numeris: "", cvpisNr: "",
      vykdytojas: "", kitiPirkejai: null, rezimas: "",   // kitiPirkejai - bendras pirkimas (2026-12-14): kitų įmonių kodai, null - perka viena
      objektas: "", bvpz: "",
      verte: null, budas: "",
      dalys: null,                        // null - nenurodyta, [] - neskaidomas, [{ pavadinimas, verte }] - dalys
      trukmeMen: null, pradzia: "", paskelbimas: "", sutartiesData: "",   // sutartiesData - planuojama sutarties sudarymo data (2026-11-09)
      grafikas: null,                      // pirkimo grafikas iš PP-graphs (2026-11-09; rašo tik irasykGrafika) - žr. grafikoForma
      vertinimas: null,                    // pasiūlymų vertinimo metodika iš ekonominio naudingumo skaičiuoklės (2026-11-13; rašo tik irasykVertinima) - žr. vertinimoForma
      derybos: null,                       // derybų apimtis pagal pirkimo sąlygas (2026-12-05; rašo tik irasykDerybas) - žr. derybuForma
      zaliasisSprendimas: null,            // žaliojo pirkimo sprendimas iš techninės specifikacijos įrankio (2026-12-21; rašo tik irasykZaliaji) - žr. zaliojoForma
      panasiosSutartys: null,              // žmogaus pažymėtos panašios viešos sutartys (2027-01-01; pažymi kortelių puslapyje, išsaugoma su kortele) - žr. panasiuForma
      derybuRezultatai: null,              // derybų rezultatai iš derybų įrankio (2026-12-07; rašo tik irasykDerybas) - žr. derybuRezultatuForma
      pasiulymuTerminas: "",               // PIRMAS pasiūlymų ar paraiškų terminas „2026-10-02T15:00“ (Vilniaus laikas)
      pirminiuTerminas: "", galutiniuTerminas: "",   // 2026-12-07: kelių etapų būdų tolesni terminai (senos kortelės - "") - žr. TERMINU_ETAPAI
      iniciatorius: "", organizatorius: "", organizatoriausKontaktai: "",
      kriterijus: "", zaliasis: "", nacsaugumas: "", kvalifikacija: "", cpo: "",   // 2026-11-09 - žr. SPRENDIMAI
      esLesos: null,                       // 2026-11-12: "taip" / "ne" / null - žr. SPRENDIMAI
      kilmesReikalavimas: "", pedsakoReikalavimas: "", pasoReikalavimas: "", nziaTaikymas: "",   // 2026-11-19 - žr. PREKIU_LAUKAI
      kiberIrt: "", kiberSkaitmeniniai: "", kiberKritinis: "",   // 2026-11-20 - žr. KIBER_LAUKAI
      veiksmai: [],                        // įrankių rekomenduoti veiksmai su būsena (nuo 2026-10-06; rašo tik pridekVeiksmus)
      busena: "", archyvuota: false,      // būsena - be numatytosios (2026-11-06): „- nenurodyta -“ iki tol tyliai tapdavo „Rengiami dokumentai“
      istorija: [], kilme: {}, istorijaPraleista: 0,  // pakeitimų istorija ir laukų kilmė (2026-11-14; rašo tik issaugok) - žr. ISTORIJOS_RIBA
      poveikisPerziureta: {}               // kada žmogus pažymėjo, kad pakeitimų poveikį rezultatui peržiūrėjo (2026-11-14, 1.2; rašo tik pazymekPerziureta)
    };
    return laukai ? normalizuok(Object.assign(k, laukai)) : k;
  }

  function tekstas(v) { return v == null ? "" : String(v).trim(); }
  function skaicius(v) {
    if (v == null || v === "") return null;
    var n = typeof v === "number" ? v : (global.GP_MONEY ? global.GP_MONEY.parseEUR(v) : parseFloat(v));
    return isFinite(n) ? n : null;
  }
  function sveikas(v) {
    if (v == null || v === "") return null;
    var n = typeof v === "number" ? v : parseInt(String(v).replace(/\s/g, ""), 10);
    return isFinite(n) ? Math.round(n) : null;
  }

  /* Bet kokia (sena ar naujesnė) kortelė -> dabartinės schemos forma.
     Nežinomi laukai paliekami; tipai suvienodinami, bet reikšmės neišgalvojamos. */
  function normalizuok(k) {
    if (!k || typeof k !== "object") return null;
    var o = Object.assign({}, k);
    o.id = tekstas(o.id) || naujasId();
    o.sukurta = tekstas(o.sukurta) || new Date().toISOString();
    o.atnaujinta = tekstas(o.atnaujinta) || o.sukurta;
    TEKSTAI.forEach(function (f) { o[f] = tekstas(o[f]); });
    // sprendimų laukai - tik žodyno reikšmės (kitokia - nenurodyta, ne spėjama)
    Object.keys(SPRENDIMAI).forEach(function (f) { if (o[f] && !SPRENDIMAI[f].some(function (x) { return x.id === o[f]; })) o[f] = ""; });
    // ES lėšos: nenurodyta - null, ne "" (senos kortelės be lauko - null); loginės reikšmės priimamos
    var es = k.esLesos === true ? "taip" : k.esLesos === false ? "ne" : tekstas(k.esLesos).toLowerCase();
    o.esLesos = es === "taip" || es === "ne" ? es : null;
    o.verte = skaicius(o.verte);
    o.trukmeMen = sveikas(o.trukmeMen);
    o.kitiPirkejai = kituPirkejuForma(o.kitiPirkejai, o.vykdytojas);
    if (!Array.isArray(o.dalys)) o.dalys = null;
    else o.dalys = o.dalys.filter(function (d) { return d && typeof d === "object"; })
      .map(function (d) { return Object.assign({}, d, { pavadinimas: tekstas(d.pavadinimas), verte: skaicius(d.verte) }); });
    o.archyvuota = o.archyvuota === true;
    o.grafikas = grafikoForma(o.grafikas);
    o.vertinimas = vertinimoForma(o.vertinimas);
    o.derybos = derybuForma(o.derybos);
    o.zaliasisSprendimas = zaliojoForma(o.zaliasisSprendimas);         // senos kortelės be lauko - null
    o.panasiosSutartys = panasiuForma(o.panasiosSutartys);             // senos kortelės be lauko - null
    o.derybuRezultatai = derybuRezultatuForma(o.derybuRezultatai);     // senos kortelės be lauko - null
    o.veiksmai = Array.isArray(o.veiksmai) ? o.veiksmai.filter(function (v) { return v && typeof v === "object" && tekstas(v.raktas); })
      .map(function (v) { return Object.assign({}, v, { raktas: tekstas(v.raktas), saltinis: tekstas(v.saltinis), tekstas: tekstas(v.tekstas),
        kontekstas: tekstas(v.kontekstas), atlikta: v.atlikta === true, data: tekstas(v.data) || o.atnaujinta }); }) : [];
    // Pakeitimų istorija ir kilmė (2026-11-14): seni įrašai - tušti (ankstesnių pakeitimų neišgalvojame), nepatikimi (atsarginės kopijos
    // failas) - tik žinomi laukai, šaltiniai, tipai ir ribos
    o.istorija = istorijosForma(o.istorija);
    o.kilme = kilmesForma(o.kilme);
    var pr = sveikas(o.istorijaPraleista);
    o.istorijaPraleista = pr > 0 ? pr : 0;
    o.poveikisPerziureta = perziurosForma(o.poveikisPerziureta);
    return o;
  }
  /* Pakeitimų poveikio peržiūra (2026-11-14, krypties 1.2; shared/korteles-poveikis.js): { rezultatas: ISO } - tik žinomi rezultatai
     (grafikas, vertinimas, veiksmai, pirkimo sąlygų juodraštis pagal id) ir tikros laiko žymos, ne daugiau 30. */
  var PERZIUROS_RAKTAS = /^(grafikas|vertinimas|veiksmai|derybos|juodrastis:[a-z0-9]{4,40}|(protokolai|planas):[A-Za-z0-9_-]{1,80})$/;
  function perziurosForma(x) {
    var o = {};
    if (!x || typeof x !== "object" || Array.isArray(x)) return o;
    Object.keys(x).filter(function (r) { return PERZIUROS_RAKTAS.test(r) && laikoZyma(x[r]); }).slice(0, 30).forEach(function (r) { o[r] = laikoZyma(x[r]); });
    return o;
  }

  /* ---------------------------------------------------------------- pakeitimų istorija ir duomenų kilmė
     2026-11-14 (krypties 1.1 žingsnis, naudotojo „Pradėkime 1.1: kortelės pakeitimų istorija ir duomenų kilmė“). Kiekvienas įrašas
     į kortelę eina per issaugok(): kortelė palyginama su ta, kuri JAU YRA saugykloje, ir pakeisti laukai įrašomi į `istorija`
     (seniausi pirmi; ne daugiau ISTORIJOS_RIBA, kiek seniausių pašalinta - `istorijaPraleista`), o kiekvieno pakeisto lauko
     šaltinis - į `kilme`: { laukas: { saltinis, modulis, laikas, citata, failas, nr } }. Istorija ir kilmė imamos iš saugyklos,
     ne iš paduotos kortelės, todėl kitame skirtuke atverta senesnė kopija jų neperrašo. Senos kortelės (iki ISTORIJOS_NUO)
     gauna tuščią istoriją ir kilmę - ankstesnių pakeitimų neišgalvojame, puslapis tai pasako.
     issaugok(k, { saltinis, laukoSaltinis, modulis, kilme: { laukas: { saltinis, citata, failas, nr } } }):
       saltinis - kas įrašė (įrašo antraštė istorijoje), laukoSaltinis - pakeistų laukų šaltinis, kai kilme jo nenurodo
       (numatyta - saltinis; kortelių puslapyje - „ranka“), kilme - laukai, kurių šaltinis kitas (skelbimas, VPT, įrankis).
       Kilmė, paduota NEPAKEISTAM laukui, patvirtina šaltinį (pvz., ta pati reikšmė perkelta iš skelbimo) - istorijoje įrašo nėra.
     Istorijoje sudėtiniai laukai (dalys, grafikas, vertinimo metodika, veiksmai) saugomi santrauka (istorijaiReiksme), tekstai -
     iki 300 ženklų; to paties šaltinio pakeitimai per ISTORIJOS_JUNGIMAS sujungiami į vieną įrašą. */
  var ISTORIJOS_RIBA = 50;
  var ISTORIJOS_JUNGIMAS = 10 * 60 * 1000;
  var ISTORIJOS_NUO = "2026-11-14";
  var SALTINIAI = {
    "korteliu-puslapis": { lt: "Kortelių puslapis", en: "Cards page" },
    ranka: { lt: "Įvesta ranka", en: "Entered manually" },
    skelbimas: { lt: "CVP IS skelbimas (PDF)", en: "CVP IS notice (PDF)" },
    vpt: { lt: "CVP IS duomenys (VPT)", en: "CVP IS data (VPT)" },
    "pagal-vykdytoja": { lt: "Pirkimo vykdytojo įprastai taikomas įstatymas", en: "Usual regime of the contracting body" },
    "pp-plan": { lt: "Pirkimų planas ir vertės ribos", en: "Procurement plan and value thresholds" },
    "pp-protocol": { lt: "Pirkimo komisijos protokolai ir pranešimai", en: "Procurement committee minutes and notices" },
    "pp-graphs": { lt: "Pirkimo grafikas ir terminai", en: "Procurement schedule and deadlines" },
    "pp-cost-benefit": { lt: "Ekonominio naudingumo skaičiuoklė", en: "Economic advantage calculator" },
    "pp-market-kpi": { lt: "Rinkos rodikliai ir kainų indeksavimas", en: "Market indicators and price indexation" },
    "pp-ts": { lt: "Techninė specifikacija ir rinkos konsultacija", en: "Technical specification and market consultation" },
    "pp-salygos": { lt: "Pirkimo sąlygos ir sutarties projektas", en: "Procurement conditions and draft contract" },   // 2026-12-05 - irasykDerybas
    "pp-negotiation": { lt: "Pasiūlymų analizė ir derybos", en: "Bid analysis and negotiation" },   // 2026-12-07 - irasykDerybas (rezultatai)
    modulis: { lt: "Įrankis", en: "Tool" },
    byla: { lt: "Pirkimo bylos failas", en: "Procurement file" },          // 2026-11-14, 1.3 - shared/pirkimo-byla.js
    nezinomas: { lt: "Šaltinis nenurodytas", en: "Source not stated" }
  };
  /* Laukai, kurie lyginami ir rašomi į istoriją: visi kortelės duomenų laukai ir įrankių veiksmai (archyvavimas - įrašo veiksmas). */
  var PAPILDOMI_LAUKAI = { veiksmai: { lt: "Rekomenduoti veiksmai", en: "Recommended actions" } };
  var ISTORIJOS_LAUKAI = Object.keys(LAUKAI).concat(Object.keys(PAPILDOMI_LAUKAI));
  var ISTORIJOS_VEIKSMAI = ["sukurta", "pakeista", "archyvuota", "grazinta", "importuota"];

  function trumpink(s, n) {
    s = tekstas(s);
    if (s.length <= n) return s;
    var c = s.slice(0, n), i = c.lastIndexOf(" ");
    return (i > n * 0.6 ? c.slice(0, i) : c) + "…";
  }
  function saltinioId(s) {
    s = tekstas(s).toLowerCase();
    return /^[a-z0-9-]{1,40}$/.test(s) ? s : "nezinomas";
  }
  /* Modulio pavadinimas („PP-plan“, „PP-market-KPI“) -> šaltinio id; nežinomas - „modulis“ (pavadinimas lieka atskirai). */
  function saltinisIsModulio(m) {
    var s = tekstas(m).toLowerCase().replace(/\s+/g, "-");
    if (s === "pp-protocols") s = "pp-protocol";
    return /^pp-/.test(s) && SALTINIAI[s] ? s : "modulis";
  }
  function saltinioPav(id, l) {
    var x = SALTINIAI[id];
    return x ? x[l || kalba()] : ((l || kalba()) === "en" ? "Other source" : "Kitas šaltinis") + " (" + id + ")";
  }
  function laikoZyma(v) {
    v = tekstas(v);
    return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})?$/.test(v) && !isNaN(Date.parse(v)) ? v : "";
  }
  function dataReiksme(v) { v = tekstas(v); return /^\d{4}-\d{2}-\d{2}$/.test(v) && arData(v) ? v : ""; }
  function tusciaIst(f, v) { return v === null || v === undefined || v === "" || (f === "veiksmai" && Array.isArray(v) && !v.length); }
  function lyguIst(a, b) { return JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b); }

  /* Lauko reikšmė istorijai: tekstas iki 300 ženklų, skaičius, o sudėtiniai laukai - santrauka. Tinka ir jau santraukai
     (nepatikimam atsarginės kopijos įrašui): netinkama reikšmė - null. */
  function istorijaiReiksme(f, v) {
    if (v === null || v === undefined || v === "") return null;
    if (f === "verte") return skaicius(v);
    if (f === "trukmeMen") return sveikas(v);
    if (f === "kitiPirkejai") return kituPirkejuForma(v, "");
    if (f === "dalys") {
      if (!Array.isArray(v)) return null;
      return v.slice(0, 30).filter(function (d) { return d && typeof d === "object"; })
        .map(function (d) { return { pavadinimas: trumpink(d.pavadinimas, 120), verte: skaicius(d.verte) }; });
    }
    if (f === "grafikas") {
      if (typeof v !== "object" || Array.isArray(v)) return null;
      if (Array.isArray(v.etapai)) {
        var vk = v.etapai.filter(function (e) { return e && (e.nuo || e.iki); }), pask = vk[vk.length - 1];
        return v.etapai.length ? { etapu: v.etapai.length, nuo: dataReiksme(vk.length ? vk[0].nuo || vk[0].iki : ""),
          iki: dataReiksme(pask ? pask.iki || pask.nuo : ""), sudaryta: irasoData(v.sudaryta) } : null;
      }
      var ne = sveikas(v.etapu);
      return ne > 0 ? { etapu: Math.min(ne, 999), nuo: dataReiksme(v.nuo), iki: dataReiksme(v.iki), sudaryta: dataReiksme(v.sudaryta) } : null;
    }
    if (f === "vertinimas") {
      if (typeof v !== "object" || Array.isArray(v)) return null;
      var kod = tekstas(v.kriterijus), kod2 = SPRENDIMAI.kriterijus.some(function (x) { return x.id === kod; }) ? kod : "";
      if (Array.isArray(v.kriterijai)) {
        var kr = v.kriterijai.filter(function (x) { return x && typeof x === "object"; });
        var su = kr.filter(function (x) { return x.svoris !== null && x.svoris !== undefined && isFinite(x.svoris); });
        if (!kr.length) return null;
        return { kriterijus: kod2, kriterijai: kr.length,
          suma: su.length === kr.length ? Math.round(su.reduce(function (a, x) { return a + Number(x.svoris); }, 0) * 100) / 100 : null,
          dalys: Array.isArray(v.dalys) && v.dalys.length >= 2 ? Math.min(v.dalys.length, 12) : 0, sudaryta: irasoData(v.sudaryta) };
      }
      var kn = sveikas(v.kriterijai), dn = sveikas(v.dalys), sm = skaicius(v.suma);
      return kn > 0 ? { kriterijus: kod2, kriterijai: Math.min(kn, 99), suma: sm, dalys: dn >= 2 ? Math.min(dn, 12) : 0, sudaryta: dataReiksme(v.sudaryta) } : null;
    }
    if (f === "derybos") {
      var dv = derybuForma(v);
      return dv ? { vykdomos: dv.vykdomos, apimtis: dv.apimtis, salygos: trumpink(dv.salygos, 200), punktai: trumpink(dv.punktai, 100),
        sudaryta: dataReiksme(dv.sudaryta) || irasoData(dv.sudaryta) } : null;
    }
    if (f === "zaliasisSprendimas") {   // istorijoje - kelias ar išimtis ir santrauka, be kriterijų tekstų
      var zf = zaliojoForma(v);
      return zf ? { kelias: zf.kelias, isimtis: zf.isimtis, santrauka: { lt: trumpink(zf.santrauka.lt, 300), en: trumpink(zf.santrauka.en, 300) },
        sudaryta: dataReiksme(zf.sudaryta) || irasoData(zf.sudaryta) } : null;
    }
    if (f === "panasiosSutartys") {     // istorijoje - tik kiek jų pažymėta
      if (typeof v !== "object" || Array.isArray(v)) return null;
      var pf = panasiuForma(v), pn = pf ? pf.sutartys.length : sveikas(v.viso), ps = pf ? pf.sutartys.filter(function (x) { return x.sava; }).length : sveikas(v.savu);
      return pn > 0 ? { viso: Math.min(pn, PANASIU_RIBA), savu: ps > 0 ? Math.min(ps, pn) : 0, sudaryta: dataReiksme(v.sudaryta) || irasoData(v.sudaryta) } : null;
    }
    if (f === "derybuRezultatai") {     // ir pilnas laukas, ir jau santrauka (ta pati sandara): pavadinimas ir suma, be datos ir raundo
      if (typeof v !== "object" || Array.isArray(v) || !Array.isArray(v.tiekejai)) return null;
      var rt = v.tiekejai.slice(0, 30).filter(function (x) { return x && typeof x === "object" && tekstas(x.pavadinimas); })
        .map(function (x) { var sm0 = skaicius(x.suma); var e0 = { pavadinimas: trumpink(x.pavadinimas, 120), suma: sm0 > 0 ? sm0 : null }; if (sveikas(x.dalis) > 0) e0.dalis = sveikas(x.dalis); return e0; });
      return rt.length ? { tiekejai: rt, sudaryta: dataReiksme(v.sudaryta) || irasoData(v.sudaryta) } : null;
    }
    if (f === "veiksmai") {
      if (Array.isArray(v)) return { viso: v.length, atlikta: v.filter(function (x) { return x && x.atlikta === true; }).length };
      if (typeof v !== "object") return null;
      var vs = sveikas(v.viso), at = sveikas(v.atlikta);
      return vs >= 0 ? { viso: Math.min(vs, 9999), atlikta: at >= 0 && at <= vs ? at : 0 } : null;
    }
    if (typeof v === "object") return null;
    return trumpink(String(v), 300) || null;
  }

  /* Nepatikima istorija (atsarginės kopijos failas, kitas langas) -> tik žinomi laukai, veiksmai, šaltiniai, tipai ir ribos. */
  function istorijosForma(ist) {
    if (!Array.isArray(ist)) return [];
    return ist.slice(-ISTORIJOS_RIBA).filter(function (e) { return e && typeof e === "object" && !Array.isArray(e); }).map(function (e) {
      var laukai = Array.isArray(e.laukai) ? e.laukai.slice(0, ISTORIJOS_LAUKAI.length).filter(function (x) {
        return x && typeof x === "object" && ISTORIJOS_LAUKAI.indexOf(x.l) >= 0;
      }).map(function (x) {
        var p = { l: x.l, buvo: istorijaiReiksme(x.l, x.buvo), tapo: istorijaiReiksme(x.l, x.tapo) };
        if (tekstas(x.s)) p.s = saltinioId(x.s);
        if (laikoZyma(x.t)) p.t = laikoZyma(x.t);
        return p;
      }).filter(function (p) { return p.buvo !== null || p.tapo !== null; }) : [];
      var o = { laikas: laikoZyma(e.laikas), saltinis: saltinioId(e.saltinis),
        veiksmas: ISTORIJOS_VEIKSMAI.indexOf(e.veiksmas) >= 0 ? e.veiksmas : "pakeista", laukai: laukai };
      if (tekstas(e.modulis)) o.modulis = trumpink(e.modulis, 60);
      if (tekstas(e.failas)) o.failas = trumpink(e.failas, 200);       // importuota iš pirkimo bylos failo (1.3)
      return o;
    }).filter(function (e) { return e.laikas && (e.laukai.length || e.veiksmas !== "pakeista"); });
  }
  function kilmesIrasas(x, numatyta, modulis, laikas) {
    x = x && typeof x === "object" ? x : {};
    var o = { saltinis: saltinioId(x.saltinis || numatyta), laikas: laikoZyma(x.laikas || laikas) };
    var m = trumpink(x.modulis || (x.saltinis ? "" : modulis), 60), c = trumpink(x.citata, 300), fl = trumpink(x.failas, 200), nr = trumpink(x.nr, 20);
    if (m) o.modulis = m;
    if (c) o.citata = c;
    if (fl) o.failas = fl;
    if (nr) o.nr = nr;
    return o;
  }
  function kilmesForma(km) {
    var o = {};
    if (!km || typeof km !== "object" || Array.isArray(km)) return o;
    ISTORIJOS_LAUKAI.forEach(function (f) {
      if (f === "veiksmai" || !km[f] || typeof km[f] !== "object" || Array.isArray(km[f])) return;
      var x = kilmesIrasas(km[f], "nezinomas", "", "");
      if (x.laikas) o[f] = x;
    });
    return o;
  }

  /* Kas pakeista tarp saugykloje esančios kortelės (a; null - naujai kortelei) ir naujos (b): [{ l, buvo, tapo }] santraukomis. */
  function pakeitimai(a, b) {
    var out = [];
    ISTORIJOS_LAUKAI.forEach(function (f) {
      var x = a ? a[f] : null, y = b[f];
      if ((tusciaIst(f, x) && tusciaIst(f, y)) || lyguIst(x, y)) return;
      out.push({ l: f, buvo: tusciaIst(f, x) ? null : istorijaiReiksme(f, x), tapo: tusciaIst(f, y) ? null : istorijaiReiksme(f, y) });
    });
    return out;
  }
  /* Naujas istorijos įrašas: to paties šaltinio pakeitimai per ISTORIJOS_JUNGIMAS - į ankstesnį įrašą (buvo - pirmoji, tapo - paskutinė
     reikšmė; vienareikšmis laukas, grįžęs į pradinę reikšmę, išbraukiamas). Per ilga istorija - seniausi pašalinami ir suskaičiuojami. */
  var SUDETINIAI = ["dalys", "grafikas", "vertinimas", "derybuRezultatai", "zaliasisSprendimas", "panasiosSutartys", "veiksmai"];
  function pridekIstorija(n, e) {
    var ist = n.istorija, pask = ist[ist.length - 1];
    var jungti = pask && pask.veiksmas === "pakeista" && e.veiksmas === "pakeista" && pask.saltinis === e.saltinis &&
      (pask.modulis || "") === (e.modulis || "") && Date.parse(e.laikas) - Date.parse(pask.laikas) >= 0 &&
      Date.parse(e.laikas) - Date.parse(pask.laikas) < ISTORIJOS_JUNGIMAS;
    if (!jungti) { ist.push(e); }
    else {
      // sujungtame įraše kiekvienas laukas pasilieka savo pakeitimo laiką `t` (įrašo laikas - paskutinio pakeitimo): kitaip
      // anksčiau pakeistas laukas atrodytų pakeistas vėliau (pvz., po poveikio peržiūros žymos, 1.2)
      pask.laukai.forEach(function (x) { if (!x.t) x.t = pask.laikas; });
      e.laukai.forEach(function (p) {
        var buves = null;
        pask.laukai.forEach(function (x) { if (x.l === p.l) buves = x; });
        if (!buves) { p.t = e.laikas; pask.laukai.push(p); return; }
        buves.tapo = p.tapo; buves.t = e.laikas;
        if (p.s) buves.s = p.s; else delete buves.s;
        if (SUDETINIAI.indexOf(p.l) < 0 && lyguIst(buves.buvo, buves.tapo)) pask.laukai.splice(pask.laukai.indexOf(buves), 1);
      });
      pask.laikas = e.laikas;
      if (!pask.laukai.length) ist.pop();
    }
    if (ist.length > ISTORIJOS_RIBA) { n.istorijaPraleista = (n.istorijaPraleista || 0) + ist.length - ISTORIJOS_RIBA; n.istorija = ist.slice(-ISTORIJOS_RIBA); }
  }
  /* Istorijos reikšmė žmogui (santraukos ir paprastos reikšmės). */
  function linksnis(n, a, b, c) { var d = n % 100, v = n % 10; return v === 1 && d !== 11 ? a : v >= 2 && v <= 9 && (d < 10 || d >= 20) ? b : c; }
  function istorijosTekstas(f, v, l) {
    l = l || kalba();
    var en = l === "en";
    if (v === null || v === undefined || v === "") return en ? "(not stated)" : "(nenurodyta)";
    if (f === "grafikas" && typeof v === "object" && !Array.isArray(v)) {
      return (en ? v.etapu + (v.etapu === 1 ? " stage" : " stages") : v.etapu + " " + linksnis(v.etapu, "etapas", "etapai", "etapų"))
        + (v.nuo && v.iki ? " (" + v.nuo + " - " + v.iki + ")" : "") + (v.sudaryta ? (en ? ", saved " : ", grafikas įrašytas ") + v.sudaryta : "");
    }
    if (f === "vertinimas" && typeof v === "object" && !Array.isArray(v)) {
      var kp = v.kriterijus ? pav(SPRENDIMAI.kriterijus, v.kriterijus, l) : "";
      return (kp ? kp + ", " : "") + (en ? v.kriterijai + (v.kriterijai === 1 ? " criterion" : " criteria") : v.kriterijai + " " + linksnis(v.kriterijai, "kriterijus", "kriterijai", "kriterijų"))
        + (v.dalys >= 2 ? (en ? ", " + v.dalys + " lots" : ", " + v.dalys + " " + linksnis(v.dalys, "dalis", "dalys", "dalių")) : "")
        + (v.suma !== null && v.suma !== undefined && v.kriterijai > 1 && !(v.dalys >= 2) ? (en ? " (weights total " : " (svorių suma ") + String(v.suma).replace(".", en ? "." : ",") + ")" : "")
        + (v.sudaryta ? (en ? ", saved " : ", įrašyta ") + v.sudaryta : "");
    }
    if (f === "derybos" && typeof v === "object" && !Array.isArray(v)) {
      return (reiksmesTekstas("derybos", v, l) || String(v)) + (v.sudaryta ? (en ? ", saved " : ", įrašyta ") + v.sudaryta : "");
    }
    if (f === "zaliasisSprendimas" && typeof v === "object" && !Array.isArray(v)) {
      return (reiksmesTekstas("zaliasisSprendimas", v, l) || String(v)) + (v.sudaryta ? (en ? ", saved " : ", įrašyta ") + v.sudaryta : "");
    }
    if (f === "panasiosSutartys" && typeof v === "object" && !Array.isArray(v)) {
      return (reiksmesTekstas("panasiosSutartys", v, l) || String(v)) + (v.sudaryta ? (en ? ", saved " : ", įrašyta ") + v.sudaryta : "");
    }
    if (f === "derybuRezultatai" && typeof v === "object" && !Array.isArray(v)) {
      return (reiksmesTekstas("derybuRezultatai", v, l) || String(v)) + (v.sudaryta ? (en ? ", saved " : ", įrašyta ") + v.sudaryta : "");
    }
    if (f === "veiksmai" && typeof v === "object" && !Array.isArray(v)) {
      return en ? v.viso + (v.viso === 1 ? " action" : " actions") + ", " + v.atlikta + " done"
        : v.viso + " " + linksnis(v.viso, "veiksmas", "veiksmai", "veiksmų") + ", iš jų atlikt" + linksnis(v.atlikta, "as", "i", "ų") + " " + v.atlikta;
    }
    return reiksmesTekstas(f, v, l) || String(v);
  }
  /* Lauko kilmė žmogui: „CVP IS skelbimas (PDF) „failas.pdf“, 2026-11-14“ (citata - atskirai, kilme.citata). */
  function kilmesTekstas(x, l) {
    if (!x) return "";
    l = l || kalba();
    var s = saltinioPav(x.saltinis, l);
    if (x.modulis && x.saltinis === "modulis") s += " „" + x.modulis + "“";
    if (x.failas) s += " „" + x.failas + "“";
    if (x.nr) s += " " + (x.saltinis === "vpt" ? "CVP IS " : "") + x.nr;
    var d = x.laikas ? irasoData(x.laikas) : "";
    return s + (d ? ", " + d : "");
  }

  /* Saugyklos įrašo sandara: { schema: skaičius, korteles: [] }. */
  function sandara(v) {
    if (!v || typeof v !== "object" || Array.isArray(v)) return "įraše nėra kortelių sąrašo";
    if (typeof v.schema !== "number") return "nenurodyta įrašo formato versija";
    if (!Array.isArray(v.korteles)) return "netinkamas kortelių sąrašo formatas";
    return true;
  }

  /* ---------------------------------------------------------------- saugykla */
  function skaityk(o) {
    o = o || {};
    if (!global.GP_SAUGYKLA) return { busena: "neprieinama", korteles: [], r: { busena: "neprieinama", kodas: "neprieinama", klaida: "shared/saugykla.js neprijungtas" } };
    var r = global.GP_SAUGYKLA.skaityk(RAKTAS, { saugykla: saug(o), tikrink: sandara });
    if (r.busena === "nera") return { busena: "nera", korteles: [], r: r };
    if (r.busena !== "yra") return { busena: r.busena, korteles: [], r: r };
    var visos = [];
    r.reiksme.korteles.forEach(function (k) { var n = normalizuok(k); if (n && tekstas(k && k.id)) visos.push(n); });
    return { busena: "yra", korteles: visos, schema: r.reiksme.schema, r: r };
  }

  function aktyvios(o) {
    var s = skaityk(o);
    s.korteles = s.korteles.filter(function (k) { return !k.archyvuota; })
      .sort(function (a, b) { return a.atnaujinta < b.atnaujinta ? 1 : a.atnaujinta > b.atnaujinta ? -1 : 0; });
    return s;
  }

  function gauk(id, o) {
    var s = skaityk(o);
    for (var i = 0; i < s.korteles.length; i++) if (s.korteles[i].id === id) return s.korteles[i];
    return null;
  }

  /* Įrašo vieną kortelę: perskaito iš naujo, pakeičia tik tą id (kitos - žaliai kaip buvo).
     Grąžina { ok, kortele } arba { ok: false, r } - r tinka GP_SAUGYKLA.pranesimas(). */
  /* Mokomasis pavyzdys (shared/pavyzdys.js, 2026-12-09): kol jis rodomas, į korteles niekas neįrašoma ir iš įrankio duomenų kortelė
     nekuriama - pavyzdys niekada netampa naudotojo duomenimis, net jei įrankis to nepatikrintų. Kiekviena įrašymo funkcija tikrina pirmiausia:
     pavyzdyje žmogus gauna šį paaiškinimą, ne kitą klaidą (kortelė nerasta, vertė netinka). */
  function pavyzdys() { return !!(global.GP_PAVYZDYS && global.GP_PAVYZDYS.aktyvus()); }
  function pavyzdzioAtsakymas() {
    return { ok: false, r: { ok: false, kodas: "pavyzdys", klaida: global.GP_PAVYZDYS.negalima() } };
  }
  function pavyzdzioPranesimas() { if (global.GP_PAVYZDYS.pranesk) global.GP_PAVYZDYS.pranesk(); }
  function issaugok(k, o) {
    o = o || {};
    if (pavyzdys()) return pavyzdzioAtsakymas();
    if (!global.GP_SAUGYKLA) return { ok: false, r: { ok: false, kodas: "neprieinama", klaida: "shared/saugykla.js neprijungtas" } };
    var r = global.GP_SAUGYKLA.skaityk(RAKTAS, { saugykla: saug(o), tikrink: sandara });
    if (r.busena === "sugadinta" || r.busena === "neprieinama") return { ok: false, r: r };
    var irasas = r.busena === "yra" ? r.reiksme : { schema: SCHEMA, korteles: [] };
    var n = normalizuok(k);
    var dabar = new Date().toISOString();
    n.atnaujinta = dabar;
    if (n.atnaujinta <= n.sukurta) n.atnaujinta = n.sukurta;
    /* Pakeitimų istorija ir kilmė (2026-11-14) - lyginama su saugykloje esančia kortele; jos istorija ir kilmė imamos iš ten */
    var buves = null;
    irasas.korteles.forEach(function (x) { if (x && x.id === n.id && !buves) buves = normalizuok(x); });
    n.istorija = buves ? buves.istorija : [];
    n.kilme = buves ? Object.assign({}, buves.kilme) : {};
    n.istorijaPraleista = buves ? buves.istorijaPraleista : 0;
    n.poveikisPerziureta = Object.assign({}, buves ? buves.poveikisPerziureta : {}, perziurosForma(o.perziureta));
    var saltinis = saltinioId(o.saltinis || "nezinomas"), laukoS = o.laukoSaltinis ? saltinioId(o.laukoSaltinis) : saltinis;
    var modulis = trumpink(o.modulis, 60), km = o.kilme && typeof o.kilme === "object" ? o.kilme : {};
    var pak = pakeitimai(buves, n), pakeisti = {};
    pak.forEach(function (p) {
      pakeisti[p.l] = true;
      if (p.l === "veiksmai") return;
      var ki = kilmesIrasas(km[p.l], laukoS, modulis, dabar);
      if (ki.saltinis !== saltinis) p.s = ki.saltinis;          // kas pakeitė (ir ištrynė) lauką, kai ne įrašo šaltinis
      if (tusciaIst(p.l, n[p.l])) delete n.kilme[p.l]; else n.kilme[p.l] = ki;
    });
    Object.keys(km).forEach(function (f) {      // nepakeistas laukas, kurio šaltinis paduotas aiškiai - šaltinis patvirtintas
      if (pakeisti[f] || f === "veiksmai" || ISTORIJOS_LAUKAI.indexOf(f) < 0 || tusciaIst(f, n[f])) return;
      n.kilme[f] = kilmesIrasas(km[f], laukoS, modulis, dabar);
    });
    var veiksmas = !buves ? "sukurta" : buves.archyvuota !== n.archyvuota ? (n.archyvuota ? "archyvuota" : "grazinta") : "pakeista";
    if (pak.length || veiksmas !== "pakeista") {
      var e = { laikas: dabar, saltinis: saltinis, veiksmas: veiksmas, laukai: pak };
      if (modulis) e.modulis = modulis;
      pridekIstorija(n, e);
    }
    var rasta = false;
    var sarasas = irasas.korteles.map(function (x) {
      if (x && x.id === n.id) { rasta = true; return n; }
      return x;
    });
    if (!rasta) sarasas.push(n);
    var w = global.GP_SAUGYKLA.rasyk(RAKTAS, { schema: Math.max(SCHEMA, irasas.schema || 0), korteles: sarasas }, { saugykla: saug(o) });
    if (!w.ok) return { ok: false, r: w };
    return { ok: true, kortele: n, nauja: !rasta, pakeista: pak.map(function (p) { return p.l; }) };
  }

  /* Pirkimo bylos importas (2026-11-14, krypties 1.3; failą skaito shared/pirkimo-byla.js): kortelė įrašoma tokia, kokia faile - su jos
     istorija, kilme ir peržiūros žymomis (normalizuok - nepatikimi duomenys), ne per issaugok skirtumą (kitaip istorija prasidėtų iš naujo), ir
     istorijoje pridedamas įrašas „importuota“ su failo vardu. o.naujas - kaip nauja kortelė (naujas id); kitaip to paties id kortelė
     pakeičiama (sprendžia žmogus kortelių puslapyje). Neperskaitoma saugykla neperrašoma. -> { ok, kortele, nauja } | { ok: false, r } */
  function importuok(k, o) {
    o = o || {};
    if (pavyzdys()) return pavyzdzioAtsakymas();
    if (!global.GP_SAUGYKLA) return { ok: false, r: { ok: false, kodas: "neprieinama", klaida: "shared/saugykla.js neprijungtas" } };
    var n = normalizuok(k);
    if (!n || !tekstas(n.pavadinimas)) return { ok: false, r: { ok: false, kodas: "kita", klaida: "kortelė be pavadinimo" } };
    var r = global.GP_SAUGYKLA.skaityk(RAKTAS, { saugykla: saug(o), tikrink: sandara });
    if (r.busena === "sugadinta" || r.busena === "neprieinama") return { ok: false, r: r };
    var irasas = r.busena === "yra" ? r.reiksme : { schema: SCHEMA, korteles: [] };
    var dabar = new Date().toISOString();
    if (o.naujas) n.id = naujasId();
    n.atnaujinta = dabar;
    if (n.atnaujinta < n.sukurta) n.sukurta = dabar;
    n.istorija = n.istorija.slice();
    var e = { laikas: dabar, saltinis: "byla", veiksmas: "importuota", laukai: [] };
    if (tekstas(o.failas)) e.failas = trumpink(o.failas, 200);
    n.istorija.push(e);
    if (n.istorija.length > ISTORIJOS_RIBA) { n.istorijaPraleista += n.istorija.length - ISTORIJOS_RIBA; n.istorija = n.istorija.slice(-ISTORIJOS_RIBA); }
    var rasta = false;
    var sarasas = irasas.korteles.map(function (x) { if (x && x.id === n.id) { rasta = true; return n; } return x; });
    if (!rasta) sarasas.push(n);
    var w = global.GP_SAUGYKLA.rasyk(RAKTAS, { schema: Math.max(SCHEMA, irasas.schema || 0), korteles: sarasas }, { saugykla: saug(o) });
    if (!w.ok) return { ok: false, r: w };
    return { ok: true, kortele: n, nauja: !rasta };
  }

  /* Sugadintas kortelių įrašas (2026-11-06): pradėti nuo tuščio sąrašo galima tik tada, kai sugadinta reikšmė jau nukopijuota
     atskirai (GP_SAUGYKLA „<raktas>.sugadinta-<data>“ - ją išsaugo atsarginė kopija). Grąžina { ok } arba { ok: false, kodas, r }. */
  function pradekIsNaujo(o) {
    o = o || {};
    if (pavyzdys()) return { ok: false, kodas: "pavyzdys", r: pavyzdzioAtsakymas().r };
    if (!global.GP_SAUGYKLA) return { ok: false, kodas: "neprieinama" };
    var r = global.GP_SAUGYKLA.skaityk(RAKTAS, { saugykla: saug(o), tikrink: sandara });
    if (r.busena !== "sugadinta") return { ok: false, kodas: r.busena, r: r };
    if (!r.kopija) return { ok: false, kodas: "be-kopijos", r: r };
    var w = global.GP_SAUGYKLA.rasyk(RAKTAS, { schema: SCHEMA, korteles: [] }, { saugykla: saug(o) });
    return w.ok ? { ok: true, kopija: r.kopija } : { ok: false, kodas: "rasymas", r: w };
  }

  /* Pirkimo grafikas (2026-11-09, naudotojo „Pradėkime nuo grafiko datų į kortelę ir SPS“; kelio per modulius patikra: grafiką buvo galima
     tik atspausdinti, todėl jo datos nepateko nei į kortelę, nei į SPS). Sudaro PP-graphs, įrašo tik žmogaus veiksmu (irasykGrafika),
     PP-salygos įterpia vykdymo etapus į SPS skyrių „Preliminarus pirkimo procedūrų vykdymo grafikas“.
       { sudaryta: ISO, budas: GP_METHODS id, metai: standartinių trukmių metai | null, pradzia: "YYYY-MM-DD",
         etapai: [{ kodas, pavadinimas, stadija: "pasirengimas" | "vykdymas", nuo: "YYYY-MM-DD" | "", iki: "YYYY-MM-DD" | "", vidinis: true (tik vidiniam) }] }
     Netinkama sandara - null (nenurodyta); etapas be pavadinimo ar su netikra data - be tos datos. */
  var GRAFIKO_STADIJOS = ["pasirengimas", "vykdymas"];
  function grafikoForma(g) {
    if (!g || typeof g !== "object" || !Array.isArray(g.etapai)) return null;
    var data = function (v) { v = tekstas(v); return /^\d{4}-\d{2}-\d{2}$/.test(v) && arData(v) ? v : ""; };
    var etapai = g.etapai.slice(0, 60).filter(function (e) { return e && typeof e === "object" && tekstas(e.pavadinimas); }).map(function (e) {
      var x = { kodas: tekstas(e.kodas).slice(0, 20), pavadinimas: tekstas(e.pavadinimas).slice(0, 200),
        stadija: GRAFIKO_STADIJOS.indexOf(e.stadija) >= 0 ? e.stadija : "", nuo: data(e.nuo), iki: data(e.iki) };
      if (e.vidinis === true) x.vidinis = true;      // tiekėjams nerodomas (2026-12-22): PP-salygos į SPS neįterpia
      return x;
    });
    if (!etapai.length) return null;
    var m = sveikas(g.metai);
    return { sudaryta: tekstas(g.sudaryta), budas: tekstas(g.budas), metai: m && m > 2000 && m < 2100 ? m : null, pradzia: data(g.pradzia), etapai: etapai };
  }
  /* Antra vieta (po pridekVeiksmus), kur modulis keičia esamą kortelę: tik grafikas ir, jei paduota, planuojamos paskelbimo ir sutarties
     sudarymo datos (`datos`: { paskelbimas, sutartiesData }; "" - nekeisti). Kiti laukai neliečiami. Kviečiama tik žmogui patvirtinus. */
  function irasykGrafika(id, grafikas, datos, o) {
    if (pavyzdys()) return pavyzdzioAtsakymas();
    var k = gauk(id, o);
    if (!k) return { ok: false, r: { ok: false, kodas: "kita", klaida: "kortelė nerasta" } };
    var g = grafikoForma(grafikas);
    if (!g) return { ok: false, r: { ok: false, kodas: "kita", klaida: "grafike nėra etapų" } };
    k.grafikas = g;
    var palikta = [];
    ["paskelbimas", "sutartiesData"].forEach(function (f) {
      var v = datos && tekstas(datos[f]);
      if (!(v && /^\d{4}-\d{2}-\d{2}$/.test(v) && arData(v))) return;
      if (k[f] && k[f] !== v && grafikasNekeicia(k, f)) { palikta.push({ laukas: f, kortele: k[f], grafike: v }); return; }
      k[f] = v;
    });
    var r = issaugok(k, su(o, { saltinis: "pp-graphs" }));
    if (r && typeof r === "object") r.palikta = palikta;
    return r;
  }
  /* Kurios kortelės datos jau įvykusios ir grafikas jų nekeičia (2026-12-07, ketvirtas pilotas: grafiko įrašymas į kortelę su būsena
     „Sudaryta sutartis“ perrašė tikrą sutarties datą planuojama). Sutartis sudaryta - sutarties data; paskelbtas, vertinamas ar sutartis -
     paskelbimo data. Tuščia data pildoma, kaip iki šiol. */
  var GRAFIKAS_NEKEICIA = { sutartiesData: ["sutartis"], paskelbimas: ["paskelbtas", "vertinamas", "sutartis"] };
  function grafikasNekeicia(k, f) { return !!(k && GRAFIKAS_NEKEICIA[f] && GRAFIKAS_NEKEICIA[f].indexOf(k.busena) >= 0); }

  /* Pasiūlymų vertinimo metodika (2026-11-13, naudotojo sprendimas: ekonominio naudingumo skaičiuoklės kriterijų rinkinys perduodamas į
     pirkimo kortelę ir Pirkimo sąlygų generatorių automatiškai - iki tol Word priedą generatoriuje reikėjo įkelti ranka). Sudaro skaičiuoklė,
     įrašo tik žmogaus veiksmu (irasykVertinima); PP-salygos iš jos nustato SPS vertinimo kriterijų ir sudaro priedą su galutiniu numeriu.
       { sudaryta: ISO, saltinis, kriterijus: SPRENDIMAI.kriterijus id | "", kriterijai: [{ zymuo, pavadinimas, svoris | null, skale, minBalas }] (du paskutiniai neprivalomi),
         minKokybe: skaičius | null, priedas: { priedas, pavadinimas, pirkimas, blokai: [...] } - priedo turinys (shared/vertinimo-priedas.js) }
     Čia tikrinama tik sandara ir dydis (priedo blokus pagal savo taisykles tikrina juos naudojantis modulis - GP_VERTINIMO_PRIEDAS.forma);
     netinkama sandara - null (nenurodyta). */
  var VERTINIMO_DYDIS = 200000;          // priedo turinio riba ženklais (įprastas priedas - keli tūkstančiai)
  /* Kriterijus; ekspertinio kriterijaus skalė ir mažiausias priimtinas balas (penktas pilotas 2026-12-14) - tik kai riba nustatyta, kitaip laukų nėra */
  function kriterijausForma(x) {
    var k = { zymuo: tekstas(x.zymuo).slice(0, 8), pavadinimas: tekstas(x.pavadinimas).slice(0, 300), svoris: skaicius(x.svoris) };
    var s = skaicius(x.skale), m = skaicius(x.minBalas);
    if (s !== null && s > 0 && m !== null && m > 0 && m <= s) { k.skale = s; k.minBalas = m; }
    return k;
  }
  var KAINOS_FORMULES = ["pmin", "maxmin", "telgen", "kok_kaina"];
  function vertinimoForma(v) {
    if (!v || typeof v !== "object" || !Array.isArray(v.kriterijai)) return null;
    var kr = v.kriterijai.slice(0, 20).filter(function (x) { return x && typeof x === "object" && tekstas(x.pavadinimas); }).map(function (x) {
      return kriterijausForma(x);
    });
    if (!kr.length) return null;
    var kod = tekstas(v.kriterijus), min = skaicius(v.minKokybe), pr = null;
    if (v.priedas && typeof v.priedas === "object" && Array.isArray(v.priedas.blokai) && v.priedas.blokai.length) {
      try { if (JSON.stringify(v.priedas).length <= VERTINIMO_DYDIS) pr = JSON.parse(JSON.stringify(v.priedas)); } catch (e) { pr = null; }
    }
    var out = { sudaryta: tekstas(v.sudaryta), saltinis: tekstas(v.saltinis).slice(0, 60),
      kriterijus: SPRENDIMAI.kriterijus.some(function (x) { return x.id === kod; }) ? kod : "",
      kriterijai: kr, minKokybe: min !== null && min > 0 ? min : null, priedas: pr };
    // kainos balų formulė (2026-12-21): derybų įrankis kitaip skaičiuoja tik pagal mažiausios kainos formulę - kad galėtų įspėti
    if (KAINOS_FORMULES.indexOf(tekstas(v.formule)) >= 0) out.formule = tekstas(v.formule);
    // Pirkimo objekto dalys (nuo 2026-11-13): kai dalims nustatyti atskiri kriterijų rinkiniai - kiekvienos dalies kriterijus ir kriterijai
    // (bent dvi tinkamos dalys, ne daugiau kaip 12; kitaip lauko nėra). Bendras `kriterijus` tada gali būti tuščias - dalių kriterijai skiriasi.
    if (Array.isArray(v.dalys) && v.dalys.length >= 2) {
      var dal = v.dalys.slice(0, 12).filter(function (x) { return x && typeof x === "object" && Array.isArray(x.kriterijai); }).map(function (x) {
        var dk = tekstas(x.kriterijus), dm = skaicius(x.minKokybe);
        return { nr: tekstas(x.nr).slice(0, 8), pavadinimas: tekstas(x.pavadinimas).slice(0, 200),
          kriterijus: SPRENDIMAI.kriterijus.some(function (y) { return y.id === dk; }) ? dk : "",
          kriterijai: x.kriterijai.slice(0, 20).filter(function (y) { return y && typeof y === "object" && tekstas(y.pavadinimas); }).map(function (y) {
            return kriterijausForma(y); }),
          minKokybe: dm !== null && dm > 0 ? dm : null };
      }).filter(function (x) { return x.kriterijai.length; });
      if (dal.length >= 2) out.dalys = dal;
    }
    return out;
  }
  /* Įrašymo laiko žyma (ISO, UTC) -> vietinė data „YYYY-MM-DD“: UTC data naktį (00-03 val. Lietuvos laiku) būtų vakarykštė */
  function irasoData(iso) {
    var d = new Date(iso);
    if (!iso || isNaN(d)) return "";
    var p2 = function (n) { return (n < 10 ? "0" : "") + n; };
    return d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate());
  }
  /* Trečia vieta (po pridekVeiksmus ir irasykGrafika), kur modulis keičia esamą kortelę: tik vertinimo metodika ir, jei ji nurodo, vertinimo
     kriterijus (kortelės sprendimas `kriterijus` - kad jis neprieštarautų metodikai). Kiti laukai neliečiami. Kviečiama tik žmogui patvirtinus. */
  function irasykVertinima(id, vertinimas, o) {
    if (pavyzdys()) return pavyzdzioAtsakymas();
    var k = gauk(id, o);
    if (!k) return { ok: false, r: { ok: false, kodas: "kita", klaida: "kortelė nerasta" } };
    var v = vertinimoForma(vertinimas);
    if (!v) return { ok: false, r: { ok: false, kodas: "kita", klaida: "vertinimo metodikoje nėra kriterijų" } };
    k.vertinimas = v;
    if (v.kriterijus) k.kriterijus = v.kriterijus;
    return issaugok(k, su(o, { saltinis: "pp-cost-benefit" }));
  }
  /* Vertinimo metodikos pašalinimas iš kortelės (kortelių puslapio mygtukas; vertinimo kriterijus lieka - tai atskiras kortelės sprendimas) */
  function salinkVertinima(id, o) {
    if (pavyzdys()) return pavyzdzioAtsakymas();
    var k = gauk(id, o);
    if (!k) return { ok: false, r: { ok: false, kodas: "kita", klaida: "kortelė nerasta" } };
    k.vertinimas = null;
    return issaugok(k, su(o, { saltinis: "korteliu-puslapis", laukoSaltinis: "ranka" }));
  }

  /* Derybų apimtis pagal pirkimo sąlygas (2026-12-05, naudotojo „pradėkime“, VP PRO siūlymas „derybų krepšelis“: pirkimo sąlygų ir derybų
     įrankiai nebuvo susieti, todėl derybų strategijoje nebuvo matyti, dėl ko pirkimo sąlygos leidžia derėtis). Sudaro pirkimo sąlygų įrankis
     iš savo atsakymų, įrašo tik žmogui paspaudus (irasykDerybas); derybų įrankis rodo strategijoje ir parodo mainus, kurie išeina už apimties.
       { sudaryta: ISO, vykdomos: true | false, apimtis: APIMTYS id | "" (1 žingsnio „Dėl ko bus deramasi?“),
         salygos: SPS tekstas po „derėsis dėl šių sąlygų:“, punktai: sutarties specialiųjų sąlygų punktai, kurių korekcijas tiekėjai gali siūlyti (derybų forma) }
     Be loginės `vykdomos` - null (nenurodyta). Kai derybos nevykdomos, apimtis ir tekstai tušti. */
  var APIMTYS = [
    { id: "kaina", lt: "Tik dėl Pasiūlymo kainos", en: "Tender price only" },
    { id: "kaina_kitos", lt: "Dėl kainos ir kitų pasiūlymo sąlygų", en: "Price and other tender terms" },
    { id: "kita", lt: "Kita (platesnė) apimtis", en: "Other (wider) scope" }
  ];
  function derybuForma(d) {
    if (!d || typeof d !== "object" || Array.isArray(d) || typeof d.vykdomos !== "boolean") return null;
    var ap = tekstas(d.apimtis), su0 = tekstas(d.sudaryta).slice(0, 40);
    if (!d.vykdomos) return { sudaryta: su0, vykdomos: false, apimtis: "", salygos: "", punktai: "" };
    return { sudaryta: su0, vykdomos: true, apimtis: APIMTYS.some(function (x) { return x.id === ap; }) ? ap : "",
      salygos: tekstas(d.salygos).replace(/\s+/g, " ").slice(0, 1000), punktai: tekstas(d.punktai).replace(/\s+/g, " ").slice(0, 300) };
  }
  /* Derybų rezultatai (2026-12-07, ketvirto piloto likučiai, naudotojo „Taip, pradėkime ... likučius“): ketvirtame pilote derybų įrankio
     rezultatai į kortelę pateko tik kaip rekomenduoti veiksmai (tekstas), todėl protokolų įrankis jų negalėjo pasiūlyti derybų protokole ir
     galutinių pasiūlymų formose. Sudaro derybų įrankis (paskutinis užfiksuotas kiekvieno tiekėjo siūlymas), įrašo tik žmogui paspaudus
     (irasykDerybas su `rezultatai`), protokolų įrankis siūlo kaip „Siūloma (nepatvirtinta)“, tiekėjus sieja pagal pavadinimą.
       { sudaryta: ISO, tiekejai: [{ pavadinimas: įmonės pavadinimas, kaip įvedė naudotojas, suma: EUR be PVM | null,
         data: "YYYY-MM-DD" | "" (kada užfiksuotas siūlymas), raundas: kelintas derybų su tiekėju raundas | null,
         dalis: pirkimo objekto dalies numeris (1, 2, ...) - tik kai pirkimas skaidomas į dalis (2026-12-23) }] }
     Tik įmonės pavadinimas ir siūlymas - kontaktų ir asmenų vardų laukas neturi (nežinomi laukai nepaliekami). Be tiekėjų - null. */
  function derybuRezultatuForma(r) {
    if (!r || typeof r !== "object" || Array.isArray(r) || !Array.isArray(r.tiekejai)) return null;
    var tiek = r.tiekejai.slice(0, 200).filter(function (x) { return x && typeof x === "object" && tekstas(x.pavadinimas); }).map(function (x) {
      var sm = skaicius(x.suma), rd = sveikas(x.raundas), dn = sveikas(x.dalis);
      var e = { pavadinimas: tekstas(x.pavadinimas).replace(/\s+/g, " ").slice(0, 200), suma: sm > 0 ? Math.round(sm * 100) / 100 : null,
        data: dataReiksme(x.data), raundas: rd > 0 && rd < 1000 ? rd : null };
      if (dn > 0 && dn < 100) e.dalis = dn;
      return e;
    });
    return tiek.length ? { sudaryta: tekstas(r.sudaryta).slice(0, 40), tiekejai: tiek } : null;
  }
  /* Ketvirta vieta (po pridekVeiksmus, irasykGrafika ir irasykVertinima), kur įrankis keičia esamą kortelę: tik derybų apimtis (pirkimo
     sąlygų įrankis) arba, kai paduota `{ rezultatai }`, tik derybų rezultatai (derybų įrankis, 2026-12-07). Abu kartu - klaida: jų šaltiniai
     skirtingi. Rezultatų sąrašas keičiamas visas (įrašius dar kartą atnaujinama, ne dubliuojama); `pasalinti` - ankstesni tiekėjai, kurių
     naujame sąraše nėra (įrankis juos parodo). Kai rezultatai nurodyti dalimis (`dalis`, 2026-12-23), keičiamos tik tos dalys, kurios yra
     naujame sąraše - kitų dalių rezultatai lieka (iki tol antros dalies derybos ištrindavo pirmos). Tas pats turinys (be įrašymo laiko) - neįrašoma (`nepakeista`), kad istorijoje nebūtų tuščių
     įrašų. Kviečiama tik žmogui paspaudus. */
  function irasykDerybas(id, derybos, o) {
    if (pavyzdys()) return pavyzdzioAtsakymas();
    var k = gauk(id, o);
    if (!k) return { ok: false, r: { ok: false, kodas: "kita", klaida: "kortelė nerasta" } };
    if (derybos && typeof derybos === "object" && "rezultatai" in derybos) {
      if ("vykdomos" in derybos) return { ok: false, r: { ok: false, kodas: "kita", klaida: "derybų apimtis ir rezultatai įrašomi atskirai" } };
      var rz = derybuRezultatuForma(derybos.rezultatai);
      if (!rz) return { ok: false, r: { ok: false, kodas: "kita", klaida: "nėra tiekėjų derybų rezultatų" } };
      var buvo = k.derybuRezultatai, keiciamos = {}, liko = [];
      rz.tiekejai.forEach(function (x) { if (x.dalis) keiciamos[x.dalis] = true; });
      if (buvo && rz.tiekejai.every(function (x) { return x.dalis; })) liko = buvo.tiekejai.filter(function (x) { return x.dalis && !keiciamos[x.dalis]; });
      if (liko.length) rz.tiekejai = rz.tiekejai.concat(liko).sort(function (a, b) { return a.dalis - b.dalis; });
      var rb = function (x) { return x ? JSON.stringify(x.tiekejai) : ""; };
      if (rb(buvo) === rb(rz)) return { ok: true, kortele: k, nauja: false, pakeista: [], nepakeista: true, pasalinti: [] };
      var raktas = function (x) { return (x.dalis || 0) + "|" + x.pavadinimas; }, nauji = rz.tiekejai.map(raktas);
      var pasalinti = buvo ? buvo.tiekejai.filter(function (x) { return nauji.indexOf(raktas(x)) < 0; }).map(function (x) { return x.pavadinimas + (x.dalis ? " (" + x.dalis + " dalis)" : ""); }) : [];
      if (!rz.sudaryta) rz.sudaryta = new Date().toISOString();
      k.derybuRezultatai = rz;
      var rr = issaugok(k, su(o, { saltinis: "pp-negotiation" }));
      if (rr.ok) rr.pasalinti = pasalinti;
      return rr;
    }
    var d = derybuForma(derybos);
    if (!d) return { ok: false, r: { ok: false, kodas: "kita", klaida: "nenurodyta, ar derybos vykdomos" } };
    var be = function (x) { return x ? JSON.stringify([x.vykdomos, x.apimtis, x.salygos, x.punktai]) : ""; };
    if (be(k.derybos) === be(d)) return { ok: true, kortele: k, nauja: false, pakeista: [], nepakeista: true };
    if (!d.sudaryta) d.sudaryta = new Date().toISOString();
    k.derybos = d;
    return issaugok(k, su(o, { saltinis: "pp-salygos" }));
  }

  /* Žaliojo pirkimo sprendimas (2026-12-21, žaliųjų reikalavimų įrankio 2 etapas). Sudaro techninės specifikacijos įrankio vedlys pagal žmogaus
     atsakymus (shared/zalieji.js), įrašo tik žmogui paspaudus. Audito pėdsakui išsaugomi atsakymai, aprašo redakcija ir santrauka tokia, kokia
     buvo sprendžiant: vėliau pasikeitus taisyklėms ji neperskaičiuojama.
       { sudaryta: ISO, redakcija: "YYYY-MM-DD" (kokia aprašo redakcija taikyta), kelias: "4.1" | ... | "" , isimtis: kodas | "",
         sarase: "taip" | "ne" | "", rinkiniai: [produktų grupių kodai], principai: ["4.4.4.1", ...], kriterijai: [paties pirkėjo nustatyti],
         pagrindimas: tekstas, dalis: procentai | null, energija: [prekių sąrašo numeriai], budas, bvpz (kam spręsta), santrauka: { lt, en } }
     Galioja tik su keliu arba išimtimi (ne abiem) ir santrauka - kitaip null. */
  function kodai(v, riba) {
    return (Array.isArray(v) ? v : []).map(function (x) { return tekstas(x); })
      .filter(function (x, i, a) { return /^[\p{L}\d_.¹²-]{1,40}$/u.test(x) && a.indexOf(x) === i; }).slice(0, riba);
  }
  function kriterijuSarasas(x) {
    return (Array.isArray(x) ? x : []).map(function (y) { return tekstas(y).replace(/\s+/g, " ").slice(0, 500); }).filter(Boolean).slice(0, 30);
  }
  function zaliojoForma(z) {
    if (!z || typeof z !== "object" || Array.isArray(z)) return null;
    var kelias = tekstas(z.kelias), isimtis = tekstas(z.isimtis), sn = z.santrauka && typeof z.santrauka === "object" ? z.santrauka : {};
    if (!/^4\.\d(\.\d)?$/.test(kelias)) kelias = "";
    if (!/^[a-z_]{1,40}$/.test(isimtis)) isimtis = "";
    var lt = tekstas(sn.lt).replace(/\s+/g, " ").slice(0, 600), en = tekstas(sn.en).replace(/\s+/g, " ").slice(0, 600);
    if (!kelias === !isimtis || !lt) return null;
    var dl = z.dalis === null || z.dalis === undefined || z.dalis === "" ? null : Number(z.dalis);
    return { sudaryta: tekstas(z.sudaryta).slice(0, 40), redakcija: dataReiksme(z.redakcija), kelias: kelias, isimtis: isimtis,
      sarase: z.sarase === "taip" || z.sarase === "ne" ? z.sarase : "", rinkiniai: kodai(z.rinkiniai, 30), principai: kodai(z.principai, 10),
      kriterijai: kriterijuSarasas(z.kriterijai), sutarties: kriterijuSarasas(z.sutarties), vadybaTs: z.vadybaTs === true,
      pagrindimas: tekstas(z.pagrindimas).slice(0, 1000), dalis: dl > 0 && dl <= 100 ? dl : null,
      energija: (Array.isArray(z.energija) ? z.energija : []).map(Number).filter(function (x, i, a) { return x > 0 && x < 1000 && x % 1 === 0 && a.indexOf(x) === i; }).slice(0, 40),
      budas: tekstas(z.budas).slice(0, 20), bvpz: tekstas(z.bvpz).slice(0, 60), tipas: /^(prekes|paslaugos|darbai)$/.test(z.tipas) ? z.tipas : "",
      kuroPriezastis: /^[a-z_]{1,20}$/.test(z.kuroPriezastis) ? z.kuroPriezastis : "", santrauka: { lt: lt, en: en || lt } };
  }
  /* Kartu nustatomas ir kortelės atsakymas „Žaliasis pirkimas“: kelias - „taip“, pareigos išimtis - „ne“. Tas pats sprendimas dar kartą
     (be įrašymo laiko) - neįrašoma (`nepakeista`). */
  function irasykZaliaji(id, sprendimas, o) {
    if (pavyzdys()) return pavyzdzioAtsakymas();
    var k = gauk(id, o);
    if (!k) return { ok: false, r: { ok: false, kodas: "kita", klaida: "kortelė nerasta" } };
    var z = zaliojoForma(sprendimas);
    if (!z) return { ok: false, r: { ok: false, kodas: "kita", klaida: "žaliojo pirkimo sprendimas neužbaigtas" } };
    var be = function (x) { return x ? JSON.stringify(Object.assign({}, x, { sudaryta: "" })) : ""; }, ats = z.kelias ? "taip" : "ne";
    if (be(k.zaliasisSprendimas) === be(z) && k.zaliasis === ats) return { ok: true, kortele: k, nauja: false, pakeista: [], nepakeista: true };
    if (!z.sudaryta) z.sudaryta = new Date().toISOString();
    k.zaliasisSprendimas = z;
    k.zaliasis = ats;
    return issaugok(k, su(o, { saltinis: "pp-ts" }));
  }

  /* Panašios viešos sutartys (2027-01-01, naudotojo „Taip, pradėkite“): shared/panasios-sutartys.js siūlo pagal pirkimo pavadinimą, į kortelę
     įrašoma tik tai, ką žmogus pažymėjo. Naudoja vertės pagrindimo lapas, kvalifikacijos ir techninės specifikacijos įrankiai. Saugoma tik vieša
     informacija; verte - kaip paskelbta (dažniausiai su PVM ir dažnai didžiausia leistina suma, ne laimėjusio pasiūlymo kaina). */
  var PANASIU_RIBA = 20;
  function panasiuForma(p) {
    if (!p || typeof p !== "object" || Array.isArray(p) || !Array.isArray(p.sutartys)) return null;
    function kodas(x) { x = tekstas(x); return /^\d{7,9}$/.test(x) ? x : ""; }
    function imone(x) { return { kodas: kodas(x.kodas), pav: tekstas(x.pav).replace(/\s+/g, " ").slice(0, 300) }; }
    var mat = {}, s = [];
    p.sutartys.forEach(function (x) {
      if (!x || typeof x !== "object" || s.length >= PANASIU_RIBA) return;
      var id = tekstas(x.id), pav = tekstas(x.pav).replace(/\s+/g, " ").slice(0, 500), v = skaicius(x.verte);
      if (!/^\d{1,18}$/.test(id) || mat[id] || !pav) return;
      mat[id] = 1;
      s.push({ id: id, nr: tekstas(x.nr).slice(0, 200), pirkimoNr: tekstas(x.pirkimoNr).slice(0, 60), pav: pav, verte: v > 0 ? v : null, abejotina: x.abejotina === true,
        sudaryta: dataReiksme(x.sudaryta), galioja: dataReiksme(x.galioja), sava: x.sava === true, pakeitimu: Math.max(0, sveikas(x.pakeitimu) || 0),
        pirkejas: x.pirkejas && typeof x.pirkejas === "object" && tekstas(x.pirkejas.pav) ? imone(x.pirkejas) : null,
        tiekejai: (Array.isArray(x.tiekejai) ? x.tiekejai : []).filter(function (t) { return t && typeof t === "object" && kodas(t.kodas) && tekstas(t.pav); }).slice(0, 20).map(imone) });
    });
    return s.length ? { sudaryta: tekstas(p.sudaryta).slice(0, 40), sutartys: s } : null;
  }

  /* Numatoma vertė iš vertės pagrindimo lapo (2026-12-08, PP-plan/vertes-pagrindimas.html; naudotojo sprendimas „Kurti lapą be DI“). Įrašo tik
     žmogaus veiksmu: lape užfiksuota vertė ir skaičiavimo santrauka - lauko kilmės citata (šaltinis pp-plan, modulis „Vertės pagrindimo lapas“).
     Kiti įrankiai esamą kortelės vertę keičia tik šiuo keliu (kitaip pildo tik tuščius laukus); pakeitimas matomas istorijoje ir poveikio
     pranešimuose. Ta pati vertė - kilmė atnaujinama (patvirtintas naujas skaičiavimas), istorijoje įrašo nėra.
     o.dalys (2026-12-08, B8): [{ pavadinimas, verte }] - pirkimas dalimis, bent dvi dalys, kiekvienos vertė > 0, suma lygi vertei (centais);
     įrašomos į `dalys` (tos pačios dalies, t. y. to paties numerio ir pavadinimo, kiti laukai paliekami).
     -> issaugok rezultatas su buvo (ankstesnė vertė) | { ok: false, r } */
  function irasykVerte(id, verte, o) {
    if (pavyzdys()) return pavyzdzioAtsakymas();
    o = o || {};
    var k = gauk(id, o);
    if (!k) return { ok: false, r: { ok: false, kodas: "kita", klaida: "kortelė nerasta" } };
    var v = skaicius(verte);
    if (!(v > 0)) return { ok: false, r: { ok: false, kodas: "kita", klaida: "vertė turi būti didesnė už nulį" } };
    var vc = Math.round(v * 100), dalys = null;
    if (o.dalys != null) {
      var dl = Array.isArray(o.dalys) ? o.dalys.map(function (d) { d = d || {}; var x = skaicius(d.verte); return { pavadinimas: tekstas(d.pavadinimas), c: x > 0 ? Math.round(x * 100) : 0 }; }) : [];
      if (dl.length < 2 || dl.some(function (d) { return !d.pavadinimas || !(d.c > 0); }) || dl.reduce(function (a, d) { return a + d.c; }, 0) !== vc)
        return { ok: false, r: { ok: false, kodas: "kita", klaida: "dalių vertės netinka (bent dvi dalys su pavadinimais ir vertėmis, jų suma lygi vertei)" } };
      var sen = Array.isArray(k.dalys) ? k.dalys : [];
      dalys = dl.map(function (d, i) { return Object.assign({}, sen[i] && tekstas(sen[i].pavadinimas) === d.pavadinimas ? sen[i] : {}, { pavadinimas: d.pavadinimas, verte: d.c / 100 }); });
    }
    var buvo = k.verte, kl = { verte: { saltinis: "pp-plan", modulis: "Vertės pagrindimo lapas", citata: tekstas(o.citata) } };
    k.verte = vc / 100;
    if (dalys) { k.dalys = dalys; kl.dalys = { saltinis: "pp-plan", modulis: "Vertės pagrindimo lapas", citata: tekstas(o.citata) }; }
    var r = issaugok(k, { saugykla: o.saugykla, saltinis: "pp-plan", modulis: "Vertės pagrindimo lapas", kilme: kl });
    if (r && r.ok) r.buvo = buvo;
    return r;
  }

  /* Įrankio rekomenduoti veiksmai kortelėje (2026-10-06, naudotojo sprendimas: „Priskirti pirkimui“ - į bendrą kortelę, ne į modulio
     saugyklą). Vienintelė vieta, kur modulis keičia esamą kortelę, ir tik šį lauką: veiksmas atpažįstamas pagal `raktas`
     (pvz., „pp-market-kpi:programine:red:0“) - esamas atnaujinamas (būsena, tekstas), naujas pridedamas; kiti laukai neliečiami.
     Kviečiama tik žmogui paspaudus „Įrašyti į kortelę“. o.salink (2026-12-03) - to paties įrankio veiksmų raktai, kuriuos naujieji pakeičia
     (pvz., kitos rinkos apžvalga); kito įrankio įrašai nešalinami. */
  function pridekVeiksmus(id, veiksmai, o) {
    if (pavyzdys()) return pavyzdzioAtsakymas();
    var k = gauk(id, o);
    if (!k) return { ok: false, r: { ok: false, kodas: "kita", klaida: "kortelė nerasta" } };
    var esami = Array.isArray(k.veiksmai) ? k.veiksmai.slice() : [];
    var dabar = new Date().toISOString(), prideta = 0, atnaujinta = 0;
    var vs = (veiksmai || []).map(function (v) { return v && tekstas(v.saltinis); }).filter(Boolean)[0] || "";
    var salink = o && Array.isArray(o.salink) ? o.salink : [], pries = esami.length;
    if (salink.length && vs) esami = esami.filter(function (e) { return !(e && salink.indexOf(e.raktas) >= 0 && e.saltinis === vs); });
    var salinta = pries - esami.length;
    (veiksmai || []).forEach(function (v) {
      if (!v || !tekstas(v.raktas)) return;
      var n = { raktas: tekstas(v.raktas), saltinis: tekstas(v.saltinis), tekstas: tekstas(v.tekstas), kontekstas: tekstas(v.kontekstas),
                atlikta: v.atlikta === true, data: dabar };
      var i = -1;
      esami.forEach(function (e, j) { if (e && e.raktas === n.raktas) i = j; });
      if (i >= 0) { n.data = esami[i].data || dabar; n.atnaujinta = dabar; esami[i] = n; atnaujinta++; }
      else { esami.push(n); prideta++; }
    });
    k.veiksmai = esami;
    var beSalink = su(o); delete beSalink.salink;
    var r = issaugok(k, su(beSalink, { saltinis: SALTINIAI[saltinioId(vs)] ? saltinioId(vs) : "modulis", modulis: SALTINIAI[saltinioId(vs)] ? "" : vs }));
    if (r.ok) { r.prideta = prideta; r.atnaujinta = atnaujinta; r.salinta = salinta; }
    return r;
  }

  /* Žmogus pažymi, kad kortelės pakeitimų poveikį rezultatui peržiūrėjo (2026-11-14, 1.2): rezultatas - „grafikas“, „vertinimas“,
     „veiksmai“ ar „juodrastis:<id>“. Keičiamas tik poveikisPerziureta (istorijos įrašo nėra). Kviečia tik kortelių puslapis. */
  function pazymekPerziureta(id, rezultatas, o) {
    if (pavyzdys()) return pavyzdzioAtsakymas();
    var k = gauk(id, o);
    if (!k) return { ok: false, r: { ok: false, kodas: "kita", klaida: "kortelė nerasta" } };
    if (!PERZIUROS_RAKTAS.test(String(rezultatas || ""))) return { ok: false, r: { ok: false, kodas: "kita", klaida: "nežinomas rezultatas" } };
    var x = {}; x[rezultatas] = new Date().toISOString();
    return issaugok(k, su(o, { saltinis: "korteliu-puslapis", perziureta: x }));
  }

  function archyvuok(id, taip, o) {
    if (pavyzdys()) return pavyzdzioAtsakymas();
    var k = gauk(id, o);
    if (!k) return { ok: false, r: { ok: false, kodas: "kita", klaida: "kortelė nerasta" } };
    k.archyvuota = taip !== false;
    return issaugok(k, su(o, { saltinis: "korteliu-puslapis", laukoSaltinis: "ranka" }));
  }

  /* ---------------------------------------------------------------- tikrinimas */
  var BVPZ = /^\d{8}-\d$/;
  var DATA = /^\d{4}-\d{2}-\d{2}$/;
  /* Tikra kalendorinė data (2026-02-30 - ne). */
  function arData(s) {
    if (!DATA.test(s)) return false;
    var d = new Date(s + "T00:00:00Z");
    return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
  }

  /* ---------------------------------------------------------------- kelių etapų terminai
     Ketvirtas pilotas 2026-12-07 (naudotojo „Taisyti visas“): skelbiamose derybose kortelėje buvo vienas laukas „Pasiūlymų ar paraiškų
     terminas“, todėl CVP IS galutinių pasiūlymų terminas (activeCycle 3) nepateko niekur, o įrankiai nežinojo, kurio etapo terminas
     įrašytas. pasiulymuTerminas lieka (suderinamumas, juo remiasi GP_TAISYKLES.terminas, eForms, „Mano pirkimai“) ir reiškia PIRMĄ
     terminą; pirminiuTerminas - pasiūlymų terminas po paraiškų (derybose ir inovacijų partnerystėje - pirminių pasiūlymų), galutiniuTerminas -
     galutinių pasiūlymų terminas. Kurie laukai taikomi ir kaip vadinami - pagal būdo procedūrą (GP_METHODS). Supaprastintos skelbiamos
     derybos - be paraiškų, pirmas terminas pirminių pasiūlymų (kaip GP_TAISYKLES `pirmasS`); neskelbiamos derybos ir mažos vertės skelbiama
     apklausa su derybomis - pirminiai ir galutiniai. Kiti būdai - vienas terminas, kaip iki šiol. */
  var TERMINU_LAUKAI = ["pasiulymuTerminas", "pirminiuTerminas", "galutiniuTerminas"];
  var TERMINU_PAV = {
    bendras: { lt: "Pasiūlymų ar paraiškų terminas", en: "Deadline for tenders or requests to participate" },
    paraiskos: { lt: "Paraiškų terminas", en: "Deadline for requests to participate" },
    pasiulymai: { lt: "Pasiūlymų terminas", en: "Tender deadline" },
    pirminiai: { lt: "Pirminių pasiūlymų terminas", en: "Initial tender deadline" },
    galutiniai: { lt: "Galutinių pasiūlymų terminas", en: "Final tender deadline" }
  };
  var TERMINU_ETAPAI = {
    ribotas: ["paraiskos", "pasiulymai"],
    skelb_derybos: ["paraiskos", "pirminiai", "galutiniai"],
    konkur_dialogas: ["paraiskos", "galutiniai"],
    inovac_partner: ["paraiskos", "pirminiai", "galutiniai"],
    neskelb_derybos: ["pirminiai", "galutiniai"]
  };
  /* Būdo terminų laukai iš eilės: [{ laukas, etapas, lt, en }]. Būdas nenurodytas ar vieno etapo - tik pasiulymuTerminas. */
  function terminuEtapai(budas) {
    var m = budas && global.GP_METHODS ? global.GP_METHODS.byId(budas) : null;
    var e = m ? TERMINU_ETAPAI[m.procedura] : null;
    if (m && m.procedura === "skelb_derybos" && m.rezimas === "supaprastintas") e = ["pirminiai", "galutiniai"];
    if (m && m.procedura === "mv_apklausa" && m.derybos === true) e = ["pirminiai", "galutiniai"];
    if (!e) e = ["bendras"];
    return e.map(function (x, i) {
      return { laukas: i === 0 ? "pasiulymuTerminas" : x === "galutiniai" ? "galutiniuTerminas" : "pirminiuTerminas", etapas: x, lt: TERMINU_PAV[x].lt, en: TERMINU_PAV[x].en };
    });
  }
  /* Termino lauko pavadinimas pagal kortelės būdą (laukas, kurio būdas nenumato, - bendru pavadinimu). */
  function terminoPav(laukas, budas, l) {
    var e = terminuEtapai(budas).filter(function (x) { return x.laukas === laukas; })[0];
    return e ? e[l || kalba()] : laukoPav(laukas, l);
  }
  /* VPT duomenų terminas, kai pirkimas jau tolesniame etape (GP_VPT.tolesnisEtapas: activeCycle >= 2 kelių etapų būde). GP_VPT.korteles
     jo pirmam terminui nesiūlo (žr. vpt-duomenys.js); čia jis priskiriamas tolesnio etapo laukui pagal būdo etapus: activeCycle n - n-tasis
     būdo terminas, daugiau etapų nei būdo terminų - paskutinis (galutinių). CVP IS duomenys etapo pavadinimo nesako, todėl pasiūlymas
     visada abejotinas - iš anksto nepažymimas, žmogus sutikrina su CVP IS kvietimu. Grąžina GP_VPT.korteles lauko formą arba null. */
  function terminasIsVpt(p, budas, l) {
    l = l || kalba();
    if (!p || !global.GP_VPT || !global.GP_VPT.tolesnisEtapas || !global.GP_VPT.tolesnisEtapas(p)) return null;
    var tm = typeof p.tenderSubmissionDeadline === "string" && /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}):\d{2}$/.exec(p.tenderSubmissionDeadline);
    if (!tm || !(p.activeCycle >= 2)) return null;
    var b = budas || (global.GP_VPT.budas && (global.GP_VPT.budas(p) || {}).id) || "";
    var et = terminuEtapai(b);
    if (et.length < 2) return null;
    var e = et[Math.min(p.activeCycle, et.length) - 1];
    if (e.laukas === "pasiulymuTerminas") return null;
    var n = p.activeCycle, pv = l === "en" ? e.en.toLowerCase() : e.lt.toLowerCase();
    return { laukas: e.laukas, reiksme: tm[1] + "T" + tm[2], citata: "tenderSubmissionDeadline: " + p.tenderSubmissionDeadline + "; activeCycle: " + n, abejotina: true,
      pastaba: l === "en"
        ? "According to CVP IS the procurement is at stage " + n + ", so this deadline is not the first-stage one - probably the " + pv + " (" + budoPav(b, "en") + "). CVP IS data do not name the stage: check the invitation in CVP IS."
        : "CVP IS duomenimis pirkimas jau " + n + " etape, todėl šis terminas - ne pirmo etapo, tikėtina, " + pv + " (" + budoPav(b, "lt") + "). CVP IS duomenys etapo nenurodo - sutikrinkite su kvietimu CVP IS." };
  }
  /* Vėliausias įrašytas terminas (būsenai „Paskelbtas“: kelių etapų pirkime praėjęs pirmas terminas dar nereiškia vertinimo). */
  function paskutinisTerminas(k) {
    for (var i = TERMINU_LAUKAI.length - 1; i >= 0; i--) if (/^\d{4}-\d{2}-\d{2}/.test(String(k[TERMINU_LAUKAI[i]] || ""))) return TERMINU_LAUKAI[i];
    return "";
  }

  /* Kliūtys išsaugoti: [{ laukas, zinute }]. Tuščias sąrašas - galima saugoti. */
  function tikrink(k, l) {
    l = l || kalba();
    var en = l === "en", out = [];
    var p = function (laukas, lt, eng) { out.push({ laukas: laukas, zinute: en ? eng : lt }); };
    if (!tekstas(k.pavadinimas)) p("pavadinimas", "Įrašykite pirkimo pavadinimą.", "Enter the procurement title.");
    if (k.verte != null && !(k.verte > 0)) p("verte", "Numatoma vertė turi būti didesnė už nulį (eurais be PVM).", "The value must be a positive amount in EUR excl. VAT.");
    if (tekstas(k.bvpz) && !BVPZ.test(tekstas(k.bvpz))) p("bvpz", "BVPŽ kodas rašomas taip: 12345678-9.", "Write the CPV code like 12345678-9.");
    if (tekstas(k.budas) && !(global.GP_METHODS && global.GP_METHODS.isValid(k.budas))) p("budas", "Tokio pirkimo būdo G-Procure būdų sąraše nėra.", "The procedure is not in the classifier.");
    if (tekstas(k.rezimas) && !REZIMAI[k.rezimas]) p("rezimas", "Taikomas įstatymas gali būti PĮ arba VPĮ.", "The regime can be PĮ or VPĮ.");
    if (tekstas(k.vykdytojas) && !vykdytojas(k.vykdytojas)) p("vykdytojas", "Tokio pirkimo vykdytojo G-Procure organizacijų sąraše nėra.", "The contracting body is not in the register.");
    if (tekstas(k.objektas) && !pav(OBJEKTAI, k.objektas, "lt")) p("objektas", "Objektas gali būti prekės, paslaugos arba darbai.", "The subject can be supplies, services or works.");
    if (k.trukmeMen != null && !(k.trukmeMen >= 1 && k.trukmeMen <= 600)) p("trukmeMen", "Trukmė - sveikas mėnesių skaičius nuo 1 iki 600.", "Duration is a whole number of months from 1 to 600.");
    ["pradzia", "paskelbimas", "sutartiesData"].forEach(function (f) {
      if (tekstas(k[f]) && !arData(k[f])) p(f, "Data rašoma taip: 2026-10-15.", "Write the date like 2026-10-15.");
    });
    TERMINU_LAUKAI.forEach(function (f) {
      if (tekstas(k[f]) && !(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(k[f]) && arData(k[f].slice(0, 10))))
        p(f, "Terminas rašomas taip: 2026-10-02 15:00.", "Write the deadline like 2026-10-02 15:00.");
    });
    if (Array.isArray(k.dalys)) k.dalys.forEach(function (d, i) {
      if (!tekstas(d.pavadinimas)) p("dalys", "Įrašykite " + (i + 1) + " dalies pavadinimą.", "Enter the title of lot " + (i + 1) + ".");
      if (d.verte != null && !(d.verte > 0)) p("dalys", (i + 1) + " dalies vertė turi būti didesnė už nulį.", "The value of lot " + (i + 1) + " must be positive.");
    });
    return out;
  }

  /* Pastabos, kurios išsaugoti netrukdo (tik parodomos). */
  function pastabos(k, l) {
    l = l || kalba();
    var en = l === "en", out = [];
    var v = vykdytojas(k.vykdytojas);
    // bendras pirkimas, kuriame yra įmonė, įprastai perkanti pagal kortelėje nurodytą įstatymą, - pastabos nereikia (2026-12-14)
    var kitaPagal = (k.kitiPirkejai || []).some(function (id) { var x = vykdytojas(id); return x && x.rezimas === k.rezimas; });
    if (v && v.rezimas && k.rezimas && v.rezimas !== k.rezimas && !kitaPagal) {
      out.push(en
        ? v.pavadinimas + " usually procures under " + REZIMAI[v.rezimas].en + ". Check which law the notice (directive) or the procurement documents state."
        : v.pavadinimas + " paprastai perka pagal " + REZIMAI[v.rezimas].lt + ". Patikrinkite, kurį įstatymą nurodo skelbimas (direktyva) ar pirkimo dokumentai.");
    }
    if (Array.isArray(k.dalys) && k.dalys.length && k.verte > 0) {
      var suma = 0, visos = true;
      k.dalys.forEach(function (d) { if (d.verte > 0) suma += d.verte; else visos = false; });
      if (visos && Math.abs(suma - k.verte) > 0.5) out.push(en
        ? "The lot values add up to " + formatas(suma) + " EUR, the estimated value is " + formatas(k.verte) + " EUR."
        : "Dalių verčių suma - " + formatas(suma) + " EUR, o numatoma vertė - " + formatas(k.verte) + " EUR.");
    }
    /* Būsena ir datos nesuderintos (2026-11-06, naujo naudotojo patikra): „Paskelbtas“, bet paskelbimo data ateityje arba pasiūlymų
       terminas jau praėjęs - kortelė pati nežino, kas padaryta, todėl tik primena. Vietinė data, ne UTC. */
    if (k.busena === "paskelbtas") {
      var d = new Date(), p2 = function (n) { return String(n).padStart(2, "0"); };
      var siandien = d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate());
      var dabar = siandien + "T" + p2(d.getHours()) + ":" + p2(d.getMinutes());
      if (/^\d{4}-\d{2}-\d{2}/.test(k.paskelbimas || "") && k.paskelbimas.slice(0, 10) > siandien) out.push(en
        ? "Status “Published”, but the publication date (" + k.paskelbimas.slice(0, 10) + ") is in the future - check the status or the date."
        : "Būsena „Paskelbtas“, bet paskelbimo data (" + k.paskelbimas.slice(0, 10) + ") - ateityje. Patikrinkite būseną ar datą.");
      // 2026-12-07: kelių etapų pirkime - vėliausias įrašytas terminas (praėjus paraiškų terminui pirkimas dar paskelbtas)
      var tl = paskutinisTerminas(k), t = String(k[tl] || "");
      if (/^\d{4}-\d{2}-\d{2}/.test(t) && (t.length > 10 ? t.slice(0, 16) <= dabar : t.slice(0, 10) < siandien)) out.push(tl === "pasiulymuTerminas"
        ? (en ? "The tender deadline (" + t.replace("T", " ") + ") has passed - if the tenders are being evaluated, change the status."
              : "Pasiūlymų terminas (" + t.replace("T", " ") + ") jau praėjo - jei pasiūlymai vertinami, pakeiskite būseną.")
        : (en ? "The " + terminoPav(tl, k.budas, "en").toLowerCase() + " (" + t.replace("T", " ") + ") has passed - if the tenders are being evaluated, change the status."
              : terminoPav(tl, k.budas, "lt") + " (" + t.replace("T", " ") + ") jau praėjo - jei pasiūlymai vertinami, pakeiskite būseną."));
    }
    /* Kelių etapų terminų eilė (2026-12-07): vėlesnio etapo terminas ne vėliau už ankstesnį - tikėtina, sukeisti laukai */
    var tv = TERMINU_LAUKAI.filter(function (f) { return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(String(k[f] || "")); });
    for (var ti = 1; ti < tv.length; ti++) if (k[tv[ti]] <= k[tv[ti - 1]]) {
      out.push(en
        ? "The " + terminoPav(tv[ti], k.budas, "en").toLowerCase() + " (" + k[tv[ti]].replace("T", " ") + ") is not later than the " + terminoPav(tv[ti - 1], k.budas, "en").toLowerCase() + " (" + k[tv[ti - 1]].replace("T", " ") + ") - check the deadlines."
        : terminoPav(tv[ti], k.budas, "lt") + " (" + k[tv[ti]].replace("T", " ") + ") ne vėlesnis už " + mazaja(terminoPav(tv[ti - 1], k.budas, "lt")).replace(/terminas$/, "terminą") + " (" + k[tv[ti - 1]].replace("T", " ") + ") - patikrinkite terminus.");
      break;
    }
    return out;
  }

  /* ---------------------------------------------------------------- esami duomenys (A1 2 etapas)
     PP-protocol pirkimai -> kortelės. PP-protocol saugo { "<pirkimo kortelės numeris>": pirkimas } (raktas
     litgrid_procurements_v2); skaitoma per tą pačią saugyklą kaip kortelės (testuose - atmintinė). Perkeliama tik tai,
     ką pirkimas turi, PP-protocol duomenys nekeičiami. Komisijai ir DocLogix kortelės datai kortelėje laukų nėra. */
  var PROTOKOLO_RAKTAS = "litgrid_procurements_v2";
  /* Būsena pagal parengtus protokolus - mažiausia, kurią jie įrodo. Visose PP-protocol sekose 1 protokolas -
     organizavimas (sąlygų tvirtinimas), 2 - klausimai ir atsakymai (pirkimas paskelbtas), kiti - jau gauti
     pasiūlymai ar paraiškos. Sutarties sudarymo protokolų sekose nėra - „Sudaryta sutartis“ pasirenka žmogus. */
  function busenaIsProtokolu(pk) {
    var p = pk && pk.protocols && typeof pk.protocols === "object" ? pk.protocols : {};
    var atlikti = Object.keys(p).filter(function (id) { return p[id] && p[id].done; });
    if (atlikti.some(function (id) { return !/^[A-Z]+[12]$/.test(id); })) return "vertinamas";
    if (atlikti.some(function (id) { return /^[A-Z]+2$/.test(id); })) return "paskelbtas";
    return "rengiamas";
  }
  function isProtokolo(pk, raktas) {
    pk = pk && typeof pk === "object" ? pk : {};
    var m = global.GP_METHODS && pk.type ? global.GP_METHODS.fromLegacy("pp-protocol", pk.type) : null;
    var dalys = null;                            // nenurodyta (senuose įrašuose žymos nėra)
    if (pk.parts_enabled === true) {
      dalys = (Array.isArray(pk.parts) ? pk.parts : []).map(function (d) {
        d = d || {};
        var v = skaicius(d.ex);
        return { pavadinimas: tekstas(d.name), verte: v > 0 ? v : null };
      }).filter(function (d) { return d.pavadinimas || d.verte; });
      if (!dalys.length) dalys = null;           // pažymėta „skaidomas“, bet dalių neįrašyta - nežinoma
    } else if (pk.parts_enabled === false) dalys = [];
    var v = skaicius(pk.val_ex), tr = sveikas(pk.terminas);
    return {
      pavadinimas: tekstas(pk.name), numeris: tekstas(pk.id || raktas), cvpisNr: tekstas(pk.cvp_nr),
      vykdytojas: "litgrid", rezimas: "PI",      // PP-protocol - LITGRID AB komisijos protokolai pagal PĮ
      objektas: ["prekes", "paslaugos", "darbai"].indexOf(pk.obj_type) >= 0 ? pk.obj_type : "",
      budas: m ? m.id : "", verte: v > 0 ? v : null, trukmeMen: tr >= 1 && tr <= 600 ? tr : null,
      dalys: dalys, busena: busenaIsProtokolu(pk), archyvuota: pk.archived === true
    };
  }
  function vienodasNr(v) { return tekstas(v).toUpperCase().replace(/\s+/g, ""); }
  function vienodasPav(v) { return tekstas(v).toLowerCase().replace(/\s+/g, " "); }
  /* Perkėlimo peržiūra: { busena: yra|nera|sugadinta|neprieinama|korteles, r, eilutes: [{ raktas, kortele,
     busena: naujas|yra|panasus|netinkamas, kita, priezastis }] }. „yra“ - kortelė tuo pačiu numeriu jau yra (antrą
     kartą neperkeliama), „panasus“ - tas pats pavadinimas be numerio sutapimo (sprendžia žmogus). */
  function protokoloPerkelimas(o) {
    o = o || {};
    if (!global.GP_SAUGYKLA) return { busena: "neprieinama", eilutes: [], r: { busena: "neprieinama", kodas: "neprieinama", klaida: "shared/saugykla.js neprijungtas" } };
    var r = global.GP_SAUGYKLA.skaityk(PROTOKOLO_RAKTAS, { saugykla: saug(o),
      tikrink: function (x) { return (x && typeof x === "object" && !Array.isArray(x)) || "netinkama įrašo sandara"; } });
    if (r.busena !== "yra") return { busena: r.busena, eilutes: [], r: r };
    var ks = skaityk(o);
    if (ks.busena === "sugadinta" || ks.busena === "neprieinama") return { busena: "korteles", eilutes: [], r: ks.r };
    var eilutes = [];
    Object.keys(r.reiksme).forEach(function (raktas) {
      var pk = r.reiksme[raktas];
      if (!pk || typeof pk !== "object" || Array.isArray(pk)) return;
      var k = isProtokolo(pk, raktas);
      var e = { raktas: raktas, kortele: k, busena: "naujas", kita: null, priezastis: "", sukurta: tekstas(pk.createdAt) };
      var nr = vienodasNr(k.numeris), pv = vienodasPav(k.pavadinimas);
      ks.korteles.forEach(function (x) {
        if (e.busena === "yra") return;
        if (nr && vienodasNr(x.numeris) === nr) { e.busena = "yra"; e.kita = x; }
        else if (e.busena === "naujas" && pv && vienodasPav(x.pavadinimas) === pv) { e.busena = "panasus"; e.kita = x; }
      });
      if (e.busena !== "yra") {
        var kl = tikrink(k);                        // puslapio kalba (LT / EN)
        if (kl.length) { e.busena = "netinkamas"; e.priezastis = kl.map(function (x) { return x.zinute; }).join(" "); }
      }
      eilutes.push(e);
    });
    eilutes.sort(function (a, b) {
      return a.sukurta !== b.sukurta ? (a.sukurta < b.sukurta ? 1 : -1) : (a.kortele.numeris < b.kortele.numeris ? -1 : 1);
    });
    return { busena: "yra", eilutes: eilutes, r: r };
  }

  /* ---------------------------------------------------------------- pateikimas */
  function formatas(n) {
    if (!(n > 0)) return "";
    return global.GP_MONEY ? global.GP_MONEY.formatEUR(n) : String(n);
  }
  function budoPav(id, l) {
    if (!id || !global.GP_METHODS) return "";
    var m = global.GP_METHODS.byId(id);
    if (!m) return "";
    return (l || kalba()) === "en" ? (global.GP_METHODS.label(id, { kalba: "en" }) || m.label) : m.label;
  }
  /* Viena eilutė: vertė · būdas · režimas · vykdytojas (tik žinomos dalys). */
  function santrauka(k, l) {
    if (!k) return "";
    l = l || kalba();
    var d = [];
    if (k.verte > 0) d.push(formatas(k.verte) + " EUR");
    if (k.budas && budoPav(k.budas, l)) d.push(budoPav(k.budas, l));   // be GP_METHODS - praleidžiama, ne tuščia vieta
    if (k.rezimas && REZIMAI[k.rezimas]) d.push(REZIMAI[k.rezimas][l]);
    var v = vykdytojas(k.vykdytojas);
    if (v) d.push(v.pavadinimas + (k.kitiPirkejai && k.kitiPirkejai.length ? (l === "en" ? " with " : " kartu su ") + reiksmesTekstas("kitiPirkejai", k.kitiPirkejai, l) : ""));
    return d.join(" · ");
  }

  /* Lauko reikšmė žmogui (pranešimuose apie skirtumus). */
  function reiksmesTekstas(laukas, v, l) {
    l = l || kalba();
    if (v === null || v === undefined || v === "") return "";
    if (laukas === "verte") return formatas(v) + " EUR";
    if (laukas === "budas") return budoPav(v, l) || String(v);
    if (laukas === "objektas") return pav(OBJEKTAI, v, l) || String(v);
    if (laukas === "busena") return pav(BUSENOS, v, l) || String(v);
    if (laukas === "rezimas") return REZIMAI[v] ? REZIMAI[v][l] : String(v);
    if (SPRENDIMAI[laukas]) return pav(SPRENDIMAI[laukas], v, l) || String(v);
    if (laukas === "vykdytojas") { var x = vykdytojas(v); return x ? x.pavadinimas : String(v); }
    if (laukas === "kitiPirkejai") return Array.isArray(v) ? v.map(function (id) { var y = vykdytojas(id); return y ? y.pavadinimas : String(id); }).join(", ") : "";
    if (laukas === "trukmeMen") return v + (l === "en" ? " mo." : " mėn.");
    if (laukas === "vertinimas") {
      if (!v || !Array.isArray(v.kriterijai)) return "";
      var kn = v.kriterijai.length, su = v.kriterijai.filter(function (x) { return x.svoris !== null && x.svoris !== undefined; });
      var suma = su.length === kn ? Math.round(su.reduce(function (a, x) { return a + x.svoris; }, 0) * 100) / 100 : null;
      var kp = v.kriterijus ? pav(SPRENDIMAI.kriterijus, v.kriterijus, l) : "";
      if (Array.isArray(v.dalys) && v.dalys.length >= 2) {      // dalims - atskiri rinkiniai: „..., 3 dalys (kriterijų: 3, 3 ir 4)“
        var dn = v.dalys.length, sk = v.dalys.map(function (x) { return (x.kriterijai || []).length; });
        var skT = sk.slice(0, -1).join(", ") + (l === "en" ? " and " : " ir ") + sk[sk.length - 1];
        return (kp ? kp + ", " : "") + (l === "en" ? dn + " lots (criteria: " + skT + ")" : dn + (dn % 10 >= 2 && dn % 10 <= 9 && (dn % 100 < 10 || dn % 100 >= 20) ? " dalys" : " dalių") + " (kriterijų: " + skT + ")");
      }
      return (kp ? kp + ", " : "") + (l === "en" ? kn + (kn === 1 ? " criterion" : " criteria") : kn + " kriterij" + (kn % 10 === 1 && kn % 100 !== 11 ? "us" : kn % 10 >= 2 && kn % 10 <= 9 && (kn % 100 < 10 || kn % 100 >= 20) ? "ai" : "ų"))
        + (suma !== null && kn > 1 ? (l === "en" ? " (weights total " : " (svorių suma ") + String(suma).replace(".", l === "en" ? "." : ",") + ")" : "");
    }
    if (laukas === "grafikas") {
      if (!v || !Array.isArray(v.etapai)) return "";
      var vk = v.etapai.filter(function (e) { return e.nuo || e.iki; });
      var pr = vk.length ? vk[0].nuo || vk[0].iki : "", pb = vk.length ? vk[vk.length - 1].iki || vk[vk.length - 1].nuo : "";
      return (l === "en" ? v.etapai.length + " stages" : v.etapai.length + " etap" + (v.etapai.length % 10 === 1 && v.etapai.length % 100 !== 11 ? "as" : v.etapai.length % 10 >= 2 && v.etapai.length % 10 <= 9 && (v.etapai.length % 100 < 10 || v.etapai.length % 100 >= 20) ? "ai" : "ų"))
        + (pr && pb ? " (" + pr + " - " + pb + ")" : "");
    }
    if (laukas === "derybos") {
      if (typeof v !== "object" || typeof v.vykdomos !== "boolean") return "";
      if (!v.vykdomos) return l === "en" ? "No negotiation" : "Derybos nevykdomos";
      return (v.apimtis ? pav(APIMTYS, v.apimtis, l) : (l === "en" ? "Negotiation, scope not stated" : "Derybos vykdomos, apimtis nenurodyta"))
        + (v.apimtis === "kita" && v.salygos ? ": " + v.salygos : "")
        + (v.punktai ? (l === "en" ? "; special contract conditions, clauses " : "; sutarties specialiųjų sąlygų punktai ") + v.punktai : "");
    }
    if (laukas === "zaliasisSprendimas") {
      var zs = typeof v === "object" ? zaliojoForma(v) : null;
      return zs ? zs.santrauka[l === "en" ? "en" : "lt"] : "";
    }
    if (laukas === "panasiosSutartys") {    // ir pilnas laukas, ir istorijos santrauka
      if (typeof v !== "object" || Array.isArray(v)) return "";
      var ss = Array.isArray(v.sutartys) ? v.sutartys : null, sn = ss ? ss.length : sveikas(v.viso), sv = ss ? ss.filter(function (x) { return x && x.sava; }).length : sveikas(v.savu);
      if (!(sn > 0)) return "";
      return l === "en" ? sn + (sn === 1 ? " contract marked" : " contracts marked") + (sv > 0 ? ", " + sv + " of them own" : "")
        : "pažymėta " + sn + " " + linksnis(sn, "sutartis", "sutartys", "sutarčių") + (sv > 0 ? ", iš jų savo organizacijos - " + sv : "");
    }
    if (laukas === "derybuRezultatai") {    // „Tiekėjas A - 418 765,43 EUR be PVM (2026-12-07, 2 raundas); ...“ (ir istorijos santrauka - be datos)
      if (typeof v !== "object" || !Array.isArray(v.tiekejai) || !v.tiekejai.length) return "";
      return v.tiekejai.map(function (x) {
        var dz = x.dalis > 0 ? (l === "en" ? "lot " + x.dalis + ": " : x.dalis + " dalis: ") : "";
        var pr = [x.data || "", x.raundas > 0 ? (l === "en" ? "round " + x.raundas : x.raundas + " raundas") : ""].filter(Boolean).join(", ");
        return dz + x.pavadinimas + " - " + (x.suma > 0 ? formatas(x.suma) + (l === "en" ? " EUR excl. VAT" : " EUR be PVM") : (l === "en" ? "offer not stated" : "siūlymas nenurodytas"))
          + (pr ? " (" + pr + ")" : "");
      }).join("; ");
    }
    if (TERMINU_LAUKAI.indexOf(laukas) >= 0) return String(v).replace("T", " ");
    if (laukas === "dalys") {
      if (!Array.isArray(v)) return "";
      if (!v.length) return l === "en" ? "not divided into lots" : "neskaidomas į dalis";
      return v.map(function (d, i) { return (i + 1) + ". " + d.pavadinimas + (d.verte > 0 ? " (" + formatas(d.verte) + " EUR)" : ""); }).join("; ");
    }
    return String(v);
  }

  /* ---------------------------------------------------------------- BVPŽ kodo tinkamumas
     Ketvirtas pilotas 2026-12-07 (naudotojo „Taisyti visas“): apsaugos, priešgaisrinės, įeigos kontrolės ir vaizdo stebėjimo įrangos
     aptarnavimo pirkimas paskelbtas su kodu 72250000-2 „Sistemų ir aptarnavimo paslaugos“ (IT paslaugų skyrius), nors žodyne yra
     50610000-4 „Apsaugos įrangos remonto ir priežiūros paslaugos“, 50413200-5, 50343000-1. Patikra be DI, pagal žodžius: pavadinimo ir
     kodo pavadinimų (LT ir EN) žodžiai skirstomi į bendrus (pirkimas, paslaugos, įranga ...), veiksmus (priežiūra ir remontas,
     projektavimas, statyba ir įrengimas, nuoma, keitimas) ir objekto žodžius; lyginami kamienai be galūnių.
     „Patikrinkite“ - tik kai tenkinama VISKAS: (1) pavadinime yra veiksmas ir bent du objekto žodžiai; (2) nei kodo, nei jo aukštesnių
     lygių pavadinimuose nėra nė vieno pavadinimo objekto žodžio ir veiksmo; (3) kitame BVPŽ skyriuje (pirmi du skaitmenys) tos pačios
     rūšies (prekės, paslaugos, darbai) kodai su tuo pačiu veiksmu apima bent BVPZ_RIBA skirtingų pavadinimo objekto žodžių, o kodo
     skyriuje - bent dviem mažiau. Išmatuota 2026-12-07 su 2 072 viešais CVP IS pirkimais (7 organizacijos, pavadinimas ir pirmas BVPŽ
     kodas): paprastas žodžių sutapimas „Patikrinkite“ rodytų 803 pirkimams (39 %), be (1) veiksmo sąlygos - apie 40, ši taisyklė - 3
     (0,1 %: 2 apsaugos įrangos aptarnavimo pirkimai su IT kodu ir 1 kintamo linijos pralaidumo diegimas su jutiklių kodu). Todėl daugumos
     netikslių kodų patikra nepagaus - ji rodo tik aiškiausius atvejus, o kodo pavadinimas rodomas visada. Siūlomi kodai - „Siūloma
     (nepatvirtinta)“, lauką keičia tik žmogus. Žodyną (GP_CPV_DATA.codes) kviečiantysis įkelia pats (cpv-data.js - tik prireikus). */
  var BVPZ_RIBA = 3;
  var BVPZ_BENDRI = ["pirk", "pirkim", "įsigij", "įsigijim", "paslaug", "darb", "prek", "tiekim", "teikim", "atlik", "atlikim", "įrang", "sistem",
    "įrengin", "medžiag", "priemon", "reikmen", "gamin", "produkt", "kit", "įvair", "nauj", "reikaling", "bendr", "metin", "sutart", "pagrindin",
    "preliminar", "technin", "objekt", "rinkin", "komplekt", "dal", "vienet", "poreik", "skirt", "susij", "įmon", "bendrov", "litgrid", "grid",
    "amber", "epso", "cell", "energy", "užsakov", "pirkėj", "tiekėj", "naudojam", "atsargin", "papildom", "viešoj", "viešąj", "proced", "konkurs",
    "apklaus", "dinamin", "laikotarp", "met", "mėnes", "per", "pagal", "kur", "dėl", "nuo", "iki", "tarp", "kart", "vien", "vnt", "lot", "bei",
    "rang", "skelbiam", "deryb", "pasiūl", "vykd", "taik", "sav", "region", "link", "group", "grup", "the", "and", "for", "with", "services",
    "servic", "supply", "suppl", "works", "work", "purchase", "procurement", "equipment", "system", "other", "various", "new", "framework",
    "agreement", "contract", "market", "consultation", "preliminary"];
  var BVPZ_VEIKSMAI = {
    p: ["priežiūr", "remont", "eksploatav", "palaik", "maintenanc", "repair"],         // priežiūra ir remontas (pavadinime ir „aptarnavimas“)
    d: ["projektav", "design"],
    s: ["statyb", "rekonstr", "rekonstrukc", "rekonstrav", "įreng", "montav", "tiesim", "construction", "installation", "reconstruction"],
    n: ["nuom", "rental", "hire"],
    k: ["keit", "replac"]
  };
  var BVPZ_GALUNE = /(iuose|uose|iams|iems|ioms|iais|imas|imai|imų|imui|imo|imą|ymas|ymai|ymų|ymo|ymą|ais|ams|oms|ems|ose|ėse|yse|ių|ius|iui|iu|ią|io|ia|ie|as|is|ys|us|os|ės|ai|ei|ui|ų|ą|ę|į|ė|a|e|i|o|u|y|s)$/;
  var BVPZ_PRIESDELIAI = ["prieš", "auto", "hidro", "elektro", "termo", "mikro", "daug", "viena", "dvi", "tri"];
  function bvpzKamienas(z) { var s = z.replace(BVPZ_GALUNE, ""); return s.length >= 3 ? s : z; }
  function bvpzZodziai(t) {
    var m = String(t || "").toLowerCase().replace(/rinkos konsultacij\p{L}*/gu, " ").match(/\p{L}+/gu) || [], out = [], buvo = {};
    m.forEach(function (z) { if (z.length < 3) return; var k = bvpzKamienas(z); if (!buvo[k]) { buvo[k] = 1; out.push(k); } });
    return out;
  }
  /* Kamienai sutampa: lygūs arba trumpesnis (bent 5 raidės) - ilgesnio pradžia ar pradžia po priešdėlio (priešgaisrinės - gaisrų) */
  function bvpzSutampa(a, b) {
    if (a === b) return true;
    var t = a.length <= b.length ? a : b, i = a.length <= b.length ? b : a;
    if (t.length < 5) return false;
    if (i.indexOf(t) === 0) return true;
    return BVPZ_PRIESDELIAI.some(function (p) { return i.indexOf(p) === 0 && i.indexOf(t, p.length) === p.length; });
  }
  function bvpzBendras(k) { return BVPZ_BENDRI.some(function (b) { return k === b || (b.length >= 5 && k.indexOf(b) === 0 && k.length - b.length <= 2); }); }
  /* Veiksmo grupė; „aptarnavimas“ pavadinime - priežiūra, kodo pavadinime - IT aptarnavimas (support), todėl atskira grupė */
  function bvpzVeiksmas(k, kodui) {
    if (k.indexOf("aptarnav") === 0) return kodui ? "a" : "p";
    if (k.indexOf("dieg") === 0) return "s";
    for (var g in BVPZ_VEIKSMAI) if (BVPZ_VEIKSMAI[g].some(function (v) { return k === v || (k.length >= 5 && v.length >= 5 && k.indexOf(v) === 0); })) return g;
    return "";
  }
  function bvpzSkirstyk(z, kodui) {
    var o = [], v = {};
    z.forEach(function (k) { if (bvpzBendras(k)) return; var g = bvpzVeiksmas(k, kodui); if (g) v[g] = 1; else o.push(k); });
    return { o: o, v: Object.keys(v) };
  }
  var BVPZ_IDX = null;
  function bvpzIndeksas(codes) {
    if (BVPZ_IDX && BVPZ_IDX.codes === codes) return BVPZ_IDX;
    var m = {}, sar = [];
    (codes || []).forEach(function (c) {
      if (!Array.isArray(c) || typeof c[0] !== "string") return;
      var s = bvpzSkirstyk(bvpzZodziai(c[1] + " " + c[2]), true), x = { k8: c[0].slice(0, 8), kodas: c[0], lt: c[1] || "", en: c[2] || "", o: s.o, v: s.v };
      m[x.k8] = x; sar.push(x);
    });
    BVPZ_IDX = { codes: codes, m: m, sar: sar };
    return BVPZ_IDX;
  }
  /* Kortelės objektas -> kodų rūšis (darbai - 45, prekės - 03-44 ir 48, paslaugos - 50-98, kaip GP_VPT pagrindinio kodo parinkimas) */
  function bvpzRusis(k8) { var d = +k8.slice(0, 2); return d === 45 ? "darbai" : (d < 45 || d === 48) ? "prekes" : "paslaugos"; }
  var BVPZ_OBJEKTAS = { prekes: "prekes", paslaugos: "paslaugos", paslaugos_it: "paslaugos", darbai: "darbai" };
  function bvpzPersidengia(a, b) { return a.filter(function (k) { return b.some(function (c) { return bvpzSutampa(k, c); }); }); }
  /* bvpzTinkamumas(pavadinimas, kodas, { codes, objektas }) -> { busena, kodas, lt, en, siulymai: [{ kodas, lt, en }] }
     busena: "nezinomas" - kodo žodyne nėra ar žodynas neįkeltas; "tinka" - patikra įspėjimo nerado (ne įrodymas, kad kodas tikslus);
     "tikrinti" - kodo pavadinimas aiškiai nesusijęs su pirkimo pavadinimu (siulymai - iki 5 kodų iš labiausiai tinkančio skyriaus). */
  function bvpzTinkamumas(pavadinimas, kodas, o) {
    o = o || {};
    var I = bvpzIndeksas(o.codes), k8 = String(kodas || "").replace(/\D/g, "").slice(0, 8), c = k8.length === 8 ? I.m[k8] : null;
    if (!c) return { busena: "nezinomas", kodas: tekstas(kodas), lt: "", en: "", siulymai: [] };
    var r = { busena: "tinka", kodas: c.kodas, lt: c.lt, en: c.en, siulymai: [] };
    var t = bvpzSkirstyk(bvpzZodziai(pavadinimas), false);
    if (t.o.length < 2 || !t.v.length) return r;
    var co = c.o.slice(), cv = c.v.slice(), tr = k8.replace(/0+$/, "");
    for (var n = tr.length - 1; n >= 2; n--) { var a = I.m[(tr.slice(0, n) + "00000000").slice(0, 8)]; if (a) { co = co.concat(a.o); cv = cv.concat(a.v); } }
    if (bvpzPersidengia(t.o, co).length || t.v.some(function (g) { return cv.indexOf(g) >= 0; })) return r;
    var rusis = BVPZ_OBJEKTAS[o.objektas] || bvpzRusis(k8), sk = {}, kand = {};
    I.sar.forEach(function (x) {
      if (bvpzRusis(x.k8) !== rusis || !t.v.some(function (g) { return x.v.indexOf(g) >= 0; })) return;
      var ob = bvpzPersidengia(t.o, x.o);
      if (!ob.length) return;
      var d = x.k8.slice(0, 2);
      sk[d] = sk[d] || {}; ob.forEach(function (z) { sk[d][z] = 1; });
      (kand[d] = kand[d] || []).push({ x: x, ob: ob });
    });
    var dabar = sk[k8.slice(0, 2)] ? Object.keys(sk[k8.slice(0, 2)]).length : 0, geriaus = null, gs = 0;
    Object.keys(sk).forEach(function (d) { var s = Object.keys(sk[d]).length; if (d !== k8.slice(0, 2) && s > gs) { gs = s; geriaus = d; } });
    if (!geriaus || gs < BVPZ_RIBA || dabar > gs - 2) return r;
    // siūlymai: godžiai - kodas, apimantis daugiausia dar neapimtų žodžių; lygiu atveju - ankstesnis pavadinimo žodis, tada siauresnis kodas
    var liko = kand[geriaus], apimta = {}, gylis = function (x) { return x.k8.replace(/0+$/, "").length; };
    while (r.siulymai.length < 5 && liko.length) {
      var best = null, bs = -1;
      liko.forEach(function (y) {
        var nauji = y.ob.filter(function (z) { return !apimta[z]; });
        if (!nauji.length) return;
        var s = nauji.length * 1000 - t.o.indexOf(nauji[0]) * 10 + gylis(y.x);
        if (s > bs) { bs = s; best = y; }
      });
      if (!best) break;
      best.ob.forEach(function (z) { apimta[z] = 1; });
      r.siulymai.push({ kodas: best.x.kodas, lt: best.x.lt, en: best.x.en });
      liko = liko.filter(function (y) { return y !== best; });
    }
    r.busena = "tikrinti";
    return r;
  }

  /* ================================================================ KORTELĖ MODULYJE
   * Naudotojo sprendimas (2026-09-26): kortelė kuriama tiesiai modulyje, be naujo skirtuko. Langas rodo, kas bus
   * perimta iš modulio; pavadinimas redaguojamas (privalomas), netinkamos reikšmės neperkeliamos ir įvardijamos; be
   * modulio režimo žinomam vykdytojui siūlomas jo įprastas režimas (pažymėta, kad pakeisti, jei skelbimas ar pirkimo dokumentai nurodo kitą įstatymą).
   * Įrašoma TIK paspaudus „Išsaugoti kortelę“ - ir tik kortelė: modulio darbas toliau nesaugomas. Daugiau laukų
   * (datos, BVPŽ, skelbimo PDF) - „Pildyti kortelių puslapyje“ (naujas skirtukas, kaip iki šiol).
   * GP_KORTELE.kurkLange(laukai, { modulis, onIssaugota }) -> Promise: kortelė | { atverta } | { blokuota } | null
   * ==========================================================================================*/
  function kurkLange(duom, o) {
    o = o || {};
    if (pavyzdys()) { pavyzdzioPranesimas(); return Promise.resolve(null); }
    stilius();
    var l = kalba();
    var pries = document.activeElement;
    duom = duom || {};
    var k = tuscia(Object.assign({}, duom));
    /* Modulio reikšmė, kurios kortelė nepriimtų (pvz., netinkama trukmė), neperkeliama - ir tai pasakoma. */
    var neperkelta = [];
    tikrink(k, l).forEach(function (x) {
      if (x.laukas === "pavadinimas" || !(x.laukas in duom)) return;
      if (neperkelta.some(function (n) { return n.laukas === x.laukas; })) return;
      neperkelta.push({ laukas: x.laukas, zinute: x.zinute });
    });
    var bazine = tuscia();
    neperkelta.forEach(function (n) { k[n.laukas] = bazine[n.laukas]; });
    /* Režimo modulis neduoda, o vykdytojas žinomas - siūlomas jam įprastas režimas (kaip kortelių puslapyje, naudotojo
       sprendimas 2026-09-26). Lange pažymima, kad tai pasiūlymas, ne modulio duomuo, ir kad jį reikia pakeisti, jei skelbimas ar pirkimo dokumentai nurodo kitą įstatymą. */
    var siulomasRezimas = null;
    if (!k.rezimas && k.vykdytojas) {
      var vk = vykdytojas(k.vykdytojas);
      if (vk && REZIMAI[vk.rezimas]) { k.rezimas = vk.rezimas; siulomasRezimas = vk; }
    }

    var d = document.createElement("dialog");
    d.className = "gpk-dlg";
    d.setAttribute("data-darbas-ne", "");                // pasirinkimai lange - ne modulio darbas
    d.setAttribute("aria-labelledby", "gpk-dlg-h");
    d.innerHTML = '<form novalidate><h2 id="gpk-dlg-h"></h2><p class="gpk-dlg-p" id="gpk-dlg-apie"></p>' +
      '<div class="gpk-dlg-l"><label for="gpk-dlg-pav"></label><input type="text" id="gpk-dlg-pav" autocomplete="off" aria-describedby="gpk-dlg-kl">' +
      '<span class="gpk-dlg-kl" id="gpk-dlg-kl" role="alert"></span></div>' +
      '<div class="gpk-dlg-sar" id="gpk-dlg-sar"></div>' +
      '<div class="gpk-dlg-myg"><button type="button" class="gpk-btn" id="gpk-dlg-daugiau"></button>' +
      '<span><button type="button" class="gpk-btn" id="gpk-dlg-ne"></button><button type="submit" class="gpk-btn gpk-btn--pagr" id="gpk-dlg-taip"></button></span></div></form>';
    var $ = function (id) { return d.querySelector("#" + id); };
    $("gpk-dlg-h").textContent = t("dlgH");
    $("gpk-dlg-apie").textContent = t("dlgApie") + (o.darbasSaugomas ? "" : " " + t("dlgBeDarbo"));   // moduliai, kurie savo įrašus saugo, - darbasSaugomas: true
    d.querySelector("label").textContent = t("dlgPav");
    $("gpk-dlg-pav").value = k.pavadinimas || "";
    $("gpk-dlg-daugiau").textContent = t("dlgDaugiau");
    $("gpk-dlg-daugiau").setAttribute("aria-label", t("dlgDaugiau") + " " + t("naujasSkirtukas"));
    $("gpk-dlg-ne").textContent = t("dlgAtsaukti");
    $("gpk-dlg-taip").textContent = t("dlgSaugoti");
    var sar = $("gpk-dlg-sar");
    var rodomi = Object.keys(LAUKAI).filter(function (f) { return f !== "pavadinimas" && (f in duom) && !tusciaReiksme(k[f]) && !neperkelta.some(function (n) { return n.laukas === f; }); });
    var antr = document.createElement("p");
    antr.textContent = rodomi.length ? (o.modulis ? t("dlgIsM").replace("{m}", o.modulis) : t("dlgIs")) : t("dlgNieko");
    sar.appendChild(antr);
    if (rodomi.length) {
      var dl = document.createElement("dl");
      rodomi.forEach(function (f) {
        var dt = document.createElement("dt"), dd = document.createElement("dd");
        dt.textContent = laukoPav(f, l);
        dd.textContent = reiksmesTekstas(f, k[f], l);
        dl.appendChild(dt); dl.appendChild(dd);
      });
      sar.appendChild(dl);
    }
    if (siulomasRezimas) {
      var sr = document.createElement("p");
      sr.className = "gpk-past";
      sr.id = "gpk-dlg-rezimas";
      sr.style.fontWeight = "400";
      sr.textContent = t("dlgRezimas").replace("{r}", REZIMAI[k.rezimas][l]).replace("{v}", siulomasRezimas.pavadinimas);
      sar.appendChild(sr);
    }
    if (neperkelta.length) {
      var np = document.createElement("p");
      np.className = "gpk-past";
      np.style.fontWeight = "400";
      np.textContent = t("dlgNeperkeliama") + " " + neperkelta.map(function (n) { return mazaja(laukoPav(n.laukas, l)) + " („" + reiksmesTekstas(n.laukas, duom[n.laukas], l) + "“ - " + n.zinute.replace(/\.$/, "") + ")"; }).join(", ") + ".";
      sar.appendChild(np);
    }
    document.body.appendChild(d);

    return new Promise(function (ats) {
      var baigta = false;
      function baik(r) {
        if (baigta) return;
        baigta = true;
        if (d.open) d.close();
        d.remove();
        if (pries && pries.focus && document.contains(pries)) pries.focus();
        ats(r);
      }
      function klaida(tekstas) {
        $("gpk-dlg-kl").textContent = tekstas || "";
        if (tekstas) { $("gpk-dlg-pav").setAttribute("aria-invalid", "true"); } else $("gpk-dlg-pav").removeAttribute("aria-invalid");
      }
      d.querySelector("form").addEventListener("submit", function (e) {
        e.preventDefault();
        k.pavadinimas = $("gpk-dlg-pav").value.trim();
        var kl = tikrink(k, l).filter(function (x) { return x.laukas === "pavadinimas"; });
        if (kl.length) { klaida(kl[0].zinute); $("gpk-dlg-pav").focus(); return; }
        /* Kilmė (2026-11-14): laukai - iš modulio; lange pakeistas pavadinimas - įvestas ranka, režimas - vykdytojo įprastas */
        var km = {};
        if (k.pavadinimas !== tekstas(duom.pavadinimas)) km.pavadinimas = { saltinis: "ranka" };
        if (siulomasRezimas) km.rezimas = { saltinis: "pagal-vykdytoja" };
        var r = issaugok(k, { saltinis: saltinisIsModulio(o.modulis), modulis: o.modulis || "", kilme: km });
        if (!r.ok) {
          klaida(global.GP_SAUGYKLA ? global.GP_SAUGYKLA.pranesimas(r.r, t("pavKorteles")) : t("nerasta"));
          $("gpk-dlg-pav").removeAttribute("aria-invalid");
          return;
        }
        // Naudojimosi statistika (tik su sutikimu): iš kur sukurta - be kortelės duomenų
        if (global.GP_ANALITIKA) global.GP_ANALITIKA.ivykis("kortele_issaugota", { saltinis: /pp-plan/i.test((o && o.modulis) || "") ? "pp_plan" : "modulis", nauja: r.nauja ? "taip" : "ne" });
        baik(r.kortele);
      });
      $("gpk-dlg-ne").addEventListener("click", function () { baik(null); });
      d.addEventListener("cancel", function (e) { e.preventDefault(); baik(null); });
      $("gpk-dlg-daugiau").addEventListener("click", function () {
        var laukai = Object.assign({}, duom);
        neperkelta.forEach(function (n) { delete laukai[n.laukas]; });
        var pav = $("gpk-dlg-pav").value.trim();
        if (pav) laukai.pavadinimas = pav;
        var w = atverkPuslapi({ laukai: laukai, modulis: o.modulis || "", onIssaugota: o.onIssaugota });
        baik(w ? { atverta: true } : { blokuota: true });
      });
      $("gpk-dlg-pav").addEventListener("input", function () { klaida(""); });
      if (d.showModal) d.showModal(); else d.setAttribute("open", "");
      $("gpk-dlg-pav").focus();
      if ($("gpk-dlg-pav").value) $("gpk-dlg-pav").select();
    });
  }

  /* ================================================================ SĄSAJA MODULIUI
   * GP_KORTELE.mount({
   *   modulis: "PP-graphs",                   // žmogui ir pranešimams
   *   darbasSaugomas: true,                   // modulis savo įrašus saugo pats - kortelės lange nerašoma „darbas nesaugomas“
   *   laukai: [{ kortele: "budas",            // kortelės laukas
   *              el: "#f-budas",              // modulio laukas (arba gauk()/dek())
   *              i: v => v,                   // kortelė -> modulio reikšmė (null - šiame modulyje neįmanoma)
   *              is: s => s,                  // modulio reikšmė -> kortelės (kortelei kurti ir palyginti)
   *              numatyta: kortele => bool,   // dabartinė reikšmė - tik numatytoji (ne žmogaus); kuriant kortelę - {}
   *              lygu: (modulio, korteles) => bool, // savas lyginimas, kai lauko forma kita
   *              neimanoma: "..." | kv => "...", // kodėl reikšmė šiame modulyje neįrašoma (kai i() grąžina null)
   *              pastaba: "..." }],           // rodoma prie skirtumo (pvz., kas bus perskaičiuota)
   *   poTaikymo: laukai => {},                // modulis persipiešia (pvz., PP-qual vediklis)
   *   pries: kortele => true|false|Promise,   // modulis gali atsisakyti (pvz., pradėtas kitas pirkimas)
   *   klaustiKitoPirkimo: true,               // modulyje kitas pavadinimas - klausti juostoje (be savo lango)
   *   nerodoma: kortele => "..." | null,      // modulio vaizde laukų dar nėra (pvz., neatverta forma) - ką sakyti
   *   onPasirinkta: (kortele, rezultatas) => {}
   * })
   * Grąžina { pasirinkta, pasirink, atsiek, atnaujink, skirtumai, pritaikyk } - pritaikyk() įrašo pasirinktą
   * kortelę į ką tik atsiradusius laukus (pvz., atvėrus formą), skirtumai() tik perskaičiuoja (skirtumai(true) -
   * laukai pakeisti ne iš kortelės, pvz., įkeltas juodraštis: „užpildyta iš kortelės“ nebesakoma).
   * Kortelės kuriamos ir keičiamos puslapyje pirkimu-korteles.html (atveriama naujame skirtuke,
   * tad modulio darbas nedingsta). Modulis, kuris nieko nesaugo, per šią juostą nieko ir neįrašo.
   * ==========================================================================================*/
  var SKRIPTAS = (typeof document !== "undefined" && document.currentScript && document.currentScript.src) || "";
  function puslapioAdresas() {
    try { return new URL("../pirkimu-korteles.html", SKRIPTAS || global.location.href).href; }
    catch (e) { return "../pirkimu-korteles.html"; }
  }

  /* Kortelių puslapis naujame skirtuke - bendras juostai ir moduliams be juostos (PP-plan).
     Modulio duomenys perduodami tik tam skirtukui (postMessage, ta pati kilmė): niekur neįrašomi
     ir į adresą nededami. „issaugota“ priimamas tik iš mūsų atvertų langų. */
  var laukiami = [], klausytojai = [], klausomasi = false;
  function klausyk() {
    if (klausomasi) return;
    klausomasi = true;
    global.addEventListener("message", function (e) {
      if (e.origin !== global.location.origin || !e.data || e.data.gpk !== 1) return;
      if (e.data.tipas === "pasiruoses") {
        laukiami = laukiami.filter(function (l) {
          if (l.w !== e.source) return true;
          l.w.postMessage({ gpk: 1, tipas: "pildyk", laukai: l.laukai, modulis: l.modulis }, global.location.origin);
          return false;
        });
      } else if (e.data.tipas === "issaugota" && typeof e.data.id === "string") {
        klausytojai.forEach(function (k) { if (k.w === e.source) k.fn(e.data.id); });
      }
    });
  }
  /* x: { id } - atverti kortelę keisti; { laukai, modulis } - nauja kortelė su modulio duomenimis;
     onIssaugota(id) - kviečiama, kai atvertame skirtuke kortelė išsaugoma. Grąžina langą arba null. */
  function atverkPuslapi(x) {
    x = x || {};
    if (pavyzdys() && x.laukai) { pavyzdzioPranesimas(); return null; }   // esamą kortelę atverti galima, kurti iš pavyzdžio - ne
    klausyk();
    var url = puslapioAdresas() + (x.id ? "#kortele=" + encodeURIComponent(x.id) : "#nauja");
    var w = null;
    try { w = global.open(url, "_blank"); } catch (e) { w = null; }
    if (!w) return null;
    if (!x.id && x.laukai && Object.keys(x.laukai).length && global.location.origin !== "null")
      laukiami.push({ w: w, laukai: x.laukai, modulis: x.modulis || "" });
    if (x.onIssaugota) klausytojai.push({ w: w, fn: x.onIssaugota });
    return w;
  }

  var T = {
    lt: {
      zyme: "Pirkimo kortelė", pirkimas: "Pirkimo kortelė", be: "- nepasirinkta -",
      pavyzdyje: "- pavyzdyje nenaudojama -",
      pavyzdyjeZin: "Pavyzdyje pirkimo kortelė nenaudojama - jūsų kortelės nepakeistos. Baigus pavyzdį kortelė vėl rodoma.",
      redaguoti: "Keisti kortelę", kurti: "Sukurti kortelę iš šių duomenų", visos: "Visos kortelės",
      naujasSkirtukas: "(atsidaro naujame skirtuke)",
      nera: "Kortelių dar nėra. Sukurkite kortelę - tada pirkimo duomenų nereikės įvesti kiekviename įrankyje iš naujo.",
      pasiulymas: "Naujausia kortelė:", naudoti: "Naudoti",
      uzpildyta: "Iš kortelės užpildyta:", sutampa: "Įrankio laukai sutampa su kortele.",
      skiriasi: "Skiriasi nuo kortelės (palikta, kaip įvesta):", modulyje: "įrankyje", kortelejeZ: "kortelėje",
      taikyti: "Taikyti", taikytiVisas: "Taikyti visas kortelės reikšmes",
      nepritaikoma: "Šiame įrankyje neįrašoma:", pavKorteles: "Pirkimų kortelės",
      atnaujinta: "Kortelė pakeista kitame lange.", nerasta: "Pasirinktos kortelės nebėra (ji ištrinta ar pakeista kitame lange).",
      blokuota: "Naršyklė neleido atverti naujo skirtuko. Leiskite iššokančius langus šiai svetainei arba atverkite „Visos kortelės“.",
      sukurta: "Kortelė sukurta ir pasirinkta.", archyvuota: "archyvuota",
      kitas1: "Įrankyje jau įvestas kitas pirkimas", kitas2: "Pildyti tuščius laukus iš kortelės",
      kitasTaip: "Taip, pildyti tuščius", kitasNe: "Ne, palikti kaip yra",
      dlgH: "Nauja pirkimo kortelė",
      dlgApie: "Kortelė bus išsaugota šioje naršyklėje (ji patenka į atsarginę kopiją), ir ją galės naudoti kiti įrankiai.",
      dlgBeDarbo: "Paties įrankio darbas nesaugomas.",
      dlgPav: "Pirkimo pavadinimas", dlgIs: "Iš įrankio perimama:", dlgIsM: "Iš įrankio „{m}“ perimama:", dlgNieko: "Kitų duomenų įrankyje dar nėra - juos galėsite įrašyti vėliau.",
      dlgNeperkeliama: "Neperkeliama:", dlgDaugiau: "Pildyti kortelių puslapyje", dlgAtsaukti: "Atšaukti", dlgSaugoti: "Išsaugoti kortelę",
      dlgRezimas: "Siūlomas įstatymas: {r} - jį įprastai taiko {v}. Jei skelbimas ar pirkimo dokumentai nurodo kitą įstatymą, pakeiskite kortelėje."
    },
    en: {
      zyme: "Procurement card", pirkimas: "Procurement card", be: "- none selected -",
      pavyzdyje: "- not used in the example -",
      pavyzdyjeZin: "The procurement card is not used in the example - your cards are unchanged. When the example ends, the card is shown again.",
      redaguoti: "Edit card", kurti: "Create a card from this data", visos: "All cards",
      naujasSkirtukas: "(opens in a new tab)",
      nera: "There are no cards yet. Create a card so procurement data does not have to be typed into every tool again.",
      pasiulymas: "Latest card:", naudoti: "Use",
      uzpildyta: "Filled in from the card:", sutampa: "The module fields match the card.",
      skiriasi: "Different from the card (kept as entered):", modulyje: "here", kortelejeZ: "on the card",
      taikyti: "Apply", taikytiVisas: "Apply all card values",
      nepritaikoma: "Not used in this module:", pavKorteles: "Procurement cards",
      atnaujinta: "The card was changed in another window.", nerasta: "The selected card no longer exists (deleted or changed in another window).",
      blokuota: "The browser did not allow a new tab. Allow pop-ups for this site or open “All cards”.",
      sukurta: "Card created and selected.", archyvuota: "archived",
      kitas1: "Another procurement is already entered here", kitas2: "Fill the empty fields from the card",
      kitasTaip: "Yes, fill empty fields", kitasNe: "No, keep as is",
      dlgH: "New procurement card",
      dlgApie: "The card will be saved in this browser (it is included in the backup) and other tools will be able to read it.",
      dlgBeDarbo: "The module's own work is not saved.",
      dlgPav: "Procurement title", dlgIs: "Taken from the module:", dlgIsM: "Taken from “{m}”:", dlgNieko: "There is no other data in the module yet - you can add it later.",
      dlgNeperkeliama: "Not transferred:", dlgDaugiau: "Fill in on the cards page", dlgAtsaukti: "Cancel", dlgSaugoti: "Save card",
      dlgRezimas: "Suggested regime: {r} - usual for {v}. If the notice or the procurement documents state a different law, change it on the card."
    }
  };
  function t(k) { var l = kalba(); return (T[l] && T[l][k]) || T.lt[k] || k; }

  var STILIUS_ID = "gpk-stilius";
  function stilius() {
    if (document.getElementById(STILIUS_ID)) return;
    var css = [
      ".gpk{margin:0 0 16px;box-sizing:border-box;font-family:var(--font-base,inherit);color:var(--color-graphite,#2E3641)}",
      ".gpk--laisva{max-width:var(--container-max,1200px);margin:12px auto 0;padding:0 16px}",
      ".gpk *{box-sizing:border-box}",
      ".gpk-eil{display:flex;align-items:center;flex-wrap:wrap;gap:8px 12px;padding:8px 12px;background:var(--color-white,#fff);",
      "border:1px solid var(--color-graphite-15,#E1E2E4);border-left:4px solid var(--color-emerald,#00A072);border-radius:8px;font-size:14px;line-height:1.45}",
      ".gpk-ik{display:inline-flex;color:var(--color-emerald-strong,#007554)}",
      ".gpk-et{font-weight:700;font-size:13px;white-space:nowrap}",
      ".gpk-sel{font:inherit;font-size:14px;min-width:0;max-width:100%;flex:0 1 340px;padding:5px 8px;border:1px solid var(--color-graphite-30,#C7CDD3);border-radius:6px;background:#fff;color:inherit}",
      ".gpk-sel:focus-visible,.gpk-btn:focus-visible,.gpk-a:focus-visible{outline:2px solid var(--color-emerald-strong,#007554);outline-offset:2px}",
      ".gpk-sant{flex:1 1 220px;min-width:0;color:#5B6470;font-size:13px;overflow-wrap:anywhere}",
      ".gpk-sant:empty{display:none}",
      ".gpk-mygt{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center}",
      ".gpk-btn{font:inherit;font-size:13px;font-weight:700;cursor:pointer;border-radius:999px;padding:4px 12px;background:#fff;",
      "color:var(--color-graphite,#2E3641);border:1px solid var(--color-graphite-30,#C7CDD3);white-space:nowrap}",
      ".gpk-btn:hover{border-color:var(--color-graphite-50,#737483)}",
      ".gpk-btn--pagr{background:var(--color-emerald-strong,#007554);border-color:var(--color-emerald-strong,#007554);color:#fff}",
      ".gpk-btn--pagr:hover{background:var(--color-emerald-strong-hover,#006649)}",
      ".gpk-a{font-size:13px;font-weight:700;color:var(--color-emerald-strong,#007554);text-decoration:underline;text-underline-offset:2px;white-space:nowrap}",
      ".gpk-zin:empty{display:none}",
      ".gpk-zin{margin-top:6px;padding:8px 12px;border:1px solid var(--color-graphite-15,#E1E2E4);border-radius:8px;background:var(--color-graphite-5,#EFF1F1);font-size:13px;line-height:1.5}",
      ".gpk-zin--ok{background:var(--color-green-5,#EFF9F1);border-color:var(--color-green-15,#D7EEDB)}",
      ".gpk-zin--isp{background:var(--color-warning-5,#FEF6E8);border-color:#F3D9A8}",
      ".gpk-zin p{margin:0 0 4px}.gpk-zin p:last-child{margin-bottom:0}",
      ".gpk-sk{list-style:none;margin:4px 0 6px;padding:0;display:grid;gap:4px}",
      ".gpk-sk li{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 10px}",
      ".gpk-sk b{font-weight:700}",
      ".gpk-past{color:#5B6470}",
      /* Kortelių dar nėra (2026-12-23): vietoj tuščio sąrašo ir atskiro paaiškinimo langelio - viena dėžutė */
      ".gpk--tuscia:not(.gpk--laisva){display:flex;align-items:center;flex-wrap:wrap;gap:8px 12px;padding:8px 12px;background:var(--color-white,#fff);",
      "border:1px solid var(--color-graphite-15,#E1E2E4);border-left:4px solid var(--color-emerald,#00A072);border-radius:8px;font-size:14px;line-height:1.45}",
      ".gpk--tuscia:not(.gpk--laisva) .gpk-eil{display:contents}",
      ".gpk--tuscia .gpk-sel{display:none}",
      ".gpk--tuscia:not(.gpk--laisva) .gpk-zin{flex:1 1 320px;min-width:0;margin:0;padding:0;border:0;background:none;color:#5B6470}",
      ".gpk--tuscia:not(.gpk--laisva) .gpk-mygt{order:1}",
      "@media (max-width:640px){.gpk-sel{flex:1 1 100%;width:100%}.gpk-sant{flex-basis:100%}}",   // U4: procentinis plotis - sąrašo pločio neapsprendžia ilgiausias pavadinimas
      ".gpk[hidden]{display:none!important}",   // .gpk--tuscia turi display:flex - be šios eilutės paslėpta juosta liktų matoma
      "@media print{.gpk{display:none!important}}",
      /* Kortelės kūrimo langas modulyje */
      ".gpk-dlg{margin:auto;width:min(560px,calc(100vw - 24px));max-height:calc(100vh - 24px);border:0;border-radius:14px;padding:0;color:var(--color-graphite,#2E3641);",
      "background:var(--color-white,#fff);box-shadow:0 20px 60px rgba(0,0,0,.25);font-family:var(--font-base,inherit);box-sizing:border-box}",
      ".gpk-dlg *{box-sizing:border-box}",
      ".gpk-dlg::backdrop{background:rgba(20,28,36,.45)}",
      ".gpk-dlg form{display:grid;gap:12px;padding:20px 22px;margin:0}",
      ".gpk-dlg h2{margin:0;font-size:20px;line-height:1.3}",
      ".gpk-dlg-p{margin:0;font-size:14px;line-height:1.5;color:#5B6470}",
      ".gpk-dlg-l{display:grid;gap:4px}",
      ".gpk-dlg label{font-size:14px;font-weight:700}",
      ".gpk-dlg input{font:inherit;font-size:14px;padding:7px 10px;border:1px solid var(--color-graphite-30,#C7CDD3);border-radius:8px;width:100%;color:inherit;background:#fff}",
      ".gpk-dlg input:focus-visible,.gpk-dlg .gpk-btn:focus-visible{outline:2px solid var(--color-emerald-strong,#007554);outline-offset:2px}",
      ".gpk-dlg input[aria-invalid=true]{border-color:#A3192C;box-shadow:0 0 0 1px #A3192C}",
      ".gpk-dlg-kl{font-size:13px;color:#A3192C;font-weight:700}",
      ".gpk-dlg-kl:empty{display:none}",
      ".gpk-dlg-sar{border:1px solid var(--color-graphite-15,#E1E2E4);border-radius:10px;padding:10px 12px;font-size:14px}",
      ".gpk-dlg-sar p{margin:0 0 6px;font-weight:700}",
      ".gpk-dlg dl{margin:0;display:grid;grid-template-columns:minmax(120px,max-content) 1fr;gap:4px 12px}",
      ".gpk-dlg dt{color:#5B6470}",
      ".gpk-dlg dd{margin:0;overflow-wrap:anywhere}",
      ".gpk-dlg-myg{display:flex;flex-wrap:wrap;gap:8px 10px;justify-content:space-between;align-items:center}",
      ".gpk-dlg-myg span{display:flex;flex-wrap:wrap;gap:8px;margin-left:auto}",
      "@media (max-width:480px){.gpk-dlg form{padding:16px}.gpk-dlg dl{grid-template-columns:1fr;gap:0 12px}.gpk-dlg dd{margin-bottom:4px}}"
    ].join("");
    var el = document.createElement("style");
    el.id = STILIUS_ID; el.textContent = css;
    document.head.appendChild(el);
  }

  function elementas(b) {
    if (!b.el) return null;
    return typeof b.el === "function" ? b.el() : document.querySelector(b.el);
  }
  function modulioReiksme(b) {
    if (b.gauk) return b.gauk();
    var e = elementas(b);
    return e ? e.value : undefined;
  }
  function ivykiai(e) {
    e.dispatchEvent(new Event("input", { bubbles: true }));
    e.dispatchEvent(new Event("change", { bubbles: true }));
  }
  function dekModulio(b, v, k) {
    if (b.dek) { b.dek(v, k); return; }
    var e = elementas(b);
    if (!e) return;
    e.value = v;
    ivykiai(e);
  }
  /* „Nenurodyta“: null, undefined, "". Tuščias dalių sąrašas [] reiškia „neskaidomas“ - tai reikšmė. */
  function tusciaReiksme(v) { return v === null || v === undefined || v === ""; }
  function vienoda(laukas, a, b) {
    if (tusciaReiksme(a) && tusciaReiksme(b)) return true;
    if (laukas === "verte") return a > 0 && b > 0 && Math.abs(a - b) < 0.005;
    if (Array.isArray(a) || Array.isArray(b)) return JSON.stringify(a) === JSON.stringify(b);
    return String(a).trim().replace(/\s+/g, " ").toLowerCase() === String(b).trim().replace(/\s+/g, " ").toLowerCase();
  }

  /* Vieta: paduota - jos viduje; kitaip - modulio turinio pradžioje, prieš informacinę skiltį
     (#infoPanelMount yra visuose moduliuose, tad juosta lygiuojasi su turiniu); jei jos nėra - po
     antrašte ir skirtukais. */
  /* Ar modulio reikšmė sutampa su kortelės? Modulis gali duoti savo lyginimą (lygu), kai jo lauko
     forma kita (pvz., PP-qual trukmė tekstu „24 mėn. + 12 mėn. opcija“, kortelėje - 36). */
  function sutampa(b, dab, kv, k) {
    if (b.lygu) return !!b.lygu(dab, kv, k);
    if (b.is) return vienoda(b.kortele, b.is(dab), kv);
    if (b.i) { var i = b.i(kv, k); return i !== null && i !== undefined && vienoda(b.kortele, dab, i); }   // tik viena kryptis - lyginama modulio forma
    return vienoda(b.kortele, dab, kv);
  }

  function idek(el, vieta) {
    var v = typeof vieta === "string" ? document.querySelector(vieta) : vieta;
    if (v) { v.appendChild(el); return; }
    var info = document.getElementById("infoPanelMount");
    if (info && info.parentNode) { info.parentNode.insertBefore(el, info); return; }
    el.classList.add("gpk--laisva");
    var po = document.querySelector(".app-header");
    var sek = po && po.nextElementSibling;
    if (sek && sek.matches && sek.matches(".tabbar,.app-tabs,nav[role=tablist]")) po = sek;
    if (po && po.nextElementSibling && po.nextElementSibling.id === "gpb-juostos") po = po.nextElementSibling;
    if (po && po.parentNode) po.parentNode.insertBefore(el, po.nextSibling);
    else document.body.insertBefore(el, document.body.firstChild);
  }

  function mount(o) {
    o = o || {};
    stilius();
    var laukai = o.laukai || [];
    var ctx = { sar: { busena: "nera", korteles: [] }, kortele: null, pr: null };

    var el = document.createElement("section");
    el.className = "gpk";
    el.id = "gpk";
    el.setAttribute("data-darbas-ne", "");        // kortelės pasirinkimas - ne darbas, kurį galima prarasti
    el.innerHTML = '<div class="gpk-eil"><span class="gpk-ik" aria-hidden="true">' +
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" focusable="false">' +
      '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9h10M7 13h6M7 17h4"/></svg></span>' +
      '<label class="gpk-et" for="gpk-sel"></label><select id="gpk-sel" class="gpk-sel"></select>' +
      '<span class="gpk-sant" id="gpk-sant"></span><span class="gpk-mygt"></span></div>' +
      '<div class="gpk-zin" id="gpk-zin" role="status" aria-live="polite"></div>';
    idek(el, o.vieta);
    var sel = el.querySelector("#gpk-sel");

    function nuoroda(tekstas, fn, pagr) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "gpk-btn" + (pagr ? " gpk-btn--pagr" : "");
      b.textContent = tekstas;
      // Perpiešus juostą mygtukas dažnai dingsta („Naudoti“, „Taikyti“) - klaviatūros naudotojo fokusas tada nukrisdavo į puslapio pradžią
      // (išmatuota 2026-09-29: 10 modulių). Tada fokusas - į kortelės pasirinkimą, kur matyti rezultatas; atvėrus langą ar perkėlus fokusą - neliečiama.
      b.addEventListener("click", function (e) {
        fn(e);
        var gelbek = function () {
          var a = document.activeElement;
          if (b.isConnected || (a && a !== document.body && a !== document.documentElement)) return;
          // Modulis juostą gali perkurti (PP-qual) - tada imamas naujas pasirinkimo laukas, ne šios juostos
          var s = sel.isConnected ? sel : document.getElementById("gpk-sel");
          if (s && !s.disabled) s.focus();
        };
        gelbek(); setTimeout(gelbek, 0);
      });
      return b;
    }

    function skaitykSarasa() { ctx.sar = aktyvios(); }

    /* Mokomajame pavyzdyje (shared/pavyzdys.js) juosta pasirinktos kortelės nerodo ir jos lyginti nesiūlo (2026-12-09, naujo naudotojo
       patikra: pavyzdyje matėsi jūsų tikra kortelė šalia išgalvotų duomenų, o iš naujo ją parinkus - „Pildyti tuščius laukus iš kortelės“).
       Pasirinkimas (ctx.kortele) nekeičiamas - baigus pavyzdį (įvykis „gp-pavyzdys“) juosta vėl rodo jūsų kortelę. */
    function pavyzdyje() { return !!(global.GP_PAVYZDYS && global.GP_PAVYZDYS.aktyvus()); }
    function pieskPavyzdyje() {
      sel.innerHTML = "";
      var po = document.createElement("option"); po.value = ""; po.textContent = t("pavyzdyje"); sel.appendChild(po);
      sel.value = ""; sel.disabled = true;
      el.querySelector("#gpk-sant").textContent = "";
      el.querySelector(".gpk-mygt").innerHTML = "";
      var z = el.querySelector("#gpk-zin"); z.className = "gpk-zin"; z.innerHTML = "";
      var x = document.createElement("p"); x.textContent = t("pavyzdyjeZin"); z.appendChild(x);
    }
    document.addEventListener("gp-pavyzdys", function () { piesk(); });

    function piesk() {
      el.setAttribute("aria-label", t("zyme"));
      el.querySelector(".gpk-et").textContent = t("pirkimas");
      var s = ctx.sar;
      sel.innerHTML = "";
      var tus = document.createElement("option"); tus.value = ""; tus.textContent = t("be"); sel.appendChild(tus);
      var sarase = false;
      s.korteles.forEach(function (k) {
        var op = document.createElement("option");
        op.value = k.id;
        op.textContent = (k.pavadinimas || "?").slice(0, 90) + (k.numeris ? " · " + k.numeris : "");
        if (ctx.kortele && ctx.kortele.id === k.id) sarase = true;
        sel.appendChild(op);
      });
      if (ctx.kortele && !sarase) {           // archyvuota, bet pasirinkta - rodoma, kad nedingtų iš akių
        var a = document.createElement("option");
        a.value = ctx.kortele.id;
        a.textContent = (ctx.kortele.pavadinimas || "?").slice(0, 90) + " (" + t("archyvuota") + ")";
        sel.appendChild(a);
      }
      sel.value = ctx.kortele ? ctx.kortele.id : "";
      var neperskaitoma = s.busena === "sugadinta" || s.busena === "neprieinama";
      sel.disabled = neperskaitoma;
      el.querySelector("#gpk-sant").textContent = ctx.kortele ? santrauka(ctx.kortele) : "";

      var m = el.querySelector(".gpk-mygt");
      m.innerHTML = "";
      if (!neperskaitoma) {
        if (ctx.kortele) m.appendChild(nuoroda(t("redaguoti"), function () { atverk({ id: ctx.kortele.id }); }));
        else m.appendChild(nuoroda(t("kurti"), kurtiIsModulio, !s.korteles.length));
      }
      var a2 = document.createElement("a");
      a2.className = "gpk-a"; a2.href = puslapioAdresas(); a2.target = "_blank"; a2.rel = "noopener";
      a2.textContent = t("visos");
      a2.setAttribute("aria-label", t("visos") + " " + t("naujasSkirtukas"));
      m.appendChild(a2);
      zinute();
    }

    function zinute() {
      el.classList.toggle("gpk--tuscia", !pavyzdyje() && !ctx.kortele && !ctx.sar.korteles.length && ctx.sar.busena !== "sugadinta" && ctx.sar.busena !== "neprieinama");
      if (pavyzdyje()) { pieskPavyzdyje(); return; }      // ir piesk() pabaigoje - todėl patikra viena, čia
      var z = el.querySelector("#gpk-zin");
      z.className = "gpk-zin";
      z.innerHTML = "";
      var s = ctx.sar;
      var p = function (tekstas) { var x = document.createElement("p"); x.textContent = tekstas; z.appendChild(x); return x; };
      if (s.busena === "sugadinta" || s.busena === "neprieinama") {
        z.classList.add("gpk-zin--isp");
        p(global.GP_SAUGYKLA ? global.GP_SAUGYKLA.pranesimas(s.r, t("pavKorteles")) : t("nerasta"));
        return;
      }
      if (ctx.info) { p(ctx.info); }
      if (!ctx.kortele) {
        if (!s.korteles.length) { if (!ctx.info) p(t("nera")); return; }
        var n = s.korteles[0];
        var x = p(t("pasiulymas") + " „" + n.pavadinimas + "“ ");
        x.appendChild(nuoroda(t("naudoti"), function () { pasirink(n.id, { pildyti: true }); }));
        return;
      }
      /* Laukų šiame vaizde dar nėra - nei „sutampa“, nei skirtumų: nėra su kuo lyginti. */
      var nr = o.nerodoma ? o.nerodoma(ctx.kortele) : null;
      if (nr) { p(nr); return; }
      var pr = ctx.pr;
      if (!pr) return;
      if (pr.uzpildyta.length) {
        z.classList.add("gpk-zin--ok");
        p(t("uzpildyta") + " " + pr.uzpildyta.map(function (b) { return mazaja(laukoPav(b.kortele)); }).join(", ") + ".");
      }
      if (pr.skiriasi.length) {
        z.className = "gpk-zin gpk-zin--isp";
        p(t("skiriasi"));
        var ul = document.createElement("ul"); ul.className = "gpk-sk";
        pr.skiriasi.forEach(function (b) {
          var li = document.createElement("li");
          var v = document.createElement("span");
          var zalia = modulioReiksme(b), dabar = b.is ? b.is(zalia) : zalia;
          v.innerHTML = "<b></b> ";
          v.querySelector("b").textContent = laukoPav(b.kortele) + ":";
          v.appendChild(document.createTextNode(t("modulyje") + " „" + ((dabar !== undefined && dabar !== null && reiksmesTekstas(b.kortele, dabar)) || zalia) + "“, " +
            t("kortelejeZ") + " „" + reiksmesTekstas(b.kortele, ctx.kortele[b.kortele]) + "“"));
          li.appendChild(v);
          var btn = nuoroda(t("taikyti"), function () { taikykViena(b); });
          btn.setAttribute("aria-label", t("taikyti") + ": " + laukoPav(b.kortele));
          li.appendChild(btn);
          if (b.pastaba) { var ps = document.createElement("span"); ps.className = "gpk-past"; ps.textContent = b.pastaba; li.appendChild(ps); }
          ul.appendChild(li);
        });
        z.appendChild(ul);
        if (pr.skiriasi.length > 1) z.appendChild(nuoroda(t("taikytiVisas"), function () { taikykViena(null); }));
      } else if (!pr.uzpildyta.length && !ctx.info) {
        z.classList.add("gpk-zin--ok");
        p(t("sutampa"));
      }
      if (pr.nepritaikoma.length) {
        p(t("nepritaikoma") + " " + pr.nepritaikoma.map(function (b) {
          var kv = ctx.kortele[b.kortele];
          var pst = typeof b.neimanoma === "function" ? b.neimanoma(kv, ctx.kortele) : b.neimanoma;
          return mazaja(laukoPav(b.kortele)) + " („" + reiksmesTekstas(b.kortele, kv) + "“" + (pst ? " - " + pst : "") + ")";
        }).join(", ") + ".").className = "gpk-past";
      }
    }

    /* Kortelės reikšmės į modulį: tušti (ar tik numatytieji) laukai užpildomi, skirtingi - tik parodomi. */
    function taikyk(k, perrasyti) {
      var r = { uzpildyta: [], skiriasi: [], nepritaikoma: [] };
      laukai.forEach(function (b) {
        var kv = k[b.kortele];
        if (tusciaReiksme(kv)) return;
        var i = b.i ? b.i(kv, k) : kv;
        if (i === null || i === undefined) { r.nepritaikoma.push(b); return; }
        var dab = modulioReiksme(b);
        if (dab === undefined) return;                       // laukas šiame vaizde nerodomas ir būsenos nėra
        var tuscias = dab === "" || dab === null || (b.numatyta && b.numatyta(k));
        if (tuscias || perrasyti) {
          if (!sutampa(b, dab, kv, k)) { dekModulio(b, i, k); r.uzpildyta.push(b); }
        } else if (!sutampa(b, dab, kv, k)) r.skiriasi.push(b);
      });
      if (r.uzpildyta.length && o.poTaikymo) o.poTaikymo(r.uzpildyta.map(function (b) { return b.kortele; }));
      return r;
    }
    function skirtumai() {
      if (!ctx.kortele) return;
      var k = ctx.kortele, r = { uzpildyta: ctx.pr ? ctx.pr.uzpildyta : [], skiriasi: [], nepritaikoma: [] };
      laukai.forEach(function (b) {
        var kv = k[b.kortele];
        if (tusciaReiksme(kv)) return;
        var i = b.i ? b.i(kv, k) : kv;
        if (i === null || i === undefined) { r.nepritaikoma.push(b); return; }
        var dab = modulioReiksme(b);
        if (dab === undefined || dab === "" || dab === null || (b.numatyta && b.numatyta(k))) return;
        if (!sutampa(b, dab, kv, k)) r.skiriasi.push(b);
      });
      ctx.pr = r;
    }
    function taikykViena(b) {
      var k = ctx.kortele;
      if (!k) return;
      var rinkinys = b ? [b] : ctx.pr.skiriasi.slice();
      rinkinys.forEach(function (x) { var i = x.i ? x.i(k[x.kortele], k) : k[x.kortele]; if (i !== null && i !== undefined) dekModulio(x, i, k); });
      if (o.poTaikymo) o.poTaikymo(rinkinys.map(function (x) { return x.kortele; }));
      ctx.info = "";
      skirtumai();
      ctx.pr.uzpildyta = (ctx.pr.uzpildyta || []).concat(rinkinys.filter(function (x) { return ctx.pr.uzpildyta.indexOf(x) < 0; }));
      zinute();
      /* Paspaustas mygtukas dingo - fokusas lieka juostoje (kitas „Taikyti“ arba pasirinkimas). */
      var kitas = el.querySelector(".gpk-sk button");
      (kitas || sel).focus();
    }

    /* Modulyje jau įvestas KITAS pirkimas (pavadinimas skiriasi)? Klausiama pačioje juostoje - be
       confirm(), kuris stabdo puslapį. „Ne“ - kortelė nepasirenkama, niekas nekeičiama. */
    function kitasPirkimas(k) {
      if (!o.klaustiKitoPirkimo || (ctx.kortele && ctx.kortele.id === k.id) || !k.pavadinimas) return Promise.resolve(true);
      var b = null;
      laukai.forEach(function (x) { if (x.kortele === "pavadinimas") b = x; });
      var dab = b ? modulioReiksme(b) : "";
      if (!b || dab === undefined || dab === null || String(dab).trim() === "" || sutampa(b, dab, k.pavadinimas, k)) return Promise.resolve(true);
      return new Promise(function (ats) {
        var z = el.querySelector("#gpk-zin");
        z.className = "gpk-zin gpk-zin--isp";
        z.innerHTML = "";
        var pp = document.createElement("p");
        pp.textContent = t("kitas1") + " „" + String(dab).trim() + "“. " + t("kitas2") + " „" + k.pavadinimas + "“?";
        z.appendChild(pp);
        var pildyti = nuoroda(t("kitasTaip"), function () { ats(true); }, true);
        var ne = nuoroda(t("kitasNe"), function () { ats(false); });
        var e = document.createElement("p"); e.appendChild(pildyti); e.appendChild(document.createTextNode(" ")); e.appendChild(ne);
        z.appendChild(e);
        pildyti.focus();
      });
    }

    function pasirink(id, x) {
      x = x || {};
      var k = null;
      ctx.sar.korteles.forEach(function (y) { if (y.id === id) k = y; });
      if (!k) k = gauk(id);
      if (!k) { ctx.kortele = null; ctx.pr = null; ctx.info = t("nerasta"); piesk(); return Promise.resolve(false); }
      return (x.savas ? Promise.resolve(true) : kitasPirkimas(k)).then(function (toliau) {
        return toliau === false ? false : (o.pries ? o.pries(k, ctx.kortele) : true);
      }).then(function (gerai) {
        if (gerai === false) { piesk(); return false; }
        ctx.kortele = k;
        ctx.info = x.info || "";
        ctx.pr = x.pildyti === false ? null : taikyk(k, false);
        if (!ctx.pr) skirtumai();
        piesk();
        if (o.onPasirinkta) o.onPasirinkta(k, ctx.pr);
        return true;
      });
    }
    function atsiek() {
      ctx.kortele = null; ctx.pr = null; ctx.info = "";
      piesk();
      if (o.onPasirinkta) o.onPasirinkta(null, null);
    }

    sel.addEventListener("change", function () {
      if (!sel.value) atsiek();
      else pasirink(sel.value, { pildyti: true });
    });

    /* Modulio laukų pokyčiai - skirtumai perskaičiuojami (be jokio taikymo). */
    var laikas = null;
    function perskaiciuok() {
      clearTimeout(laikas);
      laikas = setTimeout(function () { if (ctx.kortele) { ctx.info = ""; skirtumai(); zinute(); } }, 250);
    }
    document.addEventListener("change", function (e) { if (!el.contains(e.target)) perskaiciuok(); }, true);
    document.addEventListener("input", function (e) { if (!el.contains(e.target)) perskaiciuok(); }, true);

    /* Kortelės puslapis naujame skirtuke (atverkPuslapi): išsaugojus ten - kortelė pasirenkama čia. */
    function issaugotaKitur(id) {
      skaitykSarasa();
      var buvo = ctx.kortele && ctx.kortele.id;
      if (buvo === id) { ctx.kortele = gauk(buvo); ctx.info = ""; skirtumai(); piesk(); }
      else pasirink(id, { pildyti: true, info: t("sukurta") });
    }
    function atverk(x) {
      var w = atverkPuslapi({ id: x.id, laukai: x.laukai, modulis: o.modulis || "", onIssaugota: issaugotaKitur });
      if (!w) { ctx.info = t("blokuota"); zinute(); }
    }
    function kurtiIsModulio() {
      var duom = {};
      laukai.forEach(function (b) {
        var dab = modulioReiksme(b);
        if (dab === undefined || dab === "" || dab === null || (b.numatyta && b.numatyta({}))) return;   // kortelės dar nėra - tuščia (2027-01-01)
        var v = b.is ? b.is(dab) : dab;
        if (v !== undefined && v !== null && v !== "") duom[b.kortele] = v;
      });
      /* Kortelė kuriama čia pat (langas modulyje); „Pildyti kortelių puslapyje“ - naujame skirtuke, kaip iki šiol. */
      kurkLange(duom, { modulis: o.modulis || "", onIssaugota: issaugotaKitur }).then(function (r) {
        if (r && r.id) {
          skaitykSarasa();
          /* Mygtukas „Sukurti ...“ virto „Keisti kortelę“ - fokusas grąžinamas į juostos pasirinkimą. */
          pasirink(r.id, { pildyti: true, info: t("sukurta"), savas: true }).then(function () { sel.focus(); });
        }
        else if (r && r.blokuota) { ctx.info = t("blokuota"); zinute(); }
      });
    }
    /* Kitame lange pakeistos kortelės: sąrašas atnaujinamas, pasirinkta - neperrašoma. */
    global.addEventListener("storage", function (e) {
      if (e.key !== RAKTAS) return;
      atnaujink(true);
    });
    function atnaujink(isKitoLango) {
      skaitykSarasa();
      if (ctx.kortele) {
        var nauja = gauk(ctx.kortele.id);
        if (!nauja) { ctx.kortele = null; ctx.pr = null; ctx.info = t("nerasta"); }
        else {
          if (isKitoLango && nauja.atnaujinta !== ctx.kortele.atnaujinta) ctx.info = t("atnaujinta");
          ctx.kortele = nauja; skirtumai();
        }
      }
      piesk();
    }

    skaitykSarasa();
    piesk();
    var is = null;
    try { is = new URLSearchParams(global.location.search).get("kortele"); } catch (e) { is = null; }
    /* Nuoroda „?kortele=“ (pvz., iš „Mano pirkimai“): dalis modulių savo būseną sukuria per DOMContentLoaded
       (PP-negotiation, PP-ts, kaštų ir naudos analizė), o juosta jungiama anksčiau - tada kortelė parenkama po jų. */
    if (is) {
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { pasirink(is, { pildyti: true }); });
      else pasirink(is, { pildyti: true });
    }

    /* Kalba: dvikalbiuose moduliuose juosta persijungia kartu su <html lang>. */
    if (typeof MutationObserver !== "undefined") {
      new MutationObserver(piesk).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    }

    return {
      el: el,
      pasirinkta: function () { return ctx.kortele; },
      pasirink: pasirink,
      atsiek: atsiek,
      atnaujink: function () { atnaujink(false); },
      /* naujiDuomenys: modulio laukai pakeisti ne iš kortelės (pvz., įkeltas juodraštis) - „užpildyta“ nebegalioja. */
      skirtumai: function (naujiDuomenys) {
        if (naujiDuomenys && ctx.pr) { ctx.pr.uzpildyta = []; ctx.info = ""; }
        skirtumai(); zinute(); return ctx.pr;
      },
      pritaikyk: function () {
        if (!ctx.kortele) return null;
        ctx.info = "";
        ctx.pr = taikyk(ctx.kortele, false);
        piesk();
        return ctx.pr;
      }
    };
  }

  global.GP_KORTELE = {
    SCHEMA: SCHEMA, RAKTAS: RAKTAS,
    OBJEKTAI: OBJEKTAI, BUSENOS: BUSENOS, REZIMAI: REZIMAI, LAUKAI: LAUKAI, SPRENDIMAI: SPRENDIMAI, PREKIU_LAUKAI: PREKIU_LAUKAI, KIBER_LAUKAI: KIBER_LAUKAI,
    vykdytojai: vykdytojai, vykdytojas: vykdytojas,
    tuscia: tuscia, normalizuok: normalizuok, sandara: sandara,
    skaityk: skaityk, aktyvios: aktyvios, gauk: gauk, issaugok: issaugok, archyvuok: archyvuok, pridekVeiksmus: pridekVeiksmus,
    irasykGrafika: irasykGrafika, grafikoForma: grafikoForma, grafikasNekeicia: grafikasNekeicia,
    irasykVertinima: irasykVertinima, salinkVertinima: salinkVertinima, vertinimoForma: vertinimoForma, irasoData: irasoData,
    irasykDerybas: irasykDerybas, irasykVerte: irasykVerte, irasykZaliaji: irasykZaliaji, panasiuForma: panasiuForma, PANASIU_RIBA: PANASIU_RIBA, zaliojoForma: zaliojoForma, derybuForma: derybuForma, derybuRezultatuForma: derybuRezultatuForma, APIMTYS: APIMTYS,
    pradekIsNaujo: pradekIsNaujo, pazymekPerziureta: pazymekPerziureta, importuok: importuok,
    saugykla: function () { return saug({}); },
    SALTINIAI: SALTINIAI, ISTORIJOS_RIBA: ISTORIJOS_RIBA, ISTORIJOS_NUO: ISTORIJOS_NUO, ISTORIJOS_LAUKAI: ISTORIJOS_LAUKAI,
    saltinioPav: saltinioPav, saltinisIsModulio: saltinisIsModulio, istorijaiReiksme: istorijaiReiksme,
    istorijosTekstas: istorijosTekstas, kilmesTekstas: kilmesTekstas, istorijosForma: istorijosForma, kilmesForma: kilmesForma,
    naudokSaugykla: naudokSaugykla,
    tikrink: tikrink, pastabos: pastabos,
    bvpzTinkamumas: bvpzTinkamumas,
    TERMINU_LAUKAI: TERMINU_LAUKAI, terminuEtapai: terminuEtapai, terminoPav: terminoPav, terminasIsVpt: terminasIsVpt, paskutinisTerminas: paskutinisTerminas,
    santrauka: santrauka, formatas: formatas, budoPav: budoPav, laukoPav: laukoPav, mazaja: mazaja, reiksmesTekstas: reiksmesTekstas,
    objektoPav: function (id, l) { return pav(OBJEKTAI, id, l); },
    busenosPav: function (id, l) { return pav(BUSENOS, id, l); },
    puslapioAdresas: puslapioAdresas, atverkPuslapi: atverkPuslapi,
    PROTOKOLO_RAKTAS: PROTOKOLO_RAKTAS, isProtokolo: isProtokolo, protokoloPerkelimas: protokoloPerkelimas,
    kurkLange: kurkLange,
    mount: mount
  };
})(typeof window !== "undefined" ? window : this);
