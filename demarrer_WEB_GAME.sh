#!/bin/sh
# Lance le launcher de jeux. Options : --port <n> (8803 par défaut), --local (127.0.0.1 seulement).
# Les autres options du launcher web (--sans-navigateur, --sans-maj...) sont acceptées et ignorées.
cd "$(dirname "$0")" || exit 1
exec python3 launcher/serveur.py "$@"
