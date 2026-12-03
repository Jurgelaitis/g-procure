# PP-market-KPI - Rinkos rodikliai ir kainų indeksavimas

Viešų kainų rodiklių stebėsena ir indeksavimo sąlygos pasiūlymas pirkimui. Istorija: `docs/istorija/PP-market-KPI.md`, ribos - `docs/market-kpi/`.

## Failai
`EPSO-G_Rinkos_KPI_skydelis.html`, `indekso-testas.js` (indekso testas), `litgrid-formos.js` (kainos peržiūros taisyklės
LITGRID sutarčių formose, pažodžiui), `osp.js` (Oficialiosios statistikos portalas), `rinka.js` (Eurostat, ECB, Comext, FRED per serverį),
`backend-rinka-routes.js` (serverio `routes/rinka.js` - diegiama ranka, pirma serveris, tada klientas).

## Kaip veikia
- Viršuje „Jūsų pirkimas“: pavadinimo laukas pirmas, 1 blokas „Diagnozė“ (rodikliai, rinkos padėtis), 2 blokas „Veiksmai“ (sąrašas su „?“, penki sąlygos
  žingsniai, „Įrašyti į kortelę“). Rinką parenka BVPŽ kodas (kortelės ar parašytas pavadinime), tada pavadinimas, kelioms tinkant vienodai - pirkimo
  rūšis, o kai ir ji neatsako - klausiama. Radus antrą rinką (`antrosRinkos`) rodomos abi ir klausiama, kuri pagrindinė. Grįžus rinka imama iš kortelės.
- Rūšis: iš žodžio pavadinime, spėta pagal rinką arba klausiama (remontas, valymas). Be rūšies išvados apie indeksus nėra.
- Du svarbiausi rinkos rodikliai rodomi visada; šalia trumpo pokyčio - per 12 mėn. Verdikte - tik indeksų vardai, be reikšmių.
- Sutarties trukmė - iš kortelės arba įrašyta ranka. Ilgesnei nei 12 mėn. (`ILGA_NUO`) rinkos padėtis vertinama ir pagal 12 mėn. pokytį
  (doleriniai - eurais, ribos `thr12`); bendroje dalyje - tik trumpas langas.
- Būsenų žodžiai: „Kainos ramios“, „Kainos kyla“, „Kainos kyla sparčiai“ (ne režimas, ne raudona).
- LITGRID pirkimui - sutarties formos taisyklė ir indeksai (`litgridForma`), kitoms įmonėms - VPT tipinės sąlygos.
- Gamintojų kainos: elektros įrangai - elektros įrangos indeksas, IT ir apskaitai - elektronikos, kitoms prekėms - be naftos (`PROFILIO_GKI`).
- Kol rinkos ar indeksų duomenys pavyzdiniai, į kortelę ir Word neįrašoma. Word dokumentas bylai (1-2 psl., be DI) - `wordTurinys`, `kurkWord`.
- Spausdinama tik pirkimo apžvalga (`body.tik-apzvalga`). Retesni veiksmai - po „Daugiau“.
- Perkrovus apžvalga lieka iki skirtuko uždarymo (sessionStorage `gprocure-kpi-apzvalga`): tik tai, ką įrašė ar pažymėjo žmogus.
- Įmonė, rūšis ir trukmė: pasirinktos ranka svarbesnės už kortelės (`ORG_RANKA`, `trukmeKilme`); įrašant į kitos įmonės kortelę - klausiama. Nuo įmonės priklauso ir įstatymas.
- Nustojusio skelbti šaltinio rodiklis žymimas ankstesniu, net jei tikrintas ką tik (`nebeskelbia`); dienos eilutė pratęsiama ne ilgiau kaip 13 d.
- Ar peržiūros sąlyga privaloma - pagal kortelės sutarties trukmę (daugiau nei 6 mėn.), ne pagal rinkos ribas.
- Indekso testas (suskleistas po „Veiksmai“): kada ir kiek pagal pasirinktą indeksą būtų keista kaina praeityje. Riba, tarpas, apvalinimas ir lemiantis
  indeksas - iš LITGRID formos, kitoms įmonėms - VPT (12 mėn.). Prekėms siauresnis gamintojų kainų indeksas siūlomas palyginti, bet nepažymėtas.
  Pažymėjus kelis indeksus prašoma kainos dalių, kartu 100 %. Testas - ne prognozė. Į kortelę - vienas įrašas (`pp-market-kpi:indekso-testas:pasirinkta`).
- Kortelėje lieka vienos rinkos veiksmai (`pridekVeiksmus` su `salink`); jei tarp ankstesnių yra atliktų, pirma klausiama.
- Atvėrus duomenys atnaujinami patys (kas 12 val.); rankinis įvedimas - atsarginis kelias. Įmonės: LITGRID, Amber Grid, Energy cells, EPSO-G - skirtingi profiliai.
- Doleriniai rodikliai rodomi ir eurais (trumpo lango ribos - pagal dolerius). Importo kilmė - tik statistika.

## Sprendimai
- C lygmuo „tiekimo nutrūkimo rizika“ pašalintas - negrąžinti. Licencijuotų šaltinių (Baltic, Drewry, TAC, S&P, SCFI) nejungti.
- „Fiksuota kaina priimtina“ ir „metas fiksuoti kainas“ nesiūloma niekur (2026-12-03).
- Ribos - 75 ir 95 procentilis, trumpam langui ir 12 mėn. (`docs/market-kpi/ribos-2026-11.md`), peržiūra kartą per metus (2027 m. lapkritį).
- Kai nežinomi rodikliai sudaro daugiau nei pusę svorio - „Nepakanka duomenų“, veiksmų nesiūlome. Peržiūros slenkstis formuluotėje - 5 %.
- Formuluotės - LITGRID formos tekstas pažodžiui (testas lygina su docx), kitoms įmonėms VPT tipinių sutarčių pagrindu; teksto anglų kalbos rodinyje nerodome; galutinį tekstą tvirtina teisininkas.
- GSCPI vadinamas „Pasaulinio tiekimo sutrikimų indeksas“, žodžio „spaudimas“ nėra. Įspėjimai - faktas, ne vertinimas.
- `VEIKSMU_KODEL` ir kitų įmonių profilių tekstai - juodraštis naudotojo peržiūrai.

Testai: `PP-market-KPI/testai.html`.
