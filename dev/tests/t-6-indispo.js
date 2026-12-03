group("Indisponibilités véhicules");

// Jour affiché : mardi 9 mars 2027. d(jour, heure, minute) en mars 2027.
function d(j, h, mi) { return new Date(2027, 2, j, h || 0, mi || 0); }
function withIndispo(periodes, extra) {
  var w = world();
  w.indispo = periodes.map(function (p) { return { veh: p[2] || "v1", debut: p[0], fin: p[1], dispo: p[3], titre: p[4] }; });
  if (extra) extra(w);
  return mount(w);
}
function pill(m) {
  var t = m.tag("chantier", "vehicule", 0, "AB-123-CD");
  var p = t.querySelector(".ph-indispo-pill");
  return p ? [p.textContent, t.innerHTML.indexOf("line-through") !== -1] : null;
}
// [libellé, périodes, attendu : [pastille, barré] ou null]
[
  ["toute la journée : barré, date et heure de retour", [[d(1, 14), d(20, 8)]], ["indispo jusqu’au 20/03 08h", true]],
  ["fin dans la journée", [[d(1, 14), d(9, 8)]], ["dispo dès 08h", false]],
  ["début dans la journée", [[d(9, 14, 30), d(12, 17)]], ["dispo jusqu’à 14h30", false]],
  ["début et fin le même jour", [[d(9, 10), d(9, 12)]], ["indispo de 10h à 12h", false]],
  ["fin à 00:00 le jour même = journée entière", [[d(1), d(9)]], ["indispo jusqu’au 09/03", true]],
  ["début et fin à 00:00 le jour même", [[d(9), d(9)]], ["indispo jusqu’au 09/03", true]],
  ["sans date de fin", [[d(1, 8), null]], ["indispo", true]],
  ["terminée la veille : disponible", [[d(1), d(8, 18)]], null],
  ["commence le lendemain : disponible", [[d(10, 8), d(12, 8)]], null],
  ["deux périodes qui se suivent : retour de la dernière", [[d(1, 8), d(9, 12)], [d(9, 12), d(15, 9)]], ["indispo jusqu’au 15/03 09h", true]],
  ["deux créneaux dans la journée", [[d(9, 14), d(9, 16)], [d(9, 8), d(9, 10)]], ["indispo de 08h à 10h et de 14h à 16h", false]],
  ["aucune date : ignorée", [[null, null]], null],
].forEach(function (c) {
  test(c[0], function () { eq(pill(withIndispo(c[1])), c[2]); });
});

test("pool et sélecteur de véhicule affichent la pastille", function () {
  var m = withIndispo([[d(9, 10), d(9, 12), "v3"]]);
  eq(m.poolTag("vehicules", "IJ-789-KL").querySelector(".ph-indispo-pill").textContent, "indispo de 10h à 12h");
});
test("affichage TV", function () {
  var m = withIndispo([[d(1, 14), d(9, 8)]], function (w) { w.isDisplay = true; });
  eq(m.q(".ph-tv-ch-card-sec-veh .ph-indispo-pill").textContent, "dispo dès 08h");
});
test("changement de jour : la pastille suit la date affichée", function () {
  var m = withIndispo([[d(1, 14), d(10, 8)]]);
  eq(pill(m), ["indispo jusqu’au 10/03 08h", true]);
  click(m.q(".ph-date-next")); m.update();
  eq(pill(m), ["dispo dès 08h", false]);
});
test("modification de l'heure seule : le planning se met à jour", function () {
  var m = withIndispo([[d(1, 14), d(9, 8)]]);
  m.world.indispo[0].fin = d(9, 11); m.update();
  eq(pill(m), ["dispo dès 11h", false]);
});

// Pastilles du véhicule : [heures d'indispo, intitulé d'indispo, interventions (dispo), barré]
function pills(m) {
  var t = m.tag("chantier", "vehicule", 0, "AB-123-CD");
  function txt(c) { var p = t.querySelector(c); return p ? p.textContent : null; }
  return [txt(".ph-indispo-pill"), txt(".ph-indispo-titre"),
    Array.prototype.map.call(t.querySelectorAll(".ph-intervention-pill"), function (p) { return p.textContent; }),
    t.innerHTML.indexOf("line-through") !== -1];
}
function p(debut, fin, dispo, titre) { return [debut, fin, "v1", dispo, titre]; }
[
  ["disponible : intitulé et heures en bleu, plaque normale", [p(d(9, 10), d(9, 12), true, "Pneus")], [null, null, ["🔧 10h à 12h · Pneus"], false]],
  ["disponible toute la journée : intitulé sans heure", [p(d(1, 8), d(20, 8), true, "Pneus")], [null, null, ["🔧 Pneus"], false]],
  ["disponible, commence dans la journée", [p(d(9, 14), d(12, 8), true, "Pneus")], [null, null, ["🔧 dès 14h · Pneus"], false]],
  ["disponible, finit dans la journée", [p(d(1, 8), d(9, 14), true, "Pneus")], [null, null, ["🔧 jusqu’à 14h · Pneus"], false]],
  ["disponible sans intitulé : rien", [p(d(9, 10), d(9, 12), true)], [null, null, [], false]],
  ["disponible, début = fin", [p(d(9, 14), d(9, 14), true, "Vidange")], [null, null, ["🔧 14h · Vidange"], false]],
  ["indisponible, début = fin", [p(d(9, 14), d(9, 14), false, "Vidange")], ["indispo à 14h", "Vidange", [], false]],
  ["début = fin la veille : rien", [p(d(8, 14), d(8, 14), false, "Vidange")], [null, null, [], false]],
  ["indisponible avec intitulé", [p(d(1, 8), d(20, 8), false, "Embrayage")], ["indispo jusqu’au 20/03 08h", "Embrayage", [], true]],
  ["une indispo et une intervention dispo le même jour", [p(d(9, 10), d(9, 12), false, "Pare-brise"), p(d(9, 14), d(9, 15), true, "Autoradio")],
    ["indispo de 10h à 12h", "Pare-brise", ["🔧 14h à 15h · Autoradio"], false]],
  ["point à la fin d’une période : pas répété", [p(d(9, 10), d(9, 12), false), p(d(9, 12), d(9, 12), false)], ["indispo de 10h à 12h", null, [], false]],
  ["intitulé avec « < » affiché tel quel", [p(d(9, 10), d(9, 12), true, "Lot <A>")], [null, null, ["🔧 10h à 12h · Lot <A>"], false]],
].forEach(function (c) {
  test(c[0], function () { eq(pills(withIndispo(c[1])), c[2]); });
});
test("modification de l’intitulé seul : le planning se met à jour", function () {
  var m = withIndispo([p(d(9, 10), d(9, 12), true, "Pneus")]);
  m.world.indispo[0].titre = "Freins"; m.update();
  eq(pills(m)[2], ["🔧 10h à 12h · Freins"]);
});
test("impression : heures, intitulés, intitulé échappé", function () {
  var m = withIndispo([p(d(9, 10), d(9, 12), false, "Pare-brise"), p(d(9, 14), d(9, 15), true, "Lot <A>")]);
  var html = "", real = window.open;
  window.open = function () { return { document: { write: function (h) { html += h; }, close: function () {} } }; };
  try { click(m.q(".ph-print")); } finally { window.open = real; }
  ok(html.indexOf("indispo de 10h à 12h") !== -1, "heures");
  ok(html.indexOf("Pare-brise") !== -1, "intitulé");
  ok(html.indexOf("14h à 15h · Lot &lt;A&gt;") !== -1, "intervention");
});
