/* ==========================================================================
 * PP-sutartys/pakeitimai-ui.js - sutarties pakeitimų įrankio sąsaja (GP_PAKEITIMAI_UI)
 *
 * Sutartys ir jų pakeitimų sąrašai saugomi tik šioje naršyklėje (raktas gprocure.pakeitimai, per GP_SAUGYKLA).
 * Į serverius siunčiama tik naudotojo veiksmu: pirkimo vykdytojo kodas (viešai paskelbtų sutarčių sąrašas paieškai; paieškos žodžiai
 * lieka naršyklėje) ir sutarties numeris - į G-Procure serverį
 * (vieši CVP IS sutarčių duomenys), indekso rinkinio kodas ir laikotarpis - į Lietuvos duomenų portalą, ES suderinto vartotojų kainų
 * indekso (nuo 2026-11-30) - į Eurostat duomenų bazę (rinkinio kodas, šalių grupės, bazės ir laikotarpis).
 * Veiksmai - per data-veiksmas (shared/ivykiai.js); puslapio CSP griežta, įterptų įvykių atributų nėra.
 * ========================================================================== */
;(function (global) {
  "use strict";
  var G = global.GP_PAKEITIMAI, DK = global.GP_PAKEITIMU_DOK, doc = global.document;
  if (!G || !doc) return;
  function $(id) { return doc.getElementById(id); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function forma(n, v, k, d) { n = Math.abs(n) % 100; var l = n % 10; return n > 10 && n < 20 ? d : l === 1 ? v : l >= 2 && l <= 9 ? k : d; }

  var B = { visos: [], kiti: [], nezinoma: "", saugykla: null }, S = null, ZING = 1, LAIKM = null, PASIRASYTA = "", TVIRTINA = "";
  /* PASIRINKTA - ką tik iš viešų duomenų pasirinktos sutarties užpildymo santrauka (1 žingsnio viršuje); ATVERTA - išskleistos 1 žingsnio dalys */
  var PASIRINKTA = null, ATVERTA = {};
  var ZINGSNIAI = ["Sutartis", "Pakeitimai", "Dokumentai"];
  /* Paieška viešai paskelbtų sutarčių sąraše: P.sar[organizacija] - gautas sąrašas (tik atmintyje), P.rasta - dabar rodomi rezultatai */
  var P = { org: "litgrid", q: "", kur: "visur", busena: "visos", rodoma: 12, sar: {}, rasta: [], ieskota: false, laikm: null, fetch: null };
  var KUR = [["visur", "Visur"], ["pav", "Pavadinime"], ["tiekejas", "Tiekėjas"], ["nr", "Numeris"]];
  var IKONOS = {
    lupa: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    sutartis: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6"/><path d="M9 17h4"/></svg>',
    keisti: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 7h11"/><path d="m12 4 3 3-3 3"/><path d="M20 17H9"/><path d="m12 14-3 3 3 3"/></svg>',
    dokumentas: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="m9 15 2 2 4-4"/></svg>',
    rodykle: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>'
  };

  /* ---------- saugykla ---------- */
  var TESTINE = false, ATMINTIS = null;
  try { TESTINE = /[?&]saugykla=testine(&|$)/.test(global.location.search) && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(global.location.hostname); } catch (e) {}
  function atmintine() { var d = {}; return { getItem: function (k) { return Object.prototype.hasOwnProperty.call(d, k) ? d[k] : null; }, setItem: function (k, v) { d[k] = String(v); }, removeItem: function (k) { delete d[k]; } }; }
  /* Kito skirtuko apsauga - tik tikrai naršyklės saugyklai: paduotai (testų) saugyklai ji netaikoma, kitaip šio lango matyta tikros
     saugyklos reikšmė būtų lyginama su kitos saugyklos turiniu ir antras įrašymas būtų atmestas. */
  function saug() { var o = {}; if (B.saugykla) o.saugykla = B.saugykla; else if (TESTINE) { ATMINTIS = ATMINTIS || atmintine(); o.saugykla = ATMINTIS; } else o.kitasSkirtukas = "Sutarties pakeitimai"; return o; }
  function skaityk() {
    var o = saug();
    o.tikrink = function (v) { return (v && typeof v === "object" && Array.isArray(v.sutartys)) || "netinkama sutarčių įrašo sandara"; };
    var r = global.GP_SAUGYKLA.skaityk(G.RAKTAS, o);
    B.nezinoma = r.busena === "sugadinta" || r.busena === "neprieinama" ? global.GP_SAUGYKLA.pranesimas(r, "Sutarties pakeitimai") : "";
    B.visos = []; B.kiti = [];
    if (r.busena === "yra") r.reiksme.sutartys.forEach(function (x) { var s = G.sutartiesForma(x); if (s) B.visos.push(s); else B.kiti.push(x); });
  }
  function rasyk() {
    if (B.nezinoma) return { ok: false };
    var r = global.GP_SAUGYKLA.rasyk(G.RAKTAS, { schema: G.SCHEMA, sutartys: B.visos.concat(B.kiti) }, saug());
    if (!r.ok && global.GP_BUSENA) global.GP_BUSENA.juosta({ raktas: "pakeitimai", tipas: "klaida", tekstas: global.GP_SAUGYKLA.pranesimas(r, "Sutarties pakeitimai") });
    else if (global.GP_BUSENA && global.GP_BUSENA.juostaSlepk) global.GP_BUSENA.juostaSlepk("pakeitimai");
    zyma(r.ok ? "Išsaugota " + new Date().toTimeString().slice(0, 5) : "Neišsaugota", !r.ok);
    return r;
  }
  function zyma(t, klaida) { var z = $("psZymaT"); if (z) { z.textContent = t; z.parentNode.classList.toggle("header-zyma--klaida", !!klaida); } }
  function issaugok() {
    if (!S) return;
    S.keista = new Date().toISOString();
    clearTimeout(LAIKM);
    LAIKM = setTimeout(issaugokDabar, 500);
  }
  function issaugokDabar() {
    clearTimeout(LAIKM); LAIKM = null;
    if (!S) return { ok: true };
    var i = B.visos.map(function (x) { return x.id; }).indexOf(S.id);
    if (i >= 0) B.visos[i] = S; else B.visos.unshift(S);
    return rasyk();
  }
  function naujasId() { return "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function siandien() { return global.GP_WORKDAYS ? global.GP_WORKDAYS.siandien() : new Date().toISOString().slice(0, 10); }

  /* ---------- laukai ---------- */
  function rodomaReiksme(tipas, v) {
    if (v == null) return "";
    if (tipas === "suma" || tipas === "pokytis") return G.eur(v);
    if (tipas === "indeksas") return G.fiks(v, 4);
    if (tipas === "skaicius") return String(v).replace(".", ",");
    if (tipas === "metai") return String(v).slice(0, 4);
    return String(v);
  }
  function lid(k) { return "ps-" + k.replace(/\./g, "-"); }
  /* o: { k, pav, tipas, v, uz, pvz, klase, parinktys: [[reikšmė, pavadinimas]], perpiesk, eil, privalomas, plotis } */
  function lauk(o) {
    var id = lid(o.k), bendri = ' id="' + id + '" data-kelias="' + esc(o.k) + '" data-tipas="' + (o.tipas || "tekstas") + '"' + (o.perpiesk ? ' data-perpiesk="1"' : "") + (o.tipas === "menuo" ? ' data-buvo="' + esc(o.v || "") + '"' : "") +
      (o.uz ? ' aria-describedby="' + id + '-uz"' : "") + (o.privalomas ? ' aria-required="true"' : ""), vidus;
    var ivykiai = ' data-veiksmas-input="psLaukas" data-veiksmas-change="psLaukasBaigtas"';
    if (o.tipas === "bool") {
      return '<div class="ps-lauk ps-lauk--bool ' + (o.klase || "") + '"><label><input type="checkbox"' + bendri + ' data-veiksmas-change="psLaukasBaigtas"' + (o.v ? " checked" : "") + "> <span>" + esc(o.pav) + "</span></label>" +
        (o.uz ? '<p class="ps-uz" id="' + id + '-uz">' + esc(o.uz) + "</p>" : "") + "</div>";
    }
    if (o.parinktys) {
      vidus = "<select" + bendri + ' data-veiksmas-change="psLaukasBaigtas">' + o.parinktys.map(function (p) { return '<option value="' + esc(p[0]) + '"' + (String(o.v == null ? "" : o.v) === String(p[0]) ? " selected" : "") + ">" + esc(p[1]) + "</option>"; }).join("") + "</select>";
    } else if (o.eil) {
      vidus = "<textarea" + bendri + ivykiai + ' rows="' + o.eil + '" autocomplete="off" placeholder="' + esc(o.pvz || " ") + '">' + esc(o.v == null ? "" : o.v) + "</textarea>";
    } else {
      var tp = o.tipas === "data" ? "date" : o.tipas === "menuo" ? "month" : "text";
      vidus = '<input type="' + tp + '"' + bendri + ivykiai + ' autocomplete="off" value="' + esc(rodomaReiksme(o.tipas, o.v)) + '"' + (tp === "text" || tp === "month" ? ' placeholder="' + esc(o.pvz || " ") + '"' : "") +
        (o.tipas === "suma" || o.tipas === "indeksas" || o.tipas === "skaicius" || o.tipas === "sveikas" || o.tipas === "metai" ? ' inputmode="decimal"' : "") + ">";
    }
    return '<div class="ps-lauk ' + (o.klase || "") + '"><label for="' + id + '">' + esc(o.pav) + (o.privalomas ? ' <span class="ps-zv" aria-hidden="true">*</span>' : "") + "</label>" + vidus +
      (o.uz ? '<p class="ps-uz" id="' + id + '-uz">' + esc(o.uz) + "</p>" : "") + (o.po || "") + "</div>";
  }
  function isLauko(el) {
    var tp = el.getAttribute("data-tipas"), v = el.type === "checkbox" ? el.checked : el.value, M = global.GP_MONEY, t = String(v).trim();
    if (tp === "bool") return { v: !!v, ok: true };
    if (tp === "suma") { if (!t) return { v: null, ok: true }; var s = M ? M.sumaLauke(t) : null; return { v: s, ok: s != null }; }
    /* Kainos pokytis: gali būti 0 (kaina nekeista) arba neigiamas (sumažinta). Iki 2026-12-23 laukas priėmė tik teigiamą sumą, nors patikra prašė įrašyti 0 */
    if (tp === "pokytis") {
      if (!t) return { v: null, ok: true };
      var zn = /^([+\-\u2212\u2013])?\s*(.*)$/.exec(t), nul = /^0+([.,]0+)?\s*(€|eur)?$/i.test(zn[2]), ps = nul ? 0 : M ? M.sumaLauke(zn[2]) : null;
      return { v: ps == null ? null : ps && zn[1] && zn[1] !== "+" ? -ps : ps, ok: ps != null };
    }
    if (tp === "indeksas" || tp === "skaicius") { if (!t) return { v: null, ok: true }; var n = M ? M.parseSkaicius(t) : parseFloat(t.replace(",", ".")); return { v: n != null && isFinite(n) && n >= 0 ? n : null, ok: n != null && isFinite(n) && n >= 0 }; }
    if (tp === "sveikas") { if (!t) return { v: null, ok: true }; return /^\d{1,3}$/.test(t) ? { v: +t, ok: true } : { v: null, ok: false }; }
    /* metinis indekso vidurkis: „2024“ -> „2024-12“ */
    if (tp === "metai") { if (!t) return { v: "", ok: true }; return /^20\d{2}$/.test(t) ? { v: t + "-12", ok: true } : { v: "", ok: false }; }
    if (tp === "menuo") { if (!t) return { v: "", ok: true }; var m = global.GP_OSP_INDEKSAI ? global.GP_OSP_INDEKSAI.menuo(t) : t; return { v: m || "", ok: !!m }; }
    return { v: v, ok: true };
  }
  var METINIS_IKI = false;   // ar prieš keičiant indeksą laikotarpis buvo metai
  function nustatyk(kelias, v) {
    var p = kelias.split(".");
    if (p[0] === "s") { S.sutartis[p[1]] = v; if (p[1] === "pavadinimasKilm") S.sutartis.pavS = ""; if (p[1] === "pradineVerte") S.sutartis.verS = ""; if (p[1] === "forma") S.sutartis.formaS = ""; }
    else if (p[0] === "r") S.rengiamas[p[1]] = v;
    else if (p[0] === "a" && S.ankstesni[+p[1]]) S.ankstesni[+p[1]][p[2]] = v;
    else if (p[0] === "n" && S.sutartis.nariai && S.sutartis.nariai[+p[1]]) S.sutartis.nariai[+p[1]][p[2]] = v;
    else if (p[0] === "b") {
      var b = S.rengiamas.blokai[+p[1]];
      if (!b) return;
      if (p[2] === "t") b.taisykle[p[3]] = v;
      else if (p[2] === "esm" && b.esm) b.esm[p[3]] = v;
      else if (p[2] === "kr" && b.kr) b.kr[p[3]] = v;
      else if (p[2] === "tm" && b.terminai && b.terminai[+p[3]]) b.terminai[+p[3]][p[4]] = v;
      else if (p[2] === "mk" && b.mokejimai && b.mokejimai[+p[3]]) b.mokejimai[+p[3]][p[4]] = v;
      else if (p[2] === "e" && b.eilutes[+p[3]]) {
        var e = b.eilutes[+p[3]];
        if (p[4] === "indeksas") METINIS_IKI = G.metinisB(b);
        e[p[4]] = v;
        if (p[4] === "pr") e.prS = v == null ? "" : "ranka";
        if (p[4] === "pb") e.pbS = v == null ? "" : "ranka";
        if (p[4] === "suma") e.sumaS = "";
      } else b[p[2]] = v;
    } else if (p[0] === "g" && global.GP_GARANTIJA) {
      /* Sutarties įvykdymo užtikrinimo patikra (1 žingsnis) */
      if (!S.garantija) S.garantija = global.GP_GARANTIJA.forma({ rusis: "sutarties" });
      S.garantija[p[1]] = v;
    } else if (p[0] === "pr" && global.GP_PRASYMAS) {
      /* Tiekėjo prašymo pakeisti kainą patikra (2 žingsnis) */
      var q = S.prasymas = S.prasymas || global.GP_PRASYMAS.naujas();
      if (p[1] === "e" && q.eilutes[+p[2]]) q.eilutes[+p[2]][p[3]] = v;
      else if (p[1] === "ir") q.irodymai[p[2]] = !!v;
      else { q[p[1]] = v; if (p[1] === "indNuo" || p[1] === "indIki") q.indS = ""; }
    } else if (kelias === "x.pasirasyta") PASIRASYTA = v;
  }
  /* Po reikšmės pakeitimo - priklausomi pakeitimai (kiti laukai, kurie seka šį). */
  function pasekmes(kelias, v, pakito) {
    var p = kelias.split("."), I = global.GP_OSP_INDEKSAI;
    if (p[0] === "pr" && (p[1] === "indeksas" || p[1] === "nuo" || p[1] === "iki") && pakito && S.prasymas && S.prasymas.indS === "osp") {
      S.prasymas.indNuo = S.prasymas.indIki = null; S.prasymas.indS = ""; S.prasymas.indGauta = "";
    }
    if (kelias === "s.vykdytojas") {
      var O = global.GP_ORG, o = O && O.pagalId(v), rk = O && O.rekvizitai(v);
      if (o) { S.sutartis.pirkejoPav = TEISINIS[v] || o.pavadinimas || S.sutartis.pirkejoPav; S.sutartis.pirkejoKodas = rk ? rk.kodas : ""; S.sutartis.pirkejoAdresas = rk ? rk.adresas : ""; }
    }
    if (p[0] === "b" && S.rengiamas.blokai[+p[1]]) {
      var b = S.rengiamas.blokai[+p[1]];
      /* Pakeitus laikotarpio mėnesį, iš šaltinio gautos to mėnesio reikšmės nebetinka; ranka įrašytos lieka. */
      if (p[2] === "pradzia" && pakito) b.eilutes.forEach(function (e) { if (e.prS === "osp") { e.pr = null; e.prS = ""; } });
      if (p[2] === "pabaiga" && pakito) b.eilutes.forEach(function (e) { if (e.pbS === "osp") { e.pb = null; e.pbS = ""; } });
      if (p[2] === "e" && p[4] === "indeksas") {
        var e = b.eilutes[+p[3]], k = G.indKat(v);
        /* mėnesinis <-> metinis indeksas: laikotarpis kitoks (metai ar mėnuo) - įrašytas netinka, išskyrus perimtą iš ankstesnio perskaičiavimo */
        if (pakito && METINIS_IKI !== G.metinisB(b)) { var am = G.paskutinisInd(S); ["pradzia", "pabaiga"].forEach(function (q) { if (b[q] && b[q] !== am) b[q] = ""; }); }
        e.pav = k ? k.pav : ""; e.saltinis = ""; e.serija = ""; e.pr = e.pb = null; e.prS = e.pbS = "";
      }
      /* Kita Eurostat serija (šalių grupė ar bazė) - gautos reikšmės nebetinka */
      if (p[2] === "e" && p[4] === "serija" && pakito) { var es = b.eilutes[+p[3]]; if (es.prS === "osp") { es.pr = null; es.prS = ""; } if (es.pbS === "osp") { es.pb = null; es.pbS = ""; } }
      if (p[2] === "e" && p[4] === "slenksciui" && v) b.eilutes.forEach(function (x, i) { if (i !== +p[3]) x.slenksciui = false; });
      /* Vienašalis nutraukimas: pasirinkus pagrindą - formos nutraukimo punktas ir įspėjimo terminas (kol žmogus punkto nekeitė); pakeitus punktą - jau žmogaus */
      if (b.tipas === "nutr" && (p[2] === "pagrindas" || p[2] === "istPunktas") && pakito) G.nutrTaikyk(b, S);
      if (b.tipas === "nutr" && (p[2] === "punktas" || p[2] === "dok" || p[2] === "papunktis") && pakito) b.punktasS = "";
    }
  }

  /* ---------- pradžia: sutarties paieška, pradėtos sutartys ---------- */
  function pjOrganizacijos() {
    var O = global.GP_ORG;
    return O ? O.ORGANIZACIJOS.filter(function (o) { return (o.rezimasTiketinas === "PI" || o.rezimasTiketinas === "VPI") && /^\d{7,9}$/.test(o.jarKodas || ""); }) : [];
  }
  function orgIrasas(id) { var O = global.GP_ORG; return O ? O.pagalId(id) : null; }
  function paieskaYra() { var V = global.GP_VIESOS_SUTARTYS; return !!(V && V.sarasas && global.GP_BUSENA && pjOrganizacijos().length); }
  /* Tekstas su pažymėtais rastais žodžiais (žymima pagal vietas originaliame tekste; viskas ekranuojama) */
  function zymek(t, zodziai) {
    t = String(t == null ? "" : t);
    var v = zodziai && zodziai.length ? G.zymiuVietos(t, zodziai) : [], h = "", i = 0;
    v.forEach(function (x) { h += esc(t.slice(i, x[0])) + "<mark>" + esc(t.slice(x[0], x[1])) + "</mark>"; i = x[1]; });
    return h + esc(t.slice(i));
  }
  /* Pradėta sutartis - pagal numerį ir, kai abu žinomi, kitos Šalies kodą bei sudarymo datą: LITGRID sąraše numeriai kartojasi */
  /* Pirkimo vykdytojų pavadinimai susitarime - su kabutėmis, kaip jų sutartyse */
  /* Tiekėjų grupės nariai (be pirmojo - Sutartyje nurodyto tiekėjo, kuris atstovauja grupei) */
  function narSk(s) { return (s.nariai || []).filter(function (n) { return n.pav; }).length; }
  function narPastaba(s) {
    var vt = s.viesiTiekejai;
    return vt > 1 ? '<p id="psNarPast" class="ps-pastaba' + (narSk(s) + 1 < vt ? "" : " ps-pastaba--ok") + '">Pagal viešus CVP IS duomenis Sutartį sudarė <b>' + vt + " tiekėjai</b> - tiekėjų grupė. " +
        (narSk(s) + 1 < vt ? "Įrašykite kitus grupės narius: susitarime kita Šalis bus nurodyta kaip tiekėjų grupė, kuriai atstovauja aukščiau įrašytas tiekėjas." : "Visi grupės nariai įrašyti.") + "</p>"
      : '<p id="psNarPast" class="ps-uz">Jei Sutartį sudarė tiekėjų grupė (jungtinės veiklos partneriai), įrašykite kitus narius - aukščiau įrašytas tiekėjas susitarime bus nurodytas kaip grupei atstovaujantis.</p>';
  }
  function saliuSantrauka(s) { return [s.pirkejoPav, s.tiekejoPav ? s.tiekejoPav + (narSk(s) ? " (tiekėjų grupė)" : "") : ""].filter(Boolean).join(" ir ") || "neįrašyta"; }
  function nariuHtml(s) {
    var n = s.nariai || [];
    var h = '<div class="ps-nariai" role="group" aria-labelledby="psNarH"><h3 id="psNarH" class="ps-h4">Tiekėjų grupė</h3>' + narPastaba(s);
    n.forEach(function (x, i) {
      h += '<div class="ps-ank ps-ank--narys" role="group" aria-label="Tiekėjų grupės narys ' + (i + 2) + '">' + lauk({ k: "n." + i + ".pav", pav: "Grupės nario pavadinimas", v: x.pav, pvz: "pvz., UAB „Pavyzdys“" }) +
        lauk({ k: "n." + i + ".kodas", pav: "Juridinio asmens kodas", v: x.kodas }) + lauk({ k: "n." + i + ".adresas", pav: "Buveinė", v: x.adresas, klase: "ps-lauk--plati" }) +
        '<div class="ps-ank-v"><button type="button" class="ps-btn ps-btn--maz" data-veiksmas="psSalinkNari" data-i="' + i + '" aria-label="Pašalinti tiekėjų grupės narį ' + (i + 2) + '">Pašalinti</button></div></div>';
    });
    if (n.length < G.RIBOS.nariu) h += '<button type="button" class="ps-btn" data-veiksmas="psPridekNari">Pridėti grupės narį</button>';
    return h + "</div>";
  }
  var TEISINIS = { "amber-grid": "AB „Amber Grid“", "energy-cells": "UAB „Energy cells“", "epso-g": "UAB „EPSO-G“" };
  function pradeta(x) {
    if (!x || !x.nr) return null;
    var kod = x.tiekejas && x.tiekejas.kodas;
    return B.visos.filter(function (v) {
      var s = v.sutartis;
      return s.nr === x.nr && (!kod || !s.tiekejoKodas || s.tiekejoKodas === kod) && (!x.sudaryta || !s.data || s.data === x.sudaryta);
    })[0] || null;
  }
  var BUSENU_T = { galioja: "Galioja", baigiasi: "Baigiasi", baigesi: "Galiojimas baigėsi", nezinoma: "Galiojimo data nepaskelbta" };
  function cvpisNuoroda() {
    var V = global.GP_VIESOS_SUTARTYS;
    return V && V.CVPIS_SUTARTYS ? '<a href="' + esc(V.CVPIS_SUTARTYS) + '" target="_blank" rel="noopener noreferrer">Ieškoti CVP IS sutarčių puslapyje</a>' : "";
  }
  /* Kitos Šalies šaltinis dar nenurodė: faktas, nuoroda ir (jei yra) to paties pirkimo tiekėjas kaip siūlymas - įrašomas tik patvirtinus */
  function saliuNeraHtml(s) {
    if (!s.saliuNera || s.tiekejoPav) return "";
    var t = s.siulTiekejas;
    return '<div id="psSaliuNera" class="ps-pastaba"><p>Šaltinis tiekėjo dar nenurodo. Kitą Šalį įrašykite iš Sutarties arba pasitikrinkite: ' + cvpisNuoroda() + ".</p>" +
      (t ? "<p><b>Siūloma (nepatvirtinta):</b> " + esc(t.pav) + " (" + esc(t.kodas) + ") - to paties pirkimo " + (t.pagalNr ? "sutarties Nr. " + esc(t.pagalNr) : "kitos sutarties") + " tiekėjas. Jei pirkimas turi kelias dalis, tiekėjas gali būti kitas.</p>" +
        '<button type="button" class="ps-btn" data-veiksmas="psTvirtinkTiekeja">Patvirtinti tiekėją</button>' : "") + "</div>";
  }
  function rezEilute(r, i, zod) {
    var x = r.x, bs = G.viesosBusena(x, siandien()), pr = pradeta(x), n = x.pakeitimai.filter(function (p) { return !p.bendras && !p.panasus; }).length;
    var bz = bs.kodas === "baigiasi" ? (bs.liko === 0 ? "Galioja iki šiandien" : "Baigiasi po " + bs.liko + " d. (" + x.galiojaV + ")") : bs.kodas === "galioja" ? "Galioja iki " + x.galiojaV
      : bs.kodas === "baigesi" ? "Paskelbta galiojimo pabaiga - " + x.galiojaV : BUSENU_T.nezinoma;
    var kitur = r.kur.filter(function (k) { return k !== "pav"; }).map(function (k) { return { tiekejas: "tiekėjas", nr: "numeris", pirkimoNr: "pirkimo numeris" }[k]; }).filter(Boolean);
    return '<li class="ps-rz-el"><button type="button" class="ps-rz" data-veiksmas="psPasirink" data-i="' + i + '">' +
      '<span class="ps-rz-k"><span class="ps-rz-p">' + (x.pav ? zymek(x.pav, zod) : "Sutartis be pavadinimo") + "</span>" +
      '<span class="ps-rz-d">' + [x.nr ? "Nr. " + zymek(x.nr, zod) : "", x.tiekejas ? zymek(x.tiekejas.pav, zod) + (x.tiekejasIsFailo ? " (iš įkelto failo)" : "") : x.tiekejasNerodomas ? "kita Šalis viešuose duomenyse neatskleista"
        : x.saliuNera ? "šaltinis tiekėjo dar nenurodo" + (x.siulomasTiekejas ? " (siūloma: " + zymek(x.siulomasTiekejas.pav, zod) + ")" : "") : "šaltinis tiekėjo nenurodo", x.sudaryta ? "sudaryta " + esc(x.sudaryta) : ""].filter(Boolean).join(' <span aria-hidden="true">·</span> ') + "</span>" +
      '<span class="ps-zymos"><span class="ps-zyme ps-zyme--' + (bs.kodas === "galioja" ? "ok" : bs.kodas === "baigiasi" ? "reng" : "pilka") + '">' + esc(bz) + "</span>" +
      (n ? '<span class="ps-zyme">paskelbtų pakeitimų: ' + n + "</span>" : "") + (pr ? '<span class="ps-zyme ps-zyme--pagr">jau pradėta šioje naršyklėje</span>' : "") +
      (kitur.length && zod.length ? '<span class="ps-zyme ps-zyme--tyli">rasta pagal: ' + esc(kitur.join(", ")) + "</span>" : "") + "</span></span>" +
      '<span class="ps-rz-s"><span class="ps-rz-v">' + (x.verte != null ? esc(G.eur(x.verte)) + " Eur" : "vertė nepaskelbta") + '</span><span class="ps-rz-vp">' + (x.verte != null ? "paskelbta vertė" : "") + "</span>" +
      '<span class="ps-rz-t">' + (pr ? "Tęsti" : "Pasirinkti") + " " + IKONOS.rodykle + "</span></span></button></li>";
  }
  /* Tiekėjai iš žmogaus atsisiųsto CVP IS sutarčių failo (cvpis-eksportas.js) - tik kai sąraše yra sutarčių be tiekėjo */
  function failoHtml(d) {
    if (!global.GP_CVPIS_EKSPORTAS || (!d.failas && !d.sutartys.some(function (x) { return x.saliuNera; }))) return "";
    return '<div class="ps-rez-failas"><p class="ps-uz">Trūkstamus tiekėjus galima papildyti iš CVP IS sutarčių puslapyje eksportuoto CSV failo. Failas skaitomas tik šioje naršyklėje ir niekur nesiunčiamas.</p>' +
      '<button type="button" class="ps-btn ps-btn--maz" data-veiksmas="psCvpisImportas">Įkelti CVP IS sutarčių failą</button>' +
      '<input type="file" id="psCvpisFailas" accept=".csv,text/csv" hidden aria-label="CVP IS sutarčių failas (CSV)" data-veiksmas-change="psCvpisFailas">' +
      '<p class="ps-uz" id="psCvpisRez" role="status">' + esc(d.failas || "") + "</p></div>";
  }
  function ikelkCvpis(f) {
    var E = global.GP_CVPIS_EKSPORTAS, org = P.org, d = P.sar[org], oi = orgIrasas(org);
    if (!f || !d) return Promise.resolve(null);
    return E.isFailo(f).catch(function () { return { ok: false, rusis: "skaitymas", rasti: [] }; }).then(function (r) {
      if (r.ok) {
        var x = E.pritaikyk(d.sutartys, r.eilutes, oi ? oi.jarKodas : "", G.viesaSutartis);
        d.sutartys = x.sutartys;
        d.failas = "Iš failo papildyta tiekėjų: " + x.papildyta + "; sutarčių be tiekėjo liko: " + x.liko + ".";
      } else d.failas = E.klaidosTekstas(r);
      if (!S && P.org === org) { pieskRez(); var m = doc.querySelector('[data-veiksmas="psCvpisImportas"]'); if (m) m.focus(); }
      return r;
    });
  }
  function rezHtml() {
    var d = P.sar[P.org];
    if (!d) return "";
    var R = G.ieskok(d.sutartys, P.q, { kur: P.kur, busena: P.busena, dabar: siandien() }), sk = R.skaiciai, V = global.GP_VIESOS_SUTARTYS;
    P.rasta = R.rasta;
    var rodoma = R.rasta.slice(0, P.rodoma), org = orgIrasas(P.org), h = "";
    var kada = d.meta && d.meta.atnaujinta && V ? V.atnaujinta(d.meta.atnaujinta, "lt") : "";
    h += '<div class="ps-rez-g"><p class="ps-rez-sk" id="psRezSk" role="status">' + (R.zodziai.length ? "Rasta: <b>" + sk.visos + "</b> iš " + d.sutartys.length : "<b>" + d.sutartys.length + "</b> " + forma(d.sutartys.length, "paskelbta sutartis", "paskelbtos sutartys", "paskelbtų sutarčių")) +
      (org ? " · " + esc(org.pavadinimas) : "") + "</p>" +
      '<div class="ps-seg" role="group" aria-label="Rodyti pagal galiojimą">' + [["visos", "Visos", sk.visos], ["galioja", "Galiojančios", sk.galioja], ["baigesi", "Pasibaigusios", sk.baigesi]].map(function (b) {
        return '<button type="button" class="ps-seg-m" data-veiksmas="psBusena" data-b="' + b[0] + '" aria-pressed="' + (P.busena === b[0]) + '">' + b[1] + ' <span class="ps-seg-n">' + b[2] + "</span></button>";
      }).join("") + "</div></div>";
    if (!R.rasta.length) {
      h += '<div class="ps-nerasta"><p><b>' + (sk.visos ? "Pagal šį filtrą sutarčių nėra." : "Tokios sutarties tarp paskelbtų nerasta.") + "</b> " +
        (sk.visos ? "Pasirinkite „Visos“." : (P.kur && P.kur !== "visur" ? "Ieškota tik lauke „" + ({ pav: "Pavadinime", tiekejas: "Tiekėjas", nr: "Numeris" }[P.kur] || P.kur) + "“ - pasirinkite „Visur“ arba " : "Pabandykite ") + "trumpesnį žodį (pvz., tik objekto pavadinimą). Viešuose duomenyse yra tik paskelbtos rašytinės sutartys.") + "</p>" +
        '<button type="button" class="ps-btn" data-veiksmas="psNauja">Įrašyti sutartį ranka</button></div>';
    } else {
      h += '<ul class="ps-rz-sar">' + rodoma.map(function (r, i) { return rezEilute(r, i, R.zodziai); }).join("") + "</ul>";
      if (R.rasta.length > rodoma.length) h += '<div class="ps-rez-d"><button type="button" class="ps-btn" data-veiksmas="psDaugiau">Rodyti daugiau (liko ' + (R.rasta.length - rodoma.length) + ")</button></div>";
    }
    h += '<p class="ps-uz ps-rez-salt">' + (V ? esc((V.kilmesTekstas && V.kilmesTekstas(d.saltiniai)) || V.saltiniuTekstas(["vda"], "lt")) : "") + (kada ? " Sąrašas atnaujintas " + esc(kada) + "." : "") + (d.iki ? ' <span class="ps-rez-iki">' + esc(G.duomenuIkiTekstas(d.iki, siandien())) + "</span>" : "") + " Galiojimas rodomas pagal paskelbtą datą - pratęsta sutartis gali būti tarp pasibaigusių." + (d.apribota ? " Rodomos tik naujausios sutartys - sąrašas apribotas." : "") +
      (d.meta && d.meta.klaida ? " Naujesnio sąrašo gauti nepavyko - rodomas ankstesnis." : "") + "</p>";
    var pap = V && V.papildymoTekstas ? V.papildymoTekstas(d.papildymas) : "";
    if (pap) h += '<p class="ps-uz ps-rez-pap">' + esc(pap) + (d.papildymas.klaida ? "" : " " + cvpisNuoroda()) + "</p>";
    return h + failoHtml(d);
  }
  function pieskRez() {
    var v = $("psRez");
    if (!v) return;
    v.innerHTML = rezHtml();
    var k = $("psKaip"); if (k) k.hidden = !!P.sar[P.org];
    doc.querySelectorAll('[data-veiksmas="psKur"]').forEach(function (m) { m.setAttribute("aria-pressed", String(m.getAttribute("data-kur") === P.kur)); });
  }
  /* Sąrašas gaunamas vieną kartą organizacijai (tik atmintyje); nepavykus - klaida su „Bandyti dar kartą“, niekada „sutarčių nėra“ */
  var SARASO_T = { neidiegta: "Sutarčių paieška G-Procure serveryje dar neįdiegta - sutarties duomenis įrašykite ranka.", rysys: "G-Procure serveris nepasiekiamas. Bandykite dar kartą arba įrašykite sutartį ranka.",
    saltinis: "Viešų sutarčių duomenų šaltinis šiuo metu neatsako. Bandykite vėliau arba įrašykite sutartį ranka.", parametrai: "Šiai organizacijai sutarčių sąrašo gauti negalima.",
    uzimta: "Per daug užklausų - palaukite minutę ir bandykite dar kartą.", ruosiama: "Serveris dar renka sutarčių sąrašą - pabandykite po minutės." };
  function gaukSarasa(o) {
    var V = global.GP_VIESOS_SUTARTYS, org = P.org, oi = orgIrasas(org), sel = "#psIeskaBusena";
    if (P.sar[org]) { pieskRez(); return Promise.resolve({ ok: true }); }
    if (!paieskaYra() || !oi) return Promise.resolve(null);
    if (P.kraunama === org) return Promise.resolve(null);
    P.kraunama = org;
    return global.GP_BUSENA.vykdyk(sel, { tekstas: "Gaunamas viešai paskelbtų " + oi.pavadinimas + " sutarčių sąrašas...", atsaukiama: true, kartoti: function () { return gaukSarasa(o); },
      veiksmas: function (signal, h) {
        return V.sarasas(oi.jarKodas, { signal: signal, fetch: (o && o.fetch) || P.fetch || undefined, lauktiMs: o && o.lauktiMs,
          eiga: function () { if (h && h.atnaujink) h.atnaujink("Serveris renka sutarčių sąrašą iš viešo šaltinio - pirmą kartą tai gali užtrukti iki poros minučių..."); } }).then(function (r) {
          if (r && r.rusis === "atsaukta") throw Object.assign(new Error("Aborted"), { name: "AbortError" });
          if (!r || !r.ok) throw new Error(SARASO_T[r && r.rusis] || SARASO_T.rysys);
          return r;
        });
      } }).then(function (rez) {
      if (P.kraunama === org) P.kraunama = "";
      if (!rez || !rez.ok) return rez;
      var r = rez.reiksme;
      var sar = G.viesasSarasas(r.sutartys);
      P.sar[org] = { sutartys: sar, viso: r.viso, apribota: r.apribota, meta: r.meta, papildymas: r.papildymas || null, saltiniai: r.saltiniai || null, iki: G.duomenuIki(sar, siandien()) };
      if (!S && P.org === org) pieskRez();
      return rez;
    });
  }
  function ieskokDabar(o) {
    var q = $("psQ"); if (q) P.q = q.value;
    P.ieskota = true; P.rodoma = 12;
    return gaukSarasa(o).then(function (r) { if (P.sar[P.org]) pieskRez(); return r; });
  }
  function pasirink(x) {
    var pr = pradeta(x);
    if (pr) { atverk(pr.id); return; }
    var oi = orgIrasas(P.org), O = global.GP_ORG, rk = O ? O.rekvizitai(P.org) : null;
    S = G.naujaSutartis(naujasId());
    if (oi) { S.sutartis.vykdytojas = oi.id; S.sutartis.pirkejoPav = TEISINIS[oi.id] || oi.pavadinimas; S.sutartis.pirkejoKodas = rk ? rk.kodas : (oi.jarKodas || ""); S.sutartis.pirkejoAdresas = rk ? rk.adresas : ""; }
    var r = G.isSaraso(S, x, { dabar: siandien() });
    PASIRINKTA = r && r.ok ? { pildyta: r.pildyta, pakeitimu: r.pakeitimu, kelios: !!r.keliosSutartys, abejotini: r.abejotini || [], iki: P.sar[P.org] ? P.sar[P.org].iki : null } : null;
    ZING = 1; TVIRTINA = ""; B.visos.unshift(S); rasyk();
    piesk("#psKortele"); global.scrollTo(0, 0);
  }
  function pradetuHtml() {
    var dsn = siandien(), h = "", arti = G.artimiausi(B.visos, dsn);
    if (!B.visos.length && !arti.length) return "";
    h += '<section class="ps-card ps-pradetos" aria-labelledby="psSarH"><div class="ps-eil"><h2 id="psSarH">Jūsų sutartys šioje naršyklėje</h2><span class="ps-uz">Tęskite ten, kur baigėte - niekas niekur nesiunčiama.</span></div>';
    if (arti.length) h += '<div class="ps-arti" role="group" aria-labelledby="psArtiH"><h3 id="psArtiH" class="ps-h4">Artimiausi darbai</h3><ul>' + arti.map(function (x) {
      return '<li class="ps-arti-el' + (x.veluoja ? " ps-arti-el--vel" : "") + '"><span class="ps-arti-d">' + esc(x.iki) + (x.veluoja ? " · vėluojama " + (-x.liko) + " d." : x.liko === 0 ? " · šiandien" : " · liko " + x.liko + " d.") + "</span>" +
        '<span class="ps-arti-t">Sutartis ' + esc(x.sutartis) + ": " + esc(x.tekstas) + "</span>" +
        (x.ai >= 0 || x.ai === -2 ? '<button type="button" class="ps-btn ps-btn--maz" data-veiksmas="psAtlikta" data-id="' + esc(x.id) + '" data-a="' + x.ai + '" data-p="' + x.pi + '" aria-label="Atlikta: ' + esc(x.tekstas) + '">Atlikta</button>' : "") + "</li>";
    }).join("") + '</ul><p class="ps-uz">Priminimai sudaromi iš pasirašytų susitarimų terminų („Kas toliau“) ir Sutarties galiojimo pabaigos. Jie saugomi tik šioje naršyklėje.</p></div>';
    h += '<ul class="ps-sar">' + B.visos.map(function (x) {
      var s = x.sutartis, n = x.ankstesni.length, bl = x.rengiamas.blokai.length;
      return '<li class="ps-sar-el"><button type="button" class="ps-sut" data-veiksmas="psAtverk" data-id="' + esc(x.id) + '"><span class="ps-sut-p">' + esc(s.pavadinimasKilm ? G.sutartiesZodis(s.pavadinimasKilm, "sutartis") || s.pavadinimasKilm : (s.viesaPav || "Sutartis be pavadinimo")) + "</span>" +
        '<span class="ps-sut-d">' + esc([s.nr ? "Nr. " + s.nr : "", s.tiekejoPav].filter(Boolean).join(" · ") || "duomenys dar neįrašyti") + "</span>" +
        '<span class="ps-zymos"><span class="ps-zyme">' + n + " " + forma(n, "pakeitimas", "pakeitimai", "pakeitimų") + "</span>" + apzZymos(x, dsn) + (bl ? '<span class="ps-zyme ps-zyme--reng">' + (G.nutrisBlokas(x) ? "Rengiamas nutraukimas" : "Rengiamas susitarimas Nr. " + esc(x.rengiamas.nr || "?")) + "</span>" : "") + "</span></button>" +
        '<div class="ps-sar-v"><button type="button" class="ps-btn ps-btn--maz" data-veiksmas="psEksportas" data-id="' + esc(x.id) + '">Atsisiųsti kopiją</button>' +
        (TVIRTINA === "trinti:" + x.id ? '<span class="ps-tvirt" role="group" aria-label="Patvirtinimas">Ištrinti šią sutartį ir jos pakeitimų sąrašą? <button type="button" class="ps-btn ps-btn--maz ps-btn--pav" data-veiksmas="psTrinkTikrai" data-id="' + esc(x.id) + '">Ištrinti</button> <button type="button" class="ps-btn ps-btn--maz" data-veiksmas="psAtsaukTvirtinima">Atšaukti</button></span>'
          : '<button type="button" class="ps-btn ps-btn--maz" data-veiksmas="psTrink" data-id="' + esc(x.id) + '">Ištrinti</button>') + "</div></li>";
    }).join("") + "</ul>";
    return h + "</section>";
  }
  function sarasoHtml() {
    var yra = paieskaYra(), orgs = pjOrganizacijos(), V = global.GP_VIESOS_SUTARTYS, h = "";
    if (B.nezinoma) h += '<p class="ps-pastaba ps-pastaba--klaida" role="alert">' + esc(B.nezinoma) + "</p>";
    h += '<section class="ps-hero" aria-labelledby="psHeroH"><div class="ps-hero-v"><p class="ps-hero-z">Susitarimo dėl sutarties pakeitimo projektas</p>' +
      '<h2 id="psHeroH">Kurią sutartį reikia keisti?</h2>' +
      '<p class="ps-hero-p">' + (yra ? "Įrašykite pirkimo objekto pavadinimo žodį - įrankis suras sutartį tarp viešai paskelbtų ir pats užpildys numerį, datas, kitą Šalį ir jau paskelbtus pakeitimus."
        : "Įrašykite sutarties duomenis ir pasirinkite, ką norite pakeisti - gausite susitarimo projektą su skaičiavimu ir pagrindimu.") + "</p></div>";
    if (yra) {
      h += '<div class="ps-ieska" role="search" aria-label="Sutarties paieška"><div class="ps-ieska-e"><span class="ps-ieska-i">' + IKONOS.lupa + "</span>" +
        '<input type="search" id="psQ" class="ps-ieska-l" autocomplete="off" spellcheck="false" enterkeyhint="search" placeholder="pvz., Neries TP" value="' + esc(P.q) + '" aria-label="Pirkimo objekto pavadinimo žodis, tiekėjas arba sutarties numeris" aria-describedby="psIeskaUz" data-veiksmas-input="psIeskaRaso" data-veiksmas-keydown="psIeskaKlav">' +
        '<button type="button" class="ps-btn ps-btn--pagr ps-ieska-m" data-veiksmas="psIeskok">Ieškoti</button></div>' +
        '<div class="ps-ieska-f"><span class="ps-ieska-fp" id="psKurP">Ieškoti:</span><div class="ps-seg" role="group" aria-labelledby="psKurP">' + KUR.map(function (k) {
          return '<button type="button" class="ps-seg-m" data-veiksmas="psKur" data-kur="' + k[0] + '" aria-pressed="' + (P.kur === k[0]) + '">' + k[1] + "</button>"; }).join("") + "</div>" +
        (orgs.length > 1 ? '<label class="ps-org" for="psOrg">Pirkimo vykdytojas</label><select id="psOrg" class="ps-org-s" data-veiksmas-change="psOrg">' + orgs.map(function (o) { return '<option value="' + esc(o.id) + '"' + (o.id === P.org ? " selected" : "") + ">" + esc(o.pavadinimas) + "</option>"; }).join("") + "</select>" : "") +
        '<button type="button" class="ps-nuor ps-ieska-visos" data-veiksmas="psVisos">Rodyti visas sutartis</button></div>' +
        '<p class="ps-uz" id="psIeskaUz">' + esc(V.siunciama("sarasas", "lt")) + "</p></div>" +
        '<div id="psIeskaBusena" class="ps-busena" hidden></div><div id="psRez">' + rezHtml() + "</div>";
    }
    h += "</section>";
    h += pradetuHtml();
    if (global.GP_SUSITARIMO_PATIKRA_UI) h += global.GP_SUSITARIMO_PATIKRA_UI.korteleHtml();
    h += '<section class="ps-kaip" id="psKaip" aria-labelledby="psKaipH"' + (P.sar[P.org] ? " hidden" : "") + '><h2 id="psKaipH" class="ps-sr">Kaip tai veikia</h2><ol class="ps-kaip-s">' +
      [[IKONOS.sutartis, "Raskite sutartį", "Pagal pavadinimo žodį, tiekėją ar numerį. Sutarties duomenys ir paskelbti pakeitimai užpildomi iš viešų CVP IS duomenų."],
        [IKONOS.keisti, "Pasirinkite, ką keisti", "Kainos perskaičiavimas pagal indeksą, papildomi ar atsisakomi darbai, terminas, subtiekėjai, tiekėjo pakeitimas, atsakingi asmenys. Įrankis patikrina Pirkimų įstatymo (UAB „EPSO-G“ - Viešųjų pirkimų įstatymo) ribas."],
        [IKONOS.dokumentas, "Gaukite dokumentus", "Susitarimo projektas, skaičiavimas ir pagrindimas Word formatu - belieka suderinti ir pasirašyti."]].map(function (z, i) {
        return '<li class="ps-kaip-z"><span class="ps-kaip-i">' + z[0] + '</span><span class="ps-kaip-n">' + (i + 1) + ' žingsnis</span><h3 class="ps-kaip-p">' + z[1] + '</h3><p class="ps-kaip-t">' + z[2] + "</p></li>"; }).join("") + "</ol></section>";
    h += '<div class="ps-kita"><span class="ps-kita-t">' + (yra ? "Sutartis nepaskelbta arba norite pildyti patys?" : "Pradėkite nuo sutarties duomenų.") + '</span><div class="ps-mygt">' +
      '<button type="button" class="ps-btn' + (yra ? "" : " ps-btn--pagr") + '" data-veiksmas="psNauja">' + (yra ? "Įrašyti sutartį ranka" : "Nauja sutartis") + "</button>" +
      '<button type="button" class="ps-btn" data-veiksmas="psImportas">Įkelti iš failo</button><input type="file" id="psFailas" accept=".json,application/json" hidden data-veiksmas-change="psFailas"></div></div>';
    return h;
  }

  function apzZymos(x, dsn) {
    var A = G.apzvalga(x, dsn), h = "";
    if (A.nuoPradines != null && Math.abs(A.nuoPradines) >= 0.005) h += '<span class="ps-zyme">kaina ' + (A.nuoPradines > 0 ? "+" : "") + esc(G.proc(A.nuoPradines)) + " % nuo pradinės</span>";
    if (A.d2Proc != null && A.d2Riba) h += '<span class="ps-zyme' + (A.d2Proc > A.d2Riba * 0.8 ? " ps-zyme--reng" : "") + '">nedidelės vertės pakeitimai - ' + esc(G.proc(A.d2Proc)) + " % iš " + A.d2Riba + " %</span>";
    if (A.galiojaIki) h += '<span class="ps-zyme' + (A.baigiasi || A.pasibaige ? " ps-zyme--reng" : "") + '">' + (A.pasibaige ? "galiojimas baigėsi " : "galioja iki ") + esc(A.galiojaIki) + "</span>";
    if (A.nutraukta != null) h += '<span class="ps-zyme ps-zyme--reng">nutraukta' + (A.nutraukta ? " nuo " + esc(A.nutraukta) : "") + "</span>";
    else if (A.pretenzija != null) h += '<span class="ps-zyme ps-zyme--reng">pateikta pretenzija' + (A.pretenzija ? ", terminas iki " + esc(A.pretenzija) : "") + "</span>";
    if (A.priminimai.length) h += '<span class="ps-zyme">priminimų: ' + A.priminimai.length + "</span>";
    return h;
  }
  /* ---------- sutarties kortelė (viršuje) ---------- */
  function korteleHtml() {
    var s = S.sutartis, R = G.rezultatas(S), n = S.ankstesni.length;
    function pl(pav, v, klase, past) { return '<div class="ps-pl' + (klase ? " " + klase : "") + '"><span class="ps-pl-p">' + esc(pav) + '</span><span class="ps-pl-v">' + v + "</span>" + (past ? '<span class="ps-pl-n">' + esc(past) + "</span>" : "") + "</div>"; }
    /* Siūloma (iš viešų duomenų) kaina ir neįrašytas ankstesnio pakeitimo pokytis matomi ir čia, ne tik 1 žingsnyje (2026-12-23) */
    var siul = s.verS && R.pradine != null ? "Siūloma (nepatvirtinta)" : "",
      bePok = R.sena != null && s.dabartineVerte == null ? S.ankstesni.map(function (a, i) { return a.pokytis == null ? a.nr || String(i + 1) : ""; }).filter(Boolean) : [];
    var po = R.keiciasi ? (R.nevykdyta && !R.delta ? "neperskaičiuojama" : R.galutine != null ? esc(G.eur(R.galutine)) + " Eur" : "neapskaičiuota") : "nesikeičia";
    return '<div class="ps-k-virsus"><div><p class="ps-k-pav">' + esc(s.pavadinimasKilm ? G.sutartiesZodis(s.pavadinimasKilm, "sutartis") || s.pavadinimasKilm : (s.viesaPav || "Nauja sutartis")) + "</p>" +
      '<p class="ps-k-sub">' + esc([s.nr ? "Nr. " + s.nr : "", s.tiekejoPav, s.galiojaIki ? "galioja iki " + s.galiojaIki : ""].filter(Boolean).join(" · ") || "Įrašykite sutarties duomenis 1 žingsnyje") + "</p></div>" +
      '<div class="ps-k-z"><span class="ps-zyme" title="' + esc(G.istatymoPav()) + '">' + esc(G.santrumpa()) + "</span>" +
      (s.gauta ? '<span class="ps-zyme ps-zyme--ok">Papildyta iš CVP IS duomenų ' + esc(s.gauta) + "</span>" : "") +
      (S.nutraukimas ? '<span class="ps-zyme ps-zyme--reng">' + (S.nutraukimas.busena === "nutraukta" ? "Nutraukta" + (S.nutraukimas.data ? " nuo " + esc(S.nutraukimas.data) : "") : "Pateikta pretenzija" + (S.nutraukimas.terminasIki ? ", terminas iki " + esc(S.nutraukimas.terminasIki) : "")) + "</span>" : "") + "</div></div>" +
      '<div class="ps-pls">' + pl("Pradinė kaina be PVM", R.pradine != null ? esc(G.eur(R.pradine)) + " Eur" : "neįrašyta", "", siul) + pl("Kaina iki šio pakeitimo", R.sena != null ? esc(G.eur(R.sena)) + " Eur" : "neįrašyta", "", bePok.length ? "Neįrašyta, kiek kainą keitė Nr. " + bePok.join(", ") : siul) +
      pl("Kaina po šio pakeitimo", po, R.keiciasi ? (R.nevykdyta && !R.delta ? "ps-pl--ne" : "ps-pl--nauja") : "") + pl("Pokytis nuo pradinės kainos", R.nuoPradines != null ? esc(G.proc(R.nuoPradines)) + " %" : "-") + "</div>" +
      '<div class="ps-eiga"><span class="ps-eiga-p">Pakeitimų eiga</span>' + (n ? S.ankstesni.map(function (a) { return '<span class="ps-zyme">' + esc("Nr. " + (a.nr || "?") + (a.data ? " · " + a.data : "") + (a.esme ? " · " + a.esme : "")) + "</span>"; }).join("") : '<span class="ps-eiga-n">ankstesnių pakeitimų sąraše nėra</span>') +
      (G.nutrisBlokas(S) ? '<span class="ps-zyme ps-zyme--reng">rengiamas vienašalis nutraukimas</span>' : '<span class="ps-zyme ps-zyme--reng">Nr. ' + esc(S.rengiamas.nr || "?") + " · rengiamas</span>") + "</div>";
  }

  /* ---------- 1 žingsnis ---------- */
  /* Išskleidžiama 1 žingsnio dalis: būsena įsimenama (ATVERTA), kad perpiešus formą ji nesusiskleistų rašant */
  function dalis(raktas, pav, santrauka, vidus, atvertaNumatyta) {
    var atv = Object.prototype.hasOwnProperty.call(ATVERTA, raktas) ? ATVERTA[raktas] : atvertaNumatyta;
    return '<details class="ps-dalis" data-dalis="' + raktas + '" data-veiksmas-toggle="psDalis"' + (atv ? " open" : "") + '><summary><span class="ps-dalis-p">' + esc(pav) + "</span>" +
      (santrauka ? '<span class="ps-dalis-s">' + esc(santrauka) + "</span>" : "") + "</summary>" + '<div class="ps-dalis-v">' + vidus + "</div></details>";
  }
  function z1Html() {
    var s = S.sutartis, F = G.forma(s), O = global.GP_ORG, V = global.GP_VIESOS_SUTARTYS;
    var orgs = [["", "- kita įmonė -"]];
    if (O) O.ORGANIZACIJOS.forEach(function (o) { if (o.rezimasTiketinas === "PI" || o.rezimasTiketinas === "VPI") orgs.push([o.id, o.pavadinimas]); });
    /* perkančiajai organizacijai (VPĮ) - VPT tipinių sąlygų formos sąrašo pradžioje */
    var vpiS = G.rezimas(S) === "VPI", fk = Object.keys(G.FORMOS);
    if (vpiS) fk = fk.filter(function (k) { return G.FORMOS[k].vpt; }).concat(fk.filter(function (k) { return !G.FORMOS[k].vpt; }));
    var formos = [["", "- pasirinkite -"]].concat(fk.map(function (k) { return [k, G.FORMOS[k].pav]; }));
    var d = G.dabartine(S), h = "", isViesu = !!s.gauta;
    var OBJ_T = { darbai: "darbai", prekes: "prekės", paslaugos: "paslaugos" }, rv = G.rezimasPagalVykdytoja(s);
    /* pasiūlymai prie laukų - reikšmę įrašo tik žmogaus paspaudimas */
    var objS = G.objektas(s) || G.objektasIsBvpz(s.bvpz);
    var sf = !s.forma ? G.siulomaForma(s.viesaPav || s.pavadinimasKilm, objS, { verte: s.pradineVerte, viesaVerte: s.viesaVerte, rezimas: G.rezimas(S), nr: s.nr }) : "";
    var vptF = s.forma && G.FORMOS[s.forma] && G.FORMOS[s.forma].vpt ? s.forma : sf && G.FORMOS[sf].vpt ? sf : "", vptT = vptF ? G.VPT_TIPINES[G.FORMOS[vptF].vpt] : null, vptR = vptF ? G.vptRedakcija({ forma: vptF, data: s.data }) : "";
    var senaF = vptT ? (vptR === "pries" ? " Sutartis sudaryta " + esc(s.data) + " - anksčiau, nei pradėtos taikyti VPT tipinės " + (vptT === G.VPT_TIPINES.prekes ? "prekių" : "paslaugų") + " sutarties sąlygos (pirkimams, pradėtiems nuo " + esc(vptT.nuo) + "): Sutartis tikriausiai kitos formos - patikrinkite arba pasirinkite „" + esc(G.FORMOS.KITA.pav) + "“."
        : vptR === "ankstesne" ? " Sutartis sudaryta " + esc(s.data) + " - galėjo būti taikoma pradinė VPT tipinių prekių sutarties sąlygų redakcija (iki " + esc(vptT.redakcijaNuo) + "): joje kainų pokyčio ribos nebuvo, o laikotarpis skaičiuojamas nuo Sutarties įsigaliojimo dienos. Jei taip, pakeiskite kainos peržiūros taisyklę pagal savo Sutartį." : "")
      : s.data && s.data < G.FORMU_NUO && (s.forma || sf) !== "KITA" ? " Sutartis sudaryta " + esc(s.data) + " - anksčiau nei dabartinės LITGRID formos (G-Procure formos parengtos pagal 2024-2026 m. redakcijas): Sutarties punktai ir kainos peržiūros taisyklė gali skirtis - patikrinkite pagal savo Sutartį arba pasirinkite „" + esc(G.FORMOS.KITA.pav) + "“." : "";
    /* Perkančiajai organizacijai: VPT tipinės sąlygos privalomos, išskyrus neskelbiamas derybas, mažos vertės ir įstatymo 87 str. 5 d. pirkimus (rekomendacinės);
       darbų tipinių sąlygų nėra. Perkančiajam subjektui ne LITGRID AB - formos LITGRID AB pagrindu. */
    var neLitgrid = vpiS ? " Perkančiosios organizacijos sutartims taikomos VPT patvirtintos tipinės sutarčių sąlygos (" + esc(G.cit("sut_tipines", "VPI")) + "); neskelbiamų derybų, mažos vertės ir " + esc(G.cit("sut_isimtis", "VPI")) + " nurodytiems pirkimams jos rekomendacinės, todėl Sutartis gali būti ir kitos formos." +
        (objS === "darbai" ? " VPT tipinių darbų sutarties sąlygų nėra - pasirinkite „" + esc(G.FORMOS.KITA.pav) + "“ ir kainos peržiūros taisyklę įrašykite pagal savo Sutartį." : "")
      : s.vykdytojas && s.vykdytojas !== "litgrid" ? " G-Procure sutarčių formos parengtos pagal LITGRID AB sutarčių formas - jei Sutartis kitos formos, pasirinkite „" + esc(G.FORMOS.KITA.pav) + "“." : "";
    var formosPo = s.formaS === "siuloma" && s.forma ? '<p class="ps-greita ps-siul">Parinkta pagal ' + (vptF ? "taikomą įstatymą ir objektą" : "pavadinimą ir objektą") + ' - <b>siūloma (nepatvirtinta)</b>. Patikrinkite pagal Sutarties antraštę. <button type="button" class="ps-btn ps-btn--maz" data-veiksmas="psPatvirtink" data-k="forma">Patvirtinti</button>' +
        (s.forma === "SR" ? " Jei pagal Sutartį Rangovas ir projektuoja - pasirinkite „" + esc(G.FORMOS.PSR.pav) + "“: joje kainos perskaičiavimo ir kiti punktai kiti." : "") + (vptF ? senaF : "") + "</p>"
      : sf ? '<p class="ps-greita">' + (sf === "KITA" && G.cpoSutartis(s.viesaPav || s.pavadinimasKilm, s.nr) ? "Sutartis sudaryta per CPO LT katalogą - pagal CPO LT formą, ne pagal G-Procure sutarčių formas, todėl" : "Pagal " + (vptF ? "taikomą įstatymą ir objektą" : "pavadinimą ir objektą")) + ' siūloma: <b>' + esc(G.FORMOS[sf].pav) + '</b>. <button type="button" class="ps-btn ps-btn--maz" data-veiksmas="psForma" data-f="' + sf + '">Pasirinkti</button>' +
      (sf === "SR" ? " Jei pagal Sutartį Rangovas ir projektuoja - pasirinkite „" + esc(G.FORMOS.PSR.pav) + "“: joje kainos perskaičiavimo ir kiti punktai kiti." : "") + senaF + "</p>"
      : s.objektas === "darbai" && !s.forma ? '<p class="ps-greita">Pagal pavadinimą formos atpažinti nepavyko - pasirinkite ją iš sąrašo (pagal Sutarties antraštę).' + senaF + "</p>"
      : s.forma && G.senaForma(s) ? '<p class="ps-greita">' + senaF.slice(1) + "</p>" : "";
    if (neLitgrid && (!s.forma || (vpiS && !G.FORMOS[s.forma].vpt && s.forma !== "KITA"))) formosPo += '<p class="ps-uz">' + neLitgrid.slice(1) + "</p>";
    else if (vptF && s.forma === vptF && !s.formaS) formosPo += '<p class="ps-uz">' + esc(vptT.aktas) + " (" + esc(vptT.redakcija) + ")." + (G.vptRedakcija(s) ? "" : " Kainos peržiūros taisyklė - pagal specialiųjų sąlygų 5.3.3 punktą; trumpiausią laikotarpį ir jo pradžią įrašykite pagal savo Sutartį.") + "</p>";
    var tarifas = G.pvmTarifas(), bePvm = s.viesaVerte != null && tarifas != null ? G.r2(s.viesaVerte / (1 + tarifas)) : null;
    var suPvm = G.tiketinaSuPvm(s.viesaVerte);
    var tProc = tarifas != null ? G.fiks(tarifas * 100, 0) : "",
      KAIP = { "su-tiketina": "laikoma, kad ji su PVM (atėmus " + tProc + " % PVM gaunama apvali suma)", su: "laikoma, kad ji su PVM (viešuose duomenyse sutarčių vertės dažniausiai skelbiamos su PVM)",
        "be-negali": "laikoma, kad ji be PVM (atėmus PVM nesigauna suma centais, todėl su PVM ji būti negali)", "be-apvali": "laikoma, kad ji be PVM (apvali suma, o atėmus PVM - ne)" };
    var verSu = s.verS && s.verS.indexOf("su") === 0;
    var vertesPo = s.verS && s.pradineVerte != null && s.viesaVerte != null ? '<p class="ps-greita ps-siul">Įrašyta iš CVP IS sutarties vertės <b>' + esc(G.eur(s.viesaVerte)) + " Eur</b>: " + esc(KAIP[s.verS] || "") + ". <b>Siūloma (nepatvirtinta)</b> - patikrinkite pagal Sutartį." +
        ' <button type="button" class="ps-btn ps-btn--maz" data-veiksmas="psPatvirtink" data-k="kaina">Patvirtinti</button>' +
        (verSu ? ' <button type="button" class="ps-btn ps-btn--maz" data-veiksmas="psVerte" data-kaip="kaip">Ne - ' + esc(G.eur(s.viesaVerte)) + " Eur yra kaina be PVM</button>"
          : bePvm != null ? ' <button type="button" class="ps-btn ps-btn--maz" data-veiksmas="psVerte" data-kaip="bepvm">Ne - tai kaina su PVM (be PVM - ' + esc(G.eur(bePvm)) + " Eur)</button>" : "") + "</p>"
      : s.pradineVerte == null && s.viesaVerte != null ? '<p class="ps-greita">CVP IS paskelbta vertė - <b>' + esc(G.eur(s.viesaVerte)) + ' Eur</b>. ' +
      (suPvm ? "Tikėtina, kad ji su PVM (atėmus PVM gaunama apvali suma) - pasirinkite:" : "Ji gali būti su PVM arba be jo - pasirinkite:") +
      ' <button type="button" class="ps-btn ps-btn--maz" data-veiksmas="psVerte" data-kaip="kaip">Tai kaina be PVM</button>' +
      (bePvm != null ? ' <button type="button" class="ps-btn ps-btn--maz" data-veiksmas="psVerte" data-kaip="bepvm">Tai kaina su PVM (be PVM - ' + esc(G.eur(bePvm)) + " Eur)</button>" : "") + "</p>" : "";

    h += '<section class="ps-card" aria-labelledby="psZ1a"><h2 id="psZ1a" tabindex="-1">Sutartis</h2>';
    /* pirmiausia - ką liko įrašyti (telefone kitaip iki pirmo lauko - du ekranai) */
    h += '<div id="psTruk">' + trukstaHtml() + "</div>";
    if (PASIRINKTA) h += '<p class="ps-pastaba ps-pastaba--ok" role="status"><b>Sutarties duomenys užpildyti iš viešų CVP IS duomenų.</b> ' +
      (PASIRINKTA.pildyta.length ? "Užpildyta: " + esc(PASIRINKTA.pildyta.join(", ")) + ". " : "") +
      (PASIRINKTA.pakeitimu ? "Į sąrašą įtraukta paskelbtų pakeitimų: " + PASIRINKTA.pakeitimu + ". " : "Paskelbtų pakeitimų nerasta: viešuose duomenyse pakeitimai paskelbiami vėliau, nei sudaromi, o dalis jų prie sutarties nepriskiriami - jei Sutartis jau keista, pridėkite pakeitimus 1 žingsnio sąraše. ") +
      (PASIRINKTA.iki ? esc(G.duomenuIkiTekstas(PASIRINKTA.iki, siandien())) + " " : "") +
      (PASIRINKTA.kelios ? "Šis pirkimas turi kelias sutartis - patikrinkite, ar visi pakeitimai priklauso šiai. " : "") + "Patikrinkite ir įrašykite, ko trūksta.</p>";
    var abej = PASIRINKTA ? PASIRINKTA.abejotini.filter(function (p) { return !S.ankstesni.some(function (a) { return a.regNr === p.nr && (a.data || "") === (p.sudaryta || ""); }); }) : [];
    var abBendri = abej.filter(function (p) { return p.priezastis === "bendras"; }), abPanasus = abej.filter(function (p) { return p.priezastis === "panasus"; }),
      abDubliai = abej.filter(function (p) { return p.priezastis === "dublis"; });
    function abSarasas(sar) {
      return '<ul class="ps-abej">' + sar.map(function (p) { return "<li>" + esc(p.nr) + (p.sudaryta ? ", " + esc(p.sudaryta) : "") + (p.verte != null ? ", vertė po pakeitimo " + esc(G.eur(p.verte)) + " Eur" : "") + (p.galioja ? ", galioja iki " + esc(p.galioja) : "") +
        ' <button type="button" class="ps-btn ps-btn--maz" data-veiksmas="psPridekViesa" data-nr="' + esc(p.nr) + '" data-d="' + esc(p.sudaryta || "") + '" aria-label="Pridėti ' + esc(p.nr) + ' prie šios Sutarties pakeitimų">Pridėti</button></li>'; }).join("") + "</ul>";
    }
    if (abBendri.length) h += '<div class="ps-pastaba" role="group" aria-labelledby="psAbejH"><p id="psAbejH"><b>Šie paskelbti pakeitimai priskirti kelioms to paties pirkimo sutartims</b> - viešuose duomenyse nenurodyta, kurios. Pridėkite tik šios Sutarties pakeitimus (patikrinkite pagal pakeitimo dokumentą):</p>' + abSarasas(abBendri) + "</div>";
    if (abDubliai.length) h += '<div class="ps-pastaba" role="group" aria-labelledby="psAbejD"><p id="psAbejD"><b>Paskelbtas pakeitimo įrašas su Sutarties numeriu ir ta pačia diena, kai Sutartis sudaryta</b> - tikėtina, tai pačios Sutarties registracija, ne pakeitimas, todėl į ankstesnių pakeitimų sąrašą neįtrauktas. Pridėkite, jei tą dieną Sutartis tikrai buvo pakeista:</p>' + abSarasas(abDubliai) + "</div>";
    if (abPanasus.length) h += '<div class="ps-pastaba" role="group" aria-labelledby="psAbejP"><p id="psAbejP"><b>Šie paskelbti pakeitimai gali būti šios Sutarties</b> - viešuose duomenyse jie su Sutartimi nesusieti, bet jų pavadinimas panašus į Sutarties. Pridėkite, jei pagal pakeitimo dokumentą tai šios Sutarties pakeitimas:</p>' + abSarasas(abPanasus) + "</div>";
    h += '<div class="ps-rasti">' + lauk({ k: "s.nr", pav: "Sutarties numeris", v: s.nr, pvz: "pvz., 25VP-SUT-000", privalomas: true }) +
      (V && V.sutartis ? '<button type="button" class="ps-btn" data-veiksmas="psRask">Rasti CVP IS duomenyse</button>' : "") + "</div>" +
      (V && V.sutartis ? '<p class="ps-uz">Paspaudus į G-Procure serverį siunčiamas tik sutarties numeris ir pirkimo vykdytojo kodas; atsakymas - vieši CVP IS sutarčių duomenys. Jau įrašyti laukai neperrašomi.</p>' : "") +
      '<div id="psRastiBusena" class="ps-busena" hidden></div><div class="ps-tink">' +
      lauk({ k: "s.data", pav: "Sutarties sudarymo data", tipas: "data", v: s.data, privalomas: true, perpiesk: true }) +
      lauk({ k: "s.forma", pav: "Sutarties forma", v: s.forma, parinktys: formos, perpiesk: true, privalomas: true, uz: "Pagal formą įrankis pasiūlo Sutarties punktus ir kainos peržiūros taisyklę. Juos galima pakeisti.", po: formosPo }) +
      lauk({ k: "s.pavadinimasKilm", pav: "Sutarties pavadinimas kilmininku", v: s.pavadinimasKilm, eil: 2, klase: "ps-lauk--plati", privalomas: true, pvz: "pvz., 110 kV skirstyklos rekonstravimo darbų pirkimo sutarties",
        uz: (s.pavS === "cvpis" ? "Sudaryta pagal CVP IS pavadinimą - siūloma (nepatvirtinta), patikrinkite linksnį. " : s.pavS === "kabutes" ? "Linksnio pagal CVP IS pavadinimą nustatyti nepavyko, todėl pavadinimas įrašytas kabutėse - siūloma (nepatvirtinta); jei Sutarties antraštėje kitaip, pataisykite. "
          : "Kaip sutarties antraštėje, kilmininku, pabaigoje - „sutarties“. ") + (s.viesaPav ? "CVP IS duomenyse: „" + s.viesaPav + "“." : ""),
        po: s.pavS && s.pavadinimasKilm ? '<p class="ps-siul-m"><button type="button" class="ps-btn ps-btn--maz" data-veiksmas="psPatvirtink" data-k="pavadinimas">Patvirtinti pavadinimą</button></p>' : "" }) +
      lauk({ k: "s.pradineVerte", pav: "Pradinė Sutarties kaina, Eur be PVM", tipas: "suma", v: s.pradineVerte, privalomas: true, pvz: "pvz., 3 600 000,00", klase: vertesPo ? "ps-lauk--plati" : "",
        uz: !s.verS && s.pradineVerte != null && s.viesaVerte != null ? "CVP IS duomenyse nurodyta vertė - " + G.eur(s.viesaVerte) + " Eur (gali būti su PVM - patikrinkite)." : "", po: vertesPo }) +
      lauk({ k: "s.dabartineVerte", pav: "Kaina iki šio pakeitimo, Eur be PVM", tipas: "suma", v: s.dabartineVerte, pvz: d != null ? "pagal sąrašą: " + G.eur(d) : " ", uz: "Su visais ankstesniais pakeitimais. Neįrašius skaičiuojama iš pradinės kainos ir pakeitimų sąrašo." }) + "</div>";
    h += dalis("kiti", "Datos, objektas ir pirkimo rūšis", [s.galiojaIki ? "galioja iki " + s.galiojaIki : "", G.objektas(s) ? OBJ_T[G.objektas(s)] : "", { tarptautinis: "tarptautinis pirkimas", supaprastintas: "supaprastintas pirkimas", mazos: "mažos vertės pirkimas" }[s.pirkimoRusis] || ""].filter(Boolean).join(" · ") || "neįrašyta",
      '<div class="ps-tink">' +
      lauk({ k: "s.pasiulymuData", pav: "Pasiūlymų pateikimo termino pabaiga", tipas: "data", v: s.pasiulymuData, uz: "Nuo jos rangos ir eksploatavimo sutartyse skaičiuojamas pirmo kainos perskaičiavimo laikotarpis." }) +
      lauk({ k: "s.isigaliojo", pav: "Sutarties įsigaliojimo data", tipas: "data", v: s.isigaliojo, uz: "Nuo jos prekių ir paslaugų sutartyse skaičiuojami 6 mėn. iki pirmo kreipimosi dėl kainos perskaičiavimo." }) +
      lauk({ k: "s.galiojaIki", pav: "Sutartis galioja iki", tipas: "data", v: s.galiojaIki }) +
      lauk({ k: "s.objektas", pav: "Sutarties objektas", v: s.objektas, perpiesk: true, parinktys: [["", G.objektas({ forma: s.forma }) ? "pagal formą - " + OBJ_T[G.objektas({ forma: s.forma })] : "- pasirinkite -"], ["darbai", "Darbai"], ["prekes", "Prekės"], ["paslaugos", "Paslaugos"]],
        uz: "Nuo jo priklauso pakeitimų vertės ribos (prekėms ir paslaugoms - 10, darbams - 15 procentų)." + (s.bvpz && s.objektas && s.objektas === G.objektasIsBvpz(s.bvpz) ? " Įrašyta pagal paskelbtą BVPŽ kodą " + s.bvpz + "." : "") }) +
      lauk({ k: "s.pirkimoRusis", pav: "Koks buvo pirkimas", v: s.pirkimoRusis, parinktys: [["", "- nepasirinkta -"], ["tarptautinis", "Tarptautinis"], ["supaprastintas", "Supaprastintas"], ["mazos", "Mažos vertės"]],
        uz: "Pakeitimais negalima peržengti pirkimo rūšies ribos; po tarptautinio pirkimo kai kuriuos pakeitimus reikia paskelbti per 3 darbo dienas." }) + "</div>", !isViesu) + "</section>";
    h += '<section class="ps-card" aria-labelledby="psZ1b"><h2 id="psZ1b">Šalys</h2>' + saliuNeraHtml(s) +
      dalis("salys", "Šalių duomenys", saliuSantrauka(s), '<div class="ps-tink">' +
      lauk({ k: "s.vykdytojas", pav: "Pirkimo vykdytojas", v: s.vykdytojas, parinktys: orgs, perpiesk: true }) +
      lauk({ k: "s.istatymas", pav: "Taikomas įstatymas", v: s.istatymas, perpiesk: true, parinktys: [["", rv ? "pagal pirkimo vykdytoją - " + (rv === "VPI" ? "Viešųjų pirkimų įstatymas (VPĮ)" : "Pirkimų įstatymas (PĮ)") : "- nepasirinkta (laikomas PĮ) -"],
        ["PI", "Pirkimų įstatymas (PĮ)"], ["VPI", "Viešųjų pirkimų įstatymas (VPĮ)"]],
        uz: "Perkantiesiems subjektams (LITGRID AB, AB „Amber Grid“, UAB „Energy cells“) taikomas PĮ, perkančiajai organizacijai (UAB „EPSO-G“) - VPĮ. Pakeiskite, jei Sutartis sudaryta pagal kitą įstatymą (pvz., centralizuotas pirkimas pagal VPĮ). Nuo jo priklauso pakeitimo pagrindai, ribos ir susitarimo tekstas." }) +
      lauk({ k: "s.pirkejoPav", pav: "Pirkimo vykdytojo pavadinimas", v: s.pirkejoPav, privalomas: true }) +
      lauk({ k: "s.pirkejoKodas", pav: "Juridinio asmens kodas", v: s.pirkejoKodas }) +
      lauk({ k: "s.pirkejoAdresas", pav: "Buveinė", v: s.pirkejoAdresas, klase: "ps-lauk--plati" }) +
      lauk({ k: "s.tiekejoPav", pav: "Kitos Šalies pavadinimas", v: s.tiekejoPav, privalomas: true, pvz: "pvz., UAB „Pavyzdys“" }) +
      lauk({ k: "s.tiekejoKodas", pav: "Kitos Šalies juridinio asmens kodas", v: s.tiekejoKodas }) +
      lauk({ k: "s.tiekejoAdresas", pav: "Kitos Šalies buveinė", v: s.tiekejoAdresas, klase: "ps-lauk--plati" }) + "</div>" + nariuHtml(s) + '<div class="ps-tink">' +
      lauk({ k: "s.salisP", pav: "Kaip Sutartyje vadinamas pirkimo vykdytojas", v: s.salisP, pvz: F.pirkejas, uz: "Neįrašius - „" + F.pirkejas + "“." }) +
      lauk({ k: "s.salisT", pav: "Kaip Sutartyje vadinama kita Šalis", v: s.salisT, pvz: F.tiekejas, uz: "Neįrašius - „" + F.tiekejas + "“." }) + "</div>", !isViesu || !s.tiekejoPav || (s.viesiTiekejai > 1 && narSk(s) + 1 < s.viesiTiekejai)) +
      '<p class="ps-uz">Šalių atstovai į susitarimą neįrašomi - juos įrašote pasirašydami.</p></section>';
    h += '<section class="ps-card" aria-labelledby="psZ1c"><div class="ps-eil"><h2 id="psZ1c">Ankstesni Sutarties pakeitimai</h2><button type="button" class="ps-btn" data-veiksmas="psPridekAnkstesni">Pridėti pakeitimą</button></div>' +
      '<p class="ps-uz">Iš šio sąrašo įrankis preambulėje išvardija ankstesnius susitarimus, skaičiuoja kainą iki šio pakeitimo ir tikrina, ar kainos perskaičiavimo laikotarpiai nepersidengia.</p>';
    if (!S.ankstesni.length) h += '<p class="ps-tuscia-eil">Sąrašas tuščias. Jei Sutartis jau buvo keista, pridėkite pakeitimus arba raskite juos CVP IS duomenyse.</p>';
    else {
      var ankstesne = s.viesaVerte, VP = G.viesiPokyciai(S);
      h += S.ankstesni.map(function (a, i) {
        var vz = "", vp = VP.filter(function (x) { return x.i === i; })[0];
        if (a.viesaVerte != null) {
          vz = "CVP IS paskelbta vertė po šio pakeitimo - " + G.eur(a.viesaVerte) + " Eur" + (ankstesne != null ? (Math.abs(a.viesaVerte - ankstesne) < 0.005 ? " (nepasikeitė)" : " (pokytis " + (a.viesaVerte > ankstesne ? "+" : "-") + G.eur(Math.abs(a.viesaVerte - ankstesne)) + " Eur" + (vp && vp.tikPvm ? " - atitinka PVM, tikėtina, kaina nekeista" : "") + ")") : "") + ". Patikrinkite, ar ji be PVM.";
          ankstesne = a.viesaVerte;
        }
        return '<div class="ps-ank" role="group" aria-label="Ankstesnis pakeitimas ' + (i + 1) + '">' + lauk({ k: "a." + i + ".nr", pav: "Eilės Nr.", v: a.nr, klase: "ps-lauk--siaura" }) + lauk({ k: "a." + i + ".data", pav: "Data", tipas: "data", v: a.data }) +
          lauk({ k: "a." + i + ".regNr", pav: "Registracijos Nr.", v: a.regNr }) + lauk({ k: "a." + i + ".esme", pav: "Dėl ko (kilmininku)", v: a.esme, pvz: "pvz., darbų atlikimo termino pratęsimo", klase: "ps-lauk--plati" }) +
          lauk({ k: "a." + i + ".pokytis", pav: "Kainos pokytis, Eur be PVM", tipas: "pokytis", v: a.pokytis, pvz: "0, jei nekeista; su minusu, jei mažinta", uz: vz }) + lauk({ k: "a." + i + ".indMenuo", pav: "Indekso mėnuo (jei perskaičiuota kaina)", tipas: "menuo", v: a.indMenuo, pvz: "pvz., 2026-03", uz: "Jei naudotas metinis vidurkis - tų metų gruodis (pvz., 2024-12)." }) +
          lauk({ k: "a." + i + ".perziura", pav: "Iš jo dėl kainų peržiūros, Eur", tipas: "suma", v: a.perziura, pvz: "jei dalis pokyčio", uz: "Kainų peržiūros dalis - ribos skaičiuojamos nuo patikslintos vertės." }) +
          lauk({ k: "a." + i + ".pagal2d", pav: "Iš jo pagal nedidelės vertės pakeitimų dalį, Eur", tipas: "suma", v: a.pagal2d, pvz: "jei taikyta" }) +
          '<div class="ps-ank-v">' + (a.saltinis === "cvpis" ? '<span class="ps-zyme">iš CVP IS duomenų</span>' : "") +
          (vp && a.pokytis == null && vp.siulomas != null ? '<button type="button" class="ps-btn ps-btn--maz" data-veiksmas="psPokytis" data-i="' + i + '">Įrašyti kainos pokytį: ' + (vp.siulomas > 0 ? "+" : "") + esc(G.eur(vp.siulomas)) + " Eur be PVM</button>" : "") + '<button type="button" class="ps-btn ps-btn--maz" data-veiksmas="psSalinkAnkstesni" data-i="' + i + '" aria-label="Pašalinti ' + (i + 1) + ' pakeitimą iš sąrašo">Pašalinti</button></div></div>';
      }).join("");
    }
    return h + "</section>" + garHtml();
  }

  /* ---------- Sutarties įvykdymo užtikrinimas (2026-12-04, shared/garantija.js) ----------
     Žmogus įrašo, ko reikalauja Sutartis ir kas parašyta pateiktoje banko garantijoje ar draudimo bendrovės laidavime; įrankis palygina,
     parengia patikros lapą ir laišką išdavėjui. Pats dokumentas niekur nekeliamas. */
  function garParinktys() {
    var s = S.sutartis;
    return { rezimas: G.rezimas(S), tiekejas: s.tiekejoPav, pirkejas: s.pirkejoPav, numeris: s.nr, pirkimas: s.viesaPav || s.pavadinimasKilm,
      sutartis: [s.nr ? "Nr. " + s.nr : "", s.data ? "sudaryta " + s.data : ""].filter(Boolean).join(", ") };
  }
  function garDuom() { var GA = global.GP_GARANTIJA; return S.garantija || GA.forma({ rusis: "sutarties" }); }
  function garHtml() {
    var GA = global.GP_GARANTIJA, s = S.sutartis;
    if (!GA) return "";
    GA.stilius();
    var d = garDuom(), R = GA.patikra(d, garParinktys());
    var f = function (x) {
      var o = { k: "g." + x.k, pav: x.pav, v: d[x.k], uz: x.uz, pvz: x.pvz };
      if (x.tipas === "suma") { o.tipas = "suma"; o.pvz = "pvz., 12 500,00"; }
      else if (x.tipas === "data") o.tipas = "data";
      if (x.parinktys) o.parinktys = x.parinktys;
      if (x.k === "reikSusieta") { o.perpiesk = true; o.klase = "ps-lauk--plati"; }
      if (x.k === "reikIki" && s.galiojaIki) o.uz = (x.uz ? x.uz + " " : "") + "Sutartis galioja iki " + s.galiojaIki + ".";
      return lauk(o);
    };
    var L = GA.laukai("sutarties"), gr = function (g) { return L.filter(function (x) { return x.grupe === g; }).map(f).join(""); };
    var vidus = '<p class="ps-uz">Kai tiekėjas pateikia banko garantiją ar draudimo bendrovės laidavimą, įrašykite, ko reikalauja Sutartis ir kas parašyta pateiktame dokumente. Įrankis palygins. Pats dokumentas niekur nekeliamas.</p>' +
      '<h3 class="ps-h4">Ko reikalauja Sutartis</h3><div class="ps-tink">' + gr("reik") + "</div>" +
      '<h3 class="ps-h4">Kas pateikta</h3><div class="ps-tink">' + gr("pat") + "</div>" +
      '<h3 class="ps-h4">Sąlygos</h3><div class="ps-tink">' + GA.klausimai(d).map(function (q) { return lauk({ k: "g." + q.k, pav: q.q, v: d[q.k], parinktys: GA.TNN, klase: "ps-lauk--plati" }); }).join("") + "</div>" +
      '<h3 class="ps-h4">Ar dokumentas tikras</h3><div class="ps-tink">' + lauk({ k: "g.tikrumas", pav: "Ar išdavėjas patvirtino, kad dokumentą išdavė jis?", v: d.tikrumas, parinktys: GA.TIKRUMAS }) +
      lauk({ k: "g.tikrumoData", pav: "Atsakymo data", tipas: "data", v: d.tikrumoData }) + "</div>" +
      '<div id="psGarRez" aria-live="polite">' + GA.rezultatuHtml(R) + "</div>" +
      '<div class="ps-mygt"><button type="button" class="ps-btn" data-veiksmas="psGarWord" data-kuris="lapas">Patikros lapas (Word)</button>' +
      '<button type="button" class="ps-btn" data-veiksmas="psGarWord" data-kuris="laiskas">Laiškas išdavėjui (Word)</button>' +
      '<button type="button" class="ps-btn" data-veiksmas="psGarKopijuok">Kopijuoti laišką</button></div><div id="psGarBusena" class="ps-busena" hidden></div>';
    return '<section class="ps-card" aria-labelledby="psZ1g"><h2 id="psZ1g">Sutarties įvykdymo užtikrinimas</h2>' + dalis("garantija", "Užtikrinimo patikra", R.zyma, vidus, false) + "</section>";
  }
  function garWord(kuris) {
    var GA = global.GP_GARANTIJA, d = garDuom();
    if (!GA) return Promise.resolve(null);
    if (!GA.pradeta(d)) { busena("#psGarBusena", "klaida", "Pirmiausia įrašykite užtikrinimo duomenis."); return Promise.resolve(null); }
    if (global.GP_BIBLIOTEKOS && !global.GP_BIBLIOTEKOS.yra("docx", "Word dokumentų biblioteka")) return Promise.resolve(null);
    var k = kuris === "laiskas" ? "laiskas" : "lapas", o = garParinktys(), fv = GA.vardas(k, o);
    return GA.word(k, d, o).then(function (blob) {
      if (global.saveAs) global.saveAs(blob, fv);
      busena("#psGarBusena", "gerai", (k === "laiskas" ? "Laiškas išdavėjui" : "Patikros lapas") + " parengtas: " + fv);
      return { blob: blob, vardas: fv };
    }, function (e) { busena("#psGarBusena", "klaida", "Word failo parengti nepavyko: " + ((e && e.message) || "nežinoma klaida")); return null; });
  }

  /* ---------- Tiekėjo prašymas pakeisti kainą (2026-12-04, prasymas.js) ----------
     Kas pabrango, kokią kainos dalį tai sudaro ir kiek pabrango -> poveikis visai Sutarčiai; viešas indeksas, trūkstami įrodymai, atsakymo projektas.
     Sprendžia žmogus; jei Sutartyje yra kainos peržiūros sąlyga, kaina perskaičiuojama pagal ją. */
  function prDuom() { return S.prasymas || global.GP_PRASYMAS.naujas(); }
  function prVisoHtml(R) {
    return R.proc == null ? '<span class="ps-viso-s">Įrašius dalį ir pabrangimą čia matysite, kiek pasikeistų visa Sutarties kaina.</span>'
      : '<span class="ps-viso-p">Poveikis visai Sutarčiai</span><span class="ps-viso-v">+' + esc(G.proc(R.proc)) + " %</span>" +
        '<span class="ps-viso-s">' + (R.eur != null ? esc(G.eur(R.eur)) + " Eur be PVM nuo " + esc(G.eur(R.baze)) + " Eur" + (R.bazeKilme === "likutis" ? " (neįvykdyta dalis)" : " (Sutarties kaina)") : "Sumai eurais įrašykite Sutarties kainą 1 žingsnyje") + "</span>";
  }
  function prSantrauka(p, R) {
    var PR = global.GP_PRASYMAS;
    if (!PR.pradeta(p)) return "nepradėta";
    var sp = PR.SPRENDIMAI.filter(function (x) { return x[0] && x[0] === p.sprendimas; })[0];
    return [R.proc != null ? "+" + G.proc(R.proc) + " %" + (R.eur != null ? " (" + G.eur(R.eur) + " Eur)" : "") : "", sp ? sp[1].toLocaleLowerCase("lt") : "atsakymas nepasirinktas"].filter(Boolean).join(" · ");
  }
  function prHtml() {
    var PR = global.GP_PRASYMAS, I = global.GP_OSP_INDEKSAI, s = S.sutartis;
    if (!PR) return "";
    var p = prDuom(), R = PR.skaiciuok(p, S), sal = PR.salyga(S), dab = G.dabartine(S), K = "pr.";
    var obj = G.objektas(s) === "prekes" ? "Prekės" : G.objektas(s) === "paslaugos" ? "Paslaugos" : "Darbai";
    var h = '<p class="ps-uz">Tiekėjas prašo padidinti kainą, nes kažkas pabrango? Įrašykite, kas pabrango, kokią Sutarties kainos dalį tai sudaro ir kiek pabrango. Įrankis apskaičiuos, kiek pasikeistų visa Sutarties kaina, ir parengs atsakymo projektą. Ar prašymas pagrįstas, sprendžiate jūs.</p>' +
      '<div class="ps-tink">' + lauk({ k: K + "gauta", pav: "Prašymo data", tipas: "data", v: p.gauta }) + lauk({ k: K + "nr", pav: "Prašymo rašto Nr.", v: p.nr }) +
      lauk({ k: K + "prasoma", pav: "Kiek prašo padidinti, Eur be PVM (jei nurodyta)", tipas: "suma", v: p.prasoma, pvz: "pvz., 25 000,00" }) + "</div>";
    h += '<h3 class="ps-h4">Kas pabrango</h3>';
    p.eilutes.forEach(function (e, i) {
      var r = R.eilutes[i];
      h += '<div class="ps-ank ps-ank--pr" role="group" aria-label="Kas pabrango, ' + (i + 1) + ' eilutė">' + lauk({ k: K + "e." + i + ".kas", pav: "Kas pabrango", v: e.kas, pvz: "pvz., plienas" }) +
        lauk({ k: K + "e." + i + ".dalis", pav: "Dalis Sutarties kainoje, %", tipas: "skaicius", v: e.dalis, pvz: "pvz., 5" }) +
        lauk({ k: K + "e." + i + ".pabrango", pav: "Kiek pabrango, %", tipas: "skaicius", v: e.pabrango, pvz: "pvz., 40" }) +
        '<div class="ps-ank-v"><span class="ps-uz" data-pr-pov="' + i + '">' + (r && r.poveikis != null ? "Visa kaina padidėtų " + esc(G.proc(r.poveikis)) + " %" : "") + "</span>" +
        (p.eilutes.length > 1 ? '<button type="button" class="ps-btn ps-btn--maz" data-veiksmas="psPrSalink" data-i="' + i + '" aria-label="Pašalinti ' + (i + 1) + ' eilutę">Pašalinti</button>' : "") + "</div></div>";
    });
    if (p.eilutes.length < PR.RIBOS.eiluciu) h += '<div class="ps-mygt ps-pr-m"><button type="button" class="ps-btn" data-veiksmas="psPrEilute">Pridėti eilutę</button></div>';
    h += '<div class="ps-tink">' + lauk({ k: K + "likutis", pav: "Dar neįvykdytos Sutarties dalies vertė, Eur be PVM (jei dalis įvykdyta)", tipas: "suma", v: p.likutis, klase: "ps-lauk--plati",
      uz: "Kaina keičiama tik neįvykdytai daliai. Neįrašius skaičiuojama nuo visos Sutarties kainos" + (dab != null ? " (" + G.eur(dab) + " Eur)" : "") + "." }) + "</div>";
    h += '<div class="ps-viso" data-pr-viso role="status">' + prVisoHtml(R) + "</div>";
    var opt = [["", "- nepasirinkta -"]].concat(I ? Object.keys(I.KATALOGAS).map(function (k) { return [k, I.KATALOGAS[k].pav]; }) : []);
    h += '<h3 class="ps-h4">Viešas kainų indeksas</h3><div class="ps-tink">' +
      lauk({ k: K + "indeksas", pav: "Su kuriuo indeksu palyginti", v: p.indeksas, parinktys: opt, perpiesk: true, klase: "ps-lauk--plati", uz: sal.yra && sal.indeksai.length ? "Sutartyje naudojam" + (sal.indeksai.length > 1 ? "i: " : "as: ") + sal.indeksai.join("; ") + "." : "" }) +
      lauk({ k: K + "nuo", pav: "Nuo mėnesio", tipas: "menuo", v: p.nuo, pvz: "pvz., 2025-03", uz: s.pasiulymuData ? "Pasiūlymų pateikimo terminas baigėsi " + s.pasiulymuData + "." : "" }) +
      lauk({ k: K + "iki", pav: "Iki mėnesio", tipas: "menuo", v: p.iki, pvz: "pvz., 2026-10" }) + "</div>" +
      '<div class="ps-mygt ps-pr-m"><button type="button" class="ps-btn" data-veiksmas="psPrGauk">Gauti reikšmes iš Lietuvos duomenų portalo</button></div>' +
      '<p class="ps-uz">Paspaudus į portalą siunčiamas tik indekso rinkinio kodas ir laikotarpis.</p><div id="psPrIndBusena" class="ps-busena" hidden></div>' +
      '<div class="ps-tink">' + lauk({ k: K + "indNuo", pav: "Indekso reikšmė pradžioje", tipas: "indeksas", v: p.indNuo, uz: p.indS === "osp" && p.indGauta ? "Gauta iš portalo " + p.indGauta + "." : "" }) +
      lauk({ k: K + "indIki", pav: "Indekso reikšmė pabaigoje", tipas: "indeksas", v: p.indIki }) + "</div>";
    h += '<h3 class="ps-h4">Ką pateikė tiekėjas</h3><div class="ps-tink">' + PR.IRODYMAI.map(function (x) { return lauk({ k: K + "ir." + x.k, pav: x.pav, tipas: "bool", v: p.irodymai[x.k], klase: "ps-lauk--plati" }); }).join("") + "</div>";
    h += '<h3 class="ps-h4">Ar Sutartis jau įvykdyta</h3><div class="ps-tink">' + lauk({ k: K + "priimta", pav: obj + " jau galutinai priimti", tipas: "bool", v: p.priimta }) +
      lauk({ k: K + "saskaita", pav: "Išrašyta galutinė sąskaita", tipas: "bool", v: p.saskaita }) + "</div>";
    h += '<div class="ps-pat" id="psPrPat" aria-live="polite">' + patikruHtml(PR.patikra(p, S)) + "</div>";
    var mot = p.sprendimas === "atmesti" ? "Kodėl prašymas netenkinamas" : p.sprendimas === "papildyti" ? "Ko dar prašote (jei reikia)" : "Papildoma informacija rašte (jei reikia)";
    h += '<h3 class="ps-h4">Atsakymas tiekėjui</h3><div class="ps-tink">' + lauk({ k: K + "sprendimas", pav: "Ką atsakyti", v: p.sprendimas, parinktys: PR.SPRENDIMAI, perpiesk: true, klase: "ps-lauk--plati" }) +
      (p.sprendimas === "papildyti" ? lauk({ k: K + "terminas", pav: "Iki kada pateikti", tipas: "data", v: p.terminas }) : "") +
      (p.sprendimas && !(sal.yra && sal.punktas) ? lauk({ k: K + "punktas", pav: "Sutarties punktas, kuriame nustatyta kainos peržiūra", v: p.punktas, pvz: "pvz., bendrųjų sąlygų 7.3" }) : "") +
      (p.sprendimas ? lauk({ k: K + "motyvai", pav: mot, v: p.motyvai, eil: 3, klase: "ps-lauk--plati" }) : "") + "</div>" +
      '<div class="ps-mygt"><button type="button" class="ps-btn ps-btn--pagr" data-veiksmas="psPrWord">Atsakymas tiekėjui (Word)</button><button type="button" class="ps-btn" data-veiksmas="psPrKopijuok">Kopijuoti tekstą</button>' +
      (sal.yra && !S.rengiamas.blokai.some(function (b) { return b.tipas === "ind"; }) ? '<button type="button" class="ps-btn" data-veiksmas="psPridekBloka" data-tipas="ind">Pridėti kainos perskaičiavimą pagal indeksą</button>' : "") +
      '</div><div id="psPrBusena" class="ps-busena" hidden></div>';
    return '<section class="ps-card" aria-labelledby="psPrH"><h2 id="psPrH">Tiekėjo prašymas pakeisti kainą</h2>' + dalis("prasymas", "Patikra ir atsakymas tiekėjui", prSantrauka(p, R), h, PR.pradeta(p)) + "</section>";
  }
  function prDokumentas() {
    var PR = global.GP_PRASYMAS, p = prDuom(), sel = "#psPrBusena";
    if (!PR) return null;
    if (!p.sprendimas) { busena(sel, "klaida", "Pasirinkite, ką atsakyti tiekėjui."); return null; }
    var kl = PR.patikra(p, S).filter(function (x) { return x.lygis === "klaida"; });
    if (kl.length) { busena(sel, "klaida", "Pirmiausia pataisykite: " + kl.map(function (x) { return x.tekstas; }).join(" ")); return null; }
    return PR.atsakymas(p, S);
  }
  function prWord() {
    var dok = prDokumentas(), s = S.sutartis, sel = "#psPrBusena";
    if (!dok) return Promise.resolve(null);
    if (global.GP_BIBLIOTEKOS && !global.GP_BIBLIOTEKOS.yra("docx", "Word dokumentų biblioteka")) return Promise.resolve(null);
    return DK.docx(dok, { pastaba: "Atsakymo projektas parengtas G-Procure įrankiu pagal įvestus duomenis; sprendžia ir pasirašo pirkimo vykdytojas." }).then(function (blob) {
      var fv = global.GP_EKSPORTAS ? global.GP_EKSPORTAS.failoVardas({ numeris: s.nr, dokumentas: "Atsakymas-del-kainos", data: siandien(), pletinys: "docx" }) : "Atsakymas-del-kainos.docx";
      if (global.saveAs) global.saveAs(blob, fv);
      busena(sel, "gerai", "Parengta: " + fv);
      return { blob: blob, vardas: fv };
    }, function (e) { busena(sel, "klaida", "Word failo parengti nepavyko: " + ((e && e.message) || "nežinoma klaida")); return null; });
  }
  function gaukPrIndeksa(o) {
    var I = global.GP_OSP_INDEKSAI, sel = "#psPrIndBusena", p = S && S.prasymas;
    if (!I || !global.GP_BUSENA || !S) return Promise.resolve(null);
    if (!p || !p.indeksas) { busena(sel, "klaida", "Pasirinkite indeksą."); return Promise.resolve(null); }
    if (!p.nuo || !p.iki || p.nuo > p.iki) { busena(sel, "klaida", I.klaidosTekstas("laikotarpis")); return Promise.resolve(null); }
    var sid = S.id, id = p.indeksas, nuo = p.nuo, iki = p.iki;
    return global.GP_BUSENA.vykdyk(sel, { tekstas: "Gaunamos indekso reikšmės iš Lietuvos duomenų portalo...", atsaukiama: true, kartoti: function () { return gaukPrIndeksa(o); },
      veiksmas: function (signal) {
        return I.gauk(id, nuo, iki, { signal: signal, fetch: o && o.fetch }).then(function (r) {
          if (r.rusis === "atsaukta") throw Object.assign(new Error("Aborted"), { name: "AbortError" });
          if (!r.ok) throw new Error(I.klaidosTekstas(r.rusis, "lt", id));
          return r;
        });
      } }).then(function (rez) {
      var q = S && S.prasymas;
      if (!rez || !rez.ok || !q || S.id !== sid || q.indeksas !== id || q.nuo !== nuo || q.iki !== iki) return rez;
      var v = rez.reiksme.reiksmes, tr = [];
      q.indNuo = v[nuo] != null ? v[nuo] : null; q.indIki = v[iki] != null ? v[iki] : null;
      if (v[nuo] == null) tr.push(nuo); if (v[iki] == null) tr.push(iki);
      q.indS = "osp"; q.indGauta = siandien();
      issaugok(); piesk();
      busena(sel, tr.length ? "nezinoma" : "gerai", tr.length ? "Šių mėnesių reikšmės šaltinyje dar nepaskelbtos arba jų nėra: " + tr.map(I.menuoZodziais).join(", ") + ". Naujausia paskelbta - " + I.menuoZodziais(rez.reiksme.paskutinis) + "."
        : "Reikšmės gautos " + q.indGauta + ".");
      var m = doc.querySelector('[data-veiksmas="psPrGauk"]'); if (m) m.focus();
      return rez;
    });
  }

  /* ---------- 2 žingsnis ---------- */
  function dokParinktys() { return [["", "- nenurodyta -"], ["bendrųjų sąlygų", "bendrųjų sąlygų"], ["specialiųjų sąlygų", "specialiųjų sąlygų"]]; }
  function indHtml(b, i) {
    var t = b.taisykle, I = global.GP_OSP_INDEKSAI, K = "b." + i + ".", s = S.sutartis, Pk = G.salisP(s), Tk = G.salisT(s);
    var kat = [["", "Kitas indeksas (reikšmės įrašomos ranka)"]].concat(I ? Object.keys(I.KATALOGAS).map(function (k) { return [k, I.KATALOGAS[k].pav]; }) : [])
      .concat(I && I.EUROSTAT ? Object.keys(I.EUROSTAT).map(function (k) { return [k, I.EUROSTAT[k].pav]; }) : []);
    /* Eurostat serijos (šalių grupė ir bazė) - pasirenkamos pagal Sutartį */
    var serijos = function (id) { return [["", "- nepasirinkta -"]].concat(I ? I.serijuSarasas(id).map(function (x) { return [x, I.serijosPav(x)]; }) : []); }, met = G.metinisB(b);
    var esY = b.eilutes.some(function (e) { return G.eurostatInd(e.indeksas); }), ospY = b.eilutes.some(function (e) { return e.indeksas && !G.eurostatInd(e.indeksas); });
    var srcPav = ospY && esY ? "Lietuvos duomenų portalo ir Eurostat" : esY ? "Eurostat" : "Lietuvos duomenų portalo";
    var zinIk = !!(b.zin && b.zin.ikainiai), zinLyg = !!(b.zin && b.zin.eilutes.some(function (x) { return x.J != null; }));
    var h = '<div class="ps-tink">' + lauk({ k: K + "dok", pav: "Kainos peržiūra numatyta Sutarties", v: b.dok, parinktys: dokParinktys() }) + lauk({ k: K + "punktas", pav: "punkte (numeris)", v: b.punktas, pvz: "pvz., 7.3", privalomas: true }) + "</div>";
    h += '<details class="ps-tais"><summary>Peržiūros taisyklė pagal Sutartį: <span data-tais="' + i + '">' + esc(taisyklesSantrauka(t)) + '</span></summary><p class="ps-uz">Taisyklė pasiūlyta pagal Sutarties formą. Jei Sutartyje nustatyta kitaip, pakeiskite - skaičiuojama pagal tai, kas įrašyta čia.' + (G.FORMOS[s.forma] && G.FORMOS[s.forma].vpt ? " VPT tipinėse sąlygose (specialiųjų sąlygų 5.3.3 punktas) riba - „viršija 5 procentus“ (Pirkėjas gali įrašyti kitą), o trumpiausią laikotarpį ir jo pradžią Pirkėjas įrašo Sutartyje - patikrinkite pagal savo Sutartį." : "") + '</p><div class="ps-tink">' +
      lauk({ k: K + "t.slenkstis", pav: "Indekso pokyčio riba, %", tipas: "skaicius", v: t.slenkstis, pvz: "pvz., 5" }) +
      lauk({ k: K + "t.grieztas", pav: "Riba pasiekta, kai pokytis", v: t.grieztas ? "1" : "", parinktys: [["", "ne mažesnis už ribą"], ["1", "didesnis už ribą"]] }) +
      lauk({ k: K + "t.minMen", pav: "Trumpiausias laikotarpis, mėn.", tipas: "sveikas", v: t.minMen, pvz: "pvz., 6" }) +
      lauk({ k: K + "t.pirmamTaikoma", pav: "Trumpiausias laikotarpis taikomas ir pirmam perskaičiavimui", tipas: "bool", v: t.pirmamTaikoma }) +
      lauk({ k: K + "t.pradzia", pav: "Laikotarpis skaičiuojamas nuo", v: t.pradzia, perpiesk: true, parinktys: [["", "- nepasirinkta -"], ["pasiulymu", "pasiūlymų pateikimo termino dienos"], ["isigaliojimo", "Sutarties įsigaliojimo dienos"]],
        uz: "Pirmam perskaičiavimui; vėlesniam - nuo paskutinio perskaičiavimo." }) +
      lauk({ k: K + "t.formule", pav: "Skaičiavimas", v: t.formule, perpiesk: true, parinktys: [["koef", "koeficientas K = pabaiga / pradžia"], ["proc", "pokytis k procentais (suma + suma x k / 100)"]] }) +
      lauk({ k: K + "t.kTikslumas", pav: t.formule === "proc" ? "k apvalinamas iki skaitmenų po kablelio" : "K apvalinamas iki skaitmenų po kablelio", tipas: "sveikas", v: t.kTikslumas, pvz: "neapvalinama" }) + "</div></details>";
    if (met) h += '<div class="ps-tink">' + lauk({ k: K + "pradzia", pav: "Laikotarpio pradžios metai", tipas: "metai", v: b.pradzia, pvz: "pvz., 2024", perpiesk: true, privalomas: true, uz: "Pirmam perskaičiavimui - metai, kurių indekso reikšmė nurodyta Sutartyje; vėlesniam - paskutinio perskaičiavimo metu naudotos reikšmės metai." }) +
      lauk({ k: K + "pabaiga", pav: "Laikotarpio pabaigos metai", tipas: "metai", v: b.pabaiga, pvz: "pvz., 2025", perpiesk: true, privalomas: true, uz: "Naujausi metai, kurių vidurkis buvo paskelbtas Sutartyje nurodytą dieną (pvz., kreipimosi). Praėjusių metų vidurkį Eurostat paskelbia metų pradžioje." }) +
      lauk({ k: K + "pirmas", pav: "Tai pirmas šios Sutarties kainos perskaičiavimas", tipas: "bool", v: b.pirmas }) + "</div>";
    else h += '<div class="ps-tink">' + lauk({ k: K + "pradzia", pav: "Laikotarpio pradžios mėnuo", tipas: "menuo", v: b.pradzia, pvz: "pvz., 2024-10", perpiesk: true, privalomas: true, uz: G.PRADZIOS[t.pradzia] || G.PRADZIOS[""] }) +
      lauk({ k: K + "pabaiga", pav: "Laikotarpio pabaigos mėnuo", tipas: "menuo", v: b.pabaiga, pvz: "pvz., 2026-09", perpiesk: true, privalomas: true, uz: "Mėnuo, kurio indekso reikšmė imama pagal Sutartį (pvz. naujausia paskelbta kreipimosi dieną)." }) +
      lauk({ k: K + "pirmas", pav: "Tai pirmas šios Sutarties kainos perskaičiavimas", tipas: "bool", v: b.pirmas }) + "</div>";
    h += '<div class="ps-ind" role="group" aria-label="Indeksai ir perskaičiuojamos sumos">' + b.eilutes.map(function (e, j) {
      var E = K + "e." + j + ".";
      return '<div class="ps-ind-e">' + lauk({ k: E + "indeksas", pav: "Indeksas", v: e.indeksas, parinktys: kat, perpiesk: true, klase: "ps-lauk--plati" }) +
        (e.indeksas ? "" : lauk({ k: E + "pav", pav: "Indekso pavadinimas", v: e.pav, privalomas: true }) + lauk({ k: E + "saltinis", pav: "Šaltinis", v: e.saltinis, pvz: "pvz., Eurostat" })) +
        (G.eurostatInd(e.indeksas) ? lauk({ k: E + "serija", pav: "Eurostat serija (šalių grupė ir bazė)", v: e.serija, parinktys: serijos(e.indeksas), perpiesk: true, privalomas: true, klase: "ps-lauk--plati",
          uz: "Pasirinkite pagal Sutartį: šalių grupę (Europos Sąjunga, euro zona ar Lietuva) ir bazę (2015 ar 2025 m. = 100). Jei bazė Sutartyje nenurodyta, imkite tą pačią kaip ankstesniame perskaičiavime." }) : "") +
        lauk({ k: E + "pr", pav: "Reikšmė pradžioje", tipas: "indeksas", v: e.pr, uz: e.prS === "osp" ? "iš " + G.saltinioIs(e) : e.pr != null ? "įrašyta ranka" : "" }) +
        lauk({ k: E + "pb", pav: "Reikšmė pabaigoje", tipas: "indeksas", v: e.pb, uz: e.pbS === "osp" ? "iš " + G.saltinioIs(e) : e.pb != null ? "įrašyta ranka" : "" }) +
        lauk({ k: E + "slenksciui", pav: "Šio indekso pokytis lyginamas su riba", tipas: "bool", v: e.slenksciui, perpiesk: true }) +
        lauk({ k: E + "suSuma", pav: "Pagal šį indeksą perskaičiuojama suma", tipas: "bool", v: e.suSuma, perpiesk: true }) +
        (e.suSuma ? lauk({ k: E + "suma", pav: "Perskaičiuojama suma, Eur be PVM", tipas: "suma", v: e.suma, privalomas: true, uz: e.sumaS === "zin" ? "Iš žiniaraščio (šios sąnaudų rūšies eilučių sumos iki perskaičiavimo)." : "" }) +
          lauk({ k: E + "kiekis", pav: "Iš kiek vienodų mokėjimų ji sudaryta", tipas: "sveikas", v: e.kiekis, pvz: "pvz., 3", uz: "Neprivaloma. Įrašius perskaičiuojamas ir iki cento apvalinamas vieno mokėjimo įkainis, o ne bendra suma." }) : "") +
        lauk({ k: E + "taikoma", pav: "Kam taikoma (naudininku)", v: e.taikoma, pvz: "pvz., likusiai neaktuotai Sutarties kainai", klase: "ps-lauk--plati" }) +
        '<div class="ps-ind-r"><span data-ind-rez="' + i + "." + j + '"></span>' + (b.eilutes.length > 1 ? '<button type="button" class="ps-btn ps-btn--maz" data-veiksmas="psSalinkEilute" data-b="' + i + '" data-e="' + j + '" aria-label="Pašalinti ' + (j + 1) + ' indeksą">Pašalinti indeksą</button>' : "") + "</div></div>";
    }).join("") + '<div class="ps-mygt"><button type="button" class="ps-btn ps-btn--pagr" data-veiksmas="psGaukIndeksus" data-b="' + i + '">Gauti reikšmes iš ' + srcPav + "</button>" +
      '<button type="button" class="ps-btn" data-veiksmas="psPridekEilute" data-b="' + i + '">Pridėti indeksą</button></div>' +
      '<p class="ps-uz">' + (esY ? (ospY ? "Į Lietuvos duomenų portalą (per G-Procure serverį) siunčiamas tik indekso duomenų rinkinio kodas ir laikotarpis, į Eurostat duomenų bazę - ES suderinto vartotojų kainų indekso rinkinio kodas, šalių grupės, bazės ir laikotarpis" : "Į Eurostat duomenų bazę siunčiamas tik ES suderinto vartotojų kainų indekso rinkinio kodas, šalių grupės, bazės ir laikotarpis") : "Į Lietuvos duomenų portalą (per G-Procure serverį) siunčiamas tik indekso duomenų rinkinio kodas ir laikotarpis") + " - jokių sutarties duomenų.</p>" + '<div class="ps-busena" data-ind-busena="' + i + '" hidden></div>' +
      '<div class="ps-viso" data-ind-viso="' + i + '" role="status"></div></div>';
    h += '<h4 class="ps-h4">Kitos Šalies žiniaraštis (neprivaloma)</h4><p class="ps-uz">Įkėlus kitos Šalies žiniaraštį (Excel, Word ar PDF), kiekviena jo eilutė perskaičiuojama su koeficientu pagal Sutarties formą: matysite, kurios eilutės perskaičiuotos kitaip ir kiek, ' +
      "galėsite atsisiųsti perskaičiuotą žiniaraštį (Excel) ir pridėti jį prie susitarimo, o susitarimo kaina bus apskaičiuota sudėjus jo eilutes. Failas skaitomas tik šioje naršyklėje ir niekur nesiunčiamas.</p>" +
      '<div class="ps-mygt"><button type="button" class="ps-btn" data-veiksmas="psZinIkelti" data-b="' + i + '">' + (b.zin ? "Įkelti kitą žiniaraštį" : "Įkelti žiniaraštį") + "</button>" +
      '<input type="file" id="psZinF' + i + '" hidden accept="' + ZIN_PRIIMAMI + '" data-veiksmas-change="psZinFailas" data-b="' + i + '">' +
      (b.zin ? '<button type="button" class="ps-btn" data-veiksmas="psZinExcel" data-b="' + i + '">' + (zinIk ? "Atsisiųsti perskaičiuotus įkainius (Excel)" : "Atsisiųsti perskaičiuotą žiniaraštį (Excel)") + "</button>" +
        (zinLyg ? '<button type="button" class="ps-btn ps-btn--maz" data-veiksmas="psZinPalyginimas" data-b="' + i + '">Atsisiųsti palyginimą (Excel, vidaus)</button>' : "") +
        '<button type="button" class="ps-btn ps-btn--maz" data-veiksmas="psZinSalink" data-b="' + i + '">Pašalinti žiniaraštį</button>' : "") + "</div>" +
      '<div class="ps-busena" data-zin-busena="' + i + '" hidden></div><div class="ps-zin" data-zin-rez="' + i + '"></div>' +
      (b.zin ? '<div class="ps-tink">' + lauk({ k: K + "zinPriedas", pav: zinIk ? "Prie susitarimo pridedami perskaičiuoti įkainiai (priedas)" : "Prie susitarimo pridedamas perskaičiuotas žiniaraštis (priedas)", tipas: "bool", v: b.zinPriedas, klase: "ps-lauk--plati",
        uz: "Pridedamas atsisiųstas Excel failas (tik perskaičiuotos " + (zinIk ? "kainos" : "eilutės") + ", su priedo numeriu) - susitarime atsiras " + (zinIk ? "priedas" : "punktas su nuoroda į priedą") + ". Palyginimas su kitos Šalies " + (zinIk ? "lentele" : "žiniaraščiu") + " - atskiras vidaus failas, prie susitarimo nepridedamas." }) + "</div>" : "");
    h += '<h4 class="ps-h4">Kreipimasis</h4><div class="ps-tink">' + lauk({ k: K + "iniciatorius", pav: "Perskaičiuoti kainą kreipėsi", v: b.iniciatorius, parinktys: [["tiekejas", Tk], ["pirkejas", Pk]] }) +
      lauk({ k: K + "rastoData", pav: "Kreipimosi (rašto) data", tipas: "data", v: b.rastoData }) + lauk({ k: K + "rastoNr", pav: "Rašto numeris", v: b.rastoNr }) +
      (G.laikotarpioMatas(S) === "akto" ? lauk({ k: K + "darbuAktoData", pav: "Paskutinio atliktų darbų akto (pažymos) data", tipas: "data", v: b.darbuAktoData, uz: "Iki jos Sutartyje skaičiuojamas trumpiausias kainos perskaičiavimo laikotarpis." }) : "") +
      lauk({ k: K + "aktas", pav: "Ar pateiktas perskaičiavimo aktas?", v: b.aktas, perpiesk: true, parinktys: [["", "- nepasirinkta -"], ["taip", "Taip"], ["ne", "Ne"]] }) +
      (b.aktas === "taip" ? lauk({ k: K + "aktoData", pav: "Akto data", tipas: "data", v: b.aktoData }) : "") +
      lauk({ k: K + "tiekejoKaina", pav: "Kitos Šalies apskaičiuota Sutarties kaina, Eur be PVM", tipas: "suma", v: b.tiekejoKaina, uz: "Įrašius palyginama su įrankio skaičiavimu." }) + "</div>";
    h += '<h4 class="ps-h4">Susitarimo tekstui</h4><div class="ps-tink">' + lauk({ k: K + "kainosDok", pav: "Sutarties kaina nurodyta Sutarties", v: b.kainosDok, parinktys: dokParinktys() }) +
      lauk({ k: K + "kainosPunktas", pav: "punkte (numeris)", v: b.kainosPunktas, pvz: G.pvForma(s) ? "pvz., 5.2" : "pvz., 11",
        uz: G.pvForma(s) ? "Neįrašius - Sutarties specialiųjų sąlygų " + G.pvForma(s).kaina + " punktas (Pradinė Sutarties vertė)." : "Neįrašius susitarime bus tik nauja kaina, be nuorodos į keičiamą punktą." }) +
      lauk({ k: K + "garantija", pav: "Ar perskaičiuojamos užtikrinimo ir draudimo sumos?", v: b.garantija, parinktys: [["", "- nepasirinkta -"], ["taip", "Taip - per 10 darbo dienų"], ["ne", "Ne"], ["netaikoma", "Netaikoma"]] }) +
      lauk({ k: K + "ikainiuPriedas", pav: "Prie susitarimo pridedami perskaičiuoti įkainiai (priedas)", tipas: "bool", v: b.ikainiuPriedas }) +
      (G.pvForma(s) ? lauk({ k: K + "kainaFiksuota", pav: "Sutartyje įkainių nėra (fiksuota kaina)", tipas: "bool", v: b.kainaFiksuota,
        uz: "Sutarties specialiųjų sąlygų " + G.pvForma(s).punktas + " papunktis reikalauja susitarime nurodyti perskaičiuotus įkainius - jei jų Sutartyje nėra, pažymėkite." }) : "") +
      lauk({ k: K + "skaiciavimoPriedas", pav: "Prie susitarimo pridedamas įrankio skaičiavimas (priedas)", tipas: "bool", v: b.skaiciavimoPriedas }) +
      lauk({ k: K + "taikymas", pav: "Nuo kada taikoma perskaičiuota kaina", v: b.taikymas, eil: 3, klase: "ps-lauk--plati", uz: "Sakinys pagal Sutarties formą - sutikrinkite su Sutarties tekstu." }) + "</div>" +
      '<p class="ps-uz">Jei darbai, prekių tiekimas ar paslaugos vėluoja dėl kitos Šalies kaltės, uždelstos dalies kaina dėl kainų kilimo paprastai neperskaičiuojama - patikrinkite Sutartį ir tokių sumų į perskaičiuojamą dalį neįtraukite.</p>';
    return h;
  }
  function taisyklesSantrauka(t) {
    return (t.slenkstis != null ? "riba - " + (t.grieztas ? "daugiau kaip " : "ne mažiau kaip ") + G.proc(t.slenkstis, 2) + " %" : "riba nenurodyta") + ", " +
      (t.minMen != null ? "laikotarpis - ne trumpesnis kaip " + t.minMen + " mėn." + (t.pirmamTaikoma ? "" : " (pirmam perskaičiavimui netaikoma)") : "trumpiausias laikotarpis nenurodytas") + ", " +
      (t.formule === "proc" ? "pokytis k procentais" : "koeficientas K") + (t.kTikslumas != null ? ", " + t.kTikslumas + " sk. po kablelio" : ", neapvalinama");
  }
  function subHtml(b, i) {
    var K = "b." + i + ".", s = S.sutartis, z = G.forma(s).sub, Tk = G.salisT(s);
    return '<div class="ps-tink">' + lauk({ k: K + "veiksmas", pav: "Kas keičiama", v: b.veiksmas, perpiesk: true, parinktys: [["pridedamas", "pasitelkiamas naujas " + z], ["keiciamas", z + " pakeičiamas kitu"]] }) +
      (b.veiksmas === "keiciamas" ? lauk({ k: K + "senas", pav: "Keičiamo " + G.link(z, "k") + " pavadinimas", v: b.senas, privalomas: true }) : "") +
      lauk({ k: K + "pav", pav: "Naujo " + G.link(z, "k") + " pavadinimas", v: b.pav, privalomas: true, pvz: "pvz., UAB „Pavyzdys“" }) + lauk({ k: K + "kodas", pav: "Juridinio asmens kodas", v: b.kodas }) +
      lauk({ k: K + "darbai", pav: "Kas jam perduodama (tęsiant sakinį „... ir perduoti jam ...“)", v: b.darbai, klase: "ps-lauk--plati", pvz: "pvz., atlikti nuotolinio ryšio sistemų įrengimo darbus" }) +
      lauk({ k: K + "rastoData", pav: G.link(Tk, "k") + " rašto data", tipas: "data", v: b.rastoData, privalomas: true }) + lauk({ k: K + "rastoNr", pav: "Rašto numeris", v: b.rastoNr }) +
      lauk({ k: K + "rastoPav", pav: "Rašto pavadinimas", v: b.rastoPav, klase: "ps-lauk--plati" }) +
      lauk({ k: K + "dok", pav: "Pasitelkimo tvarka nustatyta Sutarties", v: b.dok, parinktys: dokParinktys() }) + lauk({ k: K + "punktas", pav: "punkte (numeris)", v: b.punktas, pvz: "pvz., 5.2" }) +
      lauk({ k: K + "priedoNr", pav: "Sutarties priedo su " + G.link(z, "kd") + " sąrašu numeris", v: b.priedoNr, pvz: "pvz., 5", uz: "Neįrašius susitarime bus sutikimas pasitelkti, be priedo keitimo." }) +
      lauk({ k: K + "priedoPav", pav: "Priedo pavadinimas", v: b.priedoPav, klase: "ps-lauk--plati" }) +
      lauk({ k: K + "pajegumai", pav: "Ar tiekėjas remiasi šio " + G.link(z, "k") + " pajėgumais kvalifikacijai pagrįsti?", v: b.pajegumai, parinktys: [["", "- nepasirinkta -"], ["ne", "Ne"], ["taip", "Taip"]] }) +
      lauk({ k: K + "ivertinta", pav: G.link(z, "k").charAt(0).toUpperCase() + G.link(z, "k").slice(1) + " dokumentai įvertinti ir atitinka pirkimo dokumentų ir Sutarties reikalavimus", tipas: "bool", v: b.ivertinta, klase: "ps-lauk--plati" }) + "</div>";
  }
  function asmHtml(b, i) {
    var K = "b." + i + ".", s = S.sutartis;
    return '<div class="ps-tink">' + lauk({ k: K + "kieno", pav: "Kurios Šalies atsakingi asmenys keičiami", v: b.kieno, privalomas: true, parinktys: [["", "- pasirinkite -"], ["pirkejo", G.link(G.salisP(s), "k")], ["tiekejo", G.link(G.salisT(s), "k")], ["abieju", "abiejų Šalių"]] }) +
      lauk({ k: K + "dok", pav: "Keičiamas Sutarties", v: b.dok, parinktys: dokParinktys() }) + lauk({ k: K + "punktas", pav: "punktas (numeris)", v: b.punktas, pvz: "pvz., 2.1", privalomas: true }) +
      lauk({ k: K + "priezastis", pav: "Priežastis (neprivaloma)", v: b.priezastis, klase: "ps-lauk--plati", pvz: "pvz., pasikeitus projekto vadovui" }) +
      lauk({ k: K + "redakcija", pav: "Nauja punkto redakcija", v: b.redakcija, eil: 5, klase: "ps-lauk--plati", privalomas: true, uz: "Visas naujas punkto tekstas. Asmens duomenys išsaugomi tik šioje naršyklėje; prieš skelbiant susitarimą CVP IS jie pašalinami." }) + "</div>";
  }
  /* Tiekėjo pakeitimas (PĮ 97 str. 1 d. 4 p.): laukai pagal pagrindą */
  function salisHtml(b, i) {
    var K = "b." + i + ".", s = S.sutartis, pg = G.blokoPagrindas(b), Tk = G.salisT(s), Pk = G.salisP(s), NT = G.naujas(s), z = G.forma(s).sub, Z = G.subVardas(s);
    var h = '<div class="ps-tink">' + pagrindoLaukas(b, i) + "</div>";
    if (!pg) return h + '<p class="ps-uz">Pasirinkite pagrindą - nuo jo priklauso, kokie duomenys reikalingi.</p>';
    if (pg === "keitimas_salies_subtiekejai") {
      h += '<h4 class="ps-h4">' + esc(Z) + ', kurio atžvilgiu prisiimami įsipareigojimai</h4><div class="ps-tink">' +
        lauk({ k: K + "subPav", pav: Z + " (pavadinimas)", v: b.subPav, privalomas: true, pvz: "pvz., UAB „Pavyzdys“" }) + lauk({ k: K + "subKodas", pav: "Juridinio asmens kodas", v: b.subKodas }) +
        lauk({ k: K + "subAdresas", pav: "Buveinės adresas", v: b.subAdresas, klase: "ps-lauk--plati" }) +
        lauk({ k: K + "isipareigojimai", pav: "Kokius " + G.link(Tk, "k") + " įsipareigojimus prisiima " + Pk, v: b.isipareigojimai, eil: 3, klase: "ps-lauk--plati", privalomas: true, pvz: "pvz., atsiskaityti su " + G.link(z, "i") + " už jo atliktus ir priimtus darbus" }) +
        lauk({ k: K + "tiesioginis", pav: "Pirkimo dokumentuose buvo nustatyta tiesioginio atsiskaitymo su subtiekėjais galimybė", tipas: "bool", v: b.tiesioginis, klase: "ps-lauk--plati", uz: G.cit("tiesioginis_atsiskaitymas_subtiekejams") + ": " + G.apie("tiesioginis_atsiskaitymas_subtiekejams") + "." }) + "</div>";
      h += '<h4 class="ps-h4">Kreipimasis</h4><div class="ps-tink">' + lauk({ k: K + "kreipesi", pav: "Kas kreipėsi", v: b.kreipesi, parinktys: [["tiekejas", Tk], ["sub", Z], ["pirkejas", Pk]] }) +
        lauk({ k: K + "rastoData", pav: "Kreipimosi (rašto) data", tipas: "data", v: b.rastoData }) + lauk({ k: K + "rastoNr", pav: "Rašto numeris", v: b.rastoNr }) + "</div>";
      return h + jarHtml(b, i) + '<p class="ps-uz">Susitarimą pasirašo trys šalys: ' + esc(Pk) + ", " + esc(Tk) + " ir " + esc(Z) + ".</p>";
    }
    if (pg === "keitimas_salies_perimimas") h += '<h4 class="ps-h4">Kodėl keičiamas tiekėjas</h4><div class="ps-tink">' +
      lauk({ k: K + "budas", pav: "Teises ir pareigas perima dėl", v: b.budas, perpiesk: true, privalomas: true, parinktys: [["", "- pasirinkite -"]].concat(Object.keys(G.BUDAI).map(function (k) { return [k, G.BUDAI[k][0]]; })) }) +
      lauk({ k: K + "dokumentas", pav: "Dokumentas, kuriuo grindžiamas perėmimas", v: b.dokumentas, klase: "ps-lauk--plati", pvz: "pvz., reorganizavimo sąlygos, įregistruotos Juridinių asmenų registre 2026-11-02" }) + "</div>";
    else h += '<h4 class="ps-h4">Sutartyje numatyta sąlyga</h4><div class="ps-tink">' + sutPunktas(b, i, "Tiekėjo pakeitimo sąlyga numatyta Sutarties", "pvz., 15.2") +
      lauk({ k: K + "galimybe", pav: "Ką numato sąlyga (aplinkybės ir kam gali būti perduotos teisės ir pareigos)", v: b.galimybe, eil: 2, klase: "ps-lauk--plati" }) + "</div>";
    h += '<h4 class="ps-h4">' + esc(NT) + '</h4><div class="ps-tink">' +
      lauk({ k: K + "pav", pav: "Naujojo tiekėjo pavadinimas", v: b.pav, privalomas: true, pvz: "pvz., UAB „Pavyzdys“" }) + lauk({ k: K + "kodas", pav: "Juridinio asmens kodas", v: b.kodas, privalomas: true }) +
      lauk({ k: K + "adresas", pav: "Buveinės adresas", v: b.adresas, klase: "ps-lauk--plati" }) +
      lauk({ k: K + "apimtis", pav: "Ką perima", v: b.apimtis, perpiesk: true, privalomas: true, parinktys: [["", "- pasirinkite -"], ["visos", "visas " + G.link(Tk, "k") + " teises ir pareigas pagal Sutartį"], ["dalis", "dalį teisių ir pareigų"]] }) +
      (b.apimtis === "dalis" ? lauk({ k: K + "dalisAprasas", pav: "Kokias teises ir pareigas perima", v: b.dalisAprasas, eil: 2, klase: "ps-lauk--plati", privalomas: true, pvz: "pvz., atlikti 2 etapo darbus ir gauti už juos užmokestį" }) : "") +
      lauk({ k: K + "perimaNuo", pav: "Perima nuo", tipas: "data", v: b.perimaNuo, uz: "Neįrašius - nuo Susitarimo įsigaliojimo dienos." }) +
      lauk({ k: K + "kvalifikacija", pav: pg === "keitimas_salies_perimimas" ? "Naujojo tiekėjo dokumentai įvertinti: jis atitinka anksčiau pirkimo dokumentuose nustatytus kvalifikacinius reikalavimus" : "Įsitikinta, kad naujasis tiekėjas atitinka Sutarties sąlygoje nustatytus reikalavimus", tipas: "bool", v: b.kvalifikacija, klase: "ps-lauk--plati" }) +
      (pg === "keitimas_salies_perimimas" ? lauk({ k: K + "nekeicia", pav: "Tiekėjo pakeitimas nelemia kitų esminių Sutarties pakeitimų (kaina, įkainiai, terminai ir kitos sąlygos lieka tie patys)", tipas: "bool", v: b.nekeicia, klase: "ps-lauk--plati" }) : "") +
      lauk({ k: K + "ankstesni", pav: NT + " atsako ir už iki perėmimo atsiradusius, bet neįvykdytus įsipareigojimus (sakinys susitarime)", tipas: "bool", v: b.ankstesni, klase: "ps-lauk--plati" }) + "</div>";
    h += jarHtml(b, i);
    h += '<h4 class="ps-h4">Užtikrinimas ir pasirašymas</h4><div class="ps-tink">' +
      lauk({ k: K + "uztikrinimas", pav: "Sutarties įvykdymo užtikrinimas po tiekėjo pakeitimo", v: b.uztikrinimas, privalomas: true, parinktys: [["", "- pasirinkite -"], ["taip", NT + " pateikia naują užtikrinimą ir draudimą - per 10 darbo dienų"], ["galioja", "Esamas užtikrinimas galioja ir " + G.naujas(s, "k") + " įsipareigojimams"], ["netaikoma", "Netaikoma"]] }) +
      lauk({ k: K + "pasiraso", pav: "Kas pasirašo susitarimą", v: b.pasiraso, perpiesk: true, privalomas: true, parinktys: [["", "- pasirinkite -"], ["trys", Pk + ", " + Tk + " ir " + NT + " (trišalis)"], ["naujas", Pk + " ir " + NT + " (pradinis tiekėjas išregistruotas)"]] }) + "</div>";
    h += '<h4 class="ps-h4">Kreipimasis</h4><div class="ps-tink">' + lauk({ k: K + "kreipesi", pav: "Dėl tiekėjo pakeitimo kreipėsi", v: b.kreipesi, parinktys: [["tiekejas", Tk], ["naujas", NT], ["pirkejas", Pk]] }) +
      lauk({ k: K + "rastoData", pav: "Kreipimosi (rašto) data", tipas: "data", v: b.rastoData }) + lauk({ k: K + "rastoNr", pav: "Rašto numeris", v: b.rastoNr }) +
      lauk({ k: K + "rastoPav", pav: "Rašto pavadinimas", v: b.rastoPav, klase: "ps-lauk--plati" }) + "</div>";
    return h;
  }
  /* Juridinių asmenų registras (2026-12-01, naudotojo leidimas): tiekėjo pakeitimo šalių teisinis statusas iš Registrų centro atvirųjų duomenų
     per G-Procure serverį (shared/viesos-sutartys.js juridinis). Tikrinama tik paspaudus; rezultatai - tik šiame puslapyje (JAR), neišsaugomi.
     Statusas palyginamas su pasirinkta priežastimi ir pasirašymu (G.jarPastabos) - tik pastabos, sprendžia žmogus. */
  var JAR = {};
  var JAR_T = { neidiegta: "Registro duomenų paslauga G-Procure serveryje dar neįdiegta - statusą patikrinkite Registrų centro paieškoje.",
    rysys: "G-Procure serveris nepasiekiamas - statusas nežinomas. Bandykite dar kartą.", saltinis: "Registrų centro atvirųjų duomenų šaltinis neatsakė - statusas nežinomas. Bandykite vėliau.",
    parametrai: "Juridinio asmens kodas - 7-9 skaitmenys.", uzimta: "Per daug užklausų - palaukite minutę ir bandykite dar kartą.", ruosiama: "Duomenys dar ruošiami - bandykite po kelių sekundžių." };
  function jarHtml(b, i) {
    var V = global.GP_VIESOS_SUTARTYS;
    if (!V || !V.juridinis || !global.GP_BUSENA) return "";
    return '<h4 class="ps-h4">Juridinių asmenų registras</h4><div class="ps-jar"><button type="button" class="ps-btn" data-veiksmas="psJar" data-b="' + i + '">Tikrinti statusą registre</button>' +
      '<p class="ps-uz">Tiekėjų teisinis statusas (veikia, reorganizuojamas, bankrutuoja, išregistruotas ir kt.) pagal juridinio asmens kodą. ' + esc(V.siunciama("juridinis")) + '</p>' +
      '<div id="psJarBusena' + i + '" class="ps-busena" hidden></div><div data-jar="' + i + '">' + jarRezHtml(b) + "</div></div>";
  }
  function jarRezHtml(b) {
    var V = global.GP_VIESOS_SUTARTYS, sar = G.jarPastabos(b, S, JAR), di = null, yra = false;
    if (!sar.length) return '<p class="ps-uz">Įrašykite tiekėjų juridinio asmens kodus - juos bus galima patikrinti registre.</p>';
    var h = '<ul class="ps-jar-sar">' + sar.map(function (x) {
      var r = x.r, kas = x.kas === "pradinis" ? "Dabartinis tiekėjas (" + x.vardas + ")" : x.vardas;
      if (r) { yra = true; if (r.duomenysIki) di = r.duomenysIki; }
      return '<li><b>' + esc(kas) + "</b>" + (x.pav ? " - " + esc(x.pav) : "") + ", kodas " + esc(x.kodas) + ": " +
        (r ? '<span class="ps-jar-st ps-jar-st--' + (r.rastas ? r.statusas.grupe : "nerasta") + '">' + esc(V.juridinioTekstas(r)) + "</span>" + (r.rastas && r.pavadinimas ? " (registre - " + esc(r.pavadinimas) + ")" : "") : '<span class="ps-jar-ne">nepatikrinta</span>') +
        (x.pastabos.length ? patikruHtml(x.pastabos) : "") + "</li>";
    }).join("") + "</ul>";
    if (yra) h += '<p class="ps-uz">' + esc(V.juridinioSaltinis({ duomenysIki: di })) + '. Atvirieji duomenys atnaujinami su vėlavimu - dabartinę būklę patikrinkite <a href="' + V.JAR_PAIESKA + '" target="_blank" rel="noopener">Registrų centro nemokamoje paieškoje</a>.</p>';
    return h;
  }
  function jarTikrink(bi, o) {
    var V = global.GP_VIESOS_SUTARTYS, b = S && S.rengiamas.blokai[bi], sel = "#psJarBusena" + bi;
    if (!V || !V.juridinis || !global.GP_BUSENA || !b) return Promise.resolve(null);
    var kodai = G.jarKodai(b, S), sid = S.id;
    if (!kodai.length) { busena(sel, "klaida", "Įrašykite juridinio asmens kodą (7-9 skaitmenys)."); return Promise.resolve(null); }
    return global.GP_BUSENA.vykdyk(sel, { tekstas: "Tikrinama Registrų centro atviruosiuose duomenyse...", atsaukiama: true, kartoti: function () { return jarTikrink(bi, o); },
      veiksmas: function (signal) {
        var rez = {};
        return kodai.reduce(function (p, x) {
          return p.then(function () {
            return V.juridinis(x.kodas, { signal: signal, fetch: (o && o.fetch) || P.fetch || undefined }).then(function (r) {
              if (r && r.rusis === "atsaukta") throw Object.assign(new Error("Aborted"), { name: "AbortError" });
              if (!r || !r.ok) throw new Error(JAR_T[r && r.rusis] || JAR_T.rysys);
              rez[x.kodas] = r;
            });
          });
        }, Promise.resolve()).then(function () { return rez; });
      } }).then(function (res) {
      if (!res || !res.ok || !S || S.id !== sid) return res;
      Object.keys(res.reiksme).forEach(function (k) { JAR[k] = res.reiksme[k]; });
      piesk();
      var pst = G.jarPastabos(S.rengiamas.blokai[bi], S, JAR).reduce(function (n, x) { return n + x.pastabos.filter(function (p) { return p.lygis === "tikrinti"; }).length; }, 0);
      busena(sel, pst ? "nezinoma" : "gerai", "Patikrinta: " + kodai.length + (kodai.length === 1 ? " kodas" : " kodai") + "." + (pst ? " Patikrinkite pastabas žemiau." : ""));
      var m = doc.querySelector('[data-veiksmas="psJar"][data-b="' + bi + '"]'); if (m) m.focus();
      return res;
    });
  }
  function pagrindoLaukas(b, i) {
    var tp = G.TIPAI[b.tipas];
    var sak = G.blokoPagrindas(b) ? G.pagrindas(G.blokoPagrindas(b)).sakinys : "";
    return lauk({ k: "b." + i + ".pagrindas", pav: b.tipas === "nutr" ? "Nutraukimo pagrindas" : "Pakeitimo pagrindas", v: b.pagrindas, perpiesk: true, privalomas: true, klase: "ps-lauk--plati",
      parinktys: [["", "- pasirinkite -"]].concat(tp.pagrindai.map(function (k) { return [k, G.cit(k) + " - " + G.pagrindas(k).trumpai]; })),
      uz: sak ? sak.charAt(0).toUpperCase() + sak.slice(1) + "." : "Pagrindą pasirinkite pagal faktines aplinkybes - įrankis patikrins įstatymo sąlygas." });
  }
  function kreipimasisHtml(b, i, kas) {
    var K = "b." + i + ".", s = S.sutartis;
    return '<h4 class="ps-h4">Kreipimasis</h4><div class="ps-tink">' + lauk({ k: K + "iniciatorius", pav: kas, v: b.iniciatorius, parinktys: [["pirkejas", G.salisP(s)], ["tiekejas", G.salisT(s)]] }) +
      lauk({ k: K + "rastoData", pav: "Kreipimosi (rašto) data", tipas: "data", v: b.rastoData }) + lauk({ k: K + "rastoNr", pav: "Rašto numeris", v: b.rastoNr }) + "</div>";
  }
  function sutPunktas(b, i, pav, pvz) {
    var K = "b." + i + ".";
    return lauk({ k: K + "dok", pav: pav, v: b.dok, parinktys: dokParinktys() }) + lauk({ k: K + "punktas", pav: "punkte (numeris)", v: b.punktas, pvz: pvz || "pvz., 4.3" });
  }
  function esmHtml(b, i) {
    var K = "b." + i + ".esm.";
    return '<fieldset class="ps-esm"><legend>Ar pakeitimas esminis? Atsakykite į kiekvieną klausimą</legend><p class="ps-uz">Jei bent į vieną atsakote „Taip“, šiuo pagrindu Sutarties keisti negalima.</p>' +
      G.ESM.map(function (q) {
        return lauk({ k: K + q[0], pav: q[1], v: b.esm[q[0]], parinktys: [["", "- neatsakyta -"], ["ne", "Ne"], ["taip", "Taip"]], klase: "ps-lauk--plati", uz: G.ESM_PAAISK[q[0]] || "" });
      }).join("") + "</fieldset>";
  }
  function kainosLaukai(b, i) {
    var K = "b." + i + ".";
    return lauk({ k: K + "kainosDok", pav: "Sutarties kaina nurodyta Sutarties", v: b.kainosDok, parinktys: dokParinktys() }) +
      lauk({ k: K + "kainosPunktas", pav: "punkte (numeris)", v: b.kainosPunktas, pvz: "pvz., 11", uz: "Neįrašius susitarime bus tik nauja kaina, be nuorodos į keičiamą punktą." });
  }
  var VARD = { darbai: "darbai", paslaugos: "paslaugos", prekes: "prekės", "": "darbai (paslaugos, prekės)" };
  /* klausimas pagal objekto giminę (pilotas su UAB „EPSO-G“ susitarimais 2026-11-30: buvo „Kokie papildomi paslaugos reikalingi“) */
  var PAP_KL = { darbai: "Kokie papildomi darbai reikalingi", paslaugos: "Kokios papildomos paslaugos reikalingos", prekes: "Kokios papildomos prekės reikalingos", "": "Kokie papildomi darbai (paslaugos, prekės) reikalingi" };
  function papHtml(b, i) {
    var K = "b." + i + ".", o = G.objektas(S.sutartis), O = G.OBJ[o], pg = G.blokoPagrindas(b), h = '<div class="ps-tink">' + pagrindoLaukas(b, i);
    h += lauk({ k: K + "aprasymas", pav: PAP_KL[o] || PAP_KL[""], v: b.aprasymas, eil: 3, klase: "ps-lauk--plati", privalomas: true, pvz: "pvz., papildomai iškelti dvi atramas ir nutiesti 120 m kabelio" }) +
      lauk({ k: K + "verte", pav: "Vertė, Eur be PVM", tipas: "suma", v: b.verte, privalomas: true }) +
      lauk({ k: K + "atlikimoTerminas", pav: "Atlikimo terminas (neprivaloma)", v: b.atlikimoTerminas, pvz: "pvz., per 60 dienų nuo Susitarimo įsigaliojimo" }) +
      lauk({ k: K + "priezastis", pav: "Kodėl jų reikia", v: b.priezastis, eil: 3, klase: "ps-lauk--plati", privalomas: true, pvz: "pvz., atliekant darbus nustatyta, kad esamos atramos neatitinka projekto" }) +
      lauk({ k: K + "nebaigta", pav: "Sutartis dar vykdoma: rezultatas galutinai nepriimtas, galutinė sąskaita neišrašyta", tipas: "bool", v: b.nebaigta, klase: "ps-lauk--plati" }) + "</div>";
    if (pg === "keitimas_papildomi") h += '<h4 class="ps-h4">Kodėl negalima pirkti iš kito tiekėjo</h4><div class="ps-tink">' +
      lauk({ k: K + "negalimaKeisti", pav: "Tiekėjo pakeisti negalima dėl", v: b.negalimaKeisti, privalomas: true, parinktys: [["", "- pasirinkite -"], ["technines", "techninių priežasčių"], ["ekonomines", "ekonominių priežasčių"], ["abi", "ekonominių ir techninių priežasčių"]] }) +
      lauk({ k: K + "keitimoPagrindimas", pav: "Pagrindimas", v: b.keitimoPagrindimas, eil: 3, klase: "ps-lauk--plati", privalomas: true, pvz: "pvz., įranga turi būti suderinama su jau sumontuota sistema" }) +
      lauk({ k: K + "nepatogumai", pav: "Tiekėjo pakeitimas sukeltų didelių nepatogumų ar nemažą išlaidų dubliavimą", tipas: "bool", v: b.nepatogumai, klase: "ps-lauk--plati" }) + "</div>";
    if (pg === "keitimas_nenumatytos") h += '<h4 class="ps-h4">Nenumatytos aplinkybės</h4><div class="ps-tink">' +
      lauk({ k: K + "aplinkybes", pav: "Kokios aplinkybės atsirado", v: b.aplinkybes, eil: 3, klase: "ps-lauk--plati", privalomas: true }) +
      lauk({ k: K + "suzinota", pav: "Kada jos paaiškėjo", tipas: "data", v: b.suzinota }) + "</div>";
    if (pg === "keitimas_mazos_vertes" || pg === "keitimas_nenumatytos") h += '<div class="ps-tink">' + lauk({ k: K + "pobudisNesikeicia", pav: "Pakeitimu iš esmės nepakeičiamas Sutarties pobūdis (" + (o === "paslaugos" || o === "prekes" ? "perkamos tokios pat " : "perkami tokie pat ") + VARD[o] + ")", tipas: "bool", v: b.pobudisNesikeicia, klase: "ps-lauk--plati" }) + "</div>";
    if (pg === "perziuros_salygos") h += '<h4 class="ps-h4">Sutartyje numatyta galimybė</h4><div class="ps-tink">' + sutPunktas(b, i, "Galimybė numatyta Sutarties") +
      lauk({ k: K + "galimybe", pav: "Ką numato sąlyga (apimtis ir aplinkybės)", v: b.galimybe, eil: 2, klase: "ps-lauk--plati" }) +
      lauk({ k: K + "ribaEur", pav: "Sutartyje nustatyta didžiausia vertė, Eur be PVM (jei yra)", tipas: "suma", v: b.ribaEur }) + "</div>";
    h += '<div class="ps-viso" data-pap-viso="' + i + '" role="status"></div>';
    h += papVykdymasHtml(b, i);
    h += kreipimasisHtml(b, i, "Dėl papildomų " + O[0] + " kreipėsi");
    h += '<h4 class="ps-h4">Kaina ir susitarimo tekstas</h4><div class="ps-tink">' +
      lauk({ k: K + "kainosBudas", pav: "Kaina nustatyta", v: b.kainosBudas, perpiesk: true, parinktys: [["", "- pasirinkite -"], ["ikainiai", "pagal Sutarties įkainius"], ["tvarka", "pagal Sutartyje nustatytą kainos nustatymo tvarką"], ["pasiulymas", "pagal kitos Šalies pasiūlymą"]] }) +
      (b.kainosBudas === "pasiulymas" ? lauk({ k: K + "kainosPagrindimas", pav: "Kaip įvertinta pasiūlyta kaina", v: b.kainosPagrindimas, eil: 2, klase: "ps-lauk--plati", pvz: "pvz., palyginta su Sutarties panašių darbų įkainiais ir rinkos kainomis" }) +
        (b.tipas === "pap" ? lauk({ k: K + "pasiulymoData", pav: "Kitos Šalies pasiūlymo (rašto) data", tipas: "data", v: b.pasiulymoData, uz: "Jei pasiūlymas pateiktas atskiru raštu - jis paminimas preambulėje ir pridedamas prie susitarimo." }) +
          lauk({ k: K + "pasiulymoNr", pav: "Pasiūlymo (rašto) Nr.", v: b.pasiulymoNr }) : "") : "") +
      kainosLaukai(b, i) +
      lauk({ k: K + "garantija", pav: "Ar perskaičiuojamos užtikrinimo ir draudimo sumos?", v: b.garantija, perpiesk: true, parinktys: [["", "- nepasirinkta -"], ["taip", "Taip - per 10 darbo dienų"], ["ne", "Ne"], ["netaikoma", "Netaikoma"]] }) +
      (b.garantija === "taip" ? lauk({ k: K + "uztProc", pav: "Užtikrinimo dydis, % (neprivaloma)", tipas: "skaicius", v: b.uztProc, perpiesk: true, pvz: "pvz., 10", uz: "Įrašius, susitarime bus nurodyta apskaičiuota užtikrinimo suma." }) +
        (b.uztProc != null ? lauk({ k: K + "uztBaze", pav: "Skaičiuojama nuo", v: b.uztBaze, perpiesk: true, privalomas: true, parinktys: [["", "- pasirinkite -"], ["su", "Sutarties kainos su PVM po susitarimo"], ["be", "Sutarties kainos be PVM po susitarimo"], ["kita", "kitos sumos (pvz. tik dalies paslaugų kainos)"]] }) +
          (b.uztBaze === "kita" ? lauk({ k: K + "uztBazesPav", pav: "Kokia tai suma (tęsiant „... proc. ...“)", v: b.uztBazesPav, klase: "ps-lauk--plati", privalomas: true, pvz: "pvz., projektavimo ir papildomų projektavimo paslaugų kainos su PVM" }) +
            lauk({ k: K + "uztBazeSuma", pav: "Suma, Eur", tipas: "suma", v: b.uztBazeSuma, privalomas: true }) : "") +
          lauk({ k: K + "uztDok", pav: "Užtikrinimo punktas Sutarties", v: b.uztDok, parinktys: [["", "- dalis -"], ["bendrųjų sąlygų", "bendrųjų sąlygų"], ["specialiųjų sąlygų", "specialiųjų sąlygų"]] }) +
          lauk({ k: K + "uztPunktas", pav: "Punktas (neprivaloma)", v: b.uztPunktas, pvz: "pvz., 7.5.1" }) : "") : "") +
      lauk({ k: K + "samata", pav: "Prie susitarimo pridedamas papildomų " + O[0] + " sąrašas ir kainos apskaičiavimas (priedas)", tipas: "bool", v: b.samata, klase: "ps-lauk--plati" }) + "</div>";
    return h;
  }
  /* Papildomų darbų vykdymas (2026-12-01, LITGRID AB susitarimas): techninės užduoties nauja redakcija, sustabdyto vykdymo atnaujinimas,
     įvykdymo terminai ir mokėjimo etapai - neprivaloma, pagal poreikį */
  var PAP_MOK = { darbai: "papildomus darbus", paslaugos: "papildomas paslaugas", prekes: "papildomas prekes", "": "papildomus darbus (paslaugas, prekes)" };
  function papVykdymasHtml(b, i) {
    var K = "b." + i + ".", o = G.objektas(S.sutartis), O = G.OBJ[o], h = '<h4 class="ps-h4">Techninė užduotis, terminai ir mokėjimas</h4><div class="ps-tink">' +
      lauk({ k: K + "tsKeiciama", pav: "Keičiama techninė užduotis (specifikacija) - nauja redakcija pridedama prie susitarimo", tipas: "bool", v: b.tsKeiciama, perpiesk: true, klase: "ps-lauk--plati" });
    if (b.tsKeiciama) h += lauk({ k: K + "tsPriedoNr", pav: "Sutarties priedo numeris", v: b.tsPriedoNr, privalomas: true, pvz: "pvz., 1" }) +
      lauk({ k: K + "tsPriedoPav", pav: "Priedo pavadinimas", v: b.tsPriedoPav, pvz: "pvz., Techninė užduotis" });
    h += lauk({ k: K + "sustabdyta", pav: "Sutarties vykdymas buvo sustabdytas - susitarimu atnaujinamas", tipas: "bool", v: b.sustabdyta, perpiesk: true, klase: "ps-lauk--plati" });
    if (b.sustabdyta) h += lauk({ k: K + "sustData", pav: "Kada sustabdyta", tipas: "data", v: b.sustData, privalomas: true }) +
      lauk({ k: K + "sustKaip", pav: "Kuo sustabdyta (tęsiant „... d. ...“)", v: b.sustKaip, pvz: "pvz., projekto vadovo el. laišku" });
    h += "</div>";
    var tm = b.terminai || [];
    h += '<div class="ps-nariai" role="group" aria-labelledby="psTmH' + i + '"><h5 id="psTmH' + i + '" class="ps-h5">Papildomų ' + esc(O[0]) + " įvykdymo terminai (neprivaloma)</h5>";
    tm.forEach(function (x, j) {
      h += '<div class="ps-ank ps-ank--tm" role="group" aria-label="Terminas ' + (j + 1) + '">' + lauk({ k: K + "tm." + j + ".pav", pav: "Kas atliekama", v: x.pav, klase: "ps-lauk--plati", pvz: "pvz., pakeistas techninis darbo projektas pateikiamas Užsakovui" }) +
        lauk({ k: K + "tm." + j + ".data", pav: "Ne vėliau kaip iki", tipas: "data", v: x.data }) +
        '<div class="ps-ank-v"><button type="button" class="ps-btn ps-btn--maz" data-veiksmas="psSalinkTermina" data-i="' + i + '" data-j="' + j + '" aria-label="Pašalinti terminą ' + (j + 1) + '">Pašalinti</button></div></div>';
    });
    if (tm.length < G.RIBOS.terminu) h += '<button type="button" class="ps-btn" data-veiksmas="psPridekTermina" data-i="' + i + '">Pridėti terminą</button>';
    h += "</div>";
    h += '<div class="ps-tink">' + lauk({ k: K + "mokejimas", pav: "Kaip atsiskaitoma už " + PAP_MOK[o], v: b.mokejimas, perpiesk: true,
      parinktys: [["", "Sutartyje nustatyta tvarka (susitarime nerašoma)"], ["etapais", "Etapais - nurodysiu dalis procentais"]] }) + "</div>";
    if (b.mokejimas === "etapais") {
      var mk = b.mokejimai || [];
      h += '<div class="ps-nariai" role="group" aria-labelledby="psMkH' + i + '"><h5 id="psMkH' + i + '" class="ps-h5">Mokėjimo etapai</h5>';
      mk.forEach(function (x, j) {
        h += '<div class="ps-ank ps-ank--mk" role="group" aria-label="Mokėjimo etapas ' + (j + 1) + '">' + lauk({ k: K + "mk." + j + ".proc", pav: "Dalis, %", tipas: "skaicius", v: x.proc, pvz: "pvz., 80" }) +
          lauk({ k: K + "mk." + j + ".salyga", pav: "Kada mokama", v: x.salyga, klase: "ps-lauk--plati", pvz: "pvz., Užsakovui priėmus pakeistą techninį darbo projektą" }) +
          '<div class="ps-ank-v"><button type="button" class="ps-btn ps-btn--maz" data-veiksmas="psSalinkMok" data-i="' + i + '" data-j="' + j + '" aria-label="Pašalinti mokėjimo etapą ' + (j + 1) + '">Pašalinti</button></div></div>';
      });
      if (mk.length < G.RIBOS.mokejimu) h += '<button type="button" class="ps-btn" data-veiksmas="psPridekMok" data-i="' + i + '">Pridėti mokėjimo etapą</button>';
      h += "</div>";
    }
    return h;
  }
  function atsHtml(b, i) {
    var K = "b." + i + ".", O = G.OBJ[G.objektas(S.sutartis)], pg = G.blokoPagrindas(b), h = '<div class="ps-tink">' + pagrindoLaukas(b, i);
    h += lauk({ k: K + "aprasymas", pav: "Kokių " + O[0] + " atsisakoma", v: b.aprasymas, eil: 3, klase: "ps-lauk--plati", privalomas: true }) +
      lauk({ k: K + "verte", pav: "Atsisakomų " + O[0] + " vertė, Eur be PVM", tipas: "suma", v: b.verte, privalomas: true }) +
      lauk({ k: K + "vertesBudas", pav: "Vertė apskaičiuota", v: b.vertesBudas, parinktys: [["", "- pasirinkite -"], ["ikainiai", "pagal Sutarties įkainius"], ["samatos", "pagal Sutarties sąmatas"], ["kitaip", "kitaip"]] }) +
      lauk({ k: K + "poreikis", pav: "Ar šių " + O[0] + " nebereikia apskritai?", v: b.poreikis, parinktys: [["", "- pasirinkite -"], ["visai", "Nebereikia apskritai"], ["kitas", "Juos atliks kitas tiekėjas"]] }) +
      lauk({ k: K + "priezastis", pav: "Kodėl atsisakoma", v: b.priezastis, eil: 3, klase: "ps-lauk--plati", privalomas: true }) +
      lauk({ k: K + "nebaigta", pav: "Sutartis dar vykdoma: rezultatas galutinai nepriimtas, galutinė sąskaita neišrašyta", tipas: "bool", v: b.nebaigta, klase: "ps-lauk--plati" }) + "</div>";
    if (pg === "perziuros_salygos") h += '<h4 class="ps-h4">Sutartyje numatyta galimybė</h4><div class="ps-tink">' + sutPunktas(b, i, "Galimybė numatyta Sutarties") +
      lauk({ k: K + "galimybe", pav: "Ką numato sąlyga (apimtis ir aplinkybės)", v: b.galimybe, eil: 2, klase: "ps-lauk--plati" }) + "</div>";
    if (pg === "keitimas_neesminis") h += esmHtml(b, i);
    h += kreipimasisHtml(b, i, "Dėl atsisakymo kreipėsi");
    h += '<h4 class="ps-h4">Susitarimo tekstui</h4><div class="ps-tink">' + kainosLaukai(b, i) +
      lauk({ k: K + "samata", pav: "Prie susitarimo pridedamas atsisakomų " + O[0] + " sąrašas ir vertės apskaičiavimas (priedas)", tipas: "bool", v: b.samata, klase: "ps-lauk--plati" }) + "</div>";
    return h;
  }
  function terHtml(b, i) {
    var K = "b." + i + ".", pg = G.blokoPagrindas(b), h = '<div class="ps-tink">' + pagrindoLaukas(b, i);
    /* pratęsiant Sutarties galiojimą - dabartinė pabaiga iš 1 žingsnio (vieną kartą; ištrynus nebeįrašoma) */
    if (b.kas === "galiojimo" && !b.dabartinis && !b.dabPildyta && S.sutartis.galiojaIki) { b.dabartinis = S.sutartis.galiojaIki; b.dabPildyta = true; }
    h += lauk({ k: K + "kas", pav: "Kuris terminas pratęsiamas", v: b.kas, privalomas: true, perpiesk: true, parinktys: [["", "- pasirinkite -"], ["darbu", "Darbų atlikimo"], ["pristatymo", "Prekių pristatymo"], ["paslaugu", "Paslaugų suteikimo"], ["etapo", "Etapo įvykdymo"], ["galiojimo", "Sutarties galiojimo"]] }) +
      sutPunktas(b, i, "Terminas nustatytas Sutarties", "pvz., 4.1") +
      lauk({ k: K + "dabartinis", pav: "Dabartinė termino pabaiga", tipas: "data", v: b.dabartinis, privalomas: true,
        uz: b.dabPildyta && b.dabartinis && b.dabartinis === S.sutartis.galiojaIki ? "Įrašyta Sutarties galiojimo pabaiga iš 1 žingsnio (viešuose duomenyse ji gali būti nepatikslinta po ankstesnių pratęsimų) - patikrinkite." : "" }) +
      lauk({ k: K + "naujas", pav: "Nauja termino pabaiga", tipas: "data", v: b.naujas, privalomas: true }) +
      lauk({ k: K + "priezastis", pav: "Pratęsimo priežastys ir jų eiga", v: b.priezastis, eil: 3, klase: "ps-lauk--plati", privalomas: true, pvz: "pvz., dėl ilgiau trukusio projekto derinimo su ... (nuo ... iki ...)" }) + "</div>";
    if (pg === "perziuros_salygos") h += '<h4 class="ps-h4">Sutartyje numatytas pratęsimas</h4><div class="ps-tink">' +
      lauk({ k: K + "aplinkybe", pav: "Sutartyje numatyta aplinkybė (tęsiant sakinį „... kai ...“)", v: b.aplinkybe, klase: "ps-lauk--plati", pvz: "pvz., darbai vėluoja dėl Užsakovo ar trečiųjų asmenų veiksmų" }) +
      lauk({ k: K + "maxPrat", pav: "Ilgiausias leidžiamas pratęsimas", tipas: "sveikas", v: b.maxPrat, pvz: "pvz., 6" }) +
      lauk({ k: K + "maxVnt", pav: "Matas", v: b.maxVnt, parinktys: [["men", "mėnesiai"], ["d", "dienos"]] }) +
      lauk({ k: K + "ribosTaikymas", pav: "Riba taikoma", v: b.ribosTaikymas, perpiesk: true, parinktys: [["viso", "visiems pratęsimams kartu"], ["kiekvienam", "kiekvienam pratęsimui atskirai"]] }) +
      (b.ribosTaikymas === "kiekvienam" ? "" : lauk({ k: K + "ankstesniPrat", pav: "Jau pratęsta pagal šį punktą (tais pačiais vienetais)", tipas: "sveikas", v: b.ankstesniPrat, pvz: "0" })) +
      lauk({ k: K + "bendraRiba", pav: "Galutinė riba - terminas negali baigtis vėliau kaip (neprivaloma)", tipas: "data", v: b.bendraRiba, uz: "Pvz., kai Sutartis leidžia pratęsti kelis kartus, bet ne ilgiau kaip 3 metus nuo įsigaliojimo." }) + "</div>";
    if (pg === "keitimas_neesminis") h += esmHtml(b, i);
    if (pg === "keitimas_nenumatytos") h += '<h4 class="ps-h4">Aplinkybės, kurių nebuvo galima numatyti</h4><div class="ps-tink">' +
      lauk({ k: K + "aplinkybes", pav: "Kokios aplinkybės atsirado", v: b.aplinkybes, eil: 2, klase: "ps-lauk--plati", privalomas: true, pvz: "pvz., potvynis užliejo statybvietę ir darbai sustabdyti" }) +
      lauk({ k: K + "suzinota", pav: "Kada jos paaiškėjo", tipas: "data", v: b.suzinota }) +
      lauk({ k: K + "pobudisNesikeicia", pav: "Pratęsimu iš esmės nepakeičiamas Sutarties pobūdis", tipas: "bool", v: b.pobudisNesikeicia, klase: "ps-lauk--plati" }) + "</div>";
    h += '<div class="ps-viso" data-ter-viso="' + i + '" role="status"></div>';
    h += kreipimasisHtml(b, i, "Dėl pratęsimo kreipėsi");
    h += '<h4 class="ps-h4">Susitarimo tekstui</h4><div class="ps-tink">' +
      lauk({ k: K + "vertinimoKriterijus", pav: "Ar terminas buvo pasiūlymų vertinimo kriterijus?", v: b.vertinimoKriterijus, parinktys: [["", "- pasirinkite -"], ["ne", "Ne"], ["taip", "Taip"]] }) +
      lauk({ k: K + "kainaNesikeicia", pav: "Pratęsimas Sutarties kainos nekeičia", tipas: "bool", v: b.kainaNesikeicia }) +
      lauk({ k: K + "grafikas", pav: "Pridedamas atnaujintas vykdymo grafikas (priedas)", tipas: "bool", v: b.grafikas }) +
      lauk({ k: K + "garantija", pav: "Ar užtikrinimas ir draudimas galios pratęstu terminu?", v: b.garantija, parinktys: [["", "- nepasirinkta -"], ["taip", "Reikia pratęsti - per 10 darbo dienų"], ["galioja", "Jau galioja pratęstu terminu"], ["netaikoma", "Netaikoma"]] }) + "</div>";
    return h;
  }
  function kitHtml(b, i) {
    var K = "b." + i + ".", pg = G.blokoPagrindas(b), h = '<div class="ps-tink">' + pagrindoLaukas(b, i);
    h += lauk({ k: K + "kas", pav: "Kas keičiama", v: b.kas, perpiesk: true, parinktys: [["punktas", "Sutarties punktas"], ["priedas", "Sutarties priedas"]] });
    if (b.kas === "priedas") h += lauk({ k: K + "priedoNr", pav: "Priedo numeris", v: b.priedoNr, privalomas: true, pvz: "pvz., 3" }) + lauk({ k: K + "priedoPav", pav: "Priedo pavadinimas", v: b.priedoPav, klase: "ps-lauk--plati" });
    else h += sutPunktas(b, i, "Keičiamas Sutarties", "pvz., 9.2") + lauk({ k: K + "redakcija", pav: "Nauja punkto redakcija", v: b.redakcija, eil: 5, klase: "ps-lauk--plati", privalomas: true });
    h += lauk({ k: K + "priezastis", pav: "Kodėl keičiama", v: b.priezastis, eil: 3, klase: "ps-lauk--plati", privalomas: true }) + "</div>";
    if (pg === "perziuros_salygos") h += '<h4 class="ps-h4">Sutartyje numatyta galimybė</h4><div class="ps-tink">' +
      lauk({ k: K + "salygosDok", pav: "Galimybė numatyta Sutarties", v: b.salygosDok, parinktys: dokParinktys() }) + lauk({ k: K + "salygosPunktas", pav: "punkte (numeris)", v: b.salygosPunktas, privalomas: true }) +
      lauk({ k: K + "galimybe", pav: "Ką numato sąlyga", v: b.galimybe, eil: 2, klase: "ps-lauk--plati" }) + "</div>";
    if (pg === "keitimas_neesminis") h += esmHtml(b, i);
    if (pg === "keitimas_nenumatytos") h += '<h4 class="ps-h4">Aplinkybės, kurių nebuvo galima numatyti</h4><div class="ps-tink">' +
      lauk({ k: K + "aplinkybes", pav: "Kokios aplinkybės atsirado", v: b.aplinkybes, eil: 2, klase: "ps-lauk--plati", privalomas: true, pvz: "pvz., nuo 2026-01-01 įsigaliojo Saugumo įnašo įstatymas, kuriuo apmokestinamos draudimo įmokos" }) +
      lauk({ k: K + "suzinota", pav: "Kada jos paaiškėjo", tipas: "data", v: b.suzinota }) +
      lauk({ k: K + "pobudisNesikeicia", pav: "Pakeitimu iš esmės nepakeičiamas Sutarties pobūdis", tipas: "bool", v: b.pobudisNesikeicia, klase: "ps-lauk--plati" }) +
      (b.kainaNesikeicia ? "" : lauk({ k: K + "verte", pav: "Numatoma pakeitimo vertė, Eur be PVM", tipas: "suma", v: b.verte, uz: "Kiek dėl pakeitimo padidės Sutarties kaina - įstatymas riboja atskirą pakeitimą 50 procentų pradinės Sutarties vertės." })) + "</div>";
    h += '<div class="ps-tink">' + lauk({ k: K + "kainaNesikeicia", pav: "Pakeitimas Sutarties kainos ir terminų nekeičia", tipas: "bool", v: b.kainaNesikeicia, klase: "ps-lauk--plati", perpiesk: true }) + "</div>";
    return h;
  }
  /* ---------- vienašalis Sutarties nutraukimas (2026-12-01) ---------- */
  function tn(pirmas) { return [["", "- pasirinkite -"], ["taip", "Taip"], ["ne", "Ne"]].concat(pirmas || []); }
  function nutrHtml(b, i) {
    var K = "b." + i + ".", s = S.sutartis, pg = G.blokoPagrindas(b), f = G.nutrF(s), Tk = G.salisT(s), Pk = G.salisP(s), ist = pg === "nutraukimas_istatymas", pran = b.etapas === "pranesimas";
    var h = '<p class="ps-uz">Tai ne susitarimas: parengiama pretenzija su papildomu terminu pažeidimui ištaisyti arba pranešimas apie vienašalį Sutarties nutraukimą, kurį pasirašo ' + esc(G.link(Pk, "k")) + " atstovas.</p>";
    h += '<div class="ps-tink">' + lauk({ k: K + "etapas", pav: "Ką rengiate", v: b.etapas, privalomas: true, perpiesk: true, klase: "ps-lauk--plati",
        parinktys: [["", "- pasirinkite -"], ["pretenzija", "Pretenziją - papildomas terminas pažeidimui ištaisyti"], ["pranesimas", "Pranešimą apie Sutarties nutraukimą"]],
        uz: "Kai pažeidimą galima ištaisyti, pirmiausia teikiama pretenzija; pranešimas apie nutraukimą - kai terminas baigėsi ir pažeidimas neištaisytas, kai pažeidimas esminis ir neištaisomas arba kai nutraukiama įstatyme ar Sutartyje nurodytu atveju." }) +
      pagrindoLaukas(b, i);
    if (ist) h += lauk({ k: K + "istPunktas", pav: "Įstatyme nurodytas pagrindas", v: b.istPunktas, privalomas: true, perpiesk: true, klase: "ps-lauk--plati",
      parinktys: [["", "- pasirinkite -"]].concat(Object.keys(G.IST_P).map(function (k) { return [k, G.cit(G.IST_P[k][0]) + " - " + G.IST_P[k][1]]; })),
      uz: b.istPunktas ? G.apie(G.IST_P[b.istPunktas][0]).replace(/^./, function (c) { return c.toUpperCase(); }) + "." : "" });
    h += lauk({ k: K + "pazeidimas", pav: ist ? "Aplinkybės (faktai, datos, dokumentai)" : "Kokią Sutarties prievolę " + Tk + " pažeidė ir kaip", v: b.pazeidimas, eil: 4, klase: "ps-lauk--plati", privalomas: true,
      pvz: ist ? "pvz., 2026-11-20 Vyriausybė priėmė sprendimą ..." : "pvz., iki 2026-10-01 turėjo būti pristatyti 3 transformatoriai, iki šiol nepristatytas nė vienas; į 2026-10-15 raginimą neatsakyta" });
    if (!ist) h += lauk({ k: K + "pazPunktas", pav: "Pažeista Sutarties sąlyga (punktas, jei yra)", v: b.pazPunktas, pvz: "pvz., specialiųjų sąlygų 4.1" }) +
      lauk({ k: K + "suzinota", pav: "Kada sužinota apie pažeidimą", tipas: "data", v: b.suzinota });
    h += "</div>";
    h += '<h4 class="ps-h4">Sutarties nutraukimo nuostata</h4><div class="ps-tink">' +
      lauk({ k: K + "dok", pav: "Nutraukimo tvarka nustatyta Sutarties", v: b.dok, parinktys: dokParinktys() }) + lauk({ k: K + "punktas", pav: "punkte (numeris)", v: b.punktas, pvz: "pvz., 22.2.1" }) +
      lauk({ k: K + "papunktis", pav: "papunktis (raidė, jei yra)", v: b.papunktis, klase: "ps-lauk--siaura", pvz: "pvz., b" }) +
      lauk({ k: K + "ispejimas", pav: "Įspėjimo terminas, dienos", tipas: "sveikas", v: b.ispejimas, privalomas: pran, pvz: "pvz., 14", uz: "Kiek dienų iki nutraukimo įspėjama pagal Sutartį; jei Sutartyje nenustatyta - 30 dienų." }) +
      lauk({ k: K + "kitaDiena", pav: "Sutartis laikoma nutraukta kitą dieną po įspėjimo termino pabaigos", tipas: "bool", v: b.kitaDiena, klase: "ps-lauk--plati" }) +
      (pran ? lauk({ k: K + "nutraukimoData", pav: "Sutartis laikoma nutraukta nuo (neprivaloma)", tipas: "data", v: b.nutraukimoData,
        uz: S.rengiamas.data ? G.beDviejuTasku("Pagal pranešimo datą ir įspėjimo terminą - ne anksčiau kaip " + G.dataZ(G.nutrAnksciausia(b, S.rengiamas)) + ".") + " Nenurodžius pranešime rašoma, kad Sutartis nutraukiama pasibaigus įspėjimo terminui nuo pranešimo gavimo dienos." : "Nenurodžius pranešime rašoma, kad Sutartis nutraukiama pasibaigus įspėjimo terminui nuo pranešimo gavimo dienos." }) : "") + "</div>" +
      (f ? '<p class="ps-uz">' + esc(f.hint) + (b.punktasS === "forma" ? " Punktas ir terminas pasiūlyti pagal šią formą - patikrinkite pagal savo Sutartį." : "") + "</p>" : "");
    if (pg === "ck_esminis_pazeidimas") h += '<fieldset class="ps-esm"><legend>Ar pažeidimas esminis?</legend><p class="ps-uz">Nurodykite Sutarties punktą, kuriame toks pažeidimas įvardytas esminiu, arba atsakykite į klausimus (' + esc(G.cit("ck_esminio_kriterijai")) + ") - pakanka bent vieno „Taip“ į 1-4 klausimą; 5 klausimas vertinamas prieš nutraukimą.</p>" +
      lauk({ k: K + "esmPunktas", pav: "Sutarties punktas, kuriame pažeidimas įvardytas esminiu (jei yra)", v: b.esmPunktas, klase: "ps-lauk--plati", pvz: "pvz., specialiųjų sąlygų 12.2.1.2" }) +
      G.KR.map(function (q, j) { return lauk({ k: K + "kr." + q[0], pav: (j + 1) + ". " + G.krKlausimas(q, s), v: b.kr[q[0]], parinktys: [["", "- neatsakyta -"], ["ne", "Ne"], ["taip", "Taip"]], klase: "ps-lauk--plati" }); }).join("") + "</fieldset>";
    else if (!ist) h += '<div class="ps-tink">' + lauk({ k: K + "esminis", pav: "Ar Sutartis nutraukiama dėl esminio pažeidimo?", v: b.esminis, parinktys: tn(), klase: "ps-lauk--plati",
      uz: "Nuo to priklauso, ar informacija apie " + G.link(Tk, "g") + " bus skelbiama CVP IS (" + G.cit("nutraukimas_skelbimas") + ")." }) + "</div>";
    if (b.etapas === "pretenzija") h += '<h4 class="ps-h4">Pretenzija</h4><div class="ps-tink">' +
      lauk({ k: K + "pretPunktas", pav: "Pretenzijų tvarka nustatyta Sutarties punkte (jei yra)", v: b.pretPunktas, pvz: "pvz., 22.1.1" }) +
      lauk({ k: K + "terminasIki", pav: "Ištaisyti pažeidimą iki", tipas: "data", v: b.terminasIki, privalomas: true, uz: "Papildomas terminas turi būti protingas - tiek, kiek objektyviai reikia pažeidimui ištaisyti." }) + "</div>";
    else if (pran && !ist) h += '<h4 class="ps-h4">Pretenzija ir pažeidimo ištaisymas</h4><div class="ps-tink">' +
      lauk({ k: K + "pretenzija", pav: "Ar dėl šio pažeidimo buvo pateikta pretenzija su papildomu terminu?", v: b.pretenzija, perpiesk: true, parinktys: tn(), klase: "ps-lauk--plati" }) +
      (b.pretenzija === "taip" ? lauk({ k: K + "pretenzijosData", pav: "Pretenzijos data", tipas: "data", v: b.pretenzijosData }) + lauk({ k: K + "pretenzijosNr", pav: "Pretenzijos Nr.", v: b.pretenzijosNr }) +
        lauk({ k: K + "terminasIki", pav: "Pretenzijoje nustatytas terminas - iki", tipas: "data", v: b.terminasIki }) +
        lauk({ k: K + "pasalinta", pav: "Ar per šį terminą pažeidimas ištaisytas?", v: b.pasalinta, parinktys: [["", "- pasirinkite -"], ["ne", "Ne"], ["dalis", "Iš dalies"], ["taip", "Taip"]] }) : "") +
      lauk({ k: K + "pasiule", pav: "Ar " + Tk + " iki nutraukimo pasiūlė įvykdyti Sutartį?", v: b.pasiule, parinktys: tn(), klase: "ps-lauk--plati" }) + "</div>";
    if (pran) {
      var bp = f && f.baudaProc ? "Pagal formą „" + G.forma(s).pav + "“ - " + f.baudaProc + " % Sutarties kainos" + (G.dabartine(S) != null ? " (nuo dabartinės kainos be PVM - " + G.eur(G.r2(G.dabartine(S) * f.baudaProc / 100)) + " Eur)" : "") + "; patikrinkite pagal savo Sutartį." : "";
      h += '<h4 class="ps-h4">Pasekmės</h4><div class="ps-tink">' +
        (!ist ? lauk({ k: K + "bauda", pav: "Ar reikalaujama Sutartyje nustatytos baudos?", v: b.bauda, perpiesk: true, parinktys: tn([["netaikoma", "Sutartyje bauda nenustatyta"]]), klase: "ps-lauk--plati" }) +
          (b.bauda === "taip" ? lauk({ k: K + "baudosSuma", pav: "Baudos suma, Eur", tipas: "suma", v: b.baudosSuma, uz: bp }) + lauk({ k: K + "baudosDok", pav: "Bauda nustatyta Sutarties", v: b.baudosDok, parinktys: dokParinktys() }) +
            lauk({ k: K + "baudosPunktas", pav: "Baudos punktas (numeris)", v: b.baudosPunktas, pvz: "pvz., 9.3.5" }) : "") +
          lauk({ k: K + "uztikrinimas", pav: "Ar bus reikalaujama išmokėti Sutarties įvykdymo užtikrinimo sumą?", v: b.uztikrinimas, parinktys: tn([["netaikoma", "Užtikrinimo nėra"]]), klase: "ps-lauk--plati" }) : "") +
        lauk({ k: K + "pareigosPunktas", pav: "Šalių pareigos nutraukus Sutartį nustatytos punkte (jei yra)", v: b.pareigosPunktas, pvz: "pvz., 22.4.2" }) +
        lauk({ k: K + "atsiskaitymas", pav: "Kita informacija apie atsiskaitymą ar perdavimą (neprivaloma)", v: b.atsiskaitymas, eil: 2, klase: "ps-lauk--plati", pvz: "pvz., Iki Sutarties nutraukimo dienos pristatytos ir priimtos Prekės bus apmokėtos Sutartyje nustatyta tvarka" }) + "</div>";
    }
    return h;
  }
  /* Kuo remiasi patikros: VPT gairės ir teismų praktika (nuorodos į Liteko - naujame skirtuke). */
  function praktikaHtml(b) {
    var nr = G.blokoPraktika(b), vpt = b.tipas !== "ind" && b.tipas !== "sub" && b.tipas !== "asm" && b.tipas !== "nutr";
    if (!nr.length && !vpt) return "";
    return '<details class="ps-prakt"><summary>Kuo remiasi patikros</summary><ul>' +
      (vpt ? '<li><a href="' + esc(G.SALTINIAI.vpt.url) + '" target="_blank" rel="noopener">' + esc(G.SALTINIAI.vpt.pav) + "</a>. " + esc(G.SALTINIAI.vpt.pastaba) + "</li>" : "") +
      nr.map(function (n) { var x = G.PRAKTIKA[n]; return '<li><a href="' + esc(G.LITEKO + x.id) + '" target="_blank" rel="noopener">' + esc(x.teismas + " byla Nr. " + n) + "</a> (" + esc(x.data) + (x.istatymas ? ", pagal PĮ" : "") + "): " + esc(x.teze) + ".</li>"; }).join("") +
      '</ul><p class="ps-uz">' + (b.tipas === "nutr" ? "Bylos dėl vienašalio sutarties nutraukimo pagal Civilinio kodekso 6.209 ir 6.217 straipsnius - jie taikomi ir PĮ, ir VPĮ sutartims. Tai nėra teisinė išvada."
        : "Dauguma bylų išnagrinėtos pagal Viešųjų pirkimų įstatymą; Lietuvos Aukščiausiasis Teismas byloje Nr. e3K-3-245-916/2023 nurodė, kad PĮ ir VPĮ sutarčių keitimo pagrindai iš esmės sutampa. Tai nėra teisinė išvada.") + "</p></details>";
  }
  function z2Html() {
    var r = S.rengiamas, nb = G.nutrisBlokas(S), h = nb ? '<section class="ps-card" aria-labelledby="psZ2a"><h2 id="psZ2a">Rengiamas vienašalis Sutarties nutraukimas</h2>' +
        '<p class="ps-uz">Nutraukimas rengiamas atskirai nuo susitarimų: pretenzija ar pranešimas siunčiamas kitai Šaliai, susitarimo numeris nereikalingas. Kitų pakeitimų kartu pridėti negalima.</p></section>'
      : '<section class="ps-card" aria-labelledby="psZ2a"><h2 id="psZ2a">Rengiamas susitarimas</h2><div class="ps-tink">' +
      lauk({ k: "r.nr", pav: "Susitarimo eilės numeris", v: r.nr, klase: "ps-lauk--siaura", privalomas: true, pvz: "pvz., " + (S.ankstesni.length + 1) }) + "</div>" +
      '<p class="ps-uz">Pagal ankstesnių pakeitimų sąrašą eilės numeris būtų ' + (S.ankstesni.length + 1) + ". Vienas susitarimas gali jungti kelis pakeitimus - kiekvienas turi savo pagrindą ir patikras.</p></section>";
    if (!nb) h += prHtml();
    if (S.nutraukimas && S.nutraukimas.busena === "nutraukta") h = '<p class="ps-pastaba ps-pastaba--klaida">Sutartis pažymėta nutraukta' + (S.nutraukimas.data ? " nuo " + esc(G.dataZ(S.nutraukimas.data)) : "") + " - keisti galima tik galiojančią Sutartį.</p>" + h;
    h += r.blokai.map(function (b, i) {
      var tp = G.TIPAI[b.tipas];
      return '<section class="ps-card ps-blokas" data-blokas="' + i + '" aria-labelledby="psB' + i + '"><div class="ps-eil"><h2 id="psB' + i + '" tabindex="-1">' + (i + 1) + ". " + esc(tp.pav) + "</h2>" +
        '<div class="ps-mygt"><span class="ps-zyme ps-zyme--pagr"' + (G.blokoPagrindas(b) ? ' title="' + esc(G.apie(G.blokoPagrindas(b))) + '">' + esc(G.cit(G.blokoPagrindas(b))) : ">pagrindas nepasirinktas") + '</span><button type="button" class="ps-btn ps-btn--maz" data-veiksmas="psSalinkBloka" data-b="' + i + '">' + (b.tipas === "nutr" ? "Pašalinti nutraukimą" : "Pašalinti pakeitimą") + "</button></div></div>" +
        (b.tipas === "ind" ? indHtml(b, i) : b.tipas === "sub" ? subHtml(b, i) : b.tipas === "asm" ? asmHtml(b, i) : b.tipas === "pap" ? papHtml(b, i) : b.tipas === "ats" ? atsHtml(b, i) : b.tipas === "ter" ? terHtml(b, i) : b.tipas === "salis" ? salisHtml(b, i) : b.tipas === "nutr" ? nutrHtml(b, i) : kitHtml(b, i)) +
        '<div class="ps-pat" data-patikros="' + i + '" aria-live="polite"></div>' + praktikaHtml(b) + "</section>";
    }).join("");
    h += '<section class="ps-card" aria-labelledby="psZ2p"><h2 id="psZ2p">Pridėti pakeitimą</h2><div class="ps-tipai">' + Object.keys(G.TIPAI).map(function (k) {
      var sub = k === "nutr" ? G.cit("ck_esminis_pazeidimas").replace(/ \d+ d\.$/, "") + ", " + G.cit("nutraukimas_istatymas").replace(/ \d+ d\.$/, "")
        : G.TIPAI[k].pagrindas ? G.cit(G.TIPAI[k].pagrindas) : G.TIPAI[k].zyme ? G.cit(G.TIPAI[k].zyme) : G.TIPAI[k].pagrindai.map(function (x) { return G.cit(x).replace(/^V?PĮ /, ""); }).join(", ").replace(/^/, G.santrumpa() + " ");
      return '<button type="button" class="ps-tipas' + (k === "nutr" ? " ps-tipas--nutr" : "") + '" data-veiksmas="psPridekBloka" data-tipas="' + k + '"><span class="ps-tipas-p">' + esc(G.TIPAI[k].pav) + '</span><span class="ps-tipas-s">' + esc(sub) + "</span></button>";
    }).join("") + '</div><p class="ps-uz">Kai rūšiai galimi keli pagrindai, juos pasirenkate pakeitime - nuo pagrindo priklauso patikros ir susitarimo tekstas. Jei pakeitimas netelpa į čia esančias rūšis, susitarimą renkite įprastu būdu. Vienašalis Sutarties nutraukimas - ne susitarimas: rengiama pretenzija arba pranešimas kitai Šaliai.</p></section>';
    return h;
  }
  function patikruHtml(sar) {
    var ZN = { ok: ["ps-p--ok", "Patikrinta"], klaida: ["ps-p--kl", "Reikia pataisyti"], tikrinti: ["ps-p--tk", "Patikrinkite"], info: ["ps-p--in", "Pastaba"] };
    return '<ul class="ps-plist">' + sar.map(function (p) {
      return '<li class="ps-p ' + (p.neirasyta ? "ps-p--tr" : ZN[p.lygis][0]) + '"><span class="ps-p-z">' + (p.neirasyta ? "Liko nurodyti" : ZN[p.lygis][1]) + '</span><span class="ps-p-t">' + esc(p.tekstas) +
        (p.laukas ? ' <button type="button" class="ps-nuor" data-veiksmas="psEik" data-laukas="' + esc(p.laukas) + '">Eiti į lauką</button>' : "") + "</span></li>";
    }).join("") + "</ul>";
  }

  /* ---------- 3 žingsnis ---------- */
  function z3Html() {
    var r = S.rengiamas, pat = G.patikros(S), kl = pat.filter(function (p) { return p.lygis === "klaida"; }), ind = r.blokai.some(function (b) { return b.tipas === "ind"; });
    var nb = G.nutrisBlokas(S), pret = nb && nb.etapas === "pretenzija", dokPav = nb ? (pret ? "Pretenzija" : "Pranešimas apie nutraukimą") : "Susitarimas", dokK = nb ? (pret ? "Pretenzijos" : "Pranešimo") : "Susitarimo";
    var h = '<section class="ps-card" aria-labelledby="psZ3a"><h2 id="psZ3a" tabindex="-1">Patikra prieš rengiant</h2>';
    if (!pat.length) h += '<p class="ps-pastaba ps-pastaba--ok">Pastabų nėra: privalomi duomenys įrašyti, pakeitimų sąlygos patikrintos pagal tai, kas įvesta.</p>';
    else h += '<p class="ps-uz">' + (kl.length ? "Kol yra neįrašytų ar taisytinų vietų (" + kl.length + "), Word failai nerengiami - peržiūra rodoma." : "Taisytinų vietų nėra. Peržiūrėkite pastabas - jos dokumentų nestabdo.") + "</p>" + patikruHtml(pat);
    h += "</section>";
    h += '<section class="ps-card" aria-labelledby="psZ3b"><h2 id="psZ3b">' + dokK + ' duomenys</h2><div class="ps-tink">' + lauk({ k: "r.data", pav: dokK + " data", tipas: "data", v: r.data, perpiesk: true, uz: nb ? "Nuo jos skaičiuojami terminai. Neįrašius paliekama vieta įrašyti registruojant." : "Neįrašius paliekama vieta įrašyti registruojant." }) +
      lauk({ k: "r.regNr", pav: "Registracijos numeris", v: r.regNr, pvz: "įrašoma registruojant" }) + lauk({ k: "r.vieta", pav: "Sudarymo vieta", v: r.vieta }) + "</div></section>";
    h += '<section class="ps-card" aria-labelledby="psZ3c"><div class="ps-eil"><h2 id="psZ3c">' + dokK + ' projektas</h2><div class="ps-mygt">' +
      '<button type="button" class="ps-btn ps-btn--pagr" data-veiksmas="psWord" data-dok="susitarimas"' + (kl.length ? " disabled" : "") + ">Atsisiųsti " + (nb ? (pret ? "pretenziją" : "pranešimą") : "susitarimą") + " (Word)</button>" +
      (ind ? '<button type="button" class="ps-btn" data-veiksmas="psWord" data-dok="skaiciavimas"' + (kl.length ? " disabled" : "") + ">Skaičiavimas (Word)</button>" : "") +
      '<button type="button" class="ps-btn" data-veiksmas="psWord" data-dok="pagrindimas"' + (kl.length ? " disabled" : "") + ">Pagrindimas derinimui (Word)</button>" +
      '<button type="button" class="ps-btn" data-veiksmas="psKopijuok"' + (kl.length ? " disabled" : "") + '>Kopijuoti tekstą</button></div></div><div id="psWordBusena" class="ps-busena" hidden></div>' +
      (kl.length ? '<p class="ps-pastaba ps-pastaba--klaida">Kol patikroje yra taisytinų vietų, peržiūra rodoma tik darbui: tekstas dar netinka derinti ar pasirašyti.</p>' : "") +
      '<p class="ps-uz">Projektą sudaro taisyklės ir šablonai pagal įvestus duomenis, be dirbtinio intelekto. Prieš pasirašant jis derinamas įprasta organizacijos tvarka' + (nb ? "; vienašalis nutraukimas - ginčytinas veiksmas, todėl pranešimą verta suderinti su teisininku." : ".") + "</p>" +
      '<div class="ps-lapas" id="psPerziura" tabindex="0" role="group" aria-label="' + dokK + ' projekto peržiūra">' + DK.html(G.susitarimas(S)) + "</div></section>";
    h += '<section class="ps-card" aria-labelledby="psZ3d"><h2 id="psZ3d">Kas toliau</h2><div class="ps-tink">' + lauk({ k: "x.pasirasyta", pav: nb ? "Išsiuntimo data (jei jau žinoma)" : "Pasirašymo data (jei jau žinoma)", tipas: "data", v: PASIRASYTA, perpiesk: true, uz: "Pagal ją apskaičiuojami terminai. Data čia neišsaugoma." }) + "</div>" +
      '<ul class="ps-toliau">' + G.terminai(S, PASIRASYTA).map(function (x) { return "<li>" + esc(x.tekstas) + (x.iki ? ' <span class="ps-zyme ps-zyme--reng">iki ' + esc(x.iki) + "</span>" : "") + "</li>"; }).join("") + "</ul>" +
      '<div class="ps-uzbaik">' + (TVIRTINA === "uzbaik" ? '<span class="ps-tvirt" role="group" aria-label="Patvirtinimas">' + (nb ? (pret ? "Pretenzijos terminas bus įsimintas (priminimas), o rengiamas pranešimas apie nutraukimą - užpildytas pretenzijos duomenimis." : "Sutartis bus pažymėta nutraukta, priminimai įrašyti, o rengiamas pranešimas - išvalytas.")
          : "Susitarimas Nr. " + esc(r.nr || "?") + " bus įrašytas į ankstesnių pakeitimų sąrašą, o rengiamas - išvalytas.") + ' <button type="button" class="ps-btn ps-btn--pagr" data-veiksmas="psUzbaikTikrai">' + (nb ? "Patvirtinti" : "Įrašyti į sąrašą") + '</button> <button type="button" class="ps-btn" data-veiksmas="psAtsaukTvirtinima">Atšaukti</button></span>'
        : '<button type="button" class="ps-btn" data-veiksmas="psUzbaik"' + (r.blokai.length && !kl.length ? "" : " disabled") + ">" + (nb ? (pret ? "Pretenzija išsiųsta - įsiminti terminą" : "Pranešimas išsiųstas - pažymėti Sutartį nutraukta") : "Susitarimas pasirašytas - įrašyti į pakeitimų sąrašą") + "</button>" +
          (r.blokai.length && kl.length ? '<p class="ps-uz" id="psUzbaikKodel">Kol patikroje yra taisytinų vietų, ' + (nb ? (pret ? "pretenzija neįrašoma" : "nutraukimas neįrašomas") : "susitarimas į pakeitimų sąrašą neįrašomas") + ".</p>" : "")) + "</div></section>";
    return h;
  }

  /* ---------- piešimas ---------- */
  /* Perėjus į kitą žingsnį - prie žingsnių juostos: informacinė skiltis ir sutarties kortelė lieka virš jos, o žingsnio turinys matomas iškart (2026-12-23) */
  function iZingsnius() {
    var z = $("psZingsniai"), a = doc.querySelector(".modulio-antraste, header");
    if (!z || !z.getBoundingClientRect) { global.scrollTo(0, 0); return; }
    var pr = a && /sticky|fixed/.test(global.getComputedStyle(a).position) ? a.offsetHeight : 0;
    global.scrollTo(0, Math.max(0, z.getBoundingClientRect().top + global.pageYOffset - pr - 16));
  }
  /* Praėjusio žingsnio varnelė - tik kai jame nebėra taisytinų vietų (2026-12-23) */
  function zingsnioKliutys(n) {
    return G.patikros(S).filter(function (p) { return p.lygis === "klaida" && (/^[sna]\.?\d*(\.|$)/.test(p.laukas) && p.blokas == null ? 1 : 2) === n; }).length;
  }
  function zingsniuHtml() {
    return '<ol class="ps-zingsniai">' + ZINGSNIAI.map(function (p, i) {
      var n = i + 1, b = n < ZING ? "atliktas" : n === ZING ? "dabartinis" : "busimas", kl = b === "atliktas" ? zingsnioKliutys(n) : 0;
      if (kl) b = "taisytinas";
      return '<li><button type="button" class="ps-z ps-z--' + b + '" data-veiksmas="psZingsnis" data-z="' + n + '"' + (n === ZING ? ' aria-current="step"' : "") + '><span class="ps-z-n" aria-hidden="true">' + (b === "atliktas" ? "\u2713" : b === "taisytinas" ? "!" : n) +
        '</span><span class="ps-z-p">' + esc(p) + '</span><span class="ps-sr">, ' + n + " žingsnis iš " + ZINGSNIAI.length + (b === "atliktas" ? ", peržiūrėtas" : kl ? ", taisytinų vietų: " + kl : "") + "</span></button></li>";
    }).join("") + "</ol>";
  }
  function piesk(fokusas) {
    var sar = $("psSarasas"), dar = $("psDarbas"), tk = $("psTikr");
    /* atverta parengto susitarimo patikra (patikra-ui.js) - jos vaizdas lieka, kol naudotojas grįžta */
    if (tk && !tk.hidden) { sar.hidden = true; dar.hidden = true; return; }
    if (!S) { dar.hidden = true; sar.hidden = false; sar.innerHTML = sarasoHtml(); zyma(B.visos.length ? "Išsaugota šioje naršyklėje" : "Dar nieko neįrašyta"); return; }
    sar.hidden = true; dar.hidden = false;
    G.nustatykRezima(S);
    dar.setAttribute("data-zing", String(ZING));
    $("psKortele").innerHTML = korteleHtml();
    $("psZingsniai").innerHTML = zingsniuHtml();
    $("psTurinys").innerHTML = ZING === 1 ? z1Html() : ZING === 2 ? z2Html() : z3Html();
    $("psAtgal").hidden = ZING === 1;
    $("psToliau").hidden = ZING === 3;
    $("psToliau").textContent = ZING === 1 ? "Toliau - pakeitimai" : "Toliau - dokumentai";
    atnaujink();
    if (fokusas) { var f = typeof fokusas === "string" ? doc.querySelector(fokusas) : null; if (f && f.focus) f.focus(); }
  }
  /* „Liko įrašyti“ ir pasiūlytos reikšmės - atnaujinami ir rašant (atnaujink), kad sąrašas sektų laukus (2026-12-01, savininko patikra M2) */
  function trukstaHtml() {
    var tr = G.trukstaSutarciai(S), pas = G.pasiulytos(S), h = tr.length ? '<div class="ps-truksta" role="group" aria-labelledby="psTrP"><span class="ps-truksta-p" id="psTrP">Liko įrašyti (' + tr.length + "):</span>" + tr.map(function (x) {
        return '<button type="button" class="ps-truksta-m" data-veiksmas="psEik" data-laukas="' + esc(x.k) + '">' + esc(x.pav) + "</button>"; }).join("") + "</div>"
      : pas.length ? "" : '<p class="ps-truksta ps-truksta--ok" role="status">Pagrindiniai sutarties duomenys įrašyti - galite pereiti prie pakeitimų.</p>';
    if (pas.length) h += '<div class="ps-truksta ps-truksta--siul" role="group" aria-labelledby="psSiulP"><span class="ps-truksta-p" id="psSiulP">Patikrinkite pasiūlytas reikšmes (' + pas.length + "):</span>" + pas.map(function (x) {
        return '<button type="button" class="ps-truksta-m" data-veiksmas="psEik" data-laukas="' + esc(x.k) + '">' + esc(x.pav) + "</button>"; }).join("") +
      '<button type="button" class="ps-btn ps-btn--maz ps-btn--pagr" data-veiksmas="psPatvirtinkVisas">Viskas teisinga</button></div>';
    return h;
  }
  /* Išvestinės vietos (kortelė, patikros, skaičiavimo rezultatai) - be formos perpiešimo, kad rašant nedingtų fokusas. */
  function atnaujink() {
    if (!S) return;
    $("psKortele").innerHTML = korteleHtml();
    /* 1 žingsnis: tiekėjų grupės pastaba ir Šalių santrauka atnaujinamos rašant - be perpiešimo, kad neprarastų fokuso */
    if (ZING === 1) {
      var np = $("psNarPast"); if (np) np.outerHTML = narPastaba(S.sutartis);
      var ss = doc.querySelector('[data-dalis="salys"] .ps-dalis-s'); if (ss) ss.textContent = saliuSantrauka(S.sutartis);
      var tk = $("psTruk"), th = tk ? trukstaHtml() : ""; if (tk && tk.innerHTML !== th) tk.innerHTML = th;
      var GA = global.GP_GARANTIJA, gr = $("psGarRez");
      if (GA && gr) {
        var GR = GA.patikra(garDuom(), garParinktys()), gh = GA.rezultatuHtml(GR); if (gr.innerHTML !== gh) gr.innerHTML = gh;
        var gs = doc.querySelector('[data-dalis="garantija"] .ps-dalis-s'); if (gs) gs.textContent = GR.zyma;
      }
    }
    if (ZING === 2 && global.GP_PRASYMAS && $("psPrPat")) {
      var PR = global.GP_PRASYMAS, pp = prDuom(), PRR = PR.skaiciuok(pp, S), pv = doc.querySelector("[data-pr-viso]"), ph2 = prVisoHtml(PRR);
      if (pv && pv.innerHTML !== ph2) pv.innerHTML = ph2;
      PRR.eilutes.forEach(function (e) { var el = doc.querySelector('[data-pr-pov="' + e.i + '"]'); if (el) el.textContent = e.poveikis != null ? "Visa kaina padidėtų " + G.proc(e.poveikis) + " %" : ""; });
      var pt = $("psPrPat"), pth = patikruHtml(PR.patikra(pp, S)); if (pt.innerHTML !== pth) pt.innerHTML = pth;
      var ps = doc.querySelector('[data-dalis="prasymas"] .ps-dalis-s'); if (ps) ps.textContent = prSantrauka(pp, PRR);
    }
    /* 3 žingsnis: susitarimo data, registracijos numeris ir sudarymo vieta įrašomi čia pat - peržiūra turi rodyti tai, kas bus Word faile. */
    if (ZING === 3) { var pz = $("psPerziura"), ph = DK.html(G.susitarimas(S)); if (pz && pz.innerHTML !== ph) pz.innerHTML = ph; return; }
    if (ZING !== 2) return;
    S.rengiamas.blokai.forEach(function (b, i) {
      var v = doc.querySelector('[data-patikros="' + i + '"]');
      if (v) v.innerHTML = patikruHtml(G.blokoPatikros(b, S, i));
      if (b.tipas === "salis") { var jv = doc.querySelector('[data-jar="' + i + '"]'), jh = jarRezHtml(b); if (jv && jv.innerHTML !== jh) jv.innerHTML = jh; }
      if (b.tipas === "pap") { var pv = doc.querySelector('[data-pap-viso="' + i + '"]'), pt = papJuosta(b, i); if (pv && pv.innerHTML !== pt) pv.innerHTML = pt; return; }
      if (b.tipas === "ter") { var tv = doc.querySelector('[data-ter-viso="' + i + '"]'), tt = terJuosta(b); if (tv && tv.innerHTML !== tt) tv.innerHTML = tt; return; }
      if (b.tipas !== "ind") return;
      var R = G.skaiciuokInd(b, S), ts = doc.querySelector('[data-tais="' + i + '"]');
      if (ts) ts.textContent = taisyklesSantrauka(b.taisykle);
      var nev = (R.slenkstis && R.slenkstis.pasiektas === false) || (R.laikotarpis && R.laikotarpis.tinka === false);
      var vs = doc.querySelector('[data-ind-viso="' + i + '"]'), vt = nev
        ? '<span class="ps-viso-p">Kainos peržiūros sąlyga neįvykdyta</span><span class="ps-viso-s">Pagal įrašytą peržiūros taisyklę Sutarties kaina neperskaičiuojama' +
          (R.nauja != null && R.sena != null ? " (palyginimui: " + esc(G.eur(R.sena)) + " \u2192 " + esc(G.eur(R.nauja)) + " Eur)" : "") + ". Jei Sutartyje nustatyta kitokia riba ar laikotarpis, pakeiskite peržiūros taisyklę.</span>"
        : R.nauja != null && R.sena != null
        ? '<span class="ps-viso-p">Sutarties kaina be PVM</span><span class="ps-viso-v">' + esc(G.eur(R.sena)) + " \u2192 " + esc(G.eur(R.nauja)) + ' Eur</span><span class="ps-viso-s">' + (R.pokytisEur >= 0 ? "+" : "") + esc(G.eur(R.pokytisEur)) + " Eur" +
          (R.pokytisProc != null ? ", " + esc(G.proc(R.pokytisProc)) + " % pradinės kainos" : "") + (R.pvm ? "; su PVM - " + esc(G.eur(R.pvm.viso)) + " Eur" : "") + "</span>"
        : '<span class="ps-viso-s">Sutarties kaina po perskaičiavimo bus parodyta, kai bus įrašytos indeksų reikšmės ir perskaičiuojamos sumos.</span>';
      if (vs && vs.innerHTML !== vt) vs.innerHTML = vt;
      if (vs) vs.classList.toggle("ps-viso--ne", !!nev);
      var zr = doc.querySelector('[data-zin-rez="' + i + '"]'), zh = zinRezHtml(b, i, R);
      if (zr && zr.__gp !== zh) { zr.innerHTML = zh; zr.__gp = zh; }
      R.eilutes.forEach(function (e) {
        var el = doc.querySelector('[data-ind-rez="' + i + "." + e.i + '"]');
        if (!el) return;
        el.textContent = e.K == null ? "" : "Pokytis " + G.proc(e.pokytis) + " %, " + (b.taisykle.formule === "proc" ? "k = " : "K = ") + G.kTekstas(e.K, b.taisykle) + (e.nauja != null ? "; perskaičiuota suma - " + G.eur(e.nauja) + " Eur (" + (e.skirtumas >= 0 ? "+" : "") + G.eur(e.skirtumas) + ")" : "") + (e.vntNauja != null ? "; vieno mokėjimo įkainis - " + G.eur(e.vnt) + " \u2192 " + G.eur(e.vntNauja) + " Eur" : "");
      });
    });
  }
  /* ---------- kitos Šalies žiniaraštis ---------- */
  var ZIN_PRIIMAMI = ".xlsx,.docx,.pdf,.odt,.zip", XLSX_SRC = "../shared/vendor/xlsx-0.20.3/xlsx.full.min.js";
  function biblioteka(src, yra) {
    if (yra()) return Promise.resolve();
    return new Promise(function (ok, ne) {
      var x = doc.createElement("script"); x.src = src;
      x.onload = function () { ok(); }; x.onerror = function () { ne(new Error("Excel biblioteka nepasiekiama (nėra ryšio?) - pabandykite vėliau.")); };
      doc.head.appendChild(x);
    });
  }
  function zinSk(n) { return n == null ? "" : (n > 0 ? "+" : "") + G.eur(n); }
  function zinEil(r, t) {
    return "<li>" + (r.vieta ? '<span class="ps-zin-vieta">' + esc(r.vieta) + "</span> " : "") + esc(r.pav || "be pavadinimo") + ": " + esc(G.eur(r.H)) + " x " + esc(G.zinKoefTekstas(r.f, t)) +
      " = <b>" + esc(G.eur(r.Jf)) + "</b>, kitos Šalies - " + esc(G.eur(r.J)) + " (" + esc(zinSk(r.sk)) + ")</li>";
  }
  function zinRezHtml(b, i, R) {
    var Z = R.zin, t = b.taisykle;
    if (!Z) return "";
    if (Z.beKoef) return '<p class="ps-zin-p">Žiniaraštis „' + esc(Z.failas || "") + "“ įkeltas (" + Z.eil.length + " eil.), bet neperskaičiuotas: įrašykite arba gaukite indeksų reikšmes.</p>";
    var zj = Z.viso.J != null, kz = t.formule === "proc" ? "k" : "K";
    var h = '<p class="ps-zin-p">' + (Z.ikainiai ? "Įkainių lentelė" : "Žiniaraštis") + " „" + esc(Z.failas || "") + "“" + (Z.ikelta ? (Z.ikainiai ? ", įkelta " : ", įkeltas ") + esc(Z.ikelta) : "") + ": " + Z.eil.length + " " +
      (Z.ikainiai ? forma(Z.eil.length, "įkainis", "įkainiai", "įkainių") : forma(Z.eil.length, "eilutė", "eilutės", "eilučių")) + ".</p>";
    /* įkainiai - ne sumos: jų suma nieko nereiškia, todėl sumų lentelės nėra, o Sutarties kaina - nuo perskaičiuojamos sumos prie indekso (2026-12-01, savininko patikra K1) */
    if (Z.ikainiai) h += '<p class="ps-uz">Įkainiai nėra sumos, todėl Sutarties kaina skaičiuojama nuo perskaičiuojamos sumos, įrašytos prie indekso. Čia tikrinama, ar kiekvienas įkainis perskaičiuotas pagal Sutarties formą (' +
      esc(Z.kat.map(function (a) { return kz + " = " + G.kTekstas(a.K, t); }).join("; ")) + ").</p>";
    else h += '<div class="ps-zin-lent" role="group" tabindex="0" aria-label="Žiniaraštis pagal sąnaudų rūšis"><table><thead><tr><th scope="col">Sąnaudų rūšis</th><th scope="col">Eilučių</th><th scope="col">Iki perskaičiavimo, Eur</th><th scope="col">' + kz + " pagal formą</th>" +
      '<th scope="col">Po perskaičiavimo pagal formą, Eur</th>' + (zj ? '<th scope="col">Kitos Šalies žiniaraštyje, Eur</th><th scope="col">Skirtumas, Eur</th>' : "") + "</tr></thead><tbody>" +
      Z.kat.map(function (a) {
        return '<tr><th scope="row">' + esc(a.pav) + "</th><td>" + a.n + "</td><td>" + esc(G.eur(a.H)) + (a.suSuma && a.suma != null && !a.sutampa ? '<span class="ps-zin-ne">perskaičiuojama suma - ' + esc(G.eur(a.suma)) + "</span>" : "") +
          "</td><td>" + esc(G.kTekstas(a.K, t)) + "</td><td>" + esc(G.eur(a.Jf)) + "</td>" + (zj ? "<td>" + esc(G.eur(a.J)) + "</td><td>" + esc(zinSk(a.sk)) + "</td>" : "") + "</tr>";
      }).join("") + '<tr class="ps-zin-viso"><th scope="row">Iš viso</th><td>' + Z.viso.n + "</td><td>" + esc(G.eur(Z.viso.H)) + "</td><td></td><td>" + esc(G.eur(Z.viso.Jf)) + "</td>" +
      (zj ? "<td>" + esc(G.eur(Z.viso.J)) + "</td><td>" + esc(zinSk(Z.viso.sk)) + "</td>" : "") + "</tr></tbody></table></div>";
    if (!Z.ikainiai && Z.kat.some(function (a) { return a.suSuma && a.suma != null && !a.sutampa; })) h += '<div class="ps-mygt ps-zin-v"><span class="ps-uz">Žiniaraščio sumos iki perskaičiavimo nesutampa su perskaičiuojamomis sumomis.</span>' +
      '<button type="button" class="ps-btn ps-btn--maz" data-veiksmas="psZinSumos" data-b="' + i + '">Naudoti žiniaraščio sumas</button></div>';
    var sk = Z.eil.filter(function (r) { return r.sk != null && Math.abs(r.sk) >= 0.005 && !r.apv; }).sort(function (a, c) { return Math.abs(c.sk) - Math.abs(a.sk); });
    if (sk.length) h += '<p class="ps-zin-h">' + (Z.ikainiai ? "Įkainiai, kuriuos" : "Eilutės, kurias") + " kita Šalis perskaičiavo kitu koeficientu (" + sk.length + "), didžiausi skirtumai pirmi:</p>" +
      '<ul class="ps-zin-sar">' + sk.slice(0, 10).map(function (r) { return zinEil(r, t); }).join("") + "</ul>" +
      (sk.length > 10 ? "<details><summary>Rodyti kitas (" + (sk.length - 10) + ')</summary><ul class="ps-zin-sar">' + sk.slice(10, 500).map(function (r) { return zinEil(r, t); }).join("") + "</ul></details>" : "");
    else if (zj && !Z.nepriskirta) h += '<p class="ps-uz">' + (Z.ikainiai ? "Visi kitos Šalies įkainiai perskaičiuoti pagal Sutarties formą." : "Visos kitos Šalies žiniaraščio eilutės perskaičiuotos pagal Sutarties formos koeficientą.") + "</p>";
    if (Z.apvalinimo) h += '<p class="ps-uz">' + Z.apvalinimo + " " + (Z.ikainiai ? forma(Z.apvalinimo, "įkainis skiriasi", "įkainiai skiriasi", "įkainių skiriasi") + " tik apvalinimu (1 ct) - perskaičiuoti įkainiai suapvalinti iki cento." :
      forma(Z.apvalinimo, "eilutė skiriasi", "eilutės skiriasi", "eilučių skiriasi") + " tik apvalinimu (1 ct) - perskaičiuotame žiniaraštyje sumos suapvalintos iki cento.") + "</p>";
    var np = Z.eil.filter(function (r) { return !r.kat; });
    if (np.length) h += "<details><summary>Sąnaudų rūšiai nepriskirtos eilutės (" + np.length + ')</summary><ul class="ps-zin-sar">' + np.slice(0, 500).map(function (r) {
      return "<li>" + (r.vieta ? '<span class="ps-zin-vieta">' + esc(r.vieta) + "</span> " : "") + esc(r.pav || "be pavadinimo") + ": " + esc(G.eur(r.H)) + (r.k != null ? ", koeficientas " + esc(String(r.k).replace(".", ",")) : "") + (r.J != null ? ", kitos Šalies - " + esc(G.eur(r.J)) : "") + "</li>";
    }).join("") + "</ul></details>";
    return h;
  }
  function zinSkaityk(bi, failai) {
    var b = S && S.rengiamas.blokai[bi], D = global.GP_DOK, P = global.GP_SUSITARIMO_PATIKRA, sel = '[data-zin-busena="' + bi + '"]';
    if (!b || !D || !P || !global.GP_BUSENA || !failai.length) return Promise.resolve(null);
    var sid = S.id, vardai = failai.map(function (f) { return f.name; }).join(", ");
    return global.GP_BUSENA.vykdyk(sel, { tekstas: "Skaitomas žiniaraštis...", kartoti: function () { return zinSkaityk(bi, failai); },
      veiksmas: function (signal, hh) {
        var xl = failai.some(function (f) { return /\.(xlsx|zip)$/i.test(f.name); });
        return (xl ? biblioteka(XLSX_SRC, function () { return !!global.XLSX; }) : Promise.resolve()).then(function () {
          return D.apdorok(failai, function (v) { if (hh && hh.atnaujink) hh.atnaujink("Skaitoma: " + v); }, "lt", {});
        }).then(function (r) {
          var docs = (r && r.docs) || [], Ts = docs.filter(function (d) { return d && d.parseStatus !== "failed"; }).map(P.tekstas);
          var z = G.zinIsTekstu(Ts, b, S, { failas: vardai, ikelta: siandien() });
          if (!z.ok) {
            var sken = docs.some(function (d) { return d && d.ext === "pdf" && (d.warnings || []).some(function (w) { return /skenuot|scanned/i.test(w); }); });
            throw new Error(sken && !Ts.some(function (T) { return T.blokai.length; }) ? "PDF skenuotas arba jo tekstas neįskaitomas - įkelkite žiniaraštį Excel ar Word formatu." : z.klaida);
          }
          return z;
        });
      } }).then(function (rez) {
      if (!rez || !rez.ok || !S || S.id !== sid || S.rengiamas.blokai[bi] !== b) return rez;
      var z = rez.reiksme;
      b.zin = z.zin; b.zinPriedas = false;
      var n = G.zinSumos(b, S, false);
      issaugok(); piesk();
      busena(sel, z.nukirpta ? "nezinoma" : "gerai", "Perskaityta " + z.zin.eilutes.length + " " + forma(z.zin.eilutes.length, "eilutė", "eilutės", "eilučių") + "." +
        (n ? " Neįrašytos perskaičiuojamos sumos užpildytos iš žiniaraščio." : "") + (z.nukirpta ? " Žiniaraštyje daugiau eilučių - įkeltos tik pirmos " + G.RIBOS.zin + "." : ""));
      var m = doc.querySelector('[data-veiksmas="psZinExcel"][data-b="' + bi + '"]'); if (m) m.focus();
      return rez;
    });
  }
  function zinExcel(bi, lyg) {
    var b = S && S.rengiamas.blokai[bi], sel = '[data-zin-busena="' + bi + '"]', ik = !!(b && b.zin && b.zin.ikainiai);
    if (!b || !b.zin) return Promise.resolve(null);
    var d = G.zinExcel(b, S, { palyginimas: !!lyg });
    if (!d) { busena(sel, "klaida", lyg && b.zin.eilutes.every(function (x) { return x.J == null; }) ? "Kitos Šalies perskaičiuotų sumų lentelėje nerasta - palyginti nėra su kuo." : "Žiniaraštis neperskaičiuotas: įrašykite arba gaukite indeksų reikšmes."); return Promise.resolve(null); }
    return biblioteka(XLSX_SRC, function () { return !!global.XLSX; }).then(function () {
      var X = global.XLSX, wb = X.utils.book_new();
      d.lapai.forEach(function (l) {
        var ws = X.utils.aoa_to_sheet(l.aoa), fk = l.dec == null ? "0.0000000000" : l.dec ? "0." + new Array(l.dec + 1).join("0") : "0";
        for (var ri = l.nuo; ri < l.aoa.length; ri++) {
          l.sk.forEach(function (ci) { var c = ws[X.utils.encode_cell({ r: ri, c: ci })]; if (c && c.t === "n") c.z = "#,##0.00"; });
          var kc = ws[X.utils.encode_cell({ r: ri, c: l.kf })]; if (kc && kc.t === "n") kc.z = fk;
        }
        ws["!cols"] = l.plociai.map(function (w) { return { wch: w }; });
        X.utils.book_append_sheet(wb, ws, l.pav.slice(0, 31));
      });
      var pav = lyg ? "Kitos Šalies " + (ik ? "įkainių" : "žiniaraščio") + " palyginimas" : ik ? "Perskaičiuoti įkainiai" : "Perskaičiuotas žiniaraštis";
      wb.Props = { Title: pav, Author: "G-Procure" };
      var dk = lyg ? (ik ? "Ikainiu-palyginimas" : "Ziniarascio-palyginimas") : ik ? "Perskaiciuoti-ikainiai" : "Perskaiciuotas-ziniarastis";
      var buf = X.write(wb, { bookType: "xlsx", type: "array" }), blob = new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      var fv = global.GP_EKSPORTAS ? global.GP_EKSPORTAS.failoVardas({ numeris: S.sutartis.nr, dokumentas: dk, data: siandien(), pletinys: "xlsx" }) : dk + ".xlsx";
      if (global.saveAs) global.saveAs(blob, fv);
      busena(sel, "gerai", "Parengta: " + fv + " (" + d.eiluciu + " " + (ik ? forma(d.eiluciu, "įkainis", "įkainiai", "įkainių") : forma(d.eiluciu, "eilutė", "eilutės", "eilučių")) + ")" + (lyg ? " - vidaus dokumentas derinimui, prie susitarimo nepridedamas." : "."));
      return { blob: blob, vardas: fv, wb: wb };
    }, function (e) { busena(sel, "klaida", (e && e.message) || "Excel failo parengti nepavyko."); return null; });
  }
  function papJuosta(b, i) {
    var R = G.skaiciuokPap(b, S, i), pg = R.pagr, z = R.patikslinta ? "patikslintos" : "pradinės";
    if (b.verte == null || R.bazes == null) return '<span class="ps-viso-s">Įrašius vertę ir pradinę Sutarties kainą, čia bus parodyta, kiek pakeitimas sudaro Sutarties vertės ir kokia riba taikoma.</span>';
    var t = '<span class="ps-viso-p">Šis pakeitimas</span><span class="ps-viso-v">' + esc(G.eur(b.verte)) + " Eur (" + esc(G.proc(R.proc)) + " %)</span>";
    if (pg === "keitimas_mazos_vertes" && R.visoProc != null) t += '<span class="ps-viso-s">Visi pakeitimai pagal ' + esc(G.cit(pg)) + ": " + esc(G.eur(R.viso)) + " Eur, " + esc(G.proc(R.visoProc)) + " % " + z + " vertės" +
      (R.ribos.proc != null ? "; riba - " + R.ribos.proc + " % ir " + esc(G.eur(R.ribos.intl)) + " Eur" : "") + "</span>";
    else if (pg === "keitimas_papildomi" || pg === "keitimas_nenumatytos") t += '<span class="ps-viso-s">Riba atskiram pakeitimui - 50 % ' + z + " Sutarties vertės (" + esc(G.eur(R.bazes * 0.5)) + " Eur)</span>";
    if (R.suPakeitimais != null) t += '<span class="ps-viso-s">Sutarties vertė su pakeitimais (be kainų peržiūros): ' + esc(G.eur(R.suPakeitimais)) + " Eur" + (R.rusiesRiba != null ? "; pirkimo rūšies riba - " + esc(G.eur(R.rusiesRiba)) + " Eur" : "") + "</span>";
    if (b.mokejimas === "etapais" && (b.mokejimai || []).length) { var M = G.mokejimuSuma(b); t += '<span class="ps-viso-s">Mokėjimo etapų dalys: ' + esc(G.proc(M.viso, M.viso % 1 ? 2 : 0)) + " %" + (M.visi && Math.abs(M.viso - 100) > 1e-6 ? " (turi būti 100 %)" : "") + "</span>"; }
    var U = G.skaiciuokUzt(S); if (U && U.b === b && U.suma != null) t += '<span class="ps-viso-s">Užtikrinimo suma - ne mažesnė kaip ' + esc(G.eur(U.suma)) + " Eur</span>";
    return t;
  }
  function terJuosta(b) {
    var T = G.skaiciuokTer(b);
    if (T.dienu == null) return '<span class="ps-viso-s">Įrašius dabartinę ir naują termino pabaigą, čia bus parodyta, kiek terminas pratęsiamas.</span>';
    return '<span class="ps-viso-p">Pratęsiama</span><span class="ps-viso-v">' + T.dienu + " d.</span>" + (T.riba ? '<span class="ps-viso-s">Pagal Sutartį terminą galima pratęsti iki ' + esc(T.riba) + "</span>" : "");
  }
  function perpieskIslaikant(el) {
    var k = el && el.getAttribute && el.getAttribute("data-kelias");
    piesk();
    if (k) { var n = doc.querySelector('[data-kelias="' + k + '"]'); if (n && n.focus) n.focus(); }
  }

  /* ---------- veiksmai ---------- */
  function atverk(id) {
    for (var i = 0; i < B.visos.length; i++) if (B.visos[i].id === id) S = B.visos[i];
    if (!S) return;
    ZING = 1; PASIRASYTA = ""; TVIRTINA = ""; PASIRINKTA = null; ATVERTA = {};
    piesk("#psKortele");
  }
  function busena(vieta, tipas, tekstas) { var v = typeof vieta === "string" ? doc.querySelector(vieta) : vieta; if (v && global.GP_BUSENA) global.GP_BUSENA.rodyk(v, { tipas: tipas, tekstas: tekstas }); }

  function gaukIndeksus(bi, o) {
    var b = S && S.rengiamas.blokai[bi], I = global.GP_OSP_INDEKSAI, sel = '[data-ind-busena="' + bi + '"]';
    if (!b || !I || !global.GP_BUSENA) return Promise.resolve(null);
    if (!b.pradzia || !b.pabaiga || b.pradzia > b.pabaiga) { busena(sel, "klaida", I.klaidosTekstas("laikotarpis")); return Promise.resolve(null); }
    var ids = [];
    b.eilutes.forEach(function (e) { if (e.indeksas && ids.indexOf(e.indeksas) < 0) ids.push(e.indeksas); });
    if (!ids.length) { busena(sel, "tuscia", I.klaidosTekstas("indeksas")); return Promise.resolve(null); }
    /* Eurostat indeksui reikia pasirinktos serijos (šalių grupė ir bazė) */
    var beSer = b.eilutes.filter(function (e) { return G.eurostatInd(e.indeksas) && !e.serija; }).length;
    if (beSer && ids.every(function (id) { return G.eurostatInd(id); })) { busena(sel, "klaida", "Pasirinkite ES suderinto vartotojų kainų indekso seriją (šalių grupę ir bazę) pagal Sutartį."); return Promise.resolve(null); }
    var sid = S.id, pr = b.pradzia, pb = b.pabaiga, esY = ids.some(function (id) { return G.eurostatInd(id); }), ospY = ids.some(function (id) { return !G.eurostatInd(id); });
    return global.GP_BUSENA.vykdyk(sel, { tekstas: "Gaunamos indeksų reikšmės iš " + (ospY && esY ? "Lietuvos duomenų portalo ir Eurostat" : esY ? "Eurostat" : "Lietuvos duomenų portalo") + "...", atsaukiama: true, kartoti: function () { return gaukIndeksus(bi, o); },
      veiksmas: function (signal) {
        return Promise.all(ids.map(function (id) {
          /* metinis vidurkis - tik pasirinktos bazės rinkinys (kai serija viena) */
          var srj = b.eilutes.filter(function (e) { return e.indeksas === id && e.serija; }).map(function (e) { return e.serija; }).filter(function (x, i, q) { return q.indexOf(x) === i; });
          return I.gauk(id, pr, pb, { signal: signal, fetch: o && o.fetch, serija: G.metInd(id) && srj.length === 1 ? srj[0] : "" });
        })).then(function (rs) {
          if (rs.some(function (r) { return r.rusis === "atsaukta"; })) throw Object.assign(new Error("Aborted"), { name: "AbortError" });
          if (rs.every(function (r) { return !r.ok; })) throw new Error(I.klaidosTekstas(rs[0].rusis, "lt", ids[0]));
          return rs;
        });
      } }).then(function (rez) {
      if (!rez || !rez.ok || !S || S.id !== sid || S.rengiamas.blokai[bi] !== b || b.pradzia !== pr || b.pabaiga !== pb) return rez;
      var pagal = {}, truksta = [], nepavyko = 0;
      rez.reiksme.forEach(function (r, i) { pagal[ids[i]] = r; if (!r.ok) nepavyko++; });
      b.eilutes.forEach(function (e) {
        var r = pagal[e.indeksas];
        if (!r || !r.ok) return;
        /* Eurostat: pasirinktos serijos reikšmės (be serijos - neįrašoma) */
        var rv = G.eurostatInd(e.indeksas) ? (e.serija && r.serijos ? r.serijos[e.serija] : null) : r.reiksmes;
        if (!rv && G.metInd(e.indeksas) && e.serija) rv = {};
        if (!rv) return;
        if (rv[pr] != null) { e.pr = rv[pr]; e.prS = "osp"; } else if (truksta.indexOf(pr) < 0) truksta.push(pr);
        if (rv[pb] != null) { e.pb = rv[pb]; e.pbS = "osp"; } else { if (truksta.indexOf(pb) < 0) truksta.push(pb); e.naujausias = Object.keys(rv).sort().pop(); }
      });
      var nauj = b.eilutes.map(function (e) { var x = e.naujausias; delete e.naujausias; return x; }).filter(Boolean)[0];
      b.gauta = siandien();
      issaugok(); piesk();
      var t = truksta.length ? ((G.metinisB(b) ? "Šių metų vidurkis šaltinyje dar nepaskelbtas arba jo nėra: " : "Šių mėnesių reikšmės šaltinyje dar nepaskelbtos arba jų nėra: ") + truksta.map(function (x) { return G.laikZ(b, x); }).join(", ") + "." + (nauj ? " Naujausia paskelbta - " + G.laikZ(b, nauj) + "." : "")).replace(/\.\./g, ".")
        : "Reikšmės gautos " + b.gauta + "." + (nepavyko ? " Dalies indeksų gauti nepavyko - įrašykite juos ranka arba bandykite dar kartą." : "") +
          (beSer ? " ES suderinto vartotojų kainų indekso serija nepasirinkta - jo reikšmės neįrašytos." : "");
      busena(sel, truksta.length || nepavyko || beSer ? "nezinoma" : "gerai", t);
      var m = doc.querySelector('[data-veiksmas="psGaukIndeksus"][data-b="' + bi + '"]'); if (m) m.focus();
      return rez;
    });
  }

  var RASTI_T = { neidiegta: "Viešų sutarčių duomenų paslauga dar neįdiegta - įrašykite sutarties duomenis ranka.", rysys: "G-Procure serveris nepasiekiamas. Bandykite dar kartą arba įrašykite duomenis ranka.",
    saltinis: "Viešų duomenų šaltinis šiuo metu neatsako. Bandykite vėliau arba įrašykite duomenis ranka.", parametrai: "Sutarties numeris neatpažintas - patikrinkite, ar įrašytas visas numeris.",
    uzimta: "Per daug užklausų - palaukite minutę ir bandykite dar kartą.", ruosiama: "Duomenys dar ruošiami - bandykite po kelių sekundžių." };
  function rask(o) {
    var V = global.GP_VIESOS_SUTARTYS, s = S.sutartis, sel = "#psRastiBusena";
    if (!V || !V.sutartis || !global.GP_BUSENA) return Promise.resolve(null);
    if (!s.nr || s.nr.length < 3) { busena(sel, "klaida", "Įrašykite sutarties numerį."); return Promise.resolve(null); }
    var sid = S.id, nr = s.nr;
    return global.GP_BUSENA.vykdyk(sel, { tekstas: "Ieškoma viešuose CVP IS sutarčių duomenyse...", atsaukiama: true, kartoti: function () { return rask(o); },
      veiksmas: function (signal) {
        return V.sutartis(nr, { pirkejas: s.pirkejoKodas, signal: signal, fetch: o && o.fetch }).then(function (r) {
          if (r && r.rusis === "atsaukta") throw Object.assign(new Error("Aborted"), { name: "AbortError" });
          if (!r || (!r.ok && r.rusis !== "nerasta")) throw new Error(RASTI_T[r && r.rusis] || RASTI_T.rysys);
          return r;
        });
      } }).then(function (rez) {
      if (!rez || !rez.ok || !S || S.id !== sid) return rez;
      var r = rez.reiksme;
      if (!r.ok) { busena(sel, "tuscia", "Sutartis Nr. " + nr + " viešuose duomenyse nerasta. Patikrinkite numerį arba įrašykite duomenis ranka (ne visos sutartys viešuose duomenyse turi numerį)."); return rez; }
      var x = G.isViesu(S, r), rv = r.sutartis || {}, ds = P.sar[s.vykdytojas], iki = ds && ds.iki ? " " + G.duomenuIkiTekstas(ds.iki, siandien()) : "";
      /* Įrašytas pakeitimo numeris - sutarties numeris pakeičiamas tikruoju */
      if (rv.nr && rv.nr !== nr && S.sutartis.nr === nr) { S.sutartis.nr = String(rv.nr).slice(0, 60); x.pildyta.unshift("sutarties numeris " + rv.nr + " (įrašytas " + nr + " - pakeitimo numeris)"); }
      G.papildyk(S, rv, x.pildyta);
      S.sutartis.gauta = siandien();
      issaugok(); piesk();
      busena(sel, "gerai", "Rasta: „" + (S.sutartis.viesaPav || nr) + "“. " + (x.pildyta.length ? "Užpildyta: " + x.pildyta.join(", ") + ". " : "Jau įrašyti laukai nepakeisti. ") +
        (x.pakeitimu ? "Į sąrašą įtraukta paskelbtų pakeitimų: " + x.pakeitimu + " - įrašykite, dėl ko jie sudaryti ir kaip keitėsi kaina." : "Naujų paskelbtų pakeitimų nerasta.") + iki +
        (r.keliosSutartys ? " Šis pirkimas turi kelias sutartis - patikrinkite, kurie pakeitimai priklauso šiai." : "") +
        (rv.vykdytojasNepatvirtintas === true ? " Šaltinis šios sutarties pirkimo vykdytojo dar nenurodo - patikrinkite, ar tai tikrai to paties vykdytojo sutartis." : ""));
      var m = doc.querySelector('[data-veiksmas="psRask"]'); if (m) m.focus();
      return rez;
    });
  }

  function word(kuris) {
    var s = S.sutartis, r = S.rengiamas, sel = "#psWordBusena";
    if (G.kliuciu(S)) { busena(sel, "klaida", "Pirmiausia pataisykite patikroje nurodytas vietas."); return Promise.resolve(null); }
    if (global.GP_BIBLIOTEKOS && !global.GP_BIBLIOTEKOS.yra("docx", "Word dokumentų biblioteka")) return Promise.resolve(null);
    var dok = kuris === "skaiciavimas" ? G.skaiciavimoDok(S) : kuris === "pagrindimas" ? G.pagrindimoDok(S, { pasirasyta: PASIRASYTA }) : G.susitarimas(S);
    var nb = G.nutrisBlokas(S);
    var vardas = kuris === "skaiciavimas" ? "Kainos-perskaiciavimo-skaiciavimas" : kuris === "pagrindimas" ? (nb ? "Nutraukimo-pagrindimas" : "Pakeitimo-pagrindimas")
      : nb ? (nb.etapas === "pretenzija" ? "Pretenzija" : "Pranesimas-del-nutraukimo") : "Susitarimas-Nr-" + (r.nr || "");
    if (!dok) return Promise.resolve(null);
    return DK.docx(dok, { pastaba: "Parengta G-Procure įrankiu pagal įvestus duomenis; prieš pasirašant derinama įprasta tvarka." }).then(function (blob) {
      var fv = global.GP_EKSPORTAS ? global.GP_EKSPORTAS.failoVardas({ numeris: s.nr, dokumentas: vardas, data: siandien(), pletinys: "docx" }) : vardas + ".docx";
      if (global.saveAs) global.saveAs(blob, fv);
      busena(sel, "gerai", "Parengta: " + fv);
      return { blob: blob, vardas: fv };
    }, function (e) { busena(sel, "klaida", "Word failo parengti nepavyko: " + ((e && e.message) || "nežinoma klaida")); return null; });
  }

  function eksportas(id) {
    var x = B.visos.filter(function (s) { return s.id === id; })[0];
    if (!x) return;
    var t = JSON.stringify({ formatas: "g-procure/sutarties-pakeitimai", versija: 1, sukurta: new Date().toISOString(), sutartis: x }, null, 2);
    var fv = global.GP_EKSPORTAS ? global.GP_EKSPORTAS.failoVardas({ numeris: x.sutartis.nr, dokumentas: "Sutarties-pakeitimai", data: siandien(), pletinys: "json" }) : "sutarties-pakeitimai.json";
    if (global.saveAs) global.saveAs(new Blob([t], { type: "application/json" }), fv);
  }
  function importuok(tekstas) {
    var o = null;
    try { o = global.GP_SAUGYKLA && global.GP_SAUGYKLA.json ? global.GP_SAUGYKLA.json(tekstas) : JSON.parse(tekstas); } catch (e) { o = null; }
    if (!o || o.formatas !== "g-procure/sutarties-pakeitimai" || o.versija !== 1) return { ok: false, klaida: "Tai ne G-Procure sutarties pakeitimų failas." };
    var x = G.sutartiesForma(o.sutartis);
    if (!x) return { ok: false, klaida: "Failo perskaityti nepavyko: netinkama sandara." };
    if (B.visos.some(function (s) { return s.id === x.id; })) x.id = naujasId();
    B.visos.unshift(x);
    return { ok: rasyk().ok !== false, sutartis: x };
  }
  function pranesk(t, tipas) { if (global.GP_PRANESIMAS) global.GP_PRANESIMAS.rodyk(t, { tipas: tipas || "gerai" }); }

  var VEIKSMAI = {
    psNauja: function () { S = G.naujaSutartis(naujasId()); ZING = 1; TVIRTINA = ""; PASIRINKTA = null; ATVERTA = {}; B.visos.unshift(S); rasyk(); piesk("#" + lid("s.nr")); },
    psAtverk: function (el) { atverk(el.getAttribute("data-id")); },
    psGrizk: function () { issaugokDabar(); S = null; TVIRTINA = ""; PASIRINKTA = null; piesk(); var m = doc.querySelector('[data-veiksmas="psNauja"]'); if (m) m.focus(); },
    /* --- sutarties paieška --- */
    psIeskaRaso: function (el) {
      P.q = el.value; P.rodoma = 12;
      if (P.sar[P.org]) { pieskRez(); return; }
      /* sąrašas dar negautas: gaunamas žmogui įrašius bent du ženklus (siunčiamas tik pirkimo vykdytojo kodas, ne paieškos žodžiai) */
      clearTimeout(P.laikm);
      if (G.paieskosZodziai(P.q).length) P.laikm = setTimeout(function () { if (!S) ieskokDabar(); }, 400);
    },
    psIeskaKlav: function (el, ev) {
      if (ev.key === "Enter") { ev.preventDefault(); clearTimeout(P.laikm); ieskokDabar(); }
      else if (ev.key === "ArrowDown") { var m = doc.querySelector(".ps-rz"); if (m) { ev.preventDefault(); m.focus(); } }
    },
    psIeskok: function () { clearTimeout(P.laikm); ieskokDabar(); },
    psVisos: function () { clearTimeout(P.laikm); var q = $("psQ"); if (q) q.value = ""; ieskokDabar().then(function () { var r = $("psRezSk"); if (r && r.scrollIntoView) r.scrollIntoView({ block: "nearest" }); }); },
    psKur: function (el) { P.kur = el.getAttribute("data-kur"); P.rodoma = 12; doc.querySelectorAll('[data-veiksmas="psKur"]').forEach(function (m) { m.setAttribute("aria-pressed", String(m === el)); }); if (P.sar[P.org]) pieskRez(); },
    psBusena: function (el) { var b = el.getAttribute("data-b"); P.busena = b; P.rodoma = 12; pieskRez(); var m = doc.querySelector('[data-veiksmas="psBusena"][data-b="' + b + '"]'); if (m) m.focus(); },
    psOrg: function (el) {
      P.org = el.value; P.rodoma = 12; P.rasta = [];
      var v = $("psRez"); if (v) v.innerHTML = "";
      if (global.GP_BUSENA && $("psIeskaBusena")) global.GP_BUSENA.slepk("#psIeskaBusena");
      if (P.sar[P.org]) pieskRez(); else if (P.ieskota) gaukSarasa();
    },
    psDaugiau: function () {
      var buvo = P.rodoma; P.rodoma += 20; pieskRez();
      var m = doc.querySelectorAll(".ps-rz")[buvo]; if (m) m.focus();
    },
    psPasirink: function (el) { var r = P.rasta[+el.getAttribute("data-i")]; if (r) pasirink(r.x); },
    psDalis: function (el) { ATVERTA[el.getAttribute("data-dalis")] = !!el.open; },
    psPridekViesa: function (el) {
      var nr = el.getAttribute("data-nr"), d = el.getAttribute("data-d") || "", p = PASIRINKTA && PASIRINKTA.abejotini.filter(function (x) { return x.nr === nr && (x.sudaryta || "") === d; })[0];
      if (!S || !p || !G.pridekViesaPakeitima(S, p)) return;
      issaugok(); piesk(); pranesk("Pakeitimas " + nr + " įtrauktas į ankstesnių pakeitimų sąrašą.");
    },
    psPokytis: function (el) {
      var i = +el.getAttribute("data-i"), v = G.viesiPokyciai(S).filter(function (x) { return x.i === i; })[0];
      if (!S || !v || v.siulomas == null || !S.ankstesni[i]) return;
      S.ankstesni[i].pokytis = v.siulomas; issaugok(); piesk("#" + lid("a." + i + ".pokytis"));
    },
    psForma: function (el) {
      var f = el.getAttribute("data-f");
      if (!S || !Object.prototype.hasOwnProperty.call(G.FORMOS, f)) return;
      S.sutartis.forma = f; issaugok(); piesk("#" + lid("s.forma"));
    },
    psVerte: function (el) {
      var s = S && S.sutartis, t = G.pvmTarifas();
      if (!s || s.viesaVerte == null) return;
      s.pradineVerte = el.getAttribute("data-kaip") === "bepvm" && t != null ? G.r2(s.viesaVerte / (1 + t)) : s.viesaVerte;
      s.verS = ""; issaugok(); piesk("#" + lid("s.pradineVerte"));
    },
    /* Pasiūlyta reikšmė patvirtinta žmogaus (žyma nuimama) */
    psPatvirtink: function (el) {
      var s = S && S.sutartis, k = el.getAttribute("data-k"), L = { pavadinimas: ["pavS", "s.pavadinimasKilm"], kaina: ["verS", "s.pradineVerte"], forma: ["formaS", "s.forma"] }[k];
      if (!s || !L) return;
      s[L[0]] = ""; issaugok(); piesk("#" + lid(L[1])); pranesk("Patvirtinta.");
    },
    psPatvirtinkVisas: function () {
      if (!S) return;
      G.patvirtinkPasiulytas(S); issaugok(); piesk("#psZ1a"); pranesk("Pasiūlytos reikšmės patvirtintos.");
    },
    psTrink: function (el) { TVIRTINA = "trinti:" + el.getAttribute("data-id"); piesk(); var m = doc.querySelector('[data-veiksmas="psTrinkTikrai"]'); if (m) m.focus(); },
    psTrinkTikrai: function (el) { var id = el.getAttribute("data-id"); B.visos = B.visos.filter(function (x) { return x.id !== id; }); TVIRTINA = ""; rasyk(); piesk(); pranesk("Sutartis ištrinta iš šios naršyklės."); var m = doc.querySelector('[data-veiksmas="psNauja"]'); if (m) m.focus(); },
    psAtsaukTvirtinima: function () { TVIRTINA = ""; piesk(); },
    psAtlikta: function (el) {
      var id = el.getAttribute("data-id"), x = B.visos.filter(function (v) { return v.id === id; })[0];
      if (!x || !G.pazymekAtlikta(x, +el.getAttribute("data-a"), +el.getAttribute("data-p"), siandien())) return;
      x.keista = new Date().toISOString(); rasyk(); piesk(); pranesk("Pažymėta, kad atlikta.");
      var m = doc.querySelector('[data-veiksmas="psAtlikta"]') || doc.querySelector('[data-veiksmas="psNauja"]'); if (m) m.focus();
    },
    psEksportas: function (el) { eksportas(el.getAttribute("data-id")); },
    psCvpisImportas: function () { var f = $("psCvpisFailas"); if (f) f.click(); },
    psCvpisFailas: function (el) { return ikelkCvpis(el.files && el.files[0]); },
    psImportas: function () { var f = $("psFailas"); if (f) f.click(); },
    psFailas: function (el) {
      var f = el.files && el.files[0];
      if (!f) return;
      if (f.size > 2000000) { pranesk("Failas per didelis.", "klaida"); el.value = ""; return; }
      f.text().then(function (t) { var r = importuok(t); el.value = ""; if (!r.ok) { pranesk(r.klaida || "Įkelti nepavyko.", "klaida"); return; } piesk(); pranesk("Sutartis įkelta."); });
    },
    psZingsnis: function (el) {
      var n = +el.getAttribute("data-z");
      if (n < 1 || n > 3 || !S) return;
      issaugokDabar(); ZING = n; TVIRTINA = "";
      if (ZING === 2 && !S.rengiamas.nr) S.rengiamas.nr = String(S.ankstesni.length + 1);
      piesk();
      var h = doc.querySelector("#psTurinys h2"); if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
      iZingsnius();
    },
    psAtgalZ: function () { VEIKSMAI.psZingsnis({ getAttribute: function () { return String(ZING - 1); } }); },
    psToliauZ: function () { VEIKSMAI.psZingsnis({ getAttribute: function () { return String(ZING + 1); } }); },
    psLaukas: function (el) {
      var r = isLauko(el);
      nustatyk(el.getAttribute("data-kelias"), r.v);
      if (r.ok) el.removeAttribute("aria-invalid");
      issaugok(); atnaujink();
    },
    psLaukasBaigtas: function (el) {
      var r = isLauko(el), k = el.getAttribute("data-kelias"), nauja = String(r.v == null ? "" : r.v);
      var pakito = !el.hasAttribute("data-buvo") || el.getAttribute("data-buvo") !== nauja;
      if (el.hasAttribute("data-buvo")) el.setAttribute("data-buvo", nauja);
      nustatyk(k, r.v); pasekmes(k, r.v, pakito);
      if (r.ok) el.removeAttribute("aria-invalid"); else el.setAttribute("aria-invalid", "true");
      issaugok();
      if (el.hasAttribute("data-perpiesk")) perpieskIslaikant(el); else atnaujink();
    },
    psPridekAnkstesni: function () {
      if (S.ankstesni.length >= G.RIBOS.ankstesniu) return;
      var auto = S.rengiamas.nr === String(S.ankstesni.length + 1);
      S.ankstesni.push({ nr: String(S.ankstesni.length + 1), data: "", regNr: "", esme: "", pokytis: null, pagrindas: "", indMenuo: "", saltinis: "ranka" });
      /* Rengiamo susitarimo numeris seka sąrašą, kol žmogus jo nepakeitė */
      if (auto) S.rengiamas.nr = String(S.ankstesni.length + 1);
      issaugok(); piesk("#" + lid("a." + (S.ankstesni.length - 1) + ".data"));
    },
    psSalinkAnkstesni: function (el) {
      var auto = S.rengiamas.nr === String(S.ankstesni.length + 1);
      S.ankstesni.splice(+el.getAttribute("data-i"), 1);
      if (auto) S.rengiamas.nr = String(S.ankstesni.length + 1);
      issaugok(); piesk('[data-veiksmas="psPridekAnkstesni"]');
    },
    psTvirtinkTiekeja: function () {
      if (!G.patvirtinkTiekeja(S)) return;
      ATVERTA.salys = true; issaugok(); piesk("#" + lid("s.tiekejoPav"));
    },
    psPridekNari: function () {
      var n = S.sutartis.nariai = S.sutartis.nariai || [];
      if (n.length >= G.RIBOS.nariu) return;
      n.push({ pav: "", kodas: "", adresas: "" });
      issaugok(); piesk("#" + lid("n." + (n.length - 1) + ".pav"));
    },
    psPridekTermina: function (el) {
      var i = +el.getAttribute("data-i"), b = S.rengiamas.blokai[i]; if (!b) return;
      b.terminai = b.terminai || []; if (b.terminai.length >= G.RIBOS.terminu) return;
      b.terminai.push({ pav: "", data: "" }); issaugok(); piesk(); var n = $(lid("b." + i + ".tm." + (b.terminai.length - 1) + ".pav")); if (n) n.focus();
    },
    psSalinkTermina: function (el) { var b = S.rengiamas.blokai[+el.getAttribute("data-i")]; if (!b || !b.terminai) return; b.terminai.splice(+el.getAttribute("data-j"), 1); issaugok(); piesk('[data-veiksmas="psPridekTermina"][data-i="' + el.getAttribute("data-i") + '"]'); },
    psPridekMok: function (el) {
      var i = +el.getAttribute("data-i"), b = S.rengiamas.blokai[i]; if (!b) return;
      b.mokejimai = b.mokejimai || []; if (b.mokejimai.length >= G.RIBOS.mokejimu) return;
      b.mokejimai.push({ proc: null, salyga: "" }); issaugok(); piesk(); var n = $(lid("b." + i + ".mk." + (b.mokejimai.length - 1) + ".proc")); if (n) n.focus();
    },
    psSalinkMok: function (el) { var b = S.rengiamas.blokai[+el.getAttribute("data-i")]; if (!b || !b.mokejimai) return; b.mokejimai.splice(+el.getAttribute("data-j"), 1); issaugok(); piesk('[data-veiksmas="psPridekMok"][data-i="' + el.getAttribute("data-i") + '"]'); },
    psSalinkNari: function (el) { (S.sutartis.nariai || []).splice(+el.getAttribute("data-i"), 1); issaugok(); piesk('[data-veiksmas="psPridekNari"]'); },
    psPridekBloka: function (el) {
      var b = G.naujasBlokas(el.getAttribute("data-tipas"), S);
      if (!b || S.rengiamas.blokai.length >= G.RIBOS.bloku) return;
      if (b.tipas === "ind" && S.rengiamas.blokai.some(function (x) { return x.tipas === "ind"; })) { pranesk("Viename susitarime gali būti tik vienas kainos perskaičiavimas.", "ispejimas"); return; }
      if (b.tipas === "salis" && S.rengiamas.blokai.some(function (x) { return x.tipas === "salis"; })) { pranesk("Viename susitarime gali būti tik vienas tiekėjo pakeitimas.", "ispejimas"); return; }
      if (G.nutrisBlokas(S)) { pranesk("Rengiamas vienašalis Sutarties nutraukimas - kitų pakeitimų kartu pridėti negalima.", "ispejimas"); return; }
      if (b.tipas === "nutr" && S.rengiamas.blokai.length) { pranesk("Vienašalis Sutarties nutraukimas rengiamas atskirai nuo susitarimų - pirmiausia pašalinkite kitus pakeitimus.", "ispejimas"); return; }
      S.rengiamas.blokai.push(b); issaugok(); piesk("#psB" + (S.rengiamas.blokai.length - 1));
    },
    psSalinkBloka: function (el) { S.rengiamas.blokai.splice(+el.getAttribute("data-b"), 1); issaugok(); piesk('[data-veiksmas="psPridekBloka"]'); },
    psPridekEilute: function (el) {
      var b = S.rengiamas.blokai[+el.getAttribute("data-b")];
      if (!b || b.eilutes.length >= G.RIBOS.eiluciu) return;
      b.eilutes.push({ indeksas: "", pav: "", saltinis: "", serija: "", taikoma: "", suSuma: true, slenksciui: false, suma: null, kiekis: null, pr: null, pb: null, prS: "", pbS: "", sumaS: "" });
      issaugok(); piesk("#" + lid("b." + el.getAttribute("data-b") + ".e." + (b.eilutes.length - 1) + ".indeksas"));
    },
    psSalinkEilute: function (el) { var b = S.rengiamas.blokai[+el.getAttribute("data-b")]; if (b) { b.eilutes.splice(+el.getAttribute("data-e"), 1); issaugok(); piesk('[data-veiksmas="psPridekEilute"][data-b="' + el.getAttribute("data-b") + '"]'); } },
    psGaukIndeksus: function (el) { gaukIndeksus(+el.getAttribute("data-b")); },
    psZinIkelti: function (el) { var f = $("psZinF" + el.getAttribute("data-b")); if (f) f.click(); },
    psZinFailas: function (el) { var l = Array.prototype.slice.call(el.files || []); el.value = ""; if (l.length) zinSkaityk(+el.getAttribute("data-b"), l.slice(0, 5)); },
    psZinExcel: function (el) { zinExcel(+el.getAttribute("data-b")); },
    psZinPalyginimas: function (el) { zinExcel(+el.getAttribute("data-b"), true); },
    psZinSumos: function (el) {
      var bi = +el.getAttribute("data-b"), b = S.rengiamas.blokai[bi];
      if (!b || !G.zinSumos(b, S, true)) return;
      issaugok(); piesk();
      busena('[data-zin-busena="' + bi + '"]', "gerai", "Perskaičiuojamos sumos pakeistos žiniaraščio sumomis.");
      var m = doc.querySelector('[data-veiksmas="psZinExcel"][data-b="' + bi + '"]'); if (m) m.focus();
    },
    psZinSalink: function (el) {
      var bi = +el.getAttribute("data-b"), b = S.rengiamas.blokai[bi];
      if (!b) return;
      b.zin = null; b.zinPriedas = false;
      b.eilutes.forEach(function (e) { e.sumaS = ""; });
      issaugok(); piesk('[data-veiksmas="psZinIkelti"][data-b="' + bi + '"]');
      pranesk("Žiniaraštis pašalintas; perskaičiuojamos sumos paliktos.");
    },
    psRask: function () { rask(); },
    psJar: function (el) { jarTikrink(+el.getAttribute("data-b")); },
    psEik: function (el) {
      var l = el.getAttribute("data-laukas"), m = /^b(\d+)\.(.+)$/.exec(l), k = m ? "b." + m[1] + "." + m[2] : /^a(\d+)$/.test(l) ? "a." + l.slice(1) + ".data" : l;
      var z = /^b/.test(k) ? 2 : /^(s|a|g)\./.test(k) ? 1 : /^(r\.nr|pr\.)/.test(k) ? 2 : 3;
      if (z !== ZING) { ZING = z; piesk(); }
      var n = doc.querySelector('[data-kelias="' + k + '"]') || (m ? doc.querySelector('[data-kelias="b.' + m[1] + ".t." + m[2] + '"]') : null) || doc.querySelector('[data-kelias^="' + k + '"]');
      if (n) { var d = n.closest("details"); if (d) { d.open = true; if (d.hasAttribute("data-dalis")) ATVERTA[d.getAttribute("data-dalis")] = true; } n.focus(); if (n.scrollIntoView) n.scrollIntoView({ block: "center" }); }
    },
    psWord: function (el) { word(el.getAttribute("data-dok")); },
    psGarWord: function (el) { garWord(el.getAttribute("data-kuris")); },
    psGarKopijuok: function () {
      var GA = global.GP_GARANTIJA, d = garDuom();
      if (!GA.pradeta(d)) { busena("#psGarBusena", "klaida", "Pirmiausia įrašykite užtikrinimo duomenis."); return; }
      if (global.GP_KOPIJA) global.GP_KOPIJA.kopijuok(GA.laiskoTekstas(d, garParinktys()), { sekme: "Laiško tekstas nukopijuotas" });
    },
    psPrWord: function () { prWord(); },
    psPrKopijuok: function () { var dok = prDokumentas(); if (dok && global.GP_KOPIJA) global.GP_KOPIJA.kopijuok(DK.tekstas(dok), { sekme: "Atsakymo tekstas nukopijuotas" }); },
    psPrEilute: function () {
      var p = S.prasymas = S.prasymas || global.GP_PRASYMAS.naujas();
      if (p.eilutes.length >= global.GP_PRASYMAS.RIBOS.eiluciu) return;
      p.eilutes.push({ kas: "", dalis: null, pabrango: null }); issaugok(); piesk("#" + lid("pr.e." + (p.eilutes.length - 1) + ".kas"));
    },
    psPrSalink: function (el) {
      var p = S.prasymas; if (!p || p.eilutes.length < 2) return;
      p.eilutes.splice(+el.getAttribute("data-i"), 1); issaugok(); piesk('[data-veiksmas="psPrEilute"]');
    },
    psPrGauk: function () { gaukPrIndeksa(); },
    psKopijuok: function () { if (G.kliuciu(S)) { busena("#psWordBusena", "klaida", "Pirmiausia pataisykite patikroje nurodytas vietas."); return; } if (global.GP_KOPIJA) global.GP_KOPIJA.kopijuok(DK.tekstas(G.susitarimas(S)), { sekme: G.nutrisBlokas(S) ? "Tekstas nukopijuotas." : "Susitarimo tekstas nukopijuotas." }); },
    psUzbaik: function () {
      if (G.patikros(S).some(function (p) { return p.lygis === "klaida"; })) return;
      TVIRTINA = "uzbaik"; piesk(); var m = doc.querySelector('[data-veiksmas="psUzbaikTikrai"]'); if (m) m.focus(); },
    psUzbaikTikrai: function () {
      TVIRTINA = "";
      var nb = G.nutrisBlokas(S), pret = nb && nb.etapas === "pretenzija";
      if (G.uzbaik(S, { data: PASIRASYTA || S.rengiamas.data })) {
        S = G.sutartiesForma(S); issaugokDabar();
        if (pret) { ZING = 2; piesk("#psB0"); pranesk("Pretenzijos terminas įsimintas. Jam pasibaigus, jei pažeidimas neištaisytas, užbaikite pranešimą apie nutraukimą."); }
        else { ZING = 1; piesk("#psKortele"); pranesk(nb ? "Sutartis pažymėta nutraukta." : "Susitarimas įrašytas į pakeitimų sąrašą."); }
      }
    }
  };
  if (global.GP_IVYKIAI) global.GP_IVYKIAI.veiksmai(VEIKSMAI);

  /* ---------- informacinė skiltis ---------- */
  var INFO = { lt: { title: "Kas tai ir kaip naudotis",
    purpose: "Sutarties pakeitimo (susitarimo) projektas su skaičiavimu ir pagrindimu: kainos perskaičiavimas pagal indeksą, papildomi ir atsisakomi darbai (paslaugos, prekės) su vertės ribomis, termino pratęsimas, subtiekėjai, tiekėjo pakeitimas, atsakingi asmenys ir kitos sąlygos; taip pat vienašalio Sutarties nutraukimo pretenzija ir pranešimas.",
    stepsTitle: "Kaip naudotis", steps: ["<b>Sutartis.</b> Įrašykite pirkimo objekto pavadinimo žodį, tiekėją ar sutarties numerį ir pasirinkite sutartį iš viešai paskelbtų - numeris, datos, kita Šalis ir paskelbti pakeitimai užpildomi patys. Pavadinimas kilmininku, pradinė kaina be PVM (iš paskelbtos vertės) ir sutarties forma (LITGRID AB sutartims - pagal LITGRID AB formas, UAB „EPSO-G“ prekių ir paslaugų sutartims - VPT tipinės sąlygos) pasiūlomi patys - juos patikrinkite ir patvirtinkite. Nepaskelbtą sutartį galima įrašyti ranka.",
      "<b>Pakeitimai.</b> Pridėkite vieną ar kelis pakeitimus ir pasirinkite pagrindą. Įrankis patikrina įstatymo sąlygas ir ribas (pakeitimų vertę, pirkimo rūšies ribą, termino pratęsimo galimybę, esminio pakeitimo požymius); kainos perskaičiavimui indeksų reikšmes gauna iš Lietuvos duomenų portalo, o įkėlus kitos Šalies žiniaraštį - perskaičiuoja kiekvieną jo eilutę pagal Sutarties formą ir parengia perskaičiuotą žiniaraštį (Excel) susitarimo priedui.",
      "<b>Dokumentai.</b> Peržiūrėkite patikrą ir atsisiųskite susitarimo projektą, skaičiavimą ir pagrindimą derinimui. Pasirašytą susitarimą įrašykite į pakeitimų sąrašą.",
      "<b>Vienašalis nutraukimas.</b> 2 žingsnyje pasirinkite „Vienašalis Sutarties nutraukimas“: pagrindą (esminis pažeidimas, papildomas terminas, Sutartyje ar įstatyme numatytas atvejis), ką rengiate (pretenziją su papildomu terminu ar pranešimą), pažeidimą ir Sutarties nutraukimo punktą (LITGRID AB ir VPT tipinių formų punktai ir įspėjimo terminai pasiūlomi). Įrankis patikrina esminio pažeidimo požymius, ar pateikta pretenzija ir pasibaigęs jos terminas, įspėjimo terminą ir nutraukimo datą, o „Kas toliau“ - CVP IS skelbimo terminus, kai nutraukiama dėl esminio pažeidimo. Išsiuntus pranešimą, Sutartis pažymima nutraukta.",
      "<b>Jau parengtas susitarimas.</b> Pradžios puslapyje „Tikrinti susitarimą“: įkelkite susitarimą (Word ar PDF) ir priedus (aktą, žiniaraštį Excel formatu, tiekėjo raštą) - prieš pasirašant bus patikrintos sumos su PVM, indeksų reikšmės ir jų mėnesiai (paspaudus - ir pagal Lietuvos duomenų portalą, ES suderinto vartotojų kainų indekso - pagal Eurostat), koeficientai pagal indeksų reikšmes ir Sutarties formą, perskaičiuota kaina pagal žiniaraščio eilutes, prekių ir paslaugų sutartyse - vartotojų kainų indekso (ir ES suderinto, Eurostat) pokytis, riba, perskaičiuota kaina ir įkainiai (ir pagal ankstesnių formų formulę Cpn = Sn × (1 + (I − X) / 100)), pakeitimo pagrindas, ankstesni pakeitimai, priedai, neužpildytos vietos ir Word lauko klaidos. Prie kiekvienos pastabos - citata ir vieta faile."],
    noteTitle: "Duomenys ir ribos", note: "Sutartys ir pakeitimų sąrašai saugomi <b>tik šioje naršyklėje</b>. Ieškant sutarties į G-Procure serverį siunčiamas tik pirkimo vykdytojo kodas (gaunamas jo viešai paskelbtų sutarčių sąrašas; paieškos žodžiai lieka naršyklėje), paspaudus „Rasti CVP IS duomenyse“ ar „Palyginti su viešais CVP IS duomenimis“ - tik sutarties numeris ir pirkimo vykdytojo kodas, o gaunant indeksus į Lietuvos duomenų portalą (per G-Procure serverį) - tik duomenų rinkinio kodas ir laikotarpis, į Eurostat duomenų bazę (ES suderintas vartotojų kainų indeksas) - rinkinio kodas, šalių grupės, bazės ir laikotarpis. Tikrinant parengtą susitarimą failai skaitomi šioje naršyklėje ir niekur nesiunčiami ir neišsaugomi (indeksų reikšmėms palyginti - į portalą ir Eurostat tik tie patys užklausos duomenys); įkelto žiniaraščio eilutės (pavadinimai ir sumos) išsaugomos kartu su rengiamu pakeitimu šioje naršyklėje. Dirbtinis intelektas nenaudojamas. Įrankis parodo, kuriuo pagrindu remiamasi ir kokios sąlygos patikrintos, bet tai nėra teisinė išvada: projektas derinamas įprasta organizacijos tvarka. Patikros remiasi Pirkimų įstatymu (perkantiesiems subjektams - LITGRID AB, AB „Amber Grid“, UAB „Energy cells“) arba Viešųjų pirkimų įstatymu (perkančiajai organizacijai - UAB „EPSO-G“), VPT Sutarčių keitimo gairėmis, vienašalio nutraukimo atveju - ir Civiliniu kodeksu, ir teismų praktika - prie kiekvieno pakeitimo nurodyta, kuo. Įstatymas parenkamas pagal pirkimo vykdytoją; jį galima pakeisti 1 žingsnyje." } };
  INFO.en = INFO.lt;

  function pradek() {
    skaityk();
    piesk();
    if (global.GProcureInfoPanel && $("infoPanelMount")) global.GProcureInfoPanel.mount({ target: "#infoPanelMount", moduleId: "pp-sutartys", getLang: function () { return "lt"; }, content: INFO });
    global.addEventListener("pagehide", function () { if (LAIKM) issaugokDabar(); });
  }

  global.GP_PAKEITIMAI_UI = { pradek: pradek, piesk: piesk, busena: function () { return { S: S, zingsnis: ZING, visos: B.visos, nezinoma: B.nezinoma, paieska: P, pasirinkta: PASIRINKTA }; }, atverk: atverk, gaukIndeksus: gaukIndeksus, rask: rask, word: word,
    garWord: garWord, prWord: prWord, gaukPrIndeksa: gaukPrIndeksa,
    jarTikrink: jarTikrink, jarIsvalyk: function () { JAR = {}; },
    gaukSarasa: gaukSarasa, ieskokDabar: ieskokDabar, pasirink: pasirink, naudokFetch: function (f) { P.fetch = f; P.sar = {}; P.rasta = []; P.kraunama = ""; },
    importuok: importuok, issaugokDabar: issaugokDabar, zinSkaityk: zinSkaityk, zinExcel: zinExcel, naudokSaugykla: function (s) { B.saugykla = s; skaityk(); S = null; piesk(); }, veiksmai: VEIKSMAI, isLauko: isLauko };
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", pradek); else pradek();
})(typeof window !== "undefined" ? window : this);
