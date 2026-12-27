#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
PP-salygos: sutarčių šablonų paruošimas generatoriui (sutarčių planas S1, 2026-10-08; docs/salygos/sutartys-planas-2026-10.md).

KĄ DARO. Iš LITGRID sutarčių šablonų aplanko paima prekių ir paslaugų pirkimo-pardavimo sutarčių bendrąsias (BS) ir specialiąsias (SS)
sąlygas lietuviškai (LT) ir dvikalbes (LT/EN) ir:
  1. patikrina, kad šaltinis - tas pats failas, kuriam patvirtinti 2026-10-07 taisymai (sha256 registre). Kitas failas - stabdoma:
     nauja LITGRID redakcija ar sena kopija negali tyliai atšaukti taisymų (paleiskite su --nauja-redakcija, kai jie peržiūrėti);
  2. pašalina komentarus (juose - vidinės grupės taisyklės; į viešą saugyklą jie nekeliami, su --komentarai išrašomi į nurodytą failą);
  3. puslapis - A4 (naudotojo sprendimas 2026-10-08; 7 iš 8 failų buvo US Letter), per plačios lentelės proporcingai sumažinamos iki
     teksto pločio (tekstas ir kitas formatavimas nekeičiami);
  4. įrašo templates/sutartys/<KODAS>.docx, žemėlapį zemelapiai/sutartys/<KODAS>.json ir registrą zemelapiai/sutarciu-versijos.json.
Žemėlapyje - kiekvienas valdiklis (išskleidžiamas sąrašas su elementais ir atsakymo šaltiniu pagal plano 3.4 lentelę), pildoma vieta,
nurodymas rengėjui, alternatyvų grupė („Netaikoma / arba“), trynimo nurodymas, tuščias laukas, organizacijos rekvizitas, paryškinimas,
LT/EN - eilučių ir valdiklių poros ir DI juodraščiai. Spalvota ar pažymėta vieta, kurios neatpažįsta nė viena taisyklė, - klaida
(„žemėlapis be neatpažintų vietų“). LT/EN lietuviškas stulpelis turi sutapti su LT rinkiniu (visos netuščios pastraipos) - kitaip klaida.
Pakartotinai paleidus - 0 pakeitimų (failai baitas į baitą tie patys).

Naudojimas:
    python3 PP-salygos/sutarciu-sablonai.py --saltinis <LITGRID sutarčių aplankas> [--komentarai <failas.json>] [--nauja-redakcija "aprašas"]
    python3 PP-salygos/sutarciu-sablonai.py --tikrink     # saugyklos šablonai prieš registrą ir žemėlapius (be šaltinio)
    python3 PP-salygos/sutarciu-sablonai.py --versijos <aplankas> [<aplankas> ...]
        # ankstesnių redakcijų pastraipų maišos tikrinimui (registro „kitos_versijos“; 2026-10-09): LITGRID šaltinių aplankas ir originalų
        # kopijos (to paties vardo failai bet kuriame poaplankyje) bei šių šablonų git istorija. Tikrinant ranka parengtą sutartį, pastraipa,
        # sutampanti su LITGRID „0922“ tekstu ar ankstesne mūsų redakcija, - ne rengėjo nukrypimas (kaip formu-versijos.py pirkimo sąlygoms).
        # Paleiskite po kiekvieno šablonų pakeitimo commit'o; registre - tik maišos, ne tekstas.
"""
import argparse, hashlib, html, io, json, re, subprocess, sys, unicodedata, zipfile
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
TPL = REPO / 'PP-salygos' / 'templates' / 'sutartys'
MAP = REPO / 'PP-salygos' / 'zemelapiai' / 'sutartys'
REG = REPO / 'PP-salygos' / 'zemelapiai' / 'sutarciu-versijos.json'
sys.path.insert(0, str(REPO / 'PP-salygos'))
from importlib import import_module
FV = import_module('formu-versijos')  # tie patys tekstai, norm ir maisa kaip pirkimo sąlygų formoms (GP_PALYGINIMAS)

PREKES, PASLAUGOS = 'Prekių pirkimo - pardavimo sutartis/', 'Paslaugų pirkimo - pardavimo sutartis/'
PSR = 'Projektavimo ir statybos rangos sutartis/'
PPS = 'Projektavimo paslaugų sutartis/'
DARBAI = 'Darbų pirkimo - pardavimo sutartis (mazoji)/'
SR = 'Statybos rangos sutartis/'
EKS = 'Eksploatavimo darbų sutartis/'
SABLONAI = [
    ('PREKES_LT_BS', 'PREKES', 'LT', 'BS', PREKES + '0922-PREKIŲ bendrosios sąlygos.docx', 'Prekių pirkimo-pardavimo sutarties bendrosios sąlygos'),
    ('PREKES_LT_SS', 'PREKES', 'LT', 'SS', PREKES + '0922- PREKIŲ pirkimo-pardavimo sutarties specialiosios sąlygos.docx', 'Prekių pirkimo-pardavimo sutarties specialiosios sąlygos'),
    ('PREKES_LTEN_BS', 'PREKES', 'LTEN', 'BS', PREKES + '0922-Bendrosios PREKIŲ sutarties sąlygos LT EN (arial).docx', 'Prekių pirkimo-pardavimo sutarties bendrosios sąlygos LT/EN'),
    ('PREKES_LTEN_SS', 'PREKES', 'LTEN', 'SS', PREKES + '0922- PREKIŲ specialiosios sutarties sąlygos LT EN (arial).docx', 'Prekių pirkimo-pardavimo sutarties specialiosios sąlygos LT/EN'),
    ('PASLAUGOS_LT_BS', 'PASLAUGOS', 'LT', 'BS', PASLAUGOS + '0922-Paslaugų pirkimo–pardavimo sutarties bendrosios sąlygos 05.docx', 'Paslaugų pirkimo-pardavimo sutarties bendrosios sąlygos'),
    ('PASLAUGOS_LT_SS', 'PASLAUGOS', 'LT', 'SS', PASLAUGOS + '0922-PASLAUGŲ sutarties spec. sąlygos.docx', 'Paslaugų pirkimo-pardavimo sutarties specialiosios sąlygos'),
    ('PASLAUGOS_LTEN_BS', 'PASLAUGOS', 'LTEN', 'BS', PASLAUGOS + '0922-Paslaugų sutarties Bendrosios sąlygos LT EN 0508.docx', 'Paslaugų pirkimo-pardavimo sutarties bendrosios sąlygos LT/EN'),
    ('PASLAUGOS_LTEN_SS', 'PASLAUGOS', 'LTEN', 'SS', PASLAUGOS + '0922-Paslaugų sutarties Specialiosios sąlygos LT EN.docx', 'Paslaugų pirkimo-pardavimo sutarties specialiosios sąlygos LT/EN'),
    # 2026-10-09 (3 etapas): LITGRID 2026-10-05 rangos šablonai (naudotojas: galutiniai); LT/EN nėra
    ('PSR_LT_BS', 'PROJEKTAVIMO_STATYBOS', 'LT', 'BS', PSR + 'Projektavimo ir statybos rangos sutarties BS.docx', 'Projektavimo ir statybos rangos sutarties bendrosios sąlygos'),
    ('PSR_LT_SS', 'PROJEKTAVIMO_STATYBOS', 'LT', 'SS', PSR + 'Projektavimo ir statybos rangos sutarties SS.docx', 'Projektavimo ir statybos rangos sutarties specialiosios sąlygos'),
    # 2026-10-11 (4 etapas): LITGRID projektavimo paslaugų sutarties šablonai (naudotojas: galutinė redakcija); LT/EN nėra. Trečias
    # dokumentas - specialiųjų sąlygų 3 priedas „Apmokėjimo tvarka pagal etapus“ (tipas PRIEDAS; kodas nesibaigia „_SS“ / „_BS“)
    ('PPS_LT_BS', 'PROJEKTAVIMO_PASLAUGOS', 'LT', 'BS', PPS + 'Projektavimo paslaugu sutarties BS.docx', 'Projektavimo paslaugų sutarties bendrosios sąlygos'),
    ('PPS_LT_SS', 'PROJEKTAVIMO_PASLAUGOS', 'LT', 'SS', PPS + 'Projektavimo paslaugu sutarties SS.docx', 'Projektavimo paslaugų sutarties specialiosios sąlygos'),
    ('PPS_LT_SS3', 'PROJEKTAVIMO_PASLAUGOS', 'LT', 'PRIEDAS', PPS + 'Projektavimo sutarties specialiųjų sąlygų 3 priedas.docx', 'Projektavimo paslaugų sutarties specialiųjų sąlygų 3 priedas „Apmokėjimo tvarka pagal etapus“'),
    # 2026-10-11 (5 etapas): LITGRID darbų pirkimo-pardavimo sutarties („mažosios“) šablonai (naudotojas: galutinė redakcija); LT/EN nėra
    ('DARBAI_LT_BS', 'DARBAI_MAZOJI', 'LT', 'BS', DARBAI + 'Bendrosios _Darbu_pirkimo_sutarties salygos_LT.docx', 'Darbų pirkimo-pardavimo sutarties bendrosios sąlygos'),
    ('DARBAI_LT_SS', 'DARBAI_MAZOJI', 'LT', 'SS', DARBAI + 'Specialiosios_Darbu_pirkimo_sutarties_salygos_LT.docx', 'Darbų pirkimo-pardavimo sutarties specialiosios sąlygos'),
    # 2026-10-12 (6 etapas): LITGRID statybos rangos sutarties šablonai (naudotojas: galutinė redakcija); LT/EN nėra. Tos pačios kilmės kaip
    # projektavimo ir statybos rangos: be projektavimo dalies, bendrųjų sąlygų skyrių numeriai vienetu mažesni
    ('SR_LT_BS', 'STATYBOS_RANGOS', 'LT', 'BS', SR + 'Statybos rangos sutarties BS.docx', 'Statybos rangos sutarties bendrosios sąlygos'),
    ('SR_LT_SS', 'STATYBOS_RANGOS', 'LT', 'SS', SR + 'Statybos rangos sutarties SS.docx', 'Statybos rangos sutarties specialiosios sąlygos'),
    # 2026-10-13 (7 etapas): LITGRID eksploatavimo darbų sutarties šablonai (naudotojas: galutinė redakcija); LT/EN nėra. Vienos bendrosios
    # sąlygos ir trys specialiosios sąlygos pagal darbų rūšį (GP_SUTARTYS variantai OL, TP, TRASOS); kodai baigiasi „_BS“ / „_SS“
    ('EKS_LT_BS', 'EKSPLOATAVIMO', 'LT', 'BS', EKS + 'Sutarties bendrosios sąlygos_Eksploatavimas.docx', 'Eksploatavimo darbų sutarties bendrosios sąlygos'),
    ('EKSOL_LT_SS', 'EKSPLOATAVIMO', 'LT', 'SS', EKS + 'Sutarties specialiosios sąlygos (oro linijoms)_20251009.docx',
     '110-400 kV elektros perdavimo oro linijų eksploatavimo darbų sutarties specialiosios sąlygos'),
    ('EKSTP_LT_SS', 'EKSPLOATAVIMO', 'LT', 'SS', EKS + 'Sutarties specialiosios sąlygos (transformatorių pastotėms)_20251009.docx',
     '110-400 kV transformatorių pastočių eksploatavimo darbų sutarties specialiosios sąlygos'),
    ('EKSTV_LT_SS', 'EKSPLOATAVIMO', 'LT', 'SS', EKS + 'Sutarties specialiosios sąlygos (Trasų valymas)_20251009.docx',
     '110-400 kV oro ir kabelių elektros perdavimo linijų trasų valymo darbų sutarties specialiosios sąlygos'),
]
REDAKCIJOS = {
    'BS': 'VPT tipinės sutarties bendrosios sąlygos (prekių - Nr. 1S-19, paslaugų - Nr. 1S-209) su 2025-04-17 pakeitimais Nr. 1S-51 / 1S-52 '
          '(nuo 2025-05-01); LITGRID šablonas „0922“; G-Procure redakciniai taisymai 2026-10-07 (sutarčių plano 5.5)',
    'SS': 'LITGRID specialiosios sąlygos pagal VPT tipinę formą; naudotojo patvirtinti taisymai ir standartinės reikšmės 2026-10-07 '
          '(sutarčių plano 5.5 ir 5.6), valdikliai nepasirinkti; LITGRID 2026 m. lapkričio papildymas iš viešų CVP IS paketų (naudotojo pritarimas '
          '2026-12-06): 14.2 p. antikorupcinės veiklos politika šalia Partnerių etikos kodekso',
    'LTEN': 'LT/EN = LT rinkinys + vertimas (2026-10-07): BS anglų stulpelis - VPT neoficialus vertimas (vpt.lrv.lt, 2026-08-07) su '
            'suvienodintais terminais; SS anglų stulpelis 2026-10-08 suredaguotas naudojant DI pagal VPT vertimų ir ES pirkimų terminiją '
            '(naudotojo sprendimas: vertėjas netikrins), be geltono žymėjimo - DI požymis sugeneruoto Word failo savybėse',
}
# Šeimos sava redakcija (vietoj REDAKCIJOS pagal tipą)
REDAKCIJOS_SEIMOS = {'STATYBOS_RANGOS': {
    'BS': 'LITGRID statybos rangos sutarties bendrosios sąlygos, patvirtintos 2026-10-05 įsakymu Nr. 26IS-147 (naudotojas 2026-10-12: '
          'galutinė redakcija); G-Procure redakciniai taisymai 2026-10-12 (rašyba, skyryba, dvigubi tarpai) ir naudotojo patvirtinti '
          '2026-10-12 (trijų išvardijimų raidės a), b), ... - punktų numeriai kaip nuorodose; nuorodos 2.3.8, 3.9.19, 3.10.3, 8.1.10.9, '
          '8.8.9 p. ir 9.3.2 p. p) papunktyje; 6.3.3 el. paštas, 2.3.12 sąvoka, 1.1.2.19 straipsnių dalys, 4.2.5 poskyrio pavadinimas); naudotojo '
          'patvirtinta 2026-10-13: 10.14.2 p. „Rangovas ir teises bei pareigas perėmęs trečiasis asmuo prieš Užsakovą atsako solidariai“',
    'SS': 'LITGRID statybos rangos sutarties specialiosios sąlygos (naudotojas 2026-10-12: galutinė redakcija); G-Procure redakciniai '
          'taisymai 2026-10-12 (rašyba, dvigubi tarpai) ir naudotojo patvirtinti 2026-10-12 (vientisa punktų numeracija 1-28, 5 p. nuoroda, '
          '15 p. delspinigių pakopos, 20 p. grafiko forma, el. paštas, priedų sąrašas be projektavimo ir statybos rangos sutarties eilučių); '
          'pasirinkimai - „//“ nurodymai ir „arba“ (žemėlapio blokai), neužpildyta'},
    'PROJEKTAVIMO_STATYBOS': {
    'BS': 'LITGRID projektavimo ir statybos rangos sutarties bendrosios sąlygos, patvirtintos 2026-10-05 įsakymu Nr. 26IS-147 (naudotojas: '
          'galutinė redakcija); G-Procure redakciniai taisymai 2026-10-09 (rašyba, skyryba, dvigubi tarpai, 9.1.10.7 a)-e) stilius) ir naudotojo '
          'patvirtinti 2026-10-10 (5.2.3.1 raidės, 11.3.4 šalis, 7.3.3 el. paštas, 2.3.12 sąvoka, 1.1.2.18 straipsnių dalys, STR 1.04.02:2011 pavadinimas); '
          '2026-10-12 - rašyba (4.9.23 „grąžinus“) ir 2.3.12 sąvoka antroje vietoje; naudotojo patvirtinta 2026-10-13: 11.14.2 p. „Rangovas ir '
          'teises bei pareigas perėmęs trečiasis asmuo prieš Užsakovą atsako solidariai“; LITGRID 2026 m. lapkričio papildymai iš viešo CVP IS paketo '
          '(naudotojo pritarimas 2026-12-06): 2.1.6 p. Techninio darbo projekto korekcijos (2.1.6 p. „visų kitų dokumentų“ - dabar 2.1.7 p.), 4.13.5 p. '
          'EPL kadastro duomenų bylos, 5.9.4 p. - iki 20 dienos ir tik elektroniniame statybos darbų žurnale fiksuoti darbai',
    'SS': 'LITGRID projektavimo ir statybos rangos sutarties specialiosios sąlygos (2026-10-05, naudotojas: galutinė redakcija); G-Procure '
          'redakciniai taisymai 2026-10-09 ir naudotojo patvirtinti 2026-10-10 (vientisa punktų numeracija 1-29, 1.5 nuoroda, 10 p. delspinigių '
          'pakopos, 15 p. grafiko forma, el. paštas); pasirinkimai - „//“ nurodymai ir „arba“ (žemėlapio blokai), neužpildyta'},
    'PROJEKTAVIMO_PASLAUGOS': {
    'BS': 'LITGRID projektavimo paslaugų sutarties bendrosios sąlygos, patvirtintos 2026-10-05 įsakymu Nr. 26IS-147 (naudotojas: galutinė '
          'redakcija); G-Procure redakciniai taisymai 2026-10-11 (rašyba, skyryba, dvigubi tarpai) ir naudotojo patvirtinti 2026-10-11 (punktų '
          'numeriai susieti su skyrių numeriais, 2.5 poskyris „Statinio informacinis modeliavimas“, Projektuotojas ir Subtiekėjai vietoj '
          'Rangovo ir Subrangovų, STR 1.04.02:2011 pavadinimas)',
    'SS': 'LITGRID projektavimo paslaugų sutarties specialiosios sąlygos (naudotojas: galutinė redakcija); G-Procure redakciniai taisymai '
          '2026-10-11 ir naudotojo patvirtinti 2026-10-11 (8.2 p. nuoroda į bendrųjų sąlygų 4.2.10 punktą, subtiekėjai, el. paštas, 3.3-3.8 ir '
          '3.2.1-3.2.6 numeriai pagrindiniame sąraše, „13 priedas.“); pažymėtos vietos ir pasirinkimai neužpildyti',
    'PRIEDAS': 'LITGRID projektavimo paslaugų sutarties specialiųjų sąlygų 3 priedas (naudotojas: galutinė redakcija); naudotojo patvirtinta '
               '2026-10-11: „projektavimo paslaugų kainos“ vietoj „projektavimo darbų kainos“; abi etapų lentelės (pasirenkama viena)'},
    'DARBAI_MAZOJI': {
    'BS': 'LITGRID darbų pirkimo-pardavimo sutarties bendrosios sąlygos (naudotojas 2026-10-11: galutinė redakcija); G-Procure redakciniai '
          'taisymai 2026-10-11 (per pastraipas perskelti sakiniai sujungti, tuščios pastraipos tarp punktų, 5.11 punkto numeracija, rašyba, '
          'skyryba, skaičių rašyba, dvigubi tarpai) ir naudotojo patvirtinta 2026-10-12 (1.8.2 p. veiksnys „Rangovas įsipareigoja“)',
    'SS': 'LITGRID darbų pirkimo-pardavimo sutarties specialiosios sąlygos (naudotojas 2026-10-11: galutinė redakcija); G-Procure redakciniai '
          'taisymai 2026-10-11 (adresas, skyryba, išskleidžiamų sąrašų variantų skyryba) ir naudotojo patvirtinti 2026-10-12 (1.3 p. be konkretaus '
          'pirkimo garantinio termino, preambulėje „vykdytą [pirkimo pavadinimas] pirkimą (pirkimo Nr. [numeris])“); pildomos vietos ir '
          'pasirinkimai neužpildyti'},
    'EKSPLOATAVIMO': {
    'BS': 'LITGRID eksploatavimo darbų sutarties bendrosios sąlygos (naudotojas 2026-10-13: galutinė redakcija; tvirtinimo įsakymo data ir '
          'numeris formoje neįrašyti - paliekama tuščia); naudotojo sprendimu 2026-10-13 priderintos prie LITGRID paskelbto teksto (PDF, '
          'sukurtas 2025-10-16, skelbtas CVP IS su pirkimų dokumentais): be sąvokos „Sąlygos“ (sąvokos 1.1.20-1.1.25), nuorodos „Sutarties '
          'bendrųjų sąlygų ...“, aštuonios pastraipos su ženkleliu - punktai (2.2.1, 3.10.1, 4.2.7, 4.2.8, 8.3.3, 8.5.3, 8.7.2, 8.7.9), sąvoka '
          '„Sutartis“, 2.6.4, 5.3.13, 7.3.1 ir 8.6.3 p.; naudotojo patvirtinta 2026-10-13 (skiriasi nuo paskelbto teksto): 3.11.3 ir 3.11.4 p. '
          'nuoroda į 3.11.2 p., 10.11.3 p. nuoroda į 8.3.7 p., 10.9.2 p. „Rangovas ir teises bei pareigas perėmęs trečiasis asmuo“, 8.6.7 p. '
          'įstatymo pavadinimas; 8.6.6 p. nuoroda - į bendrųjų sąlygų 8.6.1.1 p.; G-Procure redakciniai taisymai 2026-10-13 (rašyba, '
          'skyryba, dvigubi tarpai, 3.2.5 p. straipsnių numerių viršutiniai indeksai); LITGRID 2026 m. gruodžio papildymas iš viešo CVP IS '
          'paketo (naudotojo pritarimas 2026-12-27): 5.4.7 p. - papildomi informacijos saugos klausimynai',
    'SS': 'LITGRID eksploatavimo darbų sutarties specialiosios sąlygos (2025-10-09; naudotojas 2026-10-13: galutinė redakcija); G-Procure '
          'redakciniai taisymai 2026-10-13 (rašyba, skyryba, dvigubi tarpai); pildomos vietos neužpildytos'}}
# Šablono sava redakcija (vietoj šeimos): eksploatavimo darbų sutarties specialiosios sąlygos - naudotojo patvirtinti pakeitimai skiriasi
_EKS_SS = ('LITGRID %s sutarties specialiosios sąlygos (2025-10-09; naudotojas 2026-10-13: galutinė redakcija); G-Procure redakciniai taisymai '
           '2026-10-13 (rašyba, skyryba, dvigubi tarpai%s) ir naudotojo patvirtinta 2026-10-13: %s; pildomos vietos neužpildytos')
REDAKCIJOS_KODO = {
    **{k: REDAKCIJOS['LTEN'] + '; LITGRID 2026 m. lapkričio papildymas iš viešų CVP IS paketų (naudotojo pritarimas 2026-12-06): 14.2 p. '
                               'antikorupcinės veiklos politika šalia Partnerių etikos kodekso (anglų stulpelyje - to paties termino vertimas)'
       for k in ('PREKES_LTEN_SS', 'PASLAUGOS_LTEN_SS')},
    'EKSOL_LT_SS': _EKS_SS % ('oro linijų eksploatavimo darbų', '', 'eilučių antraščių nuorodos į sąvokas pagal bendrųjų sąlygų numeraciją '
                              '(1.1.22, 1.1.25), įkainių priedo numeris tekste - 18, kaip priedų sąraše, Užsakovo telefonas, el. paštas ir '
                              'interneto adresas (formoje - žyma „Įmonės pavadinimas“ vietoje „litgrid“ ir telefonas su pertekliniu skaitmeniu)'),
    'EKSTP_LT_SS': _EKS_SS % ('transformatorių pastočių eksploatavimo darbų', '', 'eilučių antraščių nuorodos į sąvokas pagal bendrųjų sąlygų '
                              'numeraciją (1.1.12, 1.1.22, 1.1.25), brigados narių skaičius - pildoma vieta („ne mažiau kaip [įrašoma] '
                              'darbuotojų“), Užsakovo telefonas, el. paštas ir interneto adresas (formoje - žyma „Įmonės pavadinimas“ '
                              'vietoje „litgrid“ ir telefonas su pertekliniu skaitmeniu)'),
    'EKSTV_LT_SS': _EKS_SS % ('trasų valymo darbų', ', pasikartojusi formulė', '„Kitų sąlygų“ 1 punkte netaikomi bendrųjų sąlygų punktai '
                              'surašyti pagal dabartinę bendrųjų sąlygų numeraciją (3.1.4, 3.6.3-3.6.12, 3.7, 3.8, 3.9, 5.1.2, 5.1.4-5.1.6, '
                              '8.6.6, 8.6.7), eilučių antraščių nuorodos į sąvokas (1.1.12, 1.1.22, 1.1.25), sutarties įvykdymo užtikrinimo '
                              'galiojimo terminas - pildoma vieta (kaip Darbų atlikimo terminas), pašalinta pastaba apie reikalavimo koregavimą, '
                              'Užsakovo telefonas ir el. paštas (formoje - žyma „Įmonės pavadinimas“ vietoje „litgrid“ ir telefonas su '
                              'pertekliniu skaitmeniu)')}
A4 = (11906, 16838)

WP = re.compile(r"<w:p\b[^>]*?(?:/>|>.*?</w:p>)", re.S)
SDT = re.compile(r"<w:sdt>(?:(?!<w:sdt>).)*?</w:sdt>", re.S)
RUN = re.compile(r"<w:r(?: [^>]*)?>(?:(?!<w:r[ >]).)*?</w:r>", re.S)
CELL = re.compile(r"(<w:sdt>\s*<w:sdtPr>(?:(?!</w:sdtPr>).)*</w:sdtPr>\s*(?:<w:sdtEndPr/>|<w:sdtEndPr>.*?</w:sdtEndPr>)?\s*<w:sdtContent>\s*)?"
                  r"(<w:tc>.*?</w:tc>)(\s*</w:sdtContent>\s*</w:sdt>)?", re.S)
NR = re.compile(r"^[\s ]*(\d+(?:\.\d+)*)\.(?![\d,])")


TOK = re.compile(r"<w:tbl>|</w:tbl>|<w:tr[ >]|</w:tr>|<w:tc>|</w:tc>")
SDT_PRIES = re.compile(r"<w:sdt>\s*<w:sdtPr>(?:(?!</w:sdtPr>).)*</w:sdtPr>\s*(?:<w:sdtEndPr/>|<w:sdtEndPr>(?:(?!</w:sdtEndPr>).)*</w:sdtEndPr>)?\s*<w:sdtContent>\s*$", re.S)
SDT_PO = re.compile(r"\s*</w:sdtContent>\s*</w:sdt>")


PTOK = re.compile(r"<w:p(?=[\s>/])[^>]*?/>|<w:p(?=[\s>])[^>]*>|</w:p>")


def pastraipu_sarasas(x):
    """[(pradžia, pastraipos XML)] - visos <w:p> dokumento tvarka kaip DOM (getElementsByTagName, ElementTree iter): ir pastraipos teksto
    lauke kitos pastraipos viduje (2026-10-09, projektavimo ir statybos rangos BS - rėmelis „LT“; WP reguliarioji išraiška jas suliedavo -
    žemėlapyje 931 pastraipa, naršyklėje 932). Be įdėtų pastraipų - tas pats kaip WP.finditer."""
    st, out = [], []
    for m in PTOK.finditer(x):
        k = m.group(0)
        if k.endswith('/>'):
            out.append((m.start(), m.end()))
        elif k == '</w:p>':
            out.append((st.pop(), m.end()))
        else:
            st.append(m.start())
    if st:
        raise SystemExit('neuždaryta pastraipa')
    return [(a, x[a:z]) for a, z in sorted(out)]


def lenteles(x):
    """[(pradžia, pabaiga, gylis)] - visos lentelės dokumento tvarka, ir įdėtinės (balansuotai; 2026-10-09 - projektavimo ir statybos
    rangos SS 16 p. derinimo terminų lentelė yra langelyje)."""
    st, out = [], []
    for m in re.finditer(r"<w:tbl>|</w:tbl>", x):
        if m.group(0) == '<w:tbl>':
            st.append(m.start())
        else:
            a = st.pop()
            out.append((a, m.end(), len(st)))
    if st:
        raise SystemExit('neuždaryta lentelė')
    return sorted(out)


def langeliu_sarasas(x):
    """[(pradžia, pabaiga, lentelė, eilutė, stulpelis)] - visi langeliai (ir įdėtinių lentelių); lentelės numeruojamos pagal pradžią,
    pradžia ir pabaiga apima langelį gaubiantį valdiklį (langelio valdiklis)."""
    lt, ln, out, nr = [], [], [], 0
    for m in TOK.finditer(x):
        k = m.group(0)
        if k == '<w:tbl>':
            lt.append([nr, -1, -1]); nr += 1
        elif k == '</w:tbl>':
            lt.pop()
        elif k.startswith('<w:tr'):
            lt[-1][1] += 1; lt[-1][2] = -1
        elif k == '<w:tc>':
            lt[-1][2] += 1
            ln.append((m.start(), lt[-1][0], lt[-1][1], lt[-1][2]))
        elif k == '</w:tc>':
            a, ti, ri, ci = ln.pop()
            z = m.end()
            pm = SDT_PRIES.search(x, max(0, a - 20000), a)
            if pm:
                a = pm.start()
                po = SDT_PO.match(x, z)
                if po:
                    z = po.end()
            out.append((a, z, ti, ri, ci))
    return sorted(out)


def sha(b):
    return hashlib.sha256(b).hexdigest()


def tekstas(x):
    return ''.join(html.unescape(m) for m in re.findall(r"<w:t(?: [^>]*)?>([^<]*)</w:t>", x))


# ------------------------------------------------------------------ paruošimas
def be_komentaru(dalys):
    """Pašalina komentarus: žymes dokumente, komentarų dalis, jų ryšius ir turinio tipus. -> komentarų sąrašas."""
    x = dalys['word/document.xml']
    kom = []
    if 'word/comments.xml' in dalys:
        c = dalys['word/comments.xml'].decode('utf-8')
        for m in re.finditer(r'<w:comment [^>]*w:id="(\d+)"[^>]*>(.*?)</w:comment>', c, re.S):
            i = x.find('<w:commentRangeStart w:id="%s"/>' % m.group(1))
            kom.append({'id': m.group(1), 'tekstas': re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', m.group(2)))).strip(),
                        'prie': tekstas(x[i:i + 4000])[:120] if i >= 0 else ''})
    x = re.sub(r'<w:commentRange(?:Start|End) w:id="\d+"/>', '', x)
    x = re.sub(r'<w:r(?: [^>]*)?>(?:(?!</w:r>).)*?<w:commentReference w:id="\d+"/>(?:(?!</w:r>).)*?</w:r>', '', x, flags=re.S)
    if 'commentReference' in x or 'commentRange' in x:
        raise SystemExit('komentarų žymės liko dokumente')
    dalys['word/document.xml'] = x
    salinti = [n for n in dalys if re.match(r'word/(_rels/)?comments\w*\.xml(\.rels)?$', n)]
    for n in salinti:
        del dalys[n]
    rels = dalys['word/_rels/document.xml.rels'].decode('utf-8')
    rels = re.sub(r'<Relationship [^>]*Target="comments\w*\.xml"[^>]*/>', '', rels)
    dalys['word/_rels/document.xml.rels'] = rels.encode('utf-8')
    ct = dalys['[Content_Types].xml'].decode('utf-8')
    ct = re.sub(r'<Override PartName="/word/comments\w*\.xml"[^>]*/>', '', ct)
    dalys['[Content_Types].xml'] = ct.encode('utf-8')
    return kom


# Vidinės grupės taisyklės „//“ nurodymuose (2026-10-09, projektavimo ir statybos rangos SS 19 p.: vidaus taisyklių užtikrinimo riba) -
# kaip ir komentarai, į viešą saugyklą nekeliamos: skaičius pakeičiamas žodžiais, originalas - į --komentarai failą. Sutartyje nurodymų nelieka.
# Skaičius kode nerašomas (saugykla vieša): sumos tūkstančiais „//“ nurodyme apie užtikrinimo priemones
VIDINES = [(re.compile(r'\d+ tūkstančių eurų'), 'vidaus taisyklėse nustatytos ribos')]
VIDINIU_POZYMIS = 'užtikrinimo priemonės'
WT_RE = re.compile(r"(<w:t(?: [^>]*)?>)([^<]*)(</w:t>)")


def be_vidiniu(x):
    """„//“ pastraipose VIDINES atkarpos pakeičiamos (formatavimas - pirmo paliesto runo). -> (xml, [{tekstas, prie}])."""
    out, nuo, kom = [], 0, []
    for a, px in pastraipu_sarasas(x):
        t = tekstas(px)
        if not DVIGUBAS.match(t) or VIDINIU_POZYMIS not in t or not any(v.search(t) for v, _ in VIDINES):
            continue
        nx = px
        for rv, n in VIDINES:
            while rv.search(tekstas(nx)):
                mv = rv.search(tekstas(nx)); k, v = mv.start(), mv.group(0)
                poz, idet = [0], [False]
                def f(m, k=k, v=v, n=n):
                    tt = html.unescape(m.group(2)); s0 = poz[0]; e0 = s0 + len(tt); poz[0] = e0
                    if e0 <= k or s0 >= k + len(v):
                        return m.group(0)
                    nn = tt[:max(k, s0) - s0] + ('' if idet[0] else n) + tt[min(k + len(v), e0) - s0:]
                    idet[0] = True
                    tag = m.group(1) if 'xml:space' in m.group(1) else m.group(1)[:-1] + ' xml:space="preserve">'
                    return tag + html.escape(nn, quote=False) + m.group(3)
                nx = WT_RE.sub(f, nx)
        kom.append({'id': 'vidine-%d' % len(kom), 'tekstas': re.sub(r'\s+', ' ', t).strip(), 'prie': 'šablono „//“ nurodymas (pakeista: %s)' % re.sub(r'\s+', ' ', tekstas(nx)).strip()[:160]})
        out += [x[nuo:a], nx]; nuo = a + len(px)
    return ''.join(out) + x[nuo:], kom


def i_a4(x):
    """Puslapis A4 (gulsčias skyrius - A4 gulsčias); per plačios lentelės - iki savo skyriaus teksto pločio (stulpeliai proporcingai,
    langeliai pagal tinklelį). -> (xml, pakeitimai). Keli skyriai (2026-10-09, projektavimo ir statybos rangos BS ir SS) - kiekvienas
    atskirai; lentelė priklauso skyriui, kurio sectPr - pirmas po jos."""
    pk = []
    sect = list(re.finditer(r'<w:sectPr\b.*?</w:sectPr>', x, re.S))
    if not sect:
        raise SystemExit('skyriaus savybių nerasta')
    ribos = []   # (sectPr pabaiga, teksto plotis)
    for sm in sect:
        s = sm.group(0)
        pg = re.search(r'<w:pgSz [^>]*/>', s).group(0)
        gulscias = 'w:orient="landscape"' in pg
        naujas = ('<w:pgSz w:w="%d" w:h="%d" w:orient="landscape"/>' % (A4[1], A4[0])) if gulscias else '<w:pgSz w:w="%d" w:h="%d"/>' % A4
        if pg != naujas:
            pk.append('puslapis %s -> A4%s' % ('x'.join(re.findall(r'w:[wh]="(\d+)"', pg)), ' gulsčias' if gulscias else ''))
        mar = re.search(r'<w:pgMar [^>]*/>', s).group(0)
        ribos.append((sm.end(), (A4[1] if gulscias else A4[0]) - int(re.search(r'w:left="(\d+)"', mar).group(1))
                      - int(re.search(r'w:right="(\d+)"', mar).group(1)), pg, naujas))
    for _, _, pg, naujas in ribos:
        if pg != naujas:
            x = x.replace(pg, naujas, 1)
    sect = list(re.finditer(r'<w:sectPr\b.*?</w:sectPr>', x, re.S))
    ribos = [(sm.end(), r[1]) for sm, r in zip(sect, ribos)]

    def lentele(a, t):
        plotis = next(w for pab, w in ribos if a < pab)
        grid = [int(g) for g in re.findall(r'<w:gridCol w:w="(\d+)"/>', re.search(r'<w:tblGrid>.*?</w:tblGrid>', t, re.S).group(0))]
        if sum(grid) <= plotis:
            return t
        if t.count('<w:tbl>') != 1:
            raise SystemExit('per plati lentelė su įdėtine lentele - nenumatyta')
        if re.search(r'<w:grid(Before|After)', t) or re.search(r'<w:tblInd w:w="[1-9]', t):
            raise SystemExit('lentelė su gridBefore / gridAfter ar įtrauka - nenumatyta')
        f = plotis / sum(grid)
        nauji = [int(round(g * f)) for g in grid]
        nauji[-1] += plotis - sum(nauji)
        it = iter(nauji)
        t = re.sub(r'<w:gridCol w:w="\d+"/>', lambda _m: '<w:gridCol w:w="%d"/>' % next(it), t)
        t = re.sub(r'<w:tblW w:w="\d+" w:type="dxa"/>', '<w:tblW w:w="%d" w:type="dxa"/>' % plotis, t, count=1)

        def eilute(rm):
            r = rm.group(0)
            st = [0]
            def langelis(cm):
                c = cm.group(0)
                sp = re.search(r'<w:gridSpan w:val="(\d+)"/>', c)
                n = int(sp.group(1)) if sp else 1
                w = sum(nauji[st[0]:st[0] + n])
                st[0] += n
                return re.sub(r'<w:tcW w:w="\d+" w:type="dxa"/>', '<w:tcW w:w="%d" w:type="dxa"/>' % w, c, count=1)
            r = re.sub(r'<w:tc>.*?</w:tc>', langelis, r, flags=re.S)
            if st[0] != len(nauji):
                raise SystemExit('eilutės langeliai neatitinka tinklelio (%d / %d)' % (st[0], len(nauji)))
            return r
        t = re.sub(r'<w:tr[ >].*?</w:tr>', eilute, t, flags=re.S)
        pk.append('lentelė %d -> %d' % (sum(grid), plotis))
        return t
    dalys, nuo = [], 0
    for a, z, gylis in lenteles(x):
        if gylis == 0:
            dalys += [x[nuo:a], lentele(a, x[a:z])]
            nuo = z
    x = ''.join(dalys) + x[nuo:]
    return x, pk


# Apvalkalo lentelė (2026-10-11, projektavimo paslaugų SS parašų blokas): vienos eilutės, vieno langelio lentelė be rėmelių, kurios langelyje -
# kita lentelė. Apvalkalas platesnis už A4 teksto plotį, o įdėtinę lentelę Pages piešia nepatikimai (rangos SS patikra 2026-10-10), todėl
# apvalkalas nuimamas: lieka langelio turinys (pastraipos ir vidinė lentelė) ta pačia tvarka. Tekstas nesikeičia.
APVALKALAI = {'PPS_LT_SS'}


def be_apvalkalo(x, kodas):
    if kodas not in APVALKALAI:
        return x, []
    L, kiek = lenteles(x), 0
    for a, z, gylis in reversed(L):
        if gylis != 0:
            continue
        vid = [(a2, z2) for a2, z2, g2 in L if a < a2 and z2 < z and g2 == 1]
        t = x[a:z]
        isore = t[:vid[0][0] - a] + t[vid[-1][1] - a:] if vid else t
        if len(vid) != 1 or isore.count('<w:tr ') + isore.count('<w:tr>') != 1 or isore.count('<w:tc>') != 1:
            continue
        tb = re.search(r'<w:tblBorders>.*?</w:tblBorders>', isore, re.S)
        if not tb or re.search(r'w:val="(?!none|nil)', tb.group(0)) or '<w:tcBorders>' in isore or '<w:shd ' in re.sub(r'<w:p\b.*?</w:p>', '', isore, flags=re.S):
            continue
        ca = t.index('<w:tc>'); pr = re.match(r'<w:tc>\s*(?:<w:tcPr>.*?</w:tcPr>)?', t[ca:], re.S)
        turinys = t[ca + pr.end():t.rindex('</w:tc>')]
        if tekstas(t) != tekstas(turinys):
            raise SystemExit('apvalkalo lentelė: tekstas pasikeistų')
        x = x[:a] + turinys + x[z:]; kiek += 1
    return x, (['apvalkalo lentelė nuimta: %d' % kiek] if kiek else [])


# Stulpelių pločiai (2026-10-10, rangos SS Pages patikra): kodas -> [(pirmo lygio lentelės eilės nr., {senas plotis: naujas})].
# Rangos SS kairysis (skyrių pavadinimų) stulpelis - 1561 DXA: pusjuodis „organizavimas“ jame netelpa ir lūžta žodžio viduryje
# („organizavima / s“ - ir Word, ir Pages; Pages šriftą ima 11 pt). Plotis perkeliamas iš teksto stulpelio, lentelės plotis tas pats.
STULPELIAI = {'PSR_LT_SS': [(0, {1561: 1814, 8220: 7967})],
              'SR_LT_SS': [(0, {1542: 1814, 8239: 7967})]}   # statybos rangos SS (2026-10-12) - tas pats skyrių pavadinimų stulpelis


def stulpeliai(x, kodas):
    """Pirmo lygio lentelės stulpelių pločiai pagal STULPELIAI: tinklelis ir tos lentelės (ne įdėtinių) langeliai. -> (xml, pakeitimai)"""
    pk = []
    for nr, plociai in STULPELIAI.get(kodas, []):
        virs = [(a, z) for a, z, gylis in lenteles(x) if gylis == 0]
        a, z = virs[nr]
        t = x[a:z]
        ideti = [(ia - a, iz - a) for ia, iz, gylis in lenteles(x) if gylis > 0 and a < ia < z]
        gm = re.search(r'<w:tblGrid>.*?</w:tblGrid>', t, re.S)
        grid = [int(g) for g in re.findall(r'<w:gridCol w:w="(\d+)"/>', gm.group(0))]
        if sorted(grid) != sorted(plociai) or sum(plociai.values()) != sum(grid):
            raise SystemExit('%s: lentelės %d tinklelis %s neatitinka STULPELIAI' % (kodas, nr, grid))
        nauji = '<w:tblGrid>' + ''.join('<w:gridCol w:w="%d"/>' % plociai[g] for g in grid) + '</w:tblGrid>'
        n = [0]

        def keisk(m):
            if any(ia <= m.start() < iz for ia, iz in ideti):
                return m.group(0)
            n[0] += 1
            return '<w:tcW w:w="%d" w:type="dxa"/>' % plociai[int(m.group(1))]
        t2 = re.sub(r'<w:tcW w:w="(%s)" w:type="dxa"/>' % '|'.join(str(k) for k in plociai), keisk, t)
        t2 = t2[:gm.start()] + nauji + t2[gm.end():]
        eiluciu = len([1 for ia, iz, gylis in eilutes(t) if gylis == 0])
        if n[0] != eiluciu * len(grid):
            raise SystemExit('%s: lentelės %d langelių %d, eilučių %d x stulpelių %d' % (kodas, nr, n[0], eiluciu, len(grid)))
        x = x[:a] + t2 + x[z:]
        pk.append('stulpeliai %s -> %s' % ('+'.join(str(g) for g in grid), '+'.join(str(plociai[g]) for g in grid)))
    return x, pk


# Formatavimo suvienodinimas (2026-10-10, rangos SS Pages patikra; tekstas nekeičiamas): kodas -> funkcijų sąrašas.
def numeriu_sriftas(x):
    """Word punkto numerio šriftą ima iš pastraipos ženklo savybių. Rangos SS jos netolygios: 4 ir 19 punktų numeriai kursyvu, dalies
    punktų su pusjuode antrašte numeriai pusjuodžiai, kitų - ne. Suvienodinama: numeris niekada kursyvu, pusjuodis - kai pusjuodis
    pirmas pastraipos tekstas (punkto antraštė). -> (xml, pakeistų pastraipų skaičius)"""
    n = [0]

    def f(m):
        pp = m.group(0)
        if not re.search(r'<w:numId w:val="[1-9]\d*"/>', pp):
            return pp
        pm = re.search(r'<w:pPr>(.*?)</w:pPr>', pp, re.S)
        if not pm:
            return pp
        ppr = pm.group(1)
        rm = re.search(r'<w:r[ >].*?</w:r>', pp[pm.end():], re.S)
        if not rm or '<w:t' not in rm.group(0):
            return pp
        pusjuodis = bool(re.search(r'<w:rPr>(?:(?!</w:rPr>).)*<w:b/>', rm.group(0), re.S))
        zm = re.search(r'<w:rPr>(.*?)</w:rPr>', ppr, re.S)
        zenklas = zm.group(1) if zm else ''
        naujas = re.sub(r'<w:(?:i|iCs|b|bCs)/>', '', zenklas)
        if pusjuodis:
            fm = re.match(r'(<w:rStyle [^>]*/>)?(<w:rFonts [^>]*/>)?', naujas)
            naujas = naujas[:fm.end()] + '<w:b/>' + naujas[fm.end():]
        if naujas.replace('<w:bCs/>', '') == zenklas.replace('<w:bCs/>', ''):
            return pp
        n[0] += 1
        if zm:
            ppr2 = ppr[:zm.start(1)] + naujas + ppr[zm.end(1):]
        else:
            ppr2 = ppr + '<w:rPr>' + naujas + '</w:rPr>'
        return pp[:pm.start(1)] + ppr2 + pp[pm.end(1):]
    x = re.sub(r'<w:p[ >](?:(?!<w:p[ >]).)*?</w:p>', f, x, flags=re.S)
    return x, ('punktų numerių šriftas suvienodintas: %d' % n[0]) if n[0] else None


def sujunk_tuscius(x):
    """Įdėtinėje lentelėje (rangos SS derinimo terminai) pirmo stulpelio langelis ir tuščias langelis po juo sujungiami vertikaliai,
    kai kitos tokios poros toje lentelėje sujungtos („Techninis darbo projektas“ - vienintelė nesujungta). -> (xml, aprašas)"""
    n = 0
    for a, z, gylis in reversed(lenteles(x)):
        if gylis == 0:
            continue
        t = x[a:z]
        eil = [(ia, iz) for ia, iz, g in eilutes(t) if g == 0]
        pirmas = lambda r: re.search(r'<w:tc>.*?</w:tc>', r, re.S)
        if not any('<w:vMerge w:val="restart"/>' in pirmas(t[ia:iz]).group(0) for ia, iz in eil):
            continue
        for k in range(len(eil) - 2, 0, -1):
            (ia, iz), (ja, jz) = eil[k], eil[k + 1]
            c1, c2 = pirmas(t[ia:iz]), pirmas(t[ja:jz])
            if 'w:vMerge' in c1.group(0) or 'w:vMerge' in c2.group(0) or not tekstas(c1.group(0)).strip() or tekstas(c2.group(0)).strip():
                continue
            tcw = r'(<w:tcW [^>]*/>)'
            n2 = re.sub(tcw, r'\1<w:vMerge/>', c2.group(0), count=1)
            n1 = re.sub(tcw, r'\1<w:vMerge w:val="restart"/>', c1.group(0), count=1)
            if n1 == c1.group(0) or n2 == c2.group(0):
                raise SystemExit('langelis be tcW - nesujungta')
            t = t[:ja + c2.start()] + n2 + t[ja + c2.end():]
            t = t[:ia + c1.start()] + n1 + t[ia + c1.end():]
            n += 1
        x = x[:a] + t + x[z:]
    return x, ('vertikaliai sujungta langelių porų: %d' % n) if n else None


# Naudotojo sprendimas 2026-10-10 („Noriu įprasto šrifto.“): rangos SS 3 p. pratęsimo sakinys ir 12 p. sakinio pabaiga („bus mokama Sutarties
# bendrųjų sąlygų 7.3.7. punkte nustatyta tvarka.“) LITGRID formoje parašyti pusjuodžiu kursyvu - sutarties projekte įprastu šriftu.
IPRASTAS_SRIFTAS = ['Darbų atlikimo terminas Šalių raštišku susitarimu gali būti pratęstas', 'Sutarties kaina bus mokama dalimis pagal Darbų žiniaraštį']


def iprastas_sriftas(x):
    """Pastraipos, prasidedančios IPRASTAS_SRIFTAS tekstu: pusjuodis ir kursyvas nuimami nuo teksto ir pastraipos ženklo. Kiekviena
    pradžia turi atitikti lygiai vieną pastraipą, kurioje toks šriftas yra. -> (xml, aprašas)"""
    rasta = {t: 0 for t in IPRASTAS_SRIFTAS}

    def f(m):
        pp = m.group(0)
        pr = next((t for t in IPRASTAS_SRIFTAS if tekstas(pp).strip().startswith(t)), None)
        if not pr:
            return pp
        nauja = re.sub(r'<w:rPr>.*?</w:rPr>', lambda r: re.sub(r'<w:(?:b|bCs|i|iCs)/>', '', r.group(0)), pp, flags=re.S)
        if nauja == pp:
            raise SystemExit('įprastas šriftas: pastraipoje „%s“ pusjuodžio ar kursyvo nėra' % pr)
        rasta[pr] += 1
        return nauja
    x = re.sub(r'<w:p[ >](?:(?!<w:p[ >]).)*?</w:p>', f, x, flags=re.S)
    if any(n != 1 for n in rasta.values()):
        raise SystemExit('įprastas šriftas: pastraipų rasta %s' % rasta)
    return x, 'pusjuodis kursyvas -> įprastas šriftas: %d pastraipos' % len(rasta)


def geltona_be_tarpu(x):
    """Geltonai pažymėti tarpai pastraipos pradžioje ir gale (projektavimo paslaugų SS 7.1 p. „          A. s. ____“, „Telefonas “):
    Word ir Pages juos rodo geltona juosta šalia teksto. Žymėjimas nuo tokių tarpų nuimamas (atkarpa, kurioje yra ir teksto, skaidoma į
    dvi); tekstas ir kitas formatavimas nekeičiami. -> (xml, aprašas)"""
    RUN = re.compile(r'<w:r[ >](?:(?!<w:r[ >]).)*?</w:r>', re.S)
    HL = re.compile(r'<w:highlight\b[^>]*/>')
    T = re.compile(r'(<w:t(?: [^>]*)?>)([^<]*)(</w:t>)')
    n = [0]

    def be_hl(r):
        return re.sub(r'<w:rPr>.*?</w:rPr>', lambda m: HL.sub('', m.group(0)), r, count=1, flags=re.S)

    def galas(runai, nuo_galo):
        """Pirmoji (arba paskutinė) pažymėta atkarpa su tarpais krašte -> pakeistas sąrašas"""
        eile = range(len(runai) - 1, -1, -1) if nuo_galo else range(len(runai))
        for k in eile:
            r = runai[k]
            tt = T.findall(r)
            rpr = re.search(r'<w:rPr>.*?</w:rPr>', r, re.S)
            zym = bool(rpr and HL.search(rpr.group(0)))
            kita = re.sub(r'<w:rPr>.*?</w:rPr>', '', r, flags=re.S)
            if re.search(r'<w:(?:tab|br|drawing|pict|fldChar|instrText|footnoteReference|sym)\b', kita) or len(tt) > 1:
                return
            txt = tt[0][1] if tt else ''
            if not txt.strip():
                if zym and txt:
                    runai[k] = be_hl(r); n[0] += 1
                continue
            if not zym:
                return
            m = re.search(r'\s+$' if nuo_galo else r'^\s+', txt)
            if not m:
                return
            tarp, lik = m.group(0), (txt[:m.start()] if nuo_galo else txt[m.end():])
            su = T.sub(lambda q: '<w:t xml:space="preserve">' + lik + '</w:t>', r, count=1)
            be = be_hl(T.sub(lambda q: '<w:t xml:space="preserve">' + tarp + '</w:t>', r, count=1))
            runai[k] = (su + be) if nuo_galo else (be + su)
            n[0] += 1
            return

    def f(m):
        pp = m.group(0)
        if '<w:highlight' not in pp or '<w:sdt' in pp or '<w:hyperlink' in pp:
            return pp
        vietos = [(q.start(), q.end()) for q in RUN.finditer(pp)]
        if not vietos:
            return pp
        runai = [pp[a:b] for a, b in vietos]
        pries = list(runai)
        galas(runai, False); galas(runai, True)
        if runai == pries:
            return pp
        out, pos = [], 0
        for (a, b), r in zip(vietos, runai):
            out.append(pp[pos:a]); out.append(r); pos = b
        out.append(pp[pos:])
        nauja = ''.join(out)
        if tekstas(nauja) != tekstas(pp):
            raise SystemExit('geltoni tarpai: pasikeitė pastraipos tekstas „%s“' % tekstas(pp)[:60])
        return nauja
    x = re.sub(r'<w:p[ >](?:(?!<w:p[ >]).)*?</w:p>', f, x, flags=re.S)
    return x, ('geltonas žymėjimas nuimtas nuo tarpų pastraipos krašte: %d' % n[0]) if n[0] else None


# Naudotojo prašymas 2026-10-11 („sutvarkykite pastebėtas smulkmenas“) - projektavimo paslaugų SS ir jų 3 priedo įtraukos:
#  - SS 7.1 p. Užsakovo kontaktai: penkios eilutės įtrauktos stiliumi „list by letter“ (567), trys - dešimčia tarpų; suvienodinta su
#    Projektuotojo stulpeliu (be įtraukos): `nulis` - pastraipos įtrauka 0, `be_tarpu` - tarpai pastraipos pradžioje pašalinami;
#  - 3 priedo 1 p. įtrauktas (360), 2 p. - ne; abu be įtraukos.
ITRAUKOS = {'PPS_LT_SS': {'nulis': ['Užsakovo:', 'Karlo Gustavo Emilio Manerheimo g. 8,', 'LT-05131 Vilnius', 'Tel. +370\xa0707 02171', 'El. paštas: info@litgrid.eu'],
                          'be_tarpu': ['A. s. ____________________', 'Bankas', 'PVM mokėtojo kodas LT100005748413']},
            'PPS_LT_SS3': {'nulis': ['1. Projektavimo paslaugų kaina už tinkamai suteiktas projektavimo paslaugas bus mokama nurodytomis dalimis po kiekvieno lentelėje nurodyto etapo užbaigimo:'],
                           'be_tarpu': []}}
_PO_IND = r'<w:(?:contextualSpacing|mirrorIndents|suppressOverlap|jc|textDirection|textAlignment|textboxTightWrap|outlineLvl|divId|cnfStyle|rPr|sectPr|pPrChange)\b'


def _ind_nulis(pp):
    """Pastraipos įtrauka - `<w:ind w:left="0" w:firstLine="0"/>` (esama pakeičiama; nauja įrašoma pPr schemos vietoje)."""
    pm = re.match(r'(<w:p\b[^>]*>)(<w:pPr>.*?</w:pPr>)?', pp, re.S)
    ppr = pm.group(2) or '<w:pPr></w:pPr>'
    rpr = re.search(r'<w:rPr>.*?</w:rPr>', ppr, re.S)
    kunas = ppr[:rpr.start()] if rpr else ppr[:-len('</w:pPr>')]
    likutis = ppr[len(kunas):]
    nauja_ind = '<w:ind w:left="0" w:firstLine="0"/>'
    if re.search(r'<w:ind\b[^>]*/>', kunas):
        kunas = re.sub(r'<w:ind\b[^>]*/>', nauja_ind, kunas, count=1)
    else:
        v = re.search(_PO_IND, kunas)
        kunas = (kunas[:v.start()] + nauja_ind + kunas[v.start():]) if v else kunas + nauja_ind
    return pm.group(1) + kunas + likutis + pp[pm.end():]


def itraukos(kodas):
    """-> funkcija (xml) -> (xml, aprašas): pagal ITRAUKOS[kodas]. Kiekvienas įrašas turi atitikti lygiai vieną pastraipą; žodžiai nekeičiami
    (tikrinama be tarpų pastraipos pradžioje)."""
    K = ITRAUKOS[kodas]

    def f(x):
        rasta = {k: 0 for k in K['nulis'] + K['be_tarpu']}
        be = lambda t: ''.join(t.split())   # be tarpų: pastraipų tekstai čia sujungti be skirtuko

        def pastraipa(m):
            pp = m.group(0)
            t = tekstas(pp)
            if t.strip() in K['nulis'] and t == t.lstrip():
                rasta[t.strip()] += 1
                return _ind_nulis(pp)
            if t != t.lstrip() and t.strip() in K['be_tarpu']:
                k = t.strip()
                nauja, pirmas = pp, True
                while pirmas:
                    r = re.search(r'<w:r[ >](?:(?!<w:r[ >]).)*?</w:r>', nauja, re.S)
                    tt = re.findall(r'<w:t(?: [^>]*)?>([^<]*)</w:t>', r.group(0)) if r else None
                    kita = re.sub(r'<w:rPr>.*?</w:rPr>', '', r.group(0), flags=re.S) if r else ''
                    if not r or len(tt) != 1 or re.search(r'<w:(?:tab|br|drawing|pict|fldChar|instrText)\b', kita):
                        raise SystemExit('įtraukos: pastraipos „%s“ pradžia neatpažinta' % k)
                    if not tt[0].strip():
                        nauja = nauja[:r.start()] + nauja[r.end():]          # atkarpa vien iš tarpų - šalinama
                        continue
                    rr = re.sub(r'(<w:t(?: [^>]*)?>)([^<]*)(</w:t>)', lambda q: q.group(1) + q.group(2).lstrip() + q.group(3), r.group(0), count=1)
                    nauja = nauja[:r.start()] + rr + nauja[r.end():]
                    pirmas = False
                if tekstas(nauja) != t.lstrip():
                    raise SystemExit('įtraukos: pasikeitė pastraipos „%s“ tekstas' % k)
                rasta[k] += 1
                # ir pastraipos įtrauka 0: numatytasis stilius turi kabančią įtrauką (851), todėl per dvi eilutes netelpanti įrašyta reikšmė
                # (banko pavadinimas ir kodas) antroje eilutėje atsitrauktų 1,5 cm
                return _ind_nulis(nauja)
            return pp
        pries = be(tekstas(x))
        x = re.sub(r'<w:p[ >](?:(?!<w:p[ >]).)*?</w:p>', pastraipa, x, flags=re.S)
        if any(n != 1 for n in rasta.values()):
            raise SystemExit('įtraukos (%s): pastraipų rasta %s' % (kodas, rasta))
        if be(tekstas(x)) != pries:
            raise SystemExit('įtraukos (%s): pasikeitė tekstas' % kodas)
        return x, 'įtraukos suvienodintos: %d pastraipos' % len(rasta)
    return f


# Darbų pirkimo-pardavimo SS (2026-10-12, Pages patikra po generavimo; redakcinės formatavimo korekcijos, tekstas nekeičiamas):
#  - rekvizitų lentelės (prieš parašus) ir atsakingų asmenų lentelės (5.1 p.) eilutės - be kabančios įtraukos (numatytasis stilius - 851,
#    5.1 p. langeliuose - 567): įrašius Užsakovo adresą ar registrą, antra eilutė atsitraukdavo 1,5 cm. Kiekviena eilutė - abiejuose stulpeliuose;
#  - didžiųjų raidžių požymis (w:caps) atkarpose be mažųjų raidžių („E“ žodyje „El. p.:“, antraštės, parašytos didžiosiomis) nieko nekeičia,
#    bet į tokią atkarpą įrašyta reikšmė būtų rodoma didžiosiomis („EL. P.: INFO@LITGRID.EU“) - požymis nuimamas.
LENTELIU_EILUTES = {'DARBAI_LT_SS': ['Duomenys apie asmenį kaupiami:', 'Adresas:', 'Įmonės kodas:', 'PVM kodas:', 'Sąskaitos Nr.', 'Bankas:', 'Banko kodas:',
                                     'Tel. Nr.', 'El. p.:', 'Pareigos, vardas, pavardė', 'Telefonas', 'El. paštas']}


def eilutes_be_itraukos(kodas):
    """-> funkcija (xml) -> (xml, aprašas): LENTELIU_EILUTES[kodas] pastraipų įtrauka 0; kiekviena turi būti lygiai du kartus (du stulpeliai)."""
    K = LENTELIU_EILUTES[kodas]

    def f(x):
        rasta = {k: 0 for k in K}

        def pastraipa(m):
            pp = m.group(0)
            t = tekstas(pp).strip()
            if t in rasta:
                rasta[t] += 1
                return _ind_nulis(pp)
            return pp
        pries = tekstas(x)
        x = re.sub(r'<w:p[ >](?:(?!<w:p[ >]).)*?</w:p>', pastraipa, x, flags=re.S)
        if any(n != 2 for n in rasta.values()):
            raise SystemExit('lentelių eilutės (%s): pastraipų rasta %s' % (kodas, rasta))
        if tekstas(x) != pries:
            raise SystemExit('lentelių eilutės (%s): pasikeitė tekstas' % kodas)
        return x, 'lentelių eilutės be kabančios įtraukos: %d' % (2 * len(K))
    return f


def didziosios_be_poveikio(x):
    """w:caps nuimamas nuo atkarpų, kurių tekste nėra mažųjų raidžių (vaizdas nesikeičia). -> (xml, aprašas)"""
    n = [0]

    def run(m):
        r = m.group(0)
        rp = re.search(r'<w:rPr>.*?</w:rPr>', r, re.S)
        if not rp or '<w:caps/>' not in rp.group(0):
            return r
        t = html.unescape(''.join(re.findall(r'<w:t(?: [^>]*)?>([^<]*)</w:t>', r)))
        if t != t.upper():
            return r
        n[0] += 1
        return r[:rp.start()] + rp.group(0).replace('<w:caps/>', '') + r[rp.end():]
    pries = tekstas(x)
    x = re.sub(r'<w:r[ >](?:(?!<w:r[ >]).)*?</w:r>', run, x, flags=re.S)
    if not n[0] or tekstas(x) != pries:
        raise SystemExit('didžiosios raidės: atkarpų %d, tekstas %s' % (n[0], 'tas pats' if tekstas(x) == pries else 'pasikeitė'))
    return x, 'didžiųjų raidžių požymis nuimtas nuo atkarpų be mažųjų raidžių: %d' % n[0]


def nelauzomas_ty(x):
    """„t. y.“ su jungiamuoju tarpu (U+00A0): projektavimo paslaugų SS 3.8 p. santrumpa lūždavo per dvi eilutes („... laikotarpį, t.“ /
    „y. 24 mėnesius“). Keičiamas tik tarpas tarp „t.“ ir „y.“ (ir kai jie skirtingose atkarpose). -> (xml, aprašas)"""
    n = [0]

    def f(m):
        pp = m.group(0)
        T = [(q.start(2), q.end(2)) for q in re.finditer(r'(<w:t(?: [^>]*)?>)([^<]*)(</w:t>)', pp)]
        t = ''.join(pp[a:b] for a, b in T)
        vietos = [q.end() - 3 for q in re.finditer(r'(?:^|[^A-Za-zĄČĘĖĮŠŲŪŽąčęėįšųūž])t\. y\.', t)]
        if not vietos:
            return pp
        out = pp
        for v in sorted(vietos, reverse=True):
            pos = 0
            for a, b in T:
                if pos <= v < pos + (b - a):
                    i = a + (v - pos)
                    assert out[i] == ' '
                    out = out[:i] + ' ' + out[i + 1:]
                    break
                pos += b - a
            n[0] += 1
        return out
    x = re.sub(r'<w:p[ >](?:(?!<w:p[ >]).)*?</w:p>', f, x, flags=re.S)
    if not n[0]:
        raise SystemExit('„t. y.“ nerasta')
    return x, '„t. y.“ su jungiamuoju tarpu: %d' % n[0]


# Darbų pirkimo-pardavimo sutarties BS (2026-10-11, Pages patikra): puslapio antraštė - teksto laukas ir linija, pririšti prie puslapio
# (26,8-39,4 pt nuo viršaus), o teksto viršutinė paraštė - 29 pt, todėl kiekvieno puslapio pirma eilutė rašoma ant antraštės.
# Viršutinė paraštė didinama iki 45 pt visuose skyriuose: Pages visam dokumentui taiko pirmojo skyriaus paraštes (pakeitus tik
# skyrius su antrašte, Pages tekstą ir toliau rašė ant jos), o pirmame puslapyje (pavadinimo skyrius, be antraštės) tekstas tik nusileidžia.
# Apatinė paraštė nekeičiama: padidinus dokumentas Pages programoje tampa 10 puslapių, o puslapio numerio laukas siauras -
# „10 / 10“ jame nebetelpa (lieka „10 /“).
PARASTES = {'top': (580, 900)}


def parastes_prie_antrastes(x):
    sek = list(re.finditer(r'<w:sectPr\b.*?</w:sectPr>', x, re.S))
    if not any('headerReference' in m.group(0) for m in sek):
        raise SystemExit('parastes_prie_antrastes: skyriaus su puslapio antrašte nerasta')
    for m in reversed(sek):
        g = m.group(0)
        for kr, (buvo, tapo) in PARASTES.items():
            g2 = re.sub(r'(<w:pgMar [^>]*w:%s=")%d(")' % (kr, buvo), r'\g<1>%d\2' % tapo, g)
            if g2 == g:
                raise SystemExit('parastes_prie_antrastes: paraštė w:%s=%d nerasta skyriuje' % (kr, buvo))
            g = g2
        x = x[:m.start()] + g + x[m.end():]
    return x, 'viršutinė paraštė %d -> %d visuose skyriuose (tekstas nebeužlipa ant puslapio antraštės): %d' % (PARASTES['top'] + (len(sek),))


# Beveik juoda teksto spalva (iš kito dokumento nukopijuotų pastraipų likutis: 1F1F1F, 242424) - eksploatavimo darbų sutarties BS 3 atkarpos
# ir oro linijų SS 19 skyriaus du punktai (2026-10-13). Spalva nuimama (tekstas - kaip visas kitas, juodas); kitaip žemėlapis ir patikra
# tokią pastraipą laikytų pažymėta vieta. Tekstas nekeičiamas.
BEVEIK_JUODA = ('1F1F1F', '242424')


def juodas_tekstas(x):
    rx = re.compile(r'<w:color w:val="(?:%s)"(?: w:themeColor="[^"]*")?(?: w:themeShade="[^"]*")?(?: w:themeTint="[^"]*")?/>' % '|'.join(BEVEIK_JUODA), re.I)
    x2, n = rx.subn('', x)
    if not n:
        raise SystemExit('juodas_tekstas: beveik juodos spalvos atkarpų nerasta')
    if re.search(r'<w:color w:val="(?:%s)"' % '|'.join(BEVEIK_JUODA), x2, re.I):
        raise SystemExit('juodas_tekstas: liko beveik juodos spalvos žyma (kita atributų tvarka)')
    return x2, 'beveik juoda teksto spalva nuimta (tekstas juodas): %d vietos' % n


# Eksploatavimo darbų sutarties BS (2026-10-13, Pages patikra): 1.1 ir 1.2 punktai sunumeruoti dviem atskirais Word sąrašais, kurių lygio
# tekste numeris įrašytas raidėmis („%1.1.“, „%1.2.“). Word rodo „1.1.“ ir „1.2.“, Pages - „1.“ ir „1.“. Abu punktai perkeliami į pagrindinį
# sąrašą (tas pats, kuriuo sunumeruoti skyriai ir visi kiti punktai), 1 lygį: Word rodo tuos pačius numerius, Pages - taip pat „1.1.“, „1.2.“.
# Pastraipų savos įtraukos lieka; tekstas nekeičiamas.
ATSKIRI_SARASAI = [('3', 'Žemiau šiame punkte išvardintos'), ('4', 'Kitos Sąlygose vartojamos')]


def i_pagrindini_sarasa(x):
    n = 0
    for num_id, pradzia in ATSKIRI_SARASAI:
        buvo = '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="%s"/></w:numPr>' % num_id
        vietos = [m for m in WP.finditer(x) if buvo in m.group(0)]
        if len(vietos) != 1 or not tekstas(vietos[0].group(0)).strip().startswith(pradzia):
            raise SystemExit('i_pagrindini_sarasa: sąrašo %s pastraipa nerasta arba ne ta' % num_id)
        m = vietos[0]
        x = x[:m.start()] + m.group(0).replace(buvo, '<w:numPr><w:ilvl w:val="1"/><w:numId w:val="2"/></w:numPr>') + x[m.end():]
        n += 1
    return x, '1.1 ir 1.2 punktai - pagrindiniame Word sąraše (numeriai tie patys; Pages rodė „1.“): %d' % n


# Eksploatavimo darbų sutarties SS (2026-10-13, Pages patikra): pagrindinės lentelės eilučių numeriai („1.“-„19.“) formoje - Word sąrašo
# numeriai tuščiose pirmo stulpelio pastraipose; Pages tuščios pastraipos numerio nerodo, todėl skyriai lieka be numerių, o į juos nurodo
# pati sutartis („4 punkte nurodytiems pagrindiniams darbams“, „specialiųjų sąlygų 19 p.“). Numeris įrašomas tekstu (sąrašas atjungiamas),
# pirmas stulpelis paplatinamas iki EIL_NR_PLOTIS (antro stulpelio sąskaita; „19.“ netilpo į 365-370 DXA su įprastomis langelio paraštėmis),
# langelio paraštės sumažinamos. Word rodo tą patį; kitų langelių tekstas nekeičiamas.
EIL_NR_PLOTIS = 480
EIL_NR_PARASTES = '<w:tcMar><w:left w:w="57" w:type="dxa"/><w:right w:w="28" w:type="dxa"/></w:tcMar>'


def eiluciu_numeriai(x):
    virs = [(a, z) for a, z, gylis in lenteles(x) if gylis == 0]
    if len(virs) != 2 or any(g > 0 for _, _, g in lenteles(x)):
        raise SystemExit('eiluciu_numeriai: laukta dviejų lentelių be įdėtinių')
    a, z = virs[1]
    t = x[a:z]
    gm = re.search(r'<w:tblGrid>(.*?)</w:tblGrid>', t, re.S)
    grid = [int(g) for g in re.findall(r'<w:gridCol w:w="(\d+)"/>', gm.group(1))]
    if len(grid) != 4 or not 300 < grid[0] < EIL_NR_PLOTIS:
        raise SystemExit('eiluciu_numeriai: netikėtas tinklelis %s' % grid)
    d = EIL_NR_PLOTIS - grid[0]
    nauji = [EIL_NR_PLOTIS, grid[1] - d] + grid[2:]
    nr = [0]

    def eilute(m):
        r = m.group(0)
        tcs = list(re.finditer(r'<w:tc>.*?</w:tc>', r, re.S))
        if len(tcs) < 3:
            raise SystemExit('eiluciu_numeriai: eilutėje %d langeliai' % len(tcs))
        c0, c1 = tcs[0].group(0), tcs[1].group(0)
        if '<w:tcW w:w="%d" w:type="dxa"/>' % grid[0] not in c0 or '<w:tcW w:w="%d" w:type="dxa"/>' % grid[1] not in c1:
            raise SystemExit('eiluciu_numeriai: langelių pločiai ne pagal tinklelį')
        ps = WP.findall(c0)
        if len(ps) != 1 or tekstas(ps[0]).strip() or '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="5"/></w:numPr>' not in ps[0]:
            raise SystemExit('eiluciu_numeriai: pirmo langelio pastraipa ne tuščia numeruota')
        nr[0] += 1
        rpr = re.search(r'<w:pPr>.*?(<w:rPr>.*?</w:rPr>)</w:pPr>', ps[0], re.S).group(1).replace('<w:caps/>', '')
        p2 = ps[0].replace('<w:numPr><w:ilvl w:val="0"/><w:numId w:val="5"/></w:numPr><w:spacing w:after="0"/>',
                           '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="0"/></w:numPr><w:spacing w:after="0"/><w:ind w:left="0" w:firstLine="0"/>', 1)
        if p2 == ps[0] or not p2.endswith('</w:pPr></w:p>'):
            raise SystemExit('eiluciu_numeriai: pirmo langelio pastraipos savybės kitokios nei laukta')
        p2 = p2[:-len('</w:p>')] + '<w:r>%s<w:t>%d.</w:t></w:r></w:p>' % (rpr, nr[0])
        c0n = c0.replace(ps[0], p2, 1).replace('<w:tcW w:w="%d" w:type="dxa"/>' % grid[0], '<w:tcW w:w="%d" w:type="dxa"/>%s' % (nauji[0], EIL_NR_PARASTES), 1)
        c1n = c1.replace('<w:tcW w:w="%d" w:type="dxa"/>' % grid[1], '<w:tcW w:w="%d" w:type="dxa"/>' % nauji[1], 1)
        return r[:tcs[0].start()] + c0n + r[tcs[0].end():tcs[1].start()] + c1n + r[tcs[1].end():]
    t2 = re.sub(r'<w:tr[ >].*?</w:tr>', eilute, t, flags=re.S)
    gm2 = re.search(r'<w:tblGrid>.*?</w:tblGrid>', t2, re.S)
    t2 = t2[:gm2.start()] + '<w:tblGrid>' + ''.join('<w:gridCol w:w="%d"/>' % g for g in nauji) + '</w:tblGrid>' + t2[gm2.end():]
    if nr[0] != 19:
        raise SystemExit('eiluciu_numeriai: eilučių %d, laukta 19' % nr[0])
    return x[:a] + t2 + x[z:], 'eilučių numeriai 1-19 įrašyti tekstu (Pages tuščios pastraipos numerio nerodo); numerių stulpelis %d -> %d, pavadinimų %d -> %d' % (
        grid[0], nauji[0], grid[1], nauji[1])


# Oro linijų eksploatavimo SS 19 eilutė (2026-12-27, Pages patikra): eilutės lūžis po pasėlių derliaus netekimo formulės LITGRID formoje įrašytas
# pačios formulės viduje. Word jį rodo, Pages - ne (paaiškinimas „N - Derliaus netekimas“ prilimpa prie formulės). Lūžis iškeliamas į teksto
# atkarpą po formulės; pastraipa ir žodžiai tie patys, todėl palyginimas su forma nesikeičia.
FORMULE_SU_LUZIU = re.compile(r'<m:oMathPara>(?:<m:oMathParaPr>(?:(?!</m:oMathParaPr>).)*</m:oMathParaPr>)?(<m:oMath>(?:(?!</m:oMath>).)*?)'
                              r'<m:r>(?:(?!</m:r>).)*<w:br/></m:r></m:oMath></m:oMathPara>(<w:r\b[^>]*>)(<w:rPr>(?:(?!</w:rPr>).)*</w:rPr>)', re.S)


def formules_luzis(x):
    zodziai = lambda t: re.findall(r'<[wm]:t(?: [^>]*)?>([^<]*)</[wm]:t>', t)
    x2, n = FORMULE_SU_LUZIU.subn(lambda m: m.group(1) + '</m:oMath><w:r>' + m.group(3) + '<w:br/></w:r>' + m.group(2) + m.group(3), x)
    if n != 1 or zodziai(x2) != zodziai(x) or x2.count('<w:br/>') != x.count('<w:br/>'):
        raise SystemExit('formulės lūžis: laukta vienos formulės su eilutės lūžiu viduje, rasta %d' % n)
    return x2, 'eilutės lūžis po formulės iškeltas iš formulės (Pages formulės viduje jo nerodo): %d vieta' % n


FORMATAS = {'PSR_LT_SS': [numeriu_sriftas, sujunk_tuscius, iprastas_sriftas],
            'EKS_LT_BS': [juodas_tekstas, i_pagrindini_sarasa], 'EKSOL_LT_SS': [juodas_tekstas, eiluciu_numeriai, formules_luzis],
            'EKSTP_LT_SS': [eiluciu_numeriai], 'EKSTV_LT_SS': [eiluciu_numeriai],
            'SR_LT_SS': [numeriu_sriftas, iprastas_sriftas],   # statybos rangos SS (2026-10-12): tie patys sakiniai ir punktų numeriai kaip rangos SS
            'PPS_LT_SS': [itraukos('PPS_LT_SS'), nelauzomas_ty, geltona_be_tarpu],
            'PPS_LT_SS3': [itraukos('PPS_LT_SS3')],
            'DARBAI_LT_BS': [parastes_prie_antrastes],
            'DARBAI_LT_SS': [eilutes_be_itraukos('DARBAI_LT_SS'), didziosios_be_poveikio]}


# Word teksto efektai (šešėlis, nematomas kontūras) - formatavimo likutis: projektavimo paslaugų SS 7.1 p. Užsakovo kontaktų eilutės
# (stilius „list by letter“ ir pačios atkarpos) parašytos su šešėliu, todėl Pages ir Word jas rodo išplaukusias (2026-10-11).
EFEKTAI = r'<w14:(shadow|textOutline|glow|reflection|props3d|scene3d)\b(?:[^>]*/>|.*?</w14:\1>)'


def be_teksto_efektu(dalys, x):
    """Teksto efektai šalinami iš dokumento ir stilių; tekstas nekeičiamas. -> (xml, pakeitimai)"""
    n = len(re.findall(r'<w14:shadow\b', x))
    x = re.sub(EFEKTAI, '', x, flags=re.S)
    if 'word/styles.xml' in dalys:
        sx = dalys['word/styles.xml'].decode('utf-8')
        m = len(re.findall(r'<w14:shadow\b', sx))
        if m:
            dalys['word/styles.xml'] = re.sub(EFEKTAI, '', sx, flags=re.S).encode('utf-8')
            n += m
    return x, (['teksto šešėlis pašalintas: %d vietos' % n] if n else [])


def eilutes(t):
    """Lentelės XML eilutės su gyliu (0 - pačios lentelės): [(nuo, iki, gylis)]"""
    out, st, gylis = [], [], -1
    for m in re.finditer(r'<w:tbl>|</w:tbl>|<w:tr[ >]|</w:tr>', t):
        g = m.group(0)
        if g == '<w:tbl>':
            gylis += 1
        elif g == '</w:tbl>':
            gylis -= 1
        elif g.startswith('<w:tr'):
            st.append((m.start(), gylis))
        else:
            a, gy = st.pop()
            out.append((a, m.end(), gy))
    return out


# Failo savybių hipersaitų sąrašas (docProps/app.xml <HLinks>) - Word podėlis: jame likdavo senos nuorodos ir asmens el. paštas (2026-11-03)
HLINKS_RE = re.compile(r'<HLinks>.*?</HLinks>', re.S)


# EPSO-G dokumentų nuorodos (2026-12-03, naudotojo sprendimas): naujoje EPSO-G svetainėje senos - 404. Nauji adresai patikrinti (200): Partnerių
# etikos kodeksas (2025-08-01; anglų tekste - angliška versija) ir puslapis „Antikorupcinė veikla“, kuriame yra ir politika, ir kodeksas.
EPSOG_KODEKSAS = 'https://www.epsog.lt/uploads/documents/files/Politikos/EPSO-G%20partneri%C5%B3%20etikos%20kodeksas%2008_01_patvirtintas.pdf'
EPSOG_KODEKSAS_LT = 'https://epsog.lt/epso-g-partneriu-etikos-kodeksas-08_01_patvirtintas'
EPSOG_KODEKSAS_EN = 'https://epsog.lt/partner-code-of-etics-of-epso-g-group-of-companies1'
EPSOG_VEIKLA = 'https://epsog.lt/valdymas/antikorupcine-veikla'
EPSOG_SENA_RE = re.compile(r'https://www\.epsog\.lt/lt/apie-mus/(?:korupcijos-prevencija|((?:(?!</w:p>).)*?)veikla(?=</w:t>))', re.S)


def epsog_nuorodos(dalys, x):
    """(x, aprašymas arba None). Adresas tekste gali būti padalytas į kelis runus („anti“, „korupci“, „ne“, „-“, „veikla“): naujas adresas
    įrašomas pirmame, kitų - tekstas ištuštinamas, formatavimas nekeičiamas."""
    n = [0]
    def f(m):
        n[0] += 1
        return EPSOG_VEIKLA + re.sub(r'(<w:t(?:\s[^>]*)?>)[^<]*', r'\1', m.group(1) or '')
    x = EPSOG_SENA_RE.sub(f, x)
    rels = 'word/_rels/document.xml.rels'
    r = dalys[rels].decode('utf-8')
    for rid in re.findall(r'<Relationship\b(?=[^>]*%s)[^>]*\bId="(\w+)"' % re.escape(EPSOG_KODEKSAS), r):
        def h(m):
            if 'Code of Ethics' not in tekstas(m.group(0)):
                return m.group(0)
            n[0] += 1
            return m.group(0).replace('r:id="%s"' % rid, 'r:id="rIdEpsogEN"', 1)
        x2 = re.sub(r'<w:hyperlink\b[^>]*r:id="%s"[^>]*>.*?</w:hyperlink>' % rid, h, x, flags=re.S)
        if x2 != x and 'rIdEpsogEN' not in r:
            r = r.replace('</Relationships>', '<Relationship Id="rIdEpsogEN" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" '
                          'Target="%s" TargetMode="External"/></Relationships>' % EPSOG_KODEKSAS_EN)
        x = x2
        n[0] += 1
    dalys[rels] = r.replace(EPSOG_KODEKSAS, EPSOG_KODEKSAS_LT).encode('utf-8')
    return x, ('EPSO-G nuorodos: %d' % n[0] if n[0] else None)


# LITGRID 2026 m. lapkričio formų papildymai (formų stebėsena 2026-12-05, naudotojo „Taip, perkelkite 1-5 punktus.“ 2026-12-06): perkeliama
# pažodžiui iš viešų CVP IS paketų, G-Procure redakcinės korekcijos (rašyba, skyryba, kabutės) - kaip kitur šiuose šablonuose.
# - Projektavimo ir statybos rangos BS (LITGRID paketas 2026-11-30): naujas punktas apie Techninio darbo projekto korekcijas (toks pat yra
#   statybos rangos BS; LITGRID pakete jis įrašytas vietoje punkto „visų kitų dokumentų ... parengimas“, šis paliekamas - kaip statybos
#   rangos BS, kur yra abu), naujas punktas 4.13.5 apie EPL kadastro duomenų bylas, 5.9.4 - 20 dienų ir sakinys apie el. žurnalą.
# - Prekių ir paslaugų SS 14.2 (LITGRID paketai nuo 2026-11-10): antikorupcinės veiklos politika šalia Partnerių etikos kodekso, su
#   nuoroda į politiką (EPSO-G puslapio „Antikorupcinė veikla“ dokumentas; anglų tekste - angliška politika). LT/EN anglų stulpelis -
#   to paties termino vertimas, kaip esamas 14.2 p. vertimas.
# - Eksploatavimo darbų BS 5.4.7 (LITGRID paketas 2026-12-18; formų stebėsena 2026-12-25, naudotojo „Taip, perkelkite“ 2026-12-27): informacijos
#   saugos klausimynai ir prieigos panaikinimas laiku jų nepateikus. Pažodžiui, su LITGRID skyryba.
EPSOG_POLITIKA_LT = 'https://epsog.lt/wp-content/uploads/2026/08/Antikorupcines-veiklos-politika.pdf'
EPSOG_POLITIKA_EN = 'https://epsog.lt/wp-content/uploads/2026/09/Antikorupcines-veiklos-politika-_ENG_2023.pdf'
PSR_TDP = ('Į Rangovo atliekamų Darbų apimtį taip pat įeina Techninio darbo projekto sprendinių peržiūra ir reikalingųjų korekcijų organizavimas '
           'tais atvejais, kai rengiant gamybinius brėžinius, parenkant konkrečią įrangą, medžiagas, gaminius, technologinius ar kitus techninius '
           'sprendinius, taip pat vykdant Darbus paaiškėja, kad Techninio darbo projekto dokumentuose būtina atlikti pakeitimus, patikslinimus ar '
           'papildymus, reikalingus projektinių sprendinių tarpusavio suderinamumui, teisės aktų reikalavimų laikymuisi ir tinkamam Projekto '
           'įgyvendinimui užtikrinti. Tokiu atveju Rangovas privalo nedelsdamas raštu informuoti Užsakovą apie nustatytą poreikį koreguoti '
           'Techninio darbo projektą, pateikti tokio poreikio ir siūlomų korekcijų pagrindimą bei savo sąskaita organizuoti ir užtikrinti visų '
           'reikalingų Techninio darbo projekto pakeitimų, patikslinimų ar papildymų parengimą teisės aktų nustatyta tvarka, pasitelkdamas teisę '
           'vykdyti atitinkamą projektavimo veiklą turinčius specialistus ir (ar) subjektus. Rangovas taip pat privalo įvertinti, ar dėl numatomų '
           'Techninio darbo projekto korekcijų reikalinga pakartotinė projekto ekspertizė, ir apie tokį poreikį nedelsdamas raštu informuoti '
           'Užsakovą. Jeigu dėl numatomų Techninio darbo projekto korekcijų būtina atlikti pakartotinę projekto ekspertizę ir toks poreikis kyla '
           'dėl Rangovo pasirinktų ar pasiūlytų techninių sprendinių, įrangos, medžiagų, gaminių ar technologijų, Rangovas savo sąskaita '
           'organizuoja visų reikalingų dokumentų parengimą ir pateikimą ekspertizei bei padengia visas su tuo susijusias išlaidas.')
# LITGRID: „Tais atvejais jeigu remontuojama / rekonstruojama elektros perdavimo liniją ... numeracija turi būti ... savivaldybių kurių
# teritorijose nutiesta EPL kadastro duomenų bylos.“ - redakcinės korekcijos: „linija“ ir trys kableliai
PSR_EPL = ('Tais atvejais, jeigu remontuojama / rekonstruojama elektros perdavimo linija (toliau - EPL) ir dėl minėtų statybos darbų pasikeičia '
           'EPL pavadinimas ir (ar) numeracija, turi būti atnaujintos visų savivaldybių, kurių teritorijose nutiesta EPL, kadastro duomenų bylos.')
PSR_ZURNALAS = 'Rangovas atliktų darbų aktą pateikti gali tik už tuos darbus, kurių įvykdymas fiksuotas elektroniniame statybos darbų žurnale.'
EKS_KLAUSIMYNAI = [('vykdyti auditus, kuriais', 'vykdyti auditus, prašyti pildyti papildomus informacijos saugos klausimynus, kuriais'),
                   (' suteikta prieiga gali būti ', ' arba Rangovui Užsakovo nustatytais terminais nepateikus užpildyto klausimyno, suteikta prieiga gali būti ')]
SS_142 = {'Partnerių ': 'antikorupcinės veiklos politikos ir Partnerių ',
          'regarding compliance with the Partners’ Code of Ethics': 'regarding compliance with the Anti-Corruption Policy and the Partners’ Code of Ethics'}


def _viena_pastraipa(x, pradzia, kodas):
    ms = [m for m in WP.finditer(x) if tekstas(m.group(0)).strip().startswith(pradzia)]
    if len(ms) != 1:
        raise SystemExit('%s: pastraipa „%s...“ rasta %d kartų - LITGRID papildymai neperkelti' % (kodas, pradzia[:50], len(ms)))
    return ms[0]


def _nauja_pastraipa(kaimyne, t):
    """Pastraipa su kaimynės savybėmis (numeracijos lygis, stilius) ir pirmojo jos runo formatavimu."""
    ppr = re.match(r'<w:p\b[^>]*>\s*(<w:pPr>.*?</w:pPr>)?', kaimyne, re.S)
    po = kaimyne[ppr.end():]
    rpr = re.search(r'<w:r\b[^>]*>\s*(<w:rPr>.*?</w:rPr>)?', po, re.S)
    return '<w:p>%s<w:r>%s<w:t xml:space="preserve">%s</w:t></w:r></w:p>' % (ppr.group(1) or '', (rpr and rpr.group(1)) or '',
                                                                          html.escape(t, quote=False))


def _keisk_t(p, senas, naujas, kodas):
    """Vieno <w:t> teksto pakeitimas pastraipoje (senas turi būti viename <w:t>)."""
    ts = [m for m in re.finditer(r'(<w:t(?: [^>]*)?>)([^<]*)(</w:t>)', p) if senas in html.unescape(m.group(2))]
    if len(ts) != 1:
        raise SystemExit('%s: „%s“ rasta %d runuose - LITGRID papildymai neperkelti' % (kodas, senas, len(ts)))
    m = ts[0]
    t = html.unescape(m.group(2)).replace(senas, naujas, 1)
    atid = m.group(1) if 'xml:space' in m.group(1) else m.group(1)[:-1] + ' xml:space="preserve">'
    return p[:m.start()] + atid + html.escape(t, quote=False) + m.group(3) + p[m.end():]


def litgrid_papildymai(dalys, x, kodas):
    """(x, aprašymas arba None). Pakartotinai - tas pats rezultatas (šaltinis kiekvieną kartą tas pats)."""
    kas, kada = [], '2026-11'
    if kodas == 'PSR_LT_BS':
        m = _viena_pastraipa(x, 'Į Rangovo atliekamų Darbų apimtį įeina visų kitų dokumentų, susijusių su Darbų vykdymu', kodas)
        x = x[:m.start()] + _nauja_pastraipa(m.group(0), PSR_TDP) + x[m.start():]
        m = _viena_pastraipa(x, 'Kadastro duomenų bylą (bylas) Rangovas pateikia kartu su topografine medžiaga', kodas)
        x = x[:m.end()] + _nauja_pastraipa(m.group(0), PSR_EPL) + x[m.end():]
        m = _viena_pastraipa(x, 'Atliktų darbų aktą parengia Rangovas ir pateikia Užsakovui ne vėliau kaip iki kalendorinio mėnesio 25 dienos', kodas)
        p = _keisk_t(m.group(0), 'kalendorinio mėnesio 25 ', 'kalendorinio mėnesio 20 ', kodas)
        p = _keisk_t(p, 'Darbų priėmimą. ', 'Darbų priėmimą. ' + PSR_ZURNALAS, kodas)
        x = x[:m.start()] + p + x[m.end():]
        kas = ['2.1.6 ir 4.13.5 punktai', '5.9.4 - 20 dienų ir el. statybos darbų žurnalas']
    elif kodas in ('PREKES_LT_SS', 'PASLAUGOS_LT_SS', 'PREKES_LTEN_SS', 'PASLAUGOS_LTEN_SS'):
        m = _viena_pastraipa(x, '14.2. Sutarties sąlygų papildymas dėl Partnerių etikos kodekso laikymosi', kodas)
        x = x[:m.start()] + _keisk_t(m.group(0), 'Partnerių ', SS_142['Partnerių '], kodas) + x[m.end():]
        poros = [('Tiekėjas, pasirašydamas Sutartį, pareiškia ir garantuoja, kad yra susipažinęs su UAB „EPSO-G“ įmonių grupės Partnerių',
                  'Partnerių etikos kodekso', 'antikorupcinės veiklos politikos', ' ir ', 'rIdEpsogPolitika', EPSOG_POLITIKA_LT)]
        if 'LTEN' in kodas:
            m = _viena_pastraipa(x, '14.2. Supplement to the terms and conditions of the Contract regarding compliance with the Partners', kodas)
            x = x[:m.start()] + _keisk_t(m.group(0), *list(SS_142.items())[1], kodas) + x[m.end():]
            poros.append(('By signing the Contract, the Supplier represents and warrants that it is familiar with the provisions of the Partners',
                          'Partners’ Code of Ethics of the', 'Anti-Corruption Policy of the', ' and the ', 'rIdEpsogPolitikaEN', EPSOG_POLITIKA_EN))
        rels = 'word/_rels/document.xml.rels'
        r = dalys[rels].decode('utf-8')
        for pradzia, kodeksas, politika, jungtis, rid, url in poros:
            m = _viena_pastraipa(x, pradzia, kodas)
            p = m.group(0)
            hs = list(re.finditer(r'<w:hyperlink\b[^>]*>(?:(?!</w:hyperlink>).)*</w:hyperlink>', p, re.S))
            if len(hs) != 1 or kodeksas not in tekstas(hs[0].group(0)):
                raise SystemExit('%s: 14.2 p. kodekso nuoroda nerasta - LITGRID papildymai neperkelti' % kodas)
            h = hs[0]
            nauja = _keisk_t(re.sub(r'r:id="\w+"', 'r:id="%s"' % rid, h.group(0), 1), kodeksas, politika, kodas)
            rpr = re.search(r'<w:r\b[^>]*>\s*(<w:rPr>.*?</w:rPr>)?', p[:h.start()], re.S)
            jung = '<w:r>%s<w:t xml:space="preserve">%s</w:t></w:r>' % ((rpr and rpr.group(1)) or '', jungtis)
            x = x[:m.start()] + p[:h.start()] + nauja + jung + p[h.start():] + x[m.end():]
            if 'Id="%s"' % rid not in r:
                r = r.replace('</Relationships>', '<Relationship Id="%s" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/'
                              'hyperlink" Target="%s" TargetMode="External"/></Relationships>' % (rid, url))
        dalys[rels] = r.encode('utf-8')
        kas = ['14.2 p. antikorupcinės veiklos politika']
    elif kodas == 'EKS_LT_BS':
        m = _viena_pastraipa(x, 'Užsakovas pasilieka teisę vykdyti auditus, kuriais būtų nustatoma', kodas)
        p = m.group(0)
        for senas, naujas in EKS_KLAUSIMYNAI:
            p = _keisk_t(p, senas, naujas, kodas)
        x = x[:m.start()] + p + x[m.end():]
        kas, kada = ['5.4.7 - informacijos saugos klausimynai'], '2026-12'
    return x, ('LITGRID %s papildymai: %s' % (kada, ', '.join(kas)) if kas else None)


def paruosk(b, kodas=None):
    zi = zipfile.ZipFile(io.BytesIO(b))
    infos = zi.infolist()
    dalys = {i.filename: zi.read(i.filename) for i in infos}
    dalys['word/document.xml'] = dalys['word/document.xml'].decode('utf-8')
    kom = be_komentaru(dalys)
    x, vid = be_vidiniu(dalys['word/document.xml'])
    x, pk0 = be_apvalkalo(x, kodas)
    x, pk = i_a4(x)
    x, pk2 = stulpeliai(x, kodas)
    x, pk3 = be_teksto_efektu(dalys, x)
    pk = pk0 + pk + pk2 + pk3
    for f in FORMATAS.get(kodas, []):
        x, kas = f(x)
        if kas:
            pk.append(kas)
    kom += vid
    x, kas = epsog_nuorodos(dalys, x)
    if kas:
        pk.append(kas)
    x, kas = litgrid_papildymai(dalys, x, kodas)
    if kas:
        pk.append(kas)
    dalys['word/document.xml'] = x.encode('utf-8')
    if 'docProps/app.xml' in dalys:
        dalys['docProps/app.xml'] = HLINKS_RE.sub('', dalys['docProps/app.xml'].decode('utf-8')).encode('utf-8')
    if len(kom) > len(vid):
        pk.insert(0, 'pašalinta komentarų: %d' % (len(kom) - len(vid)))
    if vid:
        pk.insert(1 if len(kom) > len(vid) else 0, 'vidinės taisyklės nurodymuose: %d' % len(vid))
    out = io.BytesIO()
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as zo:
        for i in infos:
            if i.filename in dalys:
                zi2 = zipfile.ZipInfo(i.filename, date_time=i.date_time)
                zi2.compress_type = zipfile.ZIP_DEFLATED
                zi2.external_attr = i.external_attr
                zo.writestr(zi2, dalys[i.filename])
    return out.getvalue(), kom, pk


# ------------------------------------------------------------------ Word numeracija
def word_numeriai(zi):
    """Word automatiniai numeriai visoms pastraipoms (WP tvarka) -> [žymė | None] - kaip PP-salygos/variklis.js GPNum wordZymes:
    skaitikliai pagal abstractNum, lvlOverride startOverride - pirmą kartą panaudojus numId, nenaudotas tėvinis lygis rodo savo start;
    ženkleliai ir „none“ - None. Projektavimo ir statybos rangos SS punktai sunumeruoti tik Word (2026-10-09)."""
    nx = zi.read('word/numbering.xml').decode('utf-8') if 'word/numbering.xml' in zi.namelist() else ''
    sx = zi.read('word/styles.xml').decode('utf-8') if 'word/styles.xml' in zi.namelist() else ''
    x = zi.read('word/document.xml').decode('utf-8')
    v = lambda el, n: (re.search(r'<w:%s w:val="([^"]*)"' % n, el) or [None, None])[1]
    abst, nums, st = {}, {}, {}
    for am in re.finditer(r'<w:abstractNum [^>]*w:abstractNumId="(\d+)"[^>]*>(.*?)</w:abstractNum>', nx, re.S):
        L = {}
        for lm in re.finditer(r'<w:lvl [^>]*w:ilvl="(\d+)"[^>]*>(.*?)</w:lvl>', am.group(2), re.S):
            L[int(lm.group(1))] = {'start': int(v(lm.group(2), 'start') or 1), 'fmt': v(lm.group(2), 'numFmt') or 'decimal',
                                   'txt': v(lm.group(2), 'lvlText') or ''}
        abst[am.group(1)] = L
    for nm in re.finditer(r'<w:num [^>]*w:numId="(\d+)"[^>]*>(.*?)</w:num>', nx, re.S):
        ov = {int(o.group(1)): int(o.group(2)) for o in re.finditer(r'<w:lvlOverride w:ilvl="(\d+)"[^>]*>\s*<w:startOverride w:val="(\d+)"', nm.group(2))}
        nums[nm.group(1)] = {'a': v(nm.group(2), 'abstractNumId'), 'ov': ov}
    for sm in re.finditer(r'<w:style [^>]*w:styleId="([^"]+)"[^>]*>(.*?)</w:style>', sx, re.S):
        ppr = re.search(r'<w:pPr>.*?</w:pPr>', sm.group(2), re.S)
        np_ = ppr and re.search(r'<w:numPr>.*?</w:numPr>', ppr.group(0), re.S)
        st[sm.group(1)] = {'based': v(sm.group(2), 'basedOn'), 'numId': np_ and v(np_.group(0), 'numId'), 'ilvl': np_ and v(np_.group(0), 'ilvl')}
    cnt, ov_naudoti, out = {}, set(), []
    for _, p in pastraipu_sarasas(x):
        ppr = re.match(r'<w:p\b[^>]*>\s*(<w:pPr>.*?</w:pPr>)?', p, re.S).group(1) or ''
        ppr = re.sub(r'<w:rPr>.*?</w:rPr>|<w:sectPr\b.*?</w:sectPr>|<w:pPrChange\b.*?</w:pPrChange>', '', ppr, flags=re.S)
        np_ = re.search(r'<w:numPr>.*?</w:numPr>', ppr, re.S)
        num_id, ilvl = (v(np_.group(0), 'numId'), v(np_.group(0), 'ilvl')) if np_ else (None, None)
        # numId ir lygis - kiekvienas iš artimiausio juos nurodančio stiliaus (BS „list by letter“: stiliuje tik ilvl 3, numId - iš
        # „List Paragraph“, kurio ilvl 2)
        sid, k = v(ppr, 'pStyle'), 0
        while sid in st and k < 12 and (num_id is None or ilvl is None):
            if num_id is None and st[sid]['numId'] is not None:
                num_id = st[sid]['numId']
            if ilvl is None and st[sid]['ilvl'] is not None:
                ilvl = st[sid]['ilvl']
            sid, k = st[sid]['based'], k + 1
        ilvl = int(ilvl or 0)
        nn = num_id not in (None, '0') and nums.get(num_id)
        L = nn and abst.get(nn['a'])
        if not L or ilvl not in L:
            out.append(None); continue
        c = cnt.setdefault(nn['a'], {})
        if nn['ov'] and num_id not in ov_naudoti:
            ov_naudoti.add(num_id)
            for k in [k for k in c if k not in nn['ov']]:
                del c[k]
            for k, sv in nn['ov'].items():
                c[k] = sv - 1
        c[ilvl] = c[ilvl] + 1 if ilvl in c else L[ilvl]['start']
        for k in [k for k in c if k > ilvl]:
            del c[k]
        lv = L[ilvl]
        if lv['fmt'] in ('bullet', 'none'):
            out.append(None); continue
        def zyme(m):
            k = int(m.group(1)) - 1
            if k not in c:
                c[k] = (L.get(k) or {'start': 1})['start']
            f = (L.get(k) or {'fmt': 'decimal'})['fmt']
            n = c[k]
            if f == 'lowerLetter': return chr(96 + n) if 1 <= n <= 26 else str(n)
            if f == 'upperLetter': return chr(64 + n) if 1 <= n <= 26 else str(n)
            if f in ('lowerRoman', 'upperRoman'):
                r, sk = '', n
                for a, b in ((1000, 'm'), (900, 'cm'), (500, 'd'), (400, 'cd'), (100, 'c'), (90, 'xc'), (50, 'l'), (40, 'xl'), (10, 'x'), (9, 'ix'), (5, 'v'), (4, 'iv'), (1, 'i')):
                    while sk >= a: r, sk = r + b, sk - a
                return r if f == 'lowerRoman' else r.upper()
            return str(n)
        out.append(re.sub(r'%(\d)', zyme, lv['txt']))
    return out


# ------------------------------------------------------------------ žemėlapis
SPALVA_MELYNA = {'0070C0', '4472C4', '4471C4', '2B579A', '156082', '0F2D46'}
SPALVA_RAUDONA = {'FF0000'}
SPALVA_NUORODA = {'0563C1'}
# Nurodymas rengėjui - tik tai, kas liepia ką nors įrašyti, nurodyti ar pasirinkti. „(jeigu ...)“, „(taikoma, jei ...)“ sakinio viduje -
# sutarties sąlyga (lieka sutartyje), ne nurodymas.
NURODYMAS = re.compile(r"^\(\s*(nurodyti|nurodomos|įrašyti|jei reikalinga, nurodyti|jei tiekėjas yra|pasirinkti|pirkėjas gali|nereikalingą|"
                       r"arba nurodyti|pasirenkamas?|rengiant sutartį pasirenkama|specify|insert|delete|select|please specify|or specify|or such other \w+ as may be specified|the buyer may (select|choose)|"
                       r"name, title|position, name|if applicable, (indicate|specify)|if necessary, specify|if the supplier is a natural person)", re.I)
# Skyriaus antraštės taikymo sąlyga („10. ESMINĖS SUTARTIES SĄLYGOS (taikoma, jeigu užpildyta)“)
TAIKYMO_SALYGA = re.compile(r"^\(\s*(taikoma, jei|applicable where|applicable if)", re.I)
ANTRASTE = re.compile(r"^\d+\.\s+[A-ZĄČĘĖĮŠŲŪŽ][A-ZĄČĘĖĮŠŲŪŽ ,()/–-]{6,}")
TRYNIMAS = {'jei netaikoma, visą žemiau esantį tekstą ištrinti:', 'jei punktas netaikomas, visą žemiau esantį tekstą ištrinti:',
            'if not applicable, delete all the text below:', 'if the clause does not apply, delete all the text below:'}
ARBA = {'arba', 'or'}
SALYGA = {'jei punktas taikomas:', 'if the clause applies:'}
NETAIKOMA = {'netaikoma', 'netaikomas', 'punktas netaikomas.', 'not applicable', 'the clause does not apply.'}
PILDOMA = re.compile(r"\[\.\.\.\]|\[…\]|\[_\]|\{\.*\}|_{3,}")
ORG = {'ĮMONĖS PAVADINIMAS': 'pavadinimas', '302564383': 'kodas', 'Karlo Gustavo Emilio Manerheimo g. 8': 'adresas',
       'Karlo Gustavo Emilio Manerheimo str. 8': 'adresas', 'LT-05131 Vilnius': 'adresas', 'LT100005748413': 'pvm_kodas',
       'LT24 2150 0510 0002 1766': 'saskaita', 'OP Corporate Bank plc Lietuvos filialas (banko kodas 21500)': 'bankas',
       'OP Corporate Bank plc Lithuanian branch (bank code 21500)': 'bankas', '+370 707 02171': 'telefonas', 'info@litgrid.eu': 'el_pastas'}
# Rekvizitai sakinio viduje ir kitokia jų rašyba (projektavimo ir statybos rangos SS ir BS, 2026-10-09) - atkarpa pastraipoje
ORG_DALYS = dict(ORG, **{'LT242150051000021766': 'saskaita', 'OP Corporate Bank plc Lietuvos filialas': 'bankas',
                         'banko kodas 21500': 'bankas'})
# LITGRID rangos šablonų žymėjimas be spalvų ir valdiklių (2026-10-09): nurodymas rengėjui - pastraipa, prasidedanti „//“; pildoma vieta -
# žodis laužtiniuose skliaustuose („[Rangovo pavadinimas]“, „[]“); „[Sąvoka 1.1.2.13 punktas]“, „[2.2.3. punktas]“ - nuoroda į BS punktą
# (sutarties tekstas, lieka); „[a]“ - išvardijimo raidė; lentelės langelyje „Turi būti pasirinkta:“ - kitos langelio eilutės yra variantai
DVIGUBAS = re.compile(r'^\s*//')
LAUZTINIAI = re.compile(r'\[[^\[\]]{0,120}\]')
# eksploatavimo darbų sutarties SS (2026-10-13): ir keli punktai - „[Sąvokos 1.1.2, 1.1.7, 1.1.12 punktai]“, „[3.6.10, 3.6.11 punktai]“
BS_NUORODA = re.compile(r'^\[(Sąvok(?:a|os)\s+)?\d+(\.\d+)*\.?(,\s*\d+(\.\d+)*\.?)*(\s[^\[\]]{0,40})?\]$')
ISVARDIJIMAS = re.compile(r'^\[([a-z]|\d)\]$')   # „[a]“, „[1]“ - išvardijimo raidė ar skaitmuo sakinyje (projektavimo paslaugų BS 9.10.4)
PASIRINKTI = {'turi būti pasirinkta:'}
# Šeimos, kurių punktai sunumeruoti Word (ne tekstu): žemėlapio vieta - Word numeris (word_numeriai)
WORD_SEIMOS = {'PROJEKTAVIMO_STATYBOS', 'PROJEKTAVIMO_PASLAUGOS', 'DARBAI_MAZOJI', 'STATYBOS_RANGOS', 'EKSPLOATAVIMO'}
# Papildomos pildomos vietos pagal šabloną: projektavimo paslaugų SS kainos „XXXX Eur be PVM / XXXX Eur su PVM“ (pildoma sudarant sutartį -
# laimėtojo pasiūlymo kaina) ir 7.1 p. eilutė „Bankas“ (visa pastraipa - etiketė be reikšmės: Užsakovo - įrašoma automatiškai iš organizacijų
# registro, Projektuotojo - pildoma sudarant sutartį; naudotojo taisyklė 2026-10-11)
PILDOMA_KODO = {'PPS_LT_SS': re.compile(r'X{4}|^Bankas$'),
                # darbų pirkimo-pardavimo SS: 3.1 p. dvi pradžios alternatyvos skliaustuose („[A] / [B]“) - viena vieta; 2.3 p. pasirinkimas su
                # įdėtais skliaustais; rekvizitų lentelės etiketės be reikšmės („Adresas:“) - Užsakovo įrašomos iš organizacijų registro,
                # Rangovo - pildomos sudarant sutartį
                'DARBAI_LT_SS': re.compile(r'\[Rangovas įsipareigoja Darbus atlikti per\] / \[Pagal šią Sutartį užsakymai Darbams bus teikiami\]'
                                           r'|\[derinami\s+kiekvieno\s+užsakymo\s+pateikimo\s+metu\s*/\s*nurodyti\s+Sutarties\s+priede\s+Nr\.\s*\[\s*\]\s*/\s*\.\.\.\]'
                                           # 3.1 p. pratęsimo sakinys (naudotojo sprendimas 2026-10-12: privalomas „Taip / Ne“; „Ne“ - sakinys šalinamas) - viena vieta
                                           r'|Šis\s+terminas\s+gali\s+būti\s+pratęstas\s+\[pratęsimo terminas\]\s+dėl\s+\[aplinkybės, kada gali būti pratęsta\]\.'
                                           r'|^(?:Duomenys apie asmenį kaupiami:|Adresas:|Įmonės kodas:|PVM kodas:|Sąskaitos Nr\.|Bankas:|Banko kodas:|Tel\. Nr\.|El\. p\.:)(?=\s*$)')}
# eksploatavimo darbų sutarties SS (2026-10-13): sutarties datos ir numerio eilutė („202 . , Vilnius, Nr.“) ir eilutė „Už Sutarties ir jos
# pakeitimų viešinimą atsakingas asmuo:“ - etiketės be reikšmės, pildomos sudarant sutartį (kitos vietos - laužtiniuose skliaustuose)
EKS_PILDOMA = re.compile(r'^\s*202[\s._]*,\s*Vilnius,\s*Nr\.|Už Sutarties ir jos pakeitimų viešinimą atsakingas asmuo:(?=[\s.]*$)')
PILDOMA_KODO.update({k: EKS_PILDOMA for k in ('EKSOL_LT_SS', 'EKSTP_LT_SS', 'EKSTV_LT_SS')})
# eksploatavimo darbų sutarties BS: tvirtinimo eilutė „202_ m. d. įsakymu Nr.“ - data ir numeris formoje neįrašyti (naudotojo sprendimas
# 2026-10-13: paliekama tuščia - generatorius nepildo ir neklausia, patikra rodo kaip paliktą vietą)
PILDOMA_KODO['EKS_LT_BS'] = re.compile(r'^202_ m\. d\. įsakymu Nr\.(?=\s*$)')
# Nurodymas rengėjui - visa pastraipa laužtiniuose skliaustuose („[skyrius pasirenkamas, kai ...]“): kaip „//“ nurodymas, turi priklausyti blokui
NURODYMO_PASTRAIPA = {'DARBAI_LT_SS': re.compile(r'^\s*\[[^\[\]]*pasirenkam[^\[\]]*\]\s*$')}
# Šablonai, kuriuose tuščias lentelės langelis nėra pildomas laukas (projektavimo paslaugų SS: atstovų lentelės dešinė pusė ties Užsakovo
# atstovu, atsakingu už viešinimą, ir parašų lentelės tarpai); pildomos vietos ten pažymėtos geltonai (paryskinimai)
BE_LAUKU = {'PPS_LT_SS', 'EKSOL_LT_SS', 'EKSTP_LT_SS', 'EKSTV_LT_SS'}   # eksploatavimo SS: parašų lentelės tarpai
BE_LAUKU.add('AG_SR_LT_SS')   # AB „Amber Grid“ SS (2026-11-06): tušti langeliai po lentelių - ne laukai, pildomos vietos - valdikliai
# Blokai šablonuose, kur langelyje - keli punktai, o pasirinkimai ir neprivalomi punktai pažymėti „//“ ir „arba“ (projektavimo ir statybos
# rangos SS, audito 5 sk.). Pastraipos nurodomos pradžia (pirma nepanaudota nuo paieškos vietos), „arba“ - visa. Kiekvienas „//“ nurodymas ir
# kiekvienas „arba“ turi priklausyti blokui - kitaip neatpažinta vieta.
#   irasyti     - nurodymas, kurio vietoje įrašomas tekstas (id, nurodymo pradžia)
#   pasirinkimai - vienas iš variantų: (id, [(skyriklis - „//“ ar „arba“, varianto pirma pastraipa, paskutinė | None)])
#   salyginiai  - neprivalomas punktas ar punktai: (id, „//“ nurodymas, [(pirma, paskutinė | None)] - kiekviena dalis atskirai)
#   priedu_skyriai - priedas atskirame dokumento skyriuje (sritis, priedų sąrašo eilutės pradžia): generatorius gali jį pašalinti su
#                 priedų sąrašo eilute (rangos SS etapų priedas, kai darbai etapais neskaidomi)
#   nurodymu_blokai - nurodymų sąrašas, generuojant šalinamas visas: (id, „//“ antraštė, pirma, paskutinė)
#   neprivalomos - šablono sakiniai be „//“, kurie pagal bendrąsias sąlygas taikomi tik tam tikru atveju (naudotojo sprendimas 2026-10-10:
#                 SS 3 pratęsimo sakinys - BS 2.2.2, SS 6 Užsakovo įrenginiai - BS 4.9.8, SS 8 demontuojami įrenginiai): (id, pirma,
#                 paskutinė | None) - generatorius juos pašalina arba pakeičia tekstu „Punktas netaikomas.“
#   sritys      - nuo nurodytos pastraipos žemėlapio vieta prasideda srities vardu (Word numeriai ten - kito sąrašo, ne SS punktai)
# Projektavimo paslaugų SS (2026-10-11) žymėjimas kitoks - pildomos vietos geltonai, pasirinkimas toje pačioje pastraipoje:
#   vidiniai    - pasirinkimas pastraipos viduje: (id, pastraipos pradžia, tekstas prieš variantą, [variantai], tekstas po). Šablone -
#                 variantai iš eilės (tarp jų tarpas ar „/“) ir žyma „[pasirinkti vieną]“; sutartyje lieka: prieš + variantas + po.
#                 Pastraipos tekstas turi tiksliai susidėti iš šių dalių - kitaip klaida
#   nesiulomi   - šablono variantas, kurio generatorius nesiūlo ir pašalina: (id, [pastraipų pradžios], priežastis)
#   nurodymai_skliaustuose - nurodymas rengėjui laužtiniuose skliaustuose (ne pildoma vieta): (id, pastraipos pradžia, nurodymo pradžia)
#   priedu_eilutes - priedų sąrašo eilutės „N priedas. Pavadinimas“ (numeris tekstu): reguliarioji išraiška su numerio grupe
#   lenteliu_pasirinkimai - viena iš kelių lentelių: (id, [pirmo lygio lentelių eilės numeriai])
#   zymejimas   - "pildoma": geltonas žymėjimas šablone reiškia pildomą vietą - sugeneruotoje sutartyje jis lieka ten, kur vieta palikta
#                 pildyti sudarant sutartį (tiekėjo duomenys, kaina, atstovai), ir nuimamas išspręstose vietose bei `zinomos` pastraipose
#   zinomos     - pažymėtos pastraipos, kuriose - jau žinoma reikšmė ar antraštė (Užsakovo adresas, „Užsakovo atstovas:“): visas tekstas
# Pataisos po patikros su paskelbtais projektais (2026-10-13):
#   priedu_lenteles - lentelė priede, kurią rengėjas pildo 2 žingsnio lentelės redaktoriuje (rangos SS etapų lentelė): sritis, stulpeliai
#                 (id, antraštės pradžia), stulpelio antraštės nurodymo pradžia ir jo variantai (id, tekstas - tik iš paties nurodymo
#                 žodžių). Žemėlapyje - skyriaus `lentele`: antraštės ir eilučių langelių pastraipos
#   kiti_priedai - priedų sąrašo eilutė kitiems priedams („Kiti priedai (išvardijami prieš paskelbiant Pirkimą).“, „[...].“): (sritis | None,
#                 visas pastraipos tekstas) - generatorius jos vietoje įrašo priedus atskiromis numeruotomis eilutėmis arba „Kiti priedai -
#                 netaikoma.“ (iki tol rangos formose eilutė su nurodymu rengėjui likdavo sutartyje ir nebuvo rodoma kaip palikta vieta)
#   fragmentai  - šablono teksto atkarpa pastraipos viduje, kuri taikoma ne visada (projektavimo paslaugų SS 2.1 p. „, projekto vykdymo
#                 priežiūros paslaugos“ - kai priežiūra neperkama): (id, pastraipos pradžia, atkarpa); be sprendimo lieka (tai šablono tekstas)
# Rangos SS etapų lentelė (priedas „... darbų etapai“): ta pati abiejose rangos formose
ETAPU_LENTELE = {
    'sritis': '1.1 priedas',
    'stulpeliai': [('etapas', 'Etapas'), ('darbai', 'Perduodami darbai'), ('terminas', 'Perdavimo terminas'),
                   ('delspinigiai', 'Delspinigių dydis'), ('suma', 'Mokėtina suma')],
    'nurodymas': '(rengiant sutartį pasirenkama:',
    'variantai': [('sutarties', '(procentinė dalis nuo Sutarties kainos be PVM už kiekvieną pradelstą dieną)'),
                  ('etapo', '(procentinė dalis nuo Darbų etapo kainos be PVM už kiekvieną pradelstą dieną)'),
                  ('atskirai', '(už kiekvieną pradelstą dieną)')],
}
BLOKAI_AG = {'AG_SR_LT_SS': {
    # AB „Amber Grid“ SS (2026-11-06): punktai, kurie taikomi ne visada (pašalinami arba pakeičiami „Netaikoma.“) - žr. amber-sutartys.py
    'neprivalomos': [('indeksas', '2.2.1. Sutarčiai taikomas', '2.2.2. Sutarties sudarymo dieną'),
                     ('draudimo_suma', '4.1.1. Rangovo civilinės atsakomybės draudimo suma', None), ('uztikrinimo_dydis', '5.1.1.', None),
                     ('garantinis', '5.2.1.', '5.2.2.'), ('isigaliojimas_valdyba', '(i) Sutarties pasirašymui pritaria', None),
                     ('isigaliojimas_uztikrinimas', '(ii) Rangovas pateikia Užsakovui', None)],
    'priedu_eilutes': r'^10\.(\d+)\. ',
    'rengejo_pastabos': ['G-Procure pastaba (prieš skelbiant ištrinkite): ši specialiųjų sąlygų forma atkurta iš AB „Amber Grid“ paskelbto pirkimo sutarties '
                         'projekto (SUT-36 13.0 2026-10-02), nes tuščios formos neturėjome. Prieš skelbdami palyginkite su galiojančia AB „Amber Grid“ forma.']}}
BLOKAI = {'PSR_LT_SS': {
    'sritys': [('priedų sąrašas', 'SUTARTIES DOKUMENTAI IR PRIEDAI:'), ('parašai', 'Užsakovo vardu:'), ('1.1 priedas', '[OBJEKTAS]')],
    'irasyti': [('objektas', '//nurodomas statomas'), ('techninė_užduotis', '// nurodomas priedas, kuriame pateikiama Techninė užduotis'),
                ('pagrindiniai_įrenginiai', '// nurodomas Pagrindinių įrenginių sąrašas'), ('fizinė_sauga', '// punkto reikalavimus parengia Fizinės saugos'),
                ('dalinis_apmokėjimas', '// Už Rangovo teikiamus'), ('es_fondai', '// Jei Darbus numatoma finansuoti'),
                ('bim', '// nurodoma ar turi būti taikomas statinio informacinis'), ('investicinis_projektas', '// nurodomas Užsakovo vykdomo investicinio')],
    'pasirinkimai': [
        ('apmokėjimas', [('// Jei atliekami naujos statybos', 'Sutarties kaina bus mokama dalimis pagal Darbų žiniaraštį', None),
                         ('// Jei atliekami remonto darbai', 'Sutarties kaina bus mokama dalimis pagal atliktus', None),
                         ('// Jei atliekami darbai trunka', 'Sutarties kaina bus sumokėta Rangovui', None)]),
        ('netesybos', [('//Jei darbai atliekami vienu etapu', 'Laiku neužbaigęs visų Sutartyje numatytų Darbų, Rangovas Užsakovui moka 0,04%', None),
                       ('arba', 'Laiku neužbaigęs visų Sutartyje numatytų Darbų, Rangovas Užsakovui moka šiuos', '4) Rangovui vėluojant'),
                       ('//Jei darbai atliekami etapais', 'Netesybos už laiku neperduotus', None)]),
        ('užtikrinimas', [('//įrašoma, kai atliekami nedidelės vertės', 'Sutarties bendrųjų sąlygų 9.7. punktas', None),
                          ('//Tuo atveju, jeigu užtikrinimo priemonės taikomos pirkimuose iki', 'Sutarties įvykdymas užtikrinamas', 'Sutarties įvykdymo užtikrinimo suma'),
                          ('//Tuo atveju, jeigu užtikrinimo priemonės taikomos pirkimuose virš', 'Sutarties įvykdymas užtikrinamas', 'Sutarties įvykdymo užtikrinimo suma')])],
    'salyginiai': [
        ('etapai', '//Jei Darbai atliekami etapais', [('Darbus Rangovas turi atlikti priede Nr.', None)]),
        ('grafikas', '// punktas įrašomas, jei Grafiką', [('Sutarties bendrųjų sąlygų 2.3.1. punkto', 'Grafiką Rangovas turi parengti pagal tipinę')]),
        ('ekspertizė', '// punktas įrašomas, jei Techninio darbo projekto', [('Sutarties bendrųjų sąlygų 3.3.10. punkto', 'Ekspertizės aktą Užsakovo')]),
        ('atjungimai', '// punktas papildomas, jei yra galimybė', [('Sutarties bendrųjų sąlygų 4.5.1. punktą', 'elektros oro linijų remontui'),
                                                                      ('[...];', None)]),   # antra dalis - papildomų terminų eilutė
        ('garantinis_užtikrinimas', '//įrašoma, kai atliekami nedidelės vertės', [('Sutarties bendrųjų sąlygų 9.9. punktas', None)]),
        ('esminės_sąlygos', '// įrašomos Sutarties sąlygos, dėl kurių', [('Esminėmis yra laikomos šios Sutarties sąlygos:', None)]),
        ('kitos_nuostatos', '// pagal poreikį įrašomos kitos nuostatos', [('Vadovaujantis Sutarties bendrųjų sąlygų 4.1.12', None),
                                                                         ('Esant Sutarties bendrųjų sąlygų 5.2.5', None),
                                                                         ('Rangovas ir Užsakovas susitaria, kad Koordinatorius', None)])],
    'nurodymu_blokai': [('pildymo_sąlygos', '//Pildymo sąlygos:', 'Lentelė pildoma tik tuo atveju', 'Mokėtinos sumos stulpelis')],
    'neprivalomos': [('pratęsimas', 'Darbų atlikimo terminas Šalių raštišku susitarimu gali būti pratęstas', None),
                     ('užsakovo_įrenginiai', 'Darbų atlikimui Užsakovas pateikia šiuos Įrenginius', 'Nurodytus Įrenginius ir Medžiagas Užsakovas'),
                     ('demontuojami', 'Rangovas demontuotus tolimesniam naudojimui', None),
                     # 2026-11-12 (antras pilotas, naudotojo sprendimas B3): kai projektiniai pasiūlymai jau parengti (pridedami prie techninės
                     # užduoties), derinimo lentelės „Projektiniai pasiūlymai“ eilutės šalinamos - kaip LITGRID paskelbtame sutarties projekte
                     ('projektiniai_pasiulymai', 'Projektiniai pasiūlymai', 'Per 10 d. d.')],
    # Techninio darbo projekto derinimo terminai (21 p. lentelė; B3): formoje 20 ir 15 d. d., LITGRID paskelbtame projekte - 15 ir 10 d. d.
    # (id, pastraipos pradžia, atkarpa, [ieškoma po pastraipos, prasidedančios ...])
    'fragmentai': [('tdp_pirminis', 'Per 20 d. d.', 'Per 20 d. d.', 'Techninis darbo projektas'),
                   ('tdp_pakartotinis', 'Per 15 d. d.', 'Per 15 d. d.', 'Techninis darbo projektas')],
    # Naujas punktas po lentelės (B3): („id“, punktas, po kurio lentelės įrašoma) - generatorius klonuoja punkto pastraipą (numeruoja Word)
    'papildomi_punktai': [('projektiniai_netaikomas', 'Nustatomi šie dokumentacijos derinimo terminai:')],
    'priedu_skyriai': [('1.1 priedas', 'Projektavimo ir statybos darbų etapai;')],
    'priedu_lenteles': [ETAPU_LENTELE],
    'kiti_priedai': (None, 'Kiti priedai (išvardijami prieš paskelbiant Pirkimą).')},
    # Statybos rangos SS (2026-10-12): kaip projektavimo ir statybos rangos, bet variantai dažniau atskirti ir žodžiu „arba“:
    #   irasyti (id, nurodymas, [kartu]) - kartu su nurodymu šalinamos pastraipos (antras to paties punkto nurodymas po „arba“:
    #                 Europos Sąjungos fondai, statinio informacinis modeliavimas)
    #   pasirinkimai  - skyriklis gali būti kelios pastraipos iš eilės („arba“ ir „//“ nurodymas)
    #   salyginiai (id, nurodymas, dalys, [kartu]) - kartu šalinamas „arba“ be antro varianto (garantinių įsipareigojimų užtikrinimas)
    'SR_LT_SS': {
    'sritys': [('priedų sąrašas', 'SUTARTIES DOKUMENTAI IR PRIEDAI:'), ('parašai', 'Užsakovo vardu:'), ('1.1 priedas', '[OBJEKTAS]')],
    'irasyti': [('objektas', '//nurodomas statomas'), ('techninė_užduotis', '//nurodomas priedas, kuriame pateikiama Techninė užduotis'),
                ('pagrindiniai_įrenginiai', '// nurodomas Pagrindinių įrenginių sąrašas'), ('fizinė_sauga', '// punkto reikalavimus parengia Fizinės saugos'),
                ('dalinis_apmokėjimas', '// Už Rangovo teikiamus'),
                ('es_fondai', '// Jei Darbus numatoma finansuoti', ['arba', '// Jei Darbus nenumatoma finansuoti']),
                ('bim', '// nurodoma ar turi būti taikomas statinio informacinis', ['arba', '// statinio informacinis modeliavimas (BIM) netaikomas']),
                ('investicinis_projektas', '// nurodomas Užsakovo vykdomo investicinio')],
    'pasirinkimai': [
        ('apmokėjimas', [('// Jei atliekami naujos statybos', 'Sutarties kaina bus mokama dalimis pagal Darbų žiniaraštį', None),
                         ('// Jei atliekami remonto darbai', 'Sutarties kaina bus mokama dalimis pagal atliktus', None),
                         ('// Jei atliekami darbai trunka', 'Sutarties kaina bus sumokėta Rangovui', None)]),
        ('netesybos', [('//Jei darbai atliekami vienu etapu', 'Laiku neužbaigęs visų Sutartyje numatytų Darbų, Rangovas Užsakovui moka 0,04%', None),
                       ('arba', 'Laiku neužbaigęs visų Sutartyje numatytų Darbų, Rangovas Užsakovui moka šiuos', '4) Rangovui vėluojant'),
                       ('//Jei darbai atliekami etapais', 'Netesybos už laiku neperduotus', None)]),
        ('užtikrinimas', [('// įrašoma, kai atliekami nedidelės vertės', 'Sutarties bendrųjų sąlygų 8.7. punktas', None),
                          (['arba', '// Tuo atveju, jeigu užtikrinimo priemonės taikomos pirkimuose iki'], 'Sutarties įvykdymas užtikrinamas', 'Sutarties įvykdymo užtikrinimo suma'),
                          (['arba', '//Tuo atveju, jeigu užtikrinimo priemonės taikomos pirkimuose virš'], 'Sutarties įvykdymas užtikrinamas', 'Sutarties įvykdymo užtikrinimo suma')])],
    'salyginiai': [
        ('etapai', '//Jei Darbai atliekami etapais', [('Darbus Rangovas turi atlikti priede Nr.', None)]),
        ('grafikas', '// punktas įrašomas, jei Grafiką', [('Sutarties bendrųjų sąlygų 2.3.1. punkto', 'Grafiką Rangovas turi parengti')]),
        ('atjungimai', '// punktas papildomas, jei yra galimybė', [('Sutarties bendrųjų sąlygų 3.5.1. punktą', 'elektros oro linijų remontui'),
                                                                      ('[...];', None)]),   # antra dalis - papildomų terminų eilutė
        ('garantinis_užtikrinimas', '// įrašoma, kai atliekami nedidelės vertės', [('Sutarties bendrųjų sąlygų 8.9. punktas', None)], ['arba']),
        ('esminės_sąlygos', '// įrašomos Sutarties sąlygos, dėl kurių', [('Esminėmis yra laikomos šios Sutarties sąlygos:', None)]),
        ('kitos_nuostatos', '// pagal poreikį įrašomos kitos nuostatos', [('Vadovaujantis Sutarties bendrųjų sąlygų 3.1.12', None),
                                                                         ('Esant Sutarties bendrųjų sąlygų 4.2.5', None),
                                                                         ('Rangovas ir Užsakovas susitaria, kad Koordinatorius', None)])],
    'nurodymu_blokai': [('pildymo_sąlygos', '//Pildymo sąlygos:', 'Lentelė pildoma tik tuo atveju', 'Mokėtinos sumos stulpelis')],
    'neprivalomos': [('pratęsimas', 'Darbų atlikimo terminas Šalių raštišku susitarimu gali būti pratęstas', None),
                     ('užsakovo_įrenginiai', 'Darbų atlikimui Užsakovas pateikia šiuos Įrenginius', 'Nurodytus Įrenginius ir Medžiagas Užsakovas'),
                     ('demontuojami', 'Rangovas demontuotus tolimesniam naudojimui', None)],
    'priedu_skyriai': [('1.1 priedas', 'Statybos darbų etapai;')],
    'priedu_lenteles': [ETAPU_LENTELE],
    'kiti_priedai': (None, 'Kiti priedai (išvardijami prieš paskelbiant Pirkimą).')},
    'PPS_LT_SS': {
    'sritys': [('parašai', 'Tai patvirtindamos, Šalys pasirašė')],
    'zymejimas': 'pildoma',
    'zinomos': ['Užsakovo atstovas:', 'Projektuotojo atstovas:', 'Užsakovo atstovas, atsakingas už Sutarties ir jos pakeitimų viešinimą:', 'Užsakovo:',
                'Karlo Gustavo Emilio Manerheimo g. 8,', 'LT-05131 Vilnius', 'Tel. +370 707 02171', 'El. paštas: info@litgrid.eu',
                'PVM mokėtojo kodas LT100005748413', 'Projektuotojo:'],
    # naudotojo sprendimas 2026-10-11 (g): 3.1 p. „arba“ variantas perkeltas iš rangos sutarties („Darbai“, priedas „Projektavimo ir statybos
    # darbų etapai“, kurio šioje sutartyje nėra) - generatorius jo nesiūlo; klausimas LITGRID
    'nesiulomi': [('etapų_variantas', ['arba', '// Jei Darbai atliekami etapais'],
                   'variantas iš rangos sutarties: nurodo Darbus ir priedą „Projektavimo ir statybos darbų etapai“, kurio šios sutarties priedų sąraše nėra')],
    'vidiniai': [
        ('es_fondai', '[pasirinkti vieną] Paslaugas ketinama finansuoti', '',
         ['Paslaugas ketinama finansuoti Europos Sąjungos fondų (programų) lėšomis.', 'Paslaugos Europos Sąjungos fondų (programų) lėšomis nefinansuojamos.'], ''),
        ('užtikrinimas', '[Pasirinkti vieną] Projektuotojo sutartiniai įsipareigojimai', '',
         ['Projektuotojo sutartiniai įsipareigojimai užtikrinami banko garantijomis ar draudimo bendrovių laidavimo raštais pagal Sutarties bendrųjų sąlygų 7.5.1 ir 7.5.2 punktų reikalavimus.',
          'Iš Projektuotojo nereikalaujama pateikti banko garantijų pagal Sutarties bendrųjų sąlygų 7.5.1 ir 7.5.2 punktų reikalavimus.',
          'Projektuotojo sutartiniai įsipareigojimai užtikrinami banko garantijomis ar draudimo bendrovių laidavimo raštais pagal Sutarties bendrųjų sąlygų 7.5.1 punktą (Sutarties bendrųjų sąlygų 7.5.2 punktas netaikomas).'], ''),
        ('patikra', 'Sutarties vykdymo metu Sutarties bendrųjų sąlygų 9.1 punkte nurodyta patikra',
         'Sutarties vykdymo metu Sutarties bendrųjų sąlygų 9.1 punkte nurodyta patikra ', ['bus atliekama', 'nebus atliekama'], '.')],
    'nurodymai_skliaustuose': [('kitos_sąlygos', '[Galima įrašyti kitas papildomas sąlygas', '[Galima įrašyti'),
                               ('pareigų_sąrašas', '12 priedas. Pareigų sąrašas', '[pridedama, jei'),
                               ('kiti_priedai', '15 priedas. Kiti priedai', '[pagal poreikį')],
    # 2026-10-13 (patikra su paskelbtais projektais): projekto vykdymo priežiūra perkama ne visada - 3.8 p. („Punktas netaikomas.“),
    # jos kainos eilutė 4.1 p. („... - netaikoma.“) ir žodžiai 2.1 p. (fragmentai)
    'neprivalomos': [('investicinis_projektas', 'Ši Sutartis sudaryta įgyvendinant investicinį projektą', None),
                     ('priežiūra', 'Projektuotojas įsipareigoja teikti projekto vykdymo priežiūros paslaugas', None),
                     ('priežiūros_kaina', 'Projekto vykdymo priežiūros paslaugų kaina', None),
                     ('koordinatorius', 'Esant Sutarties bendrųjų sąlygų 4.2.10 punkte numatytoms sąlygoms', None),
                     ('koordinatoriaus_kandidatūra', 'Projektuotojas ir Užsakovas susitaria, kad Koordinatorius', None),
                     ('kitos_sąlygos', '[Galima įrašyti kitas papildomas sąlygas', None),
                     ('pareigų_sąrašas', '12 priedas. Pareigų sąrašas', None),
                     ('kiti_priedai', '15 priedas. Kiti priedai', None)],
    'fragmentai': [('priežiūra_dalyke', 'Projektuotojas šioje Sutartyje nurodytomis sąlygomis ir tvarka įsipareigoja Užsakovui suteikti Paslaugas',
                    ', projekto vykdymo priežiūros paslaugos')],
    'priedu_eilutes': r'^(\d+) priedas\. '},
    'PPS_LT_SS3': {'lenteliu_pasirinkimai': [('etapų_lentelė', [0, 1])]},
    # Darbų pirkimo-pardavimo SS (2026-10-11): pildomos vietos pažymėtos pilkai (ir laužtiniais skliaustais), nurodymai rengėjui - visa pastraipa
    # skliaustuose („[skyrius pasirenkamas, kai perkami Darbai vykdomi pagal atskirus užsakymus]“), trys išskleidžiami sąrašai.
    #   pazymetos_vietos - pažymėta atkarpa be skliaustų („elektroniniu paštu“, Rangovo „Lietuvos Respublikos įstatymus“, „Pareigos, vardas,
    #                 pavardė“) - irgi pildoma vieta
    #   priedu_sarasas - priedų sąrašas Word numeriais „1)“: (sritis, numerio išraiška)
    'DARBAI_LT_SS': {
    'sritys': [('priedų sąrašas', 'Sutarties priedai:'), ('parašai', 'Tai patvirtindamos, Šalys pasirašė')],
    'zymejimas': 'pildoma', 'pazymetos_vietos': True,
    # tikrinant parengtą dokumentą pastraipos su pildomomis vietomis lyginamos griežtai: nekintamas tekstas turi likti, keičiasi tik vietos
    # (3.1 p. - viena iš dviejų pradžių, pratęsimo sakinys - yra arba ne); be to 3.1 ir 4.4 punktai susiporuodavo su gretimais
    'grieztos_vietos': True,
    'salyginiai': [
        ('užsakymai', '[skyrius pasirenkamas, kai perkami Darbai vykdomi pagal atskirus užsakymus]',
         [('UŽSAKYMAI', 'Rangovui neįvykdžius Darbų per užsakyme nustatytą terminą')]),
        ('grafikas', '[3.2., 3.3., 3.4. punktai pasirenkami, kai perkami vienkartinio pobūdžio Darbai, vykdomi pagal Grafiką]',
         [('Darbai bus atliekami pagal Grafiką', 'Rangovui neįvykdžius Darbų per Sutartyje nustatytą terminą')]),
        ('fiksuota_kaina', '[pasirenkama, kai perkami vienkartinio pobūdžio Darbai, vykdomi pagal grafiką]',
         [('Sutarties 4.2. punkte nurodyta Sutarties kaina yra fiksuota suma', None)]),
        ('maksimali_kaina', '[pasirenkama, kai perkami Darbai vykdomi pagal atskirus užsakymus]',
         [('Sutarties 4.2. punkte nurodyta Sutarties kaina yra maksimali suma', None)])],
    # priedų sąrašo eilutė „Trišalės sutarties projektas“ (2026-10-12, S4): pridedama ne visada - generatorius ją palieka arba įrašo
    # „Trišalės sutarties projektas - netaikoma;“ (kitų priedų numeriai nesikeičia)
    'neprivalomos': [('trišalė', 'Trišalės sutarties projektas', None)],
    'kiti_priedai': ('priedų sąrašas', '[...].'),
    'priedu_sarasas': ('priedų sąrašas', r'^(\d+)\)$')}}
# Eksploatavimo darbų sutarties SS (2026-10-13; oro linijos, transformatorių pastotės, trasų valymas): pirmas puslapis (šalys, parašai),
# toliau - lentelė iš 19 eilučių: numeris (Word sąrašas) | pavadinimas ir nuoroda į bendrųjų sąlygų punktą | turinys.
#   eilutes_vieta - žemėlapio vieta yra lentelės eilutės numeris (pirmo stulpelio Word numeris); sąrašai langelio viduje („1.“, „1)“, „a.“)
#                 vietos nekeičia; sritis galioja iki eilutės galo (priedų sąrašas - 18 eilutėje, „Kitos sąlygos“ - vėl „19“)
#   sudarant_pasirinkimai - variantai, iš kurių pasirenka tiekėjas pasiūlyme (transformatorių pastočių SS „Pagrindiniai darbai“): sutarties
#                 projekte lieka visi su „arba“ - pildoma sudarant sutartį: (id, [variantų pradžios])
def _eks_ss(antraste, papildomai=None):
    b = {'sritys': [('parašai', 'Tai patvirtindamos, Šalys pasirašė'), ('', antraste), ('priedų sąrašas', 'Pasirašydamos Sutartį Šalys patvirtina')],
         'eilutes_vieta': True, 'zymejimas': 'pildoma', 'zinomos_be_vietu': True, 'pazymetos_vietos': True,
         # tikrinant parengtą dokumentą pastraipa su pildoma vieta lyginama pagal formą: nekintamas tekstas aplink vietą turi likti
         'grieztos_vietos': True,
         'priedu_sarasas': ('priedų sąrašas', r'^(\d+)\)$')}
    b.update(papildomai or {})
    return b


# S4 (2026-10-13): eilutės, kurių turinys taikomas tik tam tikru atveju (bendrosios sąlygos: 2.1.5 p. „sąrašas nurodomas“, 8.2.2 p. „jei ...
# nenurodyti kitokie garantiniai terminai“, 8.7.1 p. „Jei Sutarties specialiosiose sąlygose nurodyta ...“) - `neprivalomos`: netaikomoje
# eilutėje generatorius įrašo tą patį žodį, kurį LITGRID įrašė trasų valymo formoje („Nėra“ - 10 ir 15 eil., „Netaikoma“ - 12 eil.)
_EKS_UZT = ('užtikrinimas', 'Iki Sutarties pasirašymo Rangovas Užsakovui pateikė Sutarties įvykdymo užtikrinimą', 'Sutarties vykdymo užtikrinimo dydis')
_EKS_DOK = ('dokumentai', '[Nurodomas preliminarus Sutarčiai įvykdyti reikalingų leidimų', None)
_EKS_GAR = ('garantiniai', '[nurodomi garantiniai terminai, kurie skiriasi nuo', None)
BLOKAI.update({
    'EKSOL_LT_SS': _eks_ss('110-400 kV ELEKTROS PERDAVIMO ORO LINIJŲ', {
        'neprivalomos': [_EKS_DOK, ('sandėliai', 'Montuojama Užsakovo [įrašoma sandėliuojama įranga ir Medžiagos]', None), _EKS_GAR, _EKS_UZT]}),
    'EKSTP_LT_SS': _eks_ss('110-400 kV TRANSFORMATORIŲ PASTOČIŲ', {
        'nurodymai_skliaustuose': [('pagrindiniai_darbai', 'Darbai, kuriuos turės atlikti pats Rangovas', '[Rangovas Pirkimo metu')],
        'sudarant_pasirinkimai': [('pagrindiniai_darbai', ['Pirminių įrenginių remontas ir techninė priežiūra', 'RAA planinės techninės priežiūros'])],
        'neprivalomos': [_EKS_DOK, ('sandėliai', 'Montuojama Užsakovo įranga ir medžiagos (metalo konstrukcijos', '[įrašoma]'), _EKS_GAR, _EKS_UZT]}),
    'EKSTV_LT_SS': _eks_ss('110-400 kV ORO IR KABELIŲ ELEKTROS PERDAVIMO LINIJŲ', {'neprivalomos': [_EKS_UZT]})})
BLOKAI.update(BLOKAI_AG)
# Tušti laukai: ką pildo generatorius, ko - niekas iki sutarties sudarymo
LAUKAI_GENERATORIUS = re.compile(r"^(Sutarties pavadinimas|Title of the Contract|3\.2\.|\d+\.\d+\. (Priedas Nr\.|Annex))")
# Valdiklių atsakymai - sutarčių plano 3.4 lentelė (naudotojo sprendimai 2026-10-07): (vietos pradžia | None, elementų požymis) -> šaltinis
ATSAKYMAI = [
    (None, r'projekto Nr\.', 'klausimas', 'ES lėšomis finansuojamas projektas (3.3)'),
    (None, r'įsipareigoja (pristatyti|suteikti) nuo', 'seka:5.1', 'variantas pagal kainodarą: fiksuota kaina - nuo įsigaliojimo, įkainiai užsakymais - nuo užsakymo'),
    ('4.1', r'^punktas netaikomas\.\|mėnesių', 'klausimas', 'bendras paslaugų teikimo terminas (vienetas)'),
    ('4.1', r'mėnes', 'klausimas', 'pristatymo / suteikimo terminas (skaičius ir vienetas)'),
    (None, r'kainodara\.$|kainodara\.\|', 'klausimas', 'kainodara (5.1)'),
    (None, r'Pradinės Sutarties vertė (yra )?lygi', 'seka:5.1', 'pradinės sutarties vertės apibrėžimas pagal kainodarą'),
    (None, r'dėl kainų lygio pokyčio', 'standartas', 'kainų peržiūra: taikoma, kai sutarties trukmė > 6 mėn. (pirkimo kortelė), kitaip - netaikoma'),
    ('5.4', r'Punktas taikomas\.', 'seka:5.1', 'kiekio (apimties) keitimas pagal kainodarą'),
    (None, r'vieną kartą per kalendorinį mėnesį', 'seka:5.1', 'apmokėjimo sąlygos pagal kainodarą'),
    (None, r'Maksimali avanso suma', 'standartas', 'avansas: „Punktas netaikomas.“'),
    (None, r'Avanso užtikrinimo dydis', 'seka:5.6', 'seka 5.6 avanso atsakymą'),
    (None, r'privalo pašalinti trūkumus', 'standartas', 'garantinė priežiūra: trūkumai per TS terminą, ne ilgiau 10 dienų'),
    (None, r'subtiekėjai ir \(ar\) specialistai', 'klausimas', 'subtiekėjai - iš laimėjusio pasiūlymo, rengiant pasirašyti'),
    (None, r'netesybos; pirmo pareikalavimo', 'sps:uztikrinimas', 'užtikrinimo dydis SPS: yra - garantija ir 8.3 taikomas, nėra - tik netesybos'),
    ('8.3', r'Punktas taikomas:', 'sps:uztikrinimas', 'užtikrinimo pateikimas - kaip 8.1'),
    (None, r'1000 \(vienas tūkstantis\)', 'sps:kriterijus', 'kokybiniai kriterijai: kaina ar sąnaudos - netaikoma; kokybės santykis - pagal laimėjusį pasiūlymą'),
    (None, r'\{\.\.\.\} Eur', 'standartas', 'bauda dėl Pirkėjo simbolių ir intelektinės nuosavybės: „Netaikoma.“'),
    (None, r'100 \(vienas šimtas\)', 'seka:14.4', 'seka 14.4 sutikimo atsakymą'),
    (None, r'laikoma sudaryta', 'seka:8.3+3.3', 'užtikrinimas - 2 variantas, ES lėšos - 3, kitaip - 1 (valdybos pritarimas - tik klausus)'),
    (None, r'6 \(šeši\) mėnesiai', 'kortele:trukme', 'sutarties trukmė iš pirkimo kortelės: 6 / 12 / 24 / 36 mėn., kitaip „iki [...]“'),
    ('14.3', r'Punktas taikomas:', 'sps:nacsaugumas', 'nacionalinis saugumas - SPS 1 žingsnio atsakymas'),
    ('14.4', r'Punktas taikomas:', 'klausimas', 'darbas veikiančiuose elektros perdavimo tinklo objektuose (kartu su sutarties parinkimo klausimais)'),
    (None, r'^tekstas$', 'klausimas', 'pirkimo dokumentų adresas CVP IS'),
]
# Šeimos savi valdiklių atsakymai (tikrinami prieš ATSAKYMAI)
# AB „Amber Grid“ statybos rangos SS (2026-11-06, atkurta forma - amber-sutartys.py): visos vietos - Word valdikliai
ATSAKYMAI_AG = [
    ('', r'^tekstas$', 'generatorius', 'įžanga: Užsakovas ir pirkimo pavadinimas su numeriu - automatiškai, atstovai ir Rangovo duomenys - sudarant sutartį'),
    ('', r'skelbiamos apklausos', '1 žingsnis', 'pirkimo būdas (1 žingsnis)'),
    ('', r'mažos vertės pirkimas', '1 žingsnis', 'pirkimo rūšis pagal būdą (1 žingsnis)'),
    ('1', r'^tekstas$', 'klausimas', 'Objekto pavadinimas ar apibūdinimas'),
    ('1', r'naujos statybos', 'klausimas', 'statybos darbų rūšis'),
    ('1', r'ypatingojo', 'klausimas', 'statinio kategorija'),
    ('1', r'projektą', 'klausimas', 'Rangovo rengiamo projekto rūšis'),
    ('1', r'^taip\|ne$', 'klausimas', 'Koordinatoriaus ir Projekto vykdymo priežiūros paslaugos'),
    ('2.1', r'kainodara', 'klausimas', 'Sutarties kainos apskaičiavimo būdas'),
    ('2.2', r'^taikoma\|netaikoma$', 'klausimas', 'kainos peržiūra'),
    ('2.2.1', r'sąnaudų', 'klausimas', 'kainų indeksas'),
    ('2.2.2', r'^tekstas$', 'sudarant', 'indekso reikšmė ir data Sutarties sudarymo dieną'),
    ('2.3.1.2', r'Pradinės Sutarties vertė', 'klausimas', 'pradinės Sutarties vertės apskaičiavimas'),
    ('2.4.1', r'^1\|5\|', 'klausimas', 'apmokėjimo terminas dienomis'),
    ('2.5', r'^5\|10\|15$', 'klausimas', 'Darbų apimties ir Projekto sprendinių keitimo riba procentais'),
    ('3.1.1', r'^Taikoma\. Rangovas privalo pateikti', 'klausimas', 'Darbų vykdymo grafikas ir jo pateikimo terminas dienomis'),
    ('3.1.2', r'taikoma', 'klausimas', 'atsakomybė už vėlavimą pateikti Grafiką'),
    ('3.2.1', r'^1\|2\|3\|', 'klausimas', 'galutinis Darbų atlikimo terminas mėnesiais'),
    ('3.4.10', r'^tekstas$', 'klausimas', 'kiti dokumentai prieš Galutinį perdavimo aktą'),
    ('3.6', r'.', 'klausimas', 'kiti Darbų vykdymo reikalavimai (žurnalas, Planas, statybvietės kontrolė, BIM, techninė priežiūra, informavimas)'),
    ('3.7.1', r'taikoma', 'klausimas', 'delspinigiai už tarpinių terminų vėlavimą'),
    ('4.1', r'.', 'klausimas', 'Rangovo civilinės atsakomybės savanoriškasis draudimas ir jo suma'),
    ('5', r'.', 'klausimas', 'Sutarties, garantinių įsipareigojimų ir avanso užtikrinimas'),
    ('6.1', r'numatyta', 'klausimas', 'tiesioginis atsiskaitymas su subtiekėjais (siūloma pagal SPS)'),
    ('7.1', r'netaikomos', 'klausimas', 'papildomos Sutarties įsigaliojimo sąlygos'),
    ('7.2', r'dviem', 'klausimas', 'egzempliorių skaičius'),
    ('7.2', r'lietuvių', '1 žingsnis', 'Sutarties kalba (1 žingsnis)'),
    ('9.1', r'^tekstas$', 'klausimas', 'kitos Sutarties nuostatos'),
    ('10.1', r'^tekstas$', 'sudarant', 'CVP IS pirkimo adresas (paskelbus pirkimą)'),
    ('11', r'^tekstas$', 'sudarant', 'už viešinimą atsakingas asmuo, padalinys ir adresas - sudarant sutartį')]
ATSAKYMAI_SEIMOS = {'PROJEKTAVIMO_STATYBOS': [
    (None, r'^tekstas$', 'sudarant', 'Rangovo registracijos valstybė („[Lietuvos] Respublikos“) - iš pasiūlymo, sudarant sutartį')],
                    'STATYBOS_RANGOS': [
    (None, r'^tekstas$', 'sudarant', 'Rangovo registracijos valstybė („[Lietuvos] Respublikos“) - iš pasiūlymo, sudarant sutartį')],
                    'PROJEKTAVIMO_PASLAUGOS': [
    (None, r'^tekstas$', 'sudarant', 'Projektuotojo registracijos valstybė („[Lietuvos] Respublikos“) - iš pasiūlymo, sudarant sutartį')],
                    'AG_STATYBOS_RANGOS': ATSAKYMAI_AG,
                    'DARBAI_MAZOJI': [
    ('1.2', r'Atliktų darbų aktą', 'klausimas', 'darbų priėmimo dokumentas: vienas Atliktų darbų aktas arba paskutinis (kai aktų keli)'),
    ('4.1', r'fiksuotas įkainis', 'klausimas', 'kainos apskaičiavimo būdas (4.1)'),
    ('6.3', r'netaikoma', 'klausimas', 'sutarties įvykdymo užtikrinimas (6.3) - siūloma pagal SPS')],
                    'EKSPLOATAVIMO': [
    (None, r'^tekstas$', 'sudarant', 'Rangovo registracijos valstybė („pagal [Lietuvos] įstatymus įsteigta“) - iš pasiūlymo, sudarant sutartį')]}


def atkarpos(p):
    """Pastraipos runai be valdiklių -> [(spalva, paryškinimas, tekstas)] (tik su tekstu)."""
    out = []
    for rm in RUN.finditer(SDT.sub('', p)):
        r = rm.group(0)
        t = tekstas(r)
        if not t:
            continue
        c = re.search(r'<w:color w:val="([0-9A-Fa-f]{6})"', r)
        h = re.search(r'<w:highlight w:val="(\w+)"', r)
        out.append(((c.group(1).upper() if c and c.group(1).upper() != '000000' else ''), h.group(1) if h else '', t))
    return out


def skliaustai(t):
    """Skliaustų atkarpos [(pradžia, pabaiga)] aukščiausiame lygyje; neuždaryta - iki galo (tęsiasi kitoje pastraipoje)."""
    out, gylis, st = [], 0, None
    for i, ch in enumerate(t):
        if ch == '(':
            if gylis == 0:
                st = i
            gylis += 1
        elif ch == ')' and gylis:
            gylis -= 1
            if gylis == 0:
                out.append((st, i + 1))
    if gylis:
        out.append((st, len(t)))
    return out, gylis > 0


def valdiklis(s):
    pr = re.search(r'<w:sdtPr>.*?</w:sdtPr>', s, re.S).group(0)
    k = re.search(r'<w:(dropDownList|comboBox|text|richText|date|checkbox|docPartObj)\b', pr)  # be tipo elemento - teksto valdiklis
    el = [{'tekstas': html.unescape(d), 'reiksme': html.unescape(v)}
          for d, v in re.findall(r'<w:listItem w:displayText="([^"]*)" w:value="([^"]*)"\s*/>', pr)]
    turinys = re.search(r'<w:sdtContent>(.*)</w:sdtContent>', s, re.S).group(1)
    lygis = 'langelis' if '<w:tc>' in turinys else ('blokas' if re.search(r'<w:p[ >/]', turinys) else 'eilute')
    return {'rusis': k.group(1) if k else 'tekstas', 'lygis': lygis, 'nepasirinktas': '<w:showingPlcHdr/>' in pr, 'elementai': el,
            'zyma': (re.search(r'<w:tag w:val="([^"]*)"', pr) or [None, None])[1]}


def zemelapis(kodas, b, seima, kalba, tipas, lt_laukai=None):
    x = zipfile.ZipFile(io.BytesIO(b)).read('word/document.xml').decode('utf-8')
    # langeliai: (pradžia, pabaiga, lentelė, eilutė, stulpelis)
    langeliai = langeliu_sarasas(x)
    def kur(pos):
        r = None
        for a, z, ti, ri, ci in langeliai:   # įdėtinės lentelės langelis - vėliau prasidedantis, todėl paskutinis tinkamas
            if a <= pos < z:
                r = (ti, ri, ci)
            elif a > pos:
                break
        return r
    pars = pastraipu_sarasas(x)
    sdts = [(m.start(), m.end(), m.group(0)) for m in SDT.finditer(x)]
    lten = kalba == 'LTEN'
    Z = {'sablonas': 'templates/sutartys/%s.docx' % kodas, 'seima': seima, 'kalba': kalba, 'tipas': tipas,
         'valdikliai': [], 'pildomos': [], 'nurodymai': [], 'alternatyvos': [], 'trynimo_nurodymai': [], 'salygos': [],
         'laukai': [], 'organizacija': [], 'taikymo_salygos': [], 'linijos': [], 'paryskinimai': [], 'pritaikomos_nuostatos': [], 'keiciamos_reiksmes': [],
         'bs_nuorodos': [], 'salyginiai': [], 'nurodymu_blokai': [], 'di_juodrasciai': [], 'neatpazinta': [], 'pastraipos': []}
    B0 = BLOKAI.get(kodas, {})
    for raktas in ('vidiniai', 'nesiulomi'):   # tik šablonams, kuriuose tokių vietų yra (kitų žemėlapiai nesikeičia)
        if B0.get(raktas):
            Z[raktas] = []
    skl_nurodymai = [(pr, nuo) for _, pr, nuo in B0.get('nurodymai_skliaustuose', [])]
    pild_kodo = PILDOMA_KODO.get(kodas)
    nur_pastr = NURODYMO_PASTRAIPA.get(kodas)
    wn = word_numeriai(zipfile.ZipFile(io.BytesIO(b))) if seima in WORD_SEIMOS else None
    sritys, sritis_v = list(BLOKAI.get(kodas, {}).get('sritys', [])), ''
    eil_vieta = bool(B0.get('eilutes_vieta'))
    dvigubi, pasirinkti = [], []
    vieta, pastr_info = '', []
    atviras = False  # skliaustas, atidarytas ankstesnėje to paties langelio pastraipoje
    ankst_l = None
    vald_par = {i for i, (pos, p) in enumerate(pars) if any(a <= pos < z for a, z, _ in sdts)}
    for i, (pos, p) in enumerate(pars):
        t = tekstas(SDT.sub('', p))
        l = kur(pos)
        if i in vald_par:
            # pastraipa valdiklio viduje (blokinis ar langelio valdiklis) - jos tekstas yra valdiklio vietos rezervas
            pastr_info.append({'i': i, 'vieta': vieta, 'stulpelis': ('EN' if (lten and l is not None and l[2] == 1) else 'LT') if lten else None,
                               'langelis': l, 'valdiklyje': True})
            Z['pastraipos'].append(re.sub(r'\s+', ' ', t).strip())
            continue
        en = lten and l is not None and l[2] == 1
        if eil_vieta and l is not None and l[2] == 0:
            # nauja lentelės eilutė: numeris - pirmame stulpelyje (tekstu arba Word sąrašo), sritis baigiasi
            mnr = re.fullmatch(r'(\d+)\.', (wn[i] if wn and wn[i] else t.strip()) or '')
            if mnr:
                sritis_v = ''; vieta = mnr.group(1)
        if sritys and re.sub(r'\s+', ' ', t).strip().startswith(sritys[0][1]):
            sritis_v = sritys.pop(0)[0]; vieta = sritis_v
        if not en and not eil_vieta:
            m = NR.match(t)
            if m:
                vieta = m.group(1)
            elif wn and wn[i] and re.fullmatch(r'\d+(\.\d+)*\.?', wn[i]):
                vieta = (sritis_v + ' ' if sritis_v else '') + wn[i].rstrip('.')
        if l != ankst_l:
            atviras = False
        ankst_l = l
        ts = re.sub(r'\s+', ' ', t).strip()
        pastr_info.append({'i': i, 'vieta': vieta, 'stulpelis': ('EN' if en else 'LT') if lten else None, 'langelis': l})
        Z['pastraipos'].append(ts)
        tl = ts.lower()
        padengta = []  # (pradžia, pabaiga) atkarpos t, kurias paaiškina taisyklės
        if ts in B0.get('rengejo_pastabos', ()):
            # G-Procure pastaba rengėjui (AB „Amber Grid“ atkurta forma): nurodymas, kurį žmogus ištrina Word programoje
            Z['nurodymai'].append({'i': i, 'vieta': vieta, 'tekstas': ts, 'id': 'atkurta', 'zyme': 'pastaba'}); padengta.append((0, len(t)))
        elif tl in TRYNIMAS:
            Z['trynimo_nurodymai'].append({'i': i, 'vieta': vieta}); padengta.append((0, len(t)))
        elif tl in ARBA:
            padengta.append((0, len(t)))
        elif tl in SALYGA:
            Z['salygos'].append({'i': i, 'vieta': vieta}); padengta.append((0, len(t)))
        elif tl in NETAIKOMA:
            padengta.append((0, len(t)))
        dvig = bool(DVIGUBAS.match(t)) or bool(nur_pastr and nur_pastr.match(t))
        if dvig:
            dvigubi.append(i); padengta.append((0, len(t)))
        elif tl in PASIRINKTI:
            pasirinkti.append(i); padengta.append((0, len(t)))
        if ts in ORG:
            Z['organizacija'].append({'i': i, 'vieta': vieta, 'laukas': ORG[ts]}); padengta.append((0, len(t)))
        elif ts and not dvig:
            uz = []   # rekvizitai sakinio viduje: ilgiausias pirmas, persidengiantys nesiskaito
            for k in sorted(ORG_DALYS, key=len, reverse=True):
                for m in re.finditer(re.escape(k), t):
                    if not any(a < m.end() and m.start() < z for a, z, _ in uz):
                        uz.append((m.start(), m.end(), k))
            for a, z, k in sorted(uz):
                Z['organizacija'].append({'i': i, 'vieta': vieta, 'laukas': ORG_DALYS[k], 'tekstas': k}); padengta.append((a, z))
        pild = [] if re.fullmatch(r'_{5,}', ts) or dvig else [m for m in PILDOMA.finditer(t)]
        if pild_kodo and not dvig:
            pild = sorted(pild + [m for m in pild_kodo.finditer(t)], key=lambda m: m.start())
        for m in pild:
            Z['pildomos'].append({'i': i, 'vieta': vieta, 'tekstas': m.group(0)}); padengta.append(m.span())
        # nurodymas rengėjui laužtiniuose skliaustuose (BLOKAI nurodymai_skliaustuose) - ne pildoma vieta; gali būti ilgesnis už LAUZTINIAI ribą
        skl = None
        for pr, nuo in skl_nurodymai:
            if ts.startswith(pr):
                a = t.find(nuo); z = t.find(']', a) + 1 if a >= 0 else 0
                if a < 0 or z <= a:
                    raise SystemExit('%s: nurodymas skliaustuose nerastas: %s' % (kodas, nuo))
                skl = (a, z)
                Z['nurodymai'].append({'i': i, 'vieta': vieta, 'tekstas': t[a:z], 'id': next(b for b, p2, _ in B0['nurodymai_skliaustuose'] if p2 == pr), 'zyme': '[]'})
                padengta.append(skl)
        for m in ([] if dvig else LAUZTINIAI.finditer(t)):
            if any(q.start() <= m.start() and m.end() <= q.end() for q in pild) or ISVARDIJIMAS.match(m.group(0)):
                continue
            if (skl and skl[0] <= m.start() < skl[1]) or re.fullmatch(r'\[pasirinkti vieną\]', m.group(0), re.I):
                continue   # „[pasirinkti vieną]“ - pasirinkimo pastraipos viduje žyma (BLOKAI vidiniai; be bloko - neatpažinta, žr. žemiau)
            if BS_NUORODA.match(m.group(0)):
                Z['bs_nuorodos'].append({'i': i, 'vieta': vieta, 'tekstas': m.group(0)}); continue
            Z['pildomos'].append({'i': i, 'vieta': vieta, 'tekstas': m.group(0), 'etikete': m.group(0)[1:-1].strip()}); padengta.append(m.span())
        if B0.get('pazymetos_vietos') and not dvig:
            # pažymėta atkarpa (gretimos pažymėtos atkarpos - viena), kurioje nėra jau rastos vietos, - pildoma vieta
            pz_sp, pos_h, cur = [], 0, None
            for _, pz, seg in atkarpos(p):
                a, z = pos_h, pos_h + len(seg); pos_h = z
                if pz:
                    cur = (cur[0], z) if cur else (a, z)
                elif seg and cur:
                    pz_sp.append(cur); cur = None
            if cur:
                pz_sp.append(cur)
            if pos_h == len(t):   # atkarpų tekstas sutampa su pastraipos tekstu (be valdiklių)
                for a, z in pz_sp:
                    a2, z2 = a + len(t[a:z]) - len(t[a:z].lstrip()), z - (len(t[a:z]) - len(t[a:z].rstrip()))
                    if a2 < z2 and not any(pa < z2 and a2 < pb for pa, pb in padengta):
                        Z['pildomos'].append({'i': i, 'vieta': vieta, 'tekstas': t[a2:z2], 'pazymeta': True}); padengta.append((a2, z2))
        sk, liko = skliaustai(t)
        if atviras:
            uz = t.find(')')
            sk.insert(0, (0, uz + 1 if uz >= 0 else len(t)))
            Z['nurodymai'].append({'i': i, 'vieta': vieta, 'tekstas': t[:uz + 1 if uz >= 0 else len(t)].strip(), 'tesinys': True})
            padengta.append(sk[0])
            atviras = uz < 0
        if re.fullmatch(r'_{5,}', ts):
            Z['linijos'].append({'i': i, 'vieta': vieta}); padengta.append((0, len(t)))
        for a, z in (sk[1:] if Z['nurodymai'] and Z['nurodymai'][-1].get('tesinys') and Z['nurodymai'][-1]['i'] == i else sk):
            if TAIKYMO_SALYGA.match(t[a:z]) and ANTRASTE.match(ts):
                Z['taikymo_salygos'].append({'i': i, 'vieta': vieta, 'tekstas': t[a:z]}); padengta.append((a, z))
                continue
            if NURODYMAS.match(t[a:z]):
                Z['nurodymai'].append({'i': i, 'vieta': vieta, 'tekstas': t[a:z]}); padengta.append((a, z))
                if z == len(t) and liko:
                    atviras = True
        # spalvotos ir pažymėtos atkarpos
        pos_t = 0
        for spalva, pz, seg in atkarpos(p):
            a, z = pos_t, pos_t + len(seg)
            pos_t = z
            if not seg.strip():
                continue
            if pz:
                if pz == 'yellow' and en:
                    Z['di_juodrasciai'].append({'i': i, 'vieta': vieta, 'tekstas': seg.strip()})
                else:
                    Z['paryskinimai'].append({'i': i, 'vieta': vieta, 'spalva': pz, 'tekstas': seg.strip()})
            if not spalva:
                continue
            ok = any(pa <= a + len(seg) - len(seg.lstrip()) and z - (len(seg) - len(seg.rstrip())) <= pz2 for pa, pz2 in padengta)
            if ok:
                continue
            if spalva in SPALVA_MELYNA | SPALVA_NUORODA and re.fullmatch(r'[\d\s.,]+', seg):
                Z['keiciamos_reiksmes'].append({'i': i, 'vieta': vieta, 'tekstas': seg.strip(), 'spalva': spalva}); continue
            if re.fullmatch(r'[\d\s.,]+', seg) and spalva not in SPALVA_RAUDONA:
                Z['keiciamos_reiksmes'].append({'i': i, 'vieta': vieta, 'tekstas': seg.strip(), 'spalva': spalva}); continue
            if spalva in SPALVA_MELYNA | SPALVA_NUORODA:
                # VPT formos legenda: mėlynas tekstas - nuostata, kurią pirkėjas gali tikslinti ar papildyti
                Z['pritaikomos_nuostatos'].append({'i': i, 'vieta': vieta, 'tekstas': seg.strip()[:160], 'spalva': spalva}); continue
            Z['neatpazinta'].append({'i': i, 'vieta': vieta, 'tekstas': seg.strip()[:160], 'spalva': spalva})
        # pastraipos ženklo paryškinimas
        ppr = re.match(r'<w:p\b[^>]*>\s*(<w:pPr>.*?</w:pPr>)?', p, re.S)
        if ppr and ppr.group(1) and '<w:highlight ' in ppr.group(1):
            Z['paryskinimai'].append({'i': i, 'vieta': vieta, 'spalva': re.search(r'<w:highlight w:val="(\w+)"', ppr.group(1)).group(1),
                                      'tekstas': '', 'pastraipos_zenklas': True})
    # alternatyvos: langelis su „arba“ / „or“ skyrikliais
    pagal_langeli = {}
    for inf, ts in zip(pastr_info, Z['pastraipos']):
        if inf['langelis'] is not None:
            pagal_langeli.setdefault(inf['langelis'], []).append((inf['i'], ts))
    for lg, ps in ([] if kodas in BLOKAI else pagal_langeli.items()):
        sk = [i for i, ts in ps if ts.lower() in ARBA]
        if not sk and any(ts.lower() in NETAIKOMA for _, ts in ps):
            # „Netaikoma / Jei punktas taikomas: ...“ (paslaugų 10.1, 10.2) - alternatyva be „arba“, skyriklis - sąlyga
            sk = [i for i, ts in ps if ts.lower() in SALYGA]
        if not sk:
            continue
        variantai, cur = [], []
        for i, ts in ps:
            if i in sk:
                variantai.append(cur); cur = []
            elif ts:
                cur.append(i)
        variantai.append(cur)
        pradzios = [NR.match(Z['pastraipos'][v[0]]).group(1) for v in variantai if v and NR.match(Z['pastraipos'][v[0]])]
        alt = {'vieta': pastr_info[ps[0][0]]['vieta'], 'stulpelis': pastr_info[ps[0][0]]['stulpelis'], 'skyrikliai': sk, 'variantai': variantai}
        if len(pradzios) != len(set(pradzios)):
            alt['pastaba'] = 'keli variantai prasideda tuo pačiu punktu - alternatyva gali būti sudėtinė (išsprendžiama S4)'
        Z['alternatyvos'].append(alt)
        if any(not v for v in variantai):
            Z['neatpazinta'].append({'i': sk[0], 'vieta': pastr_info[sk[0]]['vieta'], 'tekstas': 'tuščias alternatyvos variantas', 'spalva': ''})
    # „Turi būti pasirinkta:“ - langelio eilutės yra variantai (projektavimo ir statybos rangos SS derinimo terminai)
    PS = Z['pastraipos']
    for k in pasirinkti:
        lg = pastr_info[k]['langelis']
        var = []
        for q in range(k + 1, len(PS)):
            if pastr_info[q]['langelis'] != lg:
                break
            if PS[q]:
                var.append([q])
        eil = lg and [inf['i'] for inf in pastr_info if inf['langelis'] and inf['langelis'][0] == lg[0] and inf['langelis'][1] <= lg[1]
                      and inf['langelis'][2] == 0 and PS[inf['i']]]
        Z['alternatyvos'].append({'vieta': pastr_info[k]['vieta'], 'stulpelis': None, 'skyrikliai': [k], 'variantai': var,
                                  'eilute': ' / '.join(x for x in ((PS[eil[-1]] if eil else ''), next((PS[inf['i']] for inf in pastr_info
                                            if inf['langelis'] == (lg[0], lg[1], 1) and PS[inf['i']]), '')) if x)})
        if len(var) < 2:
            Z['neatpazinta'].append({'i': k, 'vieta': pastr_info[k]['vieta'], 'tekstas': '„Turi būti pasirinkta:“ be variantų', 'spalva': ''})
    # „//“ nurodymų ir „arba“ blokai (BLOKAI)
    naudoti = set()
    def rask(pr, nuo):
        for q in range(nuo, len(PS)):
            if q not in naudoti and ((PS[q] == pr) if pr.lower() in ARBA else PS[q].startswith(pr)):
                return q
        raise SystemExit('%s: bloko pastraipa nerasta: %s' % (kodas, pr))
    sritis = lambda a, z: [q for q in range(a, z + 1) if PS[q]]
    B = BLOKAI.get(kodas, {})
    for bid, pr, *kartu in B.get('irasyti', []):
        q = rask(pr, 0); naudoti.add(q)
        irasas = {'i': q, 'vieta': pastr_info[q]['vieta'], 'tekstas': PS[q], 'id': bid, 'zyme': '//'}
        if kartu:   # kartu su nurodymu šalinamos pastraipos (statybos rangos SS: „arba“ ir antras to paties punkto nurodymas) - iškart po jo
            ks, nuo = [], q + 1
            for kp in kartu[0]:
                kq = rask(kp, nuo); ks.append(kq); naudoti.add(kq); nuo = kq + 1
            if [x for x in range(q + 1, ks[-1] + 1) if PS[x]] != ks:
                raise SystemExit('%s: nurodymo „%s“ papildomos pastraipos ne iš eilės po jo' % (kodas, bid))
            irasas['kartu'] = ks
        Z['nurodymai'].append(irasas)
    for bid, dalys in B.get('pasirinkimai', []):
        sky, var, nuo = [], [], 0
        for j, (s_pr, v_pr, v_iki) in enumerate(dalys):
            for sp1 in ([s_pr] if isinstance(s_pr, str) else s_pr):   # skyriklis - viena pastraipa arba kelios iš eilės („arba“ ir „//“)
                sq = rask(sp1, nuo); naudoti.add(sq); sky.append(sq); nuo = sq + 1
            a = rask(v_pr, sq + 1); z = rask(v_iki, a) if v_iki else a
            var.append(sritis(a, z)); naudoti.update(var[-1]); nuo = z + 1
        Z['alternatyvos'].append({'vieta': pastr_info[var[0][0]]['vieta'], 'stulpelis': None, 'skyrikliai': sky, 'variantai': var, 'id': bid})
    for bid, pradzios in B.get('sudarant_pasirinkimai', []):
        sky, var, nuo = [], [], 0
        for j, v_pr in enumerate(pradzios):
            if j:
                sq = rask('arba', nuo); naudoti.add(sq); sky.append(sq); nuo = sq + 1
            a = rask(v_pr, nuo); var.append([a]); naudoti.add(a); nuo = a + 1
        if [x for x in range(var[0][0], var[-1][0] + 1) if PS[x]] != sorted(sky + [v[0] for v in var]):
            raise SystemExit('%s: pasirinkimo „%s“ variantai ne iš eilės' % (kodas, bid))
        Z['alternatyvos'].append({'vieta': pastr_info[var[0][0]]['vieta'], 'stulpelis': None, 'skyrikliai': sky, 'variantai': var, 'id': bid,
                                  'pildo': 'sudarant'})
    for bid, galva, dalys, *kartu in B.get('salyginiai', []):
        h = rask(galva, 0); naudoti.add(h)
        ds, nuo = [], h + 1
        for v_pr, v_iki in dalys:
            a = rask(v_pr, nuo); z = rask(v_iki, a) if v_iki else a
            ds.append(sritis(a, z)); naudoti.update(ds[-1]); nuo = z + 1
        irasas = {'id': bid, 'vieta': pastr_info[ds[0][0]]['vieta'], 'i': h, 'tekstas': PS[h], 'dalys': ds}
        if kartu:   # po punkto - visada šalinamos pastraipos (statybos rangos SS: „arba“ be antro varianto)
            ks = []
            for kp in kartu[0]:
                kq = rask(kp, nuo); ks.append(kq); naudoti.add(kq); nuo = kq + 1
            if [x for x in range(max(ds[-1]) + 1, ks[-1] + 1) if PS[x]] != ks:
                raise SystemExit('%s: dalies „%s“ papildomos pastraipos ne iš eilės po jos' % (kodas, bid))
            irasas['kartu'] = ks
        Z['salyginiai'].append(irasas)
    for bid, galva, v_pr, v_iki in B.get('nurodymu_blokai', []):
        h = rask(galva, 0); a = rask(v_pr, h + 1); z = rask(v_iki, a)
        Z['nurodymu_blokai'].append({'id': bid, 'vieta': pastr_info[h]['vieta'], 'i': h, 'apima': sritis(h + 1, z)})
        naudoti.update([h] + sritis(h + 1, z))
    for bid, v_pr, v_iki in B.get('neprivalomos', []):
        a = next((q for q in range(len(PS)) if PS[q].startswith(v_pr)), None)
        z = a if (a is None or not v_iki) else next((q for q in range(a, len(PS)) if PS[q].startswith(v_iki)), None)
        if a is None or z is None:
            raise SystemExit('%s: neprivalomos vietos „%s“ pastraipa nerasta' % (kodas, bid))
        Z.setdefault('neprivalomos', []).append({'id': bid, 'vieta': pastr_info[a]['vieta'], 'pastraipos': sritis(a, z)})
    for bid, pradzios, priezastis in B.get('nesiulomi', []):
        qs, nuo = [], 0
        for pr in pradzios:
            q = rask(pr, nuo); qs.append(q); naudoti.add(q); nuo = q + 1
        if qs != list(range(qs[0], qs[0] + len(qs))):
            raise SystemExit('%s: nesiūlomo varianto „%s“ pastraipos ne iš eilės' % (kodas, bid))
        Z['nesiulomi'].append({'id': bid, 'vieta': pastr_info[qs[0]]['vieta'], 'pastraipos': qs, 'priezastis': priezastis})
    if B.get('kiti_priedai'):
        sv, pr = B['kiti_priedai']
        qs = [q for q, tq in enumerate(PS) if tq == pr and (sv is None or pastr_info[q]['vieta'] == sv)]
        if len(qs) != 1:
            raise SystemExit('%s: kitų priedų eilutė „%s“ rasta %d kartų' % (kodas, pr, len(qs)))
        Z['kiti_priedai'] = {'i': qs[0], 'vieta': pastr_info[qs[0]]['vieta'], 'tekstas': PS[qs[0]]}
    for bid, pr, frag, *po in B.get('fragmentai', []):
        if po:
            # atkarpa - pirmoje pastraipoje, prasidedančioje `pr`, po pastraipos, prasidedančios `po` (lentelės eilutėje tas pats tekstas kartojasi)
            a = next((q for q in range(len(PS)) if PS[q].startswith(po[0])), None)
            qs = [] if a is None else [next((q for q in range(a + 1, len(PS)) if PS[q].startswith(pr)), None)]
            qs = [q for q in qs if q is not None]
        else:
            qs = [q for q, tq in enumerate(PS) if tq.startswith(pr)]
        if len(qs) != 1 or PS[qs[0]].count(frag) != 1:
            raise SystemExit('%s: atkarpos „%s“ pastraipa ar pati atkarpa rasta ne vieną kartą' % (kodas, bid))
        Z.setdefault('fragmentai', []).append({'id': bid, 'i': qs[0], 'vieta': pastr_info[qs[0]]['vieta'], 'tekstas': frag})
    for bid, pr in B.get('papildomi_punktai', []):
        # naujas punktas po lentelės, einančios iškart po punkto `pr` (įdėtinė lentelė tame pačiame langelyje; generatorius ją randa pagal pastraipą i + 1)
        qs = [q for q, tq in enumerate(PS) if tq == pr]
        if len(qs) != 1:
            raise SystemExit('%s: papildomo punkto „%s“ pastraipa rasta %d kartų' % (kodas, bid, len(qs)))
        pos = pars[qs[0]][0]
        lent = next(((a, z) for a, z, g in lenteles(x) if g > 0 and a > pos), None)
        vid = [q for q, (pq, _) in enumerate(pars) if lent and lent[0] <= pq < lent[1]]
        if not vid or vid[0] != qs[0] + 1:
            raise SystemExit('%s: po papildomo punkto „%s“ pastraipos nėra lentelės' % (kodas, bid))
        Z.setdefault('papildomi_punktai', []).append({'id': bid, 'i': qs[0], 'vieta': pastr_info[qs[0]]['vieta']})
    tarpai = lambda v: re.sub(r'\s+', ' ', v).strip()
    zymes = set()
    for bid, pr, pries, variantai, po in B.get('vidiniai', []):
        q = next((j for j in range(len(PS)) if PS[j].startswith(pr)), None)
        if q is None:
            raise SystemExit('%s: pasirinkimo „%s“ pastraipa nerasta' % (kodas, bid))
        zm = re.search(r'\[pasirinkti vieną\]', PS[q], re.I)
        if not zm:
            raise SystemExit('%s: pasirinkimo „%s“ pastraipoje nėra žymos „[pasirinkti vieną]“' % (kodas, bid))
        be_zymes = tarpai(PS[q][:zm.start()] + ' ' + PS[q][zm.end():])
        rx = '^' + re.escape(tarpai(pries)) + r'\s*' + r'\s*/?\s*'.join(re.escape(tarpai(v)) for v in variantai) + r'\s*' + re.escape(tarpai(po)) + '$'
        if not re.match(rx, be_zymes.replace(' .', '.')):
            raise SystemExit('%s: pasirinkimo „%s“ pastraipos tekstas nesusideda iš aprašytų dalių: %s' % (kodas, bid, be_zymes))
        zymes.add(q)
        Z['vidiniai'].append({'id': bid, 'i': q, 'vieta': pastr_info[q]['vieta'], 'zyme': zm.group(0), 'pries': pries, 'variantai': variantai, 'po': po})
    if B:
        for q, tq in enumerate(PS):
            if re.search(r'\[pasirinkti vieną\]', tq, re.I) and q not in zymes:
                Z['neatpazinta'].append({'i': q, 'vieta': pastr_info[q]['vieta'], 'tekstas': '„[pasirinkti vieną]“ be bloko: ' + tq[:100], 'spalva': ''})
    if B.get('grieztos_vietos'):
        Z['grieztos_vietos'] = True
    if B.get('zymejimas'):
        Z['zymejimas'] = B['zymejimas']
        Z['zinomos'] = []
        for pr in B.get('zinomos', []):
            qs = [q for q, tq in enumerate(PS) if tq == pr]
            if len(qs) != 1:
                raise SystemExit('%s: žinomos reikšmės pastraipa „%s“ rasta %d kartų' % (kodas, pr, len(qs)))
            if not any(x['i'] == qs[0] for x in Z['paryskinimai']):
                raise SystemExit('%s: žinomos reikšmės pastraipa „%s“ šablone nepažymėta' % (kodas, pr))
            Z['zinomos'].append(qs[0])
        # eksploatavimo darbų SS (2026-10-13): pažymėta pastraipa su tekstu, bet be pildomos vietos, pasirinkimo ar nurodymo - žymėjimas tik
        # pastraipos ženkle ar tarpuose (nematomas likutis); generatorius jį nuima, kad žymėjimas liktų tik sudarant sutartį pildomose vietose
        if B.get('zinomos_be_vietu'):
            su_vieta = {x['i'] for kat in ('pildomos', 'nurodymai', 'valdikliai') for x in Z[kat]}
            su_vieta |= {q for a in Z['alternatyvos'] for q in a['skyrikliai'] + [w for v in a['variantai'] for w in v]}
            Z['zinomos'] += [x['i'] for x in Z['paryskinimai'] if PS[x['i']].strip() and x['i'] not in su_vieta and x['i'] not in Z['zinomos']]
    if B.get('priedu_eilutes'):
        Z['priedai'] = [{'i': q, 'nr': m.group(1), 'tekstas': tq} for q, tq in enumerate(PS) for m in [re.match(B['priedu_eilutes'], tq)] if m]
        nrs = [int(x['nr']) for x in Z['priedai']]
        if not nrs or nrs != list(range(1, len(nrs) + 1)):
            raise SystemExit('%s: priedų sąrašo numeriai ne iš eilės: %s' % (kodas, nrs))
    if B.get('priedu_sarasas'):
        sv, rx = B['priedu_sarasas']
        Z['priedai'] = [{'i': inf['i'], 'nr': m.group(1), 'tekstas': PS[inf['i']]} for inf in pastr_info if inf['vieta'] == sv and PS[inf['i']]
                        for m in [wn and wn[inf['i']] and re.match(rx, wn[inf['i']])] if m]
        nrs = [int(x['nr']) for x in Z['priedai']]
        if not nrs or nrs != list(range(1, len(nrs) + 1)):
            raise SystemExit('%s: priedų sąrašo numeriai ne iš eilės: %s' % (kodas, nrs))
    for bid, nrs in B.get('lenteliu_pasirinkimai', []):
        var = [[inf['i'] for inf in pastr_info if inf['langelis'] is not None and inf['langelis'][0] == n and PS[inf['i']]] for n in nrs]
        if any(not v for v in var):
            raise SystemExit('%s: pasirinkimo „%s“ lentelė nerasta' % (kodas, bid))
        Z['alternatyvos'].append({'vieta': pastr_info[var[0][0]]['vieta'], 'stulpelis': None, 'skyrikliai': [], 'variantai': var, 'id': bid, 'lenteles': nrs})
    # priedų sąrašas (Word numeriai - priedų numeriai SS nuorodoms „priede Nr. ...“) ir priedai atskiruose skyriuose
    if B.get('priedu_skyriai'):
        Z['priedai'] = [{'i': inf['i'], 'nr': inf['vieta'][len('priedų sąrašas '):], 'tekstas': PS[inf['i']]} for inf in pastr_info
                        if inf['vieta'].startswith('priedų sąrašas ') and PS[inf['i']] and wn and wn[inf['i']]]
        galai = [i for i, (pos, p) in enumerate(pars) if re.search(r'<w:pPr>(?:(?!</w:pPr>).)*<w:sectPr', p, re.S)]
        Z['skyriai'] = []
        for sv, eil in B['priedu_skyriai']:
            pr = next((x for x in Z['priedai'] if x['tekstas'].startswith(eil)), None)
            nuo = next((inf['i'] for inf in pastr_info if inf['vieta'] == sv), None)
            if pr is None or nuo is None or not galai or galai[-1] != nuo - 1:
                raise SystemExit('%s: priedo „%s“ skyrius ar priedų sąrašo eilutė nerasta (priedas turi būti paskutinis skyrius)' % (kodas, sv))
            if sv != pr['nr'] + ' priedas':
                raise SystemExit('%s: priedo „%s“ numeris priedų sąraše - %s' % (kodas, sv, pr['nr']))
            Z['skyriai'].append({'sritis': sv, 'nuo': nuo, 'iki': len(PS) - 1, 'luzis': nuo - 1, 'priedas': pr['nr']})
    for q in dvigubi:
        if q not in naudoti:
            Z['neatpazinta'].append({'i': q, 'vieta': pastr_info[q]['vieta'], 'tekstas': '„//“ nurodymas be bloko: ' + PS[q][:100], 'spalva': ''})
    if B:
        for q, tq in enumerate(PS):
            if tq.lower() in ARBA and q not in naudoti:
                Z['neatpazinta'].append({'i': q, 'vieta': pastr_info[q]['vieta'], 'tekstas': '„arba“ be bloko', 'spalva': ''})
    # tušti laukai: lentelės eilutėje tuščias langelis po užpildyto (LT) arba langelis „etiketė + tuščios pastraipos“ (LT/EN)
    eilutes = {}
    for inf, ts in zip(pastr_info, Z['pastraipos']):
        if inf['langelis'] is not None:
            ti, ri, ci = inf['langelis']
            eilutes.setdefault((ti, ri), {}).setdefault(ci, []).append((inf['i'], ts))
    sdt_par = set()
    for a, z, s in sdts:
        for i, (pos, p) in enumerate(pars):
            if a <= pos < z or pos <= a < pos + len(p):
                sdt_par.add(i)
    for (ti, ri), cells in eilutes.items():
        cis = sorted(cells)
        for k, ci in enumerate(cis):
            ps = cells[ci]
            tekstu = [ts for _, ts in ps if ts]
            if lten:
                lt_et = next((t for _, t in cells.get(0, []) if t), '')
                if lt_laukai is not None and lt_et not in lt_laukai:
                    continue
                if len(tekstu) == 1 and ps[0][1] and len(ps) > 1 and not any(ts for _, ts in ps[1:]) and not any(i in sdt_par for i, _ in ps):
                    Z['laukai'].append({'i': ps[1][0], 'vieta': pastr_info[ps[0][0]]['vieta'], 'etikete': ps[0][1],
                                        'stulpelis': pastr_info[ps[0][0]]['stulpelis'],
                                        'pildo': 'generatorius' if LAUKAI_GENERATORIUS.match(ps[0][1]) else 'sudarant'})
            elif kodas in BE_LAUKU:
                continue
            elif not tekstu and not any(i in sdt_par for i, _ in ps) and k > 0 and not (wn and ri == 0):
                et = next((cells[c][-1][1] for c in reversed(cis[:k]) if any(ts for _, ts in cells[c])), '')
                et = next((ts for _, ts in reversed(cells[cis[k - 1]]) if ts), et)
                if wn:   # Word šeimos (rangos SS etapų lentelė): eilutės pavadinimas / stulpelio antraštė
                    eil = next((ts for _, ts in cells.get(cis[0], []) if ts), et)
                    galva = next((ts for _, ts in eilutes.get((ti, 0), {}).get(ci, []) if ts), '')
                    et = eil + (' / ' + galva if galva else '')
                if et:
                    Z['laukai'].append({'i': ps[0][0], 'vieta': pastr_info[ps[0][0]]['vieta'], 'etikete': et,
                                        'pildo': 'generatorius' if LAUKAI_GENERATORIUS.match(et) else 'sudarant'})
    # Priedo lentelė (rangos SS etapų lentelė): antraštės ir eilučių langelių pastraipos lentelės redaktoriui 2 žingsnyje
    for L in B.get('priedu_lenteles', []):
        sv = L['sritis']
        sk = next((k for k in Z.get('skyriai', []) if k['sritis'] == sv), None)
        tis = sorted({pastr_info[l['i']]['langelis'][0] for l in Z['laukai'] if l['vieta'] == sv and pastr_info[l['i']]['langelis'] is not None})
        nur = next((x for x in Z['nurodymai'] if x['vieta'] == sv and x['tekstas'].startswith(L['nurodymas'])), None)
        if sk is None or len(tis) != 1 or nur is None:
            raise SystemExit('%s: priedo „%s“ lentelė ar jos antraštės nurodymas nerastas' % (kodas, sv))
        eil = sorted(ri for (t, ri) in eilutes if t == tis[0])
        lang = lambda ri: [[i for i, _ in eilutes[(tis[0], ri)][c]] for c in sorted(eilutes[(tis[0], ri)])]
        antr = lang(eil[0])
        if any(len(lang(r)) != len(L['stulpeliai']) for r in eil) or any(not PS[antr[c][0]].startswith(pr) for c, (_, pr) in enumerate(L['stulpeliai'])):
            raise SystemExit('%s: priedo „%s“ lentelės stulpeliai nesutampa su aprašu' % (kodas, sv))
        if nur['i'] not in antr[[a for a, _ in L['stulpeliai']].index('delspinigiai')]:
            raise SystemExit('%s: priedo „%s“ nurodymas - ne delspinigių stulpelio antraštėje' % (kodas, sv))
        zodziai = set(re.findall(r'\w+', nur['tekstas']))
        for vid, vt in L['variantai']:
            if not set(re.findall(r'\w+', vt)) <= zodziai:
                raise SystemExit('%s: priedo „%s“ antraštės variantas „%s“ - ne iš nurodymo žodžių' % (kodas, sv, vid))
        sk['lentele'] = {'stulpeliai': [a for a, _ in L['stulpeliai']], 'antraste': antr, 'eilutes': [lang(r) for r in eil[1:]],
                         'nurodymas': {'i': nur['i'], 'variantai': [{'id': a, 'tekstas': b} for a, b in L['variantai']]}}
    # valdikliai
    for nr, (a, z, s) in enumerate(sdts):
        i = next((k for k, (pos, p) in enumerate(pars) if pos <= a < pos + len(p) or a <= pos < z), None)
        v = valdiklis(s)
        inf = pastr_info[i] if i is not None else {'vieta': '', 'stulpelis': None}
        if v['lygis'] == 'langelis':
            # langelio valdiklis: vieta - eilutės antraštė (ankstesnė pastraipa)
            inf = pastr_info[i] if i is not None else inf
        nrs = {NR.match(e['tekstas']).group(1) for e in v['elementai'] if NR.match(e['tekstas'])}
        v.update({'nr': nr, 'i': i, 'vieta': nrs.pop() if len(nrs) == 1 and len(v['elementai']) > 1 and all(NR.match(e['tekstas']) for e in v['elementai'])
                  else inf['vieta'], 'stulpelis': inf['stulpelis']})
        Z['valdikliai'].append(v)
    # LT/EN: valdiklių poros pagal eilutę ir tvarką
    if lten and tipas == 'SS':
        pagal_eil = {}
        for v in Z['valdikliai']:
            l = pastr_info[v['i']]['langelis'] if v['i'] is not None else None
            if v['lygis'] == 'langelis':
                l = None
                l = kur(sdts[v['nr']][0])
            pagal_eil.setdefault((l[0], l[1]), {}).setdefault(l[2], []).append(v)
        for key, st in pagal_eil.items():
            lt_, en_ = st.get(0, []), st.get(1, [])
            if len(lt_) != len(en_):
                Z['neatpazinta'].append({'i': None, 'vieta': lt_[0]['vieta'] if lt_ else '', 'tekstas': 'LT ir EN valdiklių skaičius eilutėje nesutampa', 'spalva': ''})
            for a_, b_ in zip(lt_, en_):
                a_['pora'] = b_['nr']; b_['pora'] = a_['nr']
                a_['stulpelis'] = 'LT'; b_['stulpelis'] = 'EN'
    # atsakymų šaltiniai (SS)
    if tipas == 'SS':
        for v in Z['valdikliai']:
            if v.get('stulpelis') == 'EN':
                v['atsakymas'] = {'saltinis': 'kaip LT', 'pora': v.get('pora')}
                continue
            raktas = '|'.join(e['tekstas'].strip() for e in v['elementai']) if v['rusis'] in ('dropDownList', 'comboBox') else 'tekstas'
            for vt, rx, sal, apr in ATSAKYMAI_SEIMOS.get(seima, []) + ATSAKYMAI:
                if (vt is None or v['vieta'] == vt or v['vieta'].startswith(vt + '.')) and re.search(rx, raktas, re.I):
                    v['atsakymas'] = {'saltinis': sal, 'taisykle': apr}
                    break
            else:
                Z['neatpazinta'].append({'i': v['i'], 'vieta': v['vieta'], 'tekstas': 'valdiklis be atsakymo šaltinio: ' + raktas[:120], 'spalva': ''})
    # LT/EN: kiekvienai vietai - stulpelis (generatorius LT sprendimus taiko ir angliškiems atitikmenims pagal vietą ir eilę)
    if lten:
        for k, v in Z.items():
            if isinstance(v, list) and k not in ('pastraipos', 'valdikliai', 'alternatyvos', 'neatpazinta'):
                for e in v:
                    if isinstance(e, dict) and e.get('i') is not None and 'stulpelis' not in e:
                        e['stulpelis'] = pastr_info[e['i']]['stulpelis']
    if wn:
        Z['numeracija'] = 'word'   # punktų numeriai - Word sąrašai (generatorius perkelia numerį, kai pašalinama numeruota pastraipa)
    # Prekių ir paslaugų SS priedų skyrius (2026-10-13, priedų sąrašas 2 žingsnyje): antraštė „15.N. Priedas Nr. N“ (LT/EN - ir „15.N. Annex N“)
    # ir po jos - priedo pavadinimo pastraipa tame pačiame stulpelyje arba tuščias laukas papildomam priedui (`laisvas`)
    if 'priedai' not in Z and tipas == 'SS' and not B:
        lauku_i = {l['i'] for l in Z['laukai']}
        def po_antrastes(q):
            st = pastr_info[q]['stulpelis']
            for j in range(q + 1, len(PS)):
                if pastr_info[j]['stulpelis'] != st:
                    continue
                if j in lauku_i:
                    return j, True
                if not PS[j]:
                    continue
                return (None, False) if re.match(r'^\d+\.(\d+\.)? ?\S', PS[j]) and re.match(r'^\d+\.(\d+\.)? (Priedas|Annex|[A-ZĄČĘĖĮŠŲŪŽ]{3,})', PS[j]) else (j, False)
            return None, False
        en_antr = {m.group(1): q for q, tq in enumerate(PS) for m in [re.match(r'^\d+\.\d+\. Annex (?:No\.? ?)?(\d+)$', tq)] if m}
        pr = []
        for q, tq in enumerate(PS):
            m = re.match(r'^\d+\.\d+\. Priedas Nr\. (\d+)$', tq)
            if not m:
                continue
            j, laisvas = po_antrastes(q)
            if j is None:
                raise SystemExit('%s: priedo „%s“ pavadinimo pastraipa nerasta' % (kodas, tq))
            ir = {'i': j, 'nr': m.group(1), 'tekstas': PS[j], 'antraste': q}
            if laisvas:
                ir['laisvas'] = True
            if lten:
                qe = en_antr.get(m.group(1))
                je, le = po_antrastes(qe) if qe is not None else (None, False)
                if je is None or le != laisvas:
                    raise SystemExit('%s: priedo „%s“ angliškas atitikmuo nerastas' % (kodas, tq))
                ir['en'] = je
            pr.append(ir)
        if pr:
            nrs = [int(x['nr']) for x in pr]
            if nrs != list(range(1, len(nrs) + 1)):
                raise SystemExit('%s: priedų numeriai ne iš eilės: %s' % (kodas, nrs))
            Z['priedai'] = pr
    Z['suvestine'] = {k: len(v) for k, v in Z.items() if isinstance(v, list) and k != 'pastraipos'}
    return Z


# ------------------------------------------------------------------ LT/EN atitiktis
def netuscios(b, stulpelis=None):
    """Netuščių pastraipų tekstai (be valdiklių turinio - jis lyginamas atskirai). stulpelis 0/1 - tik to LT/EN stulpelio."""
    x = zipfile.ZipFile(io.BytesIO(b)).read('word/document.xml').decode('utf-8')
    if stulpelis is not None:
        dalys = []
        for rm in re.finditer(r'<w:tr[ >].*?</w:tr>', x, re.S):
            c = [m.group(0) for m in CELL.finditer(rm.group(0))]
            dalys.append(c[stulpelis] if len(c) == 2 else '')
        kitur = re.sub(r'<w:tbl>.*?</w:tbl>', '', x, flags=re.S)
        x = kitur + ''.join(dalys)
    return sorted(t for t in (re.sub(r'\s+', ' ', tekstas(m.group(0))).strip() for m in WP.finditer(x)) if t)


def paritetas(lt_b, lten_b):
    lt, lten_lt = netuscios(lt_b), netuscios(lten_b, 0)
    if lt == lten_lt:
        return []
    from collections import Counter
    a, b = Counter(lt), Counter(lten_lt)
    return ['LT/EN lietuviškame stulpelyje trūksta: %s' % [k[:80] for k in (a - b)][:5],
            'LT/EN lietuviškame stulpelyje perteklius: %s' % [k[:80] for k in (b - a)][:5]]


# ------------------------------------------------------------------ registras
def irasas(kodas, b):
    dab = [FV.norm(x) for x in FV.tekstai(b)]
    maisos = [FV.maisa(n) for n in dab if len(n) > 40]
    r = {'sha256': sha(b), 'dabartine': FV.maisa('\n'.join(dab)),
         'pozymiai': ' '.join(sorted({h[-8:] for h in maisos if int(h[-1], 16) < 4}))}
    # Trumpa forma (mažiau kaip TRUMPOS_FORMOS požymių - darbų pirkimo-pardavimo SS turi 8): atpažinimui - visų ilgesnių pastraipų požymiai,
    # kitaip dokumentas be generavimo paso, kuriame pasirinktas vienas iš atvejų ir pakeista viena nuostata, nebeatpažįstamas (2026-10-12)
    if len(r['pozymiai'].split()) < TRUMPOS_FORMOS:
        r['pozymiai_visi'] = ' '.join(sorted({h[-8:] for h in maisos}))
    return r


TRUMPOS_FORMOS = 20


PAAISKINIMAS = ('Generuoja PP-salygos/sutarciu-sablonai.py. Kiekvienam sutarties šablonui: šaltinis LITGRID aplanke ir jo sha256 '
                '(kitas šaltinis - paruošimas stabdomas), paruošto šablono sha256, teksto maiša ir požymiai (GP_PALYGINIMAS.norm + maisa, '
                'kaip formu-versijos.json), redakcija, paruošimo pakeitimai; ankstesnes - ankstesnių redakcijų maišos; kitos_versijos - '
                'ankstesnių redakcijų pastraipų, kurių dabartiniame šablone nėra, maišos, kitos_pozymiai - jų atpažinimo požymiai, naujos - '
                'dabartinio šablono pastraipos, kurių pradinėje LITGRID redakcijoje nebuvo (--versijos).')
VERSIJOS = {'LITGRID 0922': 'LITGRID sutarčių šablonų „0922“ tekstas prieš G-Procure redakcinius taisymus (ir tarpinės taisymų būsenos)',
            'G-Procure ankstesnės redakcijos': 'ankstesnės šio modulio sutarčių šablonų redakcijos (git istorija)',
            'LITGRID 2026-10-05': 'LITGRID rangos ir projektavimo paslaugų sutarčių šablonų (2026-10-05) tekstas prieš G-Procure redakcinius taisymus',
            'LITGRID darbų sutartis': 'LITGRID darbų pirkimo-pardavimo sutarties šablonų tekstas prieš G-Procure redakcinius taisymus (ir tos pačios bendrosios '
                                      'sąlygos eksploatavimo darbų sutarties aplanke, patvirtintos 2025-01-09 įsakymu Nr. 25IS-1)',
            'LITGRID eksploatavimo sutartis': 'LITGRID eksploatavimo darbų sutarties šablonų (specialiosios sąlygos - 2025-10-09) tekstas prieš G-Procure '
                                              'redakcinius taisymus'}
VERSIJU_ZYME = {'STATYBOS_RANGOS': 'LITGRID 2026-10-05', 'PROJEKTAVIMO_STATYBOS': 'LITGRID 2026-10-05', 'PROJEKTAVIMO_PASLAUGOS': 'LITGRID 2026-10-05', 'DARBAI_MAZOJI': 'LITGRID darbų sutartis',
                'EKSPLOATAVIMO': 'LITGRID eksploatavimo sutartis'}   # kitaip - 'LITGRID 0922'


def kitos_versijos(kodas, rel, aplankai, seima=None):
    """({ versija: [maišos] }, požymiai) - pastraipos, kurių dabartiniame šablone nėra (žr. --versijos), ir jų atpažinimo požymiai (kaip
    irasas() „pozymiai“: ilgesnės nei 40 ženklų pastraipos, maišų ketvirtis, paskutiniai 8 ženklai) - kad ir ankstesnės redakcijos
    dokumentas (pvz. LT/EN su LITGRID anglų tekstu) būtų atpažintas kaip šita forma, o ne kaip LT (GP_PALYGINIMAS.identifikuok)."""
    # Skaičiuojama su pasikartojimais: ta pati pastraipa (pvz. „1.1.1. Name“ - pirkėjo ir tiekėjo rekvizituose) ankstesnėje redakcijoje gali
    # būti kitą kartų skaičių - perteklinė kopija dokumente ar trūkstama formoje tada irgi ne nukrypimas
    from collections import Counter
    D = Counter(n for n in (FV.norm(x) for x in FV.tekstai((TPL / (kodas + '.docx')).read_bytes())) if n)
    nfc = lambda t: unicodedata.normalize('NFC', t)
    ilgos = set()
    def kitos(b):
        C = Counter(n for n in (FV.norm(x) for x in FV.tekstai(b)) if n)
        ns = {n for n in C if C[n] > D[n]}
        ilgos.update(FV.maisa(n) for n in ns if len(n) > 40 and n not in D)
        return {FV.maisa(n) for n in ns}
    vardas, litgrid, gp, rasti = nfc(Path(rel).name), set(), set(), []
    for ap in aplankai:
        for f in sorted(Path(ap).expanduser().rglob('*.docx')):
            if nfc(f.name) == vardas:
                litgrid |= kitos(f.read_bytes()); rasti.append(f)
    # Pradinė LITGRID redakcija - seniausiai keistas to paties vardo failas (originalų kopijos išsaugo keitimo laiką); naujos - dabartinio
    # šablono pastraipos, kurių joje nėra (G-Procure taisymai): dokumente pagal pradinę redakciją jų nebūna, ir tai ne rengėjo nukrypimas
    naujos = set()
    if rasti:
        O = Counter(n for n in (FV.norm(x) for x in FV.tekstai(min(rasti, key=lambda f: f.stat().st_mtime).read_bytes())) if n)
        naujos = {FV.maisa(n) for n in D if D[n] > O[n]}
    kelias = 'PP-salygos/templates/sutartys/%s.docx' % kodas
    for rev in subprocess.run(['git', '-C', str(REPO), 'log', '--format=%h', '--', kelias], capture_output=True, text=True).stdout.split():
        r = subprocess.run(['git', '-C', str(REPO), 'show', '%s:%s' % (rev, kelias)], capture_output=True)
        if not r.returncode and r.stdout:
            gp |= kitos(r.stdout)
    out = {}
    if litgrid:
        out[VERSIJU_ZYME.get(seima, 'LITGRID 0922')] = sorted(litgrid)
    if gp - litgrid:
        out['G-Procure ankstesnės redakcijos'] = sorted(gp - litgrid)
    return out, ' '.join(sorted({h[-8:] for h in ilgos if int(h[-1], 16) < 4})), sorted(naujos)


def lt_laukai(kodas, kalba, nauji):
    """LT/EN žemėlapiui - LT žemėlapio laukų etiketės (LT failas paruošiamas anksčiau: SABLONAI tvarka LT, tada LT/EN)."""
    if kalba != 'LTEN':
        return None
    lt = nauji.get(kodas.replace('LTEN', 'LT'))
    if not lt:
        raise SystemExit('LT/EN %s: LT šablonas dar neparuoštas' % kodas)
    return {l['etikete'] for l in lt['_zemelapis']['laukai']}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--saltinis')
    ap.add_argument('--komentarai')
    ap.add_argument('--nauja-redakcija')
    ap.add_argument('--tikrink', action='store_true')
    ap.add_argument('--versijos', nargs='+')
    a = ap.parse_args()
    reg = json.loads(REG.read_text(encoding='utf-8')) if REG.exists() else {'sablonai': {}}
    klaidos, pakeista = [], 0
    if a.versijos:
        for kodas, seima, kalba, tipas, rel, pav in SABLONAI:
            if kodas not in reg['sablonai']:
                continue
            kv, kp, nj = kitos_versijos(kodas, rel, a.versijos, seima)
            for k in ('kitos_versijos', 'kitos_pozymiai', 'naujos'):
                reg['sablonai'][kodas].pop(k, None)
            if kv:
                reg['sablonai'][kodas]['kitos_versijos'] = kv
            if kp:
                reg['sablonai'][kodas]['kitos_pozymiai'] = kp
            if nj:
                reg['sablonai'][kodas]['naujos'] = nj
            print('%-18s %s; naujų pastraipų %d' % (kodas, ', '.join('%s %d' % (k, len(v)) for k, v in kv.items()) or 'ankstesnių redakcijų nėra', len(nj)))
        reg = {'paaiskinimas': PAAISKINIMAS, 'versijos': VERSIJOS, 'sablonai': reg['sablonai']}
        js = json.dumps(reg, ensure_ascii=False, indent=1) + '\n'
        if REG.read_text(encoding='utf-8') != js:
            REG.write_text(js, encoding='utf-8'); pakeista += 1
        print('pakeista failų:', pakeista)
        return
    if a.tikrink:
        for kodas, seima, kalba, tipas, rel, pav in SABLONAI:
            b = (TPL / (kodas + '.docx')).read_bytes()
            r = reg['sablonai'].get(kodas, {})
            if r.get('sha256') != sha(b):
                klaidos.append('%s: šablonas nesutampa su registru' % kodas)
            z = json.loads((MAP / (kodas + '.json')).read_text(encoding='utf-8'))
            lt_z = json.loads((MAP / (kodas.replace('LTEN', 'LT') + '.json')).read_text(encoding='utf-8')) if kalba == 'LTEN' else None
            if z != {k: z[k] for k in ('pavadinimas', 'redakcija', 'sha256')} | zemelapis(kodas, b, seima, kalba, tipas,
                                                                                      {l['etikete'] for l in lt_z['laukai']} if lt_z else None):
                klaidos.append('%s: žemėlapis pasenęs' % kodas)
            if z['neatpazinta']:
                klaidos.append('%s: neatpažintų vietų %d' % (kodas, len(z['neatpazinta'])))
        for kodas, seima, kalba, tipas, rel, pav in SABLONAI:
            if kalba == 'LTEN':
                klaidos += ['%s: %s' % (kodas, k) for k in paritetas((TPL / (kodas.replace('LTEN', 'LT') + '.docx')).read_bytes(), (TPL / (kodas + '.docx')).read_bytes())]
        print('GERAI' if not klaidos else '\n'.join(klaidos))
        sys.exit(1 if klaidos else 0)
    if not a.saltinis:
        ap.error('--saltinis būtinas')
    saltinis = Path(a.saltinis).expanduser()
    TPL.mkdir(parents=True, exist_ok=True)
    MAP.mkdir(parents=True, exist_ok=True)
    nauji, visi_kom, paruosti = {}, {}, {}
    for kodas, seima, kalba, tipas, rel, pav in SABLONAI:
        src = (saltinis / rel).read_bytes()
        senas = reg['sablonai'].get(kodas, {}).get('saltinis', {}).get('sha256')
        if senas and senas != sha(src) and not a.nauja_redakcija:
            klaidos.append('%s: šaltinis pasikeitė (%s) - nauja LITGRID redakcija ar sena kopija? Peržiūrėkite taisymus ir paleiskite su '
                           '--nauja-redakcija "aprašas"' % (kodas, rel))
            continue
        b, kom, pk = paruosk(src, kodas)
        paruosti[kodas] = b
        if kom:
            visi_kom[kodas] = kom
        z = zemelapis(kodas, b, seima, kalba, tipas, lt_laukai(kodas, kalba, nauji))
        if z['neatpazinta']:
            klaidos += ['%s: neatpažinta vieta %s: %s' % (kodas, n['vieta'], n['tekstas']) for n in z['neatpazinta']]
        r = irasas(kodas, b)
        red = REDAKCIJOS_KODO.get(kodas) or REDAKCIJOS_SEIMOS.get(seima, {}).get(tipas) or REDAKCIJOS['LTEN' if kalba == 'LTEN' else tipas]
        z = {'pavadinimas': pav, 'redakcija': red, 'sha256': r['sha256']} | z
        senas_ir = reg['sablonai'].get(kodas, {})
        nauji[kodas] = {'failas': 'templates/sutartys/%s.docx' % kodas, 'pavadinimas': pav, 'seima': seima, 'kalba': kalba, 'tipas': tipas,
                        'redakcija': z['redakcija'], 'saltinis': {'failas': rel, 'sha256': sha(src)}, 'paruosimas': pk} | r
        if a.nauja_redakcija and senas_ir.get('saltinis', {}).get('sha256') not in (None, sha(src)):
            nauji[kodas]['ankstesnes'] = senas_ir.get('ankstesnes', []) + [{'aprasas': a.nauja_redakcija, 'saltinis': senas_ir['saltinis'],
                                                                           'sha256': senas_ir.get('sha256'), 'dabartine': senas_ir.get('dabartine')}]
        elif senas_ir.get('ankstesnes'):
            nauji[kodas]['ankstesnes'] = senas_ir['ankstesnes']
        for k in ('kitos_versijos', 'kitos_pozymiai', 'naujos'):   # --versijos rezultatas (perskaičiuojamas atskirai)
            if senas_ir.get(k):
                nauji[kodas][k] = senas_ir[k]
        nauji[kodas]['_zemelapis'] = z
    for kodas, seima, kalba, tipas, rel, pav in SABLONAI:
        if kalba == 'LTEN' and kodas in paruosti and kodas.replace('LTEN', 'LT') in paruosti:
            klaidos += ['%s: %s' % (kodas, k) for k in paritetas(paruosti[kodas.replace('LTEN', 'LT')], paruosti[kodas])]
    if klaidos:
        print('NIEKAS NEĮRAŠYTA:\n  ' + '\n  '.join(klaidos))
        sys.exit(1)
    for kodas, ir in nauji.items():
        z = ir.pop('_zemelapis')
        tp, mp = TPL / (kodas + '.docx'), MAP / (kodas + '.json')
        js = json.dumps(z, ensure_ascii=False, indent=1) + '\n'
        if not tp.exists() or tp.read_bytes() != paruosti[kodas]:
            tp.write_bytes(paruosti[kodas]); pakeista += 1
        if not mp.exists() or mp.read_text(encoding='utf-8') != js:
            mp.write_text(js, encoding='utf-8'); pakeista += 1
        print('%-18s %s | %s' % (kodas, ', '.join(ir['paruosimas']) or 'be pakeitimų',
                                 ', '.join('%s %d' % (k, v) for k, v in z['suvestine'].items() if v)))
    # kitų organizacijų atkurti šablonai (AB „Amber Grid“ - amber-sutartys.py, 2026-11-06) - ne šio scenarijaus: paliekami kaip registre
    kodai = {s[0] for s in SABLONAI}
    nauji.update({k: v for k, v in reg['sablonai'].items() if k not in kodai})
    duom = {'paaiskinimas': PAAISKINIMAS, 'versijos': reg.get('versijos', VERSIJOS), 'sablonai': nauji}
    js = json.dumps(duom, ensure_ascii=False, indent=1) + '\n'
    if not REG.exists() or REG.read_text(encoding='utf-8') != js:
        REG.write_text(js, encoding='utf-8'); pakeista += 1
    if a.komentarai:
        Path(a.komentarai).expanduser().write_text(json.dumps(visi_kom, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print('pakeista failų:', pakeista)


if __name__ == '__main__':
    main()
