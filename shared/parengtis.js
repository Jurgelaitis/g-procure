/* ============================================================================
 * G-Procure  shared/parengtis.js
 * ----------------------------------------------------------------------------
 * „Ar pirkimas parengtas skelbti?“ (window.GP_PARENGTIS, tobulinimo planas A4,
 * 2026-09-26, bandomoji). Pirkimo dokumentų paketo kryžminė patikra naršyklėje:
 * skelbimas, SPS, BPS, techninė specifikacija, sutartis ir priedai lyginami
 * tarpusavyje ir su pirkimo kortele. Tik deterministinės taisyklės - AI čia
 * nėra: neskelbti dokumentai yra jautriausias turinys sistemoje, o AI žingsnis
 * (tik abejotinoms tekstų poroms) - atskiras naudotojo sprendimas.
 *
 * Įėjimas - shared/dokumentai.js (GP_DOK) dokumentai su blokais ir vieta.
 * Išėjimas - radiniai su abiem vietomis (dokumentas, vieta, citata), lygiu ir
 * teisės nuoroda iš shared/teises-nuorodos.js, bei patikrų sąrašas: kas
 * patikrinta be pastabų, kas netaikoma, kas nepatikrinta ir kodėl.
 * „Be pastabų“ reiškia tik tai, kad apibrėžtos patikros praėjo šiai paketo
 * versijai - ne teisinį patvirtinimą.
 *
 * Grupė „privalomi“ (2026-10-07) - privalomų dokumentų elementų katalogas shared/privalomi-elementai.js
 * (puslapis jį jungia šalia šio failo; neįkėlus - patikra „nepatikrinta“), išmatuotas su 6 LITGRID paketais.
 *
 * Taisyklių katalogas išmatuotas su 4 viešais LITGRID CVP IS paketais
 * (2026-09-26) - rezultatai ir žinomi
 * apribojimai: CLAUDE.md, shared/pirkimo-kortele.js eilutė ir testai.
 * Nieko nesaugo ir nesiunčia.
 * ==========================================================================*/
;(function (global) {
  "use strict";

  /* ---------------------------------------------------------------- tekstai */
  var TXT = {
    lt: {
      vaidmuo: { skelbimas: "Skelbimas", sps: "SPS", bps: "BPS", ts: "Techninė specifikacija", sutartis: "Sutarties projektas (specialiosios sąlygos)",
                 sutartis_bendrosios: "Sutarties bendrosios sąlygos", pasiulymas: "Pasiūlymo forma", paraiska: "Paraiškos forma", ebvpd: "EBVPD",
                 paaiskinimas: "Paaiškinimai ir atsakymai", priedas: "Kitas priedas", kita: "Kita" },
      grupe: { paketas: "Paketas", skelbimas: "Skelbimas ir dokumentai", kortele: "Kortelė ir dokumentai", aiskumas: "Dokumentų aiškumas", taisykles: "Taisyklės", privalomi: "Privalomi dokumentų elementai", kvalifikacija: "Kvalifikacijos reikalavimai (Metodika)", kval_lentele: "Kvalifikacijos reikalavimų lentelė", sutarties_elementai: "Privalomi sutarties elementai", nuoseklumas: "TS, SPS ir sutartis", nzia_kiber: "NZIA ir kibernetinis saugumas" },
      patikra: {
        dokumentai: "Ar yra visi dokumentai pagal būdą", priedai: "SPS priedų sąrašas ir failai", neperskaityti: "Perskaityti failai",
        kalba: "Pasiūlymų kalba: skelbimas ir SPS", pavadinimas: "Pavadinimas: skelbimas ir SPS", dalys: "Dalys: skelbimas ir SPS",
        terminas: "Terminas: skelbimas ir SPS grafikas", skelbimo_data: "Paskelbimo data: skelbimas ir SPS grafikas",
        trukme: "Sutarties trukmė: skelbimas ir sutartis", galiojimas_skelbimas: "Pasiūlymo galiojimas: skelbimas ir pirkimo dokumentai", budas: "Pirkimo būdas: skelbimas ir SPS", vykdytojas: "Pirkimo vykdytojas: skelbimas ir SPS",
        kortele: "Kortelė ir skelbimas", punktai: "Pasikartojantys punktų numeriai", alternatyvos: "Paliktos šablono alternatyvos",
        laukai: "Neužpildyti pasirinkimo laukai", lenteles: "Nuorodos į lenteles", priedu_nuorodos: "Nuorodos į SPS priedus", kalbu_sutapimas: "Sumos, procentai, datos ir terminai lietuviškai ir angliškai", skaiciai_zodziai: "Skaičiai ir žodžiai", pvm_suma: "Suma be PVM, PVM ir suma su PVM", grafikas: "SPS grafiko datų tvarka",
        nuos_terminai: "Pristatymo ar atlikimo terminas: TS ir sutartis", nuos_zalieji: "Žaliųjų reikalavimų vieta: SPS, TS ir sutartis", nuos_kvalifikacija: "Tiekėjo reikalavimai techninėje specifikacijoje", nuos_standartai: "Nuorodos į standartus su „arba lygiavertis“", nuos_ts_priedai: "Techninėje specifikacijoje paminėti jos priedai", nuos_sutarties_priedai: "Sutarties priedų sąrašas ir failai", nuos_kvalifikacijos_data: "Iki kada turi būti įgyta kvalifikacija", nzia_salygos: "Poveikio klimatui neutralizavimo pramonės akto 25 straipsnio sąlygos", kiber_reikalavimai: "Kibernetinio saugumo reikalavimai SPS ir sutartyje",
        vykdytojo_savoka: "Pirkimo vykdytojo sąvoka: BPS ir SPS", rezimas_salygos: "Taikomas įstatymas: skelbimas ir pirkimo sąlygos",
        rezimo_savokos: "Taikomo įstatymo sąvokos visuose dokumentuose", rezimo_nuorodos: "Kito įstatymo straipsniai dokumentuose",
        priedu_turinys: "Ar SPS priedo numeris atitinka minimą formą", darbinis_tekstas: "Po dokumento pabaigos likęs darbinis tekstas",
        bendras_pirkimas: "Bendras pirkimas: visi pirkėjai dokumentuose", cvpis_irasas: "CVP IS duomenys ir dokumentai",
        privalomi: "Privalomi dokumentų elementai", privalomi_kiti: "Kiti įstatyme išvardyti elementai",
        kval_reikalavimai: "Tiekėjo patirties ir pajamų reikalavimai SPS", kval_laikotarpis: "Patirties laikotarpis pagal Metodiką",
        kval_patirties_verte: "Patirties vertė pagal Metodiką", kval_pajamos: "Metinės pajamos pagal Metodiką",
        kval_lent_grupe: "Reikalavimo dalis ir turinys", kval_lent_ebvpd: "EBVPD pateikimas: su pasiūlymu ar su paraiška", kval_lent_pavadinimai: "Prekių ir programinės įrangos pavadinimai reikalavimuose",
        sut_elementai: "Privalomi sutarties elementai", sut_turinys: "Elementų turinys", sut_tipines: "VPT tipinės sutarčių sąlygos"
      },
      trukstaDok: "Pakete nėra: {d}. Jei jis pateikiamas kitu pavadinimu, pakeiskite dokumento rūšį sąraše.",
      trukstaDokPaketas: "Pakete nėra: {d}. Šį dokumentą pridėsite patys.",
      sutartisSps: "Sutarties projektas nepridedamas - esminės sutarties sąlygos išdėstytos pirkimo sąlygose (SPS).",
      beBudo: "Pirkimo būdas nežinomas (nėra kortelės ir skelbimo) - tikrinami tik pagrindiniai dokumentai: SPS, techninė specifikacija ir sutartis.",
      priedoNera: "SPS priedų sąraše nurodytas {n} priedas „{p}“, bet pakete tokio failo nėra. Jei šis priedas pateikiamas atskirai, pastabos nėra; kitaip pridėkite jį prie paketo.",
      priedoNeraDps: "Pirkimo sąlygų priedų sąraše nurodytas {n} priedas „{p}“, bet nei pakete, nei pačiose sąlygose tokio priedo nėra. Jei šis priedas pateikiamas atskirai, pastabos nėra; kitaip pridėkite jį prie paketo.",
      priedoPerdaug: "Failas „{f}“ pavadintas SPS {n} priedu, bet SPS priedų sąraše tokio numerio nėra.",
      neperskaitytas: "Neperskaityti failai ({n}): {s}. Jų turinys netikrintas.",
      versijos: "Pakete {n} skelbimo versijos - naudotas naujausias ({f}).",
      spsVersijos: "Pakete {n} SPS failai - patikrai naudotas „{f}“ ({k}); kiti: {s}. Jei naudotas ne tas failas, pakeiskite kitų failų dokumento rūšį sąraše.",
      tsVersijos: "Pakete {n} techninės specifikacijos failai - patikrai naudotas „{f}“ ({k}); kiti: {s}. Jei naudotas ne tas failas, pakeiskite kitų failų dokumento rūšį sąraše.",
      spsKodel: { aktuali: "pažymėtas kaip aktuali redakcija", keista: "pažymėtas kaip pakeistas ar patikslintas", data: "naujausia data failo pavadinime", ilgis: "pradžioje - SPS antraštė, ilgiausias" },
      kalba: "SPS leidžia pasiūlymą teikti {x} kalba, o skelbime pasiūlymų kalba nurodyta tik {y}. Jei informacija nesutampa, teisinga laikoma skelbimo - suderinkite SPS ir skelbimą.",
      kalbaSkelb: "Skelbime pasiūlymus leidžiama teikti {x} kalba, o SPS šios kalbos pasiūlymui nenumato. Teisinga laikoma skelbimo informacija - suderinkite.",
      kalbaGerai: "Pasiūlymų kalba sutampa: {x}.",
      pavadinimas: "Pavadinimai skelbime ir SPS labai skiriasi - patikrinkite, ar tai tas pats pirkimas.",
      dalysNe: "Skelbime {s}, o SPS - {p}. Teisinga laikoma skelbimo informacija.",
      dalysViena: "viena pirkimo dalis", dalysKelios: "{n} pirkimo dalys", dalysNeskaidomas: "pirkimas į dalis neskaidomas", dalysSkaidomas: "pirkimas skaidomas į {n} dalis",
      terminas: "Skelbime pasiūlymų ar paraiškų terminas - {s}, o SPS grafike - {p}.",
      skelbimoData: "Skelbimas išsiųstas {s}, o SPS grafike paskelbimo data - {p}.",
      trukme: "Skelbime sutarties trukmė - {s} mėn., o sutartyje rasti terminai: {p}. Jei tai skirtingi dalykai (pvz., sutarties galiojimas ir darbų terminas), tai nėra klaida.",
      galiojimas: "Skelbime pasiūlymas turi galioti {s}, o pirkimo dokumentuose - {p}. Pasiūlymo galiojimo terminas turi būti vienodas - patikslinkite skelbimą arba pirkimo sąlygas.",
      galiojimasTikDok: "pirkimo dokumentuose - {p}, o skelbime pasiūlymo galiojimas nenurodytas", galiojimasDok: "pasiūlymo formoje ir SPS",
      budas: "Skelbime pirkimo būdas - {s}, o SPS nurodyta: {p}.",
      vykdytojas: "Skelbime pirkėjas - {s}, o SPS antraštėje - {p}.",
      kortele: "Kortelėje {l} - {k}, o {kur} - {d}. Atnaujinkite kortelę arba dokumentą.",
      korteleSkelbime: "skelbime", korteleSps: "SPS", korteleSalygose: "pirkimo sąlygose", korteleGrafike: "SPS grafike (pasiūlymų gavimo pabaiga)",
      savokaSkirtinga: "Pirkimo sąlygose pirkimo vykdytojas įvardytas skirtingai: {s}. „Perkantysis subjektas“ - Pirkimų įstatymo (PĮ), „Perkančioji organizacija“ - Viešųjų pirkimų įstatymo (VPĮ) sąvoka. Suvienodinkite pagal pirkimui taikomą įstatymą.",
      savokaPI: "„Perkantysis subjektas“", savokaVPI: "„Perkančioji organizacija“", savokaAbi: "abi sąvokos (PĮ - {pi}, VPĮ - {vpi} kartų)",
      savokaNerasta: "pirkimo vykdytojo sąvokos („Perkantysis subjektas“, „Perkančioji organizacija“) nerasta", savokaNeikelta: "sąvokų atpažinimas neįkeltas",
      rezimoSavokos: "Pirkimui taikomas {r}, o dokumente rasta {s} ({n} k.) - kito įstatymo sąvoka. {kaip}",
      rezimoKaipVPI: "VPĮ pirkime pirkimo vykdytojas vadinamas „Perkančioji organizacija“ (angliškai „Contracting Authority“) arba pirkimo sąlygose apibrėžta sąvoka (pvz., „Pirkimo vykdytojas“), o nuorodos rašomos į VPĮ straipsnius.",
      rezimoKaipPI: "PĮ pirkime pirkimo vykdytojas vadinamas „Perkantysis subjektas“ (angliškai „Contracting Entity“).",
      rezimoNuorodos: "Pirkimui taikomas VPĮ, o dokumente yra nuorodų į PĮ straipsnius: {s}. Patikslinkite nuorodas pagal VPĮ.",
      rezimoNuorodaKita: "{pi} (atitinka {vpi})", rezimoNuorodosNetaikoma: "tikrinama, kai pirkimui taikomas VPĮ (PĮ pirkime nuorodos į VPĮ galimos)",
      prieduTurinys: "Nuoroda į SPS {n} priedą rašoma prie „{f}“, bet SPS priedų sąraše {n} priedas yra „{p}“. {kitas}",
      prieduTurinysKitas: "Tikėtina, turi būti {m} priedas „{q}“.", prieduTurinysNera: "Tokio priedo SPS priedų sąraše nerasta - pataisykite numerį arba pridėkite formą.",
      prieduTurinysPast: "tikrinamos tik nuorodos, prie kurių įvardyta atpažįstama forma",
      darbinisTekstas: "Po dokumento pabaigos linijos likęs tekstas, kuris nepanašus į pirkimo sąlygų dalį (apie {n} ž.). Jei tai darbinis tekstas, pvz., redakcijų palyginimas, pašalinkite jį prieš skelbdami.",
      darbinisFailas: "Dokumento tekste minimas Word failas („{f}“) - tikėtina, liko darbinis tekstas. Pašalinkite jį prieš skelbdami.",
      bendras: "Perkama kelioms įmonėms ({v}), o šiuose dokumentuose įvardytos ne visos: {s}. Patikrinkite, ar dokumentas skirtas tik tai įmonei, ar jį reikia papildyti.",
      bendrasTik: "„{f}“ - tik {o}", bendrasGerai: "perkama kelioms įmonėms: {v}",
      cvpisTerminas: "CVP IS pasiūlymų ar paraiškų terminas - {c}, o {kur} - {d}. Galioja CVP IS nurodytas terminas - suderinkite.",
      cvpisTrukme: "CVP IS sutarties trukmė - {c} mėn., o {kur} - {d} mėn. Suderinkite.",
      cvpisGaliojimas: "CVP IS pasiūlymo galiojimas - {c}, o pirkimo dokumentuose - {d}. Suderinkite.",
      cvpisGaliojimasVnt: "CVP IS pasiūlymo galiojimas - {c}, o pirkimo dokumentuose - {d}. Skiriasi matavimo vienetas, todėl pabaigos data gali nesutapti - geriau nurodyti vienodai.",
      cvpisSkelbime: "skelbime", cvpisGrafike: "SPS grafike", cvpisSutartyje: "sutartyje", cvpisSaltinis: "CVP IS duomenys (VPT)",
      cvpisPaspauskite: "dar nepalyginta - paspauskite „Palyginti su CVP IS duomenimis“", cvpisBeNr: "CVP IS pirkimo numeris nežinomas (nėra skelbimo ar kortelės su numeriu)", cvpisNera: "nėra ką palyginti",
      rezimoNezinomas: "taikomas įstatymas nežinomas (nėra kortelės, skelbimas jo nenurodo, o pirkimo sąlygų sąvoka nevienoda)", rezimoBeDok: "nėra pirkimo sąlygų, formų ir priedų",
      rezimoGerai: "kito įstatymo sąvokų nerasta ({n} dok.)",
      rezimoPavPI: "PĮ sąvoka „Perkantysis subjektas“", rezimoPavPIen: "PĮ sąvoka „Contracting Entity“", rezimoPavPIsant: "santrumpa „PĮ“",
      rezimoPavVPI: "VPĮ sąvoka „Perkančioji organizacija“", rezimoPavVPIen: "VPĮ sąvoka „Contracting Authority“",
      skRezimoNera: "skelbimas taikomo įstatymo nenurodo", savokaNevienoda: "pirkimo sąlygų sąvoka nevienoda arba nerasta - žr. „Dokumentų aiškumas“",
      rezimasSalygos: "Skelbime - {s} požymiai, o pirkimo sąlygose pirkimo vykdytojas įvardytas {d}. Patikrinkite, kuris įstatymas taikomas, ir suderinkite dokumentus.",
      punktai: "Punktas {n} kartojasi {k} kartus su skirtingu tekstu - tikėtina, paliktos abi šablono alternatyvos. Palikite vieną.",
      punktaiNumeracija: "Punktas {n} kartojasi {k} kartus, o jų turinys skirtingas - panašu į numeracijos klaidą (skirtingi punktai sunumeruoti tuo pačiu numeriu). Pataisykite numerius, punktų nešalinkite.",
      alternatyvos: "Vienoje pastraipoje - dvi to paties turinio formuluotės, tikėtina, šablono alternatyvos. Palikite vieną.",
      alternatyvosTiekejai: "Dvi nuostatos prieštarauja viena kitai: pagal vieną dokumentus teikia visi tiekėjai, pagal kitą - tik galimas laimėtojas. Tikėtina, paliktos abi šablono alternatyvos - palikite vieną.",
      lentelesEilute: "Nuoroda į {n} lentelės {m} eilutę, bet šioje lentelėje tiek eilučių nėra (eilučių: {k}).{t}", lentelesEiluteKita: " Nuoroda yra {t} lentelėje - patikrinkite, ar neturi būti {t} lentelė.",
      pvmSuma: "PVM sumos nesutampa: {a} be PVM ir {b} PVM kartu yra {x}, o su PVM nurodyta {c}.", pvmTarifas: " {t} proc. PVM nuo {a} yra {y}, o nurodyta {b}.",
      pvmTarifasTik: "PVM suma nesutampa su tarifu: {t} proc. PVM nuo {a} yra {y}, o nurodyta {b}.",
      laukai: "Neužpildytas pasirinkimo laukas („{t}“). Jei jį pildo tiekėjas ar jis pildomas pasirašant sutartį, tai nėra klaida.",
      lenteles: "Nuoroda į {n} lentelę, bet šiame dokumente tokios lentelės antraštės nėra.",
      priedu_nuorodos: "Nuoroda į SPS {n} priedą, bet SPS priedų sąraše tokio numerio nėra.",
      kalbuSutapimas: "{r} skiriasi: lietuviškai „{a}“, angliškai „{b}“.{k}",
      kalbuKitur: " Tas pats ir kitur (dar vietų: {n}).",
      nuosTerminas: "Terminas, skaičiuojamas nuo {i}, techninėje specifikacijoje ir sutartyje skiriasi: sutartyje - „{s}“, TS - „{t}“. Tiekėjui neaišku, kuris terminas taikomas - suderinkite dokumentus.",
      nuosTerminasIlg: "Techninėje specifikacijoje terminas, skaičiuojamas nuo {i}, ilgesnis už sutarties terminą: sutartyje - „{s}“, TS - „{t}“. Suderinkite dokumentus.",
      nuosUzs: "užsakymo (pavedimo) pateikimo", nuosSut: "sutarties įsigaliojimo (sudarymo)",
      nuosZalieji: "SPS nurodyta, kad žalieji reikalavimai pateikti {k}, tačiau ten aplinkos apsaugos reikalavimų požymių nerasta (ieškota: aplinkos apsauga, aplinkosauga, energijos vartojimo efektyvumas, atliekos, pakuotės, ekologinis ženklas ir pan.). Įrašykite žaliuosius reikalavimus ten, kur nurodo SPS, arba pataisykite SPS nuostatą.",
      nuosKurTs: "techninėje specifikacijoje", nuosKurSut: "sutarties projekte", nuosKurAbu: "techninėje specifikacijoje ir sutarties projekte",
      nuosKvalVadyba: "Techninėje specifikacijoje nustatytas tiekėjo vadybos sistemos reikalavimas (ISO {s}). Tiekėjo kvalifikacijos ir vadybos sistemų reikalavimai pateikiami pirkimo sąlygose (SPS lentelėse), o TS aprašo pirkimo objektą. SPS šio reikalavimo nerasta - jei jis taikomas, perkelkite jį į SPS.",
      nuosKvalVadybaSps: "Techninėje specifikacijoje ir SPS nustatytas tas pats tiekėjo vadybos sistemos reikalavimas (ISO {s}), bet {k} nėra žodžių „arba lygiavertis“. Palikite reikalavimą vienoje vietoje (SPS) arba suderinkite formuluotes.",
      nuosKvalPatirtis: "Techninėje specifikacijoje yra tiekėjo patirties reikalavimas. Patirties reikalavimai - tiekėjo kvalifikacijos reikalavimai, jie pateikiami pirkimo sąlygose (SPS); jei tas pats reikalavimas yra ir SPS, patikrinkite, ar jie sutampa.",
      nuosStandartai: "Techninėje specifikacijoje yra nuorodų į standartus be žodžių „arba lygiavertis“ (rasta: {n}; pvz., „{std}“), o bendros nuostatos, kad nurodytiems standartams taikomi lygiaverčiai, nėra. Kiekviena nuoroda į standartą pateikiama su žodžiais „arba lygiavertis“.",
      nuosTsPriedas: "Techninėje specifikacijoje paminėtas jos {n} priedas{p}, tačiau tarp paketo failų ir pačioje specifikacijoje jis nerastas. Pridėkite priedą arba pataisykite nuorodą; jei priedas pateikiamas atskirai (pvz., pasirašius konfidencialumo įsipareigojimą), parašykite tai specifikacijoje.",
      nuosSsPriedas: "Sutarties projekto priedų sąraše nurodytas {n} priedas „{p}“, tačiau pakete jis nerastas. Pridėkite priedą arba išbraukite jį iš sąrašo, jei šiam pirkimui jis netaikomas.",
      nuosSsPriedasBe: "Sutarties projekto priedų sąraše nurodytas priedas „{p}“, tačiau pakete jis nerastas. Pridėkite priedą arba išbraukite jį iš sąrašo, jei šiam pirkimui jis netaikomas.",
      nuosKvalData: "Pirkimo sąlygose data, iki kurios turi būti įgyta kvalifikacija ar patirtis, nurodyta skirtingai: vienur - iki paraiškų, kitur - iki pasiūlymų pateikimo termino pabaigos. Tiekėjui neaišku, kuri data taikoma - suvienodinkite.",
      nuosBe: { be_ts: "pakete nėra techninės specifikacijos", be_sutarties: "pakete nėra sutarties specialiųjų sąlygų", be_terminu: "TS ir sutartyje nerasta to paties termino (nuo užsakymo ar nuo sutarties įsigaliojimo) abiejuose dokumentuose",
        be_teiginio: "SPS nėra nuostatos, kad žalieji reikalavimai pateikti TS ar sutarties projekte", be_sps: "pakete nėra SPS", be_dokumento: "SPS nurodyto dokumento (TS ar sutarties) pakete nėra",
        be_standartu: "techninėje specifikacijoje nuorodų į standartus nėra", be_ts_priedu: "techninėje specifikacijoje aiškių nuorodų į jos priedus nerasta", be_ss_priedu: "sutarties projekte numeruoto priedų sąrašo („Priedas Nr. ...“), kurį būtų galima palyginti su paketo failais, nerasta",
        archyvas: "pakete yra neišskleistas archyvas (7z, rar ar kt.) - trūkstamas priedas gali būti jame", be_kval_datos: "pirkimo sąlygose nerasta, iki kada turi būti įgyta kvalifikacija", neikelta: "nuoseklumo patikra neįkelta" },
      skaiciaiZodziai: "Skaičius ir žodžiai skiriasi: „{s}“ ir „{z}“.{k}",
      skaiciaiKitur: " Kitur ta pati nuostata parašyta vienodai - patikrinkite, kuri redakcija galioja.",
      grafikas: "SPS grafiko datos ne iš eilės: „{a}“ ({ad}) po „{b}“ ({bd}).",
      netaikoma: "netaikoma", nepatikrinta: "nepatikrinta", beSkelbimo: "nėra skelbimo", beSps: "nėra SPS", beSutarties: "nėra sutarties",
      beKorteles: "kortelė nepasirinkta", beDuomenu: "dokumente nerasta", punktaiPdf: "PDF dokumentuose netikrinta (PDF faile Word punktų numeracija neatpažįstama) - patikrinkite Word failą", beGrafiko: "SPS grafiko nerasta", grafikasBeDatu: "SPS grafiko skyrius yra, bet datų jo tekste nerasta (grafikas gali būti įdėtas paveikslėliu) - patikrinkite patys",
      grafikasPavyzdys: "sugeneruotame SPS grafiko datos - šablono pavyzdžiai; įrašykite tikras datas Word programoje", bePriedu: "SPS priedų sąrašo nerasta",
      pakeitimoData: "įkeltas skelbimo pakeitimas - pirminio paskelbimo datos jame nėra",
      privNerasta: "Nerasta: {e}. Ieškota: {kur}. Jei tai parašyta kitais žodžiais ar kitame dokumente, tai nėra klaida - nurodykite vietą sprendimo pagrindime.",
      privNerastaJei: "Nerasta: {e}. Tai nurodoma, jeigu taikytina - patikrinkite, ar šiam pirkimui taikoma.",
      privBeBps: "Pakete nėra BPS, todėl privalomų elementų ieškota tik {kur}. Nerasta ({n}): {s}. Jei BPS pateikiamos atskirai ar šie elementai yra kitame dokumente, tai nėra klaida.",
      privKur: "BPS, SPS ir skelbime", privKurBeBps: "SPS ir skelbime", privKurVisi: "visuose paketo dokumentuose", privKurEbvpd: "BPS, SPS, skelbime ir EBVPD",
      privNeuzpildyta: "Dokumente vieta yra, bet neužpildyta: {e}. Užpildykite prieš skelbdami.",
      privNd: " Neskelbiamose derybose įstatyme pirkimo dokumentams nustatytų turinio reikalavimų galima nesilaikyti, todėl tai - informacija.",
      privBeDok: "nėra SPS ir BPS", privNeuzpildytaPast: "vieta yra, bet neužpildyta",
      privDpsSukurimas: "DPS sukūrimo etape teikiamos paraiškos, ne pasiūlymai - tikrinama konkretaus pirkimo sąlygose",
      privDpsKonkretus: "Nerasta: {e}. Konkretaus pirkimo pagal DPS sąlygose tai gali būti nustatyta DPS sukūrimo sąlygose - įkelkite jas kartu, ir bus ieškoma ir ten.",
      privKurDps: "DPS sąlygose ir skelbime",
      privNeikeltas: "privalomų elementų katalogas neįkeltas", privBeBudo: "pirkimo būdas nežinomas (nėra kortelės ir skelbimo)", privNeAtviras: "ne atviras konkursas",
      privKiti: "automatiškai netikrinama (taikoma tik tam tikrais atvejais arba tikrinama kitur): {s}",
      kvalNeikeltas: "kvalifikacijos patikra neįkelta",
      nkRasta: "Rasta galimai susijusi nuostata: {e} ({c}). Patikrinkite, ar ji atitinka reikalavimą - tikrinami tik žodžiai, ne turinys.",
      nkNerasta: "Nerasta: {e} ({c}). Ieškota {kur}. Įrašykite nuostatą; jei ji suformuluota kitaip, patikrinkite rankiniu būdu.",
      nkKur: { sps: "SPS ir BPS", sutartis: "sutarties specialiosiose ir bendrosiose sąlygose", sps_sutartis: "SPS, BPS ir sutarties sąlygose", ts: "techninėje specifikacijoje" },
      nkKurPriedai: ", taip pat techninėje specifikacijoje ir prieduose", nkKurTsPriedai: " ir prieduose",
      nkBeDok: "pakete nėra dokumento ({kur}), nepatikrinta: {n}", nkTurinys: "ieškota raktinių žodžių - turinio atitiktis nevertinama",
      nkBeZodziu: "kitus reikalavimus ({n}) patikrinkite patys pagal sąrašą 4 žingsnyje",
      sutNerasta: "Sutarties projekte nerasta: {e}. Ieškota: {kur}. Jei tai parašyta kitais žodžiais ar kitame sutarties dokumente, tai nėra klaida - nurodykite vietą sprendimo pagrindime.",
      sutNerastaJei: "Sutarties projekte nerasta: {e}. Įstatymas tai numato tik tam tikrais atvejais - patikrinkite, ar taikoma šiai sutarčiai.",
      sutMazaVerte: "Sutarties projekte nerasta: {e}. Numatoma vertė mažesnė kaip {riba} Eur be PVM - šių reikalavimų galima netaikyti; patikrinkite, ar taip nuspręsta.",
      sutVpiPerziura: "Sutarties projekte nerasta: {e}. Sutarčiai, trunkančiai ilgiau kaip 6 mėnesius (su pratęsimais), VPĮ kainos peržiūrą numato privalomai, išskyrus kintamo įkainio ir išlaidų atlyginimo kainodarą - patikrinkite.",
      sutKur: "sutarties specialiosiose ir bendrosiose sąlygose", sutKurSs: "sutarties specialiosiose sąlygose (bendrųjų sąlygų pakete nėra)",
      sutKurBs: "sutarties bendrosiose sąlygose (specialiųjų sąlygų pakete nėra)",
      sutBeDok: "pakete nėra sutarties projekto", sutEsmines: "pakete tik esminės sutarties sąlygos, ne visas sutarties projektas", sutNeikeltas: "sutarties elementų katalogas neįkeltas",
      sutTurinys: "tikrinama tik, ar sutartyje yra kiekvienas elementas; ar jo turinys atitinka įstatymą (pvz., kainodaros taisyklės, mokėjimo terminai), nevertinama",
      sutTipines: "VPĮ: pirkimo sutartys sudaromos taikant VPT patvirtintas tipines sąlygas, išskyrus kai jos netaikytinos ar nepritaikomos ({t}) - ar taikytos, nevertinama",
      laukuPav: { pavadinimas: "pavadinimas", verte: "vertė", budas: "būdas", bvpz: "BVPŽ kodas", dalys: "dalys", trukmeMen: "sutarties trukmė",
                  pasiulymuTerminas: "pasiūlymų terminas", paskelbimas: "paskelbimo data", vykdytojas: "vykdytojas", rezimas: "taikomas įstatymas", rezimas_salygose: "taikomas įstatymas" },
      men: "mėn."
    },
    en: {
      vaidmuo: { skelbimas: "Notice", sps: "SPS", bps: "BPS", ts: "Technical specification", sutartis: "Draft contract (special conditions)",
                 sutartis_bendrosios: "General contract conditions", pasiulymas: "Tender form", paraiska: "Application form", ebvpd: "ESPD",
                 paaiskinimas: "Clarifications and answers", priedas: "Other annex", kita: "Other" },
      grupe: { paketas: "Package", skelbimas: "Notice and documents", kortele: "Card and documents", aiskumas: "Clarity of documents", taisykles: "Rules", privalomi: "Required document elements", kvalifikacija: "Qualification requirements (Methodology)", kval_lentele: "Qualification requirements table", sutarties_elementai: "Required contract elements", nuoseklumas: "TS, SPC and contract", nzia_kiber: "NZIA and cybersecurity" },
      patikra: {
        dokumentai: "All documents for the procedure", priedai: "SPS list of annexes and files", neperskaityti: "Files read",
        kalba: "Tender language: notice and SPS", pavadinimas: "Title: notice and SPS", dalys: "Lots: notice and SPS",
        terminas: "Deadline: notice and SPS schedule", skelbimo_data: "Publication date: notice and SPS schedule",
        trukme: "Contract duration: notice and contract", galiojimas_skelbimas: "Tender validity: notice and procurement documents", budas: "Procedure: notice and SPS", vykdytojas: "Contracting body: notice and SPS",
        kortele: "Card and notice", punktai: "Repeated clause numbers", alternatyvos: "Template alternatives left in",
        laukai: "Unfilled choice fields", lenteles: "References to tables", priedu_nuorodos: "References to SPS annexes", kalbu_sutapimas: "Amounts, percentages, dates and periods in Lithuanian and English", skaiciai_zodziai: "Numbers and words", pvm_suma: "Amount excluding VAT, VAT and amount including VAT", grafikas: "Order of SPS schedule dates",
        nuos_terminai: "Delivery or completion period: TS and contract", nuos_zalieji: "Where the green requirements are: SPC, TS and contract", nuos_kvalifikacija: "Supplier requirements in the technical specification", nuos_standartai: "References to standards with “or equivalent”", nuos_ts_priedai: "Annexes mentioned in the technical specification", nuos_sutarties_priedai: "List of contract annexes and files", nuos_kvalifikacijos_data: "Date by which qualification must be obtained", nzia_salygos: "Article 25 Net-Zero Industry Act conditions", kiber_reikalavimai: "Cybersecurity requirements in the SPC and contract",
        vykdytojo_savoka: "Contracting body term: BPS and SPS", rezimas_salygos: "Regime: notice and procurement conditions",
        rezimo_savokos: "Terms of the applicable law in all documents", rezimo_nuorodos: "Articles of the other law in the documents",
        priedu_turinys: "Whether the SPS annex number matches the form mentioned", darbinis_tekstas: "Working text left after the end of the document",
        bendras_pirkimas: "Joint procurement: all buyers in the documents", cvpis_irasas: "CVP IS data and documents",
        privalomi: "Required document elements", privalomi_kiti: "Other elements listed in the law",
        kval_reikalavimai: "Supplier experience and turnover requirements in the SPS", kval_laikotarpis: "Experience period under the Methodology",
        kval_patirties_verte: "Value of experience under the Methodology", kval_pajamos: "Annual turnover under the Methodology",
        kval_lent_grupe: "Part of the table and content of the requirement", kval_lent_ebvpd: "ESPD submission: with the tender or with the application", kval_lent_pavadinimai: "Product and software names in the requirements",
        sut_elementai: "Required contract elements", sut_turinys: "Content of the elements", sut_tipines: "Standard contract terms of the Public Procurement Office"
      },
      trukstaDok: "Not found in the package: {d}. If it has another name, change the file's role in the list.",
      trukstaDokPaketas: "Not found in the package: {d}. You will add this document yourself.",
      sutartisSps: "No draft contract is attached - the essential contract terms are set out in the special procurement conditions (SPC).",
      beBudo: "The procedure is unknown (no card and no notice) - only the main documents are checked: SPS, technical specification and contract.",
      priedoNera: "The SPS list of annexes names annex {n} “{p}”, but no such file is in the package. If this annex is provided separately, that is fine; otherwise add it to the package.",
      priedoNeraDps: "The procurement conditions' list of annexes names annex {n} “{p}”, but no such annex is in the package or in the conditions themselves. If this annex is provided separately, that is fine; otherwise add it to the package.",
      priedoPerdaug: "File “{f}” is named SPS annex {n}, but the SPS list of annexes has no such number.",
      neperskaitytas: "Files not read ({n}): {s}. Their content was not checked.",
      versijos: "The package has {n} notice versions - the latest was used ({f}).",
      spsVersijos: "The package has {n} SPC files - the check used “{f}” ({k}); others: {s}. If the wrong file was used, change the document type of the other files in the list.",
      tsVersijos: "The package has {n} technical specification files - the check used “{f}” ({k}); others: {s}. If the wrong file was used, change the document type of the other files in the list.",
      spsKodel: { aktuali: "marked as the current version", keista: "marked as amended or clarified", data: "latest date in the file name", ilgis: "starts with the SPC heading, the longest" },
      kalba: "The SPS allows tenders in {x}, while the notice states only {y}. Where they differ, the notice prevails - align the SPS and the notice.",
      kalbaSkelb: "The notice allows tenders in {x}, but the SPS does not provide for this language for the tender. The notice prevails - align them.",
      kalbaGerai: "Tender language matches: {x}.",
      pavadinimas: "The titles in the notice and the SPS differ a lot - check that this is the same procurement.",
      dalysNe: "The notice has {s}, while the SPS says {p}. The notice prevails.",
      dalysViena: "one lot", dalysKelios: "{n} lots", dalysNeskaidomas: "the procurement is not divided into lots", dalysSkaidomas: "the procurement is divided into {n} lots",
      terminas: "The deadline in the notice is {s}, while the SPS schedule says {p}.",
      skelbimoData: "The notice was dispatched on {s}, while the SPS schedule gives {p} as the publication date.",
      trukme: "The notice gives a contract duration of {s} months, while the contract mentions: {p}. If these are different things (e.g. contract validity and works period), that is fine.",
      galiojimas: "The notice requires the tender to remain valid for {s}, while the procurement documents say {p}. The tender validity period must be the same - correct the notice or the procurement conditions.",
      galiojimasTikDok: "the procurement documents say {p}, while the notice does not state the tender validity period", galiojimasDok: "tender form and SPS",
      budas: "The notice gives the procedure as {s}, while the SPS says: {p}.",
      vykdytojas: "The buyer in the notice is {s}, while the SPS heading says {p}.",
      kortele: "On the card the {l} is {k}, while {kur} it is {d}. Update the card or the document.",
      korteleSkelbime: "in the notice", korteleSps: "in the SPS", korteleSalygose: "in the procurement conditions", korteleGrafike: "in the SPS schedule (end of tender submission)",
      savokaSkirtinga: "The procurement conditions name the contracting body differently: {s}. “Perkantysis subjektas” (contracting entity) is the term of the utilities procurement law (PĮ), “Perkančioji organizacija” (contracting authority) - of the public procurement law (VPĮ). Align them with the law that applies to the procurement.",
      savokaPI: "“Perkantysis subjektas” (contracting entity)", savokaVPI: "“Perkančioji organizacija” (contracting authority)", savokaAbi: "both terms (PĮ - {pi}, VPĮ - {vpi} times)",
      savokaNerasta: "no contracting body term (“Perkantysis subjektas”, “Perkančioji organizacija”) found", savokaNeikelta: "term recognition not loaded",
      rezimoSavokos: "The procurement is governed by {r}, but the document contains {s} ({n} times) - a term of the other law. {kaip}",
      rezimoKaipVPI: "Under VPĮ the contracting body is “Perkančioji organizacija” (“Contracting Authority”) or the term defined in the procurement conditions (e.g. “Pirkimo vykdytojas”), and references point to VPĮ articles.",
      rezimoKaipPI: "Under PĮ the contracting body is “Perkantysis subjektas” (“Contracting Entity”).",
      rezimoNuorodos: "The procurement is governed by VPĮ, but the document refers to PĮ articles: {s}. Correct the references to VPĮ.",
      rezimoNuorodaKita: "{pi} (counterpart: {vpi})", rezimoNuorodosNetaikoma: "checked when VPĮ applies (in a PĮ procurement references to VPĮ are possible)",
      prieduTurinys: "A reference to SPS annex {n} stands next to “{f}”, but in the SPS list annex {n} is “{p}”. {kitas}",
      prieduTurinysKitas: "It should probably be annex {m} “{q}”.", prieduTurinysNera: "The SPS list has no such annex - correct the number or add the form.",
      prieduTurinysPast: "only references next to a recognised form are checked",
      darbinisTekstas: "Text remains after the end-of-document line that does not look like part of the procurement conditions (about {n} characters). If it is working text, e.g. a comparison of versions, remove it before publication.",
      darbinisFailas: "The document text mentions a Word file (“{f}”) - working text was probably left in. Remove it before publication.",
      bendras: "The procurement is for several companies ({v}), but these documents do not name all of them: {s}. Check whether the document concerns only that company or needs to be completed.",
      bendrasTik: "“{f}” - only {o}", bendrasGerai: "procurement for several companies: {v}",
      cvpisTerminas: "The deadline in CVP IS is {c}, while {kur} it is {d}. The CVP IS deadline prevails - align them.",
      cvpisTrukme: "The contract duration in CVP IS is {c} months, while {kur} it is {d} months. Align them.",
      cvpisGaliojimas: "The tender validity in CVP IS is {c}, while the procurement documents say {d}. Align them.",
      cvpisGaliojimasVnt: "The tender validity in CVP IS is {c}, while the procurement documents say {d}. The unit differs, so the end date may differ - it is better to state it the same way.",
      cvpisSkelbime: "in the notice", cvpisGrafike: "in the SPS schedule", cvpisSutartyje: "in the contract", cvpisSaltinis: "CVP IS data (VPT)",
      cvpisPaspauskite: "not compared yet - press “Compare with CVP IS data”", cvpisBeNr: "the CVP IS procurement number is unknown (no notice or card with a number)", cvpisNera: "nothing to compare",
      rezimoNezinomas: "the applicable law is unknown (no card, no regime in the notice and no consistent term in the procurement conditions)", rezimoBeDok: "no procurement conditions, forms or annexes",
      rezimoGerai: "no terms of the other law found ({n} documents)",
      rezimoPavPI: "the PĮ term “Perkantysis subjektas”", rezimoPavPIen: "the PĮ term “Contracting Entity”", rezimoPavPIsant: "the abbreviation “PĮ”",
      rezimoPavVPI: "the VPĮ term “Perkančioji organizacija”", rezimoPavVPIen: "the VPĮ term “Contracting Authority”",
      skRezimoNera: "the notice does not show the regime", savokaNevienoda: "the term in the procurement conditions differs or was not found - see “Clarity of documents”",
      rezimasSalygos: "The notice shows {s} signs, while the procurement conditions name the contracting body {d}. Check which law applies and align the documents.",
      punktai: "Clause {n} appears {k} times with different text - both template alternatives were probably left in. Keep one.",
      punktaiNumeracija: "Clause {n} appears {k} times with unrelated content - this looks like a numbering error (different clauses with the same number). Correct the numbers, do not delete the clauses.",
      alternatyvos: "One paragraph has two wordings of the same content, probably template alternatives. Keep one.",
      alternatyvosTiekejai: "Two provisions contradict each other: under one, all suppliers submit the documents; under the other, only the potential winner. Both template alternatives were probably left in - keep one.",
      lentelesEilute: "Reference to row {m} of table {n}, but that table does not have so many rows (rows: {k}).{t}", lentelesEiluteKita: " The reference is in table {t} - check whether it should be table {t}.",
      pvmSuma: "VAT amounts do not add up: {a} excluding VAT plus {b} VAT is {x}, but the amount including VAT is given as {c}.", pvmTarifas: " {t}% VAT on {a} is {y}, but {b} is given.",
      pvmTarifasTik: "The VAT amount does not match the rate: {t}% VAT on {a} is {y}, but {b} is given.",
      laukai: "An unfilled choice field (“{t}”). If the supplier fills it in or it is completed at signature, that is fine.",
      lenteles: "Reference to table {n}, but this document has no table with that caption.",
      priedu_nuorodos: "Reference to SPS annex {n}, but the SPS list of annexes has no such number.",
      kalbuSutapimas: "{r} differs: Lithuanian “{a}”, English “{b}”.{k}",
      kalbuKitur: " The same elsewhere (more places: {n}).",
      nuosTerminas: "The period counted from {i} differs between the technical specification and the contract: contract - “{s}”, TS - “{t}”. Suppliers cannot tell which applies - align the documents.",
      nuosTerminasIlg: "In the technical specification the period counted from {i} is longer than the contract period: contract - “{s}”, TS - “{t}”. Align the documents.",
      nuosUzs: "submission of the order", nuosSut: "entry into force (conclusion) of the contract",
      nuosZalieji: "The SPC says the green requirements are set out {k}, but no signs of environmental requirements were found there (searched: environmental protection, energy efficiency, waste, packaging, eco-label and similar). Put the green requirements where the SPC says or correct the SPC provision.",
      nuosKurTs: "in the technical specification", nuosKurSut: "in the draft contract", nuosKurAbu: "in the technical specification and the draft contract",
      nuosKvalVadyba: "The technical specification sets a management system requirement for the supplier (ISO {s}). Supplier qualification and management system requirements belong in the procurement conditions (SPC tables); the TS describes the subject of the procurement. The SPC does not contain this requirement - if it applies, move it to the SPC.",
      nuosKvalVadybaSps: "The technical specification and the SPC set the same management system requirement for the supplier (ISO {s}), but {k} lacks the words “or equivalent”. Keep the requirement in one place (SPC) or align the wording.",
      nuosKvalPatirtis: "The technical specification contains a supplier experience requirement. Experience requirements are supplier qualification requirements and belong in the procurement conditions (SPC); if the SPC has the same requirement, check that they match.",
      nuosStandartai: "The technical specification refers to standards without the words “or equivalent” (found: {n}; e.g. “{std}”), and there is no general provision that equivalent standards are accepted. Every reference to a standard must be accompanied by the words “or equivalent”.",
      nuosTsPriedas: "The technical specification mentions its Annex {n}{p}, but it was not found among the files of the package or in the specification itself. Add the annex or correct the reference; if the annex is provided separately (e.g. after signing a confidentiality undertaking), say so in the specification.",
      nuosSsPriedas: "The list of annexes in the draft contract names Annex {n} “{p}”, but it was not found in the package. Add the annex or remove it from the list if it does not apply to this procurement.",
      nuosSsPriedasBe: "The list of annexes in the draft contract names “{p}”, but it was not found in the package. Add the annex or remove it from the list if it does not apply to this procurement.",
      nuosKvalData: "The procurement conditions state the date by which qualification or experience must be obtained in two ways: in one place by the deadline for applications, in another by the deadline for tenders. Suppliers cannot tell which date applies - use one.",
      nuosBe: { be_ts: "the package has no technical specification", be_sutarties: "the package has no special conditions of the contract", be_terminu: "no period with the same reference point (from the order or from entry into force of the contract) was found in both the TS and the contract",
        be_teiginio: "the SPC does not say that the green requirements are set out in the TS or the draft contract", be_sps: "the package has no SPC", be_dokumento: "the document named in the SPC (TS or contract) is not in the package",
        be_standartu: "the technical specification has no references to standards", be_ts_priedu: "no clear references to its annexes were found in the technical specification", be_ss_priedu: "no numbered list of annexes (“Priedas Nr. ...”) that could be compared with the files was found in the draft contract",
        archyvas: "the package contains an archive that was not unpacked (7z, rar or similar) - the missing annex may be in it", be_kval_datos: "the procurement conditions do not say by when qualification must be obtained", neikelta: "the consistency check is not loaded" },
      skaiciaiZodziai: "The number and the words differ: “{s}” and “{z}”.{k}",
      skaiciaiKitur: " Elsewhere the same provision is written consistently - check which version applies.",
      grafikas: "SPS schedule dates are out of order: “{a}” ({ad}) after “{b}” ({bd}).",
      netaikoma: "not applicable", nepatikrinta: "not checked", beSkelbimo: "no notice", beSps: "no SPS", beSutarties: "no contract",
      beKorteles: "no card selected", beDuomenu: "not found in the document", punktaiPdf: "not checked in PDF documents (numbers break with the columns) - check the Word file", beGrafiko: "no SPS schedule found", grafikasBeDatu: "the SPS has a schedule section, but no dates were found in its text (the schedule may be an image) - please check it yourself",
      grafikasPavyzdys: "in the generated SPS the schedule dates are template examples; enter the real dates in Word", bePriedu: "no SPS list of annexes found",
      pakeitimoData: "a change notice was loaded - it does not contain the original publication date",
      privNerasta: "Not found: {e}. Searched: {kur}. If it is worded differently or is in another document, that is fine - give the location in the decision note.",
      privNerastaJei: "Not found: {e}. This is stated where applicable - check whether it applies to this procurement.",
      privBeBps: "No BPS in the package, so the required elements were searched only {kur}. Not found ({n}): {s}. If the BPS is provided separately or these elements are in another document, that is fine.",
      privKur: "in the BPS, SPS and notice", privKurBeBps: "in the SPS and notice", privKurVisi: "in all package documents", privKurEbvpd: "in the BPS, SPS, notice and ESPD",
      privNeuzpildyta: "The document has a place for it, but it is empty: {e}. Fill it in before publication.",
      privNd: " In a negotiated procedure without publication the statutory content requirements for procurement documents may be disregarded, so this is for information.",
      privBeDok: "no SPS and no BPS", privNeuzpildytaPast: "the place is there, but empty",
      privDpsSukurimas: "when a DPS is set up, requests to participate are submitted, not tenders - checked in the specific procurement conditions",
      privDpsKonkretus: "Not found: {e}. In the conditions of a specific procurement under a DPS this may be set in the DPS set-up conditions - upload them too and they will be searched as well.",
      privKurDps: "in the DPS conditions and notice",
      privNeikeltas: "the catalogue of required elements is not loaded", privBeBudo: "the procedure is unknown (no card and no notice)", privNeAtviras: "not an open procedure",
      privKiti: "not checked automatically (applies only in certain cases or is checked elsewhere): {s}",
      kvalNeikeltas: "the qualification check is not loaded",
      nkRasta: "A possibly related provision was found: {e} ({c}). Check that it meets the requirement - only words are checked, not content.",
      nkNerasta: "Not found: {e} ({c}). Searched {kur}. Add the provision; if it is worded differently, check manually.",
      nkKur: { sps: "in the SPC and GPC", sutartis: "in the special and general conditions of the contract", sps_sutartis: "in the SPC, GPC and contract conditions", ts: "in the technical specification" },
      nkKurPriedai: ", as well as in the technical specification and annexes", nkKurTsPriedai: " and annexes",
      nkBeDok: "the package has no document ({kur}), not checked: {n}", nkTurinys: "keywords were searched - compliance of content is not assessed",
      nkBeZodziu: "check the other requirements ({n}) yourself using the list in step 4",
      sutNerasta: "Not found in the draft contract: {e}. Searched: {kur}. If it is worded differently or is in another contract document, that is fine - give the location in the decision note.",
      sutNerastaJei: "Not found in the draft contract: {e}. The law requires this only in certain cases - check whether it applies to this contract.",
      sutMazaVerte: "Not found in the draft contract: {e}. The estimated value is below EUR {riba} excluding VAT - these requirements may be disapplied; check that this was decided.",
      sutVpiPerziura: "Not found in the draft contract: {e}. For a contract lasting more than 6 months (including extensions) the Public Procurement Law requires price review, except for variable rate and cost reimbursement pricing - check.",
      sutKur: "in the special and general conditions of the contract", sutKurSs: "in the special conditions of the contract (no general conditions in the package)",
      sutKurBs: "in the general conditions of the contract (no special conditions in the package)",
      sutBeDok: "no draft contract in the package", sutEsmines: "only the essential contract terms are in the package, not the full draft contract", sutNeikeltas: "the catalogue of contract elements is not loaded",
      sutTurinys: "only whether each element is present in the contract is checked; whether its content complies with the law (e.g. pricing rules, payment periods) is not assessed",
      sutTipines: "Public Procurement Law: contracts are concluded using the standard terms approved by the Public Procurement Office, unless they are not applicable or cannot be adapted ({t}) - whether they were used is not assessed",
      laukuPav: { pavadinimas: "title", verte: "value", budas: "procedure", bvpz: "CPV code", dalys: "lots", trukmeMen: "contract duration",
                  pasiulymuTerminas: "tender deadline", paskelbimas: "publication date", vykdytojas: "contracting body", rezimas: "regime", rezimas_salygose: "regime" },
      men: "months"
    }
  };
  function tx(l) { return TXT[l === "en" ? "en" : "lt"]; }
  function sub(s, v) { return String(s).replace(/\{(\w+)\}/g, function (m, k) { return v[k] != null ? v[k] : m; }); }

  /* ---------------------------------------------------------------- pagalbinės */
  var DIAKR = { "ą": "a", "č": "c", "ę": "e", "ė": "e", "į": "i", "š": "s", "ų": "u", "ū": "u", "ž": "z" };
  function be(s) { return String(s || "").toLowerCase().replace(/[ąčęėįšųūž]/g, function (c) { return DIAKR[c]; }); }
  function trumpas(vardas) { return String(vardas || "").split(" › ").pop().split("/").pop(); }
  function kelias(vardas) { return String(vardas || "").split(" › ").join("/"); }
  function vieta(loc, l) { return global.GP_DOK && global.GP_DOK.vieta ? global.GP_DOK.vieta(loc, l) : ""; }
  function kab(s, l) { return l === "en" ? "\u201c" + s + "\u201d" : "\u201e" + s + "\u201c"; }
  function iskarpa(s, n) { s = String(s || "").replace(/\s+/g, " ").trim(); return s.length > (n || 220) ? s.slice(0, (n || 220) - 1) + "…" : s; }
  /* JS \w ir \b lietuviškų raidžių neatpažįsta („Paraiškų gavimas“ su \w* neatitinka) - raidės rašomos klase. */
  var R = "[a-zA-Z0-9ąčęėįšųūžĄČĘĖĮŠŲŪŽ]";
  /* Lentelės eilutės „7.3. | LT tekstas | EN tekstas“ lietuviškas langelis: pirmas, kuris nėra vien punkto numeris. */
  function eurTekstas(n) {
    var s = Math.round(+n || 0).toString(), out = "";
    while (s.length > 3) { out = "\u00a0" + s.slice(-3) + out; s = s.slice(0, -3); }
    return s + out + " EUR";
  }
  function lt(t) {
    var c = String(t || "").split(" | ");
    for (var i = 0; i < c.length; i++) if (!/^\s*\d+(?:\.\d+)*\.?\s*$/.test(c[i])) return c[i].trim();
    return c[0].trim();
  }

  /* Dokumento eilutės su vieta: DOCX - pastraipos ir lentelių eilutės (viena eilutė), PDF - puslapio eilutės. */
  function eilutes(doc) {
    var out = [];
    (doc.blocks || []).forEach(function (b, bi) {
      String(b.text || "").split(/\n/).forEach(function (t, li) {
        t = t.replace(/\s+/g, " ").trim();
        if (t) out.push({ t: t, loc: b.loc, bi: bi, li: li });
      });
    });
    return out;
  }
  /* PDF eilutės sujungtos į punktus (penktas pilotas 2026-12-14): PDF sakinys lūžta per kelias eilutes („... turi būti pateikiami / lietuvių arba
     anglų kalba“), todėl ieškant po eilutę pasiūlymų kalba ir sutarties trukmė buvo „nerasta“. Naujas punktas - nuo numerio („7.3.“) ar raidės
     („a)“); jungiama tik to paties puslapio ir stulpelio bloke. DOCX - kaip `eilutes` (pastraipa ten jau viena eilutė). */
  var PUNKTO_PR = /^(?:\d{1,2}(?:\.\d{1,3}){0,4}\.?\s|\d{1,2}(?:\.\d{1,3}){0,4}\.$|[a-z]\)\s)/;
  function pastraipos(doc) {
    var out = [], dab = null;
    eilutes(doc).forEach(function (e) {
      if (!e.loc || !e.loc.page) { out.push(e); dab = null; return; }
      if (dab && dab.bi === e.bi && !PUNKTO_PR.test(e.t) && dab.t.length < 1500) { dab.t += " " + e.t; return; }
      dab = { t: e.t, loc: e.loc, bi: e.bi, li: e.li };
      out.push(dab);
    });
    return out;
  }
  /* Priedo antraštė tame pačiame faile („Pirkimo sąlygų 2 priedas „...““, „SPS 5 priedas / Annex 5 to the SPC“, „Annex 3 to ...“, „6 priedo priedėlis Nr. 1“):
     DPS sąlygų priedai yra pačiame sąlygų faile (2026-10-22, T4-D7). Sąrašo eilutė („2 priedas – ...;“) ir turinio eilutė su puslapio numeriu - ne antraštė. */
  var PRIEDO_ANTR = /^(?:(?:(?:konkretaus\s+)?pirkimo\s+s[aą]lyg\S*|dps\s+s[aą]lyg\S*|sps)\s+)?(\d{1,2})\s*pried(?:as|o\s+(?:\d+\s*)?pried[eė]lis(?:\s+nr\.?\s*\d+)?)\s*(?:\/\s*(?:annex|appendix)\b.*|\([^)]*\)\s*)?(?:[„"][^“"]*[“"]\s*(?:\([^)]*\))?)?\s*$|^(?:annex|appendix)\s+(?:no\.\s*)?(\d{1,2})\s+(?:to|of)\s+(?:the\s+)?(?:spc|procurement\s+conditions|these\s+conditions)\s*$/i;
  function priedoAntraste(t) {
    var x = String(t || "").replace(/\s+/g, " ").trim();
    if (x.length > 250) return null;
    var m = PRIEDO_ANTR.exec(x);
    return m ? +(m[1] || m[2]) : null;
  }
  function docVieta(doc, e, l) { return { dok: doc.id, failas: trumpas(doc.name), vieta: e ? vieta(e.loc, l) : "", citata: e ? iskarpa(e.t) : "" }; }

  /* Pasiūlymo galiojimas tekste -> { n, vnt: "d" | "dd" | "men" | "sav", tekstas, citata } arba null. Skelbime - eForms laukas
     „Laikotarpis, per kurį pasiūlymas turi išlikti galiojantis: 90 Diena“ (EN „... remain valid: 3 Month“), dokumente - „Pasiūlymas galioja
     90 kalendorinių dienų“, „... galioti ne trumpiau kaip 3 (tris) mėnesius“. */
  function galiojimasTekste(t, skelb, l) {
    var s = be(t).replace(/\s+/g, " ");
    var re = skelb ? /(?:pasiulymas turi islikti galiojantis|tender must remain valid)\s*:?\s*(\d{1,3})\s*([a-z]+)/
                   : /pasiulym[a-z]* (?:turi )?(?:galioja|galioti|galiojimo terminas)[^\d.;]{0,30}?(?:ne trumpiau kaip |ne maziau kaip |iki )?(\d{1,3})\s*(?:\([^)]{1,30}\)\s*)?((?:kalendorin|darbo )?[a-z]+)/;
    var m = re.exec(s);
    if (!m) return null;
    var v = m[2], vnt = /^darbo dien/.test(v) ? "dd" : /^(dien|day|kalendorin)/.test(v) ? "d" : /^(men|month)/.test(v) ? "men" : /^(savait|week)/.test(v) ? "sav" : null;
    if (!vnt) return null;
    var n = +m[1], pav = l === "en" ? { d: ["day", "days", "days"], dd: ["working day", "working days", "working days"], men: ["month", "months", "months"], sav: ["week", "weeks", "weeks"] }[vnt]
      : { d: ["diena", "dienos", "dienų"], dd: ["darbo diena", "darbo dienos", "darbo dienų"], men: ["mėnuo", "mėnesiai", "mėnesių"], sav: ["savaitė", "savaitės", "savaičių"] }[vnt];
    var f = l === "en" ? (n === 1 ? 0 : 1) : n % 10 === 1 && n % 100 !== 11 ? 0 : n % 10 >= 2 && n % 10 <= 9 && (n % 100 < 10 || n % 100 > 20) ? 1 : 2;
    return { n: n, vnt: vnt, tekstas: n + " " + pav[f], citata: String(t).replace(/\s+/g, " ").trim().slice(0, 220) };
  }
  // Tas pats terminas: tas pats vienetas ir skaičius; mėnesiai ir dienos - apytiksliai (3 mėn. ir 90 d.)
  function galiojimasLygus(a, b) {
    if (a.vnt === b.vnt) return a.n === b.n;
    var d = function (x) { return x.vnt === "men" ? x.n * 30 : x.vnt === "sav" ? x.n * 7 : x.vnt === "d" ? x.n : null; };
    var x = d(a), y = d(b);
    return x != null && y != null && Math.abs(x - y) <= 3;
  }

  /* ---------------------------------------------------------------- vaidmenys */
  /* Dokumento vaidmuo pagal failo vardą ir pradžios tekstą (GP_DOK.rusis - tik pagalbinė žyma: tikruose LITGRID
     paketuose „1.1 Bendrosios pirkimo sąlygos (SPS)“ jai yra SPS, o „... draudimo bendrovėms“ - BPS). */
  function vaidmuo(doc) {
    // G-Procure failų vardai žodžius jungia „_“ („26PP-999_Pasiūlymo_forma_...“) - vaidmuo atpažįstamas ir juose (pilotas 2026-11-10)
    // Failų vardai iš „Mac“ ZIP - raidė ir diakritinis ženklas atskirai („ą“ iš dviejų ženklų): suvedama į vieną (2026-12-19)
    var nfc = function (s) { return s && s.normalize ? s.normalize("NFC") : s; };
    var n = be(nfc(trumpas(doc.name))).replace(/_/g, " "), kel = be(nfc(kelias(doc.name))).replace(/_/g, " ");
    var pradzia = be((doc.blocks || []).slice(0, 6).map(function (b) { return b.text; }).join(" ").slice(0, 600));
    if (/ebvpd|espd/.test(kel)) return "ebvpd";
    if (doc.rusis === "Skelbimas" || /contract\s+notice|contest\s+notice|skelbimas\s+apie\s+pirkim/.test(n)) return "skelbimas";
    if (/atsakym|klausim|paaiskinim|patikslinim/.test(n)) return "paaiskinimas";
    // Sutarties dokumentai: „SS ...“, „... sutarties SS / BS“, „Specialiosios Sutarties sąlygos“
    // (ir G-Procure sugeneruoto failo vardas „..._Sutarties-SS_...“ - 2026-10-09)
    var sutarties = /(specialiosios|bendrosios)\s+sutarties\s+salyg|sutarties\s+(specialiosios|bendrosios)\s+salyg|sutarties[\s_-]+(ss|bs)(?![a-z])|\(ss\)|\(bs\)/.test(n);
    if (sutarties) return /bendrosios|(^|[^a-z])bs(?![a-z])|\(bs\)/.test(n) ? "sutartis_bendrosios" : "sutartis";
    if (/^ss\s*\d/.test(n)) return "priedas";                                   // sutarties priedai
    if (/pasiulymo\s+forma|pirminio_galutinio|tender\s+form/.test(n)) return "pasiulymas";
    if (/paraiskos\s+forma|application\s+form/.test(n)) return "paraiska";
    // Sutarties projektas kitu vardu (2026-12-19, 7 iš 21 tikro paketo buvo „Kitas priedas“, todėl sutarties patikros nevyko): „3 priedas. Sutarties
    // projektas“, „Sutarties spec. sąlygos“, „Esminės sutarties sąlygos“. Trišalė sutartis dėl tiesioginio atsiskaitymo - sutarties priedas
    if (!/trisal|tiesiogin|techni\w+\s+specifikacij/.test(n) && /sutarties\s+projekt|sutarties\s+spec(?:\.|ialios)?\s+salyg|esmines\s+(\(\w+\)\s+)?sutarties\s+salyg/.test(n)) return "sutartis";
    if (/bendrosios\s+pirkimo\s+salyg|\bbps\b/.test(n)) return "bps";
    if (/specialiosios\s+pirkimo\s+salyg/.test(n) || (/\bsps\b/.test(n) && !/\bsps\s*\d/.test(n))) return "sps";
    if (/^\s*(sps\s*)?\d{1,2}(\s*priedas|\.)?\s*(\.|\s)\s*techni\w+\s+specifikacij|^\s*(sps\s*)?\d{1,2}\s*priedas\.?\s+techni\w+\s+(specifikacij|uzduot)|^techni\w+\s+(specifikacij|uzduot)|\stu\.pdf$/.test(n)) return "ts";
    // „5_SPS 3 priedas. TS (aktuali redakcija 2026-08-26).docx“ (peržiūra 2026-12-19: buvo „Kitas priedas“, tikrinta senoji); „TS 1 priedas“ - ne
    if (/pried(as|o)\.?\s+ts(?![a-z])(?!\W*(\d|pried))/.test(n)) return "ts";
    // „3 priedas. Mokymų TS projektas.docx“, „4 priedas. WiFi TS.docx“ (2026-12-31: 5 iš 70 paketų TS nebuvo tikrinama)
    if (/^\s*(sps\s*)?\d{1,2}\s*(priedas|annex)(?![a-z]).*[^a-z.\d]ts(?![a-z])(?!\W*(\d{1,2}(?!\d)|pried))/.test(n)) return "ts";
    if (/techni\w+\s+specifikacij/.test(n) && !/pried(as|o)\s+nr|\d\s+priedo\s+\d/.test(n)) return "ts";
    if (/specialiosios\s+pirkimo\s+salygos/.test(pradzia)) return "sps";
    if (/bendrosios\s+pirkimo\s+salygos/.test(pradzia)) return "bps";
    // DPS sąlygos (2026-10-07): „... SIEKIANT SUKURTI DINAMINĘ PIRKIMO SISTEMĄ, SĄLYGOS“, „KONKRETAUS PIRKIMO „X“, ATLIEKAMO DINAMINĖS
    // PIRKIMO SISTEMOS „Y“ PAGRINDU, SĄLYGOS“ - pirkimo sąlygos (šablonų rinkinyje - „DPS sąlygos“), todėl vaidmuo SPS
    if (/siekiant\s+sukurti\s+dinamine\s+pirkimo\s+sistema|with\s+an\s+aim\s+of\s+creating\s+a\s+dynamic|konkretaus\s+pirkimo[\s\S]{0,300}dinamines\s+pirkimo\s+sistemos[\s\S]{0,300}pagrindu/.test(pradzia)) return "sps";
    if (/pried|annex/.test(n)) return "priedas";
    return "kita";
  }

  /* Pagrindinis kiekvieno vaidmens dokumentas: skelbimui - naujausias pagal išsiuntimo datą ir versiją. */
  function skelbimoInfo(doc) {
    var t = (doc.blocks || []).map(function (b) { return b.text; }).join("\n");
    var d = /Skelbimo\s+i[šs]siuntimo\s+data\s*:\s*(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2}))?/i.exec(t);
    var v = /Skelbimo\s+identifikatorius\s*\/\s*versija\s*:\s*\S+(?:\s+\S+){0,5}?\s+(\d{2})\s*$/im.exec(t);
    return { tekstas: t, issiusta: d ? d[3] + "-" + d[2] + "-" + d[1] + (d[4] ? "T" + d[4] + ":" + d[5] : "") : "", versija: v ? +v[1] : 0, citata: d ? d[0] : "" };
  }
  function pagrindiniai(docs, vaidmenys) {
    var P = {}, grupes = {};
    docs.forEach(function (d) { var r = vaidmenys[d.id]; (grupes[r] = grupes[r] || []).push(d); });
    Object.keys(grupes).forEach(function (r) {
      var g = grupes[r].filter(function (d) { return (d.blocks || []).length; });
      if (!g.length) return;
      if (r === "skelbimas") {
        g.sort(function (a, b) { var x = skelbimoInfo(a), y = skelbimoInfo(b); return (y.issiusta || "").localeCompare(x.issiusta || "") || y.versija - x.versija; });
      } else if (r === "sps" || r === "bps" || r === "sutartis" || r === "ts") {
        // Kelių kandidatų atveju - tas, kurio pradžioje yra dokumento antraštė, o tada - ilgiausias
        var ant = { sps: /specialiosios\s+pirkimo\s+salygos/, bps: /bendrosios\s+pirkimo\s+salygos/, sutartis: /sutart/, ts: /techni\w+\s+(specifikacij|uzduot)/ }[r];
        var antr = function (d) { return ant.test(be((d.blocks || []).slice(0, 4).map(function (x) { return x.text; }).join(" "))) ? 1 : 0; };
        // Kelios pilnos to paties dokumento redakcijos (ketvirtas pilotas 2026-12-07: ZIP su „Specialiosios Pirkimo sąlygos.docx“ ir atskiras
        // „5_SPS aktuali redakcija 2025 09 11.docx“ - iki tol tyliai imta senoji): pirmiau pažymėta aktuali redakcija, tada pakeista ar
        // patikslinta, tada naujausia data failo varde (tik SPS). Tik tarp pilnų dokumentų (ne trumpesnių už pusę ilgiausio - pakeitimų sąrašas
        // „SPS pakeitimai.docx“ nėra visas dokumentas); kitaip - kaip iki tol
        var maks = Math.max.apply(null, g.map(function (d) { return d.blocks.length; }));
        var red = function (d) {
          var v = global.GP_DOK && global.GP_DOK.versijosPozymiai ? global.GP_DOK.versijosPozymiai(trumpas(d.name)) : {};
          return { pilnas: d.blocks.length >= maks / 2, aktuali: v.aktualiRedakcija ? 1 : 0, keista: v.pakeitimas || v.paaiskinimas ? 1 : 0, data: v.data || "" };
        };
        g.sort(function (a, b) {
          var x = red(a), y = red(b);
          // Techninė specifikacija (peržiūra 2026-12-19) - tik pagal žymą varde: vien data gali skirti atskirų dalių specifikacijas
          if ((r === "sps" || r === "ts") && x.pilnas && y.pilnas) {
            var v = y.aktuali - x.aktuali || y.keista - x.keista || (r === "sps" ? y.data.localeCompare(x.data) : 0);
            if (v) return v;
          }
          return antr(b) - antr(a) || b.blocks.length - a.blocks.length;
        });
        if ((r === "sps" || r === "ts") && g.length > 1) {
          var p0 = red(g[0]), p1 = red(g[1]);
          P[r + "Kodel"] = !p0.pilnas || !p1.pilnas ? "ilgis" : p0.aktuali > p1.aktuali ? "aktuali" : p0.keista > p1.keista ? "keista" : r === "sps" && p0.data > p1.data ? "data" : "ilgis";
        }
      }
      P[r] = g[0];
      P[r + "Visi"] = g;
    });
    return P;
  }

  /* ---------------------------------------------------------------- faktai iš SPS */
  /* Grafikas PDF dokumente (penktas pilotas 2026-12-14): lentelės PDF tekste nėra, tik eilutės „Reception of Applications 2027-01-12“ (dvikalbėje
     SPS datos - angliškame stulpelyje). Grafiku laikomos bent trys tokios eilutės tame pačiame puslapio stulpelyje, tarp jų - paraiškų ar
     pasiūlymų gavimas. Ilgas etapas, perkeltas į kitą eilutę, sujungiamas, kai tęsinys prasideda mažąja raide. */
  function pdfGrafikas(E) {
    var blokai = {}, tvarka = [];
    E.forEach(function (e, i) {
      if (!e.loc || !e.loc.page || e.loc.table) return;
      var m = /^(\S.{2,110}?)\s+(\d{4}-\d{2}-\d{2})(?:\s*[-\u2013]\s*(\d{4}-\d{2}-\d{2}))?$/.exec(e.t);
      if (!m) return;
      var et = m[1].replace(/^\d{1,2}(?:\.\d{1,3})*\.?\s+/, ""), pr = E[i - 1];
      if (/^\p{Ll}/u.test(et) && pr && pr.bi === e.bi && !/\d{4}-\d{2}-\d{2}$/.test(pr.t)) et = pr.t.replace(/^\d{1,2}(?:\.\d{1,3})*\.?\s+/, "") + " " + et;
      if (!/\p{L}{4}/u.test(et)) return;
      if (!blokai[e.bi]) { blokai[e.bi] = []; tvarka.push(e.bi); }
      blokai[e.bi].push({ etapas: et.trim(), data: m[3] || m[2], nuo: m[2], e: e });
    });
    var tinka = tvarka.map(function (b) { return blokai[b]; }).filter(function (g) { return g.length >= 3 && g.some(function (x) { return arGavimas(x.etapas); }); });
    return tinka[0] || [];
  }
  // Pirmasis paraiškų ar pasiūlymų terminas grafike (galutinių pasiūlymų ir kvietimų - ne); angliškai - dvikalbės SPS stulpelis
  function arGavimas(t) {
    return (/(parai[šs]k|pasi[ūu]lym)[a-ząčęėįšųūž]*\s+(gavimas|rengimas|pateikimas|pri[ėe]mimas)/i.test(t) && !/galutin|kvietim/i.test(t)) ||
      (/\b(?:reception|receipt|submission|receiving)\s+of\s+(?:the\s+)?(?:initial\s+)?(?:applications?|tenders?|requests?\s+to\s+participate)/i.test(t) && !/\bfinal\b|\bcall\b|invitation/i.test(t));
  }
  function arSkelbimas(t) { return /skelbim|contract\s+notice|publication\s+of\s+the\s+notice/i.test(t); }
  function spsFaktai(doc) {
    var E = eilutes(doc), f = { eil: E };
    // Antraštė ir pavadinimas: po „SPECIALIOSIOS PIRKIMO SĄLYGOS“ iki datos ar „TURINYS“
    for (var i = 0; i < Math.min(E.length, 25); i++) {
      if (!/specialiosios\s+pirkimo\s+salygos/.test(be(E[i].t))) continue;
      f.antraste = E[i];
      var org = global.GP_ORG ? global.GP_ORG.rask(E[i].t) || (i > 0 ? global.GP_ORG.rask(E[i - 1].t) : null) : null;
      if (org) f.organizacija = { id: org.id, pav: org.pavadinimas, e: E[i] };
      var pav = [], pe = null;
      for (var j = i + 1; j < Math.min(E.length, i + 6); j++) {
        var t = lt(E[j].t);
        if (/^(turinys|contents)\b/i.test(t) || /^\d{4}\s*m\.\s|^\d{4}-\d{2}-\d{2}$/.test(t)) break;
        pav.push(t); pe = pe || E[j];
      }
      if (pav.length) f.pavadinimas = { t: pav.join(" "), e: pe };
      break;
    }
    // Būdas ir pirkimo rūšis
    E.forEach(function (e) {
      var t = lt(e.t);
      var m = /^(?:\d+(?:\.\d+)*\.?\s+)?Vykdom\w+\s+(skelbiamos\s+derybos|atviras\s+konkursas|ribotas\s+konkursas|neskelbiamos\s+derybos|konkurencinis\s+dialogas)/i.exec(t);
      if (m && !f.budas) f.budas = { t: m[1].toLowerCase(), e: e };
      var r = /Vykdomas\s+(supaprastintas|tarptautin\w*)\s+pirkimas/i.exec(t);
      if (r && !f.rusis) f.rusis = { t: /^supapr/i.test(r[1]) ? "supaprastintas" : "tarptautinis", e: e };
    });
    // Dalys
    E.forEach(function (e) {
      var t = lt(e.t);
      if (f.dalys) return;
      if (/dalis\s+neskaidomas|neskaidomas\s+[iį]\s+dal/i.test(t)) f.dalys = { n: 0, e: e };
      else { var m = /skaidomas\s+[iį]\s+(\d+)\s+(?:\(\S+\)\s+)?dal/i.exec(t); if (m) f.dalys = { n: +m[1], e: e }; }
    });
    // Pasiūlymų kalba
    f.kalbos = [];
    var KALBA = "(?:lietuvi[ųu]|angl[ųu]|vokie[čc]i[ųu]|lenk[ųu]|latvi[ųu]|est[ųu]|rus[ųu]|pranc[ūu]z[ųu])";
    var FRAZE = new RegExp("(" + KALBA + "(?:\\s*(?:,|arba|ir|bei|ar)\\s*" + KALBA + ")*)\\s+kalb(?:a|omis|ą)\\b", "gi");
    pastraipos(doc).forEach(function (e) {
      var t = lt(e.t);
      if (!/kalb/i.test(t) || !/pateik/i.test(t)) return;
      var m, nuo = 0; FRAZE.lastIndex = 0;
      while ((m = FRAZE.exec(t))) {
        var subjektas = t.slice(nuo, m.index); nuo = m.index + m[0].length;
        var kalbos = [];
        if (/lietuvi/i.test(m[1])) kalbos.push("lt");
        if (/angl/i.test(m[1])) kalbos.push("en");
        if (/vokie/i.test(m[1])) kalbos.push("de");
        if (/lenk/i.test(m[1])) kalbos.push("pl");
        if (/latvi/i.test(m[1])) kalbos.push("lv");
        if (/est[ųu]/i.test(m[1])) kalbos.push("et");
        if (/rus[ųu]/i.test(m[1])) kalbos.push("ru");
        if (/pranc/i.test(m[1])) kalbos.push("fr");
        var pasiulymui = /pasi[ūu]lym|parai[šs]k/i.test(subjektas) && !/^\W*kiti\s+dokument/i.test(subjektas.replace(/^[\s,;]+/, ""));
        f.kalbos.push({ pasiulymui: pasiulymui, kalbos: kalbos, e: e });
      }
    });
    // Grafikas: lentelės eilutės, kurių paskutinis langelis - data arba laikotarpis „nuo - iki“ (pilotas 2026-11-10: G-Procure įterptas grafikas
    // iš kortelės - „2026-09-30 - 2026-10-12“; iki tol tokios eilutės buvo neskaitomos ir patikra sakė „SPS grafiko nerasta“). Laikotarpiui
    // data - pabaiga (su ja lyginamas pasiūlymų terminas), nuo - pradžia (paskelbimo data, datų tvarka)
    f.grafikas = [];
    E.forEach(function (e) {
      var c = e.t.split(" | "), pask = c[c.length - 1].trim();
      var m = /^(\d{4}-\d{2}-\d{2})(?:\s*[-\u2013]\s*(\d{4}-\d{2}-\d{2}))?$/.exec(pask);
      if (!m || c.length < 2 || !e.loc || !e.loc.table) return;
      var et = c.filter(function (x) { return !/^\d+(?:\.\d+)*\.?$/.test(x.trim()); })[0] || "";
      if (et === pask) return;
      f.grafikas.push({ etapas: et.trim(), data: m[2] || m[1], nuo: m[1], e: e });
    });
    if (!f.grafikas.length) f.grafikas = pdfGrafikas(E);
    // Grafiko skyriaus įvadinis sakinys (ne turinio eilutė): be datų - grafikas greičiausiai įdėtas paveikslėliu (peržiūra 2026-12-19)
    f.grafikoSkyrius = E.some(function (e) { return /pateikiamas preliminarus[^.]{0,60}grafik/.test(be(lt(e.t))); });
    // Priedų sąrašas: „N priedas – Pavadinimas“ (ir be brūkšnio, kai pavadinimas didžiąja raide: LITGRID ND ir SSD SPS - „10 priedas Ekonomiškai ...“)
    f.priedai = [];
    E.forEach(function (e) {
      var t = lt(e.t);
      var m = /^(\d{1,2})\s+priedas\s*(?:[–-]\s*|(?=[A-ZĄČĘĖĮŠŲŪŽ„]))(.{3,})$/.exec(t);
      if (m && !f.priedai.some(function (p) { return p.n === +m[1]; })) f.priedai.push({ n: +m[1], pav: m[2].replace(/\s*\(.*$/, "").replace(/[.\s]+$/, ""), e: e });
    });
    // Priedai tame pačiame faile (DPS sąlygos): jų antraštės dokumento tekste
    f.vidiniai = {};
    E.forEach(function (e) { if (e.loc && e.loc.table) return; var n = priedoAntraste(lt(e.t)); if (n) f.vidiniai[n] = f.vidiniai[n] || e; });
    f.dps = !!(global.GP_PRIVALOMI && global.GP_PRIVALOMI.dpsDokumentas(doc));
    return f;
  }

  /* ---------------------------------------------------------------- faktai iš sutarties */
  function sutartiesTrukmes(doc) {
    var out = [];
    var prid = function (n, vnt, tekstas, e) {
      var men = /^met/i.test(vnt) ? +n * 12 : +n;
      if (men > 0 && men <= 600) out.push({ men: men, e: e, tekstas: iskarpa(tekstas, 160) });
    };
    eilutes(doc).forEach(function (e) {
      // Visi langeliai: sutarčių lentelėse „pavadinimas | turinys“, o terminas - turinyje; „[Sąvoka 1.1.2.4. punktas]“ turi taškų
      var t = e.t, m, re = new RegExp("(?:(?:prek" + R + "+\\s+tiekimo|darb" + R + "+\\s+atlikimo|paslaug" + R + "+\\s+teikimo|sutarties\\s+(?:galiojimo|vykdymo))\\s+terminas(?:\\s*\\[[^\\]]{0,60}\\])?[^.:\\[|]{0,60}?(?::|–|-|negali\\s+b[ūu]ti\\s+ilgesnis\\s+kaip|yra)|sutartis\\s+galioja)\\s*(\\d{1,3})\\s*(?:\\([^)]{0,40}\\)\\s*)?(m[ėe]n" + R + "*|met" + R + "*)", "gi");
      while ((m = re.exec(t))) prid(m[1], m[2], m[0], e);
    });
    // „Sutartis ... galioja iki visiško įsipareigojimų įvykdymo, bet ne ilgiau nei 38 mėnesius“ ir
    // „Paslaugos teikiamos iki ..., bet ne ilgiau kaip iki 18 (aštuoniolika) mėnesių nuo Sutarties įsigaliojimo“ (penktas pilotas 2026-12-14)
    pastraipos(doc).forEach(function (e) {
      var N = "\\s+ne\\s+ilgiau(?:\\s+(?:kaip|nei))?(?:\\s+iki)?\\s+(\\d{1,3})\\s*(?:\\([^)]{0,40}\\)\\s*)?(m[ėe]n" + R + "*|met" + R + "*)";
      var m = new RegExp("sutartis(?:[^.|]{0,120}\\s)?\\s*galioja[^.|]{0,200}?" + N, "i").exec(e.t) ||
              new RegExp("(?:paslaugos|prek[ėe]s|darbai)\\s+(?:yra\\s+)?(?:teikiam|tiekiam|atliekam)" + R + "+[^.|]{0,200}?" + N + "\\s+nuo\\s+(?:šios\\s+)?sutarties\\s+(?:[iį]sigalioj|pasira[šs]y|sudary)" + R + "*", "i").exec(e.t);
      if (m) prid(m[1], m[2], m[0], e);
    });
    return out;
  }

  /* ---------------------------------------------------------------- aiškumas */
  var PUNKTAS = /^(\d{1,2}(?:\.\d{1,3}){1,4})\.?\s+(\S.*)$/, PUNKTAS_PR = /^\s*\d{1,2}(?:\.\d{1,3}){1,4}\.?\s+/;
  var LAUKAI = /Pasirinkite elementą|Choose an item|Spustelėkite arba bakstelėkite čia|Click or tap here to enter text|Įveskite tekstą/i;
  function aiskumoRadiniai(doc, l, sps) {
    var X = tx(l), out = { punktai: [], alternatyvos: [], laukai: [], lenteles: [], priedu_nuorodos: [] };
    var E = eilutes(doc), docx = /^(docx|odt)$/i.test(doc.ext || "");
    // Pasikartojantys punktų numeriai (tik DOCX: PDF eilutėse numeriai lūžta kartu su stulpeliais)
    if (docx) {
      // Kiekvienas priedas tame pačiame faile turi savo numeraciją (DPS sąlygų 2 priedo „3.1.“ - ne pagrindinio teksto alternatyva; T4-D7)
      var pagal = {}, sritis = 0;
      (doc.blocks || []).forEach(function (b) {
        var t = String(b.text || "").split("\n")[0].split(" | ")[0].trim();
        if (!(b.loc && b.loc.table) && priedoAntraste(lt(t))) { sritis++; return; }
        var m = PUNKTAS.exec(t);
        if (!m) return;
        var raktas = sritis + "|" + m[1];
        (pagal[raktas] = pagal[raktas] || []).push({ b: b, tekstas: m[2], n: m[1], visas: String(b.text || "").replace(PUNKTAS_PR, "") });
      });
      Object.keys(pagal).forEach(function (raktas) {
        var g = pagal[raktas], n = g[0].n;
        if (g.length < 2) return;
        var skirtingi = g.filter(function (x, i) { return g.findIndex(function (y) { return be(y.tekstas) === be(x.tekstas); }) === i; });
        if (skirtingi.length < 2) return;
        // Šablono alternatyvos - to paties punkto variantai, todėl jų žodžiai iš esmės tie patys; skirtingo turinio punktai su tuo pačiu
        // numeriu - numeracijos klaida (pilotas 2026-11-10: paskelbtos sutarties „15.2. Priedas Nr. 2 ...“ ir „15.2. Priedas Nr. 3 Pasiūlymas“,
        // o patarimas „palikite vieną“ būtų pašalinęs sutarties priedą)
        // Priedų sąrašo eilutės su skirtingais priedų numeriais („15.5. Priedas Nr. 6 ...“ ir „15.5. Priedas Nr. 7 ...“) - skirtingi priedai, nors jų
        // pavadinimai panašūs (vienašalė ir dvišalė forma): patarimas „palikite vieną“ pašalintų sutarties priedą (tarptautinio pirkimo patikra 2027-01-02)
        var priedoNr = function (t) { var m = /^pried\S*\s+(?:nr\.?\s*)?(\d{1,2})(?!\d)/.exec(be(t).trim()); return m ? m[1] : null; };
        var panasus = function (a, b) {
          var pa = priedoNr(a), pb = priedoNr(b);
          if (pa && pb && pa !== pb) return false;
          var za = zodziai(a), zb = zodziai(b), bendri = za.filter(function (w) { return zb.indexOf(w) >= 0; }).length;
          var visi = za.length + zb.length - bendri;
          return visi > 0 && bendri / visi >= 0.25;
        };
        // lyginamas visas eilutės tekstas (lentelėje - visi langeliai): „15.2. Priedas Nr. 2“ ir „15.2. Priedas Nr. 3“ pirmame langelyje vienodi
        var numeracija = !skirtingi.some(function (x, i) { return skirtingi.some(function (y, j) { return j > i && panasus(x.visas, y.visas); }); });
        out.punktai.push({ n: n, k: g.length, numeracija: numeracija, vietos: g.slice(0, 3).map(function (x) { return docVieta(doc, { loc: x.b.loc, t: x.b.text.split("\n")[0] }, l); }) });
      });
      // Dvi to paties turinio formuluotės vienoje pastraipoje (eilučių lūžis pastraipos viduje)
      (doc.blocks || []).forEach(function (b) {
        if (b.loc && b.loc.table) return;
        // GP_DOK eilutės lūžį pastraipos viduje (Word Shift+Enter) rašo „ / “
        var ls = String(b.text || "").split(/\n| \/ /).map(function (x) { return x.trim(); }).filter(Boolean);
        for (var i = 1; i < ls.length; i++) {
          var a = be(ls[i - 1].replace(PUNKTAS, "$2")).replace(/[^a-z0-9]+/g, " ").trim().split(" "), c = be(ls[i]).replace(/[^a-z0-9]+/g, " ").trim().split(" ");
          if (ls[i - 1].length < 40 || ls[i].length < 40 || /^(\d|[-•–])/.test(ls[i])) continue;
          if (a.slice(0, 2).join(" ") === c.slice(0, 2).join(" ") && a[0].length > 3) {
            out.alternatyvos.push({ vietos: [docVieta(doc, { loc: b.loc, t: ls[i - 1] }, l), docVieta(doc, { loc: b.loc, t: ls[i] }, l)] });
            break;
          }
        }
      });
    }
    // Gretimos pastraipos prieštarauja: dokumentų prašoma iš visų tiekėjų ir tik iš galimo laimėtojo (SPS 3.1 p. šablono variantai; 2027-01-02)
    var visuR = /(?:^|[^a-z])(?:visu|is visu|visi) tiekej/, tikR = /tik (?:is )?(?:galim|to )?\S*\s?(?:tiekejo|laimetojo)/, prasoR = /pras\S* pateikti|turi pateikti|privalo pateikti/;
    var tSak = pastraipos(doc).map(function (e) { return e.loc && e.loc.table ? [] : e.t.split(/\.\s+(?=\p{Lu})/u).filter(function (x) { return prasoR.test(be(x)); }).map(function (x) { return { t: x, loc: e.loc }; }); });
    tSak.forEach(function (g, i) {
      var kiti = g.concat(tSak[i + 1] || [], tSak[i + 2] || []);
      g.forEach(function (x, j) {
        var y = kiti.slice(j + 1).filter(function (z) {
          var a = be(x.t), b = be(z.t);
          if (!((visuR.test(a) && !tikR.test(a) && tikR.test(b)) || (visuR.test(b) && !tikR.test(b) && tikR.test(a)))) return false;
          var za = zodziai(a), zb = zodziai(b), bendri = za.filter(function (w) { return zb.indexOf(w) >= 0; }).length;
          return bendri >= 5 && bendri / Math.min(za.length, zb.length) >= 0.6;
        })[0];
        if (y) out.alternatyvos.push({ tiekejai: true, vietos: [docVieta(doc, x, l), docVieta(doc, y, l)] });
      });
    });
    // Neužpildyti pasirinkimo laukai
    E.forEach(function (e) {
      var m = LAUKAI.exec(e.t);
      if (m) out.laukai.push({ t: m[0], vietos: [docVieta(doc, e, l)] });
    });
    // Nuorodos į lenteles, kurių antraštės šiame dokumente nėra
    var antrastes = {};
    E.forEach(function (e) { var m = /^(\d{1,2})\s+lentel[ėe](?![a-ząčęėįšųūž])/i.exec(lt(e.t)); if (m) antrastes[m[1]] = 1; });
    if (Object.keys(antrastes).length) {
      var matyta = {};
      E.forEach(function (e) {
        var re = /(^|[^\w.])((?:SPS\s+)?)(\d{1,2})\s+lentel(?:ės|ėje|ę|e|ėse)(?![a-ząčęėįšųūž])/gi, m;
        while ((m = re.exec(e.t))) {
          var pries = be(e.t.slice(Math.max(0, m.index - 30), m.index + m[1].length));
          if (/(specifikacij|formos|sutarties|priedo|bps|salygu|aprase|ts)\w*\s*$/.test(pries)) continue;
          if (antrastes[m[3]] || matyta[m[3]]) continue;
          matyta[m[3]] = 1;
          out.lenteles.push({ n: m[3], vietos: [docVieta(doc, e, l)] });
        }
      });
    }
    // Nuoroda į lentelės eilutę, kurios toje lentelėje nėra („SPS 3 lentelės 7 eilutės (a) punkte“, kai 3 lentelėje - 2 eilutės; 2027-01-02).
    // Eilučių skaičius - visos lentelės eilutės po antraštės, todėl klaidingai pažymėti negali (numeruotų eilučių ne daugiau)
    var lentNr = {}, lentEil = {}, pask = null;
    (doc.blocks || []).forEach(function (b) {
      if (b.loc && b.loc.table) {
        if (pask) { lentNr[b.loc.table] = pask; pask = null; }
        var nL = lentNr[b.loc.table];
        if (nL && !/^eil\.?\s*nr/.test(be(b.text).trim()) && / \| /.test(b.text)) lentEil[nL] = (lentEil[nL] || 0) + 1;
        else if (nL && b.text && !/^eil\.?\s*nr/.test(be(b.text).trim()) && b.text !== b.text.toUpperCase()) lentEil[nL] = (lentEil[nL] || 0) + 1;
        return;
      }
      var m = /^(\d{1,2})\s+lentel[ėe](?![a-ząčęėįšųūž])/i.exec(lt(String(b.text || "").trim()));
      if (m) pask = m[1]; else if (String(b.text || "").trim()) pask = null;
    });
    var eilMatyta = {};
    E.forEach(function (e) {
      var re = /(\d{1,2})\s+lentelės\s+(\d{1,2})\s+eilut(?![a-ząčęėįšųūž]*\s*-)/gi, m;
      while ((m = re.exec(e.t))) {
        var pries = be(e.t.slice(Math.max(0, m.index - 30), m.index));
        if (/(specifikacij|formos|sutarties|priedo|bps|aprase|ts)\w*\s*$/.test(pries)) continue;
        if (!lentEil[m[1]] || +m[2] <= lentEil[m[1]] || eilMatyta[m[1] + "|" + m[2]]) continue;
        eilMatyta[m[1] + "|" + m[2]] = 1;
        var cia = e.loc && e.loc.table ? lentNr[e.loc.table] : null;
        out.lenteles.push({ n: m[1], m: m[2], k: lentEil[m[1]], kita: cia && cia !== m[1] && lentEil[cia] >= +m[2] ? cia : "", vietos: [docVieta(doc, e, l)] });
      }
    });
    // Nuorodos į SPS priedus, kurių sąraše nėra (tik kai sąrašas rastas)
    if (sps && sps.priedai && sps.priedai.length) {
      var nr = {}; sps.priedai.forEach(function (p) { nr[p.n] = 1; });
      var buvo = {};
      E.forEach(function (e) {
        var re = new RegExp("\\bSPS\\s+(?:(\\d{1,2})\\s+pried" + R + "*|pried" + R + "*\\s+Nr\\.\\s*(\\d{1,2}))", "gi"), m;
        while ((m = re.exec(e.t))) {
          var n = m[1] || m[2];
          if (nr[n] || buvo[n]) continue;
          buvo[n] = 1;
          out.priedu_nuorodos.push({ n: n, vietos: [docVieta(doc, e, l)] });
        }
      });
    }
    return out;
  }

  /* „... be PVM: X / PVM 21 proc.: Y / ... su PVM: Z“ iš eilės (viename langelyje ar gretimose pastraipose) */
  function pvmTrejetai(doc) {
    var t = "", nuo = [], out = [], S = "(\\d{1,3}(?:[ \u00a0\u202f.]\\d{3})+(?:,\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?)(?![\\d])";
    (doc.blocks || []).forEach(function (b) { nuo.push({ n: t.length, b: b }); t += String(b.text || "") + "\n"; });
    var re = new RegExp("be PVM\\)?\\s*:\\s*" + S + "[^:]{0,200}?[\\n);,|/.]\\s*PVM([^:\\n]{0,25})?:\\s*" + S + "[^:]{0,260}?su PVM\\)?\\s*:\\s*" + S, "g"), m;
    while ((m = re.exec(t))) {
      var v = [m[1], m[3], m[4]].map(function (x) { return global.GP_MONEY.parseEUR(x); }), b = nuo.filter(function (x) { return x.n <= m.index; }).pop().b, tr = /(\d{1,2})\s*(?:proc|%)/.exec(m[2] || "");
      if (v.every(function (x) { return typeof x === "number" && isFinite(x); }) && v[0] > 0) out.push({ be: v[0], pvm: v[1], su: v[2], t: tr ? +tr[1] : null, b: b, cit: t.slice(t.indexOf("PVM" + (m[2] || "") + ":", m.index + 5)).split("\n")[0] });
    }
    return out;
  }

  /* ---- Penktas pilotas (2026-12-14, naudotojo „Taip, taisykite viską“) ---- */
  /* Formos, į kurias SPS tekste rodoma priedo numeriu. Tik aiškūs pavadinimai: tas pats žodis nuorodoje ir priedų sąraše. */
  var FORMOS = [
    { id: "valdymas", pav: ["informacija apie valdymo ar priežiūros organus", "information on management or supervisory bodies"], re: /valdymo ar prieziuros org/g },
    { id: "konfidencialumas", pav: ["konfidencialumo įsipareigojimas", "confidentiality commitment"], re: /konfidencialumo isipareigoj/g },
    { id: "konfinfo", pav: ["konfidenciali informacija", "confidential information"], re: /konfidenciali\w* informacij/g },
    { id: "derybos", pav: ["pasiūlymai dėl derėtinų sąlygų", "suggestions for negotiated conditions"], re: /deretinu salyg/g },
    { id: "metodika", pav: ["vertinimo metodika", "evaluation methodology"], re: /vertinimo metodik|ekonominio naudingumo vertinim/g },
    { id: "ebvpd", pav: ["EBVPD", "ESPD"], re: /ebvpd|europos bendr\w* viesuju pirkimu dokument/g },
    { id: "paraiska", pav: ["paraiškos forma", "application form"], re: /paraiskos form/g },
    { id: "pasiulymas", pav: ["pasiūlymo forma", "tender form"], re: /pasiulymo form/g },
    { id: "ts", pav: ["techninė specifikacija", "technical specification"], re: /technin\w* specifikacij/g },
    { id: "sutartis", pav: ["sutarties projektas", "draft contract"], re: /sutarties projekt/g },
    { id: "nacsaug", pav: ["nacionalinio saugumo deklaracija", "national security declaration"], re: /nacionalinio saugumo[^.]{0,60}deklaracij/g }
  ];
  function formosTekste(t) {
    var s = be(t), out = [];
    FORMOS.forEach(function (f) { var m; f.re.lastIndex = 0; while ((m = f.re.exec(s))) out.push({ f: f, nuo: m.index, iki: m.index + m[0].length }); });
    return out.sort(function (a, b) { return a.nuo - b.nuo; });
  }
  /* „... forma (SPS 3 priedas)“: forma, įvardyta iškart prieš skliaustus (iki 60 ženklų, tame pačiame sakinyje), turi būti to numerio priedo
     pavadinime. Kai priedo pavadinime atpažįstamos formos nėra, - netikrinama (nespėjama). */
  function tekstuRinkinys(doc) { var z = {}; pastraipos(doc).forEach(function (e) { var t = be(e.t).trim(); if (t.length >= 25) z[t] = 1; }); return z; }
  function tosPaciosDalis(a, b) { var k = Object.keys(b); return k.length ? k.filter(function (t) { return a[t]; }).length / k.length : 0; }
  function prieduTurinys(doc, sps, l) {
    var out = [], tikrinta = 0, buvo = {};
    if (!sps || !sps.priedai.length) return { radiniai: out, tikrinta: 0 };
    var pagal = {};
    sps.priedai.forEach(function (p) { pagal[p.n] = { p: p, f: formosTekste(p.pav).map(function (x) { return x.f.id; }) }; });
    pastraipos(doc).forEach(function (e) {
      // „užpildant SPS 5 priedą „Konfidenciali informacija““ - forma įvardyta kabutėse po numerio (tarptautinio pirkimo patikra 2027-01-02)
      var reK = /SPS\s+(\d{1,2})\s*pried\p{L}*\s*[„“"]([^„“”"]{5,90})[“”"]/giu, k;
      while ((k = reK.exec(e.t))) {
        var y = pagal[+k[1]], fk = formosTekste(k[2])[0];
        var kt = fk ? sps.priedai.filter(function (p) { return pagal[p.n].f.indexOf(fk.f.id) >= 0; })[0] || null : null;
        if (!y || !fk || (!y.f.length && !kt)) continue;    // be atpažįstamos formos šiame priede - tik kai ji yra kitu numeriu
        tikrinta++;
        if (y.f.indexOf(fk.f.id) >= 0 || buvo[k[1] + fk.f.id]) continue;
        buvo[k[1] + fk.f.id] = 1;
        out.push({ n: k[1], forma: fk.f.pav[l === "en" ? 1 : 0], pav: y.p.pav, kitas: kt,
          vietos: [docVieta(doc, { loc: e.loc, t: e.t.slice(Math.max(0, k.index - 60), k.index + k[0].length) }, l), docVieta(sps.doc || doc, y.p.e, l)] });
      }
      var re = /\(\s*SPS\s+(\d{1,2})\s*pried\p{L}*\s*\)/giu, m;
      while ((m = re.exec(e.t))) {
        var x = pagal[+m[1]];
        if (!x || !x.f.length) continue;
        var pries = e.t.slice(Math.max(0, m.index - 110), m.index), sak = pries.split(/[.;:]\s/).pop();
        // „... dokumentą (toliau – EBVPD) Pirminį pasiūlymą su priedais (SPS 1 priedas)“: apibrėžimas skliaustuose baigia ankstesnį objektą, o po jo
        // įvardytas kitas (peržiūra 2026-12-19: PDF išnaša ar kito stulpelio eilutė prilimpa prie sakinio)
        sak = sak.replace(/^.*\(\s*toliau[^()]*\)(?=[^(]*\p{L})/u, "");
        var rasta = formosTekste(sak), pask = rasta[rasta.length - 1];
        if (!pask || sak.length - pask.iki > 60) continue;
        tikrinta++;
        if (x.f.indexOf(pask.f.id) >= 0 || buvo[m[1] + pask.f.id]) continue;
        buvo[m[1] + pask.f.id] = 1;
        var kitas = sps.priedai.filter(function (p) { return pagal[p.n].f.indexOf(pask.f.id) >= 0; })[0] || null;
        out.push({ n: m[1], forma: pask.f.pav[l === "en" ? 1 : 0], pav: x.p.pav, kitas: kitas, vietos: [docVieta(doc, { loc: e.loc, t: e.t.slice(Math.max(0, m.index - 110), m.index + m[0].length) }, l), docVieta(sps.doc || doc, x.p.e, l)] });
      }
    });
    return { radiniai: out, tikrinta: tikrinta };
  }
  /* PĮ straipsniai VPĮ pirkimo dokumentuose: „PĮ 96 str. 2 d.“, „... perkančiųjų subjektų, įstatymo (toliau - PĮ) 96 straipsnio 2 dalis“.
     Kai tame pačiame sakinyje prieš nuorodą yra VPĮ straipsnis („VPĮ 91 straipsnyje / PĮ 99 straipsnyje“) - sąmoninga dviguba nuoroda.
     Atitinkamas VPĮ straipsnis - tik iš registro (shared/teises-nuorodos.js), kitaip - be jo. */
  function piNuorodos(doc) {
    var out = [], buvo = {};
    var re = /(?:^|[^\p{L}])(?:PĮ|perkančiųjų\s+subjektų,?\s+įstatymo)\)?\s+(?:\([^)]{0,30}\)\s*)?(\d{1,3})\s*(?:str\.|straips\p{L}*)(?:\s*(\d{1,2})\s*(?:d\.|dal\p{L}*))?/giu;
    (doc.blocks || []).forEach(function (b) {
      var t = String(b.text || "").replace(/\s+/g, " "), m;
      re.lastIndex = 0;
      while ((m = re.exec(t))) {
        var pries = t.slice(Math.max(0, m.index - 90), m.index + 1);
        if (/VPĮ\s[^.;]{0,80}$/.test(pries) || /^\s*\/\s*VPĮ/.test(t.slice(m.index + m[0].length))) continue;
        var r = m[1] + "|" + (m[2] || "");
        if (buvo[r]) continue;
        buvo[r] = 1;
        out.push({ s: +m[1], d: m[2] ? +m[2] : null, e: { loc: b.loc, t: t.slice(Math.max(0, m.index - 60), m.index + m[0].length + 60).trim() } });
      }
    });
    return out;
  }
  function vpiAtitikmuo(s, d, l) {
    var T = global.GP_TEISE;
    if (!T || !T.visos || d == null) return "";
    var V = T.visos(), out = [];
    V.forEach(function (x) {
      if (x.rezimas !== "PI" || x.a !== "PI" || x.s !== s || x.d !== d || x.p) return;
      var y = V.filter(function (z) { return z.raktas === x.raktas && z.rezimas === "VPI" && z.a === "VPI"; });
      if (y.length !== 1) return;
      try { var c = T.cit(x.raktas, "VPI", l); if (out.indexOf(c) < 0) out.push(c); } catch (e) {}
    });
    return out.length === 1 ? out[0] : "";
  }
  /* Darbinis tekstas po dokumento pabaigos: LITGRID BPS baigiasi linija „__________“. Tekstas po jos (ilgesnis kaip 300 ženklų, be priedo
     antraštės) arba Word failo vardas sąlygų tekste - likęs darbinis tekstas (paskelbtame pirkime - dviejų BPS redakcijų palyginimo lentelė). */
  function darbinisTekstas(doc) {
    var E = eilutes(doc), nuo = -1;
    E.forEach(function (e, i) { if (/^_{15,}$/.test(e.t)) nuo = i; });
    if (nuo >= 0) {
      var pb = E[nuo].loc && E[nuo].loc.page;
      var po = E.filter(function (e, i) { return i > nuo && (!pb || e.bi === E[nuo].bi || (e.loc && e.loc.page > pb)); });
      var n = po.reduce(function (a, e) { return a + e.t.length; }, 0);
      if (n > 300 && !po.some(function (e) { return priedoAntraste(lt(e.t)) || /^(?:priedai|annexes|annex\s+\d|(?:[bs]ps\s+)?\d+(?:\.\d+)?\s*pried)/i.test(e.t); })) return { rusis: "tekstas", n: n, e: po[0] };
    }
    for (var i = 0; i < E.length; i++) {
      var m = /[^\s„“"”][^„“"”\n]{0,80}\.docx?\b/i.exec(E[i].t);
      if (m && !/format|pvz|e\. ?g\.|\.pdf/i.test(E[i].t)) return { rusis: "failas", f: m[0], e: E[i] };
    }
    return null;
  }
  /* Kelių grupės įmonių bendras pirkimas: SPS punktas „vykdomas bendras pirkimas UAB „EPSO-G“, LITGRID AB ir AB „Amber Grid“ poreikiams“
     (bent dvi įmonės iš shared/organizacijos.js) arba pirkimo kortelės laukas „Kartu perkančios įmonės“. */
  function imones(t) {
    if (!global.GP_ORG) return [];
    var x = String(t || "").replace(/\s*[\u2013\u2014]\s*(?=G\b)/g, "-").replace(/\s+/g, " ");
    return global.GP_ORG.ORGANIZACIJOS.filter(function (o) { return o.atpazinimas.test(x); }).map(function (o) { return o.id; });
  }
  function bendrasPirkimas(doc) {
    var r = null;
    pastraipos(doc).some(function (e) {
      if (!/bendr\p{L}*\s+(?:\p{L}+\s+){0,2}pirkim/iu.test(e.t)) return false;
      var g = imones(e.t);
      if (g.length >= 2) r = { imones: g, e: e };
      return !!r;
    });
    return r;
  }

  /* ---------------------------------------------------------------- palyginimai */
  var STOP = { pirkimas: 1, pirkimo: 1, pirkimu: 1, procurement: 1, darbu: 1, ir: 1, bei: 1, the: 1, and: 1 };
  /* „Rasta“ patikros tekstas: citata - prie tos vietos, iš kurios ji paimta (pirmos), ne sąrašo gale (pilotas su tikru pirkimu 2026-11-10:
     skelbimo citata rodyta po „SPS, pastr. 11“) */
  function vietaSuCitata(kur, v0, l) {
    if (!kur.length) return "";
    var pirma = kur[0] + (v0 && v0.citata ? ": " + kab(iskarpa(v0.citata, 140), l) : "");
    return [pirma].concat(kur.slice(1)).join("; ");
  }
  function zodziai(s) {
    var out = {};
    be(s).replace(/[^a-z0-9]+/g, " ").split(" ").forEach(function (w) {
      if (!w || STOP[w]) return;
      if (/^\d+$/.test(w)) { if (w.length >= 2) out[w] = 1; return; }
      if (w.length >= 4) out[w.slice(0, 5)] = 1;
    });
    return Object.keys(out);
  }
  function panasumas(a, b) {
    var A = zodziai(a), B = zodziai(b);
    if (!A.length || !B.length) return null;
    var bendri = A.filter(function (x) { return B.indexOf(x) >= 0; }).length;
    return bendri / Math.min(A.length, B.length);
  }
  var KALBU_PAV = { lt: { lt: "lietuvių", en: "anglų", de: "vokiečių", pl: "lenkų", lv: "latvių", et: "estų", ru: "rusų", fr: "prancūzų" },
                    en: { lt: "Lithuanian", en: "English", de: "German", pl: "Polish", lv: "Latvian", et: "Estonian", ru: "Russian", fr: "French" } };
  function kalbuTekstas(sar, l) {
    var P = KALBU_PAV[l === "en" ? "en" : "lt"];
    return sar.map(function (k) { return P[k] || k; }).join(l === "en" ? " or " : " arba ");
  }
  function budoPav(id, l) {
    var M = global.GP_METHODS;
    if (!M || !id) return id || "";
    return l === "en" ? M.label(id, { kalba: "en" }) : (M.byId(id) || {}).label || id;
  }

  /* ---------------------------------------------------------------- pagrindinė patikra */
  /* o = { docs: GP_DOK dokumentai, vaidmenys?: { id: vaidmuo } (naudotojo pakeisti), kortele?: kortelė, kalba }
     Grąžina { dokumentai, pagrindiniai, faktai, radiniai, patikros, taisykles, rezimas, santrauka }. */
  function patikrink(o) {
    o = o || {};
    var l = o.kalba === "en" ? "en" : "lt", X = tx(l);
    var docs = (o.docs || []).filter(function (d) { return d && d.id; });
    var vaid = {};
    docs.forEach(function (d) { vaid[d.id] = (o.vaidmenys && o.vaidmenys[d.id]) || vaidmuo(d); });
    var P = pagrindiniai(docs, vaid);
    var radiniai = [], patikros = [];
    function patikra(id, grupe, busena, pastaba, pav) { patikros.push({ id: id, grupe: grupe, pav: pav || X.patikra[id] || id, busena: busena, pastaba: pastaba || "" }); }
    function radinys(r) { radiniai.push(r); }

    // Faktai
    var sk = null, skText = "";
    if (P.skelbimas) {
      skText = skelbimoInfo(P.skelbimas).tekstas;
      var at = global.GP_SKELBIMAS ? global.GP_SKELBIMAS.atpazink(skText, P.skelbimas.name, l) : { laukai: [] };
      sk = { doc: P.skelbimas, laukai: {}, kalbos: global.GP_SKELBIMAS ? global.GP_SKELBIMAS.kalbos(skText) : null,
             pakeitimas: global.GP_SKELBIMAS ? global.GP_SKELBIMAS.pakeitimas(skText) : null, issiusta: skelbimoInfo(P.skelbimas).issiusta };
      at.laukai.forEach(function (x) { sk.laukai[x.laukas] = x; });
    }
    var sps = P.sps ? spsFaktai(P.sps) : null;
    if (sps) sps.doc = P.sps;
    var trukmes = P.sutartis ? sutartiesTrukmes(P.sutartis) : [];
    var k = o.kortele || null;
    // Pirkimo vykdytojo sąvoka BPS ir SPS (2026-10-17, shared/skelbimas.js rezimasDokumente): „Perkantysis subjektas – LITGRID AB“ - PĮ,
    // „Perkančioji organizacija – ...“ - VPĮ. Tikruose paketuose sąvoka atitiko režimą, o viename bendrame EPSO-G grupės pirkime pagal VPĮ BPS ir SPS jos skyrėsi
    var savokos = [];
    if (global.GP_SKELBIMAS && global.GP_SKELBIMAS.rezimasDokumente) ["bps", "sps"].forEach(function (r) {
      if (!P[r]) return;
      var x = global.GP_SKELBIMAS.rezimasDokumente(P[r].blocks);
      if (x.value || x.neaiskus) savokos.push({ r: r, doc: P[r], x: x });
    });
    var savokuReiksmes = savokos.map(function (v) { return v.x.value; }).filter(function (v, i, a) { return v && a.indexOf(v) === i; });
    var dokRezimas = savokos.length && !savokos.some(function (v) { return v.x.neaiskus; }) && savokuReiksmes.length === 1
      ? (savokos.filter(function (v) { return v.x.budas === "apibrezimas"; })[0] || savokos[0]) : null;

    // Režimas teisės nuorodoms: kortelė -> skelbimas -> pirkimo sąlygų sąvoka (sutampanti BPS ir SPS); PĮ ir VPĮ nemaišomi
    var rezimas = (k && (k.rezimas === "PI" || k.rezimas === "VPI") && k.rezimas) || (sk && sk.laukai.rezimas && sk.laukai.rezimas.reiksme) ||
                  (dokRezimas && dokRezimas.x.value) || "";
    function rezPav(v) { return v === "PI" ? "PĮ" : v === "VPI" ? "VPĮ" : v; }
    function savokosVietos(v) {
      if (v.x.value) return [docVieta(v.doc, { loc: v.x.loc, t: v.x.citata }, l)];
      if (v.x.apibrezimai) return v.x.apibrezimai.slice(0, 2).map(function (a) { return docVieta(v.doc, { loc: a.loc, t: a.citata }, l); });
      return [docVieta(v.doc, null, l)];
    }
    function teise(raktai) {
      if (!rezimas || !global.GP_TEISE) return [];
      var out = [];
      raktai.forEach(function (r) { try { out.push({ raktas: r, cit: global.GP_TEISE.cit(r, rezimas, l), url: global.GP_TEISE.url(r, rezimas), apie: global.GP_TEISE.apie(r, rezimas) }); } catch (e) {} });
      return out;
    }

    /* ---- A. Paketas */
    var budas = (k && k.budas) || (sk && sk.laukai.budas && sk.laukai.budas.reiksme) || "";
    var reikia = global.GP_TAISYKLES && budas ? global.GP_TAISYKLES.dokumentai(budas, l) : null;
    var VAID = { skelbimas: "skelbimas", bps: "bps", sps: "sps", paraiska: "paraiska", pasiulymas: "pasiulymas", ebvpd: "ebvpd", ts: "ts", sutartis: "sutartis", dps_salygos: "sps" };
    if (!reikia) {
      reikia = [{ id: "sps", pav: X.vaidmuo.sps }, { id: "ts", pav: X.vaidmuo.ts, teise: "ts_dokumentuose" }, { id: "sutartis", pav: X.vaidmuo.sutartis, teise: "sutartis_dokumentuose" }];
      radinys({ id: "dokumentai_budas", grupe: "paketas", lygis: "info", tekstas: X.beBudo, vietos: [], teise: [] });
    }
    var PRIEDO_RE = { ts: /techni\w+\s+(specifikacij|uzduot)/, sutartis: /sutart/, pasiulymas: /pasiulym/, paraiska: /paraisk/, ebvpd: /ebvpd|espd/ };
    // dokumentas - priedas tame pačiame sąlygų faile (DPS sukūrimo LT: 4 priedas „Paraiškos forma“; T4-D7)
    // DPS LT sąlygose priedų sąrašo nėra (tik turinys) - tada pagal pačią priedo antraštę; EBVPD antraštė - tik vieta (jis rengiamas CVP IS)
    var vidinis = function (id) {
      var re = PRIEDO_RE[id];
      if (!re || !sps || id === "ebvpd") return false;
      return sps.priedai.some(function (p) { return re.test(be(p.pav)) && sps.vidiniai[p.n]; })
        || Object.keys(sps.vidiniai).some(function (n) { return re.test(be(lt(sps.vidiniai[n].t))); });
    };
    var truksta = reikia.filter(function (d) {
      var r = VAID[d.id] || d.id;
      if (!P[r] && vidinis(d.id)) return false;
      // Sutarties projektas nerengiamas, o esminės sutarties sąlygos - SPS dalyje (PP-salygos pasako pats)
      if (r === "sutartis") return !P.sutartis && !P.sutartis_bendrosios && !(o.sutartisSps && P.sps);
      return !P[r];
    });
    if (o.sutartisSps && P.sps && !P.sutartis && !P.sutartis_bendrosios)
      radinys({ id: "dokumentai_sutartis_sps", grupe: "paketas", lygis: "info", tekstas: X.sutartisSps, vietos: [docVieta(P.sps, null, l)], teise: teise(["sutartis_dokumentuose"]) });
    var trukstaPriedai = [];                      // užpildoma žemiau; trūkstamo dokumento radinys - po priedų patikros

    // SPS priedų sąrašas ir failai
    if (sps && sps.priedai.length) {
      // Kiekvienas kelio segmentas: priedas gali būti ZIP ar aplankas („2 priedas_EBVPD.zip › espd-request.xml“)
      var failai = docs.map(function (d) {
        // priedo antraštė dokumento pradžioje („SPS 5 priedas“, „Pirkimo sąlygų 5 priedas“) - ir G-Procure sugeneruotiems priedams, kurių
        // failo varde priedo numerio nėra (pilotas 2026-11-10: „Informacija_apie_subtiekėjus_...docx“ buvo „neradau“)
        // (ne pačiose sąlygose - jų pradžioje gali būti turinys: „Pirkimo sąlygų 1 priedas „...“22“)
        var ant = d === P.sps ? [] : (d.blocks || []).slice(0, 4).map(function (b) { return be(String(b.text || "").trim()); });
        return { d: d, n: be(trumpas(d.name)).replace(/_/g, " "), kel: be(kelias(d.name)).replace(/_/g, " "), seg: kelias(d.name).split("/").map(function (x) { return be(x).replace(/_/g, " "); }), ant: ant };
      });
      var trukstaP = 0;
      sps.priedai.forEach(function (p) {
        // „3 priedas...“, „SPS 3 priedas...“, „SPS 3. ...“ - bet ne „1.2. Priedas...“, „2_c4t_...“ ar „3 priedo 1 priedas“
        var reNr = new RegExp("^(sps\\s*)?" + p.n + "(\\s*priedas|\\s*\\.(?!\\d)|\\s+[a-z])", "i");
        var reAnt = new RegExp("^(sps|pirkimo\\s+salygu|konkretaus\\s+pirkimo\\s+salygu)\\s+" + p.n + "\\s*priedas(?![a-z])", "i");
        var pz = zodziai(p.pav);
        var yra = failai.some(function (f) {
          // „26PP-999 SPS 3 priedas ...“ (G-Procure failo vardas su pirkimo numeriu priekyje) - kaip „SPS 3 priedas ...“
          if (f.seg.some(function (sg) { if (/^\d+ c4t /.test(sg)) return false;   // CVP IS pasiūlymo klausimyno failas „2_c4t_...xml“ - ne SPS 2 priedas
            sg = sg.replace(/^\S+\s+(?=sps\s*\d)/, ""); return reNr.test(sg) && !/^(sps\s*)?\d+\s*priedo\s/.test(sg); })) return true;
          if (f.ant.some(function (t) { return reAnt.test(t); })) return true;
          // pavadinimo sutapimas su failo ar aplanko vardu (pvz., „1.2. Priedas. Techninė užduotis ir jos priedai/“)
          var fz = zodziai(f.kel);
          var bendri = pz.filter(function (x) { return fz.indexOf(x) >= 0; }).length;
          return pz.length >= 2 && bendri >= Math.max(2, Math.ceil(pz.length * 0.75));
        });
        if (!yra && sps.vidiniai[p.n]) yra = true;
        // EBVPD pakete būna CVP IS vardu „espd-request.xml“ be priedo numerio (tarptautinio pirkimo patikra 2027-01-02)
        if (!yra && P.ebvpd && PRIEDO_RE.ebvpd.test(be(p.pav)) && !/pried\w* prie|pildym/.test(be(p.pav))) yra = true;
        if (!yra) {
          trukstaP++;
          var rp = { id: "priedai", grupe: "paketas", lygis: "tikrinti", tekstas: sub(sps.dps ? X.priedoNeraDps : X.priedoNera, { n: p.n, p: p.pav }), vietos: [docVieta(P.sps, p.e, l)], teise: [], pav: p.pav };
          trukstaPriedai.push(rp); radinys(rp);
        }
      });
      var nr = {}; sps.priedai.forEach(function (p) { nr[p.n] = 1; });
      failai.forEach(function (f) {
        var m = /^sps\s*(\d{1,2})(\s*priedas|\s*\.)/.exec(f.n);
        if (m && !nr[+m[1]]) { trukstaP++; radinys({ id: "priedai", grupe: "paketas", lygis: "tikrinti", tekstas: sub(X.priedoPerdaug, { f: trumpas(f.d.name), n: m[1] }), vietos: [], teise: [] }); }
      });
      patikra("priedai", "paketas", trukstaP ? "radinys" : "gerai");
    } else patikra("priedai", "paketas", "nepatikrinta", sps ? X.bePriedu : X.beSps);
    // Trūkstami dokumentai pagal būdą. Jei tas pats dokumentas jau įvardytas kaip trūkstamas SPS priedas (pvz., techninė
    // specifikacija), lieka vienas - priedo - radinys su dokumento teisės nuoroda.
    truksta.forEach(function (d) {
      var re = PRIEDO_RE[d.id], dub = re && trukstaPriedai.filter(function (x) { return re.test(be(x.pav)); })[0];
      if (dub) { dub.teise = teise(d.teise ? [d.teise] : []); return; }
      radinys({ id: "dokumentai", dok: d.id, grupe: "paketas", lygis: "tikrinti", tekstas: sub(o.sugeneruotas ? X.trukstaDokPaketas : X.trukstaDok, { d: d.pav }), vietos: [], teise: teise(d.teise ? [d.teise] : []) });
    });
    patikra("dokumentai", "paketas", truksta.length ? "radinys" : "gerai");

    // Neperskaityti failai ir kelios skelbimo versijos
    var neper = docs.filter(function (d) { return d.parseStatus !== "parsed"; });
    if (neper.length) radinys({ id: "neperskaityti", grupe: "paketas", lygis: "info",
      tekstas: sub(X.neperskaitytas, { n: neper.length, s: neper.map(function (d) { return trumpas(d.name); }).join(", ") }), vietos: [], teise: [] });
    patikra("neperskaityti", "paketas", neper.length ? "radinys" : "gerai");
    if (P.skelbimasVisi && P.skelbimasVisi.length > 1)
      radinys({ id: "versijos", grupe: "paketas", lygis: "info", tekstas: sub(X.versijos, { n: P.skelbimasVisi.length, f: trumpas(P.skelbimas.name) }), vietos: [], teise: [] });
    // Kelios SPS (ketvirtas pilotas 2026-12-07): pasakoma, kuri naudota ir kodėl - kaip skelbimams
    if (P.spsVisi && P.spsVisi.length > 1)
      radinys({ id: "versijos_sps", grupe: "paketas", lygis: "info", tekstas: sub(X.spsVersijos, { n: P.spsVisi.length, f: trumpas(P.sps.name), k: X.spsKodel[P.spsKodel] || "",
        s: P.spsVisi.slice(1).map(function (d) { return kab(trumpas(d.name), l); }).join(", ") }), vietos: [docVieta(P.sps, null, l)], teise: [] });

    // Kelios techninės specifikacijos redakcijos: sakoma tik tada, kai pasirinkta pagal žymą varde (kitaip tai gali būti atskirų dalių failai)
    if (P.tsVisi && P.tsVisi.length > 1 && P.tsKodel && P.tsKodel !== "ilgis")
      radinys({ id: "versijos_ts", grupe: "paketas", lygis: "info", tekstas: sub(X.tsVersijos, { n: P.tsVisi.length, f: trumpas(P.ts.name), k: X.spsKodel[P.tsKodel],
        s: P.tsVisi.slice(1).map(function (d) { return kab(trumpas(d.name), l); }).join(", ") }), vietos: [docVieta(P.ts, null, l)], teise: [] });

    /* ---- S. Skelbimas ir SPS (teisinga laikoma skelbimo informacija) */
    // Sugeneruotame SPS grafikas tikrai neįdėtas (jį prideda naudotojas) - lieka „nerasta“ (PP-salygos ppGrafikasPridedamas)
    var beGraf = sps && sps.grafikoSkyrius && !sps.grafikas.length && !o.sugeneruotas ? X.grafikasBeDatu : X.beGrafiko;
    // Pirminis skelbimas, kai naudojamas pakeitimo skelbimas (jame pirminio paskelbimo datos nėra): data - ir grafiko, ir termino patikrai
    var pirminis = sk && sk.pakeitimas && global.GP_SKELBIMAS ? (P.skelbimasVisi || []).filter(function (d) { return !global.GP_SKELBIMAS.pakeitimas(skelbimoInfo(d).tekstas); })
      .map(function (d) { var x = skelbimoInfo(d); x.doc = d; return x; }).filter(function (x) { return x.issiusta; }).sort(function (a, b) { return a.issiusta.localeCompare(b.issiusta); })[0] : null;
    var VIRS = ["skelbimo_virsenybe"];
    function nera(id, pr) { patikra(id, "skelbimas", "nepatikrinta", pr); }
    if (!sk || !sps) {
      ["kalba", "pavadinimas", "dalys", "terminas", "skelbimo_data", "budas", "vykdytojas"].forEach(function (id) { nera(id, !sk ? X.beSkelbimo : X.beSps); });
    } else {
      // Pasiūlymų kalba
      var spsKalbos = {}, kalbuEil = null;
      sps.kalbos.filter(function (x) { return x.pasiulymui; }).forEach(function (x) { x.kalbos.forEach(function (kk) { spsKalbos[kk] = 1; }); kalbuEil = kalbuEil || x.e; });
      var ks = Object.keys(spsKalbos);
      if (!sk.kalbos || !ks.length) nera("kalba", !sk.kalbos ? X.beDuomenu + " (" + X.vaidmuo.skelbimas + ")" : X.beDuomenu + " (SPS)");
      else {
        var perdaug = ks.filter(function (x) { return sk.kalbos.kalbos.indexOf(x) < 0; });
        var trukstaK = sk.kalbos.kalbos.filter(function (x) { return ks.indexOf(x) < 0; });
        var vietos = [docVieta(sk.doc, { loc: null, t: sk.kalbos.citata }, l), docVieta(P.sps, kalbuEil, l)];
        if (perdaug.length) radinys({ id: "kalba", grupe: "skelbimas", lygis: "kliutis", tekstas: sub(X.kalba, { x: kalbuTekstas(perdaug, l), y: kalbuTekstas(sk.kalbos.kalbos, l) }), vietos: vietos, teise: teise(VIRS) });
        if (trukstaK.length) radinys({ id: "kalba", grupe: "skelbimas", lygis: "tikrinti", tekstas: sub(X.kalbaSkelb, { x: kalbuTekstas(trukstaK, l) }), vietos: vietos, teise: teise(VIRS) });
        patikra("kalba", "skelbimas", perdaug.length || trukstaK.length ? "radinys" : "gerai", !perdaug.length && !trukstaK.length ? sub(X.kalbaGerai, { x: kalbuTekstas(ks, l) }) : "");
      }
      // Pavadinimas
      var skPav = sk.laukai.pavadinimas;
      if (!skPav || !sps.pavadinimas) nera("pavadinimas", X.beDuomenu);
      else {
        var pan = panasumas(skPav.pilnas || skPav.reiksme, sps.pavadinimas.t);
        if (pan !== null && pan < 0.6) radinys({ id: "pavadinimas", grupe: "skelbimas", lygis: "tikrinti", tekstas: X.pavadinimas,
          vietos: [docVieta(sk.doc, { loc: null, t: skPav.citata }, l), docVieta(P.sps, sps.pavadinimas.e, l)], teise: teise(VIRS) });
        patikra("pavadinimas", "skelbimas", pan !== null && pan < 0.6 ? "radinys" : "gerai");
      }
      // Dalys
      var skD = sk.laukai.dalys;
      if (!skD || !sps.dalys) nera("dalys", X.beDuomenu);
      else {
        var skN = skD.reiksme.length ? skD.reiksme.length : 1, spsN = sps.dalys.n || 1;
        var skirt = skN !== spsN;
        if (skirt) radinys({ id: "dalys", grupe: "skelbimas", lygis: "kliutis",
          tekstas: sub(X.dalysNe, { s: skN === 1 ? X.dalysViena : sub(X.dalysKelios, { n: skN }), p: sps.dalys.n ? sub(X.dalysSkaidomas, { n: sps.dalys.n }) : X.dalysNeskaidomas }),
          vietos: [docVieta(sk.doc, { loc: null, t: skD.citata }, l), docVieta(P.sps, sps.dalys.e, l)], teise: teise(VIRS) });
        patikra("dalys", "skelbimas", skirt ? "radinys" : "gerai");
      }
      // Terminas ir paskelbimo data prieš SPS grafiką
      var skT = sk.laukai.pasiulymuTerminas;
      var pirmas = sps.grafikas.filter(function (g) { return arGavimas(g.etapas); })[0];
      if (!skT || !pirmas) nera("terminas", !skT ? X.beDuomenu : beGraf);
      else {
        var skir = skT.reiksme.slice(0, 10) !== pirmas.data;
        if (skir) radinys({ id: "terminas", grupe: "skelbimas", lygis: "tikrinti", tekstas: sub(X.terminas, { s: skT.reiksme.replace("T", " "), p: pirmas.data + " (" + kab(pirmas.etapas, l) + ")" }),
          vietos: [docVieta(sk.doc, { loc: null, t: skT.citata }, l), docVieta(P.sps, pirmas.e, l)], teise: teise(VIRS.concat(["terminas_dokumentuose"])) });
        patikra("terminas", "skelbimas", skir ? "radinys" : "gerai");
      }
      // pakeitimo skelbime pirminio paskelbimo datos nėra, bet pakete gali būti ir pirminis skelbimas (pilotas su tikru pirkimu 2026-11-10:
      // „..._0.pdf“ ir „..._1.pdf“ - iki tol sakyta „pirminio paskelbimo datos nėra“)
      // Citata - to skelbimo, iš kurio data paimta, ir jo tekstas (ketvirtas pilotas 2026-12-07: pirminio skelbimo data rodyta su pakeitimo skelbimo
      // failo vardu, kuriame tokios datos nėra)
      var skData = sk.pakeitimas ? (pirminis ? pirminis.issiusta.slice(0, 10) : null) : (sk.issiusta || "").slice(0, 10);
      var skDataSaltinis = sk.pakeitimas ? pirminis : (function () { var x = skelbimoInfo(sk.doc); x.doc = sk.doc; return x; })();
      var gSkelb = sps.grafikas.filter(function (g) { return arSkelbimas(g.etapas); })[0];
      if (!skData || !gSkelb) nera("skelbimo_data", sk.pakeitimas && !pirminis ? X.pakeitimoData : !skData ? X.beDuomenu : beGraf);
      else {
        var sk2 = skData !== gSkelb.nuo;
        if (sk2) radinys({ id: "skelbimo_data", grupe: "skelbimas", lygis: "tikrinti", tekstas: sub(X.skelbimoData, { s: skData, p: gSkelb.nuo }),
          vietos: [docVieta(skDataSaltinis.doc, { loc: null, t: skDataSaltinis.citata || "Skelbimo išsiuntimo data: " + skData }, l), docVieta(P.sps, gSkelb.e, l)], teise: [] });
        patikra("skelbimo_data", "skelbimas", sk2 ? "radinys" : "gerai");
      }
      // Pirkimo būdas
      var skB = sk.laukai.budas, skM = skB && global.GP_METHODS ? global.GP_METHODS.byId(skB.reiksme) : null;
      if (!skM || !sps.budas) nera("budas", X.beDuomenu);
      else {
        var PROC = { "skelbiamos derybos": "skelb_derybos", "atviras konkursas": "atviras", "ribotas konkursas": "ribotas", "neskelbiamos derybos": "neskelb_derybos", "konkurencinis dialogas": "konkur_dialogas" };
        var spsProc = PROC[sps.budas.t.replace(/\s+/g, " ")], rusisSkirt = sps.rusis && skM.rezimas && skM.rezimas !== sps.rusis.t;
        var skirtB = (spsProc && spsProc !== skM.procedura) || rusisSkirt;
        if (skirtB) radinys({ id: "budas", grupe: "skelbimas", lygis: "kliutis", tekstas: sub(X.budas, { s: budoPav(skM.id, l), p: [sps.budas.e.t, sps.rusis ? sps.rusis.e.t : ""].filter(Boolean).join(" ") }),
          vietos: [docVieta(sk.doc, { loc: null, t: skB.citata }, l), docVieta(P.sps, sps.budas.e, l)], teise: teise(VIRS) });
        patikra("budas", "skelbimas", skirtB ? "radinys" : "gerai");
      }
      // Vykdytojas
      var skV = sk.laukai.vykdytojas;
      if (!skV || !sps.organizacija) nera("vykdytojas", X.beDuomenu);
      else {
        var skirtV = skV.reiksme !== sps.organizacija.id;
        var org = global.GP_ORG ? global.GP_ORG.pagalId(skV.reiksme) : null;
        if (skirtV) radinys({ id: "vykdytojas", grupe: "skelbimas", lygis: "kliutis", tekstas: sub(X.vykdytojas, { s: org ? org.pavadinimas : skV.reiksme, p: sps.organizacija.pav }),
          vietos: [docVieta(sk.doc, { loc: null, t: skV.citata }, l), docVieta(P.sps, sps.organizacija.e, l)], teise: teise(VIRS) });
        patikra("vykdytojas", "skelbimas", skirtV ? "radinys" : "gerai");
      }
    }
    // Sutarties trukmė (skelbimas prieš sutartį)
    var skTr = sk && sk.laukai.trukmeMen;
    if (!skTr || !trukmes.length) patikra("trukme", "skelbimas", "nepatikrinta", !sk ? X.beSkelbimo : !P.sutartis ? X.beSutarties : X.beDuomenu);
    else {
      var sutampa = trukmes.some(function (t) { return t.men === skTr.reiksme; });
      if (!sutampa) {
        var vien = []; trukmes.forEach(function (t) { if (!vien.some(function (v) { return v.men === t.men; })) vien.push(t); });
        radinys({ id: "trukme", grupe: "skelbimas", lygis: "tikrinti",
          tekstas: sub(X.trukme, { s: skTr.reiksme, p: vien.map(function (t) { return kab(t.tekstas, l); }).join("; ") }),
          vietos: [docVieta(sk.doc, { loc: null, t: skTr.citata }, l)].concat(vien.slice(0, 2).map(function (t) { return docVieta(P.sutartis, t.e, l); })), teise: teise(VIRS) });
      }
      patikra("trukme", "skelbimas", sutampa ? "gerai" : "radinys");
    }

    // Pasiūlymo galiojimas (trečias pilotas 2026-11-20, P3-B13): skelbime „Laikotarpis, per kurį pasiūlymas turi išlikti galiojantis: 3 Diena“,
    // o pasiūlymo formoje „Pasiūlymas galioja 3 mėnesius“ - iki tol tik ieškota, ar galiojimas nurodytas
    var skGal = sk ? galiojimasTekste(skText, true, l) : null, dokGal = null;
    [P.pasiulymas, P.sps].concat(P.spsVisi || []).some(function (d) {
      if (!d) return false;
      return pastraipos(d).some(function (e) { var g = galiojimasTekste(e.t, false, l); if (g) { dokGal = { g: g, d: d, e: e }; return true; } return false; });
    });
    if (!skGal || !dokGal) patikra("galiojimas_skelbimas", "skelbimas", "nepatikrinta", !sk ? X.beSkelbimo : dokGal ? sub(X.galiojimasTikDok, { p: dokGal.g.tekstas }) : skGal ? X.beDuomenu + " (" + X.galiojimasDok + ")" : X.beDuomenu);
    else {
      var galSut = galiojimasLygus(skGal, dokGal.g);
      if (!galSut) radinys({ id: "galiojimas_skelbimas", grupe: "skelbimas", lygis: "tikrinti",
        tekstas: sub(X.galiojimas, { s: skGal.tekstas, p: dokGal.g.tekstas }),
        vietos: [docVieta(sk.doc, { loc: null, t: skGal.citata }, l), docVieta(dokGal.d, dokGal.e, l)], teise: teise(VIRS) });
      patikra("galiojimas_skelbimas", "skelbimas", galSut ? "gerai" : "radinys");
    }

    // Režimas: skelbimas (su direktyva) ir pirkimo sąlygų sąvoka
    var skRz = sk && sk.laukai.rezimas;
    if (!sk) patikra("rezimas_salygos", "skelbimas", "nepatikrinta", X.beSkelbimo);
    else if (!skRz) patikra("rezimas_salygos", "skelbimas", "nepatikrinta", X.skRezimoNera);
    else if (!dokRezimas) patikra("rezimas_salygos", "skelbimas", "nepatikrinta", !P.sps && !P.bps ? X.beSps : X.savokaNevienoda);
    else {
      var skirtR = skRz.reiksme !== dokRezimas.x.value;
      if (skirtR) radinys({ id: "rezimas_salygos", grupe: "skelbimas", lygis: "tikrinti",
        tekstas: sub(X.rezimasSalygos, { s: rezPav(skRz.reiksme), d: dokRezimas.x.value === "PI" ? X.savokaPI : X.savokaVPI }),
        vietos: [docVieta(sk.doc, { loc: null, t: skRz.citata }, l)].concat(savokosVietos(dokRezimas)), teise: [] });
      patikra("rezimas_salygos", "skelbimas", skirtR ? "radinys" : "gerai");
    }

    /* ---- K. Kortelė ir dokumentai */
    if (!k) patikra("kortele", "kortele", "nepatikrinta", X.beKorteles);
    else if (!sk && !sps) patikra("kortele", "kortele", "nepatikrinta", X.beSkelbimo);
    else {
      var skirtumai = 0;
      var palygink = function (laukas, kortelesReiksme, dokReiksme, vienodi, rodyk, kur, dokVieta) {
        if (kortelesReiksme == null || kortelesReiksme === "" || dokReiksme == null || dokReiksme === "") return;
        if (vienodi(kortelesReiksme, dokReiksme)) return;
        skirtumai++;
        radinys({ id: "kortele_" + laukas, grupe: "kortele", lygis: "tikrinti",
          tekstas: sub(X.kortele, { l: X.laukuPav[laukas] || laukas, k: rodyk(kortelesReiksme), kur: kur, d: rodyk(dokReiksme) }), vietos: [dokVieta], teise: [] });
      };
      var lyg = function (a, b) { return String(a) === String(b); };
      var tekst = function (v) { return String(v); };
      if (sk) {
        var L = sk.laukai, kur = X.korteleSkelbime, dv = function (x) { return docVieta(sk.doc, { loc: null, t: x.citata }, l); };
        if (L.pavadinimas) palygink("pavadinimas", k.pavadinimas, L.pavadinimas.reiksme, function (a, b) { var p = panasumas(a, b); return p === null || p >= 0.6; }, tekst, kur, dv(L.pavadinimas));
        if (L.verte) palygink("verte", k.verte, L.verte.reiksme, function (a, b) { return Math.abs(a - b) < 0.5; }, eurTekstas, kur, dv(L.verte));
        if (L.budas) palygink("budas", k.budas, L.budas.reiksme, lyg, function (v) { return budoPav(v, l); }, kur, dv(L.budas));
        if (L.bvpz) palygink("bvpz", k.bvpz, L.bvpz.reiksme, function (a, b) { return String(a).slice(0, 8) === String(b).slice(0, 8); }, tekst, kur, dv(L.bvpz));
        if (L.trukmeMen) palygink("trukmeMen", k.trukmeMen, L.trukmeMen.reiksme, lyg, function (v) { return v + " " + X.men; }, kur, dv(L.trukmeMen));
        if (L.pasiulymuTerminas) palygink("pasiulymuTerminas", k.pasiulymuTerminas, L.pasiulymuTerminas.reiksme, lyg, function (v) { return String(v).replace("T", " "); }, kur, dv(L.pasiulymuTerminas));
        if (L.paskelbimas) palygink("paskelbimas", k.paskelbimas, L.paskelbimas.reiksme, lyg, tekst, kur, dv(L.paskelbimas));
        if (L.vykdytojas) palygink("vykdytojas", k.vykdytojas, L.vykdytojas.reiksme, lyg, function (v) { var x = global.GP_ORG && global.GP_ORG.pagalId(v); return x ? x.pavadinimas : v; }, kur, dv(L.vykdytojas));
        if (L.rezimas) palygink("rezimas", k.rezimas, L.rezimas.reiksme, lyg, function (v) { return v === "PI" ? "PĮ" : v === "VPI" ? "VPĮ" : v; }, kur, dv(L.rezimas));
        if (L.dalys && Array.isArray(k.dalys)) palygink("dalys", Math.max(1, k.dalys.length), Math.max(1, L.dalys.reiksme.length), lyg, function (v) { return v === 1 ? X.dalysViena : sub(X.dalysKelios, { n: v }); }, kur, dv(L.dalys));
      } else if (sps) {
        // pasiūlymų terminas kortelėje prieš SPS grafiką (be skelbimo - pvz., PP-salygos sugeneruotas paketas su grafiku iš kortelės; pilotas
        // 2026-11-10: grafike pasiūlymų gavimas baigėsi 2026-10-12, o kortelėje - pratęstas terminas 2026-10-13, ir perspėjimo nebuvo)
        var gP = sps.grafikas.filter(function (g) { return arGavimas(g.etapas); })[0];
        // sugeneruotame pakete grafiko datos - šablono pavyzdžiai, nebent grafikas įterptas iš kortelės (o.grafikasIterptas)
        if (gP && (!o.sugeneruotas || o.grafikasIterptas)) palygink("pasiulymuTerminas", k.pasiulymuTerminas, gP.data, function (a, b) { return String(a).slice(0, 10) === String(b).slice(0, 10); }, function (v) { return String(v).replace("T", " "); }, X.korteleGrafike, docVieta(P.sps, gP.e, l));
        if (sps.pavadinimas) palygink("pavadinimas", k.pavadinimas, sps.pavadinimas.t, function (a, b) { var p = panasumas(a, b); return p === null || p >= 0.6; }, tekst, X.korteleSps, docVieta(P.sps, sps.pavadinimas.e, l));
        if (sps.dalys && Array.isArray(k.dalys)) palygink("dalys", Math.max(1, k.dalys.length), Math.max(1, sps.dalys.n), lyg, function (v) { return v === 1 ? X.dalysViena : sub(X.dalysKelios, { n: v }); }, X.korteleSps, docVieta(P.sps, sps.dalys.e, l));
      }
      if (dokRezimas) palygink("rezimas_salygose", k.rezimas, dokRezimas.x.value, lyg, rezPav, X.korteleSalygose, savokosVietos(dokRezimas)[0]);
      patikra("kortele", "kortele", skirtumai ? "radinys" : "gerai");
    }

    /* ---- D. Dokumentų aiškumas (SPS, BPS, sutartis) */
    var sum = { punktai: [], alternatyvos: [], laukai: [], lenteles: [], priedu_nuorodos: [] };
    ["sps", "bps", "sutartis"].forEach(function (r) {
      if (!P[r]) return;
      var a = aiskumoRadiniai(P[r], l, sps);
      Object.keys(sum).forEach(function (kk) { a[kk].forEach(function (x) { x.doc = P[r]; sum[kk].push(x); }); });
    });
    var AISK = ["dokumentu_aiskumas"];
    sum.punktai.forEach(function (x) { radinys({ id: "punktai", grupe: "aiskumas", lygis: x.numeracija ? "tikrinti" : "kliutis", tekstas: sub(x.numeracija ? X.punktaiNumeracija : X.punktai, { n: x.n, k: x.k }), vietos: x.vietos, teise: teise(AISK) }); });
    sum.alternatyvos.forEach(function (x) { radinys({ id: "alternatyvos", grupe: "aiskumas", lygis: "tikrinti", tekstas: x.tiekejai ? X.alternatyvosTiekejai : X.alternatyvos, vietos: x.vietos, teise: teise(AISK) }); });
    sum.laukai.forEach(function (x) { radinys({ id: "laukai", grupe: "aiskumas", lygis: "tikrinti", tekstas: sub(X.laukai, { t: x.t }), vietos: x.vietos, teise: teise(AISK) }); });
    sum.lenteles.forEach(function (x) { radinys({ id: "lenteles", grupe: "aiskumas", lygis: "tikrinti", tekstas: x.m ? sub(X.lentelesEilute, { n: x.n, m: x.m, k: x.k, t: x.kita ? sub(X.lentelesEiluteKita, { t: x.kita }) : "" }) : sub(X.lenteles, { n: x.n }), vietos: x.vietos, teise: teise(AISK) }); });
    sum.priedu_nuorodos.forEach(function (x) { radinys({ id: "priedu_nuorodos", grupe: "aiskumas", lygis: "tikrinti", tekstas: sub(X.priedu_nuorodos, { n: x.n }), vietos: x.vietos, teise: teise(AISK) }); });
    var yraDok = P.sps || P.bps || P.sutartis;
    // Pasikartojantys punktų numeriai tikrinami tik DOCX (antras pilotas 2026-11-12: SPS ir BPS PDF - „be pastabų“, nors netikrinta)
    var bePdf = ["sps", "bps", "sutartis"].filter(function (r) { return P[r] && !/^(docx|odt)$/i.test(P[r].ext || ""); })
      .map(function (r) { return trumpas(P[r].name); });
    ["punktai", "alternatyvos", "laukai", "lenteles"].forEach(function (id) {
      var pdf = id === "punktai" && bePdf.length;
      patikra(id, "aiskumas", !yraDok ? "nepatikrinta" : sum[id].length ? "radinys" : pdf ? "nepatikrinta" : "gerai",
              !yraDok ? X.beSps : pdf ? X.punktaiPdf + ": " + bePdf.join(", ") : "");
    });
    patikra("priedu_nuorodos", "aiskumas", !sps ? "nepatikrinta" : !sps.priedai.length ? "nepatikrinta" : sum.priedu_nuorodos.length ? "radinys" : "gerai",
            !sps ? X.beSps : !sps.priedai.length ? X.bePriedu : "");
    // Dvikalbiai dokumentai: sumos, procentai, datos ir terminai lietuviškai ir angliškai (2026-11-03; be dvikalbių - patikros nėra)
    var KS = global.GP_KALBU_SUTIKRINIMAS;
    if (KS && global.GP_MONEY) {
      var kalbos = KS.tikrink(docs);
      kalbos.radiniai.forEach(function (x) {
        var v0 = x.vietos[0], d0 = docs.filter(function (d) { return d.id === v0.docId; })[0];
        var pora = function (y, loc) { return { dok: d0.id, failas: trumpas(d0.name), vieta: vieta(loc, l), citata: y.citata }; };
        radinys({ id: "kalbu_sutapimas", grupe: "aiskumas", lygis: "tikrinti",
          tekstas: sub(X.kalbuSutapimas, { r: KS.rusiesPav(x.rusis, l), a: x.lt.map(function (y) { return y.tekstas; }).join(", "), b: x.en.map(function (y) { return y.tekstas; }).join(", "), k: x.vietos.length > 1 ? sub(X.kalbuKitur, { n: x.vietos.length - 1 }) : "" }),
          vietos: [pora(x.lt[0], v0.loc), pora(x.en[0], v0.enLoc)], teise: teise(AISK) });
      });
      if (kalbos.dokumentu) patikra("kalbu_sutapimas", "aiskumas", kalbos.radiniai.length ? "radinys" : "gerai", "");
    }
    // Skaičius ir žodžiai toje pačioje vietoje (2026-11-04): LITGRID sutartyse skiriantis vadovaujamasi žodžiais
    if (KS && global.GP_MONEY) {
      var zod = KS.skaiciaiZodziai(docs);
      zod.radiniai.forEach(function (x) {
        var v0 = x.vietos[0], d0 = docs.filter(function (d) { return d.id === v0.docId; })[0];
        radinys({ id: "skaiciai_zodziai", grupe: "aiskumas", lygis: "tikrinti",
          tekstas: sub(X.skaiciaiZodziai, { s: x.skaicius, z: x.zodziai, k: x.vietos.length > 1 ? sub(X.kalbuKitur, { n: x.vietos.length - 1 }) : "" }) + (x.kitur ? X.skaiciaiKitur : ""),
          vietos: [{ dok: d0.id, failas: trumpas(d0.name), vieta: vieta(v0.loc, l), citata: x.citata }].concat(x.kitur ? [{ dok: x.kitur.docId, failas: trumpas(x.kitur.dokumentas), vieta: vieta(x.kitur.loc, l), citata: x.kitur.citata }] : []), teise: teise(AISK) });
      });
      if (zod.poru) patikra("skaiciai_zodziai", "aiskumas", zod.radiniai.length ? "radinys" : "gerai", "");
    }
    // Suma be PVM, PVM ir suma su PVM (2027-01-02: paskelbtoje sutartyje PVM suma skyrėsi nuo 21 proc. ir nuo bendros sumos)
    if (global.GP_MONEY) {
      var pvmV = 0, pvmR = 0;
      [P.sutartis, P.sps, P.dps_salygos].filter(function (d, i, a) { return d && a.indexOf(d) === i; }).forEach(function (d) {
        pvmTrejetai(d).forEach(function (x) {
          pvmV++;
          var eur = function (v) { return global.GP_MONEY.formatEUR(v) + " Eur"; }, bendra = Math.abs(x.be + x.pvm - x.su) > 0.02;
          var turi = x.t ? (global.GP_MONEY.suPvm(x.be, x.t / 100) || { pvm: 0 }).pvm : null, tarifas = turi !== null && Math.abs(turi - x.pvm) > 0.02;
          if (!bendra && !tarifas) return;
          pvmR++;
          var v = { a: eur(x.be), b: eur(x.pvm), c: eur(x.su), x: eur(x.be + x.pvm), t: x.t, y: turi === null ? "" : eur(turi) };
          radinys({ id: "pvm_suma", grupe: "aiskumas", lygis: "tikrinti", tekstas: bendra ? sub(X.pvmSuma, v) + (tarifas ? sub(X.pvmTarifas, v) : "") : sub(X.pvmTarifasTik, v), vietos: [docVieta(d, { loc: x.b.loc, t: x.cit }, l)], teise: teise(AISK) });
        });
      });
      if (pvmV) patikra("pvm_suma", "aiskumas", pvmR ? "radinys" : "gerai", "");
    }
    // TS, SPS ir sutarties nuoseklumas (2026-11-10, shared/nuoseklumas.js): terminai, žaliųjų reikalavimų vieta, tiekėjo reikalavimai ir standartai TS
    var NS = global.GP_NUOSEKLUMAS, NID = ["terminai", "zalieji", "kvalifikacija", "standartai", "ts_priedai", "sutarties_priedai", "kvalifikacijos_data"];
    if (!NS || !global.GP_KALBU_SUTIKRINIMAS) NID.forEach(function (k) { patikra("nuos_" + k, "nuoseklumas", "nepatikrinta", X.nuosBe.neikelta); });
    else {
      // Ankstesnė tos pačios techninės specifikacijos redakcija (dauguma pastraipų tos pačios) netikrinama; kitos dalies specifikacija - tikrinama
      var tsZ = P.tsKodel && P.tsKodel !== "ilgis" ? tekstuRinkinys(P.ts) : null;
      var nsDocs = tsZ ? docs.filter(function (d) { return d === P.ts || vaid[d.id] !== "ts" || tosPaciosDalis(tsZ, tekstuRinkinys(d)) < 0.5; }) : docs;
      var NR = NS.tikrink({ docs: nsDocs, vaidmenys: vaid, sps: P.sps, spsPriedai: sps ? sps.priedai : [] });
      var nDok = function (id) { return docs.filter(function (d) { return d.id === id; })[0]; };
      var nVieta = function (x) { var d = nDok(x.docId); return d ? docVieta(d, { loc: x.loc, t: x.citata }, l) : null; };
      var nv = function (sar) { return sar.map(nVieta).filter(Boolean); };
      NR.terminai.radiniai.forEach(function (x) {
        radinys({ id: "nuos_terminai", grupe: "nuoseklumas", lygis: "tikrinti",
          tekstas: sub(x.ilgesnis ? X.nuosTerminasIlg : X.nuosTerminas, { i: x.inkaras === "uzsakymas" ? X.nuosUzs : X.nuosSut, s: x.sutartis.tekstas, t: x.ts.map(function (y) { return y.tekstas; }).join("; ") }),
          vietos: nv([x.sutartis].concat(x.ts)), teise: teise(["dokumentu_aiskumas", "kiekis"]) });
      });
      NR.zalieji.radiniai.forEach(function (x) {
        radinys({ id: "nuos_zalieji", grupe: "nuoseklumas", lygis: "tikrinti",
          tekstas: sub(X.nuosZalieji, { k: x.ts && x.sutartis ? X.nuosKurAbu : x.ts ? X.nuosKurTs : X.nuosKurSut }),
          vietos: nv([x.teiginys]), teise: teise(["dokumentu_aiskumas"]) });
      });
      NR.kvalifikacija.radiniai.forEach(function (x) {
        var t = x.rusis === "patirtis" ? X.nuosKvalPatirtis : x.sps ? sub(X.nuosKvalVadybaSps, { s: x.standartas, k: x.sps.lygiavertis ? "TS" : (l === "en" ? "the SPC" : "SPS") }) : sub(X.nuosKvalVadyba, { s: x.standartas });
        radinys({ id: "nuos_kvalifikacija", grupe: "nuoseklumas", lygis: "tikrinti", tekstas: t, vietos: nv([x].concat(x.sps ? [x.sps] : [])), teise: teise(["dokumentu_aiskumas"]) });
      });
      // standartai - informacija, ne „Patikrinkite“ (naudotojo sprendimas 2026-11-10: tikruose paketuose dažna, 9 iš 19 TS)
      NR.standartai.radiniai.forEach(function (x) {
        radinys({ id: "nuos_standartai", grupe: "nuoseklumas", lygis: "info", tekstas: sub(X.nuosStandartai, { n: x.n, std: x.vietos[0].standartas }),
          vietos: nv(x.vietos), teise: teise(["ts_standartai"]) });
      });
      // Paminėti, bet nepridėti priedai ir skirtingos kvalifikacijos datos (2026-12-31, tiekėjų klausimų tyrimas; išmatuota su 70 LITGRID paketų)
      NR.ts_priedai.radiniai.forEach(function (x) {
        radinys({ id: "nuos_ts_priedai", grupe: "nuoseklumas", lygis: "tikrinti", tekstas: sub(X.nuosTsPriedas, { n: x.n, p: x.pav ? " " + kab(x.pav, l) : "" }), vietos: nv(x.vietos), teise: teise(["dokumentu_aiskumas"]) });
      });
      NR.sutarties_priedai.radiniai.forEach(function (x) {
        radinys({ id: "nuos_sutarties_priedai", grupe: "nuoseklumas", lygis: "tikrinti", tekstas: sub(x.n ? X.nuosSsPriedas : X.nuosSsPriedasBe, { n: x.n, p: x.pav }), vietos: nv(x.vietos), teise: teise(["dokumentu_aiskumas"]) });
      });
      NR.kvalifikacijos_data.radiniai.forEach(function (x) {
        radinys({ id: "nuos_kvalifikacijos_data", grupe: "nuoseklumas", lygis: "tikrinti", tekstas: X.nuosKvalData, vietos: nv([x.paraiskos, x.pasiulymai]), teise: teise(["dokumentu_aiskumas"]) });
      });
      NID.forEach(function (k) { var y = NR[k]; patikra("nuos_" + k, "nuoseklumas", y.busena, y.busena === "nepatikrinta" ? (X.nuosBe[y.priezastis] || "") : ""); });
    }

    // SPS grafiko datų tvarka
    if (!sps || sps.grafikas.length < 2) patikra("grafikas", "aiskumas", "nepatikrinta", !sps ? X.beSps : beGraf);
    // PP-salygos sugeneruotame pakete grafiko datos - šablono pavyzdžiai (raudonos, įrašomos Word programoje) - jų tvarka nieko nepasako (T6-M6)
    else if (o.sugeneruotas) patikra("grafikas", "aiskumas", "nepatikrinta", X.grafikasPavyzdys);
    else {
      var blogai = null;
      for (var gi = 1; gi < sps.grafikas.length && !blogai; gi++) if (sps.grafikas[gi].nuo < sps.grafikas[gi - 1].nuo) blogai = [sps.grafikas[gi - 1], sps.grafikas[gi]];
      if (blogai) radinys({ id: "grafikas", grupe: "aiskumas", lygis: "tikrinti",
        tekstas: sub(X.grafikas, { a: blogai[1].etapas, ad: blogai[1].nuo, b: blogai[0].etapas, bd: blogai[0].nuo }), vietos: [docVieta(P.sps, blogai[1].e, l)], teise: teise(AISK) });
      patikra("grafikas", "aiskumas", blogai ? "radinys" : "gerai");
    }

    // Pirkimo vykdytojo sąvoka BPS ir SPS
    if (!P.sps && !P.bps) patikra("vykdytojo_savoka", "aiskumas", "nepatikrinta", X.beSps);
    else if (!global.GP_SKELBIMAS || !global.GP_SKELBIMAS.rezimasDokumente) patikra("vykdytojo_savoka", "aiskumas", "nepatikrinta", X.savokaNeikelta);
    else if (!savokos.length) patikra("vykdytojo_savoka", "aiskumas", "nepatikrinta", X.savokaNerasta);
    else if (!dokRezimas) {
      var aprasas = savokos.map(function (v) { return X.vaidmuo[v.r] + " - " + (v.x.value ? (v.x.value === "PI" ? X.savokaPI : X.savokaVPI) : sub(X.savokaAbi, { pi: v.x.pi, vpi: v.x.vpi })); }).join(", ");
      radinys({ id: "vykdytojo_savoka", grupe: "aiskumas", lygis: "tikrinti", tekstas: sub(X.savokaSkirtinga, { s: aprasas }),
        vietos: [].concat.apply([], savokos.map(savokosVietos)), teise: teise(AISK) });
      patikra("vykdytojo_savoka", "aiskumas", "radinys");
    } else {
      var dv0 = savokosVietos(dokRezimas)[0];
      patikra("vykdytojo_savoka", "aiskumas", "gerai", savokos.map(function (v) { return X.vaidmuo[v.r]; }).join(", ") + ": " + kab(iskarpa(dokRezimas.x.citata, 140), l) + (dv0.vieta ? " (" + dv0.failas + ", " + dv0.vieta + ")" : " (" + dv0.failas + ")"));
    }

    // Taikomo įstatymo sąvokos visuose dokumentuose (2026-10-24, išorinio testavimo radinys: paskelbtame bendrame EPSO-G grupės pirkime pagal VPĮ
    // pasiūlymo formoje ir prieduose liko „Perkantysis subjektas“). Pirkimo sąlygos, formos, priedai ir sutartis; skelbimas, techninė specifikacija,
    // EBVPD ir paaiškinimai - ne (savos sąvokos, citatos). Tik apibrėžtos sąvokos vienaskaita didžiąja raide (įstatymo pavadinimas „... perkančiųjų
    // subjektų, įstatymas“ - ne), santrumpa „PĮ“ VPĮ pirkime - be sutarties (LITGRID sutarčių formose nuorodos „VPĮ / PĮ“ - sąmoningai abu).
    var RZ = {
      VPI: [{ re: /Perkan(?:tysis|čiojo|čiajam|tįjį|čiuoju|čiajame) subjekt/g, pav: X.rezimoPavPI },
            { re: /Contracting Entit(?:y|ies)/gi, pav: X.rezimoPavPIen },          // ir mažąja raide (T6-V2, 2026-10-24: „one or more contracting entities“)
            { re: /(^|[^A-Za-z0-9ąčęėįšųūžĄČĘĖĮŠŲŪŽ])PĮ(?=$|[^A-Za-z0-9ąčęėįšųūžĄČĘĖĮŠŲŪŽ])/g, pav: X.rezimoPavPIsant, beSutarties: true }],
      PI: [{ re: /Perkanči(?:oji|osios|ajai|ąją|ąja|ojoje) organizacij/g, pav: X.rezimoPavVPI },
           { re: /Contracting Authorit(?:y|ies)/gi, pav: X.rezimoPavVPIen }]
    };
    var RZ_VAID = { sps: 1, bps: 1, pasiulymas: 1, paraiska: 1, priedas: 1, sutartis: 1, sutartis_bendrosios: 1 };
    var rzDocs = docs.filter(function (d) { return RZ_VAID[vaid[d.id]]; });
    if (!rezimas) patikra("rezimo_savokos", "aiskumas", "nepatikrinta", X.rezimoNezinomas);
    else if (!rzDocs.length) patikra("rezimo_savokos", "aiskumas", "nepatikrinta", X.rezimoBeDok);
    else {
      var rzRad = 0;
      rzDocs.forEach(function (d) {
        var sut = /^sutartis/.test(vaid[d.id]);
        (RZ[rezimas] || []).forEach(function (t) {
          if (t.beSutarties && sut) return;
          var n = 0, vv = [];
          (d.blocks || []).forEach(function (b) {
            var m = String(b.text || "").match(t.re);
            if (!m) return;
            n += m.length;
            if (vv.length < 3) vv.push(docVieta(d, { loc: b.loc, t: b.text }, l));
          });
          if (!n) return;
          rzRad++;
          radinys({ id: "rezimo_savokos", grupe: "aiskumas", lygis: "tikrinti", vietos: vv, teise: teise(AISK),
            tekstas: sub(X.rezimoSavokos, { r: rezPav(rezimas), s: t.pav, n: n, kaip: rezimas === "VPI" ? X.rezimoKaipVPI : X.rezimoKaipPI }) });
        });
      });
      patikra("rezimo_savokos", "aiskumas", rzRad ? "radinys" : "gerai", rzRad ? "" : sub(X.rezimoGerai, { n: rzDocs.length }));
    }

    // PĮ straipsniai VPĮ pirkime (penktas pilotas 2026-12-14: 5 priedo trišalė sutartis rėmėsi PĮ 96 str. 2 d.)
    if (!rezimas) patikra("rezimo_nuorodos", "aiskumas", "nepatikrinta", X.rezimoNezinomas);
    else if (rezimas !== "VPI") patikra("rezimo_nuorodos", "aiskumas", "netaikoma", X.rezimoNuorodosNetaikoma);
    else if (!rzDocs.length) patikra("rezimo_nuorodos", "aiskumas", "nepatikrinta", X.rezimoBeDok);
    else {
      var pnRad = 0;
      rzDocs.forEach(function (d) {
        var nn = piNuorodos(d);
        if (!nn.length) return;
        pnRad++;
        radinys({ id: "rezimo_nuorodos", grupe: "aiskumas", lygis: "tikrinti", vietos: nn.slice(0, 3).map(function (x) { return docVieta(d, x.e, l); }), teise: teise(AISK),
          tekstas: sub(X.rezimoNuorodos, { s: nn.map(function (x) {
            var dl = x.d > 20 && x.d % 10 === 1 ? Math.floor(x.d / 10) + "\u00b9" : x.d,    // „4¹ dalis“: viršutinis indeksas dokumento tekste virsta „41“
                pi = l === "en" ? "PĮ Art. " + x.s + (x.d ? "(" + dl + ")" : "") : "PĮ " + x.s + " str." + (x.d ? " " + dl + " d." : ""), v = vpiAtitikmuo(x.s, x.d, l);
            return v ? sub(X.rezimoNuorodaKita, { pi: pi, vpi: v }) : pi;
          }).join("; ").replace(/\.$/, "") }) });
      });
      patikra("rezimo_nuorodos", "aiskumas", pnRad ? "radinys" : "gerai");
    }
    // Ar SPS priedo numeris atitinka minimą formą
    if (!sps || !sps.priedai.length) patikra("priedu_turinys", "aiskumas", "nepatikrinta", !sps ? X.beSps : X.bePriedu);
    else {
      var ptR = 0;
      [P.sps, P.bps, P.pasiulymas, P.paraiska].filter(Boolean).forEach(function (d) {
        prieduTurinys(d, sps, l).radiniai.forEach(function (x) {
          ptR++;
          radinys({ id: "priedu_turinys", grupe: "aiskumas", lygis: "tikrinti", vietos: x.vietos, teise: teise(AISK),
            tekstas: sub(X.prieduTurinys, { n: x.n, f: x.forma, p: x.pav, kitas: x.kitas ? sub(X.prieduTurinysKitas, { m: x.kitas.n, q: x.kitas.pav }) : X.prieduTurinysNera }) });
        });
      });
      patikra("priedu_turinys", "aiskumas", ptR ? "radinys" : "gerai", ptR ? "" : X.prieduTurinysPast);
    }
    // Po dokumento pabaigos likęs darbinis tekstas
    if (!P.sps && !P.bps) patikra("darbinis_tekstas", "aiskumas", "nepatikrinta", X.beSps);
    else {
      var dtR = 0;
      [P.bps, P.sps].filter(Boolean).forEach(function (d) {
        var x = darbinisTekstas(d);
        if (!x) return;
        dtR++;
        radinys({ id: "darbinis_tekstas", grupe: "aiskumas", lygis: "tikrinti", vietos: [docVieta(d, x.e, l)], teise: teise(AISK),
          tekstas: x.rusis === "tekstas" ? sub(X.darbinisTekstas, { n: x.n }) : sub(X.darbinisFailas, { f: x.f }) });
      });
      patikra("darbinis_tekstas", "aiskumas", dtR ? "radinys" : "gerai");
    }
    // Bendras kelių įmonių pirkimas - patikra tik tada, kai perkama kelioms įmonėms
    var bnd = P.sps ? bendrasPirkimas(P.sps) : null, pirkejai = bnd ? bnd.imones.slice() : [];
    if (k && Array.isArray(k.kitiPirkejai) && k.kitiPirkejai.length) [k.vykdytojas].concat(k.kitiPirkejai).forEach(function (x) { if (x && pirkejai.indexOf(x) < 0) pirkejai.push(x); });
    if (pirkejai.length > 1 && global.GP_ORG) {
      var orgPav = function (id) { var x = global.GP_ORG.pagalId(id); return x ? x.pavadinimas : id; };
      var neVisos = [];
      docs.forEach(function (d) {
        if (!{ bps: 1, sutartis: 1, pasiulymas: 1, paraiska: 1, priedas: 1 }[vaid[d.id]]) return;
        var yra = imones((d.blocks || []).map(function (b) { return b.text; }).join("\n")).filter(function (x) { return pirkejai.indexOf(x) >= 0; });
        if (!yra.length || yra.length === pirkejai.length) return;
        neVisos.push({ d: d, yra: yra, e: (d.blocks || []).filter(function (b) { return imones(b.text).length; }).map(function (b) { return { loc: b.loc, t: b.text }; })[0] });
      });
      var vPav = pirkejai.map(orgPav).join(", ");
      if (neVisos.length) radinys({ id: "bendras_pirkimas", grupe: "aiskumas", lygis: "tikrinti", teise: teise(AISK),
        tekstas: sub(X.bendras, { v: vPav, s: neVisos.map(function (x) { return sub(X.bendrasTik, { f: trumpas(x.d.name), o: x.yra.map(orgPav).join(", ") }); }).join("; ") }),
        vietos: (bnd ? [docVieta(P.sps, bnd.e, l)] : []).concat(neVisos.slice(0, 5).map(function (x) { return docVieta(x.d, x.e, l); })) });
      patikra("bendras_pirkimas", "aiskumas", neVisos.length ? "radinys" : "gerai", neVisos.length ? "" : sub(X.bendrasGerai, { v: vPav }));
    }

    /* ---- C. CVP IS įrašas (penktas pilotas 2026-12-14): o.vpt - GP_VPT.pirkimas duomenys, kuriuos puslapis gauna tik naudotojui paspaudus.
       Lyginama su skelbimu, SPS grafiku, sutartimi ir pasiūlymo galiojimu; patikros nėra sugeneruotame pakete (skelbimo dar nėra). */
    if (!o.sugeneruotas) {
      var cNr = (sk && sk.laukai.cvpisNr && sk.laukai.cvpisNr.reiksme) || (k && k.cvpisNr) || "", V = o.vpt;
      if (!V) patikra("cvpis_irasas", "skelbimas", "nepatikrinta", o.vptPriezastis || (cNr ? X.cvpisPaspauskite : X.cvpisBeNr));
      else {
        var cR = 0, cT = 0, cV = function (t) { return { dok: "", failas: X.cvpisSaltinis, vieta: "", citata: t }; };
        var cRad = function (lygis, t, vietos) { cR++; radinys({ id: "cvpis_irasas", grupe: "skelbimas", lygis: lygis, tekstas: t, vietos: vietos, teise: [] }); };
        var vT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(String(V.tenderSubmissionDeadline || "")) ? V.tenderSubmissionDeadline.slice(0, 16) : "";
        var velesnis = global.GP_VPT && global.GP_VPT.tolesnisEtapas && global.GP_VPT.tolesnisEtapas(V);   // CVP IS jau rodo kito etapo terminą
        var skTm = sk && sk.laukai.pasiulymuTerminas, grT = sps ? sps.grafikas.filter(function (g) { return arGavimas(g.etapas); })[0] : null;
        if (vT && !velesnis && (skTm || grT)) {
          cT++;
          if (skTm && skTm.reiksme.slice(0, 16) !== vT) cRad("kliutis", sub(X.cvpisTerminas, { c: vT.replace("T", " "), kur: X.cvpisSkelbime, d: skTm.reiksme.replace("T", " ") }), [cV("tenderSubmissionDeadline: " + V.tenderSubmissionDeadline), docVieta(sk.doc, { loc: null, t: skTm.citata }, l)]);
          else if (!skTm && grT.data !== vT.slice(0, 10)) cRad("tikrinti", sub(X.cvpisTerminas, { c: vT.replace("T", " "), kur: X.cvpisGrafike, d: grT.data }), [cV("tenderSubmissionDeadline: " + V.tenderSubmissionDeadline), docVieta(P.sps, grT.e, l)]);
        }
        var vTi = global.GP_VPT && global.GP_VPT.trukmesInfo ? global.GP_VPT.trukmesInfo(V.contractDuration) : null;
        var vM = vTi && !vTi.abejotina ? vTi.men : null;       // „36_years“ - abejotina (tikėtina, ne tas vienetas), nelyginama
        if (vM && (skTr || trukmes.length)) {
          cT++;
          if (skTr && skTr.reiksme !== vM) cRad("tikrinti", sub(X.cvpisTrukme, { c: vM, kur: X.cvpisSkelbime, d: skTr.reiksme }), [cV("contractDuration: " + V.contractDuration), docVieta(sk.doc, { loc: null, t: skTr.citata }, l)]);
          if (trukmes.length && !trukmes.some(function (t) { return t.men === vM; })) cRad("tikrinti", sub(X.cvpisTrukme, { c: vM, kur: X.cvpisSutartyje, d: trukmes.map(function (t) { return t.men; }).filter(function (x, i, a) { return a.indexOf(x) === i; }).join(", ") }), [cV("contractDuration: " + V.contractDuration), docVieta(P.sutartis, trukmes[0].e, l)]);
        }
        var vg = /^(\d{1,3})_(days|weeks|months)$/.exec(String(V.tenderValidity || ""));
        if (vg && dokGal) {
          cT++;
          var vG = galiojimasTekste("tender must remain valid: " + vg[1] + " " + vg[2], true, l), cv = [cV("tenderValidity: " + V.tenderValidity), docVieta(dokGal.d, dokGal.e, l)];
          if (vG && !galiojimasLygus(vG, dokGal.g)) cRad("tikrinti", sub(X.cvpisGaliojimas, { c: vG.tekstas, d: dokGal.g.tekstas }), cv);
          else if (vG && vG.vnt !== dokGal.g.vnt) cRad("info", sub(X.cvpisGaliojimasVnt, { c: vG.tekstas, d: dokGal.g.tekstas }), cv);
        }
        patikra("cvpis_irasas", "skelbimas", cR ? "radinys" : cT ? "gerai" : "nepatikrinta", cT ? "" : X.cvpisNera);
      }
    }

    /* ---- E. Privalomi dokumentų elementai (shared/privalomi-elementai.js; PĮ 48 str. 2 d. / VPĮ 35 str. 2 d. - per registrą).
       Ieškoma visame pakete; nerastas - „Patikrinkite“ (požymiai euristiniai, formuluotė gali būti kita), „jeigu taikytina“ - informacija.
       Niekada ne kliūtis ir niekada „atitinka įstatymą“: radus - tik vieta, kur tai parašyta. */
    var PRV = global.GP_PRIVALOMI;
    var mBudas = budas && global.GP_METHODS ? global.GP_METHODS.byId(budas) : null;
    if (!mBudas && sps && sps.budas && global.GP_METHODS) mBudas = global.GP_METHODS.fromText(sps.budas.t);
    // Mažos vertės pirkimai tikrinami kaip kiti, DPS - pagal etapą (naudotojo sprendimai 2026-10-07); be kortelės ir skelbimo
    // DPS etapas atpažįstamas iš sąlygų antraštės
    var procedura = mBudas ? mBudas.procedura : PRV ? PRV.dpsEtapas(docs) || "" : "";
    var dps = /^dps_/.test(procedura);
    // Neskelbiamos derybos (PĮ 80 str. 2 d., perskaityta e-tar 2026-10-24): bet kuriuo 79 str. pagrindu pirkimo dokumentų turinio reikalavimų
    // galima nesilaikyti (vienais pagrindais - ir daugiau), todėl nerastas ar neužpildytas elementas - informacija su ta nuoroda. VPĮ - nekeičiama.
    var ndLengv = procedura === "neskelb_derybos" && rezimas === "PI", tNd = ndLengv ? teise(["nd_supaprastinimas"]) : [];
    var ndT = function (t) { return ndLengv ? t + X.privNd : t; }, ndL = function (lyg) { return ndLengv ? "info" : lyg; };
    if (!PRV) patikra("privalomi", "privalomi", "nepatikrinta", X.privNeikeltas);
    else if (!P.sps && !P.bps) patikra("privalomi", "privalomi", "nepatikrinta", X.privBeDok);
    else {
      var pr = PRV.ieskok({ docs: docs, vaidmenys: vaid, budasProcedura: procedura,
        dpsSukurimo: docs.filter(function (d) { return PRV.dpsDokumentas(d) === "sukurimas"; }) });
      var kurTekstas = function (el) {
        var kv = el.kur === undefined ? PRV.SALYGOS : el.kur;
        if (!kv) return X.privKurVisi;
        if (kv.indexOf("ebvpd") >= 0) return X.privKurEbvpd;
        return dps ? X.privKurDps : P.bps ? X.privKur : X.privKurBeBps;
      };
      var beBps = [];
      pr.forEach(function (x) {
        var el = x.el, pav = PRV.pav(el, l), id = "privalomi_" + el.id, tr = teise(el.raktai || [el.raktas]);
        if (x.busena === "netaikoma") { patikra(id, "privalomi", x.nezinomas ? "nepatikrinta" : "netaikoma",
          x.nezinomas ? X.privBeBudo : x.priezastis === "dps_sukurimas" ? X.privDpsSukurimas : X.privNeAtviras, pav); return; }
        if (x.busena === "rasta") {
          var kur = [];
          x.kur.forEach(function (v) {
            var t = trumpas(v.doc.name) + (v.b && v.b.loc ? ", " + vieta(v.b.loc, l) : "");
            if (kur.indexOf(t) < 0) kur.push(t);
          });
          patikra(id, "privalomi", "gerai", vietaSuCitata(kur, x.kur[0], l), pav);
          return;
        }
        if (x.busena === "neuzpildyta") {
          var v0 = x.kur[0];
          patikra(id, "privalomi", "radinys", X.privNeuzpildytaPast, pav);
          radinys({ id: id, grupe: "privalomi", lygis: ndL("tikrinti"), tekstas: ndT(sub(X.privNeuzpildyta, { e: pav })),
            vietos: [docVieta(v0.doc, { loc: v0.b && v0.b.loc, t: v0.citata }, l)], teise: tr.concat(tNd) });
          return;
        }
        patikra(id, "privalomi", "radinys", "", pav);
        if (x.dpsSukurimoNera) { radinys({ id: id, grupe: "privalomi", lygis: "info", tekstas: sub(X.privDpsKonkretus, { e: pav }), vietos: [], teise: tr }); return; }
        if (!P.bps && !dps && !el.jeiTaikytina) { beBps.push({ el: el, pav: pav, teise: tr }); return; }
        radinys({ id: id, grupe: "privalomi", lygis: el.jeiTaikytina ? "info" : ndL("tikrinti"),
          tekstas: el.jeiTaikytina ? sub(X.privNerastaJei, { e: pav, kur: kurTekstas(el) }) : ndT(sub(X.privNerasta, { e: pav, kur: kurTekstas(el) })), vietos: [], teise: el.jeiTaikytina ? tr : tr.concat(tNd) });
      });
      if (beBps.length) {
        var tb = []; beBps.forEach(function (x) { x.teise.forEach(function (t) { if (!tb.some(function (y) { return y.raktas === t.raktas; })) tb.push(t); }); });
        radinys({ id: "privalomi_be_bps", grupe: "privalomi", lygis: ndL("tikrinti"),
          tekstas: ndT(sub(X.privBeBps, { kur: X.privKurBeBps, n: beBps.length, s: beBps.map(function (x) { return x.pav; }).join("; ") })), vietos: [], teise: tb.concat(tNd) });
      }
      patikra("privalomi_kiti", "privalomi", "nepatikrinta", sub(X.privKiti, { s: PRV.NETIKRINAMI[l] }));
    }

    /* ---- F. Kvalifikacijos reikalavimų proporcingumas (shared/kvalifikacija.js, VPT Metodika per shared/proporcingumas.js - tas pats
       skaičiavimas kaip PP-qual; naudotojo sprendimas 2026-10-07). Lygis - „Rekomendacija“; vertė, objektas ir trukmė - iš kortelės,
       o be jos - iš skelbimo. */
    var KV = global.GP_KVALIFIKACIJA;
    var kpat = function (id, busena, pastaba) { patikra(id, "kvalifikacija", busena, pastaba); };
    var teiseMet = function (raktai) {
      if (!global.GP_TEISE) return [];
      var o = [];
      raktai.forEach(function (r) { try { o.push({ raktas: r, cit: global.GP_TEISE.cit(r, rezimas || undefined, l), url: global.GP_TEISE.url(r, rezimas || undefined), apie: global.GP_TEISE.apie(r, rezimas || undefined) }); } catch (e) {} });
      return o;
    };
    if (!KV || !global.GP_PROPORCINGUMAS || !global.GP_PRIVALOMI) kpat("kval_reikalavimai", "nepatikrinta", X.kvalNeikeltas);
    else if (!P.sps) kpat("kval_reikalavimai", "nepatikrinta", X.beSps);
    else {
      var lauk = function (f) { return k && k[f] != null && k[f] !== "" ? k[f] : sk && sk.laukai[f] ? sk.laukai[f].reiksme : null; };
      // tik naudojama SPS (kelios redakcijos - aktuali, ketvirtas pilotas 2026-12-07; iki tol - ir senosios reikalavimai)
      var kv = KV.vertink({ reikalavimai: KV.istrauk({ docs: [P.sps], vaidmenys: vaid }), verte: lauk("verte"), objektas: lauk("objektas"),
        trukmeMen: lauk("trukmeMen"), rezimas: rezimas, mazosVertes: procedura === "mv_apklausa", kalba: l });
      kv.patikros.forEach(function (x) { kpat(x.id, x.busena, x.pastaba); });
      kv.radiniai.forEach(function (r) {
        radinys({ id: r.id, grupe: "kvalifikacija", lygis: r.lygis, tekstas: r.tekstas, teise: teiseMet(r.teise),
          vietos: r.vietos.map(function (v) { return docVieta(v.doc, { loc: v.b && v.b.loc, t: v.citata }, l); }) });
      });
    }
    /* ---- F2. Kvalifikacijos reikalavimų lentelės vidiniai prieštaravimai (shared/kvalifikacija.js lentele(); ketvirtas pilotas 2026-12-07,
       naudotojo „Taisyti visas“): grupė prieš turinį, „Su Pasiūlymu / Su Paraiška pateikiamas tik EBVPD“, kai yra paraiškų etapas, prekių ir
       programinės įrangos pavadinimai be „arba lygiavertis“. Naudojama SPS ir kvalifikacijos priedas (failo varde „kvalifikac“). */
    var klp = function (id, busena, pastaba) { patikra(id, "kval_lentele", busena, pastaba); };
    if (!KV || !KV.lentele || !global.GP_PRIVALOMI) ["kval_lent_grupe", "kval_lent_ebvpd", "kval_lent_pavadinimai"].forEach(function (id) { klp(id, "nepatikrinta", X.kvalNeikeltas); });
    else if (!P.sps) ["kval_lent_grupe", "kval_lent_ebvpd", "kval_lent_pavadinimai"].forEach(function (id) { klp(id, "nepatikrinta", X.beSps); });
    else {
      var kld = [P.sps].concat((P.priedasVisi || []).filter(function (d) { return /kvalifikac/.test(be(trumpas(d.name))); }));
      var kl = KV.lentele({ docs: kld, procedura: procedura, budoPav: mBudas ? budoPav(mBudas.id, l) : "", kalba: l });
      // Word SPS be patirties ir pajamų reikalavimų ir be reikalavimų lentelės - kvalifikacija netikrinama: viena „nepatikrinta“ eilutė (kval_reikalavimai)
      var beKval = patikros.some(function (x) { return x.id === "kval_reikalavimai" && x.busena === "nepatikrinta"; }) && /^(docx|odt)$/i.test(P.sps.ext || "");
      kl.patikros.forEach(function (x) { klp(x.id, beKval && x.busena === "nepatikrinta" ? "netaikoma" : x.busena, x.pastaba); });
      kl.radiniai.forEach(function (r) {
        radinys({ id: r.id, grupe: "kval_lentele", lygis: r.lygis, tekstas: r.tekstas, teise: teiseMet(r.teise),
          vietos: r.vietos.map(function (v) { return docVieta(v.doc, { loc: v.b && v.b.loc, t: v.citata }, l); }) });
      });
    }

    /* ---- G. Privalomi sutarties elementai (shared/sutarties-elementai.js; PĮ 95 str. 1 d. / VPĮ 87 str. 2 d. - per registrą, sut_*).
       Sutarties specialiosiose ir bendrosiose sąlygose; nerastas - „Patikrinkite“, „jeigu numatoma / pasitelkiami“ ir nacionalinio
       saugumo nutraukimo atvejis - informacija; vertė < 15 000 Eur be PVM - informacija (išimtis). Niekada ne kliūtis ir ne „atitinka“. */
    var SE = global.GP_SUTARTIES_ELEMENTAI;
    var sutDocs = docs.filter(function (d) { return vaid[d.id] === "sutartis"; }).concat(docs.filter(function (d) { return vaid[d.id] === "sutartis_bendrosios"; }));
    if (!SE || !global.GP_PRIVALOMI) patikra("sut_elementai", "sutarties_elementai", "nepatikrinta", X.sutNeikeltas);
    else if (!P.sutartis && !P.sutartis_bendrosios) patikra("sut_elementai", "sutarties_elementai", "nepatikrinta", X.sutBeDok);
    // Tik „Esminės sutarties sąlygos“ (2026-12-19): viso projekto nėra, todėl nerastų elementų sąrašas būtų klaidingas
    else if (!P.sutartis_bendrosios && sutDocs.every(function (d) { return /esmines\s+(\(\w+\)\s+)?sutarties/.test(be(trumpas(d.name)).replace(/_/g, " ")); })) patikra("sut_elementai", "sutarties_elementai", "nepatikrinta", X.sutEsmines);
    else {
      var laukS = function (f) { return k && k[f] != null && k[f] !== "" ? k[f] : sk && sk.laukai[f] ? sk.laukai[f].reiksme : null; };
      var sutKur = P.sutartis && P.sutartis_bendrosios ? X.sutKur : P.sutartis ? X.sutKurSs : X.sutKurBs;
      var tIsimtis = teise(["sut_isimtis"]);
      SE.ieskok({ docs: sutDocs, rezimas: rezimas, verte: laukS("verte"), trukmeMen: laukS("trukmeMen") }).forEach(function (x) {
        var el = x.el, pav = SE.pav(el, l), id = "sut_" + el.id, tr = teise([el.raktas]);
        if (x.busena === "rasta") {
          var kur = [];
          x.kur.forEach(function (v) {
            var t = trumpas(v.doc.name) + (v.b && v.b.loc ? ", " + vieta(v.b.loc, l) : "");
            if (kur.indexOf(t) < 0) kur.push(t);
          });
          patikra(id, "sutarties_elementai", "gerai", vietaSuCitata(kur, x.kur[0], l), pav);
          return;
        }
        patikra(id, "sutarties_elementai", "radinys", "", pav);
        var tekstas = x.priezastis === "maza_verte" ? X.sutMazaVerte : x.priezastis === "vpi_perziura" ? X.sutVpiPerziura :
                      x.priezastis === "jei_taikytina" ? X.sutNerastaJei : X.sutNerasta;
        var rb = global.GP_THRESHOLDS && global.GP_THRESHOLDS.SUTARTIS ? global.GP_THRESHOLDS.SUTARTIS.reikalavimaiNuo : "";
        rb = String(rb).replace(/\B(?=(\d{3})+(?!\d))/g, l === "en" ? "," : " ");
        radinys({ id: id, grupe: "sutarties_elementai", lygis: x.lygis, tekstas: sub(tekstas, { e: pav, kur: sutKur, riba: rb }), vietos: [],
          teise: x.priezastis === "maza_verte" ? tr.concat(tIsimtis) : tr });
      });
      patikra("sut_turinys", "sutarties_elementai", "nepatikrinta", X.sutTurinys);
      if (rezimas === "VPI") {
        var tt = teise(["sut_tipines"]);
        patikra("sut_tipines", "sutarties_elementai", "nepatikrinta", sub(X.sutTipines, { t: tt[0] ? tt[0].cit : "" }));
      }
    }

    /* ---- V. Patikros pagal VPT prevencinės peržiūros klausimyną (2026-12-19, shared/vpt-klausimai.js): neskaidymo pagrindimas (VPĮ), tiesioginis
       atsiskaitymas su subtiekėjais ir sąskaitų apmokėjimo laikotarpis. Vertė ir objektas - iš kortelės, o be jos - iš skelbimo. */
    var VK = global.GP_VPT_KLAUSIMAI, pirkimoRusis = null;
    if (VK && PRV) {
      var vl = function (f) { return k && k[f] != null && k[f] !== "" ? k[f] : sk && sk.laukai[f] ? sk.laukai[f].reiksme : null; };
      var vkat = global.GP_TAISYKLES && global.GP_TAISYKLES.kategorija ? global.GP_TAISYKLES.kategorija({ verte: vl("verte"), rezimas: rezimas, objektas: vl("objektas"), vykdytojas: vl("vykdytojas"), budas: budas, paskelbimas: vl("paskelbimas") }) : null;
      var vkodas = vkat && vkat.kodas || mBudas && mBudas.rezimas || null;
      pirkimoRusis = vkodas ? { kodas: vkodas, pagalVerte: !!(vkat && vkat.kodas) } : null;
      var vr = VK.tikrink({ sps: P.sps, skelbimas: P.skelbimas, rezimas: rezimas, skaidomas: sps && sps.dalys ? sps.dalys.n > 1 : null,
        // DPS sąlygose sutarties projekto nėra; pirkimo būdas gali pasakyti, kad pirkimas tarptautinis, ir be vertės
        kategorija: vkodas, objektas: vl("objektas"), mazosVertes: procedura === "mv_apklausa" || !!(vkat && vkat.kodas === "mazos_vertes"), kalba: l,
        sutartis: sutDocs, prieduSutartis: (P.priedasVisi || []).filter(function (d) { return /sutart|trisal|atsiskait/.test(be(trumpas(d.name))); }) });
      vr.patikros.forEach(function (x) { patikra(x.id, x.grupe, x.busena, x.vieta ? vietaSuCitata([trumpas(x.vieta.doc.name) + (x.vieta.b && x.vieta.b.loc ? ", " + vieta(x.vieta.b.loc, l) : "")], x.vieta, l) : x.pastaba, x.pav); });
      vr.radiniai.forEach(function (r) {
        radinys({ id: r.id, grupe: r.grupe, lygis: r.lygis, tekstas: r.tekstas, teise: teise(r.teise), vietos: r.vietos.map(function (v) { return docVieta(v.doc, { loc: v.b && v.b.loc, t: v.citata }, l); }) });
      });
    }

    /* ---- N. NZIA 25 straipsnio sąlygos ir kibernetinio saugumo reikalavimai (2026-11-19). Sąrašą paduoda modulis (o.privalomos:
       [{ id, saltinis: "nzia" | "kiber", kur: "sps" | "sutartis" | "ts", pav, cit, zodziai }] iš GP_NZIA.vertink ir GP_KIBER.parink); čia
       tik ieškoma raktinių žodžių atitinkamuose dokumentuose. Rasta - informacija „patikrinkite“, nerasta - „Patikrinkite“; niekada
       „atitinka“: žodžiai nepasako, ar nuostata tinkama. Be sąrašo grupės nėra (tikrinimo skirtuke klausimų nėra). */
    if (o.privalomos) {
      var NKDOK = { sps: (P.spsVisi || []).concat(P.bpsVisi || []), sutartis: (P.sutartisVisi || []).concat(P.sutartis_bendrosiosVisi || []), ts: P.tsVisi || [] };
      NKDOK.sps_sutartis = NKDOK.sps.concat(NKDOK.sutartis);   // sutarties įvykdymo sąlygos nurodomos ir pirkimo sąlygose
      // Trečias pilotas (2026-11-20): LITGRID kibernetinio saugumo reikalavimus (incidentai, spragos, auditas, prieigos) dažniausiai surašo
      // techninėje specifikacijoje ir jos prieduose, kurie yra ir sutarties dalis - jų ieškoma visada, kai jie pakete yra
      var NKPRIED = (P.tsVisi || []).concat(P.priedasVisi || []);
      ["nzia", "kiber"].forEach(function (sal) {
        var sar = o.privalomos.filter(function (x) { return x && x.saltinis === sal && NKDOK[x.kur]; });
        if (!sar.length) return;
        var pid = sal === "nzia" ? "nzia_salygos" : "kiber_reikalavimai", nerasta = 0, rasta = 0, beDok = {}, beZod = 0;
        sar.forEach(function (x) {
          if (!x.zodziai) { beZod++; return; }
          var dd = NKDOK[x.kur].concat(x.kur === "ts" ? (P.priedasVisi || []) : NKPRIED.filter(function (d) { return NKDOK[x.kur].indexOf(d) < 0; }));
          if (!dd.length) { beDok[x.kur] = (beDok[x.kur] || 0) + 1; return; }
          var re; try { re = new RegExp(x.zodziai); } catch (e) { beZod++; return; }
          var hit = null;
          dd.some(function (d) { return eilutes(d).some(function (e) { if (re.test(be(e.t))) { hit = { d: d, e: e }; return true; } return false; }); });
          if (hit) { rasta++; radinys({ id: pid, grupe: "nzia_kiber", lygis: "info", tekstas: sub(X.nkRasta, { e: x.pav, c: x.cit || "" }), vietos: [docVieta(hit.d, hit.e, l)] }); }
          else { nerasta++; radinys({ id: pid, grupe: "nzia_kiber", lygis: "tikrinti", tekstas: sub(X.nkNerasta, { e: x.pav, c: x.cit || "", kur: X.nkKur[x.kur] + (x.kur === "ts" ? ((P.priedasVisi || []).length ? X.nkKurTsPriedai : "") : (NKPRIED.length ? X.nkKurPriedai : "")) }), vietos: [] }); }
        });
        var past = [X.nkTurinys].concat(Object.keys(beDok).map(function (kk) { return sub(X.nkBeDok, { kur: X.nkKur[kk], n: beDok[kk] }); }))
          .concat(beZod ? [sub(X.nkBeZodziu, { n: beZod })] : []).join("; ");
        patikra(pid, "nzia_kiber", nerasta ? "radinys" : Object.keys(beDok).length || !rasta ? "nepatikrinta" : "gerai", past);
      });
    }

    /* ---- T. Taisyklių variklis (A3): kortelė, o be jos - skelbimo duomenys */
    var tk = null;
    if (k) tk = k;
    else if (sk) {
      tk = {};
      Object.keys(sk.laukai).forEach(function (f) { tk[f] = sk.laukai[f].reiksme; });
      if (!tk.paskelbimas && pirminis) tk.paskelbimas = pirminis.issiusta.slice(0, 10);   // pakeitimo skelbimas: data - iš pirminio skelbimo pakete
    }
    var taisykles = tk && global.GP_TAISYKLES ? global.GP_TAISYKLES.tikrink(tk, l) : null;

    var lygiai = { kliutis: 0, tikrinti: 0, rekomendacija: 0, info: 0 };
    radiniai.forEach(function (r) { if (lygiai[r.lygis] != null) lygiai[r.lygis]++; });
    if (taisykles) taisykles.radiniai.forEach(function (r) { if (lygiai[r.lygis] != null) lygiai[r.lygis]++; });
    return {
      dokumentai: docs.map(function (d) { return { id: d.id, name: d.name, trumpas: trumpas(d.name), vaidmuo: vaid[d.id], vaidmuoAuto: vaidmuo(d), parseStatus: d.parseStatus, sha256: d.sha256 || "" }; }),
      pagrindiniai: Object.keys(P).filter(function (r) { return !/Visi$|Kodel$/.test(r); }).reduce(function (a, r) { a[r] = P[r].id; return a; }, {}),
      faktai: { skelbimas: sk ? { laukai: sk.laukai, kalbos: sk.kalbos, pakeitimas: sk.pakeitimas, issiusta: sk.issiusta } : null,
                sps: sps ? { pavadinimas: sps.pavadinimas && sps.pavadinimas.t, budas: sps.budas && sps.budas.t, rusis: sps.rusis && sps.rusis.t,
                             dalys: sps.dalys ? sps.dalys.n : null, kalbos: sps.kalbos.map(function (x) { return { pasiulymui: x.pasiulymui, kalbos: x.kalbos }; }),
                             grafikas: sps.grafikas.map(function (g) { return { etapas: g.etapas, data: g.data }; }), priedai: sps.priedai.map(function (p) { return { n: p.n, pav: p.pav }; }) } : null,
                trukmes: trukmes.map(function (t) { return { men: t.men, tekstas: t.tekstas }; }) },
      radiniai: radiniai, pirkimoRusis: pirkimoRusis,
      patikros: patikros,
      taisykles: taisykles,
      rezimas: rezimas,
      santrauka: { kliutys: lygiai.kliutis, tikrinti: lygiai.tikrinti, rekomendacijos: lygiai.rekomendacija, info: lygiai.info,
                   gerai: patikros.filter(function (p) { return p.busena === "gerai"; }).length,
                   nepatikrinta: patikros.filter(function (p) { return p.busena === "nepatikrinta"; }).length, patikru: patikros.length }
    };
  }

  global.GP_PARENGTIS = {
    version: "1.0",
    patikrink: patikrink,
    vaidmuo: vaidmuo,
    vaidmenys: function () { return Object.keys(TXT.lt.vaidmuo); },
    vaidmensPav: function (r, l) { return tx(l).vaidmuo[r] || r; },
    grupesPav: function (g, l) { return tx(l).grupe[g] || g; },
    _spsFaktai: spsFaktai, _sutartiesTrukmes: sutartiesTrukmes, _aiskumas: aiskumoRadiniai, _panasumas: panasumas, _eilutes: eilutes,
    _pastraipos: pastraipos, _prieduTurinys: prieduTurinys, _piNuorodos: piNuorodos, _darbinisTekstas: darbinisTekstas, _bendrasPirkimas: bendrasPirkimas
  };
})(typeof window !== "undefined" ? window : this);
