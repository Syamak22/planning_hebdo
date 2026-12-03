# Écrire dans Bubble depuis un plugin (Data API) — méthode générique

Pour un agent qui développe un plugin Bubble qui doit **lire et écrire directement en base**, sans workflow Bubble, avec une configuration (`json_config`) qui dit *où* va chaque donnée : dans une **colonne** d'une table, ou dans un **champ JSON** (`data_json`).

Les passages **Exemple** viennent d'un plugin réel et illustrent seulement : à transposer, pas à recopier.
Complète `METHODE-TRAVAIL.md` (tests, captures, journal) : une écriture n'est livrée que testée avec un faux `fetch` (§9).

---

## 0. Avant de choisir cette approche (à dire à l'utilisateur)

Écrire depuis le navigateur supprime les workflows, mais déplace des responsabilités :

| Point | Conséquence |
|---|---|
| **Le token est dans le navigateur** | La sécurité repose sur les **Privacy Rules** et les droits de la Data API de Bubble, pas sur le plugin. Donner un token à droits limités ; ne jamais l'afficher, le journaliser ni l'écrire dans un fichier. |
| **Pas de « tout ou rien »** | Chaque appel à la Data API est indépendant : écrire dans deux tables = deux appels, et rien ne garantit que les deux réussissent. Un échec entre les deux laisse un état partiel : il faut prévoir la reprise (§6). Voir l'explication juste en dessous. |
| **Pas de règle serveur** | Un contrôle qu'un workflow faisait (cohérence, droits métier) doit être refait dans le plugin, ou rester côté Bubble s'il est critique. |
| **Un champ calculé par Bubble** | Reste calculé par Bubble (ex. un nom d'affichage) : le plugin n'écrit que les champs « sources ». |

**Le « tout ou rien » (ce que les bases de données appellent une transaction)**

Une transaction est un ensemble d'écritures qui réussissent **toutes ensemble ou pas du tout** : si l'une échoue, les autres sont annulées automatiquement. La Data API de Bubble n'en offre pas : chaque appel est définitif dès qu'il réussit, et rien ne le défait si l'appel suivant échoue.

*Exemple : créer une zone demande trois écritures : (1) créer l'enregistrement de données de la zone, (2) créer la zone elle-même en la reliant à ces données, (3) mettre à jour le parent. Si (1) réussit et que (2) échoue (réseau coupé, droit refusé), il reste en base une donnée orpheline que personne n'a reliée, et le plugin ne peut pas « annuler » (1).*

Conséquences pour le plugin :
- **Un seul appel = pas de problème.** Modifier une colonne, ou une clé d'un JSON, est une seule écriture : elle réussit ou échoue entière. La plupart des enregistrements sont dans ce cas.
- **Plusieurs appels = il faut gérer le partiel.** Le plugin retient ce qui a déjà été créé (les ids) pour **reprendre là où il s'est arrêté** au clic suivant, sans rien recréer (§6), et il fait tous ses contrôles **avant** la première écriture (§5.3) pour éviter les échecs évitables.
- **Ce qui doit absolument être « tout ou rien »** ou protégé côté serveur reste en workflow Bubble, que le plugin appelle (voir §8).

---

## 1. Principe

Le plugin ne sauvegarde jamais « tout ». Il :
1. garde un **état courant** et un **état de base** (dernier état lu ou enregistré) ;
2. calcule la **liste des modifications** = différence entre les deux ;
3. **route** chaque modification vers sa destination (table + colonne, ou clé d'un JSON) d'après la **config** ;
4. écrit **seulement ce qui a changé**, destination par destination ;
5. ne marque « enregistré » (la base prend la valeur courante) que ce qui l'est **vraiment**.

Enregistrement **manuel** (bouton Enregistrer) recommandé : diff lisible, annulation ligne par ligne, historique. Pas d'autosave tant que ce n'est pas un besoin.

---

## 2. La configuration (`json_config`) : tout ce qui est un nom vient d'ici

Une property texte du plugin contient un JSON. **Aucun nom de table, de champ, de clé ni d'URL en dur dans le code.** Squelette :

```json
{
  "api": "https://monapp.bubbleapps.io/version-test/api/1.1/obj",
  "debug": false,
  "tables": { "fiche": "ma_table", "donnees": "ma_table_data", "historique": "historique" },
  "fields": {
    "fiche":   { "titre": "display_name", "statut": "statut", "data": "lien_vers_donnees" },
    "donnees": { "json": "data_json" },
    "historique": { "json": "json_data", "date": "date", "user": "user", "type": "type", "lien": "parent" }
  }
}
```

Règles :
- **Clé manquante = le plugin n'écrit rien et nomme la clé** (« json_config incomplet : fields.fiche.statut »). Une fonction `need({...})` liste les clés requises et les manquantes ; on la lance avant toute lecture ou écriture.
- Clés **facultatives** : seulement si le plugin sait fonctionner sans, et cela est écrit dans la doc.
- Les noms viennent de **l'API de Bubble** (ceux de la Data API), qui peuvent différer des noms vus dans l'éditeur ou dans les listes passées en property (champ renommé). Prévoir une clé « nom interne » seulement si on le constate.
- Valeur Bubble à écrire (ex. un statut) : **le nom affiché de l'option**, lu dans la config (ex. `json_statuts`), jamais deviné.

**Exemple** : ce plugin demande ~40 clés (`tables.*`, `fields.chantier.*`, `fields.data.json`, `fields.historique.*`…) ; s'il en manque une, l'écran affiche « json_config incomplet : … » et rien n'est écrit.

---

## 3. Où va chaque donnée : colonne ou JSON

Chaque champ du plugin est **déclaré une fois** dans un registre, avec sa destination :

```js
F("id_du_champ", "type", "Libellé", { json: true })                 // clé du data_json
F("autre_champ", "type", "Libellé", { column: "colonne_config" })   // colonne d'une table
```

**Règle de choix**
- **Colonne** : tout ce qu'on **filtre, trie, cherche, joint** ou qu'un autre plugin / une page Bubble doit lire (statuts, dates, relations, adresses, listes d'utilisateurs…).
- **JSON** : le reste (textes libres, cases à cocher, listes de lignes sans recherche, paramètres). Avantage : ajouter ou déplacer un champ **ne change pas la structure** de la base.
- **Table dédiée** (une ligne par élément) : quand les éléments doivent être **filtrés par date, joints ou lus par un autre plugin** (ex. des commandes, des affectations avec dates). Écrire alors une ligne par élément (POST / PATCH / DELETE).

**Structure du JSON conseillée** : `{ "v": 1, "data": { "<id du champ>": valeur } }`.
- Une seule table de clés, **pas de clé par écran ni par étape** : on déplace souvent un champ d'un écran à l'autre, le JSON ne doit pas bouger.
- `v` = version du format, réservée aux migrations futures.
- L'endroit où est rangé un champ (quel enregistrement) est décidé par une propriété du champ (ex. `scope`), pas par l'écran où il s'affiche.

Le **lieu de stockage doit être documenté** pour chaque champ (un fichier `MODELE-DONNEES.md`, idéalement généré à partir du registre par un script lancé avec les tests, pour qu'il ne se périme pas).

---

## 4. Lecture

- Appels `GET` : `<api>/<table>/<id>` pour un objet ; `…/<table>?constraints=[…]` pour une recherche.
- La réponse Bubble est enveloppée : `{ "response": { … } }` (un objet) ou `{ "response": { "results": [], "cursor": 0, "count": n, "remaining": n } }` (une liste).
- **Pagination** : tant que `remaining > 0`, redemander avec `cursor` (prévoir une borne de sécurité, ex. 50 pages).
- Une relation arrive comme un **id** (parfois un objet : normaliser avec une fonction `relId`). Une liste de relations = tableau d'ids.
- Dates : instants UTC (ISO). Si la base est réglée sur un fuseau (ex. Paris), **convertir explicitement** à la lecture (jour affiché) et à l'écriture (instant correspondant à minuit dans ce fuseau), sans passer par le fuseau du navigateur.
- JSON illisible dans une colonne texte : l'**afficher comme erreur** et bloquer son écriture (§5.4), jamais le traiter comme vide.
- **Hydrater** l'état depuis la lecture, puis **copier cet état dans la base** (`base = clone(état)`) : au chargement, aucune modification n'est « en attente ».

---

## 5. Écrire : méthode pas à pas

### 5.1 Calculer les modifications
Une fonction `computePending()` compare `état` et `base` champ par champ et renvoie une liste `{ key, label, from, to, undo }`. Elle sert **trois fois** : barre « N modifications non enregistrées », annulation ligne par ligne, écriture + historique.
- La clé identifie le champ (et la zone / ligne s'il y en a plusieurs).
- La comparaison se fait sur une **représentation normalisée** (ex. dossiers comparés par id, pas par nom).

### 5.2 Trier par destination
Chaque modification appartient à **une** destination déduite du registre et de la config. Les modifications qui n'ont pas de destination branchée restent **en attente** avec un message honnête (« pas encore branché : rien n'a été écrit »), jamais « enregistré ».

### 5.3 Contrôles AVANT d'écrire
Fonction `preflight` : config complète, utilisateur connu, valeurs obligatoires, cohérence métier. **Si un contrôle échoue : aucune écriture**, message qui dit quoi corriger. C'est ce qui évite les états partiels évitables.

### 5.4 Écrire dans l'ordre, une destination à la fois (« étapes »)
Chaque destination est une fonction `stageXxx()` qui renvoie une promesse ; on les enchaîne.

**a) Colonnes d'une table** : un seul `PATCH <api>/<table>/<id>` avec un **corps minimal** (uniquement les colonnes modifiées).
- Vider un champ : envoyer `null` (vérifier le comportement de la Data API pour chaque type).
- Relation : l'**id** ; liste de relations : **tableau d'ids** ; yes/no : `true` / `false` ; adresse : `{address, lat, lng}` ; liste de textes : tableau.
- Valeur « option set » : le **nom affiché** de l'option.

**b) Clés d'un champ JSON** (méthode « relire / modifier / réécrire ») :
1. `GET` de l'enregistrement **juste avant d'écrire** (jamais le JSON chargé à l'ouverture : un autre compte a pu écrire entre-temps) ;
2. `JSON.parse` ; **illisible → ne rien écrire**, erreur claire (on n'écrase jamais) ;
3. ne changer **que les clés modifiées ici** ; toutes les autres sont conservées telles quelles (clé inconnue, ajout d'un collègue, version future) ; poser `v` s'il manque ;
4. `PATCH` du **texte complet** (Bubble n'écrit pas « un bout » d'un champ texte).

**c) Listes d'éléments identifiés** (cases à cocher, lignes saisies) dans un JSON : **fusion à trois versions** pour ne pas écraser un autre compte.
- `base` = liste chargée, `mine` = liste modifiée ici, `theirs` = liste relue juste avant l'écriture.
- On part de `theirs`, puis on applique seulement ce qui a changé ici : ligne ajoutée ici → ajoutée ; supprimée ici → retirée ; modifiée ici → notre version ; ajoutée ou modifiée ailleurs et non touchée ici → gardée ; supprimée ailleurs → reste supprimée.
- Il faut un **id stable par ligne** ; sans id, on retombe sur « notre version ».
- Pour un texte libre modifié des deux côtés : le dernier qui enregistre gagne (à dire à l'utilisateur).

**d) Table dédiée (une ligne par élément)** : pour chaque élément, `POST` (création), `PATCH` (modifié) ou `DELETE` (supprimé). On ne réécrit pas une ligne inchangée (comparer une **signature**). Chaque opération réussie est **rebasée aussitôt** (§5.5).

**e) Création d'un enregistrement lié** : `POST` (la réponse donne l'`id`, dans `id` ou `response.id` : tolérer les deux), puis `PATCH` du propriétaire pour pointer vers lui.

### 5.5 Rebaser au fur et à mesure
Dès qu'une étape réussit, **ce qu'elle a écrit devient la base** (`base[champ] = clone(état[champ])`). Si l'étape suivante échoue, l'étape déjà écrite **n'est pas remise en attente** et ne sera pas réécrite au prochain clic.

### 5.6 Historique : en dernier
Un enregistrement d'historique par clic sur Enregistrer, écrit **après** les autres étapes, contenant la liste des modifications **réellement écrites** (`{ key, label, from, to }`). Un champ écrit à deux endroits = une seule ligne d'historique.
- Si une étape a écrit puis qu'une autre échoue : l'historique de **ce qui est écrit** est quand même envoyé.
- Si l'historique lui-même échoue : le garder (`pendingHistory`) et proposer « Réessayer l'historique ». Les données ne sont pas perdues, seul le journal manque.

### 5.7 Après succès
Plus de modification en attente, confirmation visible, relecture éventuelle de la base pour repartir de l'état réel. « Enregistrer et fermer » ne ferme que si plus rien n'est en attente.

### 5.8 Après échec
Rien n'est rebasé pour l'étape qui échoue ; la modification reste en attente ; **message précis** (code HTTP + raison renvoyée par Bubble + nom de l'étape). L'utilisateur peut réessayer par le même bouton.

---

## 6. Reprise sans doublon

Pendant un enregistrement multi-étapes, conserver dans une structure de session (ex. `CONN.created`) **tout ce qui a été créé** (id d'un `POST` réussi) tant que les étapes suivantes ne sont pas finies. Au clic suivant sur Enregistrer, on **reprend là où on s'est arrêté** : on ne recrée rien, on ne relie que ce qui manque.
- Pendant l'écriture : bloquer le bouton (état « Enregistrement… »), ne pas relire la base en direct, ne pas permettre de fermer.
- Prévoir **un test par point de coupure** : l'échec après chaque étape, puis la reprise.

---

## 7. Tokens expirés ou absents

- Le plugin **ne rafraîchit jamais un token lui-même** : il le reçoit par une property.
- Token vide ou refusé (HTTP 400 / 401) → il déclenche un **événement Bubble** (ex. `token_expire`), attend qu'un **nouveau token** arrive dans la property (délai court, ex. 30 s), **rejoue l'appel une seule fois**, puis, si ça échoue encore, affiche l'erreur d'origine.
- Après un échec : ne pas redéclencher pendant un délai (ex. 2 min), pour qu'une vraie erreur 400 ne boucle pas.
- Le token n'entre pas dans la clé qui décide de recharger les données : un token renouvelé **ne recharge pas** la fiche.
- Il n'est **jamais** affiché (le panneau de debug montre les appels sans lui).

---

## 8. Quand appeler quand même un workflow Bubble

Le plugin peut appeler un **workflow backend exposé en API** (URL en property ou en config) pour ce que la Data API ne sait pas faire : champ **calculé par Bubble** à recalculer après écriture, traitement lourd, règle de sécurité serveur. Un échec de ce workflow ne doit pas annuler ce qui a déjà été écrit : il produit un **avertissement**, pas une erreur bloquante.

---

## 9. Verrous et garde-fous

- **Suppression** : ne pas laisser un `DELETE` sur une table sensible tant que les contrôles métier (ce qui pointe vers l'enregistrement) ne sont pas définis. Un verrou dans la fonction d'appel (`apiCall`) qui refuse le `DELETE` sur cette table est volontaire et se retire consciemment.
- **Écrasement** : JSON illisible, enregistrement introuvable, utilisateur inconnu → on n'écrit pas.
- **Débogage** : option `debug` dans la config qui affiche un panneau avec les appels (méthode, URL, corps envoyé **mis en forme**, statut, réponse) et un onglet « Écritures » qui ne montre que les `POST` / `PATCH` / `DELETE`. Jamais le token.

---

## 10. Tester l'écriture (obligatoire)

Dans `tests.js` (voir `METHODE-TRAVAIL.md`), avec un **faux `fetch`** qui enregistre chaque appel :
- Le **nombre** d'écritures, leur **ordre**, leur **URL**, leur **méthode** et leur **corps JSON** sont vérifiés exactement.
- Un test par type de destination (colonnes ; clé de JSON ; fusion à trois versions avec un « autre compte » simulé en changeant la réponse du `GET` entre-temps ; table dédiée ; création + lien).
- Un test **« rien d'autre n'est écrit »** : modifier un champ ne produit qu'un `PATCH` avec cette seule colonne / clé, et les autres clés du JSON relu sont intactes.
- Un test par **échec** : HTTP 400/500 à chaque étape → message, modification toujours en attente, pas de doublon à la reprise, historique de ce qui est écrit.
- Un test par **clé de config manquante** : aucune écriture, la clé est nommée.
- Un test **token** : refus → événement déclenché → nouveau token → un seul nouvel essai.
- Un test **historique** : une ligne par clic, écrite en dernier, réessayable.

Captures (`visual/shots.js`) pour : barre « modifications non enregistrées », détail des modifications, « Enregistrement… », message d'erreur, panneau de debug des écritures.

---

## 11. Prérequis côté Bubble (à lister dans la doc du plugin)

- **Data API activée** pour chaque type lu / écrit, avec création / modification / suppression autorisées selon le besoin.
- **Privacy Rules** qui laissent l'utilisateur (le token) lire et écrire ces types : c'est la vraie barrière de sécurité.
- Propriétés du plugin : token Bubble, `json_config`, éventuellement listes (utilisateurs, option sets) et URL de workflow.
- Un **fichier de configuration documenté** (ex. `BUBBLE.md`) : chaque property, chaque clé du `json_config`, avec un exemple.

---

## 12. Mettre en route sur un nouveau plugin (ordre conseillé)

1. Faire valider les **destinations** par l'utilisateur : pour chaque champ, colonne ou JSON, dans quelle table (§3). Ne coder qu'après.
2. Écrire la **config** et la fonction qui liste les clés manquantes (§2) ; tests.
3. Brancher la **lecture** et l'hydratation ; tests avec faux `fetch` ; captures.
4. Brancher `computePending` + la barre d'enregistrement **sans écrire** ; tests.
5. Brancher **une destination à la fois** (colonnes, puis JSON, puis tables dédiées), chacune avec ses tests d'écriture et d'échec, **validée dans Bubble par l'utilisateur** avant la suivante (il vérifie dans la base où chaque champ atterrit et comment le JSON est construit).
6. Brancher l'**historique** en dernier, puis la **reprise sur échec**.
7. À chaque étape : journal du jour, `DECISIONS.md` si une décision de fond est prise, doc du modèle de données à jour dans la même réponse.
