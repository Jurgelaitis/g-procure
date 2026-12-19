/* ==========================================================================
 * PP-sutartys/patikra-ui.js - parengto susitarimo projekto patikros sąsaja (GP_SUSITARIMO_PATIKRA_UI)
 *
 * 2026-11-29, naudotojo užduotis. Susitarimas ir jo priedai (Word, PDF, Excel) skaitomi šioje naršyklėje (shared/dokumentai.js), patikra -
 * taisyklėmis (patikra.js), be DI. Niekas neišsaugoma. Į G-Procure serverį siunčiama tik paspaudus „Palyginti su viešais CVP IS duomenimis“:
 * sutarties numeris ir pirkimo vykdytojo kodas (shared/viesos-sutartys.js). Paspaudus „Palyginti su Oficialiosios statistikos portalu“ (nuo 2026-11-30) - į portalą
 * siunčiamas tik indeksų duomenų rinkinio kodas ir laikotarpis (shared/osp-indeksai.js); ES suderintam vartotojų kainų indeksui - į Eurostat duomenų bazę
 * (rinkinio kodas, šalių grupės, bazės ir laikotarpis; „Palyginti su Eurostat duomenimis“, nuo 2026-11-30).
 * Veiksmai - per data-veiksmas (shared/ivykiai.js).
 * ========================================================================== */
;(function (global) {
  "use strict";
  var doc = global.document, P = global.GP_SUSITARIMO_PATIKRA, G = global.GP_PAKEITIMAI;
  if (!doc || !P || !G) return;
  function $(id) { return doc.getElementById(id); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function forma(n, v, k, d) { n = Math.abs(n) % 100; var l = n % 10; return n > 10 && n < 20 ? d : l === 1 ? v : l >= 2 && l <= 9 ? k : d; }

  var PRIIMAMI = ".docx,.pdf,.xlsx,.odt,.txt,.zip,.adoc,.asice,.bdoc,.edoc";
  var MAX_FAILU = 20;
  /* T.failai - įkelti failai (tik atmintyje), T.docs - perskaityti (GP_DOK), T.a - susitarimo faktai, T.r - radiniai */
  var T = { failai: [], docs: [], a: null, r: null, forma: "", formaKilme: "", viesa: null, viesaNr: "", viesaKlaida: "", viesaNerasta: false, irasyta: null, fetch: null, skaito: false, osp: null, ospKlaida: null, ospLaik: null };
  var LYGIAI = { klaida: "Klaida", tikrinti: "Patikrinkite", info: "Informacija" };
  var BUSENOS = { gerai: "Patikrinta, pastabų nėra", radinys: "Yra pastabų", nepatikrinta: "Nepatikrinta" };

  /* ---------- formos pasiūlymas: įrašyta sutartis šioje naršyklėje, kitaip - pagal Šalių pavadinimus ir pavadinimą ---------- */
  function irasyta(nr) {
    var UI = global.GP_PAKEITIMAI_UI, v = UI && UI.busena ? UI.busena().visos : [], n = G.norm(nr || "");
    if (!n) return null;
    for (var i = 0; i < v.length; i++) if (v[i].sutartis && G.norm(v[i].sutartis.nr || "") === n) return v[i];
    return null;
  }
  /* Perkančioji organizacija (VPĮ) arba nuoroda į specialiųjų sąlygų 5.3.3 punktą (VPT tipinės sąlygos) - VPT tipinių sąlygų forma; darbams jų nėra */
  function siulomaForma(a) {
    var f = siulomaFormaPagalTeksta(a), fp = a.formosPozymiai || {};
    if (rezimas() === "VPI" || (fp.ss533 && !fp.ss5312)) return f === "PREKES" ? "VPT_PREKES" : f === "PASLAUGOS" || f === "PPS" ? "VPT_PASLAUGOS" : "";
    return f;
  }
  function siulomaFormaPagalTeksta(a) {
    var t = G.norm(a.pavadinimas || ""), tk = G.norm(a.tiekejoTerminas || ""), fp = a.formosPozymiai || {};
    if (/(^| )(eksploatavim|trasu valym)/.test(t) || (fp.eksploatavimo && tk === "rangovas")) return "EKS";
    if (/(^| )projektavim\S* ir statyb/.test(t) || (/projektavim/.test(t) && tk === "rangovas") || (tk === "rangovas" && (fp.projStat || fp.bs83))) return "PSR";
    if (tk === "tiekejas" && (fp.ss5312 || fp.ss533)) return /(^| )paslaug/.test(t) ? "PASLAUGOS" : "PREKES";
    if (tk === "projektuotojas") return "PPS";
    if (tk === "rangovas") return /(^| )(rekonstr|statyb|rangos)/.test(t) ? "SR" : "";
    if (tk === "tiekejas") return /(^| )paslaug/.test(t) ? "PASLAUGOS" : /(^| )(prek|iranga|irangos|transformator|kabel)/.test(t) ? "PREKES" : "";
    return "";
  }
  /* Taikomas įstatymas: šioje naršyklėje įrašytos Sutarties arba pagal susitarime nurodytą pirkimo vykdytojo kodą (UAB „EPSO-G“ - VPĮ); nežinant - nustato patikra */
  function rezimas() {
    if (T.irasyta && T.irasyta.sutartis) return G.rezimas(T.irasyta);
    var o = organizacija();
    return o ? (o.rezimasTiketinas === "VPI" ? "VPI" : "PI") : null;
  }
  /* Pirkimo vykdytojas (GP_ORG): įrašytos Sutarties vykdytojas arba pagal kodą (įrašytos Sutarties ar susitarimo) */
  function organizacija() {
    var O = global.GP_ORG, s = T.irasyta && T.irasyta.sutartis;
    if (!O) return null;
    var o = s && s.vykdytojas && O.pagalId ? O.pagalId(s.vykdytojas) : null, k = (s && s.pirkejoKodas) || (T.a && T.a.pirkejoKodas);
    return o || (k ? O.ORGANIZACIJOS.filter(function (x) { return x.jarKodas === k; })[0] || null : null);
  }
  /* Iki kada vieši duomenys - jei šio pirkimo vykdytojo sutarčių sąrašas jau gautas paieškoje (pakeitimai-ui.js) */
  function viesaIki() {
    var UI = global.GP_PAKEITIMAI_UI, o = organizacija(), P0 = UI && UI.busena ? UI.busena().paieska : null;
    return o && P0 && P0.sar && P0.sar[o.id] ? P0.sar[o.id].iki || null : null;
  }
  function kontekstas() {
    var I = T.forma && G.IND[T.forma];
    /* Kaina iki pakeitimo - tik kai Sutartis įrašyta šioje naršyklėje ir šis susitarimas dar neįrašytas į jos pakeitimų sąrašą */
    var S0 = T.irasyta, nr = T.a && T.a.susitarimoNr, kainaIki = null;
    if (S0 && S0.sutartis && !(S0.ankstesni || []).some(function (x) { return nr != null && String(x.nr) === String(nr); })) { var dab = G.dabartine(S0); kainaIki = dab != null ? dab : null; }
    return { forma: T.forma || null, tarifas: G.pvmTarifas ? G.pvmTarifas() : null, kTikslumas: I ? I.kTikslumas : null, riba: I ? I.slenkstis : null, formule: I ? I.formule : null,
      grieztas: I ? !!I.grieztas : null, garantija: I ? !!I.garantija : undefined, kainaIki: kainaIki, viesa: T.viesa, docs: T.docs, rezimas: rezimas(), osp: T.osp, ospKlaida: T.ospKlaida,
      /* ketvirtas pilotas 2026-12-07: įrašytos Sutarties data, pirkimo vykdytojas, formos prašymo taisyklė, kodėl su viešais duomenimis nepalyginta */
      irasytaData: S0 && S0.sutartis ? S0.sutartis.data || "" : "", pirkejas: (organizacija() || {}).pavadinimas || (S0 && S0.sutartis ? S0.sutartis.pirkejoPav || "" : ""),
      prasymas: I && I.prasymas ? Object.assign({ dok: I.dok || "" }, I.prasymas) : null, viesaKlaida: T.viesaKlaida || "", viesaNerasta: !!T.viesaNerasta, viesaIki: viesaIki() };
  }
  function vertink() {
    T.a = P.analizuok(T.docs);
    if (T.a.pagrindinis >= 0 && !T.formaKilme) {
      var s = irasyta(T.a.sutartiesNr);
      T.irasyta = s;
      if (s && s.sutartis.forma) { T.forma = s.sutartis.forma; T.formaKilme = "irasyta"; }
    }
    T.r = P.tikrink(T.a, kontekstas());
  }

  /* ---------- HTML ---------- */
  function korteleHtml() {
    return '<section class="ps-tk-k" aria-labelledby="psTkKH"><span class="ps-tk-k-i" aria-hidden="true">' +
      '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h4"/><path d="M14 3v5h5"/><circle cx="16.5" cy="16.5" r="3.5"/><path d="m21 21-2-2"/></svg></span>' +
      '<div class="ps-tk-k-t"><h2 id="psTkKH">Jau turite parengtą susitarimą?</h2><p>Įkelkite susitarimo projektą ir jo priedus (aktą, žiniaraštį, tiekėjo raštą) - prieš pasirašant bus patikrintos sumos, koeficientai ir perskaičiuota kaina, pakeitimo pagrindas, ankstesni pakeitimai, priedai ir neužpildytos vietos. Failai niekur nesiunčiami.</p></div>' +
      '<button type="button" class="ps-btn ps-btn--pagr" data-veiksmas="psTkAtverk">Tikrinti susitarimą</button></section>';
  }
  function failuHtml() {
    if (!T.failai.length) return "";
    var pag = T.a && T.a.pagrindinis >= 0 ? T.docs[T.a.pagrindinis] : null;
    return '<ul class="ps-tk-f" aria-label="Įkelti failai">' + T.failai.map(function (f, i) {
      var d = T.docs.filter(function (x) { return x.name === f.name || x.name.indexOf(f.name + "/") === 0 || x.name.indexOf(f.name + " / ") === 0; });
      var be = d.length && d.every(function (x) { return x.parseStatus === "failed" || !(x.blocks || []).length; });
      var bus = T.skaito && !T.docs.length ? "skaitoma..." : !d.length ? "" : be ? ((d[0].warnings || [])[0] || "Tekstas neperskaitytas - patikrinkite, ar failas ne skenuotas.") : pag && d.indexOf(pag) >= 0 ? "susitarimas" : "priedas";
      return '<li class="ps-tk-fe"><span class="ps-tk-fv">' + esc(f.name) + '</span><span class="ps-zyme' + (be ? " ps-zyme--reng" : bus === "susitarimas" ? " ps-zyme--ok" : "") + '">' + esc(bus) + "</span>" +
        '<button type="button" class="ps-btn ps-btn--maz" data-veiksmas="psTkSalink" data-i="' + i + '" aria-label="Pašalinti ' + esc(f.name) + '">Pašalinti</button></li>';
    }).join("") + "</ul>";
  }
  function kontekstoHtml() {
    var a = T.a;
    if (!a || a.pagrindinis < 0) return "";
    var V = global.GP_VIESOS_SUTARTYS, siul = !T.forma ? siulomaForma(a) : "";
    var opt = '<option value="">Nepasirinkta</option>' + Object.keys(G.FORMOS).map(function (k) { return '<option value="' + k + '"' + (k === T.forma ? " selected" : "") + ">" + esc(G.FORMOS[k].pav) + "</option>"; }).join("");
    var h = '<section class="ps-tk-ctx" aria-labelledby="psTkCtxH"><h3 id="psTkCtxH">Sutartis</h3>' +
      '<p class="ps-tk-ctx-p">' + (a.sutartiesNr ? "Sutartis Nr. <b>" + esc(a.sutartiesNr) + "</b>" : "Sutarties numeris nerastas") + (a.sutartiesData ? ', sudaryta <span class="ps-tk-nl">' + esc(a.sutartiesData) + "</span>" : "") +
      (a.susitarimoNr != null ? " · Susitarimas Nr. " + a.susitarimoNr : "") + (T.irasyta ? ' · <span class="ps-zyme ps-zyme--ok">įrašyta šioje naršyklėje</span>' : "") + "</p>" +
      '<div class="ps-lauk"><label for="psTkForma">Sutarties forma</label><select id="psTkForma" data-veiksmas-change="psTkForma" aria-describedby="psTkFormaUz">' + opt + "</select>" +
      '<p class="ps-uz" id="psTkFormaUz">' + (T.formaKilme === "irasyta" ? "Pagal šioje naršyklėje įrašytą sutartį. " : T.formaKilme === "siuloma" ? "Pasirinkta pagal pasiūlymą - patikrinkite. " : "") +
      "Nuo formos priklauso koeficiento tikslumas, kainos peržiūros riba ir ar perskaičiuojamas įvykdymo užtikrinimas.</p>" +
      (siul ? '<p class="ps-uz">Tikėtina forma: <b>' + esc(G.FORMOS[siul].pav) + '</b> <button type="button" class="ps-btn ps-btn--maz" data-veiksmas="psTkSiuloma" data-f="' + siul + '">Pasirinkti</button></p>' : "") + "</div>";
    if (V && V.sutartis && a.sutartiesNr) {
      h += '<div class="ps-tk-v"><button type="button" class="ps-btn" data-veiksmas="psTkViesa">' + (T.viesa ? "Palyginti dar kartą" : "Palyginti su viešais CVP IS duomenimis") + "</button>" +
        '<p class="ps-uz">' + esc(V.siunciama("sutartis", "lt")) + " Palyginama Sutarties sudarymo data ir paskelbtų pakeitimų skaičius.</p>" +
        '<div id="psTkViesaBusena" class="ps-busena" hidden></div></div>';
    }
    var O = global.GP_OSP_INDEKSAI, uz = O && P.ospUzklausa ? P.ospUzklausa(a, dabar()) : null;
    if (uz) {
      var sr = saltiniai(uz), lp = esc(O.menuoZodziais(uz.nuo).replace(/ mėn\.$/, "") + " - " + O.menuoZodziais(uz.iki));
      h += '<div class="ps-tk-v"><button type="button" class="ps-btn" data-veiksmas="psTkOsp">' + (T.osp ? "Palyginti dar kartą" : sr.mygt) + "</button>" +
        '<p class="ps-uz">Indeksų reikšmės ir jų mėnesiai palyginami su paskelbtomis; iš jų perskaičiuojami ' + (sr.es && !sr.osp ? "kainų pokytis ir suapvalintas k" : "koeficientai pagal Sutarties formą") + ". " +
        (sr.osp ? "Į Oficialiosios statistikos portalą siunčiamas tik indeksų duomenų rinkinio kodas ir laikotarpis (" + lp + ")" + (sr.es ? ", į Eurostat duomenų bazę - ES suderinto vartotojų kainų indekso rinkinio kodas, šalių grupės, bazės ir tas pats laikotarpis" : "")
          : "Į Eurostat duomenų bazę siunčiamas tik ES suderinto vartotojų kainų indekso rinkinio kodas, šalių grupės (Europos Sąjunga, euro zona, Lietuva), bazės ir laikotarpis (" + lp + ")") +
        " - jokių susitarimo duomenų.</p>" +
        '<div id="psTkOspBusena" class="ps-busena" hidden></div></div>';
    }
    return h + "</section>";
  }
  function radinioHtml(x) {
    return '<li class="ps-tk-r ps-tk-r--' + x.lygis + '"><span class="ps-tk-rl">' + esc(LYGIAI[x.lygis] || x.lygis) + '</span><span class="ps-tk-rt">' + esc(x.tema) + "</span>" +
      '<p class="ps-tk-rx">' + esc(x.tekstas) + "</p>" +
      (x.citata ? '<blockquote class="ps-tk-c">' + esc(x.citata) + "</blockquote>" : "") +
      (x.kur && (x.kur.failas || x.kur.vieta) ? '<p class="ps-tk-kur">' + esc([x.kur.failas, x.kur.vieta].filter(Boolean).join(", ")) + "</p>" : "") + "</li>";
  }
  function rezultatuHtml() {
    var a = T.a, r = T.r;
    if (!a || !r) return "";
    var sk = { klaida: 0, tikrinti: 0, info: 0 };
    r.radiniai.forEach(function (x) { sk[x.lygis] = (sk[x.lygis] || 0) + 1; });
    var h = '<section class="ps-tk-rez" aria-labelledby="psTkRezH"><h3 id="psTkRezH" tabindex="-1">Patikros rezultatas</h3>';
    if (a.pagrindinis < 0) return h + '<p class="ps-pastaba ps-pastaba--klaida">' + esc(r.patikros[0] ? r.patikros[0].tekstas : "Susitarimas nerastas.") + "</p></section>";
    /* Dalinis rezultatas nerodomas kaip sėkmė (ketvirtas pilotas 2026-12-07, S2): kai dalis patikrų neįvyko - „Patikrintose dalyse klaidų nerasta“,
       skaičius „N - nepatikrinta“ ir priežastys matomos iškart, ne tik suskleistame sąraše */
    var np = r.patikros.filter(function (p) { return p.busena === "nepatikrinta"; });
    h += '<p class="ps-tk-sv" role="status">' + (sk.klaida ? '<span class="ps-tk-sk ps-tk-sk--klaida">' + sk.klaida + " " + forma(sk.klaida, "klaida", "klaidos", "klaidų") + "</span>"
        : np.length ? '<span class="ps-tk-sk">Patikrintose dalyse klaidų nerasta</span>' : '<span class="ps-tk-sk ps-tk-sk--ok">Klaidų nerasta</span>') +
      (sk.tikrinti ? '<span class="ps-tk-sk ps-tk-sk--tikrinti">' + sk.tikrinti + " - patikrinkite</span>" : "") + (sk.info ? '<span class="ps-tk-sk">' + sk.info + " - informacija</span>" : "") +
      (np.length ? '<span class="ps-tk-sk ps-tk-sk--np">' + np.length + " - nepatikrinta</span>" : "") + "</p>";
    if (np.length) h += '<div class="ps-tk-np"><p class="ps-tk-np-h">Nepatikrinta:</p><ul>' + np.map(function (p) {
      return "<li><b>" + esc(p.pav) + "</b>" + (p.tekstas ? " - " + esc(p.tekstas) : "") + "</li>"; }).join("") + "</ul></div>";
    var eil = ["klaida", "tikrinti", "info"];
    if (r.radiniai.length) h += '<ul class="ps-tk-rs">' + r.radiniai.slice().sort(function (x, y) { return eil.indexOf(x.lygis) - eil.indexOf(y.lygis); }).map(radinioHtml).join("") + "</ul>";
    h += '<details class="ps-tk-p"><summary>Kas patikrinta (' + r.patikros.length + ")</summary><ul>" + r.patikros.map(function (p) {
      return '<li class="ps-tk-pe ps-tk-pe--' + p.busena + '"><span class="ps-tk-pz" aria-hidden="true">' + (p.busena === "gerai" ? "✓" : p.busena === "radinys" ? "!" : "?") + "</span><span><b>" + esc(p.pav) + "</b> - " + esc(BUSENOS[p.busena]) +
        (p.tekstas ? '<span class="ps-tk-pt">' + esc(p.tekstas) + "</span>" : "") + "</span></li>"; }).join("") + "</ul></details>";
    h += '<div class="ps-mygt ps-tk-veiks"><button type="button" class="ps-btn" data-veiksmas="psTkKopijuok">Kopijuoti radinius</button><button type="button" class="ps-btn" data-veiksmas="psTkSpausdink">Spausdinti</button></div>' +
      '<p class="ps-uz">Patikra - taisyklėmis pagal įkeltų dokumentų tekstą; ji nepakeičia derinimo. Teisės nuorodos - iš G-Procure teisės nuorodų sąrašo (sutikrinta su e-tar).</p>';
    return h + "</section>";
  }
  function vaizdoHtml() {
    return '<div class="ps-atgal"><button type="button" class="ps-btn ps-btn--tylus" data-veiksmas="psTkAtgal">&larr; Visos sutartys</button></div>' +
      '<section class="ps-tk" aria-labelledby="psTkH"><p class="ps-hero-z">Prieš pasirašant</p><h2 id="psTkH" tabindex="-1">Parengto susitarimo patikra</h2>' +
      '<p class="ps-hero-p">Įkelkite susitarimą dėl Sutarties pakeitimo (Word arba PDF) ir jo priedus. Patikrinama: sumos su PVM, indeksų reikšmės ir jų mėnesiai (ir pagal Oficialiosios statistikos portalą ar Eurostat), koeficientai pagal indeksų reikšmes ir Sutarties formą, perskaičiuota kaina pagal žiniaraštį, vartotojų kainų indekso pokytis ir perskaičiuoti įkainiai, pakeitimo pagrindas pagal Pirkimų įstatymą (UAB „EPSO-G“ - pagal Viešųjų pirkimų įstatymą), ankstesni pakeitimai, priedų sąrašas, neužpildytos vietos ir Word lauko klaidos.</p>' +
      '<div class="ps-tk-ikel" id="psTkIkel" data-veiksmas-dragover="psTkTempia" data-veiksmas-dragleave="psTkPalieka" data-veiksmas-drop="psTkMeta">' +
      '<button type="button" class="ps-btn ps-btn--pagr" data-veiksmas="psTkPasirink">Pasirinkti failus</button><span class="ps-tk-ikel-t">arba nutempkite juos čia</span>' +
      '<input type="file" id="psTkFailai" multiple hidden accept="' + PRIIMAMI + '" data-veiksmas-change="psTkFailai">' +
      '<p class="ps-uz">Word, PDF, Excel, ZIP ir el. parašo konteineriai. Failai skaitomi šioje naršyklėje ir niekur nesiunčiami; skenuoto PDF tekstas neperskaitomas.</p></div>' +
      '<div id="psTkBusena" class="ps-busena" hidden></div><div id="psTkFailuSar">' + failuHtml() + "</div>" +
      '<div id="psTkCtx">' + kontekstoHtml() + '</div><div id="psTkRez">' + rezultatuHtml() + "</div></section>";
  }
  /* tik rezultatas - pranešimas su „Bandyti dar kartą“ ir fokusas kontekste lieka */
  function perpieskRezultata() { var r = $("psTkRez"); if (r) r.innerHTML = rezultatuHtml(); }
  function perpiesk() {
    var f = $("psTkFailuSar"), c = $("psTkCtx"), r = $("psTkRez");
    if (f) f.innerHTML = failuHtml();
    if (c) c.innerHTML = kontekstoHtml();
    if (r) r.innerHTML = rezultatuHtml();
  }

  /* ---------- veiksmai ---------- */
  function atverk() {
    var v = $("psTikr");
    if (!v) return;
    $("psSarasas").hidden = true; $("psDarbas").hidden = true; v.hidden = false;
    v.innerHTML = vaizdoHtml();
    try { if (global.location.hash !== "#patikra") global.history.replaceState(null, "", "#patikra"); } catch (e) {}
    var h = $("psTkH"); if (h) h.focus();
  }
  function uzdaryk() {
    var v = $("psTikr");
    if (v) { v.hidden = true; v.innerHTML = ""; }
    try { if (global.location.hash === "#patikra") global.history.replaceState(null, "", global.location.pathname + global.location.search); } catch (e) {}
    T = { failai: [], docs: [], a: null, r: null, forma: "", formaKilme: "", viesa: null, viesaNr: "", viesaKlaida: "", viesaNerasta: false, irasyta: null, fetch: T.fetch, skaito: false, osp: null, ospKlaida: null, ospLaik: null };
    if (global.GP_PAKEITIMAI_UI) global.GP_PAKEITIMAI_UI.piesk();
    var m = doc.querySelector('[data-veiksmas="psTkAtverk"]'); if (m) m.focus();
  }
  function biblioteka(src, yra) {
    if (yra()) return Promise.resolve();
    return new Promise(function (ok, ne) {
      var s = doc.createElement("script"); s.src = src;
      s.onload = function () { ok(); }; s.onerror = function () { ne(new Error("Excel skaitymo biblioteka nepasiekiama (nėra ryšio?) - pabandykite vėliau.")); };
      doc.head.appendChild(s);
    });
  }
  function skaityk() {
    var D = global.GP_DOK, sel = "#psTkBusena";
    if (!D || !global.GP_BUSENA) return Promise.resolve(null);
    var failai = T.failai.slice();
    T.skaito = true; perpiesk();
    return global.GP_BUSENA.vykdyk(sel, { tekstas: "Skaitomi failai...", kartoti: function () { return skaityk(); },
      veiksmas: function (signal, hh) {
        var xl = failai.some(function (f) { return /\.(xlsx|zip)$/i.test(f.name); });
        return (xl ? biblioteka("../shared/vendor/xlsx-0.20.3/xlsx.full.min.js", function () { return !!global.XLSX; }) : Promise.resolve()).then(function () {
          return D.apdorok(failai, function (v) { if (hh && hh.atnaujink) hh.atnaujink("Skaitoma: " + v); }, "lt", {});
        });
      } }).then(function (rez) {
      T.skaito = false;
      if (!rez || !rez.ok) { perpiesk(); return rez; }
      if (failai.length !== T.failai.length || failai.some(function (f, i) { return f !== T.failai[i]; })) return rez;   /* failai pakeisti skaitant - rezultatas nebenaudojamas */
      T.docs = rez.reiksme.docs; T.viesa = null; T.viesaKlaida = ""; T.viesaNerasta = false; T.irasyta = null; T.osp = null; T.ospKlaida = null; T.ospLaik = null;
      if (T.formaKilme === "irasyta") { T.forma = ""; T.formaKilme = ""; }
      vertink(); perpiesk();
      var bt = $("psTkBusena"); if (bt) bt.hidden = true;
      var h = $("psTkRezH"); if (h) h.focus();
      return rez;
    });
  }
  function pridek(list) {
    var naujas = Array.prototype.slice.call(list || []).filter(function (f) { return f && f.name && !T.failai.some(function (x) { return x.name === f.name && x.size === f.size; }); });
    if (!naujas.length) return;
    T.failai = T.failai.concat(naujas).slice(0, MAX_FAILU);
    skaityk();
  }
  function viesa(o) {
    var V = global.GP_VIESOS_SUTARTYS, a = T.a, sel = "#psTkViesaBusena";
    if (!V || !V.sutartis || !a || !a.sutartiesNr || !global.GP_BUSENA) return Promise.resolve(null);
    var nr = a.sutartiesNr, kodas = (T.irasyta && T.irasyta.sutartis.pirkejoKodas) || a.pirkejoKodas;
    return global.GP_BUSENA.vykdyk(sel, { tekstas: "Ieškoma viešuose CVP IS sutarčių duomenyse...", atsaukiama: true, kartoti: function () { return viesa(o); },
      veiksmas: function (signal) {
        return V.sutartis(nr, { pirkejas: kodas, signal: signal, fetch: (o && o.fetch) || T.fetch }).then(function (r) {
          if (r && r.rusis === "atsaukta") throw Object.assign(new Error("Aborted"), { name: "AbortError" });
          if (!r || (!r.ok && r.rusis !== "nerasta")) throw new Error(V.klaida ? V.klaida(r && r.rusis, "lt") : "Viešų duomenų gauti nepavyko.");
          return r;
        });
      } }).then(function (rez) {
      if (!rez || T.a !== a) return rez;
      /* nepavyko - priežastis patenka į patikros rezultatą („nepatikrinta“), ne tik į pranešimą (ketvirtas pilotas 2026-12-07, S2) */
      if (!rez.ok) { if (rez.klaida) { T.viesaKlaida = (rez.klaida && rez.klaida.message) || String(rez.klaida); T.viesaNerasta = false; T.r = P.tikrink(T.a, kontekstas()); perpieskRezultata(); } return rez; }
      var r = rez.reiksme;
      if (!r.ok) {
        T.viesaNerasta = true; T.viesaKlaida = ""; T.r = P.tikrink(T.a, kontekstas()); perpieskRezultata();
        global.GP_BUSENA.rodyk($("psTkViesaBusena"), { tipas: "tuscia", tekstas: "Sutartis Nr. " + nr + " viešuose duomenyse nerasta - patikrinkite numerį. Ne visos sutartys viešuose duomenyse turi numerį." }); return rez;
      }
      T.viesaKlaida = ""; T.viesaNerasta = false;
      T.viesa = G.viesaSutartis(Object.assign({}, r.sutartis || {}, { pakeitimai: r.pakeitimai || [] }));
      T.r = P.tikrink(T.a, kontekstas()); perpiesk();
      var vb = doc.querySelector('[data-veiksmas="psTkViesa"]'); if (vb) vb.focus();
      var bb = $("psTkViesaBusena");
      if (bb && global.GP_BUSENA) global.GP_BUSENA.rodyk(bb, { tipas: "gerai", tekstas: "Palyginta su viešais CVP IS duomenimis: „" + ((T.viesa && T.viesa.pav) || nr) + "“." });
      return rez;
    });
  }
  /* šis mėnuo („2026-11“) - vietinis laikas */
  function dabar() { var W = global.GP_WORKDAYS, d = W && W.siandien ? W.siandien() : null; if (!d) { var x = new Date(); d = x.getFullYear() + "-" + (x.getMonth() < 9 ? "0" : "") + (x.getMonth() + 1); } return d.slice(0, 7); }
  /* Kurie šaltiniai: Oficialiosios statistikos portalas (statybos sąnaudų ir vartotojų kainų indeksai) ir (ar) Eurostat (ES suderintas indeksas) */
  function saltiniai(uz) {
    var esId = function (id) { return id === "hicp" || id === "hicp_m"; }, es = uz.ids.some(esId), osp0 = !uz.ids.every(esId);
    return { es: es, osp: osp0,
      pav: osp0 && es ? "Oficialiosios statistikos portalo ir Eurostat" : es ? "Eurostat" : "Oficialiosios statistikos portalo",
      mygt: osp0 && es ? "Palyginti su Oficialiosios statistikos portalu ir Eurostat" : es ? "Palyginti su Eurostat duomenimis" : "Palyginti su Oficialiosios statistikos portalu" };
  }
  /* Indeksų reikšmės iš Oficialiosios statistikos portalo ir Eurostat: siunčiamas tik rinkinio kodas, (Eurostat - serijos) ir laikotarpis */
  function osp(o) {
    var O = global.GP_OSP_INDEKSAI, a = T.a, uz = a && P.ospUzklausa ? P.ospUzklausa(a, dabar()) : null, sel = "#psTkOspBusena";
    if (!O || !uz || !global.GP_BUSENA) return Promise.resolve(null);
    var sr = saltiniai(uz);
    return global.GP_BUSENA.vykdyk(sel, { tekstas: "Gaunamos indeksų reikšmės iš " + sr.pav + "...", atsaukiama: true, kartoti: function () { return osp(o); },
      veiksmas: function (signal) {
        var f = (o && o.fetch) || T.fetch || undefined;
        return Promise.all(uz.ids.map(function (id) { return O.gauk(id, uz.nuo, uz.iki, { signal: signal, fetch: f }); })).then(function (rr) {
          var bi = -1; rr.forEach(function (r, i) { if (bi < 0 && (!r || !r.ok)) bi = i; });
          var bl = bi >= 0 ? rr[bi] || { rusis: "rysys" } : null;
          if (bl && bl.rusis === "atsaukta") throw Object.assign(new Error("Aborted"), { name: "AbortError" });
          if (bl) throw new Error(O.klaidosTekstas(bl.rusis, "lt", uz.ids[bi]).replace(/ Bandykite dar kartą arba įrašykite reikšmę ranka\.| arba įrašykite reikšmę ranka| Įrašykite reikšmę ranka\.| - įrašykite jas ranka| Bandykite dar kartą arba palyginkite reikšmes Eurostat duomenų bazėje\.| arba palyginkite reikšmes Eurostat duomenų bazėje/, ""));
          var m = {}; uz.ids.forEach(function (id, i) { m[id] = rr[i].reiksmes; if (rr[i].serijos) m[id + "Serijos"] = rr[i].serijos; });
          return m;
        });
      } }).then(function (rez) {
      if (!rez || !rez.ok || T.a !== a) return rez;
      T.osp = rez.reiksme; T.ospKlaida = null; T.ospLaik = uz;
      T.r = P.tikrink(T.a, kontekstas()); perpiesk();
      var nb = doc.querySelector('[data-veiksmas="psTkOsp"]'); if (nb) nb.focus();
      var bb = $("psTkOspBusena"), n = T.r.radiniai.filter(function (x) { return x.tema === "Indeksų reikšmės"; }).length;
      if (bb) global.GP_BUSENA.rodyk(bb, { tipas: n ? "tuscia" : "gerai", tekstas: "Palyginta su " + sr.pav + " reikšmėmis (" + O.menuoZodziais(uz.nuo).replace(/ mėn\.$/, "") + " - " + O.menuoZodziais(uz.iki) + ")." + (n ? " Pastabų apie indeksų reikšmes: " + n + " - žr. patikros rezultatą." : " Indeksų reikšmės sutampa.") });
      return rez;
    });
  }
  function radiniuTekstas() {
    var a = T.a, r = T.r;
    if (!a || !r) return "";
    var t = ["Parengto susitarimo patikra (G-Procure)", (a.sutartiesNr ? "Sutartis Nr. " + a.sutartiesNr : "") + (a.susitarimoNr != null ? ", Susitarimas Nr. " + a.susitarimoNr : ""), ""];
    r.radiniai.forEach(function (x, i) {
      t.push((i + 1) + ". " + (LYGIAI[x.lygis] || x.lygis) + " - " + x.tema + ": " + x.tekstas);
      if (x.citata) t.push("   Citata: " + x.citata);
      if (x.kur && (x.kur.failas || x.kur.vieta)) t.push("   Vieta: " + [x.kur.failas, x.kur.vieta].filter(Boolean).join(", "));
    });
    var np = r.patikros.filter(function (p) { return p.busena === "nepatikrinta"; });
    if (!r.radiniai.length) t.push(np.length ? "Patikrintose dalyse pastabų nerasta; nepatikrinta: " + np.length + "." : "Pastabų nerasta.");
    else if (np.length) t.push("", "Nepatikrinta: " + np.length + ".");
    t.push("", "Kas patikrinta:");
    r.patikros.forEach(function (p) { t.push("- " + p.pav + ": " + BUSENOS[p.busena] + (p.tekstas ? " (" + p.tekstas + ")" : "")); });
    return t.join("\n");
  }
  var VEIKSMAI = {
    psTkAtverk: function () { atverk(); },
    psTkAtgal: function () { uzdaryk(); },
    psTkPasirink: function () { var f = $("psTkFailai"); if (f) f.click(); },
    psTkFailai: function (el) { pridek(el.files); el.value = ""; },
    psTkTempia: function (el, ev) { if (ev && ev.dataTransfer) ev.dataTransfer.dropEffect = "copy"; el.classList.add("ps-tk-ikel--virs"); return false; },
    psTkPalieka: function (el) { el.classList.remove("ps-tk-ikel--virs"); },
    psTkMeta: function (el, ev) { el.classList.remove("ps-tk-ikel--virs"); if (ev && ev.dataTransfer) pridek(ev.dataTransfer.files); return false; },
    psTkSalink: function (el) {
      var i = +el.getAttribute("data-i");
      T.failai.splice(i, 1);
      if (!T.failai.length) { T.docs = []; T.a = null; T.r = null; T.forma = ""; T.formaKilme = ""; T.viesa = null; T.viesaKlaida = ""; T.viesaNerasta = false; T.osp = null; T.ospKlaida = null; T.ospLaik = null; perpiesk(); var p = doc.querySelector('[data-veiksmas="psTkPasirink"]'); if (p) p.focus(); return; }
      skaityk();
    },
    psTkForma: function (el) { T.forma = G.FORMOS[el.value] ? el.value : ""; T.formaKilme = "zmogus"; T.r = P.tikrink(T.a, kontekstas()); perpiesk(); var s = $("psTkForma"); if (s) s.focus(); },
    psTkSiuloma: function (el) { var f = el.getAttribute("data-f"); if (!G.FORMOS[f]) return; T.forma = f; T.formaKilme = "siuloma"; T.r = P.tikrink(T.a, kontekstas()); perpiesk(); var s = $("psTkForma"); if (s) s.focus(); },
    psTkViesa: function () { viesa(); },
    psTkOsp: function () { osp(); },
    psTkKopijuok: function () { if (global.GP_KOPIJA) global.GP_KOPIJA.kopijuok(radiniuTekstas(), { sekme: "Radiniai nukopijuoti." }); },
    psTkSpausdink: function () { doc.querySelectorAll("#psTikr details").forEach(function (d) { d.open = true; }); global.print(); }
  };
  if (global.GP_IVYKIAI) global.GP_IVYKIAI.veiksmai(VEIKSMAI);
  /* Nuoroda „...index.html#patikra“ (svetainės paieška) atveria patikrą iškart - po įrankio pradžios ekrano */
  function isAdreso() { try { if (global.location.hash === "#patikra" && $("psTikr") && $("psTikr").hidden) atverk(); } catch (e) {} }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", function () { setTimeout(isAdreso, 0); }); else setTimeout(isAdreso, 0);

  global.GP_SUSITARIMO_PATIKRA_UI = { korteleHtml: korteleHtml, atverk: atverk, uzdaryk: uzdaryk, pridek: pridek, skaityk: skaityk, viesa: viesa, osp: osp, radiniuTekstas: radiniuTekstas,
    siulomaForma: siulomaForma, kontekstas: kontekstas, busena: function () { return T; }, naudokFetch: function (f) { T.fetch = f; }, veiksmai: VEIKSMAI };
})(typeof window !== "undefined" ? window : this);
