# PP-graphs - Pirkimo grafikas ir terminai

Pirkimo grafiko sudarymas ir trukmių skaičiuoklė. Failas `Litgrid_Pirkimu_grafiku_generatorius.html`. Darbo nesaugo. Istorija: `docs/istorija/PP-graphs.md`.

## Kaip veikia
- Trukmės - `shared/trukmes.js` pagal metus (nuo 2027-01-01 tik 2027 m.), etapų pokyčiai `ETAPU_POKYCIAI` (etapų suma = lentelės suma, testas).
- Įstatymo minimumai - iš registro pagal įmonės įstatymą; užuomina - atskira eilutė per visą plotį (naudotojo pastaba: ne siaurame stulpelyje).
- „Įrašyti grafiką į kortelę“ - etapai, paskelbimo ir sutarties datos (pasiūlymų terminas - ne); nesutapimas su kortele - įspėjimas.
- Angliškas pavadinimas - tik peržiūroje pasirinkus EN (forma kompaktiška); DI vertimas - „nepatvirtinta“, spausdinant - DI pastaba.
- BVPŽ ir rinkos duomenys - suskleista, neprivaloma skiltis; tik paspaudus. Pradžios data be numatytosios; tik darbo dienos.
- Logotipai - MONO. Supaprastinto pirkimo atidėjimas - 5 darbo dienos.

Testai: `PP-graphs/testai.html`.
