group("8. Synchronisation avec la base (re-rendus Bubble)");

test("une ligne neuve non encore enregistrée survit à un re-rendu", function () {
  var m = mount();
  click(m.q('[data-add-zone="bureau"]'));
  m.world.plan[0].com = "x"; m.update();
  eq(m.rows("bureau"), 1);
});
test("ligne enregistrée en base : pas de doublon", function () {
  var m = mount();
  click(m.q('[data-add-zone="bureau"]'));
  drag(m.poolTag("equipiers", "Emma Roux"), m.cell("bureau", "equipier", 0));
  m.world.plan.push({ id: "n", type: "Bureau", rowId: m.lastEvent().s.row_id_drop, equipe: ["u5"] });
  m.update();
  eq(m.rows("bureau"), 1);
  eq(m.names("bureau", "equipier", 0), ["Emma Roux"]);
});
test("ligne supprimée en base : elle ne réapparaît pas", function () {
  var m = mount();
  m.world.plan.splice(0, 1); m.update();
  eq(m.rows("chantier"), 1);
});
test("ligne supprimée dans le plugin puis en base", function () {
  var m = mount();
  click(m.q('.ph-row-delete[data-del-zone="chantier"][data-del-row="0"]'));
  click(m.q(".ph-del-confirm-yes"));
  m.world.plan.splice(0, 1); m.update();
  eq(m.rows("chantier"), 1);
  ok(m.pool("equipiers").indexOf("Alice Martin") !== -1);
});
test("ajout d'un équipier par un collègue : l'écran se met à jour", function () {
  var m = mount();
  m.world.plan[0].equipe.push("u5"); m.update();
  eq(m.names("chantier", "equipier", 0), ["Alice Martin", "Bruno Petit", "Emma Roux"]);
});
bug("un équipier REMPLACÉ par un collègue (même nombre) met l'écran à jour", function () {
  var m = mount();
  m.world.plan[0].equipe = ["u1", "u5"]; m.update();
  eq(m.names("chantier", "equipier", 0), ["Alice Martin", "Emma Roux"]);
});
bug("un chantier REMPLACÉ par un collègue (même nombre) met l'écran à jour", function () {
  var m = mount();
  m.world.plan[0].cha = ["c4"]; m.update();
  eq(m.names("chantier", "chantiers", 0), ["École Pasteur"]);
});
bug("équipier posé sur une ligne pas encore enregistrée : il ne revient pas dans le pool au re-rendu", function () {
  var m = mount();
  click(m.q('[data-add-zone="bureau"]'));
  drag(m.poolTag("equipiers", "Emma Roux"), m.cell("bureau", "equipier", 0));
  m.world.plan[0].com = "x"; m.update();
  eq(m.names("bureau", "equipier", 0), ["Emma Roux"]);
  eq(m.pool("equipiers"), ["Farid Benali"]);
});
test("les pools ouverts et la recherche survivent à un re-rendu", function () {
  var m = mount(); m.openPool("equipiers");
  type(m.q(".ph-pool-search"), "emma");
  m.world.plan[0].com = "x"; m.update();
  eq(m.q(".ph-pool-search").value, "emma");
});

group("9. Robustesse : enchaînements aléatoires");

// Actions au hasard (graine fixe, donc rejouables) avec des re-rendus Bubble intercalés.
[1, 2, 3, 4, 5, 6].forEach(function (seed) {
  test("300 actions au hasard sans erreur ni doublon dans une cellule (graine " + seed + ")", function () {
    var s = seed * 7919;
    var rnd = function (n) { s = (s * 48271) % 2147483647; return s % n; };
    var w = world();
    w.plan.push({ id: "t", type: "Transport", rowId: "t" }, { id: "a", type: "Atelier", rowId: "a", poste: "K2" }, { id: "b", type: "Bureau", rowId: "b" });
    var m = mount(w);
    ["equipiers", "soustraitants", "vehicules", "chantier"].forEach(function (k) { m.openPool(k); });
    var pickOne = function (sel, root) { var l = (root || m.canvas).querySelectorAll(sel); return l.length ? l[rnd(l.length)] : null; };
    var trail = [];
    for (var i = 0; i < 300; i++) {
      var a = rnd(10), el;
      trail.push(a);
      try {
        if (a <= 2) { var from = pickOne(".ph-tag[draggable]"), to = pickOne("[data-dz-zone],[data-pool-key]"); if (from && to) drag(from, to, { alt: rnd(5) === 0 }); }
        else if (a === 3) { el = pickOne(".ph-tag-rm"); if (el) click(el); }
        else if (a === 4) { el = pickOne("[data-dz-col]"); if (el) { click(el); var it = m.picker() && pickOne(".ph-cp-item", m.picker()); if (it) click(it); outside(); } }
        else if (a === 5) { el = pickOne("[data-add-zone]"); if (el && rnd(3) === 0) click(el); }
        else if (a === 6) { el = pickOne(".ph-row-delete"); if (el && rnd(3) === 0) { click(el); click(m.q(".ph-del-confirm-yes")); } }
        else if (a === 7) { el = pickOne("[data-cm-zone]"); if (el) { click(el); var inp = el.querySelector("input"); if (inp) { inp.value = "c" + i; key(inp, rnd(4) ? "Enter" : "Escape"); } } }
        else if (a === 8) { el = pickOne("[data-pool-toggle],.ph-conduc-edit,.ph-poste-trigger"); if (el) click(el); }
        else { m.world.plan[rnd(m.world.plan.length)].com = "maj" + i; m.update(); }
      } catch (e) { throw new Error("étape " + i + " (action " + a + ") : " + e.message); }
      if (jsErrors.length) throw new Error("étape " + i + " (action " + a + ") : " + jsErrors[0]);
      m.qa("[data-dz-zone]").forEach(function (c) {
        var names = Array.prototype.map.call(c.querySelectorAll(".ph-tag"), function (t) { return t.dataset.dn; });
        var dup = names.filter(function (n, k) { return names.indexOf(n) !== k; });
        if (dup.length) throw new Error("étape " + i + " : doublon " + decodeURIComponent(dup[0]) + " en " + c.dataset.dzZone);
      });
    }
    ok(m.events.length >= 40, "trop peu d'actions effectives : " + m.events.length + " events");
  });
});
