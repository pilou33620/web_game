# La finition d'image du jeu (PostFX.js), appliquée au rendu linéaire de Cycles (.exr) : halo (UnrealBloomPass), tone mapping ACES
# de three.js (exposition 0,712), sortie sRGB, puis la passe de finition : ombres violettes et lumières chaudes, saturation, contraste,
# teinte d'ambiance, vignette. Valeurs de l'ambiance du jeu à 11 h, par temps clair.
import bpy, math
import numpy as np

def _flou(a, r):  # flou gaussien séparable de UnrealBloomPass (sigma = r, r − 1 prises de chaque côté, poids normalisés)
    w = np.exp(-0.5 * (np.arange(-(r - 1), r) / r) ** 2); w /= w.sum()
    for ax in (0, 1):
        p = np.pad(a, [(r - 1, r - 1) if i == ax else (0, 0) for i in range(3)], mode='edge'); n = a.shape[ax]
        a = sum(wi * (p[i:i + n] if ax == 0 else p[:, i:i + n]) for i, wi in enumerate(w))
    return a

def _taille(a, h, w):  # rééchantillonnage bilinéaire (centres des pixels)
    H, W = a.shape[:2]
    def axe(n, N):
        x = np.clip((np.arange(n) + 0.5) * N / n - 0.5, 0, N - 1); i0 = np.floor(x).astype(int); return i0, np.minimum(i0 + 1, N - 1), x - i0
    y0, y1, fy = axe(h, H); x0, x1, fx = axe(w, W)
    a = a[y0] * (1 - fy)[:, None, None] + a[y1] * fy[:, None, None]
    return a[:, x0] * (1 - fx)[None, :, None] + a[:, x1] * fx[None, :, None]

def _lin(h): c = np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]); return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)

def _decale(a, dx, dy):  # a lu en (x + dx, y + dy), en pixels fractionnaires, bords répétés (texture2D en CLAMP)
    H, W = a.shape[:2]
    def axe(n, d):
        x = np.clip(np.arange(n) + d, 0, n - 1); i0 = np.floor(x).astype(int); return i0, np.minimum(i0 + 1, n - 1), x - i0
    if dx:
        i0, i1, f = axe(W, dx); f = f[None, :, None] if a.ndim == 3 else f[None, :]; a = a[:, i0] * (1 - f) + a[:, i1] * f
    if dy:
        i0, i1, f = axe(H, dy); f = f[:, None, None] if a.ndim == 3 else f[:, None]; a = a[i0] * (1 - f) + a[i1] * f
    return a

def _aretes(a, n, z, ign, px, foc, hi_k=0.55, lo_k=0.45):
    """EdgeShader de PostFX.js, sur les passes du rendu : n normales en repère caméra, z profondeur, ign (feuillage, eau, ciel) ignorés.
    Saillantes éclaircies, rentrantes assombries, liseré clair des silhouettes de premier plan ; estompé au-delà de la mise au point."""
    w = 1.0 - ign
    l, r, d, u = (_decale(n, -px, 0), _decale(n, px, 0), _decale(n, 0, -px), _decale(n, 0, px))
    ok = w * _decale(w, -px, 0) * _decale(w, px, 0) * _decale(w, 0, -px) * _decale(w, 0, px) >= 0.5
    zl, zr, zd, zu = _decale(z, -px, 0), _decale(z, px, 0), _decale(z, 0, -px), _decale(z, 0, px)
    curv = (r[..., 0] - l[..., 0]) + (u[..., 1] - d[..., 1])
    def ss(e0, e1, x): t = np.clip((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t)
    jump = np.maximum(np.maximum(abs(zl - z), abs(zr - z)), np.maximum(abs(zd - z), abs(zu - z))) / np.maximum(z, 1e-4)
    sil = ss(0.004, 0.012, jump)
    front = (z <= np.minimum(np.minimum(zl, zr), np.minimum(zd, zu)) + 0.0005 * z).astype(np.float64)
    curv = curv * (1.0 - sil * (1.0 - 0.5 * front))
    curv = np.where((sil > 0.5) & (front > 0.5), np.maximum(curv, 0.6), curv)
    far = 1.0 - ss(foc * 1.1, foc * 2.2, z)
    hi = (np.clip(curv, 0, 1) * hi_k * far * ok)[..., None]; lo = (np.clip(-curv, 0, 1) * lo_k * far * ok)[..., None]
    return (a * (1.0 + hi) + hi * 0.05) * (1.0 - lo)

def _lire_passes(exr):
    """Le rendu multicouche de Cycles (lu par OpenImageIO, lignes remises de bas en haut comme bpy) : couleur, normales, profondeur, index de matériau."""
    import OpenImageIO as oiio
    inp = oiio.ImageInput.open(exr); ch, i = {}, 0  # (une partie du fichier par passe)
    while inp.seek_subimage(i, 0):
        spec = inp.spec(); px = np.asarray(inp.read_image(i, 0, 0, spec.nchannels, oiio.FLOAT), np.float64).reshape(spec.height, spec.width, spec.nchannels)[::-1]
        for k, nom in enumerate(spec.channelnames): ch[nom.split('.', 1)[1]] = px[..., k]
        i += 1
    inp.close()
    def v(p, xs): return np.stack([ch[p + '.' + x] for x in xs], 2)
    return v('Combined', 'RGB'), v('Normal', 'XYZ'), ch['Depth.Z'], ch['Material Index.X']

def finir(exr, png, exposition=0.712, halo=0.295, sat=1.124, contraste=1.06, teinte='#eaf1ff', k_teinte=0.08, vignette=0.22, split=0.35,
          cam=None, foc=5.0, px=1.0):
    if cam is None:
        im = bpy.data.images.load(exr); W, H = im.size
        a = np.array(im.pixels[:], np.float32).reshape(H, W, 4)[..., :3].astype(np.float64); bpy.data.images.remove(im)
    else:  # cam : rotation de la caméra (3 × 3) ; px : l'écart de la passe des arêtes, en pixels de cette image
        a, nw, z, idx = _lire_passes(exr); H, W = a.shape[:2]
        n = nw @ np.array(cam)  # (repère caméra de Blender = repère vue de three.js : x à droite, y en haut, z vers l'œil)
        ign = ((idx > 0.5) | (z > 1e5) | ((nw * nw).sum(2) < 0.25)).astype(np.float64)
        a = _aretes(a, n, z, ign, px, foc)
    # halo : ce qui dépasse 0,92 de luminance, flouté sur cinq niveaux (1/2 à 1/32), rajouté
    lum = a @ np.array([0.299, 0.587, 0.114])
    haute = a * np.clip((lum - 0.92) / 0.01, 0, 1)[..., None]
    s, mips, h, w = haute, [], H, W
    for r in (3, 5, 7, 9, 11):
        h, w = max(1, round(h / 2)), max(1, round(w / 2)); s = _flou(_taille(s, h, w), r); mips.append(s)
    f = [1.0, 0.8, 0.6, 0.4, 0.2]
    a = a + halo * sum((fi + (1.2 - fi - fi) * 0.55) * _taille(m, H, W) for fi, m in zip(f, mips))
    # ACESFilmicToneMapping de three.js
    a = a * (exposition / 0.6)
    a = a @ np.array([[0.59719, 0.35458, 0.04823], [0.07600, 0.90834, 0.01566], [0.02840, 0.13383, 0.83777]]).T
    a = (a * (a + 0.0245786) - 0.000090537) / (a * (0.983729 * a + 0.4329510) + 0.238081)
    a = a @ np.array([[1.60475, -0.53108, -0.07367], [-0.10208, 1.10813, -0.00605], [-0.00327, -0.07276, 1.07602]]).T
    a = np.clip(a, 0, 1)
    a = np.where(a <= 0.0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - 0.055)  # sRGB
    # finition (FinishPass)
    l = (a @ np.array([0.299, 0.587, 0.114]))[..., None]
    def ss(e0, e1, x): t = np.clip((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t)
    a = a + (a * np.array([0.84, 0.82, 1.2]) + np.array([0.02, 0.008, 0.06]) - a) * (1 - ss(0, 0.45, l)) * split
    a = a + (a * np.array([1.05, 1.02, 0.9]) - a) * ss(0.5, 1, l) * split
    a = l + (a - l) * sat
    a = (a - 0.5) * contraste + 0.5
    a = a + (a * _lin(teinte) * 1.12 - a) * k_teinte
    v = (np.arange(H)[:, None] + 0.5) / H - 0.5; u = (np.arange(W)[None, :] + 0.5) / W - 0.5
    a = a * (1 - vignette * ss(0.08, 0.5, u * u + v * v))[..., None]
    a = np.clip(a, 0, 1)
    out = bpy.data.images.new('finition', W, H, alpha=True); out.pixels.foreach_set(np.concatenate([a, np.ones((H, W, 1))], 2).astype(np.float32).ravel())
    out.filepath_raw = png; out.file_format = 'PNG'; out.save(); bpy.data.images.remove(out)
