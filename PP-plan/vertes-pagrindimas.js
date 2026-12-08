/* ============================================================================
 * G-Procure  PP-plan/vertes-pagrindimas.js   (window.GP_VERTES)
 * ----------------------------------------------------------------------------
 * Numatomos pirkimo vertės pagrindimo lapas (2026-12-08). Naudotojo sprendimas „Kurti lapą be DI“ po vertės pagrindimo bandymo
 * (2026-12-07, keturi baigti LITGRID pirkimai): vertę geriausiai pagrindžia savo ankstesnio laimėjusio pasiūlymo kaina, perskaičiuota pagal
 * kainų indeksą ir apimtį, o DI įvertis be duomenų klaidino. Todėl tai SKAIČIAVIMAS SU ŠALTINIAIS, ne kainos spėjimas:
 *   - žmogus pasirenka bazes ir pagrindinę bazę, indeksų svorius, apimties pokytį, rezervą ir galutinę vertę;
 *   - įrankis perskaičiuoja PVM ir laikotarpį, gauna indeksų reikšmes (shared/osp-indeksai.js - tik rinkinio kodas ir laikotarpis),
 *     sudeda, patikrina ribas (GP_TAISYKLES.kategorija) ir parodo, kuri prielaida lemia pirkimo rūšį, sudaro Word priedą.
 * Kainų pokytis skaičiuojamas iki paskutinio paskelbto indekso mėnesio - prognozių nėra. DI nenaudojamas, į G-Procure serverį nieko
 * nesiunčiama; lapas saugomas tik šioje naršyklėje (RAKTAS), vertė į pirkimo kortelę - tik žmogaus veiksmu (GP_KORTELE.irasykVerte).
 *
 * Grynos funkcijos: forma(L), bazesSuma(b), indeksoPokytis(L, menuo), skaiciuok(L), ribos(L, s), trukumai(L, s), santrauka(L, s),
 * dokumentas(L, s, o) -> { pavadinimas, blokai } (Word ir testams). Saugykla: skaityk(o), irasyk(id, L, o). Word: docx(dok) -> Promise<Blob>.
 * ========================================================================== */
;(function (global) {
  "use strict";

  var RAKTAS = "gprocure.vertesPagrindimas";
  var SCHEMA = 1;
  var BE_KORTELES = "be-korteles";

  /* Bazių rūšys (bandymo ataskaitos 5 skyrius: a, b, c, d, e). laikotarpis - ar bazė gali būti skaičiuota kitam laikotarpiui;
     apimtis - numatyta „taikyti apimties pokytį“ (kiekiai x įkainiai, konsultacija ir sąmata jau skaičiuojami naujai apimčiai). */
  var TIPAI = {
    pasiulymas: { pav: "Ankstesnės sutarties laimėjusio pasiūlymo kaina", laikotarpis: true, apimtis: true, lubos: true,
      pvz: "pvz., 2023 m. sutartis Nr. 23-001, laimėjusio pasiūlymo kaina" },
    islaidos: { pav: "Faktinės išlaidos pagal ankstesnę sutartį", laikotarpis: true, apimtis: true,
      pvz: "pvz., 2025 m. išlaidos pagal apskaitą (sutartis Nr. 23-001)" },
    ikainiai: { pav: "Kiekiai x įkainiai", laikotarpis: false, apimtis: false, eilutes: true,
      pvz: "pvz., poreikio žiniaraštis 2026-11 ir galiojančios sutarties įkainiai" },
    konsultacija: { pav: "Rinkos konsultacijos preliminarios kainos", laikotarpis: true, apimtis: false, kainos: true,
      pvz: "pvz., 2026-10 rinkos konsultacija, 3 dalyviai" },
    samata: { pav: "Sąmata", laikotarpis: false, apimtis: false,
      pvz: "pvz., techninio projekto sąmata, 2026-09" }
  };
  var TIPU_TVARKA = ["pasiulymas", "islaidos", "ikainiai", "konsultacija", "samata"];

  /* Indeksai - tik Oficialiosios statistikos portalo (shared/osp-indeksai.js KATALOGAS); kitas rodiklis (pvz., darbo užmokesčio pokytis) -
     įrašomas ranka su šaltiniu. Siūloma pagal objekto rūšį - rodoma kaip „Siūloma (nepatvirtinta)“, kol žmogus nepatvirtina. */
  var RODIKLIAI = ["vki", "sski_visos", "sski_du", "sski_med", "sski_mas"];
  var SIULOMI = { prekes: "vki", paslaugos: "vki", paslaugos_it: "vki", darbai: "sski_visos" };

  var KAT_PAV = { mazos_vertes: "mažos vertės pirkimas", supaprastintas: "supaprastintas pirkimas", tarptautinis: "tarptautinis pirkimas" };
  var REZIMAI = { PI: "Pirkimų, atliekamų vandentvarkos, energetikos, transporto ar pašto paslaugų srities perkančiųjų subjektų įstatymas",
    VPI: "Viešųjų pirkimų įstatymas" };
  var OBJEKTAI = { prekes: "Prekės", paslaugos: "Paslaugos", paslaugos_it: "Paslaugos (IT / IS)", darbai: "Darbai", misrus: "Mišrus pirkimas" };
  var ARTI_RIBOS = 0.1;      // 10 % iki ribos ar virš jos - parodoma, kiek liko (bandymas: 450 000 prie 432 000)

  /* ---------------------------------------------------------------- pagalbinės */
  function tekstas(v, n) { var s = v == null ? "" : String(v).replace(/\s+/g, " ").trim(); return n ? s.slice(0, n) : s; }
  function skaicius(v) {
    if (v == null || v === "") return null;
    if (typeof v === "number") return isFinite(v) ? v : null;
    var M = global.GP_MONEY, n = M ? M.parseSkaicius(v) : parseFloat(String(v).replace(",", "."));
    return n != null && isFinite(n) ? n : null;
  }
  function teigiamas(v) { var n = skaicius(v); return n != null && n > 0 ? n : null; }
  function menuo(v) {
    var m = /^(\d{4})-(\d{2})$/.exec(tekstas(v));
    return m && +m[2] >= 1 && +m[2] <= 12 && +m[1] >= 2000 && +m[1] <= 2100 ? m[0] : "";
  }
  function centai(n) { return Math.round(n * 100) / 100; }
  function pvm() { var T = global.GP_THRESHOLDS; return T && T.MOKESCIAI ? T.MOKESCIAI.pvmStandartinis : null; }
  function eur(n) {
    var M = global.GP_MONEY, s = n == null || !isFinite(n) ? "-" : n === 0 ? "0" : (M ? M.formatEUR(Math.abs(n)) : Math.abs(n).toFixed(2));
    return (n < 0 ? "-" : "") + s + " Eur";
  }
  function proc(x, zenklas) {
    if (x == null || !isFinite(x)) return "-";
    var v = Math.round(x * 1000) / 10, s = String(Math.abs(v)).replace(".", ",");
    return (v > 0 && zenklas ? "+" : v < 0 ? "-" : "") + s + " %";
  }
  function procSk(p) { return proc(p / 100, true); }
  function idx(n) { return String(Math.round(n * 1000) / 1000).replace(".", ","); }
  function osp() { return global.GP_OSP_INDEKSAI || null; }
  function rodiklioPav(id) {
    if (id === "ranka") return "Kitas rodiklis (įrašytas ranka)";
    var O = osp(), a = O && O.KATALOGAS[id];
    return a ? a.pav : id;
  }
  function menuoTekstu(m) { var O = osp(); return m && O ? O.menuoZodziais(m) : m || ""; }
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

  /* ---------------------------------------------------------------- sandara */
  function tuscias(o) {
    o = o || {};
    return forma({ kortele: o.kortele || "", pirkimas: o.pirkimas || {} });
  }
  /* Nepatikimi duomenys (saugykla, kitas skirtukas) -> lapas su visais laukais. Nežinomi laukai atmetami. */
  function forma(L) {
    L = L && typeof L === "object" && !Array.isArray(L) ? L : {};
    var P = L.pirkimas && typeof L.pirkimas === "object" ? L.pirkimas : {};
    var I = L.indeksas && typeof L.indeksas === "object" ? L.indeksas : {};
    var A = L.apimtis && typeof L.apimtis === "object" ? L.apimtis : {};
    var R = L.rezervas && typeof L.rezervas === "object" ? L.rezervas : {};
    var G = L.galutine && typeof L.galutine === "object" ? L.galutine : {};
    var bazes = (Array.isArray(L.bazes) ? L.bazes : []).filter(function (b) { return b && TIPAI[b.tipas]; }).slice(0, 12).map(function (b) {
      var t = TIPAI[b.tipas];
      return {
        id: tekstas(b.id, 40) || naujasId("b"), tipas: b.tipas, saltinis: tekstas(b.saltinis, 300), menuo: menuo(b.menuo),
        suma: teigiamas(b.suma), suPvm: b.suPvm === true, laikotarpisMen: t.laikotarpis ? teigiamas(b.laikotarpisMen) : null,
        lubos: t.lubos ? teigiamas(b.lubos) : null, apimtis: typeof b.apimtis === "boolean" ? b.apimtis : t.apimtis, itraukti: b.itraukti !== false,
        eilutes: t.eilutes ? (Array.isArray(b.eilutes) ? b.eilutes : []).slice(0, 200).map(function (e) {
          e = e || {};
          return { pav: tekstas(e.pav, 200), kiekis: skaicius(e.kiekis), ikainis: skaicius(e.ikainis), saltinis: tekstas(e.saltinis, 200) };
        }) : [],
        kainos: t.kainos ? (Array.isArray(b.kainos) ? b.kainos : []).slice(0, 30).map(function (e) {
          e = e || {};
          return { dalyvis: tekstas(e.dalyvis, 80), kaina: skaicius(e.kaina) };
        }) : []
      };
    });
    var ids = bazes.map(function (b) { return b.id; });
    var ded = (Array.isArray(I.dedamosios) ? I.dedamosios : []).slice(0, 6).filter(function (d) {
      return d && (d.rodiklis === "ranka" || RODIKLIAI.indexOf(d.rodiklis) >= 0);
    }).map(function (d) {
      var r = {};
      if (d.reiksmes && typeof d.reiksmes === "object" && !Array.isArray(d.reiksmes)) Object.keys(d.reiksmes).slice(0, 60).forEach(function (m) {
        var v = teigiamas(d.reiksmes[m]); if (menuo(m) && v) r[m] = v;
      });
      return { id: tekstas(d.id, 40) || naujasId("d"), rodiklis: d.rodiklis, svoris: skaicius(d.svoris),
        pokytis: d.rodiklis === "ranka" ? skaicius(d.pokytis) : null, saltinis: tekstas(d.saltinis, 300),
        reiksmes: d.rodiklis === "ranka" ? {} : r, paskutinis: d.rodiklis === "ranka" ? "" : menuo(d.paskutinis),
        gauta: tekstas(d.gauta, 30), klaida: tekstas(d.klaida, 300) };
    });
    return {
      schema: SCHEMA,
      kortele: tekstas(L.kortele, 60),
      pirkimas: { pavadinimas: tekstas(P.pavadinimas, 300), rezimas: P.rezimas === "PI" || P.rezimas === "VPI" ? P.rezimas : "",
        objektas: OBJEKTAI[P.objektas] ? P.objektas : "", vykdytojas: tekstas(P.vykdytojas, 60), bvpz: tekstas(P.bvpz, 40),
        trukmeMen: teigiamas(P.trukmeMen), pratesimaiMen: (function (v) { var n = skaicius(v); return n != null && n >= 0 ? n : null; })(P.pratesimaiMen) },
      bazes: bazes,
      pagrindine: ids.indexOf(L.pagrindine) >= 0 ? L.pagrindine : "",
      indeksas: { budas: I.budas === "taikyti" || I.budas === "netaikyti" ? I.budas : "", priezastis: tekstas(I.priezastis, 300),
        siuloma: I.siuloma === true, dedamosios: ded },
      apimtis: { proc: (function (v) { var n = skaicius(v); return n != null && n > -100 ? n : null; })(A.proc), priezastis: tekstas(A.priezastis, 300) },
      rezervas: { proc: (function (v) { var n = skaicius(v); return n != null && n >= 0 ? n : null; })(R.proc), priezastis: tekstas(R.priezastis, 300) },
      pasirinkimai: (Array.isArray(L.pasirinkimai) ? L.pasirinkimai : []).slice(0, 20).map(function (x) {
        x = x || {};
        return { id: tekstas(x.id, 40) || naujasId("p"), apibudinimas: tekstas(x.apibudinimas, 300), suma: teigiamas(x.suma) };
      }),
      galutine: { verte: teigiamas(G.verte), patvirtinta: tekstas(G.patvirtinta, 30), apskaiciuota: teigiamas(G.apskaiciuota) },
      atnaujinta: tekstas(L.atnaujinta, 30)
    };
  }

  /* Pirkimo duomenys iš kortelės (tik faktai, kurie kortelėje jau yra; pratęsimų kortelėje nėra). */
  function isKorteles(k) {
    k = k || {};
    return { pavadinimas: tekstas(k.pavadinimas, 300), rezimas: k.rezimas === "PI" || k.rezimas === "VPI" ? k.rezimas : "",
      objektas: OBJEKTAI[k.objektas] ? k.objektas : "", vykdytojas: tekstas(k.vykdytojas, 60), bvpz: tekstas(k.bvpz, 40),
      trukmeMen: teigiamas(k.trukmeMen), pratesimaiMen: null };
  }

  /* Siūlomi kainų rodikliai pagal objekto rūšį: [{ rodiklis, svoris: 100 }] arba [] (mišriam - siūlymo nėra). */
  function siulomi(objektas) {
    var r = SIULOMI[objektas];
    return r ? [{ id: naujasId("d"), rodiklis: r, svoris: 100, pokytis: null, saltinis: "", reiksmes: {}, paskutinis: "", gauta: "", klaida: "" }] : [];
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
      var geros = b.eilutes.filter(function (e) { return e.kiekis > 0 && e.ikainis > 0; });
      det.eilutes = geros.length; det.blogos = b.eilutes.filter(function (e) { return (e.pav || e.kiekis != null || e.ikainis != null) && !(e.kiekis > 0 && e.ikainis > 0); }).length;
      pradine = geros.length ? geros.reduce(function (s, e) { return s + e.kiekis * e.ikainis; }, 0) : null;
    } else if (b.tipas === "konsultacija") {
      var k = b.kainos.map(function (e) { return e.kaina; }).filter(function (x) { return x > 0; });
      det.n = k.length;
      if (k.length) { det.min = Math.min.apply(null, k); det.max = Math.max.apply(null, k); det.mediana = mediana(k); pradine = det.mediana; }
    } else pradine = b.suma;
    if (!(pradine > 0)) return { ok: false, suma: null, pradine: null, pvm: b.suPvm, detales: det };
    if (b.suPvm && !(p > 0)) return { ok: false, suma: null, pradine: pradine, pvm: true, detales: det, klaida: "pvm" };
    var dalink = b.suPvm ? 1 + p : 1;
    return { ok: true, suma: pradine / dalink, pradine: pradine, pvm: b.suPvm, detales: det };
  }

  /* Kainų pokytis nuo bazės mėnesio iki paskutinio paskelbto kiekvieno rodiklio mėnesio (svertinis):
     { pokytis, dalys: [{ rodiklis, svoris, pokytis, nuo, iki, a, b, pastaba }], ok, trukumai: [kodas] } */
  function indeksoPokytis(L, men) {
    var I = L.indeksas, out = { pokytis: 0, dalys: [], ok: true, trukumai: [] };
    if (I.budas !== "taikyti") { out.ok = I.budas === "netaikyti"; if (!out.ok) out.trukumai.push("budas"); return out; }
    if (!I.dedamosios.length) { out.ok = false; out.trukumai.push("dedamosios"); return out; }
    I.dedamosios.forEach(function (d) {
      var w = d.svoris > 0 ? d.svoris : 0, x = { rodiklis: d.rodiklis, svoris: w, pokytis: null };
      if (d.rodiklis === "ranka") {
        if (d.pokytis == null) { out.ok = false; out.trukumai.push("ranka"); }
        else x.pokytis = d.pokytis / 100;
      } else if (!men) { out.ok = false; out.trukumai.push("menuo"); }
      else if (!d.paskutinis) { out.ok = false; out.trukumai.push("reiksmes"); }
      else if (men >= d.paskutinis) { x.pokytis = 0; x.nuo = men; x.iki = d.paskutinis; x.pastaba = "naujesne"; }
      else {
        var a = d.reiksmes[men], b = d.reiksmes[d.paskutinis];
        if (!(a > 0 && b > 0)) { out.ok = false; out.trukumai.push("reiksmes"); }
        else { x.pokytis = b / a - 1; x.nuo = men; x.iki = d.paskutinis; x.a = a; x.b = b; }
      }
      out.dalys.push(x);
      if (x.pokytis != null) out.pokytis += (w / 100) * x.pokytis;
    });
    return out;
  }

  function naujasLaikotarpis(L) {
    var P = L.pirkimas;
    return P.trukmeMen > 0 ? P.trukmeMen + (P.pratesimaiMen > 0 ? P.pratesimaiMen : 0) : null;
  }

  /* Visas skaičiavimas. Sumos - eurais be PVM; galutinė apskaičiuota vertė - centais. */
  function skaiciuok(L) {
    L = forma(L);
    var nl = naujasLaikotarpis(L), apim = L.apimtis.proc != null ? L.apimtis.proc : 0;
    var bazes = L.bazes.map(function (b, i) {
      var s = bazesSuma(b), x = { id: b.id, nr: i + 1, tipas: b.tipas, itraukta: b.itraukti, ok: s.ok, suma: s.suma, pradine: s.pradine, pvm: s.pvm, detales: s.detales, klaida: s.klaida || "" };
      x.faktorius = 1;
      if (b.laikotarpisMen && nl) x.faktorius = nl / b.laikotarpisMen;
      x.indeksas = indeksoPokytis(L, b.menuo);
      x.apimtis = b.apimtis ? apim : 0;
      x.perskaiciuota = s.ok ? s.suma * x.faktorius * (1 + x.indeksas.pokytis) * (1 + x.apimtis / 100) : null;
      if (b.lubos && s.ok) { var lb = b.suPvm ? b.lubos / (1 + pvm()) : b.lubos; x.lubos = { suma: lb, santykis: lb / s.suma - 1 }; }
      return x;
    });
    var tinkamos = bazes.filter(function (x) { return x.itraukta && x.perskaiciuota != null; });
    var pagr = L.pagrindine ? bazes.filter(function (x) { return x.id === L.pagrindine; })[0] : bazes.length === 1 ? bazes[0] : null;
    var taskas = pagr && pagr.perskaiciuota != null ? pagr.perskaiciuota : null;
    var rezProc = L.rezervas.proc != null ? L.rezervas.proc : 0;
    var rez = taskas != null ? taskas * rezProc / 100 : null;
    var pas = L.pasirinkimai.reduce(function (s, p) { return s + (p.suma > 0 ? p.suma : 0); }, 0);
    var apsk = taskas != null ? centai(taskas + rez + pas) : null;
    return {
      laikotarpis: nl, bazes: bazes, pagrindine: pagr ? pagr.id : "",
      intervalas: tinkamos.length ? { min: Math.min.apply(null, tinkamos.map(function (x) { return x.perskaiciuota; })),
        max: Math.max.apply(null, tinkamos.map(function (x) { return x.perskaiciuota; })), n: tinkamos.length } : null,
      taskas: taskas, rezervoProc: rezProc, rezervas: rez, pasirinkimai: pas, apskaiciuota: apsk,
      verte: L.galutine.verte && L.galutine.patvirtinta ? L.galutine.verte : apsk
    };
  }

  /* ---------------------------------------------------------------- ribos */
  function katPav(k) { return KAT_PAV[k] || ""; }
  /* Pirkimo rūšis pagal vertę ir kuri prielaida ją lemia:
     { kodas, pav, verte, ribos, arti: [{ riba, pav, skirtumas }], lemia: [{ prielaida, tekstas }], truksta, misrus } */
  function ribos(L, s) {
    L = forma(L); s = s || skaiciuok(L);
    var T = global.GP_TAISYKLES, P = L.pirkimas, v = s.verte;
    if (!T || !T.kategorija) return { kodas: null, truksta: ["taisykles"] };
    if (!(v > 0)) return { kodas: null, truksta: ["verte"] };
    var kat = function (x) { return T.kategorija({ verte: x, rezimas: P.rezimas, objektas: P.objektas, vykdytojas: P.vykdytojas }); };
    var k = kat(v);
    if (k.misrus) return { kodas: null, misrus: true, truksta: [] };
    if (!k.kodas) return { kodas: null, truksta: k.truksta || [] };
    var rb = k.ribos, out = { kodas: k.kodas, pav: katPav(k.kodas), verte: v, ribos: { maza: rb.maza, tarptautine: rb.tarptautine }, arti: [], lemia: [], cva: !!k.cva };
    [["tarptautine", "tarptautinio pirkimo rib"], ["maza", "mažos vertės pirkimo rib"]].forEach(function (r) {
      var riba = rb[r[0]], d = (v - riba) / riba;
      if (Math.abs(d) <= ARTI_RIBOS) out.arti.push({ riba: riba, pav: r[1], skirtumas: d });
    });
    function variantas(pr, a, b, tA, tB) {
      if (!(a > 0 && b > 0)) return;
      var ka = kat(a).kodas, kb = kat(b).kodas;
      if (ka && kb && ka !== kb) out.lemia.push({ prielaida: pr, tekstas: tA + " - " + eur(a) + " (" + katPav(ka) + "), " + tB + " - " + eur(b) + " (" + katPav(kb) + ")" });
    }
    if (s.taskas != null) {
      var be = centai(s.taskas + s.pasirinkimai), su = centai(s.taskas + s.rezervas + s.pasirinkimai);
      if (s.rezervas > 0) variantas("rezervas", be, su, "be rezervo", "su rezervu");
      if (s.pasirinkimai > 0) variantas("pasirinkimai", centai(s.taskas + s.rezervas), su, "be pasirinkimo galimybių", "su jomis");
      if (s.intervalas && s.intervalas.n > 1) {
        var r = 1 + s.rezervoProc / 100;
        variantas("baze", centai(s.intervalas.min * r + s.pasirinkimai), centai(s.intervalas.max * r + s.pasirinkimai),
          "pagal mažiausią perskaičiuotą bazę", "pagal didžiausią");
      }
    }
    return out;
  }

  /* ---------------------------------------------------------------- ko trūksta */
  /* [{ id, tekstas, laukas }] - kol sąrašas netuščias, vertės patvirtinti negalima (jokių tylių numatytųjų). */
  function trukumai(L, s) {
    L = forma(L); s = s || skaiciuok(L);
    var out = [], P = L.pirkimas, I = L.indeksas;
    function t(id, tx, laukas) { out.push({ id: id, tekstas: tx, laukas: laukas || "" }); }
    if (!P.rezimas) t("rezimas", "Nurodykite taikomą įstatymą - pagal jį tikrinamos vertės ribos.", "vpRezimas");
    if (!P.objektas) t("objektas", "Nurodykite pirkimo objekto rūšį.", "vpObjektas");
    if (!P.trukmeMen) t("trukme", "Įrašykite sutarties trukmę mėnesiais.", "vpTrukme");
    if (P.pratesimaiMen == null) t("pratesimai", "Įrašykite pratęsimų trukmę mėnesiais (0, jei pratęsimų nėra) - numatoma vertė apima ir pratęsimus.", "vpPratesimai");
    if (!L.bazes.length) t("bazes", "Pridėkite bent vieną bazę - nuo jos skaičiuojama vertė.", "vpPridetiBaze");
    L.bazes.forEach(function (b, i) {
      var x = s.bazes[i], nr = "Bazė " + (i + 1) + ": ", lid = "vpB-" + b.id + "-";
      if (!b.saltinis) t("saltinis-" + b.id, nr + "nurodykite šaltinį (dokumentą, iš kurio paimta suma).", lid + "saltinis");
      if (!x.ok) {
        if (x.klaida === "pvm") t("pvm-" + b.id, nr + "PVM tarifas nežinomas - įrašykite sumą be PVM.", lid + "suma");
        else if (b.tipas === "ikainiai") t("suma-" + b.id, nr + "įrašykite bent vieną eilutę su kiekiu ir įkainiu.", lid + "eilutes");
        else if (b.tipas === "konsultacija") t("suma-" + b.id, nr + "įrašykite bent vieną dalyvio kainą.", lid + "kainos");
        else t("suma-" + b.id, nr + "įrašykite sumą.", lid + "suma");
      }
      if (x.detales && x.detales.blogos) t("eil-" + b.id, nr + x.detales.blogos + " eil. be kiekio ar įkainio - užpildykite arba pašalinkite.", lid + "eilutes");
      if (b.laikotarpisMen && !s.laikotarpis) t("laik-" + b.id, nr + "skaičiuota " + b.laikotarpisMen + " mėn. - įrašykite naujos sutarties trukmę, kad būtų galima perskaičiuoti.", "vpTrukme");
      if (I.budas === "taikyti" && !b.menuo && I.dedamosios.some(function (d) { return d.rodiklis !== "ranka"; }))
        t("menuo-" + b.id, nr + "nurodykite kainų mėnesį (pvz., pasiūlymo pateikimo mėnesį) - nuo jo skaičiuojamas kainų pokytis.", lid + "menuo");
    });
    if (L.bazes.length > 1 && !L.pagrindine) t("pagrindine", "Pasirinkite pagrindinę bazę - kitos rodomos kaip intervalas.", "vpBazes");
    if (L.bazes.length > 1 && L.pagrindine && !s.bazes.filter(function (x) { return x.id === L.pagrindine; })[0].itraukta)
      t("pagrindine-itraukta", "Pagrindinė bazė turi būti įtraukta į intervalą.", "vpBazes");
    if (!I.budas) t("indeksas", "Kainų pokytis: pasirinkite, ar taikyti kainų indeksus.", "vpIndeksasTaikyti");
    else if (I.budas === "netaikyti") { if (!I.priezastis) t("indeksas-priezastis", "Kainų pokytis netaikomas: nurodykite priežastį.", "vpIndeksasPriezastis"); }
    else {
      if (!I.dedamosios.length) t("dedamosios", "Kainų pokytis: pridėkite bent vieną rodiklį.", "vpDedamosios");
      if (I.siuloma) t("siuloma", "Kainų pokytis: patvirtinkite siūlomą rodiklį arba pakeiskite jį.", "vpDedamosios");
      var w = I.dedamosios.reduce(function (a, d) { return a + (d.svoris > 0 ? d.svoris : 0); }, 0);
      if (I.dedamosios.length && Math.abs(w - 100) > 0.01) t("svoriai", "Kainų pokytis: rodiklių svorių suma turi būti 100 % (dabar " + String(Math.round(w * 100) / 100).replace(".", ",") + " %).", "vpDedamosios");
      I.dedamosios.forEach(function (d, j) {
        var nr = "Rodiklis " + (j + 1) + ": ";
        if (d.rodiklis === "ranka") {
          if (d.pokytis == null) t("ded-pokytis-" + d.id, nr + "įrašykite kainų pokytį procentais.", "vpD-" + d.id + "-pokytis");
          if (!d.saltinis) t("ded-saltinis-" + d.id, nr + "nurodykite pokyčio šaltinį ir laikotarpį.", "vpD-" + d.id + "-saltinis");
        } else if (d.klaida) t("ded-klaida-" + d.id, nr + "reikšmių gauti nepavyko - bandykite dar kartą arba pasirinkite „Kitas rodiklis (įrašytas ranka)“.", "vpGautiIndeksus");
        else {
          var reikia = L.bazes.some(function (b) { return b.menuo && (!d.paskutinis || (b.menuo < d.paskutinis && !d.reiksmes[b.menuo])); });
          if (reikia) t("ded-reiksmes-" + d.id, nr + "gaukite indekso reikšmes (spauskite „Gauti indeksų reikšmes“).", "vpGautiIndeksus");
        }
      });
    }
    if (L.bazes.some(function (b) { return b.apimtis; })) {
      if (L.apimtis.proc == null) t("apimtis", "Apimties pokytis: įrašykite procentus (0, jei apimtis nesikeičia).", "vpApimtis");
      else if (L.apimtis.proc !== 0 && !L.apimtis.priezastis) t("apimtis-priezastis", "Apimties pokytis: nurodykite, kas keičiasi ir kodėl.", "vpApimtisPriezastis");
    }
    if (L.rezervas.proc == null) t("rezervas", "Rezervas: įrašykite procentus (0, jei rezervo nėra).", "vpRezervas");
    else if (L.rezervas.proc > 0 && !L.rezervas.priezastis) t("rezervas-priezastis", "Rezervas: nurodykite priežastį (pvz., avarijos, užsakymai pagal poreikį).", "vpRezervasPriezastis");
    L.pasirinkimai.forEach(function (p, j) {
      if (!p.apibudinimas || !(p.suma > 0)) t("pas-" + p.id, "Pasirinkimo galimybė " + (j + 1) + ": įrašykite apibūdinimą ir sumą.", "vpP-" + p.id + "-apibudinimas");
    });
    return out;
  }

  /* ---------------------------------------------------------------- tekstai */
  function bazesPav(b) { return TIPAI[b.tipas] ? TIPAI[b.tipas].pav : b.tipas; }
  /* Kaip perskaičiuota viena bazė - žodžiais (lapui ir Word priedui). */
  function bazesEiga(L, s, x) {
    var b = L.bazes.filter(function (y) { return y.id === x.id; })[0], d = [];
    if (!x.ok) return ["suma neįrašyta"];
    if (b.tipas === "ikainiai") d.push(x.detales.eilutes + " eil. kiekių ir įkainių sandaugų suma " + eur(x.pradine));
    if (b.tipas === "konsultacija") d.push(x.detales.n + " dalyv. kainų mediana " + eur(x.pradine) + (x.detales.n > 1 ? " (nuo " + eur(x.detales.min) + " iki " + eur(x.detales.max) + (x.pvm ? ", su PVM" : "") + ")" : ""));
    if (x.pvm) d.push("su PVM " + eur(x.pradine) + " / " + String(1 + pvm()).replace(".", ",") + " = " + eur(x.suma) + " be PVM");
    if (b.laikotarpisMen) {
      d.push(s.laikotarpis ? "laikotarpis " + b.laikotarpisMen + " mėn. -> " + s.laikotarpis + " mėn. (x " + idx(x.faktorius) + ")" : "laikotarpis " + b.laikotarpisMen + " mėn. - neperskaičiuota (nėra naujos sutarties trukmės)");
    } else if (TIPAI[b.tipas].laikotarpis) d.push("laikotarpis nenurodytas - laikoma, kad suma apima visą sutarties laikotarpį su pratęsimais");
    if (L.indeksas.budas === "taikyti") {
      if (x.indeksas.ok) d.push("kainų pokytis " + proc(x.indeksas.pokytis, true) + (b.menuo ? " nuo " + b.menuo : ""));
      else d.push("kainų pokytis neapskaičiuotas");
    }
    if (b.apimtis) d.push("apimties pokytis " + procSk(x.apimtis));
    return d;
  }

  /* Ankstesnio ciklo lubų ir laimėjusio pasiūlymo santykis - informacija rezervo sprendimui */
  function lubuTekstas(lb) {
    return "ankstesnės sutarties vertė (lubos) " + eur(lb.suma) + (Math.abs(lb.santykis) < 0.0005 ? " lygi laimėjusio pasiūlymo kainai"
      : " buvo " + proc(Math.abs(lb.santykis)) + (lb.santykis > 0 ? " didesnė" : " mažesnė") + " už laimėjusio pasiūlymo kainą");
  }

  /* Santrauka kortelės lauko kilmei (iki 300 ženklų). */
  function santrauka(L, s) {
    L = forma(L); s = s || skaiciuok(L);
    var pagr = s.bazes.filter(function (x) { return x.id === s.pagrindine; })[0], b = pagr ? L.bazes[pagr.nr - 1] : null, d = [];
    if (b && pagr.ok) d.push("bazė - " + TIPAI[b.tipas].pav.charAt(0).toLowerCase() + TIPAI[b.tipas].pav.slice(1) + " " + eur(pagr.suma) + (b.menuo ? " (" + b.menuo + ")" : ""));
    if (L.indeksas.budas === "taikyti" && pagr && pagr.indeksas.ok) d.push("kainų pokytis " + proc(pagr.indeksas.pokytis, true));
    if (L.indeksas.budas === "netaikyti") d.push("kainų pokytis netaikytas");
    if (b && b.apimtis && L.apimtis.proc) d.push("apimtis " + procSk(L.apimtis.proc));
    if (L.rezervas.proc) d.push("rezervas " + String(L.rezervas.proc).replace(".", ",") + " %");
    if (s.pasirinkimai) d.push("pasirinkimo galimybės " + eur(s.pasirinkimai));
    if (s.apskaiciuota) d.push("apskaičiuota " + eur(s.apskaiciuota));
    if (L.galutine.patvirtinta && L.galutine.verte) d.push("patvirtinta " + eur(L.galutine.verte) + " (" + data(L.galutine.patvirtinta) + ")");
    var t = "Vertės pagrindimo lapas: " + d.join("; ") + ".";
    if (t.length > 300) t = t.slice(0, 297).replace(/\s+\S*$/, "") + "...";
    return t;
  }

  /* Dokumento blokai (Word priedui ir testams): { pavadinimas, blokai: [{ t: antraste|p|pusjuodis|lentele|parasai, ... }] } */
  function dokumentas(L, s, o) {
    L = forma(L); s = s || skaiciuok(L); o = o || {};
    var P = L.pirkimas, bl = [], O = osp(), rb = ribos(L, s), T = global.GP_TEISE;
    var diena = o.data || siandien();
    bl.push({ t: "antraste", tekstas: "NUMATOMOS PIRKIMO VERTĖS SKAIČIAVIMAS" });
    if (P.pavadinimas) bl.push({ t: "centras", tekstas: P.pavadinimas });
    bl.push({ t: "centras", tekstas: diena });
    bl.push({ t: "p", pusjuodis: true, tekstas: "1. Pirkimas" });
    bl.push({ t: "lentele", plociai: [35, 65], eilutes: [
      ["Pirkimo objektas", P.pavadinimas || "-"],
      ["Taikomas įstatymas", REZIMAI[P.rezimas] || "-"],
      ["Objekto rūšis", OBJEKTAI[P.objektas] || "-"],
      ["BVPŽ kodas", P.bvpz || "-"],
      ["Sutarties trukmė", P.trukmeMen ? P.trukmeMen + " mėn." : "-"],
      ["Pratęsimai", P.pratesimaiMen != null ? (P.pratesimaiMen ? P.pratesimaiMen + " mėn." : "nenumatyti") : "-"],
      ["Vertės laikotarpis", s.laikotarpis ? s.laikotarpis + " mėn. (sutartis su pratęsimais)" : "-"]] });
    bl.push({ t: "p", pusjuodis: true, tekstas: "2. Bazės (sumos be PVM)" });
    bl.push({ t: "lentele", plociai: [6, 30, 12, 17, 18, 17], antrastes: ["Nr.", "Bazė ir šaltinis", "Kainų mėnuo", "Suma be PVM", "Perskaičiavimas", "Perskaičiuota"],
      eilutes: s.bazes.map(function (x) {
        var b = L.bazes[x.nr - 1];
        return [String(x.nr) + (x.id === s.pagrindine ? " (pagr.)" : "") + (x.itraukta ? "" : " (neįtr.)"), bazesPav(b) + ". " + (b.saltinis || "šaltinis nenurodytas"),
          b.menuo || "-", x.ok ? eur(x.suma) : "-", bazesEiga(L, s, x).filter(function (e) { return !/^(su PVM|\d+ eil\.|\d+ dalyv\.)/.test(e); }).join("; ") || "-",
          x.perskaiciuota != null ? eur(x.perskaiciuota) : "-"];
      }) });
    L.bazes.forEach(function (b, i) {
      var x = s.bazes[i];
      if (b.tipas === "ikainiai" && b.eilutes.length) {
        bl.push({ t: "p", tekstas: "Bazės " + (i + 1) + " kiekiai ir įkainiai" + (b.suPvm ? " (įkainiai su PVM)" : " (be PVM)") + ":" });
        bl.push({ t: "lentele", plociai: [34, 12, 16, 16, 22], antrastes: ["Pozicija", "Kiekis", "Įkainis", "Suma", "Įkainio šaltinis"],
          eilutes: b.eilutes.map(function (e) {
            return [e.pav || "-", e.kiekis != null ? String(e.kiekis).replace(".", ",") : "-", e.ikainis != null ? eur(e.ikainis) : "-",
              e.kiekis > 0 && e.ikainis > 0 ? eur(e.kiekis * e.ikainis) : "-", e.saltinis || "-"];
          }) });
      }
      if (b.tipas === "konsultacija" && b.kainos.length) {
        bl.push({ t: "p", tekstas: "Bazės " + (i + 1) + " rinkos konsultacijos kainos" + (b.suPvm ? " (su PVM)" : " (be PVM)") + "; naudojama mediana " + (x.ok ? eur(x.pradine) : "-") + ":" });
        bl.push({ t: "lentele", plociai: [60, 40], antrastes: ["Dalyvis", "Kaina"], eilutes: b.kainos.map(function (e) { return [e.dalyvis || "-", e.kaina > 0 ? eur(e.kaina) : "-"]; }) });
      }
      if (x.ok && x.pvm) bl.push({ t: "p", tekstas: "Bazė " + (i + 1) + ": suma su PVM " + eur(x.pradine) + " perskaičiuota be PVM pagal standartinį " + Math.round(pvm() * 100) + " % tarifą - " + eur(x.suma) + "." });
      if (x.lubos) bl.push({ t: "p", tekstas: "Bazė " + (i + 1) + ": " + lubuTekstas(x.lubos) + "." });
    });
    bl.push({ t: "p", pusjuodis: true, tekstas: "3. Kainų pokytis" });
    var I = L.indeksas;
    if (I.budas === "netaikyti") bl.push({ t: "p", tekstas: "Kainų pokytis netaikytas. Priežastis: " + (I.priezastis || "-") + "." });
    else if (I.budas === "taikyti") {
      bl.push({ t: "lentele", plociai: [40, 10, 32, 18], antrastes: ["Rodiklis", "Svoris", "Reikšmės ir šaltinis", "Pokytis"],
        eilutes: I.dedamosios.map(function (d) {
          var sal;
          if (d.rodiklis === "ranka") sal = d.saltinis || "-";
          else {
            var ms = L.bazes.map(function (b) { return b.menuo; }).filter(function (m, j, a) { return m && a.indexOf(m) === j; }).sort();
            sal = ms.map(function (m) { return m + ": " + (d.reiksmes[m] ? idx(d.reiksmes[m]) : m >= d.paskutinis ? "naujesnis už paskutinį paskelbtą" : "-"); }).join("; ") +
              (d.paskutinis ? "; " + d.paskutinis + " (paskutinis paskelbtas): " + (d.reiksmes[d.paskutinis] ? idx(d.reiksmes[d.paskutinis]) : "-") : "") +
              ". " + (O ? O.SALTINIS.lt : "Oficialiosios statistikos portalas") + (d.gauta ? ", gauta " + data(d.gauta) : "");
          }
          var pk = d.rodiklis === "ranka" ? (d.pokytis != null ? procSk(d.pokytis) : "-")
            : s.bazes.map(function (x) {
              var y = x.indeksas.dalys.filter(function (z) { return z.rodiklis === d.rodiklis; })[0];
              return "bazė " + x.nr + ": " + (y && y.pokytis != null ? proc(y.pokytis, true) : "-");
            }).join("; ");
          return [rodiklioPav(d.rodiklis), String(d.svoris != null ? d.svoris : "-").replace(".", ",") + " %", sal, pk];
        }) });
      bl.push({ t: "p", tekstas: "Pokytis skaičiuojamas nuo bazės kainų mėnesio iki paskutinio paskelbto rodiklio mėnesio; vėlesnis kainų pokytis neprognozuojamas." });
    } else bl.push({ t: "p", tekstas: "Nenuspręsta." });
    bl.push({ t: "p", pusjuodis: true, tekstas: "4. Apimtis, rezervas ir pasirinkimo galimybės" });
    bl.push({ t: "p", tekstas: "Apimties pokytis: " + (L.apimtis.proc != null ? procSk(L.apimtis.proc) : "-") + (L.apimtis.priezastis ? " - " + L.apimtis.priezastis : "") +
      (L.bazes.some(function (b) { return !b.apimtis; }) && L.bazes.length ? " (taikomas tik bazėms, kurių perskaičiavime jis nurodytas)" : "") + "." });
    bl.push({ t: "p", tekstas: "Rezervas: " + (L.rezervas.proc != null ? String(L.rezervas.proc).replace(".", ",") + " %" : "-") + (s.rezervas ? " (" + eur(s.rezervas) + ")" : "") +
      (L.rezervas.priezastis ? " - " + L.rezervas.priezastis : "") + "." });
    if (L.pasirinkimai.length) bl.push({ t: "lentele", plociai: [70, 30], antrastes: ["Pasirinkimo galimybė", "Suma be PVM"],
      eilutes: L.pasirinkimai.map(function (p) { return [p.apibudinimas || "-", p.suma ? eur(p.suma) : "-"]; }) });
    else bl.push({ t: "p", tekstas: "Pasirinkimo galimybių nėra." });
    bl.push({ t: "p", pusjuodis: true, tekstas: "5. Rezultatas" });
    var pagr = s.bazes.filter(function (x) { return x.id === s.pagrindine; })[0];
    bl.push({ t: "lentele", plociai: [55, 45], paskutinePusjuode: true, eilutes: [
      ["Perskaičiuotų bazių intervalas", s.intervalas ? eur(s.intervalas.min) + " - " + eur(s.intervalas.max) + " (" + s.intervalas.n + " baz.)" : "-"],
      ["Pagrindinė bazė (perskaičiuota)", pagr ? "bazė " + pagr.nr + ": " + eur(s.taskas) : "-"],
      ["Rezervas", s.rezervas != null ? eur(s.rezervas) : "-"],
      ["Pasirinkimo galimybės", eur(s.pasirinkimai)],
      ["Apskaičiuota vertė", s.apskaiciuota ? eur(s.apskaiciuota) : "-"],
      ["Numatoma pirkimo vertė be PVM", L.galutine.patvirtinta && L.galutine.verte ? eur(L.galutine.verte) + " (patvirtinta " + data(L.galutine.patvirtinta) + ")" : "nepatvirtinta"]] });
    if (L.galutine.patvirtinta && L.galutine.verte && s.apskaiciuota && Math.abs(L.galutine.verte - s.apskaiciuota) >= 0.01)
      bl.push({ t: "p", tekstas: "Patvirtinta vertė nuo apskaičiuotos skiriasi " + eur(L.galutine.verte - s.apskaiciuota).replace(/^(?!-)/, "+") + " (" + proc(L.galutine.verte / s.apskaiciuota - 1, true) + ")." });
    bl.push({ t: "p", pusjuodis: true, tekstas: "6. Pirkimo rūšis pagal vertę" });
    ribuTekstai(L, rb).forEach(function (x) { bl.push({ t: "p", tekstas: x }); });
    var nuor = T && P.rezimas ? T.cit("verte", P.rezimas).replace(/\.$/, "") : "";
    bl.push({ t: "p", tekstas: "Sumos - eurais be PVM." + (nuor ? " Numatomos pirkimo vertės skaičiavimo taisyklės - " + nuor + "." : "") +
      " Skaičiuota G-Procure prototipu be dirbtinio intelekto; bazes, svorius, rezervą ir vertę pasirinko ir patvirtino rengėjas." });
    bl.push({ t: "parasai", kaire: "Parengė:\n(pareigos, vardas, pavardė, parašas)", desine: "Data:" });
    return { pavadinimas: "Numatomos pirkimo vertės skaičiavimas" + (P.pavadinimas ? " - " + P.pavadinimas : ""), blokai: bl };
  }

  /* Ribų patikros sakiniai (lapui ir Word priedui). */
  function ribuTekstai(L, rb) {
    var o = [];
    if (rb.misrus) return ["Mišriam pirkimui rūšis pagal vertę šiame lape nenustatoma - ją lemia pagrindinė pirkimo dalis (žr. pirkimų plano „Ribos ir grupės“)."];
    if (!rb.kodas) return ["Pirkimo rūšis nenustatyta - trūksta duomenų (" + (rb.truksta || []).map(function (x) {
      return { verte: "vertės", rezimas: "taikomo įstatymo", objektas: "objekto rūšies", taisykles: "taisyklių failo" }[x] || x; }).join(", ") + ")."];
    o.push("Pagal vertę " + eur(rb.verte) + " - " + rb.pav + " (mažos vertės pirkimo riba " + eur(rb.ribos.maza) + ", tarptautinio - " + eur(rb.ribos.tarptautine) + ").");
    if (rb.cva) o.push("Rūšis priklauso nuo to, ar pirkimo vykdytojas yra centrinės valdžios institucijų sąraše.");
    rb.arti.forEach(function (a) {
      o.push(a.skirtumas ? "Vertė " + proc(Math.abs(a.skirtumas)) + " " + (a.skirtumas < 0 ? "mažesnė" : "didesnė") + " už " + a.pav + "ą (" + eur(a.riba) + ")."
        : "Vertė lygi " + a.pav + "ai (" + eur(a.riba) + ").");
    });
    rb.lemia.forEach(function (x) { o.push("Rūšį lemia prielaida: " + x.tekstas + "."); });
    var P = L.pirkimas, bv = String(P.bvpz || "").replace(/\D/g, "").slice(0, 3);
    if (bv && P.objektas !== "darbai") o.push("Jei tais pačiais metais perkama ir kitų to paties tipo prekių ar paslaugų (BVPŽ " + bv + "...), rūšį lemia jų bendra vertė - patikrinkite pirkimų plano skirtuke „Ribos ir grupės“.");
    if (P.objektas === "darbai") o.push("Darbų atveju rūšį lemia visų to paties objekto darbų vertė - patikrinkite pirkimų plano skirtuke „Ribos ir grupės“.");
    return o;
  }

  /* ---------------------------------------------------------------- saugykla */
  function sandara(v) {
    if (!v || typeof v !== "object" || Array.isArray(v)) return "įraše nėra lapų";
    if (typeof v.schema !== "number") return "nenurodyta įrašo formato versija";
    if (!v.lapai || typeof v.lapai !== "object" || Array.isArray(v.lapai)) return "įraše nėra lapų";
    return true;
  }
  /* -> { busena: yra | nera | sugadinta | neprieinama, lapai: { id: L }, r } */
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
  /* Įrašo vieną lapą (kitus palieka). Neperskaitoma saugykla neperrašoma. -> { ok } | { ok: false, r } */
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

  /* ---------------------------------------------------------------- indeksų reikšmės */
  /* Gauna reikšmes visiems OSP rodikliams nuo seniausio bazės mėnesio iki šio mėnesio ir įrašo į lapą tik reikalingus mėnesius.
     -> Promise<{ L, klaidos: [{ rodiklis, tekstas }] }>. Siunčiamas tik rinkinio kodas ir laikotarpis (shared/osp-indeksai.js). */
  function gaukIndeksus(L, o) {
    o = o || {};
    L = forma(L);
    var O = osp();
    if (!O) return Promise.reject(new Error("Indeksų failas neįsikėlė - perkraukite puslapį."));
    var men = L.bazes.map(function (b) { return b.menuo; }).filter(Boolean).sort();
    var iki = o.iki || siandien().slice(0, 7);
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
            d.klaida = O.klaidosTekstas(x.r.rusis, "lt", x.id); d.reiksmes = {}; d.paskutinis = ""; d.gauta = "";
            klaidos.push({ rodiklis: x.id, tekstas: d.klaida });
            return;
          }
          var r = {}, p = x.r.paskutinis;
          men.concat([p]).forEach(function (m) { if (x.r.reiksmes[m]) r[m] = x.r.reiksmes[m]; });
          d.reiksmes = r; d.paskutinis = p; d.gauta = gauta; d.klaida = "";
        });
      });
      return { L: L, klaidos: klaidos };
    });
  }

  /* ---------------------------------------------------------------- Word */
  var A4 = { w: 11906, h: 16838 }, PARASTES = { top: 1134, bottom: 1134, left: 1701, right: 567 }, PLOTIS = A4.w - PARASTES.left - PARASTES.right;
  /* Skaičiai ir „Eur“ nelūžta (kaip PP-sutartys/dokumentas.js) */
  function nelauzomi(t) { return String(t).replace(/(\d) (?=\d{3}(?!\d))/g, "$1 ").replace(/(\d) (?=%|Eur\b)/g, "$1 "); }
  function docx(dok) {
    if (!global.docx || !global.GP_DOCX_STILIAI) return Promise.reject(new Error("Word biblioteka neįsikėlė"));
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
      else if (b.t === "centras") ch.push(par([run(b.tekstas)], { alignment: D.AlignmentType.CENTER, spacing: { after: kitas.t === "centras" ? 0 : 240 } }));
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
    var doc = new D.Document({ creator: "G-Procure", title: dok.pavadinimas || "",
      externalStyles: S.xml({ font: "Arial", size: 20, oficialus: true }),
      sections: [{ properties: { page: { size: { width: A4.w, height: A4.h }, margin: PARASTES } }, children: ch }] });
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
    RAKTAS: RAKTAS, SCHEMA: SCHEMA, BE_KORTELES: BE_KORTELES, TIPAI: TIPAI, TIPU_TVARKA: TIPU_TVARKA, RODIKLIAI: RODIKLIAI, SIULOMI: SIULOMI,
    OBJEKTAI: OBJEKTAI, REZIMAI: REZIMAI, KAT_PAV: KAT_PAV, ARTI_RIBOS: ARTI_RIBOS, PLOTIS: PLOTIS,
    tuscias: tuscias, forma: forma, isKorteles: isKorteles, siulomi: siulomi, naujasId: naujasId,
    bazesSuma: bazesSuma, indeksoPokytis: indeksoPokytis, skaiciuok: skaiciuok, ribos: ribos, trukumai: trukumai,
    bazesEiga: bazesEiga, lubuTekstas: lubuTekstas, santrauka: santrauka, dokumentas: dokumentas, dokumentoTekstas: dokumentoTekstas, ribuTekstai: ribuTekstai,
    rodiklioPav: rodiklioPav, menuoTekstu: menuoTekstu, eur: eur, proc: proc, data: data,
    skaityk: skaityk, irasyk: irasyk, gaukIndeksus: gaukIndeksus, docx: docx
  };
})(typeof window !== "undefined" ? window : this);
