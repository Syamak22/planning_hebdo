group("6. Dates");

function dateEvt(m) { return [m.lastEvent().name, m.lastEvent().s.selected_date]; }
test("jour suivant / précédent : squelette, état, event", function () {
  var m = mount();
  click(m.q(".ph-date-next"));
  ok(m.q(".ph-skeleton-row"), "squelette");
  eq(dateEvt(m), ["date_changed", "2027-03-10"]);
  click(m.q(".ph-date-prev")); click(m.q(".ph-date-prev"));
  eq(dateEvt(m), ["date_changed", "2027-03-08"]);
  eq(m.events.length, 3);
});
test("changement d'heure (mars et octobre) : jamais de jour sauté ou répété", function () {
  [new Date(2027, 2, 26), new Date(2027, 9, 29)].forEach(function (start) {
    var w = world(); w.date = start; var m = mount(w);
    var d = start.getDate();
    for (var i = 1; i <= 4; i++) {
      click(m.q(".ph-date-next"));
      var exp = new Date(start.getFullYear(), start.getMonth(), d + i);
      eq(m.states.selected_date, ymd(exp));
    }
    for (var j = 3; j >= 0; j--) {
      click(m.q(".ph-date-prev"));
      eq(m.states.selected_date, ymd(new Date(start.getFullYear(), start.getMonth(), d + j)));
    }
  });
});
test("calendrier : choisir un jour, changer de mois, d'année", function () {
  var w = world(); w.date = new Date(2027, 11, 15);
  var m = mount(w);
  click(m.q(".ph-date-label"));
  click(document.querySelector('.ph-cal-nav[data-cal-dir="1"]'));
  eq(document.querySelector(".ph-cal-month").textContent, "Janvier 2028");
  click(document.querySelector('[data-cal-d="5"]'));
  ok(!document.querySelector(".ph-cal"), "calendrier fermé");
  eq(dateEvt(m), ["date_changed", "2028-01-05"]);
});
test("calendrier : Échap et clic extérieur ferment sans event", async function () {
  var m = mount();
  click(m.q(".ph-date-label")); await tick(); key(document.body, "Escape");
  ok(!document.querySelector(".ph-cal"), "Échap");
  click(m.q(".ph-date-label")); await tick(); outside();
  ok(!document.querySelector(".ph-cal"), "clic extérieur");
  eq(m.events, []);
});
test("bouton Aujourd'hui", function () {
  var m = mount();
  click(m.q(".ph-today-btn"));
  eq(dateEvt(m), ["date_changed", ymd(new Date())]);
});
test("day_date n'écrase pas la date choisie ensuite dans le plugin", function () {
  var m = mount();
  click(m.q(".ph-date-next"));
  m.world.plan = []; m.update();
  eq(m.q(".ph-date-label").textContent, "Mercredi 10 mars 2027");
});
test("retour sur une date déjà vue : le planning réapparaît même sans changement de données", function () {
  var m = mount();
  click(m.q(".ph-date-next")); m.update();
  eq(m.rows("chantier"), 2);
});
test("changer de jour n'emporte pas une ligne non enregistrée", function () {
  var m = mount();
  click(m.q('[data-add-zone="bureau"]'));
  click(m.q(".ph-date-next")); m.world.plan = []; m.update();
  eq(m.rows("bureau"), 0);
});
// 9 mars : la base contient la ligne « Congés » = abs1
function nextDay(m, plan) { click(m.q(".ph-date-next")); m.world.plan = plan || []; m.update(); }
function dropAbs(m, name, motif) {
  drag(m.poolTag("equipiers", name), m.cell("absence", "equipier", motif || "Congés"));
  return m.lastEvent().s.row_id_drop;
}
function absRow(rowId, equipe, motif) { return { id: "p-" + rowId, type: "Absence", rowId: rowId, motif: motif || "Congés", equipe: equipe }; }

test("absence : un nouveau jour ne reprend pas le row_id du jour précédent", function () {
  var m = mount(); nextDay(m);
  var id = dropAbs(m, "Emma Roux");
  ok(id && id !== "abs1", "row_id_drop = " + id);
});
test("absence : rafraîchissement avec les données de l'ancien jour, puis les nouvelles", function () {
  var m = mount(); var old = m.world.plan;
  click(m.q(".ph-date-next")); m.update();
  m.world.plan = old.filter(function (p) { return p.type !== "Absence"; }); m.update();
  ok(dropAbs(m, "Emma Roux") !== "abs1", "row_id du 9 mars");
});
test("absence : le row_id de la base du nouveau jour est utilisé", function () {
  var m = mount(); nextDay(m, [absRow("abs2", ["u5"])]);
  eq(dropAbs(m, "Alice Martin"), "abs2");
});
test("absence : retour au jour d'origine, son row_id est repris", function () {
  var m = mount(); var old = m.world.plan;
  nextDay(m); dropAbs(m, "Emma Roux");
  click(m.q(".ph-date-prev")); m.world.plan = old; m.update();
  eq(dropAbs(m, "Emma Roux"), "abs1");
});
test("absence : deux dépôts avant la synchro gardent le même row_id, même après rafraîchissement", function () {
  var m = mount(); nextDay(m);
  var first = dropAbs(m, "Emma Roux");
  m.world.plan = [{ id: "x", type: "Bureau", rowId: "b1", equipe: ["u6"] }]; m.update();
  eq(dropAbs(m, "Alice Martin"), first);
});
test("absence : un motif différent a son propre row_id", function () {
  var m = mount(); nextDay(m);
  ok(dropAbs(m, "Emma Roux", "Congés") !== dropAbs(m, "Alice Martin", "Maladie"), "même row_id pour deux motifs");
});
test("absence : retirer quelqu'un après un changement de jour publie le row_id du jour affiché", function () {
  var m = mount(); nextDay(m, [absRow("abs2", ["u5"])]);
  click(m.tag("absence", "equipier", "Congés", "Emma Roux").querySelector(".ph-tag-rm"));
  eq(m.lastEvent().s.row_id_source, "abs2");
});

group("7. Duplication, impression, affichage TV");

async function chooseCopy(m, anchor) {
  click(anchor); await tick();
  click(document.querySelector('.ph-cal [data-cal-d="8"]')); await tick();
}
test("dupliquer tout le planning : calendrier, confirmation, event", async function () {
  var m = mount();
  await chooseCopy(m, m.q(".ph-copy-global"));
  ok(document.querySelector(".ph-copy-popover").textContent.indexOf("Lundi 8 mars 2027") !== -1);
  eq(m.events, [], "rien avant confirmation");
  click(document.querySelector(".ph-copy-popover-ok"));
  eq(m.eventNames(), ["copy_planning"]);
  eq([m.states.date_copy, m.states.copy_planning], ["2027-03-08", null]);
});
test("dupliquer une zone : copy_planning = option set de la zone", async function () {
  var m = mount();
  await chooseCopy(m, m.q('[data-cp-zone="atelier"]'));
  click(document.querySelector(".ph-copy-popover-ok"));
  eq(m.states.copy_planning, "Atelier");
});
test("duplication : Annuler et Échap ne déclenchent rien", async function () {
  var m = mount();
  await chooseCopy(m, m.q(".ph-copy-global"));
  click(document.querySelector(".ph-copy-popover-cancel"));
  await chooseCopy(m, m.q(".ph-copy-global"));
  key(document.body, "Escape");
  ok(!document.querySelector(".ph-copy-popover"));
  eq(m.events, []);
});
test("imprimer : la page contient le jour et toutes les zones", function () {
  var m = mount();
  var html = "", real = window.open;
  window.open = function () { return { document: { write: function (h) { html += h; }, close: function () {} } }; };
  try { click(m.q(".ph-print")); } finally { window.open = real; }
  ["Planning du Mardi 9 mars 2027", "Villa Moreau", "Alice Martin", "V01 - Alice Martin", "Prévoir échafaudage", "David Leroy"].forEach(function (s) {
    ok(html.indexOf(s) !== -1, "absent : " + s);
  });
});
test("imprimer avec fenêtre bloquée : pas de plantage", function () {
  var m = mount(), real = window.open;
  window.open = function () { return null; };
  try { click(m.q(".ph-print")); } finally { window.open = real; }
});
test("mode affichage : cartes, absences, aucun contrôle d'édition", function () {
  var w = world(); w.isDisplay = true; w.chantiers[0].tv = "MOREAU";
  var m = mount(w);
  eq(m.qa(".ph-tv-ch-card").length, 2);
  var txt = m.canvas.textContent;
  ["Mardi 9 mars 2027", "MOREAU", "V01 - Alice Martin", "David Leroy"].forEach(function (s) { ok(txt.indexOf(s) !== -1, "absent : " + s); });
  eq(m.qa("[draggable],.ph-addbtn,.ph-row-delete").length, 0);
});
test("mode affichage sans planning : message vide", function () {
  var w = world(); w.isDisplay = true; w.plan = [];
  ok(mount(w).canvas.textContent.indexOf("Aucun chantier planifié") !== -1);
});
test("passer d'édition à affichage et retour", function () {
  var m = mount();
  m.world.isDisplay = true; m.update(); ok(m.q(".ph-dv-wrap"));
  m.world.isDisplay = false; m.update(); ok(m.q(".ph-wrap") && !m.q(".ph-dv-wrap"));
});
