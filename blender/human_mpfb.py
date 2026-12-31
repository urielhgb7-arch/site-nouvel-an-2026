"""@file human_mpfb.py
@brief Personnages humains 3D anatomiques MakeHuman (extension MPFB2 utilisee sur BYUNA) :
       - Corrige tous les defauts de couture/fessier/cheveux en habillant le corps MPFB2 avec de vraies vestes
         d'hiver 3D a ourlet droit couvrant les hanches (Solidify + tissu PBR), echarpes/cols, pantalons, bottes et chevelures,
       - Exporte egalement la main & avant-bras droit humain 1re personne (public/assets/fp-hand.glb) pour la vue subjective !
"""

import math
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler
from bl_ext.blender_org.mpfb.services.humanservice import HumanService
from bl_ext.blender_org.mpfb.services.targetservice import TargetService
from materials_and_env import terrain_height, apply_box_uvs


def _get_vgroup_set(obj, prefixes, min_w=0.22):
    """@brief Retourne les indices de sommets appartenant aux vertex groups dont le nom commence par prefixes."""
    target_ids = {vg.index for vg in obj.vertex_groups if any(vg.name.startswith(p) for p in prefixes)}
    matched = set()
    if not target_ids:
        return matched
    for v in obj.data.vertices:
        for g in v.groups:
            if g.group in target_ids and g.weight > min_w:
                matched.add(v.index)
                break
    return matched


def _loft_tube(bm, pts, radii_xy, segs=16):
    """@brief Extrude un tube 3D propre sans torsion (manche, pan de manteau, echarpe) entre une liste de points."""
    rings = []
    prev_x = None
    for i, pt in enumerate(pts):
        tan = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        if prev_x is None:
            up = Vector((0.0, 1.0, 0.0)) if abs(tan.z) > 0.92 else Vector((0.0, 0.0, 1.0))
            x_ax = up.cross(tan).normalized()
        else:
            x_ax = prev_x - tan * prev_x.dot(tan)
            x_ax = prev_x if x_ax.length < 1e-4 else x_ax.normalized()
        prev_x = x_ax
        y_ax = tan.cross(x_ax).normalized()
        rx, ry = radii_xy[i]
        rings.append([
            bm.verts.new(pt + x_ax * (math.cos(2.0 * math.pi * k / segs) * rx) + y_ax * (math.sin(2.0 * math.pi * k / segs) * ry))
            for k in range(segs)
        ])
    for i in range(len(rings) - 1):
        for k in range(segs):
            kn = (k + 1) % segs
            bm.faces.new((rings[i][k], rings[i][kn], rings[i + 1][kn], rings[i + 1][k]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])


def _apply_human_pose(rig, pose):
    """@brief Applique une posture humaine vivante et naturelle au squelette MPFB2 (visage oriente vers -Y)."""
    pb = rig.pose.bones
    for b in pb:
        b.rotation_mode = "XYZ"

    pb["upperarm01.L"].rotation_euler = (0.06, 0.0, -0.58)
    pb["upperarm01.R"].rotation_euler = (0.06, 0.0, 0.58)
    pb["lowerarm01.L"].rotation_euler = (0.16, 0.0, -0.05)
    pb["lowerarm01.R"].rotation_euler = (0.16, 0.0, 0.05)
    pb["upperleg01.L"].rotation_euler = (0.02, 0.0, -0.02)
    pb["upperleg01.R"].rotation_euler = (-0.02, 0.0, 0.02)

    if pose == "fp_right_arm":
        pb["upperarm01.R"].rotation_euler = (0.72, 0.0, 0.42)
        pb["lowerarm01.R"].rotation_euler = (0.58, -0.18, 0.08)
        pb["wrist.R"].rotation_euler = (-0.12, 0.08, 0.0)
    elif pose == "cheer_both":
        pb["upperarm01.L"].rotation_euler = (0.28, 0.0, 1.62)
        pb["upperarm01.R"].rotation_euler = (0.28, 0.0, -1.62)
        pb["lowerarm01.L"].rotation_euler = (0.24, 0.0, 0.0)
        pb["lowerarm01.R"].rotation_euler = (0.24, 0.0, 0.0)
        pb["head"].rotation_euler = (-0.24, 0.0, 0.0)
    elif pose == "point_sky":
        pb["upperarm01.R"].rotation_euler = (0.44, 0.0, -1.42)
        pb["lowerarm01.R"].rotation_euler = (0.16, 0.0, 0.0)
        pb["head"].rotation_euler = (-0.24, 0.0, -0.08)
    elif pose == "wave_high":
        pb["upperarm01.L"].rotation_euler = (0.28, 0.0, 1.48)
        pb["lowerarm01.L"].rotation_euler = (0.32, 0.0, 0.0)
        pb["head"].rotation_euler = (-0.22, 0.0, 0.08)
    elif pose == "hold_lantern":
        pb["upperarm01.R"].rotation_euler = (0.48, 0.0, 0.46)
        pb["lowerarm01.R"].rotation_euler = (0.68, 0.0, 0.0)
        pb["head"].rotation_euler = (-0.18, 0.0, 0.0)
    else:
        pb["head"].rotation_euler = (-0.20, 0.0, 0.04)


def _build_3d_winter_garments(rig, human_obj, coat_mat, scarf_mat, mats, scale_factor, has_beanie, col):
    """@brief Construit de vrais vetements d'hiver 3D (parka couvrant les hanches a ourlet droit, manches ajustees aux os,
              echarpe/capuche et coiffure/bonnet 3D lisse) par-dessus le corps MPFB2 pour eliminer toute couture en dents de scie !
    """
    garment_objs = []
    pb = rig.pose.bones
    mw = rig.matrix_world

    def bone_world(bname, head=True):
        """@brief Calcule la position monde exacte de la tete ou queue d'un os MPFB2."""
        b = pb[bname]
        return mw @ (b.head if head else b.tail)

    pelvis_z = 0.5 * (bone_world("pelvis.L").z + bone_world("pelvis.R").z)
    chest_pt = bone_world("spine03")
    neck_pt = bone_world("neck01")
    head_pt = bone_world("head")
    head_top = bone_world("head", head=False)
    sc = scale_factor

    # 1. VESTE / PARKA D'HIVER 3D A OURLET DROIT MI-CUISSE (enveloppe 100% de la poitrine -Y et du bassin sans aucun depassement !)
    bm_coat = bmesh.new()
    hem_z = pelvis_z - 0.16 * sc
    waist_z = pelvis_z + 0.11 * sc
    sh_z = neck_pt.z - 0.045 * sc
    cy_mid = chest_pt.y - 0.026 * sc

    torso_slices = [
        (hem_z, 0.198 * sc, 0.162 * sc, cy_mid + 0.012 * sc),
        (pelvis_z - 0.02 * sc, 0.190 * sc, 0.156 * sc, cy_mid + 0.012 * sc),
        (waist_z, 0.178 * sc, 0.148 * sc, cy_mid + 0.004 * sc),
        (chest_pt.z, 0.200 * sc, 0.176 * sc, cy_mid - 0.010 * sc),
        (sh_z, 0.214 * sc, 0.146 * sc, neck_pt.y - 0.010 * sc),
        (neck_pt.z + 0.015 * sc, 0.098 * sc, 0.094 * sc, neck_pt.y - 0.004 * sc),
    ]
    segs = 22
    t_rings = []
    for z, rx, ry, y0 in torso_slices:
        ring = []
        for k in range(segs):
            a = (2.0 * math.pi * k) / segs
            pleat = 1.0 + 0.025 * math.cos(a * 5.0)
            ring.append(bm_coat.verts.new((math.cos(a) * rx * pleat, y0 + math.sin(a) * ry * pleat, z)))
        t_rings.append(ring)
    for i in range(len(t_rings) - 1):
        for k in range(segs):
            kn = (k + 1) % segs
            bm_coat.faces.new((t_rings[i][k], t_rings[i][kn], t_rings[i + 1][kn], t_rings[i + 1][k]))
    bm_coat.faces.new(t_rings[0][::-1])
    bm_coat.faces.new(t_rings[-1])

    # Manches 3D suivant exactement la chaine osseuse MPFB2 (epaule -> coude -> poignet avec revers net !)
    for side_lbl in ("L", "R"):
        p_sh = bone_world(f"upperarm01.{side_lbl}", head=True)
        p_el = bone_world(f"lowerarm01.{side_lbl}", head=True)
        p_wr = bone_world(f"wrist.{side_lbl}", head=True)
        p_anchor = p_sh.lerp(Vector((0.0, p_sh.y, p_sh.z - 0.03 * sc)), 0.22)
        sleeve_pts = [p_anchor, p_sh, p_sh.lerp(p_el, 0.52), p_el, p_el.lerp(p_wr, 0.55), p_wr]
        sleeve_r = [
            (0.072 * sc, 0.070 * sc),
            (0.068 * sc, 0.066 * sc),
            (0.060 * sc, 0.058 * sc),
            (0.056 * sc, 0.054 * sc),
            (0.050 * sc, 0.048 * sc),
            (0.045 * sc, 0.044 * sc),
        ]
        _loft_tube(bm_coat, sleeve_pts, sleeve_r, segs=14)

    # Capuche / col d'hiver replie dans le dos de la parka
    bmesh.ops.create_icosphere(
        bm_coat, subdivisions=2, radius=1.0,
        matrix=Matrix.Translation((0.0, neck_pt.y + 0.058 * sc, neck_pt.z + 0.01 * sc))
        @ Euler((-0.35, 0.0, 0.0)).to_matrix().to_4x4()
        @ Matrix.Diagonal((0.128 * sc, 0.095 * sc, 0.055 * sc, 1.0)),
    )

    # 2. ECHARPE VOLUMINEUSE & COIFFURE 3D LISSE (ou Bonnet tricote sans aucune dent de scie !)
    bm_scarf = bmesh.new()
    bmesh.ops.create_icosphere(
        bm_scarf, subdivisions=2, radius=1.0,
        matrix=Matrix.Translation((0.0, neck_pt.y, neck_pt.z + 0.025 * sc))
        @ Matrix.Diagonal((0.118 * sc, 0.112 * sc, 0.045 * sc, 1.0)),
    )

    head_rot = (mw.to_3x3() @ pb["head"].matrix.to_3x3()).normalized().to_4x4()
    head_ctr = head_pt.lerp(head_top, 0.54)
    if has_beanie:
        bmesh.ops.create_icosphere(
            bm_scarf, subdivisions=3, radius=1.0,
            matrix=Matrix.Translation(head_ctr + Vector((0.0, 0.014 * sc, 0.026 * sc)))
            @ head_rot @ Matrix.Diagonal((0.098 * sc, 0.112 * sc, 0.102 * sc, 1.0)),
        )
        bmesh.ops.create_icosphere(
            bm_scarf, subdivisions=2, radius=0.032 * sc,
            matrix=Matrix.Translation(head_top + Vector((0.0, 0.035 * sc, 0.042 * sc))),
        )
    else:
        bm_hair = bmesh.new()
        bmesh.ops.create_icosphere(
            bm_hair, subdivisions=3, radius=1.0,
            matrix=Matrix.Translation(head_ctr + Vector((0.0, 0.006 * sc, 0.022 * sc)))
            @ head_rot @ Matrix.Diagonal((0.097 * sc, 0.112 * sc, 0.104 * sc, 1.0)),
        )
        bmesh.ops.create_icosphere(
            bm_hair, subdivisions=2, radius=1.0,
            matrix=Matrix.Translation(head_pt + Vector((0.0, 0.048 * sc, 0.015 * sc)))
            @ head_rot @ Matrix.Diagonal((0.078 * sc, 0.068 * sc, 0.066 * sc, 1.0)),
        )
        bmesh.ops.recalc_face_normals(bm_hair, faces=bm_hair.faces)
        mh = bpy.data.meshes.new("MPFB_Hair_Mesh")
        bm_hair.to_mesh(mh)
        bm_hair.free()
        for p in mh.polygons:
            p.use_smooth = True
        oh = bpy.data.objects.new("MPFB_Hair", mh)
        oh.data.materials.append(mats["hair_dark"])
        col.objects.link(oh)
        garment_objs.append(oh)

    for bm_g, mat_g, gname in ((bm_coat, coat_mat, "MPFB_Parka"), (bm_scarf, scarf_mat, "MPFB_Scarf")):
        bmesh.ops.recalc_face_normals(bm_g, faces=bm_g.faces)
        mg = bpy.data.meshes.new(f"{gname}_Mesh")
        bm_g.to_mesh(mg)
        bm_g.free()
        for p in mg.polygons:
            p.use_smooth = True
        og = bpy.data.objects.new(gname, mg)
        og.data.materials.append(mat_g)
        apply_box_uvs(og, 1.45)
        col.objects.link(og)
        garment_objs.append(og)

    return garment_objs


def _color_mpfb_underbody(human_obj, skin_mat, coat_mat, mats):
    """@brief Assigne Peau (visage/mains), Yeux brillants, Veste (torse interne) et Pantalon PBR sur le corps MPFB2."""
    bpy.ops.object.select_all(action="DESELECT")
    human_obj.select_set(True)
    bpy.context.view_layer.objects.active = human_obj
    if human_obj.data.shape_keys is not None:
        bpy.ops.object.shape_key_remove(all=True, apply_mix=True)

    mesh = human_obj.data
    mesh.materials.clear()
    # 0=skin, 1=pants, 2=boots, 3=eyes, 4=coat_mat
    for m in (skin_mat, mats["pants"], mats["boots"], mats["eye_dark"], coat_mat):
        mesh.materials.append(m)

    hand_vs = _get_vgroup_set(human_obj, ("wrist.", "metacarpal", "joint-l-finger", "joint-r-finger", "finger"))
    eye_vs = _get_vgroup_set(human_obj, ("helper-l-eye", "helper-r-eye", "eye.L", "eye.R"))
    foot_vs = _get_vgroup_set(human_obj, ("foot.", "toe", "joint-l-ankle", "joint-r-ankle"))

    min_z = min(v.co.z for v in mesh.vertices)
    max_z = max(v.co.z for v in mesh.vertices)
    span_z = max(0.5, max_z - min_z)

    v_slot = [0] * len(mesh.vertices)
    for v in mesh.vertices:
        zn = (v.co.z - min_z) / span_z
        if v.index in eye_vs:
            v_slot[v.index] = 3
        elif zn <= 0.115 or (v.index in foot_vs and zn < 0.13):
            v_slot[v.index] = 2
            v.co += Vector((v.normal.x * 0.006, v.normal.y * 0.008, max(0.0, v.normal.z * 0.004)))
        elif v.index in hand_vs or zn > 0.81:
            v_slot[v.index] = 0
        elif zn > 0.50:
            v_slot[v.index] = 4
        else:
            v_slot[v.index] = 1
            v.co += v.normal * 0.0045

    for poly in mesh.polygons:
        c = [0, 0, 0, 0, 0]
        for vi in poly.vertices:
            c[v_slot[vi]] += 1
        poly.material_index = max(range(5), key=lambda idx: c[idx])
        poly.use_smooth = True
    mesh.update()
    apply_box_uvs(human_obj, 1.3)


def create_makehuman_character(name, location, yaw, pose, coat_mat, scarf_mat, skin_mat,
                               scale_factor, mats, col, has_beanie=False, gender=0.5, decimate_ratio=0.30):
    """@brief Cree un personnage humain MPFB2 complet avec parka 3D sans couture, pantalon, bottes, mains 5 doigts et visage propre."""
    macro = TargetService.get_default_macro_info_dict()
    macro["gender"] = gender
    macro["age"] = 0.34
    macro["muscle"] = 0.48
    macro["weight"] = 0.46
    h = HumanService.create_human(
        mask_helpers=True, detailed_helpers=True, extra_vertex_groups=True,
        feet_on_ground=True, scale=0.104 * scale_factor, macro_detail_dict=macro,
    )
    h.name = f"{name}_Body"
    rig = HumanService.add_builtin_rig(h, "default", import_weights=True)
    _apply_human_pose(rig, pose)
    _color_mpfb_underbody(h, skin_mat, coat_mat, mats)
    bpy.context.view_layer.update()

    garments = _build_3d_winter_garments(rig, h, coat_mat, scarf_mat, mats, scale_factor, has_beanie, col)

    bpy.ops.object.select_all(action="DESELECT")
    h.select_set(True)
    bpy.context.view_layer.objects.active = h
    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    for mtype in ("ARMATURE", "MASK"):
        for mod in list(h.modifiers):
            if mod.type == mtype:
                bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.data.objects.remove(rig, do_unlink=True)

    if decimate_ratio < 0.99:
        dec = h.modifiers.new(name="DecimateWeb", type="DECIMATE")
        dec.ratio = decimate_ratio
        dec.delimit = {"MATERIAL"}
        bpy.ops.object.modifier_apply(modifier=dec.name)

    # Fusionne le corps MPFB2 et sa parka/coiffure 3D en un personnage unique propre !
    bpy.ops.object.select_all(action="DESELECT")
    h.select_set(True)
    for g in garments:
        g.select_set(True)
    bpy.context.view_layer.objects.active = h
    bpy.ops.object.join()
    joined = bpy.context.active_object
    joined.name = name
    for c in list(joined.users_collection):
        c.objects.unlink(joined)
    col.objects.link(joined)

    tx, ty = location
    min_z = min(v.co.z for v in joined.data.vertices)
    # Tient compte du plancher en bois du Hangar si le personnage se tient sous ou sur les marches du Hangar (0, 6.2)
    in_hangar = abs(tx) < 3.15 and 4.05 <= ty <= 8.35
    on_step = abs(tx) < 1.65 and 3.55 <= ty < 4.05
    deck_boost = 0.36 if in_hangar else (0.16 if on_step else 0.0)
    joined.location = (tx, ty, terrain_height(tx, ty) + deck_boost - min_z)
    joined.rotation_euler = (0.0, 0.0, yaw)
    return joined


def export_first_person_hand_glb(mats, col, glb_filepath):
    """@brief Extrait depuis MPFB2 une vraie main droite humaine 5 doigts lisse (Subsurf) orientee droit vers l'avant (-Y Blender = -Z glTF)
              avec manche de manteau d'hiver + revers, sans aucun moignon d'avant-bras ni cube helper !
    """
    macro = TargetService.get_default_macro_info_dict()
    macro["gender"] = 0.82
    macro["age"] = 0.30
    macro["muscle"] = 0.50
    h = HumanService.create_human(
        mask_helpers=True, detailed_helpers=True, extra_vertex_groups=True,
        feet_on_ground=True, scale=0.104, macro_detail_dict=macro,
    )
    rig = HumanService.add_builtin_rig(h, "default", import_weights=True)

    # Oriente l'avant-bras et la main droite MPFB2 droit vers l'avant (-Y Blender -> -Z Three.js !) paume vers le bas-gauche naturel
    pb = rig.pose.bones
    for b in pb:
        b.rotation_mode = "XYZ"
    pb["upperarm01.R"].rotation_euler = (-0.55, 0.0, 0.45)
    pb["lowerarm01.R"].rotation_euler = (-0.65, 0.25, 0.10)
    pb["wrist.R"].rotation_euler = (0.12, -0.15, 0.0)

    bpy.ops.object.select_all(action="DESELECT")
    h.select_set(True)
    bpy.context.view_layer.objects.active = h
    if h.data.shape_keys is not None:
        bpy.ops.object.shape_key_remove(all=True, apply_mix=True)
    bpy.context.view_layer.update()

    mw = rig.matrix_world
    p_wr = (mw @ pb["wrist.R"].head).copy()
    p_hand_tip = (mw @ pb["metacarpal2.R"].tail).copy()
    fwd_dir = (p_hand_tip - p_wr).normalized()

    body_vs = _get_vgroup_set(h, ("body",), min_w=0.5)
    helper_vs = _get_vgroup_set(h, ("HelperGeometry", "JointCubes"), min_w=0.01)
    hand_only_vs = _get_vgroup_set(
        h, ("wrist.R", "metacarpal1.R", "metacarpal2.R", "metacarpal3.R", "metacarpal4.R"), min_w=0.04
    )

    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    for mtype in ("ARMATURE", "MASK"):
        for mod in list(h.modifiers):
            if mod.type == mtype:
                bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.data.objects.remove(rig, do_unlink=True)

    # Coupe nette autour du poignet (disque radial < 0.068m autour de p_wr et proj >= -0.015m) pour isoler 100% la main de l'avant-bras !
    bm = bmesh.new()
    bm.from_mesh(h.data)
    bm.verts.ensure_lookup_table()
    cut_arm = []
    for v in bm.verts:
        rel = v.co - p_wr
        proj = rel.dot(fwd_dir)
        perp = (rel - fwd_dir * proj).length
        if v.index in helper_vs or v.index not in body_vs or proj < -0.012 or (proj < 0.025 and perp > 0.058):
            cut_arm.append(v)
    bmesh.ops.delete(bm, geom=cut_arm, context="VERTS")
    bm.verts.ensure_lookup_table()

    # BFS strictement depuis les métacarpes de la paume droite !
    palm_vs = _get_vgroup_set(h, ("metacarpal1.R", "metacarpal2.R", "metacarpal3.R", "metacarpal4.R"), min_w=0.10)
    seeds = [v for v in bm.verts if (rel := v.co - p_wr).length < 0.12 and rel.dot(fwd_dir) > 0.015]
    if palm_vs:
        s_palm = [v for v in seeds if v.index in palm_vs]
        if s_palm:
            seeds = s_palm
    visited = set(seeds)
    stack = list(seeds)
    while stack:
        cur = stack.pop()
        for e in cur.link_edges:
            nb = e.other_vert(cur)
            if nb not in visited:
                visited.add(nb)
                stack.append(nb)

    to_del = [v for v in bm.verts if v not in visited]
    bmesh.ops.delete(bm, geom=to_del, context="VERTS")
    bm.to_mesh(h.data)
    bm.free()

    # Aligne exactement fwd_dir sur -Y Blender (-Z en Three.js !) et le dos de la main vers +Z Blender (+Y en Three.js !)
    target_fwd = Vector((0.0, -1.0, 0.0))
    rot_q = fwd_dir.rotation_difference(target_fwd)
    rot_m = rot_q.to_matrix()
    for v in h.data.vertices:
        v.co = rot_m @ (v.co - p_wr)

    h.data.materials.clear()
    h.data.materials.append(mats["skin_warm"])
    for p in h.data.polygons:
        p.use_smooth = True

    # Lissage Catmull-Clark pour des doigts, articulations et pouce 100% organiques !
    for c in list(h.users_collection):
        c.objects.unlink(h)
    col.objects.link(h)
    bpy.ops.object.select_all(action="DESELECT")
    h.select_set(True)
    bpy.context.view_layer.objects.active = h
    sub = h.modifiers.new(name="SmoothHand", type="SUBSURF")
    sub.levels = 1
    bpy.ops.object.modifier_apply(modifier=sub.name)

    # Ajoute la manche d'hiver PBR le long de +Y Blender (+Z Three.js, du poignet y=0 vers le coude y=+0.30) !
    bm_sl = bmesh.new()
    sl_pts = [Vector((0.0, -0.008, -0.004)), Vector((0.015, 0.14, -0.025)), Vector((0.035, 0.30, -0.055))]
    _loft_tube(bm_sl, sl_pts, [(0.044, 0.038), (0.054, 0.048), (0.064, 0.058)], segs=20)
    bmesh.ops.recalc_face_normals(bm_sl, faces=bm_sl.faces)
    msl = bpy.data.meshes.new("FP_Sleeve_Mesh")
    bm_sl.to_mesh(msl)
    bm_sl.free()
    for p in msl.polygons:
        p.use_smooth = True
    osl = bpy.data.objects.new("FP_Sleeve", msl)
    osl.data.materials.append(mats["coat_navy"])
    apply_box_uvs(osl, 1.8)
    col.objects.link(osl)

    bpy.ops.object.select_all(action="DESELECT")
    h.select_set(True)
    osl.select_set(True)
    bpy.context.view_layer.objects.active = h
    bpy.ops.object.join()
    fp_arm = bpy.context.active_object
    fp_arm.name = "FP_Human_RightHand"
    fp_arm.location = (0.0, 0.0, 0.0)

    bpy.ops.object.select_all(action="DESELECT")
    fp_arm.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=glb_filepath,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="WEBP",
        export_image_quality=90,
    )
    return fp_arm
