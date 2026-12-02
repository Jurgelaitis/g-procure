# PP-carbon - Anglies pėdsakas ir ESRS duomenys

ŠESD skaičiuoklė, pasiūlymų vertinimas, ESRS duomenys ir viešas tiekėjų EPD įrankis. Istorija: `docs/istorija/PP-carbon.md`.

## Failai
`index.html`, `carbon-factors.js` (faktoriai), `evaluation.js`, `reports.js`, `taxonomy.js`, `esg-export.js` (ESRS), `epd-extract.js`, `epd.html` (viešas).

## Taisyklės
- Faktorių `id` ir `value` be suderinimo nekeisti (naudotojo sprendimas; testas). Transportas - g/(t·km), dalinama iš 1000.
- EPD reikšmė patvirtinama tik kai ji yra citatoje, o citata - dokumente; vienetai tikrinami; A1-A3 sumą skaičiuoja programa.
- „Litgrid projektų ŠESD vertinimo praktika“ - ne oficiali metodika; „metodikos savininkas“ nerašyti.
- ESRS: vienas taškas projektui ir metams, aprėptis ir metai be numatytųjų; perrašoma tik patvirtinus; pavyzdžiai neįskaičiuojami.
- Vieša ataskaita - be kainų ir tiekėjų vardų. `epd.html`: failas siunčiamas per Cloudflare Worker ir G-Procure serverį; Turnstile kraunamas tik pasirinkus failą.
- Skaičiai - `GP_MONEY`. Nenuspręsta, kas tvirtina faktorius be šaltinių.

Testai: `PP-carbon/testai.html`.
