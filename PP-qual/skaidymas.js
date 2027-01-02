/* PP-qual: įklijuotų kvalifikacijos reikalavimų skaidymas be DI (GP_QUAL_SKAIDYMAS, 2027-01-02). Kai teksto siųsti į DI negalima ar nenorima,
   patikra taisyklėmis vis tiek turi veikti. Skaidoma tik pagal teksto numeraciją („1.“, „2.“ iš eilės eilutės pradžioje; „2.1.“ - to paties
   reikalavimo dalis), be jos - pagal tuščias eilutes; nieko neperrašoma ir nepraleidžiama. Dokumentai - nuo eilutės „PATEIKIAMA:“.
   skaidyk(tekstas) -> [{ text, evidence, category, numeris }]
   dalis(tekstas) -> { tekstas, lentele, dokumentas }: iš viso dokumento (SPS) paimama tik kvalifikacijos reikalavimų lentelė - nuo jos antraštės
   iki kito dokumento punkto; `dokumentas` - įklijuotas visas dokumentas su turiniu, o lentelės jame nerasta (skaidyti negalima). */
(function (global) {
  'use strict';
  const KAT = [
    ['D', /iso\s*(?:9001|14001|45001|27001|50001)|emas|vadybos\s+sistem/iu],
    ['B', /pajam|apyvart|likvidum|mokumo|finansin|draudim/iu],
    ['C', /specialist|vadov|darbuotoj|kompetencij|patirt|įvykd|sutar[tč]/iu],
    ['A', /teis[ęė]\s+(?:\p{L}+\s+){0,3}(?:vykdyti|verstis|užsiimti|teikti|atlikti)|veikl|licencij|atestat/iu]
  ];
  // „turi turėti teisę vykdyti ...“ - teisė, nors tame pačiame tekste minimi darbuotojai ar atestatai
  const TEISE = /(?:tiekėj|rangov)\p{L}*\s+(?:privalo|turi)\s+turėti\s+teisę/iu;
  function kategorija(t) {
    if (TEISE.test(t)) return 'A';
    const k = KAT.find(function (x) { return x[1].test(t); });
    return k ? k[0] : 'C';
  }
  function eilute(nr, eil) {
    const t = eil.join('\n').trim(), m = /(?:^|\n|[.;)]\s+)(PATEIKIAM[AI]\s*:|Pateikiami dokumentai\s*:)/u.exec(t);
    // „... paskirti Lietuvos PATEIKIAMA:“ sakinio viduryje - PDF lentelės stulpeliai susipynę: neskaidoma, visas tekstas lieka reikalavimu
    const r = m ? m.index + m[0].length - m[1].length : t.length, text = t.slice(0, r).trim();
    return { numeris: nr, text: text || t, evidence: m && text ? t.slice(r).trim() : '', category: kategorija(text || t) };
  }
  function skaidyk(tekstas) {
    const eil = String(tekstas || '').replace(/\r/g, '').split('\n'), dalys = [];
    let paskutinis = 0, dab = null, pries = [];
    eil.forEach(function (e) {
      const m = /^\s*(\d{1,2})[.)](?!\d)\s*(.*)$/.exec(e);
      if (m && +m[1] === paskutinis + 1 && (!m[2] || /^[\p{Lu}„"]/u.test(m[2]))) {
        paskutinis = +m[1]; dab = { nr: m[1], eil: m[2] ? [m[2]] : [] }; dalys.push(dab); return;
      }
      (dab ? dab.eil : pries).push(e);
    });
    if (dalys.length >= 2 || (dalys.length && !pries.join('').trim())) {
      const out = dalys.filter(function (d) { return d.eil.join('').trim(); }).map(function (d) { return eilute(d.nr, d.eil); });
      const p = pries.join('\n').trim();
      if (p.split(/\s+/).length > 12) out.unshift(eilute('', [p]));      // ilgas tekstas prieš pirmą numerį - atskiras reikalavimas, ne praleidžiamas
      return out;
    }
    return String(tekstas || '').split(/\n\s*\n/).map(function (x) { return x.trim(); }).filter(Boolean).map(function (x) { return eilute('', [x]); });
  }
  const ANTRASTE = /^\s*(?:eil\.?\s*nr\.?\s*)?(?:tiekėj\p{L}*\s+)?kvalifikacijos\s+reikalavim\p{L}*.*(?:dokument|įrodym)\p{L}*.*$/iu;
  function dalis(tekstas) {
    const eil = String(tekstas || '').replace(/\r/g, '').split('\n');
    let nuo = -1, iki = eil.length, dab = 0, sub = 0;
    for (let i = 0; i < eil.length && nuo < 0; i++)
      if (ANTRASTE.test(eil[i]) && eil.slice(i + 1, i + 5).some(function (e) { return /^\s*1[.)](?!\d)/.test(e); })) nuo = i + 1;
    if (nuo < 0) return { tekstas: String(tekstas || ''), lentele: false, dokumentas: eil.filter(function (e) { return /\.{8,}\s*\d+\s*$/.test(e); }).length >= 3 };
    for (let i = nuo; i < eil.length; i++) {
      const p = /^\s*(\d{1,2})\.(\d{1,2})\.?\s+(\S)/.exec(eil[i]), m = /^\s*(\d{1,2})[.)](?!\d)/.exec(eil[i]);
      if (p) {
        if (+p[1] === dab && +p[2] === sub + 1) { sub++; continue; }              // „2.1.“, „2.2.“ - to paties reikalavimo dalys
        if (/\p{Lu}/u.test(p[3])) { iki = i; break; }                            // „3.2. Kai ...“ - kitas dokumento punktas
      } else if (m && +m[1] === dab + 1) { dab++; sub = 0; }
    }
    return { tekstas: eil.slice(nuo, iki).join('\n').trim(), lentele: true, dokumentas: false };
  }
  global.GP_QUAL_SKAIDYMAS = { dalis: dalis, skaidyk: skaidyk, kategorija: kategorija };
})(window);
