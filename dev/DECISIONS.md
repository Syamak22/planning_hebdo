# Plugin « planning_hebdo » — fiche de reprise

À lire en premier, puis le dernier journal de dev/journal/. Mise à jour : 2026-12-03.

## 1. Le besoin (tel que compris)

Planning par jour (chantier, transport, atelier, bureau, absences), en édition (glisser-déposer, pickers) ou en affichage TV.
Plugin en production. Priorité de l'utilisateur : tester tous les cas d'usage pour être sûr que rien ne bugue.
**À faire relire par l'utilisateur.**

## 2. Décisions

- **On édite directement `initialize4.js`, `update4.js`, `preview4.js` à la racine** : pas de copie dans `dev/`, pas de `publish.sh`. Pourquoi : git sert de point de retour. Remplace les §1 et §7 de METHODE-TRAVAIL.md pour ce plugin.
- **La vérification de syntaxe est faite par `dev/tests/run.js`.** Pourquoi : il n'y a plus de `publish.sh`.
- **Lecture par properties, écriture par états + events (workflows Bubble).** Pas de Data API pour l'instant ; changement probable plus tard.
- **Les workflows Bubble retrouvent les lignes par `row_id_source` / `row_id_drop` seuls, sans la date.** Un `row_id` doit donc être unique entre les jours.
- **Un `row_id` d'absence n'est conservé que pour son jour** (`absenceRowIdDay`), et jamais s'il vient de la base d'un rendu précédent.
- **Indisponibilités véhicules** (2026-12-03) : `table_entretien_veh` (remplace `liste_veh_indispo`) reçoit des `planning_entretien_vehicule` (filtrés sur le jour par Bubble) ; seuls `vehicule`, `date_debut`, `date_fin` sont lus (properties `field_entretien_veh_vehicule`, `field_entretien_veh_date_debut`, `field_entretien_veh_date_fin`). Pas de type ni infobulle. Fin à 00:00 = journée de fin comprise.
- **Intitulé et véhicule disponible** (2026-12-03) : properties `field_entretien_veh_est_dispo` (yes/no, vide = indisponible) et `field_entretien_veh_intitule` (texte). Disponible : plaque normale, pastille bleue « 🔧 heures · intitulé » (rien sans intitulé). Indisponible : intitulé ajouté après les heures s'il existe. Texte long coupé avec « … ». Début = fin à l'heure près : affiché (« indispo à 14h »).
- **`bug()` dans les tests** = comportement attendu qui échoue aujourd'hui : affiché à chaque passage sans bloquer. Une fois corrigé, le passer en `test()`.

## 3. Maquettes validées

- `dev/maquettes/01-indispo-vehicule-A.html` : pastille horaire dans l'étiquette ; gris barré = toute la journée, orange = partiel (« dispo dès 08h », « dispo jusqu’à 14h ») ; textes : « indispo jusqu’au 20/12 08h », « indispo de 10h à 12h ». Sans encart récapitulatif.
- `dev/maquettes/02-intervention-intitule.html` : intitulé et véhicule disponible, avec l'heure sur la pastille bleue.

## 4. Avancement

- Tests : `node dev/tests/run.js [filtre]` → 126 réussis, 0 échoué, 12 bugs connus (liste affichée par la commande).
- Captures : `node dev/visual/shots.js` → `dev/visual/out/` (`W=900` pour changer la largeur).
- Non couvert : `preview4.js` (syntaxe seulement), le glisser à la souris réelle (événements simulés), l'ajustement de hauteur, les workflows Bubble.

## 5. Prochaines étapes

0. Indisponibilités véhicules : à valider dans Bubble (properties créées par l'utilisateur, filtre). Impression non vérifiée visuellement ; `preview4.js` inchangé.

1. **Les bugs connus ne sont pas corrigés** (choix de l'utilisateur, 2026-12-03) : il ne les constate pas à l'usage. Ils sont reproduits en test seulement, avec un Bubble simulé. Ne pas les corriger sans demande.
   - Exception, absences après changement de jour : confirmé dans Bubble (18 et 19 décembre 2026 avec le même `row_id`), **corrigé le 2026-12-03, à valider dans Bubble**.
2. Questions ouvertes :
   - Lignes déjà en base avec un `row_id` partagé entre deux jours : à réparer.
   - (Réglé) Le workflow de duplication (`copy_planning`) génère un nouveau `row_id` : il ne crée pas de doublons.
   - Un véhicule déjà placé ne peut pas être glissé vers une autre ligne, alors qu'un code prévoit de déplacer toute la ligne avec lui (jamais atteint). Voulu ?
   - Le réordonnancement des étiquettes ne publie aucun état : doit-il être enregistré en base ?
