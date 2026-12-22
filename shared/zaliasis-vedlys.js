/* Žaliojo pirkimo vedlys (2026-12-21, žaliųjų reikalavimų įrankio 2 ir 3 etapai; window.GP_ZALIASIS): techninės specifikacijos įrankyje ir
   mažos vertės apklausoje. Kitiems įrankiams - iklotine(): ką kortelės sprendimas reiškia pirkimo sąlygoms, sutarčiai, kvalifikacijai, vertinimui.
   Klausimai, keliai ir kriterijai - iš variklio shared/zalieji.js (be DI, niekur nesiunčiama). Produktų grupę ir kelią įrankis tik siūlo,
   patvirtina žmogus: kol neatsakyta, į TS nieko nerašoma. Čia - vedlio langas, TS skyrius, atitikties lentelės eilutės, sutarčiai skirti
   reikalavimai ir sprendimas pirkimo kortelei (GP_KORTELE.irasykZaliaji). Teisės nuorodos - tik iš GP_TEISE (per variklį).
   Testai: PP-ts/testai.html (testaiZaliasis1221). */
(function (global) {
  'use strict';

  var Z = function () { return global.GP_ZALIEJI; }, D = function () { return global.GP_ZALIEJI_DUOMENYS; };
  var KILME = { bvpz: 'pagal BVPŽ kodą', bvpz_platus: 'pagal bendrą BVPŽ kodą', pavadinimas: 'pagal pavadinimą' };
  var SU_PAGRINDIMU = ['4.4.1', '4.4.2', '4.4.3'];
  var DALINIAI = ['4.2', '4.3', '4.4.4'];
  var KVIETIMO_ANTRASTE = 'Aplinkos apsaugos reikalavimai';
  var KURAS = { iranga: 'turima įranga tokio kuro ar degalų naudoti negali', rinka: 'tokio kuro ar degalų rinkoje nėra', kaina: 'pirkimas būtų ekonomiškai neracionalus' };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function t(x, max) { return String(x == null ? '' : x).replace(/\s+/g, ' ').trim().slice(0, max || 600); }
  function beTasko(x) { return t(x).replace(/[.;,\s]+$/, ''); }
  function did(x) { return x ? x.charAt(0).toUpperCase() + x.slice(1) : x; }
  function maz(x) { return x && !/^(?:\S*\p{Lu}\S*\p{Lu}|I\s)/u.test(x) ? x.charAt(0).toLowerCase() + x.slice(1) : x; }
  function cit(r, k) { return global.GP_TEISE.cit(r, null, k); }

  function tuscia() {
    return { sarase: '', rinkiniai: [], kelias: '', principai: [], kriterijai: '', zenklas: '', pagrindimas: '', isimtis: '', nepritaikoma: false, kuroPriezastis: '', dalis: '',
      energija: [], budas: '', tipas: '', sutarties: '', vadybaTs: false };
  }
  function eilutes(x) { return String(x || '').split('\n').map(function (y) { return t(y, 500); }).filter(Boolean).slice(0, 30); }
  function savi(A) { return eilutes(A.kriterijai); }                 // pirkėjo kriterijai pirkimo objektui - į TS
  function saviSutarciai(A) { return eilutes(A.sutarties); }         // vykdomi teikiant (pakavimo lapas, pristatymas) - į sutartį, ne į TS (2026-12-22)
  /* Kriterijų pavyzdžiai iš viešai paskelbtų prekių sutarčių: įrašomi tik paspaudus, principą žmogus pasirenka pats */
  var PAVYZDZIAI = [
    { tipai: ['prekes'], pav: 'pakavimo lapas', t: 'Tiekėjas kartu su prekėmis pateikia pakavimo lapą, kuriame nurodo pakuočių kategoriją, medžiagą, kiekį ir svorį, ar pakuotė vienkartinė ar daugkartinė ir ar ją galima perdirbti' },
    { tipai: ['prekes'], pav: 'pristatymas', t: 'Prekės pristatomos ne kelių eismo piko valandomis ir trumpiausiu galimu maršrutu' }
  ];
  // Aplinkos apsaugos vadybos sistemos reikalavimas ir įrodymai (4.3)
  function vadybosTekstas(r, darbai) {
    var vt = (darbai ? 'Darbai atliekami' : 'Paslaugos teikiamos') + ' taikant aplinkos apsaugos vadybos sistemą pagal LST EN ISO 14001, EMAS ar kitus Europos arba tarptautiniais standartais pagrįstus aplinkos apsaugos vadybos standartus';
    return { req: vt, t: vt + '.' + (r.lygiaverciai === 'priimami' ? ' Priimami ir lygiaverčiai įrodymai - taikomų priemonių aprašymas (' + cit('zal_lygiaverciai') + ').'
      : ' Lygiaverčiai įrodymai priimami, kai sertifikato laiku gauti negalima dėl nuo tiekėjo nepriklausančių objektyvių priežasčių.') };
  }
  function pradeta(A) { return JSON.stringify(A) !== JSON.stringify(tuscia()); }

  /* Pirkimo duomenys (K: pavadinimas, bvpz, tipas, budas, data) ir atsakymai (A) -> variklio rezultatas su papildomais trūkumais:
     be paties pirkėjo kriterijų ar pagrindimo kelias neužbaigtas. */
  function vertink(K, A) {
    var pg = t(A.pagrindimas, 1000);
    var r = Z().vertink({ pavadinimas: K.pavadinimas, bvpz: K.bvpz, tipas: A.tipas || K.tipas, budas: A.budas || K.budas, data: K.data, isimtis: A.isimtis,
      sarase: A.sarase, rinkiniai: A.sarase === 'taip' ? A.rinkiniai : [], kelias: A.kelias, principai: A.principai, nepritaikoma: A.sarase === 'taip' && A.nepritaikoma ? (pg || 'nurodyta') : '',
      kuroPriezastis: A.kuroPriezastis, dalisProc: DALINIAI.indexOf(A.kelias) >= 0 ? A.dalis : '' });
    var pap = [];
    if (r.busena !== 'netaikoma' && r.busena !== 'sena_redakcija') {
      if (r.kelias === '4.4.4' && !savi(A).length && !saviSutarciai(A).length) pap.push(['kriterijai', 'Bent vienas jūsų nustatytas kriterijus']);
      if ((A.sarase === 'taip' && A.nepritaikoma) && !pg) pap.push(['pagrindimas', 'Kodėl minimalūs kriterijai netinka']);
      else if (r.kelias && SU_PAGRINDIMU.indexOf(r.kelias) >= 0 && !pg) pap.push(['pagrindimas', 'Kodėl šis kelias tinka']);
      pap.forEach(function (x) { r.trukumai.push({ id: x[0], tekstas: { lt: x[1], en: x[1] } }); });
      if (pap.length && r.busena === 'parinkta') r.busena = 'neatsakyta';
    }
    return r;
  }
  function energijosPrekes(r, A) { return r.energija ? r.energija.prekes.filter(function (e) { return A.energija.indexOf(e.nr) >= 0; }) : []; }

  /* ---------- Reikalavimų tekstai ---------- */
  function kriterijausTekstas(k) {
    var s = beTasko(k.tekstas.lt) + '.';
    if (k.salyga) s += ' Taikoma' + (/^(kai|jei)/.test(k.salyga.lt) ? ', ' : ' ') + beTasko(k.salyga.lt) + '.';
    return s;
  }
  function suNuoroda(k) { return kriterijausTekstas(k) + ' ' + (k.zr ? 'Tikslus sąrašas ar ribos' : 'Pagrindas') + ' - ' + k.cit; }   // nuoroda baigiasi „p.“
  /* TS punktai: [{ t, req (atitikties lentelei), vaikai: [...] }]. Tik kai kelias užbaigtas; energijos reikalavimas - kai žmogus patvirtino prekes. */
  function punktai(r, A, K) {
    var out = [], tipas = A.tipas || K.tipas, darbai = tipas === 'darbai', paslaugos = tipas === 'paslaugos';
    if (r.busena === 'parinkta') {
      var kc = (r.keliai.filter(function (k) { return k.id === r.kelias; })[0] || {}).cit;
      if (r.kelias === '4.1') {
        var ts = r.kriterijai.filter(function (k) { return k.vieta === 'ts'; }), gr = [];
        ts.forEach(function (k) { if (gr.indexOf(k.rinkinys) < 0) gr.push(k.rinkinys); });
        if (ts.length) out.push({ t: 'Pirkimas vykdomas kaip žaliasis (' + kc + '). Pirkimo objektas turi atitikti šiuos minimalius aplinkos apsaugos kriterijus.' });
        gr.forEach(function (g) {
          out.push({ t: Z().rinkinys(g).pav.lt + ':', vaikai: ts.filter(function (k) { return k.rinkinys === g; }).map(function (k) {
            return { t: suNuoroda(k), req: beTasko(kriterijausTekstas(k)),
              vaikai: k.is.map(function (y) { return { t: beTasko(y.tekstas.lt) + ' (' + y.cit + ').' }; }) };
          }) });
        });
      } else if (r.kelias === '4.2') {
        var zn = beTasko(A.zenklas), zt = 'Pirkimo objektas atitinka I tipo ekologinio ženklo' + (zn ? ' „' + zn + '“' : '') + ' reikalavimus (LST EN ISO 14024 arba lygiavertis standartas)';
        out.push({ t: 'Pirkimas vykdomas kaip žaliasis (' + kc + ').' });
        out.push({ t: zt + '. Atitiktis įrodoma šiuo ženklu' + (zn ? ', kitu lygiaverčiu ženklu' : '') + ' arba kitu lygiaverčiu įrodymu.', req: zt });
      } else if (r.kelias === '4.3' && A.vadybaTs) {                 // numatyta vieta - pirkimo sąlygos ir sutartis (2026-12-22); į TS - tik pažymėjus
        out.push({ t: 'Pirkimas vykdomas kaip žaliasis (' + kc + ').' });
        out.push(vadybosTekstas(r, darbai));
      } else if (r.kelias === '4.4.4' && savi(A).length) {
        out.push({ t: 'Pirkimas vykdomas kaip žaliasis (' + kc + '). Pirkimo objektas turi atitikti šiuos aplinkos apsaugos kriterijus:',
          vaikai: savi(A).map(function (x) { return { t: did(beTasko(x)) + '.', req: did(beTasko(x)) }; }) });
      }
      if (out.length && DALINIAI.indexOf(r.kelias) >= 0 && Number(A.dalis) > 0 && Number(A.dalis) < 100) out.push({ t: 'Reikalavimai taikomi šiai pirkimo objekto daliai: [įrašyti, kuriai daliai].' });
      if (out.length && r.kelias !== '4.3') {
        var ir = [];
        r.kriterijai.forEach(function (k) { if (k.vieta === 'ts' && k.irodymai && ir.indexOf(beTasko(k.irodymai.lt)) < 0) ir.push(beTasko(k.irodymai.lt)); });
        out.push({ t: 'Atitiktis pagrindžiama techniniais dokumentais, deklaracijomis, bandymų protokolais, nepriklausomos įstaigos sertifikatais ar kitais lygiaverčiais dokumentais (' + cit('zal_irodymai') + ').'
          + (ir.length ? ' Tinkami dokumentai: ' + ir.map(maz).join('; ') + '.' : '') });
      }
    }
    var en = r.busena === 'klaida' ? [] : energijosPrekes(r, A);
    if (en.length) {
      var pd = en.every(function (e) { return e.padangos; });
      en.forEach(function (e) {
        var kas = (paslaugos || darbai ? 'Naujos prekės, įsigyjamos sutarčiai vykdyti (' + maz(e.lt) + '),' : 'Prekės (' + maz(e.lt) + ')') + ' turi atitikti ';
        var ko = e.padangos ? 'aukščiausią degalų naudojimo efektyvumo klasę, prieinamą Europos Sąjungos rinkoje'
          : 'vieną iš dviejų aukščiausių energijos vartojimo efektyvumo klasių, prieinamų Europos Sąjungos rinkoje, o kai klasių nėra - ekologinio projektavimo reglamentų kriterijus';
        out.push({ t: kas + ko + ' (' + cit(paslaugos || darbai ? 'enefekt_paslaugos' : e.padangos && pd ? 'enefekt_padangos' : e.padangos ? 'enefekt_padangos' : 'enefekt_prekes') + ').', req: beTasko(kas + ko) });
      });
    }
    return out;
  }
  // -> { tekstas (su punktų numeriais), eilutes: atitikties lentelei } | null
  function skyrius(r, A, K, nr) {
    var p = punktai(r, A, K), eil = [], at = [];
    (function eik(sar, pries) {
      sar.forEach(function (x, i) {
        var n = pries + '.' + (i + 1);
        eil.push(n + '. ' + x.t);
        if (x.req) at.push({ ref: n, requirement: x.req, category: 'technical', _zaliasis: true });
        if (x.vaikai) eik(x.vaikai, n);
      });
    })(p, String(nr));
    return eil.length ? { tekstas: eil.join('\n'), eilutes: at } : null;
  }
  // Reikalavimai, kurių vieta - sutartis (ne TS)
  function sutarciai(r, A) {
    if (r.busena !== 'parinkta') return [];
    if (r.kelias === '4.3') return ['Tiekėjas visą sutarties vykdymo laikotarpį taiko aplinkos apsaugos vadybos sistemą pagal LST EN ISO 14001, EMAS ar kitus lygiaverčius standartus ir pirkėjo prašymu tai pagrindžia (' + cit('zal_vadyba') + ').'];
    if (r.kelias === '4.4.4') return saviSutarciai(A).map(function (x) { return did(beTasko(x)) + '.'; });
    return r.kriterijai.filter(function (k) { return k.vieta === 'sutartis'; }).map(suNuoroda);
  }

  // Reikalavimas, kurio vieta - pirkimo sąlygos (kartu su tiekėjų kvalifikacijos ir vadybos standartų reikalavimais)
  function salygoms(r, A, K) {
    return r.busena === 'parinkta' && r.kelias === '4.3' ? [vadybosTekstas(r, (A.tipas || K.tipas) === 'darbai').t] : [];
  }

  /* ---------- Sprendimas pirkimo kortelei ---------- */
  function sprendimas(r, A, K) {
    if (r.busena !== 'parinkta' && r.busena !== 'netaikoma') return null;
    var z = { tipas: A.tipas || '', kuroPriezastis: '', redakcija: r.redakcija.nuo, kelias: '', isimtis: '', sarase: '', rinkiniai: [], principai: [], kriterijai: [], sutarties: [], vadybaTs: false, pagrindimas: t(A.pagrindimas, 1000), dalis: null, energija: [],
      budas: A.budas || K.budas || '', bvpz: t(K.bvpz, 60), santrauka: { lt: '', en: '' } };
    if (r.busena === 'netaikoma') {
      var is = D().ISIMTYS[A.isimtis];
      z.isimtis = A.isimtis;
      z.santrauka = { lt: 'Žaliojo pirkimo pareiga netaikoma: ' + maz(is.lt) + ' (' + cit('zal_pareiga') + ').', en: 'The green procurement obligation does not apply: ' + maz(is.en) + ' (' + cit('zal_pareiga', 'en') + ').' };
      return z;
    }
    var k = r.keliai.filter(function (x) { return x.id === r.kelias; })[0];
    z.kelias = r.kelias; z.sarase = A.sarase;
    z.rinkiniai = A.sarase === 'taip' ? A.rinkiniai.slice() : [];
    if (z.sarase === 'taip' && KURAS[A.kuroPriezastis]) z.kuroPriezastis = A.kuroPriezastis;
    if (r.kelias === '4.4.4') { z.principai = A.principai.slice(); z.kriterijai = savi(A); z.sutarties = saviSutarciai(A); }
    if (r.kelias === '4.3') z.vadybaTs = A.vadybaTs === true;
    if (r.kelias === '4.2' && t(A.zenklas)) z.kriterijai = [t(A.zenklas, 200)];
    if (DALINIAI.indexOf(r.kelias) >= 0 && Number(A.dalis) > 0 && Number(A.dalis) < 100) z.dalis = Number(A.dalis);
    z.energija = energijosPrekes(r, A).map(function (e) { return e.nr; });
    ['lt', 'en'].forEach(function (l) {
      var en = l === 'en', gr = z.rinkiniai.map(function (id) { return maz(Z().rinkinys(id).pav[l]); }).join(', ');
      z.santrauka[l] = (en ? 'Green procurement under ' : 'Žaliasis pirkimas pagal ') + cit(k.raktas, l) + ' - ' + maz(k.pav[l])
        + (gr ? (en ? '; product groups: ' : '; produktų grupės: ') + gr : z.sarase === 'ne' ? (en ? '; the object is not on the product list' : '; objekto produktų sąraše nėra') : '')
        + (A.sarase === 'taip' && A.nepritaikoma ? (en ? '; the minimum criteria cannot be applied' : '; minimalūs kriterijai netinka') : '')
        + (z.dalis ? (en ? '; requirements cover ' + z.dalis + '% of the value' : '; reikalavimai taikomi ' + String(z.dalis).replace('.', ',') + ' proc. vertės') : '')
        + (z.energija.length ? (en ? '; energy efficiency requirements apply' : '; taikomi energijos efektyvumo reikalavimai') : '') + '.';
    });
    return z;
  }
  // Kortelės sprendimas -> vedlio atsakymai (nežinomos grupės praleidžiamos: tada vedlys paprašo pasirinkti iš naujo)
  function isSprendimo(z) {
    var A = tuscia();
    if (!z) return A;
    A.isimtis = D().ISIMTYS[z.isimtis] ? z.isimtis : '';
    A.sarase = z.sarase || ''; A.kelias = z.kelias || ''; A.principai = (z.principai || []).slice(); A.pagrindimas = z.pagrindimas || '';
    A.rinkiniai = (z.rinkiniai || []).filter(function (id) { return !!Z().rinkinys(id); });
    if (z.kelias === '4.2') A.zenklas = (z.kriterijai || [])[0] || ''; else A.kriterijai = (z.kriterijai || []).join('\n');
    A.sutarties = (z.sutarties || []).join('\n'); A.vadybaTs = z.vadybaTs === true;
    A.nepritaikoma = z.sarase === 'taip' && z.kelias === '4.4.4'; A.dalis = z.dalis ? String(z.dalis) : '';
    A.energija = (z.energija || []).slice(); A.budas = z.budas || '';
    A.tipas = z.tipas || ''; A.kuroPriezastis = z.kuroPriezastis || '';
    return A;
  }

  /* ---------- Mažos vertės kvietimui: trumpas tekstas be numerių (tiekėjas mato „Aprašymas ir reikalavimai“) ---------- */
  function kvietimui(r, A, K) {
    A = Object.assign({}, A, { vadybaTs: true });                 // kvietime atskirų pirkimo sąlygų nėra
    var e = [], p = punktai(r, A, K);
    (function eik(sar) { sar.forEach(function (x) {
      if (x.req) e.push('- ' + (x.vaikai && x.vaikai.length ? beTasko(x.t) + ': ' + x.vaikai.map(function (y) { return beTasko(y.t); }).join('; ') + '.' : x.t));
      else if (x.vaikai) { e.push(x.t); eik(x.vaikai); }
      else e.push(x.t);
    }); })(p);
    var st = sutarciai(r, A);
    if (st.length) e = e.concat(['Vykdant sutartį:'], st.map(function (x) { return '- ' + x; }));
    return e.length ? KVIETIMO_ANTRASTE + '\n' + e.join('\n') : '';
  }

  /* ---------- Kortelės sprendimas kitiems įrankiams (3 etapas) ----------
     null - sprendimo nėra. galioja - pagal dabartinius kortelės duomenis ir taisykles sprendimas vis dar užbaigtas; ne - reikšmių nesiūloma,
     pasakoma, ką patikrinti. sps - pirkimo sąlygų klausimo „Kur nustatomi žalieji reikalavimai?“ variantas ('' - nė vienas neatitinka). */
  function iklotine(kort) {
    var z = kort && global.GP_KORTELE && global.GP_KORTELE.zaliojoForma ? global.GP_KORTELE.zaliojoForma(kort.zaliasisSprendimas) : kort && kort.zaliasisSprendimas;
    if (!z) return null;
    var A = isSprendimo(z), K = { pavadinimas: kort.pavadinimas || '', bvpz: kort.bvpz || '', tipas: { prekes: 'prekes', paslaugos: 'paslaugos', paslaugos_it: 'paslaugos', darbai: 'darbai' }[kort.objektas] || '',
      budas: kort.budas || '', data: kort.paskelbimas || kort.pradzia || '' }, r;
    if (kort.budas) A.budas = '';                                 // būdas kortelėje pakeistas - skaičiuojama pagal dabartinį
    r = vertink(K, A);
    var pak = [], ko = function (x) { return String(x || '').slice(0, 8); };
    if (kort.zaliasis && kort.zaliasis !== (z.kelias ? 'taip' : 'ne')) pak.push({ lt: 'kortelės atsakymas „Žaliasis pirkimas“ po sprendimo pakeistas', en: 'the “Green procurement” answer on the card was changed after the decision' });
    if (z.bvpz && kort.bvpz && ko(z.bvpz) !== ko(kort.bvpz)) pak.push({ lt: 'sprendimas priimtas kitam BVPŽ kodui (' + z.bvpz + ')', en: 'the decision was made for another CPV code (' + z.bvpz + ')' });
    var gal = !pak.length && (r.busena === 'parinkta' || r.busena === 'netaikoma');
    if (!gal && !pak.length) pak.push({ lt: 'pagal dabartinius pirkimo duomenis sprendimas neužbaigtas', en: 'under the current procurement data the decision is incomplete' });
    var sk = gal ? skyrius(r, A, K, '1') : null;
    return { z: z, galioja: gal, pasikeite: pak, kelias: z.kelias, isimtis: z.isimtis, santrauka: z.santrauka, sudaryta: String(z.sudaryta || '').slice(0, 10),
      vadyba: z.kelias === '4.3' || r.kriterijai.some(function (k) { return k.vadyba; }), ts: sk ? sk.eilutes.length : 0, sutarciai: gal ? sutarciai(r, A) : [], lygiaverciai: r.lygiaverciai,
      sps: !gal || !z.kelias ? '' : z.kelias === '4.4.3' ? 'savaime' : z.kelias === '4.3' ? 'salygose' : sk || sutarciai(r, A).length ? 'ts_sutartis' : '' };
  }
  function pasikeiteTekstas(I, en) {
    return (en ? 'Check the green procurement decision on the card: ' : 'Patikrinkite kortelės žaliojo pirkimo sprendimą: ') + I.pasikeite.map(function (x) { return x[en ? 'en' : 'lt']; }).join('; ')
      + (en ? '. Update it in the technical specification tool.' : '. Atnaujinkite jį techninės specifikacijos įrankyje.');
  }

  /* Naudoja PP-ts: vedlio blokas „Rinka“ ir skirtuko „Rinkos konsultacija“ siūlymai (mount(...).klausimai()).
     Klausimai rinkai pagal pasirinktą kelią (2026-12-22, 4 etapas): CVP IS duomenys nerodo, kiek tiekėjų turi ekologinį ženklą ar vadybos sistemą,
     todėl klausiama rinkos konsultacijoje. Siūlo įrankis, įtraukia žmogus. -> [{ tema, tekstas, pagrindas }] */
  function rinkosKlausimai(r, A) {
    var out = [], q = function (tema, x, p) { out.push({ tema: tema, tekstas: x, pagrindas: 'Žaliojo pirkimo reikalavimai: ' + p + '.' }); };
    if (!r || r.busena !== 'parinkta') return out;
    if (r.kelias === '4.1' && r.kriterijai.length) q('objektas', 'Ar jūsų siūlomas objektas atitinka minimalius aplinkos apsaugos kriterijus, nustatytus šioms produktų grupėms: ' + A.rinkiniai.map(function (id) { return '„' + Z().rinkinys(id).pav.lt + '“'; }).join(', ')
      + '? Kurių kriterijų neatitinka ir kokiais dokumentais pagrįstumėte atitiktį?', 'minimalūs kriterijai');
    if (r.kelias === '4.2') q('objektas', 'Ar siūlomas objektas paženklintas ' + (t(A.zenklas) ? 'ekologiniu ženklu „' + t(A.zenklas) + '“ ar kitu I tipo ekologiniu ženklu' : 'I tipo ekologiniu ženklu (pvz., ES ekologiniu ženklu)') + '? Jei ne, kokiais lygiaverčiais įrodymais galėtumėte pagrįsti atitiktį ženklo reikalavimams?', 'ekologinis ženklas');
    if (r.kelias === '4.3' || r.kriterijai.some(function (k) { return k.vadyba; })) q('kvalifikacija', 'Ar taikote aplinkos apsaugos vadybos sistemą pagal LST EN ISO 14001, EMAS ar lygiavertę? Jei sertifikato neturite, kokius lygiaverčius įrodymus galėtumėte pateikti?', 'aplinkos apsaugos vadybos sistema');
    if (r.kelias === '4.4.4') savi(A).concat(saviSutarciai(A)).slice(0, 5).forEach(function (x) { q('objektas', 'Numatome aplinkos apsaugos reikalavimą „' + beTasko(x) + '“. Ar galite jį įvykdyti ir kokiais dokumentais tai pagrįstumėte?', 'pirkėjo nustatytas kriterijus'); });
    var en = energijosPrekes(r, A);
    if (en.length) q('objektas', 'Kokios energijos vartojimo efektyvumo klasės gaminius galite pasiūlyti (' + en.map(function (e) { return maz(e.lt); }).join(', ') + ') ir ar aukščiausios klasės gaminių yra rinkoje?', 'energijos vartojimo efektyvumas');
    if (out.length) q('kainodara', 'Kokią įtaką aplinkos apsaugos reikalavimai turėtų kainai ir tiekimo ar vykdymo terminui?', 'poveikis kainai ir terminui');
    return out;
  }

  /* ---------- Vedlio langas ----------
     o: { kontekstas(): {pavadinimas, bvpz, tipas, budas, budoKilme, data}, kortele(): kortelė | null, pokytis(r, zmogus) }
     o.kvietimas(tekstas, sprendimas) -> { ok, tekstas } - mažos vertės apklausa: vietoj TS skyriaus ir kortelės - tekstas kvietimui (kortelės ten nėra);
     o.rinka: true - blokas „Rinka“ (CVP IS faktai pagal BVPŽ, tik paspaudus; klausimai rinkai) - reikia vpt-duomenys.js, vpt-rinka.js, busena.js;
     o.pradzia - ankstesnis sprendimas (juodraštyje), o.pradiniai - neįrašyti atsakymai (perpiešus formą). */
  function mount(el, o) {
    var A = o.pradiniai || (o.pradzia ? isSprendimo(o.pradzia) : tuscia()), kilme = o.pradzia || o.pradiniai ? 'zmogus' : '', korteleUz = '', R = null, atverta = {}, KV = !!o.kvietimas;   // kilme: '' | 'zmogus' | 'kortele'
    function K() { return o.kontekstas() || {}; }
    // Blokas „Rinka“ - atskirai nuo perpiešiamos dalies (gauti duomenys lieka); BVPŽ kodui ar objektui pasikeitus - išvalomi
    var langas = el, rk = null, rkRaktas = '', CVP_TIPAI = { prekes: 'Supplies', paslaugos: 'Services', darbai: 'Works' };
    function rkKontekstas() { var k = K(); return { bvpz: t(k.bvpz), tipas: CVP_TIPAI[A.tipas || k.tipas] || '' }; }
    if (o.rinka && global.GP_VPT_RINKA) {
      el.innerHTML = '<div class="zv-langas"></div><details class="kiber-perkelkite zv-rinka" data-zv-d="rinka"><summary>Rinka: panašūs pirkimai ir klausimai tiekėjams</summary><div class="zv-cvp"></div><div class="zv-kl"></div></details>';
      langas = el.firstChild;
      rk = global.GP_VPT_RINKA.mount(el.querySelector('.zv-cvp'), { glausta: true, gauk: rkKontekstas, kalba: function () { return 'lt'; } });
    }
    function pieskRinka() {
      if (!rk) return;
      var g = rkKontekstas(), rr = g.bvpz + '|' + g.tipas, kl = rinkosKlausimai(R, A);
      if (rr !== rkRaktas) { rkRaktas = rr; rk.isvalyk(); }
      el.querySelector('.zv-kl').innerHTML = '<p class="form-help">Kiek tiekėjų turi ekologinį ženklą ar aplinkos apsaugos vadybos sistemą, viešuose CVP IS duomenyse nėra - to klauskite rinkos.</p>'
        + (kl.length ? '<p><b>Siūlomi klausimai</b> (jie bus pasiūlyti ir skirtuke „Rinkos konsultacija“):</p><ul>' + kl.map(function (x) { return '<li>' + esc(x.tekstas) + '</li>'; }).join('') + '</ul><button type="button" class="btn btn-secondary btn-sm" data-zv-m="kopijuokKlausimus">Kopijuoti klausimus</button>'
          : R.busena === 'parinkta' ? '' : '<p class="form-help">Klausimai bus pasiūlyti, kai pasirinksite, kuo pirkimas bus žaliasis.</p>');
    }

    function pasirinkimas(id, vardas, reiksme, sar, uz) {
      return '<div class="form-group"><label class="form-label" for="zv-' + id + '">' + esc(vardas) + '</label><select id="zv-' + id + '" class="form-select" data-zv="' + id + '"' + (uz ? ' aria-describedby="zv-' + id + '-uz"' : '') + '>'
        + '<option value="">- Pasirinkite -</option>' + sar.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (x[0] === reiksme ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join('') + '</select>'
        + (uz ? '<p class="form-help" id="zv-' + id + '-uz">' + uz + '</p>' : '') + '</div>';
    }
    function zyma(tipas, id, reiksme, pazymeta, tekstas, papildomai, klase) {
      var i = 'zv-' + id + '-' + String(reiksme).replace(/[^\w-]/g, '_');
      return '<label class="zv-zyma' + (klase ? ' ' + klase : '') + (pazymeta ? ' pasirinkta' : '') + '" for="' + i + '"><input type="' + tipas + '" id="' + i + '"' + (tipas === 'radio' ? ' name="zv-' + id + '"' : '') + ' data-zv="' + id + '" value="' + esc(reiksme) + '"' + (pazymeta ? ' checked' : '') + '>'
        + '<span><b>' + esc(tekstas) + '</b>' + (papildomai || '') + '</span></label>';
    }
    var siul = function () { return ' <span class="zv-siul">Siūloma (nepatvirtinta)</span>'; };
    function issk(id, pav, turinys, atv) {
      return '<details class="kiber-perkelkite" data-zv-d="' + id + '"' + ((id in atverta ? atverta[id] : atv) ? ' open' : '') + '><summary>' + esc(pav) + '</summary>' + turinys + '</details>';
    }

    function piesk() {
      var k = K(), akt = document.activeElement, fid = akt && el.contains(akt) ? akt.id : '';
      R = vertink(k, A);
      var s = Z().siulymas({ pavadinimas: k.pavadinimas, bvpz: k.bvpz, tipas: A.tipas || k.tipas }), h = [], yraDuomenu = !!(t(k.pavadinimas) || t(k.bvpz));
      var kort = o.kortele && o.kortele(), zk = kort && kort.zaliasisSprendimas;

      if (kilme === 'kortele') h.push('<p class="form-help" data-zv-v="is-korteles">Atsakymai - iš pirkimo kortelės (sprendimas įrašytas ' + esc(String(zk && zk.sudaryta || '').slice(0, 10)) + '). Pakeitę įrašykite iš naujo.'
        + (zk && zk.bvpz && k.bvpz && String(zk.bvpz).slice(0, 8) !== String(k.bvpz).slice(0, 8) ? ' <b>Sprendimas priimtas BVPŽ kodui ' + esc(zk.bvpz) + ', dabar kodas kitas - patikrinkite.</b>' : '') + '</p>');
      else if (kilme === 'zmogus' && zk) h.push('<p class="form-help" data-zv-v="kortele-kita">Kortelėje įrašyta: ' + esc(zk.santrauka.lt) + ' <button type="button" class="btn btn-secondary btn-sm" data-zv-m="isKorteles">Naudoti kortelės atsakymus</button></p>');

      // 1. Kas perkama
      if (!A.isimtis) {
        var sTekstas = s.busena === 'nera' ? (yraDuomenu ? 'Pagal pavadinimą ir BVPŽ kodą produktų grupė nerasta. Tai nereiškia, kad objekto sąraše nėra - patikrinkite žemiau esantį grupių sąrašą.' : 'Įrašykite pirkimo pavadinimą ar BVPŽ kodą viršuje - pagal juos įrankis pasiūlys produktų grupę.')
          : s.busena === 'platus' ? 'BVPŽ kodas per bendras vienai grupei parinkti. Galimos grupės:' : s.busena === 'nesutampa' ? 'BVPŽ kodas ir pavadinimas rodo skirtingas grupes - patikrinkite. Galimos grupės:'
          : s.kandidatai.length > 1 ? 'Objektas gali priklausyti kelioms grupėms:' : 'Objektas gali priklausyti šiai grupei:';
        if (A.sarase !== 'taip' || s.busena === 'nesutampa' || s.busena === 'platus' || s.busena === 'nera') h.push('<div data-zv-v="siulymas"><p class="form-help">' + esc(sTekstas) + '</p>' + (s.kandidatai.length && A.sarase !== 'taip' ? '<ul class="zv-sar">' + s.kandidatai.map(function (x) {
          return '<li>' + esc(x.pav.lt) + ' - ' + esc(x.kilme.map(function (y) { return KILME[y] || y; }).join(' ir ')) + siul() + '</li>'; }).join('') + '</ul>' : '') + '</div>');
        h.push('<div class="grid grid-2">' + pasirinkimas('sarase', 'Ar pirkimo objektas yra žaliųjų pirkimų produktų sąraše?', A.sarase, [['taip', 'Taip'], ['ne', 'Ne']], esc(cit('zal_produktu_sarasas')))
          + (KV ? '' : pasirinkimas('budas', 'Pirkimo būdas', A.budas || k.budas || '', global.GP_METHODS.LIST.filter(function (m) { return ['AK', 'SD', 'ND', 'MV'].indexOf(m.id) < 0 || m.id === (A.budas || k.budas); }).map(function (m) { return [m.id, m.label]; }),
            !A.budas && k.budas ? esc(k.budoKilme || 'Iš pirkimo duomenų.') : 'Nuo jo priklauso galimi keliai ir įrodymai.'))   // apklausos būdas aiškus - neklausiama
          + (k.tipas ? '' : pasirinkimas('tipas', 'Kas daugiausia perkama?', A.tipas, [['prekes', 'Prekės'], ['paslaugos', 'Paslaugos'], ['darbai', 'Darbai']])) + '</div>');
        if (A.sarase === 'taip') {
          var rod = s.kandidatai.map(function (x) { return x.id; }).concat(A.rinkiniai.filter(function (id) { return !s.kandidatai.some(function (x) { return x.id === id; }); }));
          var kiti = D().RINKINIAI.filter(function (x) { return rod.indexOf(x.id) < 0; });
          h.push('<fieldset class="zv-grupe"><legend class="form-label">Kuriai produktų grupei priklauso?</legend>' + rod.map(function (id) {
            var kd = s.kandidatai.filter(function (x) { return x.id === id; })[0], yra = A.rinkiniai.indexOf(id) >= 0;
            return zyma('checkbox', 'rinkiniai', id, yra, Z().rinkinys(id).pav.lt, kd ? '<small>' + esc(kd.kilme.map(function (y) { return KILME[y] || y; }).join(' ir ')) + (yra ? '' : siul()) + '</small>' : '');
          }).join('') + '<div class="form-group"><label class="form-label" for="zv-kita">Pridėti kitą grupę</label><select id="zv-kita" class="form-select" data-zv="kita"><option value="">- Pasirinkite -</option>'
            + kiti.map(function (x) { return '<option value="' + x.id + '">' + esc(x.pav.lt) + '</option>'; }).join('') + '</select></div></fieldset>');
          if (R.susije.length) h.push('<div data-zv-v="susije"><p class="form-help">' + (R.susije.some(function (x) { return x.privaloma; }) ? 'Pasirinktos grupės kriterijai nurodo ir kitas grupes. Pridėkite tas, kurios yra jūsų pirkimo objekte:' : 'Patikrinkite, ar objekte yra ir šių grupių:') + '</p><p>'
            + R.susije.map(function (x) { return '<button type="button" class="btn btn-secondary btn-sm" data-zv-m="pridek" data-zv-id="' + x.id + '">+ ' + esc(x.pav.lt) + '</button>'; }).join(' ') + '</p></div>');
        }
        // 2. Kelias
        if (R.keliai.length && (A.sarase !== 'taip' || A.rinkiniai.length)) {
          var tinka = R.keliai.filter(function (x) { return x.tinka !== false; }), ne = R.keliai.filter(function (x) { return x.tinka === false; });
          h.push('<fieldset class="zv-grupe"><legend class="form-label">Kuo pirkimas bus žaliasis?</legend>' + tinka.map(function (x) {
            return zyma('radio', 'kelias', x.id, A.kelias === x.id, x.pav.lt, (x.siuloma && A.kelias !== x.id ? siul() : '') + '<small>' + esc(x.kodel.lt) + ' ' + esc(x.cit) + '</small>', 'zv-kelias');
          }).join('') + (ne.length ? issk('netinka', 'Netinkami keliai (' + ne.length + ')', '<ul>' + ne.map(function (x) { return '<li><b>' + esc(x.pav.lt) + '.</b> ' + esc(x.kodel.lt) + ' <span class="form-help">' + esc(x.cit) + '</span></li>'; }).join('') + '</ul>') : '') + '</fieldset>');
          if (A.kelias === '4.4.4' && R.kelias) h.push('<fieldset class="zv-grupe"><legend class="form-label">Pagal kurį principą nustatote kriterijus? (bent vienas)</legend>' + D().PRINCIPAI.map(function (p) { return zyma('checkbox', 'principai', p.p, A.principai.indexOf(p.p) >= 0, p.lt); }).join('') + '</fieldset>'
            + '<div class="form-group"><label class="form-label" for="zv-kriterijai">Kriterijai pirkimo objektui - ' + (KV ? 'į kvietimą' : 'į techninę specifikaciją') + ' (kiekvienas - atskiroje eilutėje)</label><textarea id="zv-kriterijai" class="form-textarea" rows="3" data-zv="kriterijai" placeholder="pvz., Alyva biologiškai skaidi, ne mažiau kaip 60 proc. per 28 dienas (OECD 301 arba lygiavertis metodas)">' + esc(A.kriterijai) + '</textarea></div>'
            + '<div class="form-group"><label class="form-label" for="zv-sutarties">Kriterijai sutarties vykdymui - į sutartį (kiekvienas - atskiroje eilutėje)</label><textarea id="zv-sutarties" class="form-textarea" rows="3" data-zv="sutarties" aria-describedby="zv-sutarties-uz">' + esc(A.sutarties) + '</textarea>'
            + '<p class="form-help" id="zv-sutarties-uz">Užpildykite bent vieną iš šių dviejų laukų. Tai, ką tiekėjas daro tiekdamas ar teikdamas, rašoma čia.</p>' + pavyzdziai(k) + '</div>');
          if (A.kelias === '4.3' && R.kelias && !KV) h.push('<p class="form-help">Reikalavimas rašomas į pirkimo sąlygas ir sutartį, todėl į techninę specifikaciją jo kartoti nereikia.</p>' + zyma('checkbox', 'vadybaTs', 'taip', A.vadybaTs, 'Įrašyti reikalavimą ir į techninę specifikaciją'));
          if (A.kelias === '4.2' && R.kelias) h.push('<div class="form-group"><label class="form-label" for="zv-zenklas">Ekologinis ženklas (neprivaloma)</label><input type="text" id="zv-zenklas" class="form-input" data-zv="zenklas" value="' + esc(A.zenklas) + '" placeholder="pvz., EU Ecolabel"><p class="form-help">Neįrašius tinka bet kuris I tipo ekologinis ženklas. Lygiaverčiai įrodymai priimami visada.</p></div>');
        }
        if (A.nepritaikoma && A.sarase === 'taip' || R.kelias && SU_PAGRINDIMU.indexOf(R.kelias) >= 0) h.push('<div class="form-group"><label class="form-label" for="zv-pagrindimas">' + (A.nepritaikoma && A.sarase === 'taip' ? 'Kodėl minimalūs kriterijai netinka?' : 'Kodėl šis kelias tinka?') + '</label><textarea id="zv-pagrindimas" class="form-textarea" rows="2" data-zv="pagrindimas">' + esc(A.pagrindimas) + '</textarea><p class="form-help">' + (KV ? 'Pagrindimas lieka jūsų apklausos duomenyse, tiekėjams nerodomas.' : 'Pagrindimas lieka pirkimo kortelėje, į TS nerašomas.') + '</p></div>');
      }
      // Retesni atvejai
      var kuras = A.sarase === 'taip' && A.rinkiniai.length && A.rinkiniai.every(function (id) { return Z().rinkinys(id).kuras; });
      h.push(issk('kita', 'Retesni atvejai: išimtis, netinkantys kriterijai, tik dalis objekto', '<div class="grid grid-2">'
        + pasirinkimas('isimtis', 'Ar taikoma pareigos išimtis?', A.isimtis, Object.keys(D().ISIMTYS).map(function (i) { return [i, D().ISIMTYS[i].lt]; }), 'Nepasirinkus laikoma, kad pareiga taikoma (' + esc(cit('zal_pareiga')) + ').')
        + (!A.isimtis && DALINIAI.indexOf(A.kelias) >= 0 ? '<div class="form-group"><label class="form-label" for="zv-dalis">Kokiai vertės daliai taikomi reikalavimai, proc.</label><input type="number" min="0" max="100" id="zv-dalis" class="form-input" data-zv="dalis" value="' + esc(A.dalis) + '"><p class="form-help">Tuščia - visam objektui.</p></div>' : '')
        + (!A.isimtis && kuras ? pasirinkimas('kuroPriezastis', 'Kodėl kuro ar degalų kriterijų taikyti negalima?', A.kuroPriezastis, Object.keys(KURAS).map(function (i) { return [i, did(KURAS[i])]; })) : '') + '</div>'
        + (!A.isimtis && A.sarase === 'taip' ? zyma('checkbox', 'nepritaikoma', 'taip', A.nepritaikoma, 'Objektas yra sąraše, bet jam minimalūs kriterijai netinka') : ''), !!(A.isimtis || A.nepritaikoma || A.dalis || A.kuroPriezastis)));

      // 3. Rezultatas
      h.push('<div class="zv-rez" id="zvRez" role="status">' + rezultatas(k) + '</div>');
      langas.innerHTML = h.join('');
      pieskRinka();
      if (fid) { var f = document.getElementById(fid); if (f) f.focus(); }
      return R;
    }

    // Dar neįrašyti pavyzdžiai: mygtukas įrašo į sutarties lauką
    function pavyzdziai(k) {
      var yra = saviSutarciai(A), s = PAVYZDZIAI.map(function (p, i) { return p.tipai.indexOf(A.tipas || k.tipas) < 0 || yra.indexOf(p.t) >= 0 ? '' : '<li>' + esc(p.t) + '. <button type="button" class="btn btn-secondary btn-sm" data-zv-m="pavyzdys" data-zv-id="' + i + '">+ Įtraukti: ' + esc(p.pav) + '</button></li>'; }).join('');
      return s ? '<div data-zv-v="pavyzdziai"><p class="form-help">Pavyzdžiai iš viešai paskelbtų prekių pirkimo sutarčių. Įtraukę pritaikykite savo pirkimui ir pažymėkite principą.</p><ul class="zv-sar">' + s + '</ul></div>' : '';
    }

    function rezultatas(k) {
      var h = '', pd = pradeta(A), sk = skyrius(R, A, k, 'X'), st = sutarciai(R, A), sl = KV ? [] : salygoms(R, A, k);
      if (R.klaidos.length) h += '<div class="zv-klaida"><b>Pataisykite:</b><ul>' + R.klaidos.map(function (x) { return '<li>' + esc(x.tekstas.lt) + '</li>'; }).join('') + '</ul></div>';
      else if (pd && R.trukumai.length) h += '<p data-zv-v="truksta"><b>Dar neatsakyta:</b> ' + esc(R.trukumai.map(function (x) { return maz(x.tekstas.lt); }).join('; ')) + '. Kol neatsakyta, žaliojo pirkimo kriterijai ' + (KV ? 'į kvietimą' : 'į TS') + ' neįtraukiami.</p>';
      else if (pd && R.busena === 'pasirinkti') h += '<p data-zv-v="truksta"><b>Pasirinkite, kuo pirkimas bus žaliasis.</b></p>';
      // Energijos vartojimo efektyvumas - atskira pareiga: prekes patvirtina žmogus
      if (!A.isimtis && R.energija && R.energija.prekes.length) h += '<fieldset class="zv-grupe" data-zv-v="energija"><legend class="form-label">Ar perkamos šios prekės? Joms ' + (R.energija.privaloma === false ? 'rekomenduojami' : 'taikomi') + ' energijos vartojimo efektyvumo reikalavimai</legend>'
        + R.energija.prekes.map(function (e) { var y = A.energija.indexOf(e.nr) >= 0; return zyma('checkbox', 'energija', e.nr, y, e.lt, y ? '' : siul()); }).join('')
        + issk('energija', 'Kaip taikyti energijos efektyvumo reikalavimus', '<ul>' + R.energija.pastabos.map(function (p) { return '<li>' + esc(p.lt) + '</li>'; }).join('') + '</ul>') + '</fieldset>';
      if (KV) {
        var kt = kvietimui(R, A, k);
        if (kt) h += issk('ts', 'Į kvietimą bus įrašyta', '<div class="zv-ts">' + kt.split('\n').map(function (l) { return '<p>' + esc(l) + '</p>'; }).join('') + '</div><p class="form-help">Kriterijai pateikti sutrumpintai, su nuoroda į aprašo punktą. Prieš skelbdami palyginkite su aprašu.</p>', true);
        else if (R.busena === 'parinkta') h += '<p data-zv-v="be-ts">Šis kelias reikalavimų tiekėjams nesukuria - pakanka pagrindimo.</p>';
      }
      else if (sk) h += issk('ts', 'Į TS bus įtrauktas skyrius „Aplinkos apsaugos reikalavimai“ (reikalavimų: ' + sk.eilutes.length + ')', '<div class="zv-ts">' + sk.tekstas.split('\n').map(function (l) {
        var m = /^X\.([\d.]+)\.\s/.exec(l), g = m ? m[1].split('.').length : 1; return '<p style="padding-left:' + (g - 1) * 16 + 'px">' + esc(l.replace(/^X\.[\d.]+\s/, '')) + '</p>'; }).join('') + '</div>'
        + '<p class="form-help">Kriterijai pateikti sutrumpintai, su nuoroda į aprašo punktą. Prieš skelbdami palyginkite su aprašu.</p><button type="button" class="btn btn-secondary btn-sm" data-zv-m="kopijuokTs">Kopijuoti skyrių</button>', true);
      else if (R.busena === 'parinkta') h += '<p data-zv-v="be-ts">' + (st.length || sl.length ? 'Į TS nieko nerašoma: reikalavimai skirti ' + (sl.length ? 'pirkimo sąlygoms ir sutarčiai' : 'sutarčiai') + '.' : 'Šis kelias TS reikalavimų nesukuria - pakanka pagrindimo pirkimo kortelėje.') + '</p>';
      if (sl.length) h += issk('salygos', 'Perkelkite į pirkimo sąlygas (' + sl.length + ')', '<ul>' + sl.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul><p class="form-help">Įrašius sprendimą į kortelę, šį reikalavimą mygtuku įtrauksite kvalifikacijos įrankyje.</p><button type="button" class="btn btn-secondary btn-sm" data-zv-m="kopijuokSalygoms">Kopijuoti reikalavimą</button>', true);
      if (st.length && !KV) h += issk('sutartis', 'Perkelkite į sutartį (' + st.length + ')', '<ul>' + st.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul><button type="button" class="btn btn-secondary btn-sm" data-zv-m="kopijuokSutarciai">Kopijuoti sąrašą</button>', true);
      if (pd && R.pastabos.length) h += issk('pastabos', 'Pastabos (' + R.pastabos.length + ')', '<ul>' + R.pastabos.map(function (p) { return '<li>' + esc(p.lt) + '</li>'; }).join('') + '</ul>', R.busena === 'netaikoma' || R.busena === 'sena_redakcija');
      if (KV) { if (sprendimas(R, A, k)) h += '<div class="zv-mygt"><button type="button" class="btn btn-primary btn-sm" data-zv-m="kvietimui">' + (kvietimui(R, A, k) ? 'Įrašyti į „Aprašymas ir reikalavimai“' : 'Išsaugoti sprendimą') + '</button> <span class="form-help" id="zvKorteleUz">' + esc(korteleUz) + '</span></div>'; }
      else if (sprendimas(R, A, k)) h += '<div class="zv-mygt"><button type="button" class="btn btn-primary btn-sm" data-zv-m="iKortele">Įrašyti sprendimą į pirkimo kortelę</button>'
        + (o.yraTs && o.yraTs() ? ' <button type="button" class="btn btn-secondary btn-sm" data-zv-m="atnaujinkTs">Atnaujinti skyrių parengtoje TS</button>' : '') + ' <span class="form-help" id="zvKorteleUz">' + esc(korteleUz) + '</span></div>';
      return h;
    }
    function pranesk(zmogus) { if (o.pokytis) o.pokytis(R, zmogus, A); }
    function keisk() { kilme = 'zmogus'; korteleUz = ''; piesk(); pranesk(true); }

    el.addEventListener('change', function (e) {
      var x = e.target, id = x.getAttribute && x.getAttribute('data-zv'), v = x.value;
      if (!id) return;
      e.stopPropagation();
      if (id === 'rinkiniai' || id === 'principai' || id === 'energija') {
        if (id === 'energija') v = Number(v);
        A[id] = A[id].filter(function (y) { return y !== v; }); if (x.checked) A[id].push(v);
      } else if (id === 'kita') { if (v) A.rinkiniai.push(v); }
      else if (id === 'vadybaTs') A.vadybaTs = x.checked;
      else if (id === 'nepritaikoma') { A.nepritaikoma = x.checked; if (A.nepritaikoma && A.kelias === '4.1') A.kelias = ''; }
      else A[id] = v;
      if (id === 'sarase') { A.rinkiniai = []; A.kelias = ''; A.nepritaikoma = false; A.kuroPriezastis = ''; }
      keisk();
    });
    // Rašant tekstą langas neperpiešiamas (nedingtų žymeklis) - tik įsimenama
    el.addEventListener('input', function (e) {
      var x = e.target, id = x.getAttribute && x.getAttribute('data-zv');
      if (id && /^(kriterijai|sutarties|zenklas|pagrindimas|dalis)$/.test(id)) { A[id] = x.value; kilme = 'zmogus'; R = vertink(K(), A); pieskRinka(); }
    });
    el.addEventListener('toggle', function (e) { var d = e.target.getAttribute && e.target.getAttribute('data-zv-d'); if (d) atverta[d] = e.target.open; }, true);
    el.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-zv-m]'), m = b && b.getAttribute('data-zv-m');
      if (!m) return;
      if (m === 'pridek') { var id = b.getAttribute('data-zv-id'); if (A.rinkiniai.indexOf(id) < 0) A.rinkiniai.push(id); keisk(); var n = document.getElementById('zv-rinkiniai-' + id); if (n) n.focus(); }
      if (m === 'isKorteles') { isKorteles(); var p = document.getElementById('zv-sarase') || document.getElementById('zv-isimtis'); if (p) p.focus(); }
      if (m === 'kopijuokTs') { var sk = skyrius(R, A, K(), '1'); if (sk && global.GP_KOPIJA) global.GP_KOPIJA.kopijuok('Aplinkos apsaugos reikalavimai\n' + sk.tekstas, { sekme: 'Skyrius nukopijuotas.' }); }
      if (m === 'kopijuokSutarciai' && global.GP_KOPIJA) global.GP_KOPIJA.kopijuok(sutarciai(R, A).map(function (x) { return '- ' + x; }).join('\n'), { sekme: 'Nukopijuota - įklijuokite į sutartį.' });
      if (m === 'kopijuokSalygoms' && global.GP_KOPIJA) global.GP_KOPIJA.kopijuok(salygoms(R, A, K()).join('\n'), { sekme: 'Nukopijuota - įklijuokite į pirkimo sąlygas.' });
      if (m === 'pavyzdys') { var pv = PAVYZDZIAI[Number(b.getAttribute('data-zv-id'))]; if (pv) { A.sutarties = saviSutarciai(A).concat([pv.t]).join('\n'); keisk(); var sl = document.getElementById('zv-sutarties'); if (sl) sl.focus(); } }
      if (m === 'kopijuokKlausimus' && global.GP_KOPIJA) global.GP_KOPIJA.kopijuok(rinkosKlausimai(R, A).map(function (x) { return '- ' + x.tekstas; }).join('\n'), { sekme: 'Klausimai nukopijuoti.' });
      if (m === 'atnaujinkTs' && o.atnaujinkTs) { o.atnaujinkTs(); }
      if (m === 'iKortele') irasyk();
      if (m === 'kvietimui') { korteleUz = o.kvietimas(kvietimui(R, A, K()), sprendimas(R, A, K())).tekstas; piesk(); }
    });
    function irasyk() {
      var k = o.kortele && o.kortele(), z = sprendimas(R, A, K());
      if (!k) korteleUz = 'Pirma pasirinkite pirkimo kortelę puslapio viršuje.';
      else {
        var r = global.GP_KORTELE.irasykZaliaji(k.id, z);
        if (r && r.ok) { kilme = 'kortele'; korteleUz = r.nepakeista ? 'Toks sprendimas kortelėje jau yra.' : 'Įrašyta į kortelę „' + k.pavadinimas + '“.'; }
        else korteleUz = 'Įrašyti nepavyko: ' + ((r && r.r && r.r.klaida) || 'nežinoma priežastis') + '.';
        if (r && r.ok && o.irasyta) o.irasyta(k.id);
      }
      piesk();
    }
    function isKorteles() {
      var k = o.kortele && o.kortele(), z = k && k.zaliasisSprendimas;
      if (!z) return false;
      A = isSprendimo(z); kilme = 'kortele'; korteleUz = '';
      if (A.budas === (K().budas || '')) A.budas = '';
      piesk(); pranesk(false);
      return true;
    }
    // Pasirinkta kita kortelė: jos sprendimas įkeliamas, jei žmogus čia dar neatsakinėjo; ankstesnės kortelės atsakymai nelieka
    function kortelePasikeite() {
      if (kilme === 'zmogus') { piesk(); return; }
      if (!isKorteles()) { if (kilme === 'kortele') { A = tuscia(); kilme = ''; } piesk(); }
    }
    function isvalyk() { A = tuscia(); kilme = ''; korteleUz = ''; atverta = {}; piesk(); }
    piesk();
    return { piesk: piesk, isvalyk: isvalyk, kortelePasikeite: kortelePasikeite, rezultatas: function () { return R = vertink(K(), A); }, atsakymai: function () { return A; },
      pradeta: function () { return pradeta(A); }, klausimai: function () { return rinkosKlausimai(vertink(K(), A), A); }, skyrius: function (nr) { return skyrius(vertink(K(), A), A, K(), nr); }, nustatyk: function (B) { A = Object.assign(tuscia(), B); keisk(); } };
  }

  global.GP_ZALIASIS = { mount: mount, tuscia: tuscia, vertink: vertink, punktai: punktai, skyrius: skyrius, sutarciai: sutarciai, salygoms: salygoms, sprendimas: sprendimas, isSprendimo: isSprendimo,
    kvietimui: kvietimui, KVIETIMO_ANTRASTE: KVIETIMO_ANTRASTE, iklotine: iklotine, rinkosKlausimai: rinkosKlausimai, pasikeiteTekstas: pasikeiteTekstas };
})(window);
