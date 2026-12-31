/* ============================================================================
 * G-Procure  PP-plan/plano-pdf.js
 *
 * Pirkimų plano PDF ataskaitos: santrauka vadovybei, visas sąrašas, ribos ir grupės, panašūs pirkimai (iškelta iš modulio 2026-12-31).
 * Naudoja to paties puslapio funkcijas (analizuokPlana, pirkimoPastabos, eksportoPirkimai ir kt.), todėl skaičiai - tie patys kaip ekrane.
 * ========================================================================== */
/* PDF šriftas (2026-11-29, naudotojo leidimas atsisiųsti šriftą): Nunito Sans TTF (svetainėje, shared/sriftai/, SIL OFL 1.1) -
   tas pats šriftas kaip ekrane, su lietuviškomis raidėmis. Įkeliamas tik kuriant PDF (2 x ~105 KB; jsPDF į failą įrašo tik
   panaudotus ženklus). Nepavykus (nėra ryšio, failas sugadintas) - kaip iki tol: Helvetica, lietuviškos raidės be diakritinių
   ženklų ir pastaba faile bei prie mygtuko. Iki 2026-11-29 PDF visada buvo be diakritinių ženklų („Pirkimu planas“). */
const PDF_SRIFTAS = { seima: "NunitoSans", failai: { normal: "../shared/sriftai/nunito-sans-regular.ttf", bold: "../shared/sriftai/nunito-sans-bold.ttf" } };
let PDF_SRIFTO_PAZADAS = null;
function pdfSriftas(){
  if(PDF_SRIFTO_PAZADAS) return PDF_SRIFTO_PAZADAS;
  PDF_SRIFTO_PAZADAS = Promise.all(Object.entries(PDF_SRIFTAS.failai).map(async ([stilius, url]) => {
    const r = await fetch(url);
    if(!r.ok) throw new Error("HTTP " + r.status);
    const b = new Uint8Array(await r.arrayBuffer());
    // TrueType failas prasideda 00 01 00 00 (jsPDF pagal tai skiria dvejetainį failą nuo base64)
    if(b.length < 10000 || b[0] !== 0 || b[1] !== 1 || b[2] !== 0 || b[3] !== 0) throw new Error("netinkamas šrifto failas");
    let t = ""; for(let i = 0; i < b.length; i += 0x8000) t += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
    return [stilius, t];
  })).then(Object.fromEntries, () => { PDF_SRIFTO_PAZADAS = null; return null; });   // nepavykus kitas eksportas bando iš naujo
  return PDF_SRIFTO_PAZADAS;
}
// Šriftas neturi siauro nelaužomo tarpo (U+202F) ir nelaužomo brūkšnelio (U+2011); brūkšniai - „-“ (G-Procure taisyklė)
const pdfTekstasSriftui = s => s == null ? "" : String(s).replace(/\u202F/g, "\u00A0").replace(/[\u2011\u2013\u2014]/g, "-");

// Atsarginis kelias: jsPDF Helvetica nepalaiko ą,č,ę,ė,į,š,ų,ū,ž - transliteruojama (v1.2: visi PDF tekstai eina per pdfText).
const TRANSLIT_MAP = {
  "ą":"a","č":"c","ę":"e","ė":"e","į":"i","š":"s","ų":"u","ū":"u","ž":"z",
  "Ą":"A","Č":"C","Ę":"E","Ė":"E","Į":"I","Š":"S","Ų":"U","Ū":"U","Ž":"Z",
  "„":"\"","”":"\"","“":"\"","–":"-","…":"...","\u00A0":" "
};
function pdfTranslit(s){
  if(s == null) return "";
  return String(s).replace(/[ąčęėįšųūžĄČĘĖĮŠŲŪŽ„”“–…\u00A0]/g, ch => TRANSLIT_MAP[ch] || ch);
}
let pdfText = pdfTranslit;   // kurkPdf() nustato pagal tai, ar šriftas įsikėlė

// Būdo pavadinimas be pakartoto trumpinio: „MV-SAB: skelbiama apklausa be derybų“, „CPO: pirkimas per CPO katalogą“
function pdfBudas(k){ const v = METHODS[k].full.replace(/^(Mažos vertės|Supaprastintas|Tarptautinis) pirkimas - /, (_, x) => x === "Mažos vertės" ? "" : x + " - "); return k + ": " + v.charAt(0).toLowerCase() + v.slice(1); }
function pdfViena(ps){ return new Set(ps.map(p => COMPANIES[p.imone] ? p.imone : "?")).size <= 1; }
function pdfPradzia(p){ return fmtIfDateRaw(p.pirkimoData) || String(p.ketvirtis || "") || fmtIfDateRaw(p.inicData); }
/* Santrauka vadovybei (2026-12-31): ketvirčiai, didžiausi pirkimai ir ką dar reikia išspręsti - iki tol tik pirkimų skaičius ir suma */
function pdfSantrauka(doc, F, PS, y){
  if(!PS.length) return;
  const galva = { headStyles:{fillColor:[0,160,114],textColor:255}, styles:{font:F,fontSize:9} }, suma = a => pdfText(fmtMoney(GP_PLANO_GRUPES.suma(a)));
  const antraste = (t, yy) => { if(yy > 175){ doc.addPage(); yy = 20; } doc.setFontSize(12); doc.setFont(F,"bold"); doc.text(pdfText(t), 14, yy); return yy + 4; };
  const A = analizuokPlana(), W = computeWarnings(), L = { klaida: 0, tikrinti: 0 }, ids = new Set(PS.map(p => p.id));
  PS.forEach(p => { const l = pirkimoPastabos(p, A, W).lygis; if(L[l] != null) L[l]++; });
  const grupiu = A.grupes.filter(g => g.busena === "klaida" && g.items.some(p => ids.has(p.id))).length;
  y = antraste("Ką dar reikia išspręsti", y);
  doc.autoTable(Object.assign({ startY:y, body:[[pdfText("Pirkimai su klaidomis"), L.klaida], [pdfText("Pirkimai, kuriuos reikia patikrinti"), L.tikrinti], [pdfText("To paties tipo grupės su klaidomis"), grupiu]] }, galva));
  const K = {}; PS.forEach(p => { const x = GP_PLANO_LAIKAS.pradzia(p, parseDate), k = GP_PLANO_LAIKAS.tekstas(x) || "Ketvirtis nežinomas"; (K[k] = K[k] || []).push(p); });
  const eile = k => { const x = GP_PLANO_LAIKAS.skaityk(k); return x ? x.metai * 10 + x.ketvirtis : 1e9; };
  y = antraste("Pagal pirkimo pradžią", doc.lastAutoTable.finalY + 12);
  doc.autoTable(Object.assign({ startY:y, head:[[pdfText("Ketvirtis"), pdfText("Pirkimų sk."), pdfText("Vertė")]], body:Object.keys(K).sort((a, b) => eile(a) - eile(b)).map(k => [pdfText(k), K[k].length, suma(K[k])]) }, galva));
  const did = PS.filter(p => p.verte > 0).sort((a, b) => b.verte - a.verte).slice(0, 10); if(!did.length) return;
  y = antraste("Didžiausi pirkimai", doc.lastAutoTable.finalY + 12);
  doc.autoTable(Object.assign({ startY:y, head:[[pdfText("Objektas"), pdfText("Vertė"), pdfText("Būdas"), pdfText("Pirkimo pradžia")]],
    body:did.map(p => { const k = mapMethodNameToCode(p.budas); return [pdfText(String(p.objektas || "").slice(0, 90)), pdfText(fmtMoney(p.verte)), pdfText(k ? pdfBudas(k) : p.budas || "nenurodytas"), pdfText(pdfPradzia(p) || "nenurodyta")]; }) }, galva));
}
function pdfPanasus(doc, F, filter, y){
  const pan = panasusPirkimai().grupes.filter(g => filter === "ALL" || g.imone === filter), viena = !!vienaOrg();
  if(!pan.length && !viena) return;
  if(!viena) doc.addPage();
  doc.setFontSize(14); doc.setFont(F,"bold"); doc.text(pdfText(vienosGrupes() ? "Vienos įmonės panašūs pirkimai" : "Vienos organizacijos panašūs pirkimai"),14,y);
  if(!pan.length){ doc.setFontSize(10); doc.setFont(F,"normal"); doc.text(pdfText("Panašių pirkimų nerasta."), 14, y + 8); return; }
  doc.autoTable({startY:y + 6, head:[[pdfText(orgStulpelis()),pdfText("Pirkimai"),pdfText("Bendra vertė"),pdfText("Datos"),pdfText("Sprendimas")]], body: pan.map(g => [pdfText(imonesTrumpai(g.imone)),
        pdfText(g.items.map(p => ((p.nr || "") + " " + (p.objektas || "")).trim()).join("; ")), pdfText(fmtMoney(g.verte)), pdfText(GP_PANASUS.datuTekstas(g)),
        pdfText(g.busena === "nuspresta" ? GP_PANASUS.SPRENDIMAI[g.sprendimas].pav + (g.pagrindas ? " - " + g.pagrindas : "") : g.busena === "pasikeite" ? "nuspręsti iš naujo (grupė pasikeitė)" : "dar nenuspręsta")]),
        headStyles:{fillColor:[0,160,114],textColor:255}, styles:{font:F,fontSize:9}, columnStyles:{1:{cellWidth:110}}});
}

async function kurkPdf(){
  const type=document.getElementById("exportPdfType").value;
  const {jsPDF}=window.jspdf;
  const sr = await pdfSriftas();
  const doc=new jsPDF({orientation:"landscape"});
  let F = "helvetica";
  if(sr){
    try {
      doc.addFileToVFS("NunitoSans-Regular.ttf", sr.normal); doc.addFont("NunitoSans-Regular.ttf", PDF_SRIFTAS.seima, "normal");
      doc.addFileToVFS("NunitoSans-Bold.ttf", sr.bold); doc.addFont("NunitoSans-Bold.ttf", PDF_SRIFTAS.seima, "bold");
      doc.setFont(PDF_SRIFTAS.seima, "normal"); F = PDF_SRIFTAS.seima;
    } catch(e){ F = "helvetica"; doc.setFont(F, "normal"); }
  }
  pdfText = F === "helvetica" ? pdfTranslit : pdfTekstasSriftui;
  const today=fmtDate(new Date());
  // Apimtis - ta pati kaip Excel: pasirinkta organizacija arba visos (iki 2026-11-29 PDF visada buvo visos grupės)
  const filter = document.getElementById("exportCompany").value, PS = eksportoPirkimai(), pavA = eksportoPavadinimas();
  const orgs = filter === "ALL" ? Object.keys(COMPANIES) : [filter];
  doc.setFillColor(0,160,114); doc.rect(0,0,297,18,"F");
  doc.setTextColor(255,255,255); doc.setFontSize(14); doc.setFont(F,"bold");
  doc.text(pdfText("Pirkimų planas: " + pavA + (pavyzdyje() ? " - " + GP_PAVYZDYS.zyma().replace(/\.$/, "") : PS.some(p => p.demo) ? " - DEMONSTRACINIAI DUOMENYS" : "")),14,11);
  doc.setFontSize(9); doc.setFont(F,"normal"); doc.text(today,270,11);
  doc.setTextColor(46,54,65);

  // Be lietuviško šrifto - pastaba faile (raidės be diakritinių ženklų)
  if(F === "helvetica"){
    doc.setFontSize(7); doc.setTextColor(115,116,131);
    doc.text(pdfText("Pastaba: šrifto su lietuviškomis raidėmis įkelti nepavyko, todėl raidės ą, č, ę, ė, į, š, ų, ū, ž rašomos be diakritinių ženklų."),14,22);
    doc.setTextColor(46,54,65);
  }

  if(type==="summary"){
    doc.setFontSize(16); doc.setFont(F,"bold");
    doc.text(pdfText("Santrauka vadovybei"),14,32);
    const totals=orgs.map(co=>{ const ps=PS.filter(p=>p.imone===co); return [pdfText(COMPANIES[co].name), ps.length, pdfText(fmtMoney(GP_PLANO_GRUPES.suma(ps)))]; }).filter(r => filter !== "ALL" || r[1] > 0);
    const nenust=filter === "ALL" ? PS.filter(p=>!COMPANIES[p.imone]) : [];
    if(nenust.length) totals.push([pdfText(nenustPav()), nenust.length, pdfText(fmtMoney(GP_PLANO_GRUPES.suma(nenust)))]);
    doc.autoTable({startY:38, head:[[pdfText(orgStulpelis()), pdfText("Pirkimų sk."), pdfText("Bendra vertė")]], body:totals, headStyles:{fillColor:[0,160,114],textColor:255}, styles:{font:F,fontSize:10}});
    const total=GP_PLANO_GRUPES.suma(PS);
    doc.setFontSize(11); doc.setFont(F,"bold");
    doc.text(pdfText(`Bendra plano vertė: ${fmtMoney(total)}`),14,doc.lastAutoTable.finalY+12);
    doc.text(pdfText(`Pirkimų iš viso: ${PS.length}`),14,doc.lastAutoTable.finalY+20);
    pdfSantrauka(doc, F, PS, doc.lastAutoTable.finalY + 30);
  }
  if(type==="groups"){
    doc.setFontSize(14); doc.setFont(F,"bold"); doc.text(pdfText("Ribos ir to paties tipo pirkimų grupės"),14,32);
    const A = analizuokPlana();
    const rows = A.grupes.filter(g => filter === "ALL" || g.imone === filter).sort((a,b)=>a.imone.localeCompare(b.imone) || (a.metai != null ? a.metai : 9999) - (b.metai != null ? b.metai : 9999) || (a.darbai - b.darbai) || b.verte - a.verte).map(g => [
      pdfText(imonesTrumpai(g.imone)), g.metai != null ? g.metai : pdfText(grupesMetai(g)), pdfText(grupesRusis(g)), pdfText(GRUPES_PAV(g).slice(0, 60)), g.items.length,
      pdfText(fmtMoney(g.verte)), pdfText(LYGIO_PAV[g.lygis]), pdfText(fmtMoney(g.mvSum)), pdfText(g.lygis === "t" ? fmtMoney(g.isimtys) + " / " + fmtMoney(g.isimtysRiba) : "-"),
      pdfText({ klaida: "Klaida", tikrinti: "Patikrinkite", gerai: "Gerai" }[g.busena])]);
    doc.autoTable({startY:38, head:[[pdfText(orgStulpelis()),"Metai",pdfText("Rūšis"),pdfText("Grupė"),pdfText("Pirk."),pdfText("Grupės vertė"),"Lygis",pdfText("MV dalys"),pdfText("Išimtys / 20 %"),pdfText("Būsena")]], body:rows, headStyles:{fillColor:[0,160,114],textColor:255}, styles:{font:F,fontSize:8}});
    doc.setFontSize(8); doc.setFont(F,"normal");
    doc.text(doc.splitTextToSize(pdfText("Prekės ir paslaugos grupuojamos pagal pirmus 3 BVPŽ skaitmenis, darbai - pagal objektą (VPT vertės skaičiavimo metodika). Lygis - pagal visos grupės vertę. Ar pirkimai to paties tipo, sprendžia pirkimo vykdytojas."), 269), 14, doc.lastAutoTable.finalY + 8);
  }
  if(type==="full"){
    doc.setFontSize(14); doc.setFont(F,"bold"); doc.text(pdfText("Visų pirkimų sąrašas"),14,32);
    // M1 (2026-10-26): būdas - kodas su pavadinimu (iki tol nukirptas iki 30 ženklų - nebeaišku, raštu ar žodžiu), objektas - su daugtaškiu
    const trump = (s, n) => s.length > n ? s.slice(0, n - 3).trimEnd() + "..." : s;
    const budoTekstas = p => { const k = mapMethodNameToCode(p.budas); return k ? pdfBudas(k) : trump(p.budas || "", 40); };
    // Organizacijos stulpelis - tik kai jų kelios; padalinys ir pirkimo pradžia - 2026-12-31 (sutarties data dažnai dar nežinoma)
    const viena = pdfViena(PS), eil = (org, kiti) => { if(!viena) kiti.splice(1, 0, org); return kiti; };
    const rows=PS.map(p=>eil(pdfText(COMPANIES[p.imone] ? imonesTrumpai(p.imone) : "nenustatyta"), [pdfText(p.nr||""), pdfText(trump(p.objektas||"", 50)), pdfText(p.padalinys||""), pdfText(fmtMoney(p.verte||0)), pdfText(p.rusis||""), pdfText(budoTekstas(p)), pdfText(pdfPradzia(p)), fmtIfDateRaw(p.sutarciesData)]));
    doc.autoTable({startY:38, head:[eil(pdfText(orgStulpelis()), [pdfText("Nr."),pdfText("Objektas"),pdfText("Padalinys"),pdfText("Vertė"),pdfText("Rūšis"),pdfText("Būdas"),pdfText("Pirkimo pradžia"),pdfText("Sutartis")])], body:rows, headStyles:{fillColor:[0,160,114],textColor:255}, styles:{font:F,fontSize:8}});
  }
  const tikPanasus = type === "central" && !!vienaOrg();   // viena organizacija: centralizuoti nėra su kuo
  if(tikPanasus) pdfPanasus(doc, F, filter, 32);
  if(type==="central" && !tikPanasus){
    doc.setFontSize(14); doc.setFont(F,"bold"); doc.text(pdfText("Centralizavimo rekomendacijos"),14,32);
    // v1.2: naudojama TA PATI computeSynergy() formulė, kaip ekrane (CPV5 + Jaccard)
    const candidates = centralizavimoKandidatai(true).filter(c => filter === "ALL" || c.items.some(p => p.imone === filter));
    // Vienos organizacijos failas - tik jos pirkimai; kitų organizacijų pavadinimai, objektai ir sumos neįtraukiami, tik jų skaičius
    // (2026-11-29, testuotojų radiniai K2 ir L9: iki tol „Į failą pateks: LITGRID AB“, o eilutėje buvo Amber Grid pirkimas ir bendra vertė)
    const savi = c => filter === "ALL" ? c.items : c.items.filter(p => p.imone === filter);
    const rows = candidates.map(c => {
      const it = savi(c), kitos = new Set(c.items.map(p => p.imone).filter(k => k !== filter && COMPANIES[k])).size;
      return [
        c.cpv5,
        pdfText([...it].sort((a,b)=>(b.verte||0)-(a.verte||0))[0].objektas.slice(0, 50)),
        it.length,
        pdfText(filter === "ALL" ? c.companies.map(k => COMPANIES[k] ? imonesTrumpai(k) : k).join(", ") : `${COMPANIES[filter].name} ir dar ${kitos}`),
        pdfText(fmtMoney(GP_PLANO_GRUPES.suma(it))),
        pdfText(DATU_TEKSTAS[c.timeAlign])
      ];
    });
    doc.autoTable({startY:38, head:[[pdfText("BVPŽ 5 sk."),pdfText("Pavyzdys"),pdfText("Pirkimų"),pdfText(vienosGrupes() ? "Įmonės" : "Organizacijos"),pdfText(filter === "ALL" ? "Bendra vertė" : "Šios organizacijos vertė"),pdfText("Sutarčių datos")]], body:rows, headStyles:{fillColor:[0,160,114],textColor:255}, styles:{font:F,fontSize:9}});
    doc.setFontSize(8); doc.setFont(F,"normal");
    doc.text(doc.splitTextToSize(pdfText((filter === "ALL" ? "" : "Failas parengtas vienai organizacijai: kitų organizacijų pavadinimai, pirkimai ir sumos neįtraukiami, nurodytas tik jų skaičius. ")
      + "Rikiuojama pagal bendrą vertę, tada organizacijų skaičių ir datų artumą. Santaupų eurais nerodoma - patikimų duomenų nėra. Ar pirkimus galima jungti ir koks įstatymas taikomas, sprendžia pirkimą organizuojanti organizacija."), 269), 14, doc.lastAutoTable.finalY + 8);
    pdfPanasus(doc, F, filter, 20);
  }
  const pc=doc.getNumberOfPages();
  for(let i=1;i<=pc;i++){ doc.setPage(i); doc.setFontSize(8); doc.setTextColor(115,116,131); doc.text(pdfText(`${pavA} · ${vienosGrupes() ? "MPP" : "Pirkimų plano"} ataskaita · psl. ${i}/${pc}`),14,205); }
  const vardas = GP_EKSPORTAS.failoVardas({ dokumentas: planoSantrumpa() + ({ summary: "-santrauka", groups: "-grupes", full: "-sarasas", central: tikPanasus ? "-panasus-pirkimai" : "-centralizavimas" }[type] || ""), pavadinimas: pavA + (pavyzdyje() ? " pavyzdys" : ""), pletinys: "pdf" });
  doc.save(vardas);
  return F === "helvetica" ? vardas + " (be lietuviškų raidžių: šrifto įkelti nepavyko - pabandykite dar kartą, kai bus interneto ryšys)" : vardas;
}
