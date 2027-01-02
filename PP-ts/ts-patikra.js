/* Parengtos TS patikra ir atitikties lentelė (2026-12-22, peržiūra naujo naudotojo akimis).
   Gryna logika be DI ir be DOM:
   - atitiktis(skyriai)            - atitikties lentelės eilutės iš TS punktų (ne iš DI), todėl visada sutampa su tekstu;
   - faktai(meta, skyriai)         - ar tai, ką naudotojas įrašė (terminas, kiekis, konkretūs reikalavimai), yra TS tekste;
   - pridetos(skyriai, saltinis)   - DI skyriuose esančios reikšmės su matavimo vienetu, kurių naudotojas nenurodė;
   - aktai(skyriai, saltinis)      - DI skyriuose paminėti teisės aktai ir standartai, kurių naudotojas nenurodė;
   - skirtumai(senas, naujas)      - kas pakeista 1 žingsnyje po TS parengimo;
   - kitaKalba(tekstas), kiekis(meta), duomenysDi(meta), beRezultatuTeisiu(skyriai, meta), kamienai(...), panasumas(...).
   Įrankis nesprendžia, ar aktas galioja ir ar reikšmė tinkama: parodo, ką pasitikrinti. */
(function (global) {
  'use strict';

  var tx = function (x) { return String(x == null ? '' : x); };
  var viena = function (x) { return tx(x).replace(/\s+/g, ' ').trim(); };
  var beMd = function (x) { return tx(x).replace(/\*\*|__/g, '').replace(/^\s*#{1,6}\s+/gm, ''); };
  var geri = function (s) { return (s || []).filter(function (x) { return x && !x._failed && tx(x.content).trim(); }); };
  // DI parengtas (ar DI pataisytas) skyrius, kurio žmogus dar nepatvirtino: be žmogaus įrašytų eilučių ir taisyklių skyrių
  var diSkyrius = function (s) { return !s._saltinis && s._status !== 'human-approved'; };
  // Žmogaus pataisytame skyriuje - tik tai, kas buvo ir DI tekste (_diTekstas)
  var diIrase = function (s, x) { return s._diTekstas == null || viena(s._diTekstas).indexOf(viena(x)) >= 0; };

  /* ---------- TS punktai ---------- */
  var PUNKTAS = /^\s*(?:#{1,6}\s+)?(?:[-*+]\s+)?(?:\*\*|__)?(\d{1,3}(?:\.\d{1,3})+)\.?(?:\*\*|__)?(?=\s|$|[):])\s*/;
  function punktai(turinys) {
    var out = [], dab = null;
    tx(turinys).split('\n').forEach(function (l) {
      var m = PUNKTAS.exec(l);
      if (m) { dab = { ref: m[1], eil: [l.slice(m[0].length)] }; out.push(dab); return; }
      if (dab && !/^\s*#{1,6}\s/.test(l)) dab.eil.push(l);
    });
    return out.map(function (p) {
      var pirma = viena(beMd(p.eil[0])), kitos = p.eil.slice(1).map(function (x) { return viena(beMd(x)); }).filter(Boolean);
      return { ref: p.ref, pirma: pirma, kitos: kitos };
    });
  }
  // Punkto pavadinimas („6.2. Bendra darbų trukmė“): trumpa eilutė be sakinio pabaigos ir be reikalavimo žodžių, o tekstas - po ja
  var REIKALAVIMAS = /(^|[^\p{L}])(tur(?:i|ės|ėtų)|privalo\p{L}*|būtina\p{L}*|draudžiam\p{L}*|leidžiam\p{L}*|leistin\p{L}*|užtikrin\p{L}*|ne\s+(?:mažiau|daugiau|mažesn\p{L}*|didesn\p{L}*|trumpesn\p{L}*|ilgesn\p{L}*|vėliau|rečiau|dažniau|žemesn\p{L}*|aukštesn\p{L}*)|atitink\p{L}*|be\s+matom\p{L}*|(?:tiekėj|teikėj|rangov)(?:as|ai))(?!\p{L})|\d/iu;
  function pavadinimas(p) { return p.kitos.length > 0 && p.pirma.length <= 90 && !/[.;:!?]$/.test(p.pirma); }
  // Skyriai, kurie aprašo dokumentą, o ne reikalavimą pasiūlymui
  var BENDRASIS = /^\s*(?:bendr\p{L}*\s+(?:nuostat|informacij)|sąvok|terminij|teisinis\s+pagrind)/iu;
  // Objekto aprašyme - tik punktai su reikalavimu; kituose skyriuose - visi (dokumentų sąrašo punktas „turi“ neturi, 2026-12-22 su tikru DI tekstu)
  var APRASYMAS = /aprašym/iu;
  // Pirkimo vykdytojo pareiga - ne tiekėjo reikalavimas
  var PIRKEJO = /^(?:perkan\p{L}+\s+(?:subjekt|organizacij)\p{L}*|pirkimo\s+vykdytoj\p{L}*|užsakov\p{L}*|pirkėj\p{L}*|litgrid(?:\s+ab)?|(?:ab\s+)?[„"]?amber\s+grid[“"]?|(?:uab\s+)?epso-g|(?:uab\s+)?energy\s+cells)\s+(?!.{0,80}tiekėj\p{L}*\s+(?:turi|privalo))/iu;
  var KATEGORIJOS = [
    ['warranty', /garantij|garantin/iu], ['security', /saugum/iu], ['delivery', /termin|pristat|viet[ao]s?(?!\p{L})|teikimo\s+sąlyg/iu], ['quality', /kokyb|bandym|sertifikat/iu]
  ];
  var KATEGORIJU_PAV = { technical: 'Techninis', quality: 'Kokybė', delivery: 'Terminas ir vieta', warranty: 'Garantija', security: 'Saugumas', other: 'Kita' };
  function kategorija(pav) {
    for (var i = 0; i < KATEGORIJOS.length; i++) if (KATEGORIJOS[i][1].test(tx(pav))) return KATEGORIJOS[i][0];
    return 'technical';
  }
  // Naudotojo rezultatų ir būtinų reikalavimų punktai: lentelėje - pats reikalavimas ir riba, be patikrinimo ir priežasties
  function zmogausEilute(t) {
    t = t.replace(/\.\s+(?:Kaip tikrinama|Kodėl būtina):[\s\S]*$/, '').replace(/\.\s+Rodiklis ir riba:\s*/, ': ');
    return t.replace(/:\s*\[įrašyti ribą\]\s*$/i, '').replace(/[.\s]+$/, '');
  }
  function atitiktis(skyriai) {
    var out = [];
    geri(skyriai).forEach(function (s) {
      if (s._saltinis === 'taisykles' || BENDRASIS.test(tx(s.title))) return;
      var sar = punktai(s.content), kat = kategorija(s.title);
      sar.forEach(function (p, i) {
        if (s._budas) { if (i) out.push({ ref: p.ref, requirement: zmogausEilute([p.pirma].concat(p.kitos).join(' ')), category: 'technical' }); return; }
        var pav = pavadinimas(p), turiVaiku = sar.some(function (q) { return q.ref.indexOf(p.ref + '.') === 0; });
        if (turiVaiku && !p.kitos.length) return;   // tik antraštė poskyriui
        var t = (pav ? p.kitos : [p.pirma].concat(p.kitos)).map(function (x) { return x.replace(/^[-*•]\s+/, ''); }).join(' ').trim();
        if (!t || PIRKEJO.test(t) || (APRASYMAS.test(tx(s.title)) && !REIKALAVIMAS.test(t))) return;
        out.push({ ref: p.ref, requirement: t, category: kat });
      });
    });
    return out;
  }

  /* ---------- Reikšmės su matavimo vienetu ---------- */
  var VNT = [
    ['m/s', 'm\\/s'], ['km/h', 'km\\/(?:h|val\\.)'],
    ['mėn', 'mėn(?:\\.|es\\p{L}*)?'], ['dd', 'd\\.\\s?d\\.|darbo\\s+dien\\p{L}*'], ['kd', 'k(?:al)?\\.\\s?d\\.|kalendorin\\p{L}*\\s+dien\\p{L}*'], ['d', 'dien\\p{L}*|d\\.|par(?:a|os|ų|as|oms)'],
    ['met', 'met(?:ai|ų|us|ams|ais|uose)|m\\.(?!\\s*\\d)'], ['val', 'val\\.|valand\\p{L}*'], ['min', 'min\\.|minu[tč]\\p{L}*'], ['s', 'sek\\.|sekund\\p{L}*'],
    ['kV', 'kV'], ['V', 'V'], ['kA', 'kA'], ['mA', 'mA'], ['A', 'A'], ['kVA', 'kVA'], ['MVA', 'MVA'], ['VA', 'VA'], ['kW', 'kW'], ['MW', 'MW'], ['W', 'W'], ['kWh', 'kWh'], ['Hz', 'Hz'], ['kHz', 'kHz'],
    ['°C', '°\\s?C'], ['%', '%|proc\\.|procent\\p{L}*'], ['pC', 'pC'], ['dB', 'dB'], ['bar', 'bar'], ['MPa', 'MPa'], ['kPa', 'kPa'], ['Pa', 'Pa'], ['kN', 'kN'], ['N', 'N'], ['Ω', '(?:M|k)?Ω'], ['lx', 'lx'],
    ['mm2', 'mm(?:2|²)'], ['mm', 'mm'], ['cm', 'cm'], ['km', 'km'], ['m2', 'm(?:2|²)|kv\\.\\s?m'], ['m3', 'm(?:3|³)'], ['m', 'm'], ['kg', 'kg'], ['t', 't'], ['g', 'g'],
    ['vnt', 'vnt\\.?|vienet\\p{L}*'], ['kompl', 'kompl\\.?|komplekt\\p{L}*'], ['kart', 'kart\\p{L}*'], ['klasė', 'klas\\p{L}*']
  ];
  var VNT_RE = VNT.map(function (x) { return '(' + x[1] + ')'; }).join('|');
  var SK = '\\d+(?:[ \\u00a0\\u202f]\\d{3})*(?:[.,]\\d+)?';
  // Skaičius (gali būti intervalas ar skliaustuose žodžiais), po jo - vienetas; IP laipsnis ir „klasė 0,2“ - atskirai
  function reReiksme() { return new RegExp('(^|[^\\p{L}\\p{N}.,/-])([-+±]?\\s?' + SK + ')(?:\\s*(?:-|–|iki)\\s*([-+]?\\s?' + SK + '))?(?:\\s*\\([^()\\n]{2,60}\\))?\\s*(?:' + VNT_RE + ')(?![\\p{L}\\p{N}])', 'gu'); }
  var KLASE = /(klas\p{L}*[^.;\d\n]{0,40}?[\s*]+)(\d{1,2}(?:[.,]\d+)?(?:S|P|PR)?)(?![\p{L}\p{N}]|[.,]\d)/giu, IP = /(^|[^\p{L}\p{N}])(IP\s?\d{2}[A-Z]?)(?![\p{L}\p{N}])/gu;
  function skaicius(x) {
    if (x == null) return null;
    var n = parseFloat(tx(x).replace(/[±+\s\u00a0\u202f]/g, '').replace(',', '.'));
    return isFinite(n) ? Math.abs(n) : null;
  }
  function reiksmes(tekstas) {
    var t = tx(tekstas), out = [], m, re = reReiksme();
    while ((m = re.exec(t))) {
      var kuris = -1;
      for (var i = 0; i < VNT.length; i++) if (m[4 + i] != null) { kuris = i; break; }
      out.push({ tekstas: m[0].slice(m[1].length), pradzia: m.index + m[1].length, vnt: VNT[kuris][0], sk: [skaicius(m[2]), skaicius(m[3])].filter(function (x) { return x != null; }) });
      if (m.index === re.lastIndex) re.lastIndex++;
    }
    KLASE.lastIndex = 0; IP.lastIndex = 0;
    while ((m = KLASE.exec(t))) out.push({ tekstas: /^klas\p{L}*\s+$/iu.test(m[1]) ? m[0] : m[2], pradzia: /^klas\p{L}*\s+$/iu.test(m[1]) ? m.index : m.index + m[1].length, vnt: 'klasė', sk: [skaicius(m[2])] });
    while ((m = IP.exec(t))) out.push({ tekstas: m[2], pradzia: m.index + m[1].length, vnt: 'IP', sk: [skaicius(m[2].replace(/\D/g, ''))] });
    return out.sort(function (a, b) { return a.pradzia - b.pradzia; });
  }
  var visiSkaiciai = function (t) { return (tx(t).match(new RegExp(SK, 'g')) || []).map(skaicius); };

  /* Ką naudotojas pats nurodė: pirkimo duomenys, atsakymai, rezultatų ir būtinų reikalavimų eilutės, įklijuoti analogai */
  function saltinis(meta, atsakymai, nuorodos) {
    meta = meta || {};
    var sp = meta.spec || {};
    return [meta.title, meta.cpv, meta.purpose, meta.quantity, meta.unit, meta.duration ? meta.duration + ' mėn.' : '', meta.deadline, meta.location, meta.special, meta.patikslinimas]
      .concat((atsakymai || []).map(function (a) { return a && a.answer; }), (sp.rezultatai || []).map(function (r) { return [r.kas, r.riba, r.kaip, r.kada].join(' '); }),
        (sp.butini || []).map(function (r) { return r.kas; }), (nuorodos || []).map(function (r) { return r && r.text; })).filter(Boolean).join('\n');
  }
  function eilute(turinys, pradzia) {
    var t = tx(turinys), a = t.lastIndexOf('\n', pradzia - 1) + 1, b = t.indexOf('\n', pradzia);
    return viena(beMd(t.slice(a, b < 0 ? t.length : b)));
  }
  // Punktas, kuriame yra vieta (pagal artimiausią punkto numerį aukščiau)
  function vieta(s, pradzia) {
    var ref = tx(s.number);
    tx(s.content).slice(0, pradzia + 1).split('\n').concat([]).forEach(function (l) { var m = PUNKTAS.exec(l + ' '); if (m) ref = m[1]; });
    var pilna = tx(s.content), a = pilna.lastIndexOf('\n', pradzia - 1) + 1, m2 = PUNKTAS.exec(pilna.slice(a, a + 40));
    return m2 ? m2[1] : ref;
  }
  function pridetos(skyriai, salt) {
    var zinomi = visiSkaiciai(salt), out = [];
    geri(skyriai).filter(diSkyrius).forEach(function (s) {
      reiksmes(s.content).forEach(function (r) {
        if (/\[įrašyti[^\]\n]*$/iu.test(tx(s.content).slice(0, r.pradzia))) return;   // pavyzdys neįrašytoje vietoje
        if (!diIrase(s, r.tekstas) || r.sk.every(function (n) { return zinomi.indexOf(n) >= 0; })) return;
        out.push({ skyrius: tx(s.number), punktas: vieta(s, r.pradzia), tekstas: viena(r.tekstas), sakinys: eilute(s.content, r.pradzia) });
      });
    });
    return out;
  }

  /* ---------- Naudotojo įrašyti faktai TS tekste ---------- */
  var LAIKO = { 'mėn': 1, dd: 1, kd: 1, d: 1, met: 1, val: 1 };
  var TERMINO = /termin|užbaig|pabaig|atlik|pristat|patei[kp]|įvykd|per\s/iu;
  var tasPats = function (a, b) { return a.vnt === b.vnt && a.sk.length && a.sk.every(function (n, i) { return b.sk.indexOf(n) >= 0; }); };
  function yraTekste(r, tekstas) {
    return reiksmes(tekstas).some(function (x) { return tasPats(r, x) || (r.vnt === 'met' && x.vnt === 'mėn' && x.sk.indexOf(r.sk[0] * 12) >= 0) || (r.vnt === 'mėn' && x.vnt === 'met' && x.sk.indexOf(r.sk[0] / 12) >= 0); });
  }
  function faktai(meta, skyriai) {
    meta = meta || {};
    var sk = geri(skyriai), visas = sk.map(function (s) { return s.content; }).join('\n'), out = [];
    if (!visas) return out;
    var term = reiksmes(meta.deadline).filter(function (r) { return LAIKO[r.vnt]; });
    var datos = tx(meta.deadline).match(/\d{4}-\d{2}-\d{2}/g) || [];
    var truksta = term.some(function (r) { return !yraTekste(r, visas); }) || datos.some(function (d) { return visas.indexOf(d) < 0; });
    if (truksta) {
      // Kur vietoj termino įrašyta sutarties trukmė ar kitas terminas - rodoma vieta
      var kur = null;
      sk.filter(function (s) { return kategorija(s.title) === 'delivery'; }).concat(sk).some(function (s) {
        return reiksmes(s.content).some(function (r) {
          var e = eilute(s.content, r.pradzia);
          if (!LAIKO[r.vnt] || !TERMINO.test(e) || (meta.duration && !(r.vnt === 'mėn' && r.sk.indexOf(Number(meta.duration)) >= 0))) return false;
          kur = { punktas: vieta(s, r.pradzia), sakinys: e, reiksme: viena(r.tekstas) }; return true;
        });
      });
      out.push({ laukas: 'terminas', tekstas: 'Įrašėte terminą „' + viena(meta.deadline) + '“, o TS tekste jo nėra.' + (kur ? ' ' + kur.punktas + ' p. nurodyta „' + kur.reiksme + '“' + (meta.duration && kur.reiksme.indexOf(tx(meta.duration)) === 0 ? ' - tai sutarties trukmė' : '') + '.' : ''),
        punktas: kur ? kur.punktas : '', citata: kur ? kur.sakinys : '' });
    }
    var kiek = visiSkaiciai(meta.quantity).filter(function (n) { return n != null; }), yra = visiSkaiciai(visas);
    if (kiek.length && kiek.some(function (n) { return yra.indexOf(n) < 0; })) out.push({ laukas: 'kiekis', tekstas: 'Įrašėte kiekį „' + kiekis(meta) + '“, o TS tekste jo nėra.', punktas: '', citata: '' });
    reiksmes(meta.special).filter(function (r) { return !yraTekste(r, visas); }).forEach(function (r) {
      out.push({ laukas: 'reikalavimai', tekstas: 'Tarp reikalavimų įrašėte „' + viena(r.tekstas) + '“, o TS tekste to nėra.', punktas: '', citata: '' });
    });
    return out;
  }

  /* ---------- Teisės aktai ir standartai ---------- */
  var AKTAI = [
    /(?:LST\s+)?(?:EN|IEC|ISO|IEEE|CISPR|HD|DIN)(?:[\s/]+(?:EN|IEC|ISO|IEEE|TS|TR))*[\s-]+\d{2,6}(?:[-.]\d{1,3})*(?::\d{4})?/g,
    /\d{4}\/\d{1,4}\/(?:ES|EB|EEB|EU|EC)(?!\p{L})/gu,
    /(?:\((?:ES|EB|EU)\)\s*)(?:Nr\.\s*)?\d{1,4}\/\d{2,4}/g,
    /(?:Lietuvos\s+Respublikos\s+|LR\s+)(?:\p{L}+,?\s+){1,8}?įstatym\p{L}*/gu,
    /(?:\p{Lu}\p{L}+\s+)(?:\p{L}+\s+){0,7}?(?:taisykl|aprašo?|reglament)(?:\p{L}*)\s*,?\s*patvirtint\p{L}*/gu
  ];
  var aktoRaktas = function (x) { return viena(x).toLowerCase().replace(/[^\p{L}\p{N}/.-]+/gu, ''); };
  function aktuVietos(tekstas) {
    var out = [];
    AKTAI.forEach(function (re) {
      var m; re.lastIndex = 0;
      while ((m = re.exec(tx(tekstas)))) { out.push({ tekstas: m[0], pradzia: m.index }); if (m.index === re.lastIndex) re.lastIndex++; }
    });
    return out;
  }
  // Pirkimų įstatymai ir direktyvos skirti pirkimo vykdytojui - prekė ar paslauga jų „atitikti“ negali
  var PIRKIMU_TEISE = /viešųjų\s+pirkimų\s+įstatym|pirkimų,?\s+atliekamų\s+vandentvark|2014\/2[45]\/(?:ES|EU)/iu;
  var pirkimuTeise = function (t) { return PIRKIMU_TEISE.test(tx(t)); };
  // Žemosios įtampos direktyvos 2014/35/ES 1 str.: 50-1 000 V kintamosios ir 75-1 500 V nuolatinės srovės (patikrinta 2026-12-22)
  var ZEMOSIOS = /2014\/35\/(?:ES|EU)/, ZEMOSIOS_V = 1500;
  function aktai(skyriai, salt) {
    var s0 = aktoRaktas(salt), maks = Math.max.apply(null, [0].concat(reiksmes(salt).map(function (r) { return r.vnt === 'kV' ? Math.max.apply(null, r.sk) * 1000 : r.vnt === 'V' ? Math.max.apply(null, r.sk) : 0; })));
    var out = [], buvo = {};
    geri(skyriai).filter(diSkyrius).forEach(function (s) {
      aktuVietos(s.content).forEach(function (a) {
        var k = aktoRaktas(a.tekstas);
        if (s0.indexOf(k) >= 0 || !diIrase(s, a.tekstas)) return;
        if (buvo[k]) { var v = vieta(s, a.pradzia); if (buvo[k].punktai.indexOf(v) < 0) buvo[k].punktai.push(v); return; }
        buvo[k] = { tekstas: viena(a.tekstas), punktai: [vieta(s, a.pradzia)], pastaba: ZEMOSIOS.test(a.tekstas) && maks > ZEMOSIOS_V
          ? 'ši direktyva taikoma įrangai iki 1 000 V kintamosios ar 1 500 V nuolatinės srovės, o jūsų pirkime nurodyta aukštesnė įtampa'
          : pirkimuTeise(a.tekstas) ? 'šis aktas skirtas pirkimo vykdytojui - prekė, paslauga ar darbai jo „atitikti“ negali' : '' };
        out.push(buvo[k]);
      });
    });
    return out;
  }

  /* ---------- Kita ---------- */
  var KITA_KALBA = /(^|[^\p{L}])((?:rusų|baltarusių|kinų)(?:\s+(?:ar(?:ba)?|ir)\s+\p{L}+)?\s+kalb\p{L}*|(?:lietuvių|anglų)\s+(?:ar(?:ba)?|ir)\s+(?:rusų|baltarusių|kinų)\s+kalb\p{L}*)/giu;
  function kitaKalba(tekstas) {
    var out = [], m; KITA_KALBA.lastIndex = 0;
    while ((m = KITA_KALBA.exec(tx(tekstas)))) out.push({ tekstas: m[2], pradzia: m.index + m[1].length, sakinys: eilute(tekstas, m.index + m[1].length) });
    return out;
  }
  // „12 vnt.“ ir vienetas „vnt.“ - vieną kartą
  function kiekis(meta) {
    var k = viena(meta && meta.quantity), v = viena(meta && meta.unit), be = function (x) { return x.toLowerCase().replace(/[.\s]/g, ''); };
    if (!v || !k) return k || '';
    return new RegExp('(^|[\\d\\s])' + be(v).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i').test(k.toLowerCase().replace(/\./g, '').trim()) ? k : k + ' ' + v;
  }
  /* Duomenys TS struktūrai, skyriams ir rinkos vertinimui: šie serverio šablonai termino ir paskirties laukų neturi, todėl DI terminą
     pakeisdavo sutarties trukme (2026-12-22). Naudotojo duomenys pridedami prie jo reikalavimų - tik duomenys, be nurodymų. */
  function duomenysDi(meta, tikPatikslinimas) {
    meta = meta || {};
    var pat = viena(meta.patikslinimas) && 'Pirkimo objekto patikslinimas: ' + viena(meta.patikslinimas);
    var out = Object.assign({}, meta); delete out.patikslinimas;
    if (tikPatikslinimas) { out.special = [pat, tx(meta.special).trim()].filter(Boolean).join('\n'); return out; }
    var p = [pat, viena(meta.deadline) && 'Pristatymo / atlikimo terminas: ' + viena(meta.deadline) + (meta.duration ? ' (sutarties trukmė - ' + meta.duration + ' mėn. - yra kitas dydis)' : ''),
      viena(meta.purpose) && 'Pirkimo paskirtis: ' + viena(meta.purpose), tx(meta.special).trim()].filter(Boolean);
    out.special = p.join('\n');
    return out;
  }
  var LAUKAI = [['title', 'pavadinimas'], ['type', 'objekto tipas'], ['cpv', 'BVPŽ kodas'], ['purpose', 'paskirtis'], ['quantity', 'kiekis'], ['unit', 'matavimo vienetas'],
    ['duration', 'sutarties trukmė'], ['deadline', 'terminas'], ['location', 'vieta'], ['special', 'reikalavimai'], ['patikslinimas', 'objekto patikslinimas'], ['spec', 'specifikacijos būdas ar jo eilutės']];
  function skirtumai(senas, naujas) {
    if (!senas || !naujas) return [];
    var v = function (o, k) { var x = o[k]; return x == null ? '' : typeof x === 'object' ? JSON.stringify(x) : tx(x).trim(); };
    return LAUKAI.filter(function (l) { return v(senas, l[0]) !== v(naujas, l[0]); }).map(function (l) {
      return { laukas: l[0], pav: l[1], buvo: l[0] === 'spec' || l[0] === 'type' ? '' : v(senas, l[0]), yra: l[0] === 'spec' || l[0] === 'type' ? '' : v(naujas, l[0]) };
    });
  }
  /* Paslaugoms, kurios nepalieka perduodamo rezultato (valymas, apsauga, vežimas, maitinimas, atliekos), skyrius apie rezultatų naudojimo teises
     beprasmis (DI rašė „teises į švaros būklę“). Garantijos skyrius lieka visada. */
  var BE_REZULTATO_BVPZ = /^(55|60|63|64|909|905|906|7971|983)/, BE_REZULTATO_PAV = /(^|[^\p{L}])(valym|valyti|apsaugos\s+paslaug|pervežim|vežim|maitinim|atliekų\s+(?:išvež|tvarkym)|skalbim)/iu;
  function beRezultatuTeisiu(skyriai, meta) {
    meta = meta || {};
    if (meta.type !== 'services' || !(BE_REZULTATO_BVPZ.test(tx(meta.cpv).replace(/\D/g, '')) || BE_REZULTATO_PAV.test(tx(meta.title)))) return skyriai;
    return (skyriai || []).filter(function (s) { var t = tx(s && s.title); return !(/rezultat\p{L}*\s+(?:naudojim|perdavim)|teis\p{L}*\s+į\s/iu.test(t) && !/garantij/iu.test(t)); })
      .map(function (s, i) { return Object.assign({}, s, { number: String(i + 1) }); });
  }

  /* ---------- Panašių sutarčių paieška: serveris ieško žodžio dalies, todėl siunčiami kamienai be galūnių ---------- */
  var BENDRI = /^(?:pirkim|paslaug|darb|prek|tiekim|teikim|įsigij|atnaujinim|įrengim|atlikim|vykdym|ab$|uab|litgrid|epso|amber|energy|cells|viešoj|viešas|konkurs|reikm|poreiki|pagal|kitos|kitų|skirt|naujo|naujų|esamo|esamų|bei$|arba$|iki$|nuo$|dėl$|prie$|reikaling)/iu;
  function kamienas(z) {
    var t = z.toLowerCase();
    var be = t.replace(/(?:iuose|uosiuose|iosiose|iausių|iųjų|ųjų|osios|iniai|inių|inės|inis|inio|inį|imas|imo|imą|imai|imų|uose|ose|ėse|yse|iai|iams|ams|oms|ėms|ais|iais|omis|ėmis|ius|ių|ios|ies|ai|ui|os|ės|is|io|ys|us|as|ų|ą|ę|į|a|ė|e|i|o|u|y|s)$/u, '');
    be = be.length >= 4 ? be : t.slice(0, Math.max(4, Math.min(t.length, 5)));
    return be.replace(/(?:č|dž)$/u, '');
  }
  function kamienai(tekstas) {
    var out = [];
    (tx(tekstas).match(/\p{L}{4,}/gu) || []).forEach(function (z) { if (BENDRI.test(z)) return; var k = kamienas(z); if (k.length >= 4 && out.indexOf(k) < 0) out.push(k); });
    return out;
  }
  // Kiek pirkimo pavadinimo žodžių yra sutarties pavadinime (0..1)
  function panasumas(pavadinimas, kam) {
    if (!kam.length) return 0;
    var t = tx(pavadinimas).toLowerCase();
    return kam.filter(function (k) { return new RegExp('(^|[^\\p{L}])' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'u').test(t); }).length / kam.length;
  }

  /* DI papildomai siūlomi BVPŽ kodai (2026-12-23, bandymas su tikru DI: 31171000-5 pavadintas „Srovės transformatoriai“, nors žodyne tai skystiniai
     dielektriniai transformatoriai). Pavadinimas - tik iš žodyno; kodai - GP_CPV_DATA.codes, neįkeltas žodynas - null. */
  function bvpz(irasas, kodai) {
    var m = /(\d{8})(?:-(\d))?/.exec(tx(irasas));
    if (!m) return { kodas: viena(irasas), pastaba: 'BVPŽ kodo nėra' };
    if (!kodai) return { kodas: m[0], pastaba: 'pavadinimas nepatikrintas' };
    var c = kodai.find(function (x) { return tx(x[0]).slice(0, 8) === m[1]; });
    return !c ? { kodas: m[0], pastaba: 'tokio kodo BVPŽ žodyne nėra' } : { kodas: tx(c[0]), pav: tx(c[1]), pastaba: '' };
  }
  /* DI kartais vieno žodžio viduryje įrašo kirilicos raides (2026-12-23, „metrologiniai“ su kirilicos „олог“): žodyje, kuriame yra ir lotyniškų
     raidžių, jos pakeičiamos atitinkamomis lotyniškomis. Ištisai kirilica parašyti žodžiai nekeičiami. */
  var KIRILICA = { 'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'д': 'd', 'е': 'e', 'ж': 'ž', 'з': 'z', 'и': 'i', 'й': 'j', 'к': 'k', 'л': 'l', 'м': 'm', 'н': 'n', 'о': 'o', 'п': 'p', 'р': 'r', 'с': 's', 'т': 't', 'у': 'u', 'ф': 'f', 'х': 'ch', 'ц': 'c', 'ч': 'č', 'ш': 'š', 'ы': 'y', 'э': 'e', 'і': 'i' };
  function lotyniskai(tekstas) {
    return tx(tekstas).replace(/\p{L}+/gu, function (z) {
      if (!/\p{Script=Cyrillic}/u.test(z) || !/\p{Script=Latin}/u.test(z)) return z;
      return z.replace(/\p{Script=Cyrillic}/gu, function (r) { var m = KIRILICA[r.toLowerCase()]; return !m ? r : r === r.toLowerCase() ? m : m.charAt(0).toUpperCase() + m.slice(1); });
    });
  }

  // Lentelė visai TS: eilutės iš punktų ir žaliojo pirkimo vedlio eilutės (jas tvarko pats vedlys)
  function lentele(ts) { return atitiktis(ts.sections).concat((ts.complianceTable || []).filter(function (x) { return x._zaliasis; })); }
  // Ar sutartis panaši bent į vieną frazę: ne mažiau kaip pusė jos žodžių ir bent du (vieno žodžio frazė - tik kai tai pats pavadinimas)
  function tinka(pavadinimas, frazes) {
    return (frazes || []).reduce(function (m, f, i) {
      var k = kamienai(f); if (!k.length || (k.length < 2 && i)) return m;
      var p = panasumas(pavadinimas, k);
      return p >= 0.5 && Math.round(p * k.length) >= Math.min(2, k.length) ? Math.max(m, p) : m;
    }, 0);
  }
  /* Taisyklių patikros išimtys: žodis yra techninė ar įprasta sąvoka, ne vertinimas (2026-12-22, trys parengtos TS: 11 pastabų, beveik visos klaidingos) */
  function neVertinimas(zodis, pries, po) {
    // 2027-01-02, 11 paskelbtų TS: kiti žodžiai su ta pačia šaknimi, su kuo derinama, kuo pagrįsta
    if (/^ger/iu.test(zodis)) return !/^ger(?:as|a|i|os|ą|o|ų|us|ais|iems|oms|omis|am|ame|oje|uose|ose|ai|esn\p{L}*|iaus\p{L}*)$/iu.test(zodis);   // „gerbūvis“, „gerinimas“, „gerąja praktika“
    if (/^aiškin/iu.test(zodis)) return true;   // „aiškinamasis raštas“
    if (/^efektyvum/iu.test(zodis) && /energij\p{L}*\s+(?:\p{L}+\s+)?$/iu.test(pries)) return true;   // „energijos vartojimo efektyvumas“ - sąvoka
    if (/^tinkam/iu.test(zodis) && (/^\s+(?:finansuoti\s+)?išlaid/iu.test(po) || (/ai$/iu.test(zodis) ? /^\s+(?:pateik|užpildy|pasirašy|įformin|atlikt)\p{L}*/iu : /^\s+(?:\p{L}+(?:am|ai)\s+\p{L}+(?:ui|ai|ei)|\p{L}+(?:ams|oms|ėms|ims))(?!\p{L})/iu).test(po))) return true;   // „tinkami objektams“, „tinkamas paslėptam montavimui“
    if (/^tinkam/iu.test(zodis)) return /^\s+(?:(?!\p{L}+anti(?!\p{L}))\p{L}+ti|naudojim\p{L}*|eksploatacij\p{L}*|transportavim\p{L}*|išverst\p{L}*)(?!\p{L})/iu.test(po);
    if (/^aišk/iu.test(zodis)) return /^(?:\s+ir\s+\p{L}+)?\s+(?:pa(?:ž|ženk|rod)\p{L}*|matom\p{L}*|įskaitom\p{L}*|nurodyt\p{L}*|užraš\p{L}*|identifik\p{L}*)/iu.test(po);
    if (/^patikim/iu.test(zodis)) return /^\s+(?:\p{L}+\s+)?(?:izoliacij|kontakt|įžemin|jungt|sujungim)/iu.test(po) || /^\s+esant\s+[\p{L}]{1,4}\s*[=<>≤≥]/u.test(po);   // „patikimas esant U = 0,8·Uv“ - sąlyga išmatuojama
    if (/^pagrįst/iu.test(zodis)) return /(?:^|\s)\p{L}{2,}(?:omis|ėmis|imis)\s+$/iu.test(pries) || /(?:dokument|skaičiavim|bandym|matavim|duomen|protokol)\p{L}*\s+$/iu.test(pries);
    if (/^naujausi/iu.test(zodis)) return /^\s+(?:\p{L}+\s+){0,5}duomen/iu.test(po) || /^\s+(?:\p{L}+\s+)?(?:leidim|redakcij|versij|pakeitim)/iu.test(po);
    return false;
  }
  /* Gamintojo ar programos vardas, kuris nėra perkamo daikto reikalavimas (2027-01-02, paskelbta darbų TS): failo formatas („AutoCad formate (*.dwg)“)
     ir esama, pervežama ar užsakovo perduodama įranga („parvežtą RT-2 (gamintojas ABB)“). Kiti paminėjimai - kaip iki tol. */
  function neReikalavimas(pries, po) {
    return /^\s+(?:failo\s+|failų\s+)?format\p{L}*/iu.test(po) || /format\p{L}*\s*[:-]?\s*$/iu.test(pries) ||
      /(?:^|[^\p{L}])(?:esam|parvež|pervež|perduot|perduodam)\p{L}*\s+(?:[\p{L}\p{N}.-]+\s+){0,4}\(\s*gamintoj\p{L}*\s*[:-]?\s*$/iu.test(pries);
  }
  /* Atviras sąrašas („įskaitant, bet neapsiribojant“): tiekėjas nežino, ką dar turės atlikti už tą pačią kainą. Viena pastaba visai TS (2027-01-02). */
  function atvirasSarasas(t) {
    var re = /(^|[^\p{L}])((?:įskaitant\s*,?\s*(?:bet|tačiau)\s+|(?:bet|tačiau)\s+)?(?:tuo\s+)?neapsiribojant)(?!\p{L})/giu, v = [], m;
    while ((m = re.exec(t))) v.push({ pradzia: m.index + m[1].length, tekstas: m[2] });
    return v;
  }
  // „apie 63,5 kV“ - techninis dydis, ne perkamas kiekis
  function techninisDydis(po) { return /^(?:[.,]\d+)?\s*(?:kV|V|kA|mA|A|kVA|MVA|VA|kW|MW|W|Hz|°\s?C|%|mm|cm|dB|bar|MPa|kPa|Pa|kN|N|Ω)(?![\p{L}\p{N}])/u.test(po); }

  global.GP_TS_PATIKRA = { bvpz: bvpz, lotyniskai: lotyniskai, lentele: lentele, tinka: tinka, neVertinimas: neVertinimas, atvirasSarasas: atvirasSarasas, neReikalavimas: neReikalavimas, techninisDydis: techninisDydis, punktai: punktai, atitiktis: atitiktis, kategorija: kategorija, KATEGORIJOS: KATEGORIJU_PAV, reiksmes: reiksmes, saltinis: saltinis, pridetos: pridetos, faktai: faktai,
    aktai: aktai, aktuVietos: aktuVietos, pirkimuTeise: pirkimuTeise, kitaKalba: kitaKalba, kiekis: kiekis, duomenysDi: duomenysDi, skirtumai: skirtumai, beRezultatuTeisiu: beRezultatuTeisiu, kamienai: kamienai, panasumas: panasumas };
})(typeof window !== 'undefined' ? window : this);
