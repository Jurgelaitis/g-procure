/* ============================================================================
 * G-Procure  shared/garantija.js   (window.GP_GARANTIJA)
 * ----------------------------------------------------------------------------
 * Užtikrinimo patikra (2026-12-04, naudotojo sprendimas „Darome abu“ - VP PRO siūlymas „Garantijos patikra“).
 * Žmogus įrašo, ko reikalauja pirkimo dokumentai ar Sutartis ir kas parašyta pateiktoje banko garantijoje ar draudimo bendrovės laidavime.
 * Įrankis palygina, parodo neatitikimus ir parengia du Word failus: patikros lapą (vidaus dokumentas) ir laišką užtikrinimą išdavusiam
 * bankui ar draudimo bendrovei. Pats užtikrinimo dokumentas niekur nekeliamas ir nesaugomas. Be DI ir be serverio.
 *
 *   RUSYS              sutarties | pasiulymo
 *   LAUKAI             įvesties laukai (raktas, pavadinimas, tipas, parinktys, kuriai rūšiai); juos piešia įrankis savo stiliumi
 *   KLAUSIMAI          klausimai Taip / Ne / Neaišku: kuris atsakymas reiškia neatitikimą ir kodėl
 *   forma(d)           saugykloje laikomi duomenys (nepatikimi) -> švarūs duomenys arba null
 *   patikra(d, o)      -> { eilutes: [{ lygis: klaida | tikrinti | truksta | gerai | info, tekstas }], neatitikimu, busena, zyma }
 *   lapoTurinys(d, o)  patikros lapas (GP_VERTINIMO_PRIEDAS blokai);   laiskoTurinys(d, o) - laiškas išdavėjui
 *   atsisiusk(vieta, kuris, d, o)  Word failas su eiga ir klaida toje pačioje vietoje (GP_BUSENA); kuris: "lapas" | "laiskas"
 *   o = { rezimas: "PI" | "VPI", tiekejas, pirkejas, pirkimas, sutartis, numeris }
 *
 * Kodėl taip (PP-teise registras, LVAT sprendimai perskaityti e-tar):
 *   - LVAT 2026-10-28 nutartis Nr. eA-382-968/2026 (pagal VPĮ): priimtas laidavimas atlygino tik tiesioginius nuostolius, jo suma mažėjo vykdant
 *     sutartį ir jame nebuvo sutartyje su delspinigiais susieto pagrindo - tai laikyta esminiu pirkimo sąlygų pakeitimu (23-24 p.);
 *   - LVAT 2026-09-30 nutartis Nr. eA-406-629/2026: laidavimo raštų suma neatitiko pirkimo sąlygų - pažeidimas (59-61, 67 p.);
 *   - LVAT 2026-10-21 nutartis Nr. eA-570-556/2026 (pagal VPĮ): sutartis ilgai vykdyta be galiojančio užtikrinimo - esminis pakeitimas (40-42 p.);
 *   - LVAT 2026-10-28 sprendimas Nr. eA-636-821/2026 (pagal VPĮ): pratęsus sutartį užtikrinimas nepratęstas - pažeidimas (40 p.);
 *   - LVAT 2026-11-25 nutartis Nr. eA-661-815/2026 (pagal VPĮ): užtikrinimas nepateiktas per sutartyje nustatytą terminą, todėl sutartis
 *     neįsigaliojo, bet buvo vykdoma - esminis pirkimo sąlygų pažeidimas (87, 95 p.).
 * ==========================================================================*/
(function (root) {
  "use strict";
  if (root.GP_GARANTIJA) return;

  var BYLOS = {
    sumazeja: "LVAT 2026-10-28 nutartis Nr. eA-382-968/2026, byla pagal VPĮ",
    suma: "LVAT 2026-09-30 nutartis Nr. eA-406-629/2026",
    galioja: "LVAT 2026-10-21 nutartis Nr. eA-570-556/2026, byla pagal VPĮ",
    pratesimas: "LVAT 2026-10-28 sprendimas Nr. eA-636-821/2026, byla pagal VPĮ",
    laiku: "LVAT 2026-11-25 nutartis Nr. eA-661-815/2026, byla pagal VPĮ"
  };

  var RUSYS = {
    sutarties: { pav: "Sutarties įvykdymo užtikrinimas", kilm: "Sutarties įvykdymo užtikrinimo" },
    pasiulymo: { pav: "Pasiūlymo galiojimo užtikrinimas", kilm: "pasiūlymo galiojimo užtikrinimo" }
  };
  var FORMOS = { garantija: "banko garantija", laidavimas: "draudimo bendrovės laidavimas", kita: "kitas užtikrinimas" };
  var FORMOS_KILM = { garantija: "banko garantijos", laidavimas: "laidavimo draudimo rašto", kita: "užtikrinimo dokumento" };
  var TNN = [["", "- pasirinkite -"], ["taip", "Taip"], ["ne", "Ne"], ["neaisku", "Neaišku"]];
  var TIKRUMAS = [["", "- pasirinkite -"], ["neklausta", "Dar neklausta"], ["laukiama", "Paklausta, laukiama atsakymo"], ["patvirtino", "Išdavėjas patvirtino"], ["neisdave", "Išdavėjas atsakė, kad neišdavė"]];

  /* Laukai. rusis - tik tai rūšiai; grupe - kuriai formos daliai. */
  var LAUKAI = [
    { k: "reikSuma", grupe: "reik", pav: "Reikalaujama suma, Eur", tipas: "suma", uz: "Iš pirkimo dokumentų ar Sutarties, pvz., 10 % Sutarties kainos." },
    { k: "reikIki", grupe: "reik", pav: "Turi galioti bent iki", tipas: "data", uz: "Sutartyje dažnai - visą vykdymo laikotarpį ir dar tam tikrą dienų skaičių." },
    { k: "reikIki", grupe: "reik", rusis: "pasiulymo", pav: "Turi galioti bent iki", tipas: "data", uz: "Paprastai - ne trumpiau nei pasiūlymo galiojimo terminas." },
    { k: "reikSusieta", grupe: "reik", rusis: "sutarties", pav: "Kada pagal Sutartį galima reikalauti išmokėti (neprivaloma)", tipas: "tekstas", pvz: "pvz., kai delspinigiai pasiekia 0,7 % Sutarties kainos",
      uz: "Jei Sutartis su užtikrinimu sieja konkrečius atvejus, įrašykite juos: patikra paklaus, ar jie apimti." },
    { k: "forma", grupe: "pat", pav: "Kas pateikta", tipas: "pasirinkimas", parinktys: [["", "- pasirinkite -"], ["garantija", "Banko garantija"], ["laidavimas", "Draudimo bendrovės laidavimas"], ["kita", "Kitas užtikrinimas"]] },
    { k: "davejas", grupe: "pat", pav: "Kas išdavė", tipas: "tekstas", pvz: "pvz., AB „...“ bankas" },
    { k: "nr", grupe: "pat", pav: "Dokumento Nr.", tipas: "tekstas" },
    { k: "data", grupe: "pat", pav: "Išdavimo data", tipas: "data" },
    { k: "suma", grupe: "pat", pav: "Suma, Eur", tipas: "suma" },
    { k: "galiojaIki", grupe: "pat", pav: "Galioja iki", tipas: "data" }
  ];
  /* Klausimai: blogas - atsakymas, reiškiantis neatitikimą; byla - kodėl tai svarbu. */
  var KLAUSIMAI = [
    { k: "gavejas", q: "Ar naudos gavėjas - jūsų įmonė (perkantysis subjektas)?", trumpai: "naudos gavėjas", blogas: "ne",
      neatitinka: "Naudos gavėjas - ne jūsų įmonė." },
    { k: "tiekejas", q: "Ar užtikrinimas duotas už tą patį tiekėją (tiekėjų grupę), kuris pateikė pasiūlymą ar sudarė Sutartį?", trumpai: "už kurį tiekėją", blogas: "ne",
      neatitinka: "Užtikrinimas duotas už kitą tiekėją." },
    { k: "pirkimas", q: "Ar nurodytas tas pats pirkimas ar Sutartis?", trumpai: "pirkimas ar Sutartis", blogas: "ne",
      neatitinka: "Nurodytas kitas pirkimas ar Sutartis." },
    { k: "salygos", q: "Ar išmokėjimo sąlygos tokios pat kaip dokumentuose (nėra papildomų sąlygų, pvz., teismo sprendimo ar tiekėjo sutikimo)?", trumpai: "išmokėjimo sąlygos", blogas: "ne",
      neatitinka: "Išmokėti keliamos sąlygos, kurių nėra dokumentuose." },
    { k: "laiku", rusis: "sutarties", q: "Ar užtikrinimas pateiktas per Sutartyje nustatytą terminą?", trumpai: "ar pateiktas laiku", blogas: "ne",
      neatitinka: "Užtikrinimas nepateiktas per Sutartyje nustatytą terminą.",
      pasekme: "Patikrinkite, ar Sutartis įsigalioja tik pateikus užtikrinimą: jei taip, ji dar neįsigaliojo, o tokios Sutarties vykdymas laikytas esminiu pirkimo sąlygų pažeidimu (" + BYLOS.laiku + ")." },
    { k: "mazeja", rusis: "sutarties", q: "Ar suma mažėja vykdant Sutartį, nors Sutartis to nenumato?", trumpai: "ar suma mažėja", blogas: "taip",
      neatitinka: "Suma mažėja vykdant Sutartį, nors Sutartis to nenumato.", byla: "sumazeja" },
    { k: "tiesioginiai", rusis: "sutarties", q: "Ar atlyginami tik tiesioginiai nuostoliai, nors dokumentai to neriboja?", trumpai: "kokie nuostoliai atlyginami", blogas: "taip",
      neatitinka: "Atlyginami tik tiesioginiai nuostoliai, nors dokumentai to neriboja.", byla: "sumazeja" },
    { k: "susieta", rusis: "sutarties", reikia: "reikSusieta", q: "Ar apimti visi atvejai, kuriems Sutartis numato užtikrinimą?", trumpai: "Sutartyje numatyti atvejai", blogas: "ne",
      neatitinka: "Apimti ne visi atvejai, kuriems Sutartis numato užtikrinimą.", byla: "sumazeja" }
  ];

  function svarus(s) { return String(s == null ? "" : s).replace(/[\u2013\u2014]/g, "-").replace(/[\s ]+/g, " ").trim(); }
  function data(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || "")), x = m && new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return x && x.getUTCMonth() === +m[2] - 1 && x.getUTCDate() === +m[3] ? m[0] : "";
  }
  function suma(n) { return typeof n === "number" && isFinite(n) && n >= 0 && n < 1e12 ? Math.round(n * 100) / 100 : null; }
  function eur(n) { var M = root.GP_MONEY, t = M && n > 0 ? M.formatEUR(n) : null; return (t || (n === 0 ? "0" : String(n).replace(".", ","))) + " Eur"; }
  function rusis(d) { return d && d.rusis === "pasiulymo" ? "pasiulymo" : "sutarties"; }
  function laukai(r) { return LAUKAI.filter(function (x) { return !x.rusis ? !LAUKAI.some(function (y) { return y.k === x.k && y.rusis === r; }) : x.rusis === r; }); }
  function klausimai(d) {
    var r = rusis(d);
    return KLAUSIMAI.filter(function (q) { return (!q.rusis || q.rusis === r) && (!q.reikia || svarus(d[q.reikia])); });
  }
  /* Rūšis sakinio viduryje: „Sutarties“ - didžiąja (apibrėžta sąvoka), „pasiūlymo“ - mažąja. kilm - kilmininkas. */
  function tekste(r, kilm) { var x = RUSYS[r][kilm ? "kilm" : "pav"]; return r === "sutarties" ? x : x.charAt(0).toLocaleLowerCase("lt") + x.slice(1); }
  function teise(raktas, rez) { var T = root.GP_TEISE; try { return T ? T.cit(raktas, rez) : ""; } catch (e) { return ""; } }

  /* ---------- Saugykla: tik žinomi laukai ir ribos ---------- */
  function forma(d) {
    if (!d || typeof d !== "object") return null;
    var o = { rusis: rusis(d) }, t = function (x, n) { return svarus(x).slice(0, n); };
    o.reikSuma = suma(d.reikSuma); o.reikIki = data(d.reikIki); o.reikSusieta = t(d.reikSusieta, 300);
    o.forma = Object.prototype.hasOwnProperty.call(FORMOS, d.forma) ? d.forma : ""; o.davejas = t(d.davejas, 200); o.nr = t(d.nr, 60); o.data = data(d.data);
    o.suma = suma(d.suma); o.galiojaIki = data(d.galiojaIki);
    KLAUSIMAI.forEach(function (q) { o[q.k] = ["taip", "ne", "neaisku"].indexOf(d[q.k]) >= 0 ? d[q.k] : ""; });
    o.tikrumas = TIKRUMAS.some(function (x) { return x[0] && x[0] === d.tikrumas; }) ? d.tikrumas : "";
    o.tikrumoData = data(d.tikrumoData);
    return o;
  }
  function pradeta(d) {
    if (!d) return false;
    return laukai(rusis(d)).some(function (x) { var v = d[x.k]; return v != null && v !== ""; }) || KLAUSIMAI.some(function (q) { return !!d[q.k]; }) || !!d.tikrumas;
  }

  /* ---------- Patikra ---------- */
  function patikra(d, o) {
    d = forma(d) || forma({}); o = o || {};
    var r = rusis(d), E = [], neat = 0;
    var add = function (lygis, tekstas, trumpai) { E.push({ lygis: lygis, tekstas: tekstas, trumpai: trumpai || tekstas }); if (lygis === "klaida") neat++; };
    if (!pradeta(d)) return { eilutes: [], neatitikimu: 0, busena: "nepradeta", zyma: "nepradėta" };

    // Suma
    if (d.reikSuma == null) add("truksta", "Įrašykite reikalaujamą sumą.");
    if (d.suma == null) add("truksta", "Įrašykite užtikrinimo sumą.");
    if (d.reikSuma != null && d.suma != null) {
      if (Math.round(d.suma * 100) < Math.round(d.reikSuma * 100)) add("klaida", "Suma " + eur(d.suma) + " mažesnė už reikalaujamą " + eur(d.reikSuma) + ". Sąlygų neatitinkanti suma laikyta pažeidimu (" + BYLOS.suma + ").",
        "suma " + eur(d.suma) + " mažesnė už reikalaujamą " + eur(d.reikSuma));
      else add("gerai", "Suma " + eur(d.suma) + " ne mažesnė už reikalaujamą.");
    }
    // Galiojimas
    if (!d.reikIki) add("truksta", "Įrašykite, iki kada užtikrinimas turi galioti.");
    if (!d.galiojaIki) add("truksta", "Įrašykite, iki kada užtikrinimas galioja.");
    if (d.reikIki && d.galiojaIki) {
      if (d.galiojaIki < d.reikIki) add("klaida", "Galioja iki " + d.galiojaIki + ", o turi galioti bent iki " + d.reikIki + "." +
        (r === "sutarties" ? " Sutarties vykdymą be galiojančio užtikrinimo teismas laikė esminiu pakeitimu (" + BYLOS.galioja + ")." : ""),
        "galioja iki " + d.galiojaIki + ", o turi galioti bent iki " + d.reikIki);
      else add("gerai", "Galioja iki " + d.galiojaIki + " - ne trumpiau, nei reikia.");
    }
    if (d.data && d.galiojaIki && d.galiojaIki < d.data) add("klaida", "Galiojimo pabaiga (" + d.galiojaIki + ") ankstesnė už išdavimo datą (" + d.data + ").", "galiojimo pabaiga ankstesnė už išdavimo datą");
    if (!d.forma) add("truksta", "Pasirinkite, kas pateikta.");
    if (!svarus(d.davejas)) add("truksta", "Įrašykite, kas išdavė.");

    // Klausimai
    klausimai(d).forEach(function (q) {
      var v = d[q.k];
      if (!v) add("truksta", "Atsakykite: " + q.q);
      else if (v === q.blogas) add("klaida", q.neatitinka + (q.byla ? " Tai laikyta esminiu pirkimo sąlygų pakeitimu (" + BYLOS[q.byla] + ")." : "") + (q.pasekme ? " " + q.pasekme : ""), q.neatitinka.replace(/\.$/, "").replace(/^\p{Lu}/u, function (c) { return c.toLocaleLowerCase("lt"); }));
      else if (v === "neaisku") add("tikrinti", "Neaišku: " + q.trumpai + ". Paklauskite tiekėjo ar išdavėjo.");
    });

    // Tikrumas
    if (d.tikrumas === "neisdave") add("klaida", "Išdavėjas atsakė, kad šio dokumento neišdavė.", "išdavėjas atsakė, kad dokumento neišdavė");
    else if (d.tikrumas === "patvirtino") add("gerai", "Išdavėjas patvirtino, kad dokumentą išdavė" + (d.tikrumoData ? " (" + d.tikrumoData + ")" : "") + ".");
    else add("tikrinti", "Tikrumą patvirtina tik išdavėjas. " + (d.tikrumas === "laukiama" ? "Laukiama atsakymo." : "Parenkite laišką išdavėjui (mygtukas žemiau).") +
      " Adresą imkite iš išdavėjo oficialios svetainės, ne iš paties dokumento.");

    // Pasekmės ir priminimai
    if (neat) add("info", r === "sutarties"
      ? "Prašykite tiekėjo pateikti reikalavimus atitinkantį užtikrinimą. Priėmus neatitinkantį, teismas tai laikė esminiu pirkimo sąlygų pakeitimu (" + BYLOS.sumazeja + ")."
      : "Sprendimą dėl pasiūlymo, kurio užtikrinimas neatitinka reikalavimų, komisija priima pagal pirkimo dokumentus.");
    if (r === "sutarties") add("info", "Pratęsus Sutarties terminą, užtikrinimas turi galioti ir naujam terminui. Nepratęstas užtikrinimas pripažintas pažeidimu (" + BYLOS.pratesimas + ").");
    else {
      var c = (o.rezimas || "PI") === "PI" ? teise("galiojimo_pratesimas", "PI") : "";
      add("info", "Pratęsus pasiūlymų galiojimą, prašykite pratęsti ir užtikrinimą." + (c ? " Tiekėjas gali atsisakyti pratęsti pasiūlymo galiojimą neprarasdamas teisės į užtikrinimą (" + c + ")." : ""));
    }
    var truksta = E.some(function (x) { return x.lygis === "truksta"; }), tikr = E.some(function (x) { return x.lygis === "tikrinti"; });
    var busena = neat ? "neatitinka" : truksta ? "nebaigta" : tikr ? "tikrinti" : "atitinka";
    var zyma = neat ? (neat === 1 ? "1 neatitikimas" : neat + (neat % 10 >= 2 && neat % 10 <= 9 && (neat % 100 < 10 || neat % 100 > 20) ? " neatitikimai" : " neatitikimų"))
      : truksta ? "nebaigta" : tikr ? (d.tikrumas === "patvirtino" ? "yra neaiškumų" : "laukiama patvirtinimo") : "atitinka";
    return { eilutes: E, neatitikimu: neat, busena: busena, zyma: zyma };
  }

  /* ---------- Word: patikros lapas ---------- */
  var ATS = { taip: "Taip", ne: "Ne", neaisku: "Neaišku" };
  function lapoTurinys(d, o) {
    d = forma(d) || forma({}); o = o || {};
    var r = rusis(d), P = patikra(d, o), B = [], n = 0, v = function (x) { return svarus(x) || "-"; };
    var p = function (t) { B.push({ t: "p", nr: (++n) + ".", tekstas: t, r: false }); };
    p("Kas tikrinta: " + tekste(r) + (d.forma ? " (" + FORMOS[d.forma] + ")" : "") + ".");
    p("Tiekėjas: " + v(o.tiekejas) + ". Išdavė: " + v(d.davejas) + (d.nr ? ", Nr. " + d.nr : "") + (d.data ? ", " + d.data : "") + ".");
    var isv = function (blogai, gerai) { return blogai ? "Neatitinka" : gerai ? "Atitinka" : "Nepatikrinta"; };
    var eil = [
      ["Suma", d.reikSuma != null ? eur(d.reikSuma) : "-", d.suma != null ? eur(d.suma) : "-",
        isv(d.reikSuma != null && d.suma != null && Math.round(d.suma * 100) < Math.round(d.reikSuma * 100), d.reikSuma != null && d.suma != null)],
      ["Galioja iki", d.reikIki || "-", d.galiojaIki || "-", isv(d.reikIki && d.galiojaIki && d.galiojaIki < d.reikIki, d.reikIki && d.galiojaIki)]
    ];
    klausimai(d).forEach(function (q) {
      var a = d[q.k];
      eil.push([q.q, q.k === "susieta" ? v(d.reikSusieta) : "-", a ? ATS[a] : "-", a === q.blogas ? "Neatitinka" : a === "neaisku" ? "Neaišku" : a ? "Atitinka" : "Nepatikrinta"]);
    });
    p("Palyginimas su reikalavimais:");
    B.push({ t: "l", antrastes: ["Kas tikrinta", "Reikalaujama", "Užtikrinime", "Išvada"], eilutes: eil, plociai: [40, 20, 20, 20] });
    var neat = P.eilutes.filter(function (x) { return x.lygis === "klaida"; }).map(function (x) { return x.trumpai; });
    p(neat.length ? "Neatitikimai: " + neat.join("; ") + "." : "Neatitikimų nerasta.");
    var tk = TIKRUMAS.filter(function (x) { return x[0] === d.tikrumas; })[0];
    p("Tikrumas: " + (tk && tk[0] ? tk[1].toLocaleLowerCase("lt") + (d.tikrumoData ? " (" + d.tikrumoData + ")" : "") : "nepatikrinta") + ". Tikrumą patvirtina tik išdavėjas.");
    p("Užtikrinimas lyginamas su pirkimo dokumentų ir Sutarties sąlygomis. Teismai sąlygų neatitinkantį užtikrinimą laikė pažeidimu (" + BYLOS.sumazeja + "; " + BYLOS.suma + ").");
    B.push({ t: "ps", eilutes: ["Tikrino (vardas, pavardė, data)  ____________________________________"] });
    return { priedas: root.GP_EKSPORTAS ? root.GP_EKSPORTAS.siandien() : "", pavadinimas: "UŽTIKRINIMO PATIKROS LAPAS", pirkimas: svarus(o.pirkimas), blokai: B };
  }

  /* ---------- Word: laiškas išdavėjui ---------- */
  function laiskoTurinys(d, o) {
    d = forma(d) || forma({}); o = o || {};
    var r = rusis(d), v = function (x) { return svarus(x) || "____________"; }, dok = d.forma ? FORMOS_KILM[d.forma] : "užtikrinimo dokumento";
    var B = [];
    B.push({ t: "pp", tekstas: "Kam: " + v(d.davejas) + "." });
    B.push({ t: "pp", tekstas: v(o.pirkejas) + " gavo " + v(o.tiekejas) + " pateiktą " + tekste(r, true) + " dokumentą, kurį, kaip jame nurodyta, išdavėte Jūs. Prašome patvirtinti, ar šį dokumentą išdavėte ir ar jis galioja tokiomis sąlygomis:" });
    B.push({ t: "l", antrastes: ["Duomenys", "Kaip nurodyta dokumente"], plociai: [40, 60], eilutes: [
      ["Dokumento Nr.", v(d.nr)], ["Išdavimo data", v(d.data)], ["Suma", d.suma != null ? eur(d.suma) : "____________"], ["Galioja iki", v(d.galiojaIki)],
      ["Už kurį tiekėją", v(o.tiekejas)], ["Naudos gavėjas", v(o.pirkejas)], [r === "sutarties" ? "Sutartis" : "Pirkimas", v(r === "sutarties" ? o.sutartis || o.pirkimas : o.pirkimas)]] });
    B.push({ t: "pp", tekstas: "Atsakymą prašome atsiųsti el. paštu ____________ iki ____________. Jei šio dokumento neišdavėte, prašome apie tai pranešti kuo skubiau." });
    B.push({ t: "ps", eilutes: ["Pagarbiai,", "____________________________________ (vardas, pavardė, pareigos)"] });
    return { priedas: "20__ m. ____________ d. Nr. ______", pavadinimas: "DĖL " + dok.toUpperCase() + " TIKRUMO PATVIRTINIMO", pirkimas: "", blokai: B };
  }
  /* Laiško tekstas kopijavimui: GP_VERTINIMO_PRIEDAS.tekstas grąžina eilučių sąrašą - sujungiama eilutėmis. */
  function laiskoTekstas(d, o) { return root.GP_VERTINIMO_PRIEDAS ? root.GP_VERTINIMO_PRIEDAS.tekstas(laiskoTurinys(d, o)).join("\n") : ""; }

  function vardas(kuris, o) {
    o = o || {};
    var dok = kuris === "laiskas" ? "Uztikrinimo-tikrumo-uzklausa" : "Uztikrinimo-patikra";
    return root.GP_EKSPORTAS ? root.GP_EKSPORTAS.failoVardas({ numeris: o.numeris, dokumentas: dok, pavadinimas: o.pirkimas, pletinys: "docx" }) : dok + ".docx";
  }
  function word(kuris, d, o) {
    if (!root.GP_VERTINIMO_PRIEDAS) return Promise.reject(new Error("Word lapo failas neįkeltas"));
    return kuris === "laiskas"
      ? root.GP_VERTINIMO_PRIEDAS.docx(laiskoTurinys(d, o), { pastaba: "Laiško projektas: adresą imkite iš išdavėjo oficialios svetainės." })
      : root.GP_VERTINIMO_PRIEDAS.docx(lapoTurinys(d, o), { pastaba: "Vidaus dokumentas: atsakymus įrašė žmogus." });
  }
  function atsisiusk(vieta, kuris, d, o) {
    var fv = vardas(kuris, o), pav = kuris === "laiskas" ? "Laiškas išdavėjui" : "Patikros lapas";
    return root.GP_BUSENA.vykdyk(vieta, { tipas: "eiga", tekstas: "Rengiamas Word failas...", klaidosPriesdelis: pav + " neparengtas",
      kartoti: function () { return atsisiusk(vieta, kuris, d, o); }, sekme: pav + " parengtas: " + fv,
      veiksmas: function () {
        return word(kuris, d, o).then(function (blob) {
          var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = fv; a.click();
          setTimeout(function () { URL.revokeObjectURL(a.href); }, 8000);
        });
      } });
  }

  /* Rezultatų sąrašas HTML (abu įrankiai rodo vienodai) */
  var ZODIS = { klaida: "Neatitinka", tikrinti: "Patikrinkite", truksta: "Dar reikia", gerai: "Atitinka", info: "Žinokite" };
  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function rezultatuHtml(P) {
    if (!P.eilutes.length) return '<p class="gar-uz">Įrašius duomenis čia matysite, kas atitinka ir kas ne.</p>';
    var tvarka = ["klaida", "tikrinti", "truksta", "gerai", "info"];
    return '<ul class="gar-rez">' + P.eilutes.slice().sort(function (a, b) { return tvarka.indexOf(a.lygis) - tvarka.indexOf(b.lygis); }).map(function (x) {
      return '<li class="gar-' + x.lygis + '"><strong>' + ZODIS[x.lygis] + ":</strong> " + esc(x.tekstas) + "</li>";
    }).join("") + "</ul>";
  }
  function stilius() {
    if (!root.document || !document.head || document.getElementById("gp-gar-stilius")) return;
    var el = document.createElement("style"); el.id = "gp-gar-stilius";
    el.textContent = ".gar-rez{list-style:none;margin:8px 0 0;padding:0;font-size:14px;line-height:1.45}" +
      ".gar-rez li{padding:6px 10px;margin:0 0 6px;border-radius:8px;border-left:4px solid var(--color-graphite-30,#8A929C);background:#fff;overflow-wrap:anywhere}" +
      ".gar-rez .gar-klaida{border-left-color:var(--color-error-strong,#B42318);background:#FEF3F2}" +
      ".gar-rez .gar-tikrinti,.gar-rez .gar-truksta{border-left-color:#B54708;background:#FFFAEB}" +
      ".gar-rez .gar-gerai{border-left-color:var(--color-emerald-strong,#1B7A4B);background:#F3F8F5}" +
      ".gar-uz{font-size:13px;color:var(--color-graphite-50-strong,#5B6470);margin:4px 0}" +
      "[data-garantija] input[type=date]{display:block;width:100%;max-width:100%;box-sizing:border-box;font:inherit;font-size:14px;padding:8px 10px;border:1px solid var(--color-graphite-30,#8A929C);border-radius:8px;background:#fff;color:inherit}";
    document.head.appendChild(el);
  }

  root.GP_GARANTIJA = { RUSYS: RUSYS, FORMOS: FORMOS, LAUKAI: LAUKAI, KLAUSIMAI: KLAUSIMAI, TNN: TNN, TIKRUMAS: TIKRUMAS, BYLOS: BYLOS,
    laukai: laukai, klausimai: klausimai, forma: forma, pradeta: pradeta, patikra: patikra, lapoTurinys: lapoTurinys, laiskoTurinys: laiskoTurinys,
    laiskoTekstas: laiskoTekstas, word: word, vardas: vardas, atsisiusk: atsisiusk, rezultatuHtml: rezultatuHtml, stilius: stilius };
})(typeof window !== "undefined" ? window : this);
