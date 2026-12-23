/* ============================================================================
 * G-Procure  shared/adresai.js   (window.GP_ADRESAI)
 * ----------------------------------------------------------------------------
 * Visi adresai, į kuriuos G-Procure puslapiai kreipiasi iš naršyklės - VIENOJE vietoje (2026-12-23, pasirengimas perkelti
 * į organizacijos aplinką; naudotojo „Taip, pradėkite“). Iki tol tas pats serverio adresas buvo devyniuose failuose.
 *
 * Pakeitus adresą čia: python3 .github/testai/csp.py --rasyk - puslapių Content-Security-Policy (connect-src) G-Procure ir EPD
 * serverių adresai atnaujinami iš šio failo. Kitų adresų CSP - ranka (shared/testai.html, CSP testas pasako, ko trūksta).
 * Ne naršyklės kodas (stebėsena, Workeriai, formų stebėsena) ir tekstai žmogui - docs/architektura.md, „Kaip pakeisti serverį“.
 *
 * Tik adresai: jokių raktų, prieigų ar nustatymų - failas viešas. Vardų erdvės (pvz., g-procure.com/pasas/1, bylos schemos
 * adresas) čia nerašomos: tai dokumentų požymiai, perkėlus svetainę jie nesikeičia.
 * Jungti PRIEŠ failus, kurie jį naudoja (ai-proxy.js, vpt-duomenys.js, viesos-sutartys.js, analitika.js ir kt.).
 * ==========================================================================*/
(function (global) {
  "use strict";

  global.GP_ADRESAI = Object.freeze({
    svetaine: "https://g-procure.com",                 // trumpos kvietimų nuorodos, statistika tik iš šios svetainės
    serveris: "https://api.g-procure.com",             // DI užduotys, CVP IS, viešos sutartys, rinka, sankcijos, trumpos nuorodos
    epd: "https://epd-api.g-procure.com",              // viešo EPD įrankio Worker'is

    // Kitų įstaigų ir paslaugų adresai, į kuriuos kreipiasi pati naršyklė
    osp: "https://osp-rs.stat.gov.lt",                 // Valstybės duomenų agentūra: kainų indeksai
    eurostat: "https://ec.europa.eu",                  // Eurostat
    ecb: "https://data-api.ecb.europa.eu",             // ECB valiutų kursai
    statistika: "https://eu.i.posthog.com",            // naudojimosi statistika - tik sutikus
    pasiulymai: "https://api.web3forms.com",           // „Kontaktų“ pasiūlymų forma
    turnstile: "https://challenges.cloudflare.com"     // žmogaus patikra viešuose DI įrankiuose
  });
})(typeof window !== "undefined" ? window : this);
