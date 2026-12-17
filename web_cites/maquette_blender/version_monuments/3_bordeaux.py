# Partie 3 : Bordeaux, à l'échelle du jeu (une case ≈ un quartier) : monuments typiques, îlots en pierre blonde, échoppes, ponts, châteaux du vignoble.
exec(open('/Users/pilou/Desktop/IA/web_game/web_cites/maquette_blender/maquette_commun.py').read())
rng = random.Random(33)
col = vider_collection('Bordeaux')

# ── Matériaux
def noeuds(m):
    m.use_nodes = True; m.node_tree.nodes.clear(); return m.node_tree.nodes, m.node_tree.links
def math_(N, L, op, a, b=None):
    n = N.new('ShaderNodeMath'); n.operation = op
    for i, x in enumerate((a, b)):
        if x is None: continue
        if isinstance(x, (int, float)): n.inputs[i].default_value = x
        else: L.new(x, n.inputs[i])
    return n.outputs[0]

def mat_pierre(nom, fenetres):
    """La pierre blonde de Bordeaux (calcaire), avec ou sans fenêtres (motif en coordonnées objet : 3 étages pour 0,1 de haut)."""
    m = bpy.data.materials.get(nom) or bpy.data.materials.new(nom); N, L = noeuds(m)
    out = N.new('ShaderNodeOutputMaterial'); b = N.new('ShaderNodeBsdfPrincipled')
    tc = N.new('ShaderNodeTexCoord'); nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 60; nz.inputs['Detail'].default_value = 8
    L.new(tc.outputs['Object'], nz.inputs['Vector'])
    cr = N.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color = (*lin('#cdb48a'), 1); cr.color_ramp.elements[1].color = (*lin('#ecdfc3'), 1)
    L.new(nz.outputs['Fac'], cr.inputs['Fac'])
    if not fenetres:
        L.new(cr.outputs['Color'], b.inputs['Base Color']); b.inputs['Roughness'].default_value = 0.8
    else:
        P = N.new('ShaderNodeSeparateXYZ'); Nn = N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Object'], P.inputs[0]); L.new(tc.outputs['Normal'], Nn.inputs[0])
        ax, ay, az = (math_(N, L, 'ABSOLUTE', Nn.outputs[i]) for i in range(3))
        u = math_(N, L, 'ADD', math_(N, L, 'MULTIPLY', P.outputs['X'], ay), math_(N, L, 'MULTIPLY', P.outputs['Y'], ax))
        fu = math_(N, L, 'FRACT', math_(N, L, 'DIVIDE', u, 0.026)); fv = math_(N, L, 'FRACT', math_(N, L, 'DIVIDE', P.outputs['Z'], 0.034))
        k = math_(N, L, 'MULTIPLY', math_(N, L, 'GREATER_THAN', fu, 0.3), math_(N, L, 'LESS_THAN', fu, 0.7))
        k = math_(N, L, 'MULTIPLY', k, math_(N, L, 'MULTIPLY', math_(N, L, 'GREATER_THAN', fv, 0.3), math_(N, L, 'LESS_THAN', fv, 0.8)))
        k = math_(N, L, 'MULTIPLY', k, math_(N, L, 'LESS_THAN', az, 0.5))
        k = math_(N, L, 'MULTIPLY', k, math_(N, L, 'GREATER_THAN', P.outputs['Z'], 0.008))
        mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; L.new(k, mx.inputs['Factor']); L.new(cr.outputs['Color'], mx.inputs['A']); mx.inputs['B'].default_value = (*lin('#232a33'), 1)
        L.new(mx.outputs['Result'], b.inputs['Base Color'])
        L.new(math_(N, L, 'SUBTRACT', 0.8, math_(N, L, 'MULTIPLY', k, 0.68)), b.inputs['Roughness'])
        bp = N.new('ShaderNodeBump'); bp.invert = True; bp.inputs['Distance'].default_value = 0.004; L.new(k, bp.inputs['Height']); L.new(bp.outputs['Normal'], b.inputs['Normal'])
    L.new(b.outputs['BSDF'], out.inputs['Surface']); return m

MAT = {
    'fen': mat_pierre('pierre_fenetres', True), 'pierre': mat_pierre('pierre', False),
    'ardoise': mat_simple('ardoise', lin('#4f5a66'), rough=0.42), 'zinc': mat_simple('zinc', lin('#8c949b'), rough=0.3, metal=0.4),
    'tuiles': mat_simple('tuiles', lin('#b4553a'), rough=0.75), 'brique': mat_simple('brique', lin('#a2543a'), rough=0.85),
    'miroir': mat_simple('miroir_eau', lin('#1d2a30'), rough=0.0), 'or': mat_simple('or', lin('#e0b252'), rough=0.22, metal=1.0),
    'bronze': mat_simple('bronze_patine', lin('#5c8a78'), rough=0.4, metal=0.6), 'beton': mat_simple('beton', lin('#dcdad4'), rough=0.6),
    'acier': mat_simple('acier', lin('#5d636b'), rough=0.35, metal=0.8), 'verre': mat_simple('verre', lin('#a9c4d2'), rough=0.05, metal=0.3),
    'jardin': mat_simple('jardin', lin('#6c9a38'), rough=0.9), 'feuillage': bpy.data.materials.get('feuillage') or mat_simple('feuillage', lin('#5d9a2a')),
    'tronc': bpy.data.materials.get('tronc') or mat_simple('tronc', lin('#6b4a2e')), 'cuivre': mat_simple('cuivre_vert', lin('#7fb3a0'), rough=0.45, metal=0.3),
}

# ── Le petit atelier de formes (un bmesh par matériau ; z = 0 au niveau du sol de la case)
class Piece:
    def __init__(s): s.bm = {}
    def b(s, m): return s.bm.setdefault(m, bmesh.new())
    def _place(s, bm, vs, x, y, z, rz):
        if rz: bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(rz, 3, 'Z'), verts=vs)
        bmesh.ops.translate(bm, vec=(x, y, z), verts=vs)
    def boite(s, m, x, y, z, sx, sy, sz, rz=0):
        bm = s.b(m); vs = bmesh.ops.create_cube(bm, size=1)['verts']
        bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=vs); bmesh.ops.translate(bm, vec=(0, 0, sz / 2), verts=vs); s._place(bm, vs, x, y, z, rz)
    def cyl(s, m, x, y, z, r1, r2, h, seg=16, rz=0):
        bm = s.b(m); vs = bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r1, radius2=r2, depth=h)['verts']
        bmesh.ops.translate(bm, vec=(0, 0, h / 2), verts=vs); s._place(bm, vs, x, y, z, rz)
    def boule(s, m, x, y, z, r):
        bm = s.b(m); vs = bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=8, radius=r)['verts']; s._place(bm, vs, x, y, z, 0)
    def tronc_pyr(s, m, x, y, z, sx, sy, h, rx, ry=None, rz=0):
        """Toit à la Mansart (ou pyramide si le retrait atteint le milieu) : base sx×sy, sommet retiré de rx, ry."""
        ry = rx if ry is None else ry; bm = s.b(m)
        hx, hy, tx, ty = sx / 2, sy / 2, max(sx / 2 - rx, 0.0005), max(sy / 2 - ry, 0.0005)
        vs = [bm.verts.new(p) for p in ((-hx, -hy, 0), (hx, -hy, 0), (hx, hy, 0), (-hx, hy, 0), (-tx, -ty, h), (tx, -ty, h), (tx, ty, h), (-tx, ty, h))]
        for f in ((0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7), (3, 2, 1, 0)): bm.faces.new([vs[i] for i in f])
        s._place(bm, vs, x, y, z, rz)
    def pignon(s, m, x, y, z, sx, sy, h, rz=0):
        """Toit à deux pans, faîtage selon x."""
        bm = s.b(m); hx, hy = sx / 2, sy / 2
        vs = [bm.verts.new(p) for p in ((-hx, -hy, 0), (hx, -hy, 0), (hx, hy, 0), (-hx, hy, 0), (-hx, 0, h), (hx, 0, h))]
        for f in ((0, 1, 5, 4), (2, 3, 4, 5), (1, 2, 5), (3, 0, 4), (3, 2, 1, 0)): bm.faces.new([vs[i] for i in f])
        s._place(bm, vs, x, y, z, rz)
    def profil(s, m, pts, y0, y1, x=0, y=0, z=0, rz=0):
        """Un profil (x, z) extrudé de y0 à y1 (murs percés d'arches)."""
        bm = s.b(m); a = [bm.verts.new((px, y0, pz)) for px, pz in pts]; b2 = [bm.verts.new((px, y1, pz)) for px, pz in pts]
        bm.faces.new(a); bm.faces.new(b2[::-1]); n = len(pts)
        for i in range(n): j = (i + 1) % n; bm.faces.new((a[j], a[i], b2[i], b2[j]))
        s._place(bm, a + b2, x, y, z, rz)
    def loft(s, m, anneaux):
        """Une surface par anneaux de points (même nombre), fermée en haut."""
        bm = s.b(m); R = [[bm.verts.new(p) for p in an] for an in anneaux]; n = len(R[0])
        for A_, B_ in zip(R, R[1:]):
            for i in range(n): j = (i + 1) % n; bm.faces.new((A_[i], A_[j], B_[j], B_[i]))
        bm.faces.new(R[-1]); bm.faces.new(R[0][::-1])
    def arbre(s, x, y, z, r=0.045):
        s.cyl('tronc', x, y, z, r * 0.22, r * 0.18, r * 1.3, seg=6); s.boule('feuillage', x, y, z + r * 1.9, r)
    def objets(s, nom, loc, rz, ech=1.0):
        for m, bm in s.bm.items():
            bm.normal_update(); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
            me = bpy.data.meshes.new(nom + '_' + m); bm.to_mesh(me); bm.free()
            me.materials.append(MAT[m]); o = objet(f'Bordeaux_{nom}_{m}', me, col, loc, rz); o.scale = (ech,) * 3
        s.bm = {}

def centre(k, dz=0.0): return pos(CELLS[k], dz)
def angle_vers(a, b): ca, cb = CELLS[a], CELLS[b]; return math.atan2(-cb[3] + ca[3], cb[2] - ca[2])

# ── Le bâti ordinaire : îlots fermés en pierre blonde (3 étages, toits d'ardoise ou de zinc à la Mansart, cheminées), échoppes à un niveau
def ilot(p, x, y, bs=0.3, t=0.075, hmin=0.085, hmax=0.12):
    toit = rng.choice(('ardoise', 'ardoise', 'zinc'))
    for (cx, cy, sx, sy) in ((x, y + bs / 2 - t / 2, bs, t), (x, y - bs / 2 + t / 2, bs, t), (x + bs / 2 - t / 2, y, t, bs - 2 * t), (x - bs / 2 + t / 2, y, t, bs - 2 * t)):
        h = rng.uniform(hmin, hmax)
        p.boite('fen', cx, cy, 0, sx, sy, h)
        p.tronc_pyr(toit, cx, cy, h, sx, sy, 0.032, 0.018 if sx > sy else 0.02, 0.02 if sx > sy else 0.018)
        for _ in range(2): p.boite('pierre', cx + rng.uniform(-sx / 3, sx / 3), cy + rng.uniform(-sy / 4, sy / 4), h + 0.02, 0.012, 0.022, 0.025)
    if rng.random() < 0.6: p.boite('jardin', x, y, 0, bs - 2 * t, bs - 2 * t, 0.003)
    if rng.random() < 0.4: p.arbre(x, y, 0, 0.04)

def echoppes(p, x, y, bs=0.3):
    for cote in (-1, 1):
        for i in range(6):
            hx = x - bs / 2 + bs / 12 + i * bs / 6; hy = y + cote * (bs / 2 - 0.045)
            p.boite('pierre', hx, hy, 0, bs / 6 - 0.004, 0.09, 0.042)
            p.pignon('tuiles', hx, hy, 0.042, bs / 6 - 0.002, 0.095, 0.026, rz=math.pi / 2)
    p.boite('jardin', x, y, 0, bs - 0.02, bs - 0.2, 0.003)
    if rng.random() < 0.7: p.arbre(x + rng.uniform(-0.08, 0.08), y, 0, 0.035)

def quartier(k, d):
    """Une case de ville : une grille d'îlots (ou d'échoppes en lisière) séparés par des rues, tournée au hasard par sixième de tour."""
    p = Piece(); pas = 0.36
    for i in (-1.5, -0.5, 0.5, 1.5):
        for j in (-1.5, -0.5, 0.5, 1.5):
            x, y = i * pas, j * pas
            if max(math.hypot(x + sx, y + sy) for sx in (-0.15, 0.15) for sy in (-0.15, 0.15)) > 0.8: continue
            (echoppes if d >= 3 else ilot)(p, x, y)
    for _ in range(5):  # platanes le long des rues
        x, y = rng.choice((-1, 0, 1)) * pas, rng.uniform(-0.55, 0.55)
        if rng.random() < 0.5: x, y = y, x
        if math.hypot(x, y) < 0.72: p.arbre(x + 0.02, y, 0, 0.035)
    p.objets(f'quartier_{k[0]}_{k[1]}', centre(k), rng.choice((0, 1, 2)) * math.pi / 3 + math.pi / 6)

# ── Les monuments
def bourse(k, vers):
    p = Piece()
    p.boite('fen', -0.34, 0, 0, 0.14, 0.92, 0.1); p.tronc_pyr('ardoise', -0.34, 0, 0.1, 0.14, 0.92, 0.04, 0.03)
    p.boite('fen', -0.34, 0, 0, 0.17, 0.22, 0.125); p.tronc_pyr('ardoise', -0.34, 0, 0.125, 0.17, 0.22, 0.06, 0.07, 0.09)  # pavillon central
    for s in (-1, 1):
        p.boite('fen', -0.06, s * 0.4, 0, 0.42, 0.12, 0.1); p.tronc_pyr('ardoise', -0.06, s * 0.4, 0.1, 0.42, 0.12, 0.04, 0.03)
        p.boite('fen', 0.15, s * 0.4, 0, 0.08, 0.14, 0.11); p.tronc_pyr('ardoise', 0.15, s * 0.4, 0.11, 0.08, 0.14, 0.05, 0.04)  # pavillons d'angle
    p.cyl('pierre', -0.02, 0, 0, 0.06, 0.06, 0.012, seg=24); p.cyl('miroir', -0.02, 0, 0.012, 0.054, 0.054, 0.001, seg=24)
    p.cyl('pierre', -0.02, 0, 0, 0.012, 0.01, 0.05, seg=10); p.boule('bronze', -0.02, 0, 0.058, 0.012)  # les Trois Grâces
    p.boite('miroir', 0.42, 0, 0, 0.24, 0.85, 0.0025)  # le miroir d'eau, entre la place et le fleuve
    for s in (-1, 1):
        for i in range(3): p.arbre(0.26, s * (0.27 + i * 0.07), 0, 0.025)
    p.objets('Place_de_la_Bourse', centre(k), vers, 1.4)

def grosse_cloche(k, rz):
    p = Piece()
    for s in (-1, 1):
        p.cyl('pierre', 0, s * 0.07, 0, 0.05, 0.05, 0.2, seg=20); p.cyl('ardoise', 0, s * 0.07, 0.2, 0.056, 0.0, 0.13, seg=20)
        p.boule('or', 0, s * 0.07, 0.335, 0.006)
    p.profil('pierre', [(-0.04, 0.0), (-0.04, 0.15), (0.04, 0.15), (0.04, 0.0), (0.02, 0.0), (0.02, 0.06)] + [(0.02 * math.cos(a), 0.06 + 0.02 * math.sin(a)) for a in np.linspace(0, math.pi, 9)[1:-1]] + [(-0.02, 0.06), (-0.02, 0.0)], -0.05, 0.05, rz=math.pi / 2)  # (le passage, entre les deux tours)
    p.boite('pierre', 0, 0, 0.15, 0.07, 0.07, 0.06); p.tronc_pyr('ardoise', 0, 0, 0.21, 0.07, 0.07, 0.07, 0.035)
    p.boite('or', 0.036, 0, 0.16, 0.002, 0.034, 0.034)  # l'horloge
    p.objets('Grosse_Cloche', centre(k), rz, 1.6)
    for x in (-0.3, 0.3):
        for y in (-0.31, 0.31): ilot(p, x, y, bs=0.24)
    p.objets('Grosse_Cloche_ilots', centre(k), rz)

def grand_theatre(k, rz):
    p = Piece()
    p.boite('fen', -0.04, 0, 0, 0.5, 0.3, 0.11); p.boite('zinc', -0.08, 0, 0.11, 0.26, 0.2, 0.05); p.tronc_pyr('zinc', -0.08, 0, 0.16, 0.26, 0.2, 0.02, 0.03)
    p.boite('pierre', 0.235, 0, 0, 0.05, 0.3, 0.012)
    for i in range(12):
        y = -0.138 + i * 0.0251; p.cyl('pierre', 0.245, y, 0.012, 0.0085, 0.0075, 0.08, seg=10)
        p.cyl('pierre', 0.245, y, 0.112, 0.004, 0.004, 0.018, seg=6); p.boule('pierre', 0.245, y, 0.133, 0.006)  # les douze statues
    p.boite('pierre', 0.235, 0, 0.092, 0.05, 0.31, 0.02)
    p.objets('Grand_Theatre', centre(k), rz, 1.45)
    for x in (-0.3, 0.2):
        for y in (-0.5, 0.5): ilot(p, x, y, bs=0.25)
    p.objets('Grand_Theatre_ilots', centre(k), rz)

def girondins(k, rz):
    p = Piece()
    p.cyl('pierre', 0, 0, 0, 0.2, 0.2, 0.018, seg=8); p.cyl('miroir', 0, 0, 0.018, 0.185, 0.185, 0.001, seg=8)
    p.boite('pierre', 0, 0, 0, 0.09, 0.09, 0.06); p.cyl('pierre', 0, 0, 0.06, 0.017, 0.014, 0.33, seg=14); p.boite('pierre', 0, 0, 0.39, 0.04, 0.04, 0.012)
    p.cyl('bronze', 0, 0, 0.402, 0.006, 0.003, 0.03, seg=8); p.boule('bronze', 0, 0, 0.436, 0.006)
    for s in (-1, 1):
        p.boite('bronze', s * 0.07, 0, 0.018, 0.05, 0.03, 0.03); p.boule('bronze', s * 0.09, 0, 0.06, 0.012)  # les groupes en bronze
        for i in range(-4, 5):
            for j in range(2): p.arbre(i * 0.1, s * (0.42 + j * 0.1), 0, 0.034)  # les quinconces
    p.objets('Monument_aux_Girondins', centre(k), rz, 1.35)

def cathedrale(k, rz):
    p = Piece()
    p.boite('pierre', -0.08, 0, 0, 0.5, 0.15, 0.13); p.pignon('ardoise', -0.08, 0, 0.13, 0.5, 0.16, 0.07)  # nef
    p.boite('pierre', 0.05, 0, 0, 0.13, 0.42, 0.13); p.pignon('ardoise', 0.05, 0, 0.13, 0.42, 0.14, 0.07, rz=math.pi / 2)  # transept
    p.cyl('pierre', 0.17, 0, 0, 0.075, 0.075, 0.13, seg=16); p.cyl('ardoise', 0.17, 0, 0.13, 0.08, 0.0, 0.06, seg=16)  # chevet
    for s in (-1, 1):
        for x in (-0.02, 0.12):  # les flèches du transept nord
            if s > 0:
                p.boite('pierre', x, 0.22, 0, 0.05, 0.05, 0.22); p.tronc_pyr('pierre', x, 0.22, 0.22, 0.05, 0.05, 0.16, 0.025)
        for i in range(6): p.boite('pierre', -0.3 + i * 0.07, s * 0.1, 0, 0.014, 0.05, 0.095)  # arcs-boutants
    p.boite('pierre', 0.48, -0.28, 0, 0.075, 0.075, 0.26); p.boite('pierre', 0.48, -0.28, 0.26, 0.06, 0.06, 0.04)  # tour Pey-Berland
    p.cyl('pierre', 0.48, -0.28, 0.3, 0.032, 0.006, 0.12, seg=8); p.boule('or', 0.48, -0.28, 0.43, 0.012); p.cyl('or', 0.48, -0.28, 0.42, 0.004, 0.0, 0.03, seg=6)
    for i in range(4): p.arbre(-0.3 + i * 0.1, -0.25, 0, 0.028)
    p.objets('Cathedrale_Saint_Andre', centre(k), rz, 1.35)
    for x, y in ((-0.3, 0.56), (0.1, 0.58), (-0.32, -0.58), (0.02, -0.6)): ilot(p, x, y, bs=0.22)
    p.objets('Cathedrale_ilots', centre(k), rz)

def porte_bourgogne(k, rz):
    p = Piece()
    p.profil('pierre', [(-0.06, 0), (-0.06, 0.13), (0.06, 0.13), (0.06, 0), (0.028, 0), (0.028, 0.06)] + [(0.028 * math.cos(a), 0.06 + 0.028 * math.sin(a)) for a in np.linspace(0, math.pi, 11)[1:-1]] + [(-0.028, 0.06), (-0.028, 0)], -0.03, 0.03, rz=math.pi / 2)
    p.boite('pierre', 0, 0, 0.13, 0.07, 0.13, 0.015)
    p.objets('Porte_de_Bourgogne', centre(k), rz, 1.6)
    for x in (-0.27,):
        for y in (-0.42, 0.42): ilot(p, x, y, bs=0.28)
    for y in (-0.45, 0.45): ilot(p, 0.18, y, bs=0.24)
    p.objets('Porte_de_Bourgogne_ilots', centre(k), rz)

def pont_de_pierre(a, b):
    """Le pont de pierre : arches de pierre, tympans de brique, médaillons, réverbères ; de la rive a à la rive b, par-dessus le fleuve."""
    A_, B_ = centre(a), centre(b); L_ = (B_ - A_).length - 0.7; rz = angle_vers(a, b); mil = (A_ + B_) / 2
    eau = CELLS[(round((a[0] + b[0]) / 2), round((a[1] + b[1]) / 2))][4] + 0.012; z0 = A_.z
    p = Piece(); n = 11; portee = 1.62; w = 0.15; pile = 0.035; o = (portee - pile * (n + 1)) / n; ro = o / 2; zs = eau - z0 + 0.06; zt = -0.018
    p.boite('pierre', 0, 0, zt, L_, w, 0.022)
    for s in (-1, 1):
        p.boite('pierre', 0, s * (w / 2 - 0.005), zt + 0.022, L_, 0.01, 0.016)
        for i in range(12): x = -L_ / 2 + 0.1 + i * (L_ - 0.2) / 11; p.cyl('acier', x, s * (w / 2 - 0.005), zt + 0.038, 0.002, 0.002, 0.04, seg=6); p.boule('verre', x, s * (w / 2 - 0.005), zt + 0.08, 0.0055)
    for i in range(n + 1):
        x = -portee / 2 + i * (pile + o) + pile / 2
        p.boite('pierre', x, 0, eau - z0 - 0.02, pile, w, zt - (eau - z0 - 0.02))
        for s in (-1, 1): p.tronc_pyr('pierre', x, s * (w / 2 + 0.012), eau - z0 - 0.02, pile, 0.024, zs - (eau - z0) + 0.04, 0.0, 0.012)  # avant-becs
    for i in range(n):
        x0 = -portee / 2 + pile + i * (pile + o); m = x0 + ro
        pts = [(x0, zt), (x0, zs)] + [(m - ro * math.cos(t), zs + ro * math.sin(t)) for t in np.linspace(0, math.pi, 13)[1:-1]] + [(x0 + o, zs), (x0 + o, zt)]
        p.profil('brique', pts, -w / 2 + 0.004, w / 2 - 0.004)
        for s in (-1, 1): p.cyl('pierre', m, s * (w / 2 - 0.002), zs + ro + 0.012, 0.009, 0.009, 0.004, seg=12, rz=0)  # médaillons
    p.objets('Pont_de_pierre', Vector((mil.x, mil.y, z0)), rz)

def pont_chaban(a, b):
    """Le pont Jacques-Chaban-Delmas : levant, quatre pylônes fuselés, travée centrale entre eux."""
    A_, B_ = centre(a), centre(b); L_ = (B_ - A_).length - 0.6; rz = angle_vers(a, b); mil = (A_ + B_) / 2; z0 = A_.z
    eau = CELLS[(round((a[0] + b[0]) / 2), round((a[1] + b[1]) / 2))][4]
    p = Piece(); w = 0.14
    p.boite('beton', 0, 0, -0.02, L_, w, 0.02); p.boite('acier', 0, 0, -0.035, L_, w * 0.7, 0.015)
    for s in (-1, 1):
        p.boite('acier', 0, s * w / 2, 0, L_, 0.006, 0.012)
        for x in (-0.24, 0.24):
            p.tronc_pyr('beton', x, s * (w / 2 + 0.03), eau - z0, 0.06, 0.05, 0.62 - (eau - z0), 0.012, 0.01)
            p.boite('beton', x, s * (w / 2 + 0.03), 0.62 - 0.0, 0.04, 0.03, 0.012)
            p.boite('acier', x, s * (w / 2 + 0.006), 0.0, 0.01, 0.012, 0.58)  # câbles de levage
    for x in (-0.6, -0.38, 0.38, 0.6): p.boite('beton', x, 0, eau - z0, 0.03, w * 0.6, -0.035 - (eau - z0))
    p.boite('acier', 0, 0, 0.58, 0.02, w + 0.06, 0.02, rz=0)
    p.objets('Pont_Chaban_Delmas', Vector((mil.x, mil.y, z0)), rz)

def cite_du_vin(k, rz):
    p = Piece(); K, n = 16, 28; an = []
    for i in range(K + 1):
        t = i / K; rx = 0.14 * (1 - t) ** 0.8 + 0.025; ry = 0.1 * (1 - t) ** 0.9 + 0.02; rot = t * 1.5; ox = 0.06 * math.sin(t * math.pi * 0.9)
        an.append([(ox + rx * math.cos(a) * math.cos(rot) - ry * math.sin(a) * math.sin(rot), rx * math.cos(a) * math.sin(rot) + ry * math.sin(a) * math.cos(rot), 0.008 + t * 0.34) for a in np.linspace(0, 2 * math.pi, n, endpoint=False)])
    p.loft('or', an); p.cyl('verre', 0, 0, 0, 0.17, 0.17, 0.03, seg=32)
    for i in range(6): p.arbre(-0.45 + i * 0.12, -0.38, 0, 0.03)
    p.objets('Cite_du_Vin', centre(k), rz, 1.3)

def chateau(k, rz):
    p = Piece()
    p.boite('fen', 0, 0, 0, 0.3, 0.12, 0.09); p.tronc_pyr('ardoise', 0, 0, 0.09, 0.3, 0.12, 0.045, 0.03)
    for s in (-1, 1): p.cyl('pierre', s * 0.17, 0.0, 0, 0.045, 0.045, 0.12, seg=16); p.cyl('ardoise', s * 0.17, 0, 0.12, 0.05, 0.0, 0.09, seg=16)
    p.boite('pierre', 0.02, -0.26, 0, 0.42, 0.1, 0.05); p.pignon('tuiles', 0.02, -0.26, 0.05, 0.43, 0.11, 0.03)  # le chai
    for i in range(7): p.arbre(-0.3 + i * 0.1, 0.22, 0, 0.032)
    p.boite('pierre', 0, 0.12, 0, 0.12, 0.12, 0.004)
    p.objets(f'Chateau_{k[0]}_{k[1]}', centre(k), rz, 1.3)

# ── La ville : où va chaque monument (cases du jeu, voir l'export de la grille)
MON = {
    (-29, 19): lambda k: bourse(k, angle_vers(k, (-28, 19))),
    (-29, 20): lambda k: grosse_cloche(k, angle_vers(k, (-28, 20))),
    (-31, 20): lambda k: grand_theatre(k, angle_vers(k, (-30, 19))),
    (-30, 20): lambda k: girondins(k, angle_vers(k, (-29, 20))),
    (-31, 21): lambda k: cathedrale(k, angle_vers(k, (-30, 21))),
    (-29, 18): lambda k: porte_bourgogne(k, angle_vers(k, (-28, 18))),
    (-30, 17): lambda k: cite_du_vin(k, angle_vers(k, (-29, 17))),
}
BORDEAUX = {k for k, v in VILLE.items() if v == 'Bordeaux'}
for k in sorted(BORDEAUX):
    if k in MON: MON[k](k)
    else: quartier(k, hdist(k[0], k[1], BDX_Q, BDX_R))
pont_de_pierre((-29, 18), (-27, 18))
pont_chaban((-28, 20), (-26, 18))
for k in CHATEAUX: chateau(k, rng.uniform(0, 6.28))
for o in col.objects:
    for p in o.data.polygons: p.use_smooth = False
result = {'cases_ville': len(BORDEAUX), 'objets': len(col.objects), 'chateaux': CHATEAUX, 'manquants': [k for k in MON if k not in BORDEAUX]}
