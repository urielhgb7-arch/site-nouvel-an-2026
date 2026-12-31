"""@file build_lantern_and_spruce.py
@brief Sculpte sous Blender 5.3 deux assets haute qualite fideles au concept art OG :
       1) public/assets/lantern-3d.glb : lanterne hexagonale en fer forge, chaine, chapeau,
          6 montants, socle, verre ambre et filament lumineux.
       2) public/assets/nordic-spruce-hq.glb : epicea boreal detaille a 7 etages de branches
          tombantes, éventails d'aiguilles vert profond et calottes de neige douce.
"""

import math
import os
import random
import bpy
import bmesh
from mathutils import Vector, Matrix

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(SCRIPT_DIR)
PUBLIC_ASSETS = os.path.join(ROOT_DIR, "public", "assets")


def _mk_mat(name, rgba, rough=0.5, metal=0.0, emit_rgba=None, emit_str=0.0):
    """@brief Cree un materiau Principled BSDF compatible Blender 5.x."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if emit_rgba is not None and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = emit_rgba
        bsdf.inputs["Emission Strength"].default_value = emit_str
    return mat


def _clear():
    """@brief Vide completement la scene Blender."""
    bpy.ops.wm.read_factory_settings(use_empty=True)


def build_lantern_glb():
    """@brief Sculpte et exporte une lanterne hexagonale detaillee en fer forge et verre ambre."""
    _clear()
    col = bpy.data.collections.new("Lantern_Col")
    bpy.context.scene.collection.children.link(col)

    mat_iron = _mk_mat("Lantern_Iron", (0.08, 0.085, 0.10, 1.0), rough=0.38, metal=0.92)
    mat_glass = _mk_mat("Lantern_Glass", (1.0, 0.80, 0.42, 1.0), rough=0.14, metal=0.0,
                        emit_rgba=(1.0, 0.68, 0.24, 1.0), emit_str=2.2)
    mat_core = _mk_mat("Lantern_Filament", (1.0, 0.96, 0.84, 1.0), rough=0.1, metal=0.0,
                       emit_rgba=(1.0, 0.92, 0.68, 1.0), emit_str=12.0)

    objs = []
    # Anneau de suspension + chaine superieure
    bpy.ops.mesh.primitive_torus_add(major_radius=0.055, minor_radius=0.012, location=(0, 0, 0.48), rotation=(math.pi * 0.5, 0, 0))
    ring = bpy.context.active_object
    ring.name = "Lantern_Ring"
    ring.data.materials.append(mat_iron)
    objs.append(ring)

    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.014, depth=0.34, location=(0, 0, 0.28))
    stem = bpy.context.active_object
    stem.name = "Lantern_Chain"
    stem.data.materials.append(mat_iron)
    objs.append(stem)

    # Chapeau hexagonal a double rebord
    bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=0.22, radius2=0.06, depth=0.14, location=(0, 0, 0.10))
    cap = bpy.context.active_object
    cap.name = "Lantern_Cap"
    cap.data.materials.append(mat_iron)
    objs.append(cap)

    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.24, depth=0.03, location=(0, 0, 0.03))
    brim = bpy.context.active_object
    brim.name = "Lantern_Brim"
    brim.data.materials.append(mat_iron)
    objs.append(brim)

    # 6 montants verticaux en fer forge
    for i in range(6):
        ang = (i / 6.0) * math.pi * 2.0
        px = math.cos(ang) * 0.155
        py = math.sin(ang) * 0.155
        bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.014, depth=0.40, location=(px, py, -0.17))
        strut = bpy.context.active_object
        strut.name = f"Lantern_Strut_{i}"
        strut.data.materials.append(mat_iron)
        objs.append(strut)

    # Socle hexagonal
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.185, depth=0.055, location=(0, 0, -0.38))
    base = bpy.context.active_object
    base.name = "Lantern_Base"
    base.data.materials.append(mat_iron)
    objs.append(base)

    # Verre ambre interieur + filament incandescent
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.132, depth=0.35, location=(0, 0, -0.17))
    glass = bpy.context.active_object
    glass.name = "Lantern_Glass"
    glass.data.materials.append(mat_glass)
    objs.append(glass)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.048, location=(0, 0, -0.17))
    bulb = bpy.context.active_object
    bulb.name = "Lantern_Filament"
    bulb.data.materials.append(mat_core)
    objs.append(bulb)

    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    out = os.path.join(PUBLIC_ASSETS, "lantern-3d.glb")
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", use_selection=True, export_yup=True, export_normals=True, export_materials="EXPORT")
    print(f"EXPORTED_LANTERN={out} SIZE={os.path.getsize(out)}")


def build_nordic_spruce_glb():
    """@brief Sculpte un epicea boreal detaille (tronc + 7 etages de branches + éventails d'aiguilles + neige)."""
    _clear()
    rng = random.Random(2027)
    mat_bark = _mk_mat("Spruce_Bark", (0.14, 0.09, 0.06, 1.0), rough=0.92, metal=0.0)
    mat_needle = _mk_mat("Spruce_Needles_HQ", (0.045, 0.145, 0.085, 1.0), rough=0.72, metal=0.0)
    mat_snow = _mk_mat("Spruce_Snow_Cap", (0.86, 0.91, 0.98, 1.0), rough=0.62, metal=0.0)

    # Tronc fuselé
    bpy.ops.mesh.primitive_cone_add(vertices=10, radius1=0.28, radius2=0.03, depth=6.2, location=(0, 0, 3.1))
    trunk = bpy.context.active_object
    trunk.name = "Spruce_Trunk"
    trunk.data.materials.append(mat_bark)

    # Mesh fusionne pour le feuillage multi-etages (faible nombre de draw calls!)
    bm_fol = bmesh.new()
    bm_snow = bmesh.new()

    tiers = [
        (1.15, 2.25, 11, 0.95),
        (1.85, 1.98, 10, 0.88),
        (2.58, 1.72, 10, 0.80),
        (3.30, 1.44, 9, 0.72),
        (3.98, 1.15, 8, 0.64),
        (4.65, 0.85, 7, 0.56),
        (5.28, 0.56, 6, 0.45),
    ]
    for z_base, radius, count, b_scale in tiers:
        phase = rng.random() * math.pi * 2.0
        for i in range(count):
            ang = phase + (i / count) * math.pi * 2.0 + rng.uniform(-0.18, 0.18)
            length = radius * rng.uniform(0.88, 1.14)
            droop = -0.32 * b_scale + rng.uniform(-0.08, 0.04)

            # Eventail de 3 sous-touffes par branche pour un feuillage dechiquete realiste
            for sub in (-0.36, 0.0, 0.36):
                sa = ang + sub * 0.45
                dx = math.cos(sa)
                dy = math.sin(sa)
                px = -dy
                py = dx
                l_sub = length * (0.86 if sub != 0 else 1.0)
                w_sub = (0.34 if sub == 0 else 0.24) * b_scale
                z_tip = z_base + droop - (0.08 if sub != 0 else 0.0)

                v0 = bm_fol.verts.new((dx * 0.12, dy * 0.12, z_base + 0.16 * b_scale))
                v1 = bm_fol.verts.new((dx * l_sub * 0.55 + px * w_sub, dy * l_sub * 0.55 + py * w_sub, z_base + droop * 0.35))
                v2 = bm_fol.verts.new((dx * l_sub, dy * l_sub, z_tip))
                v3 = bm_fol.verts.new((dx * l_sub * 0.55 - px * w_sub, dy * l_sub * 0.55 - py * w_sub, z_base + droop * 0.35))
                v_bot = bm_fol.verts.new((dx * l_sub * 0.50, dy * l_sub * 0.50, z_base + droop * 0.9 - 0.14 * b_scale))
                bm_fol.faces.new((v0, v1, v2, v3))
                bm_fol.faces.new((v1, v_bot, v2))
                bm_fol.faces.new((v2, v_bot, v3))
                bm_fol.faces.new((v3, v_bot, v0))
                bm_fol.faces.new((v0, v_bot, v1))

                # Calotte de neige posee sur le dessus de chaque branche
                if sub == 0:
                    sn_off = 0.065 * b_scale
                    s0 = bm_snow.verts.new((dx * 0.24, dy * 0.24, z_base + 0.17 * b_scale + sn_off))
                    s1 = bm_snow.verts.new((dx * l_sub * 0.58 + px * (w_sub * 0.68), dy * l_sub * 0.58 + py * (w_sub * 0.68), z_base + droop * 0.35 + sn_off))
                    s2 = bm_snow.verts.new((dx * l_sub * 0.92, dy * l_sub * 0.92, z_tip + sn_off * 0.8))
                    s3 = bm_snow.verts.new((dx * l_sub * 0.58 - px * (w_sub * 0.68), dy * l_sub * 0.58 - py * (w_sub * 0.68), z_base + droop * 0.35 + sn_off))
                    bm_snow.faces.new((s0, s1, s2, s3))

    # Cime effilee
    bmesh.ops.create_cone(bm_fol, cap_ends=True, segments=6, radius1=0.22, radius2=0.01, depth=0.95, matrix=Matrix.Translation((0, 0, 5.95)))
    bmesh.ops.recalc_face_normals(bm_fol, faces=bm_fol.faces)
    bmesh.ops.recalc_face_normals(bm_snow, faces=bm_snow.faces)

    fol_mesh = bpy.data.meshes.new("Spruce_Foliage_Mesh")
    bm_fol.to_mesh(fol_mesh)
    bm_fol.free()
    fol_obj = bpy.data.objects.new("Spruce_Foliage", fol_mesh)
    fol_obj.data.materials.append(mat_needle)
    bpy.context.scene.collection.objects.link(fol_obj)

    snow_mesh = bpy.data.meshes.new("Spruce_Snow_Mesh")
    bm_snow.to_mesh(snow_mesh)
    bm_snow.free()
    snow_obj = bpy.data.objects.new("Spruce_Snow", snow_mesh)
    snow_obj.data.materials.append(mat_snow)
    bpy.context.scene.collection.objects.link(snow_obj)

    bpy.ops.object.select_all(action="DESELECT")
    for o in (trunk, fol_obj, snow_obj):
        o.select_set(True)
    out = os.path.join(PUBLIC_ASSETS, "nordic-spruce-hq.glb")
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", use_selection=True, export_yup=True, export_normals=True, export_materials="EXPORT")
    print(f"EXPORTED_SPRUCE={out} SIZE={os.path.getsize(out)}")


if __name__ == "__main__":
    os.makedirs(PUBLIC_ASSETS, exist_ok=True)
    build_lantern_glb()
    build_nordic_spruce_glb()
