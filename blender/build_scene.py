"""@file build_scene.py
@brief Orchestre la creation Blender 5.3 de la scene Nouvel An 2027, l'export GLB et les rendus de controle.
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
from human_mpfb import create_makehuman_character, export_makehuman_observer_glb

ROOT_DIR = os.path.dirname(SCRIPT_DIR)
PUBLIC_ASSETS = os.path.join(ROOT_DIR, "public", "assets")
PREVIEW_DIR = os.path.join(ROOT_DIR, "blender", "renders")


def _clear_scene():
    """@brief Vide completement la scene par defaut."""
    bpy.ops.wm.read_factory_settings(use_empty=True)


def _setup_world_and_lights(col):
    """@brief Configure le ciel bleu nuit, la lune, l'eclairage chaud du pavillon et l'accent rubis."""
    scene = bpy.context.scene
    world = bpy.data.worlds.new("Night_Sky_World")
    scene.world = world
    if world.node_tree is None:
        world.use_nodes = True
    nt = world.node_tree
    bg = nt.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.012, 0.025, 0.068, 1.0)
        bg.inputs["Strength"].default_value = 0.85

    # Lumiere lunaire bleutee de contour
    sun_data = bpy.data.lights.new("Moon_Key", type="SUN")
    sun_data.energy = 1.65
    sun_data.color = (0.68, 0.80, 1.0)
    sun = bpy.data.objects.new("Moon_Key", sun_data)
    sun.rotation_euler = (math.radians(52), math.radians(-18), math.radians(140))
    col.objects.link(sun)

    # Halo chaud interieur du pavillon illumine
    pav_data = bpy.data.lights.new("Pavilion_Warm", type="POINT")
    pav_data.energy = 420.0
    pav_data.color = (1.0, 0.78, 0.45)
    pav_data.shadow_soft_size = 1.1
    pav = bpy.data.objects.new("Pavilion_Warm", pav_data)
    pav.location = (0.0, 4.6, terrain_height(0.0, 4.6) + 2.1)
    col.objects.link(pav)

    # Accent rubis discret sur le ciel / haut du pavillon
    ruby_data = bpy.data.lights.new("Ruby_Accent", type="POINT")
    ruby_data.energy = 140.0
    ruby_data.color = (0.95, 0.24, 0.34)
    ruby_data.shadow_soft_size = 0.9
    ruby = bpy.data.objects.new("Ruby_Accent", ruby_data)
    ruby.location = (0.0, 4.8, 7.6)
    col.objects.link(ruby)

    # Lumiere d'appoint douce sur le rassemblement
    crowd_data = bpy.data.lights.new("Crowd_Fill", type="AREA")
    crowd_data.energy = 110.0
    crowd_data.size = 6.0
    crowd_data.color = (0.78, 0.86, 1.0)
    crowd = bpy.data.objects.new("Crowd_Fill", crowd_data)
    crowd.location = (0.0, -5.5, 4.2)
    crowd.rotation_euler = (math.radians(64), 0.0, 0.0)
    col.objects.link(crowd)


def _aim_camera(cam_obj, pos, target, lens=32.0):
    """@brief Oriente une camera vers une cible 3D precise."""
    cam_obj.location = Vector(pos)
    direction = Vector(target) - cam_obj.location
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    cam_obj.data.lens = lens


def _render_view(scene, cam_obj, filepath, width, height, samples=24):
    """@brief Rend une image PNG de verification (EEVEE Next / Cycles fallback)."""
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
    """@brief Assemble la scene, exporte le GLB optimise et produit les rendus de verification."""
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
    build_pavilion(mats, col_env, center=(0.0, 4.8))
    create_gift_boxes(mats, col_env, center=(0.0, 4.8))

    # 12 sapins sculptes encadrant le pavillon (corridor central ouvert vers le ciel)
    tree_specs = [
        (-8.2, 1.5, 1.12, 11),
        (-6.4, 5.8, 1.28, 12),
        (-9.4, 8.2, 1.38, 13),
        (-5.2, 10.6, 1.18, 14),
        (-11.2, 4.2, 1.25, 15),
        (-7.6, -1.8, 0.92, 16),
        (8.0, 1.8, 1.16, 21),
        (6.3, 6.2, 1.32, 22),
        (9.5, 8.8, 1.42, 23),
        (5.4, 10.8, 1.12, 24),
        (11.0, 4.6, 1.22, 25),
        (7.4, -1.6, 0.94, 26),
    ]
    for i, (tx, ty, ts, sd) in enumerate(tree_specs):
        create_pine_tree(f"Pine_Tree_{i:02d}", (tx, ty), ts, mats, col_trees, seed=sd)

    # 11 personnages humains realistes disposes en arc autour du sceau d'atterrissage et du pavillon (comme sur le concept art !)
    crowd_specs = [
        ("Char_01", (-3.85, 1.15), "watch_calm", "coat_ruby", "scarf_white", "skin_light", 1.02, False),
        ("Char_02", (-3.10, 2.05), "point_sky", "coat_navy", "scarf_gold", "skin_warm", 0.99, False),
        ("Char_03", (-2.35, 2.65), "watch_calm", "coat_cream", "scarf_ruby", "skin_deep", 0.94, True),
        ("Char_04", (-1.55, 3.05), "hold_lantern", "coat_pine", "scarf_white", "skin_warm", 1.01, False),
        ("Char_05", (-0.65, 3.25), "watch_calm", "coat_slate", "scarf_ruby", "skin_light", 1.04, False),
        ("Char_06", (0.75, 3.20), "wave_high", "coat_cream", "scarf_gold", "skin_deep", 0.97, False),
        ("Char_07", (1.65, 2.95), "point_sky", "coat_navy", "scarf_white", "skin_warm", 1.02, True),
        ("Char_08", (2.55, 2.50), "watch_calm", "coat_pine", "scarf_gold", "skin_light", 0.96, False),
        ("Char_09", (3.35, 1.85), "cheer_both", "coat_ruby", "scarf_ruby", "skin_deep", 0.98, False),
        ("Char_10", (4.05, 1.05), "hold_lantern", "coat_slate", "scarf_gold", "skin_warm", 1.00, True),
        ("Char_11", (-4.45, 2.25), "cheer_both", "coat_pine", "scarf_white", "skin_light", 0.92, False),
    ]
    for idx, (name, (cx, cy), pose, cm, sm, skm, sc, beanie) in enumerate(crowd_specs):
        # MakeHuman regarde vers -Y : yaw = atan2(dy, dx) + pi/2 oriente le visage vers la clairiere/pavillon !
        yaw = math.atan2(1.2 - cy, 0.0 - cx) + math.pi * 0.5
        create_makehuman_character(
            name, (cx, cy), yaw, pose,
            mats[cm], mats[sm], mats[skm], sc, mats, col_chars,
            has_beanie=beanie, gender=0.15 if idx % 2 == 1 else 0.85, decimate_ratio=0.16,
        )

    numerals = create_numerals(mats, col_nums)
    _setup_world_and_lights(col_lights)

    # Export GLB propre (sans camera ni lumieres)
    export_objs = []
    for c in (col_env, col_trees, col_chars, col_nums):
        export_objs.extend(c.objects)
    bpy.ops.object.select_all(action="DESELECT")
    for o in export_objs:
        o.select_set(True)

    glb_path = os.path.join(PUBLIC_ASSETS, "scene-nouvel-an.glb")
    bpy.ops.export_scene.gltf(
        filepath=glb_path,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
    )
    print(f"EXPORTED_GLB={glb_path} SIZE={os.path.getsize(glb_path)}")

    # Rendus de verification visuelle
    scene = bpy.context.scene
    for eng in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE", "CYCLES"):
        try:
            scene.render.engine = eng
            print(f"RENDER_ENGINE={eng}")
            break
        except TypeError:
            continue

    cam_data = bpy.data.cameras.new("Preview_Cam")
    cam = bpy.data.objects.new("Preview_Cam", cam_data)
    col_lights.objects.link(cam)

    # Vue principale avec 2027 (masque temporairement le 6 pour le rendu hero 2027)
    numerals["Num_6"].hide_render = True
    _aim_camera(cam, (0.0, -9.8, 3.0), (0.0, 4.8, 4.7), lens=24.0)
    _render_view(scene, cam, os.path.join(PREVIEW_DIR, "blender-wide-2027.png"), 1280, 720, samples=20)
    # Poster statique fallback (pour no-WebGL / prefers-reduced-motion)
    _render_view(scene, cam, os.path.join(PUBLIC_ASSETS, "poster-nouvel-an.png"), 1280, 720, samples=16)

    # Gros plan sur les personnages humains MakeHuman
    _aim_camera(cam, (-1.6, 0.2, 1.65), (-1.9, 2.8, 1.45), lens=44.0)
    _render_view(scene, cam, os.path.join(PREVIEW_DIR, "blender-characters.png"), 1024, 640, samples=24)

    # Export dedie de l'Observateur Humain 3D MakeHuman pour le Pont Arc-en-Ciel du Bifrost !
    col_obs = bpy.data.collections.new("Human_Observer")
    bpy.context.scene.collection.children.link(col_obs)
    obs_glb = os.path.join(PUBLIC_ASSETS, "human-observer.glb")
    export_makehuman_observer_glb(mats, col_obs, obs_glb)
    print(f"EXPORTED_OBSERVER_GLB={obs_glb} SIZE={os.path.getsize(obs_glb)}")

    for c in (col_env, col_trees, col_chars, col_nums):
        c.hide_render = True
    _aim_camera(cam, (0.0, 2.8, 1.25), (0.0, 0.0, 0.98), lens=46.0)
    _render_view(scene, cam, os.path.join(PREVIEW_DIR, "human-observer-back.png"), 900, 900, samples=28)
    for c in (col_env, col_trees, col_chars, col_nums):
        c.hide_render = False
    col_obs.hide_render = True

    # Gros plan sur les sapins sculptes, le pavillon et les cadeaux
    _aim_camera(cam, (-6.2, -1.6, 2.3), (-2.4, 4.8, 2.2), lens=32.0)
    _render_view(scene, cam, os.path.join(PREVIEW_DIR, "blender-pines-pavilion.png"), 1024, 640, samples=20)

    # Sauvegarde du fichier .blend modifiable
    blend_path = os.path.join(ROOT_DIR, "blender", "scene-nouvel-an-2027.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    print(f"SAVED_BLEND={blend_path}")


if __name__ == "__main__":
    build_all()
