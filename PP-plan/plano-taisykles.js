/* ============================================================================
 * G-Procure  PP-plan/plano-taisykles.js   (window.GP_PLANO_TAISYKLES)
 *
 * Savos organizacijos taisyklės (2026-12-29): pirkimų trukmės darbo dienomis ir plano laukai, kuriuos organizacija laiko privalomais.
 * Iki tol visoms organizacijoms taikytos EPSO-G grupės standartinės trukmės (shared/trukmes.js), o iniciatoriaus trūkumas buvo pastaba
 * visiems. Saugoma organizacijos apraše (gprocure.planas.organizacijos): `trukmes` { kodas: { prep, exec } }, `privalomi` [laukas].
 * Neįrašyta - taikoma standartinė trukmė ir pagrindiniai laukai. Grynos funkcijos ir HTML; įrašo modulis.
 * ========================================================================== */
(function (global) {
  "use strict";

  var PRIVALOMI = [["iniciatorius", "Iniciatorius"], ["padalinys", "Padalinys"], ["inicData", "Inicijavimo data"], ["pirkimoData", "Pirkimo data"], ["reikiaIki", "Reikalinga iki"],
    ["trukme", "Sutarties trukmė"], ["cvpis", "Per CVP IS"], ["cpo", "Per CPO"], ["capex", "Investicijos ar sąnaudos (CAPEX / OPEX)"], ["kriterijus", "Vertinimo kriterijus"],
    ["ekoReikalavimai", "Aplinkosauginiai reikalavimai"], ["esLesos", "Finansuojama ES lėšomis"], ["natSaugumas", "Susijęs su nacionaliniu saugumu"]];
  var MAX = 400;

  function dienos(v) { var n = typeof v === "number" ? v : /^\s*\d{1,3}\s*$/.test(String(v == null ? "" : v)) ? +v : NaN; return n >= 0 && n <= MAX && n === Math.floor(n) ? n : null; }

  /* Įrašas iš saugyklos ar formos -> tik žinomi, tinkami laukai (netinkami išmetami, ne spėjami) */
  function forma(o, budai) {
    var r = {}, t = {}, yra = false;
    if (o && o.trukmes && typeof o.trukmes === "object" && !Array.isArray(o.trukmes)) budai.forEach(function (k) {
      var x = Object.prototype.hasOwnProperty.call(o.trukmes, k) ? o.trukmes[k] : null, p = x ? dienos(x.prep) : null, e = x ? dienos(x.exec) : null;
      if (p !== null && e !== null && p + e > 0) { t[k] = { prep: p, exec: e }; yra = true; }
    });
    if (yra) r.trukmes = t;
    var pr = o && Array.isArray(o.privalomi) ? PRIVALOMI.map(function (x) { return x[0]; }).filter(function (k) { return o.privalomi.indexOf(k) >= 0; }) : [];
    if (pr.length) r.privalomi = pr;
    return r;
  }

  /* Trukmė organizacijai: sava arba standartinė */
  function trukme(kodas, std, organizacija) {
    var s = organizacija && organizacija.trukmes && organizacija.trukmes[kodas];
    return s ? { prep: s.prep, exec: s.exec, total: s.prep + s.exec, sava: true } : { prep: std.prep, exec: std.exec, total: std.total, sava: false };
  }

  function neirasyti(p, organizacija) {
    return ((organizacija && organizacija.privalomi) || []).filter(function (k) { var v = p[k]; return v == null || String(v).trim() === ""; })
      .map(function (k) { return PRIVALOMI.filter(function (x) { return x[0] === k; })[0][1]; });
  }

  /* Laukai organizacijos formoje. budai: [[kodas, { name, prep, exec }]] */
  function html(o, budai, esc) {
    var t = (o && o.trukmes) || {}, pr = (o && o.privalomi) || [];
    return '<details class="org-tais"' + (Object.keys(t).length || pr.length ? " open" : "") + '><summary>Savos taisyklės (neprivaloma)</summary>'
      + '<fieldset class="org-fs"><legend>Plano laukai, kuriuos prašote užpildyti visada</legend><div class="org-priv">'
      + PRIVALOMI.map(function (x) { return '<label class="org-rad"><input type="checkbox" name="orgPrivalomi" value="' + x[0] + '"' + (pr.indexOf(x[0]) >= 0 ? " checked" : "") + "> " + esc(x[1]) + "</label>"; }).join("")
      + '</div></fieldset><fieldset class="org-fs"><legend>Pirkimų trukmės darbo dienomis</legend>'
      + '<p class="muted" style="margin:0 0 6px">Pagal jas skaičiuojamos inicijavimo ir pirkimo datos. Tušti laukai - standartinė trukmė (EPSO-G grupės standartas, ne teisės aktų terminai).</p>'
      + '<div class="org-truk">' + budai.map(function (b) {
        var s = t[b[0]], l = esc(b[1].name);
        return '<div class="org-truk-e"><span>' + l + '</span><label><span class="sr-only">' + l + " - </span>Pasirengimas"
          + '<input type="text" inputmode="numeric" data-tr="' + b[0] + '" data-dalis="prep" value="' + (s ? s.prep : "") + '" placeholder="' + b[1].prep + '"></label><label><span class="sr-only">' + l + " - </span>Procedūra"
          + '<input type="text" inputmode="numeric" data-tr="' + b[0] + '" data-dalis="exec" value="' + (s ? s.exec : "") + '" placeholder="' + b[1].exec + '"></label></div>';
      }).join("") + "</div></fieldset></details>";
  }

  /* Forma -> { trukmes, privalomi, klaidos }. Įrašyta tik viena trukmės dalis - kita standartinė (placeholder matomas) */
  function skaityk(host, budai) {
    var t = {}, kl = [];
    budai.forEach(function (b) {
      var v = ["prep", "exec"].map(function (d) { var e = host.querySelector('[data-tr="' + b[0] + '"][data-dalis="' + d + '"]'); return e ? e.value.trim() : ""; });
      if (!v[0] && !v[1]) return;
      var p = v[0] ? dienos(v[0]) : b[1].prep, e = v[1] ? dienos(v[1]) : b[1].exec;
      if (p === null || e === null || p + e === 0) kl.push("trukmė „" + b[1].name + "“ - sveikas dienų skaičius iki " + MAX);
      else t[b[0]] = { prep: p, exec: e };
    });
    return { trukmes: t, privalomi: [].map.call(host.querySelectorAll('input[name="orgPrivalomi"]:checked'), function (e) { return e.value; }), klaidos: kl };
  }

  global.GP_PLANO_TAISYKLES = { PRIVALOMI: PRIVALOMI, forma: forma, trukme: trukme, neirasyti: neirasyti, html: html, skaityk: skaityk };
})(typeof window !== "undefined" ? window : this);
