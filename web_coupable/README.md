# Trouve le coupable (Rust + web)

Jeu d'observation et de profilage façon reels : une foule vue du ciel, 20 secondes, un méfait se prépare.
Repère le coupable à son **comportement** (filature, contre-courant, guet, contre-filature, relais…) et arrête-le avant qu'il agisse.

- **Moteur en Rust** (`rust/coupable`) : la foule, les 23 signatures de comportement, les 7 modes, la rue et ses voitures,
  la campagne (35 enquêtes en 5 chapitres) et le mode infini. Il tourne sur un petit serveur local et seul il connaît les coupables.
- **Interface web** (`web/`) : rendu 3D (Three.js, style web_engine), menus, fiche de profil, replay. Elle reçoit les images
  de la manche au fil du jeu.

## Lancer

```sh
./demarrer_WEB_COUPABLE.sh          # Linux, macOS, Raspberry Pi (Windows : demarrer_WEB_COUPABLE.cmd)
```

Puis ouvrir http://127.0.0.1:8830 (le navigateur s'ouvre tout seul). Avec Rust (https://rustup.rs), le jeu est compilé au premier lancement ; sans Rust (Raspberry Pi), l'exécutable compilé par GitHub Actions est téléchargé.

Options : `--port 8830`, `--lan` (jouer depuis le téléphone sur le Wi-Fi), `--local`, `--no-browser`, `--no-update`.

Dans web_game, le launcher démarre ce serveur tout seul et lui relaie le jeu (carte « Trouve le coupable »).

## Tests

```sh
cargo test --release     # ~920 manches de tous les modes/décors + mesures de profilage + API
```
