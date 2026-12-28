/* ============================================================================
 * G-Procure  shared/konkurencija.js   (window.GP_KONKURENCIJA)
 * ----------------------------------------------------------------------------
 * „Kiek pasiūlymų tikėtis?“ ir „Kaip tai pirko kiti operatoriai?“ (2026-12-28, naudotojo užduotis): kiek pasiūlymų gauta panašių pirkimų
 * dalims Lietuvoje, visoje ES ir kitų elektros perdavimo sistemos operatorių pirkimuose - pagal TED sutarčių sudarymo skelbimus per 3 metus.
 * Tai praeities faktai, ne prognozė; DI nenaudojama. Ką keisti pirkime, sprendžia žmogus.
 *
 *   GP_KONKURENCIJA.mount(vieta, { gauk: () => ({ bvpz }), kalba: () => "lt" | "en", saknis: "../" | "", irankis: "PP-qual" | "PP-ts" | "" })
 *     -> { rodyk(), isvalyk(), perpiesk(), vieta }   // užklausa - tik paspaudus mygtuką
 *   GP_KONKURENCIJA.isvada(d) -> { apimtis: "lt" | "es", daliu, vienas, procentas, mediana, mazai } arba null (dalių mažiau kaip MIN_DALIU)
 *
 * Operatorių pirkimus galima atsirinkti pagal žodžius pavadinime (2026-12-28, pilotas su šunto reaktorių pirkimu: BVPŽ grupėje jie sumišę su
 * matavimo ir galios transformatoriais). Ieškoma tik tarp gautų pirkimų; kiek senesnių neįtraukta - pasakoma.
 *
 * TAISYKLĖS: į serverį siunčiama tik BVPŽ kodo pradžia (GP_VIESOS_SUTARTYS.konkurencija). Dalis su nuliu pasiūlymų rodoma atskirai. Kai ES
 * dalių mažiau kaip 20 - BVPŽ grupė praplečiama (iki 3 skaitmenų) ir tai pasakoma. „Konkurencija maža“ - įrankio priminimas (po vieną pasiūlymą
 * gavo bent ketvirtadalis dalių arba mediana mažesnė už 2), ne teisės norma. Nepavykusi TED užklausa - pasakoma, niekada „pirkimų nėra“.
 * Visi šaltinio tekstai - per textContent. Nieko nesaugo.
 * ==========================================================================*/
(function (global) {
  "use strict";

  var MIN_DALIU = 5, PLESTI_IKI = 20, PRADZIOJE = 10, MAZAI_VIENAS = 0.25;
  var SALYS = { LVA: ["Latvija", "Latvia"], EST: ["Estija", "Estonia"], POL: ["Lenkija", "Poland"], FIN: ["Suomija", "Finland"], SWE: ["Švedija", "Sweden"],
    NOR: ["Norvegija", "Norway"], DNK: ["Danija", "Denmark"], DEU: ["Vokietija", "Germany"], NLD: ["Nyderlandai", "Netherlands"], BEL: ["Belgija", "Belgium"],
    FRA: ["Prancūzija", "France"], ESP: ["Ispanija", "Spain"], PRT: ["Portugalija", "Portugal"], ITA: ["Italija", "Italy"], AUT: ["Austrija", "Austria"],
    CZE: ["Čekija", "Czechia"], SVK: ["Slovakija", "Slovakia"], HUN: ["Vengrija", "Hungary"], SVN: ["Slovėnija", "Slovenia"], HRV: ["Kroatija", "Croatia"],
    ROU: ["Rumunija", "Romania"], BGR: ["Bulgarija", "Bulgaria"], GRC: ["Graikija", "Greece"], IRL: ["Airija", "Ireland"], CHE: ["Šveicarija", "Switzerland"], LUX: ["Liuksemburgas", "Luxembourg"] };

  var T = {
    lt: {
      mygtukas: "Rodyti, kiek pasiūlymų gauta panašiuose pirkimuose", beBvpz: "Įrašykite BVPŽ kodą (bent 3 pirmus skaitmenis, pvz., 31170000-8).",
      eiga: "Ieškoma panašių pirkimų TED...", nepavyko: "Duomenų gauti nepavyko",
      antraste: "BVPŽ {k}…: kiek pasiūlymų gauta per 3 metus", gauta: "Duomenys gauti {t}.", pasenusi: " Šaltinis neatsako - rodomi ankstesni duomenys.",
      praplesta: "Su BVPŽ {k0}… rezultatų per mažai - grupė praplėsta iki {k}….", placiau: "Platesnė BVPŽ grupė", siauriau: "Siauresnė BVPŽ grupė",
      isvada: { lt: "Lietuvoje", es: "Visoje ES (Lietuvoje panašių pirkimų dalių per mažai)" },
      isvadaT: "{kur} po vieną pasiūlymą gavo {v} iš {d} pirkimo dalių ({p} %), mediana - {m}.",
      isvadaOp: "Kitų perdavimo operatorių pirkimuose po vieną pasiūlymą gavo {v} iš {d} dalių ({p} %), mediana - {m}.",
      ieskoti: "Žodžiai pavadinime (originalo kalba, kelis atskirkite kableliu)", ieskotiPvz: "pvz., reactor, reaktor, drossel", rasta: "Rasta: {n} iš {v}.", rastaSenesni: " Senesnių skelbimų, kurie čia nerodomi: {s}.",
      mazaiDuom: "Dalių su paskelbtu pasiūlymų skaičiumi per mažai (mažiau kaip {n}), kad būtų galima ką nors pasakyti.",
      mazaiH: "Konkurencija maža - prieš skelbdami peržiūrėkite:",
      veiksmai: { kval: "ar kvalifikacijos reikalavimai ne griežtesni, nei būtina", dalys: "ar pirkimą galima skaidyti į dalis", term: "ar tiekėjams pakaks laiko pasiūlymui parengti", rk: "ar verta surengti rinkos konsultaciją" },
      irankiai: { kval: "Kvalifikacijos reikalavimai", rk: "Rinkos konsultacija" },
      lentele: "Pasiūlymų skaičius pagal pirkimo dalis", kur: "Kur", daliu: "Dalių", p1: "1 pasiūlymas", p2: "2", p3: "3 ir daugiau", med: "Mediana",
      eil: { lt: "Lietuva", es: "Visa ES", operatoriai: "Kiti perdavimo operatoriai" },
      kaip: "Kaip skaičiuojama ir kas neįskaičiuota", klaida: "{kur}: TED duomenų gauti nepavyko - būsena nežinoma.", nera: "{kur}: skelbimų per 3 metus nerasta.",
      apribota: "{kur}: skelbimų daugiau ({v}), įvertinti naujausi {n} - nuo {nuo} iki {iki}.", apribotaOp: "{kur}: TED grąžino ne visus skelbimus - rodomi naujausi.",
      be: "Skelbimų be pasiūlymų skaičiaus: {s}.", nulis: "Dalių be pasiūlymų (negauta arba nutraukta), į lentelę neįskaičiuotų: {s}.",
      elektr: "Dalis pirkėjų skelbia tik elektroniniu būdu gautų pasiūlymų skaičių - tada imamas jis (skelbimų: {s}).",
      opH: "Kaip tai pirko kiti perdavimo sistemos operatoriai", opNera: "Kitų perdavimo sistemos operatorių sutarčių sudarymo skelbimų šioje BVPŽ grupėje per 3 metus nerasta. Pabandykite platesnę grupę.",
      opKiek: "Skelbimų: {n}. {s}.", pas: "Pasiūlymų: {s}", pasNera: "Pasiūlymų skaičius nepaskelbtas", dalysT: "{n} dalys, pasiūlymų - {a}-{b}", dalysV: "{n} dalys, pasiūlymų - po {a}",
      laim: "Laimėjo: {s}", laimNera: "laimėtojas nepaskelbtas", paslepta: "asmens vardu pavadintų įmonių: {n}", dar: "dar {n}", ted: "TED skelbimas", bePav: "Pavadinimas nenurodytas",
      visi: "Rodyti visus ({n})", mazaiau: "Rodyti mažiau", daugiau: "Senesnių skelbimų: {n} (nerodomi).", kopijuoti: "Kopijuoti laimėtojų sąrašą", nukopijuota: "Laimėtojų sąrašas nukopijuotas.",
      kviesti: "Laimėtojus galima informuoti apie paskelbtą rinkos konsultaciją - kam pranešti, renkatės jūs.",
      pastaba: "Tai praeities faktai iš TED (Europos Sąjungos leidinių biuras), ne prognozė. TED skelbiami tarptautinės vertės ir savanoriškai paskelbti pirkimai, todėl mažesnių pirkimų čia nėra. „Konkurencija maža“ - įrankio priminimas, kai po vieną pasiūlymą gavo bent ketvirtadalis dalių arba mediana mažesnė už 2; tai ne teisės norma. Pavadinimai - originalo kalba."
    },
    en: {
      mygtukas: "Show how many tenders similar procurements received", beBvpz: "Enter a CPV code (at least the first 3 digits, e.g. 31170000-8).",
      eiga: "Searching TED for similar procurements...", nepavyko: "Could not get the data",
      antraste: "CPV {k}…: tenders received over 3 years", gauta: "Data retrieved {t}.", pasenusi: " The source is not responding - earlier data are shown.",
      praplesta: "Too few results with CPV {k0}… - the group was widened to {k}….", placiau: "Wider CPV group", siauriau: "Narrower CPV group",
      isvada: { lt: "In Lithuania", es: "Across the EU (too few similar lots in Lithuania)" },
      isvadaT: "{kur}, {v} of {d} lots received a single tender ({p}%); the median is {m}.",
      isvadaOp: "In procurements of other transmission operators, {v} of {d} lots received a single tender ({p}%); the median is {m}.",
      ieskoti: "Words in the title (original language, separate several with commas)", ieskotiPvz: "e.g. reactor, reaktor, drossel", rasta: "Found: {n} of {v}.", rastaSenesni: " Older notices not shown here: {s}.",
      mazaiDuom: "Too few lots with a published number of tenders (fewer than {n}) to say anything.",
      mazaiH: "Competition is low - before publishing, review:",
      veiksmai: { kval: "whether the qualification requirements are no stricter than necessary", dalys: "whether the procurement can be divided into lots", term: "whether suppliers will have enough time to prepare a tender", rk: "whether a market consultation would be useful" },
      irankiai: { kval: "Qualification requirements", rk: "Market consultation" },
      lentele: "Number of tenders by lot", kur: "Where", daliu: "Lots", p1: "1 tender", p2: "2", p3: "3 or more", med: "Median",
      eil: { lt: "Lithuania", es: "Whole EU", operatoriai: "Other transmission operators" },
      kaip: "How this is counted and what is left out", klaida: "{kur}: could not get TED data - status unknown.", nera: "{kur}: no notices found over 3 years.",
      apribota: "{kur}: there are more notices ({v}); the latest {n} were assessed - from {nuo} to {iki}.", apribotaOp: "{kur}: TED did not return all notices - the latest are shown.",
      be: "Notices without the number of tenders: {s}.", nulis: "Lots without tenders (none received or cancelled), not counted in the table: {s}.",
      elektr: "Some buyers publish only the number of tenders received electronically - that number is then used (notices: {s}).",
      opH: "How other transmission system operators bought this", opNera: "No contract award notices of other transmission system operators were found in this CPV group over 3 years. Try a wider group.",
      opKiek: "Notices: {n}. {s}.", pas: "Tenders: {s}", pasNera: "Number of tenders not published", dalysT: "{n} lots, tenders - {a}-{b}", dalysV: "{n} lots, tenders - {a} each",
      laim: "Won by: {s}", laimNera: "winner not published", paslepta: "companies named after a person: {n}", dar: "{n} more", ted: "TED notice", bePav: "Title not given",
      visi: "Show all ({n})", mazaiau: "Show fewer", daugiau: "Older notices: {n} (not shown).", kopijuoti: "Copy the list of winners", nukopijuota: "The list of winners was copied.",
      kviesti: "Winners can be informed about a published market consultation - you choose whom to notify.",
      pastaba: "These are past facts from TED (Publications Office of the European Union), not a forecast. TED covers procurements above the EU thresholds and those published voluntarily, so smaller procurements are not included. “Competition is low” is a reminder by the tool when at least a quarter of lots received a single tender or the median is below 2; it is not a legal rule. Titles are in the original language."
    }
  };
  function fmt(s, o) { return String(s).replace(/\{(\w+)\}/g, function (m, k) { return o[k] != null ? String(o[k]) : m; }); }
  function el(zyme, klase, tekstas) { var e = document.createElement(zyme); if (klase) e.className = klase; if (tekstas != null) e.textContent = tekstas; return e; }
  function sk(v, l) { return Number(v).toLocaleString(l === "en" ? "en-GB" : "lt-LT", { maximumFractionDigits: 1 }); }

  // „Tlumivka, dławik“ -> ["tlumivka", "dlawik"]: be diakritikų, kad žodį būtų galima įrašyti ir lietuviška klaviatūra
  function norm(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ł/g, "l").replace(/ø/g, "o").replace(/ß/g, "ss"); }
  function atrink(pirkimai, tekstas) {
    var z = norm(tekstas).split(/[,;]/).map(function (x) { return x.trim(); }).filter(Boolean);
    return z.length ? pirkimai.filter(function (p) { var t = norm(p.pav); return z.some(function (x) { return t.indexOf(x) >= 0; }); }) : pirkimai;
  }
  function isvada(d) {
    var ap = d && d.lt && d.lt.daliu >= MIN_DALIU ? "lt" : d && d.es && d.es.daliu >= MIN_DALIU ? "es" : null;
    if (!ap) return null;
    var s = d[ap], dalis = s.vienas / s.daliu;
    return { apimtis: ap, daliu: s.daliu, vienas: s.vienas, procentas: Math.round(100 * dalis), mediana: s.mediana, mazai: dalis >= MAZAI_VIENAS || s.mediana < 2 };
  }

  var STILIUS_ID = "gpkk-stilius";
  function stilius() {
    if (document.getElementById(STILIUS_ID)) return;
    var e = document.createElement("style"); e.id = STILIUS_ID;
    e.textContent = [
      ".gpkk{display:grid;gap:10px;font-family:var(--font-base,inherit);color:var(--color-graphite,#2E3641);font-size:14px}",
      ".gpkk p,.gpkk ul{margin:0}",
      ".gpkk-eil{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center}",
      ".gpkk-btn{font:inherit;font-size:13px;font-weight:700;border-radius:999px;padding:6px 12px;border:1px solid var(--color-graphite-30,#C7CDD3);background:var(--color-white,#fff);color:var(--color-graphite,#2E3641);cursor:pointer}",
      ".gpkk-btn:hover{border-color:var(--color-graphite-50,#737483)}",
      ".gpkk-btn:focus-visible,.gpkk a:focus-visible{outline:2px solid var(--color-emerald-strong,#007554);outline-offset:2px}",
      ".gpkk-maz{font-size:13px;color:#5B6470}",
      ".gpkk-rez{display:grid;gap:12px;min-width:0}.gpkk-rez:empty{display:none}",
      ".gpkk-h{font-size:14px;font-weight:700}",
      ".gpkk-isv{padding:10px 12px;border-left:3px solid var(--color-emerald,#00A378);background:var(--color-graphite-5,#F6F7F8);display:grid;gap:6px}",
      ".gpkk-isv.mazai{border-left-color:#B7791F;background:#FFF8EB}",
      ".gpkk-isv ul{padding-left:18px}",
      ".gpkk-lent{overflow-x:auto}",
      ".gpkk table{border-collapse:collapse;width:100%;font-size:13px;font-variant-numeric:tabular-nums}",
      ".gpkk th,.gpkk td{text-align:left;padding:6px 8px;border-bottom:1px solid var(--color-graphite-15,#E1E2E4);vertical-align:top}",
      ".gpkk td.sk,.gpkk th.sk{text-align:right}.gpkk td.sk{white-space:nowrap}",
      "@media (max-width:480px){.gpkk th,.gpkk td{padding:5px 4px;font-size:12px}.gpkk td.sk{white-space:normal}}",
      ".gpkk-op{list-style:none;padding:0;display:grid;gap:10px}",
      ".gpkk-op li{border-bottom:1px solid var(--color-graphite-15,#E1E2E4);padding-bottom:10px;display:grid;gap:2px;min-width:0;overflow-wrap:anywhere}",
      ".gpkk details>div{display:grid;gap:6px;margin-top:6px}.gpkk summary{cursor:pointer;font-size:13px;font-weight:600}",
      ".gpkk label{display:grid;gap:4px;font-size:13px;font-weight:600}.gpkk input{font:inherit;font-size:14px;font-weight:400;max-width:420px;width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid var(--color-graphite-50,#737483);border-radius:8px;background:#fff;color:inherit}",
      ".gpkk a{color:var(--color-emerald-strong,#007554)}"
    ].join("");
    document.head.appendChild(e);
  }

  function mount(vieta, o) {
    vieta = typeof vieta === "string" ? document.querySelector(vieta) : vieta;
    if (!vieta) return null;
    o = o || {};
    stilius();
    var kalba = function () { var l = o.kalba ? o.kalba() : (document.documentElement.getAttribute("lang") || "lt"); return /^en/i.test(l) ? "en" : "lt"; };
    var box = el("div", "gpkk"), eil = el("div", "gpkk-eil"), btn = el("button", "gpkk-btn"), pag = el("p", "gpkk-maz"), busena = el("div"), rez = el("div", "gpkk-rez");
    btn.type = "button"; pag.id = "gpkk-" + Math.random().toString(36).slice(2, 9); btn.setAttribute("aria-describedby", pag.id);
    eil.appendChild(btn); box.appendChild(eil); box.appendChild(pag); box.appendChild(busena); box.appendChild(rez);
    vieta.textContent = ""; vieta.appendChild(box);
    var dabar = null, visi = false, eile = 0, zodziai = "";

    function tekstai() {
      var t = T[kalba()], V = global.GP_VIESOS_SUTARTYS;
      btn.textContent = t.mygtukas; pag.textContent = V ? V.siunciama("konkurencija", kalba()) : "";
      return t;
    }
    tekstai();

    function mygtukas(tekstas, fn) { var b = el("button", "gpkk-btn", tekstas); b.type = "button"; b.addEventListener("click", fn); return b; }

    async function gauk(prefiksas) {
      var V = global.GP_VIESOS_SUTARTYS, B = global.GP_BUSENA, t = tekstai(), l = kalba(), mano = ++eile;
      if (!V || !B) return;
      var ivestas = V.cpvPradzia(String(((o.gauk && o.gauk()) || {}).bvpz || "").replace(/\s/g, ""));
      var k = prefiksas || (ivestas && ivestas.slice(0, 5));
      dabar = null; visi = false; rez.textContent = "";
      if (!k) { B.rodyk(busena, { tipas: "klaida", tekstas: t.beBvpz }); return; }
      var r = await B.vykdyk(busena, { tipas: "eiga", tekstas: t.eiga, klaidosPriesdelis: t.nepavyko, kartoti: function () { gauk(prefiksas); },
        veiksmas: async function (signal, h) {
          var pr = k, x;
          for (;;) {
            x = await V.konkurencija(pr, { signal: signal, eiga: function () { h.atnaujink(V.klaida("ruosiamaEiga", l)); } });
            if (!x.ok) throw new Error(V.klaida(x.rusis, l));
            // Žmogaus pasirinkta grupė neplečiama; ES dalys nežinomos (klaida) - irgi
            if (prefiksas || pr.length <= 3 || !x.es || x.es.daliu >= PLESTI_IKI) return x;
            pr = pr.slice(0, -1);
          }
        } });
      if (mano !== eile || !r.ok) return;   // tuo metu paleista nauja užklausa ar išvalyta
      dabar = { d: r.reiksme, pradinis: k, ivestas: ivestas };
      B.slepk(busena);
      piesk();
    }

    function isvadosBlokas(t, l, d) {
      var i = isvada(d), b = el("div", "gpkk-isv" + (i && i.mazai ? " mazai" : ""));
      if (!i) { b.appendChild(el("p", null, fmt(t.mazaiDuom, { n: MIN_DALIU }))); return b; }
      b.appendChild(el("p", null, fmt(t.isvadaT, { kur: t.isvada[i.apimtis], v: i.vienas, d: i.daliu, p: i.procentas, m: sk(i.mediana, l) })));
      var op = d.operatoriai;
      if (op && op.daliu >= MIN_DALIU) b.appendChild(el("p", null, fmt(t.isvadaOp, { v: op.vienas, d: op.daliu, p: Math.round(100 * op.vienas / op.daliu), m: sk(op.mediana, l) })));
      if (!i.mazai) return b;
      b.appendChild(el("p", "gpkk-h", t.mazaiH));
      var ul = el("ul"), adr = { kval: ["PP-qual", "PP-qual/PP-QUAL.html"], rk: ["PP-ts", "PP-ts/TS_Asistentas.html"] };
      ["kval", "dalys", "term", "rk"].forEach(function (x) {
        var li = el("li", null, t.veiksmai[x]), a = adr[x];
        if (a && o.saknis != null && o.irankis !== a[0]) {
          var n = el("a", null, t.irankiai[x]); n.href = o.saknis + a[1];
          li.appendChild(document.createTextNode(" - ")); li.appendChild(n);
        }
        ul.appendChild(li);
      });
      b.appendChild(ul);
      return b;
    }

    function lentele(t, l, d) {
      var w = el("div", "gpkk-lent"), tb = el("table"), th = el("thead"), tr = el("tr"), tbo = el("tbody");
      tb.setAttribute("aria-label", t.lentele);
      [[t.kur, ""], [t.daliu, "sk"], [t.p1, "sk"], [t.p2, "sk"], [t.p3, "sk"], [t.med, "sk"]].forEach(function (x) { var c = el("th", x[1], x[0]); c.scope = "col"; tr.appendChild(c); });
      th.appendChild(tr); tb.appendChild(th);
      ["lt", "es", "operatoriai"].forEach(function (k) {
        var s = d[k]; if (!s || !s.daliu) return;
        var r = el("tr"), c = el("th", null, t.eil[k]); c.scope = "row"; r.appendChild(c);
        r.appendChild(el("td", "sk", String(s.daliu)));
        [s.vienas, s.du, s.trysPlius].forEach(function (n) { r.appendChild(el("td", "sk", n + " (" + Math.round(100 * n / s.daliu) + "\u00a0%)")); });
        r.appendChild(el("td", "sk", sk(s.mediana, l)));
        tbo.appendChild(r);
      });
      if (!tbo.childNodes.length) return null;
      tb.appendChild(tbo); w.appendChild(tb);
      return w;
    }

    function pastabos(t, d) {
      var p = [], kur = ["lt", "es", "operatoriai"];
      kur.forEach(function (k) {
        var s = d[k];
        if (!s) p.push(fmt(t.klaida, { kur: t.eil[k] }));
        else if (!s.skelbimu) { if (k !== "operatoriai") p.push(fmt(t.nera, { kur: t.eil[k] })); }
        else if (s.apribota) p.push(k === "operatoriai" ? fmt(t.apribotaOp, { kur: t.eil[k] })
          : fmt(t.apribota, { kur: t.eil[k], v: s.viso, n: s.skelbimu, nuo: s.laikotarpis ? s.laikotarpis.nuo : "?", iki: s.laikotarpis ? s.laikotarpis.iki : "?" }));
      });
      return p;
    }
    function skaiciavimas(t, d) {   // antraeilės pastabos - suskleistos, kad nestelbtų rezultato
      var e = el("details"), b = el("div"), kur = ["lt", "es", "operatoriai"];
      function suma(laukas) { return kur.filter(function (k) { return d[k] && d[k][laukas]; }).map(function (k) { return t.eil[k] + " - " + d[k][laukas]; }).join("; "); }
      e.appendChild(el("summary", null, t.kaip));
      [["be", "beSkaiciaus"], ["nulis", "nulis"], ["elektr", "elektroniniu"]].forEach(function (x) { var s = suma(x[1]); if (s) b.appendChild(el("p", "gpkk-maz", fmt(t[x[0]], { s: s }))); });
      b.appendChild(el("p", "gpkk-maz", t.pastaba)); e.appendChild(b);
      return e;
    }

    function laimetojai(pirkimai) {
      var m = {}, out = [];
      pirkimai.forEach(function (x) { x.laimetojai.forEach(function (w) { var r = w.pav.toLowerCase(); if (!m[r]) { m[r] = 1; out.push(w.pav + (w.salis ? ", " + w.salis : "")); } }); });
      return out;
    }

    function operatoriuBlokas(t, l, d) {
      var s = d.operatoriai, b = el("div", "gpkk-rez");
      b.appendChild(el("p", "gpkk-h", t.opH));
      if (!s) { b.appendChild(el("p", "gpkk-maz", fmt(t.klaida, { kur: t.eil.operatoriai }))); return b; }
      if (!s.pirkimai.length) { b.appendChild(el("p", "gpkk-maz", t.opNera)); return b; }
      b.appendChild(el("p", "gpkk-maz", fmt(t.opKiek, { n: s.skelbimu, s: s.operatoriai.map(function (x) { return x.pav + " - " + x.kiekis; }).join(", ") })));
      if (s.pirkimai.length > PRADZIOJE) {
        var lab = el("label", null, t.ieskoti), inp = el("input"); inp.type = "text"; inp.autocomplete = "off"; inp.placeholder = t.ieskotiPvz; inp.value = zodziai;
        inp.setAttribute("data-darbas-ne", ""); lab.appendChild(inp); b.appendChild(lab);
        inp.addEventListener("input", function () { zodziai = inp.value; visi = false; sarasas(); });
      }
      var kiek = el("p", "gpkk-maz"), sar = el("div", "gpkk-rez"); kiek.setAttribute("role", "status"); b.appendChild(kiek); b.appendChild(sar);
      function sarasas() { pirkimuSarasas(t, l, s, sar, kiek, sarasas); }   // perpiešiamas tik sąrašas - įvesties laukas fokuso nepraranda
      sarasas();
      b.appendChild(el("p", "gpkk-maz", t.kviesti));
      return b;
    }

    function pirkimuSarasas(t, l, s, b, kiek, perpiesti) {
      var si = l === "en" ? 1 : 0, rasti = atrink(s.pirkimai, zodziai), ieskoma = rasti !== s.pirkimai;
      b.textContent = "";
      kiek.textContent = ieskoma ? fmt(t.rasta, { n: rasti.length, v: s.pirkimai.length }) + (s.daugiau ? fmt(t.rastaSenesni, { s: s.daugiau }) : "") : ""; kiek.hidden = !ieskoma;
      var ul = el("ul", "gpkk-op");
      rasti.slice(0, visi ? undefined : PRADZIOJE).forEach(function (x) {
        var li = el("li"), v = el("div");
        v.appendChild(el("strong", null, x.operatorius)); v.appendChild(document.createTextNode(" (" + (SALYS[x.salis] ? SALYS[x.salis][si] : x.salis) + "), " + x.data));
        li.appendChild(v);
        li.appendChild(el("div", null, x.pav || t.bePav));
        var n = x.dalys, a = Math.min.apply(null, n), z = Math.max.apply(null, n);
        var pt = !n.length ? t.pasNera : n.length === 1 ? fmt(t.pas, { s: n[0] }) : fmt(a === z ? t.dalysV : t.dalysT, { n: n.length, a: a, b: z });
        var lm = x.laimetojai.slice(0, 6).map(function (w) { return w.pav + (w.salis && w.salis !== x.salis ? " (" + w.salis + ")" : ""); });
        if (x.laimetojai.length > 6) lm.push(fmt(t.dar, { n: x.laimetojai.length - 6 }));
        if (x.paslepta) lm.push(fmt(t.paslepta, { n: x.paslepta }));
        var e = el("div", "gpkk-maz", pt + ". " + fmt(t.laim, { s: lm.length ? lm.join(", ") : t.laimNera }) + ". ");
        var h = el("a", null, t.ted); h.href = "https://ted.europa.eu/" + l + "/notice/-/detail/" + x.nr; h.target = "_blank"; h.rel = "noopener noreferrer";
        h.setAttribute("aria-label", t.ted + " " + x.nr);
        e.appendChild(h); li.appendChild(e); ul.appendChild(li);
      });
      if (rasti.length) b.appendChild(ul);
      var m = el("div", "gpkk-eil");
      if (rasti.length > PRADZIOJE) m.appendChild(mygtukas(visi ? t.mazaiau : fmt(t.visi, { n: rasti.length }), function () {
        visi = !visi; perpiesti(); var q = rez.querySelector("[data-gpkk-visi]"); if (q) q.focus();
      })).setAttribute("data-gpkk-visi", "");
      if (global.GP_KOPIJA && laimetojai(rasti).length) m.appendChild(mygtukas(t.kopijuoti, function () { return global.GP_KOPIJA.kopijuok(laimetojai(rasti).join("\n"), { sekme: t.nukopijuota }); }));
      if (m.childNodes.length) b.appendChild(m);
      if (s.daugiau && !ieskoma) b.appendChild(el("p", "gpkk-maz", fmt(t.daugiau, { n: s.daugiau })));
    }

    function piesk() {
      if (!dabar) return;
      var t = tekstai(), l = kalba(), V = global.GP_VIESOS_SUTARTYS, d = dabar.d, k = d.prefiksas;
      rez.textContent = "";
      rez.appendChild(el("p", "gpkk-h", fmt(t.antraste, { k: k })));
      rez.appendChild(el("p", "gpkk-maz", (k !== dabar.pradinis ? fmt(t.praplesta, { k0: dabar.pradinis, k: k }) + " " : "") + fmt(t.gauta, { t: V.atnaujinta(d.meta.atnaujinta, l) }) + (d.meta.pasenusi ? t.pasenusi : "")));
      rez.appendChild(isvadosBlokas(t, l, d));
      var lt = lentele(t, l, d); if (lt) rez.appendChild(lt);
      var gr = el("div", "gpkk-eil"), iv = dabar.ivestas || "";
      if (iv.length > k.length && iv.indexOf(k) === 0) gr.appendChild(mygtukas(t.siauriau, function () { gauk(iv.slice(0, k.length + 1)); }));
      if (k.length > 3) gr.appendChild(mygtukas(t.placiau, function () { gauk(k.slice(0, -1)); }));
      if (gr.childNodes.length) rez.appendChild(gr);
      pastabos(t, d).forEach(function (x) { rez.appendChild(el("p", "gpkk-maz", x)); });
      rez.appendChild(operatoriuBlokas(t, l, d));
      rez.appendChild(skaiciavimas(t, d));
    }

    btn.addEventListener("click", function () { gauk(null); });
    if (typeof MutationObserver !== "undefined") new MutationObserver(function () { tekstai(); piesk(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    return { rodyk: function () { return gauk(null); }, vieta: box, perpiesk: function () { tekstai(); piesk(); },
      isvalyk: function () { eile++; dabar = null; zodziai = ""; rez.textContent = ""; if (global.GP_BUSENA) global.GP_BUSENA.slepk(busena); } };
  }

  global.GP_KONKURENCIJA = { mount: mount, isvada: isvada, atrink: atrink, MIN_DALIU: MIN_DALIU, SALYS: SALYS };
})(typeof window !== "undefined" ? window : this);
