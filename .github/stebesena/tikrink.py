#!/usr/bin/env python3
# G-Procure stebėsena (2026-11-23, naudotojo sprendimas po saugumo audito - priemonė vietoj Cloudflare tarpinio serverio).
# Paleidžia .github/workflows/stebesena.yml kas valandą: tikrina svetainę ir API ir krenta (GitHub atsiunčia laišką), kai:
#   - svetainė ar kuri nors serverio paslauga neatsako (ne 200 ar ne JSON);
#   - pasiekta bendra DI užklausų dienos riba (DI funkcijos neveiks iki vidurnakčio Lietuvos laiku);
#   - CVP IS duomenų kopija senesnė nei 24 val. (2026-11-20 - 2026-11-23 ji neatsinaujino ir niekas nepastebėjo);
#   - nė vienas sankcijų sąrašas nepatikrintas;
#   - API atsakyme trūksta saugumo antraščių (nuo 2026-11-24, saugumo auditas G-09: CSP, Referrer-Policy, nosniff, HSTS);
#   - DI serverio teisės nuorodų ir organizacijų sąrašo kopijos (iš jų sudaromos DI instrukcijos) nesutampa su saugykla ilgiau nei
#     KOPIJU_LAUKIMAS_VAL nuo failo pakeitimo (nuo 2026-11-25; anksčiau - įspėjimas: kopija serveryje diegiama ranka po pakeitimo).
# Vienas pasenęs sankcijų sąrašas - tik įspėjimas (ES sąrašo šaltinis kartais neveikia dienas, pataisyti negalime).
# Viešos sutartys (nuo 2026-12-07, ketvirtas pilotas: /busena rodė „veikia“, nors šaltinis neatsakė ir įrankiai gavo 202 / 503): be būsenos - ir viena
# tikra užklausa, kurią serveris atiduoda iš talpyklos (iš anksto paruoštas pirkimo vykdytojo sąrašas, šaltinio neapkrauna). Klaida - kai sąrašo nėra
# (503) ar jis neatsinaujino SUTARCIU_MAX_VAL; įspėjimas - kai paskutinė serverio klaida per paskutinę valandą, sąrašas dar ruošiamas, atsakymas lėtas
# (vienas lėtas atsakymas - ne klaida) ar naujausias viešas įrašas senesnis nei SUTARCIU_NAUJAUSIA_D (šaltinis gali būti nustojęs atsinaujinti).
# Rinkos rodiklių šaltiniai (nuo 2026-12-31: 2026 m. gruodį Oficialiosios statistikos portalo sąsaja išjungta, o sužinojome iš naudotojo): kiekvienas
# Lietuvos statistikos rinkinys - ar yra visi pjūviai, ar kopija atnaujinta ir ar šaltinis tebeskelbia naujus laikotarpius; FRED, Eurostat, ECB - ar
# atsako. Šaltinis nebeturi rinkinio (HTTP 4xx) ar nustojo skelbti - klaida, trumpas kitos įstaigos sutrikimas - tik įspėjimas.
# Tik Python standartinė biblioteka, tik GET užklausos, jokių duomenų nesiunčia. Vietoje: python3 .github/stebesena/tikrink.py
import hashlib, json, os, socket, subprocess, sys, time, urllib.request, urllib.error
from datetime import datetime, timezone

SVETAINE = "https://g-procure.com/"
API = "https://api.g-procure.com"
ANTRASTES = {"Origin": "https://g-procure.com", "User-Agent": "G-Procure stebesena (https://g-procure.com/saugumas.html)",
             "Accept": "application/json"}
CVPIS_MAX_VAL = 24
# AB Amber Grid (viešas juridinio asmens kodas; serverio L.NUOLATINIAI) - sąrašas paruoštas iš anksto ir atnaujinamas fone
SUTARTYS_SARASAS = "/api/sutartys/sarasas/303090867"
SUTARCIU_MAX_VAL = 24
SUTARCIU_KLAIDA_VAL = 1
SUTARCIU_NAUJAUSIA_D = 45
# Lietuvos statistikos rinkiniai (PP-market-KPI/backend-rinka-routes.js OSP_RINKINIAI): kiek pjūvių ir kiek dienų nuo naujausio laikotarpio
# pradžios (ketvirčio - paskutinio mėnesio) dar normalu. Mėnesiniai skelbiami per ~2 mėn., ketvirtiniai - per ~3 mėn. nuo ketvirčio pabaigos.
RINKOS_RINKINIAI = {"S7R287_M2020423_2": (1, 110), "S7R287_M2020424_2": (4, 110), "S7R130_M2020330": (4, 110), "S7R330_M2020121_2": (1, 110),
                    "S3R0050_M3060322": (1, 215), "S7R290_M2020910_1": (3, 215)}
RINKOS_KOPIJA_MAX_VAL = 24
# Šaltiniai, į kuriuos kreipiasi naršyklė (PP-market-KPI/rinka.js, shared/osp-indeksai.js) - mažos užklausos tiems patiems rinkiniams.
# Šeši laikotarpiai: naujausiam mėnesiui ar ketvirčiui ES bendra reikšmė dažnai dar nepaskelbta (2026-12-31: 2026-11 ir 2026-Q3 tušti)
_ES = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/"
TIESIOGINIAI = {
    "Eurostat gamintojų kainos (sts_inpp_m)": _ES + "sts_inpp_m?format=JSON&lang=EN&geo=EU27_2020&nace_r2=C2016&s_adj=NSA&unit=I21&indic_bt=PRC_PRR&lastTimePeriod=6",
    "Eurostat paslaugų kainos (sts_sepp_q)": _ES + "sts_sepp_q?format=JSON&lang=EN&geo=EU27_2020&nace_r2=H50&indic_bt=PRC_PRR&s_adj=NSA&unit=I21&lastTimePeriod=6",
    "Eurostat vartotojų kainos (prc_hicp_minr)": _ES + "prc_hicp_minr?format=JSON&lang=EN&coicop18=TOTAL&geo=EU27_2020&unit=I15&lastTimePeriod=6",
    "ECB euro kursas (EXR)": "https://data-api.ecb.europa.eu/service/data/EXR/M.USD.EUR.SP00.A?format=jsondata&detail=dataonly&lastNObservations=1"}
# Serverio klaidų rūšys (serveris/viesos-sutartys-logika.js KLAIDU_RUSYS)
SUTARCIU_KLAIDOS = {"rysys": "nepavyko prisijungti prie šaltinio", "saltinis-500": "šaltinis atsakė klaida (HTTP 5xx)", "saltinis-kita": "šaltinis atsakė netikėtai",
                    "per-didelis": "atsakymas didesnis už leidžiamą", "netiketa-sandara": "šaltinio atsakymo sandara netikėta", "laikas": "šaltinis neatsakė laiku",
                    "saltinis": "šaltinis neatsakė", "nepilnas": "failas atsiųstas nepilnas", "vieta": "serveryje trūksta laisvos vietos"}
# Viešų failų kopijos DI serveryje (šablonų aplanke _teises-nuorodos.js, _organizacijos.js): GET /api/di/busena -> kopijos { kelias: sha256 }
KOPIJOS = ["shared/teises-nuorodos.js", "shared/organizacijos.js"]
KOPIJU_LAUKIMAS_VAL = 6
SAKNIS = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

klaidos, ispejimai, eilutes = [], [], []
GAUTOS_ANTRASTES = {}  # url -> atsakymo antraštės (mažosiomis raidėmis)

# Kiekvienas API atsakymas turi turėti šias antraštes (DI serveriui jas prideda nginx, kitoms paslaugoms - jos pačios)
SAUGUMO_ANTRASTES = {
    "content-security-policy": lambda v: "default-src 'none'" in v and "frame-ancestors 'none'" in v,
    "referrer-policy": lambda v: v.strip() == "no-referrer",
    "x-content-type-options": lambda v: v.strip() == "nosniff",
    "strict-transport-security": lambda v: "max-age=" in v,
}


LAIKO_KLAIDOS = (TimeoutError, socket.timeout)  # Python 3.9 socket.timeout - ne TimeoutError (nuo 3.10 - tas pats)


def gauk(url, json_atsakymas=True, laikas=30, riba=2_000_000):
    """Du bandymai su 20 s pauze: trumpas sutrikimas neturi siųsti laiško. Neatsakius laiku - klaida „laikas“."""
    paskutine = None
    for bandymas in range(2):
        try:
            u = urllib.request.Request(url, headers=ANTRASTES)
            with urllib.request.urlopen(u, timeout=laikas) as r:
                kunas = r.read(riba)
                GAUTOS_ANTRASTES[url] = {k.lower(): v for k, v in r.headers.items()}
                return (json.loads(kunas.decode("utf-8")) if json_atsakymas else kunas), None
        except urllib.error.HTTPError as e:
            paskutine = "HTTP %d" % e.code
        except urllib.error.URLError as e:
            paskutine = "laikas" if isinstance(getattr(e, "reason", None), LAIKO_KLAIDOS) else type(e).__name__
        except LAIKO_KLAIDOS:
            paskutine = "laikas"
        except Exception as e:  # ryšys, ne JSON
            paskutine = type(e).__name__
        if bandymas == 0:
            time.sleep(20)
    return None, paskutine


def amzius_val(iso, dabar=None):
    try:
        t = datetime.fromisoformat(str(iso).replace("Z", "+00:00"))
        return ((dabar or datetime.now(timezone.utc)) - t).total_seconds() / 3600
    except Exception:
        return None


def naujausia_data(sutartys, siandien):
    """Naujausia sutarties ar jos pakeitimo sudarymo data (YYYY-MM-DD), ne vėlesnė už šiandieną, arba None."""
    geriausia = None
    for s in sutartys if isinstance(sutartys, list) else []:
        if not isinstance(s, dict): continue
        datos = [s.get("sudaryta")] + [p.get("sudaryta") for p in (s.get("pakeitimai") or []) if isinstance(p, dict)]
        for d in datos:
            if isinstance(d, str) and len(d) == 10 and d[4] == "-" and d[7] == "-" and d <= siandien and (geriausia is None or d > geriausia):
                geriausia = d
    return geriausia


KOPIJOS_KLAIDA_VAL = 72        # tiek valandų vietinė ištrauka gali būti nesutikrinta su šaltiniu
VDA_SUTARTYS_D = 21            # tiek dienų gali nesikeisti VDA sutarčių lentelė
VDA_SALYS_D = 45               # tiek dienų - VDA šalių (pirkėjų ir tiekėjų) lentelė
VPT_FAILAI_D = 270             # VPT žada atnaujinti ne rečiau kaip kas pusmetį


def dienu_nuo(diena, dabar):
    """Kiek dienų praėjo nuo datos (YYYY-MM-DD); None - nežinoma."""
    try:
        return (dabar.date() - datetime.strptime(diena, "%Y-%m-%d").date()).days
    except (TypeError, ValueError):
        return None


def tikrink_istrauka(k, dabar):
    """Sutarčių ištrauka iš failų (serveris/viesos-sutartys-kopija.js, nuo 2027-01-01): kiekvieno šaltinio sustojimas atskirai. Grąžina įspėjimus."""
    isp = []
    if not isinstance(k, dict):
        return isp
    kk = k.get("klaida") if isinstance(k.get("klaida"), dict) else None
    a = amzius_val(k.get("patikrinta") or k.get("atnaujinta"), dabar)
    if not k.get("naudojama"):
        isp.append("Viešų sutarčių ištraukos serveryje nėra arba ji per sena (%s) - atsakoma užklausomis šaltiniui; journalctl -u g-procure-sutartys"
                   % (("paskutinė klaida: " + SUTARCIU_KLAIDOS.get(kk.get("rusis"), str(kk.get("rusis")))) if kk else "dar renkama"))
    elif kk and (a is None or a > KOPIJOS_KLAIDA_VAL):
        isp.append("Viešų sutarčių ištraukos nepavyksta atnaujinti ilgiau nei %d val. (%s) - naudojama ankstesnė; journalctl -u g-procure-sutartys"
                   % (KOPIJOS_KLAIDA_VAL, SUTARCIU_KLAIDOS.get(kk.get("rusis"), str(kk.get("rusis")))))
    for laukas, riba, tekstas in (
            ("sutartysPakeistos", VDA_SUTARTYS_D, "Valstybės duomenų agentūros sutarčių lentelė nesikeitė nuo %s (%d d.) - naujausių sutarčių įrankiuose nėra"),
            ("salysPakeistos", VDA_SALYS_D, "Valstybės duomenų agentūros šalių lentelė nesikeitė nuo %s (%d d.) - naujausių sutarčių tiekėjai tik iš VPT failų arba nežinomi"),
            ("vptIki", VPT_FAILAI_D, "VPT sutarčių failų ištrauka - iki %s (%d d.): patikrinkite, ar VPT paskelbė naujus, ir paleiskite serveris/vpt-sutartys.py")):
        d = dienu_nuo(k.get(laukas), dabar)
        if d is not None and d > riba:
            isp.append(tekstas % (k[laukas], d))
    return isp


def tikrink_sutartis(b, kb, s, ks, dabar=None):
    """Viešų sutarčių paslauga: būsena (b, kb) ir tikras sąrašas iš talpyklos (s, ks). Grąžina (klaidos, įspėjimai, eilutės)."""
    dabar = dabar or datetime.now(timezone.utc)
    kl, isp, eil = [], [], []
    if kb or not isinstance(b, dict):
        return ["Viešų sutarčių paslauga neatsako: " + (kb or "netinkamas atsakymas")], isp, eil
    isp.extend(tikrink_istrauka(b.get("kopija"), dabar))
    pk = b.get("paskutineKlaida") if isinstance(b.get("paskutineKlaida"), dict) else None
    pa = amzius_val(pk.get("laikas"), dabar) if pk else None
    if pa is not None and pa <= SUTARCIU_KLAIDA_VAL:
        isp.append("Viešų sutarčių paslauga: paskutinė klaida prieš %d min. (%s) - šaltinio (Valstybės duomenų agentūros atvirųjų duomenų) užklausa nepavyko, "
                   "naudotojai gali gauti „Serveris dar renka...“ ar „šaltinis neatsako“ (journalctl -u g-procure-sutartys)" % (max(0, round(pa * 60)), SUTARCIU_KLAIDOS.get(pk.get("rusis"), str(pk.get("rusis")))))
    if ks == "laikas":
        isp.append("Viešų sutarčių sąrašas (%s) neatsakė laiku du kartus - lėtas atsakymas; jei kartosis, tikrinkite serverį (journalctl -u g-procure-sutartys)" % SUTARTYS_SARASAS)
        return kl, isp, eil
    if ks or not isinstance(s, dict):
        kl.append("Viešų sutarčių sąrašo nėra (%s: %s) - paieška ir palyginimas su viešais duomenimis PP-sutartys ir kituose įrankiuose neveikia "
                  "(serverio talpykloje sąrašo nėra, o šaltinis neatsako; journalctl -u g-procure-sutartys)" % (SUTARTYS_SARASAS, ks or "netinkamas atsakymas"))
        return kl, isp, eil
    if s.get("ruosiama"):
        isp.append("Viešų sutarčių sąrašas dar ruošiamas (202) - talpykloje jo nėra, serveris jį renka iš šaltinio")
        return kl, isp, eil
    m = s.get("meta") if isinstance(s.get("meta"), dict) else {}
    sar = s.get("sarasas") if isinstance(s.get("sarasas"), dict) else {}
    sut = sar.get("sutartys")
    if not isinstance(sut, list) or not sut:
        kl.append("Viešų sutarčių sąrašas tuščias ar netinkamas (%s) - patikrinkite serverį ir šaltinį" % SUTARTYS_SARASAS)
        return kl, isp, eil
    a = amzius_val(m.get("atnaujinta"), dabar)
    if a is None:
        kl.append("Viešų sutarčių sąrašas be atnaujinimo laiko (meta.atnaujinta) - patikrinkite serverio versiją")
        return kl, isp, eil
    if a > SUTARCIU_MAX_VAL:
        mk = m.get("klaida") if isinstance(m.get("klaida"), dict) else {}
        kl.append("Viešų sutarčių sąrašas neatsinaujino %.0f val. (paskutinė klaida: %s) - naudotojai mato senus duomenis; journalctl -u g-procure-sutartys"
                  % (a, SUTARCIU_KLAIDOS.get(mk.get("rusis"), mk.get("rusis") or "nėra")))
    elif m.get("klaida"):
        mk = m["klaida"] if isinstance(m["klaida"], dict) else {}
        isp.append("Viešų sutarčių sąrašo atnaujinti nepavyko (%s) - rodomas %.1f val. senumo sąrašas" % (SUTARCIU_KLAIDOS.get(mk.get("rusis"), mk.get("rusis") or "klaida"), a))
    siandien = dabar.strftime("%Y-%m-%d")
    nd = naujausia_data(sut, siandien)
    dienos = (dabar.date() - datetime.strptime(nd, "%Y-%m-%d").date()).days if nd else None
    if dienos is None or dienos > SUTARCIU_NAUJAUSIA_D:
        isp.append("Viešuose sutarčių duomenyse naujausias įrašas - %s%s: šaltinis (Valstybės duomenų agentūra) gali būti nustojęs atsinaujinti; "
                   "naudotojams rodoma „Duomenys iki ...“" % (nd or "nėra datos", "" if dienos is None else " (prieš %d d.)" % dienos))
    if isinstance(sar.get("klaidos"), dict) and sar["klaidos"].get("papildymas"):
        isp.append("Viešų sutarčių sąrašo papildyti naujausiomis sutartimis nepavyko (%s) - naudotojams tai pasakoma" % SUTARCIU_KLAIDOS.get(sar["klaidos"]["papildymas"], sar["klaidos"]["papildymas"]))
    if not kl:
        eil.append("Viešų sutarčių paslauga - veikia; sąrašas atnaujintas prieš %.1f val. (%d sutarčių), naujausias įrašas %s" % (a, len(sut), nd or "-"))
    return kl, isp, eil


def tikrink_rinkini(vardas, d, k, dabar=None):
    """Vienas Lietuvos statistikos rinkinys iš G-Procure serverio. Grąžina (klaida arba None, naujausias laikotarpis)."""
    dabar = dabar or datetime.now(timezone.utc)
    pjuviu, dienu = RINKOS_RINKINIAI[vardas]
    if k: return "%s negautas: %s" % (vardas, k), None
    try:
        dims = d["structure"]["dimensions"]["observation"]
        laikai = [v["name"] for v in dims[-1]["values"]]
        turi = {}
        for raktas in d["dataSets"][0]["observations"]:
            pj, _, l = raktas.rpartition(":")
            turi[pj] = max(turi.get(pj, ""), laikai[int(l)])
    except Exception:
        return "%s: netikėta atsakymo sandara" % vardas, None
    if len(turi) < pjuviu: return "%s: gauta pjūvių %d iš %d" % (vardas, len(turi), pjuviu), None
    a = amzius_val(d.get("gauta"), dabar)
    if a is None or a > RINKOS_KOPIJA_MAX_VAL:
        return "%s neatsinaujina%s (paskutinė klaida: %s)" % (vardas, "" if a is None else " %.0f val." % a, d.get("klaida") or "nėra"), None
    seniausias = min(turi.values())   # „2026M11“, „2026K3“
    men = int(seniausias[5:]) * (3 if seniausias[4] == "K" else 1)
    if (dabar - datetime(int(seniausias[:4]), men, 1, tzinfo=timezone.utc)).days > dienu:
        return "%s: naujausias laikotarpis %s - šaltinis gali būti nustojęs skelbti" % (vardas, seniausias), None
    return None, seniausias


def tikrink_rinka(dabar=None):
    dabar = dabar or datetime.now(timezone.utc)
    blogi, geri = [], []
    for vardas in RINKOS_RINKINIAI:
        d, k = gauk(API + "/api/rinka/osp/%s?startPeriod=%d-01&endPeriod=%d-12" % (vardas, dabar.year - 1, dabar.year))
        kl, naujausias = tikrink_rinkini(vardas, d, k, dabar)
        blogi.append(kl) if kl else geri.append(naujausias)
    if blogi:
        klaidos.append("Lietuvos kainų indeksai (rinkos rodikliai, sutarties kainos perskaičiavimas, vertės pagrindimas): %s. Šaltinis - api.dataportal.gov.lt; "
                       "serverio maršrutas - PP-market-KPI/backend-rinka-routes.js" % "; ".join(blogi))
    else: eilutes.append("Lietuvos kainų indeksai - atnaujinti (%d rinkiniai, naujausi %s)" % (len(geri), ", ".join(sorted(set(geri)))))

    d, k = gauk(API + "/api/rinka", laikas=45)
    if k or not isinstance(d, dict) or not isinstance(d.get("rodikliai"), list): klaidos.append("Pasaulinių kainų rodiklių paslauga neatsako: " + (k or "netinkamas atsakymas"))
    else:
        nepavyko = ["%s (%s)" % (x.get("id"), x.get("priezastis")) for x in d.get("klaidos") or [] if isinstance(x, dict)]
        if not d["rodikliai"]: klaidos.append("Pasaulinių kainų rodiklių negauta nė vieno: " + "; ".join(nepavyko))
        elif any("HTTP 4" in x and "HTTP 429" not in x for x in nepavyko): klaidos.append("Pasaulinių kainų rodikliai: šaltinis atmeta užklausą - " + "; ".join(nepavyko))
        elif nepavyko: ispejimai.append("Pasaulinių kainų rodikliai negauti: " + "; ".join(nepavyko))
        else: eilutes.append("Pasaulinių kainų rodikliai - gauti (%d)" % len(d["rodikliai"]))

    geru = 0
    for vardas, url in TIESIOGINIAI.items():
        d, k = gauk(url)
        if not k and isinstance(d, dict) and (d.get("value") or d.get("dataSets")): geru += 1
        elif (k or "").startswith("HTTP 4") and k != "HTTP 429": klaidos.append("%s: %s - šaltinis pakeitė ar panaikino rinkinį" % (vardas, k))
        else: ispejimai.append("%s: %s" % (vardas, k or "atsakymas be reikšmių"))
    if geru: eilutes.append("Eurostat ir ECB - atsako (%d iš %d)" % (geru, len(TIESIOGINIAI)))


def tikrink():
    _, k = gauk(SVETAINE, json_atsakymas=False)
    if k: klaidos.append("Svetainė g-procure.com neatsako: " + k)
    else: eilutes.append("Svetainė - veikia")

    d, k = gauk(API + "/")
    if k or not isinstance(d, dict) or "status" not in d: klaidos.append("DI serveris neatsako: " + (k or "netinkamas atsakymas"))
    else: eilutes.append("DI serveris - veikia")

    d, k = gauk(API + "/api/di/busena")
    if k or not isinstance(d, dict) or "dienosRibaPasiekta" not in d:
        klaidos.append("DI kvotos būsena negauta: " + (k or "netinkamas atsakymas"))
    elif d["dienosRibaPasiekta"]:
        klaidos.append("Pasiekta bendra DI užklausų dienos riba (%s) - DI funkcijos neveiks iki vidurnakčio Lietuvos laiku. "
                       "Patikrinkite, ar tai ne piktnaudžiavimas (journalctl -u g-procure: „DI kvota“)." % d.get("diena"))
    else: eilutes.append("DI dienos riba - nepasiekta")
    if not k and isinstance(d, dict): tikrink_kopijas(d.get("kopijos"))

    d, k = gauk(API + "/api/cvpis/busena")
    if k or not isinstance(d, dict): klaidos.append("CVP IS duomenų paslauga neatsako: " + (k or "netinkamas atsakymas"))
    else:
        a = amzius_val(d.get("atnaujinta"))
        if a is None: klaidos.append("CVP IS duomenų kopija neįkelta")
        elif a > CVPIS_MAX_VAL:
            kl = d.get("paskutineKlaida") or {}
            klaidos.append("CVP IS duomenys neatsinaujino %.0f val. (paskutinė klaida: %s) - journalctl -u g-procure-cvpis" % (a, kl.get("rusis", "nėra")))
        else: eilutes.append("CVP IS duomenys - atnaujinti prieš %.1f val. (%s pirkimų)" % (a, d.get("kiekis")))

    d, k = gauk(API + "/api/sankcijos/busena")
    if k or not isinstance(d, dict) or not isinstance(d.get("sarasai"), list):
        klaidos.append("Sankcijų paslauga neatsako: " + (k or "netinkamas atsakymas"))
    else:
        sar = d["sarasai"]
        geri = [s for s in sar if s.get("busena") == "patikrinta" and not s.get("pasenusi")]
        if not geri: klaidos.append("Nė vienas sankcijų sąrašas nepatikrintas ar visi pasenę")
        for s in sar:
            if s not in geri: ispejimai.append("Sankcijų sąrašas „%s“: %s%s" % (s.get("id"), s.get("busena"), ", pasenęs" if s.get("pasenusi") else ""))
        if geri: eilutes.append("Sankcijų sąrašai - patikrinta %d iš %d" % (len(geri), len(sar)))

    d, k = gauk(API + "/api/sutartys/busena")
    s, ks = (None, None) if k else gauk(API + SUTARTYS_SARASAS, laikas=45, riba=10_000_000)
    kl, isp, eil = tikrink_sutartis(d, k, s, ks)
    klaidos.extend(kl); ispejimai.extend(isp); eilutes.extend(eil)

    # Trumpos kvietimų nuorodos (nuo 2026-11-27): neveikiant - elektroninės apklausos laiškuose ilgos nuorodos, o jau išsiųstos trumpos neatsiveria
    d, k = gauk(API + "/api/k/busena")
    if k or not isinstance(d, dict) or not isinstance(d.get("irasu"), int): klaidos.append("Trumpų nuorodų paslauga neatsako: " + (k or "netinkamas atsakymas"))
    else: eilutes.append("Trumpų nuorodų paslauga - veikia (%d nuorodų)" % d["irasu"])

    tikrink_rinka()
    tikrink_antrastes()


def paskutinis_pakeitimas(kelias):
    """Paskutinio commit'o, keitusio failą, laikas (unix) arba None (be git istorijos ar git)."""
    try:
        r = subprocess.run(["git", "-C", SAKNIS, "log", "-1", "--format=%ct", "--", kelias], capture_output=True, text=True, timeout=60)
        return int(r.stdout.strip()) if r.returncode == 0 and r.stdout.strip() else None
    except Exception:
        return None


def tikrink_kopijas(kopijos, dabar=None):
    """Serverio kopijų SHA-256 prieš saugyklos failus. Ką tik pakeistas failas - įspėjimas (kopija dar diegiama), vėliau - klaida."""
    if not isinstance(kopijos, dict):
        klaidos.append("DI serveris nerodo teisės nuorodų kopijų kontrolinių sumų (/api/di/busena be „kopijos“) - "
                       "ar serverio DI paslauga - 2026-11-25 ar vėlesnės versijos?")
        return
    dabar = dabar or time.time()
    gerai = 0
    for kelias in KOPIJOS:
        try:
            with open(os.path.join(SAKNIS, kelias), "rb") as f: vietoje = hashlib.sha256(f.read()).hexdigest()
        except OSError:
            klaidos.append("Saugykloje nėra %s - stebėsenos KOPIJOS sąrašas pasenęs" % kelias)
            continue
        serveryje = kopijos.get(kelias)
        if serveryje == vietoje:
            gerai += 1
            continue
        nuo = paskutinis_pakeitimas(kelias)
        val = (dabar - nuo) / 3600 if nuo else None
        kas = ("serveryje kopijos nėra ar ji neperskaitoma" if not serveryje else "serverio kopija nesutampa su saugykla")
        # Kaip atnaujinti kopiją - privačiame serverio apraše (skriptas skelbiamas viešoje saugykloje, 2026-12-06)
        tekstas = ("DI instrukcijų šaltinis %s: %s. DI gauna ankstesnes teisės nuorodas ar organizacijų duomenis - atnaujinkite serverio "
                   "kopiją pagal privatų serverio aprašą" % (kelias, kas))
        if val is not None and val < KOPIJU_LAUKIMAS_VAL:
            ispejimai.append(tekstas + " (failas pakeistas prieš %.1f val.)" % val)
        else:
            klaidos.append(tekstas + ("" if val is None else " (failas pakeistas prieš %.0f val.)" % val))
    if gerai == len(KOPIJOS): eilutes.append("DI instrukcijų šaltinių kopijos serveryje - sutampa su saugykla (%d)" % gerai)


def tikrink_antrastes():
    """Saugumo antraštės kiekviename gautame API atsakyme (neatsakiusios paslaugos jau įvardytos kaip klaida)."""
    patikrinta, trukumai = 0, []
    for url, a in GAUTOS_ANTRASTES.items():
        if not url.startswith(API): continue
        patikrinta += 1
        for vardas, gerai in SAUGUMO_ANTRASTES.items():
            if vardas not in a or not gerai(a[vardas]):
                trukumai.append("%s: %s" % (url[len(API):] or "/", vardas))
    if trukumai:
        klaidos.append("API atsakyme trūksta saugumo antraščių ar jos pakeistos (%s) - patikrinkite serverio nustatymus ir paslaugas" % "; ".join(trukumai))
    elif patikrinta:
        eilutes.append("API saugumo antraštės - yra (%d atsakymai)" % patikrinta)


def main():
    tikrink()
    for i in ispejimai: print("::warning::" + i)
    for k in klaidos: print("::error::" + k)
    santrauka = ["## G-Procure stebėsena", ""] + ["- " + e for e in eilutes] + \
                ["- Įspėjimas: " + i for i in ispejimai] + ["- **Klaida: " + k + "**" for k in klaidos]
    print("\n".join(santrauka))
    kelias = os.environ.get("GITHUB_STEP_SUMMARY")
    if kelias:
        with open(kelias, "a", encoding="utf-8") as f: f.write("\n".join(santrauka) + "\n")
    return 1 if klaidos else 0


if __name__ == "__main__":
    sys.exit(main())
