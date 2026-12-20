# Le Grand Théâtre de Bordeaux, détaillé, pour le jeu (js/monuments.js, lieu « lieuGrandTheatre ») : colonnes cannelées et chapiteaux
# corinthiens, entablement à denticules, plafond à caissons du péristyle, balustrade et ses 12 statues, arcades et fenêtres à frontons,
# toit de zinc à joints debout, lanternon, candélabres du parvis. Mêmes proportions que la version en primitives du jeu.
# Repère du lieu (celui des dessins de js/monuments.js) : x, y en hauteur (0 = dessus de la dalle, le jeu ajoute Y), z vers le carrefour.
# Blender : (x, −z, y) ; l'export glTF (+Y en haut) rend exactement (x, y, z) du lieu.
# La lumière de Blender est cuite dans les couleurs : occlusion ambiante (Cycles) sur les sommets, multipliée à la couleur de la pierre ;
# le soleil, les ombres et la nuit restent ceux du moteur. Sortie : modeles/monuments/lieuGrandTheatre.glb (objets « corps » et « vitres »).
# À relancer tel quel dans Blender (exec) : la scène « Monument » est refaite, cuite, exportée puis retirée ; le .blend à part garde le modèle.
import bpy, math, random
from mathutils import Vector as V

ICI = '/Users/pilou/Desktop/IA/web_game/web_cites/'
SORTIE, BLEND = ICI + 'modeles/monuments/lieuGrandTheatre.glb', ICI + 'maquette_blender/monuments/grand_theatre.blend'

def lin(h):
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in (((h >> s) & 255) / 255 for s in (16, 8, 0)))

PIERRE, CLAIRE, SOUB, PARVIS = lin(0xe4d8be), lin(0xf0e6cf), lin(0xd5c8ab), lin(0xd6cdb8)
ZINC, VITRE, PORTE, ARCADE, STATUE, BRONZE = lin(0x5c6874), lin(0xdcc47c), lin(0x4a3a2e), lin(0x5a544c), lin(0xf3ecdc), lin(0x3e4238)
UP = V((0, 1, 0))

class Maillage:
    """Des faces à couleur par face, dans le repère du lieu."""
    def __init__(s, graine=1): s.v, s.f, s.c, s.r = [], [], [], random.Random(graine)
    def poly(s, pts, c, n=None, var=0.0):
        pts = [V(p) for p in pts]
        if n is not None:  # (orientée vers n : normale de Newell)
            nn = V((0, 0, 0))
            for i, a in enumerate(pts):
                b = pts[(i + 1) % len(pts)]
                nn += V(((a.y - b.y) * (a.z + b.z), (a.z - b.z) * (a.x + b.x), (a.x - b.x) * (a.y + b.y)))
            if nn.dot(V(n)) < 0: pts.reverse()
        k = 1 + var * (2 * s.r.random() - 1) if var else 1
        i = len(s.v); s.v += pts; s.f.append(list(range(i, i + len(pts)))); s.c += [tuple(min(1.0, x * k) for x in c)] * len(pts)
    def quad(s, a, b, c4, d, col, n, pas=0.0, var=0.0):
        """Quadrilatère a b c4 d, découpé en cases d'environ pas (des sommets pour l'occlusion ; var : la teinte de chaque pierre)."""
        a, b, c4, d = map(V, (a, b, c4, d))
        nu = max(1, math.ceil((b - a).length / pas - 1e-6)) if pas else 1
        nv = max(1, math.ceil((d - a).length / pas - 1e-6)) if pas else 1
        P = lambda u, v: a.lerp(b, u).lerp(d.lerp(c4, u), v)
        for i in range(nu):
            for j in range(nv):
                s.poly([P(i / nu, j / nv), P((i + 1) / nu, j / nv), P((i + 1) / nu, (j + 1) / nv), P(i / nu, (j + 1) / nv)], col, n, var)
    def boite(s, x0, x1, y0, y1, z0, z1, c, pas=0.0, var=0.0, dessous=False, sauf=()):
        F = {'+x': ([(x1, y0, z0), (x1, y0, z1), (x1, y1, z1), (x1, y1, z0)], (1, 0, 0)),
             '-x': ([(x0, y0, z1), (x0, y0, z0), (x0, y1, z0), (x0, y1, z1)], (-1, 0, 0)),
             '+y': ([(x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)], (0, 1, 0)),
             '-y': ([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], (0, -1, 0)),
             '+z': ([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], (0, 0, 1)),
             '-z': ([(x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0)], (0, 0, -1))}
        for k, (q, n) in F.items():
            if k in sauf or (k == '-y' and not dessous): continue
            s.quad(*q, c, n, pas, var)
    def pave(s, c, u, v, w, col, var=0.0):
        """Pavé de centre c et de demi-axes u, v, w (quelconques)."""
        c, u, v, w = map(V, (c, u, v, w))
        for a, b, e in ((u, v, w), (v, w, u), (w, u, v)):
            for sg in (1, -1):
                o = c + a * sg; s.poly([o - b - e, o + b - e, o + b + e, o - b + e], col, a * sg, var)
    def tour(s, x, z, prof, n, col, rad=None, phase=0.0, haut=True, bas=False):
        """Solide de révolution autour de (x, z) : prof = [(rayon, y)] de bas en haut ; rad(k) : facteur du rayon du sommet k (cannelures)."""
        R = [[V((x + r * (rad(k) if rad else 1) * math.cos(phase + 2 * math.pi * k / n), y,
                 z + r * (rad(k) if rad else 1) * math.sin(phase + 2 * math.pi * k / n))) for k in range(n)] for r, y in prof]
        for A, B, (r0, y0), (r1, y1) in zip(R, R[1:], prof, prof[1:]):
            for k in range(n):
                k2 = (k + 1) % n; ctr = (A[k] + A[k2] + B[k] + B[k2]) / 4
                no = V((0, 1 if r1 < r0 else -1, 0)) if abs(y1 - y0) < 1e-9 else V((ctr.x - x, 0, ctr.z - z))
                pts = [A[k], B[k2], B[k]] if r0 < 1e-9 else [A[k], A[k2], B[k]] if r1 < 1e-9 else [A[k], A[k2], B[k2], B[k]]
                s.poly(pts, col, no)
        if haut and prof[-1][0] > 1e-9: s.poly(R[-1], col, (0, 1, 0))
        if bas and prof[0][0] > 1e-9: s.poly(R[0], col, (0, -1, 0))

corps, vitres, sol = Maillage(1), Maillage(2), Maillage(3)
XL, ZA, ZF, ZP = 0.34, -0.22, 0.12, 0.2  # (demi-largeur ; arrière, façade sous le péristyle, avant du péristyle)
XC = [-XL + 0.03 + (2 * XL - 0.06) * k / 11 for k in range(12)]; ZC = ZP - 0.018  # (les 12 colonnes)

# ── le sol (cuisson seulement), le parvis dallé, les marches et le stylobate
sol.boite(-1.2, 1.2, -0.01, 0.0, -1.2, 1.2, PARVIS)
corps.boite(-XL - 0.04, XL + 0.04, 0, 0.012, ZA - 0.04, ZP + 0.13, PARVIS, pas=0.03, var=0.05)
for i in range(6):
    y0 = 0.012 + 0.005 * i
    corps.boite(-XL + 0.002, XL - 0.002, y0, y0 + 0.005, ZF, ZP + 0.02 + 0.009 * (5 - i), CLAIRE, pas=0.03, var=0.03)

# ── le corps : soubassement à bossages, cordon, étage en pierre de taille
corps.boite(-XL, XL, 0.012, 0.188, ZA, ZF, PIERRE, pas=0.014, var=0.03)
corps.boite(-XL - 0.004, XL + 0.004, 0.012, 0.09, ZA - 0.004, ZF - 0.001, SOUB, pas=0.0125, var=0.04, sauf=('+z',))
corps.boite(-XL - 0.006, XL + 0.006, 0.09, 0.096, ZA - 0.006, ZF + 0.004, CLAIRE)  # le cordon

def murs(sol_bas):
    """Les façades : (centre de la travée sur le plan du mur, tangente, normale, largeur de travée), pour le rez (sol_bas) ou l'étage."""
    e = 0.004 if sol_bas else 0.0; out = []
    W = 2 * XL - 0.06
    out += [(V(((XC[k] + XC[k + 1]) / 2, 0, ZF)), V((1, 0, 0)), V((0, 0, 1)), W / 11) for k in range(11)]  # sous le péristyle
    out += [(V((-XL + 0.03 + W * (k + 0.5) / 11, 0, ZA - e)), V((1, 0, 0)), V((0, 0, -1)), W / 11) for k in range(11)]  # l'arrière
    L = ZF - ZA
    for sx in (-1, 1): out += [(V((sx * (XL + e), 0, ZA + L * (k + 0.5) / 7)), V((0, 0, 1)), V((sx, 0, 0)), L / 7) for k in range(7)]
    return out

def arc(o, t, n, w, y0, ys, fond, verriere=None, prof=0.0006):
    """Baie en plein cintre : le fond (porte, arcade), la verrière de l'imposte, les piédroits et l'archivolte à claveaux."""
    r = w / 2; o = o + n * prof
    pts = [o + t * r * math.cos(math.pi * i / 10) + UP * (ys + r * math.sin(math.pi * i / 10)) for i in range(11)]
    if verriere is None: corps.poly([o - t * r + UP * y0, o + t * r + UP * y0] + pts, fond, n)
    else:
        corps.poly([o - t * r + UP * y0, o + t * r + UP * y0, o + t * r + UP * ys, o - t * r + UP * ys], fond, n)
        vitres.poly(pts, verriere, n)
    for sg in (-1, 1): corps.pave(o + t * sg * (r + 0.003) + UP * (y0 + ys) / 2 + n * 0.001, t * 0.003, UP * (ys - y0) / 2, n * 0.0012, CLAIRE)
    N = 9
    for i in range(N):
        a = math.pi * (i + 0.5) / N; d, e = t * math.cos(a) + UP * math.sin(a), -t * math.sin(a) + UP * math.cos(a)
        cle = i == N // 2; R = r + (0.0045 if cle else 0.0035)
        corps.pave(o + t * R * math.cos(a) + UP * (ys + R * math.sin(a)) + n * (0.0016 if cle else 0.0012),
                   d * (0.0045 if cle else 0.0035), e * (math.pi * r / (2 * N) * 0.92), n * (0.0016 if cle else 0.0012), CLAIRE)

def fenetre(o, t, n, w, y0, y1, fronton):
    """Fenêtre : vitrage, chambranle, appui, corniche et fronton triangulaire (fronton) ou simple corniche."""
    r = w / 2; q = o + n * 0.0006
    vitres.poly([q - t * r + UP * y0, q + t * r + UP * y0, q + t * r + UP * y1, q - t * r + UP * y1], VITRE, n)
    for sg in (-1, 1): corps.pave(o + t * sg * (r + 0.0015) + UP * (y0 + y1) / 2 + n * 0.001, t * 0.0015, UP * (y1 - y0) / 2, n * 0.001, CLAIRE)
    corps.pave(o + UP * (y1 + 0.0015) + n * 0.001, t * (r + 0.003), UP * 0.0015, n * 0.001, CLAIRE)
    corps.pave(o + UP * (y0 - 0.0015) + n * 0.002, t * (r + 0.004), UP * 0.0015, n * 0.002, CLAIRE)  # l'appui
    corps.pave(o + UP * (y1 + 0.0045) + n * 0.0025, t * (r + 0.005), UP * 0.0015, n * 0.0025, CLAIRE)  # la corniche
    if fronton:
        b, h, a = y1 + 0.006, 0.008, n * 0.0045
        L, R_, S = o - t * (r + 0.005) + UP * b, o + t * (r + 0.005) + UP * b, o + UP * (b + h)
        corps.poly([L + a, R_ + a, S + a], CLAIRE, n)
        corps.poly([L, L + a, S + a, S], CLAIRE, -t + UP * 1.5); corps.poly([R_ + a, R_, S, S + a], CLAIRE, t + UP * 1.5)

def pilastre(o, t, n, y0, y1):
    corps.pave(o + UP * (y0 + y1) / 2 + n * 0.002, t * 0.005, UP * (y1 - y0) / 2, n * 0.002, PIERRE)
    corps.pave(o + UP * (y1 - 0.004) + n * 0.003, t * 0.0065, UP * 0.004, n * 0.003, CLAIRE)  # le chapiteau
    corps.pave(o + UP * (y0 + 0.002) + n * 0.0028, t * 0.0062, UP * 0.002, n * 0.0028, CLAIRE)  # la base

# rez-de-chaussée : portes cintrées sous le péristyle, arcades ailleurs ; bossages (joints) sur les trumeaux
for i, (o, t, n, w) in enumerate(murs(True)):
    avant = n.z > 0.5
    if avant: arc(o, t, n, 0.03, 0.042, 0.07, PORTE, VITRE)
    else:
        lw = 0.62 * w; arc(o, t, n, lw, 0.012, 0.012 + 0.045, ARCADE)
        for sg in (-1, 1):  # les joints des bossages, de part et d'autre de l'arcade
            a0, a1 = lw / 2 + 0.006, w / 2
            for j in range(1, 7):
                y = 0.012 + 0.0112 * j; c = o + t * sg * (a0 + a1) / 2 + UP * y + n * 0.0003
                corps.pave(c, t * (a1 - a0) / 2, UP * 0.0005, n * 0.0003, lin(0xa89c84))
# étage : fenêtres à frontons (un sur deux), pilastres entre les travées (sauf sous le péristyle, où sont les colonnes)
for i, (o, t, n, w) in enumerate(murs(False)):
    avant = n.z > 0.5
    fenetre(o, t, n, 0.024 if avant else 0.022, 0.113, 0.16, i % 2 == 0)
    if not avant:
        pilastre(o - t * w / 2, t, n, 0.096, 0.188)
for o, t, n in ((V((XL, 0, ZF)), V((0, 0, 1)), V((1, 0, 0))), (V((-XL, 0, ZF)), V((0, 0, 1)), V((-1, 0, 0))), (V((XL - 0.03, 0, ZA)), V((1, 0, 0)), V((0, 0, -1)))):
    pilastre(o, t, n, 0.096, 0.188)  # (les derniers pilastres, aux angles)

# ── les 12 colonnes corinthiennes : plinthe, base à tores, fût cannelé galbé, astragale, corbeille à deux rangs de feuilles, volutes, abaque
for x in XC:
    z = ZC
    corps.boite(x - 0.016, x + 0.016, 0.042, 0.047, z - 0.016, z + 0.016, CLAIRE)
    corps.tour(x, z, [(0.0145, 0.047), (0.0149, 0.049), (0.0138, 0.0505), (0.0126, 0.0515), (0.0131, 0.053), (0.0121, 0.054)], 16, CLAIRE)
    corps.tour(x, z, [(0.0118, 0.054), (0.0119, 0.08), (0.0116, 0.11), (0.0110, 0.14), (0.0102, 0.17)], 40, CLAIRE,
               rad=lambda k: 1.0 if k % 2 == 0 else 0.9, haut=False)
    corps.tour(x, z, [(0.0101, 0.1695), (0.0112, 0.1705), (0.0112, 0.172), (0.0102, 0.172)], 12, CLAIRE, haut=False)
    corps.tour(x, z, [(0.0102, 0.172), (0.0108, 0.177), (0.0122, 0.1815), (0.0136, 0.1848)], 12, STATUE)
    for rang, (y, h, ph) in enumerate(((0.1725, 0.0058, 0.0), (0.1758, 0.0068, math.pi / 8))):
        for i in range(8):
            a = ph + 2 * math.pi * i / 8; d, tg = V((math.cos(a), 0, math.sin(a))), V((-math.sin(a), 0, math.cos(a)))
            l = (d * math.sin(0.42) + UP * math.cos(0.42)) * (h / 2); ep = l.cross(tg).normalized() * 0.0007
            corps.pave(V((x, y, z)) + d * (0.0108 + 0.0004 * rang) + l + ep, l, tg * 0.0021, ep, STATUE)
    for i in range(4):  # les volutes, aux angles
        a = math.pi / 4 + math.pi / 2 * i; d = V((math.cos(a), 0, math.sin(a)))
        corps.pave(V((x, 0.1832, z)) + d * 0.0142, d * 0.0018, UP * 0.0018, V((-d.z, 0, d.x)) * 0.0016, STATUE)
    corps.boite(x - 0.0168, x + 0.0168, 0.1848, 0.188, z - 0.0168, z + 0.0168, CLAIRE)

# ── l'entablement : architraves (péristyle), plafond à caissons, frise, denticules, corniche, cymaise
corps.boite(-XL - 0.002, XL + 0.002, 0.188, 0.2, ZA - 0.002, ZF, CLAIRE, pas=0.03, sauf=('+z',))
corps.boite(-XL + 0.012, XL - 0.012, 0.188, 0.2, ZC - 0.0125, ZP - 0.004, CLAIRE, pas=0.03, dessous=True)
for xe in (XC[0], XC[-1]): corps.boite(xe - 0.0125, xe + 0.0125, 0.188, 0.2, ZF, ZC - 0.0125, CLAIRE, dessous=True)
corps.boite(-XL - 0.002, XL + 0.002, 0.2, 0.218, ZA - 0.002, ZP, CLAIRE, pas=0.02, dessous=True)  # la frise ; dessous : le plafond
zm = (ZF + ZC - 0.0125) / 2
for x in XC[1:-1]: corps.boite(x - 0.004, x + 0.004, 0.194, 0.2, ZF, ZC - 0.0125, CLAIRE, dessous=True)  # les poutres du plafond
corps.boite(XC[0], XC[-1], 0.194, 0.2, zm - 0.004, zm + 0.004, CLAIRE, dessous=True)
for a, b in zip(XC, XC[1:]):  # une rosace au centre de chaque caisson
    for zz in ((ZF + zm - 0.004) / 2, (zm + 0.004 + ZC - 0.0125) / 2):
        corps.tour((a + b) / 2, zz, [(0.004, 0.1995), (0.0045, 0.1985), (0.0025, 0.1975), (0.0, 0.1972)], 8, STATUE, haut=False)
def le_long(x0, z0, x1, z1, pas):
    L = math.hypot(x1 - x0, z1 - z0); n = max(1, int(L / pas))
    return [(x0 + (x1 - x0) * (i + 0.5) / n, z0 + (z1 - z0) * (i + 0.5) / n) for i in range(n)]
X2, A2, P2 = XL + 0.002, ZA - 0.002, ZP
for (x0, z0, x1, z1, nx, nz) in ((-X2, P2, X2, P2, 0, 1), (-X2, A2, X2, A2, 0, -1), (X2, A2, X2, P2, 1, 0), (-X2, A2, -X2, P2, -1, 0)):
    for x, z in le_long(x0, z0, x1, z1, 0.0058):  # les denticules
        corps.pave(V((x + nx * 0.002, 0.2155, z + nz * 0.002)), V((abs(nz), 0, abs(nx))) * 0.00125, UP * 0.0025, V((nx, 0, nz)) * 0.002, CLAIRE)
corps.boite(-XL - 0.008, XL + 0.008, 0.218, 0.224, ZA - 0.008, ZP + 0.006, CLAIRE, dessous=True)
corps.boite(-XL - 0.013, XL + 0.013, 0.224, 0.233, ZA - 0.013, ZP + 0.011, CLAIRE, dessous=True)
corps.boite(-XL - 0.01, XL + 0.01, 0.233, 0.24, ZA - 0.01, ZP + 0.008, CLAIRE, pas=0.03)

# ── la balustrade : dés, balustres tournés, main courante ; les 12 statues (9 muses, 3 déesses) sur les dés du péristyle
BX, BA, BP = XL - 0.004, ZA + 0.002, ZP - 0.004
des = sorted({(x, BP) for x in XC} | {(x, BA) for x in XC} | {(sx * BX, z) for sx in (-1, 1) for z in [BA + (BP - BA) * i / 6 for i in range(7)]})
for x, z in des:
    corps.boite(x - 0.006, x + 0.006, 0.24, 0.262, z - 0.006, z + 0.006, CLAIRE)
    corps.boite(x - 0.0075, x + 0.0075, 0.262, 0.265, z - 0.0075, z + 0.0075, CLAIRE, dessous=True)
BAL = [(0.0021, 0.244), (0.0014, 0.2465), (0.0026, 0.2512), (0.0012, 0.2558), (0.0018, 0.258)]
def travees(pts, cle):
    pts = sorted(pts, key=cle)
    return list(zip(pts, pts[1:]))
cotes = [travees([d for d in des if abs(d[1] - BP) < 1e-6], lambda d: d[0]), travees([d for d in des if abs(d[1] - BA) < 1e-6], lambda d: d[0]),
         travees([d for d in des if abs(d[0] - BX) < 1e-6], lambda d: d[1]), travees([d for d in des if abs(d[0] + BX) < 1e-6], lambda d: d[1])]
for cote in cotes:
    for (xa, za), (xb, zb) in cote:
        u = V((xb - xa, 0, zb - za)); L = u.length; u.normalize(); a, b = V((xa, 0, za)) + u * 0.006, V((xb, 0, zb)) - u * 0.006
        if (b - a).dot(u) <= 0: continue
        m = (a + b) / 2; Lh = (b - a).length / 2; p = V((-u.z, 0, u.x))
        corps.pave(m + UP * 0.242, u * Lh, UP * 0.002, p * 0.0035, CLAIRE)  # la plinthe
        corps.pave(m + UP * 0.26, u * Lh, UP * 0.002, p * 0.0036, CLAIRE)  # la main courante
        for x, z in le_long(a.x, a.z, b.x, b.z, 0.0072): corps.tour(x, z, BAL, 4, CLAIRE, phase=math.pi / 4, haut=False)
rs = random.Random(7)
for k, x in enumerate(XC):  # les statues, tournées vers le carrefour
    z, y = BP, 0.265
    corps.tour(x, z, [(0.0058, y), (0.0054, y + 0.012), (0.0041, y + 0.022), (0.0044, y + 0.025), (0.0037, y + 0.03), (0.0018, y + 0.0325),
                      (0.0012, y + 0.0328), (0.0024, y + 0.0342), (0.0026, y + 0.0365), (0.0018, y + 0.0385), (0.0, y + 0.0395)], 8, STATUE)
    ep = V((x, y + 0.0295, z))
    for sg in (-1, 1):
        leve = sg == (1 if k % 2 else -1)
        d = (V((sg * 0.35, 0.9, 0.35)) if leve else V((sg * 0.25, -0.95, 0.2))).normalized()
        if leve and k % 3 == 0: d = V((sg * 0.15, 0.95, 0.4)).normalized()
        a0 = ep + V((sg * 0.0038, 0, 0)); p = d.cross(V((0, 0, 1))).normalized()
        corps.pave(a0 + d * 0.0055, d * 0.0055, p * 0.0011, d.cross(p).normalized() * 0.0011, STATUE)
        if leve and k % 4 == 1: corps.tour(a0.x + d.x * 0.011, a0.z + d.z * 0.011, [(0.0012, a0.y + d.y * 0.011), (0.0016, a0.y + d.y * 0.011 + 0.003), (0.0, a0.y + d.y * 0.011 + 0.006)], 6, STATUE)  # la flamme
        if not leve and k % 4 == 2: corps.pave(a0 + d * 0.012 + V((0, 0, 0.002)), V((0.0025, 0, 0)), UP * 0.004, V((0, 0, 0.0006)), STATUE)  # la lyre

# ── les toits : le corps en croupe derrière la balustrade, la salle surélevée (oeils-de-boeuf, pilastres), son toit de zinc, le lanternon
def croupe(x0, x1, z0, z1, y0, y1, demi_faitage, c, joints=0.0):
    xm, zm_ = (x0 + x1) / 2, (z0 + z1) / 2; f0, f1 = V((xm - demi_faitage, y1, zm_)), V((xm + demi_faitage, y1, zm_))
    q = [V((x0, y0, z0)), V((x1, y0, z0)), V((x1, y0, z1)), V((x0, y0, z1))]
    corps.poly([q[0], q[1], f1, f0], c, (0, 1, -1)); corps.poly([q[2], q[3], f0, f1], c, (0, 1, 1))
    corps.poly([q[1], q[2], f1], c, (1, 1, 0)); corps.poly([q[3], q[0], f0], c, (-1, 1, 0))
    if not joints: return
    for sz, ze in ((-1, z0), (1, z1)):  # les joints debout, de l'égout au faîtage (ou à l'arêtier)
        for x, _ in le_long(x0, 0, x1, 0, joints):
            s = 1.0 if abs(x - xm) <= demi_faitage else ((x1 - x0) / 2 - abs(x - xm)) / ((x1 - x0) / 2 - demi_faitage)
            a, b = V((x, y0, ze)), V((x, y0 + (y1 - y0) * s, ze + (zm_ - ze) * s))
            n = (b - a).cross(V((1, 0, 0))).normalized(); n = n if n.y > 0 else -n
            corps.pave((a + b) / 2 + n * 0.0008, (b - a) / 2, V((0.0007, 0, 0)), n * 0.0008, lin(0x6c7884))
    corps.pave((f0 + f1) / 2 + UP * 0.001, (f1 - f0) / 2 + V((0.002, 0, 0)), UP * 0.001, V((0, 0, 0.0018)), lin(0x6c7884))  # le faîtage
croupe(-XL + 0.008, XL - 0.008, ZA + 0.008, ZF - 0.004, 0.24, 0.262, 0.2, ZINC)
SX, SA, SF = 0.22, ZA + 0.03, ZF - 0.02
corps.boite(-SX, SX, 0.24, 0.31, SA, SF, PIERRE, pas=0.014, var=0.03, sauf=('+y',))
for x in [-SX + 0.44 * i / 8 for i in range(9)]:
    for z, n in ((SF, V((0, 0, 1))), (SA, V((0, 0, -1)))): pilastre(V((x, 0, z)), V((1, 0, 0)), n, 0.262, 0.31)
for x in [-SX + 0.44 * (i + 0.5) / 8 for i in range(8)]:  # les oeils-de-boeuf
    for z, n in ((SF, V((0, 0, 1))), (SA, V((0, 0, -1)))):
        c = V((x, 0.285, z)) + n * 0.0006; t = V((1, 0, 0))
        vitres.poly([c + t * 0.0075 * math.cos(2 * math.pi * k / 12) + UP * 0.0075 * math.sin(2 * math.pi * k / 12) for k in range(12)], VITRE, n)
        for k in range(12):
            a = 2 * math.pi * (k + 0.5) / 12; d = t * math.cos(a) + UP * math.sin(a)
            corps.pave(c + d * 0.0092 + n * 0.0008, d * 0.0017, (-t * math.sin(a) + UP * math.cos(a)) * 0.0026, n * 0.0008, CLAIRE)
corps.boite(-SX - 0.006, SX + 0.006, 0.31, 0.316, SA - 0.006, SF + 0.006, CLAIRE, dessous=True)
croupe(-SX - 0.006, SX + 0.006, SA - 0.006, SF + 0.006, 0.316, 0.37, 0.1, ZINC, joints=0.012)
zl = (SA + SF) / 2
corps.tour(0, zl, [(0.012, 0.366), (0.012, 0.382), (0.0135, 0.383), (0.0135, 0.385), (0.011, 0.389), (0.006, 0.394), (0.0, 0.3955)], 8, ZINC)
for k in range(8):  # les baies du lanternon
    a = 2 * math.pi * (k + 0.5) / 8; d = V((math.cos(a), 0, math.sin(a))); tg = V((-d.z, 0, d.x)); c = V((0, 0, zl)) + d * 0.0113
    vitres.poly([c + tg * 0.0028 + UP * 0.37, c - tg * 0.0028 + UP * 0.37, c - tg * 0.0028 + UP * 0.379, c + tg * 0.0028 + UP * 0.379], VITRE, d)
corps.tour(0, zl, [(0.0014, 0.3955), (0.0014, 0.401), (0.0022, 0.4025), (0.0, 0.405)], 6, lin(0xc9a848))  # l'épi doré

# ── les candélabres du parvis
for x in (-0.28, -0.12, 0.12, 0.28):
    z = ZP + 0.1
    corps.tour(x, z, [(0.004, 0.012), (0.004, 0.016), (0.0022, 0.018), (0.0012, 0.021), (0.0011, 0.05), (0.0019, 0.052), (0.0, 0.0535)], 6, BRONZE, bas=False)
    corps.pave(V((x, 0.0495, z)), V((0.0065, 0, 0)), UP * 0.0006, V((0, 0, 0.0006)), BRONZE)
    for dx in (-0.0065, 0.0, 0.0065):
        y = 0.0535 if dx == 0 else 0.0501
        vitres.poly([(x + dx - 0.0018, y + 0.0055, z - 0.0018), (x + dx + 0.0018, y + 0.0055, z - 0.0018), (x + dx + 0.0018, y + 0.0055, z + 0.0018), (x + dx - 0.0018, y + 0.0055, z + 0.0018)], VITRE, (0, 1, 0))
        for (ax, az) in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            c = V((x + dx + ax * 0.0018, y + 0.00275, z + az * 0.0018)); tg = V((az, 0, ax)) * 0.0018
            vitres.poly([c - tg - UP * 0.00275, c + tg - UP * 0.00275, c + tg + UP * 0.00275, c - tg + UP * 0.00275], VITRE, (ax, 0, az))

# ── dans Blender : la scène « Monument », la cuisson de l'occlusion dans les couleurs, l'export
def objet(nom, M, scn):
    me = bpy.data.meshes.new(nom); me.from_pydata([(p.x, -p.z, p.y) for p in M.v], [], M.f)
    at = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    cols = []
    for lp in me.loops: cols += [*M.c[lp.vertex_index], 1.0]
    at.data.foreach_set('color', cols); me.color_attributes.active_color = at; me.color_attributes.render_color_index = 0
    o = bpy.data.objects.new(nom, me); scn.collection.objects.link(o); return o

ancienne = bpy.context.window.scene
if 'Monument' in bpy.data.scenes: bpy.data.scenes.remove(bpy.data.scenes['Monument'])
scn = bpy.data.scenes.new('Monument'); bpy.context.window.scene = scn
scn.render.engine = 'CYCLES'; scn.cycles.device = 'GPU'; scn.cycles.samples = 256
scn.world = bpy.data.worlds.new('Monument_ciel'); scn.world.light_settings.distance = 0.045  # (l'occlusion à l'échelle du lieu : ~6 m)
mat = bpy.data.materials.new('Monument_cuisson')
oc, ov, os_ = objet('corps', corps, scn), objet('vitres', vitres, scn), objet('sol', sol, scn)
for o in (oc, ov, os_): o.data.materials.append(mat)
bpy.ops.object.select_all(action='DESELECT'); oc.select_set(True); bpy.context.view_layer.objects.active = oc
ao = oc.data.color_attributes.new('AO', 'FLOAT_COLOR', 'CORNER'); oc.data.color_attributes.active_color = ao
bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
import numpy as np
n = len(oc.data.loops); A, C = np.empty(n * 4, np.float32), np.empty(n * 4, np.float32)
ao.data.foreach_get('color', A); col = oc.data.color_attributes['Col']; col.data.foreach_get('color', C)
A, C = A.reshape(-1, 4), C.reshape(-1, 4); f = 0.4 + 0.6 * np.clip(A[:, 0], 0, 1)
C[:, :3] *= f[:, None]; col.data.foreach_set('color', C.ravel())
oc.data.color_attributes.remove(oc.data.color_attributes['AO']); oc.data.color_attributes.active_color = oc.data.color_attributes['Col']
for o in (oc, ov): o.data.materials.clear()
bpy.ops.object.select_all(action='DESELECT'); oc.select_set(True); ov.select_set(True)
import os; os.makedirs(os.path.dirname(SORTIE), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=SORTIE, export_format='GLB', use_selection=True, export_vertex_color='ACTIVE', export_normals=True,
                          export_materials='NONE', export_texcoords=False, export_yup=True, export_apply=False)
bpy.data.libraries.write(BLEND, {scn, oc, ov, os_}, fake_user=True)
result = {'triangles': {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in (oc, ov)}, 'octets_glb': os.path.getsize(SORTIE),
          'ao_moyenne': float(A[:, 0].mean())}
bpy.context.window.scene = ancienne
