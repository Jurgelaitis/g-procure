# PP-cost-benefit - Pasiūlymų vertinimas, kaštų ir naudos analizė

Dvi dalys: `ekonominio_naudingumo_skaiciuokle.html` (kasdienis vertinimas, LT / EN) ir `kastu_naudos_analize.html` (pirkimai nuo 20 mln. EUR,
EPSO-G politika - ne įstatymas); `index.html` - pasirinkimas. Istorija: `docs/istorija/PP-cost-benefit.md`.

## Skaičiuoklė
- 5 žingsniai: Pirkimas, Kriterijai ir svoriai, Priedas pirkimo sąlygoms, Pasiūlymai, Rezultatai. Vien kainai vertinti ji neskirta.
- Kainos svoris skaičiuojamas pats, rekomendacijos pagal pavadinimą - be DI; gyvavimo ciklo sąnaudos be numatytųjų skaičių.
- Pereinamasis balas neprivalomas; atmesto pasiūlymo kokybės balai kitiems neperskaičiuojami. Pirkimo objekto dalys - atskiri rinkiniai tik žmogui įjungus.
- Priedas (Word, LITGRID forma) ir suvestinė - `shared/vertinimo-priedas.js`; su klaidomis nesudaroma. „Įrašyti į pirkimo kortelę“ - visada lietuviškai
  (PP-salygos skaito 8.1 p. ir priedui). Suvestinėje žodžio „laimėtojas“ nėra.
- Kriterijaus testas (2 žingsnis): kiek pigesnis turi būti pasiūlymas be kokybės balų (`kainosAtsvara`, `kriterijausTestas`), ir trys neprivalomi klausimai prie
  kriterijaus (`nauda`, `kodel`, `kiek`) su Word „Kriterijų pagrindimas“. Tai vidaus dokumentas: į priedą, suvestinę ir kortelę nepatenka. Be DI.
- Naują tekstą rašyk iškart `L(lt, en)`; funkcijose vietinio kintamojo `L` nekurk. Angliškame priede - pilni įstatymų pavadinimai.
- Saugos kriterijai - tik apie sutarties vykdymą; tiekėjo praeities rodikliai ir sertifikatai - ne kriterijai.

## Kaštų ir naudos analizė
Išsaugota, dar neatverta analizė neperrašoma; kortelės pasirinkimas saugojimo neįjungia. Analizės riba - iš `GP_THRESHOLDS.CBA`.

Idėjos, neįgyvendinta: dvikalbis priedas viename faile, EN analizėje. Testai: `PP-cost-benefit/testai.html`.
