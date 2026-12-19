/* G-Procure · Sutarties pakeitimai - parengto susitarimo projekto patikra (GP_SUSITARIMO_PATIKRA).
 *
 * 2026-11-29, naudotojo užduotis: įkelti jau parengtą susitarimą (Word ar PDF) ir jo priedus ir prieš pasirašant gauti radinių sąrašą.
 * Pilotas su paskelbtais LITGRID susitarimais parodė, kad klaidos atsiranda rankiniu būdu rengiamuose dokumentuose: koeficientas
 * taikomas ne pagal Sutarties formą, sumos nesutampa, pagrindas nenurodytas ar ne tas, ankstesni susitarimai nepaminėti.
 *
 * Tik taisyklės, be DI; failai skaitomi naršyklėje (shared/dokumentai.js), niekur nesiunčiami. Grynos funkcijos:
 *   analizuok(docs)      - GP_DOK dokumentai -> susitarimo faktai su vieta ir citata;
 *   tikrink(a, ctx)      - faktai ir kontekstas (Sutarties forma, PVM tarifas, vieši Sutarties pakeitimai) -> { radiniai, patikros }.
 * Radinys: { tema, lygis: "klaida" | "tikrinti" | "info", tekstas, citata, kur: { failas, vieta } }. Patikra: { id, pav, busena: "gerai" |
 * "radinys" | "nepatikrinta", tekstas } - nepatikrinta visada su priežastimi, niekada „gerai“ be patikros.
 * Teisės nuorodos - tik iš shared/teises-nuorodos.js (GP_TEISE).
 */
(function (global) {
  "use strict";

  /* ---------- tekstas ---------- */
  /* Raidė į raidę (ilgis nesikeičia - pozicijos sutampa su originalu): mažosios, be diakritikų, brūkšniai - „-“ */
  function norm(t) {
    var s = String(t == null ? "" : t), out = "";
    for (var i = 0; i < s.length; i++) {
      var c = s.charAt(i), n = c.normalize ? c.normalize("NFD").charAt(0) : c;
      if (c === "\u2013" || c === "\u2014") n = "-";
      out += n.toLowerCase().length === 1 ? n.toLowerCase() : n;
    }
    return out;
  }
  /* Dokumentas -> vienas tekstas su blokų ribomis (vietai nustatyti) */
  function tekstas(doc) {
    var t = "", blokai = [];
    (doc && Array.isArray(doc.blocks) ? doc.blocks : []).forEach(function (b) {
      /* Word failuose, kuriuos parengė šis įrankis, numeriai ir sumos su nelaužomais ženklais (U+2060, U+00A0) */
      var x = String(b && b.text || "").replace(/\u2060/g, "").replace(/[\u00a0\u202f]/g, " ");
      if (!x) return;
      /* Word automatinė numeracija (GP_DOK „nr“) - kaip matoma dokumente: „6. Projektuotojas ...“, „a) ...“ (2026-12-01) */
      if (b.nr && typeof b.nr === "string" && b.nr.length <= 20) x = b.nr + " " + x;
      blokai.push({ nuo: t.length, iki: t.length + x.length, loc: b.loc || null, text: x });
      t += x + "\n";
    });
    return { t: t, n: norm(t), blokai: blokai, vardas: doc && doc.name || "" };
  }
  function blokasPoz(T, poz) { for (var i = 0; i < T.blokai.length; i++) if (poz < T.blokai[i].iki + 1) return T.blokai[i]; return T.blokai[T.blokai.length - 1] || null; }
  function kur(T, poz) {
    var b = blokasPoz(T, poz), D = global.GP_DOK;
    return { failas: T.vardas, vieta: b && b.loc && D && D.vieta ? D.vieta(b.loc, "lt") : "" };
  }
  /* Citata - sakinys ar eilutė apie poziciją, iki ~220 ženklų, kerpama ties tarpu */
  function citata(T, poz, ilgis) {
    var t = T.t, a = Math.max(0, poz - 90), b = Math.min(t.length, poz + (ilgis || 0) + 130);
    var nl = t.lastIndexOf("\n", poz); if (nl >= a) a = nl + 1;
    var nl2 = t.indexOf("\n", poz + (ilgis || 0)); if (nl2 >= 0 && nl2 < b) b = nl2;
    if (a > 0 && t.charAt(a - 1) !== "\n") { var sp = t.indexOf(" ", a); if (sp > 0 && sp < poz) a = sp + 1; }
    if (b < t.length && t.charAt(b) !== "\n") { var sp2 = t.lastIndexOf(" ", b); if (sp2 > poz + (ilgis || 0)) b = sp2; }
    return (a > 0 && t.charAt(a - 1) !== "\n" ? "..." : "") + t.slice(a, b).replace(/\s+/g, " ").trim() + (b < t.length && t.charAt(b) !== "\n" ? "..." : "");
  }
  function suma(s) {
    var M = global.GP_MONEY, x = String(s || "").replace(/[  ]/g, " ").trim();
    if (!x) return null;
    var v = M && M.parseEUR ? M.parseEUR(x) : null;
    return typeof v === "number" && isFinite(v) ? v : null;
  }
  function r2(x) { return Math.round(x * 100 + (x >= 0 ? 1e-9 : -1e-9)) / 100; }
  function apvalink(x, d) { var k = Math.pow(10, d); return Math.round(x * k + (x >= 0 ? 1e-9 : -1e-9)) / k; }
  function eur(x) {
    if (x == null || !isFinite(x)) return "-";
    var n = r2(x), s = Math.abs(n).toFixed(2).split("."), sv = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, " ");
    return (n < 0 ? "-" : "") + sv + "," + s[1];
  }
  function sk(x, d) { return x == null ? "-" : (d != null ? x.toFixed(d) : String(x)).replace(".", ","); }
  function desimtaines(s) { var m = /[.,](\d+)$/.exec(String(s || "")); return m ? m[1].length : 0; }

  /* ---------- kategorijos (statybos sąnaudų elementų kainų indeksai) ---------- */
  /* vki - vartotojų kainų indeksas (prekių ir paslaugų sutartys: kainų pokytis k procentais, nuo 2026-11-29) */
  /* hicp - ES suderintas vartotojų kainų indeksas (Eurostat; LITGRID AB prekių sutartys „Europos Sąjungos metinės infliacijos indeksas“, nuo 2026-11-30) - prieš vki:
     „suderintas vartotojų kainų indeksas“ apima ir vki žodžius, o katPo grąžina pirmą tinkantį */
  var KAT = [["mg", /medziag/], ["mm", /masin/], ["du", /darbo\s+(\d+\s+)?uzmok/],
    /* hicpm - to paties indekso metinis vidurkis (Eurostat „HICP - annual data (average index ...)“, 2026-12-18) - prieš hicp */
    ["hicpm", /(^|[^a-z])hicp[^a-z\n]{0,6}annual\s+data|suderint\w*\s+vartotoju\s+kainu\s+indeks\w*[^a-z\n]{0,3}metini\w*\s+vidurk\w*/],
    ["hicp", /europos\s+sajungos\s+(metines\s+)?infliacij\w*\s+indeks\w*|suderint\w*\s+vartotoju\s+kainu\s+indeks\w*|(^|[^a-z])hicp([^a-z]|$)|(^|[^a-z])svki([^a-z]|$)/],
    ["vki", /vartotoju\s+kainu\s+indeks|vartojimo\s+prekes\s+ir\s+paslaugos|(^|[^a-z])vki([^a-z]|$)/],
    ["bendras", /visos\s+statybos\s+sanaud|bendr\w*\s+indeks/]];
  /* kilmininkas („... indekso reikšmė“) ir Oficialiosios statistikos portalo rinkinys (shared/osp-indeksai.js) */
  var KAT_KILM = { mg: "medžiagų ir gaminių", mm: "mašinų ir mechanizmų darbo", du: "darbo užmokesčio ir pridėtinių išlaidų", vki: "vartotojų kainų", hicp: "ES suderinto vartotojų kainų (Eurostat)", hicpm: "ES suderinto vartotojų kainų (Eurostat, metinis vidurkis)", bendras: "bendro („Visos statybos sąnaudos“)" };
  /* hicp - Eurostat (shared/osp-indeksai.js EUROSTAT; nuo 2026-11-30): serijų kelios (šalių grupė ir bazė), kurią naudojo susitarimas, parenka hicpSerija() */
  var OSP_ID = { bendras: "sski_visos", mg: "sski_med", mm: "sski_mas", du: "sski_du", vki: "vki", hicp: "hicp", hicpm: "hicp_m" };
  var TASK = { pr: "laikotarpio pradžioje", pb: "laikotarpio pabaigoje" };
  var KAT_PAV = { mg: "medžiagos ir gaminiai", mm: "mašinų ir mechanizmų darbas", du: "darbo užmokestis ir pridėtinės išlaidos", vki: "vartotojų kainų indeksas", hicp: "ES suderintas vartotojų kainų indeksas (Eurostat)", hicpm: "ES suderinto vartotojų kainų indekso metinis vidurkis (Eurostat)", bendras: "visos statybos sąnaudos" };
  /* vartotojų kainų indeksai: kainų pokytis k procentais, ne koeficientai pagal sąnaudų rūšis */
  function vkiKat(k) { return k === "vki" || k === "hicp" || k === "hicpm"; }
  /* Artimiausia kategorija prieš poziciją (iki 160 ženklų) */
  function katPries(n, poz, ilgis) {
    var a = Math.max(0, poz - (ilgis || 160)), seg = n.slice(a, poz), geriausia = null, vieta = -1;
    /* artimiausia - kurios pabaiga arčiausiai (persidengiantys „suderintas vartotojų kainų indeksas“ ir „vartotojų kainų indeks“ - ilgesnis) */
    KAT.forEach(function (k) { var re = new RegExp(k[1].source, "g"), m; while ((m = re.exec(seg))) if (m.index + m[0].length > vieta) { vieta = m.index + m[0].length; geriausia = k[0]; } });
    return geriausia;
  }

  /* ---------- analizė ---------- */
  var MENESIAI = { sausio: 1, vasario: 2, kovo: 3, balandzio: 4, geguzes: 5, birzelio: 6, liepos: 7, rugpjucio: 8, rugsejo: 9, spalio: 10, lapkricio: 11, gruodzio: 12 };
  function dataIs(n, poz) {
    var m = /(\d{4})\s*m\.\s*([a-z]+)\s+(\d{1,2})\s*d\./.exec(n.slice(poz, poz + 60));
    /* ir skaičiais: „2024-06-07“, „2024.06.07“ (pilotas: „... PRIE 2024-06-07 ... SUTARTIES NR. ...“, 2026-12-19) */
    var s = /^\s*(\d{4})([-.])(\d{2})\2(\d{2})(?!\d)/.exec(n.slice(poz, poz + 20));
    if (s) return +s[3] >= 1 && +s[3] <= 12 && +s[4] >= 1 && +s[4] <= 31 ? s[1] + "-" + s[3] + "-" + s[4] : "";
    if (!m || !MENESIAI[m[2]]) return "";
    return m[1] + "-" + String(MENESIAI[m[2]]).padStart(2, "0") + "-" + String(+m[3]).padStart(2, "0");
  }
  function pagrindinioBalas(T) {
    var p = T.n.slice(0, 500);
    return (/susitarim/.test(p) ? 2 : 0) + (/pakeitim|papildym/.test(p) ? 1 : 0) + (/sutarties\s+nr/.test(p) ? 1 : 0) + (/atsizvelgdamos|salys susitare|susitare/.test(T.n) ? 1 : 0);
  }
  /* Sumos su valiuta: „1 564 155.40Eur“, „1 094 900 Eur“, „414 100,00 €“ */
  function sumosSuValiuta(T) {
    var out = [], re = /(eur\b|€)/g, m;
    while ((m = re.exec(T.n))) {
      var pries = T.t.slice(Math.max(0, m.index - 40), m.index), mm = /(\d[\d   .,]*\d|\d)\s*$/.exec(pries);
      if (!mm) continue;
      var nuo = m.index - (pries.length - mm.index), v = suma(mm[1]);
      if (v == null) continue;
      out.push({ v: v, nuo: nuo, iki: m.index + m[0].length, txt: mm[1] });
    }
    return out;
  }
  /* Sumos rūšis pagal žodžius po jos ir tarp jos ir ankstesnio skaičiaus (toje pačioje eilutėje) */
  function sumosZyme(T, s) {
    var pries = T.n.slice(Math.max(0, s.nuo - 80), s.nuo), po = T.n.slice(s.iki, s.iki + 14);
    if (/^\s*be pvm/.test(po)) return "be";
    if (/^\s*su pvm/.test(po)) return "su";
    /* be ankstesnės sumos priesagos („... 870,90 Eur be PVM, PVM - ...“) */
    var c = Math.max(pries.lastIndexOf("\n"), pries.search(/\d[^\d]*$/)), z = pries.slice(c + 1).replace(/^\s*(eur\b|€)?\s*((be|su)\s+pvm)?/, "");
    if (/be pvm/.test(z)) return "be";
    if (/su pvm|is viso|is jo|\bviso\b/.test(z)) return "su";
    if (/pvm|pridetines vertes mokest/.test(z)) return "pvm";
    if (/kaina/.test(z)) return "kaina";
    return "";
  }
  /* Trejetai be PVM - PVM - su PVM (iki 400 ženklų) */
  function trejetai(T) {
    var s = sumosSuValiuta(T).map(function (x) { x.z = sumosZyme(T, x); return x; }), out = [];
    /* PVM suma be valiutos: „21 852 007,89 Eur be PVM\n4 588 921,66 PVM\n26 440 929,55 Eur su PVM“ */
    var rp = /(^|[^\d.,])(\d{1,3}(?:[  ]\d{3})*,\d{2}|\d{1,3}(?:,\d{3})*\.\d{2})\s+pvm(?![a-z])/g, mp;
    while ((mp = rp.exec(T.n))) {
      var nuo = mp.index + mp[1].length, v = suma(T.t.substr(nuo, mp[2].length));
      if (v != null && !s.some(function (x) { return x.nuo === nuo; })) s.push({ v: v, nuo: nuo, iki: mp.index + mp[0].length, txt: mp[2], z: "pvm" });
    }
    s.sort(function (x, y) { return x.nuo - y.nuo; });
    /* „..., iš kurių papildomų Paslaugų kaina be PVM: 600 Eur; PVM ...“ - sumos dalis, ne trejeto narys (pilotas su LITGRID AB susitarimais 2026-11-30) */
    s.forEach(function (x, i) { var nuo = i ? s[i - 1].iki : 0; x.dalis = /is kuriu|is ju(\s|$)|is to skaiciaus|tame tarpe/.test(T.n.slice(Math.max(nuo, x.nuo - 80), x.nuo)); });
    for (var i = 0; i < s.length; i++) {
      if (s[i].z !== "be" || s[i].dalis) continue;
      var pv = null, su = null;
      for (var j = i + 1; j < s.length && s[j].nuo - s[i].nuo < 400; j++) {
        if (s[j].dalis) continue;
        if (!pv && s[j].z === "pvm") { pv = s[j]; continue; }
        if (pv && (s[j].z === "su" || s[j].z === "kaina")) { su = s[j]; break; }
        if (s[j].z === "be") break;
      }
      if (pv && su) { out.push({ be: s[i].v, pvm: pv.v, su: su.v, poz: s[i].nuo, ilgis: su.iki - s[i].nuo }); continue; }
      /* „473 500,00 Eur be PVM / 572 935,00 Eur su PVM“ - pora be PVM sumos (LITGRID AB susitarimas, 2026-12-01) */
      var k2 = s[i + 1];
      if (!pv && k2 && k2.z === "su" && !k2.dalis && /^\s*(be pvm)?\s*[\/,;]?\s*$/.test(T.n.slice(s[i].iki, k2.nuo)))
        out.push({ be: s[i].v, pvm: r2(k2.v - s[i].v), su: k2.v, poz: s[i].nuo, ilgis: k2.iki - s[i].nuo, pora: true });
    }
    return out;
  }
  /* Teisės pagrindai: „97 straipsnio 1 dalies 1 punktu“, „97 str. 1 d. 1 p.“, „97 straipsnio 2 dalimi“ */
  function pagrindai(T) {
    var out = [], re = /(\d{1,3})\s*(?:straipsni\w*|str\.)\s*(\d{1,2})\s*(?:dal\w*|d\.)(?:\s*(\d{1,2})\s*(?:punkt\w*|p\.))?/g, m;
    while ((m = re.exec(T.n))) {
      /* Įstatymas - paskutinis paminėtas prieš straipsnį (iki 320 ženklų) */
      var pries = T.n.slice(Math.max(0, m.index - 320), m.index), ist = "", re2 = /viesuju pirkimu istatym|(^|[^a-z])vpi([^a-z]|$)|perkanciuju subjektu|pirkimu istatym|(^|[^a-z])pi([^a-z]|$)/g, m2;
      while ((m2 = re2.exec(pries))) ist = /viesuju|vpi/.test(m2[0]) ? "VPI" : "PI";
      out.push({ str: +m[1], d: +m[2], p: m[3] ? +m[3] : null, ist: ist, poz: m.index, ilgis: m[0].length });
    }
    /* atvirkščia tvarka „97 str. 1 p. 1 d.“ (punktas prieš dalį) - tas pats pagrindas, bet nuoroda parašyta netiksliai */
    var reA = /(\d{1,3})\s*(?:straipsni\w*|str\.)\s*(\d{1,2})\s*(?:punkt\w*|p\.)\s*(\d{1,2})\s*(?:dal\w*|d\.)/g;
    while ((m = reA.exec(T.n))) {
      var pr2 = T.n.slice(Math.max(0, m.index - 320), m.index), ist2 = "", re3 = /viesuju pirkimu istatym|(^|[^a-z])vpi([^a-z]|$)|perkanciuju subjektu|pirkimu istatym|(^|[^a-z])pi([^a-z]|$)/g, m3;
      while ((m3 = re3.exec(pr2))) ist2 = /viesuju|vpi/.test(m3[0]) ? "VPI" : "PI";
      out.push({ str: +m[1], d: +m[3], p: +m[2], ist: ist2, poz: m.index, ilgis: m[0].length, atv: true });
    }
    return out;
  }
  /* Koeficientai: skaičius 0,5-2,5 su 3-6 skaitmenimis po kablelio, kai prieš jį (iki 200 ženklų) - žodis „koeficient“ arba „K =“ */
  function koeficientai(T) {
    var out = [], re = /(^|[^\d.,])([0-2][.,]\d{2,10})(?![\d]|[.,]\d)/g, m;
    while ((m = re.exec(T.t))) {
      var poz = m.index + m[1].length, v = +m[2].replace(",", ".");
      if (!(v > 0.5 && v < 2.5)) continue;
      var pries = T.n.slice(Math.max(0, poz - 220), poz), po = T.n.slice(poz + m[2].length, poz + m[2].length + 12);
      /* „... taikomas VKI pokyčio indeksas – 1,0398“ (LITGRID AB paslaugų sutartys su formule Cpn = Sn × (1 + (I − X) / 100)) - irgi koeficientas */
      if (!/koeficient|\bk\s*=\s*$|pokycio\s+indeks\w*\s*[-:]?\s*$/.test(pries) && !/koeficient/.test(T.n.slice(poz, poz + 90))) continue;
      if (/^\s*(%|proc|eur)/.test(po)) continue;
      /* įkainių lentelės langeliai („šilumos perdavimo koeficientas U ... | 1.00 | 1.00“) - ne koeficientas (2026-12-01, eksploatavimo įkainių failas) */
      if (/perdavimo\s+koeficient|w\s*\/\s*\(?\s*m/.test(pries.slice(pries.lastIndexOf("\n") + 1)) || (v === Math.round(v) && /[.,]0+$/.test(m[2]))) continue;
      if (/pokyt\w*\s*(procent|yra)?[^\d\n]{0,12}$/.test(pries.slice(-30)) && !/koeficient/.test(pries.slice(-60))) continue;
      out.push({ v: v, dec: desimtaines(m[2]), kat: katPries(T.n, poz) || katPo(T.n, poz), poz: poz, ilgis: m[2].length });
    }
    return out;
  }
  function katPo(n, poz) { var seg = n.slice(poz, poz + 110); for (var i = 0; i < KAT.length; i++) if (KAT[i][1].test(seg)) return KAT[i][0]; return null; }
  /* ---------- mėnesiai (indeksų reikšmių laikotarpis, nuo 2026-11-30) ---------- */
  var MEN_RE = [/^sausi/, /^vasari/, /^kov(as|o)$/, /^baland/, /^geguz/, /^birzel/, /^liep(a|os)$/, /^rugpj/, /^rugsej/, /^spali/, /^lapkri/, /^gruod/];
  function menNr(w) { for (var i = 0; i < 12; i++) if (MEN_RE[i].test(w)) return i + 1; return 0; }
  function menKodas(y, m) { return y + "-" + (m < 10 ? "0" : "") + m; }
  function menPlius(men, d) { var y = +men.slice(0, 4), m = +men.slice(5) - 1 + d; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return menKodas(y, m + 1); }
  var MEN_K = ["sausio", "vasario", "kovo", "balandžio", "gegužės", "birželio", "liepos", "rugpjūčio", "rugsėjo", "spalio", "lapkričio", "gruodžio"];
  function menZod(men) { return men ? men.slice(0, 4) + " m. " + MEN_K[+men.slice(5) - 1] : ""; }
  /* Mėnesiai normalizuotame tekste: „(2024 01 mėn.)“, „2024-01“, „2026M06“, „2024 m. balandžio“; pilna data („2024-01-15“, „2024 m. birželio 28 d.“) - ne */
  function menesiai(s) {
    var out = [], re = /(^|[^\d])(20\d\d)\s*(?:m\s*\.?\s*(0[1-9]|1[0-2])(?!\d)|m\s*\.?\s*([a-z]+)(?![a-z]|\s*\d{1,2}\s*d(\s|\.|,|$))|[\s.\-\/](0[1-9]|1[0-2])(?!\d|\s*[.\-\/]\s*\d))/g, m;
    while ((m = re.exec(s))) {
      var mm = m[3] ? +m[3] : m[6] ? +m[6] : menNr(m[4] || "");
      if (mm) out.push({ men: menKodas(+m[2], mm), poz: m.index + m[1].length });
    }
    return out;
  }
  /* Lentelės antraštės mėnesiai („2024 m. | 2026 m.“ ir „balandis | birželis“ - PDF lentelė eilutėmis) prieš pirmą eilutę */
  function antrastesMen(n, poz) {
    var seg = n.slice(Math.max(0, poz - 300), poz), mn = menesiai(seg);
    if (mn.length >= 2) return { pr: mn[mn.length - 2].men, pb: mn[mn.length - 1].men };
    var y = [], w = [], m, re = /(^|[^\d])(20\d\d)\s*m(?![a-z])/g, rw = /[a-z]+/g;
    while ((m = re.exec(seg))) y.push(+m[2]);
    while ((m = rw.exec(seg))) { var k = menNr(m[0]); if (k) w.push(k); }
    return y.length >= 2 && w.length >= 2 ? { pr: menKodas(y[y.length - 2], w[w.length - 2]), pb: menKodas(y[y.length - 1], w[w.length - 1]) } : null;
  }
  /* Kategorija - toje pačioje ar ankstesnėje eilutėje (PDF eilutės lūžta; Word lentelėje „a | Bendro Indekso ... pradžioje“, „b | Indekso ... pabaigoje“),
     ne toliau kaip 300 ženklų */
  function katEilute(n, poz) {
    var l = n.lastIndexOf("\n", poz - 1), l2 = l > 0 ? n.lastIndexOf("\n", l - 1) : -1, a = Math.max(l2 + 1, poz - 300);
    return katPries(n, poz, poz - a);
  }
  /* Indeksų reikšmės su mėnesiu: „... laikotarpio pradžioje (2024 05 mėn.) | 126.8971“, „... pabaigoje (IPb) | 134,4683 (... indeksas 2026M06)“ ir
     lentelė „Visos statybos sąnaudos 126,976 134,4683 1,0590“ (pradžia, pabaiga, koeficientas; mėnesiai - antraštėje).
     -> [{ kat, k: "pr" | "pb", v, dec, men, poz, ilgis, budas }] */
  var IND_SK = /(^|[^\d.,])(\d{2,3}[.,]\d{1,6})(?!\d)/g;
  /* Metinis HICP vidurkis (2026-12-18): reikšmė su metais, be mėnesio - „indeksas HICP - annual data (...) buvo 123,15; 2023 m.“, „yra 126,07; 2024 m.“,
     G-Procure susitarime „metinio vidurkio reikšmė laikotarpio pradžioje (2024 m.) - 126,0700“. Ankstesni metai - pradžia, vėlesni - pabaiga; metai - kaip
     gruodžio mėnuo („2024-12“, taip pat shared/osp-indeksai.js). Randama tik viena reikšmė - negrąžinama. */
  var HICPM = /(^|[^a-z])hicp[^a-z\n]{0,6}annual\s+data|suderint\w*\s+vartotoju\s+kainu\s+indeks\w*[^a-z\n]{0,3}metini\w*\s+vidurk\w*/;
  function metinesVietos(T) {
    var n = T.n, pagal = {}, m;
    if (!HICPM.test(n)) return [];
    var ne = "(?!\\s*(?:" + Object.keys(MENESIAI).join("|") + "))";
    var re = new RegExp("(?:buvo|yra|lygus|lygi)\\s+(\\d{2,3}[.,]\\d{1,4})\\s*[;,]?\\s*\\(?(20\\d\\d)\\s*m\\." + ne + "|\\((20\\d\\d)\\s*m\\.\\)\\s*-\\s*(\\d{2,3}[.,]\\d{1,4})(?!\\d|\\s*%)", "g");
    while ((m = re.exec(n))) {
      var vt = m[1] || m[4], y = m[2] || m[3], v = +vt.replace(",", ".");
      if (!(v > 20 && v < 1000) || pagal[y]) continue;
      pagal[y] = { kat: "hicpm", v: v, dec: desimtaines(vt), men: y + "-12", poz: m.index + m[0].indexOf(vt), ilgis: vt.length, budas: "metinis" };
    }
    var ys = Object.keys(pagal).sort();
    if (ys.length !== 2) return [];
    pagal[ys[0]].k = "pr"; pagal[ys[1]].k = "pb";
    return [pagal[ys[0]], pagal[ys[1]]];
  }
  function indeksuVietos(T) {
    var met = metinesVietos(T), out = indeksuVietosMen(T);
    if (!met.length) return out;
    /* tos pačios reikšmės, rastos pagal kitas formuluotes („naujausias paskelbtas vartotojų kainų indeksas yra 126,07“), - tas pats metinis vidurkis */
    return met.concat(out.filter(function (x) { return !(vkiKat(x.kat) && met.some(function (y) { return Math.abs(y.v - x.v) < 1e-9; })); }));
  }
  function indeksuVietosMen(T) {
    /* „... pradžioje / pabaigoje“ (statybos sąnaudų indeksai) ir vartotojų kainų indekso formuluotės (nuo 2026-11-30, LITGRID AB paslaugų ir prekių susitarimai):
       „Laikotarpio pradžios datos „CP00 ...“ kainų indeksas (2024 m. lapkričio mėn.) - 97,0287“, „... naujausias paskelbtas „CP00 ...“ kainų indeksas (2026 m. birželio mėn.) – 105,7491“,
       „Indpradžia | 2025-03 | 132,0400“, „Indnaujausias | 136.9500 | ...; 2026-04“ */
    var out = [], n = T.n, re = /(pradzioje|pabaigoje|laikotarpio\s+pradzios|indpradzi\w*|indnaujausi\w*|naujausi\w*)/g, m;
    while ((m = re.exec(n))) {
      var senas = m[1] === "pradzioje" || m[1] === "pabaigoje", ind = /^ind/.test(m[1]), kat = senas ? katEilute(n, m.index) : null;
      if (senas && !kat) continue;
      /* reikšmė - toje pačioje eilutėje (Excel ir Word lentelės eilutė „... | reikšmė“) arba kitoje (PDF eilutė lūžta), iki kabliataškio */
      var nuo = m.index, l1 = n.indexOf("\n", nuo), eil = n.slice(n.lastIndexOf("\n", nuo) + 1, l1 < 0 ? n.length : l1), l2 = l1 < 0 ? -1 : n.indexOf("\n", l1 + 1);
      var gal = eil.indexOf(" | ") >= 0 ? (l1 < 0 ? n.length : l1) : (l2 < 0 ? n.length : l2), seg = n.slice(nuo, Math.min(gal, nuo + 160)), kab = seg.indexOf(";"), sk0 = new RegExp(IND_SK.source, "g"), mm, vp = -1, vt = "";
      if (kab >= 0) seg = seg.slice(0, kab);
      while ((mm = sk0.exec(seg))) {
        var p = mm.index + mm[1].length;
        if (/^\s*(%|proc|eur|€)/.test(seg.slice(p + mm[2].length, p + mm[2].length + 6))) continue;
        var x = +mm[2].replace(",", ".");
        if (x > 20 && x < 1000) { vp = p; vt = mm[2]; }
        break;
      }
      if (vp < 0) continue;
      /* naujos formuluotės: tarp žodžio ir reikšmės - „indeks...“ (ne „naujausia redakcija ... 105,00“), kategorija - ten pat, kitaip eilutėje ar po reikšme */
      if (!senas) {
        if (!ind && !/indeks/.test(n.slice(nuo, nuo + vp))) continue;
        kat = katPries(n, nuo + vp, vp) || katEilute(n, nuo);
        if (!kat) { var le = n.indexOf("\n", nuo + vp); kat = katPo(n.slice(0, le < 0 ? n.length : le), nuo + vp); }
        if (!kat) continue;
      }
      if (out.some(function (x) { return x.poz === nuo + vp; })) continue;
      var nl = n.indexOf("\n", nuo + vp), po = n.slice(nuo + vp + vt.length, nl >= 0 ? Math.min(nl, nuo + vp + vt.length + 80) : nuo + vp + vt.length + 80);
      var mn = menesiai(n.slice(nuo, nuo + vp)), mn2 = mn.length ? mn : menesiai(po);
      /* tarp žodžio ir reikšmės - skirtingi mėnesiai („naujausia ... reikšmė yra 2026 m. balandžio mėn. ... reikšmė 2025 m. kovo mėn. yra 132,04“, LITGRID AB
         tiekėjo raštas, 2026-11-30): reikšmė priklauso paskutiniam mėnesiui, o ar tai pradžia, ar pabaiga, iš žodžio nustatyti negalima - praleidžiama */
      if (mn.some(function (x) { return x.men !== mn[0].men; })) continue;
      out.push({ kat: kat, k: /pradz/.test(m[1]) ? "pr" : "pb", v: +vt.replace(",", "."), dec: desimtaines(vt), men: mn2.length ? mn2[0].men : null, poz: nuo + vp, ilgis: vt.length, budas: "zodis" });
    }
    if (/indeks/.test(n)) {
      var re2 = /(^|[^\d.,])(\d{2,3}[.,]\d{1,6})(\s*\|\s*|\s+)(\d{2,3}[.,]\d{1,6})(\s*\|\s*|\s+)([0-2][.,]\d{2,10})(?!\d)/g, q, lent = [];
      while ((q = re2.exec(n))) {
        var p0 = q.index + q[1].length, a1 = q[2], b1 = q[4], pr = +a1.replace(",", "."), pb = +b1.replace(",", "."), K = +q[6].replace(",", ".");
        re2.lastIndex = p0 + a1.length;
        if (!(pr > 20 && pr < 1000 && pb > 20 && pb < 1000) || Math.max(desimtaines(a1), desimtaines(b1)) < 3 || Math.abs(K - pb / pr) > 0.005 * K) continue;
        var kt = katEilute(n, p0);
        if (!kt || !/(ipr|ipb|pradzi|pabaig|reiksm)/.test(n.slice(Math.max(0, p0 - 800), p0 + 400))) continue;
        if (out.some(function (x) { return x.poz === p0; })) continue;
        lent.push({ kat: kt, k: "pr", v: pr, dec: desimtaines(a1), men: null, poz: p0, ilgis: a1.length, budas: "lentele" }, { kat: kt, k: "pb", v: pb, dec: desimtaines(b1), men: null, poz: p0 + a1.length + q[3].length, ilgis: b1.length, budas: "lentele" });
      }
      if (lent.length) { var h = antrastesMen(n, lent[0].poz); if (h) lent.forEach(function (x) { x.men = h[x.k]; }); out = out.concat(lent); }
    }
    return out;
  }
  /* Indeksų reikšmės laikotarpio pradžioje ir pabaigoje - pirmoji kiekvienos rūšies */
  function indeksai(T) {
    var out = {};
    indeksuVietos(T).forEach(function (r) {
      var x = out[r.kat] = out[r.kat] || {};
      if (x[r.k] != null) return;
      x[r.k] = r.v; x[r.k + "Poz"] = r.poz; x[r.k + "Dec"] = r.dec; x[r.k + "Men"] = r.men; x[r.k + "Ilgis"] = r.ilgis;
    });
    return out;
  }
  /* Pokyčiai procentais: „pokytis yra 5,57 %“, „pakito 5,5738 proc.“, „pokytis procentais | 5.5738%“ */
  function pokyciai(T) {
    var out = {}, re = /(pokyt\w*|pakit\w*)[^\d\n]{0,40}?(-?\d{1,3}[.,]\d{1,6})\s*(%|proc)/g, m;
    while ((m = re.exec(T.n))) {
      var kat = katPries(T.n, m.index, 160);
      if (!kat) continue;
      if (out[kat] == null) out[kat] = { v: +m[2].replace(",", "."), dec: desimtaines(m[2]), poz: m.index, ilgis: m[0].length };
    }
    return out;
  }
  /* Vartotojų kainų indekso pokyčio teiginiai (visi, ne tik pirmas): „VKĮ pokytis – 8,72 %“, „Kainų pokytis pagal Vartotojų kainų indeksą „CP00 ...“ – 1,0898 %“,
     „apskaičiuotas kainų lygio pokytis sudaro 3,7186 %“. Tarp žodžio ir reikšmės - be kitų skaičių (išskyrus „CP00“) ir be kabliataškio;
     sutarties sąlygos riba („pakinta 7,5 % arba daugiau“, „daugiau kaip 5 %“) - ne teiginys. Kategorija - nuo 80 ženklų prieš žodį iki reikšmės (gali nebūti). */
  function vkiTeiginiai(T) {
    var out = [], n = T.n, re = /(pokyt\w*|pakit\w*)/g, m;
    while ((m = re.exec(n))) {
      var a0 = m.index + m[0].length, seg = n.slice(a0, a0 + 170).replace(/cp00/g, "cpxx"), mm = /(-?\d{1,3}[.,]\d{1,6})\s*(%|proc)/.exec(seg);
      if (!mm) continue;
      var pre = seg.slice(0, mm.index), poz = a0 + mm.index, po = n.slice(poz + mm[0].length, poz + mm[0].length + 24);
      if (/\d|;/.test(pre) || /\n\s*[-\u2022]/.test(pre)) continue;
      /* „taikomas kainų pokytis k = 3,7 %“ - suapvalintas k (tikrinamas kaip a.kProc), ne indekso pokytis */
      if (/(^|[^a-z])k\s*=\s*$/.test(pre)) continue;
      /* „Pokytis nuo pradinės kainos 3,69 %“ (G-Procure pagrindimas) - Sutarties kainos, ne indekso pokytis */
      if (/^\s*nuo\s+(pradin\w*|sutarties)\s+(sutarties\s+)?kain/.test(pre)) continue;
      /* ribos teiginiai („pakinta 7,5 % arba daugiau“, „viršija ... minimalią 7,5 proc. ribą“, „pokytis ≥ 7,5 %“) - ne apskaičiuotas pokytis */
      if (/^\s*\.?\s*((arba|ir)\s+daugiau|rib)/.test(po) || /(daugiau|mazesn\w*|maziau)\s+kaip|virsij\w*|[\u2265\u2264<>]|minimal\w*|rib\w*/.test(pre)) continue;
      out.push({ kat: katPries(n, poz, poz - Math.max(0, m.index - 80)), v: +mm[1].replace(",", "."), dec: desimtaines(mm[1]), poz: poz, ilgis: mm[1].length });
      re.lastIndex = poz + mm[0].length;
    }
    return out;
  }
  /* Word lauko klaidos tekste (neveikianti kryžminė nuoroda ar žymelė): „Error! Bookmark not defined.“, „Klaida! Nuorodos šaltinis nerastas.“ */
  function laukuKlaidos(T) {
    var out = [], re = /(error!\s+(bookmark not defined|reference source not found)|klaida!\s+(zymele neapibrezta|nuorodos saltinis nerastas))\.?/g, m;
    while ((m = re.exec(T.n))) out.push({ poz: m.index, ilgis: m[0].length, txt: T.t.substr(m.index, m[0].length) });
    return out;
  }
  /* Kainos perskaičiavimo sumos: atlikta (užaktuota) ir neatlikta (perskaičiuojama) dalis */
  function perskaiciavimoSumos(T) {
    var o = {};
    sumosSuValiuta(T).concat(lentelesSumos(T)).forEach(function (s) {
      var p = T.n.slice(Math.max(0, s.nuo - 160), s.nuo);
      if (o.neatlikta == null && (/(neatlikt\w* darbu verte|neatlikt\w* (darbu|paslaugu|sutarties) (dalies )?vert\w*[^\n]{0,40}perskaiciuo|likusi sutarties suma iki indeks|kuriai taikomas perskaiciavimas|neispirkt\w* sutarties dal\w*[^\n]{0,40}(verte|kaina|suma))/.test(p.slice(-120)) ||
        /* „Neįvykdytos Pirkimo sutarties dalies vertė yra 27 593,17 Eur“, „Neišpirkta / neapmokėta Sutarties dalis, Eur be PVM | ...“ (be kitų skaičių tarp žodžių ir sumos) */
        /(neivykdyt\w* (pirkimo )?sutarties dal\w* vert\w*|neispirkta \/ neapmoketa (sutarties )?dalis)[^\d]{0,40}$/.test(p))) o.neatlikta = { v: s.v, poz: s.nuo };
      else if (o.atlikta == null && (/(atlikes darbu uz|uzaktuota suma)/.test(p.slice(-90)) || /(atlikt\w* ir apmoket\w* (paslaugu |darbu |prekiu )?dal\w*|faktiskai gauta \/ apmoketa (sutarties )?dalis)[^\d]{0,90}$/.test(p))) o.atlikta = { v: s.v, poz: s.nuo };
      else if (o.likutisPo == null && /likusi sutarties suma po indeks/.test(p.slice(-80))) o.likutisPo = { v: s.v, poz: s.nuo };
      /* perskaičiuota visa Sutarties vertė be PVM - kai susitarime nėra sumų su PVM: „bendra perskaičiuota Pirkimo sutarties vertė sudaro: 29 680,00 Eur + 277 751,37 Eur = 307 431,37 Eur“ */
      else if (o.nauja == null && /bendra perskaiciuota (pirkimo )?sutarties vert\w*([^\d]{0,30}|[^\n]{0,80}=\s*)$/.test(p) && !/^\s*(eur|€)?\s*\+/.test(T.n.slice(s.iki, s.iki + 12))) o.nauja = { v: s.v, poz: s.nuo };
    });
    return o;
  }
  /* Lentelės eilutės „Pavadinimas | suma“ (Excel ar Word aktas) - sumos be valiutos ženklo */
  function lentelesSumos(T) {
    var out = [];
    T.blokai.forEach(function (b) {
      if (b.text.indexOf(" | ") < 0) return;
      var cells = b.text.split(" | "), poz = b.nuo;
      for (var i = 0; i < cells.length; i++) {
        var c = cells[i].trim(), at = T.t.indexOf(c, poz);
        if (at < 0) continue;
        poz = at + c.length;
        if (i && /^-?\d{1,3}(?:,\d{3})*\.\d{2}$|^-?\d{1,3}(?:\s\d{3})*,\d{2}$/.test(c)) { var v = suma(c); if (v != null) out.push({ v: v, nuo: at, iki: at + c.length, txt: c }); }
      }
    });
    return out;
  }
  /* Kainos perskaičiavimo žiniaraštis - faktiškai taikytas koeficientas = po / prieš. Trys LITGRID AB formatai (patikra su paskelbtais susitarimais 2026-11-30):
     A - eilutė „... | likutis | koeficientas | likutis po“;
     B - eilutė pagal sąnaudų rūšį („Medžiagos“, „6.1 | Mašinų ir mechanizmų darbas“) su suma prieš ir po perskaičiavimo (ir be koeficiento langelio): pora atpažįstama pagal susitarime nurodytą koeficientą (kand);
     C - stulpelių poros „Medžiagos | Medžiagos indeksuotos | Mašinų ... | ... indeksuotas | ...“ (antraštė), eilutės - tik darbų (po porų eina mato vienetas), ne grupių sumos. */
  function pinig(c) { return /^-?(\d{1,3}(,\d{3})+|\d+)(\.\d{1,4})?$/.test(c) || /^-?(\d{1,3}(\s\d{3})+|\d+),\d{1,4}$/.test(c); }
  function katLangelio(c) { var x = norm(c); if (!x || x.length > 70) return null; for (var j = 0; j < 3; j++) if (KAT[j][1].test(x)) return KAT[j][0]; return null; }
  /* Turto grupės eilutė be skaidymo: po jos iki kitos eilutės su kodu (ar sumos eilutės) nėra sąnaudų rūšių eilučių */
  function lapas(T, bi) {
    var lap = T.blokai[bi].loc && T.blokai[bi].loc.sheet;
    for (var i = bi + 1; i < T.blokai.length && i < bi + 40; i++) {
      var b = T.blokai[i];
      if (lap != null && b.loc && b.loc.sheet !== lap) return true;
      var c = b.text.split(" | ").map(function (x) { return x.trim(); });
      if (/^\d{6}$/.test(c[0]) || /kain\w*\s+(eur\s+)?be\s+pvm|is\s+viso|^viso/.test(norm(c[0]))) return true;
      var l0 = /^\d+(\.\d+)*\.?$/.test(c[0]) || pinig(c[0]) ? 1 : 0;
      if (katLangelio(c[l0])) return false;
    }
    return true;
  }
  /* Sumų eilutė („Iš viso“, „Iš viso: Medžiagos ir gaminiai“, „Iš jų“) - ne žiniaraščio ar įkainių eilutė: pirmas langelis su žodžiais (2026-12-01, savininko patikra:
     G-Procure Excel priedo „Iš viso: rūšis“ eilutės duodavo klaidą „koeficientu 0,998, o susitarime - 0,998“, sintetinė „Iš viso“ - dvigubą sumą) */
  var SUMOS_EIL_RE = /^(is\s+viso|viso|is\s+ju|tarpine\s+suma|bendra\s+suma|suma\s+is\s+viso|total|subtotal)(?![a-z])/;
  function sumosEilute(c) {
    for (var i = 0; i < c.length && i < 4; i++) { var x = norm(c[i]); if (/[a-z]{3,}/.test(x)) return SUMOS_EIL_RE.test(x.replace(/^[\d.\s]+(?=[a-z])/, "")); }
    return false;
  }
  /* G-Procure vidaus palyginimo lapas („Kitos Šalies žiniaraščio palyginimas su Sutarties forma“) - kitos Šalies sumos ir skirtumai, ne perskaičiavimo duomenys */
  var GP_PALYGINIMAS = "kitos salies ziniarascio palyginimas su sutarties forma";
  function praleidziamiLapai(T) {
    var o = {}, viskas = false;
    T.blokai.forEach(function (b) { if (norm(b.text).indexOf(GP_PALYGINIMAS) === 0) { if (b.loc && b.loc.sheet != null) o[b.loc.sheet] = true; else viskas = true; } });
    return function (b) { return viskas || (b.loc && b.loc.sheet != null && o[b.loc.sheet] === true); };
  }
  function ziniarastis(T, kand) {
    var eil = [], koef = /koeficient/.test(T.n), perskaic = koef || /indeks|perskaiciav/.test(T.n), poros = null, praleisti = praleidziamiLapai(T);
    kand = kand || {};
    T.blokai.forEach(function (b, bi) {
      if (b.text.indexOf(" | ") < 0 || praleisti(b)) return;
      var c = b.text.split(" | ").map(function (x) { return x.trim(); }), i, j;
      if (sumosEilute(c)) return;
      /* C: antraštė su stulpelių poromis */
      var tvarka = [];
      for (i = 0; i < c.length - 1; i++) { var k1 = katLangelio(c[i]), k2 = katLangelio(c[i + 1]); if (k1 && k1 === k2 && /indeksuot/.test(norm(c[i + 1])) && !/indeksuot/.test(norm(c[i]))) { tvarka.push(k1); i++; } }
      if (tvarka.length >= 2) { poros = tvarka; return; }
      /* A: tik dokumente, kuriame minimas koeficientas: kitaip kiekių stulpeliai („0.00 | 2.00 | 4.00“) atrodo kaip „likutis | K | likutis po“ */
      if (koef) {
        for (i = 1; i < c.length - 1; i++) {
          if (!/^[0-2][.,]\d{2,6}$/.test(c[i]) || /^\d[.,]0+$/.test(c[i])) continue;
          var k = +c[i].replace(",", "."), H = suma(c[i - 1]), J = suma(c[i + 1]);
          if (!(k > 0.5 && k < 2.5) || H == null || J == null || !/\d[.,]\d{2}$/.test(c[i - 1]) || !/\d[.,]\d{2}$/.test(c[i + 1])) continue;
          if (H <= 0.005) continue;
          var r = J / H;
          if (Math.abs(r - k) / k > 0.01) continue;
          var kat = null, pav = norm(c[0] + " " + (c[1] || ""));
          for (j = 0; j < KAT.length - 1; j++) if (KAT[j][1].test(pav)) { kat = KAT[j][0]; break; }
          eil.push({ H: H, J: J, k: k, kDec: desimtaines(c[i]), r: r, kat: kat, loc: b.loc, poz: b.nuo, pav: c[0], budas: "A" });
          return;
        }
      }
      if (!perskaic) return;
      /* C: darbų eilutė - pirmas 2n sumų langelių ruožas, po kurio eina mato vienetas */
      if (poros) {
        for (i = 0; i < c.length; i++) {
          if (!pinig(c[i])) continue;
          var n = 0; while (i + n < c.length && pinig(c[i + n])) n++;
          if (n === poros.length * 2 && i + n < c.length && /^[a-z\u0105-\u017e0-9.\/]{1,8}$/i.test(c[i + n])) {
            poros.forEach(function (kat, q) {
              var x = suma(c[i + 2 * q]), y = suma(c[i + 2 * q + 1]);
              if (x == null || y == null || x <= 0.005 || !(y / x > 0.5 && y / x < 2.5)) return;
              eil.push({ H: x, J: y, k: null, kDec: null, r: y / x, kat: kat, loc: b.loc, poz: b.nuo, pav: c[0], budas: "C" });
            });
            return;
          }
          i += n - 1;
          if (i + 1 >= c.length) break;
        }
        return;
      }
      /* B: eilutė pagal sąnaudų rūšį; pora - kurios santykis artimiausias susitarime nurodytam koeficientui.
         Turto grupės eilutė be sąnaudų rūšių skaidymo („190070 | Apsauginės ... sistemos | 93,000.00 | 57400 | 35,600.00 | 34487.55 | ...“; Rudaminos TP, 2026-11-30)
         - tik pogrupio kodas (ne „...0000“ - tai grupės suma) ir tik kai po ja iki kito kodo nėra sąnaudų rūšių eilučių; rūšis - pagal artimiausią koeficientą */
      var l0 = /^\d+(\.\d+)*\.?$/.test(c[0]) || pinig(c[0]) ? 1 : 0, kb = katLangelio(c[l0]), K = kb && kand[kb], visos = null;
      if (!kb) {
        if (!/^\d{6}$/.test(c[0]) || /0000$/.test(c[0]) || !lapas(T, bi)) return;
        visos = Object.keys(kand).filter(function (q) { return kand[q] && kand[q].length; });
        if (!visos.length) return;
      } else if (!K || !K.length) return;
      var geriausia = null;
      for (i = l0 + 1; i < c.length; i++) {
        if (!pinig(c[i])) continue;
        var x = suma(c[i]);
        if (x == null || x <= 0.005) continue;
        for (j = i + 1; j < c.length; j++) {
          if (!pinig(c[j])) continue;
          var y = suma(c[j]);
          if (y == null || Math.abs(y - x) < 0.005) continue;
          var rr = y / x;
          /* indeksų lentelė („medžiagų ir gaminių | 124.93 | 121.0297 | -3.12“) - ne žiniaraščio eilutė */
          if (x > 20 && x < 1000 && y > 20 && y < 1000 && (desimtaines(c[j]) >= 4 || (j + 1 < c.length && /^-?\d{1,3}([.,]\d+)?$/.test(c[j + 1]) && Math.abs(+c[j + 1].replace(",", ".") - (rr - 1) * 100) < 0.01))) continue;
          (visos || [kb]).forEach(function (q) { kand[q].forEach(function (kv) { var d = Math.abs(rr - kv); if (d <= 0.0006 && (!geriausia || d < geriausia.d)) geriausia = { d: d, H: x, J: y, r: rr, kat: q }; }); });
        }
      }
      if (geriausia) eil.push({ H: geriausia.H, J: geriausia.J, k: null, kDec: null, r: geriausia.r, kat: geriausia.kat, loc: b.loc, poz: b.nuo, pav: visos ? c[0] + " " + (c[1] || "") : c[l0], budas: "B" });
    });
    return eil;
  }
  /* Perskaičiuotų įkainių lentelė (prekių ir paslaugų sutartys): eilutėje du gretimi sumų langeliai, kurių santykis artimas 1 + k / 100 */
  function ikainiuEilutes(T, k) {
    var out = [], f = 1 + k / 100, SUM = /(\d{1,3}(?:[ .]\d{3})*,\d{2}|\d{1,3}(?:,\d{3})*\.\d{2}|\d+[.,]\d{2})/.source;
    var rePdf = new RegExp("(^|\\s)" + SUM + "\\s*(?:€|eur)\\s+" + SUM + "\\s*(?:€|eur)\\s*$", "i"), praleisti = praleidziamiLapai(T);
    T.blokai.forEach(function (b) {
      if (praleisti(b)) return;
      /* PDF eilutė „... 1 aptarnavimas 105,00 € 110,57 €“ (įkainis ir perskaičiuotas įkainis eilutės gale) */
      if (b.text.indexOf(" | ") < 0) {
        /* PDF blokas - puslapis: tikrinama kiekviena eilutė */
        var nuo0 = 0;
        b.text.split("\n").forEach(function (eil) {
          var mp = rePdf.exec(eil), pz = b.nuo + nuo0;
          nuo0 += eil.length + 1;
          if (!mp || sumosEilute([eil.slice(0, mp.index)])) return;
          var x0 = suma(mp[2]), y0 = suma(mp[3]);
          if (x0 != null && y0 != null && x0 > 0.005 && Math.abs(y0 / x0 - f) <= 0.004) out.push({ x: x0, y: y0, dec: Math.max(desimtaines(mp[3]), 2), poz: pz, pav: eil.slice(0, mp.index).trim() });
        });
        return;
      }
      /* langeliai su valiuta („8 139,70 Eur“) - be jos */
      var c = b.text.split(" | ").map(function (x) { return x.trim().replace(/\s*(eur|€)$/i, ""); });
      /* sumų eilutė ir indeksų lentelė („Vartotojų kainų indeksas | 100,6088 | 105,9805 | 5,34 | 5,3“ - G-Procure skaičiavimo dokumentas) - ne įkainiai */
      if (sumosEilute(c) || /indeks/.test(norm(c[0]))) return;
      /* Excel langelis be skaičių formato - JS skaičius („2328.6799999999998“, „2736.9“; eksploatavimo įkainių failas, 2026-12-01 savininko patikra) */
      var xl = b.loc && b.loc.sheet != null;
      var sk2 = function (t) {
        if (/\d[.,]\d{2,4}$/.test(t)) return { v: suma(t), dec: desimtaines(t) };
        if (!xl || !/^\d+(\.\d+)?$/.test(t)) return null;
        var v = parseFloat(t), c2 = Math.round(v * 100);
        return Math.abs(v * 100 - c2) < 1e-6 ? { v: c2 / 100, dec: 2, sveikas: t.indexOf(".") < 0 } : null;
      };
      for (var i = 1; i < c.length - 1; i++) {
        var X = sk2(c[i]), Y = sk2(c[i + 1]);
        /* du sveiki skaičiai (kiekiai „17 | 20“) - ne įkainių pora */
        if (!X || !Y || (X.sveikas && Y.sveikas)) continue;
        var x = X.v, y = Y.v;
        if (x == null || y == null || x <= 0.005) continue;
        if (Math.abs(y / x - f) > 0.004) continue;
        var pv = c.filter(function (q, j) { return j < i && /[a-ząčęėįšųūž]{3,}/i.test(q) && !/^(vnt|kompl|kpl|komplektas|val|mėn)\.?$/i.test(q) && !/kain/i.test(q); });
        out.push({ x: x, y: y, dec: Math.max(Y.dec, 2), poz: b.nuo, pav: pv.length ? pv.slice(0, 3).filter(function (q, j, v) { return v.indexOf(q) === j; }).join(" ") : c[0] });
        break;
      }
    });
    return out;
  }
  function placeholderiai(T) {
    var out = [], re = /(_{3,}|>{4,}|\[\s*\.{3}\s*\]|\b20\d?_{1,2}|\bX{4,}\b|\b\d{4} m\. [a-ząčęėįšųūž]+ d\.)/gm, m;
    while ((m = re.exec(T.t))) out.push({ txt: m[0], poz: m.index });
    return out;
  }
  function priedai(T) {
    var n = T.n, i = Math.max(n.lastIndexOf("pridedama"), n.lastIndexOf("susitarimo priedai"));
    if (i < 0) return { sarasas: [], poz: -1 };
    var seg = T.t.slice(i, i + 1600), iki = norm(seg).search(/vardu:|parasai|\n\s*uzsakov/);
    if (iki > 0) seg = seg.slice(0, iki);
    /* numeruotas („8.1.“, „1)“) arba su ženkleliais (Word numeracija perskaičius - „•“): ženklelių k-asis elementas - k-asis priedas */
    /* atskira antraštė „Susitarimo priedai:“ - ir paprasti numeriai „1.“ (LITGRID AB susitarimas, 2026-12-01) */
    var antr = /^susitarimo priedai\s*:?[^\S\n]*\n/.test(n.slice(i, i + 40));
    var items = [], re = antr ? /(?:^|\n)[^\S\n]*(\d+\.\d+\.?|\d+[.)]|[\u2022\u25aa\u25e6\u25cf\u00b7]|-(?=[^\S\n]))\s*([^\n]+)/g : /(?:^|\n)[^\S\n]*(\d+\.\d+\.?|\d+\)|[\u2022\u25aa\u25e6\u25cf\u00b7]|-(?=[^\S\n]))\s*([^\n]+)/g, m;
    while ((m = re.exec(seg))) items.push({ nr: /^\d/.test(m[1]) ? m[1] : (items.length + 1) + ")", tekstas: m[2].trim(), poz: i + m.index });
    return { sarasas: items, poz: i };
  }
  function tipai(n) {
    var o = {};
    if (/indeks/.test(n) && /perskaic/.test(n)) o.ind = true;
    if (/papildom\w* (darb|paslaug|prek)/.test(n)) o.pap = true;
    if (/atsisak\w* (darb|paslaug|prek|dalies)/.test(n)) o.ats = true;
    /* „pratęsti“, „pratęstas“ ir „pratęsiamas“, „pratęsimas“; ne cituojama Sutarties sąlyga „Šis terminas ... gali būti pratęstas“ (2026-12-01, savininko patikra) */
    var reT = /prates[ti]\w*[^.]{0,80}termin|termin\w*[^.]{0,80}prates[ti]/g, mT;
    while ((mT = reT.exec(n))) {
      if (!/gali\s+(buti\s+)?prates|galima\s+prates|gali\s+prates/.test(n.slice(Math.max(0, mT.index - 25), mT.index + mT[0].length + 12))) { o.ter = true; break; }
      reT.lastIndex = mT.index + 1;
    }
    /* perkantysis subjektas prisiima tiekėjo įsipareigojimus subtiekėjams (PĮ 97 str. 1 d. 4 p. c papunktis) - Šalies pakeitimas, ne subtiekėjo pasitelkimas */
    var subIsip = /prisiima\w*[^.]{0,120}isipareigojim\w*[^.]{0,80}(subtiekej|subrangov)|(subtiekej|subrangov)\w*\s+atzvilgiu\s+prisiem/.test(n);
    if (!subIsip && /subtiekej|subrangov/.test(n) && /(pakeist|pakeic|itrauk|pasitelk|keiciam|keist)/.test(n)) o.sub = true;
    if (subIsip || /perima\w*[^.]{0,80}teises ir pareigas|reorganiz/.test(n)) o.salis = true;
    return o;
  }
  function utc(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ""); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : null; }
  function dienuTarp(a, b) { var x = utc(a), y = utc(b); return x == null || y == null ? null : Math.round((y - x) / 864e5); }
  function pridekDienas(iso, n) { var x = utc(iso); return x == null ? "" : new Date(x + n * 864e5).toISOString().slice(0, 10); }
  var DATA_RE = /\d{4}\s*m\.\s*[a-z]+\s+\d{1,2}\s*d\./g;
  /* Tarpas tame pačiame punkte: be „;“ ir be naujo punkto pradžios eilutėje („b)“, „5.“, „5.1.“) - PDF eilutės laužomos sakinio viduryje */
  function vienasPunktas(seg) { return !/;|\n\s*([a-z]\)|\d+(\.\d+)*\.\s)/.test(seg); }
  /* Tiekėjo (Šalies) kreipimosi dėl kainos perskaičiavimo data: data prieš žodį „kreipėsi“ / „prašymą“ (iki 140 ženklų, tame pačiame sakinyje) arba po jo */
  function prasymoData(n) {
    var re = /kreipesi|kreipimasi|kreipimusi|prasym\w*\s+(?:pakeisti|perskaiciuoti|perziureti|del)|prase\s+(?:pakeisti|perskaiciuoti|perziureti)/g, m;
    while ((m = re.exec(n))) {
      var a0 = Math.max(0, m.index - 140), seg = n.slice(a0, m.index), md, last = null;
      DATA_RE.lastIndex = 0;
      while ((md = DATA_RE.exec(seg))) last = md;
      if (last && vienasPunktas(seg.slice(last.index))) return { data: dataIs(n, a0 + last.index), poz: a0 + last.index, ilgis: last[0].length };
      var po = n.slice(m.index, m.index + 90), mp = /\d{4}\s*m\.\s*[a-z]+\s+\d{1,2}\s*d\./.exec(po);
      if (mp && vienasPunktas(po.slice(0, mp.index))) return { data: dataIs(n, m.index + mp.index), poz: m.index + mp.index, ilgis: mp[0].length };
    }
    return null;
  }
  /* Viešųjų pirkimų įstatymo (VPĮ) ir Pirkimų įstatymo (PĮ) paminėjimai. „VPĮ / PĮ“, „VPĮ ir PĮ“ (formos tekstas abiem įstatymams) - neskaičiuojami. */
  function istatymuMinejimai(n) {
    var out = { VPI: [], PI: [] }, m;
    function poroje(p, il) {
      return /^\s*(\/|,|ir|ar|arba)\s*(v?pi|psi)([^a-z\d]|$)/.test(n.slice(p + il, p + il + 14)) || /(^|[^a-z\d])(v?pi|psi)\s*(\/|,|ir|ar|arba)\s*$/.test(n.slice(Math.max(0, p - 14), p));
    }
    var reV = /(^|[^a-z\d])vpi(?=[^a-z\d]|$)|viesuju\s+pirkimu\s+istatym\w*/g;
    while ((m = reV.exec(n))) { var p = m.index + (m[1] || "").length, il = m[0].length - (m[1] || "").length; if (!poroje(p, il)) out.VPI.push({ poz: p, ilgis: il }); }
    var reP = /(^|[^a-z\d])(pi|psi)(?=[^a-z\d]|$)|pirkimu,?\s+atliekamu\s+vandentvarkos|perkanciuju\s+subjektu,?\s+istatym\w*|(^|[^a-z])pirkimu\s+istatym\w*/g;
    while ((m = reP.exec(n))) {
      var pre = m[1] != null ? m[1] : m[3] != null ? m[3] : "", q = m.index + pre.length, ql = m[0].length - pre.length;
      if (/^pirkimu\s+istatym/.test(m[0].slice(pre.length)) && /viesuju\s+$/.test(n.slice(Math.max(0, q - 10), q))) continue;
      /* trumpinys „PĮ“ - tik kai šalia straipsnis, nuostatos ar „pagal“ (kitaip gali būti kas kita) */
      if (m[2] && !/^\s*\d+\s*(str|straipsn)|^\s*(nuostat|reikalavim)/.test(n.slice(q + ql, q + ql + 20)) && !/(pagal|vadovaujant\w*|laikantis)\s*$/.test(n.slice(Math.max(0, q - 20), q))) continue;
      if (!poroje(q, ql)) out.PI.push({ poz: q, ilgis: ql });
    }
    return out;
  }
  /* „Perskaičiuoti įkainiai taikomi tik užsakymams, pateiktiems po šio Susitarimo pasirašymo“ / „... nuo Susitarimo įsigaliojimo“ */
  function taikymasPoSusitarimo(n) {
    var res = [/(?:ikain|kain)\w*[^;]{0,160}?taikom\w*[^;]{0,120}?(?:po|nuo)\s+(?:sio\s+)?susitarimo\s+(?:pasirasym|isigaliojim|sudarym)\w*/g,
      /(?:po|nuo)\s+(?:sio\s+)?susitarimo\s+(?:pasirasym|isigaliojim|sudarym)\w*[^;]{0,120}?taikom\w*[^;]{0,40}?(?:ikain|kain)\w*/g], m;
    for (var i = 0; i < res.length; i++) while ((m = res[i].exec(n))) { if (vienasPunktas(m[0])) return { poz: m.index, ilgis: m[0].length }; res[i].lastIndex = m.index + 1; }
    return null;
  }
  function analizuok(docs) {
    var T = (Array.isArray(docs) ? docs : []).filter(function (d) { return d && d.parseStatus !== "failed"; }).map(tekstas);
    var a = { dokumentai: T.map(function (x) { return x.vardas; }), pagrindinis: -1, priedai: [] };
    /* PDF be teksto sluoksnio (skenuoti) - patikra jų neperskaito; pasakoma, ne „susitarimas nerastas“ (pilotas 2026-11-30: 10 iš 50 paskelbtų) */
    a.skenuoti = (Array.isArray(docs) ? docs : []).filter(function (d) { return d && d.ext === "pdf" && (d.warnings || []).some(function (w) { return /skenuot|scanned/i.test(w); }); }).map(function (d) { return d.name; });
    var best = -1, bal = 2;
    T.forEach(function (x, i) { var b = pagrindinioBalas(x); if (b > bal || (b === bal && best < 0 && b >= 3)) { bal = b; best = i; } });
    if (best < 0) return a;
    a.pagrindinis = best;
    var P = T[best], n = P.n, h = n.slice(0, 700);
    var mNr = /susitarimas\s+nr\.?\s*(\d{1,3})/.exec(h);
    a.susitarimoNr = mNr ? +mNr[1] : null;
    /* ir „... SUTARTIES 24VP-SUT-194“ (be „Nr.“) bei „... SUTARTIS NR. 24VP-SUT-147 PAKEITIMO“ (vardininkas) - pilotas su LITGRID AB susitarimais 2026-11-30 */
    var mSut = /sutarties\s+nr\.?\s*([a-z0-9][a-z0-9\-\/]{2,30}[a-z0-9])/.exec(h) || /sutar(?:ties|tis)\s+(?:nr\.?\s*)?([a-z0-9]*\d[a-z0-9]*[\-\/][a-z0-9\-\/]{1,30}[a-z0-9])/.exec(h);
    a.sutartisVardininku = !!(mSut && /^sutartis/.test(mSut[0]) && /pakeitim/.test(h.slice(mSut.index, mSut.index + mSut[0].length + 40)));
    a.sutartisPoz = mSut ? mSut.index : -1;
    a.sutartiesNr = mSut ? P.t.substr(mSut.index + mSut[0].length - mSut[1].length, mSut[1].length).toUpperCase() : "";
    /* registracijos numeris po susitarimo datos („2026 m. gegužės 22 d. Nr. 26VP-SUTP-58“) - paskelbtame pakeitimų sąraše tai šis susitarimas */
    /* numeris - toje pačioje eilutėje ir su skaitmeniu (neįrašius - kitoje eilutėje būna vieta „Vilnius“) */
    var mReg = /\d{4}\s*m\.\s*[a-z]+\s+(?:\d{1,2}\s*)?d\.\s*nr\.?[ \t]*([a-z0-9][a-z0-9\-\/]{3,30}[a-z0-9])/.exec(h);
    if (mReg && !/\d/.test(mReg[1])) mReg = null;
    a.susitarimoReg = mReg ? P.t.substr(mReg.index + mReg[0].length - mReg[1].length, mReg[1].length).toUpperCase() : "";
    /* „dėl 2024 m. rugpjūčio 2 d. ... SUTARTIES“, „prie 2024-06-07 ... SUTARTIES“; skaičiais - tik kai toliau eina „sutarties“ (kitaip tai gali būti
       kito dokumento data, pvz. „dėl 2026-08-17 prašymo“) */
    var mDel = /del\s+(\d{4}\s*m\.)/.exec(h) || /(?:prie|del)\s+(\d{4}\s*m\.(?=\s*[a-z]+\s+\d{1,2}\s*d\.[^.;]{0,250}?\bsutarties\b)|\d{4}([-.])\d{2}\2\d{2}(?=[^\d.;](?!\s*(?:prasym|rast))[^.;]{0,250}?\bsutarties\b))/.exec(h);
    a.sutartiesData = mDel ? dataIs(n, mDel.index + mDel[0].indexOf(mDel[1])) : "";
    var mSud = /salys\s+(\d{4}\s*m\.\s*[a-z]+\s+\d{1,2}\s*d\.|\d{4}([-.])\d{2}\2\d{2})\s+sudare/.exec(n);
    a.sudareData = mSud ? dataIs(n, mSud.index + 6) : "";
    /* ketvirtas pilotas 2026-12-07: susitarimo data (antraštėje prieš „Nr.“), tiekėjo prašymo data, įstatymų paminėjimai, statistikos šaltinis ir
       perskaičiuotų kainų taikymo pradžia - patikroms (a)-(d) ir 30 dienų terminui */
    var mSD = /\d{4}\s*m\.\s*[a-z]+\s+\d{1,2}\s*d\.\s*nr\b/.exec(h);
    a.susitarimoData = mSD ? dataIs(n, mSD.index) : "";
    a.prasymas = prasymoData(n);
    a.istatymai = istatymuMinejimai(n);
    var mStat = /statistikos\s+departament\w*/.exec(n);
    a.statDep = mStat ? { poz: mStat.index, ilgis: mStat[0].length } : null;
    a.taikymasPo = taikymasPoSusitarimo(n);
    var mPav = /(?:d\.|(?:prie|del)\s+\d{4}[-.]\d{2}[-.]\d{2})\s+(.+?)\s+sutarties\s+nr\./.exec(h.replace(/\n/g, " "));
    a.pavadinimas = mPav ? mPav[1] : "";
    a.tipai = tipai(n);
    /* Šalys: „(toliau - „Užsakovas“)“ ir juridinio asmens kodai - formai pasiūlyti ir pirkimo vykdytojui atpažinti */
    /* ir be kabučių „(toliau – Užsakovas)“ (LITGRID AB susitarimas, 2026-12-01); „(toliau - Sutartis)“ ir kitos sąvokos - ne Šalys */
    var reS = /\(toliau\s*[-\u2013\u2014]\s*[\u201e"]?([a-z\u0105-\u017e]+)[\u201c"]?\)/gi, ms, terminai = [];
    while ((ms = reS.exec(P.t.slice(0, 4000))) && terminai.length < 2) if (!/^(sutartis|susitarimas|pirkimas|projektas|priedas|salys|salimis|darbai|paslaugos|prekes|objektas)$/.test(norm(ms[1]))) terminai.push(ms[1]);
    a.pirkejoTerminas = terminai[0] || ""; a.tiekejoTerminas = terminai[1] || "";
    var reK = /(?:juridinio asmens|imones)\s+kod\w*\s+(\d{9})/g, mk, kodai = [];
    while ((mk = reK.exec(n.slice(0, 4000))) && kodai.length < 2) kodai.push(mk[1]);
    a.pirkejoKodas = kodai[0] || ""; a.tiekejoKodas = kodai[1] || "";
    /* Sutarties formos požymiai: pavadinimas preambulėje ir kainos peržiūros punktas bendrosiose sąlygose */
    var pre = n.slice(0, 5000);
    a.formosPozymiai = { projStat: /projektavimo ir statybos/.test(pre), eksploatavimo: /eksploatavim|trasu valym/.test(pre), bs83: /bendruju salygu 8\.3/.test(n), bs73: /bendruju salygu 7\.3/.test(n), ss5312: /specialiuju salygu 5\.3\.1\.2/.test(n), ss533: /specialiuju salygu 5\.3\.3([^.\d]|\.\d)/.test(n) };
    a.pagrindai = pagrindai(P);
    a.kainos = trejetai(P);
    a.placeholderiai = placeholderiai(P);
    a.priedai = priedai(P);
    a.ankstesni = [];
    var reA = /susitarim\w*\s+nr\.?\s*(\d{1,3})/g, ma;
    while ((ma = reA.exec(n))) { if (ma.index < 40) continue; var x = +ma[1]; if (a.ankstesni.indexOf(x) < 0 && x !== a.susitarimoNr) a.ankstesni.push(x); }
    a.uztikrinimas = /uztikrinim|garantij/.test(n);
    /* susitarimas, kurį sudaryti numato pati Sutartis (pvz. dėl duomenų tvarkymo) - ne būtinai Sutarties pakeitimas */
    a.pagalSutarti = /numat\w*[^.]{0,40}sudaryti\s+atskir\w*\s+susitarim|susitarim\w*\s+del\s+(asmens\s+)?duomenu\s+(tvarkym|perdavim)|duomenu\s+(tvarkymo|perdavimo)\s+susitarim/.test(n);
    a.sutartiesPunktas = /sutarties\s+(bendr\w*|specialiu\w*)?\s*salyg\w*\s+\d+(\.\d+)*\.?\s*punkt/.test(n) || /sutarties\s+\d+(\.\d+)*\.?\s*punkt/.test(n) || /(bendr|special)\w*\s+sutarties\s+salyg\w*\s+\d+(\.\d+)*\.?\s*p(\.|unkt)/.test(n);
    a.riba = (function () { var m = /pakinta\s*(\d{1,2}(?:[.,]\d+)?)\s*(?:%|proc\.?)\s*arba\s+daugiau|ne\s+mazesn\w*\s+kaip\s+(\d{1,2}(?:[.,]\d+)?)\s*%/.exec(n); return m ? +(m[1] || m[2]).replace(",", ".") : null; })();
    /* vartotojų kainų indekso peržiūros sąlyga, cituojama susitarime („VKI reikšmė ... pakinta 7,5 % arba daugiau“, „kainų pokytis (k) ... viršija 5 procentus“) - Sutarties tekstas */
    a.ribaSut = (function () {
      var m = /(vki|vartotoju kainu indeks\w*)[^;]{0,260}?pakinta\s*(\d{1,2}(?:[.,]\d+)?)\s*(?:%|proc\.?)\s*arba\s+daugiau/.exec(n);
      if (m) return { v: +m[2].replace(",", "."), gr: false, poz: m.index + m[0].length - 30 };
      m = /pokytis\s*\(k\)[^;]{0,120}?virsija\s+(\d{1,2}(?:[.,]\d+)?)\s*(?:%|procent\w*)/.exec(n);
      return m ? { v: +m[1].replace(",", "."), gr: true, poz: m.index } : null;
    })();
    var mG = /(?:riba\s*[-:]?\s*|pakit\w*\s+|pokyt\w*\s+(?:yra\s+)?)daugiau\s+kaip\s+(\d{1,2}(?:[.,]\d+)?)\s*(?:%|proc)/.exec(n);
    if (mG) { a.riba = +mG[1].replace(",", "."); a.ribaGriezta = true; }
    a.kProc = null;
    T.forEach(function (x, i) {
      if (a.kProc && i !== best) return;
      var mk = /(^|[^a-z])k\s*=\s*(-?\d{1,3}(?:[.,]\d{1,4})?)\s*(%|proc)/.exec(x.n);
      if (mk && (!a.kProc || i === best)) a.kProc = { v: +mk[2].replace(",", "."), dec: desimtaines(mk[2]), doc: i, poz: mk.index + mk[1].length, ilgis: mk[0].length - mk[1].length };
      /* „k - įkainių pokytis procentais lygus 2,4“ (Amber Grid susitarimai, 2026-12-18) */
      if (!mk && (mk = /pokyt\w*\s+procentais\s+(?:yra\s+)?lygus\s+(-?\d{1,3}(?:[.,]\d{1,4})?)(?!\d)/.exec(x.n)) && (!a.kProc || i === best)) a.kProc = { v: +mk[1].replace(",", "."), dec: desimtaines(mk[1]), doc: i, poz: mk.index, ilgis: mk[0].length };
    });
    /* perskaičiuotas įkainis ir Sutarties vertė (2026-12-18): „įkainis lygus 221 000,00 Eur“, „Perskaičiuotas ... įkainis - 226 304,00“, „vertė padidėja nuo X Eur be PVM iki Y“ */
    a.ikainis = (function () {
      var S0 = "(\\d{1,3}(?:[ \\u00a0]?\\d{3})*,\\d{2})(?!\\d)", i1 = new RegExp("ikainis\\s+lygus\\s+" + S0).exec(n), i2 = new RegExp("perskaiciuot\\w*\\s[^\\n]{0,160}?ikainis\\s*-\\s*" + S0).exec(n);
      var v1 = new RegExp("vert\\w*\\s+(?:padidej\\w*|sumazej\\w*)\\s+nuo\\s+" + S0 + "\\s*eur[^\\d]{0,20}iki\\s+" + S0).exec(n);
      if (!i1 || !i2) return null;
      return { a: suma(i1[1]), b: suma(i2[1]), poz: i2.index, ilgis: i2[0].length, nuo: v1 ? suma(v1[1]) : null, iki: v1 ? suma(v1[2]) : null, vPoz: v1 ? v1.index : 0, vIlgis: v1 ? v1[0].length : 0 };
    })();
    a.kDecFormoje = (function () { var m = /koeficient\w*[^.]{0,80}?(\d)\s*(?:skaic\w*|skaitmen\w*)\s*po\s*kablelio/.exec(T.map(function (x) { return x.n; }).join("\n")); return m ? +m[1] : null; })();
    /* koeficientai, indeksai, pokyčiai ir sumos - visuose dokumentuose (aktas, žiniaraštis) */
    a.koeficientai = []; a.indeksai = {}; a.indeksuVietos = []; a.pokyciai = {}; a.sumos = {}; a.ziniarastis = []; a.vkiTeiginiai = []; a.laukuKlaidos = [];
    /* formulė su X (LITGRID AB paslaugų sutartys 2024 m.: „Cpn = Sn x(1+(I-X)/100)“) - kitokia nei dabartinių formų k = Indnaujausias / Indpradžia × 100 - 100 */
    a.formuleIX = T.some(function (x) { return /\(\s*i\s*[-\u2212]\s*x\s*\)/.test(x.n); });
    /* pagrindinis dokumentas pirmas: jo sakinys („neatliktų darbų vertė, kuri gali būti perskaičiuojama, - X Eur“) pirmesnis už žiniaraščio antraštę */
    [best].concat(T.map(function (x, i) { return i; }).filter(function (i) { return i !== best; })).forEach(function (i) {
      var x = T[i];
      koeficientai(x).forEach(function (k) { k.doc = i; a.koeficientai.push(k); });
      var ix = indeksai(x); Object.keys(ix).forEach(function (k) { if (!a.indeksai[k] && ix[k].pr != null && ix[k].pb != null) { a.indeksai[k] = ix[k]; a.indeksai[k].doc = i; } });
      indeksuVietos(x).forEach(function (r) { r.doc = i; a.indeksuVietos.push(r); });
      var pk = pokyciai(x); Object.keys(pk).forEach(function (k) { if (!a.pokyciai[k]) { a.pokyciai[k] = pk[k]; a.pokyciai[k].doc = i; } });
      var s = perskaiciavimoSumos(x); ["atlikta", "neatlikta", "likutisPo", "nauja"].forEach(function (k) { if (s[k] && !a.sumos[k]) { a.sumos[k] = s[k]; a.sumos[k].doc = i; } });
      vkiTeiginiai(x).forEach(function (r) { r.doc = i; a.vkiTeiginiai.push(r); });
      laukuKlaidos(x).forEach(function (r) { r.doc = i; a.laukuKlaidos.push(r); });
    });
    /* mėnuo, kurio neturi pasirinkta reikšmė, - iš kitos tos pačios reikšmės vietos (aktas su mėnesiu, susitarimas be jo) */
    Object.keys(a.indeksai).forEach(function (kat) {
      ["pr", "pb"].forEach(function (k) {
        var ix = a.indeksai[kat];
        if (ix[k + "Men"]) return;
        var r = a.indeksuVietos.filter(function (x) { return x.kat === kat && x.k === k && x.men && Math.abs(x.v - ix[k]) < 1e-9; })[0];
        if (r) ix[k + "Men"] = r.men;
      });
    });
    /* pokyčio teiginiai be kategorijos („kainų lygio pokytis sudaro 3,7186 %“) - kai susitarime vienas vartotojų kainų indeksas ir statybos sąnaudų indeksų nėra */
    var vk = Object.keys(a.indeksai).filter(vkiKat);
    a.vkiTeiginiai = a.vkiTeiginiai.filter(function (r) {
      if (!r.kat && vk.length === 1 && vk.length === Object.keys(a.indeksai).length) r.kat = vk[0];
      return vkiKat(r.kat);
    });
    /* žiniaraštis - kai jau žinomi susitarime nurodyti koeficientai (pagal juos atpažįstamos eilutės be koeficiento langelio) */
    var kand = {};
    a.koeficientai.forEach(function (k) { if (k.kat && k.kat !== "bendras" && !vkiKat(k.kat)) { (kand[k.kat] = kand[k.kat] || []).push(k.v); } });
    T.forEach(function (x, i) { if (i === best) return; var z = ziniarastis(x, kand); if (z.length > a.ziniarastis.length) { a.ziniarastis = z; a.ziniarastisDoc = i; } });
    a._T = T;
    return a;
  }

  /* Kurių indeksų ir kokiam laikotarpiui reikia Oficialiosios statistikos portalo reikšmių: visų statybos sąnaudų indeksų (kitos rūšies reikšmei atpažinti),
     nuo anksčiausio mėnesio - 3 iki vėliausio + 3 (ne vėliau kaip šis mėnuo); reikšmei be mėnesio - nuo Sutarties sudarymo - 6 mėn. iki šio mėnesio.
     Į portalą siunčiamas tik duomenų rinkinio kodas ir laikotarpis. */
  function ospUzklausa(a, dabar) {
    var IX = a && a.indeksai || {}, ks = Object.keys(IX).filter(function (k) { return OSP_ID[k]; });
    if (!ks.length) return null;
    var ids = [], mn = [], be = false, dab = dabar && /^\d{4}-\d{2}$/.test(dabar) ? dabar : null;
    if (ks.some(function (k) { return !vkiKat(k); })) ids = ["sski_visos", "sski_med", "sski_mas", "sski_du"];
    if (IX.vki) ids.push("vki");
    if (IX.hicp) ids.push("hicp");
    if (IX.hicpm) ids.push("hicp_m");
    ks.forEach(function (k) { ["pr", "pb"].forEach(function (q) { if (IX[k][q + "Men"]) mn.push(IX[k][q + "Men"]); else be = true; }); });
    mn.sort();
    var nuo = mn.length ? menPlius(mn[0], -3) : null, iki = mn.length ? menPlius(mn[mn.length - 1], 3) : dab;
    if (be) {
      var sd = a.sutartiesData && /^\d{4}-\d{2}/.test(a.sutartiesData) ? menPlius(a.sutartiesData.slice(0, 7), -6) : null;
      if (sd && (!nuo || sd < nuo)) nuo = sd;
      if (!nuo && dab) nuo = menPlius(dab, -36);
      if (dab) iki = dab;
    }
    if (dab && iki > dab) iki = dab;
    return nuo && iki && nuo <= iki ? { ids: ids, nuo: nuo, iki: iki } : null;
  }

  /* Kurią Eurostat serijos (šalių grupė ir bazė) reikšmes naudojo susitarimas (2026-11-30): pirmiausia - kurioje daugiau reikšmių sutampa
     (Eurostat skelbia 2 skaitmenis po kablelio), tada - kurioje skiriasi tik 0,01 (patikslinta reikšmė), tada - šalių grupė pagal tekstą
     (euro zona, Lietuva; numatyta - Europos Sąjunga), tada - bazė pagal dydį. S - { "EU27_2020|I15": { "2025-03": 132.04 } }. */
  function hicpSerija(ix, S, a) {
    var ks = Object.keys(S || {}).filter(function (k) { return S[k] && typeof S[k] === "object"; });
    if (!ix || !ks.length) return null;
    var txt = ((a && a._T) || []).map(function (x) { return x.n; }).join("\n");
    var ea = /euro\s*zon\w*|eurozon\w*|euro\s+area|(^|[^a-z])ea(19|20|21)?([^a-z]|$)/.test(txt), lt = /lietuvos\s+(suderint|hicp)/.test(txt);
    var pref = ea ? ["EA", "EA20", "EA21", "EU27_2020", "LT"] : lt ? ["LT", "EU27_2020", "EA", "EA20", "EA21"] : ["EU27_2020", "EA", "EA20", "EA21", "LT"];
    var geriausia = null, sc0 = null;
    ks.forEach(function (k) {
      var s0 = S[k], tik = 0, art = 0, mag = 0, n = 0;
      ["pr", "pb"].forEach(function (q) {
        var v = ix[q], men = ix[q + "Men"];
        if (v == null) return;
        var vals = men ? (typeof s0[men] === "number" ? [s0[men]] : []) : Object.keys(s0).map(function (m) { return s0[m]; });
        if (vals.some(function (x) { return Math.abs(v - x) <= 0.005 + 1e-9; })) tik++;
        else if (vals.some(function (x) { return Math.abs(v - x) <= 0.0101; })) art++;
        if (men && typeof s0[men] === "number") { mag += Math.abs(Math.log(v / s0[men])); n++; }
      });
      var pi = pref.indexOf(k.split("|")[0]), sc = [tik, art, pi < 0 ? -9 : -pi, n ? -mag / n : -9];
      var geriau = !sc0;
      for (var i = 0; !geriau && i < sc.length; i++) { if (sc[i] !== sc0[i]) { geriau = sc[i] > sc0[i]; break; } }
      if (geriau) { geriausia = k; sc0 = sc; }
    });
    return geriausia;
  }
  function serijosPav(k) { var O = global.GP_OSP_INDEKSAI; return O && O.serijosPav ? O.serijosPav(k) : k; }

  /* ---------- patikra ---------- */
  /* Taikomas įstatymas (2026-11-29): PĮ - perkantiesiems subjektams, VPĮ - perkančiajai organizacijai (UAB „EPSO-G“). Nustatomas tikrink() pradžioje. */
  var REZ = "PI";
  function cit(raktas) { var G = global.GP_TEISE; try { return G ? G.cit(raktas, REZ) : ""; } catch (e) { return ""; } }
  /* Kai pirkimo vykdytojas nežinomas: VPĮ - kai susitarime nurodytas tik VPĮ 89 straipsnis (ir nė vieno PĮ 97 straipsnio) */
  function spekRezima(a) {
    var p = (a && a.pagrindai) || [], v = p.some(function (x) { return x.str === 89 && x.ist === "VPI"; }), pi = p.some(function (x) { return x.str === 97 && x.ist !== "VPI"; });
    return v && !pi ? "VPI" : "PI";
  }
  var TIPO_PAGRINDAI = {
    ind: { pav: "kainos perskaičiavimas pagal indeksą", leidziami: ["1.1"], raktai: ["perziuros_salygos"] },
    pap: { pav: "papildomi darbai (paslaugos, prekės)", leidziami: ["1.1", "1.2", "1.3", "2."], raktai: ["keitimas_papildomi", "keitimas_nenumatytos", "keitimas_mazos_vertes"] },
    ats: { pav: "darbų (paslaugų, prekių) atsisakymas", leidziami: ["1.1", "1.5"], raktai: ["perziuros_salygos", "keitimas_neesminis"] },
    /* 2026-11-30: ir dėl aplinkybių, kurių nebuvo galima numatyti (LITGRID AB paskelbti susitarimai; LVAT eA-227-415/2025) */
    ter: { pav: "termino pratęsimas", leidziami: ["1.1", "1.3", "1.5"], raktai: ["perziuros_salygos", "keitimas_nenumatytos", "keitimas_neesminis"] },
    sub: { pav: "subtiekėjų (subrangovų) pakeitimas", leidziami: ["1.1", "1.5"], raktai: ["perziuros_salygos", "keitimas_neesminis"] },
    salis: { pav: "Sutarties šalies pakeitimas", leidziami: ["1.4"], raktai: ["keitimas_salies"] }
  };
  function pagrRaktas(p) { return p.p != null ? p.d + "." + p.p : p.d + "."; }
  function tikrink(a, ctx) {
    ctx = ctx || {};
    REZ = ctx.rezimas === "VPI" || ctx.rezimas === "PI" ? ctx.rezimas : spekRezima(a);
    var STR = REZ === "VPI" ? 89 : 97, SA = REZ === "VPI" ? "VPĮ" : "PĮ", IST_K = REZ === "VPI" ? "Viešųjų pirkimų įstatymo" : "Pirkimų įstatymo";
    var R = [], PT = [], T = a && a._T || [], P = a && a.pagrindinis >= 0 ? T[a.pagrindinis] : null;
    function rad(tema, lygis, tekstas, T0, poz, ilgis) {
      var r = { tema: tema, lygis: lygis, tekstas: metZ(tekstas) };
      if (T0 && poz != null && poz >= 0) { r.citata = citata(T0, poz, ilgis); r.kur = kur(T0, poz); }
      R.push(r); return r;
    }
    /* Metinio vidurkio laikotarpis - metai: „2024 m. gruodžio mėn.“ -> „2024 m.“ (indekso metai saugomi kaip gruodžio mėnuo) */
    var metTik = !!(a && a.indeksai && a.indeksai.hicpm && Object.keys(a.indeksai).length === 1);
    function metZ(t) { return metTik ? String(t || "").replace(/(20\d\d m\.) gruodžio(?: mėn\.| mėnuo)?/g, "$1").replace(/jų mėnesiai/g, "jų metai").replace(/\.\.$/, ".") : t || ""; }
    function pt(id, pav, busena, tekstas) { PT.push({ id: id, pav: metZ(pav), busena: busena, tekstas: metZ(tekstas) }); }
    var sken = (a && a.skenuoti) || [];
    if (!P) {
      pt("susitarimas", "Susitarimo dokumentas", "nepatikrinta", sken.length ? "Įkeltas skenuotas PDF arba PDF, kurio tekstas neįskaitomas, - " + sken.map(function (x) { return "„" + x + "“"; }).join(", ") + ": patikra jo perskaityti negali. Įkelkite susitarimo Word failą arba PDF su tekstu."
        : "Tarp įkeltų failų nerastas susitarimas dėl Sutarties pakeitimo (dokumento pradžioje turi būti „Susitarimas“ ir Sutarties numeris). Patikrinkite, ar įkeltas Word arba PDF failas su tekstu (ne skenuotas).");
      return { radiniai: R, patikros: PT };
    }
    if (sken.length) pt("skenuoti", "Skenuoti priedai", "nepatikrinta", "PDF be įskaitomo teksto - neperskaityti: " + sken.map(function (x) { return "„" + x + "“"; }).join(", ") + ".");
    /* 1. Sutarties tapatybė */
    var v = ctx.viesa || null;
    /* antraštės ir preambulės datos - susitarimo vidinis nuoseklumas, viešų duomenų nereikia (pilotas 2026-11-30: radinys dingdavo, kai CVP IS duomenų negauta) */
    var datuSk = a.sutartiesData && a.sudareData && a.sutartiesData !== a.sudareData;
    if (datuSk) rad("Sutartis", "klaida", "Susitarimo antraštėje ir preambulėje nurodytos skirtingos Sutarties sudarymo datos (" + a.sutartiesData + " ir " + a.sudareData + ").", P, 0, 0);
    if (a.sutartisVardininku) rad("Sutartis", "tikrinti", "Antraštėje parašyta „... SUTARTIS NR. ... PAKEITIMO“ - turi būti kilmininkas „SUTARTIES NR. ...“.", P, a.sutartisPoz, 12);
    /* ketvirtas pilotas 2026-12-07 (a): data lyginama ir su šioje naršyklėje įrašyta Sutartimi - kai viešų duomenų negauta (serveris grąžino 503), radinys dingdavo */
    var ird = /^\d{4}-\d{2}-\d{2}$/.test(ctx.irasytaData || "") ? ctx.irasytaData : "";
    var susDatos = [a.sutartiesData, a.sudareData].filter(function (x, i, q) { return x && q.indexOf(x) === i; });
    var irSk = ird ? susDatos.filter(function (x) { return x !== ird; }) : [];
    if (irSk.length) rad("Sutartis", "tikrinti", "Susitarime nurodyta Sutarties sudarymo data " + irSk.join(" ir ") + ", o šioje naršyklėje įrašytoje Sutartyje - " + ird + ".", P, 0, 0);
    /* kodėl su viešais duomenimis nepalyginta - nepatikrintos dalies priežastis (19 / S2) */
    var viesaPriez = ctx.viesaKlaida ? "viešų CVP IS duomenų gauti nepavyko (" + String(ctx.viesaKlaida).replace(/[.\s]+$/, "") + ")"
      : ctx.viesaNerasta ? "Sutartis Nr. " + a.sutartiesNr + " viešuose CVP IS duomenyse nerasta"
      : "dar nepalyginta - paspauskite „Palyginti su viešais CVP IS duomenimis“";
    if (!a.sutartiesNr) { rad("Sutartis", "tikrinti", "Susitarimo antraštėje nerastas Sutarties numeris („... SUTARTIES NR. ...“).", P, 0, 0); pt("sutartis", "Sutartis ir jos duomenys", "radinys"); }
    else if (v) {
      var bus = datuSk || irSk.length ? "radinys" : "gerai", vd = v.sudaryta || "";
      var d = a.sutartiesData || a.sudareData;
      if (d && vd && d !== vd) { bus = "radinys"; rad("Sutartis", "tikrinti", "Susitarime nurodyta Sutarties sudarymo data " + d + ", o viešuose CVP IS duomenyse - " + vd + ".", P, 0, 0); }
      pt("sutartis", "Sutartis ir jos duomenys", bus, "Sutartis Nr. " + a.sutartiesNr + " rasta viešuose CVP IS duomenyse" + (vd ? " (sudaryta " + vd + ")" : "") + "." + (ird ? " Įrašytoje Sutartyje - " + ird + "." : ""));
    } else if (ird) pt("sutartis", "Sutartis ir jos duomenys", datuSk || irSk.length ? "radinys" : "gerai", "Sudarymo data palyginta su šioje naršyklėje įrašyta Sutartimi (" + ird + "). Su viešais CVP IS duomenimis nepalyginta: " + viesaPriez + ".");
    else pt("sutartis", "Sutartis ir jos duomenys", datuSk ? "radinys" : "nepatikrinta", "Sutarties sudarymo data nepalyginta: Sutartis šioje naršyklėje neįrašyta, su viešais CVP IS duomenimis - " + viesaPriez + ".");

    /* 2. Pakeitimo pagrindas pagal rūšį */
    var tip = Object.keys(a.tipai || {}), pg = (a.pagrindai || []).filter(function (p) { return p.str === STR; });
    /* kito įstatymo sutarties keitimo straipsnis (PĮ 97 / VPĮ 89): pagal prieš jį paminėtą įstatymą */
    var kitas = (a.pagrindai || []).filter(function (p) { return (p.str === 97 || p.str === 89) && p.ist === (REZ === "VPI" ? "PI" : "VPI"); });
    var kitoTekstas = REZ === "VPI" ? "Nurodytas Pirkimų įstatymo straipsnis - perkančiajai organizacijai Sutarties keitimą reglamentuoja Viešųjų pirkimų įstatymas (" + cit("sutarties_keitimas") + ")."
      : "Nurodytas Viešųjų pirkimų įstatymo straipsnis - perkančiajam subjektui Sutarties keitimą reglamentuoja Pirkimų įstatymas (" + cit("sutarties_keitimas") + ").";
    if (!pg.length) {
      if (kitas.length) { rad("Pagrindas", "klaida", kitoTekstas, P, kitas[0].poz, kitas[0].ilgis); pt("pagrindas", "Pakeitimo pagrindas", "radinys"); }
      else if (a.pagalSutarti) {
        rad("Pagrindas", "tikrinti", "Susitarimą sudaryti numato pati Sutartis (pvz. dėl duomenų tvarkymo), " + IST_K + " " + STR + " straipsnio pagrindas nenurodytas. Jei susitarimu Sutarties sąlygos nekeičiamos, pagrindo nereikia; jei keičiamos - nurodykite jį (" + cit("sutarties_keitimas") + ").", P, 0, 0);
        pt("pagrindas", "Pakeitimo pagrindas", "radinys");
      } else {
        rad("Pagrindas", "klaida", "Susitarime nenurodytas Sutarties keitimo pagrindas pagal " + IST_K + " " + STR + " straipsnį (" + cit("sutarties_keitimas") + "). Be jo neaišku, kokiu įstatymo atveju Sutartis keičiama be naujos pirkimo procedūros.", P, 0, 0);
        pt("pagrindas", "Pakeitimo pagrindas", "radinys");
      }
    } else {
      var bus2 = "gerai";
      kitas.forEach(function (p) { bus2 = "radinys"; rad("Pagrindas", "tikrinti", kitoTekstas, P, p.poz, p.ilgis); });
      var turimi = pg.map(pagrRaktas).filter(function (k, i, v) { return v.indexOf(k) === i; });
      pg.filter(function (p) { return p.atv; }).slice(0, 1).forEach(function (p) {
        bus2 = "radinys";
        rad("Pagrindas", "tikrinti", "Nuoroda parašyta atvirkščia tvarka („" + P.t.substr(p.poz, p.ilgis).replace(/\s+/g, " ") + "“) - turi būti " + SA + " " + STR + " str. " + p.d + " d. " + p.p + " p. (pirmiau dalis, tada punktas).", P, p.poz, p.ilgis);
      });
      function tinkaTipui(t) { var TP = TIPO_PAGRINDAI[t]; return !!TP && turimi.some(function (k) { return TP.leidziami.some(function (l) { return l.slice(-1) === "." ? k.indexOf(l) === 0 : k === l; }); }); }
      var tinkamas = tip.filter(tinkaTipui);
      tip.forEach(function (t) {
        var TP = TIPO_PAGRINDAI[t];
        if (!TP || tinkaTipui(t)) return;
        var nurod = SA + " " + STR + " str. " + turimi.map(function (k) { var q = k.split("."); return q[0] + " d." + (q[1] ? " " + q[1] + " p." : ""); }).join(", ");
        /* termino pratęsimas ar subtiekėjai kartu su papildomais darbais, jų atsisakymu ar kainos perskaičiavimu - dažnai to paties pakeitimo dalis */
        if ((t === "ter" || t === "sub") && tinkamas.length) {
          rad("Pagrindas", "info", "Susitarime keli pakeitimai: nurodytas pagrindas (" + nurod + ") tinka pakeitimui „" + TIPO_PAGRINDAI[tinkamas[0]].pav + "“. Jei " + TP.pav + " - atskiras pakeitimas (ne jo dalis), nurodykite ir jo pagrindą (tinkami: " + TP.raktai.map(cit).filter(Boolean).join("; ") + ").", P, pg[0].poz, pg[0].ilgis);
          return;
        }
        bus2 = "radinys"; rad("Pagrindas", "tikrinti", "Pakeitimo rūšis - " + TP.pav + ", bet susitarime nurodytas pagrindas (" + nurod + ") šiai rūšiai įprastai netaikomas. Tinkami: " + TP.raktai.map(cit).filter(Boolean).join("; ") + ".", P, pg[0].poz, pg[0].ilgis);
      });
      if (a.tipai.ind && !a.sutartiesPunktas) { bus2 = "radinys"; rad("Pagrindas", "tikrinti", "Kainos perskaičiavimas grindžiamas Sutarties peržiūros sąlyga (" + cit("perziuros_salygos") + "), bet susitarime nenurodytas Sutarties punktas, kuriame ji nustatyta.", P, pg[0].poz, pg[0].ilgis); }
      pt("pagrindas", "Pakeitimo pagrindas", bus2, "Nurodyta: " + SA + " " + STR + " str. " + turimi.map(function (k) { var q = k.split("."); return q[0] + " d." + (q[1] ? " " + q[1] + " p." : ""); }).join(", ") + (tip.length ? "; pakeitimo rūšis pagal tekstą - " + tip.map(function (t) { return TIPO_PAGRINDAI[t] ? TIPO_PAGRINDAI[t].pav : t; }).join(", ") : "") + ".");
    }

    /* 2a. Kito įstatymo paminėjimai (ketvirtas pilotas 2026-12-07, (b): PĮ subjekto susitarime - „ir VPĮ nuostatomis“). Tik kai taikomas įstatymas
       žinomas (įrašyta Sutartis arba pirkimo vykdytojas pagal GP_ORG), ne spėjamas; straipsniai iš kito įstatymo jau įvertinti aukščiau (kitas). */
    var rezZinomas = ctx.rezimas === "VPI" || ctx.rezimas === "PI", kitasIst = REZ === "VPI" ? "PI" : "VPI";
    var mins = ((a.istatymai || {})[kitasIst] || []).filter(function (x) { return !kitas.some(function (p) { return x.poz >= p.poz - 320 && x.poz < p.poz + p.ilgis; }); });
    var kitoPav = kitasIst === "VPI" ? "Viešųjų pirkimų įstatymas (VPĮ)" : "Pirkimų įstatymas (PĮ)", kas = ctx.pirkejas || "pirkimo vykdytojas";
    if (rezZinomas && mins.length) {
      rad("Taikomas įstatymas", "tikrinti", "Susitarime minimas " + kitoPav + ", o " + kas + (REZ === "VPI" ? " yra perkančioji organizacija: Sutarties keitimą reglamentuoja Viešųjų pirkimų įstatymas (" : " yra perkantysis subjektas: Sutarties keitimą reglamentuoja Pirkimų įstatymas (") + cit("sutarties_keitimas") + ").", P, mins[0].poz, mins[0].ilgis);
      pt("istatymas", "Taikomas įstatymas", "radinys", (REZ === "VPI" ? "Viešųjų pirkimų įstatymas" : "Pirkimų įstatymas") + "; susitarime kito įstatymo paminėjimų: " + mins.length + ".");
    } else if (rezZinomas) pt("istatymas", "Taikomas įstatymas", "gerai", (REZ === "VPI" ? "Viešųjų pirkimų įstatymas" : "Pirkimų įstatymas") + (ctx.pirkejas ? " (" + ctx.pirkejas + ")" : "") + "; kito įstatymo paminėjimų nerasta.");
    else if (mins.length) pt("istatymas", "Taikomas įstatymas", "nepatikrinta", "Nežinoma, kurį įstatymą taiko pirkimo vykdytojas (Sutartis šioje naršyklėje neįrašyta, pirkimo vykdytojo kodas neatpažintas) - susitarime minimas " + kitoPav + " nevertintas.");

    /* 2b. Kainų indeksų šaltinio pavadinimas (c): Lietuvos statistikos departamento nuostatai neteko galios 2023-01-01, oficialiąją statistiką tvarko
       Valstybės duomenų agentūra, statistinė informacija skelbiama Oficialiosios statistikos portale (Vyriausybės 2022-12-21 nutarimas Nr. 1295,
       3, 4 p. ir nuostatų 9.4 p.; perskaityta e-tar 2026-12-07). Svetainės adresas stat.gov.lt nežymimas - jis tas pats. */
    if (a.statDep) rad("Indeksų šaltinis", "tikrinti", "Indeksų šaltinis nurodytas Lietuvos statistikos departamentas. Nuo 2023 m. sausio 1 d. oficialiąją statistiką tvarko Valstybės duomenų agentūra, kainų indeksai skelbiami Oficialiosios statistikos portale (Vyriausybės 2022 m. gruodžio 21 d. nutarimas Nr. 1295).", P, a.statDep.poz, a.statDep.ilgis);

    /* 2c. Peržiūrėtų kainų taikymas ir susitarimo terminas (d) - kai Sutarties forma tai nustato (IND[forma].prasymas, LITGRID prekių ir paslaugų SS 5.3.1.2.9) */
    var PR = ctx.prasymas;
    if (PR && PR.punktas && a.tipai && a.tipai.ind) {
      var PRV = "Sutarties formos " + (PR.dok ? PR.dok + " " : "") + PR.punktas + " papunktį", bus8 = "gerai", tx8 = [];
      if (a.taikymasPo) { bus8 = "radinys"; rad("Peržiūrėtų kainų taikymas", "tikrinti", "Susitarime perskaičiuotos kainos (įkainiai) taikomos tik po Susitarimo pasirašymo (sudarymo, įsigaliojimo). Pagal " + PRV + " peržiūrėtos kainos (įkainiai) taikomos ir " + PR.kam + ".", P, a.taikymasPo.poz, a.taikymasPo.ilgis); }
      else tx8.push("perskaičiuotų kainų taikymo tik po Susitarimo pasirašymo nerasta");
      var pd = a.prasymas && a.prasymas.data, sd = a.susitarimoData, dn = pd && sd ? dienuTarp(pd, sd) : null;
      if (!pd) tx8.push("tiekėjo kreipimosi data nerasta - " + PR.dienos + " dienų terminas nepatikrintas");
      else if (dn == null) { rad("Peržiūrėtų kainų taikymas", "info", "Tiekėjas kreipėsi " + pd + ". Pagal " + PRV + " susitarimas sudaromas per " + PR.dienos + " dienų nuo tinkamo prašymo gavimo dienos (gavus tą pačią dieną - iki " + pridekDienas(pd, PR.dienos) + ").", P, a.prasymas.poz, a.prasymas.ilgis); tx8.push("susitarimo data neįrašyta"); }
      else if (dn < 0) { bus8 = "radinys"; rad("Peržiūrėtų kainų taikymas", "tikrinti", "Susitarimo data " + sd + " ankstesnė už tiekėjo kreipimosi datą " + pd + ".", P, a.prasymas.poz, a.prasymas.ilgis); }
      else if (dn > PR.dienos) { bus8 = "radinys"; rad("Peržiūrėtų kainų taikymas", "tikrinti", "Susitarimo data " + sd + " - " + dn + " d. po tiekėjo kreipimosi (" + pd + "). Pagal " + PRV + " susitarimas sudaromas per " + PR.dienos + " dienų nuo tinkamo prašymo gavimo dienos (gavimo diena gali būti vėlesnė už rašto datą).", P, a.prasymas.poz, a.prasymas.ilgis); }
      else tx8.push("susitarimo data " + sd + " - " + dn + " d. po kreipimosi (" + pd + ")");
      pt("prasymas", "Peržiūrėtų kainų taikymas ir susitarimo terminas", bus8 === "gerai" && !pd ? "nepatikrinta" : bus8, tx8.length ? tx8.join("; ").replace(/^./, function (c) { return c.toUpperCase(); }) + "." : "");
    }

    /* 3. Sumos: be PVM + PVM = su PVM, PVM - pagal tarifą */
    var tar = ctx.tarifas;
    if (!a.kainos.length) pt("sumos", "Sumos su PVM", "nepatikrinta", "Susitarime nerasta kainos su PVM išraiška („... Eur be PVM, PVM ... Eur, ... Eur su PVM“ arba „... Eur be PVM / ... Eur su PVM“).");
    else {
      var bus3 = "gerai";
      a.kainos.forEach(function (k) {
        if (Math.abs(r2(k.be + k.pvm) - k.su) > 0.005) { bus3 = "radinys"; rad("Sumos", "klaida", "Suma su PVM (" + eur(k.su) + " Eur) nelygi sumai be PVM ir PVM (" + eur(k.be) + " + " + eur(k.pvm) + " = " + eur(r2(k.be + k.pvm)) + " Eur).", P, k.poz, k.ilgis); }
        if (tar != null && Math.abs(r2(k.be * tar) - k.pvm) > 0.005) { bus3 = "radinys"; rad("Sumos", "tikrinti", k.pora ? "Suma su PVM (" + eur(k.su) + " Eur) nesutampa su suma be PVM ir standartiniu " + Math.round(tar * 100) + " % tarifu (" + eur(k.be) + " + " + eur(r2(k.be * tar)) + " = " + eur(r2(k.be + r2(k.be * tar))) + " Eur) - patikrinkite, ar taikomas kitas tarifas."
          : "PVM (" + eur(k.pvm) + " Eur) nesutampa su standartiniu " + Math.round(tar * 100) + " % tarifu (" + eur(r2(k.be * tar)) + " Eur) - patikrinkite, ar taikomas kitas tarifas.", P, k.poz, k.ilgis); }
      });
      pt("sumos", "Sumos su PVM", bus3, "Patikrinta sumų: " + a.kainos.length + ".");
    }

    /* 3b. Naujos Sutarties kainos sudėtis ir nedidelės vertės pakeitimų riba (PĮ 97 str. 2 d. / VPĮ 89 str. 2 d.) - LITGRID AB susitarimas, 2026-12-01 */
    var etk = a.kainos.map(function (k) { var ln = P.n.lastIndexOf("\n", k.poz) + 1, sk0 = P.n.slice(ln, k.poz), c = Math.max(sk0.lastIndexOf(";"), sk0.lastIndexOf("(")); return { k: k, et: sk0.slice(c + 1) }; });
    function etik(re, ne) { return etk.filter(function (x) { return re.test(x.et) && !(ne && ne.test(x.et)); })[0] || null; }
    var kSut = etik(/sutarties\s+kain/, /pradin|papildom|atsisak|sumazin/), kPr = etik(/pradin\w*\s+sutarties\s+(kain|vert)/), kPap = etik(/papildom\w*[a-z\s]{0,60}(kain|vert)/), kAts = etik(/atsisak\w*[a-z\s]{0,60}(kain|vert)/);
    if (kSut && kPr && (kPap || kAts)) {
      var tiketina = r2(kPr.k.be + (kPap ? kPap.k.be : 0) - (kAts ? kAts.k.be : 0));
      if (Math.abs(tiketina - kSut.k.be) > 0.005) rad("Sumos", "tikrinti", "Nauja Sutarties kaina (" + eur(kSut.k.be) + " Eur be PVM) nelygi pradinės kainos" + (kPap ? " ir papildomų" : "") + (kAts ? (kPap ? " bei" : " ir") + " atsisakomų" : "") + " sumai (" + eur(tiketina) + " Eur). Jei kaina keista ankstesniais susitarimais, nurodykite tuos pakeitimus kainos sudėtyje.", P, kSut.k.poz, kSut.k.ilgis);
    }
    /* „... kaina - 434 000,00 Eur be PVM / ... (kurią sudaro: X; Y)“ - dalių suma */
    etk.forEach(function (x) {
      var po = x.k.poz + x.k.ilgis, mS = /^[^\n(]{0,20}\(kuri\w*\s+sudaro/.exec(P.n.slice(po, po + 60));
      if (!mS) return;
      var atv = po + mS[0].indexOf("("), gl = 0, uz = -1;
      for (var q = atv; q < Math.min(P.n.length, atv + 1500); q++) { var ch = P.n.charAt(q); if (ch === "(") gl++; else if (ch === ")") { gl--; if (!gl) { uz = q; break; } } else if (ch === "\n") break; }
      if (uz < 0) return;
      var dal = a.kainos.filter(function (k) { return k.poz > atv && k.poz < uz; });
      if (dal.length < 2) return;
      var sumD = r2(dal.reduce(function (s0, k) { return s0 + k.be; }, 0));
      if (Math.abs(sumD - x.k.be) > 0.005) rad("Sumos", "klaida", "Kainos dalių suma (" + dal.map(function (k) { return eur(k.be); }).join(" + ") + " = " + eur(sumD) + " Eur be PVM) nelygi kainai " + eur(x.k.be) + " Eur be PVM.", P, x.k.poz, uz - x.k.poz);
    });
    var pg2 = pg.filter(function (p) { return p.d === 2 && p.p == null; });
    if (pg2.length) {
      var pavN = norm(a.pavadinimas || ""), darbai = /(^|\s)(darb|rangos|statybos\s+rang)/.test(pavN) && !/(^|\s)(paslaug|prek)/.test(pavN), objZin = /(^|\s)(paslaug|prek|darb|rangos)/.test(pavN);
      var lim = darbai ? 15 : 10, THr = global.GP_THRESHOLDS && global.GP_THRESHOLDS[REZ], tarpt = THr ? (darbai ? THr.intl_works : THr.intl_goods) : null;
      if (!kPap || !kPr) pt("riba2d", "Nedidelės vertės pakeitimų riba", "nepatikrinta", "Susitarime nerasta pradinės Sutarties kainos ir papildomų darbų (paslaugų, prekių) kainos (pavyzdžiui, „Pradinės Sutarties kaina - ...“, „Papildomų ... kaina - ...“) - " + SA + " " + STR + " str. 2 d. ribos nepatikrintos.");
      else {
        var pct = kPap.k.be / kPr.k.be * 100, bus7 = "gerai", ribaE = r2(kPr.k.be * lim / 100);
        if (pct > lim + 1e-9) { bus7 = "radinys"; rad("Pagrindas", "klaida", "Papildomų " + (darbai ? "darbų" : "paslaugų ar prekių") + " vertė (" + eur(kPap.k.be) + " Eur) sudaro " + sk(Math.round(pct * 100) / 100, 2) + " % pradinės Sutarties vertės - daugiau nei " + lim + " % (" + eur(ribaE) + " Eur), todėl " + SA + " " + STR + " str. 2 d. netaikoma (" + cit("keitimas_mazos_vertes") + ").", P, kPap.k.poz, kPap.k.ilgis); }
        if (tarpt != null && kPap.k.be > tarpt) { bus7 = "radinys"; rad("Pagrindas", "klaida", "Papildomų pakeitimų vertė (" + eur(kPap.k.be) + " Eur) viršija tarptautinio pirkimo vertės ribą (" + eur(tarpt) + " Eur) - " + SA + " " + STR + " str. 2 d. netaikoma.", P, kPap.k.poz, kPap.k.ilgis); }
        var mPr = /(\d{1,2}[.,]\d{1,3})\s*(?:proc\.?|%)\s*(?:nuo\s+)?pradin/.exec(P.n);
        if (mPr && Math.abs(+mPr[1].replace(",", ".") - Math.round(pct * 100) / 100) > 0.011) { bus7 = "radinys"; rad("Sumos", "tikrinti", "Tekste nurodyta " + P.t.substr(mPr.index, mPr[1].length) + " proc. pradinės Sutarties vertės, o " + eur(kPap.k.be) + " / " + eur(kPr.k.be) + " = " + sk(Math.round(pct * 100) / 100, 2) + " %.", P, mPr.index, mPr[0].length); }
        if (!objZin) rad("Pagrindas", "info", "Iš Sutarties pavadinimo neaišku, ar tai darbų pirkimas - pritaikyta prekių ir paslaugų riba (10 %); darbų pirkimo riba - 15 %.", P, kPap.k.poz, kPap.k.ilgis);
        /* riba - visiems pakeitimams pagal šią dalį kartu; ankstesnių susitarimų pagrindas tekste dažniausiai nenurodytas */
        if (a.susitarimoNr > 1 && pct <= lim + 1e-9) { bus7 = "radinys"; rad("Pagrindas", "tikrinti", "Ribos pagal " + cit("keitimas_mazos_vertes") + " taikomos visų pakeitimų pagal šią dalį vertei kartu. Tai Susitarimas Nr. " + a.susitarimoNr + ", o susitarime skaičiuojama tik šio pakeitimo vertė - jei ankstesniais susitarimais Sutartis keista tuo pačiu pagrindu, įskaitykite ir jų vertę. Jei ne - liko " + eur(r2(ribaE - kPap.k.be)) + " Eur (" + lim + " % pradinės vertės - " + eur(ribaE) + " Eur).", P, kPap.k.poz, kPap.k.ilgis); }
        pt("riba2d", "Nedidelės vertės pakeitimų riba", bus7, "Papildomų pakeitimų vertė - " + eur(kPap.k.be) + " Eur, " + sk(Math.round(pct * 100) / 100, 2) + " % pradinės Sutarties vertės (" + eur(kPr.k.be) + " Eur); riba - " + lim + " %" + (tarpt != null ? " ir " + eur(tarpt) + " Eur" : "") + ".");
      }
    }

    /* 4. Kainos perskaičiavimas pagal indeksą */
    if (a.tipai.ind) {
      var bus4 = "gerai", Kst = {}, kDec = ctx.kTikslumas != null ? ctx.kTikslumas : a.kDecFormoje;
      a.koeficientai.filter(function (k) { return k.doc === a.pagrindinis && k.kat && k.kat !== "bendras"; }).forEach(function (k) { if (Kst[k.kat] == null) Kst[k.kat] = k; });
      if (!Object.keys(Kst).length) a.koeficientai.filter(function (k) { return k.kat && k.kat !== "bendras"; }).forEach(function (k) { if (Kst[k.kat] == null) Kst[k.kat] = k; });
      /* koeficientų tikslumas pagal Sutarties formą; prekių ir paslaugų formose koeficientas 1,053 - tai k = 5,3 % (k apvalinamas, ne koeficientas) */
      /* statybos sąnaudų koeficientai (be vartotojų kainų indeksų) - žiniaraščiui ir bendrai kainai */
      var KstS = Object.keys(Kst).filter(function (q) { return !vkiKat(q); });
      Object.keys(Kst).forEach(function (kat) {
        var k = Kst[kat];
        if (vkiKat(kat)) {
          /* formulė su X ar Eurostat indeksas - pasirinktos formos k apvalinimas netaikomas */
          var kd = Math.max(0, k.dec - 2);
          if (kat === "vki" && !a.formuleIX && ctx.formule === "proc" && ctx.kTikslumas != null && kd > ctx.kTikslumas) { bus4 = "radinys"; rad("Kainos perskaičiavimas", "klaida", "Koeficientas " + sk(k.v) + " reiškia kainų pokytį k = " + sk(apvalink((k.v - 1) * 100, kd), kd) + " %, o pagal Sutarties formą k apvalinamas iki " + ctx.kTikslumas + " skaitmens po kablelio (k = " + sk(apvalink((k.v - 1) * 100, ctx.kTikslumas), ctx.kTikslumas) + " %).", T[k.doc], k.poz, k.ilgis); }
          return;
        }
        if (kDec != null && k.dec !== kDec) { bus4 = "radinys"; rad("Kainos perskaičiavimas", "klaida", "Koeficientas (" + KAT_PAV[kat] + ") nurodytas " + k.dec + " skaitmenimis po kablelio (" + sk(k.v) + "), o pagal Sutarties formą jis nurodomas ir taikomas " + kDec + " skaitmenų tikslumu.", T[k.doc], k.poz, k.ilgis)._kDecKat = kat; }
      });
      /* koeficientai ir indeksų reikšmės */
      /* Skaičius dec skaitmenų tikslumu atitinka tikslią reikšmę, įvertinus ir indeksų reikšmių apvalinimą (4 skaitmenys po kablelio -
         santykio paklaida ~1e-6: neapvalinamas K „1,0622777422“ gali būti skaičiuotas tikslesnėmis indeksų reikšmėmis) */
      function paklaida(ix) { var sn = ix.pb / ix.pr; return sn * ((ix.prDec != null ? 0.5 * Math.pow(10, -ix.prDec) : 0) / ix.pr + (ix.pbDec != null ? 0.5 * Math.pow(10, -ix.pbDec) : 0) / ix.pb); }
      function atit(v, tikslus, dec, err) { return Math.abs(v - tikslus) <= 0.5 * Math.pow(10, -dec) + (err || 0) + 1e-9; }
      var Kb = null;
      a.koeficientai.forEach(function (k) { if (!Kb && k.kat === "bendras" && k.doc === a.pagrindinis) Kb = k; });
      /* Vartotojų kainų indeksas (prekių ir paslaugų sutartys): k = pabaigos / pradžios × 100 - 100, apvalinamas pagal Sutarties formą;
         riba tikrinama pagal apskaičiuotą (neapvalintą) pokytį; perskaičiuota suma = suma + suma × k / 100.
         Nuo 2026-11-30 (patikra su LITGRID AB susitarimais): ES suderintas indeksas (Eurostat), formulė su X (Cpn = Sn × (1 + (I − X) / 100)),
         visi pokyčio teiginiai (nukirstas, ne suapvalintas pokytis; indeksų santykis, parašytas kaip pokytis procentais), riba iš susitarime cituojamos Sutarties sąlygos. */
      var vki = null;
      function vkiPatikra(ix, TT, kat) {
        var IXf = a.formuleIX, formaTinka = !IXf && kat === "vki", proc = formaTinka && ctx.formule === "proc", KK = Kst[kat] || null;
        var R0 = ix.pb / ix.pr, pc = (R0 - 1) * 100, er = paklaida(ix) * 100, vNe0 = a.sumos && a.sumos.neatlikta;
        var trunc = function (x, dd) { var q = Math.pow(10, dd); return (x < 0 ? -1 : 1) * Math.floor(Math.abs(x) * q + 1e-9) / q; };
        /* pokyčio teiginiai (ir a.pokyciai, jei ten kitoks) */
        var st = (a.vkiTeiginiai || []).filter(function (x) { return x.kat === kat; }), pk0 = a.pokyciai[kat];
        if (pk0 && !st.some(function (x) { return x.doc === pk0.doc && x.poz <= pk0.poz + pk0.ilgis && x.poz >= pk0.poz; })) st = st.concat([pk0]);
        var mat = {}, I = null;
        st.forEach(function (x) {
          var key = x.v + "|" + x.dec;
          if (mat[key]) return; mat[key] = true;
          if (atit(x.v, pc, x.dec, er)) { if (!I || x.dec > I.dec) I = x; return; }
          bus4 = "radinys";
          var Tx = T[x.doc != null ? x.doc : ix.doc];
          /* indeksų santykis (1,0898), parašytas kaip pokytis procentais */
          if (x.dec >= 3 && Math.abs(x.v - R0) <= Math.pow(10, -x.dec) + er / 100) {
            rad("Kainos perskaičiavimas", "klaida", "Kainų pokytis nurodytas " + sk(x.v) + " % - tai indeksų santykis (" + sk(ix.pb) + " / " + sk(ix.pr) + " = " + sk(apvalink(R0, 4), 4) + "), ne pokytis procentais. Pokytis - " + sk(apvalink(pc, 2), 2) + " %; pataisykite.", Tx, x.poz, x.ilgis);
            return;
          }
          /* nukirstas, ne suapvalintas */
          if (Math.abs(x.v - trunc(pc, x.dec)) <= 1e-9 + er) {
            if (!I) I = x;
            var t = "Kainų pokytis nurodytas " + sk(x.v) + " % - apskaičiuotas pokytis (" + sk(apvalink(pc, 4)) + " %) nukirstas, o ne suapvalintas (" + sk(apvalink(pc, x.dec), x.dec) + " %).";
            if (IXf && KK) {
              var Kr = apvalink(KK.v + (apvalink(pc, x.dec) - x.v) / 100, KK.dec);
              t += " Jei Sutartyje nenurodyta kitaip, skaičiai apvalinami: tada koeficientas būtų " + sk(Kr, KK.dec) + " (vietoje " + sk(KK.v) + ")" + (vNe0 ? ", o neįvykdytos Sutarties dalies (" + eur(vNe0.v) + " Eur) kaina - " + eur(r2(vNe0.v * (Kr - KK.v))) + " Eur didesnė." : ".");
            } else t += " Patikrinkite pagal Sutartį, ar skaičiai apvalinami.";
            rad("Kainos perskaičiavimas", "tikrinti", t, Tx, x.poz, x.ilgis);
            return;
          }
          rad("Kainos perskaičiavimas", "klaida", "Indekso pokytis (" + KAT_PAV[kat] + ") nurodytas " + sk(x.v) + " %, o pagal indeksų reikšmes (" + sk(ix.pr) + " ir " + sk(ix.pb) + ") jis yra " + sk(apvalink(pc, x.dec), x.dec) + " %.", Tx, x.poz, x.ilgis);
        });
        /* formulė su X: k = (K - 1) × 100, X = I - k (X susitarime nenurodomas) */
        if (IXf) {
          var nota = ctx.formule === "proc" ? " Pasirinktos Sutarties formos taisyklė (k = Indnaujausias / Indpradžia × 100 − 100) šiam susitarimui netaikyta - Sutartis, tikėtina, sudaryta pagal ankstesnę formą." : "";
          if (KK) {
            var kA = apvalink((KK.v - 1) * 100, Math.max(0, KK.dec - 2)), Iv = I ? I.v : apvalink(pc, 2), X = apvalink(Iv - kA, 4);
            vki = { pc: pc, k: kA, d: Math.max(0, KK.dec - 2), ix: true };
            rad("Kainos perskaičiavimas", ctx.formule === "proc" ? "tikrinti" : "info", "Susitarime taikoma formulė Cpn = Sn × (1 + (I − X) / 100): pokytis I = " + sk(Iv) + " %, koeficientas " + sk(KK.v) + ", todėl X = " + sk(X) + " %. X reikšmė susitarime nenurodyta - patikrinkite, ar ji tokia, kaip nustatyta Sutartyje." + nota, T[KK.doc], KK.poz, KK.ilgis);
          } else {
            vki = { pc: pc, k: null, d: 2, ix: true };
            bus4 = "radinys"; rad("Kainos perskaičiavimas", "tikrinti", "Susitarime taikoma formulė Cpn = Sn × (1 + (I − X) / 100), bet nerastas taikomas koeficientas - X ir perskaičiuota kaina nepatikrinti." + nota, TT, ix.prPoz, 0);
          }
        } else {
          var kp = a.kProc;
          if (!kp && KK) { var kd0 = Math.max(0, KK.dec - 2); kp = { v: apvalink((KK.v - 1) * 100, kd0), dec: kd0, doc: KK.doc, poz: KK.poz, ilgis: KK.ilgis, isKoef: true }; }
          var d = proc && ctx.kTikslumas != null ? ctx.kTikslumas : kp ? kp.dec : 1, kc = apvalink(pc, d);
          vki = { pc: pc, k: kp ? kp.v : null, d: d };
          if (kp) {
            if (proc && ctx.kTikslumas != null && kp.dec !== ctx.kTikslumas && !kp.isKoef) { bus4 = "radinys"; rad("Kainos perskaičiavimas", "klaida", "Kainų pokytis k nurodytas " + kp.dec + " skaitmenimis po kablelio (" + sk(kp.v) + " %), o pagal Sutarties formą jis apvalinamas iki " + ctx.kTikslumas + " skaitmens po kablelio (" + sk(kc, d) + " %).", T[kp.doc], kp.poz, kp.ilgis); }
            else if (!atit(kp.v, pc, Math.min(kp.dec, d), er)) { bus4 = "radinys"; rad("Kainos perskaičiavimas", "klaida", "Kainų pokytis k nurodytas " + sk(kp.v) + " %" + (kp.isKoef ? " (koeficientas " + sk(KK.v) + ")" : "") + ", o pagal indeksų reikšmes (" + sk(ix.pr) + " ir " + sk(ix.pb) + ") jis yra " + sk(kc, d) + " %.", T[kp.doc], kp.poz, kp.ilgis); }
          } else { bus4 = "radinys"; rad("Kainos perskaičiavimas", "tikrinti", "Susitarime nerastas perskaičiavimui taikomas kainų pokytis k (procentais) - patikrinkite, kokiu dydžiu perskaičiuota kaina.", TT, ix.prPoz, 0); }
        }
        /* riba: susitarime cituojama Sutarties sąlyga pirmesnė; pasirinktos formos taisyklė - tik kai ji atitinka susitarimo metodą */
        var rs = a.ribaSut, rb = rs ? rs.v : formaTinka ? (ctx.riba != null ? ctx.riba : a.riba) : null, gr = rs ? rs.gr : formaTinka ? (ctx.grieztas != null ? !!ctx.grieztas : !!a.ribaGriezta) : false;
        if (rs && formaTinka && ctx.riba != null && (rs.v !== ctx.riba || rs.gr !== !!ctx.grieztas)) rad("Kainos perskaičiavimas", "info", "Susitarime cituojama Sutarties sąlyga nustato ribą " + (rs.gr ? "daugiau kaip " : "") + sk(rs.v) + " %" + (rs.gr ? "" : " arba daugiau") + ", o pasirinktos formos taisyklė - " + (ctx.grieztas ? "daugiau kaip " : "ne mažiau kaip ") + sk(ctx.riba) + " %. Riba patikrinta pagal susitarime cituojamą sąlygą.", P, rs.poz, 0);
        if (rb != null) {
          var nepas = function (x) { return gr ? Math.abs(x) <= rb + 1e-9 : Math.abs(x) < rb - 1e-9; }, zn = gr ? "daugiau kaip " : "ne mažiau kaip ", kc2 = vki && vki.k != null && !IXf ? apvalink(pc, vki.d) : null, PAV = kat === "hicpm" ? "ES suderinto vartotojų kainų indekso metinio vidurkio (Eurostat)" : kat === "hicp" ? "ES suderinto vartotojų kainų indekso (Eurostat)" : "Vartotojų kainų indekso";
          if (nepas(pc)) { bus4 = "radinys"; rad("Kainos perskaičiavimas", "klaida", PAV + " pokytis (" + sk(apvalink(pc, 4)) + " %) " + (gr ? "neviršija" : "nesiekia") + " Sutartyje nustatytos ribos (" + zn + sk(rb) + " %) - kainos peržiūros sąlyga neįvykdyta. Sąlyga tikrinama pagal apskaičiuotą pokytį, ne pagal suapvalintą k.", TT, ix.prPoz, 0); }
          else if (kc2 != null && nepas(kc2)) { bus4 = "radinys"; rad("Kainos perskaičiavimas", "tikrinti", PAV + " pokytis (" + sk(apvalink(pc, 4)) + " %) viršija Sutartyje nustatytą ribą (" + zn + sk(rb) + " %), nors suapvalintas k (" + sk(kc2, vki.d) + " %) jos neviršytų - sąlyga tikrinama pagal apskaičiuotą pokytį; jei kita Šalis skaičiuoja kitaip, išsiaiškinkite pagal Sutartį.", TT, ix.prPoz, 0); }
        } else if (!formaTinka) vki.ribaNe = "susitarime necituojama Sutarties sąlyga su kainų pokyčio riba" + (ctx.riba == null ? "" : kat !== "vki" ? ", o pasirinktos formos taisyklė skirta Valstybės duomenų agentūros vartotojų kainų indeksui" : ", o pasirinktos formos taisyklė šiai formulei netaikoma");
      }
      Object.keys(a.indeksai).forEach(function (kat) {
        var ix = a.indeksai[kat], TT = T[ix.doc], k = kat === "bendras" ? Kb : Kst[kat], santykis = ix.pb / ix.pr, pk = a.pokyciai[kat];
        if (vkiKat(kat)) { vkiPatikra(ix, TT, kat); return; }
        if (pk && kat !== "bendras") {
          var pc = (santykis - 1) * 100;
          if (!atit(pk.v, pc, pk.dec, paklaida(ix) * 100)) {
            /* skirtumas tik paskutiniame skaitmenyje (dažnai skaičius nukirstas, ne suapvalintas), o koeficientas pagal formą tas pats - įtakos kainai nėra */
            var beItakos = kDec != null && apvalink(1 + pk.v / 100, kDec) === apvalink(santykis, kDec) && Math.abs(pk.v - pc) <= Math.pow(10, -pk.dec) * 1.01 + paklaida(ix) * 100;
            bus4 = "radinys"; rad("Kainos perskaičiavimas", beItakos ? "tikrinti" : "klaida", "Indekso pokytis (" + KAT_PAV[kat] + ") nurodytas " + sk(pk.v) + " %, o pagal indeksų reikšmes (" + sk(ix.pr) + " ir " + sk(ix.pb) + ") jis yra " + sk(apvalink(pc, pk.dec), pk.dec) + " %." +
              (beItakos ? " Koeficientas, apvalinamas iki " + kDec + " skaitmenų, nuo to nesikeičia (" + sk(apvalink(santykis, kDec), kDec) + "), bet skaičių pataisykite." : ""), T[pk.doc], pk.poz, pk.ilgis);
          }
        }
        if (kat === "bendras" && k) {
          var kb = apvalink(santykis, k.dec);
          if (!atit(k.v, santykis, k.dec, paklaida(ix))) { bus4 = "radinys"; rad("Kainos perskaičiavimas", "klaida", "Koeficientas (" + KAT_PAV.bendras + ") nurodytas " + sk(k.v) + ", o pagal indeksų reikšmes (" + sk(ix.pr) + " ir " + sk(ix.pb) + ") jis yra " + sk(kb, k.dec) + ".", T[k.doc], k.poz, k.ilgis); }
        }
        if (kat === "bendras") {
          var pok = (santykis - 1) * 100, rb = ctx.riba != null ? ctx.riba : a.riba;
          var pz = a.pokyciai.bendras;
          if (pz && !atit(pz.v, pok, pz.dec, paklaida(ix) * 100)) { bus4 = "radinys"; rad("Kainos perskaičiavimas", rb != null && (Math.abs(pz.v) >= rb) === (Math.abs(pok) >= rb) && Math.abs(pz.v - pok) <= Math.pow(10, -pz.dec) * 1.01 + paklaida(ix) * 100 ? "tikrinti" : "klaida", "Bendro indekso pokytis nurodytas " + sk(pz.v) + " %, o pagal indeksų reikšmes (" + sk(ix.pr) + " ir " + sk(ix.pb) + ") jis yra " + sk(apvalink(pok, pz.dec), pz.dec) + " %.", T[pz.doc], pz.poz, pz.ilgis); }
          if (rb != null && Math.abs(pok) < rb - 1e-9) { bus4 = "radinys"; rad("Kainos perskaičiavimas", "klaida", "Bendro indekso pokytis (" + sk(apvalink(pok, 2), 2) + " %) mažesnis už Sutartyje nustatytą ribą (" + sk(rb) + " %) - kainos peržiūros sąlyga neįvykdyta.", TT, ix.prPoz, 0); }
          return;
        }
        if (!k) return;
        var d = kDec != null ? kDec : k.dec, kc = apvalink(santykis, d);
        if (!atit(k.v, santykis, Math.min(k.dec, d), paklaida(ix)) && !atit(k.v, santykis, k.dec, paklaida(ix))) { bus4 = "radinys"; rad("Kainos perskaičiavimas", "klaida", "Koeficientas (" + KAT_PAV[kat] + ") nurodytas " + sk(k.v) + ", o pagal indeksų reikšmes (" + sk(ix.pr) + " ir " + sk(ix.pb) + ") jis yra " + sk(kc, d) + ".", T[k.doc], k.poz, k.ilgis); }
      });
      /* perskaičiuotas įkainis ir Sutarties vertės pokytis - sveikas įkainio pokyčių skaičius (likę vienodi mokėjimai) */
      if (vki && vki.k != null && a.ikainis) {
        var ik = a.ikainis, ikL = r2(ik.a + r2(ik.a * vki.k / 100)), ikBlog = Math.abs(ikL - ik.b) >= 0.005, ikT = "Įkainis: " + eur(ik.a) + " × (1 + " + sk(vki.k) + " / 100) = " + eur(ikL) + " Eur.";
        if (ikBlog) { bus4 = "radinys"; rad("Kainos perskaičiavimas", "klaida", "Perskaičiuotas įkainis nurodytas " + eur(ik.b) + " Eur be PVM, o pagal k = " + sk(vki.k) + " % jis yra " + eur(ikL) + " Eur (" + eur(ik.a) + " × (1 + " + sk(vki.k) + " / 100)).", P, ik.poz, ik.ilgis); }
        if (ik.nuo != null && ik.iki != null && Math.abs(ik.b - ik.a) >= 0.005) {
          var dV = r2(ik.iki - ik.nuo), nM = Math.round(dV / (ik.b - ik.a)), vOk = nM >= 1 && Math.abs(r2(nM * r2(ik.b - ik.a)) - dV) < 0.005;
          if (vOk) ikT += " Sutarties vertė pakito " + eur(dV) + " Eur = " + nM + " × " + eur(r2(ik.b - ik.a)) + " Eur: perskaičiuota mokėjimų - " + nM + ", patikrinkite, ar tiek jų ir liko.";
          else { ikBlog = true; rad("Kainos perskaičiavimas", "tikrinti", "Sutarties vertė pakito " + eur(dV) + " Eur, o vieno įkainio pokytis - " + eur(r2(ik.b - ik.a)) + " Eur: sveiko perskaičiuotų mokėjimų skaičiaus nesigauna. Patikrinkite naują Sutarties vertę.", P, ik.vPoz, ik.vIlgis); }
        }
        pt("ikainis", "Perskaičiuotas įkainis", ikBlog ? "radinys" : "gerai", ikT);
      }
      /* VKI: perskaičiuota kaina ir įkainių lentelė */
      if (vki && vki.k != null) {
        var vNe = a.sumos.neatlikta, vAt = a.sumos.atlikta, vNau = a.kainos.length ? a.kainos[a.kainos.length - 1].be : a.sumos.nauja ? a.sumos.nauja.v : null, vNauPoz = a.kainos.length ? a.kainos[a.kainos.length - 1].poz : a.sumos.nauja ? a.sumos.nauja.poz : 0;
        var baze = ctx.kainaIki != null ? ctx.kainaIki : vAt && vNe ? r2(vAt.v + vNe.v) : null;
        var IE = [], ieT = null, fK = 1 + vki.k / 100;
        T.forEach(function (x) { var e = ikainiuEilutes(x, vki.k); if (e.length > IE.length) { IE = e; ieT = x; } });
        if (vNe && vNau != null && baze != null) {
          var lauk = r2(baze + vNe.v * vki.k / 100), alt = r2(baze + vNe.v * vki.pc / 100), dK = Math.abs(lauk - vNau);
          /* eilučių sumos (žiniaraštis, sumų lentelė), kurios kartu sudaro perskaičiuojamą dalį: kaina gali būti suapvalintų eilučių suma (G-Procure generatorius taip skaičiuoja,
             kai pridedamas žiniaraštis; 2026-12-01, savininko patikra - generatoriaus susitarimas gaudavo klaidą) */
          var eilSuma = null;
          [IE.map(function (e) { return e.x; }), (a.ziniarastis || []).filter(function (z) { return z.k != null && Math.abs(z.k - fK) < 0.0006; }).map(function (z) { return z.H; })].forEach(function (xs) {
            if (eilSuma != null || !xs.length || Math.abs(xs.reduce(function (q, x) { return q + x; }, 0) - vNe.v) >= 0.005) return;
            eilSuma = r2(xs.reduce(function (q, x) { return q + r2(x * fK); }, 0));
          });
          var laukE = eilSuma != null ? r2(baze + eilSuma - vNe.v) : null;
          if (dK >= 0.005 && laukE != null && Math.abs(laukE - vNau) < 0.005) {
            vki.kaina = "eil";
            rad("Kainos perskaičiavimas", "info", "Perskaičiuota kaina (" + eur(vNau) + " Eur be PVM) apskaičiuota sudėjus perskaičiuotas eilučių sumas (kiekviena × (1 + " + sk(vki.k) + " / 100), suapvalinta iki cento) - nuo " + eur(baze) + " + " + eur(vNe.v) + " × " + sk(vki.k) + " / 100 = " + eur(lauk) + " Eur ji skiriasi " + eur(dK) + " Eur dėl apvalinimo.", P, vNauPoz, 0);
          } else if (dK > 0.011) {
            bus4 = "radinys";
            rad("Kainos perskaičiavimas", "klaida", "Perskaičiuota kaina (" + eur(vNau) + " Eur be PVM) nesutampa su apskaičiuota: " + eur(baze) + " + " + eur(vNe.v) + " × " + sk(vki.k) + " / 100 = " + eur(lauk) + " Eur." +
              (Math.abs(alt - vNau) <= 0.011 ? " Kaina perskaičiuota pagal neapvalintą pokytį (" + sk(apvalink(vki.pc, 4)) + " %), o taikomas suapvalintas k = " + sk(vki.k) + " %." : "") + (ctx.kainaIki != null ? " Kaina iki pakeitimo - pagal šioje naršyklėje įrašytą Sutartį." : ""), P, vNauPoz, 0);
          } else if (dK >= 0.005) {
            /* 1 ct (2026-12-01: 267 120,00 × 1,0398 = 277 751,376, o susitarime 277 751,37 - nukirsta, ne suapvalinta) */
            vki.kaina = "ct"; bus4 = "radinys";
            rad("Kainos perskaičiavimas", "tikrinti", "Perskaičiuota kaina (" + eur(vNau) + " Eur be PVM) skiriasi nuo apskaičiuotos (" + eur(baze) + " + " + eur(vNe.v) + " × " + sk(vki.k) + " / 100 = " + eur(lauk) + " Eur) " + eur(dK) + " Eur - tikėtina, suma nukirsta, o ne suapvalinta iki cento. Patikrinkite ir pataisykite kartu su PVM ir suma su PVM.", P, vNauPoz, 0);
          } else vki.kaina = true;
        } else { vki.kaina = false; vki.priezastis = !vNe ? "susitarime nerasta perskaičiuojamos Sutarties dalies vertė" : vNau == null ? "susitarime nerasta perskaičiuota kaina be PVM" : "nežinoma kaina iki pakeitimo - ji tekste nenurodyta, o Sutartis šioje naršyklėje neįrašyta"; }
        if (IE.length) {
          var blog = IE.filter(function (e) { return Math.abs(apvalink(e.x * (1 + vki.k / 100), e.dec) - e.y) > Math.pow(10, -e.dec) * 0.51; });
          if (blog.length) {
            bus4 = "radinys";
            var neapv = blog.every(function (e) { return Math.abs(apvalink(e.x * (1 + vki.pc / 100), e.dec) - e.y) <= Math.pow(10, -e.dec) * 0.51; });
            var b0 = blog[0];
            rad("Kainos perskaičiavimas", "klaida", "Įkainių lentelėje " + blog.length + " eil. įkainiai perskaičiuoti ne su k = " + sk(vki.k) + " %" + (neapv ? " - su neapvalintu pokyčiu (" + sk(apvalink(vki.pc, 4)) + " %)" : "") +
              " (" + (blog.length > 1 ? "pvz., " : "") + (b0.pav ? "„" + String(b0.pav).slice(0, 80) + "“: " : "") + eur(b0.x) + " × " + sk(apvalink(1 + vki.k / 100, 6)) + " = " + eur(apvalink(b0.x * (1 + vki.k / 100), b0.dec)) + ", o lentelėje - " + eur(b0.y) + ").", ieT, b0.poz, 0);
          }
          pt("ikainiai", "Perskaičiuoti įkainiai", blog.length ? "radinys" : "gerai", "Patikrinta įkainių eilučių: " + IE.length + ".");
        }
      }
      /* Koeficiento formų įkainių lentelė: K - bendras (ar vienintelis) koeficientas; tikrinama, ar įkainiai perskaičiuoti su juo ir suapvalinti iki cento.
         Kitaip - su suapvalintu pokyčiu k (17,53 % vietoje K = 1,1753300913) ar apvalinta aukštyn (ROUNDUP) - faktai, sprendimas pagal Sutartį. */
      var ikainiaiKoef = function () {
        if (vki) return false;
        var kq = Kst.bendras ? ["bendras"] : KstS.slice(), IK = [], ikT = null;
        if (!kq.length) return false;
        /* eilutė - prie artimiausio koeficiento (eksploatavimo formoje: darbų įkainiai - darbo užmokesčio K, medžiagų - medžiagų K) */
        T.forEach(function (x) {
          var po = {};
          kq.forEach(function (q) { ikainiuEilutes(x, (Kst[q].v - 1) * 100).forEach(function (e) { var d = Math.abs(e.y / e.x - Kst[q].v); if (!po[e.poz] || d < po[e.poz].d) po[e.poz] = { e: e, q: q, d: d }; }); });
          var e = Object.keys(po).map(function (k) { var o = po[k]; o.e.q = o.q; return o.e; });
          if (e.length > IK.length) { IK = e; ikT = x; }
        });
        if (IK.length < 3) return false;
        /* kiekvienai rūšiai - kuris būdas paaiškina daugiausia eilučių: pagal formą (K, iki cento), aukštyn (K), su suapvalintu k, su suapvalintu k ir aukštyn (ROUNDUP) */
        var aukst = function (v) { return Math.ceil(v * 100 - 1e-7) / 100; }, st = {}, kita = [], pvz = null, dmax = 0;
        IK.forEach(function (e) {
          var f = Kst[e.q].v, k2 = apvalink((f - 1) * 100, 2), f2 = 1 + k2 / 100, s0 = st[e.q] = st[e.q] || { n: 0, k2: k2, f2: f2, c: { U: 0, R2: 0, U2: 0 }, eil: [] };
          var lyg = function (q) { return Math.abs(q - e.y) < 0.005; };
          e.h = { R: lyg(r2(e.x * f)), U: lyg(aukst(e.x * f)), R2: lyg(r2(e.x * f2)), U2: lyg(aukst(e.x * f2)) };
          s0.n++; s0.eil.push(e);
          if (e.h.R) return;
          if (!pvz) pvz = e;
          dmax = Math.max(dmax, Math.abs(r2(e.x * f) - e.y));
          ["U", "R2", "U2"].forEach(function (h) { if (e.h[h]) s0.c[h]++; });
        });
        var kat = Object.keys(st);
        if (!pvz) { pt("ikainiai", "Perskaičiuoti įkainiai", "gerai", "Patikrinta įkainių eilučių: " + IK.length + " - perskaičiuoti su susitarime nurodytais koeficientais (" + kat.map(function (q) { return KAT_PAV[q] + " K = " + sk(Kst[q].v); }).join("; ") + ") ir suapvalinti iki cento."); return true; }
        bus4 = "radinys";
        var dal = [];
        kat.forEach(function (q) {
          var s0 = st[q], h = ["R2", "U2", "U"].reduce(function (x, y) { return s0.c[y] > s0.c[x] ? y : x; }, "R2");
          if (!s0.c[h]) { s0.eil.forEach(function (e) { if (!e.h.R) kita.push(e); }); return; }
          var n = s0.eil.filter(function (e) { return e.h.R || e.h[h]; }).length;
          s0.eil.forEach(function (e) { if (!e.h.R && !e.h[h]) kita.push(e); });
          dal.push(KAT_PAV[q] + " (K = " + sk(Kst[q].v) + "): " + n + " iš " + s0.n + " eil. atitinka perskaičiavimą " + (h === "U" ? "su K, apvalinant aukštyn iki cento" :
            "su suapvalintu pokyčiu k = " + sk(s0.k2) + " % (koeficientas " + sk(s0.f2) + ")" + (h === "U2" ? ", apvalinant aukštyn iki cento" : "")));
        });
        var pv0 = IK.filter(function (e) { return !e.h.R && kita.indexOf(e) < 0; })[0] || pvz, f0 = Kst[pv0.q].v, kp = kita[0];
        var pavT = function (e) { return e.pav ? "„" + String(e.pav).slice(0, 80) + "“: " : ""; };
        /* klaida - kai kuri nors eilutė neatitinka nė vieno būdo daugiau nei 1 ct; 1 ct - „Patikrinkite“ */
        var kitaDaug = kita.some(function (e) { return Math.abs(r2(e.x * Kst[e.q].v) - e.y) > 0.011; });
        rad("Kainos perskaičiavimas", kitaDaug ? "klaida" : "tikrinti", "Įkainių lentelėje (" + IK.length + " eil.) įkainiai perskaičiuoti ne taip, kaip nurodyta susitarime (K, suapvalinant iki cento)" +
          (dal.length ? ": " + dal.join("; ") : "") + ". Pvz., " + pavT(pv0) + eur(pv0.x) + " × " + sk(f0) + " = " + eur(r2(pv0.x * f0)) + ", o lentelėje - " + eur(pv0.y) + "; didžiausias skirtumas įkainiui - " + eur(dmax) + " Eur." +
          (kp && kp !== pv0 ? " Dar " + kita.length + " eil. perskaičiuota kitaip (pvz., " + pavT(kp) + eur(kp.x) + " × " + sk(Kst[kp.q].v) + " = " + eur(r2(kp.x * Kst[kp.q].v)) + ", o lentelėje - " + eur(kp.y) + ")." : "") +
          " Patikrinkite pagal Sutartį, kaip perskaičiuojami ir apvalinami įkainiai; poveikis kainai priklauso nuo kiekių.", ikT, (kp || pv0).poz, 0);
        pt("ikainiai", "Perskaičiuoti įkainiai", "radinys", "Patikrinta įkainių eilučių: " + IK.length + ".");
        return true;
      };
      /* žiniaraštis: faktiškai taikytas koeficientas */
      var Z = a.ziniarastis || [];
      if (Z.length && KstS.length) {
        var skirt = 0, blogos = {}, ZT = T[a.ziniarastisDoc], formai = 0, formaiN = 0, formaiKat = {}, pagalForma = {}, zH = Z.reduce(function (x, e) { return x + e.H; }, 0);
        Z.forEach(function (e) {
          var kat = e.kat, k = kat && Kst[kat];
          if (!k) { var best = null; Object.keys(Kst).forEach(function (q) { if (!best || Math.abs(Kst[q].v - e.r) < Math.abs(Kst[best].v - e.r)) best = q; }); kat = best; k = Kst[best]; }
          if (!k) return;
          /* koeficientas tikslesnis, nei leidžia Sutarties forma: kiek pasikeistų suma, jį suapvalinus pagal formą */
          var Jt = r2(e.H * k.v), atitinka = Math.abs(Jt - e.J) <= 0.011;
          if (kDec != null && k.dec > kDec && !vkiKat(kat)) {
            /* koeficientas pagal formą - iš indeksų santykio, kai reikšmės žinomos; kitaip - suapvalinus susitarime nurodytą (2026-12-01, savininko patikra:
               susitarime 1,2485, žiniaraštyje 1,249, o pagal indeksų santykį 1,24846 forma duoda 1,248 - dvigubas apvalinimas) */
            var ixK = a.indeksai[kat], q10 = Math.pow(10, kDec), kf = ixK ? apvalink(ixK.pb / ixK.pr, kDec) : apvalink(k.v, kDec), Jf = r2(e.H * kf);
            /* be indeksų reikšmių, kai susitarime nurodyto koeficiento skaitmenys po formos tikslumo - lygiai pusė (1,2485), pagal formą gali būti abu (1,248 ir 1,249) */
            var pusiau = !ixK && Math.abs(k.v * q10 - Math.floor(k.v * q10 + 1e-9) - 0.5) < 1e-6;
            /* žiniaraštyje taikytas jau suapvalintas pagal formą koeficientas - suma teisinga, skiriasi tik susitarimo tekstas (mažai sumai tinka abu - tada laikoma, kad taikytas susitarimo) */
            if (!atitinka && Math.abs(Jf - e.J) <= 0.011) {
              var pf = pagalForma[kat] = pagalForma[kat] || { n: 0, kf: kf, poz: e.poz, pusiau: pusiau, kfz: apvalink(kf - 1 / q10, kDec), J: 0, Jz: 0 };
              pf.n++; pf.J += e.J; pf.Jz += r2(e.H * pf.kfz);
              return;
            }
            if (Math.abs(Jf - e.J) > 0.005) { formai += Jf - e.J; formaiN++; formaiKat[kat] = r2((formaiKat[kat] || 0) + Jf - e.J); }
          }
          if (!atitinka) { skirt += Jt - e.J; var b = blogos[kat] = blogos[kat] || { n: 0, r: e.r, rodoma: e.k, poz: e.poz }; b.n++; }
        });
        /* taikytas koeficientas rodomas tiek skaitmenų, kad skirtųsi nuo susitarime nurodytojo (0,968751 ir 0,9688) */
        var rodyk = function (r, kv) { for (var d = 4; d <= 6; d++) if (apvalink(r, d) !== kv) return sk(apvalink(r, d)); return sk(apvalink(r, 6)); };
        var kats = Object.keys(blogos);
        if (kats.length) {
          bus4 = "radinys";
          var nauja = a.kainos.length ? a.kainos[a.kainos.length - 1].be : null;
          kats.forEach(function (kat) {
            var b = blogos[kat];
            rad("Kainos perskaičiavimas", "klaida", "Žiniaraštyje " + b.n + " eil. (" + KAT_PAV[kat] + ") suma perskaičiuota su koeficientu " + rodyk(b.r, Kst[kat].v) + (b.rodoma != null && b.rodoma !== apvalink(b.r, 4) ? " (lentelėje rodoma " + sk(b.rodoma) + ")" : "") + ", o susitarime nurodytas koeficientas - " + sk(Kst[kat].v) + (kDec != null ? " (pagal Sutarties formą - " + kDec + " skaitmenų tikslumu)" : "") + ".", ZT, b.poz, 0);
          });
          rad("Kainos perskaičiavimas", "klaida", "Su susitarime nurodytais koeficientais perskaičiuota suma būtų " + (skirt >= 0 ? "didesnė" : "mažesnė") + " " + eur(Math.abs(r2(skirt))) + " Eur" + (nauja != null ? ": " + eur(r2(nauja + skirt)) + " Eur be PVM vietoje " + eur(nauja) + " Eur" : "") + ". Kartu pasikeistų PVM, suma su PVM ir nuo kainos skaičiuojamos sumos (pvz., įvykdymo užtikrinimas).", P, a.kainos.length ? a.kainos[a.kainos.length - 1].poz : 0, 0);
        }
        if (formaiN) {
          bus4 = "radinys";
          var fk = Object.keys(formaiKat).filter(function (q) { return Math.abs(formaiKat[q]) >= 0.005; });
          rad("Kainos perskaičiavimas", "klaida", "Pritaikius koeficientus pagal Sutarties formą (" + kDec + " skaitmenų tikslumu), žiniaraščio sumos (" + formaiN + " eil.) būtų " + (formai >= 0 ? "didesnės" : "mažesnės") + " " + eur(Math.abs(r2(formai))) + " Eur be PVM" +
            (fk.length > 1 ? " (" + fk.map(function (q) { return KAT_PAV[q] + " " + (formaiKat[q] >= 0 ? "+" : "-") + eur(Math.abs(formaiKat[q])); }).join(", ") + ")" : "") + "." +
            /* žiniaraštis perskaičiuoja visą įkainių sąrašą, ne tik neatliktų darbų vertę - Sutarties kainai poveikis mažesnis */
            (a.sumos && a.sumos.neatlikta && zH > a.sumos.neatlikta.v * 1.02 ? " Žiniaraštyje perskaičiuota " + eur(zH) + " Eur - daugiau nei perskaičiuojama neatliktų darbų vertė (" + eur(a.sumos.neatlikta.v) + " Eur), todėl Sutarties kainai poveikis mažesnis." : ""), ZT, Z[0].poz, 0);
        }
        var pfk = Object.keys(pagalForma);
        if (pfk.length) {
          bus4 = "radinys";
          /* visose rūšies eilutėse taikytas formos koeficientas - sumos teisingos, todėl koeficiento tikslumo radinys - „Patikrinkite“, ne klaida */
          var svarus = pfk.filter(function (q) { return !blogos[q] && !formaiKat[q]; }), kiti = pfk.filter(function (q) { return svarus.indexOf(q) < 0; });
          svarus.forEach(function (q) {
            var pq = pagalForma[q];
            R.forEach(function (x) {
              if (x._kDecKat !== q) return;
              x.lygis = "tikrinti";
              x.tekstas += pq.pusiau ? " Žiniaraštyje taikytas koeficientas " + sk(pq.kf) + " (" + pq.n + " eil.). Pagal formą (" + kDec + " skaitmenų tikslumu) jis gali būti ir " + sk(pq.kfz, kDec) + ", ir " + sk(pq.kf, kDec) +
                ": susitarime nurodytas " + sk(Kst[q].v) + " jau suapvalintas, o lemia indeksų santykio skaitmenys, kurių tarp įkeltų failų nėra. Įkelkite aktą su indeksų reikšmėmis arba sutikrinkite jas Oficialiosios statistikos portale; jei teisingas " + sk(pq.kfz, kDec) +
                ", žiniaraščio sumos būtų " + eur(Math.abs(r2(pq.J - pq.Jz))) + " Eur mažesnės."
                : " Žiniaraštyje taikytas pagal formą suapvalintas koeficientas " + sk(pq.kf) + " (" + pq.n + " eil.), todėl sumos atitinka formą - susitarime nurodykite taikytą koeficientą.";
            });
          });
          if (kiti.length) rad("Kainos perskaičiavimas", "tikrinti", "Žiniaraštyje dalyje eilučių taikyti pagal Sutarties formą (" + kDec + " skaitmenų tikslumu) suapvalinti koeficientai - " + kiti.map(function (q) { return KAT_PAV[q] + " " + sk(pagalForma[q].kf) + " (" + pagalForma[q].n + " eil.)"; }).join(", ") +
            ", o susitarime nurodyti " + kiti.map(function (q) { return sk(Kst[q].v); }).join(", ") + ". Suvienodinkite: visose eilutėse taikykite tą patį koeficientą.", ZT, pagalForma[kiti[0]].poz, 0);
        }
        /* aprėptis: perskaitytos eilutės ir perskaičiuojama vertė (Rudaminos TP, 2026-11-30: iš pradžių perskaityta tik dalis, o poveikis atrodė galutinis) */
        var ne0 = a.sumos && a.sumos.neatlikta, apr = ne0 && zH <= ne0.v * 1.02 ? " (" + eur(zH) + " iš " + eur(ne0.v) + " Eur perskaičiuojamos vertės)" : "";
        if (ne0 && zH < ne0.v * 0.98) rad("Kainos perskaičiavimas", "info", "Žiniaraštyje perskaitytos eilutės sudaro " + eur(zH) + " Eur iš " + eur(ne0.v) + " Eur perskaičiuojamos vertės - kitų eilučių sumos neatpažintos, todėl žiniaraščio poveikis apskaičiuotas tik perskaitytoms eilutėms.", ZT, Z[0].poz, 0);
        pt("ziniarastis", "Žiniaraštis (kainos perskaičiavimas pagal eilutes)", kats.length || formaiN || pfk.length ? "radinys" : "gerai", "Patikrinta žiniaraščio eilučių: " + Z.length + apr + ".");
      } else if (!Z.length && ikainiaiKoef()) {
        /* koeficiento formos (eksploatavimas ir kt.) įkainių lentelė: įkainis | perskaičiuotas įkainis (2026-12-01, savininko patikra D3) */
      } else if (!vki || KstS.length) pt("ziniarastis", "Žiniaraštis (kainos perskaičiavimas pagal eilutes)", "nepatikrinta", Z.length ? "Susitarime nerasti koeficientai pagal sąnaudų rūšis." : "Žiniaraščio su eilučių sumomis ir koeficientais tarp įkeltų failų nerasta - perskaičiuotos kainos tiksliai patikrinti negalima. Įkelkite žiniaraštį (Excel ar Word) kartu su susitarimu.");
      /* bendra kaina: atlikta + perskaičiuota neatlikta dalis turi būti tarp mažiausio ir didžiausio koeficiento */
      var at = a.sumos.atlikta, ne = a.sumos.neatlikta, nau = a.kainos.length ? a.kainos[a.kainos.length - 1].be : null, ks = KstS.map(function (q) { return Kst[q].v; });
      if (at && ne && nau != null && ks.length) {
        var kmin = Math.min.apply(null, ks), kmax = Math.max.apply(null, ks), avg = (nau - at.v) / ne.v;
        if (avg < kmin - 1e-6 || avg > kmax + 1e-6) { bus4 = "radinys"; rad("Kainos perskaičiavimas", "klaida", "Perskaičiuota kaina (" + eur(nau) + " Eur) nesuderinama su koeficientais: atėmus atliktų darbų vertę (" + eur(at.v) + " Eur), perskaičiuojamos dalies (" + eur(ne.v) + " Eur) vidutinis koeficientas būtų " + sk(apvalink(avg, 4)) + ", o koeficientai - nuo " + sk(kmin) + " iki " + sk(kmax) + ".", P, a.kainos[a.kainos.length - 1].poz, 0); }
      }
      if (vki && !KstS.length) pt("indeksas", "Kainos perskaičiavimas pagal indeksą", bus4, (vki.ix ? "Patikrinti pokytis I, koeficientas ir riba (formulė su X)." : "Patikrinti kainų pokytis k, indeksų reikšmės ir riba.") +
        (vki.kaina === true ? " Perskaičiuota kaina sutampa su apskaičiuota." : vki.kaina === "eil" ? " Perskaičiuota kaina sutampa su suapvalintų eilučių suma." : vki.kaina === "ct" ? " Perskaičiuota kaina skiriasi 0,01 Eur." : vki.kaina === false ? " Perskaičiuota kaina nepatikrinta: " + vki.priezastis + "." : "") +
        (vki.ribaNe ? " Riba nepatikrinta: " + vki.ribaNe + "." : "") +
        (!vki.ix && a.indeksai.vki && ctx.formule !== "proc" ? " Sutarties forma nepasirinkta - k apvalinimas pagal formą nepatikrintas." : ""));
      else pt("indeksas", "Kainos perskaičiavimas pagal indeksą", bus4 === "gerai" && !Object.keys(a.indeksai).length && !a.koeficientai.length ? "nepatikrinta" : bus4, (Object.keys(a.indeksai).length ? "Patikrinti koeficientai ir indeksų reikšmės." : "Indeksų reikšmių (laikotarpio pradžioje ir pabaigoje) įkeltuose failuose nerasta - koeficientai pagal jas neperskaičiuoti.") +
        (kDec == null && ctx.forma == null ? " Sutarties forma nepasirinkta - koeficientų tikslumas pagal formą nepatikrintas." : ""));
      if (a.tipai.ind && !a.uztikrinimas && ctx.garantija !== false) rad("Kainos perskaičiavimas", "tikrinti", "Kaina keičiama, bet susitarime neaptarta, kaip perskaičiuojamas Sutarties įvykdymo užtikrinimas (ir draudimas, jei taikomas) - patikrinkite pagal Sutartį.", P, a.kainos.length ? a.kainos[a.kainos.length - 1].poz : 0, 0);
      /* 4a. Prekių ir paslaugų formų SS 5.3.1.2.5 (VPT tipinėse sąlygose - 5.3.3.5; 2026-12-01): „Šalys privalo susitarime nurodyti vartojimo prekių ir
         paslaugų indekso reikšmę laikotarpio pradžioje ir jo nustatymo datą, indekso reikšmę laikotarpio pabaigoje ir jo nustatymo datą, kainų pokytį (k),
         perskaičiuotą Sutarties kainą / įkainius, perskaičiuotą Pradinės Sutarties vertę.“ Nustatymo data - indekso mėnuo (kaip formos formulėje).
         Forma - pasirinkta (ctx.forma) arba, jei nepasirinkta, pagal susitarimo nuorodą į specialiųjų sąlygų 5.3.1.2 ar 5.3.3 punktą. */
      var pvP = ctx.forma === "VPT_PREKES" || ctx.forma === "VPT_PASLAUGOS" || (!ctx.forma && a.formosPozymiai.ss533) ? "5.3.3.5"
        : ctx.forma === "PREKES" || ctx.forma === "PASLAUGOS" || (!ctx.forma && a.formosPozymiai.ss5312) ? "5.3.1.2.5" : null;
      if (pvP) {
        var pvK = Object.keys(a.indeksai).filter(vkiKat)[0], pvIx = pvK ? a.indeksai[pvK] : null, pvTr = [], pvIk = typeof IE !== "undefined" && IE && IE.length;
        if (!pvIx) pvTr.push("indekso reikšmės laikotarpio pradžioje ir pabaigoje");
        else {
          if (!pvIx.prMen) pvTr.push("laikotarpio pradžios indekso nustatymo data (mėnuo)");
          if (!pvIx.pbMen) pvTr.push("laikotarpio pabaigos indekso nustatymo data (mėnuo)");
        }
        if (!a.kProc && !(a.vkiTeiginiai || []).length && !(pvK && Kst[pvK])) pvTr.push("kainų pokytis (k)");
        if (!a.kainos.length && !a.sumos.nauja && !pvIk) pvTr.push("perskaičiuota Sutarties kaina / įkainiai");
        var pvPrad = /(perskaiciuo\w*\s+(pradin\w*\s+)?(pirkimo\s+)?sutarties\s+vert|pradin\w*\s+(pirkimo\s+)?sutarties\s+vert\w*\s+eur\s+be\s+pvm\s*:)/.test(P.n);
        if (!pvPrad) pvTr.push("perskaičiuota Pradinė Sutarties vertė");
        if (pvTr.length) rad("Kainos perskaičiavimas", "tikrinti", "Sutarties specialiųjų sąlygų " + pvP + " papunktis reikalauja susitarime nurodyti indekso reikšmes ir jų nustatymo datas, kainų pokytį (k), perskaičiuotą Sutarties kainą ar įkainius ir perskaičiuotą Pradinę Sutarties vertę. Susitarime nerasta: " + pvTr.join("; ") + ".", P, 0, 0);
        pt("pv_elementai", "Privalomi perskaičiavimo duomenys (specialiųjų sąlygų " + pvP + " p.)", pvTr.length ? "radinys" : "gerai",
          pvTr.length ? "" : "Indekso reikšmės su mėnesiais, kainų pokytis (k), perskaičiuota kaina" + (pvIk ? " ir įkainiai" : "") + " ir perskaičiuota Pradinė Sutarties vertė - nurodyti.");
      }
    }

    /* 4b. Indeksų reikšmės ir jų mėnesiai (2026-11-30): tarpusavio nuoseklumas, o paspaudus mygtuką - Oficialiosios statistikos portalo reikšmės (ctx.osp).
       Patikra su paskelbtais LITGRID AB susitarimais rado: vienai sąnaudų rūšiai įrašyta kitos rūšies reikšmė, akte nurodytas ne tas mėnuo.
       Nuo 2026-11-30 (1.6.0) - ir ES suderintas vartotojų kainų indeksas pagal Eurostat (ctx.osp.hicpSerijos): serija parenkama pagal reikšmes,
       skirtumas iki 0,01 - „Patikrinkite“ (Eurostat patikslina reikšmes), kitos serijos reikšmė - klaida su serija. */
    var IX = a.indeksai || {}, ixKat = Object.keys(IX).filter(function (k) { return OSP_ID[k]; });
    if (ixKat.length) {
      var busMen = "gerai", busOsp = "gerai", osp = ctx.osp || null, KD = ctx.kTikslumas != null ? ctx.kTikslumas : a.kDecFormoje, ospN = 0, ospOk = 0, ospBe = [], paaiskinta = {};
      /* ES - Eurostat indeksas susitarime: mėnesinis (hicp) arba metinis vidurkis (hicpm) */
      var ES = IX.hicpm ? "hicpm" : "hicp", ESO = OSP_ID[ES];
      /* Eurostat: susitarimo serija (šalių grupė ir bazė); kitos - kitos serijos reikšmei atpažinti */
      var HS = osp && IX[ES] ? (osp[ESO + "Serijos"] || (osp[ESO] ? { "-": osp[ESO] } : null)) : null, hicpS = HS ? (osp[ESO + "Serijos"] ? hicpSerija(IX[ES], HS, a) : "-") : null;
      if (HS && hicpS && HS[hicpS] !== osp[ESO]) { var o2 = {}; Object.keys(osp).forEach(function (q) { o2[q] = osp[q]; }); o2[ESO] = HS[hicpS]; osp = o2; }
      var SRC = { tik: !ixKat.some(function (q) { return q !== ES; }), mix: !!IX[ES] && ixKat.some(function (q) { return q !== ES; }) };
      SRC.pav = SRC.tik ? "Eurostat duomenis" : SRC.mix ? "Oficialiosios statistikos portalą ir Eurostat" : "Oficialiosios statistikos portalą";
      SRC.mygt = SRC.tik ? "Palyginti su Eurostat duomenimis" : SRC.mix ? "Palyginti su Oficialiosios statistikos portalu ir Eurostat" : "Palyginti su Oficialiosios statistikos portalu";
      var kurSrc = function (kat) { return kat === ES ? "Eurostat duomenyse" + (hicpS && hicpS !== "-" ? " (" + serijosPav(hicpS) + ")" : "") : "Oficialiosios statistikos portale"; };
      var suKuo = function (kat) { return kat === ES ? "Eurostat duomenimis" : "Oficialiosios statistikos portalu"; };
      var koefSut = function (kat) { var k = null; a.koeficientai.forEach(function (x) { if (!k && x.kat === kat && x.doc === a.pagrindinis) k = x; }); if (!k) a.koeficientai.forEach(function (x) { if (!k && x.kat === kat) k = x; }); return k; };
      var ospV = function (kat, men) { var d = osp && osp[OSP_ID[kat]]; return d && men && typeof d[men] === "number" ? d[men] : null; };
      /* Eurostat reikšmės - 2 skaitmenys po kablelio */
      var lygus = function (v, dec, x, kat) { return Math.abs(v - x) <= 0.5 * Math.pow(10, -Math.min(dec, kat === ES ? 2 : 4)) + 1e-9; };
      /* kurio indekso ir mėnesio reikšmė tai yra (tik gautame laikotarpyje): statybos sąnaudų indeksai - tarpusavyje, vartotojų kainų - tik savo,
         Eurostat - visose serijose (kita serija - kat „hicpKita“) */
      var kieno = function (v, dec, kat0) {
        var out = [];
        if (kat0 === ES) {
          if (!HS) return out;
          [hicpS].concat(Object.keys(HS).filter(function (q) { return q !== hicpS; })).forEach(function (sr) {
            var d = HS[sr]; if (!d) return;
            Object.keys(d).sort().forEach(function (mn) { if (lygus(v, dec, d[mn], ES)) out.push({ kat: sr === hicpS ? ES : "hicpKita", men: mn, serija: sr }); });
          });
          return out;
        }
        [kat0].concat(Object.keys(OSP_ID).filter(function (q) { return q !== kat0 && q !== "hicp" && q !== "hicpm" && (q === "vki") === (kat0 === "vki"); })).forEach(function (q) {
          var d = osp && osp[OSP_ID[q]]; if (!d) return;
          Object.keys(d).sort().forEach(function (mn) { if (lygus(v, dec, d[mn])) out.push({ kat: q, men: mn }); });
        });
        return out;
      };
      /* daugumos mėnuo kiekvienam taškui (visų indeksų laikotarpis turi būti tas pats) */
      var dauguma = {};
      ["pr", "pb"].forEach(function (k) {
        var c = {}; ixKat.forEach(function (kat) { var mn = IX[kat][k + "Men"]; if (mn) c[mn] = (c[mn] || 0) + 1; });
        var ks = Object.keys(c).sort(function (x, y) { return c[y] - c[x] || (x < y ? -1 : 1); });
        dauguma[k] = ks.length ? { men: ks[0], vienas: ks.length === 1, aiski: ks.length === 1 || c[ks[0]] > c[ks[1]], c: c } : null;
      });
      var vieta = function (kat, k) { return { T: T[IX[kat].doc], poz: IX[kat][k + "Poz"], ilgis: IX[kat][k + "Ilgis"] || 0 }; };
      var didz = function (t) { return t.charAt(0).toUpperCase() + t.slice(1); };
      /* teisingos reikšmės iš portalo (pagal daugumos mėnesį) -> koeficientas ir poveikis */
      var perskaiciuok = function (kat, tiesa) {
        var pr = tiesa.pr, pb = tiesa.pb;
        if (pr == null || pb == null) return "";
        var k = kat === "bendras" ? null : koefSut(kat), Kn = pb / pr, t = " Su " + (kat === ES ? "Eurostat" : "portalo") + " reikšmėmis (" + sk(pr) + " ir " + sk(pb) + ") ";
        if (vkiKat(kat)) {
          var ixv = IX[kat], sen = (ixv.pb / ixv.pr - 1) * 100, nau = (Kn - 1) * 100, rbv = a.ribaSut ? a.ribaSut.v : kat === "vki" ? (ctx.riba != null ? ctx.riba : a.riba) : null, grv = a.ribaSut ? a.ribaSut.gr : !!ctx.grieztas;
          t += "kainų pokytis būtų " + sk(apvalink(nau, 4)) + " % (pagal susitarimo reikšmes - " + sk(apvalink(sen, 4)) + " %).";
          /* suapvalintas k (ne formulei su X) ir jo poveikis neįvykdytos dalies kainai */
          var kp = a.kProc, kd = kp ? (kat === "vki" && ctx.formule === "proc" && ctx.kTikslumas != null ? ctx.kTikslumas : kp.dec) : null;
          if (kp && !a.formuleIX && kd != null) {
            var kn = apvalink(nau, kd);
            if (Math.abs(kn - kp.v) <= 1e-9) t += " Suapvalintas k - " + sk(kn, kd) + " %, toks pat kaip susitarime.";
            else {
              t += " Suapvalintas k būtų " + sk(kn, kd) + " % (susitarime - " + sk(kp.v) + " %).";
              var neV = a.sumos && a.sumos.neatlikta ? a.sumos.neatlikta.v : null;
              if (neV) { var dk = r2(neV * (kn - kp.v) / 100); t += " Neįvykdytos Sutarties dalies (" + eur(neV) + " Eur) kaina būtų " + (dk >= 0 ? "didesnė " : "mažesnė ") + eur(Math.abs(dk)) + " Eur be PVM."; }
            }
          }
          var virs = function (x) { return grv ? Math.abs(x) > rbv + 1e-9 : Math.abs(x) >= rbv - 1e-9; };
          if (rbv != null && virs(nau) !== virs(sen)) t += virs(nau) ? " Kainos peržiūros sąlyga (" + (grv ? "daugiau kaip " : "ne mažiau kaip ") + sk(rbv) + " %) būtų įvykdyta." : " Kainos peržiūros sąlyga (" + (grv ? "daugiau kaip " : "ne mažiau kaip ") + sk(rbv) + " %) NEBŪTŲ įvykdyta.";
          return t;
        }
        if (kat === "bendras") {
          var pok = (Kn - 1) * 100, rb = ctx.riba != null ? ctx.riba : a.riba, ix = IX.bendras, senas = (ix.pb / ix.pr - 1) * 100;
          t += "bendro indekso pokytis būtų " + sk(apvalink(pok, 2), 2) + " % (pagal akto reikšmes - " + sk(apvalink(senas, 2), 2) + " %).";
          if (rb != null && (Math.abs(pok) >= rb - 1e-9) !== (Math.abs(senas) >= rb - 1e-9)) t += Math.abs(pok) >= rb ? " Kainos peržiūros sąlyga (ne mažiau kaip " + sk(rb) + " %) būtų įvykdyta." : " Kainos peržiūros sąlyga (ne mažiau kaip " + sk(rb) + " %) NEBŪTŲ įvykdyta.";
          return t;
        }
        if (!k) return t + "koeficientas būtų " + sk(apvalink(Kn, KD != null ? KD : 4), KD != null ? KD : 4) + ".";
        var d = KD != null ? KD : k.dec, Kc = apvalink(Kn, d);
        if (Math.abs(Kc - k.v) <= 0.5 * Math.pow(10, -Math.min(d, k.dec)) + 1e-9) return t + "koeficientas pagal Sutarties formą tas pats (" + sk(Kc, d) + ").";
        t += "koeficientas būtų " + sk(Kc, d) + ", o susitarime - " + sk(k.v) + ".";
        /* poveikis - pagal žiniaraštyje faktiškai perskaičiuotas sumas (ne pagal susitarime nurodytą koeficientą) */
        var ZK = (a.ziniarastis || []).filter(function (e) { return e.kat === kat; }), H = ZK.reduce(function (x, e) { return x + e.H; }, 0);
        if (H > 0) { var dlt = r2(ZK.reduce(function (x, e) { return x + r2(e.H * Kc) - e.J; }, 0)); t += " Pagal žiniaraščio eilutes (" + eur(H) + " Eur) perskaičiuota suma būtų " + (dlt >= 0 ? "didesnė " : "mažesnė ") + eur(Math.abs(dlt)) + " Eur be PVM."; }
        else if (a.sumos && a.sumos.neatlikta) t += " Kiek pasikeistų kaina, priklauso nuo šios sąnaudų rūšies dalies perskaičiuojamoje vertėje.";
        return t;
      };
      /* 1) palyginimas su portalu */
      if (osp) {
        ixKat.forEach(function (kat) {
          var tiesa = {}, rastos = [];
          ["pr", "pb"].forEach(function (k) {
            var ix = IX[kat], v = ix[k], dec = ix[k + "Dec"] != null ? ix[k + "Dec"] : 4, men = ix[k + "Men"], dm = dauguma[k], tiksl = dm && dm.aiski ? dm.men : men;
            tiesa[k] = ospV(kat, tiksl || men);
            if (!men) {
              var kk = kieno(v, dec, kat).filter(function (x) { return x.kat === kat; });
              if (kk.length) { ospN++; ospOk++; return; }
              ospBe.push(KAT_KILM[kat] + " " + (k === "pr" ? "pradžios" : "pabaigos") + " reikšmė " + sk(v) + " - mėnuo nenurodytas ir gautame laikotarpyje tokios reikšmės nėra");
              return;
            }
            var ov = ospV(kat, men);
            if (ov == null) { ospBe.push(KAT_KILM[kat] + " - " + menZod(men) + " reikšmės " + (kat === ES ? "Eurostat" : "portalas") + " nepateikė"); return; }
            ospN++;
            if (lygus(v, dec, ov, kat)) {
              ospOk++;
              /* reikšmė teisinga savo mėnesiui, bet kitų indeksų laikotarpis kitas */
              if (dm && dm.aiski && men !== dm.men) {
                paaiskinta[kat + k] = true;
                rastos.push({ k: k, lygis: "klaida", t: didz(KAT_KILM[kat]) + " indekso reikšmė " + TASK[k] + " (" + sk(v) + ") - " + menZod(men) + " mėn. (sutampa su " + suKuo(kat) + "), o kitų indeksų " + TASK[k] + " - " + menZod(dm.men) + " mėn. Visiems indeksams taikomas tas pats laikotarpis: " + menZod(dm.men) + " mėn. reikšmė - " + (ospV(kat, dm.men) != null ? sk(ospV(kat, dm.men)) : "portalas nepateikė") + "." });
              }
              return;
            }
            paaiskinta[kat + k] = true;
            var tekstas = didz(KAT_KILM[kat]) + " indekso reikšmė " + TASK[k] + " nurodyta " + sk(v) + " (" + menZod(men) + " mėn.), o " + kurSrc(kat) + " " + menZod(men) + " mėn. reikšmė - " + sk(ov) + ".";
            /* Eurostat kartais patikslina paskelbtas reikšmes 0,01 (prc_hicp_midx ir prc_hicp_minr 2024-02) - ne klaida, o patikrinti */
            if (kat === ES && Math.abs(v - ov) <= 0.0101) {
              rastos.push({ k: k, lygis: "tikrinti", per: true, t: tekstas + " Skirtumas " + sk(apvalink(Math.abs(v - ov), 2), 2) + " - Eurostat kartais patikslina anksčiau paskelbtas reikšmes, todėl patikrinkite, kokia reikšmė buvo paskelbta kreipimosi dieną." });
              return;
            }
            var kk2 = kieno(v, dec, kat), tas = kk2.filter(function (x) { return x.kat === kat; }), kitas = kk2.filter(function (x) { return x.kat !== kat && x.men === men; })[0] || kk2.filter(function (x) { return x.kat !== kat; })[0];
            var men2 = tas.length ? tas.filter(function (x) { return dm && x.men === dm.men; })[0] || tas[0] : null;
            if (men2 && dm && dm.aiski && men2.men === dm.men && men !== dm.men) {
              /* reikšmė teisinga, klaidingas tik mėnuo akte */
              rastos.push({ k: k, lygis: "tikrinti", t: didz(KAT_KILM[kat]) + " indekso reikšmė " + TASK[k] + " (" + sk(v) + ") - " + (kat === ES ? "Eurostat" : "Oficialiosios statistikos portalo") + " " + menZod(men2.men) + " mėn. reikšmė, o akte nurodytas " + menZod(men) + " mėnuo. Kitų indeksų " + TASK[k] + " - irgi " + menZod(dm.men) + " mėn., todėl tikėtina, kad klaidingas tik mėnuo - jį pataisykite." });
              tiesa[k] = v;
              return;
            }
            if (men2) tekstas += " " + sk(v) + " - šio indekso " + menZod(men2.men) + " mėn. reikšmė.";
            else if (kitas && kitas.kat === "hicpKita") tekstas += " " + sk(v) + " - ES suderinto vartotojų kainų indekso (" + serijosPav(kitas.serija) + ") " + menZod(kitas.men) + " mėn. reikšmė: tikėtina, kad imta kitos šalių grupės ar kitos bazės serija.";
            else if (kitas) tekstas += " " + sk(v) + " - " + KAT_KILM[kitas.kat] + " indekso " + menZod(kitas.men) + " mėn. reikšmė: tikėtina, kad įrašyta kitos sąnaudų rūšies reikšmė.";
            else tekstas += kat === "vki" ? " Gautame laikotarpyje tokios vartotojų kainų indekso reikšmės nėra." : kat === ES ? " Gautame laikotarpyje tokios ES suderinto vartotojų kainų indekso reikšmės nėra nė vienoje serijoje (Europos Sąjunga, euro zona, Lietuva; 2015 ir 2025 m. = 100)." : " Gautame laikotarpyje tokios šio ar kito statybos sąnaudų indekso reikšmės nėra.";
            rastos.push({ k: k, lygis: "klaida", t: tekstas });
          });
          if (!rastos.length) return;
          busOsp = "radinys";
          /* teisingomis reikšmėmis perskaičiuotas koeficientas - prie pirmos klaidos (Eurostat patikslinimo atveju - prie jo) */
          var pi = -1; rastos.forEach(function (x, i) { if (pi < 0 && x.lygis === "klaida") pi = i; });
          if (pi < 0) rastos.forEach(function (x, i) { if (pi < 0 && x.per) pi = i; });
          var pers = pi >= 0 ? perskaiciuok(kat, tiesa) : "";
          rastos.forEach(function (x, i) { var vt = vieta(kat, x.k); rad("Indeksų reikšmės", x.lygis, x.t + (i === pi ? pers : ""), vt.T, vt.poz, vt.ilgis); });
        });
      }
      /* 2) be portalo (arba jo nepaaiškinta): skirtingi mėnesiai ir vienodos skirtingų rūšių reikšmės */
      ["pr", "pb"].forEach(function (k) {
        var dm = dauguma[k];
        if (dm && !dm.vienas) {
          busMen = "radinys";
          var kitokie = ixKat.filter(function (kat) { var mn = IX[kat][k + "Men"]; return mn && (dm.aiski ? mn !== dm.men : true) && !paaiskinta[kat + k]; });
          if (kitokie.length && (dm.aiski ? true : !osp)) {
            busMen = "radinys";
            var vt = vieta(kitokie[0], k);
            rad("Indeksų reikšmės", "tikrinti", "Indeksų reikšmės " + TASK[k] + " nurodytos skirtingų mėnesių: " + (dm.aiski ? kitokie.map(function (kat) { return KAT_KILM[kat] + " indekso - " + menZod(IX[kat][k + "Men"]) + " mėn."; }).join(", ") + ", kitų - " + menZod(dm.men) + " mėn."
              : ixKat.map(function (kat) { return KAT_KILM[kat] + " - " + menZod(IX[kat][k + "Men"]) + " mėn."; }).join(", ") + ".") + " Visiems indeksams taikomas tas pats laikotarpis - patikrinkite mėnesį ir reikšmę" + (osp ? "." : " (palyginkite su " + (SRC.tik ? "Eurostat duomenimis" : "Oficialiosios statistikos portalu") + ")."), vt.T, vt.poz, vt.ilgis);
          }
        }
        var bv = {};
        ixKat.forEach(function (kat) {
          if (kat === "bendras" || paaiskinta[kat + k]) return;
          var key = String(IX[kat][k]);
          (bv[key] = bv[key] || []).push(kat);
        });
        Object.keys(bv).forEach(function (key) {
          var ks = bv[key];
          if (ks.length < 2 || (ks.every(function (kat) { var ov = ospV(kat, IX[kat][k + "Men"]); return ov != null && lygus(IX[kat][k], IX[kat][k + "Dec"] || 4, ov, kat); }))) return;
          busMen = "radinys";
          var vt = vieta(ks[1], k);
          rad("Indeksų reikšmės", "tikrinti", didz(ks.map(function (kat) { return KAT_KILM[kat]; }).join(" bei ")) + " indeksų reikšmės " + TASK[k] + " vienodos (" + sk(+key) + ") - tikėtina, kad vienai sąnaudų rūšiai įrašyta kitos rūšies reikšmė." + (osp ? "" : " Palyginkite su Oficialiosios statistikos portalu."), vt.T, vt.poz, vt.ilgis);
        });
      });
      /* 3) ta pati reikšmė skirtinguose dokumentuose skiriasi (aktas ir susitarimas) */
      var mat = {};
      (a.indeksuVietos || []).forEach(function (r) {
        if (!OSP_ID[r.kat]) return;
        var key = r.kat + r.k, x = mat[key];
        if (!x) { mat[key] = r; return; }
        if (x.doc !== r.doc && !x.pranesta && Math.abs(x.v - r.v) > 0.5 * Math.pow(10, -Math.min(x.dec, r.dec)) + 1e-9) {
          x.pranesta = true; busMen = "radinys";
          rad("Indeksų reikšmės", "tikrinti", didz(KAT_KILM[r.kat]) + " indekso reikšmė " + TASK[r.k] + " dokumentuose skiriasi: „" + T[x.doc].vardas.split(/[\/›]/).pop().trim() + "“ - " + sk(x.v) + ", „" + T[r.doc].vardas.split(/[\/›]/).pop().trim() + "“ - " + sk(r.v) + ".", T[r.doc], r.poz, r.ilgis);
        }
      });
      var menT = ["pr", "pb"].map(function (k) { var dm = dauguma[k]; return dm ? (k === "pr" ? "pradžia - " : "pabaiga - ") + menZod(dm.men) + " mėn." + (dm.vienas ? "" : " (ne visų)") : null; }).filter(Boolean);
      pt("indeksu_menesiai", "Indeksų reikšmės ir jų mėnesiai", busMen,
        ("Rasta indeksų: " + ixKat.length + "; " + (menT.length ? menT.join(", ") : "mėnesiai dokumentuose nenurodyti") + ".").replace(/\.\.$/, "."));
      var ptPav = "Indeksų reikšmės pagal " + SRC.pav;
      if (ctx.ospKlaida) pt("indeksu_osp", ptPav, "nepatikrinta", ctx.ospKlaida);
      else if (!osp) pt("indeksu_osp", ptPav, "nepatikrinta", "Dar nepalyginta - paspauskite „" + SRC.mygt + "“.");
      else pt("indeksu_osp", ptPav, !ospN && ospBe.length ? "nepatikrinta" : busOsp === "gerai" && ospOk === ospN && !ospBe.length ? "gerai" : "radinys",
        "Palyginta reikšmių: " + ospN + ", sutampa: " + ospOk + "." + (ospBe.length ? " Nepalyginta: " + ospBe.join("; ") + "." : "") +
        (hicpS && hicpS !== "-" ? " " + (ES === "hicpm" ? "ES suderinto vartotojų kainų indekso metinis vidurkis palygintas" : "ES suderintas vartotojų kainų indeksas palygintas") + " su Eurostat serija: " + serijosPav(hicpS) + "." : ""));
    }

    if (a.tipai.ter && !a.uztikrinimas && ctx.garantija !== false) rad("Termino pratęsimas", "tikrinti", "Terminas pratęsiamas, bet susitarime neaptarta, ar Sutarties įvykdymo užtikrinimas ir draudimas galios pratęstu terminu - patikrinkite pagal Sutartį (LVAT 2025-02-05 nutartis byloje Nr. eA-227-415/2025: nepratęstas užtikrinimas pakeitė pusiausvyrą rangovo naudai).", P, 0, 0);

    /* 5. Ankstesni pakeitimai */
    if (v && Array.isArray(v.pakeitimai)) {
      /* šis susitarimas jau paskelbtas (jo registracijos numeris antraštėje) - neskaičiuojamas kaip ankstesnis */
      var pask = v.pakeitimai.filter(function (p) { return !p.bendras && !p.panasus && !p.dublis && !(a.susitarimoReg && String(p.nr || "").toUpperCase() === a.susitarimoReg); }).length, bus5 = "gerai";
      if (a.susitarimoNr != null && a.susitarimoNr < pask + 1) { bus5 = "radinys"; rad("Ankstesni pakeitimai", "tikrinti", "Susitarimas pažymėtas Nr. " + a.susitarimoNr + ", o viešuose CVP IS duomenyse šiai Sutarčiai jau paskelbta pakeitimų: " + pask + " - patikrinkite numerį ir ar visi ankstesni susitarimai paminėti.", P, 0, 0); }
      if (a.susitarimoNr > 1 && !a.ankstesni.length) { bus5 = "radinys"; rad("Ankstesni pakeitimai", "tikrinti", "Tai Susitarimas Nr. " + a.susitarimoNr + ", bet ankstesni susitarimai tekste nepaminėti - nurodykite juos preambulėje (kuo Sutartis jau buvo pakeista).", P, 0, 0); }
      pt("ankstesni", "Ankstesni pakeitimai", bus5, "Viešai paskelbta šios Sutarties pakeitimų: " + pask + "; susitarimo numeris - " + (a.susitarimoNr != null ? a.susitarimoNr : "nenurodytas") + "." +
        (/^\d{4}-\d{2}-\d{2}$/.test(ctx.viesaIki || "") ? " Vieši duomenys iki " + ctx.viesaIki + " (naujausia paskelbta pirkimo vykdytojo sutartis ar pakeitimas) - vėliau sudarytų juose nėra." : " Viešuose duomenyse pakeitimai paskelbiami vėliau, nei sudaromi."));
    } else if (a.susitarimoNr > 1 && !a.ankstesni.length) { rad("Ankstesni pakeitimai", "tikrinti", "Tai Susitarimas Nr. " + a.susitarimoNr + ", bet ankstesni susitarimai tekste nepaminėti.", P, 0, 0); pt("ankstesni", "Ankstesni pakeitimai", "radinys"); }
    else pt("ankstesni", "Ankstesni pakeitimai", "nepatikrinta", "Susitarimo numeris su paskelbtais pakeitimais nepalygintas: " + viesaPriez + ".");

    /* 6. Priedai */
    var pr = a.priedai || { sarasas: [] };
    if (!pr.sarasas.length) pt("priedai", "Priedai", "nepatikrinta", "Susitarimo priedų sąrašo („Prie Susitarimo pridedama: ...“) nerasta.");
    else {
      var bus6 = "gerai", body = P.n.slice(0, pr.poz), sarasoTekstas = norm(pr.sarasas.map(function (x) { return x.tekstas; }).join(" | ")), re6 = /(?:pried\w*\s+nr\.?\s*(\d+)|(\d+)\s+pried\w*)/g, m6;
      var minimi = {};
      /* Sutarties priedai („Sutarties 3 priedas“, „specialiųjų sąlygų priedas Nr. 2“) - ne susitarimo */
      while ((m6 = re6.exec(body))) { var nn = m6[1] || m6[2]; if (/sutart\w*|salyg\w*|pirkimo\s+dokument\w*/.test(body.slice(Math.max(0, m6.index - 45), m6.index))) continue; if (minimi[nn] == null) minimi[nn] = m6.index; }
      /* sąrašas numeruotas „8.1., 8.2., 8.3.“ ar „1), 2)“ - k-asis elementas yra k-asis priedas */
      var eilNr = pr.sarasas.map(function (x) { var m7 = /^(?:\d+\.)?(\d+)[.)]?$/.exec(x.nr); return m7 ? +m7[1] : null; }), isEiles = eilNr.every(function (q, i) { return q === i + 1; });
      Object.keys(minimi).forEach(function (nn) {
        if (isEiles && +nn >= 1 && +nn <= eilNr.length) return;
        if (!new RegExp("(priedas\\s+nr\\.?\\s*" + nn + "\\b|(^|[^\\d])" + nn + "\\s+priedas)").test(sarasoTekstas)) { bus6 = "radinys"; rad("Priedai", "tikrinti", "Tekste minimas priedas Nr. " + nn + ", bet jo nėra priedų sąraše.", P, minimi[nn], 0); }
      });
      var failu = Math.max(0, (a.dokumentai || []).length - 1), kitiF = pr.sarasas.length - failu;
      pt("priedai", "Priedai", bus6, "Priedų sąraše: " + pr.sarasas.length + "; kartu su susitarimu įkelta failų: " + failu + "." + (kitiF > 0 ? " Neįkeltų priedų turinys nepatikrintas." : ""));
    }

    /* 6a. Susitarimo teksto nuoseklumas (LITGRID AB susitarimas, 2026-12-01): nuorodos į šio Susitarimo punktus, neuždaryti skliaustai, nebaigta nuostata, nauji terminai po sustabdymo */
    var mSus = /(^|[^a-z])susitare\s*:/.exec(P.n), opNuo = mSus ? mSus.index + mSus[0].length : -1, punktai = [];
    if (opNuo >= 0) {
      var rP = /(^|\n)[^\S\n]*(\d{1,2})\.(?!\d)[^\S\n]/g, mP2, galas = P.n.search(/\n\s*susitarimo priedai|\n\s*prie susitarimo pridedama/);
      rP.lastIndex = opNuo;
      while ((mP2 = rP.exec(P.n))) { if (galas > 0 && mP2.index > galas) break; punktai.push({ nr: +mP2[2], nuo: mP2.index + mP2[1].length }); }
      punktai.forEach(function (x, i) { x.iki = i + 1 < punktai.length ? punktai[i + 1].nuo : (galas > 0 ? galas : P.n.length); });
      if (!(punktai.length >= 3 && punktai.every(function (x, i) { return x.nr === i + 1; }))) punktai = [];
    }
    if (punktai.length) {
      var STOP = /^(sutarties|susitarimo|siame|kitus|kitu|kitas|atitinkamai|visus|visas|budinu|tinkamai)$/, rRef = /sio susitarimo (\d{1,2})\s*punkt\w*\s+(?:numatyt|nustatyt)\w*\s+([a-z ]{3,90})/g, mRef, ref0 = 0;
      while ((mRef = rRef.exec(P.n)) && ref0 < 3) {
        var nrR = +mRef[1], tikslas = punktai.filter(function (x) { return x.nr === nrR; })[0];
        var zod = mRef[2].split(/\s+/).filter(function (w) { return w.length >= 5 && !STOP.test(w); }).slice(0, 3), st = zod.map(function (w) { return w.slice(0, 5); });
        if (st.length < 2) continue;
        var be = function (x) { var s0 = P.n.slice(x.nuo, x.iki); var r0 = mRef.index - x.nuo; return r0 >= 0 && r0 < s0.length ? s0.slice(0, r0) + s0.slice(r0 + mRef[0].length) : s0; };
        var yra = function (x) { var s0 = be(x); return st.every(function (q) { return s0.indexOf(q) >= 0; }); };
        if (!tikslas) { ref0++; rad("Nuorodos", "tikrinti", "Nuoroda į šio Susitarimo " + nrR + " punktą, bet tokio punkto nėra.", P, mRef.index, mRef[0].length); continue; }
        if (yra(tikslas)) continue;
        var kiti = punktai.filter(function (x) { return x.nr !== nrR && yra(x); }).map(function (x) { return x.nr; });
        ref0++;
        var origR = P.t.substr(mRef.index, mRef[0].length).replace(/\s+/g, " ").trim();
        rad("Nuorodos", "tikrinti", "Nuoroda „" + origR + "“: " + nrR + " punkte to nėra" + (kiti.length ? " - tai aprašyta " + kiti.join(" ir ") + (kiti.length > 1 ? " punktuose" : " punkte") : "") + ". Patikrinkite punkto numerį.", P, mRef.index, mRef[0].length);
      }
    }
    var skl = 0;
    /* Pastraipos sudaromos iš eilučių (PDF eilutė lūžta ir skliaustų viduje): nauja pastraipa - eilutė, prasidedanti numeriu („a)“, „1.“, „3.1.“),
       o „a)“, „1)“, „6.1.4.f)“ - numeracija, ne uždaromasis skliaustas (50 LITGRID AB susitarimų, 2026-12-01) */
    var eil9 = P.t.split("\n"), poz9 = 0, past = [];
    eil9.forEach(function (e) {
      if (!past.length || /^\s*(\d{1,2}(\.\d{1,2})*\.|[a-z\u0105-\u017e]\)|\d{1,2}\))\s/i.test(e) || past[past.length - 1].n >= 40) past.push({ nuo: poz9, t: "", n: 0 });
      var pa = past[past.length - 1]; pa.t += (pa.n ? " " : "") + e; pa.n++; if (pa.n === 1) pa.nuo = poz9; pa.poz = pa.poz || []; for (var q = 0; q < e.length; q++) pa.poz.push(poz9 + q); if (pa.n > 1) pa.poz.splice(pa.poz.length - e.length, 0, -1);
      poz9 += e.length + 1;
    });
    /* „Raštas 1)“ uždaro skliaustą; „6.1.4.f)“ - punkto numeris; „1)“, „a)“ be atidaryto skliausto - numeracija */
    past.forEach(function (pa) {
      var st0 = [], s9 = pa.t, per = 0;
      for (var q = 0; q < s9.length; q++) {
        var ch = s9.charAt(q);
        if (ch === "(") { st0.push(q); continue; }
        if (ch !== ")") continue;
        var pr9 = s9.slice(Math.max(0, q - 4), q), sub = /\.([a-z\u0105-\u017e]|\d{1,2})$/i.test(pr9), tok = /(^|[\s.(])([a-z\u0105-\u017e]|\d{1,2})$/i.test(pr9);
        if (st0.length && !sub) st0.pop(); else if (!st0.length && !sub && !tok) per++;
      }
      pa.atv = st0.length ? st0[0] : -1; pa.per = per;
    });
    past.forEach(function (pa, i) {
      if (skl >= 2 || pa.atv < 0) return;
      /* tęsinys kitoje pastraipoje (PDF lentelės eilutės): ten uždaromasis skliaustas be atidaromojo */
      if ((past[i + 1] && past[i + 1].per) || (past[i + 2] && past[i + 2].per)) return;
      skl++; rad("Tekstas", "tikrinti", "Neuždarytas skliaustas - patikrinkite, kur baigiasi skliaustuose esantis tekstas.", P, pa.poz[pa.atv] >= 0 ? pa.poz[pa.atv] : pa.nuo, 1);
    });
    var rNe = /(nebus\s+taikom\w*|netaikom\w*|bus\s+taikom\w*)\s+(sutarties\s+(?:bendruju\s+|specialiuju\s+)?salyg\w*\s+[^;\n]{0,60}?(?:punkt|papunk)\w*\s+pagrindu)/g, mNe;
    while ((mNe = rNe.exec(P.n))) {
      var pr8 = P.n.slice(Math.max(0, mNe.index - 120), mNe.index), c8 = Math.max(pr8.lastIndexOf(","), pr8.lastIndexOf(". "), pr8.lastIndexOf("\n"));
      if (/atsakomyb|netesyb|delspinig|baud|sankcij|isskaitym|palukan|kompensac|sustabdym/.test(pr8.slice(c8 + 1) + mNe[2])) continue;
      rad("Tekstas", "tikrinti", "Sakinyje nenurodyta, kas " + (/^ne/.test(mNe[1]) ? "nebus taikoma" : "bus taikoma") + " (pavyzdžiui, atsakomybė ar netesybos) - nuostata neaiški.", P, mNe.index, mNe[0].length);
      break;
    }
    if (opNuo >= 0 && /sustabd/.test(P.n) && !a.tipai.ter) {
      var rD = /(?:ne\s+veliau\s+kaip\s+)?iki\s+(\d{4}\s*m\.\s*[a-z]+\s+\d{1,2}\s*d\.|\d{4}-\d{2}-\d{2})/g, mD, datos8 = [];
      rD.lastIndex = opNuo;
      while ((mD = rD.exec(P.n)) && datos8.length < 3) datos8.push({ poz: mD.index, txt: P.t.substr(mD.index + mD[0].length - mD[1].length, mD[1].length) });
      if (datos8.length) rad("Terminai", "tikrinti", "Susitarimu atnaujinamas sustabdytas Sutarties vykdymas ir nustatomi terminai (iki " + datos8.map(function (x) { return x.txt; }).join(", iki ") + "). Jei jie vėlesni už Sutartyje nustatytus pagrindinių įsipareigojimų terminus, tai ir Sutarties termino pakeitimas: nurodykite jo pagrindą (" + TIPO_PAGRINDAI.ter.raktai.map(cit).filter(Boolean).join("; ") + ") ir patikrinkite, ar įvykdymo užtikrinimas galios iki naujų terminų pabaigos.", P, datos8[0].poz, 0);
    }

    /* 6b. Word lauko klaidos (neveikianti kryžminė nuoroda ar žymelė) - matomos atspausdintame ir paskelbtame dokumente */
    var LK = a.laukuKlaidos || [];
    if (LK.length) rad("Dokumentas", "klaida", "Dokumente liko Word lauko klaida „" + LK[0].txt + "“ - neveikianti kryžminė nuoroda ar išnaša" + (LK.length > 1 ? " (vietų: " + LK.length + ")" : "") + ". Pataisykite ar pašalinkite prieš pasirašant.", T[LK[0].doc], LK[0].poz, LK[0].ilgis);

    /* 7. Neužpildytos vietos */
    /* Susitarimo data ir numeris (antraštėje) ir Šalių atstovai įrašomi pasirašant; kitos vietos - prieš derinimą */
    var ph = a.placeholderiai || [], pas = [], kitos = [], antrIki = P.blokai.length > 4 ? P.blokai[4].nuo : 300;
    ph.forEach(function (x) {
      var pr0 = P.n.slice(Math.max(0, x.poz - 30), x.poz);
      if (x.poz < antrIki || /atstovauj\w*\s*$|direktor\w*\s*$|vardu:?\s*$/.test(pr0) || /^>/.test(x.txt)) pas.push(x); else kitos.push(x);
    });
    if (kitos.length) rad("Neužpildytos vietos", "tikrinti", "Neužpildytų vietų tekste: " + kitos.length + " - užpildykite prieš derinimą.", P, kitos[0].poz, kitos[0].txt.length);
    if (kitos.length > 1) kitos.slice(1, 4).forEach(function (x) { rad("Neužpildytos vietos", "tikrinti", "Neužpildyta vieta.", P, x.poz, x.txt.length); });
    if (pas.length) rad("Neužpildytos vietos", "info", "Pasirašant įrašoma: susitarimo data, numeris ir Šalių atstovai (vietų: " + pas.length + ")." + (pas.some(function (x) { return /^>/.test(x.txt); }) ? " Ženklai „>>>“ - tikėtina, paskelbtame dokumente paslėpti asmenų duomenys." : ""), P, pas[0].poz, pas[0].txt.length);
    pt("vietos", "Neužpildytos vietos", kitos.length ? "radinys" : "gerai", kitos.length ? "" : (pas.length ? "Liko tik pasirašant įrašomos vietos." : "Neužpildytų vietų nerasta."));

    /* 8. Skaičius ir žodžiai */
    var KS = global.GP_KALBU_SUTIKRINIMAS;
    if (KS && KS.skaiciaiZodziai && ctx.docs) {
      try {
        var zr = KS.skaiciaiZodziai(ctx.docs);
        (zr.radiniai || []).forEach(function (x) { rad("Skaičius ir žodžiai", "klaida", "Skaičius ir žodžiai nesutampa: „" + x.tekstas + "“ (" + x.verte + " ir " + x.zodziuVerte + ").", null, null); });
        pt("zodziai", "Skaičius ir žodžiai", (zr.radiniai || []).length ? "radinys" : (zr.poru ? "gerai" : "nepatikrinta"), zr.poru ? "Palyginta porų: " + zr.poru + "." : "Skaičių su žodžiais skliaustuose nerasta.");
      } catch (e) { pt("zodziai", "Skaičius ir žodžiai", "nepatikrinta", "Patikrinti nepavyko."); }
    }
    R.forEach(function (x) { delete x._kDecKat; });
    return { radiniai: R, patikros: PT };
  }

  global.GP_SUSITARIMO_PATIKRA = { version: "1.12.0", analizuok: analizuok, tikrink: tikrink, norm: norm, tekstas: tekstas, trejetai: trejetai, pagrindai: pagrindai,
    koeficientai: koeficientai, indeksai: indeksai, indeksuVietos: indeksuVietos, vkiTeiginiai: vkiTeiginiai, laukuKlaidos: laukuKlaidos, menesiai: menesiai, metinesVietos: metinesVietos, ospUzklausa: ospUzklausa, hicpSerija: hicpSerija, OSP_ID: OSP_ID, ziniarastis: ziniarastis, ikainiuEilutes: ikainiuEilutes, tipai: tipai, sumosSuValiuta: sumosSuValiuta, citata: citata, eur: eur, KAT_PAV: KAT_PAV, TIPO_PAGRINDAI: TIPO_PAGRINDAI };
})(typeof window !== "undefined" ? window : this);
