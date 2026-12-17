# Partie 4 : des caméras de gros plan sur les monuments (vues propres à Blender, avec profondeur de champ « maquette »).
exec(open('/Users/pilou/Desktop/IA/web_game/web_cites/maquette_blender/maquette_commun.py').read())
cc = collection('Cameras')
PLANS = {  # nom : (case visée, décalage de la cible, décalage de la caméra)
    'gros_plan_bourse': ((-29, 19), (0.3, 0, 0.06), (2.1, -1.5, 0.75)),
    'gros_plan_cathedrale': ((-31, 21), (0.1, 0, 0.12), (-1.3, -1.9, 0.95)),
    'gros_plan_ponts': ((-28, 18), (0.0, 0.0, -0.05), (1.7, -2.1, 0.55)),
    'gros_plan_chateau': ((-26, 16), (0, 0, 0.08), (1.4, -1.5, 0.8)),
}
for nom, (k, dc, dp) in PLANS.items():
    cible = pos(CELLS[k]) + Vector(dc); p = cible + Vector(dp)
    cam = bpy.data.cameras.get('cam_' + nom) or bpy.data.cameras.new('cam_' + nom)
    cam.sensor_fit = 'VERTICAL'; cam.angle_y = math.radians(28); cam.clip_start = 0.05; cam.clip_end = 500
    cam.dof.use_dof = True; cam.dof.focus_distance = (cible - p).length; cam.dof.aperture_fstop = 1.4
    o = bpy.data.objects.get('Cam_' + nom) or objet('Cam_' + nom, cam, cc)
    o.location = p; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = (cible - p).to_track_quat('-Z', 'Y')
result = {'plans': list(PLANS)}
