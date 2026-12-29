# Cités de l'archipel

City builder sur la carte « France en archipel » de [web_engine_3D](https://github.com/pilou33620/web_engine_3D).
Vous choisissez une île de départ ; les douze autres sont tenues par des IA qui bâtissent, commercent et rivalisent avec vous.

## Jouer

Ouvrir `index.html` par un serveur web (le launcher de web_game, ou `python3 -m http.server` dans ce dossier).
À l'accueil : la difficulté (facile, normal, difficile) et une graine facultative (vide : au hasard ; la même graine, la même difficulté et la même île redonnent la même partie ; elle est rappelée dans le menu).
La partie est sauvegardée automatiquement tous les trois mois, à la fermeture et dès qu'on passe à une autre app ou un autre onglet ; le menu offre en plus trois emplacements (sauver, charger, supprimer), aussi chargeables depuis l'accueil.

- **Tutoriel** (🎓 « Apprendre à jouer », à l'accueil) : Margot, l'adjointe, guide une partie facile sur l'île de Bordeaux, sans catastrophes, en 16 étapes (caméra, compteurs, électricité, eau, déchets, logements, emplois, temps, fiche, budget, besoins, objectifs) ; un cadre montre ce qu'il faut toucher, chaque étape passe seule une fois faite, « Passer le tutoriel » l'arrête. Mis en avant à la première visite.
- **Construire** : choisir un quartier dans la palette, puis une case de votre île. Au doigt, un appui long sur une case de votre île ouvre la **roue des constructions** : glisser sur une famille (zones, énergie, transports…) déplie ses quartiers, lâcher sur l'un d'eux le bâtit ; lâchée sur place, la roue reste et se touche bulle par bulle (Inspecter, Route, Démolir y sont aussi). Une bulle grisée dit pourquoi c'est impossible ici. Une route relie chaque quartier au centre-ville.
- **Gérer** : impôts, électricité, eau, déchets, transports, santé, sécurité, éducation. Les déficits pèsent sur le bonheur, et le bonheur sur la population.
- **Budget** (onglet 💶) : impôts, finances du mois (mensualités comprises), budget de six services (50 à 150 %), emprunts (simulateur : taux, mensualité, total, plafond), liste des prêts et remboursement anticipé.
- **Météo et événements** : la météo vient de la simulation ; tempêtes et crues sont annoncées dans la barre du haut avec leur délai, comme la grève, la canicule ou la manifestation en cours. Un quartier endommagé se répare depuis sa fiche.
- **Catastrophes naturelles** (réglage de l'accueil, fixé pour la partie : aucune, rares, normales, fréquentes ; rappelé dans le menu) : éruption à Clermont-Ferrand (le volcan gronde un mois avant), raz-de-marée sur la côte, grande crue le long du fleuve (annoncée), séisme, tornade au printemps et en été (on la voit traverser l'île). Les dégâts se réparent, les pires laissent une ruine. La **digue** (fiche d'un quartier que la mer menace) abrite son quartier et ses voisins des crues et des raz-de-marée ; Police et pompiers limitent les dégâts des séismes et des tornades autour d'eux ; un hôpital soigne les blessés (moitié moins de bonheur perdu).
- **Fêtes de l'année**, visibles sur la place du centre-ville : carnaval en février (chars, confettis), Fête de la musique en juin (scène, projecteurs), feu d'artifice tricolore en juillet, marché de Noël en décembre (chalets, grand sapin). Chacune réjouit l'opinion pendant le mois.
- **Secours** (`graphismes/ville/secours.js`, `feux.js` ; onglet 🚨 Secours, `js/secours.js`) : après un sinistre, pompiers, ambulances et hélicoptère (une caserne, ou un hôpital de niveau 2) partent seuls vers les quartiers touchés : réparations jusqu'à deux fois plus rapides, bonheur et habitants épargnés, incendies souvent arrêtés avant la ruine. Une équipe par niveau de caserne et d'hôpital, à plein jusqu'à 3 cases. **Évacuation** avant une tempête, une crue ou une éruption (bouton de l'alerte ou onglet) : les quartiers menacés s'arrêtent ce mois-là, mais dix fois moins de victimes. **Exercice annuel** : payant, deux cases de portée en plus et de meilleures réparations pendant douze mois. **Entraide** : une équipe à une île amie sinistrée (relation +12, vos secours réduits de moitié ce mois-là), et les îles amies vous aident. **Feux de forêt** l'été, surtout par canicule et grand vent : ils avancent sous le vent, menacent les quartiers voisins, s'arrêtent avec la pluie ou les pompiers (catastrophes « Aucune » : jamais). Calque « 🚨 Risques et secours » : rouge le danger, bleu les secours à portée, violet les deux.
- **Épidémies** (`graphismes/ville/epidemies.js` ; même réglage que les catastrophes, aucune : jamais) : une grippe l'hiver ou une fièvre l'été part d'une île peuplée et voyage par les ferries, les cargos et les touristes. Onglet 🧭 Besoins : fermer les ports, confiner la ville ou vacciner, chaque mesure a son prix. Un niveau d'hôpital soigne 2 500 malades ; au-delà, on meurt quatre fois plus. Des tentes se montent devant l'hôpital. Les IA décident aussi, chacune selon son caractère.
- **Environnement** : air poussé par le vent (flèche 💨 dans la barre, tournée comme la caméra), eau, sols pollués (fiche de la case : Dépolluer), CO₂, malades et égouts traités (onglet Ville).
- **Ferries** (onglet Commerce) : une ligne entre votre port et celui d'une autre île (payée une fois, puis un entretien de chaque côté) double l'envie des touristes de chaque île d'aller chez l'autre et entretient les relations. Les IA en ouvrent entre elles.
- **Transports** (onglet 🚋 ; `graphismes/ville/transports.js`, `js/transports.js`) : chaque ligne (bus, tram, train, ferry) avec son remplissage et ce qu'elle rapporte ou coûte ; la toucher, la caméra la suit jusqu'à ce qu'on touche la carte, et sa fréquence se règle (rare, normale, renforcée : places ×0,6 / 1 / 1,5, frais ×0,55 / 1 / 1,7). Pour toute l'île : le prix du billet (gratuit, réduit, normal, cher) et l'heure des camions (partout, la nuit seulement, jamais au centre). Une rue s'élargit en **avenue**, case par case (outil ↔️, ou sa fiche : 200 €) ; un **parking relais** s'ajoute à une gare ou à un pôle de transports. Tout « normal », rien ne change au budget.
- **Rues piétonnes** (outil 🚶, onglet 🚋 ou fiche d'une rue : 300 €) : à côté du centre-ville, de commerces ou de loisirs, une rue se couvre de pavés, de terrasses, d'arbres et de passants. Les commerces voisins vendent plus, le quartier est plus calme ; les voitures passent un peu plus loin. Elle se rend aux voitures depuis sa fiche.
- **Habitants** (onglet 👪, fiche d'un quartier ; `graphismes/ville/vie.js`, `js/habitants.js`) : enfants, adultes et retraités (un quartier neuf attire des familles, puis vieillit : écoles, puis soins) ; le **prix des logements** (parcs, tram et centre-ville le font monter ; trop cher, les revenus modestes partent, sauf logements sociaux) ; la **délinquance** (chômage et enfants sans école la font monter ; police, école et loisirs la font baisser) ; les **filières** : récoltes → usines → commerces, qui vendent moins si un maillon manque. Calques « Délinquance » et « Loyers ». Une sauvegarde d'avant adopte ces règles.
- **Bâtiments qui vieillissent** (fiche d'un quartier, onglet 👪, calque « État des bâtiments ») : après 25 ans sans travaux, les façades se ternissent, les loyers et les impôts baissent, l'entretien monte, jusqu'à 40 ans. « Rénover » (20 % du prix par niveau, un mois de travaux) remet à neuf ; agrandir ou spécialiser aussi. Un maire de quartier et les IA rénovent d'eux-mêmes.
- **Demandes des habitants** (onglet 👪) : de temps en temps, un quartier réclame une école, un hôpital, de la sécurité, de la nature, un bus ou des travaux. Rien d'obligatoire : obtenu, bonheur +4 ; refusé ou sans réponse, −2 ; promis mais pas fait en 18 mois, −4 (chaque fois pendant 18 mois).
- **Choix difficiles** (carte en haut de l'écran, pastille ⚖️, onglet 👪 ; `graphismes/ville/choix.js`, `js/choix.js`) : tous les un à deux ans, une situation à 2 ou 3 réponses (une usine, un tournage, des familles réfugiées…), avec des suites, parfois des années plus tard. Sans réponse en 4 mois, la dernière est retenue.
- **Le climat** (onglet 🗺️ ; `climat.js`, `js/conseil.js`) : le CO₂ de toutes les îles réchauffe l'archipel ; à chaque degré, 40 % de canicules, de tempêtes et de crues en plus, et des récoltes plus maigres. Il redescend quand les îles émettent moins.
- **Le conseil de l'archipel** (onglet 🗺️ ; `conseil.js`) : une fois par an, les îles votent une règle commune pour 3 ans (taxe sur le charbon, sanctuaires, échanges d'étudiants, voyages, entraide). Vous votez, et convainquez jusqu'à deux îles amies (relations de 20 au moins).
- **La ville la nuit** (fiche d'un centre-ville, de commerces ou de loisirs ; `nuit.js`) : ouvert la nuit, un quartier vend 20 % de plus et attire des touristes, mais son bruit et ses lumières gênent les logements à 2 cases. Enseignes, guirlandes et passants se voient la nuit.
- **Le retour des animaux** (onglet 👪 ; `faune.js`) : loutre, cigogne, dauphin, aigle et lynx reviennent après un an dans un milieu qui leur convient (réserves, eau propre, nuit noire…), se voient sur la carte, et repartent s'il se dégrade.
- **La vie étudiante** (onglet 👪 ; `etudiants.js`) : les campus attirent des jeunes de toutes les îles selon les loyers, le bus ou le tram, les soirées et le bonheur ; ils font avancer la recherche, et une partie des diplômés reste travailler.
- **La mer qui monte** (fiche d'un quartier, onglets 🧭 et 🗺️ ; `littoral.js`, `js/littoral.js`) : à +2 °C, l'eau entre dans les quartiers les plus entourés de mer, puis dans les autres (un demi-degré par voisin de mer en moins). Logements, emplois et production y sont divisés par deux. Trois réponses : la digue (3 000 €, elle protège aussi les voisins, et des raz-de-marée), surélever (la moitié du prix par niveau, deux mois), ou laisser à la mer (un marais).
- **Coupures de courant** (fiche, onglet 🧭 ; `coupures.js`) : quand l'électricité manque, des quartiers s'éteignent jusqu'à ce que le reste tienne. L'industrie et les loisirs d'abord, les logements, les secours et l'hôpital en dernier ; la fiche change cet ordre. L'eau, les déchets, les centrales et le centre-ville ne sont jamais coupés.
- **Vieilles usines** (fiche d'une zone industrielle à l'abandon ou de plus de 25 ans ; `friches.js`) : elle devient des lofts, une salle de concert ou un musée de l'industrie ; la brique et la cheminée restent, le sol est dépollué.
- **L'été à la mer** : de juin à août, parasols et baigneurs sur les plages ; en juillet et août, une régate au large des îles qui ont une station balnéaire ou un port (touristes +20 %).
- **La pêche** (fiche d'un port ; `peche.js`, `js/annee.js`) : 4, 7 ou 10 bateaux selon le niveau du port, qui rapportent à manger selon ce qu'il reste de poissons. Quatre ou cinq bateaux tiennent toujours ; dix vident les bancs en deux ans, et il faut deux ans pour les revoir.
- **La sécheresse** (onglet 🧭 ; `secheresse.js`) : une canicule ouvre trois mois où les châteaux d'eau donnent un quart de moins. Vous choisissez qui se prive : les champs (récoltes −60 %), les piscines (moins de touristes) ou les logements (des habitants fâchés). Les champs jaunissent, les bassins se vident.
- **Le caractère des quartiers** (fiche ; `caractere.js`) : en un an, un quartier de logements ou de commerces devient étudiant, artiste, marin, chic ou populaire selon ses voisins, et cela se voit : fanions, fresques, filets, lanternes, linge aux fenêtres.
- **Les missions spatiales** (fiche du spatioport ; `espace.js`) : satellites météo, de télécoms ou d'observation, télescope, vol habité. Un lancement peut rater ; des essais coûtent 30 % de plus et divisent le risque par trois.
- **Le journal de l'année** (le 1er janvier, puis onglet Ville ; `annee.js`) : une page illustrée raconte l'année, avec la meilleure et la pire décision. Pour les trouver, le jeu défait chaque décision sur une copie de la ville et mesure ce qui change.
- **Tempête en vue** (onglet 🚨 ; `graphismes/ville/tempete.js`, `js/prevoir.js`) : une tempête annoncée laisse quelques jours pour trois préparatifs au plus parmi quatre : rentrer les bateaux, arrêter les ferries, fermer les écoles, protéger les centrales (1 500 €). Ce qui n'est pas prêt en souffre ; le mois où elle frappe, plus aucun bateau ne passe.
- **Réserves de secours** (Réseaux, onglet 🚨 ; `vivres.js`) : un entrepôt garde de la nourriture et du carburant, au prix du marché. Quand l'île est coupée (tempête, port fermé, blocus), la ville puise dedans ; ce qui manque se paie le double et fâche les habitants.
- **Champs inondables** (fiche d'une ferme au bord du fleuve : 800 € ; `inondables.js`) : la crue va dans ce champ et épargne jusqu'à deux quartiers à quatre cases. Trois mois sans récolte, 900 € par niveau aux fermiers, puis un an de récoltes +35 %.
- **L'usine qui veut partir** (onglet 🧭, fiche ; `depart.js`) : impôts, vieux murs, coupures, bouchons ou voisinage difficile l'agacent ; elle annonce son départ pour une autre île, avec ses emplois. Trois mois pour baisser ses impôts, la moderniser ou la laisser partir et reprendre le terrain. Les autres îles perdent et gagnent des usines de la même façon.
- **Cours du marché** (onglet Commerce ; `graphismes/ville/cours.js`) : le prix des ressources suit l'offre et la demande de l'archipel (les récoltes l'hiver, une usine perdue) et parfois le continent, de ×0,6 à ×1,8. Il vaut pour les ventes automatiques et les nouveaux contrats ; un contrat signé garde son prix.
- **Conseiller** : guide les premiers pas, puis conseille selon la situation ; « Compris » cache un conseil, « Couper » l'éteint (se rallume dans le menu).
- **Annuler** : ↶ / Ctrl+Z annule la dernière action (dix niveaux), ↷ / Ctrl+Y ou Maj+Ctrl+Z la refait ; un passage de mois vide l'historique.
- **Quartier agricole** (palette, Zones) : sur terre fertile seulement (prairie, herbe, savane : calque « Fertilité »), il grandit tout seul comme les autres zones. Beaucoup d'alimentation 🥖, peu cher, peu polluant ; mais les récoltes des niveaux 1 et 2 suivent la saison (fortes l'été et l'automne, presque rien l'hiver) et la météo (canicule et sécheresse, gel, orage, crue), et il boit beaucoup d'eau. Niveau 2 (agriculture moderne) après la recherche « Mécanisation » : ses engrais encrassent le sol et le fleuve, sauf en agriculture biologique ; niveau 3 (tours agricoles) après « Agriculture verticale » : à l'abri du temps, gourmand en électricité. Spécialités : Vignoble (le vin 🍷), Agriculture biologique, Irrigation et serres, Élevage et coopérative.
- **Au bord d'un fleuve**, un seul de chaque par île : le **barrage** (Réseaux : beaucoup d'électricité sans pollution, et des crues deux fois moins probables pour chaque quartier riverain) et le **canal** (Transports : de la capacité, moins de trafic autour, une promenade). En mode militaire, le **camp** s'ajoute à la base : deux unités de plus par niveau.
- **Merveilles** (`graphismes/ville/merveilles.js`, `js/merveilles.js`) : une seule par île, en quatre étapes de neuf mois ; chacune se paie, et le chantier attend s'il manque d'électricité ou de biens. Le Louvre (Paris, à deux cases du centre au plus : recherche, tourisme), l'observatoire (Nice, contre une montagne et loin du centre : recherche, tempêtes vues un mois plus tôt), le pont du Gard (Montpellier, sur une rivière : l'eau de toute l'île), le grand phare (Bayonne, sur la côte : ferries moitié prix, une tempête sur deux évitée) ; et deux uniques, le viaduc de Millau (sur une rivière, donc pas à Marseille ; les voitures y passent d'une rive à l'autre dès qu'une route arrive à chaque bout ; bouchons −40 %) et le réacteur à fusion (au bord de l'eau, après sa recherche : l'électricité de toute l'île) : la première île qui finit les garde, les autres récupèrent la moitié de leur argent. Une catastrophe les endommage, sans les détruire. Leurs vignettes : `node outils/apercus.mjs louvre,observatoire,pontdugard,phare,millau,iter`.
- **Améliorer** un quartier ouvre des emplacements de spécialité (1 au niveau 2, 2 au niveau 3). Chaque type de quartier a 3 ou 4 spécialités, avec leurs avantages et leurs inconvénients ; certaines demandent une recherche.
- **Voisinage** : les quartiers émettent pollution, bruit, odeurs, trafic et risque, ou sécurité, santé, éducation, nature et prestige, selon leur type et leurs spécialités. Chaque genre de quartier y est plus ou moins sensible. Le sélecteur « Calques » (touche V : le suivant) colore la carte genre par genre, ou selon l'eau et le sol pollués.
- **Recherche** : les campus produisent des points. Les technologies débloquent des quartiers et des spécialités, et donnent des bonus permanents. Les brevets se vendent.
- **Commerce** : contrats avec les autres îles (électricité, eau, traitement des déchets, produits). Il faut un câble ou une conduite pour les réseaux, un port de chaque côté pour les produits. Les relations, la rivalité et les embargos font varier les prix.
- **Courbes** (onglet 📈, `js/idees.js` et `graphismes/ville/historique.js`) : population, trésor, solde, bonheur et pollution depuis le début, avec les repères des grands moments (élections, catastrophes, épidémies, guerres, Jeux). On compare avec une autre île et on lit une date au doigt. La sauvegarde garde un point par mois pendant 2 ans, puis de moins en moins (une centaine de dates pour 100 ans).
- **Besoins des quartiers** (`js/besoins.js`, règle `conditions` de `graphismes/ville/simulation.js`) : en tête de la fiche, ce qu'il manque au quartier pour grandir ou rester en service, où l'on en est, et un bouton pour y remédier ; une pastille au-dessus de la carte (orange : bloqué, rouge : en danger, à couper dans le menu) ; l'onglet 🧭 Besoins montre la part couverte et mène aux quartiers touchés.
- **Grands événements** (carte en tête de l'onglet 🗺️ Archipel, `graphismes/ville/grands_evenements.js`) : tous les 8 ans, les Jeux ou l'Exposition universelle, en alternance. Candidature libre (3 000 €, dossier noté sur 100), vote des îles, puis 2 ans pour réunir trois conditions (exemple pour les Jeux : complexe de loisirs au niveau 2, 4 000 lits d'hôtel, routes à 100 % au plus). Prêt : touristes doublés et recettes pendant 3 mois, puis prestige pendant 4 ans ; pas prêt : réputation et relations en baisse. Première fête : juin 2035.
- **Maires de quartier** (fiche d'un quartier, `graphismes/ville/maires.js`), entièrement facultatifs : écologiste, bâtisseur, commerçant ou savant, le maire répare, spécialise et améliore seul, dans la limite mensuelle que vous fixez. Le journal dit ce qu'il fait ; on le remercie quand on veut.
- **Politique** (onglet 🏛️) : 17 lois en quatre familles (économie, environnement, social, urbanisme et sécurité), chacune avec son coût mensuel, ses effets et les quartiers qu'elle contente ou fâche ; l'opinion de l'île (services et emplois, impôts et lois, cadre de vie, événements : grèves, fêtes, matchs, scandales), quartier par quartier sur le calque « Opinion ». Élections tous les 4 ans : sous 50 %, le mandat suivant est bloqué (aucune nouvelle loi, impôts −15 %). Les règles sont dans le moteur (`graphismes/ville/politique.js`, `lois.js`) ; les IA votent aussi.
- **Fin** : atteindre tous les objectifs, c'est la victoire (trésor de 250 000 € net des emprunts ; bonheur de 75 pendant 6 mois avec au moins 15 000 habitants ; île la plus peuplée après 10 ans…). La faillite est une défaite : un découvert de plus de 10 000 € (trésor sous −10 000 € ; les emprunts en cours n'y comptent pas). Le journal prévient après 3 mois dans le rouge et à l'approche du seuil ; la faillite tombe au plus tôt le mois suivant l'alerte. Après la victoire comme après la faillite, on peut continuer en bac à sable (sans victoire possible après une faillite), charger une sauvegarde ou recommencer.

Raccourcis : espace (pause), 1, 2, 3 (vitesses), V (calque suivant), R (route), I (inspecter), Échap, Ctrl+Z (annuler), Ctrl+Y ou Maj+Ctrl+Z (refaire).

**Graphismes** (Menu ou accueil → ⚙️ Graphismes ; enregistrés pour cet appareil) : préréglages Basse, Moyenne, Haute, Ultra, Ultra 2K, ou chaque option à part (« Personnalisé ») : résolution du rendu, suréchantillonnage, anticrénelage, textures, détails des bâtiments, ombres, eau, ciel, herbe, occlusion ambiante, éclat, flou de profondeur, limite d'images/s, et un compteur d'images/s. Les options marquées ↻ valent au prochain chargement. Au premier lancement, un test des performances (environ 15 s, « Passer » possible) choisit le plus beau préréglage qui tient 60 images/s (30 sinon) ; « Tester les performances » le relance et propose son résultat. Pour les tests automatiques : `index.html?banc=non` saute le test du premier lancement.

Sur tablette : un toucher fait l'action de l'outil (puis montre la case), un appui long inspecte (fiche, et aperçu de l'outil comme au survol) ; deux doigts zooment et tournent, la bulle d'orientation incline la vue. Sur écran étroit, 🧰 et 📋 replient la palette et le panneau.

## Organisation

```
index.html             l'interface
js/jeu.js              le rendu (moteur), l'état de la partie, la carte (survol, clics), la palette, la barre, le conseiller, le test des performances
js/regles.js           les règles propres à ce jeu, par-dessus celles du moteur (les quartiers sans spécialités)
js/commun.js           les petits outils partagés (sélecteur, nombres, échappement, mois, clés du stockage)
js/panneau.js          le panneau de droite et ses onglets (besoins, ville, habitants, budget, commerce, recherche, archipel, objectifs, journal, politique)
js/habitants.js        l'onglet Habitants (demandes, âges, loyers, usure, délinquance, filières), sa partie de la fiche, ses trois calques
js/choix.js            les choix difficiles : la carte, sa pastille, les suites en cours
js/littoral.js         la mer qui monte, les coupures de courant et les vieilles usines : fiche, onglets Besoins et Archipel
js/annee.js            la pêche, la sécheresse, le caractère des quartiers, les missions spatiales et le journal de l'année
js/conseil.js          l'onglet Archipel : le climat, le conseil et son vote
js/fiche.js            la fiche de la case choisie
js/militaire.js        le mode militaire (onglet Armée, fiches de la base et des défenses)
js/accueil.js          l'accueil et les sauvegardes
js/reglages-graphismes.js  les graphismes de l'appareil et le menu Graphismes
js/tuto.js             le tutoriel (ses étapes : ETAPES)
js/roue.js             la roue des constructions (appui long, au doigt)
js/monuments.js        les lieux typiques de chaque ville dans son centre-ville
js/brest.js            l'île de Brest (la treizième île-ville, ajoutée à la carte du moteur) ; les sauvegardes d'avant la reçoivent, tenue par une IA
js/modeles/monuments/  le Grand Théâtre de Bordeaux (GLB)
js/intro.js            l'introduction jouée pendant le chargement (img/intro/ : intro.mp4 à la première visite, fin.mp4 ensuite), ses textes et compteurs ; film tourné dans
                       web_engine_3D : `node outils/film.mjs intro.mp4 1600 2.6` et `… fin.mp4 1600 3 30` ; `?banc=non` la saute, `?banc=non&intro=oui` la joue
js/apercus.js          les vignettes des quartiers (img/apercus/, photographiées dans le jeu : `node outils/apercus.mjs`, à relancer quand les modèles changent) : fiche, palette, roue, onglet Ville, montées de niveau, tutoriel
                       (l'état (m, j…) appartient à jeu.js : les autres modules le lisent par ses exports et le changent par ses fonctions)
graphismes/            la bibliothèque de web_engine_3D, à ne pas modifier ici ; dont graphismes/ville/ : les règles et la simulation
                       et graphismes/modeles/ : les modèles des quartiers et de la nature, leurs raccords aux routes (installerModeles), choisis dans choix.js ;
                       graphismes/archipel/fleuves.js : les fleuves et la mer dans les centres-villes. Tout se modifie dans web_engine_3D (src/modeles/)
modeles/               l'atelier : catalogues à regarder (index.html), exports GLB, maquette de l'archipel (elle utilise graphismes/modeles/)
outils/maj-graphismes.sh
tests/
```

Les règles et la simulation sont dans le moteur (web_engine_3D, `src/ville/` : `donnees.js` ressources, voisinage, types de quartiers,
technologies, profils d'IA, objectifs ; `simulation.js` la simulation, pure, un pas par mois ; `gestion.js`, `environnement.js`,
`catastrophes.js`) ; ses valeurs sont le catalogue par défaut, celui de ce jeu. Les spécialités y sont déclarées une seule fois, règles et
dessin ensemble (`src/engine/specialites/<famille>.js`, mode d'emploi : `src/engine/specialites/LISEZMOI.md`). Pour changer une règle :
la modifier dans web_engine_3D (avec ses tests, `npm test`), `npm run lib`, puis `outils/maj-graphismes.sh` ici ; ou, propre à ce jeu
seulement, la changer dans `js/regles.js` (README du moteur, « Simulation de ville ») : il ôte les spécialités de l'hôpital, des
transports, de l'aéroport, du parc aquatique, des loisirs, de la station balnéaire et du port, avec leurs bonus dans les niveaux, et supprime digues, silos,
vidéoprotection et garde-côtes.

## Mettre à jour les graphismes

```bash
bash outils/maj-graphismes.sh            # depuis la branche main de web_engine_3D
bash outils/maj-graphismes.sh <réf>      # branche, étiquette ou commit
```

Le workflow `.github/workflows/graphismes-web_cites.yml` le fait chaque lundi et ouvre une demande de fusion si la bibliothèque a changé.

## Tests

```bash
node tests/jeu.mjs <dossier>      # le jeu dans Chromium, avec des captures
node tests/tuto.mjs <dossier>     # le tutoriel joué de bout en bout, la caméra de départ
node tests/ui.mjs <dossier>       # l'interface : accueil, budget, emprunt, réparation, dépollution, calques, ferry, sauvegardes, annuler, tablette
```

Les tests des règles et de la simulation (spécialités, simulation, gestion, environnement) sont dans le moteur : `tests/ville/`.
