# G-Procure

Bendros instrukcijos Claude Code (ir Cowork) visai G-Procure sistemai. Skaitoma kiekvienos sesijos pradžioje, todėl laikoma TRUMPA
(iki 45 000 baitų, sargas `shared/testai.html`).

**Kur kas yra:**
- šis failas - taisyklės visiems;
- `<modulis>/CLAUDE.md` - trumpas to įrankio aprašas: kaip veikia dabar, naudotojo sprendimai, ko nedaryti. Perskaityk prieš keisdamas modulį;
- `docs/istorija/<modulis>.md`, `docs/istorija/shared.md` ir kt. - visa istorija žodis žodin (datos, priežastys, testų rezultatai). Viso failo
  neskaityk - ieškok `grep` pagal datą, funkciją ar temą. Prieš keisdamas bendrą failą, perskaityk jo skyrių `docs/istorija/shared.md` (`## ` antraštė).

**Baigus darbą:** (1) jei pasikeitė, kaip įrankis veikia ar ką naudotojas nusprendė, - PATAISYK (ne pridėk) trumpą aprašą; (2) datuotą įrašą su
priežastimi ir testais pridėk `docs/istorija/` failo gale.

---

## 1. Apie projektą

G-Procure - viešųjų pirkimų skaitmeninių įrankių prototipai EPSO-G grupei. Kiekvienas modulis - savarankiškas įrankis (HTML / JS / CSS, be build
žingsnio) vienam pirkimo ciklo žingsniui. Viskas viename repozitoriume, bendra logika - `shared/`.

- Viešai G-Procure - „prototipai ir idėjos“, ne sistema, platforma, produktas ar naudojamas sprendimas. Nerašyk „atitinka įstatymą“, „sukurta EPSO-G
  grupei“, „operacinė sistema“, „ekosistema“, neišmatuotų skaičių ir siekių. Sakyk, kaip tikrinama: automatiniai testai, vieši CVP IS dokumentai.
- Tai asmeninis Arūno Jurgelaičio projektas, ne oficiali įmonių paslauga.
- Nauja funkcija vertinama taip: ar naudoja bendrą pirkimo kortelę, ar padeda priimti sprendimą ar atlikti veiksmą, ar rezultatas paaiškinamas, ar
  aišku, ką daro žmogus ir ką DI, ar nedubliuoja oficialių sistemų.
- Nesiūlyti (naudotojo sprendimai): sutarties valdymas po sudarymo, terminų žemėlapis ir tikimybinis grafikas. Jungtys su organizacijos sistemomis -
  tik organizacijos sprendimu. Artimiausias prioritetas - LITGRID.

---

## 2. EPSO-G grupė ir teisinis kontekstas (SVARBU - skaityk pirmiausia)

Keturios įmonės su SKIRTINGU teisiniu statusu. Niekada nemaišyk VPĮ ir PĮ taisyklių.

| Įmonė | Statusas | Įstatymas | Direktyva |
|---|---|---|---|
| UAB EPSO-G | Perkančioji organizacija | VPĮ | 2014/24/ES (klasikinė) |
| LITGRID AB | Perkantysis subjektas | PĮ (sektorinis) | 2014/25/ES (sektorinė) |
| AB Amber Grid | Perkantysis subjektas | PĮ (sektorinis) | 2014/25/ES (sektorinė) |
| UAB Energy cells | Perkantysis subjektas | PĮ (sektorinis) | 2014/25/ES (sektorinė) |

- PĮ = Pirkimų, atliekamų vandentvarkos, energetikos, transporto ar pašto paslaugų srities perkančiųjų subjektų įstatymas (kai kur PSĮ - tas pats).
- Daugumos modulių numatytasis kontekstas - LITGRID. Konkretaus pirkimo įstatymą lemia skelbimas ir dokumentai, ne registras.
- Nė viena grupės įmonė nėra centrinės valdžios institucijų sąraše. Priežiūra - VPT.

---

## 3. Moduliai (kanoniniai pavadinimai)

Katalogo vardas yra ir gyvas URL - nepervadink. Tekste ir commit'uose - mažosiomis su brūkšneliu (`pp-protocol: ...`).

| Katalogas | Įrankis |
|---|---|
| `PP-home` | Portalas ir bendri puslapiai (patys puslapiai - svetainės šaknyje) |
| `PP-plan` | Pirkimų planas ir vertės ribos |
| `PP-market-KPI` | Rinkos rodikliai ir kainų indeksavimas |
| `PP-ts` | Techninė specifikacija ir rinkos konsultacija |
| `PP-qual` | Kvalifikacijos reikalavimai |
| `PP-salygos` | Pirkimo sąlygos ir sutarties projektas |
| `PP-cost-benefit` | Pasiūlymų vertinimas, kaštų ir naudos analizė |
| `PP-graphs` | Pirkimo grafikas ir terminai |
| `PP-protocol` | Pirkimo komisijos protokolai ir pranešimai |
| `PP-negotiation` | Pasiūlymų analizė ir derybos |
| `PP-report` | Mažos vertės pirkimo apklausa ir pažyma |
| `PP-sutartys` | Sutarties pakeitimai |
| `PP-carbon` | Anglies pėdsakas ir ESRS duomenys |
| `PP-esg` | NEBEVYSTOMAS (paslėptas 2026-11-28) |
| `PP-tiekejams` | G-Procure Tiekėjams (viešas asistentas) |
| `PP-teise` | Pirkimų teisės stebėsena |

Kiti: `serveris/` (serverio paslaugų kodas ir README), `worker/` (Cloudflare), `k/` (trumpos apklausos nuorodos), `docs/` (aprašai ir planai).
Senų / testinių repo (PP-Test, PP-Durations, qskigali) neįtraukti.

---

## 4. Bendras kodas - `shared/` (vienas tiesos šaltinis)

Kross-modulinė logika gyvena `shared/`, moduliuose NEDUBLIUOJAMA. Išsamiai - `docs/istorija/shared.md` (antraštė `## ` su failo vardu).

| Failas | Kam |
|---|---|
| `thresholds.js` | `GP_THRESHOLDS`: vertės ribos, dalys, CPO, PVM, tik kaina, CBA. Peržiūra kas 2 metus |
| `teises-nuorodos.js` | `GP_TEISE`: visi straipsnių numeriai (PĮ, VPĮ, CK, VPT, ES). Keičiant - ir serverio kopija (6 sk.) |
| `taisykles.js` | `GP_TAISYKLES`: rūšis pagal vertę, būdas ir vertė, terminai, dokumentai |
| `procurement-methods.js` | `GP_METHODS`: pirkimo būdai, pavadinimai, adapteriai moduliams |
| `organizacijos.js` | `GP_ORG`: įmonės, įstatymas, rekvizitai, mažos vertės aprašai. Keičiant - ir serverio kopija |
| `workdays.js` | `GP_WORKDAYS`: darbo dienos, šventės, `siandien()` |
| `trukmes.js` | `GP_TRUKMES`: standartinės trukmės pagal metus |
| `money.js` | `GP_MONEY`: `parseEUR`, `sumaLauke`, `parseSkaicius`, `formatEUR` |
| `eksportas.js` | `GP_EKSPORTAS`: failų vardai |
| `docx-stiliai.js` | `GP_DOCX_STILIAI`: Word stiliai, oficialus dokumentas, brūkšniai, didžiosios |
| `vertinimo-priedas.js` | `GP_VERTINIMO_PRIEDAS`: vertinimo metodikos priedas iš blokų |
| `pirkimo-kortele.js` | `GP_KORTELE`: bendra pirkimo kortelė ir juosta moduliuose |
| `korteles-poveikis.js` | `GP_POVEIKIS`: kortelės pakeitimų poveikis kitiems įrankiams |
| `pirkimo-byla.js`, `schemos/` | `GP_BYLA`: pirkimo bylos JSON ir schema |
| `eforms-susiejimas.js` | `GP_EFORMS`: kortelės laukai ir eForms |
| `mano-pirkimai.js` | „Mano pirkimai“ portale ir darbo stale |
| `vpt-duomenys.js` | `GP_VPT`: CVP IS duomenys (VPT) per serverį, kortelės pasiūlymai |
| `vpt-rinka.js` | `GP_VPT_RINKA`: rinkos duomenys pagal BVPŽ |
| `viesos-sutartys.js` | `GP_VIESOS_SUTARTYS`: viešos sutartys, juridinio asmens statusas |
| `osp-indeksai.js` | `GP_OSP_INDEKSAI`: kainų indeksai (OSP, Eurostat) |
| `cpv-data.js` | BVPŽ žodynas (įkeliama tik prireikus) |
| `nacsaugumo-bvpz.js` | `GP_NACSAUG_BVPZ`: Vyriausybės BVPŽ sąrašas |
| `specialiosios-paslaugos.js` | Socialinės ir kitos specialiosios paslaugos pagal BVPŽ |
| `nzia.js`, `kibernetinis-saugumas.js` | NZIA 25 str. ir kibernetinio saugumo reikalavimai |
| `dokumentai.js` | `GP_DOK`: PDF, DOCX, ODT, XLSX, ZIP skaitymas su vieta citatai |
| `pdf-darbininkas.js` | pdf.js įkėlimas (`getDocument` - tik čia) |
| `skelbimas.js` | `GP_SKELBIMAS`: CVP IS skelbimo atpažinimas |
| `parengtis.js` | `GP_PARENGTIS`: dokumentų paketo patikra |
| `palyginimas.js` | `GP_PALYGINIMAS`: dokumentas prieš standartinę formą |
| `privalomi-elementai.js`, `sutarties-elementai.js` | Privalomi pirkimo dokumentų ir sutarties elementai |
| `proporcingumas.js`, `kvalifikacija.js`, `specialistas.js` | Kvalifikacijos proporcingumas, specialisto atpažinimas |
| `lygiavertiskumas.js` | `GP_LYGIAVERTIS`: lygiavertiškumo kortelė (PP-qual, PP-ts) ir vertinimo lapas (PP-protocol) |
| `garantija.js` | `GP_GARANTIJA`: užtikrinimo patikra, patikros lapas ir laiškas išdavėjui (PP-protocol, PP-sutartys) |
| `nuoseklumas.js`, `kalbu-sutikrinimas.js` | TS, SPS ir sutarties nuoseklumas; LT ir EN, skaičius ir žodžiai |
| `teise-stebesena.js`, `teises-poveikis.js` | Teisės stebėsena ir jos poveikis pirkimams |
| `ai-proxy.js` | `GP_AI_PROXY.uzduotis`: DI per serverį, ribos, klaidos, `taisykJson` |
| `nacsaug-di.js` | `GP_NS_DI`: nacionalinio saugumo užtvara prieš siunčiant į DI |
| `uzkodavimas.js` | `GP_UZKODAVIMAS`: tiekėjai kodais, sumos procentais |
| `di-zymejimas.js` | `GP_DI`: DI turinio žymos ir požymiai (Word, Excel) |
| `di-funkcijos.js` | DI funkcijų ir savarankiškumo lygių registras |
| `busena.js` | `GP_BUSENA`: eiga, klaida su „Bandyti dar kartą“, atšaukimas |
| `pranesimas.js`, `paaiskinimas.js`, `kopija.js` | Trumpi pranešimai; „?“ paaiškinimai; kopijavimas |
| `saugykla.js` | `GP_SAUGYKLA`: saugus localStorage, kitas skirtukas, `json()` |
| `backup.js` | `GP_BACKUP`: atsarginė kopija; naujas raktas - į `ZENKLAI` |
| `sutikimas.js`, `analitika.js` | Slapukų sutikimas; statistika tik sutikus |
| `neissaugotas-darbas.js` | `GP_DARBAS`: įspėjimas uždarant |
| `vedlys.js`, `lauku-busena.js` | Vedlio juosta ir klaidų santrauka; formos laukų būsena ir tikrinimas |
| `ivykiai.js` | `GP_IVYKIAI`: veiksmai vietoj `onclick` (griežta CSP) |
| `prieinamumas.js` | Pavadinimai, klaviatūra, langai, fokusas, diagramos |
| `epso-g.css` | Spalvos, šriftas, dydžių skalė, formų ir fokuso taisyklės |
| `modulio-antraste.css`, `.js` | Modulio antraštė ir skirtukai |
| `dokumento-puslapis.css`, `svetaines-meniu.*` | Informacinių puslapių išdėstymas; portalo meniu |
| `portal-link.js`, `gprocure-info-panel.js` | Grįžimo juosta; informacinė skiltis (pagal numatymą užverta) |
| `lang-detect.js` | `GP_LANG`: pradinė kalba, kanoninė nuoroda |
| `irankiai.js`, `paieska.js`, `pasiulymai.js` | Įrankių sąrašas; svetainės paieška; pasiūlymų forma (Web3Forms) |
| `vendor/`, `bibliotekos.js`, `bibliotekos-atmintis.js`, `/bibliotekos-sw.js` | Bibliotekos svetainėje, jų sąrašas, SBOM, darbas be interneto |
| `sriftai/`, `img/` | Nunito Sans; logotipai, ekrano vaizdai, nuorodos kortelė |
| `testai.html`, `testu-aplinka.js`, `testu-apsauga.js`, `testu-dalys.js` | Bendri testai ir jų pagalbininkai |

---

## 5. Konvencijos

Išsamiai (su priežastimis) - `docs/istorija/konvencijos.md`.

**Tekstas**
- NIEKADA ilgo brūkšnio (U+2014); oficialiuose dokumentuose ir be U+2013. Lietuvių kalba su visomis raidėmis; dvikalbiuose - iškart LT ir EN.
- Natūrali lietuvių kalba, be vertinių: „taikomas įstatymas“ (ne režimas), „įrankis“ (ne modulis), „DI“ (ne AI), „naudoja“ (ne skaito kortelę),
  „G-Procure serveris“ (ne proxy), be pirmojo asmens („nerasta“, ne „neradau“). Įspėjime - faktas, ne vertinimas. PV - numatoma pirkimo vertė.
  DPS - priemonė, ne pirkimo būdas. Pavyzdžiai laukuose - „pvz., ...“.
- Pinigai - EUR be PVM, JAV ir EU formatai (`GP_MONEY`). Datos - darbo dienomis (`GP_WORKDAYS`), „šiandien“ - `GP_WORKDAYS.siandien()`.

**Formos ir siūlymai**
- Siūloma (sistemos ar DI) reikšmė niekada neatrodo kaip žmogaus įvesta: „Siūloma (nepatvirtinta)“ su kilme; tvirtina žmogus. Jokių tylių numatytųjų
  ir tylių praleidimų. Kas aišku iš dokumentų - užpildoma pati, klausiama tik dilemų. Pirminė forma kompaktiška.
- Ilga užuomina - atskira eilute, ne siaurame stulpelyje. Tekstas nekerpamas pagal ženklų skaičių.
- Pirkimo kortelė pildo tik tuščius laukus; esamą kortelę moduliai keičia tik per `pridekVeiksmus`, `irasykGrafika`, `irasykVertinima`,
  `irasykDerybas`.
- Nepavykęs įkėlimas, dalinis rezultatas ar neperskaitytas įrašas NIEKADA nerodomas kaip „duomenų nėra“ ar sėkmė - sakoma priežastis (`GP_BUSENA`).
- Prie DI mygtuko - kas ir kur siunčiama. DI tekstas - su `data-di` ir `GP_DI` (DI akto 50 str.). DI siūlo, sprendžia žmogus.

**Word dokumentai (docx.js)**
- `externalStyles: GP_DOCX_STILIAI.xml(...)`, niekada `styles`. Lentelės: `columnWidths`, `width` ir langeliai DXA, `layout: FIXED`; plotis - iš A4
  paraščių. Kitaip Pages sugadina.
- Oficialūs dokumentai (TS, sąlygos, protokolai, raštai, sutartys): be žalios, antraštės F2F2F2, `ShadingType.CLEAR`, per `GP_DOCX_STILIAI.oficialus`.

**Puslapiai**
- Modulio puslapis: `portal-link.js`, `modulio-antraste.css/.js`, `gprocure-info-panel.js`, `prieinamumas.js`, `sutikimas.js`, `analitika.js`,
  piktograma, Open Graph. Savos antraštės, pranešimų, kopijavimo ar suktukų nekurk.
- Griežta CSP visuose puslapiuose: jokių `onclick=` (naudok `data-veiksmas`); pakeitus įterptą skriptą - `python3 .github/testai/csp.py --rasyk`;
  naujas adresas `fetch` - į CSP ir sargą.
- Bibliotekos - tik iš `shared/vendor/` (su įrašu `bibliotekos.json` ir `sbom.py --rasyk`); išorinių CDN, šriftų, sekimo nėra.
- Nepatikimas tekstas į HTML - tik per `esc()`; į `replace` pakaitalą - funkcija. JSON iš failo ar saugyklos - `GP_SAUGYKLA.json`.
- Reguliariosiose išraiškose be lookbehind; `\b` ir `\w` lietuviškų raidžių nemato - `\p{L}`.
- Dydžių skalė 12 / 13 / 14 / 16 / 18 / 20 / 24 / 32 / 48 px, svoriai 400 / 600 / 700; kontrastas >= 4,5:1 (`*-strong` žetonai).
- Telefone 375 ir 320 px neslenka ir nenukerpa (`minmax(0,1fr)`, lentelė - slenkančiame rėmelyje); naują puslapį ar būseną įrašyk į `TELEFONO_*`
  ir `PRIEINAMUMO_BUSENOS` (`shared/testai.html`). Fokusas po vaizdo perjungimo - `GP_PRIEINAMUMAS.jeiDingo`.
- Puslapis su `sw.js`: naujas ar pakeistas failas - `SAVI` ir nauja `VERSIJA`.
- Naujas localStorage raktas - per `GP_SAUGYKLA`, į `GP_BACKUP.ZENKLAI`; ne būtinas - ir į `GP_SUTIKIMAS.NE_BUTINI`.
- Taisyklė, iš kurios išplaukia teisinė išvada, - `shared/taisykles.js`, su nuoroda iš registro. Naują patikrą pirma išmatuok su tikrais paketais.
- Architektūra be build žingsnio; framework'ų nepridėk.

---

## 6. AI integracija

Išsamiai - `docs/istorija/di-ir-serveris.md`, serverio kodas - `serveris/README.md`. Serverio sandara, prieigos, patikros - tik privačiai:
`/Users/aj/Documents/g-procure-privatu/CLAUDE-serveris.md` (perskaityk PRIEŠ bet kokį serverio darbą; į viešą saugyklą nekopijuok).

- DI - tik per `GP_AI_PROXY.uzduotis(id, duomenys)`; instrukcijos - privačiuose serverio šablonuose, ne moduliuose. Nauja DI funkcija: pirma šablonas
  serveryje (`osascript -l JavaScript sablonu-patikra.js`), tada modulis ir įrašas `shared/di-funkcijos.js`.
- Rakto į HTML niekada; konfidencialių duomenų į išorinį DI nesiųsti; kopijuojamos užklausos - tik užkoduotos.
- Modelis - serverio šablonuose; naują leisk `serveris/di-uzduotys.js` `LEIDZIAMI_MODELIAI` (ir `DEFAULT_MODEL`, PP-ts sąrašas).
- Kūno riba 10 MB: serverio `express.json`, nginx ir `shared/ai-proxy.js` `MAX_BASE64` keičiami kartu. Ribos kliente neapeik.
- Serveryje `require('dotenv').config()` - prieš maršrutų `require`. Klaidų tekstai žmogui - `ai-proxy.js`.
- **Serverio pakeitimai ir diegimas - tik naudotojui kaskart pasakius „taip“.**
- Pakeitus `shared/teises-nuorodos.js` ar `organizacijos.js` - paklausti ir įdiegti serverio kopijas (stebėsena po 6 val. praneša laišku).
- VPT ir kitų institucijų duomenų ieškok pats - į jas nesikreipiame.

---

## 7. Duomenys ir privatumas

Išsamiai - `docs/istorija/duomenys-ir-privatumas.md`.

- Naudotojo duomenys - TIK naršyklėje (localStorage). Suderinamumo nelaužk; keisdamas struktūrą - migracija. Nesukurk saugojimo be poreikio.
- PP-qual, PP-graphs, PP-ts darbo nesaugo; PP-salygos - juodraštis; PP-report - apklausos; PP-sutartys, PP-plan, PP-protocol - savo įrašai.
- Į serverį siunčiama tik aiškiai pasakius: DI užduotys, CVP IS numeriai ir paieška, viešų sutarčių kodai, trumpos apklausos nuorodos (užšifruotos),
  statistika tik sutikus. Pakeitus, ką modulis siunčia, - `privatumas.html`, `slapukai.html`, `ai-valdymas.html` (LT ir EN).
- Prieš stiprindamas privatumo teiginį, patikrink serveryje iš naujo; kitaip rašyk tik tai, kas žinoma.
- Trečiųjų šalių paslaugų, formų ar sekimo be naudotojo sprendimo nepridėk.
- Asmenų duomenų ir vidinių ribų iš dokumentų į saugyklą nerašyk. PP-protocol audito žurnalas localStorage - žinoma rizika, neplėsti.

---

## 8. Darbo eiga

Išsamiai - `docs/istorija/darbo-eiga.md`.

- Keisk tik to modulio failus; bendrą pakeitimą - `shared/`. Commit'as su prefiksu (`pp-qual: ...`), tik konkretūs failai.
- Testai: `python3 .github/testai/paleisk.py [PP-qual ...]`, be argumentų - visi ir saugumo patikra. Commit'ink tik matydamas „kritusių: 0“.
  Naujam testui - bent kelios kodo mutacijos: testas turi jas pagauti. Datos testuose - fiksuotos arba nuo `DABAR`.
- Push į `main` -> GitHub Actions (~30 min.) -> svetainė diegiama tik praėjus testams. Po to patikrink gyvai. Force push draudžiamas.
- Testų puslapiai svetainėje neskelbiami (`_config.yml` `exclude`), kaip ir `docs/istorija/` bei modulių `CLAUDE.md`.
- Stebėsena kas valandą - `.github/stebesena/tikrink.py`; nauja serverio paslauga - ir ten.
- Savaitinė PP-teise užduotis pirmadieniais pati commit'ina: tada duomenų failuose neužfiksuotų pakeitimų nepalik.
- 2027 m. sausio 1 d.: iš PĮ ir VPĮ keičiasi tik vidaus sandorių straipsniai (patikrinta 2026-12-02); priminimai - 2026-12-28 ir 2027-01-04.
- Licencijos ir autorių teisių teiginių nedėti (laukia teisininko); kitų turinį - į `NOTICE.md`.

---

## 9. Teisiniai šaltiniai (kontekstas moduliams)

- Straipsnių numeriai - tik `shared/teises-nuorodos.js`: `GP_TEISE.cit("kvalifikacija", "PI")`. Modulyje numerio nerašyk.
- Nauja nuoroda - tik perskaičius tą dalį e-tar (Lietuvos viešųjų duomenų jungtis) ar EUR-Lex, su data. Nežinai - paklausk, neišgalvok.
- Iki 2026-09-23 šio failo sąraše buvo klaidingų numerių, jie pateko į DI užklausas ir dokumentus. Todėl sargas (`shared/testai.html`) tikrina ir šį
  failą, ir modulių `CLAUDE.md`, ir `docs/istorija/`.
- PĮ subjektams VPĮ norma nurodoma per **PĮ 59 str. 1 d.** (pvz. kvalifikacija - taikant VPĮ 47 str. 1 d.).
- Dažniausi aktai ir punktai žmogui - `docs/istorija/teisiniai-saltiniai.md`. Teismų praktika - tik perskaičius sprendimą.

---

## 10. Ko NIEKADA nedaryti

- NIEKADA nehardcodink ribų, straipsnių, būdų, koeficientų ar užklausos ribos moduliuose - tik `shared/`.
- NIEKADA neapeik serverio ribos kliento gudrybėmis.
- NIEKADA nenaudok ilgo brūkšnio.
- NIEKADA neteik teisinio tikslumo iš atminties.
- NIEKADA nelaužk localStorage suderinamumo.
- NIEKADA nesiųsk konfidencialių duomenų į išorinį DI.
- NIEKADA nemaišyk VPĮ (EPSO-G) ir PĮ (LITGRID, Amber Grid, Energy cells) taisyklių.
- NIEKADA nekeisk serverio be naudotojo „taip“ ir nerašyk grupės iždo užtikrinimo ribos į saugyklą.
