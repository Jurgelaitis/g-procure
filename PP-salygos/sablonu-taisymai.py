#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
PP-salygos: LITGRID sablonu QA taisymai.

PASKIRTIS. Šablonuose rasta raštvedybos ir logikos klaidų (trūkstamas lietuviškas
sakinys dvikalbėje versijoje, netinkamo pirkimo būdo formuluotė). Šis vienkartinis
priežiūros įrankis jas ištaiso chirurgiškai - keičiamas tik nurodytas tekstas,
visa kita pakuotė lieka nepaliesta.

PRINCIPAS. Nė vienas sakinys nėra sukurtas: kiekvienas taisymas remiasi kitu
AUTENTIŠKU LITGRID šablonu (pvz. trūkstamas LT sakinys imamas iš vienkalbės LT SPS,
kur jis yra). Šaltinis nurodomas prie kiekvienos taisyklės.

Tai NE modulio dalis - modulis (PP-SALYGOS.html) veikia naršyklėje be build žingsnio.
Šis skriptas paleidžiamas rankomis, kai LITGRID atsiunčia naujus šablonus.

Naudojimas:  python3 sablonu-taisymai.py          (parodo, ką darytų)
             python3 sablonu-taisymai.py --taisyk (irašo pakeitimus)
"""
import re as _re_b
import shutil, sys, zipfile
from pathlib import Path
from xml.etree import ElementTree as ET

W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
ET.register_namespace('w', W[1:-1])
TPL = Path(__file__).parent / 'templates'


def skaityk(f):
    z = zipfile.ZipFile(f)
    return z, ET.fromstring(z.read('word/document.xml'))


def pastraipos(root):
    return list(root.find(W + 'body').iter(W + 'p'))


def tekstas(p):
    return ''.join(t.text or '' for t in p.iter(W + 't')).strip()


def irasyk(zip_in, root, kelias):
    """Perrašo tik word/document.xml, visa kita perkelia baitas į baitą."""
    tmp = Path(str(kelias) + '.tmp')
    with zipfile.ZipFile(tmp, 'w', zipfile.ZIP_DEFLATED) as out:
        for item in zip_in.infolist():
            data = (ET.tostring(root, encoding='UTF-8', xml_declaration=True)
                    if item.filename == 'word/document.xml' else zip_in.read(item.filename))
            out.writestr(item, data)
    shutil.move(tmp, kelias)


def nustatyk_teksta(p, naujas):
    """Įrašo tekstą į pirmą <w:t>, likusius ištuština - formatavimas išlieka."""
    ts = list(p.iter(W + 't'))
    if not ts:
        return False
    ts[0].text = naujas
    ts[0].set('{http://www.w3.org/XML/1998/namespace}space', 'preserve')
    for t in ts[1:]:
        t.text = ''
    return True


# ---------------------------------------------------------------------------
# NEPASITVIRTINO. Buvo itariama, kad dvikalbeje SPS truksta lietuvisku sakiniu
#   prie zaliuju salygu (ties 607, 611, 614 matomi tik angliski). Patikrinus
#   paaiskejo, kad dvikalbis sablonas KARTOJA tas pacias lietuviskas salygu
#   antrastes dukart: pirma su lietuviskais sakiniais (598, 601, 604), po to su
#   anglikais (609, 612, 615). Sakiniai YRA. Defekto nera, taisymas atsauktas.
#   (Butent todel kiekvienas itariamas defektas pries taisant tikrinamas.)
# ---------------------------------------------------------------------------

# ---------------------------------------------------------------------------
# TAISYMAS 2. Vienkalbeje TSD SPS 1.2 p. rasoma „Vykdomas Supaprastintas
#   pirkimas...", nors tai TARPTAUTINIU skelbiamu derybu sablonas.
#   Saltinis: TSD_LTEN_SPS.docx dvynys, kuriame rasoma „Vykdomas Tarptautinis pirkimas."
# ---------------------------------------------------------------------------
def taisymas_2(taisyk):
    z, root = skaityk(TPL / 'TSD_LT_SPS.docx')
    blogas = 'Vykdomas Supaprastintas pirkimas'
    geras = 'Vykdomas Tarptautinis pirkimas.'
    pak = []
    for p in pastraipos(root):
        t = tekstas(p)
        if t.startswith(blogas):
            nustatyk_teksta(p, geras)
            pak.append(t)
    print(f"\nTAISYMAS 2 - vienkalbe TSD SPS 1.2 p.: {len(pak)} pakeitimas")
    for t in pak:
        print(f"  - buvo: {t}")
        print(f"  + tapo: {geras}   (saltinis: dvikalbis TSD dvynys)")
    if taisyk and pak:
        irasyk(z, root, TPL / 'TSD_LT_SPS.docx')
        print("  -> irasyta i TSD_LT_SPS.docx")
    return len(pak)


def taisymas_url(taisyk):
    """URL taisymai. Chirurginis RAW baitu pakeitimas zip viduje (be XML
    reserializacijos) - keiciamas tik tikslus URL substringas, viskas kita
    (runai, formatavimas, rels) lieka nepaliesta.

    1) DPSK_LT_SALYGOS: VPT „melaginga informacija" nuoroda grazina 404
       (truksta bruksnio: „pateikusiutiekeju"). Aktuali nuoroda patikrinta
       (200) ir imama is AUTENTISKO saltinio - AK_LT_SPS, kur ji teisinga.
    2) DPSK_LT_SALYGOS ir DPSK_LTEN_SALYGOS: EBVPD nuoroda http -> https
       (http persikelia i https; saugom galutini adresa). LT versijoje ji
       yra ir tekste, ir hipernuorodos rels Target - keiciam abu."""
    # 3) (2026-10-03, nauji LITGRID sablonai) BPS isnasose CVP IS uzsifravimo instrukcija - 404 (http://vpt.lrv.lt/...)
    #    ir neegzistuojantis serveris (v17.1.2.pt.lrv.lt). Veikianti tos pacios instrukcijos nuoroda (200, PDF) - is
    #    AUTENTISKU LITGRID sablonu DPSP_LT_SALYGOS / DPSP_LTEN_SALYGOS.
    UZS_GERAS   = b'https://vpt.lrv.lt/uploads/vpt/documents/files/LT_versija/CVP_IS/Mokymu_medziaga/Tiekejams/Uzsifravimo_instrukcija.pdf'
    UZS_BLOGI   = [b'http://vpt.lrv.lt/uploads/vpt/documents/files/uzsifravimo_instrukcija.pdf',
                   b'http://v17.1.2.pt.lrv.lt/uploads/vpt/documents/files/uzsifravimo_instrukcija.pdf']
    VPT_BLOGAS = b'https://vpt.lrv.lt/melaginga-informacija-pateikusiutiekeju-sarasas-3'
    VPT_GERAS  = b'https://vpt.lrv.lt/lt/nuorodos/kiti-duomenys/powerbi/melaginga-informacija-pateikusiu-tiekeju-sarasas-3/'
    EBVPD_BLOGAS = b'http://ebvpd.eviesiejipirkimai.lt/espd-web/'
    EBVPD_GERAS  = b'https://ebvpd.eviesiejipirkimai.lt/espd-web/'
    # 4) (2026-10-03) Visu 11 BPS isnasa: EIMIN puslapis perkeltas (senas - 404, naujas - 200, tas pats pavadinimas
    #    „Reglamentuojamų profesinių kvalifikacijų pripažinimas", adresas is ministerijos sitemap.xml).
    EIMIN_BLOGAS = b'https://eimin.lrv.lt/lt/veiklos-sritys/verslo-aplinka/reglamentuojamu-profesiniu-kvalifikaciju-pripazinimas'
    EIMIN_GERAS  = b'https://eimin.lrv.lt/lt/veiklos-sritys/verslo-aplinka/zmogiskuju-istekliu-pletra/reglamentuojamu-profesiniu-kvalifikaciju-pripazinimas/'
    # 5) Konfidencialumo isipareigojimo isnasa: LITGRID asmens duomenu puslapis - 404; dabartinis - LITGRID svetaines
    #    LT privatumo pranesimas (hreflang lt is veikiancios EN nuorodos https://www.litgrid.eu/en/privacy-notice).
    LG_BLOGAS = b'https://www.litgrid.eu/index.php/apie-litgrid/asmens-duomenu-apsauga/3936'
    LG_GERAS  = b'https://www.litgrid.eu/privatumo-pranesimas'
    # 6) AKV pasiulymo formos isnasa: VPT straipsnis „Kaip turi būti suprantamas konfidencialumas viešuosiuose
    #    pirkimuose?" pasalintas („Ieškomas puslapis neegzistuoja"); archyvo (web.archive.org, 2022-01-18) kopijoje
    #    jis buvo VPT DUK skiltyje „Konfidencialumas" - ta skiltis tebeegzistuoja (VPT API, 2026-10-03).
    VPTK_BLOGAS = b'https://klausk.vpt.lt/hc/lt/articles/115005730625-Kaip-turi-b%C5%ABti-suprantamas-konfidencialumas-vie%C5%A1uosiuose-pirkimuose-'
    VPTK_GERAS  = b'https://klausk.vpt.lt/hc/lt/sections/115001605645-Konfidencialumas'
    # 7) DPS konkretaus pirkimo salygu 1.1 p.: juoda nuoroda „CVP IS (viesiejipirkimai.lt)" vede i KITO pirkimo
    #    („330 kV oro linijų ...") paieska, nors pavyzdys - kita DPS. Nuoroda nukreipiama ten, ka sako jos tekstas
    #    (https://viesiejipirkimai.lt - kaip 13 kitu LITGRID sablonu nuorodu); konkretu skelbima iraso rengejas.
    CVPP_BLOGAS = (b'https://cvpp.eviesiejipirkimai.lt/?SelectedTextFilter=&amp;Query=330+kV+oro+linij%C5%B3+rekonstrukcijos+ir+naujos+statybos+'
                   b'&amp;OrderingType=0&amp;OrderingDirection=0&amp;IncludeExpired=false&amp;Cpvs=&amp;TenderId=&amp;EpsReferenceNr=&amp;DeadlineFromDate='
                   b'&amp;DeadlineToDate=&amp;PublishedFromDate=&amp;PublishedToDate=&amp;IsGreenProcurement=false&amp;PageNumber=1&amp;PageSize=10')
    CVPP_GERAS  = b'https://viesiejipirkimai.lt'
    # 8) (2026-12-03, naudotojo sprendimas) EPSO-G dokumentai: naujoje EPSO-G svetaineje senos nuorodos (www.epsog.lt/uploads/...) - 404.
    #    Nauji adresai - is EPSO-G svetaines ir is lapkricio LITGRID pirkimu; visi 200, PDF pavadinimai ir datos (2025-08-01, 2023-06-29)
    #    sutampa su sablonu tekstu. Angliskoje israsoje - angliska dokumento versija (kaip AK_LTEN_PASIULYMAS); MVP_LTEN_SPS politikos
    #    isnasoje buvo kodekso nuoroda, o kodekso - 2022 m. kodekso.
    EG = b'https://www.epsog.lt/uploads/documents/files/'
    EG_KOD, EG_POL = EG + b'Politikos/EPSO-G%20partneri%C5%B3%20etikos%20kodeksas%2008_01_patvirtintas.pdf', EG + b'Politikos/Antikorupcines%20veiklos%20politika.pdf'
    # (2026-12-06) EPSO-G vel pakeite politikos adresus: 12-03 adresai (epsog.lt/antikorupcines-veiklos-politika ir angliskas) - 404.
    #    Nauji - tie, i kuriuos veda EPSO-G puslapiai „Antikorupcinė veikla“ / „Anti-corruption activities“ (?attachment_id=1391 ir 2805);
    #    lietuviskas - ir LITGRID 2026-11 pirkimu sutarciu SS. Kodekso ir klausimyno adresai veikia - nekeiciami.
    EG_KOD_N, EG_POL_N = b'https://epsog.lt/epso-g-partneriu-etikos-kodeksas-08_01_patvirtintas', b'https://epsog.lt/wp-content/uploads/2026/08/Antikorupcines-veiklos-politika.pdf'
    EG_KOD_EN, EG_POL_EN = b'https://epsog.lt/partner-code-of-etics-of-epso-g-group-of-companies1', b'https://epsog.lt/wp-content/uploads/2026/09/Antikorupcines-veiklos-politika-_ENG_2023.pdf'
    EG_KLA_N = b'https://epsog.lt/uab-epso-g-imoniu-grupes-veiklos-partneriu-pazinimo-klausimynas'
    EPSOG = [(EG + b'Politikos/Antikorupcines%20veiklos%20politika%20_ENG_2023.pdf', EG_POL_EN), (EG_POL, EG_POL_N),
             (EG + b'Partner%20code%20of%20etics%20of%20EPSO-G%20group%20of%20companies(1).pdf', EG_KOD_EN),
             (EG + b'Klausimynas_1%20priedas_final.pdf', b'https://epsog.lt/en/klausimynas_1-priedas_final_naujas-en'),
             (EG + b'Klausimynas.pdf', EG_KLA_N), (EG + b'Pirkimai/EPSO-G%20veiklos%20partneri%C5%B3%20klausimynas.pdf', EG_KLA_N),
             (b'https://epsog.lt/en/antikorupcines-veiklos-politika-_eng_2023', EG_POL_EN), (b'https://epsog.lt/antikorupcines-veiklos-politika', EG_POL_N)]
    EG_2022 = EG + b'Politikos/2022-11-25%20Tiekeju%20etikos%20kodeksas.pdf'
    # angliskos isnasos (tekstas „Published on the website ...“), kuriose buvo lietuviskas kodeksas - pakeiciama tik ta israsa
    EG_EN_TEKSTAS = _re_b.compile(rb'(Published on the website of the Epso-G group of companies at:(?:(?!</w:footnote>).)*?)' + _re_b.escape(EG_KOD), _re_b.S)
    TAISYMAI = [
        ('DPSK_LT_SALYGOS.docx',   [(VPT_BLOGAS, VPT_GERAS), (EBVPD_BLOGAS, EBVPD_GERAS)]),
        ('DPSK_LTEN_SALYGOS.docx', [(EBVPD_BLOGAS, EBVPD_GERAS)]),
        ('PRIEDAI_LT_KONFIDENCIALUMAS.docx',   [(LG_BLOGAS, LG_GERAS)]),
        ('PRIEDAI_LTEN_KONFIDENCIALUMAS.docx', [(LG_BLOGAS, LG_GERAS)]),
        ('AKV_LT_PASIULYMAS.docx', [(VPTK_BLOGAS, VPTK_GERAS)]),
        ('DPSP_LT_SALYGOS.docx',   [(CVPP_BLOGAS, CVPP_GERAS)]),
        ('DPSP_LTEN_SALYGOS.docx', [(CVPP_BLOGAS, CVPP_GERAS)]),
    ] + [(f, [(b, UZS_GERAS) for b in UZS_BLOGI]) for f in
         ('AK_LT_BPS.docx', 'AK_LTEN_BPS.docx', 'AKV_LT_BPS.docx', 'MVP_LT_BPS.docx', 'MVP_LTEN_BPS.docx', 'TSD_LT_BPS.docx', 'TSD_LTEN_BPS.docx')] \
      + [(f, [(EIMIN_BLOGAS, EIMIN_GERAS)]) for f in
         ('AK_LT_BPS.docx', 'AK_LTEN_BPS.docx', 'AKV_LT_BPS.docx', 'MVP_LT_BPS.docx', 'MVP_LTEN_BPS.docx', 'ND_LT_BPS.docx',
          'ND_LTEN_BPS.docx', 'SSD_LT_BPS.docx', 'SSD_LTEN_BPS.docx', 'TSD_LT_BPS.docx', 'TSD_LTEN_BPS.docx')]
    # 9) (2026-12-03) SPS isnasos: EBVPD adresas su http nebeatsidaro (80 prievadas uzdarytas), su https - 200 (kaip DPSK, 2 p.);
    #    AKV_LT_SPS rengejo komentaro nuoroda i VPT pasalinimo pagrindu lentele - puslapis perkeltas (VPT sitemap, 200).
    VPTL_BLOGAS = b'https://vpt.lrv.lt/lt/metodine-pagalba/pavyzdiniai-dokumentai-3/pasalinimo-pagrindu-lentele/'
    VPTL_GERAS  = b'https://vpt.lrv.lt/lt/metodine-pagalba/pirkimu-vykdytojams_3/pavyzdiniai-dokumentai-3/pasalinimo-pagrindu-lentele/'
    TAISYMAI += [(f.name, [(EBVPD_BLOGAS, EBVPD_GERAS), (VPTL_BLOGAS, VPTL_GERAS)]) for f in sorted(TPL.glob('*_SPS.docx'))]
    TAISYMAI += [('MVP_LTEN_SPS.docx', [(EG_KOD, EG_POL_N), (EG_2022, EG_KOD_N)])]
    TAISYMAI += [(f.name, [(EG_EN_TEKSTAS, EG_KOD_EN)] + EPSOG + [(EG_KOD, EG_KOD_N)]) for f in sorted(TPL.glob('*.docx'))]
    ENTRYS = ('word/document.xml', 'word/_rels/document.xml.rels', 'word/footnotes.xml', 'word/_rels/footnotes.xml.rels', 'word/_rels/comments.xml.rels')
    print("\nTAISYMAS URL - VPT 404, EBVPD http->https, CVP IS uzsifravimo instrukcija (BPS isnasos):")
    total = 0
    for fname, poros in TAISYMAI:
        path = TPL / fname
        with zipfile.ZipFile(path, 'r') as zin:
            infos = zin.infolist()
            items = {n: zin.read(n) for n in zin.namelist()}
        pak = 0
        for entry in ENTRYS:
            if entry not in items:
                continue
            data = items[entry]
            for senas, naujas in poros:
                if isinstance(senas, bytes):
                    c = data.count(senas); data = data.replace(senas, naujas)
                else:
                    data, c = senas.subn(lambda m, n=naujas: m.group(1) + n, data)
                if c:
                    pak += c
                    print(f"  {fname} [{entry.split('/')[-1]}]: {c}x")
                    print(f"    - {senas.decode() if isinstance(senas, bytes) else 'angliska isnasa: ' + EG_KOD.decode()}")
                    print(f"    + {naujas.decode()}")
            items[entry] = data
        if pak and taisyk:
            with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as zout:
                for info in infos:
                    zout.writestr(info, items[info.filename])
            print(f"  -> irasyta i {fname}")
        total += pak
    print(f"  (saltiniai: AK_LT_SPS teisinga VPT nuoroda, DPSP sablonu uzsifravimo instrukcija; nuorodos patikrintos 200)")
    return total


# ---------------------------------------------------------------------------
# TEKSTO TAISYMAI (2026-10-03, nauji LITGRID sablonai; naudotojo prasymu „kad modulis veiktu efektyviai").
#   Keiciamas tik nurodytas tekstas pastraipos viduje: XML eilute redaguojama vietoje (be ElementTree
#   reserializacijos - kitaip pasikeistu vardu erdviu priesdeliai ir mc:Ignorable), formatavimas lieka
#   pirmojo paliesto runo, kiti paliesti runai tik sutrumpinami. Kiekvienas taisymas remiasi AUTENTISKU
#   saltiniu - to paties sablono apibrezimais, sarasu ar kitu LITGRID sablonu; pakartotinai paleidus - 0.
# ---------------------------------------------------------------------------
import html as _html
import re as _re
from xml.sax.saxutils import escape as _esc

_P_RE = _re.compile(rb'<w:p(?:\s[^>]*)?>.*?</w:p>', _re.S)
_T_RE = _re.compile(rb'(<w:t(?:\s[^>]*)?>)(.*?)(</w:t>)', _re.S)


def _pastraipos_tekstas(seg):
    return ''.join(_html.unescape(m.group(2).decode('utf-8')) for m in _T_RE.finditer(seg))


def _keisk_pastraipa(seg, pakeitimai):
    """pakeitimai: [(pradzia, pabaiga, naujas)] sujungto pastraipos teksto koordinatemis.
    Grazina nauja segmenta. Persidengiantys pakeitimai neleidziami."""
    ts = list(_T_RE.finditer(seg))
    tekstai = [_html.unescape(m.group(2).decode('utf-8')) for m in ts]
    rib = [0]
    for t in tekstai:
        rib.append(rib[-1] + len(t))
    for s, e, naujas in sorted(pakeitimai, key=lambda x: -x[0]):
        # pirmas runas, kuriame prasideda pakeitimas (iterpimas - i runa, kurio viduje ar gale yra pozicija)
        i = next(k for k in range(len(tekstai)) if rib[k] <= s < rib[k + 1] or (s == e and rib[k] <= s <= rib[k + 1]))
        j = next(k for k in range(len(tekstai)) if rib[k] < e <= rib[k + 1]) if e > s else i
        if i == j:
            t = tekstai[i]
            tekstai[i] = t[:s - rib[i]] + naujas + t[e - rib[i]:]
        elif len(naujas) == e - s:
            # to paties ilgio (pvz. priedo numeris „11“ -> „13“, raudoni runai „ 1“ + „1 “) - po simboli i tuos pacius
            # runus, kad runu ribos ir tarpai liktu kaip sablone
            for poz, c in zip(range(s, e), naujas):
                k = next(k for k in range(i, j + 1) if rib[k] <= poz < rib[k + 1])
                t = tekstai[k]; o = poz - rib[k]
                tekstai[k] = t[:o] + c + t[o + 1:]
        else:
            tekstai[i] = tekstai[i][:s - rib[i]] + naujas
            for k in range(i + 1, j):
                tekstai[k] = ''
            tekstai[j] = tekstai[j][e - rib[j]:]
    out, poz = [], 0
    for m, t in zip(ts, tekstai):
        atid = m.group(1)
        if (t[:1].isspace() or t[-1:].isspace()) and b'xml:space' not in atid:
            atid = atid[:-1] + b' xml:space="preserve">'
        out.append(seg[poz:m.start()])
        out.append(atid + _esc(t).encode('utf-8') + m.group(3))
        poz = m.end()
    out.append(seg[poz:])
    return b''.join(out)


def _redaguok(xml, fn):
    """fn(tekstas, segmentas) -> [(pradzia, pabaiga, naujas)] arba None. Grazina (xml, pakeitimu_skaicius)."""
    out, poz, n = [], 0, 0
    for m in _P_RE.finditer(xml):
        seg = m.group(0)
        if b'<w:txbxContent' in seg:
            continue
        pak = fn(_pastraipos_tekstas(seg), seg)
        if pak:
            out.append(xml[poz:m.start()])
            out.append(_keisk_pastraipa(seg, pak))
            poz = m.end()
            n += len(pak)
    out.append(xml[poz:])
    return b''.join(out), n


def _regex_pakeitimai(*poros):
    """poros: (regex, naujas | fn(m) -> naujas, grupe). Keiciama tik nurodyta grupe (0 - visa atitiktis)."""
    def fn(tekstas, seg):
        pak, uzimta = [], []
        for rx, naujas, g in poros:
            for m in rx.finditer(tekstas):
                s, e = m.span(g)
                if any(s < b and a < e for a, b in uzimta) or (s == e and any(a <= s <= b for a, b in uzimta)):
                    continue
                v = naujas(m) if callable(naujas) else naujas
                if v != tekstas[s:e]:
                    pak.append((s, e, v)); uzimta.append((s, e))
        return pak
    return fn


# AKV (VPĮ) - BPS apibrezia „Pirkimo vykdytojas“ ir „Įgaliojusioji organizacija“; PĮ terminas „Perkantysis subjektas“
# AKV sablone neapibreztas. Keiciama i apibrezta termina (tas pats asmuo - LITGRID AB). NELIECIAMA: istatymo
# pavadinimas („... perkančiųjų subjektų, įstatymas“) ir VPĮ citata „ankstesnę sutartį su perkančiuoju subjektu“.
_AKV_TERMINAS = {'perkantysis subjektas': 'Pirkimo vykdytojas', 'perkančiojo subjekto': 'Pirkimo vykdytojo',
                 'perkančiajam subjektui': 'Pirkimo vykdytojui', 'perkantįjį subjektą': 'Pirkimo vykdytoją',
                 'perkančiuoju subjektu': 'Pirkimo vykdytoju'}
_AKV_TERMINAS_RE = _re.compile(r'(?<!sutartį su )\b(' + '|'.join(_AKV_TERMINAS) + r')\b', _re.I)


def _dokumento_dalys(z):
    return [n for n in z.namelist() if _re.match(r'word/(document|footnotes|endnotes|header\d*|footer\d*)\.xml$', n)]


def _sarasas(xml, rx):
    """Pirmas sablono priedu saraso eilutes numeris (pvz. „13 priedas – Priimtinų bankų sąrašas.“)."""
    for m in _P_RE.finditer(xml):
        mm = rx.match(_pastraipos_tekstas(m.group(0)).strip())
        if mm:
            return mm.group(1)
    return None


def taisymas_tekstas(taisyk):
    print("\nTEKSTO TAISYMAI (2026-10-03):")
    viso = 0
    # A. AKV terminai ir VPĮ nuoroda; tarpas pavyzdyje
    akv = [(_AKV_TERMINAS_RE, lambda m: _AKV_TERMINAS[m.group(1).lower()], 1),
           (_re.compile(r'(?:^|[^V])(PĮ 29)( straipsnio 4 dalyje)'), 'VPĮ 17', 1),        # BPS jau „VPĮ 17 straipsnio 4 dalyje“; e-tar: ta pati norma
           (_re.compile(r'Pirkimo vykdytojas()\d{4}-\d{2}-\d{2}'), ' ', 1)]
    # B. Pavyzdys „Jeigu perkantysis subjektas ... kreipėsi į tiekėją prašydama“ - vyriskoji gimine (subjektas / vykdytojas)
    prasydama = [(_re.compile(r'Jeigu (?:perkantysis subjektas|Pirkimo vykdytojas) ?\d{4}-\d{2}-\d{2} kreipėsi į tiekėją (prašydama)\b'), 'prašydamas', 1)]
    darbai = [(f, akv) for f in ('AKV_LT_SPS.docx', 'AKV_LT_BPS.docx', 'AKV_LT_PASIULYMAS.docx')] + \
             [(f, prasydama) for f in ('AKV_LT_SPS.docx', 'AK_LT_SPS.docx', 'AK_LTEN_SPS.docx', 'DPSK_LT_SALYGOS.docx',
                                       'DPSK_LTEN_PASALINIMAS.docx', 'ND_LT_SPS.docx', 'ND_LTEN_SPS.docx', 'SSD_LT_SPS.docx',
                                       'SSD_LTEN_SPS.docx', 'TSD_LT_SPS.docx', 'TSD_LTEN_SPS.docx')]
    # C. Banku saraso priedo numeris garantijos punkte (raudonas) = to paties sablono priedu saraso numeris.
    BANKAI_LT = _re.compile(r'^(\d+) priedas\s*[–-]\s*Priimtinų bankų sąrašas')
    BANKAI_EN = _re.compile(r'^Annex (\d+)\s*[–-]\s*List of eligible banks')
    for f in ('AKV_LT_SPS.docx', 'AK_LT_SPS.docx', 'AK_LTEN_SPS.docx', 'ND_LT_SPS.docx', 'ND_LTEN_SPS.docx', 'MVP_LT_SPS.docx',
              'MVP_LTEN_SPS.docx', 'SSD_LT_SPS.docx', 'SSD_LTEN_SPS.docx', 'TSD_LT_SPS.docx', 'TSD_LTEN_SPS.docx'):
        doc = zipfile.ZipFile(TPL / f).read('word/document.xml')
        lt, en = _sarasas(doc, BANKAI_LT), _sarasas(doc, BANKAI_EN)
        poros = []
        if lt: poros.append((_re.compile(r'banko, nurodyto SPS (\d+) priede'), lt, 1))
        if en: poros.append((_re.compile(r'bank specified in Annex (\d+) to the SPC'), en, 1))
        if poros: darbai.append((f, poros))
    # D. Valdymo organu formos antraste - AKV SPS priedu sarase ji yra N priedas (sablone juodu „SPS 11 priedas“)
    nv = _sarasas(zipfile.ZipFile(TPL / 'AKV_LT_SPS.docx').read('word/document.xml'),
                  _re.compile(r'^(\d+) priedas\s*[–-]\s*Informacija apie valdymo ar priežiūros organus'))
    if nv:
        darbai.append(('PRIEDAI_LT_VALDYMAS.docx', [(_re.compile(r'^\s*SPS (\d+) priedas\s*$'), nv, 1)]))
    # E. DPS konkretaus pirkimo LT/EN salygos (2026-10-04, naudotojo sprendimas): priedu saraso eilute „6 priedas – Sandorio šalies ...“
    #    angliskai „Annex 7 – Counterparty ...“ - numeris pagal to paties sarašo lietuviska eilute; antraste „ANEXXES“ -> „ANNEXES“
    #    (pridejus 7 priedą angliškai butu du „Annex 7“).
    nd = _sarasas(zipfile.ZipFile(TPL / 'DPSP_LTEN_SALYGOS.docx').read('word/document.xml'),
                  _re.compile(r'^(\d+) priedas\s*[–-]\s*Sandorio šalies'))
    dps = [(_re.compile(r'^\s*(ANEXXES)\s*$'), 'ANNEXES', 1)]
    if nd: dps.append((_re.compile(r'^Annex (\d+)\s*[–-]\s*Counterparty'), nd, 1))
    #    2026-10-05 (naudotojo prašymas): pirmoje pastraipoje prieš antraštės lentelę - pavienis žodis „Linti“ (rengimo likutis;
    #    vienkalbėse DPS konkretaus pirkimo sąlygose jo nėra). Tekstas pašalinamas, pastraipa lieka - žemėlapio numeracija nesikeičia.
    dps.append((_re.compile(r'^(Linti)$'), '', 1))
    darbai.append(('DPSP_LTEN_SALYGOS.docx', dps))
    # G. DPS LT sąlygos (2026-10-05, naudotojo prašymas „3.6 punktas“): nuorodos į sutikimų priedėlius - pagal to paties šablono
    #    priedėlių antraštes („Pirkimo sąlygų 6 priedo priedėlis Nr. 1“ - sutikimas būti subtiekėju / ūkio subjektu, „Nr. 2“ - būti
    #    įdarbintu). Šablone: 2 priedo 3.6 p. „5 priedo 2 priedėlį (Kvazisubtiekėjo sutikimą ...)“ (5 priedas - Atliktų darbų sąrašas),
    #    5.5.5 p. „(Pirkimo sąlygų 2.2 priedo 1 priedėlis)“, 5.5.6 p. „(... 2.2 priedo 1 ir 2 priedėliai)“ ir 6 priedo tekste „(užpildant Pirkimo sąlygų 2.2 priedo priedėlius)“ (2.2
    #    priedo nėra). Turinio eilutės baigiasi puslapio numeriu, todėl antraštė imama tik visa pastraipa.
    dx = zipfile.ZipFile(TPL / 'DPSK_LT_SALYGOS.docx').read('word/document.xml')
    p1 = _sarasas(dx, _re.compile(r'^Pirkimo sąlygų (\d+) priedo priedėlis Nr\.\s*1$'))
    p2 = _sarasas(dx, _re.compile(r'^Pirkimo sąlygų (\d+) priedo priedėlis Nr\.\s*2$'))
    pried = []
    if p2: pried.append((_re.compile(r'Pirkimo sąlygų (\d+(?:\.\d+)?) priedo 2 priedėlį \(Kvazisubtiekėjo sutikimą'), p2, 1))
    if p1: pried += [(_re.compile(r'\(Pirkimo sąlygų (\d+(?:\.\d+)?) priedo 1 priedėlis\)'), p1, 1),
                     (_re.compile(r'\(Pirkimo sąlygų (\d+(?:\.\d+)?) priedo 1 ir 2 priedėliai\)'), p1, 1),
                     (_re.compile(r'\(užpildant Pirkimo sąlygų (\d+(?:\.\d+)?) priedo priedėlius\)'), p1, 1)]
    if pried: darbai.append(('DPSK_LT_SALYGOS.docx', pried))
    # H. DPS LT/EN paketas (2026-10-05, naudotojo sprendimas: sutikimų priedėliai priklauso 5 priedui) - numeris pagal to paties paketo
    #    subtiekėjo sutikimo antraštę „Pirkimo sąlygų 5 priedo 1 priedėlis / Appendix 1 to Annex 5 ...“: sąlygų 5.5.5 ir 5.5.6 p. „2.2 priedo“
    #    (EN „sub-annex 2.2“) ir įdarbinimo sutikimo angliška antraštė „Appendix 2 to the Annex 6“ (lietuviškai - „5 priedo 2 priedėlis“).
    #    Lietuviškame pakete priedėliai - 6 priedo (jo paties antraštės, G).
    pe = _sarasas(zipfile.ZipFile(TPL / 'DPSK_LTEN_SUBTIEKEJAS.docx').read('word/document.xml'),
                  _re.compile(r'^Pirkimo sąlygų (\d+) priedo 1 priedėlis\s*/\s*Appendix 1 to Annex \d+'))
    if pe:
        darbai.append(('DPSK_LTEN_SALYGOS.docx', [
            (_re.compile(r'\(Pirkimo sąlygų (2\.2) priedo 1 priedėlis\)'), pe, 1),
            (_re.compile(r'\(Pirkimo sąlygų (2\.2) priedo 1 ir 2 priedėliai\)'), pe, 1),
            (_re.compile(r'\((Annex 1 of sub-annex 2\.2) of the Procurement conditions\)'), 'Appendix 1 to Annex ' + pe, 1),
            (_re.compile(r'\((Annexes 1 and 2 of sub-annex 2\.2) of the Procurement conditions\)'), 'Appendices 1 and 2 to Annex ' + pe, 1)]))
        darbai.append(('DPSK_LTEN_IDARBINTAS.docx', [
            (_re.compile(r'^Pirkimo sąlygų ' + pe + r' priedo 2 priedėlis\s*/\s*(Appendix 2 to the Annex \d+) to the Procurement Conditions'), 'Appendix 2 to Annex ' + pe, 1)]))
    # I. DPS sąlygos LT ir LT/EN (2026-10-05, naudotojo prašymas „4.1 punktas“): „ne vėliau kaip likus: 10 dienų iki pirminių paraiškų“ -
    #    dvitaškis po „likus“ (nieko neišvardija) ir kilmininkas. To paties šablono 4.3 p. ir visuose kituose LITGRID šablonuose -
    #    „ne vėliau kaip likus N dienoms“ (47 vietos); angliškai „no later than 10 days prior to“ - nekeičiama. Terminas nekeičiamas.
    likus = [(_re.compile(r'ne vėliau kaip likus(:) ?10 dienų iki pirminių'), '', 1),
             (_re.compile(r'ne vėliau kaip likus:? ?10 (dienų) iki pirminių'), 'dienoms', 1)]
    darbai += [('DPSK_LT_SALYGOS.docx', likus), ('DPSK_LTEN_SALYGOS.docx', likus)]
    # F. Ilgasis brūkšnys (U+2014) - nei LT, nei EN versijoje (naudotojo taisyklė 2026-10-04). Šablonuose - angliškas sakinys
    #    „... no supporting documents are required[U+2014]submission of the ESPD is sufficient.“ (lietuviškai - kablelis); keičiama į
    #    „ - “ su tarpais (be tarpų žodžiai susilietų). Taikoma visiems šablonams - ir būsimiems.
    ilgas = [(_re.compile(r'\s*\u2014\s*'), ' - ', 0)]
    for f in sorted(p.name for p in TPL.glob('*.docx')):
        darbai.append((f, ilgas))
    for f, poros in darbai:
        path = TPL / f
        with zipfile.ZipFile(path) as zin:
            infos = zin.infolist(); items = {n: zin.read(n) for n in zin.namelist()}; dalys = _dokumento_dalys(zin)
        pak = 0
        for d in dalys:
            items[d], n = _redaguok(items[d], _regex_pakeitimai(*poros))
            pak += n
        if pak:
            print(f"  {f}: {pak} pakeitimai")
            if taisyk:
                with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as zout:
                    for info in infos:
                        zout.writestr(info, items[info.filename])
        viso += pak
    viso += _aq_dps_pasalinimas(taisyk)
    viso += _dvigubi_tarpai(taisyk)
    viso += _skyryba(taisyk)
    viso += _dps_61(taisyk)
    viso += _dps_71(taisyk)
    viso += _dps_72_rely(taisyk)
    viso += _vertimas_entities(taisyk)
    viso += _dps_81(taisyk)
    viso += _sankciju_kablelis(taisyk)
    viso += _fizinio_asmens_skliaustai(taisyk)
    viso += _dps_91(taisyk)
    viso += _numeris_28(taisyk)
    viso += _akv_numeracija(taisyk)
    viso += _vidine_riba(taisyk)
    viso += _uztikrinimo_sakinys(taisyk)
    viso += _spc_nuorodos(taisyk)
    viso += _tarpas_priede(taisyk)
    viso += _tarpas_antrasteje(taisyk)
    viso += _vyriausybes_sakinys(taisyk)
    viso += _preliminarioji_sutartis(taisyk)
    viso += _dps_eilute_10(taisyk)
    viso += _dps_paraiskos_forma(taisyk)
    viso += _nd_lten_11131(taisyk)
    viso += _lenteliu_numeriai(taisyk)
    viso += _priedeli(taisyk)
    viso += _nuorodos_37(taisyk)
    viso += _akv_37(taisyk)
    viso += _word_tvarka(taisyk)
    viso += _formu_numeriai(taisyk)
    viso += _ssd_paraiska(taisyk)
    viso += _contracting_entity(taisyk)
    viso += _t6_korekcijos(taisyk)
    viso += _t7_korekcijos(taisyk)
    viso += _ao_sprendimai(taisyk)
    viso += _ap_sprendimai(taisyk)
    viso += _autoriai(taisyk)
    viso += _as_lenteles_31(taisyk)
    viso += _at_rasyba(taisyk)
    viso += _au_reglamentas(taisyk)
    viso += _komentarai_privaciai(taisyk)
    viso += _neigiama_kaina(taisyk)
    viso += _ssd_lten_1119(taisyk)
    viso += _ay_litgrid_2026_11(taisyk)
    return viso


_RUN_RE = _re.compile(rb'<w:r(?:\s[^>]*)?>.*?</w:r>', _re.S)
_RAUD_RE = _re.compile(rb'<w:color w:val="(?:FF0000|C00000|ED1C24)"', _re.I)       # kaip variklis.js (raudonas sluoksnis)
_PABR_RE = _re.compile(rb'<w:u w:val="(?!none")')                                 # pabraukti tarpai - pildymo linija
_TURINYS_RE = _re.compile(rb'PAGEREF|w:pStyle w:val="(?:TOC|toc)', _re.S)
_VISOS_P_RE = _re.compile(rb'<w:p(?:\s[^>]*?)?(?:/>|>.*?</w:p>)', _re.S)          # ir tuscios <w:p/> - kaip zemelapio indeksai
_PRIES = set('.,;:!?)»“”"\'%')
_PO = set('(„"\'«–-')


def _tarpu_pakeitimai(tekstas, seg):
    """Dvigubi tarpai pastraipoje: tarp zodzio, skaiciaus ar skyrybos 2-3 tarpai -> vienas; 4-6 - tik tarp raidziu ar
    skaitmenu; 7 ir daugiau - isdestymas (NACSAUGUMAS „carried out by               ĮMONĖS PAVADINIMAS“). Nelieciama: raudonas tekstas (salygos ir nurodymai - pagal juos generatorius randa vietas),
    pabraukti tarpai (pildymo linija), turinys, tarpai prie „____“,
    „[   ]“, „(pareigos)    (parasas)“, tabuliacija ir NBSP."""
    if _TURINYS_RE.search(seg):
        return None
    raud, skirt = [], set()                                              # skirt - tabuliacija ar luzis pries simboli k
    for r in _RUN_RE.finditer(seg):
        red = bool(_RAUD_RE.search(r.group(0)) or _PABR_RE.search(r.group(0)))
        for m in _re.finditer(rb'<w:t(?:\s[^>]*)?>(.*?)</w:t>|<w:(?:p?tab|br|cr)(?:\s[^>]*)?/>', r.group(0), _re.S):
            if m.group(1) is None: skirt.add(len(raud))
            else: raud += [red] * len(_html.unescape(m.group(1).decode('utf-8')))
    if len(raud) != len(tekstas):
        return None                                                      # w:t ne rune - nesiimama
    pak = []
    for m in _re.finditer(r' {2,}', tekstas):
        a, b = m.start(), m.end()
        if a == 0 or b >= len(tekstas) or any(raud[a - 1:b + 1]):           # raudonas ar pabrauktas
            continue
        if any(k in skirt for k in range(a, b + 1)):                         # salia tabuliacijos ar luzio - isdestymas
            continue
        p, n = tekstas[a - 1], tekstas[b]
        if b - a <= 3:
            ok = (p.isalnum() or p in _PRIES) and (n.isalnum() or n in _PO) and not (p == ')' and n == '(')
        else:                                                           # ilgesnė eilė - tik klaida sakinio viduryje
            ok = b - a <= 6 and p.isalnum() and n.isalnum()                 # („politika    prieš“); 7+ - išdėstymas
        if ok:
            pak.append((a + 1, b, ''))
    return pak


def _dvigubi_tarpai(taisyk):
    """J. Dvigubi tarpai (2026-10-05, naudotojo prasymas: DPS salygu 4.3 p. „likus 6  dienoms“, 4.6 p. „subjektą  dėl“ ir
    leidimas tokias redakcines korekcijas daryti neklausiant). Visuose zemelapiu sablonuose; zemelapio pastraipu tekstas
    suderinamas (tos pacios reiksmes - sena -> nauja). Pakartotinai - 0."""
    import json as _json
    viso = 0
    ZEM = Path(__file__).parent / 'zemelapiai'
    zem = {}
    for zf in sorted(ZEM.glob('*.json')):
        try:
            Z = _json.loads(zf.read_text(encoding='utf-8'))
        except Exception:
            continue
        if isinstance(Z, dict) and Z.get('sablonas') and 'paras' in Z:
            zem.setdefault(Path(Z['sablonas']).stem, []).append(zf)
    tekstai = lambda xml: [_pastraipos_tekstas(m.group(0)).strip() for m in _VISOS_P_RE.finditer(xml)]
    for f in sorted(zem):
        path = TPL / (f + '.docx')
        with zipfile.ZipFile(path) as zin:
            infos = zin.infolist(); items = {n: zin.read(n) for n in zin.namelist()}; dalys = _dokumento_dalys(zin)
        pries = tekstai(items['word/document.xml'])
        pak = 0
        for d in dalys:
            items[d], n = _redaguok(items[d], _tarpu_pakeitimai)
            pak += n
        if not pak:
            continue
        po = tekstai(items['word/document.xml'])
        poros = {a: b for a, b in zip(pries, po) if a != b} if len(pries) == len(po) else {}
        print(f"  {f}.docx: dvigubi tarpai - {pak}" + ("" if len(pries) == len(po) else "  (PASTRAIPU SKAICIUS PASIKEITE - zemelapis nederinamas)"))
        if taisyk:
            with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as zout:
                for info in infos:
                    zout.writestr(info, items[info.filename])
            for zf in zem[f]:
                tekstas0 = zf.read_text(encoding='utf-8'); Z = _json.loads(tekstas0); k = [0]
                def keisk(v):
                    if isinstance(v, str):
                        if v in poros: k[0] += 1; return poros[v]
                        return v
                    if isinstance(v, list): return [keisk(x) for x in v]
                    if isinstance(v, dict): return {a: keisk(b) for a, b in v.items()}
                    return v
                Z = keisk(Z)
                if k[0]:
                    zf.write_text(_json.dumps(Z, ensure_ascii=False, indent=1) + ('\n' if tekstas0.endswith('\n') else ''), encoding='utf-8')
                    print(f"      {zf.name}: suderinta {k[0]} reiksmiu")
        viso += pak
    return viso


_SKYRYBA = [
    # „kuris pagal sudarytą pasiūlymų eilę, pateikė“ - kablelis skiria tarinį nuo aplinkybės (intarpo nėra); 62 vietos
    (_re.compile(r'pasiūlymų eilę(,) pateikė'), '', 1),
    # „ūkio subjektas, kurio pajėgumais remiamasi privalo“ - šalutinis sakinys neuždarytas kableliu; 9 vietos (TPS formoje - ir trys tarpai)
    (_re.compile(r'kurio pajėgumais remiamasi( +)privalo'), ', ', 1),
    # „t. y., bent vieną“ - po „t. y.“ kablelis nerašomas (tik prieš šalutinį sakinį ar intarpą - AK BPS „t. y., ar nėra“
    # paliekama); 10 vietų
    (_re.compile(r't\. y\.(,) bent vieną'), '', 1),
    # „ir / arba“ - kaip kitur tuose pačiuose šablonuose (191 pastraipa) „ir (arba)“; tiekėjo formų „(ir/arba)“ - kitas darinys, nelieciama
    (_re.compile(r'derinimo priemonių ir (/ arba) bent'), '(arba)', 1),
]


def _skyryba(taisyk):
    """K. Skyryba (2026-10-06, naudotojo prasymas „DPS salygu 5.1 punktas“ ir sprendimas taisyti visuose sablonuose):
    socialiniu reikalavimu punktas (DPS konkretaus pirkimo 5.1 p., SPS) ir sakinys „... bus prašoma pateikti tik iš Tiekėjo,
    kuris pagal sudarytą pasiūlymų eilę pateikė ...“. Raudonas tekstas nelieciamas (siu vietu raudonose nera). Zemelapiu
    pastraipu tekstas suderinamas kaip J. Pakartotinai - 0."""
    return _su_zemelapiais(_SKYRYBA, None, 'skyryba', taisyk)


# L. DPS konkretaus pirkimo LT salygos (2026-10-06, naudotojo prasymas „DPS sąlygų 6.1 punktas“): 6.1 p. sakinys nutruksta -
#    „Konkretų pasiūlymą sudaro Tiekėjo CVP IS priemonėmis pateiktų dokumentų visuma “ (be pabaigos ir tasko). Saltinis - to paties
#    paketo dvikalbis DPSP_LTEN_SALYGOS 6.1 p.: „... dokumentų visuma (įskaitant konkretaus pasiūlymo paaiškinimus (jei tokių bus)).“
_DPS_61 = [(_re.compile(r'Konkretų pasiūlymą sudaro Tiekėjo CVP IS priemonėmis pateiktų dokumentų visuma( *)$'),
            ' (įskaitant konkretaus pasiūlymo paaiškinimus (jei tokių bus)).', 1)]


def _dps_61(taisyk):
    return _su_zemelapiais(_DPS_61, ['DPSP_LT_SALYGOS'], 'DPS 6.1 p.', taisyk)


# M. DPS sukūrimo sąlygų 7.1 p. (2026-10-06, naudotojo prasymas „DPS sąlygų 7.1 punktas“; konkretaus pirkimo sąlygų 7.1 p. klaidų neturi):
#    „neįtraukiamas DPS“ - be prielinksnio (įtraukti į ką); „CPV IS“ - rašybos klaida (tame pačiame šablone „CVP IS“ - 28 kartus; CPV - BVPŽ
#    kodų žodynas); LT šablone ranka įrašyti „7.1.2“ ir „7.1.3“ - be taško (kiti punktai - „7.1.1.“, „7.1.4.“); tarpai sakinio gale;
#    angliškai „on whose capacity the supplier relies on“ - du prielinksniai. Turinys, nuorodos ir terminai nekeičiami.
_DPS_71 = [
    (_re.compile(r'tiekėjas neįtraukiamas( )DPS, kai:'), ' į ', 1),
    (_re.compile(r'[Pp]araišką pateikė ne (CPV) IS priemonėmis'), 'CVP', 1),
    (_re.compile(r'^\s*7\.1\.[23]()\s+tiekėjas'), '.', 1),
    (_re.compile(r'nustatytos 7\.2 punkte;( +)$'), '', 1),
    (_re.compile(r'nepaaiškino prašomos informacijos;( +)$'), '', 1),
    (_re.compile(r'on whose capacity the supplier relies( on) does not meet'), '', 1),
]


def _dps_71(taisyk):
    return _su_zemelapiais(_DPS_71, ['DPSK_LT_SALYGOS', 'DPSK_LTEN_SALYGOS'], 'DPS 7.1 p.', taisyk)


# N. Tas pats 7 skyrius ir angliski sablonai (2026-10-06, naudotojo atsakymas „Taip, prašau sutvarkyti ir tai.“):
#    DPS sukūrimo LT sąlygų ranka įrašytas „7.2“ - be taško; EN 7.2.1.2 p. „... committed by them, if applicable“ - be kabliataškio
#    (kiti papunkčiai baigiasi „;“); ir dvigubas prielinksnis „on whose / on which ... relies on“ (taip pat „rely on“, „does not rely
#    on“, „intends to rely on“) 20-yje angliškų šablonų - antras „on“ šalinamas. Raudonas tekstas paprastai nelieciamas (kaip J), isskyrus
#    DPS sukūrimo LT/EN 8.4 p. - visa raudona NEPRIVALOMA nuostata (paliekama - tampa juoda, tad klaida patektu i dokumenta; zemelapio
#    tekstas suderinamas). „on whose entities“ (vertimo klaida - turinys) nekeičiama.
_DPS_72 = [
    (_re.compile(r'^\s*7\.2()\s+Jeigu tiekėjas neatitinka reikalavimų'), '.', 1),
    (_re.compile(r'investigate and clarify the criminal act or violation committed by them, if applicable()$'), ';', 1),
    (_re.compile(r'on whose capacities the supplier intends to rely( on) meet the grounds for exclusion specified in Annex 1'), '', 1),
]
_RELY_ON_RE = _re.compile(r'\bon (?:whose|which)\b[^.;,()]{0,60}?\brel(?:y|ies)( on)\b', _re.I)
_RELY_RAUDONI = []


def _rely_on(tekstas, seg):
    if not _RELY_ON_RE.search(tekstas):
        return None
    raud = []
    for r in _RUN_RE.finditer(seg):
        red = bool(_RAUD_RE.search(r.group(0)))
        for m in _re.finditer(rb'<w:t(?:\s[^>]*)?>(.*?)</w:t>', r.group(0), _re.S):
            raud += [red] * len(_html.unescape(m.group(1).decode('utf-8')))
    if len(raud) != len(tekstas):
        return None
    pak = []
    for m in _RELY_ON_RE.finditer(tekstas):
        a, b = m.span(1)
        if any(raud[a:b]):
            _RELY_RAUDONI.append(tekstas[max(0, a - 50):b + 20])
            continue
        pak.append((a, b, ''))
    return pak


# O. Vertimo klaida (2026-10-06, naudotojo patvirtinimas „Patvirtinu, ištaisykite.“): dvikalbių BPS (AK, MVP, ND, SSD, TSD) sakinyje apie
#    priesaikos ar oficialią deklaraciją „the economic entities on whose entities the Supplier relies“ - LT „Ūkio subjektai, kurių pajėgumais
#    remiamasi“, todėl „on whose capacities“ (kaip kitur tuose pačiuose šablonuose). Raudonas tekstas nelieciamas.
_ENTITIES_RE = _re.compile(r'economic entities on whose (entities) the Supplier relies', _re.I)
_ENTITIES_RAUDONI = []


def _entities(tekstas, seg):
    if not _ENTITIES_RE.search(tekstas):
        return None
    raud = []
    for r in _RUN_RE.finditer(seg):
        red = bool(_RAUD_RE.search(r.group(0)))
        for m in _re.finditer(rb'<w:t(?:\s[^>]*)?>(.*?)</w:t>', r.group(0), _re.S):
            raud += [red] * len(_html.unescape(m.group(1).decode('utf-8')))
    if len(raud) != len(tekstas):
        return None
    pak = []
    for m in _ENTITIES_RE.finditer(tekstas):
        a, b = m.span(1)
        if any(raud[a:b]):
            _ENTITIES_RAUDONI.append(tekstas[max(0, a - 50):b + 30])
            continue
        pak.append((a, b, 'capacities'))
    return pak


def _vertimas_entities(taisyk):
    n = _su_zemelapiais(_entities, None, 'EN „on whose capacities“', taisyk)
    for t in _ENTITIES_RAUDONI:
        print("      raudonas tekstas - nelieciama: ..." + t)
    return n


# P. DPS konkretaus pirkimo sąlygų 8.1 p. (2026-10-06, naudotojo prasymas „DPS sąlygų 8.1 punktas“; DPS sukūrimo sąlygų 8.1 p. klaidų
#    neturi; teisės nuorodos - PĮ 58 str. 1 ir 5 d., 29 str. 2 d. 2 p. ir 4 d., Nacionaliniam saugumui užtikrinti svarbių objektų apsaugos
#    įstatymo 13 str. 4 d. 1 p., SESV 107 str. 1 d. - perskaitytos e-tar ir teisingos, nekeičiamos):
#    8.1.4 - „dokumentų, patvirtinančių ... nustatytų reikalavimų“ -> „patvirtinančių atitiktį ... nustatytiems reikalavimams“ (raudona nuoroda
#    „4.1 punkto 1 lentelėje“ nelieciama); 8.1.7 - skliaustuose „(jeigu Tiekėjas, ..., ar Kvazisubtiekėjas yra fizinis asmuo - ...)“, kaip
#    įstatyme (PĮ 29 str. 5 d.) ir to paties šablono 8.2.3 p.; 8.1.14 - kablelis tarp veiksnio ir tarinio - žr. Q; 8.1.15 ir 8.1.16 - „Vyriausybei
#    priėmė“ -> „Vyriausybė priėmė“ (kaip PĮ 58 str. 4¹ d. 4 p.); 8.1.18 - kablelis po šalutinio sakinio - žr. Q; 8.1.22 - „Yra“ -> „yra“ (kaip kiti papunkčiai ir dvikalbis); tarpai sakinio gale. EN: 8.1.7 - sąraše trūko „Supplier“,
#    8.1.8 - „abnormally low“ (LT „neįprastai mažos kainos“), 8.1.14 - „The“ -> „the“ (kaip kiti papunkčiai). Raudonas tekstas nelieciamas.
_DPS_81 = [
    (_re.compile(r'nepatikslino dokumentų, patvirtinančių() konkretaus pirkimo sąlygų'), ' atitiktį', 1),
    (_re.compile(r'lentelėje (nustatytų reikalavimų) per Komisijos nustatytą terminą'), 'nustatytiems reikalavimams', 1),
    (_re.compile(r'nėra registruotas \((Tiekėjas, Subtiekėjas, Tiekėjų grupės narys, Ūkio subjektas, kurio pajėgumais remiamasi, '
                 r'Kvazisubtiekėjas, kuris yra) fizinis asmuo'),
     'jeigu Tiekėjas, Subtiekėjas, Tiekėjų grupės narys, Ūkio subjektas, kurio pajėgumais remiamasi, ar Kvazisubtiekėjas yra', 1),
    (_re.compile(r'Lietuvos Respublikos (Vyriausybei) priėmė sprendimą'), 'Vyriausybė', 1),
    (_re.compile(r'^\s*(?:8\.1\.22\.\s*)?(Yra) kitų Pirkimo sąlygose ar PĮ numatytų konkretaus pasiūlymo atmetimo'), 'yra', 1),
    (_re.compile(r'Konkretus pasiūlymas atmetamas, jeigu:( +)$'), '', 1),
    (_re.compile(r'per Komisijos nustatytą terminą;( +)$'), '', 1),
    (_re.compile(r'kuris nustatytas EBVPD;( +)$'), '', 1),
    (_re.compile(r'negalėjo iššifruoti visų konkretaus pasiūlymo dokumentų;( +)$'), '', 1),
    (_re.compile(r'CVP IS elektroninėmis priemonėmis;( +)$'), '', 1),
    (_re.compile(r'kaip tai numatyta PĮ 58 straipsnio 5 dalyje;( +)$'), '', 1),
    (_re.compile(r'\(if the() sub-supplier, group member, economic operator, or quasi-subcontractor is a natural person'), ' Supplier,', 1),
    (_re.compile(r'fails to provide appropriate justification of the offered() price or costs'), ' abnormally low', 1),
    (_re.compile(r'^(The) Supplier who submitted a tender, upon request of the Contracting Entity'), 'the', 1),
]
_P_RAUDONI = []


def _be_raudono(poros, kaupti):
    """_regex_pakeitimai, bet raudono teksto (salygos ir nurodymai - pagal juos generatorius randa vietas) nelieciant."""
    fn = _regex_pakeitimai(*poros)
    def f(tekstas, seg):
        pak = fn(tekstas, seg)
        if not pak:
            return pak
        raud = []
        for r in _RUN_RE.finditer(seg):
            red = bool(_RAUD_RE.search(r.group(0)))
            for m in _re.finditer(rb'<w:t(?:\s[^>]*)?>(.*?)</w:t>', r.group(0), _re.S):
                raud += [red] * len(_html.unescape(m.group(1).decode('utf-8')))
        if len(raud) != len(tekstas):
            return None
        geri = []
        for a, b, v in pak:
            sritis = raud[a:b] if b > a else raud[max(0, a - 1):a + 1]
            if any(sritis):
                kaupti.append(tekstas[max(0, a - 40):b + 40]); continue
            geri.append((a, b, v))
        return geri
    return f


# Q. Sankcijų sakinys (2026-10-06, rastas tvarkant DPS 8.1.18 p.; redakcinė korekcija - naudotojo leidimas 2026-10-05): „... kitų tarptautinių
#    organizacijų, kurių narė yra arba kuriose dalyvauja Lietuvos Respublika[,] bei Jungtinių Amerikos Valstijų sankcijos“ - įterptas šalutinis
#    sakinys neuždarytas kableliu, todėl galima perskaityti, kad „dalyvauja Lietuvos Respublika bei JAV“ (EN - „... or the United States of
#    America“). 31 vieta: BPS atmetimo pagrindas, SPS ir DPS sąlygų „Pirkime negali dalyvauti ...“, sena TPS forma. Ir „Pasiūlymą pateikęs
#    Tiekėjas[,] Perkančiojo subjekto ir/ar kompetentingų institucijų prašymu nepateikė“ - kablelis tarp veiksnio ir tarinio (DPS 8.1.14 p. ir
#    BPS nacionalinio saugumo atmetimo pagrindas). Raudonas tekstas nelieciamas.
_SANKCIJOS = [(_re.compile(r'kurių narė yra arba kuriose dalyvauja Lietuvos Respublika() bei Jungtinių Amerikos Valstijų'), ',', 1),
              (_re.compile(r'Pasiūlymą pateikęs Tiekėjas(,) Perkančiojo subjekto ir/ar kompetentingų institucijų prašymu'), '', 1)]
_Q_RAUDONI = []


def _sankciju_kablelis(taisyk):
    n = _su_zemelapiais(_be_raudono(_SANKCIJOS, _Q_RAUDONI), None, 'skyryba (sankcijos, veiksnys)', taisyk)
    for t in _Q_RAUDONI:
        print("      raudonas tekstas - nelieciama: ..." + t)
    return n


# T. Fizinio asmens skliaustai (2026-10-06, naudotojo patvirtinimas „Patvirtinu, sutvarkykite visur vienodai.“): „nėra registruotas
#    (Tiekėjas, ..., Kvazisubtiekėjas, kuris yra fizinis asmuo – nuolat gyvenantis ar turintis pilietybę)“ - „kuris“ gramatiškai siejasi tik su
#    paskutiniu sąrašo nariu, o 23 vietose dar ir „turintys“; vienodai, kaip DPS 8.1.7 p. (P), įstatyme (PĮ 29 str. 5 d.) ir DPS 8.2.3 p.:
#    „(jeigu Tiekėjas, ..., ar Kvazisubtiekėjas yra fizinis asmuo – nuolat gyvenantis ar turintis pilietybę)“; sąrašo eilė ir raidžių dydis -
#    kaip šablone, prieš „ar“ kablelis tik po šalutinio sakinio „kurio pajėgumais remiamasi“. 42 vietos 36 šablonuose (BPS, SPS, DPS sąlygos,
#    pasiūlymo ir paraiškos formos, sena TPS forma); angliškas tekstas nekeičiamas. Raudonas tekstas nelieciamas.
def _fizinis_asmuo(m):
    sar = m.group(1)
    return 'jeigu ' + sar + (', ar' if sar.endswith('remiamasi') else ' ar') + ' Kvazisubtiekėjas yra fizinis asmuo – nuolat gyvenantis ar turintis pilietybę'


_FIZINIS = [(_re.compile(r'\(([^()]*?, Kvazisubtiekėjas, kuris yra fizinis asmuo,? – nuolat gyvenantis ar turint[iy]s pilietybę)\)'),
             lambda m: _fizinis_asmuo(_re.match(r'(.*?), Kvazisubtiekėjas, kuris yra', m.group(1))), 1)]
_T_RAUDONI = []


def _fizinio_asmens_skliaustai(taisyk):
    n = _su_zemelapiais(_be_raudono(_FIZINIS, _T_RAUDONI), None, 'fizinio asmens skliaustai', taisyk)
    for t in _T_RAUDONI:
        print("      raudonas tekstas - nelieciama: ..." + t)
    return n


# U. DPS sukūrimo sąlygų 9.1 p. (2026-10-06, naudotojo prašymas „DPS sąlygų 9.1 punktas“; konkretaus pirkimo sąlygų 9.1 p. klaidų neturi):
#    „ūkio subjektams, kurių pajėgumais tiekėjai remiasi[,] ir, kai taikoma, subtiekėjams“ - šalutinis sakinys neuždarytas kableliu;
#    2 priedo pavadinimas - kaip pačiame priede, turinyje ir priedų sąraše („... ir reikalaujami aplinkos apsaugos vadybos sistemų standartai“;
#    9.1 p. buvo pridėta „kokybės bei“, EN - „Quality and“); EN tekste praleisti kokybės vadybos sistemos reikalavimai ir „ir (arba)“ (LT -
#    „kvalifikacijos reikalavimai ir (arba) reikalavimai dėl kokybės vadybos sistemos ir (arba) aplinkos apsaugos vadybos sistemos standartų
#    laikymosi“). Ir 9.4 p. (naudotojo patvirtinimas „Patvirtinu, suvienodinkite ir 9.4 punktą.“; šablone ranka „9.5.“ - numerį sutvarko GPNum):
#    „2 priede „Tiekėjų kvalifikacijos reikalavimai ir reikalavimai laikytis ... standartų““ - taip pat priedo pavadinimu. Raudonas tekstas nelieciamas.
_DPS_91 = [
    (_re.compile(r'2 priede „Tiekėjų kvalifikacijos reikalavimai ir (reikalavimai laikytis aplinkos apsaugos vadybos sistemų standartų)“'),
     'reikalaujami aplinkos apsaugos vadybos sistemų standartai', 1),
    (_re.compile(r'ūkio subjektams, kurių pajėgumais tiekėjai remiasi() ir, kai taikoma, subtiekėjams'), ',', 1),
    (_re.compile(r'2 priede „Tiekėjų kvalifikacijos reikalavimai ir reikalaujami (kokybės bei )aplinkos apsaugos vadybos sistemų standartai“'), '', 1),
    (_re.compile(r'Annex 2 of these conditions, "Qualification Requirements and Required (Quality and )Environmental Management System Standards"'), '', 1),
    (_re.compile(r'^(Qualification requirements and required environmental management system standards) for suppliers, Economic entities on whose'),
     'Qualification requirements and/or requirements regarding compliance with quality management system and/or environmental management '
     'system standards', 1),
]
_U_RAUDONI = []


def _dps_91(taisyk):
    n = _su_zemelapiais(_be_raudono(_DPS_91, _U_RAUDONI), ['DPSK_LT_SALYGOS', 'DPSK_LTEN_SALYGOS'], 'DPS 9.1 p.', taisyk)
    for t in _U_RAUDONI:
        print("      raudonas tekstas - nelieciama: ..." + t)
    return n


def _dps_81(taisyk):
    n = _su_zemelapiais(_be_raudono(_DPS_81, _P_RAUDONI), ['DPSP_LT_SALYGOS', 'DPSP_LTEN_SALYGOS'], 'DPS 8.1 p.', taisyk)
    for t in _P_RAUDONI:
        print("      raudonas tekstas - nelieciama: ..." + t)
    return n


def _dps_72_rely(taisyk):
    n = _su_zemelapiais(_DPS_72, ['DPSK_LT_SALYGOS', 'DPSK_LTEN_SALYGOS'], 'DPS 7.2 p.', taisyk)
    n += _su_zemelapiais(_rely_on, None, 'EN „relies on“', taisyk)
    for t in _RELY_RAUDONI:
        print("      raudonas tekstas - nelieciama: ..." + t)
    return n


def _su_zemelapiais(poros, failai, vardas, taisyk):
    """Teksto pakeitimai sablonuose (failai - stem sarasas, None - visi) ir to paties teksto suderinimas zemelapiuose
    (sena -> nauja reiksme), kaip J. poros - _regex_pakeitimai poros arba pati funkcija fn(tekstas, segmentas).
    Grazina pakeitimu skaiciu."""
    import json as _json
    viso = 0
    ZEM = Path(__file__).parent / 'zemelapiai'
    zem = {}
    for zf in sorted(ZEM.glob('*.json')):
        try:
            Z = _json.loads(zf.read_text(encoding='utf-8'))
        except Exception:
            continue
        if isinstance(Z, dict) and Z.get('sablonas') and 'paras' in Z:
            zem.setdefault(Path(Z['sablonas']).stem, []).append(zf)
    tekstai = lambda xml: [_pastraipos_tekstas(m.group(0)).strip() for m in _VISOS_P_RE.finditer(xml)]
    for path in sorted(TPL.glob('*.docx')):
        f = path.stem
        if failai is not None and f not in failai:
            continue
        with zipfile.ZipFile(path) as zin:
            infos = zin.infolist(); items = {n: zin.read(n) for n in zin.namelist()}; dalys = _dokumento_dalys(zin)
        pries = tekstai(items['word/document.xml'])
        pak = 0
        for d in dalys:
            items[d], n = _redaguok(items[d], poros if callable(poros) else _regex_pakeitimai(*poros))
            pak += n
        if not pak:
            continue
        po = tekstai(items['word/document.xml'])
        pakeisti = {a: b for a, b in zip(pries, po) if a != b} if len(pries) == len(po) else {}
        print(f"  {f}.docx: {vardas} - {pak}" + ("" if len(pries) == len(po) else "  (PASTRAIPU SKAICIUS PASIKEITE - zemelapis nederinamas)"))
        if taisyk:
            with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as zout:
                for info in infos:
                    zout.writestr(info, items[info.filename])
            for zf in zem.get(f, []):
                tekstas0 = zf.read_text(encoding='utf-8'); Z = _json.loads(tekstas0); k = [0]
                def keisk(v):
                    if isinstance(v, str):
                        if v in pakeisti: k[0] += 1; return pakeisti[v]
                        return v
                    if isinstance(v, list): return [keisk(x) for x in v]
                    if isinstance(v, dict): return {a: keisk(b) for a, b in v.items()}
                    return v
                Z = keisk(Z)
                if k[0]:
                    zf.write_text(_json.dumps(Z, ensure_ascii=False, indent=1) + ('\n' if tekstas0.endswith('\n') else ''), encoding='utf-8')
                    print(f"      {zf.name}: suderinta {k[0]} reiksmiu")
        viso += pak
    return viso


# V. Vidinė grupės taisyklė šablonų komentaruose (2026-10-11, naudotojo sprendimas: iždo politikos užtikrinimo riba - vidinė informacija,
#    iš viešų šablonų šalinama). SPS ir DPS konkretaus pirkimo sąlygų šablonų Word komentare apie sutarties įvykdymo užtikrinimą riba
#    pakeičiama žodžiais „vidaus taisyklėse nustatytą ribą“ - kaip rangos SS „//“ nurodyme (sutarciu-sablonai.py). Pati riba šiame
#    scenarijuje neįrašyta - taisyklė bendra (skaičius su „tūkstančių eurų“ pastaboje apie užtikrinimą). Nuo 2026-12-05 visi komentarai
#    iš viešų šablonų ir žemėlapių pašalinami (AV), tad V lieka apsauga, jei komentarai būtų paleisti be AV.
_VIDINE_RIBA = _re.compile(r'viršija \d[\d \u00a0]*(?:tūkstanči\w+|tūkst\.|mln\.)\s+eurų')
_VIDINE_RIBA_NAUJA = 'viršija vidaus taisyklėse nustatytą ribą'


# W. Sutarties įvykdymo užtikrinimo sakinys (2026-10-16, rasta tvarkant naudotojo pastebėjimą dėl SPS „Sutarties projekto X punkte/priede“;
#    redakcinė korekcija - naudotojo leidimas 2026-10-05): „Laimėjęs Tiekėjas pateikia Sutarties užtikrinimo įvykdymo užtikrinimą“ - žodis
#    „užtikrinimo“ perteklinis (to paties sakinio AK ir MVP LT SPS: „pateikia Sutarties įvykdymo užtikrinimą“) - ND, SSD, TSD SPS (LT ir LT/EN),
#    MVP ir AK LT/EN SPS, sena TPS forma; AK LT/EN SPS dar „Reikalavimai Sutarties įvykdymo užtikrinimui, nurodyti“ - be kablelio, kaip LT SPS.
#    Angliškas tekstas nekeičiamas, raudonas - nelieciamas. Šis sakinys - 2 žingsnio laukas (užtikrinimo dydis), jo raktas - pastraipos tekstas,
#    todėl ankstesnio juodraščio atsakymas perkeliamas į naują raktą (PP-SALYGOS.html RAKTU_PERVADINIMAI).
_UZTIKRINIMO_SAKINYS = [(_re.compile(r'pateikia Sutarties (užtikrinimo )įvykdymo užtikrinimą'), '', 1),
                        (_re.compile(r'Reikalavimai Sutarties įvykdymo užtikrinimui(,) nurodyti'), '', 1)]
_W_RAUDONI = []


def _uztikrinimo_sakinys(taisyk):
    print("\nSUTARTIES ĮVYKDYMO UŽTIKRINIMO SAKINYS (W, 2026-10-16):")
    n = _su_zemelapiais(_be_raudono(_UZTIKRINIMO_SAKINYS, _W_RAUDONI), None, 'užtikrinimo sakinys', taisyk)
    for t in _W_RAUDONI:
        print("      raudonas tekstas - nelieciama: ..." + t)
    return n


# Y. Tarpas prieš „priede“ (2026-10-20, rado PP-salygos D3 testai; redakcinė korekcija - naudotojo leidimas 2026-10-05): AK LT SPS 8.1 p.
#    „... metodika pateikiama SPS ___priede.“ - po pildomos vietos nėra tarpo, todėl sugeneruotame SPS „SPS 10priede.“ (kitų SPS šablonų sakinys
#    „SPS priede Nr.__.“ - tvarkingas). Įterpiamas tarpas; pildoma vieta „___“ ir raudonas tekstas nekeičiami.
_TARPAS_PRIEDE = [(_re.compile(r'metodika pateikiama SPS ___()priede'), ' ', 1)]
_Y_RAUDONI = []


def _tarpas_priede(taisyk):
    print("\nTARPAS PRIEŠ „PRIEDE“ (Y, 2026-10-20):")
    n = _su_zemelapiais(_be_raudono(_TARPAS_PRIEDE, _Y_RAUDONI), None, 'tarpas prieš „priede“', taisyk)
    for t in _Y_RAUDONI:
        print("      raudonas tekstas - nelieciama: ..." + t)
    return n


# Z. Tarpas formos antraštėje (2026-10-20, rado naujo darbuotojo patikra; redakcinė korekcija - naudotojo leidimas 2026-10-05): DPS konkretaus
#    pirkimo LT pasiūlymo formos antraštė „Konkretaus pirkimo sąlygų1 priedas „Pasiūlymo forma““ - be tarpo prieš numerį (DPS sąlygų priedų
#    sąraše - „1 priedas – Pasiūlymo forma;“, numeris teisingas). Įterpiamas tarpas; numeris ir raudonas tekstas nekeičiami.
_TARPAS_ANTRASTEJE = [(_re.compile(r'Konkretaus pirkimo sąlygų()1 priedas „Pasiūlymo forma“'), ' ', 1)]
_Z_RAUDONI = []


def _tarpas_antrasteje(taisyk):
    print("\nTARPAS FORMOS ANTRAŠTĖJE (Z, 2026-10-20):")
    n = _su_zemelapiais(_be_raudono(_TARPAS_ANTRASTEJE, _Z_RAUDONI), None, 'tarpas formos antraštėje', taisyk)
    for t in _Z_RAUDONI:
        print("      raudonas tekstas - nelieciama: ..." + t)
    return n


# AA. Angliškas SPS lentelės sakinys priešingos prasmės (2026-10-21, rado naujo darbuotojo patikra; naudotojo sprendimas „Prašau ištaisyti anglišką
#    sakinį pagal lietuvišką ir įtraukti tai į laišką LITGRID“): dvikalbių SPS ir DPS konkretaus pirkimo sąlygų lentelėje apie nacionalinio saugumo
#    deklaraciją lietuviškai - Vyriausybė „nėra priėmusi sprendimo, patvirtinančio, kad šios lentelės 1 ir 2 punktuose nurodyti subjektai ar su jais
#    ketinamas sudaryti (sudarytas) sandoris neatitinka nacionalinio saugumo interesų“, o angliškai - „has adopted a decision confirming that the
#    entities specified in Clauses 1 and / or 2 of this table do not meet national security interests“ (priešinga prasmė ir be sandorio). Angliškas
#    sakinys verčiamas pagal lietuvišką; sakinio pabaiga (kabliataškis ar taškas) ir raudonas tekstas nekeičiami. AK, MVP, ND, SSD, TSD LT/EN SPS,
#    DPS konkretaus pirkimo LT/EN sąlygos ir sena TPS forma. BPS ir formų sakiniai „has adopted a decision confirming that ... do not meet“ yra
#    atmetimo pagrindai („priėmė sprendimą“) - teisingi, nekeičiami.
_VYRIAUSYBES_SAKINYS = [(_re.compile(r'(has adopted a decision confirming that the entities specified in Clauses 1 and / or 2\s+of this table) do not meet national security interests'),
                         'has not adopted a decision confirming that the entities specified in Clauses 1 and 2 of this table, or the transaction intended '
                         'to be concluded (concluded) with them,', 1)]
_AA_RAUDONI = []


def _vyriausybes_sakinys(taisyk):
    print("\nANGLIŠKAS VYRIAUSYBĖS SPRENDIMO SAKINYS (AA, 2026-10-21):")
    n = _su_zemelapiais(_be_raudono(_VYRIAUSYBES_SAKINYS, _AA_RAUDONI), None, 'EN „has not adopted a decision“', taisyk)
    for t in _AA_RAUDONI:
        print("      raudonas tekstas - nelieciama: ..." + t)
    return n


# AB. „Preliminarioji sutartis“ angliškai (2026-10-21, rado trečioji naujo darbuotojo patikra; naudotojo sprendimas „Pataisykite.“): dvikalbių SPS
#    (AK, SSD, TSD) 1 skyriaus sakinys „Pirkimas vykdomas siekiant sudaryti Preliminariąją sutartį.“ angliškai - „... for the purpose of concluding
#    a Draft Contract.“, o „Draft Contract“ tame pačiame pakete reiškia sutarties projektą. To paties paketo BPS sąvoką „Preliminarioji sutartis“
#    verčia „Preliminary Contract“ (1 skyrius ir 9.29 / 11.28 / 14.29 p.), todėl angliškas sakinys - BPS apibrėžta sąvoka. Raudonas tekstas nekeičiamas.
_PRELIMINARIOJI = [(_re.compile(r'for the purpose of concluding a (Draft Contract)\.'), 'Preliminary Contract', 1)]
_AB_RAUDONI = []


def _preliminarioji_sutartis(taisyk):
    print("\n„PRELIMINARIOJI SUTARTIS“ ANGLIŠKAI (AB, 2026-10-21):")
    n = _su_zemelapiais(_be_raudono(_PRELIMINARIOJI, _AB_RAUDONI), None, 'EN „Preliminary Contract“', taisyk)
    for t in _AB_RAUDONI:
        print("      raudonas tekstas - nelieciama: ..." + t)
    return n


# AC. DPS konkretaus pirkimo LT/EN sąlygų nacionalinio saugumo reikalavimų lentelė (2026-10-21, rasta modeliuojant BVPŽ punktą - naudotojo sprendimas
#    „Taip, prašau įtraukti“; redakcinė korekcija - naudotojo leidimas 2026-10-05): eilutės numeruotos tekstu 1-9, o paskutinė - „11.“ (praleistas
#    „10.“; LT šablone eilutės numeruoja Word, ten 10). Nuorodų į šios lentelės 10 ar 11 punktą šablone nėra. Keičiamas tik tos eilutės numeris
#    (pirmas langelis, po kurio - „Ekonomiškai naudingiausią pasiūlymą pateikęs Tiekėjas/ Tiekėjų grupės nariai privalo užpildyti ...“); kiti „11.“
#    (skyriaus numeris) nekeičiami; žemėlapio tekstas - pagal tą patį pastraipos indeksą.
def _dps_eilute_10(taisyk):
    import json as _json
    print("\nDPS LT/EN NACIONALINIO SAUGUMO LENTELĖS EILUTĖ „11.“ -> „10.“ (AC, 2026-10-21):")
    f = 'DPSP_LTEN_SALYGOS'
    path = TPL / (f + '.docx')
    with zipfile.ZipFile(path) as zin:
        infos = zin.infolist(); items = {n: zin.read(n) for n in zin.namelist()}
    xml = items['word/document.xml']
    segs = list(_VISOS_P_RE.finditer(xml))
    T = [_pastraipos_tekstas(m.group(0)).strip() for m in segs]
    kur = [k for k, x in enumerate(T) if x == '11.' and next((y for y in T[k + 1:k + 4] if y), '').startswith('Ekonomiškai naudingiausią pasiūlymą pateikęs Tiekėjas/ Tiekėjų grupės nariai privalo užpil')]
    if not kur:
        return 0
    k = kur[0]; m = segs[k]
    s0 = _pastraipos_tekstas(m.group(0)).index('11')
    seg2 = _keisk_pastraipa(m.group(0), [(s0, s0 + 2, '10')])
    print(f"  {f}.docx: pastraipa {k} „11.“ -> „10.“")
    if taisyk:
        items['word/document.xml'] = xml[:m.start()] + seg2 + xml[m.end():]
        with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as zout:
            for info in infos:
                zout.writestr(info, items[info.filename])
        zf = Path(__file__).parent / 'zemelapiai' / (f + '.json')
        raw = zf.read_text(encoding='utf-8'); Z = _json.loads(raw)
        if str(Z['paras'].get(str(k), '')).strip() == '11.':
            Z['paras'][str(k)] = Z['paras'][str(k)].replace('11', '10', 1)
            zf.write_text(_json.dumps(Z, ensure_ascii=False, indent=1) + ('\n' if raw.endswith('\n') else ''), encoding='utf-8')
            print(f"      {zf.name}: pastraipa {k} suderinta")
    return 1


# AD. DPS sukūrimo paraiškos forma (2026-10-23, rado ketvirtoji naujo darbuotojo patikra T4-D1; redakcinė korekcija - naudotojo leidimas 2026-10-05,
#    nuoroda į priedėlius - kaip to paties šablono nuorodos, ištaisytos 2026-10-05 naudotojo prašymu): DPS LT sąlygų 4 priedo ir LT/EN paraiškos formos
#    pateikiamų dokumentų lentelės eilutės numeruotos tekstu 1, 2, 3, 4, 6, 7 (praleistas 5) - po 4 eilutės „6.“ -> „5.“, „7.“ -> „6.“; 4 eilutės tekstas
#    prasideda neuždarytu skliaustu „(Užpildyti sutikimai ...“ (ir EN „(Completed consents ...“) - skliaustas pašalinamas; LT sąlygose sutikimų
#    priedėliai - 6 priedo („Pirkimo sąlygų 6 priedo priedėlis Nr. 1 / Nr. 2“), todėl „5 priedo 1-2 priedėliai“ -> „6 priedo 1-2 priedėliai“ (LT/EN
#    pakete jie - 5 priedo, naudotojo sprendimas 2026-10-05, nekeičiama). Nuorodų į šios lentelės eilučių numerius šablonuose nėra; raudonas tekstas
#    nekeičiamas; pakartotinai - 0.
_PARAISKOS_FORMA = {'DPSK_LT_SALYGOS': True, 'DPSK_LTEN_PARAISKA': False}      # True - ir priedėlių priedo numeris


def _dps_paraiskos_forma(taisyk):
    import json as _json
    print("\nDPS SUKŪRIMO PARAIŠKOS FORMOS EILUTĖS (AD, 2026-10-23):")
    viso = 0
    for f, priedelis in _PARAISKOS_FORMA.items():
        path = TPL / (f + '.docx')
        with zipfile.ZipFile(path) as zin:
            infos = zin.infolist(); items = {n: zin.read(n) for n in zin.namelist()}
        xml = items['word/document.xml']
        segs = list(_VISOS_P_RE.finditer(xml))
        T = [_pastraipos_tekstas(m.group(0)) for m in segs]
        k4 = next((k for k, t in enumerate(T) if t.startswith('(Užpildyti sutikimai būti')), None)
        if k4 is None or _RAUD_RE.search(segs[k4].group(0)):
            continue
        kei = {k4: [(0, 1, '')]}
        m5 = _re.search(r'5 priedo 1-2 priedėliai', T[k4])
        if priedelis and m5:
            kei[k4].append((m5.start(), m5.start() + 1, '6'))
        ken = next((k for k in range(k4 + 1, min(k4 + 3, len(T))) if T[k].startswith('(Completed consents')), None)
        if ken is not None and not _RAUD_RE.search(segs[ken].group(0)):
            kei[ken] = [(0, 1, '')]
        nr = [k for k in range(k4 + 1, min(k4 + 20, len(T))) if _re.fullmatch(r'\d\.', T[k].strip())]
        if [T[k].strip() for k in nr[:2]] == ['6.', '7.']:
            for k, naujas in zip(nr[:2], ['5', '6']):
                s0 = T[k].index(T[k].strip()[0]); kei[k] = [(s0, s0 + 1, naujas)]
        nauji = {k: _keisk_pastraipa(segs[k].group(0), v) for k, v in kei.items()}
        for k in sorted(kei):
            print(f"  {f}.docx: pastraipa {k} „{T[k].strip()[:60]}“ -> „{_pastraipos_tekstas(nauji[k]).strip()[:60]}“")
        viso += len(kei)
        if not taisyk:
            continue
        for k in sorted(kei, reverse=True):
            m = segs[k]; xml = xml[:m.start()] + nauji[k] + xml[m.end():]
        items['word/document.xml'] = xml
        with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as zout:
            for info in infos:
                zout.writestr(info, items[info.filename])
        # tekstas - pagal reikšmę (sakiniai unikalūs), eilučių numeriai („6.“) - tik pagal pastraipos indeksą (kitaip pakistų ir kiti „6.“)
        pak, nrK = {}, [k for k in kei if _re.fullmatch(r'\d\.', T[k].strip())]
        for k in kei:
            if k in nrK:
                continue
            a, b = T[k], _pastraipos_tekstas(nauji[k]); pak[a] = b; pak[a.strip()] = b.strip()
        for zf in sorted((Path(__file__).parent / 'zemelapiai').glob('*.json')):
            raw = zf.read_text(encoding='utf-8')
            try:
                Z = _json.loads(raw)
            except Exception:
                continue
            if not isinstance(Z, dict) or Path(str(Z.get('sablonas', ''))).stem != f:
                continue
            n = [0]
            def keisk(v):
                if isinstance(v, str):
                    if v in pak: n[0] += 1; return pak[v]
                    return v
                if isinstance(v, list): return [keisk(x) for x in v]
                if isinstance(v, dict): return {a: keisk(b) for a, b in v.items()}
                return v
            Z = keisk(Z)
            for k in nrK:
                v = Z.get('paras', {}).get(str(k))
                if isinstance(v, str) and v.strip() == T[k].strip():
                    Z['paras'][str(k)] = _pastraipos_tekstas(nauji[k]) if v == T[k] else _pastraipos_tekstas(nauji[k]).strip(); n[0] += 1
            if n[0]:
                zf.write_text(_json.dumps(Z, ensure_ascii=False, indent=1) + ('\n' if raw.endswith('\n') else ''), encoding='utf-8')
                print(f"      {zf.name}: suderinta {n[0]} reiksmiu")
    return viso


# AE. ND LT/EN BPS eilutė „11.13.1.“ (2026-10-23, rado D2 numeracijos auditas - naudotojo užduotis „Prašau sutvarkyti ... numeracija ...
#    patikrinti, ar teisinga“): po „11.13. Jeigu Tiekėjas neatitinka ... kai yra abi šios sąlygos kartu:“ iškart eina „11.13.1.1.“ - trūksta
#    „11.13.1. Tiekėjas pateikė Perkančiajam subjektui informaciją apie tai, kad ėmėsi šių priemonių:“, nors 11.13.2 p. nurodo „BPS 11.13.1
#    punktą“, o ND LT BPS ši eilutė yra. Įterpiama to paties šablono 9.7.1 eilutės kopija (tas pats sakinys LT ir EN, kaip ND LT BPS 11.13.1 p.)
#    su numeriu „11.13.1.“; „11.13.2“ -> „11.13.2.“ (kaip kiti numeriai). Žemėlapio pastraipų indeksai po įterpimo - pastumiami; pakartotinai - 0.
_TR_RE = _re.compile(rb'<w:tr[ >](?:(?!<w:tr[ >]).)*?</w:tr>', _re.S)
_TC_RE = _re.compile(rb'<w:tc[ >].*?</w:tc>', _re.S)


def _nd_lten_11131(taisyk):
    import json as _json
    print("\nND LT/EN BPS EILUTĖ „11.13.1.“ (AE, 2026-10-23):")
    f = 'ND_LTEN_BPS'
    path = TPL / (f + '.docx')
    with zipfile.ZipFile(path) as zin:
        infos = zin.infolist(); items = {n: zin.read(n) for n in zin.namelist()}
    xml = items['word/document.xml']
    rows = list(_TR_RE.finditer(xml))
    L = [[_pastraipos_tekstas(c).strip() for c in _TC_RE.findall(r.group(0))] for r in rows]
    if any(x and x[0] == '11.13.1.' for x in L):
        return 0
    k97 = next((k for k, x in enumerate(L) if x[:2] == ['9.7.1.', 'Tiekėjas pateikė Perkančiajam subjektui informaciją apie tai, kad ėmėsi šių priemonių:']), None)
    k = next((k for k, x in enumerate(L) if x and x[0] == '11.13.1.1.'), None)
    if k97 is None or k is None or not (L[k - 1] and L[k - 1][0] == '11.13.'):
        print("  ND_LTEN_BPS.docx: eilučių nerasta - nekeičiama")
        return 0
    seg = _re.sub(rb'\sw14:(?:paraId|textId)="[^"]*"', b'', rows[k97].group(0))
    seg = _re.sub(rb'<w:bookmark(?:Start|End) [^>]*/>', b'', seg)   # žymės - originalo (kopijoje pasikartotų; AI)
    p0 = _P_RE.search(seg)
    t0 = _pastraipos_tekstas(p0.group(0)); s0 = t0.index('9.7.1')
    nauja = seg[:p0.start()] + _keisk_pastraipa(p0.group(0), [(s0, s0 + len('9.7.1'), '11.13.1')]) + seg[p0.end():]
    if _RAUD_RE.search(nauja):
        print("  ND_LTEN_BPS.docx: 9.7.1 eilutėje raudonas tekstas - nekeičiama")
        return 0
    # „11.13.2“ be taško
    k2 = next((j for j, x in enumerate(L) if x and x[0] == '11.13.2'), None)
    ins = len(_VISOS_P_RE.findall(xml[:rows[k].start()]))
    nauji = [_pastraipos_tekstas(m.group(0)).strip() for m in _VISOS_P_RE.finditer(nauja)]
    print(f"  {f}.docx: prieš „11.13.1.1.“ įterpta eilutė „11.13.1. {L[k97][1][:50]}...“ ({len(nauji)} pastraipos nuo {ins})")
    pak = 1
    if k2 is not None:
        r2 = rows[k2]; p2 = _P_RE.search(r2.group(0)); t2 = _pastraipos_tekstas(p2.group(0)); j2 = t2.index('11.13.2') + len('11.13.2')
        seg2 = r2.group(0)[:p2.start()] + _keisk_pastraipa(p2.group(0), [(j2, j2, '.')]) + r2.group(0)[p2.end():]
        k2p = len(_VISOS_P_RE.findall(xml[:r2.start()]))
        print(f"  {f}.docx: „11.13.2“ -> „11.13.2.“")
        pak += 1
    if not taisyk:
        return pak
    out = xml
    if k2 is not None:
        out = out[:r2.start()] + seg2 + out[r2.end():]
    out = out[:rows[k].start()] + nauja + out[rows[k].start():]
    items['word/document.xml'] = out
    with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as zout:
        for info in infos:
            zout.writestr(info, items[info.filename])
    zf = Path(__file__).parent / 'zemelapiai' / (f + '.json')
    raw = zf.read_text(encoding='utf-8'); Z = _json.loads(raw)
    for kk in ('blokai', 'vienetai', 'raudonosPastabos', 'intarpai'):
        if Z.get(kk):
            raise SystemExit(f"{zf.name}: {kk} netuščias - indeksų pastūmimas neįgyvendintas")
    P = Z['paras']; n = len(nauji); NP = {}
    for a, v in P.items():
        a = int(a)
        if k2 is not None and a == k2p:
            v = v + '.' if v == '11.13.2' else v
        NP[str(a + n if a >= ins else a)] = v
    for j, v in enumerate(nauji):
        NP[str(ins + j)] = v
    Z['paras'] = {str(a): NP[str(a)] for a in sorted(map(int, NP))}
    for e in Z.get('tuscios', []):
        if e.get('i', -1) >= ins:
            e['i'] += n
    zf.write_text(_json.dumps(Z, ensure_ascii=False, indent=1) + ('\n' if raw.endswith('\n') else ''), encoding='utf-8')
    print(f"      {zf.name}: pastraipų indeksai nuo {ins} pastumti +{n}, įrašytos naujos pastraipos")
    return pak


# AF. Lentelių numeriai (2026-10-23, D2 numeracijos auditas; redakcinės korekcijos - naudotojo leidimas 2026-10-05 ir užduotis patikrinti numeraciją):
#    1) SSD LT SPS - antra antraštė „4 lentelė“ (kitų reikalavimų lentelė, 6.1 p. „... nurodyti 5 lentelėje“) -> „5 lentelė“ (kaip kituose SPS);
#       antraštė raudona - generatorius ją palieka ar trina kartu su lentele (SEKIMO), tekstas ten ne raktas;
#    2) DPS konkretaus pirkimo LT pasiūlymo forma: lentelės 1, 2, 3, 5 (praleistas 4; LT/EN formoje - 4) - „5 lentelė“ ir „6.2. Mums žinoma, kad
#       5 lentelėje ...“ -> 4;
#    3) DPS sukūrimo LT/EN sąlygų 2 priedas (KVALIFIKACIJA): lentelės 1 ir 3 (praleista 2; LT sąlygų 2 priede - 1 ir 2), o 4.2 p. nurodo
#       „SPS 3 lentelės“ - DPS pakete SPS nėra: „3 lentelė/Table 3“ -> „2 lentelė/Table 2“, „nurodyti 3 lentelėje“ / „specified in Table 3“ -> 2,
#       „pagal SPS 3 lentelės reikalavimą“ -> „pagal šio priedo 2 lentelės reikalavimą“ (kaip LT sąlygų 2 priedo 7 p. „Šio priedo 2 lentelėje“),
#       „set out in SPC Table 3“ -> „set out in Table 2 of this Annex“. Raudonas tekstas keičiamas tik šiais žodžiais (spalva lieka), žemėlapiuose -
#       pastraipų tekstai ir raudonos dalys. Pakartotinai - 0.
_LENT_NR = {
    'SSD_LT_SPS': [(_re.compile(r'^(4) lentelė$'), '5', 1, lambda T, k: next((t for t in reversed(T[max(0, k - 4):k]) if t), '').startswith('6.1. Pirkime taikomi kiti reikalavimai, nurodyti 5 lentelėje'))],
    'DPSP_LT_PASIULYMAS': [(_re.compile(r'^(5) lentelė$'), '4', 1, None), (_re.compile(r'^6\.2\. Mums žinoma, kad (5) lentelėje nurodyta'), '4', 1, None)],
    'DPSK_LTEN_KVALIFIKACIJA': [(_re.compile(r'^(3 lentelė/Table 3)$'), '2 lentelė/Table 2', 1, None),
                                (_re.compile(r'žalieji reikalavimai, nurodyti (3) lentelėje'), '2', 1, None),
                                (_re.compile(r'environmental requirements specified in Table (3)\.'), '2', 1, None),
                                (_re.compile(r'Žaliuosius reikalavimus pagal (SPS 3) lentelės reikalavimą'), 'šio priedo 2', 1, None),
                                (_re.compile(r'according to the requirement set out in (SPC Table 3) (?:shall|must)'), 'Table 2 of this Annex', 1, None)],
}
_LENT_NR_RAUDONI = {'DPSK_LTEN_KVALIFIKACIJA': [('3 lentelė/Table 3', '2 lentelė/Table 2'), ('3 lentelėje', '2 lentelėje'), ('Table 3', 'Table 2'),
                                                ('pagal SPS 3 lentelės', 'pagal šio priedo 2 lentelės'), ('SPC Table 3', 'Table 2 of this Annex')]}


def _zemelapio_raudoni(f, poros):
    """Žemėlapio raudonų dalių (intarpai[].raudonas) tekstas - tie patys žodžiai kaip šablone (pastraipų tekstus suderina _su_zemelapiais)."""
    import json as _json
    for zf in sorted((Path(__file__).parent / 'zemelapiai').glob('*.json')):
        raw = zf.read_text(encoding='utf-8')
        try:
            Z = _json.loads(raw)
        except Exception:
            continue
        if not isinstance(Z, dict) or Path(str(Z.get('sablonas', ''))).stem != f:
            continue
        n = 0
        for e in Z.get('intarpai', []):
            r = e.get('raudonas')
            if not isinstance(r, str):
                continue
            r2 = r
            for a, b in poros:
                r2 = r2.replace(a, b)
            if r2 != r:
                e['raudonas'] = r2; n += 1
        if n:
            zf.write_text(_json.dumps(Z, ensure_ascii=False, indent=1) + ('\n' if raw.endswith('\n') else ''), encoding='utf-8')
            print(f"      {zf.name}: raudonų dalių suderinta {n}")


def _lenteliu_numeriai(taisyk):
    import json as _json
    print("\nLENTELIŲ NUMERIAI (AF, 2026-10-23):")
    viso = 0
    for f, taisykles in _LENT_NR.items():
        path = TPL / (f + '.docx')
        with zipfile.ZipFile(path) as zin:
            T = [_pastraipos_tekstas(m.group(0)).strip() for m in _VISOS_P_RE.finditer(zin.read('word/document.xml'))]
        # leidžiama - kelintas to paties teksto pasikartojimas (SSD: tik antra „4 lentelė“; fn indekso negauna)
        leisti, matyta = {}, {}
        for j, (rx, naujas, g, salyga) in enumerate(taisykles):
            leisti[j] = {(t, sum(1 for x in T[:k] if x == t)) for k, t in enumerate(T) if rx.search(t) and (salyga is None or salyga(T, k))}
        def fn(tekstas, seg, taisykles=taisykles, leisti=leisti, matyta=matyta):
            t = tekstas.strip()
            kelintas = matyta.get(t, 0); matyta[t] = kelintas + 1
            pak = []
            for j, (rx, naujas, g, salyga) in enumerate(taisykles):
                m = rx.search(t)
                if not m or (t, kelintas) not in leisti[j]:
                    continue
                o = len(tekstas) - len(tekstas.lstrip())
                s, e = m.span(g)
                pak.append((s + o, e + o, naujas))
            return pak
        # žemėlapis derinamas pagal pastraipos indeksą (ne pagal tekstą - SSD abi antraštės „4 lentelė“ vienodos)
        with zipfile.ZipFile(path) as zin:
            infos = zin.infolist(); items = {nm: zin.read(nm) for nm in zin.namelist()}
        items['word/document.xml'], n = _redaguok(items['word/document.xml'], fn)
        if not n:
            continue
        T2 = [_pastraipos_tekstas(m.group(0)).strip() for m in _VISOS_P_RE.finditer(items['word/document.xml'])]
        kur = [k for k in range(min(len(T), len(T2))) if T[k] != T2[k]]
        print(f"  {f}.docx: lentelės numeris - {n} (pastraipos {', '.join(map(str, kur))})")
        viso += n
        if not taisyk or len(T) != len(T2):
            continue
        with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as zout:
            for info in infos:
                zout.writestr(info, items[info.filename])
        for zf in sorted((Path(__file__).parent / 'zemelapiai').glob('*.json')):
            raw = zf.read_text(encoding='utf-8')
            try:
                Z = _json.loads(raw)
            except Exception:
                continue
            if not isinstance(Z, dict) or Path(str(Z.get('sablonas', ''))).stem != f:
                continue
            c = 0
            for k in kur:
                if Z['paras'].get(str(k)) == T[k]:
                    Z['paras'][str(k)] = T2[k]; c += 1
            for v in Z.values():
                for e in (v if isinstance(v, list) else []):
                    if isinstance(e, dict) and e.get('i') in kur and e.get('text') == T[e['i']]:
                        e['text'] = T2[e['i']]; c += 1
            zf.write_text(_json.dumps(Z, ensure_ascii=False, indent=1) + ('\n' if raw.endswith('\n') else ''), encoding='utf-8')
            print(f"      {zf.name}: suderinta {c} reiksmiu")
        if f in _LENT_NR_RAUDONI:
            _zemelapio_raudoni(f, _LENT_NR_RAUDONI[f])
    return viso


# AG. „priedelį“ -> „priedėlį“ (2026-10-23, D2 numeracijos auditas; rašybos klaida, naudotojo leidimas 2026-10-05): bendrų ūkio subjektų priedų
#    (LT ir LT/EN) pastaboje „... užpildant Pirkimo sąlygų N priedo 1 priedelį ir 2 priedelį.“ (dalis raudona - tik raidė keičiama, spalva lieka).
_PRIEDELI = [(_re.compile(r'pried(e)lį'), 'ė', 1)]


def _priedeli(taisyk):
    print("\n„PRIEDELĮ“ -> „PRIEDĖLĮ“ (AG, 2026-10-23):")
    n = _su_zemelapiais(_regex_pakeitimai(*_PRIEDELI), ['PRIEDAI_LT_SUBTIEKEJAI', 'PRIEDAI_LTEN_SUBTIEKEJAI'], '„priedėlį“', taisyk)
    if n and taisyk:
        for f in ('PRIEDAI_LT_SUBTIEKEJAI', 'PRIEDAI_LTEN_SUBTIEKEJAI'):
            _zemelapio_raudoni(f, [('priedelį', 'priedėlį')])
    return n


# AH. Nuorodos 3.7 punkte ir BPS 11.9.4 punkte (2026-10-23, rado penktoji naujo darbuotojo patikra T5-K3, T5-V1; nuorodų taisymas - kaip X,
#    naujo darbuotojo užduotis patikrinti numeraciją): TSD LT ir LT/EN SPS 3.7 p. „(jeigu Tiekėjas SPS 5 priede nebus nurodęs ...“ / „as indicated
#    in Annex 5 of the SPC“ - TSD priedų sąraše 5 yra Sutarties projektas, ūkio subjektų informacija - 6 (to paties punkto „SPS 6 priedo 2
#    priedėlį“); SSD LT BPS 11.9.4 p. „BPS 14.9.1 ir/ar 14.9.2 punktuose“ - SSD bendrųjų sąlygų skyrius 11 (11.9.5 p. ir SSD LT/EN BPS -
#    „11.9.1 ir/ar 11.9.2“). Pakartotinai - 0.
_NUORODOS_37 = {
    'TSD_LT_SPS': [(_re.compile(r'SPS (5) priede nebus nurodęs'), '6', 1)],
    'TSD_LTEN_SPS': [(_re.compile(r'SPS (5) priede nebus nurodęs'), '6', 1), (_re.compile(r'as indicated in Annex (5) of the SPC'), '6', 1)],
    'SSD_LT_BPS': [(_re.compile(r'patvirtinantį, kad BPS (14)\.9\.1 ir/ar (?:14)\.9\.2 punktuose'), '11', 1),
                   (_re.compile(r'patvirtinantį, kad BPS (?:11|14)\.9\.1 ir/ar (14)\.9\.2 punktuose'), '11', 1)],
}


def _nuorodos_37(taisyk):
    print("\nNUORODOS 3.7 P. IR BPS 11.9.4 P. (AH, 2026-10-23):")
    return sum(_su_zemelapiais(_regex_pakeitimai(*poros), [f], 'nuoroda', taisyk) for f, poros in _NUORODOS_37.items())


# AH (tęsinys). AKV LT SPS 3.7 p. (T5-K4): visa pastraipa raudona (nurodymas rengėjui), o geltonai pažymėtos koreguotinos vietos - kito pirkimo
#    reikšmės („SPS 2 lentelės 2, 3, 4 ir 6 punktų“, „SPS 4 priede“ - AKV sąraše 4 yra Sutarties projektas, „SPS 1 lentelės 1 ir/ar 2 punktui“ -
#    1 lentelė yra pašalinimo pagrindai); palikus punktą jos tapdavo juodu galutiniu tekstu. Pastraipa - kaip AK LT SPS 3.7 p. (tas pats LITGRID
#    šablono sakinys): juodas tekstas, raudonos pildomos vietos „X“, „SPS 5 priede“ (AKV sąraše 5 - ūkio subjektų informacija), „SPS 2 lentelės“;
#    pastraipos savybės, komentaras ir runų savybės (be spalvos ir žymėjimo) - AKV. Žemėlapyje - pildomų vietų pastraipa (intarpai), ne nurodymas.
def _akv_37(taisyk):
    import json as _json
    print("\nAKV LT SPS 3.7 P. (AH, 2026-10-23):")
    f = 'AKV_LT_SPS'
    path = TPL / (f + '.docx')
    with zipfile.ZipFile(path) as zin:
        infos = zin.infolist(); items = {n: zin.read(n) for n in zin.namelist()}
    xml = items['word/document.xml']
    segs = list(_VISOS_P_RE.finditer(xml))
    T = [_pastraipos_tekstas(m.group(0)) for m in segs]
    k = next((j for j, t in enumerate(T) if t.startswith('3.7.') and 'SPS 2 lentelės 2, 3, 4 ir 6 punktų' in t and 'SPS 4 priede nebus nurodęs' in t), None)
    if k is None:
        return 0
    seg = segs[k].group(0)
    pp = _re.search(rb'<w:pPr>.*?</w:pPr>', seg, _re.S).group(0)
    rpr = _re.search(rb'<w:r(?:\s[^>]*)?>\s*(<w:rPr>.*?</w:rPr>)', seg[len(pp):], _re.S).group(1)
    juod = _re.sub(rb'<w:color [^>]*/>|<w:highlight [^>]*/>', b'', rpr)
    raud = _rpr_tvarka(juod.replace(b'</w:rPr>', b'<w:color w:val="FF0000"/></w:rPr>'))   # ECMA-376 tvarka (AI)
    ra = lambda t, r: b'<w:r>' + r + b'<w:t xml:space="preserve">' + _esc(t).encode('utf-8') + b'</w:t></w:r>'
    cs = _re.search(rb'<w:commentRangeStart [^>]*/>', seg).group(0); ce = _re.search(rb'<w:commentRangeEnd [^>]*/>', seg).group(0)
    cr = _re.search(rb'<w:r(?:\s[^>]*)?>(?:(?!</w:r>).)*<w:commentReference [^>]*/>\s*</w:r>', seg, _re.S).group(0)
    D = [('3.7. ', 0), ('Tiekėjas, kurio bus prašoma pateikti kvalifikaciją pagrindžiančius dokumentus, su kvalifikacijos dokumentais turi pateikti įrodymus '
          '(išrašus iš darbo sutarčių ar pan., kuriuose matytųsi vardas, pavardė, sutarties data), jog SPS 2 lentelės ', 0), ('X, X, X ', 1), ('ir ', 0), ('X', 1),
         (' punktų reikalavimams pagrįsti siūlomi specialistai yra Tiekėjo/Tiekėjų grupės nario arba Ūkio subjekto, kurio pajėgumais remiamasi grindžiant '
          'atitiktį Kvalifikacijos reikalavimams, darbuotojai (jeigu Tiekėjas SPS 5 priede nebus nurodęs, kad SPS 2 lentelės ', 0), ('X', 1), (' ir/ar ', 0),
         ('X', 1), (' ir/ar ', 0), ('X', 1), (' ir/ar ', 0), ('X', 1), (' punktui pagrįsti pasitelkia Kvazisubtiekėjus).', 0)]
    pradzia = _re.match(rb'<w:p(?:\s[^>]*)?>', seg).group(0)
    kunas = ra(*D[0][:1], juod) + cs + b''.join(ra(t, raud if r else juod) for t, r in D[1:]) + ce + cr
    nauja = pradzia + pp + kunas + b'</w:p>'
    naujas_t = _pastraipos_tekstas(nauja)
    print(f"  {f}.docx: pastraipa {k} -> „{naujas_t[:90]}...“")
    if not taisyk:
        return 1
    m = segs[k]
    items['word/document.xml'] = xml[:m.start()] + nauja + xml[m.end():]
    with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as zout:
        for info in infos:
            zout.writestr(info, items[info.filename])
    zf = Path(__file__).parent / 'zemelapiai' / (f + '.json')
    raw = zf.read_text(encoding='utf-8'); Z = _json.loads(raw)
    Z['paras'][str(k)] = naujas_t.strip()
    Z['raudonosPastabos'] = [e for e in Z.get('raudonosPastabos', []) if e.get('i') != k]
    Z['intarpai'] = sorted([e for e in Z.get('intarpai', []) if e.get('i') != k] + [{'i': k, 'text': naujas_t.strip(), 'raudonas': 'X, X, X XXXXX'}], key=lambda e: e['i'])
    zf.write_text(_json.dumps(Z, ensure_ascii=False, indent=1) + ('\n' if raw.endswith('\n') else ''), encoding='utf-8')
    print(f"      {zf.name}: pastraipa {k} - pildomų vietų (intarpai), ne nurodymas")
    return 1


# AK. S-SD SPS nacionalinio saugumo lentelės eilutė (2026-10-24, išorinio testavimo radinys - „S-SD paketuose lieka paraiškos sąvoka“; redakcinė
#    korekcija - naudotojo leidimas 2026-10-05): SSD LT SPS „Atitikimas reikalavimui turi būti deklaruojamas Paraiškoje ir Pasiūlyme (SPS 1 priedas).“ -
#    supaprastintose skelbiamose derybose paraiškų etapo nėra (SSD BPS sąvokos „Paraiška“ neturi), o visos kitos tos pačios lentelės eilutės ir SSD LT/EN
#    SPS (lietuviškas ir angliškas stulpelis) - „... deklaruojamas Pasiūlyme (SPS 1 priedas).“. TSD SPS sakinys teisingas (paraiškų etapas yra) - nekeičiamas.
#    Raudonas „SPS 1 priedas“ nekeičiamas; lauko raktas pervadinamas modulyje (RAKTU_PERVADINIMAI). Pakartotinai - 0.
_SSD_PARAISKA = [(_re.compile(r'deklaruojamas (Paraiškoje ir )Pasiūlyme \('), '', 1)]
_AK_RAUDONI = []


def _ssd_paraiska(taisyk):
    print("\nS-SD SPS „Paraiškoje ir Pasiūlyme“ -> „Pasiūlyme“ (AK, 2026-10-24):")
    n = _su_zemelapiais(_be_raudono(_SSD_PARAISKA, _AK_RAUDONI), ['SSD_LT_SPS'], 'S-SD „Pasiūlyme“', taisyk)
    for t in _AK_RAUDONI:
        print("      raudonas tekstas - nelieciama: ..." + t)
    return n


# AJ. Pasiūlymo ir paraiškos formų numeracija (2026-10-23, naudotojo užduotis „automatizuokite formų taisykles visoms formoms“ - formų punktai
#    pernumeruojami generuojant, todėl šablono numeriai ir nuorodos turi būti teisingi; redakcinės korekcijos - naudotojo leidimas 2026-10-05):
#    AK, MVP, ND, TSD LT/EN pasiūlymo formų lentelės antraštė „1.4.1. lentelė / Table 1.4.1.“ - po 1.5.1 punkto „Detali informacija pateikiama
#    lentelėje“ (pasiūlymo formoje nesaugių elektrinių punktas - 1.5; paraiškos formoje - 1.4, ten antraštė teisinga); TSD LT paraiškos (b)
#    papunktyje „Paraoškos 1.8 punkto“ - rašybos klaida; DPSP LT pasiūlymo formos „b) mano atstovaujamas ...“ - be skliausto (kiti papunkčiai
#    „(a)“, „(c)“, „(d)“); MVP LT/EN numerio langelyje „1.10“ - be taško (kiti „1.9.“, „1.11.“); AKV LT pasiūlymo formos (b) papunktis
#    „Pasiūlymo 1.8 punkto a) papunktyje“ - Rusijos dalyvavimo punktas yra 1.9 (to paties šablono (c), (d) ir AK forma - „1.9“). Pakartotinai - 0.
_FORMU_NUMERIAI = {
    'AK_LTEN_PASIULYMAS': [(_re.compile(r'^(1\.4\.1)\. lentelė / Table (?:1\.4\.1)\.$'), '1.5.1', 1), (_re.compile(r'^1\.[45]\.1\. lentelė / Table (1\.4\.1)\.$'), '1.5.1', 1)],
    'MVP_LTEN_PASIULYMAS': [(_re.compile(r'^(1\.4\.1)\. lentelė / Table (?:1\.4\.1)\.$'), '1.5.1', 1), (_re.compile(r'^1\.[45]\.1\. lentelė / Table (1\.4\.1)\.$'), '1.5.1', 1),
                            (_re.compile(r'^1\.10()$'), '.', 1)],
    'ND_LTEN_PASIULYMAS': [(_re.compile(r'^(1\.4\.1)\. lentelė / Table (?:1\.4\.1)\.$'), '1.5.1', 1), (_re.compile(r'^1\.[45]\.1\. lentelė / Table (1\.4\.1)\.$'), '1.5.1', 1)],
    'TSD_LTEN_PASIULYMAS': [(_re.compile(r'^(1\.4\.1)\. lentelė / Table (?:1\.4\.1)\.$'), '1.5.1', 1), (_re.compile(r'^1\.[45]\.1\. lentelė / Table (1\.4\.1)\.$'), '1.5.1', 1)],
    'TSD_LT_PARAISKA': [(_re.compile(r'Para(o)škos 1\.\d punkto'), 'i', 1)],
    'DPSP_LT_PASIULYMAS': [(_re.compile(r'^\t*()b\) mano atstovaujamas Tiekėjas'), '(', 1)],
    'AKV_LT_PASIULYMAS': [(_re.compile(r'priklauso Pasiūlymo 1\.(8) punkto a\) papunktyje'), '9', 1)],
}


# AL. „Contracting Authority“ PĮ šablonų anglų tekste (2026-10-24, naudotojo „tęskime visus kitus tobulinimus“ - pritarta siūlymui; paketo patikra
#    `rezimo_savokos` rado 6 pastraipas): MVP LT/EN BPS (5 sąvokų apibrėžimai) ir DPS konkretaus pirkimo LT/EN sąlygos (subtiekėjų pastraipa) -
#    lietuviškai tose pačiose vietose „Perkantysis subjektas“, o kitur tuose pačiuose šablonuose angliškai - „Contracting Entity“ (PĮ terminas;
#    „Contracting Authority“ - VPĮ perkančioji organizacija). Raudonas tekstas nekeičiamas. Pakartotinai - 0.
_CONTRACTING = [(_re.compile(r'Contracting (Authority)'), 'Entity', 1)]
_AL_RAUDONI = []


def _contracting_entity(taisyk):
    print("\nPĮ šablonuose „Contracting Authority“ -> „Contracting Entity“ (AL, 2026-10-24):")
    n = _su_zemelapiais(_be_raudono(_CONTRACTING, _AL_RAUDONI), ['MVP_LTEN_BPS', 'DPSP_LTEN_SALYGOS'], '„Contracting Entity“', taisyk)
    for t in _AL_RAUDONI:
        print("      raudonas tekstas - nelieciama: ..." + t)
    return n


# AM. Šeštoji naujo darbuotojo patikra (2026-10-24; redakcinės korekcijos - naudotojo leidimas 2026-10-05):
#    (1) TSD ir ND LT/EN pasiūlymo formų c) papunktyje „Tender’’s section 1.9.“ - dvi kabutės (a ir b papunkčiuose - viena), todėl formos
#        pernumeravimas šios nuorodos nerasdavo (T6-K1; generatoriaus taisyklė priima ir abi formas);
#    (2) AL tęsinys - PĮ šablonų anglų tekste mažąja raide „contracting authority / authorities“ (AK, SSD, ND LT/EN SPS pastaba apie pažymas,
#        MVP LT/EN BPS sutarties sąvoka) -> „contracting entity / entities“, kaip kitur tuose pačiuose šablonuose (T6-V2). Raudonas tekstas nekeičiamas.
_T6_KABUTES = [(_re.compile(r'Tender’(’)s section'), '', 1)]
_T6_AUTHORITY = [(_re.compile(r'contracting (authorit(?:y|ies))'), lambda m: 'entities' if m.group(1).endswith('ies') else 'entity', 1)]
_AM_RAUDONI = []


def _t6_korekcijos(taisyk):
    print("\nŠeštoji patikra: „Tender’’s“ ir „contracting authority“ (AM, 2026-10-24):")
    n = _su_zemelapiais(_be_raudono(_T6_KABUTES, _AM_RAUDONI), ['TSD_LTEN_PASIULYMAS', 'ND_LTEN_PASIULYMAS'], '„Tender’s“', taisyk)
    n += _su_zemelapiais(_be_raudono(_T6_AUTHORITY, _AM_RAUDONI), ['AK_LTEN_SPS', 'SSD_LTEN_SPS', 'ND_LTEN_SPS', 'TSD_LTEN_SPS', 'MVP_LTEN_SPS',
        'AK_LTEN_BPS', 'SSD_LTEN_BPS', 'ND_LTEN_BPS', 'TSD_LTEN_BPS', 'MVP_LTEN_BPS', 'DPSK_LTEN_SALYGOS', 'DPSP_LTEN_SALYGOS'], '„contracting entity“', taisyk)
    for t in _AM_RAUDONI:
        print("      raudonas tekstas - nelieciama: ..." + t)
    return n


# AN. Septintoji naujo darbuotojo patikra (2026-10-24; redakcinės korekcijos - naudotojo leidimas 2026-10-05):
#    (1) „..., ar/ar Kvazisubtiekėjo sutikimą būti įdarbintu“ -> „ir/ar“, kaip AK LT SPS (9 šablonai ir sena TPS forma);
#    (2) „and/ot the qualification“ -> „and/or“ (TSD LT/EN SPS, TPS forma); (3) ND LT SPS 5.3 p. „(jeigu bus vykdomas Derybos ... Galutinį
#    pasiūlymą.“ - neuždarytas skliaustas ir derinimas -> „(jeigu bus vykdomos Derybos ... Galutinį pasiūlymą).“; (4) ND LT/EN SPS 1.5 ir 1.6 p.
#    „In accordance with to Article“, „Regarding to Article“ -> „In accordance with Article“ (LT abiejuose - „Vadovaujantis“); (5) tarpas prieš
#    tašką „Tenders .“ (ND LT/EN SPS, AK ir SSD LT/EN BPS) ir AK LT/EN BPS „submission ofr Tenders“; (6) nacionalinio saugumo deklaracijos
#    sakinys angliškai „in accordance with the SPS Annex C form“ (AK, MVP, SSD, TSD LT/EN SPS, sena TPS forma): „C“ - ne pildoma vieta, todėl dokumente
#    likdavo „Annex C“, nors lietuviškai įrašomas tikras priedo numeris -> „in accordance with the form of Annex N to the SPC“ (N - to paties
#    šablono SPS priedų sąrašo deklaracijos eilutė; generuojant perrašo priedų pernumeravimas, kaip kitas „Annex N to the SPC“ nuorodas);
#    ND LT/EN - „the SPS Annex X form“ -> „the form of Annex X to the SPC“ (X lieka pildoma vieta, kaip lietuviškai); (7) rasta tikrinant:
#    MVP LT/EN pasiūlymo formos „nacionaliniam saugumui,  , kai“ ir TSD LT/EN paraiškos formos „konfidenciali, , atitinkamus“, „visą. Paraiškos“ -
#    perteklinis kablelis ir taškas (kaip AK ir TSD pasiūlymo formose). Raudonas tekstas keičiamas tik (2) ir (6) - jie keičia ne sąlygų ar
#    nurodymų žodžius, pagal kuriuos generatorius randa vietas.
_AN_AR = [(_re.compile(r'Pirkime, (ar)/ar Kvazisubtiekėjo sutikimą'), 'ir', 1)]
_AN_AND = [(_re.compile(r'and/o(t) the qualification'), 'r', 1)]
_AN_ND53 = [(_re.compile(r'\(jeigu bus (vykdomas) Derybos'), 'vykdomos', 1),
            (_re.compile(r'\(jeigu bus vykdom(?:as|os) Derybos ir po Derybų bus prašoma pateikti Galutinį pasiūlymą()\.'), ')', 1)]
_AN_ND15 = [(_re.compile(r'^In accordance with( to) Article 80'), '', 1), (_re.compile(r'^(Regarding to) Article 80'), 'In accordance with', 1)]
_AN_TASKAS = [(_re.compile(r'submission of(r)? Tenders( )\.'), '', 2), (_re.compile(r'submission (ofr) Tenders'), 'of', 1)]
_AN_FORMOS = {'MVP_LTEN_PASIULYMAS': [(_re.compile(r'nacionaliniam saugumui,(\s+,) kai sandorio'), '', 1)],
               'TSD_LTEN_PARAISKA': [(_re.compile(r'konfidenciali,( ,) atitinkamus'), '', 1), (_re.compile(r'Bet kokiu atveju, visą(\.) Paraiškos'), '', 1)]}
_AN_DEKL = {'AK_LTEN_SPS': '6', 'MVP_LTEN_SPS': '6', 'SSD_LTEN_SPS': '6', 'TSD_LTEN_SPS': '7', 'TPS_forma': '7'}
_AN_RAUDONI = []


def _t7_korekcijos(taisyk):
    print("\nSeptintoji patikra: rašyba ir deklaracijos priedas angliškai (AN, 2026-10-24):")
    n = _su_zemelapiais(_be_raudono(_AN_AR, _AN_RAUDONI), ['AK_LTEN_SPS', 'MVP_LTEN_SPS', 'ND_LTEN_SPS', 'ND_LT_SPS', 'SSD_LTEN_SPS',
        'SSD_LT_SPS', 'TSD_LTEN_SPS', 'TSD_LT_SPS', 'TPS_forma'], '„ir/ar Kvazisubtiekėjo“', taisyk)
    n += _su_zemelapiais(_regex_pakeitimai(*_AN_AND), ['TSD_LTEN_SPS', 'TPS_forma'], '„and/or“', taisyk)
    if taisyk:
        for f in ['TSD_LTEN_SPS', 'TPS_forma']:
            _zemelapio_raudoni(f, [('and/ot the qualification', 'and/or the qualification')])
    n += _su_zemelapiais(_be_raudono(_AN_ND53, _AN_RAUDONI), ['ND_LT_SPS'], 'ND 5.3 skliaustas', taisyk)
    n += _su_zemelapiais(_be_raudono(_AN_ND15, _AN_RAUDONI), ['ND_LTEN_SPS'], 'ND 1.5-1.6 „In accordance with“', taisyk)
    n += _su_zemelapiais(_be_raudono(_AN_TASKAS, _AN_RAUDONI), ['ND_LTEN_SPS', 'AK_LTEN_BPS', 'SSD_LTEN_BPS'], '„Tenders.“', taisyk)
    for f, nr in _AN_DEKL.items():
        poros = [(_re.compile(r'Requirements in accordance with (the SPS Annex C form)\.'), 'the form of Annex ' + nr + ' to the SPC', 1)]
        n += _su_zemelapiais(_regex_pakeitimai(*poros), [f], 'deklaracijos priedas', taisyk)
        if taisyk:
            _zemelapio_raudoni(f, [('the SPS Annex C form', 'the form of Annex ' + nr + ' to the SPC')])
    for f, poros in _AN_FORMOS.items():
        n += _su_zemelapiais(_be_raudono(poros, _AN_RAUDONI), [f], 'skyryba', taisyk)
    nd = [(_re.compile(r'Requirements in accordance with (the SPS Annex )X form'), 'the form of Annex ', 1),
          (_re.compile(r'Requirements in accordance with the SPS Annex X( form)'), ' to the SPC', 1)]
    n += _su_zemelapiais(_regex_pakeitimai(*nd), ['ND_LTEN_SPS'], 'deklaracijos priedas', taisyk)
    if taisyk:
        _zemelapio_raudoni('ND_LTEN_SPS', [('the SPS Annex X form', 'the form of Annex X to the SPC')])
    for t in _AN_RAUDONI:
        print("      raudonas tekstas - nelieciama: ..." + t)
    return n


# AO. Naudotojo sprendimai po septintosios naujo darbuotojo patikros (2026-10-25: „vadovaujamės pagal LT variantą“, „taip, reikia tokios
#    išlygos“, 7.1 p. - „laukiu jūsų logiškos rekomendacijos“):
#    (1) dvikalbių SPS užtikrinimo pareikalavimo pagrindas (x.2.4 p.) angliškai - kaip lietuviškai („nepateikia ... Sutarties įvykdymo
#        užtikrinimo originalo ir projektuotojo ... (poliso) kopijos“): „the original of the Procurement Contract security and a copy of the
#        designer’s ... (policy) specified in the Procurement documents“ (buvo „a copy of the Procurement Contract security and the designer’s ...
#        and the list of managers“); iš laimėtojo prašomų dokumentų sąraše (x.2 p.) angliškai be „and the list of managers“ (lietuviškai vadovų
#        sąrašo nėra), DPS konkretaus pirkimo LT/EN sąlygose - ir be pašalinimo pagrindų ir kvalifikacijos dokumentų (lietuviškai jų nėra);
#    (2) „The application must be submitted by means of CPP IS.“ -> „The request must be submitted ...“ (lietuviškai - „Prašymas turi būti
#        pateiktas CVP IS priemonėmis.“; AK, ND, SSD, TSD LT/EN BPS ir ND LT/EN SPS 1.7 p.);
#    (3) ND SPS 5.3 p. (LT ir LT/EN) - PĮ 75 str. 3 d. išlyga: „Vadovaujantis Pirkimų įstatymo 75 str. 3 dalimi, Perkantysis subjektas gali
#        nesiderėti ir sudaryti Sutartį su Pirminį pasiūlymą pateikusiu Tiekėju.“ (e-tar 2026-10-24: tokia galimybė - jei nurodyta pirkimo
#        dokumentuose; BPS jau nustato, kad neatvykusio ar galutinio nepateikusio tiekėjo pirminis pasiūlymas vertinamas kaip galutinis);
#    (4) ND SPS 7.1 p. (LT ir LT/EN) pasiūlymo galiojimo užtikrinimas - kartu su Pirminiu pasiūlymu (kaip LITGRID MVP LT SPS su derybomis):
#        neskelbiamose derybose pirminis pasiūlymas gali tapti galutiniu (1.5 p., 5.3 p. išlyga, BPS), o užtikrinimas su galutiniu pasiūlymu
#        tada nebūtų pateiktas niekada; originalas - iki Pirminių pasiūlymų termino, galiojimas - nuo Pirminių pasiūlymų termino, o jei bus
#        prašoma Galutinio pasiūlymo - tiek pat dienų po Galutinių pasiūlymų termino (prireikus pratęsiama ir pateikiama su Galutiniu).
_AO_X24 = [(_re.compile(r'(a copy of the Procurement Contract security and the designer)([’\'])s compulsory civil liability insurance certificate \(policy\) specified in the Procurement documents( and the list of managers)'),
            None, 0)]
_AO_SAR = [(_re.compile(r'certificate \(policy\)( and the list of managers)(?=,| fails)'), '', 1)]
_AO_DPSP = [(_re.compile(r'does not submit (the documents substantiating the absence of exclusion grounds and/ o r qualification, and / or other requirements, )the original of Contract performance guarantee'), '', 1)]
_AO_PRASYMAS = [(_re.compile(r'The (application) must be submitted by means of CPP IS\.'), 'request', 1)]
_AO_53 = [(_re.compile(r'bus prašoma (?:pateikti Galutinį pasiūlymą|Galutinio pasiūlymo)\)\.()(?! Vadovaujantis Pirkimų įstatymo 75)'), ' Vadovaujantis Pirkimų įstatymo 75 str. 3 dalimi, Perkantysis subjektas gali nesiderėti ir sudaryti Sutartį su Pirminį pasiūlymą pateikusiu Tiekėju.', 1),
          (_re.compile(r'the Final Tender will be requested after the Negotiations\)\.()(?! In accordance with Article 75)'), ' In accordance with Article 75 (3) of the Procurement Law, the Contracting Entity may decide not to negotiate and conclude the Contract with the Supplier who submitted the Initial Tender.', 1)]
_AO_71_PRIEDAS_LT = ' Jeigu bus prašoma pateikti Galutinį pasiūlymą, banko garantija turi galioti tiek pat dienų po Galutinių pasiūlymų pateikimo termino pabaigos; prireikus Tiekėjas ją pratęsia ir pratęsimą pateikia kartu su Galutiniu pasiūlymu.'
_AO_71_PRIEDAS_EN = ' If the Final Tender is requested, the bank guarantee must remain valid for the same number of days after the deadline for submission of Final Tenders; if necessary, the Supplier shall extend it and submit the extension together with the Final Tender.'
_AO_71 = [(_re.compile(r'^(?:7\.1\. )?Kartu su (Galutiniu) pasiūlymu Tiekėjas privalo pateikti'), 'Pirminiu', 1),
          (_re.compile(r'Pasiūlymo galiojimo užtikrinimo originalą privalo pateikti užklijuotame voke iki (Galutinių) pasiūlymų pateikimo termino pabaigos'), 'Pirminių', 1),
          (_re.compile(r'Banko garantija turi galioti ne trumpiau kaip \d+ dienas po (Galutinių) pasiūlymų pateikimo termino pabaigos'), 'Pirminių', 1),
          (_re.compile(r'Banko garantija turi galioti ne trumpiau kaip \d+ dienas po Galutinių pasiūlymų pateikimo termino pabaigos ir joje turi būti nurodytas garantijos galiojimo terminas\.()(?! Jeigu bus prašoma)'), _AO_71_PRIEDAS_LT, 1),
          (_re.compile(r'Jeigu bus prašoma pateikti Galutinį pasiūlymą, (B)anko garantija turi galioti tiek pat'), 'b', 1),
          (_re.compile(r'^Together with the (Final) Tender, the Supplier must provide Tender security'), 'Initial', 1),
          (_re.compile(r'Tender security in a sealed envelope before the deadline for submission of (Final) Tenders'), 'Initial', 1),
          (_re.compile(r'must be valid for at least \d+ days after the deadline for submission of (Final) Tenders'), 'Initial', 1),
          (_re.compile(r'must be valid for at least \d+ days after the deadline for submission of Final Tenders and must specify the term of validity of the guarantee\.()(?! If the Final Tender)'), _AO_71_PRIEDAS_EN, 1)]


def _ao_x24(m):
    return 'the original of the Procurement Contract security and a copy of the designer' + m.group(2) + 's compulsory civil liability insurance certificate (policy) specified in the Procurement documents'


def _ao_zemelapiu_raudoni(f, poros):
    """Žemėlapio raudonų dalių tekstas - reguliariosiomis išraiškomis (kaip _zemelapio_raudoni, bet ir tarpams tarp raudonų atkarpų)."""
    import json as _json
    for zf in sorted((Path(__file__).parent / 'zemelapiai').glob('*.json')):
        raw = zf.read_text(encoding='utf-8')
        try:
            Z = _json.loads(raw)
        except Exception:
            continue
        if not isinstance(Z, dict) or Path(str(Z.get('sablonas', ''))).stem != f:
            continue
        n = 0
        for e in Z.get('intarpai', []):
            r = e.get('raudonas')
            if not isinstance(r, str):
                continue
            r2 = r
            for rx, b in poros:
                r2 = rx.sub(b, r2)
            if r2 != r:
                e['raudonas'] = r2; n += 1
        if n:
            zf.write_text(_json.dumps(Z, ensure_ascii=False, indent=1) + ('\n' if raw.endswith('\n') else ''), encoding='utf-8')
            print(f"      {zf.name}: raudonų dalių suderinta {n}")


def _ao_sprendimai(taisyk):
    print("\nNaudotojo sprendimai po septintosios patikros (AO, 2026-10-25):")
    sps = ['AK_LTEN_SPS', 'MVP_LTEN_SPS', 'ND_LTEN_SPS', 'SSD_LTEN_SPS', 'TSD_LTEN_SPS']
    x24 = [(_AO_X24[0][0], _ao_x24, 0)]
    n = _su_zemelapiais(_regex_pakeitimai(*x24), sps, 'x.2.4 p. EN kaip LT', taisyk)
    n += _su_zemelapiais(_regex_pakeitimai(*_AO_SAR), sps + ['DPSP_LTEN_SALYGOS'], 'x.2 p. EN be vadovų sąrašo', taisyk)
    n += _su_zemelapiais(_regex_pakeitimai(*_AO_DPSP), ['DPSP_LTEN_SALYGOS'], 'DPS x.2 p. EN kaip LT', taisyk)
    n += _su_zemelapiais(_regex_pakeitimai(*_AO_PRASYMAS), ['AK_LTEN_BPS', 'ND_LTEN_BPS', 'SSD_LTEN_BPS', 'TSD_LTEN_BPS', 'ND_LTEN_SPS'], '„The request must be submitted“', taisyk)
    n += _su_zemelapiais(_regex_pakeitimai(*_AO_53), ['ND_LT_SPS', 'ND_LTEN_SPS'], 'ND 5.3 p. - PĮ 75 str. 3 d. išlyga', taisyk)
    n += _su_zemelapiais(_regex_pakeitimai(*_AO_71), ['ND_LT_SPS', 'ND_LTEN_SPS'], 'ND 7.1 p. - užtikrinimas su Pirminiu pasiūlymu', taisyk)
    if taisyk:
        for f in sps:
            _ao_zemelapiu_raudoni(f, [(_AO_X24[0][0], _ao_x24), (_re.compile(r'certificate \(policy\) and the list of managers'), 'certificate (policy)')])
        _ao_zemelapiu_raudoni('DPSP_LTEN_SALYGOS', [(_re.compile(r'certificate \(policy\) and the list of managers'), 'certificate (policy)'),
            (_re.compile(r'does not submit the documents substantiating the absence of exclusion grounds and/\s*o\s*r qualification, and\s*/\s*or other requirements, the original'), 'does not submit the original')])
        for f in ['AK_LTEN_BPS', 'ND_LTEN_BPS', 'SSD_LTEN_BPS', 'TSD_LTEN_BPS', 'ND_LTEN_SPS']:
            _ao_zemelapiu_raudoni(f, [(_re.compile(r'The application must be submitted by means of CPP IS'), 'The request must be submitted by means of CPP IS')])
        for f in ['ND_LT_SPS', 'ND_LTEN_SPS']:
            _ao_zemelapiu_raudoni(f, [(_re.compile(r'Kartu su Galutiniu pasiūlymu Tiekėjas'), 'Kartu su Pirminiu pasiūlymu Tiekėjas'),
                (_re.compile(r'iki Galutinių pasiūlymų pateikimo termino pabaigos adresu'), 'iki Pirminių pasiūlymų pateikimo termino pabaigos adresu'),
                (_re.compile(r'(ne trumpiau kaip \d+ dienas po )Galutinių( pasiūlymų pateikimo termino pabaigos ir joje turi būti nurodytas garantijos galiojimo terminas\.)'), r'\1Pirminių\2' + _AO_71_PRIEDAS_LT),
                (_re.compile(r'Together with the Final Tender, the Supplier'), 'Together with the Initial Tender, the Supplier'),
                (_re.compile(r'before the deadline for submission of Final Tenders to address'), 'before the deadline for submission of Initial Tenders to address'),
                (_re.compile(r'(at least \d+ days after the deadline for submission of )Final( Tenders and must specify the term of validity of the guarantee\.)'), r'\1Initial\2' + _AO_71_PRIEDAS_EN)])
    return n


# AP. Naudotojo sprendimai 2026-10-25 (po AO; atsakymai į likusius klausimus):
#    1) „vadovaujamės pagal LT variantą“ (T7-D3 principas) - LT/EN pasiūlymo formų nacionalinio saugumo atmetimo pagrindas: lietuviškai
#       „... šios dalies 1.8.1 ir 1.8.2 punktuose nurodyti subjektai ...“, angliškai buvo „... specified in Clauses 1.8.1. and / or 1.8.2. of the GPC“
#       (GPC - bendrosios pirkimo sąlygos, ne ši forma; „ir“, ne „ir / arba“) -> „... specified in Clauses 1.8.1 and 1.8.2 of this section“
#       (DPSP - 1.5.1 ir 1.5.2); formų pernumeravimas (10g) „Clauses N and M“ atpažįsta.
#    2) SSD ir TSD SPS (LT ir LT/EN) pasiūlymo galiojimo užtikrinimas - kaip ND (AO): tų pačių šablonų BPS „Tiekėjo, ... nepateikusio Galutinio
#       pasiūlymo, pateiktas Pirminis pasiūlymas bus vertinamas kaip Galutinis“ - su Galutiniu pateiktas užtikrinimas tada nebūtų pateiktas niekada.
#    3) Derybų forma (derėtinos sąlygos, LT ir LT/EN): juodai įrašyti kito pirkimo sutarties punktai „2.3 – 2.8, 3.1., 9.4.-9.6. bei 10.1“
#       (EN „2.3 - 2.8, 3.1., 9.4.-9.6. and 10.1“) -> pildoma vieta „___“ (2 žingsnio klausimas, GP_LAUKAI.TIPAI „deretinu-punktai“; EN - laukas
#       prie lietuviško klausimo). Pakartotinai - 0.
def _ap_gpc(m):
    return m.group(1) + ' and ' + m.group(3) + ' of this section'


_AP_GPC = [(_re.compile(r'(entities specified in Clauses \d+(?:\.\d+)+)\.?( and\s*/\s*or )(\d+(?:\.\d+)+)\.?( of the GPC)'), _ap_gpc, 0)]
_AP_71 = [(_re.compile(r'^(?:\d+\.1\. )?Kartu su (Galutiniu) pasiūlymu Tiekėjas privalo pateikti'), 'Pirminiu', 1)] + _AO_71[1:]
_AP_DER = [(_re.compile(r'Specialiųjų Sutarties sąlygų (2\.3 – 2\.8, 3\.1\., 9\.4\.-9\.6\. bei 10\.1) punktams'), '___', 1),
           (_re.compile(r'Technical Specification and Clauses (2\.3 - 2\.8, 3\.1\., 9\.4\.-9\.6\. and 10\.1) of the Special Conditions'), '___', 1)]
_AP_DER_LT = 'Specialiųjų Sutarties sąlygų ___ punktams'
_AP_DER_EN = 'Technical Specification and Clauses ___ of the Special Conditions'


def _ap_tuscios(f, kalba):
    """Derybų formos žemėlapis: nauja pildoma vieta „___“ (tuscios); LT/EN - angliška vieta su lietuviška pora (EN laukas prie LT klausimo)."""
    import json as _json
    zf = Path(__file__).parent / 'zemelapiai' / (f + '.json')
    raw = zf.read_text(encoding='utf-8'); Z = _json.loads(raw)
    P = {int(k): v for k, v in Z['paras'].items()}
    lt = next((i for i, t in P.items() if _AP_DER_LT in t), None)
    en = next((i for i, t in P.items() if _AP_DER_EN in t), None) if kalba == 'LTEN' else None
    if lt is None or (kalba == 'LTEN' and en is None):
        sys.exit(f'{f}: derybų formos pastraipos nerastos')
    T = [e for e in Z.get('tuscios', []) if e.get('i') not in (lt, en)]
    T.append({'i': lt, 'text': P[lt]})
    if en is not None:
        T.append({'i': en, 'text': P[en], 'pora': lt, 'poraTipas': 'ai'})
    T.sort(key=lambda e: e['i'])
    if T != Z.get('tuscios', []):
        Z['tuscios'] = T
        zf.write_text(_json.dumps(Z, ensure_ascii=False, indent=1) + ('\n' if raw.endswith('\n') else ''), encoding='utf-8')
        print(f"      {zf.name}: pildoma vieta - pastraipa {lt}" + (f", angliška - {en}" if en is not None else ''))


def _ap_sprendimai(taisyk):
    print("\nNaudotojo sprendimai 2026-10-25 (AP):")
    n = _su_zemelapiais(_regex_pakeitimai(*_AP_GPC), ['AK_LTEN_PASIULYMAS', 'DPSP_LTEN_PASIULYMAS', 'MVP_LTEN_PASIULYMAS', 'ND_LTEN_PASIULYMAS', 'TSD_LTEN_PASIULYMAS', 'TSD_LTEN_PARAISKA'],
                        'EN „Clauses ... of this section“ (kaip LT „šios dalies ... punktuose“)', taisyk)
    sd = ['SSD_LT_SPS', 'SSD_LTEN_SPS', 'TSD_LT_SPS', 'TSD_LTEN_SPS']
    n += _su_zemelapiais(_regex_pakeitimai(*_AP_71), sd, 'SSD ir TSD pasiūlymo galiojimo užtikrinimas su Pirminiu pasiūlymu (kaip ND)', taisyk)
    n += _su_zemelapiais(_regex_pakeitimai(*_AP_DER), ['PRIEDAI_LT_DERYBOS', 'PRIEDAI_LTEN_DERYBOS'], 'derybų formos sutarties punktai - pildoma vieta', taisyk)
    if taisyk:
        for f in sd:
            _ao_zemelapiu_raudoni(f, [(_re.compile(r'Kartu su Galutiniu pasiūlymu Tiekėjas'), 'Kartu su Pirminiu pasiūlymu Tiekėjas'),
                (_re.compile(r'iki Galutinių pasiūlymų pateikimo termino pabaigos adresu'), 'iki Pirminių pasiūlymų pateikimo termino pabaigos adresu'),
                (_re.compile(r'(ne trumpiau kaip \d+ dienas po )Galutinių( pasiūlymų pateikimo termino pabaigos ir joje turi būti nurodytas garantijos galiojimo terminas\.)(?! Jeigu)'), r'\1Pirminių\2' + _AO_71_PRIEDAS_LT),
                (_re.compile(r'Together with the Final Tender, the Supplier'), 'Together with the Initial Tender, the Supplier'),
                (_re.compile(r'before the deadline for submission of Final Tenders to address'), 'before the deadline for submission of Initial Tenders to address'),
                (_re.compile(r'(at least \d+ days after the deadline for submission of )Final( Tenders and must specify the term of validity of the guarantee\.)(?! If)'), r'\1Initial\2' + _AO_71_PRIEDAS_EN)])
        _ap_tuscios('PRIEDAI_LT_DERYBOS', 'LT')
        _ap_tuscios('PRIEDAI_LTEN_DERYBOS', 'LTEN')
    return n


# AQ. DPS sukūrimo sąlygų 8.2-8.5 p. (2026-10-25, naudotojo sprendimas „Palikti visada“): LITGRID šablone pašalinimo taisyklės
#    parašytos raudonai be paaiškinimo, todėl generatorius kiekvienam pirkimui klausdavo „Ar palikti šią šablono nuostatą?“.
#    PĮ 59 str. 1 d. (e-tar 2026-10-25) perkančiajam subjektui, kuris nėra perkančioji organizacija, VPĮ 46 str. 1, 3 ir 4 d.
#    sąlygų neprivalo, bet tas pats „įsteigtas vietoj kito asmens“ pagrindas AK ir TSD SPS bei DPS 1 priede juodas (LITGRID jį
#    taiko), 8.4 p. atkartoja PĮ 62 str. 4 d. (privaloma), savarankiškas apsivalymas - ir 7.2 p. Todėl 8.2-8.5 p. (LT ir LT/EN,
#    lietuviškas ir angliškas langelis) - juodu tekstu: raudona spalva nuimama, tekstas nekeičiamas, iš žemėlapio pašalinami
#    `raudonosPastabos` įrašai. Kviečiama PRIEŠ dvigubų tarpų taisymą (J), kad juodu tapęs tekstas būtų sutvarkytas tame pačiame
#    paleidime. Pakartotinai - 0.
_AQ_RE = [_re.compile(r) for r in (
    r'^(8\.2\.)?\s*Pirkimo vykdytojas tiekėją pašalina iš pirkimo procedūros, jeigu paaiškėja',
    r'^(8\.3\.)?\s*Pirkimo vykdytojas pašalina tiekėją iš pirkimo procedūros pagal VPĮ 46',
    r'^(8\.4\.)?\s*Pirkimo vykdytojas taip pat patikrina, ar dėl ūkio subjektų',
    r'^(8\.5\.)?\s*Nepaisant 8\.2\. ir 8\.3\. punktų nuostatų',
    r'^The procurement agent excludes the supplier from the procurement procedure if it is found',
    r'^The Procurement agent excludes the supplier from the procurement procedure according to Article 46',
    r'^The procurement agent also checks whether the Economic entities',
    r'^Despite the provisions of clauses 8\.2 and 8\.3')]
_AQ_SPALVA = _re.compile(rb'<w:color w:val="(?:FF0000|C00000|ED1C24)"[^>]*/>', _re.I)


# AR. Asmenų duomenys šablonų metaduomenyse (2026-10-26, naudotojo sprendimas po PP-plan naujo darbuotojo patikros): ND LT/EN SPS
#    komentarų autoriai, jų inicialai, people.xml darbo el. pašto adresai ir prisijungimo ID bei failo savybių autorius ir paskutinis
#    taisęs - trijų LITGRID darbuotojų vardai (kituose šablonuose - „Author“, „A“ ir tuščia). Komentarai iš sugeneruotų dokumentų
#    pašalinami, bet failo savybės (docProps/core.xml) liko - į CVP IS skelbiamą ND LT/EN SPS būtų patekę vardai. Dabar visuose
#    šablonuose: komentaro autorius - „Author“, inicialai - „A“, people.xml - „Author“ be presenceInfo, dc:creator ir cp:lastModifiedBy -
#    tušti, žemėlapių „author“ - „Author“. Tekstas nekeičiamas (formų rodyklė - pastraipų maišos - nepakinta); pakartotinai - 0.
_AR_POROS = [
    ('word/comments.xml', _re.compile(rb'w:author="(?!Author")[^"]*"'), b'w:author="Author"'),
    ('word/comments.xml', _re.compile(rb'w:initials="(?!A")[^"]*"'), b'w:initials="A"'),
    ('word/people.xml', _re.compile(rb'w15:author="(?!Author")[^"]*"'), b'w15:author="Author"'),
    ('word/people.xml', _re.compile(rb'<w15:presenceInfo\b[^>]*/>'), b''),
    ('docProps/core.xml', _re.compile(rb'<dc:creator>[^<]+</dc:creator>'), b'<dc:creator></dc:creator>'),
    ('docProps/core.xml', _re.compile(rb'<cp:lastModifiedBy>[^<]+</cp:lastModifiedBy>'), b'<cp:lastModifiedBy></cp:lastModifiedBy>'),
    # 2026-11-21 (saugumo auditas): ND LT/EN SPS „Rengė / Prepared by:“ Word sąrašo laukas turėjo LITGRID darbuotojų vardus ir mobiliųjų
    # telefonų numerius (w:listItem). Generatorius šį lauką iš dokumento pašalina, bet viešame šablono faile jie buvo - sąrašo įrašai su
    # telefonu pašalinami (lieka „Choose an item.“); pastraipos tekstas ir formų rodyklė nepakinta.
    ('word/document.xml', _re.compile(rb'<w:listItem\b[^>]*(?:tel\.|\+370)[^>]*/>'), b''),
]


# AS. SPS 3.1 p. „... nurodytus šio punkto 1 ir 2 lentelėse“ (2026-11-10, rado pilotas su tikru pirkimu - LITGRID paskelbtame SPS ištaisyta;
#    redakcinė korekcija - naudotojo leidimas 2026-10-05): AK LT SPS „1, ir 2“ (perteklinis kablelis), AK LT/EN SPS „1 ir 2 ir lentelėse“
#    (perteklinis „ir“), AKV LT SPS „1 ir 2   entelėse“ (trūksta raidės). Raudonas tekstas nekeičiamas; pastraipos - ne laukų raktai.
_AS_POROS = [(_re.compile(r'šio punkto 1(,) ir 2 lentelėse'), '', 1),
             (_re.compile(r'šio punkto 1 ir 2( ir) lentelėse'), '', 1),
             (_re.compile(r'šio punkto 1 ir 2(\s+)entelėse'), ' l', 1)]
_AS_RAUDONI = []


def _as_lenteles_31(taisyk):
    print("\nSPS 3.1 P. LENTELIŲ SĄRAŠAS (AS, 2026-11-10):")
    n = _su_zemelapiais(_be_raudono(_AS_POROS, _AS_RAUDONI), None, 'SPS 3.1 p. lentelės', taisyk)
    for t in _AS_RAUDONI:
        print("      raudonas tekstas - nelieciama: ..." + t)
    return n


# AT. Antras pilotas su tikru pirkimu (2026-11-12; redakcinės korekcijos - naudotojo leidimas 2026-10-05): pasiūlymo ir paraiškos formų
#    „Pasirašydamas šį Pasiūlymą, tvirtintu visų kartu su Pasiūlymu pateikiamų dokumentų ...“ -> „patvirtinu“ (13 formų, LT ir LT/EN);
#    lietuviškos derybų formos sakinio gale - likęs dvikalbės formos skyriklis „ /“ („... ___ punktams. /“). Angliškas tekstas nekeičiamas.
_AT_POROS = [(_re.compile(r'Pasirašydam(?:as|a) (?:šį Pasiūlymą|šią Paraišką), (tvirtintu) visų'), 'patvirtinu', 1)]
_AT_DERYBOS = [(_re.compile(r'Specialiųjų Sutarties sąlygų _+ punktams\.( /)\s*$'), '', 1)]
_AT_RAUDONI = []


def _at_rasyba(taisyk):
    print("\nANTRAS PILOTAS: „tvirtintu“ ir derybų formos „ /“ (AT, 2026-11-12):")
    n = _su_zemelapiais(_be_raudono(_AT_POROS, _AT_RAUDONI), None, '„patvirtinu“', taisyk)
    n += _su_zemelapiais(_be_raudono(_AT_DERYBOS, _AT_RAUDONI), ['PRIEDAI_LT_DERYBOS'], 'derybų formos „ /“', taisyk)
    for t in _AT_RAUDONI:
        print("      raudonas tekstas - nelieciama: ..." + t)
    return n


# AU (trečias pilotas 2026-11-20, P3-A8): angliškame tekste Rusijos sankcijų reglamento pakeitimas - „Council Regulation (EU) No 2022/578“,
# lietuviškai tame pačiame šablone - „reglamentu (ES) Nr. 2022/576“. Reglamentą (ES) Nr. 833/2014 iš dalies keičia Tarybos reglamentas (ES) 2022/576
# (ES leidinių biuras, CELEX 32022R0576), o 2022/578 - Tarybos sprendimas (BUSP), ne reglamentas. Anglų tekstas - kaip lietuviškas (AO principas).
_AU_POROS = [(_re.compile(r'Council Regulation \(EU\) No (2022/578) of 8 April'), '2022/576', 1)]
_AU_RAUDONI = []


def _au_reglamentas(taisyk):
    print("\nTREČIAS PILOTAS: angliškas reglamento numeris 2022/578 -> 2022/576 (AU, 2026-11-20):")
    n = _su_zemelapiais(_be_raudono(_AU_POROS, _AU_RAUDONI), None, 'reglamentas 2022/576', taisyk)
    for t in _AU_RAUDONI:
        print("      raudonas tekstas - nelieciama: ..." + t)
    return n


# AV. Šablonų komentarai - tik privačiai (2026-12-05, konfidencialumo auditas; naudotojo sprendimas). LITGRID šablonų Word komentaruose -
#     šablonų autorių pastabos rengėjams, tarp jų vidinė grupės ir įmonės praktika (vidinės sistemos, padaliniai, vidaus tinklo keliai,
#     susitarimai grupėje). Į viešą saugyklą jie nekeliami: iš šablonų (ir sutarčių šablonų) šalinamos komentarų dalys (comments*.xml,
#     people.xml), žymės dokumente, ryšiai ir turinio tipai, iš žemėlapių - `komentaruTaisykles`. Visi komentarai pažodžiui su vieta -
#     tik į `--komentarai <failas>` už saugyklos ribų. Viešai rodomi tik ranka atrinkti bendri pildymo nurodymai - `zemelapiai/patarimai.json`
#     (PP-SALYGOS.html juos prijungia prie žemėlapio). Naujus LITGRID šablonus paleidus - komentarai vėl pašalinami; bendrus nurodymus
#     į patarimai.json perkelia žmogus (vidinės praktikos ten nededama).
_KOM_DALIS = _re.compile(r'word/(?:_rels/)?(?:comments\w*|people)\.xml(?:\.rels)?$')
_KOM_NUORODA = _re.compile(rb'<w:r(?:\s[^>]*)?>(?:(?!</w:r>).)*?<w:commentReference [^>]*/>(?:(?!</w:r>).)*?</w:r>', _re.S)
_KOM_ZYMES = _re.compile(rb'<w:commentRange(?:Start|End) [^>]*/>|<w:commentReference [^>]*/>')
_KOM_RYSYS = _re.compile(rb'<Relationship [^>]*Target="(?:comments\w*|people)\.xml"[^>]*/>')
_KOM_TIPAS = _re.compile(rb'<Override [^>]*PartName="/word/(?:comments\w*|people)\.xml"[^>]*/>')


def _komentaru_tekstai(xml):
    out = []
    for m in _re.finditer(r'<w:comment [^>]*w:id="(\d+)"[^>]*>(.*?)</w:comment>', xml, _re.S):
        t = _re.sub(r'\s+', ' ', _re.sub(r'<[^>]+>', ' ', m.group(2))).strip()
        if t:
            out.append({'id': m.group(1), 'text': _html.unescape(t)})
    return out


def _komentarai_privaciai(taisyk):
    import json as _json
    print("\nŠABLONŲ KOMENTARAI - TIK PRIVAČIAI (AV, 2026-12-05):")
    saugykla = Path(__file__).resolve().parent.parent
    kelias = None
    if '--komentarai' in sys.argv:
        kelias = Path(sys.argv[sys.argv.index('--komentarai') + 1]).expanduser().resolve()
        if saugykla == kelias or saugykla in kelias.parents:
            raise SystemExit('--komentarai: failas turi būti už viešos saugyklos ribų')
    visi, viso = {'docx': {}, 'zemelapiai': {}}, 0
    for path in sorted(TPL.rglob('*.docx')):
        with zipfile.ZipFile(path) as zin:
            infos = zin.infolist(); items = {n: zin.read(n) for n in zin.namelist()}
        n = 0
        if 'word/comments.xml' in items:
            tekstai = _komentaru_tekstai(items['word/comments.xml'].decode('utf-8'))
            if tekstai:
                visi['docx'][str(path.relative_to(TPL))] = tekstai
        for d in [k for k in items if k.startswith('word/') and k.endswith('.xml') and not _KOM_DALIS.match(k)]:
            if b'comment' not in items[d]:
                continue
            x, k1 = _KOM_NUORODA.subn(b'', items[d])
            x, k2 = _KOM_ZYMES.subn(b'', x)
            items[d] = x; n += k1 + k2
        for d, rx in (('word/_rels/document.xml.rels', _KOM_RYSYS), ('[Content_Types].xml', _KOM_TIPAS)):
            if d in items:
                items[d], k = rx.subn(b'', items[d]); n += k
        salinti = [k for k in items if _KOM_DALIS.match(k)]
        n += len(salinti)
        if any(b'commentRe' in v for k, v in items.items() if k.endswith('.xml') and k not in salinti):
            raise SystemExit(f'{path.name}: komentarų žymės liko')
        if not n:
            continue
        print(f"  {path.relative_to(TPL)}: komentarų dalys ir žymės - {n}")
        viso += n
        if taisyk:
            with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as zout:
                for info in infos:
                    if info.filename not in salinti:
                        zout.writestr(info, items[info.filename])
    for zf in sorted((Path(__file__).parent / 'zemelapiai').rglob('*.json')):
        raw = zf.read_text(encoding='utf-8')
        try:
            Z = _json.loads(raw)
        except Exception:
            continue
        if not isinstance(Z, dict) or 'komentaruTaisykles' not in Z:
            continue
        visi['zemelapiai'][str(zf.relative_to(Path(__file__).parent / 'zemelapiai'))] = Z.pop('komentaruTaisykles')
        ind = next((i for i in (1, None, 2) if _json.dumps(_json.loads(raw), ensure_ascii=False, indent=i) == raw.rstrip('\n')), 1)
        print(f"  zemelapiai/{zf.name}: komentaruTaisykles pašalintos")
        viso += 1
        if taisyk:
            zf.write_text(_json.dumps(Z, ensure_ascii=False, indent=ind) + ('\n' if raw.endswith('\n') else ''), encoding='utf-8')
    if kelias and (visi['docx'] or visi['zemelapiai']):
        kelias.write_text(_json.dumps(visi, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
        print(f"  komentarai pažodžiui - {kelias}")
    elif visi['docx'] and not kelias:
        print("  (komentarų tekstai neišsaugoti - nurodykite --komentarai <failas už saugyklos ribų>)")
    return viso


def _autoriai(taisyk):
    import json as _json
    print("\nASMENŲ DUOMENYS ŠABLONŲ METADUOMENYSE (AR, 2026-10-26):")
    viso = 0
    for path in sorted(TPL.glob('*.docx')):
        with zipfile.ZipFile(path) as zin:
            infos = zin.infolist(); items = {n: zin.read(n) for n in zin.namelist()}
        n = 0
        for dalis, rx, i in _AR_POROS:
            if dalis in items:
                items[dalis], k = rx.subn(i, items[dalis])
                n += k
        if not n:
            continue
        print(f"  {path.name}: {n} pakeitimai")
        viso += n
        if not taisyk:
            continue
        with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as zout:
            for info in infos:
                zout.writestr(info, items[info.filename])
        zf = Path(__file__).parent / 'zemelapiai' / (path.stem + '.json')
        if zf.exists():
            raw = zf.read_text(encoding='utf-8')
            pakeista = _re.sub(r'"author": "(?!Author")[^"]*"', '"author": "Author"', raw)
            if pakeista != raw:
                zf.write_text(pakeista, encoding='utf-8')
                print(f"      {zf.name}: „author“ - „Author“")
    return viso


def _aq_dps_pasalinimas(taisyk):
    import json as _json
    print("\nDPS sukūrimo sąlygų 8.2-8.5 p. - juodu tekstu (AQ, 2026-10-25):")
    viso = 0
    for f in ('DPSK_LT_SALYGOS', 'DPSK_LTEN_SALYGOS'):
        path = TPL / (f + '.docx')
        with zipfile.ZipFile(path) as zin:
            infos = zin.infolist(); items = {n: zin.read(n) for n in zin.namelist()}
        xml = items['word/document.xml']
        segs = list(_VISOS_P_RE.finditer(xml))
        kur = [k for k, m in enumerate(segs)
               if _RAUD_RE.search(m.group(0)) and any(r.search(_pastraipos_tekstas(m.group(0)).strip()) for r in _AQ_RE)]
        if not kur:
            continue
        for k in reversed(kur):
            m = segs[k]
            xml = xml[:m.start()] + _AQ_SPALVA.sub(b'', m.group(0)) + xml[m.end():]
        print(f"  {f}.docx: pastraipos {kur} - raudona spalva nuimta")
        viso += len(kur)
        if not taisyk:
            continue
        items['word/document.xml'] = xml
        with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as zout:
            for info in infos:
                zout.writestr(info, items[info.filename])
        zf = Path(__file__).parent / 'zemelapiai' / (f + '.json')
        raw = zf.read_text(encoding='utf-8'); Z = _json.loads(raw)
        Z['raudonosPastabos'] = [e for e in Z.get('raudonosPastabos', []) if e.get('i') not in kur]
        zf.write_text(_json.dumps(Z, ensure_ascii=False, indent=1) + ('\n' if raw.endswith('\n') else ''), encoding='utf-8')
        print(f"      {zf.name}: raudonosPastabos be {kur}")
    return viso


def _formu_numeriai(taisyk):
    print("\nFORMŲ NUMERACIJA (AJ, 2026-10-23):")
    return sum(_su_zemelapiais(_regex_pakeitimai(*poros), [f], 'formos numeris', taisyk) for f, poros in _FORMU_NUMERIAI.items())


# AI. Word griežtumas (2026-10-23, naudotojo užduotis - sugeneruotų dokumentų patikra Pages ir Word programose po pernumeravimo; Word
#    kompiuteryje nėra, todėl tikrinta struktūra pagal ECMA-376): (1) runo savybių (w:rPr) elementų tvarka - AKV LT SPS 3.7 p. (AH) spalva
#    buvo įrašyta po šrifto dydžio (6 runai), o Word schemos sekos nesilaikantį XML gali laikyti sugadintu; (2) pasikartojančio vardo žymė -
#    ND LT/EN BPS 11.13.1 eilutė (AE) nukopijuota su 9.7.1 eilutės žyme „_Hlk...“ (tas pats vardas ir id) - kopijos žymė pašalinama;
#    (3) nacionalinio saugumo reikalavimų atitikties deklaracijos (PRIEDAI_LT / LTEN_NACSAUGUMAS, VPĮ - PRIEDAI_LT_NACSAUGUMASVPI) - LITGRID
#    šablonuose JAV „Letter“ puslapis (12240 x 15840), visi kiti pirkimo dokumentai - A4 (Pages PDF - 612 x 792 taškų); puslapis -> A4 ta pačia orientacija,
#    paraštės ir tekstas tie patys (per plati lentelė generuojant siaurinama iki teksto pločio - GPLent). Tekstas nekeičiamas, žemėlapių
#    ir formų rodyklės derinti nereikia; pakartotinai - 0.
_RPR_TVARKA = ('ins del moveFrom moveTo rStyle rFonts b bCs i iCs caps smallCaps strike dstrike outline shadow emboss imprint noProof '
               'snapToGrid vanish webHidden color spacing w kern position sz szCs highlight u effect bdr shd fitText vertAlign rtl cs em lang '
               'eastAsianLayout specVanish oMath').split()
_RPR_RE = _re.compile(rb'<w:rPr>((?:(?!</?w:rPr).)*)</w:rPr>', _re.S)
_RPR_VAIKAS_RE = _re.compile(rb'<w:([A-Za-z]+)(?:\s[^>]*)?/>')
_LETTER = {b'<w:pgSz w:w="12240" w:h="15840"/>': b'<w:pgSz w:w="11906" w:h="16838" w:code="9"/>',
           b'<w:pgSz w:w="15840" w:h="12240" w:orient="landscape"/>': b'<w:pgSz w:w="16838" w:h="11906" w:orient="landscape" w:code="9"/>'}


def _rpr_tvarka(seg):
    """Vieno ar kelių <w:rPr> elementų vaikai - ECMA-376 tvarka; tik kai visi vaikai - paprasti žinomi w: elementai (kitaip nekeičiama)."""
    def tvarkyk(m):
        kunas = m.group(1)
        vaikai = list(_RPR_VAIKAS_RE.finditer(kunas))
        if b''.join(v.group(0) for v in vaikai) != kunas or not all(v.group(1).decode() in _RPR_TVARKA for v in vaikai):
            return m.group(0)
        eile = sorted(vaikai, key=lambda v: _RPR_TVARKA.index(v.group(1).decode()))
        return b'<w:rPr>' + b''.join(v.group(0) for v in eile) + b'</w:rPr>'
    return _RPR_RE.sub(tvarkyk, seg)


def _zymiu_dublikatai(xml):
    """Pasikartojančio vardo žymės pradžia ir jos pabaiga (pirma to paties id po jos) - pašalinamos; grąžina (xml, kiek)."""
    vardai, salinti, n = set(), [], 0
    for m in _re.finditer(rb'<w:bookmarkStart [^>]*/>', xml):
        vardas = _re.search(rb'w:name="([^"]*)"', m.group(0)); zid = _re.search(rb'w:id="([^"]*)"', m.group(0))
        if not vardas or not zid:
            continue
        if vardas.group(1) not in vardai:
            vardai.add(vardas.group(1)); continue
        pab = _re.compile(rb'<w:bookmarkEnd w:id="' + _re.escape(zid.group(1)) + rb'"/>').search(xml, m.end())
        salinti.append((m.start(), m.end())); n += 1
        if pab:
            salinti.append((pab.start(), pab.end()))
    for a, b in sorted(salinti, reverse=True):
        xml = xml[:a] + xml[b:]
    return xml, n


def _word_tvarka(taisyk):
    print("\nWORD GRIEŽTUMAS: rPr TVARKA, ŽYMĖS, A4 (AI, 2026-10-23):")
    viso = 0
    for path in sorted(TPL.glob('*.docx')):
        with zipfile.ZipFile(path) as zin:
            infos = zin.infolist(); items = {n: zin.read(n) for n in zin.namelist()}; dalys = _dokumento_dalys(zin)
        pak = []
        for d in dalys:
            x0 = items[d]
            x = _rpr_tvarka(x0)
            if x != x0:
                pak.append(f"{d}: rPr tvarka {sum(1 for a, b in zip(_RPR_RE.findall(x0), _RPR_RE.findall(x)) if a != b)}")
            x, nz = _zymiu_dublikatai(x)
            if nz:
                pak.append(f"{d}: pasikartojančių žymių pašalinta {nz}")
            if d == 'word/document.xml':
                for sen, nauj in _LETTER.items():
                    if sen in x:
                        x = x.replace(sen, nauj); pak.append(f"{d}: Letter -> A4 ({'gulsčias' if b'landscape' in sen else 'stačias'})")
            items[d] = x
        if not pak:
            continue
        print(f"  {path.name}: " + "; ".join(pak))
        viso += len(pak)
        if taisyk:
            with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as zout:
                for info in infos:
                    zout.writestr(info, items[info.filename])
    return viso


# X. Nuorodos į SPS priedus (2026-10-19, naudotojo „Taip, ištaisykite šablonų nuorodas“; rado sugeneruoto paketo patikra): tekstas nurodo ne
#    tą priedo numerį, kuris yra to paties SPS priedų sąraše. Kvazisubtiekėjo sutikimas būti įdarbintu ir ūkio subjektų deklaracijų priedėliai -
#    priedo „Informacija apie ūkio subjektus, kurių pajėgumais remiamasi, subtiekėjus ir kvazisubtiekėjus“ („SPS 6 priedo 2 priedėlį
#    (Kvazisubtiekėjo sutikimą ...)“, „pagal SPS 6 priedo formoje esančius priedėlius“, EN „Appendix 2 to Annex 6 to the SPC (the consent of the
#    Quasi...“, „according to the appendixes attached to Annex 6 to the SPC“), forma „Konfidenciali informacija“ - savo eilutės numeriu („SPS 6 priedą
#    „Konfidenciali informacija““). Numeris - pagal to paties šablono priedų sąrašą (LT ir EN eilutės atskirai); „X“ / „x“ vietos (pildo
#    generatorius) ir teisingi numeriai nekeičiami; raudonas tekstas (sąlygų sluoksnis) keičiamas tik numeriu, žemėlapių tekstas ir raudoni
#    fragmentai suderinami. Bendrų priedų antraštės (tas pats failas kelioms šeimoms) - generuojant, pagal paketo SPS sąrašą (PP-SALYGOS.html).
_X_SAR = {'sub': _re.compile(r'^(\d+) priedas\s*[–-]\s*Informacija apie ūkio subjektus', _re.I),
          'konf': _re.compile(r'^(\d+) priedas\s*[–-]\s*Konfidenciali informacija', _re.I),
          'subEN': _re.compile(r'^Annex (\d+)\s*[–-]\s*Information about the economic entit', _re.I)}
_X_NUORODOS = [('sub', r'SPS (\d+) priedo 2 priedėlį \(Kvazisubtiekėjo sutikimą'), ('sub', r'pagal SPS (\d+) priedo formoje esančius priedėlius'),
               ('konf', r'SPS (\d+) priedą „Konfidenciali informacija“'),
               ('subEN', r'Appendix 2 to Annex (\d+) to the SPC \(the consent of the Quasi'), ('subEN', r'according to the appendixes attached to Annex (\d+) to the SPC')]


def _spc_nuorodos(taisyk):
    import json as _json
    print("\nNUORODOS Į SPS PRIEDUS (X, 2026-10-19):")
    viso = 0
    ZEM = Path(__file__).parent / 'zemelapiai'
    for path in sorted(TPL.glob('*_SPS.docx')):
        dx = zipfile.ZipFile(path).read('word/document.xml')
        nr = {k: _sarasas(dx, rx) for k, rx in _X_SAR.items()}
        poros = [(_re.compile(r), nr[k], 1) for k, r in _X_NUORODOS if nr[k]]
        if not poros:
            continue
        viso += _su_zemelapiais(poros, [path.stem], 'nuorodos į priedus', taisyk)
        # žemėlapių raudoni fragmentai (intarpų „raudonas“ - tik nuorodos atkarpa, pvz. „SPS 6 priedo 2 priedėlį“): numeris - kaip jau
        # suderintame tos pačios pastraipos tekste (tik pastraipose su šiomis nuorodomis)
        if not taisyk:
            continue
        visos = [_re.compile(r) for _, r in _X_NUORODOS]
        for zf in sorted(ZEM.glob('*.json')):
            try:
                tekstas0 = zf.read_text(encoding='utf-8'); Z = _json.loads(tekstas0)
            except Exception:
                continue
            if not (isinstance(Z, dict) and Path(str(Z.get('sablonas', ''))).stem == path.stem):
                continue
            k = 0
            for x in Z.get('intarpai', []):
                raud, tx = x.get('raudonas'), x.get('text', '')
                if not (isinstance(raud, str) and _re.search(r'\d', raud) and any(rx.search(tx) for rx in visos)):
                    continue
                m = _re.compile(_re.sub(r'\d+', lambda _: r'\d+', _re.escape(raud))).search(tx)
                if m and m.group(0) != raud:
                    x['raudonas'] = m.group(0); k += 1
            if k:
                zf.write_text(_json.dumps(Z, ensure_ascii=False, indent=1) + ('\n' if tekstas0.endswith('\n') else ''), encoding='utf-8')
                print(f"      {zf.name}: raudoni fragmentai suderinti {k}")
    return viso


def _vidine_riba(taisyk):
    import json as _json
    print("\nVIDINĖ GRUPĖS TAISYKLĖ KOMENTARUOSE (V, 2026-10-11):")
    viso = 0

    def fn(tekstas, seg):
        if 'žtikrinim' not in tekstas:
            return None
        return [(m.start(), m.end(), _VIDINE_RIBA_NAUJA) for m in _VIDINE_RIBA.finditer(tekstas)]
    for path in sorted(TPL.glob('*.docx')):
        with zipfile.ZipFile(path) as zin:
            infos = zin.infolist(); items = {n: zin.read(n) for n in zin.namelist()}
        if 'word/comments.xml' not in items:
            continue
        items['word/comments.xml'], n = _redaguok(items['word/comments.xml'], fn)
        if n:
            print(f"  {path.name}: komentaruose - {n}")
            if taisyk:
                with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as zout:
                    for info in infos:
                        zout.writestr(info, items[info.filename])
        viso += n
    for zf in sorted((Path(__file__).parent / 'zemelapiai').glob('*.json')):
        tekstas0 = zf.read_text(encoding='utf-8')
        try:
            Z = _json.loads(tekstas0)
        except Exception:
            continue
        if not isinstance(Z, dict) or not Z.get('komentaruTaisykles'):
            continue
        k = 0
        for kom in Z['komentaruTaisykles']:
            t = kom.get('text') or ''
            if 'žtikrinim' in t and _VIDINE_RIBA.search(t):
                kom['text'], n = _VIDINE_RIBA.subn(_VIDINE_RIBA_NAUJA, t); k += n
        if k:
            print(f"  zemelapiai/{zf.name}: komentaruTaisykles - {k}")
            if taisyk:
                zf.write_text(_json.dumps(Z, ensure_ascii=False, indent=1) + ('\n' if tekstas0.endswith('\n') else ''), encoding='utf-8')
        viso += k
    return viso


def _akv_numeracija(taisyk):
    """AKV SPS numeracija, kaip AK (PĮ) SPS (2026-10-03). AKV skyriu antrastes (Heading 1) sunumeruotos KITU Word sarasu
    nei punktai, tad:
    a) 3 sk. pirmoji alternatyva („Tiekėjų kvalifikacija nėra tikrinama ...“) buvo 2 skyriaus punktu sarase - numeris
       tesdavo 2 skyriu (2.11). Kitos dvi alternatyvos ranka „3.1.“ - pirmoji gauna ta pati „3.1.“ ir ju pPr;
    b) 10 sk. punktu sarasas prasidejo 7 (7.1-7.3), nors alternatyvos ranka „10.1.“ - saraso 0 lygio pradzia = 10
       (AK sablone tas pats sarasas prasideda 10). Keiciama tik jei sarasa naudoja vien sie trys punktai."""
    f = 'AKV_LT_SPS.docx'; path = TPL / f
    with zipfile.ZipFile(path) as zin:
        infos = zin.infolist(); items = {n: zin.read(n) for n in zin.namelist()}
    xml, num = items['word/document.xml'], items['word/numbering.xml']
    segs = [(m, _pastraipos_tekstas(m.group(0)).strip()) for m in _P_RE.finditer(xml)]
    n = 0
    # a) 3 sk. pirmoji alternatyva
    i1 = next((k for k, (m, t) in enumerate(segs) if t.startswith('Tiekėjų kvalifikacija nėra tikrinama šiame Pirkime')
               and b'<w:numPr>' in m.group(0)), None)
    i2 = next((k for k, (m, t) in enumerate(segs) if k > (i1 or 0) and t.startswith('3.1. Tiekėjų pašalinimo pagrindų nebuvimas ir kvalifikacija yra tikrinami')), None)
    if i1 is not None and i2 is not None:
        seg = segs[i1][0].group(0)
        ppr = _re.search(rb'<w:pPr>.*?</w:pPr>', segs[i2][0].group(0), _re.S).group(0)
        seg2 = _keisk_pastraipa(seg, [(0, 0, '3.1. ')])
        seg2 = _re.sub(rb'<w:pPr>.*?</w:pPr>', lambda x: ppr, seg2, count=1, flags=_re.S)
        m = segs[i1][0]
        xml = xml[:m.start()] + seg2 + xml[m.end():]
        n += 1
        print(f"  {f}: 3 sk. pirmoji alternatyva -> „3.1.“ kaip kitos dvi (buvo 2 skyriaus sarase)")
    # b) 10 sk. punktu saraso pradzia
    nums = dict(_re.findall(rb'<w:num w:numId="(\d+)"[^>]*>\s*<w:abstractNumId w:val="(\d+)"/>', num))
    def abstr(seg):
        mm = _re.search(rb'<w:numId w:val="(\d+)"/>', seg)
        return nums.get(mm.group(1)) if mm else None
    p10 = next((m.group(0) for m, t in segs if t.startswith('Jei Tiekėjas, kurio Pasiūlymas pagal vertinimo rezultatus') and b'<w:numPr>' in m.group(0)), None)
    lit = next((t for m, t in segs if _re.match(r'^(\d+)\.1\. Jei Tiekėjas, kurio pasiūlymas pagal vertinimo rezultatus', t, _re.I)), None)
    a = abstr(p10) if p10 else None
    if a and lit:
        tikslas = lit.split('.')[0].encode()
        naudoja = [t for m, t in _P_RE_tekstai(xml) if abstr(m) == a]
        zinomi = _re.compile(r'^(Jei Tiekėjas, kurio Pasiūlymas pagal vertinimo|(Perkantysis subjektas|Pirkimo vykdytojas) informuos Koordinavimo|'
                             r'Pirkime numatoma, kad (Perkantysis subjektas|Pirkimo vykdytojas) informuos)')
        if all(zinomi.match(t) for t in naudoja):
            blokas = _re.search(rb'<w:abstractNum [^>]*w:abstractNumId="' + a + rb'".*?</w:abstractNum>', num, _re.S)
            lvl0 = _re.search(rb'<w:lvl w:ilvl="0"[^>]*>.*?</w:lvl>', blokas.group(0), _re.S)
            st = _re.search(rb'<w:start w:val="(\d+)"/>', lvl0.group(0))
            if st and st.group(1) != tikslas:
                lvl0n = lvl0.group(0)[:st.start()] + b'<w:start w:val="' + tikslas + b'"/>' + lvl0.group(0)[st.end():]
                bl = blokas.group(0)[:lvl0.start()] + lvl0n + blokas.group(0)[lvl0.end():]
                num = num[:blokas.start()] + bl + num[blokas.end():]
                n += 1
                print(f"  {f}: 10 sk. punktu sarasas prasideda {tikslas.decode()} (buvo {st.group(1).decode()})")
        else:
            print(f"  {f}: 10 sk. sarasa naudoja ir kiti punktai - nekeista: {naudoja}")
    if n and taisyk:
        items['word/document.xml'], items['word/numbering.xml'] = xml, num
        with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as zout:
            for info in infos:
                zout.writestr(info, items[info.filename])
    return n


def _P_RE_tekstai(xml):
    return [(m.group(0), _pastraipos_tekstas(m.group(0)).strip()) for m in _P_RE.finditer(xml)]


def _numeris_28(taisyk):
    """AK_LT_SPS ir AKV_LT_SPS 2 skyriuje punktas „Jeigu ... gaus klausimų dėl Pirkimo dokumentų ...“ numeruotas
    RANKA („2.8.“), o pries ji 10 punktu - automatiskai: istrynus alternatyvas jis neatitikdavo eiles. Kituose SPS
    (ND, MVP, SSD, TSD) tas pats punktas numeruojamas automatiskai - perimama ankstesnio punkto numeracija (pPr)."""
    RX = _re.compile(r'^2\.8\.\s*(?=Jeigu (Perkantysis subjektas|Pirkimo vykdytojas) gaus klausimų dėl Pirkimo dokumentų)')
    viso = 0
    for f in ('AK_LT_SPS.docx', 'AKV_LT_SPS.docx'):
        path = TPL / f
        with zipfile.ZipFile(path) as zin:
            infos = zin.infolist(); items = {n: zin.read(n) for n in zin.namelist()}
        xml = items['word/document.xml']
        out, poz, ppr, n = [], 0, None, 0
        for m in _P_RE.finditer(xml):
            seg = m.group(0)
            t = _pastraipos_tekstas(seg)
            mm = RX.match(t)
            if mm and ppr is not None:
                seg2 = _keisk_pastraipa(seg, [(0, mm.end(), '')])
                senas = _re.search(rb'<w:pPr>.*?</w:pPr>', seg2, _re.S)
                seg2 = (seg2[:senas.start()] + ppr + seg2[senas.end():]) if senas else \
                    _re.sub(rb'^(<w:p(?:\s[^>]*)?>)', lambda x: x.group(1) + ppr, seg2, count=1)
                out.append(xml[poz:m.start()]); out.append(seg2); poz = m.end(); n += 1
                print(f"  {f}: „2.8.“ -> automatine numeracija (kaip ankstesnis punktas: „{ppr_t[:45]}...“)")
            elif _re.search(rb'<w:numPr><w:ilvl w:val="1"/><w:numId w:val="\d+"/></w:numPr>', seg) and \
                    _re.search(rb'<w:pPr>.*?</w:pPr>', seg, _re.S):
                ppr = _re.search(rb'<w:pPr>.*?</w:pPr>', seg, _re.S).group(0)
                ppr_t = t
        out.append(xml[poz:])
        if n and taisyk:
            items['word/document.xml'] = b''.join(out)
            with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as zout:
                for info in infos:
                    zout.writestr(info, items[info.filename])
        viso += n
    return viso


# AW. Neigiama ir nulinė kaina (2026-12-05, naudotojo užduotis „Kalbu apie pirkimus paskelbtus CVP IS ir iš ten paimti „neigiama kaina,
#     nulinė kaina“ ir adaptuoti formose“). LITGRID 2026 m. lapkritį bendrąsias pirkimo sąlygas papildė trimis nuostatomis. Jos yra visų
#     tikrintų 2026-11-16 - 12-04 viešų CVP IS paketų BPS (atviras konkursas LT - 2 paketai, supaprastintos ir tarptautinės skelbiamos
#     derybos LT ir LT/EN - 5 paketai), bet ne mažos vertės pirkimo BPS (2026-12-02 paketas). Tekstas - pažodžiui iš tų paketų:
#     (1) pasiūlymų pateikimo skyriuje - įkainiai ir kainos sudedamosios dalys negali būti neigiami (pasiūlymas - neatitinkantis reikalavimų);
#     (2) atmetimo pagrindų sąraše prieš paskutinį punktą - neigiama kaina, įkainis ar kainos sudedamoji dalis;
#     (3) neįprastai mažos kainos punkto gale - nulinis įkainis, kaina ar jos dalis visada laikomi neįprastai mažais (PĮ 66 straipsnis).
#     Vieta - kaip tos pačios šeimos ir kalbos LITGRID pakete: po „Pasiūlymas turi būti pateiktas pagal Pirkimo sąlygų reikalavimus ...“,
#     tik TSD LT/EN - po „Pirminius pasiūlymus bus kviečiami teikti ...“ (taip LITGRID TSD LT/EN pakete). Vėlesni rankiniai numeriai pastumiami +1, kaip LITGRID pakete (AK LT
#     „7.4.1.2.“ -> „7.5.1.2.“, SSD LT „11.7.22.“ -> „11.7.23.“, LT/EN lentelių numerių langeliai). Nuorodų į pasislinkusius punktus šablonuose,
#     SPS ir modulio kode nėra (patikrinta). AK LT/EN ir ND (LT, LT/EN) viešų paketų nėra - pagal tos pačios sandaros šablonus (AK LT, SSD).
#     AKV (VPĮ) nekeičiamas. Žemėlapio pastraipos perskaičiuojamos. Pakartotinai - 0.
#     MVP (2026-12-11, formų stebėsena, naudotojo „Taip, perkelkite ir paskelbkite“): LITGRID mažos vertės pirkimo BPS papildė tomis pačiomis
#     trimis nuostatomis (2026-12-08 viešas paketas, BPS „10 09“; 2026-12-02 paketas - dar be jų). Tekstas pažodžiui sutampa, vietos tos pačios
#     ((1) - 7.4., (2) - prieš paskutinį atmetimo pagrindą, (3) - neįprastai mažos kainos punkto gale). MVP numeracija automatinė, todėl
#     LT/EN eilutės numerio langelis kopijuojamas su ta pačia numeracija, rankinių numerių nėra. MVP LT/EN viešo paketo nėra - kaip AK LT/EN.
#     Nuorodų į pasislinkusius MVP BPS 7.4-7.x punktus šablonuose nėra (patikrinta; BPS 11.6.16-11.6.18 - prieš įterpimą).
_AW_LT1 = ('Pasiūlyme nurodomi įkainiai ir kainos sudedamosios dalys negali būti neigiami. Pasiūlymas, kuriame nurodytas neigiamas įkainis '
           'ar kainos sudedamoji dalis, laikomas neatitinkančiu Pirkimo dokumentuose nustatytų reikalavimų.')
_AW_EN1 = ('The unit rates and price components specified in the Tender may not be negative. A Tender containing a negative unit rate or '
           'price component shall be deemed non-compliant with the requirements set out in the Procurement Documents.')
_AW_LT2 = 'Tiekėjo pasiūlyme nurodyta neigiama kaina, neigiamas įkainis ar neigiama kainos sudedamoji dalis.'
_AW_EN2 = 'The Supplier’s Tender specifies a negative price, a negative unit rate or a negative price component.'
_AW_LT3 = ('Nulinis (0 Eur) įkainis, nulinė kaina ar nulinė kainos sudedamoji dalis visais atvejais bus laikomi neįprastai mažais ir '
           'privalės būti pagrįsti PĮ 66 straipsnyje nustatyta tvarka.')
_AW_EN3 = ('A zero unit rate (EUR 0), zero price or zero price component shall in all cases be considered abnormally low and must be '
           'justified in accordance with the procedure set out in Article 66 of the LP.')
_AW_PATEIKTAS = r'Pasiūlymas turi būti pateiktas pagal Pirkimo sąlygų reikalavimus'
_AW = {   # šablonas: (po kurios pastraipos įterpiama (1), skyrius, naujo punkto numeris skyriuje)
    'AK_LT_BPS': (_AW_PATEIKTAS, 7, 3), 'AK_LTEN_BPS': (_AW_PATEIKTAS, 7, 3),
    'TSD_LT_BPS': (_AW_PATEIKTAS, 10, 4), 'TSD_LTEN_BPS': (r'Pirminius pasiūlymus bus kviečiami teikti visi Tiekėjai', 10, 5),
    'SSD_LT_BPS': (_AW_PATEIKTAS, 7, 4), 'SSD_LTEN_BPS': (_AW_PATEIKTAS, 7, 4),
    'ND_LT_BPS': (_AW_PATEIKTAS, 7, 4), 'ND_LTEN_BPS': (_AW_PATEIKTAS, 7, 4),
    'MVP_LT_BPS': (_AW_PATEIKTAS, 7, 4), 'MVP_LTEN_BPS': (_AW_PATEIKTAS, 7, 4)}
_AW_NR = _re.compile(r'^\s*(\d+(?:\.\d+)*)\.?\s*')
_AW_ATMETIMAS = _re.compile(r'^(?:Pasiūlymas neatitinka kitų Pirkimo sąlygose ar PĮ numatytų reikalavimų|'
                            r'Yra kitų Pirkimo sąlygose ar PĮ numatytų Galutinio pasiūlymo atmetimo pagrindų)')
_AW_NMK = (_re.compile(r'su prašymu dėl neįprastai mažos kainos ar sąnaudų pagrindimo.*ir kt\.(?:\)\.)?$'),   # MVP - be skliaustų
           _re.compile(r'(?:to justify an abnormally low price or costs.*etc\.\)\.|'
                       r'for justification of an abnormally low price or costs.*the Supplier\'s proposed price\.)$'))
_AW_TR_RE = _re.compile(rb'<w:tr[ >](?:(?!<w:tr[ >]).)*?</w:tr>', _re.S)
_AW_TC_RE = _re.compile(rb'<w:tc[ >].*?</w:tc>', _re.S)


def _aw_pastraipa(seg, tekstas):
    """Ta pati pastraipa (pPr ir pirmo teksto runo rPr) su vienu nauju tekstu; be w14 id, žymių ir laukų."""
    m = _re.match(rb'<w:p(?:\s[^>]*)?>', seg)
    pr = _re.sub(rb'\sw14:(?:paraId|textId)="[^"]*"', b'', m.group(0))
    ppr = _re.search(rb'<w:pPr>.*?</w:pPr>', seg, _re.S)
    ppr = ppr.group(0) if ppr else b''
    if b'<w:sectPr' in ppr or b'<w:pPrChange' in ppr:
        raise SystemExit('AW: pastraipos savybėse skyriaus pabaiga ar pakeitimų žymė - nekeičiama')
    run = next((r.group(0) for r in _RUN_RE.finditer(seg[m.end():]) if b'<w:t' in r.group(0)), None)
    rpr = _re.search(rb'<w:rPr>.*?</w:rPr>', run, _re.S) if run else None
    rpr = rpr.group(0) if rpr else b''
    if _RAUD_RE.search(rpr) or _RAUD_RE.search(ppr):
        raise SystemExit('AW: pavyzdinė pastraipa raudona - nekeičiama')
    return pr + ppr + b'<w:r>' + rpr + b'<w:t xml:space="preserve">' + _esc(tekstas).encode('utf-8') + b'</w:t></w:r></w:p>'


def _aw_auto(row):
    """Ar eilutės numerio langelyje automatinė numeracija (MVP LT/EN)."""
    c = _AW_TC_RE.search(row)
    return bool(c) and b'<w:numPr>' in _P_RE.search(c.group(0)).group(0)


def _aw_eilute(row, tekstai):
    """Lentelės eilutės kopija: langeliai [numeris, LT, EN] - po vieną pastraipą su nauju tekstu; numeris None - automatinis
    numerio langelis kopijuojamas toks pat (ta pati numeracija tęsiasi)."""
    row = _re.sub(rb'\sw14:(?:paraId|textId)="[^"]*"', b'', row)
    row = _re.sub(rb'<w:bookmark(?:Start|End) [^>]*/>', b'', row)
    cells = list(_AW_TC_RE.finditer(row))
    if len(cells) != 3:
        raise SystemExit(f'AW: eilutėje {len(cells)} langeliai (laukta 3) - nekeičiama')
    num_p = _P_RE.search(cells[0].group(0))
    if (b'<w:numPr>' in num_p.group(0)) != (tekstai[0] is None):
        raise SystemExit('AW: numerio langelio numeracija (automatinė ar rankinė) - ne tokia, kokios laukta')
    out = row
    for c, t in reversed(list(zip(cells, tekstai))):
        if t is None:
            continue
        cx = c.group(0); p = _P_RE.search(cx)
        nauja = cx[:p.start()] + _aw_pastraipa(p.group(0), t) + b'</w:tc>'
        out = out[:c.start()] + nauja + out[c.end():]
    return out


def _neigiama_kaina(taisyk):
    import json as _json
    print("\nNEIGIAMA IR NULINĖ KAINA - LITGRID 2026-11 BPS nuostatos (AW, 2026-12-05):")
    viso = 0
    for f, (po_re, sk, nuo) in _AW.items():
        path = TPL / (f + '.docx')
        with zipfile.ZipFile(path) as zin:
            infos = zin.infolist(); items = {n: zin.read(n) for n in zin.namelist()}
        xml = items['word/document.xml']
        PS = list(_VISOS_P_RE.finditer(xml))
        T = [_pastraipos_tekstas(m.group(0)).strip() for m in PS]
        beNr = [_AW_NR.sub('', t, count=1) if _AW_NR.match(t) and _re.match(r'^\s*\d', t) else t for t in T]
        eil = list(_AW_TR_RE.finditer(xml))
        eilute = lambda poz: next((r for r in eil if r.start() <= poz < r.end()), None)
        lten = 'LTEN' in f
        darbai = []                  # (pradžia, pabaiga, nauji baitai, įterptų pastraipų skaičius)
        apr = []
        # (1) pasiūlymų pateikimo skyriuje
        if not any(_AW_LT1 in t for t in T):
            k = [i for i, t in enumerate(beNr) if _re.match(po_re, t)]
            if len(k) != 1:
                raise SystemExit(f'AW: {f} - „{po_re[:40]}“ rasta {len(k)} kartų')
            k = k[0]; r = eilute(PS[k].start())
            if lten:
                if r is None:
                    raise SystemExit(f'AW: {f} - (1) pastraipa ne lentelėje')
                auto = _aw_auto(r.group(0))
                darbai.append((r.end(), r.end(), _aw_eilute(r.group(0), [None if auto else f'{sk}.{nuo}.', _AW_LT1, _AW_EN1]), 3))
                riba = r.end()
            else:
                darbai.append((PS[k].end(), PS[k].end(), _aw_pastraipa(PS[k].group(0), _AW_LT1), 1))
                riba = PS[k].end()
            apr.append(f'(1) po „{T[k][:45]}...“ - {sk}.{nuo}.')
            # vėlesni rankiniai to paties skyriaus numeriai +1
            for j, m in enumerate(PS):
                if m.start() < riba:
                    continue
                mm = _re.match(r'^(\s*)%d\.(\d+)(?=[.\s]|$)' % sk, _pastraipos_tekstas(m.group(0)))
                if mm and int(mm.group(2)) >= nuo:
                    seg = m.group(0); t0 = _pastraipos_tekstas(seg)
                    nr = str(int(mm.group(2)) + 1)
                    darbai.append((m.start(), m.end(), _keisk_pastraipa(seg, [(mm.start(2), mm.end(2), nr)]), 0))
                    apr.append(f'    {t0[:mm.end(2) + 4].strip()} -> {sk}.{nr}{t0[mm.end(2):mm.end(2) + 4]}')
        # (2) atmetimo pagrindas prieš paskutinį sąrašo punktą
        if not any(_AW_LT2 in t for t in T):
            k = [i for i, t in enumerate(beNr) if _AW_ATMETIMAS.match(t)]
            if len(k) != 1:
                raise SystemExit(f'AW: {f} - atmetimo sąrašo paskutinis punktas rastas {len(k)} kartų')
            k = k[0]; r = eilute(PS[k].start())
            if lten and _aw_auto(r.group(0)):   # MVP LT/EN: nauja eilutė prieš paskutinę, numeris automatinis
                darbai.append((r.start(), r.start(), _aw_eilute(r.group(0), [None, _AW_LT2, _AW_EN2]), 3))
                apr.append(f'(2) nauja eilutė prieš „{T[k][:40]}...“ (automatinis numeris)')
            elif lten:
                cells = list(_AW_TC_RE.finditer(r.group(0)))
                num_seg = _P_RE.search(cells[0].group(0)); nt = _pastraipos_tekstas(num_seg.group(0))
                mm = _re.match(r'^\s*(\d+(?:\.\d+)+)\.?\s*$', nt)
                if not mm:
                    raise SystemExit(f'AW: {f} - atmetimo punkto numeris „{nt}“')
                darbai.append((r.start(), r.start(), _aw_eilute(r.group(0), [mm.group(1) + '.', _AW_LT2, _AW_EN2]), 3))
                g = mm.group(1).rsplit('.', 1); nr = g[0] + '.' + str(int(g[1]) + 1)
                s0 = r.start() + cells[0].start() + num_seg.start(); seg = num_seg.group(0)
                darbai.append((s0, s0 + len(seg), _keisk_pastraipa(seg, [(mm.start(1), mm.end(1), nr)]), 0))
                apr.append(f'(2) {mm.group(1)}. - nauja eilutė, „{T[k][:40]}...“ -> {nr}.')
            else:
                seg = PS[k].group(0); t0 = _pastraipos_tekstas(seg); mm = _re.match(r'^\s*(\d+(?:\.\d+)+)\.?\s*', t0)
                if mm:   # rankinis numeris (SSD LT)
                    g = mm.group(1).rsplit('.', 1); nr = g[0] + '.' + str(int(g[1]) + 1)
                    darbai.append((PS[k].start(), PS[k].start(), _aw_pastraipa(seg, mm.group(1) + '. ' + _AW_LT2), 1))
                    darbai.append((PS[k].start(), PS[k].end(), _keisk_pastraipa(seg, [(mm.start(1), mm.end(1), nr)]), 0))
                    apr.append(f'(2) {mm.group(1)}. - nauja pastraipa, „{T[k][:40]}...“ -> {nr}.')
                else:
                    darbai.append((PS[k].start(), PS[k].start(), _aw_pastraipa(seg, _AW_LT2), 1))
                    apr.append(f'(2) prieš „{T[k][:45]}...“')
        # (3) nulinė kaina - neįprastai mažos kainos punkto gale (LT ir EN)
        for re_, tx in zip(_AW_NMK, (_AW_LT3, _AW_EN3)):
            if not lten and tx is _AW_EN3:
                continue
            if any(tx in t for t in T):
                continue
            k = [i for i, t in enumerate(T) if re_.search(t)]
            if len(k) != 1:
                raise SystemExit(f'AW: {f} - neįprastai mažos kainos punktas ({tx[:8]}) rastas {len(k)} kartų')
            seg = PS[k[0]].group(0); t0 = _pastraipos_tekstas(seg)
            if _RAUD_RE.search(seg):
                raise SystemExit(f'AW: {f} - neįprastai mažos kainos punkte raudonas tekstas')
            pab = len(t0.rstrip())
            darbai.append((PS[k[0]].start(), PS[k[0]].end(), _keisk_pastraipa(seg, [(pab, len(t0), ' ' + tx)]), 0))
            apr.append(f'(3) {"EN" if tx is _AW_EN3 else "LT"}: „...{T[k[0]][-30:]}“ + „{tx[:30]}...“')
        if not darbai:
            continue
        print(f"  {f}.docx:")
        for a in apr:
            print("    " + a)
        viso += 1
        if not taisyk:
            continue
        # tie patys baitai keičiami vieną kartą; įterpimai toje pačioje vietoje - prieš keitimą
        darbai.sort(key=lambda d: (d[0], d[1] - d[0]))
        out, poz = [], 0
        for a, b, nauja, _ in darbai:
            if a < poz:
                raise SystemExit(f'AW: {f} - persidengiantys pakeitimai')
            out.append(xml[poz:a]); out.append(nauja); poz = b
        out.append(xml[poz:])
        nx = b''.join(out)
        items['word/document.xml'] = nx
        with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as zout:
            for info in infos:
                zout.writestr(info, items[info.filename])
        # žemėlapis: pastraipų tekstai iš naujo, tuščių eilučių indeksai pastumiami
        zf = Path(__file__).parent / 'zemelapiai' / (f + '.json')
        raw = zf.read_text(encoding='utf-8'); Z = _json.loads(raw)
        for kk in ('blokai', 'vienetai', 'raudonosPastabos', 'intarpai'):
            if Z.get(kk):
                raise SystemExit(f"{zf.name}: {kk} netuščias - indeksų pastūmimas neįgyvendintas")
        NP = [_pastraipos_tekstas(m.group(0)).strip() for m in _VISOS_P_RE.finditer(nx)]
        for e in Z.get('tuscios', []):
            e['i'] += sum(n for a, b, _, n in darbai if a <= PS[e['i']].start())
            if NP[e['i']] != e.get('text', NP[e['i']]):
                raise SystemExit(f"{zf.name}: tuščios eilutės {e['i']} tekstas nesutampa")
        Z['paras'] = {str(i): t for i, t in enumerate(NP)}
        zf.write_text(_json.dumps(Z, ensure_ascii=False, indent=1) + ('\n' if raw.endswith('\n') else ''), encoding='utf-8')
        print(f"      {zf.name}: {len(PS)} -> {len(NP)} pastraipų")
    return viso


# AX. SSD LT/EN BPS numeris „11.19.“ (2026-12-05, naudotojo „Taip, ištaisykite“; redakcinė korekcija): po „11.18.“ eilutė „Galutiniai pasiūlymai
#     bus vertinami vadovaujantis SPS nurodytais kriterijais.“ pažymėta „11.29.“ (toliau - 11.20.; „11.29.“ kartojasi vėliau). Klaida yra ir
#     LITGRID formoje (naujausiame 2026-12 pakete). SSD LT BPS tas punktas - „11.19.“. Keičiamas tik šios eilutės numerio langelis ir jo
#     žemėlapio pastraipa (pastraipų skaičius nekinta); pakartotinai - 0.
def _ssd_lten_1119(taisyk):
    import json as _json
    print("\nSSD LT/EN BPS NUMERIS „11.19.“ (AX, 2026-12-05):")
    f = 'SSD_LTEN_BPS'
    path = TPL / (f + '.docx')
    with zipfile.ZipFile(path) as zin:
        infos = zin.infolist(); items = {n: zin.read(n) for n in zin.namelist()}
    xml = items['word/document.xml']
    rows = list(_TR_RE.finditer(xml))
    L = [[_pastraipos_tekstas(c).strip() for c in _TC_RE.findall(r.group(0))] for r in rows]
    k = [j for j, x in enumerate(L) if len(x) == 3 and x[1].startswith('Galutiniai pasiūlymai bus vertinami vadovaujantis SPS nurodytais kriterijais')]
    if len(k) != 1:
        raise SystemExit(f'AX: {f} - eilutė rasta {len(k)} kartų')
    k = k[0]
    if L[k][0] == '11.19.':
        return 0
    if L[k][0] != '11.29.' or L[k - 1][0] != '11.18.' or L[k + 1][0] != '11.20.':
        raise SystemExit(f'AX: {f} - netikėti numeriai: {L[k - 1][0]} {L[k][0]} {L[k + 1][0]}')
    r = rows[k]; p0 = _P_RE.search(r.group(0)); t0 = _pastraipos_tekstas(p0.group(0)); j0 = t0.index('11.29')
    seg = r.group(0)[:p0.start()] + _keisk_pastraipa(p0.group(0), [(j0, j0 + len('11.29'), '11.19')]) + r.group(0)[p0.end():]
    kp = len(_VISOS_P_RE.findall(xml[:r.start() + p0.start()]))
    print(f"  {f}.docx: „11.29. {L[k][1][:45]}...“ -> „11.19.“ (po 11.18., prieš 11.20.)")
    if not taisyk:
        return 1
    items['word/document.xml'] = xml[:r.start()] + seg + xml[r.end():]
    with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as zout:
        for info in infos:
            zout.writestr(info, items[info.filename])
    zf = Path(__file__).parent / 'zemelapiai' / (f + '.json')
    raw = zf.read_text(encoding='utf-8'); Z = _json.loads(raw)
    if Z['paras'].get(str(kp), '').strip() != '11.29.':
        raise SystemExit(f"{zf.name}: pastraipa {kp} - „{Z['paras'].get(str(kp))}“, laukta „11.29.“")
    Z['paras'][str(kp)] = '11.19.'
    zf.write_text(_json.dumps(Z, ensure_ascii=False, indent=1) + ('\n' if raw.endswith('\n') else ''), encoding='utf-8')
    print(f"      {zf.name}: pastraipa {kp} „11.29.“ -> „11.19.“")
    return 1


# AY. LITGRID 2026 m. lapkričio formų pakeitimai (formų stebėsena 2026-12-05, naudotojo „Taip, perkelkite 1-5 punktus.“ 2026-12-06):
#     - konfidencialios informacijos priedas (LT): „Lentelėje Nr. 1“ -> „1 lentelėje“, „Pirkimų įstatymo“ -> „PĮ“ (tas pats priedas lentelės
#       eilutėse jau rašo „PĮ 32 straipsnio 2 dalimi“). Taip - 4 LITGRID lapkričio paketuose; kituose (ir naujausiuose) - kaip iki šiol,
#       todėl ankstesnis tekstas lieka žinoma versija (formu-versijos.py). LT/EN priedas nekeičiamas (LITGRID LT/EN paketai - kaip šablone).
#     - pasiūlymo formos (TSD ir ND LT): „2025 m.rugpjūčio“ -> „2025 m. rugpjūčio“ (redakcinė korekcija; kitose formose - su tarpu).
#       LITGRID TSD formoje (2 paketai) „partnerių etikos kodeksu“ pakeista į „tiekėjų etikos kodeksu“ - neperkelta: 2025-08-01 EPSO-G
#       dokumentas vadinasi „Partnerių etikos kodeksas“ (EPSO-G puslapis „Antikorupcinė veikla“, 2026-12-06), taip rašo 22 šablonai ir
#       sutarčių SS; „tiekėjų etikos kodeksas“ - 2022 m. dokumento pavadinimas.
_AY_KONFINFO = [(_re.compile(r'Atkreipiame tiekėjų dėmesį, kad (Lentelėje Nr\. 1) nurodyta'), '1 lentelėje', 1),
                (_re.compile(r'Atkreipiame dėmesį, kad vadovaujantis (Pirkimų įstatymo) 32 straipsnio 2 dalimi, konfidencialia negalima'), 'PĮ', 1),
                (_re.compile(r'^2\) jeigu tai pažeistų (Pirkimų įstatymo) 46 ir 68 straipsniuose'), 'PĮ', 1)]
_AY_DATA = [(_re.compile(r'bus susipažinę su 2025 m\.()rugpjūčio 1 d\. EPSO-G valdybos'), ' ', 1)]
_AY_RAUDONI = []


def _ay_litgrid_2026_11(taisyk):
    print("\nLITGRID 2026-11: konfidencialios informacijos priedas ir „m. rugpjūčio“ (AY, 2026-12-06):")
    n = _su_zemelapiais(_be_raudono(_AY_KONFINFO, _AY_RAUDONI), ['PRIEDAI_LT_KONFINFO'], 'konfidenciali informacija', taisyk)
    n += _su_zemelapiais(_be_raudono(_AY_DATA, _AY_RAUDONI), ['TSD_LT_PASIULYMAS', 'ND_LT_PASIULYMAS'], '„m. rugpjūčio“', taisyk)
    for t in _AY_RAUDONI:
        print("      raudonas tekstas - nelieciama: ..." + t)
    return n


if __name__ == '__main__':
    taisyk = '--taisyk' in sys.argv
    print("=" * 74)
    print("LITGRID sablonu QA taisymai" + ("" if taisyk else "  [PERZIURA - nieko nerasoma]"))
    print("=" * 74)
    n = taisymas_2(taisyk)
    n += taisymas_url(taisyk)
    n += taisymas_tekstas(taisyk)
    print("\n" + "=" * 74)
    print(f"Is viso: {n} pakeitimai" + ("  IRASYTA" if taisyk else "  (paleiskite su --taisyk)"))
