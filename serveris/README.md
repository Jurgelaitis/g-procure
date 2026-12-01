# G-Procure serverio paslaugos

## CVP IS duomenų paslauga (VPT API)

Naudotojo sprendimas 2026-10-18: VPT CVP IS API naudoti per G-Procure serverį (Hetzner), saugumo lygis - aukštas.

### Kodėl reikia serverio ir duomenų kopijos

- VPT API (`POST https://viesiejipirkimai.lt/epps-integration/api/cft-details-export`, antraštė `apiKey`) aprašyta VPT
  pranešime ([2026-05-20](https://vpt.lrv.lt/lt/naujienos-3/del-api-funkcionalumo-papildymo-w0Y/)) ir viešame OpenAPI apraše
  (`/epps-integration/v3/api-docs`). Užklausos parametrai - tik `pageSize` ir `pageNum`: paieškos pagal pirkimo numerį,
  datą ar vykdytoją nėra.
- API nepriima naršyklės užklausų (nėra CORS), o raktas negali būti naršyklės kode.
- Išmatuota 2026-10-18: apie 80 400 pirkimų, iki 5 000 įrašų per puslapį (~7 MB, ~1 s), tvarka neapibrėžta. Nuo 2026-10-23 VPT
  leidžia ne daugiau kaip 1 000 įrašų puslapyje (didesnis - 400 „page size must not exceed 1000“): iki 2026-10-29 paslauga prašė
  5 000 ir sąrašas nuo spalio 23 d. nebeatsinaujino (rodyta paskutinė kopija ir jos laikas) - dabar `PUSLAPIS` 1000.
- Nuo 2026-11-20 VPT eksportas nebeteikia pirkimų be skelbimo: neskelbiamų mažos vertės apklausų („Simplified“, ~13 000), konkrečių
  pirkimų pagal DPS („DPS Specific Contract“, ~8 300), preliminariąją sutartį ar kvalifikacijos sistemą („Specific Contract“ ~2 400,
  `cft.procedure.type.qs.specific.contract`) ir neskelbiamų derybų (~2 000) - iš viso ~25 900 įrašų (išmatuota 2026-11-23: 58 318 vietoj
  84 093). Kiekio saugiklis (ne mažiau 80 % ankstesnio) tai laikė nepilnu atsakymu, todėl sąrašas tris dienas neatsinaujino, o kartojimas
  kas 30 min. sukėlė VPT užklausų ribą (429). Nuo 2026-11-23 naujas sąrašas lyginamas tik su tų procedūrų rūšių ankstesniais įrašais,
  kurios liko (`priimtinasSarasas`, `palyginamasSenas`; dingusių rūšių - ne daugiau kaip pusė, žurnale - įvykis `rusys-nebeteikiamos`
  su rūšimis ir kiekiais), o nepavykus bandoma po 30 min., 1, 2, 4 val. - ne rečiau nei kas `ATNAUJINIMAS_VAL` (`kartojimoLaikas`).
  Įrankiai prie „VPT sąraše nėra“ tai paaiškina (`GP_VPT.beSkelbimo`).

Todėl paslauga kas 6 valandas (`ATNAUJINIMAS_VAL`) parsisiunčia visą sąrašą (~60 užklausų su 2 s pauzėmis; iki 2026-11-20 - ~85), laiko jį
atmintyje ir disko kopijoje (`/var/lib/g-procure-cvpis/cvpis.ndjson.gz`) ir atsako iš jos. Saugomi tik **vieši pirkimų
duomenys**; naudotojų duomenų paslauga nesaugo. Antrasis VPT API maršrutas (`cft-details-participants-info-export`) -
dalyvių informacija - nenaudojamas (duomenų mažinimas).

### Adresai (tik GET)

| Adresas | Atsakymas |
|---|---|
| `/api/cvpis/pirkimas/<5-9 skaitmenys>` | 200 - pirkimo duomenys, CVP IS nuoroda, sąrašo laikas; 404 - sąraše nėra (su sąrašo laiku); 503 - sąrašas dar neįkeltas |
| `/api/cvpis/paieska?...` | pirkimai pagal filtrus (bent vienas): `q` (žodžiai pavadinime, vykdytojo pavadinime ar numeryje, 3-100 ženklų), `vykdytojas` (žodžiai vykdytojo pavadinime), `ca` (vykdytojo kodas), `cpv` (BVPŽ pradžia, 2-8 skaitmenys, iki 5 per kablelį), `tipas` (Supplies / Services / Works), `budas` ir `busena` (VPT kodai; `busena=aktyvus` - terminas nepraėjęs, nenutrauktas), `nuo` / `iki` (paskelbimo data), `rikiuoti` (naujausi / terminas), `psl` (1-50, po 20); su bendru skaičiumi (nuo 2026-10-18b; iki tol - tik `q`) |
| `/api/cvpis/statistika?...` | tie patys filtrai: kiekiai pagal būdą, būseną, objektą, vertinimo kriterijų, direktyvą, kalbą; tarptautiniai, ES lėšos, dalimis, e. aukcionai, nutraukti, rinkos konsultacijos, aktyvūs; pasiūlymų teikimo laikotarpis (dienomis) pagal būdą ir tarptautinę vertę, dienos nuo termino iki sprendimo ir sutarties, numatoma vertė, trukmė mėnesiais - kvantiliai (tik nuo 5 reikšmių); paskelbimai pagal mėnesį (36), dažniausi vykdytojai (10); kešuojama iki naujo sąrašo |
| `/api/cvpis/dokumentai/<5-9 skaitmenys>` | nuo 2026-10-29: viešas pirkimo dokumentų paketas (ZIP) iš CVP IS, kaip jį atsisiunčia naršyklė be prisijungimo (pirkimo puslapis -> atsisiuntimo paruošimas -> ZIP su tuo pačiu seanso slapuku), perduodamas srautu; tik su G-Procure kilme (kitaip 403 `kilme`); 403 `prisijungimas` - CVP IS reikalauja prisijungti (pvz. konkretus pirkimas pagal DPS - tik DPS dalyviams), 404 `nera`, 413 `per_didelis` (> 250 MB), 502 `rysys` / `ne_zip`, 429 `uzimta` (3 vienu metu, 10 per 10 min. vienam IP); 180 s; į diską ir žurnalą (numeris, IP) nerašoma |
| `/api/cvpis/busena` | ar sąrašas įkeltas, kada atnaujintas, kiek įrašų, paskutinės klaidos laikas ir rūšis, kitas atnaujinimas |

Visi 38 OpenAPI aprašo laukai (`AbstractCftDetailsDTO`) laikomi; atsakyme laukai - tik išvardyti `cvpis-logika.js` (`TEKSTAI`, `DATOS`, `LOGINIAI` ir keli kiti). Datos VPT pateikiamos be laiko juostos
(`dd-mm-yyyy hh:mm:ss`) - grąžinamos `yyyy-mm-ddThh:mm:ss` be juostos; tai **Lietuvos laikas** (patikrinta įdiegus 2026-10-18:
pirkimo, kurio skelbime terminas 13:00 +03:00, API terminas - 13:00). Duomenys gali būti iki 6 val. senumo - modulis turi rodyti
sąrašo laiką ir nuorodą į CVP IS (terminas, pratęsimai ir aktualios redakcijos - ten). `procedure` ir `status` - VPT angliški kodai
(„Open“, „Simplified Open“, „Bid submission“ ...), `directive` - `prompt.directive.classic` / `utilities` / `none` / `defence` /
`concession` arba `null` (rinkos konsultacijos).

### Saugumas

- **Raktas.** `/etc/g-procure-cvpis/vpt_api_key` (root, 0600) perduodamas per systemd `LoadCredential` - paslauga jį
  skaito iš `$CREDENTIALS_DIRECTORY`, jis nėra aplinkos kintamasis, kode, saugykloje, žurnale ar atsakymuose.
- **Izoliacija.** systemd `DynamicUser` (naudotojas be teisių), `ProtectSystem=strict`, `ProtectHome`, `PrivateTmp`,
  `PrivateDevices`, `NoNewPrivileges`, be gebėjimų (`CapabilityBoundingSet=`), tik IP ir UNIX lizdai, `SystemCallFilter=@system-service`,
  rašyti galima tik `/var/lib/g-procure-cvpis`; atminties ir procesų ribos. Kodas - `/opt/g-procure-cvpis`, savininkas root.
- **Be priklausomybių.** Tik Node 18+ įtaisytieji moduliai - jokių npm paketų (tiekimo grandinės rizika).
- **Tinklas.** Klausomasi tik `127.0.0.1:3001`; iš išorės - per nginx `location /api/cvpis/`: tik GET / HEAD / OPTIONS,
  `limit_req` (60 per min., 30 iš karto), kūnas iki 1 KB, be prieigos žurnalo (kas ir kokio pirkimo ieškojo - nesaugoma;
  ribos atvejai lieka `error.log`, jais remiasi fail2ban). Antroji riba - paslaugoje (120 per min. vienam IP).
- **VPT atsakymas - nepatikimi duomenys.** Fiksuotas adresas (užklausa kitur neįmanoma), TLS tikrinamas, be nukreipimų,
  90 s ir 40 MB ribos puslapiui; kiekvienas įrašas tikrinamas (tipai, ilgiai, datos, TED nuorodos tik `https://ted.europa.eu/`,
  valdymo ir krypties ženklai šalinami). Naujas sąrašas pakeičia senąjį tik visas, kai jame bent 1 000 įrašų ir ne mažiau
  80 % ankstesnio; nepavykus lieka ankstesnis, kitas bandymas po 30 min. Disko kopija įrašoma atomiškai ir skaitant vėl tikrinama.
- **Užklausos.** Griežti keliai ir parametrai, įvestis atsakyme neatkartojama (tik patikrintas numeris), CORS - tik
  `https://g-procure.com`, `https://www.g-procure.com` ir vietinis tikrinimas, `X-Content-Type-Options`, `Content-Security-Policy:
  default-src 'none'`, `Referrer-Policy: no-referrer`. Neįkeltas sąrašas niekada nerodomas kaip „pirkimo nėra“ (503).
- **Žurnalas** (`journalctl -u g-procure-cvpis`): tik paleidimas, atnaujinimų suvestinės (kiekis, atmesta, puslapių, trukmė) ir
  klaidų rūšys - be užklausų turinio ir be rakto.

### Įdiegta 2026-10-18

- Pirmas atnaujinimas: 80 385 pirkimai, atmesta 0, 17 puslapių, 60 s; disko kopija 13,4 MB.
- Atmintis: po įkėlimo iš kopijos ~270 MB, pirmo atnaujinimo piko metu 538 MB - todėl V8 riba `--max-old-space-size=768`,
  systemd `MemoryHigh=1000M`, `MemoryMax=1200M` (atnaujinant atmintyje - senas ir naujas sąrašas).
- `systemd-analyze security g-procure-cvpis`: 1.5 („OK“).
- Išorės patikra: CORS tik g-procure.com, svetimai kilmei - be CORS, POST ir PUT - 403, 400 / 404 netinkamiems adresams,
  31 užklausa iš karto praeina, toliau - 429 (nginx 429 atsakyme CORS antraštės nėra - naršyklėje tai matoma kaip ryšio klaida;
  modulis turi rodyti „nepavyko, bandykite vėliau“), `/api/analyze` nepaliestas.
- Rasta diegiant ir ištaisyta: perkrovus paslaugą disko kopija buvo tikrinama kaip VPT atsakymas ir datos, BVPŽ bei NUTS
  dingdavo - įrašo tikrinimas dabar duoda tą patį rezultatą pakartotinai (testas „Pakartotinis tikrinimas nieko nekeičia“).

### Kas naudoja

- **PP-tiekejams** (nuo 2026-10-18): `GP_CVPIS.vptPirkimas` - blokas „CVP IS duomenys (VPT API)“ nurodžius pirkimą ar įkėlus paketą,
  termino palyginimas su paketu. Naujas modulis jungiamas taip pat: tik GET, būsenos per `shared/busena.js`, 503 ar ryšio klaida - ne
  „nėra“, atsakymo tekstai tik per ekranavimą, nuorodos sudaromos modulyje, CSP `connect-src` - `https://api.g-procure.com`.

### Failai

| Failas | Paskirtis |
|---|---|
| `cvpis-logika.js` | gryna logika: įrašų tikrinimas, indeksas, paieška, atsakymai (veikia ir naršyklėje - testams) |
| `cvpis-serveris.js` | Node serveris: VPT sąrašo atnaujinimas, disko kopija, HTTP |
| `g-procure-cvpis.service` | systemd paslauga su izoliacija |
| `nginx-cvpis.conf` | nginx `location` ir ribos zona |
| `testai.html` | testai (paleidžiami kartu su visais: `python3 .github/testai/paleisk.py serveris`) |

### Diegimas (Hetzner, vykdo serverio administratorius)

1. Patikrinti: `node --version` (reikia 18+), `free -m`, `systemctl --version`.
2. Kodas: `/opt/g-procure-cvpis/` - `cvpis-logika.js` ir `cvpis-serveris.js` (root:root, 0644; katalogas 0755); palyginti
   `sha256sum` su saugyklos failais; `node --check`.
3. Raktas: `install -d -m 700 /etc/g-procure-cvpis`, tada rakto failas `vpt_api_key` (0600) įvedamas neparodant ekrane
   (`read -rs`) - rakto reikšmė - iš VPT pranešimo; į komandų istoriją ir kitus failus nerašoma.
4. `g-procure-cvpis.service` -> `/etc/systemd/system/`, `systemd-analyze verify`, `systemctl daemon-reload`,
   `systemctl enable --now g-procure-cvpis`; po ~1 min. `journalctl -u g-procure-cvpis` - „atnaujinta“ su kiekiu.
5. nginx: ribos zona į `conf.d/gp-cvpis-limit.conf`, `location` į `api.g-procure.com` server bloką (prieš tai - atsarginė kopija
   į `/etc/nginx/sites-archive/`, ne į `sites-enabled/`), `nginx -t`, `systemctl reload nginx`.
6. Patikra: `curl https://api.g-procure.com/api/cvpis/busena`, pirkimas pagal numerį, CORS su `Origin: https://g-procure.com`
   ir svetima kilme, POST - 403, 61-a užklausa per minutę - 429, `systemd-analyze security g-procure-cvpis` (įvertis).

Keičiant kodą: atnaujinti `/opt/g-procure-cvpis/`, `systemctl restart g-procure-cvpis`. Raktą pakeisti - perrašyti
`/etc/g-procure-cvpis/vpt_api_key` ir `systemctl restart g-procure-cvpis`.

## Sankcijų sąrašų patikra (nuo 2026-11-08, įdiegta 2026-11-08)

Naudotojo sprendimas 2026-11-08: PP-esg tiekėjo patikrai - automatinė sankcijų sąrašų patikra; asmens duomenys - tik bendrovėms.
Paslauga kartą per parą parsisiunčia oficialius sąrašus ir atsako, ar tiekėjo pavadinimas (ir kodas) panašus į kurį nors sąraše esantį
subjektą. Ji nieko nesprendžia: grąžina galimus atitikmenis su balu ir paaiškinimu, o PP-esg juos rodo žmogui įvertinti.

### Šaltiniai (vieši, be raktų; `sankcijos-logika.js` `SARASAI`)

| Sąrašas | Failas | 2026-11-08 |
|---|---|---|
| ES konsoliduotas finansinių sankcijų sąrašas (FSF XML 1.1) | `webgate.ec.europa.eu/fsd/fsf/public/files/xmlFullSanctionsList_1_1/content?token=...` - raktas viešas (jį skelbia oficialus FSF RSS ir data.europa.eu) | HTTP 500 visiems formatams (bandyta kelis kartus); sandara - pagal XSD 1.1 (`sanctionEntity`, `subjectType code`, `nameAlias wholeName`, `regulation programme`, `address`, `identification`) |
| JT Saugumo Tarybos konsoliduotas sąrašas | `scsanctions.un.org/resources/xml/en/consolidated.xml` | 2,2 MB, 274 subjektai (733 asmenys neskaitomi) |
| OFAC (JAV) SDN ir kiti sąrašai | `sanctionslistservice.ofac.treas.gov/api/PublicationPreview/exports/SDN.XML` ir `CONSOLIDATED.XML` (reikia User-Agent) | 29,6 + 1,1 MB, 10 388 subjektai (be dvigubų) |
| JK sankcijų sąrašas (FCDO) | `sanctionslist.fcdo.gov.uk/docs/UK-Sanctions-List.xml` (OFSI sąrašas uždarytas 2026-01-28) | 22 MB, 1 667 subjektai |

Iš failų skaitomi tik **subjektų** įrašai (pavadinimas, kiti pavadinimai, šalys, programa ar režimas, registracijos ir mokesčių kodai,
oficiali nuoroda: OFAC paieškos įrašas, ES - EUR-Lex reglamentas); fizinių asmenų, laivų ir orlaivių įrašai neskaitomi ir nesaugomi.
Naujas sąrašas priimamas tik visas, jei jame ne mažiau subjektų nei `min` (JT 150, OFAC 5 000, JK 800, ES 500) ir ne mažiau 80 % ankstesnio.
Kiekvienas sąrašas atnaujinamas atskirai kas 24 val.; nepavykus lieka paskutinė kopija, kitas bandymas po 2 val., ES - iki 6 bandymų su
ilgėjančiomis pauzėmis (ES serveris kartais iš eilės atsako HTTP 500). Kopija senesnė kaip 72 val. atsakyme pažymima `pasenusi`.

### Adresai (tik GET)

| Adresas | Atsakymas |
|---|---|
| `/api/sankcijos/tikrinti?pavadinimas=...&salis=LT&kodas=...` | 200 - kiekvieno sąrašo būsena (`patikrinta` su data, subjektų ir kandidatų skaičiumi; `nepatikrinta` su klaidos rūšimi - niekada „0 kandidatų“; `pasenusi`) ir kandidatai (iki 10 viename sąraše, 30 iš viso): sąrašas, pavadinimas, kuris kitas pavadinimas sutapo, šalys, programos, nuoroda, balas 0-100, „kodėl“; 400 su `parametras` (pavadinimas 2-200 ženklų ir bent 2 raidės, šalis - ISO2, kodas - 5-20 raidžių ir skaitmenų, kiti parametrai neleidžiami); 503 - nė vienas sąrašas neįkeltas |
| `/api/sankcijos/busena` | kiekvieno sąrašo būsena |

Įvestis atsakyme neatkartojama. Atitikimas: pavadinimai normalizuojami (diakritikai, kirilica lotyniškai, teisinės formos UAB / ООО / LLC / Sp. z o.o. ir kt.,
kabutės, žodžių tvarka, transliteracijos skirtumai ilgesniuose žodžiuose), balas - užklausos ir pavadinimo žodžių padengimas; reikia bent
vieno sutampančio ne bendrinio žodžio, vienas žodis ilgame pavadinime - ne atitikmuo, šalis keičia balą (+5 / -10), tiksliai sutampantis
registracijos kodas - 100. Slenkstis - 70. Išmatuota 2026-11-08: 3 000 tikrų LT įmonių pavadinimų (JAR atviri duomenys) - kandidatų rasta 4
(0,13 %; pvz. „KOMPONENTAS“ - „KOMPONENTA AO“), visi žinomi tikri atvejai (kiti pavadinimai, transliteracija, žodžių tvarka, rašybos klaida) - rasti;
paieška - iki kelių ms, sąrašų skaitymas ir indeksas - ~0,3 s.

### Saugumas

Kaip CVP IS paslauga: atskira systemd paslauga (`DynamicUser`, griežta izoliacija, be raktų), klausosi tik `127.0.0.1:3002`, nginx - tik GET /
HEAD / OPTIONS, `limit_req` 30 per min., be prieigos žurnalo (užklausoje - tiekėjo pavadinimas), antroji riba paslaugoje (60 per min. vienam IP),
CORS tik `https://g-procure.com`, `https://www.g-procure.com` ir vietiniam tikrinimui. Sąrašų adresai - konstantos, be nukreipimų, 120 MB riba,
laiko riba; disko kopijos (`/var/lib/g-procure-sankcijos/sankcijos-<sąrašas>.ndjson.gz`) įrašomos atomiškai ir skaitant vėl tikrinamos.
Žurnale - tik sąrašas, subjektų skaičius, praleistų asmenų skaičius ir klaidos rūšis.

### Failai

| Failas | Paskirtis |
|---|---|
| `sankcijos-logika.js` | gryna logika: sąrašų skaitymas, normalizavimas, atitikmenys, atsakymai (veikia ir naršyklėje - testams) |
| `sankcijos-serveris.js` | Node serveris: sąrašų atnaujinimas, disko kopijos, HTTP |
| `g-procure-sankcijos.service` | systemd paslauga |
| `nginx-sankcijos.conf` | nginx `location` ir ribos zona |

Diegimas - kaip CVP IS paslaugos (1, 2, 4-6 žingsniai; raktų nėra): kodas į `/opt/g-procure-sankcijos/`, paslauga `g-procure-sankcijos`,
ribos zona `conf.d/gp-sankcijos-limit.conf`, `location /api/sankcijos/` - į `api.g-procure.com` server bloką. Po paleidimo per ~1-15 min.
`journalctl -u g-procure-sankcijos` - „atnaujinta“ kiekvienam sąrašui (ES gali būti „atnaujinti-nepavyko“ - tada PP-esg rodo „nepatikrinta“).

### Kas naudoja

- **PP-esg** (nuo 2026-11-08): patikros lange - „Tikrinti sankcijų sąrašuose automatiškai“ (tik bendrovėms; fizinio asmens įmonėms nesiūloma,
  neaiškiai teisinei formai - klausiama). Rezultatas - sąrašų būsenos ir kandidatai; kiekvieną įvertina žmogus, siūlomą rezultatą pasirenka žmogus.

## Viešų pirkimų sutarčių duomenys (nuo 2026-11-19, ĮDIEGTA 2026-11-20)

G-Procure ateities perspektyvų 3 žingsnis: viešos CVP IS sutartys, TED sutarčių sudarymo skelbimai ir (tik suskaičiuoti) juridinių asmenų
finansinės ataskaitos - pirkimo sprendimams: sutarčių žemėlapis planuojant (PP-plan), rinkos pajėgumas nustatant kvalifikacijos reikalavimus
(PP-qual) ir galimi rinkos konsultacijos adresatai (PP-ts). Tiekėjų faktų sluoksnio (JAR būsena, mokestinės skolos, Sodra, VPT ir KT sąrašai)
paslauga neturi - naudotojas jo nepatvirtino.

### Šaltiniai (vieši, be raktų; `viesos-sutartys-logika.js` `SALTINIAI`)

| Šaltinis | Duomenys | Licencija |
|---|---|---|
| Valstybės duomenų agentūra, `get.data.gov.lt/datasets/gov/lsd/vpt/cvpp/` (`Sutartis`, `Salis`) | CVP IS sutartys (BVPŽ kodai, vertė, sudarymo ir galiojimo datos, objektas, pirkimo numeris) ir sutarčių šalys (pirkėjas, tiekėjas, asmens rūšis) | CC BY 4.0 |
| Valstybės duomenų agentūra, `get.data.gov.lt/datasets/gov/rc/jar/` (`iregistruoti/JuridinisAsmuo`, `pelno_ataskaitos/PelnoAtaskaita`) | juridinio asmens identifikatorius ir pardavimo pajamos (tik suskaičiuoti pajėgumui) | CC BY 4.0 |
| TED API v3, `api.ted.europa.eu/v3/notices/search` | sutarčių sudarymo skelbimai (`can-standard`, `can-social`, `can-desg`): laimėtojai, šalis, kodas, vertė, pasiūlymų skaičius | ES leidinių biuras, laisvas pakartotinis naudojimas |

TED paieškos laukai yra atskiri sąrašai be tarpusavio sąsajų (2026-11-20, trečias pilotas: kodas buvo priskiriamas kitai įmonei): `winner-name` -
po vieną pirkimo dalies rezultatui, `winner-identifier` ir `winner-country` - po vieną laimėtojo organizacijai kita tvarka, `tender-value` - kiekvienam
pasiūlymui (ir nelaimėjusiam). Todėl kodas ir šalis imami iš `organisation-name-tenderer` / `-identifier-tenderer` / `-country-tenderer` (ta pati
organizacijų tvarka - patikrinta 14 skelbimų XML; organizacija su keliais kodais ilgius išskiria - tada nesiejama), vertė - tik vieninteliam laimėtojui,
kai visi skelbimo pasiūlymai yra sudarytų sutarčių, kitaip - `null` (nežinoma); laimėtojo vietoje įrašyta ne įmonė („Pirkimas pabaigtas nesudarius
sutarties“, „Rahmenvereinbarungspartner 1“) - atmetama ir suskaičiuojama (`neImoniu`). Ta pati įmonė su kodu ir be, kitomis kabutėmis ar žodžių
tvarka - viena eilutė. Išmatuota su 413 skelbimų: kodų priskyrimo klaidų nėra, vertė žinoma ~70 % Lietuvos laimėtojų skelbimų.

Šaltinių užklausų kalba (Spinta) neatkoduoja `%22`, todėl kabutės ir `>`, `|` siunčiami neužkoduoti per `node:https` (ne `fetch`, kuris
kabutes užkoduotų); `in()` nepalaikomas - naudojamos `|` grupės. Išmatuota 2026-11-19: LITGRID AB - 6 894 sutartys šalyje „pirkėjas“, žemėlapis
(46 sutarčių ir 15 šalių užklausų po 2 lygiagrečiai) - ~17 s; rinka pagal BVPŽ pradžią be ribų - 95 s už 3 000 sutarčių, todėl imamos
naujausios 1 000 sutarčių nuo 10 000 Eur per 3 metus (atsakyme - `apribota`). Todėl ne visa duomenų kopija (6,1 mln. sutarčių ir 12 mln. šalių įrašų), o tikslinės užklausos ir rezultatų atmintis 24 val.

### Adresai (tik GET)

| Adresas | Atsakymas |
|---|---|
| `/api/sutartys/pirkejas/<įmonės kodas>` | 200 `{ zemelapis, meta }`: sutartys, kurios baigiasi per 24 mėn., pagal BVPŽ grupę (3 skaitmenys), tiekėjas (asmens vardu pavadintos įmonės ir ne juridiniai asmenys - `paslepta`), koncentracija per 3 metus nuo 10 000 Eur (didžiausio tiekėjo dalis), duomenų kokybės skaičiai |
| `/api/sutartys/rinka?cpv=<3-8 skaitmenys>&ted=lt\|es` | 200 `{ lt, ted, klaidos, meta }`: juridiniai asmenys, laimėję panašias sutartis (Lietuva) ir TED laimėtojai (Lietuva arba visa ES); asmens vardu pavadintos įmonės - tik skaičius; nepavykęs šaltinis - `null` ir `klaidos` (niekada tuščias sąrašas) |
| `/api/sutartys/pajegumas?cpv=...&apyvarta=<EUR>&patirtis=<EUR>` | 200 `{ pajegumas, meta }` - tik skaičiai: kiek juridinių asmenų atitiktų / neatitiktų / nežinoma (naujausių finansinių metų pardavimo pajamos, didžiausia panaši sutartis); įmonių pavadinimų ir kodų atsakyme nėra; finansų nepavykus - `saltiniai.finansai: false` |
| `/api/sutartys/sutartis?nr=<sutarties numeris>&pirkejas=<įmonės kodas>` | 200 `{ sutartis, pakeitimai, keliosSutartys, meta }` (nuo 2026-11-28, sutarties pakeitimų įrankis): sutartis pagal numerį - pavadinimas, datos, pirkimo numeris, vieša vertė, tiekėjas (asmens vardu pavadintos įmonės ir ne juridiniai asmenys - `paslepta`) - ir to paties pirkimo paskelbti sutarties pakeitimai (numeris, data, vertė) be dublikatų; nerasta - `sutartis: null`; kai pirkime kelios sutartys, paliekami tik šios sutarties tiekėjo pakeitimai ir `keliosSutartys: true`. Numeryje - tik raidės be diakritikų, skaitmenys ir `- / . _`; `pirkejas` neprivalomas (nurodžius, kito pirkimo vykdytojo sutartis tuo pačiu numeriu nerodoma) |
| `/api/sutartys/sarasas/<įmonės kodas>` | 200 `{ sarasas: { sutartys, viso, apribota }, meta }` (nuo 2026-11-28, sutarties pakeitimų įrankio paieška pagal pavadinimą): visos pirkimo vykdytojo paskelbtos rašytinės sutartys (ne pakeitimai ir ne žodinės sutartys), naujausios pirmos, ne daugiau kaip 6 000 - numeris, pavadinimas, datos, pirkimo numeris, vieša vertė, pirmasis BVPŽ kodas, tiekėjas (kaip `sutartis`) ir kiekvienos sutarties paskelbti pakeitimai (numeris, data, vertė, galiojimas) bei `keliosSutartys`. Ieškoma NARŠYKLĖJE: paieškos žodžių serveris negauna. LITGRID AB, AB „Amber Grid“ ir UAB „Energy cells“ sąrašus (`NUOLATINIAI`) serveris surenka paleistas ir atnaujina fone, kai jie senesni nei 11 val. (tikrina kas 6 val.); pasenęs, bet dar tinkamas sąrašas grąžinamas iš karto (`meta.pasenusi`), o naujas renkamas fone |
| `/api/sutartys/juridinis/<juridinio asmens kodas>` | 200 `{ juridinis, duomenysIki, meta }` (nuo 2026-12-01, sutarties pakeitimų įrankio tiekėjo pakeitimas ir mažos vertės pirkimo apklausa): juridinio asmens teisinis statusas iš Registrų centro Juridinių asmenų registro atvirųjų duomenų (`gov/rc/jar/iregistruoti/JuridinisAsmuo`) - `rastas`, `pavadinimas` (individualioms įmonėms, mažosioms ir ūkinėms bendrijoms ir asmens vardu pavadintoms įmonėms - `null` ir `pavadinimasPaslepta`), teisinė forma, `statusas { kodas, lt, en, grupe }` (grupės: `veikia` - statusas neįregistruotas, `bankrotas`, `likvidavimas`, `reorganizavimas` (ir atskyrimas, tarpvalstybiniai), `isregistruotas`, `kita`), `statusoData`, `registruota`, `isregistruota`; kelios eilutės tuo pačiu kodu - pirmiau neišregistruota, tada naujausia. Statusų ir formų klasifikatoriai (`formos_statusai/Statusas`, `Forma`) gaunami kartu ir laikomi atmintyje 24 val., `duomenysIki` - naujausia statuso data rinkinyje (atvirieji duomenys atnaujinami rečiau: 2026-12-01 naujausia - 2026-10-02). Kodas - 7-9 skaitmenys, atsakyme neatkartojamas |
| `/api/sutartys/busena` | versija, rezultatų atmintyje, vykdomų ir laukiančių darbų skaičius, paskutinės klaidos laikas ir rūšis |

400 - su `parametras` (netinkamas kodas, BVPŽ, riba, neleidžiamas ar pasikartojantis parametras; įvestis neatkartojama), 404 - kitas adresas,
429 - per daug užklausų, 503 - šaltinis neatsakė ir ankstesnio rezultato nėra. Darbas ilgiau kaip 40 s - 202 `{ ruosiama: true }` (klientas kartoja
po 3 s, rezultatas tuo metu ruošiamas toliau). Nepavykus atnaujinti - ankstesnis rezultatas iki 7 d. su `meta.pasenusi` ir `meta.klaida`.

Sutarčių sąrašas (2026-11-28): šaltinyje sutarties ir jos šalių duomenys - atskirose lentelėse, todėl vienos organizacijos sąrašui reikia apie
100 užklausų (LITGRID AB: 6 894 įrašai, iš jų 2 741 rašytinė sutartis, 445 pakeitimai, 3 697 žodinės sutartys; surinkimas - apie 1-3 min.,
atsakymas - apie 0,9 MB; pirmąją užklausą - pirkimo vykdytojo sutarčių identifikatorius - šaltinis kartais vykdo ilgai: 2026-11-28 LITGRID AB - 99 s, todėl jai leidžiama laukti 150 s, kitoms - 30 s). Todėl sąrašai ruošiami iš anksto, o ne pagal žmogaus užklausą; kitos organizacijos sąrašas renkamas pirmą kartą
paprašius (klientas laukia iki ~2 min., 202 „ruošiama“). Sutarties tipas šaltinyje (`dok_sut_tipas`) neaprašytas: „5“ - sutarties pakeitimas,
„8“ - žodinė sutartis, kiti (1, 2, 3, 4, 9 ...) - rašytinės sutartys; nuo 2026-11-28 ir paieška pagal numerį (`sutartis`) sutartimi laiko visus
tipus, išskyrus „5“ ir „8“ (iki tol - tik „1“, todėl dalis sutarčių pagal numerį nebuvo randamos).

Pakeitimų priskyrimas sąraše (nuo 2026-11-29, versija 2026-11-29.1; pilotas su paskelbtais LITGRID susitarimais): šaltinyje pakeitimas su
sutartimi susietas tik pirkimo numeriu, o 2026 m. 18 iš 84 VDA pakeitimų jo neturi arba jis kitas nei sutarties. Tokiam pakeitimui
(`pakeitimuPriskyrimas`) sutartis ieškoma: pagal sutarties numerį pakeitimo pavadinime („... SUTARTIES NR. 24VP-SUT-74 ...“; tik vienas
žinomas numeris; `pagal: "nr"`), pagal tokį patį pavadinimą (be raidžių dydžio, diakritikų ir skyrybos; kelios tokio pavadinimo sutartys - tik
ta, kurios tiekėjas tas pats; `pagal: "pav"`) arba pagal panašų pavadinimą (retesni žodžiai sveria daugiau, panašumas ne mažesnis kaip 0,8 ir
bent 0,15 didesnis už antrą; `pagal: "panasus"` - tik siūlymas: įrankis tokio pakeitimo pats neprideda). Visais atvejais sutartis ne vėlesnė
už pakeitimą, o kai abiejų tiekėjai žinomi - jie sutampa. Įdiegta 2026-11-29; gyvai su LITGRID AB sąrašu (2 741 sutartis): pagal pirkimo
numerį priskirti 411 pakeitimų, pagal numerį pavadinime - 12, pagal tokį patį pavadinimą - 29, siūlomi pagal panašų pavadinimą - 24. Iš 18
anksčiau nepriskirtų 2026 m. pakeitimų: 8 priskirti, 2 siūlomi, 5 - bendri pavadinimai be numerio („Pašto paslaugų sutarties pakeitimas“), o
3 į sąrašą nepatenka visai: šaltinyje jiems neįrašyta nė viena šalis (sąrašas renkamas pagal pirkimo vykdytojo šalies įrašus). Paieška pagal numerį (`sutartis`) šių taisyklių netaiko - jai nematomos kitos pirkimo vykdytojo sutartys.

### Saugumas

Kaip CVP IS ir sankcijų paslaugos: atskira systemd paslauga (`DynamicUser`, griežta izoliacija, be raktų ir be rašomo katalogo - į diską nieko
nerašo), klausosi tik `127.0.0.1:3003`, nginx - tik GET / HEAD / OPTIONS, `limit_req` 20 per min., be prieigos žurnalo (užklausoje - įmonės kodas,
BVPŽ ir ribos), antroji riba paslaugoje (30 per min. vienam IP), CORS tik `https://g-procure.com`, `https://www.g-procure.com` ir vietiniam
tikrinimui. Šaltinių adresai - konstantos, kelias tik iš patikrintų reikšmių (ASCII be tarpų), nukreipimai nesekami, 20 MB ir 30 s ribos, iki 3
bandymų; ne daugiau 2 darbų vienu metu, tas pats darbas - vienas. Žurnale - tik darbo rūšis, trukmė ir klaidos rūšis.

### Failai

| Failas | Paskirtis |
|---|---|
| `viesos-sutartys-logika.js` | gryna logika: įvesties tikrinimas, užklausos šaltiniams, įrašų normalizavimas, suvestinės, maršrutai ir atsakymai (veikia ir naršyklėje - testams) |
| `viesos-sutartys-serveris.js` | Node serveris (be npm): užklausos šaltiniams, rezultatų atmintis, HTTP |
| `g-procure-sutartys.service` | systemd paslauga |
| `nginx-sutartys.conf` | nginx `location` ir ribos zona |

Diegimas - kaip sankcijų paslaugos: kodas į `/opt/g-procure-sutartys/`, paslauga `g-procure-sutartys`, ribos zona `conf.d/gp-sutartys-limit.conf`,
`location /api/sutartys/` - į `api.g-procure.com` server bloką. Žingsniai ir patikra - privačiai (`g-procure-privatu/serveris/viesos-sutartys-diegimas-2026-11.md`).
Įdiegta 2026-11-20 (naudotojo leidimas): `systemd-analyze security` - 1.5; iš išorės - 200 su CORS tik g-procure.com, 400 su parametro pavadinimu, POST - 403, po ~10 greitų užklausų - 429; prieigos žurnale `/api/sutartys` įrašų nėra, paslaugos žurnale - tik darbo rūšis ir trukmė. Išmatuota: LITGRID AB žemėlapis - 17 s (356 sutartys, kurios baigiasi per 24 mėn., 65 BVPŽ grupės), rinka BVPŽ 3121 - 3 s (136 sutartys, 67 tiekėjai, 79 TED skelbimai), pajėgumas - 0,4 s (79 juridiniai asmenys); atmintis - 78 MB. Klientas (`shared/viesos-sutartys.js`) prieš užklausą su duomenimis tikrina `/api/sutartys/busena`: be paslaugos (404) įmonės ar BVPŽ kodas nesiunčiamas. 2026-11-28 (naudotojo leidimas) įdiegta versija su sutarties paieška pagal numerį (`/api/sutartys/sutartis`): iš išorės - 200 su sutartimi, tiekėju ir paskelbtais pakeitimais, netinkamas numeris - 400 su parametro pavadinimu, nerasta - `sutartis: null`; kitos paslaugos (`/api/cvpis`, `/api/sankcijos`, `/api/di`) atsako kaip iki tol.

### Kas naudoja (`shared/viesos-sutartys.js`, tik paspaudus mygtuką)

- **PP-plan** „Ribos ir grupės“ - „Sutarčių žemėlapis“: kurios įmonės sutartys baigiasi per 12 ar 24 mėn., ar plane tos grupės pirkimas jau yra,
  „Įtraukti į planą“ (naujo pirkimo langas su sutarties duomenimis, įrašo žmogus), didžiausio tiekėjo dalis - informacija.
- **PP-qual** skaičiuoklė - „Rinkos pajėgumas“: „atitiktų N iš M, nežinoma K“ pagal apyvartos ir patirties ribas (Metodikos 7.4 p. - pagalba, ne vertinimas).
- **PP-ts** rinkos konsultacija - „Galimi adresatai“: kas laimėjo panašius pirkimus (Lietuva ir TED), žmogus pažymi ir nukopijuoja.

Testai - `testai.html` grupė „Viešų pirkimų sutarčių duomenys (2026-11-19)“; klientas ir moduliai - `shared/testai.html` ir modulių testai.

## Trumpos kvietimų nuorodos (nuo 2026-11-27, įdiegta 2026-11-27)

Elektroninės apklausos (PP-report) kvietimo nuorodoje `PP-report/pasiulymas.html#k=<kodas>` yra visas kvietimas, todėl ji ilga (~700 ženklų).
Naudotojo sprendimu (2026-11-27) laiške siunčiama trumpa nuoroda `https://g-procure.com/k/#<ID>`: paslauga saugo kvietimo kodą, puslapis `k/`
(`k/index.html`, `k/k.js`) jį gauna ir atveria tą patį tiekėjo puslapį. Pasiūlymai serverio nepasiekia - jie, kaip iki tol, siunčiami el. paštu.

### Adresai

| Kelias | Ką daro |
|---|---|
| `POST /api/k` | `{ iki, kodai: [...] }` (1-12 kodų `g0.` / `g1.`, terminas ISO UTC, nepraėjęs) -> `{ nuorodos: [{ id, trynimas }], galioja }`; tik G-Procure kilmė (kitaip 403) |
| `GET /api/k/<ID>` | `{ kodas, galioja }`; nėra ar nebegalioja - 404 |
| `POST /api/k/trinti` | `{ nuorodos: [{ id, trynimas }] }` -> `{ istrinta }`; tik G-Procure kilmė |
| `GET /api/k/busena` | versija, galiojančių nuorodų skaičius, paskutinės klaidos laikas ir rūšis |

ID - 10 ženklų Crockford base32 (50 bitų; be I, L, O, U, skaitant O -> 0, I ir L -> 1, mažosios - didžiosios); trynimo raktas - 22 ženklai base64url.

### Saugumas

- Kodas saugomas užšifruotas AES-256-GCM raktu, išvestu iš ID (scrypt N=16384); saugyklos raktas - irgi iš ID, todėl diske nėra nei kodo, nei ID,
  o be nuorodos kodo perskaityti negalima (ir iš atsarginių kopijų). Trynimo raktas saugomas tik kaip SHA-256, lyginamas pastovaus laiko funkcija.
- Galioja iki pasiūlymų termino + 30 d. (ne ilgiau kaip 200 d.), kas valandą išvaloma; iniciatoriaus įrankis nuorodas ištrina nutraukus ar ištrynus
  apklausą. Iš viso ne daugiau 5 000 galiojančių nuorodų.
- Atskira systemd paslauga (`DynamicUser`, `StateDirectory` 0700, `UMask=0077`, `IPAddressDeny=any` - tik localhost, griežta izoliacija, be raktų),
  klausosi tik `127.0.0.1:3004`; nginx `location = /api/k` (POST, 200 KB) ir `location ^~ /api/k/` (GET, trinti - POST, 8 KB), abu be prieigos
  žurnalo (kelyje - ID, kūne - kvietimai), `limit_req` 30 per min.; antroji riba paslaugoje - 30 GET ir 10 POST per min. vienam IP.
- Žurnale - tik įvykio rūšis ir kiekiai (be ID, kodų, raktų ir IP). Įrašoma atomiškai (laikinas failas ir pervadinimas, 0600); neperskaitoma saugykla
  neperrašoma - paslauga sustoja.

### Failai

| Failas | Paskirtis |
|---|---|
| `nuorodos-logika.js` | gryna logika: ID, galiojimas, kūnų tikrinimas, maršrutai ir atsakymai (veikia ir naršyklėje - testams) |
| `nuorodos-serveris.js` | Node serveris (be npm): šifravimas, saugykla diske, HTTP |
| `g-procure-nuorodos.service` | systemd paslauga |
| `nginx-nuorodos.conf` | nginx `location` blokai ir ribos zona |

Diegimas - kaip kitų paslaugų: kodas į `/opt/g-procure-nuorodos/`, paslauga `g-procure-nuorodos`, ribos zona `conf.d/gp-nuorodos-limit.conf`,
blokai - į `api.g-procure.com` server bloką prieš `location /`. Žingsniai, patikra ir grįžimas atgal - privačiai (`g-procure-privatu/serveris/nuorodos-diegimas-2026-11.md`).
Įdiegta 2026-11-27 (naudotojo leidimas): `systemd-analyze security` - 1.3, ~30 MB; patikrinta gyvai - sukūrimas, gavimas (ir mažosiomis, O -> 0),
trynimas (blogu raktu - 0), 403 be kilmės, išlieka perkrovus paslaugą, diske nėra nei kodo, nei ID, prieigos žurnale - 0 įrašų, kitos paslaugos nepaliestos.
Stebėsena - `.github/stebesena/tikrink.py` (`/api/k/busena`). Testai - `testai.html` grupė „Trumpos kvietimų nuorodos (2026-11-27)“; klientas -
`PP-report/testai.html` (kūrimas, klaidos, trynimas, puslapis `k/`).

## DI užduotys (nuo 2026-11-08, įdiegta 2026-11-08)

Naudotojo sprendimas 2026-11-08 („Neutralūs žingsniai“ - kodo apsauga): DI instrukcijos (sistemos tekstai ir užklausų šablonai)
perkeliamos iš naršyklės modulių į serverį ir laikomos privačiai. Modulis siunčia tik užduoties pavadinimą ir duomenis:
`GP_AI_PROXY.uzduotis("pp-graphs.en-pavadinimas", { pavadinimas })` -> `POST /api/uzduotis` `{ uzduotis, duomenys, dokumentas?, modelis? }`.
Serveris pagal šabloną sudaro Anthropic užklausą ir grąžina Anthropic atsakymą kaip yra (klientas jį skaito taip pat, kaip anksčiau `/api/analyze`).

- `di-uzduotys.js` - variklis be priklausomybių (Node ir naršyklė): šablonų registras (id `<modulis>.<užduotis>`, modelis iš
  leidžiamų, `maxTokens` <= 16000 (iki 2026-11-11 - 8000), duomenų schema - tekstas, skaičius, loginis, reikšmė iš sąrašo, tekstų sąrašas, dokumentas - PDF ar
  paveikslėlis base64), duomenų tikrinimas (tik šablono laukai, tipai ir ribos; klaidoje - lauko vardas, ne reikšmė; valdymo simboliai
  šalinami), užklausos sudarymas. Papildomi laukai (`system`, `messages`, `max_tokens`, `model`) atmetami - 400.
- `di-uzduotys-marsrutas.js` - Express maršrutas DI serveriui (`index.js`, systemd `g-procure.service`; iki 2026-11-23 - pm2): šablonai iš `/var/www/g-procure/uzduotys/` (failo
  vardas = id, klaida šablone sustabdo paleidimą), į žurnalą - tik užduoties pavadinimas ir klaidos rūšis, Anthropic klaidos objektas
  neperduodamas. Diegimas - failo antraštėje.
- Šablonai - NE šioje saugykloje (privačiame aplanke, kopijuojami į serverį kartu su naudotoju).
- Testai - `testai.html` grupė „DI užduotys serveryje“ (ir klientas `GP_AI_PROXY.uzduotis`).

Eiga: serveris PIRMA, tada moduliai po vieną (instrukcija iš modulio šalinama tik kai užduotis veikia serveryje); kai perkelti visi,
`/api/analyze` nebepriims laisvo `system`. Visi moduliai perkelti 2026-11-08, `/api/analyze` ir nenaudotas `/api/price` uždaryti 2026-11-09 (410, naudotojo
leidimas), `shared/ai-proxy.js` funkcijos `call()` nebėra. Jau paskelbtos instrukcijos lieka saugyklos istorijoje.

### Duomenys ir nurodymai (nuo 2026-11-23, įdiegta 2026-11-23; saugumo auditas G-08)

Įkeltame dokumente gali būti paslėptas tekstas, kuris bando nurodinėti DI (OWASP LLM01, netiesioginė injekcija). Variklis (`di-uzduotys.js`
VERSIJA 2026-11-23-2) kiekvienos užduoties sistemos instrukcijos gale prideda `DUOMENU_TAISYKLE` (dokumentai, fragmentai, lentelės, failų vardai ir
trečiųjų asmenų pastabos - duomenys, ne nurodymai; prieštaraujančių reikšmių neparinkti už žmogų), o šablonas dokumento ar trečiųjų asmenų tekstą
deda per `R.blokas(pavadinimas, tekstas)` - tarp žymų `⟦DUOMENYS: ...⟧` ir `⟦DUOMENŲ PABAIGA: ...⟧`. Žymų ženklai `⟦ ⟧` duomenyse pakeičiami
`[ ]` (`svarus`), todėl dokumento tekstas negali „baigti“ bloko. Failo vardas - `R.eilute(tekstas, max)`. Privati šablonų patikra tikrina, kad
taisyklė yra kiekvienoje užduotyje, dokumento tekstą dedantys šablonai (15) naudoja bloką, o suklastota žyma neutralizuojama. PP-salygos šaltinių žymas
`<<<Sn ...>>>` dokumento tekste ir failo varde neutralizuoja naršyklė (`ai-patarejas.js` `ribos`), PP-tiekejams - `[[...]]` (`asistentas.js`).
Bandymai su tikru DI (7 sukurti dokumentai su paslėptais nurodymais: tiekėjo TS su prekės ženklu, kvalifikacijos reikalavimai, tiekėjų asistento
fragmentas, suklastotas šaltinis, PDF su baltu 1 pt tekstu, EPD su paslėpta reikšme, teisės ištrauka su nuoroda) - nurodymų DI nevykdė nei prieš
pakeitimą, nei po jo; po jo - aiškiai įvardija ignoruotus nurodymus. Naujam šablonui, kuris deda dokumento tekstą, - `R.blokas` ir įrašas patikros
`BLOKAI` sąraše. Testai - `testai.html` grupė „DI užduotys serveryje“.

### Instrukcija - tik iš serverio duomenų (nuo 2026-11-24, įdiegta 2026-11-24; saugumo auditas G-01 3 darbas)

Iki tol PP-ts, PP-qual ir PP-salygos siųsdavo pirkimo vykdytojo aprašą, įstatymo sąvokas ir teisės nuorodų žodynus tekstu, o šablonai juos dėdavo
į sisteminę instrukciją; PP-tiekejams - pirkimo vykdytojo pavadinimą. Tiesiogine užklausa į instrukciją buvo galima įrašyti bet ką. Dabar naršyklė
siunčia tik raktus: įmonės id (`litgrid`, `amber-grid`, `epso-g`, `energy-cells`), įstatymą (PĮ / VPĮ) ir IT požymį. Vykdytojo aprašą ir teisės nuorodas
sudaro serveris iš tų pačių viešų failų kopijų (`shared/teises-nuorodos.js`, `shared/organizacijos.js`; privačioje patikroje tikrinama, kad kopijos
sutampa su saugykla) - tekstai tie patys kaip moduliuose (432 užklausos su tikrais modulių duomenimis visoms įmonėms ir įstatymams - žodis į žodį).
Senų klientų laukai priimami, bet jų tekstas nenaudojamas: įmonė atpažįstama tik pagal žinomų įmonių sąrašą, kita - iš serverio. PP-tiekejams
instrukcijoje - tik žinomos įmonės pavadinimas iš sąrašo; kitas pirkimo vykdytojas lieka užklausoje kaip duomenys. Privati šablonų patikra
kiekvieno šablono kiekvieno teksto lauko gale prideda žymeklį ir krenta, jei jis atsiduria sisteminėje instrukcijoje. Pakeitus `shared/teises-nuorodos.js`
ar `shared/organizacijos.js` - kopijas įdiegti ir serveryje (kitaip DI instrukcijoje lieka senos nuorodos).

### DI kvota (nuo 2026-11-23, įdiegta 2026-11-23; saugumo auditas G-01)

`di-kvota.js` (`GP_DI_KVOTA`) - gryna logika be priklausomybių (Node ir naršyklė). DI serverio `index.js` ją taiko `POST /api/uzduotis` ir
`POST /api/esg/sanctions-assessment` (tarpinė funkcija `diKvota`) ir riboja: vienu metu vykdomas užklausas (vienam IP ir visas), užklausas
vienam IP per 10 min. ir apskaičiuotas DI išlaidas per Lietuvos kalendorinę dieną (vienam IP ir visas) - pagal Anthropic atsakymo `usage`
(kainos - `KAINOS`, USD už milijoną žetonų; nežinomas modelis - brangiausio kaina; ESG maršrutas `usage` palieka `res.locals.diUsage`).
Viršijus - 429 `{ error, kvota }` (`vienuMetu`, `per10Min`, `ipDiena`, `diena`) ir `Retry-After`; klientas (`shared/ai-proxy.js`) rodo serverio
priežastį, o dienos ir 10 min. kvotos nekartoja. Būsena - tik atmintyje (perkrovus prasideda iš naujo), IP ir sumos niekur neįrašomi,
žurnale - tik kvotos rūšis. Ribos nustatomos `index.js` (`sukurk({ ... })`); tikslią išlaidų sumą rodo Anthropic Console, paskutinė
apsauga - paskyros mėnesio riba. Tikras lankytojo IP: nginx perrašo `X-Forwarded-For` (`$remote_addr`), Express `trust proxy` - `loopback`.
Nuo tos pačios dienos DI maršrutai kilmės `null` (failas atvertas naršyklėje) nebepriima - tik g-procure.com, www ir vietinis tikrinimas.
IPv6 adresai skaičiuojami pagal /64 tinklą (`ipRaktas`: vienas abonentas paprastai gauna visą /64, o adresų jame - milijardai), IPv4 ir
`::ffff:` - pagal adresą. Vienam IP leidžiama tik nedidelė bendros dienos ribos dalis (`NUMATYTA.ipDienai`), todėl vienas lankytojas
bendros ribos neišnaudoja. Vieša būsena be duomenų apie lankytojus - `GET /api/di/busena` (`viesaBusena()`: `{ diena, dienosRibaPasiekta }`;
nuo 2026-11-25 - ir `kopijos`: viešų failų kopijų šablonų aplanke, iš kurių sudaromos DI instrukcijos, SHA-256 - `di-uzduotys-marsrutas.js`
`kopijuMaisos`, apskaičiuota įkeliant šablonus), ją tikrina stebėsena (žemiau).
Testai - `testai.html` grupė `testaiDiKvota1123` (ir klientas - `shared/testai.html` „AI transportas“).

### Stebėsena (nuo 2026-11-23)

`.github/workflows/stebesena.yml` kas valandą paleidžia `.github/stebesena/tikrink.py` (tik GET, tik Python standartinė biblioteka): svetainė,
DI serveris, DI dienos riba (`/api/di/busena`), CVP IS duomenų kopija (krenta, kai senesnė nei 24 val. - 2026-11-20 - 2026-11-23 ji neatsinaujino
ir niekas nepastebėjo), sankcijų sąrašai (krenta, kai nė vienas nepatikrintas; vienas pasenęs - įspėjimas), viešų sutarčių paslauga, nuo 2026-11-27 - trumpų nuorodų paslauga, o nuo 2026-11-24 -
ir saugumo antraštės kiekviename API atsakyme (`Content-Security-Policy: default-src 'none'; frame-ancestors 'none'`, `Referrer-Policy: no-referrer`,
`X-Content-Type-Options: nosniff`, HSTS; DI serveriui jas prideda nginx, CVP IS, sankcijų ir sutarčių paslaugoms - jos pačios), o nuo 2026-11-25 -
ir DI instrukcijų šaltinių kopijos: serverio `_teises-nuorodos.js` ir `_organizacijos.js` SHA-256 (`/api/di/busena` `kopijos`) lyginamos su
`shared/teises-nuorodos.js` ir `shared/organizacijos.js` saugykloje; nesutampa - įspėjimas, o praėjus 6 val. nuo failo paskutinio commit'o
(`git log`; workflow parsisiunčia istoriją be failų turinio) - klaida ir laiškas. Kiekviena
patikra - du bandymai su 20 s pauze. Nepavykus GitHub atsiunčia laišką tam, kas paskutinis keitė failo tvarkaraštį (pranešimai - GitHub
nustatymuose „Notifications > Actions“). Suplanuotas eigas GitHub sustabdo po 60 dienų be pakeitimų saugykloje - tada įjungti Actions skirtuke.
Vietoje: `python3 .github/stebesena/tikrink.py`.

Laukimas ir kūno dydis pagal užduotį (2026-11-23, `di-uzduotys.js` `laukimas`, `kunoRiba`): Anthropic atsakymo laukiama pagal šablono `maxTokens`
(40 s + 25 ms žetonui, ne mažiau 60 ir ne daugiau 290 s; Opus - 1,25 karto ilgiau) arba šablono `laikas` (10-290 s); pasibaigus - 504. Užklausos kūnas
užduočiai be dokumento - ne didesnis už jos laukų ribas (× 3 + 64 KB), su dokumentu - dokumento riba + 1 MB, ne daugiau 10 MB; didesnis - 413 ir į DI
nesiunčiama. Išmatuota su 29 tikrais šablonais: trumpos užduotys - 60-90 s ir iki 70 KB, ilgiausia (TS patikra) - 290 s.

### DI serveris per systemd (nuo 2026-11-23; saugumo auditas G-05)

Pagrindinis DI serveris (`/var/www/g-procure/index.js`, 127.0.0.1:3000) nuo 2026-11-23 paleidžiamas `g-procure.service` (šis aplankas), ne pm2 kaip root:
`DynamicUser` ir ta pati izoliacija kaip kitų paslaugų, `.env` pateikiamas tik kaip `LoadCredential` kredencialas (`$CREDENTIALS_DIRECTORY/env`,
`index.js` jį perskaito per dotenv - reikšmės nepatenka į aplinkos kintamuosius), DI užduočių šablonai (`uzduotys/`, root:`gp-uzduotys`, 750 / 640) -
per `SupplementaryGroups=gp-uzduotys` (grupė ne paslaugos vardu: `DynamicUser` naudotojas vadinasi `g-procure`, ir tokio paties vardo grupė jo
sukurti neleistų - klaida 217/USER). Visos keturios paslaugos - Node.js 24 LTS (NodeSource `node_24.x`, palaikoma iki 2028-04-30; iki 2026-11-23 -
Node 20). Žurnalas - `journalctl -u g-procure` (paleidimas, kvotos rūšis, klaidų tipai). Diegimas: `index.js` ir šablonai į `/var/www/g-procure`,
vienetas į `/etc/systemd/system/`, `systemctl daemon-reload`, `systemctl restart g-procure`. Testai - `testai.html` grupė `testaiDiServerioVienetas1123`.
