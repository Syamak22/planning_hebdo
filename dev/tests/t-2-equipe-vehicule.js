group("2. Équipiers et sous-traitants");

test("glisser un équipier du pool vers une ligne : écran et états Bubble", function () {
  var m = mount();
  drag(m.poolTag("equipiers", "Emma Roux"), m.cell("chantier", "equipier", 1));
  eq(m.names("chantier", "equipier", 1), ["Chloé Durand", "Emma Roux"]);
  eq(m.pool("equipiers"), ["Farid Benali"]);
  eq(m.eventNames(), ["tag_moved"]);
  var s = m.lastEvent().s;
  eq([s.tag_user, s.drop_zone, s.row_id_drop, s.source_zone, s.row_id_source], ["Emma Roux", "Chantier", "r2", null, ""]);
});
test("déplacer un équipier d'une ligne à l'autre", function () {
  var m = mount();
  drag(m.tag("chantier", "equipier", 0, "Bruno Petit"), m.cell("chantier", "equipier", 1));
  eq([m.names("chantier", "equipier", 0), m.names("chantier", "equipier", 1)], [["Alice Martin"], ["Chloé Durand", "Bruno Petit"]]);
  var s = m.lastEvent().s;
  eq([s.source_zone, s.drop_zone, s.row_id_source, s.row_id_drop], ["Chantier", "Chantier", "r1", "r2"]);
});
test("Alt + glisser duplique l'équipier (pas de ligne source publiée)", function () {
  var m = mount();
  drag(m.tag("chantier", "equipier", 0, "Bruno Petit"), m.cell("chantier", "equipier", 1), { alt: true });
  eq(m.names("chantier", "equipier", 0), ["Alice Martin", "Bruno Petit"]);
  eq(m.names("chantier", "equipier", 1), ["Chloé Durand", "Bruno Petit"]);
  var s = m.lastEvent().s;
  eq([s.source_zone, s.row_id_source, s.row_id_drop], [null, "", "r2"]);
});
test("Ctrl + glisser duplique aussi", function () {
  var m = mount();
  drag(m.tag("chantier", "equipier", 0, "Bruno Petit"), m.cell("chantier", "equipier", 1), { ctrl: true });
  eq(m.names("chantier", "equipier", 0), ["Alice Martin", "Bruno Petit"]);
});
test("lâcher sur la même cellule : aucun event", function () {
  var m = mount();
  drag(m.tag("chantier", "equipier", 0, "Bruno Petit"), m.cell("chantier", "equipier", 0));
  eq(m.events, []);
});
test("lâcher sur une colonne interdite : rien ne change", function () {
  var m = mount();
  drag(m.poolTag("equipiers", "Emma Roux"), m.cell("chantier", "chantiers", 0));
  eq(m.names("chantier", "chantiers", 0), ["Villa Moreau"]);
  eq(m.events, []);
});
test("sous-traitant : accepté en chantier, refusé en atelier", function () {
  var w = world(); w.plan.push({ id: "a", type: "Atelier", rowId: "a", cha: ["c3"] });
  var m = mount(w);
  drag(m.poolTag("soustraitants", "ElecPro"), m.cell("atelier", "equipier", 0));
  eq(m.events, []);
  drag(m.poolTag("soustraitants", "ElecPro"), m.cell("chantier", "equipier", 0));
  eq(m.names("chantier", "equipier", 0), ["Alice Martin", "Bruno Petit", "ElecPro"]);
  eq(m.lastEvent().s.tag_contact, "ElecPro");
});
test("✕ retire l'équipier, le remet dans le pool, publie la ligne source", function () {
  var m = mount();
  click(m.tag("chantier", "equipier", 0, "Bruno Petit").querySelector(".ph-tag-rm"));
  eq(m.names("chantier", "equipier", 0), ["Alice Martin"]);
  ok(m.pool("equipiers").indexOf("Bruno Petit") !== -1);
  var s = m.lastEvent().s;
  eq([s.tag_user, s.source_zone, s.row_id_source, s.drop_zone], ["Bruno Petit", "Chantier", "r1", null]);
  ok(!m.picker(), "le ✕ ne doit pas ouvrir de picker");
});
test("✕ sur un équipier placé deux fois : il ne revient pas dans le pool", function () {
  var w = world(); w.plan[1].equipe = ["u3", "u2"];
  var m = mount(w);
  click(m.tag("chantier", "equipier", 0, "Bruno Petit").querySelector(".ph-tag-rm"));
  ok(m.pool("equipiers").indexOf("Bruno Petit") === -1);
});
test("glisser vers le pool retire de la ligne", function () {
  var m = mount();
  var pool = m.poolEl("equipiers");
  drag(m.tag("chantier", "equipier", 0, "Bruno Petit"), pool);
  eq(m.names("chantier", "equipier", 0), ["Alice Martin"]);
  eq(m.lastEvent().s.row_id_source, "r1");
});
test("pool vers pool : aucun event", function () {
  var m = mount();
  drag(m.poolTag("equipiers", "Emma Roux"), m.poolEl("equipiers"));
  eq(m.events, []);
});
bug("réordonner les étiquettes dans la même cellule (le trait d'insertion s'affiche mais rien ne bouge)", function () {
  var m = mount();
  drag(m.tag("chantier", "equipier", 0, "Bruno Petit"), m.tag("chantier", "equipier", 0, "Alice Martin"), { side: "before" });
  eq(m.names("chantier", "equipier", 0), ["Bruno Petit", "Alice Martin"]);
});
test("recherche dans le pool équipiers, puis effacement", function () {
  var m = mount(); m.openPool("equipiers");
  type(m.q(".ph-pool-search"), "far");
  eq(m.pool("equipiers"), ["Farid Benali"]);
  ok(document.activeElement.classList.contains("ph-pool-search"), "le champ garde le focus");
  click(m.q("[data-pool-search-clear]"));
  eq(m.pool("equipiers"), ["Emma Roux", "Farid Benali"]);
});
test("picker équipier : ouvrir, chercher, ajouter, déjà ajouté inactif", async function () {
  var m = mount();
  click(m.cell("chantier", "equipier", 0));
  eq(m.pickerItems(), ["Emma Roux", "Farid Benali", "ElecPro", "Plomberie Sud"]);
  type(m.picker().querySelector(".ph-cp-search"), "emma");
  eq(m.pickerItems(), ["Emma Roux"]);
  m.pick("Emma Roux");
  eq(m.names("chantier", "equipier", 0), ["Alice Martin", "Bruno Petit", "Emma Roux"]);
  var s = m.lastEvent().s;
  eq([s.tag_user, s.drop_zone, s.row_id_drop, s.source_zone], ["Emma Roux", "Chantier", "r1", "POOL"]);
  ok(m.picker(), "le picker reste ouvert après un ajout");
});
test("picker : fermeture par Échap et par clic extérieur", async function () {
  var m = mount();
  click(m.cell("chantier", "equipier", 0)); await tick();
  key(document.body, "Escape"); ok(!m.picker(), "Échap");
  click(m.cell("chantier", "equipier", 0)); await tick();
  outside(); ok(!m.picker(), "clic extérieur");
  m.world.plan[0].com = "x"; m.update();
  ok(!m.picker(), "le picker fermé ne réapparaît pas au re-rendu");
});
test("picker ouvert : il survit à un re-rendu de Bubble", function () {
  var m = mount();
  click(m.cell("chantier", "equipier", 0));
  m.world.plan[0].com = "modifié ailleurs"; m.update();
  ok(m.picker());
  eq(document.querySelectorAll(".ph-chantier-picker").length, 1);
});

group("3. Véhicules et conducteurs");

test("glisser un véhicule du pool vers une ligne sans véhicule", function () {
  var w = world(); delete w.plan[1].veh;
  var m = mount(w);
  drag(m.poolTag("vehicules", "IJ-789-KL"), m.cell("chantier", "vehicule", 1));
  eq(m.names("chantier", "vehicule", 1), ["IJ-789-KL"]);
  var s = m.lastEvent().s;
  eq([s.tag_vehicule, s.drop_zone, s.row_id_drop], ["IJ-789-KL", "Chantier", "r2"]);
});
test("ligne déjà équipée : le second véhicule est refusé, sans event", function () {
  var m = mount();
  drag(m.poolTag("vehicules", "IJ-789-KL"), m.cell("chantier", "vehicule", 0));
  eq(m.names("chantier", "vehicule", 0), ["AB-123-CD"]);
  eq(m.events, []);
});
test("un véhicule placé ne se glisse pas vers une autre ligne (comportement actuel)", function () {
  var w = world(); delete w.plan[1].veh;
  var m = mount(w);
  drag(m.tag("chantier", "vehicule", 0, "AB-123-CD"), m.cell("chantier", "vehicule", 1));
  eq(m.names("chantier", "vehicule", 0), ["AB-123-CD"]);
  eq(m.events, []);
});
test("picker véhicule : remplacer, l'ancien revient au pool, lignes retriées", function () {
  var m = mount();
  click(m.cell("chantier", "vehicule", 0));
  eq(m.pickerItems(), ["AB-123-CD", "IJ-789-KL"]);
  m.pick("IJ-789-KL");
  ok(!m.picker());
  eq([m.names("chantier", "vehicule", 0), m.names("chantier", "vehicule", 1)], [["EF-456-GH"], ["IJ-789-KL"]]);
  eq(m.pool("vehicules"), ["AB-123-CD"]);
  var s = m.lastEvent().s;
  eq([s.tag_vehicule, s.row_id_drop], ["IJ-789-KL", "r1"]);
});
test("✕ retire le véhicule et le remet au pool", function () {
  var m = mount();
  click(m.tag("chantier", "vehicule", 0, "AB-123-CD").querySelector(".ph-tag-rm"));
  eq(m.names("chantier", "vehicule", 0), []);
  ok(m.pool("vehicules").indexOf("AB-123-CD") !== -1);
  eq(m.lastEvent().s.row_id_source, "r1");
});
test("✕ sur un véhicule archivé : il ne revient pas au pool", function () {
  var w = world(); w.plan[0].veh = "v4";
  var m = mount(w);
  click(m.tag("chantier", "vehicule", 1, "MN-000-OP").querySelector(".ph-tag-rm"));
  ok(m.pool("vehicules").indexOf("MN-000-OP") === -1);
});
test("changer le conducteur : liste = équipe de la ligne, états publiés", function () {
  var m = mount();
  click(m.q('[data-cond-edit-zone="chantier"][data-cond-edit-row="0"]'));
  eq(m.pickerItems(), ["Alice Martin", "Bruno Petit"]);
  m.pick("Bruno Petit");
  eq(m.eventNames(), ["conducteur_changed"]);
  var s = m.lastEvent().s;
  eq([s.tag_conducteur, s.tag_conducteur_sst, s.row_id_drop], ["Bruno Petit", null, "r1"]);
  ok(m.q('[data-cond-zone="chantier"][data-cond-row="0"]').textContent.indexOf("Bruno Petit") !== -1);
});
test("conducteur sous-traitant : état tag_conducteur_sst", function () {
  var w = world(); w.plan[0].stt = ["s1"];
  var m = mount(w);
  click(m.q('[data-cond-edit-zone="chantier"][data-cond-edit-row="0"]'));
  m.pick("ElecPro");
  eq([m.lastEvent().s.tag_conducteur, m.lastEvent().s.tag_conducteur_sst], [null, "ElecPro"]);
});
test("ligne sans équipe : le bouton conducteur n'ouvre rien", function () {
  var w = world(); w.plan[0].equipe = [];
  var m = mount(w);
  click(m.q('[data-cond-edit-zone="chantier"][data-cond-edit-row="0"]'));
  ok(!m.picker());
});
