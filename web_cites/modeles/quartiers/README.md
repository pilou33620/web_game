# Modèles 3D — Quartiers, Centres-villes & Props (`web_cites/modeles/quartiers/`)

Bibliothèque complète de **197 modèles 3D** au format `.glb` (Three.js `0.187.0`, plateaux hexagonaux pointy-top `R = 0.998`), fidèles au style des captures de référence et aux aperçus du City Builder :

- **13 centres-villes personnalisés** (`centres_villes.js`, `villes_plan.js`, `villes_lieux.js`) : Paris, Marseille, Lyon, Toulouse, Nice, Nantes, Montpellier, Strasbourg, Bordeaux, Lille, Bayonne, Clermont-Ferrand et Brest, chacun sur son plan réel simplifié (fleuve, port, mer, colline), avec ses monuments, son vieux quartier au style de la région et ses vraies tours (quatre et la Grande Arche à Paris, aucune à Bayonne). Leurs fleuves entrent et sortent au milieu des côtés de la case, là où passent ceux du jeu (`js/fleuves.js`, mêmes côtés) ; à Marseille, Nice et Brest le sol s'arrête aux quais, et `{ mer: false }` laisse voir la mer du jeu.
- **31 quartiers redessinés après discussion** (`quartiers_refaits.js`, sur le même plan que les centres-villes) : gare, transports, tourisme (et sa digue), parc aquatique, théâtre, base militaire, sécurité (et commissariat, pompiers), hôpital 1 et 2, dessalement 2, décharge, école, électronique, robotique. Une rue en anneau autour de l'îlot, des objets animés (`userData.trajet`), et pour ceux de la côte la vraie mer du jeu.
- **27 familles de quartiers** (`zones.js`, `energie_eau.js`, `transports.js`, `services_loisirs.js`) : niveaux **N1 → N2 → N3** avec bordures hexagonales colorées, architecture résidentielle moderne (`modernHouse`, `modernMidrise`), densité accrue et **spécialités superposées sur la base du quartier principal**.
- **37 éléments autonomes** (`nature_props.js`) : corail, algues, sapin calciné, arbres fleuris, locomotive + wagons + rails, routes modulaires + 5 voitures, ponton + barque, lampadaires, bouées, fumée/braises volcaniques, oiseaux, cabanes de plage, fontaine, monument en flèche, place lumineuse, pylône HT, ferme solaire, radar, château d'eau.

## Exports `.glb`
- Total : **197 fichiers `.glb`** dans `glb/` (**72,94 Mo**, **693 778 triangles**).
- Registre : `glb/manifest.json`.
- Régénérer :
  ```bash
  node exporter_glb.mjs
  ```

## Audit géométrique
- Composantes connexes vérifiées par BFS (`EPS = 0.008`, hors effets aériens `oiseaux`, `fumee_volcan`, `braises`) : **0 / 194 modèles avec pièce flottante**.
- Groupes d'animation nommés préservés : `rotor` (`energie_eolien`), `roue` (`divertissement_attractions`), `radar` (`militaire_*`).

## Studio 3D
Ouvrir `http://127.0.0.1:8765/modeles/quartiers/` (onglets *Vitrine ville*, *Centres-villes (13)*, *N1→N2→N3*, *Nature & Props (37)*, *Inspecteur*).
