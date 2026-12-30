/* ============================================================================
 * G-Procure  PP-plan/poreikiu-forma.js   (window.GP_POREIKIU_FORMA)
 *
 * Padalinio puslapis poreikiai.html (2026-12-30): forma iš nuorodos (#f=) arba failo, pirkimų taisymas, nauji pirkimai, „Nebereikia“,
 * atsakymo nuoroda plano rengėjui. Duomenys ir taisyklės - poreikiu-nuoroda.js. Nieko nesaugo ir nesiunčia: laišką siunčia žmogus.
 * ========================================================================== */
(function (global) {
  "use strict";
  var N = global.GP_POREIKIU_NUORODA, F = null, E = [], NR = 0, REZ = null;
  function $(id) { return document.getElementById(id); }
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
  function eur(v) { return global.GP_MONEY.formatEUR(v) + " Eur"; }
  function kiek(n, v, d, g) { var x = n % 10, s = n % 100; return n + " " + (x === 1 && s !== 11 ? v : x >= 2 && (s < 10 || s >= 20) ? d : g); }
  function pirk(n) { return kiek(n, "pirkimas", "pirkimai", "pirkimų"); }
  function rodyk(k, v) { return v == null || v === "" ? "nenurodyta" : k === "verte" ? eur(v) : String(v); }

  /* ---------- įkėlimas ---------- */
  async function ikelk(tekstas) {
    var R = await N.isskaityk(tekstas), r = R.filter(function (x) { return x.obj; })[0] || R[0];
    var f = !r ? { klaida: "formos nuorodos nerasta" } : r.klaida ? r : N.formosForma(r.obj);
    if (f.klaida) { F = null; pradinis(f.klaida); return false; }
    F = f; REZ = null; NR = 0;
    E = f.irasai.map(function (x) { return { nr: x.nr, pid: x.pid, grazinta: x.grazinta, pastaba: x.pastaba, buvo: x.laukai, t: tekstai(x.laukai), nebereikia: false, atverta: x.grazinta, u: ++NR }; });
    E.sort(function (a, b) { return b.grazinta - a.grazinta; });
    if (!E.length) E.push(nauja());
    piesk(); global.GP_DARBAS.atskaita();
    return true;
  }
  function tekstai(l) { var o = {}; N.LAUKAI.forEach(function (k) { o[k] = l[k] == null ? "" : k === "verte" ? String(l[k]).replace(".", ",") : String(l[k]); }); return o; }
  function nauja() { return { nr: "", pid: "", buvo: {}, t: tekstai({}), nebereikia: false, atverta: true, u: ++NR }; }
  function pradinis(klaida) {
    $("pfTurinys").innerHTML = '<section class="pf-kort"><h2>Atverkite formą</h2>' + (klaida ? '<p class="pf-pran klaida" role="alert">Formos atverti nepavyko: ' + esc(klaida) + ".</p>" : "")
      + '<p>Atverkite nuorodą, kurią gavote iš pirkimų plano rengėjo, arba įklijuokite ją čia.</p><label for="pfNuoroda">Formos nuoroda arba visas laiškas</label><textarea id="pfNuoroda" rows="3" spellcheck="false" data-darbas-ne></textarea>'
      + '<div class="pf-mygt"><button type="button" class="pf-btn" data-veiksmas="pfAtverti">Atverti formą</button><button type="button" class="pf-btn antr" data-veiksmas="pfRinktis">Pasirinkti gautą failą</button></div>'
      + '<input type="file" id="pfFailas" accept=".json,.txt" hidden aria-label="Gautas formos failas" data-veiksmas-change="pfFailas" data-darbas-ne></section>';
  }

  /* ---------- reikšmės ir klaidos ---------- */
  function sveikas(t) { t = t.trim(); return /^\d{1,4}$/.test(t) && +t > 0 ? +t : null; }
  function reiksmes(e) {
    var o = {}; N.LAUKAI.forEach(function (k) { var t = e.t[k].trim(); if (t) o[k] = k === "verte" ? global.GP_MONEY.sumaLauke(t) : k === "trukme" ? sveikas(t) : t.replace(/\s+/g, " "); });
    return o;
  }
  function tuscia(e) { return !e.pid && N.LAUKAI.every(function (k) { return !e.t[k].trim(); }); }
  function klaidos(e) {
    var k = {}; if (e.nebereikia || tuscia(e)) return k;
    if (!e.pid && !e.t.objektas.trim()) k.objektas = "Įrašykite, ką reikia nupirkti.";
    if (e.t.verte.trim() && !(global.GP_MONEY.sumaLauke(e.t.verte) > 0)) k.verte = "Įrašykite vieną sumą skaičiais, pvz., 12 500.";
    if (e.t.trukme.trim() && !sveikas(e.t.trukme)) k.trukme = "Įrašykite sveiką mėnesių skaičių, pvz., 24.";
    return k;
  }
  function skirtumai(e) { return e.pid && !e.nebereikia ? N.pakeisti({ buvo: e.buvo, laukai: reiksmes(e) }) : []; }

  /* ---------- rodymas ---------- */
  function laukas(e, k, o) {
    var id = "pf-" + e.u + "-" + k, v = esc(e.t[k]), b = ' id="' + id + '" data-u="' + e.u + '" data-l="' + k + '" data-veiksmas-input="pfLaukas" aria-describedby="' + id + '-p"', s; o = o || {};
    if (o.sar) s = "<select" + b + '><option value="">- pasirinkite -</option>' + o.sar.map(function (x) { return "<option" + (x === e.t[k] ? " selected" : "") + ">" + esc(x) + "</option>"; }).join("") + "</select>";
    else if (o.ilgas) s = "<textarea" + b + ' rows="2" maxlength="' + N.ILGIS[k] + '">' + v + "</textarea>";
    else s = "<input" + b + ' type="' + (o.tipas || "text") + '" value="' + v + '" autocomplete="off"' + (N.ILGIS[k] ? ' maxlength="' + N.ILGIS[k] + '"' : "") + (o.pvz ? ' placeholder="pvz., ' + esc(o.pvz) + '"' : "") + (o.mode ? ' inputmode="' + o.mode + '"' : "") + ">";
    return '<div class="pf-l' + (o.platus ? " platus" : "") + '"><label for="' + id + '">' + N.PAV[k] + "</label>" + s + '<p class="pf-uz" id="' + id + '-p"></p></div>';
  }
  function ketvirciai(e) {
    var a = ["I", "II", "III", "IV"].map(function (x) { return F.metai + " m. " + x + " ketv."; });
    if (e.t.ketvirtis && a.indexOf(e.t.ketvirtis) < 0) a.unshift(e.t.ketvirtis);
    return a;
  }
  function kortele(e) {
    var pap = ["bvpz", "trukme", "iniciatorius", "pastabos"].some(function (k) { return e.t[k]; });
    return '<li><details class="pf-pirk" id="pf-' + e.u + '" data-u="' + e.u + '"' + (e.atverta ? " open" : "") + ' data-veiksmas-toggle="pfAtverta"><summary><span class="pf-pav"></span><span class="pf-zyma"></span><span class="pf-meta"></span></summary><div class="pf-vidus">'
      + (e.grazinta ? '<p class="pf-pran demesio"><strong>Prašoma patikslinti.</strong> ' + esc(e.pastaba) + "</p>" : "")
      + '<div class="pf-laukai">' + laukas(e, "objektas", { platus: true, pvz: "dviračių stovai prie mokyklos" }) + laukas(e, "rusis", { sar: N.RUSYS }) + laukas(e, "verte", { pvz: "12 500", mode: "decimal" }) + laukas(e, "ketvirtis", { sar: ketvirciai(e) }) + laukas(e, "reikiaIki", { tipas: "date" }) + "</div>"
      + '<details class="pf-daugiau"' + (pap ? " open" : "") + '><summary>Daugiau laukų</summary><div class="pf-laukai">' + laukas(e, "trukme", { pvz: "24", mode: "numeric" }) + laukas(e, "bvpz", { pvz: "39112000-0" }) + laukas(e, "iniciatorius") + laukas(e, "pastabos", { ilgas: true, platus: true }) + "</div></details>"
      + '<button type="button" class="pf-btn antr maz" data-veiksmas="pfNebereikia" data-u="' + e.u + '"></button></div></details></li>';
  }
  /* Kortelės antraštė ir užuominos atnaujinamos vietoje - rašant laukas nepraranda žymeklio */
  function busena(e) {
    var d = $("pf-" + e.u); if (!d) return;
    var r = reiksmes(e), sk = skirtumai(e), kl = klaidos(e), z = e.nebereikia ? ["Nebereikia", "pilka"] : !e.pid ? ["Naujas", "zalia"] : sk.length ? ["Pakeista", "melyna"] : e.grazinta ? ["Prašoma patikslinti", "geltona"] : null;
    d.querySelector(".pf-pav").textContent = (e.nr ? e.nr + " " : "") + (r.objektas || e.buvo.objektas || "Naujas pirkimas");
    d.querySelector(".pf-zyma").innerHTML = z ? '<span class="pf-z ' + z[1] + '">' + z[0] + "</span>" : "";
    d.querySelector(".pf-meta").textContent = [r.verte || e.buvo.verte ? eur(r.verte || e.buvo.verte) : "vertė nenurodyta", r.ketvirtis || e.buvo.ketvirtis || ""].filter(Boolean).join(" · ");
    d.classList.toggle("nebereikia", e.nebereikia);
    d.querySelector('[data-veiksmas="pfNebereikia"]').textContent = !e.pid ? "Pašalinti" : e.nebereikia ? "Vis dėlto reikia" : "Šio pirkimo nebereikia";
    N.LAUKAI.forEach(function (k) {
      var el = $("pf-" + e.u + "-" + k), p = $(el.id + "-p"), t = e.t[k].trim(), rodo = REZ === "klaidos" && kl[k];
      el.disabled = e.nebereikia; el.setAttribute("aria-invalid", rodo ? "true" : "false"); p.className = "pf-uz" + (rodo ? " klaida" : "");
      p.textContent = rodo ? kl[k] : e.nebereikia ? "" : e.pid && !t && e.buvo[k] != null ? "Buvo: " + rodyk(k, e.buvo[k]) + ". Palikus tuščią, plane ši reikšmė liks."
        : sk.indexOf(k) >= 0 ? "Buvo: " + rodyk(k, e.buvo[k]) + "." : k === "verte" ? (r.verte ? "= " + eur(r.verte) : "Visa suma eurais su galimais sutarties pratęsimais.") : k === "bvpz" ? "Jei nežinote, palikite tuščią." : "";
    });
  }
  function suvestine() {
    var n = E.filter(function (e) { return !e.pid && !tuscia(e); }).length, p = E.filter(function (e) { return skirtumai(e).length; }).length, x = E.filter(function (e) { return e.nebereikia; }).length;
    return { nauji: n, pakeisti: p, nebereikia: x, like: E.filter(function (e) { return e.pid; }).length - p - x, beVertes: E.filter(function (e) { return !e.nebereikia && !tuscia(e) && !reiksmes(e).verte && !e.buvo.verte; }).length };
  }
  function suvTekstas(s) { return [s.nauji ? "naujų: " + s.nauji : "", s.pakeisti ? "pakeistų: " + s.pakeisti : "", s.nebereikia ? "nebereikalingų: " + s.nebereikia : "", s.like ? "be pakeitimų: " + s.like : ""].filter(Boolean).join(", "); }
  function atnaujink() { E.forEach(busena); var s = suvTekstas(suvestine()); $("pfSuv").textContent = s ? "Atsakyme bus " + s + "." : ""; }
  function piesk() {
    var g = E.filter(function (e) { return e.grazinta; }).length;
    $("pfTurinys").innerHTML = (F.pavyzdys ? '<p class="pf-pran demesio"><strong>Mokomasis pavyzdys.</strong> Duomenys išgalvoti, atsakymas į planą neįkeliamas.</p>' : "")
      + '<section class="pf-kort"><h2 id="pfH" tabindex="-1">' + esc([F.org, F.padalinys].filter(Boolean).join(", ") || "Pirkimų poreikiai") + '</h2><p class="pf-ved">Pirkimų poreikiai ' + F.metai + " m. planui" + (F.iki ? ". Atsakyti prašoma iki <strong>" + esc(F.iki) + "</strong>" : "") + (F.pastas ? ". Plano rengėjas - " + esc(F.pastas) : "") + ".</p>"
      + "<ol class=\"pf-zings\"><li>Peržiūrėkite pirkimus: paspauskite tą, kurį reikia pakeisti.</li><li>Pridėkite, ko trūksta.</li><li>Paspauskite „Parengti atsakymą“ ir išsiųskite jį.</li></ol>"
      + (g ? '<p class="pf-pran demesio">Prašoma patikslinti: ' + pirk(g) + " (sąrašo pradžioje).</p>" : "") + "</section>"
      + '<section class="pf-kort"><h2>Pirkimai</h2><ul class="pf-sar" id="pfSar">' + E.map(kortele).join("") + '</ul><button type="button" class="pf-btn antr" id="pfPrideti" data-veiksmas="pfPrideti">+ Pridėti pirkimą</button></section>'
      + '<section class="pf-kort"><h2>Atsakymas</h2><div class="pf-laukai"><div class="pf-l"><label for="pfUzpilde">Kas užpildė (neprivaloma)</label><input type="text" id="pfUzpilde" maxlength="120" autocomplete="name" data-veiksmas-input="pfKita"></div><div class="pf-l platus"><label for="pfKom">Žinutė plano rengėjui (neprivaloma)</label><textarea id="pfKom" rows="2" maxlength="1000" data-veiksmas-input="pfKita"></textarea></div></div>'
      + '<p id="pfSuv" class="pf-ved"></p><button type="button" class="pf-btn" data-veiksmas="pfParengti">Parengti atsakymą</button><div id="pfRez" role="status"></div></section>';
    atnaujink();
  }
  function rask(el) { return E.filter(function (e) { return e.u === +el.dataset.u; })[0]; }
  /* Po pakeitimo anksčiau parengta nuoroda nebeatitinka formos - ji paslepiama */
  function pasikeite() { if (REZ && REZ !== "klaidos") { REZ = null; $("pfRez").innerHTML = '<p class="pf-pran">Forma pakeista - atsakymą parenkite iš naujo.</p>'; } }

  /* ---------- atsakymas ---------- */
  function laikas() { var d = new Date(), x = function (n) { return ("0" + n).slice(-2); }; return global.GP_WORKDAYS.siandien() + " " + x(d.getHours()) + ":" + x(d.getMinutes()); }
  async function parengti() {
    REZ = null;
    var bl = E.filter(function (e) { return Object.keys(klaidos(e)).length; });
    if (bl.length) {
      REZ = "klaidos"; atnaujink(); $("pfRez").innerHTML = '<p class="pf-pran klaida">Pataisykite pažymėtus laukus: ' + pirk(bl.length) + ".</p>";
      var d = $("pf-" + bl[0].u), k = Object.keys(klaidos(bl[0]))[0], el = $("pf-" + bl[0].u + "-" + k); d.open = true; if (el.closest(".pf-daugiau")) el.closest(".pf-daugiau").open = true; el.focus({ preventScroll: true }); el.scrollIntoView({ block: "center" }); return;
    }
    var s = suvestine(), v = E.filter(function (e) { return !tuscia(e); });
    if (!v.length) { REZ = "klaidos"; $("pfRez").innerHTML = '<p class="pf-pran klaida">Pirkimų nėra. Pridėkite bent vieną.</p>'; return; }
    var obj = N.atsakymoObj(F, { eil: v.map(function (e) { return { pid: e.pid, nr: e.nr, buvo: e.buvo, laukai: reiksmes(e), nebereikia: e.nebereikia }; }), uzpilde: $("pfUzpilde").value.trim(), komentaras: $("pfKom").value.trim(), laikas: laikas() });
    var n = await N.nuoroda(N.PLANAS, "a", obj), telpa = N.telpa(n), kas = F.metai + " m. pirkimų poreikiai" + (F.padalinys ? " - " + F.padalinys : "");
    var l = { tema: "Atsakymas: " + kas, tekstas: "Sveiki,\n\nsiunčiu atsakymą dėl " + F.metai + " m. pirkimų poreikių" + (F.padalinys ? " (" + F.padalinys + ")" : "") + ": " + suvTekstas(s) + ".\n\n" + (telpa ? "Atsakymo nuoroda:\n" + n : "Atsakymo failas pridėtas prie laiško. Jį galima įkelti pirkimų plano skirtuke „Derinimas“.") + "\n" };
    var mt = N.mailto(F.pastas, l);
    REZ = { nuoroda: n, laiskas: l, obj: obj };
    $("pfRez").innerHTML = '<h3 id="pfRezH" tabindex="-1">Atsakymas parengtas, bet dar neišsiųstas</h3><p>Jame ' + suvTekstas(s) + "." + (s.beVertes ? " Be vertės: " + s.beVertes + "." : "") + "</p>"
      + (telpa ? "<p>Išsiųskite laišką" + (F.pastas ? " adresu <strong>" + esc(F.pastas) + "</strong>" : " plano rengėjui") + (mt.visas ? "." : ": nukopijuokite tekstą ir įklijuokite į laišką.") + "</p>"
        : "<p>Pirkimų daug, todėl nuoroda laiške netilptų. Atsisiųskite failą ir pridėkite jį prie laiško" + (F.pastas ? " adresu <strong>" + esc(F.pastas) + "</strong>" : " plano rengėjui") + ".</p>")
      + '<div class="pf-mygt">' + (telpa ? "" : '<button type="button" class="pf-btn" data-veiksmas="pfIFaila">Atsisiųsti atsakymo failą</button>') + '<a class="pf-btn' + (telpa ? "" : " antr") + '" id="pfLaiskas" href="' + esc(mt.href) + '" data-veiksmas="pfIssiusta">Atverti laišką</a><button type="button" class="pf-btn antr" data-veiksmas="pfKopLaiska">Kopijuoti laiško tekstą</button>'
      + (telpa ? '<button type="button" class="pf-btn antr" data-veiksmas="pfKopNuoroda">Kopijuoti tik nuorodą</button>' : "") + "</div>"
      + '<p class="pf-uz">Atsakymo duomenys yra ' + (telpa ? "pačioje nuorodoje: kas ją gauna, tas juos mato" : "faile") + ". G-Procure serveriui jie nesiunčiami.</p>";
    $("pfRezH").focus();
  }
  function atsisiusk() {
    var a = document.createElement("a"), u = URL.createObjectURL(new Blob([JSON.stringify(REZ.obj)], { type: "application/json" }));
    a.href = u; a.download = global.GP_EKSPORTAS.failoVardas({ dokumentas: "Poreikiu_atsakymas", pavadinimas: [F.padalinys || F.org, F.metai, F.pavyzdys ? "pavyzdys" : ""].filter(Boolean).join(" "), pletinys: "json" });
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000); global.GP_DARBAS.atskaita();
  }
  function kopijuok(t, s) { return global.GP_KOPIJA.kopijuok(t, { sekme: s }).then(function (ok) { if (ok) global.GP_DARBAS.atskaita(); }); }

  global.GP_IVYKIAI.veiksmai({
    pfAtverti: function () { return ikelk($("pfNuoroda").value); }, pfRinktis: function () { $("pfFailas").click(); },
    pfFailas: async function (el) { var f = el.files[0]; el.value = ""; if (!f) return; if (f.size > 1e6) return pradinis("failas per didelis"); await ikelk(await f.text()); },
    pfAtverta: function (el) { var e = rask(el); if (e) e.atverta = el.open; },
    pfLaukas: function (el) { var e = rask(el); if (!e) return; e.t[el.dataset.l] = el.value; pasikeite(); atnaujink(); }, pfKita: pasikeite,
    pfPrideti: function () { var e = nauja(); E.push(e); $("pfSar").insertAdjacentHTML("beforeend", kortele(e)); pasikeite(); atnaujink(); $("pf-" + e.u + "-objektas").focus(); },
    pfNebereikia: function (el) {
      var e = rask(el); if (!e) return; pasikeite();
      if (e.pid) { e.nebereikia = !e.nebereikia; atnaujink(); return; }
      if (!tuscia(e) && !global.confirm("Pašalinti šį naują pirkimą iš formos?")) return;
      E.splice(E.indexOf(e), 1); $("pf-" + e.u).parentNode.remove(); atnaujink(); $("pfPrideti").focus();
    },
    pfParengti: parengti, pfIFaila: atsisiusk, pfIssiusta: function () { global.GP_DARBAS.atskaita(); },
    pfKopLaiska: function () { return kopijuok(REZ.laiskas.tekstas, "Laiško tekstas nukopijuotas"); }, pfKopNuoroda: function () { return kopijuok(REZ.nuoroda, "Nuoroda nukopijuota"); }
  });
  global.addEventListener("hashchange", function () { if (/^#f=/.test(global.location.hash) && (!global.GP_DARBAS.pakeista() || global.confirm("Atverti kitą formą? Šioje formoje įrašyti pakeitimai dings."))) ikelk(global.location.hash); });

  global.GProcureInfoPanel.mount({ target: "#infoPanelMount", moduleId: "pp-plan-poreikiai", content: { lt: { title: "Kas tai ir kaip naudotis",
    purpose: "Pirkimų poreikių forma metiniam pirkimų planui: nuorodą gavote iš plano rengėjo, formą užpildote čia ir atsakymą išsiunčiate el. paštu.",
    stepsTitle: "Kaip užpildyti", steps: ["<b>Peržiūrėkite pirkimus.</b> Pakeiskite, kas pasikeitė, arba pažymėkite, kad pirkimo nebereikia. Kas nepakeista, plane lieka kaip buvę.",
      "<b>Pridėkite naujus poreikius.</b> Privaloma tik nurodyti, ką reikia nupirkti, bet vertė ir laikas padės greičiau įtraukti pirkimą į planą.",
      "<b>Paspauskite „Parengti atsakymą“</b> ir išsiųskite parengtą laišką. Kol jo neišsiuntėte, plano rengėjas pakeitimų nemato."],
    noteTitle: "Duomenys", note: "Forma perskaitoma jūsų naršyklėje. Įvesti duomenys <b>niekur nesiunčiami ir nesaugomi</b>: juos gauna tik tas, kam išsiunčiate atsakymą. Uždarius puslapį neišsiųsti pakeitimai neišlieka." } } });

  global.GP_POREIKIU_FORMA = { ikelk: ikelk, rezultatas: function () { return REZ; } };
  if (/^#/.test(global.location.hash) && global.location.hash.length > 1) ikelk(global.location.href); else pradinis("");
})(window);
