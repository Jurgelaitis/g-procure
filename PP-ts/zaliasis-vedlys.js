/* Žaliojo pirkimo vedlys techninės specifikacijos įrankyje (2026-12-21, žaliųjų reikalavimų įrankio 2 etapas; window.GP_TS_ZALIASIS).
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
  var KURAS = { iranga: 'turima įranga tokio kuro ar degalų naudoti negali', rinka: 'tokio kuro ar degalų rinkoje nėra', kaina: 'pirkimas būtų ekonomiškai neracionalus' };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function t(x, max) { return String(x == null ? '' : x).replace(/\s+/g, ' ').trim().slice(0, max || 600); }
  function beTasko(x) { return t(x).replace(/[.;,\s]+$/, ''); }
  function did(x) { return x ? x.charAt(0).toUpperCase() + x.slice(1) : x; }
  function maz(x) { return x && !/^\S*\p{Lu}\S*\p{Lu}/u.test(x) ? x.charAt(0).toLowerCase() + x.slice(1) : x; }
  function cit(r, k) { return global.GP_TEISE.cit(r, null, k); }

  function tuscia() {
    return { sarase: '', rinkiniai: [], kelias: '', principai: [], kriterijai: '', zenklas: '', pagrindimas: '', isimtis: '', nepritaikoma: false, kuroPriezastis: '', dalis: '',
      energija: [], budas: '', tipas: '' };
  }
  function savi(A) { return String(A.kriterijai || '').split('\n').map(function (x) { return t(x, 500); }).filter(Boolean).slice(0, 30); }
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
      if (r.kelias === '4.4.4' && !savi(A).length) pap.push(['kriterijai', 'Bent vienas jūsų nustatytas kriterijus']);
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
      } else if (r.kelias === '4.3') {
        var vt = (darbai ? 'Darbai atliekami' : 'Paslaugos teikiamos') + ' taikant aplinkos apsaugos vadybos sistemą pagal LST EN ISO 14001, EMAS ar kitus Europos arba tarptautiniais standartais pagrįstus aplinkos apsaugos vadybos standartus';
        out.push({ t: 'Pirkimas vykdomas kaip žaliasis (' + kc + ').' });
        out.push({ t: vt + '.' + (r.lygiaverciai === 'priimami' ? ' Priimami ir lygiaverčiai įrodymai - taikomų priemonių aprašymas (' + cit('zal_lygiaverciai') + ').'
          : ' Lygiaverčiai įrodymai priimami, kai sertifikato laiku gauti negalima dėl nuo tiekėjo nepriklausančių objektyvių priežasčių.'), req: vt });
      } else if (r.kelias === '4.4.4') {
        out.push({ t: 'Pirkimas vykdomas kaip žaliasis (' + kc + '). Pirkimo objektas turi atitikti šiuos aplinkos apsaugos kriterijus:',
          vaikai: savi(A).map(function (x) { return { t: did(beTasko(x)) + '.', req: did(beTasko(x)) }; }) });
      }
      if (DALINIAI.indexOf(r.kelias) >= 0 && Number(A.dalis) > 0 && Number(A.dalis) < 100) out.push({ t: 'Reikalavimai taikomi šiai pirkimo objekto daliai: [įrašyti, kuriai daliai].' });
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
  function sutarciai(r) {
    if (r.busena !== 'parinkta') return [];
    if (r.kelias === '4.3') return ['Tiekėjas visą sutarties vykdymo laikotarpį taiko aplinkos apsaugos vadybos sistemą, nurodytą techninėje specifikacijoje, ir pirkėjo prašymu tai pagrindžia (' + cit('zal_vadyba') + ').'];
    return r.kriterijai.filter(function (k) { return k.vieta === 'sutartis'; }).map(suNuoroda);
  }

  /* ---------- Sprendimas pirkimo kortelei ---------- */
  function sprendimas(r, A, K) {
    if (r.busena !== 'parinkta' && r.busena !== 'netaikoma') return null;
    var z = { redakcija: r.redakcija.nuo, kelias: '', isimtis: '', sarase: '', rinkiniai: [], principai: [], kriterijai: [], pagrindimas: t(A.pagrindimas, 1000), dalis: null, energija: [],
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
    if (r.kelias === '4.4.4') { z.principai = A.principai.slice(); z.kriterijai = savi(A); }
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
    A.nepritaikoma = z.sarase === 'taip' && z.kelias === '4.4.4'; A.dalis = z.dalis ? String(z.dalis) : '';
    A.energija = (z.energija || []).slice(); A.budas = z.budas || '';
    return A;
  }

  /* ---------- Vedlio langas ----------
     o: { kontekstas(): {pavadinimas, bvpz, tipas, budas, budoKilme, data}, kortele(): kortelė | null, pokytis(r, zmogus) } */
  function mount(el, o) {
    var A = tuscia(), kilme = '', korteleUz = '', R = null, atverta = {};   // kilme: '' | 'zmogus' | 'kortele'
    function K() { return o.kontekstas() || {}; }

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
          + pasirinkimas('budas', 'Pirkimo būdas', A.budas || k.budas || '', global.GP_METHODS.LIST.filter(function (m) { return ['AK', 'SD', 'ND', 'MV'].indexOf(m.id) < 0 || m.id === (A.budas || k.budas); }).map(function (m) { return [m.id, m.label]; }),
            !A.budas && k.budas ? esc(k.budoKilme || 'Iš pirkimo duomenų.') : 'Nuo jo priklauso galimi keliai ir įrodymai.')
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
            + '<div class="form-group"><label class="form-label" for="zv-kriterijai">Jūsų kriterijai (kiekvienas - atskiroje eilutėje)</label><textarea id="zv-kriterijai" class="form-textarea" rows="3" data-zv="kriterijai" placeholder="pvz., Alyva biologiškai skaidi, ne mažiau kaip 60 proc. per 28 dienas (OECD 301 arba lygiavertis metodas)">' + esc(A.kriterijai) + '</textarea></div>');
          if (A.kelias === '4.2' && R.kelias) h.push('<div class="form-group"><label class="form-label" for="zv-zenklas">Ekologinis ženklas (neprivaloma)</label><input type="text" id="zv-zenklas" class="form-input" data-zv="zenklas" value="' + esc(A.zenklas) + '" placeholder="pvz., EU Ecolabel"><p class="form-help">Neįrašius tinka bet kuris I tipo ekologinis ženklas. Lygiaverčiai įrodymai priimami visada.</p></div>');
        }
        if (A.nepritaikoma && A.sarase === 'taip' || R.kelias && SU_PAGRINDIMU.indexOf(R.kelias) >= 0) h.push('<div class="form-group"><label class="form-label" for="zv-pagrindimas">' + (A.nepritaikoma && A.sarase === 'taip' ? 'Kodėl minimalūs kriterijai netinka?' : 'Kodėl šis kelias tinka?') + '</label><textarea id="zv-pagrindimas" class="form-textarea" rows="2" data-zv="pagrindimas">' + esc(A.pagrindimas) + '</textarea><p class="form-help">Pagrindimas lieka pirkimo kortelėje, į TS nerašomas.</p></div>');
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
      el.innerHTML = h.join('');
      if (fid) { var f = document.getElementById(fid); if (f) f.focus(); }
      return R;
    }

    function rezultatas(k) {
      var h = '', pd = pradeta(A), sk = skyrius(R, A, k, 'X'), st = sutarciai(R);
      if (R.klaidos.length) h += '<div class="zv-klaida"><b>Pataisykite:</b><ul>' + R.klaidos.map(function (x) { return '<li>' + esc(x.tekstas.lt) + '</li>'; }).join('') + '</ul></div>';
      else if (pd && R.trukumai.length) h += '<p data-zv-v="truksta"><b>Dar neatsakyta:</b> ' + esc(R.trukumai.map(function (x) { return maz(x.tekstas.lt); }).join('; ')) + '. Kol neatsakyta, žaliojo pirkimo kriterijai į TS neįtraukiami.</p>';
      else if (pd && R.busena === 'pasirinkti') h += '<p data-zv-v="truksta"><b>Pasirinkite, kuo pirkimas bus žaliasis.</b></p>';
      // Energijos vartojimo efektyvumas - atskira pareiga: prekes patvirtina žmogus
      if (!A.isimtis && R.energija && R.energija.prekes.length) h += '<fieldset class="zv-grupe" data-zv-v="energija"><legend class="form-label">Ar perkamos šios prekės? Joms ' + (R.energija.privaloma === false ? 'rekomenduojami' : 'taikomi') + ' energijos vartojimo efektyvumo reikalavimai</legend>'
        + R.energija.prekes.map(function (e) { var y = A.energija.indexOf(e.nr) >= 0; return zyma('checkbox', 'energija', e.nr, y, e.lt, y ? '' : siul()); }).join('')
        + issk('energija', 'Kaip taikyti energijos efektyvumo reikalavimus', '<ul>' + R.energija.pastabos.map(function (p) { return '<li>' + esc(p.lt) + '</li>'; }).join('') + '</ul>') + '</fieldset>';
      if (sk) h += issk('ts', 'Į TS bus įtrauktas skyrius „Aplinkos apsaugos reikalavimai“ (reikalavimų: ' + sk.eilutes.length + ')', '<div class="zv-ts">' + sk.tekstas.split('\n').map(function (l) {
        var m = /^X\.([\d.]+)\.\s/.exec(l), g = m ? m[1].split('.').length : 1; return '<p style="padding-left:' + (g - 1) * 16 + 'px">' + esc(l.replace(/^X\.[\d.]+\s/, '')) + '</p>'; }).join('') + '</div>'
        + '<p class="form-help">Kriterijai pateikti sutrumpintai, su nuoroda į aprašo punktą. Prieš skelbdami palyginkite su aprašu.</p><button type="button" class="btn btn-secondary btn-sm" data-zv-m="kopijuokTs">Kopijuoti skyrių</button>', true);
      else if (R.busena === 'parinkta') h += '<p data-zv-v="be-ts">Šis kelias TS reikalavimų nesukuria - pakanka pagrindimo pirkimo kortelėje.</p>';
      if (st.length) h += issk('sutartis', 'Perkelkite į sutartį (' + st.length + ')', '<ul>' + st.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul><button type="button" class="btn btn-secondary btn-sm" data-zv-m="kopijuokSutarciai">Kopijuoti sąrašą</button>', true);
      if (pd && R.pastabos.length) h += issk('pastabos', 'Pastabos (' + R.pastabos.length + ')', '<ul>' + R.pastabos.map(function (p) { return '<li>' + esc(p.lt) + '</li>'; }).join('') + '</ul>', R.busena === 'netaikoma' || R.busena === 'sena_redakcija');
      if (sprendimas(R, A, k)) h += '<div class="zv-mygt"><button type="button" class="btn btn-primary btn-sm" data-zv-m="iKortele">Įrašyti sprendimą į pirkimo kortelę</button>'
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
      else if (id === 'nepritaikoma') { A.nepritaikoma = x.checked; if (A.nepritaikoma && A.kelias === '4.1') A.kelias = ''; }
      else A[id] = v;
      if (id === 'sarase') { A.rinkiniai = []; A.kelias = ''; A.nepritaikoma = false; A.kuroPriezastis = ''; }
      keisk();
    });
    // Rašant tekstą langas neperpiešiamas (nedingtų žymeklis) - tik įsimenama
    el.addEventListener('input', function (e) {
      var x = e.target, id = x.getAttribute && x.getAttribute('data-zv');
      if (id && /^(kriterijai|zenklas|pagrindimas|dalis)$/.test(id)) { A[id] = x.value; kilme = 'zmogus'; R = vertink(K(), A); }
    });
    el.addEventListener('toggle', function (e) { var d = e.target.getAttribute && e.target.getAttribute('data-zv-d'); if (d) atverta[d] = e.target.open; }, true);
    el.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-zv-m]'), m = b && b.getAttribute('data-zv-m');
      if (!m) return;
      if (m === 'pridek') { var id = b.getAttribute('data-zv-id'); if (A.rinkiniai.indexOf(id) < 0) A.rinkiniai.push(id); keisk(); var n = document.getElementById('zv-rinkiniai-' + id); if (n) n.focus(); }
      if (m === 'isKorteles') { isKorteles(); var p = document.getElementById('zv-sarase') || document.getElementById('zv-isimtis'); if (p) p.focus(); }
      if (m === 'kopijuokTs') { var sk = skyrius(R, A, K(), '1'); if (sk && global.GP_KOPIJA) global.GP_KOPIJA.kopijuok('Aplinkos apsaugos reikalavimai\n' + sk.tekstas, { sekme: 'Skyrius nukopijuotas.' }); }
      if (m === 'kopijuokSutarciai' && global.GP_KOPIJA) global.GP_KOPIJA.kopijuok(sutarciai(R).map(function (x) { return '- ' + x; }).join('\n'), { sekme: 'Nukopijuota - įklijuokite į sutartį.' });
      if (m === 'atnaujinkTs' && o.atnaujinkTs) { o.atnaujinkTs(); }
      if (m === 'iKortele') irasyk();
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
      pradeta: function () { return pradeta(A); }, skyrius: function (nr) { return skyrius(vertink(K(), A), A, K(), nr); }, nustatyk: function (B) { A = Object.assign(tuscia(), B); keisk(); } };
  }

  global.GP_TS_ZALIASIS = { mount: mount, tuscia: tuscia, vertink: vertink, punktai: punktai, skyrius: skyrius, sutarciai: sutarciai, sprendimas: sprendimas, isSprendimo: isSprendimo };
})(window);
