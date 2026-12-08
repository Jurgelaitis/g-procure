/* ============================================================================
 * G-Procure  PP-plan/vertes-pagrindimas-ui.js - vertės pagrindimo lapo sąsaja (2026-12-08)
 * Skaičiavimas, tekstai ir Word - PP-plan/vertes-pagrindimas.js (GP_VERTES); čia tik forma: laukai -> lapas -> skaičiavimas -> rodymas.
 * Pastovūs laukai piešiami vieną kartą (įkeliant lapą), sąrašai (bazės, rodikliai, pasirinkimai) - pridedant ar šalinant, rezultatas - po
 * kiekvieno pakeitimo; rašomo lauko niekas neperpiešia, todėl žymeklis nedingsta. Lapas įrašomas į naršyklę po kiekvieno pakeitimo (po 300 ms).
 * Adresas #kortele=<id> - atverti kortelės lapą (nuoroda iš kortelių puslapio).
 * ========================================================================== */
;(function (global) {
  "use strict";
  var doc = global.document, V = global.GP_VERTES, K = global.GP_KORTELE, B = global.GP_BUSENA;
  if (!doc || !V) return;

  var L = null, ID = V.BE_KORTELES, KORTELES = [], LAPAI = {}, SAUG_KLAIDA = null, rasymas = null, valymas = 0;
  function $(id) { return doc.getElementById(id); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function saugykla() { return K && K.saugykla ? K.saugykla() : undefined; }
  function sk(v) { var M = global.GP_MONEY; return M ? M.parseSkaicius(v) : parseFloat(v); }
  function reiksme(v) { return v == null ? "" : typeof v === "number" ? String(v).replace(".", ",") : v; }
  function eurRodyk(n) { return V.eur(n); }
  function kortele(id) { for (var i = 0; i < KORTELES.length; i++) if (KORTELES[i].id === id) return KORTELES[i]; return null; }

  /* ---------------------------------------------------------------- įkėlimas */
  /* Kortelių sąrašas (įkeliant ir grįžus į skirtuką - kortelė galėjo būti sukurta ar pakeista kitame). -> false, jei neperskaitomas */
  function korteles() {
    var kr = K ? K.aktyvios({ saugykla: saugykla() }) : { busena: "neprieinama", korteles: [] };
    KORTELES = kr.korteles || [];
    var sel = $("vpKortele"), buvo = sel.value;
    while (sel.options.length > 1) sel.remove(1);
    KORTELES.forEach(function (k) {
      var o = doc.createElement("option");
      o.value = k.id; o.textContent = (k.numeris ? k.numeris + " - " : "") + (k.pavadinimas || "Be pavadinimo");
      sel.appendChild(o);
    });
    if (buvo) sel.value = kortele(buvo) || buvo === V.BE_KORTELES ? buvo : V.BE_KORTELES;
    if (kr.busena === "sugadinta" || kr.busena === "neprieinama") {
      B.rodyk($("vpKorteleInfo"), { tipas: "nezinoma", tekstas: global.GP_SAUGYKLA.pranesimas(kr.r, "Pirkimų kortelės") });
      return false;
    }
    return true;
  }
  function pradek() {
    korteles();
    var r = V.skaityk({ saugykla: saugykla() });
    LAPAI = r.lapai;
    if (r.busena === "sugadinta" || r.busena === "neprieinama") {
      SAUG_KLAIDA = r.r;
      B.rodyk($("vpSaugykla"), { tipas: "nezinoma", tekstas: global.GP_SAUGYKLA.pranesimas(r.r, "Vertės pagrindimo lapai") + " Pakeitimai nebus išsaugoti, kol įrašas neperskaitomas." });
    }
    var m = /^#kortele=(.+)$/.exec(global.location.hash || ""), id = "";
    if (m) { try { id = decodeURIComponent(m[1]); } catch (e) { id = ""; } }
    if (id && !kortele(id)) {
      B.rodyk($("vpKorteleInfo"), { tipas: "klaida", tekstas: "Nuorodoje nurodytos kortelės šioje naršyklėje nėra (gal ji archyvuota ar ištrinta) - pasirinkite kortelę sąraše." });
      id = "";
    }
    ikelk(id || V.BE_KORTELES);
  }

  function ikelk(id) {
    ID = id;
    $("vpKortele").value = id;
    var k = kortele(id);
    L = LAPAI[id] ? V.forma(LAPAI[id]) : V.tuscias({ kortele: k ? id : "", pirkimas: k ? V.isKorteles(k) : {} });
    if (k) {   // kortelės faktai pildo tik tuščius lapo laukus
      var P = V.isKorteles(k);
      Object.keys(P).forEach(function (f) { if ((L.pirkimas[f] == null || L.pirkimas[f] === "") && P[f] != null && P[f] !== "") L.pirkimas[f] = P[f]; });
    }
    pieskVisa();
  }

  function korteleInfo() {
    var k = kortele(ID), el = $("vpKorteleInfo");
    if (!k) { el.textContent = ID === V.BE_KORTELES ? "Be kortelės lapas saugomas šioje naršyklėje, bet vertės į kortelę įrašyti negalima." : ""; return; }
    var t = "Kortelėje dabar: " + (k.verte > 0 ? eurRodyk(k.verte) + " be PVM" : "vertė neįrašyta");
    if (k.verte > 0 && k.kilme && k.kilme.verte) t += " (" + K.kilmesTekstas(k.kilme.verte, "lt") + ")";
    el.textContent = t + ".";
  }

  /* ---------------------------------------------------------------- piešimas */
  function kelias(p) { var a = p.split("."); return { o: a.length > 1 ? L[a[0]] : L, f: a[a.length - 1] }; }
  function pieskVisa() {
    [].forEach.call(doc.querySelectorAll("[data-vp]"), function (el) {
      var k = kelias(el.getAttribute("data-vp")); el.value = reiksme(k.o[k.f]);
    });
    $("vpIndeksasTaikyti").checked = L.indeksas.budas === "taikyti";
    $("vpIndeksasNetaikyti").checked = L.indeksas.budas === "netaikyti";
    korteleInfo();
    pieskBazes(); pieskDedamasias(); pieskPasirinkimus(); pieskRezultata();
  }

  function laukas(id, et, html, platus, uzuomina) {
    return '<div class="vp-laukas' + (platus ? " vp-laukas--platus" : "") + '"><label for="' + id + '">' + esc(et) + "</label>" + html +
      (uzuomina ? '<span class="vp-uzuomina">' + esc(uzuomina) + "</span>" : "") + "</div>";
  }
  function ivestis(id, attr, v, pvz, mode) {
    return '<input id="' + id + '" type="' + (mode === "month" ? "month" : "text") + '"' + (mode === "sk" ? ' inputmode="decimal"' : "") + " " + attr +
      ' value="' + esc(reiksme(v)) + '" placeholder="' + esc(pvz || "") + '" autocomplete="off">';
  }

  function pieskBazes() {
    var h = "", daug = L.bazes.length > 1;
    L.bazes.forEach(function (b, i) {
      var T = V.TIPAI[b.tipas], p = "vpB-" + b.id + "-", a = 'data-vpb="' + b.id + '"', pagr = daug ? L.pagrindine === b.id : true;
      h += '<div class="vp-baze' + (pagr ? " vp-baze--pagr" : "") + '" id="vpB-' + esc(b.id) + '">';
      h += '<div class="vp-baze-galva"><h3>Bazė ' + (i + 1) + ". " + esc(T.pav) + "</h3>";
      if (daug) h += '<label class="vp-zyme"><input type="radio" name="vpPagr" value="' + esc(b.id) + '"' + (L.pagrindine === b.id ? " checked" : "") +
        ' aria-label="Bazė ' + (i + 1) + ' - pagrindinė" data-veiksmas-change="vpPagrindine"> Pagrindinė</label><label class="vp-zyme"><input type="checkbox" ' + a + ' data-f="itraukti"' + (b.itraukti ? " checked" : "") + "> Įtraukti į intervalą</label>";
      h += '<button type="button" class="btn btn--tekstas btn--mazas" data-veiksmas="vpSalintiBaze" data-baze="' + esc(b.id) + '" aria-label="Pašalinti bazę ' + (i + 1) + '">Pašalinti</button></div>';
      h += '<div class="vp-tinklas">';
      h += laukas(p + "saltinis", "Šaltinis", ivestis(p + "saltinis", a + ' data-f="saltinis"', b.saltinis, T.pvz), true);
      h += laukas(p + "menuo", "Kainų mėnuo", ivestis(p + "menuo", a + ' data-f="menuo"', b.menuo, "pvz., 2023-05", "month"), false,
        b.tipas === "pasiulymas" ? "Pasiūlymo pateikimo mėnuo." : b.tipas === "islaidos" ? "Laikotarpio vidurys ar paskutinių sąskaitų mėnuo." : "Kada nustatytos kainos.");
      if (!T.eilutes && !T.kainos) h += laukas(p + "suma", T.lubos ? "Laimėjusio pasiūlymo kaina, Eur" : "Suma, Eur", ivestis(p + "suma", a + ' data-f="suma"', b.suma, "pvz., 120 000", "sk"));
      if (T.laikotarpis) h += laukas(p + "laikotarpisMen", "Kokiam laikotarpiui, mėn.", ivestis(p + "laikotarpisMen", a + ' data-f="laikotarpisMen"', b.laikotarpisMen, "pvz., 24", "sk"), false,
        "Tuščias - suma apima visą naują sutartį su pratęsimais.");
      if (T.lubos) h += laukas(p + "lubos", "Ankstesnės sutarties vertė (lubos), Eur", ivestis(p + "lubos", a + ' data-f="lubos"', b.lubos, "pvz., 150 000", "sk"), false, "Nebūtina - tik rezervo sprendimui.");
      h += "</div>";
      if (T.eilutes) {
        h += '<div class="vp-remas" id="' + p + 'eilutes" tabindex="-1"><table class="vp-lent"><caption class="vp-uzuomina" style="text-align:left">Kiekiai ir įkainiai</caption><thead><tr><th scope="col">Pozicija</th><th scope="col">Kiekis</th><th scope="col">Įkainis, Eur</th><th scope="col">Įkainio šaltinis</th><th scope="col"><span class="vp-uzuomina">Veiksmas</span></th></tr></thead><tbody>';
        b.eilutes.forEach(function (e, j) {
          var ea = 'data-vpe="' + b.id + '" data-i="' + j + '"';
          h += "<tr><td>" + ivestis(p + "e" + j + "-pav", ea + ' data-f="pav" aria-label="Pozicija ' + (j + 1) + '"', e.pav, "pvz., gręžinio priežiūra") + "</td><td>" +
            ivestis(p + "e" + j + "-kiekis", ea + ' data-f="kiekis" aria-label="Kiekis ' + (j + 1) + '"', e.kiekis, "pvz., 12", "sk") + "</td><td>" +
            ivestis(p + "e" + j + "-ikainis", ea + ' data-f="ikainis" aria-label="Įkainis ' + (j + 1) + '"', e.ikainis, "pvz., 850", "sk") + "</td><td>" +
            ivestis(p + "e" + j + "-saltinis", ea + ' data-f="saltinis" aria-label="Įkainio šaltinis ' + (j + 1) + '"', e.saltinis, "pvz., sutartis Nr. 23-001") + "</td><td>" +
            '<button type="button" class="btn btn--tekstas btn--mazas" data-veiksmas="vpSalintiEilute" data-baze="' + esc(b.id) + '" data-i="' + j + '" aria-label="Pašalinti eilutę ' + (j + 1) + '">Pašalinti</button></td></tr>';
        });
        h += '</tbody></table></div><div class="vp-mygtukai"><button type="button" class="btn btn--mazas" data-veiksmas="vpPridetiEilute" data-baze="' + esc(b.id) + '">+ Eilutė</button></div>';
      }
      if (T.kainos) {
        h += '<div class="vp-remas" id="' + p + 'kainos" tabindex="-1"><table class="vp-lent" style="min-width:320px"><caption class="vp-uzuomina" style="text-align:left">Dalyvių preliminarios kainos (naudojama mediana)</caption><thead><tr><th scope="col">Dalyvis</th><th scope="col">Kaina, Eur</th><th scope="col"><span class="vp-uzuomina">Veiksmas</span></th></tr></thead><tbody>';
        b.kainos.forEach(function (e, j) {
          var ea = 'data-vpk="' + b.id + '" data-i="' + j + '"';
          h += "<tr><td>" + ivestis(p + "k" + j + "-dalyvis", ea + ' data-f="dalyvis" aria-label="Dalyvis ' + (j + 1) + '"', e.dalyvis, "pvz., Dalyvis A") + "</td><td>" +
            ivestis(p + "k" + j + "-kaina", ea + ' data-f="kaina" aria-label="Kaina ' + (j + 1) + '"', e.kaina, "pvz., 98 000", "sk") + "</td><td>" +
            '<button type="button" class="btn btn--tekstas btn--mazas" data-veiksmas="vpSalintiKaina" data-baze="' + esc(b.id) + '" data-i="' + j + '" aria-label="Pašalinti kainą ' + (j + 1) + '">Pašalinti</button></td></tr>';
        });
        h += '</tbody></table></div><div class="vp-mygtukai"><button type="button" class="btn btn--mazas" data-veiksmas="vpPridetiKaina" data-baze="' + esc(b.id) + '">+ Kaina</button></div>';
      }
      h += '<div class="vp-mygtukai"><label class="vp-zyme"><input type="checkbox" ' + a + ' data-f="suPvm"' + (b.suPvm ? " checked" : "") + "> " + (T.eilutes ? "Įkainiai su PVM" : T.kainos ? "Kainos su PVM" : "Suma su PVM") + "</label>" +
        '<label class="vp-zyme"><input type="checkbox" ' + a + ' data-f="apimtis"' + (b.apimtis ? " checked" : "") + "> Taikyti apimties pokytį</label></div>";
      h += '<p class="vp-baze-rez" id="' + p + 'rez"></p></div>';
    });
    if (!L.bazes.length) h = '<p class="vp-uzuomina">Bazių dar nėra - pasirinkite, nuo ko skaičiuosite.</p>';
    $("vpBaziuSarasas").innerHTML = h;
  }

  function pieskDedamasias() {
    var I = L.indeksas, h = "";
    $("vpIndeksasTaip").hidden = I.budas !== "taikyti";
    $("vpIndeksasNe").hidden = I.budas !== "netaikyti";
    if (I.siuloma && I.dedamosios.length) h += '<div class="vp-mygtukai" style="margin-top:12px"><span class="vp-siuloma">Siūloma pagal objekto rūšį (nepatvirtinta)</span>' +
      '<button type="button" class="btn btn--mazas" data-veiksmas="vpPatvirtintiRodikli">Patvirtinti rodiklį</button></div>';
    I.dedamosios.forEach(function (d, i) {
      var p = "vpD-" + d.id + "-", a = 'data-vpd="' + d.id + '"', r = d.rodiklis === "ranka";
      h += '<div class="vp-ded' + (r ? " vp-ded--ranka" : "") + '">';
      h += laukas(p + "rodiklis", "Rodiklis " + (i + 1), '<select id="' + p + 'rodiklis" ' + a + ' data-f="rodiklis">' + V.RODIKLIAI.concat(["ranka"]).map(function (x) {
        return '<option value="' + x + '"' + (x === d.rodiklis ? " selected" : "") + ">" + esc(V.rodiklioPav(x)) + "</option>";
      }).join("") + "</select>");
      h += laukas(p + "svoris", "Svoris, %", ivestis(p + "svoris", a + ' data-f="svoris"', d.svoris, "pvz., 100", "sk"));
      if (r) {
        h += laukas(p + "pokytis", "Pokytis, %", ivestis(p + "pokytis", a + ' data-f="pokytis"', d.pokytis, "pvz., 9,5", "sk"));
        h += laukas(p + "saltinis", "Šaltinis ir laikotarpis", ivestis(p + "saltinis", a + ' data-f="saltinis"', d.saltinis, "pvz., OSP darbo užmokestis 2023 K2 - 2026 K2"));
      }
      h += '<button type="button" class="btn btn--tekstas btn--mazas" data-veiksmas="vpSalintiDedamaja" data-ded="' + esc(d.id) + '" aria-label="Pašalinti rodiklį ' + (i + 1) + '">Pašalinti</button>';
      if (!r && d.klaida) h += '<p class="vp-ded-klaida">' + esc(d.klaida) + "</p>";
      else if (!r) h += '<p class="vp-ded-info">' + esc(dedInfo(d)) + "</p>";
      h += "</div>";
    });
    if (!I.dedamosios.length && I.budas === "taikyti") h += '<p class="vp-uzuomina" style="margin-top:12px">Rodiklių nėra - pridėkite bent vieną' + (L.pirkimas.objektas ? "" : " (nurodžius objekto rūšį, rodiklis pasiūlomas)") + ".</p>";
    if (I.budas === "taikyti" && /^paslaugos/.test(L.pirkimas.objektas)) h += '<p class="vp-uzuomina" style="margin-top:8px">Paslaugoms, kurių kainą daugiausia lemia darbas, vartotojų kainų indeksas gali neatspindėti darbo užmokesčio pokyčio - pridėkite rodiklį „Kitas rodiklis (įrašytas ranka)“ su darbo užmokesčio pokyčiu ir jo šaltiniu, o svorius paskirstykite.</p>';
    $("vpDedamosios").innerHTML = h;
  }
  function dedInfo(d) {
    if (!d.paskutinis) return "Reikšmės dar negautos.";
    var men = L.bazes.map(function (b) { return b.menuo; }).filter(function (m, i, a) { return m && a.indexOf(m) === i; }).sort();
    return men.map(function (m) { return m + ": " + (d.reiksmes[m] ? String(d.reiksmes[m]).replace(".", ",") : m >= d.paskutinis ? "naujesnis už paskutinį paskelbtą" : "reikšmės nėra - gaukite iš naujo"); })
      .concat([d.paskutinis + " (paskutinis paskelbtas): " + (d.reiksmes[d.paskutinis] ? String(d.reiksmes[d.paskutinis]).replace(".", ",") : "-")]).join("; ") +
      (d.gauta ? ". Gauta " + V.data(d.gauta) + "." : "");
  }

  function pieskPasirinkimus() {
    var h = "";
    L.pasirinkimai.forEach(function (x, i) {
      var p = "vpP-" + x.id + "-", a = 'data-vpp="' + x.id + '"';
      h += '<div class="vp-tinklas vp-tinklas--2" style="margin-top:8px;align-items:end">' +
        laukas(p + "apibudinimas", "Pasirinkimo galimybė " + (i + 1), ivestis(p + "apibudinimas", a + ' data-f="apibudinimas"', x.apibudinimas, "pvz., papildomi 2 gręžiniai antraisiais metais")) +
        '<div class="vp-laukas"><label for="' + p + 'suma">Suma be PVM, Eur</label><div style="display:flex;gap:8px;align-items:center">' +
        ivestis(p + "suma", a + ' data-f="suma"', x.suma, "pvz., 5 000", "sk") +
        '<button type="button" class="btn btn--tekstas btn--mazas" data-veiksmas="vpSalintiPasirinkima" data-pas="' + esc(x.id) + '" aria-label="Pašalinti pasirinkimo galimybę ' + (i + 1) + '">Pašalinti</button></div></div></div>';
    });
    $("vpPasirinkimai").innerHTML = h || '<p class="vp-uzuomina" style="margin-top:6px">Pasirinkimo galimybių nėra.</p>';
  }

  function pieskRezultata() {
    var s = V.skaiciuok(L), tr = V.trukumai(L, s), h = "";
    // bazių eilutės po kiekviena baze
    s.bazes.forEach(function (x) {
      var el = $("vpB-" + x.id + "-rez");
      if (!el) return;
      el.textContent = x.ok ? "Be PVM: " + eurRodyk(x.suma) + ". Perskaičiuota: " + eurRodyk(x.perskaiciuota) + " (" + V.bazesEiga(L, s, x).join("; ") + ")." : "Suma dar neįrašyta.";
    });
    var lb = s.bazes.filter(function (x) { return x.lubos; })[0];
    $("vpLubuInfo").textContent = lb ? "Bazė " + lb.nr + ": " + V.lubuTekstas(lb.lubos) + "." : "";
    if (tr.length) h += '<div class="vp-trukumai" role="status"><strong>Kad būtų galima patvirtinti vertę, trūksta:</strong><ul>' + tr.map(function (t) {
      return "<li>" + (t.laukas ? '<button type="button" class="btn btn--tekstas btn--mazas" style="padding:0;text-align:left" data-veiksmas="vpEik" data-laukas="' + esc(t.laukas) + '">' + esc(t.tekstas) + "</button>" : esc(t.tekstas)) + "</li>";
    }).join("") + "</ul></div>";
    var pagr = s.bazes.filter(function (x) { return x.id === s.pagrindine; })[0];
    h += '<div class="vp-rez-tinklas">' +
      langas(s.intervalas && s.intervalas.n > 1 ? "Perskaičiuotų bazių intervalas" : "Perskaičiuota bazė", s.intervalas ? (s.intervalas.n > 1 ? eurRodyk(s.intervalas.min) + " - " + eurRodyk(s.intervalas.max) : eurRodyk(s.intervalas.min)) : "-") +
      langas("Pagrindinė bazė (perskaičiuota)", s.taskas != null ? eurRodyk(s.taskas) + (pagr ? " (bazė " + pagr.nr + ")" : "") : "-") +
      langas("Rezervas", s.rezervas != null ? eurRodyk(s.rezervas) + " (" + String(s.rezervoProc).replace(".", ",") + " %)" : "-") +
      langas("Pasirinkimo galimybės", eurRodyk(s.pasirinkimai)) + "</div>";
    h += '<p class="vp-et" style="margin-top:8px">Apskaičiuota vertė be PVM' + (tr.length ? " (skaičiavimas nebaigtas)" : "") + '</p><p class="vp-rez-skaicius" id="vpApskaiciuota">' + (s.apskaiciuota ? eurRodyk(s.apskaiciuota) : "-") + "</p>";
    var rb = V.ribos(L, s), rt = V.ribuTekstai(L, rb);
    h += '<div class="vp-ribos' + (rb.arti && rb.arti.length || rb.lemia && rb.lemia.length ? " vp-ribos--demesio" : "") + '" id="vpRibos"><strong>Pirkimo rūšis pagal ' + (s.verte === L.galutine.verte && L.galutine.patvirtinta ? "patvirtintą" : "apskaičiuotą") + " vertę</strong>" +
      rt.map(function (t) { return "<p>" + esc(t) + "</p>"; }).join("") + "</div>";
    var kaip = s.bazes.map(function (x) { return "<li>Bazė " + x.nr + (x.id === s.pagrindine ? " (pagrindinė)" : "") + (x.itraukta ? "" : " (neįtraukta į intervalą)") + ": " +
      (x.ok ? eurRodyk(x.suma) + " be PVM; " + esc(V.bazesEiga(L, s, x).join("; ")) + " = " + eurRodyk(x.perskaiciuota) : "suma neįrašyta") + "</li>"; });
    if (s.taskas != null) {
      kaip.push("<li>Rezervas: " + eurRodyk(s.taskas) + " x " + String(s.rezervoProc).replace(".", ",") + " % = " + eurRodyk(s.rezervas) + (L.rezervas.priezastis ? " (" + esc(L.rezervas.priezastis) + ")" : "") + "</li>");
      kaip.push("<li>Pasirinkimo galimybės: " + (L.pasirinkimai.length ? L.pasirinkimai.map(function (p) { return esc(p.apibudinimas || "?") + " " + eurRodyk(p.suma); }).join("; ") : "nėra") + "</li>");
      kaip.push("<li>Apskaičiuota vertė: " + eurRodyk(s.taskas) + " + " + eurRodyk(s.rezervas) + " + " + eurRodyk(s.pasirinkimai) + " = " + eurRodyk(s.apskaiciuota) + "</li>");
    }
    h += '<details class="vp-kaip" id="vpKaip"><summary>Kaip skaičiuota</summary><ol>' + kaip.join("") + "</ol></details>";
    var buvoAtverta = $("vpKaip") && $("vpKaip").open;
    $("vpRezultatas").innerHTML = h;
    if (buvoAtverta) $("vpKaip").open = true;
    // 6 skyrius
    var G = L.galutine, gal = G.verte > 0;
    $("vpNaudotiApsk").disabled = !s.apskaiciuota;
    $("vpNaudotiApsk").textContent = s.apskaiciuota ? "Naudoti apskaičiuotą (" + eurRodyk(s.apskaiciuota) + ")" : "Naudoti apskaičiuotą";
    $("vpPatvirtinti").disabled = !!(tr.length || !gal || G.patvirtinta);
    var pt = $("vpPatvirtinimas");
    if (G.patvirtinta && gal) pt.innerHTML = '<span class="vp-patvirtinta">Patvirtinta ' + esc(V.data(G.patvirtinta)) + ": " + eurRodyk(G.verte) + " be PVM.</span>" +
      (s.apskaiciuota && Math.abs(G.verte - s.apskaiciuota) >= 0.01 ? " Nuo apskaičiuotos skiriasi " + esc(V.proc(G.verte / s.apskaiciuota - 1, true)) + "." : "");
    else pt.textContent = tr.length ? "Patvirtinti galima, kai skaičiavimas baigtas." : gal ? "Vertė įrašyta, bet dar nepatvirtinta." : "Įrašykite vertę arba spauskite „Naudoti apskaičiuotą“.";
    $("vpWord").disabled = !!tr.length;
    var k = kortele(ID);
    $("vpIKortele").disabled = !(k && G.patvirtinta && gal && !tr.length);
    $("vpIKortele").textContent = k && k.verte > 0 && G.patvirtinta && Math.abs(k.verte - G.verte) >= 0.01 ? "Pakeisti kortelės vertę (" + eurRodyk(k.verte) + " -> " + eurRodyk(G.verte) + ")" : "Įrašyti vertę į kortelę";
    return s;
  }
  function langas(et, v) { return '<div class="vp-rez-langas"><span class="vp-et">' + esc(et) + "</span><b>" + esc(v) + "</b></div>"; }

  /* ---------------------------------------------------------------- pakeitimai */
  function pakeista(galutine) {
    var s = V.skaiciuok(L), G = L.galutine;
    if (G.patvirtinta && (galutine || (s.apskaiciuota || null) !== (G.apskaiciuota || null))) {
      G.patvirtinta = "";
      B.rodyk($("vpVeiksmuBusena"), { tipas: "nezinoma", tekstas: "Skaičiavimas ar vertė pakeisti po patvirtinimo - patvirtinkite vertę iš naujo." });
    }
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
    if (!r.ok) { B.rodyk($("vpSaugykla"), { tipas: "klaida", tekstas: global.GP_SAUGYKLA.pranesimas(r.r, "Vertės pagrindimo lapas") }); return false; }
    LAPAI[ID] = r.lapas;
    if ($("vpSaugykla").classList.contains("gpb--klaida")) B.slepk($("vpSaugykla"));
    return true;
  }
  function baze(id) { return L.bazes.filter(function (b) { return b.id === id; })[0]; }
  function dedamoji(id) { return L.indeksas.dedamosios.filter(function (d) { return d.id === id; })[0]; }

  function ivedimas(ev) {
    var el = ev.target, v = el.type === "checkbox" ? el.checked : el.value, f = el.getAttribute("data-f"), b, x;
    if (el.hasAttribute("data-vp")) {
      var p = el.getAttribute("data-vp"), k = kelias(p);
      k.o[k.f] = /(trukmeMen|pratesimaiMen|proc|verte)$/.test(p) ? sk(v) : v;
      if (p === "pirkimas.objektas" && L.indeksas.siuloma) { L.indeksas.dedamosios = V.siulomi(v); pieskDedamasias(); }
      L = V.forma(L);
      if (p === "pirkimas.objektas") pieskDedamasias();
      pakeista(p === "galutine.verte");
      return;
    }
    if (el.hasAttribute("data-vpb")) {
      b = baze(el.getAttribute("data-vpb")); if (!b) return;
      b[f] = /^(suma|laikotarpisMen|lubos)$/.test(f) ? sk(v) : v;
      if (f === "itraukti" || f === "apimtis" || f === "suPvm") { L = V.forma(L); pieskBazes(); fokusuok(el.id || ""); }
      else L = V.forma(L);
      pakeista(); return;
    }
    if (el.hasAttribute("data-vpe") || el.hasAttribute("data-vpk")) {
      var e = el.hasAttribute("data-vpe"); b = baze(el.getAttribute(e ? "data-vpe" : "data-vpk")); if (!b) return;
      x = (e ? b.eilutes : b.kainos)[+el.getAttribute("data-i")]; if (!x) return;
      x[f] = /^(kiekis|ikainis|kaina)$/.test(f) ? sk(v) : v;
      L = V.forma(L); pakeista(); return;
    }
    if (el.hasAttribute("data-vpd")) {
      x = dedamoji(el.getAttribute("data-vpd")); if (!x) return;
      x[f] = /^(svoris|pokytis)$/.test(f) ? sk(v) : v;
      L.indeksas.siuloma = false;
      if (f === "rodiklis") { x.reiksmes = {}; x.paskutinis = ""; x.gauta = ""; x.klaida = ""; x.pokytis = null; x.saltinis = ""; L = V.forma(L); pieskDedamasias(); fokusuok(el.id); }
      else L = V.forma(L);
      pakeista(); return;
    }
    if (el.hasAttribute("data-vpp")) {
      x = L.pasirinkimai.filter(function (y) { return y.id === el.getAttribute("data-vpp"); })[0]; if (!x) return;
      x[f] = f === "suma" ? sk(v) : v;
      L = V.forma(L); pakeista();
    }
  }
  /* Perpiešus sąrašą - fokusas į tą patį lauką (pagal id), kitaip - į bloką (GP_PRIEINAMUMAS.jeiDingo) */
  function fokusuok(id, blokas) {
    var el = id && $(id);
    if (el) { el.focus(); return; }
    if (global.GP_PRIEINAMUMAS && blokas) global.GP_PRIEINAMUMAS.jeiDingo($(blokas));
  }

  /* ---------------------------------------------------------------- veiksmai */
  var VEIKSMAI = {
    vpKortele: function (el) { if (rasymas) issaugok(); ikelk(el.value); B.slepk($("vpVeiksmuBusena")); },
    vpPridetiBaze: function (el) {
      var t = el.getAttribute("data-tipas"), b = { id: V.naujasId("b"), tipas: t, apimtis: V.TIPAI[t].apimtis, itraukti: true,
        eilutes: V.TIPAI[t].eilutes ? [{}] : [], kainos: V.TIPAI[t].kainos ? [{}, {}, {}] : [] };
      L.bazes.push(b); L = V.forma(L);
      if (L.bazes.length === 1) L.pagrindine = L.bazes[0].id;
      pieskBazes(); pieskDedamasias(); pakeista(); fokusuok("vpB-" + L.bazes[L.bazes.length - 1].id + "-saltinis");
    },
    vpSalintiBaze: function (el) {
      var id = el.getAttribute("data-baze");
      L.bazes = L.bazes.filter(function (b) { return b.id !== id; });
      if (L.pagrindine === id) L.pagrindine = L.bazes.length === 1 ? L.bazes[0].id : "";
      L = V.forma(L); pieskBazes(); pakeista(); fokusuok("vpPridetiBaze");
    },
    vpPagrindine: function (el) { L.pagrindine = el.value; L = V.forma(L); pieskBazes(); pakeista(); fokusuok("", "vpBazes"); var r = doc.querySelector('input[name="vpPagr"][value="' + el.value + '"]'); if (r) r.focus(); },
    vpPridetiEilute: function (el) { var b = baze(el.getAttribute("data-baze")); b.eilutes.push({}); L = V.forma(L); pieskBazes(); pakeista(); fokusuok("vpB-" + b.id + "-e" + (b.eilutes.length - 1) + "-pav"); },
    vpSalintiEilute: function (el) { var b = baze(el.getAttribute("data-baze")); b.eilutes.splice(+el.getAttribute("data-i"), 1); L = V.forma(L); pieskBazes(); pakeista(); fokusuok("", "vpBazes"); },
    vpPridetiKaina: function (el) { var b = baze(el.getAttribute("data-baze")); b.kainos.push({}); L = V.forma(L); pieskBazes(); pakeista(); fokusuok("vpB-" + b.id + "-k" + (b.kainos.length - 1) + "-dalyvis"); },
    vpSalintiKaina: function (el) { var b = baze(el.getAttribute("data-baze")); b.kainos.splice(+el.getAttribute("data-i"), 1); L = V.forma(L); pieskBazes(); pakeista(); fokusuok("", "vpBazes"); },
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
      L.galutine.verte = s.apskaiciuota; $("vpGalutine").value = reiksme(s.apskaiciuota);
      pakeista(true); $("vpGalutine").focus();
    },
    vpPatvirtinti: function () {
      var s = V.skaiciuok(L);
      if (V.trukumai(L, s).length || !(L.galutine.verte > 0)) return;
      L.galutine.patvirtinta = new Date().toISOString(); L.galutine.apskaiciuota = s.apskaiciuota;
      pieskRezultata(); issaugok();
      B.rodyk($("vpVeiksmuBusena"), { tipas: "gerai", tekstas: "Vertė patvirtinta ir išsaugota šioje naršyklėje" + (kortele(ID) ? " - ją galite įrašyti į kortelę." : ".") });
      $("vpWord").focus();
    },
    vpWord: function () { return word(); },
    vpIKortele: function () { return iKortele(); },
    vpIsvalyti: function (el) {
      if (Date.now() - valymas > 5000) { valymas = Date.now(); el.textContent = "Tikrai išvalyti šį lapą? Spauskite dar kartą"; setTimeout(function () { el.textContent = "Pradėti iš naujo"; }, 5000); return; }
      valymas = 0; el.textContent = "Pradėti iš naujo";
      var k = kortele(ID);
      L = V.tuscias({ kortele: k ? ID : "", pirkimas: k ? V.isKorteles(k) : {} });
      pieskVisa(); issaugok();
      B.rodyk($("vpVeiksmuBusena"), { tipas: "gerai", tekstas: "Lapas išvalytas." });
      fokusuok("vpPav");
    }
  };

  function gaukIndeksus() {
    if (!L.indeksas.dedamosios.some(function (d) { return d.rodiklis !== "ranka"; })) {
      B.rodyk($("vpIndeksuBusena"), { tipas: "tuscia", tekstas: "Nėra rodiklių, kurių reikšmes būtų galima gauti - visi įrašyti ranka." });
      return Promise.resolve(null);
    }
    return B.vykdyk($("vpIndeksuBusena"), { tipas: "eiga", tekstas: "Gaunamos indeksų reikšmės iš Oficialiosios statistikos portalo", atsaukiama: true,
      kartoti: function () { gaukIndeksus(); },
      veiksmas: function (signal) { return V.gaukIndeksus(L, { signal: signal }); },
      sekme: function (r) {
        return r.klaidos.length ? "Dalies reikšmių gauti nepavyko." : "Gauta: " + r.L.indeksas.dedamosios.filter(function (d) { return d.rodiklis !== "ranka"; })
          .map(function (d) { return d.rodiklis.toUpperCase().replace("SSKI_", "SSKI ") + " iki " + V.menuoTekstu(d.paskutinis); })
          .filter(function (x, i, a) { return a.indexOf(x) === i; }).join(", ").replace(/\.?$/, "."); }
    }).then(function (rez) {
      if (!rez || !rez.ok) return rez;
      var g = rez.reiksme.L.indeksas.dedamosios;
      L.indeksas.dedamosios.forEach(function (d) {
        var n = g.filter(function (x) { return x.id === d.id; })[0];
        if (n && n.rodiklis === d.rodiklis) { d.reiksmes = n.reiksmes; d.paskutinis = n.paskutinis; d.gauta = n.gauta; d.klaida = n.klaida; }
      });
      L = V.forma(L); pieskDedamasias(); pakeista();
      if (rez.reiksme.klaidos.length) B.rodyk($("vpIndeksuBusena"), { tipas: "klaida", tekstas: rez.reiksme.klaidos.map(function (k) { return V.rodiklioPav(k.rodiklis) + ": " + k.tekstas; }).join(" "),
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
        s.onload = function () { ok(); }; s.onerror = function () { ne(new Error("Word biblioteka nepasiekiama (" + src.split("/").pop() + ") - patikrinkite ryšį ir bandykite dar kartą.")); };
        doc.head.appendChild(s);
      });
    }
    if (!BIB) BIB = Promise.all([global.docx ? 0 : krauk("../shared/vendor/docx-8.5.0/index.umd.js"), global.GP_DOCX_STILIAI ? 0 : krauk("../shared/docx-stiliai.js")])
      .then(function () { BIB = null; }, function (e) { BIB = null; throw e; });
    return BIB;
  }
  function failoVardas() {
    var E = global.GP_EKSPORTAS, k = kortele(ID);
    return E ? E.failoVardas({ numeris: k && k.numeris, dokumentas: "Vertes-skaiciavimas", pavadinimas: L.pirkimas.pavadinimas, pletinys: "docx" }) : "Vertes-skaiciavimas.docx";
  }
  function word() {
    var vardas = failoVardas();
    return B.vykdyk($("vpVeiksmuBusena"), { tipas: "eiga", tekstas: "Rengiamas Word priedas", kartoti: function () { word(); },
      veiksmas: function () { return biblioteka().then(function () { return V.docx(V.dokumentas(L)); }); },
      sekme: function () { return "Atsisiųsta: " + vardas + (L.galutine.patvirtinta ? "." : " (vertė dar nepatvirtinta - dokumente taip ir parašyta)."); }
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
    if (!k || !L.galutine.patvirtinta || !(L.galutine.verte > 0)) return null;
    var r = K.irasykVerte(ID, L.galutine.verte, { citata: V.santrauka(L, s), saugykla: saugykla() });
    if (!r.ok) {
      B.rodyk($("vpVeiksmuBusena"), { tipas: "klaida", tekstas: global.GP_SAUGYKLA.pranesimas(r.r, "Pirkimo kortelė") || ("Įrašyti nepavyko: " + (r.r && r.r.klaida || "")) });
      return r;
    }
    for (var i = 0; i < KORTELES.length; i++) if (KORTELES[i].id === ID) KORTELES[i] = r.kortele;
    korteleInfo(); pieskRezultata();
    B.rodyk($("vpVeiksmuBusena"), { tipas: "gerai", tekstas: "Įrašyta į kortelę „" + (k.pavadinimas || k.numeris || "") + "“: " + eurRodyk(L.galutine.verte) +
      (r.buvo > 0 && Math.abs(r.buvo - L.galutine.verte) >= 0.01 ? " (buvo " + eurRodyk(r.buvo) + ")" : "") + ". Šaltinis ir skaičiavimo santrauka matomi kortelės istorijoje." });
    return r;
  }

  /* ---------------------------------------------------------------- paleidimas */
  if (global.GP_IVYKIAI) global.GP_IVYKIAI.veiksmai(VEIKSMAI);
  var main = $("vpTurinys");
  main.addEventListener("input", function (ev) { if (ev.target.matches("input:not([type=radio]):not([type=checkbox]),textarea")) ivedimas(ev); });
  main.addEventListener("change", function (ev) { if (ev.target.matches("select:not(#vpKortele),input[type=checkbox]")) ivedimas(ev); });
  global.addEventListener("pagehide", function () { if (rasymas) issaugok(); });
  doc.addEventListener("visibilitychange", function () {
    if (doc.visibilityState !== "visible" || !L) return;
    if (korteles()) korteleInfo();
    if (L.kortele && !kortele(L.kortele)) B.rodyk($("vpKorteleInfo"), { tipas: "klaida", tekstas: "Šio lapo kortelės šioje naršyklėje nebėra (archyvuota ar ištrinta) - vertės į ją įrašyti negalima." });
    pieskRezultata();
  });
  global.addEventListener("hashchange", function () {
    var m = /^#kortele=(.+)$/.exec(global.location.hash || "");
    if (!m) return;
    var id = ""; try { id = decodeURIComponent(m[1]); } catch (e) { return; }
    if (kortele(id) && id !== ID) { if (rasymas) issaugok(); ikelk(id); }
  });

  if (global.GProcureInfoPanel && $("infoPanelMount")) global.GProcureInfoPanel.mount({
    target: "#infoPanelMount", moduleId: "pp-plan-verte", getLang: function () { return "lt"; },
    content: { lt: {
      title: "Kas tai ir kaip naudotis",
      purpose: "Numatomos pirkimo vertės skaičiavimas su šaltiniais - kad vertę būtų galima paaiškinti ir patikrinti.",
      stepsTitle: "Kaip naudotis",
      steps: [
        "<b>Pasirinkite pirkimo kortelę</b> arba įrašykite pirkimo duomenis: įstatymą, objekto rūšį, sutarties trukmę ir pratęsimus.",
        "<b>Įrašykite bazę</b> su šaltiniu: ankstesnio laimėjusio pasiūlymo kainą, faktines išlaidas, kiekius ir įkainius, rinkos konsultacijos kainas ar sąmatą.",
        "<b>Kainų pokytis</b> - pasirinkite rodiklį ir gaukite indekso reikšmes; kitą rodiklį (pvz., darbo užmokesčio pokytį) įrašykite ranka su šaltiniu.",
        "<b>Apimtis ir rezervas</b> - įrašykite procentus ir priežastis, pridėkite pasirinkimo galimybes.",
        "<b>Patvirtinkite vertę</b>, atsisiųskite Word priedą ir įrašykite vertę į kortelę."
      ],
      noteTitle: "Kaip skaičiuojama",
      note: "Skaičiuoja <b>jūsų naršyklė</b>: dirbtinis intelektas nenaudojamas, lapas niekur nesiunčiamas ir saugomas tik šioje naršyklėje. Gaunant indeksų reikšmes į Oficialiosios statistikos portalą siunčiamas tik rinkinio kodas ir laikotarpis. Kainų pokytis skaičiuojamas iki paskutinio paskelbto mėnesio - prognozių nėra. Bazes, svorius, rezervą ir galutinę vertę pasirenka žmogus."
    } }
  });

  pradek();
  global.GP_VERTES_UI = { lapas: function () { return L; }, id: function () { return ID; }, ikelk: ikelk, issaugok: issaugok, pieskVisa: pieskVisa,
    gaukIndeksus: gaukIndeksus, word: word, iKortele: iKortele, korteles: korteles };
})(typeof window !== "undefined" ? window : this);
