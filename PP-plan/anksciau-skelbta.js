/* ============================================================================
 * G-Procure  PP-plan/anksciau-skelbta.js   (window.GP_ANKSCIAU)
 *
 * „Ką skelbėte anksčiau“ (2026-12-31, naudotojo sprendimas) - priminimas planuojant: organizacijos pirkimai, skelbti CVP IS, iš VPT sąrašo kopijos
 * G-Procure serveryje (GP_VPT.paieska). Į planą patenka tik žmogaus pažymėti: pavadinimas, rūšis, BVPŽ ir pastaba su CVP IS numeriu. Vertės, datų
 * ir pirkimo būdo įrankis neperkelia - ankstesni duomenys tik parodomi. Automatinio plano juodraščio nėra: matavimas - docs/istorija/PP-plan.md.
 *   - siunčiamas tik organizacijos pavadinimas ir laikotarpio pradžia, tik paspaudus; nieko neišsaugoma, DI nenaudojama;
 *   - nepavykus gauti bent vieno puslapio rodoma klaida, ne dalinis sąrašas; kai pirkimų per daug - pasakoma, kiek nerodoma;
 *   - pavadinimas sutampa tiksliai (be teisinės formos) - rodoma iš karto, kitaip vykdytoją pasirenka žmogus.
 * ========================================================================== */
(function (global) {
  "use strict";

  var MAX_PSL = 50, GREITI = 10, RODOMA = 30;
  var PAUZE = { greita: 200, leta: 1100 };   // serverio riba - 60 užklausų per minutę su atsarga: pirmi puslapiai greitai, toliau - po vieną per sekundę
  var RUSYS = { Supplies: "Prekės", Services: "Paslaugos", Works: "Darbai" };
  var FILTRAI = { nera: "Nėra plane", kartojasi: "Yra panašių skelbimų", yra: "Panašus jau plane" };
  var FORMOS = /(^| )(uždaroji akcinė bendrovė|akcinė bendrovė|viešoji įstaiga|biudžetinė įstaiga|savivaldybės įmonė|valstybės įmonė|mažoji bendrija|uab|ab|všį|bį|vį|sį|mb)(?= |$)/g;
  var M = null, R = null, F = "nera", VISI = false, PAZ = {};

  function $(id) { return document.getElementById(id); }
  function kiek(n, v, d, g) { var x = n % 10, s = n % 100; return n + " " + (x === 1 && s !== 11 ? v : x >= 2 && (s < 10 || s >= 20) ? d : g); }
  function pirk(n) { return kiek(n, "pirkimas", "pirkimai", "pirkimų"); }
  function tekstas(x, n) { return typeof x === "string" ? x.replace(/\s+/g, " ").trim().slice(0, n) : ""; }

  /* ==================== Skaičiavimas (grynos funkcijos) ==================== */
  /* „UAB Kauno vandenys (PV)“, „Uždaroji akcinė bendrovė „Kauno vandenys““ -> „kauno vandenys“ */
  function vardas(s) {
    var t = String(s == null ? "" : s).toLowerCase().replace(/\(pv\)\s*$/, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    return t.replace(FORMOS, " ").replace(/\s+/g, " ").trim() || t;
  }
  /* „Kompiuteriai (supaprastintas atviras konkursas)“ -> „Kompiuteriai“: pirkimo būdas pavadinimo gale iškreiptų panašumą ir liktų plane */
  function beBudo(t) { return t.replace(/\s*\((?=[^()]*(apklaus|konkurs|deryb))[^()]{0,80}\)\s*$/i, "") || t; }
  function bvpz(x) { var k = (Array.isArray(x.cpvCodes) ? x.cpvCodes : []).filter(function (c) { return /^\d{8}(-\d)?$/.test(c) && !/^00/.test(c); }); return k[0] || ""; }
  /* Skelbimas -> eilutė; null - ne pirkimas (rinkos konsultacija, pirkimo sistema) ar be pavadinimo, „nutrauktas“ - nutrauktas */
  function eilute(x) {
    var V = global.GP_VPT, dv = V.dvikalbis(x.title), pav = beBudo(tekstas(dv ? dv.lt : x.title, 300));
    if (!pav || V.rinkosKonsultacija(x) || V.sistema(x)) return null;
    if (V.nutrauktas(x)) return "nutrauktas";
    var b = V.PROCEDUROS[x.procedure], v = x.estimatedValue;
    return { id: x.id, pav: pav, rusis: RUSYS[x.procurementType] || "", bvpz: bvpz(x), data: /^\d{4}-\d{2}-\d{2}/.test(x.datePublished || "") ? x.datePublished.slice(0, 10) : "",
      budas: b ? b.lt : "", verte: typeof v === "number" && isFinite(v) && v > 0 ? v : null, nuoroda: x.nuoroda, z: zodziai(pav) };
  }
  function zodziai(t) { var o = {}; Array.from(M.zodziai(t) || []).forEach(function (w) { if (!/^(paslaug|pirkim|darbai|darbu|preke|prekiu|isigij|teikim)/.test(w)) o[w] = 1; }); return Object.keys(o); }
  function sk(k, n) { return String(k == null ? "" : k).replace(/\D/g, "").slice(0, n); }
  function panasus(a, b, riba, riba5) {
    var x = sk(a.bvpz, 3); if (x.length < 3 || x !== sk(b.bvpz, 3) || (a.rusis === "Darbai") !== (b.rusis === "Darbai")) return false;
    return global.GP_PANASUS.panasumas(a.z, b.z) >= (sk(a.bvpz, 5) === sk(b.bvpz, 5) ? riba5 : riba);
  }
  /* Panašūs skelbimai - viena eilutė (naujausias), kiti - jos `ankstesni`; `plane` - panašus pirkimas plane */
  function grupuok(eil, planas) {
    var out = [], P = planas.map(function (p) { return { p: p, bvpz: p.bvpz, rusis: p.rusis, z: zodziai(p.objektas) }; });
    eil.slice().sort(function (a, b) { return a.data < b.data ? 1 : a.data > b.data ? -1 : b.id - a.id; }).forEach(function (e) {
      var g = out.filter(function (x) { return panasus(x, e, 0.5, 0.5); })[0];
      if (g) g.ankstesni.push(e); else out.push(Object.assign({}, e, { ankstesni: [] }));
    });
    out.forEach(function (g) {
      var r = P.filter(function (x) { return (x.p.pastabos && nrPastaboje(x.p.pastabos, g)) || panasus(g, x, 0.3, 0.15); })[0];
      g.plane = r ? r.p : null;
    });
    return out;
  }
  function nrPastaboje(t, g) { return [g].concat(g.ankstesni).some(function (e) { return new RegExp("CVP IS Nr\\. " + e.id + "(?!\\d)").test(t); }); }
  function pastaba(e) {
    return "Pagal ankstesnį skelbimą: CVP IS Nr. " + e.id + " (" + [e.data, e.budas, e.verte ? "tada numatyta vertė " + M.eur(e.verte) : ""].filter(Boolean).join(", ") + ")"
      + (e.ankstesni.length ? "; panašūs skelbimai: " + e.ankstesni.slice(0, 5).map(function (x) { return x.id + (x.data ? " (" + x.data + ")" : ""); }).join(", ") : "");
  }
  function irasas(e, org) { return { imone: org, objektas: e.pav, rusis: e.rusis, bvpz: e.bvpz, pastabos: pastaba(e) }; }

  /* ==================== Duomenys ==================== */
  function laukti(ms, signal) { return new Promise(function (r) { var t = setTimeout(r, ms); if (signal) signal.addEventListener("abort", function () { clearTimeout(t); r(); }); }); }
  var KLAIDOS = { rysys: "G-Procure serveris neatsakė arba užklausų buvo per daug - palaukite minutę", neikelta: "serveryje CVP IS sąrašas dar neįkeltas - bandykite po kelių minučių", parametrai: "pagal šį organizacijos pavadinimą ieškoti negalima" };
  async function gauk(pavadinimas, nuo, o) {
    var V = {}, viso = 0, psl = 1, meta = {}, galas = 1;
    do {
      if (psl > 1) await laukti(psl <= GREITI ? PAUZE.greita : PAUZE.leta, o.signal);
      var q = { vykdytojas: pavadinimas, nuo: nuo, rikiuoti: "naujausi", psl: psl }, r = await global.GP_VPT.paieska(q, { signal: o.signal });
      if (!r.ok) { if (r.rusis === "atsaukta") { var a = new Error("atšaukta"); a.name = "AbortError"; throw a; } throw new Error(KLAIDOS[r.rusis] || KLAIDOS.rysys); }
      r.rezultatai.forEach(function (x) { V[x.id] = x; });
      viso = r.viso; meta = r.meta; galas = Math.min(MAX_PSL, Math.ceil(viso / r.dydis));
      if (o.eiga) o.eiga(psl, galas);
    } while (psl++ < galas);
    return { irasai: Object.keys(V).map(function (k) { return V[k]; }), viso: viso, apribota: galas === MAX_PSL && viso > MAX_PSL * r.dydis, meta: meta };
  }
  function nuoDatos(men) { var d = new Date(M.siandien() + "T12:00:00"); d.setDate(1); d.setMonth(d.getMonth() - men); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-01"; }

  function rodyti() {
    if (M.pavyzdys()) { global.GP_PAVYZDYS.pranesk(); return; }
    var org = $("anOrg").value, pav = M.orgPilnas(org), nuo = nuoDatos(+$("anLaik").value);
    R = null; $("anRez").innerHTML = "";
    return global.GP_BUSENA.vykdyk("#anBusena", { tipas: "eiga", tekstas: "Gaunami skelbti pirkimai...", atsaukiama: true, klaidosPriesdelis: "Skelbtų pirkimų gauti nepavyko", kartoti: rodyti,
      veiksmas: function (signal, h) { return gauk(vardas(pav), nuo, { signal: signal, eiga: function (i, n) { if (n > 1) h.eiga(i / n * 100, "Gaunami skelbti pirkimai: " + i + " iš " + n + " dalių"); } }); }
    }).then(function (r) {
      if (!r.ok || !$("anRez")) return;
      global.GP_BUSENA.slepk("#anBusena");
      var vyk = {}; r.reiksme.irasai.forEach(function (x) { var v = tekstas(x.caName, 200) || "Nenurodytas"; vyk[v] = (vyk[v] || 0) + 1; });
      var savi = Object.keys(vyk).filter(function (v) { return vardas(v) === vardas(pav); });
      R = Object.assign(r.reiksme, { org: org, orgPav: pav, nuo: nuo, vykdytojai: vyk, savi: savi });
      F = "nera"; VISI = false; PAZ = {}; skaiciuok(); piesk(); $("anAntr").focus();
    });
  }
  function skaiciuok() {
    var nutr = 0, kiti = 0, eil = [];
    R.irasai.forEach(function (x) {
      if (R.savi.indexOf(tekstas(x.caName, 200) || "Nenurodytas") < 0) return;
      var e = eilute(x); if (e === "nutrauktas") nutr++; else if (!e) kiti++; else eil.push(e);
    });
    R.nutraukta = nutr; R.neitraukta = kiti; R.skelbta = eil.length;
    R.eil = grupuok(eil, M.procs().filter(function (p) { return p.imone === R.org; }));
    R.nuoRasta = eil.reduce(function (m, e) { return e.data && (!m || e.data < m) ? e.data : m; }, "");
  }

  /* ==================== Rodymas ==================== */
  function tinka(e, f) { return f === "yra" ? !!e.plane : f === "kartojasi" ? e.ankstesni.length > 0 : !e.plane; }
  function piesk() {
    var h = $("anRez"), e = M.esc; if (!h) return; if (!R) { h.innerHTML = ""; return; }
    var kiti = Object.keys(R.vykdytojai).filter(function (v) { return R.savi.indexOf(v) < 0; });
    if (!R.savi.length) {
      h.innerHTML = '<h4 id="anAntr" tabindex="-1">' + (kiti.length ? "Kuris pirkimo vykdytojas yra jūsų?" : "Skelbtų pirkimų nerasta") + "</h4>" + (kiti.length
        ? '<p class="muted">Tiksliai tokio pavadinimo kaip „' + e(R.orgPav) + '“ CVP IS sąraše nėra. Panašūs:</p><div class="gpt-veiksmai">' + kiti.slice(0, 12).map(function (v) { return '<button type="button" class="btn secondary sm" data-veiksmas="anVykdytojas" data-v="' + e(v) + '">' + e(v) + " (" + R.vykdytojai[v] + ")</button>"; }).join("") + "</div>"
        : '<p class="muted">Pagal pavadinimą „' + e(R.orgPav) + "“ nuo " + R.nuo + " CVP IS sąraše skelbtų pirkimų nėra. Patikrinkite, ar organizacijos pavadinimas toks pat kaip CVP IS.</p>");
      return;
    }
    var sar = R.eil.filter(function (x) { return tinka(x, F); }), rod = VISI ? sar : sar.slice(0, RODOMA);
    var be = [R.nutraukta ? "nutraukti - " + R.nutraukta : "", R.neitraukta ? "rinkos konsultacijos ir pirkimo sistemos - " + R.neitraukta : ""].filter(Boolean).join(", ");
    h.innerHTML = '<h4 id="anAntr" tabindex="-1">Skelbta: ' + pirk(R.skelbta) + (R.nuoRasta ? " nuo " + R.nuoRasta : "") + "</h4>"
      + (R.apribota ? '<p class="der-pran klaida">Rodomi ne visi: gauta naujausių ' + R.irasai.length + " iš " + R.viso + ". Pasirinkite trumpesnį laikotarpį.</p>" : "")
      + '<p class="muted">Panašūs skelbimai sujungti į vieną eilutę.' + (be ? " Neįtraukta: " + be + "." : "") + " Neskelbtų pirkimų CVP IS sąraše nėra." + (R.meta && R.meta.atnaujinta && global.GP_VPT.atnaujinta(R.meta.atnaujinta) !== "-" ? " Sąrašas atnaujintas " + e(global.GP_VPT.atnaujinta(R.meta.atnaujinta)) + "." : "") + "</p>"
      + '<div class="busenos-filtras" role="group" aria-label="Kuriuos pirkimus rodyti">' + Object.keys(FILTRAI).map(function (k) {
        return '<button type="button" class="ij-btn" data-veiksmas="anFiltras" data-f="' + k + '" aria-pressed="' + (k === F) + '">' + FILTRAI[k] + " (" + R.eil.filter(function (x) { return tinka(x, k); }).length + ")</button>"; }).join("") + "</div>"
      + (rod.length ? '<ul class="der-sar">' + rod.map(function (x) {
        var id = "anE" + x.id, m = [x.data, x.rusis, x.bvpz, x.budas, x.verte ? "tada numatyta vertė " + M.eur(x.verte) : ""].filter(Boolean).join(" · ");
        return '<li><input type="checkbox" id="' + id + '" value="' + x.id + '" data-veiksmas-change="anPazymeti"' + (PAZ[x.id] ? " checked" : "") + '><label for="' + id + '"><strong>' + e(x.pav) + "</strong>" + (x.ankstesni.length ? ' <span class="badge blue">Panašūs skelbimai: ' + (x.ankstesni.length + 1) + "</span>" : "")
          + '<span class="der-meta">' + e(m) + "</span>" + (x.ankstesni.length ? '<span class="der-meta">Anksčiau: ' + e(x.ankstesni.slice(0, 5).map(function (y) { return y.data + (y.pav !== x.pav ? " „" + y.pav + "“" : ""); }).join("; ")) + (x.ankstesni.length > 5 ? " ir kt." : "") + "</span>" : "")
          + (x.plane ? '<span class="der-isp">Plane yra panašus: ' + e(x.plane.objektas || "be pavadinimo") + "</span>" : "") + "</label>"
          + '<a class="btn ghost sm" href="' + e(x.nuoroda) + '" target="_blank" rel="noopener" aria-label="Atverti CVP IS: ' + e(x.pav) + '">CVP IS ↗</a></li>';
      }).join("") + "</ul>" : '<p class="muted">Tokių pirkimų nėra.</p>')
      + (sar.length > rod.length ? '<button type="button" class="btn ghost sm" data-veiksmas="anVisi">Rodyti visus (' + sar.length + ")</button>" : "")
      + '<div class="gpt-veiksmai"><button type="button" class="btn" id="anItraukti" data-veiksmas="anItraukti"></button><button type="button" class="btn ghost" data-veiksmas="anUzverti">Užverti sąrašą</button></div>'
      + '<p class="muted">Į planą perkeliamas pavadinimas, rūšis ir BVPŽ kodas. Vertę, datas ir pirkimo būdą įrašysite patys - ankstesni duomenys lieka pastaboje.</p>';
    mygtukas();
  }
  function pazymeti() { return R ? R.eil.filter(function (x) { return PAZ[x.id]; }) : []; }
  function mygtukas() { var b = $("anItraukti"), n = pazymeti().length; if (b) { b.textContent = "Įtraukti pažymėtus į planą (" + n + ")"; b.disabled = !n; } }
  function itraukti() {
    var P = pazymeti(); if (!P.length || M.pavyzdys()) return;
    var v = M.procs().length ? global.GP_PLANO_DERINIMAS.issaugok("Prieš įtraukiant ankstesnius pirkimus", true) : null, org = R.org;
    P.forEach(function (x) { M.procs().push(M.naujas(irasas(x, org))); });
    PAZ = {}; var ok = M.save(); M.perpiesk(); skaiciuok(); piesk();
    global.GP_BUSENA.rodyk("#anBusena", { tipas: ok ? "gerai" : "klaida", tekstas: (ok ? "Į planą įtraukta: " : "Įtraukta, bet naršyklėje neišsaugota (žr. pranešimą viršuje): ") + pirk(P.length) + ". Įrašykite vertę, datas ir pirkimo būdą."
      + (v && v.ok ? " Ankstesnis planas išsaugotas tarp versijų." : v ? " Ankstesnio plano versijos išsaugoti nepavyko: " + v.tekstas : ""), mygtukai: [{ tekstas: "Rodyti pirkimų sąraše", veiksmas: function () { M.sarasas(); } }] });
    $("anAntr").focus();
  }

  function atnaujink() {
    var h = $("anTurinys"); if (!M || !h) return;
    var im = M.imones(), e = M.esc, a = M.apimtis();
    if (!im.length) {
      h.innerHTML = '<section class="card"><h3>Ką skelbėte anksčiau</h3><p class="muted">Pirma nurodykite organizaciją - tada galėsite peržiūrėti jos pirkimus, skelbtus CVP IS.</p><button type="button" class="btn secondary" data-veiksmas="organizacijos">Nurodyti organizaciją</button></section>'; return;
    }
    if (!$("anOrg")) {
      h.innerHTML = '<section class="card" id="anKort"><h3 id="anPav" tabindex="-1">Ką skelbėte anksčiau</h3><p class="muted">Jūsų organizacijos pirkimai, skelbti CVP IS. Peržiūrėkite, ar plane ko nors netrūksta, ir pažymėkite, ką įtraukti.</p>'
        + '<div class="der-laukai"><div id="anOrgV"><label for="anOrg">Organizacija</label><select id="anOrg" data-darbas-ne></select></div><div><label for="anLaik">Laikotarpis</label><select id="anLaik" data-darbas-ne><option value="12">Paskutiniai 12 mėn.</option><option value="24" selected>Paskutiniai 24 mėn.</option><option value="36">Paskutiniai 36 mėn.</option></select></div></div>'
        + '<div class="gpt-veiksmai"><button type="button" class="btn secondary" data-veiksmas="anRodyti">Rodyti skelbtus pirkimus</button></div>'
        + '<p class="muted" id="anSiunc">Į G-Procure serverį siunčiamas tik organizacijos pavadinimas ir laikotarpio pradžia. Planas nesiunčiamas.</p><div id="anBusena" hidden></div><div id="anRez"></div></section>';
    }
    var s = $("anOrg"), v = s.value; $("anOrgV").hidden = im.length < 2;
    s.innerHTML = im.map(function (o) { return '<option value="' + e(o.k) + '">' + e(o.pav) + "</option>"; }).join("");
    s.value = R ? R.org : a !== "ALL" ? a : v; if (s.selectedIndex < 0) s.selectedIndex = 0;
    if (R) { if (im.some(function (o) { return o.k === R.org; })) skaiciuok(); else R = null; piesk(); }
  }
  function isvalyk() { R = null; PAZ = {}; F = "nera"; VISI = false; if ($("anTurinys")) $("anTurinys").innerHTML = ""; }
  function eik() { M.eik(); var p = $("anPav"); if (p) { p.focus({ preventScroll: true }); $("anTurinys").scrollIntoView({ block: "center" }); } }

  function prijunk(a) {
    M = a;
    global.GP_IVYKIAI.veiksmai({ anRodyti: rodyti, anEik: eik, anItraukti: itraukti,
      anPazymeti: function (el) { if (el.checked) PAZ[el.value] = 1; else delete PAZ[el.value]; mygtukas(); },
      anFiltras: function (el) { F = el.dataset.f; VISI = false; piesk(); document.querySelector('#anRez [data-f="' + F + '"]').focus(); },
      anVisi: function () { VISI = true; piesk(); $("anAntr").focus(); },
      anVykdytojas: function (el) { R.savi = [el.dataset.v]; skaiciuok(); piesk(); $("anAntr").focus(); },
      anUzverti: function () { R = null; PAZ = {}; global.GP_BUSENA.slepk("#anBusena"); piesk(); document.querySelector('[data-veiksmas="anRodyti"]').focus(); } });
  }

  global.GP_ANKSCIAU = { prijunk: prijunk, atnaujink: atnaujink, isvalyk: isvalyk, rodyti: rodyti, gauk: gauk, vardas: vardas, eilute: eilute, grupuok: grupuok, irasas: irasas, nuoDatos: nuoDatos, PAUZE: PAUZE, MAX_PSL: MAX_PSL };
})(typeof window !== "undefined" ? window : this);
