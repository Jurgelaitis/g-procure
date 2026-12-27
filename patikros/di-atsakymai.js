/* Netikri DI atsakymai su įterptu svetimu HTML (2026-12-27; patikros/testai.html).
   DI skaito svetimus dokumentus (tiekėjo pasiūlymą, rinkos dalyvio atsakymą, viešą pirkimo paketą), todėl jo atsakyme gali atsirasti bet koks
   tekstas, tarp jų ir HTML. Įrankis jį turi parodyti tekstu. Čia kiekvienas DI naudojantis įrankis paleidžiamas tikrais veiksmais, serverio
   atsakymas pakeičiamas netikru fetch lygyje (shared/ai-proxy.js ir įrankio skaitytuvai - tikri), ir žiūrima, ar puslapyje neatsirado elemento.
   Du būdai: „tekstai“ - užterštos laisvo teksto reikšmės, struktūra tinkama, todėl atsakymas priimamas ir turi būti matomas; „viskas“ - užterštos
   ir sąrašo reikšmės, numeriai, id (įrankis tokį atsakymą gali atmesti - tada matomumo nereikalaujama).
   Kiekviena užduotis turi savo žymą, todėl matoma, kurios atsakymas pasiekė puslapį. Į serverį ir į DI niekas nesikreipia.
   Nauja DI funkcija (shared/di-funkcijos.js) be scenarijaus čia - testas krenta. */
(function () {
  "use strict";
  const zyma = id => "class=zzx>" + id + "<";
  const blogas = id => "Zq\"'><i " + zyma(id) + "/i>";
  const DOK = blogas("dok");                                                 // dokumento tekste ir citatose - kad citata būtų rasta dokumente
  const lik = s => ({ __lik: s });                                           // „tekstai“ būdu neteršiama reikšmė
  const SARASO = /^(id|nr|status|busena|rusis|kind|type|objectType|category|severity|sev|action|reqId|tema|confidence|number|valiuta|vienetas|unit|declaredUnit|basis|indicator|reiksme|kodas|patikimumas|legalRef|ref|dalyviai|ikainis_tekstas|valueText|cpv|additionalCpv|value|options|suggestedAnswers)$/;
  const CITATA = /^(citata|quote)$/;

  function terk(v, id, budas, raktas) {
    if (typeof v === "string") return CITATA.test(raktas || "") ? v + DOK : budas === "tekstai" && SARASO.test(raktas || "") ? v : v + blogas(id);
    if (Array.isArray(v)) return v.map(x => terk(x, id, budas, raktas));
    if (v && typeof v === "object") {
      if ("__lik" in v) return budas === "tekstai" ? v.__lik : v.__lik + blogas(id);
      const o = {}; Object.keys(v).forEach(k => { o[k] = terk(v[k], id, budas, k); }); return o;
    }
    return v;
  }

  const lauk = ms => new Promise(r => setTimeout(r, ms));
  function kol(f, ka, ms) {
    return new Promise((res, rej) => { const t0 = Date.now(); (function l() { let v; try { v = f(); } catch (e) { v = false; } if (v) return res(v);
      if (Date.now() - t0 > (ms || 8000)) return rej(new Error("nesulaukta: " + ka)); setTimeout(l, 25); })(); });
  }

  /* PDF be teksto sluoksnio („skenuotas“) */
  function tusciasPdf(w, vardas) {
    const obj = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>", "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << >> >>", "<< /Length 0 >>\nstream\n\nendstream"];
    let t = "%PDF-1.4\n"; const poz = [];
    obj.forEach((o, i) => { poz.push(t.length); t += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; });
    const x = t.length;
    t += "xref\n0 5\n0000000000 65535 f \n" + poz.map(q => String(q).padStart(10, "0") + " 00000 n \n").join("") + "trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n" + x + "\n%%EOF\n";
    return new w.File([t], vardas, { type: "application/pdf" });
  }
  const txt = (w, vardas, tekstas) => new w.File([tekstas], vardas, { type: "text/plain" });

  function ivesk(w, id, v) {
    const e = w.document.getElementById(id); if (!e) throw new Error("nėra lauko #" + id);
    e.value = v; e.dispatchEvent(new w.Event("input", { bubbles: true })); e.dispatchEvent(new w.Event("change", { bubbles: true }));
  }
  function radijas(w, vardas, v) {
    const r = w.document.querySelector("input[name=" + vardas + '][value="' + v + '"]'); if (!r) throw new Error("nėra pasirinkimo " + vardas + "=" + v);
    r.checked = true; r.dispatchEvent(new w.Event("change", { bubbles: true }));
  }

  /* Pirkimo sąlygų 1 žingsnio privalomi klausimai, kurių scenarijus neatsako */
  function atsakyk1(w) {
    for (const [v, r] of [["apimtis", "kaina"], ["energ", "taip"], ["nzia", "ne"]]) if (!w.document.querySelector("input[name=" + v + "]:checked") && w.document.querySelector("input[name=" + v + '][value="' + r + '"]')) radijas(w, v, r);
  }

  /* Netikras serveris. ats: { užduotis: atsakymas arba f(duomenys) }; tekstas - ne JSON užduotims */
  function netikras(w, ats, budas, kviesta) {
    const tikras = w.fetch.bind(w);
    const ok = kunas => new w.Response(JSON.stringify(kunas), { status: 200, headers: { "Content-Type": "application/json" } });
    w.fetch = async (url, o) => {
      const a = String((url && url.url) || url);
      if (/\/api\/uzduotis$/.test(a)) {
        const b = JSON.parse(o.body); kviesta.push(b.uzduotis);
        let r = ats[b.uzduotis];
        if (r === undefined) throw new Error("testas neturi atsakymo užduočiai " + b.uzduotis);
        if (typeof r === "function") r = r(b.duomenys, budas);
        r = terk(r, b.uzduotis, budas);
        return ok({ content: [{ type: "text", text: typeof r === "string" ? r : JSON.stringify(r) }], stop_reason: "end_turn" });
      }
      if (/\/api\/vpt\?/.test(a)) return ok({ count: 1, data: [{ dok_sut_obj_pav: "Galios transformatorius" + DOK, dok_sut_verte: 90000, dok_sudarymo_data: "2026-05-01" }] });
      if (new URL(a, w.location.href).origin === w.location.origin) return tikras(url, o);
      throw new TypeError("testai be tinklo: " + a.slice(0, 80));
    };
  }

  const TS = ["Pirkimo objektas - galios transformatorius.", "Įranga turi atitikti ISO 9001 standartą.", "Garantija - 5 metai."];
  const TS_UZT = TS.map(s => s + DOK).join("\n");

  /* { pav, url, atsakymai, eiga(w, d, X), tikLauke: užduotys, kurių atsakymas rodomas tik formos lauke }; X.zingsnis(pav, f) - veiksmas ir patikra po jo; X.kol - laukimas; X.budas */
  const SCENARIJAI = [
    { pav: "Techninė specifikacija: rengimas, kaina, rinka, tikrinimas ir taisymas", url: "../PP-ts/TS_Asistentas.html",
      atsakymai: {
        "pp-ts.klausimai": { questions: [{ id: "q1", question: "Kiek vienetų?", category: "techniniai", critical: true, hint: "Užuomina", suggestedAnswers: ["Vienas"] }], cvpisSearchKeywords: ["transformatorius"] },
        "pp-ts.karkasas": { title: "Specifikacija", sectionTitles: [{ number: "1", title: "Bendrosios nuostatos" }, { number: "2", title: "Techniniai reikalavimai" }], evaluationCriteria: [{ name: "Kaina", weight: 100, description: "k" }],
          keyElements: { cpv: "31170000-8", additionalCpv: ["31171000-5"], standards: ["ISO 9001"], warranty: "5 metai" }, recommendations: ["Rekomendacija"] },
        "pp-ts.skyrius": lik("1.1. Įranga turi atitikti ISO 9001 standartą.\n\n1.2. Kitas punktas " + blogas("pp-ts.skyrius") + "\n\n| Rodiklis | Reikšmė |\n|---|---|\n| Galia " + blogas("pp-ts.skyrius") + " | 5 |"),
        "pp-ts.kaina": { estimate: { central: 100000, min: 80000, max: 120000, perUnit: 100000, confidence: "medium" }, rationale: "Pagrindimas", sources: [{ title: "Šaltinis", description: "Aprašymas" }],
          priceFactors: { increase: ["Didina"], decrease: ["Mažina"] }, marketRisks: ["Rizika"] },
        "pp-ts.rinka": { competitionLevel: "medium", estimatedBidders: "3-5", marketSize: "Dydis", marketConcentration: "Telkinys", topSuppliers: [{ name: "Tiekėjas", country: "LT", type: "manufacturer", notes: "Pastaba" }],
          majorManufacturers: [{ name: "Gamintojas", country: "LT", speciality: "Sritis" }], trends: ["Tendencija"], risks: ["Rizika"], recommendations: ["Rekomendacija"] },
        "pp-ts.auditas": { summary: "Santrauka", strengths: ["Stiprybė"], actionPlan: [{ step: "Žingsnis", action: "Veiksmas", priority: "high" }, "Veiksmas"], issues: [
          { title: "Pastaba", description: "Aprašymas", severity: "critical", category: "technical", quote: "Įranga turi atitikti ISO 9001 standartą.", recommendation: "Siūlymas", alternative: "Kitas tekstas", legalRef: "" },
          { title: "Kita", description: "Aprašymas", severity: "major", category: "other", quote: "Tokio sakinio nėra.", recommendation: "Siūlymas", alternative: "", legalRef: "ne straipsnis" }] },
        "pp-ts.taisymas": lik("1.1. Pataisytas punktas " + blogas("pp-ts.taisymas"))
      },
      eiga: async (w, d, X) => {
        const M = s => w.eval(s), laikas = w.setTimeout;
        w.setTimeout = (f, ms, ...a) => laikas.call(w, f, 0, ...a);          // pauzės tarp užklausų - be laukimo
        await X.zingsnis("klausimai", async () => {
          M("App.startNewGeneration()"); w.GP_NS_DI.nustatyk("ne"); d.getElementById("genTitle").value = "Galios transformatorių"; d.getElementById("genType").value = "goods";
          M("App.budoNaudok('technologija')"); await M("App.startGeneration()");
        });
        await X.zingsnis("specifikacija, kaina ir rinka", async () => { await M("App.runFullGeneration()"); M("App.goToStep(4)"); });
        await X.zingsnis("galutinė peržiūra", async () => { M("App.goToStep(5)"); M("App.renderFinalPreview()"); });
        await X.zingsnis("tikrinimas", async () => {
          d.getElementById("specText").value = TS_UZT; d.getElementById("specText").dispatchEvent(new w.Event("input", { bubbles: true }));
          await M("App.runAnalysis()"); });
        await X.zingsnis("taisymas pagal pastabas", async () => { await M("App.applyAnalysisRecommendations()"); });
      } },
    { pav: "Techninė specifikacija: rinkos konsultacija ir pastabų apibendrinimas", url: "../PP-ts/TS_Asistentas.html",
      atsakymai: {
        "pp-ts.rk-klausimai": { klausimai: [{ tema: "terminai", klausimas: "Ar 5 metų garantija įprasta rinkoje?", pagrindas: "Pagrindas", citata: "Garantija - 5 metai." }] },
        "pp-ts.rk-apibendrinimas": { temos: [{ tema: "objektas", apibendrinimas: "Siūloma leisti lygiaverčius standartus.", pastabos: [{ tekstas: "Leisti lygiaverčius", dalyviai: ["A"], citata: "Siūlome leisti lygiaverčius standartus." }], atsakymo_juodrastis: "Bus atsižvelgta." }] }
      },
      eiga: async (w, d, X) => {
        const M = s => w.eval(s);
        await X.zingsnis("klausimai rinkai", async () => {
          M("App.rkNaujas()"); d.querySelector('.tab-btn[data-tab="konsultacija"]').click();
          Object.entries({ rkPav: "Galios transformatorių pirkimas", rkTipas: "prekes", rkBudas: "T-AK", rkMetai: "2027", rkKetvirtis: "I", rkTekstas: TS_UZT }).forEach(([k, v]) => { d.getElementById(k).value = v; });
          M("App.rkTekstoPokytis()"); M("App.rkPradek()"); await M("App.rkSiulykDI()"); M("App.rkZingsnis(2)");
        });
        await X.zingsnis("klausimyno peržiūra", async () => { M("App.rkZingsnis(3)"); });
        await X.zingsnis("atsakymų apibendrinimas", async () => {
          M("App.rkZingsnis(4)");
          w.__f = [txt(w, "alfa.txt", "Siūlome leisti lygiaverčius standartus." + DOK)]; await M("App.rkSvFailai(window.__f)");
          const S = M("App.rkBusena()").sv; if (!S.pastabos.length) throw new Error("rinkos dalyvio atsakymas neįkeltas");
          S.pastabos.forEach(p => { M(`App.rkSvTema('${p.id}', 'objektas')`); M(`App.rkSvBusena('${p.id}', 'nagrineta')`); M(`App.rkSvKonf('${p.id}', false)`); });
          await M("App.rkSvDI()"); });
      } },
    { pav: "Kvalifikacija: duomenys iš specifikacijos, klausimai, reikalavimai, patikra ir vertimas", url: "../PP-qual/PP-QUAL.html", tikLauke: ["pp-qual.vertimas"],
      atsakymai: {
        "pp-qual.kontekstas": { name: "Transformatorių priežiūra", objectType: "Paslaugos", value: 200000, duration: "24 mėn.", desc: "Aprašymas", description: "Aprašymas", extra: "Kita" },
        "pp-qual.klausimai": [{ id: "k1", question: "Ar reikia atestato?", type: "text", hint: "Užuomina" }, { id: "k2", question: "Kuris?", type: "choice", options: [lik("Pirmas"), "Antras" + blogas("pp-qual.klausimai")], hint: "h" }],
        "pp-qual.generavimas": [{ category: "C", text: "Tiekėjas turi panašios patirties.", evidence: "Sutarčių sąrašas", rationale: "Pagrindimas", warning: "Įspėjimas" }, { category: "X", text: "Kitas reikalavimas", evidence: "e", rationale: "r" }],
        "pp-qual.isskyrimas": [{ category: "C", text: "Tiekėjas turi panašios patirties.", evidence: "Sutarčių sąrašas", rationale: "Pagrindimas", warning: "Įspėjimas" }],
        "pp-qual.auditas": d => [{ reqId: lik((String(d.reikalavimai).match(/\[([^\]]+)\]/) || [])[1] || "r"), sev: "high", title: "Pastaba", body: "Aprašymas", ref: "ne straipsnis", action: "replace", proposedText: "Pasiūlymas", fix: "Taisymas" },
          { reqId: "visuma", sev: "med", title: "Bendra", body: "Aprašymas", ref: "", action: "review", proposedText: "", fix: "Taisymas" }],
        "pp-qual.vertimas": d => JSON.parse(d.irasai).map(x => ({ id: lik(x.id), text_en: "The supplier has similar experience.", evidence_en: x.evidence ? "List of contracts" : "" }))
      },
      eiga: async (w, d, X) => {
        const M = s => w.eval(s);
        await X.zingsnis("duomenys iš specifikacijos", async () => { M("PPQ.entry = 'upload'; PPQ.step = 1"); w.switchView("wizard"); M("renderWizard()"); d.getElementById("ts-paste").value = TS_UZT; await w.extractContextFromTs(); });
        await X.zingsnis("klausimai", async () => {
          M("Object.assign(PPQ.procurement, { name: PPQ.procurement.name || 'Bandymas', value: 200000, objectType: 'Paslaugos' })");
          await w.generateQuestions(); M("PPQ.step = 2; renderWizard()"); });
        for (const n of [3, 4]) await X.zingsnis("reikalavimai, " + n + " žingsnis", async () => { if (n === 3) await w.generateRequirements(); M("PPQ.step = " + n + "; renderWizard()"); });
        await X.zingsnis("patikra", async () => { await w.runFullAudit(); });
        await X.zingsnis("vertimas ir dokumentas", async () => { await w.ensureEnTranslations(); M("PPQ.exportLang = 'lten'; PPQ.step = 5; renderWizard()"); });
        await X.zingsnis("dokumento skirtukas", async () => { w.switchView("export"); });
        await X.zingsnis("įklijuoti reikalavimai", async () => { M("PPQ.requirements = []"); w.switchView("audit"); M("renderAuditInput()"); d.getElementById("a-paste").value = "1. Tiekėjas turi panašios patirties." + DOK; await w.startAudit(); });
      } },
    { pav: "Pirkimo sąlygos: paraiška, skenuotas dokumentas, lentelės ir laukų vertimai", url: "../PP-salygos/PP-SALYGOS.html",
      atsakymai: {
        "pp-salygos.paraiska": { status: "ok", laukai: { pirkimo_pavadinimas: { reiksme: "Transformatorių priežiūros" + blogas("pp-salygos.paraiska"), citata: "Pavadinimas" }, pavadinimas: { reiksme: "Transformatorių priežiūros" + blogas("pp-salygos.paraiska"), citata: "Pavadinimas" },
          pirkimo_budas: { reiksme: "atviras konkursas" + blogas("pp-salygos.paraiska"), citata: "Būdas" }, numatoma_verte: { reiksme: "100 000", citata: "Vertė 100 000" }, objekto_tipas: { reiksme: "paslaugos", citata: "Paslaugos" }, nacionalinis_saugumas: { reiksme: "nenustatyta", citata: null },
          dpa: { reiksme: "ne", citata: "Ne" }, es_lesos: { reiksme: "taip", citata: "Taip" }, projekto_nr: { reiksme: "N-1" + blogas("pp-salygos.paraiska"), citata: "N-1" }, projekto_pavadinimas: { reiksme: "Projektas" + blogas("pp-salygos.paraiska"), citata: "Projektas" }, energetikos_projektas: { reiksme: "ne", citata: "Ne" },
          tipo_kandidatai: ["paslaugos"], bvpz_kodai: { reiksme: ["50532000-3"], citata: "50532000-3" },
          dalys: { reiksme: "skaidomas", skaicius: 2, pavadinimai: ["Pirma", "Antra"], citata: "Dalys: 2" } }, pastabos: "Pastabos" },
        "pp-salygos.skenuotas": { status: "ok", elementai: [{ p: lik("KVALIFIKACIJOS REIKALAVIMAI") }, { lentele: [[lik("Eil. Nr."), lik("Reikalavimai"), lik("Pateikiami dokumentai")],
          [lik("1."), "Tiekėjas turi turėti teisę verstis elektros įrenginių įrengimo veikla.", "Atestato kopija."], [lik("2."), "Tiekėjas per paskutinius 5 metus turi būti įvykdęs bent 1 panašią sutartį.", "Sutarčių sąrašas."]] }], pastabos: "Pastabos" },
        "pp-salygos.lenteles-vertimas": d => { const l = JSON.parse(d.lentele), en = a => a.map(t => String(t).trim() ? "Requirement" : ""); const o = { eilutes: l.eilutes.map(e => ({ nr: e.nr, reikalavimas: en(e.reikalavimas), dokumentai: en(e.dokumentai) })) };
          if (l.antrastes) o.antrastes = en(l.antrastes); if (l.neVisa) o.neVisa = en(l.neVisa); return o; },
        "pp-salygos.pavadinimas-en": "Power transformers",
        "pp-salygos.dalies-pavadinimas-en": "Third part",
        "pp-salygos.lauko-vertimas-en": "30 (thirty) days"
      },
      eiga: async (w, d, X) => {
        const M = s => w.eval(s);
        await X.kol(() => w.GP_PATAREJAS && w.GP_DOK && d.querySelector("#budas option"), "įrankis");
        await X.zingsnis("paraiška", async () => { await w.pzAnalizuoti(tusciasPdf(w, "Paraiška.pdf")); });
        radijas(w, "nacsaug", "ne"); radijas(w, "kalba", "LT_EN"); radijas(w, "tipas", "darbai"); ivesk(w, "budas", "T-AK");
        await X.zingsnis("pavadinimo vertimas", async () => { ivesk(w, "pavadinimas", "Galios transformatorių priežiūros"); await w.pavENsiulyk(); });
        await X.zingsnis("skenuotas dokumentas", async () => {
          M("DI_LEIDIMAS = 'taip'"); await w.dkPridek([tusciasPdf(w, "Kvalifikacijos reikalavimai.pdf")]);
          await X.kol(() => M("DK.failai[0].sken") === "atlikta", "skenuotas dokumentas perskaitytas"); });
        await X.zingsnis("2 žingsnis", async () => { w.__K = null; atsakyk1(w); if (!(await w.iStep2())) throw new Error("2 žingsnis neatvertas: " + w.eval("z1Butini().map(x => x.id).join()")); });
        await X.zingsnis("lentelės vertimas", async () => {
          (await X.kol(() => d.querySelector('[data-kvl="versti"]'), "lentelės vertimo mygtukas", 3000)).click();
          await X.kol(() => M("(KVL.lentele || KVL.M || {}).vertimas") || /Vertimas paruoštas|Išversta/.test(d.body.textContent), "lentelės vertimas"); await lauk(150); });
        await X.zingsnis("dalies ir lauko vertimas", async () => {
          // pirkimas skaidomas į 3 dalis: DI vertimo mygtukas - nuo trečios dalies
          const g = Object.entries(w.__K.grupes).find(([, x]) => x.nariai.some(n => /pirkimo objektas i dalis neskaidomas/.test(n.raktas)));
          M("DALYS_KLAUSTI = true"); w.klausimynas(); w.pasirinkGrupe(g[0], g[1].nariai.find(n => !/neskaidomas/.test(n.raktas) && /skaidomas/.test(n.raktas)).raktas);
          Object.entries(w.__K.tuscios).forEach(([k, q]) => { if (q.lk && q.lk.tipas === "daliu-skaicius") w.uAtsArr("B_" + k, 0, "3"); });
          w.klausimynas();
          M("ATS['DALYS'] = [{ lt: 'Trečioji dalis', en: '' }]; ATS['BANDYMAS_LT'] = '30 (trisdešimt) dienų'"); w.klausimynas();
          const dm = d.querySelector('[data-veiksmas="dalisEnAI"]'); if (!dm) throw new Error("nėra dalies pavadinimo vertimo mygtuko");
          await w.dalisEnAI(dm, Number(dm.dataset.k));
          // tikras klausimas su EN pora, jei toks yra; kitaip - pats veiksmas
          const b = d.querySelector('[data-veiksmas="enPoraAI"]');
          if (b) { const masyvas = b.dataset.masyvas === "1"; M("ATS")[b.dataset.lt] = masyvas ? ["30 (trisdešimt) dienų"] : "30 (trisdešimt) dienų"; await w.enPoraAI(b, b.dataset.lt, b.dataset.en, masyvas); }
          else await w.enPoraAI(d.createElement("button"), "BANDYMAS_LT", "BANDYMAS_EN", false); });
      } },
    { pav: "Pirkimo sąlygos: siūlomi atsakymai iš rengėjo dokumentų", url: "../PP-salygos/PP-SALYGOS.html",
      atsakymai: { "pp-salygos.atsakymai": null },
      eiga: async (w, d, X) => {
        const M = s => w.eval(s);
        await X.kol(() => w.GP_PATAREJAS && w.GP_DOK && d.querySelector("#budas option"), "įrankis");
        radijas(w, "nacsaug", "ne"); radijas(w, "kalba", "LT"); radijas(w, "tipas", "darbai"); ivesk(w, "budas", "T-SD"); ivesk(w, "pavadinimas", "Skirstyklos rekonstrukcijos");
        const CIT = "Numatoma objekto apžiūra 2026-10-15 ir kiti pasirengimo darbai";
        // Atsakoma į visus klausimus, kurių DI klausiama: pirmas variantas arba tekstas
        X.atsakymai["pp-salygos.atsakymai"] = () => ({ atsakymai: w.patarejoKlausimai(w.__K).map(q => ({ id: lik(String(q.id)), atsakymas: q.variantai && q.variantai.length ? lik("1") : { tekstas: "Atsakymas" },
          saltinis: lik("S1"), citata: CIT, pagrindimas: "Pagrindimas" })), pastabos: "Pastabos" });
        await X.zingsnis("2 žingsnis", async () => { w.__K = null; atsakyk1(w); if (!(await w.iStep2())) throw new Error("2 žingsnis neatvertas: " + w.eval("z1Butini().map(x => x.id).join()")); });
        await X.zingsnis("siūlomi atsakymai", async () => {
          await w.aiPridek([txt(w, "Techninė specifikacija.txt", "1. " + CIT + DOK + "\n\n2. Pirkimo objektas - skirstyklos rekonstrukcijos darbai.")]);
          d.getElementById("aiGauti").click(); await X.kol(() => M("AI.analize"), "siūlomi atsakymai"); });
      } },
    { pav: "Pirkimo grafikas: pavadinimas anglų kalba", url: "../PP-graphs/Litgrid_Pirkimu_grafiku_generatorius.html",
      atsakymai: { "pp-graphs.en-pavadinimas": "Power transformers" },
      eiga: async (w, d, X) => {
        await X.zingsnis("vertimas ir peržiūra", async () => {
          w.eval("els.pavadinimas.value = 'Galios transformatorių pirkimas'"); w.eval("state.methodCode = 'T-AK'; state.previewLang = 'en'"); await w.eval("enPavVersk(true)"); w.eval("refreshPreview()"); });
      } },
    { pav: "Derybos: skenuoto pasiūlymo skaitymas", url: "../PP-negotiation/EPSO-G_Derybu_Pasirengimo_Irankis.html",
      atsakymai: { "pp-negotiation.pasiulymas": { status: "ok", valiuta: "EUR", kainos_su_pvm: false, tiekejas: { pavadinimas: "UAB Alfa", kodas: "123456789", citata: "Tiekėjas: UAB Alfa", puslapis: 1 },
        pozicijos: [{ pavadinimas: "Kabelis", vienetas: "m", kiekis: 100, ikainis: 24.5, ikainis_tekstas: "24,50", suma: 2450, puslapis: 1 }, { pavadinimas: "Mova", vienetas: "vnt.", kiekis: 10, ikainis: 280, ikainis_tekstas: "28", suma: 2800, puslapis: 2 }],
        viso_be_pvm: { reiksme: 5250, citata: "Iš viso be PVM: 5 250,00 Eur", puslapis: 2 }, viso_su_pvm: null, pastabos: "Pastabos" } },
      eiga: async (w, d, X) => {
        await X.zingsnis("pasiūlymo skaitymas", async () => {
          await w.GP_PDF_DARBININKAS.ikelk();
          w.eval("APP.state = defaultState(); APP.state.project.name = 'Pastotė'; APP.state.suppliers = [{ id: 'a1', name: 'Alfa', code: '123456789' }]; render.all()"); w.go("suppliers");
          await w.masinisImportas([tusciasPdf(w, "alfa.pdf")]);
          d.querySelector('[data-imp-di-skaityti="0"]').click();
          await X.kol(() => d.querySelector('[data-imp-kortele="0"][data-di]') || /nepavyko/i.test((d.querySelector('[data-imp-di-busena="0"]') || {}).textContent || ""), "DI pasiūlymo kortelė"); await lauk(60); });
        await X.zingsnis("priimtas pasiūlymas", async () => {
          const c = d.querySelector('[data-imp-kortele="0"] [data-imp-pasirinktas]'); if (!c) return; c.click();
          const b = [...c.closest("dialog, .modal, [role=dialog], body").querySelectorAll("button")].find(x => /^(Importuoti|Priimti|Įkelti|Perkelti)/.test(x.textContent.trim())); if (b) b.click(); await lauk(150);
          ["positions", "offers", "analysis"].forEach(v => { try { w.go(v); } catch (e) {} }); await lauk(60); });
      } },
    { pav: "Anglies pėdsakas: reikšmė iš gamintojo deklaracijos (EPD) įrankyje", url: "../PP-carbon/index.html",
      atsakymai: { "pp-carbon.epd": null },
      eiga: async (w, d, X) => {
        for (const [kas, a] of EPD) await X.zingsnis(kas, async () => {
          X.atsakymai["pp-carbon.epd"] = a; d.querySelectorAll("#epdResult").forEach(e => { e.innerHTML = ""; });
          w.openEpdModal("substationEquipment.breaker"); w.__t = EPD_TEKSTAS;
          w.eval("_epdCtx.pdfBase64 = 'JVBERi0xLjQ='; _epdCtx.fileName = 'epd.pdf'; _epdCtx.tekstoPazadas = Promise.resolve(window.__t);");
          w.analyzeEpd(); await X.kol(() => d.querySelector("#epdResult .epd-card"), "EPD rezultatas"); });
      } },
    { pav: "Anglies pėdsakas: viešas EPD puslapis tiekėjui", url: "../PP-carbon/epd.html?lang=lt",
      atsakymai: { "pp-carbon.epd": null },
      eiga: async (w, d, X) => {
        for (const [kas, a] of EPD) await X.zingsnis(kas, async () => {
          X.atsakymai["pp-carbon.epd"] = a; w._pdfBase64 = "JVBERi0xLjQK"; w._pdfTekstas = Promise.resolve(EPD_TEKSTAS);
          d.getElementById("prodName").value = "Jungtuvas"; d.getElementById("unit").selectedIndex = 1; await w.analyze(); });
      } },
    { pav: "Tiekėjams: klausimas apie pirkimą ir kontrolinis sąrašas", url: "../PP-tiekejams/index.html",
      atsakymai: { "pp-tiekejams.atsakymas": null, "pp-tiekejams.kontrolinis": null },
      eiga: async (w, d, X) => {
        const P = w.__PPT, S = P.S;
        await X.zingsnis("dokumentai", async () => {
          await P.onFiles([txt(w, "Specialiosios pirkimo sąlygos.txt", "SPECIALIOSIOS PIRKIMO SĄLYGOS\n\nPasiūlymų pateikimo terminas: 2027-02-07 14:00." + DOK + "\n\nTiekėjas turi pateikti atestato kopiją." + DOK)]);
          await X.kol(() => S.idx, "dokumentų paieška"); w.GP_NS_DI.nustatyk("ne"); });
        const fr = Object.values(S.chunksById)[0], salt = t => [{ id: lik(fr.id), citata: "Tiekėjas turi pateikti atestato kopiją.", teiginys: t }], C2 = { id: lik(fr.id), citata: "Pasiūlymų pateikimo terminas: 2027-02-07 14:00.", teiginys: "Terminas" };
        const qa = o => Object.assign({ status: "atsakyta", trumpas: "Reikia atestato.", reiksme: lik("Reikšmė" + blogas("pp-tiekejams.atsakymas")), veiksmai: ["Pateikite"], salygos: ["Sąlyga"], saltiniai: salt("Teiginys").concat([C2]), konfliktai: [], patikimumas: "aukstas",
          patikimumo_paaiskinimas: "Paaiškinimas", ispejimai: ["Įspėjimas"], klausimas_cvpis: "Klausimas" }, o);
        for (const [kas, a] of [["atsakymas", qa()], ["prieštaravimas dokumentuose", qa({ status: "konfliktas", konfliktai: [{ tema: lik("Tema" + blogas("pp-tiekejams.atsakymas")), variantai: salt("Vienas").concat([C2]) }] })], ["šaltinio nėra", qa({ status: "nera_saltinio", saltiniai: [] })]])
          await X.zingsnis(kas, async () => { X.atsakymai["pp-tiekejams.atsakymas"] = a; d.getElementById("askInput").value = "Ar reikia atestato kopijos?"; await P.klausk(); });
        await X.zingsnis("kontrolinis sąrašas", async () => {
          X.atsakymai["pp-tiekejams.kontrolinis"] = () => ({ punktai: P.chkSarasas().filter(p => !p.kilme).map((p, i) => ({ id: lik(p.id), busena: ["privaloma", "patikslinti", "nerasta"][i % 3], santrauka: "Santrauka", pastaba: "Pastaba", saltiniai: i % 3 ? [] : salt("t") })), ispejimai: ["Įspėjimas"] });
          await P.kontrolinis(); });
        await X.zingsnis("anglų kalba", async () => { w.setLang("en"); });
      } },
    { pav: "Teisės stebėsena: įrašo juodraštis administravimo puslapyje", url: "../PP-teise/admin.html?saugykla=testine", tikLauke: ["pp-teise.juodrastis"],
      atsakymai: { "pp-teise.juodrastis": { santrauka: "Santrauka", kasPasikeite: "Pakeitimas", veiksmas: "Veiksmas", pavadinimas: "Pavadinimas" } },
      eiga: async (w, d, X) => {
        await X.zingsnis("juodraštis", async () => {
          (await X.kol(() => d.getElementById("naujas"), "forma")).click(); d.getElementById("f_istrauka").value = "1 straipsnis. Pakeitimas."; d.getElementById("aiJuodrastis").click();
          await X.kol(() => /gpb--(gerai|klaida)/.test(d.getElementById("aiBusena").className), "juodraštis"); });
      } }
  ];
  const EPD_TEKSTAS = "Declared unit: 1 vnt" + DOK + "\nGWP-total, net kg CO2 -eq 9.96E+01" + DOK + "\nGWP-total, gross kg CO2 -eq 1.29E+02" + DOK;
  const EPD_B = { unit: "kg CO2e", declaredUnit: "1 vnt", indicator: "GWP-total", basis: "net", page: 3, standard: "EN 15804", validUntil: "2030-01-01", notes: "Pastaba" };
  const E = "pp-carbon.epd";
  const EPD = [
    ["reikšmė rasta", Object.assign({ status: "found", value: 99.6, quote: "GWP-total, net kg CO2 -eq 9.96E+01" }, EPD_B)],
    ["reikšmė rasta, kiti vienetai su svetimu tekstu", Object.assign({}, EPD_B, { status: "found", value: 99.6, quote: "GWP-total, net kg CO2 -eq 9.96E+01", unit: lik("kg CO2e" + blogas(E)), declaredUnit: lik("1 vnt" + blogas(E)), indicator: lik("GWP" + blogas(E)) })],
    ["keli variantai", Object.assign({}, EPD_B, { status: "ambiguous", candidates: [["net", 99.6, "9.96E+01"], ["gross", 129, "1.29E+02"]].map(([k, v, t]) => Object.assign({}, EPD_B, { label: "Variantas " + k, value: v, valueText: t, basis: k, quote: "GWP-total, " + k + " kg CO2 -eq " + t })) })],
    ["reikšmės nėra", { status: "not_found", notes: "Pastaba" }]
  ];

  /* Elementai puslapyje ir jo vidiniuose langeliuose (peržiūros) */
  function rasta(d) {
    const r = [...d.querySelectorAll(".zzx")].map(e => { const k = []; let p = e.parentElement; while (p && k.length < 3) { k.push(p.tagName.toLowerCase() + (p.id ? "#" + p.id.slice(0, 30) : p.className && typeof p.className === "string" ? "." + p.className.split(" ")[0] : "")); p = p.parentElement; }
      return e.textContent.slice(0, 40) + ": " + k.join(" < "); });
    d.querySelectorAll("iframe").forEach(f => { let v = null; try { v = f.contentDocument; } catch (e) {} if (v) rasta(v).forEach(x => r.push("iframe, " + x)); });
    return r;
  }
  function tekstas(d) {
    let t = "";
    const eik = n => { n.childNodes.forEach(c => { if (c.nodeType === 3) t += c.data; else if (c.nodeType === 1 && !/^(SCRIPT|STYLE|TEXTAREA)$/.test(c.tagName)) eik(c); }); };
    eik(d.body);
    d.querySelectorAll("iframe").forEach(f => { try { if (f.contentDocument && f.contentDocument.body) t += tekstas(f.contentDocument); } catch (e) {} });
    return t;
  }

  const laukai = d => [...d.body.querySelectorAll("input,textarea")].map(e => String(e.value)).join("\n");

  /* Vienas įrankis vienu būdu. Grąžina { blogi, matyta: {užduotis: "tekste" arba "lauke"}, kviesta, klaidos } */
  async function paleisk(I, budas, atverk) {
    const rez = { blogi: [], matyta: {}, kviesta: [], klaidos: [] }, uzd = Object.keys(I.atsakymai);
    const f = await atverk(I.url), w = f.contentWindow, d = f.contentDocument;
    try {
      w.confirm = () => true;
      const X = { budas, atsakymai: Object.assign({}, I.atsakymai), kol: (g, ka, ms) => kol(g, ka, budas === "tekstai" ? ms : 1500) };
      netikras(w, X.atsakymai, budas, rez.kviesta);
      if (w.GP_NS_DI && w.GP_NS_DI.aktyvus()) w.GP_NS_DI.nustatyk("ne");
      X.zingsnis = async (pav, g) => {
        // Riba žingsniui: atmestas atsakymas („viskas“) įrankio eigoje gali palikti laukimą be pabaigos - patikra vis tiek atliekama
        try { await Promise.race([g(), lauk(budas === "tekstai" ? 15000 : 4000).then(() => { throw new Error("žingsnis nesibaigė per laiką"); })]); } catch (e) { rez.klaidos.push(pav + ": " + ((e && e.message) || e)); }
        await lauk(30);
        rasta(d).forEach(x => rez.blogi.push(budas + ", " + pav + ": " + x));
        const t = tekstas(d), l = laukai(d); uzd.forEach(u => { if (t.indexOf(zyma(u)) >= 0) rez.matyta[u] = "tekste"; else if (!rez.matyta[u] && l.indexOf(zyma(u)) >= 0) rez.matyta[u] = "lauke"; });
      };
      await I.eiga(w, d, X);
    } finally { f.remove(); }
    return rez;
  }

  window.GP_DI_ATSAKYMAI = { SCENARIJAI, paleisk, uzduotys: () => [].concat(...SCENARIJAI.map(s => Object.keys(s.atsakymai))) };
})();
