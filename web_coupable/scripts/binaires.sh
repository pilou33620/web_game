#!/bin/sh
# Met l'exécutable du jeu dans bin/ (à inclure par « . ./scripts/binaires.sh » depuis la racine), compilé ici avec cargo.
obtenir_binaires() {
  mkdir -p bin
  if ! command -v cargo >/dev/null 2>&1; then
    [ -x bin/coupable ] && return 0
    echo "[X] Rust est nécessaire : installez-le (https://rustup.rs) puis relancez, le jeu sera compilé ici."
    return 1
  fi
  cargo build --release -p coupable --bins || return 1
  # copie puis renommage : un exécutable en cours d'usage ne se réécrit pas
  cp target/release/coupable bin/.neuf && mv -f bin/.neuf bin/coupable
}
