# Outils communs de la maquette Blender (chargés par les autres scripts avec exec).
# Repère : le jeu est en (x, h, z) avec y vers le haut ; Blender en (x, -z, h) avec z vers le haut.
import bpy, bmesh, json, math, random
import numpy as np
from mathutils import Vector, Quaternion, Matrix

DIR = '/Users/pilou/Desktop/IA/web_game/web_cites/maquette_blender/'
A = json.load(open(DIR + 'archipel.json'))
CAMS = json.load(open(DIR + 'cameras_jeu.json'))
SQ3 = math.sqrt(3)
DIRS = [(1, 0), (0, 1), (-1, 1), (-1, 0), (0, -1), (1, -1)]
CORN = [(math.cos(math.radians(60 * i - 30)), math.sin(math.radians(60 * i - 30))) for i in range(6)]
CELLS = {(c[0], c[1]): c for c in A['cells']}  # q, r, x, z, h, biome, fleuve, île
ILES = A['iles']
BDX = next(v for v in ILES if v['nom'] == 'Bordeaux')
BDX_Q, BDX_R = BDX['centre'][3], BDX['centre'][4]


def lin(h):
    """'#rrggbb' (sRGB) -> couleur linéaire."""
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def mix(a, b, t): return tuple(x + (y - x) * t for x, y in zip(a, b))
def hdist(q, r, q2, r2): return (abs(q - q2) + abs(q + r - q2 - r2) + abs(r - r2)) // 2
def pos(c, dz=0.0): return Vector((c[2], -c[3], c[4] + dz))  # centre d'une case, en Blender


def collection(nom):
    col = bpy.data.collections.get(nom) or bpy.data.collections.new(nom)
    if col.name not in bpy.context.scene.collection.children: bpy.context.scene.collection.children.link(col)
    return col


def vider_collection(nom):
    col = bpy.data.collections.get(nom)
    if not col: return collection(nom)
    for o in list(col.objects): bpy.data.objects.remove(o, do_unlink=True)
    return col


def objet(nom, me, col, loc=(0, 0, 0), rz=0.0):
    o = bpy.data.objects.new(nom, me); o.location = loc; o.rotation_euler = (0, 0, rz); col.objects.link(o); return o


def mat_simple(nom, couleur, rough=0.6, metal=0.0, **extra):
    m = bpy.data.materials.get(nom) or bpy.data.materials.new(nom)
    m.use_nodes = True; N = m.node_tree.nodes
    b = next((n for n in N if n.type == 'BSDF_PRINCIPLED'), None)
    if not b:
        N.clear(); b = N.new('ShaderNodeBsdfPrincipled'); o = N.new('ShaderNodeOutputMaterial'); m.node_tree.links.new(b.outputs['BSDF'], o.inputs['Surface'])
    b.inputs['Base Color'].default_value = (*couleur, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    for k, v in extra.items(): b.inputs[k].default_value = v
    return m


def mesh_numpy(nom, verts, tris, mat_idx=None, attrs=None):
    """Maillage triangulé depuis des tableaux numpy (verts N×3, tris M×3) ; attrs : {nom: valeurs par face}."""
    me = bpy.data.meshes.new(nom)
    me.vertices.add(len(verts)); me.vertices.foreach_set('co', verts.astype(np.float32).ravel())
    me.loops.add(len(tris) * 3); me.loops.foreach_set('vertex_index', tris.astype(np.int32).ravel())
    me.polygons.add(len(tris)); me.polygons.foreach_set('loop_start', np.arange(0, len(tris) * 3, 3, dtype=np.int32))
    if mat_idx is not None: me.polygons.foreach_set('material_index', mat_idx.astype(np.int32))
    me.update(calc_edges=True); me.validate()
    for k, v in (attrs or {}).items():
        a = me.attributes.new(k, 'FLOAT', 'FACE'); a.data.foreach_set('value', v.astype(np.float32))
    return me


def gabarit(bm):
    """bmesh -> (verts, tris, faces->index de matériau) triangulés, pour l'instanciation numpy."""
    bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.verts.index_update(); bm.normal_update()
    v = np.array([x.co[:] for x in bm.verts]); t = np.array([[x.index for x in f.verts] for f in bm.faces]); m = np.array([f.material_index for f in bm.faces])
    bm.free(); return v, t, m


def instancier(gab, places):
    """places : liste de (x, y, z, rz, sx, sy, sz, var). Rend verts, tris, mat, var concaténés."""
    v0, t0, m0 = gab; n = len(places)
    if not n: return np.zeros((0, 3)), np.zeros((0, 3), int), np.zeros(0, int), np.zeros(0)
    P = np.array(places, dtype=np.float64)
    c, s = np.cos(P[:, 3]), np.sin(P[:, 3])
    loc = v0[None] * P[:, None, 4:7]
    x = loc[..., 0] * c[:, None] - loc[..., 1] * s[:, None]; y = loc[..., 0] * s[:, None] + loc[..., 1] * c[:, None]
    V = np.stack([x + P[:, None, 0], y + P[:, None, 1], loc[..., 2] + P[:, None, 2]], -1).reshape(-1, 3)
    T = (t0[None] + (np.arange(n) * len(v0))[:, None, None]).reshape(-1, 3)
    return V, T, np.tile(m0, n), np.repeat(P[:, 7], len(t0))


def fusionner(parts):
    V, T, M, R, off = [], [], [], [], 0
    for v, t, m, r in parts:
        V.append(v); T.append(t + off); M.append(m); R.append(r); off += len(v)
    return np.concatenate(V), np.concatenate(T), np.concatenate(M), np.concatenate(R)


# Les cases de ville (rayon R autour de chaque centre, sur la terre constructible) et les vignobles de l'île de Bordeaux
VILLE = {}
for v in ILES:
    if not v['centre']: continue
    q0, r0 = v['centre'][3], v['centre'][4]
    for (q, r), c in CELLS.items():
        if 0 <= c[4] <= 0.5 and not c[6] and c[5] != 'beach' and hdist(q, r, q0, r0) <= v['R']: VILLE[(q, r)] = v['nom']
_rv = random.Random('vignes')
VIGNES = {k for k, c in sorted(CELLS.items()) if c[7] == ILES.index(BDX) and c[5] in ('grass', 'meadow') and not c[6] and c[4] >= 0.05
          and hdist(k[0], k[1], BDX_Q, BDX_R) >= 4 and _rv.random() < 0.5}
# trois châteaux viticoles : des cases libres au milieu des vignes
CHATEAUX = [k for k, c in sorted(CELLS.items()) if k not in VIGNES and c[7] == ILES.index(BDX) and c[5] in ('grass', 'meadow') and not c[6] and c[4] >= 0.05
            and hdist(k[0], k[1], BDX_Q, BDX_R) >= 4 and sum((k[0] + d[0], k[1] + d[1]) in VIGNES for d in DIRS) >= 3][:3]
