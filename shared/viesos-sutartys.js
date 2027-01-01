/* ============================================================================
 * G-Procure  shared/viesos-sutartys.js   (window.GP_VIESOS_SUTARTYS)
 * ----------------------------------------------------------------------------
 * Viešų pirkimų sutarčių duomenys per G-Procure serverį (nuo 2026-11-19; serveris/README.md, paslauga
 * „Viešų pirkimų sutarčių duomenys“): Valstybės duomenų agentūros viešųjų pirkimų sutartys, Registrų centro
 * finansinės ataskaitos (tik suskaičiuoti) ir TED sutarčių sudarymo skelbimai. Šaltiniai naršyklės užklausų
 * nepriima (nėra CORS), todėl - per serverį: GET https://api.g-procure.com/api/sutartys/...
 *
 *   pirkejas(kodas, o)            -> { ok, zemelapis, meta }   PP-plan „Sutarčių žemėlapis“
 *   rinka(bvpz, { ted: "lt"|"es" }) -> { ok, lt, ted, klaidos, meta }   PP-ts „Galimi adresatai“ (nuo 2026-11-20: lt ir ted - laikotarpis
 *                                  { nuo, iki }; TED laimėtojo suma - null, kai vertės jam priskirti negalima, beVertes, neImoniu)
 *   pajegumas(bvpz, { apyvarta, patirtis }) -> { ok, pajegumas, meta }   PP-qual „Rinkos pajėgumas“ (tik skaičiai)
 *   sutartis(numeris, { pirkejas }) -> { ok, sutartis, pakeitimai, keliosSutartys, meta }   PP-sutartys (nuo 2026-11-28): sutartis pagal
 *                                  numerį ir to paties pirkimo paskelbti pakeitimai; nerasta - { ok: false, rusis: "nerasta", meta }
 *   sarasas(kodas, o)             -> { ok, sutartys, viso, apribota, meta }   PP-sutartys (nuo 2026-11-28): visos pirkimo vykdytojo paskelbtos
 *                                  rašytinės sutartys (pavadinimas, numeris, kita Šalis, datos, vertė, BVPŽ, paskelbti pakeitimai) - paieškai
 *                                  pagal pavadinimą NARŠYKLĖJE: paieškos žodžiai į serverį nesiunčiami, siunčiamas tik pirkimo vykdytojo kodas
 *   juridinis(kodas, o)           -> { ok, rastas, pavadinimas, forma, statusas: { kodas, lt, en, grupe }, statusoData, registruota, isregistruota,
 *                                  duomenysIki, meta }   (nuo 2026-12-01) juridinio asmens teisinis statusas iš Registrų centro atvirųjų JAR
 *                                  duomenų: grupe - veikia / bankrotas / likvidavimas / reorganizavimas / isregistruotas / kita. Rinkinys vėluoja
 *                                  (duomenysIki - naujausia statuso data jame), todėl sąsaja rodo datą ir nuorodą JAR_PAIESKA dabartinei būklei.
 *                                  Asmens vardu pavadintų įmonių pavadinimas negrąžinamas (pavadinimasPaslepta). Tekstas žmogui - juridinioTekstas().
 *   konkurencija(bvpz, o)         -> { ok, lt, es, operatoriai, klaidos, prefiksas, meta }   (nuo 2026-12-28, shared/konkurencija.js) kiek pasiūlymų
 *                                  gauta panašių pirkimų dalims (TED): daliu, vienas, du, trysPlius, mediana, nulis, beSkaiciaus, elektroniniu;
 *                                  operatoriai - ir kitų perdavimo sistemos operatorių pirkimai su laimėtojais; nepavykusi dalis - null
 *   paieska(sąlygos, o)           -> { ok, viso, apribota, sutartys, suvestine, saltiniai, meta }   (nuo 2027-01-01) visų Lietuvos viešųjų sutarčių
 *                                  paieška serverio bazėje: zodziai, pirkejas, tiekejas (kodai), cpv, nuo, iki, verteNuo, verteIki, zodines, kiek (25 / 500), psl.
 *                                  suvestine - tik pirmam puslapiui. Čia paieškos žodžiai į serverį siunčiami (siunciama("paieska"))
 *   panasios(sąlygos, o)          -> { ok, savos, kitos, savuViso, kituViso, saltiniai, meta } - panašios į perkamą objektą sutartys (shared/panasios-sutartys.js):
 *                                  pavadinimas (būtinas), pirkejas (kodas), cpv, nuo; eilutėje dar panasumas 0-1, savose - pakeitimu
 *   imone(kodas, o)               -> { ok, rasta, paslepta, kodas, pav, tiekejas, pirkejas, saltiniai, meta } - įmonės viešų sutarčių suvestinė
 *   siulymai(tekstas, kas, o)     -> { ok, imones: [{ kodas, pav, n }] } - įmonės pavadinimo siūlymai rašant (kas: tiekejas | pirkejas)
 *   klaida -> { ok: false, rusis }: "neidiegta" (404 - paslauga dar neįdiegta), "parametrai" (400), "uzimta" (429),
 *            "saltinis" (503 - šaltinis neatsakė), "ruosiama" (serveris vis dar ruošia), "rysys", "atsaukta".
 *   Nepavykęs įkėlimas NIEKADA nėra „sutarčių nėra“ - tekstai žmogui: klaida(rusis, kalba).
 *
 * Kas siunčiama: tik pirkimo vykdytojo kodas, BVPŽ kodo pradžia ir ribos eurais (siunciama(ka, kalba)); be slapukų ir
 * nukreipimo informacijos. Nieko nesaugo. Atsakymo tekstai moduliuose - tik per ekranavimą.
 * ==========================================================================*/
(function (global) {
  "use strict";

  var API_BAZE = global.GP_ADRESAI.serveris + "/api/sutartys";
  var LAUKTI_202_MS = 3000, MAX_202 = 4, LAIKAS_MS = 70000;

  var SALTINIAI = {
    vda: { lt: "Valstybės duomenų agentūra, „Viešųjų pirkimų sutartys“ (CVP IS duomenys), licencija CC BY 4.0",
           en: "State Data Agency, “Public procurement contracts” (CVP IS data), licence CC BY 4.0",
           nuoroda: "https://data.gov.lt/" },
    ted: { lt: "TED (Europos Sąjungos leidinių biuras) - skelbimus galima laisvai pakartotinai naudoti",
           en: "TED (Publications Office of the European Union) - notices may be freely reused",
           nuoroda: "https://ted.europa.eu/" },
    jar: { lt: "Registrų centras, juridinių asmenų finansinės ataskaitos, licencija CC BY 4.0 (naudojama tik suskaičiuoti)",
           en: "Centre of Registers, financial statements of legal entities, licence CC BY 4.0 (used only for counting)",
           nuoroda: "https://data.gov.lt/" },
    jarStatusas: { lt: "Registrų centras, Juridinių asmenų registro atvirieji duomenys (teisinis statusas), licencija CC BY 4.0",
           en: "Centre of Registers, Register of Legal Entities open data (legal status), licence CC BY 4.0",
           nuoroda: "https://data.gov.lt/" }
  };
  /* Registrų centro nemokama paieška Juridinių asmenų registre - dabartinei būklei (atvirieji duomenys vėluoja); atveria žmogus */
  var JAR_PAIESKA = "https://www.registrucentras.lt/jar/p/";

  var TEKSTAI = {
    lt: {
      neidiegta: "Viešų sutarčių duomenų paslauga G-Procure serveryje dar neįdiegta - duomenų gauti negalima.",
      parametrai: "Užklausa netinkama - patikrinkite BVPŽ kodą ar ribas.",
      uzimta: "Šiuo metu per daug užklausų - pabandykite po minutės.",
      saltinis: "Viešų sutarčių duomenų šaltinis neatsakė - duomenų būsena nežinoma. Bandykite dar kartą vėliau.",
      ruosiama: "Serveris vis dar renka duomenis - pabandykite po minutės (rezultatas bus paruoštas).",
      rysys: "Nėra ryšio su G-Procure serveriu - duomenų būsena nežinoma. Bandykite dar kartą.",
      atsaukta: "Atšaukta.",
      ruosiamaEiga: "Serveris renka duomenis iš viešų šaltinių (gali užtrukti iki minutės)..."
    },
    en: {
      neidiegta: "The public contract data service is not yet installed on the G-Procure server - data cannot be retrieved.",
      parametrai: "Invalid request - check the CPV code or the thresholds.",
      uzimta: "Too many requests right now - try again in a minute.",
      saltinis: "The public contract data source did not respond - data status unknown. Try again later.",
      ruosiama: "The server is still collecting data - try again in a minute (the result will be ready).",
      rysys: "No connection to the G-Procure server - data status unknown. Try again.",
      atsaukta: "Cancelled.",
      ruosiamaEiga: "The server is collecting data from public sources (may take up to a minute)..."
    }
  };
  function klaida(rusis, kalba) { var T = TEKSTAI[kalba === "en" ? "en" : "lt"]; return T[rusis] || T.rysys; }

  /* Kas siunčiama - tekstas prie mygtuko */
  var SIUNCIA = {
    pirkejas: { lt: "Į G-Procure serverį siunčiamas tik pirkimo vykdytojo kodas; serveris viešų sutarčių duomenis gauna iš Valstybės duomenų agentūros. Nieko neišsaugoma.",
                en: "Only the contracting entity code is sent to the G-Procure server; the server gets public contract data from the State Data Agency. Nothing is stored." },
    rinka: { lt: "Į G-Procure serverį siunčiama tik BVPŽ kodo pradžia; serveris duomenis gauna iš Valstybės duomenų agentūros ir TED. Nieko neišsaugoma.",
             en: "Only the beginning of the CPV code is sent to the G-Procure server; the server gets data from the State Data Agency and TED. Nothing is stored." },
    konkurencija: { lt: "Į G-Procure serverį siunčiama tik BVPŽ kodo pradžia; serveris duomenis gauna iš TED. Nieko neišsaugoma.",
                    en: "Only the beginning of the CPV code is sent to the G-Procure server; the server gets the data from TED. Nothing is stored." },
    sarasas: { lt: "Į G-Procure serverį siunčiamas tik pirkimo vykdytojo kodas - gaunamas jo viešai paskelbtų sutarčių sąrašas (Valstybės duomenų agentūros duomenys). Paieškos žodžiai lieka naršyklėje. Nieko neišsaugoma.",
               en: "Only the contracting entity code is sent to the G-Procure server - the list of its published contracts is returned (State Data Agency data). Search words stay in the browser. Nothing is stored." },
    sutartis: { lt: "Į G-Procure serverį siunčiamas tik sutarties numeris ir pirkimo vykdytojo kodas; serveris viešų sutarčių duomenis gauna iš Valstybės duomenų agentūros. Nieko neišsaugoma.",
                en: "Only the contract number and the contracting entity code are sent to the G-Procure server; the server gets public contract data from the State Data Agency. Nothing is stored." },
    paieska: { lt: "Į G-Procure serverį siunčiamos tik paieškos sąlygos (žodžiai, rašomas įmonės pavadinimas, kodai, datos ir vertės). Atsako pats serveris iš savo viešų sutarčių bazės; paieškos sąlygos neišsaugomos.",
               en: "Only the search terms (words, the company name being typed, codes, dates and values) are sent to the G-Procure server. The server answers from its own database of public contracts; the search terms are not stored." },
    panasios: { lt: "Į G-Procure serverį siunčiama tik pirkimo pavadinimas, BVPŽ kodas ir organizacijos kodas. Atsako pats serveris iš savo viešų sutarčių bazės; užklausa neišsaugoma.",
                en: "Only the procurement title, the CPV code and the organisation code are sent to the G-Procure server. The server answers from its own database of public contracts; the query is not stored." },
    juridinis: { lt: "Į G-Procure serverį siunčiamas tik juridinio asmens kodas; serveris teisinį statusą gauna iš Registrų centro atvirųjų duomenų. Nieko neišsaugoma.",
                 en: "Only the company code is sent to the G-Procure server; the server gets the legal status from the Centre of Registers open data. Nothing is stored." },
    pajegumas: { lt: "Į G-Procure serverį siunčiama tik BVPŽ kodo pradžia ir ribos eurais; serveris grąžina tik skaičius (be įmonių pavadinimų). Nieko neišsaugoma.",
                 en: "Only the beginning of the CPV code and the thresholds in euros are sent to the G-Procure server; the server returns counts only (no company names). Nothing is stored." }
  };
  function siunciama(ka, kalba) { var x = SIUNCIA[ka] || SIUNCIA.rinka; return x[kalba === "en" ? "en" : "lt"]; }
  function saltiniuTekstas(kurie, kalba) {
    var k = kalba === "en" ? "en" : "lt";
    return (k === "en" ? "Sources: " : "Šaltiniai: ") + (kurie || ["vda", "ted"]).map(function (x) { return SALTINIAI[x][k]; }).join("; ") + ".";
  }

  /* BVPŽ kodo pradžia užklausai: „31210000-1“, „31210000“, „3121“ -> „3121“ (galiniai nuliai nuimami, ne trumpiau nei 3 skaitmenys) */
  function cpvPradzia(kodas) {
    var m = /^\s*(\d{3,8})(?:-\d)?\s*$/.exec(String(kodas == null ? "" : kodas));
    if (!m) return null;
    var t = m[1];
    while (t.length > 3 && t.charAt(t.length - 1) === "0") t = t.slice(0, -1);
    return t;
  }
  function atnaujinta(iso, kalba) {
    if (typeof iso !== "string" || !/^\d{4}-\d{2}-\d{2}T/.test(iso)) return "";
    try {
      return new Intl.DateTimeFormat(kalba === "en" ? "en-GB" : "lt-LT", { timeZone: "Europe/Vilnius", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
    } catch (e) { return iso.slice(0, 16).replace("T", " "); }
  }

  function laukti(ms, signal) {
    return new Promise(function (r) {
      var t = setTimeout(r, ms);
      if (signal) signal.addEventListener("abort", function () { clearTimeout(t); r(); });
    });
  }

  // Paslaugos patikra (2026-11-20): prieš pirmą užklausą su duomenimis - GET /busena be jokių duomenų. Kol paslauga serveryje
  // neįdiegta, nginx užklausą su įmonės ar BVPŽ kodu priimtų numatytuoju bloku ir įrašytų į bendrą prieigos žurnalą, o privatumo
  // politika sako, kad šios užklausos į žurnalą neįrašomos. 404 - „neidiegta“ ir duomenys nesiunčiami; kitas atsakymas - paslauga yra
  // (įsimenama šiam puslapiui); ryšio klaida - „rysys“. 404 neįsimenamas - įdiegus kitas paspaudimas veiks.
  var paslaugaYra = false;
  function patikrinkPaslauga(f, o) {
    if (paslaugaYra) return Promise.resolve(null);
    if (o.signal && o.signal.aborted) return Promise.resolve({ ok: false, rusis: "atsaukta" });
    return Promise.resolve().then(function () {
      return f(API_BAZE + "/busena", { method: "GET", credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store", headers: { "Accept": "application/json" }, signal: o.signal });
    }).then(function (r) {
      if (r && r.status === 404) return { ok: false, rusis: "neidiegta" };
      paslaugaYra = true;
      return null;
    }, function () {
      return { ok: false, rusis: o.signal && o.signal.aborted ? "atsaukta" : "rysys" };
    });
  }

  function kviesk(kelias, o, tinka) {
    o = o || {};
    var f = o.fetch || global.fetch;
    if (typeof f !== "function") return Promise.resolve({ ok: false, rusis: "rysys" });
    var bandymas = 0;
    function vienas() {
      if (o.signal && o.signal.aborted) return Promise.resolve({ ok: false, rusis: "atsaukta" });
      var ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
      var laik = ctl ? setTimeout(function () { ctl.abort(); }, o.laikas || LAIKAS_MS) : null;
      if (ctl && o.signal) o.signal.addEventListener("abort", function () { ctl.abort(); });
      var baik = function (x) { if (laik) clearTimeout(laik); return x; };
      return Promise.resolve().then(function () {
        return f(API_BAZE + kelias, { method: "GET", credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store", headers: { "Accept": "application/json" }, signal: ctl ? ctl.signal : undefined });
      }).then(function (r) {
        return r.json().catch(function () { return null; }).then(function (j) {
          if (r.status === 200 && j && typeof j === "object") { var x = tinka(j); if (x) return baik(x); return baik({ ok: false, rusis: "rysys" }); }
          if (r.status === 202) {
            baik(null);
            bandymas++;
            if (bandymas > (o.kartu202 === undefined ? MAX_202 : o.kartu202)) return { ok: false, rusis: "ruosiama" };
            if (o.eiga) try { o.eiga(bandymas); } catch (e) { /* eiga - tik tekstas */ }
            return laukti(o.lauktiMs === undefined ? LAUKTI_202_MS : o.lauktiMs, o.signal).then(vienas);
          }
          if (r.status === 404) return baik({ ok: false, rusis: "neidiegta" });
          if (r.status === 400) return baik({ ok: false, rusis: "parametrai", parametras: j && typeof j.parametras === "string" ? j.parametras.slice(0, 40) : null });
          if (r.status === 429) return baik({ ok: false, rusis: "uzimta" });
          if (r.status >= 500) return baik({ ok: false, rusis: "saltinis" });
          return baik({ ok: false, rusis: "rysys", status: r.status });
        });
      }, function () {
        return baik({ ok: false, rusis: o.signal && o.signal.aborted ? "atsaukta" : "rysys" });
      });
    }
    return patikrinkPaslauga(f, o).then(function (x) { return x || vienas(); });
  }
  function metaIs(j) { var m = j.meta && typeof j.meta === "object" ? j.meta : {}; return { atnaujinta: typeof m.atnaujinta === "string" ? m.atnaujinta : null, pasenusi: m.pasenusi === true, klaida: m.klaida && typeof m.klaida === "object" ? m.klaida : null }; }

  function pirkejas(kodas, o) {
    kodas = String(kodas == null ? "" : kodas).trim();
    if (!/^\d{7,9}$/.test(kodas)) return Promise.resolve({ ok: false, rusis: "parametrai" });
    return kviesk("/pirkejas/" + kodas, o, function (j) {
      var z = j.zemelapis;
      if (!z || typeof z !== "object" || !Array.isArray(z.grupes) || !z.laikotarpis) return null;
      return { ok: true, zemelapis: z, meta: metaIs(j) };
    });
  }
  /* Pirkimo vykdytojo paskelbtų rašytinių sutarčių sąrašas. Serveris jį laiko paruoštą; jei dar renka (202), laukiama ilgiau nei kitų
     užklausų (iki ~2 min.) - o.eiga(bandymas) leidžia parodyti, kad darbas vyksta. */
  function sarasas(kodas, o) {
    kodas = String(kodas == null ? "" : kodas).trim();
    if (!/^\d{7,9}$/.test(kodas)) return Promise.resolve({ ok: false, rusis: "parametrai" });
    var oo = {}; for (var k in (o || {})) if (Object.prototype.hasOwnProperty.call(o, k)) oo[k] = o[k];
    if (oo.kartu202 === undefined) oo.kartu202 = 40;
    return kviesk("/sarasas/" + kodas, oo, function (j) {
      var x = j.sarasas;
      if (!x || typeof x !== "object" || !Array.isArray(x.sutartys)) return null;
      return { ok: true, sutartys: x.sutartys, viso: typeof x.viso === "number" ? x.viso : x.sutartys.length, apribota: x.apribota === true, papildymas: papildymasIs(x), saltiniai: saltiniaiIs(x), meta: metaIs(j) };
    });
  }
  /* Naujausios sutartys, kurių šalių šaltinis dar nenurodė (serveris nuo 2027-01-01 randa jas pagal paskelbusią CVP IS paskyrą).
     Senesnė serverio versija šių laukų nesiunčia - null. */
  function papildymasIs(x) {
    var p = x && x.papildymas && typeof x.papildymas === "object" ? x.papildymas : null;
    function d(v) { return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null; }
    if (x && x.klaidos && typeof x.klaidos === "object" && x.klaidos.papildymas) return { klaida: true, saliuIki: null, iki: null, sutarciu: 0 };
    return p ? { klaida: false, saliuIki: d(p.saliuIki), iki: d(p.iki), sutarciu: typeof p.sutarciu === "number" && p.sutarciu > 0 ? Math.floor(p.sutarciu) : 0 } : null;
  }
  function papildymoTekstas(p) {
    if (!p) return "";
    if (p.klaida) return "Naujausių sutarčių, kurių šalių šaltinis dar nenurodė, gauti nepavyko - čia jų nėra.";
    if (!p.sutarciu || !p.saliuIki) return "";
    return "Dalies naujausių sutarčių (" + p.sutarciu + ") pirkėjo ir tiekėjo vieši šaltiniai dar nenurodo: jos rastos pagal paskelbusią CVP IS paskyrą, " +
      "todėl kai kurių naujausių sutarčių čia gali nebūti.";
  }
  /* Kilmė (nuo 2027-01-01): kada pasikeitė VDA sutarčių ir šalių lentelės, iki kada - VPT duomenys; null - serveris jos nenurodė */
  function saltiniaiIs(x) {
    var s = x && x.saltiniai && typeof x.saltiniai === "object" ? x.saltiniai : null, o = {}, yra = false;
    ["sutartys", "salys", "vpt"].forEach(function (k) { o[k] = s && typeof s[k] === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s[k]) ? s[k] : null; if (o[k]) yra = true; });
    return yra ? o : null;
  }
  function kilmesTekstas(s) {
    if (!s) return "";
    var d = [s.sutartys ? "sutartys - " + s.sutartys : "", s.salys ? "pirkėjai ir tiekėjai - " + s.salys : ""].filter(Boolean).join(", ");
    return "Šaltiniai: " + [d ? "Valstybės duomenų agentūra (atnaujinta: " + d + ")" : "", s.vpt ? "Viešųjų pirkimų tarnybos sutarčių failai (duomenys iki " + s.vpt + ")" : ""].filter(Boolean).join("; ") + ".";
  }
  /* CVP IS viešas sutarčių puslapis žmogui (automatiškai neskaitomas): tiekėjui pasitikrinti */
  var CVPIS_SUTARTYS = "https://eviesiejipirkimai.lt/index.php?option=com_vptpublic&task=sutartys&Itemid=109";
  /* Sutarties numeris užklausai: raidės be diakritikų, skaitmenys ir - / . _ (kaip serveryje); kitoks - null */
  function sutartiesNr(s) { s = String(s == null ? "" : s).trim(); return /^[0-9A-Za-z][0-9A-Za-z\-\/._]{2,59}$/.test(s) ? s : null; }
  function sutartis(numeris, o) {
    o = o || {};
    var n = sutartiesNr(numeris), jar = String(o.pirkejas == null ? "" : o.pirkejas).trim();
    if (!n) return Promise.resolve({ ok: false, rusis: "parametrai" });
    return kviesk("/sutartis?nr=" + encodeURIComponent(n) + (/^\d{7,9}$/.test(jar) ? "&pirkejas=" + jar : ""), o, function (j) {
      if (!("sutartis" in j) || !Array.isArray(j.pakeitimai)) return null;
      if (j.sutartis === null) return { ok: false, rusis: "nerasta", meta: metaIs(j) };
      if (typeof j.sutartis !== "object") return null;
      return { ok: true, sutartis: j.sutartis, pakeitimai: j.pakeitimai, keliosSutartys: j.keliosSutartys === true, meta: metaIs(j) };
    });
  }
  function rinka(bvpz, o) {
    o = o || {};
    var k = cpvPradzia(bvpz);
    if (!k) return Promise.resolve({ ok: false, rusis: "parametrai" });
    return kviesk("/rinka?cpv=" + k + "&ted=" + (o.ted === "es" ? "es" : "lt"), o, function (j) {
      if (!("lt" in j) || !("ted" in j)) return null;
      var lt = j.lt && typeof j.lt === "object" && Array.isArray(j.lt.tiekejai) ? j.lt : null;
      var ted = j.ted && typeof j.ted === "object" && Array.isArray(j.ted.laimetojai) ? j.ted : null;
      return { ok: true, lt: lt, ted: ted, klaidos: j.klaidos && typeof j.klaidos === "object" ? j.klaidos : {}, meta: metaIs(j), prefiksas: k };
    });
  }
  /* Konkurencija: atsakymas - nepatikimi duomenys, todėl tik žinomi laukai, sveikieji skaičiai ir ilgio ribos */
  function sveikas(x) { return typeof x === "number" && isFinite(x) && x >= 0 && x < 1e6 ? Math.floor(x) : 0; }
  function konkSuvestine(x) {
    if (!x || typeof x !== "object" || typeof x.daliu !== "number") return null;
    var s = { apribota: x.apribota === true, mediana: typeof x.mediana === "number" && x.mediana >= 0 && x.mediana < 1e4 ? x.mediana : null, laikotarpis: null };
    ["skelbimu", "viso", "beSkaiciaus", "elektroniniu", "daliu", "nulis", "vienas", "du", "trysPlius"].forEach(function (k) { s[k] = sveikas(x[k]); });
    if (s.mediana === null || s.vienas + s.du + s.trysPlius !== s.daliu) s.daliu = s.vienas = s.du = s.trysPlius = 0;   // nenuoseklūs skaičiai nerodomi
    var l = x.laikotarpis || {};
    if (dataIs(l.nuo) && dataIs(l.iki)) s.laikotarpis = { nuo: l.nuo, iki: l.iki };
    return s;
  }
  function salisIs(x) { return typeof x === "string" && /^[A-Z]{3}$/.test(x) ? x : null; }
  function konkOperatoriai(x) {
    var s = konkSuvestine(x);
    if (!s || !Array.isArray(x.pirkimai)) return null;
    s.daugiau = sveikas(x.daugiau);
    s.operatoriai = (Array.isArray(x.operatoriai) ? x.operatoriai : []).slice(0, 40).map(function (y) { return { pav: tekstasIs(y && y.pav, 80), kiekis: sveikas(y && y.kiekis) }; }).filter(function (y) { return y.pav && y.kiekis; });
    s.pirkimai = x.pirkimai.slice(0, 200).filter(function (y) { return y && typeof y.nr === "string" && /^\d{1,8}-\d{4}$/.test(y.nr) && tekstasIs(y.operatorius, 80); }).map(function (y) {
      return { nr: y.nr, data: dataIs(y.data) || "", salis: salisIs(y.salis) || "", operatorius: tekstasIs(y.operatorius, 80), pav: tekstasIs(y.pav, 200), paslepta: sveikas(y.paslepta),
        dalys: (Array.isArray(y.dalys) ? y.dalys : []).slice(0, 60).filter(function (n) { return typeof n === "number" && n >= 0 && n < 1e4; }),
        laimetojai: (Array.isArray(y.laimetojai) ? y.laimetojai : []).slice(0, 30).map(function (w) { return { pav: tekstasIs(w && w.pav, 200), salis: salisIs(w && w.salis) }; }).filter(function (w) { return w.pav; }) };
    });
    return s;
  }
  function konkurencija(bvpz, o) {
    var k = cpvPradzia(bvpz);
    if (!k) return Promise.resolve({ ok: false, rusis: "parametrai" });
    return kviesk("/konkurencija?cpv=" + k, o, function (j) {
      if (!("lt" in j) || !("es" in j) || !("operatoriai" in j)) return null;
      return { ok: true, lt: konkSuvestine(j.lt), es: konkSuvestine(j.es), operatoriai: konkOperatoriai(j.operatoriai),
        klaidos: j.klaidos && typeof j.klaidos === "object" ? j.klaidos : {}, meta: metaIs(j), prefiksas: k };
    });
  }
  function pajegumas(bvpz, o) {
    o = o || {};
    var k = cpvPradzia(bvpz);
    var sk = function (v) { var n = typeof v === "number" ? v : NaN; return isFinite(n) && n > 0 && n < 1e11 ? String(Math.round(n * 100) / 100) : null; };
    var ap = sk(o.apyvarta), pt = sk(o.patirtis);
    if (!k || (!ap && !pt)) return Promise.resolve({ ok: false, rusis: "parametrai" });
    return kviesk("/pajegumas?cpv=" + k + (ap ? "&apyvarta=" + ap : "") + (pt ? "&patirtis=" + pt : ""), o, function (j) {
      var p = j.pajegumas;
      if (!p || typeof p !== "object" || typeof p.visi !== "number") return null;
      return { ok: true, pajegumas: p, meta: metaIs(j), prefiksas: k };
    });
  }

  /* Juridinio asmens teisinis statusas. Atsakymas - nepatikimi duomenys: tik žinomi laukai, tipai ir ilgio ribos. */
  var GRUPES = ["veikia", "bankrotas", "likvidavimas", "reorganizavimas", "isregistruotas", "kita"];
  function tekstasIs(x, max) { return typeof x === "string" && x.trim() ? x.trim().slice(0, max) : null; }
  function dataIs(x) { return typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x) ? x : null; }
  function juridinis(kodas, o) {
    kodas = String(kodas == null ? "" : kodas).replace(/\s+/g, "");
    if (!/^\d{7,9}$/.test(kodas)) return Promise.resolve({ ok: false, rusis: "parametrai" });
    return kviesk("/juridinis/" + kodas, o, function (j) {
      var x = j.juridinis;
      if (!x || typeof x !== "object" || typeof x.rastas !== "boolean") return null;
      var di = dataIs(j.duomenysIki);
      if (!x.rastas) return { ok: true, rastas: false, duomenysIki: di, meta: metaIs(j) };
      var s = x.statusas && typeof x.statusas === "object" ? x.statusas : {};
      var f = x.forma && typeof x.forma === "object" ? x.forma : null;
      return { ok: true, rastas: true, pavadinimas: tekstasIs(x.pavadinimas, 200), pavadinimasPaslepta: x.pavadinimasPaslepta === true,
        forma: f ? { lt: tekstasIs(f.lt, 120), en: tekstasIs(f.en, 120) } : null,
        statusas: { kodas: typeof s.kodas === "number" && s.kodas >= 0 && s.kodas < 1000 ? s.kodas : null, lt: tekstasIs(s.lt, 120), en: tekstasIs(s.en, 120),
                    grupe: GRUPES.indexOf(s.grupe) >= 0 ? s.grupe : "kita" },
        statusoData: dataIs(x.statusoData), registruota: dataIs(x.registruota), isregistruota: dataIs(x.isregistruota), duomenysIki: di, meta: metaIs(j) };
    });
  }
  /* Statusas žmogui: „Veikia (teisinis statusas neįregistruotas)“, „Bankrutuojantis nuo 2026-09-15“, „Išregistruotas 2025-03-01“ */
  function juridinioTekstas(r, kalba) {
    var en = kalba === "en";
    if (!r || !r.ok) return "";
    if (!r.rastas) return en ? "Not found in the register open data" : "Registro atviruose duomenyse nerasta";
    var s = r.statusas || {};
    if (s.grupe === "veikia") return en ? "Active (no legal proceedings registered)" : "Veikia (teisinis statusas neįregistruotas)";
    if (s.grupe === "isregistruotas") return (en ? "Removed from the register" : "Išregistruotas") + (r.isregistruota ? " " + r.isregistruota : "");
    var pav = (en ? s.en : s.lt) || s.lt;
    if (!pav) return en ? "Status unknown" : "Statusas nežinomas";
    return pav + (r.statusoData ? (en ? " since " : " nuo ") + r.statusoData : "");
  }
  /* Šaltinis ir šviežumas: „Registrų centro atvirieji duomenys (būklė 2026-10-02)“ */
  function juridinioSaltinis(r, kalba) {
    var en = kalba === "en", d = r && r.duomenysIki;
    return en ? "Centre of Registers open data" + (d ? " (as of " + d + ")" : " (date unknown)") : "Registrų centro atvirieji duomenys" + (d ? " (būklė " + d + ")" : " (būklės data nežinoma)");
  }

  /* PVM viešose sutarčių vertėse (2026-12-10, perkelta iš PP-sutartys/pakeitimai.js - naudotojo „Vertės pagrindimo likučiai“: kad PP-plan ir kiti
     įrankiai skaitytų tą pačią vertę vienodai). Viešuose duomenyse vertės dažniausiai skelbiamos su PVM (LITGRID AB 2 739 sutartyse su centais
     98 % verčių atėmus 21 % PVM duoda kainą centais, kai atsitiktinėms būtų ~83 %). Tarifas - GP_MONEY.pvmTarifas(); jo nėra - null / false.
     tiketinaSuPvm(v): atėmus PVM gaunama apvalesnė suma (daugiau nulių gale) nei paskelbta.
     kainaIsViesos(v) -> { verte (be PVM), kaip: su | su-tiketina | be | be-negali | be-apvali } arba null: laikoma, kad su PVM, išskyrus kai suma
     negali būti su PVM (atėmus PVM nesigauna centai) arba ji apvali, o atėmus PVM - ne (pvz., 15 000 Eur - tikėtina, be PVM). Tai prielaida,
     kurią žmogus patvirtina ar pakeičia - moduliai ją rodo su paaiškinimu, ne kaip faktą. */
  function tarifas() { var M = global.GP_MONEY; return M && M.pvmTarifas ? M.pvmTarifas() : null; }
  function c2(n) { var r = +(Math.round(+(Math.abs(n) + "e2")) + "e-2"); if (!isFinite(r)) r = Math.round(Math.abs(n) * 100) / 100; return n < 0 ? -r : r; }
  function teigiama(v) { return typeof v === "number" && isFinite(v) && v > 0 ? v : null; }
  function tiketinaSuPvm(v) {
    var t = tarifas();
    if (teigiama(v) == null || t == null) return false;
    var be = v / (1 + t), sv = Math.round(be);
    if (Math.abs(be - sv) > 0.005 || !sv) return false;
    function nuliai(n) { var k = 0; n = Math.round(n * 100); while (n && n % 10 === 0) { n /= 10; k++; } return k; }
    return nuliai(sv) > nuliai(v);
  }
  function kainaIsViesos(v) {
    v = teigiama(v); var t = tarifas();
    if (v == null || t == null) return null;
    var be = v / (1 + t), cent = Math.abs(be * 100 - Math.round(be * 100)), sveika = Math.abs(v - Math.round(v)) < 0.005;
    if (tiketinaSuPvm(v)) return { verte: c2(be), kaip: "su-tiketina" };
    if (cent > 0.4135) return { verte: c2(v), kaip: "be-negali" };   /* su PVM suapvalinus iki cento paklaida ne didesnė kaip 0,5 / 1,21 = 0,413 cento */
    if (sveika && Math.abs(be - Math.round(be)) > 0.005) return { verte: c2(v), kaip: "be-apvali" };
    return { verte: c2(be), kaip: "su" };
  }

  /* ---------- visų Lietuvos viešųjų sutarčių bazė (2027-01-01) ----------
     Atsakymas - nepatikimi duomenys: tik žinomi laukai, tipai ir ilgio ribos; rodant - dar ir ekranuojama. */
  function kodasIs(x) { return typeof x === "string" && /^\d{7,9}$/.test(x) ? x : null; }
  function sumaIs(x) { return typeof x === "number" && isFinite(x) && x >= 0 ? x : null; }
  function kiekIs(x) { return typeof x === "number" && isFinite(x) && x >= 0 ? Math.floor(x) : 0; }
  function sarIs(x, max, f) { return (Array.isArray(x) ? x : []).slice(0, max).filter(function (y) { return y && typeof y === "object"; }).map(f); }
  function salisImone(y) { var k = kodasIs(y.kodas), p = tekstasIs(y.pav, 300); return k ? { kodas: k, pav: p || k } : { paslepta: y.priezastis === "asmens-vardu" || y.priezastis === "fizinis" ? y.priezastis : "nezinomas" }; }
  function suSumomis(y) { var o = salisImone(y); o.n = kiekIs(y.n); o.suma = sumaIs(y.suma) || 0; o.paskutine = dataIs(y.paskutine); return o; }
  function sutEilute(y) {
    return { id: typeof y.id === "string" && /^\d{1,18}$/.test(y.id) ? y.id : "", nr: tekstasIs(y.nr, 200), pirkimoNr: tekstasIs(y.pirkimoNr, 60), pav: tekstasIs(y.pav, 1000) || "", verte: sumaIs(y.verte), sudaryta: dataIs(y.sudaryta), galioja: dataIs(y.galioja),
      cpv: (Array.isArray(y.cpv) ? y.cpv : []).filter(function (c) { return typeof c === "string" && /^\d{8}$/.test(c); }).slice(0, 5), pirkejas: y.pirkejas && typeof y.pirkejas === "object" && kodasIs(y.pirkejas.kodas) ? salisImone(y.pirkejas) : null,
      tiekejai: sarIs(y.tiekejai, 60, salisImone), zodine: y.zodine === true, pagalPaskyra: y.pirkejasPagalPaskyra === true, abejotina: y.abejotinaVerte === true };
  }
  function metaiIs(x) { return sarIs(x, 60, function (y) { return { metai: kiekIs(y.metai), n: kiekIs(y.n), suma: sumaIs(y.suma) || 0 }; }).filter(function (y) { return y.metai > 1990 && y.metai < 2100; }); }
  function paieskosKelias(p) {
    var d = [];
    function dek(k, v) { if (v !== undefined && v !== null && v !== "" && v !== false) d.push(k + "=" + encodeURIComponent(v === true ? "1" : String(v))); }
    p = p || {};
    dek("q", String(p.zodziai == null ? "" : p.zodziai).replace(/\s+/g, " ").trim());
    ["pirkejas", "tiekejas", "cpv", "nuo", "iki", "verteNuo", "verteIki", "zodines", "kiek"].forEach(function (k) { dek(k, p[k]); });
    if (p.psl) dek("psl", p.psl);
    return "/paieska?" + d.join("&");
  }
  function paieska(p, o) {
    return kviesk(paieskosKelias(p), o, function (j) {
      var x = j.paieska, s;
      if (!x || typeof x !== "object" || typeof x.viso !== "number" || !Array.isArray(x.sutartys)) return null;
      s = x.suvestine && typeof x.suvestine === "object" ? x.suvestine : null;
      return { ok: true, viso: kiekIs(x.viso), apribota: x.apribota === true, sutartys: sarIs(x.sutartys, 500, sutEilute), saltiniai: saltiniaiIs(j), meta: metaIs(j),
        suvestine: s ? { suma: sumaIs(s.suma) || 0, suVerte: kiekIs(s.suVerte), mediana: sumaIs(s.mediana), q1: sumaIs(s.q1), q3: sumaIs(s.q3), nuo: dataIs(s.nuo), iki: dataIs(s.iki), pirkeju: kiekIs(s.pirkeju), tiekeju: kiekIs(s.tiekeju),
          beTiekejo: kiekIs(s.beTiekejo), abejotinuVerciu: kiekIs(s.abejotinuVerciu), tiekejai: sarIs(s.tiekejai, 10, suSumomis), pirkejai: sarIs(s.pirkejai, 10, suSumomis), metai: metaiIs(s.metai) } : null };
    });
  }
  /* Panašios sutartys: pavadinimas trumpinamas ties žodžiu (serverio riba - 300 ženklų) */
  function panasios(p, o) {
    p = p || {};
    var t = String(p.pavadinimas == null ? "" : p.pavadinimas).replace(/\s+/g, " ").trim(), d;
    if (t.length > 300) t = t.slice(0, 300).replace(/\s\S*$/, "");
    if (t.length < 3) return Promise.resolve({ ok: false, rusis: "parametrai" });
    d = ["q=" + encodeURIComponent(t)];
    if (kodasIs(p.pirkejas)) d.push("pirkejas=" + p.pirkejas);
    var c = /\d{3,8}/.exec(String(p.cpv || "")); if (c) d.push("cpv=" + c[0]);
    if (dataIs(p.nuo)) d.push("nuo=" + p.nuo);
    function eil(y) { var x = sutEilute(y); x.panasumas = typeof y.panasumas === "number" && y.panasumas >= 0 && y.panasumas <= 1 ? y.panasumas : 0; x.pakeitimu = kiekIs(y.pakeitimu); return x; }
    return kviesk("/panasios?" + d.join("&"), o, function (j) {
      var x = j.panasios;
      if (!x || typeof x !== "object" || !Array.isArray(x.savos) || !Array.isArray(x.kitos)) return null;
      return { ok: true, savos: sarIs(x.savos, 30, eil), kitos: sarIs(x.kitos, 30, eil), savuViso: kiekIs(x.savuViso), kituViso: kiekIs(x.kituViso), saltiniai: saltiniaiIs(j), meta: metaIs(j) };
    });
  }
  function imone(kodas, o) {
    kodas = String(kodas == null ? "" : kodas).replace(/\s+/g, "");
    if (!kodasIs(kodas)) return Promise.resolve({ ok: false, rusis: "parametrai" });
    return kviesk("/imone/" + kodas, o, function (j) {
      var x = j.imone;
      if (!x || typeof x !== "object" || typeof x.rasta !== "boolean") return null;
      function dalis(y, kiti) {
        if (!y || typeof y !== "object") return null;
        return { n: kiekIs(y.n), suma: sumaIs(y.suma) || 0, metai: metaiIs(y.metai), kiti: sarIs(y[kiti], 15, suSumomis), kituViso: kiekIs(y[kiti === "pirkejai" ? "pirkeju" : "tiekeju"]), suPartneriais: kiekIs(y.suPartneriais),
          didziausioDalis: typeof y.didziausioDalis === "number" && y.didziausioDalis > 0 && y.didziausioDalis <= 1 ? y.didziausioDalis : null,
          grupes: sarIs(y.grupes, 10, function (g) { return { grupe: typeof g.grupe === "string" && /^\d{3}$/.test(g.grupe) ? g.grupe : null, n: kiekIs(g.n), suma: sumaIs(g.suma) || 0 }; }).filter(function (g) { return g.grupe; }),
          paskutines: sarIs(y.paskutines, 10, sutEilute) };
      }
      return { ok: true, rasta: x.rasta, paslepta: x.paslepta === true, kodas: kodas, pav: tekstasIs(x.pav, 300), tiekejas: dalis(x.tiekejas, "pirkejai"), pirkejas: dalis(x.pirkejas, "tiekejai"), saltiniai: saltiniaiIs(j), meta: metaIs(j) };
    });
  }
  function siulymai(tekstas, kas, o) {
    var t = String(tekstas == null ? "" : tekstas).replace(/\s+/g, " ").trim().slice(0, 120);
    if (t.length < 2) return Promise.resolve({ ok: true, imones: [] });
    return kviesk("/siulymai?q=" + encodeURIComponent(t) + "&kas=" + (kas === "pirkejas" ? "pirkejas" : "tiekejas"), o, function (j) {
      var x = j.siulymai;
      if (!x || !Array.isArray(x.imones)) return null;
      return { ok: true, imones: sarIs(x.imones, 10, function (y) { return { kodas: kodasIs(y.kodas), pav: tekstasIs(y.pav, 300), n: kiekIs(y.n) }; }).filter(function (y) { return y.kodas && y.pav; }) };
    });
  }

  global.GP_VIESOS_SUTARTYS = {
    imonesNuoroda: function (kodas) { return kodasIs(String(kodas || "")) ? "../PP-viesos-sutartys/index.html#imone=" + kodas : null; },   // iš įrankių aplankų
    paieska: paieska, panasios: panasios, imone: imone, siulymai: siulymai, paieskosKelias: paieskosKelias,
    tiketinaSuPvm: tiketinaSuPvm, kainaIsViesos: kainaIsViesos,
    API_BAZE: API_BAZE, SALTINIAI: SALTINIAI, TEKSTAI: TEKSTAI,
    pirkejas: pirkejas, rinka: rinka, konkurencija: konkurencija, pajegumas: pajegumas, sutartis: sutartis, sarasas: sarasas, papildymasIs: papildymasIs, papildymoTekstas: papildymoTekstas, saltiniaiIs: saltiniaiIs, kilmesTekstas: kilmesTekstas, CVPIS_SUTARTYS: CVPIS_SUTARTYS, sutartiesNr: sutartiesNr,
    juridinis: juridinis, juridinioTekstas: juridinioTekstas, juridinioSaltinis: juridinioSaltinis, JAR_PAIESKA: JAR_PAIESKA, GRUPES: GRUPES,
    cpvPradzia: cpvPradzia, klaida: klaida, siunciama: siunciama, saltiniuTekstas: saltiniuTekstas, atnaujinta: atnaujinta
  };
})(typeof window !== "undefined" ? window : this);
