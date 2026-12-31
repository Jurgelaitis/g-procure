/* ============================================================================
 * G-Procure  shared/nuoseklumas.js   (window.GP_NUOSEKLUMAS)
 * ----------------------------------------------------------------------------
 * Pirkimo dokumentų tarpusavio nuoseklumas: techninė specifikacija (TS), specialiosios
 * pirkimo sąlygos (SPS) ir sutarties specialiosios sąlygos (2026-11-10, naudotojo
 * „Pradėkime paketo nuoseklumo patikrą“; kelio per modulius patikra rado paketą, kuris
 * prieštarauja pats sau, o paketo patikra to nemato). Viskas naršyklėje, be DI.
 *
 * Patikros (rezultatus rodo shared/parengtis.js grupė „TS, SPS ir sutartis“):
 *  - terminai: pristatymo, atlikimo ar paslaugų suteikimo terminas, skaičiuojamas nuo
 *    užsakymo (pavedimo) arba nuo sutarties įsigaliojimo (sudarymo), TS ir sutartyje.
 *    Lyginama tik ta pati atskaita; radinys - kai sutartyje toks terminas yra, TS taip pat,
 *    o nė viena TS reikšmė nesutampa su sutarties (garantija, trūkumų šalinimas, pranešimai,
 *    apmokėjimas, pratęsimas ir pan. - ne šis terminas);
 *  - zalieji: SPS sako, kad žalieji reikalavimai nurodyti TS ir (ar) sutarties projekte, o
 *    tuose (pakete esančiuose) dokumentuose aplinkos apsaugos reikalavimų požymių nėra;
 *  - kvalifikacija: TS - tiekėjo kvalifikacijos reikalavimų požymiai (vadybos sistemos
 *    sertifikatas tiekėjui, patirtis „per paskutinius N metų“), kurie nustatomi pirkimo
 *    sąlygose; kai SPS mini tą patį standartą - abi vietos;
 *  - standartai: TS nuorodos į standartus be žodžių „arba lygiavertis“, kai TS nėra bendros
 *    nuostatos, kad visi standartai taikomi su „arba lygiavertis“;
 *  - ts_priedai (2026-12-31): TS paminėtas jos priedas, kurio nėra nei tarp paketo failų, nei pačioje TS;
 *  - sutarties_priedai (2026-12-31): sutarties projekto priedų sąraše nurodytas priedas, kurio pakete nėra;
 *  - kvalifikacijos_data (2026-12-31): SPS vienur kvalifikacija ar patirtis - iki paraiškų, kitur - iki
 *    pasiūlymų pateikimo termino pabaigos.
 * Lygis - visada „Patikrinkite“: tai požymiai, ne teisinė išvada; sprendžia žmogus.
 *
 * Reikia shared/kalbu-sutikrinimas.js (terminų reikšmės - GP_KALBU_SUTIKRINIMAS.reiksmes) ir
 * shared/money.js. Grynos funkcijos, nieko nesaugo ir nesiunčia:
 *  - tikrink({ docs, vaidmenys, sps?, spsPriedai? }) -> { terminai, zalieji, kvalifikacija, standartai, ts_priedai, sutarties_priedai, kvalifikacijos_data }, kiekviena
 *    { busena: "gerai" | "radinys" | "nepatikrinta", priezastis, radiniai: [...] };
 *  - sakiniai(doc), terminai(doc), zaliujuTeiginys(doc), zaliujuPozymiai(doc, rusis), standartai(doc).
 * Tekstas iš dokumentų į HTML - tik per modulio ekranavimą.
 * ==========================================================================*/
;(function (global) {
  "use strict";

  var DIAK = { "ą": "a", "č": "c", "ę": "e", "ė": "e", "į": "i", "š": "s", "ų": "u", "ū": "u", "ž": "z" };
  function be(s) { return String(s == null ? "" : s).toLowerCase().replace(/[ąčęėįšųūž]/g, function (c) { return DIAK[c]; }); }
  function iskarpa(s, n) { s = String(s || "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1) + "…" : s; }

  /* Sakiniai (ir lentelės langeliai) su vieta. Dviejų stulpelių PDF angliškas stulpelis praleidžiamas,
     PDF eilučių lūžiai sakinyje sujungiami (dokumentai.js blokas - pastraipa ar puslapio dalis). */
  function sakiniai(doc) {
    var out = [], KS = global.GP_KALBU_SUTIKRINIMAS;
    ((doc && doc.blocks) || []).forEach(function (b) {
      if (b.loc && b.loc.stulpelis === "en") return;
      String(b.text || "").split(/\s+\|\s+/).forEach(function (cel) {
        var t = cel.replace(/\s*\n\s*/g, " ").replace(/\s+/g, " ").trim();
        if (!t || (KS && KS.kalbaTeksto && KS.kalbaTeksto(t) === "en")) return;   // LT/EN lentelės angliškas langelis
        var blokas = String(b.text || "");
        t.replace(/([.;])\s+(?=[A-ZĄČĘĖĮŠŲŪŽ0-9„])/g, "$1\u0001").split("\u0001").forEach(function (s) {
          s = s.trim(); if (s) out.push({ t: s, loc: b.loc || null, blokas: blokas });
        });
      });
    });
    return out;
  }

  /* ---------------------------------------------------------------- terminai */
  // „teik“ - tik žodžio pradžioje: „teikiamos“, „teikimo“, bet ne „pateikia“ (pateikti dokumentą - ne paslaugų teikimas)
  var VEIKSMAS = /(pristat|patiek|tiekim|tiekt|atlik|suteik|(^|[^a-z])teik|ivykd|idieg|sumontuo)/;
  var TEIKEJAS = /teikej[a-z]*/g;      // „Paslaugų teikėjas“ - subjektas, ne veiksmas
  var NUO_UZS = /nuo\s+(?:\S+\s+){0,3}?(uzsakym|pavedim|paraisk)/;
  var NUO_SUT = /nuo\s+(?:\S+\s+){0,2}?sutarties\s+(isigaliojim|sudarym|pasirasym)/;
  // ne pristatymo ar atlikimo terminas: garantija, trūkumai, pranešimai, apmokėjimas, pratęsimas, kainų peržiūra, užtikrinimas ir pan.
  var NE_TERMINAS = /(garantij|trukum|defekt|gedim|reag|pranes|informuo|saskait|apmokej|atsiskait|pretenzij|ginc|draud|uztikrinim|delspinig|baud|netesyb|perziur|perskaic|prates|ne anksciau|likus|pagamint|instruktav|apmokym|koordinator|ekspertiz|ataskait|protokol|nutrauk|(?:^|[^a-z])galioj|kain|ikaini|atsaky|derin|isvad|pastab|grafik|avans|keisti|pakeist)/;

  // Apytikslė trukmė dienomis (tik palyginti „kuris ilgesnis“): darbo diena - 7/5 kalendorinės, mėnuo - 30,44 d.
  function dienos(raktas) {
    var m = /^(d|dd|men):(\d+(?:\.\d+)?)$/.exec(raktas || "");
    if (!m) return 0;
    var n = +m[2];
    return m[1] === "d" ? n : m[1] === "dd" ? n * 7 / 5 : n * 30.44;
  }
  function terminai(doc) {
    var KS = global.GP_KALBU_SUTIKRINIMAS, out = [];
    if (!KS || !KS.reiksmes) return out;
    sakiniai(doc).forEach(function (s) {
      var f = be(s.t);
      if (!VEIKSMAS.test(f.replace(TEIKEJAS, "")) || NE_TERMINAS.test(f)) return;
      var ink = NUO_UZS.test(f) ? "uzsakymas" : NUO_SUT.test(f) ? "sutartis" : null;
      if (!ink) return;
      var tr = KS.reiksmes(s.t).trukme;
      Object.keys(tr).forEach(function (k) {
        if (/^val:/.test(k)) return;             // valandos - reagavimo laikas, ne pristatymo terminas
        out.push({ inkaras: ink, raktas: k, tekstas: tr[k].t, citata: iskarpa(s.t, 260), loc: s.loc, docId: doc.id });
      });
    });
    return out;
  }

  /* ---------------------------------------------------------------- žalieji */
  // SPS teiginys: „Pirkime taikomi žalieji reikalavimai, kurie nurodyti Techninėje specifikacijoje ir (ar) Sutarties projekte“
  function zaliujuTeiginys(doc) {
    var rasta = null;
    sakiniai(doc).some(function (s) {
      var f = be(s.t), m = /zalieji reikalavimai,?\s+(?:kurie\s+)?nurodyti\s+([^.]{0,160})/.exec(f);
      if (!m) return false;
      var kur = m[1].split(/,?\s+ir kiti\s/)[0];   // „..., ir kiti reikalavimai, nurodyti 2 lentelėje“ - kiti reikalavimai ne žalieji
      var ts = /techninej\w*\s+(specifikacij|uzduot)/.test(kur), sut = /sutarties\s+projekt|sutartyje/.test(kur);
      if (!ts && !sut) return false;
      rasta = { ts: ts, sutartis: sut, citata: iskarpa(s.t, 260), loc: s.loc, docId: doc.id };
      return true;
    });
    return rasta;
  }
  // „sistemas“ - ne EMAS, „atliekamos“ - ne atliekos, „Anglies dioksidas“ dujų sudėtyje - ne anglies pėdsakas, „pavojinga įtampa“ - ne pavojingos medžiagos
  var ZALI_TS = /(aplinkos apsaug|aplinkosaug|ekologin|zaliuj|zaliasis|zalieji|energ[a-z]*\s+(vartojimo\s+)?efektyv|energinio efektyv|iso\s*14001|(^|[^a-z])emas([^a-z]|$)|perdirb|antrin[a-z]*\s+zaliav|pavojing[a-z]*\s+(atliek|medziag|chemin)|chemin[a-z]*\s+medziag|atliek(u|os|oms|as|ose|omis)([^a-z]|$)|pakuot|ekologinio zenkl|anglies pedsak|co2 emisij|siltnamio|triuksm|rusiav)/;
  var ZALI_SUT = /(aplinkos apsaugos kriterij|aplinkosaugin\w*\s+kriterij|zaliuju pirkim)/;
  // Sutarties požymis - kriterijai išdėstyti, ne baudos už jų nesilaikymą ir ne „Punktas netaikomas“
  function zaliujuPozymiai(doc, rusis) {
    var out = [];
    ((doc && doc.blocks) || []).forEach(function (b) {
      if (b.loc && b.loc.stulpelis === "en") return;
      var f = be(b.text);
      if (rusis === "sutartis") {
        if (ZALI_SUT.test(f) && !/(baud|nesilaikym|pranest|netaikom)/.test(f)) out.push({ citata: iskarpa(b.text, 200), loc: b.loc || null });
      } else if (ZALI_TS.test(f)) out.push({ citata: iskarpa(b.text, 200), loc: b.loc || null });
    });
    return out;
  }

  /* ---------------------------------------------------------------- kvalifikacija TS */
  var SUBJEKTAS = /(tiekej|paslaugu teikej|rangov|projektuotoj|dalyv)/;
  var VADYBA = /(iso(?:\/iec)?\s*(9001|14001|45001|27001|50001)|ohsas\s*18001|emas\b)/;
  var VADYBA_SISTEMA = /(vadybos\s+sistem|sertifikat|idieg)/;
  var PATIRTIS = /per\s+(paskutinius|pastaruosius)\s+(\d+|\S+)\s*(\([^)]{0,30}\)\s*)?(metus|metu|m\.)/;
  function kvalifikacija(doc) {
    var out = [];
    sakiniai(doc).forEach(function (s) {
      var f = be(s.t), v;
      if (!SUBJEKTAS.test(f) || !/(turi|privalo|turet|pateik)/.test(f)) return;
      if ((v = VADYBA.exec(f)) && VADYBA_SISTEMA.test(f)) out.push({ rusis: "vadyba", standartas: v[2] || v[1].replace(/\s+/g, " "), citata: iskarpa(s.t, 260), loc: s.loc, docId: doc.id });
      else if (PATIRTIS.test(f) && /(ivykd|patirt|suteik|atlik|tiek)/.test(f)) out.push({ rusis: "patirtis", citata: iskarpa(s.t, 260), loc: s.loc, docId: doc.id });
    });
    return out;
  }

  /* ---------------------------------------------------------------- standartai TS */
  // Nuoroda į standartą: LST EN 60076-1, EN ISO 9001, IEC 61850, ISO/IEC 27001, IEEE 1588, HD 60364
  var STANDARTAS = /(?:^|[^A-Za-z])((?:LST\s+)?(?:EN|ISO|IEC|IEEE|HD|ETSI|DIN|ASTM)(?:\s*\/\s*(?:IEC|ISO|EN))*(?:\s+(?:EN|ISO|IEC))*\s*\d{3,6}(?:[-:.]\d+)*)/;
  var LYGIAVERTIS = /(lygiaver|equivalent)/;
  var LYG_TS = /(lygiaver|ar\s+kit[a-z]*\s+[^.]{0,80}standart)/;
  // Bendra nuostata: „visi (šioje TS) nurodyti standartai ... arba lygiaverčiai“
  var BENDRA = /(standart|normatyv|norm\w*\s+dokument)[^.]{0,200}lygiaver|lygiaver[^.]{0,200}(standart|normatyv)/;
  function standartai(doc) {
    var sak = sakiniai(doc), bendra = null, be_lyg = [], visos = 0, lentelesLyg = {};
    // lentelė, kurios bent viename langelyje (pvz., antraštėje „Standartas (arba lygiavertis)“) yra „lygiavertis“
    sak.forEach(function (s) { if (s.loc && s.loc.table && LYGIAVERTIS.test(be(s.blokas))) lentelesLyg[s.loc.table] = 1; });
    sak.forEach(function (s) {
      var f = be(s.t);
      if (!bendra && BENDRA.test(f) && !STANDARTAS.test(s.t)) bendra = { citata: iskarpa(s.t, 260), loc: s.loc };
      if (!STANDARTAS.test(s.t)) return;
      visos++;
      if (!LYGIAVERTIS.test(f) && !LYGIAVERTIS.test(be(s.blokas)) && !(s.loc && s.loc.table && lentelesLyg[s.loc.table])) be_lyg.push({ citata: iskarpa(s.t, 220), standartas: STANDARTAS.exec(s.t)[1].replace(/\s+/g, " "), loc: s.loc, docId: doc.id });
    });
    return { bendra: bendra, nuorodu: visos, beLygiaverciu: be_lyg };
  }

  /* ---------------------------------------------------------------- TS priedai */
  /* Techninėje specifikacijoje paminėti jos priedai ir failai (2026-12-31, tiekėjų klausimų tyrimas: maždaug kas septintame pirkime su klausimais
     prašyta paminėto, bet nepridėto priedo). Skaitomos tik aiškios nuorodos: „Techninės specifikacijos 1 priede“, „TS priedas Nr. 2“,
     „4 priedo 1 priedas“ (kai TS yra SPS 4 priedas) ir TS priedų sąrašas po antraštės „Priedai“. Vien „1 priede“ gali būti SPS ar sutarties
     priedas - nevertinama. */
  var TS_VARD = "(?:technin[a-z]*\\s+(?:specifikacij|uzduot)[a-z]*|(?:^|[^a-z])ts)";
  // „TS 3 priedas“ - ir SPS priedo antraštė „Techninė specifikacija (SPS 3 priedas)“ - ne: tarp vardo ir numerio tik tarpas ar „Nr.“
  var TS_NR = new RegExp(TS_VARD + "\\s+(?:nr\\.?\\s*)?(\\d{1,2})(?:\\s*(?:-|–|ir|,)\\s*(\\d{1,2}))?\\s*pried(?!el)", "g");
  var TS_PR_NR = new RegExp(TS_VARD + "\\s+pried(?!el)[a-z]*\\s*nr\\.?\\s*(\\d{1,2})(?:\\s*(?:-|–|ir|,)\\s*(?:nr\\.?\\s*)?(\\d{1,2}))?", "g");
  var SARASO_ANTR = /^(?:[\divx]{1,4}[.)]?\s*)?(?:(?:technin[a-z]*\s+(?:specifikacij|uzduot)[a-z]*|ts)\s+)?(?:pridedama|priedai|priedu sarasas)\s*[:.]?$/;
  var PR_EIL = /^(?:(\d{1,2})\s*priedas(?![a-z])|priedas\s*(?:nr\.?\s*)?(\d{1,2})(?!\d))\s*[-–.,:_]*\s*(.*)$/;
  var VIEN_ANTR = new RegExp("^(?:" + TS_VARD + "\\s+)?\\d{1,2}\\s*priedas\\W*$");
  var NR_EIL = /^(\d{1,2})\s*[.)]\s*(\S.*)$/;
  // priedas pateikiamas atskirai arba vėliau - ne trūkumas
  var VELIAU = /(konfidencial|susipazin|kreiptis|bus\s+(pateik|perduot|suteik)|pasirasius|sudarius\s+sutart|laimejus|po\s+sutarties|pildo\s+tiekej|pildo\s+rangov|netaikom)/;
  function eilNorm(t) { return be(t).replace(/\s+/g, " ").trim(); }
  function failoVardas(d) { var v = String(d.name || ""); if (v.normalize) v = v.normalize("NFC"); return be(v).replace(/[_]+/g, " "); }
  function tsPriedai(ts, nr) {
    var P = {}, eil = [];
    ((ts && ts.blocks) || []).forEach(function (b) {
      if (b.loc && b.loc.stulpelis === "en") return;
      String(b.text || "").split(/\n|\s+\|\s+/).forEach(function (t) { t = t.replace(/\s+/g, " ").trim(); if (t) eil.push({ t: t, f: eilNorm(t), loc: b.loc || null }); });
    });
    var zv = eil.some(function (e) { return /^\*/.test(e.f) && VELIAU.test(e.f); });   // „2 priedas. ...*“ ir išnaša „* ... susipažinti ... kreiptis“
    function pridek(n, e, pav, veliau) {
      n = +n; if (!n || n > 30) return;
      var x = P[n] = P[n] || { n: n, pav: "", vietos: [], veliau: false };
      if (pav && !x.pav) x.pav = pav;
      if (veliau) x.veliau = true;
      if (x.vietos.length < 2) x.vietos.push({ citata: iskarpa(e.t, 220), loc: e.loc, docId: ts.id });
    }
    var reVid = nr ? new RegExp("(?:^|[^\\d.])" + nr + "\\s*priedo\\s+(\\d{1,2})\\s*pried(?!el)", "g") : null;
    // Nuorodos - visame langelyje ar pastraipoje (PDF sakinys lūžta per eilutes)
    ((ts && ts.blocks) || []).forEach(function (b) {
      if (b.loc && b.loc.stulpelis === "en") return;
      String(b.text || "").split(/\s+\|\s+/).forEach(function (cel) {
        var t = cel.replace(/\s+/g, " ").trim(), f = be(t);
        [TS_NR, TS_PR_NR, reVid].forEach(function (re) {
          if (!re) return;
          var m; re.lastIndex = 0;
          while ((m = re.exec(f))) {
            var e = { t: t.slice(Math.max(0, m.index - 90), m.index + 130), loc: b.loc || null }, v = VELIAU.test(f.slice(Math.max(0, m.index - 160), m.index + 200));
            pridek(m[1], e, "", v);
            if (m[2]) for (var k = +m[1] + 1; k <= +m[2] && k - m[1] < 20; k++) pridek(k, e, "", v);
          }
        });
      });
    });
    eil.forEach(function (e, i) {
      if (!SARASO_ANTR.test(e.f)) return;
      for (var j = i + 1, praleista = 0; j < eil.length && j <= i + 40 && praleista < 2; j++) {
        var x = eil[j], m1 = PR_EIL.exec(x.f), m2 = m1 ? null : NR_EIL.exec(x.f);
        if (m1) { pridek(m1[1] || m1[2], x, iskarpa(x.t.slice(x.t.length - m1[3].length), 120), VELIAU.test(x.f) || (zv && /\*\W*$/.test(x.f))); praleista = 0; }
        else if (/^\d{1,2}\s*\.\s*\d/.test(x.f)) praleista++;   // „16.1. AGS priedai“ - punkto, ne priedo numeris
        else if (m2 && x.f.length < 200) { pridek(m2[1], x, iskarpa(m2[2] ? x.t.slice(x.t.length - m2[2].length) : "", 120), VELIAU.test(x.f) || (zv && /\*\W*$/.test(x.f))); praleista = 0; }
        else praleista++;
      }
    });
    // Priedas tame pačiame faile: antraštės eilutė, po kurios yra turinio (ne kito priedo eilutė ir ne dokumento pabaiga)
    var antr = eil.map(function (e) { var m = e.f.length < 200 && (PR_EIL.exec(e.f) || new RegExp("^" + TS_VARD + "\\s+(\\d{1,2})\\s*priedas(?![a-z])()(.*)$").exec(e.f)); return m ? +(m[1] || m[2]) : 0; });
    antr.forEach(function (n, i) {
      if (!n || !P[n]) return;
      var kiek = 0;
      for (var j = i + 1; j < eil.length && !antr[j] && kiek < 400; j++) kiek += eil[j].t.length;
      // vien „TS 1 priedas“ ar „1 priedas“ atskira eilute (po jos - brėžinys ar trumpas tekstas) - irgi antraštė
      if (kiek >= 400 || VIEN_ANTR.test(eil[i].f)) P[n].viduje = true;
    });
    // Tas pats pavadinimas TS yra ir kitoje vietoje (priedas pridėtas kitu numeriu) - ne trūkumas
    Object.keys(P).forEach(function (k) {
      var pav = eilNorm(P[k].pav);
      if (pav.length > 15 && eil.filter(function (e) { return e.f.indexOf(pav) >= 0; }).length > 1) P[k].viduje = true;
    });
    return Object.keys(P).map(function (k) { return P[k]; });
  }
  function zodziai(t) { return be(t).split(/[^a-z0-9]+/).filter(function (z) { return z.length > 3 && !/^(pried|lap[au]|technin|specifikacij|pagal|litgrid)/.test(z); }).map(function (z) { return z.slice(0, 7); }); }
  function yraFailas(p, nr, failai, spsNr) {
    var n = p.n, z = zodziai(p.pav);
    var reTs = new RegExp("(?:" + TS_VARD + "\\s*(?:nr\\.?\\s*)?0?" + n + "\\s*[.]?\\s*(?:pried|annex|[-–. ]\\s*\\D|$)|" + TS_VARD + "[^/›]{0,12}pried[a-z]*\\.?\\s*(?:nr\\.?\\s*)?0?" + n + "(?!\\d)" +
      (nr ? "|(?:^|[^\\d])0?" + nr + "\\s*pried[a-z]*[\\s.,-]*0?" + n + "(?!\\d)|(?:^|[^\\d])0?" + nr + "\\s*[.-]\\s*0?" + n + "(?!\\d)" : "") + ")");
    var rePr = new RegExp("^(?:0?" + n + "\\s*[.]?\\s*pried|pried[a-z]*\\.?\\s*(?:nr\\.?\\s*)?0?" + n + "(?!\\d))");
    return failai.some(function (f) {
      var seg = f.split(/\s*[›/]\s*/), v = seg[seg.length - 1];
      if (seg.some(function (s) { return reTs.test(s); })) return true;
      if (/pried(ai|u)(?![a-z])/.test(v) && /technin|(^|[^a-z])ts([^a-z]|$)/.test(v)) return true;
      if (n === 1 && /(^|[^a-z])ts\s*priedas(?!\s*(nr\.?\s*)?\d)/.test(v)) return true;      // vienintelis priedas be numerio
      // „1 priedas ...“ - TS priedas, kai jis TS aplanke ar archyve arba kai SPS tokio numerio priedo neturi
      if (seg.some(function (s, i) { return rePr.test(s) && (!spsNr[n] || seg.slice(0, i).some(function (a) { return /technin|(^|[^a-z])ts([^a-z]|$)/.test(a); })); })) return true;
      if (z.length < 2) return false;
      var fz = zodziai(v), b = z.filter(function (x) { return fz.indexOf(x) >= 0; }).length;
      return b >= Math.max(2, Math.ceil(z.length * 0.5));
    });
  }

  /* ---------------------------------------------------------------- sutarties priedai */
  /* Sutarties projekto priedų sąrašas („15.4. Priedas Nr. 4 | Trišalės sutarties projektas“) ir paketo failai - pagal pavadinimą, nes numeriai
     sutartyje ir failų varduose dažnai skiriasi. Nevertinama, kas atsiranda tik sudarant sutartį ar yra pats paketas. */
  var SS_EIL = /^(?:\d{1,2}\s*\.\s*){1,2}\d{0,2}\s*\.?\s*\|?\s*priedas\s*nr\.?\s*(\d{1,2})[\s.|:–-]*(.*)$/;
  var SS_NE = /pasiulym|pirkimo\s+dokument|technin[a-z]*\s+(?:specifikac|uzduot)|uztikrinim|garantij|polis|sarasas|jungtines\s+veiklos|grafik|protokol|igaliojim/;
  var SS_TURI = [   // [priedas sutartyje, failo vardas ar antraštė]
    { re: /trisal/, yra: /trisal|tiesiogin[a-z]*\s+atsisk|tripartite|direct\s+(?:payment|settlement)/ },
    { re: /asmens\s+duomen/, yra: /asmens\s+duomen|personal\s+data|(?:^|[^a-z])(?:bdar|adts?)(?![a-z])/ },
    { re: /bendrosios/, yra: /bendrosios[a-z\s]*sutarties|sutarties\s+(?:bendrosios|bs)|(?:^|[^a-z])bs(?![a-z])|general\s+(?:terms|conditions|contract)/ },
    { re: /bank|draudim[a-z]*\s+bendrov/, yra: /bank[a-z]*[a-z\s\/,]*(?:saras|draudim)|(?:saras|reikalavim|priimtin)[a-z\s\/,]*bank|draudimo\s+bendrov|list[a-z\s]*bank|insurance\s+compan/, sar: true }
  ];
  /* Projektavimo ir rangos sutartys (2026-12-31): po antraštės „Sutarties priedai“ ar „Sutarties dokumentai ir priedai“ - viena pastraipa
     („1 priedas. ...;2 priedas. ...“) arba eilutės be numerių. Čia sąrašai ir formos pridedami, todėl netinka tik tai, kas atsiranda sudarant sutartį. */
  var SR_ANTR = /^(?:\d{1,2}\s*[.)]\s*)?sutarties\s+(?:dokumentai\s+ir\s+)?priedai\s*[:.]?$/;
  var SR_GALAS = /^(?:jeigu\s|salys\s|tai\s+patvirtin|(?:\d{1,2}\s*[.)]\s*)?saliu\s|uzsakov\w*\s+vardu)/;
  var SR_NE = /pasiulym|pirkimo\s+(?:dokument|salyg)|technin[a-z]*\s+(?:specifikac|uzduot)|uztikrinim|polis|draudimo\s+liudijim|(?:subrangov|subtiekej|specialist)[a-z,\s]*(?:\(|\)|sarasas)|vadovu\s|darbu\s+etapai|kiti\s+priedai|sudaroma|specialiosios|nurodyti\s+dokument|nurodytais\s+dokument/;
  var SR_TURI = [
    { re: /saugaus\s+darb/, yra: /saug[a-z]*\s+darb/ },
    { re: /darb[a-z]*\s+organizavimo\s+ir\s+vykdymo/, yra: /darb[a-z]*\s+organizav/, ne: /saug[a-z]*\s+darb/ },
    { re: /objekt[a-z]*\s+statybos.*dokumentacij/, yra: /stat.*rekonstr|statyb.*dokumentac/ },
    { re: /ziniaras/, yra: /ziniaras/ },
    { re: /grafik/, yra: /grafik/ },
    { re: /ivertinimo\s+komisij/, yra: /ivertinimo\s+komisij|(?:^|[^a-z])tik(?![a-z])/ }
  ];
  function rangosPriedai(eil) {
    var P = [];
    for (var i = 0; i < eil.length && !SR_ANTR.test(eilNorm(eil[i].t)); i++);
    for (var j = i + 1; j < eil.length && j <= i + 60; j++) {
      var t = eil[j].t, f = eilNorm(t);
      if (j > i + 1 && SR_GALAS.test(f)) break;
      var dal = t.split(/[;\s]*(?=(?:^|;|\d{0,2})\s*\d{1,2}\s*\.?\s*priedas\s*[.:–-])/i).filter(function (x) { return /^\W*\d{1,2}\s*\.?\s*priedas/i.test(x); });
      if (!dal.length && (t.length > 230 || /:$/.test(t))) continue;
      (dal.length ? dal : [t]).forEach(function (x) {
        var m = /^\W*(\d{1,2})\s*\.?\s*priedas\s*[.:–-]*\s*(.*)$/i.exec(x), pav = (m ? m[2] : x).replace(/[\s.;]+$/, ""), pf = be(pav);
        if (pf.length < 8 || SR_NE.test(pf)) return;
        P.push({ n: m ? +m[1] : 0, pav: pav, i: j, g: SS_TURI.concat(SR_TURI).filter(function (y) { return y.re.test(pf); })[0] || null, e: eil[j] });
      });
    }
    return P;
  }
  function sutartiesPriedai(ss, docs) {
    var eil = [], P = [], turi = {};
    ((ss && ss.blocks) || []).forEach(function (b) { if (!(b.loc && b.loc.stulpelis === "en")) eil.push({ t: String(b.text || "").replace(/\s+/g, " ").trim(), loc: b.loc || null }); });
    eil.forEach(function (e, i) {
      var f = eilNorm(e.t), m = f.length < 400 && SS_EIL.exec(f);
      if (!m || turi[m[1]]) return;
      var likutis = e.t.slice(e.t.length - m[2].length), pav = likutis.split(/\s*\|\s*/)[0].replace(/[\s.;]+$/, ""), pf = be(pav);
      var g = SS_TURI.filter(function (x) { return x.re.test(pf); })[0];
      // „?“ šablono tuščia vieta ar angliškas stulpelis vietoj pavadinimo - nevertinama
      if (pf.length < 8 || /annex/.test(pf) || (SS_NE.test(pf) && !(g && g.sar))) return;
      turi[m[1]] = 1;
      P.push({ n: +m[1], pav: pav, g: g || null, i: i, vietos: [{ citata: iskarpa(e.t, 220), loc: e.loc, docId: ss.id }] });
    });
    if (!P.length && !eil.some(function (e) { return SS_EIL.test(eilNorm(e.t)); }))
      P = rangosPriedai(eil).map(function (p) { return { n: p.n, pav: p.pav, g: p.g, i: p.i, vietos: [{ citata: iskarpa(p.pav, 220), loc: p.e.loc, docId: ss.id }] }; });
    // Eilutės be numerių: kitas sąrašo priedas - ne šio priedo antraštė, todėl savo faile žiūrima tik po viso sąrašo
    var galas = P.reduce(function (m, p) { return p.n ? m : Math.max(m, p.i); }, -1);
    P.forEach(function (p) {
      var z = zodziai(p.pav).filter(function (x) { return !/^(sutart|projekt(?!av)|forma)/.test(x); });
      p.z = z.filter(function (x) { return !/^(saras|apras|tvark|sablon)/.test(x); });   // „sąrašas“ yra dešimtyje failų vardų
      if (!p.z.length) p.z = z;
    });
    var dalis = function (z, fz) { return z.length ? z.filter(function (x) { return fz.indexOf(x) >= 0; }).length / z.length : 0; };
    P.forEach(function (p) {
      var z = p.z;
      var tinka = function (t, viduje) {
        if (p.g) return p.g.yra.test(t) && !(p.g.ne && p.g.ne.test(t));
        var fz = zodziai(t), k = dalis(z, fz);
        // Failas, kurio vardas labiau tinka kitam to paties sąrašo priedui, šio neatstoja („... paslaugų teikimui“ ir „... projektavimui ir diegimui“)
        return !z.length || (k >= (viduje ? 0.8 : 0.5) && !P.some(function (q) { return q !== p && !q.g && dalis(q.z, fz) > k; }));
      };
      p.yra = (docs || []).some(function (d) {
        if (!d) return false;
        if (d.id !== ss.id && tinka(failoVardas(d).split(/\s*[›/]\s*/).pop())) return true;
        // Priedas kito failo viduje ar po sutarties parašų: trumpa antraštės eilutė; kitų priedų sąrašai ir nuorodos sakinyje - ne
        return (d.blocks || []).some(function (b, i) {
          var t = eilNorm(b.text || "");
          if (t.length < 8 || t.length > 140 || SS_EIL.test(t) || /^\d+\s*\.\s*\d/.test(t) || (d.id === ss.id && i <= Math.max(p.i, galas))) return false;
          if (d.id !== ss.id && i > 6) return false;
          return tinka(t, true);
        });
      });
    });
    return P;
  }

  /* ---------------------------------------------------------------- kvalifikacijos data */
  /* Iki kada turi būti įgyta kvalifikacija ir iki kada skaičiuojamas patirties laikotarpis: iki paraiškų ar iki pasiūlymų pateikimo termino
     pabaigos (2026-12-31; dėl tokio prieštaravimo viename pirkime po tiekėjo klausimo keistos SPS). Tik SPS ir kvalifikacijos priedas. */
  var KV_SAK = /(kvalifikacij[a-z]*\s+(?:turi|privalo)|igyt|per\s+(?:paskutini|pastar)[a-z]*\s)/;
  var KV_DATA = /iki\s+(?:pirmini[a-z]*\s+)?(paraisk|pasiulym)[a-z]*\s+(?:pateikimo|priemimo)\s+termin/g;
  function kvalifikacijosDatos(doc) {
    var out = [];
    sakiniai(doc).forEach(function (s) {
      var f = be(s.t), m;
      if (!KV_SAK.test(f)) return;
      KV_DATA.lastIndex = 0;
      while ((m = KV_DATA.exec(f))) out.push({ data: m[1] === "paraisk" ? "paraiskos" : "pasiulymai", citata: iskarpa(s.t.slice(Math.max(0, m.index - 130)), 260), loc: s.loc, docId: doc.id });
    });
    return out;
  }

  /* ---------------------------------------------------------------- visa patikra */
  function tikrink(o) {
    o = o || {};
    var docs = (o.docs || []).filter(function (d) { return d && d.id && (d.blocks || []).length; });
    var vaid = o.vaidmenys || {};
    var ts = docs.filter(function (d) { return vaid[d.id] === "ts"; });
    var sut = docs.filter(function (d) { return vaid[d.id] === "sutartis"; });
    var sps = docs.filter(function (d) { return vaid[d.id] === "sps"; });
    var r = {};

    // Terminai: sutarties ir TS ta pačia atskaita
    if (!ts.length || !sut.length) r.terminai = { busena: "nepatikrinta", priezastis: !ts.length ? "be_ts" : "be_sutarties", radiniai: [] };
    else {
      var T = [], S = [];
      ts.forEach(function (d) { T = T.concat(terminai(d)); });
      sut.forEach(function (d) { S = S.concat(terminai(d)); });
      var rad = [], palyginta = 0;
      ["uzsakymas", "sutartis"].forEach(function (ink) {
        var s = S.filter(function (x) { return x.inkaras === ink; }), t = T.filter(function (x) { return x.inkaras === ink; });
        if (!s.length || !t.length) return;
        palyginta++;
        if (t.some(function (x) { return s.some(function (y) { return y.raktas === x.raktas; }); })) return;
        if (ink === "sutartis") {
          // Nuo sutarties įsigaliojimo TS dažnai nurodo tarpinius etapus (trumpesnius už visą terminą) - radinys tik kai TS terminas ilgesnis
          var sMax = Math.max.apply(null, s.map(function (y) { return dienos(y.raktas); }));
          var ilg = t.filter(function (x) { return dienos(x.raktas) > sMax; });
          if (!ilg.length) return;
          var sm = s.filter(function (y) { return dienos(y.raktas) === sMax; })[0];
          rad.push({ inkaras: ink, sutartis: sm, ts: ilg.slice(0, 3), ilgesnis: true });
          return;
        }
        rad.push({ inkaras: ink, sutartis: s[0], ts: t.slice(0, 3) });
      });
      r.terminai = { busena: !palyginta ? "nepatikrinta" : rad.length ? "radinys" : "gerai", priezastis: palyginta ? "" : "be_terminu", radiniai: rad };
    }

    // Žalieji: SPS teiginys prieš TS ir sutartį
    var teig = null;
    sps.some(function (d) { teig = zaliujuTeiginys(d); return !!teig; });
    if (!teig) r.zalieji = { busena: "nepatikrinta", priezastis: sps.length ? "be_teiginio" : "be_sps", radiniai: [] };
    else if ((teig.ts && !ts.length) || (teig.sutartis && !sut.length)) r.zalieji = { busena: "nepatikrinta", priezastis: "be_dokumento", teiginys: teig, radiniai: [] };
    else {
      var poz = [];
      if (teig.ts) ts.forEach(function (d) { poz = poz.concat(zaliujuPozymiai(d, "ts")); });
      if (teig.sutartis) sut.forEach(function (d) { poz = poz.concat(zaliujuPozymiai(d, "sutartis")); });
      r.zalieji = { busena: poz.length ? "gerai" : "radinys", priezastis: "", teiginys: teig, pozymiai: poz.length, radiniai: poz.length ? [] : [{ teiginys: teig, ts: teig.ts, sutartis: teig.sutartis }] };
    }

    // Kvalifikacijos reikalavimai TS (tas pats sakinys keliose TS redakcijose - vieną kartą)
    if (!ts.length) r.kvalifikacija = { busena: "nepatikrinta", priezastis: "be_ts", radiniai: [] };
    else {
      var kv = [], buvo = {};
      ts.forEach(function (d) { kvalifikacija(d).forEach(function (x) { var k = be(x.citata); if (!buvo[k]) { buvo[k] = 1; kv.push(x); } }); });
      kv.forEach(function (x) {
        if (x.rusis !== "vadyba") return;
        sps.some(function (d) {
          return sakiniai(d).some(function (s) {
            var f = be(s.t);
            if (f.indexOf(x.standartas.toLowerCase()) < 0) return false;
            x.sps = { citata: iskarpa(s.t, 220), loc: s.loc, docId: d.id, lygiavertis: LYGIAVERTIS.test(f) };
            return true;
          });
        });
      });
      // TS ir SPS tas pats vadybos sistemos standartas ir abiejose - su lygiaverčiu („arba lygiavertis“, „ar kitus ... standartus“): ne radinys
      kv = kv.filter(function (x) { return !(x.rusis === "vadyba" && x.sps && x.sps.lygiavertis && LYG_TS.test(be(x.citata))); });
      r.kvalifikacija = { busena: kv.length ? "radinys" : "gerai", priezastis: "", radiniai: kv };
    }

    // Standartai be „arba lygiavertis“ (kiekvienai TS atskirai; ta pati redakcija - vieną kartą)
    if (!ts.length) r.standartai = { busena: "nepatikrinta", priezastis: "be_ts", radiniai: [] };
    else {
      var st = [], nuorodu = 0, matyta = {};
      ts.forEach(function (d) {
        var x = standartai(d);
        nuorodu += x.nuorodu;
        if (x.bendra || !x.beLygiaverciu.length) return;
        var raktas = x.beLygiaverciu.map(function (y) { return be(y.citata); }).join("|");
        if (matyta[raktas]) return;
        matyta[raktas] = 1;
        st.push({ docId: d.id, n: x.beLygiaverciu.length, vietos: x.beLygiaverciu.slice(0, 3) });
      });
      r.standartai = { busena: !nuorodu ? "nepatikrinta" : st.length ? "radinys" : "gerai", priezastis: nuorodu ? "" : "be_standartu", radiniai: st };
    }
    // TS priedai: paminėtas techninėje specifikacijoje, o pakete tokio failo ir tokios antraštės TS faile nėra
    var archyvai = (o.docs || []).filter(function (d) { return d && /\.(7z|rar|tar|gz|tgz|bz2|xz)$/i.test(d.name || ""); });
    if (!ts.length) r.ts_priedai = { busena: "nepatikrinta", priezastis: "be_ts", radiniai: [] };
    else {
      var spsNr = {}, spsTs = 0, pam = 0, tr = {};
      (o.spsPriedai || []).forEach(function (p) { spsNr[p.n] = 1; if (/techni[a-z]*\s+(specifikacij|uzduot)/.test(be(p.pav))) spsTs = p.n; });
      ts.forEach(function (d) {
        var failai = (o.docs || []).filter(function (x) { return x && x.id !== d.id; }).map(failoVardas);
        tsPriedai(d, spsTs).forEach(function (p) {
          pam++;
          if (p.viduje || p.veliau || tr[p.n] || yraFailas(p, spsTs, failai, spsNr)) return;
          tr[p.n] = p;
        });
      });
      var trk = Object.keys(tr).map(function (k) { return tr[k]; });
      r.ts_priedai = !pam ? { busena: "nepatikrinta", priezastis: "be_ts_priedu", radiniai: [] }
        : trk.length && archyvai.length ? { busena: "nepatikrinta", priezastis: "archyvas", radiniai: [] }
        : { busena: trk.length ? "radinys" : "gerai", priezastis: "", radiniai: trk };
    }

    // Sutarties projekto priedų sąrašas
    if (!sut.length) r.sutarties_priedai = { busena: "nepatikrinta", priezastis: "be_sutarties", radiniai: [] };
    else {
      var sp = [], sTr;
      sut.forEach(function (d) { sp = sp.concat(sutartiesPriedai(d, o.docs || [])); });
      sTr = sp.filter(function (p, i) { return !p.yra && sp.findIndex(function (x) { return !x.yra && be(x.pav) === be(p.pav); }) === i; });
      r.sutarties_priedai = !sp.length ? { busena: "nepatikrinta", priezastis: "be_ss_priedu", radiniai: [] }
        : sTr.length && archyvai.length ? { busena: "nepatikrinta", priezastis: "archyvas", radiniai: [] }
        : { busena: sTr.length ? "radinys" : "gerai", priezastis: "", radiniai: sTr };
    }

    // Kvalifikacijos data: SPS (naudojama redakcija) ir kvalifikacijos reikalavimų priedas
    var kd = [], kdDocs = (o.sps ? [o.sps] : sps).concat(docs.filter(function (d) {
      return vaid[d.id] === "priedas" && /kvalifikacij[a-z]*[^/›]*reikalavim|kvalifikacini/.test(failoVardas(d).split(/[›/]/).pop());
    }));
    kdDocs.forEach(function (d) { kd = kd.concat(kvalifikacijosDatos(d)); });
    var kPar = kd.filter(function (x) { return x.data === "paraiskos"; }), kPas = kd.filter(function (x) { return x.data === "pasiulymai"; });
    r.kvalifikacijos_data = !kd.length ? { busena: "nepatikrinta", priezastis: kdDocs.length ? "be_kval_datos" : "be_sps", radiniai: [] }
      : { busena: kPar.length && kPas.length ? "radinys" : "gerai", priezastis: "", radiniai: kPar.length && kPas.length ? [{ paraiskos: kPar[0], pasiulymai: kPas[0] }] : [] };
    return r;
  }

  global.GP_NUOSEKLUMAS = { version: "1.1.0", tikrink: tikrink, sakiniai: sakiniai, terminai: terminai, zaliujuTeiginys: zaliujuTeiginys,
    zaliujuPozymiai: zaliujuPozymiai, kvalifikacija: kvalifikacija, standartai: standartai, tsPriedai: tsPriedai, sutartiesPriedai: sutartiesPriedai, kvalifikacijosDatos: kvalifikacijosDatos };
})(typeof window !== "undefined" ? window : this);
