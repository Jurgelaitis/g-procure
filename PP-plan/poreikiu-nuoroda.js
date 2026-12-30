/* ============================================================================
 * G-Procure  PP-plan/poreikiu-nuoroda.js   (window.GP_POREIKIU_NUORODA)
 *
 * Poreikių forma naršyklėje, be „Excel“ (2026-12-30, naudotojo sprendimas). Grynos funkcijos, bendros plano skirtukui „Derinimas“
 * (plano-derinimas.js) ir padalinio puslapiui poreikiai.html (poreikiu-forma.js):
 *   formos nuoroda   poreikiai.html#f=<kodas>  - padalinio pirkimai iš plano; siunčia plano rengėjas
 *   atsakymo nuoroda <planas>.html#a=<kodas>   - tik tai, ką padalinys pakeitė, pridėjo ar pažymėjo nebereikalinga
 * Duomenys - adreso dalyje po „#“, kurios naršyklė serveriui nesiunčia. Per ilga nuoroda pašto programose nutrūksta, todėl tada
 * siunčiamas failas su tais pačiais duomenimis. Gauti duomenys NEPATIKIMI: formosForma() ir atsakymoForma() palieka tik žinomus laukus.
 * Pakeistos eilutės siunčiami tik pakeisti laukai - tuo metu plane padaryti kiti pakeitimai neperrašomi. DI nenaudojama.
 * ========================================================================== */
(function (global) {
  "use strict";
  var N = global.GP_NUORODOS_KODAS;
  var LAUKAI = ["objektas", "rusis", "verte", "ketvirtis", "reikiaIki", "bvpz", "trukme", "iniciatorius", "pastabos"];
  var PAV = { objektas: "Ką reikia nupirkti", rusis: "Rūšis", verte: "Vertė be PVM", ketvirtis: "Kada pradėti pirkimą", reikiaIki: "Reikalinga iki", bvpz: "BVPŽ kodas", trukme: "Sutarties trukmė (mėn.)", iniciatorius: "Kas atsakys į klausimus", pastabos: "Pastabos" };
  var ILGIS = { objektas: 300, rusis: 12, ketvirtis: 40, bvpz: 20, iniciatorius: 120, pastabos: 600, nr: 40 };
  var RIBA = 300, NUORODOS_RIBA = 1800, MAILTO_RIBA = 1900;   // Windows pašto programos ilgesnę nei ~2000 ženklų nuorodą nutraukia
  var RUSYS = ["Prekės", "Paslaugos", "Darbai"], ID_RE = /^[\w-]{1,60}$/, DATA_RE = /^\d{4}-\d{2}-\d{2}$/;

  function eil(v, max) { return (typeof v === "string" ? v : typeof v === "number" && isFinite(v) ? String(v) : "").replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max); }
  function sk(v, max) { return typeof v === "number" && isFinite(v) && v > 0 && v <= max ? v : null; }
  function id(v) { return typeof v === "string" && ID_RE.test(v) ? v : ""; }
  function sar(v) { return Array.isArray(v) ? v.slice(0, RIBA) : []; }
  function ob(v) { return v && typeof v === "object" && !Array.isArray(v) ? v : {}; }
  function pastas(v) { v = eil(v, 160); return /^[^\s@<>"',;:()\[\]\\?&]+@[^\s@<>"',;:()\[\]\\?&]+\.[^\s@<>"',;:()\[\]\\?&]{2,}$/.test(v) ? v : ""; }
  function lauk(k, v) {
    if (k === "verte") return sk(typeof v === "number" ? Math.round(v * 100) / 100 : null, 1e12);
    if (k === "trukme") { v = sk(typeof v === "string" && /^\d+$/.test(v) ? +v : v, 1200); return v && Math.floor(v) === v ? v : null; }
    if (k === "rusis") return RUSYS.indexOf(v) >= 0 ? v : null;
    if (k === "reikiaIki") return typeof v === "string" && DATA_RE.test(v) && !isNaN(Date.parse(v)) ? v : null;
    return eil(v, ILGIS[k]) || null;
  }
  function laukai(x) { var o = {}; x = ob(x); LAUKAI.forEach(function (k) { var v = lauk(k, x[k]); if (v !== null) o[k] = v; }); return o; }
  function metai(v) { return typeof v === "number" && v >= 2000 && v <= 2100 && Math.floor(v) === v ? v : null; }

  /* o: { id, org, padalinys, metai, iki, pastas, pavyzdys, irasai: [plano pirkimai] } -> trumpas objektas kodui.
     Pirkimas - masyvas [plano id, Nr., 0 | 1 | „pastaba“ (grąžinta tikslinti), laukai...], kad nuoroda būtų trumpesnė. */
  function formosObj(o) {
    return { t: "pf", v: 1, id: o.id, o: o.org || "", p: o.padalinys || "", m: o.metai, i: o.iki || "", k: pastas(o.pastas), d: o.pavyzdys ? 1 : 0,
      e: o.irasai.map(function (p) {
        var l = laukai(p), a = [p.id, eil(p.nr, ILGIS.nr), p.derinimas === "grazintas" ? eil(p.derPastaba, 300) || 1 : 0].concat(LAUKAI.map(function (k) { return l[k] == null ? 0 : l[k]; }));
        while (a[a.length - 1] === 0) a.pop();
        return a;
      }) };
  }
  function pradzia(x, tipas) {
    if (!x || typeof x !== "object" || Array.isArray(x) || (x.t !== "pf" && x.t !== "pa")) return { klaida: "tai ne G-Procure poreikių forma ar jos atsakymas" };
    if (x.t !== tipas) return { klaida: tipas === "pf" ? "tai atsakymas, o ne forma - jį atveria plano rengėjas" : "tai padalinio formos nuoroda, o ne atsakymas" };
    if (x.v !== 1) return { klaida: "duomenys parengti naujesne G-Procure versija - perkraukite puslapį" };
    if (!metai(x.m)) return { klaida: "nenurodyti plano metai" };
    return { id: id(x.id), org: eil(x.o, 200), padalinys: eil(x.p, 200), metai: x.m, pavyzdys: x.d === 1 };
  }
  function formosForma(x) {
    var f = pradzia(x, "pf"); if (f.klaida) return f;
    f.iki = lauk("reikiaIki", x.i) || ""; f.pastas = pastas(x.k);
    f.irasai = sar(x.e).filter(function (a) { return Array.isArray(a) && id(a[0]); }).map(function (a) {
      var o = {}; LAUKAI.forEach(function (l, i) { if (a[i + 3] !== 0) o[l] = a[i + 3]; });
      return { pid: a[0], nr: eil(a[1], ILGIS.nr), grazinta: a[2] === 1 || typeof a[2] === "string", pastaba: a[2] === 1 ? "" : typeof a[2] === "string" ? eil(a[2], 300) : "", laukai: laukai(o) };
    });
    return f;
  }

  /* f - formosForma(); r: { eil: [{ pid, nr, buvo, laukai, nebereikia }], uzpilde, komentaras, laikas } */
  function atsakymoObj(f, r) {
    var k = [], j = [], x = [], n = 0;
    r.eil.forEach(function (e) {
      if (!e.pid) return void j.push(laukai(e.laukai));
      if (e.nebereikia) return void x.push([e.pid, e.nr, e.buvo.objektas || ""]);
      var s = {}; pakeisti(e).forEach(function (l) { s[l] = e.laukai[l]; });
      if (Object.keys(s).length) k.push([e.pid, e.nr, e.buvo.objektas || "", s]); else n++;
    });
    return { t: "pa", v: 1, id: f.id, o: f.org, p: f.padalinys, m: f.metai, d: f.pavyzdys ? 1 : 0, l: r.laikas, u: r.uzpilde || "", c: r.komentaras || "", n: n, k: k, j: j, x: x };
  }
  /* Išvalytas laukas - ne pakeitimas: plano reikšmė lieka (kaip „Excel“ formoje) */
  function pakeisti(e) { return LAUKAI.filter(function (l) { return e.laukai[l] != null && e.laukai[l] !== e.buvo[l]; }); }
  function atsakymoForma(x) {
    var f = pradzia(x, "pa"); if (f.klaida) return f;
    var senas = function (a) { return { pid: a[0], nr: eil(a[1], ILGIS.nr), objektas: eil(a[2], ILGIS.objektas) }; }, tinka = function (a) { return Array.isArray(a) && id(a[0]); };
    f.laikas = typeof x.l === "string" && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(x.l) ? x.l : ""; f.uzpilde = eil(x.u, 120); f.komentaras = eil(x.c, 1000);
    f.nepakeista = sk(x.n, RIBA) || 0;
    f.pakeisti = sar(x.k).filter(tinka).map(function (a) { return Object.assign(senas(a), { laukai: laukai(a[3]) }); });
    f.nauji = sar(x.j).map(laukai).filter(function (l) { return l.objektas; });
    f.nebereikia = sar(x.x).filter(tinka).map(senas);
    return f;
  }

  /* Nuoroda, visas laiškas arba failo tekstas -> gauti objektai [{ obj } | { klaida }]; pažeistas kodas nenutylimas */
  async function isskaityk(tekstas) {
    var t = N.nuorodosTekstas(String(tekstas || "").replace(/^\uFEFF/, "")), out = [], jau = {}, m, re = /#([fa])=(?=g[01]\.)/g;
    if (/^\s*\{/.test(t)) {
      if (t.length > N.JSON_MAX) return [{ klaida: "failas per didelis" }];
      try { return [{ obj: N.saugusJson(t) }]; } catch (e) { return [{ klaida: "failas sugadintas" }]; }
    }
    t = t.replace(/%23/gi, "#").replace(/%3D/gi, "=");
    while ((m = re.exec(t)) && out.length < 40) {
      var s = m.index + m[0].length, k = N.kandidatai(t.slice(s, s + N.KODAS_MAX + 2000)); if (!k.length || jau[k[0]]) continue;
      jau[k[0]] = 1;
      try { out.push({ obj: (await N.atkoduok({ kodas: k[0], kiti: k.slice(1) })).obj }); }
      catch (e) { out.push({ klaida: e.kodas === "narsykle" ? "ši naršyklė per sena - atnaujinkite ją arba atverkite nuorodą kitoje" : "nuoroda nepilna - nukopijuokite ją visą iš laiško" }); }
    }
    return out;
  }
  function adresas(puslapis) { var u = new URL(puslapis, global.location.href); u.search = ""; u.hash = ""; return u.href; }
  async function nuoroda(puslapis, raide, obj) { return adresas(puslapis) + "#" + raide + "=" + await N.koduok(obj); }
  function telpa(n) { return n.length <= NUORODOS_RIBA; }
  function mailto(kam, l) {
    var a = "mailto:" + encodeURIComponent(kam || "").replace(/%40/g, "@") + "?subject=" + encodeURIComponent(l.tema), v = a + "&body=" + encodeURIComponent(l.tekstas);
    return v.length <= MAILTO_RIBA ? { href: v, visas: true } : { href: a, visas: false };
  }
  function naujasId() { var b = new Uint8Array(9); global.crypto.getRandomValues(b); return "pf-" + Array.prototype.map.call(b, function (x) { return (x % 36).toString(36); }).join(""); }

  global.GP_POREIKIU_NUORODA = { LAUKAI: LAUKAI, PAV: PAV, RUSYS: RUSYS, ILGIS: ILGIS, RIBA: RIBA, PLANAS: "EPSO-G_pirkimu_planavimas_MVP.html", FORMA: "poreikiai.html", formosObj: formosObj, formosForma: formosForma, atsakymoObj: atsakymoObj,
    atsakymoForma: atsakymoForma, pakeisti: pakeisti, laukai: laukai, isskaityk: isskaityk, adresas: adresas, nuoroda: nuoroda, telpa: telpa, mailto: mailto, pastas: pastas, naujasId: naujasId };
})(typeof window !== "undefined" ? window : this);
