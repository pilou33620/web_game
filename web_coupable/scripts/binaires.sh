#!/bin/sh
# Met l'exécutable du jeu dans bin/ (à inclure par « . ./scripts/binaires.sh » depuis web_coupable/).
# Avec cargo : compilé ici. Sinon (Raspberry Pi) : téléchargé depuis la publication « binaires » du
# dépôt web_game (compilée par la CI), une fois par version : bin/commit dit de quelle version il vient.
DEPOT_BINAIRES="https://github.com/pilou33620/web_game/releases/download/binaires"

empreinte_juste() {
  if command -v sha256sum >/dev/null 2>&1; then recu=$(sha256sum bin/.archive); else recu=$(shasum -a 256 bin/.archive); fi
  [ -n "$recu" ] && [ "${recu%% *}" = "$(cat bin/.empreinte)" ] && return 0
  echo "  [!] Empreinte de l'archive incorrecte : archive refusée."
  return 1
}

obtenir_binaires() {
  mkdir -p bin
  if command -v cargo >/dev/null 2>&1; then
    cargo build --release -p coupable --bins || return 1
    # copie puis renommage : un exécutable en cours d'usage ne se réécrit pas
    cp target/release/coupable bin/.neuf && mv -f bin/.neuf bin/coupable
    return 0
  fi
  ici=$(git log -1 --format=%H -- . 2>/dev/null)
  if [ -x bin/coupable ] && [ -n "$ici" ] && [ "$(cat bin/commit 2>/dev/null)" = "$ici" ]; then
    return 0
  fi
  case "$(uname -s)" in Linux) os=linux ;; *) os=inconnu ;; esac
  case "$(uname -m)" in x86_64|amd64) cpu=x86_64 ;; aarch64|arm64) cpu=aarch64 ;; *) cpu=inconnu ;; esac
  echo "  Téléchargement du jeu ($os-$cpu)..."
  archive="coupable-$os-$cpu.tar.gz"
  if curl -fsSL --connect-timeout 15 --max-time 300 -o bin/.archive "$DEPOT_BINAIRES/$archive" \
     && curl -fsSL --connect-timeout 15 --max-time 60 -o bin/.empreinte "$DEPOT_BINAIRES/$archive.sha256" \
     && empreinte_juste && tar -xzf bin/.archive -C bin; then
    rm -f bin/.archive bin/.empreinte
    return 0
  fi
  rm -f bin/.archive bin/.empreinte
  if [ -x bin/coupable ]; then
    echo "  [!] Téléchargement impossible : on garde l'exécutable déjà présent."
    return 0
  fi
  echo "[X] Pas d'exécutable pour ce poste ($os-$cpu) et téléchargement impossible."
  echo "    Installer Rust (https://rustup.rs) puis relancer : le jeu sera compilé ici."
  return 1
}
