# Partie 2 : les fleuves (rubans), la végétation (feuillus, conifères, palmiers), les vignobles du Bordelais et les villes des autres îles.
exec(open('/Users/pilou/Desktop/IA/web_game/web_cites/maquette_blender/maquette_commun.py').read())
rng = random.Random(11)

# ── Les fleuves : un ruban lissé qui suit la suite des cases, de l'amont à la mer
cf = vider_collection('Fleuves')
V, T = [], []
troncons = []
GARONNE = pos(CELLS[(-28, 18)]).xy
for ch in A['chaines']:  # (les tronçons sur la terre : le tracé part du large et finit dans l'estuaire)
    pts = []
    for q, r in ch:
        c = CELLS[(q, r)]
        if c[4] < 0:
            if len(pts) > 1: troncons.append(pts)
            pts = []; continue
        pts.append(Vector((c[2], -c[3], c[4] + 0.012)))
    if len(pts) > 1: troncons.append(pts)
for pts in troncons:
    for _ in range(3):  # Chaikin
        nv = [pts[0]]
        for a, b in zip(pts, pts[1:]): nv += [a.lerp(b, 0.25), a.lerp(b, 0.75)]
        pts = nv + [pts[-1]]
    n = len(pts)
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]); d.z = 0; d.normalize()
        large = 1 + 2.6 * math.exp(-((p.xy - GARONNE).length / 1.6) ** 2)  # (la Garonne s'élargit à Bordeaux : le port de la Lune)
        g = Vector((-d.y, d.x, 0)) * (0.1 + 0.12 * i / n) * large
        V += [p + g, p - g]
        if i: k = len(V) - 4; T += [(k, k + 2, k + 3), (k, k + 3, k + 1)]
me = mesh_numpy('fleuves', np.array(V), np.array(T))
for p in me.polygons:
    if p.normal.z < 0: p.flip()
o = objet('Fleuves', me, cf); o.data.materials.append(mat_simple('fleuve', lin('#4b6f68'), rough=0.05))

# ── Les gabarits (petits modèles, comme ceux du jeu)
def g_feuillu():
    bm = bmesh.new()
    r = bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=0.018, radius2=0.014, depth=0.1); bmesh.ops.translate(bm, vec=(0, 0, 0.05), verts=r['verts'])
    s = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.085); bmesh.ops.scale(bm, vec=(1, 1, 0.9), verts=s['verts']); bmesh.ops.translate(bm, vec=(0, 0, 0.16), verts=s['verts'])
    for f in bm.faces: f.material_index = 1 if any(v in s['verts'] for v in f.verts) else 0
    return gabarit(bm)
def g_conifere():
    bm = bmesh.new()
    r = bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=0.014, radius2=0.012, depth=0.05); bmesh.ops.translate(bm, vec=(0, 0, 0.025), verts=r['verts'])
    s = bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=0.07, radius2=0.0, depth=0.24); bmesh.ops.translate(bm, vec=(0, 0, 0.16), verts=s['verts'])
    for f in bm.faces: f.material_index = 1 if any(v in s['verts'] for v in f.verts) else 0
    return gabarit(bm)
def g_palmier():
    bm = bmesh.new()
    r = bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=0.014, radius2=0.009, depth=0.28)
    bmesh.ops.translate(bm, vec=(0, 0, 0.14), verts=r['verts']); bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(0.12, 3, 'X'), verts=r['verts'])
    feuilles = []
    for k in range(7):
        f = bmesh.ops.create_cube(bm, size=1)['verts']; bmesh.ops.scale(bm, vec=(0.15, 0.035, 0.005), verts=f)
        bmesh.ops.translate(bm, vec=(0.075, 0, 0), verts=f)
        bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(k * 2 * math.pi / 7, 3, 'Z') @ Matrix.Rotation(0.45, 3, 'Y'), verts=f)
        bmesh.ops.translate(bm, vec=(0, -0.033, 0.275), verts=f); feuilles += f
    fs = set(feuilles)
    for f in bm.faces: f.material_index = 1 if any(v in fs for v in f.verts) else 0
    return gabarit(bm)
def g_cube():  # cube unité posé sur le sol (z de 0 à 1)
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.translate(bm, vec=(0, 0, 0.5), verts=bm.verts); return gabarit(bm)
def g_toit():  # toit à quatre pans, base 1×1, hauteur 1
    bm = bmesh.new(); vs = [bm.verts.new(p) for p in ((-.5, -.5, 0), (.5, -.5, 0), (.5, .5, 0), (-.5, .5, 0), (0, 0, 1))]
    for i in range(4): bm.faces.new((vs[i], vs[(i + 1) % 4], vs[4]))
    bm.faces.new(vs[:4][::-1]); bm.normal_update()
    for f in bm.faces: f.material_index = 1
    return gabarit(bm)
FEU, CON, PAL, CUBE, TOIT = g_feuillu(), g_conifere(), g_palmier(), g_cube(), g_toit()

def dans_hex(R=0.7):
    while True:
        x, y = rng.uniform(-R, R), rng.uniform(-R, R)
        if abs(y) <= R * 0.87 and abs(x) * 0.87 + abs(y) * 0.5 <= R * 0.87: return x, y

# Bordeaux : la ville et ses abords bâtis par la partie 3 (pas d'arbres sauvages sur ces cases)
BORDEAUX_VILLE = {k for k, v in VILLE.items() if v == 'Bordeaux'}
FLEUVE = {tuple(x) for ch in A['chaines'] for x in ch}
arbres = {'feu': [], 'con': [], 'pal': []}
vignes = []
for (q, r), c in CELLS.items():
    h, bio = c[4], c[5]
    if h < 0 or (q, r) in VILLE or (q, r) in CHATEAUX: continue
    x, y = c[2], -c[3]
    if (q, r) in VIGNES:  # rangs de vigne parallèles
        a = rng.uniform(0, math.pi); ca, sa = math.cos(a), math.sin(a)
        for d in np.arange(-0.66, 0.67, 0.075):
            L = math.sqrt(max(0, 0.72 ** 2 - d * d)) * 0.92
            vignes.append((x - sa * d, y + ca * d, h, a, 2 * L, 0.024, 0.032, rng.random()))
        continue
    if (q, r) in FLEUVE: continue  # (le fleuve serpente dans la case)
    n = {'forest': 6, 'meadow': 2, 'grass': 1, 'rock': 1, 'beach': 1}.get(bio, 0)
    p = {'forest': 1, 'meadow': 0.55, 'grass': 0.3, 'rock': 0.25, 'beach': 0.35}.get(bio, 0)
    for _ in range(n):
        if rng.random() > p: continue
        dx, dy = dans_hex(0.68)
        s = rng.uniform(0.8, 1.3) * 2.2  # (les arbres du jeu sont grands par rapport aux cases)
        kind = 'pal' if bio == 'beach' else 'con' if (bio == 'rock' or rng.random() < 0.28) else 'feu'
        arbres[kind].append((x + dx, y + dy, h, rng.uniform(0, 6.28), s, s, s * rng.uniform(0.9, 1.15), 0.95 if kind == 'con' else rng.uniform(0, 0.7)))

cv = vider_collection('Vegetation')
V, Tt, M, R = fusionner([instancier(FEU, arbres['feu']), instancier(CON, arbres['con']), instancier(PAL, arbres['pal'])])
o = objet('Arbres', mesh_numpy('arbres', V, Tt, M, {'var': R}), cv)
tronc = mat_simple('tronc', lin('#6b4a2e'), rough=0.9)
feuil = bpy.data.materials.get('feuillage') or bpy.data.materials.new('feuillage'); feuil.use_nodes = True
N, L = feuil.node_tree.nodes, feuil.node_tree.links; N.clear()
out = N.new('ShaderNodeOutputMaterial'); b = N.new('ShaderNodeBsdfPrincipled'); at = N.new('ShaderNodeAttribute'); at.attribute_name = 'var'
cr = N.new('ShaderNodeValToRGB'); e = cr.color_ramp; e.elements[0].color = (*lin('#4f8a26'), 1); e.elements[1].position = 0.7; e.elements[1].color = (*lin('#a9c23c'), 1)
e3 = e.elements.new(0.9); e3.color = (*lin('#2f5a2a'), 1); e.elements.new(0.75).color = (*lin('#2f5a2a'), 1)
L.new(at.outputs['Fac'], cr.inputs['Fac']); L.new(cr.outputs['Color'], b.inputs['Base Color'])
b.inputs['Roughness'].default_value = 0.7; b.inputs['Subsurface Weight'].default_value = 0.15
L.new(b.outputs['BSDF'], out.inputs['Surface'])
o.data.materials.append(tronc); o.data.materials.append(feuil)
for p in o.data.polygons: p.use_smooth = False

V, Tt, M, R = instancier(CUBE, vignes)
o = objet('Vignobles', mesh_numpy('vignes', V, Tt, None, {'var': R}), cv); o.data.materials.append(mat_simple('vigne', lin('#4d6f24'), rough=0.85))

# ── Les villes des autres îles : des blocs (tours au centre), toits à quatre pans pour les maisons
murs, toits = [], []
for (q, r), nom in VILLE.items():
    if nom == 'Bordeaux': continue
    c = CELLS[(q, r)]; v = next(i for i in ILES if i['nom'] == nom); d = hdist(q, r, v['centre'][3], v['centre'][4])
    x, y, h = c[2], -c[3], c[4]
    n = 4 if d == 0 else rng.randint(6, 10)
    for _ in range(n):
        dx, dy = dans_hex(0.58)
        sx, sy = rng.uniform(0.1, 0.2), rng.uniform(0.1, 0.2)
        hz = rng.uniform(0.25, 0.5) if d == 0 else rng.uniform(0.05, 0.16) * (1.4 - d / (v['R'] + 1))
        a = rng.choice((0, math.pi / 3, 2 * math.pi / 3)) + rng.uniform(-0.1, 0.1); var = rng.random()
        murs.append((x + dx, y + dy, h, a, sx, sy, hz, var))
        if d > 0 and rng.random() < 0.55: toits.append((x + dx, y + dy, h + hz, a, sx * 1.04, sy * 1.04, 0.05, rng.random()))
cvi = vider_collection('Villes')
V, Tt, M, R = fusionner([instancier(CUBE, murs), instancier(TOIT, toits)])
o = objet('Villes_blocs', mesh_numpy('villes', V, Tt, M, {'var': R}), cvi)
mur = bpy.data.materials.get('murs_villes') or bpy.data.materials.new('murs_villes'); mur.use_nodes = True
N, L = mur.node_tree.nodes, mur.node_tree.links; N.clear()
out = N.new('ShaderNodeOutputMaterial'); b = N.new('ShaderNodeBsdfPrincipled'); at = N.new('ShaderNodeAttribute'); at.attribute_name = 'var'
cr = N.new('ShaderNodeValToRGB'); cr.color_ramp.interpolation = 'CONSTANT'; e = cr.color_ramp.elements
e[0].color = (*lin('#ece6da'), 1); e[1].position = 0.8; e[1].color = (*lin('#9fb3c8'), 1)
for p, col in ((0.25, '#e3cfa8'), (0.45, '#d9d6d0'), (0.62, '#c98f6c')): e.new(p).color = (*lin(col), 1)
L.new(at.outputs['Fac'], cr.inputs['Fac']); L.new(cr.outputs['Color'], b.inputs['Base Color']); b.inputs['Roughness'].default_value = 0.6
L.new(b.outputs['BSDF'], out.inputs['Surface'])
o.data.materials.append(mur); o.data.materials.append(mat_simple('tuiles', lin('#b4553a'), rough=0.75))
result = {'arbres': {k: len(v) for k, v in arbres.items()}, 'rangs_vigne': len(vignes), 'blocs': len(murs)}
