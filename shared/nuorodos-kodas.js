/* ============================================================================
 * G-Procure  shared/nuorodos-kodas.js   (window.GP_NUORODOS_KODAS)
 * ----------------------------------------------------------------------------
 * Duomenys nuorodos dalyje po „#“ (naršyklė jos į serverį nesiunčia). Iškelta iš PP-report/apklausa.js 2026-12-30, kai tokių nuorodų
 * prireikė ir pirkimų plano poreikių formoms.
 *   koduok(obj, { suspausti }) / iskoduok(kodas) - JSON <-> kodas („g1.“ - suspaustas, „g0.“ - nesuspaustas; base64url), Promise
 *   kandidatai(likutis)       - kodas iš laiško teksto: pašto programos ilgą nuorodą perlaužia, todėl grąžinami keli variantai
 *   atkoduok({ kodas, kiti }) - pirmas išsiskleidžiantis variantas -> { kodas, obj }
 *   nuorodosTekstas(t)        - pašto filtrų (Proofpoint) perrašytų nuorodų atstatymas
 *   saugusJson(t)             - JSON be __proto__, constructor, prototype
 * Klaidos kodas - e.kodas: "kodas", "per-didelis", "narsykle". Gauti duomenys NEPATIKIMI - laukus tikrina įrankis. Nieko nesaugo ir nesiunčia.
 * ========================================================================== */
;(function (global) {
  "use strict";
  var KODAS_MAX = 80000, JSON_MAX = 200000;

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
      if (kodas.length > KODAS_MAX) throw klaida("per-didelis");
      var m = /^g([01])\.([A-Za-z0-9_-]+)$/.exec(kodas);
      if (!m) throw klaida("kodas");
      var baitai = isB64(m[2]);
      if (m[1] === "0") { if (baitai.length > JSON_MAX) throw klaida("per-didelis"); return baitai; }
      if (typeof global.DecompressionStream !== "function") throw klaida("narsykle");
      return srautu(baitai, new global.DecompressionStream("deflate-raw"), JSON_MAX).catch(function (e) { throw e && e.kodas ? e : klaida("kodas"); });
    }).then(function (baitai) {
      try { return saugusJson(new global.TextDecoder("utf-8", { fatal: true }).decode(baitai)); } catch (e) { throw klaida("kodas"); }
    });
  }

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

  global.GP_NUORODOS_KODAS = { koduok: koduok, iskoduok: iskoduok, atkoduok: atkoduok, kandidatai: kandidatai, nuorodosTekstas: nuorodosTekstas, saugusJson: saugusJson, klaida: klaida, KODAS_MAX: KODAS_MAX, JSON_MAX: JSON_MAX };
})(typeof window !== "undefined" ? window : this);
