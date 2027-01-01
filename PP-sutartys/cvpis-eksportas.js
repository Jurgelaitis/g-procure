/* ============================================================================
 * PP-sutartys: tiekėjai iš naudotojo įkelto sutarčių failo (CSV), kai viešas šaltinis jų dar nenurodo.
 *
 * Kada (2027-01-01, naudotojo „Taip, parenkite“): naujausių sutarčių tiekėjų Valstybės duomenų agentūra ir VPT dar nebūna paskelbusios, o CVP IS
 * sutarčių puslapyje žmogus juos mato ir gali eksportuoti. CVP IS puslapio G-Procure automatiškai neskaito - failą atsisiunčia ir įkelia žmogus.
 * Failas skaitomas tik naršyklėje, niekur nesiunčiamas ir neišsaugomas.
 *
 * Atpažįstami stulpeliai: VPT atvirų sutarčių failo (DOK_SUT_NUMERIS, TIEK_KODAS, TIEK_PAV ...) ir lietuviški pavadinimai („Sutarties numeris“,
 * „Tiekėjas“, „Tiekėjo kodas“ ...). Tikras CVP IS eksporto failas 2027-01-01 dar nematytas: neatpažinus stulpelių, pasakoma, kokie rasti.
 * Tiekėjas priskiriamas tik pagal sutarties numerį (ir datą bei pirkėją, jei jie faile yra); tam pačiam numeriui radus kelis - nepriskiriamas.
 * ============================================================================ */
(function (global) {
  "use strict";
  var MAX_BAITU = 30 * 1048576, MAX_EILUCIU = 200000;
  var STULPELIAI = {
    nr: /^(dok sut numeris|sutarties (numeris|nr)|sutarties registravimo numeris)$/,
    kodas: /^(tiek kodas|tiekejo (imones |juridinio asmens )?kodas)$/,
    pav: /^(tiek pav|tiekejas|tiekejo pavadinimas|tiekejai)$/,
    data: /^(dok sudarymo data|(sutarties )?sudarymo data|sutarties data)$/,
    pirkejas: /^(pv kodas|(pirkimo vykdytojo|perkanciosios organizacijos|pirkejo) (imones |juridinio asmens )?kodas)$/
  };
  function raktas(t) { return String(t == null ? "" : t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim(); }
  function nrRaktas(t) { return String(t == null ? "" : t).toUpperCase().replace(/\s+/g, ""); }

  function eilutes(t, sk) {
    var out = [], r = [], v = "", kab = false, i = 0, n = t.length;
    for (; i < n; i++) {
      var c = t.charAt(i);
      if (kab) { if (c === '"') { if (t.charAt(i + 1) === '"') { v += '"'; i++; } else kab = false; } else v += c; }
      else if (c === '"' && v === "") kab = true;
      else if (c === sk) { r.push(v); v = ""; }
      else if (c === "\n") { r.push(v); out.push(r); r = []; v = ""; if (out.length > MAX_EILUCIU) break; }
      else if (c !== "\r") v += c;
    }
    if (v !== "" || r.length) { r.push(v); out.push(r); }
    return out;
  }
  function antraste(eil) {
    for (var i = 0; i < Math.min(eil.length, 20); i++) {
      var ix = {};
      eil[i].forEach(function (x, j) { var k = raktas(x); Object.keys(STULPELIAI).forEach(function (s) { if (ix[s] === undefined && STULPELIAI[s].test(k)) ix[s] = j; }); });
      if (ix.nr !== undefined && ix.pav !== undefined) return { nuo: i + 1, ix: ix };
    }
    return null;
  }
  /* Tekstas -> { ok, eilutes: [{ nr, kodas, pav, data, pirkejas }] } arba { ok: false, rusis, rasti: [stulpelių pavadinimai] } */
  function skaityk(tekstas) {
    var t = String(tekstas || "").replace(/^\uFEFF/, ""), geriausia = null, pirma = [];
    if (/^PK\u0003\u0004/.test(t)) return { ok: false, rusis: "ne-csv", rasti: [] };
    [";", ",", "\t"].some(function (sk) {
      var e = eilutes(t, sk), a = antraste(e);
      if (e.length && e[0].length > pirma.length) pirma = e[0];
      if (a) geriausia = { e: e, a: a };
      return !!a;
    });
    if (!geriausia) return { ok: false, rusis: t.trim() ? "stulpeliai" : "tuscias", rasti: pirma.map(function (x) { return x.trim().slice(0, 40); }).filter(Boolean).slice(0, 12) };
    var ix = geriausia.a.ix, out = [];
    geriausia.e.slice(geriausia.a.nuo).forEach(function (r) {
      function im(k) { var v = ix[k] === undefined ? "" : String(r[ix[k]] == null ? "" : r[ix[k]]).trim(); return v === "NULL" ? "" : v; }
      var pav = im("pav"), kodas = im("kodas"), m = /^(.*?)[\s,]*\(?(\d{9}|\d{7})\)?$/.exec(pav);
      if (!kodas && m && m[1]) { pav = m[1].trim(); kodas = m[2]; }
      if (!im("nr") || !pav || !/^\d{7,9}$/.test(kodas)) return;      // be įmonės kodo - gali būti fizinis asmuo, nerodomas
      out.push({ nr: im("nr"), kodas: kodas, pav: pav.slice(0, 200), data: im("data").slice(0, 10).replace(/\./g, "-"), pirkejas: im("pirkejas") });
    });
    return out.length ? { ok: true, eilutes: out } : { ok: false, rusis: "be-tiekeju", rasti: [] };
  }
  /* sutartys - GP_PAKEITIMAI.viesasSarasas; grąžina { sutartys, papildyta, liko }. Keičiamos tik tos, kurių tiekėjo šaltinis nenurodo. */
  function pritaikyk(sutartys, eil, jar, viesaSutartis) {
    var pagal = {}, papildyta = 0, liko = 0;
    eil.forEach(function (e) {
      if (e.pirkejas && jar && e.pirkejas !== jar) return;
      var k = nrRaktas(e.nr); (pagal[k] = pagal[k] || []).push(e);
    });
    var out = sutartys.map(function (x) {
      if (!x.saliuNera || x.tiekejas) return x;
      var t = (pagal[nrRaktas(x.nr)] || []).filter(function (e) { return !/^\d{4}-\d\d-\d\d$/.test(e.data) || !x.sudaryta || e.data === x.sudaryta; }), kodai = {};
      t.forEach(function (e) { kodai[e.kodas] = e; });
      var k = Object.keys(kodai), y = k.length === 1 ? viesaSutartis(Object.assign({}, x, { tiekejas: { pav: kodai[k[0]].pav, kodas: k[0] }, saliuNera: false, siulomasTiekejas: null })) : null;
      if (!y || !y.tiekejas) { liko++; return x; }
      y.tiekejasIsFailo = true; papildyta++;
      return y;
    });
    return { sutartys: out, papildyta: papildyta, liko: liko };
  }
  function klaidosTekstas(r) {
    if (r.rusis === "ne-csv") return "Tai ne CSV failas. Atverkite jį skaičiuokle ir išsaugokite CSV formatu.";
    if (r.rusis === "tuscias") return "Failas tuščias.";
    if (r.rusis === "per-didelis") return "Failas didesnis nei 30 MB - eksportuokite trumpesnį laikotarpį.";
    if (r.rusis === "be-tiekeju") return "Faile nėra nė vienos sutarties su tiekėjo juridinio asmens kodu.";
    if (r.rusis === "stulpeliai") return "Faile neatpažinti sutarties numerio ir tiekėjo stulpeliai." + (r.rasti.length ? " Rasti stulpeliai: " + r.rasti.join(", ") + "." : "") + " Tiekėją įrašykite iš Sutarties.";
    return "Failo perskaityti nepavyko.";
  }
  async function isFailo(f) {
    if (f.size > MAX_BAITU) return { ok: false, rusis: "per-didelis", rasti: [] };
    var b = await f.arrayBuffer(), t;
    try { t = new TextDecoder("utf-8", { fatal: true }).decode(b); } catch (e) { t = new TextDecoder("windows-1257").decode(b); }
    return skaityk(t);
  }
  global.GP_CVPIS_EKSPORTAS = { skaityk: skaityk, pritaikyk: pritaikyk, klaidosTekstas: klaidosTekstas, isFailo: isFailo };
})(typeof window !== "undefined" ? window : this);
