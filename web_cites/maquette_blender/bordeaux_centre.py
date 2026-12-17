# Le centre-ville de Bordeaux refait dans Blender (bordeaux_centre.blend, copie de vitrine_quartiers.blend) : la place de la Bourse
# gardée, un vrai miroir d'eau devant elle (dalle de granit, joints, bordure, film d'eau qui reflète la Bourse) et le Grand Théâtre à la
# place de la Grosse Cloche. Les pièces sont dans la collection « Bordeaux_nouveau », aux matériaux du jeu (mêmes attributs que
# l'import : col, txl, txk, ly, tx), donc la même lumière, le même brouillard et les mêmes arêtes que le reste de la vue.
# Les repères viennent de la géométrie importée : le lieu de la Bourse (secteur 0 du centre-ville) et celui de la cloche (secteur 2),
# à l'échelle du lieu SC = 0,48 (js/monuments.js). À relancer tel quel : la collection est refaite à chaque fois.
# (Dans bordeaux_centre.blend, la Grosse Cloche, l'ancien miroir et l'arbre posé dessus ont été retirés à la main des maillages importés.)
import bpy, bmesh, math
from mathutils import Vector

S, G = 0.48, 0.298  # (une unité du lieu en unités du monde ; le dessus de la dalle du lieu)
BOURSE = (Vector((41.084, -70.720)), Vector((0.5, 0.866)), Vector((-0.866, 0.5)))  # (origine, x du lieu, z du lieu : vers le carrefour)
CLOCHE = (Vector((40.6985, -70.057)), Vector((1.0, 0.0034)).normalized(), Vector((0.0034, -1.0)).normalized())

def srgb(h): return ((h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255, 1.0)

class Pieces:
    """Des faces à couleur par face, posées dans le repère d'un lieu (x, y en hauteur, z), en unités du lieu."""
    def __init__(s, repere): s.O, s.ex, s.ez = repere; s.v, s.f, s.att = [], [], []
    def P(s, x, y, z): q = s.O + s.ex * (x * S) + s.ez * (z * S); return Vector((q.x, q.y, G + y * S))
    def face(s, pts, c, txl=-1.0, txk=0.0, dehors=None):
        """pts : points du lieu (x, y, z) ; dehors : un point du lieu vers lequel la face regarde (sinon telle quelle)."""
        W = [s.P(*p) for p in pts]
        if dehors is not None:
            n = (W[1] - W[0]).cross(W[2] - W[0]); ctr = sum(W, Vector()) / len(W)
            if n.dot(s.P(*dehors) - ctr) < 0: W.reverse(); pts = pts[::-1]
        i = len(s.v); s.v += W; s.f.append(list(range(i, i + len(W))))
        s.att += [(srgb(c), txl, txk, p[1]) for p in pts]
    def boite(s, x0, x1, y0, y1, z0, z1, c, txl=-1.0, txk=0.0, dessous=False):
        X, Y, Z = (x0, x1), (y0, y1), (z0, z1); m = ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
        for a in range(3):
            for k in (0, 1):
                if a == 1 and k == 0 and not dessous: continue
                q = [[None] * 3 for _ in range(4)]
                for n, (u, v) in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
                    p = [0, 0, 0]; p[a] = (X, Y, Z)[a][k]; b, c2 = [i for i in range(3) if i != a]
                    p[b] = (X, Y, Z)[b][u]; p[c2] = (X, Y, Z)[c2][v]; q[n] = tuple(p)
                d = list(m); d[a] = (X, Y, Z)[a][k] + (1 if k else -1); s.face(q, c, txl, txk, dehors=tuple(d))
    def objet(s, nom, mat, col):
        me = bpy.data.meshes.new(nom); me.from_pydata([tuple(v) for v in s.v], [], s.f)
        ca = me.color_attributes.new('col', 'BYTE_COLOR', 'CORNER')
        for nm in ('txl', 'txk', 'ly'): me.attributes.new(nm, 'FLOAT', 'CORNER')
        me.uv_layers.new(name='tx')
        for li, l in enumerate(me.loops):
            c, tl, tk, ly = s.att[l.vertex_index]
            ca.data[li].color_srgb = c; me.attributes['txl'].data[li].value = tl; me.attributes['txk'].data[li].value = tk; me.attributes['ly'].data[li].value = ly
        me.update(); o = bpy.data.objects.new(nom, me); o.data.materials.append(mat); col.objects.link(o); return o

def materiau(nom, **reglages):
    """Une copie du matériau des bâtiments du jeu (lumière, nuages, brume, brouillard compris), le BSDF changé."""
    m = bpy.data.materials.get(nom)
    if m: bpy.data.materials.remove(m)
    m = bpy.data.materials['jeu_buildings_22'].copy(); m.name = nom; nt = m.node_tree
    pr = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    for k, v in reglages.items():
        if k == 'pass_index': m.pass_index = v; continue
        for l in list(pr.inputs[k].links): nt.links.remove(l)
        pr.inputs[k].default_value = v
    return m

# ── la collection, refaite
col = bpy.data.collections.get('Bordeaux_nouveau')
if col:
    for o in list(col.objects): bpy.data.objects.remove(o, do_unlink=True)
else:
    col = bpy.data.collections.new('Bordeaux_nouveau'); bpy.context.scene.collection.children.link(col)
BATI = bpy.data.materials['jeu_buildings_22']
EAU = materiau('bdx_miroir_eau', **{'Base Color': (0.028, 0.034, 0.042, 1), 'Roughness': 0.012, 'Normal': (0, 0, 0), 'Specular IOR Level': 0.62, 'pass_index': 1})

# ── le miroir d'eau, devant la Bourse : 3 450 m² de granit sous 2 cm d'eau (ici 1 × 0,38 du lieu, comme 130 × 42 m)
GRANIT, JOINT, BORD = 0x5d636a, 0x34383e, 0xd3cab6
X0, X1, Z0, Z1 = -0.5, 0.5, 0.13, 0.51
m = Pieces(BOURSE)
m.boite(X0 - 0.06, X1 + 0.06, 0, 0.004, Z0 - 0.05, Z1 + 0.11, 0xd8d0be, 4.0, 0.6)  # le parvis de pierre (couvre le bord de la dalle du lieu)
m.boite(X0, X1, 0, 0.008, Z0, Z1, GRANIT, 4.0, 0.5)  # la dalle (texture béton du jeu, en granit sombre)
e = 0.016
for (a, b, c, d) in ((X0 - e, X1 + e, Z0 - e, Z0), (X0 - e, X1 + e, Z1, Z1 + e), (X0 - e, X0, Z0, Z1), (X1, X1 + e, Z0, Z1)):
    m.boite(a, b, 0, 0.013, c, d, BORD, 4.0, 0.6)  # la bordure de pierre claire
nx, nz, j = 16, 6, 0.0018
for i in range(1, nx): x = X0 + (X1 - X0) * i / nx; m.boite(x - j, x + j, 0.008, 0.0086, Z0, Z1, JOINT)  # les joints des dalles
for i in range(1, nz): z = Z0 + (Z1 - Z0) * i / nz; m.boite(X0, X1, 0.008, 0.0086, z - j, z + j, JOINT)
for i in range(1, nx):  # les buses de la brume, aux croisements de la ligne du milieu
    x = X0 + (X1 - X0) * i / nx; zc = (Z0 + Z1) / 2; m.boite(x - 0.004, x + 0.004, 0.0086, 0.0098, zc - 0.004, zc + 0.004, 0x9aa2aa)
m.objet('bdx_miroir_dalle', BATI, col)
w = Pieces(BOURSE)
w.face([(X0 + 0.004, 0.0102, Z0 + 0.004), (X1 - 0.004, 0.0102, Z0 + 0.004), (X1 - 0.004, 0.0102, Z1 - 0.004), (X0 + 0.004, 0.0102, Z1 - 0.004)], 0x1a2026, dehors=(0, 1, 0.3))
w.objet('bdx_miroir_eau', EAU, col)

# ── le Grand Théâtre, à la place de la Grosse Cloche : le péristyle de 12 colonnes corinthiennes, la balustrade et ses 12 statues
# (9 muses, 3 déesses), le grand toit de la salle derrière. Façade vers le carrefour (+z du lieu) ; 88 × 47 m ici 0,68 × 0,46 du lieu.
PIERRE, CLAIRE, ZINC, VITRE, OMBRE = 0xe4d8be, 0xf0e6cf, 0x5c6874, 0xdcc47c, 0x6a6458
t = Pieces(CLOCHE)
def fut(x, z, r, y0, y1, c, n=8):
    """Un fût de colonne à n pans."""
    P = [(x + r * math.cos(2 * math.pi * (k + 0.5) / n), z + r * math.sin(2 * math.pi * (k + 0.5) / n)) for k in range(n)]
    for k in range(n):
        (a0, b0), (a1, b1) = P[k], P[(k + 1) % n]
        t.face([(a0, y0, b0), (a1, y0, b1), (a1, y1, b1), (a0, y1, b0)], c, dehors=(2 * (a0 + a1) - 3 * x, (y0 + y1) / 2, 2 * (b0 + b1) - 3 * z))
XL, ZA, ZF, ZP = 0.34, -0.22, 0.12, 0.2  # (demi-largeur ; arrière, façade, avant du péristyle)
t.boite(-XL - 0.04, XL + 0.04, 0, 0.012, ZA - 0.04, ZP + 0.13, 0xd6cdb8, 4.0, 0.5)  # le parvis
for i, h in enumerate((0.012, 0.022, 0.032)):  # les marches du péristyle
    t.boite(-XL + 0.01, XL - 0.01, h, h + 0.01, ZF, ZP + 0.06 - 0.02 * i, CLAIRE, 4.0, 0.6)
t.boite(-XL, XL, 0.012, 0.2, ZA, ZF, PIERRE, 4.0, 0.7)  # le corps du bâtiment
t.boite(-XL, XL, 0.012, 0.045, ZA - 0.006, ZF, 0xd5c8ab, 4.0, 0.7)  # le soubassement à bossages
for (x0, x1, z0, z1) in ((-XL - 0.008, XL + 0.008, ZA - 0.008, ZP + 0.008),):  # l'entablement, péristyle compris
    t.boite(x0, x1, 0.2, 0.235, z0, z1, CLAIRE, 4.0, 0.6)
    t.boite(x0 - 0.006, x1 + 0.006, 0.235, 0.243, z0 - 0.006, z1 + 0.006, CLAIRE)  # la corniche
for k in range(12):  # les 12 colonnes, leurs bases et chapiteaux, et les 12 statues au-dessus
    x = -XL + 0.03 + (2 * XL - 0.06) * k / 11; z = ZP - 0.018
    t.boite(x - 0.016, x + 0.016, 0.042, 0.05, z - 0.016, z + 0.016, CLAIRE)
    fut(x, z, 0.0115, 0.05, 0.188, CLAIRE)
    t.boite(x - 0.017, x + 0.017, 0.188, 0.2, z - 0.017, z + 0.017, 0xf6eedb)
    t.boite(x - 0.008, x + 0.008, 0.243, 0.255, z - 0.008, z + 0.008, CLAIRE)  # le socle de la statue
    fut(x, z, 0.0065, 0.255, 0.288, 0xf3ecdc, 6); t.boite(x - 0.004, x + 0.004, 0.288, 0.297, z - 0.004, z + 0.004, 0xf3ecdc)
for k in range(30):  # la balustrade, sur les quatre côtés
    for (xa, za, xb, zb) in ((-XL, ZP, XL, ZP), (-XL, ZA, XL, ZA)):
        x = xa + (xb - xa) * (k + 0.5) / 30; t.boite(x - 0.003, x + 0.003, 0.243, 0.258, za - 0.003, za + 0.003, CLAIRE)
for k in range(13):
    for xs in (-XL, XL):
        z = ZA + (ZP - ZA) * (k + 0.5) / 13; t.boite(xs - 0.003, xs + 0.003, 0.243, 0.258, z - 0.003, z + 0.003, CLAIRE)
for (x0, x1, z0, z1) in ((-XL, XL, ZP - 0.003, ZP + 0.003), (-XL, XL, ZA - 0.003, ZA + 0.003), (-XL - 0.003, -XL + 0.003, ZA, ZP), (XL - 0.003, XL + 0.003, ZA, ZP)):
    t.boite(x0, x1, 0.258, 0.263, z0, z1, CLAIRE)  # la main courante
for k in range(9):  # sous le péristyle : les portes et les fenêtres de l'étage
    x = -XL + 0.04 + (2 * XL - 0.08) * k / 8
    t.boite(x - 0.014, x + 0.014, 0.045, 0.11, ZF, ZF + 0.002, OMBRE)
    t.boite(x - 0.012, x + 0.012, 0.13, 0.175, ZF, ZF + 0.002, VITRE)
for k in range(7):  # les fenêtres des côtés et de l'arrière, sur deux niveaux
    z = ZA + 0.03 + (ZF - ZA - 0.06) * k / 6
    for xs in (-XL - 0.002, XL):
        for (y0, y1) in ((0.06, 0.105), (0.13, 0.175)): t.boite(xs, xs + 0.002, y0, y1, z - 0.011, z + 0.011, VITRE)
for k in range(9):
    x = -XL + 0.04 + (2 * XL - 0.08) * k / 8
    for (y0, y1) in ((0.06, 0.105), (0.13, 0.175)): t.boite(x - 0.012, x + 0.012, y0, y1, ZA - 0.002, ZA, VITRE)
t.boite(-0.22, 0.22, 0.243, 0.31, ZA + 0.03, ZF - 0.02, PIERRE, 4.0, 0.7)  # la cage de scène et la salle, plus hautes
t.boite(-0.226, 0.226, 0.31, 0.318, ZA + 0.024, ZF - 0.014, CLAIRE)
r0 = (-0.226, ZA + 0.024, 0.226, ZF - 0.014); yh, yt = 0.318, 0.37  # le toit de zinc en croupe
q = ((r0[0], yh, r0[1]), (r0[2], yh, r0[1]), (r0[2], yh, r0[3]), (r0[0], yh, r0[3])); f0, f1 = (-0.1, yt, (r0[1] + r0[3]) / 2), (0.1, yt, (r0[1] + r0[3]) / 2)
t.face([q[0], q[1], f1, f0], ZINC, dehors=(0, 1, -2)); t.face([q[2], q[3], f0, f1], ZINC, dehors=(0, 1, 2))
t.face([q[1], q[2], f1], ZINC, dehors=(2, 1, 0)); t.face([q[3], q[0], f0], ZINC, dehors=(-2, 1, 0))
for x in (-0.15, 0.15):  # les lucarnes rondes de la salle
    t.boite(x - 0.016, x + 0.016, 0.255, 0.295, ZF - 0.022, ZF - 0.02, VITRE)
t.boite(-0.03, 0.03, 0.37, 0.384, -0.05 - 0.012, -0.05 + 0.012, ZINC)  # le lanternon
t.objet('bdx_grand_theatre', BATI, col)
result = {'objets': [o.name for o in col.objects], 'faces': sum(len(o.data.polygons) for o in col.objects)}
