/* ============================================================================
 * G-Procure  PP-plan/panasus-pirkimai.js   (window.GP_PANASUS)
 *
 * Panašūs VIENOS organizacijos pirkimai su artimomis datomis (2026-12-28, naudotojo užduotis): įrankis juos parodo, o žmogus
 * įrašo sprendimą - sujungti, vienas pirkimas dalimis ar palikti atskirus. Kelių organizacijų kandidatai - „Centralizavimas“ (modulyje).
 *
 * Panašūs: ta pati organizacija ir taikomas įstatymas, abu darbai arba abu ne darbai, ir
 *   - sutampa 5 pirmi BVPŽ skaitmenys, o pavadinimų panašumas >= 0,15 (kaip centralizavime), arba
 *   - sutampa 3 pirmi skaitmenys, o panašumas >= 0,3.
 * Bendri žodžiai („paslaugos“, „pirkimas“) nelyginami. Tarp gretimų pirkimų - ne daugiau kaip 180 dienų. Pirkimas be datos prijungiamas
 * prie panašiausios grupės ir tai pasakoma; dviejų grupių jis nesujungia.
 *
 * Sprendimas laikomas prie kiekvieno grupės pirkimo (panSprendimas, panPagrindas, panGrupe, panData), todėl lieka ir Excel faile.
 * panGrupe - grupės sudėtis (pirkimų Nr.): jai pasikeitus sprendimas nebegalioja tyliai - prašoma peržiūrėti.
 * Funkcijos nieko nesaugo ir nesiunčia; DI nenaudojama.
 * ========================================================================== */
(function (global) {
  "use strict";

  var DIENU = 180, ARTI = 90;
  var SPRENDIMAI = {
    sujungti: { pav: "Sujungti į vieną pirkimą", kas: "Vienas pirkimas be dalių." },
    dalys: { pav: "Vienas pirkimas, skaidomas į dalis", kas: "Tiekėjai gali siūlyti atskiroms dalims." },
    atskirai: { pav: "Palikti atskirus pirkimus", kas: "Įrašykite, kodėl nejungiama." }
  };
  var BENDRI = /^(paslaug|pirkim|darbai|darbu|preke|prekiu|isigij|teikim)/;

  function tekstas(s) { return String(s == null ? "" : s).replace(/\s+/g, " ").trim(); }
  function sk(p, n) { var s = String(p.bvpz == null ? "" : p.bvpz).replace(/\D/g, ""); return s.length >= n && !/^0+$/.test(s) ? s.slice(0, n) : null; }
  function panasumas(a, b) {
    var i = 0; if (!a.length || !b.length) return 0;
    a.forEach(function (x) { if (b.indexOf(x) >= 0) i++; });
    return i / (a.length + b.length - i);
  }
  /* Kiek dienų tarp dviejų pirkimų: lyginama ta pati data (sutarties, pirkimo, inicijavimo); jei bendros nėra - pirma turima. null - nežinoma */
  function dienos(a, b) {
    for (var i = 0; i < 3; i++) if (a.datos[i] && b.datos[i]) return Math.round(Math.abs(a.datos[i] - b.datos[i]) / 864e5);
    var x = data(a), y = data(b);
    return x && y ? Math.round(Math.abs(x - y) / 864e5) : null;
  }
  function data(e) { return e.datos[0] || e.datos[1] || e.datos[2] || null; }

  /* o: { zodziai(tekstas) -> [..], data(v) -> Date | null, teise(p) -> { kodas, law } | null, darbai(p), praleisti(p), siandien: Date }
     Grąžina { grupes, beBvpz: [p], ivykdyti: [p] }: beBvpz - palyginti negalima; ivykdyti - sutarties data jau praėjo, nelyginama. */
  function rask(procs, o) {
    var beBvpz = [], ivykdyti = [], el = [];
    (procs || []).forEach(function (p) {
      if (o.praleisti && o.praleisti(p)) return;
      var t = o.teise(p); if (!t) return;
      if (!sk(p, 3)) { beBvpz.push(p); return; }
      var sut = o.data(p.sutarciesData);
      if (sut && o.siandien && sut < o.siandien) { ivykdyti.push(p); return; }
      var z = {}; o.zodziai(p.objektas).forEach(function (x) { if (!BENDRI.test(x)) z[x] = 1; });
      el.push({ p: p, z: Object.keys(z), rib: t.kodas + "|" + t.law + "|" + (o.darbai(p) ? "d" : "p") + "|" + sk(p, 3),
        datos: [sut, o.data(p.pirkimoData), o.data(p.inicData)].map(function (d) { return d ? d.getTime() : null; }) });
    });
    function panasus(a, b) {
      if (a.rib !== b.rib) return 0;
      var s = panasumas(a.z, b.z), penki = sk(a.p, 5);
      return s >= (penki && penki === sk(b.p, 5) ? 0.15 : 0.3) ? s : 0;
    }
    var tevas = el.map(function (_, i) { return i; });
    function saknis(i) { while (tevas[i] !== i) i = tevas[i]; return i; }
    var i, j, d;
    for (i = 0; i < el.length; i++) for (j = i + 1; j < el.length; j++) {
      if (!panasus(el[i], el[j])) continue;
      d = dienos(el[i], el[j]);
      if (d !== null && d <= DIENU) tevas[saknis(j)] = saknis(i);
    }
    // be datos: prie vieno panašiausio pirkimo (pirmiausia - turinčio datą), kad tolimos grupės per jį nesusijungtų
    el.forEach(function (e, n) {
      if (data(e)) return;
      var ger = -1, balas = 0;
      el.forEach(function (x, m) {
        if (m === n) return;
        var s = panasus(e, x); if (s) s += data(x) ? 1 : 0;
        if (s > balas) { balas = s; ger = m; }
      });
      if (ger >= 0) tevas[saknis(n)] = saknis(ger);
    });
    var map = {}, eile = [];
    el.forEach(function (e, n) { var s = saknis(n); if (!map[s]) { map[s] = []; eile.push(s); } map[s].push(e); });
    var grupes = eile.map(function (s) { return map[s]; }).filter(function (a) { return a.length > 1; }).map(function (a) {
      a.sort(function (x, y) { return (data(x) || Infinity) - (data(y) || Infinity) || 0; });
      var tarpas = null, beDatos = a.filter(function (e) { return !data(e); }).length;
      for (var x = 0; x < a.length; x++) for (var y = x + 1; y < a.length; y++) { var t = dienos(a[x], a[y]); if (t !== null && (tarpas === null || t > tarpas)) tarpas = t; }
      var items = a.map(function (e) { return e.p; });
      var g = { items: items, imone: items[0].imone, bvpz3: sk(items[0], 3), dienos: tarpas, beDatos: beDatos,
        verte: items.reduce(function (r, p) { return r + (p.verte > 0 ? Math.round(p.verte * 100) : 0); }, 0) / 100,
        beVertes: items.filter(function (p) { return !(p.verte > 0); }).length, parasas: parasas(items) };
      g.id = "ps-" + String(items[0].id).replace(/[^\w-]/g, "");
      var b = busena(g); g.busena = b.busena; g.sprendimas = b.sprendimas; g.pagrindas = b.pagrindas; g.data = b.data;
      return g;
    });
    grupes.sort(function (x, y) { return (x.busena === "nuspresta") - (y.busena === "nuspresta") || y.verte - x.verte; });
    return { grupes: grupes, beBvpz: beBvpz, ivykdyti: ivykdyti };
  }

  /* Grupės sudėtis - pagal pirkimų Nr. (be jo - objektą): vidinis id importuojant Excel keičiasi */
  function parasas(items) { return items.map(function (p) { return tekstas(p.nr) || tekstas(p.objektas).slice(0, 60); }).sort().join("; ").slice(0, 4000); }
  /* „nuspresta“ - visi grupės pirkimai turi tą patį sprendimą dėl būtent šios sudėties; „pasikeite“ - sprendimas buvo, bet grupė kita */
  function busena(g) {
    var su = g.items.filter(function (p) { return SPRENDIMAI[p.panSprendimas]; });
    if (!su.length) return { busena: "nera", sprendimas: null, pagrindas: "", data: "" };
    var a = su[0], sutampa = su.length === g.items.length && su.every(function (p) { return p.panSprendimas === a.panSprendimas && p.panGrupe === g.parasas; });
    return { busena: sutampa ? "nuspresta" : "pasikeite", sprendimas: a.panSprendimas, pagrindas: tekstas(a.panPagrindas), data: tekstas(a.panData) };
  }
  /* Įrašo sprendimą į grupės pirkimus (tikrus plano įrašus pagal id). Grąžina klaidos tekstą arba null. */
  function irasyk(procs, g, sprendimas, pagrindas, diena) {
    if (!SPRENDIMAI[sprendimas]) return { laukas: "sprendimas", tekstas: "Pasirinkite sprendimą." };
    var t = tekstas(pagrindas).slice(0, 500);
    if (sprendimas === "atskirai" && t.length < 3) return { laukas: "pagrindas", tekstas: "Įrašykite, kodėl pirkimai lieka atskiri." };
    nariai(procs, g).forEach(function (p) { p.panSprendimas = sprendimas; p.panPagrindas = t; p.panGrupe = g.parasas; p.panData = diena; });
    return null;
  }
  function nariai(procs, g) { return procs.filter(function (p) { return g.items.some(function (x) { return x.id === p.id; }); }); }
  function pasalink(procs) { procs.forEach(function (p) { delete p.panSprendimas; delete p.panPagrindas; delete p.panGrupe; delete p.panData; }); }
  /* Pirkimai su sprendimu, kurių grupės nebėra (pakeista data, pavadinimas ar pašalintas kitas pirkimas) */
  function likuciai(procs, r) {
    var yra = {}; r.grupes.forEach(function (g) { g.items.forEach(function (p) { yra[p.id] = 1; }); });
    return procs.filter(function (p) { return SPRENDIMAI[p.panSprendimas] && !yra[p.id]; });
  }
  /* Įrašas iš saugyklos, kopijos ar Excel: sprendimas - kodas arba jo pavadinimas; neatpažintas - ne sprendimas */
  function normalizuok(p) {
    if (p.panSprendimas != null) {
      var t = tekstas(p.panSprendimas), k = Object.keys(SPRENDIMAI).filter(function (x) { return x === t || SPRENDIMAI[x].pav.toLowerCase() === t.toLowerCase(); })[0];
      if (k) p.panSprendimas = k; else delete p.panSprendimas;
    }
    ["panPagrindas", "panGrupe", "panData"].forEach(function (x) { if (p[x] != null) p[x] = tekstas(p[x]).slice(0, x === "panGrupe" ? 4000 : 500); });
    return p;
  }

  /* ---------- vaizdas ---------- */
  function datuTekstas(g) {
    var t = g.dienos === null ? "datų palyginti negalima" : g.dienos <= ARTI ? "datos per " + ARTI + " d." : g.dienos <= DIENU ? "datos per " + DIENU + " d." : "datos per " + g.dienos + " d.";
    return t + (g.beDatos && g.dienos !== null ? ", be datos: " + g.beDatos : "");
  }
  /* c: { esc, eur, pirkSk, data(p), padalinys(p), imone(kodas), verte(g) -> tekstas apie vertės skaičiavimą, redaguojama: id | null,
     klaida: { id, laukas, tekstas } | null, juodrasciai: { id: { sprendimas, pagrindas } } - dar neįrašyta įvestis, kad perpiešiant nedingtų } */
  function korteleHtml(g, c) {
    var e = c.esc, sp = SPRENDIMAI[g.sprendimas], forma = g.busena !== "nuspresta" || c.redaguojama === g.id, kl = c.klaida && c.klaida.id === g.id ? c.klaida : null;
    var ivestis = (c.juodrasciai || {})[g.id] || { sprendimas: g.busena === "nuspresta" ? g.sprendimas : "", pagrindas: g.pagrindas };
    return '<div class="card pan-kort" id="' + e(g.id) + '" tabindex="-1">'
      + '<div class="split"><h4 style="margin:0">' + e(tekstas(g.items[0].objektas).slice(0, 70)) + " ir dar " + (g.items.length - 1) + "</h4>"
      + '<span class="badge ' + (g.dienos !== null && g.dienos <= ARTI ? "green" : g.dienos === null ? "gray" : "yellow") + '">' + e(datuTekstas(g)) + "</span>"
      + '<div class="split-end"><strong>' + e(c.eur(g.verte)) + "</strong>" + (g.beVertes ? ' <span class="muted">be vertės: ' + g.beVertes + "</span>" : "") + "</div></div>"
      + '<div class="muted" style="margin-top:4px">' + e(c.imone(g.imone)) + " · " + e(c.pirkSk(g.items.length)) + " · BVPŽ grupė " + e(g.bvpz3) + "</div>"
      + '<div class="table-wrap" style="margin-top:10px"><table style="min-width:auto;font-size:12px"><thead><tr><th>Nr.</th><th>Objektas</th><th>Padalinys</th><th>Vertė</th><th>BVPŽ</th><th>Data</th></tr></thead><tbody>'
      + g.items.map(function (p) { return "<tr><td>" + e(p.nr || "") + "</td><td>" + e(p.objektas || "") + "</td><td>" + e(p.padalinys || p.iniciatorius || "-") + "</td><td>" + e(p.verte > 0 ? c.eur(p.verte) : "nenurodyta")
          + '</td><td style="font-variant-numeric:tabular-nums">' + e(String(p.bvpz || "").slice(0, 14)) + "</td><td>" + e(c.data(p)) + "</td></tr>"; }).join("")
      + "</tbody></table></div>"
      + '<div class="hint" style="margin-top:10px">' + e(c.verte(g)) + "</div>"
      + (g.busena === "pasikeite" ? '<div class="alert warn" style="margin:10px 0 0"><div class="alert-body">Ankstesnis sprendimas - „' + e(sp.pav) + "“" + (g.pagrindas ? " (" + e(g.pagrindas) + ")" : "") + ". Nuo tada panašių pirkimų sudėtis pasikeitė, todėl nuspręskite iš naujo.</div></div>" : "")
      + (forma ? formaHtml(g, c, ivestis, kl) : '<div class="pan-spr"><div><strong>Sprendimas: ' + e(sp.pav) + "</strong>" + (g.data ? ' <span class="muted">' + e(g.data) + "</span>" : "")
          + (g.pagrindas ? "<div>" + e(g.pagrindas) + "</div>" : "") + '</div><div class="split"><button type="button" class="btn secondary sm" data-veiksmas="panKeisti" data-id="' + e(g.id) + '">Keisti</button>'
          + '<button type="button" class="btn ghost sm" data-veiksmas="panSalinti" data-id="' + e(g.id) + '">Pašalinti sprendimą</button></div></div>')
      + "</div>";
  }
  function formaHtml(g, c, v, kl) {
    var e = c.esc, id = e(g.id);
    return '<fieldset class="pan-forma"' + (kl && kl.laukas === "sprendimas" ? ' aria-describedby="' + id + '-kl"' : "") + "><legend>Jūsų sprendimas</legend>"
      + Object.keys(SPRENDIMAI).map(function (k) { return '<label class="pan-var"><input type="radio" name="' + id + '-s" value="' + k + '"' + (v.sprendimas === k ? " checked" : "") + "><span><strong>" + SPRENDIMAI[k].pav + '</strong><span class="muted">' + SPRENDIMAI[k].kas + "</span></span></label>"; }).join("")
      + '<label for="' + id + '-p">Priežastis (būtina paliekant atskirus)</label><input type="text" id="' + id + '-p" maxlength="500" autocomplete="off" placeholder="pvz., skiriasi techniniai reikalavimai ir tiekėjai" value="' + e(v.pagrindas) + '"'
      + (kl ? ' aria-describedby="' + id + '-kl"' + (kl.laukas === "pagrindas" ? ' aria-invalid="true"' : "") : "") + ">"
      + '<div class="pan-kl" id="' + id + '-kl" role="alert">' + (kl ? e(kl.tekstas) : "") + "</div>"
      + '<div class="split"><button type="button" class="btn sm" data-veiksmas="panIrasyti" data-id="' + id + '">Įrašyti sprendimą</button>'
      + (g.busena === "nuspresta" ? '<button type="button" class="btn ghost sm" data-veiksmas="panAtsaukti" data-id="' + id + '">Atšaukti</button>' : "") + "</div></fieldset>";
  }
  function html(r, c) {
    var liko = r.grupes.filter(function (g) { return g.busena !== "nuspresta"; }).length, e = c.esc;
    var past = [];
    if (r.beBvpz.length) past.push("be BVPŽ kodo - " + c.pirkSk(r.beBvpz.length));
    if (r.ivykdyti.length) past.push("sutarties data jau praėjo - " + c.pirkSk(r.ivykdyti.length));
    var h = r.grupes.length ? '<p class="pan-sant">Panašių pirkimų grupių: <strong>' + r.grupes.length + "</strong>, be sprendimo: <strong>" + liko + "</strong>. Įrašytas sprendimas plano eilučių nesujungia - jas pakeisite pirkimų sąraše.</p>"
      : '<div class="empty">Panašių pirkimų su artimomis datomis nerasta.</div>';
    if (past.length) h += '<p class="muted">Nepalyginta: ' + e(past.join("; ")) + ".</p>";
    if (c.likuciai.length) h += '<div class="alert info"><div class="alert-body">Sprendimas įrašytas, bet panašių pirkimų su artima data nebėra: ' + e(c.likuciai.slice(0, 5).map(function (p) { return tekstas(p.nr) || tekstas(p.objektas).slice(0, 40); }).join("; ")) + (c.likuciai.length > 5 ? " ir dar " + (c.likuciai.length - 5) : "")
      + '. <button type="button" class="btn ghost sm" data-veiksmas="panValyti">Pašalinti šiuos sprendimus</button></div></div>';
    return h + r.grupes.map(function (g) { return korteleHtml(g, c); }).join("");
  }

  global.GP_PANASUS = { rask: rask, panasumas: panasumas, irasyk: irasyk, pasalink: pasalink, nariai: nariai, likuciai: likuciai, normalizuok: normalizuok, html: html, datuTekstas: datuTekstas, SPRENDIMAI: SPRENDIMAI, DIENU: DIENU };
})(typeof window !== "undefined" ? window : this);
