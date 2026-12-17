# Construit la page de la vitrine : JPG des captures du jeu (vitrine/) et des rendus Blender (vitrine_blender/), données en ligne.
import json, os, re, subprocess
M = '/Users/pilou/Desktop/IA/web_game/web_cites/maquette_blender/'; P = M + 'page_vitrine/'
CATS = {'zones': 'Zones', 'reseaux': 'Énergie, eau, déchets', 'transport': 'Transports', 'services': 'Services', 'loisirs': 'Loisirs et tourisme', 'special': 'Spécial', 'militaire': 'Militaire', None: 'Spécial'}
CAT = {'aerodrome': 'transport', 'agricole': 'zones', 'aqueduc': 'reseaux', 'campus': 'services', 'centre': None, 'commerce': 'zones', 'culte': 'loisirs', 'dechets': 'reseaux',
       'dessalement': 'reseaux', 'diplomatique': 'special', 'divertissement': 'loisirs', 'energie': 'reseaux', 'epuration': 'reseaux', 'gare': 'transport', 'gouvernement': 'special',
       'hopital': 'services', 'industrie': 'zones', 'militaire': 'militaire', 'parc': 'loisirs', 'port': 'transport', 'reserve': 'loisirs', 'residentiel': 'zones', 'securite': 'services',
       'spatioport': 'special', 'theatre': 'loisirs', 'tourisme': 'loisirs', 'transports': 'transport'}
L = [{k: v for k, v in it.items() if k in ('id', 'base', 'nom', 'sp', 'etat')} for it in json.load(open(M + 'scene_vitrine/liste.json'))]
# le genre de chaque vue : n (niveau), s (spécialité), c (deux spécialités), v (centre-ville d'une ville : ses lieux typiques, js/monuments.js)
LIEUX = dict(re.findall(r"^\s+'?([^':\n]+)'?: \['([^']+)'", open(M + '../js/monuments.js').read().split('const LIEUX = {')[1].split('};')[0], re.M))
for it in L:
    it['g'] = 'v' if it['id'].startswith('centre__ville_') else 'c' if it['id'].count('__') == 2 else 's' if it.get('sp') else 'n'
    if it['g'] == 'v': it['lieux'] = LIEUX[it['sp']]
ORDRE = ['zones', None, 'reseaux', 'transport', 'services', 'loisirs', 'special', 'militaire']  # (les zones d'abord, comme la palette du jeu)
L.sort(key=lambda it: ORDRE.index(CAT[it['base']]))
# (les images : bandes/<base>.jpg, assemblées dans Blender : une ligne par vue, dans l'ordre de liste.json, jeu | Blender)
cats = {b: [CATS[c], c or 'special'] for b, c in CAT.items()}
from collections import Counter
G = Counter(it['g'] for it in L)
h = open(P + 'modele.html').read().replace('__NB__', str(len(L))).replace('__NS__', str(G['s'])).replace('__NC__', str(G['c'])).replace('__NV__', str(G['v']))
h = h.replace('__DONNEES__', json.dumps(L, ensure_ascii=False)).replace('__CATS__', json.dumps(cats, ensure_ascii=False))
open(P + 'index.html', 'w').write(h)
assert len(L) == 275 and G['v'] == 12, (len(L), G)
print(len(L), 'vues')
