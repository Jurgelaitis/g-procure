/* G-Procure PP-report/srautas.js - SKAITMENINIS APKLAUSOS SRAUTAS: 2 etapo prototipas (GP_SRAUTAS, 2026-11-29).
   Naudotojo užduotis: nuo rankinio suvedimo ir importo - prie viso skaitmeninio srauto tarp pirkimo iniciatoriaus ir tiekėjų:
   (1) kvietimai vienu veiksmu, kiekvienam tiekėjui - asmeninė nuoroda; (2) tiekėjo forma su struktūrizuotais laukais, priedais, pasiūlymo numeriu,
   gavimo laiku, versijomis (v1, v2) ir atsiėmimu iki termino; (3) iniciatoriaus sprendimų ekranas „Ko prašėme -> Ką pasiūlė -> Įrodymas -> Sprendimas“,
   trys kontrolės saugikliai (lėšos, kainos ribos, įgaliojimas) ir vienas galutinis veiksmas „Parengti pažymą“ (Word ir paketas DVS).
   DEMONSTRACIJA: serveris imituojamas šio puslapio atmintyje - kvietimai neišsiunčiami, pasiūlymai niekur nesaugomi ir nesiunčiami, uždarius
   puslapį viskas dingsta. Tikram srautui reikia G-Procure serverio (pasiūlymų dėžutė, patikimas laikas, laiškų siuntimas) ir organizacijos
   sprendimo bei Mažos vertės pirkimų tvarkos aprašo pakeitimo (naudotojo sprendimas 2026-11-27: pasiūlymų priėmimas serveryje - ilgalaikis tikslas).
   Veikianti elektroninė apklausa (apklausa.js, apklausa-ui.js) nekeičiama. Veiksmai - per data-veiksmas (shared/ivykiai.js, griežta CSP). */
(function (global) {
  "use strict";
  var doc = global.document;

  /* ---------- bendros pagalbinės ---------- */
  function $(id) { return doc.getElementById(id); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function valyk(s) { return String(s == null ? "" : s).replace(/\r\n?/g, "\n").trim(); }
  function suma(n) {
    if (typeof n !== "number" || !isFinite(n)) return "-";
    return n.toLocaleString("lt-LT", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/−/g, "-") + " Eur";
  }
  function centai(n) { return Math.round(n * 100) / 100; }
  function du(n) { return (n < 10 ? "0" : "") + n; }
  function laikasTekstu(d) {
    d = d instanceof Date ? d : new Date(d);
    if (isNaN(d)) return "";
    return d.getFullYear() + "-" + du(d.getMonth() + 1) + "-" + du(d.getDate()) + " " + du(d.getHours()) + ":" + du(d.getMinutes());
  }
  function sekundemis(d) { d = d instanceof Date ? d : new Date(d); return laikasTekstu(d) + ":" + du(d.getSeconds()); }
  function laukoReiksme(d) { return laikasTekstu(d).replace(" ", "T"); }
  function zetonas() {
    var b = new Uint8Array(16); global.crypto.getRandomValues(b);
    var s = ""; for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
    return global.btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function sha256(duom) {
    var b = typeof duom === "string" ? new TextEncoder().encode(duom) : duom;
    return global.crypto.subtle.digest("SHA-256", b).then(function (h) {
      return Array.prototype.map.call(new Uint8Array(h), function (x) { return (x < 16 ? "0" : "") + x.toString(16); }).join("");
    });
  }
  function kanoninis(o) {   // JSON su surikiuotais raktais - ta pati reikšmė, ta pati maiša
    if (Array.isArray(o)) return "[" + o.map(kanoninis).join(",") + "]";
    if (o && typeof o === "object") return "{" + Object.keys(o).sort().map(function (k) { return JSON.stringify(k) + ":" + kanoninis(o[k]); }).join(",") + "}";
    return JSON.stringify(o === undefined ? null : o);
  }
  function sveikas(t) { t = valyk(t); return /^\d{1,4}$/.test(t) ? parseInt(t, 10) : null; }
  function pinigai(t) { return global.GP_MONEY && global.GP_MONEY.sumaLauke ? global.GP_MONEY.sumaLauke(t) : (isFinite(parseFloat(t)) ? parseFloat(t) : null); }
  function vardoRaktas(s) { return valyk(s).toLocaleLowerCase("lt").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " "); }
  var PASTAS_RE = /^[^\s@<>()[\]",;:]+@[^\s@<>()[\]",;:]+\.[^\s@<>()[\]",;:.]{2,}$/;
  var RAIDES = "ABCDEFGHIJKL";

  /* Ribos - tik iš bendrų failų: neskelbiamos apklausos riba (GP_ORG mvApklausa), mažos vertės pirkimo riba (GP_THRESHOLDS), PVM tarifas */
  function apklausosRiba() { var o = global.GP_ORG && global.GP_ORG.ORGANIZACIJOS; var l = o && (o.litgrid || (o.filter && o.filter(function (x) { return x.id === "litgrid"; })[0])); return (l && l.mvApklausa && l.mvApklausa.neskelbiamaIki) || 15000; }
  function rastuNuo() { var o = global.GP_ORG && global.GP_ORG.ORGANIZACIJOS; var l = o && (o.litgrid || (o.filter && o.filter(function (x) { return x.id === "litgrid"; })[0])); return (l && l.mvApklausa && l.mvApklausa.rastuNuo) || 5000; }
  function mvRiba(obj) { var t = global.GP_THRESHOLDS && global.GP_THRESHOLDS.PI; if (!t) return null; return obj === "darbai" ? t.mv_works : t.mv_goods; }
  function pvmStandartinis() { var m = global.GP_THRESHOLDS && global.GP_THRESHOLDS.MOKESCIAI; return m && m.pvmStandartinis ? m.pvmStandartinis * 100 : null; }

  /* ---------- būsena (tik atmintyje) ---------- */
  var S, NUST = {
    velinimas: 350,
    atsisiusk: function (blob, vardas) { if (global.saveAs) global.saveAs(blob, vardas); },
    dabar: function () { return Date.now(); }
  };
  function naujaBusena() {
    return {
      zingsnis: 1, poslinkis: 0, serverioKlaida: false,
      kv: { pav: "", aprasas: "", kiekis: "", vnt: "vnt.", objektas: "", verte: "", garantija: "", pristatymas: "", kiti: [""], terminas: "", iniciatorius: "", iniciatoriausEl: "",
        tiekejai: [{ pav: "", kodas: "", el: "" }], priezastis: "" },
      kvBusena: "juodrastis", kvSha: "", siunta: [], klaidos: [],
      tiekejas: 0, formos: {}, pas: {}, rezultatas: null,
      atverta: false, nesaliskumas: { vardas: "", ok: false },
      sprendimai: {}, laimetojas: null,
      vartai: { lesos: "", lesuPvm: "", lesuDok: "", tvirtina: "", pareigos: "", riba: "", igaliojimas: "", galioja: false },
      zurnalas: [], paketas: null
    };
  }
  S = naujaBusena();
  function dabar() { return new Date(NUST.dabar() + S.poslinkis); }
  function terminas() { var d = new Date(S.kv.terminas); return isNaN(d) ? null : d; }
  function poTermino() { var t = terminas(); return !!t && dabar() >= t; }
  function zurnalas(kas, veiksmas, info) { S.zurnalas.push({ seq: S.zurnalas.length + 1, laikas: sekundemis(dabar()), kas: kas, veiksmas: veiksmas, info: info || "" }); }

  /* ---------- reikalavimai (eilutės „Ko prašėme“) ---------- */
  function reikalavimai() {
    var kv = S.kv, r = [{ k: "modelis", ko: "Siūloma prekė ar modelis" + (kv.aprasas ? ": " + kv.aprasas : ""), tipas: "tekstas" }];
    if (sveikas(kv.garantija) !== null) r.push({ k: "garantija", ko: "Garantijos terminas - ne trumpesnis kaip " + sveikas(kv.garantija) + " mėn.", tipas: "min", riba: sveikas(kv.garantija), vnt: "mėn." });
    if (sveikas(kv.pristatymas) !== null) r.push({ k: "pristatymas", ko: "Pristatymo terminas - ne ilgesnis kaip " + sveikas(kv.pristatymas) + " d. d.", tipas: "max", riba: sveikas(kv.pristatymas), vnt: "d. d." });
    kv.kiti.forEach(function (t, i) { if (valyk(t)) r.push({ k: "kitas" + i, ko: valyk(t), tipas: "kitas" }); });
    return r;
  }

  /* ---------- 1 ETAPAS: kvietimai ---------- */
  function surinkKvietima() {
    if (S.kvBusena !== "juodrastis") return;
    var v = $("sr-vieta"); if (!v) return;
    Array.prototype.forEach.call(v.querySelectorAll("[data-kv]"), function (el) {
      var k = el.getAttribute("data-kv"), i = el.getAttribute("data-i");
      var val = el.type === "radio" ? (el.checked ? el.value : null) : el.value;
      if (val === null) return;
      if (k === "kitas") S.kv.kiti[+i] = val;
      else if (/^t-/.test(k)) S.kv.tiekejai[+i][k.slice(2)] = val;
      else S.kv[k] = val;
    });
  }
  function tikrinkKvietima() {
    var kv = S.kv, e = [], verte = pinigai(kv.verte), t = terminas();
    function k(id, tekstas) { e.push({ id: id, tekstas: tekstas }); }
    if (!valyk(kv.pav)) k("sr-kv-pav", "Įrašykite pirkimo objekto pavadinimą.");
    if (!valyk(kv.aprasas)) k("sr-kv-aprasas", "Aprašykite, ko reikia (reikalavimai prekei ar paslaugai).");
    var kiek = global.GP_MONEY && global.GP_MONEY.parseSkaicius ? global.GP_MONEY.parseSkaicius(kv.kiekis) : parseFloat(kv.kiekis);
    if (!(kiek > 0)) k("sr-kv-kiekis", "Įrašykite kiekį (skaičius didesnis už nulį).");
    if (!valyk(kv.vnt)) k("sr-kv-vnt", "Įrašykite mato vienetą.");
    if (!kv.objektas) k("sr-kv-obj-prekes", "Pasirinkite pirkimo objektą.");
    if (verte === null || !(verte > 0)) k("sr-kv-verte", "Įrašykite numatomą vertę be PVM (pvz., 6500).");
    else if (verte > apklausosRiba()) k("sr-kv-verte", "Numatoma vertė didesnė nei " + suma(apklausosRiba()) + " be PVM - neskelbiama apklausa netaikoma.");
    if (valyk(kv.garantija) && sveikas(kv.garantija) === null) k("sr-kv-garantija", "Garantijos terminą įrašykite sveiku mėnesių skaičiumi arba palikite tuščią.");
    if (valyk(kv.pristatymas) && sveikas(kv.pristatymas) === null) k("sr-kv-pristatymas", "Pristatymo terminą įrašykite sveiku darbo dienų skaičiumi arba palikite tuščią.");
    if (!t) k("sr-kv-terminas", "Nurodykite pasiūlymų pateikimo terminą.");
    else if (t <= dabar()) k("sr-kv-terminas", "Terminas turi būti ateityje.");
    if (!valyk(kv.iniciatorius)) k("sr-kv-iniciatorius", "Įrašykite pirkimo iniciatoriaus vardą ir pavardę.");
    if (!PASTAS_RE.test(valyk(kv.iniciatoriausEl))) k("sr-kv-iniciatoriausEl", "Įrašykite iniciatoriaus el. pašto adresą (pvz., vardas.pavarde@imone.lt).");
    var adr = {};
    kv.tiekejai.forEach(function (x, i) {
      if (!valyk(x.pav)) k("sr-kv-t-pav-" + i, "Tiekėjas " + (i + 1) + ": įrašykite pavadinimą.");
      if (!/^\d{5,12}$/.test(valyk(x.kodas))) k("sr-kv-t-kodas-" + i, "Tiekėjas " + (i + 1) + ": įrašykite įmonės kodą (5-12 skaitmenų) - pagal jį tiekėjo pasiūlymas susiejamas su kvietimu.");
      var el = valyk(x.el).toLowerCase();
      if (!PASTAS_RE.test(el)) k("sr-kv-t-el-" + i, "Tiekėjas " + (i + 1) + ": įrašykite el. pašto adresą.");
      else if (adr[el]) k("sr-kv-t-el-" + i, "Tiekėjas " + (i + 1) + ": šis el. pašto adresas jau įrašytas.");
      adr[el] = true;
    });
    if (verte !== null && verte > rastuNuo() && kv.tiekejai.length < 3 && !valyk(kv.priezastis))
      k("sr-kv-priezastis", "Vertė didesnė nei " + suma(rastuNuo()) + " be PVM, o kviečiama mažiau kaip 3 tiekėjai - įrašykite priežastį (ji bus pažymoje).");
    return e;
  }
  function siuskKvietimus() {
    surinkKvietima();
    S.klaidos = tikrinkKvietima();
    if (S.klaidos.length) return piesk().then(function () { fokusuok("sr-klaidos"); return { ok: false, klaidos: S.klaidos.length }; });
    var kv = S.kv, bendras = { pav: valyk(kv.pav), aprasas: valyk(kv.aprasas), kiekis: valyk(kv.kiekis), vnt: valyk(kv.vnt), objektas: kv.objektas,
      reikalavimai: reikalavimai().map(function (r) { return r.ko; }), terminas: kv.terminas, iniciatorius: valyk(kv.iniciatorius), el: valyk(kv.iniciatoriausEl) };
    return sha256(kanoninis(bendras)).then(function (h) {
      S.kvSha = h; S.kvBusena = "issiusta";
      S.siunta = kv.tiekejai.map(function (x) { var z = zetonas(); return { pav: valyk(x.pav), kodas: valyk(x.kodas), el: valyk(x.el), zetonas: z, nuoroda: "https://g-procure.com/p/#" + z, laikas: sekundemis(dabar()) }; });
      zurnalas("Iniciatorius", "Kvietimai išsiųsti", S.siunta.length + " tiekėjams; kvietimo santrauka SHA-256 " + h.slice(0, 16));
      return piesk().then(function () { fokusuok("sr-siunta-h"); return { ok: true }; });
    });
  }
  function laiskas(x) {
    var t = terminas();
    return { tema: "Kvietimas pateikti pasiūlymą: " + valyk(S.kv.pav) + " (iki " + laikasTekstu(t) + ")",
      tekstas: "Sveiki,\n\nkviečiame pateikti pasiūlymą: " + valyk(S.kv.pav) + ".\nTerminas: " + laikasTekstu(t) + " (Lietuvos laiku).\n\n" +
        "Pasiūlymą pateikite šia asmenine nuoroda (ji skirta tik jūsų įmonei, neperduokite jos kitiems):\n" + x.nuoroda + "\n\n" +
        "Iki termino pabaigos ta pačia nuoroda galėsite pasiūlymą atnaujinti arba atsiimti.\n\n" + valyk(S.kv.iniciatorius) + ", " + valyk(S.kv.iniciatoriausEl) };
  }

  /* ---------- 2 ETAPAS: tiekėjo forma ---------- */
  function forma(i) {
    if (!S.formos[i]) S.formos[i] = { modelis: "", garantija: "", pristatymas: "", kiti: {}, irodymai: {}, kaina: "", pvm: "", pvmKitas: "", kodas: "", asmuo: "", el: "", patvirtinu: false, priedai: [], klaidos: [] };
    return S.formos[i];
  }
  function surinkForma() {
    var v = $("sr-vieta"), f = forma(S.tiekejas); if (!v) return;
    Array.prototype.forEach.call(v.querySelectorAll("[data-pf]"), function (el) {
      var k = el.getAttribute("data-pf"), r = el.getAttribute("data-r");
      if (el.type === "radio") { if (el.checked) f[k] = el.value; return; }
      if (el.type === "checkbox") { f[k] = el.checked; return; }
      if (k === "kitas") f.kiti[r] = el.value; else if (k === "irodymas") f.irodymai[r] = el.value; else f[k] = el.value;
    });
  }
  function pvmTarifas(f) { return f.pvm === "standartinis" ? pvmStandartinis() : f.pvm === "kitas" ? (global.GP_MONEY && global.GP_MONEY.parseSkaicius ? global.GP_MONEY.parseSkaicius(f.pvmKitas) : parseFloat(f.pvmKitas)) : f.pvm === "nera" ? 0 : null; }
  function sumos(f) {
    var vk = pinigai(f.kaina), kiek = global.GP_MONEY && global.GP_MONEY.parseSkaicius ? global.GP_MONEY.parseSkaicius(S.kv.kiekis) : parseFloat(S.kv.kiekis), tar = pvmTarifas(f);
    if (vk === null || !(kiek > 0)) return null;
    var be = centai(vk * kiek), pvm = tar === null || !isFinite(tar) ? null : centai(be * tar / 100);
    return { vieneto: vk, kiekis: kiek, be: be, tarifas: tar, pvm: pvm, su: pvm === null ? null : centai(be + pvm) };
  }
  function tikrinkForma(f) {
    var e = [], s = sumos(f), x = S.siunta[S.tiekejas];
    function k(id, t) { e.push({ id: id, tekstas: t }); }
    reikalavimai().forEach(function (r) {
      if (r.k === "modelis" && !valyk(f.modelis)) k("sr-pf-modelis", "Įrašykite siūlomą prekę ar modelį.");
      if (r.k === "garantija" && sveikas(f.garantija) === null) k("sr-pf-garantija", "Garantijos terminą įrašykite sveiku mėnesių skaičiumi.");
      if (r.k === "pristatymas" && sveikas(f.pristatymas) === null) k("sr-pf-pristatymas", "Pristatymo terminą įrašykite sveiku darbo dienų skaičiumi.");
      if (r.tipas === "kitas" && !valyk(f.kiti[r.k])) k("sr-pf-" + r.k, "Atsakykite, kaip atitinkate reikalavimą: " + r.ko);
    });
    if (pinigai(f.kaina) === null || !(pinigai(f.kaina) > 0)) k("sr-pf-kaina", "Įrašykite vieneto kainą be PVM (pvz., 1250,00).");
    if (!f.pvm) k("sr-pf-pvm-standartinis", "Pasirinkite, kaip skaičiuojamas PVM.");
    else if (f.pvm === "kitas" && !(pvmTarifas(f) > 0 && pvmTarifas(f) < 100)) k("sr-pf-pvmKitas", "Įrašykite PVM tarifą procentais (pvz., 9).");
    if (valyk(f.kodas) !== x.kodas) k("sr-pf-kodas", "Įmonės kodas nesutampa su kvietime nurodytu - pasiūlymą gali pateikti tik pakviestas tiekėjas.");
    if (!valyk(f.asmuo)) k("sr-pf-asmuo", "Įrašykite pasiūlymą teikiančio asmens vardą ir pavardę.");
    if (!PASTAS_RE.test(valyk(f.el))) k("sr-pf-el", "Įrašykite el. paštą, kuriuo bus išsiųsta pasiūlymo kopija.");
    if (!f.patvirtinu) k("sr-pf-patvirtinu", "Pažymėkite, kad pasiūlymas atitinka kvietimo sąlygas ir galioja iki sutarties sudarymo.");
    return { klaidos: e, sumos: s };
  }
  function pridekPriedus(failai) {
    var f = forma(S.tiekejas);
    var naujai = Array.prototype.slice.call(failai || []).filter(function (x) { return x && x.size > 0 && x.size <= 20 * 1024 * 1024; });
    return Promise.all(naujai.map(function (x) {
      return x.arrayBuffer().then(sha256).then(function (h) { return { pav: x.name, dydis: x.size, sha: h, failas: x }; });
    })).then(function (sar) {
      sar.forEach(function (p) { if (!f.priedai.some(function (y) { return y.sha === p.sha; })) f.priedai.push(p); });
      return sar.length;
    });
  }
  /* Imituojamas serveris: išsaugo versiją ir tik tada grąžina patvirtinimą; terminą tikrina pagal SAVO laiką, ne naršyklės */
  function serverisIssaugok(i, duom) {
    return new Promise(function (res, rej) {
      setTimeout(function () {
        if (S.serverioKlaida) return rej({ kodas: "rysys" });
        if (poTermino()) return rej({ kodas: "terminas" });
        var p = S.pas[i] || (S.pas[i] = { numeris: "PS-" + S.kvSha.slice(0, 4).toUpperCase() + "-" + RAIDES[i], versijos: [], atsiimta: null });
        sha256(kanoninis({ duomenys: duom, priedai: duom.priedai.map(function (x) { return x.sha; }), kvietimas: S.kvSha })).then(function (h) {
          var v = { v: p.versijos.length + 1, gauta: sekundemis(dabar()), sha: h, duomenys: duom };
          p.versijos.push(v); p.atsiimta = null;
          zurnalas("Serveris", "Gautas pasiūlymas " + p.numeris + " v" + v.v, S.siunta[i].pav + "; SHA-256 " + h.slice(0, 16));
          res({ numeris: p.numeris, versija: v.v, gauta: v.gauta, sha: h });
        });
      }, NUST.velinimas);
    });
  }
  function pateikPasiulyma() {
    surinkForma();
    var f = forma(S.tiekejas), t = tikrinkForma(f);
    f.klaidos = t.klaidos; S.rezultatas = null;
    if (t.klaidos.length) return piesk().then(function () { fokusuok("sr-klaidos"); return { ok: false, klaidos: t.klaidos.length }; });
    var s = t.sumos, duom = {
      modelis: valyk(f.modelis), garantija: sveikas(f.garantija), pristatymas: sveikas(f.pristatymas),
      kiti: reikalavimai().filter(function (r) { return r.tipas === "kitas"; }).map(function (r) { return { k: r.k, ats: valyk(f.kiti[r.k]) }; }),
      irodymai: Object.assign({}, f.irodymai), vieneto: s.vieneto, kiekis: s.kiekis, be: s.be, tarifas: s.tarifas, pvm: s.pvm, su: s.su,
      kodas: valyk(f.kodas), asmuo: valyk(f.asmuo), el: valyk(f.el),
      priedai: f.priedai.map(function (p) { return { pav: p.pav, dydis: p.dydis, sha: p.sha, failas: p.failas }; })
    };
    S.siunciama = true;
    return piesk().then(function () {
      return serverisIssaugok(S.tiekejas, duom).then(function (r) {
        S.siunciama = false; S.rezultatas = { ok: true, r: r };
        f.patvirtinu = false;
        return piesk().then(function () { fokusuok("sr-gauta-h"); return { ok: true, r: r }; });
      }, function (er) {
        S.siunciama = false; S.rezultatas = { ok: false, kodas: er && er.kodas };
        return piesk().then(function () { fokusuok("sr-nepavyko"); return { ok: false, kodas: er && er.kodas }; });
      });
    });
  }
  function atsiimk() {
    var p = S.pas[S.tiekejas];
    if (!p || !p.versijos.length || p.atsiimta) return Promise.resolve(false);
    if (poTermino()) { S.rezultatas = { ok: false, kodas: "terminas" }; return piesk().then(function () { return false; }); }
    p.atsiimta = { laikas: sekundemis(dabar()) };
    zurnalas("Tiekėjas", "Pasiūlymas " + p.numeris + " atsiimtas", S.siunta[S.tiekejas].pav + "; paskutinė versija v" + p.versijos.length);
    S.rezultatas = { ok: true, atsiimta: true };
    return piesk().then(function () { fokusuok("sr-gauta-h"); return true; });
  }

  /* ---------- 3 ETAPAS: sprendimai ---------- */
  function galiojantys() {   // paskutinė versija, neatsiimti
    return S.siunta.map(function (x, i) {
      var p = S.pas[i], v = p && p.versijos.length ? p.versijos[p.versijos.length - 1] : null;
      return { i: i, t: x, p: p, v: v, busena: !p || !v ? "nepateike" : p.atsiimta ? "atsiimtas" : "galioja" };
    });
  }
  function patikra(r, d) {   // sistemos patikra - tik užuomina vertintojui, sprendžia žmogus
    if (r.tipas === "min" && typeof d.garantija === "number") return d.garantija >= r.riba ? { ok: true, t: d.garantija + " " + r.vnt + " - ne mažiau kaip " + r.riba } : { ok: false, t: d.garantija + " " + r.vnt + " - mažiau nei " + r.riba };
    if (r.tipas === "max" && typeof d.pristatymas === "number") return d.pristatymas <= r.riba ? { ok: true, t: d.pristatymas + " " + r.vnt + " - ne daugiau kaip " + r.riba } : { ok: false, t: d.pristatymas + " " + r.vnt + " - daugiau nei " + r.riba };
    return null;
  }
  function pasiule(r, d) {
    if (r.k === "modelis") return d.modelis;
    if (r.k === "garantija") return d.garantija + " mėn.";
    if (r.k === "pristatymas") return d.pristatymas + " d. d.";
    var x = (d.kiti || []).filter(function (y) { return y.k === r.k; })[0]; return x ? x.ats : "";
  }
  function irodymas(r, d) {
    var sha = d.irodymai && d.irodymai[r.k];
    if (!sha || sha === "pasiulyme") return null;
    return (d.priedai || []).filter(function (p) { return p.sha === sha; })[0] || null;
  }
  function surinkSprendimus() {
    var v = $("sr-vieta"); if (!v) return;
    Array.prototype.forEach.call(v.querySelectorAll("[data-sp]"), function (el) {
      var k = el.getAttribute("data-sp"), r = el.getAttribute("data-r"), i = el.getAttribute("data-i");
      if (el.type === "radio" && !el.checked) return;
      if (k === "s" || k === "pastaba") { var key = r + "|" + i; S.sprendimai[key] = S.sprendimai[key] || { s: "", pastaba: "" }; S.sprendimai[key][k] = el.value; }
      else if (k === "nesaliskumas-vardas") S.nesaliskumas.vardas = el.value;
      else if (k === "nesaliskumas-ok") S.nesaliskumas.ok = el.checked;
      else if (k === "galioja") S.vartai.galioja = el.checked;
      else if (/^v-/.test(k)) S.vartai[k.slice(2)] = el.value;
    });
  }
  function eile() {
    var R = reikalavimai(), g = galiojantys().filter(function (x) { return x.busena === "galioja"; });
    var visiVertinti = true;
    var sar = g.map(function (x) {
      var vis = R.every(function (r) { var sp = S.sprendimai[r.k + "|" + x.i]; return sp && sp.s === "atitinka"; });
      var kuris = R.some(function (r) { var sp = S.sprendimai[r.k + "|" + x.i]; return sp && sp.s === "neatitinka"; });
      if (!vis && !kuris && R.some(function (r) { var sp = S.sprendimai[r.k + "|" + x.i]; return !sp || !sp.s; })) visiVertinti = false;
      return { i: x.i, t: x.t, v: x.v, atitinka: vis, neatitinka: kuris };
    });
    var tink = sar.filter(function (x) { return x.atitinka; }).sort(function (a, b) {
      return a.v.duomenys.be - b.v.duomenys.be || (a.v.gauta < b.v.gauta ? -1 : a.v.gauta > b.v.gauta ? 1 : 0);
    });
    return { visi: sar, tinkami: tink, visiVertinti: visiVertinti, siulomas: visiVertinti && tink.length ? tink[0] : null };
  }
  function vartai() {
    var e = eile(), L = S.laimetojas !== null ? e.tinkami.filter(function (x) { return x.i === S.laimetojas; })[0] : null, out = [];
    var kaina = L ? L.v.duomenys.be : null, kainaSu = L ? L.v.duomenys.su : null;
    var V = S.vartai, lesos = pinigai(V.lesos), riba = pinigai(V.riba);
    // 1. Lėšos
    var g1 = { k: "lesos", pav: "Patvirtintų lėšų pakankamumas", eil: [], ok: false };
    if (!L) g1.eil.push({ ok: false, t: "Pirmiausia patvirtinkite laimėtoją." });
    else if (lesos === null || !(lesos > 0)) g1.eil.push({ ok: false, t: "Įrašykite patvirtintas lėšas." });
    else if (!V.lesuPvm) g1.eil.push({ ok: false, t: "Pasirinkite, ar lėšos nurodytos su PVM, ar be PVM." });
    else {
      var lyg = V.lesuPvm === "su" ? kainaSu : kaina;
      if (lyg === null) g1.eil.push({ ok: false, t: "Laimėtojo kainos su PVM nėra - palyginti negalima." });
      else g1.eil.push(lyg <= lesos ? { ok: true, t: "Laimėtojo kaina " + (V.lesuPvm === "su" ? "su PVM " : "be PVM ") + suma(lyg) + " neviršija patvirtintų lėšų " + suma(lesos) + "." } : { ok: false, t: "Laimėtojo kaina " + suma(lyg) + " viršija patvirtintas lėšas " + suma(lesos) + "." });
    }
    if (!valyk(V.lesuDok)) g1.eil.push({ ok: false, t: "Nurodykite lėšas patvirtinantį dokumentą (pvz., paraiškos numerį)." });
    g1.ok = g1.eil.every(function (x) { return x.ok; });
    out.push(g1);
    // 2. Kainos ribos (tik sistemos patikra)
    var g2 = { k: "ribos", pav: "Faktinė laimėtojo kaina neviršija ribų", eil: [], ok: false };
    if (!L) g2.eil.push({ ok: false, t: "Pirmiausia patvirtinkite laimėtoją." });
    else {
      g2.eil.push(kaina <= apklausosRiba() ? { ok: true, t: suma(kaina) + " be PVM - neskelbiamos apklausos ribose (iki " + suma(apklausosRiba()) + " imtinai)." } : { ok: false, t: suma(kaina) + " be PVM viršija neskelbiamos apklausos ribą " + suma(apklausosRiba()) + "." });
      var mv = mvRiba(S.kv.objektas);
      if (mv) g2.eil.push(kaina < mv ? { ok: true, t: "Mažesnė už mažos vertės pirkimo ribą " + suma(mv) + "." } : { ok: false, t: "Ne mažesnė už mažos vertės pirkimo ribą " + suma(mv) + "." });
      var verte = pinigai(S.kv.verte);
      if (verte && kaina > verte) g2.eil.push({ ok: true, info: true, t: "Kaina didesnė už numatomą vertę " + suma(verte) + " - tai nedraudžiama, bet pažymoje paaiškinkite." });
    }
    g2.ok = g2.eil.every(function (x) { return x.ok; });
    out.push(g2);
    // 3. Įgaliojimas
    var g3 = { k: "igaliojimas", pav: "Darbuotojo įgaliojimas tvirtinti šios vertės pirkimą", eil: [], ok: false };
    if (!valyk(V.tvirtina)) g3.eil.push({ ok: false, t: "Įrašykite, kas tvirtins pažymą." });
    else if (vardoRaktas(V.tvirtina) === vardoRaktas(S.kv.iniciatorius)) g3.eil.push({ ok: false, t: "Pažymą tvirtina ne tas pats asmuo, kuris ją rengė (keturių akių principas)." });
    else g3.eil.push({ ok: true, t: "Tvirtina kitas asmuo nei rengė." });
    if (!valyk(V.pareigos)) g3.eil.push({ ok: false, t: "Įrašykite tvirtinančio asmens pareigas." });
    if (riba === null || !(riba > 0)) g3.eil.push({ ok: false, t: "Įrašykite įgaliojimo ribą (pagal organizacijos įgaliojimų tvarką)." });
    else if (L) g3.eil.push(kaina <= riba ? { ok: true, t: "Laimėtojo kaina " + suma(kaina) + " neviršija įgaliojimo ribos " + suma(riba) + "." } : { ok: false, t: "Laimėtojo kaina " + suma(kaina) + " viršija įgaliojimo ribą " + suma(riba) + " - tvirtinti turi kitas asmuo." });
    if (!valyk(V.igaliojimas)) g3.eil.push({ ok: false, t: "Nurodykite įgaliojimą suteikiantį dokumentą (pvz., įsakymo numerį)." });
    if (!V.galioja) g3.eil.push({ ok: false, t: "Pažymėkite, kad įgaliojimas galioja pažymos tvirtinimo dieną." });
    g3.ok = g3.eil.every(function (x) { return x.ok; });
    out.push(g3);
    return { vartai: out, ok: out.every(function (x) { return x.ok; }), laimetojas: L };
  }

  /* ---------- „Parengti pažymą“: Word ir DVS paketas ---------- */
  function pazymosDocx(L, vt) {
    var D0 = global.docx; if (!D0 || !global.GP_DOCX_STILIAI) return Promise.reject(new Error("Word biblioteka neįsikėlė"));
    var D = global.GP_DOCX_STILIAI.oficialus(D0), F = global.GP_DOCX_STILIAI.fonas, PL = 9638;
    function p(t, o) { o = o || {}; return new D.Paragraph({ spacing: { after: o.po === undefined ? 120 : o.po }, alignment: o.centre ? D0.AlignmentType.CENTER : undefined,
      children: [new D.TextRun({ text: t, bold: !!o.b, size: o.dydis })] }); }
    function lent(antr, eil, plot) {
      var sum = plot.reduce(function (a, b) { return a + b; }, 0), w = plot.map(function (x) { return Math.round(x / sum * PL); });
      w[w.length - 1] += PL - w.reduce(function (a, b) { return a + b; }, 0);
      function ce(t, i, h) { return new D0.TableCell({ width: { size: w[i], type: D0.WidthType.DXA }, shading: h ? F(D0) : undefined,
        margins: { top: 60, bottom: 60, left: 100, right: 100 }, children: [new D.Paragraph({ children: [new D.TextRun({ text: String(t), bold: !!h, size: 18 })] })] }); }
      return new D0.Table({ width: { size: PL, type: D0.WidthType.DXA }, columnWidths: w, layout: D0.TableLayoutType.FIXED,
        rows: [new D0.TableRow({ tableHeader: true, children: antr.map(function (t, i) { return ce(t, i, true); }) })].concat(eil.map(function (r) { return new D0.TableRow({ cantSplit: true, children: r.map(function (t, i) { return ce(t, i, false); }) }); })) });
    }
    var R = reikalavimai(), G = galiojantys(), d = L.v.duomenys, kv = S.kv;
    var ch = [
      p("MAŽOS VERTĖS PIRKIMO PAŽYMA (PROJEKTAS)", { b: true, centre: true, dydis: 24 }),
      p("Parengta G-Procure skaitmeninio apklausos srauto prototipe " + laikasTekstu(dabar()) + ". Demonstracija - ne oficiali pažymos forma.", { centre: true, dydis: 18 }),
      p("1. Pirkimo objektas", { b: true }),
      p(valyk(kv.pav) + ". " + valyk(kv.aprasas) + " Kiekis: " + valyk(kv.kiekis) + " " + valyk(kv.vnt).replace(/\.$/, "") + ". Numatoma vertė: " + suma(pinigai(kv.verte)) + " be PVM."),
      p("Pirkimo būdas: neskelbiama apklausa raštu (elektroninėmis priemonėmis). Pasiūlymų pateikimo terminas: " + laikasTekstu(terminas()) + ". Kvietimo santrauka (SHA-256): " + S.kvSha + "."),
      p("2. Kviesti tiekėjai ir gauti pasiūlymai", { b: true }),
      lent(["Tiekėjas", "Įmonės kodas", "Pasiūlymas", "Paskutinė versija ir gavimo laikas", "Būsena"], G.map(function (x) {
        return [x.t.pav, x.t.kodas, x.p ? x.p.numeris : "-", x.v ? "v" + x.v.v + ", " + x.v.gauta : "-", x.busena === "galioja" ? "Vertintas" : x.busena === "atsiimtas" ? "Atsiimtas " + x.p.atsiimta.laikas : "Nepateikė"];
      }), [3, 2, 2, 3, 2]),
      p(""),
      p("3. Vertinimas: ko prašėme, ką pasiūlė tiekėjai, įrodymai ir sprendimai", { b: true }),
      lent(["Ko prašėme", "Tiekėjas", "Ką pasiūlė", "Įrodymas", "Sprendimas"], R.reduce(function (a, r) {
        return a.concat(G.filter(function (x) { return x.busena === "galioja"; }).map(function (x) {
          var sp = S.sprendimai[r.k + "|" + x.i] || {}, ir = irodymas(r, x.v.duomenys);
          return [r.ko, x.t.pav, pasiule(r, x.v.duomenys), ir ? ir.pav + " (SHA-256 " + ir.sha.slice(0, 12) + ")" : "Nurodyta pasiūlyme", (sp.s === "atitinka" ? "Atitinka" : "Neatitinka") + (valyk(sp.pastaba) ? ". " + valyk(sp.pastaba) : "")];
        }));
      }, []), [4, 2, 3, 3, 2]),
      p(""),
      p("4. Pasiūlymų eilė (kaina be PVM)", { b: true }),
      lent(["Eilė", "Tiekėjas", "Kaina be PVM", "PVM", "Kaina su PVM", "Gauta"], eile().tinkami.map(function (x, n) {
        return [String(n + 1), x.t.pav, suma(x.v.duomenys.be), x.v.duomenys.pvm === null ? "-" : suma(x.v.duomenys.pvm), x.v.duomenys.su === null ? "-" : suma(x.v.duomenys.su), x.v.gauta];
      }), [1, 4, 2, 2, 2, 3]),
      p(""),
      p("5. Sprendimas", { b: true }),
      p("Siūloma sudaryti sutartį su " + L.t.pav + " (įmonės kodas " + L.t.kodas + "), pasiūlymas " + S.pas[L.i].numeris + " v" + L.v.v + ", gautas " + L.v.gauta + ". Prekė: " + d.modelis + ". Kaina: " + suma(d.be) + " be PVM" + (d.su === null ? "" : ", " + suma(d.su) + " su PVM") + ". Pasiūlymo santrauka (SHA-256): " + L.v.sha + "."),
      p("6. Kontrolės saugikliai", { b: true }),
      lent(["Saugiklis", "Patikra"], vt.vartai.map(function (g) { return [g.pav, g.eil.map(function (x) { return x.t; }).join(" ")]; }), [2, 5]),
      p(""),
      p("Lėšas patvirtinantis dokumentas: " + valyk(S.vartai.lesuDok) + ". Įgaliojimas: " + valyk(S.vartai.igaliojimas) + "."),
      p("Nešališkumą prieš atverdamas pasiūlymus patvirtino: " + valyk(S.nesaliskumas.vardas) + "."),
      p(""),
      p("Parengė: " + valyk(kv.iniciatorius) + "    ____________________ (parašas, data)"),
      p("Tvirtina: " + valyk(S.vartai.tvirtina) + ", " + valyk(S.vartai.pareigos) + "    ____________________ (parašas, data)")
    ];
    var dok = new D0.Document({ creator: "G-Procure", title: "Mažos vertės pirkimo pažyma (projektas)",
      externalStyles: global.GP_DOCX_STILIAI.xml({ font: "Arial", size: 20, oficialus: true }),
      sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, right: 567, bottom: 1134, left: 1701 } } }, children: ch }] });
    return D0.Packer.toBlob(dok);
  }
  function parenkPazyma() {
    surinkSprendimus();
    var vt = vartai();
    if (!vt.ok) { S.vartuKlaida = true; return piesk().then(function () { fokusuok("sr-vartai-h"); return { ok: false }; }); }
    S.vartuKlaida = false;
    var L = vt.laimetojas, Z = global.JSZip;
    if (!Z) { S.paketas = { klaida: "Archyvo biblioteka neįsikėlė - perkraukite puslapį." }; return piesk().then(function () { return { ok: false }; }); }
    zurnalas("Iniciatorius", "Parengta pažyma ir paketas DVS", "laimėtojas " + L.t.pav + ", pasiūlymas " + S.pas[L.i].numeris + " v" + L.v.v);
    return pazymosDocx(L, vt).then(function (blob) {
      var zip = new Z(), aplankas = "Laimetojo_pasiulymas_" + S.pas[L.i].numeris + "_v" + L.v.v + "/", d = L.v.duomenys;
      var pazVardas = global.GP_EKSPORTAS ? global.GP_EKSPORTAS.failoVardas({ dokumentas: "Pažyma", pavadinimas: valyk(S.kv.pav), data: laukoReiksme(dabar()).slice(0, 10), pletinys: "docx" }) : "Pazyma.docx";
      var duom = {}; Object.keys(d).forEach(function (k) { if (k !== "priedai") duom[k] = d[k]; });
      duom.priedai = d.priedai.map(function (x) { return { pav: x.pav, dydis: x.dydis, sha256: x.sha }; });
      return Promise.all([blob.arrayBuffer().then(sha256), grandine()]).then(function (r) {
        zip.file(pazVardas, blob);
        zip.file(aplankas + "pasiulymo_duomenys.json", JSON.stringify({ numeris: S.pas[L.i].numeris, versija: L.v.v, gauta: L.v.gauta, sha256: L.v.sha, tiekejas: L.t.pav, kodas: L.t.kodas, duomenys: duom }, null, 2));
        d.priedai.forEach(function (x) { zip.file(aplankas + x.pav, x.failas); });
        var manifestas = { formatas: "g-procure/dvs-paketas", versija: 1, demonstracija: true, parengta: sekundemis(dabar()), kvietimoSha256: S.kvSha,
          laimetojas: { tiekejas: L.t.pav, kodas: L.t.kodas, pasiulymas: S.pas[L.i].numeris, versija: L.v.v, gauta: L.v.gauta, sha256: L.v.sha },
          failai: [{ kelias: pazVardas, sha256: r[0] }].concat(d.priedai.map(function (x) { return { kelias: aplankas + x.pav, sha256: x.sha }; })) };
        zip.file("manifestas.json", JSON.stringify(manifestas, null, 2));
        zip.file("audito_zurnalas.json", JSON.stringify(r[1], null, 2));
        return zip.generateAsync({ type: "blob" }).then(function (z) {
          var vardas = global.GP_EKSPORTAS ? global.GP_EKSPORTAS.failoVardas({ dokumentas: "DVS-paketas", pavadinimas: valyk(S.kv.pav), data: laukoReiksme(dabar()).slice(0, 10), pletinys: "zip" }) : "DVS-paketas.zip";
          NUST.atsisiusk(z, vardas);
          S.paketas = { vardas: vardas, failai: manifestas.failai.length + 3, pazymosSha: r[0], manifestas: manifestas, zip: z };
          return piesk().then(function () { fokusuok("sr-paketas-h"); return { ok: true, paketas: S.paketas }; });
        });
      });
    }, function (er) { S.paketas = { klaida: er && er.message || "Word dokumento parengti nepavyko." }; return piesk().then(function () { return { ok: false }; }); });
  }
  /* Audito žurnalas su maišų grandine: kiekvieno įrašo SHA-256 apima ankstesnio įrašo maišą - pakeistą ar išmestą įrašą rodo grandinė */
  function grandine() {
    var pr = "", out = [], p = Promise.resolve();
    S.zurnalas.forEach(function (e) {
      p = p.then(function () { return sha256(pr + kanoninis(e)).then(function (h) { out.push(Object.assign({}, e, { ankstesnis: pr, sha256: h })); pr = h; }); });
    });
    return p.then(function () { return out; });
  }

  /* ---------- piešimas ---------- */
  function lauk(id, et, inner, uz, kl) {
    return '<div class="ea-laukas' + (kl ? " ea-laukas--visas" : "") + '"><label for="' + id + '">' + et + '</label>' + inner + (uz ? '<span class="ea-uzuomina" id="' + id + '-uz">' + uz + '</span>' : "") + '</div>';
  }
  function klaiduHtml(e) {
    if (!e || !e.length) return "";
    return '<div class="ea-pastaba ea-pastaba--klaida" id="sr-klaidos" tabindex="-1" role="alert"><strong>Ką reikia pataisyti (' + e.length + ')</strong><ul class="sr-sar">' +
      e.map(function (x) { return '<li><button type="button" class="sr-nuor" data-veiksmas="srEik" data-id="' + esc(x.id) + '">' + esc(x.tekstas) + '</button></li>'; }).join("") + '</ul></div>';
  }
  function neteisingas(e, id) { return e && e.some(function (x) { return x.id === id; }) ? ' aria-invalid="true"' : ""; }
  function kortele() {
    var v = $("sr-kortele"); if (!v) return;
    v.innerHTML = '<button type="button" class="sr-kortele" data-veiksmas="srAtverk" aria-label="Skaitmeninis apklausos srautas - atverti 2 etapo prototipą">' +
      '<span class="sr-k-zyma">Prototipas · demonstracija</span><span class="sr-k-pav">Skaitmeninis apklausos srautas</span>' +
      '<span class="sr-k-apr">Kaip galėtų atrodyti visas srautas, kai pasiūlymus priima G-Procure serveris: kvietimai vienu veiksmu, tiekėjo forma be paskyros, sprendimų ekranas su kontrolės saugikliais ir „Parengti pažymą“. Niekas nesiunčiama ir neišsaugoma.</span>' +
      '<span class="sr-k-zingsniai"><span><b>1</b> Kvietimai</span><span><b>2</b> Tiekėjo pasiūlymas</span><span><b>3</b> Sprendimai ir pažyma</span></span></button>';
  }
  function juostaHtml() {
    var t = terminas(), Z = [["1", "Kvietimų siuntimas"], ["2", "Tiekėjo pasiūlymas"], ["3", "Sprendimai ir pažyma"]];
    return '<div class="ea-virsus"><h2 id="sr-h" tabindex="-1">Skaitmeninis apklausos srautas</h2><div class="ea-eile">' +
      '<button type="button" class="ea-btn ea-btn--maz" data-veiksmas="srPavyzdys">Užpildyti pavyzdžiu</button>' +
      '<button type="button" class="ea-btn ea-btn--maz" data-veiksmas="srIsNaujo">Pradėti iš naujo</button>' +
      '<button type="button" class="ea-btn ea-btn--maz ea-btn--tylus" data-veiksmas="srUzdaryk">&larr; Grįžti</button></div></div>' +
      '<div class="ea-pastaba ea-pastaba--info sr-demo"><strong>2 etapo prototipas - demonstracija</strong>Serveris imituojamas šiame puslapyje: kvietimai neišsiunčiami, pasiūlymai niekur nesaugomi ir nesiunčiami, uždarius puslapį viskas dingsta. ' +
      'Tikram srautui reikia G-Procure serverio, organizacijos sprendimo ir Mažos vertės pirkimų tvarkos aprašo pakeitimo; dabar realiuose pirkimuose naudokite elektroninę apklausą (pasiūlymai el. paštu).</div>' +
      '<div class="sr-laikas"><span>Demonstracijos laikas: <b id="sr-dabar">' + esc(laikasTekstu(dabar())) + '</b>' + (t ? ' · terminas: <b>' + esc(laikasTekstu(t)) + '</b>' + (poTermino() ? ' <span class="ea-zyma ea-zyma--demesio">terminas baigėsi</span>' : '') : '') + '</span>' +
      (t && !poTermino() && S.kvBusena === "issiusta" ? '<button type="button" class="ea-btn ea-btn--maz" data-veiksmas="srPraleisk">Praleisti iki termino pabaigos</button>' : '') + '</div>' +
      '<ol class="sr-zingsniai" aria-label="Srauto etapai">' + Z.map(function (z) {
        var n = +z[0], dab = S.zingsnis === n;
        return '<li><button type="button" class="sr-z' + (dab ? " sr-z--dab" : "") + '" data-veiksmas="srZingsnis" data-n="' + n + '"' + (dab ? ' aria-current="step"' : '') + '><b>' + n + '</b><span>' + z[1] + '</span></button></li>';
      }).join("") + '</ol>';
  }
  function etapas1() {
    var kv = S.kv, e = S.klaidos;
    if (S.kvBusena === "issiusta") {
      return '<section class="ea-card" aria-labelledby="sr-siunta-h"><h3 id="sr-siunta-h" tabindex="-1">Kvietimai išsiųsti</h3><p class="ea-sub">Kvietimas užrakintas: pakeitus jį po išsiuntimo, tikrame sraute būtų nauja kvietimo versija ir pranešimas visiems tiekėjams. Kvietimo santrauka SHA-256: <code>' + esc(S.kvSha.slice(0, 16)) + '…</code></p>' +
        '<div class="ea-lent-remas"><table class="ea-lent ea-lent--kort"><thead><tr><th scope="col">Tiekėjas</th><th scope="col">El. paštas</th><th scope="col">Išsiųsta</th><th scope="col">Asmeninė nuoroda</th><th scope="col">Veiksmai</th></tr></thead><tbody>' +
        S.siunta.map(function (x, i) {
          var l = laiskas(x);
          return '<tr><th scope="row">' + esc(x.pav) + '<div class="ea-pilka">' + esc(x.kodas) + '</div></th><td class="sr-lauz" data-e="El. paštas">' + esc(x.el) + '</td><td data-e="Išsiųsta">' + esc(x.laikas) + ' <span class="ea-zyma ea-zyma--info">demonstracija</span></td>' +
            '<td class="sr-lauz" data-e="Asmeninė nuoroda">' + esc(x.nuoroda) + ' <span class="ea-pilka">(pavyzdys - neveikia)</span></td><td class="ea-su-lauku" data-e="Veiksmai"><button type="button" class="ea-btn ea-btn--maz ea-btn--pagr" data-veiksmas="srAtverkKaipTiekejas" data-i="' + i + '">Atverti kaip tiekėjas</button>' +
            '<details class="sr-laiskas"><summary>Laiško tekstas</summary><p><b>' + esc(l.tema) + '</b></p><pre>' + esc(l.tekstas) + '</pre></details></td></tr>';
        }).join("") + '</tbody></table></div></section>';
    }
    var obj = [["prekes", "Prekės"], ["paslaugos", "Paslaugos"], ["darbai", "Darbai"]];
    return klaiduHtml(e) + '<section class="ea-card" aria-labelledby="sr-e1-h"><h3 id="sr-e1-h">1. Ką perkame</h3><p class="ea-sub">Iniciatorius aprašo poreikį ir reikalavimus vieną kartą - tie patys reikalavimai tampa tiekėjo formos laukais ir palyginimo lentelės eilutėmis.</p><div class="ea-laukai">' +
      lauk("sr-kv-pav", "Pirkimo objektas", '<input type="text" id="sr-kv-pav" data-kv="pav" value="' + esc(kv.pav) + '" placeholder="pvz., Nešiojamieji kompiuteriai darbo vietoms"' + neteisingas(e, "sr-kv-pav") + '>', "", true) +
      lauk("sr-kv-aprasas", "Reikalavimai prekei ar paslaugai", '<textarea id="sr-kv-aprasas" data-kv="aprasas" placeholder="pvz., 14 col. ekranas, 16 GB RAM, 512 GB SSD"' + neteisingas(e, "sr-kv-aprasas") + '>' + esc(kv.aprasas) + '</textarea>', "Tiekėjas nurodys siūlomą modelį ir pridės įrodymą (specifikaciją).", true) +
      lauk("sr-kv-kiekis", "Kiekis", '<input type="text" inputmode="decimal" id="sr-kv-kiekis" data-kv="kiekis" value="' + esc(kv.kiekis) + '" placeholder="pvz., 5"' + neteisingas(e, "sr-kv-kiekis") + '>') +
      lauk("sr-kv-vnt", "Mato vienetas", '<input type="text" id="sr-kv-vnt" data-kv="vnt" value="' + esc(kv.vnt) + '" placeholder="pvz., vnt."' + neteisingas(e, "sr-kv-vnt") + '>') +
      '<fieldset class="ea-laukas ea-laukas--visas sr-radijai"><legend class="ea-etikete">Pirkimo objektas</legend><div class="ea-eile">' + obj.map(function (o) {
        return '<label class="sr-radijas"><input type="radio" name="sr-kv-obj" id="sr-kv-obj-' + o[0] + '" data-kv="objektas" value="' + o[0] + '"' + (kv.objektas === o[0] ? " checked" : "") + '> ' + o[1] + '</label>';
      }).join("") + '</div></fieldset>' +
      lauk("sr-kv-verte", "Numatoma vertė, Eur be PVM", '<input type="text" inputmode="decimal" id="sr-kv-verte" data-kv="verte" value="' + esc(kv.verte) + '" placeholder="pvz., 6500"' + neteisingas(e, "sr-kv-verte") + '>', "Tiekėjams nerodoma.") +
      lauk("sr-kv-terminas", "Pasiūlymų pateikimo terminas (Lietuvos laiku)", '<input type="datetime-local" id="sr-kv-terminas" data-kv="terminas" value="' + esc(kv.terminas) + '"' + neteisingas(e, "sr-kv-terminas") + '>') +
      lauk("sr-kv-garantija", "Garantijos terminas, ne trumpesnis kaip (mėn.)", '<input type="text" inputmode="numeric" id="sr-kv-garantija" data-kv="garantija" value="' + esc(kv.garantija) + '" placeholder="pvz., 24"' + neteisingas(e, "sr-kv-garantija") + '>', "Neprivaloma.") +
      lauk("sr-kv-pristatymas", "Pristatymo terminas, ne ilgesnis kaip (d. d.)", '<input type="text" inputmode="numeric" id="sr-kv-pristatymas" data-kv="pristatymas" value="' + esc(kv.pristatymas) + '" placeholder="pvz., 15"' + neteisingas(e, "sr-kv-pristatymas") + '>', "Neprivaloma.") +
      kv.kiti.map(function (t, i) {
        return lauk("sr-kv-kitas-" + i, "Kitas reikalavimas " + (i + 1), '<input type="text" id="sr-kv-kitas-' + i + '" data-kv="kitas" data-i="' + i + '" value="' + esc(t) + '" placeholder="pvz., Klaviatūra su lietuviškais rašmenimis">', i === 0 ? "Neprivaloma. Tiekėjas atsakys, kaip atitinka, ir galės nurodyti įrodymą." : "", true);
      }).join("") +
      (kv.kiti.length < 5 ? '<div class="ea-laukas--visas"><button type="button" class="ea-btn ea-btn--maz" data-veiksmas="srPridekReikalavima">+ Pridėti reikalavimą</button></div>' : '') +
      lauk("sr-kv-iniciatorius", "Pirkimo iniciatorius (pažymą rengia)", '<input type="text" id="sr-kv-iniciatorius" data-kv="iniciatorius" value="' + esc(kv.iniciatorius) + '" placeholder="pvz., Vardenis Pavardenis"' + neteisingas(e, "sr-kv-iniciatorius") + '>') +
      lauk("sr-kv-iniciatoriausEl", "Iniciatoriaus el. paštas", '<input type="email" id="sr-kv-iniciatoriausEl" data-kv="iniciatoriausEl" value="' + esc(kv.iniciatoriausEl) + '" placeholder="pvz., vardas.pavarde@imone.lt"' + neteisingas(e, "sr-kv-iniciatoriausEl") + '>') +
      '</div></section><section class="ea-card" aria-labelledby="sr-e1t-h"><h3 id="sr-e1t-h">2. Kuriuos tiekėjus kviečiame</h3><p class="ea-sub">Kiekvienas tiekėjas gaus atskirą laišką su tik jam skirta nuoroda. Pasiūlymą bus galima pateikti tik su kvietime nurodytu įmonės kodu.</p>' +
      kv.tiekejai.map(function (x, i) {
        return '<fieldset class="sr-tiekejas"><legend>Tiekėjas ' + (i + 1) + '</legend><div class="ea-laukai ea-laukai--3">' +
          lauk("sr-kv-t-pav-" + i, "Pavadinimas", '<input type="text" id="sr-kv-t-pav-' + i + '" data-kv="t-pav" data-i="' + i + '" value="' + esc(x.pav) + '" placeholder="pvz., UAB „Tiekėjas“"' + neteisingas(e, "sr-kv-t-pav-" + i) + '>') +
          lauk("sr-kv-t-kodas-" + i, "Įmonės kodas", '<input type="text" inputmode="numeric" id="sr-kv-t-kodas-' + i + '" data-kv="t-kodas" data-i="' + i + '" value="' + esc(x.kodas) + '" placeholder="pvz., 300000000"' + neteisingas(e, "sr-kv-t-kodas-" + i) + '>') +
          lauk("sr-kv-t-el-" + i, "El. paštas", '<input type="email" id="sr-kv-t-el-' + i + '" data-kv="t-el" data-i="' + i + '" value="' + esc(x.el) + '" placeholder="pvz., pasiulymai@tiekejas.lt"' + neteisingas(e, "sr-kv-t-el-" + i) + '>') +
          '</div>' + (kv.tiekejai.length > 1 ? '<button type="button" class="ea-btn ea-btn--maz ea-btn--tylus" data-veiksmas="srSalinkTiekeja" data-i="' + i + '" aria-label="Pašalinti tiekėją ' + (i + 1) + '">Pašalinti</button>' : '') + '</fieldset>';
      }).join("") +
      (kv.tiekejai.length < 8 ? '<button type="button" class="ea-btn ea-btn--maz" data-veiksmas="srPridekTiekeja">+ Pridėti tiekėją</button>' : '') +
      '<div class="ea-laukai sr-tarpas">' + lauk("sr-kv-priezastis", "Kodėl kviečiama mažiau kaip 3 tiekėjai (jei vertė didesnė nei " + esc(suma(rastuNuo())) + ")", '<input type="text" id="sr-kv-priezastis" data-kv="priezastis" value="' + esc(kv.priezastis) + '" placeholder="pvz., Rinkoje veikia tik du tiekėjai"' + neteisingas(e, "sr-kv-priezastis") + '>', "", true) + '</div>' +
      '</section><div class="ea-eile ea-eile--galas"><button type="button" class="ea-btn ea-btn--pagr" data-veiksmas="srSiusk">Išsiųsti kvietimus</button></div>';
  }
  function etapas2() {
    if (S.kvBusena !== "issiusta") return '<div class="ea-card"><h3>Tiekėjo pasiūlymas</h3><p>Pirmiausia išsiųskite kvietimus - tiekėjas formą atveria iš savo asmeninės nuorodos.</p><div class="ea-eile sr-tarpas"><button type="button" class="ea-btn ea-btn--pagr" data-veiksmas="srZingsnis" data-n="1">Į kvietimų siuntimą</button></div></div>';
    var i = S.tiekejas, x = S.siunta[i], f = forma(i), p = S.pas[i], R = reikalavimai(), e = f.klaidos, s = sumos(f), kv = S.kv;
    var perjungimas = '<div class="sr-tiekejai" role="group" aria-label="Kurio tiekėjo nuoroda atverta (demonstracija)"><span class="ea-sub">Atverta nuoroda (demonstracijoje galite perjungti; tikrame sraute kiekvienas tiekėjas mato tik savo):</span>' +
      S.siunta.map(function (y, j) { return '<button type="button" class="ea-btn ea-btn--maz" data-veiksmas="srTiekejas" data-i="' + j + '" aria-pressed="' + (j === i) + '">' + esc(y.pav) + '</button>'; }).join("") + '</div>';
    var galva = '<div class="sr-tiek-galva"><span class="ea-sub">g-procure.com · Pateikti pasiūlymą</span><h3 id="sr-e2-h" tabindex="-1">' + esc(kv.pav) + '</h3><p>Kviečia: ' + esc(kv.iniciatorius) + ' (' + esc(kv.iniciatoriausEl) + ') · terminas: <b>' + esc(laikasTekstu(terminas())) + '</b> Lietuvos laiku · kiekis: ' + esc(kv.kiekis) + ' ' + esc(kv.vnt) + '</p>' +
      '<p class="ea-sub">Prisijungti nereikia. Jūsų įmonė: <b>' + esc(x.pav) + '</b>. Numatoma vertė ir kiti tiekėjai jums nerodomi.</p></div>';
    var rez = "";
    if (S.rezultatas && S.rezultatas.ok && S.rezultatas.atsiimta) rez = '<div class="ea-pastaba ea-pastaba--demesio" role="status"><strong id="sr-gauta-h" tabindex="-1">Pasiūlymas atsiimtas</strong>' + esc(p.numeris) + ' atsiimtas ' + esc(p.atsiimta.laikas) + '. Jis nebus vertinamas. Iki termino pabaigos galite pateikti naują versiją.</div>';
    else if (S.rezultatas && S.rezultatas.ok) {
      var r = S.rezultatas.r;
      rez = '<div class="ea-pastaba ea-pastaba--gerai sr-gauta" role="status"><strong id="sr-gauta-h" tabindex="-1">Pasiūlymas gautas</strong><dl class="ea-dl"><dt>Pasiūlymo numeris</dt><dd>' + esc(r.numeris) + '</dd><dt>Versija</dt><dd>v' + r.versija + '</dd><dt>Gavimo laikas (serverio)</dt><dd>' + esc(r.gauta) + '</dd><dt>Santrauka (SHA-256)</dt><dd><code>' + esc(r.sha.slice(0, 32)) + '…</code></dd></dl>' +
        '<p>Kopija išsiųsta adresu ' + esc(valyk(f.el) || (p && p.versijos.length ? p.versijos[p.versijos.length - 1].duomenys.el : "")) + ' <span class="ea-zyma ea-zyma--info">demonstracija - laiškas nesiųstas</span></p></div>';
    } else if (S.rezultatas && !S.rezultatas.ok) {
      rez = '<div class="ea-pastaba ea-pastaba--klaida" role="alert"><strong id="sr-nepavyko" tabindex="-1">Pasiūlymas negautas</strong>' +
        (S.rezultatas.kodas === "terminas" ? "Pasiūlymų pateikimo terminas baigėsi " + esc(laikasTekstu(terminas())) + " - serveris pasiūlymo nepriėmė." : "Serveris pasiūlymo neišsaugojo (ryšio klaida). Jūsų duomenys liko formoje - bandykite dar kartą. Kol nematote „Pasiūlymas gautas“, pasiūlymas nepateiktas.") + '</div>';
    }
    var versijos = p && p.versijos.length ? '<details class="sr-versijos"><summary>Jūsų pateiktos versijos (' + p.versijos.length + ')' + (p.atsiimta ? " · atsiimta" : "") + '</summary><ul>' +
      p.versijos.map(function (v) { return '<li>v' + v.v + ' · gauta ' + esc(v.gauta) + ' · ' + esc(suma(v.duomenys.be)) + ' be PVM · SHA-256 <code>' + esc(v.sha.slice(0, 12)) + '</code></li>'; }).join("") + '</ul></details>' : "";
    if (poTermino()) return perjungimas + '<section class="ea-card sr-tiek">' + galva + rez + '<div class="ea-pastaba ea-pastaba--demesio"><strong>Terminas baigėsi</strong>Pasiūlymų nebepriimama, keisti ar atsiimti nebegalima (serverio laikas).</div>' + versijos + '</section>';
    var priedaiSel = function (rk, ko) {
      var val = f.irodymai[rk] || "";
      return '<select id="sr-pf-ir-' + rk + '" data-pf="irodymas" data-r="' + rk + '" aria-label="Įrodymas: ' + esc(ko) + '"><option value="">- pasirinkite -</option><option value="pasiulyme"' + (val === "pasiulyme" ? " selected" : "") + '>Nurodyta šioje formoje</option>' +
        f.priedai.map(function (pr) { return '<option value="' + pr.sha + '"' + (val === pr.sha ? " selected" : "") + '>' + esc(pr.pav) + '</option>'; }).join("") + '</select>';
    };
    var eil = R.map(function (r) {
      var ivest;
      if (r.k === "modelis") ivest = '<input type="text" id="sr-pf-modelis" data-pf="modelis" value="' + esc(f.modelis) + '" placeholder="pvz., Gamintojas Modelis 14 G5"' + neteisingas(e, "sr-pf-modelis") + '>';
      else if (r.k === "garantija") ivest = '<div class="sr-su-vnt"><input type="text" inputmode="numeric" id="sr-pf-garantija" data-pf="garantija" value="' + esc(f.garantija) + '" placeholder="pvz., 36"' + neteisingas(e, "sr-pf-garantija") + '><span>mėn.</span></div>';
      else if (r.k === "pristatymas") ivest = '<div class="sr-su-vnt"><input type="text" inputmode="numeric" id="sr-pf-pristatymas" data-pf="pristatymas" value="' + esc(f.pristatymas) + '" placeholder="pvz., 10"' + neteisingas(e, "sr-pf-pristatymas") + '><span>d. d.</span></div>';
      else ivest = '<input type="text" id="sr-pf-' + r.k + '" data-pf="kitas" data-r="' + r.k + '" value="' + esc(f.kiti[r.k] || "") + '" placeholder="pvz., Atitinka - lietuviški rašmenys išgraviruoti"' + neteisingas(e, "sr-pf-" + r.k) + '>';
      return '<tr><th scope="row">' + esc(r.ko) + '</th><td class="ea-su-lauku" data-e="Jūsų pasiūlymas"><label class="ea-sr" for="sr-pf-' + r.k + '">Jūsų atsakymas: ' + esc(r.ko) + '</label>' + ivest + '</td><td class="ea-su-lauku" data-e="Įrodymas">' + priedaiSel(r.k, r.ko) + '</td></tr>';
    }).join("");
    var pvmSt = pvmStandartinis();
    return perjungimas + '<section class="ea-card sr-tiek" aria-labelledby="sr-e2-h">' + galva + rez + klaiduHtml(e) +
      '<h4 class="sr-h4">1. Priedai</h4><p class="ea-sub">Specifikacijos, sertifikatai ar kiti įrodymai (iki 20 MB failui). Kiekvienam failui apskaičiuojama SHA-256 santrauka - pagal ją tikrinama, kad vertinamas tas pats failas.</p>' +
      '<div class="ea-eile"><label class="ea-btn ea-btn--maz sr-failas">Pridėti failus<input type="file" multiple data-veiksmas-change="srPriedai" class="ea-sr"></label>' +
      (f.priedai.length ? '<ul class="sr-priedai">' + f.priedai.map(function (pr, j) { return '<li>' + esc(pr.pav) + ' <span class="ea-pilka">' + Math.max(1, Math.round(pr.dydis / 1024)) + ' KB · ' + esc(pr.sha.slice(0, 12)) + '</span> <button type="button" class="ea-btn ea-btn--maz ea-btn--tylus" data-veiksmas="srSalinkPrieda" data-j="' + j + '" aria-label="Pašalinti priedą ' + esc(pr.pav) + '">Pašalinti</button></li>'; }).join("") + '</ul>' : '<span class="ea-sub">Priedų dar nėra.</span>') + '</div>' +
      '<h4 class="sr-h4">2. Reikalavimai ir įrodymai</h4><div class="ea-lent-remas"><table class="ea-lent ea-lent--kort sr-pf-lent"><thead><tr><th scope="col">Ko prašoma</th><th scope="col">Jūsų pasiūlymas</th><th scope="col">Įrodymas</th></tr></thead><tbody>' + eil + '</tbody></table></div>' +
      '<h4 class="sr-h4">3. Kaina</h4><div class="ea-laukai">' +
      lauk("sr-pf-kaina", "Vieneto kaina, Eur be PVM", '<input type="text" inputmode="decimal" id="sr-pf-kaina" data-pf="kaina" data-veiksmas-input="srSumos" value="' + esc(f.kaina) + '" placeholder="pvz., 1250,00"' + neteisingas(e, "sr-pf-kaina") + '>') +
      '<fieldset class="ea-laukas sr-radijai"><legend class="ea-etikete">PVM</legend>' +
      [["standartinis", "Standartinis tarifas" + (pvmSt !== null ? " (" + pvmSt + " %)" : "")], ["kitas", "Kitas tarifas"], ["nera", "PVM nepridedamas"]].map(function (o) {
        return '<label class="sr-radijas"><input type="radio" name="sr-pf-pvm" id="sr-pf-pvm-' + o[0] + '" data-pf="pvm" data-veiksmas-change="srSumos" value="' + o[0] + '"' + (f.pvm === o[0] ? " checked" : "") + '> ' + esc(o[1]) + '</label>';
      }).join("") +
      (f.pvm === "kitas" ? '<label for="sr-pf-pvmKitas" class="ea-etikete">Tarifas, %</label><input type="text" inputmode="decimal" id="sr-pf-pvmKitas" data-pf="pvmKitas" data-veiksmas-input="srSumos" value="' + esc(f.pvmKitas) + '" placeholder="pvz., 9"' + neteisingas(e, "sr-pf-pvmKitas") + '>' : '') + '</fieldset>' +
      '<div class="ea-laukas ea-laukas--visas" id="sr-sumos" aria-live="polite">' + sumuHtml(s) + '</div></div>' +
      '<h4 class="sr-h4">4. Teikėjas ir patvirtinimas</h4><div class="ea-laukai ea-laukai--3">' +
      lauk("sr-pf-kodas", "Įmonės kodas", '<input type="text" inputmode="numeric" id="sr-pf-kodas" data-pf="kodas" value="' + esc(f.kodas) + '" placeholder="pvz., 300000000"' + neteisingas(e, "sr-pf-kodas") + '>', "Turi sutapti su kvietime nurodytu.") +
      lauk("sr-pf-asmuo", "Pasiūlymą teikia (vardas, pavardė)", '<input type="text" id="sr-pf-asmuo" data-pf="asmuo" value="' + esc(f.asmuo) + '" placeholder="pvz., Vardenė Pavardenė"' + neteisingas(e, "sr-pf-asmuo") + '>') +
      lauk("sr-pf-el", "El. paštas pasiūlymo kopijai", '<input type="email" id="sr-pf-el" data-pf="el" value="' + esc(f.el) + '" placeholder="pvz., vardas@tiekejas.lt"' + neteisingas(e, "sr-pf-el") + '>') + '</div>' +
      '<label class="sr-zymimas"><input type="checkbox" id="sr-pf-patvirtinu" data-pf="patvirtinu"' + (f.patvirtinu ? " checked" : "") + neteisingas(e, "sr-pf-patvirtinu") + '> Patvirtinu, kad pasiūlymas atitinka kvietimo sąlygas ir galioja iki sutarties sudarymo.</label>' +
      '<div class="ea-eile sr-tarpas"><button type="button" class="ea-btn ea-btn--pagr" data-veiksmas="srPateik"' + (S.siunciama ? ' aria-disabled="true"' : '') + '>' + (S.siunciama ? "Siunčiama..." : p && p.versijos.length && !p.atsiimta ? "Pateikti atnaujintą versiją (v" + (p.versijos.length + 1) + ")" : "Pateikti pasiūlymą") + '</button>' +
      (p && p.versijos.length && !p.atsiimta ? '<button type="button" class="ea-btn ea-btn--pavojus" data-veiksmas="srAtsiimk">Atsiimti pasiūlymą</button>' : '') +
      '<label class="sr-zymimas sr-imitacija"><input type="checkbox" data-veiksmas-change="srImituokKlaida"' + (S.serverioKlaida ? " checked" : "") + '> Imituoti serverio klaidą (demonstracija)</label>' +
      '<button type="button" class="ea-btn ea-btn--maz" data-veiksmas="srPavyzdinisPasiulymas">Užpildyti pavyzdiniu pasiūlymu</button></div>' + versijos + '</section>';
  }
  function sumuHtml(s) {
    if (!s) return '<span class="ea-sub">Įrašius vieneto kainą, sumos apskaičiuojamos pačios.</span>';
    return '<dl class="ea-sumos"><dt>Suma be PVM</dt><dd>' + esc(suma(s.be)) + '</dd><dt>PVM' + (s.tarifas !== null && isFinite(s.tarifas) ? " (" + s.tarifas + " %)" : "") + '</dt><dd>' + esc(s.pvm === null ? "pasirinkite PVM" : suma(s.pvm)) + '</dd><dt class="ea-viso">Suma su PVM</dt><dd class="ea-viso">' + esc(s.su === null ? "-" : suma(s.su)) + '</dd></dl>';
  }
  function etapas3() {
    if (S.kvBusena !== "issiusta") return '<div class="ea-card"><h3>Sprendimai</h3><p>Pirmiausia išsiųskite kvietimus.</p></div>';
    var G = galiojantys(), gauta = G.filter(function (x) { return x.busena === "galioja"; }).length;
    if (!poTermino()) return '<section class="ea-card" aria-labelledby="sr-e3-h"><h3 id="sr-e3-h" tabindex="-1">Pasiūlymai užantspauduoti iki termino</h3><p>Iki ' + esc(laikasTekstu(terminas())) + ' pasiūlymų turinio nemato niekas, net ir iniciatorius. Gauta: <b>' + gauta + ' iš ' + S.siunta.length + '</b>.</p>' +
      '<p class="ea-sub">Ankstesnio atvėrimo nėra: tiekėjas iki termino gali pasiūlymą atnaujinti ar atsiimti, todėl atvėrus anksčiau būtų matoma ne galutinė versija.</p><div class="ea-eile sr-tarpas"><button type="button" class="ea-btn" data-veiksmas="srPraleisk">Praleisti iki termino pabaigos (demonstracija)</button></div></section>';
    if (!S.atverta) return '<section class="ea-card" aria-labelledby="sr-e3-h"><h3 id="sr-e3-h" tabindex="-1">Terminas baigėsi - pasiūlymus galima atverti</h3><p>Gauta galiojančių pasiūlymų: <b>' + gauta + '</b> iš ' + S.siunta.length + ' kviestų tiekėjų.</p>' +
      '<div class="ea-laukai">' + lauk("sr-ns-vardas", "Vertintojas (vardas, pavardė)", '<input type="text" id="sr-ns-vardas" data-sp="nesaliskumas-vardas" value="' + esc(S.nesaliskumas.vardas) + '" placeholder="pvz., Vardenis Pavardenis"' + (S.nesKlaida && !valyk(S.nesaliskumas.vardas) ? ' aria-invalid="true"' : "") + '>') + '</div>' +
      '<label class="sr-zymimas"><input type="checkbox" id="sr-ns-ok" data-sp="nesaliskumas-ok"' + (S.nesaliskumas.ok ? " checked" : "") + (S.nesKlaida && !S.nesaliskumas.ok ? ' aria-invalid="true"' : "") + '> Patvirtinu, kad su kviestais tiekėjais nesu susijęs ir jų pasiūlymų informacijos neatskleisiu (nešališkumas ir konfidencialumas).</label>' +
      (S.nesKlaida ? '<div class="ea-pastaba ea-pastaba--klaida" role="alert">Prieš atverdami pasiūlymus įrašykite vardą ir pažymėkite nešališkumo patvirtinimą.</div>' : '') +
      '<div class="ea-eile sr-tarpas"><button type="button" class="ea-btn ea-btn--pagr" data-veiksmas="srAtverkPasiulymus">Atverti pasiūlymus</button></div></section>';
    var R = reikalavimai(), gal = G.filter(function (x) { return x.busena === "galioja"; }), E = eile(), V = vartai(), Vt = S.vartai;
    var apzvalga = '<div class="ea-lent-remas"><table class="ea-lent ea-lent--kort"><caption class="ea-sr">Gauti pasiūlymai</caption><thead><tr><th scope="col">Tiekėjas</th><th scope="col">Pasiūlymas</th><th scope="col">Galutinė versija</th><th scope="col">Būsena</th></tr></thead><tbody>' +
      G.map(function (x) {
        return '<tr><th scope="row">' + esc(x.t.pav) + '</th><td data-e="Pasiūlymas">' + (x.p ? esc(x.p.numeris) : "-") + '</td><td data-e="Galutinė versija">' + (x.v ? "v" + x.v.v + " · " + esc(x.v.gauta) + (x.p.versijos.length > 1 ? ' <span class="ea-pilka">(ankstesnės: ' + x.p.versijos.slice(0, -1).map(function (y) { return "v" + y.v; }).join(", ") + ')</span>' : "") : "-") + '</td><td data-e="Būsena">' +
          (x.busena === "galioja" ? '<span class="ea-zyma ea-zyma--gerai">vertinamas</span>' : x.busena === "atsiimtas" ? '<span class="ea-zyma">atsiimtas ' + esc(x.p.atsiimta.laikas) + '</span>' : '<span class="ea-zyma">nepateikė</span>') + '</td></tr>';
      }).join("") + '</tbody></table></div>';
    var palyg = '<div class="ea-lent-remas"><table class="ea-lent ea-lent--kort sr-palyg"><caption class="ea-sr">Palyginimas: ko prašėme, ką pasiūlė tiekėjas, koks įrodymas ir ką nusprendė vertintojas</caption><thead><tr><th scope="col">Ko prašėme</th><th scope="col">Tiekėjas</th><th scope="col">Ką pasiūlė</th><th scope="col">Įrodymas</th><th scope="col">Sprendimas</th></tr></thead><tbody>' +
      R.map(function (r) {
        return gal.map(function (x, n) {
          var sp = S.sprendimai[r.k + "|" + x.i] || { s: "", pastaba: "" }, ir = irodymas(r, x.v.duomenys), pt = patikra(r, x.v.duomenys), id = "sr-sp-" + r.k + "-" + x.i;
          var tusc = S.sprKlaida && !sp.s;
          return '<tr>' + (n === 0 ? '<th scope="rowgroup" rowspan="' + gal.length + '">' + esc(r.ko) + '</th>' : '') + '<td data-e="Tiekėjas">' + esc(x.t.pav) + '</td><td data-e="Ką pasiūlė">' + esc(pasiule(r, x.v.duomenys)) +
            (pt ? '<div class="sr-patikra sr-patikra--' + (pt.ok ? "gerai" : "ne") + '">Sistemos patikra: ' + esc(pt.t) + '</div>' : '') + '</td><td data-e="Įrodymas">' +
            (ir ? '<button type="button" class="sr-nuor" data-veiksmas="srAtsisiuskPrieda" data-i="' + x.i + '" data-sha="' + ir.sha + '">' + esc(ir.pav) + '</button><div class="ea-pilka">SHA-256 ' + esc(ir.sha.slice(0, 12)) + '</div>' : '<span class="ea-pilka">Nurodyta pasiūlyme</span>') + '</td>' +
            '<td class="ea-su-lauku" data-e="Sprendimas"><label class="ea-sr" for="' + id + '">Sprendimas: ' + esc(x.t.pav) + ', ' + esc(r.ko) + '</label><select id="' + id + '" data-sp="s" data-r="' + r.k + '" data-i="' + x.i + '"' + (tusc ? ' aria-invalid="true"' : '') + '><option value="">- pasirinkite -</option><option value="atitinka"' + (sp.s === "atitinka" ? " selected" : "") + '>Atitinka</option><option value="neatitinka"' + (sp.s === "neatitinka" ? " selected" : "") + '>Neatitinka</option></select>' +
            '<label class="ea-sr" for="' + id + '-p">Pastaba: ' + esc(x.t.pav) + ', ' + esc(r.ko) + '</label><input type="text" id="' + id + '-p" data-sp="pastaba" data-r="' + r.k + '" data-i="' + x.i + '" value="' + esc(sp.pastaba) + '" placeholder="pvz., Atitinka pagal specifikaciją"></td></tr>';
        }).join("");
      }).join("") + '</tbody></table></div>';
    var eilHtml = '<div class="ea-lent-remas"><table class="ea-lent ea-lent--kort"><caption class="ea-sr">Kainos ir eilė</caption><thead><tr><th scope="col">Tiekėjas</th><th scope="col" class="ea-sk">Kaina be PVM</th><th scope="col" class="ea-sk">Kaina su PVM</th><th scope="col">Vertinimas</th><th scope="col">Eilė</th></tr></thead><tbody>' +
      E.visi.map(function (x) {
        var n = E.tinkami.indexOf(x);
        return '<tr><th scope="row">' + esc(x.t.pav) + '</th><td class="ea-sk" data-e="Kaina be PVM">' + esc(suma(x.v.duomenys.be)) + '</td><td class="ea-sk" data-e="Kaina su PVM">' + esc(x.v.duomenys.su === null ? "-" : suma(x.v.duomenys.su)) + '</td><td data-e="Vertinimas">' +
          (x.atitinka ? '<span class="ea-zyma ea-zyma--gerai">atitinka visus</span>' : x.neatitinka ? '<span class="ea-zyma ea-zyma--klaida">neatitinka</span>' : '<span class="ea-zyma">nebaigta</span>') + '</td><td data-e="Eilė">' + (n >= 0 ? n + 1 : "-") + '</td></tr>';
      }).join("") + '</tbody></table></div>';
    var laimetojas = "";
    if (S.laimetojas !== null && V.laimetojas) laimetojas = '<div class="ea-pastaba ea-pastaba--gerai"><strong>Laimėtojas patvirtintas</strong>' + esc(V.laimetojas.t.pav) + ' · ' + esc(S.pas[V.laimetojas.i].numeris) + ' v' + V.laimetojas.v.v + ' · ' + esc(suma(V.laimetojas.v.duomenys.be)) + ' be PVM. <button type="button" class="ea-btn ea-btn--maz ea-btn--tylus" data-veiksmas="srAtsaukLaimetoja">Atšaukti</button></div>';
    else if (E.siulomas) laimetojas = '<div class="ea-pastaba"><strong>Siūloma (nepatvirtinta)</strong>Mažiausią kainą be PVM iš visus reikalavimus atitinkančių pasiūlė ' + esc(E.siulomas.t.pav) + ' (' + esc(suma(E.siulomas.v.duomenys.be)) + '). <button type="button" class="ea-btn ea-btn--maz ea-btn--pagr" data-veiksmas="srPatvirtinkLaimetoja" data-i="' + E.siulomas.i + '">Patvirtinti laimėtoją</button></div>';
    else laimetojas = '<div class="ea-pastaba"' + (S.sprKlaida ? ' role="alert"' : '') + '>' + (E.visiVertinti ? "Nė vienas pasiūlymas neatitinka visų reikalavimų - sutarties sudaryti negalima." : "Įvertinkite visus pasiūlymus pagal visus reikalavimus - tada bus pasiūlytas laimėtojas.") + '</div>';
    var vartaiHtml = '<section class="ea-card" aria-labelledby="sr-vartai-h"><h3 id="sr-vartai-h" tabindex="-1">Kontrolės saugikliai</h3><p class="ea-sub">„Parengti pažymą“ tampa galimas tik visiems trims saugikliams išsipildžius. Ribos įrašomos pagal organizacijos tvarką ir niekur neišsaugomos.</p><div class="sr-vartai">' +
      vartuKortele(V.vartai[0], lauk("sr-v-lesos", "Patvirtintos lėšos, Eur", '<input type="text" inputmode="decimal" id="sr-v-lesos" data-sp="v-lesos" value="' + esc(Vt.lesos) + '" placeholder="pvz., 8000">') +
        '<fieldset class="ea-laukas sr-radijai"><legend class="ea-etikete">Lėšos nurodytos</legend>' + [["be", "be PVM"], ["su", "su PVM"]].map(function (o) { return '<label class="sr-radijas"><input type="radio" name="sr-v-pvm" data-sp="v-lesuPvm" value="' + o[0] + '"' + (Vt.lesuPvm === o[0] ? " checked" : "") + '> ' + o[1] + '</label>'; }).join("") + '</fieldset>' +
        lauk("sr-v-lesuDok", "Lėšas patvirtinantis dokumentas", '<input type="text" id="sr-v-lesuDok" data-sp="v-lesuDok" value="' + esc(Vt.lesuDok) + '" placeholder="pvz., Paraiška Nr. P-2026-123">')) +
      vartuKortele(V.vartai[1], '<p class="ea-sub">Tikrina sistema: neskelbiamos apklausos riba ir mažos vertės pirkimo riba iš G-Procure bendrų nustatymų.</p>') +
      vartuKortele(V.vartai[2], lauk("sr-v-tvirtina", "Pažymą tvirtina (vardas, pavardė)", '<input type="text" id="sr-v-tvirtina" data-sp="v-tvirtina" value="' + esc(Vt.tvirtina) + '" placeholder="pvz., Vardenis Pavardenis">') +
        lauk("sr-v-pareigos", "Pareigos", '<input type="text" id="sr-v-pareigos" data-sp="v-pareigos" value="' + esc(Vt.pareigos) + '" placeholder="pvz., Pirkimų grupės vadovas">') +
        lauk("sr-v-riba", "Įgaliojimo riba, Eur be PVM", '<input type="text" inputmode="decimal" id="sr-v-riba" data-sp="v-riba" value="' + esc(Vt.riba) + '" placeholder="pvz., 10000">') +
        lauk("sr-v-igaliojimas", "Įgaliojimą suteikiantis dokumentas", '<input type="text" id="sr-v-igaliojimas" data-sp="v-igaliojimas" value="' + esc(Vt.igaliojimas) + '" placeholder="pvz., Įsakymas Nr. 26IS-1">') +
        '<label class="sr-zymimas"><input type="checkbox" id="sr-v-galioja" data-sp="galioja"' + (Vt.galioja ? " checked" : "") + '> Įgaliojimas galioja pažymos tvirtinimo dieną.</label>') +
      '</div><div class="ea-eile sr-tarpas"><button type="button" class="ea-btn" data-veiksmas="srTikrinkVartus">Patikrinti saugiklius</button>' +
      '<button type="button" class="ea-btn ea-btn--pagr" id="sr-pazyma" data-veiksmas="srParenk"' + (V.ok ? "" : ' aria-disabled="true" aria-describedby="sr-pazyma-kodel"') + '>Parengti pažymą</button>' +
      (V.ok ? "" : '<span class="ea-sub" id="sr-pazyma-kodel">Neišsipildę saugikliai: ' + V.vartai.filter(function (g) { return !g.ok; }).map(function (g) { return g.pav; }).join("; ") + '.</span>') + '</div>' +
      (S.vartuKlaida && !V.ok ? '<div class="ea-pastaba ea-pastaba--klaida" role="alert">Pažyma neparengta: išsipildyti turi visi trys saugikliai.</div>' : '') + paketoHtml() + '</section>';
    return '<section class="ea-card" aria-labelledby="sr-e3-h"><h3 id="sr-e3-h" tabindex="-1">Sprendimų ekranas</h3><p class="ea-sub">Vertinama tik kiekvieno tiekėjo galutinė (paskutinė iki termino) versija. Sistemos patikros - užuomina; sprendžia vertintojas.</p>' + apzvalga + '</section>' +
      '<section class="ea-card" aria-labelledby="sr-palyg-h"><h3 id="sr-palyg-h">Ko prašėme → Ką pasiūlė → Įrodymas → Sprendimas</h3>' + (gal.length ? palyg : '<p>Galiojančių pasiūlymų nėra.</p>') + '</section>' +
      '<section class="ea-card" aria-labelledby="sr-eile-h"><h3 id="sr-eile-h">Kainos ir eilė</h3>' + eilHtml + laimetojas + '<div class="ea-eile sr-tarpas"><button type="button" class="ea-btn ea-btn--maz" data-veiksmas="srAtnaujinkEile">Atnaujinti eilę</button></div></section>' +
      vartaiHtml + zurnaloHtml();
  }
  function vartuKortele(g, vidus) {
    return '<div class="sr-vartas sr-vartas--' + (g.ok ? "gerai" : "ne") + '"><h4>' + (g.ok ? '<span class="ea-zyma ea-zyma--gerai">išsipildė</span> ' : '<span class="ea-zyma ea-zyma--demesio">neišsipildė</span> ') + esc(g.pav) + '</h4>' + vidus +
      '<ul class="sr-vartas-eil">' + g.eil.map(function (x) { return '<li class="' + (x.info ? "sr-info" : x.ok ? "sr-ok" : "sr-ne") + '">' + esc(x.t) + '</li>'; }).join("") + '</ul></div>';
  }
  function paketoHtml() {
    if (!S.paketas) return "";
    if (S.paketas.klaida) return '<div class="ea-pastaba ea-pastaba--klaida" role="alert"><strong>Pažymos parengti nepavyko</strong>' + esc(S.paketas.klaida) + '</div>';
    var m = S.paketas.manifestas;
    return '<div class="ea-pastaba ea-pastaba--gerai"><strong id="sr-paketas-h" tabindex="-1">Pažyma ir paketas DVS parengti</strong>Atsisiųstas failas ' + esc(S.paketas.vardas) + '. Jame: pažyma (Word), laimėtojo pasiūlymo ' + esc(m.laimetojas.pasiulymas) + ' v' + m.laimetojas.versija + ' duomenys ir priedai (ta pati užfiksuota versija), manifestas su SHA-256 santraukomis ir audito žurnalas.' +
      '<ul class="sr-sar">' + m.failai.map(function (f) { return '<li><code>' + esc(f.kelias) + '</code> <span class="ea-pilka">' + esc(f.sha256.slice(0, 12)) + '</span></li>'; }).join("") + '<li><code>manifestas.json</code></li><li><code>audito_zurnalas.json</code></li></ul></div>';
  }
  function zurnaloHtml() {
    return '<details class="ea-card sr-zurnalas"><summary>Audito žurnalas (' + S.zurnalas.length + ')</summary><p class="ea-sub">Kiekvienas įrašas paketui sujungiamas maišų grandine (SHA-256 apima ankstesnio įrašo maišą).</p><ol>' +
      S.zurnalas.map(function (e) { return '<li><b>' + esc(e.laikas) + '</b> · ' + esc(e.kas) + ': ' + esc(e.veiksmas) + (e.info ? ' <span class="ea-pilka">(' + esc(e.info) + ')</span>' : '') + '</li>'; }).join("") + '</ol></details>';
  }
  function piesk() {
    var v = $("sr-vieta"); if (!v) return Promise.resolve();
    v.innerHTML = juostaHtml() + (S.zingsnis === 1 ? etapas1() : S.zingsnis === 2 ? etapas2() : etapas3());
    return Promise.resolve();
  }
  function fokusuok(id) { var e = $(id); if (e) { if (!e.hasAttribute("tabindex") && !/^(BUTTON|A|INPUT|SELECT|TEXTAREA)$/.test(e.tagName)) e.setAttribute("tabindex", "-1"); e.focus(); } }
  function surinkVisus() { if (S.zingsnis === 1) surinkKvietima(); else if (S.zingsnis === 2 && S.kvBusena === "issiusta" && !poTermino()) surinkForma(); else if (S.zingsnis === 3) surinkSprendimus(); }

  /* ---------- vaizdo atvėrimas ir uždarymas ---------- */
  function atverk() {
    var v = $("sr-vieta"), sel = $("form-selector"), gpk = $("gpk"); if (!v) return Promise.resolve();
    if (global.GP_APKLAUSA_UI) global.GP_APKLAUSA_UI.slepk();
    if (sel) sel.style.display = "none"; if (gpk) gpk.hidden = true;
    ["toolbar", "form-container"].forEach(function (x) { var e = $(x); if (e) e.style.display = "none"; });
    v.hidden = false;
    return piesk().then(function () { fokusuok("sr-h"); global.scrollTo(0, 0); });
  }
  function uzdaryk() {
    var v = $("sr-vieta"), sel = $("form-selector"), gpk = $("gpk");
    if (v) { v.hidden = true; v.innerHTML = ""; }
    if (sel) sel.style.display = "block"; if (gpk) gpk.hidden = false;
    var h = doc.querySelector("#form-selector h2"); if (h) { h.setAttribute("tabindex", "-1"); h.focus(); }
  }
  function zingsnis(n) { surinkVisus(); S.zingsnis = n; S.rezultatas = null; return piesk().then(function () { fokusuok(n === 1 ? (S.kvBusena === "issiusta" ? "sr-siunta-h" : "sr-e1-h") : n === 2 ? "sr-e2-h" : "sr-e3-h"); }); }

  /* ---------- pavyzdžiai (išgalvoti duomenys) ---------- */
  function pavyzdys() {
    var t = new Date(dabar().getTime() + 3 * 86400000); t.setHours(10, 0, 0, 0);
    S = naujaBusena();
    S.kv = { pav: "Nešiojamieji kompiuteriai darbo vietoms", aprasas: "14 col. ekranas, 16 GB RAM, 512 GB SSD, lietuviška klaviatūra.", kiekis: "5", vnt: "vnt.", objektas: "prekes", verte: "6500",
      garantija: "24", pristatymas: "15", kiti: ["Kartu pateikiama gamintojo atitikties deklaracija"], terminas: laukoReiksme(t), iniciatorius: "Vardenis Pavardenis", iniciatoriausEl: "iniciatorius@imone.example",
      tiekejai: [{ pav: "UAB „Pavyzdys A“", kodas: "300000001", el: "pasiulymai@pavyzdys-a.example" }, { pav: "UAB „Pavyzdys B“", kodas: "300000002", el: "pardavimai@pavyzdys-b.example" },
        { pav: "UAB „Pavyzdys C“", kodas: "300000003", el: "info@pavyzdys-c.example" }], priezastis: "" };
    return piesk().then(function () { fokusuok("sr-e1-h"); });
  }
  var PAVYZDINIAI = [
    { modelis: "Gamintojas A Modelis 14 G5", garantija: "36", pristatymas: "10", kaina: "1180,00", kitas: "Atitinka - deklaracija pridėta", asmuo: "Vardenė Pavardenė" },
    { modelis: "Gamintojas B Modelis 140", garantija: "24", pristatymas: "14", kaina: "1095,50", kitas: "Atitinka - deklaracija pridėta", asmuo: "Jonas Pavyzdys" },
    { modelis: "Gamintojas C Modelis X14", garantija: "12", pristatymas: "7", kaina: "990,00", kitas: "Atitinka", asmuo: "Ona Pavyzdienė" }
  ];
  function pavyzdinisPasiulymas() {
    var i = S.tiekejas, f = forma(i), P = PAVYZDINIAI[i % PAVYZDINIAI.length], x = S.siunta[i];
    var failas = new File(["Techninė specifikacija: " + P.modelis + "\nPavyzdinis failas G-Procure demonstracijai.\n"], "Specifikacija_" + RAIDES[i] + ".txt", { type: "text/plain" });
    f.priedai = []; f.klaidos = [];
    return pridekPriedus([failas]).then(function () {
      var sha = f.priedai[0].sha;
      f.modelis = P.modelis; f.garantija = P.garantija; f.pristatymas = P.pristatymas; f.kaina = P.kaina; f.pvm = "standartinis";
      f.kodas = x.kodas; f.asmuo = P.asmuo; f.el = x.el; f.patvirtinu = true;
      reikalavimai().forEach(function (r) { f.irodymai[r.k] = r.k === "modelis" || r.tipas === "kitas" ? sha : "pasiulyme"; if (r.tipas === "kitas") f.kiti[r.k] = P.kitas; });
      return piesk();
    });
  }

  /* ---------- veiksmai (data-veiksmas) ---------- */
  global.GP_IVYKIAI && global.GP_IVYKIAI.veiksmai({
    srAtverk: function () { atverk(); },
    srUzdaryk: function () { uzdaryk(); },
    srIsNaujo: function () { if (S.kvBusena === "issiusta" && !global.confirm("Pradėti iš naujo? Visi demonstracijos duomenys bus išvalyti.")) return; S = naujaBusena(); piesk().then(function () { fokusuok("sr-h"); }); },
    srPavyzdys: function () { if (S.kvBusena === "issiusta" && !global.confirm("Užpildyti pavyzdžiu? Dabartiniai demonstracijos duomenys bus išvalyti.")) return; pavyzdys(); },
    srZingsnis: function (el) { zingsnis(+el.getAttribute("data-n")); },
    srEik: function (el) { var id = el.getAttribute("data-id"), e = $(id); if (e) { e.focus(); if (e.scrollIntoView) e.scrollIntoView({ block: "center" }); } },
    srPridekReikalavima: function () { surinkKvietima(); if (S.kv.kiti.length < 5) S.kv.kiti.push(""); piesk().then(function () { fokusuok("sr-kv-kitas-" + (S.kv.kiti.length - 1)); }); },
    srPridekTiekeja: function () { surinkKvietima(); if (S.kv.tiekejai.length < 8) S.kv.tiekejai.push({ pav: "", kodas: "", el: "" }); piesk().then(function () { fokusuok("sr-kv-t-pav-" + (S.kv.tiekejai.length - 1)); }); },
    srSalinkTiekeja: function (el) { surinkKvietima(); S.kv.tiekejai.splice(+el.getAttribute("data-i"), 1); piesk().then(function () { fokusuok("sr-e1t-h"); }); },
    srSiusk: function () { siuskKvietimus(); },
    srAtverkKaipTiekejas: function (el) { S.tiekejas = +el.getAttribute("data-i"); S.zingsnis = 2; S.rezultatas = null; piesk().then(function () { fokusuok("sr-e2-h"); }); },
    srTiekejas: function (el) { surinkVisus(); S.tiekejas = +el.getAttribute("data-i"); S.rezultatas = null; piesk().then(function () { fokusuok("sr-e2-h"); }); },
    srPriedai: function (el) { surinkForma(); pridekPriedus(el.files).then(function () { el.value = ""; return piesk(); }); },
    srSalinkPrieda: function (el) { surinkForma(); var f = forma(S.tiekejas), j = +el.getAttribute("data-j"), sha = f.priedai[j] && f.priedai[j].sha; f.priedai.splice(j, 1); Object.keys(f.irodymai).forEach(function (k) { if (f.irodymai[k] === sha) f.irodymai[k] = ""; }); piesk(); },
    srSumos: function () { surinkForma(); var f = forma(S.tiekejas), v = $("sr-sumos"); if (v) v.innerHTML = sumuHtml(sumos(f));
      var kitas = $("sr-pf-pvmKitas"); if ((f.pvm === "kitas") !== !!kitas) piesk().then(function () { fokusuok(f.pvm === "kitas" ? "sr-pf-pvmKitas" : "sr-pf-pvm-" + f.pvm); }); },
    srImituokKlaida: function (el) { S.serverioKlaida = !!el.checked; },
    srPateik: function () { if (S.siunciama) return; pateikPasiulyma(); },
    srAtsiimk: function () { if (!global.confirm("Atsiimti pasiūlymą? Jis nebus vertinamas. Iki termino pabaigos galėsite pateikti naują versiją.")) return; atsiimk(); },
    srPavyzdinisPasiulymas: function () { pavyzdinisPasiulymas(); },
    srPraleisk: function () { surinkVisus(); var t = terminas(); if (!t) return; S.poslinkis = t.getTime() + 60000 - NUST.dabar(); zurnalas("Serveris", "Pasiūlymų pateikimo terminas baigėsi", "pasiūlymų nebepriimama"); S.rezultatas = null; piesk().then(function () { fokusuok("sr-h"); }); },
    srAtverkPasiulymus: function () {
      surinkSprendimus();
      if (!valyk(S.nesaliskumas.vardas) || !S.nesaliskumas.ok) { S.nesKlaida = true; piesk().then(function () { fokusuok(valyk(S.nesaliskumas.vardas) ? "sr-ns-ok" : "sr-ns-vardas"); }); return; }
      S.nesKlaida = false; S.atverta = true;
      zurnalas("Vertintojas", "Patvirtintas nešališkumas ir atverti pasiūlymai", valyk(S.nesaliskumas.vardas));
      piesk().then(function () { fokusuok("sr-e3-h"); });
    },
    srAtnaujinkEile: function () { surinkSprendimus(); var E = eile(); S.sprKlaida = !E.visiVertinti; piesk().then(function () { fokusuok("sr-eile-h"); }); },
    srPatvirtinkLaimetoja: function (el) {
      surinkSprendimus(); var E = eile(), i = +el.getAttribute("data-i");
      if (!E.siulomas || E.siulomas.i !== i) { piesk(); return; }
      S.laimetojas = i; zurnalas("Vertintojas", "Patvirtintas laimėtojas", E.siulomas.t.pav + ", " + S.pas[i].numeris + " v" + E.siulomas.v.v);
      piesk().then(function () { fokusuok("sr-vartai-h"); });
    },
    srAtsaukLaimetoja: function () { surinkSprendimus(); S.laimetojas = null; S.paketas = null; zurnalas("Vertintojas", "Laimėtojo patvirtinimas atšauktas", ""); piesk().then(function () { fokusuok("sr-eile-h"); }); },
    srTikrinkVartus: function () { surinkSprendimus(); piesk().then(function () { fokusuok("sr-vartai-h"); }); },
    srParenk: function () { parenkPazyma(); },
    srAtsisiuskPrieda: function (el) {
      var p = S.pas[+el.getAttribute("data-i")], v = p && p.versijos[p.versijos.length - 1], sha = el.getAttribute("data-sha");
      var pr = v && v.duomenys.priedai.filter(function (x) { return x.sha === sha; })[0]; if (pr) NUST.atsisiusk(pr.failas, pr.pav);
    }
  });

  /* Sprendimų ekrane pakeitus sprendimą - laimėtojo patvirtinimas nebegalioja (vertinimas pasikeitė) */
  doc.addEventListener("change", function (ev) {
    var t = ev.target; if (!t || !t.closest || !t.closest("#sr-vieta")) return;
    if (t.getAttribute("data-sp") === "s") { surinkSprendimus(); if (S.laimetojas !== null) { S.laimetojas = null; S.paketas = null; zurnalas("Sistema", "Laimėtojo patvirtinimas nebegalioja", "pakeistas vertinimo sprendimas"); } piesk().then(function () { fokusuok(t.id); }); }
    else if (/^(v-|galioja)/.test(t.getAttribute("data-sp") || "")) { surinkSprendimus(); var id = t.id || null; piesk().then(function () { if (id) fokusuok(id); }); }
  });

  function init() { kortele(); }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", init); else init();

  global.GP_SRAUTAS = { versija: "0.1", atverk: atverk, uzdaryk: uzdaryk, busena: function () { return S; }, isvalyk: function () { S = naujaBusena(); return piesk(); }, nustatyk: function (o) { for (var k in o) if (Object.prototype.hasOwnProperty.call(NUST, k)) NUST[k] = o[k]; },
    pavyzdys: pavyzdys, siuskKvietimus: siuskKvietimus, pateikPasiulyma: pateikPasiulyma, pavyzdinisPasiulymas: pavyzdinisPasiulymas, atsiimk: atsiimk, parenkPazyma: parenkPazyma,
    reikalavimai: reikalavimai, sumos: sumos, eile: eile, vartai: vartai, grandine: grandine, zingsnis: zingsnis, piesk: piesk, PASTAS_RE: PASTAS_RE };
})(window);
