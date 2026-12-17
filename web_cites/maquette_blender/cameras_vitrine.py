# Les caméras de la vitrine des quartiers (scene_vitrine/cameras.json, relevées par vitrine.mjs) : même position, même orientation,
# même champ que le jeu ; le flou de bord du jeu en vraie profondeur de champ, mise au point sur le quartier. Chaque caméra porte le
# brouillard et la brume basse de sa vue (lus par rendre.py) ; les animaux de chaque vue (posés par le jeu autour du point visé) vont
# dans une collection Faune_<vue>, que rendre.py ne montre qu'à cette vue.
import bpy, json, math
import numpy as np
from mathutils import Quaternion, Matrix
MAQ = '/Users/pilou/Desktop/IA/web_game/web_cites/maquette_blender/'
DIR = MAQ + 'scene_vitrine/'
sc = bpy.context.scene
def collection(nom, parent=sc.collection):
    c = bpy.data.collections.get(nom) or bpy.data.collections.new(nom)
    if c.name not in parent.children: parent.children.link(c)
    for o in list(c.objects): bpy.data.objects.remove(o, do_unlink=True)
    return c
col = collection('Cameras_vitrine')
qC = Quaternion((1, 0, 0), math.radians(90))
C = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))  # (repère du jeu, y en haut → Blender, z en haut)
VUES = json.load(open(DIR + 'cameras.json'))
for v in VUES:
    cam = bpy.data.cameras.get('cam_' + v['nom']) or bpy.data.cameras.new('cam_' + v['nom'])
    cam.sensor_fit = 'VERTICAL'; cam.angle_y = math.radians(v['fov']); cam.clip_start = 0.2; cam.clip_end = 2000
    o = bpy.data.objects.new('Cam_' + v['nom'], cam); col.objects.link(o)
    px, py, pz = v['pos']; qx, qy, qz, qw = v['quat']
    o.location = (px, -pz, py); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = qC @ Quaternion((qw, qx, qy, qz))
    cam.dof.use_dof = True; cam.dof.focus_distance = v.get('foc', 5.0); cam.dof.aperture_fstop = 2.8  # (le rig vise le quartier)
    for k in ('fog_pres', 'fog_loin', 'foc', 'hfog', 'hfog_haut'):
        if k in v: o[k] = v[k]

# ── les animaux : une forme par espèce (ambiance.json), posée par vue
AMB = json.load(open(DIR + 'ambiance.json'))
mat = bpy.data.materials.get('jeu_faune') or bpy.data.materials.new('jeu_faune'); mat.use_nodes = True
nt = mat.node_tree; nt.nodes.clear(); pr = nt.nodes.new('ShaderNodeBsdfPrincipled'); nt.links.new(pr.outputs[0], nt.nodes.new('ShaderNodeOutputMaterial').inputs[0]); at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'col'
nt.links.new(at.outputs['Color'], pr.inputs['Base Color']); pr.inputs['Roughness'].default_value = 0.9
formes = {}
for nom, b in AMB['betes'].items():
    p = np.array(b['pos'], np.float32).reshape(-1, 3); c = np.array(b['col'], np.float32).reshape(-1, 3)
    me = bpy.data.meshes.get('faune_' + nom)
    if me: bpy.data.meshes.remove(me)
    me = bpy.data.meshes.new('faune_' + nom); n = len(p)
    me.vertices.add(n); me.vertices.foreach_set('co', np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1).ravel())
    me.loops.add(n); me.loops.foreach_set('vertex_index', np.arange(n, dtype=np.int32))
    me.polygons.add(n // 3); me.polygons.foreach_set('loop_start', np.arange(0, n, 3, dtype=np.int32)); me.polygons.foreach_set('loop_total', np.full(n // 3, 3, np.int32))
    ca = me.color_attributes.new('col', 'FLOAT_COLOR', 'CORNER'); ca.data.foreach_set('color', np.concatenate([c, np.ones((n, 1), np.float32)], 1).ravel())
    me.update(); me.materials.append(mat); formes[nom] = me
for c in [c for c in bpy.data.collections if c.name.startswith('Faune_')]:
    for o in list(c.objects): bpy.data.objects.remove(o, do_unlink=True)
    bpy.data.collections.remove(c)
racine = collection('Faune')
n_betes = 0
for v in VUES:
    if not v.get('faune'): continue
    cf = collection('Faune_' + v['nom'], racine); cf.hide_render = True
    for f in v['faune']:
        M = np.array(f['mats'], np.float64).reshape(-1, 4, 4)  # (colonne par colonne, comme three.js)
        for i, m in enumerate(M):
            o = bpy.data.objects.new(f'faune_{v["nom"]}_{f["nom"]}_{i}', formes[f['nom']]); cf.objects.link(o)
            o.matrix_world = C @ Matrix(m.T.tolist()) @ C.inverted(); n_betes += 1
print('caméras', len(VUES), 'animaux', n_betes)
