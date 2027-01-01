/* ============================================================================
 * G-Procure  shared/irankiai.js   (window.GP_IRANKIAI)
 * Įrankių sąrašas - vienas tiesos šaltinis (nuo 2026-11-14; iki tol gyveno „Apie G-Procure“ puslapio scenarijuje):
 * pirkimo ciklo etapai (STAGES), ikonos (IKONOS), įrankiai pirkimo organizatoriams (MODULES) ir tiekėjams (SUPPLY).
 * Naudoja „Apie G-Procure“ (G-Procure_Project.html - žemėlapis, katalogas, skaičiai) ir svetainės paieška (shared/paieska.js).
 * Portalo (index.html) kortelių aprašymai - tie patys sakiniai kaip sumLt / sumEn (sargas shared/testai.html).
 * Pasikeitus įrankiui - atnaujink jo įrašą čia (sumLt, galiLt, daugiauLt, rezLt ir angliškus).
 * ========================================================================== */
(function (root) {
  "use strict";

  /* href reikšmės paimtos pažodžiui iš portalo (index.html) kortelių.
     Kiekvienas įrankis: sumLt / sumEn - vienas sakinys, galiLt / galiEn - ką daro (rodoma iškart),
     daugiauLt / daugiauEn - kitos galimybės (suskleista), rezLt / rezEn - rezultatas.
     Žymos: kortele - skaito bendrą pirkimo kortelę (GP_KORTELE.mount; sargas shared/testai.html),
     ai - veikia DI pagrindu, kalbos - sąsaja arba dokumentai ir anglų kalba.
     Tekstai - tik tai, ką įrankis tikrai daro; pasikeitus įrankiui - atnaujink ir čia.
  */

  var STAGES = [
    { num: 1, lt: "Planavimas", en: "Planning" },
    { num: 2, lt: "Pasirengimas", en: "Preparation" },
    { num: 3, lt: "Vykdymas", en: "Execution" },
    { num: 4, lt: "Sutartis ir ataskaitos", en: "Contract and reporting" }
  ];

  /* Ikonos - tos pačios kaip portalo kortelėse (24 x 24, linijinės). */
  var IKONOS = {
    "pp-plan": '<path d="M3 5h18M3 12h18M3 19h12"/><circle cx="20" cy="19" r="2"/>',
    "pp-market-kpi": '<path d="M4 18a8 8 0 1 1 16 0"/><path d="M12 18l4.5-5"/><circle cx="12" cy="18" r="1.3"/>',
    "pp-ts": '<path d="M9 3h7l4 4v13a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z"/><path d="M16 3v4h4"/><path d="M12 12h4M12 16h4"/><circle cx="6" cy="14" r="3"/>',
    "pp-qual": '<circle cx="12" cy="9" r="6"/><path d="M9 14.5 7 22l5-3 5 3-2-7.5"/><path d="m9.5 9 1.8 1.8L15 7"/>',
    "pp-salygos": '<path d="M9 3h7l4 4v13a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z"/><path d="M16 3v4h4"/><path d="M8 21H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h1"/><path d="M11 12h5M11 16h5"/>',
    "pp-cost-benefit": '<path d="M12 3v18"/><path d="M5 7h14"/><path d="M5 7l-2 6a4 4 0 0 0 8 0Z"/><path d="M19 7l2 6a4 4 0 0 1-8 0Z"/>',
    "pp-graphs": '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18"/><path d="M8 3v4M16 3v4"/><path d="M7 14h4M7 17h6"/>',
    "pp-protocols": '<path d="M8 4h9l3 3v13a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z"/><path d="M17 4v3h3"/><path d="M10 12l2 2 4-4"/><path d="M10 17h6"/>',
    "pp-negotiation": '<path d="M3 6a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H8l-4 3v-3a1 1 0 0 1-1-1Z"/><path d="M9 14v1a2 2 0 0 0 2 2h6l4 3v-3a2 2 0 0 0 2-2v-5a2 2 0 0 0-2-2h-3"/>',
    "pp-report": '<path d="M3 21h18"/><rect x="6" y="13" width="3" height="6"/><rect x="11" y="9" width="3" height="10"/><rect x="16" y="5" width="3" height="14"/>',
    "pp-carbon": '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6"/>',
    "pp-sutartys": '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6"/><path d="M12 10v6"/><path d="M9 18h6"/>',
    "pp-viesos-sutartys": '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/><path d="M7.5 9h6M7.5 12h4"/>',
    "tiekejams": '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8"/><path d="M18.5 14.2a6.5 6.5 0 0 1 3 5.8"/>',
    "epd": '<path d="M8 3h8l4 4v13a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z"/><path d="M16 3v4h4"/><path d="M10.5 17c0-3 1.6-5 5-5.5 0 3.4-1.8 5.5-5 5.5Z"/>'
  };

  var MODULES = [
    {
      id: "pp-plan", code: "PP-Planning", stage: 1, cat: "planning",
      badgeLt: "Planavimas", badgeEn: "Planning",
      maturity: "kuriamas",
      nameLt: "Pirkimų planas ir vertės ribos", nameEn: "Procurement plan and value thresholds",
      href: "PP-plan/EPSO-G_pirkimu_planavimas_MVP.html",
      sumLt: "Metinio plano analizė, vertės ribos pagal BVPŽ grupes, terminai ir centralizavimas.",
      sumEn: "Annual plan analysis, value thresholds by CPV groups, timelines and centralisation.",
      galiLt: [
        "Planą įkelia iš Excel ar CSV (neatpažintus stulpelius susiejate patys, pasirinkimas įsimenamas) ir prie kiekvieno pirkimo parodo, ką pataisyti",
        "To paties tipo pirkimus grupuoja pagal VPT vertės skaičiavimo metodiką ir tikrina, ar pirkimo būdas tinka visos grupės vertei",
        "Neplaninis pirkimas: kurie pirkimo būdai galimi, pridėjus jį prie jau suplanuotų",
        "Terminai ir komandos krūvis pagal standartines pirkimų trukmes"
      ],
      galiEn: [
        "Imports the plan from Excel or CSV (you map unrecognised columns yourself, the choice is remembered) and shows what to fix for each procurement",
        "Groups same-type procurements under the VPT value calculation methodology and checks whether the procedure fits the value of the whole group",
        "Unplanned procurement: which procedures are possible once it is added to those already planned",
        "Timelines and team workload based on standard procurement durations"
      ],
      daugiauLt: [
        "Sutarčių žemėlapis: įmonės sutartys, kurios baigiasi per 12 ar 24 mėn., ir ar jų pirkimas jau yra plane - iš viešų sutarčių duomenų, tik paspaudus",
        "Centralizavimo galimybės tarp grupės įmonių - skaičiuojama naršyklėje taisyklėmis, be DI",
        "Ir kitų perkančiųjų organizacijų ar subjektų planams: organizacija aprašoma su taikomu įstatymu (PĮ, VPĮ ar abu), rodomas vienos organizacijos arba visų planas",
        "Pakartotinai įkėlus planą parodoma, kurie pirkimai nauji, pakeisti ar sutampa - įrašoma tik patvirtinus",
        "CVP IS planuojamų pirkimų suvestinė: į iš CVP IS atsisiųstą šabloną įrašomi organizacijos metų pirkimai, o ką užpildyti patiems, išvardijama; užpildytą suvestinę galima importuoti atgal",
        "Vertės pagrindimo lapas: numatoma vertė iš ankstesnio laimėjusio pasiūlymo, kiekių ir įkainių ar rinkos konsultacijos kainų, perskaičiuota pagal kainų indeksą, apimtį ir rezervą; ribų patikra ir Word priedas, užfiksuota vertė į kortelę - su šaltiniu, be DI",
        "Iš plano eilutės sukuriama pirkimo kortelė",
        "BVPŽ kodų paieška lietuvių ir anglų kalba"
      ],
      daugiauEn: [
        "A contract map: the company's contracts ending within 12 or 24 months and whether their procurement is already in the plan - from public contract data, only on click",
        "Centralisation opportunities between group companies - an algorithm in the browser, not AI",
        "Also for plans of other contracting authorities or entities: an organisation is described with the applicable law (PĮ, VPĮ or both), the plan is shown for one organisation or for all",
        "When a plan is imported again, it shows which procurements are new, changed or unchanged - saved only after confirmation",
        "CVP IS planned procurement summary: the organisation's procurements for the year are written into the template downloaded from CVP IS, and what to fill in yourself is listed; a filled summary can be imported back",
        "Value justification sheet: the estimated value from the previous winning bid, quantities and unit prices or market consultation prices, recalculated by a price index, scope and reserve; threshold check and a Word annex, the recorded value written to the card - with its source, no AI",
        "A procurement card can be created from a plan line",
        "CPV code search in Lithuanian and English"
      ],
      rezLt: "plano suvestinės Excel ir PDF formatu, CVP IS planuojamų pirkimų suvestinė, pirkimo kortelė, numatomos vertės skaičiavimas (Word)",
      rezEn: "plan summaries in Excel and PDF, the CVP IS planned procurement summary, a procurement card, an estimated value calculation (Word)"
    },
    {
      id: "pp-market-kpi", code: "PP-Market-KPI", stage: 1, cat: "analysis",
      kortele: true,
      badgeLt: "Stebėsena", badgeEn: "Monitoring",
      maturity: "naudojamas",
      kalbos: true,
      nameLt: "Rinkos rodikliai ir kainų indeksavimas", nameEn: "Market indicators and price indexation",
      href: "PP-market-KPI/EPSO-G_Rinkos_KPI_skydelis.html",
      sumLt: "Kainų, darbo užmokesčio ir tiekimo rodikliai bei indeksavimo sąlygos sutarčiai.",
      sumEn: "Price, wage and supply indicators and indexation clauses for the contract.",
      galiLt: [
        "Kainų, metalų, energijos, transporto ir darbo užmokesčio rodikliai su įspėjimo ribomis; atnaujinami iš viešų šaltinių - Lietuvos duomenų portalo, Eurostat, FRED, Niujorko federalinio rezervo banko",
        "Pirkimo rinkos apžvalga pagal pirkimo pavadinimą: diagnozė ir rekomenduojami sutartiniai veiksmai",
        "Kainos peržiūros (indeksavimo) sąlyga penkiais žingsniais - pagal VPT tipinių sutarčių sąlygų sandarą",
        "Veiksmai įrašomi į pirkimo kortelę ir rodomi rengiant pirkimo sąlygas"
      ],
      galiEn: [
        "Price, metal, energy, transport and wage indicators with thresholds; updated from public sources - the Lithuanian Data Portal, Eurostat, FRED, the Federal Reserve Bank of New York",
        "A market review by procurement title: a diagnosis and recommended contract actions",
        "A price review (indexation) clause in five steps - following the structure of the VPT standard contract terms",
        "Actions are saved to the procurement card and shown when the procurement conditions are prepared"
      ],
      daugiauLt: [
        "Doleriais skelbiamos kainos - ir eurais pagal ECB kursą; ES importo kilmė pagal prekių grupes (Eurostat)",
        "Rinkų profiliai pagal perkančią įmonę",
        "Iliustracinės ir ankstesnio laikotarpio reikšmės visada pažymėtos",
        "Sąsaja lietuvių ir anglų kalba"
      ],
      daugiauEn: [
        "Prices published in dollars - also in euros at the ECB rate; EU import origin by product group (Eurostat)",
        "Market profiles by purchasing company",
        "Illustrative and earlier-period values are always labelled",
        "Interface in Lithuanian and English"
      ],
      rezLt: "rinkos apžvalga, indeksavimo sąlygos tekstas, veiksmai pirkimo kortelėje",
      rezEn: "a market review, the indexation clause text, actions in the procurement card"
    },
    {
      id: "pp-ts", code: "PP-TS", stage: 2, cat: "planning",
      kortele: true,
      badgeLt: "Specifikacija", badgeEn: "Specification",
      maturity: "bandomasis",
      ai: true,
      nameLt: "Techninė specifikacija ir rinkos konsultacija", nameEn: "Technical specification and market consultation",
      href: "PP-ts/TS_Asistentas.html",
      sumLt: "TS rengimas ir patikra su DI; rinkos konsultacijos kvietimas ir suvestinės.",
      sumEn: "Drafting and checking a TS with AI; market consultation invitation and summaries.",
      galiLt: [
        "Parengia TS projektą pagal jūsų atsakymus - tik apie pirkimo objektą: kvalifikacijos reikalavimai, vertinimo kriterijai ir sutarties sankcijos į TS nerašomi",
        "Tikrina parengtą TS taisyklėmis ir DI: ieško subjektyvių sąvokų, prekių ženklų, neaiškių kiekių",
        "Rinkos konsultacija: klausimai pagal TS, kvietimas, atsakymų suvestinė be dalyvių pavadinimų, susitikimo santrauka",
        "Teisės nuorodos pateikiamos pagal pirkimo vykdytojui taikomą įstatymą (PĮ arba VPĮ)"
      ],
      galiEn: [
        "Drafts a TS from your answers - only about the subject of the procurement: qualification requirements, award criteria and contract penalties are not written into the TS",
        "Checks a prepared TS with rules and AI: subjective terms, brand names, unclear quantities",
        "Market consultation: questions based on the TS, an invitation, a summary of answers without participant names, a meeting summary",
        "Contracting body and law (PĮ or VPĮ) - legal references follow it"
      ],
      daugiauLt: [
        "Kibernetinio saugumo reikalavimų skyrius pagal teisės aktus - taisyklėmis, be DI",
        "Rinkos konsultacijai - galimi adresatai iš viešų sutarčių duomenų; panašių sutarčių paieška",
        "DI kainos įvertis - tik orientacinis ir į numatomą vertę neperkeliamas",
        "Word dokumentai oficialiu stiliumi; DI parengtas tekstas pažymėtas"
      ],
      daugiauEn: [
        "A cybersecurity requirements section based on legislation - rule-based, without AI",
        "For a market consultation - possible addressees from public contract data; a search for similar contracts",
        "The AI price estimate is indicative only and is not carried over to the estimated value",
        "Word documents in an official style; AI-drafted text is labelled"
      ],
      rezLt: "TS Word dokumentas, patikros ataskaita, rinkos konsultacijos dokumentai",
      rezEn: "a TS Word document, a check report, market consultation documents"
    },
    {
      id: "pp-qual", code: "PP-QUAL", stage: 2, cat: "planning",
      kortele: true,
      badgeLt: "Kvalifikacija", badgeEn: "Qualification",
      maturity: "bandomasis",
      ai: true,
      kalbos: true,
      nameLt: "Kvalifikacijos reikalavimai", nameEn: "Qualification requirements",
      href: "PP-qual/PP-QUAL.html",
      sumLt: "Reikalavimų rengimas ir proporcingumo patikra pagal VPT metodiką, padedant DI.",
      sumEn: "Drafting requirements and checking proportionality against the VPT methodology.",
      galiLt: [
        "Patirties ir pajamų ribos pagal VPT Tiekėjo kvalifikacijos reikalavimų nustatymo metodiką - pagal numatomą vertę, objektą ir sutarties trukmę",
        "Parengia reikalavimus pagal pirkimo kontekstą arba patikrina jūsų tekstą - taisyklėmis ir DI",
        "Kiekvieną reikalavimą patvirtina žmogus; DI pataisos taikomos tik jas pažymėjus",
        "Specialistų reikalavimai vertinami atskirai nuo tiekėjo patirties; prie reikalaujamų sertifikatų primenama nurodyti „arba lygiavertis“"
      ],
      galiEn: [
        "Experience and turnover limits under the VPT methodology for setting supplier qualification requirements - by estimated value, subject and contract duration",
        "Drafts requirements from the procurement context or checks your text - with rules and AI",
        "Each requirement is approved by a person; AI corrections are applied only when selected",
        "Requirements for specialists are assessed separately from supplier experience; for certificates it reminds you of “or equivalent”"
      ],
      daugiauLt: [
        "Rinkos pajėgumas pagal viešus duomenis: kiek Lietuvos įmonių atitiktų pajamų ir patirties ribas",
        "Pirkimo objekto dalims - ribos kiekvienai daliai",
        "Dvikalbis LT / EN priedas su vertimo patikra",
        "Nepatvirtinti ar nepatikrinti reikalavimai pažymimi kaip juodraštis"
      ],
      daugiauEn: [
        "Market capacity from public data: how many Lithuanian companies would meet the turnover and experience limits",
        "For lots - limits for each lot",
        "A bilingual LT / EN annex with a translation check",
        "An unapproved or unchecked set is marked as a draft"
      ],
      rezLt: "Word priedas pirkimo sąlygoms - versija pirkimo organizatoriui ir versija tiekėjams",
      rezEn: "a Word annex to the procurement conditions - an internal version and a version for suppliers"
    },
    {
      id: "pp-salygos", code: "PP-SALYGOS", stage: 2, cat: "planning",
      kortele: true,
      badgeLt: "Sąlygos", badgeEn: "Conditions",
      maturity: "kuriamas",
      ai: true,
      kalbos: true,
      nameLt: "Pirkimo sąlygos ir sutarties projektas", nameEn: "Procurement conditions and draft contract",
      href: "PP-salygos/PP-SALYGOS.html",
      sumLt: "Sąlygų paketas ir sutarties projektas iš standartinių šablonų, parengtų dokumentų patikra.",
      sumEn: "Conditions package and draft contract from standard templates; prepared documents check.",
      galiLt: [
        "Bendrosios ir specialiosios sąlygos, tiekėjų pildomos formos ir priedai atviram konkursui, skelbiamoms ir neskelbiamoms deryboms, mažos vertės pirkimui ir dinaminei pirkimo sistemai - lietuvių arba lietuvių ir anglų kalba",
        "Sutarties projektas pagal vieną iš septynių LITGRID sutarčių rūšių - nuo prekių ir paslaugų iki rangos ir eksploatavimo darbų",
        "Iš jūsų dokumentų perkeliama: kvalifikacijos ir žaliųjų reikalavimų lentelės, kainų lentelė iš Excel, vertinimo metodika; grafikas - iš pirkimo kortelės",
        "Kiekviena siūloma reikšmė pažymėta „Siūloma“ ir tampa „Patvirtinta“ tik jums ją patvirtinus"
      ],
      galiEn: [
        "General and special conditions, supplier forms and annexes: open procedure, negotiated procedures with and without publication, small-value procurement, dynamic purchasing system - in Lithuanian or in Lithuanian and English",
        "A draft contract from seven LITGRID contract families - from goods and services to works and maintenance works",
        "Carried over from your documents: qualification and green requirement tables, a price table from Excel, the evaluation methodology; the schedule - from the procurement card",
        "Each suggested value is marked “Suggested” and becomes “Confirmed” only through your action"
      ],
      daugiauLt: [
        "„Tikrinti parengtus dokumentus“: palyginimas su standartine forma, privalomi dokumentų ir sutarties elementai, techninės specifikacijos, sąlygų ir sutarties nuoseklumas - taisyklėmis, be DI",
        "DI gali pasiūlyti atsakymus iš jūsų dokumentų su citata: dokumentai į DI siunčiami tik paspaudus mygtuką arba jums leidus tai daryti šiame pirkime; nacionalinio saugumo pirkime - tik paspaudus mygtuką",
        "Sugeneruoto paketo patikra, santrauka tvirtintojui ir CVP IS pildymo atmintinė",
        "Poveikio klimatui neutralizavimo pramonės akto (NZIA) ir kibernetinio saugumo nuostatos tarptautiniams pirkimams - klausimai ir tekstas kopijuoti",
        "Darbas saugomas juodraštyje šioje naršyklėje - galima tęsti vėliau",
        "DI vertimai į anglų kalbą ir DI atpažintas skenuotų dokumentų tekstas dokumentuose pažymėti",
        "Pirkimo vykdytojas - LITGRID AB arba AB „Amber Grid“: pirkimo sąlygos rengiamos pagal tuos pačius šablonus su bendrovės duomenimis, o sutarties projektas - prekių, paslaugų ir statybos rangos pirkimams"
      ],
      daugiauEn: [
        "“Check prepared documents”: comparison with the standard form, mandatory document and contract elements, consistency of the technical specification, conditions and contract - rule-based, without AI",
        "AI can suggest answers from your documents with a citation: content is sent when you press the button or when you allow it for that procurement; in a national security procurement - only by button",
        "A check of the generated package, a summary for the approver and a CVP IS data-entry checklist",
        "Net-Zero Industry Act (NZIA) and cybersecurity provisions for international procurements - questions and text to copy",
        "Work is saved as a draft in this browser - you can continue later",
        "AI translations into English and AI-recognised text of scanned documents are labelled in the documents",
        "Contracting body - LITGRID AB or AB “Amber Grid”: procurement conditions - the same templates with its data, draft contract - for goods, services and construction works"
      ],
      rezLt: "Word dokumentų paketas (ZIP), sutarties projektas, patikros ataskaita",
      rezEn: "a package of Word documents (ZIP), a draft contract, a check report"
    },
    {
      id: "pp-cost-benefit", code: "PP-Cost-Benefit", stage: 2, cat: "analysis",
      kortele: true,
      badgeLt: "Analizė", badgeEn: "Analysis",
      maturity: "kuriamas",
      kalbos: true,
      nameLt: "Pasiūlymų vertinimas, kaštų ir naudos analizė", nameEn: "Tender evaluation and cost-benefit analysis",
      href: "PP-cost-benefit/",
      sumLt: "Ekonominio naudingumo skaičiuoklė ir didelės vertės pirkimų kaštų ir naudos analizė.",
      sumEn: "Economic-benefit calculator and cost-benefit analysis for high-value procurements.",
      galiLt: [
        "Vertinimo kriterijų rekomendacijos pagal pirkimo pavadinimą, tarp jų - saugaus darbų organizavimo ir gyvavimo ciklo sąnaudų kriterijai",
        "Lyginamieji svoriai ir formulės pagal VPT gaires; prireikus - atskiri kriterijai pirkimo objekto dalims",
        "Vertinimo metodikos priedas pirkimo sąlygoms (Word, lietuvių arba anglų kalba); metodika įrašoma ir į pirkimo kortelę",
        "Tiekėjų pasiūlymų balai, pasiūlymų eilė ir vertinimo suvestinė komisijai"
      ],
      galiEn: [
        "Award criteria recommendations from the procurement title - including safe work organisation and life-cycle costs",
        "Weights and formulas from the VPT guidelines; where needed - separate criteria for lots",
        "An evaluation methodology annex for the procurement conditions (Word, in Lithuanian or English); the methodology is also saved to the procurement card",
        "Tender scores, a ranking and an evaluation summary for the committee"
      ],
      daugiauLt: [
        "Teisinės patikros pagal PĮ arba VPĮ ir minimalus pereinamasis kokybės balas",
        "Kaštų ir naudos analizė: alternatyvų palyginimas, grynoji dabartinė vertė ir daugiakriterė matrica",
        "Skaičiuoklės sąsaja lietuvių ir anglų kalba"
      ],
      daugiauEn: [
        "Legal checks under PĮ or VPĮ and a minimum quality pass score",
        "Cost-benefit analysis: comparison of alternatives, net present value and a multi-criteria matrix",
        "The calculator interface in Lithuanian and English"
      ],
      rezLt: "vertinimo metodikos priedas, vertinimo suvestinė, kaštų ir naudos analizė",
      rezEn: "an evaluation methodology annex, an evaluation summary, a cost-benefit analysis"
    },
    {
      id: "pp-graphs", code: "PP-Graphs", stage: 2, cat: "planning",
      kortele: true,
      badgeLt: "Grafikai", badgeEn: "Schedules",
      maturity: "naudojamas",
      kalbos: true,
      nameLt: "Pirkimo grafikas ir terminai", nameEn: "Procurement schedule and deadlines",
      href: "PP-graphs/Litgrid_Pirkimu_grafiku_generatorius.html",
      sumLt: "Procedūros grafikas darbo dienomis pagal pirkimo būdą ir standartines trukmes.",
      sumEn: "Procedure schedule in working days by procurement procedure and standard durations.",
      galiLt: [
        "Etapų grafikas pagal pirkimo būdą; terminai skaičiuojami darbo dienomis, atsižvelgiant į Lietuvos šventes",
        "Įspėja, kai etapas trumpesnis už įstatymo nustatytą trumpiausią terminą - PĮ arba VPĮ pagal įmonę",
        "Standartinės pirkimų trukmės pagal metus ir trukmių skaičiuoklė",
        "Grafikas įrašomas į pirkimo kortelę - iš jos jis patenka į specialiąsias pirkimo sąlygas"
      ],
      galiEn: [
        "A stage schedule by procedure; deadlines are counted in working days with Lithuanian public holidays",
        "Warns when a stage is shorter than the statutory minimum - PĮ or VPĮ depending on the company",
        "Standard procurement durations by year and a duration calculator",
        "The schedule is saved to the procurement card - from there it goes into the special procurement conditions"
      ],
      daugiauLt: [
        "Grafikas anglų kalba; pirkimo pavadinimą gali išversti DI",
        "Palyginimas su panašiais CVP IS pirkimais pagal BVPŽ kodą"
      ],
      daugiauEn: [
        "A schedule in English; AI can translate the procurement title",
        "Comparison with similar CVP IS procurements by CPV code"
      ],
      rezLt: "spausdinti paruoštas grafikas (PDF), grafikas pirkimo kortelėje",
      rezEn: "a printable schedule (PDF), a schedule in the procurement card"
    },
    {
      id: "pp-protocols", code: "PP-Protocols", stage: 3, cat: "execution",
      kortele: true,
      badgeLt: "Vykdymas", badgeEn: "Execution",
      maturity: "kuriamas",
      kalbos: true,
      nameLt: "Pirkimo komisijos protokolai ir pranešimai", nameEn: "Procurement committee minutes and notices",
      href: "PP-protocol/LITGRID_Generatorius_v3.html",
      sumLt: "Komisijos protokolai ir pranešimai tiekėjams nuo pirkimo pradžios iki laimėtojo nustatymo.",
      sumEn: "Committee protocols and notices to suppliers from the start of a procurement to the award.",
      galiLt: [
        "Protokolų sekos atviram konkursui, skelbiamoms ir neskelbiamoms deryboms, dinaminei pirkimo sistemai",
        "Pranešimai tiekėjams pagal protokolo sprendimus - kiekvienam tiekėjui pagal jo rezultatą, lietuvių ir anglų kalba",
        "Komisijos sprendimai be numatytųjų reikšmių: kol nepasirinkta, protokolas nekuriamas",
        "Terminų skaičiuoklė: atidėjimo terminas, pretenzijos, darbo dienos"
      ],
      galiEn: [
        "Protocol sequences for the open procedure, negotiated procedures with and without publication, and the dynamic purchasing system",
        "Notices to suppliers based on the protocol decisions - for each supplier according to its result, in Lithuanian and English",
        "Committee decisions have no default values: until a choice is made, the protocol is not generated",
        "A deadline calculator: standstill period, claims, working days"
      ],
      daugiauLt: [
        "Užkoduota užklausa organizacijos patvirtintam DI įrankiui - tiekėjai kodais, sumos procentais",
        "Pirkimų importas iš Excel ir veiksmų žurnalas"
      ],
      daugiauEn: [
        "An encoded prompt for an AI tool approved by the organisation - suppliers as codes, amounts as percentages",
        "Import of procurements from Excel and an action log"
      ],
      rezLt: "protokolai ir pranešimai tiekėjams Word formatu",
      rezEn: "protocols and notices to suppliers in Word"
    },
    {
      id: "pp-negotiation", code: "PP-Negotiation", stage: 3, cat: "execution",
      kortele: true,
      badgeLt: "Vykdymas", badgeEn: "Execution",
      maturity: "kuriamas",
      ai: true,
      kalbos: true,
      nameLt: "Pasiūlymų analizė ir derybos", nameEn: "Bid analysis and negotiation",
      href: "PP-negotiation/EPSO-G_Derybu_Pasirengimo_Irankis.html",
      sumLt: "Pasiūlymų įkainių matrica, derybų ribos ir rekomendacijos kiekvienam tiekėjui.",
      sumEn: "Line-item price matrix, negotiation limits and recommendations for each supplier.",
      galiLt: [
        "Pasiūlymai įkeliami iš Excel, Word ar PDF; keli failai iš karto ir neaiškūs failai pirmiausia parodomi peržiūrai",
        "Įkainių matrica: mažiausias, aukštas ir rizikingai žemas įkainis, derybų svertas",
        "Rekomendacijos kiekvienam tiekėjui ir derybų ribos",
        "Užkoduotos DI užklausos: tiekėjai kodais, sumos procentais"
      ],
      galiEn: [
        "Offers are loaded from Excel, Word or PDF; several files at once and unclear files are first shown for review",
        "A line-item price matrix: the lowest, a high and a risky-low rate, negotiation leverage",
        "Recommendations for each supplier and negotiation limits",
        "Encoded AI prompts: suppliers as codes, amounts as percentages"
      ],
      daugiauLt: [
        "PDF, kurio įrankis pats neperskaito, gali perskaityti DI - tik jums paspaudus mygtuką",
        "Derybų sesijų ir raundų žurnalas",
        "Sąsaja lietuvių ir anglų kalba, analizės eksportas į Excel"
      ],
      daugiauEn: [
        "A PDF the tool cannot read itself can be read by AI - only on click",
        "A log of negotiation sessions and rounds",
        "Interface in Lithuanian and English, analysis export to Excel"
      ],
      rezLt: "derybų planas ir analizė Excel formatu",
      rezEn: "a negotiation plan and an analysis in Excel"
    },
    {
      id: "pp-report", code: "PP-Report", stage: 4, cat: "reporting",
      kortele: true,
      badgeLt: "Pažymos", badgeEn: "Reports",
      maturity: "kuriamas",
      nameLt: "Mažos vertės pirkimo apklausa ir pažyma", nameEn: "Low-value procurement survey and record",
      href: "PP-report/PP-report.html",
      sumLt: "Elektroninė apklausa iki 15 000 Eur be PVM, pirkimo pažyma ir raštai tiekėjams.",
      sumEn: "Electronic quotation request up to EUR 15,000 excl. VAT, report and letters to suppliers.",
      galiLt: [
        "Elektroninė apklausa iki 15 000 Eur be PVM: kvietimai tiekėjams, pasiūlymai viena forma lietuvių ar anglų kalba, pasiūlymų eilė ir pažyma iš apklausos duomenų",
        "Pasiūlymai atveriami pasibaigus terminui arba visiems kviestiems tiekėjams juos pateikus; pasiūlymų eilę sudaro taisyklės, sprendimą patvirtina žmogus; žurnalas su vientisumo patikra",
        "Dvi pažymos formos - Aprašo 1 ir 2 priedai - su patikra prieš generuojant: neatsakyti klausimai ir prieštaravimai su nuorodomis į laukus",
        "Pranešimai tiekėjams apie rezultatus: paruošti laiškai iš elektroninės apklausos ir Word raštai prie pažymos"
      ],
      galiEn: [
        "An electronic request for quotation up to EUR 15,000 excluding VAT: invitations to suppliers, quotations in one form in Lithuanian or English, a ranking and a report filled in from the request data",
        "Quotations are opened after the deadline or once all invited suppliers have submitted them; the ranking is made by rules, the decision is confirmed by a person; a log with an integrity check",
        "Two report forms - Annexes 1 and 2 of the rules - with a check before generating: unanswered questions and contradictions with links to the fields",
        "Notices to suppliers about the results: prepared emails from the electronic request and Word letters with the report"
      ],
      rezLt: "pažyma ir raštai tiekėjams Word formatu",
      rezEn: "a report and letters to suppliers in Word"
    },
    {
      id: "pp-carbon", code: "PP-carbon", stage: 4, cat: "reporting",
      badgeLt: "Ataskaitos", badgeEn: "Reporting",
      maturity: "kuriamas",
      ai: true,
      kalbos: true,
      nameLt: "Anglies pėdsakas ir ESRS duomenys", nameEn: "Carbon footprint and ESRS data",
      href: "PP-carbon/index.html",
      sumLt: "Projekto ŠESD skaičiavimas, pasiūlymų anglies pėdsakas ir ESRS duomenys ataskaitai.",
      sumEn: "Project GHG calculation, carbon footprint of offers and ESRS data for reporting.",
      galiLt: [
        "Projekto skaičiuoklė su emisijos faktorių biblioteka",
        "Produkto EPD reikšmę (A1-A3) DI pasiūlo su citata - ji patvirtinama tik tada, kai reikšmė yra dokumente",
        "Tiekėjų pasiūlymų vertinimas pagal kainą ir anglies pėdsaką",
        "Ataskaitos: ES taksonomijos suvestinė ir vieša ataskaita; ESRS duomenys - pirkimų Scope 3 pagal metus, atsisiunčiami JSON ir CSV failais"
      ],
      galiEn: [
        "A project calculator with an emission factor library",
        "AI proposes the product EPD value (A1-A3) with a citation - it is confirmed only when the value is in the document",
        "Evaluation of supplier offers by price and carbon footprint",
        "Reports: an EU Taxonomy summary and a public report; ESRS data - procurement Scope 3 by year, downloadable as JSON and CSV files"
      ],
      daugiauLt: [
        "Metodinis pagrindas - GHG protokolas, EN 15804 ir gyvavimo ciklo vertinimas",
        "Sąsaja lietuvių ir anglų kalba"
      ],
      daugiauEn: [
        "Methodological basis - the GHG Protocol, EN 15804 and life-cycle assessment",
        "Interface in Lithuanian and English"
      ],
      rezLt: "anglies pėdsako įvertinimas, ataskaitos Word formatu ir ESRS duomenys",
      rezEn: "a carbon footprint assessment, reports in Word and ESRS data",
      extra: [
        { href: "PP-carbon/epd.html", labelLt: "Tiekėjo EPD įrankis", labelEn: "Supplier EPD tool" }
      ]
    },
    /* Nuo 2026-11-28 vietoje ESG ir atitikties įrankio (PP-esg), kuris nebevystomas ir kataloge neberodomas (naudotojo sprendimas). */
    {
      id: "pp-sutartys", code: "PP-Sutartys", stage: 4, cat: "execution",
      badgeLt: "Sutartys", badgeEn: "Contracts",
      /* 2026-12-01 - bandomas (naudotojo sprendimas: pagrindiniai darbai baigti, patikra su 50 paskelbtų LITGRID AB susitarimų) */
      maturity: "bandomasis",
      nameLt: "Sutarties pakeitimai", nameEn: "Contract amendments",
      href: "PP-sutartys/index.html",
      sumLt: "Susitarimo projektas: indeksavimas, papildomi darbai, terminas - su įstatymo ribomis.",
      sumEn: "Draft amendment agreement: indexation, additional works, term - with the statutory limits.",
      galiLt: [
        "Sutartis randama tarp viešai paskelbtų LITGRID AB, AB „Amber Grid“, UAB „EPSO-G“ ir UAB „Energy cells“ sutarčių pagal pirkimo objekto pavadinimo žodį, tiekėją ar numerį - numeris, datos, kita Šalis ir paskelbti pakeitimai užpildomi patys, o pavadinimas kilmininku ir pradinė kaina be PVM - pasiūlomi patikrinti",
        "Kainos perskaičiavimas: indeksų reikšmės iš Lietuvos duomenų portalo, Sutartyje nustatytos ribos ir laikotarpio patikra; taisyklė pasiūloma pagal LITGRID AB sutarčių formas, UAB „EPSO-G“ sutartims - pagal VPT tipines sąlygas",
        "Papildomi ir atsisakomi darbai, termino pratęsimas ir kitos sąlygos - su Pirkimų įstatymo (UAB „EPSO-G“ - Viešųjų pirkimų įstatymo) ribomis ir esminio pakeitimo klausimais",
        "Patikros remiasi VPT sutarčių keitimo gairėmis ir teismų praktika - su nuorodomis į sprendimus"
      ],
      galiEn: [
        "The contract is found among the published contracts of LITGRID AB, AB Amber Grid, UAB EPSO-G and UAB Energy cells by a word of the title, the supplier or the number - the number, dates, the other party and published amendments are filled in automatically, and the title and the original price excluding VAT are suggested for checking",
        "Price indexation: index values from the Lithuanian Data Portal, a check of the threshold and period set in the contract; the rule is suggested from the LITGRID AB contract forms, for UAB EPSO-G contracts - from the VPT standard terms",
        "Additional and withdrawn works, extension of the term and other terms - with the limits of the Law on Procurement (for UAB EPSO-G - the Law on Public Procurement) and questions on substantial modification",
        "The checks follow the VPT contract modification guidelines and case law - with links to the judgments"
      ],
      daugiauLt: [
        "Vienas susitarimas gali jungti kelis pakeitimus; susitarimo projektas, skaičiavimas ir pagrindimas derinimui (Word)",
        "Papildomi darbai su techninės užduoties nauja redakcija, sustabdyto vykdymo atnaujinimu, įvykdymo terminais, mokėjimo etapais procentais ir apskaičiuota užtikrinimo suma",
        "Kitos Šalies žiniaraštis: kiekviena eilutė perskaičiuojama su koeficientu pagal Sutarties formą, parodomi skirtumai, o perskaičiuotas žiniaraštis (Excel) pridedamas prie susitarimo - kaina sutampa su jo eilutėmis",
        "Sutarčių sąrašas: kaina nuo pradinės, nedidelės vertės pakeitimų dalis iš ribos, artimiausi darbai ir priminimai (paskelbimas CVP IS, užtikrinimo perskaičiavimas)",
        "Tiekėjo pakeitimas: perėmimas dėl reorganizavimo, atskyrimo, restruktūrizavimo ar bankroto, pagal Sutarties sąlygą arba pirkimo vykdytojui prisiimant įsipareigojimus subtiekėjams - trišalis susitarimas su patikromis",
        "Vienašalis Sutarties nutraukimas: pretenzija ir pranešimas tiekėjui dėl esminio pažeidimo, papildomo termino ar įstatyme nurodyto pagrindo - nuostata ir įspėjimo terminas pagal Sutarties formą, nutraukimo data, pasekmės ir informavimas CVP IS",
        "Parengto susitarimo patikra prieš pasirašant: sumos su PVM, indeksų reikšmės ir jų mėnesiai pagal Lietuvos duomenų portalą, koeficientai ir perskaičiuota kaina pagal žiniaraščio eilutes, vartotojų kainų indekso pokytis k ir įkainiai, pagrindas, ankstesni pakeitimai ir priedai - su citata ir vieta faile",
        "Sutartys saugomos tik naršyklėje, kopija - failu"
      ],
      daugiauEn: [
        "One agreement can combine several changes; a draft agreement, the calculation and a justification for internal approval (Word)",
        "Additional works with a new version of the technical assignment, resumption of suspended performance, completion deadlines, payment stages in percent and a calculated performance security amount",
        "The other party's bill of quantities: each line is recalculated with the coefficient set by the contract form, the differences are shown, and the recalculated bill (Excel) is attached to the agreement - the price matches its lines",
        "A list of contracts: the price against the original, the share of the low-value modification limit used, upcoming tasks and reminders (publication in CVP IS, recalculation of the performance security)",
        "Change of the supplier: takeover following reorganisation, separation, restructuring or bankruptcy, under a contract clause, or the buyer assuming the supplier's obligations towards subcontractors - a tripartite agreement with checks",
        "Unilateral termination of the contract: a claim and a notice to the supplier for a material breach, an additional period or a statutory ground - the clause and the notice period from the contract form, the termination date, the consequences and the CVP IS notification",
        "A check of a prepared agreement before signing: amounts with VAT, index values and their months against the Lithuanian Data Portal, coefficients and the recalculated price by the rows of the bill of quantities, the consumer price index change k and unit rates, the legal basis, previous amendments and annexes - with a quotation and the place in the file",
        "Contracts are stored only in the browser, with a copy as a file"
      ],
      rezLt: "susitarimo dėl sutarties pakeitimo projektas, skaičiavimas ir pagrindimas (Word)",
      rezEn: "a draft amendment agreement, the calculation and the justification (Word)"
    },
    {
      id: "pp-viesos-sutartys", code: "PP-Viesos-Sutartys", stage: 1, cat: "analysis",
      badgeLt: "Rinkos žvalgymas", badgeEn: "Market research",
      maturity: "kuriamas",
      nameLt: "Viešų sutarčių paieška", nameEn: "Public contract search",
      href: "PP-viesos-sutartys/index.html",
      sumLt: "Visų Lietuvos viešųjų pirkimų sutarčių ir tiekėjų paieška: kas pirko, iš ko, už kiek ir kada.",
      sumEn: "Search of all Lithuanian public procurement contracts and suppliers: who bought, from whom, for how much and when.",
      galiLt: [
        "Paieška pagal sutarties objektą (bet kuria žodžio forma), tiekėją, pirkimo vykdytoją, BVPŽ kodą, datą ir vertę",
        "Suvestinė: bendra ir vidurinė vertė, didžiausi tiekėjai ir pirkimo vykdytojai, sutartys pagal metus",
        "Įmonės puslapis: kam ir ką tiekia ar iš ko perka, naujausios sutartys ir teisinis statusas"
      ],
      galiEn: [
        "Search by contract subject (any word form), supplier, buyer, CPV code, date and value",
        "Summary: total and median value, largest suppliers and buyers, contracts by year",
        "Company page: whom and what it supplies or from whom it buys, latest contracts and legal status"
      ],
      daugiauLt: [
        "Sąrašas CSV failu (iki 2 000 sutarčių) ir nuoroda su paieškos sąlygomis kolegai",
        "Tikėtinos vertės įvedimo klaidos pažymėtos ir į sumas neįskaičiuojamos",
        "Duomenys - iš oficialių Valstybės duomenų agentūros ir Viešųjų pirkimų tarnybos failų, be DI ir be tiekėjų vertinimų; sąsaja lietuvių kalba"
      ],
      daugiauEn: [
        "The list as a CSV file (up to 2,000 contracts) and a link with the search terms for a colleague",
        "Probable value entry errors are labelled and not included in the totals",
        "Data from the official files of the State Data Agency and the Public Procurement Office, no AI and no supplier ratings; interface in Lithuanian"
      ],
      rezLt: "sutarčių sąrašas ir suvestinė, įmonės viešų sutarčių apžvalga",
      rezEn: "a list and summary of contracts, an overview of a company's public contracts"
    }
  ];

  /* Kita pirkimo pusė. Laikoma ATSKIRAI nuo MODULES, nes tai ne ciklo etapas:
     MODULES varo ciklo žemėlapį, katalogo filtrus ir brandos skaičius, o šie
     įrankiai į tą ciklą neįeina. Teiginiai čia sutampa su tuo, ką sako patys
     įrankiai ir portalas - naujų pažadų nepridedama. */
  var SUPPLY = [
    {
      code: "PP-tiekejams", ikona: "tiekejams",
      nameLt: "G-Procure Tiekėjams", nameEn: "G-Procure for Suppliers",
      descLt: "Padeda greitai suprasti bet kurio CVP IS pirkimo dokumentus - nuo pirkimo apžvalgos iki klausimo pirkimo vykdytojui.",
      descEn: "Helps make sense of the documents of any CVP IS procurement - from an overview of the procurement to a question for the contracting body.",
      galiLt: [
        "Pirkimų paieška viešuose CVP IS duomenyse ir pirkimo apžvalga: terminai ir jų seka, į ką atkreipti dėmesį",
        "Atsakymai į klausimus su citatomis iš pirkimo dokumentų; atsakymus rengia DI - tai ne teisinė konsultacija",
        "Kontrolinis sąrašas, pasirengimo planas ir klausimo projektas pirkimo vykdytojui",
        "Parodo, kur skiriasi lietuviškas ir angliškas tekstas arba ta pati reikšmė, parašyta skaičiais ir žodžiais"
      ],
      galiEn: [
        "Procurement search in public CVP IS data and an overview of the procurement: dates, a timeline, what to pay attention to",
        "Answers to questions with citations from the procurement documents; the answers are prepared by AI and are not legal advice",
        "A checklist, a preparation plan and a draft question for the contracting body",
        "Shows where the Lithuanian and English texts, or figures and words, differ"
      ],
      noteLt: "Pirkimo vykdytojas ir taikomas įstatymas (PĮ arba VPĮ) atpažįstami iš skelbimo, pirkimo dokumentų ar CVP IS duomenų, o naudotojas juos patvirtina. Pagrindiniai pirkimo duomenys gaunami iš viešų VPT CVP IS duomenų per G-Procure serverį; vieši dokumentai parsisiunčiami pagal pirkimo numerį (kai CVP IS prašo prisijungti - įkeliate patys) ir skaitomi jūsų naršyklėje. Užduodant klausimą jo tekstas ir susiję dokumentų fragmentai per G-Procure serverį siunčiami į DI paslaugą Claude (Anthropic).",
      noteEn: "The contracting body and the legal regime (PĮ or VPĮ) are recognised from the notice, the procurement documents or CVP IS data and confirmed by the user. The main procurement data comes from public VPT CVP IS data via the G-Procure server; public documents are downloaded by procurement number (when CVP IS requires signing in, you upload them yourself) and are read in your browser. When you ask a question, its text and the related document fragments are sent to the Claude API via the G-Procure server.",
      href: "PP-tiekejams/index.html"
    },
    {
      code: "PP-carbon", ikona: "epd",
      nameLt: "Tiekėjo EPD įrankis", nameEn: "Supplier EPD tool",
      descLt: "Anglies pėdsako įrankio dalis tiekėjams: iš produkto aplinkosauginės deklaracijos (EPD) gaunama reikšmė, kurią galima nurodyti pasiūlyme.",
      descEn: "The carbon footprint module's companion for suppliers: from a product's environmental declaration (EPD) to a value for the offer.",
      galiLt: [
        "Įkeliate produkto EPD (PDF) - DI pasiūlo A1-A3 visuotinio atšilimo potencialo (GWP) reikšmę su citata iš dokumento",
        "Reikšmė patvirtinama tik tada, kai ji yra dokumento tekste; kitaip ją įrašote patys",
        "Vienetai perskaičiuojami pagal deklaruotą kiekį"
      ],
      galiEn: [
        "You upload a product EPD (PDF) - AI proposes the A1-A3 GWP value with a citation from the document",
        "The value is confirmed only when it is in the document text; otherwise you enter it yourself",
        "Units are converted according to the declared quantity"
      ],
      noteLt: "Galutinę reikšmę patikrina ir patvirtina naudotojas.",
      noteEn: "The final value is checked and confirmed by a human.",
      href: "PP-carbon/epd.html"
    }
  ];

  root.GP_IRANKIAI = { STAGES: STAGES, IKONOS: IKONOS, MODULES: MODULES, SUPPLY: SUPPLY };
})(typeof window !== "undefined" ? window : this);
