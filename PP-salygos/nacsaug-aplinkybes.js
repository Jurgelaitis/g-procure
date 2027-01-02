/* =====================================================================================================================
 * Nacionalinio saugumo aplinkybės ir deklaracija (GP_NACSAUG_APL; naudotojo sprendimas 2027-01-02).
 *
 * Nacionalinio saugumo reikalavimų atitikties deklaracija gali būti taikoma ne tik tada, kai BVPŽ kodas yra Vyriausybės sąraše, bet ir dėl
 * sandorio aplinkybių (Nacionaliniam saugumui užtikrinti svarbių objektų apsaugos įstatymas; numeris - teises-nuorodos.js
 * „sandorio_patikros_kriterijai“). 1 žingsnyje žmogus pažymi aplinkybes ir, kai kodas ne sąraše, pats atsako, ar deklaracijos reikalaus.
 * Aplinkybių pažymėjimas atsakymo neįrašo - įrankis tik primena.
 *
 *   GP_NACSAUG_APL.pazymetos()      -> [„...“] - pažymėtų aplinkybių trumpi pavadinimai
 *   GP_NACSAUG_APL.deklaracija()    -> "taip" | "ne" | "" - atsakymas, kai sąrašo BVPŽ kodų prekių ar paslaugų neperkama
 *   GP_NACSAUG_APL.pradzia(t)       -> SPS punkto „Atsižvelgiant į tai, kad Pirkimo objektas apima ... BVPŽ kodų prekes ar paslaugas“ (LT ar EN)
 *                                      tekstas be teiginio apie BVPŽ kodus; ne to punkto tekstui - ""
 *   GP_NACSAUG_APL.taikyk(paras, trinti) -> kiek pastraipų pakeista sugeneruotame dokumente (pašalinama ir išnaša su BVPŽ sąrašo nuoroda)
 *   GP_NACSAUG_APL.atnaujink({ taip, sarase }) - klausimų matomumas ir priminimas; kviečia bvpzAtnaujink()
 *
 * Grynas tekstas ir 1 žingsnio laukai; nieko nesiunčia ir nesaugo (laukus įsimena juodraštis).
 * ================================================================================================================== */
(function (root) {
  "use strict";
  var APLINKYBES = [
    { id: "nsapl-sistemos", t: "prieiga prie reikšmingų ryšių ir informacinių sistemų ar jų duomenų" },
    { id: "nsapl-projektas", t: "dalyvavimas ypatingos valstybinės svarbos ar valstybei svarbiame projekte" },
    { id: "nsapl-turtas", t: "nacionaliniam saugumui svarbių įrenginių ir turto eksploatavimas ar valdymas" }];
  // Keičiama tik teiginio dalis; „Pirkimo objektas susijęs su nacionaliniu saugumu“ - paties šablono žodžiai (SPS 2 skyrius)
  var PRADZIOS = [
    { re: /^(\s*Atsižvelgiant į tai, kad Pirkimo objektas )(apima VPĮ [^:]*?BVPŽ kodų prekes ar paslaugas,(?: dėl šių prekių ar paslaugų)?)(?= Tiekėjas užtikrina, kad:)/,
      tapo: "susijęs su nacionaliniu saugumu," },
    { re: /^(\s*(?:Taking into account|Considering) that the object of Procurement )(includes goods or services of the CPV codes [^:]*? for those goods or services,?)(?= the Supplier ensures, that:)/,
      tapo: "is related to national security," }];
  var el = function (id) { return root.document && root.document.getElementById(id); };
  function vieta(t) {
    for (var i = 0; i < PRADZIOS.length; i++) {
      var m = PRADZIOS[i].re.exec(String(t || ""));
      if (m) return { start: m[1].length, end: m[1].length + m[2].length, tekstas: PRADZIOS[i].tapo };
    }
    return null;
  }
  function pradzia(t) { var v = vieta(t); return v ? String(t).slice(0, v.start) + v.tekstas + String(t).slice(v.end) : ""; }
  function pazymetos() { return APLINKYBES.filter(function (a) { var e = el(a.id); return !!(e && e.checked); }).map(function (a) { return a.t; }); }
  function deklaracija() { var e = root.document && root.document.querySelector("input[name=nsdekl]:checked"); return e ? e.value : ""; }
  function taikyk(paras, trinti) {
    var n = 0;
    (paras || []).forEach(function (p, i) {
      if (!p || (trinti && trinti.has(i))) return;
      var v = vieta(GPDocx.paraText(p));
      if (!v || !GPGen.keisti(paras, i, [v])) return;
      GPDocx.els(p, "footnoteReference").forEach(function (f) { var r = f.parentNode; if (r && r.localName === "r") r.parentNode.removeChild(r); });
      n++;
    });
    return n;
  }
  /* o.taip - pirkimas susijęs su nacionaliniu saugumu; o.sarase - atsakymas, ar perkamos sąrašo prekės ar paslaugos ("taip" | "ne" | "") */
  function atnaujink(o) {
    var a = el("nsaplQ"), d = el("nsdeklQ"), info = el("nsdeklInfo");
    if (!a || !d) return;
    a.classList.toggle("hid", !o.taip);
    d.classList.toggle("hid", !(o.taip && o.sarase === "ne"));
    var P = pazymetos(), x = deklaracija();
    var t = x ? "" : P.length ? "Pažymėta sandorio aplinkybė (" + P.join("; ") + "), todėl deklaracija gali būti reikalinga. Atsakykite „Taip“ arba „Ne“."
      : "Neatsakius deklaracijos nereikalaujama - SPS punktas ir priedas pašalinami.";
    if (info.textContent !== t) info.textContent = t;
    info.hidden = !t;
  }
  root.GP_NACSAUG_APL = { APLINKYBES: APLINKYBES, pazymetos: pazymetos, deklaracija: deklaracija, pradzia: pradzia, taikyk: taikyk, atnaujink: atnaujink };
})(typeof window !== "undefined" ? window : this);
