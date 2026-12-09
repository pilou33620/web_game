# Cités de l'archipel

City builder sur la carte « France en archipel » de [web_engine_3D](https://github.com/pilou33620/web_engine_3D).
Vous choisissez une île de départ ; les onze autres sont tenues par des IA qui bâtissent, commercent et rivalisent avec vous.

## Jouer

Ouvrir `index.html` par un serveur web (le launcher de web_game, ou `python3 -m http.server` dans ce dossier).
La partie est sauvegardée dans le navigateur tous les trois mois et à la fermeture.

- **Construire** : choisir un quartier dans la palette, puis une case de votre île. Une route relie chaque quartier au centre-ville.
- **Gérer** : impôts, électricité, eau, déchets, transports, santé, sécurité, éducation. Les déficits pèsent sur le bonheur, et le bonheur sur la population.
- **Améliorer** un quartier ouvre des emplacements de spécialité (1 au niveau 2, 2 au niveau 3). Chaque type de quartier a 3 ou 4 spécialités, avec leurs avantages et leurs inconvénients ; certaines demandent une recherche.
- **Voisinage** : les quartiers émettent pollution, bruit, odeurs, trafic et risque, ou sécurité, santé, éducation, nature et prestige, selon leur type et leurs spécialités. Chaque genre de quartier y est plus ou moins sensible. Le bouton 🗺️ (touche V) colore la carte genre par genre.
- **Recherche** : les campus produisent des points. Les technologies débloquent des quartiers et des spécialités, et donnent des bonus permanents. Les brevets se vendent.
- **Commerce** : contrats avec les autres îles (électricité, eau, traitement des déchets, produits). Il faut un câble ou une conduite pour les réseaux, un port de chaque côté pour les produits. Les relations, la rivalité et les embargos font varier les prix.
- **Fin** : atteindre les objectifs, ou continuer en bac à sable. Au-delà de 30 000 € de dette, c'est la faillite.

Raccourcis : espace (pause), 1, 2, 3 (vitesses), V (voisinage), R (route), I (inspecter), Échap.

## Organisation

```
index.html             l'interface
js/donnees.js          ressources, voisinage, types de quartiers, technologies, profils d'IA, objectifs
js/specialites/        les règles des spécialités, un fichier par famille (format : LISEZMOI.md)
js/simulation.js       la simulation, pure (tourne aussi sous Node), un pas par mois
js/jeu.js              le rendu (moteur) et l'interface
graphismes/            la bibliothèque de web_engine_3D, à ne pas modifier ici
outils/maj-graphismes.sh
tests/
```

Les visuels des quartiers et des spécialités sont dans le moteur (`src/engine/Quartiers.js`, `src/engine/specialites/`) ;
les règles sont ici. Les identifiants des spécialités doivent être les mêmes, dans le même ordre, des deux côtés :
`tests/specialites.mjs` le vérifie.

## Mettre à jour les graphismes

```bash
bash outils/maj-graphismes.sh            # depuis la branche main de web_engine_3D
bash outils/maj-graphismes.sh <réf>      # branche, étiquette ou commit
```

Le workflow `.github/workflows/graphismes-web_cites.yml` le fait chaque lundi et ouvre une demande de fusion si la bibliothèque a changé.

## Tests

```bash
node tests/specialites.mjs        # règles des spécialités, et accord avec le moteur
node tests/simulation.test.mjs    # dix ans de simulation sur la vraie carte
node tests/jeu.mjs <dossier>      # le jeu dans Chromium, avec des captures
```
