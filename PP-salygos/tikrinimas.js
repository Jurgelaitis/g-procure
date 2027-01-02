/* ============================================================================
 * G-Procure  PP-salygos/tikrinimas.js   (v1.0, 2026-10-06)
 * „Tikrinti parengtus dokumentus“ - pirkimo dokumentų patikra prieš tvirtinant ir skelbiant (GP_TIKRINIMAS).
 * Naudotojo sprendimai 2026-10-06 (docs/salygos/auditas-planas-2026-10.md 9 sk.): vienas įrankis PP-salygos modulyje vietoj
 * „Ar pirkimas parengtas skelbti?“ (skelbimo-parengtis.html dabar - nukreipimas čia).
 *
 *  - kryžminė paketo patikra ir taisyklės - kaip iki tol (shared/parengtis.js, shared/taisykles.js);
 *  - palyginimas su standartine forma (shared/palyginimas.js): Word (DOCX) pastraipos lyginamos su LITGRID šablonu (mūsų pataisytu,
 *    templates/), forma atpažįstama pagal zemelapiai/formu-versijos.json rodyklę, ankstesnių oficialių redakcijų tekstas nelaikomas
 *    nukrypimu; šiuo moduliu sugeneruotas dokumentas lyginamas pagal generavimo pasą - tiksliai, kas pakeista PO generavimo;
 *  - nuo 2026-10-09 (sutarčių planas 4.4) ir prekių bei paslaugų pirkimo-pardavimo sutarčių BS ir SS (zemelapiai/sutarciu-versijos.json):
 *    pildomos vietos, išskleidžiamų sąrašų variantai ir pasirenkamos dalys - iš sutarties žemėlapio (sutartiesVietos), LITGRID „0922“
 *    ir ankstesnių redakcijų tekstas - ne nukrypimas (kitos_versijos, naujos); išmatuota: 8 šablonai, 8 LITGRID originalai ir 8 sugeneruoti
 *    be paso - 0 nukrypimų, kiekvienoje SS trys dirbtiniai pakeitimai (pakeista, pašalinta, pridėta nuostata) - visi rasti;
 *  - lygiai: Kliūtis, Nukrypimas nuo formos, Patikrinkite, Informacija (Rekomendacija - kai bus privalomų elementų katalogas);
 *  - sprendimai: Ištaisyta / Priimta sąmoningai (nukrypimui, kliūčiai ir rekomendacijai - su pagrindimu) / Netaikoma; Word ataskaita su mašinai
 *    skaitomais sprendimais: įkėlus ją kartu su nauja paketo versija, sprendimai parodomi prie tų pačių radinių, o dokumentų
 *    pakeitimai nuo ankstesnės patikros suskaičiuojami (pastraipų maišos, ne tekstas).
 *
 * Be DI. Failai skaitomi tik naršyklėje, niekur nesiunčiami ir neišsaugomi; sprendimai gyvena puslapyje ir ataskaitoje
 * (uždarant su neatsisiųstais sprendimais - GP_DARBAS per darbas()). Visas iš dokumentų gautas tekstas į HTML - tik per esc().
 *
 *   GP_TIKRINIMAS.mount({ kortele: () => kortelė | null, pdf: async () => {}, gaukBuf: async url, gaukJson: async url })
 *   GP_TIKRINIMAS.skaityk(File[])        - patikra (testams - ir be failų lango)
 *   GP_TIKRINIMAS.korteleKeista()        - pasirinkta kita kortelė: patikra persiskaičiuoja
 *   GP_TIKRINIMAS.darbas()               - sprendimų parašas GP_DARBAS (tuščias, kai sprendimai jau atsisiųstoje ataskaitoje)
 *   GP_TIKRINIMAS.ataskaita()            - Word ataskaitos Blob;  GP_TIKRINIMAS.busena - būsena (testams)
 * ========================================================================== */
(function (global) {
  "use strict";
  if (global.GP_TIKRINIMAS) return;
  var NS_ATASKAITA = "https://g-procure.com/patikra/1";
  var LYG = { kliutis: "Kliūtis", nukrypimas: "Nukrypimas nuo formos", tikrinti: "Patikrinkite", rekomendacija: "Rekomendacija", info: "Informacija" };
  var LYG_DGS = { kliutis: "Kliūtys", nukrypimas: "Nukrypimai nuo formos", tikrinti: "Patikrinkite", rekomendacija: "Rekomendacijos", info: "Informacija" };
  // Nukrypimai nuo formos - po klaidų ir abejotinų vietų (peržiūra su tikrais paketais 2026-12-19: 4 esminės pastabos buvo po 103 nukrypimų)
  var TVARKA = ["kliutis", "tikrinti", "rekomendacija", "nukrypimas", "info"];
  var SPR = { istaisyta: "Ištaisyta", priimta: "Priimta sąmoningai", netaikoma: "Netaikoma" };
  var OP = { pakeista: "Pakeista formos nuostata", pasalinta: "Pašalinta formos nuostata", prideta: "Pridėta nuostata, kurios formoje nėra", perkelta: "Perkelta formos nuostata" };
  var OP_PASAS = { pakeista: "Pakeista po generavimo", pasalinta: "Pašalinta po generavimo", prideta: "Pridėta po generavimo", perkelta: "Perkelta po generavimo" };
  var OP_TRUMPAI = { pakeista: "Pakeista", pasalinta: "Pašalinta", prideta: "Pridėta", perkelta: "Perkelta" };
  var RUSIS = { nukrypimas: "Nukrypimas nuo formos", neprivaloma: "Neprivaloma formos dalis", uzpildyta: "Užpildyta vieta", techninis: "Techninis pakeitimas" };
  var PO_RUSIS = { raudonas: "užpildyta raudonai pažymėta vieta", vieta: "užpildyta tuščia vieta", pasalinta: "pašalinta sąlyginė dalis",
    pakeista: "pakeista sąlyginė dalis", lentele: "lentelės eilutė", turinys: "turinys", numeracija: "numeracija", skyryba: "skyryba",
    priedu_sarasas: "priedų sąrašas", priedo_numeris: "SPS priedo numeris (likę priedai pernumeruoti)", perkelta: "perkelta", antraste: "skyriaus antraštė", kita_versija: "ankstesnės oficialios formos tekstas",
    po_generavimo: "pakeista po generavimo", pazymeta: "užpildyta pildoma sutarties vieta",
    nauja_redakcija: "formos taisymas, kurio dokumento redakcijoje nebuvo", pasirinkimas: "pasirinktas formos sąrašo variantas",
    ne_is_saraso: "pasirinkimo vietoje - tekstas, kurio formos sąraše nėra", salinama: "pašalintas šablono nurodymas ar pildymo vieta",
    sujungta: "tas pats tekstas kitaip suskaidytas į pastraipas (pvz., etiketė ir reikšmė vienoje eilutėje)", parasai: "parašų bloko duomenys",
    formos_data: "formos patvirtinimo data ir numeris", velesnis_punktas: "formos punktas, kurio dokumento redakcijoje nebuvo (tolesni punktai sunumeruoti be jo)" };
  var SEIMOS = { AK: "Atviras konkursas", AKV: "Atviras konkursas VPĮ", SSD: "Skelbiamos derybos (supaprastintas)", TSD: "Skelbiamos derybos (tarptautinis)",
    ND: "Neskelbiamos derybos", MVP: "Mažos vertės pirkimas", DPSK: "DPS sukūrimas", DPSP: "Konkretus pirkimas pagal DPS",
    PREKES: "Prekių pirkimo-pardavimo sutartis", PASLAUGOS: "Paslaugų pirkimo-pardavimo sutartis", PSR: "Projektavimo ir statybos rangos sutartis",
    SR: "Statybos rangos sutartis", PPS: "Projektavimo paslaugų sutartis", DARBAI: "Darbų pirkimo-pardavimo sutartis" };
  var SUTARTIES_DALIS = { BS: "bendrosios sąlygos", SS: "specialiosios sąlygos" };
  var VAIDMENU_TVARKA = ["sps", "bps", "skelbimas", "ts", "sutartis", "sutartis_bendrosios", "pasiulymas", "paraiska", "ebvpd", "paaiskinimas", "priedas", "kita"];
  var ATPAZINIMO_RIBA = 0.5, ATPAZINIMO_SKIRTUMAS = 0.05;   // išmatuota 2026-10-06: tikri SPS 0,57-0,76, BPS 1,0; antra forma - bent 0,08 mažiau
  // sutarties dokumentui (pagal failo vardą ar pradžią) panašiausia sutarties forma rodoma nuo šio panašumo - žemiau jo sutapimas atsitiktinis
  var NEATPAZINTOS_NUO = 0.12;
  // Kitos įmonės dokumentas su LITGRID forma lyginamas be klausimo tik tada, kai beveik sutampa (BPS ir bendrosios sąlygos - 0,97-0,99); specialiosios
  // sąlygos (0,52-0,63) - jos formos variantas, todėl nukrypimų būtų dešimtys: pirma klausiama
  var KITOS_IMONES_NUO = 0.9;
  var MAX_RODOMA = 10;
  var PAAISKINIMAS = { nukrypimas: "Standartinės LITGRID formos nekintamos nuostatos, kurias rengėjas pakeitė, pašalino ar pridėjo: komisija sprendžia, ar pakeitimas pagrįstas. " +
    "„Jautri sritis“ - pašalinimo pagrindai, kvalifikacija, vertinimas, užtikrinimas, sutartis, nacionalinis saugumas ar sankcijos: tokius peržiūrėkite pirmiausia. " +
    "Užpildytos vietos, pasirinktos alternatyvos ir sąlyginės formos dalys čia nerodomos - jos skiltyje „Palyginimas su forma“.",
    rekomendacija: "Kvalifikacijos reikalavimai, kurie viršija VPT Metodikos įprastas ribas (patirties laikotarpis, patirties vertė, pajamos). " +
    "Metodikos skaičiai taikomi „paprastai“: griežtesnis reikalavimas gali būti pagrįstas - tada turėkite pagrindimą." };
  var VAIZDAI = ["svarbiausia", "dokumentai", "palyginimas", "patikros", "vpt"];

  var cfg = null, indeksas = null, indeksoKlaida = null, sablonai = {};
  var B = nauja();
  function nauja() {
    return { docs: null, vaidmenys: {}, laikas: null, rez: null, ankstesne: null, palyg: {}, formos: {}, sprendimai: {},
             vaizdas: "svarbiausia", palygDok: null, laukiami: false, radiniai: [], rodytiVisus: {}, nukAtverti: {}, atsisiusta: "{}", eiga: 0, vpt: null, vptNr: "", vptPriezastis: "",
             nk: { irt: null, skaitmeniniai: null, kritinis: null, nzia: null, kat: [], s3: [], bat: null } };
  }
  function $(id) { return document.getElementById(id); }
  function P() { return global.GP_PALYGINIMAS; }
  function P_NORM(t) { return global.GP_PALYGINIMAS.norm(t); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]; }); }
  function kab(s) { return "„" + s + "“"; }
  function bazinis(v) { return String(v || "").split(/ › |\//).pop(); }
  function formosPav(id) {
    var m = /^([A-Z]+)_(LT|LTEN)_([A-Z]+)$/.exec(id || "");
    if (!m) return id || "";
    return (SEIMOS[m[1]] || m[1]) + " · " + (m[3] === "SALYGOS" ? "sąlygos" : SUTARTIES_DALIS[m[3]] || m[3]) + " · " + (m[2] === "LTEN" ? "LT/EN" : "LT");
  }
  function laikoTekstas(dt) {
    if (!dt) return "";
    var d2 = function (n) { return String(n).padStart(2, "0"); };
    return dt.getFullYear() + "-" + d2(dt.getMonth() + 1) + "-" + d2(dt.getDate()) + " " + d2(dt.getHours()) + ":" + d2(dt.getMinutes());
  }
  function vaidmuo(d) { return B.vaidmenys[d.id] || d.vaidmuo || (B.rez && (B.rez.dokumentai.find(function (x) { return x.id === d.id; }) || {}).vaidmuo) || "kita"; }

  /* ---------------------------------------------------------------- rodyklė ir šablonai */
  /* Rodyklė - pirkimo sąlygų formos (formu-versijos.json) ir sutarčių šablonai (sutarciu-versijos.json, 2026-10-09: sutarčių planas 4.4).
     Sutarties įrašas: { sutartis: true, failas, pavadinimas, kitos } - kitos: LITGRID „0922“ ir ankstesnių redakcijų pastraipų maišos.
     Nepavykus įkelti sutarčių registro, pirkimo sąlygų formos lyginamos kaip iki tol, o sutartys - nepatikrintos su priežastimi. */
  var sutarciuKlaida = null;
  async function gaukIndeksa() {
    if (indeksas) return indeksas;
    var ix = await cfg.gaukJson("zemelapiai/formu-versijos.json");
    if (!ix || !ix.formos) throw new Error("formų rodyklė netinkama");
    try {
      var reg = await cfg.gaukJson("zemelapiai/sutarciu-versijos.json");
      Object.keys((reg && reg.sablonai) || {}).forEach(function (id) {
        var r = reg.sablonai[id];
        if (r.statinis || !r.failas) return;   // bendrosios sąlygos be šablono (AB „Amber Grid“ SUT-35 - PDF) - formos nėra su kuo lyginti
        ix.formos[id] = { sutartis: true, failas: r.failas, pavadinimas: r.pavadinimas, dabartine: r.dabartine, pozymiai: r.pozymiai, imone: r.imone || null,
                          pozymiaiVisi: r.pozymiai_visi || "", kitosPozymiai: r.kitos_pozymiai || "", kitos: r.kitos_versijos || {}, naujos: r.naujos || [] };
      });
      sutarciuKlaida = null;
    } catch (e) { sutarciuKlaida = e.message || String(e); }
    indeksas = ix;
    return indeksas;
  }
  function formosIrasas(id) { return (indeksas && indeksas.formos[id]) || null; }
  /* Formos redakcijos palyginimui (ketvirto piloto likučiai 2026-12-07, A10; GP_PALYGINIMAS.lygink `versijos`, nuo seniausios): pirkimo sąlygų
     formoms - formu-versijos.json versijos ir jų „naujos“ (dabartinės formos pastraipos, kurių toje versijoje nebuvo); sutartims - registro
     versijos (sutarciu-versijos.json; naujos - nuo pradinės LITGRID redakcijos). */
  function formosRedakcijos(ir) {
    if (!ir.sutartis) return P().redakcijos(ir, (indeksas && indeksas.tvarka) || []);
    var aibe = function (a) { var o = {}; (a || []).forEach(function (h) { o[h] = 1; }); return o; };
    var nj = aibe(ir.naujos);
    return Object.keys(ir.kitos || {}).map(function (k) { return { pav: k, kitos: aibe(ir.kitos[k]), naujos: nj }; });
  }
  function gaukForma(id) {
    if (!sablonai[id]) sablonai[id] = (async function () {
      var ir = formosIrasas(id) || {};
      var buf = await cfg.gaukBuf(ir.sutartis ? String(ir.failas || "").replace(/^PP-salygos\//, "") : "templates/" + id + ".docx");
      var r = await P().skaityk(buf);
      var zem = null;
      try { zem = await cfg.gaukJson((ir.sutartis ? "zemelapiai/sutartys/" : "zemelapiai/") + id + ".json"); } catch (e) { zem = null; }
      if (!ir.sutartis) { grafikoVieta(r.pastraipos); return { id: id, ps: r.pastraipos, zem: zem }; }
      if (!zem) throw new Error("sutarties šablono aprašo " + id + " įkelti nepavyko");
      var sz = await sutartiesVietos(buf, zem);
      r.pastraipos.forEach(function (x) {
        if (sz.vieta[x.i]) x.vieta = true;
        if (sz.vietaPo[x.i]) x.vietaPo = true;
        if (sz.salinama[x.i]) x.salinama = true;
        if (sz.leidziami[x.i]) x.leidziami = sz.leidziami[x.i];
        if (sz.variantai[x.i]) x.variantai = sz.variantai[x.i];
        if (sz.beNuorodos[x.i]) x.beNuorodos = sz.beNuorodos[x.i];
        if (sz.suSalyga[x.i]) x.suSalyga = true;
        if (sz.beInkaro[x.i]) x.beInkaro = true;
      });
      return { id: id, ps: r.pastraipos, zem: { blokai: sz.blokai }, sutartis: true, wordNumeracija: zem.numeracija === "word" };
    })().catch(function (e) { delete sablonai[id]; throw e; });
    return sablonai[id];
  }
  /* SPS preliminaraus pirkimo procedūrų vykdymo grafiko vieta (2026-11-09): LT/EN SPS formoje po sakinio „Toliau Tiekėjų informacijai pateikiamas ...“ -
     pavyzdinė lentelė (2022 m. datos; šablono autorių komentaras - „Užtenka tik nukopijuoti aktualias datas“). PP-salygos jos eilutes pakeičia pirkimo
     kortelės grafiku (PP-SALYGOS.html grafikasISps), todėl lyginant be generavimo paso jos laikomos pildoma vieta (kaip raudonas sluoksnis), ne
     nekintama nuostata: pakeista ar pašalinta eilutė - „užpildyta“. LT SPS formoje lentelės nėra - įterpta lentelė ir taip yra „užpildyta“
     (GP_PALYGINIMAS: pridėta lentelės pastraipa). Ribos - iki kito skyriaus numerio („14.“) ar antraštės, tik toje pačioje lentelėje. */
  var GRAFIKO_SAKINYS = /^(\d+(\.\d+)*\.?\s*)?Toliau Tiekėjų informacijai pateikiamas preliminarus planuojamas Pirkimo procedūrų vykdymo grafikas/;
  function grafikoVieta(ps) {
    var i = -1, n = 0;
    for (var k = 0; k < ps.length && i < 0; k++) if (GRAFIKO_SAKINYS.test(ps[k].t)) i = k;
    if (i < 0 || !ps[i].lent) return 0;
    for (var j = i + 1; j < ps.length; j++) {
      var x = ps[j];
      if (!x.lent || x.antraste || /^\d+\.$/.test(x.t)) break;
      if (/^For the information of the Suppliers/.test(x.t)) continue;   // sakinio angliškas tekstas - nekintamas
      x.red = true; n++;
    }
    return n;
  }
  /* Sutarties šablono pildomos vietos ir pasirenkamos dalys iš jo žemėlapio (sutarciu-sablonai.py; pastraipų numeracija - visos w:p, kaip
     GP_PALYGINIMAS.pastraipos ir sutarciu-generatorius.js): vieta - pastraipos su valdikliais, pildomomis vietomis, laukais, rekvizitais,
     nurodymais, paryškinimais ir sąlygų užrašais; blokai - alternatyvų variantai su skyrikliais, o po trynimo nurodymo ir užrašo
     „Jei punktas taikomas:“ - langelio likutis (pasirinkus „netaikoma“ jis šalinamas). */
  async function sutartiesVietos(buf, Z) {
    var zip = await global.JSZip.loadAsync(buf);
    var doc = new DOMParser().parseFromString(await zip.file("word/document.xml").async("string"), "application/xml");
    var W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
    var P = Array.prototype.slice.call(doc.getElementsByTagNameNS(W, "p")), nr = new Map();
    P.forEach(function (p, i) { nr.set(p, i); });
    var tevas = function (n, vardas) { for (var q = n.parentNode; q; q = q.parentNode) if (q.namespaceURI === W && q.localName === vardas) return q; return null; };
    var vieta = {}, vietaPo = {}, salinama = {}, leidziami = {}, variantai = {}, blokai = [], beNuorodos = {}, suSalyga = {}, beInkaro = {};
    var tekstas = function (p) { return Array.prototype.map.call(p.getElementsByTagNameNS(W, "t"), function (t) { return t.textContent; }).join("").trim(); };
    ["valdikliai", "pildomos", "nurodymai", "laukai", "organizacija", "paryskinimai", "keiciamos_reiksmes", "taikymo_salygos", "trynimo_nurodymai", "salygos"]
      .forEach(function (k) { (Z[k] || []).forEach(function (x) { if (x.i != null) vieta[x.i] = 1; }); });
    // pašalinti galima: trynimo nurodymą, užrašą „Jei punktas taikomas:“, visą pastraipą sudarantį nurodymą ar taikymo sąlygą
    (Z.trynimo_nurodymai || []).concat(Z.salygos || []).forEach(function (x) { salinama[x.i] = 1; });
    (Z.nurodymai || []).concat(Z.taikymo_salygos || []).forEach(function (x) { if (P[x.i] && tekstas(P[x.i]) === String(x.tekstas || "").trim()) salinama[x.i] = 1; });
    // Statybos rangos SS (2026-10-12): nurodymas per kelias pastraipas („// Jei ...“, „arba“, „// Jei ...“) ir „arba“ po pasirenkamo punkto
    // (žemėlapio „kartu“) - šalinami kartu su nurodymu
    (Z.nurodymai || []).concat(Z.salyginiai || []).forEach(function (x) { (x.kartu || []).forEach(function (i) { vieta[i] = 1; salinama[i] = 1; }); });
    var SDT = Array.prototype.slice.call(doc.getElementsByTagNameNS(W, "sdt"));
    SDT.forEach(function (sdt) {
      var p = tevas(sdt, "p"), vidus = Array.prototype.slice.call(sdt.getElementsByTagNameNS(W, "p"));
      if (p) { vieta[nr.get(p)] = 1; if (tekstas(p) === tekstas(sdt)) salinama[nr.get(p)] = 1; }
      vidus.forEach(function (q) { vieta[nr.get(q)] = 1; salinama[nr.get(q)] = 1; });
    });
    // Išskleidžiamo sąrašo (dropDownList) pastraipa: leidžiami tik formos variantai (laisvo teksto sąrašas ir teksto valdiklis - bet kas);
    // šablono vietos „[...]“, „[_]“, „{...}“ variante - bet koks tekstas. Palyginama su GP_PALYGINIMAS.norm tekstu (be punkto numerio).
    var lite = function (t) { return P_NORM(t); };
    var re = function (t) { return lite(t).replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\\\[(_|\\\.\\\.\\\.|…)\\\]|\\\{\\\.\\\.\\\.\\\}/g, "[\\s\\S]*?").replace(/ /g, "\\s*"); };
    var vald = function (sdt) { return (Z.valdikliai || [])[SDT.indexOf(sdt)] || null; };
    // Skyriaus taikymo sąlyga antraštės pastraipoje („10. ESMINĖS SUTARTIES SĄLYGOS (taikoma, jeigu užpildyta)“; 2026-10-13): antraštė su ja
    // arba be jos - generatorius sąlygą pašalina; be šito sugeneruota sutartis be generavimo paso buvo žymima nukrypimu
    (Z.taikymo_salygos || []).forEach(function (x) {
      var p = P[x.i], t = p ? tekstas(p) : "", fr = String(x.tekstas || "").trim(), a = fr ? t.indexOf(fr) : -1;
      if (a < 0 || t === fr || p.getElementsByTagNameNS(W, "sdt").length) return;
      try {
        leidziami[x.i] = new RegExp("^\\s*(?:\\d+(?:\\.\\d+)*\\.?\\s*)?" + re(t.slice(0, a).replace(/^\s*\d+(\.\d+)*\.?\s*/, "")) + "\\s*(?:" + re(fr) + ")?\\s*" + re(t.slice(a + fr.length)) + "\\s*$");
        variantai[x.i] = [{ t: t, n: P_NORM(t) }]; suSalyga[x.i] = 1;
      } catch (e) { /* netinkamas šablonas - lieka vieta */ }
    });
    // Priedų sąrašo eilutės (žemėlapio „priedai“, 2026-10-13): priedas pridedamas arba jo eilutė lieka su žodžiu „netaikoma“ („- not
    // applicable“) - abu variantai leidžiami; eilutės galo skyryba nelyginama (paskutinės eilutės taškas ir kabliataškis keičiasi)
    (Z.priedai || []).forEach(function (q) {
      [[q.i, " - netaikoma"], [q.en, " - not applicable"]].forEach(function (pv) {
        var i = pv[0], p = i != null ? P[i] : null, t = p ? tekstas(p).replace(/[\s;.,]+$/, "") : "";
        if (!t || vieta[i] || leidziami[i] || p.getElementsByTagNameNS(W, "sdt").length || (Z.kiti_priedai && Z.kiti_priedai.i === i)) return;
        try {
          leidziami[i] = new RegExp("^\\s*(?:\\d+(?:\\.\\d+)*\\.?\\s*)?" + re(t.replace(/^\s*\d+(\.\d+)*\.?\s*/, "")) + "\\s*(?:" + re(pv[1]) + ")?\\s*[;.,]?\\s*$");
          variantai[i] = [{ t: tekstas(p), n: P_NORM(tekstas(p)) }];
        } catch (e) { /* netinkamas šablonas - lieka paprasta pastraipa */ }
      });
    });
    // priedų sąrašas be eilutės kitiems priedams (eksploatavimo darbų SS): kiti priedai - naujos eilutės po paskutinio formos priedo
    if (!Z.kiti_priedai && (Z.priedai || []).length && Z.priedai.every(function (q) { return q.antraste == null; })) vietaPo[Z.priedai[Z.priedai.length - 1].i] = 1;
    // prekių ir paslaugų SS (2027-01-02): papildomi priedai - nauji punktai po paskutinio formos priedo pavadinimo (LT ir EN)
    var pas = (Z.priedai || []).slice(-1)[0];
    if (pas && pas.antraste != null) { vietaPo[pas.i] = 1; if (pas.en != null) vietaPo[pas.en] = 1; }
    // Priedų sąrašo eilutė kitiems priedams (žemėlapio „kiti_priedai“, 2026-10-13): jos vietoje ir po jos - rengėjo įrašyti priedai
    if (Z.kiti_priedai) { vieta[Z.kiti_priedai.i] = 1; vietaPo[Z.kiti_priedai.i] = 1; }
    // šablono teksto atkarpa, taikoma ne visada (žemėlapio „fragmentai“): pastraipa su ja - pildoma vieta
    (Z.fragmentai || []).forEach(function (b) {
      vieta[b.i] = 1;
      // visa pastraipa - atkarpa (rangos SS derinimo terminai „Per 20 d. d.“, 2026-11-12): leidžiama ta pati forma su kitu skaičiumi, be inkaro
      var p = P[b.i], fr = String(b.tekstas || "").trim();
      if (!p || !fr || tekstas(p) !== fr) return;
      try { leidziami[b.i] = new RegExp("^\\s*" + re(fr).replace(/\d+/g, "\\d+") + "\\s*$"); beInkaro[b.i] = 1; } catch (e) { /* lieka vieta */ }
    });
    // Nuostata su nuoroda į punktą, kurio sutartyje gali nelikti („Punktas netaikomas, taikomos 8.3.2 punkte nustatytos sąlygos.“):
    // generatorius nuorodą į pašalintą punktą pašalina - lieka „Punktas netaikomas.“ (palyginimas tai priima tik kai to punkto dokumente nėra)
    var NUOR = [/^(Punktas netaikomas), taikomos (\d+(?:\.\d+)+) punkte nustatytos sąlygos\.$/, /^(The clause does not apply); the conditions set out in paragraph (\d+(?:\.\d+)+) shall apply\.$/];
    P.forEach(function (p, i) {
      var t = tekstas(p);
      NUOR.forEach(function (rx) { var m = rx.exec(t); if (m) beNuorodos[i] = [{ n: P_NORM(m[1] + "."), punktas: m[2], t: t }]; });
    });
    // Sakinio dalis, kurią generatorius pakeičia pagal atsakymą be žemėlapio vietos (ketvirtas pilotas 2026-12-07, GP_SUTARTIES_FORMA.ATKARPOS):
    // SS 12.2.3 - šablono tekstas arba „Punktas netaikomas.“ (paslaugų SS, vertinant tik kainą); 12.2.4 atkarpa - pildomos vietos pastraipoje
    // (ji lyginama kaip vieta). Po valdiklio su „Mišri kainodara.“ (5.1) - mišrios kainodaros sudėties pastraipos (generatoriaus papildymas)
    (Z.valdikliai || []).forEach(function (v) {
      if (v && v.i != null && (v.elementai || []).some(function (e) { return /^(Mišri kainodara|Mixed pricing)\.$/.test(String(e.tekstas || "").trim()); })) vietaPo[v.i] = 1;
    });
    // Kaip pasirinkimas pastraipos viduje (žemiau): vieta, leidžiami du tekstai - šablono ir pakeistas (lyginama be punkto numerio). Ne formos
    // variantas ir ne pasirenkama dalis - LT/EN sutartyje „Punktas netaikomas.“ tada suporuojamas su kito punkto pasirinkimu
    var ATK = (global.GP_SUTARTIES_FORMA && global.GP_SUTARTIES_FORMA.ATKARPOS) || [];
    P.forEach(function (p, i) {
      if (leidziami[i] || vieta[i] || beNuorodos[i] || p.getElementsByTagNameNS(W, "sdt").length) return;
      var t = tekstas(p);
      ATK.forEach(function (a) {
        var m = a.tekstas ? a.re.exec(t) : null, k = m ? t.indexOf(m[1], m.index) : -1;
        if (k < 0 || leidziami[i]) return;
        try {
          leidziami[i] = new RegExp("^\\s*(?:" + re(t.trim()) + "|" + re((t.slice(0, k) + a.tekstas + t.slice(k + m[1].length)).trim()) + ")\\s*$");
          vieta[i] = 1;
        } catch (e) { /* netinkamas šablonas - lieka kaip formoje */ }
      });
    });
    // Projektavimo paslaugų SS (2026-10-11): pasirinkimas pastraipos viduje („[pasirinkti vieną]“) - leidžiamas tik vienas iš šablono variantų
    // (su tekstu prieš ir po), nepasirinkta pastraipa lieka kaip formoje; kitoks tekstas - pakeista nuostata
    (Z.vidiniai || []).forEach(function (v) {
      vieta[v.i] = 1;
      try {
        leidziami[v.i] = new RegExp("^\\s*(?:\\d+(?:\\.\\d+)*\\.?\\s*)?" + re(v.pries) + "\\s*(?:" + v.variantai.map(re).join("|") + ")\\s*" + re(v.po) + "\\s*$");
      } catch (e) { /* netinkamas šablonas - lieka vieta */ }
    });
    var slotas = function (sdt) {
      var v = vald(sdt);
      if (!v || v.rusis !== "dropDownList" || !v.elementai || !v.elementai.length) return "[\\s\\S]*?";
      return "(?:" + v.elementai.map(function (e) { return re(e.tekstas); }).concat([re(tekstas(sdt)), ""]).join("|") + ")";
    };
    var dalys = function (n, out) {
      Array.prototype.forEach.call(n.childNodes, function (c) {
        if (c.namespaceURI !== W) return;
        if (c.localName === "sdt") out.push({ sdt: c });
        else if (c.localName === "t") out.push({ t: c.textContent });
        else if (c.localName === "tab") out.push({ t: " " });
        else if (c.localName !== "pPr" && c.localName !== "rPr") dalys(c, out);
      });
      return out;
    };
    P.forEach(function (p, i) {
      var sdts = SDT.filter(function (x) { return tevas(x, "p") === p; }), vienas = SDT.find(function (x) { return x.contains(p); });
      var d = null;
      if (sdts.length) d = dalys(p, []);
      else if (vienas && vienas.getElementsByTagNameNS(W, "p").length === 1) d = [{ sdt: vienas }];
      if (!d || !d.some(function (x) { var v = x.sdt && vald(x.sdt); return v && v.rusis === "dropDownList"; })) return;
      var src = "";
      d.forEach(function (x) { src += x.sdt ? "\u0001" + SDT.indexOf(x.sdt) + "\u0001" : x.t; });
      // šablono tekstas be punkto numerio (dokumento pusė - norm, kuri numerį nuima), valdikliai - šablonai
      var m = /^\s*(\d+(\.\d+)+(?=\s)|\d+(\.\d+)*\.)\s*/.exec(src); if (m) src = src.slice(m[0].length);
      var r = src.split(/\u0001(\d+)\u0001/).map(function (t, k) { return k % 2 ? slotas(SDT[+t]) : re(t); }).join("\\s*");
      try { leidziami[i] = new RegExp("^\\s*(?:\\d+(?:\\.\\d+)*\\.?\\s*)?" + r + "\\s*$"); } catch (e) { /* netinkamas šablonas - lieka vieta */ }
      // visa pastraipa - vienas sąrašas: jo variantai (artimiausias rodomas kaip formos tekstas, kai įrašytas kitas)
      var v1 = d.length === 1 && d[0].sdt && vald(d[0].sdt);
      if (v1 && v1.rusis === "dropDownList") variantai[i] = v1.elementai.map(function (e) { return { t: String(e.tekstas).trim(), n: P_NORM(e.tekstas) }; });

    });
    // „Punktas netaikomas“ be šablono trynimo nurodymo (prekių SS 14.3-14.4; naujo darbuotojo patikra 2026-10-20, generatoriaus 5b žingsnis):
    // pasirinkus „Punktas ir N.N - N.N papunkčiai netaikomi.“ tie papunkčiai (toje pačioje langelio srityje, iš eilės po valdiklio) šalinami -
    // pasirenkama dalis; pasirinkus „Punktas netaikomas:“ pastraipoje gali likti tik „Punktas netaikomas.“ (be punkto teksto)
    var NT_RIBOS = /(\d+(?:\.\d+)+)\.?\s*[-\u2013]\s*(\d+(?:\.\d+)+)\.?\s+papunk(?:čiai|ciai) netaikomi/i, NT_DVITASKIS = /^(Punktas netaikomas|The clause does not apply)\s*:\s*$/i;
    var nrDalys = function (t) { return t.split(".").map(Number); };
    (Z.valdikliai || []).forEach(function (v) {
      if (!v || v.lygis !== "eilute" || v.i == null || !P[v.i]) return;
      var lt = v.stulpelis === "EN" ? (Z.valdikliai || []).filter(function (w) { return w.nr === v.pora; })[0] : v;
      ((lt && lt.elementai) || []).forEach(function (e) {
        var m = NT_RIBOS.exec(String(e.tekstas || "")); if (!m) return;
        var a = nrDalys(m[1]), b = nrDalys(m[2]), pref = a.slice(0, -1).join(".");
        if (pref !== b.slice(0, -1).join(".")) return;
        var tc = tevas(P[v.i], "tc"), nuo = null, iki = null;
        for (var j = v.i + 1; j < P.length && tevas(P[j], "tc") === tc; j++) {
          var t = tekstas(P[j]); if (!t) continue;
          var n = /^(\d+(?:\.\d+)+)\.?\s/.exec(t + " "), d = n && nrDalys(n[1]);
          if (!d || d.slice(0, -1).join(".") !== pref || d[d.length - 1] < a[a.length - 1] || d[d.length - 1] > b[b.length - 1]) break;
          if (nuo == null) nuo = j;
          iki = j;
        }
        if (nuo != null) blokai.push({ blokas: { nuo: nuo, iki: iki } });
      });
      (v.elementai || []).forEach(function (e) {
        var t = String(e.tekstas || "");
        if (!NT_DVITASKIS.test(t) || !leidziami[v.i]) return;
        try { leidziami[v.i] = new RegExp("(?:" + leidziami[v.i].source + ")|(?:^\\s*(?:\\d+(?:\\.\\d+)*\\.?\\s*)?" + re(t.replace(/\s*:\s*$/, ".")) + "\\s*$)"); } catch (x) { /* lieka šablono variantai */ }
      });
    });
    // Griežtos vietos (žemėlapio „grieztos_vietos“ - darbų pirkimo-pardavimo SS, 2026-10-12): pastraipa su pildomomis vietomis lyginama pagal
    // šabloną - nekintamas tekstas turi likti, o vietoje: „[A] / [B]“ - viena iš dviejų formuluočių, sakinys su vietomis (3.1 p. pratęsimas) -
    // yra (užpildytas) arba pašalintas, kita vieta - bet koks tekstas. Pastraipa, kurioje nekintamo teksto beveik nėra (antraštė, rekvizito
    // etiketė, lentelės langelis), lieka paprasta pildoma vieta.
    if (Z.grieztos_vietos) {
      var nf = function (t) { return String(t || "").replace(/[„“”"]/g, "\"").replace(/[\u2013\u2014]/g, "-").replace(/\u00a0/g, " ").replace(/ĮMONĖS PAVADINIMAS/g, "LITGRID AB").replace(/\s+/g, " ").toLowerCase(); };
      var rf = function (t) { return nf(t).replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s*"); };
      var PORA = /^\[([^\[\]]+)\]\s*\/\s*\[([^\[\]]+)\]$/, SKL = /\[[^\[\]]*\]/;
      var vietosRe = function (f) {
        var m = PORA.exec(f);
        if (m) return "(?:" + rf(m[1]) + "|" + rf(m[2]) + ")";
        if (!/^\[/.test(f) && SKL.test(f)) return "(?:" + f.split(/\[[^\[\]]*\]/).map(rf).join("[\\s\\S]+?") + ")?";
        return "[\\s\\S]*?";
      };
      var pagalI = {};
      (Z.pildomos || []).forEach(function (x) { if (x.i != null && x.tekstas) (pagalI[x.i] = pagalI[x.i] || []).push(x.tekstas); });
      Object.keys(pagalI).forEach(function (k) {
        var i = +k, p = P[i];
        if (!p || leidziami[i] || p.getElementsByTagNameNS(W, "sdt").length) return;
        var t = Array.prototype.map.call(p.getElementsByTagNameNS(W, "t"), function (q) { return q.textContent; }).join(""), uzimta = [], ok = true;
        pagalI[i].forEach(function (f) {
          var a = -1, nuo = 0;
          do { a = t.indexOf(f, nuo); nuo = a + 1; } while (a >= 0 && uzimta.some(function (u) { return a < u[1] && a + f.length > u[0]; }));
          if (a < 0) ok = false; else uzimta.push([a, a + f.length, f]);
        });
        if (!ok) return;
        uzimta.sort(function (x, y) { return x[0] - y[0]; });
        var pos = 0, src = "", fiks = "";
        uzimta.forEach(function (u) { src += rf(t.slice(pos, u[0])) + vietosRe(u[2]); fiks += t.slice(pos, u[0]); pos = u[1]; });
        src += rf(t.slice(pos)); fiks += t.slice(pos);
        if (fiks.replace(/[^A-Za-zĄ-ž0-9]/g, "").length < 15) return;
        ((global.GP_SUTARTIES_FORMA && global.GP_SUTARTIES_FORMA.VIETU_ATKARPOS) || []).forEach(function (a) {
          if (t.indexOf(a.frag) >= 0) src = "(?:" + src + "|" + t.replace(a.frag, a.tekstas).split("[...]").map(rf).join("[\\s\\S]*?") + ")";
        });
        try { leidziami[i] = new RegExp("^\\s*" + src + "\\s*$"); variantai[i] = [{ t: t.trim(), n: P_NORM(t) }]; } catch (e) { /* netinkamas šablonas - lieka vieta */ }
      });
    }
    // Tuščias laukas (pvz., sutarties pavadinimas po užrašo „Sutarties pavadinimas“) palyginime nematomas - užpildytą jį atpažįsta pagal
    // ankstesnę netuščią pastraipą (vietaPo: po jos pridėta pastraipa - užpildyta vieta)
    Object.keys(vieta).forEach(function (k) {
      if (!P[k] || tekstas(P[k])) return;
      for (var j = +k - 1; j >= 0; j--) if (tekstas(P[j])) { vietaPo[j] = 1; break; }
    });
    (Z.alternatyvos || []).forEach(function (a) {
      var v = a.variantai.reduce(function (s, x) { return s.concat(x); }, []).concat(a.skyrikliai || []);
      if (v.length) blokai.push({ blokas: { nuo: Math.min.apply(null, v), iki: Math.max.apply(null, v) } });
    });
    (Z.trynimo_nurodymai || []).concat(Z.salygos || []).forEach(function (x) {
      var tc = P[x.i] && tevas(P[x.i], "tc"), iki = x.i;
      if (tc) while (iki + 1 < P.length && tevas(P[iki + 1], "tc") === tc) iki++;
      blokai.push({ blokas: { nuo: x.i, iki: iki } });
    });
    // Rangos SS (2026-10-10): „//“ neprivalomi punktai (su tuščia pastraipa po jų), nurodymų blokai, priedas paskutiniame
    // skyriuje su priedų sąrašo eilute - pasirenkamos dalys; „//“ nurodymai šalinami; po esminių sąlygų užrašo - įrašytos sąlygos
    (Z.salyginiai || []).forEach(function (b) {
      var visos = b.dalys.reduce(function (s, x) { return s.concat(x); }, []);
      var iki = Math.max.apply(null, visos);
      blokai.push({ blokas: { nuo: b.i, iki: Z.pastraipos[iki + 1] === "" ? iki + 1 : iki } });
      b.dalys.forEach(function (d) { blokai.push({ blokas: { nuo: Math.min.apply(null, d), iki: Math.max.apply(null, d) } }); });
      if (/^esmin/.test(b.id)) visos.forEach(function (i) { if (/:$/.test(String(Z.pastraipos[i] || ""))) vietaPo[i] = 1; });
    });
    (Z.nurodymu_blokai || []).forEach(function (b) { [b.i].concat(b.apima).forEach(function (i) { salinama[i] = 1; }); });
    // šablono variantas, kurio generatorius nesiūlo (projektavimo paslaugų SS 3.1 „arba“) - pasirenkama dalis: pašalinta - ne nukrypimas
    (Z.nesiulomi || []).forEach(function (b) { blokai.push({ blokas: { nuo: Math.min.apply(null, b.pastraipos), iki: Math.max.apply(null, b.pastraipos) } }); });
    // sakiniai, taikomi tik tam tikru atveju (rangos SS 3, 6, 8 p.): pašalinti arba pakeisti „Punktas netaikomas.“ - pasirenkama dalis
    (Z.neprivalomos || []).forEach(function (b) { blokai.push({ blokas: { nuo: Math.min.apply(null, b.pastraipos), iki: Math.max.apply(null, b.pastraipos) } }); });
    // sąrašo sąlyga „(ii) ...“ (AB „Amber Grid“ SS 7.1, 2026-11-06): pašalinus ankstesnę, likusi pernumeruojama „(i)“, o paskutinės
    // sakinys baigiasi tašku - tas pats tekstas su kitu ženklu ir galo skyryba - ne nukrypimas
    (Z.neprivalomos || []).forEach(function (b) {
      if (b.pastraipos.length !== 1) return;
      var i = b.pastraipos[0], p = P[i], t = p ? tekstas(p) : "", m = /^\((?:i{1,3}|iv)\)\s+/.exec(t);
      if (!m || leidziami[i] || p.getElementsByTagNameNS(W, "sdt").length) return;
      try {
        leidziami[i] = new RegExp("^\\s*(?:\\((?:i{1,3}|iv)\\)\\s*)?" + re(t.slice(m[0].length).replace(/[;.]\s*$/, "")) + "\\s*[;.]?\\s*$");
        variantai[i] = [{ t: t, n: P_NORM(t) }];
      } catch (e) { /* netinkamas šablonas - lieka pasirenkama dalis */ }
    });
    (Z.skyriai || []).forEach(function (k) {
      blokai.push({ blokas: { nuo: k.luzis, iki: k.iki } });
      (Z.priedai || []).filter(function (q) { return q.nr === k.priedas; }).forEach(function (q) { blokai.push({ blokas: { nuo: q.i, iki: q.i } }); });
    });
    return { vieta: vieta, vietaPo: vietaPo, salinama: salinama, leidziami: leidziami, variantai: variantai, blokai: blokai, beNuorodos: beNuorodos, suSalyga: suSalyga, beInkaro: beInkaro };
  }
  /* Ankstesnės patikros ataskaita - Word failas su customXml dalimi NS_ATASKAITA (žr. ataskaita()). */
  async function skaitykAtaskaita(buf) {
    if (!global.JSZip) return null;
    var zip;
    try { zip = await global.JSZip.loadAsync(buf); } catch (e) { return null; }
    var items = zip.file(/^customXml\/item\d+\.xml$/);
    for (var i = 0; i < items.length; i++) {
      var x = await items[i].async("string");
      if (x.indexOf(NS_ATASKAITA) < 0) continue;
      var d = new DOMParser().parseFromString(x, "application/xml"), r = d.documentElement;
      if (!r || r.namespaceURI !== NS_ATASKAITA) continue;
      var el = r.getElementsByTagNameNS(NS_ATASKAITA, "duomenys")[0];
      try {
        var j = JSON.parse(el ? el.textContent : "");
        if (j && j.versija === 1 && typeof j.sprendimai === "object") return j;
      } catch (e) { return { klaida: "ataskaitos duomenys neperskaitomi" }; }
    }
    return null;
  }

  /* ---------------------------------------------------------------- skaitymas */
  async function skaityk(failai) {
    var mano = ++B.eiga;
    var rez = await GP_BUSENA.vykdyk("#tkBusena", {
      tipas: "eiga", tekstas: "Skaitomi failai: " + failai.length, procentai: 5,
      klaidosPriesdelis: "Failų perskaityti nepavyko",
      kartoti: function () { skaityk(failai); },
      veiksmas: async function (signal, h) {
        if (failai.some(function (f) { return /\.(pdf|zip|adoc|asice|sce|asics|scs|bdoc|edoc)$/i.test(f.name); }) && cfg.pdf) { try { await cfg.pdf(); } catch (e) { /* PDF failams priežastį pasakys GP_DOK */ } }
        // Excel (kainų lentelė pakete; antras pilotas 2026-11-12: „neperskaityta“) - SheetJS įkeliama tik prireikus, kaip 1 žingsnyje
        if (failai.some(function (f) { return /\.(xlsx|xlsm|xls|ods|zip)$/i.test(f.name); }) && typeof global.kainBiblioteka === "function") { try { await global.kainBiblioteka(); } catch (e) { /* priežastį pasakys GP_DOK */ } }
        var n = 0, r;
        try {
          r = await GP_DOK.apdorok(failai, function (v) { n++; if (h && h.eiga) h.eiga(Math.min(80, 5 + n * 3), "Skaitoma: " + bazinis(v)); }, "lt", { pasilikti: ["docx"] });
        } catch (e) {
          if (/central directory|zip/i.test(String(e && e.message))) throw new Error("ZIP archyvo atidaryti nepavyko - jis sugadintas arba tai ne ZIP failas. Atsisiųskite paketą iš naujo arba įkelkite failus atskirai.");
          throw e;
        }
        if (h && h.eiga) h.eiga(85, "Lyginama su formomis");
        var docs = [], ankstesne = null, palyg = {};
        for (var i = 0; i < r.docs.length; i++) {
          var d = r.docs[i];
          if (d.buf) {
            var at = await skaitykAtaskaita(d.buf);
            if (at && !at.klaida) { ankstesne = at; ankstesne.vardas = bazinis(d.name); d.buf = null; continue; }
            try {
              var pr = await P().skaityk(d.buf);
              // Kitos įmonės (AB „Amber Grid“) duomenys parengtame dokumente - ne nukrypimas nuo formos (2026-11-03, org-sablonai.js)
              // (pačios įmonės formai - AB „Amber Grid“ statybos rangos SS, 2026-11-06 - lyginamas originalus tekstas: ten jos duomenys yra formoje)
              var org = null;
              if (!pr.pasas && window.GP_ORG_SABLONAI && pr.pastraipos.some(function (p) { return GP_ORG_SABLONAI.atpazink(p.t); })) {
                org = pr.pastraipos.map(function (p) { return Object.assign({}, p); });
                pr.pastraipos.forEach(function (p) { var t = GP_ORG_SABLONAI.atgal(p.t, "amber-grid"); if (t !== p.t) { p.t = t; p.n = P().norm(t); } });
              }
              palyg[d.id] = { ps: pr.pastraipos, pasas: pr.pasas, psOrg: org };
            }
            catch (e) { palyg[d.id] = { klaida: e.message }; }
            // Word automatinės numeracijos punktai (rangos sutartys, 2026-10-10) - nuorodų patikrai tekstai su emuliuotais numeriais
            if (palyg[d.id].ps && global.GP_SUTARCIU_NUORODOS && global.GP_SUTARCIU_NUORODOS.tekstai) {
              try { var tn = await global.GP_SUTARCIU_NUORODOS.tekstai(d.buf); if (tn.wordNumeriu) palyg[d.id].psNr = tn.tekstai; } catch (e) { /* lieka be Word numerių */ }
            }
            d.buf = null;
          }
          docs.push(d);
        }
        if (!docs.some(function (d) { return (d.blocks || []).length; })) throw new Error(ankstesne
          ? "Įkelta tik ankstesnės patikros ataskaita - įkelkite ir tikrinamus pirkimo dokumentus."
          : "Iš įkeltų failų teksto perskaityti nepavyko - patikra neatlikta. Patikrinkite, ar tai pirkimo dokumentai (ne skenuoti PDF).");
        try { await gaukIndeksa(); indeksoKlaida = null; } catch (e) { indeksoKlaida = e.message; }
        return { docs: docs, ankstesne: ankstesne, palyg: palyg };
      }
    });
    if (!rez.ok && !rez.atsaukta) statistika("klaida", 0);
    if (!rez.ok || mano !== B.eiga) return;
    var senas = B;
    B = nauja(); B.eiga = senas.eiga;
    B.docs = rez.reiksme.docs; B.ankstesne = rez.reiksme.ankstesne; B.palyg = rez.reiksme.palyg; B.laikas = new Date();
    GP_BUSENA.rodyk("#tkBusena", { tipas: "gerai", tekstas: "Perskaityta failų: " + B.docs.length + "." + (B.ankstesne ? " Ankstesnės patikros ataskaita: " + B.ankstesne.vardas + "." : "") });
    atpazinkFormas();
    tikrinkParengti();
    await lyginkVisus();
    $("tkRezultatai").hidden = false;
    piesk();
    statistika("pavyko", B.docs.length);
    $("tkH").focus();
  }
  // Naudojimosi statistika (tik su sutikimu): rezultatas, dokumentų ir radinių skaičiai pagal lygį - be failų, vardų ir radinių turinio
  function statistika(rezultatas, dokumentai) {
    if (!global.GP_ANALITIKA) return;
    try {
      var sk = { kliutis: 0, nukrypimas: 0, tikrinti: 0 }, riba = function (n) { return Math.min(99, n); };
      (B.radiniai || []).forEach(function (r) { if (sk[r.lygis] != null) sk[r.lygis]++; });
      global.GP_ANALITIKA.ivykis("dokumentu_tikrinimas", rezultatas === "pavyko"
        ? { rezultatas: rezultatas, dokumentai: Math.max(1, riba(dokumentai)), kliutys: riba(sk.kliutis), nukrypimai: riba(sk.nukrypimas), patikrinkite: riba(sk.tikrinti) }
        : { rezultatas: rezultatas });
    } catch (e) {}
  }

  /* ---------------------------------------------------------------- formos atpažinimas ir palyginimas */
  function atpazinkFormas() {
    B.docs.forEach(function (d) {
      var x = B.palyg[d.id];
      if (!x || x.klaida || !x.ps) return;
      if (x.pasas) {
        var id = String(x.pasas.sablonas || "").replace(/_(GULSTI|METODIKA)$/, function (m, s) { return s === "METODIKA" ? "_SALYGOS" : ""; });
        x.siuloma = id; x.pagal = "pasas";
        x.gulscias = /_GULSTI$/.test(String(x.pasas.sablonas || ""));   // gulsčias priedas atskirame faile - ne pats dokumentas (2026-10-10)
        return;
      }
      if (!indeksas) return;
      var idf = P().identifikuok(x.ps, indeksas.formos);
      x.idf = idf.slice(0, 3);
      if (idf[0] && idf[0].balas >= ATPAZINIMO_RIBA && (!idf[1] || idf[0].balas - idf[1].balas >= ATPAZINIMO_SKIRTUMAS)) { x.siuloma = idf[0].id; x.pagal = "atpazinta"; x.klausti = kitosImonesDokumentas(x, idf[0]); }
    });
  }
  /* Dokumente - kitos įmonės (AB „Amber Grid“) duomenys, LITGRID AB kodo nėra (bendrame pirkime yra abu), o atpažinta forma - LITGRID AB */
  function kitosImonesDokumentas(x, forma) {
    var ir = formosIrasas(forma.id) || {};
    if (!x.psOrg || ir.imone || forma.balas >= KITOS_IMONES_NUO) return "";
    var t = x.psOrg.map(function (p) { return p.t; }).join(" ");
    if (t.indexOf(GP_ORG.pagalId("litgrid").jarKodas) >= 0) return "";
    return GP_ORG.pagalId(GP_ORG_SABLONAI.atpazink(t)).pavadinimas;
  }
  function pasirinktaForma(d) {
    var x = B.palyg[d.id];
    if (!x || !x.ps) return "";
    return B.formos[d.id] !== undefined ? B.formos[d.id] : x.klausti ? "" : (x.siuloma || "");
  }
  // dar neatsakyta, ar kitos įmonės dokumentą lyginti su LITGRID forma
  function laukiaKlausimo(d) { var x = B.palyg[d.id]; return !!(x && x.klausti && B.formos[d.id] === undefined); }
  async function lyginkVisus() {
    for (var i = 0; i < B.docs.length; i++) await lygink(B.docs[i]);
    surinkRadinius();
  }
  async function lygink(d) {
    var x = B.palyg[d.id];
    if (!x || !x.ps) return;
    x.rez = null; x.klaidaLyg = null; x.forma = pasirinktaForma(d);
    if (!x.forma) return;
    var pagalPasa = x.pasas && B.formos[d.id] === undefined;
    try {
      var f = null;
      if (indeksas && indeksas.formos[x.forma]) f = await gaukForma(x.forma);
      else if (!pagalPasa) throw new Error("formos " + x.forma + " įrankyje nėra");
      x.wordNumeracija = !!(f && f.wordNumeracija);
      if (pagalPasa) {
        x.rez = P().pagalPasa(x.pasas, x.ps, f ? f.ps : []);
        var dab = indeksas && indeksas.formos[x.forma] && indeksas.formos[x.forma].dabartine;
        x.pasoVersija = !x.pasas.forma ? "" : (dab && x.pasas.forma === dab ? "dabartine" : "kita");
      } else {
        var ir = indeksas.formos[x.forma];
        var naujos = {}; (ir.sutartis ? ir.naujos || [] : []).forEach(function (h) { naujos[h] = 1; });   // formu-versijos.json „naujos“ - pagal versijas
        var dps = ir.imone && x.psOrg ? x.psOrg : x.ps;   // pasirašymas per CVP IS (2027-01-02) - ne nukrypimas nuo formos
        x.rez = P().lygink(!ir.sutartis && global.GP_PASIRASYMAS ? global.GP_PASIRASYMAS.formai(f.ps, dps, P().norm) : f.ps, dps, { zemelapis: f.zem, kitosVersijos: P().kitosVersijos(ir.sutartis ? ir.kitos : ir), sutartis: !!ir.sutartis, naujos: naujos,
                                                                         versijos: formosRedakcijos(ir) });
      }
      x.pagalPasa = pagalPasa;
      // Citata - tikras dokumento tekstas (trečias pilotas 2026-11-20, P3-A6): bendro LITGRID AB ir AB „Amber Grid“ dokumento pastraipos lyginamos
      // su forma, kurioje AB „Amber Grid“ duomenys grąžinti į šablono žymas, bet žmogui rodoma „AB „AMBER GRID“ – Eur be PVM“, ne „ĮMONĖS PAVADINIMAS ...“
      if (x.psOrg && x.rez && x.rez.pakeitimai) {
        var orig = {};
        x.ps.forEach(function (p, i) { if (x.psOrg[i] && x.psOrg[i].t !== p.t) orig[p.t] = x.psOrg[i].t; });
        x.rez.pakeitimai.forEach(function (pk) { if (pk.dok && orig[pk.dok] != null) pk.dok = orig[pk.dok]; });
      }
    } catch (e) { x.klaidaLyg = e.message; }
  }

  /* ---------------------------------------------------------------- parengtis ir radiniai */
  /* Sutarties dokumento vaidmuo pagal atpažintą ar pasirinktą formą (2026-10-09): sugeneruoto failo vardas („..._Sutarties-SS_...“) ar
     rengėjo pavadinimas sutarties gali neįvardyti - tada privalomų sutarties elementų patikra jo nerastų. Naudotojo pasirinktas vaidmuo - pirmesnis. */
  function vaidmenysSuFormomis() {
    var v = {};
    (B.docs || []).forEach(function (d) {
      var x = B.palyg[d.id], f = laukiaKlausimo(d) ? x.siuloma : pasirinktaForma(d);
      // sutarties specialiųjų sąlygų priedas atskirame gulsčiame faile (rangos SS etapų priedas) - priedas, ne sutarties sąlygos
      if (x && x.gulscias && B.formos[d.id] === undefined && /_(SS|BS)$/.test(f)) v[d.id] = "priedas";
      else if (/_SS$/.test(f)) v[d.id] = "sutartis"; else if (/_BS$/.test(f)) v[d.id] = "sutartis_bendrosios";
      else if (/_SS\d+$/.test(f)) v[d.id] = "priedas";   // sutarties specialiųjų sąlygų priedas su sava forma (projektavimo paslaugų SS 3 priedas)
      // pirkimo sąlygų formos pagal atpažintą formą ar generavimo pasą (pilotas 2026-11-10: G-Procure sugeneruotas paketas buvo „Kita“ ir
      // „Pakete neradau: Pasiūlymo forma“, nors greta rodyta „Pagal generavimo pasą (AK_LT_PASIULYMAS)“)
      else if (/_SPS$|_SALYGOS$/.test(f)) v[d.id] = "sps"; else if (/_BPS$/.test(f)) v[d.id] = "bps";
      else if (/_PASIULYMAS$/.test(f)) v[d.id] = "pasiulymas"; else if (/_PARAISKA$/.test(f)) v[d.id] = "paraiska";
      else if (/^PRIEDAI_|_(PASALINIMAS|KVALIFIKACIJA|SUTARTYS|SPECIALISTAI|SUBTIEKEJAS|IDARBINTAS|METODIKA)$/.test(f)) v[d.id] = "priedas";
    });
    Object.keys(B.vaidmenys).forEach(function (id) { v[id] = B.vaidmenys[id]; });
    return v;
  }
  /* NZIA 25 str. ir kibernetinio saugumo nuostatos parengtame pakete (trečias pilotas 2026-11-20, P3-B1/B5): iki tol grupė veikė tik generuojant -
     paskelbto ar kito rengėjo paketo patikrinti nebuvo galima. Klausimai - tie patys kaip 1 žingsnyje (GP_KIBER.KLAUSIMAI, GP_NZIA), atsakymai -
     tik šiame puslapyje; būdas, objektas ir pirkimo vykdytojas - iš kortelės, o be jos - iš skelbimo. Neatsakius - grupės nėra. */
  var NK_OBJ = { prekes: "prekes", paslaugos: "paslaugos", paslaugos_it: "paslaugos", darbai: "darbai" };
  function nkKontekstas() {
    var kk = cfg.kortele ? cfg.kortele() : null, sk = B.rez && B.rez.faktai && B.rez.faktai.skelbimas, L = sk && sk.laukai || {};
    var rv = function (x) { return x && x.reiksme != null ? x.reiksme : null; };
    return { budas: (kk && kk.budas) || rv(L.budas) || "", objektas: NK_OBJ[(kk && kk.objektas) || rv(L.objektas) || ""] || null, org: (kk && kk.vykdytojas) || rv(L.vykdytojas) || null };
  }
  /* Kibernetinio saugumo atsakymai (2026-11-20): šiame puslapyje pažymėtas - pirmesnis, kitaip - pirkimo kortelės (kiberIrt, kiberSkaitmeniniai,
     kiberKritinis). `is` - kurie atsakymai paimti iš kortelės (rodoma prie klausimo). */
  function nkAts() {
    var kk = cfg.kortele ? cfg.kortele() : null, a = {}, is = {};
    [["irt", "kiberIrt"], ["skaitmeniniai", "kiberSkaitmeniniai"], ["kritinis", "kiberKritinis"]].forEach(function (x) {
      var v = B.nk[x[0]], kv = kk && (kk[x[1]] === "taip" || kk[x[1]] === "ne") ? kk[x[1]] : null;
      a[x[0]] = v || kv || null; if (!v && kv) is[x[0]] = true;
    });
    ["nzia", "kat", "s3", "bat"].forEach(function (x) { a[x] = B.nk[x]; });
    a.is = is;
    return a;
  }
  function nkPrivalomos() {
    var a = nkAts(), c = nkKontekstas(), out = [];
    if (!a.irt && !a.skaitmeniniai && !a.nzia) return null;
    if (global.GP_NZIA && a.nzia && GP_NZIA.tarptautinis(c.budas)) {
      var r = GP_NZIA.vertink({ budas: c.budas, objektas: c.objektas, technologija: a.nzia, kategorijos: a.kat, salygos3: a.s3, baterijos: a.bat });
      if (r && (r.busena === "taikoma" || r.busena === "neaisku")) r.salygos.forEach(function (x) { out.push({ id: x.id, saltinis: "nzia", kur: x.tikrinti || "sutartis", pav: x.pav, cit: x.cit, zodziai: x.zodziai || "" }); });
    }
    if (global.GP_KIBER && (a.irt || a.skaitmeniniai)) {
      var kb = GP_KIBER.parink({ irt: a.irt, skaitmeniniai: a.skaitmeniniai, kritinis: a.kritinis, org: c.org });
      ["sps", "sutartis", "ts"].forEach(function (g) { kb.grupes[g].filter(function (x) { return g !== "ts" || x.zodziai; }).forEach(function (x) { out.push({ id: x.id, saltinis: "kiber", kur: g, pav: x.tekstas, cit: x.cit, zodziai: x.zodziai || "" }); }); });
    }
    return out;
  }
  function nkHtml() {
    if (!global.GP_KIBER && !global.GP_NZIA) return "";
    var a = nkAts(), c = nkKontekstas(), radijas = function (vardas, reiksme, ets) {
      return '<span class="opts" role="radiogroup" aria-labelledby="' + vardas + '-k">' + ets.map(function (e) {
        return '<label class="opt"><input type="radio" name="' + vardas + '" value="' + e[0] + '" data-tk-nk="' + vardas + '"' + (reiksme === e[0] ? " checked" : "") + "> " + esc(e[1]) + "</label>";
      }).join("") + "</span>";
    };
    var TN = [["taip", "Taip"], ["ne", "Ne"]], h = "";
    var kb = global.GP_KIBER ? GP_KIBER.parink({ irt: a.irt, skaitmeniniai: a.skaitmeniniai, kritinis: a.kritinis, org: c.org }) : null;
    if (global.GP_KIBER) {
      var isK = function (x) { return a.is[x] ? ' <span class="cite">- atsakyta pirkimo kortelėje</span>' : ""; };
      h += '<div class="tk-nk-q"><div class="t" id="tknk-irt-k">' + esc(GP_KIBER.KLAUSIMAI[0].tekstas) + isK("irt") + "</div>" + radijas("tknk-irt", a.irt, TN) + "</div>";
      h += '<div class="tk-nk-q"><div class="t" id="tknk-sk-k">' + esc(GP_KIBER.KLAUSIMAI[1].tekstas) + isK("skaitmeniniai") + "</div>" + radijas("tknk-sk", a.skaitmeniniai, TN) + "</div>";
      if (kb && kb.kritinisKlausiamas) h += '<div class="tk-nk-q"><div class="t" id="tknk-krit-k">' + esc(GP_KIBER.KLAUSIMAI[2].tekstas) + isK("kritinis") + "</div>" + radijas("tknk-krit", a.kritinis, TN) + "</div>";
    }
    if (global.GP_NZIA) {
      if (!GP_NZIA.tarptautinis(c.budas)) h += '<p class="cite">Poveikio klimatui neutralizavimo pramonės akto 25 straipsnio sąlygos tikrinamos tik tarptautiniam pirkimui' +
        (c.budas ? "" : " - pirkimo būdas nežinomas: pasirinkite pirkimo kortelę arba įkelkite skelbimą") + ".</p>";
      else {
        h += '<div class="tk-nk-q"><div class="t" id="tknk-nzia-k">Ar į pirkimo dalyką įtrauktos nulinio balanso technologijos?</div>' +
          radijas("tknk-nzia", a.nzia, [["taip", "Taip"], ["ne", "Ne"], ["neaisku", "Neaišku - įvertins teisės specialistas"]]) + "</div>";
        if (a.nzia === "taip" || a.nzia === "neaisku") {
          h += '<div class="tk-nk-q"><div class="t" id="tknk-kat-k">Kurios technologijos?</div><span class="opts" role="group" aria-labelledby="tknk-kat-k">' +
            GP_NZIA.TECHNOLOGIJOS.map(function (x) { return '<label class="opt"><input type="checkbox" value="' + x.k + '" data-tk-nk="tknk-kat"' + (a.kat.indexOf(x.k) >= 0 ? " checked" : "") + "> " + esc(x.pav.charAt(0).toUpperCase() + x.pav.slice(1)) + "</label>"; }).join("") + "</span></div>";
          if (c.objektas === "darbai") h += '<div class="tk-nk-q"><div class="t" id="tknk-s3-k">Kurios darbų sutarties sąlygos taikomos (bent viena)?</div><span class="opts" role="group" aria-labelledby="tknk-s3-k">' +
            Object.keys(GP_NZIA.SALYGOS3).map(function (x) { return '<label class="opt"><input type="checkbox" value="' + x + '" data-tk-nk="tknk-s3"' + (a.s3.indexOf(x) >= 0 ? " checked" : "") + "> " + esc(GP_NZIA.SALYGOS3[x].pav) + "</label>"; }).join("") + "</span></div>";
          if (GP_NZIA.priklausomybe(a.kat).length) h += '<div class="tk-nk-q"><div class="t" id="tknk-bat-k">Ar pirkimo dalyke yra produktų, kuriems Komisija nustatė didelę priklausomybę: ' +
            esc(GP_NZIA.priklausomybe(a.kat).map(function (x) { return x.pav; }).join("; ")) + "?</div>" + radijas("tknk-bat", a.bat, TN) + "</div>";
        }
      }
    }
    var kiek = nkPrivalomos();
    return '<details class="tk-nk" id="tkNk"' + (B.nkAtverta ? " open" : "") + '><summary>Kibernetinio saugumo ir Poveikio klimatui neutralizavimo pramonės akto nuostatos (neprivaloma)' +
      (kiek ? " - tikrinama: " + kiek.length : "") + "</summary>" +
      '<p class="cite">Atsakius, patikra ieško šių nuostatų pirkimo sąlygose, sutartyje, techninėje specifikacijoje ir prieduose (grupė „NZIA ir kibernetinis saugumas“). ' +
      "Ieškoma raktinių žodžių - turinio atitiktis nevertinama. Atsakymai neišsaugomi.</p>" + h + "</details>";
  }
  function tikrinkParengti() {
    if (!B.docs) return;
    var o = { docs: B.docs, vaidmenys: vaidmenysSuFormomis(), kortele: cfg.kortele ? cfg.kortele() : null, kalba: "lt", vpt: B.vpt, vptPriezastis: B.vptPriezastis };
    B.rez = GP_PARENGTIS.patikrink(o);                 // pirmas kartas - faktai (skelbimo būdas, objektas) NZIA klausimams
    var pr = nkPrivalomos();
    if (pr) { o.privalomos = pr; B.rez = GP_PARENGTIS.patikrink(o); }
  }
  /* Palyginimas su CVP IS duomenimis (2026-12-14, penktas pilotas): TIK paspaudus mygtuką į G-Procure serverį siunčiamas pirkimo numeris
     (skelbimo arba kortelės) - dokumentai lieka naršyklėje. Nepavykus - patikra lieka „nepatikrinta“ su priežastimi. */
  function vptNumeris() {
    var k = cfg.kortele ? cfg.kortele() : null, L = B.rez && B.rez.faktai && B.rez.faktai.skelbimas && B.rez.faktai.skelbimas.laukai || {};
    var nr = String((L.cvpisNr && L.cvpisNr.reiksme) || (k && k.cvpisNr) || "").trim();
    return /^\d{5,9}$/.test(nr) ? nr : "";
  }
  function vptHtml() {
    var nr = global.GP_VPT ? vptNumeris() : "";
    if (!nr) return "";
    return '<p class="tk-saltinis"><button type="button" class="sec" id="tkVpt">' + (B.vpt ? "Palyginti iš naujo" : "Palyginti su CVP IS duomenimis") + "</button> " +
      (B.vpt ? "Palyginta su CVP IS pirkimo " + esc(B.vptNr) + " duomenimis (terminas, sutarties trukmė, pasiūlymo galiojimas)."
        : "Terminas, sutarties trukmė ir pasiūlymo galiojimas. Į G-Procure serverį siunčiamas tik pirkimo numeris " + esc(nr) + ".") + "</p>";
  }
  async function palyginkVpt() {
    var nr = vptNumeris(), mano = B;
    if (!nr) return;
    var rez = await GP_BUSENA.vykdyk("#tkVptBusena", { tipas: "eiga", tekstas: "Gaunami CVP IS duomenys", klaidosPriesdelis: "CVP IS duomenų gauti nepavyko",
      kartoti: palyginkVpt,
      veiksmas: async function (signal) {
        var r = await GP_VPT.pirkimas(nr, { signal: signal });
        if (r.ok) return r;
        if (r.rusis === "nera") return r;
        throw new Error(r.rusis === "neikelta" ? "serverio duomenys dar ruošiami, pabandykite vėliau" : "nėra ryšio su G-Procure serveriu");
      } });
    if (mano !== B || !rez.ok) return;
    var r = rez.reiksme;
    B.vpt = r.ok ? r.pirkimas : null; B.vptNr = nr;
    B.vptPriezastis = r.ok ? "" : "pirkimo " + nr + " VPT paskelbtuose CVP IS duomenyse dar nėra (jie atnaujinami kas 6 val.)";
    GP_BUSENA.rodyk("#tkVptBusena", r.ok ? { tipas: "gerai", tekstas: "Palyginta su CVP IS duomenimis" } : { tipas: "tuscia", tekstas: "Nepalyginta: " + B.vptPriezastis + ". " + (GP_VPT.beSkelbimo ? GP_VPT.beSkelbimo("lt") : "") });
    tikrinkParengti(); surinkRadinius(); piesk();
    var m = $("tkVpt"); if (m) m.focus();
  }
  function parengtiesRaktas(r) {
    var c = (r.vietos || []).map(function (v) { return v.citata || ""; }).join("|");
    return "P" + P().maisa(r.id + "|" + (c || r.tekstas || ""));
  }
  /* Sutarties nuorodos (2026-10-09, GP_SUTARCIU_NUORODOS): pakete - sutarties specialiosios ir (ar) bendrosios sąlygos (atpažinta forma arba
     vaidmuo); kiekviena nuoroda į punktą ar priedą turi rodyti į esamą tos sutarties punktą ar priedą. Tik Word (DOCX) tekstas: numeriai
     tekste arba (nuo 2026-10-10, rangos sutartys) Word automatinės numeracijos punktai su emuliuotais numeriais; kitaip - nepatikrinta. */
  function sutartiesDokai() {
    var tip = function (d) {
      var x = B.palyg[d.id] || {}, f = x.forma || "", v = vaidmuo(d);
      if (x.gulscias && x.pagalPasa) return null;   // atskiras gulsčias priedas - nuorodos tikrinamos pačiose sąlygose
      return /_SS$/.test(f) || (!f && v === "sutartis") ? "SS" : /_BS$/.test(f) || (!f && v === "sutartis_bendrosios") ? "BS" : null;
    };
    var o = {};
    (B.docs || []).forEach(function (d) { var t = tip(d); if (t && !o[t]) o[t] = d; });
    return o;
  }
  function sutartiesNuorodos() {
    if (!global.GP_SUTARCIU_NUORODOS || !B.docs) return null;
    var D = sutartiesDokai();
    if (!D.SS && !D.BS) return null;
    // punktų numeriai tekste: „5.2.“ ir vieno lygio „24.“ (rangos SS punktai 1-29)
    var nr = function (t) { return t ? t.filter(function (x) { return /^\s*(\d+\.\d+|\d+\.(?!\d))/.test(x); }).length : 0; };
    var tekstai = function (d) {
      var x = d && B.palyg[d.id], t = x && x.ps ? x.ps.map(function (y) { return y.t; }) : null;
      return t && x.psNr && (x.wordNumeracija || nr(t) < 20) ? x.psNr : t;   // Word numeracijos forma (rangos) - visada su Word numeriais
    };
    var T = { BS: tekstai(D.BS), SS: tekstai(D.SS) }, maz = ["BS", "SS"].filter(function (k) { return D[k] && !T[k]; });
    if (maz.length || ["BS", "SS"].some(function (k) { return T[k] && nr(T[k]) < 20; }))
      return { D: D, priezastis: maz.length ? "su sutarties tekstu tikrinamas tik Word (DOCX) failas" : "punktų numeriai ne tekste (Word automatinė numeracija) - nuorodų patikrinti negalima" };
    var r = global.GP_SUTARCIU_NUORODOS.tikrink({ bs: T.BS, ss: T.SS });
    r.D = D;
    return r;
  }
  function surinkRadinius() {
    var out = [], rz = B.rez;
    var sn = B.sutNuorodos = sutartiesNuorodos();
    if (sn && sn.radiniai) sn.radiniai.forEach(function (x) {
      var d = sn.D[x.dok];
      out.push({ raktas: "N" + P().maisa([x.dok, x.nr, x.citata].join("|")), lygis: "tikrinti", grupe: "Sutarties nuorodos",
                 tekstas: (x.netaikomas ? "Nuoroda į Nr. " + x.nr + " priedą, kuris specialiųjų sąlygų priedų sąraše pažymėtas kaip netaikomas"
                   : x.rusis === "priedas" ? "Nuoroda į Nr. " + x.nr + " priedą, kurio specialiųjų sąlygų priedų sąraše nėra" : "Nuoroda į " + x.nr + " punktą, kurio sutartyje nėra") +
                   (x.dok === "BS" ? " (bendrosios sąlygos)" : " (specialiosios sąlygos)"),
                 pastaba: "Patikrinkite, ar punktas nepašalintas ar nepernumeruotas; nuoroda turi rodyti į esamą sutarties punktą ar priedą.",
                 vietos: [{ dok: d.id, failas: bazinis(d.name), vieta: "", citata: x.citata }], teise: [], kilme: "nuorodos" });
    });
    if (rz) {
      rz.radiniai.forEach(function (r) { out.push({ id: r.id, dok: r.dok, raktas: parengtiesRaktas(r), lygis: r.lygis, grupe: GP_PARENGTIS.grupesPav(r.grupe, "lt"), tekstas: r.tekstas, pastaba: r.pastaba, vietos: r.vietos || [], teise: r.teise || [], kilme: "parengtis" }); });
      if (rz.taisykles) rz.taisykles.radiniai.forEach(function (r) {
        if (r.lygis === "gerai") return;
        out.push({ id: "t:" + r.id, raktas: parengtiesRaktas(r), lygis: r.lygis, grupe: "Taisyklės", tekstas: r.tekstas, pastaba: r.pastaba, vietos: [], teise: r.teise || [], kilme: "taisykles" });
      });
    }
    B.docs.forEach(function (d) {
      var x = B.palyg[d.id];
      if (!x || !x.rez) return;
      x.rez.pakeitimai.forEach(function (p, k) {
        if (p.rusis !== "nukrypimas") return;
        var cit = p.dok || p.forma;
        out.push({ id: "palyginimas", raktas: P().raktas(p, x.forma), lygis: "nukrypimas", grupe: (x.pagalPasa ? "Po generavimo" : "Palyginimas su forma") + (p.skyrius ? " · " + p.skyrius : ""),
                   tekstas: (x.pagalPasa ? OP_PASAS : OP)[p.op], vietos: [{ dok: d.id, failas: bazinis(d.name), vieta: "", citata: "" }],
                   teise: [], kilme: "palyginimas", docId: d.id, k: k, p: p, svarbus: p.svarbus, citata: cit });
      });
    });
    // Tas pats radinys keliuose dokumentuose (pvz., tas pats nukrypimas dviejuose failuose) - viena kortelė su visomis vietomis
    var pagal = {}, sujungta = [];
    out.forEach(function (r) {
      if (pagal[r.raktas]) { pagal[r.raktas].vietos = pagal[r.raktas].vietos.concat(r.vietos); return; }
      pagal[r.raktas] = r; sujungta.push(r);
    });
    // nukrypimai - pagal dokumentą (rodomi grupėmis), dokumente - jautrios sritys pirmiau
    var eil = {}; B.docs.forEach(function (d, i) { eil[d.id] = VAIDMENU_TVARKA.indexOf(vaidmuo(d)) * 1000 + i; });
    sujungta.sort(function (a, b) { return TVARKA.indexOf(a.lygis) - TVARKA.indexOf(b.lygis) || (a.docId && b.docId ? eil[a.docId] - eil[b.docId] : 0) || (b.svarbus ? 1 : 0) - (a.svarbus ? 1 : 0); });
    B.radiniai = sujungta;
  }
  /* Rekomendacija (kvalifikacijos reikalavimas virš Metodikos įprastos ribos) - irgi su pagrindimu: Metodikos 7.3 p. pirkimo vykdytojas
     turi galėti motyvuotai pagrįsti kiekvieną reikalavimą ir jo reikšmę */
  function reikiaPagrindimo(r) { return r.lygis === "nukrypimas" || r.lygis === "kliutis" || r.lygis === "rekomendacija"; }
  function sprendimoBusena(r) {
    var s = B.sprendimai[r.raktas];
    if (!s) return "nespresta";
    if (s.s === "priimta" && reikiaPagrindimo(r) && !String(s.pagrindimas || "").trim()) return "be_pagrindimo";
    return "ispresta";
  }

  /* ---------------------------------------------------------------- patikrų sąrašas */
  function palyginimoPatikros() {
    var out = [];
    B.docs.forEach(function (d) {
      var v = vaidmuo(d), x = B.palyg[d.id], pav = "Palyginimas su forma: " + bazinis(d.name);
      var sut = v === "sutartis" || v === "sutartis_bendrosios";
      var aktualu = v === "sps" || v === "bps" || sut || (x && (x.siuloma || x.forma));
      if (!aktualu) return;
      if (!x) { out.push({ pav: pav, grupe: "Palyginimas su forma", busena: "nepatikrinta", pastaba: d.ext === "pdf" ? "PDF - su forma lyginamas tik Word (DOCX) failas" : "ne Word (DOCX) failas - su forma nelyginama" }); return; }
      if (x.klaida) { out.push({ pav: pav, grupe: "Palyginimas su forma", busena: "nepatikrinta", pastaba: "Word failo perskaityti nepavyko: " + x.klaida }); return; }
      if (!indeksas && !x.pasas) { out.push({ pav: pav, grupe: "Palyginimas su forma", busena: "nepatikrinta", pastaba: "formų rodyklė neįkelta (" + (indeksoKlaida || "nežinoma priežastis") + ")" }); return; }
      if (!x.forma) { out.push({ pav: pav, grupe: "Palyginimas su forma", busena: "nepatikrinta", pastaba: laukiaKlausimo(d) ? kitosImonesTekstas(x) + " - palyginti galite skiltyje „Svarbiausia“"
        : B.formos[d.id] === "" ? "pasirinkta nelyginti"
        : sut && sutarciuKlaida ? "sutarčių šablonų sąrašas neįkeltas (" + sutarciuKlaida + ")"
        : sut ? "sutarties forma neatpažinta - įrankyje yra sutarčių šablonai (prekių, paslaugų, projektavimo paslaugų, darbų pirkimo-pardavimo, statybos rangos, projektavimo ir statybos rangos, eksploatavimo darbų); jei tai viena iš jų (gal ankstesnė redakcija), pasirinkite ją „Pagal dokumentą“"
        : "forma neatpažinta - jei tai LITGRID forma, pasirinkite ją „Pagal dokumentą“" }); return; }
      if (x.klaidaLyg) { out.push({ pav: pav, grupe: "Palyginimas su forma", busena: "nepatikrinta", pastaba: x.klaidaLyg }); return; }
      var n = x.rez.statistika.nukrypimas;
      out.push({ pav: pav, grupe: "Palyginimas su forma", busena: n ? "radinys" : "gerai",
                 pastaba: (x.pagalPasa ? "pagal generavimo pasą" : formosPav(x.forma)) + (n ? " - nukrypimų: " + n : "") });
    });
    return out;
  }
  function kitosImonesTekstas(x) {
    return "dokumente nurodyta " + x.klausti + ", o panašiausia forma - LITGRID AB „" + formosPav(x.siuloma) + "“ (panašumas " + Math.round(x.idf[0].balas * 100) + " %)";
  }
  var TRUKSTA = { verte: "vertės", rezimas: "taikomo įstatymo", objektas: "objekto", budas: "būdo", paskelbimas: "paskelbimo datos", pasiulymuTerminas: "termino" };
  function trukstaTekstas(p) { var tr = (p.truksta || []).map(function (f) { return TRUKSTA[f] || f; }); return tr.length ? "trūksta: " + tr.join(", ") : ""; }
  function visosPatikros() {
    var rz = B.rez, out = [];
    if (rz) {
      rz.patikros.forEach(function (p) { out.push({ pav: p.pav, grupe: GP_PARENGTIS.grupesPav(p.grupe, "lt"), busena: p.busena, pastaba: p.pastaba || "" }); });
      if (rz.taisykles) rz.taisykles.patikros.forEach(function (p) {
        out.push({ pav: GP_TAISYKLES.patikrosPav(p.id, "lt"), grupe: "Taisyklės",
                   busena: p.busena === "radinys" || p.busena === "gerai" ? p.busena : p.busena === "truksta" ? "nepatikrinta" : p.busena,
                   pastaba: trukstaTekstas(p) });
      });
    }
    var sn = B.sutNuorodos;
    if (sn) out.push({ pav: "Sutarties nuorodos į punktus ir priedus", grupe: "Sutarties nuorodos",
      busena: sn.priezastis ? "nepatikrinta" : sn.radiniai.length ? "radinys" : "gerai",
      pastaba: sn.priezastis || ("nuorodų " + sn.nuorodu + (sn.radiniai.length ? ", į neegzistuojančius punktus ar priedus - " + sn.radiniai.length : "") +
        (sn.nepatikrinta.length ? "; pakete tik " + (sn.D.SS ? "specialiosios" : "bendrosios") + " sąlygos - nuorodų į kitą dokumentą nepatikrinta: " + sn.nepatikrinta.length : "")) });
    return out.concat(palyginimoPatikros());
  }

  /* ---------------------------------------------------------------- versijos (ankstesnė ataskaita) */
  function ankstesnisDok(d) {
    var A = B.ankstesne;
    if (!A || !A.dokumentai) return null;
    var x = B.palyg[d.id] || {};
    return A.dokumentai.find(function (a) { return a.sha256 && a.sha256 === d.sha256; })
      || A.dokumentai.find(function (a) { return x.forma && a.forma === x.forma && a.vaidmuo === vaidmuo(d); })
      || A.dokumentai.find(function (a) { return a.vardas === bazinis(d.name); }) || null;
  }
  function versijosPokyciai(d) {
    var a = ankstesnisDok(d), x = B.palyg[d.id];
    if (!a) return null;
    if (a.sha256 && a.sha256 === d.sha256) return { tas: true, a: a };
    if (!x || !x.ps || !a.pastraipos) return { a: a, nezinoma: true };
    var r = P().pagalPasa({ pastraipos: String(a.pastraipos).split(/\s+/).filter(Boolean) }, x.ps, []);
    var sk = { pakeista: 0, prideta: 0, pasalinta: 0, perkelta: 0 };
    r.pakeitimai.forEach(function (p) { sk[p.op]++; });
    return { a: a, sk: sk, pakeitimai: r.pakeitimai };
  }

  /* ---------------------------------------------------------------- piešimas */
  function teisesHtml(teise) {
    if (!teise || !teise.length) return "";
    return '<p class="tk-teise">Teisinis pagrindas: ' + teise.map(function (t) {
      return /^https?:\/\//.test(t.url || "") ? '<a href="' + esc(t.url) + '" target="_blank" rel="noopener">' + esc(t.cit) + "</a>" : esc(t.cit);
    }).join("; ") + "</p>";
  }
  function diffHtml(a, b) {
    return P().zodziai(a, b).map(function (s) {
      if (s.o === "=") return esc(s.t);
      if (s.o === "-") return '<del class="tk-del"><span class="sr-only">[pašalinta: </span>' + esc(s.t) + '<span class="sr-only">]</span></del>';
      return '<ins class="tk-ins"><span class="sr-only">[pridėta: </span>' + esc(s.t) + '<span class="sr-only">]</span></ins>';
    }).join("");
  }
  function pakeitimoTurinys(p, x) {
    if (p.op === "pakeista" && p.forma) return '<p class="tk-diff">' + diffHtml(p.forma, p.dok) + "</p>";
    if (p.op === "pakeista") return '<p class="tk-cit"><span class="tk-et">Dokumente:</span> ' + esc(kab(p.dok)) + "</p>";
    if (p.op === "pasalinta") return p.forma ? '<p class="tk-cit"><span class="tk-et">Formos tekstas:</span> <del class="tk-del">' + esc(p.forma) + "</del></p>" : '<p class="tk-cit">Po generavimo pašalinta pastraipa (generavimo pase - tik maiša, tekstas neišsaugotas).</p>';
    if (p.op === "prideta") return '<p class="tk-cit"><span class="tk-et">Dokumente:</span> <ins class="tk-ins">' + esc(p.dok) + "</ins></p>";
    return '<p class="tk-cit">' + esc(kab(p.dok || p.forma)) + "</p>";
  }
  function vietosHtml(vietos) {
    var v = (vietos || []).filter(function (x) { return x.failas || x.vieta || x.citata; });
    if (!v.length) return "";
    return '<ul class="tk-vietos" aria-label="Kur">' + v.map(function (x) {
      return "<li><b>" + esc(x.failas) + "</b>" + (x.vieta ? " · " + esc(x.vieta) : "") + (x.citata ? ': <span class="tk-cit-t">' + esc(kab(x.citata)) + "</span>" : "") + "</li>";
    }).join("") + "</ul>";
  }
  function sprendimoHtml(r) {
    var s = B.sprendimai[r.raktas] || null, id = "tkp-" + r.raktas;
    var h = '<div class="tk-spr" role="group" aria-label="Sprendimas">' + Object.keys(SPR).map(function (k) {
      return '<button type="button" class="sec" data-tk-spr="' + k + '" data-tk-r="' + r.raktas + '" aria-pressed="' + (s && s.s === k ? "true" : "false") + '">' + SPR[k] + "</button>";
    }).join("");
    if (r.kilme === "palyginimas") {
      h += '<button type="button" class="sec" data-tk-rodyti="' + r.docId + ':' + r.k + '">Rodyti palyginime</button>';
      if (r.p.forma) h += '<button type="button" class="sec" data-tk-kopijuoti="' + r.raktas + '">Kopijuoti formos tekstą</button>';
    }
    h += "</div>";
    if (s && s.s === "priimta") {
      var priv = reikiaPagrindimo(r);
      h += '<div class="tk-pagr"><label for="' + id + '">Pagrindimas' + (priv ? " (privalomas)" : " (neprivalomas)") + "</label>" +
           '<textarea id="' + id + '" rows="2" data-tk-pagr="' + r.raktas + '"' + (priv ? ' aria-required="true"' : "") + ">" + esc(s.pagrindimas || "") + "</textarea>" +
           (priv && !String(s.pagrindimas || "").trim() ? '<p class="tk-truksta" id="' + id + '-t">' + (r.lygis === "rekomendacija" ? "Įrašykite, kodėl reikalavimas pagrįstas" : "Įrašykite, kodėl nukrypimas priimtas") + " - be pagrindimo sprendimas nebaigtas.</p>" : "") + "</div>";
    }
    var A = B.ankstesne, as = A && A.sprendimai && A.sprendimai[r.raktas];
    if (as && !s) {
      h += '<p class="tk-ankst">Ankstesnėje patikroje (' + esc(A.data || "") + "): <b>" + esc(SPR[as.s] || as.s) + "</b>" + (as.pagrindimas ? " - " + esc(kab(as.pagrindimas)) : "") +
           ' <button type="button" class="sec" data-tk-palikti="' + r.raktas + '">Palikti šį sprendimą</button></p>';
    }
    return h;
  }
  function radinioHtml(r) {
    var naujas = B.ankstesne && B.ankstesne.radiniai && B.ankstesne.radiniai.indexOf(r.raktas) < 0;
    var bs = sprendimoBusena(r);
    var h = '<article class="tk-rad tk-rad--' + r.lygis + '" id="tkr-' + r.raktas + '" tabindex="-1" data-tk-busena="' + bs + '">' +
      '<div class="tk-rad-v"><span class="tk-zyma tk-zyma--' + r.lygis + '">' + esc(LYG[r.lygis] || r.lygis) + '</span><span class="tk-zyma">' + esc(r.grupe) + "</span>" +
      (r.svarbus ? '<span class="tk-zyma tk-zyma--svarbi">Jautri sritis</span>' : "") + (naujas ? '<span class="tk-zyma">Naujas nuo ankstesnės patikros</span>' : "") +
      (bs === "ispresta" ? '<span class="tk-zyma tk-zyma--sprendimas">' + esc(SPR[B.sprendimai[r.raktas].s]) + "</span>" : "") + "</div>" +
      '<p class="tk-rad-t">' + esc(r.tekstas) + "</p>";
    if (r.kilme === "palyginimas") h += pakeitimoTurinys(r.p, B.palyg[r.docId]);
    if (r.pastaba) h += '<p class="tk-rad-p">' + esc(r.pastaba) + "</p>";
    h += vietosHtml(r.vietos) + teisesHtml(r.teise) + sprendimoHtml(r) + "</article>";
    return h;
  }
  function santraukaHtml() {
    var sk = { kliutis: 0, nukrypimas: 0, tikrinti: 0, rekomendacija: 0, info: 0 };
    B.radiniai.forEach(function (r) { if (sk[r.lygis] != null) sk[r.lygis]++; });
    var pt = visosPatikros(), gerai = pt.filter(function (p) { return p.busena === "gerai"; }).length, nep = pt.filter(function (p) { return p.busena === "nepatikrinta"; }).length;
    var h = "";
    // Rekomendacijos (kvalifikacijos proporcingumas) - TVARKA eilėje, rodomos tik esant
    TVARKA.forEach(function (l) { if (l !== "rekomendacija" || sk[l]) h += '<li class="tk-s tk-s--' + l + '">' + LYG_DGS[l] + " <b>" + sk[l] + "</b></li>"; });
    h += '<li class="tk-s tk-s--gerai">Patikrinta <b>' + gerai + "</b> iš " + pt.length + "</li>";
    if (nep) h += '<li class="tk-s tk-s--nepatikrinta">Nepatikrinta <b>' + nep + "</b></li>";
    var spr = B.radiniai.filter(function (r) { return r.lygis !== "info"; }), isp = spr.filter(function (r) { return sprendimoBusena(r) === "ispresta"; }).length,
        bp = spr.filter(function (r) { return sprendimoBusena(r) === "be_pagrindimo"; }).length;
    h += '<li class="tk-s tk-s--spr">Sprendimai <b>' + isp + "</b> iš " + spr.length + (bp ? " (be pagrindimo: " + bp + ")" : "") + "</li>";
    return h;
  }
  function saltinisTekstas() {
    var k = cfg.kortele ? cfg.kortele() : null, rz = B.rez;
    return k ? "Palyginta su pirkimo kortele " + kab(k.pavadinimas || "?") + "."
      : rz && rz.faktai && rz.faktai.skelbimas ? "Kortelė nepasirinkta - taisyklės tikrintos pagal skelbimo duomenis."
      : "Kortelė nepasirinkta ir skelbimo pakete nėra - kortelės ir taisyklių patikros neatliktos.";
  }
  function grupeHtml(lygis, antraste) {
    var sar = B.radiniai.filter(function (r) { return r.lygis === lygis; });
    if (!sar.length) return "";
    var visi = B.rodytiVisus[lygis], rod = visi ? sar : sar.slice(0, MAX_RODOMA);
    var h = '<h3 class="tk-gr-h">' + esc(antraste) + " (" + sar.length + ")</h3>" + (PAAISKINIMAS[lygis] ? '<p class="tk-gr-p">' + PAAISKINIMAS[lygis] + "</p>" : "") + rod.map(radinioHtml).join("");
    if (sar.length > rod.length) h += '<button type="button" class="sec tk-dar" data-tk-dar="' + lygis + '">Rodyti dar ' + (sar.length - rod.length) + "</button>";
    return h;
  }
  /* Nukrypimai nuo formos - po vieną suskleistą grupę dokumentui; kai jų nedaug (iki MAX_RODOMA), grupės atvertos */
  function nukrypimaiHtml() {
    var sar = B.radiniai.filter(function (r) { return r.lygis === "nukrypimas"; });
    if (!sar.length) return "";
    var gr = [], m = {};
    sar.forEach(function (r) { if (!m[r.docId]) { m[r.docId] = { id: r.docId, r: [] }; gr.push(m[r.docId]); } m[r.docId].r.push(r); });
    return '<h3 class="tk-gr-h">Nukrypimai nuo standartinės formos (' + sar.length + ')</h3><p class="tk-gr-p">' + PAAISKINIMAS.nukrypimas + "</p>" + gr.map(function (g) {
      var d = B.docs.find(function (q) { return q.id === g.id; }), j = g.r.filter(function (r) { return r.svarbus; }).length;
      var atv = B.nukAtverti[g.id] !== undefined ? B.nukAtverti[g.id] : sar.length <= MAX_RODOMA;
      var rod = B.rodytiVisus[g.id] ? g.r : g.r.slice(0, MAX_RODOMA);
      return '<details class="tk-info tk-nuk" data-tk-nuk="' + esc(g.id) + '"' + (atv ? " open" : "") + "><summary>" + esc(bazinis(d.name)) + " - " + g.r.length + (j ? " (jautriose srityse - " + j + ")" : "") + "</summary>" + rod.map(radinioHtml).join("") +
        (g.r.length > rod.length ? '<button type="button" class="sec tk-dar" data-tk-dar="' + esc(g.id) + '">Rodyti dar ' + (g.r.length - rod.length) + "</button>" : "") + "</details>";
    }).join("");
  }
  /* Kitos įmonės dokumentai, su LITGRID forma dar nepalyginti: klausimas su mygtuku prie kiekvieno */
  function kitosImonesJuosta() {
    var dok = B.docs.filter(laukiaKlausimo);
    if (!dok.length) return "";
    return '<div class="tk-ankst-j tk-kita-imone" role="note"><b>Ar lyginti su LITGRID AB forma?</b> Šiuose dokumentuose nurodyta kita įmonė - ' + esc(B.palyg[dok[0].id].klausti) +
      ", todėl su forma jie dar nepalyginti: jos nuostatos gali skirtis sąmoningai. Kitos patikros atliktos.<ul>" + dok.map(function (d) {
        var x = B.palyg[d.id];
        return "<li>" + esc(bazinis(d.name)) + " - " + esc(formosPav(x.siuloma)) + " (panašumas " + Math.round(x.idf[0].balas * 100) + ' %) <button type="button" class="sec tk-maz" data-tk-lygink="' + esc(d.id) + '" aria-label="Palyginti su forma: ' + esc(bazinis(d.name)) + '">Palyginti</button></li>';
      }).join("") + "</ul></div>";
  }
  function ankstesnesJuosta() {
    var A = B.ankstesne;
    if (!A) return "";
    var raktai = {}; B.radiniai.forEach(function (r) { raktai[r.raktas] = 1; });
    var spr = Object.keys(A.sprendimai || {}), rodoma = spr.filter(function (k) { return raktai[k]; }).length;
    var nebera = (A.radiniai || []).filter(function (k) { return !raktai[k]; }).length;
    var nauji = B.radiniai.filter(function (r) { return (A.radiniai || []).indexOf(r.raktas) < 0; }).length;
    return '<div class="tk-ankst-j" role="note"><b>Ankstesnė patikra (' + esc(A.data || "") + ", " + esc(A.vardas || "") + "):</b> jos sprendimai rodomi prie " + rodoma + " iš " + spr.length +
      " radinių (patvirtinkite juos mygtuku „Palikti šį sprendimą“); naujų radinių - " + nauji + "; ankstesnių radinių, kurių nebėra, - " + nebera + ".</div>";
  }
  function svarbiausiaHtml() {
    var h = ankstesnesJuosta() + kitosImonesJuosta();
    var g = grupeHtml("kliutis", "Kliūtys - taisykite prieš tvirtindami ir skelbdami") + grupeHtml("tikrinti", "Patikrinkite") +
            grupeHtml("rekomendacija", "Rekomendacijos") + nukrypimaiHtml();
    h += g || '<p class="tk-tuscia">Kliūčių, nukrypimų nuo formos ir abejotinų vietų nerasta - atliktose patikrose pastabų nerasta (žr. „Visos patikros“, ko nepatikrinta).</p>';
    var info = B.radiniai.filter(function (r) { return r.lygis === "info"; });
    if (info.length) h += '<details class="tk-info"><summary>Informacija (' + info.length + ")</summary>" + info.map(radinioHtml).join("") + "</details>";
    return h;
  }
  function formosPasirinkimas(d, x) {
    var id = "tkf-" + d.id, dab = pasirinktaForma(d);
    var opt = '<option value="">Nelyginti su forma</option>';
    if (x.pasas) opt += '<option value="__pasas"' + (B.formos[d.id] === undefined ? " selected" : "") + ">Pagal generavimo pasą (" + esc(x.pasas.sablonas || "") + ")</option>";
    Object.keys((indeksas && indeksas.formos) || {}).sort().forEach(function (f) {
      var bal = (x.idf || []).find(function (q) { return q.id === f; });
      opt += '<option value="' + esc(f) + '"' + (!(x.pasas && B.formos[d.id] === undefined) && dab === f ? " selected" : "") + ">" + esc(formosPav(f)) + (bal ? " - panašumas " + Math.round(bal.balas * 100) + " %" : "") + "</option>";
    });
    return '<label for="' + id + '">Forma</label><select id="' + id + '" data-tk-forma="' + d.id + '">' + opt + "</select>";
  }
  function formosBusena(d, x) {
    if (!x) return d.ext === "pdf" ? "PDF - su forma lyginamas tik Word (DOCX) failas." : "";
    if (x.klaida) return "Word failo perskaityti nepavyko: " + x.klaida;
    if (!x.forma) {
      var v = vaidmuo(d), art = x.idf && x.idf[0];
      if (laukiaKlausimo(d)) return "Su forma nelyginta: " + kitosImonesTekstas(x) + ". Norėdami palyginti, pasirinkite formą sąraše.";
      if (B.formos[d.id] === "") return "Pasirinkta nelyginti su forma.";
      // Neatpažinta forma (2026-10-13, patikra su paskelbtais projektais: 8 iš 18 sutarčių projektų parengti pagal ankstesnes redakcijas ir
      // patys neatpažinti): atpažinimo riba nekeičiama, bet prie dokumento rodoma panašiausia forma ir pasakoma, kad tai gali būti
      // ankstesnė redakcija - pasirinkus formą, palyginimas parodo skirtumus nuo dabartinės
      var sutF = !!(art && (formosIrasas(art.id) || {}).sutartis);
      return (v === "sps" || v === "bps" || ((v === "sutartis" || v === "sutartis_bendrosios") && sutF && art.balas >= NEATPAZINTOS_NUO) || (art && art.balas >= 0.3)) && art
        ? "Forma neatpažinta. Panašiausia - " + formosPav(art.id) + " (panašumas " + Math.round(art.balas * 100) + " %); dokumentas gali būti parengtas pagal ankstesnę formos redakciją. " +
          "Jei tai ši forma - pasirinkite ją sąraše „Forma“: palyginimas parodys skirtumus nuo dabartinės redakcijos."
        : "Su standartine forma nelyginama: rodyklėje - LITGRID SPS, BPS ir DPS sąlygų formos bei sutarčių bendrosios ir specialiosios sąlygos" +
          (sutarciuKlaida ? " (sutarčių šablonų sąrašo įkelti nepavyko: " + sutarciuKlaida + ")" : "") + ". Jei tai viena iš jų - pasirinkite.";
    }
    if (x.klaidaLyg) return "Palyginti nepavyko: " + x.klaidaLyg;
    var s = x.rez.statistika;
    var kaip = x.pagalPasa ? "Sugeneruota šiuo įrankiu - lyginama pagal generavimo pasą (" + (x.pasas.data || "data nenurodyta") + (x.pasoVersija === "kita" ? "; sugeneruota iš ankstesnės formos versijos" : "") + ")"
      : (x.pagal === "atpazinta" && B.formos[d.id] === undefined ? "Forma atpažinta: " : "Forma pasirinkta: ") + formosPav(x.forma) +
        (x.idf && x.idf[0] && x.idf[0].id === x.forma ? " (panašumas " + Math.round(x.idf[0].balas * 100) + " %; siūloma - patikrinkite)" : "");
    return kaip + ". Pastraipų: nepakeistos " + s.vienodos + ", nukrypimai " + s.nukrypimas + ", leistini pakeitimai " + (s.neprivaloma + s.uzpildyta + s.techninis) + "." +
      redakcijosTekstas(x);
  }
  /* Su kokia formos redakcija lyginta (ketvirto piloto likučiai 2026-12-07, A10): visada - su dabartine; atpažinus ankstesnę redakciją - kuri ir
     kiek vėlesnių formos papildymų nelaikoma pašalintais; ankstesnės redakcijos tekstas be atpažintos redakcijos - kad papildymai gali būti rodomi
     kaip „Pašalinta“ */
  function redakcijosTekstas(x) {
    if (x.pagalPasa || !x.rez) return "";
    var r = x.rez;
    if (r.redakcija) return " Lyginama su dabartine forma; dokumentas parengtas pagal ankstesnę formos redakciją („" + r.redakcija + "“): jos tekstas ir G-Procure taisymai nukrypimais nelaikomi" +
      (r.velesniPapildymai ? ", vėlesni formos papildymai, kurių toje redakcijoje nebuvo (" + r.velesniPapildymai + "), - techniniuose pakeitimuose, ne „Pašalinta“" : "") + ". " +
      "Jei rengėjas pašalino pastraipą, kurią vėliau pataisė LITGRID ar G-Procure, palyginus to nustatyti negalima - tokias vietas (leistinuose pakeitimuose) peržiūrėkite.";
    if (r.senaVersija) return " Lyginama su dabartine forma; dokumente yra ankstesnės formos redakcijos teksto, bet redakcija neatpažinta: formos pastraipos, kurių dokumente nėra, " +
      "rodomos kaip „Pašalinta“, nors gali būti vėlesni formos papildymai.";
    return " Lyginama su dabartine forma.";
  }
  function dokumentaiHtml() {
    if (!B.docs) return "";
    var docs = B.docs.slice().sort(function (a, b) { return VAIDMENU_TVARKA.indexOf(vaidmuo(a)) - VAIDMENU_TVARKA.indexOf(vaidmuo(b)); });
    return docs.map(function (d) {
      var x = B.palyg[d.id], v = vaidmuo(d), id = "tkvm-" + d.id, vard = bazinis(d.name);
      var opt = GP_PARENGTIS.vaidmenys().map(function (r) { return '<option value="' + r + '"' + (r === v ? " selected" : "") + ">" + esc(GP_PARENGTIS.vaidmensPav(r, "lt")) + "</option>"; }).join("");
      var mano = B.radiniai.filter(function (r) { return (r.docId === d.id) || (r.vietos || []).some(function (q) { return q.dok === d.id; }); });
      var vp = versijosPokyciai(d), vh = "";
      if (vp) {
        if (vp.tas) vh = "Nuo ankstesnės patikros nepakeistas (tas pats failas).";
        else if (vp.nezinoma) vh = "Ankstesnėje patikroje - " + esc(vp.a.vardas) + "; pakeitimų suskaičiuoti negalima (ne Word failas).";
        else {
          vh = "Nuo ankstesnės patikros (" + esc(vp.a.vardas) + "): pakeista " + vp.sk.pakeista + ", pridėta " + vp.sk.prideta + ", pašalinta " + vp.sk.pasalinta + " pastraipų" + (vp.sk.perkelta ? ", perkelta " + vp.sk.perkelta : "") + ".";
          var rod = vp.pakeitimai.filter(function (p) { return p.op !== "pasalinta" && p.dok; });
          if (rod.length) vh += '<details class="tk-vp"><summary>Pakeistos ir pridėtos pastraipos (' + rod.length + ")</summary><ul>" + rod.map(function (p) { return "<li><b>" + OP_TRUMPAI[p.op] + ":</b> " + esc(p.dok) + "</li>"; }).join("") + "</ul></details>";
        }
      }
      return '<section class="tk-dok" aria-labelledby="tkdh-' + d.id + '"><h3 id="tkdh-' + d.id + '">' + esc(vard) + "</h3>" +
        '<div class="tk-dok-l"><span><label for="' + id + '">Dokumento rūšis</label><select id="' + id + '" data-tk-vaidmuo="' + d.id + '">' + opt + "</select></span>" +
        (x && x.ps ? "<span>" + formosPasirinkimas(d, x) + "</span>" : "") + "</div>" +
        '<p class="tk-dok-b">' + esc(formosBusena(d, x)) + "</p>" + (vh ? '<div class="tk-dok-b">' + vh + "</div>" : "") +
        (mano.length ? '<ul class="tk-dok-r">' + mano.map(function (r) {
          return '<li><span class="tk-zyma tk-zyma--' + r.lygis + '">' + esc(LYG[r.lygis]) + "</span> " + esc(r.tekstas) + (r.kilme === "palyginimas" && r.p.skyrius ? " · " + esc(r.p.skyrius) : "") +
            ' <button type="button" class="sec tk-maz" data-tk-eiti="' + r.raktas + '">Rodyti</button></li>';
        }).join("") + "</ul>" : '<p class="tk-dok-b">Radinių šiame dokumente nėra.</p>') + "</section>";
    }).join("");
  }
  function palyginimasHtml() {
    var lyg = B.docs.filter(function (d) { var x = B.palyg[d.id]; return x && x.rez; });
    if (!lyg.length) return '<p class="tk-tuscia">Nė vienas dokumentas nepalygintas su forma. Su forma lyginami Word (DOCX) failai, kurių forma atpažinta arba pasirinkta („Pagal dokumentą“).</p>';
    if (!B.palygDok || !lyg.some(function (d) { return d.id === B.palygDok; })) B.palygDok = lyg[0].id;
    var d = lyg.find(function (q) { return q.id === B.palygDok; }), x = B.palyg[d.id], pk = x.rez.pakeitimai;
    var rod = pk.map(function (p, k) { return { p: p, k: k }; }).filter(function (o) { return o.p.rusis === "nukrypimas" || B.laukiami; });
    var laukiami = pk.filter(function (p) { return p.rusis !== "nukrypimas"; }).length;
    var h = '<div class="tk-pl-v">';
    if (lyg.length > 1) h += '<label for="tkPlDok">Dokumentas</label><select id="tkPlDok">' + lyg.map(function (q) { return '<option value="' + q.id + '"' + (q.id === d.id ? " selected" : "") + ">" + esc(bazinis(q.name)) + "</option>"; }).join("") + "</select>";
    h += '<label class="tk-chk"><input type="checkbox" id="tkLaukiami"' + (B.laukiami ? " checked" : "") + "> Rodyti leistinus pakeitimus (" + laukiami + "): užpildytos vietos, sąlyginės formos dalys, numeracija, turinys</label></div>";
    h += '<p class="tk-dok-b">' + esc(formosBusena(d, x)) + "</p>";
    // skyriai su nukrypimų skaičiais
    var sk = [], skM = {};
    rod.forEach(function (o) { var s = o.p.skyrius || "Dokumento pradžia"; if (!skM[s]) { skM[s] = { s: s, n: 0, id: "tks-" + sk.length }; sk.push(skM[s]); } if (o.p.rusis === "nukrypimas") skM[s].n++; });
    h += '<div class="tk-pl">';
    h += '<nav class="tk-pl-sk" aria-label="Skyriai"><ul>' + sk.map(function (s) { return '<li><a href="#' + s.id + '" data-tk-sk="' + s.id + '">' + esc(s.s) + ' <span class="tk-sk-n">' + s.n + "</span></a></li>"; }).join("") + "</ul></nav>";
    h += '<div class="tk-pl-d">';
    if (!rod.length) h += '<p class="tk-tuscia">Nukrypimų nuo formos nėra' + (laukiami ? " - visi " + laukiami + " pakeitimai leistini (pažymėkite „Rodyti leistinus pakeitimus“)." : ".") + "</p>";
    var dabar = null;
    rod.forEach(function (o) {
      var p = o.p, s = p.skyrius || "Dokumento pradžia";
      if (s !== dabar) { dabar = s; h += '<h4 class="tk-pl-h" id="' + skM[s].id + '" tabindex="-1">' + esc(s) + "</h4>"; }
      var et = p.rusis === "nukrypimas" ? OP_TRUMPAI[p.op] + " - nukrypimas" : OP_TRUMPAI[p.op] + " - " + (RUSIS[p.rusis] || p.rusis).toLowerCase() + (p.poRusis && PO_RUSIS[p.poRusis] ? " (" + PO_RUSIS[p.poRusis] + ")" : "");
      h += '<div class="tk-eil tk-eil--' + p.rusis + '" id="tke-' + d.id + "-" + o.k + '" tabindex="-1"><div class="tk-eil-et">' + esc(et) + "</div>" + pakeitimoTurinys(p, x) + "</div>";
    });
    h += "</div></div>";
    return h;
  }
  function patikrosHtml() {
    var pt = visosPatikros(), BUS = { gerai: "patikrinta - be pastabų", radinys: "yra radinių", nepatikrinta: "nepatikrinta", netaikoma: "netaikoma" };
    var h = '<h3 class="tk-gr-h">Kas patikrinta (' + pt.length + ')</h3><div class="tk-lent-r"><table class="tk-lent" id="tkPatikrosLent"><thead><tr><th scope="col">Patikra</th><th scope="col">Grupė</th><th scope="col">Būsena</th><th scope="col">Pastaba</th></tr></thead><tbody>' +
      pt.map(function (p) { return '<tr><td data-et="Patikra">' + esc(p.pav) + '</td><td data-et="Grupė">' + esc(p.grupe) + '</td><td data-et="Būsena" class="tk-b-' + esc(p.busena) + '">' + esc(BUS[p.busena] || p.busena) + '</td><td data-et="Pastaba">' + esc(p.pastaba) + "</td></tr>"; }).join("") + "</tbody></table></div>";
    var ds = B.rez ? B.rez.dokumentai : [];
    h += '<h3 class="tk-gr-h">Paketo failai (' + ds.length + ')</h3><p class="cite">Dokumento rūšį ir formą galite pakeisti skiltyje „Pagal dokumentą“ - patikra bus atlikta iš naujo. Kontrolinė suma (SHA-256) parodo, kuri failo versija patikrinta.</p>' +
      '<div class="tk-lent-r"><table class="tk-lent" id="tkFailaiLent"><thead><tr><th scope="col">Failas</th><th scope="col">Dokumento rūšis</th><th scope="col">Perskaitytas</th><th scope="col">SHA-256</th></tr></thead><tbody>' +
      ds.map(function (d) {
        return '<tr><td data-et="Failas">' + esc(d.trumpas || bazinis(d.name)) + '</td><td data-et="Dokumento rūšis">' + esc(GP_PARENGTIS.vaidmensPav(d.vaidmuo, "lt")) + '</td><td data-et="Perskaitytas">' +
          (d.parseStatus === "parsed" ? "taip" : d.parseStatus === "partial" ? "iš dalies" : "ne") + '</td><td data-et="SHA-256">' + esc(d.sha256 ? d.sha256.slice(0, 12) : "") + "</td></tr>";
      }).join("") + "</tbody></table></div>";
    return h;
  }
  /* VPT prevencinės peržiūros klausimynas (2026-12-19, shared/vpt-klausimai.js): prie kiekvieno klausimo - ką parodė šios patikros ir ką dar
     įvertina žmogus. Atsakymo „taip“ ar „ne“ įrankis nerašo. */
  var VPT_RODOMA = 4, VPT_PRIEZASTIS = 220;
  /* „Nepatikrinta“ su priežastimi: patikros su ta pačia priežastimi - vienoje eilutėje; ilga priežastis (netikrinamų elementų sąrašas) - „Visos patikros“ */
  function nepatikrintaTekstai(patikros) {
    var gr = [], m = {};
    patikros.forEach(function (p) {
      if (p.busena !== "nepatikrinta") return;
      var pr = !p.pastaba ? "" : p.pastaba.length > VPT_PRIEZASTIS ? "paaiškinta skiltyje „Visos patikros“" : p.pastaba;
      if (!m[pr]) { m[pr] = { pr: pr, p: [] }; gr.push(m[pr]); }
      m[pr].p.push(p.pav);
    });
    return gr.map(function (g) { return "Nepatikrinta: " + g.p.join("; ") + (g.pr ? " - " + g.pr : ""); });
  }
  function nukrypimuTekstas(n) { var j = n.filter(function (r) { return r.svarbus; }).length; return "Nukrypimai nuo standartinės formos: " + n.length + (j ? " (jautriose srityse - " + j + ")" : ""); }
  function vptKlausimai() {
    var VK = global.GP_VPT_KLAUSIMAI, rz = B.rez;
    if (!VK || !rz) return [];
    var pt = rz.patikros.map(function (p) { return { id: p.id, pav: p.pav, busena: p.busena, pastaba: p.pastaba }; });
    if (rz.taisykles) rz.taisykles.patikros.forEach(function (p) { pt.push({ id: "t:" + p.id, pav: GP_TAISYKLES.patikrosPav(p.id, "lt"), busena: p.busena === "truksta" ? "nepatikrinta" : p.busena, pastaba: trukstaTekstas(p) }); });
    var bim = VK.bim(B.docs);
    return VK.suvestine(pt, B.radiniai, "lt").map(function (k) {
      k.faktai = [];
      if (k.gerai) k.faktai.push("Patikrų be pastabų: " + k.gerai);
      if (k.nepatikrinta) k.faktai = k.faktai.concat(nepatikrintaTekstai(k.patikros));
      // nukrypimai nuo formos - viena eilutė (iki 2026-12-19 - kelios vienodos „Pakeista formos nuostata“ be turinio)
      k.nukrypimai = k.radiniai.filter(function (r) { return r.lygis === "nukrypimas"; });
      k.radiniai = k.radiniai.filter(function (r) { return r.lygis !== "nukrypimas"; });
      if (k.nr === 11) k.faktai.push(bim ? "BIM dokumentuose minimas (" + bazinis(bim.doc.name) + ")" : "BIM perskaitytuose dokumentuose neminimas");
      if (k.nr === 15 && rz.pirkimoRusis) k.faktai.push("Pirkimas - " + ({ tarptautinis: "tarptautinis", supaprastintas: "supaprastintas", mazos_vertes: "mažos vertės" }[rz.pirkimoRusis.kodas] || rz.pirkimoRusis.kodas) + (rz.pirkimoRusis.pagalVerte ? " (pagal vertę)" : " (pagal pirkimo būdą)"));
      if (!k.faktai.length && !k.radiniai.length && !k.nukrypimai.length) k.faktai.push(k.netaikoma ? "Netaikoma: " + k.patikros.filter(function (p) { return p.busena === "netaikoma"; }).map(function (p) { return p.pastaba || p.pav; }).join("; ") : "Automatiškai netikrinama");
      return k;
    });
  }
  function vptKlausimaiHtml() {
    var kl = vptKlausimai();
    if (!kl.length) return '<p class="cite">VPT klausimų sąrašo įkelti nepavyko. Įkelkite puslapį iš naujo.</p>';
    var n = "vpt_prevencijos_klausimynas";
    return '<h3 class="tk-gr-h">VPT klausimai prieš skelbiant pirkimą (' + kl.length + ')</h3><p class="cite">Tokių klausimų sąrašą naudoja Viešųjų pirkimų tarnyba, iš anksto peržiūrėdama pirkimo dokumentus (<a href="' + esc(GP_TEISE.url(n)) + '" target="_blank" rel="noopener">' + esc(GP_TEISE.cit(n)) +
      "</a>). Klausimai perteikti trumpai. Patikros juos apima tik iš dalies, todėl atsakymo čia nėra - paskutiniame stulpelyje nurodyta, ką įvertinti pačiam.</p>" +
      '<div class="tk-lent-r"><table class="tk-lent" id="tkVptKlausimai"><thead><tr><th scope="col">Klausimas</th><th scope="col">Ką parodė patikros</th><th scope="col">Ką įvertinti pačiam</th></tr></thead><tbody>' +
      kl.map(function (k) {
        return '<tr><td data-et="Klausimas">' + k.nr + ". " + esc(k.pav) + '</td><td data-et="Ką parodė patikros"><div>' +
          k.faktai.map(function (f) { return "<p>" + esc(f) + "</p>"; }).join("") +
          (k.radiniai.length ? "<p>Radinių: " + k.radiniai.length + "</p><ul>" + k.radiniai.slice(0, VPT_RODOMA).map(function (r) { return "<li><b>" + esc(LYG[r.lygis] || r.lygis) + ":</b> " + esc(r.tekstas) + ' <button type="button" class="sec tk-maz" data-tk-eiti="' + esc(r.raktas) + '">Rodyti</button></li>'; }).join("") + "</ul>" +
            (k.radiniai.length > VPT_RODOMA ? "<p>Kiti " + (k.radiniai.length - VPT_RODOMA) + " - skiltyje „Svarbiausia“.</p>" : "") : "") +
          (k.nukrypimai.length ? "<p>" + esc(nukrypimuTekstas(k.nukrypimai)) + ' <button type="button" class="sec tk-maz" data-tk-eiti="' + esc(k.nukrypimai[0].raktas) + '" aria-label="Rodyti nukrypimus nuo formos">Rodyti</button></p>' : "") +
          '</div></td><td data-et="Ką įvertinti pačiam">' + esc(k.zmogui) + "</td></tr>";
      }).join("") + "</tbody></table></div>";
  }
  function piesk() {
    if (!B.docs) return;
    $("tkSantrauka").innerHTML = santraukaHtml();
    $("tkSaltinis").textContent = saltinisTekstas();
    var vv = $("tkVptVieta"); if (vv) vv.innerHTML = vptHtml();
    var nk = $("tkNkVieta");
    if (nk) { var fid = document.activeElement && document.activeElement.closest && document.activeElement.closest("#tkNk") ? document.activeElement : null;
      var fv = fid && fid.dataset ? { n: fid.dataset.tkNk, v: fid.value } : null;
      nk.innerHTML = nkHtml();
      if (fv && fv.n) { var x = nk.querySelector('input[data-tk-nk="' + fv.n + '"][value="' + fv.v + '"]'); if (x) x.focus(); } }
    VAIZDAI.forEach(function (v) {
      var t = $("tkv-" + v), p = $("tkp-" + v), ar = v === B.vaizdas;
      t.setAttribute("aria-selected", ar ? "true" : "false"); t.tabIndex = ar ? 0 : -1; p.hidden = !ar;
    });
    $("tkp-svarbiausia").innerHTML = svarbiausiaHtml();
    $("tkp-dokumentai").innerHTML = dokumentaiHtml();
    $("tkp-palyginimas").innerHTML = palyginimasHtml();
    $("tkp-patikros").innerHTML = patikrosHtml();
    $("tkp-vpt").innerHTML = vptKlausimaiHtml();
    $("tkLaikas").textContent = "Patikrinta " + laikoTekstas(B.laikas) + " šioje naršyklėje, failų: " + B.docs.length + ". Rezultatas galioja tik šiai paketo versijai; „Patikrinta“ - šios įrankio patikros pastabų nerado; tai ne teisinė išvada.";
  }
  function perpieskRadini(raktas, fokusas) {
    var r = B.radiniai.find(function (x) { return x.raktas === raktas; });
    var el = $("tkr-" + raktas);
    if (!r || !el) return;
    var tmp = document.createElement("div"); tmp.innerHTML = radinioHtml(r);
    el.parentNode.replaceChild(tmp.firstChild, el);
    $("tkSantrauka").innerHTML = santraukaHtml();
    if (fokusas) { var f = document.querySelector(fokusas); if (f) f.focus(); }
  }
  function rodykVaizda(v, fokusuoti) {
    B.vaizdas = v;
    VAIZDAI.forEach(function (q) {
      var t = $("tkv-" + q), p = $("tkp-" + q), ar = q === v;
      t.setAttribute("aria-selected", ar ? "true" : "false"); t.tabIndex = ar ? 0 : -1; p.hidden = !ar;
    });
    if (fokusuoti) $("tkv-" + v).focus();
  }

  /* ---------------------------------------------------------------- įvykiai */
  function ivykiai() {
    var imesti = $("tkImesti"), input = $("tkFailai");
    $("tkRinktis").addEventListener("click", function (e) { e.stopPropagation(); input.click(); });
    imesti.addEventListener("click", function (e) { if (e.target === imesti) input.click(); });
    input.addEventListener("change", function () { var f = [].slice.call(this.files || []); this.value = ""; if (f.length) skaityk(f); });
    ["dragenter", "dragover"].forEach(function (ev) { imesti.addEventListener(ev, function (e) { e.preventDefault(); imesti.classList.add("tempiama"); }); });
    ["dragleave", "drop"].forEach(function (ev) { imesti.addEventListener(ev, function () { imesti.classList.remove("tempiama"); }); });
    imesti.addEventListener("drop", function (e) { e.preventDefault(); var f = [].slice.call((e.dataTransfer && e.dataTransfer.files) || []); if (f.length) skaityk(f); });

    var tl = $("tkVaizdai");
    tl.addEventListener("click", function (e) { var t = e.target.closest("[role=tab]"); if (t) rodykVaizda(t.id.replace("tkv-", "")); });
    tl.addEventListener("keydown", function (e) {
      var i = VAIZDAI.indexOf(B.vaizdas), n = null;
      if (e.key === "ArrowRight") n = (i + 1) % VAIZDAI.length; else if (e.key === "ArrowLeft") n = (i - 1 + VAIZDAI.length) % VAIZDAI.length;
      else if (e.key === "Home") n = 0; else if (e.key === "End") n = VAIZDAI.length - 1;
      if (n !== null) { e.preventDefault(); rodykVaizda(VAIZDAI[n], true); }
    });

    var rez = $("tkRezultatai");
    rez.addEventListener("click", function (e) {
      var b = e.target.closest("button, a[data-tk-sk]");
      if (!b) return;
      if (b.id === "tkVpt") { palyginkVpt(); return; }
      var ds = b.dataset;
      if (ds.tkSpr) {
        var r = ds.tkR, s = B.sprendimai[r];
        if (s && s.s === ds.tkSpr) delete B.sprendimai[r];
        else B.sprendimai[r] = { s: ds.tkSpr, pagrindimas: s && s.pagrindimas || "", data: GP_EKSPORTAS.siandien() };
        perpieskRadini(r, B.sprendimai[r] && B.sprendimai[r].s === "priimta" ? "#tkp-" + r : '#tkr-' + r + ' [data-tk-spr="' + ds.tkSpr + '"]');
      } else if (ds.tkPalikti) {
        var a = B.ankstesne.sprendimai[ds.tkPalikti];
        B.sprendimai[ds.tkPalikti] = { s: a.s, pagrindimas: a.pagrindimas || "", data: a.data || "", is: B.ankstesne.data || "" };
        perpieskRadini(ds.tkPalikti, '#tkr-' + ds.tkPalikti + ' [data-tk-spr="' + a.s + '"]');
      } else if (ds.tkDar) {
        B.rodytiVisus[ds.tkDar] = true; $("tkp-svarbiausia").innerHTML = svarbiausiaHtml();
      } else if (ds.tkEiti) {
        rodykVaizda("svarbiausia");
        var rr = B.radiniai.find(function (x) { return x.raktas === ds.tkEiti; });
        if (rr && rr.lygis === "nukrypimas") B.nukAtverti[rr.docId] = true;
        if (rr && (rr.lygis === "nukrypimas" || !$("tkr-" + ds.tkEiti))) { if (!$("tkr-" + ds.tkEiti)) B.rodytiVisus[rr.lygis === "nukrypimas" ? rr.docId : rr.lygis] = true; $("tkp-svarbiausia").innerHTML = svarbiausiaHtml(); }
        var info = document.querySelector("#tkp-svarbiausia details.tk-info:not(.tk-nuk)"); if (info && rr && rr.lygis === "info") info.open = true;
        var el = $("tkr-" + ds.tkEiti); if (el) { el.scrollIntoView({ block: "start" }); el.focus(); }
      } else if (ds.tkLygink) {
        var dl = B.docs.find(function (q) { return q.id === ds.tkLygink; });
        B.formos[dl.id] = B.palyg[dl.id].siuloma;
        lygink(dl).then(function () {
          tikrinkParengti(); surinkRadinius(); piesk();
          var t = document.querySelector('#tkp-svarbiausia [data-tk-nuk="' + dl.id + '"] summary') || document.querySelector("#tkp-svarbiausia [data-tk-lygink]") || $("tkv-svarbiausia"); t.focus();
        });
      } else if (ds.tkRodyti) {
        var q = ds.tkRodyti.split(":"), x = B.palyg[q[0]];
        B.palygDok = q[0];
        if (x && x.rez && x.rez.pakeitimai[+q[1]] && x.rez.pakeitimai[+q[1]].rusis !== "nukrypimas") B.laukiami = true;
        $("tkp-palyginimas").innerHTML = palyginimasHtml();
        rodykVaizda("palyginimas");
        var e2 = $("tke-" + q[0] + "-" + q[1]); if (e2) { e2.scrollIntoView({ block: "center" }); e2.focus(); }
      } else if (ds.tkKopijuoti) {
        var rk = B.radiniai.find(function (x) { return x.raktas === ds.tkKopijuoti; });
        if (rk && global.GP_KOPIJA) GP_KOPIJA.kopijuok(rk.p.forma, { sekme: "Formos tekstas nukopijuotas" });
      } else if (ds.tkSk) {
        e.preventDefault(); var h = $(ds.tkSk); if (h) { h.scrollIntoView({ block: "start" }); h.focus(); }
      }
    });
    rez.addEventListener("input", function (e) {
      var t = e.target;
      if (t.dataset && t.dataset.tkPagr && B.sprendimai[t.dataset.tkPagr]) {
        B.sprendimai[t.dataset.tkPagr].pagrindimas = t.value;
        var art = $("tkr-" + t.dataset.tkPagr), r = B.radiniai.find(function (x) { return x.raktas === t.dataset.tkPagr; });
        if (art && r) {
          art.setAttribute("data-tk-busena", sprendimoBusena(r));
          var tr = art.querySelector(".tk-truksta"); if (tr) tr.hidden = sprendimoBusena(r) !== "be_pagrindimo";
        }
        $("tkSantrauka").innerHTML = santraukaHtml();
      }
    });
    rez.addEventListener("toggle", function (e) { if (e.target && e.target.id === "tkNk") B.nkAtverta = e.target.open;
      else if (e.target && e.target.dataset && e.target.dataset.tkNuk) B.nukAtverti[e.target.dataset.tkNuk] = e.target.open; }, true);
    rez.addEventListener("change", async function (e) {
      var t = e.target, ds = t.dataset || {};
      if (ds.tkNk) {
        var NK = { "tknk-irt": "irt", "tknk-sk": "skaitmeniniai", "tknk-krit": "kritinis", "tknk-nzia": "nzia", "tknk-bat": "bat" };
        if (NK[ds.tkNk]) B.nk[NK[ds.tkNk]] = t.value;
        else if (ds.tkNk === "tknk-kat" || ds.tkNk === "tknk-s3") {
          var sar = B.nk[ds.tkNk === "tknk-kat" ? "kat" : "s3"], ix = sar.indexOf(t.value);
          if (t.checked && ix < 0) sar.push(t.value); else if (!t.checked && ix >= 0) sar.splice(ix, 1);
        }
        B.nkAtverta = true; tikrinkParengti(); surinkRadinius(); piesk();
        return;
      }
      if (ds.tkVaidmuo) { B.vaidmenys[ds.tkVaidmuo] = t.value; tikrinkParengti(); surinkRadinius(); piesk(); var s = $("tkvm-" + ds.tkVaidmuo); if (s) s.focus(); }
      else if (ds.tkForma) {
        var d = B.docs.find(function (q) { return q.id === ds.tkForma; });
        if (t.value === "__pasas") delete B.formos[d.id]; else B.formos[d.id] = t.value;
        await lygink(d); tikrinkParengti(); surinkRadinius(); piesk(); var f = $("tkf-" + d.id); if (f) f.focus();
      } else if (t.id === "tkLaukiami") { B.laukiami = t.checked; $("tkp-palyginimas").innerHTML = palyginimasHtml(); $("tkLaukiami").focus(); }
      else if (t.id === "tkPlDok") { B.palygDok = t.value; $("tkp-palyginimas").innerHTML = palyginimasHtml(); $("tkPlDok").focus(); }
    });
    $("tkAtaskaita").addEventListener("click", atsisiuskAtaskaita);
    $("tkSpausdinti").addEventListener("click", function () {
      var uz = [].slice.call(document.querySelectorAll("#tkp-svarbiausia details.tk-nuk:not([open])"));   // suskleistos grupės spausdinant atveriamos
      uz.forEach(function (x) { x.open = true; });
      window.print();
      uz.forEach(function (x) { x.open = false; });
    });
    $("tkKitas").addEventListener("click", function () {
      var e = B.eiga; B = nauja(); B.eiga = e + 1;
      $("tkRezultatai").hidden = true; GP_BUSENA.slepk("#tkBusena"); GP_BUSENA.slepk("#tkVptBusena"); $("tkRinktis").focus();
    });
  }

  /* ---------------------------------------------------------------- Word ataskaita */
  /* Oficialus stilius (shared/docx-stiliai.js): be žalios, lentelių antraštės F2F2F2, be U+2013 ir U+2014; lentelės - DXA pločiai,
     tblLayout fixed (Pages). Mašinai skaitomi duomenys - customXml dalyje NS_ATASKAITA: sprendimai, radinių raktai ir dokumentų
     pastraipų maišos (versijoms palyginti). Ataskaita skirta komisijai - joje yra dokumentų citatos ir pagrindimai. */
  var PLOTIS = 9638;   // A4 11906 - 2 x 1134 paraštės (DXA)
  function wx(s) { return esc(global.GP_DOCX_STILIAI ? GP_DOCX_STILIAI.bruksniai(s) : s); }
  function wr(t, o) {
    o = o || {};
    var p = (o.b ? "<w:b/><w:bCs/>" : "") + (o.i ? "<w:i/><w:iCs/>" : "") + (o.strike ? "<w:strike/>" : "") + (o.sz ? '<w:sz w:val="' + o.sz + '"/><w:szCs w:val="' + o.sz + '"/>' : "") + (o.u ? '<w:u w:val="single"/>' : "");
    return "<w:r>" + (p ? "<w:rPr>" + p + "</w:rPr>" : "") + '<w:t xml:space="preserve">' + wx(t) + "</w:t></w:r>";
  }
  function wp(runs, o) {
    o = o || {};
    var p = (o.st ? '<w:pStyle w:val="' + o.st + '"/>' : "") + (o.keep ? "<w:keepNext/>" : "") + '<w:spacing w:before="' + (o.pr || 0) + '" w:after="' + (o.po == null ? 100 : o.po) + '"/>' + (o.ind ? '<w:ind w:left="' + o.ind + '"/>' : "");
    return "<w:p><w:pPr>" + p + "</w:pPr>" + (Array.isArray(runs) ? runs.join("") : runs) + "</w:p>";
  }
  function wlent(plociai, eil) {
    var suma = plociai.reduce(function (a, b) { return a + b; }, 0);
    plociai = plociai.slice(); plociai[plociai.length - 1] += PLOTIS - suma;
    var kr = '<w:top w:val="single" w:sz="4" w:space="0" w:color="BFBFBF"/><w:left w:val="single" w:sz="4" w:space="0" w:color="BFBFBF"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="BFBFBF"/><w:right w:val="single" w:sz="4" w:space="0" w:color="BFBFBF"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="BFBFBF"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="BFBFBF"/>';
    var x = '<w:tbl><w:tblPr><w:tblW w:w="' + PLOTIS + '" w:type="dxa"/><w:tblBorders>' + kr + '</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>' +
      plociai.map(function (w) { return '<w:gridCol w:w="' + w + '"/>'; }).join("") + "</w:tblGrid>";
    eil.forEach(function (e, i) {
      x += "<w:tr><w:trPr><w:cantSplit/>" + (i === 0 ? "<w:tblHeader/>" : "") + "</w:trPr>" + e.map(function (c, j) {
        return '<w:tc><w:tcPr><w:tcW w:w="' + plociai[j] + '" w:type="dxa"/>' + (i === 0 ? '<w:shd w:val="clear" w:color="auto" w:fill="F2F2F2"/>' : "") + "</w:tcPr>" + wp(wr(c, { b: i === 0, sz: 18 }), { po: 0 }) + "</w:tc>";
      }).join("") + "</w:tr>";
    });
    return x + "</w:tbl>" + wp("", { po: 120 });
  }
  function ataskaitosDuomenys() {
    var k = cfg.kortele ? cfg.kortele() : null;
    return { versija: 1, data: laikoTekstas(B.laikas), sukurta: laikoTekstas(new Date()), kortele: k ? { id: k.id, pavadinimas: k.pavadinimas || "", numeris: k.numeris || "" } : null,
      dokumentai: B.docs.map(function (d) {
        var x = B.palyg[d.id];
        return { vardas: bazinis(d.name), sha256: d.sha256 || "", vaidmuo: vaidmuo(d), forma: (x && x.forma) || "", pagal: x && x.rez ? (x.pagalPasa ? "pasas" : "forma") : "",
                 pastraipos: x && x.ps ? x.ps.map(function (q) { return P().maisa(q.n); }).join(" ") : "" };
      }),
      radiniai: B.radiniai.map(function (r) { return r.raktas; }),
      sprendimai: B.sprendimai };
  }
  async function ataskaita() {
    if (!global.JSZip) throw new Error("JSZip neįkeltas - ataskaitos sukurti negalima");
    var k = cfg.kortele ? cfg.kortele() : null, pt = visosPatikros(), body = "";
    body += wp(wr("Pirkimo dokumentų patikros ataskaita"), { st: "Heading1" });
    body += wp([wr("Pirkimas: ", { b: true }), wr(k ? (k.pavadinimas || "") + (k.numeris ? " (" + k.numeris + ")" : "") : "pirkimo kortelė nepasirinkta")]);
    body += wp([wr("Patikrinta: ", { b: true }), wr(laikoTekstas(B.laikas) + " · G-Procure, „Pirkimo sąlygos ir sutarties projektas“, „Tikrinti parengtus dokumentus“ (taisyklės ir palyginimas su forma, be DI)")]);
    if (B.ankstesne) body += wp([wr("Ankstesnė patikra: ", { b: true }), wr((B.ankstesne.data || "") + " (" + (B.ankstesne.vardas || "") + ")")]);
    var sk = { kliutis: 0, nukrypimas: 0, tikrinti: 0, rekomendacija: 0, info: 0 };
    B.radiniai.forEach(function (r) { sk[r.lygis]++; });
    body += wp(wr("Santrauka"), { st: "Heading2", keep: true });
    body += wlent([5000, 4638], [["Lygis", "Skaičius"]].concat(TVARKA.filter(function (l) { return l !== "rekomendacija" || sk[l]; }).map(function (l) { return [LYG_DGS[l], String(sk[l])]; }))
      .concat([["Patikrinta (pastabų nerasta)", pt.filter(function (p) { return p.busena === "gerai"; }).length + " iš " + pt.length], ["Nepatikrinta", String(pt.filter(function (p) { return p.busena === "nepatikrinta"; }).length)]]));
    body += wp(wr("Patikrintas paketas"), { st: "Heading2", keep: true });
    body += wlent([3600, 1700, 3000, 1338], [["Failas", "Vaidmuo", "Palyginimas su forma", "SHA-256"]].concat(B.docs.map(function (d) {
      var x = B.palyg[d.id];
      var f = !x || !x.ps ? "nelyginta (ne DOCX)" : !x.rez ? "nelyginta" : x.pagalPasa ? "pagal generavimo pasą (" + (x.pasas.sablonas || "") + ")" : formosPav(x.forma);
      return [bazinis(d.name), GP_PARENGTIS.vaidmensPav(vaidmuo(d), "lt"), f, d.sha256 ? d.sha256.slice(0, 12) : ""];
    })));
    body += wp(wr("Radiniai ir sprendimai"), { st: "Heading2", keep: true });
    if (!B.radiniai.length) body += wp(wr("Radinių nėra - atliktose patikrose pastabų nerasta."));
    var nukDok = null;
    B.radiniai.forEach(function (r, i) {
      var s = B.sprendimai[r.raktas], nuk = r.lygis === "nukrypimas";
      // nukrypimai - po esminių pastabų, sugrupuoti pagal dokumentą; failas - grupės antraštėje, „nespręsta“ prie kiekvieno nekartojama
      if (nuk && nukDok !== r.docId) {
        if (nukDok === null) body += wp(wr("Nukrypimai nuo standartinės formos"), { st: "Heading2", keep: true }) + wp(wr("Prie nukrypimo be sprendimo eilutės sprendimas nepriimtas.", { i: true, sz: 18 }), { keep: true });
        nukDok = r.docId;
        body += wp([wr(bazinis(B.docs.find(function (q) { return q.id === r.docId; }).name) + " - " + B.radiniai.filter(function (q) { return q.lygis === "nukrypimas" && q.docId === r.docId; }).length, { b: true })], { pr: 160, keep: true });
      }
      if (r.lygis === "info" && nukDok) { body += wp(wr("Informacija"), { st: "Heading2", keep: true }); nukDok = null; }
      body += wp([wr((i + 1) + ". " + (nuk ? r.tekstas + (r.p.skyrius ? " · " + r.p.skyrius : "") + (r.svarbus ? " (jautri sritis)" : "") : (LYG[r.lygis] || r.lygis) + " · " + r.grupe), { b: true })], { pr: 120, keep: true });
      if (!nuk) body += wp(wr(r.tekstas), { keep: true });
      if (r.kilme === "palyginimas") {
        var p = r.p;
        if (p.op === "pakeista" && p.forma) body += wp(P().zodziai(p.forma, p.dok).map(function (q) { return wr(q.o === "-" ? "[-" + q.t + "-]" : q.o === "+" ? "[+" + q.t + "+]" : q.t, { strike: q.o === "-", u: q.o === "+", b: q.o === "+" }); }), { ind: 360 });
        else if (p.forma && p.op === "pasalinta") body += wp([wr("Formos tekstas: ", { i: true }), wr(p.forma, { strike: true })], { ind: 360 });
        else if (p.dok) body += wp([wr("Dokumente: ", { i: true }), wr(p.dok)], { ind: 360 });
      }
      if (r.pastaba) body += wp(wr(r.pastaba, { i: true }), { ind: 360 });
      if (!nuk || r.vietos.length > 1) (r.vietos || []).forEach(function (v) { if (v.failas || v.citata) body += wp(wr("Kur: " + [v.failas, v.vieta].filter(Boolean).join(" · ") + (v.citata ? ": „" + v.citata + "“" : ""), { sz: 18 }), { ind: 360 }); });
      if (r.teise && r.teise.length) body += wp(wr("Teisinis pagrindas: " + r.teise.map(function (t) { return t.cit; }).join("; "), { sz: 18 }), { ind: 360 });
      if (s || (!nuk && r.lygis !== "info")) body += wp([wr("Sprendimas: ", { b: true }), wr(!s ? "nespręsta" : (SPR[s.s] || s.s) + (s.pagrindimas ? " - " + s.pagrindimas : (s.s === "priimta" && reikiaPagrindimo(r) ? " - pagrindimas neįrašytas" : "")) + (s.is ? " (iš ankstesnės patikros " + s.is + ")" : ""))], { ind: 360 });
    });
    body += wp(wr("Kas patikrinta"), { st: "Heading2", keep: true });
    var BUS = { gerai: "patikrinta - be pastabų", radinys: "yra radinių", nepatikrinta: "nepatikrinta", netaikoma: "netaikoma" };
    body += wlent([3500, 1800, 1700, 2638], [["Patikra", "Grupė", "Būsena", "Pastaba"]].concat(pt.map(function (p) { return [p.pav, p.grupe, BUS[p.busena] || p.busena, p.pastaba || ""]; })));
    var kl = vptKlausimai();
    if (kl.length) {
      body += wp(wr("VPT klausimai prieš skelbiant pirkimą"), { st: "Heading2", keep: true });
      body += wp(wr("Šaltinis: " + GP_TEISE.cit("vpt_prevencijos_klausimynas") + ". Klausimai perteikti trumpai. Patikros juos apima tik iš dalies, todėl atsakymo čia nėra.", { sz: 18 }));
      body += wlent([3000, 3638, 3000], [["Klausimas", "Ką parodė patikros", "Ką įvertinti pačiam"]].concat(kl.map(function (k) {
        return [k.nr + ". " + k.pav, k.faktai.concat(k.radiniai.length ? ["Radinių: " + k.radiniai.length + " - " + k.radiniai.slice(0, VPT_RODOMA).map(function (r) { return r.tekstas; }).join(" ") + (k.radiniai.length > VPT_RODOMA ? " Kiti - skyriuje „Radiniai ir sprendimai“" : "")] : [], k.nukrypimai.length ? [nukrypimuTekstas(k.nukrypimai)] : []).join(". ").replace(/\.\. /g, ". "), k.zmogui];
      })));
    }
    body += wp(wr("Ataskaita galioja tik šiai paketo versijai (žr. kontrolines sumas). „Patikrinta“ reiškia, kad šios įrankio patikros pastabų nerado - tai ne teisinė išvada. Šiame faile įrašyti ir kompiuterio skaitomi sprendimai: įkėlus jį kartu su nauja paketo versija, sprendimai parodomi prie tų pačių radinių, o dokumentų pakeitimai nuo šios patikros suskaičiuojami.", { i: true, sz: 18 }), { pr: 240 });
    return wordPaketas(body, "Pirkimo dokumentų patikros ataskaita", { ns: NS_ATASKAITA, xml: '<ataskaita xmlns="' + NS_ATASKAITA + '" versija="1"><duomenys>' + esc(JSON.stringify(ataskaitosDuomenys())) + "</duomenys></ataskaita>" });
  }
  /* Word paketas iš document.xml kūno (oficialus stilius, A4): ataskaita ir PP-salygos santrauka tvirtintojui (2026-10-24) - vienas kūrėjas.
     custom - { ns, xml } mašinai skaitomiems duomenims customXml dalyje (nebūtina). */
  function wordPaketas(body, pavadinimas, custom) {
    if (!global.JSZip) throw new Error("JSZip neįkeltas - Word dokumento sukurti negalima");
    var doc = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>' + body +
      '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>';
    var stiliai = GP_DOCX_STILIAI.xml({ font: "Arial", size: 20, oficialus: true, stiliai: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", run: { size: 30, bold: true, color: "000000" }, paragraph: { spacing: { before: 0, after: 200 } } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", run: { size: 24, bold: true, color: "000000" }, paragraph: { spacing: { before: 240, after: 120 } } }] });
    var z = new global.JSZip(), NF = { createFolders: false };   // be katalogų įrašų (kaip GPDocx.save) - Word pakuotėje jų nėra
    z.file("[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
      (custom ? '<Override PartName="/customXml/itemProps1.xml" ContentType="application/vnd.openxmlformats-officedocument.customXmlProperties+xml"/>' : "") + '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>');
    z.file("_rels/.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>', NF);
    z.file("docProps/core.xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>' + esc(pavadinimas) + '</dc:title><dc:creator>G-Procure</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">' + new Date().toISOString().replace(/\.\d+Z$/, "Z") + "</dcterms:created></cp:coreProperties>", NF);
    z.file("word/document.xml", doc, NF);
    z.file("word/styles.xml", stiliai, NF);
    z.file("word/_rels/document.xml.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
      (custom ? '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/customXml" Target="../customXml/item1.xml"/>' : "") + "</Relationships>", NF);
    if (custom) {
      z.file("customXml/item1.xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' + custom.xml, NF);
      z.file("customXml/itemProps1.xml", '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<ds:datastoreItem ds:itemID="{6B1C2F8E-3D4A-4E5B-9C7D-0A1B2C3D4E5F}" xmlns:ds="http://schemas.openxmlformats.org/officeDocument/2006/customXml"><ds:schemaRefs><ds:schemaRef ds:uri="' + custom.ns + '"/></ds:schemaRefs></ds:datastoreItem>', NF);
      z.file("customXml/_rels/item1.xml.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/customXmlProps" Target="itemProps1.xml"/></Relationships>', NF);
    }
    return z.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", compression: "DEFLATE" });
  }
  async function atsisiuskAtaskaita() {
    var r = await GP_BUSENA.vykdyk("#tkAtaskaitosBusena", { tipas: "eiga", tekstas: "Rengiama ataskaita", klaidosPriesdelis: "Ataskaitos parengti nepavyko",
      kartoti: atsisiuskAtaskaita, veiksmas: async function () { return ataskaita(); } });
    if (!r.ok) return;
    var k = cfg.kortele ? cfg.kortele() : null;
    var vardas = GP_EKSPORTAS.failoVardas({ numeris: k && k.numeris || "", dokumentas: "Patikros ataskaita", pavadinimas: k && k.pavadinimas || "", pletinys: "docx" });
    var a = document.createElement("a"); a.href = URL.createObjectURL(r.reiksme); a.download = vardas;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    B.atsisiusta = JSON.stringify(B.sprendimai);
    GP_BUSENA.rodyk("#tkAtaskaitosBusena", { tipas: "gerai", tekstas: "Ataskaita atsisiųsta: " + vardas + ". Įkėlus ją kartu su nauja paketo versija, sprendimai bus parodyti prie tų pačių radinių." });
  }

  /* ---------------------------------------------------------------- viešas API */
  global.GP_TIKRINIMAS = {
    version: "1.0",
    mount: function (o) { cfg = o || {}; ivykiai(); },
    skaityk: skaityk,
    korteleKeista: function () { if (!B.docs) return; tikrinkParengti(); surinkRadinius(); piesk(); },
    darbas: function () { var s = JSON.stringify(B.sprendimai); return s === B.atsisiusta ? "" : s; },
    ataskaita: ataskaita,
    word: { wr: wr, wp: wp, wlent: wlent, paketas: wordPaketas },
    formosPav: formosPav,
    get busena() { return B; }
  };
})(typeof window !== "undefined" ? window : this);
