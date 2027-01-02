/* Siūlomi papildomi sutarties priedai (naudotojo sprendimas 2027-01-02: „Taip, siūlyti“) - informacijos valdymo tvarkos aprašo formos ir
   susitarimas dėl asmens duomenų tvarkymo. Pavadinimai - kaip paskelbtuose LITGRID pirkimuose. Šių formų G-Procure neturi (pažymėtos „vidinio
   naudojimo“) - siūlomas tik pavadinimas, failą įkelia rengėjas. Angliški pavadinimai - vertimas (paskelbti tik lietuviški), laukas redaguojamas. Mygtukas prideda pavadinimą į klausimo „Ar pridedami kiti priedai?“ sąrašą;
   pats įrankis nieko neprideda - ar tiekėjui bus perduodama neskelbtina informacija ar tvarkomi asmens duomenys, sprendžia žmogus.
   GP_SUTARTIES_PRIEDAI.siulomi(paslaugos) -> [{ id, lt, en }]; .html(q, laukas, o) -> mygtukai; .pridek(esamas, pavadinimas, eiluteje) -> tekstas */
(function (global) {
  "use strict";
  var SIULOMI = [
    { id: "ivt1", lt: "Informacijos valdymo tvarkos aprašas (vienašalė forma)", en: "Information management procedure (unilateral form)" },
    { id: "ivt2", lt: "Informacijos valdymo tvarkos aprašas (dvišalė forma)", en: "Information management procedure (bilateral form)" },
    { id: "adt", lt: "Susitarimas dėl asmens duomenų tvarkymo", en: "Agreement on personal data processing" }
  ];
  var KLAUSIMAS = /(^|_)(kiti|papildomi)_priedai$/;
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  // paslaugų sutarties formoje asmens duomenų tvarkymo sutartis jau yra (5 priedas) - antrą kartą nesiūloma
  function siulomi(paslaugos) { return SIULOMI.filter(function (x) { return !(paslaugos && x.id === "adt"); }); }
  function yra(tekstas, pav) { return String(tekstas || "").toLowerCase().indexOf(pav.toLowerCase()) >= 0; }
  function pridek(esamas, pav, eiluteje) {
    var t = String(esamas || "").replace(/[\s;.]+$/, "");
    return yra(t, pav) ? String(esamas) : t ? t + (eiluteje ? "; " : "\n") + pav : pav;
  }
  function html(q, tekstas, paslaugos) {
    if (!KLAUSIMAS.test(q.id)) return "";
    var id = "sf-" + q.id + "-siul", liko = siulomi(paslaugos).filter(function (x) { return !(q.reiksme === "taip" && yra(tekstas, x.lt)); });
    return '<div class="lk-priedai-f"><p class="lk-uz" id="' + id + '">Apsvarstykite: informacijos valdymo tvarkos aprašo vienašalė forma - kai tiekėjui bus perduodama neskelbtina pirkėjo informacija, dvišalė - kai ir pirkėjas gaus konfidencialią tiekėjo informaciją' +
      (paslaugos ? "; asmens duomenų tvarkymo sutartis formoje jau yra (5 priedas)" : ", susitarimas dėl asmens duomenų tvarkymo - kai tiekėjas tvarkys asmens duomenis pirkėjo vardu") +
      ". Šių formų G-Procure neturi - įkelkite jų failus 1 žingsnyje kaip priedus.</p>" +
      (liko.length ? '<div class="actions" role="group" aria-labelledby="' + id + '">' + liko.map(function (x) {
        return '<button type="button" class="sec lk-patv" data-sf-siul="' + esc(q.id) + ":" + x.id + '">Pridėti: ' + esc(x.lt) + "</button>"; }).join("") + "</div>" : "") + "</div>";
  }
  global.GP_SUTARTIES_PRIEDAI = { siulomi: siulomi, html: html, pridek: pridek };
})(typeof window !== "undefined" ? window : this);
