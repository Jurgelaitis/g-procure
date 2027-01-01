/* ============================================================================
 * G-Procure  PP-sutartys/is-paieskos.js   (window.GP_IS_PAIESKOS)
 * Sutartis iš skirtuko „Sutarčių paieška“ (PP-viesos-sutartys, mygtukas „Rengti pakeitimą“, 2027-01-01):
 *   index.html#sutartis=<numeris>&pirkejas=<įmonės kodas>&sudaryta=<data>
 * Nuorodoje tik viešas numeris: duomenys imami iš to paties viešo sąrašo, kaip ieškant čia. Tinka lygiai viena - atveriama
 * (arba tęsiama jau pradėta); kelios, nerasta ar sąrašo gauti nepavyko - lieka paieška su įrašytu numeriu, niekas nesukuriama.
 * ========================================================================== */
(function (global) {
  "use strict";
  var doc = global.document;
  function isNuorodos(h) {
    var u; try { u = new URLSearchParams(String(h || "").replace(/^#/, "")); } catch (e) { return null; }
    var nr = (u.get("sutartis") || "").trim(), k = u.get("pirkejas") || "", d = u.get("sudaryta") || "";
    if (!nr || nr.length > 120 || !/^\d{7,9}$/.test(k)) return null;
    return { nr: nr, kodas: k, sudaryta: /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : "" };
  }
  function norm(t) { return String(t || "").replace(/\s+/g, " ").trim().slice(0, 60); }   // kaip sąrašo numeriai (pakeitimai.js viesaSutartis)
  function tinka(sar, n) {
    return sar.filter(function (x) { return x.nr && norm(x.nr) === norm(n.nr) && (!n.sudaryta || !x.sudaryta || x.sudaryta === n.sudaryta); });
  }
  function atverk(h, o) {
    var UI = global.GP_PAKEITIMAI_UI, n = isNuorodos(h), O = global.GP_ORG;
    var org = n && O && O.ORGANIZACIJOS.filter(function (x) { return x.jarKodas === n.kodas && (x.rezimasTiketinas === "PI" || x.rezimasTiketinas === "VPI"); })[0];
    if (!org || !UI || UI.busena().S) return Promise.resolve(null);
    try { global.history.replaceState(null, "", global.location.pathname + global.location.search); } catch (e) {}   // perkrovus puslapį nekartojama
    var P = UI.busena().paieska;
    P.org = org.id; P.q = n.nr; P.kur = "visur"; P.busena = "visos";
    UI.piesk();
    return UI.ieskokDabar(o).then(function () {
      var d = P.sar[org.id], r = d && P.org === org.id && P.q === n.nr && !UI.busena().S ? tinka(d.sutartys, n) : [];
      if (r.length === 1) { UI.pasirink(r[0]); return "atverta"; }
      if (d && !r.length && global.GP_PRANESIMAS) global.GP_PRANESIMAS.rodyk("Sutarties Nr. " + n.nr + " pakeitimų dalies sąraše nerasta - ją galite įrašyti ranka.");
      return d ? (r.length ? "kelios" : "nerasta") : "nepavyko";
    });
  }
  global.GP_IS_PAIESKOS = { isNuorodos: isNuorodos, tinka: tinka, atverk: atverk };
  function pradek() { if (/^#sutartis=/.test(global.location.hash)) atverk(global.location.hash); }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", pradek); else pradek();
})(typeof window !== "undefined" ? window : this);
