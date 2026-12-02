# 5. Konvencijos - visa istorija

Tai visas konvencijų aprašas ir sprendimų istorija, kaip ji buvo rašyta (iki 2026-12-02 - viename `CLAUDE.md`). Trumpas dabartinis
aprašas - `CLAUDE.md` 5 sk.. Čia ieškok (`grep`) pagal datą, funkcijos vardą ar temą; viso failo skaityti nereikia. Nauji įrašai - gale, su data.
Senas įrašas gali būti nebegaliojantis: pirmenybė - vėlesniam įrašui ir trumpam aprašui.

## 5. Konvencijos

- **Brūkšniai:** NIEKADA nenaudok ilgo brūkšnio „—" (em dash). Naudok paprastą „-".
  Tai galioja ir tekstui, ir generuojamiems dokumentams, ir kodui. Oficialiuose pirkimo dokumentuose (žr. žemiau) nuo 2026-10-02
  ir U+2013 brūkšnys keičiamas „-“, ir formulėje „(toliau - X)“ (naudotojo sprendimas); LITGRID šablonų tekstas nekeičiamas.
- **Kalba:** pagrindinė - lietuvių (su pilnomis diakritikomis: ą č ę ė į š ų ū ž).
  Kur modulis jau dvikalbis - palaikyk LT + EN.
- **DI terminai (2026-10-17, naudotojo užduotis - tekstų redagavimas):** lietuviškame tekste - „DI“ (dirbtinis intelektas), ne „AI“
  (angliškame - „AI“); terminai - pagal DI akto ir BDAR lietuviškus tekstus (EUR-Lex): mokymas (training), pritaikymas (fine-tuning; ne
  „derinimas“ - DI akto „suderinimas“ yra kita sąvoka), automatiškas šališkumas, raštingumas DI srityje, kompiuterio skaitomas,
  sprendimas, grindžiamas tik automatizuotu duomenų tvarkymu, kitas duomenų tvarkytojas (ne „sub-tvarkytojas“). Kalkių nevartok:
  „pagal nutylėjimą“, „užkrauti“, „pilnai“, „atstatyti“ (grąžinti). PP-plan skirtukas „AI centralizavimas“ pervadintas „Centralizavimo galimybės“ (naudotojo pasirinkimas 2026-10-17);
  serverio failai (`worker/tiekejams-proxy.js`, `PP-esg/backend-pp-esg-routes.js`) nekeisti - diegiami ranka; seni PP-salygos
  juodraščiai su „AI vertimas - patikrinkite“ atpažįstami.
- **Vertiniai iš anglų (2026-11-15, naudotojo „Peržiūrėkite ir modulių puslapius dėl vertinių“; po portalo, „Apie G-Procure“ ir „Vizijos“):** visų
  14 modulių ir bendrų failų lietuviškas sąsajos tekstas perrašytas be vertinių (angliškas - nekeistas; laiškų ir LITGRID formų teisinės
  formuluotės - tik kur saugu; išsaugotų pasirinkimų reikšmės nekeistos - KNA `<option value>`). Sąsajoje: „taikomas įstatymas“, ne
  „režimas“ / „teisinis režimas“ (kodo raktai `rezimas` lieka); kortelę įrankiai „naudoja“, ne „skaito“; „įrankis“, ne „modulis“; programa
  nekalba pirmuoju asmeniu („Nerasta“, ne „Neradau“); patikroje - „tai nėra klaida“, ne „viskas gerai“; „G-Procure serveris“ / „tarpinis
  serveris“, ne „proxy“ / „tarpinis taškas“; „poetapis“, ne „sub-etapas“ (PP-graphs); be „duomenų taško“, „padengimo“, „metaduomenų“,
  „pilnosios analizės“. Pervadinti valdikliai (seni pavadinimai šiame faile - istorija): PP-tiekejams jungiklis „Tik tai, ką reikia
  padaryti“ (buvo „Tik reikalaujantys veiksmo“), PP-salygos filtras „Rodyti klausimus:“ (buvo „Rodyti korteles:“), sutarties bloko
  „Tobulinimo įrašai“ (buvo „Stebėjimo įrašai“), PP-teise aktualumo žyma „Gali būti aktualu“ (raktas `galimai` nepakito), PP-protocol
  „Pirkimo rizikos“, „Visų pirkimų audito žurnalas“. Naudotojo sprendimai tą dieną: PV - „Numatoma pirkimo vertė“ (PP-negotiation; ta pati
  sąvoka kaip pirkimui skirtos lėšos; „Plan. įkainis“ - kita sąvoka, nekeistas); PP-graphs etapas „Derinama su institucijomis (CPVA, VPT
  ir kt.)“ - buvo rašybos klaida „CVPA“; DPS - priemonė atrinkti kvalifikuotus tiekėjus, ne pirkimo būdas: PP-protocol pranešimai tiekėjams
  („... pirkimų komisija dinaminei pirkimo sistemai sukurti / pagal dinaminę pirkimo sistemą vykdo ...“, `pnPirkimoBudasLt`), protokolo
  antraštė („Pirkimas vykdomas: kuriant dinaminę pirkimo sistemą.“ / „... pagal dinaminę pirkimo sistemą.“ - `pirkimoBudoEilute`) ir
  1 sprendimas be „... būdu“. Tą pačią dieną - ir informaciniai puslapiai (privatumo ir slapukų politikos, DI valdymas su
  `shared/di-funkcijos.js`, saugumas, „Apie“, atsarginė kopija, slapukų juosta `shared/sutikimas.js`, `shared/backup.js` pavadinimai):
  „tarpinis serveris“ (ne „taškas“), „svetainės talpinimas“ (ne „pateikimas“), „turinio pristatymo tinklai“ (ne „bibliotekų tinklai“),
  „iš anksto nustatyti“ (ne „iš uždaro sąrašo“), „žmogaus vykdoma priežiūra“ (DI akto terminas), „nepagrįstai nedelsiant“ ir BDAR
  22 str. 1 d. formuluotė, DI funkcijų sąraše - dabartiniai mygtukų pavadinimai („Išsami analizė (DI ir taisyklės)“, „Užpildyti laukus
  iš TS (DI)“); slapukų nustatymų nuoroda - „kiekviename puslapyje (portale - poraštėje, įrankiuose - informacinėje skiltyje)“ (buvo
  netiksliai „puslapio apačioje“); privatumo politikos data - atnaujinta 2026-11-15. Tą pačią dieną - ir pirkimų kortelių puslapis
  (`pirkimu-korteles.html`) bei jo bendri failai (`pirkimo-kortele.js`, `korteles-poveikis.js`, `teises-poveikis.js`, `pirkimo-byla.js`,
  `taisykles.js`, `vpt-rinka.js`, `skelbimas.js`, `vpt-duomenys.js`): kortelės laukų pavadinimai pranešimuose, istorijoje ir juostoje
  moduliuose - kaip formoje, kur trumpas pavadinimas buvo dviprasmiškas: „Pirkimo vykdytojas“, „Taikomas įstatymas“ (buvo „Režimas“),
  „Pirkimo pradžios data“, „Pasiūlymų ar paraiškų terminas“, „Tiekėjų patikra“ (buvo „Kas tikrinama“; formoje taip pat), o „Pavadinimas“,
  „Numeris“, „Objektas“, „Vertė“, „Būdas“ - trumpi, kaip iki tol; klaidos be IT žodžių („klasifikatoriuje“, „registre“, „masyvas“,
  „schemos versija“, „teigiama suma“ -> „didesnė už nulį“), be pirmojo asmens („nepriimame“, „ieškosime“, „nevertiname“ -
  beasmeniškai; „nesiūlome“ - paliktas, kaip visame projekte), sakiniai su tariniu („Kortelėje kitaip nei CVP IS“ -> „Šių laukų reikšmės
  kortelėje skiriasi nuo CVP IS“), „su šios kortelės duomenimis“ (ne „su šia kortele“); VPT pastaboje „tarptautinė vertė: taip / ne“
  (buvo angliški true / false - kodo taisymas); vietos pavyzdžiai - „pvz., ...“. Tą pačią dieną - ir tiekėjams skirti puslapiai
  (PP-tiekejams su `asistentas.js`, `klausimai.js`, `zinios.js` (tik kalba, ne teisinė prasmė), `cvpis.js`; viešas EPD įrankis; portalo
  tiekėjų skydelis ir `shared/irankiai.js` `SUPPLY`; `shared/dokumentai.js` pranešimai): be pirmojo asmens („parsisiųsime“, „parodysime“,
  „palyginome“, „neradome“ - beasmeniškai), „VPT CVP IS duomenys“ (ne „VPT CVP IS API“), „Reikia paklausti pirkimo vykdytojo“ (ne
  „patikslinti CVP IS“), „DI paslaugos teikėjas (Anthropic)“ (įrankyje tiekėjams „DI tiekėjas“ dviprasmiškas), „G-Procure organizacijų
  sąrašas“ (ne „registras“), „Pasiūlymo galiojimo užtikrinimas“ (kontrolinio sąrašo punktas ir pavyzdys), „Kaip įrodyti, kad tiekėjas
  turi ...“ (buvo „įrodyti reikalavimą“), „visuotinio atšilimo potencialo (GWP)“, failų skaitymo pranešimai be IT žodžių („ZIP bombos“,
  „nesaugus kelias“, „grynas tekstas“); privatumo skiltyje serverio patikros data - 2026-11-09. Tą pačią dieną - antra „Apie G-Procure“ ir
  `shared/irankiai.js` peržiūra pagal šias taisykles: „Taikomi įstatymai“ (buvo „Teisinis kontekstas“), „Kaip naudotis“ (buvo „Kaip veikia“),
  „Įrankiai pirmiausia pritaikyti LITGRID AB pirkimams (PĮ)“ (buvo „Numatytasis kontekstas“), „Rinkos apžvalgos veiksmai“ schemoje,
  „septynių LITGRID sutarčių rūšių“ (ne „šeimų“), „į DI paslaugą Claude (Anthropic)“ (ne „Claude API“), „paleidžiama“ po kiekybinio
  junginio; PP-market-KPI aprašas portale ir „Apie“ - „kokias sąlygas numatyti sutartyje“. Nekeista: įrankių pačių terminai („Diagnozė“,
  „Sutartiniai veiksmai“, „faktorių biblioteka“, „GHG protokolas“ - keisti tik kartu su įrankiu). Būklės pareiškimas (naudotojo pritarimu
  2026-11-15, abiejuose puslapiuose ir „Vizijos“ poraštėje): „Prototipai (Jie) tikrinami automatiniais testais ir su viešais CVP IS
  dokumentais, tačiau įmonėje neįdiegti.“ (buvo „Prototipų logika tikrinama ..., tačiau tai nėra įmonėje įdiegtas sprendimas.“), portalo
  aprašuose - „asmeninis ... projektas, įmonėje neįdiegtas“. Tą pačią dieną - antra „Vizijos“ (`kryptis.html`) peržiūra: „vertė“ verslo prasme -> „nauda“ (pinigų sumos prasme ji pirkimų specialistui dviprasmė: „Nauda po sutarties sudarymo“, „Nauda per visą pirkimo ciklą“, „Daugiausia papildomos naudos“), „autonomija“ -> „DI savarankiškumas“, „signalai“ -> „įspėjimai“, „Atspirtis šiandien“ -> „Nuo ko pradedama šiandien“, „Krizinis režimas“ -> „Pasirengimas krizei“, „persidengiantys pirkimai“ -> „tuo pačiu metu vykdomi“, „schema“ -> „sandara“, rodikliai be esamojo laiko („trumpesnis“, „daugiau“), skyrių antraštės beasmenės („Ko sąmoningai nekuriama“, „Kaip būtų galima matuoti pažangą“), „ne jau veikiančios funkcijos“. Strategijos sąvoka „vertė po sutarties“ šiame faile ir naudotojo dokumentuose lieka. Tą pačią dieną (naudotojo pastaba: vertinių peržiūros neskaidyti po puslapį ir kiekvieno netvirtinti - imama visa apimtis) - likę puslapiai vienu darbu: DI valdymas („registras“ -> „teisės nuorodų sąrašas“, „atitiktis DI aktui ir BDAR“, L3 - „ateities kryptis, šiandien G-Procure tokių veiksmų neatlieka“), privatumo ir slapukų politikos bei saugumo puslapis (BDAR 7 str. 3 d. - „Sutikimo atšaukimas nedaro poveikio iki atšaukimo atlikto duomenų tvarkymo teisėtumui“, „iš anksto nustatyti įvykiai“, „vienos dienos lankytojo kodas“, „slapukų neįrašo“, „tobulinimo įrašai“, „Individualioms įmonėms, mažosioms bendrijoms, ūkininkams ir individualią veiklą vykdantiems asmenims“ (ne „fizinio asmens įmonėms“ - ir PP-esg), „Sprendimą priėmėte ..., jis galioja iki ...“), portalas ir paieška (poraštėse ir informacinėje skiltyje - „Privatumo politika“, „Slapukų politika“, kaip puslapių pavadinimai; paieškos grupė „Užduotys“ - „darbai“ pirkimų specialistui yra objekto rūšis; „Rasta: ...“; „Mano pirkimai“ - „Dokumentų patikra“ (buvo „Parengtis skelbti“), „Užbaigtų ar archyvuotų pirkimų: N“, „teisės pokyčių sąrašas“, ne „registras“), BVPŽ paieška ir atsarginė kopija. Gramatika: „nieko nesiunčiama / nesaugoma / neįrašoma“, ne „niekas nesiunčiama“ (beasmenė forma su neiginiu - kilmininkas); kortelių skaičius - „ne daugiau kaip 25 kortelės“. Ir visų įrankių tikslinė paieška pagal šias taisykles: sąsajoje „modulis“ -> „įrankis“ (ir Word dokumentų tekste, PP-qual poraštė - įrankio pavadinimas „Kvalifikaciniai reikalavimai“, „modulio rekomendacija / orientyras / priminimas“ -> „G-Procure rekomendacija“, „įrankio orientyras“; kodo identifikatoriai, standarto „A1-A3 moduliai“ ir gaminių „baterijų moduliai“ nekeisti), pirmasis asmuo („neradome“, „nerodome“, „pasiūlysime“ -> „nerasta“, „nerodoma“, „bus pasiūlyta“), IT žodžiai („API nustatymai“ -> „Nustatymai“, „API klaida“ -> „DI užklausos klaida“, „teigiama“ -> „didesnė už nulį“, „grąžino“ -> „pateikė“, „schema“ -> „forma“ / „sandara“, „registras“ programos sąrašo prasme -> „G-Procure priedų / šablonų / teisės nuorodų sąrašas“, „klasifikatorius“ -> „sąrašas“), „pvz., ...“ su kableliu visur (ir PP-salygos laukų pavyzdžiuose - testas `^pvz\., `). Naujas sąsajos tekstas - iškart natūralia lietuvių
  kalba (žr. ir „DI terminai“).
- **Pinigai:** numatytai EUR be PVM. Importuojant priimk JAV ir EU formatus
  (14,900.00 ir 14.900,00).
- **Datos:** skaičiuok darbo dienomis per `shared/workdays.js`, ne kalendorinėmis. „Šiandien“ - `GP_WORKDAYS.siandien()`, ne
  `new Date().toISOString()` (UTC - naktį vakarykštė data). Failo vardas - `GP_EKSPORTAS.failoVardas()` (numeris, dokumentas, data).
- **Word (.docx) stiliai:** kiekvienas `new Document({...})` PRIVALO gauti
  `externalStyles: GP_DOCX_STILIAI.xml({ font, size, stiliai })` ir NETURI naudoti `styles`
  parinkties - biblioteka jas ignoruoja kartu (laimi `externalStyles`). Savus pastraipų stilius
  (Heading1 ir pan.) paduok per `stiliai` sąrašą. Be šito Pages praranda lygiuotę ir tarpus, o
  Word ir sistemos peržiūra to nerodo, todėl defektas pastebimas tik naudotojo ekrane.
  Naudoja: `PP-qual`, `PP-report`, `PP-carbon`, `PP-cost-benefit`, `PP-protocol`, `PP-ts`.
- **Word (.docx) lentelės:** VISADA duok `columnWidths` realiais DXA, `width` DXA,
  `layout: FIXED` ir kiekvienai celei DXA plotį. Be `columnWidths` docx.js įrašo
  `gridCol w="100"`, ir Pages stulpelius suspaudžia iki vienos raidės (Word tai paslepia
  persiskaičiuodamas pats, todėl defektas pastebimas tik Pages). Naudingą plotį skaičiuok
  iš tų pačių konstantų, kurios įrašomos į `pgSz` / `pgMar`, o paskutinį stulpelį pakoreguok,
  kad suma sutaptų. Įdėtinei lentelei atimk celės vidines paraštes (2 × cell margin).
  Pavyzdžiai: `PP-qual` (699ba8c), `PP-cost-benefit`, `PP-report`, `PP-ts`, `PP-protocol`.
- **Oficialūs pirkimo dokumentai (2026-10-02, naudotojo taisyklė):** TS, pirkimo sąlygose, protokoluose, pranešimuose tiekėjams
  ir sutartyse JOKIOS žalios: tekstas ir antraštės juodi ar grafito (antraštės išskiriamos tik dydžiu ir pusjuodžiu), lentelės
  antraštės eilutė - šviesiai pilka (F2F2F2) su juodu tekstu, ne tamsi su baltu; fonai - tik `ShadingType.CLEAR` su fill (SOLID Word
  piešia rašto spalva); be U+2013 ir U+2014 brūkšnių. Tik per `shared/docx-stiliai.js` (`oficialus(D)`, `fonas()`, `OFICIALUS`,
  `xml({ oficialus: true })`) - savų spalvų konstantų moduliuose nerašyk. Modulio sąsajos spalvos nesikeičia; vidinės ataskaitos
  (pvz. PP-ts TS patikros ataskaita) - ne pirkimo dokumentai (naudotojo sprendimas: lieka kaip yra). Tikrinama sugeneruotu Word
  failu (`word/*.xml`): PP-ts ir PP-protocol testai, `shared/testai.html`.
- **Skirtukų piktograma (2026-11-05, naudotojo pastaba: vienų modulių skirtukuose G raidė, kitų - naršyklės gaublys):** svetainės šaknyje `favicon.svg` (EPSO-G G raidė ant smaragdo plytelės #00A072 -> #007554, suapvalinti kampai), `favicon.ico` (32 px, ir naršyklės automatinei `/favicon.ico` užklausai) ir `apple-touch-icon.png` (180 px, be suapvalinimo - iOS apvalina pats). KIEKVIENAS puslapis `<head>` dalyje po `<title>` turi tas pačias tris nuorodas tokia tvarka: `<link rel="icon" href="[../]favicon.ico" sizes="32x32">`, `<link rel="icon" href="[../]favicon.svg" type="image/svg+xml">`, `<link rel="apple-touch-icon" href="[../]apple-touch-icon.png">` (santykinis kelias, kad veiktų ir atvėrus failą); įterptų `data:` piktogramų nedėk. SVG - XML, todėl komentare dviejų brūkšnelių iš eilės negali būti. Keičiant piktogramą - visi trys failai kartu (PNG ir ICO piešiami iš SVG headless Chrome). Sargas - `shared/testai.html` testas „Skirtukų piktograma“ (naują puslapį jis randa per `TELEFONO_PUSLAPIAI`). Nuorodos peržiūra (2026-11-09): kiekvienas viešas puslapis turi Open Graph bloką su `shared/img/og-kortele.png` (žr. 4 sk.) - be jo Outlook ir Teams rodo pilką ženklą.
- **Formos laukai (2026-11-05, naudotojo sprendimas po PP-ts pastabos):** pavyzdys (`placeholder`) - „pvz., ...“, NIEKADA ne vien skaičius, suma ar data („0.00“ sumos lauke atrodė kaip įrašyta suma; iki tol 37 tokie laukai 8 puslapiuose; sargas `shared/testai.html`); pasviruoju - visur (`shared/epso-g.css`). Ilgai pildymo formai (vedlys, pažyma, kortelės forma, redagavimo langas) - konteineriui klasė `gp-pildoma` (nuo 2026-11-06 ji įjungia ir tikrinimą pildant: skaičiai, ribos, privalomi, datos su darbo dienomis) ir `shared/lauku-busena.js` (žr. 4 sk.): užpildytas laukas žalsvas, tuščias baltas. Skaičių lentelėms, paieškai ir filtrams - ne, PP-salygos 2 žingsniui - ne (ten žalia reiškia „Patvirtinta“). Naujas įjungtas konteineris - į `LAUKU_FORMOS`.
- **Kelias atgal:** KIEKVIENAS modulio puslapis prijungia `shared/portal-link.js` (viena eilutė po
  `<body>`). Be jo žmogus, atėjęs iš paieškos ar kolegos nuorodos, lieka viename įrankyje ir nemato,
  kad tai sistema. Savo „į portalą" mygtuko moduliui nereikia - būtų dvi tos pačios nuorodos.
- **Antraštė:** KIEKVIENAS modulio puslapis naudoja `shared/modulio-antraste.css` (žr. 4 sk.): pavadinimas,
  kalba, veiksmai ir skirtukai visur toje pačioje vietoje. Savos antraštės, monogramos ar ženklo nekurk,
  aprašymą ir įžangą dėk į turinį. Antraštės kraštai = turinio kraštai: savo turinio plotį ir paraštes nurodyk `--antraste-plotis` /
  `--antraste-paraste` (ne `.header-inner{max-width:...}`), įvadų ir pastabų tekstui `max-width` nedėk (centruotam trumpam - galima). Po `</header>` - `shared/modulio-antraste.js`: virš 900 px antraštė vienos eilutės visais pločiais,
  su būsenos žymomis, vardu ir kalba (testai tikrina 904-1920 px); naujas antraštės mygtukas - su `<svg>` ikona ir tekstu `<span>`,
  antraeilis - `--ikona`, kintamos žymos ilgiausias tekstas - į `ANTRASTES_ZYMOS`.
- **Formos laukai ir siūlomos reikšmės (2026-10-04, naudotojo principai):** sistemos ar AI siūloma reikšmė NIEKADA neatrodo kaip
  žmogaus įvesta - būsena „Siūloma (nepatvirtinta)“ su kilme, „Patvirtinta“ - tik žmogaus veiksmu; jokių tylių numatytųjų („Taip / Ne“ be
  pagrindo - privalomas atsakymas) ir tylių praleidimų (kas pašalinama ar pakeičiama - peržiūroje ir patikroje); kiekvienas laukas - matomas
  klausimas, susietas pavadinimas, užuomina ir „?“ (`shared/paaiskinimas.js`), „pvz., ...“ - tik pilkas pavyzdys; tekstai nekerpami simbolių
  skaičiumi (sutraukti - tik žodžio riboje su „Rodyti viską“). Pavyzdys - PP-salygos 2 žingsnis (`PP-salygos/laukai.js`).
- **Būsenos ir saugykla (Q3, 2026-09-26):** ilgas veiksmas, AI užklausa, klaida, tuščias ir nežinomas rezultatas -
  tik per `shared/busena.js`; AI veiksmas turi „Atšaukti“ (signalas į `GP_AI_PROXY.uzduotis`), klaida - priežastį ir
  „Bandyti dar kartą“. localStorage - tik per `shared/saugykla.js`. Nepavykęs įkėlimas, dalinis rezultatas ar
  neperskaitytas įrašas NIEKADA nerodomas kaip „duomenų nėra“, „0“ ar „sugeneruota“ - sakoma, ko trūksta ir kodėl.
  Prie mygtuko, kuris siunčia į AI, pasakyk, KAS siunčiama (`.cite-ai` PP-qual ir PP-ts). Trumpas patvirtinimas ar klaida („Išsaugota“) -
  tik `shared/pranesimas.js` (`GP_PRANESIMAS.rodyk`, nuo 2026-09-28): savų toast kopijų nerašyk. Modulis, kuris įrašo VISĄ atmintyje
  laikomą būseną, skaito ir rašo su `kitasSkirtukas` (kitaip antras skirtukas tyliai perrašo pirmojo pakeitimus).
- **Pirkimo kortelė (A1, 2026-09-26, bandomoji):** pirkimo duomenys (pavadinimas, vertė, būdas, vykdytojas,
  režimas, dalys, terminai) moduliui ateina iš `shared/pirkimo-kortele.js` per `GP_KORTELE.mount({ laukai })`.
  Kortelė pildo tik tuščius (ar numatytuosius) laukus, kitokius parodo ir keičia tik paspaudus „Taikyti“ - ranka
  įvesta reikšmė niekada neperrašoma tyliai. Modulis esamos kortelės nekeičia (ji keičiama `pirkimu-korteles.html`
  naujame skirtuke; duomenys - `postMessage`, ne adresu; išimtys - tik per kortelės funkcijas `pridekVeiksmus`, `irasykGrafika` ir
  `irasykVertinima`, kiekviena keičia tik savo lauką ir tik žmogui patvirtinus - naujos tokios vietos be naudotojo sprendimo nekurk), o naują nuo 2026-09-26 galima sukurti čia pat - tik per
  bendrą langą `GP_KORTELE.kurkLange` ir tik žmogui paspaudus „Išsaugoti kortelę“; savo darbo nesaugantis modulis
  ir toliau jo nesaugo. Vykdytojai -
  `shared/organizacijos.js`, būdai - `GP_METHODS` id; modulio žodyną verčia jo `i` / `is`. Jungiant naują modulį -
  juosta prieš `GP_DARBAS`, testai su `?saugykla=testine`. Kortelės šaltiniai (A2): CVP IS skelbimo PDF (atpažinimas -
  tik pasiūlymai su citata, patvirtina žmogus) ir PP-plan eilutė; darbo stalas portale (U1) atveria įrankius su `?kortele=`.
  Nuo 2026-09-26 (A1 2 etapas) kortelę skaito aštuoni moduliai, nuo 2026-10-06 - ir PP-market-KPI (devyni; žr. 3 sk.; „Apie G-Procure“ skaičius tikrinamas pagal kodą - `shared/testai.html`). Taisyklės jungiant: `i()` grąžina reikšmę,
  kurią gauna `dek()` (antrą kartą nevertinti - taip PP-negotiation būdas buvo įrašomas tuščias); ko modulis negali
  įrašyti - `neimanoma` su priežastimi; kai modulyje gali būti kitas pirkimas - `klaustiKitoPirkimo`; įkeltas žmogaus
  darbas (juodraštis, projektas) - `skirtumai(true)`, išvalytas ar naujas - `atsiek()`; kur modulis turi automatinį
  saugojimą, kortelės reikšmės įrašomos taip, kad jo neįjungtų, jei saugoma dar neatverta ankstesnė būsena (KNA).
- **Taisyklės ir parengtis (A3, A4, 2026-09-27):** taisyklė, kuri iš vertės, būdo ar datų išveda teisinę išvadą (rūšis,
  tinkamas būdas, trumpiausias terminas, privalomi dokumentai), gyvena `shared/taisykles.js`, ne modulyje; skaičiai - iš
  `thresholds.js` ar variklio lentelės, perskaitytos e-tar kartu su `GP_TEISE` įrašu, o išvada visada rodo nuorodą.
  Neaišku (pvz., ar registre nesanti organizacija centrinės valdžios sąraše) - klausiama, ne spėjama. Dokumentų paketo patikra -
  `shared/parengtis.js` (tik taisyklės, failai lieka naršyklėje), palyginimas su standartine forma - `shared/palyginimas.js`; abu rodo PP-salygos
  skirtukas „Tikrinti parengtus dokumentus“ (nuo 2026-10-06). Naują patikrą pirmiausia išmatuok su tikrais paketais.
- **Telefonas (U4, 2026-09-27; 320 px - nuo 2026-09-29):** kiekvienas puslapis 375 px ir 320 px (WCAG 1.4.10 - 1280 px su 400 %
  masteliu; 360 px - dažnas Android plotis) pločiu neslenka horizontaliai - pradinė būsena, skirtukai ir
  pagrindinės būsenos (vedlio žingsniai, atverta forma, sugeneruotas grafikas); tikrina `shared/testai.html` grupė „Telefonas 375 ir 320 px“
  (`TELEFONO_PUSLAPIAI`, `TELEFONO_BUSENOS` - naują puslapį, skirtuką ar būseną įrašyk ten). Iki tol slinko šeši puslapiai (375 px),
  o 320-360 px - dar 22 būsenos devyniuose puslapiuose (2026-09-29). Tikrinama ir NUKIRPTAS turinys (`telefonoMatuok`): `overflow:hidden`
  telefone paslepia dalį turinio, o puslapis neslenka - taip buvo PP-market-KPI ribų lentelė, PP-report 1 priedo skyriai (iki 288 px),
  PP-protocol vedlys ir A3-A5 formų lentelės, informacinės skilties „Suskleisti“; ir būsenos SU DUOMENIMIS (`PRIEINAMUMO_BUSENOS` - PP-plan
  su pavyzdžiais 375 px buvo 401 px, planšetėje 640-720 px - +60 px). Lentelę kortelėje su `overflow:hidden` dėk į slenkantį rėmelį (`overflow-x:auto`);
  jei rėmelis - pati lentelė (`display:block`), duok ir `width:fit-content; max-width:100%`, kitaip plati vieta lieka tuščia.
  Matavimo rėmeliuose slinkties juosta klasikinė, 17 px (`klasikineJuosta()`, nuo 2026-10-02): Mac'e ji permatoma ir vietos neužima, o Windows
  ir GitHub Actions (Linux) - 15-17 px, tad 320 px puslapiui lieka ~303 px. Pirmas GitHub paleidimas taip rado PP-qual ir PP-protocol 320 px,
  PP-market-KPI kategorijos kortelę, KNA svorių lentelę ir PP-plan juostas 1000 px, kurių Mac'e testai nematė - palik atsargą ir Windows juostai.
  Priežastys ir taisymas: tinklelio stulpelis `1fr` plečiasi iki ilgiausio sąrašo pasirinkimo ir diagramos drobės pločio - rašyk
  `minmax(0,1fr)` (ir `minmax(min(280px,100%),1fr)`, ne `minmax(280px,1fr)`), fiksuotam minimumui - `min(300px,100%)`, laukams
  `max-width:100%; min-width:0`, drobei - `canvas{max-width:100%}` (dar nenupiešta drobė - 300 px); lentelės slenka savo rėmelyje
  (`overflow-x:auto`) arba ilgas žodis lūžta (`overflow-wrap:anywhere` - raktai, nuorodos), ne visas puslapis; mygtukų eilės ir
  kortelių antraštės telefone lūžta (`flex-wrap`), siaurame ekrane ir mygtuko tekstas (`white-space:normal` - taisyklė PO `.btn`
  apibrėžimo); paslėptas (`opacity:0`) iššokantis paaiškinimas vis tiek plečia puslapį - slėpk `display:none`.
- **Prieinamumas (U4, 2026-09-27):** tekstas >= 4,5:1 (dideliam - 3:1): pritildytam, žaliam, raudonam ir geltonam tekstui - tik
  `*-strong` žetonai (`epso-g.css`), brandbook tonai - fonams, linijoms, ikonoms; ant TAMSAUS fono atvirkščiai - šviesūs tonai
  (graphite-30, emerald-50, `--color-error-light`), tamsinti ten nevalia; baltas tekstas - tik ant tamsaus fono (ne ant
  smaragdo, žydros, geltonos, raudonos); spalvotame langelyje teksto spalvą rinkis pagal tikrą foną (PP-plan `tekstasAntFono()`).
  Kiekvienas valdiklis turi pavadinimą: `<label for>` arba apgaubianti `<label>`, laukui be matomos etiketės ir mygtukui tik su ženklu -
  `aria-label`; spaudžiamas elementas - `<button>` (kitus sutvarko `shared/prieinamumas.js`); sutraukiama antraštė - `aria-expanded`;
  modalinio lango fonas - `data-gp-langas` (naują langą įrašyk ir į `LANGU_ATVEJAI`), jo uždarymo mygtukas - su pavadinimu;
  `outline:none` - tik taisyklėje, kuri duoda kitą fokuso žymę (rėmelis ar `box-shadow`; didelio kontrasto režime šešėlis nerodomas - ten rėmelį duoda `epso-g.css`). Word eksporto HTML (PP-ts) CSS kintamųjų
  nemato - ten spalvos reikšmėmis. Tikrina `shared/testai.html` grupė „Prieinamumas (U4)“ (naują puslapį, skirtuką ar būseną su
  duomenimis įrašyk į `TELEFONO_PUSLAPIAI` / `TELEFONO_BUSENOS` / `PRIEINAMUMO_BUSENOS`). Iki tol: 267 teksto vietos žemiau ribos,
  354 laukai be pavadinimo, 116 elementų be klaviatūros.
- **Nepatikimi duomenys į HTML (2026-09-28):** saugomi tekstai (juos gali atnešti kopijos failas, importas ar kortelė iš CVP IS
  skelbimo), įkelto failo vardas ir turinys, AI ir išorinių API atsakymai - į `innerHTML` tik per modulio ekranavimo funkciją,
  į `onclick` argumentą - JSON eilute (PP-protocol `jsa()`). Tikrinta zondais izoliuotame profilyje (žymeklis `<img onerror>` visuose
  saugyklos, AI ir API tekstuose, visi testų rinkiniai ir failų laukai): rasta ir ištaisyta PP-protocol, PP-plan importas ir
  atsarginės kopijos puslapis; kiti moduliai švarūs.
  Tokį tekstą į `String.replace` pakaitalą - tik funkcija (`() => tekstas`), ne eilutė: „$&“, „$'“, „$$“ eilutėje yra šablonai
  (iki 2026-09-28 taip buvo iškraipomi PP-protocol pranešimų lentelės langeliai, skelbimo pastabos, dalių pavadinimai, tiekėjų vardai ir PP-tiekejams organizacijos pavadinimas AI užklausoje).
- **Bibliotekos - tik iš svetainės (2026-10-16; iki tol nuo 2026-09-28 - CDN su SRI):** kiekviena programų biblioteka - `shared/vendor/<vardas>-<versija>/`
  su licencija ir įrašu `shared/vendor/bibliotekos.json` (žr. 4 sk.); išorinių `<script src>`, stilių ir bibliotekų CDN adresų kode nėra (sargas `shared/testai.html`;
  išimtis - Cloudflare Turnstile: Cloudflare reikalauja jį krauti iš jų adreso, kopija neveiktų). Dinaminiai įkėlikliai - irgi tik vietiniai adresai; pdf.js darbininkas - tik per
  `shared/pdf-darbininkas.js`. Kitos kilmės failas vykdytų kodą g-procure.com kilmėje, kur pasiekiami visų modulių duomenys, ir gautų lankytojo IP - todėl CDN nebenaudojamas.
  Biblioteka gali ir neįsikelti (nėra ryšio, o ji dar neišsaugota): veiksmas ar skaitytuvas tada sako priežastį per `shared/bibliotekos.js`, diagrama - paaiškinimą vietoje.
  Žinomos bibliotekų spragos (nuo 2026-10-06): CI paleidžia `.github/testai/saugumas.py` - nuo 2026-10-16 bibliotekų versijas ima iš `bibliotekos.json` (ir tikrina kiekvieno failo sha384,
  failas `vendor/` kataloge be įrašo - klaida; jei kur nors vėl atsirastų CDN adresas, jo versija irgi surenkama) ir tikrina OSV (api.osv.dev, npm); rasta spraga be pagrįstos išimties
  (`.github/testai/saugumas-isimtys.json`: priežastis ir peržiūros data) stabdo, OSV nepasiekiamas - irgi (nepatikrinta nėra „spragų nėra“).
  Pirma atnaujink biblioteką, išimtis - tik kai spraga modulio naudojimo neliečia (pvz. SheetJS - npm registre naujesnės nėra, todėl OSV pataisos nežino;
  pdf.js 3.11.174 išimtis panaikinta 2026-11-24 - atnaujinta į 6.5.438). SheetJS - tik 0.20.2 ar naujesnė (iš cdn.sheetjs.com; cdnjs turi tik 0.18.5 su dviem spragomis).
  Bibliotekų kilmė ir SBOM (nuo 2026-11-24, G-17): kiekvienas `shared/vendor/` failas - oficialaus paketo failo kopija baitas į baitą (`bibliotekos.json` `paketo_failai`, tikrina
  `.github/testai/sbom.py --kilme`), SBOM `shared/sbom.cdx.json` - pagal sąrašą; savų bibliotekų kopijų (minifikuotų, įterptų į puslapį) nedėk.
- **CSP (2026-10-06):** kiekvienas puslapis iškart po `<meta charset>` turi `<meta http-equiv="Content-Security-Policy">`: `object-src 'none'; base-uri 'self';
  connect-src 'self' https://api.g-procure.com https://eu.i.posthog.com data: blob:` (PostHog ES - nuo 2026-10-16 ir tik puslapiuose, kurie jungia `shared/analitika.js`; vidiniai įrankiai be jo - be šio adreso, sargas tikrina; iki 2026-10-16 - ir `https://cdnjs.cloudflare.com` pdf.js darbininkui; + EPD - `epd-api.g-procure.com` ir Turnstile, PP-tiekejams - Turnstile,
  PP-market-KPI - `osp-rs.stat.gov.lt`, `ec.europa.eu`, `data-api.ecb.europa.eu` (nuo 2026-11-19), PP-sutartys - `osp-rs.stat.gov.lt` ir (nuo 2026-11-30, Eurostat) `ec.europa.eu`, „Kontaktai“ (`G-Procure_About.html`) - `api.web3forms.com` (nuo 2026-11-29, pasiūlymų forma), PP-ts `https:` - iki 2026-11-24, kai pašalintas niekada neveikęs nuorodos laukas). Modulis, kuris pradeda kreiptis į naują adresą
  (`fetch`), - įrašo jį į savo CSP ir į sargo sąrašą `shared/testai.html`; testų paleidiklis krenta, jei vykdant testus CSP ką nors užblokuoja (Chrome
  pranešimas „Content Security Policy“ bet kuriame rėmelyje). Nuo 2026-11-24 (saugumo auditas G-09, pirmas etapas) prieš `object-src` - `default-src 'self';
  script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; worker-src 'self' blob:; frame-src 'self';
  form-action 'none';` (EPD ir PP-tiekejams - `script-src` ir `frame-src` dar `https://challenges.cloudflare.com`, Turnstile): išoriniai skriptai, paveikslėliai, rėmeliai ir
  formų siuntimas - tik iš svetainės (duomenų išnešimas per paveikslėlį ar formą užblokuotas); `'unsafe-inline'` - dėl įterptų skriptų ir `onclick`, `'unsafe-eval'` - testai kviečia
  `W.eval` modulio rėmelyje. Naujam išteklių šaltiniui - ir CSP, ir sargas. ANTRAS ETAPAS (nuo 2026-11-24): puslapiai be įterptų įvykių atributų - be `'unsafe-inline'` ir
  `'unsafe-eval'` (`script-src 'self'` ir kiekvieno įterpto skripto `'sha256-…'` maiša; 19 puslapių: portalas, „Apie“, „Vizija“, informaciniai, kortelių puslapis,
  skaičiuoklė, PP-teise, PP-home nukreipimai; tą pačią dieną `onclick` pakeitus `data-veiksmas` (`shared/ivykiai.js`) - ir BVPŽ paieška, EPD, PP-negotiation, kartografas, rinkos apžvalgos prototipas, PP-graphs ir PP-market-KPI; 2026-11-25 - ir KNA, PP-carbon, PP-tiekejams, PP-plan, PP-qual, PP-esg, 2026-11-26 - PP-salygos, PP-ts, PP-report ir PP-protocol: nuo 2026-11-26 VISI 37 svetainės puslapiai su CSP - griežti - sargo sąrašas `GRIEZTI`). Pakeitus įterptą skriptą griežtame puslapyje - `python3 .github/testai/csp.py --rasyk`
  (kitaip skriptas neveiks, o testai, CSP sargas ir `saugumas.py` krenta). Griežtame puslapyje `onclick=` ir kitų `on*=` atributų nedėk (ir JS šablonuose) - tik
  `addEventListener` ar įvykių delegavimas. Testams `'unsafe-eval'` prideda tik paleidiklio serveris (`paleisk.py`, atveriamiems puslapiams; gamyboje eval nenaudojamas -
  bibliotekose `new Function` tik nenaudojamuose keliuose). Naujas puslapis - iškart griežtas (į `GRIEZTI`), naujas veiksmas - `data-veiksmas` ir registracija; pakeitus puslapį patikrink ir su TIKRA griežta CSP (testų serveris prideda 'unsafe-eval'): kiekvienas `data-veiksmas*` vardas užregistruotas, paspaudimai ir įvedimai keičia būseną, CSP pranešimų nėra. Deleguotas veiksmas suveikia tik puslapyje esančiame elemente - išimto (perpiešto) elemento paspaudimas nieko nedaro (testai spaudžia puslapyje esantį mygtuką). Įrankis su darbininku (`sw.js`) - `shared/ivykiai.js` į `SAVI` ir nauja `VERSIJA`; darbininko persiųstą puslapį testų serveris atpažįsta pagal `Sec-Fetch-Mode: navigate` (jo `Sec-Fetch-Dest` - empty). GitHub Pages HTTP antraščių nustatyti neleidžia, todėl - tik `<meta>` (`frame-ancestors` meta žymoje neveikia - nuo 2026-11-24 įrėminimą kitoje svetainėje
  stabdo `shared/sutikimas.js`, žr. 4 sk.).
- **Be lookbehind (2026-09-28):** reguliariosiose išraiškose `(?<=` ir `(?<!` nenaudok - Safari iki 16.4 (iOS 15 telefonai) jų nepalaiko: literalas nebeįkelia viso failo (iki tol - `shared/dokumentai.js` ir PP-qual), `new RegExp` meta klaidą (PP-ts patikra).
  Ribai prieš žodį - grupė `(^|[^\p{L}\p{N}])`, skaidymui - `exec` ciklas; sargas `shared/testai.html` (ir testų puslapiuose - viršutinio lygio išraiška nepaleistų viso rinkinio).
- **DI turinio žymėjimas ir skaidrumas (2026-10-05, DI aktas):** DI parengtas tekstas ekrane - su `data-di` ir matoma žyma, eksportuose - su `shared/di-zymejimas.js` požymiais ir poraštės pastaba; sąsaja, kurioje žmogus sąveikauja su DI (klausimai ir atsakymai), iš anksto sako, kad atsakymus rengia DI. Prie DI mygtuko - kas siunčiama ir kur (tikras kelias: G-Procure serveris ar Cloudflare Worker). Užklausos, kurias naudotojas kopijuoja į išorinį DI, - tik užkoduotos (tiekėjai kodais, sumos procentais) ir su įspėjimu nenaudoti vartotojiškų paskyrų. Klasifikacija (ne didelė rizika) ir radiniai - vidinė išvada `~/Documents/g-procure-privatu/ai-valdymas/` (ne viešoje saugykloje), viešas aprašas - `ai-valdymas.html`.
- **Slapukai ir naršyklės saugykla (2026-10-16):** kiekvienas tikras puslapis jungia `shared/sutikimas.js` iškart po `prieinamumas.js`. Naujas localStorage raktas, kuris nėra būtinas paties naudotojo pasirinktai funkcijai (nustatymai, statistika, tobulinimas), - į `GP_SUTIKIMAS` `NE_BUTINI` su kategorija, rašoma tik `GP_SUTIKIMAS.leidzia(kategorija)`; naudojimosi statistika - tik per `shared/analitika.js` (įvykis ir savybės - iš `docs/analitika/ivykiu-sarasas.md` ir `IVYKIAI`, jokio laukų teksto, pavadinimų, sumų, failų vardų ir adreso parametrų; `GP_ANALITIKA.ivykis` kviečiamas su `window.GP_ANALITIKA &&`); kitų analitikos, reklamos, sekimo ar socialinių tinklų įskiepių be naujos kategorijos, `VERSIJA` pakeitimo ir politikų (`privatumas.html`, `slapukai.html`) atnaujinimo nedėk (sargas ieško žinomų sekimo įrankių). Nauja trečiosios šalies paslauga (CDN, API, valdiklis) - įrašyk į privatumo politikos gavėjų lentelę. Išorinių šriftų (Google Fonts) nenaudok - `shared/sriftai/`.
- **DI mokymo draudimas (2026-11-08, naudotojo užduotis - kodo apsauga):** `robots.txt` - DI modelių mokymo robotams (GPTBot, ClaudeBot,
  CCBot, Google-Extended, Applebot-Extended, meta-externalagent, Bytespider ir kt.) `Disallow: /`; paieškos sistemoms, DI paieškai (OAI-SearchBot,
  Claude-SearchBot) ir naudotojo paties užklausoms (ChatGPT-User, Claude-User) - leidžiama; testų puslapiai, `CLAUDE.md`, `docs/`, `worker/`,
  `serveris/`, PP-salygos žemėlapiai ir šablonai - ne paieškai (svetainė `CLAUDE.md` ir `docs/*.md` skelbia ir kaip .html; moduliai ir gyvi testai
  juos skaito patys, robots.txt to netrukdo). `/.well-known/tdmrep.json` (W3C TDMRep) - visa svetainė `tdm-reservation: 1`. Pagrindas - Autorių
  teisių ir gretutinių teisių įstatymo 22² str. 2 d. (tekstų ir duomenų gavybos išlyga netaikoma, kai teisių subjektai kompiuterio skaitomomis
  priemonėmis pasilieka teisę; e-tar 2026-11-08) ir Direktyvos (ES) 2019/790 4 str. 3 d. (EUR-Lex). GitHub saugyklos ši išlyga neapima. Svetainės
  žemėlapyje - tik robots.txt neuždrausti adresai (sargas `shared/testai.html` grupė „Saugumas“). Licencijos ir autorių teisių ženklo nėra -
  laukia naudotojo sprendimo dėl turtinių teisių (to paties įstatymo 10 str. 2 d.: darbuotojo darbo funkcijas atliekant sukurtos programos turtinės
  teisės priklauso darbdaviui, jei sutartyje nenustatyta kitaip - teisininko klausimas). Naudotojo sprendimas 2026-11-08: „neutralūs žingsniai,
  licencija po teisininko“ - LICENSE, „©“ ir nuosavybės teiginių nedėk. Kitų teisių turėtojų turinys (LITGRID AB ir AB „Amber Grid“ šablonai,
  bankų sąrašas, įmonių logotipai, bibliotekos, šriftas, BVPŽ žodynas) išvardytas `NOTICE.md`: naują šabloną, logotipą ar kitų turinį įrašyk ten
  (sargas tikrina, kad nurodyti keliai yra).
- **Informacinė skiltis (Q4):** KIEKVIENAS modulio puslapis turi „Kas tai ir kaip naudotis“ per
  `shared/gprocure-info-panel.js` (žr. 4 sk.), pagal numatymą užvertą (2026-10-21, naudotojo sprendimas). Pridėjus puslapį - pridėk ir skiltį bei įrašyk jį į sargo sąrašą.
- **Testų puslapiai ir tikri duomenys:** nuo 2026-11-23 (saugumo auditas G-10) testų puslapiai, testiniai registrai, `testu-apsauga.js`, `testu-dalys.js` ir kūrėjų įrankiai (`PP-salygos/kartografas.html`, `E0-variklis.html`) svetainėje NESKELBIAMI (`_config.yml` `exclude`; naują testų ar kūrėjų failą - į tą sąrašą), o testai vykdomi tik vietoje: kiekvieno `testai.html` PIRMAS `<head>` skriptas - `shared/testu-aplinka.js` (ne localhost, 127.0.0.1 ar [::1] - puslapis sustabdomas; be jo paleidiklis rinkinio nepaleidžia), paleidiklis kiekvienam paleidimui - nauja kilmė ir švari naršyklė. Gamybos kodas testų parametrus (`?saugykla=testine`, `?registras=`) priima tik vietoje. Testas, kuris skaito ar rašo modulio saugyklą, vis tiek naudoja `shared/testu-apsauga.js` (įsiminti prieš įkeliant modulį, atkurti po; su tikra saugykla jis veikia tik vietoje); datos testuose - fiksuotos arba skaičiuojamos nuo `DABAR`.
- **Architektūra:** be build žingsnio - `.html` atidaromas tiesiai naršyklėje.
  Paprastas modulis = vienas `.html` (pvz. `PP-qual`, `PP-graphs`). Sudėtingesni turi
  savo `.js` šalia (`PP-salygos/variklis.js`, `PP-carbon/epd-extract.js`), vendor
  bibliotekas `vendor/`, duomenis `zemelapiai/` ar `templates/`.
  Nepridėk build įrankių ar framework'ų be aiškaus poreikio ir sutarimo.
