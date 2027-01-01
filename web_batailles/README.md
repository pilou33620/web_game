# Batailles en marche

Jeu de gestion de bataille napoléonienne en temps réel, en 3D vue du ciel (Three.js r149 embarqué, aucun serveur ni compilation).
Quatre parties historiques ou écrites : **Auerstedt 1806**, **Waterloo 1815**, la **défense d'un fort** (lieu inventé, 4 vagues d'assaut) et l'**assaut** de ce fort.
Plus une **carte au hasard** : terrain, villages, armées et mission tirés au sort à chaque partie.

Au menu, « Les IA s'affrontent » confie les deux camps à l'IA, sur toutes les parties : on regarde, avec la vue, la vitesse et la pause.

## Jouer

Ouvrir `index.html` par le launcher de web_game. Une connexion ne sert qu'aux polices Google (sinon polices du système).

- **Toucher** un régiment, puis le sol (meilleur chemin, deux fois pour courir) ou un ennemi (attaquer).
- **Glisser** un régiment : tracer son trajet à la main, le temps ralentit.
- **Déployer** : tirer une ligne au sol, elle devient le front (clic droit glissé à la souris).
- **Appui long** : encadrer plusieurs régiments, ou en ajouter un. **Double toucher** : tout son groupe.
- Ligne, colonne, carré, pieux (grenadiers et chasseurs), charge, halte, repli, auto ; boulet ou mitraille pour les batteries.
- **Au fort**, toucher un mur : canons dessus, échelles pour un régiment à pied, haches sur la porte ; chez soi, le réparer. Les canons du rempart sont fixes, chacun tire par son embrasure.
- L'aide complète est dans le jeu : pause, puis « Commandes ».

La partie n'est pas sauvegardée.

## Fichiers

- `js/batailles.js` : les données (relief, routes, villages, unités, vagues, difficulté). Une bataille de plus = une entrée de `BATAILLES`. `hasard(graine)` fabrique une carte ; même graine, même carte.
- `js/rendu.js` : terrain peint (champs fondus et grain d'herbe ; la carte `uM` donne routes et rivière au shader), brume et nuages (`fini`), traces du combat (`traces` : herbe foulée, trous de boulets), arbres, figurines instanciées, ombres projetées, fumée, caméra (`cam.base`, largeur de vue selon l'écran ; `ZOOM`, rapprochement permis ; `cam.a` et `cam.i`, rotation et inclinaison, menées par la bulle `#cap` de `jeu.js`).
- `js/fort.js` : le fort (relief, sol peint, maçonnerie, brèches, bâtiments) et les maisons, églises et ponts des villages (`chaumiere`, `eglise`).
- `js/jeu.js` : simulation, recherche de chemin (A*), bâtiments (`batis` : contournement, visibilité par `obstacle`, usure par `frapperBati`, feu par `incendie`, garnison par `occuper` et `sortir`), projectiles (`voler`), collisions entre hommes et corps à corps (`ranger`, `ecarter`, `adversaire`, `baionnette` pour l'IA), IA, siège, gestes et interface.

Test : `npm install --no-save --no-package-lock playwright && npx playwright install chromium`, puis `node tests/jeu.mjs`
