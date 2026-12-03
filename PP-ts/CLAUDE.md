# PP-ts - Techninė specifikacija ir rinkos konsultacija

TS kūrimas ir patikra su DI, rinkos konsultacijos klausimynas ir suvestinė. Darbo nesaugo. Istorija: `docs/istorija/PP-ts.md`.

## Failai
`TS_Asistentas.html` (moduliai `TsApimtis`, `RinkosKonsultacija`, `RinkosSuvestine`, `Vykdytojas`, `TSGenerator`), `ts_asistentas_modules.js`.

## Sprendimai
- TS aprašo TIK pirkimo objektą: be kvalifikacijos, vertinimo, sankcijų, užtikrinimų, vertės, priėmimo tvarkos (`TsApimtis` šalina ir pernumeruoja).
  Garantija ir rezultatų naudojimo sąlygos - TS dalis. Kvalifikacija niekada nesiūloma į TS.
- Vykdytojas: juosta su organizacija ir įstatymu (PĮ / VPĮ) lemia nuorodas, DI instrukcijas ir kvietimo sąvokas (T1).
- DI kainos įvertis - orientacinis, į vertės laukus neperkeliamas. DI citata rodoma tik jei yra tekste; teisės nuoroda - tik jei tokia instrukcijoje.
- Ta pati taisyklių ir DI pastaba - viena. Žaliasis pirkimas be numatytojo. Objekto tipas privalomas.
- Rinkos konsultacija: kvietimas LITGRID formos tekstu, klausimus įtraukia žmogus; vieša suvestinė be dalyvių pavadinimų, kainų ir konfidencialių pastabų.
- Kibernetinio saugumo skyrius - taisyklėmis, be DI; tiekėjų atrankos ir sutarties reikalavimai į TS nerašomi.
- Prekės ženklo pastaboje - lygiavertiškumo kortelė (`shared/lygiavertiskumas.js`, be DI): patvirtintas sakinys įrašomas į „Tikrinti TS“ tekstą pastabos
  vietoje ir į ataskaitą; lentelėje ar sąrašo punkte į tekstą nerašoma - pasakoma. Nauja analizė atsakymus išvalo.
- Nuorodos lauko (parsisiųsti iš URL) nebėra - negrąžinti. DI siuntimas - per nacionalinio saugumo užtvarą.
- Word - oficialus stilius, DI požymiai. Nauja iš HTML kviečiama App funkcija - į registracijos sąrašą po `App.init`.

Testai: `PP-ts/testai.html`.
