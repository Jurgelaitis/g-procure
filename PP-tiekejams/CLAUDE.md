# PP-tiekejams - G-Procure Tiekėjams

Viešas informacinis asistentas apie CVP IS pirkimus (bet kurio vykdytojo). Dokumentai skaitomi naršyklėje. Istorija: `docs/istorija/PP-tiekejams.md`, `docs/tiekejams/`.

## Failai
`index.html`, `cvpis.js` (CVP IS), `asistentas.js` (DI atsakymai), `klausimai.js` (klausimai ir kontrolinis sąrašas be DI), `zinios.js` (žinių bazė PĮ / VPĮ),
`paieska.js`, `sw.js` (be interneto: pridėjus ar pakeitus failą - `SAVI` ir nauja `VERSIJA`).

## Kaip veikia
- Pirkimas pagal nuorodą, numerį ar paiešką; viešas dokumentų ZIP parsisiunčiamas per serverį arba įkeliamas. VPT duomenys - be sesijos.
- Vykdytojas ir įstatymas iš skelbimo, sąlygų, VPT ar organizacijų sąrašo - galioja tik naudotojui patvirtinus; kitaip DI įstatymo neteigia.
- Apžvalga, laiko juosta, pasirengimo planas (Word), „Tik tai, ką reikia padaryti“. Siūlomi klausimai - iš sprendimo sakinių, be DI.
- Kontrolinis sąrašas: kas aišku iš dokumentų - be DI; likę punktai - su DI tik paspaudus. Citatos tikrinamos.
- LT ir EN bei skaičių ir žodžių sutikrinimas; nutrauktas pirkimas, tolesnis etapas, sistema, rinkos konsultacija - atskirai.

## Taisyklės
- „VPT sąraše nėra“ ir ryšio klaida - skirtingi pranešimai. Terminas rodomas su šaltiniu.
- DI atsakymas - su žyma; prie klausimo pasakyta, kad tai ne teisinė konsultacija. Paties įkelti failai - per nacionalinio saugumo užtvarą.
- Žinių bazės teisės tekstas - tik perskaičius e-tar; šaltinio laukai `galiojaIki`, `toliau`. Teisės specialistas jų dar neperžiūrėjo.
- Įvadas be mygtukų ir būklės juostos.

Testai: `PP-tiekejams/testai.html`.
