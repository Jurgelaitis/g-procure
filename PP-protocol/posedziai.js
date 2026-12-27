/* Komisijos posėdžių istorija (2026-12-27, naudotojo „Taip, įgyvendinkite“). Iki tol prie protokolo tilpo vienas posėdis: Komisijai tuo pačiu klausimu
   rinkantis dar kartą, naujas protokolas perrašydavo ankstesnio datą, sprendimus, balsavimą ir pasiūlymų eilę.

   Įrašas: `protocols[id]` - paskutinis posėdis (visas kitas kodas dirba su juo kaip anksčiau), `protocols[id].posedziai` - ankstesni, seniausias pirmas.
   Ankstesnis posėdis - tas pats protokolo įrašas ir `id` (juo pažymimi jo raštai: `n.posedis`). Papildomi laukai:
   - `sukurta` - kada sukurtas protokolas; `pirkimas` - tuometiniai pirkimo duomenys (Komisija, vertė ir kt.), kad senas protokolas vėliau nepasikeistų;
   - `buvo` - { forma, dalys }, su kuriais protokolas sukurtas, kai forma po to pakeista.
   Naujas posėdis, kol protokolas nesukurtas, - įrašas be `done`; tolesni protokolai tada remiasi ankstesniu (`galiojantis`).
   Funkcijos kviečiamos iš LITGRID_Generatorius_v3.html ir naudoja jo kintamuosius (currentPkId, DALIS ir kt.). */

let POSEDZIO_PK = null;   // rodomas ankstesnis posėdis: getProcurement grąžina šį vaizdą, saugojimas išjungtas

const yraIrasas = x => !!x && typeof x === 'object' && !Array.isArray(x);
const posedziai = pr => (pr && Array.isArray(pr.posedziai) ? pr.posedziai : []).filter(yraIrasas);
const posedzioLaukai = f => (yraIrasas(f) && yraIrasas(f.laukai) ? f.laukai : {});
const daliesForma = (x, k) => ((yraIrasas(x.dalys) && x.dalys[k]) || {}).forma;
// Protokolas toks, koks sukurtas (forma po to galėjo būti pakeista)
const kaipSukurta = x => yraIrasas(x.buvo) ? Object.assign({}, x, { forma: x.buvo.forma, dalys: x.buvo.dalys }) : x;
const daliesSvarstyta = (x, k) => { const f = daliesForma(x, k); return !!f && !/^(baigta|nesvarstoma)$/.test(posedzioLaukai(f)['#pf-dalis-busena'] || ''); };

// Posėdis, kurio sprendimai galioja: paskutinis su sukurtu protokolu (daliai - paskutinis, kuriame ji svarstyta); ankstesnių nėra - pats įrašas
function galiojantis(pr, k){
  const P = posedziai(pr);
  if (!P.length) return pr;
  return [pr, ...P.slice().reverse()].find(x => x.done && (!k || daliesSvarstyta(x, k))) || pr;
}
const VERTINIMO_EILUTES = {   // kas perkeliama į naują posėdį: sąrašas, vardas, faktai (ne sprendimai) ir kas laikoma atmetimu
  '.t-name': ['pf-tiekojai-tbody', ['t-ex', 't-inc', 't-tech', 't-note']], '.e-name': ['pf-eval-tbody', [], 'e-action'], '.kv-name': ['pf-kval-tbody', [], 'kv-sp'],
  '.par-name': ['pf-par-tbody', []], '.p31-name': ['pf-par31-tbody', []], '.d4-name': ['pf-d4-list', [], 'd4-vk'],
  '.d5-name': ['pf-d5-tbody', ['d5-ex', 'd5-inc', 'd5-tech', 'd5-note']], '.d6-name': ['pf-d6-list', [], 'd6-vk'], '.der-name': ['pf-der-list', []],
  '.gp-inv-name': ['pf-gp-inv-list', []], '.gp-name': ['pf-gp-tbody', ['gp-ex', 'gp-inc', 'gp-tech', 'gp-note']], '.d8-name': ['pf-d8-list', ['d8-ex', 'd8-inc'], 'd8-vk']
};
function posedzioEilutes(l){
  const out = [];
  Object.entries(VERTINIMO_EILUTES).forEach(([v, [sar, fakt, vk]]) => {
    for (let i = 0; i < FORMOS_MAX_EIL && (v + ':' + i) in l; i++) { const n = String(l[v + ':' + i] || '').trim(); if (n) out.push({ v, i, n, sar, fakt, vk: vk ? String(l[`.${vk}:${i}`] || '') : '' }); }
  });
  return out;
}
/* Tiekėjai, atmesti ankstesniuose to paties protokolo posėdžiuose: į naują posėdį neperkeliami ir į laimėtojo protokolo eilę nepatenka */
function posedziuAtmesti(pr, k){
  const M = new Map();
  posedziai(pr).map(kaipSukurta).filter(x => !k || daliesSvarstyta(x, k)).forEach(x => posedzioEilutes(posedzioLaukai(k ? daliesForma(x, k) : x.forma)).forEach(e => {
    if (!e.vk) return; const kv = ksVardas(e.n); if (e.vk === 'atmesti') M.set(kv, e.n); else M.delete(kv); }));
  return M;
}
// Pildomo laimėtojo protokolo naujas posėdis: eilėje nebelieka tiekėjų, kurie atmesti ankstesniame jo posėdyje
function eileBeAtmestu(pk, protocols, id, k){
  const s = id && LAIMETOJO_EILE[protokoloForma(pk, id)], A = s && posedziuAtmesti((pk.protocols || {})[id], k);
  if (A && A.size && protocols[s] && Array.isArray(protocols[s].eile)) protocols[s] = Object.assign({}, protocols[s], { eile: protocols[s].eile.filter(x => x && !A.has(ksVardas(x.tiekejas))) });
}
// Pirkimo vaizdas skaitymui: kiti protokolai - pagal galiojantį posėdį, `pildomas` - toks, koks yra. Nesaugoti (saugoma tik iš getProcurement)
function galiojantysPk(pk, pildomas){
  if (!pk || !pk.protocols || !Object.values(pk.protocols).some(x => posedziai(x).length)) return pk;
  const protocols = Object.fromEntries(Object.entries(pk.protocols).map(([id, x]) => [id, id === pildomas ? x : galiojantis(x)]));
  eileBeAtmestu(pk, protocols, pildomas, '');
  return Object.assign({}, pk, { protocols });
}

const pirkimoKopija = pk => { const x = Object.assign({}, pk); ['protocols', 'comments', 'priority', 'archived', 'archivedAt', 'lastAccessedAt'].forEach(k => delete x[k]); return JSON.parse(JSON.stringify(x)); };

/* Nauja forma iš ankstesnės: tiekėjai, kainos ir kiti faktai; sprendimai, eilė, laimėtojas, dalyviai ir balsavimas - ne */
function perkeltaForma(f, atmesti, data){
  const l = posedzioLaukai(f), laukai = {}, sarasai = {};
  posedzioEilutes(l).forEach(e => {
    if (atmesti.has(ksVardas(e.n))) return;
    const n = sarasai[e.sar] || 0; sarasai[e.sar] = n + 1; laukai[`${e.v}:${n}`] = e.n;
    e.fakt.forEach(k => { const r = l[`.${k}:${e.i}`]; if (r) laukai[`.${k}:${n}`] = r; });
    if (e.v === '.d4-name') Object.keys(l).forEach(k => { const m = /^(\.d4-dalis-[\w-]+):(\d+)$/.exec(k); if (m && Number(m[2]) === e.i) laukai[`${m[1]}:${n}`] = l[k]; });
  });
  return Object.keys(laukai).length ? { v: FORMOS_VERSIJA, data: new Date().toISOString(), sarasai, laukai, perkelta: { data, atmesti: [...atmesti.values()] } } : undefined;
}

// 4 protokole kaina rašoma tik eilėje, o eilė neperkeliama: įrašius tiekėją, kaina siūloma iš ankstesnio posėdžio (pildykKaina)
function ankstesneKaina(pk, id, vardas){
  for (const x of posedziai((pk.protocols || {})[id]).reverse().map(kaipSukurta)) {
    const l = posedzioLaukai(DALIS ? daliesForma(x, DALIS) : x.forma);
    for (let i = 0; i < FORMOS_MAX_EIL && ('.r-name:' + i) in l; i++) if (ksVardas(l['.r-name:' + i]) === ksVardas(vardas) && parseFloat(l['.r-ex:' + i]) > 0) return { ex: l['.r-ex:' + i], inc: l['.r-inc:' + i] };
  }
  return null;
}

function naujasPosedis(pkId, protoId){
  if (KURIAMA) return;
  irasykLaukianti();
  const pk = getProcurement(pkId), pr = pk && (pk.protocols || {})[protoId];
  if (!pr || !pr.done) return;
  const f = posedzioLaukai(pr.forma), naujaData = String(f['#pf-date'] || ''), keista = !!pr.formaPakeista;
  // Forma pakeista po sukūrimo: su vėlesne posėdžio data - tai jau naujo posėdžio duomenys, jie lieka; kitaip - pasakoma, kad pakeitimai nebus perkelti
  const visa = keista && /^\d{4}-\d{2}-\d{2}$/.test(naujaData) && naujaData > String(pr.date || '');
  if (keista && !visa && !confirm(`Po ${pr.date || 'ankstesnio'} posėdžio protokolo sukūrimo forma pakeista, bet protokolas iš naujo nesukurtas. Istorijoje liks sukurtas protokolas, į naują posėdį bus perkelti tik tiekėjai ir kainos, o kiti pakeitimai pašalinti. Tęsti?`)) return;
  const senas = Object.assign({}, kaipSukurta(pr), { id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), pirkimas: yraIrasas(pr.pirkimas) ? pr.pirkimas : pirkimoKopija(pk) });
  ['posedziai', 'buvo', 'formaPakeista', 'pranesimaiPasene'].forEach(k => delete senas[k]);
  const naujas = { posedziai: [...posedziai(pr), senas] };
  if (visa) { naujas.forma = pr.forma; if (pr.dalys) naujas.dalys = Object.fromEntries(Object.entries(pr.dalys).map(([k, x]) => [k, { forma: (x || {}).forma }])); }
  else if (yraIrasas(pr.dalys)) {
    naujas.dalys = {};   // baigta ar nesvarstyta dalis - be formos: atvėrus ji pildoma kaip pirmą kartą (baigta pažymima pati)
    Object.keys(pr.dalys).forEach(k => { const g = daliesSvarstyta(pr, k) && posedzioLaukai(daliesForma(pr, k))['#pf-dalis-busena'] !== 'negauta' && perkeltaForma(daliesForma(pr, k), posedziuAtmesti(naujas, k), pr.date); naujas.dalys[k] = g ? { forma: g } : {}; });
  } else naujas.forma = perkeltaForma(pr.forma, posedziuAtmesti(naujas), pr.date);
  pk.protocols[protoId] = naujas;
  saveProcurementData(pk.id, pk);
  if (((getProcurement(pkId).protocols || {})[protoId] || {}).done) return;   // neįrašyta (pranešta saugant)
  const st = loadNotifStore(); let sk = 0;
  (st[pkId] || []).forEach(n => { if (n.sourceProtocolId === protoId && !n.posedis) { n.posedis = senas.id; n.posedzioData = senas.date || ''; sk++; } });
  if (sk) saveNotifStore(st);
  logAudit('NEW_MEETING', pkId, { proto: protoId });
  openProtocol(pkId, protoId);
  if (visa) toast('Naujam posėdžiui palikta tai, ką įrašėte formoje po ankstesnio protokolo sukūrimo', 'ok');
}
// Pradėtas, bet nesukurtas posėdis atšaukiamas: ankstesnis grąžinamas toks, koks buvo
function atsaukPosedi(pkId, protoId){
  const pk = getProcurement(pkId), pr = pk && (pk.protocols || {})[protoId], P = posedziai(pr);
  if (!P.length || pr.done || KURIAMA) return;
  const a = P[P.length - 1];
  if (!confirm(`Atšaukti naują posėdį? Jam įrašyti duomenys bus pašalinti, o ${a.date || 'ankstesnio'} posėdžio protokolas liks toks, koks buvo.`)) return;
  clearTimeout(formosLaikmatis); formosLaikmatis = null;
  const { id, ...senas } = a;
  if (P.length > 1) senas.posedziai = P.slice(0, -1);
  pk.protocols[protoId] = senas;
  saveProcurementData(pk.id, pk);
  const st = loadNotifStore(); let sk = 0;
  (st[pkId] || []).forEach(n => { if (n.sourceProtocolId === protoId && n.posedis === id) { delete n.posedis; delete n.posedzioData; sk++; } });
  if (sk) saveNotifStore(st);
  logAudit('CANCEL_MEETING', pkId, { proto: protoId });
  openProcurement(pkId);
}

/* Naujam posėdžiui sukūrus protokolą - ankstesnių posėdžių dar neišsiųsti raštai tiekėjams, dėl kurių nuspręsta iš naujo, nebeaktualūs.
   Atsakymų į klausimus (2 protokolas) raštai lieka: kiekviename posėdyje - kiti klausimai. P - raštų planas ([{ d, b, r }]). */
function pasenePosedziuRastai(pk, protoId, P){
  if (/^[ADN]2$/.test(protoId)) return [];
  const pr = (pk.protocols || {})[protoId] || {};
  return (loadNotifStore()[pk.id] || []).filter(n => n.sourceProtocolId === protoId && n.posedis && !n.pakeistas && n.status === 'draft').filter(n => P.some(x => {
    if (x.d && (x.d.k !== n.dalis || x.b !== 'svarstoma')) return false;
    if (n.tiekejas == null && x.r.kurti.some(k => k.tId === n.templateId)) return true;
    const V = new Set(posedzioEilutes(posedzioLaukai(x.d ? daliesForma(pr, x.d.k) : pr.forma)).map(e => ksVardas(e.n)));
    return (n.tiekejas ? [n.tiekejas] : n.tiekejaiGroup || []).some(v => v && V.has(ksVardas(v)));
  })).map(n => n.id);
}
const posedzioRastai = (pkId, protoId, x) => (loadNotifStore()[pkId] || []).filter(n => n.sourceProtocolId === protoId && (n.posedis || '') === (x.id || '') && !n.pakeistas);

// Perspėjimai prieš kuriant (tvirtina žmogus). pk - tikras pirkimas, ne vaizdas
function posedzioPatikros(pk, protoId, data){
  const pr = (pk.protocols || {})[protoId] || {}, P = posedziai(pr), a = P[P.length - 1], out = [];
  if (pr.done && data && pr.date && data !== pr.date) out.push(`Posėdžio data pakeista iš ${pr.date} į ${data}. Jei Komisija rinkosi dar kartą, pirkimo puslapyje spauskite „Naujas posėdis tuo pačiu klausimu“ - kitaip ${pr.date} posėdžio protokolas bus pakeistas šiuo`);
  if (a && a.date && data && data < a.date) out.push(`Posėdžio data (${data}) ankstesnė už ankstesnio posėdžio tuo pačiu klausimu datą (${a.date})`);
  for (const p of getSequence(pk.type, pk)) {
    if (p.id === protoId) break;
    const x = (pk.protocols || {})[p.id], g = x && galiojantis(x);
    if (x && !x.done && g !== x && !/^[ADN]2$/.test(p.id)) out.push(`${p.num} protokolo naujas posėdis pradėtas, bet protokolas nesukurtas - remiamasi ${g.date || 'ankstesnio'} posėdžio sprendimais`);
  }
  return out;
}

// ── Rodymas ──
function posedzioSantrauka(pk, x){
  const viena = (l, eile) => {
    const E = posedzioEilutes(l), pagal = v => [...new Set(E.filter(e => e.vk === v).map(e => e.n))], T = [];
    const kl = Object.keys(l).filter(k => /^\.k-turinys:\d+$/.test(k) && String(l[k] || '').trim()).length;
    if (kl) T.push(`Klausimų: ${kl}`);
    [['kviesti', 'Kviečiami teikti pasiūlymą'], ['derybos', 'Kviečiami į derybas'], ['tikslinti', 'Prašoma patikslinti'], ['patikslinti', 'Prašoma patikslinti'], ['salinti', 'Prašoma pašalinti neatitikimą'], ['atmesti', 'Atmesta']]
      .forEach(([v, t]) => { const n = pagal(v); if (n.length) T.push(`${t}: ${n.join(', ')}`); });
    const e = (Array.isArray(eile) ? eile : []).filter(y => y && y.tiekejas);
    if (e.length) T.push('Pasiūlymų eilė: ' + e.map((y, i) => `${i + 1}. ${y.tiekejas}`).join(', '));
    const w = String(l['#pf-winner'] || l['#pf-winner-d8'] || '').trim();
    if (w) T.push((l['#pf-laim-veliau'] === true ? 'Galimas laimėtojas: ' : 'Laimėtojas: ') + w);
    if (!T.length && E.length) T.push('Tiekėjai: ' + [...new Set(E.map(y => y.n))].join(', '));
    return T.join('. ').replace(/([^.])$/, '$1.');
  };
  const s = kaipSukurta(x);
  if (!yraIrasas(s.dalys)) return [viena(posedzioLaukai(s.forma), s.eile)].filter(Boolean);
  return dalysPk(pk).map(d => { const f = daliesForma(s, d.k), b = posedzioLaukai(f)['#pf-dalis-busena'];
    return f ? `${d.nr} dalis - ` + (b === 'negauta' ? 'pasiūlymų negauta.' : daliesSvarstyta(s, d.k) ? viena(posedzioLaukai(f), s.dalys[d.k].eile) || 'svarstyta.' : 'nesvarstyta.') : ''; }).filter(Boolean);
}
function posedzioDalyviai(x){
  const l = posedzioLaukai(kaipSukurta(x).forma), D = Object.keys(l).filter(k => /^#pf-dalyvis-/.test(k)), V = Object.keys(l).filter(k => /^@pf-vote-\d+/.test(k));
  return [D.length ? `Dalyvavo ${D.filter(k => l[k] === true).length} iš ${D.length}` : '', l['#pf-vienbalsiai'] === true ? 'sprendimai priimti vienbalsiai' : l['#pf-ne-vienbalsiai'] === true && V.length ? 'balsuota ne vienbalsiai' : ''].filter(Boolean).join(' · ');
}
const posedzioFormaYra = x => { const s = kaipSukurta(x); return yraIrasas(s.forma) && yraIrasas(s.forma.laukai); };
function posedzioHtml(pk, protoId, x, nr, galioja, dabartinis){
  const R = posedzioRastai(pk.id, protoId, x), iss = R.filter(n => n.status === 'sent').length, info = [posedzioDalyviai(x), R.length ? `Raštai: ${R.length}, išsiųsta: ${iss}` : ''].filter(Boolean).join(' · ');
  const arg = `data-t="sss" data-a1="${hx(pk.id)}" data-a2="${hx(protoId)}" data-a3="${hx(x.id || '')}"`, pav = `${nr} posėdžio`;
  return `<li class="posedis"><div class="posedis-pav"><strong>${nr} posėdis · ${hx(x.date || 'data nenurodyta')}</strong>${galioja ? '<span class="badge badge-green">Galiojantys sprendimai</span>' : ''}</div>
    ${posedzioSantrauka(pk, x).map(t => `<p>${hx(t)}</p>`).join('')}${info ? `<p class="posedis-info">${hx(info)}</p>` : ''}
    <div class="posedis-mg">${posedzioFormaYra(x) ? `<button type="button" class="btn btn-secondary btn-sm" data-veiksmas="perziurekPosedi" ${arg} aria-label="Peržiūrėti ${pav} protokolą">Peržiūrėti</button><button type="button" class="btn btn-secondary btn-sm" data-veiksmas="atsisiuskPosedi" ${arg} aria-label="Atsisiųsti ${pav} protokolą (Word)">Atsisiųsti Word</button>`
      : '<span class="posedis-info">Protokolo duomenų įrankyje nėra - naudokite anksčiau atsisiųstą Word failą.</span>'}${dabartinis ? `<button type="button" class="btn btn-secondary btn-sm" data-veiksmas="openProtocol" data-t="ss" data-a1="${hx(pk.id)}" data-a2="${hx(protoId)}">Taisyti protokolą</button>` : ''}</div></li>`;
}
// Po protokolo eilute pirkimo puslapyje: vienas posėdis - tik naujo posėdžio mygtukas, keli - jų sąrašas (naujausias viršuje)
function posedziuHtml(pk, protoId){
  const pr = (pk.protocols || {})[protoId], P = posedziai(pr); if (!pr || (!pr.done && !P.length)) return '';
  const arg = `data-t="ss" data-a1="${hx(pk.id)}" data-a2="${hx(protoId)}"`, S = pr.done ? [...P, pr] : P, g = galiojantis(pr), nr = getSequence(pk.type, pk).find(p => p.id === protoId);
  const apacia = pr.done ? `<button type="button" class="btn btn-secondary btn-sm" data-veiksmas="naujasPosedis" ${arg}>+ Naujas posėdis tuo pačiu klausimu</button>${P.length ? '<p class="posedis-info">Tiekėjai ir kainos perkeliami iš paskutinio posėdžio. Sprendimai ir balsavimas įrašomi iš naujo.</p>' : ''}`
    : `<p><strong>${P.length + 1} posėdis · pildomas.</strong> Kol jo protokolas nesukurtas, galioja ankstesni sprendimai.</p><div class="posedis-mg"><button type="button" class="btn btn-secondary btn-sm" data-veiksmas="openProtocol" ${arg}>Tęsti pildymą</button><button type="button" class="btn btn-secondary btn-sm" data-veiksmas="atsaukPosedi" ${arg}>Atšaukti naują posėdį</button></div>`;
  return `<div class="posedziai" role="group" aria-label="${hx((nr ? nr.num : '') + ' protokolo posėdžiai')}">${pr.done ? '' : apacia}${P.length ? `<ol reversed>${S.map((x, i) => posedzioHtml(pk, protoId, x, i + 1, x === g, x === pr)).reverse().join('')}</ol>` : ''}${pr.done ? apacia : ''}</div>`;
}
const posedziuSk = n => n + ' ' + linksnis(n, 'posėdis', 'posėdžiai', 'posėdžių');
// Protokolo eilutės papildymas: posėdžių skaičius ir ar ankstesnis protokolas po to svarstytas iš naujo
function posedzioMeta(pk, protoId){
  const pr = (pk.protocols || {})[protoId] || {}, P = posedziai(pr), out = [];
  if (P.length) out.push(pr.done ? posedziuSk(P.length + 1) : `${P.length + 1} posėdis pildomas`);
  if (pr.done && pr.sukurta && !/^[ADN]2$/.test(protoId)) for (const p of getSequence(pk.type, pk)) {
    if (p.id === protoId) break;
    const x = (pk.protocols || {})[p.id] || {};
    if (x.done && posedziai(x).length && !/^[ADN]2$/.test(p.id) && String(x.sukurta || '') > String(pr.sukurta)) out.push(`sukurta prieš paskutinį ${p.num} protokolo posėdį - patikrinkite`);
  }
  return out.map(t => ' · ' + hx(t)).join('');
}
// Formos puslapio antraštėje - kurį posėdį žmogus pildo
function posedzioPastaba(pk, protoId){
  const pr = (pk.protocols || {})[protoId] || {}, P = posedziai(pr), arg = `data-t="ss" data-a1="${hx(pk.id)}" data-a2="${hx(protoId)}"`;
  if (pr.done) return `<div class="info-box" id="posedzio-pastaba" style="margin-top:10px">Taisote ${P.length ? `${P.length + 1} posėdžio ` : ''}(${hx(pr.date || 'data nenurodyta')}) protokolą. Jei Komisija tuo pačiu klausimu rinkosi dar kartą, pradėkite naują - ankstesnis protokolas liks istorijoje. <button type="button" class="btn btn-secondary btn-sm" data-veiksmas="naujasPosedis" ${arg}>+ Naujas posėdis</button></div>`;
  const a = P[P.length - 1];
  return a ? `<div class="info-box" id="posedzio-pastaba" style="margin-top:10px"><strong>${P.length + 1} posėdis tuo pačiu klausimu.</strong> Ankstesnio posėdžio (${hx(a.date || 'data nenurodyta')}) protokolas nekeičiamas - jį rasite pirkimo puslapyje.</div>` : '';
}
const perkeltaPastaba = p => `Iš ankstesnio posėdžio${p.data ? ' (' + p.data + ')' : ''} perkelti tiekėjai ir kainos. Sprendimus ir balsavimą įrašykite iš naujo, dalyvius patikrinkite.` + (Array.isArray(p.atmesti) && p.atmesti.length ? ` Neperkelti anksčiau atmesti: ${p.atmesti.map(String).join(', ')}.` : '');

/* Ankstesnio posėdžio protokolas - tas pats Word, kuriamas iš to posėdžio formos ir tuometinių pirkimo duomenų. Forma laikinai atkuriama toje pačioje
   vietoje; Word turinys surenkamas iškart (buildDocx iki pakavimo nelaukia), todėl iki pirmo „await“ viskas grąžinama. */
function posedzioIrasas(pk, protoId, id){ const pr = (pk.protocols || {})[protoId]; return !pr ? null : id ? posedziai(pr).find(x => x.id === id) || null : pr.done ? pr : null; }
function posedzioVaizdas(pk, protoId, x){
  const s = kaipSukurta(x), iki = String(x.sukurta || ''), protocols = {};
  // Kiti protokolai - tokie, kokie buvo tada: paskutinis posėdis, sukurtas ne vėliau
  Object.entries(pk.protocols || {}).forEach(([id, pr]) => { protocols[id] = (iki && [pr, ...posedziai(pr).slice().reverse()].find(y => y && y.done && y.sukurta && y.sukurta <= iki)) || galiojantis(pr); });
  protocols[protoId] = Object.assign({}, s, { posedziai: x.id ? posedziai(pk.protocols[protoId]).slice(0, posedziai(pk.protocols[protoId]).findIndex(y => y.id === x.id)) : posedziai(x) });
  const p = yraIrasas(x.pirkimas) && yraPirkimas(x.pirkimas) ? x.pirkimas : {};
  return JSON.parse(JSON.stringify(Object.assign({}, pk, p, { id: pk.id, protocols })));
}
function posedzioFailai(pkId, protoId, id){
  irasykLaukianti();
  const pk = getProcurement(pkId), x = pk && posedzioIrasas(pk, protoId, id); if (!x) throw new Error('posėdžio įrašas nerastas');
  const c = document.getElementById('proto-form-content'), buvo = [currentPkId, currentProtoId, DALIS], atideta = document.createDocumentFragment();
  atideta.append(...c.childNodes);
  try {
    const v = POSEDZIO_PK = posedzioVaizdas(pk, protoId, x); currentPkId = pkId; currentProtoId = protoId;
    DALIS = yraIrasas(v.protocols[protoId].dalys) && daliuProtokolas(v, protoId) ? dalysPk(v)[0].k : '';
    const proto = getSequence(v.type, v).find(p => p.id === protoId);
    pieskForma(c, v, proto);
    const data = document.getElementById('pf-date').value, nr = document.getElementById('pf-nr').value, vien = arVienbalsiai();
    return protokoloFailai().map(t => ({ tiekejas: t && t.vardas, vardas: GP_EKSPORTAS.failoVardas({ numeris: v.id, dokumentas: 'Protokolas-' + proto.num.replace('.', '_'), pavadinimas: t ? t.vardas : v.name, data: data || undefined, pletinys: 'docx' }),
      blob: protokoloFailas(t, galiojantysPk(v, protoId), proto, data, nr, vien) }));
  } finally {
    POSEDZIO_PK = null; [currentPkId, currentProtoId, DALIS] = buvo;
    c.replaceChildren(atideta);
  }
}
async function atsisiuskPosedi(pkId, protoId, id){
  try { for (const f of posedzioFailai(pkId, protoId, id)) { saveAs(await f.blob, f.vardas); await new Promise(r => setTimeout(r, 300)); } }
  catch (e) { console.error(e); toast('Protokolo sukurti nepavyko: ' + ((e && e.message) || e), 'error'); }
}
async function perziurekPosedi(pkId, protoId, id){
  const t = document.getElementById('preview-body-content');
  try {
    const F = posedzioFailai(pkId, protoId, id), D = [];
    for (const f of F) D.push((f.tiekejas ? `<h3 class="preview-tiekejas">Derybų protokolas: ${hx(f.tiekejas)}</h3>` : '') + perziurosGalva() + docxIHtml(await docxDalis(await f.blob, 'word/document.xml')));
    t.innerHTML = D.join('<hr>');
  } catch (e) { console.error(e); t.innerHTML = `<div class="warn-box">Protokolo parodyti nepavyko (${hx((e && e.message) || e)}).</div>`; }
  atverkPerziura(true);
}

// Importuojami pirkimai: ankstesni posėdžiai - tik objektai, su tomis pačiomis taisyklėmis kaip pats protokolas (importuojamasPirkimas)
function importuojamiPosedziai(x, valyk){
  if (x.posedziai != null) { if (Array.isArray(x.posedziai)) { x.posedziai = posedziai(x); x.posedziai.forEach(y => { delete y.posedziai; valyk(y); if (!/^[\w-]{1,40}$/.test(String(y.id || ''))) y.id = 'p' + Math.random().toString(36).slice(2, 12); }); } else delete x.posedziai; }
  ['pirkimas', 'buvo'].forEach(k => { if (x[k] != null && !yraIrasas(x[k])) delete x[k]; });
  if (x.sukurta != null && (typeof x.sukurta !== 'string' || x.sukurta.length > 40)) delete x.sukurta;
}
