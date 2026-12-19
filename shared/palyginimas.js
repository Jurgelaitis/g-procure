/* ============================================================================
 * G-Procure  shared/palyginimas.js   (v1.0, 2026-10-06)
 * Pirkimo dokumento palyginimas su standartine forma (LITGRID šablonu) ir su ankstesne versija (GP_PALYGINIMAS).
 * Planas ir matavimai - docs/salygos/auditas-planas-2026-10.md (naudotojo užduotis ir sprendimai 2026-10-06).
 *
 *   await GP_PALYGINIMAS.skaityk(ArrayBuffer | Blob | Uint8Array) -> { pastraipos, pasas }      (reikia JSZip)
 *   GP_PALYGINIMAS.pastraipos(xml | Document)       -> [{ t, n, red, i, lent, toc, antraste }]   (word/document.xml)
 *   GP_PALYGINIMAS.norm(t), maisa(t)                -> palyginimui normalizuotas tekstas; trumpa teksto maiša (14 šešioliktainių)
 *   GP_PALYGINIMAS.formosMaisa(pastraipos)          -> formos versijos maiša (normalizuotas tekstas, be formatavimo)
 *   GP_PALYGINIMAS.atpazink(dok, formos)            -> [{ id, balas }] - kuri forma (šablonas) labiausiai tinka (visi šablonai įkelti)
 *   GP_PALYGINIMAS.identifikuok(dok, rodykle)       -> [{ id, balas, apreptis, tikslumas }] - tas pats pagal formu-versijos.json rodyklę
 *   GP_PALYGINIMAS.kitosVersijos(irasas)            -> { maiša: versija } - ankstesnių oficialių formų pastraipos (lygink parinktis)
 *   GP_PALYGINIMAS.raktas(pakeitimas, formosId)     -> sprendimo raktas (ataskaitos sprendimai rodomi kitoje paketo versijoje)
 *   GP_PALYGINIMAS.lygink(forma, dok, { zemelapis, kitosVersijos, sutartis }) -> { pakeitimai, statistika }  - klasifikuoti skirtumai
 *                                                    (sutartis - sutarties BS / SS: formos `vieta` pastraipos ir tik žemėlapio dalys)
 *   GP_PALYGINIMAS.pagalPasa(pasas, dok, forma)     -> tas pats rezultatas, bet tiksliai: kas pakeista PO generavimo
 *   GP_PALYGINIMAS.zodziai(a, b)                    -> [{ o: "=" | "-" | "+", t }] - pakeitimas žodžių lygiu
 *   GP_PALYGINIMAS.pasoXml(info, pastraipos)        -> generavimo paso XML (customXml dalis, žr. PP-salygos/variklis.js GPDocx.pasas)
 *
 * Pakeitimo rūšys (`rusis`): nukrypimas (pakeista, pašalinta ar pridėta nekintama formos nuostata) - VPK turi matyti;
 * neprivaloma (pašalinta sąlyginė formos dalis: žemėlapio šaka, „Jei keliamas ...“ papunktis, nacionalinio saugumo dalis, lentelės
 * eilutė); uzpildyta (raudonas sluoksnis, tuščios vietos, „A / B“ pasirinkimas); techninis (turinys, numeracija, skyryba, priedų
 * sąrašas, perkelta). Niekas nepaslepiama - rūšis tik nusako, kaip rodoma (nukrypimai - radiniai, kiti - suskleistose grupėse).
 *
 * Išmatuota (2026-10-06): 10 tikrų paskelbtų LITGRID dokumentų - forma atpažinta visiems, BPS sutampa pastraipa į pastraipą;
 * modulio sugeneruotas paketas be paso - ~5 % neatpažintų pakeitimų, su pasu - 0. Nieko nesaugo ir nesiunčia.
 * ========================================================================== */
(function (global) {
  "use strict";
  if (global.GP_PALYGINIMAS) return;
  var NS_W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
  var NS_PASAS = "https://g-procure.com/pasas/1";

  /* ---------------------------------------------------------------- tekstas */
  function raudona(v) {
    v = String(v || "").toUpperCase();
    if (!/^[0-9A-F]{6}$/.test(v)) return false;
    var r = parseInt(v.slice(0, 2), 16), g = parseInt(v.slice(2, 4), 16), b = parseInt(v.slice(4), 16);
    return r >= 0xB0 && g <= 0x50 && b <= 0x50;
  }
  function norm(s) {
    s = String(s || "").replace(/[„“”"]/g, "\"").replace(/[\u2013\u2014]/g, "-").replace(/\u00a0/g, " ");
    s = s.replace(/^\s*(\d+(\.\d+)+(?=\s)|\d+(\.\d+)*\.)\s*/, "");   // numeris tekstu (GPNum) ar ranka; ir „13.1 Priedas“ be taško
    s = s.replace(/ĮMONĖS PAVADINIMAS/g, "LITGRID AB").replace(/\/LITGRID AB\//g, "LITGRID AB");
    return s.replace(/\s+/g, " ").trim().toLowerCase();
  }
  // cyrb53 - greita 53 bitų maiša; paso pastraipoms (kriptografinė nereikalinga: lyginamas tas pats dokumentas)
  function maisa(t) {
    var h1 = 0xdeadbeef, h2 = 0x41c6ce57, s = String(t || "");
    for (var i = 0; i < s.length; i++) { var ch = s.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    var n = 4294967296 * (2097151 & h2) + (h1 >>> 0);
    return ("0000000000000" + n.toString(16)).slice(-14);
  }
  var ANTRASTE = /^\s*\d+\.\s*[A-ZĄČĘĖĮŠŲŪŽ][A-ZĄČĘĖĮŠŲŪŽ0-9 ,\-–()/„“"]{3,}$/;
  var TURINIO_EILUTE = /^[0-9. ]*[A-ZĄČĘĖĮŠŲŪŽ][A-ZĄČĘĖĮŠŲŪŽ ,()–\-/„“"]+\s\d{1,3}$/;

  function el(n, vardas) { return n.getElementsByTagNameNS ? n.getElementsByTagNameNS(NS_W, vardas) : []; }
  function pastraipos(xml) {
    var doc = typeof xml === "string" ? new DOMParser().parseFromString(xml, "application/xml") : xml;
    var body = el(doc, "body")[0];
    if (!body) return [];
    var ps = el(body, "p"), out = [];
    for (var i = 0; i < ps.length; i++) {
      var p = ps[i], txt = "", red = false;
      var runs = el(p, "r");
      for (var j = 0; j < runs.length; j++) {
        var r = runs[j], t = "";
        for (var k = 0; k < r.childNodes.length; k++) {
          var c = r.childNodes[k];
          if (c.namespaceURI !== NS_W) continue;
          if (c.localName === "t") t += c.textContent; else if (c.localName === "tab") t += " ";
        }
        if (!t) continue;
        var col = el(r, "color")[0];
        if (col && raudona(col.getAttributeNS(NS_W, "val") || col.getAttribute("w:val")) && t.trim()) red = true;
        txt += t;
      }
      var tekstas = txt.replace(/\s+/g, " ").trim();
      if (!tekstas) continue;
      var lent = false, q = p.parentNode;
      while (q && q !== body) { if (q.namespaceURI === NS_W && q.localName === "tbl") { lent = true; break; } q = q.parentNode; }
      var st = el(p, "pStyle")[0], stilius = st ? (st.getAttributeNS(NS_W, "val") || st.getAttribute("w:val") || "") : "";
      out.push({ t: tekstas, n: norm(tekstas), red: red, i: i, lent: lent,
                 toc: /^(TOC|Turinys)/i.test(stilius) || TURINIO_EILUTE.test(tekstas),
                 antraste: /^Heading|^Antra/i.test(stilius) || ANTRASTE.test(tekstas) });
    }
    return out;
  }
  function formosMaisa(ps) { return maisa(ps.map(function (x) { return x.n; }).join("\n")); }

  /* ---------------------------------------------------------------- skaitymas */
  async function skaityk(failas) {
    if (!global.JSZip) throw new Error("JSZip neįkeltas - DOCX failo perskaityti negalima");
    var buf = failas && failas.arrayBuffer ? await failas.arrayBuffer() : failas;
    var zip = await global.JSZip.loadAsync(buf);
    var f = zip.file("word/document.xml");
    if (!f) throw new Error("tai ne Word (DOCX) dokumentas");
    var ps = pastraipos(await f.async("string"));
    var pasas = null, items = zip.file(/^customXml\/item\d+\.xml$/);
    for (var i = 0; i < items.length && !pasas; i++) {
      var x = await items[i].async("string");
      if (x.indexOf(NS_PASAS) >= 0) pasas = skaitykPasa(x);
    }
    return { pastraipos: ps, pasas: pasas };
  }

  /* ---------------------------------------------------------------- generavimo pasas */
  /* Naudotojo sprendimas 2026-10-06: pase - šablonas, formos versija ir sugeneruoto dokumento pastraipų maišos, BE atsakymų
     (atsakymuose yra numatoma vertė, o failas skelbiamas CVP IS). Iš maišų negalima atkurti teksto, bet galima tiksliai pasakyti,
     kurios pastraipos pakeistos po generavimo. */
  function xe(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" }[c]; }); }
  function pasoXml(info, ps) {
    info = info || {};
    return "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n<pasas xmlns=\"" + NS_PASAS + "\" versija=\"1\"" +
      " sablonas=\"" + xe(info.sablonas) + "\" forma=\"" + xe(info.forma) + "\" data=\"" + xe(info.data) + "\" modulis=\"" + xe(info.modulis || "PP-salygos") + "\">" +
      "<pastraipos>" + ps.map(function (x) { return maisa(x.n); }).join(" ") + "</pastraipos></pasas>";
  }
  function skaitykPasa(xml) {
    var d = new DOMParser().parseFromString(xml, "application/xml"), r = d.documentElement;
    if (!r || r.namespaceURI !== NS_PASAS || r.localName !== "pasas") return null;
    var p = r.getElementsByTagNameNS(NS_PASAS, "pastraipos")[0];
    return { versija: r.getAttribute("versija"), sablonas: r.getAttribute("sablonas"), forma: r.getAttribute("forma"),
             data: r.getAttribute("data"), modulis: r.getAttribute("modulis"),
             pastraipos: p ? p.textContent.trim().split(/\s+/).filter(Boolean) : [] };
  }

  /* ---------------------------------------------------------------- sulyginimas */
  // LCS pagal lygias eilutes (maišos), tada tarpuose - panašumo poros (bigramų Dice >= 0,6), tada perkėlimai
  function lcsPoros(A, B) {
    var n = A.length, m = B.length, W = m + 1, L = new Uint16Array((n + 1) * W);
    for (var i = n - 1; i >= 0; i--) for (var j = m - 1; j >= 0; j--)
      L[i * W + j] = A[i] === B[j] ? L[(i + 1) * W + j + 1] + 1 : Math.max(L[(i + 1) * W + j], L[i * W + j + 1]);
    var out = [], a = 0, b = 0;
    while (a < n && b < m) {
      if (A[a] === B[b]) { out.push([a, b]); a++; b++; }
      else if (L[(a + 1) * W + b] >= L[a * W + b + 1]) a++; else b++;
    }
    return out;
  }
  function bigramos(s) { var m = {}; for (var i = 0; i < s.length - 1; i++) { var k = s.substr(i, 2); m[k] = (m[k] || 0) + 1; } return m; }
  function panasumas(a, b) {
    if (a === b) return 1;
    if (a.length < 2 || b.length < 2) return 0;
    var A = bigramos(a), B = bigramos(b), bend = 0, na = a.length - 1, nb = b.length - 1;
    for (var k in A) if (B[k]) bend += Math.min(A[k], B[k]);
    return 2 * bend / (na + nb);
  }
  /* -> [{ op: "=" | "~" | "-" | "+" | "perkelta", a, b }] (a, b - indeksai sąrašuose; "~" - pakeista pastraipa) */
  /* vietos[i] = true - formos pastraipa su pildoma vieta ar raudonu tekstu: tarpe ji poruojama su likusia dokumento pastraipa
     (pirma - pagal pradžią prieš vietą, tada - iš eilės), net jei tekstas mažai panašus („Vykdomas [Pasirinkite].“ -> „Vykdomas
     Supaprastintas pirkimas ...“, raudona data -> „2026 m. rugsėjo 29 d.“) */
  /* vietos[i] - pildoma vieta (artimesnė pora, pagal pradžią); leidz[i] - leidžiami variantai (RegExp, sutarties išskleidžiamas sąrašas);
     pozicija[i] - neradus poros, vieta poruojama su likusia tos pačios vietos dokumento pastraipa (numatyta - kaip vietos) */
  var PORA_SU_NUOSTATA = { nuo: 0.3, zodziu: 0.5 };
  /* Bendrų žodžių dalis nuo trumpesniojo teksto žodžių: pakeistas tas pats sakinys - arti 1, nesusiję tekstai - iki ~0,35 */
  function zodziuBendrumas(a, b) {
    var zod = function (t) { var o = {}, n = 0; String(t || "").toLowerCase().split(/[^0-9a-ząčęėįšųūž]+/).forEach(function (w) { if (w && !o[w]) { o[w] = 1; n++; } }); return { o: o, n: n }; };
    var x = zod(a), y = zod(b), bend = 0;
    if (!x.n || !y.n) return 0;
    for (var w in x.o) if (y.o[w]) bend++;
    return bend / Math.min(x.n, y.n);
  }
  function sulygink(A, B, vietos, leidz, pozicija, variantai, beInkaro, numeriai) {
    pozicija = pozicija || vietos;
    // beInkaro[i] (2026-11-12, rangos SS derinimo terminai „Per 20 d. d.“ -> „Per 15 d. d.“): formos pastraipa nepriskiriama dokumento pastraipai
    // pagal tikslų tekstą - tas pats tekstas („Per 15 d. d.“) yra ir kitoje lentelės eilutėje; poruojama tarpe pagal leidžiamą formą (leidz)
    var poros = lcsPoros(beInkaro ? A.map(function (t, i) { return beInkaro[i] ? "\u0000" + i : t; }) : A, B), ops = [], pa = 0, pb = 0;
    function tarpas(a1, a2, b1, b2) {
      var naudota = {}, i, j, laikini = [];
      // pasirinkimo vieta (sutarties išskleidžiamas sąrašas ar griežta pildoma vieta): pirmiausia - pastraipa, kuri yra vienas jos variantų.
      // Atskiru ėjimu per visą tarpą (2026-10-12): kitaip ankstesnė nuostata be vietos pagal panašumą pasiimdavo jos pastraipą (darbų SS
      // 4.3 „... yra fiksuota suma“ ir 4.4 „... yra maksimali suma“ - prasideda vienodai)
      var pagalVarianta = {};
      if (leidz) for (i = a1; i < a2; i++) if (leidz[i]) for (j = b1; j < b2; j++) if (!naudota[j] && leidz[i].test(B[j])) { pagalVarianta[i] = j; naudota[j] = 1; break; }
      // panašios pastraipos - nuo panašiausios poros (2026-10-13): iš eilės einant, ankstesnė formos nuostata pasiimdavo dokumento pastraipą,
      // kuri kur kas panašesnė į vėlesnę (statybos rangos SS 12 p.: pasirinktas variantas „... pagal atliktus Darbų etapus, kaip nurodyta
      // priede Nr. 1.1.“ buvo suporuotas su variantu „... pagal Darbų žiniaraštį.“ ir rodytas kaip pakeista nuostata)
      var kand = [], pagalPanasuma = {};
      for (i = a1; i < a2; i++) if (pagalVarianta[i] == null) for (j = b1; j < b2; j++) {
        if (naudota[j]) continue;
        var r = panasumas(A[i], B[j]);
        if (r >= 0.6) kand.push({ i: i, j: j, r: r });
      }
      kand.sort(function (x, y) { return y.r - x.r; });
      kand.forEach(function (k) { if (pagalPanasuma[k.i] == null && !naudota[k.j]) { pagalPanasuma[k.i] = k; naudota[k.j] = 1; } });
      for (i = a1; i < a2; i++) {
        var geriausia = pagalVarianta[i] != null ? { j: pagalVarianta[i], r: 0 } : pagalPanasuma[i] || null;
        if (!geriausia && vietos && vietos[i]) {
          var pr = A[i].split(/\[|_{3,}|\.\.\.|…|pasirinkite/)[0].trim();
          if (pr.length >= 6) for (j = b1; j < b2; j++) if (!naudota[j] && B[j].indexOf(pr) === 0) { geriausia = { j: j, r: 0 }; break; }
        }
        if (geriausia) { naudota[geriausia.j] = 1; laikini.push({ op: "~", a: i, b: geriausia.j, r: geriausia.r }); }
        else laikini.push({ op: "-", a: i, b: null });
      }
      // likusios pildomos vietos - su likusiomis dokumento pastraipomis iš eilės (toje pačioje vietoje); pasirinkimo vieta su variantų sąrašu
      // (sutartis) - ne: ji jau ieškojo savo varianto, o iš eilės paimta gretima nuostata būtų „užpildyta“, tikroji - „pašalinta“
      if (vietos) {
        var likB = []; for (j = b1; j < b2; j++) if (!naudota[j]) likB.push(j);
        laikini.forEach(function (o) {
          if (o.op !== "-" || !pozicija || !pozicija[o.a] || !likB.length) return;
          // tame pačiame tarpe pašalinta nuostata be pildomos vietos, panašesnė į šią dokumento pastraipą (rangos SS: pakeistas pasirinktas
          // variantas greta varianto su „priede Nr. []“, 2026-10-10) - pora su ja, kitaip pakeitimas atrodytų kaip užpildyta vieta.
          // Nuo 2026-10-13 - tik kai sutampa ir žodžiai (PORA_SU_NUOSTATA.zodziu): nesusijusių tekstų raidžių porų panašumas siekia 0,25-0,5,
          // todėl rengėjo įrašytas tekstas (esminės sąlygos, kokybinių kriterijų tvarka) per atsitiktinį 0,001 skirtumą būdavo suporuojamas su
          // pašalintu variantu „Netaikoma (tuo atveju, jeigu ...)“ ir sugeneruota sutartis be generavimo paso rodyta su nukrypimu;
          // pakeistas variantas išlaiko daugumą savo žodžių, nesusijęs tekstas - ne
          var ro = panasumas(A[o.a], B[likB[0]]), kita = null;
          laikini.forEach(function (c) {
            if (c === o || c.op !== "-" || pozicija[c.a]) return;
            var rc = panasumas(A[c.a], B[likB[0]]);
            if (rc >= PORA_SU_NUOSTATA.nuo && rc > ro && zodziuBendrumas(A[c.a], B[likB[0]]) >= PORA_SU_NUOSTATA.zodziu && (!kita || rc > kita.r)) kita = { c: c, r: rc };
          });
          var t = kita ? kita.c : o;
          t.op = "~"; t.b = likB.shift(); t.r = kita ? kita.r : 0; naudota[t.b] = 1;
        });
      }
      laikini.forEach(function (o) { ops.push(o); });
      for (j = b1; j < b2; j++) if (!naudota[j]) ops.push({ op: "+", a: null, b: j });
    }
    poros.forEach(function (p) { tarpas(pa, p[0], pb, p[1]); ops.push({ op: "=", a: p[0], b: p[1] }); pa = p[0] + 1; pb = p[1] + 1; });
    tarpas(pa, A.length, pb, B.length);
    // pasirinkimo vieta ir jos variantas skirtingose vietose (LT/EN lentelės eilutė suskaidyta - pastraipų eilė kita): pora per visą dokumentą -
    // pirmoji tinkama pridėta pastraipa (eilė išlieka; artimiausia - ne: ji atima žymą iš gretimos nuostatos su nuoroda į pašalintą punktą,
    // išmatuota tikruose paketuose). Prieš perkėlimus (ketvirto piloto likučiai 2026-12-07): prekių LT/EN SS „12.2.3. Punktas netaikomas.“ kitaip
    // būdavo „perkelta“ į kitą formos pastraipą „Punktas netaikomas.“, o 12.2.3 rodytas pašalintu
    // Pridėta pastraipa, kurios tekstas lygus pašalintai formos pastraipai, lieka jos perkėlimui (antraštė be sąlygos ir to paties teksto 10.1
    // punktas), išskyrus žymą „Punktas netaikomas.“ - ji reikšminga tik savo vietoje. Vietos pačios formos tekstas dokumente yra (perkeltas) - vieta
    // kitos pastraipos nepasiima. Kelios žymos (prekių LT/EN SS: 9.8 ir 12.2.3 „Punktas netaikomas.“) - pirmiausia to paties punkto numerio
    // (`numeriai` - punktų numeriai iš pastraipų teksto), tada be numerio, tada pirmoji
    var minusT = {}, nrA = numeriai ? numeriai.a : [], nrB = numeriai ? numeriai.b : [];
    if (leidz) ops.forEach(function (o) { if (o.op === "-") minusT[A[o.a]] = 1; });
    if (leidz) ops.forEach(function (o) {
      if (o.op !== "-" || !leidz[o.a]) return;
      var tinka = [];
      for (var k = 0; k < ops.length; k++) {
        var q = ops[k];
        if (q.op !== "+") continue;
        if (B[q.b] === A[o.a]) return;
        if (leidz[o.a].test(B[q.b]) && (!minusT[B[q.b]] || NETAIKOMA_ZYME.test(B[q.b]))) tinka.push(q);
      }
      var na = nrA[o.a] || "", pas = (na && tinka.filter(function (y) { return nrB[y.b] === na; })[0]) ||
        (na && tinka.filter(function (y) { return !nrB[y.b]; })[0]) || tinka[0];
      if (pas) { o.op = "~"; o.b = pas.b; o.r = 0; pas.op = "x"; }
    });
    // perkėlimai: pašalinta ir pridėta to paties teksto pastraipa
    var prid = {};
    ops.forEach(function (o, k) { if (o.op === "+") (prid[B[o.b]] = prid[B[o.b]] || []).push(k); });
    ops.forEach(function (o) {
      if (o.op !== "-") return;
      var sar = prid[A[o.a]];
      if (sar && sar.length) { var k = sar.shift(); o.op = "perkelta"; o.b = ops[k].b; ops[k].op = "x"; }
    });
    // sutartis: pasirinkimo vietoje - ne formos variantas, bet į jį panašus tekstas (pakeistas variantas) - pora su artimiausiu variantu
    if (leidz && variantai) ops.forEach(function (o, k) {
      if (o.op !== "-" || !leidz[o.a] || !variantai[o.a]) return;
      var g = null;
      ops.forEach(function (y, q) {
        if (y.op !== "+" || Math.abs(q - k) > 6) return;
        variantai[o.a].forEach(function (v) { var r = panasumas(v.n, B[y.b]); if (r >= 0.6 && (!g || r > g.r)) g = { y: y, r: r, v: v.t }; });
      });
      if (g) { o.op = "~"; o.b = g.y.b; o.r = g.r; o.variantas = g.v; g.y.op = "x"; }
    });
    // sutartis: nuostata, kurios pora liko kitame tarpe (antraštė be „(taikoma, jeigu ...)“ sutapo su kitu tokio pat teksto punktu; LT/EN eilutė
    // suskaidyta - pastraipų eilė kita, o pastraipa dar ir pakeista) - pora su panašiausia pridėta pastraipa
    if (leidz) ops.forEach(function (o, k) {
      if (o.op !== "-" || leidz[o.a]) return;
      // greta - pakanka 0,6; toliau (LT/EN eilutė suskaidyta į kelias - pastraipų eilė kita) - tik labai panaši (0,85)
      var g = null;
      ops.forEach(function (y, q) {
        if (y.op !== "+") return;
        var r = panasumas(A[o.a], B[y.b]);
        if (r >= (Math.abs(q - k) <= 4 ? 0.6 : 0.85) && (!g || r > g.r)) g = { y: y, r: r };
      });
      if (g) { o.op = "~"; o.b = g.y.b; o.r = g.r; g.y.op = "x"; }
    });
    return ops.filter(function (o) { return o.op !== "x"; });
  }

  /* ---------------------------------------------------------------- žodžių lygis */
  function zodziai(a, b) {
    var A = String(a || "").match(/\s+|[^\s]+/g) || [], B = String(b || "").match(/\s+|[^\s]+/g) || [];
    if (A.length * B.length > 250000) return [{ o: "-", t: a }, { o: "+", t: b }];
    var poros = lcsPoros(A, B), out = [], pa = 0, pb = 0;
    function prid(o, t) { if (!t) return; var p = out[out.length - 1]; if (p && p.o === o) p.t += t; else out.push({ o: o, t: t }); }
    poros.forEach(function (p) {
      prid("-", A.slice(pa, p[0]).join("")); prid("+", B.slice(pb, p[1]).join("")); prid("=", A[p[0]]); pa = p[0] + 1; pb = p[1] + 1;
    });
    prid("-", A.slice(pa).join("")); prid("+", B.slice(pb).join(""));
    return out;
  }

  /* ---------------------------------------------------------------- neprivalomos formos dalys */
  /* Iš formos sandaros (ne ranka sudarytas sąrašas): žemėlapio blokai; „Jei / Jeigu ... :“ papunkčiai iki kito to paties ar
     aukštesnio lygio punkto; nacionalinio saugumo dalis; raudona sąlygos antraštė ir jos juodi punktai. */
  function neprivalomos(forma, zemelapis, tikZemelapis) {
    var s = {}, i, j;
    ((zemelapis && zemelapis.blokai) || []).forEach(function (b) {
      if (b.blokas && b.blokas.nuo != null) for (var k = b.blokas.nuo; k <= b.blokas.iki; k++) s["i" + k] = 1;
      if (b.i != null) s["i" + b.i] = 1;
    });
    // Sutartis: „jei / jeigu / kai ...“ ir nacionalinio saugumo nuostatos - sutarties sąlygos, ne rengėjo pasirinkimas - tik žemėlapio dalys
    if (tikZemelapis) return s;
    var lygis = function (t) { var m = /^\s*(\d+(?:\.\d+)*)\.?\s/.exec(t); return m ? m[1].split(".").length : 0; };
    var SALYGA = /^(\d+(\.\d+)*\.?\s*)?(jei|jeigu|kai)\s/i;
    var arba = function (x) { return x.red && /^\s*arba\s*$/i.test(x.t); };
    for (i = 0; i < forma.length; i++) {
      var x = forma[i];
      var salyga = (SALYGA.test(x.t) && /:\s*$/.test(x.t)) || (x.red && (SALYGA.test(x.t) || /:\s*$/.test(x.t)));
      var nac = /susij[eę]s su nacionaliniu saugumu/i.test(x.t);
      if (arba(x)) {
        // „ARBA“ tarp dviejų alternatyvų: abi pusės (iki ankstesnės ir kitos antraštės ar „ARBA“)
        s["i" + x.i] = 1;
        for (j = i - 1; j >= 0 && i - j <= 10 && !forma[j].antraste && !arba(forma[j]); j--) s["i" + forma[j].i] = 1;
        for (j = i + 1; j < forma.length && j - i <= 15 && !forma[j].antraste && !arba(forma[j]); j++) s["i" + forma[j].i] = 1;
        continue;
      }
      if (!salyga && !nac) continue;
      var lv = lygis(x.t);
      s["i" + x.i] = 1;
      // antraštė su dvitaškiu prieš sąlygą („Reikalavimai ... atitikimui:“) - tos pačios grupės dalis
      if (i > 0 && /:\s*$/.test(forma[i - 1].t) && !forma[i - 1].antraste && !forma[i - 1].red) s["i" + forma[i - 1].i] = 1;
      for (j = i + 1; j < forma.length; j++) {
        var y = forma[j];
        if (y.antraste || j - i > 40) break;
        var ly = lygis(y.t);
        if (lv && ly && ly <= lv) break;
        if (!lv && j > i + 1 && (SALYGA.test(y.t) || (y.red && /:\s*$/.test(y.t)) || arba(y))) break;
        s["i" + y.i] = 1;
      }
    }
    return s;
  }

  /* ---------------------------------------------------------------- klasifikacija */
  var SVARBUS_SKYRIUS = /(PAŠALINIMO|KVALIFIKACIJ|VERTINIM|UŽTIKRINIM|SUTARTIES|NACIONALIN|SANKCIJ|ŽALI|KAINA)/;
  var SVARBUS_TURINYS = /(sankcij|Rusijos|Baltarusijos|nacionalinio saugumo|reglament\S* \(ES\)|negali dalyvauti)/i;
  var KVALIF_SKYRIUS = /(PAŠALINIMO|KVALIFIKACIJ|ŽALI)/;
  var KVAL_NETIKRINAMA = /kvalifikacija nėra tikrinama|qualification (of suppliers )?is not (being )?(checked|verified)/i;
  // + SPS 3.7 p. (specialistų įrodymai pagal 2 lentelę; antras pilotas 2026-11-12: be kvalifikacijos jo pašalinimas rodytas nukrypimu)
  var KVAL_PUNKTAI = /nedraudžiama remtis sutartimi, kurią jie vykdė ne vieni|^(\d+(\.\d+)*\.?\s*)?Kvalifikacija turi būti įgyta iki|užpildo ir pasirašo atskirą EBVPD|shall not be prohibited from relying on a contract|qualification must be obtained before|shall complete and sign a separate ESPD|kurio bus prašoma pateikti kvalifikaciją pagrindžiančius dokumentus, su kvalifikacijos dokumentais turi pateikti įrodymus|When asked to provide supporting documents the Supplier must provide evidence/i;
  // Sutartyje „SUTARTIES“ yra beveik kiekvienoje antraštėje - jautrios tik kaina, užtikrinimas, netesybos, nacionalinis saugumas, sankcijos
  var SVARBUS_SUTARTIES = /(KAIN|UŽTIKRINIM|NETESYB|NACIONALIN|SANKCIJ)/;
  function skyriai(ps) { var cur = "", out = []; ps.forEach(function (x) { if (x.antraste && !x.toc) cur = x.t.replace(/\s\d{1,3}$/, ""); out.push(cur); }); return out; }
  /* SPS priedų numeriai nuorodose („SPS 7 priedą“, „SPS priede Nr. 7“, „Annex 7 to the SPC“) - PP-salygos generuojant pernumeruoja likusius
     priedus (2026-10-20, D4 b), todėl vien jų pasikeitimas - techninis, ne nukrypimas nuo formos */
  function beSpsPriedoNr(s) {
    return String(s).replace(/(SPS\s*)\d+(?=\s*pried)/g, "$1#").replace(/(SPS\s+pried\S*\s+Nr\.\s*)\d+/g, "$1#")
      .replace(/(Annex\s+(?:No\.\s*)?)\d+(?=\s+(?:to|of)\s+(?:the\s+)?SPC)/g, "$1#");
  }
  /* Pakeistas kiekis („per 5 darbo dienas“ -> „per 3 darbo dienas“, „10 proc.“ -> „5 proc.“) - ne numeracija (peržiūra 2026-12-19: iki tol bet
     kurie pakeisti skaitmenys laikyti techniniu pakeitimu ir nerodyti). Datos diena („spalio 5 d.“) ir straipsnio dalis („96 str. 2 d.“) - ne kiekis. */
  var KIEKIO_VNT = /^\s*(\([^)]{0,40}\)\s*)?(%|€|eur(?!\p{L})|proc|d\.|dien|darbo\s+d|kalendor|savai|mėn|met(?:ai|ų|us|ams)(?!\p{L})|val\.|valand|kart(?:ą|us|ų)(?!\p{L})|(?:working |calendar )?days?(?!\p{L})|months?(?!\p{L})|years?(?!\p{L})|hours?(?!\p{L})|percent|per cent)/iu;
  var NE_KIEKIS = /(str\.|straips\p{L}*|dal\p{L}*|m\.\s+\p{L}+|punkt\p{L}*|pried\p{L}*|Nr\.)\s*$/iu;
  function pakeistasKiekis(a, b) {
    var re = /\d+/g, A = [], m, j = 0, yra = false;
    while ((m = re.exec(a))) A.push({ t: m[0], i: m.index });
    re.lastIndex = 0;
    while ((m = re.exec(b))) {
      var x = A[j++];
      if (x && x.t !== m[0] && KIEKIO_VNT.test(a.slice(x.i + x.t.length).replace(/^[.,\s]?\d[\d.,\s]*/, "")) && !NE_KIEKIS.test(a.slice(0, x.i))) yra = true;
    }
    return yra;
  }
  // formos patvirtinimo eilutė („2026 m. spalio 5 d. įsakymu Nr. 26IS-147“) - formos redakcijos duomenys, ne nuostata
  var FORMOS_PATVIRTINIMAS = /^(patvirtint\p{L}*\s.{0,120}?)?\d{4}\s*m\.\s+\p{L}+\s+(\d{1,2}\s*)?d\.\s+įsakymu\s+Nr\.?\s*\S{0,20}\s*$/iu;
  // tekstas be skyrybos ir kabučių (skaičių viduje kablelis ir taškas lieka: „1,5“)
  function beSkyrybos(t) { return String(t).replace(/(\D|^)[.,;:](?=\D|$)|(\d)[.,;:](?=\D|$)/g, "$1$2 ").replace(/[„“”"'’]/g, " ").replace(/\s+/g, " ").trim(); }
  function techninis(a, b) {
    if (TURINIO_EILUTE.test(a) || TURINIO_EILUTE.test(b)) return "turinys";
    if (FORMOS_PATVIRTINIMAS.test(a.trim()) && FORMOS_PATVIRTINIMAS.test(b.trim())) return "formos_data";
    a = beNr(a); b = beNr(b);
    if (a !== b && beSpsPriedoNr(a) === beSpsPriedoNr(b)) return "priedo_numeris";
    if (a.replace(/\d/g, "#") === b.replace(/\d/g, "#")) return pakeistasKiekis(a, b) ? null : "numeracija";
    // ta pati nuoroda į punktą, tik kitaip numeruota („1 punkte“ -> „1.1. punkte“)
    var bePunktoNr = function (t) { return t.replace(/\d+(?:\.\d+)*\.?(?=\s*punkt)/g, "#"); };
    if (bePunktoNr(a) === bePunktoNr(b)) return "numeracija";
    var PRIED = /^(\d+ (priedas|priedėlis)|annex \d+|appendix \d+)/;
    if (PRIED.test(norm(a)) && PRIED.test(norm(b))) return "priedu_sarasas";
    // skiriasi tik tarpai („kainos / įkainių“ ir „kainos/ įkainių“; pilotas su tikru pirkimu 2026-11-10 - rodyta kaip nukrypimas jautrioje srityje)
    if (a.replace(/\s+/g, "") === b.replace(/\s+/g, "")) return "skyryba";
    var ops = zodziai(a, b).filter(function (s) { return s.o !== "="; });
    if (ops.every(function (s) { return !/[A-Za-zĄ-ž0-9]/.test(s.t); })) return "skyryba";
    if (beSkyrybos(a) === beSkyrybos(b)) return "skyryba";   // skyrybos ženklas prie žodžio („parengimas;“ -> „parengimas,“)
    return null;
  }
  var beNr = function (t) { return String(t || "").replace(/^\s*\d+(\.\d+)*\.\s*/, ""); };
  function uzpildyta(a, b) {
    a = beNr(a); b = beNr(b);
    var ops = zodziai(a, b);
    if (/_{3,}|\[[^\]]*\]|\.\.\.|…/.test(a) && ops.every(function (s) { return s.o !== "-" || /_{2,}|\[|\]|\.\.\.|…|^\s*$/.test(s.t); })) return true;
    // „X“ ar „N“ vietoj numerio ar sumos (SPS X priedas) -> skaičius
    var pak = ops.filter(function (s) { return s.o !== "="; });
    if (pak.length && pak.every(function (s, k) { return (s.o === "-" && /^(X|N|_+)$/.test(s.t.trim())) || (s.o === "+" && pak[k - 1] && pak[k - 1].o === "-" && /^[0-9IVX.,\s-]{1,12}$/.test(s.t.trim())); })) return true;
    // „A / B“: tik ištrinta (alternatyvos ir jų paaiškinimai), nieko nepridėta, bent vienas ištrynimas su pasviruoju brūkšniu
    if (/\//.test(a) && !ops.some(function (s) { return s.o === "+" && /[A-Za-zĄ-ž0-9]/.test(s.t); })
        && ops.some(function (s) { return s.o === "-" && /\//.test(s.t); })) return true;
    // „kainai/ Sutarties projekte nurodytai sumai.“ -> „kainai.“: žodžiai išlaikyti iš eilės, o kiekviena pašalinta atkarpa ribojasi su „/“
    if (beAlternatyvos(a, b)) return true;
    // vieta užpildyta gale („Rengė:“ -> „Rengė: vardas“)
    if (/:\s*$/.test(a) && b.indexOf(a.replace(/\s+$/, "")) === 0) return true;
    // sutarties projekto nuoroda vietoj „X punkte/priede“ (EN „clause X / Annex“): rengėjo įrašyta bet kokia nuoroda („8.1 punkte“, „Sutarties
    // Specialiųjų sąlygų 16 p. ir Sutarties Bendrųjų sąlygų 8.7 p.“), kai tekstas prieš ir po vietos nepakitęs (2026-10-16, kaip generatorius)
    if (sutartiesVieta(a, b)) return true;
    // pirkimo vykdytojo apibrėžimas („Perkantysis subjektas – ĮMONĖS PAVADINIMAS, į. k. ...“) - užpildomi įmonės duomenys
    if (/^Perkan\p{L}+\s+\p{L}+\s*[\u2013-]\s*ĮMONĖS PAVADINIMAS/u.test(a) && /^Perkan\p{L}+\s+\p{L}+\s*[\u2013-]\s*\S/u.test(b)
        && a.split(/\s+/).slice(0, 2).join(" ") === b.split(/\s+/).slice(0, 2).join(" ")) return true;
    return uzpildytaDalimis(a, b);
  }
  /* Kelios vietos vienoje pastraipoje (peržiūra 2026-12-19): užpildyta tuščia vieta („SPS ___ priede“ -> „SPS 7 priede“, „Nr.__“ -> „Nr.11“, „X, X, X“ ->
     „2“) ir kartu pasirinktas „/“ variantas. Kiekvienas skirtumas turi būti paaiškintas: pašalintas variantas (atkarpa su „/“ joje ar prie jos, nieko
     nepridėta), užpildyta vieta arba skyryba - kitaip tai pakeista nuostata. */
  var TUSCIA = /_{2,}|\[[^\]]*\]|…|\.{3,}/;
  function uzpildytaDalimis(a, b) {
    if (!TUSCIA.test(a) && a.indexOf("/") < 0 && !/(^|[\s.(])X(?=[\s,).]|$)/.test(a)) return false;
    var ops = zodziai(a, b), i = 0, vietu = 0;
    var raide = function (t) { return /[\p{L}\p{N}]/u.test(t); };
    while (i < ops.length) {
      if (ops[i].o === "=") { i++; continue; }
      var k = i, del = "", ins = "";
      // skirtumo grupė: tarpas tarp pakeistų žodžių jos neskaido
      while (k < ops.length && (ops[k].o !== "=" || (/^\s+$/.test(ops[k].t) && k + 1 < ops.length))) { if (ops[k].o !== "+") del += ops[k].t; if (ops[k].o !== "-") ins += ops[k].t; k++; }
      var pr = i ? ops[i - 1].t : "", po = k < ops.length ? ops[k].t : "", d = del.trim(), n = ins.trim();
      i = k;
      if (beSkyrybos(d) === beSkyrybos(n)) continue;
      if (TUSCIA.test(d)) {
        // tekstas prie vietos turi likti; vietoje - trumpas įrašas
        var dalys = d.split(/_{2,}|\[[^\]]*\]|…|\.{3,}/), re = "^" + dalys.map(function (x) { return x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s*"); }).join(".{1,80}?") + "$";
        if (n.length <= 120 && raide(n) && new RegExp(re).test(n)) { vietu++; continue; }
        return false;
      }
      if (/^X(\s*(,|ir|arba|and)\s*X)*[.,;)]*$/.test(d) && /^\d[\d\s.,-]*((ir|arba|and)\s*\d[\d\s.,-]*)*[.,;)]*$/.test(n)) { vietu++; continue; }
      // paliktas vienas „/“ variantas („Tiekėjai/Tiekėjų grupės“ -> „Tiekėjai“)
      if (raide(n) && ((d.indexOf(n) === 0 && /^\s*\//.test(d.slice(n.length))) || (d.length > n.length && d.slice(-n.length) === n && /\/\s*$/.test(d.slice(0, -n.length))))) { vietu++; continue; }
      if (!raide(n) && (d.indexOf("/") >= 0 || /\/\s*$/.test(pr) || /^\s*\//.test(po))) { vietu++; continue; }
      return false;
    }
    return vietu > 0;
  }
  var SUT_VIETA = /(?:Sutarties\s+projekto\s+)?X\s+punkte\s*\/\s*priede|clause\s+X\s*\/\s*Annex/;   // LITGRID SPS keičia ir „Sutarties projekto“
  function sutartiesVieta(a, b) {
    var m = SUT_VIETA.exec(a);
    if (!m) return false;
    var tp = function (t) { return String(t).replace(/\s+/g, " ").trim(); };
    var pries = tp(a.slice(0, m.index)), po = tp(a.slice(m.index + m[0].length)), bb = tp(b);
    if (bb.indexOf(pries) !== 0 || bb.length - po.length < pries.length || bb.slice(bb.length - po.length) !== po) return false;
    var vid = bb.slice(pries.length, bb.length - po.length).trim();
    return !!vid && !/^X\b/.test(vid);
  }
  function beAlternatyvos(a, b) {
    if (a.indexOf("/") < 0) return false;
    var re = /[A-Za-zĄ-ž0-9]+/g, A = [], m;
    while ((m = re.exec(a))) A.push({ w: m[0].toLowerCase(), s: m.index, e: m.index + m[0].length });
    var Bw = (b.match(/[A-Za-zĄ-ž0-9]+/g) || []).map(function (x) { return x.toLowerCase(); });
    if (!Bw.length || Bw.length >= A.length) return false;
    var j = 0, keep = {}, i, k;
    for (i = 0; i < A.length && j < Bw.length; i++) if (A[i].w === Bw[j]) { keep[i] = 1; j++; }
    if (j < Bw.length) return false;
    for (i = 0; i < A.length; i++) {
      if (keep[i]) continue;
      k = i; while (k + 1 < A.length && !keep[k + 1]) k++;
      var pr = i ? A[i - 1].e : 0, po = k + 1 < A.length ? A[k + 1].s : a.length;
      if ((a.slice(pr, A[i].s) + a.slice(A[k].e, po)).indexOf("/") < 0) return false;
      i = k;
    }
    return true;
  }
  function ilgaNuostata(t) { return t.length >= 120 && !/_{3,}/.test(t); }
  /* Žyma vietoje netaikomos pasirenkamos dalies: „Punktas netaikomas.“, „Skyrius netaikomas.“ arba formos eilutė su „- netaikoma“;
     nuo 2026-10-13 - ir „Netaikoma“ bei „Nėra“ (eksploatavimo darbų SS lentelės eilutėse: tie patys žodžiai, kuriuos LITGRID įrašė
     trasų valymo darbų sutarties formos netaikomose eilutėse). Žyma skaitoma tik pasirenkamos dalies vietoje - kitur ji yra nukrypimas. */
  var NETAIKOMA_ZYME = /^((punktas|skyrius) netaikomas|netaikoma|nėra)\.?$/i;
  // punkto numeris pastraipos teksto pradžioje („12.2.3. Punktas netaikomas.“ -> „12.2.3“), Word numeracijos pastraipoje - ""
  function punktoNr(x) { var m = /^\s*(\d+(?:\.\d+)+)\.?(?=\s|$)/.exec((x && x.t) || ""); return m ? m[1] : ""; }
  function netaikoma(formosT, dokT) {
    var d = beNr(dokT).trim(), f = beNr(formosT).trim().replace(/[;.]\s*$/, "");
    return NETAIKOMA_ZYME.test(d) || (!!f && d.replace(/[;.]\s*$/, "") === f + " - netaikoma");
  }

  /* Viena pastraipa vienoje pusėje - kelios gretimos kitoje (ketvirto piloto likučiai 2026-12-07, A10): formos lentelės langeliai - rekvizitų
     etiketė ir reikšmė („1.1.2. Juridinio asmens kodas“ + „302564383“), priedo numeris ir pavadinimas („15.1. Priedas Nr. 1“ + „Techninė
     specifikacija“) - dokumente dažnai viena eilutė su tabuliacija (ir atvirkščiai). Gretimos pastraipos be poros (ar su šia pora), kurių tekstas
     kartu lygus kitos pusės pastraipai, - viena pora `sujungta` (techninis skirtumas); kai sutampa pirmoji (etiketė), o likusi dalis kita (pvz.
     el. pašto adresas), - pakeista pastraipa su visu formos tekstu, ir ji vertinama kaip kiekviena pakeista pastraipa. ops keičiamas vietoje. */
  var BET_KOKS_TESINYS = "qzx papildomas rengėjo sakinys qzx.";
  function sujunkPastraipas(forma, dok, ops) {
    var opA = {}, opB = {};
    ops.forEach(function (x, k) { if (x.a != null) opA[x.a] = k; if (x.b != null) opB[x.b] = k; });
    var tekstas = function (ps, s, e) { return ps.slice(s, e + 1).map(function (y) { return y.t; }).join(" "); };
    // viena: pastraipa (P[x[ka]]), kitos: gretimų pastraipų pusė (K); laisva - be poros arba šios operacijos pora
    function ieskok(k, P, ka, K, kk, opK, laisvaOp) {
      var x = ops[k], dn = P[x[ka]].n, lo = Infinity, hi = -1, gera = null;
      for (var q = Math.max(0, k - 6); q <= Math.min(ops.length - 1, k + 6); q++) if (ops[q][kk] != null) { lo = Math.min(lo, ops[q][kk]); hi = Math.max(hi, ops[q][kk]); }
      if (hi < 0 || !dn) return null;
      var laisva = function (i) { var j = opK[i]; return j != null && (j === k || ops[j].op === laisvaOp); };
      for (var s = Math.max(0, lo - 1); s <= Math.min(K.length - 1, hi + 1); s++) {
        if (!laisva(s) || !K[s].n) continue;
        var J = K[s].n;
        for (var e = s + 1; e < K.length && e <= s + 5 && laisva(e) && K[e].n; e++) {
          J += " " + K[e].n;
          if (J.length > (P[x[ka]].leidziami ? 4 * dn.length + 400 : dn.length + 40)) break;
          if (x[kk] != null && (x[kk] < s || x[kk] > e)) continue;
          // pirmoji pastraipa (etiketė) sutampa: dviejų pastraipų pora - ir kai reikšmė visai kita (kitas priedo pavadinimas), ilgesnė - tik labai panaši
          var etik = K[s].n.length >= 6 && /\p{L}/u.test(K[s].n) && dn.indexOf(K[s].n + " ") === 0;
          var r = J === dn ? 1 : (etik ? panasumas(J, dn) : 0);
          // sutarties išskleidžiamas sąrašas: etiketė ir pasirinkimas atskirose eilutėse („5.5.2. Apmokėjimo sąlygos:“ + „mokama ne dažniau ...“) -
          // kartu leidžiamas formos tekstas (pasirinkimas, ne sujungimas). Vieta su laisvu tekstu (leidžiamas bet koks tęsinys, pvz. „[...]“) to
          // neįrodo: po pasirinkimo pridėta rengėjo pastraipa (prekių SS 4.1.2, išmatuota tikruose paketuose) lieka nukrypimu
          var lz = P[x[ka]].leidziami;
          if (r < 1 && lz && lz.test(J) && !lz.test(J + " " + BET_KOKS_TESINYS)) r = 0.99;
          // mažesnė riba - tik kai kelios formos pastraipos yra viena dokumento pastraipa (formos etiketė + kita reikšmė); atvirkščiai dokumento
          // pastraipos sujungiamos tik tiksliai, pagal leidžiamą formos tekstą ar labai panašios (LT/EN antraštė + kitos kalbos eilutė - ne pora)
          if (r >= (ka === "b" && e === s + 1 && etik ? 0.3 : 0.85) && (!gera || r > gera.r || (r === gera.r && e - s > gera.e - gera.s))) gera = { s: s, e: e, r: r, n: J };
        }
      }
      return gera;
    }
    ops.forEach(function (x, k) {
      if (x.op === "x") return;
      var g, i;
      // dokumento pastraipa = kelios formos pastraipos
      if ((x.op === "~" || x.op === "+") && x.b != null && (g = ieskok(k, dok, "b", forma, "a", opA, "-"))) {
        for (i = g.s; i <= g.e; i++) if (opA[i] !== k) ops[opA[i]].op = "x";
        x.op = "~"; x.a = g.s; x.aIki = g.e; x.r = g.r; x.sujungta = g.r === 1;
        x.fs = Object.assign({}, forma[g.s], { t: tekstas(forma, g.s, g.e), n: g.n });
        for (i = g.s; i <= g.e; i++) opA[i] = k;
        return;
      }
      // formos pastraipa = kelios dokumento pastraipos
      if ((x.op === "~" || x.op === "-") && x.a != null && (g = ieskok(k, forma, "a", dok, "b", opB, "+"))) {
        for (i = g.s; i <= g.e; i++) if (opB[i] !== k) ops[opB[i]].op = "x";
        x.op = "~"; x.b = g.s; x.bIki = g.e; x.r = g.r; x.sujungta = g.r === 1;
        x.ds = Object.assign({}, dok[g.s], { t: tekstas(dok, g.s, g.e), n: g.n });
        for (i = g.s; i <= g.e; i++) opB[i] = k;
      }
    });
  }

  /* Formos redakcijos (ketvirto piloto likučiai 2026-12-07, A10) lygink parinkčiai `versijos`: [{ pav, kitos: { maiša: 1 }, naujos: { maiša: 1 } }]
     nuo seniausios. formu-versijos.json formos įrašas: versija -> pastraipų, kurių dabartinėje formoje nėra, maišos; „naujos“ - { versija:
     dabartinės formos pastraipos, kurių toje versijoje nebuvo }; tvarka - versijų pavadinimai nuo seniausios (be jos - įrašo eilė). */
  function rinkinys(a) { var o = {}; (a || []).forEach(function (h) { o[h] = 1; }); return o; }
  function redakcijos(irasas, tvarka) {
    irasas = irasas || {};
    var nj = irasas.naujos && !Array.isArray(irasas.naujos) ? irasas.naujos : {};
    var vardai = Object.keys(irasas).filter(function (k) { return Array.isArray(irasas[k]) && k !== "naujos"; });
    if (tvarka && tvarka.length) {
      var vt = function (k) { var i = tvarka.indexOf(k); return i < 0 ? tvarka.length : i; };
      vardai.sort(function (a, b) { return vt(a) - vt(b); });
    }
    return vardai.map(function (k) { return { pav: k, kitos: rinkinys(irasas[k]), naujos: rinkinys(nj[k]) }; });
  }
  /* Dokumento redakcija: seniausia, kurios savitų (vėlesnėse redakcijose nebūtų) ilgesnių pastraipų dokumente yra bent 2; kitaip - naujausia,
     kurios pastraipų dokumente yra bent 2 (formoje jų nėra). null - dokumentas pagal dabartinę formą arba redakcija neatpažinta. */
  function dokRedakcija(dok, formoje, vers) {
    if (!vers || !vers.length) return null;
    var hs = dok.filter(function (y) { return y.n.length > 40 && !formoje[y.n]; }).map(function (y) { return maisa(y.n); });
    var sk = vers.map(function (v, k) {
      var savos = 0, visos = 0;
      hs.forEach(function (h) { if (!v.kitos[h]) return; visos++; if (!vers.slice(k + 1).some(function (w) { return w.kitos[h]; })) savos++; });
      return { savos: savos, visos: visos };
    });
    for (var i = 0; i < vers.length; i++) if (sk[i].savos >= 2) return vers[i];
    for (i = vers.length - 1; i >= 0; i--) if (sk[i].visos >= 2) return vers[i];
    return null;
  }

  /* forma, dok - pastraipos(); grąžina { pakeitimai: [{ op, rusis, poRusis, a, b, forma, dok, skyrius, svarbus }], statistika } */
  function lygink(forma, dok, o) {
    o = o || {};
    // o.sutartis (2026-10-09): formos pastraipos su `vieta` - sutarties žemėlapio pildomos vietos (valdikliai, laukai, nurodymai, alternatyvos);
    // SPS lentelių prielaidos netaikomos - sutarties specialiosios sąlygos yra lentelė, ir joje pridėta nuostata yra nukrypimas
    var sut = !!o.sutartis, svarbSk = sut ? SVARBUS_SUTARTIES : SVARBUS_SKYRIUS;
    var vietos = forma.map(function (x) { return x.red || x.vieta || /_{3,}|\[[^\]]*\]|pasirinkite/i.test(x.t) || (x.t.length < 40 && /:\s*$/.test(x.t)); });
    var ops = sulygink(forma.map(function (x) { return x.n; }), dok.map(function (x) { return x.n; }), vietos,
      sut ? forma.map(function (x) { return x.leidziami || null; }) : null,
      sut ? forma.map(function (x, k) { return vietos[k] && !x.salinama && !x.leidziami; }) : null,
      sut ? forma.map(function (x) { return x.variantai || null; }) : null,
      sut ? forma.map(function (x) { return !!x.beInkaro; }) : null,
      sut ? { a: forma.map(punktoNr), b: dok.map(punktoNr) } : null);
    // pakeista skyriaus antraštė („14. PRIEDAI (koreguojama pagal poreikį)“ -> „PRIEDAI“): pašalinta ir pridėta antraštė greta - pora
    ops.forEach(function (x, k) {
      if (x.op !== "-" || !forma[x.a].antraste) return;
      for (var q = k + 1; q < ops.length && q <= k + 3; q++) {
        var y = ops[q];
        if (y.op === "+" && dok[y.b].antraste) { x.op = "~"; x.b = y.b; x.r = 0; x.antraste = true; y.op = "x"; break; }
        if (y.op === "=") break;
      }
    });
    // sutartis: nuostata su nuoroda į punktą, kurio dokumente nebėra („Punktas netaikomas, taikomos 8.3.2 punkte nustatytos
    // sąlygos.“ -> „Punktas netaikomas.“ - taip daro generatorius, kai užtikrinimas netaikomas; 2026-10-13): pora, ne pašalinta ir pridėta
    if (sut) {
      var dokNr = {};
      dok.forEach(function (y) { var m = /^\s*(\d+(?:\.\d+)+)\.?(?=\s|$)/.exec(y.t); if (m) dokNr[m[1]] = 1; });
      ops.forEach(function (x, k) {
        var bn = x.op === "-" && forma[x.a].beNuorodos;
        if (!bn) return;
        for (var q = Math.max(0, k - 8); q < ops.length && q <= k + 8; q++) {
          var y = ops[q];
          if (y.op !== "+") continue;
          var tinka = bn.filter(function (v) { return v.n === dok[y.b].n && !dokNr[v.punktas]; })[0];
          if (tinka) { x.op = "~"; x.b = y.b; x.r = 0; x.beNuorodos = tinka; y.op = "x"; break; }
        }
      });
      // skyriaus antraštė su taikymo sąlyga („10. ESMINĖS SUTARTIES SĄLYGOS (taikoma, jeigu užpildyta)“) liko be poros, nes dokumento antraštė be
      // sąlygos sutapo su kitu tokio pat teksto punktu („10.1. Esminės Sutarties sąlygos“), o šio pastraipą pagal eilę pasiėmė gretima pildoma
      // vieta (LT/EN) - pora grąžinama antraštei (pastraipa tiksliai atitinka jos variantą); kita formos pastraipa lieka be poros ir rodoma
      ops.forEach(function (x, k) {
        var f = x.op === "-" ? forma[x.a] : null;
        if (!f || !f.suSalyga || !f.leidziami) return;
        for (var q = Math.max(0, k - 12); q < ops.length && q <= k + 12; q++) {
          var y = ops[q];
          if (y.op !== "~" || y.b == null || !f.leidziami.test(dok[y.b].n)) continue;
          x.op = "~"; x.b = y.b; x.r = 0; y.op = "-"; y.b = null; break;
        }
      });
    }
    ops = ops.filter(function (x) { return x.op !== "x"; });
    sujunkPastraipas(forma, dok, ops);
    ops = ops.filter(function (x) { return x.op !== "x"; });
    var vers = o.versijos && o.versijos.length ? o.versijos : null;
    var kitos = o.kitosVersijos || null;      // { maiša: "versija" } - oficialių formų versijų pastraipos, kurių dabartinėje nėra
    if (!kitos && vers) { kitos = {}; vers.forEach(function (v) { Object.keys(v.kitos).forEach(function (h) { kitos[h] = v.pav; }); }); }
    // naujos - { maiša: 1 } formos pastraipos, kurių pradinėje redakcijoje nebuvo (sutarčių registras): dokumente pagal ankstesnę redakciją
    // (bent viena jo pastraipa - iš kitos versijos) jų nebuvimas - techninis, ne nukrypimas
    var naujos = o.naujos || null, formoje = {};
    forma.forEach(function (y) { formoje[y.n] = 1; });
    // ankstesnė redakcija - bent 2 ilgesnės jos pastraipos, kurių formoje nėra (trumpi pasirinkimai, pvz., „Punktas netaikomas.“, - ne požymis)
    var sena = !!kitos && dok.filter(function (y) { return y.n.length > 40 && !formoje[y.n] && kitos[maisa(y.n)]; }).length >= 2;
    // atpažinta redakcija (A10): jos „naujos“ - vėlesni formos papildymai, kurių tos redakcijos dokumente nebūna (ne „Pašalinta“)
    var redakcija = dokRedakcija(dok, formoje, vers);
    if (redakcija && Object.keys(redakcija.naujos).length) {
      var vn = {};
      Object.keys((sena && naujos) || {}).forEach(function (h) { vn[h] = 1; });
      Object.keys(redakcija.naujos).forEach(function (h) { vn[h] = 1; });
      naujos = vn; sena = true;
    }
    // Formos punktas, kurio dokumento redakcijoje nebuvo (ketvirto piloto likučiai 2026-12-07, A10: 2025 m. paslaugų SS be 9.13 „bauda už
    // šiurkštų Partnerių etikos kodekso pažeidimą“): pašalintas visas punktas, o kitas to paties lygio punktas dokumente sunumeruotas jo numeriu
    // (formos 9.14 - dokumento 9.13). Netaikomas punktas rašomas „Punktas netaikomas.“, numeriai nesikeičia, todėl tai ankstesnė redakcija, ne
    // rengėjo pašalinimas; tik dokumentui pagal ankstesnę redakciją (sena) - kitaip pašalinimas ir pernumeravimas lieka nukrypimu. Tik dviejų lygių
    // punktas (9.13): sąrašo punktą (12.2.2) Word numeracija pernumeruoja pati, kai rengėjas jį ištrina, - toks pernumeravimas redakcijos neįrodo
    // (išmatuota tikruose paketuose: 2025 m. SS be 12.2.2 - lieka nukrypimu)
    var velesni = {};
    if (sena) {
      var nrRe = /^\s*(\d+(?:\.\d+)+)\.?(?=\s|$)/, opA = {};
      ops.forEach(function (x) { if (x.a != null) opA[x.a] = x; });
      forma.forEach(function (f0, a) {
        var m = nrRe.exec(f0.t);
        if (!m || m[1].split(".").length !== 2 || !opA[a] || opA[a].op !== "-") return;
        var dalys = m[1].split("."), kitas = dalys.slice(0, -1).concat(String(+dalys[dalys.length - 1] + 1)).join("."), j, q, mj;
        for (j = a + 1; j < forma.length && j <= a + 40; j++) if ((mj = nrRe.exec(forma[j].t)) && mj[1].split(".").length <= dalys.length) break;
        if (!mj || j >= forma.length || j > a + 40 || mj[1] !== kitas) return;
        for (q = a; q < j; q++) if (!opA[q] || opA[q].op !== "-") return;
        var yj = opA[j], md = yj && yj.b != null && (yj.op === "=" || yj.op === "~") ? nrRe.exec(dok[yj.b].t) : null;
        if (!md || md[1] !== m[1]) return;
        for (q = a; q < j; q++) velesni[q] = 1;
      });
    }
    var nepriv = neprivalomos(forma, o.zemelapis, sut), skF = skyriai(forma), skD = skyriai(dok);
    // Tikrinami tik pašalinimo pagrindai („Tiekėjų kvalifikacija nėra tikrinama šiame Pirkime“, 2026-10-23): kvalifikacijos reikalavimų atitikimo
    // taisyklės (SPS 3.4-3.6 p.) netaikomos - jų pašalinimas yra pasirinkimas (PP-salygos juos pašalina kartu su 2 lentele, kaip LITGRID paketuose)
    if (!sut && dok.some(function (y) { return KVAL_NETIKRINAMA.test(y.t); }))
      forma.forEach(function (y) { if (KVAL_PUNKTAI.test(y.t) || (y.antraste && /\sIR KVALIFIKACIJOS REIKALAVIMAI\s*$/.test(y.t))) nepriv["i" + y.i] = 1; });
    var st = { vienodos: 0, nukrypimas: 0, neprivaloma: 0, uzpildyta: 0, techninis: 0 }, pak = [], ankst = null, liko = null;
    // sutartis: tarpe (gretimi pakeitimai tarp sutampančių pastraipų) pašalintų pasirenkamų dalių pastraipų skaičius - tiek pridėtų žymų
    // „Punktas netaikomas.“ tame tarpe yra pasirinkimas (pridėtos pastraipos tarpe rašomos po visų formos pastraipų, todėl kaimynė netinka)
    var tarpoId = [], zymiuLiko = {}, tid = 0;
    if (sut) ops.forEach(function (x, k) {
      if (x.op === "=") tid++;
      tarpoId[k] = tid;
      if (x.op === "-" && nepriv["i" + forma[x.a].i]) zymiuLiko[tid] = (zymiuLiko[tid] || 0) + 1;
    });
    // sutartis, pridėta pastraipa (ketvirto piloto likučiai 2026-12-07, A10): poruotos dokumento pastraipos ir formos pastraipų operacijos
    var bPora = {}, aOp = {};
    ops.forEach(function (x) {
      var i;
      if (x.a != null) for (i = x.a; i <= (x.aIki != null ? x.aIki : x.a); i++) aOp[i] = x;
      if (x.b != null && x.a != null && (x.op === "=" || x.op === "~")) for (i = x.b; i <= (x.bIki != null ? x.bIki : x.b); i++) bPora[i] = x;
    });
    // tarpe tarp gretimų poruotų dokumento pastraipų - pašalintas formos nurodymas ar pildoma vieta: pridėta pastraipa - ją užpildžiusi
    // (pridėtos pastraipos tarpe rašomos po visų tarpo formos pastraipų, todėl vien ankstesnės operacijos neužtenka). Pasirinkimo nurodymas
    // („(rengiant sutartį pasirenkama: ... arba ...)“, statybos rangos SS etapų priedas) - ne: kitas tekstas jo vietoje yra nukrypimas
    function pildomaTarpe(b) {
      var pr = null, pk = null, i;
      for (i = b - 1; i >= 0 && !pr; i--) pr = bPora[i] || null;
      for (i = b + 1; i < dok.length && !pk; i++) pk = bPora[i] || null;
      var nuo = pr ? (pr.aIki != null ? pr.aIki : pr.a) + 1 : 0, iki = Math.min(pk ? pk.a : forma.length, nuo + 15);
      for (i = nuo; i < iki; i++) if (aOp[i] && aOp[i].op === "-" && forma[i].vieta && !forma[i].leidziami && !forma[i].variantai && !/pasirenkam|pasirinkt/i.test(forma[i].t)) return true;
      return false;
    }
    // parašų blokas: pridėtos pareigos, vardai, „(parašas)“ - užpildyta vieta (iki 15 pastraipų po „ŠALIŲ ATSTOVŲ PARAŠAI“ / „SIGNATURES“)
    var parasuNuo = -1;
    if (sut) dok.forEach(function (y, i) { if (y.t.length < 150 && /PARAŠAI|SIGNATURES/.test(y.t) && (y.antraste || /^\s*\d+\.\s/.test(y.t))) parasuNuo = i; });
    ops.forEach(function (x, opk) {
      var po = ankst, poLiko = liko, ax = x.aIki != null ? x.aIki : x.a; if (x.a != null) ankst = forma[ax];
      if (x.a != null && x.op !== "-") liko = forma[ax];   // paskutinė dokumente likusi formos pastraipa (rangos SS esminės sąlygos, 2026-10-10)
      if (x.op === "=") { st.vienodos++; return; }
      // sujungta ar išskaidyta pastraipa - visas kelių pastraipų tekstas (sujunkPastraipas)
      var f = x.a != null ? (x.fs || forma[x.a]) : null, d = x.b != null ? (x.ds || dok[x.b]) : null, r, pr = null;
      if (x.op === "perkelta") { r = "techninis"; pr = "perkelta"; }
      else if (x.sujungta) { r = "techninis"; pr = "sujungta"; }
      else if (f && (f.toc || (d && d.toc) || (x.op === "-" && /^(turinys|(table of )?contents)$/.test(f.n)))) { r = "techninis"; pr = "turinys"; }
      else if (x.antraste) { r = "techninis"; pr = "antraste"; }
      else if (d && kitos && kitos[maisa(d.n)]) { r = "techninis"; pr = "kita_versija"; }
      else if (x.op === "-" && velesni[x.a]) { r = "techninis"; pr = "velesnis_punktas"; }
      else if (x.op === "-" && sena && naujos && naujos[maisa(f.n)]) { r = "techninis"; pr = "nauja_redakcija"; }
      else if ((x.op === "-" && !f.n) || (x.op === "+" && !d.n)) { r = "techninis"; pr = "numeracija"; }   // pastraipa - tik punkto numeris („14.1.“)
      // sutartis: pasirenkamos dalies pastraipa pakeista žyma, kad dalis netaikoma („Punktas netaikomas.“, „... - netaikoma;“ - punktų ir priedų
      // numeriai nesikeičia; darbų pirkimo-pardavimo SS, 2026-10-12) - pasirinkimas, ne nukrypimas
      else if (sut && x.op === "~" && nepriv["i" + f.i] && netaikoma(f.t, d.t)) { r = "neprivaloma"; pr = "netaikoma"; }
      else if (sut && x.op === "+" && NETAIKOMA_ZYME.test(beNr(d.t).trim()) && zymiuLiko[tarpoId[opk]] > 0) { zymiuLiko[tarpoId[opk]]--; r = "neprivaloma"; pr = "netaikoma"; }
      // sutartis: išskleidžiamo sąrašo vietoje - tik formos variantas; pildoma vieta - bet kas; pašalinti - tik nurodymus ir pasirinkimo vietas
      else if (sut && x.op === "~" && x.beNuorodos) { r = "uzpildyta"; pr = "pasirinkimas"; }
      else if (sut && x.op === "~" && f.leidziami) { if (f.leidziami.test(d.n)) { r = "uzpildyta"; pr = "pasirinkimas"; } else { r = "nukrypimas"; pr = "ne_is_saraso"; } }
      else if (sut && x.op === "~" && f.vieta) { r = "uzpildyta"; pr = "pazymeta"; }
      else if (sut && x.op === "-") {
        if (nepriv["i" + f.i]) { r = "neprivaloma"; pr = "pasalinta"; } else if (f.salinama) { r = "uzpildyta"; pr = "salinama"; } else r = "nukrypimas";
      }
      else if (x.op === "+" && d.antraste && d.n.length >= 4 && forma.some(function (y) { return y.antraste && y.n.indexOf(d.n) === 0; })) { r = "techninis"; pr = "antraste"; }
      else if (x.op === "+" && sut) {
        // pridėta pastraipa iškart po pildomos vietos (pvz., kokybinių kriterijų tvarka keliomis pastraipomis) - užpildyta vieta
        if (d.toc) { r = "techninis"; pr = "turinys"; }
        else if ((po && ((po.vieta && !po.leidziami) || po.vietaPo)) || (poLiko && poLiko.vietaPo)) { r = "uzpildyta"; pr = "pazymeta"; }
        else if (pildomaTarpe(x.b)) { r = "uzpildyta"; pr = "pazymeta"; }
        else if (parasuNuo >= 0 && x.b > parasuNuo && x.b <= parasuNuo + 15) { r = "uzpildyta"; pr = "parasai"; }
        else r = "nukrypimas";
      } else if (x.op === "+") {
        r = d.toc ? "techninis" : (d.lent ? "uzpildyta" : "nukrypimas");
        if (r === "techninis") pr = "turinys"; else if (d.lent) pr = "lentele";
      } else if ((!sut && f.red) || (x.op === "~" && vietos[x.a] && x.r === 0)) { r = "uzpildyta"; pr = "raudonas"; }
      else if (x.op === "~" && (pr = techninis(f.t, d.t))) r = "techninis";
      else if (x.op === "~" && uzpildyta(f.t, d.t)) { r = "uzpildyta"; pr = "vieta"; }
      else if (nepriv["i" + f.i] && !sut) { r = "neprivaloma"; pr = x.op === "-" ? "pasalinta" : "pakeista"; }   // sutartyje pasirinkto varianto tekstas nekeičiamas
      else if (!sut && f.lent && x.op === "-" && (!ilgaNuostata(f.t) || KVALIF_SKYRIUS.test(skF[x.a] || ""))) { r = "neprivaloma"; pr = "lentele"; }
      else r = "nukrypimas";
      st[r]++;
      var sk = f ? skF[x.a] : skD[x.b];
      pak.push({ op: x.op === "~" ? "pakeista" : x.op === "-" ? "pasalinta" : x.op === "+" ? "prideta" : "perkelta",
                 rusis: r, poRusis: pr, a: x.a, b: x.b, forma: x.variantas || (f ? f.t : ""), dok: d ? d.t : "",
                 skyrius: sk || "", svarbus: svarbSk.test(sk || "") || SVARBUS_TURINYS.test((f ? f.t : "") + " " + (d ? d.t : "")) });
    });
    return { pakeitimai: pak, statistika: st, formosPastraipu: forma.length, dokPastraipu: dok.length, senaVersija: sena,
             redakcija: redakcija ? redakcija.pav : null,
             velesniPapildymai: pak.filter(function (p) { return p.poRusis === "nauja_redakcija" || p.poRusis === "velesnis_punktas"; }).length };
  }

  /* Su generavimo pasu: pastraipos lyginamos su paso maišomis - kas skiriasi, pakeista PO generavimo. Formos tekstas (forma)
     rodomas tik kaip kontekstas pakeistai pastraipai (artimiausia pagal tekstą). */
  function pagalPasa(pasas, dok, forma) {
    var H = dok.map(function (x) { return maisa(x.n); });
    var ops = sulygink(pasas.pastraipos, H), pak = [], st = { vienodos: 0, nukrypimas: 0, neprivaloma: 0, uzpildyta: 0, techninis: 0 };
    var fn = (forma || []).map(function (x) { return x.n; });
    function artimiausia(n) {
      var g = null; fn.forEach(function (t, i) { var r = panasumas(t, n); if (r >= 0.6 && (!g || r > g.r)) g = { i: i, r: r }; }); return g ? forma[g.i].t : "";
    }
    var sk = skyriai(dok);
    // Pase tik maišos: pakeista pastraipa = pašalinta maiša + nauja pastraipa toje pačioje vietoje
    var i = 0;
    while (i < ops.length) {
      var x = ops[i];
      if (x.op === "=") { st.vienodos++; i++; continue; }
      if (x.op === "perkelta") { st.techninis++; pak.push({ op: "perkelta", rusis: "techninis", poRusis: "perkelta", a: x.a, b: x.b, forma: "", dok: dok[x.b].t, skyrius: sk[x.b], svarbus: SVARBUS_SKYRIUS.test(sk[x.b] || "") }); i++; continue; }
      if (x.op === "-" && ops[i + 1] && ops[i + 1].op === "+") {
        var d = dok[ops[i + 1].b];
        st.nukrypimas++;
        pak.push({ op: "pakeista", rusis: "nukrypimas", poRusis: "po_generavimo", a: x.a, b: ops[i + 1].b, forma: artimiausia(d.n), dok: d.t, skyrius: sk[ops[i + 1].b], svarbus: SVARBUS_SKYRIUS.test(sk[ops[i + 1].b] || "") });
        i += 2; continue;
      }
      st.nukrypimas++;
      if (x.op === "+" || x.op === "~") { var dd = dok[x.b]; pak.push({ op: "prideta", rusis: "nukrypimas", poRusis: "po_generavimo", a: null, b: x.b, forma: "", dok: dd.t, skyrius: sk[x.b], svarbus: SVARBUS_SKYRIUS.test(sk[x.b] || "") }); }
      else pak.push({ op: "pasalinta", rusis: "nukrypimas", poRusis: "po_generavimo", a: x.a, b: null, forma: "", dok: "", skyrius: "", svarbus: false });
      i++;
    }
    return { pakeitimai: pak, statistika: st, formosPastraipu: pasas.pastraipos.length, dokPastraipu: dok.length, pagalPasa: true };
  }

  /* ---------------------------------------------------------------- formos atpažinimas */
  /* balas - kokia dalis formos nekintamų (juodų, > 25 simb.) pastraipų yra dokumente; pasirinktos alternatyvos jį mažina, todėl
     SPS tikėtina 0,55-0,85, BPS - ~1,0 (išmatuota 2026-10-06). */
  function atpazink(dok, formos) {
    var D = {}; dok.forEach(function (x) { D[x.n] = 1; });
    return formos.map(function (f) {
      var juodos = f.pastraipos.filter(function (x) { return !x.red && x.n.length > 25; }), rasta = 0;
      juodos.forEach(function (x) { if (D[x.n]) rasta++; });
      return { id: f.id, balas: juodos.length ? rasta / juodos.length : 0 };
    }).sort(function (a, b) { return b.balas - a.balas; });
  }

  /* Formos atpažinimas pagal rodyklę (PP-salygos/zemelapiai/formu-versijos.json „pozymiai“, generuoja formu-versijos.py): F1 tarp
     dokumento ir formos ilgesnių (> 40 simb.) pastraipų maišų ketvirčio (paskutinis ženklas 0-3, saugomi paskutiniai 8). Aprėptis (kiek
     formos pastraipų yra dokumente) ir tikslumas (kiek dokumento pastraipų yra formoje) - kartu, kad dvikalbis dokumentas nebūtų
     priskirtas lietuviškai formai ir atvirkščiai. Nereikia atsisiųsti visų šablonų - tik atpažintąjį. */
  function pozymiai(ps) {
    var o = {};
    ps.forEach(function (x) { if (x.n.length > 40) { var h = maisa(x.n); if (parseInt(h.slice(-1), 16) < 4) o[h.slice(-8)] = 1; } });
    return o;
  }
  /* kitosPozymiai (sutarčių registras, 2026-10-09) - ankstesnių redakcijų pastraipų požymiai: balas - didesnis iš F1 su dabartine forma ir
     F1 su dabartine kartu su ankstesnėmis (LT/EN sutartis su LITGRID anglų tekstu kitaip būtų priskirta LT formai). */
  function identifikuok(dok, formos) {
    var D = pozymiai(dok), nd = Object.keys(D).length, Dv = null, ndv = 0;
    var f1x = function (S, Dx, n) {
      var rasta = 0;
      S.forEach(function (h) { if (Dx[h]) rasta++; });
      var ap = S.length ? rasta / S.length : 0, tk = n ? rasta / n : 0;
      return { balas: ap + tk ? 2 * ap * tk / (ap + tk) : 0, apreptis: ap, tikslumas: tk };
    };
    var f1 = function (S) { return f1x(S, D, nd); };
    var dalys = function (t) { return String(t || "").split(/\s+/).filter(Boolean); };
    return Object.keys(formos || {}).map(function (id) {
      var S = dalys((formos[id] || {}).pozymiai), K = dalys((formos[id] || {}).kitosPozymiai);
      var r = f1(S), rk = K.length ? f1(S.concat(K)) : null;
      if (rk && rk.balas > r.balas) { r = rk; r.kitaVersija = true; }
      // trumpa forma (sutarčių registro „pozymiai_visi“, 2026-10-12): ir pagal visų ilgesnių pastraipų požymius - ketvirtis jos maišų
      // tėra keli požymiai, ir vienas pakeistas ar pasirinkimu pašalintas punktas nulemtų atpažinimą
      var V = dalys((formos[id] || {}).pozymiaiVisi);
      if (V.length) {
        if (!Dv) { Dv = {}; dok.forEach(function (x) { if (x.n.length > 40) Dv[maisa(x.n).slice(-8)] = 1; }); ndv = Object.keys(Dv).length; }
        var rv = f1x(V, Dv, ndv);
        if (rv.balas > r.balas) { var kv = r.kitaVersija; r = rv; if (kv) r.kitaVersija = true; }
      }
      return { id: id, balas: r.balas, apreptis: r.apreptis, tikslumas: r.tikslumas, kitaVersija: !!r.kitaVersija };
    }).sort(function (a, b) { return b.balas - a.balas; });
  }
  /* formu-versijos.json formos įrašas -> { maiša: "versijos pavadinimas" } (lygink parinktis kitosVersijos) */
  function kitosVersijos(irasas) {
    var o = {};
    Object.keys(irasas || {}).forEach(function (k) { if (Array.isArray(irasas[k])) irasas[k].forEach(function (h) { o[h] = k; }); });
    return o;
  }
  /* Sprendimo raktas pakeitimui (ataskaita -> kita paketo versija): ta pati forma, tas pats veiksmas ir tas pats tekstas abiejose
     pusėse. Pakeitus tekstą dar kartą - raktas kitas, tad ankstesnis sprendimas jam nerodomas (reikia spręsti iš naujo). */
  function raktas(p, formosId) {
    return "F" + maisa([formosId || "", p.op, norm(p.forma), norm(p.dok)].join("|"));
  }

  global.GP_PALYGINIMAS = { version: "1.0", NS_PASAS: NS_PASAS, norm: norm, maisa: maisa, pastraipos: pastraipos, skaityk: skaityk,
    formosMaisa: formosMaisa, pasoXml: pasoXml, skaitykPasa: skaitykPasa, sulygink: sulygink, zodziai: zodziai, panasumas: panasumas,
    neprivalomos: neprivalomos, lygink: lygink, pagalPasa: pagalPasa, atpazink: atpazink, identifikuok: identifikuok,
    kitosVersijos: kitosVersijos, redakcijos: redakcijos, raktas: raktas, techninis: techninis };
})(typeof window !== "undefined" ? window : this);
