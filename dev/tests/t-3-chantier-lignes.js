group("4. Chantiers, atelier, absences");

test("glisser un chantier du pool du jour vers une ligne", function () {
  var w = world(); w.plan[1].cha = [];
  var m = mount(w);
  drag(m.poolTag("chantier", "Résidence Les Pins"), m.cell("chantier", "chantiers", 1));
  eq(m.names("chantier", "chantiers", 1), ["Résidence Les Pins"]);
  eq(m.pool("chantier"), []);
  var s = m.lastEvent().s;
  eq([s.tag_chantier, s.drop_zone, s.row_id_drop], ["Résidence Les Pins", "Chantier", "r2"]);
});
test("un chantier atelier ne va pas en zone chantier ni transport", function () {
  var w = world(); w.plan.push({ id: "t", type: "Transport", rowId: "t" });
  var m = mount(w);
  drag(m.poolTag("⚙️ K2", "Mairie de Lunel"), m.cell("chantier", "chantiers", 0));
  drag(m.poolTag("⚙️ K2", "Mairie de Lunel"), m.cell("transport", "chantiers", 0));
  eq(m.events, []);
});
test("pool Livraison : accepté en transport, commentaire atelier suivi", function () {
  var w = world(); w.atelierPla[2].com = "Hayon"; w.plan.push({ id: "t", type: "Transport", rowId: "t" });
  var m = mount(w);
  drag(m.poolTag("🚚 Livraison", "Loft Gambetta"), m.cell("transport", "chantiers", 0));
  eq(m.names("transport", "chantiers", 0), ["Loft Gambetta"]);
  ok(m.tag("transport", "chantiers", 0, "Loft Gambetta").querySelector('[data-tip="Commentaire · Hayon"]'));
  eq(m.pool("🚚 Livraison"), []);
});
test("pool atelier vers ligne atelier : le poste suit le pool", function () {
  var w = world(); w.plan.push({ id: "a", type: "Atelier", rowId: "a", poste: "K2" });
  var m = mount(w);
  drag(m.poolTag("🏭 Fabrication", "École Pasteur"), m.cell("atelier", "chantiers", 0));
  ok(m.q(".ph-poste-trigger").textContent.indexOf("Fabrication") !== -1);
  eq([m.lastEvent().s.poste_atelier, m.lastEvent().s.row_id_drop], ["Fabrication", "a"]);
});
test("✕ sur un chantier atelier : il revient dans SON pool", function () {
  var w = world(); w.plan.push({ id: "a", type: "Atelier", rowId: "a", cha: ["c3"], poste: "K2" });
  var m = mount(w);
  eq(m.pool("⚙️ K2"), []);
  click(m.tag("atelier", "chantiers", 0, "Mairie de Lunel").querySelector(".ph-tag-rm"));
  eq(m.pool("⚙️ K2"), ["Mairie de Lunel"]);
});
test("changer le poste atelier par le menu", function () {
  var w = world(); w.plan.push({ id: "a", type: "Atelier", rowId: "a", poste: "K2" });
  var m = mount(w);
  click(m.q(".ph-poste-trigger"));
  eq(m.q(".ph-poste-menu").style.display, "block");
  click(m.q('[data-poste-val="Finition K2"]'));
  eq(m.eventNames(), ["poste_changed"]);
  var s = m.lastEvent().s;
  eq([s.poste_atelier, s.row_id_drop, s.drop_zone], ["Finition K2", "a", "Atelier"]);
});
test("picker chantier : recherche, ajout, déjà ajouté inactif, aucun résultat", function () {
  var m = mount();
  click(m.cell("chantier", "chantiers", 0));
  eq(m.pickerItems().length, 5);
  var search = m.picker().querySelector(".ph-cp-search");
  type(search, "zzz");
  ok(m.picker().textContent.indexOf("Aucun résultat") !== -1);
  type(search, "école");
  m.pick("École Pasteur");
  eq(m.names("chantier", "chantiers", 0), ["Villa Moreau", "École Pasteur"]);
  var s = m.lastEvent().s;
  eq([s.tag_chantier, s.row_id_drop, s.source_zone], ["École Pasteur", "r1", null]);
  var n = m.events.length;
  m.pick("Villa Moreau");
  eq(m.events.length, n, "un chantier déjà ajouté ne redéclenche rien");
});
bug("picker chantier : le texte recherché reste après un ajout ou un re-rendu", function () {
  var m = mount();
  click(m.cell("chantier", "chantiers", 0));
  type(m.picker().querySelector(".ph-cp-search"), "école");
  m.world.plan[0].com = "x"; m.update();
  eq(m.picker().querySelector(".ph-cp-search").value, "école");
});
bug("poste_type_mapping personnalisé : le poste auto suit la property (et non des noms écrits en dur)", function () {
  var w = world();
  w.atelierTypes = ["Machine", "🚚 Livraison"]; w.atelierPla = [{ type: "Machine", cha: "c3" }];
  w.postes = ["CN", "Autre"]; w.mappings.poste = "Autre/Rien,CN/Machine";
  w.plan = [{ id: "a", type: "Atelier", rowId: "a", poste: "Autre" }];
  var m = mount(w);
  drag(m.poolTag("Machine", "Mairie de Lunel"), m.cell("atelier", "chantiers", 0));
  eq(m.lastEvent().s.poste_atelier, "CN");
});
bug("« Fermer tous les pools » ferme aussi les pools atelier et livraison", function () {
  var m = mount();
  var btn = function () { click(m.q(".ph-pools-toggle")); };
  btn(); btn(); // tout ouvrir puis tout fermer
  eq(m.qa("[data-pool-key]").map(function (p) { return p.dataset.poolKey; }), []);
});
test("pools : replier / déplier un pool", function () {
  var m = mount();
  ok(!m.q('[data-pool-key="equipiers"]'), "replié au départ");
  click(m.q('[data-pool-toggle="equipiers"]')); ok(m.q('[data-pool-key="equipiers"]'));
  click(m.q('[data-pool-toggle="equipiers"]')); ok(!m.q('[data-pool-key="equipiers"]'));
});
test("absence : glisser du pool vers un motif sans ligne existante crée un row_id stable", function () {
  var m = mount();
  drag(m.poolTag("equipiers", "Emma Roux"), m.cell("absence", "equipier", "Maladie"));
  var first = m.lastEvent().s;
  eq([first.tag_user, first.motif_absence, first.drop_zone], ["Emma Roux", "Maladie", "Absence"]);
  ok(first.row_id_drop.length > 5, "row_id généré");
  drag(m.poolTag("equipiers", "Farid Benali"), m.cell("absence", "equipier", "Maladie"));
  eq(m.lastEvent().s.row_id_drop, first.row_id_drop);
});
test("absence vers chantier, puis retrait par ✕", function () {
  var m = mount();
  drag(m.tag("absence", "equipier", "Congés", "David Leroy"), m.cell("chantier", "equipier", 0));
  var s = m.lastEvent().s;
  eq([s.source_zone, s.row_id_source, s.row_id_drop], ["Absence", "abs1", "r1"]);
  drag(m.tag("chantier", "equipier", 0, "David Leroy"), m.cell("absence", "equipier", "Congés"));
  click(m.tag("absence", "equipier", "Congés", "David Leroy").querySelector(".ph-tag-rm"));
  eq(m.lastEvent().s.row_id_source, "abs1");
  ok(m.pool("equipiers").indexOf("David Leroy") !== -1);
});

group("5. Lignes, commentaires, suppression");

test("ajouter une ligne dans chaque zone (aucun event)", function () {
  var m = mount();
  ["chantier", "transport", "atelier", "bureau"].forEach(function (z) { click(m.q('[data-add-zone="' + z + '"]')); });
  eq([m.rows("chantier"), m.rows("transport"), m.rows("atelier"), m.rows("bureau")], [3, 1, 1, 1]);
  eq(m.events, []);
});
test("une nouvelle ligne publie un row_id, le même à chaque action", function () {
  var m = mount();
  click(m.q('[data-add-zone="bureau"]'));
  drag(m.poolTag("equipiers", "Emma Roux"), m.cell("bureau", "equipier", 0));
  var id = m.lastEvent().s.row_id_drop;
  ok(id.length > 5);
  drag(m.poolTag("equipiers", "Farid Benali"), m.cell("bureau", "equipier", 0));
  eq(m.lastEvent().s.row_id_drop, id);
  eq(m.lastEvent().s.drop_zone, "Bureau");
});
test("commentaire : Entrée enregistre et publie", function () {
  var m = mount();
  click(m.q('[data-cm-zone="chantier"][data-cm-row="1"]'));
  var inp = m.q('[data-cm-zone="chantier"][data-cm-row="1"] input');
  inp.value = "Arrivée 7h30"; key(inp, "Enter");
  eq(m.eventNames(), ["add_commentaire"]);
  var s = m.lastEvent().s;
  eq([s.commentaire, s.row_id_drop, s.drop_zone], ["Arrivée 7h30", "r2", "Chantier"]);
});
test("commentaire : Échap annule, aucun event", function () {
  var m = mount();
  var sel = '[data-cm-zone="chantier"][data-cm-row="0"]';
  click(m.q(sel));
  var inp = m.q(sel + " input"); inp.value = "autre chose"; key(inp, "Escape");
  eq(m.events, []);
  ok(m.q(sel).textContent.indexOf("Prévoir échafaudage") !== -1);
});
test("commentaire avec guillemets et chevrons : affiché tel quel", function () {
  var m = mount();
  var sel = '[data-cm-zone="chantier"][data-cm-row="1"]';
  click(m.q(sel));
  var inp = m.q(sel + " input"); inp.value = 'Dalle <20cm> "RDC" & étage'; key(inp, "Enter");
  eq(m.q(sel + " span").textContent, 'Dalle <20cm> "RDC" & étage');
});
bug("commentaire : ouvrir puis quitter sans rien changer ne déclenche pas add_commentaire", function () {
  var m = mount();
  var sel = '[data-cm-zone="chantier"][data-cm-row="0"]';
  click(m.q(sel)); m.q(sel + " input").blur();
  eq(m.events, []);
});
bug("commentaire en cours de saisie : un re-rendu Bubble n'enregistre pas le texte à moitié tapé", function () {
  var m = mount();
  var sel = '[data-cm-zone="chantier"][data-cm-row="1"]';
  click(m.q(sel));
  m.q(sel + " input").value = "Arriv";
  m.world.plan[0].com = "x"; m.update();
  eq(m.events, [], "events déclenchés");
});
test("supprimer une ligne : confirmation puis row_deleted", async function () {
  var m = mount();
  click(m.q('.ph-row-delete[data-del-zone="chantier"][data-del-row="0"]'));
  ok(m.q(".ph-del-confirm"));
  eq(m.events, [], "rien avant confirmation");
  click(m.q(".ph-del-confirm-yes"));
  eq(m.rows("chantier"), 1);
  eq(m.eventNames(), ["row_deleted"]);
  eq(m.lastEvent().s.row_id_source, "r1");
});
test("suppression : Annuler, clic extérieur et Échap ne suppriment rien", async function () {
  var m = mount();
  var del = function () { click(m.q('.ph-row-delete[data-del-zone="chantier"][data-del-row="0"]')); return tick(); };
  await del(); click(m.q(".ph-del-confirm-no")); ok(!m.q(".ph-del-confirm"), "Annuler");
  await del(); outside(); ok(!m.q(".ph-del-confirm"), "clic extérieur");
  await del(); key(document.body, "Escape"); ok(!m.q(".ph-del-confirm"), "Échap");
  eq([m.rows("chantier"), m.events.length], [2, 0]);
});
test("suppression : Entrée confirme, une seule fois", async function () {
  var m = mount();
  click(m.q('.ph-row-delete[data-del-zone="chantier"][data-del-row="1"]')); await tick();
  key(document.body, "Enter"); key(document.body, "Enter");
  eq(m.eventNames(), ["row_deleted"]);
  eq(m.lastEvent().s.row_id_source, "r2");
});
test("une seule confirmation de suppression à la fois", async function () {
  var m = mount();
  click(m.q('.ph-row-delete[data-del-zone="chantier"][data-del-row="0"]')); await tick();
  click(m.q('.ph-row-delete[data-del-zone="chantier"][data-del-row="1"]'));
  eq(m.qa(".ph-del-confirm").length, 1);
});
bug("supprimer une ligne remet tout de suite son équipe et son véhicule dans les pools", function () {
  var m = mount();
  click(m.q('.ph-row-delete[data-del-zone="chantier"][data-del-row="0"]'));
  click(m.q(".ph-del-confirm-yes"));
  ok(m.pool("equipiers").indexOf("Alice Martin") !== -1, "équipier absent du pool");
  ok(m.pool("vehicules").indexOf("AB-123-CD") !== -1, "véhicule absent du pool");
});
test("raccourci vers le module : état et event", function () {
  var m = mount();
  click(m.q('[data-go-zone="atelier"]'));
  eq(m.eventNames(), ["go_to_module"]);
  eq(m.lastEvent().s.raccourci_module, "Atelier");
  ok(!m.q('[data-go-zone="bureau"]'), "pas de raccourci bureau");
});
