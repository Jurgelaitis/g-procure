/* ============================================================================
 * G-Procure  shared/panasios-sutartys.js   (window.GP_PANASIOS)
 * ----------------------------------------------------------------------------
 * Panašios viešos sutartys pirkimo kortelėje (2027-01-01, naudotojo „Taip, pradėkite“). Pagal pirkimo pavadinimą G-Procure serverio viešų sutarčių
 * bazė pasiūlo ankstesnes savo organizacijos ir kitų Lietuvos pirkėjų sutartis; žmogus pažymi tikrai panašias, jos išsaugomos kortelėje
 * (laukas `panasiosSutartys`) ir naudojamos kituose įrankiuose. Be DI: panašumas - bendri pavadinimo žodžiai (retesni sveria daugiau).
 *
 *   mount(vieta, { gauk: () => ({ pavadinimas, bvpz, vykdytojas }), kalba, saknis, keista })   - paieška ir žymėjimas (kortelių puslapis)
 *     -> { nustatyk(laukas), reiksme(), rodyk(), perpiesk() }   // reiksme - kortelės laukas: nepakeistas - tas pats objektas
 *   iklotine(vieta, { kortele: () => kortelė, kalba, saknis, irankis: "PP-plan" | "PP-qual" | "PP-ts", veiksmas: { tekstas, tinka, fn } })
 *     -> { perpiesk() }   // kortelėje pažymėtos sutartys įrankyje; kortelės nėra - nieko
 *   santrauka(laukas) -> { n, suVerte, nuo, iki, didziausia, tiekejai: [{ kodas, pav, n, didziausia }] } - vertės be PVM (kainaIsViesos prielaida)
 *
 * TAISYKLĖS: užklausa - tik paspaudus; į serverį - pavadinimas, BVPŽ ir organizacijos kodas (GP_VIESOS_SUTARTYS.siunciama("panasios")). Niekas
 * nepažymima pats. Vertė rodoma tokia, kokia paskelbta, ir niekur nevadinama laimėjusio pasiūlymo kaina. Nepavykusi užklausa - klaida su
 * „Bandyti dar kartą“, ne „sutarčių nėra“. Visi šaltinio tekstai - per textContent. Pats nieko nesaugo.
 * ==========================================================================*/
(function (global) {
  "use strict";

  var STIPRU = 0.5, PRADZIOJE = 5, METAI = 7;
  var T = {
    lt: {
      kur: "Ieškoma pagal", kurPvz: "pvz., akumuliatorių baterijų keitimas", kurUz: "Siūlomas pirkimo pavadinimas. Jei randama mažai, palikite tik objektą apibūdinančius žodžius.",
      mygtukas: "Rasti panašias sutartis", bePav: "Įrašykite pirkimo pavadinimą arba paieškos žodžius (bent 3 ženklus).", eiga: "Ieškoma panašių sutarčių...", nepavyko: "Panašių sutarčių gauti nepavyko",
      savos: "{o} ankstesnės sutartys", savosBe: "Savo organizacijos sutartys", kitos: "Kitų Lietuvos pirkėjų sutartys (nuo {m} m.)",
      savosNera: "Panašių ankstesnių sutarčių pagal šiuos žodžius nerasta.", kitosNera: "Panašių kitų pirkėjų sutarčių pagal šiuos žodžius nerasta.", beOrg: "Pasirinkite pirkimo vykdytoją - bus parodytos ir jo ankstesnės sutartys.",
      silpnos: "Labai panašių nerasta - rodomos tik iš dalies panašios.", daugiau: "Rodyti daugiau ({n})", maziau: "Rodyti mažiau", riba: "Rasta {v}, rodoma {n} panašiausių.",
      pazymetos: "Pažymėtos sutartys: {n}", pazymetosUz: "Jos bus išsaugotos su kortele ir rodomos vertės pagrindimo, kvalifikacijos ir techninės specifikacijos įrankiuose.", perDaug: "Kortelėje galima išsaugoti iki {n} sutarčių.",
      nepazymeta: "Pažymėkite sutartis, kurių objektas tikrai panašus.", salinti: "Pašalinti",
      vertes: "Vertės - kokios paskelbtos: dažniausiai su PVM ir dažnai tai didžiausia leistina suma, ne laimėjusio pasiūlymo kaina. Panašumas vertinamas tik pagal pavadinimo žodžius - ar objektas tas pats, sprendžiate jūs.",
      sudaryta: "sudaryta {d}", galioja: "galioja iki {d}", nr: "Nr. {n}", verte: "paskelbta vertė {v}", beVertes: "vertė nepaskelbta", abejotina: "tikėtina vertės įvedimo klaida", pakeitimu: "pakeitimų: {n}",
      tiek: "Tiekėjas: {t}", tiekN: "Tiekėjai: {t}", tiekNera: "Tiekėjas viešuose duomenyse dar nenurodytas", dar: "dar {n}", pirk: "Pirkėjas: {p}", pirkNera: "Pirkėjas nenurodytas",
      ikl: "Kortelėje pažymėtos panašios sutartys", iklNera: "Šio pirkimo kortelėje panašių sutarčių nepažymėta.", iklRasti: "Rasti panašias sutartis kortelėje", iklKeisti: "Keisti kortelėje",
      q: "Paskelbtos vertės - nuo {a} iki {b} be PVM ({n}). Jei reikalaujama panašios sutarties vertė didesnė už daugumos šių sutarčių, reikalavimas gali riboti konkurenciją.",
      q1: "Paskelbta vertė - {a} be PVM. Jei reikalaujama panašios sutarties vertė gerokai didesnė, reikalavimas gali riboti konkurenciją.",
      prielaida: "Vertės be PVM apskaičiuotos laikant, kad paskelbta suma - su PVM, jei ji tokia gali būti.",
      ts: "Šias įmones galima informuoti apie paskelbtą rinkos konsultaciją - kam pranešti, renkatės jūs.", tsNera: "Pažymėtų sutarčių tiekėjai viešuose duomenyse nenurodyti.",
      kopijuoti: "Kopijuoti tiekėjų sąrašą", nukopijuota: "Tiekėjų sąrašas nukopijuotas.", sut: ["sutartis", "sutartys", "sutarčių"], didz: "didžiausia - {v} be PVM"
    },
    en: {
      kur: "Search by", kurPvz: "e.g., replacement of battery banks", kurUz: "The procurement title is suggested. If little is found, keep only the words that describe the object (in Lithuanian).",
      mygtukas: "Find similar contracts", bePav: "Enter the procurement title or search words (at least 3 characters).", eiga: "Searching for similar contracts...", nepavyko: "Could not get similar contracts",
      savos: "Previous contracts of {o}", savosBe: "Contracts of your organisation", kitos: "Contracts of other Lithuanian buyers (since {m})",
      savosNera: "No similar previous contracts were found for these words.", kitosNera: "No similar contracts of other buyers were found for these words.", beOrg: "Select the contracting entity to see its previous contracts as well.",
      silpnos: "No close matches - only partly similar contracts are shown.", daugiau: "Show more ({n})", maziau: "Show fewer", riba: "Found {v}, the {n} most similar are shown.",
      pazymetos: "Marked contracts: {n}", pazymetosUz: "They will be saved with the card and shown in the value justification, qualification and technical specification tools.", perDaug: "Up to {n} contracts can be saved in the card.",
      nepazymeta: "Mark the contracts whose object is really similar.", salinti: "Remove",
      vertes: "Values are as published: usually including VAT, and often the maximum amount allowed rather than the winning tender price. Similarity is based only on the words in the title - whether the object is the same is for you to decide.",
      sudaryta: "signed {d}", galioja: "valid until {d}", nr: "No. {n}", verte: "published value {v}", beVertes: "value not published", abejotina: "value is probably an input error", pakeitimu: "amendments: {n}",
      tiek: "Supplier: {t}", tiekN: "Suppliers: {t}", tiekNera: "Supplier not yet given in the public data", dar: "{n} more", pirk: "Buyer: {p}", pirkNera: "Buyer not given",
      ikl: "Similar contracts marked in the card", iklNera: "No similar contracts are marked in this procurement card.", iklRasti: "Find similar contracts in the card", iklKeisti: "Change in the card",
      q: "Published values range from {a} to {b} excl. VAT ({n}). If the required value of a similar contract is higher than most of these, the requirement may restrict competition.",
      q1: "The published value is {a} excl. VAT. If the required value of a similar contract is much higher, the requirement may restrict competition.",
      prielaida: "Values excl. VAT assume that the published amount includes VAT where that is possible.",
      ts: "These companies can be informed about a published market consultation - you choose whom to notify.", tsNera: "The suppliers of the marked contracts are not given in the public data.",
      kopijuoti: "Copy the list of suppliers", nukopijuota: "The list of suppliers was copied.", sut: ["contract", "contracts", "contracts"], didz: "largest - {v} excl. VAT"
    }
  };
  function fmt(s, o) { return String(s).replace(/\{(\w+)\}/g, function (m, k) { return o[k] != null ? String(o[k]) : m; }); }
  function el(z, k, t) { var e = document.createElement(z); if (k) e.className = k; if (t != null) e.textContent = t; return e; }
  function kalbaIs(o) { var l = o.kalba ? o.kalba() : (document.documentElement.getAttribute("lang") || "lt"); return /^en/i.test(l) ? "en" : "lt"; }
  function eur(v, l) { return l === "en" ? "EUR " + Number(v).toLocaleString("en-GB", { maximumFractionDigits: 2 }) : Number(v).toLocaleString("lt-LT", { maximumFractionDigits: 2 }) + " Eur"; }
  function kiek(n, zod, l) { var d = n % 100, v = n % 10; return n + " " + (l === "en" ? zod[n === 1 ? 0 : 1] : v === 1 && d !== 11 ? zod[0] : v >= 2 && (d < 10 || d >= 20) ? zod[1] : zod[2]); }

  /* Paieškos eilutė -> kortelės įrašas (GP_KORTELE.panasiuForma dar kartą patikrina) */
  function irasas(x, sava) {
    return { id: x.id, nr: x.nr || "", pirkimoNr: x.pirkimoNr || "", pav: x.pav, verte: x.verte > 0 ? x.verte : null, abejotina: x.abejotina === true, sudaryta: x.sudaryta || "", galioja: x.galioja || "",
      sava: sava === true, pakeitimu: x.pakeitimu || 0, pirkejas: x.pirkejas && x.pirkejas.kodas ? { kodas: x.pirkejas.kodas, pav: x.pirkejas.pav } : null,
      tiekejai: (x.tiekejai || []).filter(function (t) { return t && t.kodas; }).map(function (t) { return { kodas: t.kodas, pav: t.pav }; }) };
  }
  function bePvm(x) { var V = global.GP_VIESOS_SUTARTYS, k = V && x.verte > 0 && !x.abejotina ? V.kainaIsViesos(x.verte) : null; return k ? k.verte : null; }
  function santrauka(laukas) {
    var s = (laukas && laukas.sutartys) || [], v = [], m = {}, t = [];
    s.forEach(function (x) {
      var b = bePvm(x);
      if (b > 0) v.push(b);
      (x.tiekejai || []).forEach(function (y) {
        if (!m[y.kodas]) { m[y.kodas] = { kodas: y.kodas, pav: y.pav, n: 0, didziausia: null }; t.push(m[y.kodas]); }
        m[y.kodas].n++; if (b > 0 && !(m[y.kodas].didziausia >= b)) m[y.kodas].didziausia = b;
      });
    });
    t.sort(function (a, b) { return b.n - a.n || (b.didziausia || 0) - (a.didziausia || 0) || a.pav.localeCompare(b.pav, "lt"); });
    return { n: s.length, suVerte: v.length, nuo: v.length ? Math.min.apply(null, v) : null, iki: v.length ? Math.max.apply(null, v) : null, tiekejai: t };
  }

  function stilius() {
    if (document.getElementById("gpps-stilius")) return;
    var e = document.createElement("style"); e.id = "gpps-stilius";
    e.textContent = [
      ".gpps{display:grid;gap:12px;grid-template-columns:minmax(0,1fr);font-family:var(--font-base,inherit);color:var(--color-graphite,#2E3641);font-size:14px}",
      ".gpps p,.gpps ul{margin:0}.gpps [hidden]{display:none}",
      ".gpps-eil{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center}",
      ".gpps-lauk{display:grid;gap:4px;font-size:13px;font-weight:600}",
      ".gpps-lauk input{font:inherit;font-size:14px;font-weight:400;width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid var(--color-graphite-50,#737483);border-radius:6px;background:#fff;color:inherit}",
      ".gpps-btn{font:inherit;font-size:13px;font-weight:700;border-radius:999px;padding:6px 12px;border:1px solid var(--color-graphite-30,#C7CDD3);background:var(--color-white,#fff);color:var(--color-graphite,#2E3641);cursor:pointer}",
      ".gpps-btn:hover{border-color:var(--color-graphite-50,#737483)}",
      ".gpps-btn:focus-visible,.gpps a:focus-visible,.gpps input:focus-visible{outline:2px solid var(--color-emerald-strong,#007554);outline-offset:2px}",
      ".gpps-maz{font-size:13px;color:#5B6470}.gpps-h{font-size:14px;font-weight:700}",
      ".gpps-dalis{display:grid;gap:8px;grid-template-columns:minmax(0,1fr)}.gpps-dalis:empty{display:none}",
      ".gpps-paz{padding:10px 12px;border-left:3px solid var(--color-emerald,#00A378);background:var(--color-graphite-5,#F6F7F8)}",
      ".gpps-sar{list-style:none;padding:0;display:grid;gap:8px;grid-template-columns:minmax(0,1fr)}",
      ".gpps-sar li{border-bottom:1px solid var(--color-graphite-15,#E1E2E4);padding-bottom:8px;display:flex;gap:10px;align-items:flex-start;min-width:0}",
      ".gpps-sar li:last-child{border-bottom:0;padding-bottom:0}",
      ".gpps-sar input{width:18px;height:18px;margin:2px 0 0;flex:none;accent-color:var(--color-emerald-strong,#007554)}",
      ".gpps-turinys{display:grid;gap:2px;min-width:0;flex:1;overflow-wrap:anywhere}.gpps-turinys label{font-weight:600;cursor:pointer}",
      ".gpps a{color:var(--color-emerald-strong,#007554)}"
    ].join("");
    document.head.appendChild(e);
  }
  function mygtukas(t, fn) { var b = el("button", "gpps-btn", t); b.type = "button"; b.addEventListener("click", fn); return b; }
  function imonesMazgas(y, saknis) {
    if (!/^\d{7,9}$/.test(y.kodas)) return document.createTextNode(y.pav);
    var a = el("a", null, y.pav); a.href = (saknis || "") + "PP-viesos-sutartys/index.html#imone=" + y.kodas; a.target = "_blank"; a.rel = "noopener";
    return a;
  }

  /* Sutarties aprašas: pavadinimas, faktai, tiekėjai ir (kitų pirkėjų) pirkėjas */
  function aprasas(x, t, l, saknis, pavMazgas) {
    var d = el("div", "gpps-turinys"), f = [], tk = x.tiekejai || [], e;
    d.appendChild(pavMazgas);
    if (x.sudaryta) f.push(fmt(t.sudaryta, { d: x.sudaryta }));
    if (x.sava && x.galioja) f.push(fmt(t.galioja, { d: x.galioja }));
    if (x.nr) f.push(fmt(t.nr, { n: x.nr }));
    f.push(x.verte > 0 ? fmt(t.verte, { v: eur(x.verte, l) }) + (x.abejotina ? " (" + t.abejotina + ")" : "") : t.beVertes);
    if (x.pakeitimu) f.push(fmt(t.pakeitimu, { n: x.pakeitimu }));
    d.appendChild(el("div", "gpps-maz", f.join(", ")));
    if (!x.sava) { e = el("div", "gpps-maz", x.pirkejas ? fmt(t.pirk, { p: x.pirkejas.pav }) : t.pirkNera); d.appendChild(e); }
    e = el("div", "gpps-maz");
    if (!tk.length) e.textContent = t.tiekNera;
    else {
      e.appendChild(document.createTextNode((tk.length > 1 ? t.tiekN : t.tiek).replace("{t}", "")));
      tk.slice(0, 5).forEach(function (y, i) { if (i) e.appendChild(document.createTextNode(", ")); e.appendChild(imonesMazgas(y, saknis)); });
      if (tk.length > 5) e.appendChild(document.createTextNode(", " + fmt(t.dar, { n: tk.length - 5 })));
    }
    d.appendChild(e);
    return d;
  }

  function mount(vieta, o) {
    vieta = typeof vieta === "string" ? document.querySelector(vieta) : vieta;
    if (!vieta) return null;
    o = o || {}; stilius();
    var K = function () { return global.GP_KORTELE; }, pradinis = null, paz = [], rasta = null, visi = {}, eile = 0, zmogaus = false;
    var box = el("div", "gpps"), pazD = el("div", "gpps-dalis gpps-paz"), lab = el("label", "gpps-lauk"), labT = el("span"), inp = el("input"), uz = el("p", "gpps-maz"), btn = el("button", "gpps-btn"), eil = el("div", "gpps-eil"),
      siun = el("p", "gpps-maz"), bus = el("div"), rez = el("div", "gpps-dalis"), id = "gpps-" + Math.random().toString(36).slice(2, 9);
    inp.type = "text"; inp.autocomplete = "off"; inp.maxLength = 300; inp.setAttribute("data-darbas-ne", ""); uz.id = id + "u"; siun.id = id + "s"; inp.setAttribute("aria-describedby", uz.id); btn.type = "button"; btn.setAttribute("aria-describedby", siun.id);
    pazD.tabIndex = -1; lab.appendChild(labT); lab.appendChild(inp); eil.appendChild(btn);
    [lab, uz, eil, siun, bus, rez, pazD].forEach(function (x) { box.appendChild(x); });
    vieta.textContent = ""; vieta.appendChild(box);

    function dabar() { return (o.gauk && o.gauk()) || {}; }
    function pasiulyk() { if (!zmogaus) inp.value = String(dabar().pavadinimas || "").replace(/\s+/g, " ").trim().slice(0, 300); }
    inp.addEventListener("input", function () { zmogaus = inp.value.trim() !== ""; });
    inp.addEventListener("focus", pasiulyk);
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); gauk(); } });   // kortelės formos neišsiunčia
    btn.addEventListener("click", function () { gauk(); });

    function yra(x) { return paz.some(function (y) { return y.id === x.id; }); }
    function zymek(x, sava, taip, t) {
      var riba = K() ? K().PANASIU_RIBA : 20;
      if (taip && !yra(x)) {
        if (paz.length >= riba) { if (global.GP_PRANESIMAS) global.GP_PRANESIMAS.rodyk(fmt(t.perDaug, { n: riba }), { tipas: "klaida" }); return false; }
        paz.push(irasas(x, sava));
      } else if (!taip) paz = paz.filter(function (y) { return y.id !== x.id; });
      pieskPaz(); if (o.keista) o.keista();
      return true;
    }
    function pieskPaz() {
      var l = kalbaIs(o), t = T[l];
      pazD.textContent = ""; pazD.hidden = !paz.length;
      if (!paz.length) return;
      pazD.appendChild(el("p", "gpps-h", fmt(t.pazymetos, { n: paz.length })));
      var ul = el("ul", "gpps-sar");
      paz.forEach(function (x) {
        var li = el("li"), b = mygtukas(t.salinti, function () {
          zymek(x, x.sava, false, t); pieskRez(); pazD.hidden ? inp.focus() : pazD.focus();
        });
        b.setAttribute("aria-label", t.salinti + ": " + x.pav);
        li.appendChild(aprasas(x, t, l, o.saknis, el("strong", null, x.pav))); li.appendChild(b); ul.appendChild(li);
      });
      pazD.appendChild(ul); pazD.appendChild(el("p", "gpps-maz", t.pazymetosUz));
    }
    function dalis(ka, antraste, nera, sar, viso, sava, t, l) {
      var d = el("div", "gpps-dalis"), stip = sar.filter(function (x) { return x.panasumas >= STIPRU; }), silp = !stip.length && sar.length;
      var r = visi[ka] ? sar : (silp ? sar : stip).slice(0, PRADZIOJE), h = el("h4", "gpps-h", antraste); h.style.margin = "0"; h.tabIndex = -1; h.setAttribute("data-gpps", ka);
      d.appendChild(h);
      if (!sar.length) { d.appendChild(el("p", "gpps-maz", nera)); return d; }
      if (silp) d.appendChild(el("p", "gpps-maz", t.silpnos));
      var ul = el("ul", "gpps-sar");
      r.forEach(function (x) {
        var li = el("li"), c = el("input"), lb = el("label", null, x.pav || "-"), y = irasas(x, sava); c.type = "checkbox"; c.id = id + "c" + x.id; c.checked = yra(x); c.setAttribute("data-darbas-ne", ""); lb.htmlFor = c.id;
        c.addEventListener("change", function () { if (!zymek(x, sava, c.checked, t)) c.checked = false; });
        li.appendChild(c); li.appendChild(aprasas(y, t, l, o.saknis, lb)); ul.appendChild(li);
      });
      d.appendChild(ul);
      if (sar.length > r.length || visi[ka]) {
        if (viso > sar.length && visi[ka]) d.appendChild(el("p", "gpps-maz", fmt(t.riba, { v: viso, n: sar.length })));
        var e = el("div", "gpps-eil"); e.appendChild(mygtukas(visi[ka] ? t.maziau : fmt(t.daugiau, { n: sar.length - r.length }), function () {
          visi[ka] = !visi[ka]; pieskRez(); var q = rez.querySelector('[data-gpps="' + ka + '"]'); if (q) q.focus();
        })); d.appendChild(e);
      }
      return d;
    }
    function pieskRez() {
      rez.textContent = "";
      if (!rasta) return;
      var l = kalbaIs(o), t = T[l], V = global.GP_VIESOS_SUTARTYS;
      rez.appendChild(el("p", "gpps-maz", t.nepazymeta + " " + t.vertes));
      if (rasta.org) rez.appendChild(dalis("s", fmt(t.savos, { o: rasta.org }), t.savosNera, rasta.savos, rasta.savuViso, true, t, l));
      else rez.appendChild(el("p", "gpps-maz", t.beOrg));
      rez.appendChild(dalis("k", fmt(t.kitos, { m: rasta.metai }), t.kitosNera, rasta.kitos, rasta.kituViso, false, t, l));
      rez.appendChild(el("p", "gpps-maz", (l === "lt" && V.kilmesTekstas(rasta.saltiniai)) || V.saltiniuTekstas(["vda"], l)));
    }
    async function gauk() {
      var V = global.GP_VIESOS_SUTARTYS, B = global.GP_BUSENA, l = kalbaIs(o), t = T[l], p = dabar(), mano = ++eile;
      if (!V || !B) return;
      pasiulyk();
      rasta = null; visi = {}; rez.textContent = "";
      var q = inp.value.replace(/\s+/g, " ").trim();
      if (q.length < 3) { B.rodyk(bus, { tipas: "klaida", tekstas: t.bePav }); inp.focus(); return; }
      var org = global.GP_ORG && p.vykdytojas ? global.GP_ORG.pagalId(p.vykdytojas) : null, m = new Date().getFullYear() - METAI;
      var r = await B.vykdyk(bus, { tipas: "eiga", tekstas: t.eiga, klaidosPriesdelis: t.nepavyko, kartoti: gauk, veiksmas: async function (signal) {
        var x = await V.panasios({ pavadinimas: q, pirkejas: org && org.jarKodas, cpv: V.cpvPradzia(String(p.bvpz || "").replace(/\s/g, "").split(/[,;]/)[0]), nuo: m + "-01-01" }, { signal: signal });
        if (!x.ok) throw new Error(V.klaida(x.rusis, l));
        return x;
      } });
      if (mano !== eile || !r.ok) return;
      B.slepk(bus);
      rasta = Object.assign({ org: org ? org.pavadinimas : "", metai: m }, r.reiksme);
      pieskRez();
    }
    function tekstai() {
      var l = kalbaIs(o), t = T[l], V = global.GP_VIESOS_SUTARTYS;
      labT.textContent = t.kur; inp.placeholder = t.kurPvz; uz.textContent = t.kurUz; btn.textContent = t.mygtukas; siun.textContent = V ? V.siunciama("panasios", l) : "";
    }
    function perpiesk() { tekstai(); pieskPaz(); pieskRez(); }
    perpiesk();
    if (typeof MutationObserver !== "undefined") new MutationObserver(perpiesk).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    return { vieta: box, rodyk: gauk, perpiesk: perpiesk,
      nustatyk: function (laukas) {
        eile++; pradinis = (K() && K().panasiuForma(laukas)) || null; paz = pradinis ? pradinis.sutartys.slice() : []; rasta = null; visi = {}; zmogaus = false; inp.value = "";
        if (global.GP_BUSENA) global.GP_BUSENA.slepk(bus);
        pasiulyk(); perpiesk();
      },
      reiksme: function () {
        if (JSON.stringify(paz) === JSON.stringify(pradinis ? pradinis.sutartys : [])) return pradinis;
        return paz.length ? { sudaryta: "", sutartys: paz.slice() } : null;   // laiką įrašo kortelės išsaugojimas
      } };
  }

  function iklotine(vieta, o) {
    vieta = typeof vieta === "string" ? document.querySelector(vieta) : vieta;
    if (!vieta) return null;
    o = o || {}; stilius();
    function perpiesk() {
      var l = kalbaIs(o), t = T[l], k = o.kortele && o.kortele(), K = global.GP_KORTELE, f = k && K ? K.panasiuForma(k.panasiosSutartys) : null;
      vieta.textContent = ""; vieta.hidden = !k;
      if (!k) return;
      var b = el("div", "gpps"), a = el("a", null, f ? t.iklKeisti : t.iklRasti); a.href = (o.saknis || "") + "pirkimu-korteles.html#kortele=" + encodeURIComponent(k.id); a.target = "_blank"; a.rel = "noopener";
      vieta.appendChild(b);
      b.appendChild(el("p", "gpps-h", t.ikl));
      if (!f) { var p = el("p", "gpps-maz", t.iklNera + " "); p.appendChild(a); b.appendChild(p); return; }
      var s = santrauka(f), ul = el("ul", "gpps-sar");
      if (o.irankis === "PP-qual" && s.suVerte) {
        b.appendChild(el("p", null, fmt(s.suVerte > 1 ? t.q : t.q1, { a: eur(s.nuo, l), b: eur(s.iki, l), n: kiek(s.suVerte, t.sut, l) })));
        b.appendChild(el("p", "gpps-maz", t.prielaida));
      }
      if (o.irankis === "PP-ts") {
        if (!s.tiekejai.length) b.appendChild(el("p", "gpps-maz", t.tsNera));
        s.tiekejai.forEach(function (y) {
          var li = el("li"), d = el("div", "gpps-turinys"), v = el("div"); v.appendChild(imonesMazgas(y, o.saknis)); d.appendChild(v);
          d.appendChild(el("div", "gpps-maz", kiek(y.n, t.sut, l) + (y.didziausia ? ", " + fmt(t.didz, { v: eur(y.didziausia, l) }) : ""))); li.appendChild(d); ul.appendChild(li);
        });
        if (s.tiekejai.length) b.appendChild(el("p", "gpps-maz", t.ts));
      } else f.sutartys.forEach(function (x) {
        var li = el("li"), w = o.veiksmas; li.appendChild(aprasas(x, t, l, o.saknis, el("strong", null, x.pav)));
        if (w && (!w.tinka || w.tinka(x))) { var m = mygtukas(w.tekstas(l), function () { w.fn(x); }); m.setAttribute("aria-label", w.tekstas(l) + ": " + x.pav); li.appendChild(m); }
        ul.appendChild(li);
      });
      if (ul.childNodes.length) b.appendChild(ul);
      if (o.irankis !== "PP-ts") b.appendChild(el("p", "gpps-maz", t.vertes));
      var e = el("div", "gpps-eil");
      if (o.irankis === "PP-ts" && s.tiekejai.length && global.GP_KOPIJA) e.appendChild(mygtukas(t.kopijuoti, function () {
        return global.GP_KOPIJA.kopijuok(s.tiekejai.map(function (y) { return y.pav + " (" + y.kodas + ")"; }).join("\n"), { sekme: t.nukopijuota });
      }));
      e.appendChild(a); b.appendChild(e);
    }
    perpiesk();
    global.addEventListener("storage", function (e) { if (!e.key || (global.GP_KORTELE && e.key === global.GP_KORTELE.RAKTAS)) perpiesk(); });   // pažymėta kitame skirtuke
    if (typeof MutationObserver !== "undefined") new MutationObserver(perpiesk).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    return { perpiesk: perpiesk };
  }

  global.GP_PANASIOS = { mount: mount, iklotine: iklotine, santrauka: santrauka, irasas: irasas, STIPRU: STIPRU, PRADZIOJE: PRADZIOJE, METAI: METAI };
})(typeof window !== "undefined" ? window : this);
