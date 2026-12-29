/* ============================================================================
 * G-Procure  PP-plan/grupiu-patarejas.js   (window.GP_GRUPIU_PATAREJAS)
 *
 * BVPŽ ir grupių patarėjas skirtuke „Ribos ir grupės“ (2026-12-30, naudotojo sprendimas): trys klausimai -
 *   1) kuriai to paties tipo pirkimų grupei priklauso tai, ką ketinama pirkti, ir kiek joje liko iki ribų;
 *   2) kas pasikeistų, pakeitus plano pirkimo vertę, BVPŽ kodą ar būdą;
 *   3) kas pasikeistų, sujungus kelis pirkimus.
 * Naujo pirkimo pridėjimas - neplaninio pirkimo skaičiuoklė (modulyje); patarėjas ją tik užpildo.
 *
 * Skaičiuoja TIK plano variklis: planas analizuojamas du kartus (dabartinis ir pakeista jo kopija) ta pačia modulio funkcija
 * (analizuokPlana -> GP_PLANO_GRUPES), o čia rezultatai palyginami. Planas nekeičiamas.
 * Skaidyti pirkimo ar rinktis kodo dėl ribos patarėjas nesiūlo (PĮ 13 str. 3 d., VPĮ 5 str. 3 d., perskaityta e-tar 2026-12-30):
 * keičiant kodą ar vertę primenama, pagal ką jie nustatomi. DI nenaudojama, niekas nesiunčiama; BVPŽ žodynas įkeliamas tik ieškant.
 * ========================================================================== */
(function (global) {
  "use strict";

  var LYGIS = { mv: "Mažos vertės", s: "Supaprastintas", t: "Tarptautinis" };
  var KLAIDOS = { mv_dalys: "mažos vertės dalių suma per didelė", s_dalis_virs: "supaprastintai perkama per didelė dalis", isimtys_virs: "supaprastintų ir mažos vertės dalių - daugiau kaip 20 %" };
  function kiek(n, v, d, g) { var x = n % 10, s = n % 100; return n + " " + (x === 1 && s !== 11 ? v : x >= 2 && (s < 10 || s >= 20) ? d : g); }
  function pirk(n) { return kiek(n, "pirkimas", "pirkimai", "pirkimų"); }

  /* ==================== Skaičiavimas (grynos funkcijos) ==================== */
  function klaidos(g) { return g ? g.pastabos.filter(function (x) { return x.lygis === "klaida"; }).map(function (x) { return x.id; }) : []; }
  function parasas(g) { return g.items.map(function (p) { return [p.id, p.verte, p.budas, p.bvpz].join("~"); }).sort().join("|") + "#" + g.lygis + "#" + g.busena; }

  /* Grupės, kurios skiriasi dabartiniame (A0) ir pakeistame (A1) plane: [{ pries, po }]; pirma - grupė, kurioje po pakeitimo yra pirkimas `id` */
  function palygink(A0, A1, id) {
    var raktas = function (g) { return g.raktas + "@" + (g.metai == null ? "visi" : g.metai); }, a = {}, eile = [], out = [];
    A0.grupes.forEach(function (g) { var k = raktas(g); a[k] = { pries: g, po: null }; eile.push(k); });
    A1.grupes.forEach(function (g) { var k = raktas(g); if (a[k]) a[k].po = g; else { a[k] = { pries: null, po: g }; eile.push(k); } });
    eile.forEach(function (k) { var x = a[k]; if (!x.pries || !x.po || parasas(x.pries) !== parasas(x.po)) out.push(x); });
    var turi = function (x) { return x.po && x.po.items.some(function (p) { return p.id === id; }) ? 0 : 1; };
    return out.sort(function (x, y) { return turi(x) - turi(y); });
  }

  /* Koks būdas galimas pirkimui grupėje g: grupė be jo + jo vertė (tas pats GP_PLANO_GRUPES.naujas kaip neplaniniam pirkimui) */
  function galima(g, p, kategorija) {
    var G = global.GP_PLANO_GRUPES, kiti = g.items.filter(function (x) { return x.id !== p.id; });
    var be = kiti.length ? G.analizuok(kiti, g.ribos, kategorija) : null;
    var r = G.naujas(be, p.verte, { rezimas: g.rezimas, darbai: g.darbai, org: g.org, specialiosios: g.specialiosios, cva: g.cva });
    if (r) r.vienas = !be;
    return r;
  }

  /* Kiti plano pirkimai, kurie po pakeitimo patenka į klaidą, o iki tol nebuvo (tik „supaprastintai perkama per didelė dalis“ turi konkrečius pirkimus) */
  function paveikti(pok, id) {
    var out = [];
    pok.forEach(function (x) {
      if (!x.po) return;
      var buvo = {};
      if (x.pries) x.pries.pastabos.forEach(function (n) { if (n.id === "s_dalis_virs") n.items.forEach(function (p) { buvo[p.id] = 1; }); });
      x.po.pastabos.forEach(function (n) { if (n.id === "s_dalis_virs") n.items.forEach(function (p) { if (p.id !== id && !buvo[p.id]) out.push(p); }); });
    });
    return out;
  }

  /* Sujungtas pirkimas: vertė - suma centais; kodas, datos ir kiti duomenys - pagrindinio pirkimo; darbų objektas - pirmas nurodytas */
  function sujunk(procs, id, kiti) {
    var visi = [id].concat(kiti), nariai = visi.map(function (x) { return procs.filter(function (p) { return p.id === x; })[0]; }).filter(Boolean);
    if (nariai.length < 2) return null;
    var m = {}; Object.keys(nariai[0]).forEach(function (k) { m[k] = nariai[0][k]; });
    m.verte = global.GP_PLANO_GRUPES.suma(nariai);
    var o = nariai.filter(function (p) { return global.GP_PLANO_GRUPES.norm(p.objektoGrupe); })[0];
    if (o) { m.objektoGrupe = o.objektoGrupe; m.objektoPagrindas = o.objektoPagrindas; }
    return { pirkimas: m, nariai: nariai, beVertes: nariai.filter(function (p) { return !(p.verte > 0); }).length,
      procs: procs.filter(function (p) { return kiti.indexOf(p.id) < 0; }).map(function (p) { return p.id === id ? m : p; }) };
  }

  /* Paaiškinimai, kodėl būdas galimas ar ne (r - GP_PLANO_GRUPES.naujas; V - pirkimo vertė). Bendri su neplaninio pirkimo skaičiuokle. */
  function kodel(r, V, law, eur) {
    var rb = r.ribos, c = function (k) { return global.GP_TEISE.cit(k, law); };
    return { grupe_mv: "Grupės vertė su šiuo pirkimu - " + eur(r.verte) + ", mažiau už mažos vertės ribą (" + eur(rb.maza) + ").",
      mv_dalis_galima: "Grupės vertė su šiuo pirkimu - " + eur(r.verte) + " (ne mažiau už " + eur(rb.maza) + "), bet mažos vertės dalių suma liktų mažesnė už " + eur(rb.maza) + " (" + c("dalys_mazos_vertes") + ").",
      mv_dalis_negalima: "Mažos vertės dalių suma su šiuo pirkimu būtų ne mažesnė už " + eur(rb.maza) + ", todėl mažos vertės būdu pirkti negalima (" + c("dalys_mazos_vertes") + ").",
      dalis_per_didele: "Grupė tarptautinės vertės (" + eur(r.verte) + "), o pirkimas ne mažesnis už " + eur(rb.dalis) + " - dalių išimtis netaikoma (" + c("dalys_supaprastintai") + ").",
      isimtys_virs: "Grupė tarptautinės vertės (" + eur(r.verte) + "): supaprastintų ir mažos vertės dalių suma su šiuo pirkimu (" + eur(r.isimtys + V) + ") viršytų 20 % (" + eur(r.isimtysRiba) + "; " + c("dalys_isimtys_kartu") + ").",
      isimtys_galima: "Grupė tarptautinės vertės (" + eur(r.verte) + "), bet pirkimas mažesnis už " + eur(rb.dalis) + " ir išimčių suma (" + eur(r.isimtys + V) + ") neviršija 20 % (" + eur(r.isimtysRiba) + "; " + c("dalys_isimtys_kartu") + ").",
      tampa_tarptautine: "Dėmesio: su šiuo pirkimu grupė pasiekia tarptautinio pirkimo ribą - ir anksčiau planuoti jos pirkimai tampa dalimis, kurioms taikoma 20 % riba.",
      paveikti_s: "Tada jau suplanuoti supaprastinti pirkimai, ne mažesni kaip " + eur(rb.dalis) + ", turi būti tarptautiniai: " + (r.paveikti || []).map(function (p) { return (p.nr || "?") + " „" + String(p.objektas || "").slice(0, 50) + "“ (" + eur(p.verte) + ")"; }).join("; ") + " (" + c("dalys_supaprastintai") + ").",
      ankstesnes_virs: "Jau suplanuotų mažos vertės ir supaprastintų dalių suma (" + eur(r.isimtys) + ") viršytų 20 % grupės vertės (" + eur(r.isimtysRiba) + ") - dalį jų tektų pirkti tarptautiniu būdu (" + c("dalys_isimtys_kartu") + ").",
      vienas: "Pirkimo vertė (" + eur(V) + ") ne mažesnė už mažos vertės ribą (" + eur(rb.maza) + ")" + (r.lygis === "s" ? " ir mažesnė už tarptautinio pirkimo ribą (" + eur(rb.tarptautine) + ")." : ".") };
  }

  /* Grupės likučiai vienu ar dviem sakiniais */
  function likutis(g, eur) {
    if (g.lygis === "mv") return "Iki mažos vertės ribos (" + eur(g.ribos.maza) + ") dar telpa mažiau kaip " + eur(g.mvLiko) + ".";
    var mv = g.mvLiko > 0 ? "Mažos vertės būdu dar galima pirkti mažiau kaip " + eur(g.mvLiko) + "." : "Mažos vertės būdu daugiau pirkti negalima.";
    if (g.lygis === "s") return mv + " Iki tarptautinės ribos (" + eur(g.ribos.tarptautine) + ") dar telpa mažiau kaip " + eur(g.sLiko) + ".";
    return (g.isimtysLiko > 0 ? "Supaprastintai ir mažos vertės būdu kartu - iki 20 % grupės vertės: dar " + eur(g.isimtysLiko) + ", kiekviena supaprastinta dalis - mažesnė kaip " + eur(g.ribos.dalis) + "."
      : "20 % dalis supaprastintiems ir mažos vertės pirkimams jau išnaudota.");
  }

  /* ==================== Vaizdas ==================== */
  var M = null, REZIMAS = "rasti", RODOMA = null, VARIKLIS = null;
  var $ = function (id) { return document.getElementById(id); };
  var e = function (s) { return M.esc(s == null ? "" : s); };
  function pav(p) { return (p.nr ? p.nr + " " : "") + String(p.objektas || "be pavadinimo").replace(/\s+/g, " ").trim().slice(0, 80); }
  function klaida(t) { return '<div class="alert warn"><span class="alert-icon">⚠</span><div class="alert-body">' + e(t) + "</div></div>"; }
  function budas(p) { var k = M.budoKodas(p); return k ? k + " - " + M.budai[k].name : p.budas ? String(p.budas) : ""; }

  /* Juosta: grupės vertė ir dvi ribos. Mastelis bendras abiem būsenoms (prieš ir po), kad jas būtų galima lyginti */
  function juosta(g, max) {
    var pr = function (v) { return Math.min(100, Math.round(v / max * 1000) / 10); };
    return '<span class="gpt-juosta" aria-hidden="true"><i class="' + g.lygis + '" style="width:' + Math.max(1, pr(g.verte)) + '%"></i>'
      + [g.ribos.maza, g.ribos.tarptautine].map(function (r) { return r <= max ? '<b style="left:' + pr(r) + '%"></b>' : ""; }).join("") + "</span>";
  }
  var ZENKLAI = '<p class="gpt-zenk">Brūkšniai juostoje - mažos vertės ir tarptautinio pirkimo ribos.</p>';
  function mastelis(gr) { return Math.max.apply(null, gr.filter(Boolean).map(function (g) { return Math.max(g.verte * 1.05, g.ribos.maza * 1.4, g.lygis === "mv" ? 0 : g.ribos.tarptautine * 1.1); })); }
  function lygis(g) { return '<span class="lyg ' + g.lygis + '">' + LYGIS[g.lygis] + "</span>"; }

  function pokytis(x) {
    var a = x.pries, b = x.po, g = b || a, eur = M.eur, max = mastelis([a, b]);
    var eil = function (t, f) { var u = a ? f(a) : "-", v = b ? f(b) : "-"; return '<tr role="row"><th scope="row" role="rowheader">' + t + "</th><td role=\"cell\">" + u + "</td><td role=\"cell\"" + (u !== v ? ' class="gpt-kitas"' : "") + ">" + v + "</td></tr>"; };
    return '<div class="gpt-grupe"><h4>' + e(M.pav(g)) + ' <span class="muted">' + e((M.keliosOrg() ? M.orgPav(g.imone) + " · " : "") + M.metaiPav(g)) + "</span></h4>"
      + '<table class="gpt-lent" role="table"><thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader"><span class="sr-only">Rodiklis</span></th><th scope="col" role="columnheader">Dabar</th><th scope="col" role="columnheader">Būtų</th></tr></thead><tbody role="rowgroup">'
      + eil("Pirkimų", function (y) { return String(y.items.length); })
      + eil("Grupės vertė", function (y) { return "<strong>" + eur(y.verte) + "</strong>" + juosta(y, max); })
      + eil("Lygis pagal grupę", lygis)
      + eil("Mažos vertės būdu dar", function (y) { return y.mvLiko > 0 ? "mažiau kaip " + eur(y.mvLiko) : "negalima"; })
      + ([a, b].some(function (y) { return y && y.lygis === "t"; }) ? eil("Supaprastintai ir mažos vertės būdu (iki 20 %)", function (y) { return y.lygis === "t" ? eur(y.isimtys) + " iš " + eur(y.isimtysRiba) : "netaikoma"; }) : "")
      + eil("Klaidos", function (y) { var k = klaidos(y); return k.length ? '<span class="gpt-kl">' + k.map(function (i) { return KLAIDOS[i] || i; }).join("; ") + "</span>" : "nėra"; })
      + "</tbody></table>" + (!b ? '<p class="muted">Šioje grupėje pirkimų nebeliktų.</p>' : !a ? '<p class="muted">Plane tokios grupės dar nėra.</p>' : "") + "</div>";
  }

  /* Išvada apie pirkimo būdą: planuojamas tinka, netinka ar nenurodytas; po ja - priežastys su straipsniais */
  function budoIsvada(g, p) {
    var r = galima(g, p, M.kategorija); if (!r) return { ant: "Įrašykite pirkimo vertę", sar: [], kl: "" };
    var kat = M.kategorija(p), t = kodel(r, p.verte, g.rezimas, M.eur), virsus = r.galima[0];
    var gal = virsus === "mv" ? "galima mažos vertės pirkimas" : virsus === "s" ? "galimas supaprastintas pirkimas, mažos vertės - ne" : "reikia tarptautinio pirkimo";
    var ant = !kat ? "Pirkimo būdas nenurodytas: " + gal : kat === "cpo" || kat === "dps" ? "Pagal grupės vertę " + gal
      : r.galima.indexOf(kat) >= 0 ? "Planuojamas būdas pagal grupės vertę tinka" : "Planuojamas būdas netinka: " + gal;
    var sar = (r.vienas && r.lygis !== "mv" ? ["vienas"].concat(r.kodel.filter(function (k) { return k !== "mv_dalis_negalima" && k !== "mv_dalis_galima"; })) : r.kodel)
      .filter(function (k) { return k !== "paveikti_s"; }).map(function (k) { return t[k] || k; });
    return { ant: ant, sar: sar, kl: kat && kat !== "cpo" && kat !== "dps" && r.galima.indexOf(kat) < 0 ? "klaida" : virsus };
  }

  function rezultatas(pok, A1, p, kita) {
    var g = A1.pagalId[p.id], b = g ? budoIsvada(g, p) : { ant: "Pirkimas į grupes neįtraukiamas", sar: ["Patikrinkite rūšį, BVPŽ kodą, organizaciją ir taikomą įstatymą."], kl: "klaida" };
    var pv = paveikti(pok, p.id), sar = b.sar.slice();
    if (pv.length) sar.push("Pasikeistų ir kiti plano pirkimai - šiuos supaprastintus reikėtų pirkti tarptautiniu būdu: " + pv.map(function (x) { return "„" + pav(x) + "“ (" + M.eur(x.verte) + ")"; }).join("; ") + ".");
    var bp = g && !(b.kl === "klaida") && M.budoPastaba(p, A1); if (bp) sar.push(bp);
    return '<div class="np-isvada ' + (b.kl === "klaida" ? "gpt-netinka" : b.kl) + '"><div class="big">' + e(b.ant) + "</div>" + (kita.po ? "<div>" + kita.po + "</div>" : "")
      + '<ul class="gpt-sar">' + sar.concat(kita.sar || []).map(function (x) { return "<li>" + e(x) + "</li>"; }).join("") + "</ul></div>"
      + (pok.length ? '<div class="gpt-grupes">' + pok.map(pokytis).join("") + "</div>" + ZENKLAI : '<p class="muted">Grupių skaičiai nesikeičia.</p>') + (kita.veiksmai ? '<div class="gpt-veiksmai">' + kita.veiksmai + "</div>" : "");
  }

  /* ---- 1. Rasti kodą ir grupę ---- */
  function ikelk(src) {
    return new Promise(function (ok) { var s = document.createElement("script"); s.src = src; s.onload = function () { ok(true); }; s.onerror = function () { s.remove(); ok(false); }; document.head.appendChild(s); });
  }
  async function variklis() {
    if (VARIKLIS) return VARIKLIS;
    if (!(await M.zodynas())) return null;
    if (!global.GP_BVPZ_PAIESKA && !(await ikelk("bvpz-paieska.js"))) return null;
    if (!global.GP_BVPZ_ZODZIAI && !(await ikelk("bvpz-zodziai.js"))) return null;
    return (VARIKLIS = global.GP_BVPZ_PAIESKA.sukurk(global.GP_CPV_DATA.codes, global.GP_BVPZ_ZODZIAI.zodziai));
  }
  /* Radiniai pagal 3 skaitmenų grupę, geriausia pirma; kodai be trijų reikšminių skaitmenų grupės nesudaro */
  function radiniuGrupes(r) {
    var P = global.GP_BVPZ_PAIESKA, l = r.results.filter(function (x) { return P.reiksmingas(x.d.k8) >= 3; });
    if (!r.pagalKoda && l.length) { var ger = Math.min(1, l[0].c); l = l.filter(function (x) { return x.c >= 0.3 * ger; }); }
    var map = {}, out = [];
    l.slice(0, 8).forEach(function (x) { var k = x.d.k8.slice(0, 3); if (!map[k]) { map[k] = { kodas: k, tipas: x.d.type, kodai: [] }; out.push(map[k]); } map[k].kodai.push(x.d); });
    return out.slice(0, 4);
  }
  var RUSIS = { goods: "Prekės", services: "Paslaugos", works: "Darbai" };
  function grupesBusena(A, k, rusis, kodai) {
    if (rusis === "Darbai") return "<p>Darbų vertė skaičiuojama pagal objektą (statinį ar projektą), ne pagal BVPŽ kodą (" + e(global.GP_TEISE.cit("vvm_darbai", "PI")) + ").</p>";
    var m = M.metai(A), org = M.imones().filter(function (o) { return M.apimtis() === "ALL" || o.k === M.apimtis(); }), be = 0;
    var bl = org.map(function (o) {
      return (o.misrus ? ["PI", "VPI"] : [o.law]).map(function (law) {
        var sava = A.grupes.filter(function (g) { return g.imone === o.k && g.rezimas === law && g.metai === m && !g.darbai; });
        var g = sava.filter(function (x) { return !x.zmogaus && !x.nereguliarus && x.kodas === k; })[0];
        var kitos = sava.filter(function (x) { return x.zmogaus && x.items.some(function (p) { return global.GP_PLANO_GRUPES.bvpzSkaitmenys(p.bvpz).slice(0, 3) === k; }); });
        var vardas = org.length > 1 || o.misrus ? "<strong>" + e(o.name) + (o.misrus ? " (" + (law === "PI" ? "PĮ" : "VPĮ") + ")" : "") + ".</strong> " : "";
        if (!g && !kitos.length && org.length > 1) { be++; return ""; }
        var rb = g ? g.ribos : global.GP_PLANO_GRUPES.ribos(law, false, o.org, false, !!o.cva);
        return '<div class="gpt-busena">' + (g ? "<p>" + vardas + "Plane " + pirk(g.items.length) + " už <strong>" + M.eur(g.verte) + "</strong> " + lygis(g) + "</p>" + juosta(g, mastelis([g])) + "<p>" + e(likutis(g, M.eur)) + "</p>"
          + '<button type="button" class="btn ghost sm" data-veiksmas="rodytiGrupe" data-grupe="' + e(g.id) + '">Rodyti grupės pirkimus</button>'
          : "<p>" + vardas + "Plane šios grupės " + m + " m. pirkimų nėra. Mažos vertės riba " + M.eur(rb.maza) + ", tarptautinė " + M.eur(rb.tarptautine) + ".</p>")
          + kitos.map(function (x) { return "<p>Tokio kodo pirkimų yra ir atskiroje grupėje " + e(M.pav(x)) + " - " + M.eur(x.verte) + ". Jei perkama to paties tipo, vertė sumuojama su ja.</p>"; }).join("") + "</div>";
      }).join("");
    }).join("");
    var sp = rusis === "Paslaugos" && org.length && kodai.some(function (d) { return M.specialiosios(d.code); });
    return bl + (be ? '<p class="muted">' + (bl ? "Kitų organizacijų" : "Organizacijų") + " planuose šios grupės " + m + " m. pirkimų nėra.</p>" : "") + (!org.length ? '<p class="muted">Nurodykite organizaciją - tada bus rodomos jos ribos ir likučiai.</p>' : "")
      + (sp ? "<p>Pagal kodą tai gali būti socialinės ar kitos specialiosios paslaugos - joms tarptautinio pirkimo riba didesnė (" + e(global.GP_TEISE.cit("specialiosios_paslaugos", org[0].law || "PI")) + ").</p>" : "");
  }
  async function rask() {
    var q = $("gptRasti").value.trim(), out = $("gptRez");
    if (!q) { RODOMA = null; out.innerHTML = klaida("Įrašykite, ką perkate, arba BVPŽ kodą."); return; }
    if (/^[\d\s-]+$/.test(q) && q.replace(/\D/g, "").length < 3) { RODOMA = null; out.innerHTML = klaida("Įrašykite bent 3 kodo skaitmenis - pagal juos nustatoma grupė."); return; }
    if (!VARIKLIS) out.innerHTML = '<p class="muted">Įkeliamas BVPŽ žodynas...</p>';
    var v = await variklis();
    if (REZIMAS !== "rasti" || $("gptRasti").value.trim() !== q) return;   // kol krovėsi, žmogus pakeitė klausimą
    if (!v) { RODOMA = null; out.innerHTML = klaida("BVPŽ žodyno įkelti nepavyko, todėl ieškoti negalima. Patikrinkite interneto ryšį ir spauskite „Ieškoti“ dar kartą."); return; }
    var r = v.ieskok(q, { tipas: null }), gr = radiniuGrupes(r), A = M.analizuok();
    RODOMA = "rasti";
    out.innerHTML = (r.nezinomi.length ? '<p class="muted">BVPŽ žodyne ir pirkimuose nerasta: ' + r.nezinomi.map(function (x) { return "„" + e(x) + "“"; }).join(", ") + ".</p>" : "")
      + (gr.length ? '<p class="muted">Atitinkančios grupės' + (gr.length > 1 ? " - pasirinkite pagal tai, kas iš tikrųjų perkama" : "") + ". Pirmi 3 kodo skaitmenys rodo, kurių pirkimų vertės sumuojamos.</p>"
        + gr.map(function (x) {
          var rusis = RUSIS[x.tipas] || "";
          return '<div class="gpt-grupe"><h4>' + x.kodas + " " + e(M.grupesVardas(x.kodas) || "BVPŽ grupė") + ' <span class="muted">' + e(rusis) + "</span></h4>" + grupesBusena(A, x.kodas, rusis, x.kodai)
            + '<ul class="gpt-kodai">' + x.kodai.map(function (d) { return "<li><span><strong>" + e(d.code) + "</strong> " + e(d.lt) + '</span><button type="button" class="btn ghost sm" data-veiksmas="gptNaujas" data-bvpz="' + e(d.code) + '" data-rusis="' + rusis + '" aria-label="Skaičiuoti naują pirkimą su kodu ' + e(d.code) + '">Skaičiuoti naują</button></li>'; }).join("") + "</ul></div>";
        }).join("")
        : klaida(r.pagalKoda || /^[\d\s-]+$/.test(q) ? "Tokio kodo BVPŽ žodyne nėra. Patikrinkite skaitmenis." : "Tinkamo kodo nerasta. Pabandykite bendresnį pavadinimą, pvz., vietoj modelio - prekės rūšį."));
    if (out.querySelector(".gpt-juosta")) out.insertAdjacentHTML("beforeend", ZENKLAI);
  }

  /* ---- 2. Pakeisti plano pirkimą ---- */
  function pirkimas(id) { return M.procs().filter(function (p) { return p.id === id; })[0] || null; }
  function pasirinktas() {
    var p = pirkimas($("gptPirk").value);
    $("gptVerte").value = p && p.verte > 0 ? String(p.verte).replace(".", ",") : ""; $("gptBvpz").value = p ? p.bvpz || "" : ""; $("gptBudas").value = p ? M.budoKodas(p) || "" : "";
    $("gptKeistiLaukai").hidden = !p; RODOMA = null; $("gptRez").innerHTML = "";
  }
  function keisk() {
    var p = pirkimas($("gptPirk").value), out = $("gptRez"); RODOMA = null;
    if (!p) { out.innerHTML = klaida("Pasirinkite plano pirkimą."); return; }
    var vt = $("gptVerte").value.trim(), V = global.GP_MONEY.sumaLauke(vt), bv = $("gptBvpz").value.trim(), bk = $("gptBudas").value;
    if (!(V > 0)) { out.innerHTML = klaida(vt ? "Vertė „" + vt.slice(0, 40) + "“ neperskaityta. Įrašykite skaičių eurais be PVM." : "Įrašykite vertę eurais be PVM."); return; }
    var senas = String(p.bvpz || "").trim(), kodasKitas = bv !== senas, vKita = global.GP_PLANO_GRUPES.centai(V) !== global.GP_PLANO_GRUPES.centai(p.verte), bKitas = bk !== (M.budoKodas(p) || "");
    if (kodasKitas && global.GP_PLANO_GRUPES.bvpzSkaitmenys(bv).length < 3) { out.innerHTML = klaida("Įrašykite BVPŽ kodą - bent 3 skaitmenis."); return; }
    if (kodasKitas && M.kodoNera(bv)) { out.innerHTML = klaida("Kodo „" + bv.slice(0, 20) + "“ BVPŽ žodyne nėra."); return; }
    if (!kodasKitas && !vKita && !bKitas) { out.innerHTML = klaida("Pakeiskite vertę, BVPŽ kodą arba būdą - tada bus matyti skirtumas."); return; }
    var q = Object.assign({}, p, { verte: V, bvpz: bv }); if (bKitas) q.budas = bk ? M.budai[bk].full : "";
    var A0 = M.analizuok(), A1 = M.analizuok(M.procs().map(function (x) { return x.id === p.id ? q : x; })), g = A1.pagalId[p.id], law = g ? g.rezimas : "PI", sar = [];
    if (vKita) sar.push("Į vertę įtraukiamos visos mokėtinos sumos be PVM, ir pratęsimai, ir pasirinkimo galimybės (" + global.GP_TEISE.cit("vvm_visos_sumos", law) + ").");
    if (kodasKitas) sar.push(g && (g.zmogaus || g.nereguliarus) ? "Pirkimas plane priskirtas atskirai grupei arba pažymėtas nereguliariu, todėl vien kodas grupės nekeičia."
      : "Kodas nustatomas pagal tai, kas perkama, o ne pagal likutį iki ribos (" + global.GP_TEISE.cit("konkurencija", law) + ").");
    out.innerHTML = rezultatas(palygink(A0, A1, p.id), A1, q, { sar: sar, po: "„" + e(pav(p)) + "“: " + [vKita ? M.eur(p.verte || 0) + " → <strong>" + M.eur(V) + "</strong>" : "", kodasKitas ? "BVPŽ " + e(senas || "nenurodytas") + " → <strong>" + e(bv) + "</strong>" : "",
      bKitas ? "būdas " + e(budas(p) || "nenurodytas") + " → <strong>" + e(budas(q) || "nenurodytas") + "</strong>" : ""].filter(Boolean).join("; "),
      veiksmai: '<button type="button" class="btn secondary" data-veiksmas="gptForma" data-id="' + e(p.id) + '">Atverti pirkimo formą su šiomis reikšmėmis</button><span class="muted">Planas pasikeis tik paspaudus „Išsaugoti“ formoje.</span>' });
    RODOMA = "keisti";
  }

  /* ---- 3. Sujungti pirkimus ---- */
  function kandidatai(p) {
    var A = M.analizuok(), g = p && A.pagalId[p.id]; if (!g) return null;
    var gr = g.darbai ? A.grupes.filter(function (x) { return x.darbai && x.imone === g.imone && x.rezimas === g.rezimas && (x === g || x.metai == null || g.metai == null || x.metai === g.metai); }) : [g];
    return { g: g, kiti: gr.reduce(function (a, x) { return a.concat(x.items); }, []).filter(function (x) { return x.id !== p.id; }) };
  }
  function jungiamieji() {
    var p = pirkimas($("gptJungti").value), host = $("gptKiti"), buvo = zymeti();
    if (!p) { host.innerHTML = ""; return; }
    var k = kandidatai(p);
    host.innerHTML = !k ? klaida("Šis pirkimas į grupes neįtrauktas: trūksta rūšies, BVPŽ kodo, organizacijos arba taikomo įstatymo.")
      : !k.kiti.length ? '<p class="muted">Kitų ' + (k.g.darbai ? "tos organizacijos darbų" : "to paties tipo") + " pirkimų plane nėra, todėl jungti nėra su kuo.</p>"
      : '<fieldset class="gpt-fs"><legend>Su kuriais ' + (k.g.darbai ? "darbų pirkimais" : "tos pačios grupės pirkimais") + " sujungti</legend>" + k.kiti.map(function (x) {
        return '<label><input type="checkbox" name="gptKitas" value="' + e(x.id) + '"' + (buvo.indexOf(x.id) >= 0 ? " checked" : "") + "> <span>" + e(pav(x)) + ' <span class="muted">' + (x.verte > 0 ? M.eur(x.verte) : "be vertės") + (budas(x) ? " · " + e(budas(x)) : "") + "</span></span></label>"; }).join("") + "</fieldset>";
  }
  function zymeti() { return Array.prototype.map.call(document.querySelectorAll('#gptKiti [name="gptKitas"]:checked'), function (x) { return x.value; }); }
  function junk() {
    var p = pirkimas($("gptJungti").value), out = $("gptRez"); RODOMA = null;
    if (!p) { out.innerHTML = klaida("Pasirinkite pirkimą."); return; }
    var s = sujunk(M.procs(), p.id, zymeti());
    if (!s) { out.innerHTML = klaida("Pažymėkite bent vieną pirkimą, su kuriuo sujungti."); return; }
    if (!(s.pirkimas.verte > 0)) { out.innerHTML = klaida("Pažymėti pirkimai be vertės - palyginti negalima."); return; }
    var A0 = M.analizuok(), g0 = A0.pagalId[p.id], bk = $("gptJBudas").value;
    s.pirkimas.budas = bk ? M.budai[bk].full : "";
    var A1 = M.analizuok(s.procs), g = A1.pagalId[p.id], law = g.rezimas, sar = [];
    if (s.beVertes) sar.push(pirk(s.beVertes) + " be vertės - sujungto pirkimo vertė gali būti per maža.");
    if (!g.darbai && global.GP_PLANO_GRUPES.centai(g0.verte) === global.GP_PLANO_GRUPES.centai(g.verte)) sar.push("Grupės vertė nesikeičia: šių pirkimų vertės sumuojamos ir palikus juos atskirus (" + global.GP_TEISE.cit(g.items[0].rusis === "Paslaugos" ? "vvm_paslaugos" : "vvm_prekes", law) + ").");
    if (g.darbai) sar.push("Darbai sumuojami, kai jie priklauso vienam projektui arba yra panašūs to paties statinio darbai (" + global.GP_TEISE.cit("vvm_darbai", law) + ").");
    sar.push("Vieną pirkimą galima skaidyti į dalis, kad galėtų dalyvauti ir mažesni tiekėjai; sprendimą priima organizacija (" + global.GP_TEISE.cit("dalys_sprendimas", law) + ").");
    out.innerHTML = rezultatas(palygink(A0, A1, p.id), A1, s.pirkimas, { sar: sar, po: "Vietoj " + kiek(s.nariai.length, "pirkimo", "pirkimų", "pirkimų") + " - vienas už <strong>" + M.eur(s.pirkimas.verte) + "</strong>",
      veiksmai: '<button type="button" class="btn secondary" data-veiksmas="skirtukas" data-tab="centralization">Panašūs pirkimai ir sprendimai</button><span class="muted">Planas nekeičiamas. Sprendimą sujungti įrašote prie panašių pirkimų.</span>' });
    RODOMA = "jungti";
  }

  /* ---- Karkasas ---- */
  function karkasas() {
    var b = '<option value="">- nenurodytas -</option>' + Object.keys(M.budai).map(function (k) { return '<option value="' + e(k) + '">' + e(k + " - " + M.budai[k].name) + "</option>"; }).join("");
    var seg = [["rasti", "Rasti kodą ir grupę"], ["keisti", "Pakeisti pirkimą"], ["jungti", "Sujungti pirkimus"]];
    $("grupiuPatarejas").innerHTML = '<h3>BVPŽ ir grupių patarėjas</h3><p class="muted">Parodo, su kuriais pirkimais sumuojama vertė, kiek liko iki ribų ir kas pasikeistų. Planas nekeičiamas.</p>'
      + '<div class="seg" role="group" aria-label="Ką norite sužinoti">' + seg.map(function (s) { return '<button type="button" class="seg-btn" data-veiksmas="gptRezimas" data-rezimas="' + s[0] + '" aria-pressed="' + (s[0] === REZIMAS) + '">' + s[1] + "</button>"; }).join("") + "</div>"
      + '<form class="gpt-forma" data-rez="rasti" novalidate><label for="gptRasti">Ką perkate arba BVPŽ kodas</label><div class="gpt-eil"><input type="text" id="gptRasti" placeholder="pvz., nešiojamieji kompiuteriai arba 30213100-6" autocomplete="off"><button type="submit" class="btn">Ieškoti</button></div></form>'
      + '<form class="gpt-forma" data-rez="keisti" novalidate><label for="gptPirk">Plano pirkimas</label><select id="gptPirk"></select><div id="gptKeistiLaukai" hidden><div class="form-row">'
      + '<div><label for="gptVerte">Vertė be PVM, €</label><input type="text" id="gptVerte" inputmode="decimal" autocomplete="off"></div><div><label for="gptBvpz">BVPŽ kodas</label><input type="text" id="gptBvpz" autocomplete="off"></div>'
      + '<div><label for="gptBudas">Pirkimo būdas</label><select id="gptBudas">' + b + '</select></div></div><button type="submit" class="btn">Palyginti</button></div></form>'
      + '<form class="gpt-forma" data-rez="jungti" novalidate><label for="gptJungti">Pirkimas</label><select id="gptJungti"></select><div id="gptKiti"></div><label for="gptJBudas">Sujungto pirkimo būdas (neprivaloma)</label><select id="gptJBudas">' + b + '</select><button type="submit" class="btn">Palyginti</button></form>'
      + '<div id="gptRez" aria-live="polite"></div>'
      + '<details class="gpt-kada"><summary>Kada pirkimai laikomi to paties tipo</summary><ul>' + [["vvm_prekes"], ["vvm_paslaugos"], ["vvm_abejojant"], ["vvm_nereguliarios"]].map(function (k) {
        var t = global.GP_TEISE.apie(k[0], "PI") || ""; return "<li>" + e(t.charAt(0).toUpperCase() + t.slice(1)) + ' <span class="muted">(' + e(global.GP_TEISE.cit(k[0], "PI")) + ")</span></li>"; }).join("") + "</ul></details>";
    var F = { rasti: rask, keisti: keisk, jungti: junk };
    Array.prototype.forEach.call(document.querySelectorAll("#grupiuPatarejas .gpt-forma"), function (f) { f.addEventListener("submit", function (ev) { ev.preventDefault(); F[f.dataset.rez](); }); });
    $("gptPirk").addEventListener("change", pasirinktas);
    $("gptJungti").addEventListener("change", function () { $("gptKiti").innerHTML = ""; RODOMA = null; $("gptRez").innerHTML = ""; jungiamieji(); });
    rezimas(REZIMAS);
  }
  function rezimas(r) {
    REZIMAS = r; RODOMA = null; $("gptRez").innerHTML = "";
    Array.prototype.forEach.call(document.querySelectorAll("#grupiuPatarejas .gpt-forma"), function (f) { f.hidden = f.dataset.rez !== r; });
    Array.prototype.forEach.call(document.querySelectorAll("#grupiuPatarejas .seg-btn"), function (b) { b.setAttribute("aria-pressed", String(b.dataset.rezimas === r)); });
    if (r !== "rasti" && !$("gptPirk").options[1]) $("gptRez").innerHTML = '<p class="muted">Plane pirkimų nėra - pirma įkelkite planą arba įrašykite pirkimą.</p>';
  }
  /* Kviečiama kaskart perpiešus skirtuką: sąrašai - pagal dabartinį planą, rodomas rezultatas perskaičiuojamas (kad neliktų pasenęs) */
  function atnaujink() {
    if (!$("grupiuPatarejas")) return;
    if (!$("gptRez")) karkasas();
    var a = M.apimtis(), sar = M.procs().filter(function (p) { return (a === "ALL" || p.imone === a) && !M.beProceduros(p); });
    var opt = '<option value="">- pasirinkite -</option>' + sar.map(function (p) { return '<option value="' + e(p.id) + '">' + e((M.keliosOrg() && a === "ALL" ? M.orgPav(p.imone) + ": " : "") + pav(p) + (p.verte > 0 ? " - " + M.eur(p.verte) : "")) + "</option>"; }).join("");
    var buvo = RODOMA, dingo = false;
    ["gptPirk", "gptJungti"].forEach(function (id) { var s = $(id), v = s.value; s.innerHTML = opt; s.value = v; if (s.selectedIndex < 0) { s.value = ""; if (v) dingo = true; } });
    if (dingo || !sar.length) { pasirinktas(); buvo = null; rezimas(REZIMAS); }
    jungiamieji();
    if (buvo === "rasti") rask(); else if (buvo === "keisti") keisk(); else if (buvo === "jungti") junk();
  }

  /* Pirkimo formos užuomina po BVPŽ kodu: su kuo šis pirkimas sumuojamas (p - įrašas su formos reikšmėmis) */
  function uzuomina(p) {
    var procs = M.procs(), yra = procs.some(function (x) { return x.id === p.id; });
    var A = M.analizuok(yra ? procs.map(function (x) { return x.id === p.id ? p : x; }) : procs.concat([p])), g = A.pagalId[p.id];
    if (!g || g.darbai || !(p.verte > 0)) return "";
    var kiti = g.items.length - 1;
    return M.pav(g) + ", " + M.metaiPav(g) + ": " + (kiti ? "vertė sumuojama su dar " + kiek(kiti, "pirkimu", "pirkimais", "pirkimų") + " - kartu " + M.eur(g.verte) : "kitų šios grupės pirkimų plane nėra") + ". Lygis pagal grupę - " + LYGIS[g.lygis].toLowerCase() + ". " + likutis(g, M.eur);
  }

  global.GP_GRUPIU_PATAREJAS = { palygink: palygink, galima: galima, sujunk: sujunk, kodel: kodel, likutis: likutis, paveikti: paveikti,
    prijunk: function (m) { M = m; }, atnaujink: atnaujink, rezimas: rezimas, uzuomina: uzuomina,
    reiksmes: function () { return { verte: global.GP_MONEY.sumaLauke($("gptVerte").value), bvpz: $("gptBvpz").value.trim(), budas: $("gptBudas").value }; } };
})(typeof window !== "undefined" ? window : this);
