# PP-teise - Pirkimų teisės stebėsena

Kas pasikeitė, kas įsigalios: nacionalinė ir ES teisė. Istorija: `docs/istorija/PP-teise.md`; eiga - `docs/teise/administravimas.md`.

## Failai
`index.html`, `admin.html` (redaguojama vietoje), `duomenys/registras.json`, `registras-es.json`, `saltiniai.json`, `es-saltiniai.py` (ES leidinių biuras,
EP eiga), `sw.js` (keičiant kodą ar duomenis - `VERSIJA`). Branduolys - `shared/teise-stebesena.js`.

## Taisyklės
- Nepavykusi patikra ar neįkeltas registras niekada nerodomas kaip „pokyčių nėra“. Datos nespėjamos. Ištraukos - pažodinės.
- Naujas įrašas - tik perskaičius e-tar ar EUR-Lex; be specialisto patvirtinimo - „laukia“. Specialisto juostos portale nerodyti.
- Savaitinė užduotis (`pp-teise-savaitine-patikra`, pirmadieniais 8.08) pati skelbia faktus: pirmadienį duomenų failuose neužfiksuotų pakeitimų nepalikti,
  `main` turi būti push'intas.
- Testas, kuris priklauso nuo registro turinio, negali remtis įrašų skaičiumi ar konkrečia eilute.
- Portale blokas rodo tik redakcinio prioriteto įrašus; laiko juosta - tik modulyje. Peržiūros žyma nėra patvirtinimas.

Testai: `PP-teise/testai.html`, `es-saltiniai-testai.py`.
