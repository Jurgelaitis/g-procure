/* ============================================================================
 * G-Procure  PP-report/apklausa.js   (window.GP_APKLAUSA)
 * ----------------------------------------------------------------------------
 * Elektroninė apklausa (2026-11-26): mažos vertės pirkimo iki 15 000 Eur be PVM neskelbiama apklausa raštu, kai kvietimas ir
 * pasiūlymas keliauja el. paštu (LITGRID Mažos vertės pirkimų tvarkos aprašo 27.2.1 p. - „CVP IS priemonėmis, elektroniniu paštu“),
 * o įrankis juos tik paruošia ir perskaito. Serverio nėra: kvietimas - nuorodos dalyje po „#“ (į serverį nesiunčiama), pasiūlymas -
 * kodas tiekėjo laiške. Šis failas - grynos funkcijos, bendros iniciatoriaus (PP-report.html) ir tiekėjo (pasiulymas.html) puslapiams:
 *
 *   id(), zetonas()                         - atsitiktiniai identifikatoriai
 *   koduok(obj) / iskoduok(kodas)           - JSON <-> kodas („g1.“ - suspaustas, „g0.“ - nesuspaustas; base64url)
 *   sarvas(kodas, rusis) / isSarvo(tekstas) - kodas laiško tekste tarp žymių ir jo ištraukimas iš įklijuoto laiško, nuorodos ar failo
 *   kvietimoForma(x) / pasiulymoForma(x)    - NEPATIKIMŲ duomenų (nuoroda, laiškas, failas) patikra: tik žinomi laukai, tipai ir ribos
 *   bendra(k), antspaudas(obj), trumpas(h)  - kvietimo dalis, bendra visiems tiekėjams, ir SHA-256 antspaudas
 *   sumos(k, p, tarifas)                    - pasiūlymo eilučių sumos ir bendra kaina
 *   vertink({...})                          - pasiūlymų palyginimas, eilė ir požymiai (taisyklės, ne DI; sprendimą priima žmogus)
 *   zurnaloIrasas(), tikrinkZurnala()       - įvykių žurnalas su grandine (kiekvienas įrašas apima ankstesnio antspaudą)
 *   vilniausIUtc(), rodykLaika(), liko()    - laikas (terminas saugomas UTC, rodomas Lietuvos laiku)
 *   laiskas(), atsakymas()                  - kvietimo ir pasiūlymo laiškų tekstai (LT / EN)
 *   apklausosForma(x), byla(a), isBylos(t)  - apklausos įrašas saugykloje ir apklausos bylos faile (nepatikimi duomenys: tik žinomi laukai)
 *   patikra(a)                              - vientisumo patikra: kvietimo ir pasiūlymų antspaudai, žurnalo grandinė
 *
 * Nieko nesaugo ir nesiunčia. Testai - PP-report/testai.html.
 * ========================================================================== */
;(function (global) {
  "use strict";

  var TRUMPOS_ID_RE = /^[0-9A-HJKMNP-TV-Z]{10}$/, TRYNIMO_RE = /^[A-Za-z0-9_-]{22}$/;   // kaip serveris/nuorodos-logika.js
  var RIBOS = { pozicijos: 40, tiekejai: 12, tekstas: 3000, trumpas: 300, pavadinimas: 200, kodas: 80000, json: 200000, suma: 1e9 };
  var ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";   // be O, I, 0, 1 - kad kodą būtų galima perskaityti ir padiktuoti
  var ID_RE = /^GP-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/, ZETONO_RE = /^[A-HJ-NP-Z2-9]{16}$/, HEX64 = /^[0-9a-f]{64}$/;
  var PATVIRTINIMAI = ["atitinka", "kaina", "igaliotas"];
  /* Nacionalinio saugumo patvirtinimas (2026-11-27, naudotojo sprendimas): kai numatoma vertė viršija 5 000 Eur be PVM, tiekėjas pasiūlymo
     formoje patvirtina atitiktį Aprašo 27.2.3 ir 31.4 p. nurodytiems reikalavimams - atskiros deklaracijos pildyti nereikia. */
  var NACSAUG = "nacsaugumas";
  function reikiaPatvirtinti(k) { return k && k.nacsaugumas ? PATVIRTINIMAI.concat([NACSAUG]) : PATVIRTINIMAI.slice(); }
  var NMK_DALIS = 0.30;   // neįprastai maža kaina: 30 ir daugiau proc. mažesnė už vidurkį (shared/teises-nuorodos.js „nmk_riba“ - tekstas iš e-tar)
  var ZYME = { pasiulymas: "G-PROCURE OFFER", kvietimas: "G-PROCURE INVITATION" };

  /* ---------- atsitiktiniai identifikatoriai ---------- */
  function atsitiktinis(n) {
    var b = new Uint8Array(n), s = "";
    global.crypto.getRandomValues(b);
    for (var i = 0; i < n; i++) s += ABC[b[i] % ABC.length];
    return s;
  }
  function id() { return "GP-" + atsitiktinis(4) + "-" + atsitiktinis(4); }
  function zetonas() { return atsitiktinis(16); }

  /* ---------- baitai, base64url, suspaudimas ---------- */
  function b64(baitai) {
    var s = "";
    for (var i = 0; i < baitai.length; i += 0x8000) s += String.fromCharCode.apply(null, baitai.subarray(i, i + 0x8000));
    return global.btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function isB64(t) {
    if (!/^[A-Za-z0-9_-]*$/.test(t)) throw klaida("kodas");
    var s;
    try { s = global.atob(t.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((t.length + 3) % 4)); } catch (e) { throw klaida("kodas"); }
    var b = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    return b;
  }
  function klaida(kodas) { var e = new Error(kodas); e.kodas = kodas; return e; }
  function srautu(baitai, srautas, riba) {
    var r = new global.Blob([baitai]).stream().pipeThrough(srautas).getReader(), dalys = [], viso = 0;
    function kita() {
      return r.read().then(function (x) {
        if (x.done) { var out = new Uint8Array(viso), p = 0; dalys.forEach(function (d) { out.set(d, p); p += d.length; }); return out; }
        viso += x.value.length;
        if (riba && viso > riba) { try { r.cancel(); } catch (e) {} throw klaida("per-didelis"); }
        dalys.push(x.value); return kita();
      });
    }
    return kita();
  }
  function saugusJson(t) {
    return JSON.parse(t, function (k, v) { return k === "__proto__" || k === "constructor" || k === "prototype" ? undefined : v; });
  }
  /* koduok(obj, { suspausti: false }) - nesuspaustas „g0.“ kodas: jį perskaito ir naršyklės be DecompressionStream (iOS iki 16.4);
     naudojamas trumpoms nuorodoms, kurių kodo ilgis adrese nesvarbus (2026-11-27, tiekėjo patikra V4). */
  function koduok(obj, o) {
    var baitai = new global.TextEncoder().encode(JSON.stringify(obj));
    if (o && o.suspausti === false) return Promise.resolve("g0." + b64(baitai));
    if (typeof global.CompressionStream !== "function") return Promise.resolve("g0." + b64(baitai));
    return srautu(baitai, new global.CompressionStream("deflate-raw")).then(function (z) { return "g1." + b64(z); },
      function () { return "g0." + b64(baitai); });
  }
  function iskoduok(kodas) {
    return Promise.resolve().then(function () {
      kodas = String(kodas || "").trim();
      if (kodas.length > RIBOS.kodas) throw klaida("per-didelis");
      var m = /^g([01])\.([A-Za-z0-9_-]+)$/.exec(kodas);
      if (!m) throw klaida("kodas");
      var baitai = isB64(m[2]);
      if (m[1] === "0") { if (baitai.length > RIBOS.json) throw klaida("per-didelis"); return baitai; }
      if (typeof global.DecompressionStream !== "function") throw klaida("narsykle");
      return srautu(baitai, new global.DecompressionStream("deflate-raw"), RIBOS.json).catch(function (e) { throw e && e.kodas ? e : klaida("kodas"); });
    }).then(function (baitai) {
      try { return saugusJson(new global.TextDecoder("utf-8", { fatal: true }).decode(baitai)); } catch (e) { throw klaida("kodas"); }
    });
  }

  /* ---------- kodas laiško tekste ---------- */
  function sarvas(kodas, rusis) {
    var z = ZYME[rusis || "pasiulymas"], eil = [];
    for (var i = 0; i < kodas.length; i += 64) eil.push(kodas.slice(i, i + 64));
    return "-----BEGIN " + z + "-----\n" + eil.join("\n") + "\n-----END " + z + "-----";
  }
  /* Įklijuotas laiškas, nuoroda („...#p=kodas“, „...#k=kodas“), grynas kodas arba pasiūlymo failo tekstas -> { rusis, kodas, kiti } sąrašas.
     Laiškų realybė: pašto programos ilgas eilutes laužo ir cituoja („> “), „--“ kartais pakeičia brūkšniu, nuorodų tikrinimo paslaugos
     „#k=“ užkoduoja („%23k%3D“). Todėl žymės atpažįstamos ir su brūkšnių variantais, o nuorodos kodui grąžinami keli KANDIDATAI
     (kodas - iki pirmo tarpo; kiti - prijungus tolesnes eilutes ar žodžius): tinkamą parenka atkoduok() - netinkamas neišsiskleidžia. */
  var BR = "[-\\u2010-\\u2015]";
  function kandidatai(likutis) {
    var out = [], kodas = "", zodziai = likutis.split(/[\s ]+/);
    for (var i = 0; i < zodziai.length && out.length < 80; i++) {
      var z = zodziai[i].replace(/^>+/, "");
      if (!z) continue;                                           // citavimo ženklas „>“ eilutės pradžioje
      if (!(kodas ? /^[A-Za-z0-9_-]+$/ : /^g[01]\.[A-Za-z0-9_-]+$/).test(z)) {
        if (!kodas) { var pr = /^g[01]\.[A-Za-z0-9_-]+/.exec(z); if (pr) out.push(pr[0]); }   // „...kodas).“ - skyryba po nuorodos
        break;
      }
      kodas += z; out.push(kodas);
    }
    return out;
  }
  /* Pašto filtrų perrašytos nuorodos (2026-11-27, tiekėjo patikra M3) atstatomos: Proofpoint v2 (urldefense.proofpoint.com/v2/url?u=https-3A__...:
     „_“ - „/“, „-XX“ - simbolis) ir v3 (urldefense.com/v3/__URL__;<base64>!!...: kiekviena „*“ URL - kitas simbolis iš base64 sąrašo). Kiti tekstai nekeičiami. */
  function nuorodosTekstas(t) {
    t = String(t || "");
    t = t.replace(/https?:\/\/urldefense\.proofpoint\.com\/v2\/url\?u=([^&\s]+)\S*/gi, function (x, u) {
      return u.replace(/_/g, "/").replace(/-([0-9A-Fa-f]{2})/g, function (y, h) { return String.fromCharCode(parseInt(h, 16)); });
    });
    t = t.replace(/https?:\/\/urldefense\.com\/v3\/__(\S+?)__;([A-Za-z0-9+\/=]*)\S*/gi, function (x, u, b) {
      var z = ""; try { z = typeof atob === "function" ? atob(b + "===".slice((b.length + 3) % 4)) : ""; } catch (e) { z = ""; }
      var i = 0;
      return u.replace(/\*/g, function () { var c = z.charAt(i++); return c || "#"; });
    });
    return t;
  }
  function isSarvo(tekstas) {
    tekstas = nuorodosTekstas(tekstas);
    var rasta = [], m, re = new RegExp(BR + "+\\s*BEGIN (G" + BR + "PROCURE (?:OFFER|INVITATION))\\s*" + BR + "+([\\s\\S]*?)" + BR + "+\\s*END G" + BR + "PROCURE (?:OFFER|INVITATION)\\s*" + BR + "+", "gi");
    while ((m = re.exec(tekstas))) rasta.push({ rusis: /INVITATION/i.test(m[1]) ? "kvietimas" : "pasiulymas", kodas: m[2].replace(/[^A-Za-z0-9_.-]/g, "") });
    if (rasta.length) return rasta;
    var t = tekstas.replace(/%23/gi, "#").replace(/%3D/gi, "="), re2 = /#([kp])=(?=g[01]\.)/g;
    while ((m = re2.exec(t))) {
      var k = kandidatai(t.slice(m.index + m[0].length, m.index + m[0].length + RIBOS.kodas + 2000));
      if (k.length) { var r = { rusis: m[1] === "k" ? "kvietimas" : "pasiulymas", kodas: k[0] }; if (k.length > 1) r.kiti = k.slice(1); rasta.push(r); }
    }
    if (rasta.length) return rasta;
    var g = /^\s*(g[01]\.[A-Za-z0-9_\s-]+?)\s*$/.exec(tekstas);
    if (g) rasta.push({ rusis: null, kodas: g[1].replace(/\s+/g, "") });
    return rasta;
  }
  /* isSarvo() radinio atkodavimas: bandomas kodas ir, jei jis neišsiskleidžia, kiti kandidatai (perlaužta nuoroda). Grąžina { kodas, obj }. */
  function atkoduok(x) {
    var visi = [x.kodas].concat(x.kiti || []), pirma = null;
    function bandyk(i) {
      return iskoduok(visi[i]).then(function (obj) { return { kodas: visi[i], obj: obj }; }, function (e) {
        if (!pirma) pirma = e;
        if (i + 1 < visi.length) return bandyk(i + 1);
        throw pirma;
      });
    }
    return bandyk(0);
  }

  /* ---------- nepatikimų duomenų patikra ---------- */
  function tekstas(v, max) {
    return typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").replace(/\r\n?/g, "\n").trim().slice(0, max) : "";
  }
  function eilute(v, max) { return tekstas(v, max).replace(/\s*\n\s*/g, " "); }
  function skaicius(v, min, max) { return typeof v === "number" && isFinite(v) && v >= min && v <= max ? v : null; }
  /* El. pašto adresas: be „?“, „=“, „#“, „%“ ir „/“, domene - ir be „'“, „&“ - kitaip į mailto nuorodą patektų tema ar kiti parametrai (2026-11-27,
     tiekėjo patikra V3); vardo dalyje „'“ ir „&“ leidžiami (o'brien@..., r&d@...; trečia patikra M8) - mailto nuorodose adresas koduojamas */
  function pastas(v) { v = eilute(v, 120); return /^[^\s@<>"(),;:\\?=#%\/]+@[^\s@<>"'(),;:\\?&=#%\/]+\.[^\s@<>"'(),;:\\.?&=#%\/]{2,}$/.test(v) ? v : ""; }
  function laikas(v) {
    if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?Z$/.test(v)) return "";
    var d = new Date(v);
    return isNaN(d) ? "" : d.toISOString().replace(/\.\d{3}Z$/, "Z");
  }
  function diena(v) {
    var m = typeof v === "string" && /^(\d{4})-(\d{2})-(\d{2})$/.exec(v), d = m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null;
    return d && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? v : "";
  }
  function objektas(x) { return x && typeof x === "object" && !Array.isArray(x) ? x : {}; }

  /* Kvietimas (iš nuorodos ar iniciatoriaus formos). Grąžina { ok, kvietimas } arba { ok: false, klaida }. */
  function kvietimoForma(x) {
    x = objektas(x);
    if (x.v !== 1) return { ok: false, klaida: x.v > 1 ? "versija" : "forma" };
    var pk = objektas(x.pirkejas), kt = objektas(x.kontaktas), tk = objektas(x.tiekejas);
    var k = {
      v: 1, id: ID_RE.test(x.id) ? x.id : "",
      pirkejas: { pav: eilute(pk.pav, RIBOS.pavadinimas), kodas: eilute(pk.kodas, 20) },
      pavadinimas: eilute(x.pavadinimas, RIBOS.pavadinimas), aprasymas: tekstas(x.aprasymas, RIBOS.tekstas),
      pozicijos: (Array.isArray(x.pozicijos) ? x.pozicijos : []).slice(0, RIBOS.pozicijos).map(function (p) {
        p = objektas(p);
        var poz = { pav: eilute(p.pav, RIBOS.trumpas), mat: eilute(p.mat, 20), kiekis: skaicius(p.kiekis, 0, 1e9), pastaba: eilute(p.pastaba, RIBOS.trumpas) };
        var en = eilute(p.pavEn, RIBOS.trumpas); if (en) poz.pavEn = en;     // pavadinimas anglų kalba EN kvietimams (neprivaloma)
        return poz;
      }),
      terminas: laikas(x.terminas),
      pristatymoVieta: eilute(x.pristatymoVieta, RIBOS.trumpas), pristatymoTerminas: eilute(x.pristatymoTerminas, RIBOS.trumpas),
      apmokejimas: eilute(x.apmokejimas, RIBOS.trumpas),
      kontaktas: { vardas: eilute(kt.vardas, 120), pastas: pastas(kt.pastas), tel: eilute(kt.tel, 40) }
    };
    var dok = tekstas(x.dokumentai, 1000);
    if (dok) k.dokumentai = dok;          // dokumentai, kuriuos tiekėjas prideda prie laiško (neprivaloma)
    if (x.nacsaugumas === true) k.nacsaugumas = true;   // tik kai taikoma - anksčiau paskelbtų kvietimų antspaudas nesikeičia
    /* Neprivalomi laukai (2026-11-27, naudotojo sprendimai T4, T5): įrašomi tik kai yra - anksčiau paskelbtų kvietimų antspaudas nesikeičia */
    var pavEn = eilute(x.pavadinimasEn, RIBOS.pavadinimas); if (pavEn) k.pavadinimasEn = pavEn;
    if (typeof x.galiojaMin === "number" && Math.floor(x.galiojaMin) === x.galiojaMin && x.galiojaMin >= 1 && x.galiojaMin <= 365) k.galiojaMin = x.galiojaMin;
    if (x.tiekejas !== undefined || x.t !== undefined) {
      k.tiekejas = { pav: eilute(tk.pav, RIBOS.pavadinimas), pastas: pastas(tk.pastas) };
      k.t = ZETONO_RE.test(x.t) ? x.t : "";
      k.kalba = x.kalba === "en" ? "en" : "lt";
      if (!k.t) return { ok: false, klaida: "forma" };
    }
    if (!k.id || !k.pirkejas.pav || !k.pavadinimas || !k.terminas || !k.kontaktas.pastas || !k.pozicijos.length) return { ok: false, klaida: "forma" };
    if (k.pozicijos.some(function (p) { return !p.pav || !(p.kiekis > 0); })) return { ok: false, klaida: "forma" };
    return { ok: true, kvietimas: k };
  }
  /* Kvietimo dalis, bendra visiems tiekėjams (be gavėjo, žetono ir kalbos) - pagal ją skaičiuojamas kvietimo antspaudas. */
  function bendra(k) {
    var b = {}; Object.keys(k).forEach(function (r) { if (r !== "tiekejas" && r !== "t" && r !== "kalba") b[r] = k[r]; });
    return b;
  }
  function pasiulymoForma(x) {
    x = objektas(x);
    if (x.v !== 1 || x.tipas !== "pasiulymas") return { ok: false, klaida: x.v > 1 ? "versija" : "forma" };
    var tk = objektas(x.tiekejas), matyta = {};
    var p = {
      v: 1, tipas: "pasiulymas", apklausa: ID_RE.test(x.apklausa) ? x.apklausa : "", kvietimas: HEX64.test(x.kvietimas) ? x.kvietimas : "",
      t: ZETONO_RE.test(x.t) ? x.t : "",
      tiekejas: { pav: eilute(tk.pav, RIBOS.pavadinimas), kodas: eilute(tk.kodas, 20), pvmKodas: eilute(tk.pvmKodas, 20), adresas: eilute(tk.adresas, RIBOS.trumpas),
        asmuo: eilute(tk.asmuo, 120), pastas: pastas(tk.pastas), tel: eilute(tk.tel, 40) },
      pvm: x.pvm === true,
      eilutes: (Array.isArray(x.eilutes) ? x.eilutes : []).slice(0, RIBOS.pozicijos).map(function (e) {
        e = objektas(e);
        return { i: typeof e.i === "number" && Math.floor(e.i) === e.i && e.i >= 0 && e.i < RIBOS.pozicijos ? e.i : -1,
          ikainis: e.ikainis === null ? null : skaicius(e.ikainis, 0, RIBOS.suma), pastaba: eilute(e.pastaba, RIBOS.trumpas) };
      }).filter(function (e) { if (e.i < 0 || matyta[e.i]) return false; matyta[e.i] = true; return true; }),
      pristatymas: eilute(x.pristatymas, RIBOS.trumpas),
      galioja: typeof x.galioja === "number" && Math.floor(x.galioja) === x.galioja && x.galioja >= 1 && x.galioja <= 365 ? x.galioja : null,
      pastabos: tekstas(x.pastabos, 2000),
      patvirtinta: (Array.isArray(x.patvirtinta) ? x.patvirtinta : []).filter(function (a, i, s) { return (PATVIRTINIMAI.indexOf(a) >= 0 || a === NACSAUG) && s.indexOf(a) === i; }),
      pateikta: laikas(x.pateikta), kalba: x.kalba === "en" ? "en" : "lt"
    };
    if (tk.fizinis === true) p.tiekejas.fizinis = true;   // fizinis asmuo (individuali veikla) - tik kai pažymėta, kitų pasiūlymų antspaudas nesikeičia
    /* Kitas PVM tarifas procentais (T1) - tik kai PVM pridedamas ir tiekėjas jį įrašė; anksčiau parengtų pasiūlymų antspaudas nesikeičia */
    if (p.pvm && typeof x.pvmTarifas === "number" && x.pvmTarifas > 0 && x.pvmTarifas < 100 && Math.abs(Math.round(x.pvmTarifas * 100) - x.pvmTarifas * 100) < 1e-6) p.pvmTarifas = Math.round(x.pvmTarifas * 100) / 100;
    if (!p.apklausa || !p.kvietimas || !p.t || !p.tiekejas.pav || !p.pateikta) return { ok: false, klaida: "forma" };
    return { ok: true, pasiulymas: p };
  }

  /* ---------- antspaudas ---------- */
  function kanonas(v) {
    if (Array.isArray(v)) return "[" + v.map(kanonas).join(",") + "]";
    if (v && typeof v === "object") return "{" + Object.keys(v).sort().map(function (k) { return JSON.stringify(k) + ":" + kanonas(v[k]); }).join(",") + "}";
    return JSON.stringify(v === undefined ? null : v);
  }
  function sha(tekstas) {
    return global.crypto.subtle.digest("SHA-256", new global.TextEncoder().encode(tekstas)).then(function (b) {
      return Array.prototype.map.call(new Uint8Array(b), function (x) { return (x < 16 ? "0" : "") + x.toString(16); }).join("");
    });
  }
  function antspaudas(obj) { return sha(kanonas(obj)); }
  function trumpas(h) { return String(h || "").slice(0, 16).toUpperCase().replace(/(.{4})(?=.)/g, "$1-"); }

  /* ---------- sumos ir vertinimas ---------- */
  /* Pusė cento - aukštyn: dvejetainė paklaida (262510,49999...) pašalinama prieš apvalinant (2026-12-02: 12 500,50 Eur PVM buvo centu mažesnis) */
  function apvalink(x) { return Math.round(Number((x * 100).toPrecision(13))) / 100; }
  function sumos(k, p, tarifas) {
    var pagal = {}, truksta = 0, viso = 0;
    (p.eilutes || []).forEach(function (e) { pagal[e.i] = e; });
    var eil = k.pozicijos.map(function (poz, i) {
      var e = pagal[i], ik = e && typeof e.ikainis === "number" ? e.ikainis : null, suma = ik === null ? null : apvalink(poz.kiekis * ik);
      if (suma === null) truksta++; else viso += suma;
      return { i: i, ikainis: ik, suma: suma, pastaba: e && e.pastaba ? String(e.pastaba) : "" };
    });
    viso = apvalink(viso);
    /* Tiekėjo nurodytas kitas (lengvatinis) PVM tarifas - pirmesnis už standartinį (2026-11-27, naudotojo sprendimas T1) */
    if (p.pvm && typeof p.pvmTarifas === "number") tarifas = p.pvmTarifas / 100;
    var pvmSuma = p.pvm && typeof tarifas === "number" ? apvalink(viso * tarifas) : 0;
    return { eilutes: eil, truksta: truksta, viso: viso, pvmSuma: pvmSuma, suPvm: p.pvm && typeof tarifas !== "number" ? null : apvalink(viso + pvmSuma), tarifas: p.pvm && typeof tarifas === "number" ? tarifas : null };
  }
  /* Ar pasiūlymą pateikė kitas tiekėjas nei kviestas (persiųsta nuoroda): palyginami pavadinimai be teisinės formos, kabučių ir tarpų. */
  function pavKamienas(v) {
    return String(v || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/(^|[^a-z0-9])(uab|ab|mb|ii|vsi|ou|as|sia|uab|ltd|llc|gmbh|oy|sp\.? ?z\.? ?o\.? ?o\.?|s\.?a\.?)(?=[^a-z0-9]|$)/g, " ").replace(/[^a-z0-9]+/g, "");
  }
  function kitasPavadinimas(kviestas, pateike) {
    var a = pavKamienas(kviestas), b = pavKamienas(pateike);
    return !!(a && b && a.indexOf(b) < 0 && b.indexOf(a) < 0);
  }
  /* Pasiūlymų palyginimas. o: { kvietimas, tiekejai: [{ t, pav }], pasiulymai: [{ t, duomenys, gauta }], lesos, tarifas, neatitinka: { t: priežastis } }.
     Į eilę patenka tik laiku gauti pasiūlymai su visų pozicijų įkainiais, kurių žmogus nepažymėjo neatitinkančiais poreikio; eilė - pagal kainą
     be PVM, vienodos kainos - anksčiau gautas pirmesnis. Požymiai (viršija lėšas, neįprastai maža kaina) pasiūlymo nepašalina - juos įvertina
     ir sprendimą priima žmogus. Vidurkis neįprastai mažai kainai - iš eilėje esančių, skirtų lėšų neviršijančių pasiūlymų (registro „nmk_riba“). */
  /* Ar pasiūlymas gautas laiku (naudotojo sprendimas 2026-12-02): iki termino, pačios termino akimirkos neįskaitant - terminas 14:00, tai 13:59:59
     laiku, o 14:00:00 jau pavėluota (Aprašo 31.2 p. terminas; iki tol termino minutė buvo įskaitoma). */
  /* Kainų sklaida (2026-12-04, naudotojo „pradėkime“, VP PRO konferencijos siūlymas): tik skaičiai, be ribos „kas per daug“ - ribą vertinant
     sklaidą minėjo vienas pranešėjas, teisės aktuose jos nėra. Skaičiuojama iš eilėje esančių pasiūlymų (gauti laiku, visos kainos, nepažymėti
     neatitinkančiais; lėšas viršijantys - taip pat), kai jų bent du. Vidurinė kaina - mediana (lyginiam skaičiui - dviejų vidurinių vidurkis), ne
     vidurkis: vienas labai didelis ar labai mažas pasiūlymas jos nepatraukia. Neįprastai mažos kainos patikra lieka atskira (vidurkis, „nmk_riba“).
     Kiekvienam pasiūlymui - kiek procentų jo kaina skiriasi nuo vidurinės (viena dešimtoji; minusas - mažesnė). */
  function procentas(x) { var p = Math.round(Number((Math.abs(x) * 1000).toPrecision(13))) / 10; return x < 0 ? -p : p; }
  function kainuSklaida(tinkami) {
    if (tinkami.length < 2) return null;
    var k = tinkami.map(function (e) { return e.viso; }).sort(function (a, b) { return a - b; }), n = k.length;
    var vid = n % 2 ? k[(n - 1) / 2] : apvalink((k[n / 2 - 1] + k[n / 2]) / 2), maz = k[0], did = k[n - 1];
    tinkami.forEach(function (e) { e.nuoVidurines = vid > 0 ? procentas((e.viso - vid) / vid) : null; });
    return { n: n, maziausia: maz, didziausia: did, vidurine: vid, skirtumas: apvalink(did - maz), skirtumasProc: maz > 0 ? procentas((did - maz) / maz) : null };
  }
  /* Neįprastai mažos kainos (registras „nmk_riba“): vidurkis - iš skirtų lėšų neviršijančių kainų, kai jų bent dvi; maža - 30 ir daugiau procentų
     mažesnė. Vienoje vietoje apklausai ir pažymos patikrai. toPrecision: lygiai 30 % mažesnė kaina nepražiopsoma dėl dvejetainės paklaidos
     (2026-12-21). Rezultatas: { vidurkis, mazos: [vietos kainų sąraše] }. */
  function mazosKainos(kainos, lesos) {
    var r = { vidurkis: null, mazos: [] }, lyg = kainos.filter(function (x) { return lesos === null || x <= lesos; });
    if (lyg.length < 2) return r;
    r.vidurkis = apvalink(lyg.reduce(function (s, x) { return s + x; }, 0) / lyg.length);
    kainos.forEach(function (x, i) { if (r.vidurkis > 0 && Number(((r.vidurkis - x) / r.vidurkis).toPrecision(12)) >= NMK_DALIS) r.mazos.push(i); });
    return r;
  }
  function laiku(gauta, terminas) { return new Date(gauta).getTime() < new Date(terminas).getTime(); }
  function vertink(o) {
    var k = o.kvietimas, pagalT = {}, lesos = typeof o.lesos === "number" && o.lesos > 0 ? o.lesos : null;
    var neat = o.neatitinka || {};
    (o.pasiulymai || []).forEach(function (x) { pagalT[x.t] = x; });
    var eil = (o.tiekejai || []).map(function (tk) {
      var x = pagalT[tk.t];
      if (!x || !x.duomenys) return { t: tk.t, tiekejas: tk.pav, busena: "negautas", pastabos: [] };
      var s = sumos(k, x.duomenys, o.tarifas), veluoja = !laiku(x.gauta, k.terminas);
      var busena = veluoja ? "pavėluotas" : s.truksta ? "nepilnas" : Object.prototype.hasOwnProperty.call(neat, tk.t) ? "neatitinka" : "tinkamas";
      return { t: tk.t, tiekejas: x.duomenys.tiekejas.pav || tk.pav, gauta: x.gauta, sumos: s, viso: s.viso, suPvm: s.suPvm, pvm: x.duomenys.pvm,
        busena: busena, truksta: s.truksta, priezastis: busena === "neatitinka" ? String(neat[tk.t] || "") : "",
        nepatvirtinta: reikiaPatvirtinti(k).filter(function (a) { return x.duomenys.patvirtinta.indexOf(a) < 0; }),
        kitasTiekejas: kitasPavadinimas(tk.pav, x.duomenys.tiekejas.pav) ? tk.pav : "", parengta: x.duomenys.pateikta || "",
        trumpasGaliojimas: !!(k.galiojaMin && typeof x.duomenys.galioja === "number" && x.duomenys.galioja < k.galiojaMin), pakeista: x.pakeista || 0 };
    });
    var tinkami = eil.filter(function (e) { return e.busena === "tinkamas"; }).sort(function (a, b) {
      return a.viso - b.viso || new Date(a.gauta) - new Date(b.gauta) || (a.t < b.t ? -1 : 1);
    });
    tinkami.forEach(function (e, i) { e.vieta = i + 1; });
    /* Vienodos kainos (Aprašo 30.17 p.): pirmesnis - pasiūlymas, pateiktas anksčiausiai, t. y. anksčiau gautas. Grupės pažymimos, kad
       iniciatorius patikrintų gavimo laikus pagal savo el. paštą. */
    var lygios = [];
    tinkami.forEach(function (e, i) { if (i && tinkami[i - 1].viso === e.viso) { var g = lygios[lygios.length - 1]; if (g && g.indexOf(tinkami[i - 1].t) >= 0) g.push(e.t); else lygios.push([tinkami[i - 1].t, e.t]); } });
    var virsLesu = [], nmk = [], lyginami = tinkami.filter(function (e) { return lesos === null || e.viso <= lesos; }), mz = mazosKainos(tinkami.map(function (e) { return e.viso; }), lesos), vidurkis = mz.vidurkis;
    if (lesos !== null) tinkami.forEach(function (e) { if (e.viso > lesos) { e.virsLesu = true; virsLesu.push(e.t); } });
    mz.mazos.forEach(function (i) { tinkami[i].nmk = true; nmk.push(tinkami[i].t); });
    var sklaida = kainuSklaida(tinkami);
    var palyginami = eil.filter(function (e) { return e.sumos && e.busena !== "pavėluotas"; });
    var matrica = k.pozicijos.map(function (poz, i) {
      var maz = null;
      palyginami.forEach(function (e) { var ik = e.sumos.eilutes[i].ikainis; if (e.busena === "tinkamas" && ik !== null && (maz === null || ik < maz)) maz = ik; });
      return { i: i, maziausias: maz };
    });
    return { eilutes: eil, eile: tinkami.map(function (e) { return e.t; }), siulomas: tinkami.length ? tinkami[0].t : null,
      virsLesu: virsLesu, nmk: nmk, vidurkis: vidurkis, matrica: matrica, lesos: lesos, lygios: lygios, sklaida: sklaida,
      nmkNetikrinta: tinkami.length >= 2 && lyginami.length < 2,
      gauta: eil.filter(function (e) { return e.busena !== "negautas"; }).length, kviesta: eil.length };
  }

  /* ---------- apklausos įrašas (saugykla ir apklausos bylos failas - NEPATIKIMI duomenys) ---------- */
  /* Po sprendimo (2026-12-02, naudotojo sprendimas): ivertinta -> rengiama (pažyma pildoma) -> teikiama (laukia patvirtinimo) -> patvirtinta
     (tiekėjai dar neinformuoti) -> uzbaigta. Iki 5 000 Eur pažyma nepildoma: ivertinta -> uzbaigta, kai tiekėjai informuoti. */
  var BUSENOS = ["juodrastis", "paskelbta", "atverta", "ivertinta", "rengiama", "teikiama", "patvirtinta", "uzbaigta", "nutraukta"];
  var REZULTATAI = ["laimetojas", "atmesta", "negauta", "nutraukta"];
  var LESU_ATS = ["padidintos", "nedidinamos"];   // atsakymas, kai kaina viršija numatomą vertę (naudotojo sprendimas 2026-12-02)
  function suma(v) { return skaicius(v, 0, RIBOS.suma); }
  /* Grąžina sutvarkytą apklausos įrašą arba null. Juodraščio kvietimas gali būti nepilnas (laukai tikrinami skelbiant). */
  function apklausosForma(x) {
    x = objektas(x);
    if (!ID_RE.test(x.id)) return null;
    var busena = BUSENOS.indexOf(x.busena) >= 0 ? x.busena : "juodrastis", kv = objektas(x.kvietimas), pk = objektas(kv.pirkejas), kt = objektas(kv.kontaktas);
    var vd = objektas(x.vidaus), sp = objektas(x.sprendimas), tokenai = {};
    var a = {
      id: x.id, busena: busena, sukurta: laikas(x.sukurta), keista: laikas(x.keista),
      kvietimas: {
        v: 1, id: x.id, pirkejas: { pav: eilute(pk.pav, RIBOS.pavadinimas), kodas: eilute(pk.kodas, 20) },
        pavadinimas: eilute(kv.pavadinimas, RIBOS.pavadinimas), aprasymas: tekstas(kv.aprasymas, RIBOS.tekstas),
        pozicijos: (Array.isArray(kv.pozicijos) ? kv.pozicijos : []).slice(0, RIBOS.pozicijos).map(function (p) {
          p = objektas(p);
          var poz = { pav: eilute(p.pav, RIBOS.trumpas), mat: eilute(p.mat, 20), kiekis: skaicius(p.kiekis, 0, 1e9), pastaba: eilute(p.pastaba, RIBOS.trumpas) };
          var en = eilute(p.pavEn, RIBOS.trumpas); if (en) poz.pavEn = en;
          return poz;
        }),
        terminas: laikas(kv.terminas), pristatymoVieta: eilute(kv.pristatymoVieta, RIBOS.trumpas), pristatymoTerminas: eilute(kv.pristatymoTerminas, RIBOS.trumpas),
        apmokejimas: eilute(kv.apmokejimas, RIBOS.trumpas), kontaktas: { vardas: eilute(kt.vardas, 120), pastas: pastas(kt.pastas), tel: eilute(kt.tel, 40) }
      },
      antspaudas: HEX64.test(x.antspaudas) ? x.antspaudas : "",
      vidaus: { verte: suma(vd.verte), lesos: suma(vd.lesos), bvpz: eilute(vd.bvpz, 40), padalinys: eilute(vd.padalinys, 120), pareigos: eilute(vd.pareigos, 120),
        mazaiTiekeju: tekstas(vd.mazaiTiekeju, 1000), prieiga: vd.prieiga === "taip" || vd.prieiga === "ne" ? vd.prieiga : "" },
      tiekejai: (Array.isArray(x.tiekejai) ? x.tiekejai : []).slice(0, RIBOS.tiekejai).map(function (t) {
        t = objektas(t);
        var tr = objektas(t.trumpa), x = { t: ZETONO_RE.test(t.t) ? t.t : "", pav: eilute(t.pav, RIBOS.pavadinimas), pastas: pastas(t.pastas), kalba: t.kalba === "en" ? "en" : "lt", issiusta: laikas(t.issiusta) };
        // trumpa nuoroda (2026-11-27): ID ir trynimo raktas iš G-Procure serverio (serveris/nuorodos-logika.js)
        if (TRUMPOS_ID_RE.test(tr.id) && TRYNIMO_RE.test(tr.trynimas) && laikas(tr.galioja)) x.trumpa = { id: tr.id, trynimas: tr.trynimas, galioja: laikas(tr.galioja) };
        return x;
      }).filter(function (t) { if (!t.t || tokenai[t.t]) return false; tokenai[t.t] = true; return true; }),
      pasiulymai: [], atverta: laikas(x.atverta), atvertaAnksciau: x.atvertaAnksciau === true,
      sprendimas: null, pazyma: laikas(x.pazyma), importuota: eilute(x.importuota, 200),
      zurnalas: (Array.isArray(x.zurnalas) ? x.zurnalas : []).slice(-500).map(function (e) {
        e = objektas(e);
        var z = { laikas: laikas(e.laikas), ivykis: eilute(e.ivykis, 60), detales: eilute(e.detales, 500), h: /^[0-9a-f]{24}$/.test(e.h) ? e.h : "" }, r = refForma(e.ref);
        if (r) z.ref = r;
        return z;
      }).filter(function (e) { return e.laikas && e.ivykis; })
    };
    // Žaliojo pirkimo sprendimas (2026-12-21): tik kai yra - ankstesnių apklausų įrašai nesikeičia; tiekėjams nesiunčiamas (kvietime jo nėra)
    var zal = global.GP_KORTELE && global.GP_KORTELE.zaliojoForma ? global.GP_KORTELE.zaliojoForma(vd.zaliasis) : null;
    if (zal) a.vidaus.zaliasis = zal;
    var matyta = {};
    (Array.isArray(x.pasiulymai) ? x.pasiulymai : []).slice(0, RIBOS.tiekejai * 2).forEach(function (p) {
      p = objektas(p);
      if (!tokenai[p.t] || matyta[p.t] || typeof p.kodas !== "string" || p.kodas.length > RIBOS.kodas || !/^g[01]\.[A-Za-z0-9_-]+$/.test(p.kodas)) return;
      var d = null;
      if (a.atverta && p.duomenys) { var f = pasiulymoForma(p.duomenys); if (f.ok && f.pasiulymas.t === p.t) d = f.pasiulymas; }
      matyta[p.t] = true;
      a.pasiulymai.push({ t: p.t, kodas: p.kodas, h: HEX64.test(p.h) ? p.h : "", gauta: laikas(p.gauta), gautaKaip: p.gautaKaip === "nurodyta" ? "nurodyta" : "ikelta",
        pateikta: laikas(p.pateikta), tiekejas: eilute(p.tiekejas, RIBOS.pavadinimas), pakeista: typeof p.pakeista === "number" && p.pakeista > 0 && p.pakeista < 100 ? Math.floor(p.pakeista) : 0, duomenys: d });
    });
    a.pasiulymai = a.pasiulymai.filter(function (p) { return p.gauta; });
    if (REZULTATAI.indexOf(sp.rezultatas) >= 0) {
      var neat = {}, o2 = objektas(sp.neatitinka), ati = {}, o3 = objektas(sp.atitinka);
      Object.keys(o2).forEach(function (t) { if (tokenai[t]) neat[t] = eilute(o2[t], 500); });
      Object.keys(o3).forEach(function (t) { if (tokenai[t] && o3[t] === true) ati[t] = true; });
      a.sprendimas = { rezultatas: sp.rezultatas, laimetojas: tokenai[sp.laimetojas] ? sp.laimetojas : "", neatitinka: neat, atitinka: ati,
        pastaba: tekstas(sp.pastaba, 1000), patvirtinta: laikas(sp.patvirtinta) };
      if (LESU_ATS.indexOf(sp.lesos) >= 0) a.sprendimas.lesos = sp.lesos;
    } else if (sp && (sp.neatitinka || sp.atitinka)) {
      var n2 = {}, a2 = {}, q2 = objektas(sp.neatitinka), q3 = objektas(sp.atitinka);
      Object.keys(q2).forEach(function (t) { if (tokenai[t]) n2[t] = eilute(q2[t], 500); });
      Object.keys(q3).forEach(function (t) { if (tokenai[t] && q3[t] === true) a2[t] = true; });
      a.sprendimas = { rezultatas: "", laimetojas: "", neatitinka: n2, atitinka: a2, pastaba: tekstas(sp.pastaba, 1000), patvirtinta: "" };
      if (LESU_ATS.indexOf(sp.lesos) >= 0) a.sprendimas.lesos = sp.lesos;
    }
    var kdok = tekstas(kv.dokumentai, 1000); if (kdok) a.kvietimas.dokumentai = kdok;
    if (kv.nacsaugumas === true) a.kvietimas.nacsaugumas = true;
    var kpEn = eilute(kv.pavadinimasEn, RIBOS.pavadinimas); if (kpEn) a.kvietimas.pavadinimasEn = kpEn;
    if (typeof kv.galiojaMin === "number" && Math.floor(kv.galiojaMin) === kv.galiojaMin && kv.galiojaMin >= 1 && kv.galiojaMin <= 365) a.kvietimas.galiojaMin = kv.galiojaMin;
    /* Po sprendimo: pažymos patvirtinimo data, kaip bus sudaroma sutartis, ir pažymėti išsiųsti pranešimai apie rezultatus */
    var pzD = diena(x.pazymosData); if (pzD) a.pazymosData = pzD;
    var st = objektas(x.sutartis), stIki = diena(st.iki);
    if (st.forma === "rastu" || st.forma === "zodziu") { a.sutartis = { forma: st.forma }; if (stIki && st.forma === "rastu") a.sutartis.iki = stIki; }
    var prn = objektas(x.pranesimai), pz2 = {};
    Object.keys(prn).forEach(function (t) { if (tokenai[t] && laikas(prn[t])) pz2[t] = laikas(prn[t]); });
    if (Object.keys(pz2).length) a.pranesimai = pz2;
    if (busena !== "juodrastis" && (!a.antspaudas || !kvietimoForma(a.kvietimas).ok)) return null;
    if (!a.sukurta) a.sukurta = a.keista || "";
    return a;
  }
  /* Apklausos byla (failas): { formatas, versija, apklausa }. */
  var BYLOS_FORMATAS = "g-procure/apklausos-byla";
  function byla(a, dabarIso) { return { formatas: BYLOS_FORMATAS, versija: 1, sudaryta: dabarIso || new Date().toISOString().replace(/\.\d{3}Z$/, "Z"), apklausa: a }; }
  function isBylos(tekstoJson) {
    if (typeof tekstoJson !== "string" || tekstoJson.length > 2000000) return { ok: false, klaida: "per-didelis" };
    var x;
    try { x = saugusJson(tekstoJson.replace(/^\uFEFF/, "")); } catch (e) { return { ok: false, klaida: "json" }; }
    x = objektas(x);
    if (x.formatas !== BYLOS_FORMATAS) return { ok: false, klaida: "formatas" };
    if (x.versija !== 1) return { ok: false, klaida: x.versija > 1 ? "versija" : "formatas" };
    var a = apklausosForma(x.apklausa);
    return a ? { ok: true, apklausa: a } : { ok: false, klaida: "forma" };
  }
  /* Vientisumo patikra: kvietimo antspaudas, pasiūlymų antspaudai (iš kodų) ir žurnalo grandinė. */
  function patikra(a) {
    var rez = { kvietimas: null, pasiulymai: [], zurnalas: null };
    var p = a.antspaudas ? antspaudas(bendra(a.kvietimas)).then(function (h) { rez.kvietimas = h === a.antspaudas; }) : Promise.resolve();
    (a.pasiulymai || []).forEach(function (x) {
      p = p.then(function () {
        return iskoduok(x.kodas).then(function (obj) {
          var f = pasiulymoForma(obj);
          if (!f.ok) { rez.pasiulymai.push({ t: x.t, ok: false }); return; }
          return antspaudas(f.pasiulymas).then(function (h) {
            rez.pasiulymai.push({ t: x.t, ok: h === x.h && f.pasiulymas.t === x.t && f.pasiulymas.apklausa === a.id && f.pasiulymas.kvietimas === a.antspaudas &&
              (!x.duomenys || kanonas(x.duomenys) === kanonas(f.pasiulymas)) });
          });
        }, function () { rez.pasiulymai.push({ t: x.t, ok: false }); });
      });
    });
    return p.then(function () { return tikrinkZurnala(a.zurnalas); }).then(function (z) {
      rez.zurnalas = z.ok; rez.zurnaloVieta = z.ok ? null : z.vieta;
      var dz = duomenysPrieZurnalo(a); rez.duomenys = dz.problemos; rez.duomenysTikrinti = dz.tikrinta;
      var g = (a.zurnalas || [])[(a.zurnalas || []).length - 1]; rez.galas = g ? { laikas: g.laikas, ivykis: g.ivykis, h: g.h } : null;
      rez.ok = rez.kvietimas !== false && rez.zurnalas && rez.pasiulymai.every(function (x) { return x.ok; }) && !rez.duomenys.length;
      return rez;
    });
  }

  /* Apklausos duomenys prieš žurnalą: kvietimo antspaudas, vertė ir lėšos, kiekvienas pasiūlymas (antspaudas ir gavimo laikas), būsena ir
     sprendimas turi sutapti su tuo, kas įrašyta žurnale. Taip randamas pakeistas gavimo laikas, pašalintas pasiūlymas, grąžinta būsena ar
     pakeista vertė. Kartu pakeistus ir žurnalą, ir duomenis rodo tik paskutinio įrašo antspaudas, palygintas su pažyma (rez.galas). */
  var IVYKIO_BUSENA = { paskelbta: "paskelbta", atverta: "atverta", negauta: "ivertinta", sprendimas: "ivertinta", atsaukta: "atverta", nutraukta: "nutraukta",
    pildoma: "rengiama", pateikta: "teikiama", grazinta: "rengiama", tvirtinta: "patvirtinta", uzbaigta: "uzbaigta", pazyma: "uzbaigta" };   // pazyma - apklausos iki 2026-12-02
  function duomenysPrieZurnalo(a) {
    var zr = a.zurnalas || [], pr = [], tikrinta = zr.some(function (e) { return e.ref; });
    if (!tikrinta) return { problemos: pr, tikrinta: false };
    var vardas = function (t) { var tk = (a.tiekejai || []).filter(function (x) { return x.t === t; })[0]; return tk ? tk.pav : t; };
    var exp = {}, busena = "", sp = null, neperskaityti = {}, patv = null, inf = {};
    zr.forEach(function (e) {
      var r = e.ref || {};
      if (e.ivykis === "paskelbta" && e.ref) {
        if (r.k !== a.antspaudas) pr.push("Kvietimo antspaudas nesutampa su įrašytu paskelbiant");
        var vd = a.vidaus || {};
        if (r.v !== (vd.verte === null || vd.verte === undefined ? "" : String(vd.verte))) pr.push("Numatoma vertė pakeista po paskelbimo");
        if (r.l !== (vd.lesos === null || vd.lesos === undefined ? "" : String(vd.lesos))) pr.push("Pirkimui skirtos lėšos pakeistos po paskelbimo");
      }
      if ((e.ivykis === "gauta" || e.ivykis === "pakeista" || e.ivykis === "pataisyta") && r.t) exp[r.t] = { h: r.h, g: r.g };
      if (e.ivykis === "atverta" && r.x) r.x.split(",").forEach(function (t) { if (t) neperskaityti[t] = true; });
      if (e.ivykis === "sprendimas") sp = { r: r.r, w: r.w || "", s: r.s };
      if (e.ivykis === "atsaukta") sp = null;
      if (e.ivykis === "tvirtinta") patv = r.d || "";
      if (e.ivykis === "informuota" && r.t) inf[r.t] = true;
      if (e.ivykis === "neinformuota" && r.t) delete inf[r.t];
      if (IVYKIO_BUSENA[e.ivykis]) busena = IVYKIO_BUSENA[e.ivykis];
    });
    (a.pasiulymai || []).forEach(function (p) {
      var x = exp[p.t];
      if (!x) pr.push(vardas(p.t) + ": pasiūlymo gavimas žurnale neįrašytas");
      else if (x.h !== p.h || x.g !== p.gauta) pr.push(vardas(p.t) + ": pasiūlymo antspaudas ar gavimo laikas nesutampa su žurnalu");
    });
    Object.keys(exp).forEach(function (t) {
      if (!neperskaityti[t] && !(a.pasiulymai || []).some(function (p) { return p.t === t; })) pr.push(vardas(t) + ": žurnale įrašytas gautas pasiūlymas, kurio apklausoje nėra");
    });
    if (busena && busena !== a.busena) pr.push("Apklausos būsena nesutampa su žurnalu");
    if (patv !== null && patv !== (a.pazymosData || "")) pr.push("Pažymos patvirtinimo data nesutampa su įrašyta žurnale");
    var pn = a.pranesimai || {};
    if (Object.keys(pn).some(function (t) { return !inf[t]; }) || Object.keys(inf).some(function (t) { return !pn[t]; })) pr.push("Pranešimų tiekėjams žymos nesutampa su žurnalu");
    if (sp && a.sprendimas && (sp.r !== a.sprendimas.rezultatas || sp.w !== (a.sprendimas.laimetojas || "") || (typeof sp.s === "string" && sp.s !== (a.sprendimas.lesos || "")))) pr.push("Sprendimas nesutampa su įrašytu žurnale");
    return { problemos: pr, tikrinta: true };
  }

  /* ---------- žurnalas su grandine ---------- */
  /* ref - įvykio duomenys patikrai (antspaudai, gavimo laikas, vertė, sprendimas): tik trumpos tekstinės reikšmės. Įrašai be ref
     (iki 2026-11-27) tikrinami kaip iki tol. */
  function refForma(r) {
    var o = {}, n = 0;
    Object.keys(objektas(r)).sort().forEach(function (k) { if (/^[a-z]{1,3}$/.test(k) && typeof r[k] === "string" && n < 12) { o[k] = r[k].slice(0, 300); n++; } });
    return n ? o : null;
  }
  function zurnaloIrasas(ankstesnis, ivykis, detales, laikasIso, ref) {
    var e = { laikas: laikasIso || new Date().toISOString().replace(/\.\d{3}Z$/, "Z"), ivykis: String(ivykis), detales: detales === undefined ? "" : String(detales).slice(0, 500) };
    var r = refForma(ref); if (r) e.ref = r;
    return sha((ankstesnis && ankstesnis.h || "") + kanonas(e)).then(function (h) { e.h = h.slice(0, 24); return e; });
  }
  function tikrinkZurnala(sar) {
    var p = Promise.resolve({ ok: true, ankstesnis: null });
    (sar || []).forEach(function (e, i) {
      p = p.then(function (b) {
        if (!b.ok) return b;
        var be = { laikas: e.laikas, ivykis: e.ivykis, detales: e.detales };
        if (e.ref) be.ref = e.ref;
        return sha((b.ankstesnis && b.ankstesnis.h || "") + kanonas(be)).then(function (h) {
          return h.slice(0, 24) === e.h ? { ok: true, ankstesnis: e } : { ok: false, vieta: i };
        });
      });
    });
    return p.then(function (b) { return b.ok ? { ok: true } : { ok: false, vieta: b.vieta }; });
  }

  /* ---------- laikas ---------- */
  var VILNIUS = "Europe/Vilnius";
  function dalys(d) {
    var f = new Intl.DateTimeFormat("en-GB", { timeZone: VILNIUS, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }), o = {};
    f.formatToParts(d).forEach(function (p) { o[p.type] = p.value; });
    return o;
  }
  /* „2026-12-03T14:00“ Lietuvos laiku -> „2026-12-03T12:00:00Z“ (nepriklauso nuo kompiuterio laiko juostos). */
  /* Ir su sekundėmis („2026-12-03T14:00:35“ - 2026-12-01: el. laiško gavimo laikas termino minutę). */
  function vilniausIUtc(vietinis) {
    var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(String(vietinis || ""));
    if (!m) return "";   // sekundės > 59 atmetamos tikrinant žemiau (minutė pasikeistų)
    var norimas = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)), t = norimas;
    for (var i = 0; i < 3; i++) { var d = dalys(new Date(t)); t += norimas - Date.UTC(+d.year, +d.month - 1, +d.day, +d.hour, +d.minute, +(d.second || 0)); }
    var g = dalys(new Date(t));
    // neegzistuojantis laikas: valanda, praleista keičiant laiką, arba data, kurios nėra (2026-02-30 - Date.UTC ją tyliai paverstų kovo 2 d.)
    if (g.year + "-" + g.month + "-" + g.day + "T" + g.hour + ":" + g.minute !== String(vietinis).slice(0, 16)) return "";
    return new Date(t).toISOString().replace(/\.\d{3}Z$/, "Z");
  }
  function utcIVilniaus(iso) { var d = dalys(new Date(iso)); return d.year + "-" + d.month + "-" + d.day + "T" + d.hour + ":" + d.minute; }
  function rodykLaika(iso, sek) {
    if (!iso) return "";
    var d = dalys(new Date(iso));
    return d.year + "-" + d.month + "-" + d.day + " " + d.hour + ":" + d.minute + (sek ? ":" + d.second : "");
  }
  function forma(n, viena, kelios, daug) { var a = Math.abs(n) % 100, b = a % 10; return a > 10 && a < 20 || b === 0 ? daug : b === 1 ? viena : kelios; }
  function liko(iso, dabar, kalba) {
    var ms = new Date(iso).getTime() - (dabar && typeof dabar.getTime === "function" ? dabar.getTime() : Date.now()), en = kalba === "en";
    if (!(ms > 0)) return { praejo: true, tekstas: en ? "the deadline has passed" : "terminas praėjo" };
    var min = Math.floor(ms / 60000), val = Math.floor(min / 60), d = Math.floor(val / 24);
    if (d >= 2) return { praejo: false, tekstas: en ? d + " days left" : "liko " + d + " " + forma(d, "diena", "dienos", "dienų") };
    if (val >= 1) return { praejo: false, tekstas: en ? val + " h left" : "liko " + val + " val." };
    return { praejo: false, skubu: true, tekstas: en ? Math.max(min, 1) + " min left" : "liko " + Math.max(min, 1) + " min." };
  }

  /* ---------- laiškų tekstai ---------- */
  /* Kvietimo laiškas (2026-11-27, naudotojo pastaba „ar jis ne per sudėtingas?“): trumpas, be kodų ir antspaudų - kas, iki kada, trys
     žingsniai ir nuoroda pabaigoje. Antspaudas lieka kvietime ir pasiūlyme (vientisumo patikrai), bet tiekėjui laiške jo nereikia. */
  /* Kvietimo turinys anglų kalba (T5): pavadinimai - iniciatoriaus įrašyti, kitaip lietuviški; dažni mato vienetai išverčiami. */
  var VNT_EN = { "vnt": "pcs", "vnt.": "pcs", "kompl": "set", "kompl.": "set", "komplektas": "set", "kompl.,": "set", "pak": "pack", "pak.": "pack", "val": "h", "val.": "h",
    "mėn": "month", "mėn.": "month", "d": "day", "d.": "day", "dien.": "day", "paslauga": "service", "kartas": "time", "kartai": "times", "vnt./mėn.": "pcs/month", "porų": "pairs", "pora": "pair" };
  function matEn(mat) { var m = String(mat || "").trim(); return Object.prototype.hasOwnProperty.call(VNT_EN, m.toLowerCase()) ? VNT_EN[m.toLowerCase()] : m; }
  function pavadinimas(k, kalba) { return kalba === "en" && k.pavadinimasEn ? k.pavadinimasEn : k.pavadinimas; }
  function laiskas(k, nuoroda, h, kalba) {
    var en = kalba === "en", kt = k.kontaktas, kas = kt.vardas ? kt.vardas + ", " + kt.pastas : kt.pastas, data = rodykLaika(k.terminas).slice(0, 10);
    if (kt.tel) kas += ", " + kt.tel;
    if (en) return {
      tema: "Request for quotation: " + pavadinimas(k, "en") + " (by " + data + ")",
      tekstas: ["Hello,", "", k.pirkejas.pav + " invites you to submit a quotation for the low-value procurement “" + pavadinimas(k, "en") + "”.",
        "Deadline: " + rodykLaika(k.terminas) + " (Lithuanian time). The email must arrive before this time - at that minute it is already late.", "",
        "It only takes a few minutes:", "1. Open the g-procure.com link below - it shows what is being bought and the terms.", "2. Enter your prices and details.",
        "3. Click “Prepare the email” - a prepared email will open in your email program; the quotation is submitted once you send it. Using webmail? Copy the address, subject and text with the buttons shown there."]
        .concat(k.dokumentai ? ["", "Please attach to the email: " + k.dokumentai] : [])
        .concat(["", "Submit a quotation:", nuoroda, "", "Questions: " + kas]).join("\n")
    };
    return {
      tema: "Kvietimas pateikti pasiūlymą: " + k.pavadinimas + " (iki " + data + ")",
      tekstas: ["Laba diena,", "", k.pirkejas.pav + " kviečia Jus pateikti pasiūlymą mažos vertės pirkimui „" + k.pavadinimas + "“.",
        "Pasiūlymų terminas: " + rodykLaika(k.terminas) + " (Lietuvos laiku). Laiškas turi būti gautas anksčiau - tą minutę gautas jau pavėluotas.", "",
        "Pasiūlymą pateiksite per kelias minutes:", "1. Atverkite g-procure.com nuorodą žemiau - joje rasite, kas perkama ir kokios sąlygos.", "2. Įrašykite kainas ir savo duomenis.",
        "3. Paspauskite „Parengti laišką“ - Jūsų pašto programoje atsivers paruoštas laiškas; pasiūlymas pateiktas jį išsiuntus. Jei paštą naudojate naršyklėje, adresą, temą ir tekstą nukopijuosite mygtukais."]
        .concat(k.dokumentai ? ["", "Prie laiško pridėkite: " + k.dokumentai] : [])
        .concat(["", "Pateikti pasiūlymą:", nuoroda, "", "Kilus klausimų: " + kas]).join("\n")
    };
  }
  /* Tiekėjo atsakymas: kainos - tik bloke su kodu (atviru tekstu laiške jų nėra), antspaudo laiške nebėra (jis - tiekėjo kopijoje). */
  function atsakymas(k, p, kodas, h, kalba) {
    var en = kalba === "en", pas = p.tiekejas.pav + (p.tiekejas.asmuo ? ", " + p.tiekejas.asmuo : "");
    /* Priedai - laiško tekste, kad tiekėjas juos pridėtų, kol laiškas atvertas (2026-11-27, tiekėjo patikra V1) */
    var pr = k.dokumentai ? [(en ? "Requested attachments: " : "Prašyta pridėti: ") + k.dokumentai.replace(/\s*\n\s*/g, "; ")] : [];
    if (en) return {
      tema: "Quotation: " + pavadinimas(k, "en") + " (" + k.id + ") - " + p.tiekejas.pav,
      tekstas: ["Hello,", "", "Please find our quotation for the procurement “" + pavadinimas(k, "en") + "” below.",
        "The quotation data is in the block below - please do not change it; the buyer's tool will read it."].concat(pr).concat(["", sarvas(kodas, "pasiulymas"), "", pas]).join("\n")
    };
    return {
      tema: "Pasiūlymas: " + k.pavadinimas + " (" + k.id + ") - " + p.tiekejas.pav,
      tekstas: ["Laba diena,", "", "Siunčiame pasiūlymą pirkimui „" + k.pavadinimas + "“.",
        "Pasiūlymo duomenys - žemiau esančiame bloke; jo nekeiskite, jį perskaitys pirkimo vykdytojo įrankis."].concat(pr).concat(["", sarvas(kodas, "pasiulymas"), "", pas]).join("\n")
    };
  }

  /* ---------- pranešimai tiekėjams apie rezultatus (2026-12-02, naudotojo sprendimas) ----------
     Kam: pateikusiems pasiūlymą (ir gautą po termino), o nutraukus apklausą - visiems, kam išsiųstas kvietimas. Laišką siunčia žmogus iš savo pašto.
     rusis: laimejo | nelaimejo | neatitinka | nepilnas | pavelavo | nutraukta */
  function gavejai(a, v) {
    var sp = a.sprendimas || {}, eil = (v && v.eilutes) || [];
    if (!sp.patvirtinta) return [];
    return (a.tiekejai || []).map(function (tk) {
      var e = eil.filter(function (x) { return x.t === tk.t; })[0] || null, p = (a.pasiulymai || []).filter(function (x) { return x.t === tk.t; })[0] || null, d = p && p.duomenys;
      var g = { t: tk.t, pav: d && d.tiekejas.pav || tk.pav, pastas: d && d.tiekejas.pastas || tk.pastas, kalba: tk.kalba, e: e, rusis: "" };
      if (a.busena === "nutraukta") g.rusis = tk.issiusta || p ? "nutraukta" : "";
      else if (e && e.busena !== "negautas") g.rusis = e.busena === "pavėluotas" ? "pavelavo" : e.busena === "nepilnas" ? "nepilnas" : e.busena === "neatitinka" ? "neatitinka" : sp.rezultatas === "laimetojas" && sp.laimetojas === tk.t ? "laimejo" : "nelaimejo";
      return g;
    }).filter(function (g) { return g.rusis; });
  }
  function sumaTekstu(n, en) {
    var d = n.toFixed(2).split("."), sk = d[0].replace(/\B(?=(\d{3})+(?!\d))/g, en ? "," : "\u00a0");
    return en ? "EUR " + sk + "." + d[1] : sk + "," + d[1] + "\u00a0Eur";
  }
  /* o: { g (gavėjas), v (vertinimas), teise: { pretenzija, atmesti, nutraukta, negauta } - nuorodos iš registro (LT arba EN), be jų - be skliaustų } */
  function rezultatoLaiskas(a, o) {
    var k = a.kvietimas, g = o.g, en = g.kalba === "en", sp = a.sprendimas || {}, st = a.sutartis || {}, t = o.teise || {}, pav = pavadinimas(k, en ? "en" : "lt"), e = g.e, n = [];
    var sk = function (x) { return x ? " (" + x + ")" : ""; }, pries = function (x) { return String(x || "").trim().replace(/[.\s]+$/, ""); };
    var eil = (o.v && o.v.eilutes) || [], tink = eil.filter(function (x) { return x.vieta; }).sort(function (x, y) { return x.vieta - y.vieta; });
    var lm = sp.rezultatas === "laimetojas" ? eil.filter(function (x) { return x.t === sp.laimetojas; })[0] || null : null;
    var laiku = eil.filter(function (x) { return x.busena !== "negautas" && x.busena !== "pavėluotas"; }).length;
    var mok = function (x) { return sumaTekstu(x, en) + (en ? " excl. VAT" : " be PVM"); };
    if (g.rusis === "nutraukta") n.push(en ? "The procurement has been cancelled" + sk(t.nutraukta) + ". Reason: " + (pries(sp.pastaba) || "not stated") + ". No contract will be concluded and quotations will not be evaluated."
      : "Pirkimas nutrauktas" + sk(t.nutraukta) + ". Priežastis: " + (pries(sp.pastaba) || "nenurodyta") + ". Sutartis nebus sudaroma, pasiūlymai nevertinami.");
    else if (g.rusis === "laimejo") {
      n.push(en ? "Your quotation meets the requirements and has been selected as the winning quotation. Price: " + mok(e.viso) + "." : "Jūsų pasiūlymas atitinka reikalavimus ir pripažintas laimėjusiu. Kaina - " + mok(e.viso) + ".");
      if (st.forma === "zodziu") n.push(en ? "A verbal contract is concluded with you on the terms of your quotation." : "Su Jumis sudaroma žodinė pirkimo sutartis Jūsų pasiūlymo sąlygomis.");
      else if (st.forma === "rastu") n.push(en ? "Please conclude a written contract by " + st.iki + "." : "Kviečiame sudaryti rašytinę pirkimo sutartį iki " + st.iki + ".");
    } else {
      if (g.rusis === "nelaimejo") n.push(en ? "Your quotation meets the requirements but has not been selected." : "Jūsų pasiūlymas atitinka reikalavimus, bet nėra laimėjęs.");
      else if (g.rusis === "pavelavo") n.push(en ? "Your quotation was received on " + rodykLaika(e.gauta) + ", after the deadline of " + rodykLaika(k.terminas) + " (Lithuanian time), and was therefore not evaluated."
        : "Jūsų pasiūlymas gautas " + rodykLaika(e.gauta) + ", pasibaigus pasiūlymų terminui (" + rodykLaika(k.terminas) + "), todėl nevertintas.");
      else {
        var kodel = g.rusis === "nepilnas" ? (en ? "prices were not given for all items" : "nepateiktos visų pozicijų kainos") : pries(e.priezastis);
        n.push(en ? "Your quotation does not meet the requirements and has been rejected. Reason: " + kodel + "." : "Jūsų pasiūlymas neatitinka reikalavimų, todėl atmestas. Priežastis: " + kodel + ".");
      }
      if (lm) n.push(en ? "The winning quotation was submitted by " + lm.tiekejas + "." : "Laimėjusį pasiūlymą pateikė " + lm.tiekejas + ".");
      else n.push(laiku ? (en ? "All quotations were rejected, so the procurement ended without a contract" + sk(t.atmesti) + "." : "Visi pasiūlymai atmesti, todėl pirkimas baigtas nesudarius sutarties" + sk(t.atmesti) + ".")
        : (en ? "No quotations were received by the deadline, so the procurement ended without a contract" + sk(t.negauta) + "." : "Per nustatytą terminą pasiūlymų negauta, todėl pirkimas baigtas nesudarius sutarties" + sk(t.negauta) + "."));
    }
    if (g.rusis !== "nutraukta" && tink.length > 1) n.push((en ? "Ranking of quotations:" : "Pasiūlymų eilė:") + "\n" + tink.map(function (x) { return x.vieta + ". " + x.tiekejas + " - " + mok(x.viso); }).join("\n"));
    n.push(en ? "If you wish to dispute the decision, first submit a written claim to " + k.pirkejas.pav + sk(t.pretenzija) + "." : "Norėdami ginčyti sprendimą, pirmiausia raštu pateikite pretenziją " + k.pirkejas.pav + sk(t.pretenzija) + ".");
    var kt = k.kontaktas, par = [kt.vardas, k.pirkejas.pav, kt.pastas, kt.tel].filter(Boolean).join("\n");
    var ap = g.rusis === "nutraukta" ? "30.22" : "31.9";
    return en ? { tema: "Procurement result: " + pav + " (" + k.id + ")", tekstas: ["Hello,", "We inform you about the result of the low-value procurement “" + pav + "” (clause " + ap + " of the " + k.pirkejas.pav + " low-value procurement rules)."].concat(n, [g.rusis === "laimejo" ? "Thank you." : "Thank you for taking part.", par]).join("\n\n") }
      : { tema: "Pirkimo rezultatas: " + pav + " (" + k.id + ")", tekstas: ["Laba diena,", "pranešame mažos vertės pirkimo „" + pav + "“ rezultatą (" + k.pirkejas.pav + " mažos vertės pirkimų vykdymo tvarkos aprašo " + ap + " p.)."].concat(n, [g.rusis === "laimejo" ? "Ačiū." : "Ačiū, kad dalyvavote.", par]).join("\n\n") };
  }

  global.GP_APKLAUSA = {
    RIBOS: RIBOS, PATVIRTINIMAI: PATVIRTINIMAI, NACSAUG: NACSAUG, reikiaPatvirtinti: reikiaPatvirtinti, kitasPavadinimas: kitasPavadinimas, NMK_DALIS: NMK_DALIS, kainuSklaida: kainuSklaida, ID_RE: ID_RE, ZETONO_RE: ZETONO_RE,
    id: id, zetonas: zetonas, matEn: matEn, pavadinimas: pavadinimas, koduok: koduok, iskoduok: iskoduok, sarvas: sarvas, isSarvo: isSarvo, atkoduok: atkoduok,
    kvietimoForma: kvietimoForma, pasiulymoForma: pasiulymoForma, bendra: bendra, kanonas: kanonas, antspaudas: antspaudas, trumpas: trumpas,
    nuorodosTekstas: nuorodosTekstas,
    apvalink: apvalink, sumos: sumos, laiku: laiku, mazosKainos: mazosKainos, vertink: vertink, zurnaloIrasas: zurnaloIrasas, tikrinkZurnala: tikrinkZurnala,
    vilniausIUtc: vilniausIUtc, utcIVilniaus: utcIVilniaus, rodykLaika: rodykLaika, liko: liko, forma: forma,
    laiskas: laiskas, atsakymas: atsakymas, gavejai: gavejai, rezultatoLaiskas: rezultatoLaiskas, diena: diena, pastas: pastas, eilute: eilute, tekstas: tekstas,
    BUSENOS: BUSENOS, REZULTATAI: REZULTATAI, BYLOS_FORMATAS: BYLOS_FORMATAS, apklausosForma: apklausosForma, byla: byla, isBylos: isBylos, patikra: patikra
  };
})(typeof window !== "undefined" ? window : this);
