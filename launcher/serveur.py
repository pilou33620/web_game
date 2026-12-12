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
import urllib.parse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
SERVEURS = {}  # dossier -> port des jeux qui ont leur propre serveur
PROCESSUS = {}  # dossier -> processus de son serveur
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
        if hasattr(os, "killpg"):
            os.killpg(proc.pid, signal.SIGTERM)
        else:  # Windows : pas de groupe de processus, taskkill arrête l'arbre
            subprocess.run(["taskkill", "/F", "/T", "/PID", str(proc.pid)], capture_output=True)
    except OSError:
        pass


def demarrer_serveurs(racine=RACINE):
    """Démarre le serveur de chaque jeu qui en déclare un (il s'arrête avec le launcher)."""
    for d in sorted(racine.iterdir()):
        s = serveur_de(infos_jeu(d)) if d.is_dir() and not d.name.startswith(".") else None
        if not s:
            continue
        try:
            # stdin fermé : un script qui attend « Entrée » après une erreur s'arrête au lieu de bloquer
            proc = subprocess.Popen([str(x) for x in s["commande"]], cwd=d, start_new_session=True, stdin=subprocess.DEVNULL)
        except OSError as e:
            print(f"{d.name} : serveur impossible à démarrer ({e})", flush=True)
            continue
        atexit.register(arreter, proc)
        SERVEURS[d.name] = s["port"]
        PROCESSUS[d.name] = proc


class Requete(SimpleHTTPRequestHandler):
    def end_headers(self):  # le navigateur revérifie chaque fichier (304 si inchangé) : sinon il rejoue d'anciens modules du jeu après une mise à jour
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def envoyer(self, code, corps, type_="text/html; charset=utf-8"):
        self.send_response(code)
        self.send_header("Content-Type", type_)
        self.send_header("Content-Length", str(len(corps)))
        self.end_headers()
        self.wfile.write(corps)

    def relayer(self, dossier, port, chemin):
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
            proc = PROCESSUS.get(dossier)
            if proc and proc.poll() is not None:  # arrêté (pas d'exécutable, erreur) : le dire au lieu d'attendre
                return self.envoyer(502, f"Le serveur du jeu s'est arrêté (code {proc.returncode}) : voir le terminal du launcher.".encode(), "text/plain; charset=utf-8")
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
            self.relayer(dossier, SERVEURS[dossier], "/" + reste)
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
        else:
            super().do_GET()

    def send_head(self):  # GET et HEAD ; chemin décodé (/%2egit) et lien symbolique qui sort du dossier : .git, .env... jamais servis
        racine = os.path.realpath(self.directory)
        fichier = os.path.realpath(self.translate_path(self.path))
        if "/." in urllib.parse.unquote(self.path.split("?", 1)[0]) or os.path.commonpath([fichier, racine]) != racine:
            self.send_error(404)
            return None
        return super().send_head()

    def list_directory(self, path):  # pas de liste des fichiers d'un dossier sans index.html
        self.send_error(404)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--port", type=int, default=8803)
    p.add_argument("--local", action="store_true", help="écouter sur 127.0.0.1 seulement")
    p.add_argument("--sans-jeux-serveur", action="store_true", help="ne pas démarrer les serveurs des jeux")
    args, _ = p.parse_known_args()  # options des autres outils (--sans-maj...) ignorées
    hote = "127.0.0.1" if args.local else "0.0.0.0"
    for sig in (signal.SIGTERM, getattr(signal, "SIGHUP", None)):  # arrêt du service, terminal fermé : atexit arrête aussi les jeux (pas de SIGHUP sous Windows)
        if sig is not None:
            signal.signal(sig, lambda *_: sys.exit(0))
    if not args.sans_jeux_serveur:
        demarrer_serveurs()
    serveur = ThreadingHTTPServer((hote, args.port), functools.partial(Requete, directory=str(RACINE)))
    print(f"Launcher de jeux : http://{hote}:{args.port}/", flush=True)
    serveur.serve_forever()


if __name__ == "__main__":
    main()
