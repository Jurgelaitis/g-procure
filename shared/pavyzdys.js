/* ============================================================================
 * G-Procure  shared/pavyzdys.js   (window.GP_PAVYZDYS, nuo 2026-12-09)
 * ----------------------------------------------------------------------------
 * Mokomasis pavyzdys įrankyje - viena taisyklė visiems įrankiams: PAVYZDYS NIEKADA NETAMPA JŪSŲ DUOMENIMIS
 * (naudotojo prašymas 2026-12-09: bandomieji ir pavyzdiniai duomenys neturi klaidinti; svarbiausia - paprastumas ir aiškumas).
 *  1. Pavyzdys rodomas atskirai: jūsų duomenys nekeičiami ir nesumaišomi, baigus pavyzdį - grįžta (įrankis juos skaito iš saugyklos).
 *  2. Kol rodomas pavyzdys - ekrano apačioje visada matoma juosta „Pavyzdys“ su „Baigti pavyzdį“; skirtuko pavadinimas - „Pavyzdys · “.
 *  3. Pavyzdys neišsaugomas (įrankis, kol aktyvus(), nerašo į saugyklą); perkrovus puslapį - jūsų duomenys.
 *  4. Iš pavyzdžio niekas nepatenka į pirkimo kortelę (shared/pirkimo-kortele.js įrašymo funkcijos atsisako); atsisiunčiamuose
 *     dokumentuose - žyma zyma().
 *
 *   GP_PAVYZDYS.pradek({ onBaigti: fn })   // juosta; onBaigti - įrankis grąžina savo duomenis
 *   GP_PAVYZDYS.baik()                     // juosta nuimama, kviečiamas onBaigti
 *   GP_PAVYZDYS.aktyvus()                  // ar rodomas pavyzdys
 *   GP_PAVYZDYS.zyma()                     // „MOKOMASIS PAVYZDYS - duomenys išgalvoti.“ (puslapio kalba) - dokumentams
 *   GP_PAVYZDYS.negalima()                 // tekstas, kai veiksmas pavyzdyje neleidžiamas (kortelė, kopija, valymas)
 *   GP_PAVYZDYS.pranesk()                  // tas tekstas žmogui: shared/pranesimas.js, o be jo - pačioje juostoje (role="status")
 * Kalba - kaip puslapio <html lang> (stebima).
 * ==========================================================================*/
(function (global) {
  "use strict";
  if (global.GP_PAVYZDYS) return;
  var doc = global.document;

  var T = {
    lt: { zyma: "Pavyzdys", tekstas: "Duomenys išgalvoti: neišsaugomi ir į pirkimo kortelę nepatenka. Jūsų duomenys nepakeisti.",
          baigti: "Baigti pavyzdį", dokumentui: "MOKOMASIS PAVYZDYS - duomenys išgalvoti.", pavadinimas: "Pavyzdys · ",
          negalima: "Pavyzdyje šis veiksmas neatliekamas. Paspauskite „Baigti pavyzdį“ ir dirbkite su savo duomenimis." },
    en: { zyma: "Example", tekstas: "The data are invented: not saved and not added to the procurement card. Your data are unchanged.",
          baigti: "End example", dokumentui: "TRAINING EXAMPLE - the data are invented.", pavadinimas: "Example · ",
          negalima: "This action is not done in the example. Press “End example” and work with your own data." }
  };
  function kalba() {
    var l = ((doc && doc.documentElement && doc.documentElement.getAttribute("lang")) || "lt").slice(0, 2).toLowerCase();
    return l === "en" ? "en" : "lt";
  }
  /* Kompaktiška (2026-12-09 telefone 320 px su pranešimu juosta buvo 259 px - beveik pusė ekrano): tekstas ir žyma - viena pastraipa, pranešimas
     rodomas VIETOJ teksto (ne po juo); tuščias pranešimas lieka prieinamumo medyje (role="status" turi būti prieš įrašant tekstą) */
  var STILIUS = ".gp-pavyzdys{position:fixed;left:0;right:0;bottom:0;z-index:2147482000;box-sizing:border-box;display:flex;flex-wrap:wrap;align-items:center;" +
    "gap:8px 16px;padding:8px 16px;background:#FFF4D6;color:#3D2B00;border-top:3px solid #8A5A00;font-size:14px;line-height:1.4;overflow-wrap:anywhere;" +
    "box-shadow:0 -2px 8px rgba(0,0,0,.12)}.gp-pavyzdys *{box-sizing:border-box}.gp-pavyzdys__zyma{font-weight:700;color:inherit}" +
    ".gp-pavyzdys__tekstas,.gp-pavyzdys__pranesimas{flex:1 1 220px;min-width:0;margin:0;font-size:14px;color:inherit}.gp-pavyzdys__pranesimas{font-weight:600}" +
    ".gp-pavyzdys__pranesimas:empty{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}" +
    ".gp-pavyzdys--pranesimas .gp-pavyzdys__tekstas{display:none}" +
    ".gp-pavyzdys button{font:inherit;font-weight:600;font-size:14px;padding:6px 12px;min-height:36px;border:1px solid #3D2B00;border-radius:6px;background:#fff;color:#3D2B00;cursor:pointer}" +
    ".gp-pavyzdys button:focus-visible{outline:2px solid #1A1A1A;outline-offset:2px}" +
    "body.gp-pavyzdys-rodomas{padding-bottom:var(--gp-pavyzdys-aukstis,96px)}" +
    "@media print{.gp-pavyzdys{position:static;box-shadow:none;border:2px solid #8A5A00}.gp-pavyzdys button{display:none}body.gp-pavyzdys-rodomas{padding-bottom:0}}";

  var aktyvus = false, onBaigti = null, el = null, stebetojas = null;

  function pavadinimas() {
    var p = T[kalba()].pavadinimas, t = doc.title || "";
    [T.lt.pavadinimas, T.en.pavadinimas].forEach(function (x) { if (t.indexOf(x) === 0) t = t.slice(x.length); });
    if (aktyvus && doc.title !== p + t) doc.title = p + t;
    if (!aktyvus && doc.title !== t) doc.title = t;
  }
  function piesk() {
    if (!doc || !doc.body) return;
    if (!doc.getElementById("gp-pavyzdys-stilius")) {
      var st = doc.createElement("style"); st.id = "gp-pavyzdys-stilius"; st.textContent = STILIUS;
      (doc.head || doc.documentElement).appendChild(st);
    }
    var t = T[kalba()];
    if (!el) {
      el = doc.createElement("div"); el.id = "gp-pavyzdys"; el.className = "gp-pavyzdys"; el.setAttribute("role", "region");
      doc.body.appendChild(el);
    }
    el.setAttribute("aria-label", t.zyma); el.setAttribute("lang", kalba());
    el.innerHTML = "";
    el.classList.remove("gp-pavyzdys--pranesimas");
    var tx = doc.createElement("span"); tx.className = "gp-pavyzdys__tekstas";
    var z = doc.createElement("strong"); z.className = "gp-pavyzdys__zyma"; z.textContent = t.zyma + ".";
    tx.appendChild(z); tx.appendChild(doc.createTextNode(" " + t.tekstas));
    var pr = doc.createElement("span"); pr.className = "gp-pavyzdys__pranesimas"; pr.setAttribute("role", "status");
    var b = doc.createElement("button"); b.type = "button"; b.textContent = t.baigti;
    b.addEventListener("click", function () { baik(); });
    el.appendChild(tx); el.appendChild(pr); el.appendChild(b);
    doc.body.classList.add("gp-pavyzdys-rodomas");
    aukstis();
  }
  // turinio apačioje - tiek vietos, kiek juosta aukšta (keičiasi pasukus telefoną ar parodžius pranešimą)
  function aukstis() {
    if (!el || !doc.body) return;
    try { doc.body.style.setProperty("--gp-pavyzdys-aukstis", Math.ceil(el.getBoundingClientRect().height + 8) + "px"); } catch (e) {}
  }

  function pradek(o) {
    o = o || {};
    onBaigti = typeof o.onBaigti === "function" ? o.onBaigti : null;
    aktyvus = true;
    piesk(); pavadinimas();
    if (!stebetojas && global.MutationObserver && doc) {
      stebetojas = [new global.MutationObserver(function () { if (aktyvus) piesk(); pavadinimas(); })];
      stebetojas[0].observe(doc.documentElement, { attributes: true, attributeFilter: ["lang"] });
      var ti = doc.querySelector("title");
      if (ti) { stebetojas.push(new global.MutationObserver(pavadinimas)); stebetojas[1].observe(ti, { childList: true, characterData: true, subtree: true }); }
      if (global.addEventListener) global.addEventListener("resize", function () { if (aktyvus) aukstis(); });
    }
    return true;
  }
  function baik() {
    if (!aktyvus) return false;
    aktyvus = false;
    if (el && el.parentNode) el.parentNode.removeChild(el);
    el = null;
    if (doc && doc.body) { doc.body.classList.remove("gp-pavyzdys-rodomas"); doc.body.style.removeProperty("--gp-pavyzdys-aukstis"); }
    pavadinimas();
    var f = onBaigti; onBaigti = null;
    if (f) f();
    // mygtukas dingo - fokusas į turinį (shared/prieinamumas.js), ne į puslapio pradžią
    if (global.GP_PRIEINAMUMAS && global.GP_PRIEINAMUMAS.jeiDingo) global.GP_PRIEINAMUMAS.jeiDingo();
    return true;
  }

  var praneskT = null;
  function pranesk() {
    var t = T[kalba()].negalima;
    if (global.GP_PRANESIMAS) { global.GP_PRANESIMAS.rodyk(t, { tipas: "info" }); return; }
    var x = el && el.querySelector(".gp-pavyzdys__pranesimas");
    if (!x) return;
    x.textContent = t; el.classList.add("gp-pavyzdys--pranesimas");      // vietoj paaiškinimo, po 8 s - vėl paaiškinimas
    var j = el;
    aukstis();
    global.clearTimeout(praneskT);
    praneskT = global.setTimeout(function () {
      if (!x.parentNode || el !== j) return;
      x.textContent = ""; j.classList.remove("gp-pavyzdys--pranesimas"); aukstis();
    }, 8000);
  }

  global.GP_PAVYZDYS = {
    pradek: pradek, baik: baik,
    aktyvus: function () { return aktyvus; },
    zyma: function () { return T[kalba()].dokumentui; },
    negalima: function () { return T[kalba()].negalima; },
    pranesk: pranesk
  };
})(typeof window !== "undefined" ? window : this);
