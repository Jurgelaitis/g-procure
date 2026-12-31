/* ============================================================================
 * G-Procure  PP-plan/plano-laikas.js   (window.GP_PLANO_LAIKAS)
 *
 * Pirkimo pradžia, kai plane ne data, o ketvirtis ar mėnuo (2026-12-31, naujo naudotojo patikra). Grynos funkcijos:
 *   skaityk   „2027 m. II ketv.“, „II ketvirtis“, „K2“, „2027-Q3“, „2027 m. kovas“ -> { metai, ketvirtis, menuo }; fiktyvi data nekuriama
 *   sutvarkyk datos stulpelyje įrašytas ketvirtis ar mėnuo perkeliamas į ketvirčio lauką, „2027 m. kovo 15 d.“ - tampa data
 *   pradzia   pirkimo data, tada ketvirtis, tada inicijavimo ir sutarties data
 *   pasenusios kurios plano datos nebetinka, kai pakeistas ketvirtis (pvz., padalinio atsakyme)
 * ========================================================================== */
(function (global) {
  "use strict";
  var ROMA = ["I", "II", "III", "IV"], DATOS = ["pirkimoData", "inicData", "sutarciesData", "reikiaIki"];
  var MENESIAI = ["saus", "vasari", "kov(?:as|o|ą|e)", "baland", "geguž", "birž", "liep", "rugpj", "rugs", "spal", "lapkri", "gruod"]
    .map(function (x) { return new RegExp("(?:^|[^\\p{L}])" + x + "\\p{L}*", "iu"); });

  function menuo(t) { for (var i = 0; i < 12; i++) if (MENESIAI[i].test(t)) return i + 1; return null; }
  function skaityk(v) {
    var t = String(v == null ? "" : v), T = t.toUpperCase();
    if (!t.trim()) return null;
    var my = T.match(/\b(20\d{2})\b/), q = null, m = T.match(/\b(IV|III|II|I)\s*(?:KETV|KETVIRT|K\b|$)/) || T.match(/\b(IV|III|II|I)\b/), mn = null;
    if (m) q = ROMA.indexOf(m[1]) + 1;
    else { m = T.match(/(?:\bK|Q)\s*([1-4])\b/) || T.match(/\b([1-4])\s*(?:-?AS|-?OJI)?\s*KETV/); if (m) q = +m[1]; }
    if (!q) { mn = menuo(t); if (mn) q = Math.ceil(mn / 3); }
    if (!q && !my) return null;
    return mn ? { metai: my ? +my[1] : null, ketvirtis: q, menuo: mn } : { metai: my ? +my[1] : null, ketvirtis: q };
  }
  /* „2027 m. kovo 15 d.“ -> „2027-03-15“; ne tokia data - null */
  function zodzioData(v) {
    var m = /^\s*(20\d{2})\s*(?:m\.?)?\s+(\p{L}+)\s+(\d{1,2})(?:\s*d\.?)?\s*$/iu.exec(String(v)), mn = m && menuo(m[2]);
    if (!mn) return null;
    var d = new Date(+m[1], mn - 1, +m[3]);
    return d.getMonth() === mn - 1 && +m[3] > 0 ? m[1] + "-" + ("0" + mn).slice(-2) + "-" + ("0" + m[3]).slice(-2) : null;
  }
  function sutvarkyk(p) {
    DATOS.forEach(function (k) { if (typeof p[k] === "string" && p[k]) { var d = zodzioData(p[k]); if (d) p[k] = d; } });
    var t = p.pirkimoData;
    if (typeof t !== "string" || !/\p{L}/u.test(t)) return p;
    var k = skaityk(t); if (!k || !k.ketvirtis) return p;
    var b = skaityk(p.ketvirtis);
    if (!String(p.ketvirtis == null ? "" : p.ketvirtis).trim()) p.ketvirtis = t;
    else if (!b || b.ketvirtis !== k.ketvirtis || (b.metai && k.metai && b.metai !== k.metai)) return p;   // prieštaravimas lieka matomas
    p.pirkimoData = "";
    return p;
  }
  function isDatos(d) { return d ? { metai: d.getFullYear(), ketvirtis: Math.floor(d.getMonth() / 3) + 1, menuo: d.getMonth() + 1 } : null; }
  function tekstas(x) { return x && x.metai && x.ketvirtis ? x.metai + " m. " + ROMA[x.ketvirtis - 1] + " ketv." : ""; }
  function pradzia(p, data) {
    var a = isDatos(data(p.pirkimoData)); if (a) return a;
    var k = skaityk(p.ketvirtis), b = isDatos(data(p.inicData)) || isDatos(data(p.sutarciesData));
    if (k && k.ketvirtis) return k.metai || !b ? k : Object.assign({}, k, { metai: b.metai });
    return b || k;
  }
  /* Ketvirtis ir pirkimo data rodo skirtingą laiką */
  function nesutampa(p, data) {
    var k = skaityk(p.ketvirtis), d = isDatos(data(p.pirkimoData));
    return !!(k && k.ketvirtis && d && (k.ketvirtis !== d.ketvirtis || (k.metai && k.metai !== d.metai)));
  }
  /* p - plano pirkimas, r - nauji laukai. Kai keičiasi ketvirtis, o datos neatsiųstos, - datos, kurios naujam ketvirčiui nebetinka. */
  function pasenusios(p, r, data) {
    var k = skaityk(r.ketvirtis);
    if (!k || !k.ketvirtis || !k.metai || String(r.ketvirtis) === String(p.ketvirtis || "")) return [];
    var nuo = new Date(k.metai, (k.ketvirtis - 1) * 3, 1), iki = new Date(k.metai, k.ketvirtis * 3, 1), yra = function (x) { return r[x] == null || r[x] === "" ? data(p[x]) : null; }, d, out = [];
    if ((d = yra("pirkimoData")) && (d < nuo || d >= iki)) out.push("pirkimoData");
    if ((d = yra("inicData")) && d >= iki) out.push("inicData");
    if ((d = yra("sutarciesData")) && d < nuo) out.push("sutarciesData");
    return out;
  }
  /* Poreikių formai: ketvirtis pagal pirkimo datą, kai pats ketvirtis neįrašytas (padalinys mato, kada pirkimas suplanuotas) */
  function formai(p, data) {
    var t = String(p.ketvirtis == null ? "" : p.ketvirtis).trim() ? "" : tekstas(isDatos(data(p.pirkimoData)));
    return t ? Object.assign({}, p, { ketvirtis: t }) : p;
  }
  /* Iš formos grįžęs tas pats, tik iš datos išvestas ketvirtis - ne pakeitimas */
  function tasPats(v, p, data) { var t = formai(p, data); return t !== p && String(v || "").trim() === t.ketvirtis; }
  /* Plano metai, kai pirkimų datų nėra: nuo birželio planuojami kiti metai */
  function numatytiMetai(d) { d = d || new Date(); return d.getFullYear() + (d.getMonth() >= 5 ? 1 : 0); }

  global.GP_PLANO_LAIKAS = { skaityk: skaityk, sutvarkyk: sutvarkyk, isDatos: isDatos, tekstas: tekstas, pradzia: pradzia, nesutampa: nesutampa, pasenusios: pasenusios, formai: formai, tasPats: tasPats, numatytiMetai: numatytiMetai };
})(typeof window !== "undefined" ? window : this);
