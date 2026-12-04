# PP-report - Mažos vertės pirkimo apklausa ir pažyma

Elektroninė apklausa iki 15 000 Eur be PVM ir pirkimo pažyma (LITGRID mažos vertės aprašo 1 ir 2 priedai). Istorija: `docs/istorija/PP-report.md`.

## Failai
- `PP-report.html` - pažyma; `apklausa.js` (`GP_APKLAUSA`, grynos funkcijos), `apklausa-ui.js` (iniciatoriaus vaizdai), `apklausa.css`.
- `pasiulymas.html`, `pasiulymas.js` - viešas tiekėjo puslapis (be DI, be slapukų juostos, nieko nesaugo); `/k/` - trumpos nuorodos.

## Kaip veikia apklausa
Iniciatorius paskelbia -> kvietimus siunčia iš SAVO pašto -> tiekėjas parengia laišką su duomenų bloku -> iniciatorius įkelia laišką -> atvėrus
taisyklės sudaro eilę -> žmogus įvertina atitiktį ir patvirtina -> pažyma -> pranešimai tiekėjams -> užbaigta.
- Būsenos po sprendimo: rengiama, teikiama, patvirtinta, užbaigta (iki 5 000 Eur - be pažymos). Žurnalas su antspaudais, vientisumo patikra.
- Laiku - tik gauta ANKSČIAU už terminą. Vienodos kainos - anksčiau gautas. Pavėluotas - nevertinamas. Kaina su PVM klausiama, ne spėjama.
- Lėšos = numatoma vertė; kai laimėtojo kaina viršija, klausiama „Ar lėšos padidintos?“. 3 tiekėjai - tik patarimas.
- Kainų sklaida (`kainuSklaida`, kai eilėje bent 2): mažiausia, vidurinė (mediana), didžiausia, skirtumas; prie kiekvieno pasiūlymo - kiek procentų
  nuo vidurinės. Tik skaičiai, be ribos ir be įspėjimo; pažymoje neįrašoma. Neįprastai mažos kainos patikra - atskira (vidurkis, `nmk_riba`).
- Nacionalinis saugumas - pagal BVPŽ sąrašą ir prieigą (virš 5 000 Eur). CPO klausimas nebūtinas, kai mažiau kaip 15 000 Eur.
- Naujas kvietimo ar pasiūlymo laukas - ir į `kvietimoForma`, `pasiulymoForma`, `apklausosForma`; tik kai yra (antspaudai nesikeičia).

## Pažyma
- Patikra prieš generuojant puslapyje (`shared/vedlys.js`); sumos tekstu (`data-suma`, `GP_MONEY.sumaLauke`); peržiūra ir Word - iš tų pačių eilučių.
- Iš apklausos parengtai pažymai Word raštų nekuriama (pranešimai - apklausoje). Kvalifikacijos neatitikęs lieka eilėje, laimi kitas.
- Galimo laimėtojo sakinys - tik įvertinus; CPO, nacionalinis saugumas, derybos - be numatytųjų. Tvirtintojai - pagal Aprašo 12 p. (30 000 Eur).

## Sprendimai
- Laiškai siunčiami tik iš žmogaus pašto; iš serverio nieko nesiųsti. Pasiūlymų pateikimas pačiame G-Procure - ilgalaikis tikslas, dabar nekurti.
- „Skaitmeninio apklausos srauto“ prototipas pašalintas (2026-12-02) - negrąžinti. Aprašo pakeitimai nepatvirtinti.
- Eilę sudaro taisyklės, ne DI. Asmenų klausimų į apklausą nedėti.
- Apklausos bandymas su tikru paštu - atidėtas.

Saugykla: `gprocure.apklausos`. Testai: `PP-report/testai.html`, `serveris/testai.html` (nuorodos).
