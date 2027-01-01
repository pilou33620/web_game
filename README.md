# web_game

Plusieurs jeux web dans un seul dépôt, **un dossier par jeu**, et un **launcher** pour les choisir.

```
web_game/
├── demarrer_WEB_GAME.sh   lance le launcher de jeux
├── launcher/              la page de choix + le petit serveur (Python, sans dépendance)
├── web_batailles/        Batailles en marche (batailles napoléoniennes en 3D, fort, carte au hasard, duel d'IA)
├── web_cites/            Cités de l'archipel (city builder sur web_engine_3D, graphismes dans web_cites/graphismes)
├── web_coupable/         Trouve le coupable (moteur Rust + interface web, avec son propre serveur)
└── <mon_jeu>/             un jeu = un dossier avec un index.html
    └── jeu.json           facultatif : {"nom": "...", "description": "...", "accent": "#ef4444"}
```

Un jeu qui a **son propre serveur** (moteur Rust, API...) le déclare dans `jeu.json` :
`"serveur": {"commande": ["sh", "demarrer.sh", "--local", "--port", "8830"], "port": 8830}`.
Le launcher le démarre avec lui et relaie `/<dossier>/...` vers ce port (page d'attente pendant la compilation).
Trouve le coupable est compilé sur place si **Rust** est installé ; sinon (Raspberry Pi) son exécutable est
téléchargé depuis la publication « binaires » du dépôt, compilée par GitHub Actions (`.github/workflows/binaires.yml`).

Ajouter un jeu : créer un dossier à la racine avec un `index.html`. Il apparaît tout seul dans le launcher
(pas besoin de redémarrer). Dans le jeu, utiliser des **chemins relatifs** (`img/x.png`, pas `/img/x.png`)
pour qu'il marche aussi derrière le relais du web_launcher.

## Lancer

```bash
sh demarrer_WEB_GAME.sh              # http://<ip>:8803/
sh demarrer_WEB_GAME.sh --local --port 9000
```

Sous **Windows** : double-cliquer sur `demarrer_WEB_GAME.bat` (il faut [Python 3](https://www.python.org/downloads/),
coché « Add python.exe to PATH » à l'installation). Le navigateur s'ouvre sur http://localhost:8803/ ; fermer la fenêtre
noire arrête le launcher. Trouve le coupable a besoin de `sh` et de Rust : sous Windows, seuls les jeux sans serveur
(dont Cités de l'archipel) marchent.

Sur le Raspberry Pi, c'est le [web_launcher](https://github.com/pilou33620/web_launcher) qui le lance
(carte **Web Game**, port 8803).

Test : `python3 launcher/test_serveur.py`
