/* ============================================================================
 * G-Procure  PP-plan/vertes-pagrindimas-ui.js - vertės pagrindimo lapo sąsaja (2026-12-08)
 * Skaičiavimas, tekstai ir Word - PP-plan/vertes-pagrindimas.js (GP_VERTES); čia tik forma: laukai -> lapas -> skaičiavimas -> rodymas.
 * Pastovūs laukai piešiami vieną kartą (įkeliant lapą), sąrašai (bazės, rodikliai, pasirinkimai) - pridedant ar šalinant, rezultatas - po
 * kiekvieno pakeitimo; rašomo lauko niekas neperpiešia, todėl žymeklis nedingsta. Lapas įrašomas į naršyklę po kiekvieno pakeitimo (po 300 ms).
 * Adresas #kortele=<id> - atverti kortelės lapą (nuoroda iš kortelių puslapio).
 * Skaičių laukai (data-t) tikrinami GP_VERTES.tikrink: neatpažinta reikšmė lieka lauke su klaida (NETINKAMI), į lapą neįrašoma ir neleidžia
 * užfiksuoti vertės (lapo bandymas 2026-12-08: „130.000“ tyliai tapdavo 130).
 * Lapų be kortelės gali būti keli (sąraše „Lapai be kortelės“, „+ Naujas lapas be kortelės“); lapą galima priskirti kortelei, jei ji dar neturi
 * užpildyto lapo; ištrinti galima tik lapą be kortelės. Įstatymas siūlomas pagal vykdytoją („Siūloma (nepatvirtinta)“ ir „Patvirtinti“).
 * „?“ paaiškinimai - shared/paaiskinimas.js (PAAISK). Naudotojo „Darykime B11, B10 ir B6, tada B9“ (2026-12-08).
 * ========================================================================== */
;(function (global) {
  "use strict";
  var doc = global.document, V = global.GP_VERTES, K = global.GP_KORTELE, B = global.GP_BUSENA;
  if (!doc || !V) return;
  /* C5 (2026-12-09): sąsaja lietuviškai arba angliškai - kalba GP_VERTES.kalba(), tekstai tr(lt, en) */
  var tr = V.tr, LANG_RAKTAS = "ppplan.lang";
  function en() { return V.kalba() === "en"; }
  // pradinė kalba: ?lang=, rankinis pasirinkimas (ppplan.lang), kitaip lankytojas iš Lietuvos - LT, kiti - EN (shared/lang-detect.js)
  // (?saugykla=testine - ir kalbos pasirinkimas tik atmintyje, kaip kortelės ir lapai)
  V.kalba(global.GP_LANG ? global.GP_LANG.detect({ storageKey: LANG_RAKTAS, storage: saugykla() }) : "lt");

  var L = null, ID = V.BE_KORTELES, KORTELES = [], LAPAI = {}, SAUG_KLAIDA = null, rasymas = null, valymas = 0, NETINKAMI = {}, IKLIJUOTA = {};
  var NAUJAS = "__naujas";   // sąrašo „+ Naujas lapas be kortelės“ reikšmė
  function $(id) { return doc.getElementById(id); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function saugykla() { return K && K.saugykla ? K.saugykla() : undefined; }
  function reiksme(v) { return v == null ? "" : typeof v === "number" ? V.sk(v) : v; }
  function eurRodyk(n) { return V.eur(n); }
  function kortele(id) { for (var i = 0; i < KORTELES.length; i++) if (KORTELES[i].id === id) return KORTELES[i]; return null; }

  /* ---------------------------------------------------------------- „?“ paaiškinimai (lapo bandymas: iniciatorius nesuprato sąvokų) */
  var PAAISK = {
    baze: ["Bazė", "Bazė - suma, nuo kurios skaičiuojama vertė: ankstesnės sutarties laimėjusio pasiūlymo kaina, faktinės išlaidos, kiekiai x įkainiai, rinkos konsultacijos kainos ar sąmata. Kiekviena bazė įrašoma su šaltiniu (dokumentu), kad skaičiavimą būtų galima patikrinti."],
    pagrindine: ["Pagrindinė bazė", "Pagrindinė bazė - ta, nuo kurios skaičiuojama numatoma vertė: prie jos pridedamas rezervas ir pasirinkimo galimybės. Kitos bazės rodomos kaip intervalas - jos parodo, ar pagrindinė nėra per maža ar per didelė."],
    intervalas: ["Intervalas", "Intervalas - mažiausia ir didžiausia perskaičiuota bazių suma. Pažymėtos bazės į jį įtraukiamos; neįtraukta bazė (pvz., netinkamas analogas) lieka lape, bet intervalui įtakos neturi."],
    lubos: ["Lubos", "Lubos - ankstesnės sutarties vertė, t. y. didžiausia suma, kurią pagal ją buvo galima išleisti. Ji dažnai didesnė už laimėjusio pasiūlymo kainą, nes į ją įskaičiuotas rezervas. Lapas lubų neperskaičiuoja: parodo jų santykį su kaina (rezervo sprendimui) ir ar pirkimo rūšis keičiasi lyginant su ankstesne sutartimi."],
    rezervas: ["Rezervas", "Rezervas - procentais nuo pagrindinės perskaičiuotos bazės pridedama suma neaiškiam poreikiui (pvz., avariniams darbams, užsakymams pagal poreikį). Jis didina numatomą vertę ir gali lemti pirkimo rūšį, todėl nurodoma priežastis."],
    pasirinkimai: ["Pasirinkimo galimybės", "Pasirinkimo galimybės - sutartyje iš anksto numatyti papildomi pirkiniai, kuriuos galima užsakyti, bet neprivaloma (pvz., papildomų objektų aptarnavimas). Jų vertė įskaičiuojama į numatomą pirkimo vertę. Pratęsimai čia neįrašomi - jie įskaičiuoti į sutarties trukmę."],
    svoris: ["Svoris", "Svoris - kokią kainos dalį lemia rodiklis. Pvz., jei paslaugos kainą 60 % lemia darbo užmokestis, o 40 % - kitos išlaidos, darbo užmokesčio rodikliui įrašoma 60 %, vartotojų kainų - 40 %. Svorių suma - 100 %."],
    prielaida: ["Prielaida", "Prielaida - jūsų pasirinkimas skaičiavime: rezervas, pasirinkimo galimybės ar bazė. Jei be jos vertė būtų kitos pirkimo rūšies, tai parodoma - tokį pasirinkimą verta pagrįsti ypač aiškiai."],
    dalys: ["Pirkimo dalys", "Kai pirkimas skaidomas į dalis (pvz., pagal regionus ar prekių grupes), kiekvienai daliai priskiriamos jos bazės ir pasirinkimo galimybės, rezervas taikomas kiekvienai daliai. Į numatomą pirkimo vertę įskaičiuojamos visos dalys ir pirkimo rūšį lemia visų dalių vertė. Atskiroms mažesnėms dalims įstatymas leidžia kitą tvarką - lapas parodo, kurioms, o sprendžia žmogus."],
    ikainiai: ["Dalyvių įkainiai", "Jei rinkos konsultacijos dalyviai pateikė ne kainą už visą apimtį, o įkainį (pvz., Eur/val.), pažymėkite šį laukelį ir įrašykite bendrą kiekį (pvz., valandų skaičių per sutarties laikotarpį) su jo šaltiniu. Kiekvieno dalyvio kaina = įkainis x kiekis, naudojama mediana."]
  };
  var PAAISK_EN = {
    baze: ["Base", "A base is the amount the value is calculated from: the winning tender price under the previous contract, actual expenditure, quantities x unit prices, prices from a market consultation or a cost estimate. Each base is entered with its source (document) so that the calculation can be checked."],
    pagrindine: ["Main base", "The main base is the one the estimated value is calculated from: the reserve and options are added to it. The other bases are shown as a range - they show whether the main base is too low or too high."],
    intervalas: ["Range", "The range is the lowest and highest recalculated base amount. Ticked bases are included in it; a base that is not included (e.g., an unsuitable comparison) stays on the sheet but does not affect the range."],
    lubos: ["Ceiling", "The ceiling is the value of the previous contract, i.e. the maximum amount that could be spent under it. It is often higher than the winning tender price because it includes a reserve. The sheet does not recalculate the ceiling: it shows its ratio to the price (for the reserve decision) and whether the type of procurement changes compared with the previous contract."],
    rezervas: ["Reserve", "The reserve is an amount added as a percentage of the main recalculated base for uncertain needs (e.g., emergency works, orders as needed). It increases the estimated value and may determine the type of procurement, so the reason is stated."],
    pasirinkimai: ["Options", "Options are additional purchases provided for in the contract in advance that may, but need not, be ordered (e.g., maintenance of additional sites). Their value is included in the estimated procurement value. Extensions are not entered here - they are included in the contract duration."],
    svoris: ["Weight", "The weight is the share of the price driven by the indicator. E.g., if 60% of the service price is driven by wages and 40% by other costs, enter 60% for the wage indicator and 40% for consumer prices. The weights add up to 100%."],
    prielaida: ["Assumption", "An assumption is your choice in the calculation: reserve, options or base. If without it the value would fall into another type of procurement, this is shown - such a choice should be justified especially clearly."],
    dalys: ["Procurement lots", "When a procurement is divided into lots (e.g., by region or product group), each lot gets its own bases and options, and the reserve applies to each lot. All lots are included in the estimated procurement value and the type of procurement depends on the value of all lots. The law allows other procedures for individual smaller lots - the sheet shows which ones, and a person decides."],
    ikainiai: ["Participants' unit prices", "If the market consultation participants gave a unit price (e.g., EUR/h) rather than a price for the full scope, tick this box and enter the total quantity (e.g., hours over the contract period) with its source. Each participant's price = unit price x quantity, the median is used."]
  };
  /* Vertės skaičiavimo metodikos punktai prie sąvokų (2026-12-10, naudotojo „Vertės pagrindimo likučiai“): numeris - tik iš GP_TEISE,
     čia - ką punktas reiškia šiai sąvokai. Registro nėra arba raktas neperskaitomas - eilutė nerodoma (ne išgalvota). */
  var PAAISK_TEISE = {
    baze: ["vvm_duomenys", "vertė nustatoma remiantis skaičiuojamosiomis kainomis, panašių pirkimų praktika, rinkos ir kitais tyrimais; informaciją apie sutartis ir jų faktines vertes verta kaupti.",
      "the value is set on the basis of estimated prices, the practice of similar procurements, market and other research; information on contracts and their actual values should be kept."],
    pasirinkimai: ["vvm_visos_sumos", "į vertę įtraukiamos visos mokėtinos sumos be PVM, įskaitant pasirinkimo ir atnaujinimo galimybes.",
      "the value includes all amounts payable excluding VAT, including options and renewals."],
    prielaida: ["vvm_skaiciavimo_budas", "skaičiavimo būdas pasirenkamas taip, kad būtų taikoma įstatymo nustatyta tvarka: jei dėl pasirinkimo galimybių ar papildomų kiekių riba būtų viršyta, pasirenkamas aukštesnės rūšies pirkimas.",
      "the calculation method is chosen so that the procedure laid down by law applies: if options or additional quantities would exceed a threshold, the higher type of procurement is chosen."]
  };
  function teisesSakinys(raktas, lt, enT) {
    var T = global.GP_TEISE, c = "";
    try { c = T ? T.cit(raktas, null, en() ? "en" : "lt") : ""; } catch (e) { c = ""; }
    return c ? c + ": " + (en() ? enT : lt) : "";
  }
  function paaisk(raktas, id, papildomai) {
    var P = global.GP_PAAISKINIMAS, x = (en() ? PAAISK_EN : PAAISK)[raktas], t = PAAISK_TEISE[raktas];
    if (!P || !x) return "";
    var ts = t ? teisesSakinys(t[0], t[1], t[2]) : "";
    return P.html({ id: id, etikete: x[0], turinys: "<p>" + esc(x[1]) + "</p>" + (papildomai || "") + (ts ? '<p class="vp-pa-teise">' + esc(ts) + "</p>" : "") });
  }

  /* ---------------------------------------------------------------- netinkamos reikšmės */
  function laukoPav(el) {
    var l = el.id && doc.querySelector('label[for="' + el.id + '"]');
    return (el.getAttribute("aria-label") || (l ? l.textContent : "") || tr("Laukas", "Field")).replace(/\s+/g, " ").trim();
  }
  /* Lauko klaidos žyma: aria-invalid ir tekstas po lauku (#<id>-kl) */
  function zymek(el) {
    if (!el || !el.id) return;
    var n = NETINKAMI[el.id], kl = $(el.id + "-kl");
    if (n) {
      el.setAttribute("aria-invalid", "true");
      if (!kl) { kl = doc.createElement("span"); kl.id = el.id + "-kl"; kl.className = "vp-klaida"; el.insertAdjacentElement("afterend", kl); }
      kl.textContent = n.klaida;
      el.setAttribute("aria-describedby", kl.id);
    } else {
      el.removeAttribute("aria-invalid");
      if (kl) kl.remove();
      if (el.getAttribute("aria-describedby") === el.id + "-kl") el.removeAttribute("aria-describedby");
    }
  }
  /* Perpiešus - netinkamas tekstas grąžinamas į lauką; nebeegzistuojančių laukų įrašai išmetami */
  function grazinkNetinkamus() {
    Object.keys(NETINKAMI).forEach(function (id) {
      var el = $(id);
      if (!el) { delete NETINKAMI[id]; return; }
      el.value = NETINKAMI[id].tekstas; zymek(el);
    });
  }
  /* Lauko reikšmė pagal jo rūšį (data-t): -> skaičius, mėnuo, null (tuščias ar neatpažintas) */
  function skaitykLauka(el) {
    var t = el.getAttribute("data-t");
    if (!t) return el.value;
    var r = V.tikrink(t, el.value);
    if (r.klaida) NETINKAMI[el.id] = { tekstas: el.value, klaida: r.klaida, pav: laukoPav(el) };
    else delete NETINKAMI[el.id];
    zymek(el);
    return r.v;
  }
  /* Ko trūksta: neatpažintos reikšmės + GP_VERTES.trukumai */
  function visiTrukumai(s) {
    var n = Object.keys(NETINKAMI).filter(function (id) { return $(id); }).map(function (id) {
      return { id: "netinkamas-" + id, tekstas: NETINKAMI[id].pav + ": " + NETINKAMI[id].klaida, laukas: id };
    });
    return n.concat(V.trukumai(L, s));
  }

  /* ---------------------------------------------------------------- įkėlimas */
  /* Kortelių sąrašas (įkeliant ir grįžus į skirtuką - kortelė galėjo būti sukurta ar pakeista kitame). -> false, jei neperskaitomas */
  function korteles() {
    var kr = K ? K.aktyvios({ saugykla: saugykla() }) : { busena: "neprieinama", korteles: [] };
    KORTELES = kr.korteles || [];
    pieskSarasa();
    if (kr.busena === "sugadinta" || kr.busena === "neprieinama") {
      B.rodyk($("vpKorteleKlaida"), { tipas: "nezinoma", tekstas: global.GP_SAUGYKLA.pranesimas(kr.r, tr("Pirkimų kortelės", "Procurement cards")) });
      return false;
    }
    return true;
  }
  function kortelesPav(k) { return (k.numeris ? k.numeris + " - " : "") + (k.pavadinimas || tr("Be pavadinimo", "Untitled")); }
  /* Lapai be kortelės: išsaugoti ir dabar atvertas (dar neišsaugotas), naujausi viršuje */
  function laisviLapai() {
    var ids = Object.keys(LAPAI).filter(V.laisvas);
    if (V.laisvas(ID) && ids.indexOf(ID) < 0) ids.push(ID);
    return ids.sort(function (a, b) { return String((LAPAI[b] || {}).atnaujinta || "9") < String((LAPAI[a] || {}).atnaujinta || "9") ? -1 : 1; });
  }
  function lapoPav(id) {
    var x = id === ID && L ? L : LAPAI[id], P = x ? x.pirkimas : {};
    return (P.numeris ? P.numeris + " - " : "") + (P.pavadinimas || tr("Lapas be pavadinimo", "Untitled sheet")) + (LAPAI[id] && LAPAI[id].atnaujinta ? " (" + V.data(LAPAI[id].atnaujinta) + ")" : tr(" (neišsaugotas)", " (not saved)"));
  }
  /* Sąrašas „Pirkimo kortelė arba lapas“: kortelės, lapai be kortelės ir „+ Naujas lapas be kortelės“ */
  function pieskSarasa() {
    var sel = $("vpKortele");
    sel.innerHTML = "";
    function grupe(pav, sar, tekstas) {
      if (!sar.length) return;
      var g = doc.createElement("optgroup"); g.label = pav;
      sar.forEach(function (x) { var o = doc.createElement("option"); o.value = x; o.textContent = tekstas(x); g.appendChild(o); });
      sel.appendChild(g);
    }
    grupe(tr("Pirkimų kortelės", "Procurement cards"), KORTELES.map(function (k) { return k.id; }), function (id) { return kortelesPav(kortele(id)); });
    grupe(tr("Lapai be kortelės", "Sheets without a card"), laisviLapai(), lapoPav);
    var n = doc.createElement("option"); n.value = NAUJAS; n.textContent = tr("+ Naujas lapas be kortelės", "+ New sheet without a card"); sel.appendChild(n);
    sel.value = ID;
    var p = $("vpPriskirtiKortele");
    if (p) {
      var buvo = p.value;
      p.innerHTML = '<option value="">' + tr("Pasirinkite kortelę", "Choose a card") + "</option>" + KORTELES.map(function (k) {
        return '<option value="' + esc(k.id) + '">' + esc(kortelesPav(k)) + (LAPAI[k.id] && !V.arTuscias(LAPAI[k.id]) ? tr(" (jau turi lapą)", " (already has a sheet)") : "") + "</option>";
      }).join("");
      if (kortele(buvo)) p.value = buvo;
    }
  }
  /* Atveriant be adreso - paskutinis keistas lapas be kortelės, jei jo nėra - naujas */
  function numatytasLaisvas() {
    var ids = Object.keys(LAPAI).filter(V.laisvas).sort(function (a, b) { return String(LAPAI[b].atnaujinta || "") < String(LAPAI[a].atnaujinta || "") ? -1 : 1; });
    return ids[0] || V.naujasLaisvas();
  }
  function vykdytojai() {
    var sel = $("vpVykdytojas"), G = global.GP_ORG;
    if (sel && sel.options.length > 1) { [].forEach.call(sel.options, function (o) { if (o.value === V.KITA_ORG) o.textContent = tr("Kita organizacija", "Other organisation"); }); return; }
    if (!sel) return;
    (G ? G.ORGANIZACIJOS : []).forEach(function (o) {
      var x = doc.createElement("option"); x.value = o.id; x.textContent = o.pavadinimas; sel.appendChild(x);
    });
    var k = doc.createElement("option"); k.value = V.KITA_ORG; k.textContent = tr("Kita organizacija", "Other organisation"); sel.appendChild(k);
  }
  function pradek() {
    vykdytojai(); statiniaiPaaiskinimai();
    var r = V.skaityk({ saugykla: saugykla() });
    LAPAI = r.lapai;
    if (r.busena === "sugadinta" || r.busena === "neprieinama") { SAUG_KLAIDA = r.r; saugKlaida(); }
    korteles();
    var m = /^#kortele=(.+)$/.exec(global.location.hash || ""), id = "";
    if (m) { try { id = decodeURIComponent(m[1]); } catch (e) { id = ""; } }
    if (id && !kortele(id)) {
      B.rodyk($("vpKorteleKlaida"), { tipas: "klaida", tekstas: tr("Nuorodoje nurodytos kortelės šioje naršyklėje nėra (gal ji archyvuota ar ištrinta) - pasirinkite kortelę sąraše.", "The card in the link is not in this browser (it may have been archived or deleted) - choose a card in the list.") });
      id = "";
    }
    ikelk(id || numatytasLaisvas());
  }
  function saugKlaida() {
    if (SAUG_KLAIDA) B.rodyk($("vpSaugykla"), { tipas: "nezinoma", tekstas: global.GP_SAUGYKLA.pranesimas(SAUG_KLAIDA, tr("Vertės pagrindimo lapai", "Value justification sheets")) +
      tr(" Pakeitimai nebus išsaugoti, kol įrašas neperskaitomas.", " Changes will not be saved while the record cannot be read.") });
  }
  /* „?“ prie pastovių antraščių ir laukų (2 skyriaus bazė, rezervas, pasirinkimo galimybės) */
  function statiniaiPaaiskinimai() {
    [].forEach.call(doc.querySelectorAll("[data-vp-pa]"), function (el) { el.innerHTML = paaisk(el.getAttribute("data-vp-pa"), "vpPa-" + el.getAttribute("data-vp-pa")); });
    // 6 skyrius: kada vertė fiksuojama (metodikos punktas - registro raktas vvm_uzfiksuoti, numeris - iš GP_TEISE)
    var f = $("vpFiksTeise");
    if (f) {
      var ts = teisesSakinys("vvm_uzfiksuoti", "preliminari vertė apskaičiuojama rengiant pirkimų planą, o prieš pirkimo procedūros pradžią patikslinama ir užfiksuojama (pvz., pirkimo paraiškoje). Jei ji skiriasi nuo pirkimų plane numatytos, įvertinkite, ar reikia koreguoti planą.",
        "the preliminary value is calculated when preparing the procurement plan and is refined and recorded before the procurement procedure starts (e.g., in the procurement request). If it differs from the value in the procurement plan, consider whether the plan needs to be corrected.");
      f.textContent = ts; f.hidden = !ts;
    }
  }

  function ikelk(id) {
    ID = id;
    NETINKAMI = {}; IKLIJUOTA = {};
    var k = kortele(id);
    L = LAPAI[id] ? V.forma(LAPAI[id]) : V.tuscias({ kortele: k ? id : "", pirkimas: k ? V.isKorteles(k) : {} });
    if (k) V.papildyk(L.pirkimas, k);   // kortelės faktai pildo tik tuščius lapo laukus; skirtumai rodomi (kortelesSkirtumai)
    if (k && V.papildykDalis(L, k)) L.galutine.patvirtinta = "";   // kortelės dalys - į lapą be dalių; bazės lieka nepriskirtos (trūkumai), vertė fiksuojama iš naujo
    V.siulykRezima(L.pirkimas);        // įstatymas pagal vykdytoją - tik siūlomas
    L = V.forma(L);
    pieskSarasa();
    pieskVisa();
  }

  function korteleInfo() {
    var k = kortele(ID), el = $("vpKorteleInfo"), lv = V.laisvas(ID);
    $("vpPriskirtiBlokas").hidden = !(lv && KORTELES.length);
    if (!k) {
      el.textContent = lv ? tr("Lapas be kortelės saugomas tik šioje naršyklėje; vertės į kortelę įrašyti negalima. ", "A sheet without a card is stored only in this browser; the value cannot be written to a card. ") +
        (KORTELES.length ? tr("Kad būtų galima, priskirkite lapą kortelei.", "To do so, assign the sheet to a card.") :
        tr("Kad būtų galima, sukurkite pirkimo kortelę („Pirkimų kortelės“) ir priskirkite jai šį lapą.", "To do so, create a procurement card (“Procurement cards”) and assign this sheet to it.")) : "";
    }
    else {
      var t = tr("Kortelėje dabar: ", "On the card now: ") + (k.verte > 0 ? eurRodyk(k.verte) + tr(" be PVM", " excl. VAT") : tr("vertė neįrašyta", "no value entered"));
      if (k.verte > 0 && k.kilme && k.kilme.verte) t += " (" + K.kilmesTekstas(k.kilme.verte, V.kalba()) + ")";
      el.textContent = t + ".";
    }
    kortelesSkirtumai();
    if (PANASIOS) PANASIOS.perpiesk();
  }
  /* Kortelėje pažymėtos panašios sutartys (2027-01-01, shared/panasios-sutartys.js). Savo ankstesnė sutartis viena paspaudimu tampa baze: šaltinis ir
     paskelbta vertė (lubos). Laimėjusio pasiūlymo kaina, kainų mėnuo ir laikotarpis lieka tušti - viešuose duomenyse jų nėra. */
  var PANASIOS = null;
  function panasiosSaltinis(x) { return (x.nr ? tr("Sutartis Nr. ", "Contract No. ") + x.nr : tr("Sutartis „", "Contract “") + x.pav.slice(0, 120) + tr("“", "”")) + (x.sudaryta ? ", " + x.sudaryta : "") + tr(" (viešai paskelbta)", " (published)"); }
  function panasiaIBaze(x) {
    var salt = panasiosSaltinis(x), yra = L.bazes.filter(function (b) { return b.saltinis === salt; })[0], V2 = global.GP_VIESOS_SUTARTYS;
    if (!yra) {
      var k = !x.abejotina && V2 ? V2.kainaIsViesos(x.verte) : null, b = { id: V.naujasId("b"), tipas: "pasiulymas", apimtis: V.TIPAI.pasiulymas.apimtis, itraukti: true, eilutes: [], kainos: [], saltinis: salt };
      if (k) { b.lubos = x.verte; b.lubosSuPvm = /^su/.test(k.kaip); }
      L.bazes.push(b);
      if (L.bazes.length === 2) L.pagrindine = "";
      L = V.forma(L); pieskBazes(); pieskDedamasias(); pakeista();
      yra = L.bazes[L.bazes.length - 1];
    }
    fokusuok("vpB-" + yra.id + "-suma");
  }
  /* Lapo ir kortelės skirtumai (lapo bandymas: lapas neatnaujindavo trukmės ir objekto, kai kortelė pakeista) */
  function skirtumai() { var k = kortele(ID); return k ? V.kortelesSkirtumai(L, k) : []; }
  function kortelesSkirtumai() {
    var el = $("vpKortelesSkirtumai"), sk = skirtumai();
    if (!sk.length) { el.hidden = true; el.innerHTML = ""; return; }
    el.hidden = false;
    el.innerHTML = "<strong>" + tr("Lapo ir kortelės duomenys skiriasi:", "The sheet and card data differ:") + "</strong><ul>" + sk.map(function (x) {
      return "<li>" + esc(x.pav.charAt(0).toUpperCase() + x.pav.slice(1)) + tr(": lape - ", ": on the sheet - ") + esc(x.lape) + tr(", kortelėje - ", ", on the card - ") + esc(x.kortele) + "</li>";
    }).join("") + "</ul>" + (sk.some(function (x) { return x.verte; }) ? "<p>" + tr("Kol taikomas įstatymas, objekto rūšis, trukmė ar pirkimo dalys skiriasi, vertės į kortelę įrašyti negalima.",
      "While the applicable law, type of object, duration or lots differ, the value cannot be written to the card.") + "</p>" : "") +
      '<div class="vp-mygtukai"><button type="button" class="btn btn--mazas" id="vpImtiIsKorteles" data-veiksmas="vpImtiIsKorteles">' + tr("Imti iš kortelės", "Take from the card") + "</button>" +
      '<span class="vp-uzuomina">' + tr("Arba pakeiskite kortelę pirkimų kortelių puslapyje.", "Or change the card on the procurement cards page.") + "</span></div>";
  }

  /* ---------------------------------------------------------------- piešimas */
  function kelias(p) { var a = p.split("."); return { o: a.length > 1 ? L[a[0]] : L, f: a[a.length - 1] }; }
  function pieskVisa() {
    [].forEach.call(doc.querySelectorAll("[data-vp]"), function (el) {
      var k = kelias(el.getAttribute("data-vp")); el.value = reiksme(k.o[k.f]); zymek(el);
    });
    $("vpIndeksasTaikyti").checked = L.indeksas.budas === "taikyti";
    $("vpIndeksasNetaikyti").checked = L.indeksas.budas === "netaikyti";
    korteleInfo(); vykdytojoLaukas(); rezimoZyme();
    $("vpIsvalyti").textContent = isvalymoTekstas();
    pieskDalis(); pieskBazes(); pieskDedamasias(); pieskPasirinkimus(); pieskGalutines(); pieskRezultata();
  }
  function vykdytojoLaukas() { $("vpVykdytojoPavLaukas").hidden = L.pirkimas.vykdytojas !== V.KITA_ORG; }
  function isvalymoTekstas() { return V.laisvas(ID) ? tr("Ištrinti lapą", "Delete sheet") : tr("Pradėti iš naujo", "Start over"); }
  /* Įstatymas: siūlomas pagal vykdytoją - žyma ir „Patvirtinti“; žmogaus pasirinktas skiriasi nuo įprasto organizacijai - faktas */
  function rezimoZyme() {
    var P = L.pirkimas, org = V.vykdytojoPav(P), tip = V.siulomasRezimas(P.vykdytojas), pav = en() ? { PI: "the Utilities Procurement Law", VPI: "the Public Procurement Law" } : { PI: "PĮ", VPI: "VPĮ" };
    $("vpRezimas").value = P.rezimas;
    $("vpRezimasSiuloma").hidden = !P.rezimasSiuloma;
    $("vpRezimasPastaba").textContent = P.rezimasSiuloma ? org + tr(" paprastai taiko " + pav[tip] + ", bet konkretaus pirkimo įstatymą lemia skelbimas ir pirkimo dokumentai.",
      " usually applies " + pav[tip] + ", but the law of a specific procurement is set by the notice and the procurement documents.") :
      P.rezimas && tip && tip !== P.rezimas ? org + tr(" paprastai taiko " + pav[tip] + ", lape pasirinktas " + pav[P.rezimas] + " - patikrinkite pagal skelbimą ir pirkimo dokumentus.",
        " usually applies " + pav[tip] + "; the sheet uses " + pav[P.rezimas] + " - check against the notice and the procurement documents.") : "";
  }

  function laukas(id, et, html, platus, uzuomina, pa) {
    var lb = '<label for="' + id + '">' + esc(et) + "</label>";
    return '<div class="vp-laukas' + (platus ? " vp-laukas--platus" : "") + '">' + (pa ? '<span class="vp-et-eile">' + lb + pa + "</span>" : lb) + html +
      (uzuomina ? '<span class="vp-uzuomina">' + esc(uzuomina) + "</span>" : "") + "</div>";
  }
  /* t - lauko rūšis GP_VERTES.tikrink (suma, kiekis, men1, men0, proc, proc0, apimtis, svoris, menuo); be jos - tekstas */
  function ivestis(id, attr, v, pvz, t) {
    return '<input id="' + id + '" type="' + (t === "menuo" ? "month" : "text") + '"' + (t && t !== "menuo" ? ' inputmode="' + (/^men/.test(t) ? "numeric" : "decimal") + '"' : "") +
      (t ? ' data-t="' + t + '"' : "") + " " + attr + ' value="' + esc(reiksme(v)) + '" placeholder="' + esc(pvz || "") + '" autocomplete="off">';
  }
  /* C4: lentelės langelio pavadinimas - matomas tik kortelėse (siaurame rėmelyje); t - jau saugus tekstas */
  function kz(id, t) { return '<label class="vp-kz" for="' + id + '">' + t + "</label>"; }
  function zyme(id, attr, tiesa, tekstas) {
    return '<label class="vp-zyme" for="' + id + '"><input type="checkbox" id="' + id + '" ' + attr + (tiesa ? " checked" : "") + "> " + esc(tekstas) + "</label>";
  }

  /* Dalių pasirinkimas (bazei ar pasirinkimo galimybei) */
  function dalisSelect(id, attr, reiksme, et) {
    return '<select id="' + id + '" ' + attr + ' data-f="dalis"' + (et ? ' aria-label="' + esc(et) + '"' : "") + '><option value="">' + tr("Pasirinkite", "Choose") + "</option>" + L.dalys.map(function (d, j) {
      return '<option value="' + esc(d.id) + '"' + (d.id === reiksme ? " selected" : "") + ">" + esc((j + 1) + ". " + (d.pavadinimas || tr("be pavadinimo", "untitled"))) + "</option>"; }).join("") + "</select>";
  }
  function pieskDalis() {
    var h = "";
    L.dalys.forEach(function (d, i) {
      var p = "vpL-" + d.id + "-";
      h += '<div class="vp-laukas" style="margin-top:8px"><label for="' + p + 'pavadinimas">' + tr("Dalis ", "Lot ") + (i + 1) + '</label><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">' +
        ivestis(p + "pavadinimas", 'data-vpl="' + esc(d.id) + '" data-f="pavadinimas" style="flex:1 1 12em"', d.pavadinimas, tr("pvz., Vilniaus regionas", "e.g., Vilnius region")) +
        '<button type="button" class="btn btn--tekstas btn--mazas" data-veiksmas="vpSalintiDali" data-dalis="' + esc(d.id) + '" aria-label="' + tr("Pašalinti dalį ", "Remove lot ") + (i + 1) + '">' + tr("Pašalinti", "Remove") + "</button></div></div>";
    });
    $("vpDalys").innerHTML = h ? '<div class="vp-tinklas vp-tinklas--2">' + h + "</div>" : '<p class="vp-uzuomina" style="margin-top:6px">' + tr("Dalių nėra - vertė skaičiuojama visam pirkimui.", "No lots - the value is calculated for the whole procurement.") + "</p>";
    $("vpPridetiDali").textContent = L.dalys.length ? tr("+ Dalis", "+ Lot") : tr("Skaidyti į dalis", "Divide into lots");
    $("vpPridetiDali").disabled = L.dalys.length >= V.MAX_DALIU;
    grazinkNetinkamus();
  }
  function pieskBazes() {
    var h = "", dal = L.dalys.length > 0, X = tr("Pašalinti", "Remove");
    function kiek(did) { return L.bazes.filter(function (x) { return x.dalis === did; }).length; }
    L.bazes.forEach(function (b, i) {
      var T = V.TIPAI[b.tipas], p = "vpB-" + b.id + "-", a = 'data-vpb="' + esc(b.id) + '"', dl = dal ? L.dalys.filter(function (d) { return d.id === b.dalis; })[0] : null;
      // dalimis pagrindinė renkama dalies viduje; bazė be dalies - dar ne pagrindinė
      var daug = dal ? !!(dl && kiek(dl.id) > 1) : L.bazes.length > 1, pg = dal ? (dl ? dl.pagrindine : "") : L.pagrindine;
      var pagr = dal ? !!dl && (!daug || pg === b.id) : (!daug || pg === b.id);
      h += '<div class="vp-baze' + (pagr ? " vp-baze--pagr" : "") + '" id="vpB-' + esc(b.id) + '">';
      h += '<div class="vp-baze-galva"><h3>' + tr("Bazė ", "Base ") + (i + 1) + ". " + esc(V.tipoPav(b.tipas)) + "</h3>";
      if (daug) h += '<span class="vp-et-eile"><label class="vp-zyme" for="' + p + 'pagr"><input type="radio" id="' + p + 'pagr" name="vpPagr' + (dl ? "-" + esc(dl.id) : "") + '" value="' + esc(b.id) + '"' + (pg === b.id ? " checked" : "") +
        (dl ? ' data-dalis="' + esc(dl.id) + '"' : "") + ' data-veiksmas-change="vpPagrindine"> ' + tr("Pagrindinė", "Main") + "</label>" + paaisk("pagrindine", p + "pagr-pa") + "</span>" +
        '<span class="vp-et-eile">' + zyme(p + "itraukti", a + ' data-f="itraukti"', b.itraukti, tr("Įtraukti į intervalą", "Include in the range")) + paaisk("intervalas", p + "itraukti-pa") + "</span>";
      h += '<button type="button" class="btn btn--tekstas btn--mazas" data-veiksmas="vpSalintiBaze" data-baze="' + esc(b.id) + '" aria-label="' + tr("Pašalinti bazę ", "Remove base ") + (i + 1) + '">' + X + "</button></div>";
      h += '<div class="vp-tinklas">';
      if (dal) h += laukas(p + "dalis", tr("Dalis", "Lot"), dalisSelect(p + "dalis", a, b.dalis));
      h += laukas(p + "saltinis", tr("Šaltinis", "Source"), ivestis(p + "saltinis", a + ' data-f="saltinis"', b.saltinis, V.tipoPvz(b.tipas)), true);
      h += laukas(p + "menuo", tr("Kainų mėnuo", "Price month"), ivestis(p + "menuo", a + ' data-f="menuo"', b.menuo, tr("pvz., 2023-05", "e.g., 2023-05"), "menuo"), false,
        b.tipas === "pasiulymas" ? tr("Pasiūlymo pateikimo mėnuo.", "Month the tender was submitted.") : b.tipas === "islaidos" ? tr("Laikotarpio vidurys ar paskutinių sąskaitų mėnuo.", "Middle of the period or month of the latest invoices.") :
          tr("Kada nustatytos kainos.", "When the prices were set."));
      if (!T.eilutes && !T.kainos) h += laukas(p + "suma", T.lubos ? tr("Laimėjusio pasiūlymo kaina, Eur", "Winning tender price, EUR") : tr("Suma, Eur", "Amount, EUR"), ivestis(p + "suma", a + ' data-f="suma"', b.suma, tr("pvz., 120 000", "e.g., 120 000"), "suma"));
      if (T.laikotarpis) h += laukas(p + "laikotarpisMen", T.kainos && b.ikainiai ? tr("Kokiam laikotarpiui skaičiuotas kiekis, mėn.", "Period the quantity covers, months") : tr("Kokiam laikotarpiui skaičiuota suma, mėn.", "Period the amount covers, months"),
        ivestis(p + "laikotarpisMen", a + ' data-f="laikotarpisMen"', b.laikotarpisMen, tr("pvz., 24", "e.g., 24"), "men1"), false,
        tr("Suma perskaičiuojama visai naujos sutarties trukmei su pratęsimais.", "The amount is recalculated for the full duration of the new contract including extensions."));
      if (T.lubos) h += laukas(p + "lubos", tr("Ankstesnės sutarties vertė (lubos), Eur", "Value of the previous contract (ceiling), EUR"), ivestis(p + "lubos", a + ' data-f="lubos" aria-describedby="' + p + 'lubos-pa"', b.lubos, tr("pvz., 150 000", "e.g., 150 000"), "suma"), false,
        tr("Nebūtina - rezervo sprendimui ir palyginimui su ankstesne sutartimi.", "Optional - for the reserve decision and comparison with the previous contract."), paaisk("lubos", p + "lubos-pa"));
      h += "</div>";
      if (T.eilutes) {
        // C4: siauresniame nei lentelė rėmelyje (telefone) eilutės rodomos kortelėmis - prie kiekvieno lauko jo pavadinimas (.vp-kz, CSS @container)
        var ePoz = tr("Pozicija", "Item"), eKiek = tr("Kiekis", "Quantity"), eIk = tr("Įkainis, Eur", "Unit price, EUR"), eSal = tr("Įkainio šaltinis", "Unit price source"), eMen = tr("Kainų mėnuo", "Price month");
        h += '<div class="vp-remas" id="' + p + 'eilutes" tabindex="-1"><table class="vp-lent vp-lent--eilutes"><caption class="vp-uzuomina" style="text-align:left">' + tr("Kiekiai ir įkainiai", "Quantities and unit prices") +
          '</caption><thead><tr><th scope="col" style="width:30%">' + ePoz + '</th><th scope="col">' + eKiek + '</th><th scope="col">' + eIk + '</th><th scope="col">' + eSal + '</th><th scope="col">' + eMen +
          '</th><th scope="col"><span class="vp-uzuomina">' + tr("Veiksmas", "Action") + "</span></th></tr></thead><tbody>";
        b.eilutes.forEach(function (e, j) {
          var ea = 'data-vpe="' + esc(b.id) + '" data-i="' + j + '"', q = p + "e" + j + "-", n = " " + (j + 1);
          h += '<tr><td class="vp-kp">' + kz(q + "pav", ePoz + n) + ivestis(q + "pav", ea + ' data-f="pav" aria-label="' + ePoz + n + '"', e.pav, tr("pvz., gręžinio priežiūra", "e.g., borehole maintenance")) + "</td><td>" +
            kz(q + "kiekis", eKiek) + ivestis(q + "kiekis", ea + ' data-f="kiekis" aria-label="' + eKiek + n + '"', e.kiekis, tr("pvz., 12", "e.g., 12"), "kiekis") + "</td><td>" +
            kz(q + "ikainis", eIk) + ivestis(q + "ikainis", ea + ' data-f="ikainis" aria-label="' + eIk + n + '"' + (e.nezinomas ? " disabled" : ""), e.ikainis, e.nezinomas ? tr("nežinomas", "unknown") : tr("pvz., 850", "e.g., 850"), "suma") +
            zyme(q + "nezinomas", ea + ' data-f="nezinomas" aria-label="' + tr("Įkainis nežinomas", "Unit price unknown") + n + '"', e.nezinomas, tr("nežinomas", "unknown")) + '</td><td class="vp-kp">' +
            kz(q + "saltinis", eSal) + ivestis(q + "saltinis", ea + ' data-f="saltinis" aria-label="' + eSal + n + '"', e.saltinis, tr("pvz., sutartis Nr. 23-001", "e.g., contract No 23-001")) + '</td><td class="vp-kp">' +
            kz(q + "menuo", eMen) + ivestis(q + "menuo", ea + ' data-f="menuo" aria-label="' + eMen + n + '"', e.menuo, tr("pvz., 2024-03", "e.g., 2024-03"), "menuo") + '</td><td class="vp-kv">' +
            '<button type="button" class="btn btn--tekstas btn--mazas" data-veiksmas="vpSalintiEilute" data-baze="' + esc(b.id) + '" data-i="' + j + '" aria-label="' + tr("Pašalinti eilutę", "Remove line") + n + '">' + X + "</button></td></tr>";
        });
        h += '</tbody></table></div><div class="vp-mygtukai"><button type="button" class="btn btn--mazas" data-veiksmas="vpPridetiEilute" data-baze="' + esc(b.id) + '">' + tr("+ Eilutė", "+ Line") + "</button>" +
          '<button type="button" class="btn btn--mazas" id="' + p + 'nezinomi" data-veiksmas="vpNezinomi" data-baze="' + esc(b.id) + '" hidden>' + tr("Tuščius įkainius pažymėti „nežinomas“", "Mark empty unit prices “unknown”") + "</button></div>" +
          '<p class="vp-uzuomina">' + tr("Iš Excel: nukopijuokite eilutes su stulpeliais pozicija, kiekis, įkainis, įkainio šaltinis, kainų mėnuo ir įklijuokite į pozicijos laukelį - " +
          "trūkstamos eilutės pridedamos. Įkainis „-“ ar „?“ - nežinomas: pozicija lieka sąraše, į sumą neįtraukiama. Kainų mėnuo eilutėje - tik jei skiriasi nuo bazės kainų mėnesio.",
          "From Excel: copy rows with the columns item, quantity, unit price, unit price source, price month and paste them into the item field - " +
          "missing lines are added. Unit price “-” or “?” - unknown: the item stays in the list but is not included in the amount. Price month in a line - only if it differs from the price month of the base.") + "</p>" +
          '<div id="' + p + 'iklijuota"></div>';
      }
      if (T.kainos) {
        // dalyviai pateikė įkainius (pvz., Eur/val.) - kaina = įkainis x bendras kiekis (lapo bandymas: 85 Eur/val. buvo įrašyta kaip kaina)
        var ik = b.ikainiai;
        h += '<div class="vp-mygtukai"><span class="vp-et-eile">' + zyme(p + "ikainiai", a + ' data-f="ikainiai"', ik, tr("Dalyviai pateikė įkainius (pvz., Eur/val.)", "Participants gave unit prices (e.g., EUR/h)")) + paaisk("ikainiai", p + "ikainiai-pa") + "</span></div>";
        if (ik) h += '<div class="vp-tinklas" style="margin-top:8px">' +
          laukas(p + "kiekis", tr("Bendras kiekis", "Total quantity"), ivestis(p + "kiekis", a + ' data-f="kiekis"', b.kiekis, tr("pvz., 4 800", "e.g., 4 800"), "kiekis")) +
          laukas(p + "vienetas", tr("Mato vienetas", "Unit of measure"), ivestis(p + "vienetas", a + ' data-f="vienetas"', b.vienetas, tr("pvz., val.", "e.g., h"))) +
          laukas(p + "kiekioPagrindimas", tr("Iš kur kiekis", "Where the quantity comes from"), ivestis(p + "kiekioPagrindimas", a + ' data-f="kiekioPagrindimas"', b.kiekioPagrindimas,
            tr("pvz., techninė specifikacija: 100 val. per mėnesį, 48 mėn.", "e.g., technical specification: 100 h per month, 48 months")), true) + "</div>";
        // C3: Word priede dalyviai - kodais (GP_VERTES.dalyviuKodai), pavadinimai lieka tik lape; kodus įrašo pieskRezultata (keičiasi rašant)
        // C4: siaurame rėmelyje (telefone) - kortelėmis, kaip kiekių lentelė
        var ikEt = tr("Įkainis, Eur", "Unit price, EUR") + (b.vienetas ? "/" + b.vienetas : ""), kEt = ik ? tr("Kaina už visą kiekį", "Price for the total quantity") : tr("Kaina už visą apimtį, Eur", "Price for the full scope, EUR");
        var kKod = tr("Kodas", "Code"), kDal = tr("Dalyvis", "Participant");
        h += '<div class="vp-remas" id="' + p + 'kainos" tabindex="-1"><table class="vp-lent vp-lent--kainos"><caption class="vp-uzuomina" style="text-align:left">' +
          (ik ? tr("Dalyvių įkainiai (kaina - įkainis x bendras kiekis, naudojama mediana).", "Participants' unit prices (price - unit price x total quantity, the median is used).") :
            tr("Dalyvių preliminarios kainos už visą pirkimo apimtį (naudojama mediana).", "Participants' preliminary prices for the full scope of the procurement (the median is used).")) +
          tr(" Word priede dalyviai nurodomi kodais.", " In the Word annex participants are shown by codes.") + '</caption><thead><tr><th scope="col">' + kKod + '</th><th scope="col">' + kDal + "</th>" +
          (ik ? '<th scope="col">' + esc(ikEt) + '</th>' : "") + '<th scope="col">' + kEt + '</th>' +
          '<th scope="col"><span class="vp-uzuomina">' + tr("Veiksmas", "Action") + "</span></th></tr></thead><tbody>";
        b.kainos.forEach(function (e, j) {
          var ea = 'data-vpk="' + esc(b.id) + '" data-i="' + j + '"', q = p + "k" + j + "-", n = " " + (j + 1);
          h += '<tr><td><span class="vp-kz">' + kKod + '</span><span class="vp-viso" id="' + q + 'kodas">-</span></td><td class="vp-kp">' +
            kz(q + "dalyvis", kDal) + ivestis(q + "dalyvis", ea + ' data-f="dalyvis" aria-label="' + kDal + n + '"', e.dalyvis, tr("pvz., UAB „Alfa“", "e.g., Alfa Ltd")) + "</td>" +
            (ik ? "<td>" + kz(q + "ikainis", esc(ikEt)) + ivestis(q + "ikainis", ea + ' data-f="ikainis" aria-label="' + esc(ikEt) + n + '"', e.ikainis, tr("pvz., 85", "e.g., 85"), "suma") +
              '</td><td><span class="vp-kz">' + kEt + '</span><span class="vp-viso" id="' + q + 'viso">-</span>'
              : '<td class="vp-kp">' + kz(q + "kaina", kEt) + ivestis(q + "kaina", ea + ' data-f="kaina" aria-label="' + kEt + n + '"', e.kaina, tr("pvz., 98 000", "e.g., 98 000"), "suma")) + '</td><td class="vp-kv">' +
            '<button type="button" class="btn btn--tekstas btn--mazas" data-veiksmas="vpSalintiKaina" data-baze="' + esc(b.id) + '" data-i="' + j + '" aria-label="' + tr("Pašalinti dalyvį", "Remove participant") + n + '">' + X + "</button></td></tr>";
        });
        h += '</tbody></table></div><div class="vp-mygtukai"><button type="button" class="btn btn--mazas" data-veiksmas="vpPridetiKaina" data-baze="' + esc(b.id) + '">' + tr("+ Dalyvis", "+ Participant") + "</button></div>";
      }
      h += '<div class="vp-mygtukai">' + zyme(p + "suPvm", a + ' data-f="suPvm"', b.suPvm, T.eilutes || (T.kainos && b.ikainiai) ? tr("Įkainiai su PVM", "Unit prices incl. VAT") : T.kainos ? tr("Kainos su PVM", "Prices incl. VAT") :
          T.lubos ? tr("Kaina su PVM", "Price incl. VAT") : tr("Suma su PVM", "Amount incl. VAT")) +
        (T.lubos ? zyme(p + "lubosSuPvm", a + ' data-f="lubosSuPvm"', b.lubosSuPvm, tr("Lubos su PVM", "Ceiling incl. VAT")) : "") +
        (T.analogas ? zyme(p + "analogas", a + ' data-f="analogas"', b.analogas, tr("Kito objekto sutartis", "Contract for another object")) : "") +
        zyme(p + "apimtis", a + ' data-f="apimtis"', b.apimtis, tr("Perskaičiuoti apimtį", "Adjust the scope")) + "</div>";
      if (b.apimtis) h += '<div class="vp-tinklas vp-tinklas--2" style="margin-top:8px">' +
        laukas(p + "apimtisProc", b.analogas ? tr("Apimties skirtumas nuo kito objekto, %", "Difference in scope from the other object, %") : tr("Apimties pokytis, %", "Change in scope, %"),
          ivestis(p + "apimtisProc", a + ' data-f="apimtisProc"', b.apimtisProc, tr("pvz., 10 arba -5 (0 - nesikeičia)", "e.g., 10 or -5 (0 - no change)"), "apimtis")) +
        laukas(p + "apimtisPriezastis", b.analogas ? tr("Kuo objektai skiriasi ar kodėl palyginami", "How the objects differ or why they are comparable") : tr("Kas keičiasi ir kodėl", "What changes and why"),
          ivestis(p + "apimtisPriezastis", a + ' data-f="apimtisPriezastis"', b.apimtisPriezastis,
          b.analogas ? tr("pvz., panaši pastotė, 2 transformatoriai vietoje 3", "e.g., similar substation, 2 transformers instead of 3") : tr("pvz., prijungti 2 nauji gręžiniai", "e.g., 2 new boreholes connected"))) + "</div>";
      h += '<p class="vp-baze-rez" id="' + p + 'rez"></p></div>';
    });
    if (!L.bazes.length) h = '<p class="vp-uzuomina">' + tr("Bazių dar nėra - pasirinkite, nuo ko skaičiuosite.", "No bases yet - choose what to calculate from.") + "</p>";
    $("vpBaziuSarasas").innerHTML = h;
    grazinkNetinkamus();
    Object.keys(IKLIJUOTA).forEach(rodykIklijuota);
  }

  function pieskDedamasias() {
    var I = L.indeksas, h = "", men = V.baziuMenesiai(L.bazes);
    if (!men.length) men = [""];
    $("vpIndeksasTaip").hidden = I.budas !== "taikyti";
    $("vpIndeksasNe").hidden = I.budas !== "netaikyti";
    if (I.siuloma && I.dedamosios.length) h += '<div class="vp-mygtukai" style="margin-top:12px"><span class="vp-siuloma">' + tr("Siūloma pagal objekto rūšį (nepatvirtinta)", "Suggested by type of object (not confirmed)") + "</span>" +
      '<button type="button" class="btn btn--mazas" data-veiksmas="vpPatvirtintiRodikli">' + tr("Patvirtinti rodiklį", "Confirm indicator") + "</button></div>";
    I.dedamosios.forEach(function (d, i) {
      var p = "vpD-" + d.id + "-", a = 'data-vpd="' + esc(d.id) + '"', r = d.rodiklis === "ranka";
      h += '<div class="vp-ded">';
      h += '<div class="vp-ded-eile">' + laukas(p + "rodiklis", tr("Rodiklis ", "Indicator ") + (i + 1), '<select id="' + p + 'rodiklis" ' + a + ' data-f="rodiklis">' + V.RODIKLIAI.concat(["ranka"]).map(function (x) {
        return '<option value="' + x + '"' + (x === d.rodiklis ? " selected" : "") + ' title="' + esc(V.rodiklioPav(x)) + '">' + esc(V.rodiklioEtikete(x)) + "</option>";
      }).join("") + "</select>");
      h += laukas(p + "svoris", tr("Svoris, %", "Weight, %"), ivestis(p + "svoris", a + ' data-f="svoris" aria-describedby="' + p + 'svoris-pa"', d.svoris, tr("pvz., 100", "e.g., 100"), "svoris"), false, "", paaisk("svoris", p + "svoris-pa"));
      h += '<button type="button" class="btn btn--tekstas btn--mazas" data-veiksmas="vpSalintiDedamaja" data-ded="' + esc(d.id) + '" aria-label="' + tr("Pašalinti rodiklį ", "Remove indicator ") + (i + 1) + '">' + tr("Pašalinti", "Remove") + "</button></div>";
      if (r) {
        h += '<div class="vp-tinklas" style="margin-top:8px">';
        men.forEach(function (m) {
          var id = p + "pokytis-" + (m || "be");
          h += laukas(id, m ? tr("Pokytis nuo " + m + ", %", "Change from " + m + ", %") : men.length > 1 ? tr("Pokytis (bazėms be kainų mėnesio), %", "Change (for bases without a price month), %") : tr("Pokytis, %", "Change, %"),
            ivestis(id, a + ' data-f="pokytis" data-m="' + m + '"', d.pokyciai[m], tr("pvz., 9,5", "e.g., 9.5"), "proc"));
        });
        h += laukas(p + "iki", tr("Pokytis skaičiuotas iki", "Change calculated up to"), ivestis(p + "iki", a + ' data-f="iki"', d.iki, tr("pvz., 2026-06", "e.g., 2026-06"), "menuo"));
        h += laukas(p + "saltinis", tr("Šaltinis", "Source"), ivestis(p + "saltinis", a + ' data-f="saltinis"', d.saltinis, tr("pvz., Eurostat, darbo sąnaudų indeksas, 2023 K2 - 2026 K2", "e.g., Eurostat, labour cost index, 2023 Q2 - 2026 Q2")), true);
        h += "</div>";
      } else if (d.klaida) h += '<p class="vp-ded-klaida">' + esc(V.dedKlaida(d)) + "</p>";
      else h += '<p class="vp-ded-info">' + esc(dedInfo(d)) + "</p>";
      h += "</div>";
    });
    if (!I.dedamosios.length && I.budas === "taikyti") h += '<p class="vp-uzuomina" style="margin-top:12px">' + tr("Rodiklių nėra - pridėkite bent vieną", "No indicators - add at least one") +
      (L.pirkimas.objektas ? "" : tr(" (nurodžius objekto rūšį, rodiklis pasiūlomas)", " (once the type of object is set, an indicator is suggested)")) + ".</p>";
    if (I.budas === "taikyti" && /^paslaugos/.test(L.pirkimas.objektas) && !I.dedamosios.some(function (d) { return /^(vmdu|pki_)/.test(d.rodiklis); }))
      h += '<p class="vp-uzuomina" style="margin-top:8px">' + esc(tr("Paslaugoms, kurių kainą daugiausia lemia darbas, vartotojų kainų indeksas gali neatspindėti darbo užmokesčio pokyčio - galima pridėti rodiklį „" +
        V.rodiklioEtikete("vmdu") + "“ ar paslaugų kainų indeksą ir paskirstyti svorius. Ketvirtiniai rodikliai skelbiami vėliau, todėl jų paskutinis mėnuo būna ankstesnis.",
        "For services whose price is driven mainly by labour, the consumer price index may not reflect the change in wages - you can add the indicator “" +
        V.rodiklioEtikete("vmdu") + "” or a services price index and split the weights. Quarterly indicators are published later, so their latest month is earlier.")) + "</p>";
    var lt = V.laikotarpiuTekstas(L);
    if (lt) h += '<p class="vp-ded-dem">' + esc(lt) + "</p>";
    $("vpDedamosios").innerHTML = h;
    grazinkNetinkamus();
  }
  function dedInfo(d) {
    if (!d.paskutinis) return tr("Reikšmės dar negautos.", "Values not retrieved yet.");
    var men = L.bazes.map(function (b) { return b.menuo; }).filter(function (m, i, a) { return m && a.indexOf(m) === i; }).sort();
    return men.map(function (m) {
      var sm = V.serijosMenuo(d.rodiklis, m), et = m + (sm !== m ? tr(" (ketvirtis iki " + sm + ")", " (quarter up to " + sm + ")") : "");
      return et + ": " + (d.reiksmes[sm] ? V.sk(d.reiksmes[sm]) : sm >= d.paskutinis ? tr("naujesnis už paskutinį gautą", "later than the latest retrieved") : tr("reikšmės nėra - gaukite iš naujo", "no value - retrieve again"));
    }).concat([d.paskutinis + tr(" (paskutinis" + (d.gautaIki ? " iki " + d.gautaIki : " paskelbtas") + ")", " (latest" + (d.gautaIki ? " up to " + d.gautaIki : " published") + ")") + ": " +
      (d.reiksmes[d.paskutinis] ? V.sk(d.reiksmes[d.paskutinis]) : "-")]).join("; ") +
      (d.gauta ? tr(". Gauta ", ". Retrieved ") + V.data(d.gauta) + "." : "");
  }

  function pieskPasirinkimus() {
    var h = "";
    L.pasirinkimai.forEach(function (x, i) {
      var p = "vpP-" + x.id + "-", a = 'data-vpp="' + esc(x.id) + '"';
      h += '<div class="vp-tinklas vp-tinklas--2" style="margin-top:8px;align-items:end">' +
        laukas(p + "apibudinimas", tr("Pasirinkimo galimybė ", "Option ") + (i + 1), ivestis(p + "apibudinimas", a + ' data-f="apibudinimas"', x.apibudinimas, tr("pvz., papildomi 2 gręžiniai antraisiais metais", "e.g., 2 additional boreholes in the second year"))) +
        '<div class="vp-laukas"><label for="' + p + 'suma">' + tr("Suma be PVM, Eur", "Amount excl. VAT, EUR") + '</label><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">' +
        ivestis(p + "suma", a + ' data-f="suma" style="flex:1 1 8em"', x.suma, tr("pvz., 5 000", "e.g., 5 000"), "suma") +
        '<button type="button" class="btn btn--tekstas btn--mazas" data-veiksmas="vpSalintiPasirinkima" data-pas="' + esc(x.id) + '" aria-label="' + tr("Pašalinti pasirinkimo galimybę ", "Remove option ") + (i + 1) + '">' + tr("Pašalinti", "Remove") + "</button></div></div>" +
        (L.dalys.length ? laukas(p + "dalis", tr("Dalis", "Lot"), dalisSelect(p + "dalis", a, x.dalis, tr("Pasirinkimo galimybės " + (i + 1) + " dalis", "Lot of option " + (i + 1)))) : "") + "</div>";
    });
    $("vpPasirinkimai").innerHTML = h || '<p class="vp-uzuomina" style="margin-top:6px">' + tr("Pasirinkimo galimybių nėra.", "No options.") + "</p>";
    grazinkNetinkamus();
  }

  /* 6 skyrius dalimis: kiekvienos dalies numatoma vertė (žmogaus), visa vertė - jų suma */
  function pieskGalutines() {
    var yra = L.dalys.length > 0, h = "";
    $("vpGalutineLaukas").hidden = yra;
    if (!yra) $("vpGalutine").value = reiksme(L.galutine.verte);
    if (yra) h = '<div class="vp-tinklas vp-tinklas--2">' + L.dalys.map(function (d, i) {
      var id = "vpGal-" + d.id;
      return laukas(id, (i + 1) + ". " + (d.pavadinimas || tr("Dalis ", "Lot ") + (i + 1)) + tr(" - vertė be PVM, Eur", " - value excl. VAT, EUR"), ivestis(id, 'data-vpg="' + esc(d.id) + '" aria-describedby="' + id + '-apsk"', L.galutine.dalys[d.id], tr("pvz., 50 000", "e.g., 50 000"), "suma") +
        '<span class="vp-uzuomina" id="' + id + '-apsk"></span>');
    }).join("") + '</div><p class="vp-et" id="vpGalViso" style="margin-top:8px"></p>';
    $("vpGalDalys").innerHTML = h;
    $("vpGalDalys").hidden = !yra;
    grazinkNetinkamus();
  }
  function pieskRezultata() {
    var s = V.skaiciuok(L), tk = visiTrukumai(s), h = "", dal = s.dalys.length > 0, daug = s.bazes.length > 1;
    s.bazes.forEach(function (x) {
      var el = $("vpB-" + x.id + "-rez");
      if (!el) return;
      var e = V.bazesEiga(L, s, x);
      el.textContent = x.ok ? tr("Be PVM: ", "Excl. VAT: ") + eurRodyk(x.suma) + tr(". Perskaičiuota: ", ". Recalculated: ") + eurRodyk(x.perskaiciuota) + (e.length ? " (" + e.join("; ") + ")" : "") + "." : tr("Suma dar neįrašyta.", "Amount not entered yet.");
    });
    // C3: dalyvių kodai Word priedui (tas pats pavadinimas - tas pats kodas; neperpiešiant laukų)
    var KD = V.dalyviuKodai(L);
    L.bazes.forEach(function (b) {
      (KD[b.id] || []).forEach(function (k, j) { var el = $("vpB-" + b.id + "-k" + j + "-kodas"); if (el) el.textContent = k || "-"; });
    });
    // konsultacija įkainiais - kiekvieno dalyvio kaina už visą kiekį (neperpiešiant laukų)
    L.bazes.forEach(function (b) {
      if (b.tipas !== "konsultacija" || !b.ikainiai) return;
      b.kainos.forEach(function (e, j) {
        var el = $("vpB-" + b.id + "-k" + j + "-viso");
        if (el) el.textContent = e.ikainis > 0 && b.kiekis > 0 ? eurRodyk(e.ikainis * b.kiekis) : "-";
      });
    });
    // kiekiai ir įkainiai - mygtukas „Tuščius įkainius pažymėti „nežinomas““ tik kai yra eilučių be įkainio (B7)
    L.bazes.forEach(function (b) {
      var bt = b.tipas === "ikainiai" && $("vpB-" + b.id + "-nezinomi"); if (!bt) return;
      var n = b.eilutes.filter(function (e, j) { return tusciasIkainis(b, e, j); }).length;
      bt.hidden = !n; bt.textContent = tr("Tuščius įkainius pažymėti „nežinomas“ (" + n + " eil.)", "Mark empty unit prices “unknown” (" + n + (n === 1 ? " line)" : " lines)"));
    });
    var lb = s.bazes.filter(function (x) { return x.lubos; })[0];
    $("vpLubuInfo").textContent = lb ? tr("Bazė ", "Base ") + lb.nr + ": " + V.lubuTekstas(lb.lubos) + "." : "";
    if (tk.length) h += '<div class="vp-trukumai" role="status"><strong>' + tr("Kad būtų galima užfiksuoti vertę, trūksta:", "To record the value, the following is missing:") + "</strong><ul>" + tk.map(function (t) {
      return "<li>" + (t.laukas ? '<button type="button" class="btn btn--tekstas btn--mazas" style="padding:0;text-align:left" data-veiksmas="vpEik" data-laukas="' + esc(t.laukas) + '">' + esc(t.tekstas) + "</button>" : esc(t.tekstas)) + "</li>";
    }).join("") + "</ul></div>";
    var pagr = s.bazes.filter(function (x) { return x.id === s.pagrindine; })[0];
    function dalPav(x) { return x.nr + ". " + (x.pavadinimas || tr("be pavadinimo", "untitled")); }
    if (dal) h += '<div class="vp-remas"><table class="vp-lent" id="vpDaliuLentele" style="min-width:480px"><caption class="vp-uzuomina" style="text-align:left">' + tr("Dalių vertės be PVM", "Values of the lots excl. VAT") +
      '</caption><thead><tr><th scope="col">' + tr("Dalis", "Lot") + '</th><th scope="col">' + tr("Pagrindinė bazė (perskaičiuota)", "Main base (recalculated)") + '</th><th scope="col">' + tr("Rezervas", "Reserve") +
      '</th><th scope="col">' + tr("Pasirinkimo galimybės", "Options") + '</th><th scope="col">' + tr("Apskaičiuota vertė", "Calculated value") + "</th></tr></thead><tbody>" +
      s.dalys.map(function (x) {
        var pb = s.bazes.filter(function (y) { return y.id === x.pagrindine; })[0], iv = x.intervalas;
        return '<tr><th scope="row">' + esc(dalPav(x)) + "</th><td>" + (x.taskas != null ? (pb && x.bazes.length > 1 ? tr("bazė ", "base ") + pb.nr + ": " : "") + eurRodyk(x.taskas) +
          (iv && iv.n > 1 ? '<br><span class="vp-uzuomina">' + tr("intervalas ", "range ") + eurRodyk(iv.min) + " - " + eurRodyk(iv.max) + "</span>" : "") : "-") + "</td><td>" + (x.rezervas != null ? eurRodyk(x.rezervas) : "-") +
          "</td><td>" + eurRodyk(x.pasirinkimai) + "</td><td>" + (x.apskaiciuota ? eurRodyk(x.apskaiciuota) : "-") + "</td></tr>";
      }).join("") + "</tbody></table></div>";
    h += '<div class="vp-rez-tinklas">' +
      (dal ? langas(tr("Visų dalių pagrindinės bazės", "Main bases of all lots"), s.taskas != null ? eurRodyk(s.taskas) : "-") :
      (daug ? langas(tr("Perskaičiuotų bazių intervalas", "Range of recalculated bases"), s.intervalas ? (s.intervalas.n > 1 ? eurRodyk(s.intervalas.min) + " - " + eurRodyk(s.intervalas.max) : eurRodyk(s.intervalas.min)) : "-") : "") +
      langas(daug ? tr("Pagrindinė bazė (perskaičiuota)", "Main base (recalculated)") : tr("Perskaičiuota bazė", "Recalculated base"), s.taskas != null ? eurRodyk(s.taskas) + (daug && pagr ? tr(" (bazė ", " (base ") + pagr.nr + ")" : "") : "-")) +
      langas(tr("Rezervas", "Reserve"), s.rezervas != null ? eurRodyk(s.rezervas) + " (" + V.procTekstu(s.rezervoProc) + ")" : "-") +
      langas(tr("Pasirinkimo galimybės", "Options"), eurRodyk(s.pasirinkimai)) + "</div>";
    h += '<p class="vp-et" style="margin-top:8px">' + (dal ? tr("Apskaičiuota visų dalių vertė be PVM", "Calculated value of all lots excl. VAT") : tr("Apskaičiuota vertė be PVM", "Calculated value excl. VAT")) +
      (tk.length ? tr(" (skaičiavimas nebaigtas)", " (calculation not complete)") : "") + '</p><p class="vp-rez-skaicius" id="vpApskaiciuota">' + (s.apskaiciuota ? eurRodyk(s.apskaiciuota) : "-") + "</p>";
    var pst = V.pastabos(L, s);
    if (pst.length) h += '<div class="vp-ribos vp-ribos--demesio" id="vpPastabos">' + pst.map(function (t) { return "<p>" + esc(t) + "</p>"; }).join("") + "</div>";
    var rb = V.ribos(L, s), rt = V.ribuTekstai(L, rb), pr = V.rusiesPrasme(rb, L.pirkimas.rezimas), buvoPr = false;
    h += '<div class="vp-ribos' + (rb.arti && rb.arti.length || rb.lemia && rb.lemia.length || rb.ankstesne && rb.ankstesne.keiciasi ? " vp-ribos--demesio" : "") + '" id="vpRibos"><span class="vp-et-eile"><strong>' +
      (s.verte === L.galutine.verte && L.galutine.patvirtinta ? tr("Pirkimo rūšis pagal užfiksuotą vertę", "Type of procurement by the recorded value") : tr("Pirkimo rūšis pagal apskaičiuotą vertę", "Type of procurement by the calculated value")) +
      "</strong>" + (rb.kodas ? rusiesPaaiskinimas(rb, pr) : "") + "</span>" +
      rt.map(function (t) {
        var pa = !buvoPr && /^(Rūšį lemia prielaida|The type is determined by an assumption)/.test(t) ? paaisk("prielaida", "vpPa-prielaida") : "";
        if (pa) buvoPr = true;
        // „?“ turinys turi <p>: <p> viduje naršyklė jį ištraukdavo iš langelio (langelis tuščias, paaiškinimas - ribų tekste; rasta 2026-12-10)
        return pa ? '<div class="vp-ribos-p">' + esc(t) + pa + "</div>" : "<p>" + esc(t) + "</p>";
      }).join("") + "</div>";
    var kaip = s.bazes.map(function (x) {
      var e = V.bazesEiga(L, s, x), dl = dal ? s.dalys.filter(function (y) { return y.id === L.bazes[x.nr - 1].dalis; })[0] : null;
      return "<li>" + tr("Bazė ", "Base ") + x.nr + (dl ? " (" + tr(dl.nr + " dalis", "lot " + dl.nr) + (dl.bazes.length > 1 && x.id === dl.pagrindine ? tr(", pagrindinė", ", main") : "") + ")" : dal ? tr(" (dalis nepasirinkta)", " (lot not chosen)") :
        daug && x.id === s.pagrindine ? tr(" (pagrindinė)", " (main)") : "") +
        (x.itraukta ? "" : tr(" (neįtraukta į intervalą)", " (not included in the range)")) + ": " +
        (x.ok ? eurRodyk(x.suma) + tr(" be PVM", " excl. VAT") + (e.length ? "; " + esc(e.join("; ")) : "") + tr("; perskaičiuota ", "; recalculated ") + eurRodyk(x.perskaiciuota) : tr("suma neįrašyta", "amount not entered")) + "</li>"; });
    if (dal) {
      s.dalys.forEach(function (x) {
        kaip.push("<li>" + esc(dalPav(x)) + ": " + (x.taskas != null ? eurRodyk(x.taskas) + tr(" + rezervas ", " + reserve ") + eurRodyk(x.rezervas) + tr(" + pasirinkimo galimybės ", " + options ") + eurRodyk(x.pasirinkimai) + " = " + eurRodyk(x.apskaiciuota)
          : tr("pagrindinė bazė nepasirinkta arba jos suma neįrašyta", "main base not chosen or its amount not entered")) + "</li>");
      });
      if (s.apskaiciuota) kaip.push("<li>" + tr("Apskaičiuota visų dalių vertė: ", "Calculated value of all lots: ") + s.dalys.map(function (x) { return eurRodyk(x.apskaiciuota); }).join(" + ") +
        (s.pasirinkimaiBeDaliu ? " + " + eurRodyk(s.pasirinkimaiBeDaliu) + tr(" (pasirinkimo galimybės be dalies)", " (options without a lot)") : "") + " = " + eurRodyk(s.apskaiciuota) + "</li>");
    } else if (s.taskas != null) {
      kaip.push("<li>" + tr("Rezervas: ", "Reserve: ") + eurRodyk(s.taskas) + " x " + V.procTekstu(s.rezervoProc) + " = " + eurRodyk(s.rezervas) + (L.rezervas.priezastis ? " (" + esc(L.rezervas.priezastis) + ")" : "") + "</li>");
      kaip.push("<li>" + tr("Pasirinkimo galimybės: ", "Options: ") + (L.pasirinkimai.length ? L.pasirinkimai.map(function (p) { return esc(p.apibudinimas || "?") + " " + eurRodyk(p.suma); }).join("; ") : tr("nėra", "none")) + "</li>");
      kaip.push("<li>" + tr("Apskaičiuota vertė: ", "Calculated value: ") + eurRodyk(s.taskas) + " + " + eurRodyk(s.rezervas) + " + " + eurRodyk(s.pasirinkimai) + " = " + eurRodyk(s.apskaiciuota) + "</li>");
    }
    h += '<details class="vp-kaip" id="vpKaip"><summary>' + tr("Kaip skaičiuota", "How it was calculated") + "</summary><ol>" + kaip.join("") + "</ol></details>";
    var buvoAtverta = $("vpKaip") && $("vpKaip").open;
    $("vpRezultatas").innerHTML = h;
    if (buvoAtverta) $("vpKaip").open = true;
    // 6 skyrius
    var G = L.galutine, gal = G.verte > 0, nk = V.nuokrypis(L, s);
    $("vpNaudotiApsk").disabled = !s.apskaiciuota;
    $("vpNaudotiApsk").textContent = dal ? (s.apskaiciuota ? tr("Naudoti apskaičiuotas dalių vertes (iš viso ", "Use the calculated lot values (total ") + eurRodyk(s.apskaiciuota) + ")" : tr("Naudoti apskaičiuotas dalių vertes", "Use the calculated lot values"))
      : s.apskaiciuota ? tr("Naudoti apskaičiuotą (", "Use the calculated value (") + eurRodyk(s.apskaiciuota) + ")" : tr("Naudoti apskaičiuotą", "Use the calculated value");
    if (dal) {
      s.dalys.forEach(function (x) { var el = $("vpGal-" + x.id + "-apsk"); if (el) el.textContent = tr("Apskaičiuota: ", "Calculated: ") + (x.apskaiciuota ? eurRodyk(x.apskaiciuota) : "-"); });
      if ($("vpGalViso")) $("vpGalViso").textContent = G.verte > 0 ? tr("Visų dalių numatoma vertė: ", "Estimated value of all lots: ") + eurRodyk(G.verte) :
        tr("Įrašykite kiekvienos dalies vertę - visa vertė yra jų suma.", "Enter the value of each lot - the total value is their sum.");
    }
    var rodyti = !!(nk && (nk.reikia || G.priezastis));
    $("vpNuokrypisLaukas").hidden = !rodyti;
    var nt = nk && nk.reikia ? V.nuokrypioTekstas(nk) : "";
    $("vpNuokrypisInfo").textContent = !nk ? "" : nt ? nt.charAt(0).toUpperCase() + nt.slice(1) + tr(" - priežastis privaloma (riba " + Math.round(V.NUOKRYPIS * 100) + " %" + (dal ? " visai vertei ir kiekvienai daliai" : "") + ").",
      " - a reason is required (threshold " + Math.round(V.NUOKRYPIS * 100) + "%" + (dal ? " for the total value and for each lot" : "") + ").") :
      tr("Numatoma vertė nuo apskaičiuotos skiriasi ", "The estimated value differs from the calculated value by ") + V.proc(nk.skirtumas, true) + ".";
    $("vpUzfiksuoti").disabled = !!(tk.length || !gal || G.patvirtinta);
    var pt = $("vpPatvirtinimas");
    if (G.patvirtinta && gal) pt.innerHTML = '<span class="vp-patvirtinta">' + tr("Užfiksuota ", "Recorded ") + esc(V.data(G.patvirtinta)) + ": " + eurRodyk(G.verte) + tr(" be PVM.", " excl. VAT.") + "</span>" +
      (s.apskaiciuota && Math.abs(G.verte - s.apskaiciuota) >= 0.01 ? tr(" Nuo apskaičiuotos skiriasi ", " Differs from the calculated value by ") + esc(V.proc(G.verte / s.apskaiciuota - 1, true)) + "." : "");
    else pt.textContent = tk.length ? tr("Užfiksuoti galima, kai skaičiavimas baigtas.", "The value can be recorded when the calculation is complete.") : gal ? tr("Vertė įrašyta, bet dar neužfiksuota.", "The value is entered but not yet recorded.") :
      tr("Įrašykite vertę arba spauskite „Naudoti apskaičiuotą“.", "Enter the value or press “Use the calculated value”.");
    $("vpWord").disabled = !!tk.length;
    var k = kortele(ID), skv = skirtumai().filter(function (x) { return x.verte; });
    $("vpIKortele").disabled = !(k && G.patvirtinta && gal && !tk.length && !skv.length);
    $("vpIKortele").textContent = k && k.verte > 0 && G.patvirtinta && Math.abs(k.verte - G.verte) >= 0.01 ? tr("Pakeisti kortelės vertę (", "Change the card value (") + eurRodyk(k.verte) + tr(" į ", " to ") + eurRodyk(G.verte) + ")" :
      tr("Įrašyti vertę į kortelę", "Write the value to the card");
    $("vpIKorteleKodel").textContent = k && G.patvirtinta && skv.length ? tr("Vertės į kortelę įrašyti negalima: lape ir kortelėje skiriasi ", "The value cannot be written to the card: the sheet and the card differ in ") +
      skv.map(function (x) { return x.pav; }).join(", ") + tr(" (žr. 1 skyrių).", " (see section 1).") :
      k && dal && !$("vpIKortele").disabled ? tr("Kartu į kortelę įrašomos ir " + s.dalys.length + " dalių vertės.", "The values of the " + s.dalys.length + " lots are also written to the card.") : "";
    return s;
  }
  /* „?“ prie pirkimo rūšies: ką ji reiškia praktiškai (GP_VERTES.rusiesPrasme) ir palyginimas su ankstesne sutartimi */
  function rusiesPaaiskinimas(rb, pr) {
    var P = global.GP_PAAISKINIMAS;
    if (!P) return "";
    var t = "<p><b>" + esc(rb.pav.charAt(0).toUpperCase() + rb.pav.slice(1)) + ".</b> " + pr.map(esc).join(" ") + "</p>" +
      (rb.ankstesne ? "" : "<p>" + tr("Įrašius ankstesnės sutarties vertę (lubas) prie bazės „Ankstesnės sutarties laimėjusio pasiūlymo kaina“, parodoma, ar pirkimo rūšis keičiasi lyginant su ankstesne sutartimi.",
        "If you enter the value of the previous contract (ceiling) in the base “Winning tender price under the previous contract”, the sheet shows whether the type of procurement changes compared with the previous contract.") + "</p>");
    return P.html({ id: "vpPa-rusis", etikete: tr("Ką reiškia pirkimo rūšis", "What the type of procurement means"), turinys: t });
  }
  function langas(et, v) { return '<div class="vp-rez-langas"><span class="vp-et">' + esc(et) + "</span><b>" + esc(v) + "</b></div>"; }

  /* ---------------------------------------------------------------- pakeitimai */
  /* Užfiksuota vertė nuimama, kai pakeista vertė, apskaičiuota suma, taikomas įstatymas ar objekto rūšis (ribos) */
  function pakeista(galutine) {
    var s = V.skaiciuok(L), G = L.galutine, P = L.pirkimas;
    if (G.patvirtinta && (galutine || (s.apskaiciuota || null) !== (G.apskaiciuota || null) || (G.rezimas && G.rezimas !== P.rezimas) || (G.objektas && G.objektas !== P.objektas))) {
      G.patvirtinta = "";
      B.rodyk($("vpVeiksmuBusena"), { tipas: "nezinoma", tekstas: tr("Skaičiavimas ar vertė pakeisti po užfiksavimo - užfiksuokite vertę iš naujo.", "The calculation or value changed after recording - record the value again.") });
    }
    korteleInfo();
    pieskRezultata();
    issaugokVeliau();
  }
  function issaugokVeliau() {
    clearTimeout(rasymas);
    rasymas = setTimeout(issaugok, 300);
  }
  function issaugok() {
    clearTimeout(rasymas); rasymas = null;
    if (SAUG_KLAIDA) return false;
    var r = V.irasyk(ID, L, { saugykla: saugykla() });
    if (!r.ok) { B.rodyk($("vpSaugykla"), { tipas: "klaida", tekstas: global.GP_SAUGYKLA.pranesimas(r.r, tr("Vertės pagrindimo lapas", "Value justification sheet")) }); return false; }
    var naujas = !LAPAI[ID];
    LAPAI[ID] = r.lapas;
    if (V.laisvas(ID)) {   // lapo be kortelės pavadinimas sąraše - pagal pirkimo objektą
      if (naujas) pieskSarasa();
      else [].forEach.call($("vpKortele").options, function (o) { if (o.value === ID) o.textContent = lapoPav(ID); });
    }
    if ($("vpSaugykla").classList.contains("gpb--klaida")) B.slepk($("vpSaugykla"));
    return true;
  }
  function baze(id) { return L.bazes.filter(function (b) { return b.id === id; })[0]; }
  function dedamoji(id) { return L.indeksas.dedamosios.filter(function (d) { return d.id === id; })[0]; }

  function ivedimas(ev) {
    var el = ev.target, v = el.type === "checkbox" ? el.checked : skaitykLauka(el), f = el.getAttribute("data-f"), b, x;
    if (el.hasAttribute("data-vp")) {
      var p = el.getAttribute("data-vp"), k = kelias(p);
      k.o[k.f] = v;
      if (p === "pirkimas.objektas" && L.indeksas.siuloma) { L.indeksas.dedamosios = V.siulomi(v); }
      if (p === "pirkimas.rezimas") L.pirkimas.rezimasSiuloma = false;   // žmogaus pasirinktas - patvirtintas
      if (p === "pirkimas.vykdytojas") V.siulykRezima(L.pirkimas);       // siūlomas keičiamas, žmogaus pasirinktas - ne
      L = V.forma(L);
      if (p === "pirkimas.objektas" || p === "indeksas.iki") pieskDedamasias();
      if (p === "pirkimas.vykdytojas") vykdytojoLaukas();
      if (p === "pirkimas.vykdytojas" || p === "pirkimas.rezimas") rezimoZyme();
      if (p === "pirkimas.pavadinimas" || p === "pirkimas.numeris") [].forEach.call($("vpKortele").options, function (o) { if (o.value === ID && V.laisvas(ID)) o.textContent = lapoPav(ID); });
      pakeista(p === "galutine.verte");
      return;
    }
    if (el.hasAttribute("data-vpb")) {
      b = baze(el.getAttribute("data-vpb")); if (!b) return;
      b[f] = v;
      if (el.type === "checkbox" || f === "dalis") { L = V.forma(L); pieskBazes(); fokusuok(el.id); }
      else L = V.forma(L);
      if (f === "menuo") pieskDedamasias();
      pakeista(); return;
    }
    if (el.hasAttribute("data-vpe") || el.hasAttribute("data-vpk")) {
      var e = el.hasAttribute("data-vpe"); b = baze(el.getAttribute(e ? "data-vpe" : "data-vpk")); if (!b) return;
      x = (e ? b.eilutes : b.kainos)[+el.getAttribute("data-i")]; if (!x) return;
      x[f] = v;
      if (e && f === "nezinomas") {   // įkainio laukas išjungiamas ir išvalomas (B7)
        if (v) { x.ikainis = null; delete NETINKAMI[el.id.replace(/nezinomas$/, "ikainis")]; }
        L = V.forma(L); pieskBazes(); fokusuok(el.id); pakeista(); return;
      }
      L = V.forma(L);
      if (e && f === "menuo") pieskDedamasias();   // rankiniam rodikliui - pokytis ir eilutės mėnesiui
      pakeista(); return;
    }
    if (el.hasAttribute("data-vpd")) {
      x = dedamoji(el.getAttribute("data-vpd")); if (!x) return;
      if (f === "pokytis") { var m = el.getAttribute("data-m") || ""; if (v == null) delete x.pokyciai[m]; else x.pokyciai[m] = v; }
      else x[f] = v;
      L.indeksas.siuloma = false;
      if (f === "rodiklis") { x.reiksmes = {}; x.paskutinis = ""; x.gauta = ""; x.gautaIki = ""; x.klaida = ""; x.klaidaKodas = ""; x.pokyciai = {}; x.iki = ""; x.saltinis = ""; L = V.forma(L); pieskDedamasias(); fokusuok(el.id); }
      else L = V.forma(L);
      if (f === "iki" || f === "svoris") pieskDedamasiuPastaba();
      pakeista(); return;
    }
    if (el.hasAttribute("data-vpl")) {   // dalies pavadinimas - matomas bazių, pasirinkimų ir 6 skyriaus laukuose
      x = L.dalys.filter(function (y) { return y.id === el.getAttribute("data-vpl"); })[0]; if (!x) return;
      x[f] = v;
      L = V.forma(L); pieskBazes(); pieskPasirinkimus(); pieskGalutines(); pakeista(); return;
    }
    if (el.hasAttribute("data-vpg")) {   // dalies numatoma vertė
      var gid = el.getAttribute("data-vpg");
      if (v == null) delete L.galutine.dalys[gid]; else L.galutine.dalys[gid] = v;
      L = V.forma(L); pakeista(true); return;
    }
    if (el.hasAttribute("data-vpp")) {
      x = L.pasirinkimai.filter(function (y) { return y.id === el.getAttribute("data-vpp"); })[0]; if (!x) return;
      x[f] = v;
      L = V.forma(L); pakeista();
    }
  }
  /* Rodiklių laikotarpių pastaba atnaujinama neperpiešiant laukų (rašomas laukas lieka) */
  function pieskDedamasiuPastaba() {
    var c = $("vpDedamosios"), el = c.querySelector(".vp-ded-dem"), t = V.laikotarpiuTekstas(L);
    if (!t) { if (el) el.remove(); return; }
    if (!el) { el = doc.createElement("p"); el.className = "vp-ded-dem"; c.appendChild(el); }
    el.textContent = t;
  }
  /* Perpiešus sąrašą - fokusas į tą patį lauką (pagal id), kitaip - į bloką (GP_PRIEINAMUMAS.jeiDingo) */
  function fokusuok(id, blokas) {
    var el = id && $(id);
    if (el) { el.focus(); return; }
    if (global.GP_PRIEINAMUMAS && blokas) global.GP_PRIEINAMUMAS.jeiDingo($(blokas));
  }

  /* ---------------------------------------------------------------- įklijavimas iš Excel (B7) */
  /* Eilutė su pozicija ar kiekiu, be įkainio ir be neatpažinto įkainio teksto */
  function tusciasIkainis(b, e, j) { return !e.nezinomas && e.ikainis == null && !!(e.pav || e.kiekis != null) && !NETINKAMI["vpB-" + b.id + "-e" + j + "-ikainis"]; }
  function rodykIklijuota(bid) { var el = $("vpB-" + bid + "-iklijuota"); if (el && IKLIJUOTA[bid]) B.rodyk(el, IKLIJUOTA[bid]); }
  /* Keli langeliai ar eilutės -> eilutės nuo tos, į kurią įklijuota (trūkstamos pridedamos, daugiausia V.MAX_EILUCIU); tik įklijuoti stulpeliai
     keičiami; neatpažintos reikšmės lieka laukuose su klaida (NETINKAMI). -> false, jei nėra ką įklijuoti */
  function iklijuokEilutes(el, tekstas) {
    var b = baze(el.getAttribute("data-vpe")); if (!b) return false;
    var j0 = +el.getAttribute("data-i") || 0, f0 = el.getAttribute("data-f"), r = V.iklijuok(tekstas, Math.max(0, V.IKL_STULPELIAI.indexOf(f0)));
    if (!r.eilutes.length) return false;
    var ideta = r.eilutes.slice(0, Math.max(0, V.MAX_EILUCIU - j0)), pq = "vpB-" + b.id + "-e", klaidu = 0, nez = 0, tusciu = 0;
    ideta.forEach(function (e, k) {
      var j = j0 + k, x = b.eilutes[j] || (b.eilutes[j] = {});
      e.laukai.forEach(function (f) {
        delete NETINKAMI[pq + j + "-" + f];
        if (f === "ikainis") { x.nezinomas = e.nezinomas; x.ikainis = e.nezinomas ? null : e.ikainis; }
        else x[f] = e[f];
        if (e.klaidos[f]) { klaidu++; NETINKAMI[pq + j + "-" + f] = { tekstas: e.klaidos[f].tekstas, klaida: e.klaidos[f].klaida, pav: V.iklPav(f) + " " + (j + 1) }; }
      });
      if (e.nezinomas) nez++;
      else if (e.laukai.indexOf("ikainis") >= 0 && e.ikainis == null && !e.klaidos.ikainis && (x.pav || x.kiekis != null)) tusciu++;
    });
    var t = en() ? "Pasted " + ideta.length + " line(s) (from line " + (j0 + 1) + ")." +
      (r.antraste ? " Header row skipped: “" + r.antraste.join(" | ") + "”." : "") +
      (r.suma ? " Total column (quantity x unit price) recognised and skipped." : "") +
      (nez ? " Unit price unknown: " + nez + " line(s)." : "") +
      (tusciu ? " Without a unit price: " + tusciu + " line(s) - enter the unit price or mark “unknown”." : "") +
      (klaidu ? " Values not recognised: " + klaidu + " - marked in the fields." : "") +
      (r.eilutes.length > ideta.length ? " " + (r.eilutes.length - ideta.length) + " line(s) did not fit - a base has at most " + V.MAX_EILUCIU + " lines." : "") +
      (r.perteklius ? " Columns after “Price month” skipped." : "") :
      "Įklijuota " + ideta.length + " eil. (nuo " + (j0 + 1) + " eilutės)." +
      (r.antraste ? " Antraštės eilutė praleista: „" + r.antraste.join(" | ") + "“." : "") +
      (r.suma ? " Sumos stulpelis (kiekis x įkainis) atpažintas ir praleistas." : "") +
      (nez ? " Įkainis nežinomas: " + nez + " eil." : "") +
      (tusciu ? " Be įkainio: " + tusciu + " eil. - įrašykite įkainį arba pažymėkite „nežinomas“." : "") +
      (klaidu ? " Neatpažintų reikšmių: " + klaidu + " - pažymėtos laukuose." : "") +
      (r.eilutes.length > ideta.length ? " Netilpo " + (r.eilutes.length - ideta.length) + " eil. - bazėje daugiausia " + V.MAX_EILUCIU + " eilučių." : "") +
      (r.perteklius ? " Stulpeliai po „Kainų mėnuo“ praleisti." : "");
    IKLIJUOTA[b.id] = { tipas: klaidu || r.eilutes.length > ideta.length ? "klaida" : tusciu ? "nezinoma" : "gerai", tekstas: t };
    L = V.forma(L); pieskBazes(); fokusuok(el.id); pakeista();
    return true;
  }

  /* ---------------------------------------------------------------- veiksmai */
  var VEIKSMAI = {
    vpKortele: function (el) {
      var v = el.value;   // prieš išsaugant: naujo lapo išsaugojimas perpiešia sąrašą ir grąžintų dabartinį lapą
      if (rasymas) issaugok();
      ikelk(v === NAUJAS ? V.naujasLaisvas() : v);
      B.slepk($("vpVeiksmuBusena")); B.slepk($("vpKorteleKlaida")); B.slepk($("vpPriskirtiBusena"));
    },
    vpPatvirtintiRezima: function () { L.pirkimas.rezimasSiuloma = false; L = V.forma(L); rezimoZyme(); pakeista(); fokusuok("vpRezimas"); },
    /* Lapas be kortelės -> kortelei. Kortelės lapas su skaičiavimu neperrašomas; pirmiausia įrašomas naujas, tik tada trinamas senas. */
    vpPriskirti: function () {
      var kid = $("vpPriskirtiKortele").value, k = kortele(kid), bs = $("vpPriskirtiBusena");
      if (!V.laisvas(ID)) return null;
      if (!k) { B.rodyk(bs, { tipas: "klaida", tekstas: tr("Pasirinkite kortelę, kuriai priskirti lapą.", "Choose the card to assign the sheet to.") }); $("vpPriskirtiKortele").focus(); return null; }
      if (LAPAI[kid] && !V.arTuscias(LAPAI[kid])) {
        B.rodyk(bs, { tipas: "klaida", tekstas: tr("Kortelė „" + kortelesPav(k) + "“ jau turi vertės pagrindimo lapą (išsaugotas " + V.data(LAPAI[kid].atnaujinta) + "). Šis lapas nepriskirtas, kad nė vienas nebūtų perrašytas: atverkite kortelės lapą sąraše arba pasirinkite kitą kortelę.",
          "The card “" + kortelesPav(k) + "” already has a value justification sheet (saved " + V.data(LAPAI[kid].atnaujinta) + "). This sheet was not assigned so that neither is overwritten: open the card's sheet in the list or choose another card.") });
        return null;
      }
      if (rasymas) issaugok();
      var senas = ID, buvo = L;
      L = V.priskirk(L, k); ID = kid;
      if (!issaugok()) { L = buvo; ID = senas; B.rodyk(bs, { tipas: "klaida", tekstas: tr("Lapo priskirti nepavyko - jis liko be kortelės.", "The sheet could not be assigned - it remains without a card.") }); return null; }
      var r = V.salink(senas, { saugykla: saugykla() });
      delete LAPAI[senas];
      NETINKAMI = {}; IKLIJUOTA = {};
      pieskSarasa(); pieskVisa(); B.slepk(bs);
      var sk = skirtumai();
      B.rodyk($("vpVeiksmuBusena"), { tipas: r.ok ? "gerai" : "klaida", tekstas: tr("Lapas priskirtas kortelei „" + kortelesPav(k) + "“; kortelės duomenys papildė tuščius laukus" +
        (sk.length ? ", skirtumai parodyti 1 skyriuje" : "") + "." + (r.ok ? "" : " Lapo be kortelės kopijos ištrinti nepavyko - ji liko sąraše."),
        "The sheet was assigned to the card “" + kortelesPav(k) + "”; the card data filled in the empty fields" + (sk.length ? ", the differences are shown in section 1" : "") + "." +
        (r.ok ? "" : " The copy of the sheet without a card could not be deleted - it remains in the list.")) });
      fokusuok("vpKortele");
      return r;
    },
    vpImtiIsKorteles: function () {
      var k = kortele(ID); if (!k) return;
      var P = V.isKorteles(k);
      skirtumai().forEach(function (x) {
        if (x.laukas === "dalys") {   // kortelės dalys: tų pačių numerių dalys išlaiko priskirtas bazes; „neskaidomas“ - dalių nėra
          var kd = V.kortelesDalys(k) || [];
          L.dalys = kd.length < 2 ? [] : kd.slice(0, V.MAX_DALIU).map(function (pav, i) { var b = L.dalys[i]; return { id: b ? b.id : V.naujasId("dl"), pavadinimas: pav, pagrindine: b ? b.pagrindine : "" }; });
          return;
        }
        L.pirkimas[x.laukas] = P[x.laukas];
        if (x.laukas === "vykdytojas") L.pirkimas.vykdytojoPav = P.vykdytojoPav;
        if (x.laukas === "rezimas") L.pirkimas.rezimasSiuloma = false;
      });
      L = V.forma(L); pieskVisa(); pakeista(); fokusuok("vpPav");
    },
    vpPridetiBaze: function (el) {
      var t = el.getAttribute("data-tipas"), b = { id: V.naujasId("b"), tipas: t, apimtis: V.TIPAI[t].apimtis, itraukti: true,
        eilutes: V.TIPAI[t].eilutes ? [{}] : [], kainos: V.TIPAI[t].kainos ? [{}, {}, {}] : [] };
      L.bazes.push(b);
      if (L.bazes.length === 2) L.pagrindine = "";   // pagrindinę renkasi žmogus (lapo bandymas: tyliai likdavo pirmoji)
      L = V.forma(L);
      pieskBazes(); pieskDedamasias(); pakeista(); fokusuok("vpB-" + L.bazes[L.bazes.length - 1].id + "-saltinis");
    },
    vpSalintiBaze: function (el) {
      var id = el.getAttribute("data-baze");
      L.bazes = L.bazes.filter(function (b) { return b.id !== id; });
      if (L.pagrindine === id || L.bazes.length < 2) L.pagrindine = "";
      L = V.forma(L); pieskBazes(); pieskDedamasias(); pakeista(); fokusuok("vpPridetiBaze");
    },
    vpPagrindine: function (el) {
      var id = el.id, d = el.getAttribute("data-dalis"), x = d ? L.dalys.filter(function (y) { return y.id === d; })[0] : null;
      if (x) x.pagrindine = el.value; else L.pagrindine = el.value;
      L = V.forma(L); pieskBazes(); pakeista(); fokusuok(id, "vpBazes");
    },
    /* Pirkimas dalimis - bent dvi dalys, todėl pirmą kartą pridedamos dvi */
    vpPridetiDali: function () {
      var n = L.dalys.length;
      if (n >= V.MAX_DALIU) return;
      L.dalys.push({ id: V.naujasId("dl") });
      if (!n) L.dalys.push({ id: V.naujasId("dl") });
      L = V.forma(L); pieskDalis(); pieskBazes(); pieskPasirinkimus(); pieskGalutines(); pakeista(true);
      fokusuok("vpL-" + L.dalys[n].id + "-pavadinimas");
    },
    vpSalintiDali: function (el) {
      var id = el.getAttribute("data-dalis");
      L.dalys = L.dalys.filter(function (d) { return d.id !== id; });
      delete L.galutine.dalys[id];
      pamirskNetinkamus("vpL-" + id + "-"); pamirskNetinkamus("vpGal-" + id);
      L = V.forma(L); pieskDalis(); pieskBazes(); pieskPasirinkimus(); pieskGalutines(); pakeista(true); fokusuok("", "vpDalys");
    },
    vpPridetiEilute: function (el) { var b = baze(el.getAttribute("data-baze")); b.eilutes.push({}); L = V.forma(L); pieskBazes(); pakeista(); fokusuok("vpB-" + b.id + "-e" + (b.eilutes.length - 1) + "-pav"); },
    vpNezinomi: function (el) {   // žmogaus sprendimas - tuščių įkainių eilutės pažymimos „nežinomas“ (B7)
      var b = baze(el.getAttribute("data-baze")); if (!b) return;
      b.eilutes.forEach(function (e, j) { if (tusciasIkainis(b, e, j)) { e.nezinomas = true; e.ikainis = null; } });
      L = V.forma(L); pieskBazes(); pakeista(); fokusuok("", "vpB-" + b.id + "-eilutes");
    },
    vpSalintiEilute: function (el) { var b = baze(el.getAttribute("data-baze")); b.eilutes.splice(+el.getAttribute("data-i"), 1); pamirskNetinkamus("vpB-" + b.id + "-e"); L = V.forma(L); pieskBazes(); pakeista(); fokusuok("", "vpBazes"); },
    vpPridetiKaina: function (el) { var b = baze(el.getAttribute("data-baze")); b.kainos.push({}); L = V.forma(L); pieskBazes(); pakeista(); fokusuok("vpB-" + b.id + "-k" + (b.kainos.length - 1) + "-dalyvis"); },
    vpSalintiKaina: function (el) { var b = baze(el.getAttribute("data-baze")); b.kainos.splice(+el.getAttribute("data-i"), 1); pamirskNetinkamus("vpB-" + b.id + "-k"); L = V.forma(L); pieskBazes(); pakeista(); fokusuok("", "vpBazes"); },
    vpIndeksasBudas: function (el) {
      var I = L.indeksas;
      I.budas = el.value;
      if (I.budas === "taikyti" && !I.dedamosios.length) { I.dedamosios = V.siulomi(L.pirkimas.objektas); I.siuloma = I.dedamosios.length > 0; }
      L = V.forma(L); pieskDedamasias(); pakeista();
    },
    vpPridetiDedamaja: function () {
      L.indeksas.dedamosios.push({ id: V.naujasId("d"), rodiklis: "ranka", svoris: null });
      L.indeksas.siuloma = false; L = V.forma(L); pieskDedamasias(); pakeista();
      var d = L.indeksas.dedamosios[L.indeksas.dedamosios.length - 1]; fokusuok("vpD-" + d.id + "-rodiklis");
    },
    vpSalintiDedamaja: function (el) {
      var id = el.getAttribute("data-ded");
      L.indeksas.dedamosios = L.indeksas.dedamosios.filter(function (d) { return d.id !== id; });
      L.indeksas.siuloma = false; L = V.forma(L); pieskDedamasias(); pakeista(); fokusuok("", "vpDedamosios");
    },
    vpPatvirtintiRodikli: function () { L.indeksas.siuloma = false; pieskDedamasias(); pakeista(); fokusuok("vpGautiIndeksus"); },
    vpGautiIndeksus: function () { return gaukIndeksus(); },
    vpPridetiPasirinkima: function () {
      L.pasirinkimai.push({ id: V.naujasId("p") }); L = V.forma(L); pieskPasirinkimus(); pakeista();
      fokusuok("vpP-" + L.pasirinkimai[L.pasirinkimai.length - 1].id + "-apibudinimas");
    },
    vpSalintiPasirinkima: function (el) {
      var id = el.getAttribute("data-pas"); L.pasirinkimai = L.pasirinkimai.filter(function (p) { return p.id !== id; });
      L = V.forma(L); pieskPasirinkimus(); pakeista(); fokusuok("", "vpPasirinkimai");
    },
    vpEik: function (el) {
      var t = $(el.getAttribute("data-laukas"));
      if (!t) return;
      if (t.scrollIntoView) t.scrollIntoView({ block: "center" });
      t.focus({ preventScroll: true });
    },
    vpNaudotiApsk: function () {
      var s = V.skaiciuok(L);
      if (!s.apskaiciuota) return;
      if (s.dalys.length) {
        s.dalys.forEach(function (x) { L.galutine.dalys[x.id] = x.apskaiciuota; delete NETINKAMI["vpGal-" + x.id]; });
        L = V.forma(L); pieskGalutines(); pakeista(true);
        if ($("vpGal-" + s.dalys[0].id)) $("vpGal-" + s.dalys[0].id).focus();
        return;
      }
      L.galutine.verte = s.apskaiciuota; $("vpGalutine").value = reiksme(s.apskaiciuota);
      delete NETINKAMI.vpGalutine; zymek($("vpGalutine"));
      pakeista(true); $("vpGalutine").focus();
    },
    vpUzfiksuoti: function () {
      var s = V.skaiciuok(L);
      if (visiTrukumai(s).length || !(L.galutine.verte > 0)) return;
      var G = L.galutine;
      G.patvirtinta = new Date().toISOString(); G.apskaiciuota = s.apskaiciuota; G.rezimas = L.pirkimas.rezimas; G.objektas = L.pirkimas.objektas;
      pieskRezultata(); issaugok();
      B.rodyk($("vpVeiksmuBusena"), { tipas: "gerai", tekstas: tr("Vertė užfiksuota ir išsaugota šioje naršyklėje", "The value was recorded and saved in this browser") +
        (kortele(ID) ? tr(" - ją galite įrašyti į kortelę.", " - you can write it to the card.") : ".") });
      $("vpWord").focus();
    },
    vpWord: function () { return word(); },
    vpIKortele: function () { return iKortele(); },
    vpIsvalyti: function (el) {
      var lv = V.laisvas(ID);
      if (Date.now() - valymas > 5000) { valymas = Date.now(); el.textContent = lv ? tr("Tikrai ištrinti šį lapą? Spauskite dar kartą", "Really delete this sheet? Press again") : tr("Tikrai išvalyti šį lapą? Spauskite dar kartą", "Really clear this sheet? Press again"); setTimeout(function () { el.textContent = isvalymoTekstas(); }, 5000); return; }
      valymas = 0;
      if (lv) {   // lapas be kortelės ištrinamas (kitaip jų sąrašas tik ilgėtų)
        if (rasymas) { clearTimeout(rasymas); rasymas = null; }
        var r = SAUG_KLAIDA ? { ok: false } : V.salink(ID, { saugykla: saugykla() });
        if (!r.ok) { B.rodyk($("vpVeiksmuBusena"), { tipas: "klaida", tekstas: tr("Lapo ištrinti nepavyko - ", "The sheet could not be deleted - ") + (r.r ? global.GP_SAUGYKLA.pranesimas(r.r, tr("Vertės pagrindimo lapai", "Value justification sheets")) : tr("įrašas neperskaitomas.", "the record cannot be read.")) }); return; }
        delete LAPAI[ID];
        ikelk(V.naujasLaisvas());
        B.rodyk($("vpVeiksmuBusena"), { tipas: "gerai", tekstas: tr("Lapas ištrintas. Atvertas naujas lapas be kortelės.", "The sheet was deleted. A new sheet without a card is open.") });
        fokusuok("vpKortele");
        return;
      }
      el.textContent = isvalymoTekstas();
      var k = kortele(ID);
      NETINKAMI = {}; IKLIJUOTA = {};
      L = V.tuscias({ kortele: k ? ID : "", pirkimas: k ? V.isKorteles(k) : {} });
      if (k) V.papildykDalis(L, k);
      pieskVisa(); issaugok();
      B.rodyk($("vpVeiksmuBusena"), { tipas: "gerai", tekstas: tr("Lapas išvalytas.", "The sheet was cleared.") });
      fokusuok("vpPav");
    }
  };
  /* Pašalinus eilutę ar kainą, netinkamų laukų žymos (id su eilės numeriu) nebeatitiktų - išmetamos to sąrašo žymos */
  function pamirskNetinkamus(prefiksas) { Object.keys(NETINKAMI).forEach(function (id) { if (id.indexOf(prefiksas) === 0) delete NETINKAMI[id]; }); }

  function gaukIndeksus() {
    if (!L.indeksas.dedamosios.some(function (d) { return d.rodiklis !== "ranka"; })) {
      B.rodyk($("vpIndeksuBusena"), { tipas: "tuscia", tekstas: tr("Nėra rodiklių, kurių reikšmes būtų galima gauti - visi įrašyti ranka.", "There are no indicators whose values can be retrieved - all are entered manually.") });
      return Promise.resolve(null);
    }
    return B.vykdyk($("vpIndeksuBusena"), { tipas: "eiga", tekstas: tr("Gaunamos indeksų reikšmės iš Lietuvos duomenų portalo", "Retrieving index values from the Lithuanian Data Portal"), atsaukiama: true,
      kartoti: function () { gaukIndeksus(); },
      veiksmas: function (signal) { return V.gaukIndeksus(L, { signal: signal }); },
      sekme: function (r) {
        return r.klaidos.length ? tr("Dalies reikšmių gauti nepavyko.", "Some values could not be retrieved.") : tr("Gauta: ", "Retrieved: ") + r.L.indeksas.dedamosios.filter(function (d) { return d.rodiklis !== "ranka"; })
          .map(function (d) { return V.rodiklioEtikete(d.rodiklis) + tr(" - iki ", " - up to ") + V.menuoTekstu(d.paskutinis); })
          .filter(function (x, i, a) { return a.indexOf(x) === i; }).join("; ").replace(/\.?$/, "."); }
    }).then(function (rez) {
      if (!rez || !rez.ok) return rez;
      var g = rez.reiksme.L.indeksas.dedamosios;
      L.indeksas.dedamosios.forEach(function (d) {
        var n = g.filter(function (x) { return x.id === d.id; })[0];
        if (n && n.rodiklis === d.rodiklis) { d.reiksmes = n.reiksmes; d.paskutinis = n.paskutinis; d.gauta = n.gauta; d.gautaIki = n.gautaIki; d.klaida = n.klaida; d.klaidaKodas = n.klaidaKodas; }
      });
      L = V.forma(L); pieskDedamasias(); pakeista();
      if (rez.reiksme.klaidos.length) B.rodyk($("vpIndeksuBusena"), { tipas: "klaida", tekstas: rez.reiksme.klaidos.map(function (k) { return V.rodiklioEtikete(k.rodiklis) + ": " + k.tekstas; }).join(" "),
        kartoti: function () { gaukIndeksus(); } });
      return rez;
    });
  }

  var BIB = null;
  function biblioteka() {
    if (global.docx && global.GP_DOCX_STILIAI) return Promise.resolve();
    function krauk(src) {
      return new Promise(function (ok, ne) {
        var s = doc.createElement("script"); s.src = src;
        s.onload = function () { ok(); }; s.onerror = function () { ne(new Error(tr("Word biblioteka nepasiekiama (" + src.split("/").pop() + ") - patikrinkite ryšį ir bandykite dar kartą.", "The Word library is not available (" + src.split("/").pop() + ") - check the connection and try again."))); };
        doc.head.appendChild(s);
      });
    }
    if (!BIB) BIB = Promise.all([global.docx ? 0 : krauk("../shared/vendor/docx-8.5.0/index.umd.js"), global.GP_DOCX_STILIAI ? 0 : krauk("../shared/docx-stiliai.js")])
      .then(function () { BIB = null; }, function (e) { BIB = null; throw e; });
    return BIB;
  }
  function failoVardas() {
    var E = global.GP_EKSPORTAS, k = kortele(ID);
    return E ? E.failoVardas({ numeris: L.pirkimas.numeris || (k && k.numeris), dokumentas: tr("Vertes-skaiciavimas", "Value-calculation"), pavadinimas: L.pirkimas.pavadinimas, pletinys: "docx" }) : tr("Vertes-skaiciavimas.docx", "Value-calculation.docx");
  }
  function word() {
    var vardas = failoVardas();
    return B.vykdyk($("vpVeiksmuBusena"), { tipas: "eiga", tekstas: tr("Rengiamas Word priedas", "Preparing the Word annex"), kartoti: function () { word(); },
      veiksmas: function () { return biblioteka().then(function () { return V.docx(V.dokumentas(L)); }); },
      sekme: function () { return tr("Atsisiųsta: ", "Downloaded: ") + vardas + (L.galutine.patvirtinta ? "." : tr(" (vertė dar neužfiksuota - dokumente taip ir parašyta).", " (the value is not recorded yet - the document says so).")); }
    }).then(function (r) {
      if (r && r.ok) {
        var u = URL.createObjectURL(r.reiksme), a = doc.createElement("a");
        a.href = u; a.download = vardas; doc.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
        global.GP_VERTES_PASKUTINIS = { vardas: vardas, blob: r.reiksme };   // testams
      }
      return r;
    });
  }
  function iKortele() {
    var k = kortele(ID), s = V.skaiciuok(L);
    if (!k || !L.galutine.patvirtinta || !(L.galutine.verte > 0) || skirtumai().some(function (x) { return x.verte; })) return null;
    var o = { citata: V.santrauka(L, s), saugykla: saugykla() };
    if (L.dalys.length) o.dalys = L.dalys.map(function (d) { return { pavadinimas: d.pavadinimas, verte: L.galutine.dalys[d.id] }; });
    var r = K.irasykVerte(ID, L.galutine.verte, o);
    if (!r.ok) {
      B.rodyk($("vpVeiksmuBusena"), { tipas: "klaida", tekstas: global.GP_SAUGYKLA.pranesimas(r.r, tr("Pirkimo kortelė", "Procurement card")) || (tr("Įrašyti nepavyko: ", "Could not write: ") + (r.r && r.r.klaida || "")) });
      return r;
    }
    for (var i = 0; i < KORTELES.length; i++) if (KORTELES[i].id === ID) KORTELES[i] = r.kortele;
    korteleInfo(); pieskRezultata();
    B.rodyk($("vpVeiksmuBusena"), { tipas: "gerai", tekstas: tr("Įrašyta į kortelę „", "Written to the card “") + (k.pavadinimas || k.numeris || "") + tr("“: ", "”: ") + eurRodyk(L.galutine.verte) +
      (r.buvo > 0 && Math.abs(r.buvo - L.galutine.verte) >= 0.01 ? tr(" (buvo ", " (was ") + eurRodyk(r.buvo) + ")" : "") + (L.dalys.length ? tr(" ir " + L.dalys.length + " dalių vertės", " and the values of " + L.dalys.length + " lots") : "") +
      tr(". Šaltinis ir skaičiavimo santrauka matomi kortelės istorijoje.", ". The source and the calculation summary are shown in the card history.") });
    return r;
  }

  /* ---------------------------------------------------------------- kalba (C5) */
  /* Pastovūs užrašai HTML: data-en (tekstas), data-en-ph (placeholder), data-en-aria (aria-label); lietuviškas originalas įsimenamas data-lt*.
     Kintami tekstai - tr() piešiant. Perjungus perpiešiama viskas, rašytas lapas nekinta (saugomi tik skaičiai ir žmogaus tekstai). */
  var PUSLAPIS = { en: { title: "Justification of the estimated procurement value | G-Procure",
    desc: "Calculation of the estimated procurement value with sources: previous tender price, quantities and unit prices, market consultation or cost estimate, price index, scope, reserve and threshold check. No AI, data stays in the browser." } };
  function verskStatinius() {
    var e = en(), m = doc.querySelector('meta[name="description"]');
    if (!PUSLAPIS.lt) PUSLAPIS.lt = { title: doc.title, desc: m ? m.getAttribute("content") : "" };
    doc.documentElement.lang = V.kalba();
    doc.title = PUSLAPIS[V.kalba()].title;
    if (m) m.setAttribute("content", PUSLAPIS[V.kalba()].desc);
    [["data-en", null], ["data-en-ph", "placeholder"], ["data-en-aria", "aria-label"]].forEach(function (x) {
      var lt = x[0].replace("en", "lt");
      [].forEach.call(doc.querySelectorAll("[" + x[0] + "]"), function (el) {
        if (!el.hasAttribute(lt)) el.setAttribute(lt, x[1] ? el.getAttribute(x[1]) || "" : el.textContent);
        var v = el.getAttribute(e ? x[0] : lt);
        if (x[1]) el.setAttribute(x[1], v); else el.textContent = v;
      });
    });
    [].forEach.call(doc.querySelectorAll(".lang-switch__btn"), function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-lang") === V.kalba() ? "true" : "false"); });
    if (global.GProcureInfoPanel) global.GProcureInfoPanel.refresh();
  }
  function setLang(l) {
    if ((l !== "lt" && l !== "en") || l === V.kalba()) return;
    if (global.GP_LANG) global.GP_LANG.remember(LANG_RAKTAS, l, saugykla());
    V.kalba(l);
    verskStatinius();
    if (!L) return;
    IKLIJUOTA = {};   // įklijavimo pranešimai - ankstesne kalba
    ["vpIndeksuBusena", "vpPriskirtiBusena", "vpVeiksmuBusena"].forEach(function (id) { if ($(id)) B.slepk($(id)); });   // trumpi pranešimai - irgi
    vykdytojai(); statiniaiPaaiskinimai(); pieskSarasa(); saugKlaida();
    pieskVisa();
    // neatpažintų reikšmių klaidos ir laukų pavadinimai - nauja kalba
    Object.keys(NETINKAMI).forEach(function (id) {
      var el = $(id); if (!el) return;
      var r = V.tikrink(el.getAttribute("data-t"), NETINKAMI[id].tekstas);
      if (r.klaida) NETINKAMI[id].klaida = r.klaida;
      NETINKAMI[id].pav = laukoPav(el); zymek(el);
    });
    pieskRezultata();
  }
  [].forEach.call(doc.querySelectorAll(".lang-switch__btn"), function (b) { b.addEventListener("click", function () { setLang(b.getAttribute("data-lang")); }); });

  /* ---------------------------------------------------------------- paleidimas */
  if (global.GP_PANASIOS) PANASIOS = global.GP_PANASIOS.iklotine("#vpPanasios", { kalba: function () { return V.kalba(); }, saknis: "../", irankis: "PP-plan", kortele: function () { return L ? kortele(ID) : null; },
    veiksmas: { tekstas: function () { return tr("Naudoti kaip bazę", "Use as a base"); }, tinka: function (x) { return x.sava; }, fn: panasiaIBaze } });
  if (global.GP_IVYKIAI) global.GP_IVYKIAI.veiksmai(VEIKSMAI);
  var main = $("vpTurinys");
  main.addEventListener("input", function (ev) { if (ev.target.matches("input:not([type=radio]):not([type=checkbox]),textarea")) ivedimas(ev); });
  main.addEventListener("paste", function (ev) {   // iš Excel į „Kiekiai ir įkainiai“; vienas langelis - įprastas įklijavimas
    var el = ev.target;
    if (!el || !el.hasAttribute || !el.hasAttribute("data-vpe") || el.type === "checkbox") return;
    var t = ev.clipboardData ? ev.clipboardData.getData("text/plain") : "";
    if (!t || !/[\t\r\n]/.test(t.replace(/[\r\n]+$/, ""))) return;
    if (iklijuokEilutes(el, t)) ev.preventDefault();
  });
  main.addEventListener("change", function (ev) { if (ev.target.matches("select:not(#vpKortele):not(#vpPriskirtiKortele),input[type=checkbox]")) ivedimas(ev); });
  global.addEventListener("pagehide", function () { if (rasymas) issaugok(); });
  doc.addEventListener("visibilitychange", function () {
    if (doc.visibilityState !== "visible" || !L) return;
    if (korteles()) korteleInfo();
    if (L.kortele && !kortele(L.kortele)) B.rodyk($("vpKorteleKlaida"), { tipas: "klaida", tekstas: tr("Šio lapo kortelės šioje naršyklėje nebėra (archyvuota ar ištrinta) - vertės į ją įrašyti negalima.", "This sheet's card is no longer in this browser (archived or deleted) - the value cannot be written to it.") });
    pieskRezultata();
  });
  global.addEventListener("hashchange", function () {
    var m = /^#kortele=(.+)$/.exec(global.location.hash || "");
    if (!m) return;
    var id = ""; try { id = decodeURIComponent(m[1]); } catch (e) { return; }
    if (kortele(id) && id !== ID) { if (rasymas) issaugok(); ikelk(id); }
  });

  if (global.GProcureInfoPanel && $("infoPanelMount")) global.GProcureInfoPanel.mount({
    target: "#infoPanelMount", moduleId: "pp-plan-verte", getLang: function () { return V.kalba(); },
    content: { lt: {
      title: "Kas tai ir kaip naudotis",
      purpose: "Numatomos pirkimo vertės skaičiavimas su šaltiniais - kad vertę būtų galima paaiškinti ir patikrinti.",
      stepsTitle: "Kaip naudotis",
      steps: [
        "<b>Pasirinkite pirkimo kortelę</b> arba lapą be kortelės ir įrašykite pirkimo duomenis: vykdytoją, įstatymą, objekto rūšį ir visą sutarties trukmę su pratęsimais. Lapų be kortelės gali būti keli - vėliau lapą galima priskirti kortelei.",
        "<b>Įrašykite bazę</b> su šaltiniu: ankstesnio laimėjusio pasiūlymo kainą, faktines išlaidas, kiekius ir įkainius, rinkos konsultacijos kainas ar įkainius ir kiekį, sąmatą. Jei apimtis keičiasi ar bazė - kito objekto sutartis, pažymėkite tai prie bazės. Sąvokos paaiškintos prie „?“.",
        "<b>Kainų pokytis</b> - pasirinkite rodiklį (vartotojų, paslaugų, gamintojų kainos, darbo užmokestis, statybos sąnaudos) ir gaukite reikšmes; kitą rodiklį įrašykite ranka su šaltiniu.",
        "<b>Rezervas</b> - įrašykite procentus ir priežastį, pridėkite pasirinkimo galimybes.",
        "<b>Užfiksuokite vertę</b>, atsisiųskite Word priedą ir įrašykite vertę į kortelę."
      ],
      noteTitle: "Kaip skaičiuojama",
      note: "Skaičiuoja <b>jūsų naršyklė</b>: dirbtinis intelektas nenaudojamas, lapas niekur nesiunčiamas ir saugomas tik šioje naršyklėje. Gaunant indeksų reikšmes į Lietuvos duomenų portalą (per G-Procure serverį) siunčiamas tik rinkinio kodas ir laikotarpis. Kainų pokytis skaičiuojamas iki paskutinio paskelbto mėnesio (ar jūsų nurodytos datos) - prognozių nėra. Bazes, svorius, rezervą ir galutinę vertę pasirenka žmogus; kai vertė nuo apskaičiuotos skiriasi daugiau nei " + Math.round(V.NUOKRYPIS * 100) + " % ar lemia kitą pirkimo rūšį, nurodoma priežastis."
    }, en: {
      title: "What it is and how to use it",
      purpose: "Calculation of the estimated procurement value with sources - so that the value can be explained and checked.",
      stepsTitle: "How to use it",
      steps: [
        "<b>Choose a procurement card</b> or a sheet without a card and enter the procurement data: procuring organisation, law, type of object and the full contract duration including extensions. There can be several sheets without a card - a sheet can be assigned to a card later.",
        "<b>Enter a base</b> with its source: the previous winning tender price, actual expenditure, quantities and unit prices, market consultation prices or unit prices and quantity, a cost estimate. If the scope changes or the base is a contract for another object, mark this at the base. Terms are explained at “?”.",
        "<b>Price change</b> - choose an indicator (consumer, services or producer prices, wages, construction costs) and retrieve the values; enter another indicator manually with its source.",
        "<b>Reserve</b> - enter the percentage and the reason, add options.",
        "<b>Record the value</b>, download the Word annex and write the value to the card."
      ],
      noteTitle: "How it is calculated",
      note: "<b>Your browser</b> does the calculation: no artificial intelligence is used, the sheet is not sent anywhere and is stored only in this browser. When retrieving index values, only the data set code and the period are sent to the Lithuanian Data Portal (via the G-Procure server). The price change is calculated up to the latest published month (or the date you set) - there are no forecasts. A person chooses the bases, weights, reserve and final value; when the value differs from the calculated value by more than " + Math.round(V.NUOKRYPIS * 100) + "% or leads to another type of procurement, a reason is given."
    } }
  });
  verskStatinius();

  pradek();
  global.GP_VERTES_UI = { lapas: function () { return L; }, id: function () { return ID; }, ikelk: ikelk, issaugok: issaugok, pieskVisa: pieskVisa,
    gaukIndeksus: gaukIndeksus, word: word, iKortele: iKortele, korteles: korteles, netinkami: function () { return NETINKAMI; }, trukumai: function () { return visiTrukumai(V.skaiciuok(L)); },
    lapai: function () { return LAPAI; }, priskirk: function () { return VEIKSMAI.vpPriskirti(); }, kalba: setLang };
})(typeof window !== "undefined" ? window : this);
