# Importe dans Blender la scène exportée du moteur (scene_jeu/scene.json + scene.bin, voir exporter_scene.mjs) :
# les mêmes maillages, couleurs de sommet, normales et instances que le jeu ; un objet par matériau du moteur.
# Les matériaux refont les effets que le moteur ajoute à ses matériaux (patchSurface, shared.js) : textures procédurales (tableau de
# textures exporté : tex_*.rgba), sols, motifs des bâtiments et des routes, feuillage peint, ombre des nuages, liseré, brouillard.
import bpy, json, math, importlib.util
import numpy as np

MAQ = '/Users/pilou/Desktop/IA/web_game/web_cites/maquette_blender/'
TEX = MAQ + 'scene_jeu/'  # (les textures du moteur, les mêmes pour toutes les scènes)
DIR = MAQ + globals().get('SCENE', 'scene_jeu') + '/'  # (SCENE : le dossier de l'export, scene_jeu par défaut ; scene_vitrine : la vitrine des quartiers)
spec = importlib.util.spec_from_file_location('noeuds', MAQ + 'noeuds.py'); nd = importlib.util.module_from_spec(spec); spec.loader.exec_module(nd)
man = json.load(open(DIR + 'scene.json'))
blob = np.fromfile(DIR + 'scene.bin', dtype=np.uint8)
def tab(off, n, dt): return np.frombuffer(blob, dtype=dt, count=n, offset=off)
def lin(c): return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
def lin1(h): return tuple(float(lin(np.array(int(h[i:i + 2], 16) / 255))) for i in (1, 3, 5))

# ── les textures procédurales du jeu (Textures.js) : texel RG normale, B = facteur de couleur − 0,4, A = rugosité / 1,6
TEXN = ['brique', 'crepi', 'tuile', 'tole', 'beton', 'vitre', 'asphalte', 'herbe', 'terre', 'sable', 'roche']
TXP = np.array([1, 1.5, 1, 1, 1.536, 1, 2, 4, 3, 4, 3], np.float64)
MOY = [0.6481, 0.5669, 0.5094, 0.5384, 0.568, 0.6201, 0.5181, 0.4402, 0.5126, 0.5826, 0.5266]  # (moyenne de B, relevée dans le jeu)
COUCHES = {'bati': [5, 7, 6, 4, 3, 2, 0, 1], 'route': [6, 4], 'soil': [7, 9, 8, 10]}
def image_tex(i):
    nom = 'jeu_tex_' + TEXN[i]; im = bpy.data.images.get(nom)
    if im: return im
    im = bpy.data.images.new(nom, 1024, 1024, alpha=True, float_buffer=False); im.colorspace_settings.name = 'Non-Color'
    im.pixels.foreach_set((np.fromfile(TEX + 'tex_' + TEXN[i] + '.rgba', np.uint8).astype(np.float32) / 255).ravel()); im.pack(); return im

def choix(genre, c0, n, so):
    """TEX_CHOIX (Textures.js) en numpy, par coin : couche, force, échelle."""
    k = len(c0); Lc, K, S = np.full(k, -1.0), np.zeros(k), np.ones(k)
    r, g, b = c0[:, 0], c0[:, 1], c0[:, 2]
    mx, mn = c0.max(1), c0.min(1); st = (mx - mn) / np.maximum(mx, 1e-3); lu = c0 @ np.array([0.3, 0.59, 0.11])
    def pose(m, l, kk, s=1.0):
        m = m & (Lc < 0) & ~fait[0]; Lc[m] = l; K[m] = kk; S[m] = s; fait[0] |= m
    fait = [np.zeros(k, bool)]
    if genre == 'bati':
        pose((b > g * 5) & (b > r * 5), 5, 1)
        haut = n[:, 1] > 0.95
        pose(haut & (g > r * 1.15) & (g > b * 1.15), 7, 0.8); pose(haut & (lu < 0.3) & (st < 0.3), 6, 0.8); pose(haut, 4, 0.8)
        pente = n[:, 1] > 0.3
        pose(pente & (st < 0.12), 3, 1); pose(pente, 2, 1)
        fac = n[:, 1] > -0.3
        pose(fac & (b > r * 1.15) & (b >= g * 0.95) & (lu > 0.2), 5, 1)
        pose(fac & (st > 0.35) & (r > g * 1.3) & (g >= b) & (lu < 0.4), 0, 1)
        sombre = fac & (st < 0.12) & (lu < 0.5)
        pose(sombre & (b > r * 1.04), 3, 0.8); pose(sombre, 4, 0.8, 2.0); pose(fac, 1, 0.8)
        pose(np.ones(k, bool), 4, 0.5, 2.0)
    elif genre == 'route':
        pose((n[:, 1] > 0.8) & (lu < 0.3) & (st < 0.3), 6, 1); pose(np.ones(k, bool), 4, 0.6)
    else:
        s = np.floor(so + 0.5)
        pose(s == 1, 7, 1); pose(s == 2, 9, 1); pose(s == 3, 8, 1); pose((s == 4) | (s == 7), 10, 1); pose(s == 5, 9, 0.3)
        pose(s == 6, 8, 0.7); pose(s == 8, 9, 0.6); pose(lu > 0.6, 10, 0.2); pose(np.ones(k, bool), 10, 0.8)
    return Lc, K, S

def uv_facette(P, n, Lc, S):
    """Chaque facette projetée sur son plan (texGLSL) : axe horizontal le long de la facette, axe montant dans sa pente."""
    plat = np.abs(n[:, 1]) > 0.99
    tt = np.stack([-n[:, 2], np.zeros(len(n)), n[:, 0]], 1); tt /= np.linalg.norm(tt, axis=1, keepdims=True) + 1e-9
    tt[plat] = (1, 0, 0)
    tb = np.cross(tt, n)
    Pk = TXP[np.maximum(Lc, 0).astype(int)] * S
    uv = np.stack([(P * tt).sum(1), (P * tb).sum(1)], 1) / Pk[:, None]
    uv[Lc < 0] = 0
    return uv

col = bpy.data.collections.get('Jeu') or bpy.data.collections.new('Jeu')
if col.name not in bpy.context.scene.collection.children: bpy.context.scene.collection.children.link(col)
for o in list(col.objects): bpy.data.objects.remove(o, do_unlink=True)
for d in (bpy.data.meshes, bpy.data.materials):  # (un nouvel import remplace le précédent)
    for x in [x for x in d if x.name.startswith('jeu_') and not x.users]: d.remove(x)

groupes = {}
for it in man['items']: groupes.setdefault((it['mat']['uuid'], it.get('ombre', True)), []).append(it)  # (même matériau, même ombre portée)

# ── le soleil, le brouillard et le reste de l'ambiance du jeu à 11 h (relevés dans le moteur)
SOLEIL = np.array([-0.217, 0.642, 0.736]); SOLEIL /= np.linalg.norm(SOLEIL)
BROUILLARD = lin1('#afcff1')  # (la brume des terres basses, uHFog et uHFogTop, change d'une vue à l'autre : propriétés hfog et hfog_haut de la scène, posées par rendre.py)
import os
AMB = json.load(open(DIR + 'ambiance.json')) if os.path.exists(DIR + 'ambiance.json') else {}  # (l'instant de l'export : uTime, nuages)
TEMPS, NUAGES, OMBRE_NUAGES = AMB.get('temps', 915.288), tuple(AMB.get('nuages', (-7.184, 14.353))), AMB.get('ombreNuages', 0.21)

def options(cle):
    p = (cle or '').split('-')
    if len(p) < 8: return None
    return {'neige': p[1] == 'true', 'sway': float(p[2]), 'soil': p[4] == 'true', 'feuillage': p[5] == 'true', 'liseré': p[6] == 'true',
            'tex': p[7], 'tx': len(p) > 8 and p[8] == 'tx'}

def brouillard(b, surface, wp, couche=1.0):
    """fog_fragment + atmosGLSL : le brouillard du jeu (de 0,77 à 2,84 fois la distance de la caméra, + 30) et la brume des terres basses, sur les seuls rayons de caméra."""
    f = b.ss(b.scene('fog_pres'), b.scene('fog_loin'), b.camera('View Z Depth'))  # (bornes posées par rendre.py selon la vue)
    hf = b.clamp((1.0 - b.ss(-0.15, b.scene('hfog_haut'), wp.y)) * b.scene('hfog') * (0.3 + 1.1 * b.ss(0.3, 0.75, b.vnoise(b.v3(wp.x, wp.z) * 0.09 + (TEMPS * 0.02, TEMPS * 0.013, 0.0)))) * couche, 0.0, 0.9)
    k = (1.0 - (1.0 - f) * (1.0 - hf)) * b.chemin('Is Camera Ray')
    em = b.node('ShaderNodeEmission'); em.inputs['Color'].default_value = (*BROUILLARD, 1)
    m = b.node('ShaderNodeMixShader'); b.put(m.inputs[0], k); b.L.new(surface, m.inputs[1]); b.L.new(em.outputs[0], m.inputs[2])
    return m.outputs[0]

def eclairage_du_jeu(b, dc, n):
    """L'éclairage diffus du moteur calculé tel quel (soleil sur la normale du modèle, ciel cuit en PMREM ×0,6, hémisphère ×0,48) : pour les
    herbes à double face, éclairées par le moteur comme le sol (normales vers le haut), ce que Cycles ne fait pas sur l'envers d'une face."""
    L = (float(SOLEIL[0]), float(-SOLEIL[2]), float(SOLEIL[1]))
    hor, zen, gnd, sunc = np.array(lin1('#afd0f3')), np.array(lin1('#4e8fe9')), np.array(lin1('#848a70')), np.array(lin1('#ffeecb'))
    ciel = (0.3 * hor + 0.7 * zen) * 0.6 + np.array(lin1('#c8c9ff')) * (1.926 * 0.25 / math.pi)
    sol = (0.24 * hor + 0.7 * gnd) * 0.6 + np.array(lin1('#b2aaa2')) * (1.926 * 0.25 / math.pi)
    k = b.mix(tuple(sol), tuple(ciel), n.z * 0.5 + 0.5) + b.op('*', tuple(sunc * (3.45 / math.pi)), b.max(b.dot(n, L), 0.0))
    return dc * k

def materiau(m, nom, eau, ombre=True):
    mat = bpy.data.materials.new(nom); mat.use_nodes = True; nt = mat.node_tree; nt.nodes.clear()
    mat.pass_index = 1 if eau or (options(m.get('cle')) or {}).get('feuillage') else 0  # (la passe des arêtes ignore le feuillage et l'eau, comme le jeu)
    b = nd.Nd(nt); out = b.node('ShaderNodeOutputMaterial'); pr = b.node('ShaderNodeBsdfPrincipled')
    o = options(m.get('cle'))
    pos, nrm = b.geo('Position'), b.geo('Normal')
    wp = b.v3(pos.x, pos.z, -pos.y); wn = b.v3(nrm.x, nrm.z, -nrm.y); q = b.v3(pos.x, -pos.y)  # (repère du moteur : y en haut ; q = vWP.xz)
    dc = b.op('*', tuple(m['couleur']), b.attr('col', 'Color')) if m['vc'] else tuple(m['couleur'])
    rugo = 0.08 if eau else m['rugosite']; normale = None; relief = None
    if m['type'] == 'MeshBasicMaterial':  # (sans éclairage dans le jeu : vitres, néons) une couleur propre, et le reflet du ciel en plus
        b.put(pr.inputs['Base Color'], b.op('*', dc, 0.25)); b.put(pr.inputs['Emission Color'], dc); pr.inputs['Emission Strength'].default_value = 0.8
        pr.inputs['Roughness'].default_value = 0.05; pr.inputs['IOR'].default_value = 1.52; pr.inputs['Specular IOR Level'].default_value = 1.0  # (détail Blender : des vitres qui reflètent le ciel et les façades voisines)
        b.L.new(brouillard(b, pr.outputs[0], wp, 0.0), out.inputs['Surface']); return mat  # (le jeu ne met que le brouillard de distance sur les vitres : pas de brume basse)
    if o and o['tx']:  # texGLSL : la texture de la matière choisie (attributs txl, txk ; coordonnées tx), couleur ramenée à sa moyenne
        couches = COUCHES['soil' if o['soil'] else o['tex']]
        txl, txk = b.attr('txl'), b.attr('txk')
        V, moy = (0.5, 0.5, 0.6), 0.0; A = 0.625
        uvn = b.node('ShaderNodeUVMap', uv_map='tx')
        for i in couches:
            t = b.node('ShaderNodeTexImage', image=image_tex(i), interpolation='Linear', extension='REPEAT'); b.L.new(uvn.outputs[0], t.inputs[0])
            msk = b.math('COMPARE', txl, float(i), 0.1)
            V = b.mix(V, nd.X(b, t.outputs['Color'], 'v'), msk); A = b.mix(A, nd.X(b, t.outputs['Alpha'], 'f'), msk); moy = moy + msk * MOY[i]
        dc = dc * b.mix(1.0, (0.4 + V.z) / (0.4 + moy), txk)
        nt2 = b.v3(V.x * 2.0 - 1.0, V.y * 2.0 - 1.0) * txk
        nz = b.sqrt(b.max(1.0 - b.dot(nt2, nt2), 0.0))
        nm = b.node('ShaderNodeNormalMap', space='TANGENT', uv_map='tx'); b.put(nm.inputs['Color'], b.v3(nt2.x * 0.5 + 0.5, nt2.y * 0.5 + 0.5, nz * 0.5 + 0.5))
        normale = nd.X(b, nm.outputs[0], 'v')
        rugo = b.op('*', rugo, b.mix(1.0, A * 1.6, txk))
    if o and o['tex'] == 'bati':  # TEX_BATI (les motifs plus fins qu'un pixel des vues du jeu ne sont pas repris : le moteur les efface aussi)
        ly = b.attr('ly'); upT = b.ss(0.8, 0.95, wn.y); sideT = 1.0 - b.ss(0.25, 0.55, b.abs(wn.y))
        mx = b.max(dc.x, b.max(dc.y, dc.z)); sat = (mx - b.min(dc.x, b.min(dc.y, dc.z))) / b.max(mx, 1e-3)
        dc = dc * (0.95 + 0.1 * b.h21(b.floor(q * 9.0 + (0.5, 0.5, 0)) + b.floor(ly * 12.0)))
        sol = b.gt(upT, 0.5) * b.lt(ly, 0.045) * b.lt(sat, 0.22); toit = b.gt(upT, 0.5) * (1.0 - sol); fa = b.gt(sideT, 0.5) * (1.0 - b.gt(upT, 0.5))
        qd = q * (1 / 0.016); qd = qd + b.v3(0.5 * b.step(1.0, b.math('MODULO', b.floor(qd.y), 2.0)), 0.0)  # (les dalles décalées d'un rang sur l'autre)
        fd = b.abs(b.v3(b.fract(qd.x), b.fract(qd.y)) - (0.5, 0.5, 0.0)); joint = b.ss(0.44, 0.49, b.max(fd.x, fd.y))
        dsol = dc * ((0.95 + 0.08 * b.h21(b.floor(qd))) * (1.0 - 0.12 * joint))
        dsol = dsol * (0.9 + 0.17 * (b.vnoise(q * 3.0) * 0.6 + b.vnoise(q * 11.0) * 0.4))
        dsol = b.mix(dsol, dsol * (0.92, 0.95, 0.85), b.ss(0.6, 0.8, b.vnoise(q * 1.7 + (4, 4, 0))) * 0.5)
        gravier = b.vnoise(q * 260.0) * 0.5 + b.vnoise(q * 90.0) * 0.5
        dtoit = dc * (0.9 + 0.16 * gravier) * (0.94 + 0.1 * b.vnoise(q * 18.0))
        hz = b.normalize(b.v3(-wn.z, wn.x)); uu = b.dot(q, hz)
        crepi = b.vnoise(b.v3(uu, wp.y) * 320.0) * 0.5 + b.vnoise(b.v3(uu, wp.y) * 120.0) * 0.5
        dfa = dc * (0.94 + 0.09 * crepi) * (1.0 - 0.1 * b.vnoise(b.v3(uu * 70.0, wp.y * 6.0)) * b.ss(0.35, 0.8, b.vnoise(b.v3(uu * 9.0, 3.0))))
        relief = joint * -1.0 * sol + gravier * toit + crepi * fa  # (le relief des joints, du gravier et du crépi : un léger bump)
        dfa = dfa * (1.0 - 0.18 * (1.0 - b.ss(0.0, 0.05, ly - 0.03)))
        dc = b.mix(b.mix(b.mix(dc, dsol, sol), dtoit, toit), dfa, fa)
    if o and o['tex'] == 'route':  # TEX_ROUTE
        bit = b.gt(wn.y, 0.8) * b.lt(b.dot(dc, (0.3, 0.59, 0.11)), 0.12)
        grain = b.vnoise(q * 220.0) * 0.5 + b.vnoise(q * 70.0) * 0.5
        dr = dc * (0.86 + 0.26 * grain) * (0.9 + 0.2 * b.vnoise(q * 4.0)); dr = b.mix(dr, dr * 0.8, b.ss(0.65, 0.8, b.vnoise(q * 9.0 + (2, 2, 0))) * 0.6)
        relief = grain * bit
        dc = b.mix(dc, dr, bit)
    if o and o['soil']:  # SOIL_GLSL : herbe, sable, terre craquelée, roche, boue, fond de lagon
        so = b.attr('soil'); upD = b.ss(0.6, 0.9, wn.y)
        def est(k): return b.math('COMPARE', so, float(k), 0.5)
        n = b.vnoise(q * 2.3) * 0.55 + b.vnoise(q * 7.0) * 0.25 + b.vnoise(q * 26.0) * 0.2
        h = dc * b.mix(1.0, 0.8 + 0.4 * n, upD)
        h = b.mix(h, (0.36, 0.27, 0.16), b.ss(0.74, 0.82, b.vnoise(q * 1.1 + (7, 7, 0))) * 0.4 * upD)
        fl = b.ss(0.86, 0.9, b.vnoise(q * 34.0)) * b.ss(0.5, 0.7, b.vnoise(q * 0.8 + (21, 21, 0))) * upD
        h = b.mix(h, b.mix((1.0, 0.98, 0.9), (1.0, 0.85, 0.3), b.step(0.5, b.h21(b.floor(q * 34.0)))), fl * 0.5)
        mm = b.vnoise(q * 0.35) * 0.6 + b.vnoise(q * 1.3) * 0.4
        h = b.mix(h * (0.8, 0.93, 0.86), h * (1.06, 1.0, 0.74), b.ss(0.3, 0.72, mm))
        rr = b.sin((q.x * 0.8 + q.y * 0.6) * 9.0 + b.vnoise(q * 1.5) * 5.0) * 0.5 + 0.5
        sa = dc * b.mix(1.0, 0.88 + 0.16 * rr + 0.06 * b.vnoise(q * 22.0), upD)
        vo = b.node('ShaderNodeTexVoronoi', voronoi_dimensions='2D', feature='DISTANCE_TO_EDGE'); b.put(vo.inputs['Vector'], q); vo.inputs['Scale'].default_value = 3.2
        crack = 1.0 - b.ss(0.03, 0.09, nd.X(b, vo.outputs['Distance'], 'f') * 2.0)
        te = dc * b.mix(1.0, (0.86 + 0.18 * b.vnoise(q * 5.0)) * (1.0 - crack * 0.35), upD)
        ro = dc * (0.78 + 0.36 * (b.vnoise(q * 9.0) * 0.7 + b.vnoise(q * 31.0) * 0.3))
        bo = dc * (0.82 + 0.3 * (b.vnoise(q * 4.0) * 0.6 + b.vnoise(q * 17.0) * 0.4))
        vl = dc * (0.75 + 0.35 * (b.vnoise(q * 5.0) * 0.6 + b.vnoise(q * 21.0) * 0.4))
        ml = b.ss(0.5, 0.68, b.vnoise(q * 0.9 + (3, 3, 0)) * 0.65 + b.vnoise(q * 3.1) * 0.35)
        la = b.mix(dc * (0.92 + 0.14 * b.vnoise(q * 14.0)), (0.16, 0.34, 0.42), ml * 0.6 * upD)
        la = b.mix(la, (0.85, 0.42, 0.4), b.ss(0.74, 0.8, b.vnoise(q * 5.5 + (11, 11, 0))) * ml * 0.7 * upD)
        for k, v in ((1, h), (2, sa), (3, te), (4, ro), (6, bo), (7, vl), (8, la)): dc = b.mix(dc, v, est(k))
    if o and o['feuillage']:  # feuillage peint : mouchetures, reflets jaunes côté soleil, ombre bleutée de l'autre
        spk = b.vnoise(q * 16.0 + wp.y * 11.0) * 0.6 + b.vnoise(q * 41.0 - wp.y * 23.0) * 0.4
        dc = dc * (0.82 + 0.36 * spk)
        sunF = b.dot(wn, tuple(SOLEIL)) * 0.5 + 0.5
        dc = b.mix(dc, dc * (1.32, 1.26, 0.7) + (0.04, 0.035, 0.0), b.ss(0.5, 0.95, sunF) * (0.45 + 0.4 * spk))
        dc = dc * b.mix((0.6, 0.76, 0.84), (1.0, 1.0, 1.0), b.ss(0.15, 0.6, sunF))
    if o and not o['feuillage'] and not eau:  # arêtes (EdgeShader de PostFX.js) : saillantes éclaircies, rentrantes assombries, sur ~2 pixels
        px = b.camera('View Z Depth') * (2 * math.tan(math.radians(15)) / 720)
        bv = b.node('ShaderNodeBevel', samples=8); b.put(bv.inputs['Radius'], b.min(px * 2.0, 0.03))
        ar = b.clamp((1.0 - b.dot(nd.X(b, bv.outputs['Normal'], 'v'), nrm)) * 4.0)
        ao = b.node('ShaderNodeAmbientOcclusion', samples=8, only_local=True); b.put(ao.inputs['Distance'], b.min(px * 4.0, 0.06))
        aoc = nd.X(b, ao.outputs['AO'], 'f')
        loin = 1.0 - b.ss(b.scene('foc') * 1.1, b.scene('foc') * 2.2, b.camera('View Z Depth'))
        hi = ar * b.ss(0.8, 0.97, aoc) * 0.55 * loin; lo = b.clamp((1.0 - aoc) * 1.5) * 0.45 * loin
        dc = (dc * (1.0 + hi * b.scene('aretes_shader')) + hi * 0.05 * b.scene('aretes_shader')) * (1.0 - lo * b.scene('aretes_shader'))  # (0 : la passe des arêtes de finition.py les fait)
    if o:
        dc = dc * (1.0 - b.cloud(q, NUAGES, OMBRE_NUAGES) * 0.42)  # ombre des nuages
        if o['soil'] or o['tex']: rugo = b.op('*', rugo, 0.9 + 0.2 * b.vnoise(q * 40.0))
    if o and o['feuillage'] and m.get('side') == 2 and not ombre:
        em = b.node('ShaderNodeEmission'); b.put(em.inputs['Color'], eclairage_du_jeu(b, dc, nrm * (1.0 - 2.0 * b.geo('Backfacing'))))
        b.L.new(brouillard(b, em.outputs[0], wp), out.inputs['Surface']); return mat
    b.put(pr.inputs['Base Color'], dc); b.put(pr.inputs['Roughness'], rugo); pr.inputs['Metallic'].default_value = m['metal']
    if relief is not None:  # (détail Blender : le relief fin des motifs, sur la normale de la texture s'il y en a une)
        bp = b.node('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.35; bp.inputs['Distance'].default_value = 0.0015
        b.put(bp.inputs['Height'], relief)
        if normale is not None: b.put(bp.inputs['Normal'], normale)
        normale = nd.X(b, bp.outputs['Normal'], 'v')
    if normale is not None: b.put(pr.inputs['Normal'], normale)
    elif o and o['feuillage'] and m.get('side') == 2:  # (double face : le moteur éclaire les deux faces avec la même normale, celle du modèle)
        b.put(pr.inputs['Normal'], nrm * (1.0 - 2.0 * b.geo('Backfacing')))
    if any(m['emissif']) and m['emissifK']:
        pr.inputs['Emission Color'].default_value = (*m['emissif'], 1); pr.inputs['Emission Strength'].default_value = m['emissifK']
    elif o and o['liseré']:  # liseré : les bords tournés vers la caméra s'éclairent un peu
        lw = b.node('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value = 0.5
        b.put(pr.inputs['Emission Color'], dc * b.pow(nd.X(b, lw.outputs['Facing'], 'f'), 3.0) * 0.22); pr.inputs['Emission Strength'].default_value = 1
    if eau:  # rivières : l'eau du jeu, turquoise et un peu transparente
        b.put(pr.inputs['Emission Color'], dc); pr.inputs['Emission Strength'].default_value = 0.32; pr.inputs['IOR'].default_value = 1.333
    s = pr.outputs[0]
    if nom.startswith('jeu_vegetation') and m.get('side') == 0:  # (une seule face dans le moteur : l'envers ne se voit pas)
        tr = b.node('ShaderNodeBsdfTransparent'); sm = b.node('ShaderNodeMixShader')
        b.put(sm.inputs[0], b.geo('Backfacing') * b.chemin('Is Camera Ray')); b.L.new(s, sm.inputs[1]); b.L.new(tr.outputs[0], sm.inputs[2]); s = sm.outputs[0]
    b.L.new(brouillard(b, s, wp), out.inputs['Surface'])
    return mat

bilan = []
for k, (uuid, its) in enumerate(groupes.items()):
    m0 = its[0]['mat']; o = options(m0.get('cle'))
    P, Nn, C, LY, SO = [], [], [], [], []
    for it in its:
        n = it['n']
        p = tab(it['pos'], n * 3, np.float32).reshape(n, 3).astype(np.float64)
        nr = tab(it['nrm'], n * 3, np.int8).reshape(n, 3) / 127.0 if 'nrm' in it else np.zeros((n, 3))
        c = lin(tab(it['col'], n * 3, np.uint8).reshape(n, 3) / 255.0) if 'col' in it else np.ones((n, 3))
        so = tab(it['soil'], n, np.uint8).astype(np.float64) if 'soil' in it else np.zeros(n)
        ly = p[:, 1].copy()  # (hauteur dans le repère du modèle : vLY de TEX_BATI)
        if it['inst']:
            k_ = it['inst']; M = tab(it['mats'], k_ * 16, np.float32).reshape(k_, 4, 4).transpose(0, 2, 1).astype(np.float64)  # (colonnes -> lignes)
            p = np.einsum('kij,nj->kni', M[:, :3, :3], p) + M[:, None, :3, 3]
            nr = np.einsum('kij,nj->kni', M[:, :3, :3], nr); nr /= np.linalg.norm(nr, axis=2, keepdims=True) + 1e-9
            ic = tab(it['icol'], k_ * 3, np.float32).reshape(k_, 1, 3) if 'icol' in it else np.ones((k_, 1, 3))
            c = c[None] * ic
            p, c, nr = p.reshape(-1, 3), c.reshape(-1, 3), nr.reshape(-1, 3); ly, so = np.tile(ly, k_), np.tile(so, k_)
        P.append(p); C.append(c); Nn.append(nr); LY.append(ly); SO.append(so)
    P3 = np.concatenate(P); C = np.concatenate(C); N3 = np.concatenate(Nn); LY = np.concatenate(LY); SO = np.concatenate(SO)
    P = np.stack([P3[:, 0], -P3[:, 2], P3[:, 1]], 1); Nn = np.stack([N3[:, 0], -N3[:, 2], N3[:, 1]], 1)  # repère du moteur -> Blender
    # soudure des sommets (la soupe de triangles du moteur) : même position -> même sommet
    qq = np.round(P * 2000).astype(np.int64) + (1 << 20)
    cle = (qq[:, 0] << 42) | (qq[:, 1] << 21) | qq[:, 2]
    uniq, premier, inv = np.unique(cle, return_index=True, return_inverse=True)
    V = P[premier]; tri = inv.reshape(-1, 3)
    ok = (tri[:, 0] != tri[:, 1]) & (tri[:, 1] != tri[:, 2]) & (tri[:, 0] != tri[:, 2])  # (sans les triangles réduits à un trait : Blender les refuse)
    tri = tri[ok]; coin = np.repeat(ok, 3); inv = tri.ravel(); nt = len(tri)
    C, Nn, N3, P3, LY, SO = C[coin], Nn[coin], N3[coin], P3[coin], LY[coin], SO[coin]
    me = bpy.data.meshes.new('jeu_%02d' % k)
    me.vertices.add(len(V)); me.vertices.foreach_set('co', V.astype(np.float32).ravel())
    me.loops.add(nt * 3); me.loops.foreach_set('vertex_index', inv.astype(np.int32).ravel())
    me.polygons.add(nt); me.polygons.foreach_set('loop_start', np.arange(0, nt * 3, 3, dtype=np.int32))
    me.update(calc_edges=True)
    def attr(nom, v):
        a = me.attributes.new(nom, 'FLOAT', 'CORNER'); a.data.foreach_set('value', v.astype(np.float32))
    a = me.color_attributes.new('col', 'BYTE_COLOR', 'CORNER'); a.data.foreach_set('color', np.c_[C, np.ones(len(C))].astype(np.float32).ravel())
    if o and o['tx']:
        Lc, K, S = choix('soil' if o['soil'] else o['tex'], C * np.array(m0['couleur']), N3, SO)
        attr('txl', Lc); attr('txk', K)
        uv = me.uv_layers.new(name='tx'); uv.data.foreach_set('uv', uv_facette(P3, N3, Lc, S).astype(np.float32).ravel())
    if o and o['tex'] == 'bati': attr('ly', LY)
    if o and o['soil']: attr('soil', SO)
    if np.any(Nn): me.normals_split_custom_set(Nn.astype(np.float32))
    nom = (its[0]['nom'].split('/')[0] or 'divers') + '_%02d' % k
    eau = nom.startswith('rivieres') and not m0['vc']
    me.materials.append(materiau(m0, 'jeu_' + nom, eau, its[0].get('ombre', True)))
    ob = bpy.data.objects.new(nom, me); col.objects.link(ob); ob.visible_shadow = its[0].get('ombre', True)
    if nom.startswith('vegetation') and not ob.visible_shadow: ob.visible_diffuse = False  # (les herbes ne se cachent pas le ciel entre elles, comme dans le jeu)
    bilan.append((nom, len(V), nt))
# le biais des ombres du jeu (Ambiance.js : normalBias 0,02) : sa carte d'ombres ne voit pas ce qui dépasse de moins de 0,02 la surface
# éclairée (rebords et édicules des toits, panneaux, petits objets). Cycles les ombre exactement, en gris-bleu (ciel seul). Ici, tout
# obstacle à moins de 0,02 / sin(hauteur du soleil) le long du rayon d'ombre devient transparent pour ce rayon.
BIAIS_OMBRE = 0.02 / SOLEIL[1]
for mat in {ob.active_material for ob in col.objects if ob.active_material}:
    nt = mat.node_tree; out = [x for x in nt.nodes if x.type == 'OUTPUT_MATERIAL'][0]
    if not out.inputs['Surface'].is_linked or nt.nodes.get('biais_ombre'): continue
    src = out.inputs['Surface'].links[0].from_socket
    lp = nt.nodes.new('ShaderNodeLightPath'); lt = nt.nodes.new('ShaderNodeMath'); lt.operation = 'LESS_THAN'; lt.inputs[1].default_value = BIAIS_OMBRE
    mu = nt.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; tr = nt.nodes.new('ShaderNodeBsdfTransparent'); ms = nt.nodes.new('ShaderNodeMixShader'); ms.name = 'biais_ombre'
    nt.links.new(lp.outputs['Ray Length'], lt.inputs[0]); nt.links.new(lt.outputs[0], mu.inputs[0]); nt.links.new(lp.outputs['Is Shadow Ray'], mu.inputs[1])
    nt.links.new(mu.outputs[0], ms.inputs[0]); nt.links.new(src, ms.inputs[1]); nt.links.new(tr.outputs[0], ms.inputs[2]); nt.links.new(ms.outputs[0], out.inputs['Surface'])
result = {'objets': len(bilan), 'triangles': int(sum(b[2] for b in bilan)), 'sommets': int(sum(b[1] for b in bilan)), 'gros': sorted(bilan, key=lambda b: -b[2])[:8]}
