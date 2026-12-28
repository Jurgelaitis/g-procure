/* ============================================================================
 * G-Procure  PP-plan/ilga-gamyba.js   (window.GP_ILGA_GAMYBA)
 *
 * Ilgos gamybos įranga plane (2026-12-28, naudotojo užduotis): ar tarp sutarties datos ir dienos, kai įrangos reikia, telpa terminas,
 * kurį nurodo ENTSO-E ataskaita. Tai paskelbtas faktas ir datų atimtis, ne prognozė ir ne tikimybinis grafikas; DI nenaudojama.
 *
 *   GP_ILGA_GAMYBA.rask(pirkimas)                      -> { id, pav, men, tekstas, psl, tikra } arba null
 *   GP_ILGA_GAMYBA.pastaba(pirkimas, sutartis, reikia) -> { sev, trumpai, msg, ka, saltinis } arba null (datos - Date arba null)
 *
 * TAISYKLĖS: tik prekės ir darbai, tik pagal pirkimo pavadinimą (BVPŽ - papildomas požymis), remontas, dalys ir matavimo transformatoriai -
 * ne. Transformatoriaus ar jungtuvo dalis (įvadai, siurbliai, pavaros) - ne pati įranga (pilotas 2026-12-28); „transformatorius su įvadais“ - įranga.
 * Šunto reaktoriams ataskaita termino nenurodo - tai pasakoma, skaičius neišgalvojamas. Terminai galioja 245-420 kV įrangai: mažesnė įtampa pavadinime - nerodoma, įtampa nenurodyta - tik informacija, ne „Patikrinkite“.
 * Ataskaita nenurodo, nuo kada terminas skaičiuojamas - tai pasakoma. Atsiradus naujai ataskaitai, keičiami TIPAI ir SALTINIS kartu.
 * ========================================================================== */
(function (global) {
  "use strict";

  var SALTINIS = { pav: "ENTSO-E investicijų ir tiekimo grandinės vertinimo ataskaita, 2026-10-30", tikrinta: "2026-12-28",
    url: "https://eepublicdownloads.blob.core.windows.net/public-cdn-container/clean-documents/Publications/Position%20papers%20and%20reports/2026/entso-e_report_investment_supply_chain_assessment_2026_261030.pdf" };
  // men - trumpiausias ataskaitoje nurodytas terminas mėnesiais (null - skaičiaus, kurį būtų galima atimti, nėra); psl - ataskaitos puslapis
  var TIPAI = [
    { id: "hvdc-transformatorius", re: /(?=.*(?:hvdc|aukšt\p{L}* įtampos nuolatinės srovės))(?=.*transformator)/u, pav: "HVDC keitiklių stočių transformatoriai", men: 48, tekstas: "paprastai 48-60 mėn. nuo užsakymo iki pristatymo", psl: 26 },
    { id: "hvdc-kabelis", re: /(?=.*(?:hvdc|aukšt\p{L}* įtampos nuolatinės srovės))(?=.*kabel)/u, pav: "HVDC kabeliai", men: null, tekstas: "kai kurie terminai viršija 5 metus, gamintojai nurodo esantys užsakyti iki 2030 m.", psl: 21 },
    { id: "hvdc-stotis", re: /(?=.*(?:hvdc|aukšt\p{L}* įtampos nuolatinės srovės))(?=.*(?:keitikl|stot))/u, pav: "HVDC keitiklių stotys", men: null, tekstas: "daugelyje projektų laukiama ilgiau kaip 7 metus", psl: 6 },
    { id: "fazes", re: /fazės (?:sukimo|poslinkio|keitimo|kampo)|fazę (?:sukan|keičian)|phase[- ]shift/, pav: "fazės sukimo transformatoriai", men: 48, tekstas: "daugiau kaip 4 metai", psl: 16 },
    { id: "statcom", re: /statcom|statin\p{L}* sinchronin\p{L}* kompensator/u, pav: "didelės galios STATCOM įrenginiai", men: 36, tekstas: "bent 36 mėn.", psl: 25 },
    { id: "transformatorius", re: /transformator(?!\p{L}*\s+pastot)/u, pav: "245-420 kV galios transformatoriai", men: 36, tekstas: "paprastai bent 36 mėn.", psl: 16, itampa: true },
    { id: "jungtuvas", re: /jungtuv/, pav: "245-420 kV jungtuvai", men: 18, tekstas: "paprastai 18-24 mėn.", psl: 13, itampa: true },
    { id: "reaktorius", re: /(?=.*(?:šunt|kompensav))(?=.*reaktor)/u, pav: "šunto reaktoriai", men: null, be: true, tekstas: "gamybos terminas nenurodytas, bet iki 2035 m. planuojama daugiau kaip 1 017 naujų alyvinių šunto reaktorių, daugiausia - 2030 m.", psl: 16 }
  ];
  var NE = /alyv|remont|priežiūr|bandym|diagnosti|atsargin|\bdal(?:ys|ių)(?!\p{L})|matavimo|srovės transformator|įtampos transformator|savųjų reikmių|nuom|projektavim|demontav|utiliz/u;

  var DALIS = /įvad|siurbl|pavar|perjungikl|aušin|\brel(?:ė|in)|apsaug|stebėsen/u;

  function itampa(t) {   // didžiausia pavadinime nurodyta įtampa kV; null - nenurodyta
    var m, max = null, re = /(\d+(?:[.,]\d+)?(?:\s*[\/-]\s*\d+(?:[.,]\d+)?)*)\s*kv(?!\p{L})/gu;
    while ((m = re.exec(t))) m[1].split(/[\/-]/).forEach(function (x) { var n = parseFloat(x.replace(",", ".")); if (n > (max || 0)) max = n; });
    return max;
  }
  function rask(p) {
    var t = String((p && p.objektas) || "").toLowerCase().replace(/\s+/g, " "), r = String((p && p.rusis) || "").toLowerCase();
    if (!t || /^paslaug/.test(r)) return null;
    // „nuolatinės srovės transformatorius“ - ne matavimo srovės transformatorius
    if (NE.test(t.replace(/nuolatinės srovės/g, "hvdc"))) return null;
    if (DALIS.test(t.replace(/(?:^|\s)su\s.*$/, ""))) return null;
    for (var i = 0; i < TIPAI.length; i++) {
      var x = TIPAI[i];
      if (!x.re.test(t)) continue;
      var kv = x.itampa ? itampa(t) : null;
      if (x.itampa && kv !== null && kv < 245) return null;
      // Be įtampos - tik kai pats pavadinimas ar BVPŽ rodo galios įrangą (ne buitinį transformatorių)
      if (x.id === "transformatorius" && kv === null && !/galios|autotransformator/.test(t) && !/^3117[014]/.test(String(p.bvpz || ""))) return null;
      return { id: x.id, pav: x.pav, men: x.men, tekstas: x.tekstas, be: !!x.be, psl: x.psl, tikra: !x.itampa || kv !== null };
    }
    return null;
  }
  function plius(d, men) {   // mėnesio pabaiga neperšoka: 08-31 + 6 mėn. = 02-28
    var x = new Date(d.getFullYear(), d.getMonth() + men, 1), pask = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate();
    x.setDate(Math.min(d.getDate(), pask)); return x;
  }
  function iso(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }

  function pastaba(p, sutartis, reikia) {
    var t = rask(p); if (!t) return null;
    var msg = "Ilgos gamybos įranga (" + t.pav + "): ENTSO-E ataskaitoje " + (t.be ? "" : "nurodytas terminas - ") + t.tekstas + " (" + t.psl + " psl.).";
    if (!t.tikra) msg += " Įtampa pavadinime nenurodyta - terminas tinka tik 245-420 kV įrangai.";
    var o = { sev: "info", trumpai: null, msg: msg, ka: "Tikrą terminą patikslinkite rinkos konsultacijoje.", saltinis: SALTINIS };
    if (t.men === null) return o;
    if (sutartis && reikia) {
      if (plius(sutartis, t.men) > reikia) {
        o.msg += " Nuo sutarties datos (" + iso(sutartis) + ") iki dienos, kai įrangos reikia (" + iso(reikia) + "), tiek laiko nėra: " + t.men + " mėn. po sutarties - " + iso(plius(sutartis, t.men)) + ".";
        o.ka = "Kad " + t.men + " mėn. tilptų, sutarties reikėtų iki " + iso(plius(reikia, -t.men)) + ". Patikrinkite datas arba terminą patikslinkite rinkos konsultacijoje.";
        if (t.tikra) { o.sev = "warn"; o.trumpai = "Iki reikalingos datos mažiau laiko, nei ENTSO-E nurodo įrangai pagaminti"; }
      } else o.msg += " Nuo sutarties datos (" + iso(sutartis) + ") iki dienos, kai įrangos reikia (" + iso(reikia) + "), šis terminas telpa.";
    } else if (sutartis) {
      o.msg += " " + t.men + " mėn. po sutarties datos (" + iso(sutartis) + ") - " + iso(plius(sutartis, t.men)) + ".";
      o.ka = "Įrašykite, iki kada įrangos reikia (laukas „Reikalinga iki“), - įrankis palygins datas.";
    } else o.ka = "Įrašykite sutarties datą ir „Reikalinga iki“ - įrankis palygins datas.";
    o.msg += " Nuo kada skaičiuojamas terminas, ataskaita ne visur nurodo - čia skaičiuojama nuo sutarties datos.";
    return o;
  }

  global.GP_ILGA_GAMYBA = { rask: rask, pastaba: pastaba, TIPAI: TIPAI, SALTINIS: SALTINIS };
})(typeof window !== "undefined" ? window : this);
