"""@brief Sculpt, rigge (Armature 18 os + skinning doux par groupes de sommets) et anime en 3D dans Blender 5.3
les 3 personnages hivernaux de « Veillee au Lac 2027 » :
  - Rig_Adult_A : action PlaceLantern (10s, respiration, regard, accroupissement cinematique exact pieds ancres au sol, pose lanterne, relever),
  - Rig_Adult_B : action WatchLakeIdle (8s, respiration calme, transfert d'appui subtil, regard ciel/lac/compagnon),
  - Rig_Child   : action ChildWonder (7s, curiosite, balancement leger, leve doucement sa lanterne vers le ciel).
Exporte public/assets/blender-winter-humans.glb (Y-up, face +Z en Three.js, animations NLA incluses).
"""
import math
import os
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

OUT_PATH = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "public", "assets", "blender-winter-humans.glb")
)


def make_mat(name, color, roughness=0.92, metallic=0.0):
    """@brief Cree un materiau Principled BSDF mat pour le personnage."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (*color, 1.0)
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
    return mat


def add_box(bm, center, size, bevel_w=0.008, rot_euler=None):
    """@brief Ajoute un parallelepipede chanfreine dans un BMesh."""
    res = bmesh.ops.create_cube(bm, size=1.0)
    verts = res["verts"]
    m_rot = Euler(rot_euler, 'XYZ').to_matrix().to_4x4() if rot_euler else Matrix.Identity(4)
    xform = Matrix.Translation(Vector(center)) @ m_rot @ Matrix.Diagonal((size[0], size[1], size[2], 1.0))
    bmesh.ops.transform(bm, matrix=xform, verts=verts)
    if bevel_w > 0:
        edges = list({e for v in verts for e in v.link_edges})
        bmesh.ops.bevel(bm, geom=edges, offset=bevel_w, segments=1, affect='EDGES', clamp_overlap=True)


def add_cyl(bm, center, r_bot, r_top, height, segs=12, rot_euler=None):
    """@brief Ajoute un cylindre conique oriente dans un BMesh."""
    res = bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r_bot, radius2=r_top, depth=height
    )
    verts = res["verts"]
    m_rot = Euler(rot_euler, 'XYZ').to_matrix().to_4x4() if rot_euler else Matrix.Identity(4)
    bmesh.ops.transform(bm, matrix=Matrix.Translation(Vector(center)) @ m_rot, verts=verts)


def add_segmented_limb(bm, p0, p1, r0, r1, rings=6, segs=12):
    """@brief Cree un tube articule subdivise (pour des plis doux aux genoux et coudes)."""
    v0, v1 = Vector(p0), Vector(p1)
    delta = v1 - v0
    length = delta.length
    if length < 0.0005:
        return
    axis = delta.normalized()
    ref = Vector((0, 1, 0)) if abs(axis.y) < 0.9 else Vector((1, 0, 0))
    bi = axis.cross(ref).normalized()
    no = bi.cross(axis).normalized()
    ring_verts = []
    for i in range(rings + 1):
        t = i / rings
        pt = v0.lerp(v1, t)
        rad = r0 + (r1 - r0) * t
        ring = []
        for s in range(segs):
            a = (s / segs) * math.tau
            ring.append(bm.verts.new(pt + (bi * math.cos(a) + no * math.sin(a)) * rad))
        ring_verts.append(ring)
    for i in range(rings):
        for s in range(segs):
            sn = (s + 1) % segs
            bm.faces.new((ring_verts[i][s], ring_verts[i][sn], ring_verts[i + 1][sn], ring_verts[i + 1][s]))
    bm.faces.new(ring_verts[0][::-1])
    bm.faces.new(ring_verts[-1])


def finalize_skinned_part(name, bm, mat, arm_obj, weight_fn):
    """@brief Convertit un BMesh en objet lie a l'armature avec groupes de sommets lisses."""
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    bpy.context.collection.objects.link(obj)
    for p in mesh.polygons:
        p.use_smooth = True

    groups = {}
    for v in mesh.vertices:
        weights = weight_fn(v.co)
        total = sum(weights.values())
        if total <= 0:
            weights = {"Hips": 1.0}
            total = 1.0
        for bname, w in weights.items():
            if w <= 0.001:
                continue
            vg = groups.get(bname)
            if vg is None:
                vg = obj.vertex_groups.new(name=bname)
                groups[bname] = vg
            vg.add([v.index], w / total, 'REPLACE')

    obj.parent = arm_obj
    mod = obj.modifiers.new("Armature", 'ARMATURE')
    mod.object = arm_obj
    return obj


def create_human_armature(name, sc):
    """@brief Construit le squelette anatomique 18 os (face -Y en Blender -> +Z en Three.js Y-up)."""
    arm_data = bpy.data.armatures.new(name + "_Data")
    arm_obj = bpy.data.objects.new(name, arm_data)
    bpy.context.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode='EDIT')

    eb = arm_data.edit_bones

    def add_bone(bname, head, tail, parent_name=None, connected=False):
        """@brief Ajoute un os avec roll nul pour des rotations XYZ previsibles."""
        b = eb.new(bname)
        b.head = Vector(head) * sc
        b.tail = Vector(tail) * sc
        b.roll = 0.0
        if parent_name:
            b.parent = eb[parent_name]
            b.use_connect = connected
        return b

    # Colonne & tete
    add_bone("Hips", (0, 0, 0.86), (0, 0, 0.98))
    add_bone("Spine", (0, 0, 0.98), (0, 0, 1.20), "Hips", True)
    add_bone("Chest", (0, 0, 1.20), (0, 0, 1.44), "Spine", True)
    add_bone("Neck", (0, 0, 1.44), (0, 0, 1.54), "Chest", True)
    add_bone("Head", (0, 0, 1.54), (0, 0, 1.78), "Neck", True)

    # Jambes (pieds strictement a z = 0)
    for suf, sx in ((".L", 0.105), (".R", -0.105)):
        add_bone("Thigh" + suf, (sx, 0, 0.86), (sx, 0, 0.45), "Hips", False)
        add_bone("Shin" + suf, (sx, 0, 0.45), (sx, 0, 0.08), "Thigh" + suf, True)
        add_bone("Foot" + suf, (sx, 0, 0.08), (sx, -0.15, 0.02), "Shin" + suf, True)

    # Bras (repos naturel legerement ecartes vers le bas, mains pretes a tenir la lanterne devant -Y)
    for suf, sx in ((".L", 0.215), (".R", -0.215)):
        add_bone("UpperArm" + suf, (sx, 0.0, 1.39), (sx * 1.04, 0.0, 1.11), "Chest", False)
        add_bone("Forearm" + suf, (sx * 1.04, 0.0, 1.11), (sx * 1.04, 0.0, 0.87), "UpperArm" + suf, True)
        add_bone("Hand" + suf, (sx * 1.04, 0.0, 0.87), (sx * 1.04, 0.0, 0.76), "Forearm" + suf, True)

    # Socket lanterne rattache a Hand.R pour suivre exactement les mains
    add_bone("Lantern_Socket", (0.0, -0.05, 0.76), (0.0, -0.05, 0.68), "Hand.R", False)

    bpy.ops.object.mode_set(mode='OBJECT')
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = 'XYZ'
    return arm_obj


def build_rigged_human(name, coat_col, beanie_col, scarf_col, sc):
    """@brief Construit le personnage habille + squelette 18 os (oriente face -Y en Blender -> +Z Three.js)."""
    arm_obj = create_human_armature(name, sc)
    objs = [arm_obj]

    coat_mat = make_mat(f"{name}_Coat", coat_col, 0.95)
    pants_mat = make_mat(f"{name}_Pants", (0.09, 0.11, 0.15), 0.96)
    boot_mat = make_mat(f"{name}_Boots", (0.07, 0.06, 0.055), 0.82)
    skin_mat = make_mat(f"{name}_Skin", (0.68, 0.44, 0.31), 0.82)
    knit_mat = make_mat(f"{name}_Knit", beanie_col, 0.97)
    scarf_mat = make_mat(f"{name}_Scarf", scarf_col, 0.96)

    # 1) Jambes (pantalon subdivise pour flexion douce du genou, rentre proprement sous l'ourlet du manteau)
    bm_legs = bmesh.new()
    for sx in (0.102, -0.102):
        add_segmented_limb(bm_legs, (sx * sc, 0, 0.80 * sc), (sx * sc, 0, 0.45 * sc), 0.068 * sc, 0.060 * sc, rings=6)
        add_segmented_limb(bm_legs, (sx * sc, 0, 0.45 * sc), (sx * sc, 0, 0.10 * sc), 0.059 * sc, 0.049 * sc, rings=6)

    def w_legs(co):
        """@brief Poids lisses cuisse/tibia autour du genou z=0.45*sc."""
        suf = ".L" if co.x >= 0 else ".R"
        t = max(0.0, min(1.0, (co.z / sc - 0.38) / 0.14))
        return {"Thigh" + suf: t, "Shin" + suf: 1.0 - t}

    objs.append(finalize_skinned_part(f"{name}_Legs", bm_legs, pants_mat, arm_obj, w_legs))

    # 2) Bottes (100% Foot.L / Foot.R, semelles strictement a z = 0)
    bm_boots = bmesh.new()
    for sx in (0.105, -0.105):
        add_cyl(bm_boots, (sx * sc, 0, 0.08 * sc), 0.058 * sc, 0.054 * sc, 0.14 * sc, segs=10)
        add_box(bm_boots, (sx * sc, -0.052 * sc, 0.036 * sc), (0.096 * sc, 0.215 * sc, 0.072 * sc), bevel_w=0.014 * sc)

    objs.append(finalize_skinned_part(
        f"{name}_Boots", bm_boots, boot_mat, arm_obj,
        lambda co: {"Foot.L": 1.0} if co.x >= 0 else {"Foot.R": 1.0},
    ))

    # 3A) Corps du manteau cintré (separe des manches : JAMAIS etire par les avant-bras !)
    bm_coat = bmesh.new()
    profile = [
        (0.282, 0.66), (0.264, 0.80), (0.236, 0.94), (0.198, 1.08),
        (0.214, 1.24), (0.228, 1.38), (0.168, 1.46), (0.082, 1.50),
    ]
    rings = []
    segs = 20
    for rad, pz in profile:
        ring = []
        for s in range(segs):
            a = (s / segs) * math.tau
            ring.append(bm_coat.verts.new((math.cos(a) * rad * 1.06 * sc, math.sin(a) * rad * 0.84 * sc, pz * sc)))
        rings.append(ring)
    for i in range(len(rings) - 1):
        for s in range(segs):
            sn = (s + 1) % segs
            bm_coat.faces.new((rings[i][s], rings[i][sn], rings[i + 1][sn], rings[i + 1][s]))
    bm_coat.faces.new(rings[0][::-1])
    bm_coat.faces.new(rings[-1])

    def w_coat_body(co):
        """@brief Poids lisses strictement sur la colonne (Hips/Spine/Chest) sans jamais capturer les bras."""
        z = co.z / sc
        if z < 0.94:
            return {"Hips": 1.0}
        if z < 1.18:
            t = (z - 0.94) / 0.24
            return {"Spine": t, "Hips": 1.0 - t}
        t = max(0.0, min(1.0, (z - 1.18) / 0.16))
        return {"Chest": t, "Spine": 1.0 - t}

    objs.append(finalize_skinned_part(f"{name}_CoatMesh", bm_coat, coat_mat, arm_obj, w_coat_body))

    # 3B) Manches separees (skinning propre UpperArm/Forearm + epaules douces)
    bm_sleeves = bmesh.new()
    for sx in (0.215, -0.215):
        res_sh = bmesh.ops.create_icosphere(bm_sleeves, subdivisions=2, radius=0.064 * sc)
        bmesh.ops.transform(bm_sleeves, matrix=Matrix.Translation((sx * sc, 0, 1.38 * sc)), verts=res_sh["verts"])
        add_segmented_limb(bm_sleeves, (sx * sc, 0, 1.39 * sc), (sx * 1.04 * sc, 0, 1.11 * sc), 0.060 * sc, 0.050 * sc, rings=6)
        add_segmented_limb(bm_sleeves, (sx * 1.04 * sc, 0, 1.11 * sc), (sx * 1.04 * sc, 0, 0.88 * sc), 0.049 * sc, 0.042 * sc, rings=6)

    def w_sleeves(co):
        """@brief Poids lisses entre epaule (Chest/UpperArm) et coude (UpperArm/Forearm)."""
        z = co.z / sc
        suf = ".L" if co.x >= 0 else ".R"
        if z > 1.34:
            t = max(0.0, min(1.0, (1.44 - z) / 0.10))
            return {"UpperArm" + suf: t, "Chest": 1.0 - t}
        t_el = max(0.0, min(1.0, (z - 1.04) / 0.14))
        return {"UpperArm" + suf: t_el, "Forearm" + suf: 1.0 - t_el}

    objs.append(finalize_skinned_part(f"{name}_SleevesMesh", bm_sleeves, coat_mat, arm_obj, w_sleeves))

    # 4) Echarpe enroulee proprement autour du cou (zero rectangle flottant devant la poitrine)
    bm_scarf = bmesh.new()
    add_cyl(bm_scarf, (0, 0, 1.47 * sc), 0.128 * sc, 0.120 * sc, 0.115 * sc, segs=16)
    objs.append(finalize_skinned_part(
        f"{name}_ScarfMesh", bm_scarf, scarf_mat, arm_obj,
        lambda co: {"Neck": 0.65, "Chest": 0.35} if (co.z / sc) > 1.44 else {"Chest": 1.0},
    ))

    # 5) Peau : cou, tete (nez vers -Y !), et vraies mains 5 doigts alignees sur Hand.L / Hand.R
    bm_skin = bmesh.new()
    add_cyl(bm_skin, (0, 0, 1.52 * sc), 0.056 * sc, 0.052 * sc, 0.11 * sc, segs=10)
    res_h = bmesh.ops.create_icosphere(bm_skin, subdivisions=2, radius=0.110 * sc)
    bmesh.ops.transform(bm_skin, matrix=Matrix.Translation((0, 0, 1.65 * sc)) @ Matrix.Diagonal((0.92, 0.98, 1.08, 1.0)), verts=res_h["verts"])
    add_cyl(bm_skin, (0, -0.105 * sc, 1.645 * sc), 0.016 * sc, 0.005 * sc, 0.036 * sc, segs=6, rot_euler=(math.pi * 0.48, 0, 0))

    for sx, sgn in ((0.215 * 1.04, 1.0), (-0.215 * 1.04, -1.0)):
        palm_c = Vector((sx * sc, 0.0, 0.815 * sc))
        add_box(bm_skin, palm_c, (0.030 * sc, 0.058 * sc, 0.066 * sc), bevel_w=0.006 * sc)
        # Pouce vers -Y (avant)
        add_cyl(bm_skin, palm_c + Vector((-sgn * 0.014 * sc, -0.034 * sc, -0.006 * sc)), 0.009 * sc, 0.007 * sc, 0.042 * sc, segs=6, rot_euler=(0.45, 0, 0))
        # 4 doigts legerement courbes vers l'interieur
        for f in range(4):
            fy = (-0.020 + f * 0.013) * sc
            fh = (0.044 + (0.008 if f in (1, 2) else 0)) * sc
            add_cyl(bm_skin, palm_c + Vector((-sgn * 0.006 * sc, fy, -0.050 * sc)), 0.007 * sc, 0.0055 * sc, fh, segs=6, rot_euler=(0, sgn * 0.25, 0))

    def w_skin(co):
        """@brief Assigne la tete/cou a Head/Neck et chaque main a Hand.L/R."""
        z = co.z / sc
        if z > 1.54:
            return {"Head": 1.0}
        if z > 1.44:
            return {"Neck": 0.7, "Head": 0.3}
        return {"Hand.L": 1.0} if co.x >= 0 else {"Hand.R": 1.0}

    objs.append(finalize_skinned_part(f"{name}_SkinMesh", bm_skin, skin_mat, arm_obj, w_skin))

    # 6) Bonnet tricote + poignets de manches
    bm_knit = bmesh.new()
    res_b = bmesh.ops.create_icosphere(bm_knit, subdivisions=2, radius=0.118 * sc)
    for v in res_b["verts"]:
        if v.co.z < -0.01 * sc:
            v.co.z = -0.01 * sc
    bmesh.ops.transform(bm_knit, matrix=Matrix.Translation((0, 0.006 * sc, 1.675 * sc)) @ Matrix.Diagonal((0.98, 1.04, 1.08, 1.0)), verts=res_b["verts"])
    add_cyl(bm_knit, (0, 0.004 * sc, 1.682 * sc), 0.120 * sc, 0.120 * sc, 0.042 * sc, segs=16)
    res_p = bmesh.ops.create_icosphere(bm_knit, subdivisions=1, radius=0.034 * sc)
    bmesh.ops.transform(bm_knit, matrix=Matrix.Translation((0, 0.032 * sc, 1.805 * sc)), verts=res_p["verts"])
    for sx in (0.215 * 1.04, -0.215 * 1.04):
        add_cyl(bm_knit, (sx * sc, 0, 0.87 * sc), 0.040 * sc, 0.044 * sc, 0.048 * sc, segs=10)

    objs.append(finalize_skinned_part(
        f"{name}_KnitMesh", bm_knit, knit_mat, arm_obj,
        lambda co: {"Head": 1.0} if (co.z / sc) > 1.40 else ({"Forearm.L": 1.0} if co.x >= 0 else {"Forearm.R": 1.0}),
    ))
    return arm_obj, objs


def key_pose(arm_obj, frame, poses):
    """@brief Pose des cles fluides (location/rotation_euler) sur les os specifies."""
    for bname, vals in poses.items():
        pb = arm_obj.pose.bones.get(bname)
        if not pb:
            continue
        if "loc" in vals:
            pb.location = Vector(vals["loc"])
            pb.keyframe_insert(data_path="location", frame=frame)
        if "rot" in vals:
            pb.rotation_euler = Euler(vals["rot"], 'XYZ')
            pb.keyframe_insert(data_path="rotation_euler", frame=frame)


def smooth_action_fcurves(action):
    """@brief Applique une interpolation Bezier AUTO_CLAMPED a toutes les courbes de l'action."""
    if hasattr(action, "fcurves"):
        fcurves = action.fcurves
    else:
        fcurves = []
        for layer in getattr(action, "layers", []):
            for strip in getattr(layer, "strips", []):
                for cbag in getattr(strip, "channelbags", []):
                    fcurves.extend(cbag.fcurves)
    for fc in fcurves:
        for kp in fc.keyframe_points:
            kp.interpolation = 'BEZIER'
            kp.handle_left_type = 'AUTO_CLAMPED'
            kp.handle_right_type = 'AUTO_CLAMPED'


def animate_place_lantern(arm_obj, sc):
    """@brief Animation humaine 10s (240f @ 24fps) : respiration, accroupissement pieds ancres, pose lanterne, relever."""
    act = bpy.data.actions.new("PlaceLantern")
    arm_obj.animation_data_create()
    arm_obj.animation_data.action = act

    # Cinematique exacte des jambes : pour garder les pieds strictement a z=0 quand les genoux plient d'angle `a`
    l_leg = (0.41 + 0.37) * sc

    def crouch_pose(a, lean, head_x, head_y, arm_x, fore_x, sway_x=0.0):
        """@brief Calcule la pose exacte d'accroupissement avec pieds ancres a plat."""
        dz = -l_leg * (1.0 - math.cos(a))
        # Dans l'espace local de l'os Hips (pointant +Z) : y = deplacement vertical, x = lateral
        # Pour Thigh/Shin pointant -Z (local +Y = -Z monde) : rot.x negatif plie le genou vers l'avant (-Y monde)
        return {
            "Hips": {"loc": (sway_x * sc, dz, 0.0), "rot": (0.0, 0.0, sway_x * 0.4)},
            "Thigh.L": {"rot": (-a, 0.0, 0.04)},
            "Thigh.R": {"rot": (-a, 0.0, -0.04)},
            "Shin.L": {"rot": (2.0 * a, 0.0, 0.0)},
            "Shin.R": {"rot": (2.0 * a, 0.0, 0.0)},
            "Foot.L": {"rot": (-a, 0.0, 0.0)},
            "Foot.R": {"rot": (-a, 0.0, 0.0)},
            "Spine": {"rot": (lean * 0.55, 0.0, 0.0)},
            "Chest": {"rot": (lean * 0.45, 0.0, 0.0)},
            "Head": {"rot": (head_x, head_y, 0.0)},
            "UpperArm.L": {"rot": (arm_x, 0.0, -0.14)},
            "UpperArm.R": {"rot": (arm_x, 0.0, 0.14)},
            "Forearm.L": {"rot": (fore_x, 0.0, 0.12)},
            "Forearm.R": {"rot": (fore_x, 0.0, -0.12)},
        }

    # Boucle 0 -> 240 fluide et naturelle
    key_pose(arm_obj, 0,   crouch_pose(0.05, 0.04, 0.02,  0.00, -0.58, -0.78,  0.00))
    key_pose(arm_obj, 36,  crouch_pose(0.06, 0.05, -0.06,  0.14, -0.62, -0.76,  0.015))
    key_pose(arm_obj, 68,  crouch_pose(0.32, 0.24, 0.18,  0.04, -0.82, -0.52,  0.005))
    key_pose(arm_obj, 106, crouch_pose(0.68, 0.46, 0.34,  0.00, -1.06, -0.26,  0.00))
    key_pose(arm_obj, 134, crouch_pose(0.72, 0.48, 0.30, -0.04, -1.16, -0.16, -0.005))
    key_pose(arm_obj, 168, crouch_pose(0.34, 0.22, 0.06, -0.10, -0.76, -0.56, -0.012))
    key_pose(arm_obj, 206, crouch_pose(0.06, 0.03, -0.08, -0.08, -0.54, -0.80, -0.010))
    key_pose(arm_obj, 240, crouch_pose(0.05, 0.04, 0.02,  0.00, -0.58, -0.78,  0.00))
    smooth_action_fcurves(act)

    # Pousse sur la piste NLA pour export glTF propre
    track = arm_obj.animation_data.nla_tracks.new()
    track.name = "PlaceLantern"
    track.strips.new("PlaceLantern", 0, act)
    arm_obj.animation_data.action = None


def animate_watch_idle(arm_obj, sc):
    """@brief Animation humaine calme 8s (192f @ 24fps) : respiration, balancement subtil, regards ciel/lac."""
    act = bpy.data.actions.new("WatchLakeIdle")
    arm_obj.animation_data_create()
    arm_obj.animation_data.action = act

    def idle(sway, breath, hx, hy, arm_l, arm_r):
        """@brief Pose naturelle detendue avec respiration et regard."""
        return {
            "Hips": {"loc": (sway * sc, -abs(sway) * 0.15 * sc, 0.0), "rot": (0.0, sway * 0.6, sway * 0.4)},
            "Spine": {"rot": (0.02 + breath * 0.03, 0.0, -sway * 0.3)},
            "Chest": {"rot": (breath * 0.04, 0.0, 0.0)},
            "Head": {"rot": (hx, hy, 0.0)},
            "UpperArm.L": {"rot": (arm_l, 0.0, -0.10)},
            "UpperArm.R": {"rot": (arm_r, 0.0, 0.10)},
            "Forearm.L": {"rot": (-0.36 - breath * 0.05, 0.0, 0.08)},
            "Forearm.R": {"rot": (-0.42 - breath * 0.05, 0.0, -0.08)},
            "Thigh.L": {"rot": (-0.04, 0.0, 0.03)},
            "Thigh.R": {"rot": (-0.04, 0.0, -0.03)},
            "Shin.L": {"rot": (0.08, 0.0, 0.0)},
            "Shin.R": {"rot": (0.08, 0.0, 0.0)},
            "Foot.L": {"rot": (-0.04, 0.0, 0.0)},
            "Foot.R": {"rot": (-0.04, 0.0, 0.0)},
        }

    key_pose(arm_obj, 0,   idle( 0.00, 0.0, -0.04,  0.00, -0.18, -0.22))
    key_pose(arm_obj, 48,  idle( 0.018, 1.0, -0.22,  0.22, -0.24, -0.18))
    key_pose(arm_obj, 96,  idle( 0.004, 0.1,  0.06, -0.16, -0.16, -0.26))
    key_pose(arm_obj, 144, idle(-0.018, 0.9, -0.14, -0.24, -0.22, -0.20))
    key_pose(arm_obj, 192, idle( 0.00, 0.0, -0.04,  0.00, -0.18, -0.22))
    smooth_action_fcurves(act)

    track = arm_obj.animation_data.nla_tracks.new()
    track.name = "WatchLakeIdle"
    track.strips.new("WatchLakeIdle", 0, act)
    arm_obj.animation_data.action = None


def animate_child_wonder(arm_obj, sc):
    """@brief Animation enfant 7s (168f @ 24fps) : curieux, regarde le ciel et porte sa lanterne avec emerveillement."""
    act = bpy.data.actions.new("ChildWonder")
    arm_obj.animation_data_create()
    arm_obj.animation_data.action = act

    def wonder(knee, sway, hx, hy, arm_x, fore_x):
        """@brief Pose vive et naturelle de l'enfant sur le ponton."""
        dz = -(0.41 + 0.37) * sc * (1.0 - math.cos(knee))
        return {
            "Hips": {"loc": (sway * sc, dz, 0.0), "rot": (0.0, sway * 0.7, sway * 0.5)},
            "Thigh.L": {"rot": (-knee, 0.0, 0.05)},
            "Thigh.R": {"rot": (-knee, 0.0, -0.05)},
            "Shin.L": {"rot": (2.0 * knee, 0.0, 0.0)},
            "Shin.R": {"rot": (2.0 * knee, 0.0, 0.0)},
            "Foot.L": {"rot": (-knee, 0.0, 0.0)},
            "Foot.R": {"rot": (-knee, 0.0, 0.0)},
            "Spine": {"rot": (0.03, 0.0, 0.0)},
            "Chest": {"rot": (-0.02 + knee * 0.2, 0.0, 0.0)},
            "Head": {"rot": (hx, hy, 0.0)},
            "UpperArm.L": {"rot": (arm_x, 0.0, -0.14)},
            "UpperArm.R": {"rot": (arm_x, 0.0, 0.14)},
            "Forearm.L": {"rot": (fore_x, 0.0, 0.12)},
            "Forearm.R": {"rot": (fore_x, 0.0, -0.12)},
        }

    key_pose(arm_obj, 0,   wonder(0.06,  0.00, -0.08,  0.00, -0.62, -0.74))
    key_pose(arm_obj, 42,  wonder(0.14,  0.02, -0.32,  0.26, -0.82, -0.66))
    key_pose(arm_obj, 84,  wonder(0.05,  0.00,  0.14, -0.14, -0.58, -0.78))
    key_pose(arm_obj, 126, wonder(0.12, -0.02, -0.26, -0.28, -0.76, -0.68))
    key_pose(arm_obj, 168, wonder(0.06,  0.00, -0.08,  0.00, -0.62, -0.74))
    smooth_action_fcurves(act)

    track = arm_obj.animation_data.nla_tracks.new()
    track.name = "ChildWonder"
    track.strips.new("ChildWonder", 0, act)
    arm_obj.animation_data.action = None


def main():
    """@brief Genere les 3 personnages rigges & animes et exporte public/assets/blender-winter-humans.glb."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 24
    bpy.context.scene.frame_start = 0
    bpy.context.scene.frame_end = 240

    all_objs = []
    arm_a, objs_a = build_rigged_human("Human_Adult_A", (0.24, 0.13, 0.16), (0.14, 0.12, 0.11), (0.76, 0.62, 0.40), 1.02)
    animate_place_lantern(arm_a, 1.02)
    all_objs.extend(objs_a)

    arm_b, objs_b = build_rigged_human("Human_Adult_B", (0.14, 0.21, 0.29), (0.45, 0.36, 0.28), (0.80, 0.84, 0.90), 0.96)
    animate_watch_idle(arm_b, 0.96)
    all_objs.extend(objs_b)

    arm_c, objs_c = build_rigged_human("Human_Child",   (0.36, 0.24, 0.16), (0.58, 0.24, 0.22), (0.88, 0.84, 0.74), 0.70)
    animate_child_wonder(arm_c, 0.70)
    all_objs.extend(objs_c)

    bpy.ops.object.select_all(action='DESELECT')
    for o in all_objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = arm_a

    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=OUT_PATH,
        use_selection=True,
        export_format='GLB',
        export_yup=True,
        export_animations=True,
        export_nla_strips=True,
        export_skins=True,
    )
    print(f"EXPORTED RIGGED {OUT_PATH} ({os.path.getsize(OUT_PATH)} bytes, 3 armatures + 3 actions)")


if __name__ == "__main__":
    main()
