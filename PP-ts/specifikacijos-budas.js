/* Specifikacijos būdas (2026-12-03, naudotojo sprendimas): perkamas rezultatas, tiksliai aprašoma technologija ar abu kartu.
   Gryna logika be DI ir be DOM: būdai, pagalba renkantis, rezultatų ir būtinų reikalavimų eilučių patikra, TS skyriai iš žmogaus
   eilučių, atitikties lentelės eilutės, teksto patikra, priminimai kitiems žingsniams, laukai DI užduotims.
   Teisės nuorodos - tik shared/teises-nuorodos.js (ts_budai, ts_funkciniai, ts_rezultato_atitiktis), jas deda modulis. */
(function (global) {
  'use strict';

  var BUDAI = {
    rezultatas: { pav: 'Rezultatas', trumpai: 'Aprašote, ką turite gauti. Kaip tai pasiekti, siūlo tiekėjas.', pvz: 'Dingus ryšiui, 24 val. duomenys neprarandami.' },
    technologija: { pav: 'Technologija', trumpai: 'Aprašote tikslius techninius parametrus. Tiekėjas siūlo tai, kas juos atitinka.', pvz: 'Vidinė atmintis - ne mažiau kaip 64 MB.' },
    misrus: { pav: 'Mišrus', trumpai: 'Aprašote rezultatą, o tiksliai - tik tai, kas būtina saugai ar suderinamumui.', pvz: '24 val. duomenys neprarandami, o jungtis tinka esamam valdikliui.' }
  };
  var EILE = ['rezultatas', 'technologija', 'misrus'];
  function yra(b) { return typeof b === 'string' && Object.prototype.hasOwnProperty.call(BUDAI, b) ? b : ''; }
  function perkamasRezultatas(b) { return b === 'rezultatas' || b === 'misrus'; }

  /* ---------- Pagalba renkantis: klausimai be numatytųjų atsakymų; būdą siūlo įrankis, pasirenka žmogus ---------- */
  var KLAUSIMAI = [
    { id: 'matuojama', t: 'Ar galėsite išmatuoti ar išbandyti, kad gavote tai, ko reikia?' },
    { id: 'keli', t: 'Ar tą patį galima pasiekti keliais skirtingais būdais?', nezinau: true },
    { id: 'dera', t: 'Ar perkamas objektas turi tiksliai tikti prie jau turimos įrangos ar sistemos?' },
    { id: 'pavojus', t: 'Ar klaida būtų pavojinga žmonėms, elektros tinklui ar sistemų saugumui?' },
    { id: 'privaloma', t: 'Ar tikslius parametrus privaloma nurodyti pagal teisės aktą ar įmonės standartą?' }
  ];
  function siulyk(ats) {
    ats = ats || {};
    if (ats.matuojama === 'ne') return { budas: 'technologija', kodel: 'rezultato nepavyktų patikrinti, todėl reikia aprašyti pačius parametrus' };
    if (ats.keli === 'ne') return { budas: 'technologija', kodel: 'tinka tik vienas sprendimas, todėl tiekėjui rinktis nėra iš ko' };
    var truksta = KLAUSIMAI.filter(function (k) { return !ats[k.id]; }).length;
    if (truksta) return { budas: '', truksta: truksta };
    if (ats.keli === 'nezinau') return { budas: '', konsultacija: true, kodel: 'nežinoma, ar yra kelių sprendimų. To galima paklausti rinkos konsultacijoje' };
    var priez = [];
    if (ats.dera === 'taip') priez.push('turi tiksliai tikti prie turimos įrangos ar sistemos');
    if (ats.pavojus === 'taip') priez.push('klaida būtų pavojinga');
    if (ats.privaloma === 'taip') priez.push('dalį parametrų nurodyti privaloma');
    if (priez.length) return { budas: 'misrus', kodel: 'rezultatą patikrinti galima, bet ' + priez.join(' ir ') };
    return { budas: 'rezultatas', kodel: 'rezultatą galima patikrinti, sprendimų yra keli, tikslių parametrų nurodyti neprivaloma' };
  }

  /* ---------- Eilutės ---------- */
  function t(x, max) { return String(x == null ? '' : x).replace(/\s+/g, ' ').trim().slice(0, max || 600); }
  function beTasko(x) { return t(x).replace(/[.;,\s]+$/, ''); }
  function did(x) { return x ? x.charAt(0).toUpperCase() + x.slice(1) : x; }
  var PRIEZASTYS = {
    sauga: 'žmonių ar įrenginių sauga', dera: 'suderinamumas su turima įranga ar sistema', teise: 'teisės akto ar įmonės standarto reikalavimas',
    tinklas: 'elektros tinklo ar informacijos saugumas', kita: 'kita priežastis'
  };
  function rezultatai(sar) {
    return (Array.isArray(sar) ? sar : []).map(function (r) { r = r || {}; return { kas: t(r.kas), riba: t(r.riba, 300), kaip: t(r.kaip, 300), kada: t(r.kada, 200) }; })
      .filter(function (r) { return r.kas || r.riba || r.kaip || r.kada; });
  }
  function butini(sar) {
    return (Array.isArray(sar) ? sar : []).map(function (r) { r = r || {}; return { kas: t(r.kas), kodel: Object.prototype.hasOwnProperty.call(PRIEZASTYS, r.kodel) ? r.kodel : '' }; })
      .filter(function (r) { return r.kas; });
  }

  // Žodžiai, kurių neišmatuosi (be lookbehind ir \b - lietuviškos raidės)
  var VERTINAMAS = /(^|[^\p{L}])(kokybišk\p{L}*|patikim\p{L}*|tinkam\p{L}*|pakankam\p{L}*|šiuolaikišk\p{L}*|modern\p{L}*|greit(?:as|ai|ą|o|a|i)(?!\p{L})|ger(?:as|ai|ą|o|a|i)(?!\p{L})|patog\p{L}*|efektyv\p{L}*|profesional\p{L}*|optimal\p{L}*|kuo\s+\p{L}+iau(?!\p{L}))/iu;
  function vertinamas(s) { var m = VERTINAMAS.exec(String(s || '')); return m ? m[2].trim() : ''; }
  // Riba išmatuojama: skaičius arba aiški „visi / nė vieno / nulis“ sąlyga
  var MATUOJAMA = /\d|(^|[^\p{L}])(nėra|nė|nulis|nulinis|vis(?:i|os|us|ų|as)|kiekvien\p{L}*|joki\p{L}*|be\s+klaid\p{L}*|be\s+pertrauk\p{L}*)(?!\p{L})/iu;

  /* Ko rezultato eilutei trūksta (nestabdo): [{ laukas, tekstas }] */
  function eilutesPastabos(r) {
    var p = [];
    if (!r.kas) p.push({ laukas: 'kas', tekstas: 'neįrašyta, ką turite gauti' });
    if (!r.riba) p.push({ laukas: 'riba', tekstas: 'nėra ribos, todėl tiekėjai rezultatą supras skirtingai' });
    else if (!MATUOJAMA.test(r.riba)) p.push({ laukas: 'riba', tekstas: 'ribos negalima išmatuoti - įrašykite skaičių ar aiškią sąlygą' });
    if (!r.kaip) p.push({ laukas: 'kaip', tekstas: 'neįrašyta, kaip patikrinsite' });
    if (!r.kada) p.push({ laukas: 'kada', tekstas: 'neįrašyta, kada patikrinsite' });
    var v = vertinamas(r.kas + ' ' + r.riba);
    if (v) p.push({ laukas: 'kas', tekstas: 'žodžio „' + v + '“ neišmatuosite' });
    var s = sprendimai(r.kas + '.\n' + r.riba + '.');
    if (s.length) p.push({ laukas: 'kas', tekstas: 'aprašyta, kaip padaryta, o ne ką gausite: „' + s[0].vietos[0] + '“' });
    return p;
  }
  function butinoPastabos(r) {
    return r.kodel ? [] : [{ laukas: 'kodel', tekstas: 'nepasirinkta, kodėl reikalavimas būtinas' }];
  }

  /* ---------- TS skyriai iš žmogaus eilučių (be DI) ---------- */
  var SKYRIAI = { rezultatai: 'Norimi rezultatai', butini: 'Būtini techniniai reikalavimai' };
  var IRASYTI = '[įrašyti';
  function skyriai(spec) {
    var b = yra(spec && spec.budas), out = [];
    if (!perkamasRezultatas(b)) return out;
    var rz = rezultatai(spec.rezultatai), bt = b === 'misrus' ? butini(spec.butini) : [];
    if (rz.length) out.push({ raktas: 'rezultatai', title: SKYRIAI.rezultatai, kiek: rz.length, turinys: function (n) {
      return [n + '.1. Šiame skyriuje nurodyti rezultatai, kuriuos turi užtikrinti perkamas objektas. Kaip juos pasiekti, tiekėjas pasirenka pats, laikydamasis kitų šios techninės specifikacijos reikalavimų.']
        .concat(rz.map(function (r, i) {
          return n + '.' + (i + 2) + '. ' + did(beTasko(r.kas) || '[įrašyti rezultatą]') + '. Rodiklis ir riba: ' + (beTasko(r.riba) || '[įrašyti ribą]') +
            '. Kaip tikrinama: ' + (beTasko(r.kaip) || '[įrašyti, kaip tikrinama]') + '. Kada tikrinama: ' + (beTasko(r.kada) || '[įrašyti, kada tikrinama]') + '.';
        })).join('\n');
    } });
    if (bt.length) out.push({ raktas: 'butini', title: SKYRIAI.butini, kiek: bt.length, turinys: function (n) {
      return [n + '.1. Šie reikalavimai būtini, todėl juos turi atitikti kiekvienas siūlomas sprendimas.']
        .concat(bt.map(function (r, i) {
          return n + '.' + (i + 2) + '. ' + did(beTasko(r.kas)) + '. Kodėl būtina: ' + (r.kodel && r.kodel !== 'kita' ? PRIEZASTYS[r.kodel] : '[įrašyti priežastį]') + '.';
        })).join('\n');
    } });
    return out;
  }
  /* Įterpia į karkaso skyrių sąrašą po pirkimo objekto aprašymo ir pernumeruoja; DI to paties pavadinimo skyrius praleidžiamas
     („Rezultatų naudojimo sąlygos“ - garantijos dalis, lieka). */
  var DUBLIKATAS = {
    rezultatai: /^\s*(?:\d+\.?\s*)?(?:(?:norimi|siekiami|laukiami|perkami|pagrindiniai|reikalaujami)\s+)?rezultatai(?:\s+ir\s+(?:jų\s+)?(?:patikr|tikrin|rodikl|matav)\p{L}*)?\s*$/iu,
    butini: /^\s*(?:\d+\.?\s*)?(?:būtini|privalomi)\s+techniniai\s+reikalavimai\s*$/iu
  };
  function iterpk(titles, spec) {
    var mano = skyriai(spec);
    var sar = (titles || []).filter(function (s) { return !mano.some(function (m) { return DUBLIKATAS[m.raktas].test(String((s && s.title) || '')); }); });
    if (!mano.length) return sar;
    var vieta = -1;
    sar.forEach(function (s, i) { if (vieta < 0 && /objekt|apimt/iu.test(String((s && s.title) || ''))) vieta = i; });
    if (vieta < 0) vieta = Math.min(1, sar.length - 1);
    return sar.slice(0, vieta + 1).concat(mano.map(function (m) { return { title: m.title, _budas: m.raktas, _turinys: m.turinys }; }), sar.slice(vieta + 1))
      .map(function (s, i) { return Object.assign({}, s, { number: String(i + 1) }); });
  }
  // Atitikties lentelės eilutės iš tų pačių eilučių (punktų numeriai - kaip skyriuje)
  function atitiktis(spec, numeriai) {
    var out = [], nr = numeriai || {};
    if (!perkamasRezultatas(yra(spec && spec.budas))) return out;
    if (nr.rezultatai) rezultatai(spec.rezultatai).forEach(function (r, i) {
      out.push({ ref: nr.rezultatai + '.' + (i + 2), requirement: did(beTasko(r.kas) || '[įrašyti rezultatą]') + (beTasko(r.riba) ? ': ' + beTasko(r.riba) : ''), category: 'technical' });
    });
    if (nr.butini && spec.budas === 'misrus') butini(spec.butini).forEach(function (r, i) {
      out.push({ ref: nr.butini + '.' + (i + 2), requirement: did(beTasko(r.kas)), category: 'technical' });
    });
    return out;
  }
  // Kiek tekste liko neįrašytų vietų „[įrašyti ...]“
  function neirasyta(tekstas) { return (String(tekstas || '').match(/\[įrašyti[^\]\n]{0,120}\]/gi) || []).length; }

  /* ---------- Laukai DI užduotims (šablonai pp-ts.*): be pasirinkto būdo - jokio naujo lauko ---------- */
  function duomenysDi(spec) {
    var b = yra(spec && spec.budas);
    if (!b) return {};
    var out = { specBudas: b };
    if (perkamasRezultatas(b)) {
      var rz = rezultatai(spec.rezultatai);
      if (rz.length) out.rezultatai = rz.map(function (r, i) {
        return (i + 1) + ') ' + [r.kas || '(neįrašyta)', r.riba && 'rodiklis ir riba: ' + r.riba, r.kaip && 'kaip tikrinama: ' + r.kaip, r.kada && 'kada: ' + r.kada].filter(Boolean).join('; ');
      }).join('\n').slice(0, 20000);
    }
    if (b === 'misrus') {
      var bt = butini(spec.butini);
      if (bt.length) out.butini = bt.map(function (r, i) { return (i + 1) + ') ' + r.kas + (r.kodel ? ' (' + PRIEZASTYS[r.kodel] + ')' : ''); }).join('\n').slice(0, 20000);
    }
    return out;
  }

  /* ---------- Teksto patikra: kur vietoj rezultato aprašyta, kaip jis padaromas ----------
     Šablonai išmatuoti 59 viešų LITGRID pirkimų specifikacijose (2026-12-03). „3x100 m“ (kiekis) ir „1x1,2 mm2“ (skerspjūvis) - ne matmenys. */
  var RUSYS = [
    { id: 'medziaga', pav: 'medžiaga', re: [/(?:pagamint\p{L}*|gaminam\p{L}*)\s+iš\s+[^.;\n]{3,60}/giu, /(?:nerūdijan\p{L}*|cinkuot\p{L}*)\s+(?:\p{L}+\s+)?(?:plien|metal|skard)\p{L}*|aliumini\p{L}*\s+lydin\p{L}*|polietilen\p{L}*|polikarbonat\p{L}*/giu] },
    { id: 'matmenys', pav: 'matmenys', re: [/\d+(?:[.,]\d+)?\s*[x×]\s*\d+(?:[.,]\d+)?(?:\s*[x×]\s*\d+(?:[.,]\d+)?)?\s*(?:mm|cm)(?![\p{L}\d²³])/giu,
      /(?:ilg|plot|aukšt|stor|gyl|skersm)\p{L}{1,6}\s*(?:\([^)\n]{0,30}\))?\s*[-:]?\s*(?:turi\s+būti\s+)?(?:ne\s+(?:mažiau|daugiau|mažesn\p{L}*|didesn\p{L}*)\s+(?:kaip|nei|už)\s+)?\d+(?:[.,]\d+)?\s*(?:mm|cm)(?![\p{L}\d²³])/giu] },
    { id: 'vidus', pav: 'vidinės dalys', re: [/(?:procesor|atmint|(?:CPU|RAM)(?!\p{L}))\p{L}*[^.;]{0,50}?\d+(?:[.,]\d+)?\s*(?:KB|MB|GB|TB|GHz|MHz|vCPU|branduol\p{L}*)(?!\p{L})/giu] },
    { id: 'programos', pav: 'programavimo priemonės', re: [/programavim\p{L}*\s+kalb\p{L}*[^.;\n]{0,60}/giu] },
    { id: 'metodas', pav: 'darbo metodas', re: [/(?:Agile|Scrum|Kanban|Waterfall|ITIL)(?!\p{L})[^.;\n]{0,40}/gu, /(?:turi\s+būti|privalo\s+būti)\s+(?:naudojam|taikom)\p{L}*\s+[^.;\n]{0,40}?(?:technologij|metodik|metod)\p{L}*/giu] }
  ];
  /* [{ id, pav, kiek, vietos: [citatos] }] - po vieną įrašą rūšiai; vietos be pasikartojimų, iki 5 */
  function sprendimai(tekstas) {
    var s = String(tekstas || ''), out = [];
    RUSYS.forEach(function (r) {
      var rasta = [];
      r.re.forEach(function (re) {
        var m; re.lastIndex = 0;
        while ((m = re.exec(s))) {
          if (!m[0]) { re.lastIndex++; continue; }
          rasta.push({ nuo: m.index, iki: m.index + m[0].length, c: m[0].replace(/\s+/g, ' ').trim() });
        }
      });
      rasta.sort(function (a, b) { return a.nuo - b.nuo || b.iki - a.iki; });
      var likusios = [], galas = -1;
      rasta.forEach(function (x) { if (x.nuo >= galas) { likusios.push(x); galas = x.iki; } });
      if (!likusios.length) return;
      var vietos = [];
      likusios.forEach(function (x) { if (vietos.length < 5 && vietos.indexOf(x.c) < 0) vietos.push(x.c); });
      out.push({ id: r.id, pav: r.pav, kiek: likusios.length, vietos: vietos, position: { start: likusios[0].nuo, end: likusios[0].iki } });
    });
    return out;
  }
  // Ar tekste yra bent vienas patikrinimo būdas (bandymas, matavimas ir pan.)
  var TIKRINIMAS = /bandym|išband|matav|matuoj|patikrin|tikrinam|testav|testuoj/iu;
  /* Pastabos „Tikrinti TS“: tik kai perkamas rezultatas (rezultatas, mišrus). Nestabdo, sprendžia žmogus. */
  function patikra(tekstas, budas) {
    var b = yra(budas), s = String(tekstas || ''), out = [];
    if (!perkamasRezultatas(b) || !s.trim()) return out;
    sprendimai(s).forEach(function (r) {
      out.push({ id: 'budas-' + r.id, severity: 'suggestion', title: 'Perkamas rezultatas, o tekste nurodyta: ' + r.pav + ' (' + r.kiek + ')',
        quote: r.vietos[0], vietos: r.vietos, position: r.position,
        description: 'Vietos: ' + r.vietos.map(function (v) { return '„' + v + '“'; }).join('; ') + (r.kiek > r.vietos.length ? ' ir kitos.' : '.') + ' Tai apibrėžia, kaip sprendimas padarytas, o ne ką gausite.',
        recommendation: b === 'misrus'
          ? 'Jei tai būtina (sauga, suderinamumas, teisės aktas), palikite ir nurodykite priežastį. Jei nebūtina, vietoj to aprašykite rezultatą: ką objektas turi daryti ir kokia riba.'
          : 'Jei nebūtina, vietoj to aprašykite rezultatą: ką objektas turi daryti ir kokia riba. Jei būtina (sauga, suderinamumas, teisės aktas), pasirinkite mišrų būdą ir nurodykite priežastį.' });
    });
    if (!TIKRINIMAS.test(s)) out.push({ id: 'budas-tikrinimas', severity: 'major', title: 'Perkamas rezultatas, bet nenurodyta, kaip jis bus patikrintas', vietos: [],
      description: 'Tekste nerasta nei bandymo, nei matavimo, nei kito patikrinimo.',
      recommendation: 'Prie kiekvieno rezultato nurodykite, kaip ir kada jis bus patikrintas (pvz., bandymas prieš paleidžiant, matavimas kas mėnesį).' });
    return out;
  }

  /* ---------- Priminimai kitiems žingsniams ---------- */
  function priminimai(budas, o) {
    var b = yra(budas);
    o = o || {};
    if (!perkamasRezultatas(b)) return [];
    var out = [
      { id: 'konsultacija', kur: 'Rinkos konsultacija', t: 'Paklauskite, ar rezultatas pasiekiamas, kokiais būdais ir kaip jį patikrinti. Klausimai pasiūlomi skirtuke „Rinkos konsultacija“.' },
      { id: 'vertinimas', kur: 'Pasiūlymų vertinimas', t: o.tikKaina
        ? 'Pasirinkta mažiausia kaina: už geresnį rezultatą papildomų balų nebus, pakaks pasiekti ribą. Jei geresnis rezultatas vertas daugiau, rinkitės ekonominį naudingumą.'
        : 'Jei geresnis už ribą rezultatas jums vertas daugiau, vertinkite ne tik kainą.', ispejimas: !!o.tikKaina },
      { id: 'atitiktis', kur: 'Pasiūlymų nagrinėjimas', t: 'Tiekėjas gali siūlyti savo sprendimą. Pasiūlymo, kuris atitinka standartą ir įrodo, kad pasieks rezultatą, atmesti negalima' + (o.cit ? ' (' + o.cit + ')' : '') + '.' },
      { id: 'sutartis', kur: 'Sutartis', t: 'Mokėjimą susiekite su patikrintu rezultatu ir nurodykite, kas bus, jei riba nepasiekta. Patikrinimo tvarka rašoma sutartyje, ne TS.' }
    ];
    return out;
  }
  /* Rinkos konsultacijos klausimai, kai perkamas rezultatas: { tema, klausimas, pagrindas } */
  function konsultacijosKlausimai(spec) {
    var b = yra(spec && spec.budas);
    if (!perkamasRezultatas(b)) return [];
    var rz = rezultatai(spec.rezultatai).filter(function (r) { return r.kas; });
    var out = [
      { tema: 'objektas', klausimas: 'Ar techninėje specifikacijoje nurodyti rezultatai pasiekiami? Jei ne, kurie ir kokia riba būtų reali?', pagrindas: 'perkamas rezultatas' },
      { tema: 'rinka', klausimas: 'Kokiais skirtingais būdais galėtumėte pasiekti nurodytus rezultatus? Kuris reikalavimas ribotų Jūsų pasirinkimą be pagrindo?', pagrindas: 'sprendimą siūlo tiekėjas' },
      { tema: 'objektas', klausimas: 'Kaip siūlytumėte patikrinti, kad rezultatai pasiekti (bandymas, matavimas, trukmė)?', pagrindas: 'rezultatas turi būti patikrinamas' }
    ];
    rz.filter(function (r) { return !r.riba; }).slice(0, 5).forEach(function (r) {
      out.push({ tema: 'objektas', klausimas: 'Rezultatas „' + beTasko(r.kas).slice(0, 200) + '“: koks rodiklis ir kokia riba rinkoje įprasti?', pagrindas: 'riba dar neįrašyta', cit: r.kas.slice(0, 160) });
    });
    if (b === 'misrus') out.push({ tema: 'rinka', klausimas: 'Ar kuris nors iš būtinų techninių reikalavimų ribotų Jūsų sprendimą? Kaip jį būtų galima pakeisti nesumažinant saugos ir suderinamumo?', pagrindas: 'mišrus būdas: dalis parametrų nurodyta tiksliai' });
    return out;
  }

  global.GP_TS_BUDAS = { BUDAI: BUDAI, EILE: EILE, yra: yra, perkamasRezultatas: perkamasRezultatas, KLAUSIMAI: KLAUSIMAI, siulyk: siulyk, PRIEZASTYS: PRIEZASTYS,
    rezultatai: rezultatai, butini: butini, eilutesPastabos: eilutesPastabos, butinoPastabos: butinoPastabos, SKYRIAI: SKYRIAI, skyriai: skyriai, iterpk: iterpk,
    atitiktis: atitiktis, neirasyta: neirasyta, duomenysDi: duomenysDi, sprendimai: sprendimai, patikra: patikra, priminimai: priminimai,
    konsultacijosKlausimai: konsultacijosKlausimai };
})(typeof window !== 'undefined' ? window : this);
