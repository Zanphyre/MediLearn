## Vue d'ensemble

Tu connais déjà les grandes familles de médicaments, organe par organe. Ce module prend de la hauteur : **pourquoi la même dose n'agit pas de la même façon chez deux personnes**, comment deux médicaments se gênent, et comment on repère un effet indésirable. C'est ce qui sépare la connaissance d'une liste de la compréhension d'une ordonnance.

L'enjeu est concret. En France, environ **8,5 %** des hospitalisations en médecine sont dues à un effet indésirable de médicament (étude IATROSTAT, 2018).

## La relation dose-effet

Quand on augmente la dose, l'effet augmente, puis **plafonne** : tous les récepteurs utiles sont occupés.

@schema: dose-effet.svg | Dose, efficacité, puissance et marge thérapeutique. Clique sur chaque élément.

- La **{{puissance::Quantité de médicament nécessaire pour obtenir un effet donné. Un médicament plus puissant agit à plus faible dose, sans forcément être plus efficace.}}** dit **à quelle dose** le médicament agit.
- L'**{{efficacité maximale::Effet le plus fort qu'un médicament peut produire, quelle que soit la dose.}}** dit **jusqu'où** il peut aller.

Le fentanyl est environ cent fois plus **puissant** que la morphine : il agit à des doses bien plus faibles. Mais le paracétamol, même à dose énorme, ne calmera jamais une douleur aussi intense que la morphine : son **efficacité maximale** est plus basse. Augmenter la dose au-delà du plateau n'ajoute que des effets indésirables.

| Type de molécule | Effet sur le récepteur | Exemple |
|---|---|---|
| **Agoniste complet** | L'active entièrement | Morphine |
| **{{Agoniste partiel::Médicament qui active le récepteur, mais seulement en partie, même à forte dose.}}** | L'active partiellement : effet plafonné | Buprénorphine |
| **Antagoniste compétitif** | Prend la place, mais peut être délogé par un agoniste en excès | Naloxone |
| **Inhibiteur irréversible** | Bloque définitivement la cible | Aspirine sur la COX des plaquettes |

> [!clinique] Pourquoi la buprénorphine est un bon traitement de substitution
> Agoniste **partiel**, elle calme le manque chez une personne dépendante aux opioïdes, mais son effet sur la respiration **plafonne** : le risque d'arrêt respiratoire est plus faible, sauf si on l'associe à des benzodiazépines ou à de l'alcool.

## La marge thérapeutique

La **{{marge thérapeutique::Écart entre la dose efficace et la dose toxique d'un médicament. Plus elle est étroite, plus la surveillance doit être précise.}}** est l'écart entre dose efficace et dose toxique. Quand elle est **étroite**, une petite variation suffit à devenir inefficace ou toxique : on **dose** le médicament dans le sang ou on mesure son effet.

| Médicament | Surveillance | Signes de surdosage |
|---|---|---|
| **Lithium** (trouble bipolaire) | Lithiémie, rein, thyroïde | Tremblements, confusion, diarrhée |
| **Digoxine** (cœur) | Digoxinémie, potassium | Nausées, vision jaune, troubles du rythme |
| **AVK** | **INR** | Saignements |
| **Ciclosporine, tacrolimus** (greffe) | Concentration sanguine | Atteinte du rein |
| **Aminosides** (antibiotiques) | Concentration, rein | Surdité, atteinte du rein |
| **Lévothyroxine** | TSH | Palpitations, amaigrissement |

> [!memo] Les médicaments à marge étroite : « LA DIÈTE »
> **L**ithium, **A**VK, **DI**goxine, anti**É**pileptiques, **T**acrolimus (et ciclosporine), l**E**vothyroxine. Si tu en vois un sur une ordonnance, méfie-toi de **tout** ajout.

## Ce que le corps fait au médicament, en détail

### La distribution

- Une partie du médicament circule **attachée à l'albumine** et reste inactive. Seule la fraction **libre** agit. En cas d'albumine basse (dénutrition, cirrhose), la fraction libre augmente.
- Le **{{volume de distribution::Volume théorique dans lequel un médicament semble se répartir. Grand : il quitte le sang pour les tissus. Petit : il reste dans le sang.}}** indique si le médicament reste dans le sang ou gagne les tissus. Un volume très grand signifie que la **dialyse** ne pourra pas l'épurer.
- Deux barrières comptent : la **barrière hémato-encéphalique** protège le cerveau ; le **placenta**, lui, laisse passer la plupart des médicaments.

### Le métabolisme : les cytochromes P450

Le foie transforme les médicaments grâce aux enzymes **CYP**. Les plus importantes sont **CYP3A4** (environ la moitié des médicaments métabolisés par ces enzymes), **CYP2D6** et **CYP2C9**.

Certains produits arrivent **inactifs** : ce sont des **{{prodrogues::Médicaments administrés sous une forme inactive, que le corps transforme en molécule active. Exemples : codéine, clopidogrel, énalapril.}}**, que le foie active (codéine, clopidogrel, énalapril).

> [!clinique] La codéine : trop ou pas assez, selon les gènes
> La codéine n'agit qu'une fois transformée en **morphine** par le **CYP2D6**. Une partie de la population en a peu : la codéine ne la soulage pas. À l'inverse, les « **métaboliseurs ultrarapides** » fabriquent trop de morphine, avec un risque d'arrêt respiratoire. C'est pourquoi la codéine est **contre-indiquée avant 12 ans** et pendant l'**allaitement**. Cette étude des gènes s'appelle la **pharmacogénétique**.

### L'élimination

Le **rein** élimine les molécules solubles dans l'eau. Avant de prescrire à une personne âgée, on estime son **débit de filtration** : une créatinine « normale » peut cacher un rein fatigué, car une personne peu musclée en produit peu.

> [!retenir] Le plateau : la règle des 5 demi-vies
> Il faut environ **5 demi-vies** pour atteindre l'équilibre, et autant pour éliminer le médicament. Conséquence : après un changement de dose de lévothyroxine (demi-vie d'environ 7 jours), on attend **6 à 8 semaines** avant de recontrôler la TSH. Quand il faut agir vite, on donne une **dose de charge**.

## Les interactions médicamenteuses

@schema: interactions.svg | Inhibiteurs et inducteurs enzymatiques : deux effets opposés. Clique sur chaque élément.

### Celles qui changent la concentration

| | **Inhibiteur enzymatique** | **Inducteur enzymatique** |
|---|---|---|
| Effet sur l'enzyme | La **bloque** | En fait fabriquer **davantage** |
| Concentration de l'autre médicament | **Augmente** : toxicité | **Diminue** : inefficacité |
| Délai | Rapide (heures, jours) | Lent (1 à 2 semaines), et persiste après l'arrêt |
| Exemples | Clarithromycine, antifongiques azolés, ritonavir, **pamplemousse** | Rifampicine, carbamazépine, phénobarbital, **millepertuis** |

- **Pamplemousse + simvastatine** : la statine s'accumule et peut détruire le muscle (**rhabdomyolyse**).
- **Millepertuis + pilule** : l'hormone est éliminée trop vite, risque de **grossesse**. « Naturel » ne veut pas dire sans danger.

> [!memo] Inhibiteur ou inducteur ?
> In**hi**biteur : la concentration est **hi**gh (haute). In**du**cteur : elle est ré**du**ite.

### Celles qui additionnent les effets

- **AINS + anticoagulant** : saignement.
- **IEC + spironolactone** : potassium.
- **Opioïde + benzodiazépine + alcool** : arrêt respiratoire.
- **ISRS + tramadol** : **{{syndrome sérotoninergique::Excès de sérotonine dû le plus souvent à une association de médicaments : agitation, sueurs, tremblements, fièvre, contractions musculaires.}}** (agitation, sueurs, tremblements, fièvre).

En France, l'ANSM classe les interactions en **quatre niveaux** : *contre-indication*, *association déconseillée*, *précaution d'emploi*, *à prendre en compte*.

## Prescrire selon la personne

| Situation | Ce qui change | Réflexe |
|---|---|---|
| **Personne âgée** | Rein moins efficace, cerveau plus sensible, plusieurs traitements | Commencer bas, monter lentement ; réviser l'ordonnance |
| **Grossesse** | Passage du placenta | Vérifier sur le **CRAT** (lecrat.fr) ; éviter AINS (interdits dès le 6e mois), IEC, isotrétinoïne, valproate |
| **Enfant** | Foie et rein immatures | Dose selon le **poids** |
| **Insuffisance rénale** | Accumulation | Réduire ou espacer |
| **Cirrhose** | Métabolisme ralenti, albumine basse | Prudence avec sédatifs, AINS, paracétamol |

> [!attention] Un effet indésirable peut en cacher un autre
> **La cascade médicamenteuse** : un médicament provoque un effet, pris pour une nouvelle maladie, que l'on traite par un second médicament. Exemple : l'amlodipine fait gonfler les chevilles, on ajoute un diurétique, qui fait chuter le potassium. Devant tout symptôme nouveau, demande-toi d'abord : **« Et si c'était un médicament ? »**
