# PP-home - portalas ir bendri svetainės puslapiai

Puslapiai gyvena SVETAINĖS ŠAKNYJE, ne čia: `PP-home/` liko tik trys nukreipimo failai seniems adresams. Visa istorija: `docs/istorija/PP-home.md`.

## Failai (šaknyje)
- `index.html` - portalas (katalogas, „Mano pirkimai“ santrauka, teisės stebėsenos blokas); `G-Procure_Project.html` - „Apie G-Procure“;
  `kryptis.html` - „Vizija“ (adresas nekeičiamas); `G-Procure_About.html` - „Kontaktai“ (pasiūlymų forma).
- `mano-pirkimai.html` - darbo stalas (terminai, laiko juosta, CVP IS patikra, prisegti, .ics ir savaitės planas Word su teisės pokyčiais);
  `pirkimu-korteles.html` - pirkimų kortelės (`noindex`).
- `privatumas.html`, `slapukai.html`, `ai-valdymas.html`, `saugumas.html`, `prieinamumas.html`, `atsargine-kopija.html` (LT / EN du blokai);
  `skelbimo-parengtis.html` - tik nukreipimas į PP-salygos „Tikrinti“.

## Taisyklės (naudotojo sprendimai)
- Viešai - „prototipai ir idėjos“: ne sistema, platforma, produktas ar naudojamas sprendimas (sargas). Vizijoje be siekių skaičiais.
- Asmeninis Arūno Jurgelaičio projektas, ne oficiali įmonių paslauga; kontaktas - darbo el. paštas; biuro adreso negrąžinti.
- Įvadai paprasti: šūkis „Intelligence for the decisions that build tomorrow.“ / „Įžvalgos sprendimams, nuo kurių priklauso rytojus.“ ir vaizdas.
  Be būklės ir autoriaus juostos, be mygtukų, be skaičių juostos (pašalinta - negrąžinti). Būklė - poraštėje ir „Apie G-Procure“.
- Meniu visur tas pats: Apie G-Procure · Vizija · Tiekėjams · Kontaktai (`shared/svetaines-meniu.*`); meniu nuorodų poraštėje nekartoti.
- Įrankių pavadinimai - pagal funkcijas (2026-11-28), vienodi kortelėje, `shared/irankiai.js`, `<title>`, antraštėje ir sąrašuose.
- Įrankio aprašas: kortelės `.card__desc` = `sumLt` / `sumEn` (`shared/irankiai.js`, sargas lygina). Pasikeitus įrankiui - abi vietos.
- Pakeitus, ką modulis siunčia ar saugo, atnaujink `privatumas.html`, `slapukai.html`, `ai-valdymas.html` (LT ir EN faktų sargas).
- `data-lt` tekstas yra ir pradiniame HTML; naujas viešas puslapis: hreflang trejetas, Open Graph, piktograma, griežta CSP, įrašas sarguose.
- YouTube nuoroda - tik poraštėse; įterptų grotuvų nėra. PP-esg kataloge nėra (nebevystomas).
- Ekrano vaizdai kortelėms - `.github/testai/miniaturos.py` (tik išgalvoti duomenys); pasikeitus išvaizdai sugeneruok iš naujo.

Testai: `shared/testai.html` (grupės `testaiApie1114`, `testaiKryptis1114`, `testaiKontaktai1128`, `testaiManoPirkimai1125`, `testaiTeisePlane1205`,
`testaiPaieska1114` ir kt.).
