/* ============================================================================
 * G-Procure  PP-plan/plano-grupes.js   (window.GP_PLANO_GRUPES)
 *
 * Metinio pirkimų plano suvestinė pagal to paties tipo pirkimų grupes (2026-11-07, naudotojo užduotis - PP-plan
 * pertvarka): kiekvienai įmonei ir grupei - kiek planuojama mažos vertės, supaprastintų ir tarptautinių pirkimų,
 * kiek jų galima pagal įstatymo vertės skaičiavimo taisykles ir kiek dar liko.
 *
 * Taisyklės (PĮ 13 str. 7-10 d., VPĮ 5 str. 7-10 d. - perskaityta e-tar, nuorodos - GP_TEISE):
 *   - to paties tipo prekių ar paslaugų ir darbų dalys sumuojamos, o taikomos nuostatos parenkamos pagal visų dalių
 *     vertę (7 d.);
 *   - kai grupės vertė siekia tarptautinio pirkimo ribą, atskiroms dalims (kiekviena mažesnė už dalių išimties ribą -
 *     GP_THRESHOLDS.DALYS) galima supaprastintas pirkimas (8 d.);
 *   - kai grupės vertė siekia mažos vertės ribą, mažos vertės pirkimas galimas dalims, kurių bendra vertė mažesnė už
 *     mažos vertės ribą (9 d.);
 *   - kai grupės vertė siekia tarptautinio pirkimo ribą, 8 ir 9 d. dalių bendra vertė - ne daugiau kaip 20 % visų dalių
 *     vertės (10 d.).
 * Kaip nustatoma, kurie pirkimai yra „to paties tipo“, - parametras `grupavimas` (žr. GRUPAVIMAS): jį nustato modulis
 * pagal VPT vertės skaičiavimo metodiką. Grynos funkcijos: nieko nesaugo ir nesiunčia, ribos - iš GP_THRESHOLDS.
 *
 * Sumos ir palyginimai su ribomis - SVEIKAIS CENTAIS (2026-11-29, išorinio audito radinys: 40 200,42 + 26 351,04 + 3 448,54 slankiuoju
 * kableliu buvo 69 999,99999999999, todėl lygiai 70 000,00 Eur grupė liko mažos vertės, nors mažos vertės dalių riba griežta).
 * Grąžinamos sumos - eurais (centai / 100), todėl moduliui niekas nesikeičia.
 * ========================================================================== */
(function (global) {
  "use strict";

  var KAT = { mv: "mv", s: "s", t: "t", cpo: "cpo", dps: "dps" };

  function bvpzSkaitmenys(bvpz) { return String(bvpz == null ? "" : bvpz).replace(/\D/g, "").slice(0, 8); }
  // Žmogaus įrašyti pavadinimai lyginami be raidžių dydžio ir pertekliniai tarpų (2026-11-07, patikra P2-D7: „Pastatas A“ ir
  // „pastatas A “ buvo du objektai), „Taip“ - ir „taip“ (P2-V11: nereguliarus mažąja raide buvo sumuojamas į grupę)
  function norm(s) { return String(s == null ? "" : s).replace(/\s+/g, " ").trim().toLowerCase(); }
  function taip(v) { return norm(v) === "taip"; }

  /* Grupės raktas. `grupavimas.skaitmenys` - kiek pirmųjų BVPŽ skaitmenų laiko pirkimus to paties tipo (prekėms ir
     paslaugoms); darbai - atskirai (`grupavimas.darbai`: "bvpz" - tais pačiais skaitmenimis, "objektas" - kiekvienas plano
     įrašas atskiras objektas, kol žmogus nesujungė - `p.objektoGrupe`). Žmogaus priskirta grupė (`p.grupe`) - pirmesnė.
     Darbų objektas (vertės skaičiavimo metodikos 22 p.): pagal vieną statinio projektą ar techninę specifikaciją (21.1 p.) -
     sumuojama nepriklausomai nuo laikotarpio (`visuMetu`), panašūs to paties statinio darbai be projekto (21.2 p.,
     `p.objektoPagrindas === "panasus"`) - per finansinius metus; pagrindo nenurodžius - kaip 21.1 p. (sumuojama daugiau) ir pasakoma. */
  /* Atskira grupė ir nereguliarus pirkimas - tik su pagrindimu (2026-11-29, išorinio audito radinys: vien įrašytas grupės pavadinimas
     75 000 Eur grupę padalindavo į dvi mažos vertės „gerai“). Abejojant pirkimai laikomi to paties tipo (vertės skaičiavimo metodikos 2.10 p.),
     o nereguliarus - tik kai sutartis nereguliaraus pobūdžio IR jos nenumatoma atnaujinti (13 p.): kol pagrindimas neįrašytas, pirkimas
     lieka automatinėje grupėje (`bePagrindimo`), o modulis prašo pagrindimo. Darbų atskira grupė - kaip iki tol (darbai grupuojami pagal objektą). */
  function turiPagrindima(p) { return norm(p.grupesPagrindimas).length >= 3; }
  function raktas(p, grupavimas) {
    var g = grupavimas || {}, n = g.skaitmenys || 3, be = null;
    // Nereguliaraus pobūdžio sutartis, kurios nenumatoma atnaujinti, - jos vertė skaičiuojama atskirai (vertės skaičiavimo metodikos 13 p.)
    if (taip(p.nereguliarus)) { if (turiPagrindima(p)) return { raktas: "n:" + p.id, kodas: null, nereguliarus: true }; be = "nereguliarus"; }
    if (!be && norm(p.grupe)) {
      if (p.rusis === "Darbai" || turiPagrindima(p)) return { raktas: "z:" + norm(p.grupe), kodas: null, zmogaus: true, pavadinimas: String(p.grupe).replace(/\s+/g, " ").trim() };
      be = "grupe";
    }
    var r = automatinis(p, g, n);
    if (r && be) r.bePagrindimo = be;
    return r;
  }
  function automatinis(p, g, n) {
    var s = bvpzSkaitmenys(p.bvpz);
    if (p.rusis === "Darbai" && g.darbai === "objektas") {
      var og = norm(p.objektoGrupe), panasus = p.objektoPagrindas === "panasus";
      return og ? { raktas: "o:" + (panasus ? "p:" : "") + og, kodas: null, objektas: true, visuMetu: !panasus,
          pagrindas: panasus ? "panasus" : p.objektoPagrindas === "projektas" ? "projektas" : null }
        : { raktas: "o:" + p.id, kodas: s.length >= n ? s.slice(0, n) : null, objektas: true };
    }
    if (s.length < n || /^0+$/.test(s)) return null;
    return { raktas: "k:" + s.slice(0, n), kodas: s.slice(0, n) };
  }

  /* Ribos grupei: mažos vertės, tarptautinė ir dalių išimties riba pagal įstatymą, rūšį ir vykdytoją
     (VPĮ - ir centrinės valdžios statusas: GP_TAISYKLES.ribos). Socialinės ir kitos specialiosios paslaugos (PĮ 4 priedas,
     VPĮ 2 priedas; `specialiosios`) - tarptautinė riba intl_special (PĮ 12 str. 1 d. 2 p., VPĮ 4 str. 1 d. 2 p.; 2026-11-07, P2-D5). */
  /* cva - naudotojo organizacijos profilyje pažymėta centrinės valdžios institucija (VPĮ; 2026-11-29, organizacijų profiliai): tada
     prekių ir paslaugų tarptautinė riba - intl_goods_cva, nors organizacijos G-Procure organizacijų sąraše nėra. */
  function grupesRibos(rezimas, darbai, vykdytojas, specialiosios, cva) {
    var T = global.GP_THRESHOLDS, R = T && T[rezimas];
    if (!R) return null;
    var rb = global.GP_TAISYKLES ? global.GP_TAISYKLES.ribos(rezimas, darbai ? "darbai" : "prekes", vykdytojas) : null;
    var D = T.DALYS || {};
    var tarpt = specialiosios && !darbai && R.intl_special ? R.intl_special : cva && !darbai && rezimas === "VPI" && R.intl_goods_cva ? R.intl_goods_cva
      : rb ? rb.tarptautine : (darbai ? R.intl_works : R.intl_goods);
    return {
      maza: darbai ? R.mv_works : R.mv_goods,
      tarptautine: tarpt,
      specialiosios: !!(specialiosios && !darbai && R.intl_special),
      dalis: darbai ? D.darbai : D.prekes_paslaugos,
      proc: D.dalisProc || 20
    };
  }

  // Centais: 70 000,00 Eur - 7 000 000 ct; reikšmė su daugiau nei 2 skaitmenimis po kablelio apvalinama iki cento (įvesties taisyklė)
  function centai(v) { return typeof v === "number" && isFinite(v) && v > 0 ? Math.round(v * 100) : 0; }
  function sumaC(a) { return a.reduce(function (s, p) { return s + centai(p.verte); }, 0); }
  function suma(a) { return sumaC(a) / 100; }

  /* Vienos grupės analizė. items - vienos įmonės (vieno įstatymo) to paties tipo pirkimai.
     kategorija(p) -> "mv" | "s" | "t" | "cpo" | "dps" | null (būdas nenurodytas ar neatpažintas). */
  function analizuok(items, rb, kategorija) {
    var TC = sumaC(items), T = TC / 100;
    var mazaC = Math.round(rb.maza * 100), tarptC = Math.round(rb.tarptautine * 100), dalisC = Math.round(rb.dalis * 100);
    var kat = { mv: [], s: [], t: [], cpo: [], dps: [], be: [] };
    items.forEach(function (p) { var k = kategorija(p); (kat[k] || kat.be).push(p); });
    var sum = {}; Object.keys(kat).forEach(function (k) { sum[k] = suma(kat[k]); });
    var lygis = TC >= tarptC ? "t" : TC >= mazaC ? "s" : "mv";
    var r = { verte: T, lygis: lygis, ribos: rb, kat: kat, sum: sum, pastabos: [], busena: "gerai" };
    // Pirkimas be vertės į sumą nepatenka - grupės lygis ir likučiai gali būti per maži (P2-D6: grupė rodyta tvarkinga)
    var beVertes = items.filter(function (p) { return !(centai(p.verte) > 0); });
    if (beVertes.length) r.pastabos.push({ id: "be_vertes", lygis: "tikrinti", items: beVertes });

    // Be būdo - į išimtis įskaičiuojami pagal savo vertę (kaip būtų perkami savo verte), ir tai pasakoma
    var beMv = kat.be.filter(function (p) { return centai(p.verte) < mazaC; });
    var beS = kat.be.filter(function (p) { var c = centai(p.verte); return c >= mazaC && c < tarptC; });
    var mvC = sumaC(kat.mv) + sumaC(beMv);
    r.mvSum = mvC / 100;

    if (lygis === "mv") {
      r.mvLiko = (mazaC - TC) / 100;                // kiek dar galima, kol visa grupė lieka mažos vertės
      r.sLiko = null; r.isimtysLiko = null;
      if (items.length > 1 && (mazaC - TC) * 100 < mazaC * 15) r.pastabos.push({ id: "arti_mazos", lygis: "tikrinti" });
    } else {
      // 9 d.: mažos vertės dalių bendra vertė - mažesnė už mažos vertės ribą
      r.mvLiko = (mazaC - mvC) / 100;
      if (mvC >= mazaC) r.pastabos.push({ id: "mv_dalys", lygis: "klaida", suma: r.mvSum });
      else if ((mazaC - mvC) * 100 < mazaC * 15 && kat.mv.length) r.pastabos.push({ id: "mv_dalys_arti", lygis: "tikrinti", suma: r.mvSum });
    }
    if (lygis === "s") {
      r.sLiko = (tarptC - TC) / 100;                // kiek dar galima, kol grupė nepasiekia tarptautinės ribos
      if ((tarptC - TC) * 100 < tarptC * 10) r.pastabos.push({ id: "arti_tarptautines", lygis: "tikrinti" });
      r.isimtysLiko = null;
    }
    if (lygis === "t") {
      // 8 d.: supaprastinta tvarka - tik dalims, kurių kiekviena mažesnė už dalių išimties ribą; 10 d.: 8 ir 9 d. dalys <= 20 %
      // 20 % lyginama sveikais skaičiais: išimtys * 100 <= grupė * 20 (be tarpinio apvalinimo)
      var sVirs = kat.s.concat(beS).filter(function (p) { return centai(p.verte) >= dalisC; });
      var sDalys = kat.s.concat(beS).filter(function (p) { return centai(p.verte) < dalisC; });
      var isC = sumaC(sDalys) + mvC, virs = isC * 100 > TC * rb.proc;
      r.isimtys = isC / 100; r.isimtysRiba = Math.floor(TC * rb.proc / 100) / 100; r.isimtysLiko = (Math.floor(TC * rb.proc / 100) - isC) / 100;
      r.isimtysProc = TC > 0 ? isC / TC * 100 : 0;
      r.sLiko = null;
      if (sVirs.length) r.pastabos.push({ id: "s_dalis_virs", lygis: "klaida", items: sVirs });
      if (virs) r.pastabos.push({ id: "isimtys_virs", lygis: "klaida" });
      else if (isC > 0 && (TC * rb.proc - isC * 100) < TC * rb.proc * 0.15) r.pastabos.push({ id: "isimtys_arti", lygis: "tikrinti" });
    }
    if (kat.be.length) r.pastabos.push({ id: "be_budo", lygis: "info", items: kat.be });
    // Skirtingi pirmi 5 BVPŽ skaitmenys prekių grupėje - žmogus gali įvertinti, ar tai ne to paties tipo prekės (vertės skaičiavimo
    // metodikos 2.9 p.: skiriasi 5 skaitmenys IR prekės neskirtos panašiam naudojimui arba ne vieno tiekėjo asortimentas). Paslaugų išimtis
    // (2.7 p.) 5 skaitmenų nereikalauja - tik kita teikimo sritis arba ne vienas tiekėjas (2026-11-29, audito radinys), todėl paslaugoms -
    // atskira pastaba, kai grupėje skirtingų BVPŽ kodų paslaugos.
    var prekes = items.filter(function (p) { return p.rusis === "Prekės"; }), paslaugos = items.filter(function (p) { return p.rusis === "Paslaugos"; });
    var penki = unikalus(prekes.map(function (p) { return bvpzSkaitmenys(p.bvpz).slice(0, 5); }).filter(function (x) { return x.length === 5; }));
    if (penki.length > 1) r.pastabos.push({ id: "skirtingi_5", lygis: "info", kodai: penki });
    var astuoni = unikalus(paslaugos.map(function (p) { return bvpzSkaitmenys(p.bvpz); }).filter(function (x) { return x.length === 8; }));
    if (astuoni.length > 1) r.pastabos.push({ id: "paslaugu_sritis", lygis: "info", kodai: astuoni.slice(0, 6) });
    r.busena = busena(r.pastabos);
    return r;
  }
  function busena(pastabos) {
    return pastabos.some(function (x) { return x.lygis === "klaida"; }) ? "klaida"
      : pastabos.some(function (x) { return x.lygis === "tikrinti"; }) ? "tikrinti" : "gerai";
  }

  /* Visas planas: grupės pagal įmonę (įstatymą), rūšį (darbai - atskirai) ir grupavimo taisyklę.
     o: { imone(p) -> { kodas, rezimas, org } | null, kategorija(p), grupavimas, metai(p)?, metaiFiltras? }
     Grąžina { grupes: [...], nepatikrinti: { imone, rusis, bvpz } }. */
  /* o.bvpzTinka(p) - false, kai BVPŽ kodo žodyne nėra (modulis tikrina žodynu): toks pirkimas į grupes neįtraukiamas, kad
     neegzistuojantis kodas (pvz., 99999999-9) nesudarytų „999“ grupės (2026-11-29, audito radinys). Raktas apima ir įstatymą: tos pačios
     organizacijos pirkimai pagal PĮ ir pagal VPĮ (mišrios veiklos organizacija) - skirtingos grupės. */
  function grupuok(procs, o) {
    var map = {}, nep = { imone: [], rusis: [], bvpz: [] }, beObjekto = {};
    (procs || []).forEach(function (p) {
      if (o.metaiFiltras && o.metai && o.metai(p) !== o.metaiFiltras) return;
      var im = o.imone(p);
      if (!im) { nep.imone.push(p); return; }
      if (p.rusis !== "Prekės" && p.rusis !== "Paslaugos" && p.rusis !== "Darbai") { nep.rusis.push(p); return; }
      if (o.bvpzTinka && !o.bvpzTinka(p)) { nep.bvpz.push(p); return; }
      var r = raktas(p, o.grupavimas);
      if (!r) { nep.bvpz.push(p); return; }
      var darbai = p.rusis === "Darbai";
      var k = im.kodas + "|" + im.rezimas + "|" + (darbai ? "d" : "pp") + "|" + r.raktas;
      if (!map[k]) map[k] = { raktas: k, imone: im.kodas, rezimas: im.rezimas, org: im.org, cva: !!im.cva, darbai: darbai,
        kodas: r.kodas, zmogaus: !!r.zmogaus, objektas: !!r.objektas, nereguliarus: !!r.nereguliarus, pavadinimas: r.pavadinimas || null,
        visuMetu: !!r.visuMetu, pagrindas: r.pagrindas || null, items: [], bePagrindimo: [] };
      map[k].items.push(p);
      if (r.bePagrindimo) map[k].bePagrindimo.push({ p: p, kas: r.bePagrindimo });
      // Darbai be objekto: kiekvienas plano įrašas - atskiras objektas, bet jei tai to paties statinio ar projekto darbai, jie sumuojami
      // (vertės skaičiavimo metodikos 21-22 p.) - kai tos pačios rūšies (tie patys 3 BVPŽ skaitmenys) darbų be objekto organizacijoje keli,
      // objekto tapatumas nenustatytas, ne „gerai“
      if (darbai && r.objektas && !norm(p.objektoGrupe)) { var bk = im.kodas + "|" + im.rezimas + "|" + (bvpzSkaitmenys(p.bvpz).slice(0, 3) || "?"); (beObjekto[bk] = beObjekto[bk] || []).push(k); }
    });
    var grupes = Object.keys(map).map(function (k) {
      var g = map[k];
      // specialiosios paslaugos - tik kai visi grupės pirkimai tokie; mišri grupė - bendra (mažesnė) riba ir pastaba
      var sp = !g.darbai && g.items.filter(function (p) { return p.rusis === "Paslaugos" && taip(p.specialiosios); }).length;
      g.specialiosios = !!sp && sp === g.items.length;
      var rb = grupesRibos(g.rezimas, g.darbai, g.org, g.specialiosios, g.cva);
      if (!rb) return null;
      var a = analizuok(g.items, rb, o.kategorija);
      /* BVPŽ kodas įstatymo priede, o ar tai specialiosios paslaugos, žmogus dar nenurodė (2026-12-29: 300 000 Eur socialinės paslaugos iškart gaudavo
         klaidą pagal bendrą ribą). Kai visi grupės pirkimai pažymėti arba gali būti tokie ir su specialiųjų paslaugų riba klaidų nebūtų - ne klaida, o
         klausimas; ribos ir lygis lieka bendri, kol žmogus nepažymi. o.galiSpecialiosios(p) - modulio funkcija (BVPŽ žodynas čia nežinomas). */
      var gali = !g.darbai && !g.specialiosios && a.pastabos.some(function (x) { return x.lygis === "klaida"; }) && o.galiSpecialiosios
        && g.items.every(function (p) { return p.rusis === "Paslaugos" && (taip(p.specialiosios) || o.galiSpecialiosios(p)); });
      if (gali) {
        var rs = grupesRibos(g.rezimas, false, g.org, true, g.cva), as = analizuok(g.items, rs, o.kategorija);
        gali = !as.pastabos.some(function (x) { return x.lygis === "klaida"; });
        if (gali) a.pastabos = a.pastabos.filter(function (x) { return x.lygis !== "klaida"; })
          .concat([{ id: "gali_specialiosios", lygis: "tikrinti", riba: rs.tarptautine, items: g.items.filter(function (p) { return !taip(p.specialiosios); }) }]);
      }
      if (sp && !g.specialiosios && !gali) a.pastabos.push({ id: "specialiosios_misri", lygis: "tikrinti" });
      if (g.objektas && g.visuMetu && !g.pagrindas) a.pastabos.push({ id: "objekto_pagrindas", lygis: "info" });
      if (g.bePagrindimo.length) a.pastabos.push({ id: "be_pagrindimo", lygis: "tikrinti", items: g.bePagrindimo.map(function (x) { return x.p; }), kas: unikalus(g.bePagrindimo.map(function (x) { return x.kas; })) });
      var bk2 = g.objektas && !norm(g.items[0].objektoGrupe) ? g.imone + "|" + g.rezimas + "|" + (bvpzSkaitmenys(g.items[0].bvpz).slice(0, 3) || "?") : null;
      var bo = bk2 && beObjekto[bk2];
      if (bo && bo.length > 1) a.pastabos.push({ id: "objektas_nenurodytas", lygis: "tikrinti", kiek: bo.length, kodas: bvpzSkaitmenys(g.items[0].bvpz).slice(0, 3) || null });
      a.busena = busena(a.pastabos);
      Object.keys(a).forEach(function (x) { g[x] = a[x]; });
      g.rusys = unikalus(g.items.map(function (p) { return p.rusis; }));
      return g;
    }).filter(Boolean);
    return { grupes: grupes, nepatikrinti: nep };
  }

  function unikalus(a) { var s = {}; return a.filter(function (x) { return s[x] ? false : (s[x] = true); }); }

  /* Neplaninis (ar naujas) pirkimas: kokį pirkimą galima atlikti, pridėjus V eurų prie grupės g (ar naujos grupės, kai
     g - null; tada reikia rezimas, darbai, org). Grąžina { galima: ["mv"|"s"|"t"], lygis, nauja, kodel: [...] }. */
  function naujas(g, V, kontekstas) {
    var rb = g ? g.ribos : grupesRibos(kontekstas.rezimas, kontekstas.darbai, kontekstas.org, kontekstas.specialiosios, kontekstas.cva);
    var VC = centai(V);
    if (!rb || !(VC > 0)) return null;
    var mazaC = Math.round(rb.maza * 100), tarptC = Math.round(rb.tarptautine * 100), dalisC = Math.round(rb.dalis * 100);
    var T0C = g ? centai(g.verte) : 0, TC = T0C + VC, mv0C = g ? centai(g.mvSum) : 0, is0C = g && g.lygis === "t" ? centai(g.isimtys) : 0;
    var out = { verte: TC / 100, buvo: T0C / 100, lygis: TC >= tarptC ? "t" : TC >= mazaC ? "s" : "mv", ribos: rb, kodel: [] };
    if (out.lygis === "mv") { out.galima = ["mv", "s", "t"]; out.kodel.push("grupe_mv"); return out; }
    var mvGalima = mv0C + VC < mazaC;
    if (out.lygis === "s") {
      out.galima = mvGalima ? ["mv", "s", "t"] : ["s", "t"];
      out.kodel.push(mvGalima ? "mv_dalis_galima" : "mv_dalis_negalima");
      return out;
    }
    // Grupė pasiekia tarptautinę ribą: išimtys (8 ir 9 d.) - kartu ne daugiau kaip 20 % visų dalių vertės (10 d.).
    // Kai grupė ribą pasiekia tik su šiuo pirkimu, ankstesni pirkimai irgi tampa dalimis - jų išimtys perskaičiuojamos.
    // (kaip analizuok(): be būdo mažesni už MV ribą - mažos vertės dalys, kiti - supaprastintos, jei mažesni už dalies ribą)
    var ankstesnesC = g ? (g.lygis === "t" ? is0C : mv0C + sumaC(g.kat.s.concat(g.kat.be.filter(function (p) { return centai(p.verte) >= mazaC; }))
      .filter(function (p) { return centai(p.verte) < dalisC; }))) : 0;
    var sGalima = VC < dalisC && (ankstesnesC + VC) * 100 <= TC * rb.proc;
    out.galima = ["t"];
    if (sGalima) out.galima.unshift("s");
    if (sGalima && mvGalima) out.galima.unshift("mv");
    out.isimtys = ankstesnesC / 100; out.isimtysRiba = Math.floor(TC * rb.proc / 100) / 100;
    out.kodel.push(VC >= dalisC ? "dalis_per_didele" : (ankstesnesC + VC) * 100 > TC * rb.proc ? "isimtys_virs" : "isimtys_galima");
    if (sGalima && !mvGalima) out.kodel.push("mv_dalis_negalima");
    if (g && g.lygis !== "t") {
      out.kodel.push("tampa_tarptautine");
      // Jau suplanuoti pirkimai, kurie su šiuo pirkimu taip pirkti nebegali (P2-D4): supaprastinti, ne mažesni už dalių
      // išimties ribą, - tik tarptautiniu būdu; ir kai jau suplanuotos išimtys pačios viršija 20 %
      out.paveikti = g.kat.s.concat(g.kat.be.filter(function (p) { return centai(p.verte) >= mazaC; })).filter(function (p) { return centai(p.verte) >= dalisC; });
      if (out.paveikti.length) out.kodel.push("paveikti_s");
      if (ankstesnesC * 100 > TC * rb.proc) out.kodel.push("ankstesnes_virs");
    }
    return out;
  }

  global.GP_PLANO_GRUPES = { raktas: raktas, ribos: grupesRibos, analizuok: analizuok, grupuok: grupuok, naujas: naujas,
    bvpzSkaitmenys: bvpzSkaitmenys, norm: norm, taip: taip, centai: centai, suma: suma, turiPagrindima: turiPagrindima, KAT: KAT };
})(typeof window !== "undefined" ? window : this);
