/* ============================================================================
 * PP-market-KPI - Backend Express route (globalūs rinkos rodikliai)
 * ----------------------------------------------------------------------------
 * ĮTERPIMO INSTRUKCIJA (Hetzner, /var/www/g-procure/):
 *   1. Nukopijuok šį failą į ./routes/rinka.js
 *   2. index.js faile, šalia kitų maršrutų, pridėk:
 *          const rinka = require('./routes/rinka');
 *          app.use('/api/rinka', rinka);
 *   3. .env faile pridėk NEMOKAMĄ FRED raktą (registracija:
 *      https://fred.stlouisfed.org/docs/api/api_key.html):
 *          FRED_API_KEY=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
 *   4. pm2 restart g-procure
 *
 * KODĖL PER SERVERĮ, O NE TIESIAI IŠ NARŠYKLĖS. FRED reikalauja rakto, o raktas
 * kliento JavaScript'e matomas visiems - CLAUDE.md tai draudžia. NY Fed rakto nereikalauja,
 * bet jo failo naršyklė tiesiai negauna (atsakyme nėra CORS antraštės). Eurostat rakto nereikalauja
 * ir kreiptis iš naršyklės leidžia, todėl tie rodikliai imami TIESIAI (žr. rinka.js).
 * Lietuvos statistika (VDA) iki 2026-12 buvo imama tiesiai; senasis adresas osp-rs.stat.gov.lt išjungtas, o Lietuvos
 * duomenų portalas (api.dataportal.gov.lt) naršyklės iš kitos svetainės neaptarnauja (OPTIONS - 405, CORS antraštės
 * nėra), todėl nuo 2026-12-31 - per šį maršrutą: GET /api/rinka/osp/<rinkinys>?startPeriod=2024-01&endPeriod=2026-12.
 *
 * KĄ GRĄŽINA: { rodikliai: [{ id, laikotarpis, reiksme, daznis, saltinis }], klaidos: [] }
 *   `laikotarpis` - ISO data (YYYY-MM-DD), tas, kurį paskelbė šaltinis.
 *   `daznis` - "d." (kasdienis) arba "mėn." (mėnesinis). Modulis pagal tai sprendžia,
 *              ar galima atkurti visą savaitinę seriją, ar tik naujausią tašką.
 *
 * DAŽNIO APRIBOJIMAS (svarbu - ne mūsų sprendimas, o šaltinio):
 *   Brent ir WTI FRED skelbia KASDIEN, tad savaitinę seriją atkuriam pilnai.
 *   Aliuminio ir vario pasaulinės kainos skelbiamos TIK MĖNESINĖS - LME dienos
 *   kainos yra mokamos. Todėl jiems grąžinam tik naujausią reikšmę ir pažymim
 *   `daznis:"mėn."`; modulis tada neapsimeta, kad turi savaitinę istoriją.
 * ==========================================================================*/

const express = require('express');
const router = express.Router();

let rateLimit;
try { rateLimit = require('express-rate-limit'); } catch (_) { rateLimit = null; }

const FRED_API_KEY = process.env.FRED_API_KEY;
const FRED_URL = 'https://api.stlouisfed.org/fred/series/observations';
const GSCPI_URL = 'https://www.newyorkfed.org/medialibrary/research/interactives/data/gscpi/gscpi_interactive_data.csv';

/* Rodiklio ID modulyje -> FRED serija. Pavadinimai ir dažniai patikrinti FRED kataloge. */
const SERIJOS = {
  brent:  { serija: 'DCOILBRENTEU', daznis: 'd.',   saltinis: 'FRED / EIA - Brent (Europe), $/bbl' },
  wti:    { serija: 'DCOILWTICO',   daznis: 'd.',   saltinis: 'FRED / EIA - WTI (Cushing), $/bbl' },
  lme_al: { serija: 'PALUMUSDM',    daznis: 'mėn.', saltinis: 'FRED / IMF - Global price of Aluminum, $/t' },
  lme_cu: { serija: 'PCOPPUSDM',    daznis: 'mėn.', saltinis: 'FRED / IMF - Global price of Copper, $/t' },
  /* 2026-10-29 - rinkos profiliams kitoms EPSO-G grupės įmonėms (dujų perdavimas, energijos kaupimas). Pavadinimai
     patikrinti FRED kataloge 2026-10-29; JAV gamintojų kainų indeksai (WPU) - pasaulinių kainų pakaitalas, kur nemokamos
     pasaulinės serijos nėra. */
  dujos_eu:         { serija: 'PNGASEUUSDM', daznis: 'mėn.', saltinis: 'FRED / IMF - Global price of Natural gas, EU, $/MMBtu' },
  plienas:          { serija: 'WPU1017',     daznis: 'mėn.', saltinis: 'FRED / BLS - PPI by Commodity: Steel Mill Products (JAV), indeksas' },
  plieno_vamzdziai: { serija: 'WPU101706',   daznis: 'mėn.', saltinis: 'FRED / BLS - PPI by Commodity: Steel Pipe and Tube (JAV), indeksas' },
  gelezies_ruda:    { serija: 'PIORECRUSDM', daznis: 'mėn.', saltinis: 'FRED / IMF - Global price of Iron Ore, $/t' },
  nikelis:          { serija: 'PNICKUSDM',   daznis: 'mėn.', saltinis: 'FRED / IMF - Global price of Nickel, $/t' },
  cinkas:           { serija: 'PZINCUSDM',   daznis: 'mėn.', saltinis: 'FRED / IMF - Global price of Zinc, $/t' },
  /* 2026-11-03 - krovinių kainos (iki tol vestos ranka). Baltic Exchange, Drewry ir TAC rodiklių skelbti be licencijos negalima,
     nemokamų ES mėnesinių indeksų nėra, todėl - JAV kainų indeksai kaip krypties ženklas (BLS duomenys vieši). Pavadinimai patikrinti FRED 2026-11-03. */
  container: { serija: 'PCU483111483111', daznis: 'mėn.', saltinis: 'FRED / BLS - PPI by Industry: Deep Sea Freight Transportation (JAV), indeksas' },
  aircargo:  { serija: 'IC131',           daznis: 'mėn.', saltinis: 'FRED / BLS - Inbound Price Index (International Services): Air Freight (JAV), indeksas' },
  /* Ne FRED: Niujorko federalinio rezervo banko failas. Standartiniai nuokrypiai nuo istorinio vidurkio, gali būti neigiami. */
  gscpi:     { imk: imkGscpi, daznis: 'mėn.', saltinis: 'Federal Reserve Bank of New York - Global Supply Chain Pressure Index' }
};

const limiter = rateLimit
  ? rateLimit({ windowMs: 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false })
  : (req, res, next) => next();

function priesMetus(n) {
  const d = new Date();
  d.setFullYear(d.getFullYear() - n);
  return d.toISOString().slice(0, 10);
}

async function imkSerija(id) {
  const cfg = SERIJOS[id];
  const u = FRED_URL + '?series_id=' + encodeURIComponent(cfg.serija) +
            '&file_type=json&observation_start=' + priesMetus(2) +
            '&api_key=' + encodeURIComponent(FRED_API_KEY);
  const r = await fetch(u);
  if (!r.ok) throw new Error('FRED HTTP ' + r.status);
  const d = await r.json();
  const obs = (d && d.observations) || [];
  /* FRED trūkstamą stebėjimą žymi tašku ("."). Jį BŪTINA išmesti: Number(".") yra NaN,
     bet neatsargus kodas tokį tašką paverstų nuliu ir grafike atsirastų netikras kritimas. */
  const svarus = obs
    .filter(o => o && o.value !== '.' && isFinite(Number(o.value)))
    .map(o => ({ laikotarpis: o.date, reiksme: Number(o.value) }));
  if (!svarus.length) throw new Error('serija be stebėjimų (galbūt nebeatnaujinama)');
  return svarus;
}

/* NY Fed CSV: pirma eilutė „Date,Jan-22,...,Oct-26“ - kiekvienas stulpelis yra atskiro mėnesio paskelbta versija (senesnės reikšmės
   vėliau patikslinamos), todėl imam paskutinį stulpelį su reikšmėmis. Eilutė - „30-Sep-2026,...“, nuo 2026-12 - „30-Sep-26,...“ (ir antraštė
   „Date,1/1/2022,...“), nesamas stebėjimas - „#N/A“ arba tuščia. Dviženklis metų skaičius: iki 69 - 20xx, kitaip 19xx (serija nuo 1997).
   Sandarai pasikeitus - klaida su priežastimi, ne tuščias ar svetimas rezultatas. */
const MENESIAI = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' };
function metai(m) { return m.length === 4 ? m : (Number(m) < 70 ? '20' : '19') + m; }
function skaitykGscpi(csv) {
  const eil = String(csv || '').replace(/^\uFEFF/, '').split(/\r?\n/).map(l => l.split(','));
  if (String(eil[0][0]).trim() !== 'Date') throw new Error('GSCPI: netikėta failo sandara');
  for (let st = eil[0].length - 1; st > 0; st--) {
    const rez = [];
    eil.slice(1).forEach(e => {
      const d = /^(\d{1,2})-([A-Z][a-z]{2})-(\d{4}|\d{2})$/.exec(String(e[0] || '').trim());
      const v = String(e[st] === undefined ? '' : e[st]).trim();
      if (d && MENESIAI[d[2]] && v !== '' && isFinite(Number(v))) rez.push({ laikotarpis: metai(d[3]) + '-' + MENESIAI[d[2]] + '-01', reiksme: Number(v) });
    });
    if (rez.length) {
      if (rez.length < 12) throw new Error('GSCPI: per mažai stebėjimų');
      return rez.sort((a, b) => (a.laikotarpis < b.laikotarpis ? -1 : 1));
    }
  }
  throw new Error('GSCPI: stebėjimų nėra');
}

/* Indeksas skelbiamas kartą per mėnesį, todėl failo kiekvienai užklausai neklausiam: kopija atmintyje 6 val.,
   o nepavykus - paskutinė sėkminga (ji tikra, tik gal senesnė; modulis rodo jos laikotarpį). */
const GSCPI_KESAS_MS = 6 * 3600 * 1000;
let gscpiKesas = null;
async function imkGscpi() {
  if (gscpiKesas && Date.now() - gscpiKesas.laikas < GSCPI_KESAS_MS) return gscpiKesas.eil;
  try {
    const r = await fetch(GSCPI_URL, { headers: { 'User-Agent': 'G-Procure (+https://g-procure.com)' }, signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error('NY Fed HTTP ' + r.status);
    const eil = skaitykGscpi(await r.text());
    gscpiKesas = { laikas: Date.now(), eil };
    return eil;
  } catch (e) {
    if (gscpiKesas) return gscpiKesas.eil;
    throw e;
  }
}

router.get('/', limiter, async (req, res) => {
  if (!FRED_API_KEY) {
    return res.status(503).json({ rodikliai: [], klaidos: [{ id: '*', priezastis: 'FRED_API_KEY nenustatytas serveryje' }] });
  }
  const prasomi = String(req.query.ids || '').split(',').map(s => s.trim()).filter(Boolean);
  // be pasikartojimų (2026-11-23, saugumo auditas G-07): ?ids=brent,brent,... kitaip sukeldavo tiek pat kreipinių į FRED
  const ids = prasomi.length ? [...new Set(prasomi)].filter(id => SERIJOS[id]) : Object.keys(SERIJOS);
  const rodikliai = [], klaidos = [];
  await Promise.all(ids.map(async id => {
    try {
      const eil = await (SERIJOS[id].imk ? SERIJOS[id].imk() : imkSerija(id));
      const pask = eil[eil.length - 1];
      rodikliai.push({
        id: id,
        laikotarpis: pask.laikotarpis,
        reiksme: pask.reiksme,
        daznis: SERIJOS[id].daznis,
        saltinis: SERIJOS[id].saltinis,
        // Kasdienei serijai atiduodam ir istoriją - modulis is jos atkuria savaitinę seriją.
        eilute: SERIJOS[id].daznis === 'd.' ? eil : null,
        // Mėnesinei serijai (2026-10-29) - iki 24 paskutinių mėnesių: modulis iš jų skaičiuoja metinį pokytį.
        // Atskiras laukas, kad ankstesnė modulio versija (skaito tik `eilute`) elgtųsi kaip iki tol.
        menesine: SERIJOS[id].daznis === 'mėn.' ? eil.slice(-24) : null
      });
    } catch (e) {
      klaidos.push({ id: id, priezastis: (e && e.message) || String(e) });
    }
  }));
  // Trumpas kešas: rinkos duomenys keičiasi kartą per dieną, o FRED turi kvietimų ribas.
  res.set('Cache-Control', 'public, max-age=1800');
  res.json({ rodikliai, klaidos });
});

/* ---------- Lietuvos statistika: Lietuvos duomenų portalas (Valstybės duomenų agentūra), nuo 2026-12-31 ----------
   Leidžiami tik šie rinkiniai ir pjūviai (ne tarpininkas bet kokiai užklausai). Lentelių vardai - tie patys, kaip buvo
   Oficialiosios statistikos portale, su priesaga „_lt“; reikšmės sutampa (patikrinta 2026-12-31: SSKI 2024-10 126,868,
   2026-09 135,4079). `st` - stulpeliai, pagal kuriuos atrenkama, `pj` - jų reikšmės kiekvienam pjūviui.
   ATSAKYMAS - tos pačios sandaros kaip senosios sąsajos (SDMX-JSON: structure.dimensions.observation, dataSets[0].observations),
   todėl PP-market-KPI/osp.js ir shared/osp-indeksai.js skaitymo logika nepakito. */
const OSP_URL = 'https://api.dataportal.gov.lt/v1/data/organizations/188600177/tables/';
const EVRK = 'ekonomines_veiklos_rusis_evrk_2_red';
const OSP_RINKINIAI = {
  S7R287_M2020423_2: { st: ['statiniu_pagal_tipa_klasifikatorius_cc'], pj: [['Inžineriniai statiniai']] },
  S7R287_M2020424_2: { st: ['pagrindine_statybos_sanaudu_grupe'],
    pj: [['Visos statybos sąnaudos'], ['Medžiagos ir gaminiai'], ['Mašinų ir mechanizmų darbas'], ['Darbo užmokestis ir pridėtinės išlaidos']] },
  S7R130_M2020330: { st: [EVRK, 'rinka'],
    pj: [['Pramonė', 'Visa rinka'], ['Pramonės produkcija išskyrus rafinuotus naftos produktus', 'Visa rinka'], ['Elektros įrangos gamyba', 'Visa rinka'],
         ['Kompiuterinių, elektroninių ir optinių gaminių gamyba', 'Visa rinka']] },
  S7R330_M2020121_2: { st: ['europos_individualaus_vartojimo_islaidu_pagal_paskirti_klasifikatorius_ecoicop2'], pj: [['Visos vartojimo prekės ir paslaugos']] },
  S3R0050_M3060322: { st: ['tipas', 'administracine_teritorija', 'sektorius', 'lytis'],
    pj: [['Bruto', 'Lietuvos Respublika', 'Šalies ūkis su individualiosiomis įmonėmis', 'Vyrai ir moterys']] },
  S7R290_M2020910_1: { st: [EVRK],
    pj: [['Iš viso pagal ekonomines veiklos rūšis'], ['Architektūros ir inžinerijos veikla; techninis tikrinimas ir analizė'],
         ['Kompiuterių programavimo, konsultacinė ir susijusi veikla']] }
};
const OSP_KESAS_MS = 6 * 3600 * 1000;    // tiek laiko šaltinio iš naujo neklausiama
const OSP_KLAIDA_MS = 60 * 1000;         // nepavykus - pauzė, kad naudotojų užklausos neapkrautų sutrikusio šaltinio
const OSP_SENA_MS = 30 * 24 * 3600 * 1000;   // tiek ilgiausiai rodoma paskutinė sėkminga kopija (senumą seka stebėsena pagal `gauta`)
const ospKesas = {};    // rinkinys -> { laikas, eil: [[{ laikotarpis, reiksme }] kiekvienam pjūviui], bandyta, klaida, dabar: Promise }

/* „2026M11“, „2026K3“ -> „2026-11“, „2026-09“ (paskutinis ketvirčio mėnuo) */
function ospMenuo(p) {
  const m = /^(\d{4})M(\d{2})$/.exec(p), k = /^(\d{4})K([1-4])$/.exec(p);
  return m ? m[1] + '-' + m[2] : k ? k[1] + '-' + ('0' + k[2] * 3).slice(-2) : null;
}

async function imkOspPjuvi(rinkinys, st, pj) {
  const stulpelis = rinkinys.split('_')[0].toLowerCase();   // reikšmės stulpelis - rodiklio kodas mažosiomis („s7r287“)
  const r = await fetch(OSP_URL + rinkinys + '_lt/query', {
    method: 'POST', signal: AbortSignal.timeout(20000),
    headers: { 'Content-Type': 'application/json', 'User-Agent': 'G-Procure (+https://g-procure.com)' },
    body: JSON.stringify({ select: 'laikotarpis,' + stulpelis, filter: st.map((s, i) => s + "='" + pj[i] + "'").join('&'), sort: 'laikotarpis', limit: 5000 })
  });
  if (!r.ok) throw new Error('duomenų portalas HTTP ' + r.status);
  const d = await r.json();
  if (!d || !Array.isArray(d.data)) throw new Error('netikėta atsakymo sandara');
  if (d.total > d.data.length) throw new Error('atsakymas nepilnas');
  const eil = d.data.filter(e => e && ospMenuo(e.laikotarpis) && typeof e[stulpelis] === 'number' && isFinite(e[stulpelis]))
    .map(e => ({ laikotarpis: e.laikotarpis, reiksme: e[stulpelis] }));
  // Pervadinus pjūvį ar stulpelį portalas atsako 200 be eilučių - tai klaida, ne „reikšmių nėra“
  if (!eil.length) throw new Error('pjūvis „' + pj.join(', ') + '“ be reikšmių');
  // Tas pats laikotarpis du kartus - filtras nebeatrenka vieno pjūvio; geriau klaida nei svetima reikšmė
  if (new Set(eil.map(e => e.laikotarpis)).size !== eil.length) throw new Error('pjūvis „' + pj.join(', ') + '“ nevienareikšmis');
  return eil;
}

async function imkOsp(rinkinys) {
  const k = ospKesas[rinkinys] || (ospKesas[rinkinys] = {});
  const dabar = Date.now();
  if (k.eil && dabar - k.laikas < OSP_KESAS_MS) return k;
  if (!k.dabar && !(k.bandyta && dabar - k.bandyta < OSP_KLAIDA_MS)) {
    const c = OSP_RINKINIAI[rinkinys];
    k.dabar = Promise.all(c.pj.map(pj => imkOspPjuvi(rinkinys, c.st, pj)))
      .then(eil => { k.eil = eil; k.laikas = Date.now(); k.bandyta = 0; k.klaida = null; },
            e => { k.bandyta = Date.now(); k.klaida = (e && e.message) || String(e); })
      .then(() => { k.dabar = null; });
  }
  if (k.dabar) await k.dabar;
  if (k.eil && Date.now() - k.laikas < OSP_SENA_MS) return k;
  throw new Error(k.klaida || 'duomenų nėra');
}

/* Kopija -> SDMX-JSON sandara: kiekvienas atrankos stulpelis - matmuo, paskutinis - laikotarpis */
function ospAtsakymas(rinkinys, k, nuo, iki) {
  const c = OSP_RINKINIAI[rinkinys], laikai = [];
  const matmenys = c.st.map((s, i) => [...new Set(c.pj.map(p => p[i]))]);
  k.eil.forEach(eil => eil.forEach(e => {
    const m = ospMenuo(e.laikotarpis);
    if (m >= nuo && m <= iki && !laikai.includes(e.laikotarpis)) laikai.push(e.laikotarpis);
  }));
  laikai.sort();
  const vieta = new Map(laikai.map((l, i) => [l, i])), observations = {};
  c.pj.forEach((pj, n) => k.eil[n].forEach(e => {
    if (vieta.has(e.laikotarpis)) observations[pj.map((v, i) => matmenys[i].indexOf(v)).concat(vieta.get(e.laikotarpis)).join(':')] = [e.reiksme];
  }));
  return {
    saltinis: 'Valstybės duomenų agentūra, Lietuvos duomenų portalas (dataportal.gov.lt), ' + rinkinys + '_lt',
    gauta: new Date(k.laikas).toISOString(), klaida: k.klaida || null,
    structure: { dimensions: { observation: c.st.map((s, i) => ({ id: s, name: s, values: matmenys[i].map(v => ({ name: v })) }))
      .concat({ id: 'LAIKOTARPIS', name: 'Laikotarpis', values: laikai.map(l => ({ id: l, name: l })) }) } },
    dataSets: [{ observations }]
  };
}

router.get('/osp/:rinkinys', limiter, async (req, res) => {
  const rinkinys = String(req.params.rinkinys || ''), nuo = String(req.query.startPeriod || ''), iki = String(req.query.endPeriod || '');
  if (!Object.prototype.hasOwnProperty.call(OSP_RINKINIAI, rinkinys)) return res.status(404).json({ klaida: 'tokio rinkinio nėra' });
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(nuo) || !/^\d{4}-(0[1-9]|1[0-2])$/.test(iki) || nuo > iki) return res.status(400).json({ klaida: 'netinkamas laikotarpis' });
  try {
    const k = await imkOsp(rinkinys);
    res.set('Cache-Control', 'public, max-age=1800');
    res.json(ospAtsakymas(rinkinys, k, nuo, iki));
  } catch (e) {
    res.status(502).json({ klaida: (e && e.message) || String(e) });
  }
});

module.exports = router;
module.exports.skaitykGscpi = skaitykGscpi;
