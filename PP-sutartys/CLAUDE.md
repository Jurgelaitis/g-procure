# PP-sutartys - Sutarties pakeitimai

Susitarimo dėl sutarties pakeitimo projektas, vienašalis nutraukimas ir parengto susitarimo patikra. Be DI. Branda - bandomas prototipas.
Istorija: `docs/istorija/PP-sutartys.md`; vieši pavyzdžiai ir teismų praktika - privačiai `g-procure-privatu/sutartys/pakeitimai-2026-11/`.

## Failai
`index.html`, `pakeitimai.js` (`GP_PAKEITIMAI`, gryna logika), `pakeitimai-ui.js`, `dokumentas.js` (peržiūra, tekstas, Word), `patikra.js`
(`GP_SUSITARIMO_PATIKRA`), `patikra-ui.js`, `pakeitimai.css`.

## Kaip veikia
- Pradžia - sutarčių paieška pagal žodžius (siunčiamas tik vykdytojo kodas; paieška naršyklėje), iš viešų duomenų užpildoma sutartis.
  Pasiūlytos reikšmės (pavadinimas, kaina, forma) - pažymėtos, patvirtina žmogus.
- 3 žingsniai: Sutartis, Pakeitimai, Dokumentai. Rūšys `TIPAI`: kainos perskaičiavimas, papildomi, atsisakomi, terminas, subtiekėjai,
  tiekėjo pakeitimas, asmenys, kitos sąlygos, vienašalis nutraukimas (rengiamas atskirai).
- Pagrindą renkasi žmogus; ribos centais; įstatymas PĮ arba VPĮ pagal vykdytoją ar žmogų (`REZ`, `suRezimu`). Kol yra klaidų - Word nerengiamas.
- Formos: LITGRID šeimos ir VPT tipinės prekių ir paslaugų sąlygos; kainos taisyklė - iš formos, žmogus gali keisti.
- Žiniaraštis: eilutės perskaičiuojamos pagal formos koeficientą; įkainių lentelė - ne sumos. Indeksai - OSP ir Eurostat (`shared/osp-indeksai.js`).
- Patikra: failai lieka naršyklėje; lygiai klaida / patikrinkite / informacija; su portalu lyginama tik paspaudus.

## Sprendimai
- Teisinis teiginys - tik iš registro arba perskaityto teismo sprendimo. Šalių atstovų ir asmenų klausimų nekurti.
- Įkainiai, suapvalinti kitaip nei forma, - „Patikrinkite“ (nekeisti). Formulės su X generatoriuje nėra.
- Nesiūlyti: tiekėjo pakeitimas dėl teisinės formos, preliminarioji sutartis su keliais pirkėjais. Sutarties valdymas (prievolės ir kt.) - praleidžiamas.
- U+2060 Word faile palikti (Pages kitaip praranda brūkšnelį).

Saugykla: `gprocure.pakeitimai`. Testai: `PP-sutartys/testai.html`.
