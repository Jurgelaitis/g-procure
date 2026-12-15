/* ============================================================================
 * G-Procure  PP-plan/bvpz-paieska.js   (GP_BVPZ_PAIESKA)
 * BVPŽ kodų paieškos variklis: gryna logika be DOM (naršyklė ir JXA testai). Niekur nieko nesiunčia, DI nenaudoja.
 *
 * Iki 2026-12-15 buvo bvpz-kodai.html viduje ir lygino tik su oficialiais kodų aprašymais. Naudotojo pavyzdys
 * „Graužikų naikinimo priemonės“: žodžio „graužikai“ žodyne nėra, jis būdavo tyliai praleistas ir rodyti dokumentų
 * naikikliai (72 %) pagal vien „naikinimo“. Todėl:
 *  1) nežinomas užklausos žodis mažina atitikimą ir grąžinamas sąraše `nezinomi` (puslapis jį parodo);
 *  2) SAVOKOS - kasdienių žodžių ir oficialių terminų atitikmenys (ranka peržiūrėti kodai);
 *  3) GP_BVPZ_ZODZIAI (bvpz-zodziai.js) - kokie kodai nurodyti tikruose pirkimuose su tuo žodžiu pavadinime (CVP IS);
 *  4) įrašius skaitmenis ieškoma pagal kodo pradžią.
 * ========================================================================== */
(function (root) {
"use strict";

/* ---------------- Tekstas ---------------- */
var DIA = { "ą": "a", "č": "c", "ę": "e", "ė": "e", "į": "i", "š": "s", "ų": "u", "ū": "u", "ž": "z" };
function norm(s) {
  return String(s == null ? "" : s).toLowerCase().replace(/[ąčęėįšųūž]/g, function (c) { return DIA[c]; })
    .replace(/[^a-z0-9]+/g, " ").trim();
}
// Galūnės be diakritikų, ilgiausios pirmos; kamienas - bent 3 raidės
var GALUNES = ["iesiems", "iausias", "iausia", "uosiuose", "osiose", "uosius", "iosios", "iuosius", "iesiem", "iuose", "iose", "iams", "iais", "iems", "ioms", "iomis", "imis",
  "uose", "umas", "umai", "umo", "umu", "ames", "omis", "emis", "ams", "ais", "oms", "ems", "ims", "iai", "iui", "ose", "ese", "yse", "yje", "oje", "eje", "uje", "ius", "iam", "iaus", "aus", "eis",
  "es", "is", "ys", "as", "os", "us", "ui", "iu", "io", "ia", "ie", "ai", "ei", "iq", "am", "u", "o", "a", "e", "i", "y"].sort(function (a, b) { return b.length - a.length; });
function kamienas(t) {
  if (t.length <= 3 || /\d/.test(t)) return t;
  var r = t;
  for (var i = 0; i < GALUNES.length; i++) {
    var g = GALUNES[i];
    if (t.length - g.length >= 3 && t.slice(-g.length) === g) {
      r = t.slice(0, -g.length);
      if (g[0] === "i" && r.length >= 4) r = r.replace(/dz$/, "d");        // medis - medžių
      break;
    }
  }
  // veiksmažodiniai daiktavardžiai: naikinimas, naikinimo - naikin
  if (r.length >= 7 && /[iy]m$/.test(r)) r = r.slice(0, -2);
  return r;
}
var NEREIKSMINGI = {};
("ir bei su be is i del pagal kiti kitos kita kitas kitu ar arba nuo uz prie per ant po iki ne kaip kurie kuris tik the and of for or in to with by other " +
 "pirkim pirkimas pirkimo pirkimai pirkimu isigijimas isigijimo tiekimas tiekimo tiekimu perkame skelbiama skelbiamos apklausa apklausos atviras konkursas rinkos konsultacija konsultacijos " +
 "supaprastintas tarptautinis id nr vnt uab ab vsi reikalinga reikalingos reikalingas").split(" ").forEach(function (z) { NEREIKSMINGI[z] = 1; });
function zodziai(s) {
  return (String(s == null ? "" : s).toLowerCase().match(/[a-z0-9ąčęėįšųūž]+/g) || []).map(function (z) { return { z: z, n: norm(z) }; })
    .filter(function (x) { return x.n.length > 1 && !NEREIKSMINGI[x.n]; }).map(function (x) { return { z: x.z, k: kamienas(x.n) }; });
}

function zenklai(s) { var o = {}; s.split(" ").forEach(function (z) { o[kamienas(norm(z))] = 1; }); return o; }
var PREKES = zenklai("priemonės prekės nuodai medžiagos reikmenys įranga prietaisai įrenginiai"), PASLAUGOS = zenklai("paslaugos priežiūra remontas aptarnavimas");

/* ---------------- Objekto rūšis pagal BVPŽ skyrių ---------------- */
function rusis(kodas) {
  var d = parseInt(kodas.slice(0, 2), 10);
  if (d === 45) return "works";
  return d >= 50 ? "services" : "goods";
}
function reiksmingas(k8) { var s = 8; while (s > 2 && k8[s - 1] === "0") s--; return s; }

/* ---------------- Kasdieniai žodžiai ir oficialūs terminai ---------------- */
/* [frazės per kablelį (visi frazės žodžiai turi būti užklausoje, linksnis nesvarbus), tinkami kodai - geriausias pirmas].
   Kodai tikrinami žodyne (PP-plan/testai.html). Žodis, reiškiantis kelis dalykus (pelė, kaukė), - tik kartu su kitu žodžiu. */
var SAVOKU_SARASAS = [
  ["graužikai, graužikams, žiurkės, žiurkių nuodai, pelių naikinimas, pelių nuodai, pelėms naikinti, peliniai graužikai, rodenticidas", "24456000 90923000 90922000 24451000"],
  ["deratizacija, deratizavimas", "90923000 90922000 90921000"],
  ["dezinsekcija, vabzdžių naikinimas, tarakonai, blakės, skruzdėlės, uodų naikinimas, erkių naikinimas, vabzdžiai, uodai", "90922000 24452000 90921000 33691000"],
  ["kenkėjai, kenkėjų kontrolė, kenkėjų naikinimas, parazitų naikinimas", "90922000 24451000 90923000 90921000"],
  ["piktžolės, piktžolių naikinimas, roundup, glifosatas", "24453000 24451000"],
  ["dezinfekcinis skystis, dezinfekantas, dezinfekavimo skystis", "24455000 33631600 33741300"],
  ["dronas, dronai, bepilotis, bepilotė skraidyklė, bepiločiai orlaiviai", "35613000"],
  ["laptopas, nešiojamas kompiuteris, nešiojamieji kompiuteriai, nešiojami kompiuteriai", "30213100"],
  ["planšetė, planšetės, planšetinis kompiuteris", "30213200"],
  ["stacionarus kompiuteris, stacionarūs kompiuteriai, stalinis kompiuteris", "30213300 30213000"],
  ["kompiuterio pelė, kompiuterinė pelė, belaidė pelė", "30237410"],
  ["klaviatūra, klaviatūros", "30237460"],
  ["monitorius, monitoriai, kompiuterio ekranas, kompiuterių monitoriai", "30231000 30231300 30231310"],
  ["toneris, toneriai, tonerių kasetės, kasetės spausdintuvams", "30125100 30125110 30192113"],
  ["daugiafunkcis įrenginys, daugiafunkciai aparatai, kopijavimo aparatas, kopijavimo aparatai", "30121100 30121000 30120000"],
  ["išmanusis telefonas, išmanieji telefonai, mobilusis telefonas, mobilieji telefonai, smartphone", "32250000 32252000"],
  ["mobilusis ryšys, mobiliojo ryšio paslaugos, judrusis ryšys, judriojo ryšio", "64212000"],
  ["interneto ryšys, interneto prieiga, interneto paslaugos", "72400000 72411000 64200000"],
  ["komutatorius, komutatoriai, tinklo komutatoriai, maršrutizatorius, maršrutizatoriai", "32420000 32413100 32400000"],
  ["ugniasienė, ugniasienės, firewall", "32420000 48730000 32413100"],
  ["antivirusinė, antivirusinė programa", "48760000 48761000"],
  ["kibernetinis saugumas, kibernetinio saugumo paslaugos, įsilaužimo testavimas, saugumo operacijų centras", "72810000 72800000 48730000 72600000"],
  ["debesija, debesijos paslaugos, debesų kompiuterija, serverių nuoma, svetainės priegloba, hostingas, talpinimo paslaugos", "72400000 72415000 72416000"],
  ["interneto svetainė, interneto svetainės kūrimas, svetainės sukūrimas, svetainės kūrimas, tinklalapis", "72413000 72420000"],
  ["microsoft licencijos, programinės įrangos licencijos, office licencijos, programų licencijos", "48000000 48300000 48200000"],
  ["programinės įrangos kūrimas, sistemos kūrimas, informacinės sistemos sukūrimas, programavimo paslaugos, programavimas", "72200000 72212000 72230000 72262000"],
  ["informacinės sistemos priežiūra, programinės įrangos priežiūra, programinės įrangos palaikymas", "72267000 72267100 72250000"],
  ["vaizdo kameros stebėjimas, stebėjimo kameros, apsaugos kameros, kamerų sistema, vaizdo stebėjimas", "32323500 35125300 32235000"],
  ["gaisrinė signalizacija, priešgaisrinė signalizacija", "31625200 31625000 45312100"],
  ["apsauginė signalizacija, apsaugos signalizacija", "31625300 31625000 45312200"],
  ["įeigos kontrolė, praėjimo kontrolė, įėjimo kontrolė, turniketas, turniketai, durų kortelės", "42961100 35120000"],
  ["gesintuvų patikra, gesintuvų priežiūra, gesintuvų pildymas", "50413200 24951230"],
  ["gesintuvas, gesintuvai", "35111300 35111320"],
  ["įkrovimo stotelė, įkrovimo stotelės, elektromobilių įkrovimas, elektromobilių įkrovimo", "31158000 31681500 31200000"],
  ["elektromobilis, elektromobiliai", "34144900"],
  ["saulės elektrinė, saulės jėgainė, saulės baterijos, fotovoltinė elektrinė", "09331200 09331000 09332000 45261215"],
  ["baterijų kaupimo sistema, energijos kaupimas, energijos kaupiklis, energijos kaupikliai, kaupimo įrenginiai", "31440000 31422000 31434000 31400000"],
  ["ups, nepertraukiamo maitinimo, nenutrūkstamo maitinimo, nepertraukiamas maitinimas", "31154000"],
  ["dyzelinis generatorius, elektros generatorius, elektros agregatas", "31121100 31121000 31120000"],
  ["jungtuvas, jungtuvai, vakuuminis jungtuvas, aukštos įtampos jungtuvai", "31212000 31214000 31210000"],
  ["skirstykla, skirstyklos, skirstyklos įranga, uždaroji skirstykla", "31213000 31214500 31210000 45317300"],
  ["galios transformatorius, autotransformatorius, galios transformatoriai", "31170000 31174000"],
  ["srovės transformatorius, matavimo transformatorius, srovės transformatoriai", "31173000 31170000"],
  ["relinė apsauga, relinės apsaugos, rela", "31221000 31211000 31210000"],
  ["viršįtampių ribotuvas, viršįtampių ribotuvai, žaibosauga", "31216000 31216100 31211300"],
  ["elektros linijų statyba, oro linijos statyba, oro linijos rekonstrukcija, elektros perdavimo linija, perdavimo linijų, elektros linijų tiesimas", "45231400 45232200 45232210 31321000"],
  ["transformatorių pastotė, pastotės rekonstrukcija, pastotės statyba, transformatorių pastotės", "45232220 45232221 31213100"],
  ["optinis kabelis, šviesolaidinis kabelis, šviesolaidis, optiniai kabeliai", "32562000 32562200 32562300"],
  ["elektrotechninės prekės, elektros instaliacijos prekės, elektros prekės", "31680000 31681000 31000000"],
  ["elektros skaitiklis, elektros skaitikliai, elektros apskaitos prietaisai", "38554000 38550000"],
  ["darbo rūbai, darbiniai rūbai, darbiniai drabužiai, spec drabužiai", "18100000 18130000 18110000"],
  ["darbo batai, darbiniai batai, apsauginiai batai, darbo avalynė", "18830000 18832000"],
  ["šalmas, apsauginiai šalmai, darbo šalmai", "18444100 18444111 18444200"],
  ["asmeninės apsaugos priemonės, aap", "18143000 35113400 18100000"],
  ["respiratorius, respiratoriai, apsauginė kaukė, apsauginės kaukės, medicininės kaukės, veido kaukės", "18143000 33157000"],
  ["sniego valymas, sniego kasimas, sniego šalinimas, kiemo valymas žiemą", "90620000 90630000"],
  ["kelių barstymas, druska keliams, techninė druska, barstymo druska", "34927100 14410000 90630000"],
  ["žolės pjovimas, vejos pjovimas, vejos priežiūra, šienavimas, aplinkos priežiūra, teritorijos priežiūra", "77310000 77314000 77300000 90610000"],
  ["žoliapjovė, vejos traktoriukas, vejapjovė, robotas vejapjovė, trimeris", "16311000 16311100 16310000"],
  ["medžių genėjimas, genėjimas, krūmų kirtimas, trasos valymas, trasų valymas", "77211500 77211400 77341000 77340000"],
  ["patalpų valymas, biuro valymas, biurų valymas, patalpų tvarkymas, valymo paslaugos", "90910000 90911200 90919200"],
  ["langų valymas, langų plovimas, fasadų plovimas", "90911300 90911000"],
  ["valymo priemonės, valikliai, ūkinės prekės, buitinė chemija", "39830000 39831000 39800000"],
  ["tualetinis popierius, popieriniai rankšluosčiai, higieninis popierius", "33760000 33761000 33763000"],
  ["kanceliarinės prekės, kanceliarija, biuro prekės, raštinės reikmenys", "30192000 30190000 22800000"],
  ["a4 popierius, kopijavimo popierius, biuro popierius, spausdinimo popierius", "30197642 30197630 30197643"],
  ["biuro kėdės, biuro kėdė, darbo kėdės", "39112000 39111100 39130000"],
  ["baldai biurui, biuro baldai, darbo stalai, rašomieji stalai", "39130000 39121000 39134000"],
  ["kondicionierius, kondicionieriai, oro kondicionierius", "39717200 42512000"],
  ["kondicionierių priežiūra, vėdinimo priežiūra, vėdinimo sistemų priežiūra, kondicionavimo sistemų priežiūra, rekuperatorių priežiūra", "50730000 50700000 50710000"],
  ["rekuperatorius, rekuperacija, vėdinimo sistema, ventiliacija", "42520000 45331210 39717100"],
  ["šilumos siurblys, šilumos siurbliai", "42511110 42530000"],
  ["liftų priežiūra, liftų remontas, lifto priežiūra", "50750000 42416100"],
  ["liftas, liftai, lifto įrengimas", "42416100 45313100"],
  ["automobilių nuoma, nuoma be vairuotojo, automobilio nuoma, ilgalaikė nuoma automobiliai, veiklos nuoma automobiliai", "34110000 60170000"],
  ["automobilių servisas, automobilių remontas, transporto priemonių remontas, automobilių techninė priežiūra", "50112000 50110000 50112100"],
  ["automobilių plovimas, automobilių plovykla, plovyklos paslaugos", "50112300"],
  ["degalai, kuras automobiliams, degalų kortelės, degalinė, dyzelinas", "09130000 09134200 09132100"],
  ["padangų montavimas, padangų keitimas, padangų sandėliavimas, padangų saugojimas", "50116500 50112000"],
  ["kurjeris, kurjerių paslaugos, siuntų pristatymas, kurjerio paslaugos", "64120000 64121200 60160000"],
  ["perkraustymas, persikraustymas, baldų pervežimas", "98392000 60180000"],
  ["krovinių pervežimas, krovinių vežimas, krovinių gabenimas", "60100000 60180000 60000000"],
  ["viešbutis, viešbučiai, apgyvendinimas, nakvynė", "55110000 55100000"],
  ["lėktuvo bilietai, skrydžiai, kelionių organizavimas, komandiruotės", "63510000 60400000 63515000"],
  ["renginio organizavimas, renginių organizavimas, konferencijos organizavimas, konferencija, šventės organizavimas", "79952000 79950000 79951000"],
  ["maitinimo paslaugos, kavos pertraukėlė, kavos pertraukėlės, furšetas, pobūvių maistas", "55300000 55520000 55321000"],
  ["geriamas vanduo, stalo vanduo, vanduo buteliuose, vanduo biurui", "15981000 41110000"],
  ["kavos aparatas, kavos aparatai, kavos aparatų nuoma", "39711310 42968100 42960000"],
  ["teisinės paslaugos, advokatas, advokatai, teisininkų paslaugos, teisinė pagalba", "79100000 79111000 79112000"],
  ["buhalterija, buhalterinė apskaita, buhalterinės paslaugos", "79211000 79211100"],
  ["finansinių ataskaitų auditas, finansinis auditas", "79212100 79212000"],
  ["darbuotojų paieška, personalo paieška, personalo atranka, darbuotojų atranka, vadovų paieška", "79600000 79611000"],
  ["laikinieji darbuotojai, darbuotojų nuoma, laikinas įdarbinimas", "79620000 79621000"],
  ["anglų kalbos kursai, kalbų kursai, užsienio kalbų mokymas", "80580000 80500000"],
  ["darbuotojų mokymai, kvalifikacijos kėlimas, seminaras, seminarai, mokymai, kvalifikacijos tobulinimas", "80500000 80511000 80530000 80570000"],
  ["pirmosios pagalbos mokymai", "80562000 80560000"],
  ["vertimas raštu, dokumentų vertimas, tekstų vertimas, vertimo paslaugos, vertėjas, vertėjų", "79530000 79540000"],
  ["vertimas žodžiu, sinchroninis vertimas", "79540000"],
  ["savanoriškas sveikatos draudimas, darbuotojų sveikatos draudimas, sveikatos draudimas", "66512200 66512210 66512220"],
  ["kasko, kasko draudimas, transporto priemonių draudimas, automobilių draudimas", "66514110 66516100"],
  ["civilinės atsakomybės draudimas, atsakomybės draudimas", "66516000 66516400 66516500"],
  ["turto draudimas", "66515000 66515200"],
  ["profilaktinis sveikatos patikrinimas, darbuotojų sveikatos patikra, sveikatos patikrinimas, medicininė apžiūra", "85140000 85121000 85147000"],
  ["vakcinavimas, skiepai, skiepijimas", "33651600 85140000"],
  ["objektų apsauga, pastatų apsauga, fizinė apsauga, apsaugos darbuotojai, apsaugininkai, sargai", "79713000 79710000 79711000"],
  ["reklamos paslaugos, viešinimas, socialiniai tinklai, komunikacijos paslaugos, viešieji ryšiai", "79340000 79341000 79416000"],
  ["reklaminiai gaminiai, suvenyrai, dovanos su logotipu, atributika", "39294100 22462000 18530000"],
  ["filmavimas, vaizdo klipas, filmavimo paslaugos, vaizdo įrašo kūrimas", "92111000 92110000"],
  ["fotografavimas, fotografas, fotosesija", "79961000 79960000"],
  ["grafinis dizainas, maketavimas, dizaino paslaugos, leidinio maketavimas", "79822500 79822000 79930000"],
  ["apklausa gyventojų, visuomenės nuomonės tyrimas, klientų apklausa", "79320000 79311000 79310000"],
  ["topografinė nuotrauka, geodeziniai matavimai, kadastriniai matavimai, toponuotrauka, geodezinės paslaugos", "71355000 71351810 71354300"],
  ["geologiniai tyrimai, inžineriniai geologiniai, grunto tyrimai, grunto gręžiniai", "71351000 71351500 71332000"],
  ["poveikio aplinkai vertinimas, pav ataskaita, aplinkos poveikio vertinimas", "90711000 71313400 90711400"],
  ["techninis projektas, projekto parengimas, techninio projekto, projektavimo paslaugos, statinio projektavimas", "71320000 71322000 71220000 71300000"],
  ["techninė priežiūra statybos, statybos techninė priežiūra, statinio statybos priežiūra", "71247000 71520000 71521000"],
  ["projekto ekspertizė, statinio ekspertizė, statinio projekto ekspertizė", "71319000 71315400 71248000"],
  ["energetinis auditas, energijos vartojimo auditas, energinio naudingumo sertifikavimas", "71314300 71314000"],
  ["patalpų remontas, biuro remontas, vidaus apdaila, apdailos darbai, remonto darbai pastate", "45400000 45453000 45450000 45453100"],
  ["pastato renovacija, pastato modernizavimas, renovacija, fasado šiltinimas", "45453000 45453100 45321000 45443000"],
  ["stogo remontas, stogo keitimas, stogo dengimas", "45261900 45261910 45261210 45260000"],
  ["griovimas, pastato griovimas, demontavimo darbai, nugriovimas", "45111100 45110000"],
  ["tvora, tvoros įrengimas, aptvėrimas, tvoros statyba", "45342000 34928200"],
  ["elektros instaliacija, elektros darbai, elektros montavimas, elektriko paslaugos", "45310000 45311000 50711000"],
  ["pavojingos atliekos, pavojingų atliekų tvarkymas", "90520000 90523000"],
  ["atliekų išvežimas, atliekų tvarkymas, šiukšlių išvežimas, konteinerių aptarnavimas", "90500000 90510000 90511000 90512000"],
  ["metalo laužas", "14630000 90500000"],
  ["dokumentų naikinimas, popieriaus naikiklis, dokumentų naikiklis, popieriaus smulkintuvas", "30191400 92512100"],
  ["nuoma patalpų, patalpų nuoma, biuro nuoma, negyvenamosios patalpos", "70220000 70310000 70130000"],
  ["rangos priežiūra pastatų, pastato priežiūra, pastatų priežiūra, pastatų eksploatavimas", "50700000 79993000 79993100"],
  ["defibriliatorius", "33182100"],
  ["vaistinėlė, vaistinėlės, pirmosios pagalbos rinkinys", "33141623"],
  ["gėlės, puokštės, puokštė", "03121200 03121000 03121210"],
  ["laikraščių prenumerata, spaudos prenumerata, žurnalų prenumerata, prenumerata", "79980000 22200000"],
  ["archyvo tvarkymas, dokumentų archyvavimas, archyvavimas, dokumentų saugojimas", "79995100 92512000 79995000"],
  ["elektros energija, elektros energijos pirkimas, žalioji elektra", "09310000"],
  ["gamtinės dujos, suskystintos gamtinės, sgd", "09123000"],
  ["dujotiekis, dujotiekio statyba, dujotiekio rekonstrukcija, dujotiekio vamzdžiai", "45231220 45231200 44163100"],
  ["scada, dispečerinis valdymas, dispečerinė valdymo sistema, telemechanika", "42961200 48921000 42961000 32441300"],
  ["padangos, automobilių padangos, žieminės padangos, vasarinės padangos", "34350000 34351100 34352000"],
  ["sraigtasparnis, sraigtasparnio nuoma, helikopteris, malūnsparnis", "34711500 60400000"],
  ["mikrobangų krosnelė, mikrobangė", "39711362"],
  ["skalbimo paslaugos, drabužių skalbimas, rūbų skalbimas, cheminis valymas", "98310000 98311000"],
  ["spaudos darbai, spaudos paslaugos, lankstinukų spausdinimas, leidinių spausdinimas", "79800000 79810000 79823000"],
  ["gerbūvis, aplinkos sutvarkymas, teritorijos sutvarkymas", "45112700 45236000 45112710"],
  ["medicininės pirštinės, vienkartinės pirštinės, nitrilinės pirštinės", "18424300 33141420"],
  ["dirbtinis intelektas", "72000000 48000000"],
  ["povandeninis kabelis, jūrinis kabelis, jūros kabelis", "45231400 31321300 32562100"]
];
var SAVOKOS = SAVOKU_SARASAS.map(function (s) {
  return { raktai: s[0].split(",").map(function (f) { return zodziai(f).map(function (x) { return x.k; }); }).filter(function (r) { return r.length; }), kodai: s[1].split(" ") };
});

/* ---------------- Variklis ---------------- */
/* bvpz-zodziai.js eilutė: „kamienas|pirkimų skaičius|išskirtinumas %|kodas:dalis %,...“; kodai be galinių nulių, eilutės atskirtos nauja eilute ar kabliataškiu */
function isskleisk(s) {
  var Z = Object.create(null);
  s.split(/[;\n]/).forEach(function (e) {
    var d = e.split("|"); if (d.length !== 4) return;
    Z[d[0]] = { n: +d[1], i: +d[2] / 100, kodai: d[3].split(",").map(function (k) { var x = k.split(":"); return [(x[0] + "00000000").slice(0, 8), +x[1] / 100]; }) };
  });
  return Z;
}
function suskleisk(Z) {
  return Object.keys(Z).sort().map(function (k) {
    return [k, Z[k].n, Math.round(Z[k].i * 100), Z[k].kodai.map(function (x) { return x[0].replace(/0+$/, "") + ":" + Math.round(x[1] * 100); }).join(",")].join("|");
  }).join(";");
}
function sukurk(kodai, isPirkimu) {
  var N = kodai.length, docs = [], inv = Object.create(null), idf = Object.create(null), pagalKoda = Object.create(null), Z = typeof isPirkimu === "string" ? isskleisk(isPirkimu) : isPirkimu || {};
  kodai.forEach(function (c, i) {
    var tf = Object.create(null), lt = zodziai(c[1]), en = zodziai(c[2]);
    lt.forEach(function (x) { tf[x.k] = 1; });
    en.forEach(function (x) { if (!tf[x.k]) tf[x.k] = 0.6; });
    var k8 = c[0].slice(0, 8);
    docs.push({ code: c[0], k8: k8, sig: reiksmingas(k8), lt: c[1], en: c[2] || "", type: rusis(c[0]), tf: tf, zod: lt.concat(en), ltZ: lt.map(function (x) { return x.k; }), normLt: norm(c[1]) });
    pagalKoda[k8] = i;
    for (var t in tf) (inv[t] = inv[t] || []).push(i);
  });
  for (var t in inv) idf[t] = Math.log(1 + N / inv[t].length);
  var MAX_IDF = Math.log(1 + N);
  docs.forEach(function (d) { var s = 0; d.ltZ.forEach(function (k) { s += idf[k] * idf[k]; }); d.ilgis = Math.sqrt(s) || 1; });
  var pradzios = Object.create(null);   // pirmos 3 raidės -> kamienai (rašybos klaidoms ir formoms)
  Object.keys(inv).forEach(function (k) { (pradzios[k.slice(0, 3)] = pradzios[k.slice(0, 3)] || []).push(k); });

  function atstumas(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    var pr = [], i, j; for (j = 0; j <= b.length; j++) pr[j] = j;
    for (i = 1; i <= a.length; i++) {
      var d = [i], min = i;
      for (j = 1; j <= b.length; j++) { d[j] = Math.min(pr[j] + 1, d[j - 1] + 1, pr[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (d[j] < min) min = d[j]; }
      if (min > max) return max + 1;
      pr = d;
    }
    return pr[b.length];
  }
  /* Panašūs žodyno kamienai: tas pats ilgas pradžios dėmuo arba viena rašybos klaida */
  function panasus(k) {
    if (k.length < 5) return [];
    var out = [];
    (pradzios[k.slice(0, 3)] || []).forEach(function (x) {
      if (x === k || x.length < 4) return;
      var p = 0; while (p < x.length && p < k.length && x[p] === k[p]) p++;
      var tr = Math.min(x.length, k.length);
      if (p >= 5 && p >= tr - 1 && Math.abs(x.length - k.length) <= 4) out.push([x, 0.75 - 0.05 * Math.abs(x.length - k.length)]);
      else if (k.length >= 7 && x.length >= 7 && atstumas(k, x, 1) <= 1) out.push([x, 0.7]);
    });
    return out.sort(function (a, b) { return b[1] - a[1]; }).slice(0, 6);
  }

  function ieskok(uzklausa, pasirinkimai) {
    var P = pasirinkimai || {}, zz = zodziai(uzklausa), tuscia = { results: [], nezinomi: [], zodziai: zz };
    // Kodas: 2-8 skaitmenys, su kontroliniu skaitmeniu ar be jo
    var m = /^\s*(\d{2,8})(?:\s*-\s*\d)?\s*$/.exec(String(uzklausa == null ? "" : uzklausa));
    if (m) {
      var pr = m[1].length === 8 ? m[1].slice(0, reiksmingas(m[1])) : m[1];
      var r = docs.filter(function (d) { return d.k8.indexOf(pr) === 0; });
      r.sort(function (a, b) { return (b.k8 === m[1]) - (a.k8 === m[1]) || a.sig - b.sig || (a.k8 < b.k8 ? -1 : 1); });
      return { results: r.map(function (d) { return { d: d, c: 1, tikslus: d.k8 === m[1], kodel: { kodas: true } }; }), nezinomi: [], zodziai: [], pagalKoda: true };
    }
    var matyta = {}; zz = zz.filter(function (x) { return !matyta[x.k] && (matyta[x.k] = 1); });
    if (!zz.length) return tuscia;

    /* 1. Sąvokos (ranka) */
    var turi = {}; zz.forEach(function (x) { turi[x.k] = x.z; });
    var sav = Object.create(null), savZ = {};
    SAVOKOS.forEach(function (s) {
      s.raktai.forEach(function (r) {
        if (!r.every(function (k) { return turi[k]; })) return;
        r.forEach(function (k) { savZ[k] = 1; });
        s.kodai.forEach(function (k, i) { var v = (1 - i * 0.04) * (r.length > 1 ? 1.15 : 1); if (!sav[k] || sav[k].v < v) sav[k] = { v: v, k: r, z: r.map(function (x) { return turi[x]; }) }; });
      });
    });

    /* 2. Oficialūs aprašymai */
    var svoris = 0, q = zz.map(function (x) {
      var zinomas = inv[x.k], pan = zinomas ? [] : panasus(x.k), st = Z[x.k];
      var w = zinomas ? idf[x.k] : pan.length ? idf[pan[0][0]] : MAX_IDF * 0.85;
      if (st) w *= 0.35 + 0.65 * st.i;                   // kiek žodis pirkimuose išskiria objektą (0-1)
      if (PREKES[x.k] || PASLAUGOS[x.k]) w *= 0.4;       // rūšies žodis objekto neapibūdina
      svoris += w * w;
      return { k: x.k, z: x.z, w: w, pan: zinomas ? [[x.k, 1]] : pan, st: st, yra: !!(zinomas || pan.length || st || savZ[x.k]) };
    });
    var qIlgis = Math.sqrt(svoris) || 1, T = Object.create(null);
    q.forEach(function (x) {
      var geriausi = Object.create(null);
      x.pan.forEach(function (p) { inv[p[0]].forEach(function (i) { var v = p[1] * docs[i].tf[p[0]] * idf[p[0]]; if (!geriausi[i] || geriausi[i].v < v) geriausi[i] = { v: v, k: p[0] }; }); });
      for (var i in geriausi) {
        var o = T[i] = T[i] || { s: 0, z: [] }; o.s += x.w * geriausi[i].v;
        o.z.push(docs[i].zod.filter(function (y) { return y.k === geriausi[i].k; })[0].z);       // žodis taip, kaip jis parašytas žodyne
      }
    });

    /* 3. Pirkimai su tais pačiais žodžiais pavadinime */
    var L = Object.create(null), lsv = 0, poros = [];
    for (var a = 0; a < q.length; a++) for (var b = 0; b < q.length; b++) if (a !== b && Z[q[a].k + " " + q[b].k]) poros.push({ k: q[a].k + " " + q[b].k, z: q[a].z + " " + q[b].z, st: Z[q[a].k + " " + q[b].k], pora: 1 });
    q.concat(poros).forEach(function (x) {
      var w = x.st ? x.st.i * (x.pora ? PORA : 1) : x.pora ? 0 : 0.3;
      lsv += w; if (!x.st) return;
      x.st.kodai.forEach(function (p) {
        var i = pagalKoda[p[0]]; if (i === undefined) return;
        var o = L[i] = L[i] || { s: 0, g: null };
        o.s += w * p[1]; if (!o.g || w * p[1] > o.g.v) o.g = { v: w * p[1], z: x.z, d: p[1], n: x.st.n };
      });
    });

    // Sąvokos svoris - pagal tai, kurią užklausos dalį ji apima („elektros darbai“ užklausoje „elektros linijų tiesimo darbai“ - tik dalį)
    for (var s in sav) { var ap = 0; q.forEach(function (x) { if (sav[s].k.indexOf(x.k) >= 0) ap += x.w * x.w; }); sav[s].v *= Math.max(0.3, Math.pow(ap / (svoris || 1), 0.8)); }
    // Žodis, rodantis prekę ar paslaugą, kitos rūšies kodų nepaslepia, tik nuleidžia žemiau
    var r1 = zz.some(function (x) { return PREKES[x.k]; }), r2 = zz.some(function (x) { return PASLAUGOS[x.k]; }), linkme = r1 === r2 ? null : r1 ? "goods" : "services";

    var visi = {}, out = []; [T, L].forEach(function (o) { for (var i in o) visi[i] = 1; });
    for (s in sav) if (pagalKoda[s] !== undefined) visi[pagalKoda[s]] = 1;
    var qn = norm(uzklausa);
    for (var i in visi) {
      var d = docs[i], t = T[i] ? T[i].s / (qIlgis * d.ilgis) : 0, l = L[i] ? Math.sqrt(L[i].s / lsv) : 0, sv = sav[d.k8];
      t = Math.min(1, t);
      var tikslus = d.normLt === qn || t >= 0.93;
      var c = A * t + (1 - A) * l + (sv ? 0.6 * sv.v : 0) + (tikslus ? 0.5 : 0) + (qn.length >= 8 && d.normLt.indexOf(qn) === 0 ? 0.15 : 0);
      if (linkme && d.type !== linkme) c *= 0.6;
      if (P.tipas && d.type !== P.tipas) continue;
      if (c > 0.06) out.push({ d: d, c: c, t: t, l: l, tikslus: tikslus, kodel: { zodziai: T[i] ? T[i].z : [], savoka: sv ? sv.z : null, pirkimai: L[i] && L[i].g } });
    }
    out.sort(function (a, b) { return b.c - a.c || a.d.sig - b.d.sig || (a.d.k8 < b.d.k8 ? -1 : 1); });
    return { results: out, nezinomi: q.filter(function (x) { return !x.yra; }).map(function (x) { return x.z; }), zodziai: zz };
  }
  return { ieskok: ieskok, panasus: panasus, docs: docs, yraKodas: function (k) { return pagalKoda[String(k).slice(0, 8)] !== undefined; }, yraZodis: function (k) { return !!inv[k]; } };
}
var A = 0.35, PORA = 1.6;   // išmatuota 2026-12-15: docs/bvpz/sudaryk-zodzius.js „matuok“

root.GP_BVPZ_PAIESKA = { norm: norm, kamienas: kamienas, zodziai: zodziai, rusis: rusis, reiksmingas: reiksmingas, sukurk: sukurk, isskleisk: isskleisk, suskleisk: suskleisk, SAVOKOS: SAVOKOS };
})(typeof window !== "undefined" ? window : this);
