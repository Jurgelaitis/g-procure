# PP-market-KPI - Rinkos rodikliai ir kainų indeksavimas

Viešų kainų rodiklių stebėsena ir indeksavimo sąlygos pasiūlymas pirkimui. Istorija: `docs/istorija/PP-market-KPI.md`, ribos - `docs/market-kpi/`.

## Failai
`EPSO-G_Rinkos_KPI_skydelis.html`, `indekso-testas.js` (indekso testas), `osp.js` (Oficialiosios statistikos portalas), `rinka.js` (Eurostat, ECB, Comext, FRED per serverį),
`backend-rinka-routes.js` (serverio `routes/rinka.js` - diegiama ranka, pirma serveris, tada klientas).

## Kaip veikia
- Viršuje „Jūsų pirkimas“: pavadinimo laukas pirmas, 1 blokas „Diagnozė“ (rodikliai, rinkos padėtis), 2 blokas „Veiksmai“ (sąrašas su „?“, penki sąlygos
  žingsniai, „Įrašyti į kortelę“). Rinką parenka pavadinimas: kelioms tinkant vienodai sprendžia pirkimo rūšis, o kai ir ji neatsako - klausiama „Kuri rinka?“.
- Rūšis: iš žodžio pavadinime, spėta pagal rinką arba klausiama (remontas, valymas). Be rūšies išvados apie indeksus nėra.
- Du svarbiausi rinkos rodikliai rodomi visada; šalia trumpo pokyčio - per 12 mėn. Verdikte - tik indeksų vardai, be reikšmių.
- Įmonė: pasirinkta ranka svarbesnė už kortelės; įrašant į kitos įmonės kortelę - klausiama. Nuo įmonės priklauso ir įstatymas.
- Nustojusio skelbti šaltinio rodiklis žymimas ankstesniu, net jei tikrintas ką tik (`nebeskelbia`); dienos eilutė pratęsiama ne ilgiau kaip 13 d.
- Ar peržiūros sąlyga privaloma - pagal kortelės sutarties trukmę (daugiau nei 6 mėn.), ne pagal rinkos ribas.
- Indekso testas (suskleistas po „Veiksmai“): kada ir kiek pagal pasirinktą indeksą būtų keista kaina praeityje; riba ir tarpas - LITGRID 5 % ir 6 mėn.,
  kitoms įmonėms 12 mėn.; LITGRID darbams lemia „Visos statybos sąnaudos“. Prekėms šalia GKI siūlomi siauresni GKI
  (be naftos, elektros įranga, elektronika), bet nepažymėti. Testas - ne prognozė. Į kortelę - tik pažymėtas indeksas, vienas įrašas
  (`pp-market-kpi:indekso-testas:pasirinkta`); PP-salygos jį rodo atskira eilute. Be DI ir serverio, būsena - tik atmintyje.
- Atvėrus duomenys atnaujinami patys (kas 12 val.); rankinis įvedimas - atsarginis kelias. Įmonės: LITGRID, Amber Grid, Energy cells, EPSO-G - skirtingi profiliai.
- Doleriniai rodikliai rodomi ir eurais (ribos - pagal dolerius). Importo kilmė - tik statistika.

## Sprendimai
- C lygmuo „tiekimo nutrūkimo rizika“ pašalintas - negrąžinti. Licencijuotų šaltinių (Baltic, Drewry, TAC, S&P, SCFI) nejungti.
- Ribos - 75 ir 95 procentilis (`docs/market-kpi/ribos-2026-11.md`), peržiūra kartą per metus (2027 m. lapkritį).
- Kai nežinomi rodikliai sudaro daugiau nei pusę svorio - „Nepakanka duomenų“, veiksmų nesiūlome. Peržiūros slenkstis formuluotėje - 5 %.
- Formuluotės - VPT tipinių sutarčių pagrindu, teksto EN režime nerodome; galutinį tekstą tvirtina teisininkas.
- GSCPI vadinamas „Pasaulinio tiekimo sutrikimų indeksas“, žodžio „spaudimas“ nėra. Įspėjimai - faktas, ne vertinimas.
- `VEIKSMU_KODEL` ir kitų įmonių profilių tekstai - juodraštis naudotojo peržiūrai.

Testai: `PP-market-KPI/testai.html`.
