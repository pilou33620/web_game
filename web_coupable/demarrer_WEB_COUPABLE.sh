#!/bin/sh
# Lancement de Trouve le coupable (Linux, macOS, Raspberry Pi) : garde le terminal ouvert en cas d'erreur.
#   ./demarrer_WEB_COUPABLE.sh [--port 8830] [--lan | --local] [--no-browser | --browser] [--no-update]
cd "$(dirname "$0")" || exit 1
ls *.cmd > .hidden 2>/dev/null
. ./scripts/binaires.sh
# Le jeu sort avec le code 75 quand il vient de se mettre a jour (git pull) : on recompile et on relance.
export COUPABLE_RELANCEUR=1
while :; do
  obtenir_binaires && bin/coupable "$@"
  code=$?
  [ "$code" -eq 75 ] || break
done
if [ "$code" -ne 0 ]; then
  echo
  echo "[X] Le demarrage a echoue. La raison est ecrite au-dessus."
  if [ -t 0 ]; then echo; printf "Appuyez sur Entree pour fermer..."; read -r _; fi
fi
exit "$code"
