# PP-plan - Pirkimų planas ir vertės ribos

Metinio pirkimų plano analizė bet kuriai perkančiajai organizacijai. Duomenys tik naršyklėje, DI nenaudojama. Istorija: `docs/istorija/PP-plan.md`.

## Failai
`EPSO-G_pirkimu_planavimas_MVP.html` (modulis), `plano-grupes.js` (`GP_PLANO_GRUPES` - grynos funkcijos, sumos centais), `bvpz-grupes.js`
(sugeneruota iš `shared/cpv-data.js`), `bvpz-kodai.html` (BVPŽ paieška, adresas `#q=`).

## Kaip veikia
- 5 skirtukai: Apžvalga, Pirkimų sąrašas, Ribos ir grupės, Terminai ir krūvis, Centralizavimas. Juosta su organizacijomis; pasirinkus - tik jos planas.
- Grupės pagal vertės skaičiavimo metodiką: prekės ir paslaugos - 3 BVPŽ skaitmenys, darbai - pagal objektą; kitokia grupė ar nereguliarus -
  tik su pagrindimu. Būdo ir vertės patikra - `GP_TAISYKLES.budoVerte`; ribos - `shared/thresholds.js`; trukmės - `shared/trukmes.js`.
- Be procedūros (`VS`, `SI`): į grupes, ribas, trukmes ir centralizavimą neįskaičiuojami, atskiras blokas (2026-12-02).
- Importas (Excel / CSV): palyginimas prieš įrašant, stulpelių susiejimas ranka, CVP IS suvestinės atpažinimas; organizacija atpažįstama tik tiksliai.
- Eksportas: Excel (grįžta be nuostolių), PDF su lietuviškomis raidėmis, CVP IS suvestinė į NAUDOTOJO įkeltą šabloną.
- „+ Kortelė“ - pirkimo kortelė iš eilutės; sutarčių žemėlapis - tik paspaudus (siunčiamas įmonės kodas).

## Sprendimai
- 12 mėn. nuo pirmojo pristatymo būdo nediegti ir nesiūlyti (2026-11-29). Centralizavimo santaupų eurais nerodyti.
- Mažos vertės apklausos rūšis - tik pagal įmonės aprašą (`GP_ORG` `mvApklausa`); be aprašo nesiūloma (EPSO-G aprašo neturime).
- Grupės klaida rodoma prie kiekvieno tos grupės pirkimo. Įmonė be numatytosios.
- CVP IS suvestinė su tikru šablonu dar neišbandyta (naudotojas atidėjo; 2027 m. suvestinė - iki kovo 15 d.).

Saugykla: plano raktas ir `gprocure.planas.organizacijos`, `gprocure.planas.stulpeliai`. Testai: `PP-plan/testai.html`.
