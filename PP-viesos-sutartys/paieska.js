/* ============================================================================
 * G-Procure  PP-viesos-sutartys/paieska.js   (window.GP_SUTARCIU_PAIESKA)
 * Viešų sutarčių ir tiekėjų paieška (2027-01-01). Duomenys - G-Procure serverio sutarčių bazė (VDA ir VPT failai) per
 * shared/viesos-sutartys.js: paieska, imone, siulymai, juridinis. Be DI; nieko nesaugo; tik paskelbti faktai, be tiekėjų vertinimų.
 * Būsena - nuorodos dalyje po „#“ (į serverį su puslapio užklausa nesiunčiama): #q=...&t=<tiekėjas>&p=<pirkėjas>&cpv=... arba #imone=<kodas>.
 * ========================================================================== */
(function (global) {
  "use strict";
  var doc = global.document, V = global.GP_VIESOS_SUTARTYS, B = global.GP_BUSENA;
  var O = {};                       // testams: { fetch }
  var CSV_RIBA = 2000, CSV_PSL = 500, PSL = 25;
  var PASIRINKTA = { tiekejas: null, pirkejas: null };    // { kodas, pav }
  var REZ = null, EILE = 0, CPV = null;

  function $(id) { return doc.getElementById(id); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function sk(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00A0"); }
  function eur(n) { if (n == null) return "nenurodyta"; var d = Math.round(n * 100) % 100; return sk(Math.floor(Math.round(n * 100) / 100)) + (d ? "," + (d < 10 ? "0" : "") + d : "") + "\u00A0Eur"; }
  function trumpai(n) { return n >= 1e9 ? (n / 1e9).toFixed(2).replace(".", ",") + "\u00A0mlrd. Eur" : n >= 1e6 ? (n / 1e6).toFixed(1).replace(".", ",") + "\u00A0mln. Eur" : eur(Math.round(n)); }
  function kiek(n, v, d, k) { var p = n % 100, x = n % 10; return sk(n) + " " + (x === 1 && p !== 11 ? v : x === 0 || (p > 10 && p < 20) ? k : d); }
  function sutarciu(n) { return kiek(n, "sutartis", "sutartys", "sutarčių"); }

  /* Įmonės pavadinimas ekrane: trumpa teisinė forma ir lietuviškos kabutės (CSV - kaip šaltinyje) */
  var FORMOS = [["uždaroji akcinė bendrovė", "UAB"], ["akcinė bendrovė", "AB"], ["viešoji įstaiga", "VšĮ"], ["mažoji bendrija", "MB"], ["valstybės įmonė", "VĮ"], ["savivaldybės įmonė", "SĮ"]];
  function pavad(p) {
    p = String(p || "");
    FORMOS.forEach(function (f) { p = p.replace(new RegExp("(^|[\\s,\"„“”'])" + f[0] + "(?![\\p{L}])", "iu"), function (m, a) { return a + f[1]; }); });
    return p.replace(/["„“”]([^"„“”]+)["“”]/g, function (m, a) { return "„" + a + "“"; }).replace(/(^|\s)'([^']+)'(?=\s|,|$)/g, function (m, a, b) { return a + "„" + b + "“"; });
  }

  /* ---------- sąlygos <-> nuoroda ---------- */
  var RAKTAI = { q: "zodziai", t: "tiekejas", p: "pirkejas", cpv: "cpv", nuo: "nuo", iki: "iki", vn: "verteNuo", vi: "verteIki", z: "zodines" };
  function iNuoroda(s) {
    var u = new URLSearchParams();
    Object.keys(RAKTAI).forEach(function (k) { var v = s[RAKTAI[k]]; if (v) u.set(k, v === true ? "1" : String(v)); });
    return "#" + u.toString();
  }
  function tikraData(s) { var d = /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(s + "T00:00:00Z") : null; return d && !isNaN(d) && d.toISOString().slice(0, 10) === s ? s : null; }
  function isNuorodos(h) {
    var u = new URLSearchParams(String(h || "").replace(/^#/, "")), s = {}, im = u.get("imone");
    if (im) return /^\d{7,9}$/.test(im) ? { imone: im } : null;
    var q = (u.get("q") || "").replace(/\s+/g, " ").trim().slice(0, 120);
    if (q.length > 1) s.zodziai = q;
    ["t", "p"].forEach(function (k) { if (/^\d{7,9}$/.test(u.get(k) || "")) s[RAKTAI[k]] = u.get(k); });
    if (/^\d{2,8}$/.test(u.get("cpv") || "")) s.cpv = u.get("cpv");
    ["nuo", "iki"].forEach(function (k) { if (tikraData(u.get(k) || "")) s[k] = u.get(k); });
    ["vn", "vi"].forEach(function (k) { var n = Number(u.get(k)); if (n > 0 && n < 1e11) s[RAKTAI[k]] = n; });
    if (u.get("z") === "1") s.zodines = true;
    return s.zodziai || s.tiekejas || s.pirkejas || s.cpv ? { salygos: s } : null;
  }
  function klaidaPrie(t, ids) {
    ["vsZodziai", "vsTiekejas", "vsPirkejas", "vsCpv", "vsNuo", "vsIki", "vsVerteNuo", "vsVerteIki"].forEach(function (i) { var e = $(i); if ((ids || []).indexOf(i) >= 0) { e.setAttribute("aria-invalid", "true"); e.setAttribute("aria-describedby", "vsKlaida"); } else { e.removeAttribute("aria-invalid"); e.removeAttribute("aria-describedby"); } });
    $("vsKlaida").textContent = t || ""; $("vsKlaida").hidden = !t;
    if (t && ids && ids[0]) { if ($("vsDaugiau").contains($(ids[0]))) $("vsDaugiau").open = true; $(ids[0]).focus(); }
  }
  /* Formos sąlygos arba null (klaida parodyta prie lauko). Įmonė - tik pasirinkta iš sąrašo arba kodas: tekstas be pasirinkimo nepraleidžiamas tylomis. */
  function isFormos() {
    var s = {}, t = $("vsZodziai").value.replace(/\s+/g, " ").trim(), c = $("vsCpv").value.trim().replace(/-\d$/, "").replace(/\s/g, "");
    if (t && t.length < 2) return klaidaPrie("Objektui aprašyti reikia bent dviejų raidžių.", ["vsZodziai"]), null;
    if (t) s.zodziai = t;
    var im = { tiekejas: "vsTiekejas", pirkejas: "vsPirkejas" };
    for (var k in im) {
      var v = $(im[k]).value.trim();
      if (!v) { PASIRINKTA[k] = null; continue; }
      if (/^\d{7,9}$/.test(v)) s[k] = v;
      else if (PASIRINKTA[k] && PASIRINKTA[k].pav === v) s[k] = PASIRINKTA[k].kodas;
      else return klaidaPrie((k === "tiekejas" ? "Tiekėją" : "Pirkimo vykdytoją") + " pasirinkite iš siūlomo sąrašo arba įrašykite įmonės kodą.", [im[k]]), null;
    }
    if (c) { if (!/^\d{2,8}$/.test(c)) return klaidaPrie("BVPŽ kodas ar jo pradžia - 2-8 skaitmenys, pvz., 3117.", ["vsCpv"]), null; s.cpv = c; }
    if (!s.zodziai && !s.tiekejas && !s.pirkejas && !s.cpv) return klaidaPrie("Įrašykite bent vieną: objektą, tiekėją, pirkimo vykdytoją arba BVPŽ kodą.", ["vsZodziai"]), null;
    ["nuo", "iki"].forEach(function (d) { var x = $(d === "nuo" ? "vsNuo" : "vsIki").value; if (x) s[d] = x; });
    if (s.nuo && s.iki && s.nuo > s.iki) return klaidaPrie("Data „nuo“ vėlesnė už datą „iki“.", ["vsNuo", "vsIki"]), null;
    var vv = { verteNuo: "vsVerteNuo", verteIki: "vsVerteIki" };
    for (var w in vv) { var z = $(vv[w]).value.trim(); if (!z) continue; var n = global.GP_MONEY.parseEUR(z); if (!(n > 0 && n < 1e11)) return klaidaPrie("Vertės „" + z + "“ atpažinti nepavyko - įrašykite sumą eurais, pvz., 50 000.", [vv[w]]), null; s[w] = Math.round(n * 100) / 100; }
    if (s.verteNuo && s.verteIki && s.verteNuo > s.verteIki) return klaidaPrie("Vertė „nuo“ didesnė už vertę „iki“.", ["vsVerteNuo", "vsVerteIki"]), null;
    if ($("vsZodines").checked) s.zodines = true;
    klaidaPrie("");
    return s;
  }
  function iForma(s) {
    $("vsZodziai").value = s.zodziai || ""; $("vsCpv").value = s.cpv || ""; $("vsNuo").value = s.nuo || ""; $("vsIki").value = s.iki || "";
    $("vsVerteNuo").value = s.verteNuo ? String(s.verteNuo).replace(".", ",") : ""; $("vsVerteIki").value = s.verteIki ? String(s.verteIki).replace(".", ",") : ""; $("vsZodines").checked = !!s.zodines;
    ["tiekejas", "pirkejas"].forEach(function (k) {
      var l = $(k === "tiekejas" ? "vsTiekejas" : "vsPirkejas"), x = PASIRINKTA[k];
      if (!s[k]) { l.value = ""; PASIRINKTA[k] = null; } else if (x && x.kodas === s[k]) l.value = x.pav; else { PASIRINKTA[k] = null; l.value = s[k]; }
    });
    if (s.nuo || s.iki || s.verteNuo || s.verteIki || s.zodines) $("vsDaugiau").open = true;
    klaidaPrie("");
  }

  /* ---------- įmonių siūlymai rašant ---------- */
  var SIUL = { laikas: null, eil: 0, sar: [], nr: -1 };
  function laukoKas(el) { return el.closest(".vs-imone").getAttribute("data-kas"); }
  function siulSar(el) { return $(el.id + "S"); }
  function uzverk(el) { clearTimeout(SIUL.laikas); SIUL.eil++; var u = siulSar(el); u.hidden = true; el.setAttribute("aria-expanded", "false"); el.removeAttribute("aria-activedescendant"); SIUL.sar = []; SIUL.nr = -1; }
  function pieskSiul(el, zinute) {
    var u = siulSar(el);
    u.innerHTML = zinute ? '<li class="vs-siul-n" role="option" aria-disabled="true" aria-selected="false">' + esc(zinute) + "</li>" : SIUL.sar.map(function (x, i) {
      return '<li role="option" id="' + u.id + i + '" data-nr="' + i + '" data-veiksmas="vsPasirink" aria-selected="' + (i === SIUL.nr) + '">' + esc(pavad(x.pav)) + "<small>" + esc(x.kodas) + " · " + sutarciu(x.n) + "</small></li>"; }).join("");
    u.hidden = false; el.setAttribute("aria-expanded", "true");
    if (SIUL.nr >= 0) { el.setAttribute("aria-activedescendant", u.id + SIUL.nr); var a = $(u.id + SIUL.nr); if (a && a.scrollIntoView) a.scrollIntoView({ block: "nearest" }); } else el.removeAttribute("aria-activedescendant");
  }
  function siulyk(el) {
    var t = el.value.trim(), mano = ++SIUL.eil;
    if (t.length < 2) { uzverk(el); return Promise.resolve(); }
    return V.siulymai(t, laukoKas(el), { fetch: O.fetch }).then(function (r) {
      if (mano !== SIUL.eil) return;
      SIUL.nr = -1; SIUL.sar = r.ok ? r.imones : [];
      pieskSiul(el, !r.ok ? "Siūlymų gauti nepavyko - įrašykite įmonės kodą." : !r.imones.length ? "Tokios įmonės tarp viešų sutarčių nerasta." : "");
    });
  }
  function pasirink(el, i) { var x = SIUL.sar[i]; if (!x) return; PASIRINKTA[laukoKas(el)] = { kodas: x.kodas, pav: pavad(x.pav) }; el.value = pavad(x.pav); uzverk(el); klaidaPrie(""); }

  /* ---------- vaizdas ---------- */
  function imNuoroda(x, be) {
    if (!x) return '<span class="vs-uz">nenurodyta</span>';
    if (!x.kodas) return '<span class="vs-uz">' + (x.paslepta === "asmens-vardu" ? "įmonė, pavadinta asmens vardu" : x.paslepta === "fizinis" ? "fizinis asmuo" : "tiekėjas nenurodytas") + "</span>";
    return '<a href="#imone=' + esc(x.kodas) + '">' + esc(pavad(x.pav)) + "</a>" + (be ? "" : '<span class="vs-sub">' + esc(x.kodas) + "</span>");
  }
  function plytele(p, v, n) { return '<div class="vs-pl"><dt>' + esc(p) + "</dt><dd>" + esc(v) + "</dd>" + (n ? "<dd>" + esc(n) + "</dd>" : "") + "</div>"; }
  function metuLentele(m, pav) {
    if (m.length < 2) return "";
    var mx = Math.max.apply(null, m.map(function (x) { return x.suma; })) || 1, dabar = Number(global.GP_WORKDAYS.siandien().slice(0, 4));
    return '<section class="vs-kort"><h3>' + esc(pav) + '</h3><table><thead><tr><th scope="col">Metai</th><th scope="col" class="vs-d">Sutarčių</th><th scope="col" class="vs-d">Vertė</th><td class="vs-juosta"></td></tr></thead><tbody>' +
      m.slice(-10).map(function (x) { return "<tr><td>" + x.metai + (x.metai === dabar ? '<span class="vs-sub">dar nesibaigę</span>' : "") + '</td><td class="vs-d">' + sk(x.n) + '</td><td class="vs-d">' + trumpai(x.suma) + '</td><td class="vs-juosta" aria-hidden="true">' + (x.suma ? '<span style="width:' + Math.max(1, Math.round(x.suma / mx * 100)) + '%"></span>' : "") + "</td></tr>"; }).join("") + "</tbody></table></section>";
  }
  function imoniuLentele(sar, pav, uz) {
    if (!sar.length) return "";
    return '<section class="vs-kort"><h3>' + esc(pav) + "</h3>" + (uz ? '<p class="vs-uz">' + esc(uz) + "</p>" : "") + '<table><thead><tr><th scope="col">Įmonė</th><th scope="col" class="vs-d">Sutarčių</th><th scope="col" class="vs-d">Vertė</th></tr></thead><tbody>' +
      sar.map(function (x) { return "<tr><td>" + imNuoroda(x) + '</td><td class="vs-d">' + sk(x.n) + '</td><td class="vs-d">' + trumpai(x.suma) + "</td></tr>"; }).join("") + "</tbody></table></section>";
  }
  /* „Rengti pakeitimą“ - tik rašytinei grupės įmonės sutarčiai su numeriu: tokias turi pakeitimų dalies sąrašas (PP-sutartys/is-paieskos.js). */
  function pakeitimoNuoroda(x) {
    var k = x.pirkejas && String(x.pirkejas.kodas || ""), G = global.GP_ORG;
    if (!k || !x.nr || x.zodine || !G || !G.ORGANIZACIJOS.some(function (o) { return o.jarKodas === k && (o.rezimasTiketinas === "PI" || o.rezimasTiketinas === "VPI"); })) return null;
    var u = new URLSearchParams(); u.set("sutartis", x.nr); u.set("pirkejas", k); if (x.sudaryta) u.set("sudaryta", x.sudaryta);
    return "../PP-sutartys/index.html#" + u.toString();
  }
  function sutEil(x) {
    var pk = pakeitimoNuoroda(x);
    var zym = (x.zodine ? ' <span class="vs-zyme vs-zyme--pilka">žodinė</span>' : "") + (x.pagalPaskyra ? ' <span class="vs-zyme vs-zyme--pilka">pirkėjas - pagal CVP IS paskyrą</span>' : "");
    var t = x.tiekejai.length ? x.tiekejai.slice(0, 4).map(function (y) { return "<div>" + imNuoroda(y, true) + "</div>"; }).join("") + (x.tiekejai.length > 4 ? '<span class="vs-sub">ir dar ' + (x.tiekejai.length - 4) + "</span>" : "") : '<span class="vs-uz">šaltinis dar nenurodo</span>';
    return "<tr><td><b>" + esc(x.pav || "be pavadinimo") + "</b>" + zym + '<span class="vs-sub">' + [x.nr ? "Nr. " + esc(x.nr) : "", x.pirkimoNr ? "pirkimas " + esc(x.pirkimoNr) : "", x.cpv.length ? "BVPŽ " + esc(x.cpv.join(", ")) : ""].filter(Boolean).join(" · ") + "</span>" +
      (pk ? '<a class="vs-pakeisti" href="' + esc(pk) + '" aria-label="Rengti pakeitimą: sutartis Nr. ' + esc(x.nr) + '">Rengti pakeitimą</a>' : "") + "</td><td>" + imNuoroda(x.pirkejas, true) +
      "</td><td>" + t + '</td><td class="vs-d">' + (x.verte == null ? "nenurodyta" : eur(x.verte)) + (x.abejotina ? '<br><span class="vs-zyme">galima įvedimo klaida</span>' : "") + "</td><td>" + esc(x.sudaryta || "-") + (x.galioja ? '<span class="vs-sub">iki ' + esc(x.galioja) + "</span>" : "") + "</td></tr>";
  }
  function sutLentele(sar) {
    return '<div class="vs-slinkti" tabindex="0" role="region" aria-label="Sutarčių lentelė"><table class="vs-sut-l"><thead><tr><th scope="col" class="vs-s-pav">Sutartis</th><th scope="col">Pirkimo vykdytojas</th><th scope="col">Tiekėjas</th><th scope="col" class="vs-d vs-s-v">Vertė</th><th scope="col" class="vs-s-data">Sudaryta</th></tr></thead><tbody id="vsEil">' +
      sar.map(sutEil).join("") + "</tbody></table></div>";
  }
  function kilme(r) { var t = V.kilmesTekstas(r.saltiniai); return (t ? '<p class="vs-uz">' + esc(t) + "</p>" : "") + (r.meta && r.meta.pasenusi ? '<p class="vs-uz">Bazė seniai neatnaujinta - naujausių sutarčių čia gali nebūti.</p>' : ""); }
  var VERTES_PASTABA = "Vertės - tokios, kokios paskelbtos (dažniausiai su PVM). Tai sutarčių vertės, ne sumokėtos sumos.";

  function pieskRez(r, s) {
    REZ = { r: r, s: s, psl: 0 };
    if (!r.viso) {
      $("vsTurinys").innerHTML = '<section class="vs-kort vs-tuscia"><h2 tabindex="-1" id="vsAntraste">Tokių sutarčių nerasta</h2><p>Pabandykite mažiau žodžių arba kitą jų formą, praplėskite datas ar vertę' + (s.zodines ? "" : ", įtraukite žodines sutartis") + '.</p><div id="vsGal"></div>' + kilme(r) + "</section>";
      if (s.zodziai) galImone(s.zodziai, EILE);
      return;
    }
    var v = r.suvestine, past = [VERTES_PASTABA];
    if (v && v.abejotinuVerciu) past.push("Į sumą ir medianą neįskaičiuota: " + sutarciu(v.abejotinuVerciu) + " su tikėtina vertės įvedimo klaida. Sąraše jos pažymėtos.");
    if (v && v.beTiekejo) past.push(sutarciu(v.beTiekejo) + " be tiekėjo: šaltinis jo dar nenurodo.");
    if (v && v.tiekejai.length) past.push("Kelių tiekėjų sutarties vertė priskiriama kiekvienam iš jų visa, nes dalys neskelbiamos.");
    $("vsTurinys").innerHTML = '<section class="vs-kort"><div class="vs-virsus"><div><h2 tabindex="-1" id="vsAntraste">' + (r.apribota ? "Daugiau kaip " : "Rasta: ") + sutarciu(r.viso) + "</h2>" +
      (r.apribota ? '<p class="vs-uz">Suvestinė apima ' + sk(r.viso) + " naujausių sutarčių. Patikslinkite sąlygas, kad apimtų visas.</p>" : "") + '</div><div class="vs-mygt"><button type="button" class="vs-btn" data-veiksmas="vsNuoroda">Kopijuoti nuorodą</button><button type="button" class="vs-btn" id="vsCsv" data-veiksmas="vsAtsisiusti">Atsisiųsti (CSV)</button></div></div>' +
      (v ? '<dl class="vs-pls">' + plytele("Bendra vertė", trumpai(v.suma), v.nuo && v.iki ? v.nuo + " - " + v.iki : "") + plytele("Vidurinė vertė (mediana)", v.mediana == null ? "-" : eur(Math.round(v.mediana)), v.q1 != null ? "pusė sutarčių - " + eur(Math.round(v.q1)) + " - " + eur(Math.round(v.q3)) : "") +
        plytele("Tiekėjų", sk(v.tiekeju)) + plytele("Pirkimo vykdytojų", sk(v.pirkeju)) + "</dl>" : "") + '<ul class="vs-past">' + past.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" + kilme(r) + "</section>" +
      (v ? '<div class="vs-du">' + (s.tiekejas ? "" : imoniuLentele(v.tiekejai, v.tiekeju > v.tiekejai.length ? "Tiekėjai: " + v.tiekejai.length + " didžiausių pagal vertę" : "Tiekėjai")) + (s.pirkejas ? "" : imoniuLentele(v.pirkejai, v.pirkeju > v.pirkejai.length ? "Pirkimo vykdytojai: " + v.pirkejai.length + " didžiausių pagal vertę" : "Pirkimo vykdytojai")) + metuLentele(v.metai, "Sutartys pagal metus") + "</div>" : "") +
      '<section class="vs-kort"><h2>Sutartys, naujausios pirmos</h2>' + sutLentele(r.sutartys) + '<div class="vs-mygt" id="vsDar"></div></section>';
    pieskDar();
  }
  /* Į objekto lauką įrašytas įmonės pavadinimas („Elmova“): vietoj tuščio atsakymo pasiūloma ta įmonė. Nepavykus - lieka tik „nerasta“. */
  function galImone(t, mano) {
    return Promise.all(["tiekejas", "pirkejas"].map(function (k) { return V.siulymai(t, k, { fetch: O.fetch }); })).then(function (rr) {
      var e = $("vsGal"), sar = [], buvo = {}; if (mano !== EILE || !e) return;
      rr.forEach(function (r) { (r.ok ? r.imones : []).forEach(function (x) { if (!buvo[x.kodas]) { buvo[x.kodas] = x; sar.push(x); } else buvo[x.kodas].n = Math.max(buvo[x.kodas].n, x.n); }); });
      sar.sort(function (a, b) { return b.n - a.n; });
      if (sar.length) e.innerHTML = "<p><b>Gal ieškote įmonės?</b> Jos sutartys:</p><ul class=\"vs-past\">" + sar.slice(0, 5).map(function (x) { return "<li>" + imNuoroda(x, true) + " · " + esc(x.kodas) + "</li>"; }).join("") + "</ul>";
    });
  }
  function pieskDar() {
    var yra = $("vsEil").rows.length;
    $("vsDar").innerHTML = yra < REZ.r.viso && REZ.psl < 800 ? '<button type="button" class="vs-btn" data-veiksmas="vsDaugiauEil">Rodyti dar ' + Math.min(PSL, REZ.r.viso - yra) + '</button><span class="vs-uz">Rodoma ' + sk(yra) + " iš " + sk(REZ.r.viso) + "</span>" : "";
  }

  function pieskImone(r) {
    REZ = null;
    var h;
    if (!r.rasta || r.paslepta) h = '<section class="vs-kort vs-tuscia"><h2 tabindex="-1" id="vsAntraste">' + (r.paslepta ? "Įmonė pavadinta asmens vardu" : "Įmonės kodu " + esc(r.kodas) + " viešų sutarčių nerasta") + "</h2><p>" + (r.paslepta ? "Tokių įmonių sutarčių suvestinė nerodoma, kad nebūtų telkiami asmens duomenys." : "Patikrinkite kodą. Fizinių asmenų ir užsienio įmonių kodų šaltinis dažnai nenurodo.") + "</p>" + kilme(r) + "</section>";
    else {
      h = '<section class="vs-kort"><div class="vs-virsus"><div><h2 tabindex="-1" id="vsAntraste">' + esc(pavad(r.pav) || r.kodas) + '</h2><p class="vs-uz">Įmonės kodas ' + esc(r.kodas) + ' · <span id="vsStatusas" role="status">teisinis statusas tikrinamas...</span></p></div><div class="vs-mygt"><button type="button" class="vs-btn" data-veiksmas="vsNuoroda">Kopijuoti nuorodą</button><a class="vs-btn" href="' + esc(V.JAR_PAIESKA) + '" target="_blank" rel="noopener">Registrų centro paieška</a></div></div>' +
        '<ul class="vs-past"><li>' + VERTES_PASTABA + "</li><li>Suvestinėje - ir žodinės sutartys; sutarčių pakeitimai neįskaičiuojami. Tikėtinos įvedimo klaidos į sumas neįtrauktos.</li></ul>" + kilme(r) + "</section>" +
        dalis(r, r.tiekejas, "tiekejas", "Kaip tiekėjas", "Pirkimo vykdytojai", "t") + dalis(r, r.pirkejas, "pirkejas", "Kaip pirkimo vykdytojas", "Tiekėjai", "p");
    }
    $("vsTurinys").innerHTML = h;
  }
  function dalis(r, d, kas, pav, kitu, rk) {
    if (!d) return "";
    var gr = d.grupes.length ? '<section class="vs-kort"><h3>Ką ' + (kas === "tiekejas" ? "tiekia" : "perka") + ': didžiausios BVPŽ grupės</h3><table><thead><tr><th scope="col">BVPŽ grupė</th><th scope="col" class="vs-d">Sutarčių</th><th scope="col" class="vs-d">Vertė</th></tr></thead><tbody>' +
      d.grupes.map(function (g) { return '<tr><td><a href="#' + rk + "=" + esc(r.kodas) + "&cpv=" + g.grupe + '">' + g.grupe + '</a> <span data-cpv="' + g.grupe + '"></span></td><td class="vs-d">' + sk(g.n) + '</td><td class="vs-d">' + trumpai(g.suma) + "</td></tr>"; }).join("") + "</tbody></table></section>" : "";
    var did = kas === "tiekejas" && d.didziausioDalis && d.kiti[0] ? Math.round(d.didziausioDalis * 100) + " %" : "";
    return '<section class="vs-kort"><div class="vs-virsus"><div><h2>' + pav + '</h2></div><div class="vs-mygt"><a class="vs-btn" href="#' + rk + "=" + esc(r.kodas) + '">Visos rašytinės sutartys</a></div></div><dl class="vs-pls">' + plytele("Sutarčių", sk(d.n)) + plytele("Bendra vertė", trumpai(d.suma)) + plytele(kas === "tiekejas" ? "Pirkimo vykdytojų" : "Tiekėjų", sk(d.kituViso)) +
      (did ? plytele("Didžiausio pirkimo vykdytojo dalis", did, "sutarčių vertės") : "") + (!did && d.metai.length ? plytele("Laikotarpis", d.metai[0].metai + " - " + d.metai[d.metai.length - 1].metai) : "") + "</dl>" + (d.suPartneriais ? '<p class="vs-uz">' + sutarciu(d.suPartneriais) + " - kartu su kitais tiekėjais; vertė įskaičiuota visa.</p>" : "") + '</section><div class="vs-du">' +
      imoniuLentele(d.kiti, kitu + (d.kituViso > d.kiti.length ? ": " + d.kiti.length + " didžiausių pagal vertę" : "")) + "<div>" + gr + metuLentele(d.metai, "Pagal metus") + "</div></div>" + (d.paskutines.length ? '<section class="vs-kort"><h2>Naujausios rašytinės sutartys</h2>' + sutLentele(d.paskutines).replace(' id="vsEil"', "") + "</section>" : "");
  }
  /* BVPŽ grupių pavadinimai - iš bendro žodyno, įkeliamo tik čia; neįkėlus lieka kodai */
  function grupiuVardai() {
    var vietos = doc.querySelectorAll("[data-cpv]"); if (!vietos.length) return;
    CPV = CPV || new Promise(function (ok) { if (global.GP_CPV_DATA) return ok(); var s = doc.createElement("script"); s.src = "../shared/cpv-data.js"; s.onload = s.onerror = function () { ok(); }; doc.head.appendChild(s); });
    return CPV.then(function () { var d = global.GP_CPV_DATA, m = {}; if (!d) { CPV = null; return; } d.codes.forEach(function (c) { if (c[0].slice(3, 8) === "00000") m[c[0].slice(0, 3)] = c[1]; }); vietos.forEach(function (e) { e.textContent = m[e.getAttribute("data-cpv")] || ""; }); });
  }
  function statusas(kodas, mano) {
    return V.juridinis(kodas, { fetch: O.fetch }).then(function (j) { var e = $("vsStatusas"); if (mano !== EILE || !e) return; e.textContent = j.ok ? V.juridinioTekstas(j) + " - " + V.juridinioSaltinis(j) : "teisinio statuso gauti nepavyko"; });
  }

  /* ---------- eiga ---------- */
  function vykdyk(tekstas, f, piesk) {
    var mano = ++EILE;
    $("vsTurinys").innerHTML = "";
    B.rodyk("#vsBusena", { tipas: "eiga", tekstas: tekstas });
    return f().then(function (r) {
      if (mano !== EILE) return;
      if (!r.ok) { B.rodyk("#vsBusena", { tipas: "klaida", tekstas: V.klaida(r.rusis, "lt"), kartoti: function () { vykdyk(tekstas, f, piesk); } }); return; }
      B.slepk("#vsBusena"); piesk(r, mano);
      var a = $("vsAntraste"); if (a) a.focus({ preventScroll: true });
      $("vsTurinys").scrollIntoView({ block: "start" });
    });
  }
  function ieskok(s) { return vykdyk("Ieškoma sutarčių bazėje", function () { return V.paieska(Object.assign({ kiek: PSL }, s), { fetch: O.fetch }); }, function (r) { pieskRez(r, s); vardaiFormoje(r, s); }); }
  /* Atvėrus nuorodą su kodu, įmonės pavadinimas formoje įrašomas iš rastų sutarčių */
  function vardaiFormoje(r, s) {
    ["tiekejas", "pirkejas"].forEach(function (k) {
      var l = $(k === "tiekejas" ? "vsTiekejas" : "vsPirkejas"); if (!s[k] || l.value.trim() !== s[k]) return;
      var x = null; r.sutartys.forEach(function (y) { (k === "tiekejas" ? y.tiekejai : [y.pirkejas]).forEach(function (z) { if (z && z.kodas === s[k]) x = x || z; }); });
      if (x) { PASIRINKTA[k] = { kodas: x.kodas, pav: pavad(x.pav) }; l.value = pavad(x.pav); }
    });
  }
  function rodykImone(k) { return vykdyk("Renkama įmonės sutarčių suvestinė", function () { return V.imone(k, { fetch: O.fetch }); }, function (r, mano) { pieskImone(r); if (r.rasta && !r.paslepta) { statusas(k, mano); grupiuVardai(); } }); }
  function pradzia() {
    EILE++; REZ = null; B.slepk("#vsBusena");
    $("vsTurinys").innerHTML = '<section class="vs-kort vs-tuscia"><h2>Ką čia rasite</h2><p>Visas Lietuvos viešųjų pirkimų sutartis, paskelbtas CVP IS: kas, ką, iš ko, už kiek ir kada pirko. Rašykite bet kuria žodžio forma.</p>' +
      '<p>Pavyzdžiui: <a href="#q=transformatori%C5%B3+prie%C5%BEi%C5%ABra">transformatorių priežiūra</a>, <a href="#cpv=71320&nuo=2025-01-01">inžinerinio projektavimo paslaugos nuo 2025 m.</a>, <a href="#p=302564383">LITGRID AB sutartys</a>.</p></section>';
  }
  function pagalNuoroda() {
    var n = isNuorodos(global.location.hash);
    if (!n) { iForma({}); pradzia(); return Promise.resolve(); }
    if (n.imone) return rodykImone(n.imone);
    iForma(n.salygos); return ieskok(n.salygos);
  }

  /* ---------- CSV (kabliataškis ir BOM - lietuviškas Excel atveria iš karto) ---------- */
  function csvLangelis(x) { var t = String(x == null ? "" : x).replace(/\s+/g, " ").trim(); if (/^[=+\-@]/.test(t)) t = "'" + t; return /[";\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; }
  function csv(sar) {
    var vardai = function (t) { return t.map(function (y) { return y.pav || (y.paslepta === "asmens-vardu" ? "įmonė, pavadinta asmens vardu" : y.paslepta === "fizinis" ? "fizinis asmuo" : "nenurodytas"); }).join(", "); };
    return "\uFEFF" + [["Sutarties objektas", "Sutarties Nr.", "Pirkimo Nr.", "Pirkimo vykdytojas", "Pirkimo vykdytojo kodas", "Tiekėjas", "Tiekėjo kodas", "Paskelbta vertė, Eur", "Sudaryta", "Galioja iki", "BVPŽ", "Pastabos"]].concat(sar.map(function (x) {
      return [x.pav, x.nr, x.pirkimoNr, x.pirkejas && x.pirkejas.pav, x.pirkejas && x.pirkejas.kodas, vardai(x.tiekejai), x.tiekejai.map(function (y) { return y.kodas; }).filter(Boolean).join(", "), x.verte == null ? "" : String(x.verte).replace(".", ","), x.sudaryta, x.galioja, x.cpv.join(", "),
        [x.zodine ? "žodinė" : "", x.abejotina ? "galima vertės įvedimo klaida" : "", x.pagalPaskyra ? "pirkėjas - pagal CVP IS paskyrą" : ""].filter(Boolean).join(", ")]; })).map(function (e) { return e.map(csvLangelis).join(";"); }).join("\r\n") + "\r\n";
  }
  function surinkVisas() {
    var s = REZ.s, sar = [], riba = Math.min(CSV_RIBA, REZ.r.viso);
    function kita(psl) {
      return V.paieska(Object.assign({}, s, { kiek: CSV_PSL, psl: psl }), { fetch: O.fetch }).then(function (r) {
        if (!r.ok) return r;
        sar = sar.concat(r.sutartys);
        return sar.length >= riba || !r.sutartys.length ? { ok: true, sutartys: sar.slice(0, riba) } : kita(psl + 1);
      });
    }
    return kita(0);
  }
  function atsisiusk() {
    var b = $("vsCsv"), rez = REZ; b.disabled = true; b.textContent = "Ruošiama...";
    return surinkVisas().then(function (r) {
      b.disabled = false; b.textContent = "Atsisiųsti (CSV)";
      if (!r.ok) { global.GP_PRANESIMAS.rodyk("Failo parengti nepavyko. " + V.klaida(r.rusis, "lt"), { tipas: "klaida" }); return; }
      var a = doc.createElement("a"), u = URL.createObjectURL(new Blob([csv(r.sutartys)], { type: "text/csv;charset=utf-8" }));
      a.href = u; a.download = global.GP_EKSPORTAS.failoVardas({ dokumentas: "Viešos sutartys", pavadinimas: rez.s.zodziai || rez.s.cpv || rez.s.tiekejas || rez.s.pirkejas, pletinys: "csv" });
      doc.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 5000);
      global.GP_PRANESIMAS.rodyk(rez.r.viso > r.sutartys.length || rez.r.apribota ? "Faile - " + sk(r.sutartys.length) + " naujausių sutarčių. Likusioms patikslinkite sąlygas." : "Faile - visos rastos sutartys: " + sk(r.sutartys.length) + ".");
    });
  }

  global.GP_IVYKIAI.veiksmai({
    vsIeskok: function () { var s = isFormos(); if (s) { var h = iNuoroda(s); if (global.location.hash === h) ieskok(s); else global.location.hash = h; } return false; },
    vsValyk: function () { PASIRINKTA.tiekejas = PASIRINKTA.pirkejas = null; if (global.location.hash) global.location.hash = ""; else { iForma({}); pradzia(); } $("vsZodziai").focus(); },
    vsRasoma: function (el) { PASIRINKTA[laukoKas(el)] = null; clearTimeout(SIUL.laikas); SIUL.laikas = setTimeout(function () { siulyk(el); }, 250); },
    vsUzverk: function (el) { setTimeout(function () { if (doc.activeElement !== el) uzverk(el); }, 150); },
    vsPasirink: function (li) { var el = $(li.parentNode.id.slice(0, -1)); pasirink(el, +li.getAttribute("data-nr")); el.focus(); },
    vsKlavisas: function (el, ev) {
      if (ev.key === "Escape") { uzverk(el); return; }
      if (!SIUL.sar.length) return;
      if (ev.key === "ArrowDown" || ev.key === "ArrowUp") { ev.preventDefault(); SIUL.nr = (SIUL.nr + (ev.key === "ArrowDown" ? 1 : SIUL.nr < 0 ? 0 : -1) + SIUL.sar.length) % SIUL.sar.length; pieskSiul(el); }
      else if (ev.key === "Enter" && SIUL.nr >= 0) { ev.preventDefault(); pasirink(el, SIUL.nr); }
    },
    vsDaugiauEil: function (el) {
      var rez = REZ, p = rez.psl + 1; el.disabled = true; el.textContent = "Kraunama...";
      return void V.paieska(Object.assign({ kiek: PSL, psl: p }, rez.s), { fetch: O.fetch }).then(function (r) {
        if (rez !== REZ) return;
        if (!r.ok) { el.disabled = false; el.textContent = "Bandyti dar kartą"; global.GP_PRANESIMAS.rodyk(V.klaida(r.rusis, "lt"), { tipas: "klaida" }); return; }
        rez.psl = p; var nuo = $("vsEil").rows.length; $("vsEil").insertAdjacentHTML("beforeend", r.sutartys.map(sutEil).join("")); pieskDar();
        var e = $("vsEil").rows[nuo]; if (e) { e.tabIndex = -1; e.focus({ preventScroll: true }); }
      });
    },
    vsNuoroda: function () { var t = global.location.href; (global.navigator.clipboard ? global.navigator.clipboard.writeText(t) : Promise.reject()).then(function () { global.GP_PRANESIMAS.rodyk("Nuoroda nukopijuota."); }, function () { global.GP_PRANESIMAS.rodyk("Nukopijuoti nepavyko - nuorodą imkite iš naršyklės adreso juostos.", { tipas: "klaida" }); }); },
    vsAtsisiusti: function () { atsisiusk(); }
  });

  var INFO = { lt: { title: "Kas tai ir kaip naudotis",
    purpose: "Viešai paskelbtų Lietuvos viešųjų pirkimų sutarčių paieška: kas panašų objektą jau pirko, iš ko ir už kiek, ir kokias sutartis turi konkretus tiekėjas ar pirkimo vykdytojas. Duomenys - iš oficialių Valstybės duomenų agentūros ir Viešųjų pirkimų tarnybos failų.",
    stepsTitle: "Kaip naudotis", steps: ["<b>Ieškokite.</b> Įrašykite sutarties objekto žodžius bet kuria forma arba sutarties ar pirkimo numerį, tiekėją, pirkimo vykdytoją arba BVPŽ kodo pradžią. Sąlygas galima derinti; datas, vertę ir žodines sutartis rasite po formos laukais.",
      "<b>Peržiūrėkite suvestinę.</b> Bendra ir vidurinė vertė, didžiausi tiekėjai ir pirkimo vykdytojai, sutartys pagal metus.",
      "<b>Atverkite įmonę.</b> Paspaudus pavadinimą, rodomos visos jos viešos sutartys: kam ir ką tiekia ar iš ko perka, kiek ir kada, ir teisinis statusas.",
      "<b>Panaudokite.</b> Prie EPSO-G grupės įmonės sutarties spauskite „Rengti pakeitimą“ - ji atsivers pakeitimų dalyje su viešais duomenimis. Sąrašą atsisiųskite CSV failu (iki 2 000 sutarčių) arba nukopijuokite nuorodą su paieškos sąlygomis kolegai."],
    noteTitle: "Duomenys ir ribos", note: "DI nenaudojamas. Rodomi tik paskelbti faktai, tiekėjai nevertinami. Vertės - sutarčių, dažniausiai su PVM, ne sumokėtos sumos. Dalies naujausių sutarčių tiekėjo šaltinis dar nenurodo, o įvedimo klaidų pasitaiko - prieš remdamiesi konkrečia sutartimi, pasitikrinkite ją CVP IS. Paieškos sąlygos siunčiamos į G-Procure serverį ir neišsaugomos." } };
  INFO.en = INFO.lt;
  function pradek() {
    $("vsSiunciama").textContent = V.siunciama("paieska", "lt");
    if (global.GProcureInfoPanel && $("infoPanelMount")) global.GProcureInfoPanel.mount({ target: "#infoPanelMount", moduleId: "pp-viesos-sutartys", irankis: "pp-sutartys", getLang: function () { return "lt"; }, content: global.GP_SUTARCIU_PAIESKA.INFO });
    global.addEventListener("hashchange", pagalNuoroda);
    pagalNuoroda();
  }
  global.GP_SUTARCIU_PAIESKA = { INFO: INFO, isNuorodos: isNuorodos, iNuoroda: iNuoroda, pakeitimoNuoroda: pakeitimoNuoroda, isFormos: isFormos, iForma: iForma, pagalNuoroda: pagalNuoroda, ieskok: ieskok, rodykImone: rodykImone, siulyk: siulyk, csv: csv, pavad: pavad, surinkVisas: surinkVisas, galImone: galImone, grupiuVardai: grupiuVardai, sk: sk, eur: eur, kiek: kiek,
    naudokFetch: function (f) { O.fetch = f; } };
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", pradek); else pradek();
})(typeof window !== "undefined" ? window : this);
