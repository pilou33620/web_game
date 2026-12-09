"""Launcher de jeux : sert la page du launcher et chaque jeu, un dossier par jeu à la racine du dépôt.

Un jeu = un dossier avec un index.html. Facultatif : jeu.json {"nom", "description", "accent"}.
Un jeu qui a son propre serveur (moteur Rust...) le déclare dans jeu.json :
  "serveur": {"commande": ["sh", "demarrer.sh", "--port", "8830"], "port": 8830}
le launcher le démarre avec lui et relaie /<dossier>/... vers http://127.0.0.1:<port>/...
"""
import argparse
import atexit
import functools
import http.client
import json
import os
import signal
import subprocess
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
SERVEURS = {}  # dossier -> port des jeux qui ont leur propre serveur
ATTENTE = (b'<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="3">'
           b'<body style="font-family:sans-serif;background:#1d1530;color:#fff;text-align:center;padding-top:30vh">'
           b"Le jeu se pr\xc3\xa9pare (la premi\xc3\xa8re fois, la compilation prend quelques minutes)\xe2\x80\xa6")


def infos_jeu(d):
    try:
        infos = json.loads((d / "jeu.json").read_text(encoding="utf-8"))
        return infos if isinstance(infos, dict) else {}
    except (OSError, ValueError):
        return {}


def serveur_de(infos):
    s = infos.get("serveur")
    if isinstance(s, dict) and isinstance(s.get("port"), int) and isinstance(s.get("commande"), list):
        return s
    return None


def jeux(racine=RACINE):
    liste = []
    for d in sorted(racine.iterdir()):
        if not d.is_dir() or d.name.startswith(".") or d.name == "launcher":
            continue
        infos = infos_jeu(d)
        if not (d / "index.html").is_file() and not serveur_de(infos):
            continue
        liste.append({
            "dossier": d.name,
            "nom": str(infos.get("nom") or d.name),
            "description": str(infos.get("description") or ""),
            "accent": str(infos.get("accent") or "#6366f1"),
        })
    return liste


def arreter(proc):
    """Arrête le serveur d'un jeu et ses enfants (le script de lancement et le binaire)."""
    try:
        os.killpg(proc.pid, signal.SIGTERM)
    except OSError:
        pass


def demarrer_serveurs(racine=RACINE):
    """Démarre le serveur de chaque jeu qui en déclare un (il s'arrête avec le launcher)."""
    for d in sorted(racine.iterdir()):
        s = serveur_de(infos_jeu(d)) if d.is_dir() and not d.name.startswith(".") else None
        if not s:
            continue
        try:
            proc = subprocess.Popen([str(x) for x in s["commande"]], cwd=d, start_new_session=True)
        except OSError as e:
            print(f"{d.name} : serveur impossible à démarrer ({e})", flush=True)
            continue
        atexit.register(arreter, proc)
        SERVEURS[d.name] = s["port"]


class Requete(SimpleHTTPRequestHandler):
    def envoyer(self, code, corps, type_="text/html; charset=utf-8"):
        self.send_response(code)
        self.send_header("Content-Type", type_)
        self.send_header("Content-Length", str(len(corps)))
        self.end_headers()
        self.wfile.write(corps)

    def relayer(self, port, chemin):
        n = int(self.headers.get("Content-Length") or 0)
        if n > 1 << 20:
            return self.envoyer(413, b"trop gros")
        corps = self.rfile.read(n) if n else None
        try:
            c = http.client.HTTPConnection("127.0.0.1", port, timeout=60)
            c.request(self.command, chemin, corps, {"Content-Type": self.headers.get("Content-Type", "application/octet-stream")})
            r = c.getresponse()
            data = r.read()
        except OSError:  # pas encore prêt (compilation) : page d'attente qui se recharge
            return self.envoyer(503, ATTENTE)
        self.envoyer(r.status, data, r.getheader("Content-Type", "application/octet-stream"))

    def jeu_relaye(self):
        """Relaie /<dossier>/... vers le serveur du jeu ; vrai si la requête est traitée."""
        dossier, _, reste = self.path.lstrip("/").partition("/")
        if dossier not in SERVEURS:
            return False
        if not self.path.startswith(f"/{dossier}/"):  # chemins relatifs du jeu : il faut le / final
            self.send_response(302)
            self.send_header("Location", f"/{dossier}/")
            self.end_headers()
        else:
            self.relayer(SERVEURS[dossier], "/" + reste)
        return True

    def do_POST(self):
        if not self.jeu_relaye():
            self.send_error(404)

    def do_GET(self):
        chemin = self.path.split("?", 1)[0]
        if self.jeu_relaye():
            return
        if chemin == "/":
            self.send_response(302)
            self.send_header("Location", "launcher/")
            self.end_headers()
        elif chemin == "/api/jeux":
            self.envoyer(200, json.dumps({"jeux": jeux()}).encode(), "application/json; charset=utf-8")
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
    p.add_argument("--sans-jeux-serveur", action="store_true", help="ne pas démarrer les serveurs des jeux")
    args, _ = p.parse_known_args()  # options des autres outils (--sans-maj...) ignorées
    hote = "127.0.0.1" if args.local else "0.0.0.0"
    signal.signal(signal.SIGTERM, lambda *_: sys.exit(0))  # (arrêt du service : atexit arrête aussi les jeux)
    if not args.sans_jeux_serveur:
        demarrer_serveurs()
    serveur = ThreadingHTTPServer((hote, args.port), functools.partial(Requete, directory=str(RACINE)))
    print(f"Launcher de jeux : http://{hote}:{args.port}/", flush=True)
    serveur.serve_forever()


if __name__ == "__main__":
    main()
