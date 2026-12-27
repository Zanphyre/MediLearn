# MediLearn

Application web (PWA) pour se construire une culture générale médicale solide : **anatomie, physiologie et médicaments**, en suivant la logique des études de médecine françaises (PASS/LAS, 1er cycle par appareil, 2e cycle et référentiel R2C).

> ⚠️ Outil de culture générale. Le contenu, rédigé avec l'aide d'une IA, peut contenir des erreurs et ne remplace ni un avis médical, ni les sources officielles.

## Fonctionnalités

- **10 modules** : le langage médical, cellule et tissus, homéostasie et bases du médicament, puis les 7 grands appareils (cardiovasculaire, respiratoire, rein, nerveux, digestif, endocrinien, locomoteur).
- **Leçons** illustrées : schémas SVG interactifs (clic sur chaque élément) et images libres de droits (Wikimedia Commons, planches du Gray's Anatomy), avec leurs sources.
- **Termes médicaux survolables** et **glossaire** généré automatiquement.
- **Physiopathologie** pour chaque appareil (HTA, asthme, insuffisance rénale, AVC, diabète, arthrose…), avec ses propres cartes, QCM et cas.
- **Flashcards en répétition espacée avec FSRS** (l'algorithme récent d'Anki), rétention cible réglable (85/90/95 %), progression SM-2 migrée automatiquement.
- **Révisions mélangées** : cartes de plusieurs modules entrelacées (jamais deux du même module d'affilée), modules au choix, ou révision bloc par bloc.
- **16 animations pédagogiques** (cycle cardiaque, ECG, hémostase, ventilation, échanges gazeux, asthme, néphron, potentiel d'action, myéline, synapse, péristaltisme, glycémie, thermorégulation, pharmacocinétique, pompe Na⁺/K⁺, sarcomère) : lecture étape par étape, curseur, vitesse, comparaison normal / maladie / médicament, et deux questions de vérification à la fin. Elles respectent le réglage « réduire les animations » du système.
- **Anatomie en 3D** : 9 modèles à faire tourner (squelette, cœur, poumons, digestif, urinaire, cerveau, glandes, vaisseaux, muscles), environ 150 structures expliquées, vue à travers les organes et quiz. 1,6 Mo au total, chargés un par un.
- **Sémiologie** : 20 bruits du cœur et des poumons à écouter avec leur tracé, 3 enregistrements réels de cœur, 6 sons de poumons enregistrés sur mannequin, foyers d'auscultation, 12 signes visibles (7 avec photo) et 3 quiz.
- **Carte des concepts** : 61 notions reliées par 124 liens de cause à effet entre les modules, avec un quiz.
- **Schémas à compléter** (légendes masquées, en liste ou de mémoire) et **flux à remettre dans l'ordre** (circulation, trajet de l'urine, potentiel d'action…).
- **QCM** au format EDN (plusieurs réponses justes possibles) et **cas cliniques** en dossiers progressifs.
- **Tableau de bord** : cartes à réviser, série de jours, activité sur 30 jours, progression par module.
- **PWA** : installable sur Mac (Safari › Fichier › Ajouter au Dock) et iPhone, fonctionne hors ligne.
- **Synchronisation** de la progression entre ordinateur et téléphone, avec ou sans connexion.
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
  - `@schema: fichier.svg | légende` : schéma interactif de `assets/schemas/` (les éléments portant `data-title` et `data-info` sont cliquables) ;
  - `@animation: id | légende` : animation de `js/anim/defs/<id>.js`.
- `exercices.json` : `flashcards` (`id`, `q`, `a`), `qcm` (`id`, `q`, `options`, `answer` = indices des bonnes réponses, `explication`) et `cas` (`id`, `titre`, `contexte`, `etapes`, `conclusion`).

Deux fichiers optionnels ajoutent l'onglet physiopathologie : `physiopathologie.md` (même syntaxe) et `physiopathologie.json` (même format qu'`exercices.json`, ids distincts : `p1`, `pq1`, `pc1`…).

Puis déclarer le module dans `content/index.json` (liste `modules` et une `part`).

Les exercices de schémas et de flux sont déclarés dans `content/schemas.json`. Un groupe SVG peut porter `data-anchor="x,y"` pour placer le numéro de l'exercice.

> Ne pas changer l'`id` d'une carte existante : la progression y est rattachée.

### Ajouter une animation

Créer `js/anim/defs/<id>.js` qui exporte une définition (titre, `viewBox`, `steps` avec leur instant de début, `duree`, `build(svg, ctx)` qui dessine et renvoie une fonction `update(t)`, `quiz`, et éventuellement des `variants`). `update(t)` doit dépendre uniquement du temps `t`, pour que le curseur, le retour en arrière et le mode « mouvement réduit » fonctionnent. Puis l'ajouter à `js/anim/registry.js` et à la liste `CORE` de `sw.js` (hors ligne).

## Architecture

```
index.html, css/, manifest.webmanifest, sw.js   coquille de l'app (PWA)
js/app.js       routeur et vues
js/store.js     stockage local de la progression
js/sync*.js     synchronisation entre appareils (échange, fusion, interface, configuration)
js/srs.js       algorithme de répétition espacée (FSRS-4.5)
js/markdown.js  rendu Markdown + extensions
js/content.js   chargement du contenu
js/anim/        animations : engine.js (lecteur, outils de dessin), registry.js (liste), defs/ (une animation par fichier)
js/explore/     anatomie 3D (viewer3d.js : moteur WebGL sans bibliothèque), sémiologie (sons.js : synthèse des sons), carte des concepts
content/        leçons et exercices ; content/explore/ : textes des trois pages ci-dessus
assets/3d/      modèles 3D (voir LICENCE.md) ; tools/build-3d.mjs et scenes3d.mjs les fabriquent
assets/sons/    sons de cœur et de poumons enregistrés (voir LICENCE.md)
assets/schemas/ schémas SVG interactifs
```

### Synchronisation entre appareils

- Connexion par lien e-mail (Supabase Auth), dans Réglages. Dans l'app installée sur iPhone, copier le lien de l'e-mail et le coller dans l'app.
- L'app écrit d'abord en local (hors ligne compris). `js/sync.js` récupère à l'ouverture et envoie après chaque réponse ; ce qui n'est pas parti repart à la prochaine connexion.
- Table `progress` : une ligne par élément (`cards/cardio:c1`, `activity/2026-12-27`…), protégée par RLS. Schéma et fonction dans `supabase/migrations/`.
- `js/sync-merge.js` fusionne les deux appareils : les révisions d'une même carte sont rejouées dans l'ordre (champ `h` de la carte), les compteurs s'additionnent, le meilleur score est gardé. Une nouvelle section de `store.js` est synchronisée sans rien ajouter ; un objet avec `updatedAt` suit la règle « le plus récent gagne ».
- Tests : `node --test tests/*.test.mjs`

## Crédits des images

Les images proviennent de Wikimedia Commons (domaine public ou licences Creative Commons) ; l'auteur et la licence sont indiqués sous chaque image. Les schémas interactifs sont propres à MediLearn.

Les modèles 3D (CC BY-SA 4.0, Z-Anatomy et BodyParts3D) et les sons du cœur enregistrés (ODC-By 1.0, CirCor DigiScope) ont leurs propres licences : voir `assets/3d/LICENCE.md` et `assets/sons/LICENCE.md`.
