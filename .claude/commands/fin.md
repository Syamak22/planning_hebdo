---
description: Fin de session — écrit le journal du jour (dev/journal), remonte les décisions durables dans dev/DECISIONS.md
---

Clôture de la session. Réponds en français, court.

1. **Lire** `dev/DECISIONS.md`, le journal du jour s'il existe (`dev/journal/AAAA-MM-JJ.md`) et le dernier journal précédent.
2. **Écrire le journal du jour** `dev/journal/AAAA-MM-JJ.md` (le créer, ou ajouter une section « Session N » s'il existe), 10 à 15 lignes, **sans copier de code** :
   - **Fait** : une ligne par sujet
   - **Décisions** : chacune avec son *pourquoi*
   - **Maquettes** : présentées / validées (fichiers)
   - **Fichiers touchés** : chemins, et fichiers à recoller dans Bubble si `sh dev/publish.sh` a été lancé
   - **À valider dans Bubble** : ce que l'utilisateur doit encore vérifier
   - **Prochaine étape** et **questions ouvertes**
   Ne reprendre que ce qui a été fait dans cette conversation (un autre agent peut avoir travaillé le même jour : ne pas inventer ses actions).
3. **Remonter dans `dev/DECISIONS.md`** uniquement le durable (décisions, maquettes validées, avancement, prochaines étapes). Une décision remplacée est **modifiée**, jamais empilée. Mettre à jour la date « Mise à jour ». Rien si rien de durable.
4. Si un modèle de données ou une configuration Bubble existe (`docs/MODELE-DONNEES.md`, `BUBBLE.md`), vérifier qu'il reflète ce qui a changé pendant la session.
5. Ne jamais écrire ni afficher de token.
6. Finir par la liste des fichiers modifiés et, si besoin, une liste numérotée « Réponses attendues ».
