# web_game

Plusieurs jeux web dans un seul dépôt, **un dossier par jeu**, et un **launcher** pour les choisir.

```
web_game/
├── demarrer_WEB_GAME.sh   lance le launcher de jeux
├── launcher/              la page de choix + le petit serveur (Python, sans dépendance)
└── <mon_jeu>/             un jeu = un dossier avec un index.html
    └── jeu.json           facultatif : {"nom": "...", "description": "...", "accent": "#ef4444"}
```

Ajouter un jeu : créer un dossier à la racine avec un `index.html`. Il apparaît tout seul dans le launcher
(pas besoin de redémarrer). Dans le jeu, utiliser des **chemins relatifs** (`img/x.png`, pas `/img/x.png`)
pour qu'il marche aussi derrière le relais du web_launcher.

## Lancer

```bash
sh demarrer_WEB_GAME.sh              # http://<ip>:8803/
sh demarrer_WEB_GAME.sh --local --port 9000
```

Sur le Raspberry Pi, c'est le [web_launcher](https://github.com/pilou33620/web_launcher) qui le lance
(carte **Web Game**, port 8803).

Test : `python3 launcher/test_serveur.py`
