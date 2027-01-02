/* Pasiūlymo ir paraiškos pasirašymas per CVP IS (naudotojo sprendimas 2027-01-02: „Palikti CVP IS“).
   LITGRID SPS šablonuose dar reikalaujama pasiūlymo formą pasirašyti kvalifikuotu elektroniniu ar fiziniu parašu, o nuo 2026 m. pabaigos
   skelbiamose SPS vietoj to - „... atskirai pasirašyti ... nereikalaujama. ... įkėlimas ir pateikimas CVP IS priemonėmis yra laikomas jo
   pasirašymu.“ ir įgaliojimas, kai pateikia ne vadovas. Tekstai - iš paskelbtų SPS (LT ir EN). BPS keisti nereikia: jose „jei SPS nėra nurodyta
   kitaip“. Įstatymas pasirašyto pasiūlymo reikalauti leidžia, bet neįpareigoja (PĮ straipsnis dėl bendravimo ir keitimosi informacija, perskaitytas e-tar 2027-01-02).
   EBVPD, deklaracijų ir banko garantijos pasirašymas nekeičiamas. Kai pirkimas vykdomas el. paštu, kviečiančioji pusė šio failo nenaudoja.
   GP_PASIRASYMAS.keitimai -> [{ re, v(m) }] - pastraipos teksto pakeitimai; .cvpis(tekstas) -> pakeistas tekstas; .formai - dokumentų patikrai */
(function (global) {
  "use strict";
  var didz = function (s) { return s.charAt(0).toUpperCase() + s.slice(1); };
  // „Pirminio pasiūlymo“ -> įnagininkas „Pirminiu pasiūlymu“ (kartu su ...)
  var KUO = { "pasiūlymo": "pasiūlymu", "Pasiūlymo": "Pasiūlymu", "Pirminio": "Pirminiu", "Galutinio": "Galutiniu", "Paraiškos": "Paraiška" };
  var kuo = function (s) { return s.split(" ").map(function (z) { return KUO[z] || z; }).join(" "); };
  var DOK = "((?:(?:Pirminio|Galutinio) )?[Pp]asiūlymo|Paraiškos)", EN_DOK = "((?:Initial |Final )?Tender|Application)";
  var keitimai = [
    // SPS 7.2.1 ir kiti punktai: pasiūlymo ar paraiškos forma
    { re: new RegExp("Užpildytą ir (?:kvalifikuotu|saugiu) elektroniniu ar fiziniu parašu pasirašytą " + DOK + " formą[.;]?", "g"),
      v: function (m) {
        var par = m[1] === "Paraiškos";
        return "Tinkamai užpildytą " + m[1] + " formą. " + didz(m[1]) + " formos atskirai pasirašyti kvalifikuotu elektroniniu ar fiziniu parašu nereikalaujama. " +
          didz(m[1]) + " įkėlimas ir pateikimas CVP IS priemonėmis yra " + (par ? "prilyginamas jos pasirašymui" : "laikomas jo pasirašymu") + (/;$/.test(m[0]) ? ";" : ".");
      } },
    { re: new RegExp("(?:A|The) completed " + EN_DOK + " form, signed with a qualified electronic or physical signature[.;]?", "g"),
      v: function (m) {
        return "A duly completed " + m[1] + " form. The " + m[1] + " form is not required to be signed separately with a qualified electronic signature or a handwritten signature. " +
          "Uploading and submitting the " + m[1] + " via the CPP IS shall be deemed " + (m[1] === "Application" ? "equivalent to signing it" : "to constitute its signature") + (/;$/.test(m[0]) ? ";" : ".");
      } },
    // įgaliojimas: ne „pasirašo“, o „pateikia“ ne tiekėjo vadovas
    { re: new RegExp("Jei (?:(?:Pirminį |Galutinį )?[Pp]asiūlymą|Pasiūlymo formą|Paraišką) elektroniniu ar fiziniu parašu pasirašo Tiekėjo vadovo įgaliotas asmuo, prie " + DOK +
                     " turi būti pridėtas galiojantis rašytinis įgaliojimas arba kitas dokumentas, suteikiantis teisę pasirašyti ((?:Pirminį |Galutinį )?[Pp]asiūlymą|Paraišką)", "g"),
      v: function (m) {
        return "Jei " + m[2] + " CVP IS priemonėmis Tiekėjo vardu pateikia ne Tiekėjo vadovas, kartu su " + kuo(m[1]) +
          " turi būti pateiktas galiojantis rašytinis įgaliojimas arba kitas dokumentas, patvirtinantis šio asmens teisę veikti Tiekėjo vardu ir pateikti " + m[2];
      } },
    { re: new RegExp("If the " + EN_DOK + " is signed with an electronic or physical signature by Supplier['’]s authorized person, a valid written power of attorney or other document " +
                     "authorizing the signing of the (?:(?:Initial |Final )?Tender|Application) must be attached to the (?:(?:Initial |Final )?Tender|Application)", "g"),
      v: function (m) {
        return "If the " + m[1] + " is submitted on behalf of the Supplier via the CPP IS by a person other than the head of the Supplier, the " + m[1] +
          " must be accompanied by a valid written power of attorney or another document confirming that person’s authority to act on behalf of the Supplier and submit the " + m[1];
      } }
  ];
  function cvpis(t) { return keitimai.reduce(function (s, k) { return s.replace(k.re, function () { return k.v(arguments); }); }, String(t == null ? "" : t)); }
  /* Dokumentų patikrai: formos pastraipos su CVP IS redakcija, kai ji yra dokumente (kitaip naujausios LITGRID sąlygos ir pačių sugeneruoti failai
     būtų rodomi kaip nukrypę nuo formos); ps, dok - GP_PALYGINIMAS.pastraipos, norm - jos normalizavimas */
  function formai(ps, dok, norm) {
    return ps.map(function (x) {
      var t = cvpis(x.t);
      if (t === x.t) return x;
      var pr = norm(t).slice(0, 110);
      if (!dok.some(function (d) { return d.n.indexOf(pr) >= 0; })) return x;
      var y = {}; for (var k in x) y[k] = x[k];
      y.t = t; y.n = norm(t); return y;
    });
  }
  global.GP_PASIRASYMAS = { keitimai: keitimai, cvpis: cvpis, formai: formai };
})(typeof window !== "undefined" ? window : this);
