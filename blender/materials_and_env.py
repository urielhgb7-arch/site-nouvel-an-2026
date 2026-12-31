"""@file materials_and_env.py
@brief Materiaux PBR (palette 60/28/9/3), terrain enneige et pavillon illumine pour Blender 5.3.
"""

import math
import bpy
import bmesh
from mathutils import Vector, Matrix


def terrain_height(x, y):
    """@brief Calcule la hauteur exacte du terrain enneige pour ancrer arbres et personnages.
    @param x Coordonnee X monde Blender.
    @param y Coordonnee Y monde Blender.
    @return Hauteur Z correspondante.
    """
    r = math.hypot(x, y - 1.5)
    clearing_flat = math.exp(-(r * r) / 48.0)
    hills = (
        0.55 * math.sin(x * 0.24 + 0.4) * math.cos(y * 0.19)
        + 0.42 * math.sin(x * 0.14 - y * 0.18)
        + 0.018 * max(0.0, r - 6.0) ** 1.45
    )
    rear_rise = max(0.0, (y - 9.0) * 0.08)
    distant_ridge = 0.0
    if y > 13.0:
        distant_ridge = 0.85 * math.sin(x * 0.16 + 1.1) + 0.45 * math.cos(x * 0.31)
    return (hills + rear_rise) * (1.0 - 0.90 * clearing_flat) + distant_ridge * min(1.0, max(0.0, (y - 13.0) / 8.0))


def _new_bsdf_material(name, base_color, roughness=0.7, metallic=0.0,
                       emission_color=None, emission_strength=0.0, coat=0.0):
    """@brief Cree un materiau Principled BSDF compatible Blender 5.3.
    @param name Nom du materiau.
    @param base_color Couleur RGBA (0..1).
    @param roughness Rugosite de surface.
    @param metallic Niveau metallique.
    @param emission_color Couleur emissive optionnelle.
    @param emission_strength Intensite emissive.
    @param coat Poids du vernis speculaire.
    @return Materiau Blender configure.
    """
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf is None:
        return mat
    bsdf.inputs["Base Color"].default_value = base_color
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
    if emission_color is not None and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = emission_color
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def build_materials():
    """@brief Construit l'ensemble des materiaux PBR alignes sur la DA 60/28/9/3.
    @return Dictionnaire nom -> bpy.types.Material.
    """
    mats = {
        "snow": _new_bsdf_material("Mat_Snow_Terrain", (0.34, 0.42, 0.58, 1.0), 0.76, 0.0, coat=0.16),
        "snow_cap": _new_bsdf_material("Mat_Snow_Cap", (0.56, 0.65, 0.80, 1.0), 0.66, 0.0, coat=0.22),
        "path_stone": _new_bsdf_material("Mat_Path_Stone", (0.16, 0.20, 0.28, 1.0), 0.86, 0.05),
        "pine_deep": _new_bsdf_material("Mat_Pine_Deep", (0.03, 0.11, 0.09, 1.0), 0.84, 0.0),
        "pine_mid": _new_bsdf_material("Mat_Pine_Mid", (0.05, 0.18, 0.14, 1.0), 0.80, 0.0),
        "bark": _new_bsdf_material("Mat_Bark", (0.11, 0.07, 0.05, 1.0), 0.92, 0.0),
        "wood": _new_bsdf_material("Mat_Pavilion_Wood", (0.14, 0.09, 0.06, 1.0), 0.68, 0.0),
        "metal_dark": _new_bsdf_material("Mat_Pavilion_Metal", (0.09, 0.12, 0.18, 1.0), 0.40, 0.72),
        "pavilion_glow": _new_bsdf_material(
            "Mat_Pavilion_Glow", (1.0, 0.84, 0.56, 1.0), 0.25, 0.0,
            (1.0, 0.76, 0.40, 1.0), 6.5
        ),
        "garland_gold": _new_bsdf_material(
            "Mat_Garland_Gold", (1.0, 0.90, 0.65, 1.0), 0.2, 0.0,
            (1.0, 0.82, 0.46, 1.0), 8.0
        ),
        "ruby_glow": _new_bsdf_material(
            "Mat_Lantern_Ruby", (0.95, 0.22, 0.30, 1.0), 0.25, 0.0,
            (0.95, 0.19, 0.26, 1.0), 6.2
        ),
        "rock": _new_bsdf_material("Mat_Rock", (0.12, 0.15, 0.22, 1.0), 0.88, 0.04),
        "skin_light": _new_bsdf_material("Mat_Skin_Light", (0.76, 0.58, 0.47, 1.0), 0.58, 0.0),
        "skin_warm": _new_bsdf_material("Mat_Skin_Warm", (0.50, 0.33, 0.23, 1.0), 0.60, 0.0),
        "skin_deep": _new_bsdf_material("Mat_Skin_Deep", (0.26, 0.16, 0.11, 1.0), 0.62, 0.0),
        "boots": _new_bsdf_material("Mat_Boots", (0.05, 0.05, 0.06, 1.0), 0.58, 0.08),
        "pants": _new_bsdf_material("Mat_Pants", (0.06, 0.08, 0.13, 1.0), 0.84, 0.0),
        "hair_dark": _new_bsdf_material("Mat_Hair_Dark", (0.04, 0.035, 0.03, 1.0), 0.74, 0.0),
        "coat_navy": _new_bsdf_material("Mat_Coat_Navy", (0.05, 0.10, 0.20, 1.0), 0.82, 0.0),
        "coat_ruby": _new_bsdf_material("Mat_Coat_Ruby", (0.36, 0.11, 0.09, 1.0), 0.80, 0.0),
        "coat_pine": _new_bsdf_material("Mat_Coat_Pine", (0.08, 0.16, 0.13, 1.0), 0.82, 0.0),
        "coat_cream": _new_bsdf_material("Mat_Coat_Cream", (0.42, 0.33, 0.23, 1.0), 0.84, 0.0),
        "coat_slate": _new_bsdf_material("Mat_Coat_Slate", (0.11, 0.14, 0.20, 1.0), 0.80, 0.0),
        "scarf_gold": _new_bsdf_material("Mat_Scarf_Gold", (0.58, 0.42, 0.18, 1.0), 0.86, 0.0),
        "scarf_white": _new_bsdf_material("Mat_Scarf_White", (0.52, 0.56, 0.64, 1.0), 0.88, 0.0),
        "scarf_ruby": _new_bsdf_material("Mat_Scarf_Ruby", (0.44, 0.12, 0.14, 1.0), 0.85, 0.0),
        "gift_ruby": _new_bsdf_material("Mat_Gift_Ruby", (0.72, 0.12, 0.19, 1.0), 0.42, 0.08, coat=0.35),
        "gift_emerald": _new_bsdf_material("Mat_Gift_Emerald", (0.08, 0.34, 0.25, 1.0), 0.44, 0.08, coat=0.35),
        "gift_frost": _new_bsdf_material("Mat_Gift_Frost", (0.86, 0.90, 0.97, 1.0), 0.38, 0.12, coat=0.4),
        "ribbon_gold": _new_bsdf_material("Mat_Ribbon_Gold", (0.95, 0.76, 0.34, 1.0), 0.28, 0.78),
        "num_frost": _new_bsdf_material(
            "Mat_Num_Frost", (0.90, 0.94, 1.0, 1.0), 0.22, 0.68,
            (0.68, 0.82, 1.0, 1.0), 0.75
        ),
        "num_six": _new_bsdf_material(
            "Mat_Num_Six", (0.48, 0.56, 0.70, 1.0), 0.34, 0.65,
            (0.45, 0.58, 0.80, 1.0), 0.35
        ),
        "num_seven": _new_bsdf_material(
            "Mat_Num_Seven", (1.0, 0.80, 0.38, 1.0), 0.18, 0.82,
            (1.0, 0.36, 0.28, 1.0), 1.4
        ),
    }
    return mats


def _link_obj(obj, collection=None):
    """@brief Attache un objet a une collection et active le lissage."""
    target = collection or bpy.context.scene.collection
    if obj.name not in target.objects:
        target.objects.link(obj)
    return obj


def _smooth_mesh(mesh):
    """@brief Active le shading smooth sur toutes les faces d'un mesh."""
    for poly in mesh.polygons:
        poly.use_smooth = True


def build_terrain(mats, col):
    """@brief Cree la clairiere enneigee sculptee, le chemin de pierre et les rochers.
    @param mats Dictionnaire des materiaux.
    @param col Collection Blender cible.
    @return Objet terrain principal.
    """
    bm = bmesh.new()
    segs = 64
    size = 44.0
    half = size * 0.5
    verts_grid = []
    for iy in range(segs + 1):
        row = []
        y = -half + (iy / segs) * size + 4.0
        for ix in range(segs + 1):
            x = -half + (ix / segs) * size
            z = terrain_height(x, y)
            row.append(bm.verts.new((x, y, z)))
        verts_grid.append(row)

    for iy in range(segs):
        for ix in range(segs):
            v1 = verts_grid[iy][ix]
            v2 = verts_grid[iy][ix + 1]
            v3 = verts_grid[iy + 1][ix + 1]
            v4 = verts_grid[iy + 1][ix]
            bm.faces.new((v1, v2, v3, v4))

    mesh = bpy.data.meshes.new("Terrain_Snow_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    _smooth_mesh(mesh)
    terrain = bpy.data.objects.new("Terrain_Snow", mesh)
    terrain.data.materials.append(mats["snow"])
    _link_obj(terrain, col)

    # Dalles de pierre menant vers le pavillon illumine
    for idx in range(7):
        py = -4.2 + idx * 1.15
        px = math.sin(idx * 0.55) * 0.48
        pz = terrain_height(px, py) + 0.03
        bpy.ops.mesh.primitive_cylinder_add(
            vertices=10, radius=0.46 + (idx % 2) * 0.08, depth=0.10, location=(px, py, pz)
        )
        stone = bpy.context.active_object
        stone.name = f"Path_Stone_{idx}"
        stone.scale = (1.15, 0.85, 1.0)
        stone.rotation_euler = (0.0, 0.0, idx * 0.65)
        stone.data.materials.append(mats["path_stone"])
        _smooth_mesh(stone.data)
        bpy.ops.object.transform_apply(scale=True)
        for c in list(stone.users_collection):
            c.objects.unlink(stone)
        _link_obj(stone, col)

    # Rochers enneiges bordant la clairiere
    rock_specs = [
        (-5.6, 2.2, 0.85, 0.62, 0.48),
        (5.4, 1.6, 0.78, 0.55, 0.44),
        (-3.8, 6.2, 1.05, 0.72, 0.56),
        (4.3, 6.8, 0.92, 0.68, 0.52),
    ]
    for i, (rx, ry, sx, sy, sz) in enumerate(rock_specs):
        rz = terrain_height(rx, ry) + sz * 0.35
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1.0, location=(rx, ry, rz))
        rock = bpy.context.active_object
        rock.name = f"Rock_{i}"
        rock.scale = (sx, sy, sz)
        for v in rock.data.vertices:
            n = math.sin(v.co.x * 3.1 + i) * math.cos(v.co.y * 2.7) * 0.14
            v.co.x += n
            v.co.y += n * 0.7
            if v.co.z < -0.25:
                v.co.z = -0.25
        rock.data.materials.append(mats["rock"])
        _smooth_mesh(rock.data)
        for c in list(rock.users_collection):
            c.objects.unlink(rock)
        _link_obj(rock, col)

    return terrain


def build_pavilion(mats, col, center=(0.0, 4.8)):
    """@brief Construit le lieu illumine (pavillon d'accueil hivernal avec guirlandes).
    @param mats Dictionnaire des materiaux.
    @param col Collection Blender cible.
    @param center Position XY du pavillon.
    @return Liste des objets du pavillon.
    """
    cx, cy = center
    cz = terrain_height(cx, cy)
    objs = []

    def add_mesh(obj, mat, name):
        """@brief Assigne materiau, nom et collection cible a un mesh du pavillon."""
        obj.name = name
        if obj.data.materials:
            obj.data.materials[0] = mat
        else:
            obj.data.materials.append(mat)
        _smooth_mesh(obj.data)
        for c in list(obj.users_collection):
            c.objects.unlink(obj)
        _link_obj(obj, col)
        objs.append(obj)
        return obj

    # Socle octogonal a deux marches
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=3.35, depth=0.32, location=(cx, cy, cz + 0.08))
    add_mesh(bpy.context.active_object, mats["path_stone"], "Pavilion_Base_Outer")
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=2.75, depth=0.28, location=(cx, cy, cz + 0.30))
    add_mesh(bpy.context.active_object, mats["wood"], "Pavilion_Base_Inner")

    # 6 colonnes en bois avec chapiteaux
    radius = 2.45
    col_h = 3.2
    post_tops = []
    for i in range(6):
        ang = (math.pi * 2.0 * i) / 6.0 + math.pi / 6.0
        px = cx + math.cos(ang) * radius
        py = cy + math.sin(ang) * radius
        post_tops.append(Vector((px, py, cz + 0.44 + col_h - 0.12)))
        bpy.ops.mesh.primitive_cylinder_add(
            vertices=12, radius=0.14, depth=col_h, location=(px, py, cz + 0.44 + col_h * 0.5)
        )
        add_mesh(bpy.context.active_object, mats["wood"], f"Pavilion_Column_{i}")
        bpy.ops.mesh.primitive_cylinder_add(
            vertices=8, radius=0.22, depth=0.18, location=(px, py, cz + 0.50)
        )
        add_mesh(bpy.context.active_object, mats["metal_dark"], f"Pavilion_ColBase_{i}")

    # Brasero / lanterne sculptee chaleureuse centrale (support fer + globe chaleureux + couronne)
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.62, depth=0.38, location=(cx, cy, cz + 0.62))
    add_mesh(bpy.context.active_object, mats["metal_dark"], "Pavilion_Hearth_Base")
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.46, depth=0.28, location=(cx, cy, cz + 0.88))
    add_mesh(bpy.context.active_object, mats["metal_dark"], "Pavilion_Hearth_Rim")
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=14, radius=0.34, location=(cx, cy, cz + 1.24))
    glow = bpy.context.active_object
    glow.scale = (1.0, 1.0, 1.28)
    add_mesh(glow, mats["pavilion_glow"], "Pavilion_Core_Light")
    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.44, minor_radius=0.045, location=(cx, cy, cz + 1.04)
    )
    add_mesh(bpy.context.active_object, mats["ribbon_gold"], "Pavilion_Hearth_Ring")
    bpy.ops.mesh.primitive_cone_add(
        vertices=12, radius1=0.42, radius2=0.08, depth=0.28, location=(cx, cy, cz + 1.72)
    )
    add_mesh(bpy.context.active_object, mats["metal_dark"], "Pavilion_Hearth_Cap")

    # Plafond lumineux chaud discret encastre
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=16, radius=0.72, depth=0.08, location=(cx, cy, cz + 3.60)
    )
    add_mesh(bpy.context.active_object, mats["pavilion_glow"], "Pavilion_Ceiling_Glow")

    # Toit incline double etage avec neige epousant exactement la pente
    bpy.ops.mesh.primitive_cone_add(
        vertices=8, radius1=3.45, radius2=0.92, depth=1.50, location=(cx, cy, cz + 4.30)
    )
    add_mesh(bpy.context.active_object, mats["metal_dark"], "Pavilion_Roof_Lower")
    bpy.ops.mesh.primitive_cone_add(
        vertices=8, radius1=3.48, radius2=0.95, depth=1.44, location=(cx, cy, cz + 4.44)
    )
    add_mesh(bpy.context.active_object, mats["snow_cap"], "Pavilion_Roof_Snow1")

    bpy.ops.mesh.primitive_cone_add(
        vertices=8, radius1=1.36, radius2=0.14, depth=1.10, location=(cx, cy, cz + 5.55)
    )
    add_mesh(bpy.context.active_object, mats["metal_dark"], "Pavilion_Roof_Upper")
    bpy.ops.mesh.primitive_cone_add(
        vertices=8, radius1=1.39, radius2=0.16, depth=1.06, location=(cx, cy, cz + 5.66)
    )
    add_mesh(bpy.context.active_object, mats["snow_cap"], "Pavilion_Roof_Snow2")

    # Etoile / lanterne rubis au sommet du pavillon
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=0.22, location=(cx, cy, cz + 6.32))
    add_mesh(bpy.context.active_object, mats["ruby_glow"], "Pavilion_Finial_Ruby")

    # Guirlandes festives en arc entre les colonnes (or + rubis)
    for i in range(6):
        p0 = post_tops[i]
        p1 = post_tops[(i + 1) % 6]
        bulbs = 5
        for b in range(1, bulbs + 1):
            t = b / (bulbs + 1)
            pt = p0.lerp(p1, t)
            pt.z -= math.sin(t * math.pi) * 0.42
            bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=6, radius=0.075, location=pt)
            mat = mats["ruby_glow"] if b % 3 == 0 else mats["garland_gold"]
            add_mesh(bpy.context.active_object, mat, f"Pavilion_Bulb_{i}_{b}")

    return objs
