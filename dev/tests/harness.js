// Mini-framework, faux objets Bubble, données fictives et gestes utilisateur.
// Utilisé par les tests (run.js) et par les captures (../visual/shots.js).
(function () {
  "use strict";
  var TESTS = [], GROUP = "", ERRORS = [];
  window.addEventListener("error", function (e) { ERRORS.push(e.message || "erreur inconnue"); });

  // ---------- framework ----------
  window.group = function (n) { GROUP = n; };
  window.test = function (name, fn) { TESTS.push({ group: GROUP, name: name, fn: fn, isBug: false }); };
  // bug() : comportement ATTENDU qui échoue aujourd'hui. Ne bloque pas, mais reste affiché.
  window.bug = function (name, fn) { TESTS.push({ group: GROUP, name: name, fn: fn, isBug: true }); };
  window.ok = function (c, msg) { if (!c) throw new Error(msg || "condition fausse"); };
  window.eq = function (a, b, msg) {
    var x = JSON.stringify(a), y = JSON.stringify(b);
    if (x !== y) throw new Error((msg ? msg + " : " : "") + "obtenu " + x + ", attendu " + y);
  };
  window.runAll = async function (filter) {
    var out = [];
    for (var i = 0; i < TESTS.length; i++) {
      var t = TESTS[i];
      if (filter && (t.group + " " + t.name).toLowerCase().indexOf(filter.toLowerCase()) === -1) continue;
      var error = null;
      cleanup(); ERRORS.length = 0;
      try { await t.fn(); await tick(); if (ERRORS.length) throw new Error("erreur JS : " + ERRORS.join(" | ")); }
      catch (e) { error = String(e && e.message || e); }
      out.push({ group: t.group, name: t.name, error: error, status: t.isBug ? (error ? "bug" : "fixed") : (error ? "fail" : "ok") });
    }
    cleanup();
    var el = document.getElementById("results");
    el.setAttribute("data-b64", btoa(unescape(encodeURIComponent(JSON.stringify(out)))));
  };
  window.tick = function (ms) { return new Promise(function (r) { setTimeout(r, ms || 5); }); };
  window.jsErrors = ERRORS;

  function cleanup() {
    Array.prototype.slice.call(document.body.children).forEach(function (el) {
      if (el.id !== "results" && el.tagName !== "SCRIPT") el.remove();
    });
    document.head.querySelectorAll("style[data-ph]").forEach(function (s) { s.remove(); });
  }

  // ---------- faux objets Bubble ----------
  window.fakeThing = function (fields) { return { get: function (k) { return k in fields ? fields[k] : null; }, _f: fields }; };
  window.fakeList = function (items) {
    return { length: function () { return items.length; }, get: function (s, n) { return items.slice(s, s + n); } };
  };

  // ---------- données fictives (un monde modifiable, converti en properties) ----------
  window.DAY = new Date(2027, 2, 9); // mardi 9 mars 2027
  window.world = function () {
    return {
      date: new Date(DAY), isDisplay: false, jourOff: false,
      users: [["u1", "Alice Martin"], ["u2", "Bruno Petit"], ["u3", "Chloé Durand"], ["u4", "David Leroy"], ["u5", "Emma Roux"], ["u6", "Farid Benali"]],
      stt: [["s1", "ElecPro"], ["s2", "Plomberie Sud"]],
      veh: [
        { id: "v1", name: "AB-123-CD", ordre: 1, num: "V01", cond1: "u1" },
        { id: "v2", name: "EF-456-GH", ordre: 2 },
        { id: "v3", name: "IJ-789-KL", ordre: 3, loc: true },
        { id: "v4", name: "MN-000-OP", ordre: 4, archived: true }
      ],
      indispo: [],
      chantiers: [
        { id: "c1", name: "Villa Moreau" }, { id: "c2", name: "Résidence Les Pins" }, { id: "c3", name: "Mairie de Lunel" },
        { id: "c4", name: "École Pasteur" }, { id: "c5", name: "Loft Gambetta" }
      ],
      chJour: ["c1", "c2"],
      atelierTypes: ["⚙️ K2", "✅ Finitions K2", "🏭 Fabrication", "🚚 Livraison"],
      transportTypes: ["🚚 Livraison"],
      atelierPla: [{ type: "⚙️ K2", cha: "c3", com: "Urgent" }, { type: "🏭 Fabrication", cha: "c4" }, { type: "🚚 Livraison", cha: "c5" }],
      postes: ["K2", "Finition K2", "Fabrication"],
      motifs: ["Congés", "Maladie"],
      absRecs: [],
      plan: [
        { id: "p1", type: "Chantier", rowId: "r1", equipe: ["u1", "u2"], cha: ["c1"], veh: "v1", com: "Prévoir échafaudage" },
        { id: "p2", type: "Chantier", rowId: "r2", equipe: ["u3"], cha: ["c2"], veh: "v2" },
        { id: "p3", type: "Absence", rowId: "abs1", motif: "Congés", equipe: ["u4"] }
      ],
      chefs: [], tt: [], mappings: {}
    };
  };

  var F = {
    field_ch_name: "name", field_ch_name_tv: "tv", field_user_name: "name", field_stt_name: "name", field_veh_name: "name",
    field_conduc1: "cond1", field_condu2: "cond2", field_ordre: "ordre", field_pla_type: "type", field_pla_cha: "cha",
    field_pla_equipe: "equipe", field_pla_stt: "stt", field_pla_vehicule: "veh", field_pla_commentaire: "com",
    field_pla_motif_absence: "motif", field_pla_poste_atelier: "poste", field_ch_date_debut: "debut", field_pla_row_id: "rowId",
    field_pla_conducteur: "cond", field_pla_conducteur_sst: "condSst", field_ch_parent_chantier: "parent",
    field_chef_parent_chantier_id: "chantierId", field_chef_date_debut: "debut", field_chef_date_fin: "fin",
    field_chef_user_id_chv: "userId", field_chef_user_id_stt: "sttId", field_veh_loc: "loc", field_veh_is_archived: "archived",
    field_num_interne: "num", field_entretien_veh_vehicule: "veh", field_entretien_veh_date_debut: "debut", field_entretien_veh_date_fin: "fin", field_entretien_veh_est_dispo: "est_dispo", field_entretien_veh_intitule: "intitule", field_pla_atelier_type: "type", field_pla_atelier_cha: "cha", field_pla_atelier_commentaire: "com",
    field_abs_user_id: "userId", field_abs_motif: "motif", field_abs_sous_motif: "sousMotif", field_abs_creneau: "creneau",
    field_abs_commentaire: "com"
  };

  // Les objets sont recréés à chaque appel, comme Bubble : seul le contenu compte.
  window.toProps = function (w) {
    var os = function (d) { return fakeThing({ display: d }); };
    var byId = {};
    w.users.forEach(function (u) { byId[u[0]] = fakeThing({ _id: u[0], name: u[1] }); });
    w.stt.forEach(function (s) { byId[s[0]] = fakeThing({ _id: s[0], name: s[1] }); });
    w.chantiers.forEach(function (c) { byId[c.id] = fakeThing({ _id: c.id, name: c.name, tv: c.tv || null, debut: c.debut || null }); });
    w.chantiers.forEach(function (c) { if (c.parent) byId[c.id]._f.parent = byId[c.parent]; });
    w.veh.forEach(function (v) {
      byId[v.id] = fakeThing({ _id: v.id, name: v.name, ordre: v.ordre, num: v.num || null, loc: !!v.loc, archived: !!v.archived,
        cond1: v.cond1 ? byId[v.cond1] : null, cond2: v.cond2 ? byId[v.cond2] : null });
    });
    var ref = function (id) { return id ? byId[id] : null; };
    var list = function (ids) { return fakeList((ids || []).map(ref)); };
    var plan = w.plan.map(function (p) {
      return fakeThing({ _id: p.id, type: os(p.type), rowId: p.rowId, equipe: list(p.equipe), stt: list(p.stt), cha: list(p.cha),
        veh: ref(p.veh), com: p.com || null, motif: p.motif ? os(p.motif) : null, poste: p.poste ? os(p.poste) : null,
        cond: ref(p.cond), condSst: ref(p.condSst) });
    });
    var props = {
      day_date: w.date, is_display: w.isDisplay, jour_off: w.jourOff,
      table_user: list(w.users.map(function (u) { return u[0]; })), table_stt: list(w.stt.map(function (s) { return s[0]; })),
      table_veh: list(w.veh.map(function (v) { return v.id; })), table_entretien_veh: fakeList(w.indispo.map(function (i) { return fakeThing({ veh: ref(i.veh), debut: i.debut || null, fin: i.fin || null, est_dispo: i.dispo === undefined ? null : i.dispo, intitule: i.titre || null }); })),
      table_ch_jour: list(w.chJour), table_ch: list(w.chantiers.map(function (c) { return c.id; })),
      table_pla_atelier: fakeList(w.atelierPla.map(function (a) { return fakeThing({ type: os(a.type), cha: ref(a.cha), com: a.com || null }); })),
      table_type_atelier: fakeList(w.atelierTypes.map(os)), table_type_atelier_transport: fakeList(w.transportTypes.map(os)),
      table_absence: fakeList(w.motifs.map(os)),
      table_abs: fakeList(w.absRecs.map(function (r) { return fakeThing(r); })),
      table_poste_atelier: fakeList(w.postes.map(os)), table_pla: fakeList(plan),
      table_type_planning: fakeList(["Chantier", "Transport", "Atelier", "Bureau", "Absence"].map(os)),
      table_chef: fakeList(w.chefs.map(function (c) { return fakeThing(c); })),
      table_abs_tt: list(w.tt),
      mapping_os_creneau: w.mappings.creneau || "", mapping_os_zones: w.mappings.zones || "", poste_type_mapping: w.mappings.poste || ""
    };
    for (var k in F) props[k] = F[k];
    return props;
  };

  // ---------- montage d'une instance ----------
  // Valeurs lisibles : un objet Bubble devient son nom, une date son jour.
  function readable(v) {
    if (v && typeof v.get === "function") return v.get("name") || v.get("display");
    if (v instanceof Date) return ymd(v);
    return v;
  }
  window.ymd = function (d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); };

  window.mount = function (w, opts) {
    opts = opts || {};
    var host = document.createElement("div");
    host.style.cssText = "width:" + (opts.width || 1300) + "px;height:" + (opts.height || 800) + "px;";
    var canvas = document.createElement("div");
    canvas.style.cssText = "width:100%;height:100%;";
    host.appendChild(canvas); document.body.appendChild(host);
    var m = { canvas: canvas, world: w || world(), states: {}, events: [], published: [] };
    m.inst = {
      canvas: [canvas], data: {},
      publishState: function (n, v) { m.states[n] = readable(v); m.published.push([n, readable(v)]); },
      // Photo des états au moment exact de l'event : c'est ce que lit le workflow Bubble.
      triggerEvent: function (n) { m.events.push({ name: n, s: Object.assign({}, m.states) }); }
    };
    initializeFn(m.inst, {});
    m.inst.data.styleEl.setAttribute("data-ph", "1");
    m.update = function () { updateFn(m.inst, toProps(m.world), {}); };
    if (!opts.noData) m.update();

    m.q = function (s) { return canvas.querySelector(s); };
    m.qa = function (s) { return Array.prototype.slice.call(canvas.querySelectorAll(s)); };
    m.cell = function (zone, col, row) { return must('[data-dz-zone="' + zone + '"][data-dz-col="' + col + '"][data-dz-row="' + row + '"]'); };
    m.names = function (zone, col, row) { return tagNames(m.cell(zone, col, row)); };
    m.tag = function (zone, col, row, name) { return tagIn(m.cell(zone, col, row), name); };
    m.openPool = function (key) { if (!m.q('[data-pool-key="' + key + '"]')) click(must('[data-pool-toggle="' + key + '"]')); };
    m.pool = function (key) { m.openPool(key); return tagNames(must('[data-pool-key="' + key + '"]')); };
    m.poolEl = function (key) { m.openPool(key); return must('[data-pool-key="' + key + '"]'); };
    m.poolTag = function (key, name) { return tagIn(m.poolEl(key), name); };
    m.rows = function (zone) { return m.qa('[data-del-zone="' + zone + '"].ph-row-delete').length; };
    m.lastEvent = function () { return m.events[m.events.length - 1]; };
    m.eventNames = function () { return m.events.map(function (e) { return e.name; }); };
    m.picker = function () { return document.querySelector(".ph-chantier-picker"); };
    m.pickerItems = function () {
      var p = m.picker(); ok(p, "aucun picker ouvert");
      return Array.prototype.map.call(p.querySelectorAll(".ph-cp-item"), function (i) { return decodeURIComponent(i.dataset.cpName || i.dataset.condName); });
    };
    m.pick = function (name) {
      var p = m.picker(); ok(p, "aucun picker ouvert");
      var it = p.querySelector('[data-cp-name="' + encodeURIComponent(name) + '"],[data-cond-name="' + encodeURIComponent(name) + '"]');
      ok(it, "absent du picker : " + name); click(it);
    };
    function must(s) { var el = canvas.querySelector(s); ok(el, "introuvable : " + s); return el; }
    m.must = must;
    return m;
  };

  function tagNames(root) {
    return Array.prototype.map.call(root.querySelectorAll(".ph-tag"), function (t) { return decodeURIComponent(t.dataset.dn); });
  }
  function tagIn(root, name) {
    var el = root.querySelector('.ph-tag[data-dn="' + encodeURIComponent(name) + '"]');
    ok(el, "étiquette introuvable : " + name); return el;
  }

  // ---------- gestes ----------
  function mouse(el, type, extra) {
    el.dispatchEvent(new MouseEvent(type, Object.assign({ bubbles: true, cancelable: true, view: window }, extra || {})));
  }
  window.click = function (el) { ok(el, "clic sur un élément absent"); mouse(el, "mousedown"); mouse(el, "mouseup"); mouse(el, "click"); };
  window.key = function (el, k) { el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true })); };
  window.type = function (el, v) { el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); };
  window.outside = function () { mouse(document.body, "mousedown"); };
  // Glisser-déposer complet. side : "before" | "after" quand on lâche sur une étiquette.
  window.drag = function (from, to, opts) {
    opts = opts || {};
    var dt = new DataTransfer();
    var r = to.getBoundingClientRect();
    var pos = { clientX: opts.side === "after" ? r.right - 1 : r.left + 1, clientY: r.top + r.height / 2 };
    function ev(el, type) { el.dispatchEvent(new DragEvent(type, Object.assign({ bubbles: true, cancelable: true, dataTransfer: dt }, pos))); }
    mouse(from, "mousedown", { altKey: !!opts.alt, ctrlKey: !!opts.ctrl });
    ev(from, "dragstart"); ev(to, "dragover"); ev(to, "drop"); ev(from, "dragend");
  };
})();
