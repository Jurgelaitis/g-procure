# PP-salygos - Pirkimo sąlygos ir sutarties projektas (svarbiausias įrankis)

Generuoja LITGRID AB ir AB „Amber Grid“ pirkimo sąlygas, formas, priedus ir sutarties projektą iš standartinių šablonų; tikrina parengtus dokumentus.
Teksto DI nerašo. Visa istorija (labai ilga): `docs/istorija/PP-salygos.md` - ieškok `grep`; planai - `docs/salygos/`.

## Failai
- `PP-SALYGOS.html` - sąsaja; `variklis.js` (`GPDocx`, `GPGen`, `GPNum` numeracija, `GPLent` lentelės, `GPAudit`); `laukai.js` (`GP_LAUKAI` - klausimai).
- Šaltiniai: `dalys.js`, `metodika.js`, `kvalifikacijos-lentele.js`, `kainu-lentele.js`, `skenuoti.js`, `paraiska-extract.js`, `ai-patarejas.js`.
- Sutartys: `sutartys.js` (parinkimas), `sutarties-blokas.js`, `sutarties-forma.js` (klausimai), `sutarciu-generatorius.js`, `sutarciu-nuorodos.js`, `vidaus-riba.js`.
- `tikrinimas.js` (patikra), `juodrastis.js`, `org-sablonai.js` (Amber Grid).
- `templates/` (LITGRID šablonai), `zemelapiai/` (vietos, taisyklės; rankiniai - `rankiniai.json`). Šablonai keičiami tik `sablonu-taisymai.py`
  (redakcinės korekcijos), `nd-formos.py`, `sutarciu-sablonai.py`; po to - `formu-versijos.py`, pakartotinai paleidus - 0 pakeitimų.

## Eiga
4 sritys: 1. Pirkimo duomenys, 2. Pirkimo sąlygos (2 dalys), 3. Sutarties projektas, 4. Dokumentai; atskirai - „Tikrinti parengtus dokumentus“.
Juodraštis naršyklėje (`gprocure.salygos.juodrastis.<id>`): atsakymai, ne failai. Pakeitus atsakymus - „Reikia pergeneruoti“.

## Principai (naudotojo)
- Jokių tylių numatytųjų: siūloma reikšmė „Siūloma (nepatvirtinta)“ su kilme, patvirtina žmogus; ko reikia ir nėra - privalomas klausimas.
- Ką dokumentai rodo aiškiai - užpildoma pati ir rodoma „Išspręsta automatiškai“ su „Keisti“; klausiama tik dilemų.
- Kas pašalinta ar pakeista - rodoma 4 žingsnyje.
- Šablonų turinio nekeisti; redakcines klaidas (tarpai, skyryba, numeriai) taisyti galima neklausiant; turinio klausimai - į laiško LITGRID juodraštį (privačiai).
- Oficialiuose dokumentuose - be žalios, be U+2013 / U+2014, lentelės DXA ir FIXED, A4; tikrinama Word struktūra (`GPDocx.wordPatikra`) ir Pages.
- Numeriai - tekstu (`GPNum`); SPS priedai ir lentelės pernumeruojami, nuorodos perrašomos; nuoroda į pašalintą - „Patikrinkite“.
- Tiekėjo duomenys, kaina, atstovai, sutarties numeris - pildoma sudarant sutartį; asmenų klausimų prieš pirkimą nekurti („Rengė:“ - vienintelė išimtis).
- Grupės iždo užtikrinimo ribos į saugyklą NERAŠYTI (kode, testuose, dokumentuose) - naudotojas ją įveda pats (`vidaus-riba.js`).
- Generavimo pasas Word faile - be atsakymų. DI siuntimas - tik leidus ir ne nacionalinio saugumo pirkime (`GP_NS_DI`).

## Svarbiausi sprendimai
- Pasiūlymo galiojimas - visada 90 kalendorinių dienų, be klausimo. Pirkimo grafikas - iš kortelės arba žmogus įterpia pats.
- Derybų apimtis į kortelę - tik paspaudus „Įrašyti į pirkimo kortelę“ 4 žingsnio „Kas toliau“ (kai derybos vykdomos ir pasirinkta kortelė;
  `derybuKortelei`, `GP_KORTELE.irasykDerybas`). Ją rodo derybų įrankis.
- Centralizuotas pirkimas pagal VPĮ (AKV) - tik LITGRID + EPSO-G, tik LT. DPS LITGRID - kol kas tarptautinės vertės.
- Sutarties klausimas 1 žingsnyje: „Ar taikomos tipinės LITGRID AB sutarties standartinės sąlygos?“; „Ne“ - esminės sąlygos SPS.
- Netaikomas punktas - „Punktas netaikomas.“ (numeriai nesikeičia); pirkimo numeris neprivalomas; pavadinimas „X pirkimo sutartis“.
- Amber Grid: prekės, paslaugos ir atkurta statybos rangos sutartis (pažymėta „atkurta“).
- PĮ 80 str. 2 d. klausimas „Taip“ galimas tik nurodžius pagrindą. Tik pašalinimo pagrindai - kvalifikacijos punktai ir 3.7 p. pašalinami.
- Kainų lentelė iš Excel: iki 20 pozicijų formoje, daugiau - priedas. Planuojami įkainiai niekada neperkeliami.
- Atidėta: nuolaidų kainodara, laisvas tekstas rangos sutarčiai, dalies klausimų tekstų peržiūra (naudotojo).
- Laukia naudotojo ar LITGRID: derėtinų sąlygų ir DPS LT/EN priedėlių klausimai, 833/2014 eilutės kai kuriuose šablonuose, 5 lentelės K-2 ir kt. (istorijoje).

Testai: `PP-salygos/testai.html` (3 dalys; po pakeitimo naujam šeimos sakiniui - ir privalomų nuostatų sargas `testaiPrivalomos`).
Tikrinti ir Pages (PDF eksportu) - teksto neturi dingti.
