/* ============================================================================
 * G-Procure  PP-plan/plano-derinimas.js   (window.GP_PLANO_DERINIMAS)
 *
 * Skirtukas „Derinimas“ (2026-12-30, naudotojo sprendimas, 3 etapas), be serverio - keičiamasi nuorodomis ir failais:
 *   1) poreikių forma padaliniui - nuoroda į poreikiai.html (poreikiu-nuoroda.js) arba Excel failas, kurio stulpelius plano importas atpažįsta;
 *   2) užpildytų formų surinkimas - atsakymų nuorodos ir keli failai iš karto, kiekviena eilutė palyginama su planu, į planą patenka tik žmogaus pažymėtos;
 *   3) derinimo būsena prie kiekvieno pirkimo; suderinus užfiksuojamos reikšmės, todėl vėlesnis pakeitimas matomas („Pakeista po suderinimo“);
 *   4) plano versijos: išsaugoti, palyginti dvi, grąžinti.
 * Failus skaito ir su planu lygina modulio importas (skaitykPlanoFaila, palyginkSuPlanu) - čia taisyklės nekartojamos.
 * Būseną nustato žmogus: įrankis nieko „nesuderina“ ir plano netvirtina. DI nenaudojama, niekas nesiunčiama.
 * ========================================================================== */
(function (global) {
  "use strict";

  var RAKTAS = "gprocure.planas.versijos", PAV = "Pirkimų plano versijos";
  var RIBA = 10, AUTO_RIBA = 3, DYDIS = 1500000, RODOMA = 100;   // versijos neturi užimti vietos, kurios reikia pačiam planui
  var BUSENOS = { nera: "Nepateikta derinti", derinamas: "Derinama", grazintas: "Grąžinta tikslinti", pakeistas: "Pakeista po suderinimo", suderintas: "Suderinta" };
  var ZENKLAS = { nera: "", derinamas: "blue", grazintas: "yellow", pakeistas: "yellow", suderintas: "green" };
  var FIKSUOJAMA = ["objektas", "verte", "rusis", "budas", "bvpz", "imone", "trukme", "inicData", "pirkimoData", "sutarciesData", "reikiaIki", "ketvirtis"];
  var DER = ["derinimas", "derPastaba", "derData", "derParasas"];
  var M = null, SUR = null, FILTRAS = { busena: "visi", padalinys: "" }, VISI = false, ATMINTIS = [], PALYG = null, NUO = null;

  function $(id) { return document.getElementById(id); }
  function kiek(n, v, d, g) { var x = n % 10, s = n % 100; return n + " " + (x === 1 && s !== 11 ? v : x >= 2 && (s < 10 || s >= 20) ? d : g); }
  function pirk(n) { return kiek(n, "pirkimas", "pirkimai", "pirkimų"); }
  function norm(s) { return String(s == null ? "" : s).replace(/\s+/g, " ").trim().toLowerCase(); }
  function yra(v) { return v != null && String(v).trim() !== ""; }
  function klonas(x) { return JSON.parse(JSON.stringify(x)); }

  /* ==================== Skaičiavimas (grynos funkcijos) ==================== */
  function lyg(k, v) { return k === "bvpz" ? String(v == null ? "" : v).replace(/\D/g, "").slice(0, 8) : M.lyginama(k, v); }
  function skiriasi(a, b, laukai) { return laukai.filter(function (k) { return lyg(k, a[k]) !== lyg(k, b[k]); }); }
  function fiksuok(p) { var o = {}; FIKSUOJAMA.forEach(function (k) { if (yra(p[k])) o[k] = p[k]; }); return o; }
  function pokyciai(p) { return p.derParasas && typeof p.derParasas === "object" ? skiriasi(p.derParasas, p, FIKSUOJAMA) : []; }
  function busena(p) {
    var d = p.derinimas;
    if (d === "suderintas" && pokyciai(p).length) return "pakeistas";
    return Object.prototype.hasOwnProperty.call(BUSENOS, d) ? d : "nera";
  }
  /* Failo ar senos kopijos reikšmė -> būsenos kodas; neatpažinta - "" */
  function kodas(t) {
    var n = norm(t);
    return Object.keys(BUSENOS).filter(function (k) { return k !== "nera" && (k === n || BUSENOS[k].toLowerCase() === n); })[0] || "";
  }
  function normalizuok(p) {
    if (p.derinimas != null) {
      var k = kodas(p.derinimas);
      if (!k && yra(p.derinimas) && norm(p.derinimas) !== BUSENOS.nera.toLowerCase() && !yra(p.derPastaba)) p.derPastaba = "Faile nurodyta būsena: " + p.derinimas;
      if (k) p.derinimas = k; else delete p.derinimas;
    }
    if (p.derPastaba != null) p.derPastaba = String(p.derPastaba).slice(0, 300);
    if (p.derParasas != null && (typeof p.derParasas !== "object" || Array.isArray(p.derParasas))) delete p.derParasas;
    return p;
  }
  function nustatyk(p, b, pastaba) {
    if (b === "nera") { DER.forEach(function (k) { delete p[k]; }); return; }
    p.derinimas = b; p.derData = M.siandien();
    if (yra(pastaba)) p.derPastaba = String(pastaba).trim().slice(0, 300); else delete p.derPastaba;
    if (b === "suderintas") p.derParasas = fiksuok(p); else delete p.derParasas;
  }

  /* Du planai: tas pats pirkimas - tas pats įrašo id, o jo nesant - tas pats importo raktas (Nr. arba organizacija, objektas ir laikas) */
  function palygink(buvo, yraDabar) {
    var pagalId = {}, pagalR = {}, rasti = {}, out = { nauji: [], pasalinti: [], pakeisti: [], tokie: 0 };
    buvo.forEach(function (p) { pagalId[p.id] = p; });
    var like = [];
    var pora = function (a, b) {
      rasti[a.id] = 1;
      var l = skiriasi(a, b, M.laukai().map(function (x) { return x[1]; }));
      if (l.length) out.pakeisti.push({ a: a, b: b, laukai: l }); else out.tokie++;
    };
    yraDabar.forEach(function (p) { if (pagalId[p.id]) pora(pagalId[p.id], p); else like.push(p); });
    buvo.forEach(function (p) { if (!rasti[p.id]) (pagalR[M.raktas(p)] = pagalR[M.raktas(p)] || []).push(p); });
    like.forEach(function (p) { var a = (pagalR[M.raktas(p)] || []).shift(); if (a) pora(a, p); else out.nauji.push(p); });
    out.pasalinti = buvo.filter(function (p) { return !rasti[p.id]; });
    return out;
  }
  function suma(a) { return global.GP_PLANO_GRUPES.suma(a); }

  /* Surinktų formų eilutės. failai: [{ vardas, irasai, padaliniai }]. Kiekvienas failas su planu lyginamas atskirai, todėl tas pats
     plano pirkimas dviejuose failuose matomas abiejuose; tokių galima pažymėti tik vieną (`grupe`). */
  function surink(failai) {
    var raktai = {};
    failai.forEach(function (f, i) {
      f.eil = [];
      if (f.ats) atsakymoEil(f);
      f.irasai.forEach(function (r) { DER.forEach(function (k) { delete r[k]; }); });
      var pal = M.palygink(f.irasai);
      // Tas pats Nr. faile dukart - antroji eilutė lyginama su tuo pačiu plano pirkimu, kad netaptų nauju pirkimu
      pal.nauji = pal.nauji.filter(function (r) {
        if (!r.nr) return true;
        var x = M.palygink([r]); pal.pakeisti = pal.pakeisti.concat(x.pakeisti); pal.sutampa = pal.sutampa.concat(x.sutampa);
        return x.nauji.length > 0;
      });
      pal.nauji.forEach(function (r) { f.eil.push({ r: r, tipas: "nauja", laukai: [], grupe: r.nr ? M.raktas(r) : f.ats && f.ats.id ? "f|" + f.ats.id + "|" + M.raktas(r) : null }); });
      pal.pakeisti.forEach(function (x) { f.eil.push({ r: x.r, tipas: "keiciasi", pid: x.p.id, buvo: klonas(x.p), laukai: x.laukai, grupe: "p|" + x.p.id }); });
      f.sutampa = (f.sutampa || 0) + pal.sutampa.length;
      var pad = f.irasai.map(function (r) { return norm(r.padalinys); }).filter(Boolean);
      f.nera = !f.ats && pal.pakeisti.length + pal.sutampa.length ? pal.nera.filter(function (p) { return pad.indexOf(norm(p.padalinys)) >= 0; }) : [];
      f.eil.forEach(function (e) { var k = e.grupe || M.raktas(e.r); (raktai[k] = raktai[k] || []).push({ f: i, e: e }); });
    });
    Object.keys(raktai).forEach(function (k) {
      raktai[k].forEach(function (x, i) {
        var kiti = raktai[k].filter(function (y) { return y !== x; });
        x.e.kartojasi = kiti.map(function (y) { return failai[y.f].vardas; }).filter(function (v, j, a) { return a.indexOf(v) === j; });
        x.e.paz = x.e.tipas !== "nebereikia" && !(x.e.grupe && i > 0);
      });
    });
    return failai;
  }
  /* Atsakymo iš formos naršyklėje eilutės: pirkimas atpažįstamas pagal plano įrašo id, atsiųsti tik pakeisti laukai. Pirkimo šalinimą pažymi žmogus. */
  function atsakymoEil(f) {
    var a = f.ats, nerasti = [], rask = function (x) { var p = M.procs().filter(function (y) { return y.id === x.pid; })[0]; if (!p) nerasti.push(pavad(x)); return p; };
    f.sutampa = a.nepakeista;
    a.pakeisti.forEach(function (x) {
      var p = rask(x); if (!p) return;
      global.GP_PLANO_LAIKAS.pasenusios(p, x.laukai, M.parseData).forEach(function (k) { x.laukai[k] = ""; });   // pakeistas ketvirtis - ankstesnė data nebetinka
      var l = skiriasi(p, x.laukai, Object.keys(x.laukai));
      if (l.length) f.eil.push({ r: klonas(x.laukai), tipas: "keiciasi", pid: p.id, buvo: klonas(p), laukai: l, grupe: "p|" + p.id }); else f.sutampa++;
    });
    a.nebereikia.forEach(function (x) { var p = rask(x); if (p) f.eil.push({ r: klonas(p), tipas: "nebereikia", pid: p.id, buvo: klonas(p), laukai: [], grupe: "p|" + p.id }); });
    if (nerasti.length) f.pastabos.push("Plane nerasti ir neįtraukiami pirkimai, kuriuos padalinys pakeitė ar kurių atsisakė: " + nerasti.join("; "));
  }
  function taikyk(procs, eil) {
    var n = { nauji: 0, atnaujinta: 0, pasalinta: 0 };
    eil.forEach(function (e) {
      if (e.tipas === "nebereikia") { var i = procs.map(function (x) { return x.id; }).indexOf(e.pid); if (i >= 0) { procs.splice(i, 1); n.pasalinta++; } return; }
      var r = klonas(e.r), p = e.pid && procs.filter(function (x) { return x.id === e.pid; })[0];
      if (p) { M.atnaujink(p, r); n.atnaujinta++; } else { p = r; procs.push(p); n.nauji++; }
      nustatyk(p, "derinamas", p.derPastaba);
    });
    return n;
  }

  /* ==================== Plano versijos ==================== */
  function skaitykVersijas() {
    if (M.pavyzdys()) return { busena: "yra", v: ATMINTIS };
    var r = global.GP_SAUGYKLA.skaityk(RAKTAS, { tikrink: function (v) { return (v && Array.isArray(v.versijos)) || "netinkama versijų sandara"; }, kitasSkirtukas: PAV });
    if (r.busena === "nera") return { busena: "nera", v: [] };
    if (r.busena !== "yra") return { busena: r.busena, v: [], klaida: global.GP_SAUGYKLA.pranesimas(r, PAV) };
    return { busena: "yra", v: r.reiksme.versijos.filter(function (x) { return x && /^v[\w-]{1,40}$/.test(x.id) && Array.isArray(x.irasai); }) };
  }
  function rasykVersijas(v) {
    if (M.pavyzdys()) { ATMINTIS = v; return { ok: true }; }
    var o = { schema: 1, versijos: v };
    if (JSON.stringify(o).length > DYDIS) return { ok: false, tekstas: "Versijoms skirta vieta naršyklėje pilna. Ištrinkite nebereikalingą versiją arba eksportuokite planą į Excel." };
    var r = global.GP_SAUGYKLA.rasyk(RAKTAS, o, { kitasSkirtukas: PAV });
    return r.ok ? { ok: true } : { ok: false, tekstas: global.GP_SAUGYKLA.pranesimas(r, PAV) };
  }
  function issaugok(pav, auto) {
    var S = skaitykVersijas();
    if (S.klaida) return { ok: false, tekstas: S.klaida };
    if (!auto && S.v.filter(function (x) { return !x.auto; }).length >= RIBA) return { ok: false, tekstas: "Galima laikyti iki " + RIBA + " savo versijų. Ištrinkite nebereikalingą." };
    var d = new Date(), v = { id: "v" + d.getTime().toString(36) + "-" + Math.random().toString(36).slice(2, 6), pav: String(pav).trim().slice(0, 120), data: M.siandien() + " " + ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2), irasai: klonas(M.procs()) };
    if (auto) v.auto = true;
    var visi = [v].concat(S.v), a = 0;
    return Object.assign(rasykVersijas(visi.filter(function (x) { return !x.auto || ++a <= AUTO_RIBA; })), { id: v.id });
  }

  /* ==================== Poreikių forma (Excel) ==================== */
  var STULPELIAI = [["Nr.", "nr", 12], ["Pirkimo objektas", "objektas", 46], ["Rūšis", "rusis", 12], ["Vertė be PVM", "verte", 16], ["BVPŽ", "bvpz", 14], ["Ketvirtis", "ketvirtis", 18],
    ["Reikalinga iki", "reikiaIki", 15], ["Trukmė (mėn.)", "trukme", 14], ["Iniciatorius", "iniciatorius", 24], ["Pastabos", "pastabos", 40]];
  function formosLapas(o) {
    var st = STULPELIAI.slice(), virs = [["Pirkimo vykdytojas", o.org || ""], ["Padalinys", o.padalinys || ""], ["Plano metai", o.metai]];
    if (!o.padalinys) st.splice(8, 0, ["Padalinys", "padalinys", 24]);
    if (o.pavyzdys) { st.push(["Demonstracinis", "demo", 14]); virs.push([o.pavyzdys]); }
    virs.push([]);
    return { st: st, antraste: virs.length + 1, aoa: virs.concat([st.map(function (x) { return x[0]; })], o.irasai.map(function (p) {
      return st.map(function (x) { return x[1] === "demo" ? "Taip" : x[1] === "verte" ? (p.verte > 0 ? p.verte : p.verteTekstas || "") : x[1] === "trukme" ? p.trukme || p.trukmeTekstas || "" : p[x[1]] == null ? "" : p[x[1]]; });
    })) };
  }
  function paaiskinimai(o) {
    return [["Kaip užpildyti poreikių formą"], [], ["Kiekvienam pirkimui - viena eilutė lape „Poreikiai“. Stulpelių pavadinimų ir viršutinių eilučių nekeiskite."],
      ["Nr.", "Jei pirkimas jau plane - numerio nekeiskite: pagal jį atpažįstamas tas pats pirkimas. Naujam pirkimui palikite tuščią."],
      ["Pirkimo objektas", "Ką reikia nupirkti, trumpai ir aiškiai. Eilutė be pirkimo objekto neįkeliama."],
      ["Rūšis", "Prekės, Paslaugos arba Darbai."],
      ["Vertė be PVM", "Visa numatoma suma eurais be PVM: visam sutarties laikotarpiui, su pratęsimais ir pasirinkimais."],
      ["BVPŽ", "Jei žinote. Kodą gali parinkti ir pirkimų specialistas."],
      ["Ketvirtis", "Kada pradėti pirkimą, pvz., „" + o.metai + " m. II ketv.“."],
      ["Reikalinga iki", "Data, iki kurios reikia rezultato, pvz., " + o.metai + "-09-01."],
      ["Trukmė (mėn.)", "Sutarties trukmė mėnesiais, su pratęsimais."],
      ["Iniciatorius", "Kas atsakys į klausimus apie poreikį."], [],
      ["Išvalytas langelis plano reikšmės neištrina. Jei pirkimo nebereikia, parašykite tai stulpelyje „Pastabos“."]];
  }
  /* Išskleidžiami sąrašai ir paryškinta antraštė: nemokama SheetJS jų nerašo, todėl įterpiami į failo XML. Nepavykus - failas be jų. */
  function papildykXml(lapas, stiliai, o) {
    var st = o.st, A = function (k) { return String.fromCharCode(65 + st.map(function (x) { return x[1]; }).indexOf(k)); }, nuo = o.antraste + 1, iki = nuo + Math.max(300, o.kiek + 100);
    var q = function (k) { return A(k) + nuo + ":" + A(k) + iki; };
    var sar = function (k, a, privaloma) { return '<dataValidation type="list" allowBlank="1" showErrorMessage="1"' + (privaloma ? "" : ' errorStyle="warning"') + ' errorTitle="Patikrinkite" error="Pasirinkite iš sąrašo." sqref="' + q(k) + '"><formula1>"' + a.join(",") + '"</formula1></dataValidation>'; };
    var dv = '<dataValidations count="2">' + sar("rusis", ["Prekės", "Paslaugos", "Darbai"], true) + sar("ketvirtis", ["I", "II", "III", "IV"].map(function (x) { return o.metai + " m. " + x + " ketv."; })) + "</dataValidations>";
    var vieta = lapas.search(/<(hyperlinks|printOptions|pageMargins|pageSetup|headerFooter|ignoredErrors|drawing|legacyDrawing|tableParts)\b|<\/worksheet>/);
    if (vieta < 0) return null;
    lapas = lapas.slice(0, vieta) + dv + lapas.slice(vieta);
    var f = /<fonts count="(\d+)"[^>]*>([\s\S]*?)<\/fonts>/.exec(stiliai), x = /<cellXfs count="(\d+)"[^>]*>([\s\S]*?)<\/cellXfs>/.exec(stiliai);
    if (f && x) {
      stiliai = stiliai.replace(f[0], function () { return '<fonts count="' + (+f[1] + 1) + '">' + f[2] + '<font><b/><sz val="12"/><name val="Calibri"/><family val="2"/></font></fonts>'; })
        .replace(x[0], function () { return '<cellXfs count="' + (+x[1] + 1) + '">' + x[2] + '<xf numFmtId="0" fontId="' + f[1] + '" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>'; });
      lapas = lapas.replace(new RegExp('<row r="' + o.antraste + '"[\\s\\S]*?</row>'), function (r) { return r.replace(/<c r="([A-Z]+\d+)"(?: s="\d+")?/g, '<c r="$1" s="' + x[1] + '"'); });
    }
    return { lapas: lapas, stiliai: stiliai };
  }
  async function kurkForma(o) {
    global.GP_BIBLIOTEKOS.reikia("XLSX", "SheetJS (Excel)");
    var X = global.XLSX, L = formosLapas(o), wb = X.utils.book_new(), ws = X.utils.aoa_to_sheet(L.aoa), pa = X.utils.aoa_to_sheet(paaiskinimai(o));
    ws["!cols"] = L.st.map(function (x) { return { wch: x[2] }; }); pa["!cols"] = [{ wch: 20 }, { wch: 100 }];
    X.utils.book_append_sheet(wb, ws, "Poreikiai"); X.utils.book_append_sheet(wb, pa, "Paaiškinimai");
    var buf = X.write(wb, { type: "array", bookType: "xlsx" });
    try {
      if (await M.jszip()) {
        var z = await global.JSZip.loadAsync(buf), l = "xl/worksheets/sheet1.xml", s = "xl/styles.xml";
        var r = papildykXml(await z.file(l).async("string"), await z.file(s).async("string"), { st: L.st, antraste: L.antraste, metai: o.metai, kiek: o.irasai.length });
        if (r) { z.file(l, r.lapas); z.file(s, r.stiliai); buf = await z.generateAsync({ type: "arraybuffer", compression: "DEFLATE" }); }
      }
    } catch (e) { console.warn("Poreikių forma be išskleidžiamų sąrašų:", e); }
    return buf;
  }
  function suKetvirciu(p) { return global.GP_PLANO_LAIKAS.formai(p, M.parseData); }
  /* Padalinys nenurodytas - į formą patenka visi pirkimai: tai pasakoma, kad ne savo pirkimai nebūtų išsiųsti netyčia */
  function kiekFormoje(o) { return pirk(o.irasai.length) + " iš plano" + (o.visi ? " - visi" + (o.org ? " šios organizacijos" : "") + " pirkimai, nes padalinys nenurodytas. Jei formą siunčiate vienam padaliniui, įrašykite jo pavadinimą" : ""); }
  function formosDuomenys() {
    var org = $("derOrg") ? $("derOrg").value : "", pad = $("derPad").value.trim(), metai = parseInt($("derMetai").value, 10);
    var irasai = !$("derEsami").checked ? [] : M.procs().filter(function (p) { return (!org || p.imone === org) && (!pad || norm(p.padalinys) === norm(pad)); });
    irasai = irasai.map(suKetvirciu);
    return { org: org ? M.orgPilnas(org) : "", padalinys: pad, visi: !pad && irasai.length > 0, metai: metai >= 2000 && metai <= 2100 ? metai : M.metai(), irasai: irasai, pavyzdys: M.pavyzdys() ? M.zyma() : "" };
  }
  function forma() {
    var o = formosDuomenys();
    return global.GP_BUSENA.vykdyk("#derFormaBusena", { tipas: "eiga", tekstas: "Kuriamas failas...", klaidosPriesdelis: "Failo sukurti nepavyko", kartoti: forma,
      sekme: function (v) { return "Failas parengtas: " + v + (o.irasai.length ? ". Jame - " + kiekFormoje(o) + "." : $("derEsami").checked ? ". Šio padalinio pirkimų plane nėra, todėl forma tuščia." : "."); },
      veiksmas: async function () {
        var buf = await kurkForma(o);
        return atsisiusk(buf, global.GP_EKSPORTAS.failoVardas({ dokumentas: "Poreikiai", pavadinimas: [o.padalinys || o.org, o.metai, o.pavyzdys ? "pavyzdys" : ""].filter(Boolean).join(" "), pletinys: "xlsx" }));
      } });
  }
  /* ==================== Forma naršyklėje (nuoroda padaliniui) ==================== */
  function U() { return global.GP_POREIKIU_NUORODA; }
  function nuoroda() { var o = formosDuomenys(); return rodykNuoroda("derNuoroda", Object.assign(o, { iki: $("derIki").value, pastas: $("derPastas").value })); }
  /* Grąžinti tikslinti pirkimai - padaliniui, su pastaba (derPastaba įrašoma formosObj) */
  function nuorodaGrazintiems(el) {
    var g = NUO && NUO.grazinti && NUO.grazinti[+el.dataset.i]; if (!g) return;
    return rodykNuoroda("derDerNuoroda", { org: g.irasai[0].imone ? M.orgPilnas(g.irasai[0].imone) : "", padalinys: g.pav, metai: M.metai(), irasai: g.irasai.map(suKetvirciu), pavyzdys: M.pavyzdys() ? M.zyma() : "", iki: $("derIki").value, pastas: $("derPastas").value });
  }
  async function rodykNuoroda(vieta, o) {
    var N = U(), e = M.esc, senas = $("derNuorodaRez"); if (senas) senas.remove();
    if (yra(o.pastas) && !N.pastas(o.pastas)) { pranesk(vieta, "klaida", "Patikrinkite savo el. pašto adresą."); if (vieta === "derNuoroda") $("derPastas").focus(); return; }
    if (o.irasai.length > N.RIBA) return pranesk(vieta, "klaida", "Pirkimų per daug (" + o.irasai.length + "). Vienoje formoje telpa iki " + N.RIBA + " - pasirinkite padalinį arba naudokite „Excel“ formą.");
    var obj = N.formosObj(Object.assign({ id: N.naujasId() }, o));
    if (JSON.stringify(obj).length > global.GP_NUORODOS_KODAS.JSON_MAX) return pranesk(vieta, "klaida", "Duomenų per daug vienai formai. Pasirinkite padalinį arba naudokite „Excel“ formą.");
    var n = await N.nuoroda(N.FORMA, "f", obj), telpa = N.telpa(n), kas = o.metai + " m. pirkimų poreikiai" + (o.padalinys ? " - " + o.padalinys : ""), gr = o.irasai.filter(function (p) { return p.derinimas === "grazintas"; }).length;
    var l = { tema: kas, tekstas: "Sveiki,\n\n" + (gr && gr === o.irasai.length ? "prašau patikslinti pirkimų poreikius " + o.metai + " m. planui" : "prašau peržiūrėti ir papildyti pirkimų poreikius " + o.metai + " m. planui") + (o.iki ? " iki " + o.iki : "") + ".\n\n"
      + (telpa ? "Forma atsiveria naršyklėje:\n" + n : "Formos failas pridėtas prie laiško. Atverkite puslapį ir pasirinkite tą failą:\n" + N.adresas(N.FORMA)) + "\n\nUžpildę paspauskite „Parengti atsakymą“ ir atsiųskite man parengtą laišką.\n" };
    var mt = N.mailto("", l);
    NUO = Object.assign(NUO || {}, { nuoroda: n, laiskas: l, obj: obj, vardas: global.GP_EKSPORTAS.failoVardas({ dokumentas: "Poreikiu_forma", pavadinimas: [o.padalinys || o.org, o.metai, o.pavyzdys ? "pavyzdys" : ""].filter(Boolean).join(" "), pletinys: "json" }) });
    $(vieta).innerHTML = '<div class="der-pran ' + (o.visi ? "demesio" : "gerai") + '" id="derNuorodaRez"><p id="derNuorodaH" tabindex="-1"><strong>Forma parengta' + (o.padalinys ? ": " + e(o.padalinys) : "") + "</strong>. " + (o.irasai.length ? "Joje - " + e(kiekFormoje(o)) + (gr ? (o.visi ? ". G" : ", iš jų g") + "rąžinta tikslinti: " + gr : "") + "." : $("derEsami").checked ? "Šio padalinio pirkimų plane nėra, todėl forma tuščia." : "Forma tuščia.") + "</p>"
      + "<p>" + (telpa ? "Išsiųskite nuorodą padaliniui." + (mt.visas ? "" : " Laiško tekstą nukopijuokite ir įklijuokite į atvertą laišką.") : "Pirkimų daug, todėl nuoroda laiške netilptų. Atsisiųskite formos failą ir pridėkite jį prie laiško.") + "</p>"
      + '<div class="gpt-veiksmai">' + (telpa ? "" : '<button type="button" class="btn" data-veiksmas="derFormosFailas">Atsisiųsti formos failą</button>') + '<a class="btn' + (telpa ? "" : " secondary") + '" href="' + e(mt.href) + '">Atverti laišką</a><button type="button" class="btn secondary" data-veiksmas="derKopLaiska">Kopijuoti laiško tekstą</button>'
      + (telpa ? '<button type="button" class="btn secondary" data-veiksmas="derKopNuoroda">Kopijuoti tik nuorodą</button>' : "") + '<a class="btn ghost" target="_blank" rel="noopener" href="' + e(n) + '">Peržiūrėti formą</a></div>'
      + '<p class="muted">' + (telpa ? "Pirkimų duomenys yra pačioje nuorodoje: kas ją gauna, tas juos mato." : "Pirkimų duomenys yra faile.") + " G-Procure serveriui jie nesiunčiami.</p></div>";
    $("derNuorodaH").focus();
  }
  function kopijuok(t, s) { return global.GP_KOPIJA.kopijuok(t, { sekme: s }); }

  /* Atsakymai: nuoroda ar visas laiškas (galima keli iš karto) -> tas pats palyginimas kaip failų */
  function isAtsakymo(x, vardas) {
    var a = x.klaida ? x : U().atsakymoForma(x.obj), f = { vardas: vardas || "Atsakymas", irasai: [], eil: [], nera: [], sutampa: 0, pastabos: [] };
    if (a.klaida) { f.klaida = a.klaida + "."; return f; }
    f.vardas = [a.padalinys || a.org || "Atsakymas", a.laikas].filter(Boolean).join(", ");
    if (a.pavyzdys) { f.klaida = "tai mokomojo pavyzdžio atsakymas."; return f; }
    f.ats = a; f.irasai = a.nauji.map(function (l) { return M.naujas(Object.assign({}, l, { imone: a.org }, a.padalinys ? { padalinys: a.padalinys } : {})); });
    if (a.uzpilde) f.pastabos.push("Užpildė: " + a.uzpilde);
    if (a.komentaras) f.pastabos.push("Žinutė: " + a.komentaras.replace(/\.+$/, ""));
    if (a.metai !== M.metai()) f.pastabos.push("Forma pildyta " + a.metai + " m. planui, o šis planas - " + M.metai() + " m.");
    if (!f.irasai.length && !a.pakeisti.length && !a.nebereikia.length) f.pastabos.push("Padalinys pakeitimų nenurodė");
    return f;
  }
  function naujausiPirmi(F) { return F.sort(function (a, b) { return a.ats && b.ats ? (a.ats.laikas < b.ats.laikas ? 1 : a.ats.laikas > b.ats.laikas ? -1 : 0) : 0; }); }
  async function gauti(tekstas) {
    if (M.pavyzdys()) { global.GP_PAVYZDYS.pranesk(); return; }
    var R = await U().isskaityk(tekstas); await M.zodynas();
    if (!R.length) { SUR = null; pranesk("derSurRez", "klaida", "Atsakymo nuorodos nerasta. Įklijuokite visą nuorodą arba visą gautą laišką."); return; }
    SUR = surink(naujausiPirmi(R.map(function (x) { return isAtsakymo(x); }))); if ($("derTekstas")) $("derTekstas").value = ""; pieskSurinkima(); $("derSurAntr").focus();
  }
  /* Atsakymo nuoroda atveria planą: duomenys iš adreso pašalinami, kad perkrovus ar pasidalijus adresu neliktų */
  function isAdreso() {
    if (!/^#a=/.test(global.location.hash)) return;
    var t = global.location.href; global.history.replaceState(null, "", global.location.pathname + global.location.search);
    M.eik(); return gauti(t);
  }

  function atsisiusk(buf, vardas, tipas) {
    var a = document.createElement("a"), u = URL.createObjectURL(new Blob([buf], { type: tipas || "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    a.href = u; a.download = vardas; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
    return vardas;
  }

  /* ==================== Rodymas ==================== */
  function rodoma(k, v) { return !yra(v) || (k === "verte" && !(v > 0)) ? "nenurodyta" : k === "verte" ? M.eur(v) : k === "imone" ? M.orgPav(v) : M.data(k, v); }
  function pakeitimai(a, b, laukai) {
    return laukai.map(function (k) { return M.esc(M.laukoPav(k)) + ": " + M.esc(rodoma(k, a[k])) + " → <strong>" + M.esc(rodoma(k, b[k])) + "</strong>"; }).join("<br>");
  }
  function pavad(p) { return (p.nr ? p.nr + " " : "") + (p.objektas || "be pavadinimo"); }
  function pranesk(id, lygis, t) { $(id).innerHTML = '<p class="der-pran ' + lygis + '">' + t + "</p>"; }
  function zyma(b) { return '<span class="badge ' + ZENKLAS[b] + '">' + BUSENOS[b] + "</span>"; }
  function apimtyje(p) { var a = M.apimtis(); return a === "ALL" || p.imone === a; }

  async function failai(sar) {
    var fs = Array.prototype.slice.call(sar || []); if (!fs.length) return;
    if (M.pavyzdys()) { global.GP_PAVYZDYS.pranesk(); return; }
    $("derSurRez").innerHTML = '<p class="muted">Skaitoma: ' + kiek(fs.length, "failas", "failai", "failų") + "...</p>";
    var F = [];
    await M.zodynas();
    for (var i = 0; i < fs.length; i++) {
      var f = { vardas: fs[i].name, irasai: [], eil: [], nera: [], sutampa: 0, pastabos: [] };
      if (/\.(json|txt)$/i.test(fs[i].name)) {
        var A = fs[i].size > 1e6 ? [{ klaida: "failas per didelis" }] : await U().isskaityk(await fs[i].text());
        (A.length ? A : [{ klaida: "atsakymo duomenų nerasta" }]).forEach(function (x) { F.push(isAtsakymo(x, fs[i].name)); }); continue;
      }
      F.push(f);
      try {
        var R = M.skaityk(await fs[i].arrayBuffer(), fs[i]), ne = M.nesusieti(R);
        var demo = R.irasai.filter(function (r) { return r.demo; }).length;
        f.irasai = R.irasai.filter(function (r) { return !r.demo; });
        if (demo) f.pastabos.push("Mokomojo pavyzdžio eilučių (neįkeliamos): " + demo);
        if (ne === null) f.klaida = "nerastas pirkimo objekto stulpelis. Naudokite atsisiųstą formą arba įkelkite failą per „Importuoti planą“ - ten stulpelius galima susieti ranka.";
        else if (!f.irasai.length) f.klaida = demo ? "faile - tik mokomojo pavyzdžio įrašai." : "užpildytų eilučių nerasta.";
        else if (ne.length) f.pastabos.push("Neatpažinti stulpeliai, jų duomenys neįkeliami: " + ne.join(", ") + ". Susieti galima per „Importuoti planą“");
        if (R.praleista.length) f.pastabos.push("Praleistos eilutės: " + R.praleista.slice(0, 5).join("; ") + (R.praleista.length > 5 ? " ir dar " + (R.praleista.length - 5) : ""));
      } catch (e) { f.klaida = (e && e.message) || "failo perskaityti nepavyko"; }
    }
    SUR = surink(naujausiPirmi(F)); pieskSurinkima();
    var a = $("derSurAntr"); if (a) a.focus();
  }
  function pazymetos() { return SUR ? [].concat.apply([], SUR.map(function (f) { return f.eil.filter(function (e) { return e.paz; }); })) : []; }
  function pieskSurinkima() {
    var host = $("derSurRez"), e = M.esc; if (!SUR) { host.innerHTML = ""; return; }
    var viso = SUR.reduce(function (s, f) { return s + f.eil.length; }, 0);
    host.innerHTML = '<h4 id="derSurAntr" tabindex="-1">Surinkta: ' + kiek(SUR.length, "forma", "formos", "formų") + ", " + kiek(viso, "pakeitimas", "pakeitimai", "pakeitimų") + "</h4>"
      + SUR.map(function (f, i) {
        return '<section class="der-failas"><h5>' + e(f.vardas) + "</h5>" + (f.klaida ? '<p class="der-pran klaida">Neįkelta: ' + e(f.klaida) + "</p>" : "")
          + (f.eil.length ? '<ul class="der-sar">' + f.eil.map(function (x, j) {
            var r = x.r, neb = x.tipas === "nebereikia", id = "derE" + i + "-" + j;
            return '<li><input type="checkbox" id="' + id + '" data-f="' + i + '" data-e="' + j + '" data-veiksmas-change="derEilute"' + (x.paz ? " checked" : "") + '><label for="' + id + '"><strong>' + e(pavad(Object.assign({}, x.buvo, r))) + '</strong> <span class="badge ' + (x.tipas === "nauja" ? "green" : neb ? "gray" : "blue") + '">' + (x.tipas === "nauja" ? "Nauja" : neb ? "Nebereikia" : "Keičiasi") + '</span><span class="der-meta">'
              + (x.tipas === "nauja" ? e([rodoma("verte", r.verte) === "nenurodyta" ? "vertė nenurodyta" + (r.verteTekstas ? " („" + r.verteTekstas + "“)" : "") : M.eur(r.verte), r.rusis, r.bvpz ? "BVPŽ " + r.bvpz : "", r.padalinys, r.pastabos].filter(Boolean).join(" · ")) : neb ? "Pažymėjus pirkimas bus pašalintas iš plano." : pakeitimai(x.buvo, r, x.laukai)) + "</span>"
              + (x.kartojasi.length ? '<span class="der-isp">' + (x.grupe ? "Tas pats pirkimas yra ir " : "Taip pat pavadintas pirkimas yra ir ") + e(x.kartojasi.join(", ") === f.vardas ? f.ats ? "kitoje šio atsakymo eilutėje" : "kitoje šio failo eilutėje" : "formoje „" + x.kartojasi.join("“, „") + "“") + (x.grupe ? " - pažymėti galima tik vieną." : ".") + "</span>" : "") + "</label></li>";
          }).join("") + "</ul>" : f.klaida ? "" : '<p class="muted">Naujų ar pakeistų eilučių nėra.</p>')
          + (f.sutampa ? '<p class="muted">Sutampa su planu: ' + f.sutampa + "</p>" : "")
          + (f.nera.length ? "<details><summary>Šio padalinio pirkimai, kurių formoje nėra: " + f.nera.length + '</summary><p class="muted">Lieka plane. Jei jų nebereikia, pašalinkite pirkimų sąraše.</p><ul>' + f.nera.map(function (p) { return "<li>" + e(pavad(p)) + "</li>"; }).join("") + "</ul></details>" : "")
          + f.pastabos.map(function (t) { return '<p class="muted">' + e(t) + ".</p>"; }).join("") + "</section>";
      }).join("")
      + (viso ? '<p id="derPoveikis" role="status"></p>' : "") + '<div class="gpt-veiksmai">' + (viso ? '<button type="button" class="btn" id="derItraukti" data-veiksmas="derItraukti"></button>' : "") + '<button type="button" class="btn ghost" data-veiksmas="derAtsaukti">' + (viso ? "Atšaukti" : "Uždaryti") + "</button></div>";
    if (viso) poveikis();
  }
  function poveikis() {
    var P = pazymetos(), po = klonas(M.procs()); taikyk(po, P);
    var a = M.klaidos(M.procs()), b = M.klaidos(po);
    $("derPoveikis").textContent = !P.length ? "Nepažymėta nė viena eilutė." : "Plano vertė: " + M.eur(suma(M.procs())) + " → " + M.eur(suma(po)) + ". To paties tipo pirkimų grupių su klaidomis: " + (a === b ? a + ", nesikeičia." : a + " → " + b + ".");
    $("derItraukti").textContent = "Įtraukti pažymėtas į planą (" + P.length + ")"; $("derItraukti").disabled = !P.length;
  }
  function eilute(el) {
    var x = SUR[+el.dataset.f].eil[+el.dataset.e]; x.paz = el.checked;
    if (x.paz && x.grupe) SUR.forEach(function (f, i) { f.eil.forEach(function (y, j) { if (y !== x && y.grupe === x.grupe && y.paz) { y.paz = false; $("derE" + i + "-" + j).checked = false; } }); });
    poveikis();
  }
  function itraukti() {
    var P = pazymetos(); if (!P.length) return;
    var v = M.procs().length ? issaugok("Prieš įtraukiant poreikius", true) : null, n = taikyk(M.procs(), P);
    SUR = null; var ok = M.save(); M.perpiesk();
    pranesk("derSurRez", ok ? "gerai" : "klaida", (ok ? "Įtraukta naujų: " : "Įtraukta, bet naršyklėje neišsaugota (žr. pranešimą viršuje). Naujų: ") + n.nauji + ", atnaujinta: " + n.atnaujinta + (n.nauji + n.atnaujinta ? ". Jų būsena - „Derinama“." : ".") + (n.pasalinta ? " Pašalinta iš plano: " + n.pasalinta + "." : "")
      + (!v ? "" : v.ok ? " Ankstesnis planas išsaugotas tarp versijų - jį galima grąžinti." : " Ankstesnio plano versijos išsaugoti nepavyko: " + M.esc(v.tekstas)));
    fokusas("derSurRez");
  }
  function fokusas(id) { var h = $(id); h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }

  function rodomi() {
    return M.procs().filter(function (p) { return apimtyje(p) && (!FILTRAS.padalinys || norm(p.padalinys) === (FILTRAS.padalinys === "-" ? "" : FILTRAS.padalinys)) && (FILTRAS.busena === "visi" || busena(p) === FILTRAS.busena); });
  }
  function pieskDerinima() {
    var e = M.esc, visi = M.procs().filter(apimtyje), pad = {}, sk = { visi: 0 };
    visi.forEach(function (p) { var k = norm(p.padalinys) || "-"; pad[k] = pad[k] || { pav: yra(p.padalinys) ? String(p.padalinys).trim() : "Padalinys nenurodytas", n: 0, s: 0 }; pad[k].n++; if (busena(p) === "suderintas") pad[k].s++; });
    if (FILTRAS.padalinys && !pad[FILTRAS.padalinys]) FILTRAS.padalinys = "";
    visi.forEach(function (p) { if (FILTRAS.padalinys && (norm(p.padalinys) || "-") !== FILTRAS.padalinys) return; sk.visi++; var b = busena(p); sk[b] = (sk[b] || 0) + 1; });
    if (FILTRAS.busena !== "visi" && !sk[FILTRAS.busena]) FILTRAS.busena = "visi";
    var host = $("derSarasas");
    if (!visi.length) { host.innerHTML = '<p class="muted">Plane pirkimų nėra. Surinkite poreikius arba įkelkite planą.</p>'; return; }
    var R = rodomi(), rod = VISI ? R : R.slice(0, RODOMA), L = M.lygiai();
    host.innerHTML = '<p class="der-eiga">Suderinta <strong>' + (sk.suderintas || 0) + " iš " + sk.visi + '</strong></p><div class="juosta" aria-hidden="true"><i style="width:' + Math.round((sk.suderintas || 0) / sk.visi * 100) + '%"></i></div>'
      + '<div class="der-filtrai"><div><label for="derPadF">Padalinys</label><select id="derPadF" data-veiksmas-change="derPadalinys"><option value="">Visi padaliniai</option>'
      + Object.keys(pad).sort(function (a, b) { return a === "-" ? 1 : b === "-" ? -1 : a.localeCompare(b, "lt"); }).map(function (k) { return '<option value="' + e(k) + '"' + (k === FILTRAS.padalinys ? " selected" : "") + ">" + e(pad[k].pav) + " (suderinta " + pad[k].s + " iš " + pad[k].n + ")</option>"; }).join("") + "</select></div>"
      + '<div class="busenos-filtras" role="group" aria-label="Rodyti pagal derinimo būseną">' + ["visi"].concat(Object.keys(BUSENOS)).filter(function (k) { return k === "visi" || sk[k]; }).map(function (k) { return '<button type="button" data-busena="' + k + '" aria-pressed="' + (k === FILTRAS.busena) + '" data-veiksmas="derBusena">' + (k === "visi" ? "Visi" : BUSENOS[k]) + " <b>" + sk[k] + "</b></button>"; }).join("") + "</div></div>"
      + '<label class="der-visi"><input type="checkbox" id="derVisi" data-veiksmas-change="derVisi"> Pažymėti visus rodomus (' + rod.length + ')</label>' + '<div class="der-veiksmas"><div><label for="derNauja">Pažymėtiems nustatyti būseną</label><select id="derNauja"><option value="">- pasirinkite -</option>' + ["derinamas", "suderintas", "grazintas", "nera"].map(function (k) { return '<option value="' + k + '">' + BUSENOS[k] + "</option>"; }).join("") + '</select></div><div><label for="derPastaba">Pastaba (neprivaloma)</label><input type="text" id="derPastaba" maxlength="300" autocomplete="off" placeholder="pvz., patikslinti kiekį"></div><button type="button" class="btn" id="derTaikyti" data-veiksmas="derTaikyti">Nustatyti</button></div>' + '<ul class="der-sar" id="derPirkimai">' + rod.map(function (p) {
        var b = busena(p), id = "derP-" + p.id;
        return '<li><input type="checkbox" name="derPirk" id="' + e(id) + '" value="' + e(p.id) + '" data-veiksmas-change="derPazymeta"><label for="' + e(id) + '"><strong>' + e(pavad(p)) + "</strong> " + zyma(b) + '<span class="der-meta">' + e([rodoma("verte", p.verte) === "nenurodyta" ? "vertė nenurodyta" : M.eur(p.verte), M.keliosOrg() ? M.orgPav(p.imone) : "", p.padalinys, p.derData ? "būsena nuo " + p.derData.replace(/-/g, "\u2011") : ""].filter(Boolean).join(" · ")) + "</span>"
          + (b === "pakeistas" ? '<span class="der-meta">' + pakeitimai(p.derParasas || {}, p, pokyciai(p)) + "</span>" : "") + (yra(p.derPastaba) ? '<span class="der-meta">Pastaba: ' + e(p.derPastaba) + "</span>" : "") + (L[p.id] === "klaida" ? '<span class="der-isp">Patikroje yra klaidų</span>' : "") + '</label><button type="button" class="btn ghost sm" data-veiksmas="atvertiSarase" data-id="' + e(p.id) + '" aria-label="' + e("Atverti sąraše - " + pavad(p)) + '">Atverti</button></li>';
      }).join("") + "</ul>" + (R.length > rod.length ? '<button type="button" class="btn ghost sm" data-veiksmas="derRodytiVisus">Rodyti visus (' + R.length + ")</button>" : "");
    pazymeta();
  }
  function pazymetiP() { return Array.prototype.filter.call(document.querySelectorAll("[name=derPirk]"), function (x) { return x.checked; }).map(function (x) { return x.value; }); }
  function pazymeta() { var n = pazymetiP().length, v = document.querySelectorAll("[name=derPirk]").length; $("derTaikyti").textContent = n ? "Nustatyti (" + n + ")" : "Nustatyti"; $("derVisi").checked = n > 0 && n === v; $("derVisi").indeterminate = n > 0 && n < v; }
  function taikytiBusena() {
    var ids = pazymetiP(), b = $("derNauja").value, t = $("derPastaba").value;
    if (!ids.length) return pranesk("derDerRez", "klaida", "Pažymėkite bent vieną pirkimą.");
    if (!b) return pranesk("derDerRez", "klaida", "Pasirinkite būseną.");
    var P = M.procs().filter(function (p) { return ids.indexOf(p.id) >= 0; }), L = M.lygiai(), kl = P.filter(function (p) { return L[p.id] === "klaida"; }).length;
    P.forEach(function (p) { nustatyk(p, b, t); });
    var ok = M.save(); M.perpiesk();
    pranesk("derDerRez", ok ? "gerai" : "klaida", (ok ? "" : "Naršyklėje neišsaugota (žr. pranešimą viršuje). ") + "Būsena „" + BUSENOS[b] + "“ nustatyta: " + pirk(P.length) + "." + (b === "suderintas" && kl ? " Iš jų su patikros klaidomis: " + kl + "." : ""));
    $("derDerNuoroda").innerHTML = "";
    if (b === "grazintas") {
      var G = {}; P.forEach(function (p) { var k = norm(p.padalinys) + "|" + (p.imone || ""); (G[k] = G[k] || { pav: yra(p.padalinys) ? String(p.padalinys).trim() : "", irasai: [] }).irasai.push(p); });
      NUO = { grazinti: Object.keys(G).map(function (k) { return G[k]; }) };
      $("derDerRez").insertAdjacentHTML("beforeend", '<div class="gpt-veiksmai">' + NUO.grazinti.map(function (g, i) { return '<button type="button" class="btn secondary" data-veiksmas="derNuorodaGr" data-i="' + i + '">Parengti nuorodą' + (g.pav ? ": " + M.esc(g.pav) : " padaliniui") + " (" + g.irasai.length + ")</button>"; }).join("") + "</div>");
    }
    fokusas("derDerRez");
  }

  function pieskVersijas() {
    var S = skaitykVersijas(), e = M.esc, host = $("derVersijos");
    if (S.klaida) { host.innerHTML = '<p class="der-pran klaida">' + e(S.klaida) + "</p>"; return; }
    if (!S.v.length) { host.innerHTML = '<p class="muted">Versijų dar nėra. Išsaugokite planą, pvz., prieš teikdami jį derinti - vėliau matysite, kas pasikeitė.</p>'; $("derPalyg").innerHTML = ""; PALYG = null; return; }
    var opt = function (x) { return '<option value="' + x.id + '">' + e(x.pav + " (" + x.data + ")") + "</option>"; }, a = $("derKas") && $("derKas").value, b = $("derSuKuo") && $("derSuKuo").value;
    host.innerHTML = '<ul class="der-sar der-vers">' + S.v.map(function (x) {
      return "<li><div><strong>" + e(x.pav) + '</strong><span class="der-meta">' + e(x.data + " · " + pirk(x.irasai.length) + " · " + M.eur(suma(x.irasai)) + (x.auto ? " · išsaugota automatiškai" : "")) + '</span></div><div class="gpt-veiksmai"><button type="button" class="btn secondary sm" data-veiksmas="derGrazinti" data-id="' + x.id + '" aria-label="' + e("Grąžinti versiją - " + x.pav) + '">Grąžinti</button><button type="button" class="btn ghost sm" data-veiksmas="derTrinti" data-id="' + x.id + '" aria-label="' + e("Ištrinti versiją - " + x.pav) + '">Ištrinti</button></div></li>';
    }).join("") + '</ul><div class="der-veiksmas"><div><label for="derKas">Ankstesnis planas</label><select id="derKas">' + S.v.map(opt).join("") + '</select></div><div><label for="derSuKuo">Palyginti su</label><select id="derSuKuo"><option value="">Dabartinis planas</option>' + S.v.map(opt).join("") + '</select></div><button type="button" class="btn secondary" data-veiksmas="derPalyginti">Palyginti</button></div>';
    [["derKas", a], ["derSuKuo", b]].forEach(function (x) { if (x[1] && S.v.some(function (v) { return v.id === x[1]; })) $(x[0]).value = x[1]; });
  }
  function versija(id) { return skaitykVersijas().v.filter(function (x) { return x.id === id; })[0]; }
  function palyginti() {
    var a = versija($("derKas").value), b = $("derSuKuo").value ? versija($("derSuKuo").value) : { pav: "Dabartinis planas", data: "", irasai: M.procs() }, e = M.esc, host = $("derPalyg");
    if (!a || !b) { pieskVersijas(); return; }
    if (a === b || a.id === b.id) { PALYG = null; pranesk("derPalyg", "klaida", "Pasirinkite dvi skirtingas versijas."); return; }
    var A = a.irasai.filter(apimtyje), B = b.irasai.filter(apimtyje), r = palygink(A, B), s0 = suma(A), s1 = suma(B);
    PALYG = { a: a, b: b, r: r };
    var dalis = function (pav, sar, f) { return sar.length ? "<h5>" + pav + " (" + sar.length + ')</h5><ul class="der-sar der-pal">' + sar.map(f).join("") + "</ul>" : ""; };
    var viena = function (p) { return "<li><strong>" + e(pavad(p)) + '</strong><span class="der-meta">' + e([rodoma("verte", p.verte) === "nenurodyta" ? "vertė nenurodyta" : M.eur(p.verte), p.padalinys].filter(Boolean).join(" · ")) + "</span></li>"; };
    host.innerHTML = '<h4 id="derPalygAntr" tabindex="-1">' + e(a.pav + " → " + b.pav) + "</h4>" + (M.apimtis() !== "ALL" ? '<p class="muted">Lyginami tik pasirinktos organizacijos pirkimai.</p>' : "")
      + "<p>Pirkimų: " + A.length + " → <strong>" + B.length + "</strong>. Vertė: " + e(M.eur(s0)) + " → <strong>" + e(M.eur(s1)) + "</strong>.</p>"
      + (r.nauji.length + r.pasalinti.length + r.pakeisti.length ? dalis("Pakeisti", r.pakeisti, function (x) { return "<li><strong>" + e(pavad(x.b)) + '</strong><span class="der-meta">' + pakeitimai(x.a, x.b, x.laukai) + "</span></li>"; }) + dalis("Nauji", r.nauji, viena) + dalis("Nebėra", r.pasalinti, viena)
        + '<div class="gpt-veiksmai"><button type="button" class="btn secondary" data-veiksmas="derPokyciaiExcel">Atsisiųsti pakeitimus (Excel)</button></div><div id="derPokBusena" hidden></div>' : '<p class="muted">Skirtumų nėra.</p>');
    $("derPalygAntr").focus();
  }
  function pokyciuEilutes(P) {
    var org = M.keliosOrg(), out = [["Pakeitimas", "Nr."].concat(org ? ["Organizacija"] : [], ["Pirkimo objektas", "Padalinys", "Laukas", "Buvo", "Yra"])];
    var eil = function (t, p, l, a, b) { out.push([t, p.nr || ""].concat(org ? [M.orgPav(p.imone)] : [], [p.objektas || "", p.padalinys || "", l, a, b])); };
    var v = function (k, x) { return k === "verte" && x > 0 ? x : rodoma(k, x); };
    P.r.pakeisti.forEach(function (x) { x.laukai.forEach(function (k) { eil("Pakeistas", x.b, M.laukoPav(k), v(k, x.a[k]), v(k, x.b[k])); }); });
    P.r.nauji.forEach(function (p) { eil("Naujas", p, "vertė", "", v("verte", p.verte)); });
    P.r.pasalinti.forEach(function (p) { eil("Nebėra", p, "vertė", v("verte", p.verte), ""); });
    return out;
  }
  function pokyciaiExcel() {
    if (!PALYG) return;
    return global.GP_BUSENA.vykdyk("#derPokBusena", { tipas: "eiga", tekstas: "Kuriamas failas...", klaidosPriesdelis: "Failo sukurti nepavyko", kartoti: pokyciaiExcel, sekme: function (v) { return "Failas parengtas: " + v; },
      veiksmas: function () {
        global.GP_BIBLIOTEKOS.reikia("XLSX", "SheetJS (Excel)");
        var X = global.XLSX, wb = X.utils.book_new(), virs = [["Plano pakeitimai", PALYG.a.pav + (PALYG.a.data ? " (" + PALYG.a.data + ")" : "") + " → " + PALYG.b.pav + (PALYG.b.data ? " (" + PALYG.b.data + ")" : "")]];
        if (M.pavyzdys()) virs.push([M.zyma()]);
        var ws = X.utils.aoa_to_sheet(virs.concat([[]], pokyciuEilutes(PALYG)));
        ws["!cols"] = [18, 14, 34, 34, 24, 22, 26, 26].map(function (w) { return { wch: w }; });
        X.utils.book_append_sheet(wb, ws, "Pakeitimai");
        return atsisiusk(X.write(wb, { type: "array", bookType: "xlsx" }), global.GP_EKSPORTAS.failoVardas({ dokumentas: "Plano-pakeitimai", pavadinimas: M.pavyzdys() ? "pavyzdys" : "", pletinys: "xlsx" }));
      } });
  }
  function versijaIssaugoti() {
    if (!M.procs().length) return pranesk("derVersRez", "klaida", "Plane pirkimų nėra - nėra ką išsaugoti.");
    var t = $("derVersPav").value.trim(), r = issaugok(t || "Planas " + M.siandien());
    if (r.ok) $("derVersPav").value = "";
    pieskVersijas(); pranesk("derVersRez", r.ok ? "gerai" : "klaida", r.ok ? (M.pavyzdys() ? "Versija laikoma tik iki pavyzdžio pabaigos." : "Versija išsaugota šioje naršyklėje.") : M.esc(r.tekstas)); fokusas("derVersRez");
  }
  function grazinti(id) {
    var v = versija(id); if (!v) return pieskVersijas();
    if (!global.confirm("Grąžinti versiją „" + v.pav + "“ (" + pirk(v.irasai.length) + ")? Dabartinis planas prieš tai bus išsaugotas tarp versijų.")) return;
    var r = M.procs().length ? issaugok("Prieš grąžinant versiją", true) : { ok: true };
    if (!r.ok) { pranesk("derVersRez", "klaida", "Versija negrąžinta, nes dabartinio plano išsaugoti nepavyko. " + M.esc(r.tekstas)); return fokusas("derVersRez"); }
    M.pakeisk(klonas(v.irasai)); SUR = null; pieskSurinkima(); PALYG = null; $("derPalyg").innerHTML = "";
    var ok = M.save(); M.perpiesk();
    pranesk("derVersRez", ok ? "gerai" : "klaida", ok ? "Grąžinta versija „" + M.esc(v.pav) + "“: " + pirk(M.procs().length) + "." : "Versija grąžinta, bet naršyklėje neišsaugota (žr. pranešimą viršuje)."); fokusas("derVersRez");
  }
  function trinti(id) {
    var S = skaitykVersijas(), v = S.v.filter(function (x) { return x.id === id; })[0]; if (!v || !global.confirm("Ištrinti versiją „" + v.pav + "“? Atkurti jos nebus galima.")) return;
    var r = rasykVersijas(S.v.filter(function (x) { return x.id !== id; }));
    PALYG = null; $("derPalyg").innerHTML = ""; pieskVersijas(); pranesk("derVersRez", r.ok ? "gerai" : "klaida", r.ok ? "Versija ištrinta." : M.esc(r.tekstas)); fokusas("derVersRez");
  }

  function karkasas() {
    if ($("derForma")) return;
    $("derTurinys").innerHTML = '<section class="card" id="derForma"><h3>1. Poreikių forma padaliniams</h3><p class="muted">Padalinys atveria nuorodą naršyklėje, pataiso ir papildo savo pirkimus ir atsiunčia jums atsakymą. Nuorodą išsiunčiate patys, pvz., el. paštu.</p>'
      + '<div class="der-laukai"><div id="derOrgV"><label for="derOrg">Organizacija</label><select id="derOrg"></select></div><div><label for="derPad">Padalinys</label><input type="text" id="derPad" list="derPadSar" autocomplete="off" placeholder="pvz., Ūkio skyrius"><datalist id="derPadSar"></datalist></div><div><label for="derMetai">Plano metai</label><input type="number" id="derMetai" min="2000" max="2100" step="1"></div><div><label for="derIki">Atsakyti iki (neprivaloma)</label><input type="date" id="derIki"></div><div><label for="derPastas">Jūsų el. paštas atsakymui (neprivaloma)</label><input type="email" id="derPastas" autocomplete="email" maxlength="160"></div></div>'
      + '<label class="der-visi"><input type="checkbox" id="derEsami" checked> Įrašyti padalinio pirkimus, kurie jau yra plane</label><div class="gpt-veiksmai"><button type="button" class="btn" data-veiksmas="derNuoroda">Parengti nuorodą</button><button type="button" class="btn secondary" data-veiksmas="derForma">Atsisiųsti „Excel“ formą</button></div><div id="derNuoroda" role="status"></div><div id="derFormaBusena" hidden></div></section>'
      + '<section class="card"><h3>2. Surinkti užpildytas formas</h3><p class="muted">Atverkite gautą atsakymo nuorodą arba įklijuokite ją čia. Pamatysite, kas nauja ir kas keičiasi, o į planą pateks tik pažymėtos eilutės.</p><label for="derTekstas">Atsakymo nuoroda arba visas laiškas (galima kelis)</label><textarea id="derTekstas" rows="2" spellcheck="false"></textarea><input type="file" id="derFailai" accept=".xlsx,.xls,.csv,.json,.txt" multiple hidden aria-label="Užpildytos poreikių formos" data-veiksmas-change="derFailai"><div class="gpt-veiksmai"><button type="button" class="btn" data-veiksmas="derPerziureti">Peržiūrėti atsakymą</button><button type="button" class="btn secondary" data-veiksmas="derPasirinkti">Pasirinkti failus</button></div><div id="derSurRez" role="status"></div></section>'
      + '<section class="card"><h3>3. Derinimas</h3><p class="muted">Būseną nustatote jūs. Jei suderintas pirkimas vėliau pakeičiamas, čia matysite, kas pasikeitė.</p><div id="derDerRez" role="status"></div><div id="derDerNuoroda"></div><div id="derSarasas"></div></section>'
      + '<section class="card"><h3>4. Plano versijos</h3><p class="muted">Išsaugotos plano kopijos šioje naršyklėje: galima palyginti dvi ir grąžinti ankstesnę.<span data-kelios> Versijoje - visų organizacijų pirkimai.</span></p><div class="der-veiksmas"><div><label for="derVersPav">Versijos pavadinimas</label><input type="text" id="derVersPav" maxlength="120" autocomplete="off" placeholder="pvz., Pateikta derinti"></div><button type="button" class="btn" data-veiksmas="derVersija">Išsaugoti versiją</button></div><div id="derVersRez" role="status"></div><div id="derVersijos"></div><div id="derPalyg"></div></section>';
  }
  function atnaujink() {
    if (!M || !$("derTurinys")) return;
    if (global.GP_ANKSCIAU) global.GP_ANKSCIAU.atnaujink();
    karkasas();
    var e = M.esc, im = M.imones(), s = $("derOrg"), v = s.value, a = M.apimtis(), pad = {};
    $("derOrgV").hidden = im.length < 2;
    s.innerHTML = (im.length === 1 ? "" : '<option value="">- nenurodyta -</option>') + im.map(function (o) { return '<option value="' + e(o.k) + '">' + e(o.pav) + "</option>"; }).join("");
    s.value = a !== "ALL" ? a : v; if (s.selectedIndex < 0) s.selectedIndex = 0;
    if (!$("derMetai").value) $("derMetai").value = M.metai();
    M.procs().filter(apimtyje).forEach(function (p) { if (yra(p.padalinys)) pad[norm(p.padalinys)] = String(p.padalinys).trim(); });
    $("derPadSar").innerHTML = Object.keys(pad).sort().map(function (k) { return '<option value="' + e(pad[k]) + '"></option>'; }).join("");
    Array.prototype.forEach.call($("derTurinys").querySelectorAll("[data-kelios]"), function (x) { x.hidden = !M.keliosOrg(); });
    pieskDerinima(); pieskVersijas();
  }
  /* Pavyzdžio pradžia ir pabaiga: pavyzdžio versijos laikomos tik atmintyje; ekrano likučiai nemaišomi su jūsų planu */
  function isvalyk() { if (global.GP_ANKSCIAU) global.GP_ANKSCIAU.isvalyk(); ATMINTIS = []; SUR = null; PALYG = null; NUO = null; VISI = false; FILTRAS = { busena: "visi", padalinys: "" }; if ($("derTurinys")) $("derTurinys").innerHTML = ""; }
  function pavyzdys(procs) {
    isvalyk();
    var buvo = klonas(procs).slice(0, -1); if (buvo[0]) buvo[0].verte = Math.round(buvo[0].verte * 0.8);
    ATMINTIS = [{ id: "v-pavyzdys", pav: "Pateikta derinti", data: M.siandien() + " 09:00", irasai: buvo }];
    procs.forEach(function (p, i) { if (i < 2) nustatyk(p, "suderintas"); else if (i === 2) nustatyk(p, "grazintas", "Patikslinti kiekį"); else if (i < 6) nustatyk(p, "derinamas"); });
    if (procs[1]) procs[1].derParasas.verte = Math.round(procs[1].verte * 0.9);
  }

  var VEIKSMAI = {
    derNuoroda: nuoroda, derNuorodaGr: nuorodaGrazintiems, derPerziureti: function () { return gauti($("derTekstas").value); },
    derFormosFailas: function () { atsisiusk(JSON.stringify(NUO.obj), NUO.vardas, "application/json"); }, derKopLaiska: function () { return kopijuok(NUO.laiskas.tekstas, "Laiško tekstas nukopijuotas"); }, derKopNuoroda: function () { return kopijuok(NUO.nuoroda, "Nuoroda nukopijuota"); },
    derForma: function () { forma(); }, derPasirinkti: function () { $("derFailai").click(); }, derFailai: function (el) { var f = Array.prototype.slice.call(el.files); el.value = ""; return failai(f); },
    derEilute: eilute, derItraukti: itraukti, derAtsaukti: function () { SUR = null; pieskSurinkima(); document.querySelector('[data-veiksmas="derPasirinkti"]').focus(); },
    derPadalinys: function (el) { FILTRAS.padalinys = el.value; VISI = false; pieskDerinima(); $("derPadF").focus(); },
    derBusena: function (el) { FILTRAS.busena = el.dataset.busena; VISI = false; pieskDerinima(); document.querySelector('#derSarasas [data-busena="' + FILTRAS.busena + '"]').focus(); },
    derVisi: function (el) { document.querySelectorAll("[name=derPirk]").forEach(function (x) { x.checked = el.checked; }); pazymeta(); }, derPazymeta: pazymeta,
    derRodytiVisus: function () { VISI = true; pieskDerinima(); $("derVisi").focus(); }, derTaikyti: taikytiBusena,
    derVersija: versijaIssaugoti, derGrazinti: function (el) { grazinti(el.dataset.id); }, derTrinti: function (el) { trinti(el.dataset.id); }, derPalyginti: palyginti, derPokyciaiExcel: pokyciaiExcel
  };
  function prijunk(a) { M = a; if (global.GP_ANKSCIAU) global.GP_ANKSCIAU.prijunk(a); global.GP_IVYKIAI.veiksmai(VEIKSMAI); global.addEventListener("hashchange", isAdreso); }

  global.GP_PLANO_DERINIMAS = { prijunk: prijunk, atnaujink: atnaujink, isvalyk: isvalyk, pavyzdys: pavyzdys, normalizuok: normalizuok, busena: busena, BUSENOS: BUSENOS, RAKTAS: RAKTAS,
    palygink: palygink, surink: surink, taikyk: taikyk, nustatyk: nustatyk, kurkForma: kurkForma, failai: failai, gauti: gauti, isAdreso: isAdreso, nuorodos: function () { return NUO; }, issaugok: issaugok, versijos: function () { return skaitykVersijas().v; }, pokyciuEilutes: function () { return PALYG ? pokyciuEilutes(PALYG) : null; } };
})(typeof window !== "undefined" ? window : this);
