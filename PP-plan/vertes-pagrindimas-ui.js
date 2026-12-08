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

  var L = null, ID = V.BE_KORTELES, KORTELES = [], LAPAI = {}, SAUG_KLAIDA = null, rasymas = null, valymas = 0, NETINKAMI = {}, IKLIJUOTA = {};
  var NAUJAS = "__naujas";   // sąrašo „+ Naujas lapas be kortelės“ reikšmė
  function $(id) { return doc.getElementById(id); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function saugykla() { return K && K.saugykla ? K.saugykla() : undefined; }
  function reiksme(v) { return v == null ? "" : typeof v === "number" ? String(v).replace(".", ",") : v; }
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
  function paaisk(raktas, id, papildomai) {
    var P = global.GP_PAAISKINIMAS, x = PAAISK[raktas];
    if (!P || !x) return "";
    return P.html({ id: id, etikete: x[0], turinys: "<p>" + esc(x[1]) + "</p>" + (papildomai || "") });
  }

  /* ---------------------------------------------------------------- netinkamos reikšmės */
  function laukoPav(el) {
    var l = el.id && doc.querySelector('label[for="' + el.id + '"]');
    return (el.getAttribute("aria-label") || (l ? l.textContent : "") || "Laukas").replace(/\s+/g, " ").trim();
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
      B.rodyk($("vpKorteleKlaida"), { tipas: "nezinoma", tekstas: global.GP_SAUGYKLA.pranesimas(kr.r, "Pirkimų kortelės") });
      return false;
    }
    return true;
  }
  function kortelesPav(k) { return (k.numeris ? k.numeris + " - " : "") + (k.pavadinimas || "Be pavadinimo"); }
  /* Lapai be kortelės: išsaugoti ir dabar atvertas (dar neišsaugotas), naujausi viršuje */
  function laisviLapai() {
    var ids = Object.keys(LAPAI).filter(V.laisvas);
    if (V.laisvas(ID) && ids.indexOf(ID) < 0) ids.push(ID);
    return ids.sort(function (a, b) { return String((LAPAI[b] || {}).atnaujinta || "9") < String((LAPAI[a] || {}).atnaujinta || "9") ? -1 : 1; });
  }
  function lapoPav(id) {
    var x = id === ID && L ? L : LAPAI[id], P = x ? x.pirkimas : {};
    return (P.numeris ? P.numeris + " - " : "") + (P.pavadinimas || "Lapas be pavadinimo") + (LAPAI[id] && LAPAI[id].atnaujinta ? " (" + V.data(LAPAI[id].atnaujinta) + ")" : " (neišsaugotas)");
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
    grupe("Pirkimų kortelės", KORTELES.map(function (k) { return k.id; }), function (id) { return kortelesPav(kortele(id)); });
    grupe("Lapai be kortelės", laisviLapai(), lapoPav);
    var n = doc.createElement("option"); n.value = NAUJAS; n.textContent = "+ Naujas lapas be kortelės"; sel.appendChild(n);
    sel.value = ID;
    var p = $("vpPriskirtiKortele");
    if (p) {
      var buvo = p.value;
      p.innerHTML = '<option value="">Pasirinkite kortelę</option>' + KORTELES.map(function (k) {
        return '<option value="' + esc(k.id) + '">' + esc(kortelesPav(k)) + (LAPAI[k.id] && !V.arTuscias(LAPAI[k.id]) ? " (jau turi lapą)" : "") + "</option>";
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
    if (!sel || sel.options.length > 1) return;
    (G ? G.ORGANIZACIJOS : []).forEach(function (o) {
      var x = doc.createElement("option"); x.value = o.id; x.textContent = o.pavadinimas; sel.appendChild(x);
    });
    var k = doc.createElement("option"); k.value = V.KITA_ORG; k.textContent = "Kita organizacija"; sel.appendChild(k);
  }
  function pradek() {
    vykdytojai(); statiniaiPaaiskinimai();
    var r = V.skaityk({ saugykla: saugykla() });
    LAPAI = r.lapai;
    if (r.busena === "sugadinta" || r.busena === "neprieinama") {
      SAUG_KLAIDA = r.r;
      B.rodyk($("vpSaugykla"), { tipas: "nezinoma", tekstas: global.GP_SAUGYKLA.pranesimas(r.r, "Vertės pagrindimo lapai") + " Pakeitimai nebus išsaugoti, kol įrašas neperskaitomas." });
    }
    korteles();
    var m = /^#kortele=(.+)$/.exec(global.location.hash || ""), id = "";
    if (m) { try { id = decodeURIComponent(m[1]); } catch (e) { id = ""; } }
    if (id && !kortele(id)) {
      B.rodyk($("vpKorteleKlaida"), { tipas: "klaida", tekstas: "Nuorodoje nurodytos kortelės šioje naršyklėje nėra (gal ji archyvuota ar ištrinta) - pasirinkite kortelę sąraše." });
      id = "";
    }
    ikelk(id || numatytasLaisvas());
  }
  /* „?“ prie pastovių antraščių ir laukų (2 skyriaus bazė, rezervas, pasirinkimo galimybės) */
  function statiniaiPaaiskinimai() {
    [].forEach.call(doc.querySelectorAll("[data-vp-pa]"), function (el) { el.innerHTML = paaisk(el.getAttribute("data-vp-pa"), "vpPa-" + el.getAttribute("data-vp-pa")); });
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
      el.textContent = lv ? "Lapas be kortelės saugomas tik šioje naršyklėje; vertės į kortelę įrašyti negalima. " + (KORTELES.length ? "Kad būtų galima, priskirkite lapą kortelei." :
        "Kad būtų galima, sukurkite pirkimo kortelę („Pirkimų kortelės“) ir priskirkite jai šį lapą.") : "";
    }
    else {
      var t = "Kortelėje dabar: " + (k.verte > 0 ? eurRodyk(k.verte) + " be PVM" : "vertė neįrašyta");
      if (k.verte > 0 && k.kilme && k.kilme.verte) t += " (" + K.kilmesTekstas(k.kilme.verte, "lt") + ")";
      el.textContent = t + ".";
    }
    kortelesSkirtumai();
  }
  /* Lapo ir kortelės skirtumai (lapo bandymas: lapas neatnaujindavo trukmės ir objekto, kai kortelė pakeista) */
  function skirtumai() { var k = kortele(ID); return k ? V.kortelesSkirtumai(L, k) : []; }
  function kortelesSkirtumai() {
    var el = $("vpKortelesSkirtumai"), sk = skirtumai();
    if (!sk.length) { el.hidden = true; el.innerHTML = ""; return; }
    el.hidden = false;
    el.innerHTML = "<strong>Lapo ir kortelės duomenys skiriasi:</strong><ul>" + sk.map(function (x) {
      return "<li>" + esc(x.pav.charAt(0).toUpperCase() + x.pav.slice(1)) + ": lape - " + esc(x.lape) + ", kortelėje - " + esc(x.kortele) + "</li>";
    }).join("") + "</ul>" + (sk.some(function (x) { return x.verte; }) ? "<p>Kol taikomas įstatymas, objekto rūšis, trukmė ar pirkimo dalys skiriasi, vertės į kortelę įrašyti negalima.</p>" : "") +
      '<div class="vp-mygtukai"><button type="button" class="btn btn--mazas" id="vpImtiIsKorteles" data-veiksmas="vpImtiIsKorteles">Imti iš kortelės</button>' +
      '<span class="vp-uzuomina">Arba pakeiskite kortelę pirkimų kortelių puslapyje.</span></div>';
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
  function isvalymoTekstas() { return V.laisvas(ID) ? "Ištrinti lapą" : "Pradėti iš naujo"; }
  /* Įstatymas: siūlomas pagal vykdytoją - žyma ir „Patvirtinti“; žmogaus pasirinktas skiriasi nuo įprasto organizacijai - faktas */
  function rezimoZyme() {
    var P = L.pirkimas, org = V.vykdytojoPav(P), tip = V.siulomasRezimas(P.vykdytojas), pav = { PI: "PĮ", VPI: "VPĮ" };
    $("vpRezimas").value = P.rezimas;
    $("vpRezimasSiuloma").hidden = !P.rezimasSiuloma;
    $("vpRezimasPastaba").textContent = P.rezimasSiuloma ? org + " paprastai taiko " + pav[tip] + ", bet konkretaus pirkimo įstatymą lemia skelbimas ir pirkimo dokumentai." :
      P.rezimas && tip && tip !== P.rezimas ? org + " paprastai taiko " + pav[tip] + ", lape pasirinktas " + pav[P.rezimas] + " - patikrinkite pagal skelbimą ir pirkimo dokumentus." : "";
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
    return '<select id="' + id + '" ' + attr + ' data-f="dalis"' + (et ? ' aria-label="' + esc(et) + '"' : "") + '><option value="">Pasirinkite</option>' + L.dalys.map(function (d, j) {
      return '<option value="' + esc(d.id) + '"' + (d.id === reiksme ? " selected" : "") + ">" + esc((j + 1) + ". " + (d.pavadinimas || "be pavadinimo")) + "</option>"; }).join("") + "</select>";
  }
  function pieskDalis() {
    var h = "";
    L.dalys.forEach(function (d, i) {
      var p = "vpL-" + d.id + "-";
      h += '<div class="vp-laukas" style="margin-top:8px"><label for="' + p + 'pavadinimas">Dalis ' + (i + 1) + '</label><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">' +
        ivestis(p + "pavadinimas", 'data-vpl="' + esc(d.id) + '" data-f="pavadinimas" style="flex:1 1 12em"', d.pavadinimas, "pvz., Vilniaus regionas") +
        '<button type="button" class="btn btn--tekstas btn--mazas" data-veiksmas="vpSalintiDali" data-dalis="' + esc(d.id) + '" aria-label="Pašalinti dalį ' + (i + 1) + '">Pašalinti</button></div></div>';
    });
    $("vpDalys").innerHTML = h ? '<div class="vp-tinklas vp-tinklas--2">' + h + "</div>" : '<p class="vp-uzuomina" style="margin-top:6px">Dalių nėra - vertė skaičiuojama visam pirkimui.</p>';
    $("vpPridetiDali").textContent = L.dalys.length ? "+ Dalis" : "Skaidyti į dalis";
    $("vpPridetiDali").disabled = L.dalys.length >= V.MAX_DALIU;
    grazinkNetinkamus();
  }
  function pieskBazes() {
    var h = "", dal = L.dalys.length > 0;
    function kiek(did) { return L.bazes.filter(function (x) { return x.dalis === did; }).length; }
    L.bazes.forEach(function (b, i) {
      var T = V.TIPAI[b.tipas], p = "vpB-" + b.id + "-", a = 'data-vpb="' + esc(b.id) + '"', dl = dal ? L.dalys.filter(function (d) { return d.id === b.dalis; })[0] : null;
      // dalimis pagrindinė renkama dalies viduje; bazė be dalies - dar ne pagrindinė
      var daug = dal ? !!(dl && kiek(dl.id) > 1) : L.bazes.length > 1, pg = dal ? (dl ? dl.pagrindine : "") : L.pagrindine;
      var pagr = dal ? !!dl && (!daug || pg === b.id) : (!daug || pg === b.id);
      h += '<div class="vp-baze' + (pagr ? " vp-baze--pagr" : "") + '" id="vpB-' + esc(b.id) + '">';
      h += '<div class="vp-baze-galva"><h3>Bazė ' + (i + 1) + ". " + esc(T.pav) + "</h3>";
      if (daug) h += '<span class="vp-et-eile"><label class="vp-zyme" for="' + p + 'pagr"><input type="radio" id="' + p + 'pagr" name="vpPagr' + (dl ? "-" + esc(dl.id) : "") + '" value="' + esc(b.id) + '"' + (pg === b.id ? " checked" : "") +
        (dl ? ' data-dalis="' + esc(dl.id) + '"' : "") + ' data-veiksmas-change="vpPagrindine"> Pagrindinė</label>' + paaisk("pagrindine", p + "pagr-pa") + "</span>" +
        '<span class="vp-et-eile">' + zyme(p + "itraukti", a + ' data-f="itraukti"', b.itraukti, "Įtraukti į intervalą") + paaisk("intervalas", p + "itraukti-pa") + "</span>";
      h += '<button type="button" class="btn btn--tekstas btn--mazas" data-veiksmas="vpSalintiBaze" data-baze="' + esc(b.id) + '" aria-label="Pašalinti bazę ' + (i + 1) + '">Pašalinti</button></div>';
      h += '<div class="vp-tinklas">';
      if (dal) h += laukas(p + "dalis", "Dalis", dalisSelect(p + "dalis", a, b.dalis));
      h += laukas(p + "saltinis", "Šaltinis", ivestis(p + "saltinis", a + ' data-f="saltinis"', b.saltinis, T.pvz), true);
      h += laukas(p + "menuo", "Kainų mėnuo", ivestis(p + "menuo", a + ' data-f="menuo"', b.menuo, "pvz., 2023-05", "menuo"), false,
        b.tipas === "pasiulymas" ? "Pasiūlymo pateikimo mėnuo." : b.tipas === "islaidos" ? "Laikotarpio vidurys ar paskutinių sąskaitų mėnuo." : "Kada nustatytos kainos.");
      if (!T.eilutes && !T.kainos) h += laukas(p + "suma", T.lubos ? "Laimėjusio pasiūlymo kaina, Eur" : "Suma, Eur", ivestis(p + "suma", a + ' data-f="suma"', b.suma, "pvz., 120 000", "suma"));
      if (T.laikotarpis) h += laukas(p + "laikotarpisMen", T.kainos && b.ikainiai ? "Kokiam laikotarpiui skaičiuotas kiekis, mėn." : "Kokiam laikotarpiui skaičiuota suma, mėn.", ivestis(p + "laikotarpisMen", a + ' data-f="laikotarpisMen"', b.laikotarpisMen, "pvz., 24", "men1"), false,
        "Suma perskaičiuojama visai naujos sutarties trukmei su pratęsimais.");
      if (T.lubos) h += laukas(p + "lubos", "Ankstesnės sutarties vertė (lubos), Eur", ivestis(p + "lubos", a + ' data-f="lubos" aria-describedby="' + p + 'lubos-pa"', b.lubos, "pvz., 150 000", "suma"), false,
        "Nebūtina - rezervo sprendimui ir palyginimui su ankstesne sutartimi.", paaisk("lubos", p + "lubos-pa"));
      h += "</div>";
      if (T.eilutes) {
        // C4: siauresniame nei lentelė rėmelyje (telefone) eilutės rodomos kortelėmis - prie kiekvieno lauko jo pavadinimas (.vp-kz, CSS @container)
        h += '<div class="vp-remas" id="' + p + 'eilutes" tabindex="-1"><table class="vp-lent vp-lent--eilutes"><caption class="vp-uzuomina" style="text-align:left">Kiekiai ir įkainiai</caption><thead><tr><th scope="col" style="width:30%">Pozicija</th><th scope="col">Kiekis</th><th scope="col">Įkainis, Eur</th><th scope="col">Įkainio šaltinis</th><th scope="col">Kainų mėnuo</th><th scope="col"><span class="vp-uzuomina">Veiksmas</span></th></tr></thead><tbody>';
        b.eilutes.forEach(function (e, j) {
          var ea = 'data-vpe="' + esc(b.id) + '" data-i="' + j + '"', q = p + "e" + j + "-", n = " " + (j + 1);
          h += '<tr><td class="vp-kp">' + kz(q + "pav", "Pozicija" + n) + ivestis(q + "pav", ea + ' data-f="pav" aria-label="Pozicija' + n + '"', e.pav, "pvz., gręžinio priežiūra") + "</td><td>" +
            kz(q + "kiekis", "Kiekis") + ivestis(q + "kiekis", ea + ' data-f="kiekis" aria-label="Kiekis' + n + '"', e.kiekis, "pvz., 12", "kiekis") + "</td><td>" +
            kz(q + "ikainis", "Įkainis, Eur") + ivestis(q + "ikainis", ea + ' data-f="ikainis" aria-label="Įkainis, Eur' + n + '"' + (e.nezinomas ? " disabled" : ""), e.ikainis, e.nezinomas ? "nežinomas" : "pvz., 850", "suma") +
            zyme(q + "nezinomas", ea + ' data-f="nezinomas" aria-label="Įkainis nežinomas' + n + '"', e.nezinomas, "nežinomas") + '</td><td class="vp-kp">' +
            kz(q + "saltinis", "Įkainio šaltinis") + ivestis(q + "saltinis", ea + ' data-f="saltinis" aria-label="Įkainio šaltinis' + n + '"', e.saltinis, "pvz., sutartis Nr. 23-001") + '</td><td class="vp-kp">' +
            kz(q + "menuo", "Kainų mėnuo") + ivestis(q + "menuo", ea + ' data-f="menuo" aria-label="Kainų mėnuo' + n + '"', e.menuo, "pvz., 2024-03", "menuo") + '</td><td class="vp-kv">' +
            '<button type="button" class="btn btn--tekstas btn--mazas" data-veiksmas="vpSalintiEilute" data-baze="' + esc(b.id) + '" data-i="' + j + '" aria-label="Pašalinti eilutę' + n + '">Pašalinti</button></td></tr>';
        });
        h += '</tbody></table></div><div class="vp-mygtukai"><button type="button" class="btn btn--mazas" data-veiksmas="vpPridetiEilute" data-baze="' + esc(b.id) + '">+ Eilutė</button>' +
          '<button type="button" class="btn btn--mazas" id="' + p + 'nezinomi" data-veiksmas="vpNezinomi" data-baze="' + esc(b.id) + '" hidden>Tuščius įkainius pažymėti „nežinomas“</button></div>' +
          '<p class="vp-uzuomina">Iš Excel: nukopijuokite eilutes su stulpeliais pozicija, kiekis, įkainis, įkainio šaltinis, kainų mėnuo ir įklijuokite į pozicijos laukelį - ' +
          "trūkstamos eilutės pridedamos. Įkainis „-“ ar „?“ - nežinomas: pozicija lieka sąraše, į sumą neįtraukiama. Kainų mėnuo eilutėje - tik jei skiriasi nuo bazės kainų mėnesio.</p>" +
          '<div id="' + p + 'iklijuota"></div>';
      }
      if (T.kainos) {
        // dalyviai pateikė įkainius (pvz., Eur/val.) - kaina = įkainis x bendras kiekis (lapo bandymas: 85 Eur/val. buvo įrašyta kaip kaina)
        var ik = b.ikainiai;
        h += '<div class="vp-mygtukai"><span class="vp-et-eile">' + zyme(p + "ikainiai", a + ' data-f="ikainiai"', ik, "Dalyviai pateikė įkainius (pvz., Eur/val.)") + paaisk("ikainiai", p + "ikainiai-pa") + "</span></div>";
        if (ik) h += '<div class="vp-tinklas" style="margin-top:8px">' +
          laukas(p + "kiekis", "Bendras kiekis", ivestis(p + "kiekis", a + ' data-f="kiekis"', b.kiekis, "pvz., 4 800", "kiekis")) +
          laukas(p + "vienetas", "Mato vienetas", ivestis(p + "vienetas", a + ' data-f="vienetas"', b.vienetas, "pvz., val.")) +
          laukas(p + "kiekioPagrindimas", "Iš kur kiekis", ivestis(p + "kiekioPagrindimas", a + ' data-f="kiekioPagrindimas"', b.kiekioPagrindimas, "pvz., techninė specifikacija: 100 val. per mėnesį, 48 mėn."), true) + "</div>";
        // C3: Word priede dalyviai - kodais (GP_VERTES.dalyviuKodai), pavadinimai lieka tik lape; kodus įrašo pieskRezultata (keičiasi rašant)
        // C4: siaurame rėmelyje (telefone) - kortelėmis, kaip kiekių lentelė
        var ikEt = "Įkainis, Eur" + (b.vienetas ? "/" + b.vienetas : ""), kEt = ik ? "Kaina už visą kiekį" : "Kaina už visą apimtį, Eur";
        h += '<div class="vp-remas" id="' + p + 'kainos" tabindex="-1"><table class="vp-lent vp-lent--kainos"><caption class="vp-uzuomina" style="text-align:left">' +
          (ik ? "Dalyvių įkainiai (kaina - įkainis x bendras kiekis, naudojama mediana)." : "Dalyvių preliminarios kainos už visą pirkimo apimtį (naudojama mediana).") +
          " Word priede dalyviai nurodomi kodais." + '</caption><thead><tr><th scope="col">Kodas</th><th scope="col">Dalyvis</th>' +
          (ik ? '<th scope="col">' + esc(ikEt) + '</th>' : "") + '<th scope="col">' + kEt + '</th>' +
          '<th scope="col"><span class="vp-uzuomina">Veiksmas</span></th></tr></thead><tbody>';
        b.kainos.forEach(function (e, j) {
          var ea = 'data-vpk="' + esc(b.id) + '" data-i="' + j + '"', q = p + "k" + j + "-", n = " " + (j + 1);
          h += '<tr><td><span class="vp-kz">Kodas</span><span class="vp-viso" id="' + q + 'kodas">-</span></td><td class="vp-kp">' +
            kz(q + "dalyvis", "Dalyvis") + ivestis(q + "dalyvis", ea + ' data-f="dalyvis" aria-label="Dalyvis' + n + '"', e.dalyvis, "pvz., UAB „Alfa“") + "</td>" +
            (ik ? "<td>" + kz(q + "ikainis", esc(ikEt)) + ivestis(q + "ikainis", ea + ' data-f="ikainis" aria-label="' + esc(ikEt) + n + '"', e.ikainis, "pvz., 85", "suma") +
              '</td><td><span class="vp-kz">' + kEt + '</span><span class="vp-viso" id="' + q + 'viso">-</span>'
              : '<td class="vp-kp">' + kz(q + "kaina", kEt) + ivestis(q + "kaina", ea + ' data-f="kaina" aria-label="' + kEt + n + '"', e.kaina, "pvz., 98 000", "suma")) + '</td><td class="vp-kv">' +
            '<button type="button" class="btn btn--tekstas btn--mazas" data-veiksmas="vpSalintiKaina" data-baze="' + esc(b.id) + '" data-i="' + j + '" aria-label="Pašalinti dalyvį' + n + '">Pašalinti</button></td></tr>';
        });
        h += '</tbody></table></div><div class="vp-mygtukai"><button type="button" class="btn btn--mazas" data-veiksmas="vpPridetiKaina" data-baze="' + esc(b.id) + '">+ Dalyvis</button></div>';
      }
      h += '<div class="vp-mygtukai">' + zyme(p + "suPvm", a + ' data-f="suPvm"', b.suPvm, T.eilutes || (T.kainos && b.ikainiai) ? "Įkainiai su PVM" : T.kainos ? "Kainos su PVM" : T.lubos ? "Kaina su PVM" : "Suma su PVM") +
        (T.lubos ? zyme(p + "lubosSuPvm", a + ' data-f="lubosSuPvm"', b.lubosSuPvm, "Lubos su PVM") : "") +
        (T.analogas ? zyme(p + "analogas", a + ' data-f="analogas"', b.analogas, "Kito objekto sutartis") : "") +
        zyme(p + "apimtis", a + ' data-f="apimtis"', b.apimtis, "Perskaičiuoti apimtį") + "</div>";
      if (b.apimtis) h += '<div class="vp-tinklas vp-tinklas--2" style="margin-top:8px">' +
        laukas(p + "apimtisProc", b.analogas ? "Apimties skirtumas nuo kito objekto, %" : "Apimties pokytis, %", ivestis(p + "apimtisProc", a + ' data-f="apimtisProc"', b.apimtisProc, "pvz., 10 arba -5 (0 - nesikeičia)", "apimtis")) +
        laukas(p + "apimtisPriezastis", b.analogas ? "Kuo objektai skiriasi ar kodėl palyginami" : "Kas keičiasi ir kodėl", ivestis(p + "apimtisPriezastis", a + ' data-f="apimtisPriezastis"', b.apimtisPriezastis,
          b.analogas ? "pvz., panaši pastotė, 2 transformatoriai vietoje 3" : "pvz., prijungti 2 nauji gręžiniai")) + "</div>";
      h += '<p class="vp-baze-rez" id="' + p + 'rez"></p></div>';
    });
    if (!L.bazes.length) h = '<p class="vp-uzuomina">Bazių dar nėra - pasirinkite, nuo ko skaičiuosite.</p>';
    $("vpBaziuSarasas").innerHTML = h;
    grazinkNetinkamus();
    Object.keys(IKLIJUOTA).forEach(rodykIklijuota);
  }

  function pieskDedamasias() {
    var I = L.indeksas, h = "", men = V.baziuMenesiai(L.bazes);
    if (!men.length) men = [""];
    $("vpIndeksasTaip").hidden = I.budas !== "taikyti";
    $("vpIndeksasNe").hidden = I.budas !== "netaikyti";
    if (I.siuloma && I.dedamosios.length) h += '<div class="vp-mygtukai" style="margin-top:12px"><span class="vp-siuloma">Siūloma pagal objekto rūšį (nepatvirtinta)</span>' +
      '<button type="button" class="btn btn--mazas" data-veiksmas="vpPatvirtintiRodikli">Patvirtinti rodiklį</button></div>';
    I.dedamosios.forEach(function (d, i) {
      var p = "vpD-" + d.id + "-", a = 'data-vpd="' + esc(d.id) + '"', r = d.rodiklis === "ranka";
      h += '<div class="vp-ded">';
      h += '<div class="vp-ded-eile">' + laukas(p + "rodiklis", "Rodiklis " + (i + 1), '<select id="' + p + 'rodiklis" ' + a + ' data-f="rodiklis">' + V.RODIKLIAI.concat(["ranka"]).map(function (x) {
        return '<option value="' + x + '"' + (x === d.rodiklis ? " selected" : "") + ' title="' + esc(V.rodiklioPav(x)) + '">' + esc(V.rodiklioEtikete(x)) + "</option>";
      }).join("") + "</select>");
      h += laukas(p + "svoris", "Svoris, %", ivestis(p + "svoris", a + ' data-f="svoris" aria-describedby="' + p + 'svoris-pa"', d.svoris, "pvz., 100", "svoris"), false, "", paaisk("svoris", p + "svoris-pa"));
      h += '<button type="button" class="btn btn--tekstas btn--mazas" data-veiksmas="vpSalintiDedamaja" data-ded="' + esc(d.id) + '" aria-label="Pašalinti rodiklį ' + (i + 1) + '">Pašalinti</button></div>';
      if (r) {
        h += '<div class="vp-tinklas" style="margin-top:8px">';
        men.forEach(function (m) {
          var id = p + "pokytis-" + (m || "be");
          h += laukas(id, m ? "Pokytis nuo " + m + ", %" : men.length > 1 ? "Pokytis (bazėms be kainų mėnesio), %" : "Pokytis, %",
            ivestis(id, a + ' data-f="pokytis" data-m="' + m + '"', d.pokyciai[m], "pvz., 9,5", "proc"));
        });
        h += laukas(p + "iki", "Pokytis skaičiuotas iki", ivestis(p + "iki", a + ' data-f="iki"', d.iki, "pvz., 2026-06", "menuo"));
        h += laukas(p + "saltinis", "Šaltinis", ivestis(p + "saltinis", a + ' data-f="saltinis"', d.saltinis, "pvz., Eurostat, darbo sąnaudų indeksas, 2023 K2 - 2026 K2"), true);
        h += "</div>";
      } else if (d.klaida) h += '<p class="vp-ded-klaida">' + esc(d.klaida) + "</p>";
      else h += '<p class="vp-ded-info">' + esc(dedInfo(d)) + "</p>";
      h += "</div>";
    });
    if (!I.dedamosios.length && I.budas === "taikyti") h += '<p class="vp-uzuomina" style="margin-top:12px">Rodiklių nėra - pridėkite bent vieną' + (L.pirkimas.objektas ? "" : " (nurodžius objekto rūšį, rodiklis pasiūlomas)") + ".</p>";
    if (I.budas === "taikyti" && /^paslaugos/.test(L.pirkimas.objektas) && !I.dedamosios.some(function (d) { return /^(vmdu|pki_)/.test(d.rodiklis); }))
      h += '<p class="vp-uzuomina" style="margin-top:8px">Paslaugoms, kurių kainą daugiausia lemia darbas, vartotojų kainų indeksas gali neatspindėti darbo užmokesčio pokyčio - galima pridėti rodiklį „' +
        esc(V.rodiklioEtikete("vmdu")) + "“ ar paslaugų kainų indeksą ir paskirstyti svorius. Ketvirtiniai rodikliai skelbiami vėliau, todėl jų paskutinis mėnuo būna ankstesnis.</p>";
    var lt = V.rodikliuLaikotarpiai(L);
    if (lt.skiriasi) h += '<p class="vp-ded-dem">' + esc(V.pastabos(L).filter(function (x) { return /^Rodiklių paskutiniai/.test(x); })[0] || "") + "</p>";
    $("vpDedamosios").innerHTML = h;
    grazinkNetinkamus();
  }
  function dedInfo(d) {
    if (!d.paskutinis) return "Reikšmės dar negautos.";
    var men = L.bazes.map(function (b) { return b.menuo; }).filter(function (m, i, a) { return m && a.indexOf(m) === i; }).sort();
    return men.map(function (m) {
      var sm = V.serijosMenuo(d.rodiklis, m), et = m + (sm !== m ? " (ketvirtis iki " + sm + ")" : "");
      return et + ": " + (d.reiksmes[sm] ? String(d.reiksmes[sm]).replace(".", ",") : sm >= d.paskutinis ? "naujesnis už paskutinį gautą" : "reikšmės nėra - gaukite iš naujo");
    }).concat([d.paskutinis + " (paskutinis" + (d.gautaIki ? " iki " + d.gautaIki : " paskelbtas") + "): " + (d.reiksmes[d.paskutinis] ? String(d.reiksmes[d.paskutinis]).replace(".", ",") : "-")]).join("; ") +
      (d.gauta ? ". Gauta " + V.data(d.gauta) + "." : "");
  }

  function pieskPasirinkimus() {
    var h = "";
    L.pasirinkimai.forEach(function (x, i) {
      var p = "vpP-" + x.id + "-", a = 'data-vpp="' + esc(x.id) + '"';
      h += '<div class="vp-tinklas vp-tinklas--2" style="margin-top:8px;align-items:end">' +
        laukas(p + "apibudinimas", "Pasirinkimo galimybė " + (i + 1), ivestis(p + "apibudinimas", a + ' data-f="apibudinimas"', x.apibudinimas, "pvz., papildomi 2 gręžiniai antraisiais metais")) +
        '<div class="vp-laukas"><label for="' + p + 'suma">Suma be PVM, Eur</label><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">' +
        ivestis(p + "suma", a + ' data-f="suma" style="flex:1 1 8em"', x.suma, "pvz., 5 000", "suma") +
        '<button type="button" class="btn btn--tekstas btn--mazas" data-veiksmas="vpSalintiPasirinkima" data-pas="' + esc(x.id) + '" aria-label="Pašalinti pasirinkimo galimybę ' + (i + 1) + '">Pašalinti</button></div></div>' +
        (L.dalys.length ? laukas(p + "dalis", "Dalis", dalisSelect(p + "dalis", a, x.dalis, "Pasirinkimo galimybės " + (i + 1) + " dalis")) : "") + "</div>";
    });
    $("vpPasirinkimai").innerHTML = h || '<p class="vp-uzuomina" style="margin-top:6px">Pasirinkimo galimybių nėra.</p>';
    grazinkNetinkamus();
  }

  /* 6 skyrius dalimis: kiekvienos dalies numatoma vertė (žmogaus), visa vertė - jų suma */
  function pieskGalutines() {
    var yra = L.dalys.length > 0, h = "";
    $("vpGalutineLaukas").hidden = yra;
    if (!yra) $("vpGalutine").value = reiksme(L.galutine.verte);
    if (yra) h = '<div class="vp-tinklas vp-tinklas--2">' + L.dalys.map(function (d, i) {
      var id = "vpGal-" + d.id;
      return laukas(id, (i + 1) + ". " + (d.pavadinimas || "Dalis " + (i + 1)) + " - vertė be PVM, Eur", ivestis(id, 'data-vpg="' + esc(d.id) + '" aria-describedby="' + id + '-apsk"', L.galutine.dalys[d.id], "pvz., 50 000", "suma") +
        '<span class="vp-uzuomina" id="' + id + '-apsk"></span>');
    }).join("") + '</div><p class="vp-et" id="vpGalViso" style="margin-top:8px"></p>';
    $("vpGalDalys").innerHTML = h;
    $("vpGalDalys").hidden = !yra;
    grazinkNetinkamus();
  }
  function pieskRezultata() {
    var s = V.skaiciuok(L), tr = visiTrukumai(s), h = "", dal = s.dalys.length > 0, daug = s.bazes.length > 1;
    s.bazes.forEach(function (x) {
      var el = $("vpB-" + x.id + "-rez");
      if (!el) return;
      var e = V.bazesEiga(L, s, x);
      el.textContent = x.ok ? "Be PVM: " + eurRodyk(x.suma) + ". Perskaičiuota: " + eurRodyk(x.perskaiciuota) + (e.length ? " (" + e.join("; ") + ")" : "") + "." : "Suma dar neįrašyta.";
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
      bt.hidden = !n; bt.textContent = "Tuščius įkainius pažymėti „nežinomas“ (" + n + " eil.)";
    });
    var lb = s.bazes.filter(function (x) { return x.lubos; })[0];
    $("vpLubuInfo").textContent = lb ? "Bazė " + lb.nr + ": " + V.lubuTekstas(lb.lubos) + "." : "";
    if (tr.length) h += '<div class="vp-trukumai" role="status"><strong>Kad būtų galima užfiksuoti vertę, trūksta:</strong><ul>' + tr.map(function (t) {
      return "<li>" + (t.laukas ? '<button type="button" class="btn btn--tekstas btn--mazas" style="padding:0;text-align:left" data-veiksmas="vpEik" data-laukas="' + esc(t.laukas) + '">' + esc(t.tekstas) + "</button>" : esc(t.tekstas)) + "</li>";
    }).join("") + "</ul></div>";
    var pagr = s.bazes.filter(function (x) { return x.id === s.pagrindine; })[0];
    function dalPav(x) { return x.nr + ". " + (x.pavadinimas || "be pavadinimo"); }
    if (dal) h += '<div class="vp-remas"><table class="vp-lent" id="vpDaliuLentele" style="min-width:480px"><caption class="vp-uzuomina" style="text-align:left">Dalių vertės be PVM</caption><thead><tr><th scope="col">Dalis</th><th scope="col">Pagrindinė bazė (perskaičiuota)</th><th scope="col">Rezervas</th><th scope="col">Pasirinkimo galimybės</th><th scope="col">Apskaičiuota vertė</th></tr></thead><tbody>' +
      s.dalys.map(function (x) {
        var pb = s.bazes.filter(function (y) { return y.id === x.pagrindine; })[0], iv = x.intervalas;
        return '<tr><th scope="row">' + esc(dalPav(x)) + "</th><td>" + (x.taskas != null ? (pb && x.bazes.length > 1 ? "bazė " + pb.nr + ": " : "") + eurRodyk(x.taskas) +
          (iv && iv.n > 1 ? '<br><span class="vp-uzuomina">intervalas ' + eurRodyk(iv.min) + " - " + eurRodyk(iv.max) + "</span>" : "") : "-") + "</td><td>" + (x.rezervas != null ? eurRodyk(x.rezervas) : "-") +
          "</td><td>" + eurRodyk(x.pasirinkimai) + "</td><td>" + (x.apskaiciuota ? eurRodyk(x.apskaiciuota) : "-") + "</td></tr>";
      }).join("") + "</tbody></table></div>";
    h += '<div class="vp-rez-tinklas">' +
      (dal ? langas("Visų dalių pagrindinės bazės", s.taskas != null ? eurRodyk(s.taskas) : "-") :
      (daug ? langas("Perskaičiuotų bazių intervalas", s.intervalas ? (s.intervalas.n > 1 ? eurRodyk(s.intervalas.min) + " - " + eurRodyk(s.intervalas.max) : eurRodyk(s.intervalas.min)) : "-") : "") +
      langas(daug ? "Pagrindinė bazė (perskaičiuota)" : "Perskaičiuota bazė", s.taskas != null ? eurRodyk(s.taskas) + (daug && pagr ? " (bazė " + pagr.nr + ")" : "") : "-")) +
      langas("Rezervas", s.rezervas != null ? eurRodyk(s.rezervas) + " (" + String(s.rezervoProc).replace(".", ",") + " %)" : "-") +
      langas("Pasirinkimo galimybės", eurRodyk(s.pasirinkimai)) + "</div>";
    h += '<p class="vp-et" style="margin-top:8px">' + (dal ? "Apskaičiuota visų dalių vertė be PVM" : "Apskaičiuota vertė be PVM") + (tr.length ? " (skaičiavimas nebaigtas)" : "") + '</p><p class="vp-rez-skaicius" id="vpApskaiciuota">' + (s.apskaiciuota ? eurRodyk(s.apskaiciuota) : "-") + "</p>";
    var pst = V.pastabos(L, s);
    if (pst.length) h += '<div class="vp-ribos vp-ribos--demesio" id="vpPastabos">' + pst.map(function (t) { return "<p>" + esc(t) + "</p>"; }).join("") + "</div>";
    var rb = V.ribos(L, s), rt = V.ribuTekstai(L, rb), pr = V.rusiesPrasme(rb, L.pirkimas.rezimas), buvoPr = false;
    h += '<div class="vp-ribos' + (rb.arti && rb.arti.length || rb.lemia && rb.lemia.length || rb.ankstesne && rb.ankstesne.keiciasi ? " vp-ribos--demesio" : "") + '" id="vpRibos"><span class="vp-et-eile"><strong>Pirkimo rūšis pagal ' +
      (s.verte === L.galutine.verte && L.galutine.patvirtinta ? "užfiksuotą" : "apskaičiuotą") + " vertę</strong>" + (rb.kodas ? rusiesPaaiskinimas(rb, pr) : "") + "</span>" +
      rt.map(function (t) {
        var pa = !buvoPr && /^Rūšį lemia prielaida/.test(t) ? paaisk("prielaida", "vpPa-prielaida") : "";
        if (pa) buvoPr = true;
        return "<p>" + esc(t) + pa + "</p>";
      }).join("") + "</div>";
    var kaip = s.bazes.map(function (x) {
      var e = V.bazesEiga(L, s, x), dl = dal ? s.dalys.filter(function (y) { return y.id === L.bazes[x.nr - 1].dalis; })[0] : null;
      return "<li>Bazė " + x.nr + (dl ? " (" + dl.nr + " dalis" + (dl.bazes.length > 1 && x.id === dl.pagrindine ? ", pagrindinė" : "") + ")" : dal ? " (dalis nepasirinkta)" : daug && x.id === s.pagrindine ? " (pagrindinė)" : "") +
        (x.itraukta ? "" : " (neįtraukta į intervalą)") + ": " +
        (x.ok ? eurRodyk(x.suma) + " be PVM" + (e.length ? "; " + esc(e.join("; ")) : "") + "; perskaičiuota " + eurRodyk(x.perskaiciuota) : "suma neįrašyta") + "</li>"; });
    if (dal) {
      s.dalys.forEach(function (x) {
        kaip.push("<li>" + esc(dalPav(x)) + ": " + (x.taskas != null ? eurRodyk(x.taskas) + " + rezervas " + eurRodyk(x.rezervas) + " + pasirinkimo galimybės " + eurRodyk(x.pasirinkimai) + " = " + eurRodyk(x.apskaiciuota)
          : "pagrindinė bazė nepasirinkta arba jos suma neįrašyta") + "</li>");
      });
      if (s.apskaiciuota) kaip.push("<li>Apskaičiuota visų dalių vertė: " + s.dalys.map(function (x) { return eurRodyk(x.apskaiciuota); }).join(" + ") +
        (s.pasirinkimaiBeDaliu ? " + " + eurRodyk(s.pasirinkimaiBeDaliu) + " (pasirinkimo galimybės be dalies)" : "") + " = " + eurRodyk(s.apskaiciuota) + "</li>");
    } else if (s.taskas != null) {
      kaip.push("<li>Rezervas: " + eurRodyk(s.taskas) + " x " + String(s.rezervoProc).replace(".", ",") + " % = " + eurRodyk(s.rezervas) + (L.rezervas.priezastis ? " (" + esc(L.rezervas.priezastis) + ")" : "") + "</li>");
      kaip.push("<li>Pasirinkimo galimybės: " + (L.pasirinkimai.length ? L.pasirinkimai.map(function (p) { return esc(p.apibudinimas || "?") + " " + eurRodyk(p.suma); }).join("; ") : "nėra") + "</li>");
      kaip.push("<li>Apskaičiuota vertė: " + eurRodyk(s.taskas) + " + " + eurRodyk(s.rezervas) + " + " + eurRodyk(s.pasirinkimai) + " = " + eurRodyk(s.apskaiciuota) + "</li>");
    }
    h += '<details class="vp-kaip" id="vpKaip"><summary>Kaip skaičiuota</summary><ol>' + kaip.join("") + "</ol></details>";
    var buvoAtverta = $("vpKaip") && $("vpKaip").open;
    $("vpRezultatas").innerHTML = h;
    if (buvoAtverta) $("vpKaip").open = true;
    // 6 skyrius
    var G = L.galutine, gal = G.verte > 0, nk = V.nuokrypis(L, s);
    $("vpNaudotiApsk").disabled = !s.apskaiciuota;
    $("vpNaudotiApsk").textContent = dal ? (s.apskaiciuota ? "Naudoti apskaičiuotas dalių vertes (iš viso " + eurRodyk(s.apskaiciuota) + ")" : "Naudoti apskaičiuotas dalių vertes")
      : s.apskaiciuota ? "Naudoti apskaičiuotą (" + eurRodyk(s.apskaiciuota) + ")" : "Naudoti apskaičiuotą";
    if (dal) {
      s.dalys.forEach(function (x) { var el = $("vpGal-" + x.id + "-apsk"); if (el) el.textContent = "Apskaičiuota: " + (x.apskaiciuota ? eurRodyk(x.apskaiciuota) : "-"); });
      if ($("vpGalViso")) $("vpGalViso").textContent = G.verte > 0 ? "Visų dalių numatoma vertė: " + eurRodyk(G.verte) : "Įrašykite kiekvienos dalies vertę - visa vertė yra jų suma.";
    }
    var rodyti = !!(nk && (nk.reikia || G.priezastis));
    $("vpNuokrypisLaukas").hidden = !rodyti;
    var nt = nk && nk.reikia ? V.nuokrypioTekstas(nk) : "";
    $("vpNuokrypisInfo").textContent = !nk ? "" : nt ? nt.charAt(0).toUpperCase() + nt.slice(1) + " - priežastis privaloma (riba " + Math.round(V.NUOKRYPIS * 100) + " %" + (dal ? " visai vertei ir kiekvienai daliai" : "") + ")." :
      "Numatoma vertė nuo apskaičiuotos skiriasi " + V.proc(nk.skirtumas, true) + ".";
    $("vpUzfiksuoti").disabled = !!(tr.length || !gal || G.patvirtinta);
    var pt = $("vpPatvirtinimas");
    if (G.patvirtinta && gal) pt.innerHTML = '<span class="vp-patvirtinta">Užfiksuota ' + esc(V.data(G.patvirtinta)) + ": " + eurRodyk(G.verte) + " be PVM.</span>" +
      (s.apskaiciuota && Math.abs(G.verte - s.apskaiciuota) >= 0.01 ? " Nuo apskaičiuotos skiriasi " + esc(V.proc(G.verte / s.apskaiciuota - 1, true)) + "." : "");
    else pt.textContent = tr.length ? "Užfiksuoti galima, kai skaičiavimas baigtas." : gal ? "Vertė įrašyta, bet dar neužfiksuota." : "Įrašykite vertę arba spauskite „Naudoti apskaičiuotą“.";
    $("vpWord").disabled = !!tr.length;
    var k = kortele(ID), skv = skirtumai().filter(function (x) { return x.verte; });
    $("vpIKortele").disabled = !(k && G.patvirtinta && gal && !tr.length && !skv.length);
    $("vpIKortele").textContent = k && k.verte > 0 && G.patvirtinta && Math.abs(k.verte - G.verte) >= 0.01 ? "Pakeisti kortelės vertę (" + eurRodyk(k.verte) + " į " + eurRodyk(G.verte) + ")" : "Įrašyti vertę į kortelę";
    $("vpIKorteleKodel").textContent = k && G.patvirtinta && skv.length ? "Vertės į kortelę įrašyti negalima: lape ir kortelėje skiriasi " + skv.map(function (x) { return x.pav; }).join(", ") + " (žr. 1 skyrių)." :
      k && dal && !$("vpIKortele").disabled ? "Kartu į kortelę įrašomos ir " + s.dalys.length + " dalių vertės." : "";
    return s;
  }
  /* „?“ prie pirkimo rūšies: ką ji reiškia praktiškai (GP_VERTES.rusiesPrasme) ir palyginimas su ankstesne sutartimi */
  function rusiesPaaiskinimas(rb, pr) {
    var P = global.GP_PAAISKINIMAS;
    if (!P) return "";
    var t = "<p><b>" + esc(rb.pav.charAt(0).toUpperCase() + rb.pav.slice(1)) + ".</b> " + pr.map(esc).join(" ") + "</p>" +
      (rb.ankstesne ? "" : "<p>Įrašius ankstesnės sutarties vertę (lubas) prie bazės „Ankstesnės sutarties laimėjusio pasiūlymo kaina“, parodoma, ar pirkimo rūšis keičiasi lyginant su ankstesne sutartimi.</p>");
    return P.html({ id: "vpPa-rusis", etikete: "Ką reiškia pirkimo rūšis", turinys: t });
  }
  function langas(et, v) { return '<div class="vp-rez-langas"><span class="vp-et">' + esc(et) + "</span><b>" + esc(v) + "</b></div>"; }

  /* ---------------------------------------------------------------- pakeitimai */
  /* Užfiksuota vertė nuimama, kai pakeista vertė, apskaičiuota suma, taikomas įstatymas ar objekto rūšis (ribos) */
  function pakeista(galutine) {
    var s = V.skaiciuok(L), G = L.galutine, P = L.pirkimas;
    if (G.patvirtinta && (galutine || (s.apskaiciuota || null) !== (G.apskaiciuota || null) || (G.rezimas && G.rezimas !== P.rezimas) || (G.objektas && G.objektas !== P.objektas))) {
      G.patvirtinta = "";
      B.rodyk($("vpVeiksmuBusena"), { tipas: "nezinoma", tekstas: "Skaičiavimas ar vertė pakeisti po užfiksavimo - užfiksuokite vertę iš naujo." });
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
    if (!r.ok) { B.rodyk($("vpSaugykla"), { tipas: "klaida", tekstas: global.GP_SAUGYKLA.pranesimas(r.r, "Vertės pagrindimo lapas") }); return false; }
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
      if (f === "rodiklis") { x.reiksmes = {}; x.paskutinis = ""; x.gauta = ""; x.gautaIki = ""; x.klaida = ""; x.pokyciai = {}; x.iki = ""; x.saltinis = ""; L = V.forma(L); pieskDedamasias(); fokusuok(el.id); }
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
    var c = $("vpDedamosios"), el = c.querySelector(".vp-ded-dem"), lt = V.rodikliuLaikotarpiai(L);
    var t = lt.skiriasi ? V.pastabos(L).filter(function (x) { return /^Rodiklių paskutiniai/.test(x); })[0] || "" : "";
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
        if (e.klaidos[f]) { klaidu++; NETINKAMI[pq + j + "-" + f] = { tekstas: e.klaidos[f].tekstas, klaida: e.klaidos[f].klaida, pav: V.IKL_PAV[f] + " " + (j + 1) }; }
      });
      if (e.nezinomas) nez++;
      else if (e.laukai.indexOf("ikainis") >= 0 && e.ikainis == null && !e.klaidos.ikainis && (x.pav || x.kiekis != null)) tusciu++;
    });
    var t = "Įklijuota " + ideta.length + " eil. (nuo " + (j0 + 1) + " eilutės)." +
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
      if (!k) { B.rodyk(bs, { tipas: "klaida", tekstas: "Pasirinkite kortelę, kuriai priskirti lapą." }); $("vpPriskirtiKortele").focus(); return null; }
      if (LAPAI[kid] && !V.arTuscias(LAPAI[kid])) {
        B.rodyk(bs, { tipas: "klaida", tekstas: "Kortelė „" + kortelesPav(k) + "“ jau turi vertės pagrindimo lapą (išsaugotas " + V.data(LAPAI[kid].atnaujinta) + "). Šis lapas nepriskirtas, kad nė vienas nebūtų perrašytas: atverkite kortelės lapą sąraše arba pasirinkite kitą kortelę." });
        return null;
      }
      if (rasymas) issaugok();
      var senas = ID, buvo = L;
      L = V.priskirk(L, k); ID = kid;
      if (!issaugok()) { L = buvo; ID = senas; B.rodyk(bs, { tipas: "klaida", tekstas: "Lapo priskirti nepavyko - jis liko be kortelės." }); return null; }
      var r = V.salink(senas, { saugykla: saugykla() });
      delete LAPAI[senas];
      NETINKAMI = {}; IKLIJUOTA = {};
      pieskSarasa(); pieskVisa(); B.slepk(bs);
      var sk = skirtumai();
      B.rodyk($("vpVeiksmuBusena"), { tipas: r.ok ? "gerai" : "klaida", tekstas: "Lapas priskirtas kortelei „" + kortelesPav(k) + "“; kortelės duomenys papildė tuščius laukus" +
        (sk.length ? ", skirtumai parodyti 1 skyriuje" : "") + "." + (r.ok ? "" : " Lapo be kortelės kopijos ištrinti nepavyko - ji liko sąraše.") });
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
      B.rodyk($("vpVeiksmuBusena"), { tipas: "gerai", tekstas: "Vertė užfiksuota ir išsaugota šioje naršyklėje" + (kortele(ID) ? " - ją galite įrašyti į kortelę." : ".") });
      $("vpWord").focus();
    },
    vpWord: function () { return word(); },
    vpIKortele: function () { return iKortele(); },
    vpIsvalyti: function (el) {
      var lv = V.laisvas(ID);
      if (Date.now() - valymas > 5000) { valymas = Date.now(); el.textContent = lv ? "Tikrai ištrinti šį lapą? Spauskite dar kartą" : "Tikrai išvalyti šį lapą? Spauskite dar kartą"; setTimeout(function () { el.textContent = isvalymoTekstas(); }, 5000); return; }
      valymas = 0;
      if (lv) {   // lapas be kortelės ištrinamas (kitaip jų sąrašas tik ilgėtų)
        if (rasymas) { clearTimeout(rasymas); rasymas = null; }
        var r = SAUG_KLAIDA ? { ok: false } : V.salink(ID, { saugykla: saugykla() });
        if (!r.ok) { B.rodyk($("vpVeiksmuBusena"), { tipas: "klaida", tekstas: "Lapo ištrinti nepavyko - " + (r.r ? global.GP_SAUGYKLA.pranesimas(r.r, "Vertės pagrindimo lapai") : "įrašas neperskaitomas.") }); return; }
        delete LAPAI[ID];
        ikelk(V.naujasLaisvas());
        B.rodyk($("vpVeiksmuBusena"), { tipas: "gerai", tekstas: "Lapas ištrintas. Atvertas naujas lapas be kortelės." });
        fokusuok("vpKortele");
        return;
      }
      el.textContent = isvalymoTekstas();
      var k = kortele(ID);
      NETINKAMI = {}; IKLIJUOTA = {};
      L = V.tuscias({ kortele: k ? ID : "", pirkimas: k ? V.isKorteles(k) : {} });
      if (k) V.papildykDalis(L, k);
      pieskVisa(); issaugok();
      B.rodyk($("vpVeiksmuBusena"), { tipas: "gerai", tekstas: "Lapas išvalytas." });
      fokusuok("vpPav");
    }
  };
  /* Pašalinus eilutę ar kainą, netinkamų laukų žymos (id su eilės numeriu) nebeatitiktų - išmetamos to sąrašo žymos */
  function pamirskNetinkamus(prefiksas) { Object.keys(NETINKAMI).forEach(function (id) { if (id.indexOf(prefiksas) === 0) delete NETINKAMI[id]; }); }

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
          .map(function (d) { return V.rodiklioEtikete(d.rodiklis) + " - iki " + V.menuoTekstu(d.paskutinis); })
          .filter(function (x, i, a) { return a.indexOf(x) === i; }).join("; ").replace(/\.?$/, "."); }
    }).then(function (rez) {
      if (!rez || !rez.ok) return rez;
      var g = rez.reiksme.L.indeksas.dedamosios;
      L.indeksas.dedamosios.forEach(function (d) {
        var n = g.filter(function (x) { return x.id === d.id; })[0];
        if (n && n.rodiklis === d.rodiklis) { d.reiksmes = n.reiksmes; d.paskutinis = n.paskutinis; d.gauta = n.gauta; d.gautaIki = n.gautaIki; d.klaida = n.klaida; }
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
    return E ? E.failoVardas({ numeris: L.pirkimas.numeris || (k && k.numeris), dokumentas: "Vertes-skaiciavimas", pavadinimas: L.pirkimas.pavadinimas, pletinys: "docx" }) : "Vertes-skaiciavimas.docx";
  }
  function word() {
    var vardas = failoVardas();
    return B.vykdyk($("vpVeiksmuBusena"), { tipas: "eiga", tekstas: "Rengiamas Word priedas", kartoti: function () { word(); },
      veiksmas: function () { return biblioteka().then(function () { return V.docx(V.dokumentas(L)); }); },
      sekme: function () { return "Atsisiųsta: " + vardas + (L.galutine.patvirtinta ? "." : " (vertė dar neužfiksuota - dokumente taip ir parašyta)."); }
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
      B.rodyk($("vpVeiksmuBusena"), { tipas: "klaida", tekstas: global.GP_SAUGYKLA.pranesimas(r.r, "Pirkimo kortelė") || ("Įrašyti nepavyko: " + (r.r && r.r.klaida || "")) });
      return r;
    }
    for (var i = 0; i < KORTELES.length; i++) if (KORTELES[i].id === ID) KORTELES[i] = r.kortele;
    korteleInfo(); pieskRezultata();
    B.rodyk($("vpVeiksmuBusena"), { tipas: "gerai", tekstas: "Įrašyta į kortelę „" + (k.pavadinimas || k.numeris || "") + "“: " + eurRodyk(L.galutine.verte) +
      (r.buvo > 0 && Math.abs(r.buvo - L.galutine.verte) >= 0.01 ? " (buvo " + eurRodyk(r.buvo) + ")" : "") + (L.dalys.length ? " ir " + L.dalys.length + " dalių vertės" : "") +
      ". Šaltinis ir skaičiavimo santrauka matomi kortelės istorijoje." });
    return r;
  }

  /* ---------------------------------------------------------------- paleidimas */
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
    if (L.kortele && !kortele(L.kortele)) B.rodyk($("vpKorteleKlaida"), { tipas: "klaida", tekstas: "Šio lapo kortelės šioje naršyklėje nebėra (archyvuota ar ištrinta) - vertės į ją įrašyti negalima." });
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
        "<b>Pasirinkite pirkimo kortelę</b> arba lapą be kortelės ir įrašykite pirkimo duomenis: vykdytoją, įstatymą, objekto rūšį ir visą sutarties trukmę su pratęsimais. Lapų be kortelės gali būti keli - vėliau lapą galima priskirti kortelei.",
        "<b>Įrašykite bazę</b> su šaltiniu: ankstesnio laimėjusio pasiūlymo kainą, faktines išlaidas, kiekius ir įkainius, rinkos konsultacijos kainas ar įkainius ir kiekį, sąmatą. Jei apimtis keičiasi ar bazė - kito objekto sutartis, pažymėkite tai prie bazės. Sąvokos paaiškintos prie „?“.",
        "<b>Kainų pokytis</b> - pasirinkite rodiklį (vartotojų, paslaugų, gamintojų kainos, darbo užmokestis, statybos sąnaudos) ir gaukite reikšmes; kitą rodiklį įrašykite ranka su šaltiniu.",
        "<b>Rezervas</b> - įrašykite procentus ir priežastį, pridėkite pasirinkimo galimybes.",
        "<b>Užfiksuokite vertę</b>, atsisiųskite Word priedą ir įrašykite vertę į kortelę."
      ],
      noteTitle: "Kaip skaičiuojama",
      note: "Skaičiuoja <b>jūsų naršyklė</b>: dirbtinis intelektas nenaudojamas, lapas niekur nesiunčiamas ir saugomas tik šioje naršyklėje. Gaunant indeksų reikšmes į Oficialiosios statistikos portalą siunčiamas tik rinkinio kodas ir laikotarpis. Kainų pokytis skaičiuojamas iki paskutinio paskelbto mėnesio (ar jūsų nurodytos datos) - prognozių nėra. Bazes, svorius, rezervą ir galutinę vertę pasirenka žmogus; kai vertė nuo apskaičiuotos skiriasi daugiau nei " + Math.round(V.NUOKRYPIS * 100) + " % ar lemia kitą pirkimo rūšį, nurodoma priežastis."
    } }
  });

  pradek();
  global.GP_VERTES_UI = { lapas: function () { return L; }, id: function () { return ID; }, ikelk: ikelk, issaugok: issaugok, pieskVisa: pieskVisa,
    gaukIndeksus: gaukIndeksus, word: word, iKortele: iKortele, korteles: korteles, netinkami: function () { return NETINKAMI; }, trukumai: function () { return visiTrukumai(V.skaiciuok(L)); },
    lapai: function () { return LAPAI; }, priskirk: function () { return VEIKSMAI.vpPriskirti(); } };
})(typeof window !== "undefined" ? window : this);
