# -*- coding: utf-8 -*-
"""G-Procure testų paleidiklis (R4, 2026-09-28): visi modulių testai.html tikru Chrome be ekrano.

Naudojamas GitHub Actions (.github/workflows/testai.yml) ir vietoje:
    python3 .github/testai/paleisk.py                  # visi rinkiniai
    python3 .github/testai/paleisk.py PP-qual shared   # tik tie, kurių kelyje yra žodis
    python3 .github/testai/paleisk.py saugumas         # tik saugumo patikra (.github/testai/saugumas.py, be naršyklės)
Chrome: aplinkos kintamasis CHROME arba google-chrome / chromium / macOS Chrome.
Tik Python standartinė biblioteka (be pip): statinis serveris + Chrome DevTools protokolas per WebSocket.
Aplinka - kaip patikrinta vietoje: naršyklės kalba en-GB, laiko juosta Europe/Vilnius (workflow nustato TZ) - datų
testai (00:30 Lietuvos laiku) prasmingi tik rytinėje laiko juostoje.
Testų puslapiai pranešimą apie pabaigą duoda dvejopai: #busena („praėjo“ / „krito“ / „Nepavyko“) arba
document.title („OK ...“ / „KRITO ...“) su #santrauka (PP-market-KPI, PP-cost-benefit).
Išėjimo kodas 1, jei bent vienas testas krito ar rinkinys nepasibaigė.
Rinkinio dalys (2026-10-23): testai.html su <meta name="gp-testu-dalys" content="n"> (PP-salygos, shared) paleidžiamas n kartų
su ?dalis=k/n - kiekviena dalis atskira švaria naršykle (shared/testu-dalys.js parenka jos grupes), rezultatas - eilutė dalies.
Grupių trukmė (2026-11-07): rinkiniai su GP_TESTU_DALYS.vykdyk - žurnale lėčiausios grupės (eilutė „~“).
GP_TESTU_LYGIAGRECIAI=<n> - vienu metu iki n dalių ar rinkinių (vietoje numatyta 1). GitHub Actions - 2 (2026-10-24: eilė priartėjo
prie bendros 2400 s ribos ir 317775e paleidimas ją viršijo; vykdyklėje 4 branduoliai). 2026-11-03 - 3: su dviem fe39746 ir ed39401 viršijo 2580 s (PP-salygos 3 dalis pradėta po 1120 s, viešos saugyklos vykdyklėje - 4 branduoliai). Rinkiniai iš VIENI kartu su kitais sulėtėja ar
užstringa (PP-tiekejams) - jie paleidžiami po kitų, po vieną.
"""
import base64, concurrent.futures, http.server, json, os, re, shutil, socket, struct, subprocess, sys, tempfile, threading, time, urllib.request

SAKNIS = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
# Rinkiniai randami patys: kiekvienas <katalogas>/testai.html (naujas modulis su testais įtraukiamas be šio failo keitimo)
RINKINIAI = sorted((d + "/testai.html" for d in os.listdir(SAKNIS)
                    if not d.startswith(".") and os.path.isfile(os.path.join(SAKNIS, d, "testai.html"))),
                   key=lambda r: (not r.startswith("shared/"), r.lower()))
# Laiko ribos (s): vienam rinkiniui ir visiems kartu - darbo riba GitHub Actions 45 min., tad naujas rinkinys nepradedamas, kai lieka
# mažiau nei minutė, o likę pažymimi „nepaleista“ (iki 2026-09-28: 15 x 900 s; keli užstrigę rinkiniai nutraukdavo darbą be santraukos).
# Vienam rinkiniui - 900 s (2026-10-14): PP-salygos (315 testų) GitHub Actions trunka beveik 600 s ir viename paleidime ribą viršijo
# (vietoje - ~190 s); užstrigusius rinkinius vis tiek nutraukia bendra riba VISO_LAIKAS
# 1300 s (2026-10-20): PP-salygos (458 testai, vietoje ~380 s) GitHub Actions viršijo 900 s; visas darbas buvo ~1500 s iš 2400
# 1500 s (2026-10-26): privačios saugyklos vykdyklėje (2 branduoliai) PP-salygos dalis lygiagrečiai trunka iki ~1240 s
# 2000 s (2026-11-03): trys PP-salygos dalys lygiagrečiai - viena gali trukti ilgiau; bendrą laiką saugo VISO_LAIKAS
# 2300 s (2026-11-07): 86d6f69 PP-salygos 3 dalis truko 1958 s (vietoje 560 s, kitos dalys 473 ir 449 s) - dalys suvienodintos
#   (testaiPaskelbti perkelta į 2 dalį), o riba pakelta, kad lėtesnė vykdyklė nekristų dėl vienos dalies; visą darbą vis tiek riboja VISO_LAIKAS
LAIKAS = int(os.environ.get("GP_TESTU_LAIKAS", "2300"))
# 2580 s (2026-10-26): darbo riba - 45 min., paruošimas (checkout, Chrome) trunka ~10 s - lieka ~2 min. santraukai
VISO_LAIKAS = int(os.environ.get("GP_TESTU_VISO_S", "2580"))
LYGIAGRECIAI = max(1, int(os.environ.get("GP_TESTU_LYGIAGRECIAI", "3" if os.environ.get("GITHUB_ACTIONS") == "true" else "1")))
VIENI = {"PP-tiekejams/testai.html"}


def dalys(rinkinys):
    # <meta name="gp-testu-dalys" content="n"> - rinkinys paleidžiamas dalimis (?dalis=k/n); be jos - vienas paleidimas
    m = re.search(r'<meta\s+name="gp-testu-dalys"\s+content="(\d+)"', open(os.path.join(SAKNIS, rinkinys), encoding="utf-8").read())
    n = int(m.group(1)) if m else 1
    return [(rinkinys, "")] if n <= 1 else [(rinkinys, "%d/%d" % (k, n)) for k in range(1, n + 1)]


# ---------- statinis serveris (didelė eilė: puslapiai vienu metu krauna daug failų) ----------
class Serveris(http.server.ThreadingHTTPServer):
    request_queue_size = 256
    daemon_threads = True

    def handle_error(self, request, client_address):
        # Naršyklė nutraukia ryšį (puslapis pakeistas, rinkinys baigtas) - ne testo klaida
        if isinstance(sys.exc_info()[1], (BrokenPipeError, ConnectionResetError)): return
        super().handle_error(request, client_address)


class Tylus(http.server.SimpleHTTPRequestHandler):
    # pdf.js nuo 6.x - ES modulis (.mjs): naršyklė jį priima tik su JavaScript tipu, o senesnis Python jo nežino
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".mjs": "text/javascript"}

    def __init__(self, *a, **k):
        super().__init__(*a, directory=SAKNIS, **k)

    # CSP antras etapas (2026-11-24, saugumo auditas G-09): griežti puslapiai neturi 'unsafe-eval', o testai kviečia W.eval modulio
    # rėmelyje. Tik šis testų serveris jį prideda puslapio CSP žymoje (gamyboje jo nėra); visa kita CSP lieka, todėl įterptas skriptas
    # be maišos ar onclick griežtame puslapyje testuose vis tiek užblokuojamas ir rinkinys krenta.
    CSP_EVAL = re.compile(rb'(<meta http-equiv="Content-Security-Policy" content="[^"]*?script-src \'self\')(?![^";]*\'unsafe-eval\')')

    def do_GET(self):
        kelias = self.translate_path(self.path)
        # Tik atveriamam puslapiui ar rėmeliui - testų fetch() (šaltinio tikrinimas, pvz. CSP sargas) gauna failą tokį, koks jis yra
        # Darbininkas (PP-tiekejams sw.js) atveriamą puslapį persiunčia su Sec-Fetch-Dest: empty, bet Sec-Fetch-Mode: navigate (2026-11-25)
        atveriama = (self.headers.get("Sec-Fetch-Dest", "document") in ("document", "iframe", "frame")
                     or self.headers.get("Sec-Fetch-Mode") == "navigate")
        if atveriama and kelias.endswith(".html") and os.path.isfile(kelias):
            with open(kelias, "rb") as f:
                b = f.read()
            nb = self.CSP_EVAL.sub(rb"\1 'unsafe-eval'", b, count=1)
            if nb != b:
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(nb)))
                self.send_header("Cache-Control", "no-store")
                self.end_headers()
                self.wfile.write(nb)
                return
        return super().do_GET()

    def log_message(self, *a):
        pass


def laisvas_portas():
    s = socket.socket(); s.bind(("127.0.0.1", 0)); p = s.getsockname()[1]; s.close(); return p


# ---------- minimalus WebSocket ir DevTools klientas ----------
class WS:
    def __init__(self, url):
        hostport, kelias = url[5:].split("/", 1)
        host, port = hostport.split(":")
        self.s = socket.create_connection((host, int(port)), timeout=LAIKAS + 60)
        raktas = base64.b64encode(os.urandom(16)).decode()
        self.s.sendall(("GET /%s HTTP/1.1\r\nHost: %s\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
                        "Sec-WebSocket-Key: %s\r\nSec-WebSocket-Version: 13\r\n\r\n" % (kelias, hostport, raktas)).encode())
        atsakymas = b""
        while b"\r\n\r\n" not in atsakymas:
            atsakymas += self.s.recv(4096)
        if b" 101 " not in atsakymas.split(b"\r\n")[0]:
            raise ConnectionError(atsakymas[:200])
        self.buf = atsakymas.split(b"\r\n\r\n", 1)[1]

    def siusk(self, tekstas):
        d = tekstas.encode(); n = len(d); h = bytearray([0x81])
        if n < 126: h.append(0x80 | n)
        elif n < 65536: h.append(0x80 | 126); h += struct.pack(">H", n)
        else: h.append(0x80 | 127); h += struct.pack(">Q", n)
        kauke = os.urandom(4); h += kauke
        self.s.sendall(bytes(h) + bytes(b ^ kauke[i % 4] for i, b in enumerate(d)))

    def _skaityk(self, n):
        while len(self.buf) < n:
            dalis = self.s.recv(1 << 16)
            if not dalis: raise ConnectionError("ryšys nutrūko")
            self.buf += dalis
        o, self.buf = self.buf[:n], self.buf[n:]
        return o

    def gauk(self):
        z = b""
        while True:
            b0, b1 = self._skaityk(2); n = b1 & 0x7F
            if n == 126: n = struct.unpack(">H", self._skaityk(2))[0]
            elif n == 127: n = struct.unpack(">Q", self._skaityk(8))[0]
            p = self._skaityk(n); op = b0 & 0x0F
            if op == 8: raise ConnectionError("ryšys uždarytas")
            if op in (0, 1, 2): z += p
            if b0 & 0x80 and op in (0, 1, 2): return z.decode("utf-8", "replace")


def chrome_kelias():
    for k in [os.environ.get("CHROME"), shutil.which("google-chrome"), shutil.which("google-chrome-stable"), shutil.which("chromium"),
              shutil.which("chromium-browser"), "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"]:
        if k and os.path.exists(k): return k
    sys.exit("Chrome nerastas - nurodykite CHROME=<kelias>")


ISORINES_NUORODOS = r"""(() => {
  const RE = /^(mailto|tel|sms|callto|facetime|facetime-audio|webcal|msteams|ms-[a-z-]+|zoommtg|skype|itms[a-z-]*|x-apple[a-z.-]*|message|maps):/i;
  const isorine = u => { try { return RE.test(new URL(String(u), location.href).href); } catch (e) { return false; } };
  const irasyk = u => { try { const t = window.top; (t.__gpIsoriniai = t.__gpIsoriniai || []).push(String(u)); } catch (e) {} };
  // paspaudimas nuorodoje (ir a.click()) - numatytasis veiksmas sustabdomas, puslapio klausytojai įvykį gauna kaip įprastai
  window.addEventListener("click", e => {
    const a = e.target && e.target.closest ? e.target.closest("a[href], area[href]") : null;
    if (a && isorine(a.href)) { irasyk(a.href); e.preventDefault(); }
  }, true);
  // nuoroda, neįdėta į dokumentą (a.click() be appendChild): įvykis iki window nenueina
  const spausk = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () { if (!this.isConnected && isorine(this.href)) { irasyk(this.href); return; } return spausk.apply(this, arguments); };
  // location.href = "mailto:..." ir panašiai - Navigation API
  if (window.navigation) navigation.addEventListener("navigate", e => { if (isorine(e.destination.url) && e.cancelable) { irasyk(e.destination.url); e.preventDefault(); } });
  const atverk = window.open;
  window.open = function (u) { if (u != null && isorine(u)) { irasyk(u); return null; } return atverk.apply(this, arguments); };
})();"""


class Chrome:
    def __init__(self):
        self.portas = laisvas_portas(); self.profilis = tempfile.mkdtemp(prefix="gp-testai-")
        self.p = subprocess.Popen([chrome_kelias(), "--headless=new", "--remote-debugging-port=%d" % self.portas, "--user-data-dir=" + self.profilis,
                                   "--no-first-run", "--no-default-browser-check", "--disable-gpu", "--disable-dev-shm-usage", "--no-sandbox", "--lang=en-GB", "--js-flags=--expose-gc",
                                   "--window-size=1280,1000", "about:blank"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            for _ in range(150):
                try:
                    puslapiai = [t for t in json.load(urllib.request.urlopen("http://127.0.0.1:%d/json/list" % self.portas, timeout=2)) if t.get("type") == "page"]
                    if puslapiai: break
                except Exception:
                    pass
                time.sleep(0.2)
            else:
                raise RuntimeError("Chrome nepasileido")
            self.ws = WS(puslapiai[0]["webSocketDebuggerUrl"]); self.n = 0; self.csp = []
            self.komanda("Page.enable"); self.komanda("Runtime.enable"); self.komanda("Log.enable")
            # Išorinės programos (2026-11-29): testas, paspaudęs „Siųsti pasiūlymą“, „Atverti el. laišką“ ar kitą mailto: nuorodą, per Chrome
            # atverdavo naudotojo kompiuterio Mail programą (be paskyros - langas „Add Account“) kas kelias minutes vykstant testams.
            # Kiekviename rėmelyje (prieš puslapio skriptus) tokios nuorodos neperduodamos sistemai; adresas įrašomas į top.__gpIsoriniai.
            self.komanda("Page.addScriptToEvaluateOnNewDocument", {"source": ISORINES_NUORODOS})
            self.komanda("Emulation.setDeviceMetricsOverride", {"width": 1280, "height": 1000, "deviceScaleFactor": 1, "mobile": False})
        except Exception:
            # Nepasileidusi naršyklė nepaliekama veikti, o klaida tenka tik šiam rinkiniui (iki 2026-09-28 nutraukdavo visą paleidimą)
            self.p.kill(); shutil.rmtree(self.profilis, ignore_errors=True)
            raise

    def komanda(self, metodas, param=None):
        self.n += 1; nr = self.n
        self.ws.siusk(json.dumps({"id": nr, "method": metodas, "params": param or {}}))
        while True:
            m = json.loads(self.ws.gauk())
            # CSP (2026-10-06): naršyklės pranešimas apie užblokuotą užklausą ar įkėlimą bet kuriame rėmelyje - rinkinys krenta,
            # kad naujas adresas modulyje nebūtų tyliai užblokuotas puslapio Content-Security-Policy <meta> žyma
            if m.get("method") == "Log.entryAdded":
                e = m["params"]["entry"]
                if "Content Security Policy" in e.get("text", "") and len(self.csp) < 20: self.csp.append(e["text"][:400])
            if m.get("id") == nr:
                if "error" in m: raise RuntimeError(metodas + ": " + json.dumps(m["error"]))
                return m.get("result", {})

    def vykdyk(self, kodas):
        r = self.komanda("Runtime.evaluate", {"expression": kodas, "awaitPromise": True, "returnByValue": True})
        if r.get("exceptionDetails"): raise RuntimeError(json.dumps(r["exceptionDetails"])[:500])
        return r.get("result", {}).get("value")

    def uzdaryk(self):
        try: self.komanda("Browser.close")
        except Exception: pass
        try: self.p.wait(timeout=15)
        except Exception: self.p.kill()
        shutil.rmtree(self.profilis, ignore_errors=True)


LAUK = """(async () => {
  const pabaiga = Date.now() + %d * 1000;
  while (Date.now() < pabaiga) {
    const b = document.getElementById('busena');
    if (/^(OK|KRITO)/.test(document.title) && document.getElementById('santrauka')) {
      // Kritę: PP-market-KPI ir PP-cost-benefit - lentelės eilutės su .z-blogai, PP-teise - .t.krito
      return { laikai: window.GP_TESTU_LAIKAI || null, baigta: true, busena: document.getElementById('santrauka').textContent.replace(/\\s+/g, ' ').trim(), gerai: /^OK/.test(document.title),
        krito: [...document.querySelectorAll('.z-blogai')].map(z => z.closest('tr')).filter(Boolean).concat([...document.querySelectorAll('.t.krito, .t.blogai')])
          .map(e => e.textContent.replace(/\\s+/g, ' ').trim().slice(0, 600)) };
    }
    if (b && /praėjo|krito|Nepavyko/.test(b.textContent)) {
      const krito = [...document.querySelectorAll('.t.krito, .t.blogai')].map(e => e.textContent.replace(/\\s+/g, ' ').trim().slice(0, 600));
      return { laikai: window.GP_TESTU_LAIKAI || null, baigta: true, busena: b.textContent.trim() + ((document.getElementById('n-ok') || {}).textContent ? ' (' + document.getElementById('n-ok').textContent + ')' : ''),
        gerai: !krito.length && !/krito|Nepavyko/.test(b.textContent), krito };
    }
    await new Promise(r => setTimeout(r, 500));
  }
  // nespėjus (2026-10-20): kiek testų baigta ir paskutinis baigtas - kad būtų matyti, kur rinkinys sulėtėjo ar užstrigo
  const t = [...document.querySelectorAll('.t')], pask = t.length ? t[t.length - 1].textContent.replace(/\\s+/g, ' ').trim().slice(0, 300) : '';
  return { laikai: window.GP_TESTU_LAIKAI || null, baigta: false, busena: 'nepasibaigė per laiką' + (t.length ? ' (baigta testų: ' + t.length + '; paskutinis: ' + pask + ')' : ''), gerai: false,
    krito: [...document.querySelectorAll('.t.krito, .t.blogai')].map(e => e.textContent.replace(/\\s+/g, ' ').trim().slice(0, 600)) };
})()"""


def aplinkos_klaida(r):
    """Saugumo auditas G-10 (2026-11-23): pirmas testų puslapio <head> skriptas - shared/testu-aplinka.js (testai tik vietoje).
    Naujas rinkinys be jo nepaleidžiamas - kitaip jis, kada nors paskelbtas svetainėje, rašytų į tikrų naudotojų saugyklą."""
    try:
        s = open(os.path.join(SAKNIS, r), encoding="utf-8").read()
    except OSError as e:
        return "neperskaitytas: %s" % e
    galva = s.split("</head>", 1)[0]
    m = re.search(r"<script\b[^>]*>", galva, re.I)
    if not m or not re.search(r'src="(\.\./shared/|)testu-aplinka\.js"', m.group(0)):
        return "pirmas <head> skriptas turi būti shared/testu-aplinka.js (testai tik vietoje, G-10)"
    return None


def anotacija(tekstas, pavadinimas=False):
    # GitHub darbo eigos komandos reikšmė: %, eilučių lūžiai (ir pavadinime - : bei ,) koduojami, kitaip komanda nutrūksta
    t = str(tekstas).replace("%", "%25").replace("\r", "%0D").replace("\n", "%0A")
    return t.replace(":", "%3A").replace(",", "%2C") if pavadinimas else t[:2000]


def main():
    filtrai = sys.argv[1:]
    rinkiniai = [r for r in RINKINIAI if not filtrai or any(f in r for f in filtrai)]
    vienetai = [v for r in rinkiniai for v in dalys(r)]
    # Lygiagrečiai - ilgiausi pirmi (2026-10-26): rinkinių su dalimis dalys (PP-salygos 3, shared 2) pradedamos iš karto, trumpi rinkiniai
    # užpildo laisvą vykdyklę. Privačios saugyklos vykdyklėje (2 branduoliai) PP-salygos dalis trunka ~1200 s; anksčiau trečioji dalis
    # pradėta po ~1700 s ir nespėdavo iki bendros ribos (bf3742b - du kartus iš eilės). Vietoje (po vieną) eilė nekinta.
    if LYGIAGRECIAI > 1:
        kiek = {r: len(dalys(r)) for r in rinkiniai}
        vienetai.sort(key=lambda v: -kiek[v[0]])
    portas = laisvas_portas()
    srv = Serveris(("127.0.0.1", portas), Tylus)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    rezultatai = []
    pradzia = time.time()
    santrauka = os.environ.get("GITHUB_STEP_SUMMARY")
    spausdinti = threading.Lock()
    def rasyk_santrauka(tekstas):
        # Kiekviena eilutė - iškart: jei darbas nutrūktų, jau paleistų rinkinių rezultatai lieka santraukoje
        if santrauka:
            with open(santrauka, "a", encoding="utf-8") as f: f.write(tekstas)
    rasyk_santrauka("## G-Procure testai\n\n| Rinkinys | Būsena | Laikas |\n|---|---|---|\n")
    def paleisk(vienetas):
        r, dalis = vienetas
        vardas = r + (" (%s dalis)" % dalis if dalis else "")
        liko = VISO_LAIKAS - (time.time() - pradzia)
        ak = aplinkos_klaida(r)
        if ak:
            x = {"baigta": False, "busena": "nepaleista - " + ak, "gerai": False, "krito": [ak], "sek": 0}
        elif liko < 60:
            x = {"baigta": False, "busena": "nepaleista - baigėsi bendras laikas (%d s)" % VISO_LAIKAS, "gerai": False, "krito": [], "sek": 0}
        else:
            pr = time.time(); ch = None
            try:
                ch = Chrome()   # kiekvienam rinkiniui ir jo daliai - švari naršyklė (tikra saugykla nesidalijama, atmintis nesikaupia)
                ch.komanda("Page.navigate", {"url": "http://127.0.0.1:%d/%s?ci=%d%s" % (portas, r, time.time(), "&dalis=" + dalis if dalis else "")})
                time.sleep(2)
                x = ch.vykdyk(LAUK % int(min(LAIKAS, liko - 30)))
                if ch.csp:
                    x["gerai"] = False
                    x["krito"] = x["krito"] + ["CSP užblokavo: " + t for t in dict.fromkeys(ch.csp)]
            except Exception as e:
                x = {"baigta": False, "busena": "klaida: " + str(e)[:300], "gerai": False, "krito": []}
            finally:
                if ch: ch.uzdaryk()
            x["sek"] = round(time.time() - pr)
        x["rinkinys"] = vardas
        with spausdinti:
            rezultatai.append(x)
            print(("GERAI " if x["gerai"] else "KRITO ") + vardas + " | " + x["busena"] + " | " + str(x["sek"]) + " s", flush=True)
            for k in x["krito"]: print("    - " + k, flush=True)
            # Lėčiausios grupės (2026-11-07, shared/testu-dalys.js vykdyk): dalims ir ilgiems rinkiniams - kad dalis būtų galima
            # suvienodinti pagal GitHub Actions matavimą (ten dalis trunka ~3,5 karto ilgiau nei vietoje, santykis tarp grupių - ne tas pats)
            if x.get("laikai") and x.get("sek", 0) >= 60:
                lai = sorted(x["laikai"], key=lambda g: -g["s"])
                print("    ~ grupių: %d, suma %d s; lėčiausios: %s" % (len(lai), round(sum(g["s"] for g in lai)),
                      ", ".join("%s %d s" % (g["grupe"], round(g["s"])) for g in lai[:8])), flush=True)
            # GitHub: kritę testai - ir anotacijomis paleidimo puslapio viršuje. Žurnalas ir santrauka matomi tik prisijungus,
            # o anotacijos - ir be prisijungimo (API check-runs/<id>/annotations); 2026-10-02 pirmo paleidimo priežasties neprisijungus nebuvo matyti
            if os.environ.get("GITHUB_ACTIONS") == "true" and not x["gerai"]:
                for k in (x["krito"] or [x["busena"]]):
                    print("::error title=%s::%s" % (anotacija(vardas, True), anotacija(k)), flush=True)
            rasyk_santrauka("| %s %s | %s | %s s |\n" % ("✅" if x["gerai"] else "❌", vardas, x["busena"].replace("|", "/"), x["sek"]))
    if LYGIAGRECIAI == 1:
        for v in vienetai: paleisk(v)
    else:
        with concurrent.futures.ThreadPoolExecutor(LYGIAGRECIAI) as ex:
            list(ex.map(paleisk, [v for v in vienetai if v[0] not in VIENI]))
        for v in vienetai:
            if v[0] in VIENI: paleisk(v)
    srv.shutdown()
    # Saugumo patikra (2026-10-06): bibliotekų spragos (OSV), paslaptys saugykloje, security.txt galiojimas - be naršyklės.
    # Workflow failo keisti nereikia: paleidžiama kartu su testais (be filtrų arba su žodžiu „saugumas“)
    if not filtrai or any(f in "saugumas" for f in filtrai):
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        try:
            import saugumas
            x = saugumas.patikrink()
        except Exception as e:
            x = {"rinkinys": ".github/testai/saugumas.py", "baigta": False, "gerai": False, "busena": "klaida: " + str(e)[:300], "krito": [], "ispejimai": [], "sek": 0}
        rezultatai.append(x)
        print(("GERAI " if x["gerai"] else "KRITO ") + x["rinkinys"] + " | " + x["busena"] + " | " + str(x["sek"]) + " s", flush=True)
        for k in x["krito"]: print("    - " + k, flush=True)
        for k in x["ispejimai"]: print("    ! " + k, flush=True)
        if os.environ.get("GITHUB_ACTIONS") == "true":
            for k in (x["krito"] or ([] if x["gerai"] else [x["busena"]])):
                print("::error title=%s::%s" % (anotacija(x["rinkinys"], True), anotacija(k)), flush=True)
            for k in x["ispejimai"]:
                print("::warning title=%s::%s" % (anotacija(x["rinkinys"], True), anotacija(k)), flush=True)
        rasyk_santrauka("| %s %s | %s | %s s |\n" % ("✅" if x["gerai"] else "❌", x["rinkinys"], x["busena"].replace("|", "/"), x["sek"])
                        + "".join("\n- ⚠️ %s" % k.replace("|", "/") for k in x["ispejimai"]))
    blogi = [x for x in rezultatai if not x["gerai"]]
    rasyk_santrauka("".join("\n- **%s**: %s" % (x["rinkinys"], k.replace("|", "/")) for x in blogi for k in x["krito"]) + "\n")
    print("\n%d rinkinių ir jų dalių, kritusių: %d" % (len(rezultatai), len(blogi)))
    sys.exit(1 if blogi else 0)


if __name__ == "__main__":
    main()
