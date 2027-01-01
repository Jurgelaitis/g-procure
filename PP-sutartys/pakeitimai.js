/* ==========================================================================
 * PP-sutartys/pakeitimai.js - sutarties pakeitimų (susitarimų) logika (GP_PAKEITIMAI)
 *
 * Grynos funkcijos: duomenų forma, sutarčių formų nuostatos, kainos perskaičiavimas pagal indeksą,
 * patikros, susitarimo, skaičiavimo ir pagrindimo dokumentų turinys, pakeitimų sąrašas. Nieko nesaugo ir
 * nesiunčia - saugojimas, indeksų gavimas ir Word failai yra pakeitimai-ui.js ir dokumentas.js.
 *
 * 1 etapas (2026-11-28, naudotojo sprendimas): sutarties kortelė su pakeitimų sąrašu ir trys pakeitimų rūšys -
 *   ind - kainos perskaičiavimas pagal indeksą (peržiūros sąlyga numatyta Sutartyje),
 *   sub - subtiekėjo (subrangovo) pasitelkimas ar pakeitimas,
 *   asm - atsakingų asmenų pakeitimas.
 * Vienas susitarimas sudedamas iš kelių pakeitimų (blokų): 27 paskelbtų LITGRID susitarimų analizė (2026-11)
 * parodė, kad vienas dokumentas dažnai jungia kelis pakeitimus su skirtingu teisiniu pagrindu.
 *
 * Teisės nuorodos - tik iš shared/teises-nuorodos.js: PĮ perkantiesiems subjektams, VPĮ - perkančiajai organizacijai (UAB „EPSO-G“; nuo 2026-11-29).
 * Kainos peržiūros taisyklė imama iš konkrečios sutarties: IND - LITGRID sutarčių formų nuostatos
 * (perskaitytos iš PP-salygos/templates/sutartys/ 2026-11-28), naudotojas jas gali pakeisti.
 * Įrankis neteigia, kad pakeitimas atitinka įstatymą - parodo pagrindą ir patikrintas sąlygas.
 * ========================================================================== */
;(function (global) {
  "use strict";

  var VERSIJA = "2026-11-28", SCHEMA = 1, RAKTAS = "gprocure.pakeitimai";
  var RIBOS = { sutarciu: 200, ankstesniu: 60, bloku: 12, eiluciu: 8, tekstas: 300, ilgas: 4000, nariu: 9, zin: 2000, terminu: 10, mokejimu: 10 };

  /* ---------- pagalbinės ---------- */
  function turi(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
  function txt(v, max) {
    if (typeof v !== "string" && typeof v !== "number") return "";
    return String(v).replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, " ").replace(/[–—]/g, "-").trim().slice(0, max || RIBOS.tekstas);
  }
  function eilute1(v, max) { return txt(v, max).replace(/\s*\n\s*/g, " "); }
  function sk(v) { return typeof v === "number" && isFinite(v) ? v : null; }
  function teig(v) { var n = sk(v); return n != null && n >= 0 ? n : null; }
  function apvalink(n, d) {
    if (n == null || !isFinite(n) || d == null) return n;
    var r = +(Math.round(+(Math.abs(n) + "e" + d)) + "e-" + d);
    return isFinite(r) ? (n < 0 ? -r : r) : n;
  }
  function r2(n) { return apvalink(n, 2); }
  function fiks(n, d) {
    if (n == null || !isFinite(n)) return "";
    var s = Math.abs(n).toFixed(d).split("."), sv = s[0].replace(/\B(?=(\d{3})+$)/g, " ");
    return (n < 0 ? "-" : "") + sv + (d ? "," + s[1] : "");
  }
  function eur(n) { return fiks(n, 2); }
  function proc(n, d) { return fiks(n, d == null ? 2 : d); }
  function dataISO(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s == null ? "" : s));
    if (!m) return "";
    var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] && +m[1] >= 1990 && +m[1] <= 2100 ? m[0] : "";
  }
  var MEN_K = ["sausio", "vasario", "kovo", "balandžio", "gegužės", "birželio", "liepos", "rugpjūčio", "rugsėjo", "spalio", "lapkričio", "gruodžio"];
  function dataZ(iso) {
    var d = dataISO(iso);
    return d ? d.slice(0, 4) + " m. " + MEN_K[+d.slice(5, 7) - 1] + " " + (+d.slice(8)) + " d." : "";
  }
  function menZ(m) { var I = global.GP_OSP_INDEKSAI; return I ? I.menuoZodziais(m) : String(m || ""); }
  function menuo(s) { var I = global.GP_OSP_INDEKSAI; return I ? I.menuo(s) : null; }
  function pridekDienas(iso, n) {
    var d = dataISO(iso);
    if (!d) return "";
    var x = new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8) + n));
    return x.toISOString().slice(0, 10);
  }
  /* Šalies ar subtiekėjo pavadinimo linksnis: „Rangovas“ -> „Rangovo“ (k), „Rangovui“ (n), „Rangovą“ (g), „Rangovu“ (i), „Rangovų“ (kd). */
  function link(z, l) {
    z = String(z || "");
    if (!/as$/.test(z)) return z;
    var k = z.slice(0, -2);
    return l === "k" ? k + "o" : l === "n" ? k + "ui" : l === "g" ? k + "ą" : l === "i" ? k + "u" : l === "kd" ? k + "ų" : z;
  }
  function didz(t) { var D = global.GP_DOCX_STILIAI; return D && D.didziosiomis ? D.didziosiomis(t) : String(t).toUpperCase(); }

  /* ---------- taikomas įstatymas (2026-11-29): perkantysis subjektas - PĮ, perkančioji organizacija (UAB „EPSO-G“) - VPĮ ----------
     Lemia Sutarties įrašo laukas „istatymas“ (žmogaus pasirinktas), kitaip - pirkimo vykdytojo įprastas įstatymas (GP_ORG), kitaip - PĮ.
     REZ - dabartinės sutarties įstatymas: jį nustato kiekviena viešoji funkcija, gaunanti sutarties įrašą (žr. eksportą), ir nustatykRezima(). */
  var REZ = "PI";
  function rezimas(S) {
    var s = S && S.sutartis ? S.sutartis : S, O = global.GP_ORG;
    if (!s || typeof s !== "object") return "PI";
    if (s.istatymas === "PI" || s.istatymas === "VPI") return s.istatymas;
    var o = O && O.pagalId && s.vykdytojas ? O.pagalId(s.vykdytojas) : null;
    return o && o.rezimasTiketinas === "VPI" ? "VPI" : "PI";
  }
  function rezimasPagalVykdytoja(s) { var O = global.GP_ORG, o = O && O.pagalId && s && s.vykdytojas ? O.pagalId(s.vykdytojas) : null; return o ? (o.rezimasTiketinas === "VPI" ? "VPI" : "PI") : ""; }
  function nustatykRezima(S) { REZ = rezimas(S); return REZ; }
  function vpi() { return REZ === "VPI"; }
  function santrumpa(r) { return (r || REZ) === "VPI" ? "VPĮ" : "PĮ"; }
  function istatymoPav(r) { var T = global.GP_TEISE; try { return T ? T.aktas(r || REZ).pavadinimas : ""; } catch (e) { return ""; } }
  /* Pirkimo vykdytojo sąvoka pagal įstatymą: v - vardininkas, k - kilmininkas, n - naudininkas */
  function vykdytojoSav(l) {
    return vpi() ? ({ v: "perkančioji organizacija", k: "perkančiosios organizacijos", n: "perkančiajai organizacijai" })[l || "v"]
      : ({ v: "perkantysis subjektas", k: "perkančiojo subjekto", n: "perkančiajam subjektui" })[l || "v"];
  }
  /* ---------- teisės nuorodos (tik iš registro) ---------- */
  function cit(raktas, r) { var T = global.GP_TEISE; try { return T ? T.cit(raktas, r || REZ) : ""; } catch (e) { return ""; } }
  function apie(raktas, r) { var T = global.GP_TEISE; try { return T ? T.apie(raktas, r || REZ) : ""; } catch (e) { return ""; } }
  /* „PĮ 97 str. 1 d. 1 p.“ -> „... įstatymo 97 straipsnio 1 dalies 1 punktu“ (įnagininkas, kaip LITGRID susitarimuose);
     „PĮ 97 str. 1 d. 4 p. b papunktis“ -> „... 97 straipsnio 1 dalies 4 punkto b papunkčiu“. */
  function ilgas(raktas) {
    var c = cit(raktas), m = /^V?PĮ (\d+) str\.(?: (\d+) d\.)?(?: (\d+) p\.)?(?: ([a-z]) papunktis)?$/.exec(c), T = global.GP_TEISE;
    /* Civilinis kodeksas (vienašalis nutraukimas, 2026-12-01): „CK 6.217 str. 1 d.“ -> „Lietuvos Respublikos civilinio kodekso 6.217 straipsnio 1 dalimi“ */
    var ck = /^CK (\d+\.\d+) str\.(?: (\d+) d\.)?$/.exec(c);
    if (ck && T) return T.aktas("CK").pavadinimas.replace(/civilinis kodeksas$/, "civilinio kodekso") + " " + ck[1] + (ck[2] ? " straipsnio " + ck[2] + " dalimi" : " straipsniu");
    if (!m || !T) return "";
    var pav = T.aktas(REZ).pavadinimas.replace(/įstatymas$/, "įstatymo");
    return pav + " " + m[1] + (m[4] && m[3] ? " straipsnio " + m[2] + " dalies " + m[3] + " punkto " + m[4] + " papunkčiu" : m[3] ? " straipsnio " + m[2] + " dalies " + m[3] + " punktu" : m[2] ? " straipsnio " + m[2] + " dalimi" : " straipsniu");
  }
  /* Pagrindų sakiniai - PĮ 97 str. 1 ir 2 d. operatyvusis tekstas (e-tar, aktuali redakcija; pirmą kartą perskaityta 2026-11-28, 1 d. 4 p. - 2026-11-29;
     visi sakiniai pažodžiui sutikrinti su e-tar 2026-12-07, ketvirtas pilotas: 1 p. trūko „atlyginimų darbuotojams peržiūrą“ ir „objekto“, 2 p. -
     ekonominių ar techninių priežasčių pavyzdžių, 4 p. a papunktyje - „laikantis ... 1 punkte nustatytų reikalavimų“, 2 d. - „atitinkamų“).
     Sakinys perteikia punkto sąlygas; kryžminės nuorodos į to paties straipsnio dalis („kaip nustatyta šio straipsnio 4 dalyje“ ir pan.) ir sakiniai
     „Tokiais pakeitimais negali būti siekiama išvengti ...“ nekartojami. {1P} - nuoroda į 1 d. 1 p. iš registro (vietininku, numeris modulyje nerašomas). */
  var PAGRINDAI = {
    perziuros_salygos: { trumpai: "iš anksto numatyta peržiūros sąlyga ar pasirinkimo galimybė",
      sakinys: "Sutartis jos galiojimo laikotarpiu gali būti keičiama neatliekant naujos pirkimo procedūros, kai pakeitimas, neatsižvelgiant į jo piniginę vertę, iš anksto buvo aiškiai, tiksliai ir nedviprasmiškai suformuluotas pirkimo dokumentuose nustatant Sutarties peržiūros, įskaitant kainos indeksavimą, atlyginimų darbuotojams peržiūrą, sąlygas ar pasirinkimo galimybes, įskaitant Sutarties termino, perkamų kiekių, apimties, objekto pakeitimą" },
    keitimas_papildomi: { trumpai: "papildomi darbai, paslaugos ar prekės iš to paties tiekėjo",
      sakinys: "Sutartis jos galiojimo laikotarpiu gali būti keičiama neatliekant naujos pirkimo procedūros, kai prireikia iš to paties tiekėjo pirkti papildomų darbų, paslaugų ar prekių, kurie nebuvo įtraukti į pirminį pirkimą, tiekėjo pakeitimas negalimas dėl ekonominių ar techninių priežasčių, tokių kaip pagal pirminį pirkimą įsigytos įrangos, paslaugų ar įrenginių, programinės įrangos pakeičiamumo ir sąveikumo reikalavimų užtikrinimas, ir dėl to, kad perkančiajam subjektui sukeltų didelių nepatogumų ar nemažą išlaidų dubliavimą, o atskiro pakeitimo vertė neviršija 50 procentų pradinės Sutarties vertės" },
    keitimas_nenumatytos: { trumpai: "aplinkybės, kurių nebuvo galima numatyti",
      sakinys: "Sutartis jos galiojimo laikotarpiu gali būti keičiama neatliekant naujos pirkimo procedūros, kai pakeitimo būtinybė atsirado dėl aplinkybių, kurių protingas ir apdairus perkantysis subjektas negalėjo numatyti, pakeitimu iš esmės nepakeičiamas Sutarties pobūdis, o atskiro pakeitimo vertė neviršija 50 procentų pradinės Sutarties vertės" },
    keitimas_mazos_vertes: { trumpai: "nedidelės vertės pakeitimas (vertės ribos)",
      sakinys: "Sutartis jos galiojimo laikotarpiu gali būti keičiama neatliekant naujos pirkimo procedūros, kai bendra atskirų pakeitimų pagal šią dalį vertė neviršija atitinkamų tarptautinio pirkimo vertės ribų ir 10 procentų pradinės Sutarties vertės prekių ar paslaugų pirkimo atveju arba 15 procentų - darbų pirkimo atveju, o pakeitimu iš esmės nepakeičiamas Sutarties pobūdis" },
    keitimas_neesminis: { trumpai: "pakeitimas nėra esminis",
      sakinys: "Sutartis jos galiojimo laikotarpiu gali būti keičiama neatliekant naujos pirkimo procedūros, kai pakeitimas, neatsižvelgiant į jo vertę, nėra esminis" },
    /* PĮ 97 str. 1 d. 4 p. (perskaityta e-tar 2026-11-29, sutikrinta 2026-12-07) */
    keitimas_salies_perimimas: { trumpai: "pradinio tiekėjo reorganizavimas, atskyrimas, restruktūrizavimas ar bankrotas",
      sakinys: "Sutartis jos galiojimo laikotarpiu gali būti keičiama neatliekant naujos pirkimo procedūros, kai dėl pradinio tiekėjo reorganizavimo, įskaitant jungimą ir skaidymą, atskyrimo, restruktūrizavimo ar bankroto procedūros pradinio tiekėjo teises ir pareigas visiškai arba iš dalies perima kitas tiekėjas, atitinkantis anksčiau pirkimo dokumentuose nustatytus kvalifikacinius reikalavimus, o toks tiekėjo pakeitimas nelemia kitų esminių Sutarties pakeitimų" },
    keitimas_salies_salyga: { trumpai: "tiekėjo pakeitimas pagal iš anksto numatytą Sutarties sąlygą",
      sakinys: "Sutartis jos galiojimo laikotarpiu gali būti keičiama neatliekant naujos pirkimo procedūros, kai Sutarties šalis, su kuria perkantysis subjektas sudarė Sutartį, pakeičiama nauja Sutarties šalimi įgyvendinant pirkimo dokumentuose iš anksto nedviprasmiškai, laikantis {1P} nustatytų reikalavimų, suformuluotą Sutarties peržiūros sąlygą ar pasirinkimo galimybę" },
    keitimas_salies_subtiekejai: { trumpai: "perkantysis subjektas prisiima tiekėjo įsipareigojimus subtiekėjams",
      sakinys: "Sutartis jos galiojimo laikotarpiu gali būti keičiama neatliekant naujos pirkimo procedūros, kai pats perkantysis subjektas prisiima tiekėjo įsipareigojimus subtiekėjų atžvilgiu, o pirkimo dokumentuose buvo nustatyta tiesioginio atsiskaitymo su subtiekėjais galimybė" },
    /* Vienašalis nutraukimas (2026-12-01): Civilinio kodekso 6.217 str. 1, 3 ir 5 d., PĮ 98 str. 1 d. / VPĮ 90 str. 1 d. (perskaityta e-tar 2026-12-01) */
    ck_esminis_pazeidimas: { trumpai: "esminis Sutarties pažeidimas",
      sakinys: "šalis gali nutraukti sutartį, jeigu kita šalis jos neįvykdo ar netinkamai įvykdo ir tai yra esminis sutarties pažeidimas" },
    ck_papildomas_terminas: { trumpai: "Sutartis neįvykdyta per papildomai nustatytą terminą",
      sakinys: "kai sutarties įvykdymo terminas praleistas, nukentėjusi šalis gali nutraukti sutartį, jeigu kita šalis jos neįvykdo per papildomai nustatytą terminą" },
    ck_sutartyje_numatyti: { trumpai: "Sutartyje numatytas nutraukimo atvejis",
      sakinys: "vienašališkai sutartis gali būti nutraukta joje numatytais atvejais" },
    nutraukimas_istatymas: { trumpai: "įstatyme nurodytas pagrindas (pažeistos keitimo taisyklės, tiekėjas turėjo būti pašalintas, Teisingumo Teismo sprendimas, nacionalinis saugumas)",
      sakinys: "perkantysis subjektas gali vienašališkai nutraukti pirkimo sutartį įstatyme nurodytais atvejais" }
  };
  /* VPĮ 89 str. tekstas (e-tar, aktuali redakcija, perskaityta 2026-11-29, pažodžiui sutikrinta 2026-12-07): sandara ta pati; skiriasi sąvokos
     (perkančioji organizacija), 1 d. 2 p. („kai būtina“, be programinės įrangos), 1 d. 3 p. („pakeitimo poreikis“) ir 1 d. 4 p. b ir c papunkčiai
     („kvalifikacijos reikalavimus“, „dėl subtiekėjų“). 1 d. 1 p., 5 p. ir 2 d. turinys - toks pat kaip PĮ (bendras sakinys). */
  var PAGRINDAI_VPI = {
    keitimas_papildomi: { sakinys: "Sutartis jos galiojimo laikotarpiu gali būti keičiama neatliekant naujos pirkimo procedūros, kai būtina iš to paties tiekėjo pirkti papildomų darbų, paslaugų ar prekių, kurie nebuvo įtraukti į pirminį pirkimą, tiekėjo pakeitimas negalimas dėl ekonominių ar techninių priežasčių, tokių kaip pagal pirminį pirkimą įsigytos įrangos, paslaugų ar įrenginių pakeičiamumo ir sąveikumo reikalavimų užtikrinimas, ir dėl to, kad perkančiajai organizacijai sukeltų didelių nepatogumų ar nemažą išlaidų dubliavimą, o atskiro pakeitimo vertė neviršija 50 procentų pradinės Sutarties vertės" },
    keitimas_nenumatytos: { sakinys: "Sutartis jos galiojimo laikotarpiu gali būti keičiama neatliekant naujos pirkimo procedūros, kai pakeitimo poreikis atsirado dėl aplinkybių, kurių protinga ir apdairi perkančioji organizacija negalėjo numatyti, pakeitimas iš esmės nepakeičia Sutarties pobūdžio, o atskiro pakeitimo vertė neviršija 50 procentų pradinės Sutarties vertės" },
    keitimas_salies_perimimas: { sakinys: "Sutartis jos galiojimo laikotarpiu gali būti keičiama neatliekant naujos pirkimo procedūros, kai dėl pradinio tiekėjo reorganizavimo, įskaitant jungimą ir skaidymą, atskyrimo, restruktūrizavimo ar bankroto procedūros, pradinio tiekėjo teises ir pareigas visiškai arba iš dalies perima kitas tiekėjas, atitinkantis anksčiau pirkimo dokumentuose nustatytus kvalifikacijos reikalavimus, o toks tiekėjo pakeitimas nelemia kitų esminių Sutarties pakeitimų" },
    keitimas_salies_salyga: { sakinys: "Sutartis jos galiojimo laikotarpiu gali būti keičiama neatliekant naujos pirkimo procedūros, kai Sutarties šalis, su kuria perkančioji organizacija sudarė Sutartį, pakeičiama nauja Sutarties šalimi įgyvendinant pirkimo dokumentuose iš anksto nedviprasmiškai, laikantis {1P} nustatytų reikalavimų, suformuluotą Sutarties peržiūros sąlygą ar pasirinkimo galimybę" },
    keitimas_salies_subtiekejai: { trumpai: "perkančioji organizacija prisiima tiekėjo įsipareigojimus dėl subtiekėjų",
      sakinys: "Sutartis jos galiojimo laikotarpiu gali būti keičiama neatliekant naujos pirkimo procedūros, kai pati perkančioji organizacija prisiima tiekėjo įsipareigojimus dėl subtiekėjų, o pirkimo dokumentuose buvo nustatyta tiesioginio atsiskaitymo su subtiekėjais galimybė" },
    nutraukimas_istatymas: { sakinys: "perkančioji organizacija gali vienašališkai nutraukti pirkimo sutartį įstatyme nurodytais atvejais" }
  };
  /* „PĮ 97 str. 1 d. 1 p.“ -> „to paties įstatymo 97 straipsnio 1 dalies 1 punkte“ (vietininkas; numeris - iš registro). Neatpažinus - bendra nuoroda. */
  function vietininkuPunktas(raktas) {
    var m = /^V?PĮ (\d+) str\. (\d+) d\. (\d+) p\.$/.exec(cit(raktas));
    return m ? "to paties įstatymo " + m[1] + " straipsnio " + m[2] + " dalies " + m[3] + " punkte" : "įstatyme peržiūros sąlygoms";
  }
  /* Pagrindo trumpas aprašas ir sakinys pagal taikomą įstatymą */
  function pagrindas(k) {
    var b = PAGRINDAI[k]; if (!b) return null;
    var v = vpi() && PAGRINDAI_VPI[k];
    var x = v ? { trumpai: v.trumpai || b.trumpai, sakinys: v.sakinys || b.sakinys } : { trumpai: b.trumpai, sakinys: b.sakinys };
    if (x.sakinys.indexOf("{1P}") >= 0) x.sakinys = x.sakinys.replace("{1P}", function () { return vietininkuPunktas("perziuros_salygos"); });
    return x;
  }
  /* Šaltiniai, kuriais remiasi patikros (rodomi įrankyje ir pagrindime). VPT gairės - rekomendacinio pobūdžio ir parengtos iki 2022-12-13 įstatymo
     pakeitimo: jose minima bendra 100 procentų riba papildomiems darbams ir nenumatytoms aplinkybėms įstatyme nebėra. */
  /* Teismų praktika, kuria remiasi patikros (perskaityta Liteko 2026-11-28; dauguma bylų - pagal VPĮ 89 str., kurio pagrindai, kaip nurodė LAT byloje
     e3K-3-245-916/2023, iš esmės atitinka PĮ 97 str.). Tekstas - trumpas teismo išaiškinimo perpasakojimas, ne citata. */
  var LITEKO = "https://liteko.teismai.lt/viesasprendimupaieska/tekstas.aspx?id=";
  var PRAKTIKA = {
    "e3K-3-349-469/2023": { teismas: "LAT", data: "2023-12-19", id: "e6313119-01d4-45b1-a456-e920ebc3c2af",
      teze: "keitimo sąlyga turi nustatyti ne tik galimybę keisti, bet ir pakeitimų apimtį, pobūdį ir aplinkybes; ja galima remtis tik iš anksto aprašytoje situacijoje" },
    "e3K-3-325-916/2023": { teismas: "LAT", data: "2023-12-19", id: "88462ea9-4067-4e90-933d-1bd26926e3b8",
      teze: "kas remiasi nedidelės vertės pakeitimų dalimi ar kainos peržiūros sąlyga, turi įrodyti, kad ribos neviršytos ir sąlygos įvykdytos; indekso kategorijos pakeisti negalima, jei Sutartis to nenumato" },
    "e3K-3-245-916/2023": { teismas: "LAT", data: "2023-09-28", id: "8d2d1548-b1e9-4f77-a5a8-b3614ff2de83", istatymas: "PĮ",
      teze: "kainą dėl mažesnės darbų apimties galima sumažinti be keitimo tik tada, kai pirkimo dokumentai ir Sutartis aiškiai nustato galimybę, apimtį ir aplinkybes; vien sąmatoje išvardyti galimai nereikalingi darbai tokia sąlyga nėra" },
    "e3K-3-26-969/2021": { teismas: "LAT", data: "2021-02-24", id: "45296e5b-6a08-4bed-b74b-68ffdcf7acb3", istatymas: "PĮ",
      teze: "dalies darbų atsisakymas yra Sutarties pakeitimas; Sutarties sąlyga atsisakyti siejama su tuo, kad darbų nebereikia apskritai, o ne tik iš šio tiekėjo; taikoma įstatymo redakcija, galiojusi atsiradus poreikiui keisti" },
    "e3K-3-39-378/2020": { teismas: "LAT", data: "2020-10-14", id: "f4fe3f3f-068c-449f-976f-cb62e3e087d7",
      teze: "termino ir kitų nepiniginių sąlygų keitimas vertinamas pagal neesminio pakeitimo pagrindą; ar pakeitimas būtų sudominęs daugiau tiekėjų, vertinama kaip galimybė (de jure)" },
    "e3K-3-220-969/2020": { teismas: "LAT", data: "2020-07-03", id: "ca890c6b-eec6-4da0-966c-4e0bd0240135",
      teze: "pratęsimu laikoma ir galimybė dirbti ilgiau be konkrečios datos; kai darbų trukmė buvo pasiūlymų vertinimo kriterijus, toks pratęsimas iškreipė ekonominę pusiausvyrą rangovo naudai" },
    "eA-227-415/2025": { teismas: "LVAT", data: "2025-02-05", id: "ea174f41-f6cd-4161-98eb-d7983365a715",
      teze: "bendra sąlyga be aplinkybių nėra keitimo sąlyga; papildomų darbų vertė su 15 procentų riba lyginta neatimant atsisakytų darbų; pratęsus terminą nepratęstas užtikrinimas ir draudimas pakeitė pusiausvyrą rangovo naudai" },
    "e2A-455-790/2024": { teismas: "LApT", data: "2024-08-01", id: "41932207-2390-4adc-8544-e2af4e033d5d",
      teze: "subtiekėjas - tas, kuris pats vykdo dalį Sutarties; finansuotojas ar užtikrinimą už tiekėją pateikiantis asmuo subtiekėju nėra" },
    "e2A-193-934/2026": { teismas: "LApT", data: "2026-05-14", id: "1f7daf24-f5c5-4d0c-aa93-5583c12ddb21",
      teze: "kai Sutartis subtiekėjų keitimo tvarkos nenustato, keisti galima tik jei pakeitimas nėra esminis; naujas subtiekėjas vertinamas pagal pirkimo kvalifikacijos ir pašalinimo reikalavimus" },
    /* Vienašalis nutraukimas (perskaityta Liteko 2026-12-01) */
    "e3K-3-180-469/2023": { teismas: "LAT", data: "2023-04-06", id: "0a7b9b01-61a0-42ca-9eb9-ab85b949cbe9",
      teze: "sutartį vienašališkai galima nutraukti dėl esminio pažeidimo (CK 6.217 str. 2 d.), kai ji neįvykdoma per papildomai nustatytą terminą (CK 6.209 ir 6.217 str. 3 d.) ir sutartyje numatytais atvejais (CK 6.217 str. 5 d.); nutraukimo pagrindas turi būti realus ir įrodytas, formalus pažeidimas be neigiamų pasekmių nėra esminis, o ilgai toleruojant pažeidimus teisė nutraukti gali būti prarasta" },
    "e3K-3-7-378/2026": { teismas: "LAT", data: "2026-02-11", id: "c006a599-4c30-4062-b0bc-58add8b4407e",
      teze: "papildomą terminą nustatyti būtina, kai pažeidimas nėra esminis ar trūkumus galima ištaisyti; kai pažeidimas esminis ir neištaisomas, sutartį galima nutraukti nenustačius papildomo termino; sutartyje išvardyti pagrindai neriboja CK 6.217 str. 2 d., o nutraukimo teisėtumas vertinamas pagal aplinkybes, buvusias nutraukimo metu" }
  };
  var TEISMAI = { LAT: "Lietuvos Aukščiausiojo Teismo", LVAT: "Lietuvos vyriausiojo administracinio teismo", LApT: "Lietuvos apeliacinio teismo" };
  function bylos(nr) { var x = PRAKTIKA[nr]; return x ? x.teismas + " byla Nr. " + nr : nr; }
  function praktikosEilute(nr) {
    var x = PRAKTIKA[nr];
    return TEISMAI[x.teismas] + " " + dataZ(x.data) + " nutartis byloje Nr. " + nr + (x.istatymas ? " (pagal PĮ)" : "") + ": " + x.teze + ".";
  }
  /* Kurios bylos pagrindžia bloko patikras. */
  function blokoPraktika(b) {
    var pg = blokoPagrindas(b), o = [];
    if (b.tipas === "ind") o.push("e3K-3-349-469/2023", "e3K-3-325-916/2023");
    if (b.tipas === "pap") { o.push("eA-227-415/2025"); if (pg === "keitimas_mazos_vertes") o.push("e3K-3-325-916/2023"); if (pg === "perziuros_salygos") o.push("e3K-3-349-469/2023"); }
    if (b.tipas === "ats") o.push("e3K-3-245-916/2023", "e3K-3-26-969/2021");
    if (b.tipas === "ter") o.push("e3K-3-220-969/2020", "eA-227-415/2025");
    if (b.tipas === "kit" && pg === "keitimas_nenumatytos") o.push("eA-227-415/2025");
    if (b.tipas === "sub") o.push("e2A-455-790/2024", "e2A-193-934/2026");
    if (pg === "keitimas_salies_salyga") o.push("e3K-3-349-469/2023");
    if (pg === "keitimas_neesminis" && b.tipas !== "sub" && b.tipas !== "asm") o.push("e3K-3-39-378/2020");
    if (b.tipas === "nutr" && pg !== "nutraukimas_istatymas") o.push("e3K-3-180-469/2023", "e3K-3-7-378/2026");
    return o.filter(function (x, i, a) { return a.indexOf(x) === i; });
  }
  var SALTINIAI = {
    vpt: { pav: "VPT Sutarčių keitimo gairės (v1.1, 2019-04-25)", url: "https://vpt.lrv.lt/uploads/vpt/documents/files/mp/sutarciu_keitimo_gaires.pdf",
      pastaba: "Rekomendacinio pobūdžio; parengtos iki 2022-12-13 Pirkimų įstatymo ir Viešųjų pirkimų įstatymo pakeitimų, todėl jose minimos bendros 100 procentų ribos papildomiems darbams ir nenumatytoms aplinkybėms įstatyme nebėra." }
  };

  /* ---------- sutarčių formos ---------- */
  var FORMOS = {
    EKS: { pav: "Eksploatavimo darbų sutartis", pirkejas: "Užsakovas", tiekejas: "Rangovas", sub: "subrangovas" },
    SR: { pav: "Statybos rangos sutartis", pirkejas: "Užsakovas", tiekejas: "Rangovas", sub: "subrangovas" },
    PSR: { pav: "Projektavimo ir statybos rangos sutartis", pirkejas: "Užsakovas", tiekejas: "Rangovas", sub: "subrangovas" },
    DARBAI: { pav: "Darbų pirkimo-pardavimo sutartis", pirkejas: "Užsakovas", tiekejas: "Rangovas", sub: "subrangovas" },
    PPS: { pav: "Projektavimo paslaugų sutartis", pirkejas: "Užsakovas", tiekejas: "Projektuotojas", sub: "subtiekėjas" },
    PREKES: { pav: "Prekių pirkimo-pardavimo sutartis", pirkejas: "Pirkėjas", tiekejas: "Tiekėjas", sub: "subtiekėjas" },
    PASLAUGOS: { pav: "Paslaugų pirkimo-pardavimo sutartis", pirkejas: "Pirkėjas", tiekejas: "Tiekėjas", sub: "subtiekėjas" },
    /* VPT tipinės sąlygos (VPĮ 87 str. 1 d.) - perkančiųjų organizacijų (UAB „EPSO-G“) sutartims, nuo 2026-11-29 */
    VPT_PREKES: { pav: "Prekių pirkimo-pardavimo sutartis (VPT tipinės sąlygos)", pirkejas: "Pirkėjas", tiekejas: "Tiekėjas", sub: "subtiekėjas", vpt: "prekes" },
    VPT_PASLAUGOS: { pav: "Paslaugų pirkimo-pardavimo sutartis (VPT tipinės sąlygos)", pirkejas: "Pirkėjas", tiekejas: "Tiekėjas", sub: "subtiekėjas", vpt: "paslaugos" },
    KITA: { pav: "Kita arba ankstesnė sutarties forma", pirkejas: "Pirkėjas", tiekejas: "Tiekėjas", sub: "subtiekėjas" }
  };
  /* VPT tipinės sutarčių sąlygos (perskaityta e-tar 2026-11-29; aktuali redakcija nuo 2025-05-01). nuo - taikomos pirkimo procedūroms, pradėtoms
     nuo šios dienos (įsakymų 2.2 p.); neskelbiamų derybų, mažos vertės ir VPĮ 87 str. 5 d. pirkimams - rekomendacinės (2.1 p.).
     Prekių tipinių sąlygų pradinėje redakcijoje (iki 2025-04-17 įsakymo Nr. 1S-51, galioja nuo 2025-05-01) kainų pokyčio ribos nebuvo, o laikotarpis
     skaičiuotas nuo Sutarties įsigaliojimo dienos; paslaugų - 5.3.3.1 papunktis nuo pradžios toks kaip dabar. */
  var VPT_TIPINES = {
    prekes: { aktas: "VPT direktoriaus 2024-02-08 įsakymas Nr. 1S-19", redakcija: "2025-04-17 įsakymo Nr. 1S-51 redakcija", nuo: "2024-03-01", redakcijaNuo: "2025-05-01",
      url: "https://www.e-tar.lt/portal/lt/legalAct/383cf990c70811eea5a28c81c82193a8/asr" },
    paslaugos: { aktas: "VPT direktoriaus 2024-12-30 įsakymas Nr. 1S-209", redakcija: "2025-04-17 įsakymo Nr. 1S-52 redakcija", nuo: "2025-03-01", redakcijaNuo: "",
      url: "https://www.e-tar.lt/portal/lt/legalAct/c9633836c69e11efa5ddd96c482819f5/asr" }
  };
  function vptTipines(s) { var f = turi(FORMOS, s && s.forma) ? FORMOS[s.forma] : null; return f && f.vpt ? VPT_TIPINES[f.vpt] : null; }
  function forma(s) { return turi(FORMOS, s && s.forma) ? FORMOS[s.forma] : FORMOS.KITA; }
  function salisP(s) { return (s && s.salisP) || forma(s).pirkejas; }
  function salisT(s) { return (s && s.salisT) || forma(s).tiekejas; }

  /* Kainos peržiūros taisyklės pagal LITGRID sutarčių formas. eilutes: [indeksas, kam taikoma (naudininku), ar su suma, ar slenksčiui]. */
  var T_RANGA = "Perskaičiuotos sumos mokamos tik už tuos Darbus, kurie bus priimti po šio Susitarimo įsigaliojimo.";
  var E_RANGA = [["sski_visos", "", false, true], ["sski_med", "neatliktų statybos darbų medžiagų ir gaminių daliai", true, false],
    ["sski_mas", "neatliktų statybos darbų mašinų ir mechanizmų darbo daliai", true, false], ["sski_du", "neatliktų statybos darbų darbo užmokesčio ir pridėtinių išlaidų daliai", true, false]];
  var IND = {
    EKS: { formule: "koef", slenkstis: 5, grieztas: false, minMen: 6, pirmamTaikoma: true, kTikslumas: null, pradzia: "pasiulymu", dok: "bendrųjų sąlygų", punktas: "7.3",
      eilutes: [["sski_visos", "likusiai neaktuotai Sutarties kainai", true, true], ["sski_du", "Darbų įkainiams", false, false], ["sski_med", "Medžiagų įkainiams", false, false]],
      taikymas: "Perskaičiuoti įkainiai taikomi už tuos Darbus, kurių numatoma pradžia yra vėlesnė nei šio Susitarimo sudarymo mėnesio 25 diena, ir tik tiems Darbams, kurie atliekami po to, kai Šalys pasirašė šį Susitarimą." },
    SR: { formule: "koef", slenkstis: 5, grieztas: false, minMen: 6, pirmamTaikoma: true, kTikslumas: 3, pradzia: "pasiulymu", dok: "bendrųjų sąlygų", punktas: "7.3", eilutes: E_RANGA, taikymas: T_RANGA, garantija: true },
    PSR: { formule: "koef", slenkstis: 5, grieztas: false, minMen: 6, pirmamTaikoma: true, kTikslumas: 3, pradzia: "pasiulymu", dok: "bendrųjų sąlygų", punktas: "8.3", eilutes: E_RANGA, taikymas: T_RANGA, garantija: true },
    DARBAI: { formule: "koef", slenkstis: 5, grieztas: false, minMen: 6, pirmamTaikoma: false, kTikslumas: null, pradzia: "pasiulymu", dok: "bendrųjų sąlygų", punktas: "", eilutes: E_RANGA, taikymas: T_RANGA, garantija: true },
    PPS: { formule: "koef", slenkstis: 5, grieztas: false, minMen: 6, pirmamTaikoma: true, kTikslumas: null, pradzia: "pasiulymu", dok: "bendrųjų sąlygų", punktas: "",
      eilutes: [["sski_du", "Užsakovui neperduotų (neužaktuotų) Paslaugų vertei", true, true]], taikymas: "Perskaičiuojama tik Užsakovui neperduotų (neužaktuotų) Paslaugų vertė.", garantija: true },
    PREKES: { formule: "proc", slenkstis: 5, grieztas: true, minMen: 6, pirmamTaikoma: true, kTikslumas: 1, pradzia: "isigaliojimo", dok: "specialiųjų sąlygų", punktas: "5.3.1.2",
      eilutes: [["vki", "neišpirktai Sutarties daliai", true, true]], taikymas: "Perskaičiuota kaina (įkainiai) taikoma tik tai Sutarties daliai, kuri nėra išpirkta, t. y. Prekėms, kurios nėra priimtos ir apmokėtos.",
      /* SS 5.3.1.2.9 (LITGRID formų šablonai PP-salygos/templates/sutartys, perskaityta 2026-12-07, ketvirtas pilotas): susitarimas sudaromas per 30 d. nuo
         tinkamo prašymo gavimo dienos; prekėms (paslaugoms), pristatytoms (suteiktoms) po prašymo, kol susitarimas nesudarytas, taikomos peržiūrėtos kainos */
      prasymas: { punktas: "5.3.1.2.9", dienos: 30, kam: "Prekėms, pristatytoms po prašymo pateikimo, kol susitarimas dar nesudarytas" } },
    PASLAUGOS: { formule: "proc", slenkstis: 5, grieztas: true, minMen: 6, pirmamTaikoma: true, kTikslumas: 1, pradzia: "isigaliojimo", dok: "specialiųjų sąlygų", punktas: "5.3.1.2",
      eilutes: [["vki", "neišpirktai Sutarties daliai", true, true]], taikymas: "Perskaičiuota kaina (įkainiai) taikoma tik tai Sutarties daliai, kuri nėra išpirkta, t. y. Paslaugoms, kurios nėra priimtos ir apmokėtos.",
      prasymas: { punktas: "5.3.1.2.9", dienos: 30, kam: "Paslaugoms, suteiktoms po prašymo pateikimo, kol susitarimas dar nesudarytas" } },
    /* VPT tipinių sąlygų SS 5.3.3: riba - „viršija 5 procentus“ (Pirkėjas gali įrašyti kitą), trumpiausią laikotarpį ir jo pradžią (pasiūlymų pateikimo
       termino ar Sutarties įsigaliojimo diena) įrašo Pirkėjas (5.3.3.1), k - vienu skaitmeniu, indeksai - keturiais (5.3.3.7). irasyti - kas įrašoma Sutartyje. */
    VPT_PREKES: { formule: "proc", slenkstis: 5, grieztas: true, minMen: null, pirmamTaikoma: true, kTikslumas: 1, pradzia: "", irasyti: true, dok: "specialiųjų sąlygų", punktas: "5.3.3",
      eilutes: [["vki", "neišpirktai Sutarties daliai", true, true]], taikymas: "Perskaičiuota kaina (įkainiai) taikoma tik tai Sutarties daliai, kuri nėra išpirkta, t. y. Prekėms, kurios nėra priimtos ir apmokėtos." },
    VPT_PASLAUGOS: { formule: "proc", slenkstis: 5, grieztas: true, minMen: null, pirmamTaikoma: true, kTikslumas: 1, pradzia: "", irasyti: true, dok: "specialiųjų sąlygų", punktas: "5.3.3",
      eilutes: [["vki", "neišpirktai Sutarties daliai", true, true]], taikymas: "Perskaičiuota kaina (įkainiai) taikoma tik tai Sutarties daliai, kuri nėra išpirkta, t. y. Paslaugoms, kurios nėra priimtos ir apmokėtos." },
    KITA: { formule: "koef", slenkstis: null, grieztas: false, minMen: null, pirmamTaikoma: true, kTikslumas: null, pradzia: "", dok: "", punktas: "", eilutes: [["", "", true, true]], taikymas: "" }
  };
  /* Prekių ir paslaugų formų SS 5.3.1.2.5 (VPT tipinėse sąlygose - 5.3.3.5): „Šalys privalo susitarime nurodyti vartojimo prekių ir paslaugų indekso
     reikšmę laikotarpio pradžioje ir jo nustatymo datą, indekso reikšmę laikotarpio pabaigoje ir jo nustatymo datą, kainų pokytį (k), perskaičiuotą
     Sutarties kainą / įkainius, perskaičiuotą Pradinės Sutarties vertę.“ (2026-12-01, naudotojo pritarimas): pradinė vertė - kaip LITGRID AB susitarime
     26VP-SUTP-98 (priimta ir apmokėta dalis, neišpirkta perskaičiuota dalis, bendra vertė) ir SS 5.2 punkto sumos (LITGRID formoje - „Pradinės Sutarties
     vertė Eur be PVM / PVM / Sutarties kaina Eur su PVM“; VPT formoje 5.2 punktas kitoks, todėl keičiama tik vertė); „nustatymo data“ - indekso mėnuo,
     kaip formos formulėje (Indpradžia - mėnesio indeksas). */
  var PV_FORMOS = { PREKES: { punktas: "5.3.1.2.5", kaina: "5.2", vpt: false }, PASLAUGOS: { punktas: "5.3.1.2.5", kaina: "5.2", vpt: false },
    VPT_PREKES: { punktas: "5.3.3.5", kaina: "5.2", vpt: true }, VPT_PASLAUGOS: { punktas: "5.3.3.5", kaina: "5.2", vpt: true } };
  function pvForma(s) { return s && turi(PV_FORMOS, s.forma) ? PV_FORMOS[s.forma] : null; }
  var SUB = { EKS: ["bendrųjų sąlygų", "5.2"], SR: ["bendrųjų sąlygų", "4.2"], PSR: ["bendrųjų sąlygų", "5.2"], DARBAI: ["bendrųjų sąlygų", ""], PPS: ["bendrųjų sąlygų", "4.2"],
    PREKES: ["bendrųjų sąlygų", "3.2"], PASLAUGOS: ["bendrųjų sąlygų", "3.2"], VPT_PREKES: ["bendrųjų sąlygų", "3.2"], VPT_PASLAUGOS: ["bendrųjų sąlygų", "3.2"], KITA: ["", ""] };
  var DOKAI = ["", "bendrųjų sąlygų", "specialiųjų sąlygų"];
  var PRADZIOS = {
    pasiulymu: "Pirmam perskaičiavimui - pasiūlymų pateikimo termino pabaigos mėnuo; vėlesniam - paskutinio perskaičiavimo metu naudotos indekso reikšmės mėnuo.",
    isigaliojimo: "Pirmam perskaičiavimui - Sutarties įsigaliojimo mėnuo; vėlesniam - paskutinio perskaičiavimo metu naudotos indekso reikšmės mėnuo.",
    "": "Laikotarpio pradžią nustato Sutarties kainos peržiūros nuostata."
  };
  /* Kaip Sutartis skaičiuoja trumpiausią laikotarpį (LITGRID formos, perskaityta 2026-11-28):
     kreipimosi - prekių ir paslaugų SS 5.3.1.2.1: kreiptis ne anksčiau kaip po 6 mėn. nuo Sutarties įsigaliojimo (po perskaičiavimo - nuo jo susitarimo);
     akto - rangos, darbų ir eksploatavimo BS: laikotarpis nuo pasiūlymų termino pabaigos (po perskaičiavimo - nuo jo) iki paskutinio atliktų darbų akto (pažymos);
     indeksu - projektavimo paslaugų BS: indekso reikšmė pakinta „per 6 mėnesius ar ilgesnį laikotarpį“ - lyginami indeksų mėnesiai. */
  var LAIK_MATAS = { PREKES: "kreipimosi", PASLAUGOS: "kreipimosi", VPT_PREKES: "kreipimosi", VPT_PASLAUGOS: "kreipimosi", SR: "akto", PSR: "akto", DARBAI: "akto", EKS: "akto" };
  function laikotarpioMatas(S) { var f = S && S.sutartis && S.sutartis.forma; return turi(LAIK_MATAS, f) ? LAIK_MATAS[f] : "indeksu"; }
  /* Paskutinio kainos perskaičiavimo susitarimo data (ankstesnis su vėliausiu indekso mėnesiu) */
  function paskutinioIndData(S) {
    var m = "", d = "";
    ((S && S.ankstesni) || []).forEach(function (a) { if (a.indMenuo && a.indMenuo >= m) { m = a.indMenuo; d = a.pasirasyta || a.data || ""; } });
    return d;
  }
  /* pagrindai - kai pagrindą renkasi žmogus (pirmas sąraše - numatytas, jei pasirinkimas tik vienas). */
  var TIPAI = {
    ind: { pav: "Kainos perskaičiavimas pagal indeksą", pagrindas: "perziuros_salygos", esme: "Sutarties kainos perskaičiavimo pagal kainų indeksą" },
    pap: { pav: "Papildomi darbai, paslaugos ar prekės", pagrindai: ["keitimas_mazos_vertes", "keitimas_papildomi", "keitimas_nenumatytos", "perziuros_salygos"], esme: "papildomų darbų (paslaugų, prekių) įsigijimo", kaina: 1 },
    ats: { pav: "Atsisakomi darbai, paslaugos ar prekės", pagrindai: ["perziuros_salygos", "keitimas_neesminis"], esme: "dalies darbų (paslaugų, prekių) atsisakymo", kaina: -1 },
    /* 2026-11-30 (LITGRID AB paskelbti susitarimai): ir dėl aplinkybių, kurių nebuvo galima numatyti (LVAT eA-227-415/2025 - termino pratęsimas, nenumatytos aplinkybės) */
    ter: { pav: "Termino pratęsimas", pagrindai: ["perziuros_salygos", "keitimas_nenumatytos", "keitimas_neesminis"], esme: "termino pratęsimo" },
    sub: { pav: "Subtiekėjo pasitelkimas ar pakeitimas", pagrindas: "keitimas_neesminis", esme: "subtiekėjų pasitelkimo" },
    asm: { pav: "Atsakingų asmenų pakeitimas", pagrindas: "keitimas_neesminis", esme: "atsakingų asmenų pakeitimo" },
    /* 2026-11-30 (pilotas su UAB „EPSO-G“ susitarimais): ir dėl aplinkybių, kurių nebuvo galima numatyti (pvz. naujas mokestis - kainos peržiūros sąlygos keitimas) */
    kit: { pav: "Kitos Sutarties sąlygos pakeitimas", pagrindai: ["keitimas_neesminis", "keitimas_nenumatytos", "perziuros_salygos"], esme: "Sutarties sąlygų patikslinimo" },
    /* 2026-11-29: PĮ 97 str. 1 d. 4 p. - Sutarties šalis pakeičiama nauja (a - Sutarties sąlyga, b - perėmimas, c - įsipareigojimai subtiekėjams) */
    salis: { pav: "Tiekėjo pakeitimas", pagrindai: ["keitimas_salies_perimimas", "keitimas_salies_salyga", "keitimas_salies_subtiekejai"], zyme: "keitimas_salies", esme: "tiekėjo pakeitimo" },
    /* 2026-12-01 (naudotojo užduotis): vienašalis Sutarties nutraukimas - ne susitarimas, o pretenzija ar pranešimas; rengiamas atskirai nuo kitų pakeitimų */
    nutr: { pav: "Vienašalis Sutarties nutraukimas", pagrindai: ["ck_esminis_pazeidimas", "ck_papildomas_terminas", "ck_sutartyje_numatyti", "nutraukimas_istatymas"], esme: "vienašalio Sutarties nutraukimo", atskiras: true }
  };

  /* ---------- vienašalis nutraukimas (2026-12-01) ---------- */
  /* PĮ 98 str. 1 d. / VPĮ 90 str. 1 d. punktai (registro raktai) */
  var IST_P = { pakeista: ["nutraukimas_pakeista", "Sutartis buvo pakeista pažeidžiant sutarčių keitimo taisykles"],
    pasalinimas: ["nutraukimas_pasalinimas", "tiekėjas turėjo būti pašalintas iš pirkimo procedūros"],
    estt: ["nutraukimas_estt", "Teisingumo Teismas pripažino, kad nebuvo įvykdyti įsipareigojimai pagal pirkimų direktyvą"],
    nacsaug: ["nutraukimas_nacsaug", "yra įstatyme nurodytos nacionalinio saugumo aplinkybės"] };
  /* Esminio pažeidimo kriterijai (CK 6.217 str. 2 d. 1-5 p.; perskaityta e-tar 2026-12-01). 5 p. - kriterijus prieš nutraukimą. */
  var KR = [["negauna", "Ar dėl pažeidimo {P} iš esmės negauna to, ko tikėjosi pagal Sutartį?"],
    ["griezta", "Ar griežtas pažeistos sąlygos laikymasis Sutartyje turi esminės reikšmės?"],
    ["tycia", "Ar prievolė neįvykdyta tyčia ar dėl didelio neatsargumo?"],
    ["ateityje", "Ar neįvykdymas duoda pagrindo manyti, kad Sutartis nebus įvykdyta ir ateityje?"],
    ["nuostoliai", "Ar nutraukimas sukeltų kitai Šaliai labai didelių nuostolių (ji pradėjo vykdyti Sutartį ar jai pasirengė)?"]];
  function krKlausimas(q, s) { return q[1].replace("{P}", salisP(s)); }
  function tusciasKr() { var o = {}; KR.forEach(function (q) { o[q[0]] = ""; }); return o; }
  /* LITGRID AB ir VPT tipinių sutarčių formų nutraukimo punktai (bendrosios sąlygos; perskaityta PP-salygos/templates/sutartys/ 2026-12-01).
     esm, pap, kit, ist - [punktas, įspėjimo dienos, papunktis]; dienos null - Sutartyje nenurodyta (taikoma 30 dienų). Tai tik pasiūlymas pagal formą. */
  var NUTR_PREK = { esm: ["22.2.1", 5], pap: ["22.2.2.12", 10], kit: ["22.2.2", 10], ist: ["22.2.6", null], pret: "22.1.1", atsak: ["22.1.2", 5], kitaDiena: true, pasalinus: "22.2.8",
    bauda: "22.2.5", pareigos: "22.4.2", pretReikia: true,
    hint: "LITGRID AB formoje: esminis pažeidimas - bendrųjų sąlygų 22.2.1 punktas (įspėjama ne vėliau kaip prieš 5 dienas ir tik tada, kai per pretenzijoje nurodytą terminą pažeidimas neištaisytas; esminiai pažeidimai išvardyti specialiųjų sąlygų 12.2 punkte), kiti atvejai - 22.2.2 punktas (prieš 10 dienų; 22.2.2.12 - pažeidimas neištaisytas per pretenzijoje nurodytą terminą). Sutartis laikoma nutraukta kitą dieną po įspėjimo termino (22.2.7 punktas)." };
  var NUTR_VPT = { esm: ["22.2.1", 5], pap: ["22.2.2", 10], kit: ["22.2.2", 10], ist: ["22.2.6", null], pret: "22.1.1", atsak: ["22.1.2", 5], kitaDiena: true, pasalinus: "22.2.8",
    bauda: "22.2.5", pareigos: "22.4.2", pretReikia: true,
    hint: "VPT tipinėse sąlygose: esminis pažeidimas - bendrųjų sąlygų 22.2.1 punktas (įspėjama ne vėliau kaip prieš 5 dienas, po pretenzijos), kiti atvejai - 22.2.2 punktas (prieš 10 dienų). Sutartis laikoma nutraukta kitą dieną po įspėjimo termino (22.2.7 punktas)." };
  function rangosF(p, b) {
    return { esm: [p + ".2", 14], pap: [p + ".2", 14, "r"], kit: [p + ".2", 14], ist: [p + ".2", 14, "m"], esmPapunkciai: ["c", "e", "g", "n", "o"], esmSarasas: p + ".3",
      bauda: p + ".5", baudaProc: 10, pareigos: p + ".9", pasalinus: p + ".2", poreikis: [p + ".4", 30],
      hint: "LITGRID AB formoje Užsakovo nutraukimo pagrindai - bendrųjų sąlygų " + p + ".2 punkto a)-r) papunkčiai (įspėjama ne vėliau kaip prieš 14 dienų; Sutartis nutraukiama, jei per įspėjimo terminą priežastys nepašalinamos), c), e), g), n) ir o) papunkčių pagrindai laikomi esminiais (" + p + ".3 punktas), Užsakovui nebereikalingi " + b + " - " + p + ".4 punktas (prieš 30 dienų)." };
  }
  var NUTR_F = { PREKES: NUTR_PREK, PASLAUGOS: NUTR_PREK, VPT_PREKES: NUTR_VPT, VPT_PASLAUGOS: NUTR_VPT, SR: rangosF("9.3", "darbai"), PSR: rangosF("10.3", "darbai"),
    EKS: { esm: ["9.3.1", 30], pap: ["9.3.1.8", 30], kit: ["9.3.1", 30], ist: ["9.3.8", null], nacs: ["9.3.9", 7], atsaukti: "9.3.5",
      hint: "LITGRID AB formoje Užsakovo nutraukimo pagrindai - bendrųjų sąlygų 9.3.1.1-9.3.1.8 papunkčiai (įspėjama ne vėliau kaip prieš 30 dienų), Vyriausybės sprendimas dėl nacionalinio saugumo - 9.3.9 punktas (prieš 7 kalendorines dienas), įstatyme numatyti atvejai - 9.3.8 punktas." },
    PPS: { esm: ["8.3.2", 14], pap: ["8.3.2", 14, "l"], kit: ["8.3.2", 14], ist: ["8.3.2", 14, "h"], bauda: "8.3.3", baudaProc: 10, pareigos: "8.3.7",
      hint: "LITGRID AB formoje Užsakovo nutraukimo pagrindai - bendrųjų sąlygų 8.3.2 punkto a)-l) papunkčiai (įspėjama ne vėliau kaip prieš 14 dienų), bauda dėl Projektuotojo kaltės - 8.3.3 punktas (10 % Sutarties kainos be PVM)." },
    DARBAI: { esm: ["4.2.2", 10, "a"], pap: ["4.2.2", 10, "e"], kit: ["4.2.2", 10], ist: ["4.2.2", 10, "h"], bauda: "4.2.4", baudaProc: 5,
      hint: "LITGRID AB formoje Užsakovo nutraukimo pagrindai - bendrųjų sąlygų 4.2.2 punkto a)-h) papunkčiai (įspėjama ne mažiau kaip prieš 10 dienų), bauda dėl Rangovo kaltės - 4.2.4 punktas (5 % Sutarties kainos)." } };
  function nutrF(s) { return s && turi(NUTR_F, s.forma) ? NUTR_F[s.forma] : null; }
  var NUTR_RAKTAS = { ck_esminis_pazeidimas: "esm", ck_papildomas_terminas: "pap", ck_sutartyje_numatyti: "kit", nutraukimas_istatymas: "ist" };
  /* Sutarties nutraukimo punktas, įspėjimo terminas ir papunktis pagal formą ir pagrindą (tik pasiūlymas); EKS nacionalinis saugumas - atskiras punktas. */
  function nutrSiulymas(b, S) {
    var f = nutrF(S && S.sutartis), k = NUTR_RAKTAS[b.pagrindas];
    if (!f || !k) return null;
    var x = k === "ist" && b.istPunktas === "nacsaug" && f.nacs ? f.nacs : f[k];
    return x ? { dok: "bendrųjų sąlygų", punktas: x[0], papunktis: x[2] || "", ispejimas: x[1], kitaDiena: !!f.kitaDiena } : null;
  }
  /* Pritaikyti pasiūlymą, kai žmogus nutraukimo punkto dar nekeitė (punktasS - „forma“, kol punktas pasiūlytas). */
  function nutrTaikyk(b, S) {
    var x = nutrSiulymas(b, S);
    if (!x || (b.punktas && b.punktasS !== "forma")) return false;
    b.dok = x.dok; b.punktas = x.punktas; b.papunktis = x.papunktis; b.ispejimas = x.ispejimas; b.kitaDiena = x.kitaDiena; b.punktasS = "forma";
    return true;
  }
  /* „Sutarties bendrųjų sąlygų 9.3.2 punkto b) papunkčiu“ / „... punkte“ */
  function nutrPunktas(dok, punktas, papunktis, l) {
    if (!punktas) return "";
    var d = "Sutarties " + (dok ? dok + " " : "") + punktas;
    if (papunktis) return d + " punkto " + String(papunktis).replace(/\)+$/, "") + ") " + (l === "e" ? "papunktyje" : "papunkčiu");
    return d + (l === "e" ? " punkte" : " punktu");
  }
  /* Ar nutraukiama dėl esminio pažeidimo (nuo to priklauso CVP IS skelbimas, PĮ 99 str.): true / false / null (neatsakyta) */
  function nutrEsminis(b) {
    if (b.pagrindas === "ck_esminis_pazeidimas") return true;
    if (!b.pagrindas || b.pagrindas === "nutraukimas_istatymas") return false;
    return b.esminis === "taip" ? true : b.esminis === "ne" ? false : null;
  }
  /* Anksčiausia nutraukimo data: pranešimo data + įspėjimo terminas (+1, kai Sutartis laikoma nutraukta kitą dieną po termino). */
  function nutrAnksciausia(b, r) {
    var n = b.ispejimas == null ? 30 : b.ispejimas;
    return r && r.data ? pridekDienas(r.data, n + (b.kitaDiena ? 1 : 0)) : "";
  }
  function nutrisBlokas(S) { return ((S && S.rengiamas && S.rengiamas.blokai) || []).filter(function (x) { return x.tipas === "nutr"; })[0] || null; }
  /* Tiekėjo pakeitimas (PĮ 97 str. 1 d. 4 p. b papunktis): dėl ko naujasis tiekėjas perima teises ir pareigas - [pasirinkimas, kilmininkas sakiniui „Dėl Rangovo ...“] */
  var BUDAI = { jungimas: ["reorganizavimas jungimo būdu", "reorganizavimo jungimo būdu"], skaidymas: ["reorganizavimas skaidymo būdu", "reorganizavimo skaidymo būdu"],
    reorganizavimas: ["kitas reorganizavimo būdas", "reorganizavimo"], atskyrimas: ["atskyrimas", "atskyrimo"], restrukturizavimas: ["restruktūrizavimas", "restruktūrizavimo"],
    bankrotas: ["bankroto procedūra", "bankroto procedūros"], kita: ["kita priežastis", ""] };
  /* „Naujasis Rangovas“ ir jo linksniai: k - „Naujojo Rangovo“, n - „Naujajam Rangovui“, g - „Naująjį Rangovą“, i - „Naujuoju Rangovu“ */
  var NAUJ = { k: "Naujojo", n: "Naujajam", g: "Naująjį", i: "Naujuoju" };
  function naujas(s, l) { var Tk = salisT(s); return (l && NAUJ[l] ? NAUJ[l] + " " + link(Tk, l) : "Naujasis " + Tk); }
  function subVardas(s) { var z = forma(s).sub; return z.charAt(0).toUpperCase() + z.slice(1); }
  /* Bloko pagrindas: fiksuotas pagal rūšį arba žmogaus pasirinktas („“ - dar nepasirinktas). */
  function blokoPagrindas(b) {
    var tp = TIPAI[b.tipas];
    if (!tp) return "";
    if (tp.pagrindas) return tp.pagrindas;
    return tp.pagrindai.indexOf(b.pagrindas) >= 0 ? b.pagrindas : "";
  }
  /* Esminio pakeitimo požymiai (PĮ 97 str. 4 d.): žmogus atsako į kiekvieną; „taip“ - pakeitimas esminis. */
  var ESM = [
    ["pobudis", "Ar pakeitimu keičiamas Sutarties bendrasis pobūdis (pvz. perkamas kitoks objektas, keičiasi pirkimo rūšis - prekės tampa paslaugomis ar darbais)?"],
    ["salyga", "Ar pakeitimu nustatoma sąlyga, kurią įtraukus į pradinį pirkimą būtų galima priimti kitų dalyvių pasiūlymus ar pirkimas būtų sudominęs daugiau tiekėjų?"],
    ["pusiausvyra", "Ar dėl pakeitimo ekonominė Sutarties pusiausvyra pasikeičia kitos Šalies naudai taip, kaip nebuvo aptarta Sutartyje?"],
    ["apimtis", "Ar pakeitimu labai padidėja Sutarties apimtis?"],
    ["tiekejas", ""]
  ];
  /* sąvoka - pagal taikomą įstatymą */
  Object.defineProperty(ESM[4], 1, { enumerable: true, get: function () {
    return "Ar kitą Šalį (tiekėją) pakeičia naujas tiekėjas dėl kitų priežasčių nei pradinio tiekėjo reorganizavimas, restruktūrizavimas ar bankrotas, iš anksto Sutartyje numatyta sąlyga ar " + vykdytojoSav("k") + " prisiimti tiekėjo įsipareigojimai " + (vpi() ? "dėl subtiekėjų" : "subtiekėjams") + "?";
  } });
  function kvalifReik() { return vpi() ? "kvalifikacijos reikalavimus" : "kvalifikacinius reikalavimus"; }
  var ESM_PAAISK = {
    salyga: "Vertinama kaip galimybė, ne ar tiekėjai tikrai būtų dalyvavę (LAT byla Nr. e3K-3-39-378/2020). Pavyzdžiui, VPT gairėse esminiu laikomas trumpo prekių pristatymo termino pratęsimas, kai Sutartyje pratęsimo galimybės nebuvo: trumpas terminas galėjo atbaidyti dalį tiekėjų.",
    pusiausvyra: "Pavyzdžiui, VPT gairėse esminiu laikomas avanso ar mokėjimo už į statybvietę pristatytas medžiagas įvedimas, kai Sutartyje jų nebuvo, ir darbų atsisakymas mažesniais nei Sutarties įkainiais."
  };
  /* tiekėjo pakeitimas: esminis, kai ne dėl įstatyme nurodytų priežasčių; dėl jų - atskiras pakeitimo pagrindas (teisės nuorodos - iš registro) */
  Object.defineProperty(ESM_PAAISK, "tiekejas", { enumerable: true, get: function () {
    return "Esminiu laikomas tiekėjo pakeitimas dėl kitų priežasčių, negu nurodytos įstatyme (" + cit("keitimas_tiekejo_pakeitimas") + "). Kai teises ir pareigas perima kitas tiekėjas dėl pradinio tiekėjo reorganizavimo, restruktūrizavimo ar bankroto (jis turi atitikti pirkimo dokumentuose nustatytus " + kvalifReik() + "), pagal Sutartyje iš anksto numatytą sąlygą arba " + (vpi() ? "perkančioji organizacija pati prisiima tiekėjo įsipareigojimus dėl subtiekėjų" : "perkantysis subjektas pats prisiima tiekėjo įsipareigojimus subtiekėjams") + ", - atsakykite „Ne“: toks pakeitimas daromas " + cit("keitimas_salies") + " pagrindu - pakeitimų rūšimi „Tiekėjo pakeitimas“.";
  } });
  function objektas(s) {
    if (s && (s.objektas === "darbai" || s.objektas === "prekes" || s.objektas === "paslaugos")) return s.objektas;
    var f = s && s.forma;
    return f === "EKS" || f === "SR" || f === "PSR" || f === "DARBAI" ? "darbai" : f === "PPS" || f === "PASLAUGOS" || f === "VPT_PASLAUGOS" ? "paslaugos" : f === "PREKES" || f === "VPT_PREKES" ? "prekes" : "";
  }
  /* Objekto žodžiai susitarimo tekstui: [kilmininkas dgs., „atliekamų / teikiamų / tiekiamų“]. */
  var OBJ = { darbai: ["darbų", "atliekamų darbų", "Darbų"], paslaugos: ["paslaugų", "teikiamų paslaugų", "Paslaugų"], prekes: ["prekių", "tiekiamų prekių", "Prekių"], "": ["darbų (paslaugų, prekių)", "vykdomų įsipareigojimų", "Sutarties objekto"] };

  /* Indeksai, kurių reikšmes įrankis gauna pats: Lietuvos duomenų portalo (GP_OSP_INDEKSAI.KATALOGAS) ir nuo 2026-11-30 - Eurostat
     ES suderintas vartotojų kainų indeksas (EUROSTAT.hicp; serija - šalių grupė ir bazė, ją pasirenka žmogus pagal Sutartį). prS / pbS „osp“ - reikšmė gauta iš šaltinio. */
  function indKat(id) {
    var I = global.GP_OSP_INDEKSAI;
    if (!I || !id) return null;
    return turi(I.KATALOGAS, id) ? I.KATALOGAS[id] : I.EUROSTAT && turi(I.EUROSTAT, id) ? I.EUROSTAT[id] : null;
  }
  function eurostatInd(id) { var I = global.GP_OSP_INDEKSAI; return !!(id && I && I.EUROSTAT && turi(I.EUROSTAT, id)); }
  function serijaTinka(id, sr) {
    return eurostatInd(id) && typeof sr === "string" && global.GP_OSP_INDEKSAI.serijuSarasas(id).indexOf(sr) >= 0 ? sr : "";
  }
  /* Metinis vidurkis (EUROSTAT.hicp_m, 2026-12-18): laikotarpis - metai, saugomi kaip gruodžio mėnuo („2024-12“). Metinis ir mėnesinis indeksas viename
     perskaičiavime nedera - klaida (metMisrus). */
  function metInd(id) { var I = global.GP_OSP_INDEKSAI; return !!(id && I && I.metinis && I.metinis(id)); }
  function metinisB(b) { return !!(b && b.eilutes && b.eilutes.length && b.eilutes.every(function (e) { return metInd(e.indeksas); })); }
  function metMisrus(b) { return !metinisB(b) && b.eilutes.some(function (e) { return metInd(e.indeksas); }); }
  function laikZ(b, m) { var I = global.GP_OSP_INDEKSAI; return metinisB(b) ? I.metuZodziais(m) : menZ(m); }
  function esKilm(id) { return "ES suderinto vartotojų kainų indekso" + (metInd(id) ? " metinio vidurkio" : ""); }
  function serijosPav(sr) { var I = global.GP_OSP_INDEKSAI; return I && I.serijosPav ? I.serijosPav(sr) : sr; }
  /* Kilmininkas „iš ...“: Eurostat ar Lietuvos duomenų portalo */
  function saltinioIs(e) { return eurostatInd(e && e.indeksas) ? "Eurostat" : "Lietuvos duomenų portalo"; }
  function indEilute(e) {
    var k = indKat(e[0]);
    return { indeksas: e[0], pav: k ? k.pav : "", saltinis: "", serija: "", taikoma: e[1], suSuma: !!e[2], slenksciui: !!e[3], suma: null, kiekis: null, pr: null, pb: null, prS: "", pbS: "", sumaS: "" };
  }
  function taisykle(f) {
    var t = turi(IND, f) ? IND[f] : IND.KITA;
    return { formule: t.formule, slenkstis: t.slenkstis, grieztas: t.grieztas, minMen: t.minMen, pirmamTaikoma: t.pirmamTaikoma, kTikslumas: t.kTikslumas, pradzia: t.pradzia };
  }
  function naujasBlokas(tipas, S) {
    var s = (S && S.sutartis) || {}, f = turi(IND, s.forma) ? s.forma : "KITA", t = IND[f];
    if (tipas === "ind") {
      var ank = paskutinisInd(S);
      return { tipas: "ind", taisykle: taisykle(f), dok: t.dok, punktas: t.punktas, pradzia: ank ? ank : "", pabaiga: "", pirmas: !ank, eilutes: t.eilutes.map(indEilute),
        iniciatorius: "tiekejas", rastoData: "", rastoNr: "", aktas: "", aktoData: "", darbuAktoData: "", tiekejoKaina: null, kainosDok: "", kainosPunktas: "", ikainiuPriedas: false, kainaFiksuota: false, skaiciavimoPriedas: false,
        taikymas: t.taikymas, garantija: t.garantija ? "" : "netaikoma", gauta: "", zin: null, zinPriedas: false };
    }
    if (tipas === "sub") {
      var p = turi(SUB, f) ? SUB[f] : SUB.KITA;
      return { tipas: "sub", veiksmas: "pridedamas", pav: "", kodas: "", senas: "", darbai: "", rastoData: "", rastoNr: "", rastoPav: "", dok: p[0], punktas: p[1], priedoNr: "", priedoPav: "", ivertinta: false, pajegumai: "" };
    }
    if (tipas === "asm") return { tipas: "asm", kieno: "", dok: "specialiųjų sąlygų", punktas: "", redakcija: "", priezastis: "" };
    if (tipas === "salis") return { tipas: "salis", pagrindas: "", pav: "", kodas: "", adresas: "", budas: "", apimtis: "", dalisAprasas: "", dokumentas: "", perimaNuo: "",
      dok: "", punktas: "", galimybe: "", kvalifikacija: false, nekeicia: false, ankstesni: false, pasiraso: "", uztikrinimas: "", kreipesi: "tiekejas", rastoData: "", rastoNr: "", rastoPav: "",
      subPav: "", subKodas: "", subAdresas: "", isipareigojimai: "", tiesioginis: false };
    if (tipas === "nutr") {
      var nf = nutrF(s) || {};
      return { tipas: "nutr", pagrindas: "", istPunktas: "", etapas: "", pazeidimas: "", pazPunktas: "", esmPunktas: "", kr: tusciasKr(), esminis: "",
        dok: "", punktas: "", papunktis: "", punktasS: "", ispejimas: null, kitaDiena: false, nutraukimoData: "",
        pretenzija: "", pretPunktas: nf.pret || "", pretenzijosData: "", pretenzijosNr: "", terminasIki: "", pasalinta: "", pasiule: "", suzinota: "",
        bauda: "", baudosSuma: null, baudosDok: nf.bauda ? "bendrųjų sąlygų" : "", baudosPunktas: nf.bauda || "", uztikrinimas: "", pareigosPunktas: nf.pareigos || "", atsiskaitymas: "" };
    }
    /* Kainos punktas - perimamas iš jau pridėto kainą keičiančio pakeitimo, kad nereikėtų rašyti du kartus. */
    var kp = ((S && S.rengiamas && S.rengiamas.blokai) || []).filter(function (x) { return x.kainosPunktas; })[0];
    var kd = kp ? kp.kainosDok : "", kpn = kp ? kp.kainosPunktas : "";
    if (tipas === "pap") return { tipas: "pap", pagrindas: "", aprasymas: "", verte: null, priezastis: "", iniciatorius: "pirkejas", rastoData: "", rastoNr: "", pasiulymoData: "", pasiulymoNr: "",
      kainosBudas: "", kainosPagrindimas: "", dok: "", punktas: "", galimybe: "", ribaEur: null, negalimaKeisti: "", keitimoPagrindimas: "", nepatogumai: false,
      aplinkybes: "", suzinota: "", pobudisNesikeicia: false, nebaigta: false, atlikimoTerminas: "", samata: false, kainosDok: kd, kainosPunktas: kpn, garantija: t.garantija ? "" : "netaikoma",
      tsKeiciama: false, tsPriedoNr: "", tsPriedoPav: "", sustabdyta: false, sustData: "", sustKaip: "", terminai: [], mokejimas: "", mokejimai: [],
      uztProc: null, uztBaze: "", uztBazesPav: "", uztBazeSuma: null, uztDok: "", uztPunktas: "" };
    if (tipas === "ats") return { tipas: "ats", pagrindas: "", aprasymas: "", verte: null, priezastis: "", iniciatorius: "pirkejas", rastoData: "", rastoNr: "",
      vertesBudas: "", poreikis: "", dok: "", punktas: "", galimybe: "", esm: tusciasEsm(), nebaigta: false, samata: false, kainosDok: kd, kainosPunktas: kpn };
    if (tipas === "ter") return { tipas: "ter", pagrindas: "", kas: "", dok: "specialiųjų sąlygų", punktas: "", dabartinis: "", naujas: "", priezastis: "", aplinkybe: "",
      maxPrat: null, maxVnt: "men", ankstesniPrat: null, ribosTaikymas: "viso", bendraRiba: "", dabPildyta: false, iniciatorius: "tiekejas", rastoData: "", rastoNr: "", kainaNesikeicia: false, grafikas: false, vertinimoKriterijus: "",
      aplinkybes: "", suzinota: "", pobudisNesikeicia: false, garantija: t.garantija ? "" : "netaikoma", esm: tusciasEsm() };
    if (tipas === "kit") return { tipas: "kit", pagrindas: "", kas: "punktas", dok: "specialiųjų sąlygų", punktas: "", priedoNr: "", priedoPav: "", redakcija: "", priezastis: "",
      salygosDok: "", salygosPunktas: "", galimybe: "", kainaNesikeicia: false, aplinkybes: "", suzinota: "", pobudisNesikeicia: false, verte: null, esm: tusciasEsm() };
    return null;
  }
  function tusciasEsm() { var o = {}; ESM.forEach(function (q) { o[q[0]] = ""; }); return o; }
  function paskutinisInd(S) {
    var m = "";
    ((S && S.ankstesni) || []).forEach(function (a) { if (a.indMenuo && a.indMenuo > m) m = a.indMenuo; });
    return m;
  }

  /* ---------- duomenų forma (nepatikimi duomenys: saugykla, failas) ---------- */
  function laukas(o, k, max) { return eilute1(o && o[k], max); }
  function blokoForma(b) {
    if (!b || typeof b !== "object" || !turi(TIPAI, b.tipas)) return null;
    if (b.tipas === "ind") {
      var t = b.taisykle && typeof b.taisykle === "object" ? b.taisykle : {};
      var el = (Array.isArray(b.eilutes) ? b.eilutes : []).slice(0, RIBOS.eiluciu).map(function (e) {
        e = e && typeof e === "object" ? e : {};
        var ind = indKat(e.indeksas) ? e.indeksas : "";
        return { indeksas: ind, pav: ind ? indKat(ind).pav : laukas(e, "pav"), saltinis: laukas(e, "saltinis"), serija: serijaTinka(ind, e.serija), taikoma: laukas(e, "taikoma"), suSuma: e.suSuma !== false, slenksciui: e.slenksciui === true,
          suma: teig(e.suma), kiekis: sk(e.kiekis) >= 1 && sk(e.kiekis) <= 999 ? Math.floor(e.kiekis) : null, pr: sk(e.pr) > 0 ? e.pr : null, pb: sk(e.pb) > 0 ? e.pb : null, prS: e.prS === "osp" || e.prS === "ranka" ? e.prS : "", pbS: e.pbS === "osp" || e.pbS === "ranka" ? e.pbS : "",
          sumaS: e.sumaS === "zin" && teig(e.suma) != null ? "zin" : "" };
      });
      var zf = zinForma(b.zin);
      return { tipas: "ind",
        taisykle: { formule: t.formule === "proc" ? "proc" : "koef", slenkstis: teig(t.slenkstis), grieztas: t.grieztas === true, minMen: teig(t.minMen), pirmamTaikoma: t.pirmamTaikoma !== false,
          kTikslumas: sk(t.kTikslumas) != null && t.kTikslumas >= 0 && t.kTikslumas <= 10 ? Math.floor(t.kTikslumas) : null, pradzia: turi(PRADZIOS, t.pradzia) ? t.pradzia : "" },
        dok: DOKAI.indexOf(b.dok) >= 0 ? b.dok : "", punktas: laukas(b, "punktas", 40), pradzia: menuo(b.pradzia) || "", pabaiga: menuo(b.pabaiga) || "", pirmas: b.pirmas !== false, eilutes: el,
        iniciatorius: b.iniciatorius === "pirkejas" ? "pirkejas" : "tiekejas", rastoData: dataISO(b.rastoData), rastoNr: laukas(b, "rastoNr", 60), aktas: b.aktas === "taip" || b.aktas === "ne" ? b.aktas : "",
        aktoData: dataISO(b.aktoData), darbuAktoData: dataISO(b.darbuAktoData), tiekejoKaina: teig(b.tiekejoKaina), kainosDok: DOKAI.indexOf(b.kainosDok) >= 0 ? b.kainosDok : "", kainosPunktas: laukas(b, "kainosPunktas", 40),
        ikainiuPriedas: b.ikainiuPriedas === true, kainaFiksuota: b.kainaFiksuota === true, skaiciavimoPriedas: b.skaiciavimoPriedas === true, taikymas: txt(b.taikymas, 600).replace(/\n+/g, " "),
        garantija: ["taip", "ne", "netaikoma"].indexOf(b.garantija) >= 0 ? b.garantija : "", gauta: laukas(b, "gauta", 40),
        zin: zf, zinPriedas: !!zf && b.zinPriedas === true };
    }
    if (b.tipas === "sub") {
      return { tipas: "sub", veiksmas: b.veiksmas === "keiciamas" ? "keiciamas" : "pridedamas", pav: laukas(b, "pav", 200), kodas: laukas(b, "kodas", 20), senas: laukas(b, "senas", 200), darbai: laukas(b, "darbai", 400),
        rastoData: dataISO(b.rastoData), rastoNr: laukas(b, "rastoNr", 60), rastoPav: laukas(b, "rastoPav", 300), dok: DOKAI.indexOf(b.dok) >= 0 ? b.dok : "", punktas: laukas(b, "punktas", 40),
        priedoNr: laukas(b, "priedoNr", 20), priedoPav: laukas(b, "priedoPav", 200), ivertinta: b.ivertinta === true, pajegumai: b.pajegumai === "taip" || b.pajegumai === "ne" ? b.pajegumai : "" };
    }
    var dok = function (k) { return DOKAI.indexOf(b[k]) >= 0 ? b[k] : ""; }, pagr = TIPAI[b.tipas].pagrindai && TIPAI[b.tipas].pagrindai.indexOf(b.pagrindas) >= 0 ? b.pagrindas : "";
    var vien = function (k, galimi) { return galimi.indexOf(b[k]) >= 0 ? b[k] : ""; }, init = b.iniciatorius === "tiekejas" ? "tiekejas" : "pirkejas";
    if (b.tipas === "pap") {
      return { tipas: "pap", pagrindas: pagr, aprasymas: txt(b.aprasymas, 1000).replace(/\n+/g, " "), verte: teig(b.verte), priezastis: txt(b.priezastis, 1000).replace(/\n+/g, " "), iniciatorius: init,
        rastoData: dataISO(b.rastoData), rastoNr: laukas(b, "rastoNr", 60), kainosBudas: vien("kainosBudas", ["ikainiai", "tvarka", "pasiulymas"]), kainosPagrindimas: laukas(b, "kainosPagrindimas", 600),
        pasiulymoData: dataISO(b.pasiulymoData), pasiulymoNr: laukas(b, "pasiulymoNr", 60),
        dok: dok("dok"), punktas: laukas(b, "punktas", 40), galimybe: laukas(b, "galimybe", 600), ribaEur: teig(b.ribaEur), negalimaKeisti: vien("negalimaKeisti", ["ekonomines", "technines", "abi"]),
        keitimoPagrindimas: txt(b.keitimoPagrindimas, 1000).replace(/\n+/g, " "), nepatogumai: b.nepatogumai === true, aplinkybes: txt(b.aplinkybes, 1000).replace(/\n+/g, " "), suzinota: dataISO(b.suzinota),
        pobudisNesikeicia: b.pobudisNesikeicia === true, nebaigta: b.nebaigta === true, atlikimoTerminas: laukas(b, "atlikimoTerminas", 200), samata: b.samata === true,
        kainosDok: dok("kainosDok"), kainosPunktas: laukas(b, "kainosPunktas", 40), garantija: vien("garantija", ["taip", "ne", "netaikoma"]),
        tsKeiciama: b.tsKeiciama === true, tsPriedoNr: laukas(b, "tsPriedoNr", 20), tsPriedoPav: laukas(b, "tsPriedoPav", 200),
        sustabdyta: b.sustabdyta === true, sustData: dataISO(b.sustData), sustKaip: laukas(b, "sustKaip", 200),
        terminai: (Array.isArray(b.terminai) ? b.terminai : []).filter(function (x) { return x && typeof x === "object"; }).slice(0, RIBOS.terminu)
          .map(function (x) { return { pav: laukas(x, "pav", RIBOS.tekstas), data: dataISO(x.data) }; }),
        mokejimas: vien("mokejimas", ["etapais"]),
        mokejimai: (Array.isArray(b.mokejimai) ? b.mokejimai : []).filter(function (x) { return x && typeof x === "object"; }).slice(0, RIBOS.mokejimu)
          .map(function (x) { var pr = teig(x.proc); return { proc: pr != null && pr <= 100 ? pr : null, salyga: laukas(x, "salyga", RIBOS.tekstas) }; }),
        uztProc: (function (v) { v = teig(v); return v != null && v > 0 && v <= 100 ? v : null; })(b.uztProc), uztBaze: vien("uztBaze", ["su", "be", "kita"]),
        uztBazesPav: laukas(b, "uztBazesPav", 200), uztBazeSuma: teig(b.uztBazeSuma), uztDok: dok("uztDok"), uztPunktas: laukas(b, "uztPunktas", 40) };
    }
    var esm = {}, be = b.esm && typeof b.esm === "object" ? b.esm : {};
    ESM.forEach(function (q) { esm[q[0]] = be[q[0]] === "taip" || be[q[0]] === "ne" ? be[q[0]] : ""; });
    if (b.tipas === "ats") {
      return { tipas: "ats", pagrindas: pagr, aprasymas: txt(b.aprasymas, 1000).replace(/\n+/g, " "), verte: teig(b.verte), priezastis: txt(b.priezastis, 1000).replace(/\n+/g, " "), iniciatorius: init,
        rastoData: dataISO(b.rastoData), rastoNr: laukas(b, "rastoNr", 60), vertesBudas: vien("vertesBudas", ["ikainiai", "samatos", "kitaip"]), poreikis: vien("poreikis", ["visai", "kitas"]), dok: dok("dok"), punktas: laukas(b, "punktas", 40),
        galimybe: laukas(b, "galimybe", 600), esm: esm, nebaigta: b.nebaigta === true, samata: b.samata === true, kainosDok: dok("kainosDok"), kainosPunktas: laukas(b, "kainosPunktas", 40) };
    }
    if (b.tipas === "ter") {
      return { tipas: "ter", pagrindas: pagr, kas: vien("kas", ["darbu", "pristatymo", "paslaugu", "etapo", "galiojimo"]), dok: dok("dok"), punktas: laukas(b, "punktas", 40),
        dabartinis: dataISO(b.dabartinis), naujas: dataISO(b.naujas), priezastis: txt(b.priezastis, 1000).replace(/\n+/g, " "), aplinkybe: laukas(b, "aplinkybe", 600),
        maxPrat: teig(b.maxPrat), maxVnt: b.maxVnt === "d" ? "d" : "men", ankstesniPrat: teig(b.ankstesniPrat), ribosTaikymas: b.ribosTaikymas === "kiekvienam" ? "kiekvienam" : "viso",
        bendraRiba: dataISO(b.bendraRiba), dabPildyta: b.dabPildyta === true, iniciatorius: b.iniciatorius === "pirkejas" ? "pirkejas" : "tiekejas",
        rastoData: dataISO(b.rastoData), rastoNr: laukas(b, "rastoNr", 60), kainaNesikeicia: b.kainaNesikeicia === true, grafikas: b.grafikas === true,
        vertinimoKriterijus: vien("vertinimoKriterijus", ["taip", "ne"]), garantija: vien("garantija", ["taip", "galioja", "netaikoma"]), esm: esm,
        aplinkybes: laukas(b, "aplinkybes", 600), suzinota: dataISO(b.suzinota), pobudisNesikeicia: b.pobudisNesikeicia === true };
    }
    if (b.tipas === "salis") {
      return { tipas: "salis", pagrindas: pagr, pav: laukas(b, "pav", 200), kodas: laukas(b, "kodas", 20), adresas: laukas(b, "adresas", 300), budas: vien("budas", Object.keys(BUDAI)),
        apimtis: vien("apimtis", ["visos", "dalis"]), dalisAprasas: laukas(b, "dalisAprasas", 600), dokumentas: laukas(b, "dokumentas", 400), perimaNuo: dataISO(b.perimaNuo),
        dok: dok("dok"), punktas: laukas(b, "punktas", 40), galimybe: laukas(b, "galimybe", 600), kvalifikacija: b.kvalifikacija === true, nekeicia: b.nekeicia === true, ankstesni: b.ankstesni === true,
        pasiraso: vien("pasiraso", ["trys", "naujas"]), uztikrinimas: vien("uztikrinimas", ["taip", "galioja", "netaikoma"]), kreipesi: vien("kreipesi", ["tiekejas", "naujas", "sub", "pirkejas"]) || "tiekejas",
        rastoData: dataISO(b.rastoData), rastoNr: laukas(b, "rastoNr", 60), rastoPav: laukas(b, "rastoPav", 300), subPav: laukas(b, "subPav", 200), subKodas: laukas(b, "subKodas", 20),
        subAdresas: laukas(b, "subAdresas", 300), isipareigojimai: txt(b.isipareigojimai, 1000).replace(/\n+/g, " "), tiesioginis: b.tiesioginis === true };
    }
    if (b.tipas === "nutr") {
      var kr = {}, bk = b.kr && typeof b.kr === "object" ? b.kr : {};
      KR.forEach(function (q) { kr[q[0]] = bk[q[0]] === "taip" || bk[q[0]] === "ne" ? bk[q[0]] : ""; });
      var isp = teig(b.ispejimas);
      return { tipas: "nutr", pagrindas: pagr, istPunktas: vien("istPunktas", Object.keys(IST_P)), etapas: vien("etapas", ["pretenzija", "pranesimas"]),
        pazeidimas: txt(b.pazeidimas, 2000).replace(/\n+/g, " "), pazPunktas: laukas(b, "pazPunktas", 80), esmPunktas: laukas(b, "esmPunktas", 80), kr: kr, esminis: vien("esminis", ["taip", "ne"]),
        dok: dok("dok"), punktas: laukas(b, "punktas", 40), papunktis: laukas(b, "papunktis", 10), punktasS: b.punktasS === "forma" ? "forma" : "",
        ispejimas: isp != null && isp <= 365 ? Math.floor(isp) : null, kitaDiena: b.kitaDiena === true, nutraukimoData: dataISO(b.nutraukimoData),
        pretenzija: vien("pretenzija", ["taip", "ne"]), pretPunktas: laukas(b, "pretPunktas", 40), pretenzijosData: dataISO(b.pretenzijosData), pretenzijosNr: laukas(b, "pretenzijosNr", 60),
        terminasIki: dataISO(b.terminasIki), pasalinta: vien("pasalinta", ["ne", "dalis", "taip"]), pasiule: vien("pasiule", ["ne", "taip"]), suzinota: dataISO(b.suzinota),
        bauda: vien("bauda", ["taip", "ne", "netaikoma"]), baudosSuma: teig(b.baudosSuma), baudosDok: dok("baudosDok"), baudosPunktas: laukas(b, "baudosPunktas", 40),
        uztikrinimas: vien("uztikrinimas", ["taip", "ne", "netaikoma"]), pareigosPunktas: laukas(b, "pareigosPunktas", 40), atsiskaitymas: txt(b.atsiskaitymas, 1000).replace(/\n+/g, " ") };
    }
    if (b.tipas === "kit") {
      return { tipas: "kit", pagrindas: pagr, kas: b.kas === "priedas" ? "priedas" : "punktas", dok: dok("dok"), punktas: laukas(b, "punktas", 40), priedoNr: laukas(b, "priedoNr", 20),
        priedoPav: laukas(b, "priedoPav", 200), redakcija: txt(b.redakcija, RIBOS.ilgas), priezastis: txt(b.priezastis, 1000).replace(/\n+/g, " "), salygosDok: dok("salygosDok"),
        salygosPunktas: laukas(b, "salygosPunktas", 40), galimybe: laukas(b, "galimybe", 600), kainaNesikeicia: b.kainaNesikeicia === true,
        aplinkybes: laukas(b, "aplinkybes", 600), suzinota: dataISO(b.suzinota), pobudisNesikeicia: b.pobudisNesikeicia === true, verte: teig(b.verte), esm: esm };
    }
    return { tipas: "asm", kieno: ["pirkejo", "tiekejo", "abieju"].indexOf(b.kieno) >= 0 ? b.kieno : "", dok: DOKAI.indexOf(b.dok) >= 0 ? b.dok : "", punktas: laukas(b, "punktas", 40),
      redakcija: txt(b.redakcija, RIBOS.ilgas), priezastis: laukas(b, "priezastis", 300) };
  }
  function ankstesnioForma(a) {
    a = a && typeof a === "object" ? a : {};
    var pr = (Array.isArray(a.priminimai) ? a.priminimai : []).slice(0, 10).map(function (x) {
      x = x && typeof x === "object" ? x : {};
      return { kas: /^[a-z]{2,20}$/.test(x.kas || "") ? x.kas : "kita", tekstas: laukas(x, "tekstas", 400), iki: dataISO(x.iki), atlikta: dataISO(x.atlikta) };
    }).filter(function (x) { return x.tekstas && x.iki; });
    var o = { nr: laukas(a, "nr", 10), data: dataISO(a.data), regNr: laukas(a, "regNr", 40), esme: laukas(a, "esme", 300), pokytis: sk(a.pokytis), pagrindas: laukas(a, "pagrindas", 120),
      indMenuo: menuo(a.indMenuo) || "", pagal2d: teig(a.pagal2d), perziura: sk(a.perziura), pasirasyta: dataISO(a.pasirasyta), priminimai: pr,
      saltinis: a.saltinis === "cvpis" || a.saltinis === "irankis" ? a.saltinis : "ranka" };
    /* viešai paskelbta Sutarties vertė po šio pakeitimo (tik iš CVP IS duomenų gautiems įrašams) - užuomina prie kainos pokyčio lauko */
    if (teig(a.viesaVerte) != null) o.viesaVerte = teig(a.viesaVerte);
    return o;
  }
  /* Vienašalio nutraukimo eiga (2026-12-01): „pretenzija“ - pretenzija išsiųsta, laukiama termino; „nutraukta“ - pranešimas išsiųstas.
     Priminimai - kaip pasirašytų susitarimų (apžvalgoje ai = -2). */
  function nutraukimoForma(n) {
    if (!n || typeof n !== "object" || (n.busena !== "pretenzija" && n.busena !== "nutraukta")) return null;
    var a = ankstesnioForma({ priminimai: n.priminimai });
    return { busena: n.busena, data: dataISO(n.data), pranesta: dataISO(n.pranesta), pretenzijosData: dataISO(n.pretenzijosData), terminasIki: dataISO(n.terminasIki),
      pagrindas: laukas(n, "pagrindas", 120), esminis: n.esminis === true, priminimai: a.priminimai };
  }
  function priedoForma(x, vardas, f) {
    if (!x || typeof x !== "object" || Array.isArray(x)) return null;
    var M = global[vardas];
    return M ? f(M, x) : JSON.parse(JSON.stringify(x));
  }
  /* Viešuose duomenyse nurodytas Sutarties tiekėjų skaičius (tiekėjų grupė - daugiau kaip 1) */
  function viesiTiekeju(n) { return typeof n === "number" && Math.floor(n) === n && n >= 1 && n <= 50 ? n : null; }
  function siulTiekejas(t) {
    var pav = t && typeof t === "object" && typeof t.pav === "string" ? imonesPav(eilute1(t.pav, 200)) : "";
    return pav && typeof t.kodas === "string" && /^\d{7,9}$/.test(t.kodas) ? { pav: pav, kodas: t.kodas, pagalNr: eilute1(t.pagalNr, 60) } : null;
  }
  /* Žmogus patvirtina siūlomą kitą Šalį; ranka įrašytas pavadinimas nekeičiamas */
  function patvirtinkTiekeja(S) {
    var s = S && S.sutartis, t = s && siulTiekejas(s.siulTiekejas);
    if (!t || s.tiekejoPav) return false;
    s.tiekejoPav = t.pav; s.tiekejoKodas = t.kodas; s.siulTiekejas = null;
    return true;
  }
  function sutartiesForma(S) {
    if (!S || typeof S !== "object") return null;
    var s = S.sutartis && typeof S.sutartis === "object" ? S.sutartis : {}, r = S.rengiamas && typeof S.rengiamas === "object" ? S.rengiamas : {};
    var id = typeof S.id === "string" && /^[a-z0-9-]{4,40}$/.test(S.id) ? S.id : null;
    if (!id) return null;
    return { id: id, sukurta: laukas(S, "sukurta", 30), keista: laukas(S, "keista", 30),
      sutartis: { vykdytojas: laukas(s, "vykdytojas", 30), pirkejoPav: laukas(s, "pirkejoPav", 200), pirkejoKodas: laukas(s, "pirkejoKodas", 20), pirkejoAdresas: laukas(s, "pirkejoAdresas", 200),
        nr: laukas(s, "nr", 60), data: dataISO(s.data), pavadinimasKilm: laukas(s, "pavadinimasKilm", 400), forma: turi(FORMOS, s.forma) ? s.forma : "", salisP: laukas(s, "salisP", 40), salisT: laukas(s, "salisT", 40),
        tiekejoPav: laukas(s, "tiekejoPav", 200), tiekejoKodas: laukas(s, "tiekejoKodas", 20), tiekejoAdresas: laukas(s, "tiekejoAdresas", 200), pradineVerte: teig(s.pradineVerte), dabartineVerte: teig(s.dabartineVerte),
        objektas: ["darbai", "prekes", "paslaugos"].indexOf(s.objektas) >= 0 ? s.objektas : "", pirkimoRusis: ["tarptautinis", "supaprastintas", "mazos"].indexOf(s.pirkimoRusis) >= 0 ? s.pirkimoRusis : "",
        pasiulymuData: dataISO(s.pasiulymuData), isigaliojo: dataISO(s.isigaliojo), galiojaIki: dataISO(s.galiojaIki), pirkimoNr: laukas(s, "pirkimoNr", 40), viesaVerte: teig(s.viesaVerte), viesaPav: laukas(s, "viesaPav", 300), gauta: laukas(s, "gauta", 40),
        bvpz: /^\d{8}$/.test(s.bvpz || "") ? s.bvpz : "", pavS: s.pavS === "cvpis" || s.pavS === "kabutes" ? s.pavS : "",
        /* 2026-11-29: taikomas įstatymas (be jo - pagal pirkimo vykdytoją) ir iš viešų duomenų pasiūlytų reikšmių žymos (nuimamos patvirtinus ar pakeitus) */
        istatymas: s.istatymas === "PI" || s.istatymas === "VPI" ? s.istatymas : "",
        verS: ["su", "su-tiketina", "be", "be-negali", "be-apvali"].indexOf(s.verS) >= 0 ? s.verS : "", formaS: s.formaS === "siuloma" ? "siuloma" : "",
        nariai: (Array.isArray(s.nariai) ? s.nariai : []).slice(0, RIBOS.nariu).map(function (n) { n = n && typeof n === "object" ? n : {}; return { pav: laukas(n, "pav", 200), kodas: laukas(n, "kodas", 20), adresas: laukas(n, "adresas", 200) }; }),
        viesiTiekejai: viesiTiekeju(s.viesiTiekejai),
        /* 2027-01-01: kitos Šalies viešas šaltinis dar nenurodė; siulTiekejas - to paties pirkimo kitos sutarties tiekėjas, tik siūlymas (tvirtina žmogus) */
        saliuNera: s.saliuNera === true, siulTiekejas: siulTiekejas(s.siulTiekejas) },
      ankstesni: (Array.isArray(S.ankstesni) ? S.ankstesni : []).slice(0, RIBOS.ankstesniu).map(ankstesnioForma),
      nutraukimas: nutraukimoForma(S.nutraukimas),
      /* 2026-12-04: Sutarties įvykdymo užtikrinimo patikra (shared/garantija.js) ir tiekėjo prašymo pakeisti kainą patikra (prasymas.js).
         Kol jų failas neįkeltas, įrašas paliekamas, koks buvo (nedingsta įrašant). */
      garantija: priedoForma(S.garantija, "GP_GARANTIJA", function (G2, x) { return G2.forma(Object.assign({}, x, { rusis: "sutarties" })); }),
      prasymas: priedoForma(S.prasymas, "GP_PRASYMAS", function (G2, x) { return G2.forma(x); }),
      rengiamas: { nr: laukas(r, "nr", 10), data: dataISO(r.data), regNr: laukas(r, "regNr", 40), vieta: laukas(r, "vieta", 60) || "Vilnius",
        blokai: (Array.isArray(r.blokai) ? r.blokai : []).slice(0, RIBOS.bloku).map(blokoForma).filter(Boolean) } };
  }
  function saugyklosForma(o) {
    if (!o || typeof o !== "object" || o.schema !== SCHEMA || !Array.isArray(o.sutartys)) return null;
    var idai = {};
    return { schema: SCHEMA, sutartys: o.sutartys.slice(0, RIBOS.sutarciu).map(sutartiesForma).filter(function (x) { if (!x || idai[x.id]) return false; idai[x.id] = 1; return true; }) };
  }
  function naujaSutartis(id, dabar) {
    var O = global.GP_ORG, rk = O ? O.rekvizitai("litgrid") : null, t = (dabar || new Date()).toISOString();
    return sutartiesForma({ id: id, sukurta: t, keista: t, sutartis: { vykdytojas: "litgrid", pirkejoPav: "LITGRID AB", pirkejoKodas: rk ? rk.kodas : "", pirkejoAdresas: rk ? rk.adresas : "" },
      ankstesni: [], rengiamas: { vieta: "Vilnius", blokai: [] } });
  }

  /* ---------- sutarties vertės ---------- */
  function dabartine(S) {
    var s = S.sutartis;
    if (s.dabartineVerte != null) return s.dabartineVerte;
    if (s.pradineVerte == null) return null;
    var v = s.pradineVerte;
    S.ankstesni.forEach(function (a) { if (a.pokytis != null) v += a.pokytis; });
    return r2(v);
  }
  /* PVM - vienoje vietoje (shared/money.js, 2026-12-10): tarifas iš GP_THRESHOLDS, sumos centais. Be GP_MONEY - null (neskaičiuojama). */
  function pvmTarifas() { var M = global.GP_MONEY; return M && M.pvmTarifas ? M.pvmTarifas() : null; }
  function suPvm(n) { var M = global.GP_MONEY; return M && M.suPvm ? M.suPvm(n) : null; }

  /* ---------- vertės ribos (PĮ 97 str. 1 d. 2-3 p., 2 ir 3 d.) ---------- */
  /* 3 d.: jei kaina peržiūrėta pagal Sutarties kainų peržiūros sąlygas, ribos skaičiuojamos nuo patikslintos vertės. Peržiūros dalis - ankstesnio
     pakeitimo laukas „perziura“; kai jo nėra, o įrašytas indekso mėnuo, - visas to pakeitimo pokytis (ir tai pasakoma). */
  function patikslinta(S) {
    var s = S.sutartis;
    if (s.pradineVerte == null) return { verte: null, perziura: 0, spejama: false };
    var p = 0, spej = false;
    S.ankstesni.forEach(function (a) {
      if (a.perziura != null) p += a.perziura;
      else if (a.indMenuo && a.pokytis != null) { p += a.pokytis; spej = true; }
    });
    return { verte: r2(s.pradineVerte + p), perziura: r2(p), spejama: spej };
  }
  /* Ar suma viršija p procentų bazės - centais, be slankiojo kablelio paklaidos (lygiai ties riba - neviršija). */
  function virsProc(suma, baze, p) { return Math.round(suma * 100) * 100 > Math.round(baze * 100) * p; }
  /* Ar pradinė kaina įrašyta iš CVP IS vertės su PVM („su“), be PVM („be“) ar nežinoma („“) */
  function viesosPvm(S) {
    var s = S.sutartis, t = pvmTarifas(), v = s.viesaVerte, p = s.pradineVerte;
    if (v == null || p == null) return "";
    if (Math.abs(p - v) < 0.01) return "be";
    return t != null && Math.abs(p - r2(v / (1 + t))) < 0.01 ? "su" : "";
  }
  /* Ankstesnių pakeitimų CVP IS vertės pokyčiai: [{ i, pries, po, skirtumas, tikPvm, siulomas }] - siulomas be PVM pagal pradinės kainos prielaidą */
  function viesiPokyciai(S) {
    var t = pvmTarifas(), pv = viesosPvm(S), pries = S.sutartis.viesaVerte, out = [];
    S.ankstesni.forEach(function (a, i) {
      if (a.viesaVerte == null) return;
      if (pries != null) {
        var sk = r2(a.viesaVerte - pries), tikPvm = t != null && sk !== 0 && (Math.abs(a.viesaVerte - r2(pries * (1 + t))) < 0.01 || Math.abs(pries - r2(a.viesaVerte * (1 + t))) < 0.01);
        out.push({ i: i, pries: pries, po: a.viesaVerte, skirtumas: sk, tikPvm: tikPvm, siulomas: tikPvm ? 0 : pv === "su" && t != null ? r2(sk / (1 + t)) : pv === "be" ? sk : null });
      }
      pries = a.viesaVerte;
    });
    return out;
  }
  function siandienISO() { var d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function suma2d(S) { var v = 0; S.ankstesni.forEach(function (a) { if (a.pagal2d != null) v += a.pagal2d; }); return r2(v); }
  function ribos(S) {
    var T = global.GP_THRESHOLDS, o = objektas(S.sutartis), rz = rezimas(S), pi = T && T[rz], SP = global.GP_SPEC_PASLAUGOS, O = global.GP_ORG;
    /* Socialinės ir kitos specialiosios paslaugos (PĮ 4 priedas, VPĮ 2 priedas, pagal BVPŽ kodą) - jų tarptautinio pirkimo riba */
    var spec = o === "paslaugos" && SP && S.sutartis.bvpz ? SP.tikrink(S.sutartis.bvpz) : null;
    /* VPĮ prekėms ir paslaugoms - centrinės valdžios institucijų riba, kai vykdytojas jų sąraše (GP_ORG centrinesValdzios; grupės įmonių jame nėra) */
    var org = O && O.pagalId && S.sutartis.vykdytojas ? O.pagalId(S.sutartis.vykdytojas) : null, goods = pi ? (rz === "VPI" && org && org.centrinesValdzios && pi.intl_goods_cva ? pi.intl_goods_cva : pi.intl_goods) : null;
    return { objektas: o, proc: o === "darbai" ? 15 : o ? 10 : null, intl: pi && o ? (o === "darbai" ? pi.intl_works : spec ? pi.intl_special : goods) : null, rezimas: rz,
      mv: pi && o ? (o === "darbai" ? pi.mv_works : pi.mv_goods) : null, spec: spec };
  }
  function blokuSuma(S, tipas, kur) {
    var v = 0;
    S.rengiamas.blokai.forEach(function (b, i) { if (b.tipas === tipas && b.verte != null && (!kur || kur(b, i))) v += b.verte; });
    return r2(v);
  }
  /* Papildomų darbų (paslaugų, prekių) vertė prieš ribas. */
  function skaiciuokPap(b, S, bi) {
    var Pt = patikslinta(S), R = ribos(S), pagr = blokoPagrindas(b), dab = dabartine(S);
    var out = { pagr: pagr, verte: b.verte, bazes: Pt.verte, patikslinta: Pt.perziura !== 0, spejama: Pt.spejama, proc: null, ribos: R };
    if (b.verte != null && Pt.verte) out.proc = b.verte / Pt.verte * 100;
    if (pagr === "keitimas_mazos_vertes") {
      out.pries = suma2d(S);
      out.kitiSiame = blokuSuma(S, "pap", function (x, i) { return i !== bi && blokoPagrindas(x) === pagr; });
      out.viso = r2(out.pries + out.kitiSiame + (b.verte || 0));
      out.visoProc = Pt.verte ? out.viso / Pt.verte * 100 : null;
    }
    /* VPT gairės (II ir V sk.): pakeitimais negalima peržengti pirkimo rūšies ribos - vertinama Sutarties vertė su pakeitimais. Kainos peržiūros dalis neįskaičiuojama. */
    if (dab != null) out.suPakeitimais = r2(dab - Pt.perziura + blokuSuma(S, "pap") - blokuSuma(S, "ats"));
    var pr = S.sutartis.pirkimoRusis;
    out.rusiesRiba = pr === "supaprastintas" ? R.intl : pr === "mazos" ? R.mv : null;
    out.virsRusies = out.rusiesRiba != null && out.suPakeitimais != null && out.suPakeitimais >= out.rusiesRiba;
    return out;
  }
  /* Papildomų darbų mokėjimo etapai (pvz. 80 proc. - priėmus pakeistą projektą, 20 proc. - gavus ekspertizės aktą): dalių suma ir sumos eurais */
  function mokejimuSuma(b) {
    var m = (b && b.mokejimai) || [], viso = 0, visi = m.length > 0;
    m.forEach(function (x) { if (x.proc == null) visi = false; else viso += x.proc; });
    return { viso: apvalink(viso, 4), visi: visi, eilutes: m.map(function (x) { return x.proc != null && b.verte != null ? r2(b.verte * x.proc / 100) : null; }) };
  }
  /* Sutarties įvykdymo užtikrinimo suma po susitarimo: procentas nuo Sutarties kainos su PVM ar be PVM po susitarimo arba nuo kitos sumos
     (pvz. projektavimo ir papildomų projektavimo paslaugų kainos su PVM); „ne mažesnė kaip“ - apvalinama į viršų iki cento. */
  function skaiciuokUzt(S) {
    var b = (S.rengiamas.blokai || []).filter(function (x) { return x.tipas === "pap" && x.garantija === "taip" && x.uztProc != null; })[0];
    if (!b) return null;
    var Rz = rezultatas(S), baze = b.uztBaze === "su" ? (Rz.pvm ? Rz.pvm.viso : null) : b.uztBaze === "be" ? Rz.galutine : b.uztBaze === "kita" ? b.uztBazeSuma : null;
    var aprasas = b.uztBaze === "su" ? "Sutarties kainos su PVM pagal šį Susitarimą" : b.uztBaze === "be" ? "Sutarties kainos be PVM pagal šį Susitarimą" : b.uztBaze === "kita" ? (b.uztBazesPav || "") : "";
    return { b: b, proc: b.uztProc, baze: baze, aprasas: aprasas, suma: baze == null ? null : Math.ceil(Math.round(baze * b.uztProc * 100) / 100 - 1e-9) / 100 };
  }
  function dienuTarp(a, b) {
    var A = dataISO(a), Bd = dataISO(b);
    if (!A || !Bd) return null;
    return Math.round((Date.UTC(+Bd.slice(0, 4), +Bd.slice(5, 7) - 1, +Bd.slice(8, 10)) - Date.UTC(+A.slice(0, 4), +A.slice(5, 7) - 1, +A.slice(8, 10))) / 864e5);
  }
  function pridekMen(iso, n) {
    var d = dataISO(iso); if (!d || n == null) return "";
    var y = +d.slice(0, 4), m = +d.slice(5, 7) - 1 + n, dd = +d.slice(8, 10), yy = y + Math.floor(m / 12), mm = ((m % 12) + 12) % 12;
    var paskutine = new Date(Date.UTC(yy, mm + 1, 0)).getUTCDate();
    return yy + "-" + String(mm + 1).padStart(2, "0") + "-" + String(Math.min(dd, paskutine)).padStart(2, "0");
  }
  var TERMINAI = { darbu: ["Darbų atlikimo terminą", "Darbų atlikimo termino"], pristatymo: ["Prekių pristatymo terminą", "Prekių pristatymo termino"],
    paslaugu: ["Paslaugų suteikimo terminą", "Paslaugų suteikimo termino"], etapo: ["etapo įvykdymo terminą", "etapo įvykdymo termino"], galiojimo: ["Sutarties galiojimo terminą", "Sutarties galiojimo termino"] };
  /* Sutarties pratęsimo riba: visiems pratęsimams kartu (atėmus ankstesnius) arba kiekvienam pratęsimui atskirai (pvz. „ne ilgesniems kaip
     6 mėnesių laikotarpiams“), ir neprivaloma bendra riba - data, vėliau kurios terminas negali baigtis (pvz. 3 metai nuo įsigaliojimo).
     Pilotas su UAB „EPSO-G“ susitarimais 2026-11-30: valymo sutartis pratęsta tris kartus po 6 mėnesius, iki 3 metų. */
  function skaiciuokTer(b) {
    var d = dienuTarp(b.dabartinis, b.naujas), out = { dienu: d, riba: "", virsija: false, bendra: false };
    if (b.maxPrat != null && b.dabartinis) {
      var liko = b.ribosTaikymas === "kiekvienam" ? b.maxPrat : b.maxPrat - (b.ankstesniPrat || 0);
      out.liko = liko;
      out.riba = b.maxVnt === "d" ? pridekDienas(b.dabartinis, liko) : pridekMen(b.dabartinis, liko);
    }
    if (b.bendraRiba && (!out.riba || b.bendraRiba < out.riba)) { out.riba = b.bendraRiba; out.bendra = true; }
    out.virsija = !!(b.naujas && out.riba && b.naujas > out.riba);
    return out;
  }
  function dienuKilm(n) { return (n % 10 === 1 && n % 100 !== 11) ? "kalendorinės dienos" : "kalendorinių dienų"; }

  /* ---------- kainos perskaičiavimas ---------- */
  function kTekstas(K, t) {
    if (K == null) return "";
    if (t.formule === "proc") return proc(K, t.kTikslumas == null ? 1 : t.kTikslumas) + " %";
    return fiks(K, t.kTikslumas == null ? 10 : t.kTikslumas);
  }
  /* ---------- kitos Šalies žiniaraštis (kainos perskaičiavimas) ----------
     Žiniaraščio eilutės (suma iki perskaičiavimo H, kitos Šalies perskaičiuota J, eilutės koeficientas k, sąnaudų rūšis) perskaičiuojamos su
     koeficientu pagal Sutarties formą: kiekviena eilutė - H x K (prekių ir paslaugų formose - H x (1 + k / 100)), suapvalinta iki cento.
     Eilutės atpažįstamos GP_SUSITARIMO_PATIKRA.ziniarastis (trys LITGRID AB žiniaraščių formatai) ir ikainiuEilutes (perskaičiuoti įkainiai). */
  var ZIN_KAT = { mg: "Medžiagos ir gaminiai", mm: "Mašinų ir mechanizmų darbas", du: "Darbo užmokestis ir pridėtinės išlaidos", bendras: "Visos sąnaudos", vki: "Kaina (vartotojų kainų indeksas)",
    hicp: "Kaina (ES suderintas vartotojų kainų indeksas)" };
  var IND_KAT = { sski_med: "mg", sski_mas: "mm", sski_du: "du", sski_visos: "bendras", vki: "vki", hicp: "hicp", hicp_m: "hicp" };
  var ZIN_TVARKA = ["mg", "mm", "du", "bendras", "vki", "hicp"];
  function zinVki(k) { return k === "vki" || k === "hicp"; }
  function zinForma(z) {
    if (!z || typeof z !== "object" || !Array.isArray(z.eilutes)) return null;
    var el = [];
    z.eilutes.slice(0, RIBOS.zin * 2).forEach(function (x) {
      if (!x || typeof x !== "object" || el.length >= RIBOS.zin) return;
      var H = sk(x.H), J = sk(x.J), k = sk(x.k);
      if (H == null || !(H > 0) || H >= 1e10) return;
      el.push({ pav: eilute1(x.pav, 160), kat: turi(ZIN_KAT, x.kat) ? x.kat : "", H: apvalink(H, 4), J: J != null && J >= 0 && J < 1e10 ? apvalink(J, 4) : null,
        k: k != null && k > 0.5 && k < 2.5 ? k : null, vieta: eilute1(x.vieta, 60) });
    });
    return el.length ? { failas: eilute1(z.failas, 200), ikelta: dataISO(z.ikelta), ikainiai: z.ikainiai === true, eilutes: el } : null;
  }
  /* Sąnaudų rūšiai - koeficientas pagal formą (f) ir neapvalintas indeksų santykis (fn): pagal pavadinimą, eilutės koeficientą arba vienintelį */
  function zinKat(x, F, raktai) {
    if (x.kat && F[x.kat]) return x.kat;
    if (x.k != null) {
      var geri = raktai.map(function (k) { return { k: k, d: Math.min(Math.abs(x.k - F[k].f), F[k].fn != null ? Math.abs(x.k - F[k].fn) : 9) }; })
        .filter(function (o) { return o.d <= 0.001; }).sort(function (a, b) { return a.d - b.d; });
      if (geri.length === 1 || (geri.length > 1 && geri[1].d - geri[0].d > 0.0002)) return geri[0].k;
    }
    if (raktai.length === 1 && (!x.kat || raktai[0] === "bendras" || zinVki(raktai[0]))) return raktai[0];
    return "";
  }
  function zinKoef(b, R) {
    var t = b.taisykle, F = {}, raktai = [];
    R.eilutes.forEach(function (e) {
      if (e.K == null || !e.kat || F[e.kat]) return;
      F[e.kat] = { f: t.formule === "proc" ? 1 + e.K / 100 : e.K, fn: e.santykis, K: e.K, i: e.i, suSuma: e.suSuma, suma: e.suma, pav: e.pav };
      raktai.push(e.kat);
    });
    return { F: F, raktai: raktai };
  }
  function zinSkaiciuok(b, R) {
    var z = b.zin;
    if (!z || !Array.isArray(z.eilutes) || !z.eilutes.length) return null;
    var KF = zinKoef(b, R), F = KF.F, agg = {};
    var out = { failas: z.failas, ikelta: z.ikelta, ikainiai: false, eil: [], kat: [], nepriskirta: 0, skirtingos: 0, apvalinimo: 0, beKoef: !KF.raktai.length, viso: { n: 0, H: 0, J: 0, Jf: 0, sk: null, jVisi: true } };
    z.eilutes.forEach(function (x, j) {
      var kat = KF.raktai.length ? zinKat(x, F, KF.raktai) : "", r = { j: j, pav: x.pav, vieta: x.vieta, kat: kat, H: x.H, J: x.J, k: x.k, f: null, Jf: null, sk: null };
      out.eil.push(r);
      if (!kat) { out.nepriskirta++; return; }
      r.f = F[kat].f; r.Jf = r2(x.H * r.f); r.sk = x.J != null ? r2(x.J - r.Jf) : null;
      /* skirtumas iki cento, kai kitos Šalies suma lygi nesuapvalintai sandaugai (kitaip apvalinta), - tik apvalinimas, ne kitas koeficientas */
      r.apv = r.sk != null && Math.abs(r.sk) >= 0.005 && Math.abs(r.sk) <= 0.0100001 && Math.abs(x.J - x.H * r.f) <= 0.0100001;
      if (r.apv) out.apvalinimo++;
      else if (r.sk != null && Math.abs(r.sk) >= 0.005) out.skirtingos++;
      var a = agg[kat] || (agg[kat] = { kat: kat, pav: ZIN_KAT[kat], f: r.f, K: F[kat].K, i: F[kat].i, suSuma: F[kat].suSuma, suma: F[kat].suma, n: 0, H: 0, J: 0, Jf: 0, jVisi: true, skirtingos: 0 });
      a.n++; a.H += x.H; a.Jf += r.Jf;
      if (x.J != null) a.J += x.J; else a.jVisi = false;
      if (r.sk != null && Math.abs(r.sk) >= 0.005 && !r.apv) a.skirtingos++;
    });
    ZIN_TVARKA.forEach(function (k) {
      var a = agg[k];
      if (!a) return;
      a.H = r2(a.H); a.Jf = r2(a.Jf); a.J = a.jVisi ? r2(a.J) : null; a.sk = a.J != null ? r2(a.J - a.Jf) : null;
      a.sutampa = a.suSuma && a.suma != null ? Math.abs(a.H - a.suma) < 0.005 : null;
      out.kat.push(a);
      out.viso.n += a.n; out.viso.H += a.H; out.viso.Jf += a.Jf;
      if (a.J != null) out.viso.J += a.J; else out.viso.jVisi = false;
    });
    /* įkainių lentelė (prekių ir paslaugų sutartys): įkainiai nėra sumos - perskaičiuojama suma iš jų nenustatoma (2026-12-01, savininko patikra: 431 įkainis tapdavo
       neįvykdytos dalies verte, kaina - 10 514,93 Eur per maža); kai įkainių suma lygi perskaičiuojamai sumai - tai sumų lentelė */
    if (z.ikainiai && !out.kat.some(function (a) { return a.sutampa === true; })) {
      out.ikainiai = true;
      out.kat.forEach(function (a) { a.sutampa = null; });
    }
    out.viso.H = r2(out.viso.H); out.viso.Jf = r2(out.viso.Jf); out.viso.J = out.viso.jVisi && out.kat.length ? r2(out.viso.J) : null;
    out.viso.sk = out.viso.J != null ? r2(out.viso.J - out.viso.Jf) : null;
    return out;
  }
  /* Žiniaraščio eilutės pavadinimas: punkto numeris ir langeliai su žodžiais iki pirmos sumos (be jų - visi langeliai su žodžiais) */
  var ZIN_RUSIS_RE = /^(medžiag|mašin|darbo\s+(\d+\s+)?užmok)/i;
  function zinPav(text) {
    var c = String(text || "").split(" | ").map(function (x) { return x.trim(); }), nr = /^\d+(\.\d+)*\.?$/.test(c[0] || "") ? c[0] : "", iki = [];
    for (var i = 0; i < c.length; i++) { if (!(i === 0 && nr) && /^-?[\d\s.,]+(\s?€)?$/.test(c[i])) break; iki.push(c[i]); }
    var zodis = function (x, i, v) { return /[A-Za-zĄČĘĖĮŠŲŪŽąčęėįšųūž]{3,}/.test(x) && !/^(vnt|kompl|kpl|komplektas|val|mėn)\.?$/i.test(x) && v.indexOf(x) === i; }, zod = iki.filter(zodis);
    if (!zod.length) zod = c.filter(zodis).slice(0, 1);
    var t = ((nr ? nr + " " : "") + zod.join(" ")).replace(/\s+/g, " ").trim();
    if (t.length > 160) { t = t.slice(0, 160); var sp = t.lastIndexOf(" "); if (sp > 100) t = t.slice(0, sp); t += "..."; }
    return t;
  }
  /* Žiniaraštis iš perskaitytų dokumentų (GP_SUSITARIMO_PATIKRA.tekstas): imamas dokumentas, kuriame atpažinta daugiausia eilučių */
  function zinIsTekstu(Ts, b, S, o) {
    var P = global.GP_SUSITARIMO_PATIKRA, D = global.GP_DOK;
    if (!P || !P.ziniarastis) return { ok: false, klaida: "Žiniaraščio skaitymo dalis neįkelta - perkraukite puslapį." };
    var bb = {}; Object.keys(b).forEach(function (k) { bb[k] = b[k]; }); bb.zin = null;
    var R = skaiciuokInd(bb, S), KF = zinKoef(b, R), kand = {}, vk = null;
    KF.raktai.forEach(function (k) { kand[k] = [KF.F[k].f].concat(KF.F[k].fn != null ? [KF.F[k].fn] : []); if (zinVki(k)) { vk = KF.F[k]; vk.kat = k; } });
    if (!KF.raktai.length) return { ok: false, klaida: "Pirmiausia įrašykite arba gaukite indeksų reikšmes - pagal koeficientus atpažįstamos ir perskaičiuojamos žiniaraščio eilutės." };
    var best = null, ikainiai = false;
    (Ts || []).forEach(function (T) {
      if (!T || !Array.isArray(T.blokai)) return;
      var pagalPoz = {};
      T.blokai.forEach(function (bl, bi) { pagalPoz[bl.nuo] = bi; });
      /* eilutė vien su sąnaudų rūšies pavadinimu („Medžiagos“) - su artimiausia ankstesne darbų eilute („130010 Keliai ir aikštelės - Medžiagos“) */
      var pav = function (bi) {
        var p = zinPav(T.blokai[bi].text);
        if (!ZIN_RUSIS_RE.test(p)) return p;
        for (var j = bi - 1; j >= 0 && j >= bi - 8; j--) { var q = zinPav(T.blokai[j].text); if (q && !ZIN_RUSIS_RE.test(q)) return (q.length > 100 ? q.slice(0, 100) + "..." : q) + " - " + p; }
        return p;
      };
      var eil = P.ziniarastis(T, kand).map(function (r) {
        var bi = pagalPoz[r.poz], bl = bi != null ? T.blokai[bi] : null, v = bl && bl.loc && D && D.vieta ? D.vieta(bl.loc, "lt") : "";
        return { pav: bl ? pav(bi) : String(r.pav || ""), kat: r.kat || "", H: r.H, J: r.J, k: r.k, vieta: v };
      });
      var ik = false;
      /* įkainių lentelė („įkainis | perskaičiuotas įkainis“): prekių ir paslaugų formose - su k, koeficiento formose (eksploatavimas) - kiekviena eilutė prie artimiausio
         koeficiento (darbų įkainiai - darbo užmokesčio K, medžiagų - medžiagų K; 2026-12-01, savininko patikra D3) */
      if (!eil.length && P.ikainiuEilutes) {
        var ikK = vk ? [vk.kat] : KF.raktai.filter(function (k) { return k !== "bendras"; }), po = {};
        if (!ikK.length) ikK = KF.raktai.slice();
        ikK.forEach(function (k) {
          var f = KF.F[k].f;
          P.ikainiuEilutes(T, (f - 1) * 100).forEach(function (r) { var d = Math.abs(r.y / r.x - f); if (!po[r.poz] || d < po[r.poz].d) po[r.poz] = { r: r, k: k, d: d }; });
        });
        var ikE = Object.keys(po).map(function (q) { return po[q]; }).sort(function (x, y) { return x.r.poz - y.r.poz; });
        if (ikE.length >= (vk ? 1 : 3)) { ik = true; eil = ikE.map(function (o) {
          var r = o.r, bi = pagalPoz[r.poz], bl = bi != null ? T.blokai[bi] : null, v = bl && bl.loc && D && D.vieta ? D.vieta(bl.loc, "lt") : "";
          return { pav: bl ? zinPav(bl.text) : String(r.pav || ""), kat: o.k, H: r.x, J: r.y, k: null, vieta: v };
        }); }
      }
      if (!best || eil.length > best.eil.length) { best = { eil: eil, T: T }; ikainiai = ik; }
    });
    if (!best || !best.eil.length) return { ok: false, klaida: "Žiniaraštyje nerasta eilučių su sumomis iki ir po perskaičiavimo. Įrankis atpažįsta eilutes su koeficientu („suma | koeficientas | suma po“), eilutes pagal sąnaudų rūšis ir stulpelių poras „Medžiagos | Medžiagos indeksuotos“." };
    var vardas = String(best.T.vardas || "").split(/\s*[\/›]\s*/).pop();
    var zin = zinForma({ failas: vardas || (o && o.failas) || "", ikelta: (o && o.ikelta) || "", ikainiai: ikainiai, eilutes: best.eil });
    return zin ? { ok: true, zin: zin, eiluciu: best.eil.length, nukirpta: best.eil.length > RIBOS.zin } : { ok: false, klaida: "Žiniaraščio eilučių su teigiamomis sumomis nerasta." };
  }
  /* Neužpildytoms perskaičiuojamoms sumoms - žiniaraščio sumos pagal sąnaudų rūšis (pažymima „iš žiniaraščio“); grąžina pakeistų eilučių skaičių */
  function zinSumos(b, S, perrasyti) {
    var R = skaiciuokInd(b, S), n = 0;
    if (!R.zin || R.zin.ikainiai) return 0;
    R.zin.kat.forEach(function (a) {
      var e = b.eilutes[a.i];
      if (!e || !e.suSuma || !a.n || (e.suma != null && !perrasyti) || (e.suma != null && Math.abs(e.suma - a.H) < 0.005)) return;
      e.suma = a.H; e.sumaS = "zin"; n++;
    });
    return n;
  }
  /* Perskaičiuoto žiniaraščio Excel lapai (reikšmės, ne formulės): 1 lapas - susitarimo priedas (tik perskaičiuotos eilutės), 2 lapas - palyginimas su kitos Šalies žiniaraščiu.
     sk - stulpeliai su sumomis (formatas „#,##0.00“), kf - koeficiento stulpelis ir jo skaitmenų skaičius. */
  function zinKoefTekstas(f, t) {
    var d = t.formule === "proc" ? (t.kTikslumas == null ? 1 : t.kTikslumas) + 2 : (t.kTikslumas == null ? 10 : t.kTikslumas), x = fiks(f, d);
    return t.kTikslumas == null ? x.replace(/(,\d*?)0+$/, "$1").replace(/,$/, "") : x;
  }
  /* o.palyginimas - vidaus palyginimas su kitos Šalies žiniaraščiu (atskiras failas: kitos Šalies sumos ir skirtumai į pasirašomą priedą nepatenka; 2026-12-01, savininko patikra);
     be jo - susitarimo priedas (tik perskaičiuotos eilutės), antraštėje - priedo numeris susitarime */
  function zinExcel(b, S, o) {
    var R = skaiciuokInd(b, S), Z = R.zin, t = b.taisykle, s = S.sutartis, r = S.rengiamas, ik = !!(Z && Z.ikainiai);
    if (!Z || Z.beKoef || !Z.kat.length) return null;
    var kz = t.formule === "proc" ? "k = " : "K = ", dec = t.formule === "proc" ? (t.kTikslumas == null ? 1 : t.kTikslumas) + 2 : (t.kTikslumas == null ? null : t.kTikslumas);
    var pIki = ik ? "Įkainis iki perskaičiavimo" : "Suma iki perskaičiavimo", pPo = ik ? "Įkainis po perskaičiavimo" : "Suma po perskaičiavimo", vt = ik ? "Vieta kitos Šalies dokumente" : "Vieta kitos Šalies žiniaraštyje";
    if (o && o.palyginimas) {
      if (!Z.eil.some(function (x) { return x.J != null; })) return null;
      var a2 = [["Kitos Šalies žiniaraščio palyginimas su Sutarties forma"], [(ik ? "Įkainių lentelė: " : "Žiniaraštis: ") + (Z.failas || "")], ["Vidaus dokumentas derinimui - ne susitarimo priedas."], [],
        ["Eil. Nr.", "Pavadinimas", vt, "Sąnaudų rūšis", pIki, "Koeficientas pagal formą", "Pagal Sutarties formą", "Kitos Šalies", "Skirtumas"]], m = 0;
      Z.eil.forEach(function (x) { a2.push([++m, x.pav, x.vieta, x.kat ? ZIN_KAT[x.kat] : "nepriskirta - neperskaičiuota", x.H, x.kat ? x.f : "", x.kat ? x.Jf : "", x.J != null ? x.J : "", x.sk != null ? x.sk : ""]); });
      if (!ik) { a2.push([]); a2.push(["", "Iš viso", "", "", Z.viso.H, "", Z.viso.Jf, Z.viso.J != null ? Z.viso.J : "", Z.viso.sk != null ? Z.viso.sk : ""]); }
      return { lapai: [{ pav: "Palyginimas", aoa: a2, nuo: 5, sk: [4, 6, 7, 8], kf: 5, dec: dec, plociai: [8, 60, 26, 30, 18, 14, 18, 18, 14] }], eiluciu: m };
    }
    var pavP = ik ? "Perskaičiuoti įkainiai" : "Perskaičiuotas žiniaraštis", nr = 0;
    if (b.zinPriedas) { var pr = susitarimas(S).priedai; nr = pr.indexOf(pavP) + 1; }
    var virsus = [[pavP], ["Susitarimo Nr. " + (r.nr || "___") + " dėl " + (dataZ(s.data) || "20__ m. ____________ d.") + " " + (s.pavadinimasKilm || "sutarties") + " Nr. " + (s.nr || "___") + " pakeitimo " + (nr ? nr + " " : "") + "priedas"],
      ["Laikotarpis: nuo " + laikZ(b, b.pradzia) + " iki " + laikZ(b, b.pabaiga) + "; " + (Z.kat.length > 1 ? "koeficientai" : t.formule === "proc" ? "kainų pokytis" : "koeficientas") + " pagal Sutarties formą: " + Z.kat.map(function (a) { return a.pav + " " + kz + kTekstas(a.K, t); }).join("; ")],
      [(ik ? "Kiekvienas įkainis perskaičiuotas: įkainis x " : "Kiekviena eilutė perskaičiuota: suma iki perskaičiavimo x ") + (t.formule === "proc" ? "(1 + k / 100)" : "K") + ", rezultatas suapvalintas iki cento. " + (ik ? "Įkainiai" : "Sumos") + " - Eur be PVM."], []];
    var a1 = virsus.concat([ik ? ["Eil. Nr.", "Pavadinimas", vt, pIki, "Koeficientas", pPo] : ["Eil. Nr.", "Pavadinimas", vt, "Sąnaudų rūšis", pIki, "Koeficientas", pPo]]), n = 0, nuo1 = a1.length;
    Z.eil.forEach(function (x) { if (x.kat) a1.push(ik ? [++n, x.pav, x.vieta, x.H, x.f, x.Jf] : [++n, x.pav, x.vieta, ZIN_KAT[x.kat], x.H, x.f, x.Jf]); });
    if (!ik) {
      a1.push([]);
      Z.kat.forEach(function (a) { a1.push(["", "Iš viso: " + a.pav, "", "", a.H, "", a.Jf]); });
      a1.push(["", "Iš viso", "", "", Z.viso.H, "", Z.viso.Jf]);
    }
    var lapai = [ik ? { pav: pavP, aoa: a1, nuo: nuo1, sk: [3, 5], kf: 4, dec: dec, plociai: [8, 60, 26, 18, 14, 18] } : { pav: pavP, aoa: a1, nuo: nuo1, sk: [4, 6], kf: 5, dec: dec, plociai: [8, 60, 26, 30, 18, 14, 18] }];
    return { lapai: lapai, eiluciu: n };
  }
  function skForma(n, v, k, d) { var m = Math.abs(n) % 100, l = m % 10; return n + " " + (m > 10 && m < 20 ? d : l === 1 ? v : l >= 2 && l <= 9 ? k : d); }
  function zinPatikros(b, r, out, L) {
    var Z = r.zin;
    if (!Z) return;
    if (Z.ikainiai) {
      out.push(P("info", "Kitos Šalies įkainių lentelė" + (Z.failas ? " „" + Z.failas + "“" : "") + ": " + skForma(Z.eil.length, "įkainis", "įkainiai", "įkainių") +
        ", kiekvienas perskaičiuotas pagal Sutarties formą. Įkainiai nėra sumos, todėl Sutarties kaina skaičiuojama nuo perskaičiuojamos sumos, įrašytos prie indekso."));
      if (Z.beKoef) { out.push(P("tikrinti", "Įkainiai neperskaičiuoti: neįrašytos indeksų reikšmės.", L("pradzia"))); return; }
      if (Z.skirtingos) out.push(P("tikrinti", "Kitos Šalies lentelėje " + skForma(Z.skirtingos, "įkainis perskaičiuotas", "įkainiai perskaičiuoti", "įkainių perskaičiuota") +
        " ne pagal Sutarties formą. Perskaičiuotus įkainius galite atsisiųsti ir pridėti prie susitarimo.", L("zinPriedas")));
      else if (Z.viso.J != null && !Z.nepriskirta) out.push(P("ok", "Kitos Šalies įkainiai perskaičiuoti pagal Sutarties formą" +
        (Z.apvalinimo ? " (" + skForma(Z.apvalinimo, "įkainis skiriasi", "įkainiai skiriasi", "įkainių skiriasi") + " tik apvalinimu - 1 ct)" : "") + "."));
      if (Z.skirtingos && Z.apvalinimo) out.push(P("info", skForma(Z.apvalinimo, "įkainis skiriasi", "įkainiai skiriasi", "įkainių skiriasi") + " tik apvalinimu (1 ct)."));
      return;
    }
    out.push(P("info", "Kitos Šalies žiniaraštis" + (Z.failas ? " „" + Z.failas + "“" : "") + ": " + skForma(Z.eil.length, "eilutė", "eilutės", "eilučių") +
      (Z.kat.length ? " (" + Z.kat.map(function (a) { return a.pav + " - " + a.n; }).join("; ") + ")" : "") + ", kiekviena perskaičiuota su koeficientu pagal Sutarties formą."));
    if (Z.beKoef) { out.push(P("tikrinti", "Žiniaraštis neperskaičiuotas: neįrašytos indeksų reikšmės.", L("pradzia"))); return; }
    Z.kat.forEach(function (a) {
      if (!a.suSuma || a.suma == null || a.sutampa) return;
      out.push(P(b.zinPriedas ? "klaida" : "tikrinti", "Sąnaudų rūšies „" + a.pav + "“ žiniaraščio sumos iki perskaičiavimo sudaro " + eur(a.H) + " Eur, o perskaičiuojama suma - " + eur(a.suma) +
        " Eur (skirtumas " + eur(Math.abs(r2(a.H - a.suma))) + " Eur). " + (b.zinPriedas ? "Pridedamas žiniaraštis ir susitarimo kaina nesutaptų: naudokite žiniaraščio sumas arba patikrinkite žiniaraštį." :
        "Naudokite žiniaraščio sumas arba patikrinkite, ar žiniaraštyje yra visi neatlikti darbai."), L("e." + a.i + ".suma")));
    });
    if (Z.skirtingos) out.push(P("tikrinti", "Kitos Šalies žiniaraštyje " + skForma(Z.skirtingos, "eilutė perskaičiuota", "eilutės perskaičiuotos", "eilučių perskaičiuota") +
      " ne pagal Sutarties formos koeficientą" + (Z.viso.sk != null && Math.abs(Z.viso.sk) >= 0.005 ? ": iš viso " + eur(Math.abs(Z.viso.sk)) + " Eur " + (Z.viso.sk > 0 ? "daugiau" : "mažiau") + " nei pagal formą" : "") +
      ". Perskaičiuotą žiniaraštį galite atsisiųsti ir pridėti prie susitarimo.", L("zinPriedas")));
    else if (Z.viso.J != null && !Z.nepriskirta) out.push(P("ok", "Kitos Šalies žiniaraščio eilutės perskaičiuotos pagal Sutarties formos koeficientą" +
      (Z.apvalinimo ? " (" + skForma(Z.apvalinimo, "eilutė skiriasi", "eilutės skiriasi", "eilučių skiriasi") + " tik apvalinimu - 1 ct)" : "") + "."));
    if (Z.skirtingos && Z.apvalinimo) out.push(P("info", skForma(Z.apvalinimo, "žiniaraščio eilutė skiriasi", "žiniaraščio eilutės skiriasi", "žiniaraščio eilučių skiriasi") + " tik apvalinimu (1 ct)."));
    if (Z.nepriskirta) out.push(P("tikrinti", skForma(Z.nepriskirta, "žiniaraščio eilutės", "žiniaraščio eilučių", "žiniaraščio eilučių") + " nepavyko priskirti sąnaudų rūšiai - jos neperskaičiuotos ir į sumas neįtrauktos. Patikrinkite žiniaraštį."));
    var apv = 0;
    r.eilutes.forEach(function (e) { if (e.isZin && e.formulesNauja != null) apv += e.nauja - e.formulesNauja; });
    if (Math.abs(apv) >= 0.005) out.push(P("info", "Perskaičiuota suma apskaičiuota sudėjus žiniaraščio eilutes (kiekviena suapvalinta iki cento) - nuo sumos, padaugintos iš koeficiento, ji skiriasi " + eur(Math.abs(r2(apv))) + " Eur."));
  }
  function skaiciuokInd(b, S) {
    var t = b.taisykle, I = global.GP_OSP_INDEKSAI, out = { eilutes: [], klaidos: [], truksta: [], slenkstis: null, laikotarpis: null };
    out.men = I ? I.menesiuTarp(b.pradzia, b.pabaiga) : null;
    if (!b.pradzia) out.truksta.push("laikotarpio pradžios " + (metinisB(b) ? "metai" : "mėnuo"));
    if (!b.pabaiga) out.truksta.push("laikotarpio pabaigos " + (metinisB(b) ? "metai" : "mėnuo"));
    if (metMisrus(b)) out.klaidos.push("Metinis indekso vidurkis ir mėnesinis indeksas viename perskaičiavime netinka: jų laikotarpiai skirtingi. Palikite vieną.");
    if (out.men != null && out.men <= 0) out.klaidos.push("Laikotarpio pabaiga turi būti vėlesnė už pradžią.");
    var reikiaMen = t.minMen != null && (t.pirmamTaikoma || !b.pirmas), lm = laikotarpioMatas(S);
    out.laikotarpis = { reikia: reikiaMen ? t.minMen : null, men: out.men, tinka: out.men == null ? null : (!reikiaMen || out.men >= t.minMen) };
    if (reikiaMen && lm !== "indeksu") {
      /* Sutartis laikotarpį skaičiuoja datomis - indeksų mėnesiai (dėl skelbimo vėlavimo trumpesni) tik orientyras. */
      /* Pradžia: rangos ir eksploatavimo formose - pasiūlymų termino pabaiga; kreipimosi formose - taisyklės pradžia (VPT tipinėse sąlygose ją
         Sutartyje pasirenka Pirkėjas: pasiūlymų pateikimo termino ar Sutarties įsigaliojimo diena; nepasirinkta - pasakoma) */
      var ss = S.sutartis, pd = paskutinioIndData(S), nuoPas = lm === "akto" || t.pradzia === "pasiulymu", neparinkta = lm === "kreipimosi" && !t.pradzia && !pd;
      var nuo = pd || (neparinkta ? "" : nuoPas ? ss.pasiulymuData : ss.isigaliojo), iki = lm === "kreipimosi" ? b.rastoData : b.darbuAktoData;
      var L2 = { reikia: t.minMen, men: out.men, datos: lm, nuo: nuo, iki: iki, nuoK: pd ? "paskutinio perskaičiavimo susitarimas" : nuoPas ? "pasiūlymų pateikimo termino pabaiga" : "Sutarties įsigaliojimas",
        ikiK: lm === "kreipimosi" ? "kreipimasis" : "paskutinis atliktų darbų aktas", truksta: [] };
      if (neparinkta) L2.neparinkta = true;
      else if (!nuo) L2.truksta.push(nuoPas ? "pasiūlymų pateikimo termino pabaigos datą (1 žingsnis)" : "Sutarties įsigaliojimo datą (1 žingsnis)");
      if (!iki) L2.truksta.push(lm === "kreipimosi" ? "kreipimosi (rašto) datą" : "paskutinio atliktų darbų akto (pažymos) datą");
      if (nuo && iki) { L2.leidziama = pridekMen(nuo, t.minMen); L2.tinka = iki >= L2.leidziama; } else L2.tinka = null;
      out.laikotarpis = L2;
    }
    var suma = 0, delta = 0, sumu = 0, visos = true;
    b.eilutes.forEach(function (e, i) {
      var r = { i: i, indeksas: e.indeksas, kat: e.indeksas ? (turi(IND_KAT, e.indeksas) ? IND_KAT[e.indeksas] : "") : "bendras", pav: e.pav, taikoma: e.taikoma, suSuma: e.suSuma, slenksciui: e.slenksciui,
        suma: e.suma, pr: e.pr, pb: e.pb, pokytis: null, K: null, santykis: null, nauja: null, skirtumas: null };
      if (!e.pav) out.truksta.push("indekso pavadinimas (" + (i + 1) + " eilutė)");
      if (e.pr != null && e.pb != null) {
        var santykis = apvalink(e.pb, 4) / apvalink(e.pr, 4);
        r.pokytis = (santykis - 1) * 100; r.santykis = santykis;
        r.K = t.formule === "proc" ? apvalink(r.pokytis, t.kTikslumas == null ? 1 : t.kTikslumas) : (t.kTikslumas == null ? santykis : apvalink(santykis, t.kTikslumas));
        if (e.suSuma && e.suma != null) {
          var per = function (x) { return t.formule === "proc" ? r2(x + r2(x * r.K / 100)) : r2(x * r.K); };
          r.nauja = per(e.suma);
          /* Vienodi mokėjimai (įkainis x skaičius): iki cento apvalinamas įkainis, ne bendra suma (pvz., 3 x 231 056,38 = 693 169,14, o ne 693 169,15) */
          if (e.kiekis > 1) {
            var vnt = r2(e.suma / e.kiekis);
            if (Math.abs(r2(vnt * e.kiekis) - e.suma) < 0.005) { r.kiekis = e.kiekis; r.vnt = vnt; r.vntNauja = per(vnt); r.nauja = r2(r.vntNauja * e.kiekis); }
            else out.klaidos.push("Perskaičiuojama suma (" + eur(e.suma) + " Eur) cento tikslumu nesidalija į " + e.kiekis + " vienodus mokėjimus - patikrinkite sumą arba mokėjimų skaičių.");
          }
          r.skirtumas = r2(r.nauja - e.suma);
        }
      } else { out.truksta.push("indekso reikšmės (" + (e.pav || (i + 1) + " eilutė") + ")"); visos = false; }
      if (e.suSuma) {
        sumu++;
        if (e.suma == null) { out.truksta.push("perskaičiuojama suma (" + (e.pav || (i + 1) + " eilutė") + ")"); visos = false; }
        else suma += e.suma;
      }
      if (e.slenksciui && r.pokytis != null && !out.slenkstis) {
        /* Su riba lyginamas apskaičiuotas pokyčio dydis (padidėjimas ar sumažėjimas; 6 skaitmenys - tik slankiojo kablelio paklaidai):
           prekių ir paslaugų SS 5.3.1.2.1 - „pokytis (k), apskaičiuotas kaip nustatyta 5.3.1.2.6 papunktyje, viršija 5 procentus“, o suapvalintas k
           naudojamas tik „tolimesniems skaičiavimams“ (5.3.1.2.7); rangos formose - indeksas „pakinta 5 % arba daugiau“. Jei apvalinimas keistų
           išvadą - „ribinis“ (tik paaiškinimas; sprendimas - pagal apskaičiuotą pokytį). */
        var tiksl = apvalink(Math.abs(r.pokytis), 6), apval = Math.abs(t.formule === "proc" ? r.K : apvalink(r.pokytis, 2));
        var lyg = function (x) { return t.slenkstis == null ? null : (t.grieztas ? x > t.slenkstis : x >= t.slenkstis); };
        var pagr = lyg(tiksl), kitaip = lyg(apval);
        out.slenkstis = { pav: e.pav, pokytis: r.pokytis, reikia: t.slenkstis, grieztas: t.grieztas, pasiektas: pagr, ribinis: pagr !== kitaip };
      }
      out.eilutes.push(r);
    });
    /* Kitos Šalies žiniaraštis: kai sąnaudų rūšies eilučių sumos iki perskaičiavimo sutampa su perskaičiuojama suma, perskaičiuota suma - suapvalintų
       žiniaraščio eilučių suma (kiekviena eilutė - suma x K, iki cento), kad susitarimo kaina ir pridedamas žiniaraštis sutaptų. */
    out.zin = zinSkaiciuok(b, out);
    if (out.zin) out.zin.kat.forEach(function (a) {
      var r = out.eilutes[a.i];
      if (!r || !a.sutampa || r.nauja == null) return;
      r.formulesNauja = r.nauja; r.nauja = a.Jf; r.skirtumas = r2(a.Jf - r.suma); r.isZin = true; r.vntNauja = r.vnt = null;
    });
    out.eilutes.forEach(function (r) { if (r.suSuma && r.suma != null && r.skirtumas != null) delta += r.skirtumas; });
    if (!sumu) out.klaidos.push("Nė vienai eilutei nenurodyta, kokia suma perskaičiuojama.");
    if (!b.eilutes.some(function (e) { return e.slenksciui; }) && t.slenkstis != null) out.klaidos.push("Nepažymėta, kurio indekso pokytis lyginamas su Sutartyje nustatyta riba.");
    out.sena = dabartine(S);
    out.perskaiciuojama = r2(suma);
    if (out.sena != null && suma > out.sena + 0.005) out.klaidos.push("Perskaičiuojama suma (" + eur(suma) + " Eur) didesnė už dabartinę Sutarties kainą (" + eur(out.sena) + " Eur).");
    if (out.sena == null) out.truksta.push("Sutarties kaina (1 žingsnis)");
    out.pokytisEur = visos && sumu ? r2(delta) : null;
    out.nauja = out.pokytisEur != null && out.sena != null ? r2(out.sena + out.pokytisEur) : null;
    out.pvm = suPvm(out.nauja);
    var pr = S.sutartis.pradineVerte;
    out.pokytisProc = out.pokytisEur != null && pr ? out.pokytisEur / pr * 100 : null;
    out.tinka = !out.klaidos.length && !out.truksta.length && out.nauja != null && (!out.slenkstis || out.slenkstis.pasiektas !== false) && out.laikotarpis.tinka !== false;
    return out;
  }

  /* ---------- patikros ---------- */
  function punktoTekstas(dok, punktas, galune) { return punktas ? "Sutarties " + (dok ? dok + " " : "") + punktas + " " + (galune || "punkte") : ""; }
  /* „2027 m. kovo 1 d.“ + sakinio taškas = „d..“ (ketvirtas pilotas 2026-12-07, S4): du taškai paeiliui sutraukiami į vieną, daugtaškis lieka */
  function beDviejuTasku(t) { return String(t == null ? "" : t).replace(/([^.])\.\.(?!\.)/g, "$1."); }
  function valykTaskus(dok) {
    (dok && dok.blokai || []).forEach(function (x) { if (x.t !== "citata" && typeof x.tekstas === "string") x.tekstas = beDviejuTasku(x.tekstas); });
    return dok;
  }
  /* neirasyta - vieta dar tuščia (naujai pridėtas pakeitimas): dokumentus stabdo taip pat, bet rodoma „Liko nurodyti“, ne kaip klaida (2026-12-23) */
  var NEIRASYTA = /^(Įrašykite|Pasirinkite|Nurodykite|Aprašykite|Pažymėkite|Neįrašyt|Nepridėtas|Trūksta duomenų)/;
  function P(lygis, tekstas, laukas) {
    var p = { lygis: lygis, tekstas: beDviejuTasku(tekstas), laukas: laukas || "" };
    if (lygis === "klaida" && NEIRASYTA.test(tekstas)) p.neirasyta = true;
    return p;
  }
  /* Kelių indeksų trūkstamos reikšmės ir sumos - vienu skaičiumi, ne ilgu pavadinimų sąrašu (2026-12-23) */
  function trukstaTrumpai(sar) {
    var out = sar.slice();
    [[/^indekso reikšmės \(/, "indeksų reikšmės"], [/^perskaičiuojama suma \(/, "perskaičiuojamos sumos"]].forEach(function (g) {
      var n = out.filter(function (x) { return g[0].test(x); }).length, buvo = false;
      if (n < 2) return;
      out = out.filter(function (x) { if (!g[0].test(x)) return true; if (buvo) return false; buvo = true; return true; })
        .map(function (x) { return g[0].test(x) ? g[1] + " (" + n + ")" : x; });
    });
    return out;
  }
  /* Pirmas neužpildytas kainos perskaičiavimo laukas - į jį veda „Eiti į lauką“ */
  function trukstaLaukas(b, L) {
    if (!b.pradzia) return L("pradzia");
    if (!b.pabaiga) return L("pabaiga");
    for (var i = 0; i < b.eilutes.length; i++) {
      var e = b.eilutes[i];
      if (e.pr == null) return L("e." + i + ".pr");
      if (e.pb == null) return L("e." + i + ".pb");
      if (e.suSuma && e.suma == null) return L("e." + i + ".suma");
    }
    return "";
  }
  function blokoPatikros(b, S, bi) {
    var out = [], s = S.sutartis, L = function (k) { return "b" + bi + "." + k; };
    if (b.tipas === "ind") {
      var r = skaiciuokInd(b, S), t = b.taisykle;
      if (b.punktas) out.push(P("ok", "Kainos peržiūra numatyta " + punktoTekstas(b.dok, b.punktas) + "."));
      else out.push(P("klaida", "Nurodykite Sutarties punktą, kuriame numatyta kainos peržiūra. Jei Sutartyje tokios sąlygos nėra, šiuo pagrindu kainos keisti negalima.", L("punktas")));
      var LT = r.laikotarpis, lk = LT.datos === "kreipimosi" ? "rastoData" : "darbuAktoData", IF = turi(IND, s.forma) ? IND[s.forma] : null;
      /* VPT tipinės sąlygos: trumpiausią laikotarpį ir jo pradžią Pirkėjas įrašo Sutartyje (SS 5.3.3.1) - įrankis jų nespėja */
      if (IF && IF.irasyti && t.minMen == null) out.push(P("tikrinti", "VPT tipinėse sąlygose trumpiausią laikotarpį, po kurio galima kreiptis dėl kainos peržiūros, Pirkėjas įrašo Sutarties specialiųjų sąlygų 5.3.3.1 papunktyje. Įrašykite jį peržiūros taisyklėje (mėnesiais) - kitaip laikotarpis netikrinamas.", L("minMen")));
      if (IF && IF.irasyti && !t.pradzia && !paskutinisInd(S)) out.push(P("tikrinti", "Pasirinkite peržiūros taisyklėje, nuo kurios dienos Sutartis skaičiuoja laikotarpį: nuo pasiūlymų pateikimo termino ar nuo Sutarties įsigaliojimo dienos (VPT tipinėse sąlygose tai nurodoma specialiųjų sąlygų 5.3.3.1 papunktyje). Nuo to priklauso ir pirmojo perskaičiavimo indekso pradžios mėnuo.", L("t.pradzia")));
      if (LT.neparinkta) { /* laikotarpis netikrinamas, kol nepasirinkta pradžia */ }
      else if (LT.datos && LT.truksta.length) out.push(P("tikrinti", "Sutartyje " + LT.reikia + " mėn. laikotarpis skaičiuojamas datomis - įrašykite " + LT.truksta.join(" ir ") + "." + (r.men != null ? " Pagal indeksų mėnesius - " + r.men + " mėn." : ""), L(LT.iki ? "pradzia" : lk)));
      else if (LT.datos && LT.tinka) out.push(P("ok", "Laikotarpis nuo " + dataZ(LT.nuo) + " (" + LT.nuoK + ") iki " + dataZ(LT.iki) + " (" + LT.ikiK + ") - ne trumpesnis kaip " + LT.reikia + " mėn."));
      else if (LT.datos) out.push(P("klaida", "Laikotarpis nuo " + dataZ(LT.nuo) + " (" + LT.nuoK + ") iki " + dataZ(LT.iki) + " (" + LT.ikiK + ") trumpesnis nei " + LT.reikia + " mėn., nustatyti Sutartyje: jie sueina " + dataZ(LT.leidziama) + ".", L(lk)));
      else if (r.laikotarpis.tinka === true && r.laikotarpis.reikia != null) out.push(P("ok", "Laikotarpis - " + r.men + " mėn. (Sutartyje - ne trumpesnis kaip " + r.laikotarpis.reikia + " mėn.)."));
      else if (r.laikotarpis.tinka === true) out.push(P("info", "Laikotarpis - " + r.men + " mėn.; mažiausia trukmė šiam perskaičiavimui Sutartyje nenustatyta arba nenurodyta."));
      else if (r.laikotarpis.tinka === false) out.push(P("klaida", "Laikotarpis - " + r.men + " mėn., o Sutartyje nustatyta ne trumpesnis kaip " + r.laikotarpis.reikia + " mėn.", L("pabaiga")));
      if (r.slenkstis) {
        var zn = t.grieztas ? "daugiau kaip " : "ne mažiau kaip ", sl = r.slenkstis;
        var apv = t.formule === "proc" ? "suapvalintas pokytis k (" + kTekstas(apvalink(Math.abs(sl.pokytis), t.kTikslumas == null ? 1 : t.kTikslumas), t) + ")" : "iki 2 skaitmenų suapvalintas pokytis (" + proc(Math.abs(sl.pokytis)) + " %)";
        if (sl.reikia == null) out.push(P("tikrinti", "Indekso pokytis " + proc(sl.pokytis) + " %. Sutartyje nustatyta riba nenurodyta - įrašykite ją arba patikrinkite, ar Sutartis jos nenustato.", L("slenkstis")));
        else if (sl.ribinis && sl.pasiektas) out.push(P("tikrinti", "Indekso pokytis " + proc(sl.pokytis, 4) + " % (Sutartyje - " + zn + proc(sl.reikia, 2) + " %) - sąlyga įvykdyta: ji tikrinama pagal apskaičiuotą pokytį, nors " + apv + " ribos nesiektų. Jei kita Šalis skaičiuoja kitaip, išsiaiškinkite pagal Sutartį.", L("slenkstis")));
        else if (sl.ribinis) out.push(P("klaida", "Indekso pokytis " + proc(sl.pokytis, 4) + " %, o Sutartyje nustatyta riba - " + zn + proc(sl.reikia, 2) + " %. Sąlyga tikrinama pagal apskaičiuotą pokytį, todėl ji neįvykdyta, nors " + apv + " ribą pasiektų. Jei Sutartyje nustatyta kitaip, pakeiskite peržiūros taisyklę.", L("slenkstis")));
        else if (sl.pasiektas) out.push(P("ok", "Indekso pokytis " + proc(sl.pokytis) + " % (Sutartyje - " + zn + proc(sl.reikia, 2) + " %)."));
        else out.push(P("klaida", "Indekso pokytis " + proc(sl.pokytis) + " %, o Sutartyje nustatyta riba - " + zn + proc(sl.reikia, 2) + " %. Kainos peržiūros sąlyga neįvykdyta.", L("slenkstis")));
      }
      var ank = paskutinisInd(S);
      if (!ank && S.ankstesni.some(function (a) { return a.saltinis === "cvpis" && !a.indMenuo; })) out.push(P("tikrinti", "Jei kuris nors ankstesnis pakeitimas buvo kainos perskaičiavimas pagal indeksą, 1 žingsnyje įrašykite jo indekso mėnesį - nuo jo prasideda šis laikotarpis ir tikrinama, ar laikotarpiai nepersidengia.", "a0"));
      if (ank && b.pradzia && b.pradzia < ank) out.push(P("klaida", "Laikotarpis persidengia su ankstesniu perskaičiavimu: jame naudota " + laikZ(b, ank) + " reikšmė, o šis laikotarpis prasideda " + laikZ(b, b.pradzia) + (/\.$/.test(laikZ(b, b.pradzia)) ? "" : "."), L("pradzia")));
      else if (ank && b.pradzia && b.pradzia !== ank) out.push(P("tikrinti", "Ankstesniame perskaičiavime naudota " + laikZ(b, ank) + " indekso reikšmė - įprastai nuo " + (metinisB(b) ? "tų metų" : "to mėnesio") + " prasideda kitas laikotarpis.", L("pradzia")));
      r.klaidos.forEach(function (k) { out.push(P("klaida", k)); });
      if (r.truksta.length) out.push(P("klaida", "Trūksta duomenų: " + trukstaTrumpai(r.truksta).join("; ") + ".", trukstaLaukas(b, L)));
      var ranka = b.eilutes.filter(function (e) { return (e.pr != null && e.prS !== "osp") || (e.pb != null && e.pbS !== "osp"); }).length;
      b.eilutes.forEach(function (e, j) { if (eurostatInd(e.indeksas) && !e.serija) out.push(P("klaida", "Pasirinkite ES suderinto vartotojų kainų indekso seriją pagal Sutartį - šalių grupę (Europos Sąjunga, euro zona ar Lietuva) ir bazę (2015 ar 2025 m. = 100).", L("e." + j + ".serija"))); });
      b.eilutes.forEach(function (e, j) {
        var ap = metInd(e.indeksas) ? global.GP_OSP_INDEKSAI.EUROSTAT[e.indeksas] : null, rk = ap && e.serija ? ap.rinkiniai[e.serija.split("|")[1]] : null;
        if (rk && rk.iki && b.pabaiga > rk.iki) out.push(P("tikrinti", "Metinį vidurkį 2015 m. = 100 baze Eurostat skelbė tik iki " + rk.iki.slice(0, 4) + " m. Vėlesniems metams pasirinkite 2025 m. = 100 bazę - ir pradžios, ir pabaigos reikšmė turi būti tos pačios bazės. Jei Sutartyje nurodyta 2015 m. bazės reikšmė ar lentelė, dėl bazės susitarkite su kita Šalimi.", L("e." + j + ".serija")));
      });
      var sal = []; b.eilutes.forEach(function (e) { if (e.indeksas && sal.indexOf(saltinioIs(e)) < 0) sal.push(saltinioIs(e)); });
      if (ranka) out.push(P("tikrinti", "Dalis indeksų reikšmių įrašyta ranka - sutikrinkite jas su šaltiniu."));
      else if (r.eilutes.length && !r.truksta.length) out.push(P("ok", "Indeksų reikšmės gautos iš " + (sal.length ? sal.join(" ir ") : "Lietuvos duomenų portalo") + (b.gauta ? " (" + b.gauta + ")" : "") + "."));
      /* ES suderintas indeksas - ne LITGRID AB ar VPT formos indeksas: formos taisyklė (riba, laikotarpis, k tikslumas) parašyta vartotojų kainų indeksui (2026-12-01, savininko patikra) */
      if (b.eilutes.some(function (e) { return eurostatInd(e.indeksas); }) && turi(IND, S.sutartis.forma) && IND[S.sutartis.forma].eilutes.some(function (x) { return x[0] === "vki"; }))
        out.push(P("tikrinti", "Sutarties formos kainos peržiūros taisyklė parašyta Valstybės duomenų agentūros vartotojų kainų indeksui. Jei Sutartis remiasi ES suderintu vartotojų kainų indeksu, ribą, laikotarpį ir k tikslumą patikrinkite pagal savo Sutartį (peržiūros taisyklė).", L("slenkstis")));
      /* Eurostat patikslina paskelbtas reikšmes (2026-11-30: LITGRID AB susitarime 136,95, Eurostat vėliau - 136,94) */
      if (b.eilutes.some(function (e) { return eurostatInd(e.indeksas) && (e.prS === "osp" || e.pbS === "osp"); })) out.push(P("info", "Eurostat kartais patikslina anksčiau paskelbtas reikšmes (dažniausiai 0,01). Jei kita Šalis rėmėsi kreipimosi dieną paskelbta reikšme, ji gali skirtis - susitarime naudokite tą, kuri buvo paskelbta Sutartyje nurodytą dieną, o gavimo data įrašoma skaičiavime."));
      if (b.tiekejoKaina != null && r.nauja != null) {
        if (Math.abs(b.tiekejoKaina - r.nauja) < 0.005) out.push(P("ok", "Apskaičiuota kaina sutampa su kitos Šalies skaičiavimu."));
        else out.push(P("tikrinti", "Apskaičiuota kaina (" + eur(r.nauja) + " Eur) skiriasi nuo kitos Šalies skaičiavimo (" + eur(b.tiekejoKaina) + " Eur) " + eur(Math.abs(r2(b.tiekejoKaina - r.nauja))) + " Eur - išsiaiškinkite prieš pasirašant.", L("tiekejoKaina")));
      }
      zinPatikros(b, r, out, L);
      if (!b.rastoData) out.push(P("tikrinti", "Neįrašyta kreipimosi dėl kainos perskaičiavimo data - susitarime ji liks tuščia.", L("rastoData")));
      if (b.garantija === "") out.push(P("tikrinti", "Nepasirinkta, ar perskaičiuojamos Sutarties įvykdymo užtikrinimo ir draudimo sumos.", L("garantija")));
      /* SS 5.3.1.2.5 (VPT tipinėse sąlygose - 5.3.3.5): susitarime privaloma nurodyti ir perskaičiuotus įkainius (2026-12-01); fiksuotos kainos Sutartyje
         įkainių nėra - tai pažymi žmogus (priedas pats nežymimas) */
      var pvF = pvForma(s);
      if (pvF) {
        if (b.kainaFiksuota) out.push(P("info", "Pažymėta, kad Sutartyje įkainių nėra (fiksuota kaina) - susitarime nurodoma perskaičiuota kaina ir Pradinė Sutarties vertė."));
        else if (!(b.ikainiuPriedas || (b.zinPriedas && r.zin && r.zin.ikainiai))) out.push(P("tikrinti", "Sutarties specialiųjų sąlygų " + pvF.punktas + " papunktis reikalauja susitarime nurodyti ir perskaičiuotus įkainius. Pridėkite perskaičiuotų įkainių lentelę (įkelkite kitos Šalies įkainių lentelę arba pažymėkite, kad pridedami perskaičiuoti įkainiai) arba, jei Sutartyje įkainių nėra (fiksuota kaina), pažymėkite tai.", L("ikainiuPriedas")));
      }
    } else if (b.tipas === "sub") {
      var z = forma(s).sub;
      if (!b.pav) out.push(P("klaida", "Įrašykite " + link(z, "k") + " pavadinimą.", L("pav")));
      if (b.veiksmas === "keiciamas" && !b.senas) out.push(P("klaida", "Įrašykite keičiamo " + link(z, "k") + " pavadinimą.", L("senas")));
      if (!b.rastoData) out.push(P("klaida", "Įrašykite " + link(salisT(s), "k") + " rašto datą.", L("rastoData")));
      if (b.punktas) out.push(P("ok", link(z, "kd").charAt(0).toUpperCase() + link(z, "kd").slice(1) + " pasitelkimo tvarka nustatyta " + punktoTekstas(b.dok, b.punktas) + "."));
      else out.push(P("tikrinti", "Nenurodytas Sutarties punktas, kuriame nustatyta " + link(z, "kd") + " pasitelkimo tvarka.", L("punktas")));
      if (b.ivertinta) out.push(P("ok", "Pažymėta, kad " + link(z, "k") + " dokumentai įvertinti ir atitinka pirkimo dokumentų ir Sutarties reikalavimus."));
      else out.push(P("klaida", "Susitarime rašoma, kad " + link(z, "k") + " dokumentai įvertinti. Pažymėkite tai, kai įvertinimas atliktas.", L("ivertinta")));
      if (b.pajegumai === "") out.push(P("tikrinti", "Nepažymėta, ar tiekėjas rėmėsi " + (b.veiksmas === "keiciamas" ? "keičiamo " : "") + link(z, "k") + " pajėgumais kvalifikacijai pagrįsti.", L("pajegumai")));
      else if (b.pajegumai === "taip") out.push(P("tikrinti", "Tiekėjas remiasi šio " + link(z, "k") + " pajėgumais: jis turi atitikti pirkimo dokumentuose nustatytus kvalifikacijos reikalavimus, kuriems pagrįsti pasitelkiamas."));
      out.push(P("info", "Perkantysis subjektas gali patikrinti, ar nėra " + link(z, "k") + " pašalinimo pagrindų (" + cit("subtiekejo_pasalinimo_patikra") + "). Nacionalinio saugumo ir sankcijų patikrą, jei jos reikalauja Sutartis ar vidaus tvarka, atlieka atsakingas padalinys."));
    } else if (b.tipas === "salis") {
      salisPatikros(b, S, out, L);
    } else if (b.tipas === "nutr") {
      nutrPatikros(b, S, out, L);
    } else if (b.tipas === "asm") {
      if (!b.kieno) out.push(P("klaida", "Pasirinkite, kurios Šalies atsakingi asmenys keičiami.", L("kieno")));
      if (!b.punktas) out.push(P("klaida", "Nurodykite keičiamą Sutarties punktą.", L("punktas")));
      if (!b.redakcija) out.push(P("klaida", "Įrašykite naują punkto redakciją.", L("redakcija")));
      out.push(P("info", "Patikrinkite, ar Sutartis neleidžia atsakingų asmenų pakeisti rašytiniu pranešimu kitai Šaliai - tada susitarimo nereikia."));
    } else {
      naujuPatikros(b, S, bi, out, L);
    }
    return out;
  }
  /* Tiekėjo pakeitimas (PĮ 97 str. 1 d. 4 p.): a - pagal Sutarties sąlygą, b - perėmimas dėl reorganizavimo, atskyrimo, restruktūrizavimo ar bankroto,
     c - perkantysis subjektas prisiima tiekėjo įsipareigojimus subtiekėjams (tik kai pirkimo dokumentuose buvo tiesioginio atsiskaitymo galimybė). */
  /* Juridinių asmenų registras (2026-12-01, naudotojo leidimas): tiekėjo pakeitimo šalių teisinis statusas iš Registrų centro atvirųjų duomenų
     (shared/viesos-sutartys.js juridinis). jarKodai - kurių šalių kodus tikrinti; jarPastabos - statusas palyginamas su pasirinkta perėmimo
     priežastimi ir pasirašymu. Tik pastabos žmogui (ne klaidos): atvirieji duomenys vėluoja, dabartinę būklę žmogus patikrina pats.
     rez: { kodas: atsakymas } (tik patikrinti kodai). Grupės - kaip serveryje: veikia, bankrotas, likvidavimas, reorganizavimas, isregistruotas, kita. */
  var JAR_PRIEZASTIS = { jungimas: ["reorganizavimas", "isregistruotas"], skaidymas: ["reorganizavimas", "isregistruotas"], reorganizavimas: ["reorganizavimas", "isregistruotas"],
    atskyrimas: ["reorganizavimas"], restrukturizavimas: [4], bankrotas: [5, 6, 13, 26, "isregistruotas"] };
  function jarKodas(x) { var k = String(x == null ? "" : x).replace(/\s+/g, ""); return /^\d{7,9}$/.test(k) ? k : null; }
  function jarKodai(b, S) {
    var s = S.sutartis, pg = blokoPagrindas(b), out = [], kodai = {};
    function prid(kas, kodas, pav, vardas) { var k = jarKodas(kodas); if (k && !kodai[k]) { kodai[k] = 1; out.push({ kas: kas, kodas: k, pav: pav || "", vardas: vardas }); } }
    if (!pg) return out;
    prid("pradinis", s.tiekejoKodas, s.tiekejoPav, salisT(s));
    if (pg === "keitimas_salies_subtiekejai") prid("sub", b.subKodas, b.subPav, subVardas(s));
    else prid("naujas", b.kodas, b.pav, naujas(s));
    return out;
  }
  function jarAtitinka(budas, r) {
    var lauk = JAR_PRIEZASTIS[budas];
    if (!lauk || !r || !r.rastas) return null;
    return lauk.indexOf(r.statusas.grupe) >= 0 || (r.statusas.kodas !== null && lauk.indexOf(r.statusas.kodas) >= 0);
  }
  function jarPastabos(b, S, rez) {
    var pg = blokoPagrindas(b), Pk = salisP(S.sutartis), NT = naujas(S.sutartis);
    return jarKodai(b, S).map(function (x) {
      var r = rez && rez[x.kodas], p = [];
      if (!r) return { kas: x.kas, kodas: x.kodas, pav: x.pav, vardas: x.vardas, r: null, pastabos: p };
      var di = r.duomenysIki ? " (atvirųjų duomenų būklė " + r.duomenysIki + ")" : "", g = r.rastas ? r.statusas.grupe : null;
      if (!r.rastas) p.push({ lygis: "tikrinti", tekstas: "Registro atviruose duomenyse" + di + " šio kodo nėra: patikrinkite kodą. Užsienio ir vėliau įregistruotų įmonių ten nebus." });
      else if (x.kas === "pradinis") {
        if (pg === "keitimas_salies_perimimas" && b.budas && b.budas !== "kita") {
          var at = jarAtitinka(b.budas, r);
          if (at) p.push({ lygis: "ok", tekstas: "Registro statusas atitinka pasirinktą priežastį (" + BUDAI[b.budas][0] + ")." });
          else if (g === "veikia") p.push({ lygis: "tikrinti", tekstas: "Registre " + BUDAI[b.budas][1] + " statuso nėra" + di + ". Patikrinkite dabartinę būklę Registrų centro paieškoje ir perėmimą grindžiantį dokumentą." });
          else p.push({ lygis: "tikrinti", tekstas: "Registre nurodytas kitas statusas nei pasirinkta priežastis (" + BUDAI[b.budas][0] + ") - patikrinkite, kuri teisinga." });
        } else if (g !== "veikia") p.push({ lygis: "info", tekstas: "Pradinio tiekėjo statusas registre - ne „veikia“: įvertinkite, ar tai turi įtakos pasirinktam pagrindui." });
        if (pg && pg !== "keitimas_salies_subtiekejai") {
          if (g === "isregistruotas" && b.pasiraso === "trys") p.push({ lygis: "tikrinti", tekstas: "Pradinis tiekėjas registre išregistruotas - trišalio susitarimo jis pasirašyti negali. Pasirinkite, kad pasirašo " + Pk + " ir " + NT + "." });
          if (g !== "isregistruotas" && b.pasiraso === "naujas") p.push({ lygis: "tikrinti", tekstas: "Pasirinkta, kad pradinis tiekėjas išregistruotas, bet registre" + di + " jis neišregistruotas. Patikrinkite dabartinę būklę." });
        }
      } else {
        var kas = x.kas === "sub" ? "Subtiekėjas" : "Naujasis tiekėjas";
        if (g === "veikia") p.push({ lygis: "ok", tekstas: kas + " registre veikia." });
        else if (g === "isregistruotas") p.push({ lygis: "tikrinti", tekstas: kas + " registre išregistruotas - patikrinkite kodą ir ar tikrai šis juridinis asmuo nurodytas." });
        else if (g === "bankrotas" || g === "likvidavimas") p.push({ lygis: "tikrinti", tekstas: kas + " registre turi bankroto, restruktūrizavimo ar likvidavimo statusą - įvertinkite, ar jis gali vykdyti Sutartį." });
        else p.push({ lygis: "info", tekstas: kas + " registre turi teisinį statusą (pvz., dalyvauja reorganizavime) - tai gali būti įprasta perimant teises reorganizavimo būdu." });
      }
      return { kas: x.kas, kodas: x.kodas, pav: x.pav, vardas: x.vardas, r: r, pastabos: p };
    });
  }
  function salisPatikros(b, S, out, L) {
    var s = S.sutartis, pg = blokoPagrindas(b), Tk = salisT(s), Pk = salisP(s), NT = naujas(s), bl = S.rengiamas.blokai;
    if (!pg) out.push(P("klaida", "Pasirinkite pakeitimo pagrindą - dėl ko keičiama Sutarties šalis.", L("pagrindas")));
    if (bl.filter(function (x) { return x.tipas === "salis"; }).length > 1) out.push(P("klaida", "Viename susitarime gali būti tik vienas tiekėjo pakeitimas.", L("pagrindas")));
    if (pg === "keitimas_salies_subtiekejai") {
      var z = forma(s).sub;
      if (!b.subPav) out.push(P("klaida", "Įrašykite " + link(z, "k") + ", kurio atžvilgiu prisiimami įsipareigojimai, pavadinimą.", L("subPav")));
      if (!b.subKodas) out.push(P("tikrinti", "Neįrašytas " + link(z, "k") + " juridinio asmens kodas - susitarime liks tuščia vieta.", L("subKodas")));
      if (!b.isipareigojimai) out.push(P("klaida", "Aprašykite, kokius " + link(Tk, "k") + " įsipareigojimus " + link(z, "k") + " atžvilgiu prisiima " + Pk + ".", L("isipareigojimai")));
      if (b.tiesioginis) out.push(P("ok", "Pažymėta, kad pirkimo dokumentuose buvo nustatyta tiesioginio atsiskaitymo su subtiekėjais galimybė (" + cit("tiesioginis_atsiskaitymas_subtiekejams") + ")."));
      else out.push(P("klaida", "Toks pakeitimas galimas, tik jeigu pirkimo dokumentuose buvo nustatyta tiesioginio atsiskaitymo su subtiekėjais galimybė (" + cit("keitimas_salies_subtiekejai") + ", " + cit("tiesioginis_atsiskaitymas_subtiekejams") + "). Pažymėkite, kai tai patikrinsite.", L("tiesioginis")));
      out.push(P("tikrinti", "Susitarime nurodykite, kaip " + link(z, "n") + " sumokėtos sumos įskaitomos atsiskaitant su " + link(Tk, "i") + " - šios nuostatos įrankis nerašo.", L("isipareigojimai")));
      if (!b.rastoData) out.push(P("tikrinti", "Neįrašyta kreipimosi data - susitarime ji liks tuščia.", L("rastoData")));
      return;
    }
    if (pg) {
      if (!b.pav) out.push(P("klaida", "Įrašykite naujojo tiekėjo pavadinimą.", L("pav")));
      if (!b.kodas) out.push(P("klaida", "Įrašykite naujojo tiekėjo juridinio asmens kodą.", L("kodas")));
      else if (s.tiekejoKodas && norm(b.kodas).replace(/\s+/g, "") === norm(s.tiekejoKodas).replace(/\s+/g, "")) out.push(P("klaida", "Naujojo tiekėjo juridinio asmens kodas sutampa su dabartinio tiekėjo kodu - tai tas pats juridinis asmuo (pvz., pasikeitęs pavadinimas), o ne tiekėjo pakeitimas.", L("kodas")));
      if (!b.adresas) out.push(P("tikrinti", "Neįrašytas naujojo tiekėjo buveinės adresas - susitarime liks tuščia vieta.", L("adresas")));
      if (!b.apimtis) out.push(P("klaida", "Pasirinkite, ar " + NT + " perima visas " + link(Tk, "k") + " teises ir pareigas pagal Sutartį, ar jų dalį.", L("apimtis")));
      else if (b.apimtis === "dalis" && !b.dalisAprasas) out.push(P("klaida", "Aprašykite, kokias teises ir pareigas pagal Sutartį perima " + NT + ".", L("dalisAprasas")));
      if (!b.pasiraso) out.push(P("klaida", "Pasirinkite, kas pasirašo susitarimą.", L("pasiraso")));
      else if (b.apimtis === "dalis" && b.pasiraso === "naujas") out.push(P("klaida", "Kai perimama tik dalis teisių ir pareigų, dėl likusios Sutarties dalies Sutarties šalimi lieka " + Tk + " - susitarimą turi pasirašyti ir jis (trišalis susitarimas).", L("pasiraso")));
      if (!b.uztikrinimas) out.push(P("klaida", "Pasirinkite, kaip bus užtikrintas Sutarties įvykdymas po tiekėjo pakeitimo.", L("uztikrinimas")));
      else if (b.uztikrinimas === "galioja") out.push(P("tikrinti", "Turėkite užtikrinimą išdavusio banko ar draudimo bendrovės patvirtinimą, kad užtikrinimas galioja " + naujas(s, "k") + " įsipareigojimams; jo nesant pasirinkite, kad " + NT + " pateikia naują užtikrinimą.", L("uztikrinimas")));
      if (!b.rastoData) out.push(P("tikrinti", "Neįrašyta kreipimosi dėl tiekėjo pakeitimo data - susitarime ji liks tuščia.", L("rastoData")));
    }
    if (pg === "keitimas_salies_perimimas") {
      if (!b.budas) out.push(P("klaida", "Pasirinkite, dėl ko " + NT + " perima teises ir pareigas.", L("budas")));
      else if (b.budas === "kita") out.push(P("klaida", "Šiuo pagrindu tiekėją galima pakeisti tik dėl pradinio tiekėjo reorganizavimo (įskaitant jungimą ir skaidymą), atskyrimo, restruktūrizavimo ar bankroto procedūros (" + cit("keitimas_salies_perimimas") + "). Dėl kitų priežasčių tiekėjo pakeitimas laikomas esminiu (" + cit("keitimas_tiekejo_pakeitimas") + ") - reikia naujos pirkimo procedūros (" + cit("keitimas_naujas_pirkimas") + ").", L("budas")));
      if (!b.dokumentas) out.push(P("tikrinti", "Nurodykite dokumentą, kuriuo grindžiamas teisių ir pareigų perėmimas (pvz., reorganizavimo ar atskyrimo sąlygos, teismo nutartis).", L("dokumentas")));
      if (!b.perimaNuo) out.push(P("tikrinti", "Neįrašyta, nuo kada " + NT + " perima teises ir pareigas - susitarime bus „nuo Susitarimo įsigaliojimo dienos“.", L("perimaNuo")));
      if (b.kvalifikacija) out.push(P("ok", "Pažymėta, kad " + NT + " atitinka anksčiau pirkimo dokumentuose nustatytus " + kvalifReik() + "."));
      else out.push(P("klaida", "Įstatymas reikalauja, kad naujasis tiekėjas atitiktų anksčiau pirkimo dokumentuose nustatytus " + kvalifReik() + " (" + cit("keitimas_salies_perimimas") + "). Pažymėkite, kai jo dokumentai įvertinti.", L("kvalifikacija")));
      if (b.nekeicia) out.push(P("ok", "Pažymėta, kad tiekėjo pakeitimas nelemia kitų esminių Sutarties pakeitimų."));
      else out.push(P("klaida", "Pažymėkite, kad tiekėjo pakeitimas nelemia kitų esminių Sutarties pakeitimų: jei lemia, šiuo pagrindu keisti negalima (" + cit("keitimas_salies_perimimas") + ").", L("nekeicia")));
      if (bl.some(function (x) { return x.tipas !== "salis" && x.tipas !== "asm"; })) out.push(P("tikrinti", "Šiame susitarime yra ir kitų pakeitimų - patikrinkite, ar jie nėra tiekėjo pakeitimo pasekmė: tiekėjo pakeitimas negali lemti kitų esminių Sutarties pakeitimų.", L("nekeicia")));
      if ((b.budas === "jungimas" || b.budas === "skaidymas") && b.pasiraso === "trys") out.push(P("tikrinti", "Jei pradinis tiekėjas po jungimo ar skaidymo jau išregistruotas, jis susitarimo pasirašyti negali - tada pasirinkite, kad pasirašo tik " + Pk + " ir " + NT + ".", L("pasiraso")));
    } else if (pg === "keitimas_salies_salyga") {
      if (b.punktas) out.push(P("ok", "Tiekėjo pakeitimo sąlyga numatyta " + punktoTekstas(b.dok, b.punktas) + "."));
      else out.push(P("klaida", "Nurodykite Sutarties punktą, kuriame iš anksto numatyta tiekėjo pakeitimo sąlyga. Jei tokios sąlygos nėra, šiuo pagrindu keisti negalima.", L("punktas")));
      if (!b.galimybe) out.push(P("tikrinti", "Aprašykite, ką numato sąlyga: kokiomis aplinkybėmis ir kam gali būti perduotos teisės ir pareigos. Keitimo sąlyga turi nustatyti pakeitimų apimtį, pobūdį ir aplinkybes (" + bylos("e3K-3-349-469/2023") + ").", L("galimybe")));
      if (!b.kvalifikacija) out.push(P("tikrinti", "Pažymėkite, kai įsitikinsite, kad " + NT + " atitinka Sutarties sąlygoje nustatytus reikalavimus.", L("kvalifikacija")));
    }
    if (pg) out.push(P("info", "Pirkimo dokumentuose nustatytų pašalinimo pagrindų, nacionalinio saugumo ir sankcijų patikrą, jei jos reikalauja pirkimo dokumentai, Sutartis ar vidaus tvarka, atlieka atsakingas padalinys."));
    out.push(P("info", "Kai tiekėją pakeičia naujas tiekėjas dėl kitų priežasčių, negu nurodytos įstatyme, pakeitimas laikomas esminiu (" + cit("keitimas_tiekejo_pakeitimas") + ") - tada reikia naujos pirkimo procedūros (" + cit("keitimas_naujas_pirkimas") + ")."));
  }
  /* Esminio pakeitimo klausimai (PĮ 97 str. 4 d.) - kai pagrindas „pakeitimas nėra esminis“. */
  function esmPatikros(b, out, L) {
    var neats = ESM.filter(function (q) { return !b.esm[q[0]]; }), taip = ESM.filter(function (q) { return b.esm[q[0]] === "taip"; });
    if (taip.length) out.push(P("klaida", "Pagal atsakymus pakeitimas esminis (" + cit("keitimas_esminis") + "), todėl šiuo pagrindu jo atlikti negalima: reikia kito įstatyme nurodyto pagrindo arba naujos pirkimo procedūros (" + cit("keitimas_naujas_pirkimas") + ").", L("esm." + taip[0][0])));
    else if (neats.length) out.push(P("klaida", "Atsakykite į esminio pakeitimo klausimus (" + cit("keitimas_esminis") + ") - neatsakyta: " + neats.length + ".", L("esm." + neats[0][0])));
    else out.push(P("ok", "Į visus esminio pakeitimo klausimus atsakyta „Ne“ - pakeitimas laikomas neesminiu (" + cit("keitimas_esminis") + ")."));
  }
  /* Esminis pažeidimas: Sutartyje įvardytas esminiu arba atitinka CK 6.217 str. 2 d. kriterijus (žmogaus atsakymai). */
  function esminioPatikros(b, s, out, L) {
    var k4 = KR.slice(0, 4), taip = k4.filter(function (q) { return b.kr[q[0]] === "taip"; }), neats = k4.filter(function (q) { return !b.kr[q[0]]; });
    if (b.esmPunktas) out.push(P("ok", "Pažeidimas įvardytas esminiu Sutarties " + b.esmPunktas.replace(/\s*punkt\S*$/, "") + " punkte."));
    else if (taip.length) out.push(P("ok", "Pagal atsakymus pažeidimas atitinka esminio pažeidimo požymius (" + cit("ck_esminio_kriterijai") + "): " + taip.map(function (q) { return krKlausimas(q, s).replace(/^Ar /, "").replace(/\?$/, ""); }).join("; ") + "."));
    else if (!neats.length) out.push(P("klaida", "Pagal atsakymus pažeidimas neatitinka esminio pažeidimo požymių (" + cit("ck_esminio_kriterijai") + "). Tokiu atveju Sutartį galima nutraukti, kai ji neįvykdoma per raštu nustatytą papildomą terminą (" + cit("ck_papildomo_termino_nustatymas") + "), arba Sutartyje numatytu atveju - pakeiskite pagrindą.", L("pagrindas")));
    else out.push(P("klaida", "Nurodykite Sutarties punktą, kuriame šis pažeidimas įvardytas esminiu, arba atsakykite į esminio pažeidimo klausimus (" + cit("ck_esminio_kriterijai") + ") - neatsakyta: " + neats.length + ".", L("esmPunktas")));
    if (b.kr.nuostoliai === "taip") out.push(P("tikrinti", "Nutraukimas sukeltų kitai Šaliai labai didelių nuostolių - teismas tai vertina kartu su kitais esminio pažeidimo kriterijais (" + cit("ck_esminio_kriterijai") + "); formalus pažeidimas be neigiamų pasekmių nėra esminis (" + bylos("e3K-3-180-469/2023") + ").", L("kr.nuostoliai")));
  }
  /* Vienašalis nutraukimas: pretenzija (papildomas terminas) arba pranešimas apie nutraukimą (PĮ 98-99 str. / VPĮ 90-91 str., CK 6.209, 6.217, 6.218 str.) */
  function nutrPatikros(b, S, out, L) {
    var s = S.sutartis, r = S.rengiamas, pg = blokoPagrindas(b), f = nutrF(s), Tk = salisT(s), d0 = r.data || siandienISO(), ist = pg === "nutraukimas_istatymas";
    if (S.nutraukimas && S.nutraukimas.busena === "nutraukta") out.push(P("klaida", "Sutartis jau pažymėta nutraukta" + (S.nutraukimas.data ? " nuo " + dataZ(S.nutraukimas.data) : "") + "."));
    if (!b.etapas) out.push(P("klaida", "Pasirinkite, ką rengiate: pretenziją su papildomu terminu pažeidimui ištaisyti ar pranešimą apie Sutarties nutraukimą.", L("etapas")));
    if (!pg) { out.push(P("klaida", "Pasirinkite nutraukimo pagrindą.", L("pagrindas"))); return; }
    if (ist && !b.istPunktas) out.push(P("klaida", "Pasirinkite, kuris įstatyme nurodytas pagrindas taikomas (" + cit("nutraukimas_istatymas") + ").", L("istPunktas")));
    else if (ist) out.push(P("ok", cit(IST_P[b.istPunktas][0]) + ": " + apie(IST_P[b.istPunktas][0]) + "."));
    if (ist && b.etapas === "pretenzija") out.push(P("klaida", "Įstatyme nurodytu pagrindu pretenzija su papildomu terminu nereikalinga - rinkitės pranešimą apie Sutarties nutraukimą.", L("etapas")));
    if (!b.pazeidimas) out.push(P("klaida", ist ? "Aprašykite aplinkybes, kurios sudaro nutraukimo pagrindą (faktai, datos, dokumentai)."
      : "Aprašykite, kokią Sutarties prievolę " + Tk + " pažeidė ir kaip (faktai, datos). Nutraukimo pagrindas turi būti realus ir įrodomas (" + bylos("e3K-3-180-469/2023") + ").", L("pazeidimas")));
    if (!b.punktas) out.push(P(pg === "ck_sutartyje_numatyti" ? "klaida" : "tikrinti", pg === "ck_sutartyje_numatyti" ? "Nurodykite Sutarties punktą, kuriame numatytas šis nutraukimo atvejis (" + cit("ck_sutartyje_numatyti") + ")."
      : "Nenurodytas Sutarties punktas, kuriuo remiantis nutraukiama: dauguma sutarčių nustato nutraukimo tvarką ir įspėjimo terminą.", L("punktas")));
    else if (b.punktasS === "forma") out.push(P("tikrinti", "Nutraukimo punktas ir įspėjimo terminas pasiūlyti pagal formą „" + forma(s).pav + "“ - patikrinkite pagal savo Sutartį.", L("punktas")));
    if (pg === "ck_esminis_pazeidimas") esminioPatikros(b, s, out, L);
    else if (!ist && !b.esminis) out.push(P("tikrinti", "Atsakykite, ar Sutartis nutraukiama dėl esminio pažeidimo - nuo to priklauso, ar informacija apie " + link(Tk, "g") + " bus skelbiama CVP IS (" + cit("nutraukimas_skelbimas") + ").", L("esminis")));
    if (b.etapas === "pretenzija") {
      var td = b.terminasIki ? dienuTarp(d0, b.terminasIki) : null;
      if (!b.terminasIki) out.push(P("klaida", "Įrašykite datą, iki kada " + Tk + " turi ištaisyti pažeidimą (papildomas terminas).", L("terminasIki")));
      else if (td <= 0) out.push(P("klaida", "Papildomas terminas turi baigtis po pretenzijos datos.", L("terminasIki")));
      else if (td < 5) out.push(P("tikrinti", "Papildomas terminas - " + td + " d. Jis turi būti protingas (" + cit("ck_papildomo_termino_nustatymas") + "): atsižvelkite į tai, kiek laiko objektyviai reikia pažeidimui ištaisyti.", L("terminasIki")));
      else out.push(P("ok", "Papildomas terminas pažeidimui ištaisyti - iki " + dataZ(b.terminasIki) + " (" + td + " d.)."));
      if (f && f.atsak) out.push(P("info", "Pagal formą „" + forma(s).pav + "“ (bendrųjų sąlygų " + f.atsak[0] + " punktas) pretenziją gavusi Šalis atsako ne vėliau kaip per " + f.atsak[1] + " darbo dienas; jos pasiūlytas kitas terminas galioja tik jį patvirtinus."));
      return;
    }
    if (b.etapas !== "pranesimas") return;
    var reikia = pg === "ck_papildomas_terminas" || (pg === "ck_esminis_pazeidimas" && !!(f && f.pretReikia));
    if (reikia && b.pretenzija !== "taip") out.push(P("klaida", pg === "ck_papildomas_terminas"
      ? "Šiuo pagrindu Sutartį galima nutraukti tik tada, kai " + Tk + " jos neįvykdo per raštu nustatytą papildomą terminą (" + cit("ck_papildomas_terminas") + ", " + cit("ck_papildomo_termino_nustatymas") + "). Pirmiausia parenkite pretenziją arba pažymėkite, kad ji jau pateikta."
      : "Pagal formos „" + forma(s).pav + "“ bendrųjų sąlygų " + f.esm[0] + " punktą dėl esminio pažeidimo Sutartis nutraukiama tik tada, kai " + Tk + ", gavęs pretenziją, per joje nurodytą terminą pažeidimo neištaiso. Jei jūsų Sutartyje taip pat - pirmiausia parenkite pretenziją arba pažymėkite, kad ji jau pateikta.", L("pretenzija")));
    else if (pg === "ck_esminis_pazeidimas" && b.pretenzija === "ne") out.push(P("tikrinti", "Pretenzija nepateikta. Kai pažeidimas esminis ir jo ištaisyti neįmanoma, Sutartį galima nutraukti nenustačius papildomo termino; jei pažeidimą galima ištaisyti, saugiau pirmiausia pateikti pretenziją su papildomu terminu (" + bylos("e3K-3-7-378/2026") + ").", L("pretenzija")));
    else if (!ist && !b.pretenzija) out.push(P("tikrinti", "Pažymėkite, ar dėl šio pažeidimo " + link(Tk, "n") + " buvo pateikta pretenzija su papildomu terminu.", L("pretenzija")));
    if (b.pretenzija === "taip") {
      if (!b.pretenzijosData) out.push(P("klaida", "Įrašykite pretenzijos datą - ji minima pranešime.", L("pretenzijosData")));
      if (!b.terminasIki) out.push(P("klaida", "Įrašykite, iki kada pretenzijoje buvo nustatyta ištaisyti pažeidimą.", L("terminasIki")));
      else if (b.terminasIki >= d0) out.push(P("klaida", "Pretenzijoje nustatytas terminas baigiasi " + dataZ(b.terminasIki) + " - pranešimą apie nutraukimą siųskite jam pasibaigus.", L("terminasIki")));
      if (!b.pasalinta) out.push(P("klaida", "Pažymėkite, ar per pretenzijoje nustatytą terminą pažeidimas ištaisytas.", L("pasalinta")));
      else if (b.pasalinta === "taip") out.push(P("klaida", "Pažeidimas ištaisytas per nustatytą terminą - šiuo pagrindu Sutarties nutraukti negalima" + (f && f.pasalinus ? " (formos „" + forma(s).pav + "“ bendrųjų sąlygų " + f.pasalinus + " punktas)" : "") + ".", L("pasalinta")));
      else if (b.pasalinta === "dalis") out.push(P("tikrinti", "Pažeidimas ištaisytas iš dalies - įvertinkite, ar likęs pažeidimas pakankamas nutraukti Sutartį (formalus pažeidimas be neigiamų pasekmių nėra esminis, " + bylos("e3K-3-180-469/2023") + ").", L("pasalinta")));
      else out.push(P("ok", "Per pretenzijoje nustatytą terminą pažeidimas neištaisytas."));
    }
    var po = b.suzinota ? dienuTarp(b.suzinota, d0) : null;
    if (b.pasiule === "taip") out.push(P("tikrinti", "Kai iš esmės Sutartį pažeidusi Šalis iki nutraukimo pasiūlė ją įvykdyti, nukentėjusi Šalis praranda teisę vienašališkai nutraukti Sutartį, jei per protingą terminą apie nutraukimą nepraneša (" + cit("ck_nutraukimo_teise_praranda") + ")" + (po != null ? "; nuo sužinojimo apie pažeidimą praėjo " + po + " d." : "") + ".", L("pasiule")));
    if (!ist && po != null && po > 30) out.push(P("tikrinti", "Nuo sužinojimo apie pažeidimą praėjo " + po + " d. Jei Sutartis toliau vykdyta be išlygų, teismas gali vertinti, kad pažeidimas buvo toleruojamas ir teisė nutraukti prarasta (" + bylos("e3K-3-180-469/2023") + ").", L("suzinota")));
    else if (!ist && !b.suzinota) out.push(P("tikrinti", "Įrašykite, kada sužinota apie pažeidimą - tikrinama, ar su nutraukimu nedelsta.", L("suzinota")));
    var sl = nutrSiulymas(b, S), min = b.punktasS === "forma" && sl ? sl.ispejimas : null;
    if (b.ispejimas == null) out.push(P("klaida", "Įrašykite įspėjimo terminą dienomis pagal Sutartį; jei Sutartyje jis nenustatytas - 30 dienų (" + cit(ist ? "nutraukimas_tvarka" : "ck_pranesimas_nutraukimas") + ").", L("ispejimas")));
    else if (min != null && b.ispejimas < min) out.push(P("klaida", "Pagal pasiūlytą Sutarties punktą įspėjama ne vėliau kaip prieš " + min + " d., o įrašyta - " + b.ispejimas + " d.", L("ispejimas")));
    else out.push(P("ok", "Įspėjimo terminas - " + b.ispejimas + " d." + (b.kitaDiena ? "; Sutartis laikoma nutraukta kitą dieną po jo pabaigos." : "")));
    var anks = nutrAnksciausia(b, r);
    if (b.nutraukimoData && !r.data) out.push(P("tikrinti", "Įrašykite pranešimo datą (3 žingsnis) - pagal ją tikrinama, ar nutraukimo data atitinka įspėjimo terminą.", "r.data"));
    else if (b.nutraukimoData && anks && b.nutraukimoData < anks) out.push(P("klaida", "Nutraukimo data ankstesnė, nei leidžia įspėjimo terminas: pranešimą išsiuntus " + dataZ(r.data) + ", Sutartis gali būti laikoma nutraukta ne anksčiau kaip " + dataZ(anks) + ".", L("nutraukimoData")));
    else if (b.nutraukimoData && anks && b.nutraukimoData === anks) out.push(P("tikrinti", "Nutraukimo data sutampa su anksčiausia galima - jei pranešimas bus gautas vėliau nei jo data (pvz. siunčiamas paštu), įspėjimo terminas pasislinks. Saugiau palikti atsargą arba datos nenurodyti.", L("nutraukimoData")));
    else if (!b.nutraukimoData) out.push(P("info", "Nutraukimo data nenurodyta - pranešime rašoma, kad Sutartis laikoma nutraukta pasibaigus įspėjimo terminui, skaičiuojamam nuo pranešimo gavimo dienos" + (anks ? " (gavus pranešimo dieną - " + dataZ(anks) + ")" : "") + "."));
    if (!ist) {
      if (!b.bauda) out.push(P("tikrinti", "Pažymėkite, ar reikalaujama Sutartyje nustatytos baudos" + (b.baudosPunktas ? " (" + nutrPunktas(b.baudosDok, b.baudosPunktas, "", "e") + ")" : "") + ".", L("bauda")));
      else if (b.bauda === "taip" && b.baudosSuma == null) out.push(P("tikrinti", "Įrašykite reikalaujamos baudos sumą - kitaip pranešime liks tuščia vieta.", L("baudosSuma")));
      if (!b.uztikrinimas) out.push(P("tikrinti", "Pažymėkite, ar bus reikalaujama išmokėti Sutarties įvykdymo užtikrinimo sumą.", L("uztikrinimas")));
    }
    if (nutrEsminis(b) === true) out.push(P("info", "Nutraukus Sutartį dėl esminio pažeidimo, " + link(Tk, "g") + " per 3 darbo dienas nuo sprendimo informuojama, kad apie jį bus paskelbta CVP IS (" + cit("nutraukimas_informavimas") + "; pranešime tai parašyta), o paskelbiama ne vėliau kaip per 10 dienų (" + cit("nutraukimas_skelbimo_terminas") + "). Tiekėjas, su kuriuo per pastaruosius 3 metus Sutartis nutraukta dėl esminio pažeidimo, gali būti šalinamas iš pirkimų (" + cit("pasalinimas_esminis_pazeidimas") + ")."));
  }
  function nebaigtaPatikra(b, out, L) {
    if (b.nebaigta) out.push(P("ok", "Pažymėta, kad Sutartis dar vykdoma: rezultatas galutinai nepriimtas ir galutinė sąskaita neišrašyta."));
    else out.push(P("klaida", "Pažymėkite, kad Sutartis dar vykdoma. Teisingumo Teismas byloje C-820/24 išaiškino, kad sutarties galiojimo laikotarpis nebesitęsia, kai visos paslaugos suteiktos, galutinai priimtos ir išrašyta galutinė sąskaita (net jei kaina dar nesumokėta) - tada keisti Sutarties be naujo pirkimo nebegalima.", L("nebaigta")));
  }
  function naujuPatikros(b, S, bi, out, L) {
    var s = S.sutartis, pagr = blokoPagrindas(b), o = OBJ[objektas(s)][0], vp = punktoTekstas(b.dok, b.punktas);
    if (!pagr) out.push(P("klaida", "Pasirinkite pakeitimo pagrindą.", L("pagrindas")));
    if (b.tipas === "pap" || b.tipas === "ats") {
      if (!b.aprasymas) out.push(P("klaida", b.tipas === "ats" ? "Aprašykite, ko atsisakoma." : "Aprašykite, " + gim(s, "kokie", "kokios") + " " + VARDAS[objektas(s)] + " " + gim(s, "įsigyjami", "įsigyjamos") + " papildomai.", L("aprasymas")));
      if (b.verte == null) out.push(P("klaida", "Įrašykite vertę be PVM.", L("verte")));
      if (!b.priezastis) out.push(P("klaida", "Įrašykite priežastį - VPT gairėse pabrėžiama, kad sprendimas keisti Sutartį turi būti pagrįstas dokumentais.", L("priezastis")));
      nebaigtaPatikra(b, out, L);
      if (s.data && s.data < "2022-12-13") out.push(P("info", "Sutartis sudaryta iki 2022-12-13 įstatymo pakeitimo. Taikoma redakcija, galiojusi atsiradus poreikiui keisti (" + bylos("e3K-3-26-969/2021") + "); įrankis taiko dabartinę - jei poreikis atsirado anksčiau, galiojo ir bendra visų pakeitimų riba."));
      if (!objektas(s)) out.push(P("klaida", "Pasirinkite Sutarties objektą (1 žingsnis) - nuo jo priklauso ribos ir tekstas.", "s.objektas"));
    }
    if (b.tipas === "pap") {
      var R = skaiciuokPap(b, S, bi), zod = R.patikslinta ? "patikslintos pagal kainų peržiūrą" : "pradinės";
      if (R.bazes == null) out.push(P("klaida", "Įrašykite pradinę Sutarties kainą (1 žingsnis) - nuo jos skaičiuojamos įstatymo ribos.", "s.pradineVerte"));
      if (R.spejama) out.push(P("info", "Kainų peržiūros dalimi laikytas visas ankstesnių pakeitimų su indekso mėnesiu kainos pokytis - jei jie keitė kainą ir kitu pagrindu, 1 žingsnyje įrašykite peržiūros dalį atskirai (" + cit("keitimas_perziureta_verte") + ")."));
      if (pagr === "keitimas_mazos_vertes" && R.bazes != null) {
        var rp = R.ribos.proc, ri = R.ribos.intl;
        if (rp == null || ri == null) out.push(P("klaida", "Ribų patikrinti negalima: pasirinkite Sutarties objektą (1 žingsnis)" + (ri == null && rp != null ? " arba neįkeltos tarptautinio pirkimo vertės ribos" : "") + ".", "s.objektas"));
        else {
          var txt2 = "Visų pakeitimų pagal " + cit(pagr) + " vertė - " + eur(R.viso) + " Eur be PVM (" + proc(R.visoProc) + " % " + zod + " Sutarties vertės; anksčiau - " + eur(R.pries) + " Eur)";
          if (virsProc(R.viso, R.bazes, rp)) out.push(P("klaida", txt2 + ", o riba - " + rp + " procentų " + (rp === 15 ? "darbų" : "prekių ar paslaugų") + " pirkimo atveju (" + eur(r2(R.bazes * rp / 100)) + " Eur).", L("verte")));
          else if (R.viso > ri) out.push(P("klaida", txt2 + " viršija tarptautinio pirkimo vertės ribą (" + eur(ri) + " Eur).", L("verte")));
          else out.push(P("ok", txt2 + " - neviršija " + rp + " procentų ir tarptautinio pirkimo vertės ribos (" + eur(ri) + " Eur)."));
          if (R.ribos.spec) out.push(P("info", "BVPŽ kodas " + S.sutartis.bvpz + " - socialinės ir kitos specialiosios paslaugos (" + santrumpa() + " " + (global.GP_SPEC_PASLAUGOS && global.GP_SPEC_PASLAUGOS.priedas ? global.GP_SPEC_PASLAUGOS.priedas(REZ) : 4) + " priedo " + R.ribos.spec.eilute + " eilutė), todėl taikoma jų tarptautinio pirkimo vertės riba (" + cit("specialiosios_paslaugos") + "). Jei perkamos kitos paslaugos, patikrinkite BVPŽ kodą 1 žingsnyje."));
          var nez = S.ankstesni.filter(function (a) { return a.pokytis != null && a.pokytis > 0 && a.pagal2d == null && !a.indMenuo; });
          if (nez.length) out.push(P("tikrinti", "Ankstesni pakeitimai Nr. " + nez.map(function (a) { return a.nr; }).join(", ") + " didino kainą (" + eur(nez.reduce(function (v, a) { return v + a.pokytis; }, 0)) + " Eur), bet nenurodyta, ar pagal " + cit(pagr) + ". Jei taip - 1 žingsnyje įrašykite jų dalį lauke „Iš jo pagal nedidelės vertės pakeitimų dalį“, kitaip riba bus skaičiuojama per maža.", "a" + S.ankstesni.indexOf(nez[0])));
          out.push(P("tikrinti", "Kas remiasi šia dalimi, turi įrodyti, kad ribos neviršytos (" + bylos("e3K-3-325-916/2023") + "). Ankstesnių pakeitimų sumą įrankis ima iš 1 žingsnio sąrašo (laukas „Iš jo pagal nedidelės vertės pakeitimų dalį“) - sutikrinkite, ar įrašyti visi. Atsisakomų " + o + " vertė iš papildomų neatimama (" + bylos("eA-227-415/2025") + ")."));
        }
        if (!b.pobudisNesikeicia) out.push(P("klaida", "Pažymėkite, kad pakeitimu iš esmės nepakeičiamas Sutarties pobūdis (" + gim(s, "perkami tokie pat", "perkamos tokios pat") + " " + VARDAS[objektas(s)] + ", ne " + gim(s, "kitokie", "kitokios") + ").", L("pobudisNesikeicia")));
      }
      if ((pagr === "keitimas_papildomi" || pagr === "keitimas_nenumatytos") && R.proc != null) {
        if (virsProc(b.verte, R.bazes, 50)) out.push(P("klaida", "Šio pakeitimo vertė - " + proc(R.proc) + " % " + zod + " Sutarties vertės, o riba - 50 procentų (" + eur(r2(R.bazes / 2)) + " Eur; " + cit(pagr) + ").", L("verte")));
        else out.push(P("ok", "Šio pakeitimo vertė - " + proc(R.proc) + " % " + zod + " Sutarties vertės (riba - 50 procentų atskiram pakeitimui)."));
      }
      if (pagr === "keitimas_papildomi") {
        if (!b.negalimaKeisti) out.push(P("klaida", "Pasirinkite, dėl kokių priežasčių tiekėjo pakeisti negalima (ekonominių ar techninių).", L("negalimaKeisti")));
        if (!b.keitimoPagrindimas) out.push(P("klaida", "Pagrįskite, kodėl tiekėjo pakeisti negalima (pvz. įrangos ar programinės įrangos pakeičiamumas ir sąveikumas).", L("keitimoPagrindimas")));
        if (!b.nepatogumai) out.push(P("klaida", "Turi būti tenkinamos abi sąlygos kartu: tiekėjo pakeitimas sukeltų didelių nepatogumų ar nemažą išlaidų dubliavimą - pažymėkite, jei taip.", L("nepatogumai")));
      }
      if (pagr === "keitimas_nenumatytos") {
        if (!b.aplinkybes) out.push(P("klaida", "Aprašykite aplinkybes, kurių " + (vpi() ? "protinga ir apdairi perkančioji organizacija" : "protingas ir apdairus perkantysis subjektas") + " negalėjo numatyti rengdama" + (vpi() ? "" : "s") + " pirkimą.", L("aplinkybes")));
        else out.push(P("info", "Reikalavimai, kurie turėjo būti įvertinti rengiant pirkimą (pvz. statybos techninių reglamentų), ir planavimo trūkumai nenumatytomis aplinkybėmis nelaikomi (" + bylos("eA-227-415/2025") + ")."));
        if (!b.suzinota) out.push(P("tikrinti", "Įrašykite, kada aplinkybės paaiškėjo - tai padeda pagrįsti, kad jų nebuvo galima numatyti.", L("suzinota")));
        if (!b.pobudisNesikeicia) out.push(P("klaida", "Pažymėkite, kad pakeitimu iš esmės nepakeičiamas Sutarties pobūdis.", L("pobudisNesikeicia")));
      }
      if (pagr === "perziuros_salygos") {
        if (!b.punktas) out.push(P("klaida", "Nurodykite Sutarties punktą, kuriame numatyta galimybė įsigyti papildomų " + o + ". Jei tokios sąlygos nėra, pasirinkite kitą pagrindą.", L("punktas")));
        else out.push(P("ok", "Galimybė įsigyti papildomų " + o + " numatyta " + vp + "."));
        if (!b.galimybe) out.push(P("tikrinti", "Įrašykite, kokią apimtį ir aplinkybes numato Sutarties sąlyga: VPT gairėse ir " + bylos("e3K-3-349-469/2023") + " nurodoma, kad sąlygoje turi būti apibrėžta pakeitimų apimtis, pobūdis ir aplinkybės, o bendra sąlyga be aplinkybių netinka (" + bylos("eA-227-415/2025") + ").", L("galimybe")));
        if (b.ribaEur != null && b.verte != null && b.verte > b.ribaEur) out.push(P("klaida", "Vertė (" + eur(b.verte) + " Eur) viršija Sutartyje numatytą galimybės ribą (" + eur(b.ribaEur) + " Eur).", L("verte")));
      }
      if (pagr && pagr !== "perziuros_salygos") {
        var pr = s.pirkimoRusis;
        if (!pr) out.push(P("tikrinti", "Pasirinkite, koks buvo pirkimas (1 žingsnis): VPT gairėse nurodoma, kad pakeitimais negalima peržengti pirkimo rūšies ribos (pvz. supaprastinto pirkimo Sutarties vertė su pakeitimais negali pasiekti tarptautinio pirkimo ribos).", "s.pirkimoRusis"));
        else if (R.virsRusies) out.push(P("klaida", "Sutarties vertė su pakeitimais (" + eur(R.suPakeitimais) + " Eur be PVM) pasiekia " + (pr === "mazos" ? "supaprastinto" : "tarptautinio") + " pirkimo ribą (" + eur(R.rusiesRiba) + " Eur). VPT gairėse toks pakeitimas laikomas negalimu - jis apeitų pirkimo tvarką.", "s.pirkimoRusis"));
        else if (R.rusiesRiba != null) out.push(P("ok", "Sutarties vertė su pakeitimais (" + eur(R.suPakeitimais) + " Eur) nepasiekia " + (pr === "mazos" ? "supaprastinto" : "tarptautinio") + " pirkimo ribos (" + eur(R.rusiesRiba) + " Eur)."));
        if (pr === "tarptautinis" && (pagr === "keitimas_papildomi" || pagr === "keitimas_nenumatytos")) out.push(P("info", "Po pakeitimo per 3 darbo dienas reikia paskelbti skelbimą apie Sutarties pakeitimą (" + cit("skelbimas_apie_keitima") + ") - įrašyta „Kas toliau“."));
      }
      if (!b.kainosBudas) out.push(P("tikrinti", "Pasirinkite, kaip nustatyta papildomų " + o + " kaina.", L("kainosBudas")));
      else if (b.kainosBudas === "pasiulymas" && !b.kainosPagrindimas) out.push(P("tikrinti", "Kaina nustatyta pagal kitos Šalies pasiūlymą - įrašykite, kaip ji įvertinta. VPT gairėse rekomenduojama pirmiausia taikyti pasiūlymo įkainius, tada Sutarties panašių darbų įkainius ir tik paskui - pagrįstas išlaidas.", L("kainosPagrindimas")));
      if (b.garantija === "") out.push(P("tikrinti", "Nepasirinkta, ar perskaičiuojamos Sutarties įvykdymo užtikrinimo ir draudimo sumos.", L("garantija")));
      /* 2026-12-01 (LITGRID AB susitarimas): techninės užduoties nauja redakcija, sustabdyto vykdymo atnaujinimas, terminai, mokėjimo etapai, užtikrinimo suma */
      if (b.tsKeiciama && !b.tsPriedoNr) out.push(P("klaida", "Nurodykite keičiamo Sutarties priedo (techninės užduoties ar specifikacijos) numerį.", L("tsPriedoNr")));
      if (b.tsKeiciama && !b.tsPriedoPav) out.push(P("tikrinti", "Įrašykite keičiamo Sutarties priedo pavadinimą (pvz. „Techninė užduotis“) - jis rašomas susitarime ir priedų sąraše.", L("tsPriedoPav")));
      if (b.sustabdyta && !b.sustData) out.push(P("klaida", "Įrašykite, kada Sutarties vykdymas buvo sustabdytas.", L("sustData")));
      var siand2 = S.rengiamas.data || siandienISO();
      if (b.sustabdyta && b.sustData && b.sustData > siand2) out.push(P("tikrinti", "Sustabdymo data vėlesnė už susitarimo datą - patikrinkite.", L("sustData")));
      if (b.sustabdyta && !S.rengiamas.blokai.some(function (x) { return x.tipas === "ter"; })) out.push(P("tikrinti", "Sutarties vykdymas buvo sustabdytas. Jei dėl to keičiasi Sutarties (ne tik papildomų " + o + ") terminai, pridėkite pakeitimą „Termino pratęsimas“ - jam reikia savo pagrindo, o užtikrinimo ir draudimo galiojimą gali tekti pratęsti.", L("sustabdyta")));
      (b.terminai || []).forEach(function (x, j) {
        var nr = "Terminas " + (j + 1);
        if (!x.pav) out.push(P("klaida", nr + ": įrašykite, kas turi būti atlikta.", L("tm." + j + ".pav")));
        if (!x.data) out.push(P("klaida", nr + ": įrašykite datą.", L("tm." + j + ".data")));
        else if (x.data < siand2) out.push(P("tikrinti", nr + " (" + dataZ(x.data) + ") ankstesnis už susitarimo datą - patikrinkite.", L("tm." + j + ".data")));
        else if (s.galiojaIki && x.data > s.galiojaIki && !S.rengiamas.blokai.some(function (y) { return y.tipas === "ter" && y.kas === "galiojimo" && y.naujas && y.naujas >= x.data; }))
          out.push(P("tikrinti", nr + " (" + dataZ(x.data) + ") vėlesnis už Sutarties galiojimo pabaigą (" + dataZ(s.galiojaIki) + "). Pridėkite pakeitimą „Termino pratęsimas“ (Sutarties galiojimo) arba patikslinkite datą - VPT gairėse primenama, kad galiojimo terminas turi apimti įsipareigojimų įvykdymo terminą.", L("tm." + j + ".data")));
      });
      if (b.mokejimas === "etapais") {
        var Ms = mokejimuSuma(b);
        if (!(b.mokejimai || []).length) out.push(P("klaida", "Pridėkite bent vieną mokėjimo etapą arba pasirinkite mokėjimą pagal Sutartį.", L("mokejimas")));
        (b.mokejimai || []).forEach(function (x, j) {
          if (x.proc == null || !(x.proc > 0)) out.push(P("klaida", "Mokėjimo etapas " + (j + 1) + ": įrašykite dalį procentais (daugiau nei 0 ir ne daugiau kaip 100).", L("mk." + j + ".proc")));
          if (!x.salyga) out.push(P("klaida", "Mokėjimo etapas " + (j + 1) + ": įrašykite, kada mokama (pvz. priėmus pakeistą techninį darbo projektą).", L("mk." + j + ".salyga")));
        });
        if (Ms.visi && Math.abs(Ms.viso - 100) > 1e-6) out.push(P("klaida", "Mokėjimo etapų dalys sudaro " + proc(Ms.viso, Ms.viso % 1 ? 2 : 0) + " %, o turi sudaryti 100 %.", L("mokejimas")));
        else if (Ms.visi) out.push(P("ok", "Mokėjimo etapų dalys sudaro 100 %."));
      }
      if (b.garantija === "taip" && b.uztProc != null) {
        var U = skaiciuokUzt(S);
        if (!b.uztBaze) out.push(P("klaida", "Pasirinkite, nuo kokios sumos skaičiuojamas užtikrinimas.", L("uztBaze")));
        else if (b.uztBaze === "kita" && b.uztBazeSuma == null) out.push(P("klaida", "Įrašykite sumą, nuo kurios skaičiuojamas užtikrinimas.", L("uztBazeSuma")));
        else if (b.uztBaze === "kita" && !b.uztBazesPav) out.push(P("klaida", "Įrašykite, kokia tai suma (pvz. projektavimo ir papildomų projektavimo paslaugų kaina su PVM).", L("uztBazesPav")));
        else if (U && U.b === b && U.suma != null) out.push(P("ok", "Užtikrinimo suma - ne mažesnė kaip " + eur(U.suma) + " Eur (" + proc(U.proc, U.proc % 1 ? 2 : 0) + " % nuo " + eur(U.baze) + " Eur)."));
        else if (U && U.b === b) out.push(P("tikrinti", "Užtikrinimo sumos dar negalima apskaičiuoti - trūksta Sutarties kainos po susitarimo.", L("uztBaze")));
        if (b.uztBaze === "kita" && b.uztBazeSuma != null && U && U.b === b) {
          var Rk = rezultatas(S), gs = Rk.pvm ? Rk.pvm.viso : null;
          if (gs != null && b.uztBazeSuma > gs + 0.005) out.push(P("tikrinti", "Suma, nuo kurios skaičiuojamas užtikrinimas (" + eur(b.uztBazeSuma) + " Eur), didesnė už Sutarties kainą su PVM po susitarimo (" + eur(gs) + " Eur) - patikrinkite.", L("uztBazeSuma")));
        }
      } else if (b.garantija === "taip") out.push(P("info", "Įrašius užtikrinimo dydį procentais ir sumą, nuo kurios jis skaičiuojamas, susitarime bus nurodyta apskaičiuota užtikrinimo suma.", L("uztProc")));
    }
    if (b.tipas === "ats") {
      var dab = dabartine(S);
      if (b.poreikis === "kitas") out.push(P("tikrinti", "Darbus atliks kitas tiekėjas. " + bylos("e3K-3-26-969/2021") + ": Sutarties sąlyga atsisakyti siejama su tuo, kad darbų nebereikia apskritai, o ne tik iš šio tiekėjo - pagrįskite, kodėl atsisakoma.", L("poreikis")));
      else if (!b.poreikis) out.push(P("tikrinti", "Pasirinkite, ar šių " + o + " nebereikia apskritai, ar juos atliks kitas tiekėjas.", L("poreikis")));
      if (b.verte != null && dab != null && b.verte > dab) out.push(P("klaida", "Atsisakomų " + o + " vertė didesnė už dabartinę Sutarties kainą.", L("verte")));
      if (pagr === "perziuros_salygos") {
        if (!b.punktas) out.push(P("klaida", "Nurodykite Sutarties punktą, kuriame numatyta galimybė atsisakyti dalies " + o + ".", L("punktas")));
        if (!b.galimybe) out.push(P("tikrinti", "Įrašykite, kokią apimtį ir aplinkybes numato Sutarties sąlyga. VPT gairėse vien galimybė „atsisakyti dalies darbų“ be apimties ir aplinkybių laikoma nepakankama, o " + bylos("e3K-3-245-916/2023") + " - ir sąmatoje išvardyti galimai nereikalingi darbai.", L("galimybe")));
      }
      if (pagr === "keitimas_neesminis") esmPatikros(b, out, L);
      if (S.rengiamas.blokai.some(function (x) { return x.tipas === "ind"; })) out.push(P("tikrinti", "Šiame susitarime kaina perskaičiuojama ir pagal indeksą. Jei " + gim(s, "atsisakomi", "atsisakomos") + " " + VARDAS[objektas(s)] + " įeina į perskaičiuojamą Sutarties dalį, jų vertę atimkite iš perskaičiuojamos sumos arba atsisakomų " + o + " vertę apskaičiuokite perskaičiuotais įkainiais - kitaip kaina už neperkamą dalį padidės.", L("verte")));
      if (!b.vertesBudas) out.push(P("tikrinti", "Pasirinkite, kaip apskaičiuota atsisakomų " + o + " vertė.", L("vertesBudas")));
      else if (b.vertesBudas === "kitaip") out.push(P("tikrinti", "VPT gairėse esminiu pakeitimu laikomas darbų atsisakymas mažesniais nei Sutartyje nustatyti įkainiai - vertę skaičiuokite pagal Sutarties įkainius ar sąmatas.", L("vertesBudas")));
      else out.push(P("ok", "Vertė apskaičiuota pagal Sutarties " + (b.vertesBudas === "ikainiai" ? "įkainius" : "sąmatas") + "."));
    }
    if (b.tipas === "ter") {
      var T = skaiciuokTer(b);
      if (!b.kas) out.push(P("klaida", "Pasirinkite, kuris terminas pratęsiamas.", L("kas")));
      if (!b.dabartinis || !b.naujas) out.push(P("klaida", "Įrašykite dabartinę termino pabaigą ir naują datą.", L(!b.dabartinis ? "dabartinis" : "naujas")));
      else if (T.dienu <= 0) out.push(P("klaida", "Nauja data turi būti vėlesnė už dabartinę termino pabaigą.", L("naujas")));
      if (!b.priezastis) out.push(P("klaida", "Įrašykite pratęsimo priežastis ir jų eigą.", L("priezastis")));
      if (pagr === "perziuros_salygos") {
        if (!b.punktas) out.push(P("klaida", "Nurodykite Sutarties punktą, kuriame numatytas termino pratęsimas.", L("punktas")));
        if (!b.aplinkybe) out.push(P("tikrinti", "Įrašykite, kuri Sutartyje numatyta aplinkybė yra pratęsimo pagrindas.", L("aplinkybe")));
        if (b.maxPrat == null && !b.bendraRiba) out.push(P("tikrinti", "Įrašykite, kiek ilgiausiai Sutartis leidžia pratęsti terminą - VPT gairėse rekomenduojama nustatyti konkretų laikotarpį.", L("maxPrat")));
        else if (T.virsija && T.bendra) out.push(P("klaida", "Nauja data (" + b.naujas + ") vėlesnė už Sutartyje nustatytą galutinę ribą (" + b.bendraRiba + ").", L("naujas")));
        else if (T.virsija && b.ribosTaikymas === "kiekvienam") out.push(P("klaida", "Pratęsiama ilgiau, nei Sutartis leidžia vienam pratęsimui (" + b.maxPrat + (b.maxVnt === "d" ? " d." : " mėn.") + " - iki " + T.riba + ").", L("naujas")));
        else if (T.virsija && T.liko != null && T.liko <= 0) out.push(P("klaida", "Sutartyje leidžiamas pratęsimas (" + b.maxPrat + (b.maxVnt === "d" ? " d." : " mėn.") + ") jau išnaudotas ankstesniais pratęsimais (" + b.ankstesniPrat + (b.maxVnt === "d" ? " d." : " mėn.") + ") - šiuo pagrindu pratęsti nebegalima.", L("ankstesniPrat")));
        else if (T.virsija) out.push(P("klaida", "Nauja data (" + b.naujas + ") vėlesnė už Sutartyje leidžiamą (" + T.riba + ") - įvertinus ankstesnius pratęsimus pagal šį punktą.", L("naujas")));
        else if (T.riba) out.push(P("ok", "Pratęsimas telpa į Sutartyje leidžiamą laikotarpį (iki " + T.riba + ")."));
      }
      if (pagr === "keitimas_neesminis") esmPatikros(b, out, L);
      if (pagr === "keitimas_nenumatytos") {
        if (!b.aplinkybes) out.push(P("klaida", "Aprašykite aplinkybes, kurių " + (vpi() ? "protinga ir apdairi perkančioji organizacija" : "protingas ir apdairus perkantysis subjektas") + " negalėjo numatyti rengdama" + (vpi() ? "" : "s") + " pirkimą (pvz. stichinė nelaimė, teisės akto pakeitimas, trečiųjų asmenų veiksmai, kurių nebuvo galima numatyti).", L("aplinkybes")));
        else out.push(P("info", "Tiekėjo vėlavimas, reikalavimai, kurie turėjo būti įvertinti rengiant pirkimą, ir planavimo trūkumai nenumatytomis aplinkybėmis nelaikomi (" + bylos("eA-227-415/2025") + ")."));
        if (!b.suzinota) out.push(P("tikrinti", "Įrašykite, kada aplinkybės paaiškėjo - tai padeda pagrįsti, kad jų nebuvo galima numatyti.", L("suzinota")));
        if (!b.pobudisNesikeicia) out.push(P("klaida", "Pažymėkite, kad pakeitimu iš esmės nepakeičiamas Sutarties pobūdis.", L("pobudisNesikeicia")));
        if (s.pirkimoRusis === "tarptautinis") out.push(P("info", "Po pakeitimo per 3 darbo dienas reikia paskelbti skelbimą apie Sutarties pakeitimą (" + cit("skelbimas_apie_keitima") + ") - įrašyta „Kas toliau“."));
      }
      if (b.kas !== "galiojimo" && s.galiojaIki && b.naujas && b.naujas > s.galiojaIki) out.push(P("tikrinti", "Nauja data vėlesnė už Sutarties galiojimo pabaigą (" + s.galiojaIki + "). VPT gairėse primenama, kad galiojimo terminas turi apimti įsipareigojimų įvykdymo terminą - įvertinkite, ar reikia pratęsti ir galiojimą."));
      if (!b.kainaNesikeicia) out.push(P("tikrinti", "Patvirtinkite, kad pratęsimas nekeičia Sutarties kainos. Jei keičia - tai atskiras pakeitimas su savo pagrindu.", L("kainaNesikeicia")));
      if (b.garantija === "") out.push(P("tikrinti", "Pasirinkite, ar Sutarties įvykdymo užtikrinimas ir draudimas galios pratęstu terminu. " + bylos("eA-227-415/2025") + ": pratęsus terminą nepratęstas užtikrinimas ir draudimas pakeitė pusiausvyrą rangovo naudai; bylose eA-636-821/2026 ir eA-570-556/2026 Sutarties vykdymas be galiojančio užtikrinimo vertintas kaip pažeidimas.", L("garantija")));
      /* 2026-12-04: užtikrinimo patikroje (1 žingsnis) įrašyta galiojimo pabaiga ankstesnė už naują terminą */
      var gIki = S.garantija ? dataISO(S.garantija.galiojaIki) : "";
      if (gIki && b.naujas && b.naujas > gIki && b.garantija !== "taip" && b.garantija !== "netaikoma")
        out.push(P("tikrinti", "1 žingsnyje įrašyta, kad Sutarties įvykdymo užtikrinimas galioja iki " + gIki + ", o nauja termino pabaiga - " + b.naujas + ". Paprašykite tiekėjo pratęsti užtikrinimą ir pasirinkite „Reikia pratęsti“.", L("garantija")));
      if (b.vertinimoKriterijus === "taip") out.push(P("tikrinti", "Terminas buvo pasiūlymų vertinimo kriterijus. " + bylos("e3K-3-220-969/2020") + ": toks pratęsimas iškreipė ekonominę pusiausvyrą rangovo naudai. Pagrįskite, kad pratęsiama dėl aplinkybių, už kurias kita Šalis neatsako, ir tik tiek, kiek jos lėmė vėlavimą.", L("vertinimoKriterijus")));
      else if (!b.vertinimoKriterijus) out.push(P("tikrinti", "Pasirinkite, ar terminas buvo pasiūlymų vertinimo kriterijus.", L("vertinimoKriterijus")));
      if (!b.rastoData) out.push(P("tikrinti", "Neįrašyta kreipimosi data - susitarime ji liks tuščia.", L("rastoData")));
    }
    if (b.tipas === "kit") {
      if (b.kas === "punktas" && !b.punktas) out.push(P("klaida", "Nurodykite keičiamą Sutarties punktą.", L("punktas")));
      if (b.kas === "punktas" && !b.redakcija) out.push(P("klaida", "Įrašykite naują punkto redakciją.", L("redakcija")));
      if (b.kas === "priedas" && !b.priedoNr) out.push(P("klaida", "Nurodykite keičiamo Sutarties priedo numerį.", L("priedoNr")));
      if (!b.priezastis) out.push(P("klaida", "Įrašykite, kodėl Sutarties sąlyga keičiama.", L("priezastis")));
      if (pagr === "perziuros_salygos" && !b.salygosPunktas) out.push(P("klaida", "Nurodykite Sutarties punktą, kuriame toks pakeitimas iš anksto numatytas.", L("salygosPunktas")));
      if (pagr === "keitimas_neesminis") esmPatikros(b, out, L);
      if (pagr === "keitimas_nenumatytos") {
        if (!b.aplinkybes) out.push(P("klaida", "Aprašykite aplinkybes, kurių " + (vpi() ? "protinga ir apdairi perkančioji organizacija" : "protingas ir apdairus perkantysis subjektas") + " negalėjo numatyti rengdama" + (vpi() ? "" : "s") + " pirkimą (pvz. įsigaliojęs naujas mokestis).", L("aplinkybes")));
        else out.push(P("info", "Reikalavimai, kurie turėjo būti įvertinti rengiant pirkimą, ir planavimo trūkumai nenumatytomis aplinkybėmis nelaikomi (" + bylos("eA-227-415/2025") + ")."));
        if (!b.suzinota) out.push(P("tikrinti", "Įrašykite, kada aplinkybės paaiškėjo (pvz. kada priimtas ar įsigaliojo teisės aktas) - tai padeda pagrįsti, kad jų nebuvo galima numatyti.", L("suzinota")));
        if (!b.pobudisNesikeicia) out.push(P("klaida", "Pažymėkite, kad pakeitimu iš esmės nepakeičiamas Sutarties pobūdis.", L("pobudisNesikeicia")));
        if (!b.kainaNesikeicia) {
          var Rk = skaiciuokPap(b, S, bi);
          if (b.verte == null) out.push(P("klaida", "Įrašykite numatomą šio pakeitimo vertę (kiek dėl jo padidės Sutarties kaina, Eur be PVM): atskiro pakeitimo vertė negali viršyti 50 procentų pradinės Sutarties vertės (" + cit(pagr) + ").", L("verte")));
          else if (Rk.proc != null && virsProc(b.verte, Rk.bazes, 50)) out.push(P("klaida", "Šio pakeitimo vertė - " + proc(Rk.proc) + " % Sutarties vertės, o riba - 50 procentų (" + eur(r2(Rk.bazes / 2)) + " Eur; " + cit(pagr) + ").", L("verte")));
          else if (Rk.proc != null) out.push(P("ok", "Numatoma šio pakeitimo vertė - " + proc(Rk.proc) + " % Sutarties vertės (riba - 50 procentų atskiram pakeitimui)."));
          if (s.pirkimoRusis === "tarptautinis") out.push(P("info", "Po pakeitimo per 3 darbo dienas reikia paskelbti skelbimą apie Sutarties pakeitimą (" + cit("skelbimas_apie_keitima") + ") - įrašyta „Kas toliau“."));
        }
      }
      if (!b.kainaNesikeicia && pagr !== "keitimas_nenumatytos") out.push(P("tikrinti", "Patvirtinkite, kad pakeitimas nekeičia Sutarties kainos ir terminų. Jei keičia - pasirinkite atitinkamą pakeitimo rūšį.", L("kainaNesikeicia")));
    }
  }
  function patikros(S) {
    var s = S.sutartis, r = S.rengiamas, out = [];
    [["nr", "Sutarties numeris"], ["data", "Sutarties sudarymo data"], ["pavadinimasKilm", "Sutarties pavadinimas"], ["pirkejoPav", "pirkimo vykdytojo pavadinimas"], ["tiekejoPav", "kitos Šalies pavadinimas"]].forEach(function (x) {
      if (!s[x[0]]) out.push(P("klaida", "Neįrašyta: " + x[1] + " (1 žingsnis).", "s." + x[0]));
    });
    if (s.pavadinimasKilm && sutartiesZodis(s.pavadinimasKilm, "sutartis") == null) out.push(P("tikrinti", "Sutarties pavadinimas turėtų būti kilmininku ir turėti žodį „sutarties“ (pvz. „... eksploatavimo darbų pirkimo sutarties“) - kitaip antraštė ir pirmas punktas skambės netaisyklingai.", "s.pavadinimasKilm"));
    if (!s.tiekejoKodas) out.push(P("tikrinti", "Neįrašytas kitos Šalies juridinio asmens kodas - susitarime jis liks tuščias.", "s.tiekejoKodas"));
    if (!s.forma) out.push(P("klaida", "Pasirinkite Sutarties formą (1 žingsnis) - nuo jos priklauso Šalių pavadinimai (pvz. „Užsakovas“ ir „Rangovas“), Sutarties punktai ir kainos peržiūros taisyklė. Jei Sutarties formos sąraše nėra - „Kita arba ankstesnė sutarties forma“.", "s.forma"));
    var gr = grupe(s);
    if (s.viesiTiekejai > 1 && gr.length + 1 < s.viesiTiekejai) out.push(P("tikrinti", "Pagal viešus CVP IS duomenis Sutartį sudarė tiekėjų grupė (" + s.viesiTiekejai + " tiekėjai), o susitarime nurodyt" + (gr.length ? "i " + (gr.length + 1) : "as vienas") + ". Įrašykite kitus grupės narius 1 žingsnyje (Šalių duomenys) - kitaip susitarime kita Šalis bus nurodyta netiksliai.", "s.nariai"));
    gr.forEach(function (n, i) { if (!n.kodas || !n.adresas) out.push(P("tikrinti", "Tiekėjų grupės nario " + n.pav + " " + (!n.kodas ? "juridinio asmens kodas" : "buveinė") + " neįrašyt" + (!n.kodas ? "as" : "a") + " - susitarime liks tuščia vieta.", "n." + i + "." + (!n.kodas ? "kodas" : "adresas"))); });
    if (!s.tiekejoAdresas) out.push(P("tikrinti", "Neįrašyta kitos Šalies buveinė - susitarime ji liks tuščia.", "s.tiekejoAdresas"));
    if (!r.blokai.length) out.push(P("klaida", "Nepridėtas nė vienas pakeitimas (2 žingsnis)."));
    /* Vienašalis nutraukimas - ne susitarimas: susitarimo numeris ir ankstesnių pakeitimų duomenys jam nereikalingi; kitų pakeitimų kartu būti negali */
    var nb = nutrisBlokas(S);
    if (nb) {
      if (r.blokai.length > 1) out.push(P("klaida", "Vienašalis Sutarties nutraukimas rengiamas atskirai nuo susitarimų - pašalinkite kitus pakeitimus (2 žingsnis)."));
      var nd = r.data || siandienISO();
      if (s.galiojaIki && s.galiojaIki < nd) out.push(P("tikrinti", "Pagal įrašytą galiojimo datą Sutartis baigė galioti " + dataZ(s.galiojaIki) + " Nutraukti galima tik galiojančią Sutartį - jei ji pratęsta ar dar vykdoma, patikslinkite galiojimo datą 1 žingsnyje.", "s.galiojaIki"));
      r.blokai.forEach(function (b, i) { blokoPatikros(b, S, i).forEach(function (p) { if (p.lygis !== "ok") { p.blokas = i; out.push(p); } }); });
      return out;
    }
    if (S.nutraukimas && S.nutraukimas.busena === "nutraukta") out.push(P("tikrinti", "Sutartis pažymėta nutraukta" + (S.nutraukimas.data ? " nuo " + dataZ(S.nutraukimas.data) : "") + " - keisti galima tik galiojančią Sutartį."));
    var nr = parseInt(r.nr, 10);
    if (!r.nr) out.push(P("klaida", "Neįrašytas susitarimo eilės numeris.", "r.nr"));
    else if (nr > 1 && S.ankstesni.length < nr - 1) out.push(P("tikrinti", "Tai susitarimas Nr. " + r.nr + ", bet ankstesnių pakeitimų sąraše - " + S.ankstesni.length + ". Ankstesni susitarimai išvardijami preambulėje pagal sąrašą (1 žingsnis).", "r.nr"));
    else if (nr >= 1 && S.ankstesni.length >= nr) out.push(P("tikrinti", "Ankstesnių pakeitimų sąraše jau yra " + S.ankstesni.length + " - patikrinkite susitarimo eilės numerį.", "r.nr"));
    S.ankstesni.forEach(function (a, i) { if (!a.data || !a.esme) out.push(P("tikrinti", "Ankstesnis pakeitimas Nr. " + (a.nr || i + 1) + ": neįrašyta " + [a.data ? "" : "data", a.esme ? "" : "dėl ko Sutartis keista"].filter(Boolean).join(" ir ") + " - susitarimo preambulėje jis bus paminėtas nepilnai.", "a" + i)); });
    /* CVP IS paskelbta vertė po ankstesnio pakeitimo pasikeitė, o kainos pokytis neįrašytas - kaina iki šio pakeitimo būtų neteisinga */
    viesiPokyciai(S).forEach(function (v) {
      var a = S.ankstesni[v.i];
      if (a.pokytis != null || v.skirtumas === 0) return;
      out.push(P("klaida", "Paskelbtas pakeitimas Nr. " + a.nr + (a.regNr ? " (" + a.regNr + ")" : "") + " keitė Sutarties vertę CVP IS duomenyse (" + eur(v.pries) + " → " + eur(v.po) + " Eur), bet kainos pokytis neįrašytas - be jo kaina iki šio pakeitimo neteisinga. " +
        (v.tikPvm ? "Skirtumas atitinka PVM - tikėtina, kaina nekeista: įrašykite 0." : "Įrašykite pokytį be PVM" + (v.siulomas != null ? " (pagal tą pačią prielaidą kaip pradinei kainai - " + (v.siulomas > 0 ? "+" : "") + eur(v.siulomas) + " Eur)" : "") + ", arba 0, jei kaina nekeista."), "a." + v.i + ".pokytis"));
    });
    /* Keisti galima tik Sutarties galiojimo laikotarpiu (PĮ 97 str.; Teisingumo Teismo byla C-820/24) */
    var siand = r.data || siandienISO();
    if (s.galiojaIki && s.galiojaIki < siand) out.push(P("tikrinti", "Pagal įrašytą galiojimo datą Sutartis baigė galioti " + dataZ(s.galiojaIki) + " Keisti galima tik Sutarties galiojimo laikotarpiu (" + cit("sutarties_keitimas") + ") - jei Sutartis buvo pratęsta ar dar vykdoma, patikslinkite galiojimo datą 1 žingsnyje.", "s.galiojaIki"));
    r.blokai.forEach(function (b, i) { blokoPatikros(b, S, i).forEach(function (p) { if (p.lygis !== "ok") { p.blokas = i; out.push(p); } }); });
    var ind = r.blokai.filter(function (b) { return b.tipas === "ind"; }).length;
    if (ind > 1) out.push(P("klaida", "Viename susitarime gali būti tik vienas kainos perskaičiavimas pagal indeksą."));
    return out;
  }
  function kliuciu(S) { return patikros(S).filter(function (p) { return p.lygis === "klaida"; }).length; }

  /* ---------- sutarties kaina po šio susitarimo ---------- */
  /* Kaina po susitarimo = kaina iki jo + perskaičiavimo pagal indeksą skirtumas + papildomi - atsisakomi darbai (paslaugos, prekės). */
  function rezultatas(S) {
    var sena = dabartine(S), ind = null, pap = 0, ats = 0, papAts = false, trukst = false;
    S.rengiamas.blokai.forEach(function (b) {
      if (b.tipas === "ind" && !ind) ind = skaiciuokInd(b, S);
      if (b.tipas === "pap" || b.tipas === "ats") { papAts = true; if (b.verte == null) trukst = true; else if (b.tipas === "pap") pap += b.verte; else ats += b.verte; }
    });
    var delta = r2(pap - ats), indNauja = ind ? ind.nauja : sena, pr = S.sutartis.pradineVerte;
    /* Peržiūros sąlyga (riba ar trumpiausias laikotarpis) pagal įrašytą taisyklę neįvykdyta: kaina neperskaičiuojama, skaičiavimas lieka tik palyginimui. */
    var nev = !!(ind && ((ind.slenkstis && ind.slenkstis.pasiektas === false) || (ind.laikotarpis && ind.laikotarpis.tinka === false)));
    var nauja = indNauja == null || trukst ? (papAts ? null : indNauja) : r2(indNauja + delta);
    var galutine = nev ? (sena == null || trukst ? null : r2(sena + delta)) : nauja;
    var indPok = ind && !nev && ind.pokytisEur != null ? ind.pokytisEur : 0;
    return { pradine: pr, sena: sena, nauja: nauja, galutine: galutine, keiciasi: !!ind || papAts, nevykdyta: nev, papildomi: r2(pap), atsisakomi: r2(ats), delta: delta,
      pokytis: galutine != null && sena != null ? r2(galutine - sena) : (ind && ind.pokytisEur != null ? ind.pokytisEur : 0), perziura: r2(indPok),
      nuoPradines: pr && galutine != null ? (galutine - pr) / pr * 100 : null, pvm: suPvm(galutine), ind: ind };
  }

  /* ---------- dokumentų turinys ---------- */
  var RAIDES = "abcdefghijklmnoprstuvz";
  function rastoTekstas(b, kas) { return (b.rastoData ? dataZ(b.rastoData) : "20__ m. ____________ d.") + " raštu" + (b.rastoNr ? " Nr. " + b.rastoNr : "") + (b.rastoPav ? " „" + b.rastoPav + "“" : ""); }
  function priedoRastas(b, salis) { return link(salis, "k") + " " + (b.rastoData ? dataZ(b.rastoData) : "20__ m. ____________ d.") + " raštas" + (b.rastoNr ? " Nr. " + b.rastoNr : "") + (b.rastoPav ? " „" + b.rastoPav + "“" : ""); }
  function salisSuRekv(pav, toliau, kodas, adresas, puse) {
    return (pav || "__________") + " (toliau - „" + toliau + "“), pagal Lietuvos Respublikos įstatymus įsteigta ir veikianti įmonė, juridinio asmens kodas " + (kodas || "__________") +
      ", kurios registruota buveinė yra " + (adresas || "______________________") + ", duomenys apie bendrovę kaupiami ir saugomi Lietuvos Respublikos juridinių asmenų registre, atstovaujama ______________________, " + puse;
  }
  /* Tiekėjų grupė: kita Šalis - kelios įmonės, grupei atstovauja pirmoji (Sutartyje nurodytas tiekėjas) */
  function grupe(s) { return (s.nariai || []).filter(function (n) { return n && n.pav; }); }
  function grupesTekstas(s, toliau, puse) {
    var visi = [{ pav: s.tiekejoPav, kodas: s.tiekejoKodas, adresas: s.tiekejoAdresas }].concat(grupe(s)).map(function (n) {
      return (n.pav || "__________") + ", pagal Lietuvos Respublikos įstatymus įsteigta ir veikianti įmonė, juridinio asmens kodas " + (n.kodas || "__________") + ", kurios registruota buveinė yra " + (n.adresas || "______________________");
    });
    return "Tiekėjų grupė, susidedanti iš " + visi.slice(0, -1).join(", ") + ", ir " + visi[visi.length - 1] + " (toliau - „" + toliau + "“), kuriai atstovauja " + (s.tiekejoPav || "__________") + ", atstovaujama ______________________, " + (puse || "iš kitos pusės,");
  }
  /* Indekso pavadinimas kilmininku sakiniui „... reikšmė“: „... kainų indeksas „X““ -> „... kainų indekso „X““; kitaip - „indekso „pavadinimas““. */
  function indKilm(pav) {
    pav = String(pav || "");
    if (!pav) return "Indekso";
    if (/(^|\s)indeksas(?=\s|$)/i.test(pav)) return pav.replace(/(^|\s)(i|I)ndeksas(?=\s|$)/, "$1$2ndekso");
    return "Indekso „" + pav.replace(/[„“\u201D"]/g, "") + "“";
  }
  /* Neesminio pakeitimo santrauka preambulei - tik kai į visus klausimus atsakyta „Ne“. */
  function esmVisiNe(b) { return !!b.esm && ESM.every(function (q) { return b.esm[q[0]] === "ne"; }); }
  function esmSakinys(Tk) {
    return "pakeitimas nėra esminis: juo nekeičiamas Sutarties bendrasis pobūdis, nenustatoma sąlyga, kuri pradiniame pirkime būtų leidusi priimti kitų dalyvių pasiūlymus ar sudominusi daugiau tiekėjų, ekonominė Sutarties pusiausvyra nepasikeičia " +
      link(Tk, "k") + " naudai, labai nepadidėja Sutarties apimtis ir " + Tk + " nekeičiamas nauju tiekėju";
  }
  /* Priežastis, prasidedanti padalyviu („pasikeitus ...“, „atsižvelgiant ...“) ar „dėl ...“, jau sako priežastį - „todėl“ po jos netaisyklinga. */
  function beTodel(t) { var w = (String(t || "").trim().split(/[\s,]+/)[0] || "").toLowerCase(); return w === "dėl" || /^\p{L}{3,}(us|ant|int|ęs|usi)$/u.test(w); }
  function be(t) { return String(t || "").replace(/[\s.;,]+$/, ""); }
  var VARDAS = { darbai: "darbai", paslaugos: "paslaugos", prekes: "prekės", "": "darbai (paslaugos, prekės)" };
  /* Žodžio forma pagal objekto giminę: darbai - vyriškoji, paslaugos ir prekės - moteriškoji. */
  function gim(s, vyr, mot) { var o = objektas(s); return o === "paslaugos" || o === "prekes" ? mot : vyr; }
  var GAL = { darbai: "Darbus", paslaugos: "Paslaugas", prekes: "Prekes", "": "įsipareigojimus" };
  /* Būdvardžiai galininku pagal giminę: Darbus, įsipareigojimus - vyriškoji, Paslaugas, Prekes - moteriškoji. */
  var ADJ = { darbai: ["papildomus", "atsisakomus"], paslaugos: ["papildomas", "atsisakomas"], prekes: ["papildomas", "atsisakomas"], "": ["papildomus", "atsisakomus"] };
  var VEIKS = { darbai: ["atlikti papildomus Darbus", "neatlieka šių Darbų"], paslaugos: ["suteikti papildomas Paslaugas", "neteikia šių Paslaugų"],
    prekes: ["pristatyti papildomas Prekes", "nepristato šių Prekių"], "": ["įvykdyti papildomus įsipareigojimus", "nevykdo šių įsipareigojimų"] };
  function naujiTekstai(b, S, c) {
    var pre = c.pre, punktai = c.punktai, Pk = c.Pk, Tk = c.Tk, O = c.O, pg = blokoPagrindas(b), vp = punktoTekstas(b.dok, b.punktas);
    var kas = b.iniciatorius === "pirkejas" ? Pk : Tk, kam = b.iniciatorius === "pirkejas" ? Tk : Pk;
    if (b.tipas === "pap" || b.tipas === "ats") {
      var pap = b.tipas === "pap";
      if (pap && b.sustabdyta) pre.push((b.sustData ? dataZ(b.sustData) : "20__ m. ____________ d.") + (b.sustKaip ? " " + be(b.sustKaip) : "") + " buvo sustabdytas Sutarties vykdymas");
      pre.push(kas + " " + rastoTekstas(b) + " kreipėsi į " + link(kam, "g") + " dėl " + (pap ? "papildomų " + O[0] + " poreikio" : "dalies " + O[0] + " atsisakymo"));
      var pasR = pap && b.kainosBudas === "pasiulymas" && (b.pasiulymoData || b.pasiulymoNr);
      if (pasR) pre.push(Tk + " " + rastoTekstas({ rastoData: b.pasiulymoData, rastoNr: b.pasiulymoNr }) + " pateikė pasiūlymą " + VEIKS[c.o][0]);
      if (b.priezastis) pre.push(be(b.priezastis));
      if (pg === "perziuros_salygos") pre.push((vp || "Sutartyje") + " numatyta galimybė " + (pap ? "įsigyti papildomų " + O[0] : "atsisakyti dalies " + O[0]) + (b.galimybe ? " (" + be(b.galimybe) + ")" : ""));
      if (pap && pg === "keitimas_papildomi") pre.push(link(Tk, "k") + " pakeitimas kitu tiekėju negalimas dėl " + (b.negalimaKeisti === "abi" ? "ekonominių ir techninių" : b.negalimaKeisti === "technines" ? "techninių" : "ekonominių") +
        " priežasčių" + (b.keitimoPagrindimas ? " (" + be(b.keitimoPagrindimas) + ")" : "") + " ir sukeltų didelių nepatogumų ar nemažą išlaidų dubliavimą");
      if (pap && pg === "keitimas_nenumatytos") pre.push((b.aplinkybes ? be(b.aplinkybes) + " - šių aplinkybių" : "Pakeitimo būtinybė atsirado dėl aplinkybių, kurių") + " protingas ir apdairus " + Pk + " negalėjo numatyti rengdamas pirkimą, o pakeitimu iš esmės nepakeičiamas Sutarties pobūdis");
      if (pap && (pg === "keitimas_papildomi" || pg === "keitimas_nenumatytos") && b.verte != null) {
        var R = skaiciuokPap(b, S, c.bi);
        if (R.proc != null) pre.push("šio pakeitimo vertė - " + eur(b.verte) + " Eur be PVM, t. y. " + proc(R.proc) + " % " + (R.patikslinta ? "patikslintos" : "pradinės") + " Sutarties vertės");
      }
      if (pap && pg === "keitimas_mazos_vertes" && b.verte != null) {
        var R2 = skaiciuokPap(b, S, c.bi);
        if (R2.visoProc != null) pre.push("bendra Sutarties pakeitimų pagal " + cit(pg) + " vertė, įskaitant šį pakeitimą, yra " + eur(R2.viso) + " Eur be PVM, t. y. " + proc(R2.visoProc) + " % " + (R2.patikslinta ? "patikslintos" : "pradinės") +
          " Sutarties vertės, o pakeitimu iš esmės nepakeičiamas Sutarties pobūdis");
      }
      if (!pap && pg === "keitimas_neesminis" && esmVisiNe(b)) pre.push(esmSakinys(Tk));
      if (pap) {
        if (b.kainosBudas) pre.push("papildomų " + O[0] + " kaina apskaičiuota " + (b.kainosBudas === "ikainiai" ? "pagal Sutartyje nustatytus įkainius" : b.kainosBudas === "tvarka" ? "Sutartyje nustatyta kainos nustatymo tvarka" : "pagal " + link(Tk, "k") + " pasiūlymą" + (b.kainosPagrindimas ? " (" + be(b.kainosPagrindimas) + ")" : "")));
        /* Techninė užduotis (specifikacija) nauja redakcija - pirmas punktas: pagal ją aprašomi papildomi darbai (2026-12-01, LITGRID AB susitarimas) */
        if (b.tsKeiciama) {
          var tsPr = "Sutarties " + (b.tsPriedoNr || "___") + " priedas" + (b.tsPriedoPav ? " „" + b.tsPriedoPav + "“" : "");
          punktai.push({ tekstas: "Pakeisti " + tsPr.replace(/ priedas/, " priedą") + " ir išdėstyti jį nauja redakcija (Susitarimo " + c.priedas(tsPr + " (nauja redakcija)") + " priedas)." });
        }
        punktai.push({ tekstas: Tk + " įsipareigoja " + VEIKS[c.o][0] + ": " + (be(b.aprasymas) || "__________") + " (vertė - " + (b.verte != null ? eur(b.verte) : "__________") + " Eur be PVM)" + (b.atlikimoTerminas ? "; terminas - " + be(b.atlikimoTerminas) : "") + "." });
        if (b.samata) punktai.push({ tekstas: "Papildomų " + O[0] + " sąrašas ir kainos apskaičiavimas pateikti Susitarimo " + c.priedas("Papildomų " + O[0] + " sąrašas ir kainos apskaičiavimas") + " priede." });
        if (b.sustabdyta) punktai.push({ tekstas: "Sutarties vykdymas, sustabdytas " + (b.sustData ? dataZ(b.sustData) : "20__ m. ____________ d.") + (b.sustKaip ? " " + be(b.sustKaip) : "") + ", nuo Susitarimo įsigaliojimo dienos atnaujinamas." });
        var tm = (b.terminai || []).filter(function (x) { return x.pav || x.data; });
        if (tm.length) punktai.push({ tekstas: "Papildomų " + O[0] + " įvykdymo terminai:", sarasas: tm.map(function (x) { return (be(x.pav) || "__________") + " - ne vėliau kaip iki " + (x.data ? dataZ(x.data) : "20__ m. ____________ d."); }) });
        if (b.mokejimas === "etapais" && (b.mokejimai || []).length) {
          var Ms = mokejimuSuma(b);
          punktai.push({ tekstas: "Už " + ADJ[c.o][0] + " " + GAL[c.o] + " atsiskaitoma šiais etapais:", sarasas: b.mokejimai.map(function (x, i) {
            return (x.proc != null ? proc(x.proc, x.proc % 1 ? 2 : 0) : "___") + " proc. papildomų " + O[2] + " kainos" + (Ms.eilutes[i] != null ? " (" + eur(Ms.eilutes[i]) + " Eur be PVM)" : "") + " - " + (be(x.salyga) || "__________");
          }) });
        }
      } else {
        punktai.push({ tekstas: "Šalys susitaria, kad " + Tk + " " + VEIKS[c.o][1] + ": " + (be(b.aprasymas) || "__________") + " (vertė" + (b.vertesBudas === "ikainiai" ? " pagal Sutarties įkainius" : b.vertesBudas === "samatos" ? " pagal Sutarties sąmatas" : "") +
          " - " + (b.verte != null ? eur(b.verte) : "__________") + " Eur be PVM)." });
        if (b.samata) punktai.push({ tekstas: "Atsisakomų " + O[0] + " sąrašas ir vertės apskaičiavimas pateikti Susitarimo " + c.priedas("Atsisakomų " + O[0] + " sąrašas ir vertės apskaičiavimas") + " priede." });
      }
      if (b.rastoData || b.rastoNr) c.priedas(priedoRastas(b, kas));
      if (pasR) c.priedas(priedoRastas({ rastoData: b.pasiulymoData, rastoNr: b.pasiulymoNr }, Tk) + " (pasiūlymas)");
    } else if (b.tipas === "ter") {
      var T = TERMINAI[b.kas] || ["terminą", "termino"];
      pre.push(kas + " " + rastoTekstas(b) + " kreipėsi į " + link(kam, "g") + " dėl " + T[1] + " pratęsimo");
      if (b.priezastis) pre.push(be(b.priezastis));
      if (pg === "perziuros_salygos") pre.push((vp || "Sutartyje") + " numatyta galimybė pratęsti " + T[0] + (b.aplinkybe ? ", kai " + be(b.aplinkybe) : ""));
      if (pg === "keitimas_neesminis" && esmVisiNe(b)) pre.push(esmSakinys(Tk));
      if (pg === "keitimas_nenumatytos") pre.push((b.aplinkybes ? be(b.aplinkybes) + " - šių aplinkybių" : "Pratęsimo būtinybė atsirado dėl aplinkybių, kurių") + " protingas ir apdairus " + Pk + " negalėjo numatyti rengdamas pirkimą, o pratęsimu iš esmės nepakeičiamas Sutarties pobūdis");
      var dn = dienuTarp(b.dabartinis, b.naujas);
      punktai.push({ tekstas: "Pratęsti " + (vp ? vp + " nurodytą " : "") + T[0] + (dn > 0 ? " " + dn + " " + dienuKilm(dn) + " laikotarpiui, t. y." : "") + " iki " + (b.naujas ? dataZ(b.naujas) : "20__ m. ____________ d.") + (b.dabartinis ? " (iki šiol - " + dataZ(b.dabartinis) + ")" : "") + "." });
      if (b.grafikas) punktai.push({ tekstas: "Atnaujintas Sutarties vykdymo grafikas pateiktas Susitarimo " + c.priedas("Atnaujintas Sutarties vykdymo grafikas") + " priede." });
      if (b.rastoData || b.rastoNr) c.priedas(priedoRastas(b, kas));
    } else {
      if (b.priezastis) pre.push(be(b.priezastis));
      var sp = punktoTekstas(b.salygosDok, b.salygosPunktas);
      if (pg === "perziuros_salygos") pre.push((sp || "Sutartyje") + " numatyta tokio pakeitimo galimybė" + (b.galimybe ? " (" + be(b.galimybe) + ")" : ""));
      if (pg === "keitimas_neesminis" && esmVisiNe(b)) pre.push(esmSakinys(Tk));
      if (pg === "keitimas_nenumatytos") {
        pre.push((b.aplinkybes ? be(b.aplinkybes) + " - šių aplinkybių" : "Pakeitimo būtinybė atsirado dėl aplinkybių, kurių") + " protingas ir apdairus " + Pk + " negalėjo numatyti rengdamas pirkimą, o pakeitimu iš esmės nepakeičiamas Sutarties pobūdis");
        if (!b.kainaNesikeicia && b.verte != null) { var Rn = skaiciuokPap(b, S, c.bi); if (Rn.proc != null) pre.push("numatoma šio pakeitimo vertė - " + eur(b.verte) + " Eur be PVM, t. y. " + proc(Rn.proc) + " % " + (Rn.patikslinta ? "patikslintos" : "pradinės") + " Sutarties vertės"); }
      }
      if (b.kas === "priedas") {
        var pr = "Sutarties " + (b.priedoNr || "___") + " priedą" + (b.priedoPav ? " „" + b.priedoPav + "“" : "");
        punktai.push({ tekstas: "Pakeisti " + pr + " ir išdėstyti jį nauja redakcija (Susitarimo " + c.priedas("Sutarties " + (b.priedoNr || "___") + " priedas" + (b.priedoPav ? " „" + b.priedoPav + "“" : "") + " (nauja redakcija)") + " priedas)." });
      } else {
        punktai.push({ tekstas: "Pakeisti " + (vp ? vp.replace(/punkte$/, "punktą") : "Sutarties ____ punktą") + " ir išdėstyti jį taip:", citata: (b.redakcija || "__________").split(/\n+/) });
      }
    }
  }
  /* Vienašalis nutraukimas: pretenzija (papildomas terminas, CK 6.209 str. 3 d.) arba pranešimas apie nutraukimą (laiškas kitai Šaliai, pasirašo pirkimo vykdytojas). */
  function nutraukimoDok(S, b) {
    var s = S.sutartis, r = S.rengiamas, Pk = salisP(s), Tk = salisT(s), B = [], pg = blokoPagrindas(b), f = nutrF(s), ist = pg === "nutraukimas_istatymas", pret = b.etapas === "pretenzija";
    var sutG = sutartiesZodis(s.pavadinimasKilm, "sutartį") || "sutartį" + (s.pavadinimasKilm ? " „" + s.pavadinimasKilm + "“" : "");
    var tiek = grupe(s).length ? (s.tiekejoPav || "__________") + " ir kiti tiekėjų grupės nariai" : (s.tiekejoPav || "__________");
    B.push({ t: "p", tekstas: tiek + (s.tiekejoKodas ? ", juridinio asmens kodas " + s.tiekejoKodas : "") + (s.tiekejoAdresas ? ", " + s.tiekejoAdresas : "") });
    B.push({ t: "centras", tekstas: (r.data ? dataZ(r.data) : "20__ m. ____________ d.") + " Nr. " + (r.regNr || "__________") });
    B.push({ t: "centras", tekstas: r.vieta || "Vilnius" });
    B.push({ t: "antraste", tekstas: (pret ? "PRETENZIJA DĖL " : "PRANEŠIMAS DĖL VIENAŠALIO ") + (dataZ(s.data) || "20__ m. ____________ d.").toUpperCase() + " " + didz(s.pavadinimasKilm || "__________ sutarties") + " NR. " + (s.nr || "__________") + (pret ? " PAŽEIDIMO" : " NUTRAUKIMO") });
    B.push({ t: "p", tekstas: (s.pirkejoPav || "__________") + " (toliau - „" + Pk + "“) ir " + tiek + " (toliau - „" + Tk + "“) " + (dataZ(s.data) || "20__ m. ____________ d.") + " sudarė " + sutG + " Nr. " + (s.nr || "__________") + " (toliau - Sutartis)." });
    var faktai = be(b.pazeidimas) || "__________";
    if (ist) B.push({ t: "p", tekstas: "Paaiškėjo, kad " + (b.istPunktas ? IST_P[b.istPunktas][1] : "__________") + ": " + faktai + "." });
    else B.push({ t: "p", tekstas: Tk + " pažeidė Sutartį: " + faktai + (b.pazPunktas ? " (Sutarties " + b.pazPunktas.replace(/\s*punkt\S*$/, "") + " punktas)" : "") + "." });
    var np = nutrPunktas(b.dok, b.punktas, b.papunktis, "u");
    if (pret) {
      var pp = b.pretPunktas ? nutrPunktas(b.dok || "bendrųjų sąlygų", b.pretPunktas, "", "u") : "";
      var pt = [pp, pg === "ck_papildomas_terminas" ? ilgas("ck_papildomo_termino_nustatymas") : ""].filter(Boolean);
      B.push({ t: "p", tekstas: (pt.length ? "Vadovaudamasis " + pt.join(" ir ") + ", " : "") + Pk + " reikalauja ne vėliau kaip iki " + (b.terminasIki ? dataZ(b.terminasIki) : "20__ m. ____________ d.") + " ištaisyti nurodytą pažeidimą ir apie tai raštu informuoti " + link(Pk, "g") + "." });
      if (f && f.atsak) B.push({ t: "p", tekstas: "Pagal Sutarties " + (b.dok || "bendrųjų sąlygų") + " " + f.atsak[0] + " punktą " + Tk + " į šią pretenziją privalo atsakyti nedelsdamas, bet ne vėliau kaip per " + f.atsak[1] + " darbo dienas, nurodydamas, kokių priemonių imsis pažeidimui ištaisyti per nustatytą terminą." });
      B.push({ t: "p", tekstas: "Informuojame, kad jei per nurodytą terminą pažeidimas nebus ištaisytas, " + Pk + " vienašališkai nutrauks Sutartį" + (np ? " vadovaudamasis " + np : "") + " ir pareikalaus atlyginti dėl to patirtus nuostolius bei Sutartyje nustatytas netesybas." });
    } else {
      if (b.pretenzija === "taip") B.push({ t: "p", tekstas: Pk + " " + (b.pretenzijosData ? dataZ(b.pretenzijosData) : "20__ m. ____________ d.") + " pretenzija" + (b.pretenzijosNr ? " Nr. " + b.pretenzijosNr : "") + " pareikalavo ištaisyti pažeidimą iki " + (b.terminasIki ? dataZ(b.terminasIki) : "20__ m. ____________ d.") + ", tačiau per nustatytą terminą pažeidimas " + (b.pasalinta === "dalis" ? "ištaisytas tik iš dalies" : "neištaisytas") + "." });
      if (pg === "ck_esminis_pazeidimas") {
        var k4 = KR.slice(0, 4).filter(function (q) { return b.kr[q[0]] === "taip"; });
        if (b.esmPunktas) B.push({ t: "p", tekstas: "Pagal Sutarties " + b.esmPunktas.replace(/\s*punkt\S*$/, "") + " punktą toks pažeidimas laikomas esminiu Sutarties pažeidimu." });
        else B.push({ t: "p", tekstas: "Šis pažeidimas yra esminis Sutarties pažeidimas" + (k4.length ? ": " + k4.map(function (q) { return KR_TEKSTAS[q[0]](s); }).join(", ") : "") + "." });
      } else if (nutrEsminis(b) === true) B.push({ t: "p", tekstas: "Šis pažeidimas yra esminis Sutarties pažeidimas." });
      var teise = ist ? [b.istPunktas ? IST_P[b.istPunktas][0] : "nutraukimas_istatymas"] : pg === "ck_esminis_pazeidimas" ? ["ck_esminis_pazeidimas"] : pg === "ck_papildomas_terminas" ? ["ck_papildomas_terminas"] : ["ck_sutartyje_numatyti"];
      B.push({ t: "p", tekstas: "Atsižvelgdamas į tai, vadovaudamasis " + teise.map(ilgas).filter(Boolean).join(", ") + (np ? " ir " + np : "") + ", " + Pk + " vienašališkai nutraukia Sutartį." });
      var ik = b.ispejimas == null ? "__" : String(b.ispejimas);
      var kada = b.nutraukimoData ? "Sutartis laikoma nutraukta nuo " + dataZ(b.nutraukimoData)
        : "Sutartis laikoma nutraukta " + (b.kitaDiena ? "kitą dieną po to, kai pasibaigia " + ik + " dienų įspėjimo terminas" : "pasibaigus " + ik + " dienų įspėjimo terminui") + ", skaičiuojamas nuo šio pranešimo gavimo dienos";
      var sal = f && f.pasalinus && b.punktasS === "forma" && !ist && b.pasalinta !== "dalis" && pg !== "ck_papildomas_terminas";
      B.push({ t: "p", tekstas: kada + (sal ? ", jeigu iki tol " + Tk + " neištaisys pažeidimo (Sutarties " + (b.dok || "bendrųjų sąlygų") + " " + f.pasalinus + " punktas)" : "") + "." });
      var pas = [];
      if (b.bauda === "taip") pas.push(Pk + " reikalauja sumokėti " + (b.baudosSuma != null ? eur(b.baudosSuma) : "__________") + " Eur baudą" + (b.baudosPunktas ? ", nustatytą " + nutrPunktas(b.baudosDok, b.baudosPunktas, "", "e") : "") + ", ir atlyginti dėl Sutarties nutraukimo patirtus nuostolius, kurių nepadengia bauda.");
      if (b.uztikrinimas === "taip") pas.push(Pk + " pareikalaus išmokėti Sutarties įvykdymo užtikrinimo sumą.");
      if (b.pareigosPunktas) pas.push(Tk + " privalo įvykdyti " + nutrPunktas(b.dok || "bendrųjų sąlygų", b.pareigosPunktas, "", "e") + " nustatytas pareigas.");
      if (b.atsiskaitymas) pas.push(be(b.atsiskaitymas) + ".");
      pas.forEach(function (x) { B.push({ t: "p", tekstas: x }); });
      B.push({ t: "p", tekstas: "Sutarties nutraukimas nepanaikina teisės reikalauti atlyginti nuostolius ir sumokėti netesybas, o Sutarties sąlygos dėl ginčų nagrinėjimo tvarkos lieka galioti." });
      if (nutrEsminis(b) === true) B.push({ t: "p", tekstas: "Informuojame, kad vadovaujantis " + ilgas("nutraukimas_skelbimas") + ", Centrinėje viešųjų pirkimų informacinėje sistemoje bus paskelbta informacija apie " + link(Tk, "g") + " kaip Sutarties neįvykdžiusį ar netinkamai ją įvykdžiusį tiekėją. " + Tk + " turi teisę Centrinėje viešųjų pirkimų informacinėje sistemoje pateikti paaiškinimą." });
    }
    B.push({ t: "parasai", kaire: link(Pk, "k") + " vardu:", desine: "" });
    return { pavadinimas: (pret ? "Pretenzija dėl sutarties Nr. " : "Pranešimas dėl vienašalio sutarties Nr. ") + (s.nr || "") + (pret ? " pažeidimo" : " nutraukimo"), blokai: B, priedai: [] };
  }
  /* Esminio pažeidimo kriterijai pranešimo tekstui (CK 6.217 str. 2 d.) */
  var KR_TEKSTAS = { negauna: function (s) { return salisP(s) + " iš esmės negauna to, ko tikėjosi pagal Sutartį"; }, griezta: function () { return "griežtas pažeistos sąlygos laikymasis Sutartyje turi esminės reikšmės"; },
    tycia: function () { return "prievolė neįvykdyta tyčia ar dėl didelio neatsargumo"; }, ateityje: function () { return "neįvykdymas duoda pagrindo manyti, kad Sutartis nebus įvykdyta ir ateityje"; } };

  function susitarimas(S) {
    var nb = nutrisBlokas(S);
    if (nb) return valykTaskus(nutraukimoDok(S, nb));
    var s = S.sutartis, r = S.rengiamas, Pk = salisP(s), Tk = salisT(s), B = [], pre = [], punktai = [], priedai = [];
    var sutG = sutartiesZodis(s.pavadinimasKilm, "sutartį") || "sutartį" + (s.pavadinimasKilm ? " „" + s.pavadinimasKilm + "“" : "");
    function priedas(pav) { priedai.push(pav); return priedai.length; }

    B.push({ t: "antraste", tekstas: "SUSITARIMAS NR. " + (r.nr || "___") });
    B.push({ t: "antraste", tekstas: "DĖL " + (dataZ(s.data) || "20__ m. ____________ d.").toUpperCase() + " " + didz(s.pavadinimasKilm || "__________ sutarties") + " NR. " + (s.nr || "__________") + " PAKEITIMO" });
    B.push({ t: "centras", tekstas: (r.data ? dataZ(r.data) : "20__ m. ____________ d.") + " Nr. " + (r.regNr || "__________") });
    B.push({ t: "centras", tekstas: r.vieta || "Vilnius" });
    /* Tiekėjo pakeitimas: naujasis tiekėjas (ar subtiekėjas, kai perkantysis subjektas prisiima įsipareigojimus jam) - trečioji Šalis;
       kai pasirašo tik naujasis tiekėjas (pradinis išregistruotas) - jis vietoje pradinio */
    var sb = r.blokai.filter(function (x) { return x.tipas === "salis"; })[0], sbPg = sb ? blokoPagrindas(sb) : "", NT = naujas(s), trecia = null, beSeno = false;
    if (sb) {
      if (sbPg === "keitimas_salies_subtiekejai") trecia = { pav: sb.subPav, kodas: sb.subKodas, adresas: sb.subAdresas, vardas: subVardas(s), k: link(subVardas(s), "k") };
      else if (sb.pasiraso === "naujas") beSeno = true;
      else trecia = { pav: sb.pav, kodas: sb.kodas, adresas: sb.adresas, vardas: NT, k: naujas(s, "k") };
    }
    B.push({ t: "p", tekstas: salisSuRekv(s.pirkejoPav, Pk, s.pirkejoKodas, s.pirkejoAdresas, trecia ? "iš vienos pusės," : "iš vienos pusės, ir") });
    if (beSeno) B.push({ t: "p", tekstas: salisSuRekv(sb.pav, NT, sb.kodas, sb.adresas, "iš kitos pusės,") });
    else B.push({ t: "p", tekstas: grupe(s).length ? grupesTekstas(s, Tk, trecia ? "ir" : "") : salisSuRekv(s.tiekejoPav, Tk, s.tiekejoKodas, s.tiekejoAdresas, trecia ? "ir" : "iš kitos pusės,") });
    if (trecia) B.push({ t: "p", tekstas: salisSuRekv(trecia.pav, trecia.vardas, trecia.kodas, trecia.adresas, "iš kitos pusės,") });
    B.push({ t: "p", tekstas: "toliau " + (beSeno ? Pk + " ir " + NT : trecia ? Pk + ", " + Tk + " ir " + trecia.vardas : Pk + " ir " + Tk) + " kartu vadinami Šalimis, o kiekvienas atskirai - Šalimi," });
    B.push({ t: "p", tekstas: "ATSIŽVELGDAMOS Į TAI, KAD:", pusjuodis: true });

    pre.push((sb ? Pk + " ir " + (beSeno ? (s.tiekejoPav || "__________") + " (toliau - „" + Tk + "“)" : Tk) : "Šalys") + " " + (dataZ(s.data) || "20__ m. ____________ d.") + " sudarė " + sutG + " Nr. " + (s.nr || "__________") + " (toliau - Sutartis)");
    if (S.ankstesni.length) {
      pre.push("Sutartis buvo pakeista: " + S.ankstesni.map(function (a, i) {
        return (a.data ? dataZ(a.data) : "20__ m. ____________ d.") + " susitarimu" + (a.nr ? " Nr. " + a.nr : "") + (a.regNr && a.regNr !== s.nr ? " (registracijos Nr. " + a.regNr + ")" : "") + (a.esme ? " dėl " + a.esme : "");
      }).join("; "));
    }
    var pagr = [], Rz = rezultatas(S), papAts = r.blokai.some(function (x) { return x.tipas === "pap" || x.tipas === "ats"; }), kainosVieta = null, gar = { sumos: false, terminas: false };
    var o = objektas(s), O = OBJ[o];
    r.blokai.forEach(function (b, bi) {
      var pg = blokoPagrindas(b);
      if (pg && pagr.indexOf(pg) < 0) pagr.push(pg);
      if (!kainosVieta && b.kainosPunktas && (b.tipas === "ind" || b.tipas === "pap" || b.tipas === "ats")) kainosVieta = punktoTekstas(b.kainosDok, b.kainosPunktas, "punkte");
      if (b.garantija === "taip") { if (b.tipas === "ter") gar.terminas = true; else gar.sumos = true; }
      if (b.tipas === "ind") {
        var R = skaiciuokInd(b, S), t = b.taisykle, kas = b.iniciatorius === "pirkejas" ? Pk : Tk, kam = b.iniciatorius === "pirkejas" ? Tk : Pk, vp = punktoTekstas(b.dok, b.punktas);
        pre.push(kas + " " + rastoTekstas(b) + " kreipėsi į " + link(kam, "g") + " dėl Sutarties kainos perskaičiavimo" +
          (b.aktas === "taip" ? " ir pateikė perskaičiavimo aktą" + (b.aktoData ? " (" + dataZ(b.aktoData) + ")" : "") : ""));
        pre.push((vp || "Sutartyje") + " nustatytos Sutarties kainos peržiūros dėl kainų indekso pokyčio sąlygos ir tvarka");
        if (R.slenkstis) pre.push(R.slenkstis.pav + " per laikotarpį nuo " + laikZ(b, b.pradzia) + " iki " + laikZ(b, b.pabaiga) + " pakito " + proc(R.slenkstis.pokytis) + " %" +
          (R.slenkstis.reikia != null ? ", o Sutartyje nustatyta riba - " + (t.grieztas ? "daugiau kaip " : "ne mažiau kaip ") + proc(R.slenkstis.reikia, 2) + " %" : ""));
        pre.push("Sutarties dalies, kuriai taikomas perskaičiavimas, vertė yra " + eur(R.perskaiciuojama) + " Eur be PVM");
        var visiOsp = b.eilutes.every(function (e) { return !!e.indeksas && !eurostatInd(e.indeksas); });
        /* Eurostat (2026-11-30): visos eilutės - ES suderintas indeksas su ta pačia serija - serija antraštėje; kitaip - eilutėje */
        var hs = b.eilutes.every(function (e) { return eurostatInd(e.indeksas) && e.serija; }) && b.eilutes.every(function (e) { return e.serija === b.eilutes[0].serija && e.indeksas === b.eilutes[0].indeksas; }) ? b.eilutes[0].serija : "";
        punktai.push({ tekstas: "Perskaičiuoti Sutarties kainą " + (vp ? vp + " nustatyta tvarka" : "Sutartyje nustatyta tvarka") + ", naudojant šias " +
            (hs ? "Eurostat skelbiamo " + esKilm(b.eilutes[0].indeksas) + " (" + serijosPav(hs) + ") reikšmes:" : visiOsp ? "Valstybės duomenų agentūros Oficialiosios statistikos portale skelbiamų indeksų reikšmes:" : "indeksų reikšmes:"),
          sarasas: [].concat.apply([], R.eilutes.map(function (e) {
            var be = b.eilutes[e.i], sal = !be.indeksas && be.saltinis ? " (šaltinis - " + be.saltinis + ")" : "", o = [];
            var kl = eurostatInd(be.indeksas) ? esKilm(be.indeksas) + (hs ? "" : " (Eurostat" + (be.serija ? ", " + serijosPav(be.serija) : "") + ")") : indKilm(e.pav);
            o.push(kl + sal + " reikšmė laikotarpio pradžioje (" + laikZ(b, b.pradzia) + ") - " + fiks(e.pr, 4));
            o.push(kl + " reikšmė laikotarpio pabaigoje (" + laikZ(b, b.pabaiga) + ") - " + fiks(e.pb, 4));
            /* pokytis - tiek skaitmenų, kiek reikia koeficientui pagal formą („24,846 %, K = 1,248“, ne „24,85 %“, iš kurio atrodytų 1,2485 -> 1,249; 2026-12-01) */
            o.push(kl + " pokytis yra " + proc(e.pokytis, t.formule !== "proc" && t.kTikslumas > 2 ? t.kTikslumas : 2) + " %" + (e.taikoma || e.suSuma ?
              (t.formule === "proc" ? ", perskaičiavimui taikomas kainų pokytis k = " + kTekstas(e.K, t) : ", pokyčio koeficientas K = " + kTekstas(e.K, t)) + (e.taikoma ? ", taikomas " + e.taikoma : "") : ""));
            if (e.vntNauja != null) o.push("perskaičiuotas vieno mokėjimo įkainis - " + eur(e.vntNauja) + " Eur be PVM (iki šio perskaičiavimo - " + eur(e.vnt) + " Eur be PVM), perskaičiuojamų mokėjimų skaičius - " + e.kiekis);
            return o;
          })) });
        var pv = R.pvm, kp = punktoTekstas(b.kainosDok, b.kainosPunktas, "punkte"), pvF = pvForma(s), TU = "__________";
        /* Kai keičiama ir apimtis, kainos punktas vienas - po visų pakeitimų. */
        if (!papAts && pvF) {
          /* SS 5.3.1.2.5 (5.3.3.5): perskaičiuota Pradinė Sutarties vertė - priimta ir apmokėta dalis lieka, neišpirkta perskaičiuojama */
          var nev = Rz.nevykdyta || R.nauja == null, apm = R.sena != null && R.perskaiciuojama != null ? r2(R.sena - R.perskaiciuojama) : null;
          punktai.push({ tekstas: "Perskaičiuoti Pradinę Sutarties vertę ir nustatyti ją tokią:", sarasas: (apm != null && apm > 0.005 ? ["už priimtą ir apmokėtą (išpirktą) Sutarties dalį taikoma iki šio perskaičiavimo galiojusi kaina - " + eur(apm) + " Eur be PVM"] : []).concat([
            "likusiai neišpirktai Sutarties daliai taikoma perskaičiuota kaina - " + (nev || apm == null ? TU : eur(r2(R.nauja - apm))) + " Eur be PVM",
            "perskaičiuota Pradinė Sutarties vertė - " + (nev ? TU : eur(R.nauja)) + " Eur be PVM"]) });
          punktai.push({ tekstas: "Pakeisti " + (kp || punktoTekstas("specialiųjų sąlygų", pvF.kaina, "punkte")) + " nurodytas sumas ir nustatyti jas tokias:", sarasas: [
            "Pradinės Sutarties vertė Eur be PVM: " + (nev ? TU : eur(R.nauja)) + " Eur", "PVM: " + (nev || !pv ? TU : eur(pv.pvm)) + " Eur",
            (pvF.vpt ? "Sutarties kaina su PVM: " : "Sutarties kaina Eur su PVM: ") + (nev || !pv ? TU : eur(pv.viso)) + " Eur"] });
        } else if (!papAts) punktai.push({ tekstas: (kp ? "Pakeisti " + kp + " nurodytą Sutarties kainą ir nustatyti" : "Nustatyti") + ", kad perskaičiuota Sutarties kaina yra " + (Rz.nevykdyta ? "__________" : eur(R.nauja)) + " Eur be PVM" +
          (pv && !Rz.nevykdyta ? ", PVM - " + eur(pv.pvm) + " Eur, iš viso - " + eur(pv.viso) + " Eur su PVM." : ".") });
        priedas(priedoRastas(b, kas));
        if (b.aktas === "taip") priedas("Perskaičiavimo aktas");
        if (b.skaiciavimoPriedas) priedas("Sutarties kainos perskaičiavimo skaičiavimas");
        /* kitos Šalies įkainių lentelė, pridedama perskaičiuota, - tas pats priedas „Perskaičiuoti įkainiai“ (ne du) */
        var zinIk = b.zinPriedas && R.zin && R.zin.ikainiai;
        if (b.ikainiuPriedas || zinIk) punktai.push({ tekstas: "Perskaičiuoti įkainiai nurodyti šio Susitarimo " + priedas("Perskaičiuoti įkainiai") + " priede." });
        if (b.zinPriedas && R.zin && !zinIk) punktai.push({ tekstas: "Perskaičiuotos sumos pagal žiniaraščio eilutes nurodytos šio Susitarimo " + priedas("Perskaičiuotas žiniaraštis") + " priede." });
        if (b.taikymas) punktai.push({ tekstas: b.taikymas });
      } else if (b.tipas === "pap" || b.tipas === "ats" || b.tipas === "ter" || b.tipas === "kit") {
        naujiTekstai(b, S, { pre: pre, punktai: punktai, priedas: priedas, Pk: Pk, Tk: Tk, O: O, o: o, bi: bi });
      } else if (b.tipas === "salis") {
        salisTekstai(b, S, { pre: pre, punktai: punktai, priedas: priedas, Pk: Pk, Tk: Tk, NT: NT });
      } else if (b.tipas === "sub") {
        var z = forma(s).sub, vard = (b.pav || "__________") + (b.kodas ? " (juridinio asmens kodas " + b.kodas + ")" : ""), spk = punktoTekstas(b.dok, b.punktas);
        pre.push(Tk + " " + rastoTekstas(b) + " kreipėsi į " + link(Pk, "g") + ", prašydamas leisti " +
          (b.veiksmas === "keiciamas" ? link(z, "g") + " " + (b.senas || "__________") + " pakeisti " + link(z, "i") + " " + vard : "pasitelkti naują " + link(z, "g") + " " + vard) +
          (b.darbai ? " ir perduoti jam " + b.darbai : ""));
        if (spk) pre.push(spk + " nustatyta " + link(z, "kd") + " pasitelkimo ir keitimo tvarka");
        if (b.ivertinta) pre.push(Pk + ", įvertinęs " + link(Tk, "k") + " pateiktus " + link(z, "k") + " " + (b.pav || "__________") + " dokumentus, nustatė, kad jie atitinka pirkimo dokumentų ir Sutarties reikalavimus");
        var prd = b.priedoNr ? "Sutarties " + b.priedoNr + " priedą" + (b.priedoPav ? " „" + b.priedoPav + "“" : "") : "";
        punktai.push({ tekstas: prd ? "Pakeisti " + prd + (b.veiksmas === "keiciamas" ? ", vietoje " + link(z, "k") + " " + (b.senas || "__________") + " įrašant " + link(z, "g") + " " + (b.pav || "__________") + "." : ", į jį įtraukiant " + link(z, "g") + " " + (b.pav || "__________") + ".")
          : Pk + " sutinka, kad " + Tk + " Sutarčiai vykdyti " + (b.veiksmas === "keiciamas" ? "vietoje " + link(z, "k") + " " + (b.senas || "__________") + " " : "") + "pasitelktų " + link(z, "g") + " " + (b.pav || "__________") + "." });
        punktai.push({ tekstas: Tk + " užtikrina ir atsako už " + link(z, "n") + " " + (b.pav || "__________") + " perduotų įsipareigojimų tinkamą įvykdymą." });
        priedas(priedoRastas(b, Tk) + " su priedais");
        if (b.priedoNr) priedas("Sutarties " + b.priedoNr + " priedas" + (b.priedoPav ? " „" + b.priedoPav + "“" : "") + " (nauja redakcija)");
      } else {
        var kn = b.kieno === "pirkejo" ? link(Pk, "k") : b.kieno === "tiekejo" ? link(Tk, "k") : "Šalių", apk = punktoTekstas(b.dok, b.punktas);
        pre.push((b.priezastis ? b.priezastis.replace(/[.;,]+$/, "") + (beTodel(b.priezastis) ? ", keičiami " : ", todėl keičiami ") : "pasikeitė ") + kn + " atsakingi asmenys, nurodyti " + (apk || "Sutartyje"));
        punktai.push({ tekstas: "Pakeisti " + (apk ? apk.replace(/punkte$/, "punktą") : "Sutarties ____ punktą") + " ir išdėstyti jį taip:", citata: (b.redakcija || "__________").split(/\n+/) });
      }
    });
    if (papAts) {
      var pv2 = Rz.pvm;
      /* Kainos sudėtis (kaip LITGRID AB susitarimuose): kaina iki šio Susitarimo (ar perskaičiuota), papildomi ir atsisakomi - kai žinomos visos sumos */
      var bazeK = Rz.ind && !Rz.nevykdyta ? Rz.ind.nauja : Rz.sena, sud = null;
      if (Rz.galutine != null && bazeK != null && Math.abs(r2(bazeK + Rz.papildomi - Rz.atsisakomi) - Rz.galutine) < 0.005) {
        /* pradinė kaina įvardijama - nuo jos skaičiuojamos 97 str. 2 d. ribos (parengto susitarimo patikra ją atpažįsta) */
        /* sumos ir su PVM (kaip LITGRID AB susitarimuose: „X Eur be PVM / Y Eur su PVM“) */
        var prad = s.pradineVerte, sp = function (x) { var q = suPvm(x); return eur(x) + " Eur be PVM" + (q ? " / " + eur(q.viso) + " Eur su PVM" : ""); };
        sud = [prad != null && Math.abs(prad - bazeK) < 0.005 && !Rz.ind ? "pradinė Sutarties kaina - " + sp(bazeK) :
          "kaina pagal Sutartį " + (Rz.ind && !Rz.nevykdyta ? "po perskaičiavimo" : "iki šio Susitarimo") + " - " + sp(bazeK) + (prad != null ? " (pradinė Sutarties kaina - " + sp(prad) + ")" : "")];
        if (Rz.papildomi) sud.push("papildomų " + O[2] + " kaina - " + sp(Rz.papildomi));
        if (Rz.atsisakomi) sud.push("atsisakomų " + O[2] + " vertė (atimama) - " + sp(Rz.atsisakomi));
      }
      punktai.push({ tekstas: (kainosVieta ? "Pakeisti " + kainosVieta + " nurodytą Sutarties kainą ir nustatyti" : "Nustatyti") + ", kad Sutarties kaina " +
        (Rz.ind ? "po perskaičiavimo ir " : "") + (Rz.papildomi && Rz.atsisakomi ? "įvertinus " + ADJ[o][0] + " ir " + ADJ[o][1] + " " : Rz.papildomi ? "įvertinus " + ADJ[o][0] + " " : "įvertinus " + ADJ[o][1] + " ") + GAL[o] + " yra " +
        (Rz.galutine != null ? eur(Rz.galutine) : "__________") + " Eur be PVM" + (pv2 ? ", PVM - " + eur(pv2.pvm) + " Eur, iš viso - " + eur(pv2.viso) + " Eur su PVM." : ".") +
        (sud ? " Šią kainą sudaro:" : ""), sarasas: sud || undefined });
    } else if (!Rz.ind && r.blokai.some(function (x) { return (x.tipas === "ter" || x.tipas === "kit") && x.kainaNesikeicia; })) {
      punktai.push({ tekstas: "Susitarimu Sutarties kaina nekeičiama." });
    }
    /* Užtikrinimo suma apskaičiuota (procentas nuo Sutarties kainos po susitarimo ar kitos sumos; 2026-12-01, LITGRID AB susitarimas) */
    var U = skaiciuokUzt(S), up = U ? punktoTekstas(U.b.uztDok, U.b.uztPunktas, "punktu") : "";
    if (U && gar.sumos) punktai.push({ tekstas: (up ? "Vadovaujantis " + up + ", " : "") + Tk + " ne vėliau kaip per 10 darbo dienų nuo Susitarimo pasirašymo pateikia " + link(Pk, "n") +
      " atnaujintą Sutarties įvykdymo užtikrinimą, kurio suma ne mažesnė kaip " + (U.suma != null ? eur(U.suma) : "__________") + " Eur (" + proc(U.proc, U.proc % 1 ? 2 : 0) + " proc. " + (U.aprasas || "__________") +
      (U.b.uztBaze === "kita" && U.baze != null ? " - " + eur(U.baze) + " Eur" : "") + ")" + (gar.terminas ? " ir kurio galiojimas pratęstas pagal pratęstą terminą" : "") +
      ", perskaičiuoja draudimo sumas" + (gar.terminas ? " ir pratęsia draudimo galiojimą" : "") + " bei pateikia tai patvirtinančius dokumentus." });
    else if (gar.sumos || gar.terminas) punktai.push({ tekstas: Tk + " ne vėliau kaip per 10 darbo dienų nuo Susitarimo pasirašymo " +
      (gar.sumos && gar.terminas ? "perskaičiuoja Sutarties įvykdymo užtikrinimo ir draudimo sumas, pratęsia jų galiojimą" : gar.sumos ? "perskaičiuoja Sutarties įvykdymo užtikrinimo ir draudimo sumas" : "pratęsia Sutarties įvykdymo užtikrinimo ir draudimo galiojimą pagal pratęstą terminą") +
      " ir pateikia " + link(Pk, "n") + " tai patvirtinančius dokumentus." });
    pagr.forEach(function (k) { pre.push("vadovaujantis " + ilgas(k) + ", " + pagrindas(k).sakinys); });
    pre.forEach(function (x, i) { B.push({ t: "raide", zyme: RAIDES.charAt(i) + ")", tekstas: x + (i === pre.length - 1 ? "," : ";") }); });
    B.push({ t: "p", tekstas: "Šalys sudarė šį susitarimą dėl Sutarties pakeitimo (toliau - Susitarimas), kuriuo susitarė:" });

    var n = 0;
    function punktas(o) {
      n++;
      B.push({ t: "punktas", nr: n + ".", tekstas: o.tekstas });
      (o.sarasas || []).forEach(function (x, i, a) { B.push({ t: "bruksnys", tekstas: x + (i === a.length - 1 ? (/\.$/.test(x) ? "" : ".") : ";") }); });
      (o.citata || []).forEach(function (x, i, a) { B.push({ t: "citata", tekstas: (i === 0 ? "„" : "") + x + (i === a.length - 1 ? (/[.!?]$/.test(x) ? "“" : "“.") : "") }); });
    }
    punktai.forEach(punktas);
    punktas({ tekstas: "Kitos Sutarties sąlygos nekeičiamos ir lieka galioti visa apimtimi." });
    punktas({ tekstas: "Visus Šalių tarpusavio santykius, atsirandančius iš Susitarimo ir neaptartus jo sąlygose, reglamentuoja Sutartis ir Lietuvos Respublikos teisės aktai." });
    punktas({ tekstas: "Susitarimas įsigalioja nuo jo sudarymo momento ir tampa neatskiriama Sutarties dalimi." });
    punktas({ tekstas: "Susitarimas pasirašytas Šalių kvalifikuotais elektroniniais parašais." });
    if (priedai.length) {
      punktas({ tekstas: "Susitarimo priedai yra neatskiriama šio Susitarimo dalis. Prie Susitarimo pridedama:" });
      priedai.forEach(function (x, i) { B.push({ t: "papunktis", nr: n + "." + (i + 1) + ".", tekstas: (i + 1) + " priedas. " + x + "." }); });
    }
    if (beSeno) B.push({ t: "parasai", kaire: link(Pk, "k") + " vardu:", desine: naujas(s, "k") + " vardu:" });
    else if (trecia) B.push({ t: "parasai", kaire: link(Pk, "k") + " vardu:", desine: link(Tk, "k") + " vardu:", trecia: trecia.k + " vardu:" });
    else B.push({ t: "parasai", kaire: link(Pk, "k") + " vardu:", desine: link(Tk, "k") + " vardu:" });
    return valykTaskus({ pavadinimas: "Susitarimas Nr. " + (r.nr || "") + " dėl sutarties Nr. " + (s.nr || "") + " pakeitimo", blokai: B, priedai: priedai });
  }

  /* Tiekėjo pakeitimo preambulė ir punktai */
  function salisTekstai(b, S, c) {
    var s = S.sutartis, pg = blokoPagrindas(b), Pk = c.Pk, Tk = c.Tk, NT = c.NT, Z = subVardas(s);
    var kas = b.kreipesi === "pirkejas" ? Pk : b.kreipesi === "naujas" ? NT : b.kreipesi === "sub" ? Z : Tk, kam = b.kreipesi === "pirkejas" ? Tk : Pk;
    var kasK = b.kreipesi === "naujas" ? naujas(s, "k") : link(kas, "k");
    var rastas = kasK + " " + (b.rastoData ? dataZ(b.rastoData) : "20__ m. ____________ d.") + " raštas" + (b.rastoNr ? " Nr. " + b.rastoNr : "") + (b.rastoPav ? " „" + b.rastoPav + "“" : "");
    if (pg === "keitimas_salies_subtiekejai") {
      if (b.tiesioginis) c.pre.push("Pirkimo dokumentuose buvo nustatyta tiesioginio atsiskaitymo su subtiekėjais galimybė");
      c.pre.push(kas + " " + rastoTekstas(b) + " kreipėsi į " + link(kam, "g") + " dėl " + link(Tk, "k") + " įsipareigojimų " + link(Z, "k") + " atžvilgiu prisiėmimo");
      c.punktai.push({ tekstas: Pk + " prisiima " + link(Tk, "k") + " įsipareigojimus " + link(Z, "k") + " atžvilgiu: " + (be(b.isipareigojimai) || "__________") + "." });
      c.punktai.push({ tekstas: "Kitos " + link(Tk, "k") + " teisės ir pareigos pagal Sutartį nesikeičia." });
      c.priedas(rastas);
      return;
    }
    var dalis = b.apimtis === "dalis";
    var apim = dalis ? "dalį " + link(Tk, "k") + " teisių ir pareigų pagal Sutartį (" + (be(b.dalisAprasas) || "__________") + ")" : "visas " + link(Tk, "k") + " teises ir pareigas pagal Sutartį";
    var nuoKada = b.perimaNuo ? " nuo " + dataZ(b.perimaNuo) : "";
    if (pg === "keitimas_salies_perimimas") {
      c.pre.push("Dėl " + link(Tk, "k") + " " + (BUDAI[b.budas] && BUDAI[b.budas][1] ? BUDAI[b.budas][1] : "__________") + (b.dokumentas ? " (" + be(b.dokumentas) + ")" : "") + " " + NT + nuoKada + " perima " + apim);
    } else {
      var vp = punktoTekstas(b.dok, b.punktas);
      c.pre.push((vp || "Sutartyje") + " numatyta Sutarties šalies pakeitimo sąlyga" + (b.galimybe ? ": " + be(b.galimybe) : ""));
      c.pre.push("Įgyvendinant šią sąlygą, " + NT + nuoKada + " perima " + apim);
    }
    c.pre.push(kas + " " + rastoTekstas(b) + " kreipėsi į " + link(kam, "g") + " dėl tiekėjo pakeitimo");
    if (b.kvalifikacija) c.pre.push(Pk + ", įvertinęs " + naujas(s, "k") + " pateiktus dokumentus, nustatė, kad " + NT + " atitinka " + (pg === "keitimas_salies_perimimas" ? "pirkimo dokumentuose nustatytus " + kvalifReik() : "Sutarties sąlygoje nustatytus reikalavimus"));
    if (pg === "keitimas_salies_perimimas" && b.nekeicia) c.pre.push("Tiekėjo pakeitimas nelemia kitų esminių Sutarties pakeitimų");
    if (b.uztikrinimas === "galioja") c.pre.push("Sutarties įvykdymo užtikrinimą išdavęs asmuo patvirtino, kad užtikrinimas galioja " + naujas(s, "k") + " įsipareigojimams");
    var nuo = b.perimaNuo ? "Nuo " + dataZ(b.perimaNuo) : "Nuo Susitarimo įsigaliojimo dienos";
    if (dalis) {
      c.punktai.push({ tekstas: nuo + " " + NT + " perima šias " + link(Tk, "k") + " teises ir pareigas pagal Sutartį: " + (be(b.dalisAprasas) || "__________") + "." });
      c.punktai.push({ tekstas: "Dėl likusios Sutarties dalies Sutarties šalimi lieka " + Tk + "." });
    } else c.punktai.push({ tekstas: nuo + " " + NT + " perima visas " + link(Tk, "k") + " teises ir pareigas pagal Sutartį ir tampa Sutarties šalimi vietoje " + link(Tk, "k") + "." });
    c.punktai.push({ tekstas: NT + " Sutartį vykdo Sutartyje nustatytomis sąlygomis: dėl tiekėjo pakeitimo Sutarties kaina, įkainiai, terminai ir kitos sąlygos nesikeičia." });
    if (b.ankstesni) c.punktai.push({ tekstas: NT + " atsako ir už " + link(Tk, "k") + " įsipareigojimus pagal Sutartį, atsiradusius iki teisių ir pareigų perėmimo, bet neįvykdytus." });
    if (b.uztikrinimas === "taip") c.punktai.push({ tekstas: NT + " ne vėliau kaip per 10 darbo dienų nuo Susitarimo pasirašymo pateikia " + link(Pk, "n") + " Sutartyje reikalaujamus įvykdymo užtikrinimo ir draudimo dokumentus, išduotus " + naujas(s, "k") + " vardu." });
    c.priedas(rastas);
    if (pg === "keitimas_salies_perimimas" && b.dokumentas) c.priedas("Teisių ir pareigų perėmimą patvirtinančio dokumento (" + be(b.dokumentas) + ") kopija");
  }
  function sutartiesEilutes(S) {
    var s = S.sutartis;
    return [["Sutartis", (s.pavadinimasKilm ? sutartiesZodis(s.pavadinimasKilm, "sutartis") || s.pavadinimasKilm : "") + (s.nr ? " Nr. " + s.nr : "")], ["Sudaryta", dataZ(s.data)],
      [salisP(s), s.pirkejoPav], [salisT(s), s.tiekejoPav + (s.tiekejoKodas ? " (" + s.tiekejoKodas + ")" : "")]].filter(function (x) { return x[1]; });
  }
  function skaiciavimoDok(S) {
    var b = S.rengiamas.blokai.filter(function (x) { return x.tipas === "ind"; })[0];
    if (!b) return null;
    var R = skaiciuokInd(b, S), t = b.taisykle, B = [], I = global.GP_OSP_INDEKSAI;
    B.push({ t: "antraste", tekstas: "SUTARTIES KAINOS PERSKAIČIAVIMO SKAIČIAVIMAS" });
    B.push({ t: "lentele", plociai: [28, 72], eilutes: sutartiesEilutes(S).concat([["Kainos peržiūros nuostata", punktoTekstas(b.dok, b.punktas, "punktas") || "nenurodyta"], ["Laikotarpis", laikZ(b, b.pradzia) + " - " + laikZ(b, b.pabaiga) + (R.men != null ? " (" + R.men + " mėn.)" : "")]]) });
    B.push({ t: "p", tekstas: "Indeksų reikšmės", pusjuodis: true });
    B.push({ t: "lentele", plociai: [40, 15, 15, 14, 16], antrastes: ["Indeksas", "Pradžioje", "Pabaigoje", "Pokytis, %", t.formule === "proc" ? "Taikomas k, %" : "Koeficientas K"],
      eilutes: R.eilutes.map(function (e) { var be = b.eilutes[e.i], pv = eurostatInd(be.indeksas) && be.serija ? String(e.pav).replace(/\)$/, ", " + serijosPav(be.serija) + ")") : e.pav;
        return [pv + (e.slenksciui ? " (lyginamas su Sutarties riba)" : ""), fiks(e.pr, 4), fiks(e.pb, 4), proc(e.pokytis), e.K == null ? "" : (t.formule === "proc" ? proc(e.K, t.kTikslumas == null ? 1 : t.kTikslumas) : kTekstas(e.K, t))]; }) });
    B.push({ t: "p", tekstas: "Sutarties kaina, Eur be PVM", pusjuodis: true });
    var eil = R.eilutes.filter(function (e) { return e.suSuma; }).map(function (e) { return [(e.taikoma ? "Suma, perskaičiuojama pagal: " + e.pav : e.pav) + (e.vntNauja != null ? " (" + e.kiekis + " mokėj. po " + eur(e.vnt) + ", perskaičiavus - po " + eur(e.vntNauja) + ")" : ""), eur(e.suma), eur(e.nauja), eur(e.skirtumas)]; });
    eil.push(["Sutarties kaina", eur(R.sena), eur(R.nauja), eur(R.pokytisEur)]);
    B.push({ t: "lentele", plociai: [46, 18, 18, 18], antrastes: ["", "Iki perskaičiavimo", "Po perskaičiavimo", "Skirtumas"], eilutes: eil, paskutinePusjuode: true });
    if (R.pvm) B.push({ t: "p", tekstas: "PVM (" + proc(R.pvm.tarifas * 100, 0) + " %) - " + eur(R.pvm.pvm) + " Eur; Sutarties kaina su PVM - " + eur(R.pvm.viso) + " Eur." });
    var Z = R.zin;
    if (Z && Z.kat.length) {
      var zj = Z.viso.J != null, kz = t.formule === "proc" ? "k = " : "K = ";
      B.push({ t: "p", tekstas: "Žiniaraštis pagal sąnaudų rūšis, Eur be PVM", pusjuodis: true });
      B.push({ t: "lentele", plociai: zj ? [30, 10, 15, 15, 15, 15] : [44, 12, 22, 22], antrastes: zj ? ["Sąnaudų rūšis", "Eilučių", "Iki perskaičiavimo", "Po perskaičiavimo", "Kitos Šalies žiniaraštyje", "Skirtumas"] : ["Sąnaudų rūšis", "Eilučių", "Iki perskaičiavimo", "Po perskaičiavimo"],
        eilutes: Z.kat.map(function (a) { var x = [a.pav + " (" + kz + kTekstas(a.K, t) + ")", String(a.n), eur(a.H), eur(a.Jf)]; return zj ? x.concat([eur(a.J), eur(a.sk)]) : x; })
          .concat([zj ? ["Iš viso", String(Z.viso.n), eur(Z.viso.H), eur(Z.viso.Jf), eur(Z.viso.J), eur(Z.viso.sk)] : ["Iš viso", String(Z.viso.n), eur(Z.viso.H), eur(Z.viso.Jf)]]), paskutinePusjuode: true });
      B.push({ t: "p", tekstas: "Kiekviena žiniaraščio" + (Z.failas ? " („" + Z.failas + "“)" : "") + " eilutė perskaičiuota su koeficientu pagal Sutarties formą ir suapvalinta iki cento" +
        (Z.skirtingos ? "; kitos Šalies žiniaraštyje kitu koeficientu perskaičiuotų eilučių - " + Z.skirtingos : "") + (Z.apvalinimo ? "; eilučių, kurios skiriasi tik apvalinimu (1 ct), - " + Z.apvalinimo : "") +
        (Z.nepriskirta ? "; sąnaudų rūšiai nepriskirtų ir neperskaičiuotų eilučių - " + Z.nepriskirta : "") + "." });
    }
    B.push({ t: "p", tekstas: (t.formule === "proc" ? "Skaičiavimas: k = pabaigos reikšmė / pradžios reikšmė × 100 - 100; perskaičiuota suma = suma + suma × k / 100." : "Skaičiavimas: K = pabaigos reikšmė / pradžios reikšmė; perskaičiuota suma = suma × K.") +
      (R.eilutes.some(function (e) { return e.isZin; }) ? " Kai pridedamas žiniaraštis, perskaičiuota suma - suapvalintų žiniaraščio eilučių suma (kiekviena eilutė perskaičiuota ir suapvalinta iki cento), todėl ji gali skirtis nuo sumos, padaugintos iš koeficiento, keliais centais." : "") });
    var osp = b.eilutes.every(function (e) { return e.prS === "osp" && e.pbS === "osp"; }), sl = [];
    b.eilutes.forEach(function (e) {
      var x = eurostatInd(e.indeksas) ? I.eurostatSaltinis(e.indeksas, e.serija) + (e.serija ? " (" + serijosPav(e.serija) + ")" : "") : I ? I.SALTINIS.lt : "";
      if (x && sl.indexOf(x) < 0) sl.push(x);
    });
    B.push({ t: "p", tekstas: "Indeksų reikšmių šaltinis: " + (osp && I ? sl.join("; ") + (b.gauta ? ", gauta " + b.gauta : "") : "įrašyta ranka - sutikrinkite su Sutartyje nurodytu šaltiniu") + "." });
    return { pavadinimas: "Sutarties kainos perskaičiavimo skaičiavimas", blokai: B };
  }
  /* Šaltiniai pagrindimui: VPT gairės (kai yra kitų nei kainos perskaičiavimo pakeitimų) ir teismų praktika, kurią mini patikros. */
  function saltiniaiSusitarimui(S) {
    var out = [], kiti = S.rengiamas.blokai.some(function (b) { return b.tipas !== "ind" && b.tipas !== "sub" && b.tipas !== "asm" && b.tipas !== "nutr"; }), bylu = [];
    if (kiti) out.push(SALTINIAI.vpt.pav + ". " + SALTINIAI.vpt.pastaba);
    S.rengiamas.blokai.forEach(function (b) { blokoPraktika(b).forEach(function (nr) { if (bylu.indexOf(nr) < 0) bylu.push(nr); }); });
    bylu.forEach(function (nr) { out.push(praktikosEilute(nr)); });
    return out;
  }
  var ZENKLAI = { ok: "Patikrinta", klaida: "Netinka", tikrinti: "Patikrinkite", info: "Pastaba" };
  function pagrindimoDok(S, o) {
    var r = S.rengiamas, B = [], Rz = rezultatas(S), nb = nutrisBlokas(S);
    B.push({ t: "antraste", tekstas: nb ? "SUTARTIES NUTRAUKIMO PAGRINDIMAS" : "SUTARTIES PAKEITIMO PAGRINDIMAS" });
    B.push({ t: "centras", tekstas: nb ? "Vidaus dokumentas " + (nb.etapas === "pretenzija" ? "pretenzijai" : "pranešimui apie vienašalį Sutarties nutraukimą") + " derinti. Neskelbiamas." : "Vidaus dokumentas susitarimui Nr. " + (r.nr || "___") + " derinti. Neskelbiamas." });
    B.push({ t: "p", tekstas: "1. Sutartis", pusjuodis: true });
    B.push({ t: "lentele", plociai: [34, 66], eilutes: sutartiesEilutes(S).concat([["Pradinė Sutarties kaina be PVM", Rz.pradine != null ? eur(Rz.pradine) + " Eur" : "neįrašyta"], ["Kaina iki šio pakeitimo", Rz.sena != null ? eur(Rz.sena) + " Eur" : "neįrašyta"],
      ["Kaina po šio pakeitimo", Rz.galutine != null ? eur(Rz.galutine) + " Eur" + (Rz.keiciasi ? "" : " (nesikeičia)") : "neapskaičiuota"], ["Pokytis nuo pradinės kainos", Rz.nuoPradines != null ? proc(Rz.nuoPradines) + " %" : "-"]]) });
    B.push({ t: "p", tekstas: "2. Ankstesni Sutarties pakeitimai", pusjuodis: true });
    if (S.ankstesni.length) B.push({ t: "lentele", plociai: [10, 18, 46, 26], antrastes: ["Nr.", "Data", "Esmė", "Kainos pokytis, Eur be PVM"],
      eilutes: S.ankstesni.map(function (a) { return [a.nr, a.data, a.esme, a.pokytis == null ? "neįrašyta" : eur(a.pokytis)]; }) });
    else B.push({ t: "p", tekstas: "Sąraše ankstesnių pakeitimų nėra." });
    B.push({ t: "p", tekstas: nb ? "3. Nutraukimo pagrindas ir patikros" : "3. Rengiami pakeitimai ir jų pagrindas", pusjuodis: true });
    r.blokai.forEach(function (b, i) {
      var tp = TIPAI[b.tipas], pg = blokoPagrindas(b);
      B.push({ t: "p", tekstas: (i + 1) + ") " + tp.pav + ". Pagrindas: " + (pg ? cit(pg) + " - " + pagrindas(pg).trumpai : "nepasirinktas") + "." });
      B.push({ t: "lentele", plociai: [22, 78], eilutes: blokoPatikros(b, S, i).map(function (p) { return [ZENKLAI[p.lygis], p.tekstas]; }) });
    });
    var naudoti = saltiniaiSusitarimui(S);
    if (naudoti.length) {
      B.push({ t: "p", tekstas: "Kuo remiasi patikros", pusjuodis: true });
      naudoti.forEach(function (x) { B.push({ t: "bruksnys", tekstas: x }); });
    }
    B.push({ t: "p", tekstas: nb ? "4. Po išsiuntimo" : "4. Po pasirašymo", pusjuodis: true });
    terminai(S, o && o.pasirasyta).forEach(function (x) { B.push({ t: "bruksnys", tekstas: x.tekstas + (x.iki ? " Terminas: " + x.iki + "." : "") }); });
    B.push({ t: "p", tekstas: "Pagrindimą parengė G-Procure įrankis pagal įvestus duomenis. Jis parodo, kuriuo pagrindu remiamasi ir kokios sąlygos patikrintos, bet nėra teisinė išvada." });
    return { pavadinimas: nb ? "Sutarties nutraukimo pagrindimas" : "Sutarties pakeitimo pagrindimas", blokai: B };
  }

  /* ---------- kas toliau ---------- */
  /* Vienašalis nutraukimas: d - išsiuntimo data (jos nesant - pranešimo data). PĮ 99 str. 2 ir 3 d. terminai skaičiuojami nuo sprendimo nutraukti
     (laikoma - pranešimo data). */
  function nutrTerminai(S, b, pasirasyta) {
    var out = [], s = S.sutartis, r = S.rengiamas, d = dataISO(pasirasyta) || r.data, W = global.GP_WORKDAYS, Tk = salisT(s), f = nutrF(s);
    function darbo(n) { if (!d || !W || !W.addWorkdays) return ""; try { return W.fmtDate(W.addWorkdays(new Date(d + "T00:00:00"), n)); } catch (e) { return ""; } }
    if (b.etapas === "pretenzija") {
      out.push({ kas: "pretenzija", tekstas: "Išsiųsti pretenziją Sutartyje nustatytu būdu ir išsaugoti įrodymą, kada ji gauta." });
      if (f && f.atsak) out.push({ kas: "atsakymas", tekstas: Tk + " į pretenziją atsako ne vėliau kaip per " + f.atsak[1] + " darbo dienas (formos bendrųjų sąlygų " + f.atsak[0] + " punktas) - patikrinkite pagal savo Sutartį.", iki: darbo(f.atsak[1]) });
      if (b.terminasIki) out.push({ kas: "pretenzija", tekstas: "Baigiasi pretenzijoje nustatytas terminas pažeidimui ištaisyti. Jei pažeidimas neištaisytas, parenkite pranešimą apie Sutarties nutraukimą (šiame įrankyje - „Pranešimas apie Sutarties nutraukimą“).", iki: b.terminasIki });
      return out;
    }
    out.push({ kas: "pranesimas", tekstas: "Išsiųsti pranešimą Sutartyje nustatytu būdu ir išsaugoti įrodymą, kada jis gautas - nuo gavimo dienos skaičiuojamas įspėjimo terminas." });
    var nd = b.nutraukimoData || (d && b.ispejimas != null ? pridekDienas(d, b.ispejimas + (b.kitaDiena ? 1 : 0)) : "");
    if (nd) out.push({ kas: "nutraukimas", tekstas: "Sutartis laikoma nutraukta" + (b.nutraukimoData ? "" : " (jei pranešimas gautas jo išsiuntimo dieną)") + " - priimkite iki tol tinkamai įvykdytą dalį ir atsiskaitykite už ją" + (b.pareigosPunktas ? "; " + Tk + " vykdo " + nutrPunktas(b.dok || "bendrųjų sąlygų", b.pareigosPunktas, "", "e") + " nustatytas pareigas" : "") + ".", iki: nd });
    if (b.uztikrinimas === "taip") out.push({ kas: "uztikrinimas", tekstas: "Pareikalauti, kad bankas ar draudimo bendrovė išmokėtų Sutarties įvykdymo užtikrinimo sumą - reikalavimą pateikite iki užtikrinimo dokumento galiojimo pabaigos." });
    if (b.bauda === "taip") out.push({ kas: "bauda", tekstas: "Pateikti sąskaitą ar reikalavimą sumokėti baudą" + (b.baudosSuma != null ? " (" + eur(b.baudosSuma) + " Eur)" : "") + " ir atlyginti nuostolius; prireikus - įskaityti priešpriešinius reikalavimus, jei Sutartis tai leidžia." });
    if (nutrEsminis(b) === true) {
      out.push({ kas: "informavimas", tekstas: "Jei pranešimas išsiunčiamas vėliau nei per 3 darbo dienas nuo sprendimo nutraukti Sutartį, " + link(Tk, "g") + " apie paskelbimą CVP IS informuokite atskirai (" + cit("nutraukimas_informavimas") + ").", iki: darbo(3) });
      out.push({ kas: "cvpis", tekstas: "Paskelbti CVP IS informaciją apie Sutarties neįvykdžiusį tiekėją (pavadinimas, sprendimo data ir priežastys) - ne anksčiau, nei " + Tk + " informuotas, ir ne vėliau kaip per 10 dienų nuo sprendimo (" + cit("nutraukimas_skelbimo_terminas") + "). Jei tiekėjas kreipsis į teismą - įrašyti kreipimosi ir teismo sprendimo datas, o jam laimėjus - informaciją pašalinti per 10 dienų.", iki: d ? pridekDienas(d, 10) : "" });
    }
    return out;
  }
  function terminai(S, pasirasyta) {
    var nb = nutrisBlokas(S);
    if (nb) return nutrTerminai(S, nb, pasirasyta);
    var out = [], d = dataISO(pasirasyta), W = global.GP_WORKDAYS, s = S.sutartis;
    out.push({ kas: "viesinimas", tekstas: "Paskelbti susitarimą CVP IS ne vėliau kaip per 15 dienų nuo Sutarties pakeitimo, bet ne vėliau kaip iki pirmojo mokėjimo pagal jį (" + cit("sutarties_viesinimas") + ").", iki: d ? pridekDienas(d, 15) : "" });
    out.push({ kas: "asmens", tekstas: "Prieš skelbiant pašalinti asmens duomenis (vardus, parašus, kontaktus) ir vidines žymas; neskelbiama ir konfidenciali informacija." });
    function darbo(n) { if (!d || !W || !W.addWorkdays) return ""; try { return W.fmtDate(W.addWorkdays(new Date(d + "T00:00:00"), n)); } catch (e) { return ""; } }
    var bl = S.rengiamas.blokai, gS = false, gT = false;
    bl.forEach(function (b) { if (b.garantija === "taip") { if (b.tipas === "ter") gT = true; else gS = true; } });
    if (gS || gT) out.push({ kas: "garantija", tekstas: salisT(s) + " per 10 darbo dienų nuo pasirašymo pateikia " + (gS && gT ? "perskaičiuotą ir pratęstą" : gS ? "perskaičiuotą" : "pratęstą") + " Sutarties įvykdymo užtikrinimą ir draudimą.", iki: darbo(10) });
    var skelbti = s.pirkimoRusis === "tarptautinis" && bl.some(function (b) { var pg = blokoPagrindas(b); return (b.tipas === "pap" && (pg === "keitimas_papildomi" || pg === "keitimas_nenumatytos")) || (b.tipas === "kit" && pg === "keitimas_nenumatytos" && !b.kainaNesikeicia) || (b.tipas === "ter" && pg === "keitimas_nenumatytos"); });
    if (skelbti) out.push({ kas: "skelbimas", tekstas: "Paskelbti skelbimą apie Sutarties pakeitimą ne vėliau kaip per 3 darbo dienas po pakeitimo (" + cit("skelbimas_apie_keitima") + ").", iki: darbo(3) });
    bl.forEach(function (b) {
      if (b.tipas === "ind") out.push({ kas: "kitas", tekstas: "Kitas kainos perskaičiavimas negali apimti laikotarpio iki " + (laikZ(b, b.pabaiga) || "šio laikotarpio pabaigos") + " - įrankis tai įsimins pakeitimų sąraše." });
      if (b.tipas === "ter" && b.naujas) out.push({ kas: "terminas", tekstas: "Pratęstas terminas baigiasi " + dataZ(b.naujas) + " - įrankis primins likus 30 dienų.", iki: pridekDienas(b.naujas, -30) });
      if (b.tipas === "salis" && blokoPagrindas(b) && blokoPagrindas(b) !== "keitimas_salies_subtiekejai") {
        if (b.uztikrinimas === "taip") out.push({ kas: "garantija", tekstas: naujas(s) + " per 10 darbo dienų nuo pasirašymo pateikia Sutarties įvykdymo užtikrinimą ir draudimo dokumentus savo vardu.", iki: darbo(10) });
        if (b.apimtis === "visos" && b.pav) out.push({ kas: "salis", tekstas: "Įrašius pasirašytą susitarimą, įrankis Sutarties duomenyse kitą Šalį pakeis į " + b.pav + "." });
      }
    });
    return out;
  }

  /* ---------- pakeitimų sąrašas ---------- */
  function esme(S) {
    var r = [], O = OBJ[objektas(S.sutartis)];
    S.rengiamas.blokai.forEach(function (b) {
      var e = b.tipas === "pap" ? "papildomų " + O[0] + " įsigijimo" : b.tipas === "ats" ? "dalies " + O[0] + " atsisakymo" :
        b.tipas === "ter" && TERMINAI[b.kas] ? TERMINAI[b.kas][1] + " pratęsimo" : b.tipas === "salis" && blokoPagrindas(b) === "keitimas_salies_subtiekejai" ? "tiekėjo įsipareigojimų subtiekėjui prisiėmimo" : TIPAI[b.tipas].esme;
      if (r.indexOf(e) < 0) r.push(e);
    });
    return r.join(" ir ");
  }
  /* Viešuose duomenyse pavadinimai rašomi su tiesiomis kabutėmis (UAB "Pavadinimas") - susitarime jos lietuviškos. */
  /* Tiesios kabutės viešame pavadinime -> lietuviškos: „UAB "X"“ ir „UAB 'X'“ (pilotas 2026-11-30: „UAB 'Švarus pasaulis'“); apostrofas žodžio viduje (O'Brien) - ne kabutės */
  function kabutes(t) {
    return String(t || "").replace(/"([^"]+)"/g, function (m, a) { return "\u201E" + a + "\u201C"; })
      .replace(/(^|[\s(])'([^'\s][^']*[^'\s]|[^'\s])'(?=$|[\s,.;:)])/g, function (m, pr, a) { return pr + "\u201E" + a + "\u201C"; });
  }
  /* Viešuose duomenyse - visas teisinės formos pavadinimas („Uždaroji akcinė bendrovė „X““); susitarimuose rašoma santrumpa („UAB „X““) */
  var FORMU_SANTRUMPOS = [[/^uždaroji akcinė bendrovė\s+/i, "UAB "], [/^akcinė bendrovė\s+/i, "AB "], [/^viešoji įstaiga\s+/i, "VšĮ "], [/^mažoji bendrija\s+/i, "MB "], [/^individuali įmonė\s+/i, "IĮ "]];
  function imonesPav(t) {
    var x = kabutes(t);
    FORMU_SANTRUMPOS.forEach(function (f) { x = x.replace(f[0], f[1]); });
    return x;
  }

  /* Pasirašytas susitarimas perkeliamas į ankstesnių pakeitimų sąrašą; rengiamas - išvalomas. */
  function uzbaik(S, o) {
    var nb = nutrisBlokas(S);
    if (nb) return nutrUzbaik(S, nb, o);
    var Rz = rezultatas(S), r = S.rengiamas, ind = r.blokai.filter(function (b) { return b.tipas === "ind"; })[0];
    if (!r.blokai.length) return false;
    var pas = (o && o.data) || r.data, d2 = 0;
    r.blokai.forEach(function (b) { if (b.tipas === "pap" && blokoPagrindas(b) === "keitimas_mazos_vertes" && b.verte != null) d2 += b.verte; });
    var prim = terminai(S, pas).filter(function (x) { return x.iki; }).map(function (x) { return { kas: x.kas, tekstas: x.tekstas, iki: x.iki, atlikta: "" }; });
    S.ankstesni.push(ankstesnioForma({ nr: r.nr, data: pas, regNr: (o && o.regNr) || r.regNr, esme: esme(S), pokytis: Rz.keiciasi ? Rz.pokytis : 0,
      pagrindas: r.blokai.map(function (b) { var pg = blokoPagrindas(b); return pg ? cit(pg) : ""; }).filter(function (x, i, a) { return x && a.indexOf(x) === i; }).join("; "),
      indMenuo: ind ? ind.pabaiga : "", pagal2d: d2 ? r2(d2) : null, perziura: Rz.perziura, pasirasyta: pas, priminimai: prim, saltinis: "irankis" }));
    if (Rz.keiciasi && Rz.galutine != null && S.sutartis.dabartineVerte != null) S.sutartis.dabartineVerte = Rz.galutine;
    r.blokai.forEach(function (b) { if (b.tipas === "ter" && b.kas === "galiojimo" && b.naujas) S.sutartis.galiojaIki = b.naujas; });
    /* Tiekėjo pakeitimas visa apimtimi - kita Šalis Sutarties duomenyse tampa naujuoju tiekėju */
    r.blokai.forEach(function (b) {
      var pg = blokoPagrindas(b);
      if (b.tipas !== "salis" || !pg || pg === "keitimas_salies_subtiekejai" || b.apimtis !== "visos" || !b.pav) return;
      S.sutartis.tiekejoPav = b.pav; S.sutartis.tiekejoKodas = b.kodas || ""; S.sutartis.tiekejoAdresas = b.adresas || "";
    });
    S.rengiamas = { nr: String((parseInt(r.nr, 10) || S.ankstesni.length) + 1), data: "", regNr: "", vieta: r.vieta, blokai: [] };
    return true;
  }

  /* Vienašalis nutraukimas: išsiųsta pretenzija - įsimenamas terminas, rengiamas lieka (toliau - pranešimas); išsiųstas pranešimas - Sutartis pažymima
     nutraukta, rengiamas išvalomas. o.data - išsiuntimo data. */
  function nutrUzbaik(S, b, o) {
    var r = S.rengiamas, d = dataISO(o && o.data) || r.data || siandienISO();
    if (b.etapas === "pretenzija") {
      var prim = nutrTerminai(S, b, d).filter(function (x) { return x.iki; }).map(function (x) { return { kas: x.kas, tekstas: x.tekstas, iki: x.iki, atlikta: "" }; });
      S.nutraukimas = nutraukimoForma({ busena: "pretenzija", pretenzijosData: d, terminasIki: b.terminasIki, pagrindas: cit(blokoPagrindas(b)), priminimai: prim });
      b.pretenzija = "taip"; b.pretenzijosData = d; b.pretenzijosNr = (o && o.regNr) || r.regNr || ""; b.etapas = "pranesimas";
      r.data = ""; r.regNr = "";
      return true;
    }
    if (b.etapas !== "pranesimas") return false;
    var nd = b.nutraukimoData || (b.ispejimas != null ? pridekDienas(d, b.ispejimas + (b.kitaDiena ? 1 : 0)) : "");
    var pr = nutrTerminai(S, b, d).filter(function (x) { return x.iki; }).map(function (x) { return { kas: x.kas, tekstas: x.tekstas, iki: x.iki, atlikta: "" }; });
    var pg = blokoPagrindas(b);
    S.nutraukimas = nutraukimoForma({ busena: "nutraukta", data: nd, pranesta: d, pretenzijosData: b.pretenzijosData, terminasIki: b.terminasIki,
      pagrindas: pg === "nutraukimas_istatymas" && b.istPunktas ? cit(IST_P[b.istPunktas][0]) : cit(pg), esminis: nutrEsminis(b) === true, priminimai: pr });
    if (nd && (!S.sutartis.galiojaIki || nd < S.sutartis.galiojaIki)) S.sutartis.galiojaIki = nd;
    S.rengiamas = { nr: r.nr, data: "", regNr: "", vieta: r.vieta, blokai: [] };
    return true;
  }

  /* ---------- apžvalga sąraše (3 etapas): kaina, nedidelės vertės pakeitimų dalis, galiojimas, priminimai ---------- */
  var ARTI_D = 30, BAIGIASI_D = 60;
  function apzvalga(S, siandien) {
    var s = S.sutartis, dab = dabartine(S), pr = s.pradineVerte, Pt = patikslinta(S), R = ribos(S), d2 = suma2d(S), prim = [];
    S.ankstesni.forEach(function (a, ai) {
      (a.priminimai || []).forEach(function (x, pi) {
        if (x.atlikta || !x.iki) return;
        var liko = dienuTarp(siandien, x.iki);
        prim.push({ ai: ai, pi: pi, kas: x.kas, tekstas: x.tekstas, iki: x.iki, liko: liko, veluoja: liko != null && liko < 0, nr: a.nr });
      });
    });
    /* vienašalio nutraukimo priminimai (pretenzijos terminas, CVP IS skelbimas) - ai = -2 */
    ((S.nutraukimas && S.nutraukimas.priminimai) || []).forEach(function (x, pi) {
      if (x.atlikta || !x.iki) return;
      var liko = dienuTarp(siandien, x.iki);
      prim.push({ ai: -2, pi: pi, kas: x.kas, tekstas: x.tekstas, iki: x.iki, liko: liko, veluoja: liko != null && liko < 0, nr: "" });
    });
    prim.sort(function (a, b) { return a.iki < b.iki ? -1 : a.iki > b.iki ? 1 : 0; });
    var liko = s.galiojaIki ? dienuTarp(siandien, s.galiojaIki) : null, nutr = !!(S.nutraukimas && S.nutraukimas.busena === "nutraukta");
    return { kaina: dab, nuoPradines: pr && dab != null ? (dab - pr) / pr * 100 : null, d2: d2, d2Proc: d2 && Pt.verte ? d2 / Pt.verte * 100 : null, d2Riba: R.proc,
      galiojaIki: s.galiojaIki, likoDienu: liko, baigiasi: !nutr && liko != null && liko >= 0 && liko <= BAIGIASI_D, pasibaige: liko != null && liko < 0, priminimai: prim,
      nutraukta: nutr ? S.nutraukimas.data || "" : null, pretenzija: S.nutraukimas && S.nutraukimas.busena === "pretenzija" ? S.nutraukimas.terminasIki || "" : null,
      arti: prim.filter(function (x) { return x.liko != null && x.liko <= ARTI_D; }) };
  }
  /* Visų sutarčių artimiausi darbai: pavėluoti ir per 30 dienų priminimai, per 60 dienų besibaigiančios sutartys. */
  function artimiausi(visos, siandien) {
    var out = [];
    visos.forEach(function (S) {
      var A = apzvalga(S, siandien), nr = S.sutartis.nr || "be numerio";
      A.arti.forEach(function (x) { out.push({ id: S.id, ai: x.ai, pi: x.pi, iki: x.iki, liko: x.liko, veluoja: x.veluoja, sutartis: nr, tekstas: x.tekstas, kas: x.kas }); });
      if (A.baigiasi) out.push({ id: S.id, ai: -1, pi: -1, iki: A.galiojaIki, liko: A.likoDienu, veluoja: false, sutartis: nr, tekstas: "Sutartis baigiasi - jei reikia, pratęskite galiojimą iki pabaigos arba pradėkite naują pirkimą.", kas: "galiojimas" });
    });
    return out.sort(function (a, b) { return a.iki < b.iki ? -1 : a.iki > b.iki ? 1 : 0; });
  }
  function pazymekAtlikta(S, ai, pi, data) {
    var a = ai === -2 ? S.nutraukimas : S.ankstesni[ai], x = a && a.priminimai && a.priminimai[pi];
    if (!x) return false;
    x.atlikta = dataISO(data) || "";
    return !!x.atlikta;
  }

  /* ---------- vieši duomenys (G-Procure serverio atsakymas) -> sutarties laukai ir ankstesni pakeitimai ---------- */
  function isViesu(S, ats) {
    if (!ats || typeof ats !== "object" || !ats.sutartis) return { ok: false };
    var v = ats.sutartis, s = S.sutartis, pildyta = [], abejotini = [];
    function dek(k, val, pav) { if (val && !s[k]) { s[k] = val; pildyta.push(pav); } }
    var galV = dataISO(v.galioja);
    (Array.isArray(ats.pakeitimai) ? ats.pakeitimai : []).forEach(function (p) { var g = p && !p.bendras && !p.panasus && !p.dublis ? dataISO(p.galioja) : ""; if (g && g > galV) galV = g; });
    dek("nr", eilute1(v.nr, 60), "numeris"); dek("data", dataISO(v.sudaryta), "sudarymo data"); dek("galiojaIki", galV, "galiojimo pabaiga");
    dek("pirkimoNr", eilute1(v.pirkimoNr, 40), "pirkimo numeris");
    /* Kitos Šalies kodas pildomas tik kartu su viešu pavadinimu: ranka įrašytam kitam pavadinimui svetimas kodas nepriskiriamas. */
    var tp = v.tiekejas ? imonesPav(eilute1(v.tiekejas.pav, 200)) : "";
    if (tp && (!s.tiekejoPav || s.tiekejoPav === tp)) { dek("tiekejoPav", tp, "kita Šalis"); dek("tiekejoKodas", eilute1(v.tiekejas.kodas, 20), "kitos Šalies kodas"); }
    s.viesaPav = eilute1(v.pav, 300); s.viesaVerte = teig(v.verte); s.viesiTiekejai = viesiTiekeju(v.tiekeju);
    s.saliuNera = !tp && v.saliuNera === true; s.siulTiekejas = s.saliuNera && !s.tiekejoPav ? siulTiekejas(v.siulomasTiekejas) : null;
    var yra = {}, nauju = 0;
    /* tas pats numeris su kita data - kitas pakeitimas (dalis paskelbtų pakeitimų pažymėti pačios sutarties numeriu) */
    S.ankstesni.forEach(function (a) { if (a.regNr) yra[pakRaktas(a.regNr, a.data)] = 1; });
    (Array.isArray(ats.pakeitimai) ? ats.pakeitimai : []).slice(0, RIBOS.ankstesniu).forEach(function (p) {
      var reg = eilute1(p && p.nr, 40), d = dataISO(p && p.sudaryta);
      if (!reg || yra[pakRaktas(reg, d)] || S.ankstesni.length >= RIBOS.ankstesniu) return;
      if (p.bendras || p.panasus || p.dublis) { abejotini.push({ nr: reg, sudaryta: d, verte: teig(p.verte), galioja: dataISO(p.galioja), priezastis: p.dublis ? "dublis" : p.panasus ? "panasus" : "bendras" }); return; }
      yra[pakRaktas(reg, d)] = 1; nauju++;
      S.ankstesni.push(ankstesnioForma({ nr: "", data: d, regNr: reg, esme: "", pokytis: null, saltinis: "cvpis", viesaVerte: p && p.verte }));
    });
    S.ankstesni.sort(function (a, b) { return (a.data || "9") < (b.data || "9") ? -1 : (a.data || "9") > (b.data || "9") ? 1 : 0; });
    S.ankstesni.forEach(function (a, i) { if (!a.nr) a.nr = String(i + 1); });
    if (!S.rengiamas.nr) S.rengiamas.nr = String(S.ankstesni.length + 1);
    return { ok: true, pildyta: pildyta, pakeitimu: nauju, abejotini: abejotini };
  }
  function pakRaktas(nr, data) { return String(nr || "") + "|" + String(data || ""); }
  /* Žmogaus pasirinktas paskelbtas pakeitimas (iš abejotinų) -> į ankstesnių sąrašą, eilės tvarka pagal datą */
  function pridekViesaPakeitima(S, p) {
    var reg = eilute1(p && p.nr, 40), d = dataISO(p && p.sudaryta);
    if (!reg || S.ankstesni.some(function (a) { return pakRaktas(a.regNr, a.data) === pakRaktas(reg, d); }) || S.ankstesni.length >= RIBOS.ankstesniu) return false;
    S.ankstesni.push(ankstesnioForma({ nr: "", data: dataISO(p.sudaryta), regNr: reg, esme: "", pokytis: null, saltinis: "cvpis", viesaVerte: p.verte }));
    S.ankstesni.sort(function (a, b) { return (a.data || "9") < (b.data || "9") ? -1 : (a.data || "9") > (b.data || "9") ? 1 : 0; });
    S.ankstesni.forEach(function (a, i) { a.nr = String(i + 1); });
    var g = dataISO(p.galioja); if (g && (!S.sutartis.galiojaIki || g > S.sutartis.galiojaIki)) S.sutartis.galiojaIki = g;
    S.rengiamas.nr = String(S.ankstesni.length + 1);
    return true;
  }

  /* ==========================================================================
   * Paieška viešai paskelbtų sutarčių sąraše (2026-11-28, naudotojo užduotis: sutartį rasti pagal pirkimo objekto pavadinimo žodį,
   * o kitus laukus užpildyti iš paskelbtos sutarties). Sąrašas gaunamas iš G-Procure serverio (siunčiamas tik pirkimo vykdytojo kodas),
   * ieškoma NARŠYKLĖJE - paieškos žodžiai niekur nesiunčiami. Serverio atsakymas - nepatikimi duomenys: tik žinomi laukai, tipai ir ribos.
   * ========================================================================== */
  var SARASO_RIBA = 8000;
  /* Raidė į raidę (ilgis nesikeičia - pagal tas pačias vietas žymimi rasti žodžiai): mažosios, be diakritikų, kabutės ir skyryba - tarpai */
  function lygink(t) {
    var s = String(t == null ? "" : t).toLowerCase(), out = "";
    for (var i = 0; i < s.length; i++) {
      var c = s.charAt(i), n = c.normalize ? c.normalize("NFD").charAt(0) : c;
      out += /[a-z0-9\/.\-]/.test(n) ? n : " ";
    }
    return out;
  }
  function norm(t) { return lygink(t).replace(/\s+/g, " ").trim(); }
  /* Santrumpos ir pilni pavadinimai ieškomi kartu: „TP“ - „transformatorių pastotė“, „OL“ - „oro linija“, „KL“ - „kabelių linija“ */
  var SANTRUMPOS = [["tp", "transformatoriu pastot", " transformatoriu pastote"], ["ol", "oro linij", " oro linija"], ["kl", "kabeliu linij", " kabeliu linija"]];
  function santrumpos(n) {
    var t = " " + n + " ", out = "";
    SANTRUMPOS.forEach(function (x) { if (t.indexOf(" " + x[0] + " ") >= 0 && t.indexOf(" " + x[1]) < 0) out += x[2]; else if (t.indexOf(" " + x[1]) >= 0 && t.indexOf(" " + x[0] + " ") < 0) out += " " + x[0]; });
    return out;
  }
  function viesaSutartis(x) {
    if (!x || typeof x !== "object") return null;
    var pav = eilute1(x.pav, 300), nr = eilute1(x.nr, 60);
    if (!pav && !nr) return null;
    var t = x.tiekejas && typeof x.tiekejas === "object" ? x.tiekejas : null, tp = t && typeof t.pav === "string" ? imonesPav(eilute1(t.pav, 200)) : "";
    var pak = (Array.isArray(x.pakeitimai) ? x.pakeitimai : []).slice(0, RIBOS.ankstesniu).map(function (p) {
      p = p && typeof p === "object" ? p : {};
      return { nr: eilute1(p.nr, 40), sudaryta: dataISO(p.sudaryta), verte: teig(p.verte), galioja: dataISO(p.galioja), bendras: false, panasus: p.pagal === "panasus" };
    }).filter(function (p) { return p.nr; });
    /* pakeitimas Sutarties numeriu ir ta pačia diena kaip Sutartis - tikėtina pačios Sutarties registracija, ne pakeitimas (2026-11: LITGRID - 59 tokie) */
    var sud = dataISO(x.sudaryta);
    pak.forEach(function (p) { if (p.nr === nr && sud && p.sudaryta === sud) p.dublis = true; });
    var gal = dataISO(x.galioja), galV = gal, verteV = teig(x.verte);
    pak.forEach(function (p) { if (p.panasus || p.dublis) return; if (p.galioja && p.galioja > galV) galV = p.galioja; if (p.verte != null) verteV = p.verte; });
    var o = { nr: nr, pav: pav, sudaryta: dataISO(x.sudaryta), galioja: gal, galiojaV: galV, pirkimoNr: eilute1(x.pirkimoNr, 40), verte: teig(x.verte), verteV: verteV,
      bvpz: typeof x.bvpz === "string" && /^\d{8}$/.test(x.bvpz) ? x.bvpz : "",
      tiekejas: tp ? { pav: tp, kodas: typeof t.kodas === "string" && /^\d{7,9}$/.test(t.kodas) ? t.kodas : "" } : null,
      tiekejasNerodomas: !tp && !!t, tiekeju: viesiTiekeju(x.tiekeju), pakeitimai: pak, keliosSutartys: x.keliosSutartys === true,
      saliuNera: !t && x.saliuNera === true, siulomasTiekejas: !t && x.saliuNera === true ? siulTiekejas(x.siulomasTiekejas) : null };
    o._p = norm(pav) + santrumpos(norm(pav)); o._t = norm(tp || (o.siulomasTiekejas ? o.siulomasTiekejas.pav : "")); o._n = norm([nr].concat(pak.map(function (p) { return p.nr; })).join(" ")); o._k = norm(o.pirkimoNr);
    return o;
  }
  /* Sąrašas. Paskelbtas pakeitimas, kurį šaltinis priskiria kelioms to paties pirkimo sutartims (susiejama tik pagal pirkimo numerį ir tiekėją),
     pažymimas „bendras“: jis neprailgina galiojimo, neskaičiuojamas ir automatiškai nepridedamas - žmogus pasirenka, ar jis šios sutarties. */
  function viesasSarasas(a) {
    /* skaičiuojama, kelioms sutartims priskirtas tas pats pakeitimas (numeris ir data); kelis kartus toje pačioje sutartyje - ne */
    var sar = (Array.isArray(a) ? a : []).slice(0, SARASO_RIBA).map(viesaSutartis).filter(Boolean), kiek = {};
    sar.forEach(function (x) { var cia = {}; x.pakeitimai.forEach(function (p) { var r = pakRaktas(p.nr, p.sudaryta); if (!cia[r]) { cia[r] = 1; kiek[r] = (kiek[r] || 0) + 1; } }); });
    sar.forEach(function (x) {
      var bendri = 0;
      x.pakeitimai.forEach(function (p) { if (kiek[pakRaktas(p.nr, p.sudaryta)] > 1) { p.bendras = true; bendri++; } });
      if (!bendri) return;
      x.galiojaV = x.galioja; x.verteV = x.verte;
      x.pakeitimai.forEach(function (p) { if (p.bendras || p.panasus || p.dublis) return; if (p.galioja && p.galioja > x.galiojaV) x.galiojaV = p.galioja; if (p.verte != null) x.verteV = p.verte; });
    });
    return sar;
  }
  /* Iki kada vieši duomenys: naujausia paskelbtos sutarties ar jos pakeitimo sudarymo data, ne vėlesnė už šiandieną (ketvirtas pilotas 2026-12-07, S3:
     sąrašas serveryje atnaujintas tą parą, o naujausias įrašas jame - 3 mėn. senumo). Tai ne serverio atnaujinimo laikas. */
  function duomenuIki(sar, dabar) {
    var max = "", d = dataISO(dabar) || "9999-12-31";
    (Array.isArray(sar) ? sar : []).forEach(function (x) {
      if (!x || typeof x !== "object") return;
      [x.sudaryta].concat((Array.isArray(x.pakeitimai) ? x.pakeitimai : []).map(function (q) { return q && q.sudaryta; })).forEach(function (q) {
        q = dataISO(q); if (q && q <= d && q > max) max = q;
      });
    });
    return max || null;
  }
  /* Sakinys naudotojui: faktas, ne vertinimas. Po 30 dienų be naujų įrašų - pasakoma, kad vėlesnių sąraše nėra. */
  var DUOMENU_SPRAGA_D = 30;
  function duomenuIkiTekstas(iki, dabar) {
    if (!iki) return "";
    var n = dienuTarp(iki, dabar);
    return "Duomenys iki " + iki + " (naujausia paskelbta šio pirkimo vykdytojo sutartis ar pakeitimas)." +
      (n != null && n > DUOMENU_SPRAGA_D ? " Vėliau sudarytų sutarčių ir pakeitimų viešuose duomenyse nėra - jie dar gali būti nepaskelbti." : "");
  }
  /* Sutarties būsena pagal vėliausią paskelbtą galiojimo datą (sutartis ar jos pakeitimai): galioja / baigiasi (per 90 d.) / baigesi / nezinoma */
  function viesosBusena(x, dabar) {
    var d = x && x.galiojaV;
    if (!d || !dataISO(dabar)) return { kodas: "nezinoma", liko: null };
    var liko = Math.round((Date.parse(d + "T00:00:00Z") - Date.parse(dabar + "T00:00:00Z")) / 86400000);
    return { kodas: liko < 0 ? "baigesi" : liko <= 90 ? "baigiasi" : "galioja", liko: liko };
  }
  function paieskosZodziai(q) {
    var z = norm(q).split(" ").filter(function (w) { return w.length >= 2 || /^\d$/.test(w); }), out = [];
    z.forEach(function (w) { if (out.indexOf(w) < 0) out.push(w); });
    return out.slice(0, 8);
  }
  /* Lietuviški linksniai: ilgesnio žodžio kamienas (be dviejų paskutinių raidžių, ne trumpesnis kaip 4) - „Neries“ randa ir „Neris“ */
  function kamienas(z) { return z.length >= 5 && !/\d/.test(z) ? z.slice(0, Math.max(4, z.length - 2)) : ""; }
  /* Kamieno variantai su t/č ir d/dž kaita (be diakritikų - t/c, d/dz): „pastotės“ randa „pastočių“, „pastočių“ - „pastotė“ */
  function kamienai(z) {
    var k = kamienas(z);
    if (!k) return [];
    var v = [k], m;
    if ((m = /^(.*[aeiouy])(c|dz)([a-z]?)$/.exec(k)) && m[3] === "") v.push(m[1] + (m[2] === "c" ? "t" : "d"));
    else if ((m = /^(.*[aeiouy])c([a-z])$/.exec(k))) v.push(m[1] + "t");
    else if ((m = /^(.*[aeiouy])dz([a-z])$/.exec(k))) v.push(m[1] + "d");
    if (/[aeiouy]t$/.test(k)) v.push(k.slice(0, -1) + "c");
    else if (/[aeiouy]d$/.test(k)) v.push(k.slice(0, -1) + "dz");
    return v;
  }
  /* Kaip žodis z atitinka tekstą t (abu - norm): visas žodis - 1, žodžio pradžia - 0,9, kamienas - 0,6 (mažiau už tikslų tiekėjo pavadinimą), žodžio vidurys - 0,5, neatitinka - 0 */
  function zodzioBalas(z, t) {
    if (!t) return 0;
    /* žodžiai su brūkšneliu („E-Neris“, „Vilnius-Neris“) - ir kaip atskiri žodžiai: „Neris“ atitinka visą žodį */
    if (t.indexOf("-") >= 0 && !/\d/.test(z)) return Math.max(zodzioBalasT(z, t), zodzioBalasT(z, t.replace(/-/g, " ")));
    return zodzioBalasT(z, t);
  }
  function zodzioBalasT(z, t) {
    var i = (" " + t + " ").indexOf(" " + z);
    if (i >= 0) { var po = (" " + t + " ").charAt(i + 1 + z.length); return po === " " ? 1 : 0.9; }
    /* 4 raidžių kamienas („neri“ iš „Neries“) atitinka tik trumpą žodį („Neris“, „Nerimi“), ne „neriboto“ */
    if (kamienai(z).some(function (k) { return t.split(" ").some(function (w) { return w.indexOf(k) === 0 && (k.length > 4 || w.length <= k.length + 3); }); })) return 0.6;
    if (z.length >= 3 && t.indexOf(z) >= 0) return 0.5;
    return 0;
  }
  var PAIESKOS_LAUKAI = { pav: [["_p", 3, "pav"]], tiekejas: [["_t", 3, "tiekejas"]], nr: [["_n", 3, "nr"], ["_k", 2, "pirkimoNr"]],
    visur: [["_p", 3, "pav"], ["_n", 2.5, "nr"], ["_t", 2, "tiekejas"], ["_k", 1.5, "pirkimoNr"]] };
  /* ieskok(sar, q, { kur: visur|pav|tiekejas|nr, busena: visos|galioja|baigesi, dabar }) -> { rasta: [{ x, balas, kur: [...] }], skaiciai, zodziai }.
     Visi žodžiai turi atitikti (kiekvienas - bet kuriame leidžiamame lauke). Tuščia užklausa - visos sutartys, naujausios pirmos.
     Rikiuojama: atitikimas, tada galiojančios pirmiau, tada naujausios. skaiciai - kiek atitinka pagal būseną (filtrų mygtukams). */
  function ieskok(sar, q, o) {
    o = o || {};
    var zod = paieskosZodziai(q), laukai = PAIESKOS_LAUKAI[turi(PAIESKOS_LAUKAI, o.kur) ? o.kur : "visur"], dabar = dataISO(o.dabar) || "", rasta = [];
    (sar || []).forEach(function (x) {
      var balas = 0, kur = {}, ok = true;
      for (var i = 0; i < zod.length && ok; i++) {
        var g = 0, gk = "";
        for (var j = 0; j < laukai.length; j++) { var b = zodzioBalas(zod[i], x[laukai[j][0]]) * laukai[j][1]; if (b > g) { g = b; gk = laukai[j][2]; } }
        if (!g) ok = false; else { balas += g; kur[gk] = 1; }
      }
      if (!ok) return;
      var bs = viesosBusena(x, dabar).kodas;
      rasta.push({ x: x, balas: zod.length ? balas / zod.length : 0, kur: Object.keys(kur), busena: bs });
    });
    var sk = { visos: rasta.length, galioja: 0, baigesi: 0 };
    rasta.forEach(function (r) { if (r.busena === "baigesi") sk.baigesi++; else sk.galioja++; });
    if (o.busena === "galioja") rasta = rasta.filter(function (r) { return r.busena !== "baigesi"; });
    else if (o.busena === "baigesi") rasta = rasta.filter(function (r) { return r.busena === "baigesi"; });
    rasta.sort(function (a, b) {
      if (Math.abs(a.balas - b.balas) > 0.05) return b.balas - a.balas;
      var ag = a.busena === "baigesi" ? 1 : 0, bg = b.busena === "baigesi" ? 1 : 0;
      if (zod.length && ag !== bg) return ag - bg;
      return (a.x.sudaryta || "") > (b.x.sudaryta || "") ? -1 : (a.x.sudaryta || "") < (b.x.sudaryta || "") ? 1 : 0;
    });
    return { rasta: rasta, skaiciai: sk, zodziai: zod };
  }
  /* Rastų žodžių vietos tekste (pradžia, pabaiga) - žymėjimui; ieškoma taip pat kaip zodzioBalas (žodis, kamienas) */
  function zymiuVietos(tekstas, zodziai) {
    var t = lygink(tekstas), v = [];
    (zodziai || []).forEach(function (z) {
      var rado = false, i = -1;
      while ((i = t.indexOf(z, i + 1)) >= 0) { v.push([i, i + z.length]); rado = true; }
      if (!rado) kamienai(z).forEach(function (k) {
        i = -1;
        while ((i = t.indexOf(k, i + 1)) >= 0) {
          if (i > 0 && t.charAt(i - 1) !== " " && t.charAt(i - 1) !== "-") continue;
          var g = i + k.length; while (g < t.length && t.charAt(g) !== " " && t.charAt(g) !== "-") g++;
          v.push([i, g]);
        }
      });
    });
    v.sort(function (a, b) { return a[0] - b[0] || b[1] - a[1]; });
    var out = [];
    v.forEach(function (x) { var p = out[out.length - 1]; if (p && x[0] <= p[1]) p[1] = Math.max(p[1], x[1]); else out.push([x[0], x[1]]); });
    return out;
  }
  /* Objekto rūšis pagal BVPŽ kodo skyrių: 45 - darbai, 03-44 ir 48 - prekės, 50-98 - paslaugos (kaip shared/vpt-duomenys.js) */
  function objektasIsBvpz(k) {
    var d = /^\d{8}$/.test(k || "") ? +String(k).slice(0, 2) : 0;
    return d === 45 ? "darbai" : (d >= 3 && d <= 44) || d === 48 ? "prekes" : d >= 50 && d <= 98 ? "paslaugos" : "";
  }
  /* Sutarties formos pasiūlymas pagal pavadinimą ir objektą - tik pasiūlymas, pasirenka žmogus */
  /* o.verte - Sutarties kaina be PVM, o.viesaVerte - paskelbta vertė (gali būti su PVM). „Mažoji“ darbų pirkimo-pardavimo sutartis - tik mažos
     vertės darbams (kaip Pirkimo sąlygų generatoriuje): kai vertė (paskelbta - net atėmus PVM) ne mažesnė už mažos vertės darbų ribą, nesiūloma. */
  function mazaVerte(o) {
    var T = global.GP_THRESHOLDS, rt = T && (T[REZ] || T.PI), r = rt && rt.mv_works, t = pvmTarifas();
    if (!r) return null;
    var v = o && o.verte != null ? o.verte : o && o.viesaVerte != null ? (t != null ? o.viesaVerte / (1 + t) : o.viesaVerte) : null;
    return v == null ? null : v < r;
  }
  /* Užsakymas per CPO LT katalogą (pavadinime „per CPO“, „CPO LT“, numeryje „CPO123“) - sutartis pagal CPO LT formą, ne pagal G-Procure formas (pilotas 2026-11-30) */
  function cpoSutartis(pav, nr) { return /(^| )(per cpo|cpo lt)( |$)/.test(norm(pav)) || /(^|[^a-z])cpo\s*\d{3,}/i.test(String(nr || "")); }
  function siulomaForma(pav, obj, o) {
    var n = norm(pav), rz = o && (o.rezimas === "VPI" || o.rezimas === "PI") ? o.rezimas : REZ;
    if (cpoSutartis(pav, o && o.nr)) return "KITA";
    /* Perkančiosios organizacijos (VPĮ) sutartys - VPT tipinės prekių ir paslaugų sąlygos; darbams VPT tipinių sąlygų nėra - nesiūloma */
    if (rz === "VPI") return obj === "prekes" ? "VPT_PREKES" : obj === "paslaugos" ? "VPT_PASLAUGOS" : "";
    if (obj !== "prekes" && /(^| )(eksploatavim|trasu valym)/.test(n)) return "EKS";
    if (obj === "darbai") return /(^| )projektavim/.test(n) ? "PSR" : /(^| )(rekonstr|statyb|rangos)/.test(n) ? "SR" : /(^| )(remont|paprast)/.test(n) && mazaVerte(o) !== false ? "DARBAI" : "";
    if (obj === "paslaugos") return /(^| )(projektavim|techninio projekto|darbo projekto)/.test(n) && !/ekspertiz/.test(n) ? "PPS" : "PASLAUGOS";
    return obj === "prekes" ? "PREKES" : "";
  }
  /* Sutartis sudaryta iki dabartinių LITGRID sutarčių formų (G-Procure formos - pagal 2024-2026 m. redakcijas; prekių ir paslaugų - pagal 2024 m.
     VPT tipines sąlygas): punktai ir kainos peržiūros taisyklė gali skirtis */
  var FORMU_NUO = "2024-01-01";
  function senaForma(s) { var v = vptTipines(s); return !!(s && s.data && s.forma !== "KITA" && (v ? s.data < v.nuo || (!!v.redakcijaNuo && s.data < v.redakcijaNuo) : s.data < FORMU_NUO)); }
  /* VPT tipinių sąlygų redakcija pagal Sutarties datą: „pries“ - Sutartis sudaryta anksčiau, nei tipinės sąlygos pradėtos taikyti; „ankstesne“ - prekių
     sutartis iki 2025-05-01 (galėjo būti sudaryta pagal pradinę redakciją); "" - dabartinė arba data nežinoma */
  function vptRedakcija(s) { var v = vptTipines(s); if (!v || !s.data) return ""; return s.data < v.nuo ? "pries" : v.redakcijaNuo && s.data < v.redakcijaNuo ? "ankstesne" : ""; }
  /* Ar formą galima įrašyti automatiškai (pasirinkus sutartį iš sąrašo): LITGRID AB formos - LITGRID AB sutartims nuo FORMU_NUO; VPT tipinės - kai
     Sutartis sudaryta po jų taikymo pradžios */
  function formaAutomatiskai(s, f) {
    if (!f || !turi(FORMOS, f)) return false;
    if (FORMOS[f].vpt) return !!s.data && s.data >= VPT_TIPINES[FORMOS[f].vpt].nuo;
    return s.vykdytojas === "litgrid" && !(s.data && s.data < FORMU_NUO);
  }
  /* Būdvardžiai (dalyviai) prieš „paslaugos“ / „darbai“ vardininku daugiskaita -> kilmininkas: „teisinės, susijusios“ -> „teisinių, susijusių“,
     „papildomi, smulkūs“ -> „papildomų, smulkių“. Nekeičiama, kai prieš daiktavardį ne būdvardis („remonto darbai“). Kai prieš būdvardį yra
     „ir“ / „bei“ ar galūnė dviprasmė (moteriškos giminės „-os“, „-ės“ gali būti ir vienaskaitos kilmininkas) - null (pavadinimo nesiūlome). */
  /* Daiktavardžių kilmininkai su ta pačia galūne kaip dalyviai („nuomos paslaugos“ - ne „nuomų“; rasta tikruose LITGRID AB ir UAB „EPSO-G“ pavadinimuose 2026-11-29) */
  var DAIKTAVARDZIAI_MOS = /^(nuomos|reklamos|programos|sistemos|schemos|problemos|temos|diagramos|platformos|normos)$/;
  function budvardziai(t, gim) {
    var w = t.split(/\s+/), i = w.length - 1, keista = false;
    /* įterptinė dalis kableliais („Teisinės, susijusios su pirkimais, paslaugos“) - linksnio nespėjame */
    if (/,$/.test(w[i])) return null;
    for (; i >= 0; i--) {
      var x = w[i], n = x.toLowerCase(), nk = null;
      if (gim === "mot") {
        if (/inės$/.test(n)) nk = x.slice(0, -2) + "ių";                       /* teisinės -> teisinių */
        else if (/ios$/.test(n)) nk = x.slice(0, -2) + "ų";                    /* susijusios -> susijusių */
        else if ((/(amos|omos|imos)$/.test(n) && !DAIKTAVARDZIAI_MOS.test(n)) || n === "kitos") nk = x.slice(0, -2) + "ų";   /* papildomos, teikiamos, kitos (ne „nuomos“, „reklamos“) */
      } else {
        if (/iai$/.test(n)) nk = x.slice(0, -2) + "ų";                         /* remontiniai -> remontinių */
        else if (/[^a]i$/.test(n)) nk = x.slice(0, -1) + "ų";                  /* papildomi -> papildomų */
        else if (/ūs$/.test(n)) nk = x.slice(0, -2) + "ių";                    /* smulkūs -> smulkių */
      }
      if (nk == null) break;
      w[i] = nk; keista = true;
    }
    if (keista && i >= 0 && (/^(ir|bei)$/i.test(w[i]) || /,$/.test(w[i]))) return null;
    return w.join(" ");
  }
  /* Paskutinis žodis „sutarties“ pavadinime kilmininku -> kitu linksniu (i: „sutartis“ / „sutartį“); be jo - null. Pavadinime po jo gali būti
     patikslinimas („... sutarties (POL, LAT, EST)“, „... sutarties per CPO“) - pilotas su UAB „EPSO-G“ susitarimais 2026-11-30 */
  function sutartiesZodis(pav, i) {
    var re = /(^|\s)(sutarties)(?=$|[\s,.;)])/gi, m, last = null;
    pav = String(pav || "");
    while ((m = re.exec(pav))) last = m;
    if (!last) return null;
    var at = last.index + last[1].length;
    return pav.slice(0, at) + (last[2].charAt(0) === "S" ? i.charAt(0).toUpperCase() + i.slice(1) : i) + pav.slice(at + 9);
  }
  /* Sutarties pavadinimas kilmininku iš paskelbto pavadinimo - tik aiškiais atvejais, kitaip "" (žmogus įrašo pats) */
  function pavadinimasKilmininku(pav) {
    var p = eilute1(pav, 380).replace(/[.\s]+$/, ""), m;
    if (!p) return "";
    if ((m = /^(.*\S)\s+pirkimas$/i.exec(p))) return m[1] + " pirkimo sutarties";
    if ((m = /^(.*\S)\s+sutartis$/i.exec(p))) return m[1] + " sutarties";
    /* „X sutartis (POL, LAT, EST)“, „X sutartis per CPO“, „X sutartis. I dalis - Y“ -> „X sutarties (POL, LAT, EST)“, „... sutarties (I dalis - Y)“ */
    if ((m = /^(.*\S)\s+sutartis(?:\s*\.\s*|\s+)(\(.+\)|per\s+\S.*|(?:[IVX]+|\d+)\s+dalis\b.*)$/i.exec(p)) && !/\bsutartis\b/i.test(m[1]))
      return m[1] + " sutarties " + (/^(?:[IVX]+|\d+)\s+dalis/i.test(m[2]) ? "(" + m[2] + ")" : m[2]);
    /* „Sutartis dėl X“ - tik kai X jau kilmininku („... paslaugų“, „... remonto“), ne vardininku („... stiprinimas“) */
    if ((m = /^sutartis\s+dėl\s+(.+)$/i.exec(p))) return /(ų|o|io|os|ės|aus)$/i.test(m[1]) ? m[1] + " sutarties" : "";
    if ((m = /^(.*\S)\s+paslaugos$/i.exec(p))) { var pk = budvardziai(m[1], "mot"); return pk == null ? "" : pk + " paslaugų pirkimo sutarties"; }
    if ((m = /^(.*\S)\s+darbai$/i.exec(p))) { var dk = budvardziai(m[1], "vyr"); return dk == null ? "" : dk + " darbų pirkimo sutarties"; }
    if (/\s(paslaugų|darbų|prekių)$/i.test(p)) return p + " pirkimo sutarties";
    /* „... skirstyklos rekonstravimas“, „... remontas“, „... rekonstravimas su ryšio bokšto įrengimu“ -> „... rekonstravimo (su ...) pirkimo sutarties“ */
    if ((m = /^(.*\S)\s+(\S+(?:imas|ymas)|remontas)(\s+su\s+\S.*)?$/i.exec(p))) return m[1] + " " + m[2].slice(0, -2) + "o" + (m[3] || "") + " pirkimo sutarties";
    return "";
  }
  /* BVPŽ kodas, objektas pagal jį ir pavadinimo kilmininku pasiūlymas iš viešos sutarties (sąrašo ar paieškos numeriu) */
  function papildyk(S, x, pildyta) {
    var s = S.sutartis, k = x && typeof x.bvpz === "string" && /^\d{8}$/.test(x.bvpz) ? x.bvpz : "";
    if (k) s.bvpz = k;
    if (!s.objektas && !objektas({ forma: s.forma })) { var ob = objektasIsBvpz(k); if (ob) { s.objektas = ob; if (pildyta) pildyta.push("objektas (pagal BVPŽ kodą)"); } }
    if (!s.pavadinimasKilm && x) {
      var lt = lietuviskaDalis(x.pav), pk = pavadinimasKilmininku(lt);
      if (pk) { s.pavadinimasKilm = pk; s.pavS = "cvpis"; }
      else if (lt) { s.pavadinimasKilm = pavadinimasKabutese(lt); s.pavS = "kabutes"; }
    }
  }
  /* Dvikalbis paskelbtas pavadinimas „LT pavadinimas / EN title“ - lietuviška dalis (anglų kalbos dalyje nėra lietuviškų raidžių) */
  function lietuviskaDalis(pav) {
    /* vidiniai pirkimo kodai pradžioje skliaustuose („(2026-PS-029) ...“, „(VPP-428) (2025-PS-050) ...“) - ne pavadinimo dalis */
    var p = eilute1(pav, 380).replace(/^sutartis\s+(?=\([A-Z0-9])/i, "").replace(/^(\([A-Z0-9][A-Za-z0-9./-]*\)\s*)+/, ""), d = p.split(/\s+\/\s+/);
    if (d.length === 2 && /[ąčęėįšųūž]/i.test(d[0]) && !/[ąčęėįšųūž]/i.test(d[1]) && /[a-z]{3}/i.test(d[1])) return d[0].trim();
    return p;
  }
  /* Kai linksnio nustatyti nepavyksta - paskelbtas pavadinimas kabutėse: „X“ pirkimo sutarties (kabutėse pavadinimas nelinksniuojamas) */
  function pavadinimasKabutese(pav) {
    var p = eilute1(pav, 360).replace(/[.\s]+$/, "").replace(/^[„"“”]+|[“"”]+$/g, "").replace(/"([^"]*)"/g, "„$1“");
    if (!p) return "";
    /* „Sutartis dėl X“, „X pirkimo sutartis“, „X sutartis“ - kabutėse tik objektas */
    p = p.replace(/^sutartis\s+dėl\s+/i, "").replace(/\s+(pirkimo\s+)?sutartis$/i, "").replace(/\s+pirkimas$/i, "");
    if (!p) return "";
    return "„" + p.charAt(0).toUpperCase() + p.slice(1) + "“ pirkimo sutarties";
  }
  /* Pradinė Sutarties kaina iš viešos (CVP IS) sutarties vertės. Viešuose duomenyse vertės dažniausiai skelbiamos su PVM (LITGRID AB 2 739 sutartyse
     su centais 98 % verčių atėmus 21 % PVM duoda kainą centais, kai atsitiktinėms būtų ~83 %): todėl laikoma, kad su PVM, išskyrus kai
     suma negali būti su PVM (atėmus PVM nesigauna centai) arba ji apvali, o atėmus PVM - ne (pvz. 15 000 Eur - tikėtina, be PVM).
     -> { verte, kaip: su | su-tiketina | be | be-negali | be-apvali } arba null */
  /* Viešos vertės PVM prielaida - shared/viesos-sutartys.js (2026-12-10 perkelta, kad PP-plan ir kiti įrankiai skaitytų vienodai) */
  function kainaIsViesos(v) { var V = global.GP_VIESOS_SUTARTYS; return V && V.kainaIsViesos ? V.kainaIsViesos(v) : null; }
  /* Iš viešų duomenų pasiūlytos reikšmės, kurias žmogus turi patikrinti: [{ k: laukas, pav, tekstas }] */
  function pasiulytos(S) {
    var s = S.sutartis, out = [];
    if (s.pavS && s.pavadinimasKilm) out.push({ k: "s.pavadinimasKilm", pav: "pavadinimas kilmininku", tekstas: s.pavadinimasKilm });
    if (s.verS && s.pradineVerte != null) out.push({ k: "s.pradineVerte", pav: "pradinė kaina be PVM", tekstas: eur(s.pradineVerte) + " Eur" });
    if (s.formaS && s.forma && FORMOS[s.forma]) out.push({ k: "s.forma", pav: "sutarties forma", tekstas: FORMOS[s.forma].pav });
    return out;
  }
  function patvirtinkPasiulytas(S) { var s = S.sutartis; s.pavS = ""; s.verS = ""; s.formaS = ""; }
  /* Pasirinkta sąrašo sutartis -> sutarties įrašas: vieši duomenys (isViesu), objektas pagal BVPŽ, pavadinimo kilmininku pasiūlymas.
     Kainos neįrašomos (vieša vertė gali būti su PVM) - jos lieka užuomina prie lauko. */
  function isSaraso(S, x, o) {
    o = o || {};
    if (!S || !x) return { ok: false };
    var r = isViesu(S, { sutartis: { nr: x.nr, sudaryta: x.sudaryta, galioja: x.galiojaV || x.galioja, pirkimoNr: x.pirkimoNr, pav: x.pav, verte: x.verte, tiekejas: x.tiekejas, tiekeju: x.tiekeju, saliuNera: x.saliuNera, siulomasTiekejas: x.siulomasTiekejas }, pakeitimai: x.pakeitimai, keliosSutartys: x.keliosSutartys });
    if (!r.ok) return r;
    papildyk(S, x, r.pildyta);
    var s = S.sutartis;
    if (s.pavS) r.pildyta.push("pavadinimas kilmininku (pasiūlytas)");
    /* pradinė kaina - iš viešos vertės, su žyma (patikrina žmogus) */
    if (s.pradineVerte == null) { var k = kainaIsViesos(s.viesaVerte); if (k) { s.pradineVerte = k.verte; s.verS = k.kaip; r.pildyta.push("pradinė kaina be PVM (iš CVP IS vertės)"); } }
    /* sutarties forma - LITGRID AB sutartims (G-Procure formos - LITGRID AB formų pagrindu) ir perkančiųjų organizacijų (VPĮ) prekių ir paslaugų
       sutartims (VPT tipinės sąlygos); kitiems - tik pasiūlymas prie lauko */
    if (!s.forma) {
      var f = siulomaForma(s.viesaPav || s.pavadinimasKilm, objektas(s) || objektasIsBvpz(s.bvpz), { verte: s.pradineVerte, viesaVerte: s.viesaVerte, rezimas: rezimas(S), nr: s.nr });
      if (formaAutomatiskai(s, f)) { s.forma = f; s.formaS = "siuloma"; r.pildyta.push("sutarties forma (pasiūlyta)"); }
    }
    s.gauta = dataISO(o.dabar) || s.gauta;
    r.keliosSutartys = x.keliosSutartys;
    return r;
  }
  /* Ar paskelbta vertė tikėtinai su PVM - shared/viesos-sutartys.js. Tik užuomina prie pasiūlymo - kainą įrašo žmogus. */
  function tiketinaSuPvm(v) { var V = global.GP_VIESOS_SUTARTYS; return !!(V && V.tiketinaSuPvm && V.tiketinaSuPvm(v)); }
  /* Ko dar trūksta, kad būtų galima rengti pakeitimą (1 žingsnio viršuje): [{ k: laukas, pav }] */
  function trukstaSutarciai(S) {
    var s = S.sutartis, out = [];
    if (!s.nr) out.push({ k: "s.nr", pav: "sutarties numeris" });
    if (!s.data) out.push({ k: "s.data", pav: "sudarymo data" });
    if (!s.forma) out.push({ k: "s.forma", pav: "sutarties forma" });
    if (!s.pavadinimasKilm) out.push({ k: "s.pavadinimasKilm", pav: "pavadinimas kilmininku" });
    if (s.pradineVerte == null) out.push({ k: "s.pradineVerte", pav: "pradinė kaina be PVM" });
    if (!s.tiekejoPav) out.push({ k: "s.tiekejoPav", pav: "kita Šalis" });
    return out;
  }

  /* Viešos funkcijos, gaunančios sutarties įrašą, nustato jo įstatymą (REZ) - kad nuorodos, sąvokos ir ribos būtų pagal jį */
  function suRezimu(f) {
    return function () {
      for (var i = 0; i < arguments.length; i++) { var a = arguments[i]; if (a && typeof a === "object" && a.sutartis && typeof a.sutartis === "object") { REZ = rezimas(a); break; } }
      return f.apply(this, arguments);
    };
  }
  dabartine = suRezimu(dabartine); skaiciuokInd = suRezimu(skaiciuokInd); blokoPatikros = suRezimu(blokoPatikros); patikros = suRezimu(patikros);
  kliuciu = suRezimu(kliuciu); rezultatas = suRezimu(rezultatas); susitarimas = suRezimu(susitarimas); skaiciavimoDok = suRezimu(skaiciavimoDok);
  skaiciuokPap = suRezimu(skaiciuokPap); skaiciuokTer = suRezimu(skaiciuokTer); patikslinta = suRezimu(patikslinta); pagrindimoDok = suRezimu(pagrindimoDok);
  terminai = suRezimu(terminai); esme = suRezimu(esme); uzbaik = suRezimu(uzbaik); isViesu = suRezimu(isViesu); isSaraso = suRezimu(isSaraso);
  jarPastabos = suRezimu(jarPastabos); nutrSiulymas = suRezimu(nutrSiulymas);
  global.GP_PAKEITIMAI = {
    indKat: indKat, eurostatInd: eurostatInd, metInd: metInd, metinisB: metinisB, laikZ: laikZ, saltinioIs: saltinioIs,
    VERSIJA: VERSIJA, SCHEMA: SCHEMA, RAKTAS: RAKTAS, RIBOS: RIBOS, FORMOS: FORMOS, IND: IND, PV_FORMOS: PV_FORMOS, pvForma: pvForma, SUB: SUB, TIPAI: TIPAI, DOKAI: DOKAI, PRADZIOS: PRADZIOS, PAGRINDAI: PAGRINDAI,
    eur: eur, fiks: fiks, proc: proc, r2: r2, apvalink: apvalink, dataISO: dataISO, dataZ: dataZ, beDviejuTasku: beDviejuTasku, duomenuIki: duomenuIki, duomenuIkiTekstas: duomenuIkiTekstas, link: link, cit: cit, apie: apie, ilgas: ilgas, pridekDienas: pridekDienas,
    forma: forma, salisP: salisP, salisT: salisT, taisykle: taisykle, naujasBlokas: naujasBlokas, naujaSutartis: naujaSutartis,
    sutartiesForma: sutartiesForma, saugyklosForma: saugyklosForma, blokoForma: blokoForma, indKilm: indKilm,
    dabartine: dabartine, suPvm: suPvm, skaiciuokInd: skaiciuokInd, kTekstas: kTekstas, blokoPatikros: blokoPatikros, patikros: patikros, kliuciu: kliuciu, rezultatas: rezultatas,
    susitarimas: susitarimas, skaiciavimoDok: skaiciavimoDok, blokoPagrindas: blokoPagrindas, skaiciuokPap: skaiciuokPap, skaiciuokTer: skaiciuokTer, skaiciuokUzt: skaiciuokUzt, mokejimuSuma: mokejimuSuma,
    patikslinta: patikslinta, ribos: ribos, ZIN_KAT: ZIN_KAT, zinForma: zinForma, zinExcel: zinExcel, zinKoefTekstas: zinKoefTekstas, zinIsTekstu: zinIsTekstu, zinSumos: zinSumos, zinPav: zinPav, objektas: objektas, apzvalga: apzvalga, artimiausi: artimiausi, pazymekAtlikta: pazymekAtlikta, PRAKTIKA: PRAKTIKA, LITEKO: LITEKO, blokoPraktika: blokoPraktika, praktikosEilute: praktikosEilute, ESM: ESM, ESM_PAAISK: ESM_PAAISK, OBJ: OBJ, TERMINAI: TERMINAI, SALTINIAI: SALTINIAI, saltiniaiSusitarimui: saltiniaiSusitarimui, pagrindimoDok: pagrindimoDok, terminai: terminai, esme: esme, uzbaik: uzbaik, isViesu: isViesu, paskutinisInd: paskutinisInd,
    lygink: lygink, norm: norm, viesaSutartis: viesaSutartis, viesasSarasas: viesasSarasas, viesosBusena: viesosBusena, paieskosZodziai: paieskosZodziai, ieskok: ieskok, zymiuVietos: zymiuVietos,
    objektasIsBvpz: objektasIsBvpz, siulomaForma: siulomaForma, senaForma: senaForma, FORMU_NUO: FORMU_NUO, VPT_TIPINES: VPT_TIPINES, vptTipines: vptTipines, vptRedakcija: vptRedakcija, formaAutomatiskai: formaAutomatiskai, viesosPvm: viesosPvm, viesiPokyciai: viesiPokyciai, papildyk: papildyk, laikotarpioMatas: laikotarpioMatas, kamienai: kamienai, pridekViesaPakeitima: pridekViesaPakeitima, patvirtinkTiekeja: patvirtinkTiekeja, budvardziai: budvardziai, pavadinimasKilmininku: pavadinimasKilmininku, isSaraso: isSaraso, trukstaSutarciai: trukstaSutarciai, pvmTarifas: pvmTarifas, tiketinaSuPvm: tiketinaSuPvm,
    BUDAI: BUDAI, naujas: naujas, subVardas: subVardas, jarKodai: jarKodai, jarPastabos: jarPastabos, JAR_PRIEZASTIS: JAR_PRIEZASTIS,
    rezimas: rezimas, rezimasPagalVykdytoja: rezimasPagalVykdytoja, nustatykRezima: nustatykRezima, santrumpa: santrumpa, istatymoPav: istatymoPav, vykdytojoSav: vykdytojoSav,
    pagrindas: pagrindas, PAGRINDAI_VPI: PAGRINDAI_VPI, sutartiesZodis: sutartiesZodis, cpoSutartis: cpoSutartis, kainaIsViesos: kainaIsViesos, pavadinimasKabutese: pavadinimasKabutese, lietuviskaDalis: lietuviskaDalis,
    pasiulytos: pasiulytos, patvirtinkPasiulytas: patvirtinkPasiulytas,
    IST_P: IST_P, KR: KR, krKlausimas: krKlausimas, NUTR_F: NUTR_F, nutrF: nutrF, nutrSiulymas: nutrSiulymas, nutrTaikyk: nutrTaikyk, nutrPunktas: nutrPunktas, nutrEsminis: nutrEsminis,
    nutrAnksciausia: nutrAnksciausia, nutrisBlokas: nutrisBlokas, nutraukimoForma: nutraukimoForma
  };
})(typeof window !== "undefined" ? window : this);
