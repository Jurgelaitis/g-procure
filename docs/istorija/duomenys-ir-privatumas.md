# 7. Duomenys ir privatumas - visa istorija

Tai visas duomenų ir privatumo taisyklių aprašas ir sprendimų istorija, kaip ji buvo rašyta (iki 2026-12-02 - viename `CLAUDE.md`). Trumpas dabartinis
aprašas - `CLAUDE.md` 7 sk.. Čia ieškok (`grep`) pagal datą, funkcijos vardą ar temą; viso failo skaityti nereikia. Nauji įrašai - gale, su data.
Senas įrašas gali būti nebegaliojantis: pirmenybė - vėlesniam įrašui ir trumpam aprašui.

## 7. Duomenys ir privatumas

- Vartotojo duomenys saugomi TIK naršyklėje (localStorage) - jokios serverio duomenų bazės.
  Tai sąmoninga duomenų suverenumo nuostata (valstybės kritinė infrastruktūra).
- PP-salygos nuo 2026-10-15 (naudotojo pasiūlymas - pauzė ir tęsimas) darbą saugo juodraštyje šioje naršyklėje (`gprocure.salygos.juodrastis.<id>`:
  atsakymai su būsenomis, tarp jų numatoma vertė ir pirkimo pavadinimas; ne įkelti failai ir ne sugeneruoti dokumentai): automatiškai po naudotojo
  įvesties, niekur nesiunčiama, patenka į atsarginę kopiją (`backup.js` `ZENKLAI`), ištrinama ir atsisiunčiama failu bloke virš žingsnių, aprašyta
  `privatumas.html`. Testai juodraščius kuria tikroje saugykloje (perkrovimui) - testų sukurti šalinami (`GP_TESTU_APSAUGA`, ir `shared/testai.html`).
- Kiti nesaugantys darbo duomenų moduliai (`PP-qual`, `PP-graphs`; PP-salygos - iki 2026-10-15) - rezultatas atsiduria
  tik atsisiųstame dokumente; nuo 2026-09-26 juose išsaugoma tik informacinės skilties būsena (atverta ar
  suskleista, `gprocure.infoPanel.<modulis>`). Išimtis nuo 2026-10-08 (naudotojo sprendimas): PP-salygos sutarties parinkimo
  stebėjimo įrašai `gprocure.sutartys.stebejimas` (ką siūlė sistema ir ką patvirtino žmogus, su pirkimo pavadinimu) - taisyklėms
  tikslinti; atsisiunčiami ir išvalomi bloke „Sutarties projektas“, niekur nesiunčiami. Nuo 2026-10-12 (naudotojo sprendimas) - ir
  nustatymas `gprocure.salygos.nustatymai`: naudotojo paties įvesta vidaus taisyklių riba, nuo kurios sutarties įvykdymo užtikrinimas
  privalomas (vidinė grupės informacija - todėl ji gyvena tik naudotojo naršyklėje ir jo atsarginėje kopijoje, ne saugykloje). Tai irgi tinkama: nesukurk saugojimo be poreikio. Kad darbas nedingtų
  netyčia, uždarant su neatsisiųstais pakeitimais naršyklė paklausia (`shared/neissaugotas-darbas.js`) -
  tai ne saugojimas: niekas neįrašoma ir nesiunčiama.
- Pasiūlymai iš „Kontaktų“ (nuo 2026-11-29, naudotojo užduotis): paspaudus „Siųsti idėją“, tema, įrankis, tekstas, sąsajos kalba ir el. paštas (jei nurodytas) per formų paslaugą Web3Forms siunčiami G-Procure teikėjo darbo el. paštu; G-Procure jų nesaugo, Web3Forms pateikimų įrašai ištrinami po 30 dienų (formos nustatymas) (`privatumas.html` „Pasiūlymai ir pastebėjimai“, 2, 3, 6-8 sk.). Kitos formų ar el. pašto siuntimo paslaugos be naudotojo sprendimo ir privatumo politikos pakeitimo nedėk.
- Elektroninės apklausos (`gprocure.apklausos`, nuo 2026-11-26, PP-report): kvietimai, tiekėjų pasiūlymai (kainos, tiekėjų atstovų vardai ir kontaktai), sprendimai ir žurnalas saugomi tik pirkimo iniciatoriaus naršyklėje ir patenka į atsarginę kopiją; kvietimas ir pasiūlymas keliauja el. paštu tarp iniciatoriaus ir tiekėjo; pasiūlymai G-Procure serverio nepasiekia, o kvietimai nuo 2026-11-27 (naudotojo sprendimas - trumpos nuorodos) paskelbus apklausą saugomi G-Procure serveryje (`/api/k`, `serveris/nuorodos-*.js`) užšifruoti raktu iš nuorodos ID iki pasiūlymų termino + 30 d. (ne ilgiau 200 d.) ir ištrinami nutraukus ar ištrynus apklausą (`privatumas.html` 2, 3, 6, 8 sk.); tiekėjo puslapis `PP-report/pasiulymas.html` nieko nesiunčia ir nesaugo, o kvietimą skaito iš adreso dalies po „#“. Pasiūlymų priėmimo serveryje nekurk be naudotojo sprendimo ir privatumo politikos pakeitimo.
- Pirkimo kortelės (`gprocure.korteles`, nuo 2026-09-26) saugomos tik naršyklėje ir patenka į atsarginę kopiją; nuo 2026-11-14 kartu su kortele - jos pakeitimų istorija ir laukų šaltiniai (buvusios reikšmės, skelbimo citatos ir failų vardai, CVP IS numeriai) ir poveikio peržiūros žymos, niekur nesiunčiami; visą kortelę su jais galima atsisiųsti JSON failu ir įkelti kitoje naršyklėje („Pirkimo byla“, nuo 2026-11-14 - failas sudaromas ir skaitomas naršyklėje, jame ir asmenų vardai bei numatoma vertė; `privatumas.html` tai sako); pakeitimų poveikiui kortelių puslapis ir „Mano pirkimai“ skaito ir pirkimo sąlygų juodraščių aprašus šioje naršyklėje.
  Jas įrašo TIK žmogaus veiksmas: kortelių puslapyje `pirkimu-korteles.html` - „Išsaugoti kortelę“ arba „Perkelti
  pažymėtus“ (iš PP-protocol - PP-protocol įrašai nekeičiami), modulyje ar PP-plan - „Išsaugoti kortelę“ bendrame
  kūrimo lange (nuo 2026-09-26). Esamos kortelės moduliai nekeičia, išskyrus tris žmogaus patvirtinamus veiksmus, kurie keičia tik savo lauką:
  rinkos apžvalgos veiksmai (PP-market-KPI, `pridekVeiksmus`), pirkimo grafikas (PP-graphs, `irasykGrafika`) ir vertinimo metodika
  (Ekonominio naudingumo skaičiuoklė, `irasykVertinima`, nuo 2026-11-13); nesaugantys (PP-qual, PP-graphs, PP-salygos,
  PP-ts) savo darbo ir toliau nesaugo - įrašoma tik kortelė. Kortelėje gali būti asmenų vardai (iniciatorius, organizatorius) -
  kaip ir PP-plan bei PP-protocol įrašuose. Skelbimo PDF kortelių puslapyje skaitomas naršyklėje ir niekur nesiunčiamas
  (pdf.js - iš svetainės); PP-plan įraše įsimenamas tik kortelės id. Paspaudus „Užpildyti iš CVP IS duomenų (VPT)“ (nuo 2026-10-18) į G-Procure
  serverį siunčiamas tik pirkimo numeris (į prieigos žurnalą neįrašomas; `privatumas.html` „CVP IS pirkimo duomenys“); „Mano pirkimai“ darbo stale (`mano-pirkimai.html`, nuo 2026-11-25; iki tol - portale) paspaudus
  „Patikrinti CVP IS duomenis“ - aktyvių kortelių CVP IS numeriai (kortelės nekeičiamos).
- Parengtų dokumentų patikra (nuo 2026-09-27; nuo 2026-10-06 - PP-salygos skirtukas „Tikrinti parengtus dokumentus“) pirkimo dokumentų
  paketą skaito tik naršyklėje: niekur nesiunčia, nieko neišsaugo (sprendimai - tik puslapyje ir atsisiųstoje Word ataskaitoje), DI nenaudoja;
  iš serverio (GitHub Pages) parsisiunčiamas tik atpažintos formos šablonas ir žemėlapis, iš CDN - tik bibliotekos. Generavimo pase (sugeneruotame
  Word faile, skelbiamame CVP IS) - tik šablono kodas, formos maiša, data ir pastraipų maišos, ne atsakymai ir ne numatoma vertė.
- Nieko nesiųsk į serverį be aiškaus pagrindo. Šiandien pagrindai - AI analizė, (nuo 2026-10-16, tik lankytojui sutikus)
  naudojimosi statistika per `shared/analitika.js` (tik žodyno įvykiai, jokių darbo duomenų) ir (nuo 2026-10-18) viešų CVP IS pirkimo duomenų
  užklausa PP-tiekejams (ir paieškos žodžiai bei filtrai, o nuo 2026-11-03 - pirkimo numeris viešiems dokumentams parsisiųsti: ZIP perduodamas srautu, serveryje neišsaugomas), kortelių puslapyje ir „Mano pirkimai“ darbo stale (tik pirkimo numeriai ir tik paspaudus; serveris jos nežurnalizuoja, `privatumas.html` - „CVP IS pirkimo duomenys“). AI
  analizė: `PP-carbon`, `PP-qual`, `PP-salygos` ir `PP-ts` siunčia analizuojamą turinį per
  proxy (taip pat `PP-esg` sankcijų vertinimas, `PP-tiekejams` klausimai, `PP-teise/admin.html` juodraštis ir nuo 2026-10-21 `PP-negotiation` - tik paspaudus „Skaityti su DI“ prie PDF pasiūlymo, kurio įrankis pats neperskaitė).
  PP-qual ir PP-ts pastabos prie mygtukų (2026-09-26) sako tik „siunčiama per G-Procure serverį į Claude API“ -
  be „serveryje nesaugoma“, nes serveris tą dieną iš naujo netikrintas (žr. žemiau). Modulio sąsajoje apie tai pasakyk naudotojui aiškiai (žr. `PP-salygos` įkėlimo juostas:
  2 žingsnyje dokumentų tekstas atsakymų pasiūlymams - tik paspaudus mygtuką; sutarties klausimams (nuo 2026-10-18c, naudotojo sprendimas) - automatiškai, kai rengiamas sutarties projektas ir įkelta dokumentų (be paraiškos); 1 žingsnyje paraiška įkeliama skiltyje „Pirkimo dokumentai“ ir nuo 2026-10-18b, kai aišku, kad tai pirkimo paraiška (nuotrauka, DocLogix PDF ar žmogaus pasirinkta rūšis), siunčiama iškart ją įkėlus - naudotojo sprendimas; kitaip - mygtuku; įkėlimo vieta tai sako; nuo 2026-10-19 abu automatiniai siuntimai - tik naudotojui atsakius „Taip“ į klausimą „Leisti DI skaityti šio pirkimo dokumentus ...?“ (vieną kartą pirkimui; naudotojo sprendimas) ir ne nacionalinio saugumo pirkime).
- Backend'as analizuojamo turinio NESAUGO ir nežurnalizuoja (patikrinta prie šaltinio serveryje, paskutinį kartą - 2026-11-23; eiga ir rezultatai -
  privačiame faile). Tuo remiasi naudotojui rodomi tekstai (pvz. `PP-SALYGOS.html` įkėlimo juostose „nei naršyklėje, nei serveryje nesaugomas“).
  Turinys VIS TIEK keliauja į Claude API - tos grandies nuo naudotojo neslėpk.
- DĖMESIO: backend'as gyvena NE šioje repozitorijoje, tad repo negali pastebėti, jei jis pasikeis - įrašas gali tyliai pasenti. Prieš STIPRINDAMAS
  bet kokį privatumo teiginį naudotojui, patikrink serveryje iš naujo, o ne remkis šiuo įrašu. Jei patikrinti negali - rašyk tik tai, kas tikrai
  žinoma.
- NIEKADA nelaužk localStorage suderinamumo - esami vartotojų duomenys turi išlikti
  po atnaujinimų (jei keiti duomenų struktūrą, pridėk migraciją).
- Kadangi duomenys gyvena tik naršyklėje, išvalyta naršyklė ar naujas kompiuteris reiškia
  prarastą darbą. Tam yra `atsargine-kopija.html` (šaknyje, nuoroda portalo poraštėje):
  visi moduliai vienoje kilmėje dalijasi ta pačia localStorage, tad puslapis išsaugo VISKĄ į
  vieną JSON failą ir atkuria atgal. Logika - `shared/backup.js`.
- Vieša privatumo politika - `privatumas.html` (nuo 2026-10-05; nuo 2026-10-16 - privatumo politika su teisiniais pagrindais ir terminais pagal duomenų rūšį, slapukų sutikimu, gavėjais ir pakeitimų istorija) ir slapukų politika `slapukai.html` (nuo 2026-10-16): vaidmenys (pirkimo vykdytojas - valdytojas, G-Procure teikėjas - tvarkytojas, kai persiunčia į DI, Anthropic - kitas tvarkytojas), kas siunčiama pagal įrankį, paslaugų teikėjai (Anthropic, Hetzner - Falkenšteino duomenų centras FSN1, Vokietija, Cloudflare, GitHub Pages, nuo 2026-10-16 - PostHog: ES debesis, AWS Vokietijoje, PostHog, Inc. - JAV, DPA - ES ir JAV duomenų privatumo sistema ir SCC 2021/914 2 modulis, saugojimas - nemokamo plano 1 metai; Google Fonts - iki 2026-10-16), terminai, perdavimas į JAV - ES standartinės sutarčių sąlygos (2021/914, 2 ir 3 moduliai) Anthropic duomenų tvarkymo priede (įsigaliojo 2025-02-24, pranešimas apie pažeidimą per 48 val.), Anthropic komercinės sąlygos (2025-06-17): kliento turiniu modelių mokyti negalima. Pakeitus paslaugų teikėją ar siunčiamus duomenis - atnaujink jį. Slapukų G-Procure pats nenustato; naudojimosi statistika (nuo 2026-10-16) - tik sutikus, be slapukų ir įrašų naršyklėje, IP neišsaugant, be vietos pagal IP (privatumas.html 4 skyriaus poskyris `#lt-statistika` / `#en-statistics`); neprivalomi naršyklės įrašai - tik pagal `shared/sutikimas.js` sprendimą. Pridedant analitiką, sekimą ar naują trečiosios šalies paslaugą, pirmiau atnaujink abi politikas ir sutikimo kategorijas. PostHog DPA naudotojas pasirašė 2026-10-16 (Organization > Legal documents; šalis - G-Procure teikėjas), 2FA įjungta; šio projekto rakto kitose svetainėse (pvz. jo qskigali projekte) nenaudoti.
- Serverio prieigos instrukcijos, saugumo nustatymai, žurnalų ir atsarginių kopijų detalės ir dar neatlikti saugumo darbai - tik privačiai
  (`~/Documents/g-procure-privatu/`, žr. 6 sk. importą); į viešą saugyklą jų nerašyk (saugumo auditas G-11, 2026-11-23).
- ŽINOMA RIZIKA (ne galutinis sprendimas): `PP-protocol` audito žurnalas saugomas
  localStorage, nors PSĮ 103 str. reikalauja 4 metų saugojimo. Tai pažymėta kaip
  būsima migracija į backend'ą - neplėsk priklausomybės nuo localStorage šiam žurnalui.
