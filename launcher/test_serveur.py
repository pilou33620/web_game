"""python3 launcher/test_serveur.py : vérifie la liste des jeux et ce qui n'est pas servi."""
import json
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import serveur

with tempfile.TemporaryDirectory() as t:
    r = Path(t)
    for d in ("launcher", "a_jeu", "b_vide", ".cache"):
        (r / d).mkdir()
    (r / "a_jeu/index.html").write_text("ok")
    (r / "a_jeu/jeu.json").write_text('{"nom": "Jeu A"}')
    (r / ".cache/index.html").write_text("x")
    (r / "launcher/index.html").write_text("x")
    (r / "c_rust").mkdir()  # un jeu avec son serveur : listé sans index.html
    (r / "c_rust/jeu.json").write_text('{"nom": "Jeu C", "serveur": {"commande": ["x"], "port": 1}}')
    assert [j["nom"] for j in serveur.jeux(r)] == ["Jeu A", "Jeu C"], serveur.jeux(r)

# relais vers le serveur d'un jeu (ici un faux serveur qui renvoie la méthode, le chemin et le corps)
import functools, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


class Faux(BaseHTTPRequestHandler):
    def repondre(self):
        n = int(self.headers.get("Content-Length") or 0)
        corps = f"{self.command} {self.path} ".encode() + self.rfile.read(n)
        self.send_response(200)
        self.send_header("Content-Type", "text/plain")
        self.send_header("Content-Length", str(len(corps)))
        self.end_headers()
        self.wfile.write(corps)
    do_GET = do_POST = repondre

    def log_message(self, *_):
        pass


faux = ThreadingHTTPServer(("127.0.0.1", 0), Faux)
lanceur = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(serveur.Requete, directory=tempfile.gettempdir()))
for s in (faux, lanceur):
    threading.Thread(target=s.serve_forever, daemon=True).start()
serveur.SERVEURS["jeu"] = faux.server_port
b = f"http://127.0.0.1:{lanceur.server_port}"
assert urllib.request.urlopen(b + "/jeu/js/a.js?x=1").read() == b"GET /js/a.js?x=1 "
assert urllib.request.urlopen(urllib.request.Request(b + "/jeu/api/avancer", data=b'{"id":1}')).read() == b'POST /api/avancer {"id":1}'
assert urllib.request.urlopen(b + "/jeu").geturl().endswith("/jeu/")
serveur.SERVEURS["jeu"] = 1  # serveur absent : page d'attente
try:
    urllib.request.urlopen(b + "/jeu/")
    raise AssertionError("pas de page d'attente")
except urllib.error.HTTPError as e:
    assert e.code == 503
serveur.PROCESSUS["jeu"] = subprocess.Popen(["true"])  # serveur arrêté : erreur, pas d'attente sans fin
serveur.PROCESSUS["jeu"].wait()
try:
    urllib.request.urlopen(b + "/jeu/")
    raise AssertionError("pas d'erreur")
except urllib.error.HTTPError as e:
    assert e.code == 502, e.code

with tempfile.TemporaryDirectory() as t:  # lien symbolique qui sort du dossier servi : refusé
    r = Path(t)
    (r / "servi").mkdir()
    (r / "secret").write_text("x")
    (r / "servi/lien").symlink_to(r / "secret")
    s = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(serveur.Requete, directory=str(r / "servi")))
    threading.Thread(target=s.serve_forever, daemon=True).start()
    try:
        urllib.request.urlopen(f"http://127.0.0.1:{s.server_port}/lien")
        raise AssertionError("lien servi")
    except urllib.error.HTTPError as e:
        assert e.code == 404, e.code
    s.shutdown()

p = subprocess.Popen([sys.executable, str(Path(__file__).parent / "serveur.py"), "--local", "--port", "18803", "--sans-maj", "--sans-jeux-serveur"])
try:
    base = "http://127.0.0.1:18803"
    for _ in range(50):
        try:
            urllib.request.urlopen(base + "/api/jeux")
            break
        except OSError:
            time.sleep(0.1)
    assert "jeux" in json.load(urllib.request.urlopen(base + "/api/jeux"))
    assert urllib.request.urlopen(base + "/").geturl().endswith("/launcher/")
    assert urllib.request.urlopen(base + "/web_cites/index.html").status == 200
    for methode, interdit in (("GET", "/.git/HEAD"), ("GET", "/launcher/../.git/config"), ("GET", "/%2egit/HEAD"), ("GET", "/web_cites/%2e%2e/%2egit/HEAD"),
                              ("GET", "/%2egitignore"), ("HEAD", "/.git/config"), ("HEAD", "/.gitignore")):
        try:
            urllib.request.urlopen(urllib.request.Request(base + interdit, method=methode))
            raise AssertionError(interdit + " servi")
        except urllib.error.HTTPError as e:
            assert e.code == 404, (methode, interdit, e.code)
finally:
    p.terminate()
print("ok")
