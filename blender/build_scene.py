"""@file build_scene.py
@brief Orchestre sous Blender 5.3 l'assemblage PBR realiste de la clairiere hivernale :
       - Hangar Nordique en charpente bois massif + bardeaux d'ardoise + socle Asgardien du Gant sous le Hangar,
       - 20 epiceas boreaux realistes (premier plan + lisiere forestiere profonde),
       - 11 humains MPFB2 habilles en parkas 3D rassembles autour du point d'impact du Bifrost et devant le Hangar,
       - Export GLB WebP (scene-nouvel-an.glb + fp-hand.glb) et rendus studio de controle.
"""

import math
import os
import sys
import bpy
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from materials_and_env import build_materials, build_terrain, build_pavilion, terrain_height
from sculpt_assets import create_pine_tree, create_gift_boxes, create_numerals
from human_mpfb import create_makehuman_character, export_first_person_hand_glb

ROOT_DIR = os.path.dirname(SCRIPT_DIR)
PUBLIC_ASSETS = os.path.join(ROOT_DIR, "public", "assets")
PREVIEW_DIR = os.path.join(ROOT_DIR, "blender", "renders")


def _clear_scene():
    """@brief Vide completement la scene par defaut."""
    bpy.ops.wm.read_factory_settings(use_empty=True)


def _setup_world_and_lights(col):
    """@brief Configure le ciel bleu nuit, la lune et la lumiere chaude ambre sous le Hangar en charpente."""
    scene = bpy.context.scene
    world = bpy.data.worlds.new("Night_Sky_World")
    scene.world = world
    if world.node_tree is None:
        world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.010, 0.020, 0.052, 1.0)
        bg.inputs["Strength"].default_value = 0.75

    sun_data = bpy.data.lights.new("Moon_Key", type="SUN")
    sun_data.energy = 1.45
    sun_data.color = (0.64, 0.78, 1.0)
    sun = bpy.data.objects.new("Moon_Key", sun_data)
    sun.rotation_euler = (math.radians(52), math.radians(-18), math.radians(140))
    col.objects.link(sun)

    pav_data = bpy.data.lights.new("Hangar_Warm", type="POINT")
    pav_data.energy = 520.0
    pav_data.color = (1.0, 0.72, 0.36)
    pav_data.shadow_soft_size = 1.2
    pav = bpy.data.objects.new("Hangar_Warm", pav_data)
    pav.location = (0.0, 5.8, terrain_height(0.0, 5.8) + 2.4)
    col.objects.link(pav)

    seal_data = bpy.data.lights.new("Bifrost_Impact_Fill", type="AREA")
    seal_data.energy = 180.0
    seal_data.size = 5.5
    seal_data.color = (0.48, 0.85, 1.0)
    seal_l = bpy.data.objects.new("Bifrost_Impact_Fill", seal_data)
    seal_l.location = (0.0, -0.4, 3.8)
    seal_l.rotation_euler = (math.radians(12), 0.0, 0.0)
    col.objects.link(seal_l)


def _aim_camera(cam_obj, pos, target, lens=32.0):
    """@brief Oriente une camera vers une cible 3D precise."""
    cam_obj.location = Vector(pos)
    cam_obj.rotation_euler = (Vector(target) - cam_obj.location).to_track_quat("-Z", "Y").to_euler()
    cam_obj.data.lens = lens


def _render_view(scene, cam_obj, filepath, width, height, samples=24):
    """@brief Rend une image PNG de verification."""
    scene.camera = cam_obj
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = filepath
    if scene.render.engine == "CYCLES":
        scene.cycles.samples = samples
    elif hasattr(scene, "eevee") and hasattr(scene.eevee, "taa_render_samples"):
        scene.eevee.taa_render_samples = samples
    bpy.ops.render.render(write_still=True)


def build_all():
    """@brief Assemble la scene PBR, exporte scene-nouvel-an.glb + fp-hand.glb et rend les vues de verification."""
    os.makedirs(PUBLIC_ASSETS, exist_ok=True)
    os.makedirs(PREVIEW_DIR, exist_ok=True)
    _clear_scene()

    col_env = bpy.data.collections.new("Environment")
    col_trees = bpy.data.collections.new("Pine_Forest")
    col_chars = bpy.data.collections.new("Gathering_Crowd")
    col_nums = bpy.data.collections.new("Numerals")
    col_lights = bpy.data.collections.new("Lights_And_Cam")
    for c in (col_env, col_trees, col_chars, col_nums, col_lights):
        bpy.context.scene.collection.children.link(c)

    mats = build_materials()
    build_terrain(mats, col_env)
    build_pavilion(mats, col_env, center=(0.0, 6.2))
    create_gift_boxes(mats, col_env, center=(0.0, 6.2))

    # 18 epiceas boreaux realistes (encadrent la clairiere + lisiere forestiere dense derriere le Hangar !)
    tree_specs = [
        (-7.4, 0.8, 1.12, 11),
        (-6.2, 5.2, 1.26, 12),
        (-9.2, 7.8, 1.38, 13),
        (-5.4, 11.4, 1.28, 14),
        (-10.8, 3.6, 1.22, 15),
        (-7.8, -2.6, 0.96, 16),
        (7.3, 1.0, 1.15, 21),
        (6.1, 5.5, 1.30, 22),
        (9.3, 8.2, 1.40, 23),
        (5.5, 11.6, 1.24, 24),
        (10.6, 4.0, 1.20, 25),
        (7.6, -2.4, 0.98, 26),
        # Rideau forestier profond en arriere-plan (comme sur le concept art !)
        (-2.6, 13.2, 1.36, 31),
        (0.4, 14.0, 1.44, 32),
        (3.1, 13.0, 1.32, 33),
        (-8.6, 12.8, 1.42, 34),
        (8.8, 12.6, 1.38, 35),
        (-12.4, 8.8, 1.34, 36),
    ]
    # 4 archetypes d'epiceas boreaux partages en memoire glTF (reduit le poids GLB de 31 Mo a ~4 Mo !)
    archetypes = [
        create_pine_tree(f"Pine_Tree_{a:02d}", tree_specs[a][:2], 1.0, mats, col_trees, seed=tree_specs[a][3])
        for a in range(4)
    ]
    for i, (tx, ty, ts, sd) in enumerate(tree_specs):
        if i < 4:
            tr = archetypes[i]
            tr.scale = (ts, ts, ts)
            tr.location = (tx, ty, terrain_height(tx, ty) - 0.10)
        else:
            src = archetypes[i % 4]
            inst = bpy.data.objects.new(f"Pine_Tree_{i:02d}", src.data)
            inst.location = (tx, ty, terrain_height(tx, ty) - 0.10)
            inst.scale = (ts, ts, ts * (0.95 + (sd % 3) * 0.04))
            inst.rotation_euler = (0.0, 0.0, (sd * 1.37) % (math.pi * 2.0))
            col_trees.objects.link(inst)

    # 11 humains MPFB2 disposes en cercle autour du point d'impact du Bifrost (0.0, 0.4) et devant le Hangar (0.0, 6.2) !
    impact_x, impact_y = 0.0, 0.4
    crowd_specs = [
        ("Char_01", (-3.85, 0.65), "watch_calm", "coat_ruby", "scarf_white", "skin_light", 1.02, False),
        ("Char_02", (-3.25, 2.25), "point_sky", "coat_navy", "scarf_gold", "skin_warm", 0.99, False),
        ("Char_03", (-2.15, 3.35), "watch_calm", "coat_cream", "scarf_ruby", "skin_deep", 0.95, True),
        ("Char_04", (-1.15, 3.85), "hold_lantern", "coat_pine", "scarf_white", "skin_warm", 1.01, False),
        ("Char_05", (1.15, 3.85), "watch_calm", "coat_slate", "scarf_ruby", "skin_light", 1.03, False),
        ("Char_06", (2.25, 3.30), "wave_high", "coat_cream", "scarf_gold", "skin_deep", 0.97, False),
        ("Char_07", (3.30, 2.15), "point_sky", "coat_navy", "scarf_white", "skin_warm", 1.01, True),
        ("Char_08", (3.90, 0.55), "cheer_both", "coat_pine", "scarf_gold", "skin_light", 0.97, False),
        ("Char_09", (-3.55, -1.35), "watch_calm", "coat_slate", "scarf_gold", "skin_warm", 1.00, True),
        ("Char_10", (3.60, -1.25), "point_sky", "coat_ruby", "scarf_white", "skin_deep", 0.98, False),
        # Gardien sous le Hangar admirant le Gant de l'Infini sur son socle !
        ("Char_11", (-1.85, 5.55), "watch_calm", "coat_pine", "scarf_gold", "skin_light", 1.00, False),
    ]
    for idx, (name, (cx, cy), pose, cm, sm, skm, sc, beanie) in enumerate(crowd_specs):
        target_x, target_y = (0.0, 5.85) if name == "Char_11" else (impact_x, impact_y)
        yaw = math.atan2(target_y - cy, target_x - cx) + math.pi * 0.5
        create_makehuman_character(
            name, (cx, cy), yaw, pose,
            mats[cm], mats[sm], mats[skm], sc, mats, col_chars,
            has_beanie=beanie, gender=0.18 if idx % 2 == 1 else 0.84, decimate_ratio=0.28,
        )

    numerals = create_numerals(mats, col_nums)
    _setup_world_and_lights(col_lights)

    export_objs = []
    for c in (col_env, col_trees, col_chars, col_nums):
        export_objs.extend(c.objects)
    bpy.ops.object.select_all(action="DESELECT")
    for o in export_objs:
        o.select_set(True)

    glb_path = os.path.join(PUBLIC_ASSETS, "scene-nouvel-an.glb")
    tmp_glb = os.path.join(PREVIEW_DIR, "_tmp_scene.glb")
    bpy.ops.export_scene.gltf(
        filepath=tmp_glb,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=False,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="WEBP",
        export_image_quality=88,
    )
    os.replace(tmp_glb, glb_path)
    print(f"EXPORTED_GLB={glb_path} SIZE={os.path.getsize(glb_path)}")

    # Export de la main droite subjective 1re personne MPFB2 (fp-hand.glb) !
    col_fp = bpy.data.collections.new("FP_Hand_Col")
    bpy.context.scene.collection.children.link(col_fp)
    fp_glb = os.path.join(PUBLIC_ASSETS, "fp-hand.glb")
    export_first_person_hand_glb(mats, col_fp, fp_glb)
    print(f"EXPORTED_FP_HAND={fp_glb} SIZE={os.path.getsize(fp_glb)}")
    col_fp.hide_render = True

    scene = bpy.context.scene
    for eng in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE", "CYCLES"):
        try:
            scene.render.engine = eng
            break
        except TypeError:
            continue

    cam_data = bpy.data.cameras.new("Preview_Cam")
    cam = bpy.data.objects.new("Preview_Cam", cam_data)
    col_lights.objects.link(cam)

    numerals["Num_6"].hide_render = True
    _aim_camera(cam, (0.0, -8.8, 3.2), (0.0, 5.2, 2.4), lens=26.0)
    _render_view(scene, cam, os.path.join(PREVIEW_DIR, "blender-wide-2027.png"), 1280, 720, samples=24)
    _render_view(scene, cam, os.path.join(PUBLIC_ASSETS, "poster-nouvel-an.png"), 1280, 720, samples=20)

    # Gros plan sur le Hangar en charpente PBR, les sapins boreaux et les humains MPFB2 en parkas 3D
    _aim_camera(cam, (-2.6, 0.2, 1.95), (0.0, 5.8, 2.05), lens=34.0)
    _render_view(scene, cam, os.path.join(PREVIEW_DIR, "blender-hangar-humans.png"), 1280, 720, samples=28)

    blend_path = os.path.join(ROOT_DIR, "blender", "scene-nouvel-an-2027.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    print(f"SAVED_BLEND={blend_path}")


if __name__ == "__main__":
    build_all()
