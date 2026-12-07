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
# Serverio klaidų rūšys (serveris/viesos-sutartys-logika.js KLAIDU_RUSYS)
SUTARCIU_KLAIDOS = {"rysys": "nepavyko prisijungti prie šaltinio", "saltinis-500": "šaltinis atsakė klaida (HTTP 5xx)", "saltinis-kita": "šaltinis atsakė netikėtai",
                    "per-didelis": "atsakymas didesnis už leidžiamą", "netiketa-sandara": "šaltinio atsakymo sandara netikėta", "laikas": "šaltinis neatsakė laiku",
                    "saltinis": "šaltinis neatsakė"}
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


def tikrink_sutartis(b, kb, s, ks, dabar=None):
    """Viešų sutarčių paslauga: būsena (b, kb) ir tikras sąrašas iš talpyklos (s, ks). Grąžina (klaidos, įspėjimai, eilutės)."""
    dabar = dabar or datetime.now(timezone.utc)
    kl, isp, eil = [], [], []
    if kb or not isinstance(b, dict):
        return ["Viešų sutarčių paslauga neatsako: " + (kb or "netinkamas atsakymas")], isp, eil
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
    if not kl:
        eil.append("Viešų sutarčių paslauga - veikia; sąrašas atnaujintas prieš %.1f val. (%d sutarčių), naujausias įrašas %s" % (a, len(sut), nd or "-"))
    return kl, isp, eil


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
