# MediLearn

Application web (PWA) pour se construire une culture générale médicale solide : **anatomie, physiologie et médicaments**, en suivant la logique des études de médecine françaises (PASS/LAS, 1er cycle par appareil, 2e cycle et référentiel R2C).

> ⚠️ Outil de culture générale. Le contenu, rédigé avec l'aide d'une IA, peut contenir des erreurs et ne remplace ni un avis médical, ni les sources officielles.

## Fonctionnalités

- **10 modules** : le langage médical, cellule et tissus, homéostasie et bases du médicament, puis les 7 grands appareils (cardiovasculaire, respiratoire, rein, nerveux, digestif, endocrinien, locomoteur).
- **Leçons** illustrées : schémas SVG interactifs (clic sur chaque élément) et images libres de droits (Wikimedia Commons, planches du Gray's Anatomy), avec leurs sources.
- **Termes médicaux survolables** et **glossaire** généré automatiquement.
- **Flashcards en répétition espacée** (variante de SM-2, comme Anki), révisions entrelacées entre modules, raccourcis clavier.
- **QCM** au format EDN (plusieurs réponses justes possibles) et **cas cliniques** en dossiers progressifs.
- **Tableau de bord** : cartes à réviser, série de jours, activité sur 30 jours, progression par module.
- **PWA** : installable sur Mac (Safari › Fichier › Ajouter au Dock) et iPhone, fonctionne hors ligne.
- Progression stockée dans le navigateur, avec **export/import JSON**.

## Lancer en local

Aucune dépendance, aucun build :

```bash
python3 -m http.server 8000
# puis ouvrir http://localhost:8000
```

## Ajouter du contenu (sans toucher au code)

Chaque module est un dossier `content/modules/<id>/` avec deux fichiers :

- `lecon.md` : la leçon en Markdown, avec quelques extensions :
  - `{{terme::définition}}` : terme survolable, ajouté au glossaire ;
  - `> [!retenir] Titre` (ou `clinique`, `attention`, `etymo`, `note`) : encadré ;
  - `@figure: URL | légende | crédit (auteur, licence) | lien source` : image ;
  - `@schema: fichier.svg | légende` : schéma interactif de `assets/schemas/` (les éléments portant `data-title` et `data-info` sont cliquables).
- `exercices.json` : `flashcards` (`id`, `q`, `a`), `qcm` (`id`, `q`, `options`, `answer` = indices des bonnes réponses, `explication`) et `cas` (`id`, `titre`, `contexte`, `etapes`, `conclusion`).

Puis déclarer le module dans `content/index.json` (liste `modules` et une `part`).

> Ne pas changer l'`id` d'une carte existante : la progression y est rattachée.

## Architecture

```
index.html, css/, manifest.webmanifest, sw.js   coquille de l'app (PWA)
js/app.js       routeur et vues
js/store.js     stockage de la progression (adapter local, prêt pour une synchro)
js/srs.js       algorithme de répétition espacée
js/markdown.js  rendu Markdown + extensions
js/content.js   chargement du contenu
content/        leçons et exercices
assets/schemas/ schémas SVG interactifs
```

### Synchronisation (prévue)

Toute la persistance passe par `js/store.js`, qui utilise un *adapter* (`load()` / `save(data)`). Pour synchroniser entre Mac et téléphone, il suffira d'écrire un adapter Supabase (authentification + une table de progression) et de l'activer avec `setAdapter()`.

## Crédits des images

Les images proviennent de Wikimedia Commons (domaine public ou licences Creative Commons) ; l'auteur et la licence sont indiqués sous chaque image. Les schémas interactifs sont propres à MediLearn.
