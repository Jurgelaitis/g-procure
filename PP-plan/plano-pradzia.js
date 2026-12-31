/* ============================================================================
 * G-Procure  PP-plan/plano-pradzia.js   (window.GP_PLANO_PRADZIA)
 *
 * Plano pradžia trimis žingsniais ir pirmasis ekranas (2026-12-29, naudotojo tikslas - įrankis bet kuriai perkančiajai organizacijai):
 *   - tuščias planas: organizacija, taikomas įstatymas, planas; pavyzdys pagal organizacijos tipą;
 *   - yra pirkimų: plano etapai, sąrašas „Reikia jūsų sprendimo“, metų juosta pagal ketvirčius ir likučiai iki mažos vertės ribos.
 * Visi skaičiai - iš to paties skaičiavimo kaip pirkimų sąrašas ir „Ribos ir grupės“ (analizuokPlana, pirkimoPastabos): čia nieko
 * neskaičiuojama iš naujo, tik atrenkama. Grynos funkcijos: modulis perduoda duomenis, gauna HTML.
 * ========================================================================== */
(function (global) {
  "use strict";

  var ROMA = ["I", "II", "III", "IV"], RODOMA = 5, KETV_RODOMA = 6, KARTOJASI = 3;
  var IKONOS = { klaida: "✕", tikrinti: "⚠", panasus: "⧉" };

  function kiek(n, v, d, g) { var x = n % 10, s = n % 100; return n + " " + (x === 1 && s !== 11 ? v : x >= 2 && (s < 10 || s >= 20) ? d : g); }

  function sakinys(t) { return /[.!?]$/.test(t) ? t : t + "."; }
  function raktas(p, i) { return (i.beOrg ? "" : p.imone) + "|" + i.sev + "|" + (i.trumpai || i.msg); }

  /* ---- Tuščias planas ---- */
  function pradzia(o) {
    var e = o.esc, T = global.GP_PLANO_PAVYZDZIAI ? global.GP_PLANO_PAVYZDZIAI.TIPAI : [], yra = o.organizacijos.length > 0;
    var zings = function (nr, pav, atlikta, turinys) {
      return '<li class="pz' + (atlikta ? " pz--atlikta" : "") + '"><h3><span class="pz-nr" aria-hidden="true">' + (atlikta ? "✓" : nr) + "</span>" + pav + (atlikta ? '<span class="sr-only"> - atlikta</span>' : "") + "</h3>" + turinys + "</li>";
    };
    var org = yra
      ? "<p><strong>" + o.organizacijos.map(function (x) { return e(x.pav); }).join("<br>") + '</strong></p><button type="button" class="btn ghost sm" ' + (o.organizacijos.length === 1 && o.organizacijos[0].kodas ? 'data-veiksmas="orgKeisti" data-kodas="' + e(o.organizacijos[0].kodas) + '"' : 'data-veiksmas="organizacijos"') + ">Keisti</button>"
      : '<label for="pzPav">Pavadinimas</label><input type="text" id="pzPav" autocomplete="organization" placeholder="pvz., Miesto savivaldybė">'
        + '<p class="muted">EPSO-G grupės įmonė? <button type="button" class="nuor" data-veiksmas="pradziaGrupe">Rodyti grupės įmones</button></p>';
    var ist = yra
      ? "<p>" + o.organizacijos.map(function (x) { return "<strong>" + e(x.teise) + "</strong>" + (o.organizacijos.length > 1 ? " - " + e(x.pav) : ""); }).join("<br>") + "</p><p class=\"muted\">Pagal jį parenkamos vertės ribos.</p>"
      : '<fieldset class="org-fs"><legend class="sr-only">Taikomas įstatymas</legend>' + o.istatymai.map(function (x) { return '<label class="org-rad"><input type="radio" name="pzIst" value="' + x[0] + '"> ' + e(x[1]) + "</label>"; }).join("") + "</fieldset>"
        + '<div id="pzKlaida" role="alert"></div><button type="submit" class="btn">Išsaugoti ir tęsti</button>';
    var planas = '<p>Įkelkite turimą lentelę arba pradėkite nuo pirmo pirkimo.</p><div class="pradzia-btn"><button type="button" class="btn' + (yra ? "" : " secondary") + '" data-veiksmas="importas">Įkelti planą (Excel, CSV)</button>'
      + '<button type="button" class="btn secondary" data-veiksmas="tuscias">Įrašyti pirmą pirkimą</button>' + (yra ? '<button type="button" class="btn secondary" data-veiksmas="anEik">Peržiūrėti, ką skelbėte anksčiau</button>' : "") + "</div>";
    return '<form id="pzForma" class="card pz-kort" novalidate><p class="pz-iv">Parenkite metinį pirkimų planą trimis žingsniais</p>'
      + '<ol class="pz-zings">' + zings(1, "Organizacija", yra, org) + zings(2, "Taikomas įstatymas", yra, ist) + zings(3, "Planas", false, planas) + "</ol>"
      + '<div class="pz-pavyzdziai"><p id="pzPavyzdziai"><strong>Pirma norite pamatyti, kaip atrodo planas?</strong> Pasirinkite išgalvotą pavyzdį - jūsų planas lieka nepakeistas.</p><div class="ij-mygtukai" role="group" aria-labelledby="pzPavyzdziai">'
      + T.map(function (t) { return '<button type="button" class="ij-btn" data-veiksmas="pavyzdziai" data-tipas="' + t.id + '" data-gp-pavyzdys="rodyti">' + e(t.pav) + "</button>"; }).join("") + "</div></div>"
      + '<p class="muted pz-priv"><strong>Kas matys mano duomenis?</strong> Planas saugomas tik šioje naršyklėje ir niekur nesiunčiamas; kitiems jis pasiekiamas tik jūsų atsisiųstu failu (Excel, PDF) ar atsargine kopija.</p></form>';
  }

  /* ---- Sprendimai: grupių klaidos, pirkimų pastabos, panašūs pirkimai be sprendimo ----
     d: { grupes, rez: [{ p, r }], panasus, dublikatai, eur, grupesPav } - jau atrinkta pagal pasirinktą organizaciją */
  function sprendimai(d) {
    var out = [], eur = d.eur;
    d.grupes.forEach(function (g) {
      var rb = g.ribos, id = function (x) { return g.pastabos.filter(function (n) { return n.id === x; })[0]; }, t = [];
      if (id("mv_dalys")) t.push("Mažos vertės būdu planuojama " + eur(g.mvSum) + ", o leidžiama mažiau kaip " + eur(rb.maza) + ".");
      if (id("s_dalis_virs")) t.push("Grupės vertė " + eur(g.verte) + " - tarptautinio pirkimo lygio: supaprastintai galima pirkti tik dalis, mažesnes kaip " + eur(rb.dalis) + ".");
      if (id("isimtys_virs")) t.push("Supaprastintų ir mažos vertės dalių - " + eur(g.isimtys) + ", o leidžiama iki " + eur(g.isimtysRiba) + ".");
      var sp = id("gali_specialiosios");
      if (sp) t.push("Pagal BVPŽ kodą gali būti socialinės ar kitos specialiosios paslaugos - joms tarptautinio pirkimo riba " + eur(sp.riba) + ". Patvirtinkite pirkimo formoje.");
      if (!t.length) return;
      out.push({ lygis: g.busena === "klaida" ? "klaida" : "tikrinti", pav: d.grupesPav(g), txt: t.join(" "), verte: g.verte, mygt: g.busena === "klaida" ? "Spręsti" : "Patikrinti", veiksmas: "rodytiGrupe", grupe: g.id });
    });
    var bendros = {}, liko = [], kartojasi = {};
    d.rez.forEach(function (x) {
      var spG = x.r.grupe && x.r.grupe.pastabos.some(function (n) { return n.id === "gali_specialiosios"; });
      // Grupės klaida „supaprastintai perkama per didelė dalis“ jau įvardija šį pirkimą - ta pati būdo pastaba nekartojama
      var virs = x.r.grupe && x.r.grupe.pastabos.some(function (n) { return n.id === "s_dalis_virs" && n.items.some(function (i) { return i.id === x.p.id; }); });
      var iss = x.r.iss.filter(function (i) { return i.sev !== "info" && i.sritis !== "grupe" && i.sritis !== "dublikatai" && !(spG && i.specialiosios) && !(virs && i.budoVerte); });
      // Grupės pastabos be klaidos (pvz., darbų objektas nenurodytas) - viena eilute visiems pirkimams, kuriuos jos liečia
      x.r.iss.forEach(function (i) {
        if (i.sev !== "warn" || i.specialiosios || i.sritis !== "grupe") return;
        var k = x.p.imone + "|" + (i.trumpai || i.msg);
        (bendros[k] = bendros[k] || { i: i, ps: [] }).ps.push(x.p);
      });
      iss.forEach(function (i) { var k = raktas(x.p, i); (kartojasi[k] = kartojasi[k] || { i: i, ps: [] }).ps.push(x.p); });
      liko.push({ p: x.p, iss: iss });
    });
    /* Ta pati pastaba prie daug pirkimų (pvz., nenurodyta organizacija) - viena eilute, ne po vieną kiekvienam (2026-12-31) */
    var bendra = function (k) { var b = kartojasi[k]; return b.ps.length >= (b.i.beOrg ? 2 : KARTOJASI); };
    liko.forEach(function (x) {
      var iss = x.iss.filter(function (i) { return !bendra(raktas(x.p, i)); });
      if (!iss.length) return;
      var pr = iss.filter(function (i) { return i.sev === "err"; })[0] || iss[0];
      out.push({ lygis: pr.sev === "err" ? "klaida" : "tikrinti", pav: x.p.objektas || x.p.nr || "Pirkimas be pavadinimo", txt: sakinys(pr.trumpai || pr.msg) + (iss.length > 1 ? " Dar pastabų: " + (iss.length - 1) + "." : ""),
        verte: x.p.verte || 0, mygt: "Taisyti", veiksmas: "taisyti", id: x.p.id });
    });
    var kartu = function (ps) { return ps.map(function (p) { return p.objektas || p.nr || "be pavadinimo"; }).slice(0, 3).join("; ") + (ps.length > 3 ? " ir dar " + (ps.length - 3) : ""); };
    var verte = function (ps) { return ps.reduce(function (a, p) { return a + (p.verte || 0); }, 0); };
    Object.keys(kartojasi).filter(bendra).forEach(function (k) {
      var b = kartojasi[k], org = b.i.beOrg && d.viena;
      out.push({ lygis: b.i.sev === "err" ? "klaida" : "tikrinti", pav: kiek(b.ps.length, "pirkimas", "pirkimai", "pirkimų") + ": " + kartu(b.ps), txt: sakinys(b.i.trumpai || b.i.msg), verte: verte(b.ps),
        mygt: org ? "Priskirti: " + d.viena : "Rodyti", veiksmas: org ? "priskirtiOrg" : "filtras", sritis: org ? null : b.i.sritis });
    });
    Object.keys(bendros).forEach(function (k) {
      var b = bendros[k], vienas = b.ps.length === 1;
      out.push({ lygis: "tikrinti", pav: kartu(b.ps), txt: sakinys(b.i.trumpai || b.i.msg) + " " + (b.i.ka || ""), verte: verte(b.ps), mygt: vienas ? "Taisyti" : "Rodyti", veiksmas: vienas ? "taisyti" : "filtras", id: vienas ? b.ps[0].id : null, sritis: vienas ? null : "grupe" });
    });
    d.dublikatai.forEach(function (g) {
      out.push({ lygis: "tikrinti", pav: kartu(g.items), txt: "Galimi dublikatai: patikrinkite, ar tai ne tas pats poreikis, įrašytas kelis kartus.", verte: verte(g.items), mygt: "Rodyti", veiksmas: "filtras", sritis: "dublikatai" });
    });
    d.panasus.forEach(function (g) {
      out.push({ lygis: "panasus", pav: "Panašūs pirkimai: " + kartu(g.items), txt: kiek(g.items.length, "pirkimas", "pirkimai", "pirkimų") + ", kartu " + eur(g.verte) + ". Nuspręskite, ar pirkti kartu.",
        verte: g.verte, mygt: "Palyginti", veiksmas: "skirtukas", tab: "centralization" });
    });
    var eile = { klaida: 0, tikrinti: 1, panasus: 2 };
    return out.sort(function (a, b) { return eile[a.lygis] - eile[b.lygis] || b.verte - a.verte; });
  }

  /* ---- Likučiai iki mažos vertės ribos: grupės, kuriose planuojama mažos vertės pirkimų ---- */
  function likuciai(grupes) {
    return grupes.filter(function (g) { return !g.nereguliarus && g.mvSum > 0; }).map(function (g) {
      var naudojama = g.lygis === "mv" ? g.verte : g.mvSum, maza = g.ribos.maza;
      return { g: g, naudojama: naudojama, riba: maza, dalis: naudojama / maza, liko: Math.round((maza - naudojama) * 100) / 100 };
    }).sort(function (a, b) { return b.dalis - a.dalis; });
  }

  /* ---- Metai: pirkimai pagal pradžios ketvirtį ---- */
  function ketvirciai(procs, metai, kada) {
    var k = [[], [], [], []], be = [], kiti = 0;
    procs.forEach(function (p) {
      var x = kada(p);
      if (!x || !x.metai || !x.ketvirtis) { be.push(p); return; }
      if (x.metai !== metai) { kiti++; return; }
      k[x.ketvirtis - 1].push(p);
    });
    k.forEach(function (a) { a.sort(function (x, y) { return (y.verte || 0) - (x.verte || 0); }); });
    return { k: k, be: be, kiti: kiti };
  }

  /* „iki kovo 15 dienos“ - iš teisės registro teksto, ne iš šio failo; neradus - be datos */
  function suvestinesTerminas(tekstas, metai) {
    var m = /iki kovo (\d{1,2}) dienos/.exec(tekstas || "");
    return m ? metai + "-03-" + ("0" + m[1]).slice(-2) : null;
  }

  function ekranas(o) {
    var e = o.esc, eur = o.eur, sp = o.sprendimai, vis = !!o.visi;
    var kl = sp.length, term = o.terminas, d = term ? Math.round((new Date(term + "T00:00:00") - new Date(o.siandien + "T00:00:00")) / 86400000) : null;
    var et = function (nr, pav, txt, b, akt) { return '<li class="et et--' + b + '"' + (akt ? ' aria-current="step"' : "") + '><span class="et-nr" aria-hidden="true">' + (b === "atlikta" ? "✓" : nr) + '</span><div><strong>' + pav + "</strong><span>" + txt + "</span></div></li>"; };
    var h = '<section class="card pe-virsus" aria-labelledby="peAntr"><div class="pe-antr"><h3 id="peAntr">' + e(o.metai + " m. pirkimų planas") + '</h3><span class="muted">' + e(o.apimtis) + '</span></div><ol class="pe-etapai" aria-label="Plano etapai">'
      + et(1, "Poreikiai", e(kiek(o.procs.length, "pirkimas", "pirkimai", "pirkimų") + ", " + eur(o.suma)), "atlikta")
      + et(2, "Patikra", kl ? "reikia sprendimų: " + kl : "pastabų nėra", kl ? "dabar" : "atlikta", !!kl)
      + et(3, "Derinimas", '<button type="button" class="nuor" data-veiksmas="skirtukas" data-tab="derinimas">' + (o.suderinta ? "Suderinta " + o.suderinta + " iš " + o.procs.length : "Poreikiai ir derinimas") + "</button>", o.suderinta === o.procs.length ? "atlikta" : kl ? "laukia" : "dabar", !kl && o.suderinta !== o.procs.length)
      + et(4, "CVP IS suvestinė", term ? "iki " + term + (d > 0 ? ", liko " + kiek(d, "diena", "dienos", "dienų") : d === 0 ? ", šiandien" : ", terminas praėjo") : "failas - „Eksportuoti“", "laukia") + "</ol></section>";

    var rod = vis ? sp : sp.slice(0, RODOMA);
    h += '<div class="pe-du"><section class="card" aria-labelledby="peSpr"><h3 id="peSpr" tabindex="-1">Reikia jūsų sprendimo' + (kl ? ' <span class="pe-sk">' + kl + "</span>" : "") + "</h3>"
      + (kl ? '<ul class="pe-spr">' + rod.map(function (x) {
        return '<li class="' + x.lygis + '"><span class="pe-ik" aria-hidden="true">' + IKONOS[x.lygis] + '</span><div><strong>' + e(x.pav) + "</strong><p>" + e(x.txt) + '</p></div><button type="button" class="btn secondary sm" data-veiksmas="' + x.veiksmas + '"'
          + (x.grupe ? ' data-grupe="' + e(x.grupe) + '"' : "") + (x.id ? ' data-id="' + e(x.id) + '"' : "") + (x.sritis ? ' data-sritis="' + x.sritis + '"' : "") + (x.tab ? ' data-tab="' + x.tab + '"' : "") + ' aria-label="' + e(x.mygt + " - " + x.pav) + '">' + e(x.mygt) + "</button></li>";
      }).join("") + "</ul>" + (kl > RODOMA ? '<button type="button" class="btn ghost sm" data-veiksmas="visiSprendimai" aria-expanded="' + vis + '">' + (vis ? "Rodyti tik pirmus " + RODOMA : "Rodyti visus (" + kl + ")") + "</button>" : "")
        : '<p class="muted">Įrankis pastabų, dėl kurių reikėtų spręsti, nerado.</p>') + "</section>";

    var lk = o.likuciai.slice(0, 6);
    h += '<section class="card" aria-labelledby="peLik"><h3 id="peLik">Kiek liko iki mažos vertės ribos</h3>'
      + (lk.length ? '<p class="muted">To paties tipo pirkimų grupės, kuriose planuojami mažos vertės pirkimai</p><ul class="pe-lik">' + lk.map(function (x) {
        var virs = x.liko <= 0, b = virs ? "klaida" : x.dalis >= 0.85 ? "tikrinti" : "";
        return '<li><button type="button" class="pe-lik-b" data-veiksmas="rodytiGrupe" data-grupe="' + e(x.g.id) + '"><span>' + e(o.grupesPav(x.g)) + (o.kelios ? ' <span class="muted">' + e(o.imone(x.g.imone)) + "</span>" : "") + '</span><b class="' + b + '">'
          + (virs ? (x.liko < 0 ? "viršyta " + eur(-x.liko) : "riba pasiekta") : "mažiau kaip " + eur(x.liko)) + '</b></button><div class="juosta ' + b + '" aria-hidden="true"><i style="width:' + Math.min(100, Math.round(x.dalis * 100)) + '%"></i></div></li>';
      }).join("") + '</ul><button type="button" class="btn ghost sm" data-veiksmas="skirtukas" data-tab="ribos">Visos grupės ir ribos</button>'
        : '<p class="muted">Mažos vertės pirkimų, priskirtų to paties tipo grupei, plane nėra.</p>') + "</section></div>";

    var K = o.ketvirciai;
    h += '<section class="card" aria-labelledby="peMet"><div class="pe-antr"><h3 id="peMet">Metai vienu žvilgsniu</h3><span class="pe-leg"><i class="mv"></i>Mažos vertės <i class="s"></i>Supaprastinti <i class="t"></i>Tarptautiniai <i class="kt"></i>Kiti</span></div>'
      + '<p class="muted">Pagal pirkimo pradžią (pirkimo, inicijavimo ar sutarties datą); spalva - pasirinktas pirkimo būdas</p><div class="pe-ketv">' + K.k.map(function (a, i) {
        var s = a.reduce(function (x, p) { return x + (p.verte || 0); }, 0);
        return '<div class="pe-k"><h4>' + ROMA[i] + ' ketv. <span>' + (a.length ? e(kiek(a.length, "pirkimas", "pirkimai", "pirkimų") + ", " + eur(s)) : "pirkimų nėra") + "</span></h4>" + (a.length ? "<ul>" + a.slice(0, KETV_RODOMA).map(function (p) {
          var kt = o.kategorija(p);
          return '<li><button type="button" class="pe-p ' + (kt === "mv" || kt === "s" || kt === "t" ? kt : "kt") + '" data-veiksmas="atvertiSarase" data-id="' + e(p.id) + '"><span>' + e(p.objektas || p.nr || "be pavadinimo") + "</span><b>" + eur(p.verte || 0) + "</b></button></li>";
        }).join("") + "</ul>" + (a.length > KETV_RODOMA ? '<p class="muted">ir dar ' + (a.length - KETV_RODOMA) + "</p>" : "") : "") + "</div>";
      }).join("") + "</div>"
      + (K.be.length || K.kiti ? '<p class="muted" style="margin:10px 0 0">' + [K.be.length ? "Be datos: " + K.be.length : "", K.kiti ? "Kitų metų pirkimų: " + K.kiti : ""].filter(Boolean).join(" · ") + "</p>" : "") + "</section>";
    return h;
  }

  global.GP_PLANO_PRADZIA = { pradzia: pradzia, sprendimai: sprendimai, likuciai: likuciai, ketvirciai: ketvirciai, suvestinesTerminas: suvestinesTerminas, ekranas: ekranas, kiek: kiek };
})(typeof window !== "undefined" ? window : this);
