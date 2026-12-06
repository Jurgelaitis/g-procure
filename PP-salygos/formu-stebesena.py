#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
PP-salygos: LITGRID formų stebėsena (2026-12-05, naudotojo „Taip, pradėkime nuo formų stebėsenos“).

KAM. LITGRID keičia pirkimo dokumentų formas be atskiro pranešimo: 2026 m. lapkričio bendrųjų pirkimo sąlygų papildymą (neigiama ir nulinė
kaina) pastebėjome tik po trijų savaičių. Įrankis paima naujus LITGRID pirkimus iš CVP IS (viešas dokumentų paketas), atpažįsta jame
standartines formas ir palygina jas su PP-salygos šablonais. Ataskaitoje - tik skirtumai, kurių nepaaiškina žinomos versijos
(zemelapiai/formu-versijos.json, zemelapiai/sutarciu-versijos.json, šablonų git istorija) ir kurie dar nebuvo parodyti. Šablonų ir
saugyklos nekeičia: ką perkelti, sprendžia žmogus (per sablonu-taisymai.py, sutarciu-sablonai.py).

KAIP.
  - pirkimų sąrašas - G-Procure serverio CVP IS paieška (VPT duomenys): vykdytojas „LITGRID AB“, nuo paskutinės patikros, be rinkos
    konsultacijų (jų paketuose sąlygų nėra);
  - paketas - iš CVP IS be prisijungimo, kaip naršyklėje (dokumentų sąrašas -> atsisiuntimo paruošimas -> ZIP), į laikiną aplanką, kuris
    po patikros ištrinamas; vidiniai ZIP išskleidžiami; PDF ir DOC nelyginami, bet suskaičiuojami ataskaitoje;
  - atpažinimas - ilgesnių (> 40 ženklų) pastraipų sutapimas su šablonu: aprėptis ir tikslumas >= 0,4;
  - bendrosios sąlygos (BPS, sutarčių BS) nepildomos: rodomi pakeisti, nauji ir pakete nerasti tekstai; kitos formos (SPS, pasiūlymo ir
    paraiškos formos, priedai, sutarčių SS) pildomos: rodomi tik pakeisti nepildomi tekstai - be numerių skirtumų, pasirinktų alternatyvų ir
    išbrauktų dalių (tai pildymas, ne formos pakeitimas);
  - tekstas ir maiša - kaip GP_PALYGINIMAS (formu-versijos.py norm ir maisa).
Asmens duomenų nerenka. Būsena (kurie pirkimai patikrinti, kurie skirtumai jau parodyti) ir ataskaitos - tik nurodytame aplanke (privačiame).

Naudojimas:
    python3 PP-salygos/formu-stebesena.py --aplankas <privatus aplankas> [--nuo 2026-11-16] [--daugiausia 20]
    python3 PP-salygos/formu-stebesena.py --aplankas <...> --paketai <ZIP ar DOCX aplankas> [...]    # be tinklo (patikrai)
Testai: .github/testai/formu_stebesena_testai.py (paleidžia .github/testai/paleisk.py).
"""
import argparse, datetime, difflib, http.cookiejar, io, json, os, re, subprocess, sys, tempfile, time, urllib.parse, urllib.request, zipfile
from pathlib import Path
from xml.etree import ElementTree as ET
from importlib import import_module

REPO = Path(__file__).resolve().parent.parent
TPL = REPO / 'PP-salygos' / 'templates'
ZEM = REPO / 'PP-salygos' / 'zemelapiai'
sys.path.insert(0, str(REPO / 'PP-salygos'))
FV = import_module('formu-versijos')          # norm, maisa, W - kaip GP_PALYGINIMAS
W = FV.W

PAIESKA = 'https://api.g-procure.com/api/cvpis/paieska'
CVP_IS = 'https://viesiejipirkimai.lt/epps/cft/'
CVP_IS_NUORODA = CVP_IS + 'prepareViewCfTWS.do?resourceId='
NAUDOTOJO_AGENTAS = 'G-Procure formu stebesena (https://g-procure.com/saugumas.html)'
VYKDYTOJAS = 'LITGRID AB'
BE_SALYGU = {'Preliminary Market Consultation'}
MAX_PAKETAS = 1024 * 1024 * 1024            # paketas rašomas į laikiną failą, ne į atmintį
MAX_FAILAS = 80 * 1024 * 1024
MAX_ISSKLEISTA = 600 * 1024 * 1024
RAUDONA = {'FF0000', 'C00000', 'ED1C24'}
ILGA = 40                                       # atpažinimui ir pildomų formų skirtumams - ilgesnės pastraipos
RIBA_ATPAZINTI = 0.4
RIBA_PORA = 0.5                                 # žodžių porų sutapimas: ta pati pastraipa, pakeista
SABLONAS_RE = re.compile(r'^(AKV|AK|MVP|ND|SSD|TSD|DPSK|DPSP)_(LT|LTEN)_[A-Z]+$|^PRIEDAI_(LT|LTEN)_[A-Z]+$|^sutartys/[A-Z_0-9]+$')


class Klaida(Exception):
    def __init__(self, rusis, tekstas=''):
        super().__init__(rusis + (': ' + tekstas if tekstas else ''))
        self.rusis = rusis


# ---------------------------------------------------------------- Word tekstas
class Pastraipa:
    __slots__ = ('t', 'n', 'pildoma')

    def __init__(self, t, n, pildoma):
        self.t, self.n, self.pildoma = t, n, pildoma


def _xml(b):
    # Nepatikimas failas: DTD ir esybių nepriimame (expat be išplėtimų ribos)
    if re.search(rb'<!DOCTYPE|<!ENTITY', b[:4096], re.I):
        raise Klaida('netinkamas', 'XML su DTD')
    return ET.fromstring(b)


def pastraipos(docx_baitai):
    """Netuščios dokumento pastraipos (ir lentelėse), be turinio eilučių. pildoma - raudona, paryškinta fonu ar su pildoma vieta."""
    with zipfile.ZipFile(io.BytesIO(docx_baitai)) as z:
        info = z.getinfo('word/document.xml')
        if info.file_size > MAX_FAILAS:
            raise Klaida('per_didelis', 'word/document.xml')
        root = _xml(z.read(info))
    kunas = root.find(W + 'body')
    if kunas is None:
        return []
    out = []
    for p in kunas.iter(W + 'p'):
        ppr = p.find(W + 'pPr')
        st = ppr.find(W + 'pStyle') if ppr is not None else None
        if st is not None and re.match(r'(?i)^(toc|turinys)', st.get(W + 'val') or ''):
            continue
        if any(re.search(r'\b(TOC|PAGEREF)\b', x.text or '') for x in p.iter(W + 'instrText')):
            continue
        txt, pildoma = '', False
        for r in p.iter(W + 'r'):
            t = ''.join((x.text or '') if x.tag == W + 't' else ' ' for x in r if x.tag in (W + 't', W + 'tab'))
            if t.strip():
                rpr = r.find(W + 'rPr')
                if rpr is not None:
                    c, h, s = rpr.find(W + 'color'), rpr.find(W + 'highlight'), rpr.find(W + 'shd')
                    if (c is not None and (c.get(W + 'val') or '').upper() in RAUDONA) or h is not None or \
                       (s is not None and (s.get(W + 'fill') or '').upper() not in ('', 'AUTO', 'FFFFFF')):
                        pildoma = True
            txt += t
        t = re.sub(r'\s+', ' ', txt).strip()
        if not t:
            continue
        if re.search(r'\[|_{3,}|…|\.\.\.|\((įrašyti|įrašomas|nurodyti|fill in)', t, re.I):
            pildoma = True
        n = FV.norm(t)
        if n:
            out.append(Pastraipa(t, n, pildoma))
    return out


# ---------------------------------------------------------------- šablonai ir žinomos versijos
def _git_maisos(rel):
    """Šablono versijos git istorijoje: (visų versijų pastraipų maišos, maišos, buvusios VISOSE versijose).
    Be istorijos (pvz. CI sekliame klone) - (tuščia, None)."""
    try:
        r = subprocess.run(['git', '-C', str(REPO), 'log', '--format=%H', '--', rel], capture_output=True, text=True, timeout=60)
    except Exception:
        return set(), None
    visos, visada = set(), None
    for h in r.stdout.split():
        b = subprocess.run(['git', '-C', str(REPO), 'show', f'{h}:{rel}'], capture_output=True, timeout=60).stdout
        try:
            m = {FV.maisa(p.n) for p in pastraipos(b)}
        except Exception:
            continue
        visos |= m
        visada = m if visada is None else visada & m
    return visos, visada


def sablonai(su_git=True, kesas=None):
    """{id: {'P': [Pastraipa], 'D': set(n), 'ilgi': set(n), 'K': žinomų versijų maišos, 'V': {maiša: versija},
             'visada': maišos, buvusios visose šablono versijose (None - nežinoma), 'pildomas': bool}}"""
    fv = json.loads((ZEM / 'formu-versijos.json').read_text(encoding='utf-8'))['formos']
    sv = json.loads((ZEM / 'sutarciu-versijos.json').read_text(encoding='utf-8'))['sablonai']
    kesas_d = {}
    if kesas and Path(kesas).exists():
        try:
            kesas_d = json.loads(Path(kesas).read_text(encoding='utf-8'))
        except Exception:
            kesas_d = {}
    nauji_kesui = {}
    T = {}
    for p in sorted(list(TPL.glob('*.docx')) + list((TPL / 'sutartys').glob('*.docx'))):
        sid = p.relative_to(TPL).as_posix()[:-5]
        if not SABLONAS_RE.match(sid):
            continue
        st = sid.split('/')[-1]
        P = pastraipos(p.read_bytes())
        V = {}
        for k, v in fv.get(st, {}).items():
            if isinstance(v, list):
                for h in v:
                    V[h] = k
        for k, v in sv.get(st, {}).get('kitos_versijos', {}).items():
            for h in v:
                V[h] = k
        K, visada = set(V), None
        if su_git:
            rel = p.relative_to(REPO).as_posix()
            raktas = rel + '@' + subprocess.run(['git', '-C', str(REPO), 'log', '-1', '--format=%H', '--', rel],
                                                capture_output=True, text=True).stdout.strip()
            g = kesas_d.get(raktas)
            if not isinstance(g, dict):
                visos, vis = _git_maisos(rel)
                g = {'visos': sorted(visos), 'visada': None if vis is None else sorted(vis)}
            nauji_kesui[raktas] = g
            K |= set(g['visos'])
            visada = None if g['visada'] is None else set(g['visada'])
        T[sid] = {'P': P, 'D': {x.n for x in P}, 'ilgi': {x.n for x in P if len(x.n) > ILGA}, 'K': K, 'V': V, 'visada': visada,
                  'pildomas': not re.search(r'_(BPS|BS)$', st)}
    if kesas and su_git:
        try:
            Path(kesas).write_text(json.dumps(nauji_kesui), encoding='utf-8')
        except OSError:
            pass
    return T


def pavadinimas(sid):
    st = sid.split('/')[-1]
    B = {'AKV': 'centralizuotas atviras konkursas (VPĮ)', 'AK': 'atviras konkursas', 'MVP': 'mažos vertės pirkimas',
         'ND': 'neskelbiamos derybos', 'SSD': 'supaprastintos skelbiamos derybos', 'TSD': 'tarptautinės skelbiamos derybos',
         'DPSK': 'DPS sukūrimas', 'DPSP': 'DPS konkretus pirkimas'}
    D = {'BPS': 'bendrosios pirkimo sąlygos', 'SPS': 'specialiosios pirkimo sąlygos', 'PASIULYMAS': 'pasiūlymo forma',
         'PARAISKA': 'paraiškos forma', 'SALYGOS': 'pirkimo sąlygos'}
    m = re.match(r'^([A-Z]+)_(LT|LTEN)_([A-Z]+)$', st)
    kalba = lambda k: 'LT/EN' if k == 'LTEN' else 'LT'
    if sid.startswith('sutartys/'):
        m2 = re.search(r'_(BS|SS\d?)$', st)
        return (st + ' - sutarties ' + ('bendrosios' if m2 and m2.group(1) == 'BS' else 'specialiosios') + ' sąlygos')
    if m and m.group(1) == 'PRIEDAI':
        return st + ' - priedas ' + kalba(m.group(2))
    if m:
        return f"{st} - {B.get(m.group(1), m.group(1))}, {D.get(m.group(3), m.group(3).lower())} ({kalba(m.group(2))})"
    return st


# ---------------------------------------------------------------- palyginimas
MENESIAI = ('sausio|vasario|kovo|balandžio|gegužės|birželio|liepos|rugpjūčio|rugsėjo|spalio|lapkričio|gruodžio|'
            'january|february|march|april|may|june|july|august|september|october|november|december')


def _zodziai(n):
    return re.findall(r'\w+|#', n)


def _poros(n):
    w = _zodziai(n)
    return {w[i] + ' ' + w[i + 1] for i in range(len(w) - 1)}


def _panasumas(a, b):
    return len(a & b) / max(1, len(a | b))


def _be_skyrybos(n):
    return re.sub(r'[\W_]+', '', n)


def _kauke(n):
    """Pildomos vietos ir pirkimo duomenys -> #: skaičiai, datos, X, ___, [ ], ... (pildomose formose tai - pildymas)."""
    s = re.sub(r'\b(' + MENESIAI + r')\b', '#', n)
    s = re.sub(r'\d+|\bx{1,3}\b|_{2,}|…|\.{3}|\[[^\]]*\]', '#', s)
    return re.sub(r'#(?:[\s.,;:/()-]*(?:ir/ar|ir|ar|and/or|and|or)?[\s.,;:/()-]*#)+', '#', s)


def atpazink(P, T):
    """(šablono id, aprėptis, tikslumas) arba (None, ...). Aprėptis - kiek šablono ilgų pastraipų yra dokumente; tikslumas - atvirkščiai."""
    il = {x.n for x in P if len(x.n) > ILGA}
    geriausias = (0.0, None, 0.0, 0.0)
    if not il:
        return None, 0.0, 0.0
    for sid, S in T.items():
        k = len(il & S['ilgi'])
        if not k:
            continue
        a, t = k / len(S['ilgi']), k / len(il)
        f = 2 * a * t / (a + t)
        if f > geriausias[0]:
            geriausias = (f, sid, a, t)
    _, sid, a, t = geriausias
    if sid is None or min(a, t) < RIBA_ATPAZINTI:
        return None, a, t
    return sid, a, t


def skirtumai(senas, naujas):
    """Žodžių lygio skirtumai originaliame tekste: [(buvo, dabar)]"""
    a, b = senas.split(), naujas.split()
    out = []
    for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if op != 'equal':
            out.append((' '.join(a[i1:i2]), ' '.join(b[j1:j2])))
    return out


def _tik_isbraukta(sablono, pakete):
    """Pakete - šablono tekstas be kai kurių žodžių (pasirinkta alternatyva, išbraukta nereikalinga dalis)."""
    a, b = _zodziai(sablono), _zodziai(pakete)
    return all(op in ('equal', 'delete') for op, *_ in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes())


def _vienas(P):
    return list(dict((x.n, x) for x in P).values())


def palygink(P, S):
    """Dokumento pastraipos prieš šabloną S. Grąžina {'pakeisti': [(šablono, pakete)], 'nauji': [...], 'nera': [...]}.
    Nepildomos (BPS, BS): visi skirtumai, išskyrus žinomas versijas, skyrybą ir mūsų vėliau pridėtų pastraipų nebuvimą senesniame pakete.
    Pildomos: tik nepildomo šablono teksto pakeitimai, ne pildymas (skaičiai, datos, X, pasirinkta alternatyva, išbraukta dalis)."""
    D = {x.n for x in P}
    nauji = [x for x in _vienas(P) if len(x.n) > 3 and x.n not in S['D'] and FV.maisa(x.n) not in S['K']]
    zinomi = [_poros(x.n) for x in P if x.n not in S['D'] and FV.maisa(x.n) in S['K']]
    pakeisti, like_nauji, nera = [], [], []
    if not S['pildomas']:
        trukst = [x for x in _vienas(S['P'])
                  if len(x.n) > 3 and x.n not in D and not any(_panasumas(_poros(x.n), z) >= RIBA_PORA for z in zinomi if z)]
        poros = sorted(((_panasumas(_poros(n.n), _poros(t.n)), i, j) for i, n in enumerate(nauji) for j, t in enumerate(trukst)), reverse=True)
        pi, pj = set(), set()
        for s, i, j in poros:
            if s < RIBA_PORA:
                break
            if i in pi or j in pj:
                continue
            pi.add(i); pj.add(j)
            if _be_skyrybos(trukst[j].n) != _be_skyrybos(nauji[i].n):
                pakeisti.append((trukst[j], nauji[i]))
        like_nauji = [x for i, x in enumerate(nauji) if i not in pi]
        # mūsų šablone vėliau atsiradusi pastraipa (pvz. LITGRID papildymas, perkeltas į šabloną) senesniame pakete natūraliai nebūna
        nera = [x for j, x in enumerate(trukst) if j not in pj and (S.get('visada') is None or FV.maisa(x.n) in S['visada'])]
    else:
        fiks = [(t, _poros(t.n)) for t in _vienas(S['P']) if not t.pildoma and len(t.n) > ILGA and t.n not in D]
        for x in nauji:
            if len(x.n) <= ILGA:
                continue
            px = _poros(x.n)
            if not px:
                continue
            s, t = max(((_panasumas(px, pt), t) for t, pt in fiks), key=lambda q: q[0], default=(0, None))
            if s < RIBA_PORA:
                continue
            ka, kb = _kauke(t.n), _kauke(x.n)
            if _be_skyrybos(ka) == _be_skyrybos(kb) or _tik_isbraukta(ka, kb):
                continue
            pakeisti.append((t, x))
    eile = {x.n: i for i, x in enumerate(S['P'])}
    pakeisti.sort(key=lambda q: eile.get(q[0].n, 0))
    return {'pakeisti': pakeisti, 'nauji': like_nauji, 'nera': nera, 'pildomas': S['pildomas']}


def radinio_raktas(sid, rusis, sablono, pakete):
    return FV.maisa('|'.join([sid, rusis, sablono.n if sablono else '', pakete.n if pakete else '']))


# ---------------------------------------------------------------- paketai
def isskleisk(saltinis, kelias='', gylis=0, viso=None):
    """ZIP (baitai arba failo kelias; ir vidiniai ZIP, ASiC) -> ([(vardas, docx baitai)], [(vardas, plėtinys)] nelyginami)"""
    viso = viso if viso is not None else [0]
    docx, kiti = [], []
    try:
        z = zipfile.ZipFile(io.BytesIO(saltinis) if isinstance(saltinis, (bytes, bytearray)) else saltinis)
    except (zipfile.BadZipFile, OSError):
        kiti.append((kelias or 'paketas', 'ne ZIP'))
        return docx, kiti
    with z:
        for i in z.infolist():
            if i.is_dir():
                continue
            vardas = (kelias + '/' if kelias else '') + i.filename
            ext = i.filename.lower().rsplit('.', 1)[-1] if '.' in i.filename else ''
            if i.file_size > MAX_FAILAS or viso[0] + i.file_size > MAX_ISSKLEISTA:
                kiti.append((vardas, 'per didelis'))
                continue
            if ext in ('zip', 'asice', 'adoc', 'sce') and gylis < 4:
                viso[0] += i.file_size
                d, k = isskleisk(z.read(i), vardas, gylis + 1, viso)
                docx += d; kiti += k
            elif ext == 'docx':
                viso[0] += i.file_size
                docx.append((vardas, z.read(i)))
            elif ext in ('pdf', 'doc', 'rtf', 'odt', 'xlsx', 'xls'):
                kiti.append((vardas, ext.upper()))
    return docx, kiti


def _atidaryk(opener, adresas, laikas=120):
    req = urllib.request.Request(adresas, headers={'User-Agent': NAUDOTOJO_AGENTAS, 'Accept': '*/*'})
    return opener.open(req, timeout=laikas)


class _BePeradresavimo(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        raise Klaida('prisijungimas' if re.search(r'/cas/login|/login\b|authenticate', newurl or '', re.I) else 'nera', newurl or '')


def atsisiusk(pid, kur):
    """Viešas pirkimo dokumentų paketas (ZIP) iš CVP IS be prisijungimo į failą kur; Klaida su rūšimi - kitaip."""
    pid = int(pid)
    cj = http.cookiejar.CookieJar()
    op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj), _BePeradresavimo())
    try:
        for a in (f'listContractDocuments.do?resourceId={pid}', f'prepareAnonymousDownload.do?resourceId={pid}&isContract=null'):
            with _atidaryk(op, CVP_IS + a) as r:
                r.read(5 * 1024 * 1024)
        with _atidaryk(op, CVP_IS + f'downloadCftResourceItems.do?resourceId={pid}&resourceType=ContractDocument&isContract=null', 300) as r:
            ilgis = int(r.headers.get('Content-Length') or 0)
            if ilgis > MAX_PAKETAS:
                raise Klaida('per_didelis', f'{ilgis} B')
            viso = 0
            with open(kur, 'wb') as f:
                while True:
                    gabalas = r.read(1024 * 1024)
                    if not gabalas:
                        break
                    viso += len(gabalas)
                    if viso > MAX_PAKETAS:
                        raise Klaida('per_didelis', f'> {MAX_PAKETAS} B')
                    f.write(gabalas)
    except Klaida:
        raise
    except urllib.error.HTTPError as e:
        raise Klaida('nera' if e.code == 404 else 'rysys', f'HTTP {e.code}')
    except Exception as e:
        raise Klaida('rysys', type(e).__name__)
    with open(kur, 'rb') as f:
        if f.read(2) != b'PK':
            raise Klaida('ne_zip')
    return kur


def pirkimai(nuo):
    """LITGRID AB pirkimai, paskelbti nuo datos (VPT duomenys per G-Procure serverį), be rinkos konsultacijų."""
    out, psl = [], 1
    while psl <= 10:
        q = urllib.parse.urlencode({'vykdytojas': 'LITGRID', 'rikiuoti': 'naujausi', 'nuo': nuo, 'psl': psl})
        try:
            with urllib.request.urlopen(urllib.request.Request(PAIESKA + '?' + q, headers={'User-Agent': NAUDOTOJO_AGENTAS}), timeout=60) as r:
                d = json.loads(r.read(5 * 1024 * 1024).decode('utf-8'))
        except Exception as e:
            raise Klaida('paieska', type(e).__name__)
        rez = d.get('rezultatai')
        if not isinstance(rez, list):
            raise Klaida('paieska', str(d.get('klaida') or 'netikėtas atsakymas'))
        out += atrink(rez)
        if len(rez) < int(d.get('dydis') or 20) or psl * int(d.get('dydis') or 20) >= int(d.get('viso') or 0):
            break
        psl += 1
    else:
        raise Klaida('paieska', 'per daug pirkimų (> 200) - nurodykite vėlesnę --nuo datą')
    return out


def atrink(rezultatai):
    out = []
    for x in rezultatai:
        if not isinstance(x, dict) or not re.match(r'^\d{5,9}$', str(x.get('id', ''))):
            continue
        ca = str(x.get('caName') or '')
        if not re.match(r'^' + re.escape(VYKDYTOJAS) + r'(\s*\(|$)', ca) or x.get('procedure') in BE_SALYGU:
            continue
        out.append({'id': int(x['id']), 'pavadinimas': str(x.get('title') or '')[:300], 'data': str(x.get('datePublished') or '')[:10],
                    'budas': str(x.get('procedure') or '')})
    return out


# ---------------------------------------------------------------- vienas paketas
def patikrink_paketa(paketas, T, kilme):
    """paketas - ZIP baitai arba kelias; kilme - {'id', 'pavadinimas', 'data', 'budas'}; grąžina dokumentų rezultatus ir nelygintus failus."""
    docx, kiti = isskleisk(paketas)
    dok = []
    for vardas, b in docx:
        try:
            P = pastraipos(b)
        except Exception as e:
            kiti.append((vardas, 'neperskaityta (' + (e.rusis if isinstance(e, Klaida) else type(e).__name__) + ')'))
            continue
        sid, a, t = atpazink(P, T)
        if not sid:
            dok.append({'vardas': vardas, 'sablonas': None})
            continue
        dok.append({'vardas': vardas, 'sablonas': sid, 'apreptis': a, 'tikslumas': t, **palygink(P, T[sid])})
    return {'kilme': kilme, 'dokumentai': dok, 'kiti': kiti}


def surink(r):
    """Paketo radiniai be pasikartojimų (tas pats skirtumas keliuose failuose, pvz. dalių pasiūlymo formose - vienas radinys).
    Pildomose formose raktas - šablono pastraipa (skirtingų pirkimų pildymas skiriasi, formos pakeitimas - ne)."""
    out = {}
    for d in r['dokumentai']:
        if not d['sablonas']:
            continue
        for rus, a, b in _radiniai(d):
            k = radinio_raktas(d['sablonas'], rus, a, None if d['pildomas'] else b)
            x = out.setdefault(k, {'raktas': k, 'sablonas': d['sablonas'], 'rusis': rus, 'a': a, 'b': b, 'variantai': {},
                                   'failai': [], 'pildomas': d['pildomas'], 'kiti_pirkimai': []})
            if b is not None:
                x['variantai'].setdefault(b.n, b)
            if d['vardas'] not in x['failai']:
                x['failai'].append(d['vardas'])
    return out


def _radiniai(d):
    for a, b in d['pakeisti']:
        yield 'pakeista', a, b
    for b in d['nauji']:
        yield 'nauja', None, b
    for a in d['nera']:
        yield 'nera', a, None


# ---------------------------------------------------------------- ataskaita
def _kab(t, n=400):
    t = t.replace('\u2014', '-').replace('\u2013', '-')
    return '„' + (t if len(t) <= n else t[:n].rstrip() + ' ...') + '“'


def _skirtumu_eilute(senas, naujas):
    sk = skirtumai(senas, naujas)
    eil = '; '.join(f'{_kab(a or "(nėra)", 120)} -> {_kab(b or "(nėra)", 120)}' for a, b in sk[:8])
    return eil + (f'; ir dar {len(sk) - 8}' if len(sk) > 8 else '')


def _failas(v):
    return v.split('/')[-1]


def ataskaita(rezultatai, rodomi, zinomi, laukia, klaidos, liko, data, nuo):
    """rodomi - {pirkimo id: [radinys]}; tekstas - Markdown, be U+2014."""
    nauju = sum(len(v) for v in rodomi.values())
    L = [f'# LITGRID formų stebėsena - {data}', '',
         (f'Patikrinti LITGRID AB pirkimai CVP IS, paskelbti nuo {nuo} (be rinkos konsultacijų). ' if nuo != '-' else
          'Patikrinti vietiniai paketai. ') +
         'Paketo Word dokumentai atpažįstami ir lyginami su PP-salygos šablonais. Nerodoma: žinomos ankstesnės LITGRID formų versijos, '
         'mūsų redakciniai taisymai, jau rodyti skirtumai; pildomose formose (SPS, formos, priedai, sutarčių SS) - pildymas ir pakeitimai, '
         'matyti tik viename pirkime.', '',
         f'**Nauji skirtumai: {nauju}.** Pirkimų patikrinta: {len(rezultatai)}; nepavyko: {len(klaidos)}'
         + (f'; liko kitam kartui: {liko}' if liko else '') + f'; jau rodytų skirtumų pasikartojo: {zinomi}; '
         f'pildomų formų pakeitimų, matytų tik viename pirkime (laukia antro): {laukia}.', '']
    if not rezultatai and not klaidos:
        L += ['Naujų LITGRID pirkimų su pirkimo dokumentais nėra.', '']
    if klaidos:
        L.append('## Nepavyko patikrinti')
        for k in klaidos:
            L.append(f"- {k['id']} {k.get('pavadinimas', '')[:90]} - {k['priezastis']}")
        L.append('')
    for r in rezultatai:
        k = r['kilme']
        pid = str(k['id'])
        atp = [d for d in r['dokumentai'] if d['sablonas']]
        neatp = len(r['dokumentai']) - len(atp)
        L.append(f"## {k['id']} - {k.get('pavadinimas', '')[:140]}")
        eil = ', '.join(x for x in (k.get('data'), k.get('budas')) if x)
        if re.match(r'^\d+$', pid):
            eil += ('. ' if eil else '') + 'CVP IS: ' + CVP_IS_NUORODA + pid
        if eil:
            L.append(eil)
        formos = sorted({d['sablonas'].split('/')[-1] for d in atp})
        kiti = {}
        for _, e in r['kiti']:
            kiti[e] = kiti.get(e, 0) + 1
        L.append('Atpažintos formos: ' + (', '.join(formos) if formos else 'nėra') + f'. Kiti Word dokumentai: {neatp}'
                 + ('. Nelyginta: ' + ', '.join(f'{e} - {n}' for e, n in sorted(kiti.items())) if kiti else '') + '.')
        R = rodomi.get(pid, [])
        if not R:
            L += ['Naujų skirtumų nėra.', '']
            continue
        L.append('')
        for i, x in enumerate(R, 1):
            f = ', '.join(_failas(v) for v in x['failai'][:3]) + (f' ir dar {len(x["failai"]) - 3}' if len(x['failai']) > 3 else '')
            kur = f"{pavadinimas(x['sablonas'])}; pakete: {f}"
            if x['kiti_pirkimai']:
                kur += '; taip pat pirkime ' + ', '.join(x['kiti_pirkimai'])
            if x['rusis'] == 'pakeista':
                L.append(f"{i}. Pakeista ({kur})")
                L.append(f"   - Šablone: {_kab(x['a'].t)}")
                for v in list(x['variantai'].values())[:2]:
                    L.append(f"   - Pakete: {_kab(v.t)}")
                    L.append(f"   - Skiriasi: {_skirtumu_eilute(x['a'].t, v.t)}")
                for p, t in x.get('kiti_tekstai', {}).items():
                    if FV.norm(t) not in x['variantai']:
                        L.append(f"   - Pirkime {p}: {_kab(t)}")
            elif x['rusis'] == 'nauja':
                L.append(f"{i}. Pakete yra, šablone nėra ({kur})")
                L.append(f"   - {_kab(x['b'].t)}")
            else:
                L.append(f"{i}. Šablone yra, pakete nėra ({kur})")
                L.append(f"   - {_kab(x['a'].t)}")
        L.append('')
    L.append('Ką daryti: jei skirtumas yra LITGRID formos pakeitimas (ne konkretaus pirkimo pildymas), jį pažodžiui perkelti į šabloną '
             '(sablonu-taisymai.py arba sutarciu-sablonai.py) ir pridėti formu-versijos.py eilutę. Šablonai keičiami tik naudotojui pritarus.')
    return '\n'.join(L).replace('\u2014', '-') + '\n'


# ---------------------------------------------------------------- vykdymas
PRIEZASTYS = {'prisijungimas': 'CVP IS reikalauja prisijungti (dokumentai ne vieši)', 'nera': 'dokumentų CVP IS nėra',
              'per_didelis': 'paketas per didelis (> 1 GB)', 'rysys': 'nepavyko prisijungti prie CVP IS', 'ne_zip': 'CVP IS grąžino ne ZIP',
              'skaitymas': 'nepavyko perskaityti paketo', 'paieska': 'nepavyko gauti pirkimų sąrašo (G-Procure serveris)', 'netinkamas': 'netinkamas failas'}
GALUTINES = ('prisijungimas', 'nera', 'per_didelis')       # kartoti nėra prasmės
BANDYMU = 3


def _vietiniai(paketai):
    out = []
    for p in paketai:
        p = Path(p)
        for f in (sorted(p.iterdir()) if p.is_dir() else [p]):
            if f.suffix.lower() in ('.zip', '.docx'):
                out.append(({'id': f.stem, 'pavadinimas': f.name, 'data': '', 'budas': ''}, f))
    return out


def _skaityk(failas):
    """Vietinis ZIP - kelias; vienas DOCX - į ZIP baitus (kaip paketas)."""
    if failas.suffix.lower() != '.docx':
        return failas
    bz = io.BytesIO()
    with zipfile.ZipFile(bz, 'w') as z:
        z.writestr(failas.name, failas.read_bytes())
    return bz.getvalue()


def vykdyk(aplankas, nuo=None, daugiausia=20, paketai=None, T=None, siandien=None, saltinis=None, atsisiuntimas=None, pauze=2):
    """Viena patikra. saltinis(nuo) -> pirkimų sąrašas ir atsisiuntimas(id) -> ZIP baitai - testams (numatyta: G-Procure serveris ir CVP IS)."""
    aplankas = Path(aplankas)
    aplankas.mkdir(parents=True, exist_ok=True)
    bf = aplankas / 'busena.json'
    busena = json.loads(bf.read_text(encoding='utf-8')) if bf.exists() else {}
    for k in ('pirkimai', 'radiniai', 'kandidatai'):
        busena.setdefault(k, {})
    siandien = siandien or datetime.date.today().isoformat()
    if T is None:
        T = sablonai(kesas=aplankas / 'sablonu-istorija.json')
    rezultatai, klaidos, liko, sarasas_gautas = [], [], 0, True
    if paketai:
        darbai = _vietiniai(paketai)
        nuo = '-'
    else:
        nuo = nuo or busena.get('kitas_nuo') or (datetime.date.fromisoformat(siandien) - datetime.timedelta(days=21)).isoformat()
        try:
            sarasas = (saltinis or pirkimai)(nuo)
        except Klaida as e:
            sarasas, sarasas_gautas = [], False
            klaidos.append({'id': '-', 'pavadinimas': 'pirkimų sąrašas', 'priezastis': PRIEZASTYS.get(e.rusis, e.rusis) + ' - bus bandoma kitą kartą'})
        nauji = [k for k in sorted(sarasas, key=lambda x: (x['data'], x['id']))
                 if not busena['pirkimai'].get(str(k['id']), {}).get('baigta')]
        liko = max(0, len(nauji) - daugiausia)
        darbai = [(k, None) for k in nauji[:daugiausia]]
        kitas = nauji[daugiausia:]
    for kilme, failas in darbai:
        pid = str(kilme['id'])
        try:
            if failas is not None:
                r = patikrink_paketa(_skaityk(failas), T, kilme)
            else:
                with tempfile.TemporaryDirectory(prefix='gp-formos-') as td:
                    b = (atsisiuntimas or atsisiusk)(kilme['id'], Path(td) / 'paketas.zip')
                    r = patikrink_paketa(b, T, kilme)
                time.sleep(pauze)
            rezultatai.append(r)
            busena['pirkimai'][pid] = {'data': kilme.get('data'), 'baigta': True, 'patikrinta': siandien,
                                       'formu': sum(1 for d in r['dokumentai'] if d['sablonas'])}
        except Exception as e:
            if not isinstance(e, Klaida):
                e = Klaida('skaitymas', type(e).__name__)
            bandymu = int(busena['pirkimai'].get(pid, {}).get('bandymu', 0)) + 1
            baigta = e.rusis in GALUTINES or bandymu >= BANDYMU
            klaidos.append({'id': kilme['id'], 'pavadinimas': kilme.get('pavadinimas', ''),
                            'priezastis': PRIEZASTYS.get(e.rusis, e.rusis) + ('' if baigta else ' - bus bandoma kitą kartą')})
            busena['pirkimai'][pid] = {'data': kilme.get('data'), 'baigta': baigta, 'klaida': e.rusis, 'bandymu': bandymu, 'patikrinta': siandien}
    rodomi, zinomi, liesti = {}, 0, set()
    for r in rezultatai:
        pid = str(r['kilme']['id'])
        for k, x in surink(r).items():
            if k in busena['radiniai']:
                zinomi += 1
                if pid not in busena['radiniai'][k]['pirkimai']:
                    busena['radiniai'][k]['pirkimai'].append(pid)
                continue
            if x['pildomas']:
                kand = busena['kandidatai'].setdefault(k, {'sablonas': x['sablonas'], 'pirma': siandien, 'pirkimai': []})
                if pid not in kand['pirkimai']:
                    kand['pirkimai'].append(pid)
                kand.setdefault('tekstai', {}).setdefault(pid, next(iter(x['variantai'].values())).t[:600])
                if len(kand['pirkimai']) < 2:
                    liesti.add(k)
                    continue
                x['kiti_pirkimai'] = [p for p in kand['pirkimai'] if p != pid]
                x['kiti_tekstai'] = {p: t for p, t in kand['tekstai'].items() if p != pid}
                del busena['kandidatai'][k]
                liesti.discard(k)
            busena['radiniai'][k] = {'pirma': siandien, 'sablonas': x['sablonas'], 'rusis': x['rusis'], 'pirkimai': [pid] + x['kiti_pirkimai']}
            rodomi.setdefault(pid, []).append(x)
    laukia = len(liesti)
    riba = (datetime.date.fromisoformat(siandien) - datetime.timedelta(days=400)).isoformat()
    busena['kandidatai'] = {k: v for k, v in busena['kandidatai'].items() if v.get('pirma', siandien) >= riba}
    tekstas = ataskaita(rezultatai, rodomi, zinomi, laukia, klaidos, liko, siandien, nuo)
    if not paketai and sarasas_gautas:
        # kitą kartą - savaitė atgal (VPT duomenys vėluoja); jei liko nepatikrintų ar kartotinų - nuo seniausio jų
        datos = [k['data'] for k in kitas if k.get('data')]
        datos += [v['data'] for v in busena['pirkimai'].values() if not v.get('baigta') and v.get('data')]
        busena['kitas_nuo'] = min([(datetime.date.fromisoformat(siandien) - datetime.timedelta(days=7)).isoformat()] + datos)
    busena['paskutine'] = siandien
    (aplankas / 'ataskaitos').mkdir(exist_ok=True)
    af = aplankas / 'ataskaitos' / f'{siandien}.md'
    af.write_text(tekstas, encoding='utf-8')
    bf.write_text(json.dumps(busena, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    return {'ataskaita': str(af), 'nauji': sum(len(v) for v in rodomi.values()), 'zinomi': zinomi, 'laukia': laukia,
            'pirkimu': len(rezultatai), 'klaidu': len(klaidos), 'liko': liko, 'tekstas': tekstas, 'rodomi': rodomi}


def main():
    ap = argparse.ArgumentParser(description='LITGRID formų stebėsena: nauji CVP IS paketai prieš PP-salygos šablonus')
    ap.add_argument('--aplankas', required=True, help='būsenos ir ataskaitų aplankas (privatus, ne saugykloje)')
    ap.add_argument('--nuo', help='paskelbti nuo (YYYY-MM-DD); numatyta - savaitė iki ankstesnės patikros')
    ap.add_argument('--daugiausia', type=int, default=20, help='daugiausia pirkimų per kartą (seniausi pirmi, kiti - kitą kartą)')
    ap.add_argument('--paketai', nargs='*', help='vietiniai ZIP ar DOCX failai ar aplankai (be tinklo)')
    a = ap.parse_args()
    if Path(a.aplankas).resolve().is_relative_to(REPO):
        ap.error('aplankas saugykloje - ataskaitos ir būsena turi būti už saugyklos ribų')
    r = vykdyk(a.aplankas, a.nuo, a.daugiausia, a.paketai)
    print(f"Pirkimų patikrinta: {r['pirkimu']}, nepavyko: {r['klaidu']}, liko: {r['liko']}, nauji skirtumai: {r['nauji']}, "
          f"jau rodytų pasikartojo: {r['zinomi']}, laukia antro pirkimo: {r['laukia']}")
    print('Ataskaita: ' + r['ataskaita'])
    sys.exit(1 if r['klaidu'] and not r['pirkimu'] else 0)


if __name__ == '__main__':
    main()
