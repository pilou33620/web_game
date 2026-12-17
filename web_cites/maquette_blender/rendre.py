# Rendu Cycles (GPU Metal) d'une caméra : variables VUE (nom de caméra), ECH (échantillons), SORTIE (fichier .png).
# Rendu linéaire (.exr à côté de SORTIE), puis la finition d'image du jeu (finition.py) qui écrit le .png.
import bpy
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'METAL'; prefs.refresh_devices()
for d in prefs.devices: d.use = True
sc.cycles.device = 'GPU'
sc.cycles.samples = ECH; sc.cycles.use_denoising = True; sc.cycles.use_adaptive_sampling = True
sc.cycles.max_bounces = 8; sc.cycles.transmission_bounces = 8; sc.cycles.volume_bounces = 1; sc.cycles.caustics_reflective = sc.cycles.caustics_refractive = False
sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'; sc.view_settings.exposure = 0
sc.render.resolution_x, sc.render.resolution_y = globals().get('RES', (1280, 720)); sc.render.resolution_percentage = 100  # (RES : la vitrine est en 960 × 540)
sc.camera = bpy.data.objects['Cam_' + VUE]
# le brouillard du jeu suit la distance de la caméra à ce qu'elle regarde (Ambiance.js, temps clair : brume 0,296) ; d : jusqu'au sol
from mathutils import Vector
_c = sc.camera.matrix_world; _v = _c.to_quaternion() @ Vector((0, 0, -1)); _d = (0.5 - _c.translation.z) / min(_v.z, -1e-3)
sc['fog_pres'], sc['fog_loin'], sc['foc'] = 0.7724 * _d, 2.8376 * _d + 30, _d  # (foc : les arêtes s'estompent au-delà, comme uFoc)
sc['aretes_shader'] = globals().get('ARETES_SHADER', 0.0)  # (les arêtes du jeu : la passe de finition.py ; 1 = l'ancienne imitation dans les matériaux)
sc['hfog'], sc['hfog_haut'] = 0.242, 1.036  # (la brume basse des vues lointaines)
for _k in ('fog_pres', 'fog_loin', 'foc', 'hfog', 'hfog_haut'):  # (une caméra relevée dans le jeu porte les valeurs exactes de sa vue)
    if _k in sc.camera: sc[_k] = sc.camera[_k]
# les animaux de la vue (le jeu ne les pose qu'autour du point visé) : la collection Faune_<vue> seule
for _c in bpy.data.collections:
    if _c.name.startswith('Faune_'): _c.hide_render = _c.name != 'Faune_' + VUE
sc.update_tag(); bpy.context.view_layer.update()  # (sinon le premier rendu lit les valeurs de la vue précédente)
EXR = SORTIE[:-4] + '.exr'
for _vl in sc.view_layers: _vl.use_pass_normal = _vl.use_pass_z = _vl.use_pass_material_index = True  # (pour la passe des arêtes du jeu)
sc.render.filepath = EXR; sc.render.image_settings.media_type = 'MULTI_LAYER_IMAGE'; sc.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER'; sc.render.image_settings.color_depth = '32'  # (Blender 5 : l'EXR multicouche)
bpy.ops.render.render(write_still=True)
import importlib.util
_s = importlib.util.spec_from_file_location('finition', '/Users/pilou/Desktop/IA/web_game/web_cites/maquette_blender/finition.py'); _f = importlib.util.module_from_spec(_s); _s.loader.exec_module(_f)
_R = sc.camera.matrix_world.to_3x3()
# (l'écart de la passe des arêtes : uPx du jeu, 1 pixel de sa capture en 1280 × 720, ramené à la taille de ce rendu)
_f.finir(EXR, SORTIE, cam=[list(r) for r in _R], foc=sc['foc'], px=sc.render.resolution_y / 720, **(FINITION if 'FINITION' in globals() else {}))
