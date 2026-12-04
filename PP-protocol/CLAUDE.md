# PP-protocol - Pirkimo komisijos protokolai ir pranešimai

Komisijos protokolai, raštai tiekėjams, terminai, auditas. Failas `LITGRID_Generatorius_v3.html` (LITGRID, PĮ). Istorija: `docs/istorija/PP-protocol.md`.

## Kaip veikia
- Raštai sudaromi pagal protokolo sprendimus kiekvienam tiekėjui (`pranesimuPlanas`), ne visiems viskas; kodėl nesukurta - parašoma.
- Sprendimų laukai ir balsai be numatytųjų; be jų protokolas negeneruojamas. Forma įsimenama prie pirkimo ir atkuriama.
- Peržiūra = tas pats Word. Vieno tiekėjo derybų protokolas - atskiras. Vienas dalyvis - be eilės, atidėjimas gali būti netaikomas.
- DI užklausa tik užkoduota (`shared/uzkodavimas.js`), kopijuojama, niekur nesiunčiama.
- A5, D4, D6 formose - lygiavertiškumo vertinimo lapas (Word, vidaus dokumentas; `shared/lygiavertiskumas.js`): išvada turi sutapti su eilutėmis,
  „Ne“ - tik su priežastimi. Į protokolą nepatenka, laukai įsimenami su forma.
- A4, D8, N8 (pasiūlymo galiojimo) ir A5, D9, N9 (Sutarties įvykdymo) formose - užtikrinimo patikra (`shared/garantija.js`): suma, datos, sąlygos,
  tikrumas; patikros lapas ir laiškas išdavėjui (Word). Į protokolą nepatenka, laukai įsimenami su forma; pats dokumentas nekeliamas.
- Teisės numeriai tik iš registro (ir ilgoji forma tikrinama). Lietuviškas tekstas tikromis raidėmis, ne `\u` kodais.

## Sprendimai
- LITGRID - perkantysis subjektas: nešališkumo deklaracijų pagrindas - VPT gairės. Neskelbiamoms deryboms BPS punktų nerašome (`PROTOKOLU_BPS`).
- Pretenzijų raštuose sakinio apie teismą nėra; raštas 14.1 - tik atmetus visus; klausimą uždavusio tiekėjo rašte 0 nerodome; VTEK sakinys - tik pažymėjus.
- DPS - ne pirkimo būdas. Audito žurnalas localStorage - žinoma rizika (saugoti 4 metus), priklausomybės neplėsti.

Testai: `PP-protocol/testai.html`.
