function(instance, properties, context) {

  // ============================================================
  // PROPERTIES — noms de champs (statiques, fixés dans l'éditeur Bubble)
  // ============================================================
  var fieldChName      = properties.field_ch_name;
  var fieldChNameTV    = properties.field_ch_name_tv;
  var fieldUserName    = properties.field_user_name;
  var fieldSttName     = properties.field_stt_name;
  var fieldVehName     = properties.field_veh_name;
  var fieldConduc1     = properties.field_conduc1;
  var fieldConduc2     = properties.field_condu2;
  var fieldOrdre       = properties.field_ordre;
  var fieldPlaType     = properties.field_pla_type;
  var fieldPlaCha      = properties.field_pla_cha;
  var fieldPlaEquipe   = properties.field_pla_equipe;
  var fieldPlaStt      = properties.field_pla_stt;
  var fieldPlaVehicule = properties.field_pla_vehicule;
  var fieldPlaCom      = properties.field_pla_commentaire;
  var fieldPlaMotif    = properties.field_pla_motif_absence;
  var fieldPlaPoste    = properties.field_pla_poste_atelier;
  var fieldChDateDebut = properties.field_ch_date_debut;
  var fieldPlaRowId      = properties.field_pla_row_id;
  var fieldPlaConducteur    = properties.field_pla_conducteur;
  var fieldPlaConducteurSst = properties.field_pla_conducteur_sst;
  var fieldChParent         = properties.field_ch_parent_chantier;
  var fieldChefParentId     = properties.field_chef_parent_chantier_id;
  var fieldChefDateDebut    = properties.field_chef_date_debut;
  var fieldChefDateFin      = properties.field_chef_date_fin;
  var fieldChefUserIdChv    = properties.field_chef_user_id_chv;
  var fieldChefUserIdStt    = properties.field_chef_user_id_stt;
  var fieldVehLoc           = properties.field_veh_loc;
  var fieldVehIsArchived    = properties.field_veh_is_archived;
  var fieldVehNumInterne    = properties.field_num_interne;
  var fieldIndispoVeh       = properties.field_entretien_veh_vehicule;
  var fieldIndispoDebut     = properties.field_entretien_veh_date_debut;
  var fieldIndispoFin       = properties.field_entretien_veh_date_fin;
  var fieldIndispoEstDispo  = properties.field_entretien_veh_est_dispo;
  var fieldIndispoIntitule  = properties.field_entretien_veh_intitule;
  var fieldPlaAtelierType   = properties.field_pla_atelier_type;
  var fieldPlaAtelierCha    = properties.field_pla_atelier_cha;
  var fieldPlaAtelierCom    = properties.field_pla_atelier_commentaire;
  var fieldAbsUserId        = properties.field_abs_user_id;
  var fieldAbsMotif         = properties.field_abs_motif;
  var fieldAbsSousMotif     = properties.field_abs_sous_motif;
  var fieldAbsCreneau       = properties.field_abs_creneau;
  var fieldAbsCommentaire   = properties.field_abs_commentaire;
  var creneauMappingRaw     = properties.mapping_os_creneau;
  var zonesMappingRaw       = properties.mapping_os_zones;
  var posteTypeMappingRaw   = properties.poste_type_mapping;
  instance.data.isDisplay = !!properties.is_display;
  instance.data.isOff     = !!properties.jour_off;

  var ttList = readList(properties.table_abs_tt);
  var ttMap  = {};
  ttList.forEach(function(u) {
    var name = u && typeof u.get === 'function' ? u.get(properties.field_user_name) : null;
    if (name) ttMap[name] = true;
  });
  instance.data.teletravailUsers = ttMap;

  // ============================================================
  // GUARDS
  // ============================================================
  if (instance.data.isUpdating) return;
  if (!instance.data.initialized) return;

  instance.data.isUpdating = true;
  try {
    runUpdate(properties);
  } finally {
    instance.data.isUpdating = false;
  }
  // Réajuste la hauteur à l'arrivée des données (Bubble a pu la réécrire entre-temps)
  if (instance.data.fitHeight) { requestAnimationFrame(instance.data.fitHeight); }

  // ============================================================
  // HELPERS
  // ============================================================
  function readList(src) {
    if (!src || typeof src.length !== 'function') return [];
    var len = src.length();
    return len === 0 ? [] : src.get(0, len);
  }

  function getDisplay(obj) {
    if (!obj || typeof obj.get !== 'function') return null;
    return obj.get('display') || null;
  }

  // Parse un mapping JSON saisi dans une property Bubble.
  // Tolère les ";" à la place des "," entre entrées et une virgule finale. Retourne null si vide/invalide.
  function parseMappingJson(raw, propName) {
    if (!raw || !raw.trim()) return null;
    var jsonTxt = raw
      .replace(/;(?=\s*["}])/g, ',')
      .replace(/,(?=\s*})/g, '');
    try {
      return JSON.parse(jsonTxt);
    } catch (e) {
      console.warn('[planning_hebdo] ' + propName + ' : JSON invalide', e.message);
      return null;
    }
  }

  function getField(obj, field) {
    if (!obj || !field || typeof obj.get !== 'function') return null;
    var val = obj.get(field);
    if (val === null || val === undefined) return null;
    if (typeof val === 'string') return val || null;
    return null;
  }

  // ============================================================
  // INDISPONIBILITÉS VÉHICULES
  // ============================================================
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function fmtHeure(d) { return pad2(d.getHours()) + 'h' + (d.getMinutes() ? pad2(d.getMinutes()) : ''); }

  // periodes : [{ name, debut, fin, dispo, titre }] → { nom véhicule : { full, label, titre, info } } pour le jour affiché
  //   full, label, titre : indisponibilité (heures, intitulés) ; info : interventions sur un véhicule disponible
  function buildIndispoMap(periodes, day) {
    var map = {};
    if (!day) return map;
    var dayStart = new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime();
    var dayEnd   = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1).getTime();
    function isToday(p) { return p.start < dayEnd && p.end > dayStart; }
    function byStart(a, b) { return a.start < b.start ? -1 : (a.start > b.start ? 1 : 0); }
    function heure(ts) { return fmtHeure(new Date(ts)); }
    // Heures d'une intervention sur véhicule disponible ('' si elle couvre toute la journée)
    function heuresDispo(p) {
      if (p.instant) return heure(p.start);
      var commence = p.start > dayStart, finit = p.end < dayEnd;
      if (commence && finit) return heure(p.start) + ' à ' + heure(p.end);
      if (commence) return 'dès ' + heure(p.start);
      return finit ? 'jusqu’à ' + heure(p.end) : '';
    }

    var byVeh = {};
    periodes.forEach(function(p) {
      if (!p.name || (!p.debut && !p.fin)) return;
      var start = p.debut ? p.debut.getTime() : -Infinity;
      var end   = Infinity;
      var dateOnly = false;
      if (p.fin) {
        // Fin à 00:00 = heure non renseignée → la journée de fin est comprise en entier
        dateOnly = p.fin.getHours() === 0 && p.fin.getMinutes() === 0;
        end = dateOnly
          ? new Date(p.fin.getFullYear(), p.fin.getMonth(), p.fin.getDate() + 1).getTime()
          : p.fin.getTime();
      }
      // Début = fin (à l'heure près) : intervention ponctuelle, affichée quand même
      var instant = end === start;
      if (end < start) return;
      var veh = byVeh[p.name] = byVeh[p.name] || { indispo: [], dispo: [] };
      (p.dispo ? veh.dispo : veh.indispo).push({ start: start, end: end, fin: p.fin, dateOnly: dateOnly, instant: instant, titre: p.titre });
    });

    Object.keys(byVeh).forEach(function(name) {
      var entry = { full: false, label: '', titre: '', info: [] };

      // Véhicule disponible : seul l'intitulé compte (sans intitulé → rien)
      byVeh[name].dispo.filter(isToday).sort(byStart).forEach(function(p) {
        if (!p.titre) return;
        var h = heuresDispo(p);
        entry.info.push((h ? h + ' · ' : '') + p.titre);
      });

      var indispo = byVeh[name].indispo.sort(byStart);
      entry.titre = indispo.filter(isToday).map(function(p) { return p.titre; })
        .filter(function(t, i, arr) { return t && arr.indexOf(t) === i; }).join(' · ');

      // Fusion des périodes qui se chevauchent ou se suivent
      var merged = [];
      indispo.forEach(function(p) {
        var last = merged[merged.length - 1];
        if (!last || p.start > last.end) {
          merged.push({ start: p.start, end: p.end, fin: p.fin, dateOnly: p.dateOnly, instant: p.instant });
          return;
        }
        if (p.end > last.end) { last.end = p.end; last.fin = p.fin; last.dateOnly = p.dateOnly; last.instant = false; }
      });
      var today = merged.filter(isToday);

      if (today.length) {
        var first = today[0];
        if (first.start <= dayStart && first.end >= dayEnd) {
          entry.full = true;
          entry.label = 'indispo';
          if (first.fin) {
            entry.label = 'indispo jusqu’au ' + pad2(first.fin.getDate()) + '/' + pad2(first.fin.getMonth() + 1)
              + (first.dateOnly ? '' : ' ' + fmtHeure(first.fin));
          }
        } else if (today.length === 1 && first.start <= dayStart) {
          entry.label = 'dispo dès ' + heure(first.end);
        } else if (today.length === 1 && first.end >= dayEnd) {
          entry.label = 'dispo jusqu’à ' + heure(first.start);
        } else {
          entry.label = 'indispo ' + today.map(function(p) {
            if (p.instant) return 'à ' + heure(p.start);
            return 'de ' + (p.start <= dayStart ? '00h' : heure(p.start)) + ' à '
              + (p.end >= dayEnd ? '24h' : heure(p.end));
          }).join(' et ');
        }
      }
      if (entry.label || entry.info.length) map[name] = entry;
    });
    return map;
  }

  // ============================================================
  // CORE UPDATE
  // Principe : on laisse propager NotReadyError naturellement.
  // Bubble re-déclenche update.js quand les données sont prêtes.
  // Le hash est écrit UNIQUEMENT après un render réussi.
  // ============================================================
  function runUpdate(props) {

    // ----------------------------------------------------------
    // LIRE LES DONNÉES
    // Ces appels peuvent lancer NotReadyError si les données ne
    // sont pas encore chargées → Bubble re-déclenchera update.js.
    // ----------------------------------------------------------
    var dayDate      = props.day_date;
    var userItems    = readList(props.table_user);
    var sttItems     = readList(props.table_stt);
    var vehItems     = readList(props.table_veh);
    var vehIndispo   = readList(props.table_entretien_veh);
    var chJour                    = readList(props.table_ch_jour);
    var atelierPlaItems           = readList(props.table_pla_atelier);
    var atelierTypeItems          = readList(props.table_type_atelier);
    var atelierTransportTypeItems = readList(props.table_type_atelier_transport);
    var chAll        = readList(props.table_ch);
    var absenceItems    = readList(props.table_absence);
    var absRecItems     = readList(props.table_abs);
    var posteItems     = readList(props.table_poste_atelier);
    var planItems       = readList(props.table_pla);
    var typePlanItems   = readList(props.table_type_planning);
    var chefItems       = readList(props.table_chef);

    // ----------------------------------------------------------
    // HASH CHECK
    // On accède aux champs relationnels (type, equipe, stt, cha)
    // SANS try/catch → NotReadyError se propage → Bubble enregistre
    // la dépendance et re-run quand les champs sont chargés.
    // ----------------------------------------------------------
    var dayDateNorm = dayDate ? (function() { var d = new Date(dayDate); d.setHours(0,0,0,0); return d; }()) : null;
    var hash = 'display:' + (instance.data.isDisplay ? '1' : '0') + '|off:' + (instance.data.isOff ? '1' : '0') + '|tt:' + Object.keys(ttMap).join(',') + '|date:' + (dayDateNorm ? dayDateNorm.toISOString() : '');
    hash += '|u:' + userItems.map(function(u) { return getField(u, fieldUserName) || ''; }).join(',');
    hash += '|s:' + sttItems.map(function(s) { return getField(s, fieldSttName) || ''; }).join(',');
    hash += '|v:' + vehItems.map(function(v) { return getField(v, fieldVehName) || ''; }).join(',');
    // Périodes d'indisponibilité (table planning_entretien_vehicule)
    var indispoPeriodes = vehIndispo.map(function(r) {
      var veh = fieldIndispoVeh ? r.get(fieldIndispoVeh) : null;
      return {
        name:  veh && typeof veh.get === 'function' ? getField(veh, fieldVehName) : null,
        debut: fieldIndispoDebut ? r.get(fieldIndispoDebut) : null,
        fin:   fieldIndispoFin   ? r.get(fieldIndispoFin)   : null,
        dispo: fieldIndispoEstDispo ? r.get(fieldIndispoEstDispo) === true : false,
        titre: getField(r, fieldIndispoIntitule)
      };
    });
    hash += '|vi:' + indispoPeriodes.map(function(p) {
      return p.name + ':' + (p.debut ? p.debut.getTime() : '') + ':' + (p.fin ? p.fin.getTime() : '') + ':' + (p.dispo ? '1' : '0') + ':' + (p.titre || '');
    }).join(',');
    hash += '|abs:' + absenceItems.length;
    // Lit un champ qui peut être un option set (display), un objet Bubble (_id) ou un texte
    function readAbsField(r, field, preferId) {
      if (!field) return '';
      var v = r.get(field);
      if (v === null || v === undefined) return '';
      if (typeof v === 'object' && typeof v.get === 'function') {
        return (preferId ? v.get('_id') : v.get('display')) || v.get('display') || v.get('_id') || '';
      }
      return String(v);
    }
    var absRecs = absRecItems.map(function(r) {
      return {
        userId:      readAbsField(r, fieldAbsUserId, true),
        motif:       readAbsField(r, fieldAbsMotif),
        sousMotif:   readAbsField(r, fieldAbsSousMotif),
        creneau:     readAbsField(r, fieldAbsCreneau),
        commentaire: readAbsField(r, fieldAbsCommentaire)
      };
    });
    hash += '|crmap:' + (creneauMappingRaw || '');
    hash += '|zmap:' + (zonesMappingRaw || '');
    hash += '|absrec:'+ absRecs.map(function(r) {
      return [r.userId, r.motif, r.sousMotif, r.creneau, r.commentaire].join('~');
    }).join(',');
    hash += '|pos:' + posteItems.length;
    hash += '|chDeb:' + (fieldChDateDebut ? chAll.map(function(c) {
      var d = c.get(fieldChDateDebut); return d ? d.getTime() : '';
    }).join(',') : '');
    hash += '|chJ:' + chJour.map(function(c) { return getField(c, fieldChName) || ''; }).join(',');
    hash += '|chef:' + chefItems.map(function(ch) {
      var idChv = fieldChefUserIdChv ? (ch.get(fieldChefUserIdChv) || '') : '';
      var idStt = fieldChefUserIdStt ? (ch.get(fieldChefUserIdStt) || '') : '';
      var deb   = fieldChefDateDebut ? (ch.get(fieldChefDateDebut) ? ch.get(fieldChefDateDebut).getTime() : '') : '';
      var fin   = fieldChefDateFin   ? (ch.get(fieldChefDateFin)   ? ch.get(fieldChefDateFin).getTime()   : '') : '';
      return (idChv || idStt) + ':' + deb + ':' + fin;
    }).join(',');
    hash += '|atelierTrans:' + atelierTransportTypeItems.map(function(t) {
      return t && typeof t.get === 'function' ? (t.get('display') || '') : '';
    }).join(',');
    hash += '|atelierPla:' + atelierPlaItems.map(function(a) {
      if (!a || typeof a.get !== 'function') return '';
      var typeOS  = fieldPlaAtelierType ? a.get(fieldPlaAtelierType) : null;
      var typeStr = typeOS && typeof typeOS.get === 'function' ? (typeOS.get('display') || '') : '';
      var chaObj  = fieldPlaAtelierCha ? a.get(fieldPlaAtelierCha) : null;
      var chaName = chaObj && typeof chaObj.get === 'function' ? (getField(chaObj, fieldChName) || '') : '';
      var com     = fieldPlaAtelierCom ? (a.get(fieldPlaAtelierCom) || '') : '';
      return typeStr + ':' + chaName + ':' + com;
    }).join(',');
    hash += '|chAll:' + chAll.map(function(c) {
      var n = getField(c, fieldChName) || '';
      var tvN = fieldChNameTV ? (getField(c, fieldChNameTV) || '') : '';
      var pId = '';
      if (fieldChParent) {
        try { var pObj = c.get(fieldChParent); pId = (pObj && typeof pObj.get === 'function') ? (pObj.get('_id') || '') : ''; } catch(e) {}
      }
      return n + ':' + tvN + ':' + pId;
    }).join(',');
    hash += '|pla:' + planItems.map(function(p) {
      if (!p || typeof p.get !== 'function') return '';
      var id      = p.get('_id') || '';
      var typeOS  = p.get(fieldPlaType);
      var typeStr = typeOS && typeof typeOS.get === 'function' ? (typeOS.get('display') || '') : '';
      // .length() sans try/catch → NotReadyError propagé si pas chargé
      var eqRef   = fieldPlaEquipe ? p.get(fieldPlaEquipe) : null;
      var eqLen   = (eqRef && typeof eqRef.length === 'function') ? eqRef.length() : 0;
      var sttRef  = fieldPlaStt ? p.get(fieldPlaStt) : null;
      var sttLen2 = (sttRef && typeof sttRef.length === 'function') ? sttRef.length() : 0;
      var chaRef  = fieldPlaCha ? p.get(fieldPlaCha) : null;
      var chaLen  = (chaRef && typeof chaRef.length === 'function') ? chaRef.length() : 0;
      var vehObj    = fieldPlaVehicule ? p.get(fieldPlaVehicule) : null;
      var vehId     = (vehObj && typeof vehObj.get === 'function') ? (vehObj.get('_id') || '') : '';
      var posteOS   = fieldPlaPoste ? p.get(fieldPlaPoste) : null;
      var posteStr  = (posteOS && typeof posteOS.get === 'function') ? (posteOS.get('display') || '') : '';
      var motifOS    = fieldPlaMotif ? p.get(fieldPlaMotif) : null;
      var motifStr   = (motifOS && typeof motifOS.get === 'function') ? (motifOS.get('display') || '') : '';
      var condObjPla    = fieldPlaConducteur ? p.get(fieldPlaConducteur) : null;
      var condIdPla     = (condObjPla && typeof condObjPla.get === 'function') ? (condObjPla.get('_id') || '') : '';
      var condObjSstPla = (!condObjPla && fieldPlaConducteurSst) ? p.get(fieldPlaConducteurSst) : null;
      var condIdSstPla  = (condObjSstPla && typeof condObjSstPla.get === 'function') ? (condObjSstPla.get('_id') || '') : '';
      var comPla        = fieldPlaCom ? (p.get(fieldPlaCom) || '') : '';
      return id + ':' + typeStr + ':' + eqLen + ':' + sttLen2 + ':' + chaLen + ':' + vehId + ':' + posteStr + ':' + motifStr + ':' + condIdPla + ':' + condIdSstPla + ':' + comPla;
    }).join(',');

    // Résultats de recherche chantier — traités séparément du hash principal
    // pour ne pas déclencher un re-render complet du planning
    if (instance.data.lastMasterHash === hash) return;

    // ----------------------------------------------------------
    // DATE
    // day_date utilisé uniquement à l'initialisation (st.date non encore définie).
    // Permet aussi d'ouvrir le planning sur une date spécifique depuis Bubble
    // en réinitialisant le plugin. Une fois la date définie, elle est gérée
    // en interne par le plugin et day_date est ignoré.
    // ----------------------------------------------------------
    var st = instance.data.state;
    if (dayDateNorm && !instance.data.dateInitialized) {
      st.date = dayDateNorm;
      instance.data.dateInitialized = true;
      try { instance.publishState('selected_date', dayDateNorm); } catch(e) {}
    }

    // ----------------------------------------------------------
    // OPTION SETS DYNAMIQUES
    // ----------------------------------------------------------
    var postes = posteItems.map(getDisplay).filter(Boolean);
    if (postes.length) instance.data.postes = postes;

    // Mapping zones : JSON { "display OS": "clé interne" } (chantier, transport, atelier, bureau, absence)
    // Display absent du mapping (ou pas de mapping) → display en minuscules
    var zonesMap = parseMappingJson(zonesMappingRaw, 'mapping_os_zones');
    function zoneKey(display) {
      if (!display) return null;
      var mapped = zonesMap && zonesMap[display];
      return (mapped ? String(mapped).trim() : display).toLowerCase();
    }

    var zoneTypeMap = {};
    typePlanItems.forEach(function(os) {
      var d = getDisplay(os);
      if (d) zoneTypeMap[zoneKey(d)] = os;
    });
    instance.data.zoneTypeMap = zoneTypeMap;
    // ----------------------------------------------------------
    // RESOURCE MAP  (nom → {obj, type})
    // ----------------------------------------------------------
    var resourceMap = {};

    var allEquipiers = [];
    userItems.forEach(function(u) {
      var name = getField(u, fieldUserName);
      if (name) { allEquipiers.push(name); resourceMap[name] = { obj: u, type: 'user' }; }
    });

    var allStt = [];
    sttItems.forEach(function(s) {
      var name = getField(s, fieldSttName);
      if (name) { allStt.push(name); resourceMap[name] = { obj: s, type: 'contact' }; }
    });

    var allVehicules = [];
    var vehiculeOrdreMap      = {};
    var vehiculeLocMap        = {};
    var vehiculeNumInterneMap = {};
    var archivedVehicules     = {};
    vehItems.forEach(function(v) {
      var name = getField(v, fieldVehName);
      if (!name) return;
      allVehicules.push(name);
      resourceMap[name] = { obj: v, type: 'vehicule' };
      if (fieldOrdre) {
        var ord = v.get(fieldOrdre);
        if (ord !== null && ord !== undefined) vehiculeOrdreMap[name] = Number(ord);
      }
      if (fieldVehNumInterne) {
        var num = v.get(fieldVehNumInterne);
        if (num !== null && num !== undefined) vehiculeNumInterneMap[name] = String(num);
      }
      if (fieldVehLoc) {
        var isLoc = v.get(fieldVehLoc);
        if (isLoc) vehiculeLocMap[name] = true;
      }
      if (fieldVehIsArchived) {
        var isArchived = v.get(fieldVehIsArchived);
        if (isArchived) archivedVehicules[name] = true;
      }
    });
    var prevOrdreMap = instance.data.vehiculeOrdreMap || {};
    Object.keys(prevOrdreMap).forEach(function(n) {
      if (vehiculeOrdreMap[n] === undefined) vehiculeOrdreMap[n] = prevOrdreMap[n];
    });
    instance.data.vehiculeOrdreMap      = vehiculeOrdreMap;
    instance.data.vehiculeLocMap        = vehiculeLocMap;
    instance.data.vehiculeNumInterneMap = vehiculeNumInterneMap;
    instance.data.archivedVehicules     = archivedVehicules;

    // MAP véhicule → conducteur par défaut (via field_conduc1 sur l'objet véhicule)
    var defaultConducteurMap = {};
    if (fieldConduc1) {
      vehItems.forEach(function(v) {
        var vName = getField(v, fieldVehName);
        if (!vName) return;
        try {
          var cObj = v.get(fieldConduc1);
          if (cObj && typeof cObj.get === 'function') {
            var cName = getField(cObj, fieldUserName);
            if (cName) {
              defaultConducteurMap[vName] = { name: cName, obj: cObj };
              if (!resourceMap[cName]) resourceMap[cName] = { obj: cObj, type: 'user' };
            }
          }
        } catch(e) {}
      });
    }
    instance.data.defaultConducteurMap = defaultConducteurMap;

    var allChJour = chJour.map(function(c) { return getField(c, fieldChName); }).filter(Boolean);

    // Types atelier dynamiques depuis l'option set
    var atelierTypes = atelierTypeItems.map(function(t) {
      return t && typeof t.get === 'function' ? (t.get('display') || '') : '';
    }).filter(Boolean);

    var atelierTransportTypes = atelierTransportTypeItems.map(function(t) {
      return t && typeof t.get === 'function' ? (t.get('display') || '') : '';
    }).filter(Boolean);
    instance.data.atelierTransportTypes = atelierTransportTypes;

    var POSTE_TO_POOL = {};
    if (posteTypeMappingRaw) {
      posteTypeMappingRaw.split(',').forEach(function(pair) {
        var parts = pair.split('/');
        if (parts.length === 2 && parts[0].trim() && parts[1].trim()) {
          POSTE_TO_POOL[parts[0].trim()] = parts[1].trim();
        }
      });
    }
    if (!Object.keys(POSTE_TO_POOL).length) {
      POSTE_TO_POOL = { 'K2': '⚙️ K2', 'Finition K2': '✅ Finitions K2', 'Fabrication': '🏭 Fabrication' };
    }
    var POOL_TO_POSTE = {};
    Object.keys(POSTE_TO_POOL).forEach(function(k) { POOL_TO_POSTE[POSTE_TO_POOL[k]] = k; });
    instance.data.poolToTypeStr = POOL_TO_POSTE;
    instance.data.posteToPool   = POSTE_TO_POOL;

    // Maps atelier : typeDisplay → [chantierNames] et typeDisplay → chantierName → commentaire
    var atelierTypeChantierMap   = {};
    var atelierChantierCommentMap = {};
    atelierTypes.forEach(function(t) { atelierTypeChantierMap[t] = []; });

    var chantierDebutMap = {};
    atelierPlaItems.forEach(function(a) {
      if (!a || typeof a.get !== 'function') return;
      var typeOS  = fieldPlaAtelierType ? a.get(fieldPlaAtelierType) : null;
      var typeStr = typeOS && typeof typeOS.get === 'function' ? (typeOS.get('display') || '') : '';
      var chaObj  = fieldPlaAtelierCha ? a.get(fieldPlaAtelierCha) : null;
      var chaName = chaObj && typeof chaObj.get === 'function' ? getField(chaObj, fieldChName) : null;
      if (!typeStr || !chaName) return;
      if (!atelierTypeChantierMap[typeStr]) atelierTypeChantierMap[typeStr] = [];
      if (atelierTypeChantierMap[typeStr].indexOf(chaName) === -1) atelierTypeChantierMap[typeStr].push(chaName);
      resourceMap[chaName] = { obj: chaObj, type: 'chantier' };
      if (fieldChDateDebut) {
        try { var d = chaObj.get(fieldChDateDebut); if (d) chantierDebutMap[chaName] = d; } catch(e) {}
      }
      var com = fieldPlaAtelierCom ? (a.get(fieldPlaAtelierCom) || '') : '';
      if (com) {
        if (!atelierChantierCommentMap[typeStr]) atelierChantierCommentMap[typeStr] = {};
        atelierChantierCommentMap[typeStr][chaName] = com;
      }
    });

    instance.data.atelierTypes             = atelierTypes;
    instance.data.atelierTypeChantierMap   = atelierTypeChantierMap;
    instance.data.atelierChantierCommentMap = atelierChantierCommentMap;

    var chantierTvNameMap = {};
    var chantierList = chAll.map(function(c) {
      var name = getField(c, fieldChName);
      if (name) {
        resourceMap[name] = { obj: c, type: 'chantier' };
        if (fieldChDateDebut) {
          var d = c.get(fieldChDateDebut);
          if (d) chantierDebutMap[name] = d;
        }
        if (fieldChNameTV) {
          var tvName = getField(c, fieldChNameTV);
          if (tvName) chantierTvNameMap[name] = tvName;
        }
      }
      return name;
    }).filter(Boolean);
    instance.data.chantierTvNameMap = chantierTvNameMap;

    if (!chantierList.length) {
      var atelierAllChantiers = [];
      atelierTypes.forEach(function(t) {
        (atelierTypeChantierMap[t] || []).forEach(function(n) {
          if (atelierAllChantiers.indexOf(n) === -1) atelierAllChantiers.push(n);
        });
      });
      chantierList = allChJour.concat(atelierAllChantiers)
        .filter(function(n, i, arr) { return arr.indexOf(n) === i; });
    }

    // ----------------------------------------------------------
    // CHEFS DE CHANTIER
    // JOIN en mémoire : field_chef_user_id_chv → userIdMap, field_chef_user_id_stt → sttIdMap
    // ----------------------------------------------------------
    var userIdMap = {};
    userItems.forEach(function(u) {
      var id   = u.get('_id');
      var name = getField(u, fieldUserName);
      if (id && name) userIdMap[id] = name;
    });
    var sttIdMap = {};
    sttItems.forEach(function(s) {
      var id   = s.get('_id');
      var name = getField(s, fieldSttName);
      if (id && name) sttIdMap[id] = name;
    });

    var months3 = ['jan.','fév.','mar.','avr.','mai','juin','juil.','août','sep.','oct.','nov.','déc.'];
    function fmtDate(d) {
      if (!d) return '?';
      return d.getDate() + ' ' + months3[d.getMonth()] + ' ' + d.getFullYear();
    }

    // JOIN chantier ID → nom (depuis chAll déjà chargé)
    var chantierIdToNameMap = {};
    chAll.forEach(function(c) {
      var id   = c.get('_id');
      var name = getField(c, fieldChName);
      if (id && name) chantierIdToNameMap[id] = name;
    });

    var chantierChefMap = {}; // { chantierName → [{ name, dateDebut, dateFin, isStartingToday }] }
    var currentDateTs = st.date ? st.date.getTime() : null;

    chefItems.forEach(function(ch) {
      if (!ch || typeof ch.get !== 'function') return;

      // Résoudre le nom du chef via JOIN
      var chefName = null;
      if (fieldChefUserIdChv) {
        var idChv = ch.get(fieldChefUserIdChv);
        if (idChv) chefName = userIdMap[idChv] || null;
      }
      if (!chefName && fieldChefUserIdStt) {
        var idStt = ch.get(fieldChefUserIdStt);
        if (idStt) chefName = sttIdMap[idStt] || null;
      }
      if (!chefName) return;

      // Chantier parent via JOIN (Text ID → nom, pas de N+1)
      var chParentId   = fieldChefParentId ? ch.get(fieldChefParentId) : null;
      var chParentName = chParentId ? (chantierIdToNameMap[chParentId] || null) : null;
      if (!chParentName) return;

      var dateDebut = fieldChefDateDebut ? ch.get(fieldChefDateDebut) : null;
      var dateFin   = fieldChefDateFin   ? ch.get(fieldChefDateFin)   : null;

      var isStartingToday = false;
      if (currentDateTs && dateDebut) {
        var debTs = new Date(dateDebut); debTs.setHours(0,0,0,0);
        isStartingToday = debTs.getTime() === currentDateTs;
      }

      if (!chantierChefMap[chParentName]) chantierChefMap[chParentName] = [];
      chantierChefMap[chParentName].push({
        name:            chefName,
        dateDebut:       dateDebut,
        dateFin:         dateFin,
        isStartingToday: isStartingToday,
        label:           chefName + ' · ' + fmtDate(dateDebut) + ' → ' + fmtDate(dateFin),
      });
    });

    instance.data.chantierChefMap  = chantierChefMap;

    instance.data.chantierList     = chantierList;
    instance.data.chSearchResults  = chantierList;
    if (instance.data.pickerRenderList) instance.data.pickerRenderList();
    instance.data.resourceMap      = resourceMap;
    instance.data.indispoVehicules = buildIndispoMap(indispoPeriodes, st.date);
    instance.data.chantierDebutMap = chantierDebutMap;

    // ----------------------------------------------------------
    // LIGNES depuis le planning
    // ----------------------------------------------------------
    var rows     = { chantier:[], transport:[], atelier:[], bureau:[] };
    var absences = {};

    var absInfo = {};

    // Mapping créneau : JSON { "display OS": "texte à afficher" } (sans mapping → display brut)
    var creneauMap = parseMappingJson(creneauMappingRaw, 'mapping_os_creneau');
    function creneauLabel(display) {
      if (!creneauMap) return display;
      return creneauMap[display] || '';
    }

    // Fusionne les records de table_abs d'un user pour un motif (plusieurs records possibles le même jour)
    function buildAbsInfo(userId, motif) {
      if (!userId) return null;
      var recs = absRecs.filter(function(r) { return r.userId === userId && r.motif === motif; });
      if (!recs.length) return null;
      function uniq(arr) { return arr.filter(function(v, i) { return v && arr.indexOf(v) === i; }); }
      return {
        sousMotif:   uniq(recs.map(function(r) { return r.sousMotif; })).join(' / '),
        creneau:     uniq(recs.map(function(r) { return creneauLabel(r.creneau); })).join(' + '),
        commentaire: uniq(recs.map(function(r) { return r.commentaire; })).join(' / ')
      };
    }

    var absenceMotifMap  = {};
    var absenceRowIdMap  = {};
    absenceItems.forEach(function(a) {
      var motif = getDisplay(a);
      if (motif) { absences[motif] = []; absenceMotifMap[motif] = a; }
    });
    instance.data.absenceMotifMap = absenceMotifMap;

    var usedEquipiers = {};
    var usedStt       = {};
    var usedVehicules = {};

    planItems.forEach(function(planObj) {
      if (!planObj || typeof planObj.get !== 'function') return;

      var typeOS  = planObj.get(fieldPlaType);
      var typeStr = getDisplay(typeOS);
      if (!typeStr) return;

      var commentaire = planObj.get(fieldPlaCom) || '';
      var rowId = (fieldPlaRowId ? planObj.get(fieldPlaRowId) : null) || '';

      // Équipiers
      var equipeList = readList(planObj.get(fieldPlaEquipe));
      var equipiers  = [];
      equipeList.forEach(function(u) {
        var name = getField(u, fieldUserName);
        if (name) { equipiers.push({ name: name, type: 'equipier', id: u.get('_id') || '' }); usedEquipiers[name] = true; }
      });

      // Sous-traitants
      var sttList = readList(planObj.get(fieldPlaStt));
      sttList.forEach(function(s) {
        var name = getField(s, fieldSttName);
        if (name) { equipiers.push({ name: name, type: 'soustraitant' }); usedStt[name] = true; }
      });

      // Chantiers
      var chaList   = readList(planObj.get(fieldPlaCha));
      var chantiers = chaList.map(function(c) {
        var name = getField(c, fieldChName);
        if (name && !resourceMap[name]) resourceMap[name] = { obj: c, type: 'chantier' };
        return name ? { name: name, type: 'chantier', origPool: null } : null;
      }).filter(Boolean);

      // Véhicule
      var vehObj  = planObj.get(fieldPlaVehicule);
      var vehName = vehObj && typeof vehObj.get === 'function' ? getField(vehObj, fieldVehName) : null;
      if (vehName) usedVehicules[vehName] = true;

      // Conducteur (override planning ou défaut véhicule)
      var conducteur = null;
      var condObjRow = fieldPlaConducteur ? planObj.get(fieldPlaConducteur) : null;
      if (condObjRow && typeof condObjRow.get === 'function') {
        var cRowName = getField(condObjRow, fieldUserName);
        if (cRowName) {
          conducteur = { name: cRowName, obj: condObjRow, type: 'equipier' };
          if (!resourceMap[cRowName]) resourceMap[cRowName] = { obj: condObjRow, type: 'user' };
        }
      }
      if (!conducteur && fieldPlaConducteurSst) {
        var condSstRow = planObj.get(fieldPlaConducteurSst);
        if (condSstRow && typeof condSstRow.get === 'function') {
          var cSstName = getField(condSstRow, fieldSttName);
          if (cSstName) {
            conducteur = { name: cSstName, obj: condSstRow, type: 'soustraitant' };
            if (!resourceMap[cSstName]) resourceMap[cSstName] = { obj: condSstRow, type: 'soustraitant' };
          }
        }
      }
      var typeNorm = zoneKey(typeStr);
      // Fallback conducteur par défaut du véhicule (field_conduc1) — seulement pour chantier/transport
      if (!conducteur && vehName && defaultConducteurMap[vehName] && (typeNorm === 'chantier' || typeNorm === 'transport')) {
        conducteur = defaultConducteurMap[vehName];
      }

      if (typeNorm === 'absence') {
        var motifOS  = planObj.get(fieldPlaMotif);
        var motifStr = getDisplay(motifOS);
        if (motifStr) {
          if (!absences[motifStr]) absences[motifStr] = [];
          if (rowId && !absenceRowIdMap[motifStr]) absenceRowIdMap[motifStr] = rowId;
          equipiers.forEach(function(eq) {
            if (absences[motifStr].indexOf(eq.name) === -1) absences[motifStr].push(eq.name);
            var info = buildAbsInfo(eq.id, motifStr);
            if (info) {
              if (!absInfo[motifStr]) absInfo[motifStr] = {};
              absInfo[motifStr][eq.name] = info;
            }
          });
        }

      } else if (typeNorm === 'chantier') {
        rows.chantier.push({
          rowId:       rowId,
          chantiers:   chantiers,
          equipiers:   equipiers,
          vehicules:   vehName ? [{ name: vehName, type: 'vehicule' }] : [],
          conducteur:  conducteur,
          commentaire: commentaire,
        });

      } else if (typeNorm === 'transport') {
        var chantiersForTransport = chantiers.map(function(c) {
          var derivedPool = null;
          atelierTransportTypes.forEach(function(t) {
            if (!derivedPool && (atelierTypeChantierMap[t] || []).indexOf(c.name) !== -1) derivedPool = t;
          });
          return { name: c.name, type: c.type, origPool: derivedPool };
        });
        rows.transport.push({
          rowId:       rowId,
          chantiers:   chantiersForTransport,
          equipiers:   equipiers,
          vehicule:    vehName ? { name: vehName, type: 'vehicule' } : null,
          conducteur:  conducteur,
          commentaire: commentaire,
        });

      } else if (typeNorm === 'atelier') {
        var posteOS  = planObj.get(fieldPlaPoste);
        var posteStr = getDisplay(posteOS) || (postes[0] || 'K2');
        var postePool = POSTE_TO_POOL[posteStr] || null;
        var chantiersWithPool = chantiers.map(function(c) {
          return { name: c.name, type: c.type, origPool: postePool };
        });
        rows.atelier.push({
          rowId:       rowId,
          poste:       posteStr,
          chantiers:   chantiersWithPool,
          equipiers:   equipiers,
          commentaire: commentaire,
        });

      } else if (typeNorm === 'bureau') {
        rows.bureau.push({
          rowId:       rowId,
          equipiers:   equipiers,
          vehicule:    vehName ? { name: vehName, type: 'vehicule' } : null,
          conducteur:  conducteur,
          commentaire: commentaire,
        });
      }
    });

    // Tri zone chantier par ordre croissant du véhicule (sans véhicule → fin)
    rows.chantier.sort(function(a, b) {
      var vA = a.vehicules && a.vehicules[0] ? a.vehicules[0].name : null;
      var vB = b.vehicules && b.vehicules[0] ? b.vehicules[0].name : null;
      var oA = vA !== null && vehiculeOrdreMap[vA] !== undefined ? vehiculeOrdreMap[vA] : Infinity;
      var oB = vB !== null && vehiculeOrdreMap[vB] !== undefined ? vehiculeOrdreMap[vB] : Infinity;
      return oA - oB;
    });

    // ----------------------------------------------------------
    // POOLS = total − utilisés dans le planning
    // ----------------------------------------------------------
    st.pools.equipiers     = allEquipiers.filter(function(n) { return !usedEquipiers[n]; });
    st.pools.soustraitants = allStt.filter(function(n)       { return !usedStt[n]; });
    st.pools.vehicules     = allVehicules.filter(function(n) { return !usedVehicules[n] && !archivedVehicules[n]; });

    function notInRows(name, zoneRows) {
      return !zoneRows.some(function(r) {
        return (r.chantiers || []).some(function(c) { return c.name === name; });
      });
    }

    // Pool-aware : un chantier ne disparaît d'un pool que s'il a été posé DEPUIS ce pool
    function notInRowsForPool(name, poolKey, zoneRows) {
      return !zoneRows.some(function(r) {
        return (r.chantiers || []).some(function(c) { return c.name === name && c.origPool === poolKey; });
      });
    }

    st.pools.chantiers.chantier = allChJour.filter(function(n) { return notInRows(n, rows.chantier); });

    var atelierTransportTypeSet = {};
    atelierTransportTypes.forEach(function(t) { atelierTransportTypeSet[t] = true; });

    atelierTypes.forEach(function(t) {
      var relevantRows = atelierTransportTypeSet[t] ? rows.transport : rows.atelier;
      st.pools.chantiers[t] = (atelierTypeChantierMap[t] || []).filter(function(n) {
        return notInRowsForPool(n, t, relevantRows);
      });
    });

    // Conserver les lignes "locales" (non encore sauvegardées en DB)
    // Une ligne locale = rowId jamais apparu dans la DB (créé dans ce navigateur)
    // Si un rowId était en DB au render précédent mais n'y est plus → supprimé → ne pas réinjecter
    var dbRowIds = {};
    planItems.forEach(function(p) {
      if (!p || typeof p.get !== 'function') return;
      var rid = fieldPlaRowId ? p.get(fieldPlaRowId) : null;
      if (rid) dbRowIds[rid] = true;
    });
    var prevDbRowIds  = instance.data.lastDbRowIds || {};
    var prevRenderDate = instance.data.lastRenderDate;
    var dateUnchanged = prevRenderDate && st.date && prevRenderDate.getTime() === st.date.getTime();
    if (dateUnchanged) {
      ['chantier', 'transport', 'atelier', 'bureau'].forEach(function(zone) {
        var prevRows = st.rows[zone] || [];
        prevRows.forEach(function(r) {
          var wasEverInDb = prevDbRowIds[r.rowId];
          if (r.rowId && !dbRowIds[r.rowId] && !wasEverInDb) {
            rows[zone].push(r);
          }
        });
      });
    }

    st.rows     = rows;
    st.absences = absences;
    st.absInfo  = absInfo;
    st.isOff   = instance.data.isOff;
    // Conserver les IDs d'absence générés localement, pas encore en BDD, uniquement pour leur jour
    var absDay = st.date ? st.date.getTime() : 0;
    if (instance.data.absenceRowIdDay === absDay) {
      var existingAbsRowIds = instance.data.absenceRowIdMap || {};
      Object.keys(existingAbsRowIds).forEach(function(m) {
        if (!absenceRowIdMap[m] && !prevDbRowIds[existingAbsRowIds[m]]) absenceRowIdMap[m] = existingAbsRowIds[m];
      });
    }
    instance.data.absenceRowIdMap = absenceRowIdMap;
    instance.data.absenceRowIdDay = absDay;

    // ----------------------------------------------------------
    // MAP conducteur → véhicules (highlight drag)
    // Relation profonde (vehicule → user) : wrapped en try/catch
    // car optionnel et peut ne pas être chargé sur certains cycles.
    // ----------------------------------------------------------
    if (fieldConduc1 || fieldConduc2) {
      var condMap = {};
      vehItems.forEach(function(v) {
        var vName = getField(v, fieldVehName);
        if (!vName) return;
        [fieldConduc1, fieldConduc2].forEach(function(f) {
          if (!f) return;
          try {
            var cObj = v.get(f);
            if (cObj && typeof cObj.get === 'function') {
              var cName = getField(cObj, fieldUserName);
              if (cName) {
                if (!condMap[cName]) condMap[cName] = [];
                if (condMap[cName].indexOf(vName) === -1) condMap[cName].push(vName);
              }
            }
          } catch(e) {}
        });
      });
      instance.data.conducteurToVehiculeNames = condMap;
    }

    // Map enfant → nom TV du parent — construit depuis resourceMap (objets de table_pla)
    var chantierParentMap = {};
    if (fieldChParent) {
      Object.keys(resourceMap).forEach(function(name) {
        var entry = resourceMap[name];
        if (!entry || entry.type !== 'chantier') return;
        var parentObj = null;
        try { parentObj = entry.obj.get(fieldChParent); } catch(e) {}
        if (!parentObj || typeof parentObj.get !== 'function') return;
        var parentName = getField(parentObj, fieldChName);
        if (!parentName) return;
        var parentTvName = (fieldChNameTV ? (getField(parentObj, fieldChNameTV) || null) : null) || parentName;
        chantierParentMap[name] = parentTvName;
      });
    }
    instance.data.chantierParentMap = chantierParentMap;

    // ----------------------------------------------------------
    // RENDER + COMMIT HASH
    // Le hash est écrit UNIQUEMENT après un render réussi.
    // Si quoi que ce soit a throwé avant ce point, le hash
    // reste à sa valeur précédente → prochain appel réessaie.
    // ----------------------------------------------------------
    if (instance.data.render) instance.data.render();
    instance.data.lastMasterHash  = hash;
    instance.data.lastRenderDate  = st.date;
    instance.data.lastDbRowIds    = dbRowIds;
  }
}