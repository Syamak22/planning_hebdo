group("1. Chargement et lecture des données");

test("loader avant les données, puis planning", function () {
  var m = mount(null, { noData: true });
  ok(m.q(".ph-loader"), "pas de loader");
  m.update();
  ok(!m.q(".ph-loader") && m.q(".ph-wrap"), "planning absent");
});
test("date affichée et publiée depuis day_date", function () {
  var m = mount();
  eq(m.q(".ph-date-label").textContent, "Mardi 9 mars 2027");
  eq(m.states.selected_date, "2027-03-09");
  eq(m.events, [], "aucun event au chargement");
});
test("lignes chantier : chantiers, équipe, véhicule, commentaire", function () {
  var m = mount();
  eq(m.rows("chantier"), 2);
  eq(m.names("chantier", "chantiers", 0), ["Villa Moreau"]);
  eq(m.names("chantier", "equipier", 0), ["Alice Martin", "Bruno Petit"]);
  eq(m.names("chantier", "vehicule", 0), ["AB-123-CD"]);
  ok(m.q('[data-cm-zone="chantier"][data-cm-row="0"]').textContent.indexOf("Prévoir échafaudage") !== -1);
});
test("lignes chantier triées par ordre du véhicule, sans véhicule à la fin", function () {
  var w = world();
  w.plan = [{ id: "a", type: "Chantier", rowId: "a", equipe: ["u6"] }, { id: "b", type: "Chantier", rowId: "b", veh: "v3" }, { id: "c", type: "Chantier", rowId: "c", veh: "v1" }];
  var m = mount(w);
  eq([m.names("chantier", "vehicule", 0), m.names("chantier", "vehicule", 1), m.names("chantier", "vehicule", 2)], [["AB-123-CD"], ["IJ-789-KL"], []]);
});
test("pools = total moins les ressources utilisées (absents compris), véhicule archivé masqué", function () {
  var m = mount();
  eq(m.pool("equipiers"), ["Emma Roux", "Farid Benali"]);
  eq(m.pool("soustraitants"), ["ElecPro", "Plomberie Sud"]);
  eq(m.pool("vehicules"), ["IJ-789-KL"]);
  eq(m.pool("chantier"), [], "les 2 chantiers du jour sont déjà posés");
  eq(m.pool("⚙️ K2"), ["Mairie de Lunel"]);
  eq(m.pool("🚚 Livraison"), ["Loft Gambetta"]);
});
test("conducteur : défaut du véhicule, surcharge par la ligne, sous-traitant", function () {
  var w = world();
  var m = mount(w);
  ok(m.q('[data-cond-zone="chantier"][data-cond-row="0"]').textContent.indexOf("Alice Martin") !== -1, "défaut");
  w.plan[0].cond = "u2"; w.plan[1].condSst = "s1"; m.update();
  ok(m.q('[data-cond-zone="chantier"][data-cond-row="0"]').textContent.indexOf("Bruno Petit") !== -1, "surcharge");
  ok(m.q('[data-cond-zone="chantier"][data-cond-row="1"]').textContent.indexOf("ElecPro") !== -1, "sous-traitant");
});
test("zones transport, atelier, bureau", function () {
  var w = world();
  w.plan.push({ id: "t", type: "Transport", rowId: "t", cha: ["c5"], veh: "v3", equipe: ["u5"] });
  w.plan.push({ id: "a", type: "Atelier", rowId: "a", cha: ["c3"], poste: "Fabrication", stt: ["s1"] });
  w.plan.push({ id: "b", type: "Bureau", rowId: "b", equipe: ["u6"] });
  var m = mount(w);
  eq([m.rows("transport"), m.rows("atelier"), m.rows("bureau")], [1, 1, 1]);
  eq(m.names("transport", "vehicule", 0), ["IJ-789-KL"]);
  eq(m.names("atelier", "equipier", 0), ["ElecPro"]);
  ok(m.q(".ph-poste-trigger").textContent.indexOf("Fabrication") !== -1);
  eq(m.names("bureau", "equipier", 0), ["Farid Benali"]);
});
test("mapping_os_zones : noms d'option set différents (et « ; » toléré)", function () {
  var w = world();
  w.mappings.zones = '{"Pose": "chantier"; "Congé": "absence",}';
  w.plan = [{ id: "p1", type: "Pose", rowId: "r1", cha: ["c1"] }, { id: "p2", type: "Congé", rowId: "x", motif: "Maladie", equipe: ["u1"] }];
  var m = mount(w);
  eq(m.rows("chantier"), 1);
  eq(m.names("absence", "equipier", "Maladie"), ["Alice Martin"]);
});
test("mapping JSON invalide : pas de plantage", function () {
  var w = world(); w.mappings.zones = "{pas du json"; w.mappings.creneau = "[";
  eq(mount(w).rows("chantier"), 2);
});
test("absences : motifs, sous-motif, créneau mappé, commentaire", function () {
  var w = world();
  w.mappings.creneau = '{"Matin": "AM"}';
  w.absRecs = [{ userId: "u4", motif: "Congés", sousMotif: "RTT", creneau: "Matin", com: "retour 14h" }];
  var m = mount(w);
  var t = m.tag("absence", "equipier", "Congés", "David Leroy");
  ok(t.textContent.indexOf("RTT") !== -1 && t.textContent.indexOf("AM") !== -1, t.textContent);
  ok(t.querySelector(".ph-tag-com[data-tip]"), "commentaire absent");
  eq(m.names("absence", "equipier", "Maladie"), []);
});
test("badges : télétravail, jour off, véhicule indisponible, doublon", function () {
  var w = world(); w.tt = ["u1"]; w.jourOff = true; w.indispo = [{ veh: "v1", debut: new Date(2027, 2, 1, 14), fin: new Date(2027, 2, 20, 8) }]; w.plan[1].equipe = ["u1"];
  var m = mount(w);
  ok(m.tag("chantier", "equipier", 0, "Alice Martin").textContent.indexOf("TT") !== -1, "TT");
  ok(m.q(".ph-wrap").textContent.indexOf("Jour off") !== -1, "jour off");
  ok(m.tag("chantier", "vehicule", 0, "AB-123-CD").innerHTML.indexOf("line-through") !== -1, "indispo barré");
  eq(m.tag("chantier", "equipier", 1, "Alice Martin").querySelector(".ph-dup-badge").textContent, "2");
});
test("infobulle du chef de chantier et repère « démarre aujourd'hui »", function () {
  var w = world();
  w.chefs = [{ userId: "u2", chantierId: "c1", debut: new Date(2027, 2, 9), fin: new Date(2027, 2, 20) }];
  var m = mount(w);
  var t = m.tag("chantier", "chantiers", 0, "Villa Moreau");
  ok(t.textContent.indexOf("🟢") !== -1, "repère absent");
  t.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
  var tip = document.getElementById("ph-tooltip");
  ok(tip.style.display === "block" && tip.textContent.indexOf("Bruno Petit · 9 mar. 2027 → 20 mar. 2027") !== -1, tip.textContent);
});
test("données vides : planning vide sans erreur", function () {
  var w = world();
  w.users = []; w.stt = []; w.veh = []; w.chantiers = []; w.chJour = []; w.atelierPla = []; w.plan = []; w.motifs = []; w.atelierTypes = []; w.transportTypes = []; w.postes = [];
  var m = mount(w);
  eq(m.rows("chantier"), 0);
  eq(m.pool("equipiers"), []);
});
test("properties listes non renseignées : pas de plantage", function () {
  var m = mount(null, { noData: true });
  updateFn(m.inst, { day_date: DAY, field_user_name: "name" }, {});
  ok(m.q(".ph-wrap"));
});
test("données pas encore chargées (NotReadyError) : le re-passage affiche le planning", function () {
  var m = mount(null, { noData: true });
  var p = toProps(m.world);
  p.table_pla = { length: function () { throw new Error("NotReadyError"); } };
  try { updateFn(m.inst, p, {}); } catch (e) {}
  m.update();
  eq(m.rows("chantier"), 2);
});
test("update sans changement : le DOM n'est pas reconstruit", function () {
  var m = mount();
  var before = m.q(".ph-wrap");
  m.update();
  ok(m.q(".ph-wrap") === before);
});
test("deux instances sur la même page sont indépendantes", function () {
  var a = mount(), w = world(); w.plan = []; var b = mount(w);
  eq([a.rows("chantier"), b.rows("chantier")], [2, 0]);
});
bug("atelier : sans liste de postes (table_poste_atelier vide), une ligne atelier plante le rendu", function () {
  var w = world(); w.postes = []; w.plan = [{ id: "a", type: "Atelier", rowId: "a", cha: ["c3"] }];
  eq(mount(w).rows("atelier"), 1);
});
bug("un nom contenant « < » est affiché tel quel (pas interprété comme du HTML)", function () {
  var w = world(); w.chantiers[0].name = "Lot <A> bis";
  var m = mount(w);
  ok(m.cell("chantier", "chantiers", 0).textContent.indexOf("Lot <A> bis") !== -1, "affiché : " + m.cell("chantier", "chantiers", 0).textContent);
});
