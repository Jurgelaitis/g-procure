/* ============================================================================
 * G-Procure  shared/teise-stebesena.js   (v1.7)
 * ----------------------------------------------------------------------------
 * Pirkimų teisės stebėsenos BRANDUOLYS (window.GP_STEBESENA) - vienas visiems:
 * PP-teise modulis (sąrašas, vaizdai, paieška, peržiūrų žurnalas), administravimo
 * aplinka, portalo blokas, PP-qual kontekstinis blokas ir PP-salygos pokyčiai šiam pirkimui.
 *
 * KAS ČIA GYVENA (ir todėl NEdubliuojama moduliuose):
 *   - įrašo schema, būsenos, rūšys, šaltinių tipai, temos, moduliai;
 *   - registro tikrinimas (trūkstami laukai, dublikatai, nesaugūs adresai,
 *     prieštaraujantys paaiškinimai apie tą patį aktą);
 *   - skirstymas į vaizdus „Kas pasikeitė“ / „Kas įsigalios“ / „Ką peržiūrėti“;
 *   - svarbiausia data su jos reikšme (įsigalioja / galioja nuo / nutartis / projektas);
 *   - aktualumo vertinimas pagal pirkimo kontekstą - nežinomas visada PAŽYMIMAS;
 *   - patikimumo suvestinė iš DUOMENŲ (registras atnaujintas, šaltiniai tikrinti,
 *     paaiškinimai patvirtinti) - nieko nekoduojama statiškai;
 *   - paieška be diakritikų (JS \w ą-ž nemato - žr. atmintį „lietuviški kamienai“);
 *   - peržiūrų žurnalas su PADUODAMA saugykla (testai naudoja netikrą, tikrų
 *     naudotojo duomenų neliečia - kaip shared/backup.js);
 *   - įkėlimas: NEPAVYKUSI patikra grąžina klaidą, o ne „pokyčių nėra“;
 *   - portalo blokas: iki trijų įrašų pagal REDAKCINĮ prioritetą (`portalas.prioritetas`,
 *     nustatomas administravimo aplinkoje) - automatinio „aktualumo“ neišgalvojama;
 *     nuo 2026-11-13 (v1.7) - dviem lygmenimis: perjungiklis „Nacionalinė teisė / ES teisė“, kiekvieno lygmens
 *     registras įkeliamas atskirai (neįkeltas lygmuo - klaida, ne „pokyčių nėra“; kitas veikia);
 *   - pokyčiai konkrečiam pirkimui modulyje (nuo 2026-10-04, PP-salygos „Prieš generuojant“):
 *     pirkimuiIrasai() / pirkimuiHTML() pagal pirkimo kontekstą, neaktualūs - suskleisti su priežastimi;
 *     ikelkKarta() - registras įkeliamas vieną kartą puslapiui.
 *
 * DUOMENYS. Registras - PP-teise/duomenys/registras.json (bendras, repozitorijoje,
 * pildomas rankiniu / administratoriaus importu - automatinės jungties su e-tar
 * naršyklė neturi, nes e-tar neduoda CORS antraščių; žr. docs/teise/saltiniai.md).
 * Importuotas turinys laikomas NEPATIKIMU: visur rodomas per textContent / esc(),
 * nuorodos leidžiamos tik http(s), HTML iš duomenų niekur neįterpiamas.
 *
 * KALBA. Registro turinys lietuviškas; sąsajos etiketės - LT ir EN.
 * ==========================================================================*/
(function (global) {
  "use strict";

  var DIENA = 86400000;

  /* ---------- Žodynai ---------- */

  var BUSENOS = {
    aptikta:     { lt: "Automatiškai aptikta",     en: "Automatically detected", zenklas: "◌", kodas: "aptikta" },
    laukia:      { lt: "Laukia peržiūros",         en: "Awaiting review",        zenklas: "◔", kodas: "laukia" },
    patvirtinta: { lt: "Specialisto patvirtinta",  en: "Confirmed by specialist", zenklas: "✓", kodas: "patvirtinta" },
    archyvuota:  { lt: "Archyvuota",               en: "Archived",               zenklas: "▣", kodas: "archyvuota" }
  };

  var RUSYS = {
    priimtas:               { lt: "Priimtas pakeitimas",       en: "Adopted amendment" },
    projektas:              { lt: "Projektas (nepriimta)",     en: "Draft (not adopted)" },
    metodine:               { lt: "Metodinė medžiaga",         en: "Methodical material" },
    teismu_praktika:        { lt: "Teismų praktika",           en: "Case law" },
    organizacijos_praktika: { lt: "Organizacijos praktika",    en: "Organisation practice" }
  };

  var SALTINIO_TIPAI = {
    teises_norma:           { lt: "Teisės norma",               en: "Legal norm" },
    vpt_rekomendacija:      { lt: "VPT rekomendacija",          en: "PPO recommendation" },
    teismo_isaiskinimas:    { lt: "Teismo išaiškinimas",        en: "Court interpretation" },
    organizacijos_praktika: { lt: "Organizacijos praktika",     en: "Organisation practice" },
    teises_akto_projektas:  { lt: "Teisės akto projektas",      en: "Draft legal act" },
    /* ES lygmuo (2026-11-13): Europos Komisijos gairės ir komunikatai - teisiškai neprivalomi. */
    es_gaires:              { lt: "Europos Komisijos gairės",   en: "European Commission guidance" }
  };

  var REZIMAI = {
    PI:  { lt: "PĮ (perkantieji subjektai)",        en: "Utilities law (contracting entities)" },
    VPI: { lt: "VPĮ (perkančiosios organizacijos)", en: "Public procurement law (contracting authorities)" }
  };

  var TEMOS = {
    "vidaus-sandoriai":       { lt: "Vidaus sandoriai",              en: "In-house transactions" },
    "kvalifikacija":          { lt: "Kvalifikacija",                 en: "Qualification" },
    "ebvpd":                  { lt: "EBVPD",                         en: "ESPD" },
    "patirtis":               { lt: "Patirties reikalavimai",        en: "Experience requirements" },
    "zalieji-pirkimai":       { lt: "Žalieji pirkimai",              en: "Green procurement" },
    "technine-specifikacija": { lt: "Techninė specifikacija",        en: "Technical specification" },
    "kastu-naudos-analize":   { lt: "Kaštų ir naudos analizė",       en: "Cost-benefit analysis" },
    "pirkimu-planavimas":     { lt: "Pirkimų planavimas",            en: "Procurement planning" },
    "cvp-is-viesinimas":      { lt: "Viešinimas CVP IS",             en: "Publication in CVP IS" },
    "vpt-prieziura":          { lt: "VPT priežiūra",                 en: "PPO supervision" },
    "specialistu-atestavimas":{ lt: "Pirkimų specialistų atestavimas", en: "Procurement specialist certification" },
    "isimtys":                { lt: "Įstatymo išimtys",              en: "Exemptions" },
    "bendradarbiavimo-sutartys": { lt: "Bendradarbiavimo sutartys",  en: "Cooperation agreements" },
    "pirkimu-ataskaitos":     { lt: "Pirkimų ataskaitos",            en: "Procurement reports" },
    "komunikacija":           { lt: "Komunikacijos pirkimai",        en: "Communication purchases" },
    "verciu-ribos":           { lt: "Vertės ribos",                  en: "Value thresholds" },
    "salygu-aiskumas":        { lt: "Sąlygų aiškumas",               en: "Clarity of conditions" },
    "es-fondai":              { lt: "ES fondų projektai",            en: "EU-funded projects" },
    "proporcingumas":         { lt: "Proporcingumas",                en: "Proportionality" },
    /* ES lygmens temos (2026-11-13) */
    "pirkimu-reforma":        { lt: "Pirkimų taisyklių reforma",     en: "Procurement rules reform" },
    "trecios-salys":          { lt: "Trečiųjų valstybių tiekėjai ir kilmė", en: "Third-country suppliers and origin" },
    "atsparumas":             { lt: "Tiekimo atsparumas",            en: "Supply resilience" },
    "sutarties-keitimas":     { lt: "Sutarties keitimas",            en: "Contract modification" },
    "sankcijos":              { lt: "Sankcijos",                     en: "Sanctions" },
    "nacionalinis-saugumas":  { lt: "Nacionalinis saugumas",         en: "National security" },
    "teisiu-gynimas":         { lt: "Ginčai ir teisių gynimas",      en: "Remedies" },
    "vertinimo-kriterijai":   { lt: "Vertinimo kriterijai",          en: "Award criteria" },
    "kibernetinis-saugumas":  { lt: "Kibernetinis saugumas",         en: "Cybersecurity" },
    "pajegumai":              { lt: "Rėmimasis kitų pajėgumais",     en: "Reliance on other entities" }
  };

  /* Moduliai, į kuriuos įrašai gali rodyti. Adresai - nuo svetainės šaknies.
     Keičiant modulio failo vardą - taisyk ČIA (testai tikrina, kad failai egzistuoja). */
  var MODULIAI = {
    "PP-plan":         { pav: "Pirkimų planas ir vertės ribos", trumpai: "Pirkimų planas",              kelias: "PP-plan/EPSO-G_pirkimu_planavimas_MVP.html" },
    "PP-market-KPI":   { pav: "Rinkos rodikliai ir kainų indeksavimas", trumpai: "Rinkos rodikliai",                kelias: "PP-market-KPI/EPSO-G_Rinkos_KPI_skydelis.html" },
    "PP-ts":           { pav: "Techninė specifikacija ir rinkos konsultacija", trumpai: "Techninė specifikacija",                   kelias: "PP-ts/TS_Asistentas.html" },
    "PP-qual":         { pav: "Kvalifikacijos reikalavimai", trumpai: "Kvalifikacija",    kelias: "PP-qual/PP-QUAL.html" },
    "PP-salygos":      { pav: "Pirkimo sąlygos ir sutarties projektas", trumpai: "Pirkimo sąlygos",     kelias: "PP-salygos/PP-SALYGOS.html" },
    "PP-cost-benefit": { pav: "Pasiūlymų vertinimas, kaštų ir naudos analizė", trumpai: "Kaštai ir nauda",         kelias: "PP-cost-benefit/index.html" },
    "PP-graphs":       { pav: "Pirkimo grafikas ir terminai", trumpai: "Grafikai",                kelias: "PP-graphs/Litgrid_Pirkimu_grafiku_generatorius.html" },
    "PP-protocol":     { pav: "Pirkimo komisijos protokolai ir pranešimai", trumpai: "Komisijos sprendimai",            kelias: "PP-protocol/LITGRID_Generatorius_v3.html" },
    "PP-negotiation":  { pav: "Pasiūlymų analizė ir derybos", trumpai: "Derybos",             kelias: "PP-negotiation/EPSO-G_Derybu_Pasirengimo_Irankis.html" },
    "PP-report":       { pav: "Mažos vertės pirkimo apklausa ir pažyma", trumpai: "Pažymos",            kelias: "PP-report/PP-report.html" },
    "PP-sutartys":     { pav: "Sutarties pakeitimai", trumpai: "Sutarties pakeitimai",          kelias: "PP-sutartys/index.html" },
    "PP-esg":          { pav: "ESG ir atitiktis", trumpai: "ESG",                kelias: "PP-esg/index.html" },
    "PP-carbon":       { pav: "Anglies pėdsakas ir ESRS duomenys", trumpai: "Anglies pėdsakas",                kelias: "PP-carbon/index.html" },
    "PP-tiekejams":    { pav: "Tiekėjams", trumpai: "Tiekėjams",                       kelias: "PP-tiekejams/index.html" }
  };

  var PROCEDUROS = {
    "atviras":              { lt: "Atviras konkursas",            en: "Open procedure" },
    "ribotas":              { lt: "Ribotas konkursas",            en: "Restricted procedure" },
    "derybos-skelbiamos":   { lt: "Skelbiamos derybos",           en: "Negotiated with notice" },
    "derybos-neskelbiamos": { lt: "Neskelbiamos derybos",         en: "Negotiated without notice" },
    "mv":                   { lt: "Mažos vertės pirkimas",        en: "Low-value procurement" },
    "dps":                  { lt: "Dinaminė pirkimo sistema",     en: "Dynamic purchasing system" },
    "preliminarioji":       { lt: "Preliminarioji sutartis",      en: "Framework agreement" },
    "vidaus-sandoris":      { lt: "Vidaus sandoris",              en: "In-house transaction" }
  };
  var OBJEKTAI = {
    "prekes":     { lt: "Prekės",                    en: "Supplies" },
    "paslaugos":  { lt: "Paslaugos",                 en: "Services" },
    "darbai":     { lt: "Darbai",                    en: "Works" },
    "it":         { lt: "IT / informacinės sistemos", en: "IT / information systems" },
    "transportas":{ lt: "Transporto priemonės",      en: "Vehicles" },
    "statyba":    { lt: "Statyba ir remontas",       en: "Construction and repair" },
    "maistas":    { lt: "Maisto produktai",          en: "Food" },
    "media":      { lt: "Transliavimo laikas, programos", en: "Broadcasting time, programmes" }
  };
  var ETAPAI = {
    "planavimas": { lt: "Planavimas",              en: "Planning" },
    "rengimas":   { lt: "Dokumentų rengimas",      en: "Preparing documents" },
    "vertinimas": { lt: "Pasiūlymų vertinimas",    en: "Evaluating bids" },
    "sutartis":   { lt: "Sutarties sudarymas",     en: "Contract award" },
    "vykdymas":   { lt: "Sutarties vykdymas",      en: "Contract performance" }
  };

  var PRIVALOMI = ["id", "pavadinimas", "santrauka", "rusis", "saltinioTipas", "rezimas", "datos", "saltinis", "busena"];

  /* ---------- Pagalbinės ---------- */

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* Leidžiamas tik http(s) adresas - viskas kita (javascript:, data:, tuščia) atmetama. */
  function saugusAdresas(u) {
    if (typeof u !== "string") return null;
    var t = u.trim();
    return /^https?:\/\/[^\s"'<>]+$/i.test(t) ? t : null;
  }

  var LT_MAP = { "ą": "a", "č": "c", "ę": "e", "ė": "e", "į": "i", "š": "s", "ų": "u", "ū": "u", "ž": "z" };
  function normalizuokTeksta(s) {
    return String(s == null ? "" : s).toLowerCase().replace(/[ąčęėįšųūž]/g, function (c) { return LT_MAP[c]; });
  }

  /* Date.parse priima ir neegzistuojančias datas (2026-02-30 -> kovo 2, 2026-04-31 -> gegužės 1), todėl tikrinama atgaline
     konversija, kaip pirkimo-kortele.js (2026-09-28; iki tol tokia registro data klaida nelaikyta). */
  function yraData(s) {
    if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    var t = Date.parse(s + "T00:00:00Z"), d = new Date(t);
    return !isNaN(t) && d.getUTCFullYear() === +s.slice(0, 4) && d.getUTCMonth() + 1 === +s.slice(5, 7) && d.getUTCDate() === +s.slice(8, 10);
  }
  function dienaISO(d) {
    var x = d instanceof Date ? d : new Date(d || Date.now());
    var m = x.getMonth() + 1, dd = x.getDate();
    return x.getFullYear() + "-" + (m < 10 ? "0" : "") + m + "-" + (dd < 10 ? "0" : "") + dd;
  }
  function dienuSkirtumas(nuo, iki) {
    if (!yraData(nuo) || !yraData(iki)) return null;
    return Math.round((Date.parse(iki + "T00:00:00Z") - Date.parse(nuo + "T00:00:00Z")) / DIENA);
  }
  var MEN_LT = ["sausio", "vasario", "kovo", "balandžio", "gegužės", "birželio", "liepos", "rugpjūčio", "rugsėjo", "spalio", "lapkričio", "gruodžio"];
  var MEN_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  function datosTekstas(iso, lang) {
    if (!yraData(iso)) return lang === "en" ? "not specified" : "nenurodyta";
    var y = iso.slice(0, 4), m = parseInt(iso.slice(5, 7), 10) - 1, d = parseInt(iso.slice(8, 10), 10);
    return lang === "en" ? d + " " + MEN_EN[m] + " " + y : y + " m. " + MEN_LT[m] + " " + d + " d.";
  }

  function sarasas(x) { return Array.isArray(x) ? x.filter(function (v) { return typeof v === "string"; }) : []; }

  /* ---------- Įrašo normalizavimas ir tikrinimas ---------- */

  /* Grąžina kopiją su vienoda struktūra ir `klaidos` sąrašu. NIEKO neišgalvoja:
     trūkstama data lieka null, nežinoma būsena tampa „laukia“ su klaidos įrašu. */
  function normalizuok(ir) {
    var k = [];
    var o = (ir && typeof ir === "object") ? ir : {};
    var r = {
      id: typeof o.id === "string" && o.id.trim() ? o.id.trim() : null,
      pavadinimas: typeof o.pavadinimas === "string" ? o.pavadinimas.trim() : "",
      /* Trumpas pavadinimas sąrašui ir kortelėms (2026-11-07); be jo rodomas pilnas. */
      trumpai: typeof o.trumpai === "string" ? o.trumpai.trim() : "",
      santrauka: typeof o.santrauka === "string" ? o.santrauka.trim() : "",
      kasPasikeite: typeof o.kasPasikeite === "string" ? o.kasPasikeite : "",
      kamAktualu: typeof o.kamAktualu === "string" ? o.kamAktualu : "",
      veiksmas: typeof o.veiksmas === "string" ? o.veiksmas : "",
      /* Pirkimų specialistui veiksmų nereikia (2026-11-04): įrašas nepatenka į „Ką peržiūrėti?“. Darbas registro prižiūrėtojui
         (pvz., pridėti šaltinį) - atskirame lauke, rodomas tik administravimo aplinkoje. */
      veiksmuNereikia: !!o.veiksmuNereikia,
      prizuretojui: typeof o.prizuretojui === "string" ? o.prizuretojui.trim() : "",
      rusis: RUSYS[o.rusis] ? o.rusis : null,
      saltinioTipas: SALTINIO_TIPAI[o.saltinioTipas] ? o.saltinioTipas : null,
      rezimas: sarasas(o.rezimas).filter(function (v) { return REZIMAI[v]; }),
      temos: sarasas(o.temos),
      datos: {},
      pereinamosios: typeof o.pereinamosios === "string" && o.pereinamosios.trim() ? o.pereinamosios : null,
      saltinis: { pavadinimas: "", url: null, vieta: "" },
      identifikatoriai: (o.identifikatoriai && typeof o.identifikatoriai === "object") ? o.identifikatoriai : {},
      keiciamasAktas: (o.keiciamasAktas && typeof o.keiciamasAktas === "object") ? o.keiciamasAktas : null,
      moduliai: [],
      aktualumas: null,
      portalas: null,
      busena: BUSENOS[o.busena] ? o.busena : null,
      busenosIstorija: Array.isArray(o.busenosIstorija) ? o.busenosIstorija.filter(function (x) { return x && typeof x === "object"; }) : [],
      reikiaSpecialisto: !!o.reikiaSpecialisto,
      specialistoPriezastis: typeof o.specialistoPriezastis === "string" ? o.specialistoPriezastis : "",
      projektoEiga: (o.projektoEiga && typeof o.projektoEiga === "object") ? o.projektoEiga : null,
      susije: sarasas(o.susije),
      patikrinta: yraData(o.patikrinta) ? o.patikrinta : null,
      pakeistas: (o.pakeistas && typeof o.pakeistas === "object") ? o.pakeistas : null,
      demo: !!o.demo,
      aiJuodrastis: !!o.aiJuodrastis,
      /* Lygmuo - „lt“ (nacionalinė teisė) arba „es“ (ES teisė); nustato tikrink() pagal registro meta.lygmuo (2026-11-13). */
      lygmuo: o.lygmuo === "es" ? "es" : "lt",
      /* Teismo dokumentas, kuris nėra sprendimas: „isvada“ - generalinio advokato išvada (Teismas dar nesprendė). */
      teismoDokumentas: o.teismoDokumentas === "isvada" ? "isvada" : null,
      klaidos: k
    };
    var D = (o.datos && typeof o.datos === "object") ? o.datos : {};
    /* taikomaNuo (2026-11-13) - taikymo pradžia, kai ji skiriasi nuo įsigaliojimo (ES aktuose - dažnai): pagal ją įrašas
       priskiriamas „pasikeitė“ ar „įsigalios“. */
    ["priimta", "paskelbta", "isigalioja", "taikomaNuo", "aptikta"].forEach(function (l) {
      if (D[l] == null || D[l] === "") r.datos[l] = null;
      else if (yraData(D[l])) r.datos[l] = D[l];
      else { r.datos[l] = null; k.push("data „" + l + "“ netinkamo formato (reikia YYYY-MM-DD)"); }
    });
    r.datos.taikoma = typeof D.taikoma === "string" && D.taikoma.trim() ? D.taikoma : null;

    var S = (o.saltinis && typeof o.saltinis === "object") ? o.saltinis : {};
    r.saltinis.pavadinimas = typeof S.pavadinimas === "string" ? S.pavadinimas : "";
    r.saltinis.vieta = typeof S.vieta === "string" ? S.vieta : "";
    if (S.url != null && S.url !== "") {
      r.saltinis.url = saugusAdresas(S.url);
      if (!r.saltinis.url) k.push("šaltinio adresas atmestas (leidžiamas tik http/https)");
    }
    if (r.keiciamasAktas && r.keiciamasAktas.url != null) {
      r.keiciamasAktas = Object.assign({}, r.keiciamasAktas, { url: saugusAdresas(r.keiciamasAktas.url) });
    }

    (Array.isArray(o.moduliai) ? o.moduliai : []).forEach(function (m) {
      if (typeof m === "string") m = { modulis: m };
      if (!m || typeof m !== "object") return;
      if (!MODULIAI[m.modulis]) { k.push("nežinomas modulis „" + esc(m.modulis) + "“"); return; }
      r.moduliai.push({ modulis: m.modulis, kas: typeof m.kas === "string" ? m.kas : "",
                        sablonas: typeof m.sablonas === "string" ? m.sablonas : null,
                        inkaras: typeof m.inkaras === "string" ? m.inkaras : null });
    });

    var A = (o.aktualumas && typeof o.aktualumas === "object") ? o.aktualumas : null;
    if (A) {
      r.aktualumas = {
        proceduros: Array.isArray(A.proceduros) ? sarasas(A.proceduros) : null,
        objektai: Array.isArray(A.objektai) ? sarasas(A.objektai) : null,
        etapai: Array.isArray(A.etapai) ? sarasas(A.etapai) : null,
        nezinomas: !!A.nezinomas
      };
    }

    /* Pažodinė ištrauka iš šaltinio su tiksliu punktu - tik kai administratorius ją įrašė. */
    var IS = (o.istrauka && typeof o.istrauka === "object") ? o.istrauka : null;
    r.istrauka = IS && typeof IS.tekstas === "string" && IS.tekstas.trim() ? { tekstas: IS.tekstas.trim(), vieta: typeof IS.vieta === "string" ? IS.vieta.trim() : "" } : null;
    /* „Buvo / tapo / praktinė reikšmė“ - TIK su tikromis palyginamomis redakcijomis. Nepilnas
       palyginimas pažymimas klaida ir nerodomas, kad nuoroda į dokumentą nebūtų vadinama palyginimu. */
    var PL = (o.palyginimas && typeof o.palyginimas === "object") ? o.palyginimas : null;
    r.palyginimas = null;
    if (PL) {
      var buvo = typeof PL.buvo === "string" ? PL.buvo.trim() : "", tapo = typeof PL.tapo === "string" ? PL.tapo.trim() : "";
      if (buvo && tapo) {
        r.palyginimas = { buvo: buvo, tapo: tapo, reiksme: typeof PL.reiksme === "string" ? PL.reiksme.trim() : "",
                          buvoData: yraData(PL.buvoData) ? PL.buvoData : null, tapoData: yraData(PL.tapoData) ? PL.tapoData : null,
                          saltinis: saugusAdresas(PL.saltinis) };
        if (!r.palyginimas.saltinis) k.push("palyginimas be šaltinio nuorodos");
      } else k.push("palyginimas nepilnas (reikia ir „buvo“, ir „tapo“) - nerodomas");
    }
    /* Redakcinis prioritetas portalui - žmogaus sprendimas, ne skaičiavimas. Be `prioritetas`
       įrašas portalo bloke nerodomas; trumpas pavadinimas ir „kodėl aktualu“ neprivalomi. */
    var P = (o.portalas && typeof o.portalas === "object") ? o.portalas : null;
    if (P) {
      var pr = P.prioritetas;
      var ok = typeof pr === "number" && isFinite(pr) && pr >= 1 && Math.floor(pr) === pr;
      if (pr != null && !ok) k.push("portalo prioritetas turi būti sveikasis skaičius nuo 1");
      r.portalas = {
        prioritetas: ok ? pr : null,
        pavadinimas: typeof P.pavadinimas === "string" ? P.pavadinimas.trim() : "",
        kodel: typeof P.kodel === "string" ? P.kodel.trim() : "",
        parinko: typeof P.parinko === "string" ? P.parinko.trim() : ""
      };
    }

    PRIVALOMI.forEach(function (l) {
      /* Savaitinės patikros naujas įrašas (busena „aptikta“, 2026-11-07): skelbiami tik faktai iš šaltinio - santrauka rengiama po peržiūros. */
      if (l === "santrauka" && r.busena === "aptikta") return;
      var v = r[l];
      var tuscia = v == null || v === "" || (Array.isArray(v) && !v.length);
      if (l === "datos") tuscia = false;
      if (l === "saltinis") tuscia = !r.saltinis.pavadinimas && !r.saltinis.url;
      if (tuscia) k.push("trūksta lauko „" + l + "“");
    });
    /* Nežinoma reikšmė NEtyli: pažymima klaida, o įrašas gauna atsargiausią numatytąją. */
    if (o.busena != null && !BUSENOS[o.busena]) k.push("nežinoma būsena „" + esc(o.busena) + "“ - laikoma „laukia“");
    if (o.rusis != null && !RUSYS[o.rusis]) k.push("nežinoma rūšis „" + esc(o.rusis) + "“");
    if (o.saltinioTipas != null && !SALTINIO_TIPAI[o.saltinioTipas]) k.push("nežinomas šaltinio tipas „" + esc(o.saltinioTipas) + "“");
    if (!r.busena) { r.busena = "laukia"; }
    if (!r.rusis) r.rusis = "priimtas";
    if (!r.saltinioTipas) r.saltinioTipas = "teises_norma";
    /* Europos Komisijos gairės (es_gaires) neįsigalioja - jos paskelbiamos. */
    if (r.rusis !== "teismu_praktika" && r.rusis !== "projektas" && r.rusis !== "organizacijos_praktika" && r.saltinioTipas !== "es_gaires" && !r.datos.isigalioja && !r.datos.taikomaNuo) {
      k.push("nenurodyta įsigaliojimo data");
    }
    if (!r.datos.priimta && !r.datos.paskelbta && !r.datos.isigalioja && !r.datos.taikomaNuo) k.push("nėra nė vienos datos");
    if (!r.saltinis.url) k.push("nėra šaltinio nuorodos");
    return r;
  }

  /* Dublikatų raktai: tie patys identifikatoriai reiškia tą patį dokumentą. */
  function dublikatoRaktai(r) {
    var I = r.identifikatoriai || {}, ks = [];
    if (I.eTarId) ks.push("etar:" + I.eTarId + ":" + (I.versija || ""));
    if (I.dokumentoId != null) ks.push("dok:" + I.dokumentoId);
    if (I.nr && I.data) ks.push("nr:" + normalizuokTeksta(I.nr) + ":" + I.data);
    if (I.bylosNr) ks.push("byla:" + normalizuokTeksta(I.bylosNr));
    if (I.celex) ks.push("celex:" + String(I.celex).toUpperCase());
    if (r.saltinis && r.saltinis.url) ks.push("url:" + r.saltinis.url.toLowerCase());
    return ks;
  }

  /* Keičiamo akto raktas: e-tar identifikatorius, o ES aktui - CELEX numeris (2026-11-13). */
  function aktoRaktas(r) {
    var k = r && r.keiciamasAktas;
    return k ? (k.eTarId ? "etar:" + k.eTarId : k.celex ? "celex:" + k.celex : null) : null;
  }

  /* Tikrina visą registrą: normalizuoja, randa dublikatus (antras ir tolesni
     pažymimi `dublikatas` su pirmojo id - jie NEIŠMETAMI tyliai, o parodomi). */
  function tikrink(registras) {
    var reg = (registras && typeof registras === "object") ? registras : {};
    var sar = Array.isArray(reg.irasai) ? reg.irasai : (Array.isArray(reg) ? reg : []);
    var irasai = [], klaidos = [], dublikatai = [], matyti = {}, idai = {};
    sar.forEach(function (x, i) {
      var r = normalizuok(x);
      if (!r.id) { r.id = "be-id-" + (i + 1); r.klaidos.push("trūksta id"); }
      if (idai[r.id]) { r.klaidos.push("pasikartojantis id"); dublikatai.push({ id: r.id, kaip: idai[r.id], priezastis: "id" }); r.dublikatas = idai[r.id]; }
      idai[r.id] = r.id;
      var rakt = dublikatoRaktai(r), pirmas = null;
      rakt.forEach(function (kk) { if (!pirmas && matyti[kk] && matyti[kk] !== r.id) pirmas = matyti[kk]; });
      if (pirmas) { r.dublikatas = pirmas; dublikatai.push({ id: r.id, kaip: pirmas, priezastis: "identifikatoriai" }); }
      rakt.forEach(function (kk) { if (!matyti[kk]) matyti[kk] = r.id; });
      r.klaidos.forEach(function (kl) { klaidos.push({ id: r.id, klaida: kl }); });
      irasai.push(r);
    });
    /* Prieštaraujantys paaiškinimai: du galiojantys įrašai apie TĄ PATĮ keičiamą aktą,
       su bendra tema, bet skirtingu rekomenduojamu veiksmu. Abu pažymimi, kad
       administratorius juos suderintų - sistema pati „teisingo“ nerenka. */
    var konfliktai = [];
    var aktyvus = irasai.filter(function (r) { return r.busena !== "archyvuota" && !r.pakeistas && !r.dublikatas && aktoRaktas(r); });
    for (var a = 0; a < aktyvus.length; a++) {
      for (var b = a + 1; b < aktyvus.length; b++) {
        var x = aktyvus[a], y = aktyvus[b];
        if (aktoRaktas(x) !== aktoRaktas(y)) continue;
        // Skirtingi to paties akto pakeitimai, kurie susieti vienas su kitu (pvz., VPT 1S-97 ir 1S-204), - ne prieštaravimas
        if ((x.susije || []).indexOf(y.id) !== -1 || (y.susije || []).indexOf(x.id) !== -1) continue;
        var bendra = x.temos.some(function (t) { return y.temos.indexOf(t) !== -1; });
        if (!bendra) continue;
        var vx = (x.veiksmas || "").trim(), vy = (y.veiksmas || "").trim();
        if (!vx || !vy || vx === vy) continue;
        if (!x.konfliktas) x.konfliktas = y.id;
        if (!y.konfliktas) y.konfliktas = x.id;
        konfliktai.push({ id: x.id, su: y.id });
      }
    }
    var meta = (reg.meta && typeof reg.meta === "object") ? reg.meta : {};
    /* Registro lygmuo galioja visiems jo įrašams: ES registras - meta.lygmuo „es“ (2026-11-13). */
    if (meta.lygmuo === "es") irasai.forEach(function (r) { r.lygmuo = "es"; });
    return { irasai: irasai, klaidos: klaidos, dublikatai: dublikatai, konfliktai: konfliktai, meta: meta };
  }

  /* ---------- Skiltys (vaizdai) ---------- */

  /* „pasikeite“ - jau galioja (arba teismo išaiškinimas / praktika su data);
     „isigalios“ - priimta, įsigalios vėliau; „projektas“ - dar nepriimta;
     „archyvas“ - archyvuota / pakeista; „nezinoma“ - neaišku (trūksta datos). */
  /* Data, nuo kurios pokytis veikia: taikymo pradžia, jei ji nurodyta atskirai, kitaip - įsigaliojimas. */
  function veikimoData(r) { return (r && r.datos && (r.datos.taikomaNuo || r.datos.isigalioja)) || null; }
  function skiltis(r, dabar) {
    var d = yraData(dabar) ? dabar : dienaISO(dabar);
    if (r.busena === "archyvuota" || r.pakeistas) return "archyvas";
    if (r.rusis === "projektas") return "projektas";
    var v = veikimoData(r);
    if (v) return v > d ? "isigalios" : "pasikeite";
    if (r.rusis === "teismu_praktika" || r.rusis === "organizacijos_praktika" || r.saltinioTipas === "es_gaires") {
      var data = r.datos.priimta || r.datos.paskelbta;
      if (!data) return "nezinoma";
      return data > d ? "isigalios" : "pasikeite";
    }
    return "nezinoma";
  }

  /* Įrašas priklauso „Ką reikia peržiūrėti?“, kai turi veiksmą arba susietų modulių
     ir nėra archyvuotas. Naudotojo užbaigtos peržiūros atskiriamos žurnale. */
  function reikiaPerziureti(r) {
    if (r.busena === "archyvuota" || r.pakeistas || r.veiksmuNereikia) return false;
    return !!(r.veiksmas && r.veiksmas.trim()) || r.moduliai.length > 0;
  }

  /* Rikiavimas: įsigaliosiantys - artimiausi pirmi; pasikeitę - naujausi pirmi. */
  function svarbiData(r) { return veikimoData(r) || r.datos.priimta || r.datos.paskelbta || ""; }
  /* Sutapus datai tvarka nepriklauso nuo eilės registre (2026-11-04): vėliau paskelbtas pirmas, tada pagal pavadinimą - atvertas pirmas įrašas
     visada tas pats. „perziurai“ („Ką peržiūrėti?“, reikia `dabar`): artimiausi įsigaliojimai, tada jau galiojantys (naujausi pirmi),
     tada įrašai be datos, darbai prižiūrėtojui ir pabaigoje projektai. */
  function pagalPavadinima(a, b) { return String(a.pavadinimas || "").localeCompare(String(b.pavadinimas || ""), "lt") || (String(a.id) < String(b.id) ? -1 : 1); }
  function perziurosGrupe(r, dabar) {
    if (r.rusis === "projektas") return 4;
    if (r.prizuretojui && !(r.veiksmas || "").trim()) return 3;
    var sk = skiltis(r, dabar);
    return sk === "isigalios" ? 0 : sk === "pasikeite" ? 1 : 2;
  }
  function rikiuok(sar, kaip, dabar) {
    var s = sar.slice();
    var pagalData = function (a, b, artimiausi) {
      var x = svarbiData(a), y = svarbiData(b);
      if (!x && !y) return 0; if (!x) return 1; if (!y) return -1;
      return artimiausi ? (x < y ? -1 : x > y ? 1 : 0) : (x > y ? -1 : x < y ? 1 : 0);
    };
    s.sort(function (a, b) {
      var c;
      if (kaip === "perziurai") {
        var ga = perziurosGrupe(a, dabar), gb = perziurosGrupe(b, dabar);
        if (ga !== gb) return ga - gb;
        c = pagalData(a, b, ga === 0);
      } else c = pagalData(a, b, kaip === "artimiausi");
      if (c) return c;
      var pa = a.datos.paskelbta || a.datos.priimta || "", pb = b.datos.paskelbta || b.datos.priimta || "";
      return pa > pb ? -1 : pa < pb ? 1 : pagalPavadinima(a, b);
    });
    return s;
  }

  /* Pereinamųjų nuostatų žyma - tik kai jos tikrai yra (2026-11-04): laukas gali sakyti ir „Pereinamųjų nuostatų ... nėra“. */
  function turiPereinamasias(r) {
    var t = r && typeof r.pereinamosios === "string" ? r.pereinamosios.trim() : "";
    return !!t && !/pereinam[^.]*nuostat[^.]*n[ėe]ra/i.test(t);
  }

  /* Svarbiausia data su jos REIKŠME - tas pats sakinys portale, modulio kortelėje ir
     kontekstiniuose blokuose. { zyma, data (ISO|null), reiksme, ateitis } */
  function svarbiausiaData(r, dabar, lang) {
    var L = lang === "en" ? "en" : "lt", d = yraData(dabar) ? dabar : dienaISO(dabar);
    var t = function (lt, en) { return L === "en" ? en : lt; };
    if (r.rusis === "projektas") {
      var eiga = r.projektoEiga && r.projektoEiga.busena ? r.projektoEiga.busena : "";
      return { zyma: t("Projektas", "Draft"), data: r.datos.paskelbta || r.datos.priimta,
               reiksme: t("dar nepriimta - gali keistis arba likti nepriimta", "not adopted yet - may change or fail") + (eiga ? t("; eiga: ", "; status: ") + eiga : ""), ateitis: false };
    }
    if (r.rusis === "teismu_praktika") {
      /* Generalinio advokato išvada - ne sprendimas; ES Teisingumo Teismas priima sprendimus, ne nutartis (2026-11-13). */
      if (r.teismoDokumentas === "isvada") {
        return { zyma: t("Išvada", "Opinion"), data: r.datos.priimta || r.datos.paskelbta,
                 reiksme: t("generalinio advokato išvada - Teisingumo Teismas dar nepriėmė sprendimo", "Advocate General's opinion - the Court has not ruled yet"), ateitis: false };
      }
      if (r.lygmuo === "es") {
        return { zyma: t("Sprendimas", "Judgment"), data: r.datos.priimta || r.datos.paskelbta,
                 reiksme: t("Teisingumo Teismo išaiškinimas, ne nauja norma", "Court of Justice interpretation, not a new norm"), ateitis: false };
      }
      return { zyma: t("Nutartis", "Ruling"), data: r.datos.priimta || r.datos.paskelbta,
               reiksme: t("teismo išaiškinimas, ne nauja norma", "court interpretation, not a new norm"), ateitis: false };
    }
    if (r.saltinioTipas === "es_gaires" && !veikimoData(r)) {
      return { zyma: t("Paskelbta", "Published"), data: r.datos.paskelbta || r.datos.priimta,
               reiksme: t("Europos Komisijos gairės - teisiškai neprivalomos", "European Commission guidance - not legally binding"), ateitis: false, gaires: true };
    }
    if (r.datos.taikomaNuo) {
      var bus = r.datos.taikomaNuo > d;
      return { zyma: bus ? t("Bus taikoma nuo", "Applies from") : t("Taikoma nuo", "Applied since"), data: r.datos.taikomaNuo,
               reiksme: r.datos.taikoma || (r.datos.isigalioja ? t("įsigaliojo ", "in force since ") + r.datos.isigalioja : ""), ateitis: bus, taikymas: true };
    }
    if (r.datos.isigalioja) {
      var ateitis = r.datos.isigalioja > d;
      var reiksme = r.datos.taikoma || (turiPereinamasias(r) ? t("taikoma su pereinamosiomis nuostatomis", "transitional provisions apply - see details") : "");
      return { zyma: ateitis ? t("Įsigalioja", "Enters into force") : t("Galioja nuo", "In force since"), data: r.datos.isigalioja, reiksme: reiksme, ateitis: ateitis };
    }
    var kita = r.datos.priimta || r.datos.paskelbta;
    return { zyma: kita ? t("Priimta", "Adopted") : t("Įsigaliojimo data", "Entry into force"), data: kita,
             reiksme: kita ? t("įsigaliojimo data šaltinyje nenurodyta", "entry into force not specified in the source") : t("nenurodyta", "not specified"), ateitis: false };
  }

  /* Dokumento istorija registre: kiti įrašai apie TĄ PATĮ keičiamą aktą (pagal keiciamasAktas.eTarId),
     naujausi pirmi. Dokumentas, jo redakcija ir konkretus pokytis - susiję, bet skirtingi objektai:
     grąžinami pokyčių įrašai, ne sujungta kortelė. */
  function dokumentoIstorija(r, irasai, dabar) {
    var e = aktoRaktas(r);
    if (!e) return [];
    return rikiuok(irasai.filter(function (x) { return x.id !== r.id && aktoRaktas(x) === e; }), "naujausi")
      .map(function (x) { return { id: x.id, pavadinimas: x.pavadinimas, data: svarbiausiaData(x, dabar, "lt"), busena: x.busena, rusis: x.rusis }; });
  }

  /* ---------- Aktualumas pagal pirkimo kontekstą ---------- */

  /* ctx: { rezimas: "PI"|"VPI", procedura, objektas, etapas, skelbimoData (YYYY-MM-DD), griezta }
     Grąžina { lygis: "aktualu"|"galimai"|"neaktualu"|"nezinoma", priezastys: [..] }.
     Įprastai dalinis sutapimas - „galimai“ (PP-teise „Mano pirkimas“: kontekstas dažnai neišsamus). griezta: true - konkrečiam
     pirkimui, kurio požymiai žinomi (modulio „Prieš generuojant“): nesutapus bent vienam patikrintam požymiui - „neaktualu“
     (rodoma su priežastimi, ne slepiama); nenurodyti požymiai ir datos - kaip įprastai.
     Kai įrašas neturi aktualumo požymių arba jie pažymėti nežinomais - „nezinoma“.
     Teisiškai reikšmingos datos: jei planuojama skelbimo data ankstesnė už
     įsigaliojimą - dar netaikoma, bet rodoma su pereinamąja nuostata. */
  function aktualumas(r, ctx, lang) {
    var L = lang === "en" ? "en" : "lt";
    var c = ctx || {};
    var pr = [];
    var t = function (lt, en) { return L === "en" ? en : lt; };
    if (c.rezimas && r.rezimas.length && r.rezimas.indexOf(c.rezimas) === -1) {
      return { lygis: "neaktualu", priezastys: [t("Įrašas taikomas tik " + r.rezimas.map(function (x) { return x === "PI" ? "PĮ" : "VPĮ"; }).join(", ") + " režimui",
                                                 "Applies only to " + r.rezimas.join(", ") + " regime")] };
    }
    if (r.rusis === "projektas") pr.push(t("Projektas - dar nepriimtas, gali keistis", "Draft - not adopted, may change"));
    var A = r.aktualumas;
    if (!A || A.nezinomas) {
      pr.push(t("Aktualumas konkrečiam pirkimui nenustatytas - reikalingas vertinimas", "Relevance to a specific procurement not determined - assessment needed"));
      return { lygis: "nezinoma", priezastys: pr };
    }
    var lygis = "galimai", atitiko = 0, tikrinta = 0;
    // priežastyje - žodyno pavadinimai, ne registro kodai („Transliavimo laikas, programos“, ne „media“)
    var pav = function (zod, k) { return zod[k] ? zod[k][L] : k; };
    var bus = {}, sutampa = [], truksta = [];   // bus: požymio būsena (taikomas visiems - nesaugomas); griežtam režimui nenaudojama
    /* reiksme - viena reikšmė arba sąrašas (atitinka, kai sutampa bent viena): modulio objektų žodynas stambesnis už
       registro - pvz., PP-salygos „darbai“ tikrinami ir kaip „statyba“ (naudotojo sprendimas 2026-10-04). */
    function tik(raktas, saras, reiksme, zod) {
      if (!saras) return;                           // null = taikoma visiems
      var rs = Array.isArray(reiksme) ? reiksme.filter(Boolean) : (reiksme ? [reiksme] : []);
      if (!rs.length) { bus[raktas] = "nezinoma"; truksta.push(zod[L]); pr.push(t("Nenurodyta: " + zod.lt, "Not specified: " + zod.en)); return; }
      tikrinta++;
      var rado = rs.filter(function (v) { return saras.indexOf(v) !== -1; });
      if (rado.length) { atitiko++; bus[raktas] = "atitinka"; sutampa.push(zod[L] + " (" + rado.map(function (k) { return pav(zod.zod || {}, k); }).join(", ") + ")"); }
      else {
        bus[raktas] = "neatitinka";
        var sv = saras.map(function (k) { return pav(zod.zod || {}, k); }).join(", ");
        pr.push(t(zod.lt + " neatitinka (įrašas taikomas: " + sv + ")", zod.en + " does not match (entry applies to: " + sv + ")"));
      }
    }
    tik("procedura", A.proceduros, c.procedura, { lt: "pirkimo būdas", en: "procedure", zod: PROCEDUROS });
    tik("objektas", A.objektai, c.objektas, { lt: "pirkimo objektas", en: "object", zod: OBJEKTAI });
    tik("etapas", A.etapai, c.etapas, { lt: "etapas", en: "stage", zod: ETAPAI });
    if (c.griezta) {
      /* Konkretus pirkimas modulyje (PP-salygos): požymiai žinomi - bent vienas nesutapęs reiškia „neaktualu“. Nekeičiama. */
      if (tikrinta && atitiko < tikrinta) lygis = "neaktualu";
      else if (tikrinta && atitiko === tikrinta) lygis = "aktualu";
      else if (!tikrinta && !A.proceduros && !A.objektai && !A.etapai) lygis = "aktualu";
    } else {
      /* „Mano pirkimas“ (2026-11-04): būdas ir objektas lemia, ar įrašas apskritai liečia pirkimą; etapas pats to neįrodo.
         Sutampa tik etapas, o būdas ar objektas įrašui svarbus ir nenurodytas - aktualumas nenustatytas. Nesutapęs būdas ar
         objektas - niekada „aktualu“: kitam esminiam požymiui sutapus - „galimai“, kitaip - „neaktualu“. */
      var esminiai = [bus.procedura, bus.objektas].filter(Boolean);
      var neatitinka = esminiai.indexOf("neatitinka") !== -1, atitinka = esminiai.indexOf("atitinka") !== -1, nezino = esminiai.indexOf("nezinoma") !== -1;
      if (neatitinka) lygis = atitinka ? "galimai" : "neaktualu";
      else if (atitinka) lygis = nezino || bus.etapas === "neatitinka" ? "galimai" : "aktualu";
      else if (nezino) lygis = "nezinoma";
      else if (A.etapai) lygis = bus.etapas === "atitinka" ? "aktualu" : bus.etapas === "neatitinka" ? "neaktualu" : "nezinoma";
      else lygis = "aktualu";
      if (lygis === "nezinoma") pr.push(t("Vien pagal " + (bus.etapas === "atitinka" ? "etapą" : "nurodytus duomenis") + " aktualumo nustatyti negalima. Trūksta: " + truksta.join(", "), "Relevance cannot be determined from " + (bus.etapas === "atitinka" ? "the stage" : "the data given") + " alone. Missing: " + truksta.join(", ")));
      if (sutampa.length) pr.unshift(t("Sutampa: " + sutampa.join(", "), "Matches: " + sutampa.join(", ")));
      else if (lygis === "aktualu") pr.unshift(t("Įrašas taikomas visiems pirkimo būdams, objektams ir etapams", "The entry applies to all procedures, objects and stages"));
      if (r.rusis === "projektas" && lygis === "aktualu") lygis = "galimai";
    }
    var veik = veikimoData(r);
    if (yraData(c.skelbimoData) && veik) {
      if (c.skelbimoData < veik) {
        pr.push(t("Planuojama skelbti " + c.skelbimoData + " - anksčiau nei " + (r.datos.taikomaNuo ? "pradedama taikyti" : "įsigalioja") + " (" + veik + ")" + (turiPereinamasias(r) ? "; žr. pereinamąsias nuostatas" : ""),
                  "Planned publication " + c.skelbimoData + " is before " + (r.datos.taikomaNuo ? "application" : "entry into force") + " (" + veik + ")" + (turiPereinamasias(r) ? "; see transitional provisions" : "")));
        if (lygis === "aktualu") lygis = "galimai";
      } else {
        pr.push(t("Įsigalioja iki planuojamo skelbimo - taikoma", "In force before planned publication - applies"));
      }
    }
    if (r.reikiaSpecialisto) pr.push(t("Reikalingas specialisto vertinimas", "Specialist assessment required"));
    return { lygis: lygis, priezastys: pr };
  }

  /* ---------- Paieška ir filtrai ---------- */

  function tekstasPaieskai(r) {
    var dalys = [r.pavadinimas, r.trumpai || "", r.santrauka, r.kasPasikeite, r.kamAktualu, r.veiksmas, r.pereinamosios,
                 r.saltinis.pavadinimas, r.saltinis.vieta, r.temos.join(" "), r.istrauka ? r.istrauka.tekstas : "",
                 r.moduliai.map(function (m) { return m.modulis + " " + m.kas; }).join(" "),
                 r.portalas ? r.portalas.pavadinimas + " " + r.portalas.kodel : ""];
    var I = r.identifikatoriai || {};
    Object.keys(I).forEach(function (k) {
      if (typeof I[k] === "string" || typeof I[k] === "number") dalys.push(String(I[k]));
      else if (Array.isArray(I[k])) dalys.push(I[k].join(" "));
    });
    return normalizuokTeksta(dalys.join(" \n "));
  }

  /* f: { uzklausa, rezimas, tema, saltinioTipas, rusis, modulis, busena, nuo, iki, archyvuoti, rodytiBeDatos } */
  function filtruok(irasai, f, dabar) {
    var F = f || {};
    var zodziai = normalizuokTeksta(F.uzklausa || "").split(/\s+/).filter(Boolean);
    return irasai.filter(function (r) {
      if (!F.archyvuoti && skiltis(r, dabar) === "archyvas") return false;
      if (F.rezimas && r.rezimas.length && r.rezimas.indexOf(F.rezimas) === -1) return false;
      if (F.tema && r.temos.indexOf(F.tema) === -1) return false;
      if (F.saltinioTipas && r.saltinioTipas !== F.saltinioTipas) return false;
      if (F.rusis && r.rusis !== F.rusis) return false;
      if (F.busena && r.busena !== F.busena) return false;
      if (F.modulis && !r.moduliai.some(function (m) { return m.modulis === F.modulis; })) return false;
      if (F.nuo || F.iki) {
        var d = svarbiData(r);
        if (!d) return !!F.rodytiBeDatos;
        if (F.nuo && d < F.nuo) return false;
        if (F.iki && d > F.iki) return false;
      }
      if (zodziai.length) {
        var t = tekstasPaieskai(r);
        for (var i = 0; i < zodziai.length; i++) if (t.indexOf(zodziai[i]) === -1) return false;
      }
      return true;
    });
  }

  /* ---------- Rinkinio (žinių rinkinio) būsena ir patikimumas ---------- */

  /* meta: { versija, patikrinta, apreptis, rezimas }. Senas rinkinys - kai paskutinė
     patikra senesnė nei `dienuRiba` (numatyta 45 d.) arba jos nėra. */
  function rinkinioBusena(meta, dabar, dienuRiba) {
    var m = meta || {}, d = yraData(dabar) ? dabar : dienaISO(dabar), riba = dienuRiba || 45;
    var pat = yraData(m.patikrinta) ? m.patikrinta : null;
    var senumas = pat ? dienuSkirtumas(pat, d) : null;
    return {
      versija: typeof m.versija === "string" ? m.versija : null,
      patikrinta: pat,
      senumasDienomis: senumas,
      pasenes: !pat || senumas > riba,
      apreptis: typeof m.apreptis === "string" ? m.apreptis : "",
      neapima: typeof m.neapima === "string" ? m.neapima : "",
      laikotarpis: m.laikotarpis && yraData(m.laikotarpis.nuo) && yraData(m.laikotarpis.iki) ? { nuo: m.laikotarpis.nuo, iki: m.laikotarpis.iki } : null,
      rezimas: typeof m.rezimas === "string" ? m.rezimas : "rankinis"
    };
  }

  /* Keturi ATSKIRI patikimumo matmenys iš duomenų: registro atnaujinimas, atnaujinimo
     režimas, šaltinių patikra (iš saltiniai.json patikrų), paaiškinimų patvirtinimas.
     `saltiniai` gali būti null (nepavyko įkelti) - tada patikros būsena NEŽINOMA. */
  function patikimumas(tikrinta, saltiniai, dabar, lang) {
    var L = lang === "en" ? "en" : "lt", t = function (lt, en) { return L === "en" ? en : lt; };
    var rb = rinkinioBusena(tikrinta.meta, dabar);
    var aktyvus = tikrinta.irasai.filter(function (r) { return r.busena !== "archyvuota" && !r.pakeistas && !r.demo; });
    var patv = aktyvus.filter(function (r) { return r.busena === "patvirtinta"; }).length;
    var auto = !!(saltiniai && saltiniai.automatinePatikra && saltiniai.automatinePatikra.idiegta);
    var patikros = saltiniai && Array.isArray(saltiniai.patikros) ? saltiniai.patikros.filter(function (p) { return yraData(p.data); }).slice() : null;
    var paskutineOk = null, paskutine = null, nepavykusi = null;
    if (patikros) {
      patikros.sort(function (a, b) { return a.data < b.data ? 1 : a.data > b.data ? -1 : 0; });
      paskutine = patikros[0] || null;
      paskutineOk = patikros.filter(function (p) { return p.rezultatas === "ok"; })[0] || null;
      /* Nepavykusi patikra paskutinę patikrų dieną rodoma VISADA - net jei tą pačią dieną kita pavyko. */
      nepavykusi = paskutine ? patikros.filter(function (p) { return p.data === paskutine.data && p.rezultatas !== "ok"; })[0] || null : null;
    }
    var saltiniaiTekstas;
    if (!saltiniai) saltiniaiTekstas = t("Šaltinių patikros būsena nežinoma (nepavyko įkelti)", "Source check status unknown (could not load)");
    else if (!paskutine) saltiniaiTekstas = t("Šaltinių patikrų neužregistruota - aktualumas nežinomas", "No source checks recorded - currency unknown");
    else {
      saltiniaiTekstas = paskutineOk ? t("Šaltiniai tikrinti ", "Sources checked ") + paskutineOk.data + " (" + esc(paskutineOk.budas || "") + ")" : t("Sėkmingos šaltinių patikros nebuvo", "No successful source check yet");
      if (nepavykusi) saltiniaiTekstas += "; " + esc(nepavykusi.budas || "") + t(" patikra " + nepavykusi.data + " NEPAVYKO", " check " + nepavykusi.data + " FAILED");
    }
    return {
      registrasAtnaujintas: rb.patikrinta,
      registrasTekstas: t("Registras atnaujintas ", "Registry updated ") + (rb.patikrinta || t("nenurodyta", "not specified")),
      pasenes: rb.pasenes, senumasDienomis: rb.senumasDienomis,
      rezimas: auto ? "automatinis" : (rb.rezimas || "rankinis"),
      rezimoTekstas: auto ? t("Atnaujinama automatiškai", "Updated automatically") : t("Atnaujinama rankiniu būdu", "Updated manually"),
      saltiniaiTekstas: saltiniaiTekstas,
      paskutinePatikraNepavyko: !!nepavykusi,
      patvirtinta: patv, isViso: aktyvus.length,
      patvirtinimoTekstas: t("Paaiškinimai patvirtinti specialisto: ", "Explanations confirmed by specialist: ") + patv + t(" iš ", " of ") + aktyvus.length,
      versija: rb.versija, apreptis: rb.apreptis, neapima: rb.neapima, laikotarpis: rb.laikotarpis,
      irasu: aktyvus.length
    };
  }

  /* Ką registras apima (2026-11-04): visada matomas sakinys - kada tikrinta, kiek įrašų ir kad tai ne visa pirkimų teisė.
     Grąžina tekstą be HTML. Pasenimo riba (45 d.) - rinkinioBusena(), čia nekeičiama. */
  function apreptiesTekstas(tikrinta, dabar, lang) {
    var L = lang === "en" ? "en" : "lt", t = function (lt, en) { return L === "en" ? en : lt; };
    var p = patikimumas(tikrinta, null, dabar, L), n = p.senumasDienomis;
    var kada = !p.registrasAtnaujintas ? t("Registro patikros data nenurodyta.", "Registry check date not specified.")
      : t("Registras tikrintas ", "Registry checked ") + p.registrasAtnaujintas + " (" + (n === 0 ? t("šiandien", "today") : t("prieš " + n + " d.", n + " days ago")) + ").";
    var es = !!(tikrinta.meta && tikrinta.meta.lygmuo === "es");
    var kiek = es ? t("Registre - parinkti įrašai (" + p.irasu + "), ne visa ES pirkimų teisė.", "These are " + p.irasu + " selected entries, not all EU procurement law.")
                  : t("Registre - parinkti įrašai (" + p.irasu + "), ne visa pirkimų teisė.", "These are " + p.irasu + " selected entries, not all procurement law.");
    var kas = (p.laikotarpis ? t("Laikotarpis: ", "Period: ") + p.laikotarpis.nuo + " - " + p.laikotarpis.iki + ". " : "") + (p.apreptis ? t("Apima: ", "Covers: ") + p.apreptis + " " : "");
    return { kada: kada, kiek: kiek, kas: kas.trim(), neapima: p.neapima ? t("Neapima: ", "Does not cover: ") + p.neapima : t("Ko registras neapima, nenurodyta.", "What the registry does not cover is not specified.") };
  }

  /* ---------- Peržiūrų žurnalas (naudotojo, tik naršyklėje) ---------- */

  var PERZIURU_RAKTAS = "ppteise.perziuros";

  /* Skaitymas per shared/saugykla.js, kai jis prijungtas (nuo 2026-11-04): sugadintas žurnalas nukopijuojamas, NEtampa tuščiu ir
     neperrašomas - naujų žymų kol kas nepriima, puslapis tai pasako. Be GP_SAUGYKLA (puslapis jo nejungia) - ta pati būsena be kopijos. */
  function perziuruSkaitymas(saugykla, raktas) {
    var k = raktas || PERZIURU_RAKTAS;
    var tinka = function (v) { return (v && typeof v === "object" && !Array.isArray(v)) || "netinkama žurnalo sandara"; };
    if (global.GP_SAUGYKLA) {
      var r = global.GP_SAUGYKLA.skaityk(k, { saugykla: saugykla, tikrink: tinka });
      if (r.busena === "yra") return { busena: "yra", irasai: r.reiksme };
      if (r.busena === "nera") return { busena: "nera", irasai: {} };
      return { busena: r.busena, irasai: {}, klaida: r.klaida, kopija: r.kopija || null, rezultatas: r };
    }
    var st;
    try { st = saugykla || global.localStorage; } catch (e) { return { busena: "neprieinama", irasai: {}, klaida: "naršyklės saugykla neprieinama" }; }
    if (!st) return { busena: "neprieinama", irasai: {}, klaida: "naršyklės saugykla neprieinama" };
    try {
      var v = st.getItem(k);
      if (v == null || v === "") return { busena: "nera", irasai: {} };
      var o = JSON.parse(v), t = tinka(o);
      return t === true ? { busena: "yra", irasai: o } : { busena: "sugadinta", irasai: {}, klaida: t };
    } catch (e) { return { busena: "sugadinta", irasai: {}, klaida: "žurnalas neperskaitomas" }; }
  }
  function perziuros(saugykla, raktas) { return perziuruSkaitymas(saugykla, raktas).irasai; }
  function rasykPerziuras(saugykla, visos, raktas) {
    var k = raktas || PERZIURU_RAKTAS;
    if (global.GP_SAUGYKLA) return global.GP_SAUGYKLA.rasyk(k, visos, { saugykla: saugykla });
    try { (saugykla || global.localStorage).setItem(k, JSON.stringify(visos)); return { ok: true }; }
    catch (e) { return { ok: false, klaida: "saugykla neprieinama" }; }
  }
  /* Įrašo turinio parašas: peržiūros žyma galioja tam turiniui, kurį žmogus matė (2026-11-04). Tik tai, ką jis skaito. */
  function irasoParasas(r) {
    var t = JSON.stringify([r.pavadinimas, r.santrauka, r.kasPasikeite, r.kamAktualu, r.veiksmas, r.pereinamosios, r.rusis, r.rezimas,
      r.datos && [r.datos.priimta, r.datos.paskelbta, r.datos.isigalioja, r.datos.taikoma].concat(r.datos.taikomaNuo ? [r.datos.taikomaNuo] : []),
      r.saltinis && [r.saltinis.url, r.saltinis.vieta], r.istrauka, r.palyginimas]);
    var h = 5381;
    for (var i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0;
    return h.toString(36) + "-" + t.length.toString(36);
  }
  /* "nera" | "galioja" | "pasenusi". Sena žyma be parašo lyginama pagal rinkinio versiją: kitokia - nežinome, ar įrašas tas pats. */
  function perziurosBusena(r, p, versija) {
    if (!p) return "nera";
    if (p.parasas) return p.parasas === irasoParasas(r) ? "galioja" : "pasenusi";
    return p.rinkinys && p.rinkinys === versija ? "galioja" : "pasenusi";
  }
  /* įrašas: { kas, pagrindimas, data } - pagrindimas privalomas (Metodikos 7.3 p. dvasia:
     sprendimas turi būti pagrįstas), be jo grąžina { ok:false }. Tai naudotojo SUSIPAŽINIMO
     žyma, ne specialisto patvirtinimas - registro būsenos ji nekeičia. */
  function pazymekPerziureta(saugykla, irasoId, duom, raktas) {
    var d = duom || {};
    if (!irasoId) return { ok: false, klaida: "nėra įrašo id" };
    if (!d.pagrindimas || !String(d.pagrindimas).trim()) return { ok: false, klaida: "reikalingas pagrindimas" };
    var sk = perziuruSkaitymas(saugykla, raktas);
    if (sk.busena === "sugadinta" || sk.busena === "neprieinama") return { ok: false, klaida: "peržiūrų žurnalas neperskaitomas - jis neperrašomas" };
    var visos = sk.irasai;
    visos[irasoId] = { kas: String(d.kas || "").trim(), pagrindimas: String(d.pagrindimas).trim(),
                       data: yraData(d.data) ? d.data : dienaISO(), rinkinys: d.rinkinys || null, parasas: d.parasas || null };
    var w = rasykPerziuras(saugykla, visos, raktas);
    if (!w.ok) return { ok: false, klaida: w.klaida || "saugykla neprieinama" };
    return { ok: true, irasas: visos[irasoId] };
  }
  function atsaukPerziura(saugykla, irasoId, raktas) {
    var sk = perziuruSkaitymas(saugykla, raktas);
    if (sk.busena === "sugadinta" || sk.busena === "neprieinama") return false;
    var visos = sk.irasai;
    delete visos[irasoId];
    return !!rasykPerziuras(saugykla, visos, raktas).ok;
  }

  /* ---------- Įkėlimas ---------- */

  /* Grąžina { ok:true, registras, offline, tikrinta } arba { ok:false, klaida }.
     NIEKADA negrąžina „tuščio, bet ok“ rezultato dėl tinklo klaidos. `offline` -
     kai service worker atsakė iš talpyklos (antraštė X-GP-Offline). */
  function ikelk(url, opts) {
    var o = opts || {};
    var f = o.fetch || (global.fetch ? global.fetch.bind(global) : null);
    if (!f) return Promise.resolve({ ok: false, klaida: "naršyklė nepalaiko fetch" });
    var p;
    try { p = f(url, { cache: "no-store" }); } catch (e) { return Promise.resolve({ ok: false, klaida: String(e && e.message || e) }); }
    return p.then(function (res) {
      if (!res || !res.ok) return { ok: false, klaida: "HTTP " + (res ? res.status : "?"), status: res ? res.status : 0 };
      var offline = !!(res.headers && res.headers.get && res.headers.get("X-GP-Offline"));
      return res.json().then(function (j) {
        var t = tikrink(j);
        return { ok: true, registras: j, tikrinta: t, offline: offline };
      }, function () { return { ok: false, klaida: "registro failas ne JSON" }; });
    }, function (e) { return { ok: false, klaida: "tinklo klaida: " + String(e && e.message || e) }; });
  }

  /* ---------- Vaizdiniai komponentai (2026-11-07, naudotojo sprendimas: portalo blokas ir modulis - vizualūs, be ilgų pastraipų) ----------
     Kalendoriaus plytelė (svarbiausia data), būsenos žyma, rūšies ikona, susijusių įrankių žymos ir laiko juosta - tie patys portale
     ir modulyje. Viskas per esc(); laiko juosta - pelės pagalba (aria-hidden), tas pats pasiekiamas sąraše. */
  var RUSIES_KLASE = { priimtas: "akt", metodine: "met", organizacijos_praktika: "met", teismu_praktika: "tei", projektas: "pro" };
  var RUSIES_TRUMPAI = {
    priimtas: { lt: "Teisės aktas", en: "Legal act" }, metodine: { lt: "Metodinė medžiaga", en: "Methodical material" },
    organizacijos_praktika: { lt: "Organizacijos praktika", en: "Organisation practice" }, teismu_praktika: { lt: "Teismų praktika", en: "Case law" },
    projektas: { lt: "Projektas", en: "Draft" }
  };
  var MEN_TRUMP = { lt: ["Sau", "Vas", "Kov", "Bal", "Geg", "Bir", "Lie", "Rgp", "Rgs", "Spa", "Lap", "Gru"],
                    en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] };
  var IKONOS = {
    akt: '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4"/><path d="M10 12h5M10 16h5"/>',
    met: '<path d="M4 5h7a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H4z"/><path d="M20 5h-4a3 3 0 0 0-3 3"/><path d="M20 5v13h-6"/>',
    tei: '<path d="M12 3v18M7 21h10M5 7h14"/><path d="M5 7l-3 6a3 3 0 0 0 6 0z"/><path d="M19 7l-3 6a3 3 0 0 0 6 0z"/>',
    pro: '<path d="M5 20l1-4L16 6l3 3L9 19z"/><path d="M14 8l3 3"/>',
    rodykle: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    saltinis: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>'
  };
  function ikona(k, dydis) {
    var d = dydis || 16;
    return '<svg class="gps-ik" viewBox="0 0 24 24" width="' + d + '" height="' + d + '" aria-hidden="true" focusable="false">' + (IKONOS[k] || "") + '</svg>';
  }
  function rusiesKlase(r) { return RUSIES_KLASE[r.rusis] || "akt"; }
  function rusiesTekstas(r, lang) { var x = RUSIES_TRUMPAI[r.rusis]; return x ? x[lang === "en" ? "en" : "lt"] : ""; }
  /* Trumpas pavadinimas sąrašui ir kortelėms (registro laukas `trumpai`); be jo - pilnas pavadinimas. */
  function trumpasPavadinimas(r) { return r.trumpai || r.pavadinimas; }
  function kalendorius(r, dabar, lang, mazas) {
    var L = lang === "en" ? "en" : "lt", sd = svarbiausiaData(r, dabar, L), k = rusiesKlase(r);
    var kl = "gps-kal gps-kal--" + k + (mazas ? " gps-kal--maz" : "");
    if (r.rusis === "projektas" || !sd.data) {
      return '<span class="' + kl + ' gps-kal--be"><span class="gps-kal__m">' + esc(r.rusis === "projektas" ? (L !== "en" ? "Proj." : rusiesTekstas(r, L)) : (L === "en" ? "Date" : "Data")) + '</span>' +
        '<span class="gps-kal__d">' + (r.rusis === "projektas" ? ikona("pro", mazas ? 16 : 20) : "?") + '</span><span class="gps-kal__y">&nbsp;</span></span>';
    }
    var m = parseInt(sd.data.slice(5, 7), 10) - 1;
    return '<span class="' + kl + '"><span class="gps-kal__m">' + esc(MEN_TRUMP[L][m]) + '</span><span class="gps-kal__d">' + parseInt(sd.data.slice(8, 10), 10) +
      '</span><span class="gps-kal__y">' + esc(sd.data.slice(0, 4)) + '</span></span>';
  }
  /* Būsenos žyma - tekstas su tašku (ne vien spalva): įsigalios po N d., galioja, nutartis, projektas, archyvuota, data nenurodyta. */
  function busenosZyma(r, dabar, lang) {
    var L = lang === "en" ? "en" : "lt", t = function (lt, en) { return L === "en" ? en : lt; };
    var d = yraData(dabar) ? dabar : dienaISO(dabar), s = skiltis(r, d), sd = svarbiausiaData(r, d, L), k, tx;
    if (s === "archyvas") { k = "arch"; tx = t("Archyvuota", "Archived"); }
    else if (s === "projektas") { k = "pro"; tx = t("Projektas - dar nepriimta", "Draft - not adopted"); }
    else if (r.rusis === "teismu_praktika") { k = "tei"; tx = sd.data ? sd.zyma + " " + sd.data : sd.zyma; }
    else if (s === "isigalios") { k = "busima"; tx = (sd.taikymas ? t("Bus taikoma po ", "Applies in ") : t("Įsigalios po ", "In force in ")) + dienuSkirtumas(d, sd.data) + t(" d.", " days"); }
    else if (s === "pasikeite") { k = "galioja"; tx = sd.gaires ? t("Gairės paskelbtos", "Guidance published") : sd.taikymas ? t("Taikoma", "Applied") : t("Galioja", "In force"); }
    else { k = "arch"; tx = t("Data nenurodyta", "Date not specified"); }
    var h = '<span class="gps-zyma gps-zyma--' + k + '">' + esc(tx) + '</span>';
    if (r.busena === "aptikta") h += '<span class="gps-zyma gps-zyma--nauja">' + esc(t("Nauja - analizė rengiama", "New - analysis in progress")) + '</span>';
    return h;
  }
  function moduliuZymos(r, n, saknis) {
    var m = r.moduliai.slice(0, n == null ? 3 : n);
    return m.map(function (x) {
      var M = MODULIAI[x.modulis];
      return '<span class="gps-lust">' + esc(M.trumpai || M.pav) + '</span>';
    }).join("");
  }
  /* Laiko juosta: įrašai pagal svarbiausią datą (įsigaliojimas, nutartis), ateitis pažymėta, šiandien - linija.
     o: { lang, nuo, iki, href(r) -> adresas, pazymeti: { id: "1" }, pasirinktas, rodytiZymes }. Projektai ir įrašai be datos - nerodomi. */
  function laikoJuosta(irasai, dabar, o) {
    o = o || {};
    var L = o.lang === "en" ? "en" : "lt", d = yraData(dabar) ? dabar : dienaISO(dabar);
    var men = function (iso, n) { var y = +iso.slice(0, 4), m = +iso.slice(5, 7) - 1 + n; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return y + "-" + (m < 9 ? "0" : "") + (m + 1) + "-01"; };
    var nuo = o.nuo || men(d, -6), iki = o.iki || men(d, 4);
    var tsk = (irasai || []).map(function (r) { return { r: r, data: svarbiausiaData(r, d, L).data }; })
      .filter(function (x) { return x.r.rusis !== "projektas" && x.data && x.data >= nuo; });
    tsk.forEach(function (x) { if (x.data > iki) iki = men(x.data, 1); });
    var viso = dienuSkirtumas(nuo, iki) || 1, pos = function (iso) { return Math.max(0, Math.min(100, dienuSkirtumas(nuo, iso) / viso * 100)); };
    var p = o.pazymeti || {};
    /* Persidengiantys taškai keliami į kitą eilę (godžiai pagal datą); pažymėti (numeruoti) - pirmi. */
    tsk.sort(function (a, b) { return (p[a.r.id] ? 0 : 1) - (p[b.r.id] ? 0 : 1) || (a.data < b.data ? -1 : 1); });
    var eiles = [];
    tsk.forEach(function (x) {
      x.pos = pos(x.data); var i = 0;
      while (eiles[i] && eiles[i].some(function (q) { return Math.abs(q - x.pos) < (p[x.r.id] ? 2.4 : 1.4); })) i++;
      (eiles[i] = eiles[i] || []).push(x.pos); x.eile = i;
    });
    var h = '<div class="gps-lj" aria-hidden="true" style="--eiles:' + Math.max(1, eiles.length) + '"><div class="gps-lj__ateitis" style="left:' + pos(d).toFixed(2) + '%"></div>';
    for (var m = men(nuo, 0); m <= iki; m = men(m, 1)) {
      if (m < nuo) continue;
      h += '<div class="gps-lj__men" style="left:' + pos(m).toFixed(2) + '%"><span>' + esc(MEN_TRUMP[L][+m.slice(5, 7) - 1]) + (m.slice(5, 7) === "01" ? '<i class="gps-lj__metai"> ' + m.slice(0, 4) + '</i>' : "") + '</span></div>';
    }
    h += '<div class="gps-lj__siandien" style="left:' + pos(d).toFixed(2) + '%"><span>' + esc(L === "en" ? "Today" : "Šiandien") + '</span></div>';
    tsk.forEach(function (x) {
      var nr = p[x.r.id] || "", href = o.href ? o.href(x.r) : null;
      var kl = "gps-lj__t gps-lj__t--" + rusiesKlase(x.r) + (nr ? " gps-lj__t--nr" : "") + (o.pasirinktas === x.r.id ? " gps-lj__t--pasirinktas" : "");
      var tit = x.data + " · " + trumpasPavadinimas(x.r);
      h += (href ? '<a tabindex="-1" href="' + esc(href) + '"' : '<span') + ' class="' + kl + '" data-id="' + esc(x.r.id) + '" style="left:' + x.pos.toFixed(2) + '%;--i:' + x.eile + '" title="' + esc(tit) + '">' + esc(nr) + (href ? '</a>' : '</span>');
    });
    h += '</div>';
    var es = o.lygmuo === "es";
    if (o.rodytiZymes) h += '<div class="gps-lj__leg" aria-hidden="true"><span><i class="gps-lj__k gps-lj__t--akt"></i>' + esc(es ? (L === "en" ? "EU legal acts and Commission guidance - date of application" : "ES teisės aktai ir Komisijos gairės - taikymo pradžia")
        : (L === "en" ? "Legal acts and PPO documents - entry into force" : "Teisės aktai ir VPT dokumentai - įsigaliojimo data")) + '</span>' +
      '<span><i class="gps-lj__k gps-lj__t--tei"></i>' + esc(es ? (L === "en" ? "Court of Justice - date of judgment or opinion" : "Teisingumo Teismas - sprendimo ar išvados data")
        : (L === "en" ? "Case law - date of ruling" : "Teismų praktika - nutarties data")) + '</span>' +
      '<span><i class="gps-lj__k gps-lj__k--ateitis"></i>' + esc(L === "en" ? "Future" : "Ateitis") + '</span></div>';
    return h;
  }
  /* Kita savaitinė šaltinių patikra - pirmadienį (suplanuota užduotis pp-teise-savaitine-patikra). */
  function kitaPatikra(dabar) {
    var d = yraData(dabar) ? dabar : dienaISO(dabar), t = new Date(d + "T12:00:00Z"), wd = t.getUTCDay();
    var plius = wd === 1 ? 0 : (8 - wd) % 7, x = new Date(t.getTime() + plius * DIENA), m = x.getUTCMonth() + 1, dd = x.getUTCDate();
    return x.getUTCFullYear() + "-" + (m < 10 ? "0" : "") + m + "-" + (dd < 10 ? "0" : "") + dd;
  }
  function rodiklis(irasai, dabar) {
    var d = yraData(dabar) ? dabar : dienaISO(dabar), r = { isigalios: 0, galioja: 0, teismai: 0, projektai: 0, artimiausia: null };
    (irasai || []).forEach(function (x) {
      if (x.demo) return;
      var s = skiltis(x, d);
      if (s === "archyvas" || s === "nezinoma") return;
      if (s === "projektas") r.projektai++;
      else if (x.rusis === "teismu_praktika") r.teismai++;
      else if (s === "isigalios") { r.isigalios++; var vd = veikimoData(x) || x.datos.priimta || x.datos.paskelbta; if (vd && (!r.artimiausia || vd < r.artimiausia)) r.artimiausia = vd; }
      else r.galioja++;
    });
    return r;
  }

  /* ---------- Bendra stilių dalis įterpiamiems blokams ---------- */

  var STILIAUS_ID = "gp-stebesena-stilius";
  function stilius(doc) {
    if (doc.getElementById(STILIAUS_ID)) return;
    var css = [
      ".gps{font-family:var(--font-base,'Nunito Sans',sans-serif);color:var(--color-graphite,#2E3641);",
      "  background:var(--color-white,#fff);border:1px solid var(--color-graphite-15,#E1E2E4);border-radius:12px;padding:16px 18px;font-size:14px;line-height:1.5}",
      ".gps--portalas{padding:28px 32px;border-left:4px solid var(--color-emerald,#00A072)}",
      ".gps__head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px 24px;flex-wrap:wrap;margin-bottom:10px}",
      ".gps__title{font-weight:700;font-size:16px;margin:0;color:var(--color-graphite,#2E3641);text-transform:none;letter-spacing:0}",
      ".gps--portalas .gps__title{font-size:24px;letter-spacing:-.01em}",
      ".gps__paskirtis{margin:4px 0 0;font-size:16px;color:var(--color-graphite-50-strong,#5B6470);max-width:70ch}",
      ".gps__meta{font-size:13px;color:var(--color-graphite-50-strong,#5B6470)}",
      ".gps__cta{display:inline-flex;align-items:center;gap:6px;min-height:42px;padding:0 20px;border-radius:999px;background:var(--color-graphite,#2E3641);color:#fff !important;",
      "  font-weight:700;font-size:14px;text-decoration:none;white-space:nowrap;flex-shrink:0}",
      ".gps__cta:hover,.gps__cta:focus-visible{background:var(--color-emerald-strong-hover,#006649);color:#fff}",
      ".gps__list{list-style:none;margin:0;padding:0;display:grid;gap:10px}",
      ".gps--portalas .gps__list{grid-template-columns:repeat(3,1fr);gap:16px;margin-top:16px}",
      ".gps__item{display:grid;grid-template-columns:auto 1fr;gap:10px;align-items:start;padding:10px 12px;border-radius:10px;background:var(--color-graphite-5,#EFF1F1)}",
      ".gps--portalas .gps__item{grid-template-columns:1fr;gap:6px;padding:16px;background:var(--color-graphite-5,#EFF1F1)}",
      ".gps__date{font-size:13px;font-weight:700;white-space:nowrap;padding:2px 9px;border-radius:20px;background:#fff;border:1px solid var(--color-graphite-15,#E1E2E4);color:var(--color-graphite,#2E3641);justify-self:start}",
      ".gps__date--future{border-color:rgba(0,102,125,.35);color:var(--color-blue,#00667D)}",
      ".gps__item a.gps__nuoroda{color:var(--color-graphite,#2E3641);font-weight:700;text-decoration:none;font-size:16px;line-height:1.35}",
      ".gps__item a.gps__nuoroda:hover,.gps__item a.gps__nuoroda:focus-visible{text-decoration:underline;outline-offset:2px}",
      /* Prigesintas tekstas ant pilko (graphite-5) fono: #5B6470 duoda 5,3:1 - graphite-50 ten tik 4,07:1. */
      ".gps__sub{font-size:14px;color:#5B6470;margin:2px 0 0}",
      ".gps__reiksme{font-size:13px;color:var(--color-graphite,#2E3641);margin:4px 0 0}",
      ".gps__zyma{display:inline-block;font-size:12px;font-weight:700;color:var(--color-graphite-50-strong,#5B6470);margin-left:6px;vertical-align:middle;white-space:nowrap}",
      ".gps__foot{display:flex;justify-content:space-between;gap:10px 20px;flex-wrap:wrap;margin-top:12px;font-size:13px;color:var(--color-graphite-50-strong,#5B6470);align-items:baseline}",
      ".gps__foot a{color:var(--color-emerald-strong,#007554);font-weight:700;text-decoration:none}",
      ".gps__foot a:hover,.gps__foot a:focus-visible{text-decoration:underline}",
      ".gps__foot details{font-size:13px}.gps__foot summary{cursor:pointer;color:var(--color-emerald-strong,#007554);font-weight:700}",
      ".gps__err{padding:10px 12px;border-radius:8px;background:var(--color-error-5,#FBEBEE);color:#7F1722;font-weight:700}",
      ".gps__warn{padding:8px 10px;border-radius:8px;background:var(--color-warning-5,#FEF6E8);color:#6B4A00;font-size:13px;margin-bottom:8px}",
      ".gps__kiti{margin-top:10px;font-size:14px}.gps__kiti summary{cursor:pointer;color:var(--color-emerald-strong,#007554);font-weight:700}.gps__kiti .gps__list{margin-top:8px}",
      ".gps__item--kitas{grid-template-columns:minmax(0,1fr)}.gps__sub b{font-weight:700;color:var(--color-graphite,#2E3641)}",
      ".gps__kalba{margin:4px 0 0}",
      ".gps__tag{display:inline-block;font-size:12px;font-weight:700;padding:1px 7px;border-radius:20px;border:1px solid var(--color-graphite-30,#C7CDD3);color:var(--color-graphite-50-strong,#5B6470);margin-left:6px;vertical-align:middle}",
      "@media (max-width:1023px){.gps--portalas .gps__list{grid-template-columns:1fr 1fr}}",
      // Siaurai datos žyma gali lūžti tarp žodžių (pati data „2026-07-01“ nelūžta): 320 px su Windows slinkties juosta PP-qual kortelėje
      // „Galioja nuo · 2026-07-01“ buvo platesnė už kortelę (2026-10-02)
      "@media (max-width:640px){.gps__item{grid-template-columns:minmax(0,1fr)}.gps__date{white-space:normal}.gps--portalas{padding:20px 16px}.gps--portalas .gps__list{grid-template-columns:minmax(0,1fr)}.gps__cta{width:100%;justify-content:center}}",
      "@media print{.gps{display:none}}",
      /* Vaizdiniai komponentai (2026-11-07): kalendoriaus plytelė, žymos, laiko juosta, portalo kortelės */
      ".gps-ik{fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex:none;vertical-align:-2px}",
      ".gps-kal{width:62px;flex:none;border-radius:10px;overflow:hidden;border:1px solid var(--color-graphite-15,#E1E2E4);background:#fff;text-align:center;display:inline-flex;flex-direction:column;line-height:1.15}",
      ".gps-kal__m{font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#fff;padding:3px 2px}",
      ".gps-kal__d{font-size:24px;font-weight:700;padding-top:4px;color:var(--color-graphite,#2E3641);display:flex;justify-content:center;align-items:center;min-height:30px}",
      ".gps-kal__y{font-size:12px;color:var(--color-graphite-50-strong,#5B6470);padding-bottom:5px}",
      ".gps-kal--akt .gps-kal__m{background:var(--color-emerald-strong,#007554)}.gps-kal--met .gps-kal__m{background:var(--color-blue,#00667D)}",
      ".gps-kal--tei .gps-kal__m{background:var(--color-graphite,#2E3641)}.gps-kal--pro .gps-kal__m,.gps-kal--be .gps-kal__m{background:var(--color-graphite-15,#E1E2E4);color:var(--color-graphite,#2E3641)}",
      ".gps-kal--pro{border-style:dashed}",
      ".gps-kal--maz{width:50px;border-radius:8px}.gps-kal--maz .gps-kal__d{font-size:18px;padding-top:2px;min-height:24px}.gps-kal--maz .gps-kal__m{padding:2px}",
      ".gps-zyma{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:700;border-radius:999px;padding:3px 10px;white-space:nowrap;line-height:1.4}",
      ".gps-zyma::before{content:'';width:7px;height:7px;border-radius:50%;background:currentColor;flex:none}",
      ".gps-zyma--busima{background:var(--color-warning-5,#FEF6E8);color:var(--color-warning-strong,#8A5A00)}",
      ".gps-zyma--galioja{background:var(--color-green-5,#EFF9F1);color:var(--color-green-strong,#2B6E37)}",
      ".gps-zyma--tei{background:var(--color-graphite-5,#EFF1F1);color:var(--color-graphite,#2E3641)}",
      ".gps-zyma--pro,.gps-zyma--arch{background:#fff;color:var(--color-graphite-50-strong,#5B6470);border:1px dashed var(--color-graphite-30,#C7CDD3)}",
      ".gps-zyma--nauja{background:var(--color-cyan-5,#E8F7F9);color:var(--color-blue,#00667D)}",
      ".gps-lust{display:inline-block;font-size:12px;font-weight:600;color:var(--color-emerald-strong,#007554);background:var(--color-green-5,#EFF9F1);border:1px solid var(--color-green-15,#D7EEDB);border-radius:999px;padding:2px 9px;white-space:nowrap;line-height:1.5}",
      ".gps-lj{position:relative;height:calc(44px + var(--eiles,1) * 14px);border-radius:10px;background:var(--color-graphite-5,#EFF1F1);overflow:hidden}",
      ".gps-lj::after{content:'';position:absolute;left:0;right:0;bottom:24px;border-top:2px solid var(--color-graphite-15,#E1E2E4)}",
      ".gps-lj__ateitis{position:absolute;top:0;bottom:0;right:0;background:repeating-linear-gradient(135deg,var(--color-warning-5,#FEF6E8) 0 8px,#FDF0D8 8px 16px)}",
      ".gps-lj__men{position:absolute;top:0;bottom:0;border-left:1px solid rgba(46,54,65,.08)}",
      ".gps-lj__men span{position:absolute;bottom:4px;left:5px;font-size:12px;color:var(--color-graphite-50-strong,#5B6470);white-space:nowrap}",
      ".gps-lj__metai{font-style:normal}",
      ".gps-lj__siandien{position:absolute;top:0;bottom:0;border-left:2px solid var(--color-emerald-strong,#007554);z-index:2}",
      ".gps-lj__siandien span{position:absolute;top:4px;left:6px;font-size:12px;font-weight:700;color:var(--color-emerald-strong,#007554);white-space:nowrap;background:rgba(255,255,255,.75);border-radius:4px;padding:0 4px}",
      ".gps-lj__t{position:absolute;bottom:calc(19px + var(--i,0) * 14px);width:12px;height:12px;margin-left:-6px;border-radius:50%;border:2px solid #fff;z-index:3;box-shadow:0 1px 3px rgba(0,0,0,.25);font-size:0;text-decoration:none}",
      ".gps-lj__t--akt{background:var(--color-emerald,#00A072)}.gps-lj__t--met{background:var(--color-blue,#00667D)}.gps-lj__t--tei{background:var(--color-graphite,#2E3641)}",
      ".gps-lj__t--nr{width:22px;height:22px;margin-left:-11px;bottom:calc(14px + var(--i,0) * 14px);color:#fff;font-size:12px;font-weight:700;display:grid;place-items:center;z-index:4}",
      ".gps-lj__t--pasirinktas{box-shadow:0 0 0 3px var(--color-warning,#FAB03B),0 1px 3px rgba(0,0,0,.25);z-index:5}",
      "a.gps-lj__t:hover{transform:scale(1.3)}",
      ".gps-lj__leg{display:flex;flex-wrap:wrap;gap:6px 18px;margin-top:8px;font-size:12px;color:var(--color-graphite-50-strong,#5B6470)}",
      ".gps-lj__leg span{display:inline-flex;align-items:center;gap:7px}",
      ".gps-lj__k{display:inline-block;width:11px;height:11px;border-radius:50%}",
      ".gps-lj__k--ateitis{border-radius:3px;background:repeating-linear-gradient(135deg,var(--color-warning-5,#FEF6E8) 0 3px,#F2D7A0 3px 6px)}",
      /* Portalo blokas */
      /* Portalo blokas (naudotojo pasirinkimas 2026-11-20, variantas B): tamsi antraštė - tas pats prekės ženklo gradientas kaip įrankių antraštėse,
         apačia balta. Tekstas ant gradiento - baltas ir graphite-15 (>= 4,5:1 visame gradiente), mygtukas - baltas su smaragdo tekstu. */
      ".gps--pb{padding:0 32px 30px;overflow:hidden;border-radius:16px;border:1px solid var(--color-graphite-15,#E1E2E4);box-shadow:0 8px 24px rgba(46,54,65,.08);background:#fff}",
      ".gps-pb__galva{display:flex;align-items:center;gap:16px;margin:0 -32px;padding:24px 32px;background:var(--gradient-dark,linear-gradient(120deg,#0B3B33 0%,#0E5247 45%,#00667D 100%))}",
      ".gps-pb__ikona{width:48px;height:48px;border-radius:12px;background:rgba(255,255,255,.12);box-shadow:inset 0 0 0 1px rgba(255,255,255,.24);color:#fff;display:grid;place-items:center;flex:none}",
      ".gps-pb__tekstas{flex:1;min-width:0}.gps-pb__tekstas .gps__paskirtis{font-size:14px;margin-top:4px}",
      ".gps--pb .gps-pb__galva .gps__title{color:#fff}.gps--pb .gps-pb__galva .gps__paskirtis{color:var(--color-graphite-15,#E1E2E4)}",
      ".gps--pb .gps__cta{background:#fff;color:var(--color-emerald-strong,#007554) !important}",
      ".gps--pb .gps__cta:hover,.gps--pb .gps__cta:focus-visible{background:var(--color-green-5,#EFF9F1);color:var(--color-emerald-strong-hover,#006649) !important}",
      ".gps--pb .gps__cta:focus-visible{outline:3px solid #fff;outline-offset:2px}",
      ".gps-pb__sk{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:22px 0 14px}",
      /* Lygmens perjungiklis (nuo 2026-11-13): tas pats valdiklis kaip modulyje - Nacionalinė teisė / ES teisė */
      ".gps-pb__lygmuo{display:inline-flex;margin:24px 0 0;border:1px solid var(--color-graphite-30,#C0C2C6);border-radius:8px;background:#fff;overflow:hidden}",
      ".gps-pb__lygmuo + .gps-pb__sk{margin-top:14px}",
      ".gps-lg{display:inline-flex;align-items:center;gap:8px;min-height:40px;padding:0 14px;white-space:nowrap;border:0;background:none;font-family:inherit;font-size:14px;font-weight:600;color:var(--color-graphite,#2E3641);cursor:pointer}",
      ".gps-lg + .gps-lg{border-left:1px solid var(--color-graphite-30,#C0C2C6)}",
      ".gps-lg:hover{background:var(--color-graphite-15,#E1E2E4)}",
      ".gps-lg[aria-pressed='true']{background:var(--color-green-5,#F2FAF3);color:var(--color-emerald-strong,#007554);font-weight:700;box-shadow:inset 0 -3px 0 var(--color-emerald,#00A072)}",
      ".gps-lg:focus-visible{outline:2px solid var(--color-emerald-strong,#007554);outline-offset:-2px}",
      ".gps-lg__k{font-size:12px;font-weight:700;line-height:18px;padding:0 5px;border-radius:4px;background:var(--color-graphite-15,#E1E2E4);color:var(--color-graphite,#2E3641)}",
      ".gps-lg[aria-pressed='true'] .gps-lg__k{background:var(--color-emerald-strong,#007554);color:#fff}",
      ".gps-sk{display:inline-flex;align-items:baseline;gap:8px;text-decoration:none;color:var(--color-graphite,#2E3641);border:1px solid var(--color-graphite-15,#E1E2E4);border-radius:999px;padding:6px 14px 6px 12px;background:#fff;font-size:13px}",
      ".gps-sk:hover,.gps-sk:focus-visible{border-color:var(--color-emerald-strong,#007554)}",
      ".gps-sk b{font-size:18px}.gps-sk::before{content:'';width:9px;height:9px;border-radius:50%;align-self:center;flex:none}",
      ".gps-sk--busima::before{background:var(--color-warning,#FAB03B)}.gps-sk--galioja::before{background:var(--color-emerald,#00A072)}",
      ".gps-sk--tei::before{background:var(--color-graphite,#2E3641)}.gps-sk--pro::before{background:#fff;border:2px dashed var(--color-graphite-50,#737483)}",
      ".gps-pb__atn{margin-left:auto;font-size:13px;color:var(--color-graphite-50-strong,#5B6470);display:inline-flex;align-items:center;gap:8px}",
      ".gps-taskas{width:8px;height:8px;border-radius:50%;background:var(--color-emerald,#00A072);box-shadow:0 0 0 4px rgba(0,160,114,.18);display:inline-block;flex:none}",
      ".gps-pb__korteles{list-style:none;margin:20px 0 0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}",
      ".gps-pk{display:flex;flex-direction:column;gap:12px;height:100%;box-sizing:border-box;text-decoration:none;color:inherit;background:#fff;border:1px solid var(--color-graphite-15,#E1E2E4);border-radius:12px;padding:18px;position:relative;transition:box-shadow .15s,transform .15s}",
      ".gps-pk:hover,.gps-pk:focus-within{box-shadow:0 10px 28px rgba(46,54,65,.12);transform:translateY(-2px)}",
      ".gps-pk__a{color:inherit;text-decoration:none}.gps-pk__a::after{content:'';position:absolute;inset:0;border-radius:12px}",
      ".gps-pk__a:focus-visible{outline:3px solid var(--color-emerald-strong,#007554);outline-offset:3px;border-radius:4px}",
      ".gps-pk__a:hover{text-decoration:underline}",
      ".gps-pk__virsus{display:flex;gap:14px;align-items:flex-start}",
      ".gps-pk__info{display:flex;flex-direction:column;gap:6px;align-items:flex-start;min-width:0}",
      ".gps-pk__rus{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--color-graphite-50-strong,#5B6470);font-weight:600}",
      ".gps-pk__pav{margin:0;font-size:18px;line-height:1.3;letter-spacing:-.01em;font-weight:700;color:var(--color-graphite,#2E3641)}",
      ".gps-pk__liecia{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:auto;padding-top:12px;border-top:1px solid var(--color-graphite-15,#E1E2E4)}",
      ".gps-pk__l{font-size:12px;color:var(--color-graphite-50-strong,#5B6470);margin-right:2px}",
      "@media (max-width:1023px){.gps-pb__korteles{grid-template-columns:minmax(0,1fr)}}",
      "@media print{.gps-pb__lygmuo{display:none}}",
      /* Siauriausiame ekrane (320-380 px): perjungiklis be kodų ženklelių (jie - tik akims), ilga būsenos žyma kortelėje lūžta, o ne išlenda už kortelės. */
      "@media (max-width:380px){.gps-lg__k{display:none}.gps-pk__info .gps-zyma{white-space:normal;border-radius:10px}}",
      "@media (max-width:640px){.gps--pb{padding:0 16px 20px}.gps-pb__galva{flex-wrap:wrap;margin:0 -16px;padding:20px 16px}.gps-pb__atn{margin-left:0;width:100%}.gps-pb__lygmuo{display:flex;width:100%}.gps-lg{flex:1 1 auto;justify-content:center;padding:0 8px}.gps-lj__men span{left:3px}.gps-lj__metai{display:none}}",
      "@media (forced-colors:active){.gps-zyma,.gps-lust,.gps-sk,.gps-lg__k{border:1px solid CanvasText}.gps-lj__t{forced-color-adjust:none}}"
    ].join("\n");
    var st = doc.createElement("style"); st.id = STILIAUS_ID; st.textContent = css;
    (doc.head || doc.documentElement).appendChild(st);
  }

  var TEKSTAI = {
    lt: { pav: "Pirkimų teisės stebėsena", kraunama: "Kraunama...", klaida: "Nepavyko įkelti stebėsenos duomenų",
          visi: "Visi pokyčiai", atverti: "Atverti stebėseną", isigalios: "Įsigalios", pasikeite: "Pasikeitė", projektas: "Projektas",
          laukia: "laukia specialisto patvirtinimo", nepatvirtinta: "paaiškinimas nepatvirtintas", patikrinta: "Rinkinys patikrintas",
          pasenes: "Rinkinys pasenęs - paskutinė patikra prieš {n} d.",
          nera: "Su šiuo įrankiu susietų įrašų nėra", moduliui: "Aktualu šiam įrankiui", offline: "Be interneto - rodomas atsisiųstas rinkinys",
          be_datos: "data nenurodyta", tuscias: "Registre įrašų nėra",
          paskirtis: "Kas keičiasi PĮ ir VPĮ pirkimuose: teisės aktai, VPT dokumentai ir teismų praktika",
          beprioriteto: "Svarbiausi pokyčiai portalui dar neparinkti - juos parenka svetainės administratorius, automatiškai jie neparenkami. Visus pokyčius rasite stebėsenos puslapyje.",
          apie: "Apie rinkinį", versija: "Rinkinio versija", apreptis: "Aprėptis", prioritetas: "Rodoma pagal redakcinį prioritetą, ne pagal naujumą", kalba: "",
          skIsigalios: "įsigalios netrukus", skGalioja: "jau galioja", skTeismai: "teismų sprendimai", skProjektai: "projektai", atnaujinta: "Atnaujinta",
          lygmuo: "Teisės lygmuo", lygLt: "Nacionalinė teisė", lygEs: "ES teisė",
          paskirtisEs: "Kas keičiasi ES pirkimų teisėje: reglamentai, Komisijos pasiūlymai ir gairės, Teisingumo Teismo sprendimai",
          skIsigaliosEs: "bus taikoma netrukus", skGaliojaEs: "jau taikoma", skTeismaiEs: "Teisingumo Teismo sprendimai ir išvados", skProjektaiEs: "Komisijos pasiūlymai",
          klaidaLygmens: "Šio lygmens būsena nežinoma",
          liecia: "Liečia", bendra: "bendra informacija", nauja: "nauja - analizė rengiama",
          pirkimui: "Teisės pokyčiai šiam pirkimui", pirkimuiNera: "Su šiuo įrankiu susietų ir šiam pirkimui aktualių įrašų registre nėra.",
          neaktualus: "Pagal jūsų atsakymus neaktualūs", kaDaryti: "Ką daryti", kaPatikrinti: "Ką patikrinti",
          galimai: "gali būti aktualu", nenustatyta: "aktualumas nenustatytas", negalima: "Teisės pokyčių šiam pirkimui patikrinti negalima." },
    en: { pav: "Procurement law monitoring", kraunama: "Loading...", klaida: "Could not load monitoring data",
          visi: "All changes", atverti: "Open monitoring", isigalios: "Enters into force", pasikeite: "Changed", projektas: "Draft",
          laukia: "awaiting specialist confirmation", nepatvirtinta: "explanation not confirmed", patikrinta: "Set checked",
          pasenes: "Set is stale - last check {n} days ago",
          nera: "No entries for this module", moduliui: "Relevant to this module", offline: "Offline - showing downloaded set",
          be_datos: "date not specified", tuscias: "No entries in the registry",
          paskirtis: "What is changing in utilities and public procurement: legal acts, PPO documents and case law",
          beprioriteto: "Entries for the portal have not been selected yet: an editorial priority is assigned by the administrator (PP-teise/admin.html), it is never computed automatically. The full registry is on the monitoring page.",
          apie: "About the set", versija: "Set version", apreptis: "Scope", prioritetas: "Shown by editorial priority, not by recency",
          kalba: "The entries themselves are in Lithuanian: the registry is written and maintained in Lithuanian.",
          skIsigalios: "entering into force", skGalioja: "in force", skTeismai: "court rulings", skProjektai: "drafts", atnaujinta: "Updated",
          lygmuo: "Level of law", lygLt: "National law", lygEs: "EU law",
          paskirtisEs: "What is changing in EU procurement law: regulations, Commission proposals and guidance, Court of Justice judgments",
          skIsigaliosEs: "applying soon", skGaliojaEs: "already applicable", skTeismaiEs: "Court of Justice judgments and opinions", skProjektaiEs: "Commission proposals",
          klaidaLygmens: "The status of this level is unknown",
          liecia: "Affects", bendra: "general information", nauja: "new - analysis in progress",
          pirkimui: "Legal changes for this procurement", pirkimuiNera: "The registry has no entries linked to this tool that are relevant to this procurement.",
          neaktualus: "Not relevant based on your answers", kaDaryti: "What to do", kaPatikrinti: "What to check",
          galimai: "possibly relevant", nenustatyta: "relevance not determined", negalima: "Legal changes for this procurement cannot be checked." }
  };

  function atgal(kelias) { return (kelias || "").replace(/\/+$/, ""); }

  /* Portalo bloko įrašai: TIK su redakciniu prioritetu (žmogaus sprendimas), be demo ir
     archyvo, prioriteto tvarka. Kai nė vienas neturi prioriteto - grąžina tuščią sąrašą,
     o piešėjas parodo, kad prioritetai dar neparinkti (nespėja pagal naujumą). */
  function portaloIrasai(irasai, dabar, limit) {
    return irasai.filter(function (x) { return x.portalas && x.portalas.prioritetas != null && !x.demo && skiltis(x, dabar) !== "archyvas"; })
      .sort(function (a, b) { return a.portalas.prioritetas - b.portalas.prioritetas; })
      .slice(0, limit || 3);
  }

  /* Portalo blokas dviem lygmenimis. K: { doc, lang, T, modulioUrl, url, urlEs, limit, klase }. Grąžina pažadą, kuris
     išsipildo įkėlus (ar nepavykus įkelti) abu registrus - su nacionalinio registro rezultatu, kaip iki 2026-11-13. */
  var PB_NR = 0;
  function mountPortalas(cfg, el, K) {
    var T = K.T, lang = K.lang, doc = K.doc, nr = ++PB_NR;
    var lyg = cfg.lygmuo === "es" || (cfg.lygmuo == null && el.getAttribute("data-gps-lygmuo") === "es") ? "es" : "lt";
    var REZ = { lt: null, es: null };
    el.__gpsPortalas = nr;   // vėlesnis mount() tam pačiam elementui (pvz., pakeitus kalbą) ankstesnio piešimo nebeleidžia

    function perjungiklis() {
      var m = function (l, kodas, pav) {
        return '<button type="button" class="gps-lg" data-gps-lygmuo-m="' + l + '" aria-pressed="' + (lyg === l ? "true" : "false") + '"><span class="gps-lg__k" aria-hidden="true">' + kodas + '</span><span>' + esc(pav) + '</span></button>';
      };
      return '<div class="gps-pb__lygmuo" role="group" aria-label="' + esc(T.lygmuo) + '">' + m("lt", "LT", T.lygLt) + m("es", lang === "en" ? "EU" : "ES", T.lygEs) + '</div>';
    }
    function html() {
      var es = lyg === "es", r = REZ[lyg], q = es ? "?lygmuo=es" : "";
      var h = '<section class="' + K.klase + '" aria-labelledby="gps-portalas-title"><div class="gps-pb__galva"><div class="gps-pb__ikona" aria-hidden="true">' + ikona("tei", 24) + '</div>' +
          '<div class="gps-pb__tekstas"><h2 class="gps__title" id="gps-portalas-title">' + esc(T.pav) + '</h2>' +
          '<p class="gps__paskirtis">' + esc(es ? T.paskirtisEs : T.paskirtis) + '</p>' + (T.kalba ? '<p class="gps__meta gps__kalba">' + esc(T.kalba) + '</p>' : '') + '</div>' +
          '<a class="gps__cta" href="' + esc(K.modulioUrl + q) + '">' + esc(T.atverti) + ' ' + ikona("rodykle", 16) + '</a></div>' + perjungiklis();
      if (!r) return h + '<p class="gps__sub" role="status" style="font-size:14px;margin-top:16px">' + esc(T.kraunama) + '</p></section>';
      /* Neįkeltas lygmuo: klaida su priežastimi ir „būsena nežinoma“ (niekada „pokyčių nėra“); kitas lygmuo lieka pasiekiamas perjungikliu. */
      if (!r.ok) return h + '<div class="gps__err" role="alert" style="margin-top:16px">' + esc(T.klaida) + ' (' + esc(es ? T.lygEs : T.lygLt) + ': ' + esc(r.klaida) + '). ' + esc(T.klaidaLygmens) + '.</div></section>';
      var dabar = cfg.dabar || dienaISO(), pat = patikimumas(r.tikrinta, null, dabar, lang);
      /* 2026-11-07 (naudotojo sprendimas): vizualus blokas - skaičiai ir trys redakcinio prioriteto kortelės su data,
         būsena ir susijusiais įrankiais; paaiškinimai - modulyje, ne portale. Laiko juosta - tik modulyje (naudotojo
         sprendimas tą pačią dieną: portale ji kūrė per didelį vizualinį triukšmą). */
      var rodyti = portaloIrasai(r.tikrinta.irasai, dabar, K.limit), rd = rodiklis(r.tikrinta.irasai, dabar);
      var vaizdui = function (v, extra) { return K.modulioUrl + "?" + (es ? "lygmuo=es&" : "") + "vaizdas=" + v + "&rezimas=abu" + (extra || ""); };
      if (r.offline) h += '<div class="gps__warn">' + esc(T.offline) + (pat.registrasAtnaujintas ? " (" + esc(datosTekstas(pat.registrasAtnaujintas, lang)) + ")" : "") + '</div>';
      if (pat.pasenes) h += '<div class="gps__warn">' + esc(T.pasenes.replace("{n}", pat.senumasDienomis == null ? "?" : pat.senumasDienomis)) + '</div>';
      h += '<div class="gps-pb__sk">' +
           '<a class="gps-sk gps-sk--busima" href="' + esc(vaizdui("isigalios")) + '"><b>' + rd.isigalios + '</b> <span>' + esc(es ? T.skIsigaliosEs : T.skIsigalios) + '</span></a>' +
           '<a class="gps-sk gps-sk--galioja" href="' + esc(vaizdui("pasikeite")) + '"><b>' + rd.galioja + '</b> <span>' + esc(es ? T.skGaliojaEs : T.skGalioja) + '</span></a>' +
           '<a class="gps-sk gps-sk--tei" href="' + esc(vaizdui("pasikeite", "&rusis=teismu_praktika")) + '"><b>' + rd.teismai + '</b> <span>' + esc(es ? T.skTeismaiEs : T.skTeismai) + '</span></a>' +
           '<a class="gps-sk gps-sk--pro" href="' + esc(vaizdui("isigalios")) + '"><b>' + rd.projektai + '</b> <span>' + esc(es ? T.skProjektaiEs : T.skProjektai) + '</span></a>' +
           '<span class="gps-pb__atn"><span class="gps-taskas" aria-hidden="true"></span>' + esc(T.atnaujinta) + ' ' + esc(pat.registrasAtnaujintas || "-") + '</span></div>';
      if (!rodyti.length) h += '<p class="gps__sub" style="font-size:14px;margin-top:16px">' + esc(T.beprioriteto) + '</p>';
      else {
        h += '<ul class="gps-pb__korteles">';
        rodyti.forEach(function (x) {
          var pav = x.trumpai || (x.portalas && x.portalas.pavadinimas) || x.pavadinimas;
          var mz = moduliuZymos(x, 3);
          h += '<li class="gps-pk gps-pk--' + rusiesKlase(x) + '">' +
               '<span class="gps-pk__virsus">' + kalendorius(x, dabar, lang) + '<span class="gps-pk__info">' + busenosZyma(x, dabar, lang) +
               '<span class="gps-pk__rus">' + ikona(rusiesKlase(x), 14) + esc(rusiesTekstas(x, lang)) + (x.rezimas.length ? " · " + esc(x.rezimas.map(function (z) { return z === "PI" ? "PĮ" : "VPĮ"; }).join(" + ")) : "") + '</span></span></span>' +
               '<h3 class="gps-pk__pav"><a class="gps-pk__a" href="' + esc(K.modulioUrl + q) + '#irasas=' + encodeURIComponent(x.id) + '">' + esc(pav) + '</a></h3>' +
               '<span class="gps-pk__liecia"><span class="gps-pk__l">' + esc(T.liecia) + '</span>' + (mz || '<span class="gps-lust">' + esc(T.bendra) + '</span>') + '</span></li>';
        });
        h += '</ul>';
      }
      return h + '</section>';
    }
    function piesk(fokusuoti) {
      if (el.__gpsPortalas !== nr) return;
      var akt = doc.activeElement, buvo = akt && el.contains(akt) && akt.getAttribute ? akt.getAttribute("data-gps-lygmuo-m") : null;
      el.setAttribute("data-gps-lygmuo", lyg);
      el.innerHTML = html();
      [].forEach.call(el.querySelectorAll("[data-gps-lygmuo-m]"), function (b) {
        b.addEventListener("click", function () {
          var n = b.getAttribute("data-gps-lygmuo-m") === "es" ? "es" : "lt";
          if (n === lyg) return;
          lyg = n; piesk(true);
        });
      });
      /* Perpiešus fokusas lieka ant perjungiklio mygtuko (klaviatūros naudotojas kitaip atsidurtų puslapio pradžioje). */
      var m = fokusuoti ? lyg : buvo;
      if (m) { var mb = el.querySelector('[data-gps-lygmuo-m="' + m + '"]'); if (mb) try { mb.focus({ preventScroll: true }); } catch (e) { mb.focus(); } }
    }
    function gauk(l) {
      return ikelk(l === "es" ? K.urlEs : K.url, { fetch: cfg.fetch }).then(function (r) { REZ[l] = r; if (lyg === l) piesk(false); return r; });
    }
    piesk(false);
    var pLt = gauk("lt"), pEs = gauk("es");
    return Promise.all([pLt, pEs]).then(function (rr) { return rr[0]; });
  }

  /* Kompaktiškas blokas portalui ir kontekstinės nuorodos moduliams - vienas branduolys, du piešėjai.
     cfg: { target, url, lang | getLang, modulis (nebūtinas), rezimas (nebūtinas), limit,
            saknis ("" portale, ".." modulyje), dabar, fetch; portalui dar - urlEs, lygmuo ("lt" | "es") }.
     Portalo blokas (be `modulis`) nuo 2026-11-13 turi du lygmenis - nacionalinę ir ES teisę (naudotojo sprendimas):
     perjungiklis keičia skaičius, korteles ir nuorodas; lygmenų registrai įkeliami atskirai, todėl neįkeltas vienas
     lygmuo nekliudo kitam ir niekada nerodomas kaip „pokyčių nėra“. Pasirinktas lygmuo laikomas `data-gps-lygmuo`
     atribute ant `target` - perpiešus bloką (pvz., pakeitus kalbą) jis išlieka. */
  function mount(cfg) {
    var doc = global.document;
    var el = typeof cfg.target === "string" ? doc.querySelector(cfg.target) : cfg.target;
    if (!el) return null;
    stilius(doc);
    var lang = (typeof cfg.getLang === "function" ? cfg.getLang() : cfg.lang) === "en" ? "en" : "lt";
    var T = TEKSTAI[lang];
    var saknis = atgal(cfg.saknis == null ? ".." : cfg.saknis);
    var modulioUrl = (saknis ? saknis + "/" : "") + "PP-teise/index.html";
    var url = cfg.url || ((saknis ? saknis + "/" : "") + "PP-teise/duomenys/registras.json");
    var limit = cfg.limit || 3;
    var portalas = !cfg.modulis;
    var klase = "gps" + (portalas ? " gps--portalas gps--pb" : "");
    if (portalas) return mountPortalas(cfg, el, { doc: doc, lang: lang, T: T, modulioUrl: modulioUrl, url: url, limit: limit, klase: klase,
      urlEs: cfg.urlEs || ((saknis ? saknis + "/" : "") + "PP-teise/duomenys/registras-es.json") });
    el.innerHTML = '<section class="' + klase + '" aria-live="polite"><div class="gps__head"><h3 class="gps__title">' + esc(T.moduliui) + '</h3><span class="gps__meta">' + esc(T.kraunama) + '</span></div></section>';

    return ikelk(url, { fetch: cfg.fetch }).then(function (r) {
      var dabar = cfg.dabar || dienaISO();
      if (!r.ok) {
        el.innerHTML = '<section class="' + klase + '"><div class="gps__head"><h3 class="gps__title">' + esc(T.moduliui) + '</h3></div>' +
          '<div class="gps__err" role="alert">' + esc(T.klaida) + ' (' + esc(r.klaida) + ').</div>' +
          '<div class="gps__foot"><span></span><a href="' + esc(modulioUrl) + '">' + esc(T.visi) + ' →</a></div></section>';
        return r;
      }
      var pat = patikimumas(r.tikrinta, null, dabar, lang);
      var h;
      var visi = r.tikrinta.irasai.filter(function (x) { return !x.demo && skiltis(x, dabar) !== "archyvas"; });
      visi = visi.filter(function (x) { return x.moduliai.some(function (m) { return m.modulis === cfg.modulis; }); });
      if (cfg.rezimas) visi = visi.filter(function (x) { return !x.rezimas.length || x.rezimas.indexOf(cfg.rezimas) !== -1; });
      var isig = rikiuok(visi.filter(function (x) { return skiltis(x, dabar) === "isigalios"; }), "artimiausi");
      var pasik = rikiuok(visi.filter(function (x) { return skiltis(x, dabar) === "pasikeite"; }), "naujausi");
      var proj = visi.filter(function (x) { return skiltis(x, dabar) === "projektas"; });
      /* Susieti įrašai (tas pats pakeitimas PĮ ir VPĮ) rodomi vieną kartą. */
      var rodytiM = [], rodomi = {};
      isig.slice(0, Math.max(1, Math.ceil(limit / 2))).concat(pasik).concat(proj).forEach(function (x) {
        if (rodytiM.length >= limit || rodomi[x.id]) return;
        if (x.susije.some(function (id) { return rodomi[id]; })) return;
        rodytiM.push(x); rodomi[x.id] = true;
      });
      h = '<section class="' + klase + '"><div class="gps__head"><h3 class="gps__title">' + esc(T.moduliui) + '</h3>' +
          '<span class="gps__meta">' + esc(visi.length) + (lang === "en" ? " entries" : " įr.") + '</span></div>';
      if (r.offline) h += '<div class="gps__warn">' + esc(T.offline) + (pat.registrasAtnaujintas ? " (" + esc(datosTekstas(pat.registrasAtnaujintas, lang)) + ")" : "") + '</div>';
      if (pat.pasenes) h += '<div class="gps__warn">' + esc(T.pasenes.replace("{n}", pat.senumasDienomis == null ? "?" : pat.senumasDienomis)) + '</div>';
      if (!rodytiM.length) h += '<p class="gps__sub">' + esc(T.nera) + '</p>';
      else {
        h += '<ul class="gps__list">';
        rodytiM.forEach(function (x) {
          var sd = svarbiausiaData(x, dabar, lang);
          h += '<li class="gps__item"><span class="gps__date' + (sd.ateitis ? " gps__date--future" : "") + '">' + esc(sd.zyma) + (sd.data ? " · " + esc(sd.data) : " · " + esc(T.be_datos)) + '</span>' +
               '<div><a class="gps__nuoroda" href="' + esc(modulioUrl) + '#irasas=' + encodeURIComponent(x.id) + '">' + esc(x.pavadinimas) + '</a>' +
               (x.busena === "aptikta" ? ' <span class="gps__tag">' + esc(T.nauja) + '</span>' : "") +
               '<div class="gps__sub">' + esc(x.santrauka.length > 160 ? x.santrauka.slice(0, 157) + "..." : x.santrauka) + '</div></div></li>';
        });
        h += '</ul>';
      }
      h += '<div class="gps__foot"><span>' + esc(pat.registrasTekstas) + '</span><a href="' + esc(modulioUrl) + "?modulis=" + encodeURIComponent(cfg.modulis) + '">' + esc(T.visi) + ' →</a></div></section>';
      el.innerHTML = h;
      return r;
    });
  }

  /* ---------- Teisės pokyčiai konkrečiam pirkimui (modulio „Prieš generuojant“, nuo 2026-10-04) ----------
     Iki tol moduliai rodė mount() bloką puslapio viršuje: kiekvienam pirkimui tie patys įrašai (atrinkti tik pagal PĮ / VPĮ),
     ~450 px prieš darbo pradžią. Dabar - pagal pirkimo kontekstą, kai jis žinomas: aktualūs (ir „galimai“, ir nenustatyti - jie
     niekada neslepiami) su „ką patikrinti“ (modulio susiejimo `kas`) ir „ką daryti“ (`veiksmas`); neaktualūs - suskleisti su
     priežastimi (modulio objektų žodynas stambesnis už registro: paslaugų pirkimas gali būti ir transliavimo laikas). */

  /* Registras įkeliamas vieną kartą puslapiui (kontekstas keičiasi dažnai, registras - ne); nepavykęs - kitą kartą bandomas iš naujo. */
  var KESAS = {};
  function ikelkKarta(url, opts) {
    if (opts && opts.fetch) return ikelk(url, opts);
    if (!KESAS[url]) KESAS[url] = ikelk(url).then(function (r) { if (!r.ok) delete KESAS[url]; return r; });
    return KESAS[url];
  }

  /* tikrinta - tikrink() rezultatas; ctx - kaip aktualumas(). Grąžina { aktualus: [{ irasas, aktualumas, kas }], neaktualus: [...] }:
     be demonstracinių ir archyvo, tik su šiuo moduliu susieti; tas pats pakeitimas PĮ ir VPĮ (susije) tarp aktualių - vieną kartą;
     įsigaliosiantys - artimiausi pirmi, kiti - naujausi pirmi; „aktualu“ prieš „galimai“ ir nenustatytus. */
  var LYGIO_EILE = { aktualu: 0, galimai: 1, nezinoma: 2 };
  function pirkimuiIrasai(tikrinta, modulis, ctx, dabar, lang) {
    var d = dabar || dienaISO();
    var visi = ((tikrinta && tikrinta.irasai) || []).filter(function (x) {
      return !x.demo && skiltis(x, d) !== "archyvas" && x.moduliai.some(function (m) { return m.modulis === modulis; });
    });
    var eile = rikiuok(visi.filter(function (x) { return skiltis(x, d) === "isigalios"; }), "artimiausi")
      .concat(rikiuok(visi.filter(function (x) { return skiltis(x, d) !== "isigalios"; }), "naujausi"));
    var out = { aktualus: [], neaktualus: [] }, rodomi = {};
    eile.forEach(function (x) {
      var a = aktualumas(x, ctx, lang);
      var m = x.moduliai.filter(function (y) { return y.modulis === modulis; })[0];
      var v = { irasas: x, aktualumas: a, kas: m && m.kas ? m.kas : "" };
      if (a.lygis === "neaktualu") { out.neaktualus.push(v); return; }
      if (rodomi[x.id] || x.susije.some(function (id) { return rodomi[id]; })) return;
      rodomi[x.id] = true;
      out.aktualus.push(v);
    });
    out.aktualus.sort(function (a, b) { return LYGIO_EILE[a.aktualumas.lygis] - LYGIO_EILE[b.aktualumas.lygis]; });
    return out;
  }

  /* rez - ikelk() / ikelkKarta() rezultatas (null - dar kraunama); cfg: { modulis, ctx, lang, saknis, dabar, kontekstas (žmogui:
     pagal ką atrinkta), kasZyma, H ("h3" | "h4") }. Grąžina HTML eilutę. Nepavykęs įkėlimas NIEKADA nevirsta „įrašų nėra“. */
  function pirkimuiHTML(rez, cfg) {
    var c = cfg || {}, lang = c.lang === "en" ? "en" : "lt", T = TEKSTAI[lang];
    if (global.document) stilius(global.document);
    var H = c.H || "h4", saknis = atgal(c.saknis == null ? ".." : c.saknis);
    var modulioUrl = (saknis ? saknis + "/" : "") + "PP-teise/index.html";
    var visu = modulioUrl + (c.modulis ? "?modulis=" + encodeURIComponent(c.modulis) : "");
    var galva = function (n) {
      return '<div class="gps__head"><' + H + ' class="gps__title">' + esc(T.pirkimui) + (n == null ? "" : " (" + n + ")") + '</' + H + '>' +
        (c.kontekstas ? '<span class="gps__meta">' + esc(c.kontekstas) + '</span>' : "") + '</div>';
    };
    var pabaiga = function (tekstas) { return '<div class="gps__foot"><span>' + esc(tekstas || "") + '</span><a href="' + esc(visu) + '">' + esc(T.visi) + ' →</a></div></section>'; };
    if (!rez) return '<section class="gps gps--pirkimui">' + galva(null) + '<p class="gps__sub">' + esc(T.kraunama) + '</p></section>';
    if (!rez.ok) return '<section class="gps gps--pirkimui">' + galva(null) + '<div class="gps__err" role="alert">' + esc(T.klaida) + ' (' + esc(rez.klaida) + '). ' +
      esc(T.negalima) + '</div>' + pabaiga("");
    var dabar = c.dabar || dienaISO();
    var R = pirkimuiIrasai(rez.tikrinta, c.modulis, c.ctx, dabar, lang);
    var pat = patikimumas(rez.tikrinta, null, dabar, lang);
    // trumpas pavadinimas, kai yra (antras pilotas 2026-11-12: PP-salygos rodė ilgus teismų sprendimų pavadinimus); visas - užvedus pelę
    var nuoroda = function (x) { return '<a class="gps__nuoroda" href="' + esc(modulioUrl) + '#irasas=' + encodeURIComponent(x.id) + '"' + (x.trumpai ? ' title="' + esc(x.pavadinimas) + '"' : '') + '>' + esc(x.trumpai || x.pavadinimas) + '</a>'; };
    var h = '<section class="gps gps--pirkimui">' + galva(R.aktualus.length);
    if (rez.offline) h += '<div class="gps__warn">' + esc(T.offline) + (pat.registrasAtnaujintas ? " (" + esc(datosTekstas(pat.registrasAtnaujintas, lang)) + ")" : "") + '</div>';
    if (pat.pasenes) h += '<div class="gps__warn">' + esc(T.pasenes.replace("{n}", pat.senumasDienomis == null ? "?" : pat.senumasDienomis)) + '</div>';
    if (!R.aktualus.length) h += '<p class="gps__sub">' + esc(T.pirkimuiNera) + '</p>';
    else {
      h += '<ul class="gps__list">';
      R.aktualus.forEach(function (v) {
        var x = v.irasas, sd = svarbiausiaData(x, dabar, lang), lyg = v.aktualumas.lygis;
        h += '<li class="gps__item"><span class="gps__date' + (sd.ateitis ? " gps__date--future" : "") + '">' + esc(sd.zyma) + (sd.data ? " · " + esc(sd.data) : " · " + esc(T.be_datos)) + '</span>' +
          '<div>' + nuoroda(x) + (x.busena === "aptikta" ? ' <span class="gps__tag">' + esc(T.nauja) + '</span>' : "") +
          (lyg !== "aktualu" ? ' <span class="gps__tag">' + esc(lyg === "galimai" ? T.galimai : T.nenustatyta) + '</span>' : "") +
          (v.kas ? '<p class="gps__sub"><b>' + esc(c.kasZyma || T.kaPatikrinti) + ':</b> ' + esc(v.kas) + '</p>' : "") +
          (x.veiksmas ? '<p class="gps__sub"><b>' + esc(T.kaDaryti) + ':</b> ' + esc(x.veiksmas) + '</p>' : "") +
          (v.aktualumas.priezastys.length ? '<p class="gps__reiksme">' + esc(v.aktualumas.priezastys.join("; ")) + '</p>' : "") + '</div></li>';
      });
      h += '</ul>';
    }
    if (R.neaktualus.length) {
      h += '<details class="gps__kiti"><summary>' + esc(T.neaktualus) + ' (' + R.neaktualus.length + ')</summary><ul class="gps__list">';
      R.neaktualus.forEach(function (v) {
        h += '<li class="gps__item gps__item--kitas"><div>' + nuoroda(v.irasas) + '<p class="gps__sub">' + esc(v.aktualumas.priezastys.join("; ")) + '</p></div></li>';
      });
      h += '</ul></details>';
    }
    return h + pabaiga(pat.registrasTekstas);
  }

  global.GP_STEBESENA = {
    BUSENOS: BUSENOS, RUSYS: RUSYS, SALTINIO_TIPAI: SALTINIO_TIPAI, REZIMAI: REZIMAI, TEMOS: TEMOS,
    MODULIAI: MODULIAI, PROCEDUROS: PROCEDUROS, OBJEKTAI: OBJEKTAI, ETAPAI: ETAPAI, PRIVALOMI: PRIVALOMI,
    PERZIURU_RAKTAS: PERZIURU_RAKTAS,
    esc: esc, saugusAdresas: saugusAdresas, normalizuokTeksta: normalizuokTeksta,
    yraData: yraData, dienaISO: dienaISO, dienuSkirtumas: dienuSkirtumas, datosTekstas: datosTekstas,
    normalizuok: normalizuok, tikrink: tikrink, dublikatoRaktai: dublikatoRaktai,
    skiltis: skiltis, veikimoData: veikimoData, aktoRaktas: aktoRaktas, reikiaPerziureti: reikiaPerziureti, turiPereinamasias: turiPereinamasias, svarbiData: svarbiData, rikiuok: rikiuok, svarbiausiaData: svarbiausiaData, dokumentoIstorija: dokumentoIstorija,
    aktualumas: aktualumas, filtruok: filtruok, tekstasPaieskai: tekstasPaieskai,
    rinkinioBusena: rinkinioBusena, patikimumas: patikimumas, apreptiesTekstas: apreptiesTekstas, portaloIrasai: portaloIrasai,
    perziuros: perziuros, perziuruSkaitymas: perziuruSkaitymas, irasoParasas: irasoParasas, perziurosBusena: perziurosBusena, pazymekPerziureta: pazymekPerziureta, atsaukPerziura: atsaukPerziura,
    ikelk: ikelk, ikelkKarta: ikelkKarta, mount: mount, pirkimuiIrasai: pirkimuiIrasai, pirkimuiHTML: pirkimuiHTML, TEKSTAI: TEKSTAI,
    stilius: stilius, ikona: ikona, kalendorius: kalendorius, busenosZyma: busenosZyma, moduliuZymos: moduliuZymos, laikoJuosta: laikoJuosta,
    kitaPatikra: kitaPatikra, rodiklis: rodiklis, rusiesKlase: rusiesKlase, rusiesTekstas: rusiesTekstas, trumpasPavadinimas: trumpasPavadinimas
  };
})(typeof window !== "undefined" ? window : this);
