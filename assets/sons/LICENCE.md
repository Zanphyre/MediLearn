# Sons enregistrés : sources et licences

## Cœur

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

## Poumons

« HLS-CMDS: Heart and Lung Sounds Dataset Recorded from a Clinical Manikin using Digital Stethoscope », Yasaman Torabi,
Shahram Shirani, James P. Reilly (McMaster University), UCI Machine Learning Repository, 2025,
https://doi.org/10.1109/IEEEDATA.2025.3566012, licence [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
Sons joués par un mannequin d'entraînement et captés au stéthoscope électronique, pas des patients.

| Fichier | Enregistrement d'origine |
|---|---|
| `reel-murmure.mp3` | F_N_LUA (normal) |
| `reel-sibilants.mp3` | M_W_RMA (wheezing) |
| `reel-ronchi.mp3` | M_R_LMA (rhonchi) |
| `reel-crepitants.mp3` | M_FC_LUA (fine crackles) |
| `reel-sous-crepitants.mp3` | F_CC_LUA (coarse crackles) |
| `reel-frottement-pleural.mp3` | F_PR_LUA (pleural rub) |

Modifications : extrait de deux respirations (10,9 secondes), filtrage, volume normalisé, conversion en MP3.

Les autres sons de l'app sont fabriqués par `js/explore/sons.js` : ils n'utilisent aucun enregistrement.
