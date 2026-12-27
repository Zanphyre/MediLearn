# Sons du cœur enregistrés : source et licence

Contient des informations de « The CirCor DigiScope Phonocardiogram Dataset » 1.0.3
(Oliveira J., Renna F., Costa P., Nogueira M., Oliveira A. C., Elola A., Ferreira C., Jorge A., Bahrami Rad A.,
Reyna M., Sameni R., Clifford G., Coimbra M., PhysioNet, 2022, https://doi.org/10.13026/tshs-mw03),
mis à disposition sous la licence [Open Data Commons Attribution (ODC-By) 1.0](https://opendatacommons.org/licenses/by/1-0/).

| Fichier | Enregistrement d'origine | Description dans la base |
|---|---|---|
| `reel-normal.mp3` | 49653_TV | pas de souffle |
| `reel-holosystolique.mp3` | 50233_MV | souffle holosystolique, en plateau, III/VI |
| `reel-ejectionnel.mp3` | 49712_PV | souffle mésosystolique, en losange, III/VI |

Modifications : extrait de 7 à 9 secondes, filtrage, volume normalisé, conversion en MP3. `reperes.json` reprend la
segmentation B1 / systole / B2 / diastole de la base.

Les autres sons de l'app sont fabriqués par `js/explore/sons.js` : ils n'utilisent aucun enregistrement.
