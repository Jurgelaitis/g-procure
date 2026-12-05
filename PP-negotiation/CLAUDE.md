# PP-negotiation - Pasiūlymų analizė ir derybos

Pasiūlymų palyginimas, įkainių matrica, derybų ribos ir rekomendacijos (LT / EN). Failai `EPSO-G_Derybu_Pasirengimo_Irankis.html`, `di-skaitymas.js`.
Istorija: `docs/istorija/PP-negotiation.md`.

## Kaip veikia
- Pasiūlymai iš Excel, CSV, PDF, DOCX, įklijavimo; keli failai - peržiūra, niekas neįrašoma iki „Priimti pažymėtus“.
- Matricos langelis: įkainis, ženklas ir procentas, be žodinių žymų; paaiškinimas - užvedus. Slenksčiai - darbo nuostatos, ne teisės normos.
- Nepilnas pasiūlymas nerikiuojamas; rizikingai žemas įkainis tikslui nenaudojamas. „Rinkos vidurkio“ nėra - mediana.
- „Skaityti su DI“ - tik PDF, kurio įrankis neperskaitė, tik mygtuku; priima žmogus, reikšmės su DI žyma, Excel - DI lapas ir požymiai.
- DI užklausos tik užkoduotos (procentai, kodai); kitų tiekėjų informacijos tiekėjui neatskleisti.
- Derybų apimtis (dėl ko deramasi pagal pirkimo sąlygas) - strategijos viršuje: iš pirkimo kortelės (įrašo pirkimo sąlygų įrankis) arba ranka.
  Kai deramasi tik dėl kainos, parodomi mainai ir pageidaujamos sąlygos, kuriuos reikia patikrinti. Įrankis nieko nedraudžia, tik parodo.

## Sprendimai
- Derybų ribos - įrankio prielaidos; rezervinė riba - dabartinis pasiūlymas, ne daugiau už PV; PV - numatoma pirkimo vertė.
- Atviras ir ribotas konkursas - tik analizė (derybos draudžiamos). Vykdytojai - keturios grupės įmonės ir „Kita“.
- Naują tekstą rašyk iškart LT ir EN (`L(lt, en)`, `data-en`). Skaičiai - per `GP_MONEY`.

Testai: `PP-negotiation/testai.html`.
