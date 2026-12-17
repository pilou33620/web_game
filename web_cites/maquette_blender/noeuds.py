# Écrire des nœuds de shader Blender comme du GLSL : les shaders du jeu (shared.js, Terrain.js) se recopient presque ligne à ligne.
#   b = Nd(mat.node_tree) ; p = b.geo('Position') ; c = b.mix(c, c * (1.32, 1.26, 0.7), b.ss(0.5, 0.95, f)) ...
# Une expression est un X (une prise de sortie, flottante 'f' ou vectorielle 'v') ; les nombres et triplets restent des constantes Python
# tant qu'ils ne rencontrent pas de nœud (calculées sans nœud).
import bpy, math

OPS = {'+': 'ADD', '-': 'SUBTRACT', '*': 'MULTIPLY', '/': 'DIVIDE'}
PY = {'+': lambda a, b: a + b, '-': lambda a, b: a - b, '*': lambda a, b: a * b, '/': lambda a, b: a / b if b else 0.0}


class X:
    __slots__ = ('b', 's', 'k', '_sep')
    def __init__(s, b, sock, k): s.b, s.s, s.k, s._sep = b, sock, k, None
    def __add__(s, o): return s.b.op('+', s, o)
    def __radd__(s, o): return s.b.op('+', o, s)
    def __sub__(s, o): return s.b.op('-', s, o)
    def __rsub__(s, o): return s.b.op('-', o, s)
    def __mul__(s, o): return s.b.op('*', s, o)
    def __rmul__(s, o): return s.b.op('*', o, s)
    def __truediv__(s, o): return s.b.op('/', s, o)
    def __rtruediv__(s, o): return s.b.op('/', o, s)
    def __neg__(s): return s.b.op('*', s, -1.0)
    @property
    def x(s): return s.b.comp(s, 0)
    @property
    def y(s): return s.b.comp(s, 1)
    @property
    def z(s): return s.b.comp(s, 2)


def _f(v): return isinstance(v, (int, float)) or (isinstance(v, X) and v.k == 'f')
def _c(v): return not isinstance(v, X)
def _t(v): return tuple(float(a) for a in v) if isinstance(v, (tuple, list)) else (float(v),) * 3


def sortie(n, ident):
    return next(s for s in n.outputs if s.identifier == ident)


def entree(n, ident):
    return next(s for s in n.inputs if s.identifier == ident)


class Nd:
    def __init__(s, nt): s.nt, s.N, s.L = nt, nt.nodes, nt.links

    def node(s, t, **kw):
        n = s.N.new(t)
        for k, v in kw.items(): setattr(n, k, v)
        return n

    def put(s, sock, v):
        if isinstance(v, X): s.L.new(v.s, sock)
        elif sock.type in ('VECTOR', 'RGBA'):
            t = _t(v); sock.default_value = t + (1.0,) if sock.type == 'RGBA' else t
        else: sock.default_value = float(v)

    def vec(s, v):
        if isinstance(v, X) and v.k == 'v': return v
        if _c(v): return _t(v)
        return s.v3(v, v, v)

    # ── opérations
    def op(s, o, a, b):
        if _c(a) and _c(b):
            if _f(a) and _f(b): return PY[o](float(a), float(b))
            return tuple(PY[o](x, y) for x, y in zip(_t(a), _t(b)))
        if _f(a) and _f(b): return s.math(OPS[o], a, b)
        if o == '*' and _f(a): a, b = b, a
        if o == '*' and _f(b):
            n = s.node('ShaderNodeVectorMath', operation='SCALE'); s.put(n.inputs[0], s.vec(a)); s.put(entree(n, 'Scale'), b)
            return X(s, n.outputs[0], 'v')
        if o == '/' and _f(b): return s.op('*', a, s.op('/', 1.0, b))
        return s.vmath(OPS[o], s.vec(a), s.vec(b))

    def math(s, op, *a):
        n = s.node('ShaderNodeMath', operation=op)
        for i, v in enumerate(a): s.put(n.inputs[i], v)
        return X(s, n.outputs[0], 'f')

    def vmath(s, op, *a, sortie_='Vector'):
        n = s.node('ShaderNodeVectorMath', operation=op)
        for i, v in enumerate(a): s.put(n.inputs[i], v)
        return X(s, n.outputs[sortie_], 'v' if sortie_ == 'Vector' else 'f')

    def un(s, fop, vop, pyf, a):
        if _c(a): return pyf(a) if _f(a) else tuple(pyf(x) for x in _t(a))
        return s.math(fop, a) if a.k == 'f' else s.vmath(vop, a)

    def floor(s, a): return s.un('FLOOR', 'FLOOR', math.floor, a)
    def fract(s, a): return s.un('FRACT', 'FRACTION', lambda x: x - math.floor(x), a)
    def abs(s, a): return s.un('ABSOLUTE', 'ABSOLUTE', abs, a)
    def sin(s, a): return s.un('SINE', 'SINE', math.sin, a)
    def cos(s, a): return s.un('COSINE', 'COSINE', math.cos, a)
    def sqrt(s, a): return s.math('SQRT', a) if not _c(a) else math.sqrt(max(a, 0))

    def bi(s, fop, vop, pyf, a, b):
        if _c(a) and _c(b): return pyf(a, b) if _f(a) and _f(b) else tuple(pyf(x, y) for x, y in zip(_t(a), _t(b)))
        return s.math(fop, a, b) if _f(a) and _f(b) else s.vmath(vop, s.vec(a), s.vec(b))

    def min(s, a, b): return s.bi('MINIMUM', 'MINIMUM', min, a, b)
    def max(s, a, b): return s.bi('MAXIMUM', 'MAXIMUM', max, a, b)
    def pow(s, a, b): return s.math('POWER', a, b) if not (_c(a) and _c(b)) else a ** b
    def clamp(s, a, lo=0.0, hi=1.0):
        if lo == 0.0 and hi == 1.0 and isinstance(a, X) and a.k == 'f':
            n = s.node('ShaderNodeClamp'); s.put(n.inputs[0], a); return X(s, n.outputs[0], 'f')
        return s.min(s.max(a, lo), hi)
    def step(s, e, x): return s.math('GREATER_THAN', x, e) if not (_c(e) and _c(x)) else float(x > e)  # (x ≥ e, à l'égalité près)
    def gt(s, a, b): return s.math('GREATER_THAN', a, b)
    def lt(s, a, b): return s.math('LESS_THAN', a, b)

    def ss(s, a, b, x):  # smoothstep(a, b, x), flottant
        if _c(x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
        n = s.node('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP', clamp=True)
        s.put(n.inputs[0], x); s.put(n.inputs[1], a); s.put(n.inputs[2], b); s.put(n.inputs[3], 0.0); s.put(n.inputs[4], 1.0)
        return X(s, n.outputs[0], 'f')

    def mix(s, a, b, t):  # mix(a, b, t) du GLSL (t flottant, non borné)
        if _c(t) and t == 0: return a
        if _c(t) and t == 1: return b
        if _f(a) and _f(b):
            n = s.node('ShaderNodeMix', data_type='FLOAT', clamp_factor=False)
            s.put(entree(n, 'Factor_Float'), t); s.put(entree(n, 'A_Float'), a); s.put(entree(n, 'B_Float'), b)
            return X(s, sortie(n, 'Result_Float'), 'f')
        n = s.node('ShaderNodeMix', data_type='VECTOR', clamp_factor=False)
        s.put(entree(n, 'Factor_Float'), t); s.put(entree(n, 'A_Vector'), s.vec(a)); s.put(entree(n, 'B_Vector'), s.vec(b))
        return X(s, sortie(n, 'Result_Vector'), 'v')

    def dot(s, a, b): return s.vmath('DOT_PRODUCT', s.vec(a), s.vec(b), sortie_='Value')
    def length(s, a): return s.vmath('LENGTH', a, sortie_='Value')
    def normalize(s, a): return s.vmath('NORMALIZE', a)
    def cross(s, a, b): return s.vmath('CROSS_PRODUCT', s.vec(a), s.vec(b))

    def v3(s, x, y, z=0.0):
        if _c(x) and _c(y) and _c(z): return (float(x), float(y), float(z))
        n = s.node('ShaderNodeCombineXYZ')
        for i, v in enumerate((x, y, z)): s.put(n.inputs[i], v)
        return X(s, n.outputs[0], 'v')

    def comp(s, v, i):
        if _c(v): return _t(v)[i]
        if v._sep is None:
            v._sep = s.node('ShaderNodeSeparateXYZ'); s.L.new(v.s, v._sep.inputs[0])
        return X(s, v._sep.outputs[i], 'f')

    # ── entrées
    def geo(s, nom):
        if not hasattr(s, '_geo'): s._geo = s.node('ShaderNodeNewGeometry')
        return X(s, s._geo.outputs[nom], 'f' if nom in ('Backfacing', 'Pointiness', 'Random Per Island') else 'v')

    def attr(s, nom, sortie_='Fac'):
        n = s.node('ShaderNodeAttribute', attribute_type='GEOMETRY', attribute_name=nom)
        return X(s, n.outputs[sortie_], 'f' if sortie_ in ('Fac', 'Alpha') else 'v')

    def scene(s, nom):  # propriété de la scène (sc['nom']), lue au rendu : une valeur qui change d'une vue à l'autre
        n = s.node('ShaderNodeAttribute', attribute_type='VIEW_LAYER', attribute_name=nom)
        return X(s, n.outputs['Fac'], 'f')

    def chemin(s, nom):
        if not hasattr(s, '_lp'): s._lp = s.node('ShaderNodeLightPath')
        return X(s, s._lp.outputs[nom], 'f')

    def camera(s, nom='View Z Depth'):
        if not hasattr(s, '_cam'): s._cam = s.node('ShaderNodeCameraData')
        return X(s, s._cam.outputs[nom], 'f' if nom != 'View Vector' else 'v')

    def groupe(s, nom, *a):
        n = s.node('ShaderNodeGroup'); n.node_tree = groupe_vnoise() if nom == 'vnoise' else bpy.data.node_groups[nom]
        for i, v in enumerate(a): s.put(n.inputs[i], v)
        return X(s, n.outputs[0], 'f')

    # ── bruits du jeu (NOISE_GLSL) : même construction (valeurs au hasard aux nœuds d'une grille, interpolées en douceur)
    def h21(s, p):  # le hachage du jeu (shared.js) : fract(sin(dot(p, (127,1 ; 311,7))) × 43758,5453), pour des motifs aux mêmes endroits
        # (lu dans une table calculée une fois : en nœuds, ce sinus × 43758 amplifie les arrondis du GPU, qui changent d'une zone de l'image à l'autre et dessinaient des coutures)
        t = s.node('ShaderNodeTexImage', image=table_hachage(), interpolation='Closest', extension='REPEAT')
        s.L.new(s.vec((p + (0.5, 0.5, 0.0)) * (1.0 / TABLE_N)).s, t.inputs[0])
        return X(s, t.outputs['Color'], 'v').x

    def vnoise(s, p): return s.groupe('vnoise', s.vec(p))

    def cloud(s, p, off=(-7.184, 14.353), k=0.21):  # cloudShade
        n = s.vnoise(p * 0.045 + (off[0], off[1], 0)) * 0.6 + s.vnoise(p * 0.11 + (off[0] * 1.7, off[1] * 1.7, 0)) * 0.4
        return s.ss(0.62 - k * 0.28, 0.78 - k * 0.25, n) * min(1.0, k * 1.4)


TABLE_N = 2048  # shortcut: cases de -1024 à 1023, au-delà le motif se répète ; agrandir si une répétition se voit

def table_hachage():
    """h21 du jeu pour chaque case entière, tel que le GPU du navigateur le calcule (son sinus est approché : un sinus exact
    donne d'autres valeurs pour plus de la moitié des cases). hachage_gpu.npz : la ligne GLSL de shared.js passée en WebGL2 dans
    le navigateur des captures, case (x, y) à la colonne x mod N, ligne y mod N. Une image 32 bits, lue au plus proche."""
    im = bpy.data.images.get('hachage_jeu')
    if im: return im
    import numpy as np, os
    h = np.load(os.path.join(os.path.dirname(__file__), 'hachage_gpu.npz'))['h']; n = h.shape[0]
    assert n == TABLE_N and h.min() >= 0 and h.max() < 1
    im = bpy.data.images.new('hachage_jeu', n, n, alpha=False, float_buffer=True)
    im.colorspace_settings.name = 'Non-Color'
    px = np.empty((n, n, 4), np.float32); px[..., 0] = px[..., 1] = px[..., 2] = h; px[..., 3] = 1
    im.pixels.foreach_set(px.ravel()); im.file_format = 'OPEN_EXR'; im.pack()
    return im

def groupe_vnoise():
    g = bpy.data.node_groups.get('vnoise')
    if g: return g
    g = bpy.data.node_groups.new('vnoise', 'ShaderNodeTree')
    g.interface.new_socket(name='P', in_out='INPUT', socket_type='NodeSocketVector')
    g.interface.new_socket(name='Valeur', in_out='OUTPUT', socket_type='NodeSocketFloat')
    b = Nd(g); gi = b.node('NodeGroupInput'); go = b.node('NodeGroupOutput')
    p = X(b, gi.outputs[0], 'v'); p = b.v3(p.x, p.y, 0.0)
    i = b.floor(p); f = b.fract(p); f = f * f * (3.0 - f * 2.0)
    a, c1, c2, d = b.h21(i), b.h21(i + (1, 0, 0)), b.h21(i + (0, 1, 0)), b.h21(i + (1, 1, 0))
    r = b.mix(b.mix(a, c1, f.x), b.mix(c2, d, f.x), f.y)
    b.L.new(r.s, go.inputs[0])
    return g
