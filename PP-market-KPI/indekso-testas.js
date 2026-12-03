/* ============================================================================
 * PP-market-KPI  indekso-testas.js   (window.GP_INDEKSO_TESTAS)
 * ----------------------------------------------------------------------------
 * Indekso testas (2026-12-03, naudotojo sprendimas): prieš įrašant kainos peržiūros sąlygą patikrinama, kaip pasirinktas indeksas būtų
 * veikęs praeityje - kada ir kiek būtų keista sutarties kaina. Be DI ir be serverio: viešos Valstybės duomenų agentūros reikšmės
 * gaunamos tiesiai iš naršyklės (osp.js), siunčiamas tik duomenų rinkinio kodas ir metai. Testas rodo praeitį, o ne prognozę.
 *
 * SKAIČIAVIMAS (skaiciuok) - kaip LITGRID sutarčių formose ir VPT tipinių sąlygų 5.3.3 p.:
 *   k = (Ind_naujas - Ind_pradžia) / Ind_pradžia x 100;  a1 = a x (1 + k / 100);  keičiama visu k, ne tik ribą viršijančia dalimi.
 *   Peržiūra galima, kai nuo pradžios (vėliau - nuo paskutinio perskaičiavimo) praėjo `tarpas` mėnesių ir pokytis - augimas ar kritimas -
 *   peržengė ribą; tada nauja pradžia - to mėnesio indeksas. Laikoma, kad šalys pasinaudoja pirma proga.
 *   `paleidiklis` - kitas indeksas, kurio pokytis lemia, ar perskaičiuojama (LITGRID rangos formos: lemia Bendras Indeksas „Visos statybos
 *   sąnaudos“, o kaina keičiama pagal Konkretų Indeksą, nesvarbu, kiek pakito jis pats).
 *   Mėnesiai skaičiuojami pagal indekso reikšmės mėnesį; susitarimas būtų sudarytas vėliau, kai reikšmė paskelbta.
 * Būsena - tik atmintyje (nieko nesaugoma); į pirkimo kortelę įrašoma tik žmogui pažymėjus ir paspaudus.
 * ==========================================================================*/
(function (global) {
  "use strict";

  /* ---------- Skaičiavimas (grynos funkcijos) ---------- */

  // "2024-10", "2024-10-15", "2024M10" -> "2024-10"; kita - null (naršyklėse be mėnesio lauko žmogus rašo tekstu)
  function menuo(s) {
    var m = /^(\d{4})[-M.\/](\d{1,2})(?:[-.\/]\d{1,2})?$/.exec(String(s == null ? "" : s).trim());
    if (!m || +m[1] < 2000 || +m[1] > 2100 || +m[2] < 1 || +m[2] > 12) return null;
    return m[1] + "-" + ("0" + (+m[2])).slice(-2);
  }
  function tarp(a, b) { return (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5) - +a.slice(5)); }
  function pridek(m, n) {
    var x = +m.slice(0, 4) * 12 + (+m.slice(5) - 1) + n;
    return Math.floor(x / 12) + "-" + ("0" + (x % 12 + 1)).slice(-2);
  }
  // Ketvirtinio indekso reikšmė laikoma prie paskutinio ketvirčio mėnesio
  function ketvircioPabaiga(m) { return m.slice(0, 5) + ("0" + (Math.ceil(+m.slice(5) / 3) * 3)).slice(-2); }

  /* reiksmes - { "2024-10": 126.9 }; o - { nuo, iki, riba, tarpas, nemaziau, ketvirtinis, paleidiklis }.
     { ok: true, nuo, iki, pokytis, perskaiciavimai: [{ menuo, k, paleido }], kaina (daugiklis), likutis, eilute: [[mėnuo, reikšmė]] }
     arba { ok: false, kodel: "pradzia" | "pabaiga", pirmas, paskutinis }. */
  function skaiciuok(reiksmes, o) {
    var men = Object.keys(reiksmes || {}).sort(), lem = o.paleidiklis || reiksmes;
    var nuo = o.ketvirtinis ? ketvircioPabaiga(o.nuo) : o.nuo;
    var bl = { ok: false, pirmas: men[0] || null, paskutinis: men[men.length - 1] || null };
    if (!(reiksmes[nuo] > 0) || !(lem[nuo] > 0)) { bl.kodel = "pradzia"; return bl; }
    var eil = men.filter(function (m) { return m >= nuo && m <= o.iki; });
    if (eil.length < 2) { bl.kodel = "pabaiga"; return bl; }
    var bazes = nuo, kaina = 1, per = [];
    eil.forEach(function (m) {
      if (m === nuo || tarp(bazes, m) < o.tarpas || !(lem[m] > 0)) return;
      var d = (lem[m] / lem[bazes] - 1) * 100, dyd = Math.abs(d);
      // 1e-9 - kad 5 % pokytis dėl dvejetainės trupmenos nevirstų 4,999999 ar 5,000001
      if (o.nemaziau ? dyd < o.riba - 1e-9 : dyd <= o.riba + 1e-9) return;
      var k = (reiksmes[m] / reiksmes[bazes] - 1) * 100;
      per.push({ menuo: m, k: k, paleido: d });
      kaina *= 1 + k / 100;
      bazes = m;
    });
    var pask = eil[eil.length - 1];
    return { ok: true, trumpas: tarp(nuo, pask) < o.tarpas, nuo: nuo, iki: pask, pokytis: (reiksmes[pask] / reiksmes[nuo] - 1) * 100, perskaiciavimai: per, kaina: kaina,
      likutis: (reiksmes[pask] / reiksmes[bazes] - 1) * 100, eilute: eil.map(function (m) { return [m, reiksmes[m]]; }) };
  }

  /* ---------- Tekstai ---------- */
  var T = {
    lt: {
      pav: "Indekso testas", sub: "kaip pagal indeksą būtų keitusis sutarties kaina",
      p: "Įrankis paima viešus Valstybės duomenų agentūros skaičius ir parodo, kada ir kiek būtų keista kaina. Testas rodo praeitį, o ne prognozę.",
      indeksai: "Kuriuos indeksus tikrinti", nuo: "Nuo (mėnuo)", iki: "Iki (mėnuo)", pvz: "pvz., 2024-10",
      riba: "Kaina keičiama, kai indeksas pakinta", daugiau: "daugiau kaip", nemaziau: "ne mažiau kaip", ribaProc: "Riba, %",
      tarpas: "Ne dažniau kaip kas (mėn.)",
      lemia: "Kurio indekso pokytis lemia perskaičiavimą", lemiaPats: "paties tikrinamo indekso",
      lemiaBendras: "statybos sąnaudų indekso „Visos statybos sąnaudos“ (LITGRID rangos sutartys)",
      kilmeLitgrid: "Siūloma 5 % ir 6 mėn., kaip LITGRID sutarčių formose. VPT tipinėse sąlygose - 12 mėn.",
      kilmeKita: "Siūloma 5 % ir 12 mėn., kaip formuluotėse aukščiau.",
      zaliavos: "Metalų ir kitų žaliavų kainos čia netikrinamos: {sarasas}.",
      tikrinti: "Tikrinti", gauna: "Gaunami Valstybės duomenų agentūros duomenys...",
      kIndeksai: "Pažymėkite bent vieną indeksą.", kNuo: "Įrašykite pradžios mėnesį, pvz., 2024-10.", kIki: "Įrašykite pabaigos mėnesį, pvz., 2026-10.",
      kEile: "Pabaigos mėnuo turi būti vėlesnis už pradžios.", kRiba: "Riba - skaičius, didesnis už 0 ir ne didesnis kaip 100.", kTarpas: "Mėnesių skaičius - sveikas, nuo 1 iki 60.",
      thIndeksas: "Indeksas", thPokytis: "Indeksas pakito", thKada: "Kaina būtų keista", thKaina: "100 000 EUR taptų", thIrasyti: "Į kortelę",
      nekarto: "Nė karto", trumpas: "Laikotarpis trumpesnis už {n} mėn., todėl kaina dar negalėjo būti keista", isvTrumpas: "Laikotarpis per trumpas: kaina gali būti keista ne anksčiau kaip po {n} mėn.", skirtingi: "Indeksų laikotarpiai skirtingi (žr. lentelę), todėl palyginimas apytikslis.", arti: "Riba lyginama su neapvalintu pokyčiu.", reiksmes: "indekso reikšmė {a} ({nuo}) ir {b} ({iki})", data: "Testo data: {d}.", org: "Pirkimo vykdytojas: {o}.", kartai: ["kartą", "kartus", "kartų"], likutis: "dar neįskaičiuota {v}", laikotarpis: "nuo {nuo} iki {iki}",
      ketv: "skelbiamas kas ketvirtį", irasyti: "Įrašyti į kortelę: {pav}",
      eilPradzia: "{men} reikšmės šaltinyje nėra. Gautos reikšmės - nuo {pirmas} iki {paskutinis}.", eilVelu: "{men} reikšmė dar nepaskelbta. Naujausia - {paskutinis}.",
      eilPabaiga: "Šiam laikotarpiui per mažai reikšmių. Naujausia - {paskutinis}.",
      eilRysys: "Nepavyko gauti: nėra ryšio su statistikos portalu.", eilSaltinis: "Nepavyko gauti: statistikos portalas reikšmių nepateikė.",
      eilLemia: "Nepavyko gauti indekso „Visos statybos sąnaudos“, kuris lemia perskaičiavimą.",
      dalis: "Dalies duomenų gauti nepavyko - priežastis lentelėje.", visi: "Duomenų gauti nepavyko.", gauta: "Gauta. Rezultatas - lentelėje.", beRez: "Duomenys gauti, bet rezultato nėra - priežastis lentelėje.",
      pastaba: "Skaičiuojama, kad šalys kainą keičia pirma proga. Mėnuo - indekso reikšmės mėnuo; susitarimas būtų sudarytas vėliau, kai reikšmė paskelbta. Nauja kaina taikoma tik dar neišpirktai sutarties daliai.",
      saltinis: "Šaltinis: Valstybės duomenų agentūra, Oficialiosios statistikos portalas.",
      kortele: "Įrašyti pažymėtus į kortelę", kNepazymeta: "Lentelėje pažymėkite, kurį indeksą įrašyti.",
      beKorteles: "Kortelė nepasirinkta - pasirinkite ją puslapio viršuje, tada indeksą bus galima įrašyti.",
      kitas: "Apžvalga sudaryta pirkimui „{pav}“, o pasirinkta kortelė - „{kort}“. Įrašyti indeksą į šią kortelę?", taip: "Įrašyti vis tiek", ne: "Neįrašyti",
      irasyta: "Indeksas įrašytas į kortelę „{pav}“.", neirasyta: "Nepavyko įrašyti į kortelę: {kodel}", kopija: "Kopijuoti rezultatą", nukopijuota: "Rezultatas nukopijuotas", nekopijuota: "Nukopijuoti nepavyko",
      isvNera: "Nė pagal vieną indeksą kaina nebūtų keista.", isvVienas: "Pagal šį indeksą kaina būtų pasikeitusi {v}.",
      isv: "Labiausiai kaina būtų pasikeitusi pagal „{d}“ ({dv}), mažiausiai - pagal „{m}“ ({mv}).", isvLygu: "Pagal visus indeksus kaina būtų pasikeitusi vienodai: {v}.",
      pasenes: "Pakeitėte sąlygas - paspauskite „Tikrinti“, kad rezultatas atsinaujintų.", pasenesNe: "Rezultatas sudarytas pagal ankstesnes sąlygas. Paspauskite „Tikrinti“, tada jį bus galima įrašyti ar kopijuoti.", kurti: "Sukurti pirkimo kortelę"
    },
    en: {
      pav: "Index test", sub: "how the contract price would have changed under the index",
      p: "The tool takes public figures of the State Data Agency and shows when and by how much the price would have changed. The test shows the past; it is not a forecast.",
      indeksai: "Which indices to test", nuo: "From (month)", iki: "To (month)", pvz: "e.g. 2024-10",
      riba: "The price changes when the index moves by", daugiau: "more than", nemaziau: "at least", ribaProc: "Threshold, %",
      tarpas: "Not more often than every (months)",
      lemia: "Which index triggers the recalculation", lemiaPats: "the tested index itself",
      lemiaBendras: "the construction cost index “All construction costs” (LITGRID works contracts)",
      kilmeLitgrid: "Suggested: 5 % and 6 months, as in LITGRID contract forms. The standard terms of the Public Procurement Office use 12 months.",
      kilmeKita: "Suggested: 5 % and 12 months, as in the wording above.",
      zaliavos: "Prices of metals and other raw materials are not tested here: {sarasas}.",
      tikrinti: "Run the test", gauna: "Fetching data of the State Data Agency...",
      kIndeksai: "Select at least one index.", kNuo: "Enter the first month, e.g. 2024-10.", kIki: "Enter the last month, e.g. 2026-10.",
      kEile: "The last month must be later than the first one.", kRiba: "The threshold is a number above 0 and up to 100.", kTarpas: "The number of months is a whole number from 1 to 60.",
      thIndeksas: "Index", thPokytis: "Index change", thKada: "Price would have changed", thKaina: "EUR 100,000 would become", thIrasyti: "To the card",
      nekarto: "Never", trumpas: "The period is shorter than {n} months, so the price could not have changed yet", isvTrumpas: "The period is too short: the price can change no earlier than after {n} months.", skirtingi: "The indices cover different periods (see the table), so the comparison is approximate.", arti: "The threshold is compared with the unrounded change.", reiksmes: "index value {a} ({nuo}) and {b} ({iki})", data: "Test date: {d}.", org: "Contracting entity: {o}.", kartai: ["time", "times", "times"], likutis: "{v} not yet included", laikotarpis: "from {nuo} to {iki}",
      ketv: "published quarterly", irasyti: "Save to the card: {pav}",
      eilPradzia: "The source has no value for {men}. Values received - from {pirmas} to {paskutinis}.", eilVelu: "The value for {men} is not published yet. The latest one is {paskutinis}.",
      eilPabaiga: "Too few values for this period. The latest one is {paskutinis}.",
      eilRysys: "Could not fetch: no connection to the statistics portal.", eilSaltinis: "Could not fetch: the statistics portal returned no values.",
      eilLemia: "Could not fetch the index “All construction costs” that triggers the recalculation.",
      dalis: "Some data could not be fetched - see the reason in the table.", visi: "The data could not be fetched.", gauta: "Done. The result is in the table.", beRez: "The data was received, but there is no result - see the reason in the table.",
      pastaba: "It is assumed that the parties change the price at the first opportunity. The month is the month of the index value; the agreement would be signed later, once the value is published. The new price applies only to the part of the contract not yet performed.",
      saltinis: "Source: State Data Agency, Official Statistics Portal.",
      kortele: "Save the selected ones to the card", kNepazymeta: "In the table, select the index to save.",
      beKorteles: "No card selected - select one at the top of the page to save the index.",
      kitas: "The overview was prepared for the procurement “{pav}”, while the selected card is “{kort}”. Save the index to this card?", taip: "Save anyway", ne: "Do not save",
      irasyta: "The index was saved to the card “{pav}”.", neirasyta: "Could not save to the card: {kodel}", kopija: "Copy the result", nukopijuota: "Result copied", nekopijuota: "Could not copy",
      isvNera: "The price would not have changed under any of the indices.", isvVienas: "Under this index the price would have changed by {v}.",
      isv: "The price would have changed most under “{d}” ({dv}) and least under “{m}” ({mv}).", isvLygu: "Under all indices the price would have changed equally: {v}.",
      pasenes: "You changed the conditions - press “Run the test” to update the result.", pasenesNe: "The result was made with the previous conditions. Press “Run the test” first, then save or copy it.", kurti: "Create procurement card"
    }
  };
  // Pavadinimai teste - pagal pjūvį, kad giminingi indeksai skirtųsi iš karto (skydelyje „SSKI (bendras)“ - tai inžineriniai statiniai)
  var PAV = {
    sski_visos: { lt: "Statybos sąnaudos: visos", en: "Construction costs: all" },
    sski: { lt: "Statybos sąnaudos: inžineriniai statiniai", en: "Construction costs: civil engineering works" },
    sski_du: { lt: "Statybos sąnaudos: darbo užmokestis ir pridėtinės išlaidos", en: "Construction costs: labour and overheads" },
    sski_med: { lt: "Statybos sąnaudos: medžiagos ir gaminiai", en: "Construction costs: materials and products" },
    sski_mas: { lt: "Statybos sąnaudos: mašinos ir mechanizmai", en: "Construction costs: machinery" },
    gki: { lt: "Gamintojų kainos: visa pramonė (su naftos produktais)", en: "Producer prices: all industry (with oil products)" },
    gki_be_naftos: { lt: "Gamintojų kainos: pramonė be naftos produktų", en: "Producer prices: industry without oil products" },
    gki_elektros: { lt: "Gamintojų kainos: elektros įranga", en: "Producer prices: electrical equipment" },
    gki_elektronikos: { lt: "Gamintojų kainos: kompiuteriai ir elektronika", en: "Producer prices: computers and electronics" },
    vki: { lt: "Vartotojų kainos: visos prekės ir paslaugos", en: "Consumer prices: all goods and services" },
    vmdu: { lt: "Vidutinis darbo užmokestis šalyje", en: "Average earnings in the country" },
    pki_viso: { lt: "Paslaugų kainos: visos", en: "Services prices: all" },
    pki_inz: { lt: "Paslaugų kainos: architektūra, inžinerija, techninis tikrinimas", en: "Services prices: architecture, engineering, technical testing" },
    pki_it: { lt: "Paslaugų kainos: kompiuterių programavimas ir konsultacijos", en: "Services prices: computer programming and consultancy" }
  };
  var RAKTAS = "pp-market-kpi:indekso-testas:pasirinkta";     // kortelėje - vienas įrašas; įrašius iš naujo, pakeičiamas

  function daugis(n, f, kalba) {
    if (kalba === "en") return n === 1 ? f[0] : f[1];
    var d = n % 10, s = n % 100;
    return d === 1 && s !== 11 ? f[0] : (d >= 2 && d <= 9 && (s < 11 || s > 19) ? f[1] : f[2]);
  }

  /* Kurie indeksai siūlomi: indeksavimo modelio kandidatai (pažymėti) ir šiai rūšiai artimi papildomi (nepažymėti).
     kandidatai - modelio sąrašas (metricId arba null - paslaugų kainų indeksai). */
  // Paslaugų profiliai, kurių veiklos rūšis turi savo paslaugų kainų indeksą (2026-12-03): jis pažymimas kartu su bendru
  var SAVA_RUSIS = { programine: "pki_it", it_iranga: "pki_it", projektavimas: "pki_inz" };
  function siulomi(kandidatai, rusis, profilis) {
    var pazymeti = [], kiti = [], zaliavos = [];
    (kandidatai || []).forEach(function (k) {
      if (!k.osp) zaliavos.push(k);
      else if (!k.metricId) {
        if (Object.prototype.hasOwnProperty.call(SAVA_RUSIS, profilis)) pazymeti.push(SAVA_RUSIS[profilis]);
        pazymeti.push("pki_viso"); kiti.push("pki_inz", "pki_it");
      }
      else { pazymeti.push(k.metricId); if (k.metricId === "gki") kiti.push("gki_be_naftos", "gki_elektros", "gki_elektronikos"); }
    });
    // Tik prie statybos sąnaudų indeksų: profiliuose, kur darbams siūlomas VMDU (pvz., programinė įranga), SSKI šalia nesiūlomas - tas pats kaštas du kartus
    if (rusis === "darbai" && pazymeti.indexOf("sski") >= 0) pazymeti.unshift("sski_visos");
    if (rusis === "paslaugos") kiti.push("sski_du");           // LITGRID projektavimo sutartyse - statybos darbo užmokesčio indeksas
    var visi = pazymeti.concat(kiti).filter(function (id, i, a) { return a.indexOf(id) === i; });
    return { visi: visi, pazymeti: pazymeti.filter(function (id, i, a) { return a.indexOf(id) === i; }), zaliavos: zaliavos };
  }

  /* ---------- Langas ----------
     ap (iš skydelio): { kalba(), esc, proc(v), suma(v), indPav(id), siandien(), pranesk(t), vienodas(a, b), kortele() -> { pasirinkta(), atnaujink() } | null } */
  var AP = null, B = null;
  function k() { return T[AP.kalba() === "en" ? "en" : "lt"]; }
  function tx(id, kint) { return String(k()[id]).replace(/\{(\w+)\}/g, function (v, r) { return kint && kint[r] != null ? kint[r] : v; }); }
  function pav(id) { return PAV[id] ? PAV[id][AP.kalba() === "en" ? "en" : "lt"] : AP.indPav(id); }

  /* Nauja apžvalga (kitas pirkimas, profilis ar rūšis) - nauji pradiniai pasirinkimai; tos pačios apžvalgos perpiešimas (kalba, kortelė) - ne. */
  function paruosk(o) {
    var zyma = [o.pirkimas, o.profilis, o.rusis, o.org].join("|");
    if (B && B.zyma === zyma) { B.o = o; return; }
    var s = siulomi(o.kandidatai, o.rusis, o.profilis), litgrid = o.org === "litgrid", iki = AP.siandien().slice(0, 7);
    B = { zyma: zyma, o: o, visi: s.visi, ids: s.pazymeti.slice(), zaliavos: s.zaliavos, litgrid: litgrid, nuo: pridek(iki, -36), iki: iki, riba: "5", tarpas: litgrid ? "6" : "12",
      nemaziau: litgrid && o.rusis === "darbai", bendras: litgrid && s.visi.indexOf("sski_visos") >= 0, atverta: false, rez: null, su: null, irasyti: {}, pasenes: false };
  }

  function laukas(id, vardas, reiksme, papild) {
    return '<label class="it-l" for="' + id + '"><span>' + AP.esc(vardas) + '</span><input id="' + id + '" data-veiksmas-input="itLaukas" value="' + AP.esc(reiksme) + '" autocomplete="off" ' + papild + "></label>";
  }
  function html(o) {
    paruosk(o);
    if (!B.visi.length) return "";
    var e = AP.esc;
    return '<details class="it" id="itBlokas" data-veiksmas-toggle="itAtverta"' + (B.atverta ? " open" : "") + ">" +
      '<summary><span class="it-h">' + e(tx("pav")) + "<small>" + e(tx("sub")) + '</small></span><span class="fv-chev" aria-hidden="true">&#9660;</span></summary>' +
      '<div class="it-v"><p class="fv-p">' + e(tx("p")) + "</p>" +
      '<fieldset class="it-ind"><legend>' + e(tx("indeksai")) + "</legend>" + B.visi.map(function (id) {
        var a = global.GP_OSP.testoAprasas(id);
        return '<label><input type="checkbox" data-veiksmas-change="itIndeksas" data-id="' + e(id) + '"' + (B.ids.indexOf(id) >= 0 ? " checked" : "") + "><span>" + e(pav(id)) +
          "<small>" + e(a.kodas + (a.daznis === "ketvirtinis" ? ", " + tx("ketv") : "")) + "</small></span></label>";
      }).join("") + "</fieldset>" +
      (B.zaliavos.length ? '<p class="fv-note">' + e(tx("zaliavos", { sarasas: B.zaliavos.map(function (z) { return AP.indPav(z.metricId); }).join(", ") })) + "</p>" : "") +
      '<div class="it-f">' + laukas("itNuo", tx("nuo"), B.nuo, 'type="month" placeholder="' + e(tx("pvz")) + '"') + laukas("itIki", tx("iki"), B.iki, 'type="month" placeholder="' + e(tx("pvz")) + '"') +
      '<div class="it-l it-riba"><label for="itNemaziau">' + e(tx("riba")) + '</label><div><select id="itNemaziau" data-veiksmas-change="itLaukas"><option value="">' + e(tx("daugiau")) + '</option><option value="1"' + (B.nemaziau ? " selected" : "") + ">" + e(tx("nemaziau")) +
      '</option></select><input id="itRiba" aria-label="' + e(tx("ribaProc")) + '" inputmode="decimal" data-veiksmas-input="itLaukas" autocomplete="off" value="' + e(B.riba) + '"><span aria-hidden="true">%</span></div></div>' +
      laukas("itTarpas", tx("tarpas"), B.tarpas, 'inputmode="numeric"') +
      (B.litgrid && B.visi.indexOf("sski_visos") >= 0 ? '<label class="it-l it-pl" for="itBendras"><span>' + e(tx("lemia")) + '</span><select id="itBendras" data-veiksmas-change="itLaukas"><option value="">' + e(tx("lemiaPats")) + '</option><option value="1"' + (B.bendras ? " selected" : "") + ">" + e(tx("lemiaBendras")) + "</option></select></label>" : "") +
      "</div>" + '<p class="fv-note">' + e(tx(B.litgrid ? "kilmeLitgrid" : "kilmeKita")) + "</p>" +
      '<div class="it-foot"><button type="button" class="btn primary" id="itTikrinti" data-veiksmas="itTikrinti">' + e(tx("tikrinti")) + "</button></div>" +
      '<div id="itBusena" hidden></div><div id="itRez">' + rezHtml() + "</div></div></details>";
  }

  /* Maža linija: indeksas per laikotarpį, taškai - perskaičiavimai (tas pats pasakyta tekstu, todėl ekrano skaitytuvui nerodoma) */
  function linija(r) {
    var W = 132, H = 34, n = r.eilute.length, v = r.eilute.map(function (x) { return x[1]; }), min = Math.min.apply(null, v), max = Math.max.apply(null, v), d = max - min || 1;
    var tsk = r.eilute.map(function (x, i) { return [3 + i * (W - 6) / (n - 1), H - 5 - (x[1] - min) / d * (H - 10)]; });
    var zym = {}; r.perskaiciavimai.forEach(function (p) { zym[p.menuo] = 1; });
    return '<svg class="it-svg" viewBox="0 0 ' + W + " " + H + '" width="' + W + '" height="' + H + '" aria-hidden="true"><polyline points="' + tsk.map(function (p) { return p[0].toFixed(1) + "," + p[1].toFixed(1); }).join(" ") + '"/>' +
      tsk.map(function (p, i) { return zym[r.eilute[i][0]] ? '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3.5"/>' : ""; }).join("") + "</svg>";
  }
  // Pokytis, kurį suapvalinus iki vieno skaitmens ribos nebesimato (5,009 % prie 5 %), rodomas dviem skaitmenimis
  function arti(v) { return !!B.su && Math.abs(Math.abs(v) - B.su.riba) < 0.05 && Math.abs(v) !== B.su.riba; }
  function pokytis(v, kalba) { return AP.proc(v, kalba, arti(v) ? 2 : 1); }
  function kadaTekstas(r) {
    var n = r.perskaiciavimai.length;
    if (r.trumpas) return tx("trumpas", { n: B.su.tarpas });
    if (!n) return tx("nekarto");
    return n + " " + daugis(n, k().kartai, AP.kalba()) + ": " + r.perskaiciavimai.map(function (p) { return p.menuo + " (" + pokytis(p.k) + ")"; }).join(", ");
  }
  function klaidosTekstas(x, s) {
    if (x.kodel === "pradzia" && x.paskutinis && (x.men || s.nuo) > x.paskutinis) return tx("eilVelu", { men: x.men || s.nuo, paskutinis: x.paskutinis });
    if (x.kodel === "pradzia") return tx("eilPradzia", { men: x.men || s.nuo, pirmas: x.pirmas || "-", paskutinis: x.paskutinis || "-" });
    if (x.kodel === "pabaiga") return tx("eilPabaiga", { paskutinis: x.paskutinis || "-" });
    if (x.rusis === "lemia") return tx("eilLemia");
    return tx(x.rusis === "rysys" ? "eilRysys" : "eilSaltinis");
  }
  /* Vienas sakinys prieš lentelę: kas labiausiai ir kas mažiausiai */
  function isvada() {
    var x = B.rez.filter(function (r) { return r.ok; }), v = function (r) { return AP.proc((r.kaina - 1) * 100); };
    if (!x.length) return "";
    if (x.every(function (r) { return r.trumpas; })) return tx("isvTrumpas", { n: B.su.tarpas });
    if (x.every(function (r) { return !r.perskaiciavimai.length; })) return tx("isvNera");
    if (x.length === 1) return tx("isvVienas", { v: v(x[0]) });
    var e = x.slice().sort(function (a, b) { return Math.abs(b.kaina - 1) - Math.abs(a.kaina - 1); }), d = e[0], m = e[e.length - 1];
    var skirtingi = x.some(function (r) { return r.nuo !== x[0].nuo || r.iki !== x[0].iki; });
    return (v(d) === v(m) ? tx("isvLygu", { v: v(d) }) : tx("isv", { d: pav(d.id), dv: v(d), m: pav(m.id), mv: v(m) })) + (skirtingi ? " " + tx("skirtingi") : "");
  }
  // Prie kelių indeksų ribos - paaiškinimas, kodėl „daugiau kaip 5 %“ ir „5,01 %“ nesikerta
  function artiPastaba() { return B.rez.some(function (x) { return x.ok && x.perskaiciavimai.some(function (p) { return arti(p.k); }); }) ? " " + tx("arti") : ""; }
  function rezHtml() {
    if (!B.rez) return "";
    var e = AP.esc, s = B.su, yra = B.rez.some(function (x) { return x.ok; });
    var kort = AP.kortele && AP.kortele(), kp = kort ? kort.pasirinkta() : null;
    var eil = B.rez.map(function (x) {
      var a = global.GP_OSP.testoAprasas(x.id);
      var h = '<th scope="row">' + e(pav(x.id)) + "<small>" + e(a.kodas) + "</small>" + (x.ok ? linija(x) : "") + "</th>";
      if (!x.ok) return "<tr>" + h + '<td colspan="' + (kp ? 4 : 3) + '" class="it-kl">' + e(klaidosTekstas(x, s)) + "</td></tr>";
      var lk = Math.abs(x.likutis) >= 0.05 ? '<small>' + e(tx("likutis", { v: AP.proc(x.likutis) })) + "</small>" : "";
      return "<tr>" + h + '<td class="it-sk" data-th="' + e(tx("thPokytis")) + '">' + e(AP.proc(x.pokytis)) + "<small>" + e(tx("laikotarpis", { nuo: x.nuo, iki: x.iki })) + '</small></td><td data-th="' + e(tx("thKada")) + '">' + e(kadaTekstas(x)) + lk + '</td><td class="it-sk" data-th="' + e(tx("thKaina")) + '"><b>' +
        e(AP.suma(100000 * x.kaina)) + "</b><small>" + e(AP.proc((x.kaina - 1) * 100)) + "</small></td>" +
        (kp ? '<td data-th="' + e(tx("thIrasyti")) + '"><input type="checkbox" data-veiksmas-change="itIrasyti" data-id="' + e(x.id) + '" aria-label="' + e(tx("irasyti", { pav: pav(x.id) })) + '"' + (B.irasyti[x.id] ? " checked" : "") + "></td>" : "") + "</tr>";
    }).join("");
    return (B.pasenes ? '<p class="it-pasenes" role="status">' + e(tx("pasenes")) + "</p>" : "") + (yra ? '<p class="it-isv">' + e(isvada()) + "</p>" : "") +
      '<div class="it-lent" tabindex="0" role="region" aria-label="' + e(tx("pav")) + '"><table class="it-tbl"><thead><tr><th scope="col">' + e(tx("thIndeksas")) + '</th><th scope="col">' + e(tx("thPokytis")) + '</th><th scope="col">' + e(tx("thKada")) +
      '</th><th scope="col">' + e(tx("thKaina")) + "</th>" + (kp ? '<th scope="col">' + e(tx("thIrasyti")) + "</th>" : "") + "</tr></thead><tbody>" + eil + "</tbody></table></div>" +
      '<p class="fv-note">' + e(tx("pastaba") + artiPastaba() + " " + tx("saltinis")) + "</p>" +
      (yra ? '<div class="it-foot">' + (kp ? '<button type="button" class="btn" id="itKortele" data-veiksmas="itKortele">' + e(tx("kortele")) + "</button>" : "") +
        '<button type="button" class="btn" data-veiksmas="itKopija">' + e(tx("kopija")) + "</button></div>" +
        (kort && !kp ? '<button type="button" class="btn" data-veiksmas="kurtiKortele">' + e(tx("kurti")) + "</button>" : "") +
        '<div class="fv-note" id="itKorteleTx" aria-live="polite">' + e(kort && !kp ? tx("beKorteles") : "") + "</div>" : "");
  }
  function rodykRez() { var el = global.document.getElementById("itRez"); if (el) el.innerHTML = rezHtml(); }

  function skaicius(x) { return global.GP_MONEY && GP_MONEY.parseSkaicius ? GP_MONEY.parseSkaicius(String(x)) : parseFloat(String(x).replace(",", ".")); }
  /* Sąlygų patikra: { ok, s } arba { ok: false, klaida, laukas } */
  function salygos() {
    var nuo = menuo(B.nuo), iki = menuo(B.iki), riba = skaicius(B.riba), tarpas = skaicius(B.tarpas);
    var bl = function (id, l) { return { ok: false, klaida: tx(id), laukas: l }; };
    if (!B.ids.length) return bl("kIndeksai", null);
    if (!nuo) return bl("kNuo", "itNuo");
    if (!iki) return bl("kIki", "itIki");
    if (iki <= nuo) return bl("kEile", "itIki");
    if (typeof riba !== "number" || !isFinite(riba) || riba <= 0 || riba > 100) return bl("kRiba", "itRiba");
    if (typeof tarpas !== "number" || !isFinite(tarpas) || tarpas < 1 || tarpas > 60 || Math.round(tarpas) !== tarpas) return bl("kTarpas", "itTarpas");
    return { ok: true, s: { nuo: nuo, iki: iki, riba: riba, tarpas: tarpas, nemaziau: B.nemaziau, bendras: B.bendras, ids: B.visi.filter(function (id) { return B.ids.indexOf(id) >= 0; }) } };
  }
  /* Gautos istorijos -> lentelės eilutės */
  function rezultatai(ist, s) {
    return s.ids.map(function (id) {
      var h = ist[id] || { ok: false, rusis: "saltinis" }, lem = s.bendras ? ist.sski_visos : null;
      if (!h.ok) return { id: id, ok: false, rusis: h.rusis };
      if (s.bendras && !(lem && lem.ok)) return { id: id, ok: false, rusis: "lemia" };
      var r = skaiciuok(h.reiksmes, { nuo: s.nuo, iki: s.iki, riba: s.riba, tarpas: s.tarpas, nemaziau: s.nemaziau, ketvirtinis: h.ketvirtinis, paleidiklis: lem ? lem.reiksmes : null });
      r.id = id;
      if (!r.ok) r.men = h.ketvirtinis ? ketvircioPabaiga(s.nuo) : s.nuo;
      return r;
    });
  }
  function tikrink() {
    var p = salygos(), doc = global.document, GB = global.GP_BUSENA;
    ["itNuo", "itIki", "itRiba", "itTarpas"].forEach(function (id) { var el = doc.getElementById(id); if (el) el.removeAttribute("aria-invalid"); });
    if (!p.ok) {
      GB.rodyk("#itBusena", { tipas: "klaida", tekstas: p.klaida });
      var l = p.laukas && doc.getElementById(p.laukas);
      if (l) { l.setAttribute("aria-invalid", "true"); l.focus(); }
      return Promise.resolve(false);
    }
    var mano = B, s = p.s, reikia = s.ids.concat(s.bendras && s.ids.indexOf("sski_visos") < 0 ? ["sski_visos"] : []);
    return GB.vykdyk("#itBusena", { tekstas: tx("gauna"), atsaukiama: true, kartoti: tikrink,
      veiksmas: function (signal) { return global.GP_OSP.istorijos(reikia, s.nuo, s.iki, { signal: signal }); } }).then(function (r) {
      if (!r.ok || B !== mano) return false;
      // Kol duomenys buvo gaunami, laukai galėjo pasikeisti - tada rezultatas iš karto žymimas kaip ankstesnių sąlygų
      var dabar = salygos();
      B.rez = rezultatai(r.reiksme, s); B.su = s; B.irasyti = {}; B.pasenes = !dabar.ok || JSON.stringify(dabar.s) !== JSON.stringify(s);
      rodykRez();
      var bl = reikia.filter(function (id) { return !r.reiksme[id].ok; });
      // Nepavykęs gavimas - ne „nėra duomenų“: „Bandyti dar kartą“ lieka
      if (bl.length) GB.rodyk("#itBusena", { tipas: bl.length === reikia.length ? "klaida" : "nezinoma", tekstas: tx(bl.length === reikia.length ? "visi" : "dalis"), kartoti: tikrink });
      else if (!B.rez.some(function (x) { return x.ok; })) GB.rodyk("#itBusena", { tipas: "nezinoma", tekstas: tx("beRez") });
      else GB.rodyk("#itBusena", { tipas: "gerai", tekstas: tx("gauta") });
      return true;
    });
  }

  function salyguTekstas(s, kalba) {
    var t = T[kalba];
    return t.riba.toLowerCase() + " " + (s.nemaziau ? t.nemaziau : t.daugiau) + " " + String(s.riba).replace(".", kalba === "en" ? "." : ",") + " %, " + t.tarpas.toLowerCase().replace(" (mėn.)", " " + s.tarpas + " mėn.").replace(" (months)", " " + s.tarpas + " months") +
      (s.bendras ? (kalba === "en" ? ", triggered by " : ", lemia ") + t.lemiaBendras.replace(/ \(.*\)$/, "").replace(/^statybos sąnaudų indekso/, "statybos sąnaudų indeksas") : "");
  }
  // Kad skaičiavimą būtų galima pakartoti: indekso reikšmės pradžioje ir pabaigoje, testo data, šaltinis, pirkimo vykdytojas
  function reiksmiuTekstas(x, kalba) {
    var a = x.eilute[0], b = x.eilute[x.eilute.length - 1], f = function (v) { return Number(v).toLocaleString(kalba === "en" ? "en-GB" : "lt-LT", { maximumFractionDigits: 4 }); };
    return T[kalba].reiksmes.replace("{a}", f(a[1])).replace("{nuo}", a[0]).replace("{b}", f(b[1])).replace("{iki}", b[0]);
  }
  function pedsakas(kalba) {
    var t = T[kalba], o = AP.vykdytojas ? AP.vykdytojas() : "";
    return t.saltinis + " " + t.data.replace("{d}", AP.siandien()) + (o ? " " + t.org.replace("{o}", o) : "");
  }
  /* Įrašas kortelėje - visada lietuviškai (bendri kortelės duomenys) */
  function kortelesTekstas() {
    var lt = T.lt, s = B.su;
    var dal = B.rez.filter(function (x) { return x.ok && B.irasyti[x.id]; }).map(function (x) {
      var a = global.GP_OSP.testoAprasas(x.id), n = x.perskaiciavimai.length;
      return a.pavadinimas + ", rodiklis " + a.kodas + (a.pjuvis ? ", " + a.pjuvis : "") + ". Testas " + x.nuo + " - " + x.iki + ": " +
        (n ? "kaina būtų keista " + n + " " + daugis(n, lt.kartai, "lt") + " (" + x.perskaiciavimai.map(function (p) { return p.menuo + ": " + pokytis(p.k, "lt"); }).join(", ") + "), iš viso " + AP.proc((x.kaina - 1) * 100, "lt")
          : x.trumpas ? "laikotarpis trumpesnis už " + s.tarpas + " mėn., todėl kaina dar negalėjo būti keista" : "kaina nebūtų keista") + ", indeksas pakito " + AP.proc(x.pokytis, "lt") + ", " + reiksmiuTekstas(x, "lt");
    });
    return dal.length ? "Pasirinktas kainų indeksas: " + dal.join("; ") + ". Sąlygos: " + salyguTekstas(s, "lt").replace(/\.$/, "") + ". " + pedsakas("lt") : "";
  }
  function irasyk(patvirtinta) {
    var kort = AP.kortele && AP.kortele(), kp = kort && kort.pasirinkta(), el = global.document.getElementById("itKorteleTx"), e = AP.esc;
    if (!kp || !B.rez) return;
    if (B.pasenes) { if (el) el.textContent = tx("pasenesNe"); return; }
    var tekstas = kortelesTekstas();
    if (!tekstas) { if (el) el.textContent = tx("kNepazymeta"); return; }
    if (patvirtinta !== true && kp.pavadinimas && !AP.vienodas(B.o.pirkimas, kp.pavadinimas)) {
      el.innerHTML = "<span>" + e(tx("kitas", { pav: B.o.pirkimas, kort: kp.pavadinimas })) + '</span> <span class="fv-patv"><button type="button" class="btn primary" id="itKitasTaip" data-veiksmas="itKitasTaip">' + e(tx("taip")) +
        '</button><button type="button" class="btn" data-veiksmas="itKitasNe">' + e(tx("ne")) + "</button></span>";
      global.document.getElementById("itKitasTaip").focus();
      return;
    }
    var r = global.GP_KORTELE.pridekVeiksmus(kp.id, [{ raktas: RAKTAS, saltinis: "pp-market-kpi", tekstas: tekstas, kontekstas: "Indekso testas", atlikta: false }]);
    if (!r.ok) { el.textContent = tx("neirasyta", { kodel: (r.r && (r.r.klaida || r.r.kodas)) || "?" }); return; }
    kort.atnaujink();
    el = global.document.getElementById("itKorteleTx");
    if (el) el.textContent = tx("irasyta", { pav: kp.pavadinimas });
    var b = global.document.getElementById("itKortele"); if (b) b.focus();
  }
  function rezultatoTekstas() {
    return tx("pav") + ": " + B.o.pirkimas + "\n" + salyguTekstas(B.su, AP.kalba() === "en" ? "en" : "lt") + "\n" + B.rez.map(function (x) {
      if (!x.ok) return "- " + pav(x.id) + ": " + klaidosTekstas(x, B.su);
      return "- " + pav(x.id) + " (" + global.GP_OSP.testoAprasas(x.id).kodas + ", " + tx("laikotarpis", { nuo: x.nuo, iki: x.iki }) + ", " + reiksmiuTekstas(x, AP.kalba() === "en" ? "en" : "lt") + "): " + tx("thPokytis").toLowerCase() + " " + AP.proc(x.pokytis) + "; " + tx("thKada").toLowerCase() + " - " + kadaTekstas(x).toLowerCase() + "; " +
        tx("thKaina") + " " + AP.suma(100000 * x.kaina) + (Math.abs(x.likutis) >= 0.05 ? " (" + tx("likutis", { v: AP.proc(x.likutis) }) + ")" : "");
    }).join("\n") + "\n" + tx("pastaba") + artiPastaba() + " " + pedsakas(AP.kalba() === "en" ? "en" : "lt");
  }

  function pradek(ap) {
    AP = ap;
    var doc = global.document;
    global.GP_IVYKIAI.veiksmai({
      itAtverta: function (el) { if (B) B.atverta = el.open; },
      itIndeksas: function (el) {
        var id = el.dataset.id, i = B.ids.indexOf(id);
        if (el.checked && i < 0) B.ids.push(id); else if (!el.checked && i >= 0) B.ids.splice(i, 1);
        paseno();
      },
      itLaukas: function () {
        var r = function (id, n) { var x = doc.getElementById(id); return x ? x.value : n; };
        B.nuo = r("itNuo", B.nuo); B.iki = r("itIki", B.iki); B.riba = r("itRiba", B.riba); B.tarpas = r("itTarpas", B.tarpas);
        B.nemaziau = r("itNemaziau", "") === "1"; B.bendras = r("itBendras", "") === "1";
        paseno();
      },
      itTikrinti: function () { return void tikrink(); },
      itIrasyti: function (el) { B.irasyti[el.dataset.id] = el.checked; },
      itKortele: function () { irasyk(); },
      itKitasTaip: function () { irasyk(true); },
      itKitasNe: function () { rodykRez(); var b = doc.getElementById("itKortele"); if (b) b.focus(); },
      itKopija: function () {
        if (B.pasenes) { var el = doc.getElementById("itKorteleTx"); if (el) el.textContent = tx("pasenesNe"); return; }
        global.GP_KOPIJA.kopijuok(rezultatoTekstas(), { tylus: true }).then(function (ok) { AP.pranesk(tx(ok ? "nukopijuota" : "nekopijuota")); });
      }
    });
  }
  // Rezultatas sudarytas kitomis sąlygomis - pasakoma, bet nedingsta
  function paseno() {
    if (!B.rez || B.pasenes) return;
    B.pasenes = true;
    rodykRez();
  }

  global.GP_INDEKSO_TESTAS = { skaiciuok: skaiciuok, siulomi: siulomi, rezultatai: rezultatai, menuo: menuo, pridek: pridek, ketvircioPabaiga: ketvircioPabaiga, TEKSTAI: T, RAKTAS: RAKTAS,
    pradek: pradek, html: html, tikrink: tikrink, irasyk: irasyk, rodykRez: rodykRez, kortelesTekstas: kortelesTekstas, rezultatoTekstas: rezultatoTekstas, busena: function () { return B; }, isvalyk: function () { B = null; } };
})(typeof window !== "undefined" ? window : this);
