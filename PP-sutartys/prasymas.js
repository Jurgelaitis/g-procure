/* ==========================================================================
 * PP-sutartys/prasymas.js - tiekėjo prašymo pakeisti kainą patikra (GP_PRASYMAS)
 *
 * 2026-12-04, naudotojo sprendimas „Darome abu“ (VP PRO siūlymas „Tiekėjo prašymo patikra“). Tiekėjas rašo, kad kažkas pabrango.
 * Žmogus įrašo, kas pabrango, kokią Sutarties kainos dalį tai sudaro ir kiek pabrango; įrankis apskaičiuoja poveikį visai Sutarčiai,
 * palygina su viešu kainų indeksu, parodo trūkstamus įrodymus ir parengia atsakymo tiekėjui projektą. Ar prašymas pagrįstas, sprendžia žmogus.
 * Jei Sutartyje yra kainos peržiūros sąlyga, kaina perskaičiuojama pagal ją (pakeitimas „Kainos perskaičiavimas pagal indeksą“).
 * Be DI ir be serverio. Indekso reikšmės - iš Oficialiosios statistikos portalo (GP_OSP_INDEKSAI), kaip kainos perskaičiavime.
 * Įrašas saugomas su Sutartimi (S.prasymas); pats tiekėjo raštas niekur nekeliamas.
 *
 *   forma(p)            saugykloje laikomas įrašas (nepatikimas) -> švarus arba null
 *   skaiciuok(p, S)     -> { eilutes: [{ i, kas, dalis, pabrango, poveikis }], dalisViso, proc, baze, bazeKilme, eur, indeksas }
 *   patikra(p, S)       -> [{ lygis: klaida | tikrinti | info | ok, tekstas, laukas }] (kaip kitų pakeitimų patikros)
 *   salyga(S)           Sutarties formos kainos peržiūros sąlyga: { yra, punktas, indeksai, slenkstis, minMen, taikymas } arba { yra: false }
 *   atsakymas(p, S)     atsakymo tiekėjui projektas (GP_PAKEITIMU_DOK blokai)
 * ========================================================================== */
;(function (global) {
  "use strict";
  var G = global.GP_PAKEITIMAI;
  if (!G || global.GP_PRASYMAS) return;

  var RIBOS = { eiluciu: 6 };
  /* Įrodymai, kurių prašoma iš tiekėjo. lt - kaip rašoma atsakyme (ko prašome pateikti). */
  var IRODYMAI = [
    { k: "saskaitos", pav: "Sąskaitos ar kainoraščiai, rodantys kainą prieš pabrangimą ir po jo", lt: "sąskaitas ar kainoraščius, rodančius kainą prieš pabrangimą ir po jo" },
    { k: "dalis", pav: "Skaičiavimas, kokią Sutarties kainos dalį sudaro tai, kas pabrango (pvz., iš pasiūlymo sąmatos)", lt: "skaičiavimą, kokią Sutarties kainos dalį sudaro tai, kas pabrango (pvz., iš pasiūlymo sąmatos)" },
    { k: "kada", pav: "Įrodymas, kad pabrango po pasiūlymo pateikimo", lt: "įrodymus, kad kainos padidėjo po pasiūlymo pateikimo" }
  ];
  var SPRENDIMAI = [["", "- pasirinkite -"], ["papildyti", "Prašyti trūkstamų įrodymų"], ["perskaiciuoti", "Kainą perskaičiuoti pagal Sutarties kainos peržiūros sąlygą"],
    ["atmesti", "Prašymo netenkinti"]];

  function txt(v, n) { return String(v == null ? "" : v).replace(/[\u2013\u2014]/g, "-").replace(/[\s ]+/g, " ").trim().slice(0, n); }
  function sk(v, max) { return typeof v === "number" && isFinite(v) && v >= 0 && v <= max ? Math.round(v * 10000) / 10000 : null; }
  function men(v) { var I = global.GP_OSP_INDEKSAI, m = I ? I.menuo(v) : null; return m || ""; }
  function katalogas(id) { var I = global.GP_OSP_INDEKSAI; return id && I && Object.prototype.hasOwnProperty.call(I.KATALOGAS, id) ? I.KATALOGAS[id] : null; }

  /* ---------- saugykla ---------- */
  function eilute(e) {
    e = e && typeof e === "object" ? e : {};
    return { kas: txt(e.kas, 200), dalis: sk(e.dalis, 100), pabrango: sk(e.pabrango, 1000) };
  }
  function forma(p) {
    if (!p || typeof p !== "object") return null;
    var ir = p.irodymai && typeof p.irodymai === "object" ? p.irodymai : {}, o = {
      gauta: G.dataISO(p.gauta), nr: txt(p.nr, 60),
      eilutes: (Array.isArray(p.eilutes) ? p.eilutes : []).slice(0, RIBOS.eiluciu).map(eilute),
      prasoma: sk(p.prasoma, 1e11), likutis: sk(p.likutis, 1e11),
      indeksas: katalogas(p.indeksas) ? p.indeksas : "", nuo: men(p.nuo), iki: men(p.iki),
      indNuo: sk(p.indNuo, 1e6), indIki: sk(p.indIki, 1e6), indS: p.indS === "osp" ? "osp" : "", indGauta: G.dataISO(p.indGauta),
      irodymai: {}, priimta: p.priimta === true, saskaita: p.saskaita === true,
      sprendimas: SPRENDIMAI.some(function (x) { return x[0] && x[0] === p.sprendimas; }) ? p.sprendimas : "",
      punktas: txt(p.punktas, 60), motyvai: String(p.motyvai == null ? "" : p.motyvai).replace(/[\u2013\u2014]/g, "-").slice(0, 2000).trim(), terminas: G.dataISO(p.terminas)
    };
    IRODYMAI.forEach(function (x) { o.irodymai[x.k] = ir[x.k] === true; });
    if (!o.eilutes.length) o.eilutes.push(eilute({}));
    return o;
  }
  function naujas() { return forma({}); }
  function pradeta(p) {
    if (!p) return false;
    return !!(p.gauta || p.nr || p.prasoma != null || p.likutis != null || p.indeksas || p.sprendimas || p.priimta || p.saskaita ||
      p.eilutes.some(function (e) { return e.kas || e.dalis != null || e.pabrango != null; }) || IRODYMAI.some(function (x) { return p.irodymai[x.k]; }));
  }

  /* ---------- Sutarties kainos peržiūros sąlyga pagal formą ---------- */
  function salyga(S) {
    var f = S && S.sutartis && S.sutartis.forma, t = f && G.IND[f];
    if (!t || f === "KITA" || t.slenkstis == null) return { yra: false };
    var I = global.GP_OSP_INDEKSAI, ind = [];
    t.eilutes.forEach(function (e) { var k = e[0] && I && I.KATALOGAS[e[0]]; if (k && ind.indexOf(k.pav) < 0) ind.push(k.pav); });
    return { yra: true, forma: f, punktas: t.punktas ? t.dok + " " + t.punktas + " punktas" : "", indeksai: ind, pirmas: t.eilutes[0] && t.eilutes[0][0] || "",
      slenkstis: t.slenkstis, grieztas: t.grieztas, minMen: t.minMen, taikymas: t.taikymas || "" };
  }

  /* ---------- skaičiavimas ---------- */
  function skaiciuok(p, S) {
    p = forma(p) || naujas();
    var E = [], dv = 0, pv = 0, pilnos = 0;
    p.eilutes.forEach(function (e, i) {
      if (e.dalis == null || e.pabrango == null) { E.push({ i: i, kas: e.kas, dalis: e.dalis, pabrango: e.pabrango, poveikis: null }); return; }
      var pov = e.dalis * e.pabrango / 100;
      E.push({ i: i, kas: e.kas, dalis: e.dalis, pabrango: e.pabrango, poveikis: pov });
      dv += e.dalis; pv += pov; pilnos++;
    });
    var dab = S ? G.dabartine(S) : null, baze = p.likutis != null ? p.likutis : dab;
    var proc = pilnos ? Math.round(pv * 10000) / 10000 : null;
    var ind = null;
    if (p.indeksas && p.indNuo && p.indIki != null) ind = { id: p.indeksas, pav: katalogas(p.indeksas).pav, nuo: p.nuo, iki: p.iki, pokytis: Math.round((p.indIki / p.indNuo - 1) * 1000000) / 10000 };
    return { eilutes: E, dalisViso: Math.round(dv * 10000) / 10000, proc: proc, baze: baze, bazeKilme: p.likutis != null ? "likutis" : dab != null ? "kaina" : "",
      eur: proc != null && baze != null ? G.r2(baze * proc / 100) : null, indeksas: ind };
  }

  /* ---------- patikra ---------- */
  function P(lygis, tekstas, laukas) { return { lygis: lygis, tekstas: tekstas, laukas: laukas || "" }; }
  function L(k) { return "pr." + k; }
  function obj(S) { var o = G.objektas(S.sutartis); return o === "prekes" ? "Prekės" : o === "paslaugos" ? "Paslaugos" : "Darbai"; }
  function patikra(p, S) {
    p = forma(p) || naujas();
    var out = [], R = skaiciuok(p, S), sal = salyga(S);
    if (!pradeta(p)) return out;
    G.nustatykRezima(S);

    // Sutartis jau įvykdyta: darbai (prekės, paslaugos) priimti ir išrašyta galutinė sąskaita
    if (p.priimta || p.saskaita) {
      var ivykd = p.priimta && p.saskaita;
      out.push(P(ivykd ? "klaida" : "tikrinti", (ivykd ? obj(S) + " galutinai priimti ir išrašyta galutinė sąskaita - Sutartis įvykdyta. "
        : p.priimta ? obj(S) + " galutinai priimti. " : "Išrašyta galutinė sąskaita. ") +
        (sal.taikymas ? "Pagal Sutarties formą perskaičiuojama tik neįvykdyta dalis: „" + sal.taikymas + "“" : "Patikrinkite Sutartyje, ar kaina gali būti keičiama jau priimtai daliai.") +
        (ivykd && sal.taikymas ? " Perskaičiuoti nebėra ko." : ""), L(p.priimta ? "priimta" : "saskaita")));
    }

    // Kainos peržiūros sąlyga
    if (sal.yra) out.push(P("info", "Sutartyje yra kainos peržiūros sąlyga" + (sal.punktas ? " (" + sal.punktas + ")" : "") + ": kaina perskaičiuojama pagal Sutartyje nurodytus kainų indeksus, kai pokytis " +
      (sal.grieztas ? "didesnis už " : "ne mažesnis kaip ") + G.proc(sal.slenkstis, 0) + " %" + (sal.minMen ? ", ne dažniau kaip kartą per " + sal.minMen + " mėn." : ".") + " Tiekėjo skaičiavimas šios tvarkos nepakeičia. Kainą perskaičiuokite pakeitimu „" + G.TIPAI.ind.pav + "“ (žemiau)."));
    else out.push(P("tikrinti", "Patikrinkite, ar Sutartyje yra kainos peržiūros sąlyga. Jei yra, kaina perskaičiuojama pagal ją. Jei nėra, kainą keisti galima tik įstatyme nustatytais pagrindais, pvz., dėl aplinkybių, kurių nebuvo galima numatyti (" +
      G.cit("keitimas_nenumatytos") + "). Pasirinkite pakeitimą žemiau - įrankis patikrins pagrindą."));

    // Kas pabrango
    var pilnu = R.eilutes.filter(function (e) { return e.poveikis != null; });
    R.eilutes.forEach(function (e) {
      var nr = p.eilutes.length > 1 ? (e.i + 1) + " eilutė: " : "";
      if (!e.kas && (e.dalis != null || e.pabrango != null)) out.push(P("tikrinti", nr + "įrašykite, kas pabrango.", L("e." + e.i + ".kas")));
      if (e.kas && e.dalis == null) out.push(P("tikrinti", nr + "įrašykite, kokią Sutarties kainos dalį sudaro " + e.kas + ".", L("e." + e.i + ".dalis")));
      if (e.kas && e.pabrango == null) out.push(P("tikrinti", nr + "įrašykite, kiek procentų pabrango " + e.kas + ".", L("e." + e.i + ".pabrango")));
    });
    if (!pilnu.length && !p.eilutes.some(function (e) { return e.kas; })) out.push(P("tikrinti", "Įrašykite, kas pabrango, kokią Sutarties kainos dalį tai sudaro ir kiek procentų pabrango.", L("e.0.kas")));
    if (R.dalisViso > 100) out.push(P("klaida", "Įrašytos dalys kartu sudaro " + G.proc(R.dalisViso) + " % Sutarties kainos - daugiau nei visa kaina.", L("e.0.dalis")));

    // Poveikis visai Sutarčiai
    if (R.proc != null) {
      out.push(P("ok", "Poveikis visai Sutarčiai: +" + G.proc(R.proc) + " %" + (R.eur != null ? " (" + G.eur(R.eur) + " Eur be PVM nuo " + G.eur(R.baze) + " Eur" +
        (R.bazeKilme === "likutis" ? " neįvykdytos dalies)." : " Sutarties kainos).") : ".")));
      if (R.bazeKilme === "kaina") out.push(P("info", "Skaičiuota nuo visos Sutarties kainos. Jei dalis Sutarties jau įvykdyta, įrašykite neįvykdytos dalies vertę - kaina keičiama tik jai.", L("likutis")));
      if (R.bazeKilme === "") out.push(P("tikrinti", "Įrašykite Sutarties kainą 1 žingsnyje arba neįvykdytos dalies vertę - tada bus apskaičiuota suma eurais.", L("likutis")));
    }
    var dab = G.dabartine(S);
    if (p.likutis != null && dab != null && p.likutis > dab + 0.005) out.push(P("klaida", "Neįvykdytos dalies vertė (" + G.eur(p.likutis) + " Eur) didesnė už Sutarties kainą (" + G.eur(dab) + " Eur).", L("likutis")));
    if (p.prasoma != null && R.eur != null && p.prasoma > R.eur + 0.005)
      out.push(P("tikrinti", "Tiekėjas prašo " + G.eur(p.prasoma) + " Eur - " + G.eur(G.r2(p.prasoma - R.eur)) + " Eur daugiau, nei apskaičiuota pagal jo nurodytas dalis ir pabrangimą (" + G.eur(R.eur) + " Eur). Paprašykite paaiškinti skirtumą.", L("prasoma")));

    // Viešas indeksas
    if (p.indeksas) {
      if (!p.nuo || !p.iki) out.push(P("tikrinti", "Pasirinkite laikotarpį, už kurį lyginti indeksą: nuo pasiūlymo pateikimo mėnesio iki naujausio paskelbto.", L(!p.nuo ? "nuo" : "iki")));
      else if (p.nuo > p.iki) out.push(P("klaida", "Laikotarpio pradžia vėlesnė už pabaigą.", L("nuo")));
      else if (!R.indeksas) out.push(P("tikrinti", "Gaukite indekso reikšmes arba įrašykite jas ranka.", L("indNuo")));
      else {
        var I = global.GP_OSP_INDEKSAI, laik = "nuo " + (I ? I.menuoZodziais(p.nuo) + " iki " + I.menuoZodziais(p.iki) : p.nuo + " iki " + p.iki);
        var daugiau = pilnu.filter(function (e) { return e.pabrango > R.indeksas.pokytis + 0.005; });
        out.push(P(daugiau.length ? "tikrinti" : "info", R.indeksas.pav + " (" + laik + ") pakito " + (R.indeksas.pokytis > 0 ? "+" : "") + G.proc(R.indeksas.pokytis) + " %." +
          (daugiau.length ? " Tiekėjas nurodo didesnį pabrangimą: " + daugiau.map(function (e) { return (e.kas || (e.i + 1) + " eilutė") + " +" + G.proc(e.pabrango) + " %"; }).join(", ") + ". Paprašykite tai pagrįsti." : "")));
      }
    } else if (pilnu.length) out.push(P("info", "Pasirinkite viešą indeksą, kad būtų galima palyginti tiekėjo nurodytą pabrangimą su rinkos pokyčiu." + (sal.yra && sal.indeksai.length ? " Sutartyje naudojamas: " + sal.indeksai[0] + "." : ""), L("indeksas")));

    // Įrodymai
    var truksta = IRODYMAI.filter(function (x) { return !p.irodymai[x.k]; });
    if (truksta.length) out.push(P("tikrinti", "Trūksta įrodymų: " + truksta.map(function (x) { return x.pav.charAt(0).toLocaleLowerCase("lt") + x.pav.slice(1); }).join("; ") + ".", L("ir." + truksta[0].k)));
    else out.push(P("ok", "Pažymėta, kad visi įrodymai pateikti."));

    // Atsakymas
    if (!p.sprendimas) out.push(P("tikrinti", "Pasirinkite, ką atsakyti tiekėjui. Sprendžia žmogus - įrankis tik parengia rašto projektą.", L("sprendimas")));
    else if (p.sprendimas === "papildyti" && !truksta.length && !p.motyvai) out.push(P("klaida", "Visi įrodymai pažymėti kaip pateikti - įrašykite, ko dar prašote.", L("motyvai")));
    else if (p.sprendimas === "atmesti" && !p.motyvai) out.push(P("klaida", "Įrašykite, kodėl prašymas netenkinamas - tai bus rašte.", L("motyvai")));
    else if (p.sprendimas === "perskaiciuoti" && !(sal.yra && sal.punktas) && !p.punktas) out.push(P("klaida", "Įrašykite Sutarties punktą, kuriame nustatyta kainos peržiūra.", L("punktas")));
    else if (p.sprendimas === "perskaiciuoti" && p.priimta && p.saskaita) out.push(P("tikrinti", "Pasirinkta perskaičiuoti kainą, nors Sutartis įvykdyta - patikrinkite, ar tai įmanoma.", L("sprendimas")));
    return out;
  }

  /* ---------- atsakymas tiekėjui (GP_PAKEITIMU_DOK blokai) ---------- */
  /* „Sutarties bendrųjų sąlygų 7.3 punkte“ (iš formos, kitaip - žmogaus įrašytas punktas) arba „Sutartyje“ */
  function punktoVieta(p, sal) {
    if (p.punktas) return "Sutarties " + p.punktas.replace(/^Sutarties\s+/i, "").replace(/\s*punkt\S*$/, "") + " punkte";
    return sal.yra && sal.punktas ? "Sutarties " + sal.punktas.replace(/punktas$/, "punkte") : "Sutartyje";
  }
  function atsakymas(p, S) {
    p = forma(p) || naujas();
    G.nustatykRezima(S);
    var s = S.sutartis, Pk = G.salisP(s), B = [], R = skaiciuok(p, S), sal = salyga(S), I = global.GP_OSP_INDEKSAI, d = function (x) { return G.dataZ(x) || "20__ m. ____________ d."; };
    var sutG = s.pavadinimasKilm || "sutarties";
    B.push({ t: "p", tekstas: (s.tiekejoPav || "__________") + (s.tiekejoKodas ? ", juridinio asmens kodas " + s.tiekejoKodas : "") + (s.tiekejoAdresas ? ", " + s.tiekejoAdresas : "") });
    B.push({ t: "centras", tekstas: "20__ m. ____________ d. Nr. __________" });
    B.push({ t: "antraste", tekstas: "DĖL SUTARTIES NR. " + (s.nr || "__________") + " KAINOS KEITIMO" });
    var kas = p.eilutes.map(function (e) { return e.kas; }).filter(Boolean);
    B.push({ t: "p", tekstas: "Gavome Jūsų " + d(p.gauta) + " raštą" + (p.nr ? " Nr. " + p.nr : "") + ", kuriuo prašote padidinti " + d(s.data) + " " + sutG + " Nr. " + (s.nr || "__________") +
      " (toliau - Sutartis) kainą" + (p.prasoma != null ? " " + G.eur(p.prasoma) + " Eur be PVM" : "") + (kas.length ? ", nes pabrango " + kas.join(", ") : "") + "." });
    var pilnos = R.eilutes.filter(function (e) { return e.poveikis != null; });
    if (pilnos.length) {
      B.push({ t: "p", tekstas: "Pagal Jūsų nurodytas dalis Sutarties kainoje ir pabrangimą Sutarties kaina padidėtų " + G.proc(R.proc) + " %" + (R.eur != null ? " (" + G.eur(R.eur) + " Eur be PVM)" : "") + ":" });
      B.push({ t: "lentele", plociai: [46, 18, 18, 18], antrastes: ["Kas pabrango", "Dalis Sutarties kainoje, %", "Pabrango, %", "Sutarties kaina padidėtų, %"],
        eilutes: pilnos.map(function (e) { return [e.kas || "-", G.proc(e.dalis), G.proc(e.pabrango), G.proc(e.poveikis)]; })
          .concat(pilnos.length > 1 ? [["Iš viso", G.proc(R.dalisViso), "", G.proc(R.proc)]] : []), paskutinePusjuode: pilnos.length > 1 });
    }
    if (R.indeksas) B.push({ t: "p", tekstas: "Pagal Valstybės duomenų agentūros Oficialiosios statistikos portalo duomenis " + R.indeksas.pav + " nuo " + (I ? I.menuoZodziais(R.indeksas.nuo) + " iki " + I.menuoZodziais(R.indeksas.iki) : R.indeksas.nuo + " iki " + R.indeksas.iki) +
      " pakito " + (R.indeksas.pokytis > 0 ? "+" : "") + G.proc(R.indeksas.pokytis) + " %." });
    var kur = punktoVieta(p, sal);
    if (p.sprendimas === "papildyti") {
      var tr = IRODYMAI.filter(function (x) { return !p.irodymai[x.k]; });
      B.push({ t: "p", tekstas: "Prašymui įvertinti prašome iki " + d(p.terminas) + " pateikti:" });
      tr.forEach(function (x) { B.push({ t: "bruksnys", tekstas: x.lt + ";" }); });
      if (p.motyvai) B.push({ t: "bruksnys", tekstas: p.motyvai.replace(/[.;]\s*$/, "") + ";" });
      var last = B[B.length - 1]; if (last.t === "bruksnys") last.tekstas = last.tekstas.replace(/;$/, ".");
      B.push({ t: "p", tekstas: "Gavę dokumentus, prašymą įvertinsime ir atsakysime." });
      if (sal.yra || p.punktas) B.push({ t: "p", tekstas: "Atkreipiame dėmesį, kad " + kur + " nustatyta kainos peržiūros tvarka: Sutarties kaina perskaičiuojama pagal joje nurodytus kainų indeksus." });
    } else if (p.sprendimas === "perskaiciuoti") {
      B.push({ t: "p", tekstas: "Sutarties kaina perskaičiuojama pagal " + kur + " nustatytą kainos peržiūros tvarką. Pagal šią tvarką parengsime kainos perskaičiavimą ir susitarimo dėl Sutarties pakeitimo projektą." +
        (p.motyvai ? " " + p.motyvai.replace(/\s*$/, "").replace(/([^.])$/, "$1.") : "") });
    } else if (p.sprendimas === "atmesti") {
      B.push({ t: "p", tekstas: "Įvertinę pateiktą informaciją, prašymo patenkinti negalime: " + (p.motyvai ? p.motyvai.replace(/\s*$/, "").replace(/([^.])$/, "$1.") : "__________.") });
      if (p.priimta && p.saskaita) B.push({ t: "p", tekstas: obj(S) + " galutinai priimti ir išrašyta galutinė sąskaita - Sutartis įvykdyta." });
    } else B.push({ t: "p", tekstas: "__________" });
    B.push({ t: "parasai", kaire: G.link(Pk, "k") + " vardu:", desine: "" });
    return { pavadinimas: "Atsakymas į prašymą keisti Sutarties Nr. " + (s.nr || "") + " kainą", blokai: B, priedai: [] };
  }

  global.GP_PRASYMAS = { RIBOS: RIBOS, IRODYMAI: IRODYMAI, SPRENDIMAI: SPRENDIMAI, forma: forma, naujas: naujas, pradeta: pradeta, salyga: salyga, skaiciuok: skaiciuok,
    patikra: patikra, atsakymas: atsakymas };
})(typeof window !== "undefined" ? window : this);
