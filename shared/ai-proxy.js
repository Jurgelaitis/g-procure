/* ============================================================================
 * G-Procure  shared/ai-proxy.js
 * ----------------------------------------------------------------------------
 * Bendras AI transporto sluoksnis VISIEMS moduliams (window.GP_AI_PROXY).
 *
 * Saugumo invariantas (A variantas):
 *   - Klientas kreipiasi TIK i serverio proxy (PROXY_BASE).
 *   - Raktas NIEKADA nebuna narsykleje: cia nera jokio rakto antrastes, nera
 *     tiesioginio narsykles rezimo, nera kreipimosi i Anthropic tiesiogiai.
 *   - Rakto negalima "patogiai" grazinti: jei opts turi apiKey ar headers,
 *     funkcija meta klaida (fail-fast).
 *
 * Backend prie /api/uzduotis priima tik uzduoties pavadinima ir duomenis
 * (ir dokumenta), DI instrukcija sudaro pagal savo privatu sablona
 * (serveris/di-uzduotys.js), o grazina Anthropic atsakyma "kaip yra".
 * Laisvos instrukcijos kelias /api/analyze uzdarytas 2026-11-09 (serveris
 * atsako 410), todel funkcijos call() su system nebera (naudotojo sprendimas
 * 2026-11-08 „Neutralus zingsniai“ - kodo apsauga).
 * ==========================================================================*/

;(function (global) {
  "use strict";

  // --- Vienintelis tiesos saltinis (adresas - shared/adresai.js) ----------------------
  var PROXY_BASE        = global.GP_ADRESAI.serveris;
  var DEFAULT_MODEL     = "claude-sonnet-4-6";
  // Modeliai ir atsakymo ilgis - serverio uzduociu sablonuose (serveris/di-uzduotys.js LEIDZIAMI_MODELIAI, MAX_TOKENS_RIBA).
  // DEFAULT_MODEL - numatytasis PP-ts pasirinkiklio ir DI pozymiu (shared/di-zymejimas.js) modelis; uzduotis(..., { modelis })
  // ji perduoda, o serveris priima tik sablono modelius. Nauja modeli PIRMIAU irasyk serverio sablone (CLAUDE.md 6 sk.).

  /* Backend'o UZKLAUSOS KUNO riba (patikrinta gyvai 2026-07-17).
     Serveryje veikia express.json({ limit: "10mb" }), o pries ji - nginx su
     client_max_body_size 10m (/etc/nginx/conf.d/upload-limit.conf). Abu
     sluoksnius reikejo kelti KARTU: nginx numatytieji 1 MB kitaip butu tape
     naujomis lubomis. Patikrinta: 2 MB uzklausa grazina 200, ne 413.

     MAX_BASE64 laikomas ZEMIAU serverio ribos - i ta pati JSON kuna dar telpa
     promptas, sistemos zinute ir apvalkalas.

     Skaicius gyvena CIA, o ne moduliuose (CLAUDE.md 4 ir 10 sk.): jis kyla is
     VIENOS serverio konfiguracijos, tad pasikeitus serveriui taisoma viena
     vieta. Naudoja pp-salygos (paraiskos kortele) ir pp-carbon (EPD).

     DEMESIO - Cloudflare Worker'is worker/epd-proxy.js turi SAVO riba
     (MAX_PDF_CHARS): jis PDF tikrina pats ir nuo 2026-11-08 persiuncia i
     serverio uzduoti, todel jam galioja ir serverio 10 MB riba. Zr. CLAUDE.md 6 sk. */
  var MAX_BASE64    = 9 * 1024 * 1024;
  // base64 pripucia 4/3, tad neapdorotas PDF negali virsyti ~3/4 biudzeto.
  var MAX_PDF_BAITU = Math.floor(MAX_BASE64 * 3 / 4);

  /* Klaidos zinute ZMOGUI, ne zurnalui.
     Kodel to prireike: virsijus kuno riba nginx grazina savo HTML puslapi
     („413 Request Entity Too Large ... nginx/1.28.3 (Ubuntu)"), o Express -
     PayloadTooLargeError. Anksciau visa tai keliaudavo tiesiai i naudotojo ekrana,
     tad zmogus, ikeles per dideli PDF, matydavo HTML su nginx versija ir jokio
     paaiskinimo, ka daryti. Patikrinta prie saltinio 2026-09-08.
     PASTABA: apie failo skaidyma ar suspaudima cia NERASOM - CLAUDE.md tai draudzia;
     riba kelama serveryje, o ne apeinama kliente. */
  function mbTekstas(baitai) { return Math.floor(baitai / (1024 * 1024)) + " MB"; }
  function arHtml(t) { return typeof t === "string" && /^\s*<(?:!doctype|html|head|body)/i.test(t); }

  function klaidosZinute(status, raw, rawText) {
    if (status === 413) {
      return "Failas per didelis - serveris jo nepriėmė. Didžiausias dokumento dydis apie " +
             mbTekstas(MAX_PDF_BAITU) + ". Pateikite mažesnės apimties failą.";
    }
    // Serverio DI kvota (2026-11-23, saugumo auditas G-01): priežastis - iš serverio (dienos riba, per daug vienu metu ir pan.)
    if (status === 429 && raw && raw.kvota && typeof raw.error === "string") return raw.error.slice(0, 300);
    if (status === 429) return "Per daug užklausų iš eilės. Palaukite kelias sekundes ir bandykite dar kartą.";
    if (status === 401 || status === 403) return "Serveris atmetė užklausą (" + status + "). Kreipkitės į G-Procure rengėją.";
    if (status >= 500) return "Serverio klaida (" + status + "). Pabandykite po kelių minučių.";
    var zinute = "DI užklausos klaida " + status;
    if (raw && raw.error) {
      zinute += ": " + (typeof raw.error === "string" ? raw.error : JSON.stringify(raw.error));
    } else if (typeof rawText === "string" && rawText && !arHtml(rawText)) {
      // HTML puslapio i ekrana nededam - is jo naudotojui jokios naudos.
      zinute += ": " + rawText.slice(0, 300);
    }
    return zinute;
  }

  // Tolerantiskas teksto istraukimas is ivairiu atsakymo formu.
  // Atlaiko: Anthropic content[] (blokai su .text), completion, text, message.
  function extractText(resp) {
    if (resp == null) return "";
    if (typeof resp === "string") return resp;

    // Anthropic native: { content: [ { type:"text", text:"..." }, ... ] }
    if (Array.isArray(resp.content)) {
      return resp.content
        .map(function (b) {
          if (!b) return "";
          if (typeof b === "string") return b;
          return b.text || b.content || "";
        })
        .filter(Boolean)
        .join("\n")
        .trim();
    }
    if (typeof resp.content === "string") return resp.content;
    if (typeof resp.completion === "string") return resp.completion;
    if (typeof resp.text === "string") return resp.text;

    // { message: "..." } arba { message: { content: [...] } }
    if (resp.message) {
      if (typeof resp.message === "string") return resp.message;
      if (resp.message.content) return extractText(resp.message);
    }
    return "";
  }

  // --- 429 / rate-limit auto-retry -----------------------------------------
  // Kartojama TIK kai: status 429 ARBA atsakymo klaidoje matomas "overloaded"
  // ar "rate". Backend gali wrap'inti Anthropic 429 i kita statusa, todel
  // tikrinamas ir tekstas. Kitos klaidos (400, 500, tinklo) - nekartojamos.
  var MAX_RETRIES = 3;   // max 3 pakartojimai (is viso 4 bandymai)

  /* Kartojimo sprendimas remiasi STATUSU, ne zinutes tekstu.
     Anksciau cia buvo tikrinamas `result.error` tekstas („overloaded"), o jame guledavo
     neapdorotas atsakymo kunas. Nuo tada, kai zinutes rasomos zmogui, to teksto ten nebera -
     tad Anthropic 529 „overloaded_error" butu nustojes kartotis. Statusas patikimesnis:
     jis nepriklauso nuo to, kaip suformuluota zinute. */
  /* 502 / 504 po ilgo laukimo - serverio ar tarpinio serverio laiko riba (G-Procure serveris DI atsakymo laukia iki 290 s, iki 2026-11-11 - 180 s): DI atsakymą galėjo
     ir parengti, todėl identiška užklausa nekartojama - kitaip mokama du kartus ir laukiama dar 3 min. (pilotas su tikru pirkimu 2026-11-10:
     PP-ts TS patikra po ~182 s gavo 502 ir buvo pakartota). Greita 502 / 503 / 504 (perkraunamas serveris) - kartojama kaip iki tol. */
  var NUSTATYMAI = { ilgasBandymasMs: 60000 };
  function isRetryable(result, trukmeMs) {
    if (!result || result.ok) return false;
    // serverio dienos ar 10 min. kvota - kartoti po kelių sekundžių beprasmiška (2026-11-23); vienu metu vykdomų užklausų riba - kartojama
    if (result.status === 429 && result.raw && /^(diena|ipDiena|per10Min)$/.test(result.raw.kvota || "")) return false;
    if (result.status === 429) return true;      // per daug uzklausu
    if ((result.status === 502 || result.status === 504) && trukmeMs >= NUSTATYMAI.ilgasBandymasMs) return false;
    if (result.status >= 500) return true;       // 529 overloaded ir kitos laikinos serverio klaidos
    // 413 (per didelis failas) NEKARTOJAMAS - kartojimas duotu ta pati atsakyma.
    // Tekste - tik žodžiai „overloaded“ ir „rate limit“ („rate_limit_error“): vien „rate“ pagaudavo ir „generate“, „accurate“,
    // tad tokia 400 klaida buvo kartojama 3 kartus (2026-09-28)
    return /overloaded|rate[\s_-]*limit/i.test(result.error || "");
  }

  // Pauze tarp bandymu (backoff). setTimeout - narsykles aplinka.
  // Atšaukus (signal) pauzė baigiasi iškart: kitas bandymas su nutrauktu signalu
  // grįžta tuoj pat (status 0, nekartojamas), tad „Atšaukti“ nelaukia iki 4 s (Q3, 2026-09-26).
  function delay(ms, signal) {
    return new Promise(function (resolve) {
      if (signal && signal.aborted) { resolve(); return; }
      var t = setTimeout(resolve, ms);
      if (signal && signal.addEventListener) {
        signal.addEventListener("abort", function () { clearTimeout(t); resolve(); }, { once: true });
      }
    });
  }

  /* Siuntimas su kartojimu ir statistika (uzduotis()). Grazina Promise< { ok, text, raw, status, error } >. opts / body NEKEICIAMI. */
  function siusk(url, body, opts) {
    var fetchOpts = {
      method: "POST",
      // VIENINTELES antrastes. Jokios rakto ar versijos antrastes.
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    };
    if (opts.signal) fetchOpts.signal = opts.signal;

    // Vienas bandymas: grazina normalizuota { ok, text, raw, status, error }.
    // opts / body / fetchOpts NEKEICIAMI tarp bandymu - kartojama identiska uzklausa.
    function attempt() {
      return fetch(url, fetchOpts).then(function (response) {
        var status = response.status;
        return response.text().then(function (rawText) {
          var raw = null;
          try { raw = rawText ? JSON.parse(rawText) : null; } catch (e) { raw = rawText; }

          if (!response.ok) {
            return { ok: false, text: "", raw: raw, status: status,
                     error: klaidosZinute(status, raw, rawText) };
          }

          return { ok: true, text: extractText(raw), raw: raw, status: status, error: null };
        });
      }).catch(function (err) {
        return {
          ok: false,
          text: "",
          raw: null,
          status: 0,
          error: (err && err.message) ? err.message : "Tinklo klaida"
        };
      });
    }

    // Retry ciklas: backoff 1s / 2s / 4s. Po visu bandymu grazina normalia
    // forma { ok:false, ... } - NIEKADA nemeta del retry.
    function run(attemptIndex) {
      var t0 = Date.now();
      return attempt().then(function (result) {
        if (attemptIndex < MAX_RETRIES && isRetryable(result, Date.now() - t0)) {
          return delay(1000 * Math.pow(2, attemptIndex), opts.signal).then(function () {
            return run(attemptIndex + 1);
          });
        }
        statistika(result, attemptIndex + 1);
        return result;
      });
    }
    // Naudojimosi statistika (tik su sutikimu, shared/analitika.js): rezultatas, klaidos rūšis pagal statusą, trukmė ir
    // bandymų skaičius - be užklausos ir atsakymo turinio, be klaidos teksto
    var pradzia = Date.now();
    function statistika(result, bandymai) {
      var A = global.GP_ANALITIKA;
      if (!A) return;
      try {
        var atsaukta = !!(opts.signal && opts.signal.aborted);
        A.ivykis("di_uzklausa", { rezultatas: result && result.ok ? "pavyko" : atsaukta ? "atsaukta" : "klaida",
          klaidos_rusis: result && !result.ok && !atsaukta ? A.klaidosRusis(result.status) : undefined,
          trukme: A.trukme(Date.now() - pradzia), bandymai: bandymai });
      } catch (e) {}
    }

    return run(0);
  }

  /* DI uzduotis serveryje (2026-11-08, naudotojo sprendimas - kodo apsauga): modulis siuncia tik uzduoties
     pavadinima ir DUOMENIS, o instrukcija sudaro serveris pagal savo privatu sablona (serveris/di-uzduotys.js).
     Kas siunciama i DI - matoma cia, duomenyse (moduliu testai tai tikrina). Grazina { ok, text, raw, status, error }.
     opts: { modelis, dokumentas: { tipas, duomenys (base64) }, signal } */
  var UZDUOTIS_PATH = "/api/uzduotis";
  var UZDUOTIES_ID = /^[a-z0-9-]{2,40}\.[a-z0-9-]{2,60}$/;
  function uzduotis(id, duomenys, opts) {
    opts = opts || {};
    if ("apiKey" in opts || "headers" in opts || "system" in opts) {
      return Promise.reject(new Error("GP_AI_PROXY.uzduotis: apiKey, headers ir system neleidziami - instrukcija gyvena serveryje."));
    }
    if (typeof id !== "string" || !UZDUOTIES_ID.test(id)) return Promise.reject(new Error("GP_AI_PROXY.uzduotis: netinkamas uzduoties pavadinimas"));
    var body = { uzduotis: id, duomenys: duomenys || {} };
    if (opts.modelis) body.modelis = opts.modelis;
    if (opts.dokumentas) body.dokumentas = { tipas: opts.dokumentas.tipas, duomenys: opts.dokumentas.duomenys };
    // Nacionalinio saugumo užtvara (shared/nacsaug-di.js, 2026-11-23, saugumo auditas G-06): kai įrankis ją įjungė, siunčiama tik
    // žmogui atsakius „Ne“ arba patvirtinus siuntimą „Taip“ pirkimui. Tikrinama čia, kad jos neapeitų joks mygtukas ar automatinis siuntimas.
    var ns = global.GP_NS_DI;
    if (ns && typeof ns.aktyvus === "function" && ns.aktyvus()) {
      return ns.leisk({ signal: opts.signal }).then(function (leista) {
        if (!leista) return { ok: false, text: "", raw: null, status: 0, error: ns.priezastis(), nesiusta: true };
        return siusk(PROXY_BASE + UZDUOTIS_PATH, body, opts);
      });
    }
    return siusk(PROXY_BASE + UZDUOTIS_PATH, body, opts);
  }

  // PERKELTA 2026-09-25 is PP-tiekejams/asistentas.js: PP-salygos AI pasiūlymų JSON su tikru LITGRID
  // paketu irgi sulūžo (tikėtina dėl šaltinio „Packing list" su ASCII uždarančia kabute).
  // Viena kopija visiems moduliams.
  // Modelio JSON su pažeidimais, kuriuos matėme TIKRUOSE atsakymuose (2026-09-02,
  // CVP IS paketas 1159_9187214): neekranuota ASCII kabutė eilutės viduje (lietuviška
  // citata atidaroma „, o uždaroma ") ir tiesioginis eilutės lūžis eilutės viduje.
  // Griežtas JSON.parse tokį tekstą atmeta, ir naudotojas matydavo "Nepavyko gauti
  // atsakymo", nors atsakymas buvo pilnas ir teisingas. Taisymas STRUKTŪRINIS: kabutė
  // laikoma eilutės pabaiga TIK jei po jos eina tai, ko JSON gramatika tikisi
  // (dvitaškis po rakto; kablelis, po kurio prasideda raktas ar reikšmė; uždarantis
  // skliaustas; teksto pabaiga). Neuždaryta eilutė ar neuždarytas JSON NEtaisomi -
  // nutrauktas (max_tokens) atsakymas lieka null, kad dalis nebūtų rodoma kaip visuma.
  /* Masyve po kablelio eilute uzdaro tik TIKRA JSON reiksme: kabute, objektas, masyvas arba
     true / false / null / skaicius, po kuriu eina skyriklis. Iki 2026-09-28 pakako pirmos raides
     (t, f, n, skaitmuo), tad lietuviskas tesinys mazaja raide - „... „Pasiulymo forma", nes ...",
     „..., tik jei ...", „..., 3 egz." - uzdarydavo eilute per anksti ir visas atsakymas buvo prarandamas. */
  var REIKSME_PO_KABLELIO = /^(?:true|false|null|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)\s*(?:[,\]}]|$)/;

  function taisykJson(s) {
    var out = "", i = 0, n = s.length, stack = [], expect = "value";
    function top() { return stack[stack.length - 1]; }
    function praleisk(k) { while (k < n && /\s/.test(s.charAt(k))) k++; return k; }
    while (i < n) {
      var ch = s.charAt(i);
      if (ch === '"') {
        var j = i + 1, str = '"', uzdaryta = false;
        while (j < n) {
          var c = s.charAt(j);
          if (c === "\\") { str += c + s.charAt(j + 1); j += 2; continue; }
          if (c === "\n") { str += "\\n"; j++; continue; }
          if (c === "\r") { str += "\\r"; j++; continue; }
          if (c === "\t") { str += "\\t"; j++; continue; }
          if (c !== '"') { str += c; j++; continue; }
          var k = praleisk(j + 1), nx = s.charAt(k), closes;
          if (expect === "key") closes = nx === ":";
          else if (nx === ",") {
            var kk = praleisk(k + 1), nn = s.charAt(kk);
            closes = top() === "o" ? nn === '"' : (/["{\[]/.test(nn) || REIKSME_PO_KABLELIO.test(s.slice(kk, kk + 40)));
          }
          else if (nx === "}") closes = top() === "o";
          else if (nx === "]") closes = top() === "a";
          else closes = k >= n;
          if (closes) { str += '"'; j++; uzdaryta = true; break; }
          str += '\\"'; j++;
        }
        out += str; i = j;
        if (!uzdaryta) return out;
        expect = expect === "key" ? "colon" : "end";
        continue;
      }
      if (ch === "{") { stack.push("o"); expect = "key"; }
      else if (ch === "[") { stack.push("a"); expect = "value"; }
      else if (ch === "}" || ch === "]") { stack.pop(); expect = "end"; }
      else if (ch === ":") expect = "value";
      else if (ch === ",") expect = top() === "o" ? "key" : "value";
      out += ch; i++;
    }
    return out;
  }

  global.GP_AI_PROXY = {
    uzduotis: uzduotis,
    extractText: extractText,
    taisykJson: taisykJson,
    BASE: PROXY_BASE,
    MODEL: DEFAULT_MODEL,
    MAX_BASE64: MAX_BASE64,
    MAX_PDF_BAITU: MAX_PDF_BAITU,
    isRetryable: isRetryable,
    NUSTATYMAI: NUSTATYMAI          // testams: ilgasBandymasMs
  };
})(typeof window !== "undefined" ? window : this);
