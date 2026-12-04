# PP-ts - Techninė specifikacija ir rinkos konsultacija

TS kūrimas ir patikra su DI, rinkos konsultacijos klausimynas ir suvestinė. Darbo nesaugo. Istorija: `docs/istorija/PP-ts.md`.

## Failai
`TS_Asistentas.html` (moduliai `TsApimtis`, `RinkosKonsultacija`, `RinkosSuvestine`, `Vykdytojas`, `TSGenerator`), `ts_asistentas_modules.js`,
`specifikacijos-budas.js` (`GP_TS_BUDAS` - gryna logika be DI ir be DOM).

## Sprendimai
- TS aprašo TIK pirkimo objektą: be kvalifikacijos, vertinimo, sankcijų, užtikrinimų, vertės, priėmimo tvarkos (`TsApimtis` šalina ir pernumeruoja).
  Garantija ir rezultatų naudojimo sąlygos - TS dalis. Kvalifikacija niekada nesiūloma į TS.
- Specifikacijos būdas (1 žingsnis, be numatytojo): rezultatas, technologija ar mišrus. Pagalba renkantis - 5 klausimai, būdą siūlo taisyklės, pasirenka
  žmogus. Rezultatus (ką gausite, riba, kaip ir kada tikrinama) ir būtinus reikalavimus (kodėl būtina) įrašo žmogus; iš jų be DI sudaromi skyriai „Norimi
  rezultatai“, „Būtini techniniai reikalavimai“ ir atitikties lentelės eilutės. DI rašo likusius skyrius pagal būdą (serverio šablonai): sprendimo detalių
  neprigalvoja, ko nežino - „[įrašyti ...]“. Patikra be DI (tik perkant rezultatą): kur aprašytas
  sprendimas, o ne rezultatas, ir ar nurodytas tikrinimas - pastaba, eksporto nestabdo.
- Būdo priminimai kitiems žingsniams įrašomi į kortelę (`pp-ts:budas:*`) tik paspaudus; PP-salygos juos rodo atskira skiltimi.
- Vykdytojas: juosta su organizacija ir įstatymu (PĮ / VPĮ) lemia nuorodas, DI instrukcijas ir kvietimo sąvokas (T1).
- DI kainos įvertis - orientacinis, į vertės laukus neperkeliamas. DI citata rodoma tik jei yra tekste; teisės nuoroda - tik jei tokia instrukcijoje.
- Ta pati taisyklių ir DI pastaba - viena. Žaliasis pirkimas be numatytojo. Objekto tipas privalomas.
- Rinkos konsultacija: kvietimas LITGRID formos tekstu, klausimus įtraukia žmogus; vieša suvestinė be dalyvių pavadinimų, kainų ir konfidencialių pastabų.
- Suvestinės 4 žingsnyje - punktai, dėl kurių pasisakė dalyviai (be DI): punktas pastabai atpažįstamas iš nuorodos ar teksto („TS 3.2 p.“, pažymima
  „patikrinkite“), ar dalyvis įvykdytų - siūloma su citata, pažymi žmogus. Prie punkto skaičiuojami tik dėl jo pasisakę dalyviai, nenagrinėtos pastabos
  neįskaičiuojamos. Kurio kas nors neįvykdytų - žmogus renkasi „Palikti“ (kodėl būtina) ar „Keisti“ (ką keisti); vidaus ataskaitoje - 3 skyrius, tik
  vidaus dokumente.
- Kibernetinio saugumo skyrius - taisyklėmis, be DI; tiekėjų atrankos ir sutarties reikalavimai į TS nerašomi.
- Prekės ženklo pastaboje - lygiavertiškumo kortelė (`shared/lygiavertiskumas.js`, be DI): patvirtintas sakinys įrašomas į „Tikrinti TS“ tekstą pastabos
  vietoje ir į ataskaitą; lentelėje ar sąrašo punkte į tekstą nerašoma - pasakoma. Nauja analizė atsakymus išvalo.
- Nuorodos lauko (parsisiųsti iš URL) nebėra - negrąžinti. DI siuntimas - per nacionalinio saugumo užtvarą.
- Word - oficialus stilius, DI požymiai. Nauja iš HTML kviečiama App funkcija - į registracijos sąrašą po `App.init`.

Testai: `PP-ts/testai.html`.
