/* ============================================================================
 * G-Procure  shared/bandymu-aplinka.js   (window.GP_APLINKA, nuo 2026-12-09)
 * ----------------------------------------------------------------------------
 * Bandymų aplinka - kad bandomieji duomenys niekada nesusimaišytų su tikrais ir niekada nebūtų palaikyti tikrais
 * (naudotojo prašymas 2026-12-09: „kad vartotojai nebūtų klaidinami, o visi sprendimai jiems būtų aiškūs“).
 *
 * MODELIS - trys atskiros vietos:
 *  1. Svetainė (g-procure.com) - tik naudotojo duomenys. Bandomojo režimo NĖRA ir jo įjungti negalima: šis failas ten
 *     nieko nedaro, o testų parametras ?saugykla=testine svetainėje nepaisomas (saugumo auditas G-10, 2026-11-23).
 *  2. Bandymų aplinka - tas pats vietinis serveris adresu http://bandymai.localhost:<prievadas>/ (tik kūrėjo kompiuteryje).
 *     Naršyklė kiekvieno adreso duomenis laiko atskirai, todėl ČIA VISKAS bandomieji duomenys: kortelės, juodraščiai,
 *     planai, lapai, nustatymai - be išimčių ir be atskiro kodo įrankiuose; tikri duomenys (kitas adresas) nepasiekiami.
 *     Kiekviename puslapyje (viršutiniame lange) visada matoma juosta „Bandymų aplinka“ su mygtuku „Išvalyti bandomuosius
 *     duomenis“ (du žingsniai), o skirtuko pavadinimas prasideda „Bandymai · “.
 *  3. Automatiniai testai - švari naršyklė kiekvienam paleidimui, rėmeliai su ?saugykla=testine (tik atmintyje); žmogus jų nemato.
 *
 * Atsarginė kopija, padaryta bandymų aplinkoje, kitur neatkuriama (shared/backup.js patikrinti - priežastis „bandymai“).
 *
 *   GP_APLINKA.VARDAS                // "bandymai.localhost"
 *   GP_APLINKA.bandymai(hostname?)   // ar tai bandymų aplinka (be argumento - šis puslapis)
 *   GP_APLINKA.isvalyk()             // ištrina šios aplinkos naršyklės duomenis - TIK bandymų aplinkoje (kitur - false)
 *   GP_APLINKA.juosta(doc?)          // juostos piešimas (testams; puslapyje kviečiama pati)
 * ==========================================================================*/
(function (global) {
  "use strict";
  if (global.GP_APLINKA) return;

  var VARDAS = "bandymai.localhost";
  var PRIESDELIS = { lt: "Bandymai · ", en: "Test · " };
  var T = {
    lt: { zyma: "Bandymų aplinka", tekstas: "Čia visi duomenys bandomieji ir laikomi atskirai nuo tikrų - tikri duomenys neliečiami.",
          isvalyti: "Išvalyti bandomuosius duomenis",
          klausimas: "Bus ištrinta viskas, kas įrašyta šioje bandymų aplinkoje: kortelės, juodraščiai, planai, lapai ir nustatymai. Tikri duomenys neliečiami.",
          taip: "Taip, išvalyti", ne: "Atšaukti", isvalyta: "Bandomieji duomenys išvalyti." },
    en: { zyma: "Test environment", tekstas: "All data here are test data, kept separately from real data - real data are not affected.",
          isvalyti: "Clear test data",
          klausimas: "Everything saved in this test environment will be deleted: cards, drafts, plans, sheets and settings. Real data are not affected.",
          taip: "Yes, clear", ne: "Cancel", isvalyta: "Test data cleared." }
  };

  function bandymai(h) {
    if (h === undefined) { try { h = global.location.hostname; } catch (e) { return false; } }
    return String(h || "").toLowerCase() === VARDAS;
  }
  function virsutinis() { try { return global.top === global; } catch (e) { return false; } }
  function kalba(doc) {
    var l = ((doc && doc.documentElement && doc.documentElement.getAttribute("lang")) || "lt").slice(0, 2).toLowerCase();
    return l === "en" ? "en" : "lt";
  }

  /* Ištrina VISUS šios aplinkos naršyklės duomenis (localStorage, sessionStorage). Saugiklis: tik bandymų aplinkoje -
     kitur (svetainėje, kitu vietiniu adresu) nieko netrina ir grąžina false. */
  function isvalyk() {
    if (!bandymai()) return false;
    try { global.localStorage.clear(); } catch (e) { return false; }
    try { global.sessionStorage.clear(); global.sessionStorage.setItem("gp.bandymai.isvalyta", "1"); } catch (e) {}
    return true;
  }

  var STILIUS = ".gp-bandymai{box-sizing:border-box;display:flex;flex-wrap:wrap;align-items:center;gap:8px 16px;margin:0;padding:8px 16px;" +
    "background:#FFF4D6;color:#3D2B00;border-bottom:2px solid #8A5A00;font-size:14px;line-height:1.4;max-width:100%;overflow-wrap:anywhere}" +
    ".gp-bandymai *{box-sizing:border-box}.gp-bandymai__zyma{font-weight:700}.gp-bandymai__tekstas{flex:1 1 240px;min-width:0}" +
    ".gp-bandymai__mygtukai{display:flex;flex-wrap:wrap;gap:8px}" +
    ".gp-bandymai button{font:inherit;font-weight:600;font-size:14px;padding:6px 12px;min-height:36px;border:1px solid #3D2B00;border-radius:6px;background:#fff;color:#3D2B00;cursor:pointer}" +
    ".gp-bandymai button:focus-visible{outline:2px solid #1A1A1A;outline-offset:2px}" +
    ".gp-bandymai__klausimas{flex:1 1 100%;margin:0;font-weight:600}";

  function juosta(doc) {
    doc = doc || global.document;
    if (!doc || !doc.body) return null;
    var buvusi = doc.getElementById("gp-bandymai");
    if (buvusi) buvusi.parentNode.removeChild(buvusi);
    if (!doc.getElementById("gp-bandymai-stilius")) {
      var st = doc.createElement("style"); st.id = "gp-bandymai-stilius"; st.textContent = STILIUS;
      (doc.head || doc.documentElement).appendChild(st);
    }
    var l = kalba(doc), t = T[l];
    var el = doc.createElement("div");
    el.id = "gp-bandymai"; el.className = "gp-bandymai";
    el.setAttribute("role", "region"); el.setAttribute("aria-label", t.zyma); el.setAttribute("lang", l);
    function piesk(klausti, pranesimas) {
      el.innerHTML = "";
      var z = doc.createElement("strong"); z.className = "gp-bandymai__zyma"; z.textContent = t.zyma;
      var tx = doc.createElement("span"); tx.className = "gp-bandymai__tekstas"; tx.textContent = pranesimas || t.tekstas;
      var m = doc.createElement("div"); m.className = "gp-bandymai__mygtukai";
      el.appendChild(z); el.appendChild(tx);
      if (klausti) {
        var q = doc.createElement("p"); q.className = "gp-bandymai__klausimas"; q.id = "gp-bandymai-klausimas"; q.textContent = t.klausimas;
        var taip = doc.createElement("button"); taip.type = "button"; taip.textContent = t.taip; taip.setAttribute("aria-describedby", q.id);
        var ne = doc.createElement("button"); ne.type = "button"; ne.textContent = t.ne;
        taip.addEventListener("click", function () { if (isvalyk()) global.location.reload(); });
        ne.addEventListener("click", function () { piesk(false); var b = el.querySelector("button"); if (b) b.focus(); });
        m.appendChild(taip); m.appendChild(ne); el.appendChild(q); el.appendChild(m);
      } else {
        var b = doc.createElement("button"); b.type = "button"; b.textContent = t.isvalyti;
        b.addEventListener("click", function () { piesk(true); var y = el.querySelector("button"); if (y) y.focus(); });
        m.appendChild(b); el.appendChild(m);
      }
    }
    var pr = null;
    try { if (global.sessionStorage.getItem("gp.bandymai.isvalyta")) { pr = t.isvalyta + " " + t.tekstas; global.sessionStorage.removeItem("gp.bandymai.isvalyta"); } } catch (e) {}
    doc.body.insertBefore(el, doc.body.firstChild);
    piesk(false, pr);
    return el;
  }

  /* Skirtuko pavadinimas - su „Bandymai · “ (ir kai įrankis pavadinimą pakeičia, pvz., perjungus kalbą). Su mokomuoju pavyzdžiu
     (shared/pavyzdys.js) - viena tvarka „Bandymai · Pavyzdys · ...“: abu failai nuima visus priešdėlius ir sudeda tą patį pavadinimą.
     Iki 2026-12-09 kiekvienas savo priešdėlį dėjo pirmą - pavadinimas augo be galo ir puslapis užstrigdavo (rado naujo naudotojo patikra). */
  var PRIESDELIAI = [PRIESDELIS.lt, PRIESDELIS.en];
  function be(t, visi) {
    var buvo;
    do { buvo = t; visi.forEach(function (x) { if (t.indexOf(x) === 0) t = t.slice(x.length); }); } while (t !== buvo);
    return t;
  }
  function priesdelis(doc) { return bandymai() && virsutinis() ? PRIESDELIS[kalba(doc || global.document)] : ""; }
  function pavadinimas(doc) {
    var pav = global.GP_PAVYZDYS;
    var dabar = be(doc.title || "", PRIESDELIAI.concat((pav && pav.PRIESDELIAI) || []));
    var norimas = PRIESDELIS[kalba(doc)] + (pav && pav.priesdelis ? pav.priesdelis() : "") + dabar;
    if (doc.title !== norimas) doc.title = norimas;
  }

  function paleisk() {
    var doc = global.document;
    juosta(doc); pavadinimas(doc);
    if (!global.MutationObserver) return;
    // kalba perjungta - juosta ir pavadinimas ta kalba; įrankis pakeitė pavadinimą - priešdėlis grąžinamas
    new global.MutationObserver(function () { var el = doc.getElementById("gp-bandymai"); if (!el || el.getAttribute("lang") !== kalba(doc)) juosta(doc); pavadinimas(doc); })
      .observe(doc.documentElement, { attributes: true, attributeFilter: ["lang"] });
    var ti = doc.querySelector("title");
    if (ti) new global.MutationObserver(function () { pavadinimas(doc); }).observe(ti, { childList: true, characterData: true, subtree: true });
  }

  global.GP_APLINKA = { VARDAS: VARDAS, bandymai: bandymai, isvalyk: isvalyk, juosta: juosta, PRIESDELIAI: PRIESDELIAI, priesdelis: priesdelis };

  if (bandymai() && virsutinis() && global.document) {
    if (global.document.readyState === "loading") global.document.addEventListener("DOMContentLoaded", paleisk, { once: true });
    else paleisk();
  }
})(typeof window !== "undefined" ? window : this);
