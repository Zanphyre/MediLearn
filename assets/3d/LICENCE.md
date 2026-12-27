# Modèles 3D : sources, licence et modifications

Les fichiers `.m3d` de ce dossier sont diffusés sous licence
[Creative Commons Attribution - Partage dans les mêmes conditions 4.0 (CC BY-SA 4.0)](https://creativecommons.org/licenses/by-sa/4.0/deed.fr).
Si tu les réutilises ou les modifies, garde ces crédits et la même licence.

## Crédits

- « [Z-Anatomy, The libre 3D atlas of anatomy](https://github.com/Z-Anatomy/Models-of-human-anatomy) », CC BY-SA 4.0 (Gauthier Kervyn, Marcin Zielinski), d'après « BodyParts3D, © The Database Center for Life Science », [CC BY 4.0](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html).
- Cortex cérébral : « [Brain for Blender](https://brainder.org/research/brain-for-blender/) », Anderson M. Winkler, CC BY-SA 3.0, tel qu'adapté dans Z-Anatomy.
- Reins : Browne K., Schlehlein H., « 3D Reference Organ for Kidney, Male », [Human Reference Atlas](https://humanatlas.io/3d-reference-library), v1.3, CC BY 4.0 (doi:10.48539/HBM759.JKKF.434 et doi:10.48539/HBM364.QTSC.334).
- Préparation intermédiaire : paquet npm [`@authorod/svitylo-3d-anatomy-data`](https://www.npmjs.com/package/@authorod/svitylo-3d-anatomy-data) 1.2.0 (Svitylo 3D Anatomy Atlas), CC BY-SA 4.0.

## Modifications faites pour MediLearn

Structures choisies et regroupées en 9 scènes, noms et explications en français, maillages simplifiés, positions arrondies, normales recalculées à l'affichage, couleurs changées, format de fichier propre à MediLearn. Script : `tools/build-3d.mjs`.

Ces modèles servent à apprendre. Ils n'ont pas de valeur diagnostique, et certaines structures manquent (rectum, une partie des feuillets des valves mitrale et tricuspide).

Le décodeur `js/vendor/meshopt_decoder.js` vient de [meshoptimizer](https://github.com/zeux/meshoptimizer) (Arseny Kapoulkine, licence MIT).
