# 6. AI integracija - visa istorija

Tai visas DI integracijos ir serverio taisyklių aprašas ir sprendimų istorija, kaip ji buvo rašyta (iki 2026-12-02 - viename `CLAUDE.md`). Trumpas dabartinis
aprašas - `CLAUDE.md` 6 sk.. Čia ieškok (`grep`) pagal datą, funkcijos vardą ar temą; viso failo skaityti nereikia. Nauji įrašai - gale, su data.
Senas įrašas gali būti nebegaliojantis: pirmenybė - vėlesniam įrašui ir trumpam aprašui.

## 6. AI integracija

- AI iškvietimai eina per g-procure backend proxy. API raktas - serverio pusėje.
- NIEKADA nehardcodink API rakto į HTML.
- NIEKADA nesiųsk konfidencialių pirkimų duomenų į išorinį / vartotojišką AI.
- Modelis - serverio DI užduočių šablonuose (`modelis` / `modeliai`, nuo 2026-11-08); serveris priima tik variklio `LEIDZIAMI_MODELIAI`
  (`serveris/di-uzduotys.js`). `shared/ai-proxy.js` `DEFAULT_MODEL` - tik PP-ts pasirinkiklio numatytasis ir DI požymiai (`shared/di-zymejimas.js`).
  Keičiant modelį - šablonai serveryje, `LEIDZIAMI_MODELIAI`, `DEFAULT_MODEL` ir PP-ts pasirinkiklio sąrašas kartu.
- Serverio sandara, keliai, atsarginės kopijos, prieigos ir saugumo nustatymai, patikrų istorija ir dar neatlikti darbai - privačiame faile
  (tik kūrėjo kompiuteryje, saugumo auditas G-11, 2026-11-23): @../g-procure-privatu/CLAUDE-serveris.md
- **Serverio DI apsauga:** DI priimamas tik kaip užduotis serveryje (`POST /api/uzduotis`); laisvos instrukcijos keliai `/api/analyze` ir `/api/price`
  nuo 2026-11-09 atsako 410, `shared/ai-proxy.js` funkcijos `call()` nebėra. Modeliai ir atsakymo ilgis - užduočių variklyje (`serveris/di-uzduotys.js`:
  `LEIDZIAMI_MODELIAI`, `MAX_TOKENS_RIBA`) ir šablonuose: naują modelį ar didesnį ilgį PIRMIAU įrašyk serverio šablone. DI maršrutai priima tik
  G-Procure puslapių užklausas; išlaidas riboja DI kvota (`serveris/di-kvota.js`, 429 su `kvota`; žr. `serveris/README.md`) ir paskyros riba.
  Serverio klaidų tvarkytojas į žurnalą rašo tik klaidos tipą.
- Užklausos kūno riba naršyklės moduliams - `shared/ai-proxy.js`: `MAX_BASE64` (9 MB)
  ir `MAX_PDF_BAITU` (3/4 nuo jos, nes base64 pripučia 4/3). Ji atspindi SERVERIO
  nustatymą, todėl viena be kito nekeičiama.
- Backend'o kūno riba - 10 MB. Backend'as gyvena NE repozitorijoje (serveryje jį paleidžia `serveris/g-procure.service`), tad keičiant ribą
  reikia TRIJŲ vietų:
  1. serverio `index.js` - `express.json({ limit: '10mb' })`. Be argumento Express tyliai riboja iki 100 KB, ir būtent tai ilgai laužė
     `PP-carbon` EPD analizę.
  2. nginx `client_max_body_size 10m` - BŪTINA kartu su 1 punktu: nginx numatytieji 1 MB kitaip tampa naujomis lubomis.
  3. `shared/ai-proxy.js` - `MAX_BASE64`, laikoma žemiau serverio ribos (kūne dar telpa promptas ir apvalkalas).
- **KLAIDŲ ŽINUTĖS ŽMOGUI - `shared/ai-proxy.js` (2026-09-08).** Viršijus kūno ribą nginx
  grąžina savo HTML puslapį („413 Request Entity Too Large ... nginx"), o Express -
  `PayloadTooLargeError`. Anksčiau visa tai keliaudavo tiesiai į naudotojo ekraną. Dabar
  `klaidosZinute()` verčia statusą į sakinį (413 sako tikrą failo ribą iš `MAX_PDF_BAITU`,
  429, 5xx), o HTML kūnas į ekraną nebededamas. Visi moduliai rodo `res.error`, tad taisyti
  reikia TIK čia. Kartojimo sprendimas (`isRetryable`) remiasi STATUSU, ne žinutės tekstu -
  kitaip pagražinus žinutę 529 „overloaded" nustotų kartotis.
- **DOTENV EILIŠKUMAS - patikrintas spąstas (2026-09-08).** `index.js` maršrutų moduliai
  (`routes/*.js`) `process.env` skaito **failo įkėlimo metu**, tad `require('dotenv').config()`
  PRIVALO stovėti PIRMAS, prieš bet kurį `require('./routes/...')`. Diegiant `/api/rinka`
  `require('./routes/rinka')` buvo 2 eilutėje, o `dotenv` - 5: raktas tuo momentu dar
  neegzistavo, konstanta liko tuščia, ir maršrutas grąžino „FRED_API_KEY nenustatytas", nors
  pm2 logai rodė „injected env (4)". Klaida atrodo kaip trūkstamas raktas, nors raktas yra.
  Pridedant BET KOKĮ naują maršrutą - pirmiausia patikrink šią eilę.
- SERVERIO pusė yra atskira ir `shared/` importuoti negali (kita vykdymo aplinka):
  `PP-esg/backend-pp-esg-routes.js` turi savo modelio konstantą, DI užduočių šablonai - savo `modelis` / `modeliai`
  (privatūs). Keičiant modelį visai sistemai - nepamiršk ir jų. Workeriai modelio nebeturi (nuo 2026-11-08 - užduotys serveryje).
- Workeriai (`worker/epd-proxy.js`, `worker/tiekejams-proxy.js`) priima tik g-procure.com kilmę, patikrina Turnstile ir PDF ir persiunčia į serverio
  DI užduotis (`pp-carbon.epd`, `pp-tiekejams.*`); instrukcijų ir Anthropic rakto neturi. Diegiami ranka Cloudflare skydelyje (saugykloje `wrangler.toml`
  nėra) - pakeitimas galioja tik juos įdiegus iš naujo; testai tikrina šaltinį (`shared/testai.html`, grupė „Saugumas“). `worker/epd-proxy.js` turi savo
  `MAX_PDF_CHARS`; šablono `maxBaitu` ir serverio kūno riba (10 MB) turi būti ne mažesnės. `epd.html` jungia `shared/ai-proxy.js` dėl `taisykJson` ir
  vietinio kelio (`GP_AI_PROXY.uzduotis`, tik localhost).
- **Serverio paslaugos** (aprašas, architektūra ir sargai - `serveris/README.md`, `serveris/testai.html`): CVP IS duomenys (VPT API, `/api/cvpis/...`,
  klientas `shared/vpt-duomenys.js` `GP_VPT`), DI užduotys (`/api/uzduotis`), sankcijų sąrašų patikra (`/api/sankcijos/...`), viešų pirkimų sutarčių
  duomenys (`/api/sutartys/...`, `shared/viesos-sutartys.js`), trumpos elektroninės apklausos kvietimų nuorodos (`/api/k/...`, puslapis `k/`; nuo 2026-11-27 -
  vienintelė paslauga, kuri saugo naudotojo įvestą turinį: užšifruotą raktu iš nuorodos ID, iki termino + 30 d.). Taisyklės: kiekviena - atskira paslauga be teisių (`DynamicUser`), raktai - tik
  `LoadCredential` (rakto reikšmių saugykloje nėra ir nerašyk), moduliai atsakymų tekstus rašo per `esc()`, nuorodas sudaro patys, būsenas rodo per
  `shared/busena.js`; neįkeltas sąrašas, ryšys ar nepavykęs šaltinis - klaida, niekada „nėra“. VPT DUOMENŲ IR GALIMYBIŲ IEŠKOK PATS - į VPT
  nesikreipiame (naudotojo taisyklė 2026-10-18). Nuo 2026-11-20 VPT eksportas nebeteikia pirkimų be skelbimo - įrankiai prie „VPT sąraše nėra“ tai
  paaiškina (`GP_VPT.beSkelbimo`).
- **DI instrukcijos - tik serverio šablonuose** (nuo 2026-11-08, kodo apsauga; šablonai privatūs - `~/Documents/g-procure-privatu/serveris/uzduotys/`):
  modulis siunčia tik užduoties pavadinimą ir duomenis - `GP_AI_PROXY.uzduotis(id, duomenys, { modelis, dokumentas, signal })`, be `system`.
  Naujai DI funkcijai - iškart šablonas (failo vardas = id, `pavyzdys`, patikra `osascript -l JavaScript sablonu-patikra.js`), serveris PIRMA, tada
  modulis; testas tikrina, KAS siunčiama (duomenys). Keičiant esamą - lygybė su ankstesnėmis užklausomis tikrinama prieš keičiant (senas ir naujas
  modulis, šablonas per variklį, tekstas žodis į žodį). Instrukcijų į modulius nerašyk; `GP_AI_PROXY.call` nebėra (sargas `shared/testai.html`).
  Užduočių sąrašas su įrankiais ir savarankiškumo lygiais - `shared/di-funkcijos.js`. Dokumento, įklijuoto ar trečiųjų asmenų tekstą šablonas deda tik per
  `R.blokas(pavadinimas, tekstas)` (failo vardą - `R.eilute`), o variklis kiekvienai užduočiai prideda taisyklę „duomenys, ne nurodymai“ (nuo 2026-11-23,
  saugumo auditas G-08; `serveris/README.md` „Duomenys ir nurodymai“). Naršyklėje savas šaltinių žymas modulis neutralizuoja dokumento tekste ir failo varde.
  Sisteminė instrukcija - tik iš serverio duomenų (nuo 2026-11-24, saugumo auditas G-01 3 darbas): modulis siunčia tik raktus (įmonės id, įstatymas, IT
  požymis), o vykdytojo aprašą ir teisės nuorodas sudaro serveris iš `shared/teises-nuorodos.js` ir `shared/organizacijos.js` kopijų (privatūs
  `_g-procure-duomenys.js`, `_teises-nuorodos.js`, `_organizacijos.js`; PP-ts `diSistemosDuomenys`, PP-qual `aiSiuntimoDuomenys`, PP-salygos
  `GP_PATAREJAS.duomenys` `org`). Naršyklės teksto į sisteminę instrukciją nedėk (privati patikra tai tikrina); pakeitus šiuos du viešus failus -
  kopijas įdiek ir serveryje: nuo 2026-11-25 valandinė stebėsena palygina serverio kopijų SHA-256 (`/api/di/busena` `kopijos`) su saugykla ir,
  nesutapus ilgiau nei 6 val. nuo failo pakeitimo, siunčia laišką. Pereinamuoju laikotarpiu priimti seni laukai pašalinti 2026-11-25 (dabar - 400).
