/* Pasiūlymai ir pastebėjimai apie G-Procure (GP_PASIULYMAI). 2026-11-28 - laiško ruošinys (mailto); nuo 2026-11-29 (naudotojo užduotis:
   siuntimas vienu paspaudimu, be el. pašto programos ir be nuosavo serverio) pasiūlymas siunčiamas tiesiai iš puslapio per formų paslaugą
   Web3Forms (POST https://api.web3forms.com/submit, viešas prieigos raktas RAKTAS - ne paslaptis: laiškai siunčiami tik adresu, kuriam jis
   sukurtas). Siunčiama tik paspaudus „Siųsti idėją“: tema, įrankis ar puslapis, tekstas, sąsajos kalba ir el. paštas atsakymui (jei nurodytas).
   Nepavykus - priežastis, tekstas lieka formoje, atsarginis adresas su „Kopijuoti adresą“ ir „Atverti el. laišką“ (mailto ruošinys - laiskas()).
   Apsauga nuo brukalų - nematomas laukas (name="botcheck"): užpildžius nieko nesiunčiama, rodoma padėka. Įrankių sąrašas - shared/di-funkcijos.js
   (IRANKIAI pagal informacinės skilties moduleId); ?irankis=<moduleId>, ?tema=pastebejimas|patobulinimas|ideja|bendradarbiavimas - iš anksto
   pažymi. Kalba - pagal <html lang>. Duomenų tvarkymas - privatumas.html („Pasiūlymai ir pastebėjimai“). */
(function (global) {
  "use strict";
  var doc = global.document;
  var ADRESAS = "arunas.jurgelaitis@litgrid.eu";
  var API = global.GP_ADRESAI.pasiulymai + "/submit";
  var RAKTAS = "9c3fc570-eb27-4d45-a20d-0e1be1254048";   // Web3Forms forma „G-Procure pasiūlymai“ (2026-11-29): gavėjas - arunas.jurgelaitis@litgrid.eu,
                             // pateikimai Web3Forms ištrinami po 30 d.; tuščias raktas - siuntimas neįjungtas (klaida su atsarginiu keliu)
  var LAIKAS = 20000;        // ms - ilgiau nelaukiama, rodoma klaida
  var MAX_MAILTO = 1800;     // ilgesnį mailto dalis el. pašto programų (pvz., Outlook) nukerpa - tada tekstas kopijuojamas
  var PASTAS_RE = /^[^\s@<>()[\]",;:]+@[^\s@<>()[\]",;:]+\.[^\s@<>()[\]",;:.]{2,}$/;

  var TEMOS = [
    { id: "pastebejimas", lt: "Pastebėjimas ar klaida", en: "Issue or error" },
    { id: "patobulinimas", lt: "Patobulinimas", en: "Improvement" },
    { id: "ideja", lt: "Nauja idėja", en: "New idea" },
    { id: "bendradarbiavimas", lt: "Bendradarbiavimas", en: "Collaboration" }
  ];
  var BENDRI = [
    { id: "bendrai", lt: "Bendrai apie G-Procure", en: "G-Procure in general" },
    { id: "vizija", lt: "G-Procure vizija", en: "The G-Procure vision" }
  ];
  /* Įrankių sąraše rodomi pavadinimai, kai di-funkcijos.js pavadinimas skirtas kitam kontekstui */
  var PERVARDYTI = { "pp-teise": { lt: "Pirkimų teisės stebėsena", en: "Procurement law monitoring" } };
  var PASLEPTI = { "pp-esg": true };   // nebevystomas (2026-11-28) - rodomas tik atėjus iš jo

  var T = {
    lt: { pagal: "pasiūlymas", sveiki: "Sveiki,", tusc: "[Įrašykite savo pastebėjimą ar idėją]", tema: "Tema", nenurodyta: "nenurodyta",
          irankis: "Įrankis ar puslapis", paruosta: "Laiškas parengtas g-procure.com puslapyje „Kontaktai“.",
          atverta: "Laiškas turėjo atsiverti jūsų el. pašto programoje. Neatsivėrė? Parašykite adresu " + ADRESAS + ".",
          ilgas: "Tekstas ilgas, todėl jis nukopijuotas: atsivėrusiame laiške įklijuokite jį (Ctrl / ⌘ V).",
          ilgasNe: "Tekstas ilgas, o nukopijuoti nepavyko - pažymėkite jį lauke ir nukopijuokite patys.",
          ilgasKunas: "[Laiško tekstas nukopijuotas - įklijuokite jį čia]",
          siunciama: "Siunčiama...",
          tuscias: "Įrašykite pastebėjimą ar idėją.",
          pastasBlogas: "Patikrinkite el. pašto adresą (pvz., vardas.pavarde@imone.lt) arba palikite lauką tuščią.",
          aciuPastas: "Atsakymas, jei jo reikės, bus siunčiamas adresu ",
          adresasNukopijuotas: "Adresas nukopijuotas: " + ADRESAS + ".",
          adresasNe: "Nukopijuoti nepavyko - pažymėkite adresą ir nukopijuokite patys.",
          klaidos: {
            rysys: "Nepavyko prisijungti prie siuntimo paslaugos - patikrinkite interneto ryšį.",
            laikas: "Siuntimo paslauga neatsakė per " + (LAIKAS / 1000) + " s.",
            uzimta: "Per trumpą laiką išsiųsta per daug pranešimų - bandykite po kelių minučių.",
            paslauga: "Siuntimo paslauga laikinai nepasiekiama.",
            atmesta: "Siuntimo paslauga pranešimo nepriėmė.",
            neijungta: "Tiesioginis siuntimas šiame puslapyje dar neįjungtas."
          } },
    en: { pagal: "suggestion", sveiki: "Hello,", tusc: "[Write your observation or idea]", tema: "Topic", nenurodyta: "not specified",
          irankis: "Tool or page", paruosta: "Prepared on the g-procure.com Contact page.",
          atverta: "The message should have opened in your email app. It did not? Write to " + ADRESAS + ".",
          ilgas: "The text is long, so it has been copied: paste it into the message that opened (Ctrl / ⌘ V).",
          ilgasNe: "The text is long and could not be copied - select it in the field and copy it yourself.",
          ilgasKunas: "[The message text has been copied - paste it here]",
          siunciama: "Sending...",
          tuscias: "Write your observation or idea.",
          pastasBlogas: "Check the email address (e.g. name.surname@company.com) or leave the field empty.",
          aciuPastas: "A reply, if needed, will be sent to ",
          adresasNukopijuotas: "Address copied: " + ADRESAS + ".",
          adresasNe: "Copying failed - select the address and copy it yourself.",
          klaidos: {
            rysys: "Could not connect to the sending service - check your internet connection.",
            laikas: "The sending service did not respond within " + (LAIKAS / 1000) + " s.",
            uzimta: "Too many messages were sent in a short time - try again in a few minutes.",
            paslauga: "The sending service is temporarily unavailable.",
            atmesta: "The sending service did not accept the message.",
            neijungta: "Direct sending is not enabled on this page yet."
          } }
  };
  function kalba() { return (doc.documentElement.getAttribute("lang") || "lt").slice(0, 2) === "en" ? "en" : "lt"; }

  function irankiai() {
    var f = global.GP_DI_FUNKCIJOS, sar = BENDRI.slice();
    ((f && f.IRANKIAI) || []).forEach(function (x) {
      if (!x || !x.id) return;
      var p = PERVARDYTI[x.id] || x;
      sar.push({ id: x.id, lt: p.lt, en: p.en, paslept: !!PASLEPTI[x.id] });
    });
    return sar;
  }
  function rask(sar, id) { for (var i = 0; i < sar.length; i++) if (sar[i].id === id) return sar[i]; return null; }
  function valyk(s) { return String(s == null ? "" : s).replace(/\r\n?/g, "\n").trim(); }

  /* Laiško ruošinys (atsarginis kelias): { tema, irankis, tekstas, kalba } -> { adresas, tema (laiško tema), kunas, mailto, ilgas, trumpas } */
  function laiskas(o) {
    o = o || {};
    var k = o.kalba === "en" ? "en" : "lt", t = T[k];
    var tema = rask(TEMOS, o.tema), ir = rask(irankiai(), o.irankis);
    var irPav = ir && ir.id !== "bendrai" ? ir[k] : "";
    var subj = "G-Procure: " + (tema ? tema[k] : t.pagal) + (irPav ? " - " + irPav : "");
    var tekstas = valyk(o.tekstas);
    var kunas = [t.sveiki, "", tekstas || t.tusc, "", t.tema + ": " + (tema ? tema[k] : t.nenurodyta),
      t.irankis + ": " + (ir ? ir[k] : BENDRI[0][k]), "", "--", t.paruosta].join("\n");
    var mailto = "mailto:" + ADRESAS + "?subject=" + encodeURIComponent(subj) + "&body=" + encodeURIComponent(kunas.replace(/\n/g, "\r\n"));
    return { adresas: ADRESAS, tema: subj, kunas: kunas, mailto: mailto, ilgas: mailto.length > MAX_MAILTO,
      trumpas: "mailto:" + ADRESAS + "?subject=" + encodeURIComponent(subj) + "&body=" + encodeURIComponent(t.ilgasKunas) };
  }

  /* Web3Forms užklausos kūnas: { tema, irankis, tekstas, pastas, kalba, raktas } -> objektas JSON. Gavėjui (G-Procure kūrėjui) laukai ir tema -
     visada lietuviškai; el. paštas pridedamas tik nurodytas (Web3Forms jį naudoja kaip atsakymo adresą). Puslapio adresas ir kiti duomenys
     nesiunčiami. */
  function uzklausa(o) {
    o = o || {};
    var tema = rask(TEMOS, o.tema), ir = rask(irankiai(), o.irankis) || BENDRI[0];
    var u = {
      access_key: String(o.raktas || ""),
      subject: "G-Procure: " + (tema ? tema.lt : T.lt.pagal) + (ir.id !== "bendrai" ? " - " + ir.lt : ""),
      from_name: "G-Procure svetainė",
      "Tema": tema ? tema.lt : T.lt.nenurodyta,
      "Įrankis ar puslapis": ir.lt,
      "Sąsajos kalba": o.kalba === "en" ? "EN" : "LT",
      message: valyk(o.tekstas)
    };
    var p = valyk(o.pastas);
    if (p) u.email = p;
    return u;
  }

  /* Paslaugos atsakymas -> { ok } arba { ok: false, rusis }. Sėkmė - tik 2xx su success: true; kitaip tai klaida, ne „išsiųsta“. */
  function atsakymas(status, j) {
    if (status >= 200 && status < 300) {
      if (j && j.success === true) return { ok: true };
      return { ok: false, rusis: j && j.success === false ? "atmesta" : "paslauga" };
    }
    if (status === 429) return { ok: false, rusis: "uzimta" };
    if (status >= 500) return { ok: false, rusis: "paslauga" };
    return { ok: false, rusis: "atmesta" };
  }

  /* Naršyklės veiksmai - pakeičiami testuose */
  var NUST = {
    // laiškas - paspaudžiant nuorodą, ne keičiant location (2026-11-29): taip naršyklė neklausia „Palikti svetainę?“, o testų paleidiklis
    // tokį paspaudimą sulaiko ir neatveria kompiuterio el. pašto programos
    atverk: function (url) {
      var d = global.document, a = d.createElement("a");
      a.href = url; a.hidden = true; d.body.appendChild(a); a.click(); a.remove();
    },
    kopijuok: function (tekstas) {
      return global.GP_KOPIJA ? global.GP_KOPIJA.kopijuok(tekstas, { tylus: true }) : Promise.resolve(false);
    },
    fetch: function (u, o) { return global.fetch(u, o); },
    raktas: RAKTAS,
    laikas: LAIKAS
  };
  function nustatyk(o) { for (var k in o) if (Object.prototype.hasOwnProperty.call(NUST, k)) NUST[k] = o[k]; }

  function parametrai() {
    var q = {}, s = (global.location && global.location.search) || "";
    s.replace(/^\?/, "").split("&").forEach(function (p) {
      var i = p.indexOf("="); if (i < 1) return;
      try { q[decodeURIComponent(p.slice(0, i))] = decodeURIComponent(p.slice(i + 1).replace(/\+/g, " ")); } catch (e) { /* netinkamas parametras - praleidžiamas */ }
    });
    return q;
  }

  var B = null;   // prijungtos formos elementai
  var S = { vyksta: false, klaida: null, aciu: null };
  function $(id) { return B && B.forma ? B.forma.querySelector("#" + id) : null; }

  function pieskSarasa(pradinis) {
    if (!B) return;
    var k = kalba(), sar = irankiai(), dab = pradinis || B.irankis.value || "bendrai";
    while (B.irankis.firstChild) B.irankis.removeChild(B.irankis.firstChild);
    sar.forEach(function (x) {
      if (x.paslept && x.id !== dab) return;
      var op = doc.createElement("option");
      op.value = x.id; op.textContent = x[k];
      B.irankis.appendChild(op);
    });
    B.irankis.value = rask(sar, dab) ? dab : "bendrai";
    Array.prototype.forEach.call(B.forma.querySelectorAll("[data-" + k + "-placeholder]"), function (el) {
      el.setAttribute("placeholder", el.getAttribute("data-" + k + "-placeholder"));
    });
  }
  function busena(tekstas, rusis) {
    if (!B || !B.busena) return;
    B.busena.textContent = tekstas || "";
    B.busena.setAttribute("data-rusis", rusis || "");
  }
  function pasirodo(el) {
    if (!el) return;
    el.classList.remove("fb-pasirodo");
    void el.offsetWidth;   // animacija paleidžiama iš naujo
    el.classList.add("fb-pasirodo");
  }

  /* Klaida prie lauko: tekstas, aria-invalid ir aria-describedby; tuščias tekstas - nuimama */
  function laukoKlaida(el, kl, tekstas) {
    if (!el || !kl) return;
    var ids = (el.getAttribute("aria-describedby") || "").split(/\s+/).filter(function (x) { return x && x !== kl.id; });
    if (tekstas) { kl.textContent = tekstas; kl.hidden = false; el.setAttribute("aria-invalid", "true"); ids.unshift(kl.id); }
    else { kl.textContent = ""; kl.hidden = true; el.removeAttribute("aria-invalid"); }
    if (ids.length) el.setAttribute("aria-describedby", ids.join(" ")); else el.removeAttribute("aria-describedby");
  }
  function laukoKlaidosTekstai() {
    var t = T[kalba()];
    if (B.tekstasKl && !B.tekstasKl.hidden) B.tekstasKl.textContent = t.tuscias;
    if (B.pastasKl && !B.pastasKl.hidden) B.pastasKl.textContent = t.pastasBlogas;
  }

  function siunciama(on) {
    S.vyksta = on;
    if (B.siusti) { B.siusti.setAttribute("aria-disabled", on ? "true" : "false"); if (!on) B.siusti.removeAttribute("aria-disabled"); }
    if (B.siustiTxt) B.siustiTxt.hidden = on;
    if (B.siustiSiun) B.siustiSiun.hidden = !on;
    if (B.kartoti) { if (on) B.kartoti.setAttribute("aria-disabled", "true"); else B.kartoti.removeAttribute("aria-disabled"); }
    if (on) B.forma.setAttribute("aria-busy", "true"); else B.forma.removeAttribute("aria-busy");
    busena(on ? T[kalba()].siunciama : "", on ? "siunciama" : "");   // tik ekrano skaitytuvui - matomas užrašas mygtuke
  }
  function slepkKlaida() { S.klaida = null; if (B.klaida) B.klaida.hidden = true; }
  function rodykKlaida(rusis) {
    S.klaida = rusis;
    if (!B.klaida) return;
    B.klaidaPr.textContent = T[kalba()].klaidos[rusis] || T[kalba()].klaidos.paslauga;
    B.klaida.hidden = false;
    pasirodo(B.klaida);
  }
  function aciuTekstas() {
    if (!B.aciuPastas) return;
    var p = S.aciu && S.aciu.pastas;
    B.aciuPastas.textContent = p ? T[kalba()].aciuPastas + p + "." : "";
    B.aciuPastas.hidden = !p;
  }
  function rodykAciu(pastas) {
    S.aciu = { pastas: pastas || "" };
    slepkKlaida();
    busena("");
    aciuTekstas();
    if (B.turinys) B.turinys.hidden = true;
    if (B.aciu) {
      B.aciu.hidden = false;
      pasirodo(B.aciu);
      if (B.aciuH) B.aciuH.focus();
    }
  }
  function dar() {
    if (!B) return;
    S.aciu = null;
    B.tekstas.value = "";
    Array.prototype.forEach.call(B.forma.querySelectorAll('input[name="fbTema"]'), function (r) { r.checked = false; });
    if (B.medus) B.medus.value = "";
    if (B.aciu) B.aciu.hidden = true;
    if (B.turinys) { B.turinys.hidden = false; pasirodo(B.turinys); }
    B.tekstas.focus();
  }

  function tema() { var r = B.forma.querySelector('input[name="fbTema"]:checked'); return r ? r.value : ""; }

  /* Siuntimas: patikra -> (brukalas - nesiunčiama) -> Web3Forms -> padėka arba klaida su atsarginiu keliu */
  function siusk() {
    if (!B || S.vyksta) return Promise.resolve(null);
    var k = kalba(), t = T[k], tekstas = valyk(B.tekstas.value), pastas = B.pastas ? valyk(B.pastas.value) : "";
    slepkKlaida();
    laukoKlaida(B.tekstas, B.tekstasKl, "");
    laukoKlaida(B.pastas, B.pastasKl, "");
    var pirmas = null;
    if (!tekstas) { laukoKlaida(B.tekstas, B.tekstasKl, t.tuscias); pirmas = B.tekstas; }
    if (pastas && !PASTAS_RE.test(pastas)) { laukoKlaida(B.pastas, B.pastasKl, t.pastasBlogas); pirmas = pirmas || B.pastas; }
    if (pirmas) { busena(""); pirmas.focus(); return Promise.resolve({ ok: false, rusis: "laukai" }); }
    if (B.medus && B.medus.value) { rodykAciu(""); return Promise.resolve({ ok: true, brukalas: true }); }
    if (!NUST.raktas) { busena(""); rodykKlaida("neijungta"); return Promise.resolve({ ok: false, rusis: "neijungta" }); }
    var kunas = JSON.stringify(uzklausa({ tema: tema(), irankis: B.irankis.value, tekstas: tekstas, pastas: pastas, kalba: k, raktas: NUST.raktas }));
    siunciama(true);
    var ctrl = typeof global.AbortController === "function" ? new global.AbortController() : null, baigesi = false;
    var laikmatis = setTimeout(function () { baigesi = true; if (ctrl) ctrl.abort(); }, NUST.laikas);
    return Promise.resolve().then(function () {
      return NUST.fetch(API, { method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json" }, body: kunas,
        credentials: "omit", referrerPolicy: "strict-origin", signal: ctrl ? ctrl.signal : undefined });
    }).then(function (res) {
      return Promise.resolve().then(function () { return res.json(); }).then(null, function () { return null; }).then(function (j) {
        return baigesi && !j ? { ok: false, rusis: "laikas" } : atsakymas(res.status, j);
      });
    }, function () {
      return { ok: false, rusis: baigesi ? "laikas" : "rysys" };
    }).then(function (rez) {
      clearTimeout(laikmatis);
      siunciama(false);
      if (rez.ok) rodykAciu(pastas); else rodykKlaida(rez.rusis);
      return rez;
    });
  }

  /* Atsarginis kelias: laiškas el. pašto programoje (ilgas tekstas - nukopijuojamas) */
  function atverkLaiska() {
    var l = laiskas({ tema: tema(), irankis: B.irankis.value, tekstas: B.tekstas.value, kalba: kalba() }), t = T[kalba()];
    if (!l.ilgas) { NUST.atverk(l.mailto); busena(t.atverta, "info"); return Promise.resolve(l); }
    return Promise.resolve(NUST.kopijuok(l.kunas)).then(function (ok) {
      NUST.atverk(l.trumpas);
      busena(ok ? t.ilgas : t.ilgasNe, ok ? "info" : "klaida");
      return l;
    });
  }
  function kopijuokAdresa() {
    var t = T[kalba()];
    return Promise.resolve(NUST.kopijuok(ADRESAS)).then(function (ok) {
      busena(ok ? t.adresasNukopijuotas : t.adresasNe, ok ? "gerai" : "klaida");
      return ok;
    });
  }

  function mount(forma) {
    forma = typeof forma === "string" ? doc.getElementById(forma) : forma;
    if (!forma) return null;
    B = { forma: forma };
    B.irankis = $("fbIrankis"); B.tekstas = $("fbTekstas"); B.pastas = $("fbPastas"); B.medus = $("fbSvetaine");
    B.tekstasKl = $("fbTekstasKl"); B.pastasKl = $("fbPastasKl"); B.busena = $("fbBusena");
    B.turinys = $("fbTurinys"); B.aciu = $("fbAciu"); B.aciuH = $("fbAciuH"); B.aciuPastas = $("fbAciuPastas");
    B.siusti = $("fbSiusti"); B.siustiTxt = forma.querySelector("#fbSiusti .fb-btn__txt"); B.siustiSiun = forma.querySelector("#fbSiusti .fb-btn__siun");
    B.klaida = $("fbKlaida"); B.klaidaPr = $("fbKlaidaPr"); B.kartoti = $("fbKartoti");
    var q = parametrai();
    pieskSarasa(q.irankis && /^[a-z0-9-]{2,40}$/.test(q.irankis) ? q.irankis : "bendrai");
    if (q.tema && rask(TEMOS, q.tema)) {
      var r = forma.querySelector('input[name="fbTema"][value="' + q.tema + '"]');
      if (r) r.checked = true;
    }
    forma.addEventListener("submit", function (e) { e.preventDefault(); siusk(); });
    if (B.kartoti) B.kartoti.addEventListener("click", function () { siusk(); });
    var kop = $("fbKopAdresa"), ls = $("fbLaiskas"), d = $("fbDar");
    if (kop) kop.addEventListener("click", function () { kopijuokAdresa(); });
    if (ls) ls.addEventListener("click", function () { atverkLaiska(); });
    if (d) d.addEventListener("click", function () { dar(); });
    B.tekstas.addEventListener("input", function () { if (valyk(B.tekstas.value)) laukoKlaida(B.tekstas, B.tekstasKl, ""); });
    if (B.pastas) B.pastas.addEventListener("input", function () { if (!B.pastasKl.hidden) laukoKlaida(B.pastas, B.pastasKl, ""); });
    /* Kalba pasikeitė - įrankių pavadinimai, pavyzdžiai, klaidų ir padėkos tekstai perrašomi */
    if (global.MutationObserver) new MutationObserver(function () {
      pieskSarasa(); laukoKlaidosTekstai(); aciuTekstas();
      if (S.klaida) B.klaidaPr.textContent = T[kalba()].klaidos[S.klaida] || "";
      busena(S.vyksta ? T[kalba()].siunciama : "", S.vyksta ? "siunciama" : "");
    }).observe(doc.documentElement, { attributes: true, attributeFilter: ["lang"] });
    return B;
  }

  function init() { if (doc.getElementById("fbForma")) mount("fbForma"); }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", init); else init();

  global.GP_PASIULYMAI = { versija: "2.0", ADRESAS: ADRESAS, API: API, TEMOS: TEMOS, MAX_MAILTO: MAX_MAILTO, PASTAS_RE: PASTAS_RE,
    irankiai: irankiai, laiskas: laiskas, uzklausa: uzklausa, atsakymas: atsakymas, mount: mount, nustatyk: nustatyk,
    siusk: siusk, dar: dar, atverkLaiska: atverkLaiska, kopijuokAdresa: kopijuokAdresa, ijungta: function () { return !!NUST.raktas; } };
})(window);
