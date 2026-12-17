# Partie 1 : les piliers hexagonaux de l'archipel (mêmes cases, hauteurs et couleurs de biome que le jeu), l'eau, le ciel, le soleil et les caméras du jeu.
exec(open('/Users/pilou/Desktop/IA/web_game/web_cites/maquette_blender/maquette_commun.py').read())

INNER, BOTTOM = 0.93, -3.2
BIO = {k: (lin(v[0]), lin(v[1])) for k, v in A['biomes'].items()}
rng = random.Random(7)

RUE, PAVE = lin('#a8a39a'), lin('#bdb29c')

verts, faces, cols, mats, attendu = [], [], [], [], []
def face(pts, col, n, mat=0):
    k = len(verts); verts.extend(pts); faces.append(list(range(k, k + len(pts)))); cols.append(col); mats.append(mat); attendu.append(n)

for (q, r), c in CELLS.items():
    x, z, h, bio = c[2], c[3], c[4], c[5]
    top, side = BIO.get(bio, BIO['grass'])
    top = tuple(t * (0.93 + rng.random() * 0.12) for t in top)
    if bio in ('grass', 'meadow') and rng.random() < 0.25: top = mix(top, lin('#c9c95a'), 0.35)
    if (q, r) in VILLE: top = PAVE if VILLE[(q, r)] == 'Bordeaux' else RUE
    if (q, r) in VIGNES: top = mix(top, lin('#9a8457'), 0.75)  # (la terre entre les rangs de vigne)
    eau = 0  # (le fleuve est un ruban, partie 2)
    P = lambda px, pz, py: (px, -pz, py)
    face([P(x + cx * INNER, z + cz * INNER, h) for cx, cz in CORN], top, (0, 0, 1), eau)
    for i in range(6):
        j = (i + 1) % 6; n = CELLS.get((q + DIRS[i][0], r + DIRS[i][1]))
        nh = n[4] if n else BOTTOM; drop = h - nh
        bev = 0.045 if drop > 0.2 else 0.025 if drop > 0.03 else 0
        rim = mix(top, (1, 1, 1), 0.5 if drop > 0.2 else 0.35) if drop > 0.03 and h >= 0 else top
        o0 = P(x + CORN[i][0], z + CORN[i][1], h - bev); o1 = P(x + CORN[j][0], z + CORN[j][1], h - bev)
        a = math.pi / 3 * i; out = (math.cos(a), -math.sin(a), 0)
        face([P(x + CORN[i][0] * INNER, z + CORN[i][1] * INNER, h), P(x + CORN[j][0] * INNER, z + CORN[j][1] * INNER, h), o1, o0], rim, (out[0], out[1], 1), eau)
        if drop > 0.03:
            yb = max(nh - 0.06, BOTTOM)
            face([o0, o1, (o1[0], o1[1], yb), (o0[0], o0[1], yb)], tuple(s * (0.97 if h >= 0 else 0.9) for s in side), out)

me = bpy.data.meshes.new('archipel_piliers')
me.from_pydata(verts, [], faces)
# orientation : chaque face tournée vers sa normale attendue
for p, n in zip(me.polygons, attendu):
    if p.normal.dot(Vector(n)) < 0: p.flip()
me.polygons.foreach_set('material_index', mats)
me.update()
att = me.color_attributes.new('col', 'FLOAT_COLOR', 'CORNER')
lc = np.repeat(np.array([(*c, 1) for c in cols], np.float32), [len(f) for f in faces], axis=0)
att.data.foreach_set('color', lc.ravel())

col = vider_collection('Terrain')
terrain = objet('Archipel_piliers', me, col)

# matériaux : sol (couleur de case, un peu de grain) et fleuve (la Garonne, verte et limoneuse)
m = bpy.data.materials.get('sol') or bpy.data.materials.new('sol'); m.use_nodes = True
N, L = m.node_tree.nodes, m.node_tree.links; N.clear()
out = N.new('ShaderNodeOutputMaterial'); bsdf = N.new('ShaderNodeBsdfPrincipled'); attr = N.new('ShaderNodeVertexColor'); attr.layer_name = 'col'
nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 18; nz.inputs['Detail'].default_value = 6
ramp = N.new('ShaderNodeMath'); ramp.operation = 'MULTIPLY_ADD'; ramp.inputs[1].default_value = 0.25; ramp.inputs[2].default_value = 0.88
mul = N.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs['Factor'].default_value = 1
bump = N.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.15; bump.inputs['Distance'].default_value = 0.02
L.new(nz.outputs['Fac'], ramp.inputs[0]); L.new(attr.outputs['Color'], mul.inputs['A']); L.new(ramp.outputs[0], mul.inputs['B'])
L.new(mul.outputs['Result'], bsdf.inputs['Base Color']); L.new(nz.outputs['Fac'], bump.inputs['Height']); L.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
bsdf.inputs['Roughness'].default_value = 0.85; L.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
riv = mat_simple('fleuve', lin('#6b6a45'), rough=0.06)
terrain.data.materials.append(m); terrain.data.materials.append(riv)

# l'eau : un volume (surface réfractive + absorption) au niveau 0 du jeu
ce = vider_collection('Eau')
bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(900, 900, 3.5), verts=bm.verts); bmesh.ops.translate(bm, vec=(0, 0, -1.75), verts=bm.verts)
me = bpy.data.meshes.new('mer'); bm.to_mesh(me); bm.free()
mer = objet('Mer', me, ce)
w = bpy.data.materials.get('eau') or bpy.data.materials.new('eau'); w.use_nodes = True
N, L = w.node_tree.nodes, w.node_tree.links; N.clear()
out = N.new('ShaderNodeOutputMaterial'); g = N.new('ShaderNodeBsdfPrincipled')
g.inputs['Base Color'].default_value = (1, 1, 1, 1); g.inputs['Transmission Weight'].default_value = 1; g.inputs['IOR'].default_value = 1.333; g.inputs['Roughness'].default_value = 0.02
vol = N.new('ShaderNodeVolumeAbsorption'); vol.inputs['Color'].default_value = (*lin('#4cc0d0'), 1); vol.inputs['Density'].default_value = 0.22
wav = N.new('ShaderNodeTexNoise'); wav.inputs['Scale'].default_value = 3; wav.inputs['Detail'].default_value = 8
bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.05; bp.inputs['Distance'].default_value = 0.02
L.new(wav.outputs['Fac'], bp.inputs['Height']); L.new(bp.outputs['Normal'], g.inputs['Normal'])
# (rayons d'ombre : la surface laisse passer la lumière, sinon le fond du lagon resterait dans l'ombre de l'eau ; l'absorption agit toujours)
lp = N.new('ShaderNodeLightPath'); tr = N.new('ShaderNodeBsdfTransparent'); mx = N.new('ShaderNodeMixShader')
L.new(lp.outputs['Is Shadow Ray'], mx.inputs['Fac']); L.new(g.outputs['BSDF'], mx.inputs[1]); L.new(tr.outputs['BSDF'], mx.inputs[2])
L.new(mx.outputs['Shader'], out.inputs['Surface']); L.new(vol.outputs['Volume'], out.inputs['Volume'])
mer.data.materials.append(w)
# le fond du large, au-delà de la grille du jeu (sinon l'eau donne sur le vide)
bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=450); bmesh.ops.translate(bm, vec=(0, 0, -2.3), verts=bm.verts)
me = bpy.data.meshes.new('fond'); bm.to_mesh(me); bm.free()
objet('Fond_du_large', me, ce).data.materials.append(mat_simple('fond_large', lin(A['biomes']['deep'][0]), rough=0.9))

# le ciel et le soleil du jeu à 11 h (direction relevée dans le moteur : (-0,217 ; 0,642 ; 0,736) en repère three)
sc = bpy.context.scene
world = sc.world or bpy.data.worlds.new('Monde'); sc.world = world; world.use_nodes = True
N, L = world.node_tree.nodes, world.node_tree.links; N.clear()
wo = N.new('ShaderNodeOutputWorld'); bg = N.new('ShaderNodeBackground'); sky = N.new('ShaderNodeTexSky')
soleil_dir = Vector((-0.217, -0.736, 0.642)).normalized()
try:
    sky.sky_type = 'MULTIPLE_SCATTERING'
except Exception:
    pass
sky.sun_disc = False; sky.sun_elevation = math.asin(soleil_dir.z); sky.sun_rotation = math.atan2(soleil_dir.x, soleil_dir.y)
bg.inputs['Strength'].default_value = 0.07
L.new(sky.outputs['Color'], bg.inputs['Color']); L.new(bg.outputs['Background'], wo.inputs['Surface'])
cl = vider_collection('Lumiere')
sun = bpy.data.lights.get('Soleil') or bpy.data.lights.new('Soleil', 'SUN')
sun.energy = 3.5; sun.color = lin('#ffeecb'); sun.angle = math.radians(1.2)
so = objet('Soleil', sun, cl); so.rotation_euler = soleil_dir.to_track_quat('Z', 'Y').to_euler()

# les caméras du jeu : même position, même orientation, champ vertical de 30°
cc = vider_collection('Cameras')
qC = Quaternion((1, 0, 0), math.radians(90))
for vue in CAMS['vues']:
    cam = bpy.data.cameras.get('cam_' + vue['nom']) or bpy.data.cameras.new('cam_' + vue['nom'])
    cam.sensor_fit = 'VERTICAL'; cam.angle_y = math.radians(CAMS['fov_vertical_deg']); cam.clip_start = 0.5; cam.clip_end = 2000
    o = objet('Cam_' + vue['nom'], cam, cc)
    px, py, pz = vue['pos']; qx, qy, qz, qw = vue['quat']
    o.location = (px, -pz, py); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = qC @ Quaternion((qw, qx, qy, qz))
sc.camera = bpy.data.objects['Cam_bordeaux_ile']
sc.render.resolution_x, sc.render.resolution_y = 1280, 720
result = {'faces': len(faces), 'villes': len(VILLE)}
