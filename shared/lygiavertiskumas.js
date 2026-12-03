/* ============================================================================
 * G-Procure  shared/lygiavertiskumas.js   (window.GP_LYGIAVERTIS)
 * ----------------------------------------------------------------------------
 * Lygiavertiškumo kortelė (2026-12-03, naudotojo sprendimas): reikalavime įrašoma „arba lygiavertis“, bet dažnai nepasakoma, kas tai. Kortelė
 * paklausia, ką nurodytas dokumentas turi patvirtinti (prekės ženklo - kokios savybės svarbios) ir kokie įrodymai tinka, iš atsakymų sudaro
 * sakinį („Siūloma (nepatvirtinta)“), kurį tvirtina žmogus, ir parengia vertinimo lapą: kas lyginta, kokia išvada ir kodėl.
 * Be DI ir be serverio; nieko nesaugo ir nesiunčia (būsena - tik atmintyje).
 *
 *   rusis: "dokumentas" - kvalifikacijos dokumentas (PP-qual); "zenklas" - prekės ženklas, modelis ar standartas (PP-ts)
 *   busena(tekstas, irodymai, kategorija) -> { lygis: "nera" | "be" | "neaprasyta" | "aprasyta", dokumentai: [..], atmesta: "sakinys" }
 *   sakinys(d)        d = { rusis, zodis, kas, irodymai: [id], kita } -> { klaidos, pastabos, reikalavimas, irodymas }
 *   iTeksta(t, zodis, papildymas, nuo) -> { ok, tekstas } - „(arba lygiavertis)“ po pavadinimo ir sakinys to sakinio gale
 *   lapoPatikra(d), isvada(d), lapoTurinys(d), atsisiuskLapa(vieta, d) - vertinimo lapas (GP_VERTINIMO_PRIEDAS blokai, Word vidaus dokumentas)
 *   blokas(raktas, o) - kortelės HTML; nustatyk({ patvirtinus, lapas, teise }) - ką daryti patvirtinus sakinį
 *
 * Kodėl taip: LAT 2026-10-28 nutartis Nr. e3K-3-125-933/2026 - lygiavertis dokumentas pripažįstamas pagal turinį (30-31, 33-36 p.), vertinant
 * negalima kelti naujų reikalavimų (43-45 p.), o atmetant pagrindžiamas kiekvienas dokumentas (48 p.). Todėl sakinyje - turinys, ne pavadinimas,
 * o įrodymų sąrašas nebaigtinis. Prekės ženklas - tik išimties tvarka ir su „arba lygiavertis“ (registras ts_zenklas).
 * ==========================================================================*/
(function (root) {
  "use strict";
  if (root.GP_LYGIAVERTIS) return;

  var LAT = "LAT 2026-10-28 nutartis Nr. e3K-3-125-933/2026";

  var RUSYS = {
    dokumentas: {
      zodis: "Kokio dokumento reikalaujama?", zodzioPvz: "pvz., PMP",
      kas: "Ką šis dokumentas turi patvirtinti?", kasUzuomina: "Žinios ir gebėjimai, ne dokumento pavadinimas. Po vieną eilutėje.",
      kasPvz: "pvz., projekto planavimas\nrizikos ir biudžeto valdymas",
      irodymai: [["sertifikatas", "kitos įstaigos išduotas sertifikatas ar atestatas"], ["diplomas", "išsilavinimo diplomas su dalykų sąrašu"],
        ["egzaminas", "mokymų programa ir išlaikyto egzamino rezultatas"], ["patirtis", "užsakovo ar darbdavio patvirtinimas apie atliktą darbą"]],
      irodymoGalas: "kitas dokumentas, iš kurio turinio matyti ši kompetencija"
    },
    zenklas: {
      zodis: "Koks pavadinimas nurodytas?", zodzioPvz: "pvz., Siemens SIPROTEC 5",
      kas: "Kokios savybės svarbios?", kasUzuomina: "Tik tai, ko reikia rezultatui ir ką galima patikrinti. Po vieną eilutėje.",
      kasPvz: "pvz., ryšio protokolas IEC 61850\nreakcijos laikas ne ilgesnis kaip 10 ms",
      irodymai: [["lapas", "gamintojo techninių duomenų lapas"], ["bandymai", "bandymų protokolas ar atitikties vertinimo įstaigos pažyma"],
        ["deklaracija", "atitikties deklaracija"], ["suderinamumas", "suderinamumo aprašymas"]],
      irodymoGalas: "kitas dokumentas, iš kurio matyti šios savybės"
    }
  };

  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function svarus(s) { return String(s == null ? "" : s).replace(/[\u2013\u2014]/g, "-").replace(/[\s\u00a0]+/g, " ").trim(); }
  function beTasko(s) { return svarus(s).replace(/[\s.]+$/, ""); }   // sakinio gale tašką deda sakinys („2019 m.“ - ne „2019 m..“)

  // Atsakymo eilutės: po vieną eilutėje arba per kabliataškį; be ženklelių pradžioje ir skyrybos gale
  function eilutes(t) {
    return String(t == null ? "" : t).split(/\n|;/).map(function (x) {
      return svarus(x).replace(/^(?:[-•*·]|\d{1,2}[.)])\s+/, "").replace(/[\s.,;:]+$/, "");
    }).filter(Boolean);
  }

  /* ---------- Reikalavimo būsena ---------- */

  // Kompetencijos žodis prie „patvirtina“, „liudija“, „įrodo“: tada aišku, ką lygiavertis dokumentas turi patvirtinti
  var KOMPETENCIJA_RE = /(?:kompetencij(?:ą|as)|kvalifikacij(?:ą|as)|gebėjimus|įgūdžius|žinias)(?!\p{L})(\s+šiose\s+srityse\s*:|\s*:)?/giu;
  var PATVIRTINA_RE = /patvirtin|liudij|įrod|pagrindž/iu;
  var BENDRI = /^(?:(?:siūlom|specialist|tiekėj|reikalaujam|atitinkam|nurodyt|patvirtin|liudij|įrod|pagrindž|mažesn|lygiavert|lygiaverč|turim|profesin|dokument|sertifikat|atestat|kopij|darbuotoj|asmen|pripaž|tarptautin|reikiam|būtin|aukšt)\p{L}*|turi|kit\p{L}{1,3}|šią|šio|ta|tą|to|tok\p{L}*|jo|jų|jos|ne|ar|arba|ir|bei|jam|su|pagal|savo|mastu)$/iu;

  // Sakinyje su „lygiavert..“ pasakyta, KURIĄ kompetenciją dokumentas turi patvirtinti („IT projektų vadovo kvalifikaciją“, ne „specialisto kvalifikaciją“)
  function aprasyta(sak) {
    if (!/lygiaver/iu.test(sak) || !PATVIRTINA_RE.test(sak)) return false;
    var m;
    KOMPETENCIJA_RE.lastIndex = 0;
    while ((m = KOMPETENCIJA_RE.exec(sak))) {
      if (m[1]) return true;
      var pries = sak.slice(0, m.index).replace(/[„“"(),;:/]/g, " ").trim().split(/\s+/).slice(-2);
      if (pries.some(function (z) { return z.length > 2 && !BENDRI.test(z); })) return true;
    }
    return false;
  }

  // Iš anksto atmetama dokumentų rūšis („kursų pažymėjimai nelaikomi lygiaverčiais“) - sakinys parodomas žmogui
  var ATMETA_RE = /(?:nelaikom|nepriimam|nepripažįstam|netinkam)\p{L}*|nėra\s+(?:tinkam|lygiaver)\p{L}*|netinka(?!\p{L})/iu;
  var DOKUMENTU_RE = /sertifikat|atestat|diplom|pažymėjim|kurs|seminar|mokym|dokument/iu;
  function atmestaRusis(sak) { return ATMETA_RE.test(sak) && DOKUMENTU_RE.test(sak); }

  // Dokumento vardas vardininku: santrumpa - kaip parašyta, „sertifikatą“ - „sertifikatas“
  function vardas(z) {
    if (/^sertifikat/iu.test(z)) return "sertifikatas";
    if (/^atest/iu.test(z)) return "atestatas";
    return z;
  }
  function dokumentai(tekstas) {
    var S = root.GP_SPECIALISTAS, v = [], sant = [];
    (S && S.dokumentai ? S.dokumentai(tekstas) : []).forEach(function (z) {
      var n = vardas(z);
      if (v.indexOf(n) < 0) { v.push(n); if (n !== "sertifikatas" && n !== "atestatas") sant.push(n); }
    });
    // „PMP sertifikatas“ - tai PMP, ne du dokumentai; atestatas - atskira rūšis
    return sant.length ? v.filter(function (n) { return n !== "sertifikatas"; }) : v;
  }

  // Kortelės įrašyti sakiniai (kiekvienas - atskira eilute): vertinant reikalavimą jų dokumentų pavadinimai - ne reikalavimas, o pakartotinai patvirtinus jie pakeičiami
  var SAVO_RE = /^(?:Vietoj nurodyto dokumento(?: \([^)]*\))? priimamas ir lygiavertis dokumentas, kurio turinys patvirtina|Lygiavertiškumui įrodyti tinka: )/;
  function beSavo(t) { return String(t == null ? "" : t).split("\n").filter(function (x) { return !SAVO_RE.test(x.trim()); }).join("\n"); }

  function busena(tekstas, irodymai, kategorija) {
    var S = root.GP_SPECIALISTAS, t = String(tekstas || "") + "\n" + String(irodymai || "");
    var b = { lygis: "nera", dokumentai: [], atmesta: "" };
    // D - vadybos sistemos: jų lygiaverčius sertifikatus pripažįsta SPS tekstas
    if (!S || !S.beLygiavercio || kategorija === "D" || S.vadyba(t)) return b;
    b.dokumentai = dokumentai(beSavo(t));
    if (!b.dokumentai.length) return b;
    var sak = S.sakiniai(t);
    b.atmesta = sak.filter(atmestaRusis)[0] || "";
    b.lygis = S.beLygiavercio(t).taip ? "be" : (sak.some(aprasyta) ? "aprasyta" : "neaprasyta");
    // atestatas su „arba lygiavertis“: jo turinį nustato teisės aktai (pvz., energetikos darbuotojo atestatas) - kortelės nesiūloma
    if (b.lygis === "neaprasyta" && b.dokumentai.join() === "atestatas") b.lygis = "nera";
    return b;
  }

  /* ---------- Siūlomas sakinys ---------- */

  var NEPATIKRINAMA_RE = /(?:^|[^\p{L}])(panaš\p{L}*|analogišk\p{L}*|tinkam\p{L}*|kokybišk\p{L}*|ger\p{L}{0,3}|modern\p{L}*|patikim\p{L}*|atitinkam\p{L}*)(?![\p{L}])/iu;
  var BENDRI_VARDAI = /sertifikat\p{L}*|atestat\p{L}*|dokument\p{L}*|diplom\p{L}*|lygiavert\p{L}*|arba|kvalifikacij\p{L}*|kompetencij\p{L}*/giu;

  function tikPavadinimas(x, zodis) {
    var l = x.toLocaleLowerCase("lt");
    String(zodis || "").split(/[,/]/).map(svarus).filter(Boolean).forEach(function (z) { l = l.split(z.toLocaleLowerCase("lt")).join(" "); });
    var liko = l.replace(BENDRI_VARDAI, " ").replace(/[^\p{L}\p{N}]+/gu, "");
    return liko.length < 3 && !/\d/.test(liko);   // „TLS“, „10 A“ - savybė; „Siemenso“ likęs „o“ - ne
  }

  function sakinys(d) {
    d = d || {};
    var R = RUSYS[d.rusis] || RUSYS.dokumentas, zenklas = d.rusis === "zenklas";
    var zodis = svarus(d.zodis).replace(/[\s.,;:]+$/, ""), kas = eilutes(d.kas), kl = [], p = [];
    if (zenklas && !zodis) kl.push("Įrašykite pavadinimą, kuris nurodytas specifikacijoje.");
    if (!kas.length) kl.push(zenklas ? "Parašykite, kokios savybės svarbios." : "Parašykite, ką dokumentas turi patvirtinti.");
    kas.forEach(function (x) {
      if (tikPavadinimas(x, zodis)) kl.push("„" + x + "“ - tai tik pavadinimas. Parašykite " + (zenklas ? "savybę, kurią galima patikrinti." : "žinias ar gebėjimus, kuriuos dokumentas patvirtina."));
      else if (zenklas) { var m = NEPATIKRINAMA_RE.exec(x); if (m && !/\d/.test(x)) p.push("„" + x + "“: žodžio „" + m[1] + "“ patikrinti negalima - geriau matuojama reikšmė."); }
    });
    var irod = R.irodymai.filter(function (x) { return (d.irodymai || []).indexOf(x[0]) >= 0; }).map(function (x) { return x[1]; }).concat(eilutes(d.kita));
    if (!irod.length) kl.push("Pažymėkite bent vieną įrodymą, kuris tinka, arba įrašykite savo.");
    if (zenklas && !svarus(d.kodel)) p.push("Neatsakyta, kodėl objekto negalima aprašyti be šio pavadinimo. Jei galima - pavadinimo geriau nerašyti.");
    if (kl.length) return { klaidos: kl, pastabos: p, reikalavimas: "", irodymas: "" };
    var irodymas = "Lygiavertiškumui įrodyti tinka: " + irod.concat([R.irodymoGalas]).join("; ") + ".";
    var reik = zenklas
      ? "Lygiaverčiu laikomas sprendimas, kuris atitinka šias savybes: " + kas.join("; ") + "."
      : "Vietoj nurodyto dokumento" + (zodis ? " (" + zodis + ")" : "") + " priimamas ir lygiavertis dokumentas, kurio turinys patvirtina ne mažesnę kompetenciją šiose srityse: " + kas.join("; ") + ".";
    return { klaidos: [], pastabos: p, reikalavimas: reik, irodymas: irodymas };
  }

  /* Pavadinimas tekste su tuo, kas po jo einančio pavadinimo dalis („Siemens“ -> „Siemens SIPROTEC 5“) - kad „arba lygiavertis“ jo neperskeltų */
  function pilnasPavadinimas(t, poz, zenklas) {
    var po = String(t || "").slice(poz + zenklas.length), m = /^(?:[ \u00a0]+(?:\p{Lu}[\p{L}\p{N}./-]*|\p{N}[\p{L}\p{N}./-]*)){1,4}/u.exec(po);
    if (!m) return zenklas;
    return (zenklas + m[0]).replace(/[./-]+$/, "").replace(/\u00a0/g, " ");
  }

  /* Papildo tekstą: po pavadinimo - „(arba lygiavertis)“, to sakinio gale - siūlomas sakinys. Lentelės eilutėje (|), sąrašo punkte ar kai
     pavadinimo be „arba lygiavertis“ nėra - nekeičia (kodel). */
  function iTeksta(t, zodis, papildymas, nuo) {
    t = String(t || ""); zodis = svarus(zodis);
    if (!zodis) return { ok: false, kodel: "nerasta", tekstas: t };
    // nuo - pastabos vieta: tas pats pavadinimas anksčiau gali būti darbo priemonė („susitikimai per Microsoft Teams“), o ne pirkimo objektas
    if (nuo > 0) { var r0 = iTeksta(t.slice(nuo), zodis, papildymas); if (r0.kodel !== "nerasta") return r0.ok ? { ok: true, tekstas: t.slice(0, nuo) + r0.tekstas, poslinkis: function (x) { return r0.poslinkis(x - nuo); } } : { ok: false, kodel: r0.kodel, tekstas: t }; }
    var re = new RegExp("(^|[^\\p{L}\\p{N}])" + zodis.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "[ \\u00a0]+") + "(?![\\p{L}\\p{N}])", "giu"), m;
    while ((m = re.exec(t))) {
      var gal = m.index + m[0].length;
      if (/[“”"»]/.test(t.charAt(gal))) gal++;   // „Microsoft 365“ (arba lygiavertis) - žyma po kabučių, ne jose
      var po = t.slice(gal);
      var pab = /[.!?](?=\s+(?:\p{Lu}|\d+(?:\.\d+)*\.?\s))|[.!?]\s*$|\n/u.exec(po), ilg = pab ? pab.index : po.length;
      if (/lygiaver|equivalen/i.test(po.slice(0, ilg))) continue;
      var eilPr = t.lastIndexOf("\n", m.index) + 1, eilPab = po.indexOf("\n");
      if (t.slice(eilPr, eilPab < 0 ? t.length : gal + eilPab).indexOf("|") >= 0) return { ok: false, kodel: "lentele", tekstas: t };
      var taskas = pab && pab[0].charAt(0) !== "\n" ? 1 : 0;
      var vid = po.slice(0, ilg).replace(/\s+$/, "");
      // sąrašo punktas („Prince2;“ ir toliau kiti punktai): sakinys tarp punktų sąrašą sugadintų
      if (!taskas && /[;:,]$/.test(vid || zodis)) return { ok: false, kodel: "sarasas", tekstas: t };
      var sk = taskas ? po.charAt(ilg) : /[.!?]$/.test(vid) ? "" : ".";
      var zym = " (arba lygiavertis)" + (/^\p{L}/u.test(po) ? " " : ""), naujas = t.slice(0, gal) + zym + vid + sk + " " + papildymas + po.slice(ilg + taskas);
      // poslinkis - kiek pasislinko vieta p (kitų pastabų vietos tekste lieka teisingos)
      var l1 = zym.length, l2 = naujas.length - t.length, riba = gal + vid.length;
      return { ok: true, tekstas: naujas, poslinkis: (function (g, r, a, b) { return function (x) { return x >= r ? b : x >= g ? a : 0; }; })(gal, riba, l1, l2) };
    }
    return { ok: false, kodel: "nerasta", tekstas: t };
  }

  /* ---------- Vertinimo lapas ---------- */

  var ATITINKA = { taip: "Taip", ne: "Ne", neaisku: "Neaišku" };
  var ISVADOS = { lygiavertis: "Lygiavertis", nelygiavertis: "Nelygiavertis", paaiskinti: "Prašyti paaiškinti" };
  // Motyvas tik apie formą („kitas pavadinimas“) - LAT: to nepakanka
  var FORMA_RE = /(?:kit|ne\s*t)\p{L}*\s+(?:form|pavadinim|rūš)|(?:forma|pavadinimas|rūšis)\s+(?:kit|ne\s*t|neatitink|nesutamp)|pateikt\p{L}*\s+ne\s+(?:sertifikat|atestat)|nėra\s+(?:sertifikat|atestat)/iu;

  function lapoPatikra(d) {
    var kl = [], p = [], E = (d.eilutes || []).filter(function (x) { return svarus(x.kas) || svarus(x.kur) || x.atitinka || svarus(x.kodel); });
    if (!svarus(d.zodis)) kl.push("Įrašykite, ko reikalauta.");
    if (!svarus(d.tiekejas)) kl.push("Įrašykite tiekėją.");
    if (!svarus(d.pateikta)) kl.push("Įrašykite, koks dokumentas pateiktas.");
    if (!E.length) kl.push("Įrašykite bent vieną dalyką, kurį lyginote.");
    E.forEach(function (x, i) {
      var n = (i + 1) + " eilutė: ";
      if (!svarus(x.kas)) kl.push(n + "nėra, kas lyginama.");
      if (!ATITINKA[x.atitinka]) kl.push(n + "pasirinkite „Taip“, „Ne“ arba „Neaišku“.");
      if (x.atitinka === "ne" && !svarus(x.kodel)) kl.push(n + "parašykite, kodėl pateikto dokumento turinys to nepatvirtina.");
      if (x.atitinka === "ne" && FORMA_RE.test(x.kodel || "")) p.push(n + "motyvas - tik apie formą ar pavadinimą. Parašykite, ko trūksta turinyje.");
    });
    if (!ISVADOS[d.isvada]) kl.push("Pasirinkite išvadą.");
    else if (E.length) {
      var ne = E.some(function (x) { return x.atitinka === "ne"; }), neaisku = E.some(function (x) { return x.atitinka === "neaisku"; });
      if (d.isvada === "lygiavertis" && (ne || neaisku)) kl.push("Išvada „Lygiavertis“, bet yra eilučių „" + (ne ? "Ne" : "Neaišku") + "“.");
      if (d.isvada === "nelygiavertis" && !ne) kl.push("Išvada „Nelygiavertis“, bet nėra nė vienos eilutės „Ne“.");
      if (d.isvada === "nelygiavertis" && neaisku) p.push("Yra eilučių „Neaišku“ - pirmiausia galima paprašyti tiekėjo paaiškinti.");
      if (d.isvada === "paaiskinti" && !ne && !neaisku) kl.push("Išvada „Prašyti paaiškinti“, bet neaiškių eilučių nėra.");
    }
    return { klaidos: kl, pastabos: p, eilutes: E };
  }

  // Išvados sakinys protokolui ar raštui
  function isvada(d) {
    var E = lapoPatikra(d).eilutes, nr = beTasko(d.zodis), pat = beTasko(d.pateikta), ti = svarus(d.tiekejas);
    var pr = "Reikalauta: " + nr + ". Tiekėjas (" + ti + ") pateikė: " + pat + ". ";
    var sar = function (a) { return E.filter(function (x) { return x.atitinka === a; }).map(function (x) { return beTasko(x.kas); }).join("; "); };
    if (d.isvada === "lygiavertis") return pr + "Pateikto dokumento turinys patvirtina visa, ko reikalauta: " + sar("taip") + ". Dokumentas pripažintinas lygiaverčiu.";
    if (d.isvada === "nelygiavertis") return pr + "Pateikto dokumento turinys nepatvirtina: " + E.filter(function (x) { return x.atitinka === "ne"; })
      .map(function (x) { return beTasko(x.kas) + " (" + beTasko(x.kodel) + ")"; }).join("; ") + ". Dokumentas nepripažintinas lygiaverčiu.";
    if (d.isvada === "paaiskinti") return pr + "Iš pateikto dokumento neaišku: " + [sar("neaisku"), sar("ne")].filter(Boolean).join("; ") + ". Prašoma paaiškinti.";
    return "";
  }

  /* Lapo turinys: užpildytas (PP-protocol) arba tuščias komisijai (PP-qual, PP-ts - d.tuscias). Tušti langeliai - „____“. */
  function lapoTurinys(d) {
    var zenklas = d.rusis === "zenklas", v = function (x) { return beTasko(x) || "____"; }, B = [], n = 0, pild = !!d.eilutes;
    var p = function (t) { B.push({ t: "p", nr: (++n) + ".", tekstas: t, r: false }); };
    var kas = d.eilutes ? d.eilutes : eilutes(d.kas).map(function (x) { return { kas: x }; });
    p("Ko reikalauta: " + v(d.zodis) + "." + (svarus(d.reikalavimas) ? " Reikalavimas: " + svarus(d.reikalavimas) : ""));
    if (zenklas) p("Kodėl nurodytas pavadinimas" + (svarus(d.teise) ? " (leidžiama tik išimties tvarka - " + svarus(d.teise) + ")" : "") + ": " + v(d.kodel) + ".");
    if (svarus(d.irodymas)) p(svarus(d.irodymas));
    p("Tiekėjas: " + v(d.tiekejas) + ".");
    p("Ką pateikė: " + v(d.pateikta) + ".");
    p("Kas lyginta (turinys, ne dokumento pavadinimas ar forma):");
    B.push({ t: "l", antrastes: ["Nr.", zenklas ? "Reikalaujama savybė" : "Ką turi patvirtinti", "Kur tai matyti (dokumentas, puslapis ar punktas)", "Atitinka (taip, ne, neaišku)", "Kodėl"],
      eilutes: (kas.length ? kas : [{}]).map(function (x, i) { 
        var t = function (y) { return svarus(y) || (pild ? "-" : "____"); };   // užpildytame lape neatsakyta neprivaloma - „-“
        return [(i + 1) + ".", t(x.kas), t(x.kur), x.atitinka ? ATITINKA[x.atitinka] : "____", t(x.kodel)];
      }), plociai: [6, 27, 25, 14, 28] });
    p("Ar prašyta paaiškinti: " + (svarus(d.paaiskinimai) ? beTasko(d.paaiskinimai) : pild ? "nenurodyta" : "____ (data, klausimas, atsakymas)") + ".");
    p("Išvada: " + (ISVADOS[d.isvada] ? ISVADOS[d.isvada].toLocaleLowerCase("lt") + ". " + isvada(d) : "____ (lygiavertis, nelygiavertis, prašyti paaiškinti). Kodėl: ____"));
    p(zenklas ? "Lyginama tik su savybėmis, nurodytomis pirkimo dokumentuose."
      : "Lygiavertiškumą lemia dokumento turinys. Vertinant naujų reikalavimų pridėti negalima, o atmetant nurodoma, kodėl kiekvienas dokumentas nelygiavertis (" + LAT + ", 30-31, 43-45, 48 p.).");
    B.push({ t: "ps", eilutes: ["Vertino (vardas, pavardė, data)  ____________________________________"] });
    return { priedas: root.GP_EKSPORTAS ? root.GP_EKSPORTAS.siandien() : "", pavadinimas: "LYGIAVERTIŠKUMO VERTINIMO LAPAS", pirkimas: svarus(d.pirkimas), blokai: B };
  }
  function lapoWord(d) {
    if (!root.GP_VERTINIMO_PRIEDAS) return Promise.reject(new Error("Word lapo failas neįkeltas"));
    return root.GP_VERTINIMO_PRIEDAS.docx(lapoTurinys(d), { gulscias: true, pastaba: "Vidaus dokumentas: atsakymus ir išvadą rašo žmogus." });
  }
  function lapoVardas(d) {
    return root.GP_EKSPORTAS.failoVardas({ numeris: d.numeris, dokumentas: "Lygiavertiskumo-lapas" + (svarus(d.zodis) ? "-" + svarus(d.zodis) : ""), pavadinimas: d.pirkimas, pletinys: "docx" });
  }
  /* Word lapo atsisiuntimas su eiga ir klaida toje pačioje vietoje (GP_BUSENA) */
  function atsisiuskLapa(vieta, d) {
    var vardas = lapoVardas(d);
    return root.GP_BUSENA.vykdyk(vieta, { tipas: "eiga", tekstas: "Rengiamas vertinimo lapas...", klaidosPriesdelis: "Vertinimo lapo parengti nepavyko",
      kartoti: function () { return atsisiuskLapa(vieta, d); }, sekme: "Vertinimo lapas parengtas: " + vardas,
      veiksmas: function () {
        return lapoWord(d).then(function (blob) {
          var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = vardas; a.click();
          setTimeout(function () { URL.revokeObjectURL(a.href); }, 8000);
        });
      } });
  }

  /* ---------- Kortelė ---------- */

  var B = {}, nust = {};
  function nustatyk(o) { for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) nust[k] = o[k]; return this; }
  function bus(raktas, o) {
    if (B[raktas] && !B[raktas].zodisZmogaus && o && o.zodis != null) B[raktas].zodis = o.zodis;   // pakeitus reikalavimą - ir dokumentas, jei žmogus jo neperrašė
    if (!B[raktas]) B[raktas] = { rusis: (o && o.rusis) || "dokumentas", zodis: (o && o.zodis) || "", kas: "", irodymai: [], kita: "", kodel: "", atvertas: !!(o && o.atvertas), irasyta: false };
    return B[raktas];
  }
  function isvalyk() { B = {}; }

  var ZYMOS = { be: "„arba lygiavertis“ nenurodyta", neaprasyta: "nepasakyta, kas lygiavertis", aprasyta: "aprašyta" };

  function siulymoHtml(raktas) {
    var s = B[raktas], r = sakinys(s), R = RUSYS[s.rusis], h = "";
    if (r.klaidos.length) {
      // kol nieko neįrašyta - ne klaidų sąrašas, o kas bus
      var pradeta = eilutes(s.kas).length || s.irodymai.length || svarus(s.kita);
      h = pradeta ? '<ul class="lyg-klaidos">' + r.klaidos.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" : '<p class="lyg-uzuomina">Atsakius čia atsiras siūlomas sakinys.</p>';
    } else {
      h = '<p class="lyg-siul"><span class="lyg-zyma">' + (s.irasyta ? "Patvirtinta" : "Siūloma (nepatvirtinta)") + "</span></p>" +
        '<p class="lyg-sak">' + esc(s.rusis === "zenklas" ? svarus(s.zodis) + " (arba lygiavertis). " + r.reikalavimas : r.reikalavimas) + '</p><p class="lyg-sak">' + esc(r.irodymas) + "</p>";
    }
    if (r.pastabos.length) h += '<ul class="lyg-pastabos">' + r.pastabos.map(function (x) { return "<li>Patikrinkite: " + esc(x) + "</li>"; }).join("") + "</ul>";
    return h;
  }
  function mygtukai(raktas, o) {
    var s = B[raktas], ok = !sakinys(s).klaidos.length, dis = ok ? "" : " disabled";
    return '<button type="button" class="btn btn-primary btn-sm" data-veiksmas="lygPatvirtinti" data-lyg-raktas="' + esc(raktas) + '"' + dis + ">" + esc((o && o.mygtukas) || s.mygtukas || "Patvirtinti ir įrašyti") + "</button>" +
      '<button type="button" class="btn btn-secondary btn-sm" data-veiksmas="lygKopijuoti" data-lyg-raktas="' + esc(raktas) + '"' + dis + ">Kopijuoti</button>" +
      '<button type="button" class="btn btn-secondary btn-sm" data-veiksmas="lygLapas" data-lyg-raktas="' + esc(raktas) + '"' + dis + ">Vertinimo lapas (Word)</button>";
  }

  /* o: { rusis, zodis, lygis, atmesta, pastaba, mygtukas, atvertas } */
  function blokas(raktas, o) {
    o = o || {};
    stilius();
    var s = bus(raktas, o), R = RUSYS[s.rusis], id = "lyg-" + String(raktas).replace(/[^\w-]/g, "_"), dt = ' data-lyg-raktas="' + esc(raktas) + '"';
    if (o.mygtukas) s.mygtukas = o.mygtukas;
    s.lapui = { reikalavimas: o.reikalavimas || "" };
    var past = [];
    if (o.atmesta) past.push("iš anksto atmetama dokumentų rūšis: „" + o.atmesta + "“ Svarbu turinys, ne forma (" + LAT + ").");
    if (o.pastaba) past.push(o.pastaba);
    return '<details class="lyg"' + (s.atvertas ? " open" : "") + dt + ' data-veiksmas-toggle="lygAtverta"><summary>Lygiavertiškumas' + (o.lygis && ZYMOS[o.lygis] ? ' <span class="lyg-zyma">' + esc(ZYMOS[o.lygis]) + "</span>" : "") + "</summary>" +
      '<div class="lyg-kunas">' +
      (past.length ? '<ul class="lyg-pastabos">' + past.map(function (x) { return "<li>Patikrinkite: " + esc(x) + "</li>"; }).join("") + "</ul>" : "") +
      '<label class="lyg-l" for="' + id + '-zodis">' + esc(R.zodis) + "</label>" + (o.zodis ? '<p class="lyg-uzuomina">Paimta iš teksto - patikrinkite.</p>' : "") + '<input type="text" autocomplete="off" id="' + id + '-zodis" data-lyg="zodis"' + dt + ' value="' + esc(s.zodis) + '" placeholder="' + esc(R.zodzioPvz) + '" data-veiksmas-input="lygLaukas">' +
      '<label class="lyg-l" for="' + id + '-kas">' + esc(R.kas) + '</label><p class="lyg-uzuomina" id="' + id + '-u">' + esc(R.kasUzuomina) + '</p><textarea rows="3" id="' + id + '-kas" aria-describedby="' + id + '-u" data-lyg="kas"' + dt + ' placeholder="' + esc(R.kasPvz) + '" data-veiksmas-input="lygLaukas">' + esc(s.kas) + "</textarea>" +
      '<fieldset class="lyg-f"><legend class="lyg-l">Kokie įrodymai tinka?</legend>' + R.irodymai.map(function (x) {
        return '<label class="lyg-c"><input type="checkbox" data-lyg="irodymas" value="' + esc(x[0]) + '"' + dt + (s.irodymai.indexOf(x[0]) >= 0 ? " checked" : "") + ' data-veiksmas-change="lygLaukas"> <span>' + esc(x[1]) + "</span></label>";
      }).join("") + '<label class="lyg-l" for="' + id + '-kita">Kitas įrodymas (jei yra)</label><input type="text" autocomplete="off" id="' + id + '-kita" data-lyg="kita"' + dt + ' value="' + esc(s.kita) + '" data-veiksmas-input="lygLaukas"></fieldset>' +
      (s.rusis === "zenklas" ? '<label class="lyg-l" for="' + id + '-kodel">Kodėl negalima aprašyti be šio pavadinimo?</label><p class="lyg-uzuomina">Į specifikaciją neįrašoma - tik į vertinimo lapą.</p><input type="text" autocomplete="off" id="' + id + '-kodel" data-lyg="kodel"' + dt + ' value="' + esc(s.kodel) + '" data-veiksmas-input="lygLaukas">' : "") +
      '<div class="lyg-siulymas" data-lyg-siulymas="' + esc(raktas) + '">' + siulymoHtml(raktas) + "</div>" +
      '<div class="lyg-m" data-lyg-m="' + esc(raktas) + '">' + mygtukai(raktas, o) + '</div><div class="lyg-b" data-lyg-b="' + esc(raktas) + '"></div></div></details>';
  }
  function rask(attr, raktas) {
    return Array.prototype.filter.call(document.querySelectorAll("[" + attr + "]"), function (x) { return x.getAttribute(attr) === raktas; });
  }
  function atnaujink(raktas) {
    rask("data-lyg-siulymas", raktas).forEach(function (el) { el.innerHTML = siulymoHtml(raktas); });
    var ok = !sakinys(B[raktas]).klaidos.length;
    rask("data-lyg-m", raktas).forEach(function (el) { Array.prototype.forEach.call(el.querySelectorAll("button"), function (b) { b.disabled = !ok; }); });
  }
  function lapoDuomenys(raktas) {
    var s = B[raktas], r = sakinys(s), x = nust.lapas ? nust.lapas(raktas) || {} : {};
    return Object.assign({ rusis: s.rusis, zodis: s.zodis, kas: s.kas, kodel: s.kodel, irodymas: r.irodymas, reikalavimas: (s.lapui || {}).reikalavimas }, x);
  }

  var VEIKSMAI = {
    lygAtverta: function (el) { var s = B[el.getAttribute("data-lyg-raktas")]; if (s) s.atvertas = el.open; },
    lygLaukas: function (el) {
      var k = el.getAttribute("data-lyg-raktas"), s = B[k], f = el.getAttribute("data-lyg");
      if (!s) return;
      if (f === "irodymas") { s.irodymai = s.irodymai.filter(function (x) { return x !== el.value; }); if (el.checked) s.irodymai.push(el.value); }
      else { s[f] = el.value; if (f === "zodis") s.zodisZmogaus = true; }
      s.irasyta = false;
      atnaujink(k);
    },
    lygPatvirtinti: function (el) {
      var k = el.getAttribute("data-lyg-raktas"), s = B[k], r = s && sakinys(s);
      if (!r || r.klaidos.length || !nust.patvirtinus) return;
      s.irasyta = true; s.atvertas = false;
      if (nust.patvirtinus(k, Object.assign({ zodis: svarus(s.zodis), rusis: s.rusis }, r)) === false) { s.irasyta = false; s.atvertas = true; }
    },
    lygKopijuoti: function (el) {
      var s = B[el.getAttribute("data-lyg-raktas")], r = s && sakinys(s);
      if (r && !r.klaidos.length && root.GP_KOPIJA) root.GP_KOPIJA.kopijuok((s.rusis === "zenklas" ? svarus(s.zodis) + " (arba lygiavertis). " : "") + r.reikalavimas + "\n" + r.irodymas, { sekme: "Sakinys nukopijuotas" });
    },
    lygLapas: function (el) {
      var k = el.getAttribute("data-lyg-raktas"), v = rask("data-lyg-b", k)[0];
      if (B[k] && v && !sakinys(B[k]).klaidos.length) return void atsisiuskLapa(v, lapoDuomenys(k));
    }
  };

  function stilius() {
    if (!document.head || document.getElementById("gp-lyg-stilius")) return;
    var el = document.createElement("style"); el.id = "gp-lyg-stilius";
    el.textContent = ".lyg{margin:10px 0 0;padding:0;border:1px solid var(--color-graphite-15,#E3E6EA);border-radius:8px;background:#fff}" +
      ".lyg>summary{cursor:pointer;padding:8px 12px;font-size:14px;font-weight:600;line-height:1.4}" +
      ".lyg-zyma{display:inline-block;font-size:12px;font-weight:600;padding:1px 8px;border-radius:999px;background:var(--color-graphite-15,#EDEFF2);color:var(--color-graphite,#2E3641)}" +
      ".lyg-kunas{padding:0 12px 12px;font-size:14px;line-height:1.45;min-width:0}" +
      ".lyg-l{display:block;font-size:14px;font-weight:600;margin:10px 0 4px;padding:0}" +
      ".lyg-uzuomina{font-size:13px;color:var(--color-graphite-50-strong,#5B6470);margin:0 0 4px}" +
      ".lyg input[type=text],.lyg textarea,.lyg select{display:block;width:100%;max-width:100%;box-sizing:border-box;font:inherit;font-size:14px;padding:8px 10px;border:1px solid var(--color-graphite-30,#8A929C);border-radius:8px;background:#fff;color:inherit}" +
      ".lyg textarea{resize:vertical}.lyg-f{border:0;margin:10px 0 0;padding:0;min-width:0}.lyg-f>legend{margin:0}" +
      ".lyg-c{display:flex;gap:8px;align-items:flex-start;padding:4px 0;font-size:14px;font-weight:400;cursor:pointer}.lyg-c input{flex:none;margin:3px 0 0;width:auto}" +
      ".lyg-siulymas{margin-top:12px}.lyg-siul{margin:0 0 4px}.lyg-sak{margin:0 0 6px;padding:8px 10px;background:var(--color-mint-10,#F3F8F5);border-radius:8px;overflow-wrap:anywhere}" +
      ".lyg-eil{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr));gap:6px;padding:8px 0;border-top:1px solid var(--color-graphite-15,#E3E6EA)}.lyg-eil:first-child{border-top:0}" +
      ".lyg-klaidos,.lyg-pastabos{margin:6px 0;padding-left:20px;font-size:13px}.lyg-m{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.lyg-b:empty{display:none}.lyg-b{margin-top:8px}";
    document.head.appendChild(el);
  }

  if (root.GP_IVYKIAI) root.GP_IVYKIAI.veiksmai(VEIKSMAI);
  root.GP_LYGIAVERTIS = { RUSYS: RUSYS, ATITINKA: ATITINKA, ISVADOS: ISVADOS, eilutes: eilutes, busena: busena, beSavo: beSavo, sakinys: sakinys, pilnasPavadinimas: pilnasPavadinimas, iTeksta: iTeksta,
    lapoPatikra: lapoPatikra, isvada: isvada, lapoTurinys: lapoTurinys, lapoWord: lapoWord, lapoVardas: lapoVardas, atsisiuskLapa: atsisiuskLapa,
    blokas: blokas, stilius: stilius, nustatyk: nustatyk, isvalyk: isvalyk, bus: bus, VEIKSMAI: VEIKSMAI };
})(typeof window !== "undefined" ? window : this);
