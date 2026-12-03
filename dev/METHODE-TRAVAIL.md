# Méthode de travail : maquettes, tests headless, captures, journal

Méthode **générique**, valable pour tout plugin Bubble (JavaScript + CSS, sans bundler), nouveau ou déjà en production. Les noms de fichiers, de fonctions et de scénarios sont libres : seule la séparation des rôles compte.

**Règles d'or**
1. **Pas de code sans maquette validée** pour toute nouvelle interface ou tout changement visible important.
2. **Pas de livraison sans tests verts ET captures regardées.** On ne dit jamais « c'est bon » sur la seule lecture du code.
3. **Un sujet à la fois** : l'utilisateur valide dans Bubble avant le suivant. L'écriture en base n'est validée que par l'utilisateur, dans Bubble.

Plugin neuf : suivre les §1 à §8 dans l'ordre. Plugin déjà existant : aller au §9.

---

## 1. Arborescence

```
<plugin>/
  CLAUDE.md                 ← règles Bubble + « lire dev/DECISIONS.md puis le dernier journal »
  initialize.js update.js preview.js style.css   ← copies PUBLIÉES (à coller dans Bubble), jamais éditées à la main
  docs/                     ← doc de référence Bubble (API, patterns, design system…)
  .claude/commands/fin.md   ← commande /fin (clôture de session)
  dev/
    DECISIONS.md            ← fiche de reprise : état actuel + décisions durables
    journal/AAAA-MM-JJ.md   ← historique, un fichier par jour
    maquettes/              ← maquettes HTML + capture.js + out/*.png
    initialize.js update.js ← sources de travail (les seuls qu'on édite)
    tests/run.js tests.js   ← tests Chrome headless
    visual/shots.js out/    ← captures d'écran du plugin réel
    publish.sh              ← copie dev/ → racine après vérifications
```

Outils : **Node** (pour piloter) et **Google Chrome** (pour exécuter). Aucune dépendance npm, rien à installer sans « oui » explicite.

---

## 2. Démarrer un plugin (ordre conseillé)

0. **Mise en place (dès la première session, avant tout code)**. L'utilisateur a copié dans le dossier du plugin le **kit générique** (`bubble_plugin/0_instructions_claude/` : `CLAUDE.md`, `docs/`, `dev/METHODE-*.md`, `dev/maquettes/capture.js`, `.claude/commands/fin.md`). L'agent vérifie que tout est là, puis crée ce qui est propre au plugin :
   - `dev/DECISIONS.md` avec cette structure :
     ```
     # Plugin « <nom> » — fiche de reprise
     À lire en premier, puis le dernier journal de dev/journal/. Mise à jour : AAAA-MM-JJ.
     ## 1. Le besoin (tel que compris)
     ## 2. Décisions          ← chacune avec son « pourquoi »
     ## 3. Maquettes validées ← fichier + ce qui a été retenu
     ## 4. Avancement
     ## 5. Prochaines étapes
     ```
   - `dev/journal/AAAA-MM-JJ.md` (journal du jour).
   Une amélioration de la méthode faite dans un plugin est **reportée dans le kit** (mêmes fichiers).
   L'outillage de test (`dev/tests`, `dev/visual`, `publish.sh`) est créé au moment de coder (étape 4).
1. **Besoin** : l'utilisateur décrit l'existant (captures d'écran) et les besoins. L'agent reformule, pose les questions, note le besoin et les décisions dans `DECISIONS.md`.
2. **Maquettes** (§3) jusqu'à validation des grandes lignes.
3. **Source des données** (§4) : properties ou Data API, décidé avec l'utilisateur.
4. **Interface d'abord, avec des données fictives** injectées par un hook de test (§5.4) : on construit et teste toute la logique d'écran sans Bubble.
5. **Branchement des données** : `update.js` lit les properties et appelle les mêmes fonctions que les données fictives.
6. **Écriture en base** en dernier, si besoin (`METHODE-ECRITURE-DATA-API.md`).
7. À chaque étape : tests (§5), captures (§6), publication (§7), journal (§8).

---

## 3. Les maquettes (avant de coder)

But : se mettre d'accord sur l'interface **avant** d'écrire le plugin, à partir des captures envoyées par l'utilisateur.

### 3.1 Déroulé
1. L'utilisateur envoie ses captures et dit ce qui existe, ce qui gêne, ce qu'il faut adapter.
2. L'agent reformule le besoin en quelques lignes et pose les questions bloquantes.
3. L'agent produit **1 à 3 propositions** (variantes A / B / C quand un choix de fond existe), en **HTML statique** : pas d'interactivité tant que les grandes lignes ne sont pas validées.
4. Il les convertit en PNG (`node dev/maquettes/capture.js`), **les regarde lui-même**, corrige, puis les présente avec, pour chacune : ce qui change par rapport à l'existant, et pourquoi.
5. L'utilisateur choisit / corrige → nouvelle itération (fichier suivant, on ne réécrit pas l'ancien, pour garder la trace).
6. Validation → la décision (variante retenue, règles d'affichage) est notée dans `DECISIONS.md`. Ensuite seulement on code.

### 3.2 Règles
- Un fichier par écran ou état : `dev/maquettes/NN-nom[-A|B].html` (ex. `01-liste-A.html`, `02-panneau-detail.html`). Capture : `dev/maquettes/out/NN-nom.png`.
- **Design system de `docs/design-system.md`** (couleurs, rayons, typos), **données fictives réalistes** (vrais formats de plaque, de date, de longueur de texte), largeur réaliste de l'élément Bubble.
- Montrer les **états** qui comptent : liste remplie, liste vide, texte long, élément sélectionné, panneau ouvert, petite largeur.
- Le CSS des maquettes est écrit comme celui du plugin (classes préfixées) : il est repris tel quel au moment de coder.
- Interactivité (clics, ouverture du panneau) seulement si l'utilisateur la demande, ou pour valider un enchaînement qu'une image ne montre pas.
- Option : publier une maquette en page privée claude.ai si l'utilisateur veut un lien à partager.

### 3.3 Outil `dev/maquettes/capture.js`
`node dev/maquettes/capture.js [fichier.html…]` : capture chaque maquette (toutes si aucun argument) dans `out/` avec Chrome headless. La taille vient d'une balise dans la maquette : `<meta name="capture" content="1200x800">` (défaut 1280×800).

---

## 4. Properties ou Data API ?

| | **Properties** (lecture par Bubble) | **Data API** (le plugin lit / écrit lui-même) |
|---|---|---|
| Quand | Peu de données, champs de table classiques, lecture surtout | Beaucoup de données, données dans un JSON (`data_json`), écriture riche sans workflows |
| Lecture | `properties.xxx` (listes, champs) ; noms de champs relationnels en property Text | `GET` avec token, pagination, `json_config` |
| Écriture | Le plugin publie des **états** + déclenche des **events** ; un **workflow Bubble** écrit | `PATCH` / `POST` directs (voir `METHODE-ECRITURE-DATA-API.md`) |
| Sécurité | Gérée par Bubble | Token dans le navigateur → Privacy Rules |
| Tests | Faux objets Bubble passés à `update.js` ; on vérifie états et events | Faux `fetch` ; on vérifie chaque appel |

Par défaut : **properties**. Data API seulement si le volume ou la structure le justifient, décidé avec l'utilisateur et noté dans `DECISIONS.md`.

---

## 5. Les tests (Chrome headless)

### 5.1 Mécanique de `dev/tests/run.js` (~50 lignes, sans dépendance)
1. Lit `dev/initialize.js`, `dev/update.js` et `dev/tests/tests.js`.
2. Génère une page HTML temporaire : jQuery (CDN), un style qui **coupe animations et transitions** (`*{animation:none !important;transition:none !important}`), le code du plugin collé dans `var initialize = <code>;` et `var updateFn = <code>;`, puis les tests.
3. Lance Chrome :
   ```
   "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --no-first-run \
     --virtual-time-budget=60000 --dump-dom file:///…/tests.html
   ```
   `--virtual-time-budget` accélère les timers, `--dump-dom` imprime le DOM final.
4. `tests.js` écrit ses résultats dans `<div id="results" data-b64="…">` (JSON en base64) ; `run.js` les décode et affiche `✓ / ✗ / -`, puis `N réussis, N échoués`.
5. Code de sortie ≠ 0 si un test échoue ou si aucun résultat n'arrive. Variable `CHROME` pour changer le chemin du navigateur.

### 5.2 Structure de `dev/tests/tests.js`
- Mini-framework : `test(nom, fn)`, `ok(cond, msg)`, `eq(a, b, msg)` (comparaison JSON), exécution séquentielle (un test peut renvoyer une promesse).
- Outils : `Q` / `QA` (querySelector), `click(el)`, `type(el, valeur)` (valeur + événement `input`), `byText(sel, texte)`, `key(el, "Enter")`, `must(el, "ce que je cherche")`.
- **`mount()`** : chaque test monte une instance neuve dans un hôte de taille fixe, avec un faux `instance` :
  ```js
  m.inst = { canvas: jQuery(cv), data: {}, publishState: (n,v)=>{ m.states[n]=v }, triggerEvent: n=>{ m.events.push(n) } };
  initialize(m.inst, {});
  ```
  On vérifie ainsi les **états publiés** et les **events déclenchés** comme Bubble les verrait.
- **Faux objets Bubble** : `fakeList([...])` (avec `length()` / `get(start, n)`) et `fakeThing({champ: valeur, _id})` (avec `get(champ)`), passés à `updateFn(instance, properties, context)`.
- **Faux `fetch`** (seulement en mode Data API) : voir `METHODE-ECRITURE-DATA-API.md` §10.

### 5.3 Ce que les tests couvrent : **tous les parcours de clics de l'utilisateur**
Pour chaque écran, lister les actions possibles et tester chacune, seule et enchaînée :
- ouvrir / fermer (bouton, clic extérieur, touche Échap), changer d'onglet ou de mode, trier, filtrer, rechercher, sélectionner une ligne puis une autre, naviguer (dates, pages) ;
- **cas limites** : liste vide, property non renseignée, valeur manquante, texte très long, double clic, clic pendant un chargement, données qui changent pendant qu'un panneau est ouvert ;
- **ce que Bubble reçoit** : bon état publié, bon event, au bon moment, une seule fois ;
- **update.js** : lit les bonnes properties, ne reconstruit pas le DOM si rien n'a changé (hash), garde la sélection / le panneau ouvert après un re-render ;
- tout bug corrigé : **un test qui échouait avant la correction**.

### 5.4 Hooks de test
Ajoutés au fil des besoins dans `instance.data`, chacun commenté « réservé aux tests » : injecter des données (ce que `update.js` passerait), aller à un écran, lire l'état interne. Jamais appelés par Bubble, ils ne changent rien en production.

### 5.5 Règle
`node dev/tests/run.js` **100 % vert** avant toute réponse qui contient du code. Un test rouge se corrige (code, ou test devenu faux après une décision validée) ; on ne rend pas la main avec du rouge.

---

## 6. Les captures d'écran du plugin

### 6.1 Mécanique de `dev/visual/shots.js`
- Une page HTML par scène, capturée par Chrome :
  ```
  chrome --headless=new --disable-gpu --hide-scrollbars --screenshot=out/NN-nom.png \
         --window-size=(W+20),(H+20) --virtual-time-budget=8000 file:///…/shot.html
  ```
- `SCENES = [ [nom, "étapes JS", hauteur], … ]` : plugin monté, données fictives injectées, étapes exécutées (clics, ouverture du panneau…). Largeur `W` réglable (`W=900 node dev/visual/shots.js`).
- Un bloc `PRE` de fonctions partagées ; une zone `#err` affiche les erreurs JavaScript **dans la capture**.

### 6.2 Règle
Après toute modification visible : `node dev/visual/shots.js`, **ouvrir et regarder les PNG concernés** (alignements, texte coupé, couleurs, états vide / rempli / erreur, petite largeur), comparer à la maquette validée, ajouter une scène si l'écran n'en a pas, et dire dans la réponse ce qu'on a constaté.

---

## 7. Publication

`sh dev/publish.sh`, lancé par l'agent quand les tests sont verts :
1. retire le retour à la ligne final des fichiers plugin ;
2. vérifie la syntaxe (`new Function('return ' + code)`) ;
3. copie `dev/*.js` → racine.

L'agent finit par la **liste des fichiers à recoller dans Bubble** (seulement ceux qui ont changé). L'utilisateur recolle et teste dans Bubble. **L'agent ne commite pas** : le dernier commit de l'utilisateur est le point de retour.

---

## 8. Journal et fiche de reprise

| Fichier | Rôle | Durée de vie |
|---|---|---|
| `dev/journal/AAAA-MM-JJ.md` | **Historique** : ce qui a été fait ce jour-là et pourquoi | un fichier par jour |
| `dev/DECISIONS.md` | **État actuel** : besoin, décisions durables (avec le pourquoi), maquettes validées, avancement, prochaines étapes | mis à jour, une décision remplacée est **modifiée**, jamais empilée |

- **Au démarrage** : lire `DECISIONS.md` puis **le dernier journal seulement**.
- **Pendant** : une ligne au journal du jour après chaque étape validée.
- **En fin de session** : `/fin` (`.claude/commands/fin.md`).

---

## 9. Adopter la méthode sur un plugin existant

On n'écrit pas toute la batterie de tests d'un coup et on ne refait rien.
1. Créer l'outillage (§1) ; copier le code en production dans `dev/`.
2. Vérifier que le plugin se monte sans erreur dans la page de test (ajouter le strict nécessaire de faux objets).
3. 3 ou 4 tests de base + 2 ou 3 captures de référence.
4. Ensuite, à chaque demande : tests de la nouveauté, test de non-régression pour chaque bug, scène de capture pour chaque écran touché. On n'ajoute un hook que quand un test en a besoin.
5. Remplir `DECISIONS.md` avec l'état actuel et le faire relire par l'utilisateur.

**Contrôle par l'utilisateur** : en fin de session il doit voir (a) `run.js` vert, (b) des captures dans `out/`, (c) un journal du jour. Si l'un manque, la méthode n'est pas appliquée.

---

## 10. Règles de conduite de l'agent

1. Lire `DECISIONS.md` + le dernier journal avant tout.
2. Analyser vite, poser les questions, présenter brièvement les options, attendre le choix.
3. Faire ce qui est demandé ; **proposer** les optimisations au lieu de les faire. Pas de refactoring opportuniste.
4. Un sujet à la fois, validé par l'utilisateur.
5. Aucune valeur cachée : tout nom de champ / table vient d'une property ou d'une config.
6. Ne jamais afficher ni stocker de token ; ne rien installer sans « oui ».
7. Réponse avec du code : **tests verts → captures regardées → publish** → réponse courte : fichiers modifiés, fichiers à recoller, questions numérotées.
8. Mettre à jour la doc concernée dans la même réponse que la modification.
