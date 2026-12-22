/* ============================================================================
 * G-Procure  shared/zalieji.js   (window.GP_ZALIEJI)
 *
 * Žaliųjų reikalavimų variklis (2026-12-21, B varianto 1 etapas): iš pirkimo duomenų nustato, ar žaliojo pirkimo pareiga taikoma,
 * kuriais keliais ją galima įvykdyti (Žaliųjų pirkimų tvarkos aprašo 4 punkto papunkčiai) ir kokių minimalių kriterijų tam
 * reikia; atskirai - energijos vartojimo efektyvumo reikalavimai (įsakymas Nr. 1-154). Be DI, be DOM, nieko nesaugo ir nesiunčia.
 *
 * Reikia: teises-nuorodos.js, procurement-methods.js, zalieji-kriterijai.js (specialiosios-paslaugos.js - jei yra, lygiaverčiams įrodymams).
 *
 * KAS SPRENDŽIA: grupę pagal BVPŽ ir pavadinimą įrankis tik SIŪLO (`siulymas`), patvirtina žmogus (`sarase`, `rinkiniai`).
 * Kol neatsakyta, `vertink` grąžina `trukumai`, o ne spėjimą. Kelią (`kelias`) irgi renkasi žmogus, `siuloma` - tik užuomina.
 *
 * Naudojimas:
 *   GP_ZALIEJI.siulymas({ pavadinimas, bvpz, tipas }) -> { busena, kandidatai: [{ id, gr, kilme: ["bvpz"|"bvpz_platus"|"pavadinimas"] }] }
 *     busena: "nera" (nerasta - tai NE įrodymas, kad objekto sąraše nėra), "viena", "kelios", "platus" (kodas per bendras),
 *     "nesutampa" (kodas ir pavadinimas rodo skirtingas grupes)
 *   GP_ZALIEJI.vertink({ budas, tipas: "prekes|paslaugos|darbai", data: "YYYY-MM-DD" (procedūros pradžia), pavadinimas, bvpz,
 *     isimtis: "" | "zodine" | ..., sarase: "taip" | "ne", rinkiniai: [id], nepritaikoma: "priežastis" | "", kuroPriezastis: "iranga|rinka|kaina",
 *     projektavimas: true|false, nematerialu: "taip" | "ne", pakuote: "taip" | "ne", kelias: "4.1" | ... , dalisProc: 0-100 (jei reikalavimai tik daliai),
 *     vadybosVieta: ["kvalifikacija" | "sutartis" | "ts"], principai: ["4.4.4.1", ...] })
 *     -> { busena, pareiga, laisvas, keliai, kelias, kriterijai, susije, lygiaverciai, energija, trukumai, klaidos, pastabos, redakcija }
 *     busena: "sena_redakcija" | "netaikoma" | "neatsakyta" | "klaida" | "pasirinkti" | "parinkta"
 *
 * Testai: shared/testai.html (grupė „Žaliųjų reikalavimų variklis“).
 * ========================================================================== */
(function (global) {
  "use strict";

  var KELIAI = [
    { id: "4.1", raktas: "zal_produktu_sarasas", lt: "Visi minimalūs kriterijai", en: "All minimum criteria" },
    { id: "4.2", raktas: "zal_zenklas", lt: "I tipo ekologinis ženklas", en: "Type I ecolabel" },
    { id: "4.3", raktas: "zal_vadyba", lt: "Aplinkos apsaugos vadybos sistema", en: "Environmental management system" },
    { id: "4.4.1", raktas: "zal_orientacinis", lt: "Orientacinis aplinkai palankių prekių ir paslaugų sąrašas", en: "Indicative list of environmental goods and services" },
    { id: "4.4.2", raktas: "zal_inovacija", lt: "Aplinkai palankesnė inovacija", en: "Innovation with a lower environmental impact" },
    { id: "4.4.3", raktas: "zal_nematerialios", lt: "Nematerialios paslaugos, programinė įranga, licencijos", en: "Intangible services, software, licences" },
    { id: "4.4.4", raktas: "zal_savi_kriterijai", lt: "Savarankiškai nustatyti kriterijai", en: "Criteria set by the buyer" }
  ];
  // Kai reikalavimai taikomi tik daliai objekto, 7 punkto taisyklė (daugiau kaip 50 proc. vertės) galioja tik šiems keliams
  var DALINIAI = ["4.2", "4.3", "4.4.4"];
  // Nematerialių paslaugų ir programinės įrangos BVPŽ - užuomina 4.4.3 keliui (siūlymas, ne aprašo nuostata)
  var NEMATERIALU = ["48", "72", "66", "791", "792", "793", "794", "795", "7995", "703", "80", "73", "7131", "71241", "7135", "92312"];
  var NEMATERIALU_NE = ["7253", "7992", "7131811"];
  // Pavadinimas rodo materialų objektą (įrangos aptarnavimas, ryšių sistemos), nors kodas - IT ar konsultavimo paslaugų (2026-12-22)
  var MATERIALU = /irang|irengin|aparatur|rysi\S* (sistem|tinkl)|montav|remont/;
  // Projektavimas ir statinio statybos techninė priežiūra: ne nematerialios paslaugos (4.4.3), tinka 4.3 ir (ar) 4.4.4
  // (VPT mokymų medžiaga 2026-03-11, III-IV dalys). 71241 (galimybių studijos, konsultacijos) - ne projektavimas.
  var PROJEKT_KODAI = ["7122", "7132", "7124", "7152"], PROJEKT_NE = ["71241"];
  var PROJEKT_PAV = /projektavim|projektini\S* pasiulym|technini\S* (darbo )?projekt|statyb\S* technin\S* prieziur|technin\S* prieziur\S* .{0,30}statyb/;

  function D() { return global.GP_ZALIEJI_DUOMENYS; }
  function T() { return global.GP_TEISE; }
  function be(s) {
    return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
  }
  function cit(raktas, kalba) { return T().cit(raktas, null, kalba); }
  // 2 priedo punktas: forma tik iš GP_TEISE („zal_kriterijai“ - pats priedas)
  function citKriterijaus(p, kalba) {
    var a = cit("zal_kriterijai", kalba);
    return kalba === "en" ? a + ", point " + p : a.replace(/priedas$/, "priedo ") + p + " p.";
  }
  function rinkinys(id) {
    var r = D().RINKINIAI;
    for (var i = 0; i < r.length; i++) if (r[i].id === id) return r[i];
    return null;
  }
  function L(lt, en) { return { lt: lt, en: en }; }

  /* ---------- BVPŽ ---------- */
  function kodai(v) {
    var out = [];
    (Array.isArray(v) ? v : [v]).forEach(function (x) {
      (String(x || "").match(/\d{8}/g) || []).forEach(function (k) { if (out.indexOf(k) < 0) out.push(k); });
    });
    return out;
  }
  // Tik paslaugoms: "taip" - rodo pavadinimas, "kodas" - tik BVPŽ kodas (dar gali būti ir konsultacija), "" - nerodo
  function projektavimas(ctx) {
    if (ctx.projektavimas === true) return "taip";
    if (ctx.projektavimas === false || ctx.tipas !== "paslaugos") return "";
    if (PROJEKT_PAV.test(be(ctx.pavadinimas))) return "taip";
    return kodai(ctx.bvpz).some(function (k) { return pradzia(k, PROJEKT_KODAI) && !pradzia(k, PROJEKT_NE); }) ? "kodas" : "";
  }
  // Sprendžia pagrindinis (pirmas) kodas: papildomas IT ar konsultavimo kodas paslaugos nematerialia nepaverčia
  function nematerialusKodas(ctx) {
    var k = kodai(ctx.bvpz)[0];
    return !!k && pradzia(k, NEMATERIALU) && !pradzia(k, NEMATERIALU_NE) && !MATERIALU.test(be(ctx.pavadinimas).replace(/programin\S* irang\S*/g, " "));
  }
  function saknis(k) { return k.slice(0, 2) + k.slice(2).replace(/0+$/, ""); }
  function pradzia(k, sar) { return (sar || []).some(function (p) { return k.indexOf(p) === 0; }); }
  // "tikslus" - kodas grupės viduje; "platus" - kodas apima grupę kaip dalį; "" - nesusijęs
  function kodasTinka(k, irasas) {
    var s = saknis(k);
    if (pradzia(k, irasas.bvpz)) return pradzia(k, irasas.isskyrus) ? "" : "tikslus";
    if ((irasas.platus || []).indexOf(s) >= 0) return "platus";
    return (irasas.bvpz || []).some(function (p) { return p.length > s.length && p.indexOf(s) === 0; }) ? "platus" : "";
  }
  function zodziai(pav, irasas) {
    if (!pav || !irasas.z || !new RegExp(irasas.z).test(pav)) return false;
    // išimtis (pvz., srovės transformatoriai): ją išėmus turi likti dar bent vienas atitikimas
    if (irasas.ne) return new RegExp(irasas.z).test(pav.replace(new RegExp(irasas.ne + "\\S*", "g"), " "));
    return true;
  }

  /* Produktų grupių siūlymas. Niekada nesako „sąraše nėra“ - tik „nerasta“. */
  function siulymas(ctx) {
    ctx = ctx || {};
    var pav = be(ctx.pavadinimas), kk = kodai(ctx.bvpz), rasta = [], platus = [];
    // paslaugų ir darbų kodai (45, 50-98) prekių grupės nerodo
    var kg = ctx.tipas === "prekes" ? kk.filter(function (k) { return !/^(45|[5-9])/.test(k); }) : kk;
    D().RINKINIAI.forEach(function (r) {
      if (ctx.tipas && r.tipai.indexOf(ctx.tipas) < 0) return;
      var kilme = [], tk = kg.map(function (k) { return kodasTinka(k, r); });
      var pagalPav = zodziai(pav, r);
      // pavadinimas aiškiai rodo kitą objektą (tvora, elektros tinklas): vien BVPŽ kodas tada grupės nerodo
      var kitas = !pagalPav && r.kitas && new RegExp(r.kitas).test(pav);
      if (tk.indexOf("tikslus") >= 0 && !kitas) kilme.push("bvpz");
      else if (tk.indexOf("platus") >= 0 && !kitas) kilme.push("bvpz_platus");
      if (pagalPav) kilme.push("pavadinimas");
      if (!kilme.length) return;
      var ir = { id: r.id, gr: r.gr, pav: r.pav, kilme: kilme };
      if (kilme.length === 1 && kilme[0] === "bvpz_platus") platus.push(ir); else rasta.push(ir);
    });
    var pagalKoda = rasta.filter(function (x) { return x.kilme.indexOf("bvpz") >= 0; });
    var tikPav = rasta.filter(function (x) { return x.kilme.indexOf("bvpz") < 0; });
    var busena = !rasta.length ? (platus.length ? "platus" : "nera") : rasta.length === 1 ? "viena" : "kelios";
    // kodas rodo vieną grupę, pavadinimas - kitą; arba pavadinimas rodo grupę, o konkretus kodas į ją nepatenka
    if (tikPav.length && kg.length && (pagalKoda.length
      ? !pagalKoda.some(function (x) { return tikPav.some(function (y) { return y.gr === x.gr; }) || x.kilme.indexOf("pavadinimas") >= 0; })
      : !tikPav.some(function (x) { return x.kilme.indexOf("bvpz_platus") >= 0; }))) busena = "nesutampa";
    rasta.sort(function (a, b) { return b.kilme.length - a.kilme.length; });
    return { busena: busena, kandidatai: rasta.concat(rasta.length ? [] : platus), kodai: kk };
  }

  /* ---------- Pirkimo būdas ---------- */
  function budas(id) {
    var M = global.GP_METHODS;
    var m = id && M && M.byId ? M.byId(id) : null;
    if (!m && id && M && M.LIST) m = M.LIST.filter(function (x) { return x.id === id; })[0] || null;
    return m;
  }
  // 5 punktas: neskelbiamos derybos ir neskelbiama mažos vertės apklausa. null - iš būdo neaišku.
  function laisvas(id) {
    var m = budas(id);
    if (!m) return null;
    if (m.procedura === "neskelb_derybos") return true;
    if (m.rezimas === "mazos_vertes") return m.skelbiama === false ? true : m.skelbiama === true ? false : null;
    return false;
  }
  function specialioji(ctx) {
    var S = global.GP_SPEC_PASLAUGOS;
    if (ctx.tipas !== "paslaugos" || !S || !S.tikrink) return false;
    return kodai(ctx.bvpz).some(function (k) { return !!S.tikrink(k); });
  }
  // Lygiaverčiai aplinkos apsaugos vadybos įrodymai: "priimami" | "tik_objektyvios" | "" (būdas nežinomas)
  function lygiaverciai(ctx) {
    var m = budas(ctx.budas);
    if (specialioji(ctx)) return "priimami";
    if (!m || !m.rezimas) return "";
    return m.rezimas === "tarptautinis" ? "tik_objektyvios" : "priimami";
  }

  /* ---------- Energijos vartojimo efektyvumas (įsakymas Nr. 1-154) ---------- */
  function energija(ctx) {
    ctx = ctx || {};
    var pav = be(ctx.pavadinimas), kk = kodai(ctx.bvpz), m = budas(ctx.budas);
    var prekes = D().ENERGIJA.filter(function (e) {
      return kk.some(function (k) { return kodasTinka(k, e) === "tikslus"; }) || zodziai(pav, e);
    });
    var r = { prekes: prekes, privaloma: null, cit: "", pastabos: [] };
    var raktas = ctx.tipas === "paslaugos" || ctx.tipas === "darbai" ? "enefekt_paslaugos"
      : prekes.length && prekes.every(function (e) { return e.padangos; }) ? "enefekt_padangos" : "enefekt_prekes";
    r.raktas = raktas; r.cit = cit(raktas);
    if (raktas === "enefekt_paslaugos") r.pastabos.push(L(
      "Paslaugoms ir darbams reikalavimai taikomi tik naujoms sąrašo prekėms, kurias tiekėjas įsigyja sutarčiai vykdyti (" + cit(raktas) + ").",
      "For services and works the requirements apply only to new listed products the supplier buys to perform the contract (" + cit(raktas, "en") + ")."));
    if (!prekes.length) return r;
    if (m && m.rezimas === "mazos_vertes") {
      r.privaloma = false;
      r.pastabos.push(L("Mažos vertės pirkimuose energijos efektyvumo reikalavimai rekomendaciniai (" + cit("enefekt_mazos_vertes") + ").",
        "In low-value procurement the energy efficiency requirements are recommended (" + cit("enefekt_mazos_vertes", "en") + ")."));
    } else if (m && m.rezimas) r.privaloma = true;
    if (prekes.some(function (e) { return e.padangos; })) r.pastabos.push(L(
      "Padangoms reikalavimai nesutampa: " + cit("enefekt_padangos") + " reikalauja aukščiausios klasės ES rinkoje, " + citKriterijaus("33") + " - vienos iš dviejų aukščiausių Lietuvos rinkoje. Abu įvykdo aukščiausia klasė.",
      "Tyre requirements differ: " + cit("enefekt_padangos", "en") + " requires the highest class on the EU market, " + citKriterijaus("33", "en") + " one of the two highest on the Lithuanian market. The highest class meets both."));
    else if (raktas === "enefekt_prekes") r.pastabos.push(L(
      "Klasės vertinamos pagal ES rinką (" + cit(raktas) + "), o žaliojo pirkimo kriterijuose - pagal Lietuvos rinką. Kai jos skiriasi, taikykite griežtesnį reikalavimą.",
      "Classes are assessed on the EU market (" + cit(raktas, "en") + "), while the green procurement criteria refer to the Lithuanian market. Where they differ, apply the stricter requirement."));
    r.pastabos.push(L("Nukrypti galima tik nustatytais atvejais (" + cit("enefekt_nukrypimas") + "), pagrindus rašytine analize (" + cit("enefekt_analize") + ").",
      "Deviations are allowed only in specified cases (" + cit("enefekt_nukrypimas", "en") + ") and must be supported by a written analysis (" + cit("enefekt_analize", "en") + ")."));
    prekes.forEach(function (e) { if (e.pastaba) r.pastabos.push(e.pastaba); });
    return r;
  }

  /* ---------- Kelias ir kriterijai ---------- */
  function data(s) { return /^\d{4}-\d{2}-\d{2}$/.test(String(s || "")) ? String(s) : ""; }

  function vertink(ctx) {
    ctx = ctx || {};
    var d = D(), r = { busena: "", pareiga: null, laisvas: null, keliai: [], kelias: "", kriterijai: [], susije: [], lygiaverciai: "", energija: null,
      trukumai: [], klaidos: [], pastabos: [], redakcija: d.REDAKCIJA.aprasas };
    function truksta(id, lt, en) { r.trukumai.push({ id: id, tekstas: L(lt, en) }); }
    function klaida(id, lt, en) { r.klaidos.push({ id: id, tekstas: L(lt, en) }); }
    function pastaba(lt, en) { r.pastabos.push(L(lt, en)); }
    var dt = data(ctx.data), rinkiniai = (ctx.rinkiniai || []).map(rinkinys).filter(Boolean);

    // 0. Redakcija: iki 2026-05-11 pradėtos procedūros tęsiamos pagal ankstesnes nuostatas - jų čia nėra, todėl išvados nedaroma
    if (dt && dt < r.redakcija.nuo) {
      r.busena = "sena_redakcija";
      pastaba("Procedūra pradėta iki " + r.redakcija.nuo + ": taikoma ankstesnė " + T().aktas("ZALIEJI").trumpai.replace("aprašas", "aprašo") + " redakcija. Jos kriterijų čia nėra - žr. e-tar.",
        "The procedure started before " + r.redakcija.nuo + ": the earlier version of the Green Procurement Rules applies. Its criteria are not included here; see e-tar.");
      return r;
    }
    if (!dt) pastaba("Procedūros pradžios data nenurodyta - taikoma redakcija, galiojanti nuo " + r.redakcija.nuo + ".",
      "The procedure start date is not given; the version in force from " + r.redakcija.nuo + " is applied.");
    else d.PROJEKTAI.forEach(function (p) {
      if (dt >= p.nuo) pastaba("Nuo " + p.nuo + " taisyklės gali keistis: " + p.lt + " (projektas Nr. " + p.nr + ", nepriimtas). Prieš skelbdami patikrinkite galiojančią redakciją.",
        "The rules may change from " + p.nuo + ": " + p.en + " (draft No " + p.nr + ", not adopted). Check the version in force before publishing.");
    });

    // 1. Pareiga ir jos išimtys
    if (ctx.isimtis) {
      if (!d.ISIMTYS[ctx.isimtis]) klaida("isimtis", "Nežinoma pareigos išimtis.", "Unknown exemption.");
      else {
        r.busena = "netaikoma"; r.pareiga = false;
        pastaba("Pareiga netaikoma: " + d.ISIMTYS[ctx.isimtis].lt.charAt(0).toLowerCase() + d.ISIMTYS[ctx.isimtis].lt.slice(1) + " (" + cit("zal_pareiga") + ").",
          "The obligation does not apply: " + d.ISIMTYS[ctx.isimtis].en.charAt(0).toLowerCase() + d.ISIMTYS[ctx.isimtis].en.slice(1) + " (" + cit("zal_pareiga", "en") + ").");
        return r;
      }
    }
    r.pareiga = true;
    r.lygiaverciai = lygiaverciai(ctx);
    r.energija = energija(ctx);

    // 2. Kas perkama
    var tipas = ["prekes", "paslaugos", "darbai"].indexOf(ctx.tipas) >= 0 ? ctx.tipas : "";
    if (!tipas) truksta("tipas", "Kas perkama: prekės, paslaugos ar darbai", "What is being bought: goods, services or works");
    var m = budas(ctx.budas);
    if (!m) truksta("budas", "Pirkimo būdas", "Procurement procedure");
    r.laisvas = laisvas(ctx.budas);
    if (m && r.laisvas === null) truksta("skelbiama", "Ar mažos vertės pirkimas skelbiamas", "Whether the low-value procurement is published");
    if (r.laisvas) pastaba("Pirkimas neskelbiamas, todėl galima rinktis bet kurį kelią, nesvarbu, ar objektas yra produktų sąraše (" + cit("zal_neskelbiami") + "). Pareiga vykdyti žaliąjį pirkimą išlieka.",
      "The procurement is not published, so any path may be chosen whether or not the object is on the product list (" + cit("zal_neskelbiami", "en") + "). The obligation to buy green remains.");

    if (ctx.budas === "MV-NZ") pastaba("Jei sutartis bus sudaroma žodžiu, pareiga netaikoma (" + cit("zal_pareiga") + ") - pažymėkite išimtį.",
      "If the contract is concluded orally, the obligation does not apply (" + cit("zal_pareiga", "en") + "); mark the exemption.");

    // 3. Ar objektas produktų sąraše
    var sarase = ctx.sarase === "taip" ? true : ctx.sarase === "ne" ? false : null;
    if (sarase === null) truksta("sarase", "Ar pirkimo objektas yra produktų sąraše (Aprašo 1 priedas)", "Whether the object is on the product list (Annex 1 to the Rules)");
    if (sarase && !rinkiniai.length) truksta("rinkiniai", "Kuriai produktų grupei objektas priklauso", "Which product group the object belongs to");
    if (sarase === false && rinkiniai.length) klaida("sarase", "Nurodyta, kad objekto sąraše nėra, bet pasirinkta produktų grupė.", "The object is marked as not on the list, but a product group is selected.");
    if (tipas) rinkiniai.forEach(function (x) {
      if (x.tipai.indexOf(tipas) < 0) klaida("tipas_" + x.id, "Grupė „" + x.pav.lt + "“ neskirta pasirinktai pirkimo rūšiai.", "The group “" + x.pav.en + "” does not fit the selected type of procurement.");
    });
    var projekt = rinkiniai.some(function (x) { return x.projektavimas; }) ? "taip" : projektavimas(ctx);
    var nepritaikoma = String(ctx.nepritaikoma || "").trim();
    var kuras = rinkiniai.length > 0 && rinkiniai.every(function (x) { return x.kuras; });
    var kuroP = { iranga: 1, rinka: 1, kaina: 1 }[ctx.kuroPriezastis] ? ctx.kuroPriezastis : "";
    if (kuroP && !kuras) klaida("kuras", "Kuro ir degalų išimtis (" + cit("zal_kuro_isimtis") + ") taikoma tik kurui ir degalams.", "The fuel exception (" + cit("zal_kuro_isimtis", "en") + ") applies only to fuels.");

    // 4. Keliai. tinka: true | false | "salyga" (sprendžia žmogus)
    var laisvi = r.laisvas === true || (kuras && !!kuroP);
    var nemat = nematerialusKodas(ctx);
    var programine = tipas === "prekes" && kodai(ctx.bvpz).some(function (k) { return k.indexOf("48") === 0 && k.indexOf("488") !== 0; });
    function kelias(id) {
      var ne = sarase === true && !laisvi;     // sąraše: 4.3 ir 4.4 skirti tik ne sąrašo produktams
      if (id === "4.1") {
        if (sarase !== true) return [false, L("Tik produktų sąraše esantiems objektams.", "Only for objects on the product list.")];
        if (nepritaikoma) return [false, L("Nurodyta, kad minimalūs kriterijai objektui nepritaikomi.", "The minimum criteria are marked as not applicable to the object.")];
        return [true, L("Objektas yra produktų sąraše: taikomi visi jo grupės kriterijai.", "The object is on the product list: all criteria of its group apply.")];
      }
      if (id === "4.2") return ["salyga", L("Tinka, jei tokiam objektui yra I tipo ekologinis ženklas; visada priimkite lygiavertį įrodymą.", "Suitable if a Type I ecolabel exists for the object; always accept equivalent evidence.")];
      if (id === "4.4.4" && sarase === true && nepritaikoma) return [true, L("Minimalūs kriterijai nepritaikomi, bet pirkimas vis tiek turi būti žaliasis - kriterijus nustatote patys.", "The minimum criteria cannot be applied, but the procurement must still be green, so you set the criteria.")];
      if (ne) return [false, L("Objektas yra produktų sąraše, o šis kelias skirtas tik sąraše nesantiems.", "The object is on the product list; this path is only for objects not on it.")];
      if (id === "4.3") {
        if (tipas === "prekes") return [false, L("Netaikoma prekėms - tik paslaugoms ir darbams.", "Not for goods, only for services and works.")];
        return [true, L("Tiekėjas paslaugai ar darbams taiko aplinkos apsaugos vadybos sistemą. Reikalavimas turi būti būtinas ir proporcingas objektui - įvertinkite, ar jis neriboja konkurencijos.",
          "The supplier applies an environmental management system to the services or works. The requirement must be necessary and proportionate to the object; assess whether it restricts competition.")];
      }
      if (id === "4.4.1") return ["salyga", L("Tinka, jei objektas yra orientaciniame sąraše (Reglamentas (ES) 2015/2174) - patikrinkite.", "Suitable if the object is on the indicative list (Regulation (EU) 2015/2174); please check.")];
      if (id === "4.4.2") return ["salyga", L("Tinka tik naujam ar iš esmės pagerintam sprendimui; pagrįskite palyginimu su rinkoje esančiais.", "Suitable only for a new or substantially improved solution; justify by comparison with those on the market.")];
      if (id === "4.4.3") {
        if (tipas === "darbai") return [false, L("Netaikoma darbams.", "Not for works.")];
        if (tipas === "prekes") return programine || ctx.nematerialu === "taip" ? [true, L("Programinė įranga, licencijos, elektroniniai leidiniai.", "Software, licences, electronic publications.")]
          : ctx.nematerialu === "ne" ? [false, L("Prekėms - tik programinė įranga, licencijos, elektroniniai leidiniai.", "For goods, only software, licences and electronic publications.")]
          : ["salyga", L("Prekėms - tik programinė įranga, licencijos, elektroniniai leidiniai.", "For goods, only software, licences and electronic publications.")];
        if (ctx.nematerialu === "ne") return [false, L("Nurodyta, kad paslauga susijusi su materialiu objektu, tarša ar atliekomis.", "The service is marked as linked to a material object, pollution or waste.")];
        if (projekt === "taip") return [false, L("Netinka projektavimui ir statinio statybos techninei priežiūrai: jie susiję su materialaus objekto sukūrimu.", "Not for design or technical supervision of construction: they are linked to creating a material object.")];
        if (projekt && ctx.nematerialu !== "taip") return ["salyga", L("Pagal BVPŽ kodą tai gali būti projektavimas - jam šis kelias netinka. Tinka tik nematerialioms paslaugoms (pvz., konsultacijai ar studijai).", "The CPV code may mean design, for which this path is not suitable. It is suitable only for intangible services (e.g. advice or a study).")];
        return ctx.nematerialu === "taip" ? [true, L("Nematerialaus pobūdžio paslauga be reikšmingo poveikio aplinkai.", "Intangible service with no significant environmental impact.")]
          : ["salyga", L("Tinka, jei paslauga nesusijusi su materialaus objekto sukūrimu, nekelia taršos ir atliekų.", "Suitable if the service is not linked to creating a material object and causes no pollution or waste.")];
      }
      return [true, L("Pirkimo vykdytojas nustato su objektu susijusius kriterijus pagal bent vieną principą.", "The buyer sets criteria linked to the object under at least one principle.")];
    }
    if (tipas && sarase !== null) {
      r.keliai = KELIAI.map(function (k) {
        var x = kelias(k.id);
        return { id: k.id, pav: L(k.lt, k.en), raktas: k.raktas, cit: cit(k.raktas), tinka: x[0], kodel: x[1], siuloma: false };
      });
      // Paslaugoms be BVPŽ kodo kelias nesiūlomas - ar paslauga nemateriali, iš pavadinimo nespėjama
      var siulomas = sarase ? (!nepritaikoma && !(kuras && kuroP) ? "4.1" : "4.4.4")
        : programine || (ctx.nematerialu === "taip" && projekt !== "taip") || (nemat && tipas === "paslaugos" && ctx.nematerialu !== "ne" && !projekt) ? "4.4.3"
        : tipas === "prekes" ? "4.4.4" : tipas === "darbai" || kodai(ctx.bvpz).length || projekt || ctx.nematerialu === "ne" ? "4.3" : "";
      r.keliai.forEach(function (k) { k.siuloma = k.id === siulomas && k.tinka !== false; });
    }

    // 5. Pasirinktas kelias
    var K = ctx.kelias ? r.keliai.filter(function (k) { return k.id === ctx.kelias; })[0] : null;
    if (ctx.kelias && !KELIAI.some(function (k) { return k.id === ctx.kelias; })) klaida("kelias", "Nežinomas kelias „" + ctx.kelias + "“.", "Unknown path “" + ctx.kelias + "”.");
    if (K && K.tinka === false) klaida("kelias", K.cit + " kelias netinka: " + K.kodel.lt, "The path under " + cit(K.raktas, "en") + " is not suitable: " + K.kodel.en);
    if (K && K.tinka !== false) {
      r.kelias = K.id;
      if (K.id === "4.1") {
        r.kriterijai = [];
        rinkiniai.forEach(function (x) {
          x.kr.forEach(function (kr) { r.kriterijai.push(kriterijus(kr, x, r)); });
          (x.papildomai || []).forEach(function (id) { susije(id, x.id, false); });
        });
        if (ctx.pakuote !== "ne" && tipas === "prekes" && !rinkiniai.some(function (x) { return x.id === "pakuotes"; })) {
          var pk = kriterijus(rinkinys("pakuotes").kr[0], rinkinys("pakuotes"), r);
          pk.raktas = "zal_pakuote";
          if (ctx.pakuote !== "taip") pk.salyga = L("kai prekė tiekiama antrinėje pakuotėje ir tai neprieštarauja higienos normoms", "where the goods are supplied in secondary packaging and hygiene rules allow it");
          r.kriterijai.push(pk);
        }
        if (tipas === "darbai" && rinkiniai.some(function (x) { return x.gr === 12; })) pastaba("Medžiagų ir kitų produktų atitikties dokumentus tiekėjas pateikia vykdydamas sutartį (" + cit("zal_statybos_irodymai") + ").",
          "The supplier provides documents proving conformity of materials and products during contract performance (" + cit("zal_statybos_irodymai", "en") + ").");
        if (rinkiniai.some(function (x) { return x.id === "maistas"; })) pastaba("Per kalendorinius metus bent 30 proc. perkamų maisto produktų kiekio turi būti ekologiški (" + cit("zal_maisto_dalis") + ").",
          "Over the calendar year at least 30% of the food purchased by quantity must be organic (" + cit("zal_maisto_dalis", "en") + ").");
      }
      if (K.id === "4.4.4") {
        var pr = (ctx.principai || []).filter(function (p) { return d.PRINCIPAI.some(function (x) { return x.p === p; }); });
        if (!pr.length) truksta("principai", "Pagal kurį principą nustatomi kriterijai (bent vienas)", "Under which principle the criteria are set (at least one)");
        r.principai = pr;
        if (r.energija.prekes.length && r.energija.privaloma !== null) pastaba("Objektui taikomi energijos efektyvumo reikalavimai - jie dera su principu „mažiau elektros energijos“ (4.4.4.2 papunktis).",
          "Energy efficiency requirements apply to the object; they fit the principle “less electricity” (point 4.4.4.2).");
      }
      // Dalinis taikymas (7 punktas)
      if (ctx.dalisProc !== undefined && ctx.dalisProc !== null && ctx.dalisProc !== "" && Number(ctx.dalisProc) < 100) {
        var pc = Number(ctx.dalisProc);
        if (!(pc >= 0)) klaida("dalis", "Neteisinga objekto dalies vertė procentais.", "Invalid share of the object.");
        else if (DALINIAI.indexOf(K.id) < 0) klaida("dalis", K.cit + " reikalavimai turi būti taikomi visam objektui: dalinis taikymas (" + cit("zal_didesne_dalis") + ") galimas tik 4.2, 4.3 ir 4.4.4 keliams.",
          "Requirements under " + cit(K.raktas, "en") + " must cover the whole object: partial application (" + cit("zal_didesne_dalis", "en") + ") is possible only for paths 4.2, 4.3 and 4.4.4.");
        else if (!(pc > 50)) klaida("dalis", "Reikalavimai taikomi " + String(pc).replace(".", ",") + " proc. vertės: žaliajam pirkimui reikia daugiau kaip 50 proc. (" + cit("zal_didesne_dalis") + ").",
          "Requirements cover " + pc + "% of the value: a green procurement needs more than 50% (" + cit("zal_didesne_dalis", "en") + ").");
      }
      // Aplinkos apsaugos vadybos sistema: vieta ir lygiaverčiai įrodymai
      if (K.id === "4.3" || r.kriterijai.some(function (x) { return x.vadyba; })) {
        var v = ctx.vadybosVieta || [];
        if (v.length === 1 && v[0] === "kvalifikacija") klaida("vadyba_vieta", "Aplinkos apsaugos vadybos reikalavimas įrašytas tik į kvalifikaciją. Jis turi galioti atliekamoms paslaugoms ar darbams - įrašykite į techninę specifikaciją ar sutartį.",
          "The environmental management requirement is only in the qualification requirements. It must apply to the services or works performed, so include it in the technical specification or the contract.");
        if (r.lygiaverciai === "tik_objektyvios") pastaba("Lygiaverčiai įrodymai priimami tik tada, kai tiekėjas sertifikato laiku negali gauti dėl nuo jo nepriklausančių objektyvių priežasčių (" + cit("zal_vadyba") + ").",
          "Equivalent evidence is accepted only where the supplier cannot obtain the certificate in time for objective reasons beyond its control (" + cit("zal_vadyba", "en") + ").");
        else if (r.lygiaverciai === "priimami") pastaba("Priimami ir lygiaverčiai įrodymai - tiekėjo taikomų priemonių aprašymas (" + cit("zal_lygiaverciai") + ").",
          "Equivalent evidence is also accepted: a description of the supplier's measures (" + cit("zal_lygiaverciai", "en") + ").");
      }
    }
    function susije(id, is, privaloma) {
      var yra = r.susije.filter(function (x) { return x.id === id; })[0];
      if (yra) { yra.privaloma = yra.privaloma || privaloma; return; }
      if (rinkiniai.some(function (x) { return x.id === id; })) return;
      r.susije.push({ id: id, pav: rinkinys(id).pav, is: is, privaloma: privaloma });
    }
    function kriterijus(kr, x) {
      (kr.ir || []).forEach(function (id) { susije(id, x.id, true); });
      return { p: kr.p, cit: citKriterijaus(kr.p), rinkinys: x.id, tekstas: kr.t, salyga: kr.s || null, vieta: kr.vieta, vadyba: !!kr.vadyba, energija: !!kr.energija, zr: !!kr.zr,
        bent: kr.bent || 0, is: (kr.is || []).map(function (y) { return { p: y.p, cit: citKriterijaus(y.p), tekstas: y.t, zr: !!y.zr }; }), irodymai: kr.irodymai || null };
    }
    r.busena = r.klaidos.length ? "klaida" : r.trukumai.length ? "neatsakyta" : r.kelias ? "parinkta" : "pasirinkti";
    return r;
  }

  global.GP_ZALIEJI = {
    KELIAI: KELIAI, siulymas: siulymas, vertink: vertink, energija: energija, laisvas: laisvas, lygiaverciai: lygiaverciai,
    rinkinys: rinkinys, citKriterijaus: citKriterijaus
  };
})(typeof window !== "undefined" ? window : this);
