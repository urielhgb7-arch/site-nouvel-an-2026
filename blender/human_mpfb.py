"""@file human_mpfb.py
@brief Generation de vrais personnages humains 3D anatomiques (MakeHuman / MPFB2 CC0) habilles d'hiver et poses.
"""

import math
import bpy
import bmesh
from mathutils import Vector
from bl_ext.blender_org.mpfb.services.humanservice import HumanService
from bl_ext.blender_org.mpfb.services.targetservice import TargetService
from materials_and_env import terrain_height


def _get_vgroup_set(obj, prefixes):
    """@brief Retourne l'ensemble des indices de sommets appartenant aux groupes dont le nom commence par prefixes."""
    target_ids = {vg.index for vg in obj.vertex_groups if any(vg.name.startswith(p) for p in prefixes)}
    matched = set()
    if not target_ids:
        return matched
    for v in obj.data.vertices:
        for g in v.groups:
            if g.group in target_ids and g.weight > 0.22:
                matched.add(v.index)
                break
    return matched


def _dress_and_sculpt_garments(human_obj, coat_mat, scarf_mat, skin_mat, mats, has_beanie=False):
    """@brief Habille le maillage anatomique MakeHuman (veste d'hiver cintree, pantalon, bottes, cheveux/bonnet, mains reelles)."""
    # Supprime d'abord la geometrie helper MakeHuman via le modificateur 'Hide helpers'
    bpy.ops.object.select_all(action="DESELECT")
    human_obj.select_set(True)
    bpy.context.view_layer.objects.active = human_obj
    if human_obj.data.shape_keys is not None:
        bpy.ops.object.shape_key_remove(all=True, apply_mix=True)

    mesh = human_obj.data
    mesh.materials.clear()
    # Slots : 0=skin, 1=coat, 2=pants, 3=boots, 4=hair, 5=scarf_or_beanie
    for m in (skin_mat, coat_mat, mats["pants"], mats["boots"], mats["hair_dark"], scarf_mat):
        mesh.materials.append(m)

    scalp_vs = _get_vgroup_set(human_obj, ("scalp",))
    hand_vs = _get_vgroup_set(human_obj, ("wrist.", "metacarpal", "joint-l-finger", "joint-r-finger", "finger"))
    foot_vs = _get_vgroup_set(human_obj, ("foot.", "toe", "joint-l-ankle", "joint-r-ankle"))
    leg_vs = _get_vgroup_set(human_obj, ("pelvis.", "upperleg", "lowerleg"))

    min_z = min(v.co.z for v in mesh.vertices)
    max_z = max(v.co.z for v in mesh.vertices)
    span_z = max(0.5, max_z - min_z)

    vert_slot = [0] * len(mesh.vertices)
    offsets = [Vector((0.0, 0.0, 0.0)) for _ in mesh.vertices]

    for v in mesh.vertices:
        zn = (v.co.z - min_z) / span_z
        n = v.normal
        # Chevelure / bonnet : sommet du crane + arriere de la tete/nuque (y > -0.018 car le visage regarde vers -Y !)
        is_hair = (zn > 0.952) or (zn > 0.888 and v.co.y > -0.018) or (v.index in scalp_vs and zn > 0.90 and v.co.y > -0.045)
        if is_hair:
            vert_slot[v.index] = 5 if has_beanie else 4
            offsets[v.index] = n * (0.013 if has_beanie else 0.009)
        elif zn <= 0.098 or (v.index in foot_vs and zn < 0.115):
            vert_slot[v.index] = 3
            toe_smooth = 0.009 if v.co.y < -0.05 else 0.006
            offsets[v.index] = Vector((n.x * 0.007, n.y * toe_smooth, max(0.0, n.z * 0.005)))
        elif v.index in hand_vs:
            vert_slot[v.index] = 0
        elif zn > 0.856:
            vert_slot[v.index] = 0
        elif zn > 0.832:
            # Col / echarpe strictement autour de la base du cou (jamais sur le visage !)
            vert_slot[v.index] = 5
            offsets[v.index] = n * 0.012
        elif zn >= 0.495 and (zn > 0.535 or v.index not in leg_vs):
            vert_slot[v.index] = 1
            fold = 0.011 + 0.0018 * math.sin(zn * 42.0 + v.co.x * 12.0)
            offsets[v.index] = n * fold
        else:
            vert_slot[v.index] = 2
            offsets[v.index] = n * 0.006

    for v in mesh.vertices:
        v.co += offsets[v.index]

    for poly in mesh.polygons:
        counts = [0, 0, 0, 0, 0, 0]
        for vi in poly.vertices:
            counts[vert_slot[vi]] += 1
        poly.material_index = max(range(6), key=lambda idx: counts[idx])
        poly.use_smooth = True
    mesh.update()


def _apply_human_pose(rig, pose):
    """@brief Applique une posture humaine naturelle au squelette MakeHuman (face orientee vers -Y)."""
    pb = rig.pose.bones
    for b in pb:
        b.rotation_mode = "XYZ"

    # Sortie de l'A-pose : ramene les deux bras naturellement le long du corps (-Z sur L, +Z sur R) !
    pb["upperarm01.L"].rotation_euler = (0.05, 0.0, -0.56)
    pb["upperarm01.R"].rotation_euler = (0.05, 0.0, 0.56)
    pb["lowerarm01.L"].rotation_euler = (0.14, 0.0, -0.05)
    pb["lowerarm01.R"].rotation_euler = (0.14, 0.0, 0.05)
    pb["upperleg01.L"].rotation_euler = (0.02, 0.0, -0.02)
    pb["upperleg01.R"].rotation_euler = (-0.02, 0.0, 0.02)

    if pose == "observer_bridge":
        pb["head"].rotation_euler = (-0.06, 0.0, 0.0)
        pb["spine02"].rotation_euler = (-0.02, 0.0, 0.0)
    elif pose == "cheer_both":
        pb["upperarm01.L"].rotation_euler = (0.28, 0.0, 1.65)
        pb["upperarm01.R"].rotation_euler = (0.28, 0.0, -1.65)
        pb["lowerarm01.L"].rotation_euler = (0.25, 0.0, 0.0)
        pb["lowerarm01.R"].rotation_euler = (0.25, 0.0, 0.0)
        pb["head"].rotation_euler = (-0.24, 0.0, 0.0)
    elif pose == "point_sky":
        pb["upperarm01.R"].rotation_euler = (0.42, 0.0, -1.45)
        pb["lowerarm01.R"].rotation_euler = (0.16, 0.0, 0.0)
        pb["head"].rotation_euler = (-0.24, 0.0, -0.08)
    elif pose == "wave_high":
        pb["upperarm01.L"].rotation_euler = (0.28, 0.0, 1.52)
        pb["lowerarm01.L"].rotation_euler = (0.32, 0.0, 0.0)
        pb["head"].rotation_euler = (-0.22, 0.0, 0.08)
    elif pose == "hold_lantern":
        pb["upperarm01.R"].rotation_euler = (0.48, 0.0, 0.46)
        pb["lowerarm01.R"].rotation_euler = (0.68, 0.0, 0.0)
        pb["head"].rotation_euler = (-0.18, 0.0, 0.0)
    else:
        pb["head"].rotation_euler = (-0.20, 0.0, 0.04)


def create_makehuman_character(name, location, yaw, pose, coat_mat, scarf_mat, skin_mat,
                               scale_factor, mats, col, has_beanie=False, gender=0.5, decimate_ratio=0.18):
    """@brief Cree un personnage humain 3D MakeHuman habille, pose, optimise et ancre exactement sur le sol."""
    macro = TargetService.get_default_macro_info_dict()
    macro["gender"] = gender
    macro["age"] = 0.34
    macro["muscle"] = 0.48
    macro["weight"] = 0.45
    h = HumanService.create_human(
        mask_helpers=True, detailed_helpers=True, extra_vertex_groups=True,
        feet_on_ground=True, scale=0.104 * scale_factor, macro_detail_dict=macro,
    )
    h.name = f"{name}_Raw"
    rig = HumanService.add_builtin_rig(h, "default", import_weights=True)
    _apply_human_pose(rig, pose)
    _dress_and_sculpt_garments(h, coat_mat, scarf_mat, skin_mat, mats, has_beanie=has_beanie)
    bpy.context.view_layer.update()

    # Fige la pose squelettique puis applique 'Hide helpers' (MASK) et supprime l'armature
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

    h.name = name
    for c in list(h.users_collection):
        c.objects.unlink(h)
    col.objects.link(h)

    tx, ty = location
    # Hauteur sol reelle : tient compte du socle du pavillon si le personnage est proche de (0, 4.8) !
    dist_pav = math.hypot(tx - 0.0, ty - 4.8)
    pav_offset = 0.44 if dist_pav < 2.72 else (0.22 if dist_pav < 3.35 else 0.0)
    min_z = min(v.co.z for v in h.data.vertices)
    h.location = (tx, ty, terrain_height(tx, ty) + pav_offset - min_z)
    h.rotation_euler = (0.0, 0.0, yaw)
    return h


def export_makehuman_observer_glb(mats, col, glb_filepath):
    """@brief Exporte l'observateur humain MakeHuman haute definition (public/assets/human-observer.glb) pour le Pont Bifrost."""
    obs = create_makehuman_character(
        "Human_Observer", (0.0, 0.0), 0.0, "observer_bridge",
        mats["coat_slate"], mats["coat_navy"], mats["skin_light"],
        1.0, mats, col, has_beanie=False, gender=0.82, decimate_ratio=0.36,
    )
    obs.location = (0.0, 0.0, -min(v.co.z for v in obs.data.vertices))
    bpy.ops.object.select_all(action="DESELECT")
    obs.select_set(True)
    bpy.context.view_layer.objects.active = obs
    bpy.ops.export_scene.gltf(
        filepath=glb_filepath,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_normals=True,
        export_materials="EXPORT",
    )
    return obs
