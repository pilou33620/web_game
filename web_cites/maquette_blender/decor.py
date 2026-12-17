# Décor commun aux rendus Blender : la mer (volume réfractif au niveau 0 du jeu), le fond du large, le ciel et le soleil du jeu à 11 h, les caméras du jeu.
exec(open('/Users/pilou/Desktop/IA/web_game/web_cites/maquette_blender/maquette_commun.py').read())
# l'eau : la surface au niveau 0, coloriée comme dans le jeu (EAU_GLSL de Terrain.js) d'après ses textures exportées :
# profondeur (R), eau abritée brune (G) ; distance à la côte (liseré d'écume). Repère du jeu : duv = (x, z) / (2E) + 0,5.
ce = vider_collection('Eau')
D = '/Users/pilou/Desktop/IA/web_game/web_cites/maquette_blender/scene_jeu/'; E = 157.15252187363006
def image_brute(nom, fichier, n, canaux):
    im = bpy.data.images.get(nom) or bpy.data.images.new(nom, n, n, alpha=True, float_buffer=False)
    im.colorspace_settings.name = 'Non-Color'
    a = np.frombuffer(open(D + fichier, 'rb').read(), np.uint8).reshape(n * n, canaux).astype(np.float32) / 255
    px = np.ones((n * n, 4), np.float32); px[:, :canaux] = a
    if canaux == 1: px[:, 1] = px[:, 2] = a[:, 0]
    im.pixels.foreach_set(px.ravel()); im.update(); im.pack(); return im
prof, cote = image_brute('eau_profondeur', 'profondeur_256.rgba', 256, 4), image_brute('eau_cote', 'cote_1024.r', 1024, 1)
bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=450)
me = bpy.data.meshes.new('mer'); bm.to_mesh(me); bm.free()
mer = objet('Mer', me, ce)
import importlib.util
_s = importlib.util.spec_from_file_location('noeuds', '/Users/pilou/Desktop/IA/web_game/web_cites/maquette_blender/noeuds.py'); nd = importlib.util.module_from_spec(_s); _s.loader.exec_module(nd)
def lin3(h): return tuple(lin(h))
import os
_amb = '/Users/pilou/Desktop/IA/web_game/web_cites/maquette_blender/' + globals().get('SCENE', 'scene_jeu') + '/ambiance.json'  # (SCENE : le dossier de l'export)
AMB = json.load(open(_amb)) if os.path.exists(_amb) else {}
T = AMB.get('temps', 915.288)  # (l'heure des vagues : uTime au moment de l'export)
NUAGES, OMBRE_NUAGES = tuple(AMB.get('nuages', (-7.184, 14.353))), AMB.get('ombreNuages', 0.21)
HOR, ZEN, GND, SUNC = lin3('#afd0f3'), lin3('#4e8fe9'), lin3('#848a70'), lin3('#ffffee')
SOL3 = (-0.217, 0.642, 0.736); _l = math.sqrt(sum(a * a for a in SOL3)); SOL3 = tuple(a / _l for a in SOL3)

def eau_du_jeu(mat, prof=None, cote=None, couleur=None):
    """La mer de Terrain.js (EAU_GLSL, niveau d'eau 1) : couleur selon la profondeur, écume des côtes, moutons, vaguelettes, ciel et nuages
    reflétés, scintillement du soleil ; sans textures (rivières) : une eau peu profonde de la couleur donnée."""
    mat.use_nodes = True; nt = mat.node_tree; nt.nodes.clear(); b = nd.Nd(nt)
    pos = b.geo('Position'); xz = b.v3(pos.x, -pos.y); X3, Z3 = pos.x, -pos.y
    if prof:
        uv = b.v3(pos.x * (1 / (2 * E)) + 0.5, -pos.y * (1 / (2 * E)) + 0.5)
        tp = b.node('ShaderNodeTexImage', image=prof, interpolation='Linear', extension='EXTEND'); b.put(tp.inputs[0], uv)
        tc = b.node('ShaderNodeTexImage', image=cote, interpolation='Linear', extension='EXTEND'); b.put(tc.inputs[0], uv)
        dt = nd.X(b, tp.outputs['Color'], 'v'); depth, mud = dt.x, dt.y; dl = nd.X(b, tc.outputs['Color'], 'v').x * 1.25 - 0.25
        peu, fond = lin3('#5bd9d0'), lin3('#2d65b8')
        wc = b.mix(peu, fond, b.ss(0.03, 0.6, depth))
        wc = b.mix(wc, (fond[0] * 0.7, fond[1] * 0.85, fond[2]), b.ss(0.6, 1.0, depth) * 0.6)
        wc = b.mix(wc, lin3('#9a5236'), b.min(mud * 1.15, 1.0))
    else:
        depth, mud, dl, wc = 0.12, 0.0, 1.0, couleur
    n1 = b.vnoise(xz * 2.6 + (T * 0.35, T * 0.21, 0)); n2 = b.vnoise(xz * 5.3 - (T * 0.27, -T * 0.31, 0))
    shore = 1.0 - b.ss(0.0, 0.11, depth); marais = b.ss(0.82, 1.0, mud)
    foam = b.ss(0.62, 0.8, n1 * 0.6 + n2 * 0.4) * shore * (1.0 - marais)
    flecks = b.ss(0.9, 0.97, b.vnoise(xz * 1.1 + (T * 0.12, T * 0.05, 0))) * 0.72 * b.ss(0.2, 0.6, depth)
    if prof:
        flecks = flecks + b.ss(0.8, 0.92, b.vnoise(xz * 1.9 + (T * 0.1, T * 0.06, 0)) * (0.75 + 0.25 * n2)) * mud * (1.0 - marais) * (1.0 - b.ss(0.05, 0.4, depth)) * b.ss(0.0, 0.03, depth) * 1.3
        lis = (1.0 - b.ss(0.03, 0.1 + 0.12 * n2, dl)) * 0.95 + (1.0 - b.ss(0.0, 0.3, dl)) * 0.25 * n1
        rou = b.fract(dl * 2.2 + T * 0.3 + n1 * 0.35)
        rou = b.ss(0.0, 0.05, rou) * (1.0 - b.ss(0.05, 0.2, rou)) * (1.0 - b.ss(0.1, 0.8, dl)) * b.ss(0.35, 0.6, n1 * 0.6 + n2 * 0.4)
        foam = b.max(foam, b.min(lis + rou * 0.8, 1.0) * (1.0 - marais) * (1.0 - 0.6 * mud))
    col = b.mix(wc, (1, 1, 1), b.clamp(foam * 0.85 + flecks * 0.6))
    alpha = b.max(b.max(b.mix(0.28, 0.97, b.ss(0.0, 0.55, depth)), foam), b.min(mud * 1.2, 1.0) * b.mix(0.5, 0.93, b.ss(0.0, 0.45, depth))) if prof else 0.85
    col = col * (1.0 - b.cloud(xz, NUAGES, OMBRE_NUAGES) * 0.4)
    # la surface : houle et six trains de vaguelettes (effacés quand ils tombent sous quelques pixels, comme dans le jeu)
    dnx = b.sin(X3 * 1.7 + T * 1.3) * 0.5 + b.sin(X3 * 3.1 - Z3 * 2.3 + T * 2.1) * 0.35
    dnz = b.cos(Z3 * 1.9 + T * 1.1) * 0.5 + b.sin(Z3 * 2.7 + X3 * 1.3 - T * 1.7) * 0.35
    px = b.camera('View Z Depth') * (2 * math.tan(math.radians(15)) / 720)
    p = xz + b.v3(b.vnoise(xz * 0.35), b.vnoise(xz * 0.35 + (9, 9, 0))) * 2.5
    sx, sz, f = 0.0, 0.0, 1.9
    for k in range(6):
        a = k * 2.39996 + 0.5; d = (math.cos(a), math.sin(a))
        w = b.cos((p.x * d[0] + p.y * d[1]) * f + T * math.sqrt(f) * 1.6 + k * 1.7) * b.ss(3.0, 9.0, (6.2832 / f) / px) * (1 / (1 + k * 0.3))
        sx, sz = sx + w * d[0], sz + w * d[1]; f *= 1.55
    kv = 0.1 * 1.18 * (1.0 - 0.8 * marais)
    n3 = b.normalize(b.v3(dnx * (0.09 * 1.18) + sx * kv, 1.0, dnz * (0.09 * 1.18) + sz * kv))
    nB = b.v3(n3.x, -n3.z, n3.y)
    # lumière du jeu : l'eau éclairée (diffuse, sa couleur propre en plus), puis le ciel reflété selon Fresnel, puis le soleil
    pr = b.node('ShaderNodeBsdfPrincipled'); b.put(pr.inputs['Base Color'], col); b.put(pr.inputs['Normal'], nB)
    pr.inputs['Roughness'].default_value = 0.5; pr.inputs['Specular IOR Level'].default_value = 0.0
    b.put(pr.inputs['Emission Color'], col); pr.inputs['Emission Strength'].default_value = 0.32
    V = b.normalize(b.geo('Incoming'))
    fres = b.pow(1.0 - b.clamp(b.dot(nB, V)), 4.0)
    dv = V * -1.0; r = dv - nB * (b.dot(dv, nB) * 2.0)
    y = b.max(r.z, 0.03)
    ciel = b.mix(HOR, ZEN, b.pow(b.ss(0.0, 0.5, y), 0.7))
    nu = b.cloud(xz + b.v3(r.x, -r.y) * (14.0 / y), NUAGES, OMBRE_NUAGES)
    refl = b.mix(ciel, tuple(h * 1.2 + 0.03 for h in HOR), nu * 0.35) * 1.08
    rk = 0.08 + 0.92 * fres
    kr = rk * (0.8 - 0.45 * mud) * (1.0 - b.min(foam, 1.0) * 0.8)
    alpha = b.max(alpha, rk * 0.9)
    sp = b.pow(b.max(b.dot(r, (SOL3[0], -SOL3[2], SOL3[1])), 0.0), 140.0)
    spark = b.ss(0.5, 0.9, b.vnoise(xz * 7.0 + (T * 0.9, T * 0.9, 0)))
    glint = b.op('*', SUNC, sp * (0.5 + spark * 1.8) * (1.0 - mud * 0.7))
    alpha = b.max(alpha, b.min(sp * 2.0, 1.0))
    er = b.node('ShaderNodeEmission'); b.put(er.inputs['Color'], refl)
    m1 = b.node('ShaderNodeMixShader'); b.put(m1.inputs[0], kr); b.L.new(pr.outputs[0], m1.inputs[1]); b.L.new(er.outputs[0], m1.inputs[2])
    eg = b.node('ShaderNodeEmission'); b.put(eg.inputs['Color'], glint)
    ad = b.node('ShaderNodeAddShader'); b.L.new(m1.outputs[0], ad.inputs[0]); b.L.new(eg.outputs[0], ad.inputs[1])
    # brouillard du jeu (sur l'eau même ; ce qu'on voit au travers a le sien) ; atmosGLSL('vWPos', 0.3) : un tiers de la brume basse
    wp = b.v3(pos.x, pos.z, -pos.y)
    fo = b.ss(b.scene('fog_pres'), b.scene('fog_loin'), b.camera('View Z Depth'))
    hf = b.clamp((1.0 - b.ss(-0.15, b.scene('hfog_haut'), wp.y)) * b.scene('hfog') * (0.3 + 1.1 * b.ss(0.3, 0.75, b.vnoise(xz * 0.09 + (T * 0.02, T * 0.013, 0.0)))) * 0.3, 0.0, 0.9)
    kf = (1.0 - (1.0 - fo) * (1.0 - hf)) * b.chemin('Is Camera Ray')
    ef = b.node('ShaderNodeEmission'); ef.inputs['Color'].default_value = (*lin3('#afcff1'), 1)
    m2 = b.node('ShaderNodeMixShader'); b.put(m2.inputs[0], kf); b.L.new(ad.outputs[0], m2.inputs[1]); b.L.new(ef.outputs[0], m2.inputs[2])
    # transparence (le fond du lagon se voit près des côtes) ; les rayons d'ombre passent : l'eau n'assombrit pas son fond
    tr = b.node('ShaderNodeBsdfTransparent'); m3 = b.node('ShaderNodeMixShader'); out = b.node('ShaderNodeOutputMaterial')
    b.put(m3.inputs[0], alpha * (1.0 - b.chemin('Is Shadow Ray'))); b.L.new(tr.outputs[0], m3.inputs[1]); b.L.new(m2.outputs[0], m3.inputs[2])
    b.L.new(m3.outputs[0], out.inputs['Surface'])
    return mat

w = bpy.data.materials.get('eau') or bpy.data.materials.new('eau'); w.pass_index = 1  # (la passe des arêtes ignore la mer, transparente dans le jeu)
mer.data.materials.append(eau_du_jeu(w, prof, cote))
# le fond sombre sous la mer, comme le jeu (sans éclairage : #0d2a4a)
bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=450); bmesh.ops.translate(bm, vec=(0, 0, -2.3), verts=bm.verts)
me = bpy.data.meshes.new('fond'); bm.to_mesh(me); bm.free()
fm = bpy.data.materials.get('fond_large') or bpy.data.materials.new('fond_large'); fm.use_nodes = True; fm.pass_index = 1; fm.node_tree.nodes.clear()
_e = fm.node_tree.nodes.new('ShaderNodeEmission'); _e.inputs['Color'].default_value = (*lin3('#0d2a4a'), 1)
_o = fm.node_tree.nodes.new('ShaderNodeOutputMaterial'); fm.node_tree.links.new(_e.outputs[0], _o.inputs[0])
objet('Fond_du_large', me, ce).data.materials.append(fm)

# le ciel du jeu (Ambiance.js à 11 h) : à la caméra, le dégradé de l'horizon au zénith ; pour l'éclairage, le ciel cuit en PMREM du jeu
# (dégradé au-dessus d'un sol d'herbe, intensité 0,6) plus la lumière d'hémisphère qu'il garde (1,926 × 0,25 / π : ciel #c8c9ff, sol #b2aaa2)
sc = bpy.context.scene
world = sc.world or bpy.data.worlds.new('Monde'); sc.world = world; world.use_nodes = True; world.node_tree.nodes.clear()
b = nd.Nd(world.node_tree)
tco = b.node('ShaderNodeTexCoord'); dz = b.normalize(nd.X(b, tco.outputs['Generated'], 'v')).z
haut = b.mix(HOR, ZEN, b.pow(b.ss(0.0, 0.6, dz), 0.7))
bas = b.mix(tuple(h * 0.8 for h in HOR), GND, b.ss(0.0, -0.25, dz))
dessus = b.gt(dz, 0.0)
env = b.mix(bas, haut, dessus)
hemi = b.mix(lin3('#b2aaa2'), lin3('#c8c9ff'), dessus)
eclair = env * 0.6 + hemi * (1.926 * 0.25 / math.pi)
fondc = b.mix(eclair, haut, b.chemin('Is Camera Ray'))
bg = b.node('ShaderNodeBackground'); b.put(bg.inputs['Color'], fondc); bg.inputs['Strength'].default_value = 1
wo = b.node('ShaderNodeOutputWorld'); b.L.new(bg.outputs[0], wo.inputs['Surface'])
soleil_dir = Vector((SOL3[0], -SOL3[2], SOL3[1]))
cl = vider_collection('Lumiere')
sun = bpy.data.lights.get('Soleil') or bpy.data.lights.new('Soleil', 'SUN')
sun.energy = 3.0 * 1.15; sun.color = lin('#ffeecb'); sun.angle = math.radians(2.0)  # (sunI × 1,15 avec l'éclairage d'environnement)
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
    flou = {'bordeaux_ile': (34, 2.0), 'bordeaux_centre': (15, 0.9)}.get(vue['nom'])  # (le flou de bord du jeu, en vraie profondeur de champ : mise au point sur la cible de la caméra)
    cam.dof.use_dof = bool(flou)
    if flou: cam.dof.focus_distance, cam.dof.aperture_fstop = flou
# les gros plans propres à Blender (cible, position ; objectif 35 mm, mise au point sur la cible)
for nom, (cible, pos_) in {'gros_plan_centre': ((-36.4, -30.0, 0.9), (-32.6, -35.2, 3.0)),
                           'gros_plan_quartiers': ((-31.0, -35.5, 0.6), (-27.9, -39.8, 3.4)),
                           'gros_plan_cote': ((-41.0, -27.5, 0.5), (-45.0, -32.2, 2.4))}.items():
    cam = bpy.data.cameras.get('cam_' + nom) or bpy.data.cameras.new('cam_' + nom)
    cam.lens = 35; cam.clip_start = 0.05; cam.dof.use_dof = True; cam.dof.aperture_fstop = 1.4
    o = objet('Cam_' + nom, cam, cc); o.location = pos_
    d = Vector(cible) - Vector(pos_); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('-Z', 'Y'); cam.dof.focus_distance = d.length
sc.camera = bpy.data.objects['Cam_bordeaux_ile']
sc.render.resolution_x, sc.render.resolution_y = 1280, 720
