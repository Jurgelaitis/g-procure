/* ============================================================================
 * G-Procure  shared/vpt-klausimai.js   (window.GP_VPT_KLAUSIMAI, 2026-12-19)
 * ----------------------------------------------------------------------------
 * 1. KLAUSIMAI - VPT prevencinės pirkimo dokumentų peržiūros klausimyno (registro „vpt_prevencijos_klausimynas“, perskaityta e-tar
 *    2026-12-19) 15 klausimų: kurios paketo patikros (shared/parengtis.js, shared/taisykles.js) su klausimu susijusios ir ką dar turi
 *    įvertinti žmogus. Klausimai perteikti trumpai savais žodžiais; atsakymo („taip“, „ne“) įrankis nerašo - tik ką patikra parodė.
 * 2. tikrink(o) - penkios patikros, kurių iki tol nebuvo (rezultatus rodo shared/parengtis.js):
 *    dalys_pagrindimas - VPĮ: objektas neskaidomas, o pagrindimo pirkimo sąlygose nerasta (PĮ to nereikalauja);
 *    tiesioginis_atsiskaitymas - ar sutarties projekte yra tiesioginio atsiskaitymo su subtiekėjais nuostata (SPS į ją nurodo);
 *    mokejimo_laikotarpis - sąskaitos apmokėjimo laikotarpis sutarties projekte ir įstatymo laikotarpis;
 *    kokybes_kontrole, zaliuju_kontrole - 9 klausimas: ar sutarties projekte numatyta, kas taikoma nevykdant pasiūlytų kokybės kriterijų ir
 *    žaliųjų reikalavimų. Tik „nerasta, patikrinkite“: tvarka gali būti pirkimo sąlygose, kurios dažnai yra sutarties dalis. Netaikoma, kai
 *    vertinama tik kaina ar sąnaudos arba perkama tik nematerialaus pobūdžio paslauga (Žaliųjų pirkimų aprašo 4.4.3 p.).
 * Išmatuota su 21-23 tikru CVP IS paketu (docs/istorija/shared.md). Tekstas - mažosiomis be diakritikų (GP_PRIVALOMI.tekstas.be).
 * Nieko nesaugo ir nesiunčia.
 * ========================================================================== */
(function (global) {
  "use strict";

  /* Mokėjimo laikotarpis kalendorinėmis dienomis nuo sąskaitos gavimo (registro mokejimo_laikotarpis): viesasis - perkančiajai organizacijai
     pagal VPĮ, didziausias - ir viešajam subjektui susitarus, ir ūkio subjektų sutartyje. */
  var MOKEJIMAS = { viesasis: 30, didziausias: 60, saltinis: "mokejimo_laikotarpis" };

  /* patikros - parengtis.js patikrų id arba pradžia su „*“; „t:“ - shared/taisykles.js patikros. */
  var KLAUSIMAI = [
    { nr: 1, lt: "Skelbimas užpildytas tinkamai, jo duomenys sutampa su pirkimo dokumentais", en: "The notice is completed correctly and matches the procurement documents",
      patikros: ["kalba", "pavadinimas", "dalys", "skelbimo_data", "trukme", "galiojimas_skelbimas", "budas", "vykdytojas", "rezimas_salygos", "cvpis_irasas"],
      zmogui: "Ar skelbime teisingi BVPŽ kodai, vertė, objekto aprašymas ir kiti čia nelyginami laukai?",
      zmoguiEn: "Are the CPV codes, the value, the description and other fields not compared here correct in the notice?" },
    { nr: 2, lt: "Pasiūlymų ar paraiškų pateikimo terminas", en: "Deadline for tenders or requests to participate",
      patikros: ["terminas", "t:terminas"],
      zmogui: "Ar terminas pakankamas pagal pirkimo sudėtingumą, o ne tik ne trumpesnis už mažiausią?",
      zmoguiEn: "Is the deadline sufficient for the complexity of the procurement, not only above the minimum?" },
    { nr: 3, lt: "Argumentai, kodėl nepirkta per CPO", en: "Reasons for not purchasing through the central purchasing body",
      patikros: ["privalomi_cpo"],
      zmogui: "Ar argumentai konkretūs: ko CPO kataloge nėra arba kuo jo pasiūla netinka šiam poreikiui?",
      zmoguiEn: "Are the reasons specific: what is missing from the CPB catalogue or why its offer does not fit this need?" },
    { nr: 4, lt: "Neskaidymo į dalis argumentai", en: "Reasons for not dividing into lots",
      patikros: ["dalys_pagrindimas"],
      zmogui: "Ar neskaidymo priežastys paaiškintos ir pagrįstos rinkos duomenimis, jeigu objektas neskaidomas?",
      zmoguiEn: "If the object is not divided, are the reasons explained and supported by market data?" },
    { nr: 5, lt: "Objektas aprašytas aiškiai, techninė specifikacija neriboja konkurencijos", en: "The object is described clearly and the technical specification does not restrict competition",
      patikros: ["nuos_standartai", "nuos_kvalifikacija", "nuos_terminai", "nuos_ts_priedai"],
      zmogui: "Ar reikalavimus gali atitikti bent keli rinkoje esantys tiekėjai ir ar kiekvienas reikalavimas susijęs su poreikiu?",
      zmoguiEn: "Can at least several suppliers on the market meet the requirements, and is each requirement linked to the need?" },
    { nr: 6, lt: "Tiekėjų pašalinimo pagrindai", en: "Grounds for exclusion of suppliers",
      patikros: ["privalomi_pasalinimas", "privalomi_nepasalinti", "privalomi_ebvpd"],
      zmogui: "Ar pašalinimo pagrindai surašyti pagal šiandien galiojančią įstatymo redakciją ir sutampa su EBVPD?",
      zmoguiEn: "Are the exclusion grounds in line with the current wording of the law and consistent with the ESPD?" },
    { nr: 7, lt: "Kvalifikacijos reikalavimai būtini, aiškūs ir proporcingi", en: "Qualification requirements are necessary, clear and proportionate",
      patikros: ["kval_*"],
      zmogui: "Ar kiekvienas reikalavimas būtinas šiai sutarčiai įvykdyti, o skaidant į dalis - proporcingas kiekvienai daliai?",
      zmoguiEn: "Is each requirement necessary to perform this contract and, if divided into lots, proportionate to each lot?" },
    { nr: 8, lt: "Aplinkos apsaugos ir kiti žalieji reikalavimai", en: "Environmental and other green requirements",
      patikros: ["nuos_zalieji"],
      zmogui: "Ar pasirinktas tinkamas žaliojo pirkimo būdas ir ar nurodyta, kaip tiekėjas įrodys atitiktį?",
      zmoguiEn: "Is the right green procurement option chosen and is it stated how the supplier proves compliance?" },
    { nr: 9, lt: "Tiekėjo įsipareigojimų patikra, priežiūra ir sankcijos sutartyje", en: "Verification, supervision and sanctions for the supplier's commitments in the contract",
      patikros: ["kokybes_kontrole", "zaliuju_kontrole"],
      zmogui: "Ar sutartyje nurodyta, kaip tikrinami žalieji reikalavimai ir pasiūlyti kokybės kriterijai ir kas taikoma jų nevykdant?",
      zmoguiEn: "Does the contract state how the green requirements and the offered quality criteria are verified and what applies if they are not met?" },
    { nr: 10, lt: "Pasiūlymų vertinimo kriterijai ir tvarka", en: "Evaluation criteria and procedure",
      patikros: ["privalomi_kriterijai", "privalomi_kaina", "privalomi_eurais", "privalomi_ak_pirma"],
      zmogui: "Ar kriterijai susiję su objektu, jų lyginamieji svoriai aiškūs, o balus pagal aprašymą būtų galima suskaičiuoti vienareikšmiškai?",
      zmoguiEn: "Are the criteria linked to the object, their weights clear and the scores calculable unambiguously?" },
    { nr: 11, lt: "Statinio informacinio modeliavimo (BIM) reikalavimai", en: "Building information modelling (BIM) requirements",
      patikros: [],
      zmogui: "Jei perkamas statinio projektavimas ar statyba: ar pagal Vyriausybės nustatytus atvejus BIM privalomas ir ar užsakovo informacijos reikalavimai pridėti?",
      zmoguiEn: "For design or construction works: is BIM mandatory in the cases set by the Government and are the employer's information requirements attached?" },
    { nr: 12, lt: "Sutarties sąlygos: kainos perskaičiavimas, atsiskaitymas, pagrindinės nuostatos", en: "Contract terms: price revision, payment and main provisions",
      patikros: ["sut_*", "tiesioginis_atsiskaitymas", "mokejimo_laikotarpis"],
      zmogui: "Ar kainos perskaičiavimo formulė, baudos ir kitų sąlygų turinys tinka šiam pirkimui?",
      zmoguiEn: "Are the price revision formula, penalties and the content of other terms suitable for this procurement?" },
    { nr: 13, lt: "Subtiekimas neribojamas", en: "Subcontracting is not restricted",
      patikros: ["privalomi_subtiekimas"],
      zmogui: "Ar dokumentuose nėra draudimo ar ribos pasitelkti subtiekėjus, o jei esmines užduotis turi atlikti pats tiekėjas - ar tai pagrįsta?",
      zmoguiEn: "Is there no ban or limit on subcontractors, and if essential tasks must be performed by the supplier itself, is this justified?" },
    { nr: 14, lt: "Kiti neatitikimai", en: "Other discrepancies", kiti: true, patikros: [],
      zmogui: "Ar dokumentuose nėra kitų klaidų, kurių patikros nemato?",
      zmoguiEn: "Are there any other errors that the checks cannot see?" },
    { nr: 15, lt: "Ar pirkimas tarptautinis", en: "Whether the procurement is international",
      patikros: ["t:kategorija", "t:budas_verte"],
      zmogui: "Ar vertė apskaičiuota kartu su visomis dalimis, pratęsimais ir pasirinkimo galimybėmis?",
      zmoguiEn: "Does the value include all lots, extensions and options?" }
  ];

  var TXT = {
    lt: {
      patikra: { dalys_pagrindimas: "Neskaidymo į dalis pagrindimas", tiesioginis_atsiskaitymas: "Tiesioginis atsiskaitymas su subtiekėjais sutartyje", mokejimo_laikotarpis: "Sąskaitų apmokėjimo laikotarpis sutartyje",
        kokybes_kontrole: "Kokybės kriterijų nevykdymo pasekmės sutartyje", zaliuju_kontrole: "Žaliųjų reikalavimų nevykdymo pasekmės sutartyje" },
      dalysPI: "Pirkimų įstatymas (PĮ) neskaidymo pagrindimo pirkimo dokumentuose nereikalauja", dalysRezimas: "taikomas įstatymas nežinomas", dalysSkaidomas: "pirkimo objektas skaidomas į dalis",
      dalysNeaisku: "SPS sakinio, ar objektas skaidomas, atpažinti nepavyko", beSps: "nėra SPS",
      dalysKita: "pagrindimas privalomas neskaidant tarptautinio pirkimo arba statybos darbų ir projektavimo paslaugų - patikrinkite, ar tai ne toks pirkimas",
      dalysNera: "Pirkimo objektas į dalis neskaidomas, o neskaidymo pagrindimo pirkimo sąlygose nerasta. Neskaidant {kada} objekto, pagrindimas nurodomas pirkimo dokumentuose.",
      dalysTarpt: "tarptautinio pirkimo", dalysDarbai: "statybos darbų ir projektavimo paslaugų",
      dalysNezinoma: "Pirkimo objektas į dalis neskaidomas, o neskaidymo pagrindimo pirkimo sąlygose nerasta. Pagrindimas privalomas, jei pirkimas tarptautinis arba perkami statybos darbai ir projektavimo paslaugos.",
      beSutarties: "pakete nėra sutarties projekto",
      tiesNenumato: "Sutarties projekte parašyta, kad tiesioginio atsiskaitymo su subtiekėjais galimybė nenumatoma{sps}. Įstatymas šią galimybę ir jos tvarką nurodo nustatyti pirkimo dokumentuose.",
      tiesSpsNumato: ", o SPS nurodyta, kad jo tvarka yra sutarties projekte",
      tiesSps: "SPS nurodyta, kad tiesioginio atsiskaitymo su subtiekėjais tvarka yra sutarties projekte, bet sutarties projekte tokios nuostatos nerasta.",
      tiesNera: "Tiesioginio atsiskaitymo su subtiekėjais galimybės ir tvarkos sutarties projekte nerasta (formuluotė gali būti kita).",
      mokNerasta: "apmokėjimo laikotarpio dienomis nuo sąskaitos gavimo sutarties projekte atpažinti nepavyko", mokGerai: "{n} d. ({v})",
      mokVPI: "Sutarties projekte sąskaitos apmokėjimo laikotarpis - {n} d. Perkančiosios organizacijos sutartyje įprastas laikotarpis - ne ilgesnis kaip {m} kalendorinių dienų nuo sąskaitos gavimo; ilgesnis galimas, tik jeigu dėl to aiškiai susitarta ir tai objektyviai pagrįsta.",
      mokIlgas: "Sutarties projekte sąskaitos apmokėjimo laikotarpis - {n} d., ilgesnis kaip {d} kalendorinių dienų. Perkančiosios organizacijos sutartyje tokia sąlyga negaliotų, kitų subjektų sutartyje - galima tik aiškiai susitarus ir jeigu tai nėra nesąžininga tiekėjui.",
      mokInfo: "Sutarties projekte sąskaitos apmokėjimo laikotarpis - {n} d. Jeigu pirkėjas yra perkančioji organizacija pagal VPĮ, įprastas laikotarpis - ne ilgesnis kaip {m} kalendorinių dienų nuo sąskaitos gavimo.",
      kokKaina: "vertinama tik kaina ar sąnaudos, kokybės kriterijų nėra", kokNeaisku: "SPS sakinio, kaip vertinami pasiūlymai, atpažinti nepavyko",
      kokNera: "Pasiūlymai vertinami pagal kainos ir kokybės santykį, o sutarties projekte nerasta, kas taikoma tiekėjui, kuris nevykdo pasiūlytų kokybės kriterijų (pvz., bauda). Formuluotė gali būti kita arba tvarka nustatyta pirkimo sąlygose.",
      kokNetaikoma: "Pasiūlymai vertinami pagal kainos ir kokybės santykį, o sutarties projekto punkte dėl kokybės kriterijų nevykdymo parašyta, kad jis netaikomas.",
      zalNematerialu: "perkama nematerialaus pobūdžio paslauga (Žaliųjų pirkimų aprašo 4.4.3 p.), atskirų žaliųjų reikalavimų nėra", zalNeaisku: "SPS nuostatos dėl žaliųjų reikalavimų atpažinti nepavyko",
      zalNera: "Pagal SPS pirkime taikomi žalieji reikalavimai, o sutarties projekte nerasta nei jų, nei kas taikoma jų nevykdant. Formuluotė gali būti kita arba tvarka nustatyta pirkimo sąlygose ar techninėje specifikacijoje, kuri yra sutarties dalis.",
      zalBeSankcijos: "Žalieji reikalavimai sutarties projekte yra, bet šalia jų nerasta, kas taikoma jų nevykdant (pvz., bauda). Gali būti taikomos bendros sutarties nuostatos dėl pažeidimų."
    },
    en: {
      patikra: { dalys_pagrindimas: "Reasons for not dividing into lots", tiesioginis_atsiskaitymas: "Direct payment to subcontractors in the contract", mokejimo_laikotarpis: "Invoice payment period in the contract",
        kokybes_kontrole: "Consequences in the contract for not meeting the quality criteria", zaliuju_kontrole: "Consequences in the contract for not meeting the green requirements" },
      dalysPI: "the Law on Procurement by Contracting Entities does not require reasons for not dividing into lots in the documents", dalysRezimas: "the applicable law is unknown", dalysSkaidomas: "the object is divided into lots",
      dalysNeaisku: "the SPS sentence on division into lots was not recognised", beSps: "no SPS",
      dalysKita: "reasons are mandatory when an international procurement or construction works and design services are not divided - check whether this is such a procurement",
      dalysNera: "The object is not divided into lots, and no reasons were found in the procurement conditions. When {kada} are not divided, the reasons are given in the procurement documents.",
      dalysTarpt: "international procurements", dalysDarbai: "construction works and design services",
      dalysNezinoma: "The object is not divided into lots, and no reasons were found in the procurement conditions. Reasons are mandatory if the procurement is international or covers construction works and design services.",
      beSutarties: "no draft contract",
      tiesNenumato: "The draft contract states that direct payment to subcontractors is not provided for{sps}. The law requires this option and its procedure to be set out in the procurement documents.",
      tiesSpsNumato: ", while the SPS says the procedure is in the draft contract",
      tiesSps: "The SPS says that the procedure for direct payment to subcontractors is in the draft contract, but no such provision was found there.",
      tiesNera: "The option of direct payment to subcontractors and its procedure were not found in the draft contract (the wording may differ).",
      mokNerasta: "the payment period in days from receipt of the invoice was not recognised in the draft contract", mokGerai: "{n} days ({v})",
      mokVPI: "The invoice payment period in the draft contract is {n} days. In contracts of a contracting authority the usual period is up to {m} calendar days from receipt of the invoice; a longer one is possible only if expressly agreed and objectively justified.",
      mokIlgas: "The invoice payment period in the draft contract is {n} days, longer than {d} calendar days. In a contract of a contracting authority such a term would be invalid; in contracts of other entities it is possible only if expressly agreed and not unfair to the supplier.",
      mokInfo: "The invoice payment period in the draft contract is {n} days. If the buyer is a contracting authority under the Law on Public Procurement, the usual period is up to {m} calendar days from receipt of the invoice.",
      kokKaina: "only the price or cost is evaluated, there are no quality criteria", kokNeaisku: "the SPS sentence on how tenders are evaluated was not recognised",
      kokNera: "Tenders are evaluated by the price-quality ratio, but the draft contract was not found to say what applies to a supplier who does not meet the offered quality criteria (e.g. a penalty). The wording may differ or the procedure may be set out in the procurement conditions.",
      kokNetaikoma: "Tenders are evaluated by the price-quality ratio, but the clause of the draft contract on not meeting the quality criteria is marked as not applicable.",
      zalNematerialu: "an intangible service is purchased (point 4.4.3 of the Green Procurement Rules), there are no separate green requirements", zalNeaisku: "the SPS provision on green requirements was not recognised",
      zalNera: "According to the SPS green requirements apply, but neither the requirements nor what applies if they are not met were found in the draft contract. The wording may differ or the procedure may be in the procurement conditions or the technical specification, which is part of the contract.",
      zalBeSankcijos: "The green requirements are in the draft contract, but what applies if they are not met (e.g. a penalty) was not found next to them. General provisions on breach of contract may apply."
    }
  };
  function tx(l) { return TXT[l === "en" ? "en" : "lt"]; }
  function sub(s, v) { return String(s).replace(/\{(\w+)\}/g, function (m, k) { return v[k] != null ? v[k] : m; }); }
  function T() { return global.GP_PRIVALOMI && global.GP_PRIVALOMI.tekstas; }
  /* Pirmas sutapimas dokumentuose: { doc, b, citata, m } arba null */
  function rask(docs, re) {
    var t = T(), r = null;
    (docs || []).some(function (d) {
      var dt = t.dokTekstas(d), m = re.exec(dt.t);
      if (m) { var c = t.citata(dt, m.index, m[0].length); r = { doc: d, b: c.b, citata: c.t, m: m }; }
      return !!r;
    });
    return r;
  }

  var NESKAIDOMAS = /pirkimo objektas (i (pirkimo objekto )?dalis )?(yra |nera |nebus )?(neskaidomas|skaidomas)/;
  /* Pagrindimas - tame pačiame sakinyje („neskaidomas, kadangi ...“, „neskaidymo priežastys: ...“) arba iškart kitame, kuris prasideda priežastimi.
     Kitų sakinių „motyvai“ ir „priežastys“ (pvz., Komisijos sprendimo) - ne neskaidymo pagrindimas. Taškas prieš skaičių sakinio nebaigia. */
  var NESK = "(neskaidom|neskaidym|nera skaidom|nebus skaidom|neskaidyti)\\w*", SAK = "(?:[^.;]|\\.(?=\\d))";
  var PAGRINDAS = "(pagrindim|pagrindzia|argument|priezast|motyv|kadangi|atsizvelgiant i|siekiant|, nes |del )";
  var NESKAID_PAGR = new RegExp(NESK + SAK + "{0,200}?" + PAGRINDAS + "|" + PAGRINDAS + SAK + "{0,200}?" + NESK + "|" + NESK + SAK + "{0,60}\\. (?:\\d[\\d.]* )?(to priezast|priezast|pagrindim|argument|toks sprendimas)");
  var TIESIOGINIS = /tiesiogin\w* atsiskait\w*|atsiskait\w* .{0,40}tiesiogiai|trisal\w* sutart/;
  var TIES_NENUMATO = /(nenumato|nenumatom\w*|nenumatyt\w*) tiesiogin\w* atsiskait\w*|tiesiogin\w* atsiskait\w*.{0,60}(nenumatom|nenumatyt|nenumato)/;
  var SPS_I_SUTARTI = /tiesiogin\w* atsiskait\w*.{0,140}tvarka (nurodyta|nustatyta|pateikt\w*|yra) sutarties projekt/;

  /* Sąskaitos apmokėjimo laikotarpiai: pirkėjas apmoka / atsiskaito per N dienų nuo sąskaitos gavimo. Avansas, netesybos, draudimas, garantija ir
     tiekėjo mokėjimai - ne. Darbo dienos paverčiamos kalendorinėmis (x 7 / 5). */
  var MOK_RE = /(apmok\w*|sumok\w*|atsiskait\w*|perved\w*|saskait\w*)((?:[^.;]|\.(?=\d)){0,160}?)per (\d{1,3}) ?(?:\([^)]{0,40}\))? ?(kalendorin\w* |darbo )?(?:dienu|dienas|diena)([^.;]{0,90})/g;
  function mokejimai(docs) {
    var t = T(), out = [];
    (docs || []).forEach(function (d) {
      var dt = t.dokTekstas(d), m;
      MOK_RE.lastIndex = 0;
      while ((m = MOK_RE.exec(dt.t))) {
        var s = m[0], pries = dt.t.slice(Math.max(0, m.index - 80), m.index);
        if (!/saskait\w*/.test(s) || !/apmok|sumok|atsiskait|perved/.test(s) || !/gavim|pateikim|gaut/.test(m[5])) continue;
        if (/avans|isankstin|netesyb|baud|delspinig|draud|garantij|uztikrinim|kredito|subtiek|subrang/.test(pries + s)) continue;
        if (/(tiekejas|rangovas|pardavejas|projektuotojas|vykdytojas) (privalo |turi |isipareigoja )?(apmok|sumok|atsiskait)/.test(pries + s)) continue;
        var n = +m[3]; if (/darbo/.test(m[4] || "")) n = Math.round(n * 7 / 5);
        if (n < 1) continue;
        var c = t.citata(dt, m.index, s.length);
        out.push({ n: n, doc: d, b: c.b, citata: c.t });
      }
    });
    return out;
  }

  /* 9 klausimas. Vertinimo būdas - iš SPS sakinio „pasiūlymai bus vertinami pagal ekonomiškai naudingiausio pasiūlymų vertinimo kriterijų - ...“ */
  var VERTINIMAS = /ekonomiskai naudingiaus\w* pasiulym\w* vertinimo kriterij\w*[ :\u2013\u2014-]{1,5}(?:pagal )?((?:kainos|sanaudu)[^.]{0,25} ir kokybes santyk\w*|kain\w*|sanaud\w*)/;
  var SANKCIJA = "(?:baud[aąou]\\w*|netesyb\\w*|delspinig\\w*|nutrauk\\w*)";
  var KOK_KRIT = "(?:kokybini\\w* kriterij\\w*|kokybes (?:vertinimo )?(?:kriterij|parametr)\\w*|pasiulyme (?:nurodyt|deklaruot|pasiulyt)\\w* [^.;]{0,60}(?:kriterij|parametr|bal)\\w*)";
  var KOK_RE = new RegExp(SANKCIJA + SAK + "{0,200}?" + KOK_KRIT + SAK + "{0,90}|" + KOK_KRIT + SAK + "{0,240}?" + SANKCIJA, "g");
  /* Kas sutartyje numatyta nevykdant kokybės kriterijų: { yra, netaikoma } - pirmos vietos. BS nuoroda į SS nustatytą baudą pati jos nenustato. */
  function kokybesPasekmes(docs) {
    var t = T(), out = { yra: null, netaikoma: null };
    (docs || []).forEach(function (d) {
      var dt = t.dokTekstas(d), m;
      KOK_RE.lastIndex = 0;
      while (!out.yra && (m = KOK_RE.exec(dt.t))) {
        if (/specialiosiose (sutarties )?salygose nustatyt/.test(m[0])) continue;
        var c = t.citata(dt, m.index, m[0].length), x = { doc: d, b: c.b, citata: c.t };
        if (/(punktas |nera )?netaikom/.test(dt.t.slice(m.index, m.index + m[0].length + 60))) out.netaikoma = out.netaikoma || x;
        else out.yra = x;
      }
    });
    return out;
  }
  var ZALI_TAIKOMI = /taikomi zalieji reikalavimai|zaliuosius pirkimus, tvarkos apras\w*[^;]{0,60} 4\.[1-4]/;
  var ZALI_NEMATERIALU = /apras\w* 4\.4\.3(?!\.?\d)/;
  var ZALI_SUT = /aplinkos apsaugos vadybos|d1-508|(?:aplinkosaug\w*|aplinkos apsaugos|zali\w*) (?:ir \(arba\) socialini\w* )?kriterij\w*|zali\w* reikalavim\w*|(?:baud|netesyb)\w* del aplinkosaug\w*/g;
  /* „Aplinkosaugos reikalavimai“ apskritai (darbų vietoje, projekte) - ne žaliojo pirkimo reikalavimas (matavimas 2026-12-19: trys klaidingi iš 23) */
  /* Žalieji reikalavimai sutartyje: pirma vieta ir pirma vieta su pasekme šalia (tas pats ar gretimas sakinys) */
  function zaliejiSutartyje(docs) {
    var t = T(), out = { yra: null, pasekme: null };
    (docs || []).forEach(function (d) {
      var dt = t.dokTekstas(d), m;
      ZALI_SUT.lastIndex = 0;
      while (!out.pasekme && (m = ZALI_SUT.exec(dt.t))) {
        var c = t.citata(dt, m.index, m[0].length), x = { doc: d, b: c.b, citata: c.t };
        if (!out.yra) out.yra = x;
        var pries = dt.t.slice(Math.max(0, m.index - 100), m.index).split(/[;]|\. (?=\D)/).pop(), po = dt.t.slice(m.index, m.index + m[0].length + 420);
        if (new RegExp(SANKCIJA).test(pries + po) && !/netaikom/.test(po.slice(0, 200))) out.pasekme = x;
      }
    });
    return out;
  }

  /* o: { sps, salygos (SPS, BPS, skelbimas), sutartis (sutarties SS ir BS), prieduSutartis (sutarties priedai), rezimas, skaidomas (true / false / null),
          kategorija ("tarptautinis" ir kt. ar null), objektas, mazosVertes, kalba }
     Grąžina { patikros: [{ id, grupe, pav, busena, pastaba | vieta }], radiniai: [{ id, grupe, lygis, tekstas, vietos, teise }] }. */
  function tikrink(o) {
    o = o || {};
    var X = tx(o.kalba), patikros = [], radiniai = [];
    if (!T()) throw new Error("GP_PRIVALOMI.tekstas neįkeltas (shared/privalomi-elementai.js)");
    var p = function (id, grupe, busena, pastaba, vieta) { patikros.push({ id: id, grupe: grupe, pav: X.patikra[id], busena: busena, pastaba: pastaba || "", vieta: vieta || null }); };
    var r = function (id, grupe, lygis, tekstas, vietos, teise) { patikros.push({ id: id, grupe: grupe, pav: X.patikra[id], busena: "radinys", pastaba: "", vieta: null }); radiniai.push({ id: id, grupe: grupe, lygis: lygis, tekstas: tekstas, vietos: vietos, teise: teise }); };

    /* Neskaidymo pagrindimas */
    var dg = "privalomi", did = "dalys_pagrindimas";
    if (o.rezimas === "PI") p(did, dg, "netaikoma", X.dalysPI);
    else if (o.rezimas !== "VPI") p(did, dg, "nepatikrinta", X.dalysRezimas);
    else if (!o.sps) p(did, dg, "nepatikrinta", X.beSps);
    else {
      var sk = o.skaidomas, nv = rask([o.sps], NESKAIDOMAS);
      if (sk == null && nv) sk = nv.m[4] === "skaidomas" && !/nera|nebus/.test(nv.m[3] || "");
      if (sk === true) p(did, dg, "netaikoma", X.dalysSkaidomas);
      else if (sk == null) p(did, dg, "nepatikrinta", X.dalysNeaisku);
      else {
        // BPS bendros nuostatos („jeigu pirkimo objektas į dalis neskaidomas“) - ne pagrindimas, todėl ieškoma SPS ir skelbime
        var pg = rask([o.sps].concat(o.skelbimas ? [o.skelbimas] : []), NESKAID_PAGR);
        var tarpt = o.kategorija === "tarptautinis", darbai = o.objektas === "darbai";
        if (pg) p(did, dg, "gerai", "", pg);
        else if (!tarpt && !darbai && o.kategorija) p(did, dg, "netaikoma", X.dalysKita);
        else r(did, dg, tarpt || darbai ? "tikrinti" : "info", tarpt || darbai ? sub(X.dalysNera, { kada: tarpt ? X.dalysTarpt : X.dalysDarbai }) : X.dalysNezinoma, nv ? [nv] : [], ["dalys_neskaidymas"]);
      }
    }

    var sg = "sutarties_elementai", sut = o.sutartis || [], su = sut.concat(o.prieduSutartis || []);
    /* 9 klausimas: kokybės kriterijų ir žaliųjų reikalavimų nevykdymo pasekmės sutartyje (2026-12-19) */
    function devintas() {
      var kid = "kokybes_kontrole", zid = "zaliuju_kontrole", klt = ["vpt_prevencijos_klausimynas"];
      var vb = o.sps ? rask([o.sps], VERTINIMAS) : null;
      if (!o.sps) p(kid, sg, "nepatikrinta", X.beSps);
      else if (!vb) p(kid, sg, "nepatikrinta", X.kokNeaisku);
      else if (!/kokyb/.test(vb.m[1])) p(kid, sg, "netaikoma", X.kokKaina);
      else if (!sut.length) p(kid, sg, "nepatikrinta", X.beSutarties);
      else {
        var kk = kokybesPasekmes(su);
        if (kk.yra) p(kid, sg, "gerai", "", kk.yra);
        else r(kid, sg, "tikrinti", kk.netaikoma ? X.kokNetaikoma : X.kokNera, kk.netaikoma ? [kk.netaikoma, vb] : [vb], klt);
      }
      var zt = o.sps ? rask([o.sps], ZALI_TAIKOMI) : null, zn = o.sps ? rask([o.sps], ZALI_NEMATERIALU) : null;
      if (!o.sps) p(zid, sg, "nepatikrinta", X.beSps);
      else if (zn) p(zid, sg, "netaikoma", X.zalNematerialu);
      else if (!zt) p(zid, sg, "nepatikrinta", X.zalNeaisku);
      else if (!sut.length) p(zid, sg, "nepatikrinta", X.beSutarties);
      else {
        var zz = zaliejiSutartyje(su);
        if (zz.pasekme) p(zid, sg, "gerai", "", zz.pasekme);
        else if (zz.yra) r(zid, sg, "info", X.zalBeSankcijos, [zz.yra], klt);
        else r(zid, sg, "tikrinti", X.zalNera, [zt], klt);
      }
    }

    /* Tiesioginis atsiskaitymas su subtiekėjais */
    if (!sut.length) { p("tiesioginis_atsiskaitymas", sg, "nepatikrinta", X.beSutarties); p("mokejimo_laikotarpis", sg, "nepatikrinta", X.beSutarties); devintas(); return { patikros: patikros, radiniai: radiniai }; }
    var spsN = o.sps ? rask([o.sps], SPS_I_SUTARTI) : null, ne = rask(sut, TIES_NENUMATO), yra = ne ? null : rask(su, TIESIOGINIS), tt = ["tiesioginis_atsiskaitymas_subtiekejams"];
    if (ne) r("tiesioginis_atsiskaitymas", sg, "tikrinti", sub(X.tiesNenumato, { sps: spsN ? X.tiesSpsNumato : "" }), [ne].concat(spsN ? [spsN] : []), tt);
    else if (yra) p("tiesioginis_atsiskaitymas", sg, "gerai", "", yra);
    else if (spsN) r("tiesioginis_atsiskaitymas", sg, "tikrinti", X.tiesSps, [spsN], tt.concat(["dokumentu_aiskumas"]));
    else r("tiesioginis_atsiskaitymas", sg, o.mazosVertes ? "info" : "tikrinti", X.tiesNera, [], tt);

    /* Sąskaitų apmokėjimo laikotarpis */
    var mk = mokejimai(sut).sort(function (a, b) { return b.n - a.n; })[0];
    if (!mk) p("mokejimo_laikotarpis", sg, "nepatikrinta", X.mokNerasta);
    else if (mk.n <= MOKEJIMAS.viesasis) p("mokejimo_laikotarpis", sg, "gerai", "", mk);
    else {
      var v = { n: mk.n, m: MOKEJIMAS.viesasis, d: MOKEJIMAS.didziausias }, ilgas = mk.n > MOKEJIMAS.didziausias;
      r("mokejimo_laikotarpis", sg, ilgas || o.rezimas === "VPI" ? "tikrinti" : "info", sub(ilgas ? X.mokIlgas : o.rezimas === "VPI" ? X.mokVPI : X.mokInfo, v), [mk], [MOKEJIMAS.saltinis]);
    }
    devintas();
    return { patikros: patikros, radiniai: radiniai };
  }

  /* Ar dokumentuose minimas statinio informacinis modelis (BIM): pirma vieta arba null - tik faktas 11 klausimui, ne išvada */
  function bim(docs) { return rask(docs, /statinio informacin\w* model\w*|(^|[^a-z])bim(?![a-z])/); }

  /* Klausimų suvestinė iš patikrų ir radinių: patikros - [{ id, pav, busena, pastaba }] (taisyklių id - „t:...“), radiniai - [{ id, lygis, ... }].
     Grąžina kiekvienam klausimui { nr, pav, zmogui, gerai, radiniu, nepatikrinta, netaikoma, patikros: [...], radiniai: [...] }. */
  function tinka(sablonas, id) { return sablonas.charAt(sablonas.length - 1) === "*" ? String(id).indexOf(sablonas.slice(0, -1)) === 0 : sablonas === id; }
  function suvestine(patikros, radiniai, kalba) {
    var en = kalba === "en";
    var priklauso = function (id) { return KLAUSIMAI.some(function (k) { return k.patikros.some(function (s) { return tinka(s, id); }); }); };
    return KLAUSIMAI.map(function (k) {
      var ar = k.kiti ? function (id) { return !priklauso(id); } : function (id) { return k.patikros.some(function (s) { return tinka(s, id); }); };
      var pt = (patikros || []).filter(function (x) { return x.id && ar(x.id); }), rd = (radiniai || []).filter(function (x) {
        return x.id && (x.id === "dokumentai" && x.dok === "ts" ? k.nr === 5 : ar(x.id)); });   // pakete nėra techninės specifikacijos - 5 klausimas
      var kiek = function (b) { return pt.filter(function (x) { return x.busena === b; }).length; };
      return { nr: k.nr, pav: en ? k.en : k.lt, zmogui: en ? k.zmoguiEn : k.zmogui, gerai: kiek("gerai"), nepatikrinta: kiek("nepatikrinta"), netaikoma: kiek("netaikoma"), patikros: pt, radiniai: rd };
    });
  }

  global.GP_VPT_KLAUSIMAI = { versija: "1.0", KLAUSIMAI: KLAUSIMAI, MOKEJIMAS: MOKEJIMAS, tikrink: tikrink, suvestine: suvestine, bim: bim, _mokejimai: mokejimai };
})(typeof window !== "undefined" ? window : this);
