/* ==========================================================================
 * shared/osp-indeksai.js - kainų indeksų reikšmės sutarties kainos perskaičiavimui (GP_OSP_INDEKSAI)
 *
 * Valstybės duomenų agentūros Lietuvos duomenų portalo (dataportal.gov.lt) atviri duomenys per G-Procure serverį
 * (PP-market-KPI/backend-rinka-routes.js `/osp/:rinkinys`, be slapukų). Siunčiamas tik duomenų rinkinio kodas ir laikotarpis -
 * jokių sutarties duomenų. Iki 2026-12-31 kreiptasi tiesiai į Oficialiosios statistikos portalą (osp-rs.stat.gov.lt) - jis išjungtas.
 *
 * Katalogas - tik indeksai, kuriais remiasi LITGRID sutarčių formų kainos peržiūros nuostatos:
 *   sski_visos - Statybos sąnaudų elementų kainų indeksas „Visos statybos sąnaudos“ (sutartyse - Bendras Indeksas);
 *   sski_du, sski_med, sski_mas - to paties rodiklio grupės (sutartyse - Konkretūs Indeksai);
 *   vki - vartotojų kainų indeksas „Vartojimo prekės ir paslaugos“ (prekių ir paslaugų sutartys).
 * Rinkinių kodai sutampa su PP-market-KPI/osp.js (sargas - PP-sutartys/testai.html); patikrinta prie šaltinio
 * 2026-11-28: 2024 m. rugpjūčio ir 2026 m. rugsėjo reikšmės sutapo su paskelbtuose LITGRID susitarimuose naudotomis.
 *
 * EUROSTAT (nuo 2026-11-30, parengto susitarimo patikrai): hicp - ES suderintas vartotojų kainų indeksas (Eurostat rinkinys
 *   prc_hicp_minr, „Visos prekės ir paslaugos“), kurį LITGRID AB prekių sutartys vadina „Europos Sąjungos metinės infliacijos
 *   indeksu“. Eurostat jį skelbia kelioms šalių grupėms ir dviem bazėms, todėl gaunamos visos serijos (SERIJOS: ES, euro zona,
 *   Lietuva; 2015 m. = 100 ir 2025 m. = 100), o kurią naudojo susitarimas, parenka patikra pagal reikšmes. Rinkinys prc_hicp_midx
 *   (iki 2025-12) pakeistas šiuo; 2022-2025 m. reikšmės sutapo, išskyrus vieną (ES 2024-02: 127,95 ir 127,94) - Eurostat kartais
 *   patikslina paskelbtas reikšmes 0,01. Tiesiai iš naršyklės (Access-Control-Allow-Origin: *), kaip PP-market-KPI/rinka.js;
 *   siunčiamas tik rinkinio kodas, serijos ir laikotarpis. Į KATALOGAS neįtraukta - sutarties kainos perskaičiavimo taisyklėse
 *   (PP-sutartys generatoriuje) jo nėra.
 *   hicp_m (nuo 2026-12-18) - to paties indekso METINIS VIDURKIS (pvz. Amber Grid paslaugų sutartys: „HICP - annual data (average index ...)“):
 *   2015 m. = 100 - rinkinys prc_hicp_aind (baigiasi 2025 m. reikšme), 2025 m. = 100 - prc_hicp_ainr (skelbiamas toliau). Metų reikšmė priskiriama
 *   gruodžiui („2024“ -> „2024-12“); metai žmogui - metuZodziais. Su o.serija kreipiamasi tik į tos bazės rinkinį, be jos - į abu.
 *
 * gauk(id, nuo, iki, { fetch, signal, serija }) -> Promise<{ ok, reiksmes: { "2024-10": 126.868 }, paskutinis, indeksas }>
 *   (hicp - ir serijos: { "EU27_2020|I15": { "2025-03": 132.04 } }; reiksmes - ES, 2015 m. = 100)
 *   arba { ok: false, indeksas, rusis: "indeksas" | "laikotarpis" | "rysys" | "saltinis" | "pjuvis" | "atsaukta", klaida }.
 * Nepavykęs gavimas NIEKADA nėra „reikšmės nėra“ - modulis rodo klaidą ir leidžia reikšmę įrašyti ranka.
 *
 * PAPILDOMI (nuo 2026-12-08, PP-plan vertės pagrindimo lapas; naudotojo sprendimas po lapo bandymo): darbo užmokestis (VMDU), paslaugų ir
 *   gamintojų kainų indeksai - tie patys rinkiniai ir pjūviai kaip PP-market-KPI/osp.js (sargas - PP-plan/testai.html). Į KATALOGAS
 *   neįtraukta - sutarties kainos perskaičiavimo taisyklėse (PP-sutartys) jų nėra. Pjūvis - keli matmenų vardai (visi turi sutapti).
 *   Ketvirtinių rodiklių reikšmė priskiriama paskutiniam ketvirčio mėnesiui („2026K2“ -> „2026-06“), užklausa praplečiama iki ketvirčių ribų;
 *   serijosMenuo(id, "2026-05") -> „2026-06“ (ketvirtiniam), kitiems - tas pats mėnuo.
 *
 * ANGLŲ KALBA (nuo 2026-12-09, PP-plan vertės lapas angliškai, C5): kiekvienas rodiklis turi pavEn; pavadinimas(id, "en") ir
 *   menuoZodziais("2024-10", "en") -> „October 2024“. Be kalbos (ar kita reikšme) - lietuviškai, kaip iki tol.
 * ========================================================================== */
;(function (global) {
  "use strict";

  var BAZE = global.GP_ADRESAI.serveris + "/api/rinka/osp/";
  var SALTINIS = { lt: "Valstybės duomenų agentūra, Lietuvos duomenų portalas (dataportal.gov.lt)", en: "State Data Agency, Lithuanian Data Portal (dataportal.gov.lt)" };
  var SSKI = "Statybos sąnaudų elementų kainų indeksas (2021 m. - 100)";

  var KATALOGAS = {
    sski_visos: { flow: "S7R287_M2020424_2", pjuvis: "Visos statybos sąnaudos", rodiklis: SSKI,
      pav: "Statybos sąnaudų elementų kainų indeksas „Visos statybos sąnaudos“", pavEn: "Construction cost element price index “Total construction costs”", trumpai: "Bendras Indeksas" },
    sski_du: { flow: "S7R287_M2020424_2", pjuvis: "Darbo užmokestis ir pridėtinės išlaidos", rodiklis: SSKI,
      pav: "Statybos sąnaudų elementų kainų indeksas „Darbo užmokestis ir pridėtinės išlaidos“", pavEn: "Construction cost element price index “Wages and overheads”", trumpai: "Konkretus Indeksas „Darbo užmokestis ir pridėtinės išlaidos“" },
    sski_med: { flow: "S7R287_M2020424_2", pjuvis: "Medžiagos ir gaminiai", rodiklis: SSKI,
      pav: "Statybos sąnaudų elementų kainų indeksas „Medžiagos ir gaminiai“", pavEn: "Construction cost element price index “Materials and products”", trumpai: "Konkretus Indeksas „Medžiagos ir gaminiai“" },
    sski_mas: { flow: "S7R287_M2020424_2", pjuvis: "Mašinų ir mechanizmų darbas", rodiklis: SSKI,
      pav: "Statybos sąnaudų elementų kainų indeksas „Mašinų ir mechanizmų darbas“", pavEn: "Construction cost element price index “Operation of machinery and equipment”", trumpai: "Konkretus Indeksas „Mašinų ir mechanizmų darbas“" },
    vki: { flow: "S7R330_M2020121_2", pjuvis: "Visos vartojimo prekės ir paslaugos", rodiklis: "Vartotojų kainų indeksas",
      pav: "Vartotojų kainų indeksas „Vartojimo prekės ir paslaugos“", pavEn: "Consumer price index “Consumer goods and services”", trumpai: "indeksas „Vartojimo prekės ir paslaugos“" }
  };

  /* Vertės pagrindimo lapui (2026-12-08). Rinkiniai ir pjūviai - kaip PP-market-KPI/osp.js (RODIKLIAI ir TESTUI), patikrinta prie šaltinio
     2026-12-08: VMDU iki 2026K3, paslaugų kainos iki 2026K2, gamintojų kainos iki 2026M10. */
  var PKI = "Paslaugų kainų indeksas (2021 m. - 100)", GKI = "Gamintojų parduotos pramonės produkcijos kainų indeksas (2021 m. - 100)";
  var PAPILDOMI = {
    vmdu: { flow: "S3R0050_M3060322", pjuvis: ["Bruto", "Lietuvos Respublika", "Šalies ūkis su individualiosiomis įmonėmis", "Vyrai ir moterys"], ketvirtinis: true,
      rodiklis: "Darbo užmokestis (mėnesinis), Eur", pav: "Vidutinis mėnesinis bruto darbo užmokestis (šalies ūkis su individualiosiomis įmonėmis), Eur, ketvirtinis", pavEn: "Average monthly gross earnings (national economy including sole proprietorships), EUR, quarterly" },
    pki_viso: { flow: "S7R290_M2020910_1", pjuvis: ["Iš viso pagal ekonomines veiklos rūšis"], ketvirtinis: true, rodiklis: PKI,
      pav: "Paslaugų kainų indeksas „Iš viso pagal ekonomines veiklos rūšis“, ketvirtinis", pavEn: "Services producer price index “Total by economic activity”, quarterly" },
    pki_inz: { flow: "S7R290_M2020910_1", pjuvis: ["Architektūros ir inžinerijos veikla; techninis tikrinimas ir analizė"], ketvirtinis: true, rodiklis: PKI,
      pav: "Paslaugų kainų indeksas „Architektūros ir inžinerijos veikla; techninis tikrinimas ir analizė“, ketvirtinis", pavEn: "Services producer price index “Architectural and engineering activities; technical testing and analysis”, quarterly" },
    pki_it: { flow: "S7R290_M2020910_1", pjuvis: ["Kompiuterių programavimo, konsultacinė ir susijusi veikla"], ketvirtinis: true, rodiklis: PKI,
      pav: "Paslaugų kainų indeksas „Kompiuterių programavimo, konsultacinė ir susijusi veikla“, ketvirtinis", pavEn: "Services producer price index “Computer programming, consultancy and related activities”, quarterly" },
    gki: { flow: "S7R130_M2020330", pjuvis: ["Pramonė", "Visa rinka"], rodiklis: GKI,
      pav: "Gamintojų kainų indeksas „Pramonė“, visa rinka", pavEn: "Producer price index of industrial products sold “Industry”, total market" },
    gki_be_naftos: { flow: "S7R130_M2020330", pjuvis: ["Pramonės produkcija išskyrus rafinuotus naftos produktus", "Visa rinka"], rodiklis: GKI,
      pav: "Gamintojų kainų indeksas „Pramonės produkcija išskyrus rafinuotus naftos produktus“, visa rinka", pavEn: "Producer price index of industrial products sold “Industrial products excluding refined petroleum products”, total market" },
    gki_elektros: { flow: "S7R130_M2020330", pjuvis: ["Elektros įrangos gamyba", "Visa rinka"], rodiklis: GKI,
      pav: "Gamintojų kainų indeksas „Elektros įrangos gamyba“, visa rinka", pavEn: "Producer price index of industrial products sold “Manufacture of electrical equipment”, total market" },
    gki_elektronikos: { flow: "S7R130_M2020330", pjuvis: ["Kompiuterinių, elektroninių ir optinių gaminių gamyba", "Visa rinka"], rodiklis: GKI,
      pav: "Gamintojų kainų indeksas „Kompiuterinių, elektroninių ir optinių gaminių gamyba“, visa rinka", pavEn: "Producer price index of industrial products sold “Manufacture of computer, electronic and optical products”, total market" }
  };
  function aprasas(id) {
    var h = Object.prototype.hasOwnProperty;
    return h.call(KATALOGAS, id) ? KATALOGAS[id] : h.call(PAPILDOMI, id) ? PAPILDOMI[id] : null;
  }
  function ketvirtinis(id) { var a = aprasas(id); return !!(a && a.ketvirtinis); }

  var EUROSTAT_BAZE = global.GP_ADRESAI.eurostat + "/eurostat/api/dissemination/statistics/1.0/data/";
  var EUROSTAT = {
    hicp: { flow: "prc_hicp_minr", coicop18: "TOTAL", geo: ["EU27_2020", "EA", "EA20", "EA21", "LT"], unit: ["I15", "I25"], numatyta: "EU27_2020|I15",
      pav: "ES suderintas vartotojų kainų indeksas (Eurostat)", trumpai: "ES suderintas vartotojų kainų indeksas",
      saltinis: { lt: "Eurostat (Europos Komisija), rinkinys prc_hicp_minr", en: "Eurostat (European Commission), dataset prc_hicp_minr" } },
    hicp_m: { metinis: true, geo: ["EU27_2020", "EA", "EA20", "EA21", "LT"], unit: ["I15", "I25"], nera: ["EA21|I15"], numatyta: "EU27_2020|I15",
      rinkiniai: { I15: { flow: "prc_hicp_aind", q: "coicop=CP00", iki: "2025-12" }, I25: { flow: "prc_hicp_ainr", q: "coicop18=TOTAL" } },
      pav: "ES suderintas vartotojų kainų indeksas, metinis vidurkis (Eurostat)", trumpai: "ES suderinto vartotojų kainų indekso metinis vidurkis",
      saltinis: { lt: "Eurostat (Europos Komisija), rinkiniai prc_hicp_aind ir prc_hicp_ainr", en: "Eurostat (European Commission), datasets prc_hicp_aind and prc_hicp_ainr" } }
  };
  function esAprasas(id) { return Object.prototype.hasOwnProperty.call(EUROSTAT, id) ? EUROSTAT[id] : null; }
  function metinis(id) { var a = esAprasas(id); return !!(a && a.metinis); }
  /* Eurostat indekso serijos, kurias galima pasirinkti */
  function serijuSarasas(id) {
    var a = esAprasas(id), o = [];
    if (a) a.geo.forEach(function (g) { a.unit.forEach(function (u) { if ((a.nera || []).indexOf(g + "|" + u) < 0) o.push(g + "|" + u); }); });
    return o;
  }
  /* Šaltinis dokumentui; metiniam vidurkiui - tik pasirinktos bazės rinkinys */
  function eurostatSaltinis(id, serija, kalba) {
    var a = esAprasas(id), en = kalba === "en", r = a && a.rinkiniai && a.rinkiniai[String(serija || "").split("|")[1]];
    if (!a) return "";
    return r ? (en ? "Eurostat (European Commission), dataset " : "Eurostat (Europos Komisija), rinkinys ") + r.flow : a.saltinis[en ? "en" : "lt"];
  }
  var GEO_PAV = { EU27_2020: ["Europos Sąjungos (27 šalių)", "European Union (27 countries)"], EA: ["euro zonos", "euro area"],
    EA20: ["euro zonos (20 šalių)", "euro area (20 countries)"], EA21: ["euro zonos (21 šalies)", "euro area (21 countries)"], LT: ["Lietuvos", "Lithuania"] };
  var UNIT_PAV = { I15: ["2015 m. = 100", "2015 = 100"], I25: ["2025 m. = 100", "2025 = 100"] };
  /* "EU27_2020|I15" -> "Europos Sąjungos (27 šalių), 2015 m. = 100" */
  function serijosPav(raktas, kalba) {
    var p = String(raktas || "").split("|"), i = kalba === "en" ? 1 : 0;
    return (GEO_PAV[p[0]] ? GEO_PAV[p[0]][i] : p[0]) + ", " + (UNIT_PAV[p[1]] ? UNIT_PAV[p[1]][i] : p[1]);
  }

  /* "2024-10-15", "2024-10", "2024M10" -> "2024-10"; ketvirtis "2024K2" -> paskutinis jo mėnuo "2024-06"; kita - null. */
  function menuo(s) {
    var t = String(s == null ? "" : s).trim(), k = /^(\d{4})K([1-4])$/.exec(t);
    if (k) return k[1] + "-" + ("0" + (+k[2] * 3)).slice(-2);
    var m = /^(\d{4})[-M](\d{1,2})(?:-\d{1,2})?$/.exec(t);
    if (!m) return null;
    var y = +m[1], n = +m[2];
    if (y < 2000 || y > 2100 || n < 1 || n > 12) return null;
    return y + "-" + (n < 10 ? "0" : "") + n;
  }
  function menesiuTarp(nuo, iki) {
    var a = menuo(nuo), b = menuo(iki);
    if (!a || !b) return null;
    return (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5) - +a.slice(5));
  }
  var MEN_K = ["sausio", "vasario", "kovo", "balandžio", "gegužės", "birželio", "liepos", "rugpjūčio", "rugsėjo", "spalio", "lapkričio", "gruodžio"];
  var MEN_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  /* "2024-10" -> "2024 m. spalio mėn."; kalba "en" -> "October 2024" (2026-12-09, PP-plan vertės lapas anglų kalba). Kitas antras
     argumentas (pvz., masyvo indeksas iš .map) - lietuviškai. */
  function menuoZodziais(s, kalba) {
    var m = menuo(s);
    if (!m) return "";
    return kalba === "en" ? MEN_EN[+m.slice(5) - 1] + " " + m.slice(0, 4) : m.slice(0, 4) + " m. " + MEN_K[+m.slice(5) - 1] + " mėn.";
  }
  /* Metinio vidurkio laikotarpis: "2024-12" -> "2024 m."; kalba "en" -> "2024" */
  function metuZodziais(s, kalba) { var m = menuo(s); return m ? m.slice(0, 4) + (kalba === "en" ? "" : " m.") : ""; }
  /* Rodiklio pavadinimas pagal kalbą: { pav, pavEn } -> pav arba pavEn (anglų - 2026-12-09, PP-plan vertės lapas) */
  function pavadinimas(id, kalba) {
    var a = aprasas(id);
    return a ? (kalba === "en" && a.pavEn ? a.pavEn : a.pav) : "";
  }

  /* SDMX atsakymas -> { "2024-10": reikšmė } vienam pjūviui (vardas arba vardų masyvas - kiekvienas turi sutapti kuriame nors matmenyje).
     Meta klaidą su priežastimi, jei pjūvio ar laikotarpio nėra. */
  function eilute(d, pjuvis) {
    if (!d || !d.structure || !d.dataSets || !d.dataSets[0] || !d.structure.dimensions) throw new Error("tuščias atsakymas");
    var dims = d.structure.dimensions.observation || [], lp = -1, vardai = Array.isArray(pjuvis) ? pjuvis : [pjuvis], rasti = [];
    dims.forEach(function (dim, i) { if (/aikotarp/.test(dim.name || "") || dim.id === "LAIKOTARPIS") lp = i; });
    if (lp < 0) throw new Error("atsakyme nėra laikotarpio");
    vardai.forEach(function (vardas) {
      var r = null;
      dims.forEach(function (dim, i) { if (i !== lp) (dim.values || []).forEach(function (v, j) { if (!r && v && v.name === vardas) r = [i, j]; }); });
      if (!r) { var e = new Error("pjūvis „" + vardas + "“ nerastas"); e.rusis = "pjuvis"; throw e; }
      rasti.push(r);
    });
    var obs = d.dataSets[0].observations || {}, out = {};
    Object.keys(obs).forEach(function (k) {
      var idx = k.split(":").map(Number);
      if (rasti.some(function (r) { return idx[r[0]] !== r[1]; })) return;
      var lv = dims[lp].values[idx[lp]], m = lv && menuo(lv.name || lv.id), v = obs[k] && obs[k][0];
      if (m && typeof v === "number" && isFinite(v) && v > 0) out[m] = v;
    });
    return out;
  }

  /* Eurostat JSON-stat atsakymas -> { "EU27_2020|I15": { "2025-03": 132.04 } }; laiko matmuo - paskutinis, kiti - pagal id.
     baze ("I15" ar "I25") - metinio vidurkio rinkiniui: imamas tik vidurkis (INX_A_AVG, ne pokytis), metai „2024“ -> „2024-12“. */
  function serijos(d, ap, baze) {
    if (!d || !Array.isArray(d.id) || !Array.isArray(d.size) || !d.dimension || !d.value) throw new Error("tuščias atsakymas");
    var ids = d.id, sz = d.size, ti = ids.indexOf("time"), gi = ids.indexOf("geo"), ui = ids.indexOf("unit");
    if (ti < 0 || gi < 0 || ui < 0) throw new Error("atsakyme nėra laikotarpio, šalių ar bazės");
    var kat = function (k) { var c = d.dimension[k] && d.dimension[k].category; return c && c.index ? c.index : null; };
    var vardai = ids.map(function (k) { var ix = kat(k) || {}, v = []; Object.keys(ix).forEach(function (n) { v[ix[n]] = n; }); return v; });
    var out = {};
    Object.keys(d.value).forEach(function (raktas) {
      var n = +raktas, v = d.value[raktas], pos = [];
      if (!isFinite(n) || typeof v !== "number" || !isFinite(v) || v <= 0) return;
      for (var i = ids.length - 1; i >= 0; i--) { pos[i] = n % sz[i]; n = Math.floor(n / sz[i]); }
      var geo = vardai[gi][pos[gi]], unit = vardai[ui][pos[ui]], lk = String(vardai[ti][pos[ti]]);
      if (baze) { if (unit !== "INX_A_AVG" || !/^\d{4}$/.test(lk)) return; unit = baze; lk += "-12"; }
      var m = menuo(lk);
      if (!m || ap.geo.indexOf(geo) < 0 || ap.unit.indexOf(unit) < 0) return;
      (out[geo + "|" + unit] = out[geo + "|" + unit] || {})[m] = v;
    });
    return out;
  }

  var ATMINTIS = {};
  function gauk(id, nuo, iki, o) {
    o = o || {};
    var es = Object.prototype.hasOwnProperty.call(EUROSTAT, id) ? EUROSTAT[id] : null;
    var ap = es || aprasas(id);
    if (!ap) return Promise.resolve({ ok: false, indeksas: id, rusis: "indeksas", klaida: "nežinomas indeksas" });
    var a = menuo(nuo), b = menuo(iki);
    if (!a || !b || a > b) return Promise.resolve({ ok: false, indeksas: id, rusis: "laikotarpis", klaida: "netinkamas laikotarpis" });
    if (ap.ketvirtinis) {   // visas ketvirtis: nuo jo pirmo iki paskutinio mėnesio
      a = a.slice(0, 5) + ("0" + (Math.floor((+a.slice(5) - 1) / 3) * 3 + 1)).slice(-2);
      b = serijosMenuo(id, b);
    }
    if (o.signal && o.signal.aborted) return Promise.resolve({ ok: false, indeksas: id, rusis: "atsaukta" });
    var f = o.fetch || global.fetch;
    if (typeof f !== "function") return Promise.resolve({ ok: false, indeksas: id, rusis: "rysys", klaida: "naršyklė negali kreiptis į šaltinį" });
    if (ap.metinis) return gaukMetinius(id, ap, a, b, f, o);
    var raktas = (es ? "es|" : "") + ap.flow + "|" + a + "|" + b;
    if (!ATMINTIS[raktas] || o.fetch) {
      var u = es ? EUROSTAT_BAZE + encodeURIComponent(ap.flow) + "?format=JSON&lang=EN&coicop18=" + ap.coicop18 +
        ap.geo.map(function (g) { return "&geo=" + g; }).join("") + ap.unit.map(function (x) { return "&unit=" + x; }).join("") + "&sinceTimePeriod=" + a + "&untilTimePeriod=" + b
        : BAZE + encodeURIComponent(ap.flow) + "?startPeriod=" + a + "&endPeriod=" + b;
      var p = f(u, { credentials: "omit", referrerPolicy: "no-referrer", signal: o.signal }).then(function (r) {
        if (!r.ok) { var e = new Error("HTTP " + r.status); e.rusis = "saltinis"; throw e; }
        return r.json();
      }).then(function (d) {
        if (d && d.errors && d.errors.length) { var e = new Error("šaltinio klaida"); e.rusis = "saltinis"; throw e; }
        return d;
      });
      if (o.fetch) ATMINTIS[raktas] = null; else ATMINTIS[raktas] = p;
      p.catch(function () { if (ATMINTIS[raktas] === p) delete ATMINTIS[raktas]; });
      return p.then(function (d) { return rezultatas(d, ap, id); }, function (e) { return klaida(e, id); });
    }
    return ATMINTIS[raktas].then(function (d) { return rezultatas(d, ap, id); }, function (e) { return klaida(e, id); });
  }
  /* Metinis vidurkis: po užklausą bazei (o.serija - tik jos bazės rinkinys); nepavykus bent vienai - klaida, ne „reikšmės nėra“ */
  function gaukMetinius(id, ap, a, b, f, o) {
    var bz = String(o.serija || "").split("|")[1], bazes = ap.rinkiniai[bz] ? [bz] : ap.unit;
    return Promise.all(bazes.map(function (x) {
      var r = ap.rinkiniai[x], u = EUROSTAT_BAZE + r.flow + "?format=JSON&lang=EN&" + r.q + "&unit=INX_A_AVG" + ap.geo.map(function (g) { return "&geo=" + g; }).join("") +
        "&sinceTimePeriod=" + a.slice(0, 4) + "&untilTimePeriod=" + b.slice(0, 4);
      /* rinkinys po savo paskutinių metų reikšmių neturi - neklausiama (2015 m. = 100 baigiasi 2025 m.) */
      if (r.iki && a > r.iki) return Promise.resolve({});
      return f(u, { credentials: "omit", referrerPolicy: "no-referrer", signal: o.signal }).then(function (res) {
        if (!res.ok) { var e = new Error("HTTP " + res.status); e.rusis = "saltinis"; throw e; }
        return res.json();
      }).then(function (d) { try { return serijos(d, ap, x); } catch (e) { e.rusis = e.rusis || "saltinis"; throw e; } });
    })).then(function (ss) {
      var S = {}; ss.forEach(function (s) { Object.keys(s).forEach(function (k) { S[k] = s[k]; }); });
      var sk = Object.keys(S).sort();
      if (!sk.length) return { ok: false, indeksas: id, rusis: "saltinis", klaida: "šaltinis laikotarpiui reikšmių nepateikė" };
      var nm = o.serija && S[o.serija] ? o.serija : S[ap.numatyta] ? ap.numatyta : sk[0];
      return { ok: true, indeksas: id, reiksmes: S[nm], serijos: S, serija: nm, paskutinis: Object.keys(S[nm]).sort().pop() };
    }).catch(function (e) { return klaida(e, id); });
  }
  /* Mėnuo, kurio reikšmė atitinka nurodytą mėnesį: ketvirtiniam rodikliui - paskutinis ketvirčio mėnuo, kitiems - tas pats. */
  function serijosMenuo(id, m) {
    var x = menuo(m);
    if (!x || !ketvirtinis(id)) return x;
    return x.slice(0, 5) + ("0" + Math.ceil(+x.slice(5) / 3) * 3).slice(-2);
  }
  function rezultatas(d, ap, id) {
    try {
      if (ap.coicop18) {
        var S = serijos(d, ap), sk = Object.keys(S).sort();
        if (!sk.length) return { ok: false, indeksas: id, rusis: "saltinis", klaida: "šaltinis laikotarpiui reikšmių nepateikė" };
        var nm = S[ap.numatyta] ? ap.numatyta : sk[0], ks0 = Object.keys(S[nm]).sort();
        return { ok: true, indeksas: id, reiksmes: S[nm], serijos: S, serija: nm, paskutinis: ks0[ks0.length - 1] };
      }
      var r = eilute(d, ap.pjuvis), ks = Object.keys(r).sort();
      if (!ks.length) return { ok: false, indeksas: id, rusis: "saltinis", klaida: "šaltinis laikotarpiui reikšmių nepateikė" };
      return { ok: true, indeksas: id, reiksmes: r, paskutinis: ks[ks.length - 1] };
    } catch (e) { return { ok: false, indeksas: id, rusis: e.rusis || "saltinis", klaida: e.message }; }
  }
  function klaida(e, id) {
    if (e && e.name === "AbortError") return { ok: false, indeksas: id, rusis: "atsaukta" };
    return { ok: false, indeksas: id, rusis: (e && e.rusis) || "rysys", klaida: (e && e.message) || "" };
  }

  /* id - indeksas, kurio gauti nepavyko (Eurostat indeksui - Eurostat tekstai) */
  function klaidosTekstas(rusis, kalba, id) {
    var en = kalba === "en";
    if (id && Object.prototype.hasOwnProperty.call(EUROSTAT, id)) {
      var E = {
        rysys: ["Indekso reikšmių gauti nepavyko: nėra ryšio su Eurostat duomenų baze. Bandykite dar kartą arba palyginkite reikšmes Eurostat duomenų bazėje.", "The index values could not be fetched: no connection to the Eurostat database. Try again or compare the values in the Eurostat database."],
        saltinis: ["Eurostat duomenų bazė reikšmių nepateikė. Bandykite vėliau arba palyginkite reikšmes Eurostat duomenų bazėje.", "The Eurostat database returned no values. Try later or compare the values in the Eurostat database."]
      };
      if (E[rusis]) return E[rusis][en ? 1 : 0];
    }
    var T = {
      rysys: ["Indekso reikšmių gauti nepavyko: nėra ryšio su Lietuvos duomenų portalu. Bandykite dar kartą arba įrašykite reikšmę ranka.", "The index values could not be fetched: no connection to the Lithuanian Data Portal. Try again or enter the value by hand."],
      saltinis: ["Lietuvos duomenų portalas reikšmių nepateikė. Bandykite vėliau arba įrašykite reikšmę ranka.", "The Lithuanian Data Portal returned no values. Try later or enter the value by hand."],
      pjuvis: ["Šaltinyje toks indeksas nerastas - gali būti, kad pasikeitė duomenų rinkinys. Įrašykite reikšmę ranka.", "The index was not found at the source - the dataset may have changed. Enter the value by hand."],
      laikotarpis: ["Nurodykite laikotarpio pradžios ir pabaigos mėnesį.", "Enter the first and the last month of the period."],
      indeksas: ["Šio indekso reikšmės automatiškai negaunamos - įrašykite jas ranka.", "The values of this index are not fetched automatically - enter them by hand."],
      atsaukta: ["Atšaukta.", "Cancelled."]
    };
    return (T[rusis] || T.rysys)[en ? 1 : 0];
  }

  global.GP_OSP_INDEKSAI = {
    KATALOGAS: KATALOGAS, PAPILDOMI: PAPILDOMI, SALTINIS: SALTINIS, EUROSTAT: EUROSTAT,
    aprasas: aprasas, ketvirtinis: ketvirtinis, serijosMenuo: serijosMenuo, menuo: menuo, menesiuTarp: menesiuTarp, menuoZodziais: menuoZodziais, metinis: metinis, metuZodziais: metuZodziais, serijuSarasas: serijuSarasas, eurostatSaltinis: eurostatSaltinis, pavadinimas: pavadinimas, serijosPav: serijosPav,
    eilute: eilute, serijos: serijos, gauk: gauk, klaidosTekstas: klaidosTekstas
  };
})(typeof window !== "undefined" ? window : this);
