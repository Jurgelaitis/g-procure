# PP-qual - Kvalifikacijos reikalavimai

Tiekėjų kvalifikacijos reikalavimai: generavimas ir patikra su DI bei taisyklėmis, proporcingumo skaičiuoklė pagal VPT Metodiką. Darbo nesaugo.
Failas `PP-QUAL.html`. Istorija: `docs/istorija/PP-qual.md`.

## Sprendimai ir taisyklės
- Skaičiavimas - tik `shared/proporcingumas.js` (be savos kopijos); specialistai - `shared/specialistas.js`; koeficientai 0,3 / 0,5 - modulio rekomendacija.
- Patvirtinimas, vertimas ir pastabos galioja reikalavimo REDAKCIJAI; patikra gali būti pasenusi, neatlikta niekada nerodoma „be pastabų“.
- Word - tik per `eksportoPatikra()`; nepatvirtinta ar nepatikrinta - JUODRAŠTIS. Tiekėjams skirtame Word - tik reikalavimai.
- EN vertimas tikrinamas (skaičiai, kalba) ir tvirtinamas žmogaus. DI pataisas taiko tik žmogus; DI skaičių pats neskaičiuoja.
- R12: laikotarpis trumpesnis už Metodikos - „Patikrinkite“, ilgesnis - informacija. R17: sertifikatas be „arba lygiavertis“ - pastaba.
- Lygiavertiškumo kortelė (4 žingsnis, `shared/lygiavertiskumas.js`, be DI): prie sertifikato ar atestato klausiama, ką jis turi patvirtinti ir kokie
  įrodymai tinka. Patvirtintas sakinys - nauja reikalavimo redakcija (reikalavimas ir pateikiami dokumentai atskiromis eilutėmis); atsakymai nesaugomi.
- Žaliasis pirkimas - privalomas atsakymas, be numatytojo; savaime kvalifikacijos reikalavimo nereiškia. Dalims - reikalavimai pagal dalies vertę.
- Kategorija E - „Aplinkos apsaugos vadybos priemonės“. Rinkos pajėgumas - tik skaičiai, be įmonių pavadinimų, tik paspaudus.
- DI siuntimas - per nacionalinio saugumo užtvarą. P1-11 nekeičiama.

Testai: `PP-qual/testai.html`.
