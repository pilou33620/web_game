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
    assert [j["nom"] for j in serveur.jeux(r)] == ["Jeu A"], serveur.jeux(r)

p = subprocess.Popen([sys.executable, str(Path(__file__).parent / "serveur.py"), "--local", "--port", "18803", "--sans-maj"])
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
    for interdit in ("/.git/HEAD", "/launcher/../.git/config"):
        try:
            urllib.request.urlopen(base + interdit)
            raise AssertionError(interdit + " servi")
        except urllib.error.HTTPError as e:
            assert e.code == 404, (interdit, e.code)
finally:
    p.terminate()
print("ok")
