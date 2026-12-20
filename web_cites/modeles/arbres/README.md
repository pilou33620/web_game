# Modèles 3D — Arbres, Flore, Monuments & Biomes Hexagonaux (Three.js)

Pack complet de **42 modèles 3D stylisés** (**55 fichiers `.glb`** avec les versions sans socle) inspirés de l’ensemble des captures fournies :
- **Arbres (9)** : `palmier`, `palmier_nain`, `feuillu_olive`, `feuillu_dore`, `feuillu_prune`, `feuillu_etage`, `sapin`, `sapin_jeune`, `cypres`
- **Sous-bois & flore (13)** : `buisson`, `buisson_fleur`, `buisson_mauve`, `herbe_doree`, `herbe_epaisse`, `rocher`, `nenuphar`, `sarracenie`, `massette`, `pampa`, `fougere`, `tulipe_violette`, `ble`
- **Décors & monuments (7)** : `arbre_fruitier`, `rocher_volcanique`, `eolienne`, `phare`, `montgolfiere`, `voilier`, `biodome`
- **Biomes hexagonaux alignés pointy-top `R = 1.0` (13 avec socle + 13 `*_sans_socle.glb`)** :
  - `foret_palmeraie`, `foret_feuillue`, `foret_coniferes`, `foret_mixte`, `foret_parc_cypres`
  - `foret_marais`, `foret_ble`, `foret_prairie`, `foret_plage`
  - `foret_volcan`, `foret_verger`, `foret_pivot`, `foret_vigne`

## Contenu du dossier
- `arbres_forets.js` : module ES Three.js autonome (`createTreeLibrary(THREE)`) avec variantes par `seed`, vent unifié, lave/lanterne émissives, verre translucide et alignement nid d’abeille exact.
- `glb/` : **55 fichiers `.glb`** + `manifest.json` (`emissiveFactor` et `alphaMode: 'BLEND'` exportés pour lave, lanterne, verre et fumée).
- `exporter_glb.mjs` : régénère tous les `.glb` (`node exporter_glb.mjs`).
- `index.html` : studio 3D interactif (Diorama 29 tuiles animé, onglet **`💧 Rivière`** avec courant multi-teintes & poissons sauteurs, Planche complète 42 modèles, Inspecteur).

## Ouvrir le studio 3D
Depuis `web_cites/` :
```bash
python3 -m http.server 8000
```
Puis ouvre `http://localhost:8000/modeles/arbres/`.
