# Apie projektą, moduliai, bendras kodas, draudimai - visa istorija

Buvę `CLAUDE.md` 1, 2 ir 10 skyriai bei 3 ir 4 skyrių įžangos, kaip buvo rašyta iki 2026-12-02. Trumpai - `CLAUDE.md`. Modulių ir bendrų failų
eilutės - `docs/istorija/<modulis>.md` ir `docs/istorija/shared.md`.

# G-Procure

Šis failas yra bendros instrukcijos Claude Code (ir Cowork) visai G-Procure sistemai.
Skaitomas automatiškai kiekvienos sesijos pradžioje. Laikyk jį `g-procure/` root'e.

---

## 1. Apie projektą

G-Procure - EPSO-G grupės viešųjų pirkimų skaitmeninių įrankių sistema.
Kiekvienas modulis yra savarankiškas įrankis (HTML/JS/CSS, be build žingsnio), padedantis
pirkimų komandai per visą pirkimo ciklą: planavimas -> techninė specifikacija ->
kvalifikacija -> pirkimo sąlygos -> grafikai -> komisijos sprendimai -> derybos -> ataskaitos.

Moduliai kol kas vystomi ir testuojami atskirai, bet gyvena viename repozitoriume
(monorepo). Bendra logika iškeliama į `shared/`, kad būtų taisoma vieną kartą.

Viešai G-Procure vadinama prototipais ir idėjomis (naudotojo sprendimas 2026-11-05), ne sistema, platforma, produktu ar įmonėje
naudojamu sprendimu. Tekstai turi būti profesionalūs, ne mėgėjiški: sakyk, kaip tikrinama (automatiniai testai, vieši CVP IS
dokumentai), bet nesakyk „atitinka įstatymą“, „sukurta EPSO-G grupei“ ar „naudojamas“. Išmatuoto darbo valandų sutaupymo nėra, skaičių negalvok.

Ilgalaikė kryptis (naudotojo strategija 2026-11-14; viešai - `kryptis.html`, žr. 3 sk. PP-home): nuo atskirų įrankių - prie vieno pirkimo duomenų
ir sprendimų sluoksnio (pirkimo kortelė auga iki „pirkimo skaitmeninio dvynio“), vertė po sutarties sudarymo, tiekimo atsparumas, DI tik su aiškiomis
ribomis. Naują funkciją vertink pagal jo filtrą: ar ji naudoja bendrą pirkimo duomenų įrašą (ne nauja duomenų sala), ar padeda priimti sprendimą ar
atlikti veiksmą (vien informacijos rodymas - nepakankama vertė), ar rezultatas paaiškinamas (duomenys, taisyklės, prielaidos, šaltiniai), ar aiški
žmogaus ir DI atsakomybė, ar nedubliuoja oficialių sistemų. Tai kryptis, ne patvirtintas planas. Sutarties valdymas (vertė po sutarties: sutarties prievolių registras, kainos peržiūros skaičiuoklė, vykdymo stebėsena, pamokos) artimiausiu metu neįgyvendinamas ir nesiūlomas (naudotojo sprendimas 2026-11-14: „Kas susiję su sutarties dalimi ir jos valdymu praleidžiame“); sutarties projektų rengimas PP-salygos lieka. Du keliai (naudotojo pritarta 2026-11-14): A - prototipai su viešais duomenimis naršyklėje
(čia dirbame), B - jungtys su organizacijos sistemomis, kelių naudotojų darbas ir konfidencialūs duomenys - tik organizacijos sprendimu; viešai neišmatuotų siekių skaičiais, „operacinė sistema“, „platforma“ ir
„ekosistema“ nerašyk.

---

## 2. EPSO-G grupė ir teisinis kontekstas (SVARBU - skaityk pirmiausia)

Sistema aptarnauja keturias grupės įmones su SKIRTINGU teisiniu statusu. Statusas
lemia, koks įstatymas ir kokios vertės ribos taikomos. Niekada nemaišyk VPĮ ir PĮ taisyklių.

| Įmonė | Statusas | Įstatymas | Direktyva |
|---|---|---|---|
| UAB EPSO-G | Perkančioji organizacija | VPĮ | 2014/24/ES (klasikinė) |
| LITGRID AB | Perkantysis subjektas | PĮ (sektorinis) | 2014/25/ES (sektorinė) |
| AB Amber Grid | Perkantysis subjektas | PĮ (sektorinis) | 2014/25/ES (sektorinė) |
| UAB Energy cells | Perkantysis subjektas | PĮ (sektorinis) | 2014/25/ES (sektorinė) |

- PĮ (sektorinis) = Pirkimų, atliekamų vandentvarkos, energetikos, transporto ar
  pašto paslaugų srities perkančiųjų subjektų įstatymas. Kai kuriuose moduliuose
  trumpinamas PSĮ - tai tas pats įstatymas.
- Daugumos modulių numatytasis kontekstas - LITGRID (PĮ, elektros perdavimas, TSO).
- Priežiūros institucija - VPT (Viešųjų pirkimų tarnyba).

---

## 3. Moduliai (kanoniniai pavadinimai)

Lentelėje - katalogų vardai, tokie kaip diske, raidė į raidę. Katalogo vardas kartu yra
ir gyvas URL (`g-procure.com/PP-protocol/...`), tad pervadinti negalima nesulaužius
portalo kortelių, „Apie projektą" nuorodų ir išorinių žymių.

Tekste ir commit'uose modulį rašyk mažosiomis su brūkšneliu (`pp-protocol: ...`) -
tai rašybos konvencija, ne katalogo vardas. Jei rasi senų variantų (PP-Planing,
"PP-market KPI", PP-negotation), traktuok juos kaip tą patį modulį.

| Folder | Paskirtis |
|---|---|

Senus / testinius repo (PP-Test, PP-Test-NT, PP-Durations, qskigali) NEįtraukti -
jie skirti archyvavimui, ne plėtrai.

---

## 4. Bendras kodas - `shared/` (vienas tiesos šaltinis)

Kertinė taisyklė: kross-modulinė logika gyvena `shared/`, NIEKADA nedubliuojama
kiekviename modulyje. Jei modulyje randi dubliuotą logiką - pasiūlyk ją perkelti į `shared/`.

| Failas | Ką laiko |
|---|---|

`shared/` kuriamas palaipsniui. Kai pirmą kartą iškeli bendrą logiką iš modulio -
sukurk atitinkamą `shared/` failą ir prijunk jį visuose moduliuose, kurie tą logiką naudoja.

---

## 10. Ko NIEKADA nedaryti

- NIEKADA nehardcodink VPT ribų, straipsnių numerių (`shared/teises-nuorodos.js`), pirkimo būdų,
  koeficientų ar užklausos kūno ribos į kiekvieną modulį - jie gyvena `shared/`, kad keistum vieną kartą.
- NIEKADA neapeik serverio ribos kliento gudrybėmis (suspaudimu, dokumento skaidymu į dalis).
  Toks apėjimas jau buvo `PP-salygos` ir kainavo AI tikslumą bei 3 kartus daugiau užklausų -
  pašalintas 2026-07-17. Riba per maža - kelk ją serveryje, ne slėpk modulyje.
- NIEKADA nenaudok ilgo brūkšnio „—".
- NIEKADA neteik teisinio tikslumo iš atminties - tikrink arba klausk.
- NIEKADA nelaužk localStorage suderinamumo.
- NIEKADA nesiųsk konfidencialių duomenų į išorinį AI.
- NIEKADA nemaišyk VPĮ (EPSO-G) ir PĮ (LITGRID / Amber Grid / Energy cells) taisyklių.
