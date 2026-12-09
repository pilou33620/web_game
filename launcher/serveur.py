"""Launcher de jeux : sert la page du launcher et chaque jeu, un dossier par jeu à la racine du dépôt.

Un jeu = un dossier avec un index.html. Facultatif : jeu.json {"nom", "description", "accent"}.
"""
import argparse
import functools
import json
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent


def jeux(racine=RACINE):
    liste = []
    for d in sorted(racine.iterdir()):
        if not d.is_dir() or d.name.startswith(".") or d.name == "launcher" or not (d / "index.html").is_file():
            continue
        infos = {}
        try:
            infos = json.loads((d / "jeu.json").read_text(encoding="utf-8"))
        except (OSError, ValueError):
            pass
        liste.append({
            "dossier": d.name,
            "nom": str(infos.get("nom") or d.name),
            "description": str(infos.get("description") or ""),
            "accent": str(infos.get("accent") or "#6366f1"),
        })
    return liste


class Requete(SimpleHTTPRequestHandler):
    def do_GET(self):
        chemin = self.path.split("?", 1)[0]
        if chemin == "/":
            self.send_response(302)
            self.send_header("Location", "launcher/")
            self.end_headers()
        elif chemin == "/api/jeux":
            corps = json.dumps({"jeux": jeux()}).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(corps)))
            self.end_headers()
            self.wfile.write(corps)
        elif "/." in chemin:  # .git, .env... jamais servis
            self.send_error(404)
        else:
            super().do_GET()

    def list_directory(self, path):  # pas de liste des fichiers d'un dossier sans index.html
        self.send_error(404)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--port", type=int, default=8803)
    p.add_argument("--local", action="store_true", help="écouter sur 127.0.0.1 seulement")
    args, _ = p.parse_known_args()  # options des autres outils (--sans-maj...) ignorées
    hote = "127.0.0.1" if args.local else "0.0.0.0"
    serveur = ThreadingHTTPServer((hote, args.port), functools.partial(Requete, directory=str(RACINE)))
    print(f"Launcher de jeux : http://{hote}:{args.port}/", flush=True)
    serveur.serve_forever()


if __name__ == "__main__":
    main()
