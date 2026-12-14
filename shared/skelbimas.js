/* ============================================================================
 * G-Procure  shared/skelbimas.js   (window.GP_SKELBIMAS)
 * ----------------------------------------------------------------------------
 * CVP IS skelbimo (eForms, PDF tekstas per shared/dokumentai.js) ATPAŽINIMAS
 * naršyklėje, be serverio ir be AI:
 *  - pirkejas() ir rezimas() - pirkimo vykdytojas ir teisinis režimas. Iki
 *    2026-09-26 gyveno PP-tiekejams/cvpis.js (atpazinkPirkeja / atpazinkRezima;
 *    ten jie paliko kaip nuorodos į šiuos). Sandara - iš 4 tikrų skelbimų
 *    (LITGRID, Amber Grid 9742096, EPSO-G 9281765, Energy cells 9614756);
 *  - atpazink() - pirkimo kortelės laukų PASIŪLYMAI (tobulinimo planas A2):
 *    pavadinimas, būdas, objektas, BVPŽ, vertė, dalys, galiojimas (mėn.),
 *    pasiūlymų ar paraiškų terminas, išsiuntimo data, CVP IS numeris, būsena;
 *  - kalbos() ir pakeitimas() - pasiūlymų kalbos ir skelbimo pakeitimas (A4, 2026-09-26).
 *    Pakeitimo skelbimo kūne lieka senos reikšmės: terminas imamas iš 10 skyriaus
 *    aprašymo, o paskelbimo data nesiūloma (PDF turi tik pakeitimo išsiuntimo datą).
 *
 * TAISYKLĖS:
 *  - Kiekvienas pasiūlymas turi CITATĄ - skelbimo eilutę, iš kurios paimtas.
 *    Jis galioja tik žmogui patvirtinus (kortelių puslapis rodo žymimuosius
 *    langelius) - niekas netaikoma savaime.
 *  - Neaišku - nesiūloma: skelbime nėra vertės - vertės pasiūlymo nėra; būdo
 *    variantas (supaprastintas ar tarptautinis) siūlomas tik pagal failo vardą
 *    („Nacionalinis skelbimas...“ - supaprastintas, „Skelbimas apie pirkimą...“ -
 *    tarptautinis), kitaip - tik pastaba, kurį būdą skelbimas nurodo.
 *  - Režimą lemia skelbimas, ne organizacija: abiejų režimų požymiai - neaiškus,
 *    nesiūloma. Bet skelbimas su „Teisinis pagrindas: Kitas“ (be direktyvos) režimo
 *    NENURODO (2026-10-17, naudotojo sprendimas): nacionaliniuose LITGRID ir Energy cells
 *    skelbimuose (9982633, 9610775, 9614756) forma - „Perkančiosios organizacijos
 *    veiklos sritis“, nors jų pirkimo dokumentai - „Perkantysis subjektas“ ir PĮ; EPSO-G
 *    9281765 ir vienas bendras EPSO-G grupės pirkimas (organizavo LITGRID, BPS - pagal VPĮ) -
 *    ta pati forma ir VPĮ. Tada režimas nesiūlomas, o formos požymiai grąžinami
 *    atskirai (formosPozymiai) - modulis gali pasiūlyti organizacijos įprastą režimą,
 *    kurį patvirtina žmogus.
 *  - BVPŽ skelbime be kontrolinio skaitmens: pilnas kodas imamas iš
 *    shared/cpv-data.js (GP_CPV_DATA), jei jis įkeltas; kitaip - pastaba.
 * Nieko nesiunčia ir nesaugo.
 * ==========================================================================*/
;(function (global) {
  "use strict";

  function minkstas(s) { return String(s == null ? "" : s).replace(/[­‐‑]/g, "-").replace(/\s+/g, " ").trim(); }

  // ---------------------------------------------------------------------------
  // Pirkimo vykdytojas: pirmas „Oficialus pavadinimas“ po „1.1 Pirkėjas“ (8 skyriuje
  // jis kartojasi - peržiūros institucija, e. sistemos tiekėjas).
  // ---------------------------------------------------------------------------
  function pirkejas(tekstas) {
    var t = String(tekstas || "");
    // Prieš „1.1 Pirkėjas“ - eilutės pradžia arba tarpas (pdf.js tekste eilutės skiriamos \n, bet
    // TXT / DOCX blokuose skyrius gali būti toje pačioje eilutėje)
    var a = /(?:^|\s)1\.1\s+(?:Pirk[eė]jas|Buyer)\b/i.exec(t);
    if (!a) return null;
    var po = t.slice(a.index, a.index + 600);
    var m = /(?:Oficialus\s+pavadinimas|Official\s+name)\s*:\s*([^\n]{2,160})/i.exec(po);
    if (!m) return null;
    var zyma = minkstas(m[0]).replace(/:.*$/, ":");
    var v = minkstas(m[1]);
    // Į vieną eilutę sulietame bloke po pavadinimo eina kitas skelbimo laukas (tikruose PDF - nauja
    // eilutė „Pirkėjo teisinė forma: ...“) - pavadinimas nukerpamas ties juo
    var kitas = /\s+(?:Pirk[eė]jo\s+teisin|Perkan[čc]io(?:jo|sios)\s|Legal\s+type|Activity\s+of|Registracijos\s+numeris|Registration\s+number|Pa[šs]to\s+adresas|Postal\s+address)/i.exec(v);
    if (kitas && kitas.index > 0) v = v.slice(0, kitas.index).trim();
    var snippet = (zyma + " " + v).slice(0, 120);
    var pv = /\(PV\)\s*$/i.test(v);
    v = v.replace(/\s*\(PV\)\s*$/i, "").trim();
    // Kabutės nuimamos tik kai visas pavadinimas jose („"UAB X"“); „AB "Amber Grid"“ lieka kaip skelbime
    if (/^["„“]/.test(v) && /["“”]$/.test(v)) v = v.slice(1, -1).trim();
    if (!v) return null;
    return { value: v, pv: pv, snippet: snippet };
  }

  // ---------------------------------------------------------------------------
  // Teisinis režimas: PĮ (perkantysis subjektas, 2014/25/ES) ar VPĮ (perkančioji
  // organizacija, 2014/24/ES). Požymiai - tekste ir failo varde.
  // ---------------------------------------------------------------------------
  var SEKTORIUS = [
    [/perkan[čc]iojo\s+subjekto\s+veiklos\s+sritis/i, "tekstas"], [/direktyva\s*2014\/25/i, "tekstas"], [/directive\s*2014\/25/i, "tekstas"],
    [/activity\s+of\s+the\s+contracting\s+entity/i, "tekstas"], [/komunalinio\s+sektoriaus\s+direktyv/i, "vardas"], [/sectoral\s+directive/i, "vardas"]
  ];
  var KLASIKA = [
    [/perkan[čc]iosios\s+organizacijos\s+veiklos\s+sritis/i, "tekstas"], [/direktyva\s*2014\/24/i, "tekstas"], [/directive\s*2014\/24/i, "tekstas"],
    [/activity\s+of\s+the\s+contracting\s+authority/i, "tekstas"], [/bendroji\s+direktyv/i, "vardas"], [/classic\s+directive/i, "vardas"]
  ];
  function pozymiai(sarasas, tekstas, vardas, rez) {
    var out = [];
    sarasas.forEach(function (p) {
      var kur = p[1] === "vardas" ? vardas : tekstas;
      var m = p[0].exec(String(kur || ""));
      if (m) out.push({ rezimas: rez, kur: p[1], tekstas: minkstas(m[0]) });
    });
    return out;
  }
  // Skelbimo „Teisinis pagrindas: Kitas“ (EN „Legal basis: Other“) - direktyva netaikoma; grąžina lauko citatą
  function teisinisKitas(tekstas) {
    var eil = eilutes(tekstas);
    var l = laukas(eil, "Teisinis pagrindas") || laukas(eil, "Legal basis");
    return l && /^(kitas|other)(\s|[.,;]|$)/i.test(l.reiksme) ? l.citata : null;
  }
  // Grąžina { value: "PI" | "VPI" | null, neaiskus, pozymiai } - neaiškus, kai yra abiejų režimų požymių;
  // be direktyvos („Kitas“) - value null, o formos požymiai ir citata - formosPozymiai, teisinisPagrindas
  function rezimas(tekstas, failoVardas) {
    var vardas = String(failoVardas || "").split(" › ").pop();
    var pi = pozymiai(SEKTORIUS, tekstas, vardas, "PI"), vpi = pozymiai(KLASIKA, tekstas, vardas, "VPI");
    var visi = pi.concat(vpi);
    var kitas = teisinisKitas(tekstas);
    if (kitas && !visi.some(function (p) { return /2014\/2[45]/.test(p.tekstas); }))
      // Pirmiausia - skelbimo eilutė (veiklos sritis), ne failo vardas: ją citata ir rodo žmogui
      return { value: null, neaiskus: false, pozymiai: [], teisinisPagrindas: kitas,
               formosPozymiai: visi.filter(function (p) { return p.kur === "tekstas"; }).concat(visi.filter(function (p) { return p.kur !== "tekstas"; })) };
    if (!visi.length) return { value: null, neaiskus: false, pozymiai: [] };
    if (pi.length && vpi.length) return { value: null, neaiskus: true, pozymiai: visi };
    return { value: pi.length ? "PI" : "VPI", neaiskus: false, pozymiai: visi };
  }

  // ---------------------------------------------------------------------------
  // Kortelės laukai (A2)
  // ---------------------------------------------------------------------------
  var ANTRASTE = /^\d+(?:\.\d+)*\s+\S/;                       // „2.1.3 Vertė“, „5 Pirkimo dalis“
  var PORASTE = /^https?:\/\/ted\.europa\.eu\/TED\s+Page\s+\d+\/\d+$/i;
  var ZYMA = /^[A-ZĄČĘĖĮŠŲŪŽ][^:]{1,90}:(\s|$)/;               // „Pirkimo būdas: ...“ - naujas laukas

  function eilutes(tekstas) {
    return String(tekstas || "").replace(/[­‐‑]/g, "-").replace(/ /g, " ")
      .split(/\r?\n/).map(function (e) { return e.replace(/\s+/g, " ").trim(); })
      .filter(function (e) { return e && !PORASTE.test(e); });
  }
  /* Eilučių ruožas nuo antraštės iki kitos nurodytos antraštės (be jos). */
  function ruozas(eil, nuo, iki) {
    var a = -1;
    for (var i = 0; i < eil.length; i++) if (nuo.test(eil[i])) { a = i; break; }
    if (a < 0) return [];
    for (var j = a + 1; j < eil.length; j++) if (iki.test(eil[j])) return eil.slice(a, j);
    return eil.slice(a);
  }
  /* Lauko reikšmė: „Žyma: reikšmė“ + tęsinio eilutės (kol neprasideda kitas laukas ar antraštė).
     Tuščia reikšmė po dvitaškio - kita eilutė („Teisinis pagrindas:“ / „Direktyva 2014/25/ES“). */
  function laukas(eil, zyma) {
    var re = new RegExp("^" + zyma + "\\s*:\\s*(.*)$", "i");
    for (var i = 0; i < eil.length; i++) {
      var m = re.exec(eil[i]);
      if (!m) continue;
      var dalys = m[1] ? [m[1]] : [], citata = [eil[i]];
      for (var j = i + 1; j < eil.length; j++) {
        if (ZYMA.test(eil[j]) || ANTRASTE.test(eil[j])) break;
        if (!m[1] && dalys.length) break;                     // tuščios reikšmės atveju - tik viena eilutė
        dalys.push(eil[j]); citata.push(eil[j]);
      }
      var v = dalys.join(" ").replace(/\s+/g, " ").trim();
      return v ? { reiksme: v, citata: citata.join(" ").slice(0, 240) } : null;
    }
    return null;
  }
  function data(ddmmyyyy) {
    var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(String(ddmmyyyy || ""));
    if (!m) return "";
    var p = function (n) { return String(n).padStart(2, "0"); };
    return m[3] + "-" + p(m[2]) + "-" + p(m[1]);
  }

  /* eForms pirkimo būdo pavadinimas -> bazinė procedūra. Variantą (supaprastintas / tarptautinis)
     lemia skelbimo rūšis failo varde; be jos - tik pastaba. */
  var BUDAI = [
    [/^atviras\b/i, "Atviras konkursas", true],
    [/^ribotas\b/i, "Ribotas konkursas", false],
    [/derybos\s+su\s+i[šs]ankstiniu\s+kvietimu|konkursas\s+su\s+derybomis/i, "Skelbiamos derybos", true],
    [/derybos\s+be\s+i[šs]ankstinio\s+kvietimo/i, "Neskelbiamos derybos", true],
    [/konkurencinis\s+dialogas/i, "Konkurencinis dialogas", false],
    [/inovacij\S*\s+partneryst/i, "Inovacijų partnerystė", false]
  ];
  /* CVP IS paketo ZIP skelbimų failai vadinasi ir angliškai (2026-09-26, 4 LITGRID paketai): „National Contract notice ...“ -
     nacionalinis (supaprastintas), „Contract notice - sectoral directive ...“ - ES leidinių biurui (tarptautinis). */
  function skelbimoRusis(failoVardas) {
    var v = String(failoVardas || "").split(" › ").pop();
    if (/nacionalinis\s+skelbimas|(^|_)national\s+contract\s+notice/i.test(v)) return "supaprastintas";
    if (/(^|_)skelbimas\s+apie\s+pirkim|(^|_)contract\s+notice\b/i.test(v)) return "tarptautinis";
    return null;
  }

  var OBJEKTAI = { "prekės": "prekes", "paslaugos": "paslaugos", "darbai": "darbai" };

  function mastas(tekstas) {
    var m = /(\d+)\s*(mėn|men|metai|metų|metus|m\.|dien)/i.exec(String(tekstas || ""));
    if (!m) return null;
    var n = parseInt(m[1], 10), vnt = m[2].toLowerCase();
    if (/^m[ėe]n/.test(vnt)) return n;
    if (vnt === "dien") return Math.max(1, Math.round(n / 30));
    return n * 12;
  }

  /* Pilnas BVPŽ kodas su kontroliniu skaitmeniu iš žodyno (jei įkeltas). */
  function bvpzPilnas(kodas8) {
    var D = global.GP_CPV_DATA && global.GP_CPV_DATA.codes;
    if (!D) return null;
    for (var i = 0; i < D.length; i++) if (String(D[i][0]).slice(0, 8) === kodas8) return { kodas: D[i][0], lt: D[i][1] };
    return null;
  }

  /* Pastabos žmogui - LT arba EN (kalba - trečias atpažinimo argumentas); citatos - visada iš skelbimo. */
  var PASTABOS = {
    lt: { neregistre: "Pirkėjo „{p}“ G-Procure organizacijų sąraše nėra - pirkimo vykdytojo nesiūlome.",
          abuRezimai: "Skelbime yra ir PĮ, ir VPĮ požymių - taikomo įstatymo nesiūlome, patikrinkite skelbimo formą.",
          beDirektyvos: "Skelbimo teisinis pagrindas - „Kitas“ (direktyva netaikoma), todėl skelbimo forma („{f}“) įstatymo nenurodo - jo iš skelbimo nesiūlome. Kuris įstatymas taikomas pirkimui, nurodo pirkimo dokumentai.",
          failoVardas: "failo vardas: ", dvikalbis: "Pavadinimas skelbime dviem kalbomis - siūloma lietuviška dalis. Angliška dalis: „{e}“.",
          numeris: "Patikrinkite numerį skliaustuose: skaitant PDF, numerių brūkšneliai (pvz., „VPP-268“) dingsta.",
          failas: " · failas: ", nacionalinis: "nacionalinis skelbimas", tarptautinis: "skelbimas apie pirkimą",
          variantas: "Pirkimo variantas ({r}) parinktas pagal skelbimo rūšį failo varde.", rusis: { supaprastintas: "supaprastintas", tarptautinis: "tarptautinis" },
          budas: "Pirkimo būdas skelbime: „{b}“", budasVariantas: " - pasirinkite supaprastinto ar tarptautinio pirkimo variantą (failo vardas to nerodo).",
          budasPatys: " - kortelėje pasirinkite patys.",
          bvpz: "BVPŽ kodas skelbime - {k}, be kontrolinio skaitmens; žodyno įkelti nepavyko - įrašykite kodą patys.",
          vienaDalis: " (viena dalis)", neskaidomas: "Viena dalis skelbime - pirkimas neskaidomas.",
          dalyvavimo: "Tai dalyvavimo prašymų terminas.", issiuntimo: "Skelbimo išsiuntimo data.",
          galiojimasTrumpas: "Skelbimo „Numatomas galiojimas“ - sutarties trukmė, bet rengėjai šiame lauke kartais įrašo pasiūlymo galiojimą; patikrinkite sutarties projekte.",
          issiuntimoS: "Skelbimo išsiuntimo data. Supaprastinto pirkimo terminai skaičiuojami nuo paskelbimo CVP IS - jei paskelbimo data kita, pataisykite.",
          mvPagalVerte: "Skelbimo būdas „{b}“, bet numatoma vertė {v} EUR mažesnė už mažos vertės pirkimo ribą ({m} EUR) - siūlomas mažos vertės skelbiamos apklausos būdas. Patikrinkite pirkimo dokumentuose.",
          pakeistasTerminas: "Terminas pakeistas skelbimo pakeitimu (10 skyrius).",
          pakeitimas: "Tai skelbimo pakeitimas, išsiųstas {d}: paskelbimo datos nesiūlome - pirminio skelbimo datos šiame PDF nėra." },
    en: { neregistre: "Buyer “{p}” is not in the organisation register - no contracting body is suggested.",
          abuRezimai: "The notice has signs of both PĮ and VPĮ - no regime is suggested; check the notice form.",
          beDirektyvos: "The notice legal basis is “Other” (no directive applies), so the notice form (“{f}”) does not show the law - no regime is suggested from the notice. The procurement documents state which law applies.",
          failoVardas: "file name: ", dvikalbis: "The title in the notice is in two languages - the Lithuanian part is suggested. English part: “{e}”.",
          numeris: "Check the number in brackets: hyphens (e.g. “VPP-268”) are lost in the PDF text.",
          failas: " · file: ", nacionalinis: "national notice", tarptautinis: "contract notice",
          variantas: "Variant ({r}) - from the notice type in the file name.", rusis: { supaprastintas: "simplified", tarptautinis: "international" },
          budas: "Procedure in the notice: “{b}”", budasVariantas: " - choose the simplified or international variant (the file name does not show it).",
          budasPatys: " - choose it on the card yourself.",
          bvpz: "CPV code in the notice - {k}, without the check digit; the dictionary could not be loaded - enter the code yourself.",
          vienaDalis: " (one lot)", neskaidomas: "One lot in the notice - the procurement is not divided into lots.",
          dalyvavimo: "This is the deadline for requests to participate.", issiuntimo: "Date the notice was dispatched.",
          galiojimasTrumpas: "The notice “Estimated duration” is the contract duration, but some authors enter the tender validity period in this field; check the draft contract.",
          issiuntimoS: "Date the notice was dispatched. Simplified procurement time limits run from publication in CVP IS - correct it if that date differs.",
          mvPagalVerte: "The notice procedure is “{b}”, but the estimated value of EUR {v} is below the low-value threshold (EUR {m}) - a low-value published survey is suggested. Check the procurement documents.",
          pakeistasTerminas: "The deadline was changed by a change notice (section 10).",
          pakeitimas: "This is a change notice dispatched on {d}: no publication date is suggested - the original notice date is not in this PDF." }
  };

  /* Kalbos, kuriomis galima pateikti pasiūlymus ar dalyvavimo prašymus (5.1.12 kiekvienai daliai; A4 lygina su SPS).
     Grąžina { kalbos: ["lt", "en"], citata } arba null. Kalbų pavadinimai - kaip eForms LT ir EN skelbimuose. */
  var KALBOS = [["lt", /lietuvi[ųu]|lithuanian/i], ["en", /angl[ųu]|english/i], ["de", /vokie[čc]i[ųu]|german/i], ["pl", /lenk[ųu]|polish/i],
                ["lv", /latvi[ųu]|latvian/i], ["et", /est[ųu]|estonian/i], ["fr", /pranc[ūu]z[ųu]|french/i], ["ru", /rus[ųu]\s|russian/i]];
  function kalbos(tekstas) {
    var eil = eilutes(tekstas), rasta = {}, citata = "";
    for (var i = 0; i < eil.length; i++) {
      if (!/^(?:Kalbos,\s+kuriomis\s+galima\s+pateikti\s+pasi[ūu]lymus|Languages\s+in\s+which\s+tenders)/i.test(eil[i])) continue;
      var v = eil[i].replace(/^[^:]*:\s*/, "");
      if (!v && eil[i + 1]) v = eil[i + 1];
      KALBOS.forEach(function (k) { if (k[1].test(v + " ")) rasta[k[0]] = 1; });
      if (!citata) citata = eil[i].slice(0, 240);
    }
    var sar = Object.keys(rasta);
    return sar.length ? { kalbos: sar, citata: citata } : null;
  }

  /* Skelbimo pakeitimas (eForms 10 skyrius „Pakeitimas“). Pakeitimo PDF kūne lieka SENOS reikšmės (patikrinta
     2026-09-26 su 9566057: kūne terminas 24/09, pakeitimo aprašyme - 28/09), todėl naujas terminas imamas iš aprašymo.
     Grąžina { priezastis, aprasymas, terminas, citata } arba null. */
  function pakeitimas(tekstas) {
    var eil = eilutes(tekstas);
    var sk = ruozas(eil, /^10\s+(?:Pakeitimas|Change)\b/i, /^Skelbimo\s+informacija|^Notice\s+information|^\d+\s+[A-ZĄČĘĖĮŠŲŪŽ]/i);
    if (!sk.length) return null;
    // "\\s" - eilutėje reikia dviejų pasvirųjų: iki 2026-10-06 buvo "\s", t. y. raidė s, ir priežastis niekada nerasta (CodeQL)
    var pr = laukas(sk, "Pagrindin[ėe]\\s+pakeitimo\\s+prie[žz]astis") || laukas(sk, "Main\\s+reason\\s+for\\s+change");
    var ap = laukas(sk, "Apra[šs]ymas") || laukas(sk, "Description");
    var tm = ap && /termin\S*\s*:?\s*(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})/i.exec(ap.reiksme);
    return { priezastis: pr ? pr.reiksme : "", aprasymas: ap ? ap.reiksme : "",
             terminas: tm ? tm[3] + "-" + tm[2] + "-" + tm[1] + "T" + tm[4] + ":" + tm[5] : null,
             citata: ap ? ap.citata : sk[0] };
  }

  /* Grąžina { laukai: [{ laukas, reiksme, citata, pastaba? }], pastabos: [], pirkejas } */
  function atpazink(tekstas, failoVardas, kalba) {
    var P = PASTABOS[kalba === "en" ? "en" : "lt"];
    var t = String(tekstas || ""), eil = eilutes(t);
    var laukai = [], pastabos = [];
    var prideti = function (laukas_, reiksme, citata, pastaba) {
      var x = { laukas: laukas_, reiksme: reiksme, citata: String(citata || "").slice(0, 240) };
      if (pastaba) x.pastaba = pastaba;
      laukai.push(x);
    };

    // Vykdytojas ir režimas
    var p = pirkejas(t);
    if (p) {
      var org = global.GP_ORG && global.GP_ORG.rask(p.value);
      if (org) prideti("vykdytojas", org.id, p.snippet);
      else pastabos.push(P.neregistre.replace("{p}", function () { return p.value; }));   // funkcija: skelbimo tekstas su „$&“ nekeičiamas
    }
    var r = rezimas(t, failoVardas);
    if (r.value) {
      // Citata - visa skelbimo eilutė su požymiu (ne tik rastas kamienas) arba failo vardas
      var cit = r.pozymiai.map(function (x) {
        if (x.kur === "vardas") return P.failoVardas + minkstas(String(failoVardas || "").split(" › ").pop()).slice(0, 110);
        for (var q = 0; q < eil.length; q++) if (eil[q].toLowerCase().indexOf(x.tekstas.toLowerCase()) >= 0) return eil[q];
        return x.tekstas;
      }).filter(function (x, i, a) { return a.indexOf(x) === i; });
      prideti("rezimas", r.value, cit.join("; "));
    }
    else if (r.neaiskus) pastabos.push(P.abuRezimai);
    else if (r.teisinisPagrindas && r.formosPozymiai.length)
      pastabos.push(P.beDirektyvos.replace("{f}", function () { return r.formosPozymiai[0].tekstas; }));

    // 2.1 Procedūra: pavadinimas ir būdas; 2.1.1 - objektas ir BVPŽ; 2.1.3 - vertė
    var pr = ruozas(eil, /^2\.1\s+Proced/i, /^(?:2\.1\.1\s|5\s+Pirkimo\s+dalis|5\.1\s)/i);
    var pav = laukas(pr, "Pavadinimas");
    /* pdf.js teksto sluoksnis išmeta minkštąjį brūkšnelį, kuriuo TED PDF užkoduoja „-“ numeriuose:
       „(VPP-268)“ tampa „(VPP268)“ (patikrinta su Amber Grid 9742096 ir EPSO-G 9281765 PDF). Kur jis
       buvo - atkurti neįmanoma, todėl tik įspėjama, kai skliaustuose - suklijuotas raidžių ir skaičių numeris. */
    /* Dvikalbis pavadinimas („LT dalis/EN dalis“) - kortelei siūloma lietuviška dalis, kaip ir iš CVP IS duomenų (GP_VPT.dvikalbis, kai įkeltas;
       penktas pilotas 2026-12-14); visas - `pilnas` (paketo patikrai, kuri pavadinimą lygina su SPS). */
    var dk = pav && global.GP_VPT && global.GP_VPT.dvikalbis ? global.GP_VPT.dvikalbis(pav.reiksme) : null;
    if (pav) prideti("pavadinimas", dk ? dk.lt : pav.reiksme, pav.citata,
      /\((?:[A-ZĄČĘĖĮŠŲŪŽ]{2,}\d+|\d{4}[A-ZĄČĘĖĮŠŲŪŽ]{2,}\d+)[^)]*\)/.test(pav.reiksme) ? P.numeris : dk ? P.dvikalbis.replace("{e}", function () { return dk.en.slice(0, 200); }) : null);
    if (dk) laukai[laukai.length - 1].pilnas = pav.reiksme;
    var bud = laukas(pr, "Pirkimo b[ūu]das");
    if (bud) {
      var b = null;
      for (var i = 0; i < BUDAI.length; i++) if (BUDAI[i][0].test(bud.reiksme)) { b = BUDAI[i]; break; }
      var rusis = skelbimoRusis(failoVardas);
      var id = null;
      if (b && global.GP_METHODS) {
        var m = b[2] && rusis ? global.GP_METHODS.fromLegacy("skelbimas", b[1], { rezimas: rusis }) : global.GP_METHODS.fromText(b[1]);
        if (m && (m.statusas === "pagrindinis" || m.statusas === "papildomas")) id = m.id;
      }
      if (id) prideti("budas", id, bud.citata + (rusis ? P.failas + (rusis === "supaprastintas" ? P.nacionalinis : P.tarptautinis) : ""),
                      rusis ? P.variantas.replace("{r}", P.rusis[rusis] || rusis) : null);
      else pastabos.push(P.budas.replace("{b}", function () { return bud.reiksme; }) + (b && b[2] ? P.budasVariantas : P.budasPatys));
    }
    var tikslas = ruozas(eil, /^2\.1\.1\s/i, /^2\.1\.[2-9]\s|^5\s+Pirkimo\s+dalis/i);
    var obj = laukas(tikslas, "Sutarties objektas");
    if (obj && OBJEKTAI[obj.reiksme.toLowerCase()]) prideti("objektas", OBJEKTAI[obj.reiksme.toLowerCase()], obj.citata);
    var cpv = laukas(tikslas, "Pagrindinis klasifikacijos kodas \\(cpv\\)");
    var km = cpv && /^(\d{8})(?:-\d)?\b\s*(.*)$/.exec(cpv.reiksme);
    if (km) {
      var pilnas = bvpzPilnas(km[1]);
      if (pilnas) prideti("bvpz", pilnas.kodas, cpv.citata);
      else pastabos.push(P.bvpz.replace("{k}", function () { return km[1] + (km[2] ? " (" + km[2] + ")" : ""); }));
    }
    var vert = laukas(ruozas(eil, /^2\.1\.3\s/i, /^2\.1\.[4-9]\s|^5\s+Pirkimo\s+dalis/i), "Numatoma vert[ėe] be PVM");
    var v = vert && global.GP_MONEY ? global.GP_MONEY.parseEUR(vert.reiksme) : null;
    if (v > 0) prideti("verte", v, vert.citata);

    // 5 Pirkimo dalis: dalys, galiojimas
    var lotai = [], dab = null;
    for (var k = 0; k < eil.length; k++) {
      var lm = /^5\.1\s+Pirkimo\s+dalis\s*:\s*(\S+)/i.exec(eil[k]);
      if (lm) { dab = { id: lm[1], eil: [] }; lotai.push(dab); continue; }
      if (dab && /^(?:8\s+Organizacijos|Skelbimo\s+informacija|[6-9]\s+\S)/i.test(eil[k])) dab = null;
      if (dab) dab.eil.push(eil[k]);
    }
    if (lotai.length === 1) prideti("dalys", [], "5.1 Pirkimo dalis: " + lotai[0].id + P.vienaDalis, P.neskaidomas);
    else if (lotai.length > 1) {
      prideti("dalys", lotai.map(function (l) {
        var lp = laukas(l.eil, "Pavadinimas"), lv = laukas(ruozas(l.eil, /^5\.1\.5\s/i, /^5\.1\.[6-9]\s|^5\.1\.1\d\s/i), "Numatoma vert[ėe] be PVM");
        var vv = lv && global.GP_MONEY ? global.GP_MONEY.parseEUR(lv.reiksme) : null;
        return { pavadinimas: lp ? lp.reiksme : l.id, verte: vv > 0 ? vv : null };
      }), lotai.map(function (l) { return "5.1 Pirkimo dalis: " + l.id; }).join("; "));
    }
    // „Numatomas galiojimas“ gali būti ir datomis: „Pradžios data: 30/11/2026“, „Trukmės pabaigos data: 30/04/2027“ (pilotas su tikru pirkimu
    // 2026-11-10: tokia trukmė nebuvo atpažįstama) - mėnesiai tarp datų, tik kai sveikas mėnesių skaičius (ta pati diena; 29-31 - mėnesio galas)
    var tarpDatu = function (eilutes) {
      var nuo = laukas(eilutes, "Prad[žz]ios\\s+data") || laukas(eilutes, "Start\\s+date"), iki = laukas(eilutes, "Trukm[ėe]s\\s+pabaigos\\s+data") || laukas(eilutes, "Duration\\s+end\\s+date");
      var a = nuo && /(\d{2})\/(\d{2})\/(\d{4})/.exec(nuo.reiksme), b = iki && /(\d{2})\/(\d{2})\/(\d{4})/.exec(iki.reiksme);
      if (!a || !b) return null;
      var men = (+b[3] - +a[3]) * 12 + (+b[2] - +a[2]);
      var dien = function (y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); };
      var galas = +a[1] === +b[1] || (+a[1] >= 28 && +b[1] === dien(+b[3], +b[2]));
      return men > 0 && galas ? { men: men, citata: nuo.citata + "; " + iki.citata, datomis: true } : null;
    };
    var trukmes = lotai.map(function (l) { var g = laukas(l.eil, "Galiojimas"); return g ? { men: mastas(g.reiksme), citata: g.citata } : tarpDatu(l.eil); })
      .filter(function (x) { return x && x.men; });
    if (trukmes.length && trukmes.every(function (x) { return x.men === trukmes[0].men; })) prideti("trukmeMen", trukmes[0].men, trukmes[0].citata,
      trukmes[0].men <= 6 && !trukmes[0].datomis ? P.galiojimasTrumpas : null);   // trumpas „galiojimas“ dažnai yra pasiūlymo galiojimas (2026-11-06)

    // Terminas, išsiuntimo data, CVP IS numeris, būsena. Pakeitimo skelbime terminas - iš pakeitimo aprašymo,
    // o išsiuntimo data yra PAKEITIMO data, ne paskelbimo (pirminio skelbimo datos PDF neturi).
    var pk = pakeitimas(t);
    var term = laukas(eil, "Pasi[ūu]lym[ųu] pri[ėe]mimo terminas") || laukas(eil, "Dalyvavimo pra[šs]ym[ųu] pri[ėe]mimo terminas");
    var tm = term && /^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})/.exec(term.reiksme);
    if (pk && pk.terminas) prideti("pasiulymuTerminas", pk.terminas, pk.citata, P.pakeistasTerminas);
    else if (tm) prideti("pasiulymuTerminas", tm[3] + "-" + tm[2] + "-" + tm[1] + "T" + tm[4] + ":" + tm[5], term.citata,
                    /Dalyvavimo/i.test(term.citata) ? P.dalyvavimo : null);
    var isi = laukas(eil, "Skelbimo i[šs]siuntimo data");
    if (isi && data(isi.reiksme)) {
      if (pk) pastabos.push(P.pakeitimas.replace("{d}", data(isi.reiksme)));
      else prideti("paskelbimas", data(isi.reiksme), isi.citata, skelbimoRusis(failoVardas) === "supaprastintas" ? P.issiuntimoS : P.issiuntimo);
      prideti("busena", "paskelbtas", isi.citata);
    }
    var nr = /resourceId=(\d{5,9})/.exec(t) || /^(\d{5,9})_/.exec(String(failoVardas || "").split(" › ").pop());
    if (nr) prideti("cvpisNr", nr[1], nr[0]);

    mazosVertesBudas(laukai, P, kalba);
    return { laukai: laukai, pastabos: pastabos, pirkejas: p ? p.value : null };
  }

  /* Nacionalinio skelbimo būdas („Atviras“, „Skelbiamos derybos“) supaprastintam pirkimui, bet numatoma vertė mažesnė už mažos vertės
     ribą - siūlomas mažos vertės skelbiamos apklausos būdas (be derybų / su derybomis) su priežastimi (2026-11-06; iki tol mažos
     vertės pirkimui siūlytos „Skelbiamos derybos (supaprastintas pirkimas)“, o „Mano pirkimai“ siūlė protokolus, ne pažymą).
     Režimas - iš skelbimo arba vykdytojo įprastas (GP_ORG); ribos - GP_TAISYKLES (be jo - nekeičiama). */
  function mazosVertesBudas(laukai, P, kalba) {
    var M = global.GP_METHODS, T = global.GP_TAISYKLES;
    if (!M || !T) return;
    var rask = function (f) { for (var i = 0; i < laukai.length; i++) if (laukai[i].laukas === f) return laukai[i]; return null; };
    var b = rask("budas"), v = rask("verte"), o = rask("objektas"), r = rask("rezimas"), vk = rask("vykdytojas");
    var m = b && M.byId(b.reiksme);
    if (!m || m.grupe !== "supaprastinti" || !v || !o) return;
    var org = vk && global.GP_ORG ? global.GP_ORG.pagalId(vk.reiksme) : null;
    var rez = r ? r.reiksme : org && org.rezimasTiketinas;
    var kat = T.kategorija({ verte: v.reiksme, objektas: o.reiksme, rezimas: rez, vykdytojas: vk ? vk.reiksme : "" });
    if (kat.kodas !== "mazos_vertes") return;
    var en = kalba === "en", f = function (n) { return global.GP_MONEY ? global.GP_MONEY.formatEUR(n) : String(n); };
    var buvo = M.label(m.id, { kalba: en ? "en" : "lt" });
    b.reiksme = m.derybos ? "MV-SAD" : "MV-SAB";
    b.pastaba = P.mvPagalVerte.replace("{b}", function () { return buvo; }).replace("{v}", f(v.reiksme)).replace("{m}", f(kat.ribos.maza));
  }

  // ---------------------------------------------------------------------------
  // Režimas iš pirkimo DOKUMENTŲ (2026-10-17, naudotojo užduotis). Bendrosios sąlygos apibrėžia pirkimo vykdytoją:
  // „Perkantysis subjektas – LITGRID AB, į. k. ...“ (PĮ sąvoka) arba „Perkančioji organizacija – UAB „EPSO-G“ ...“
  // (VPĮ sąvoka); dvikalbėse - ir „Contracting Entity – ...“ / „Contracting Authority – ...“. Išmatuota su 21 tikru
  // CVP IS paketu (18 LITGRID, Amber Grid 9742096, EPSO-G 9281765, Energy cells 9614756): apibrėžimas rastas 17-os
  // bendrosiose sąlygose (nerasta: 9748635 - .7z, 9328700 - DPS sąlygos, 8759862 ir 8979138 - dvikalbės sąlygos),
  // sąvokos vartosena atitiko apibrėžimą, o
  // vieno bendro EPSO-G grupės pirkimo pagal VPĮ (organizavo LITGRID) bendrosios sąlygos apibrėžia „Perkančioji organizacija – LITGRID AB“,
  // specialiosios vartoja „Perkantysis subjektas“ - toks paketas lieka neaiškus, sprendžia žmogus.
  // Be apibrėžimo - sąvokos vartosena dokumente: bent VARTOSENA_MIN kartų ir kitos - ne daugiau kaip 10 %.
  // Apibrėžimas - tik kai po brūkšnio eina pavadinimas didžiąja raide ar kabute („Perkantysis subjektas – už
  // paslaugos prenumeratą ...“ techninėje specifikacijoje - ne apibrėžimas). Sąvokos - tik didžiąja raide (apibrėžtos).
  // ---------------------------------------------------------------------------
  var DOK_PI = /Perkan(?:tysis|čiojo|čiajam|tįjį|čiuoju|čiajame)\s+subjekt\p{L}*|Contracting\s+Entit(?:y|ies)/gu;
  var DOK_VPI = /Perkan(?:čioji|čiosios|čiajai|čiąją|čiąja|čiojoje)\s+organizacij\p{L}*|Contracting\s+Authorit(?:y|ies)/gu;
  var DOK_APIBR = /(Perkantysis\s+subjektas|Perkančioji\s+organizacija|Contracting\s+Entity|Contracting\s+Authority)\s*[\u2013\u2014-]\s*(?=[„"“A-ZĄČĘĖĮŠŲŪŽ])[^;\n]{2,140}/gu;
  var VARTOSENA_MIN = 15;
  function kiek(re, t) { re.lastIndex = 0; var n = 0; while (re.exec(t)) n++; return n; }
  /* Sakinys aplink vietą (citatai): nuo ankstesnio sakinio pabaigos (ar lentelės langelio ribos „ | “) iki kito,
     ne ilgiau kaip 200 ženklų. */
  function sakinys(t, i, ilgis) {
    var lang = t.lastIndexOf(" | ", i);
    var a = Math.max(t.lastIndexOf(". ", i), t.lastIndexOf("\n", i), t.lastIndexOf("; ", i), lang < 0 ? -1 : lang + 2);
    var pr = a < 0 ? Math.max(0, i - 60) : a + 1;
    var gal = t.slice(i + ilgis).search(/[.;\n|]/);
    var pb = gal < 0 ? t.length : i + ilgis + gal + 1;
    return minkstas(t.slice(pr, Math.min(pb, pr + 200))).replace(/\s*\|$/, "");
  }
  // blocks - GP_DOK dokumento blokai ({ text, loc }); grąžina { value, budas: "apibrezimas" | "vartosena", citata, loc, pi, vpi }
  // arba { value: null, neaiskus } (abi sąvokos apibrėžtos ar abiejų daug)
  function rezimasDokumente(blocks) {
    var bl = (blocks || []).filter(function (b) { return b && typeof b.text === "string" && b.text; });
    var apibr = [];
    bl.forEach(function (b) {
      DOK_APIBR.lastIndex = 0; var m;
      while ((m = DOK_APIBR.exec(b.text))) apibr.push({ value: /subjektas|Entity/.test(m[1]) ? "PI" : "VPI", citata: minkstas(m[0]).replace(/[,\s]+$/, "").slice(0, 160), loc: b.loc });
    });
    var visas = bl.map(function (b) { return b.text; }).join("\n");
    var pi = kiek(DOK_PI, visas), vpi = kiek(DOK_VPI, visas);
    if (apibr.length) {
      var reiksmes = apibr.map(function (x) { return x.value; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
      if (reiksmes.length > 1) return { value: null, neaiskus: true, pi: pi, vpi: vpi, apibrezimai: apibr };
      return { value: apibr[0].value, budas: "apibrezimas", citata: apibr[0].citata, loc: apibr[0].loc, pi: pi, vpi: vpi };
    }
    var dom = Math.max(pi, vpi), kita = Math.min(pi, vpi);
    if (dom < VARTOSENA_MIN) return { value: null, neaiskus: false, pi: pi, vpi: vpi };
    if (kita > dom * 0.1) return { value: null, neaiskus: true, pi: pi, vpi: vpi };
    var re = pi > vpi ? DOK_PI : DOK_VPI;
    for (var i = 0; i < bl.length; i++) {
      re.lastIndex = 0; var m2 = re.exec(bl[i].text);
      if (m2) return { value: pi > vpi ? "PI" : "VPI", budas: "vartosena", citata: sakinys(bl[i].text, m2.index, m2[0].length), loc: bl[i].loc, pi: pi, vpi: vpi };
    }
    return { value: null, neaiskus: false, pi: pi, vpi: vpi };
  }

  global.GP_SKELBIMAS = { version: "1.2", pirkejas: pirkejas, rezimas: rezimas, rezimasDokumente: rezimasDokumente, atpazink: atpazink, kalbos: kalbos, pakeitimas: pakeitimas,
                          _eilutes: eilutes, _laukas: laukas, _skelbimoRusis: skelbimoRusis };
})(typeof window !== "undefined" ? window : this);
