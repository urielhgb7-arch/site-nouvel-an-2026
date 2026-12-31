"""@file materials_and_env.py
@brief Materiaux PBR textures (bois massif, bardeaux d'ardoise, pierre taillee, neige cristalline, epicea, laine),
       projection UV triplanaire automatique, terrain enneige et Hangar Nordique en charpente bois avec socle du Gant.
"""

import math
import os
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

TEX_ENV_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "textures_env")


def terrain_height(x, y):
    """@brief Calcule la hauteur exacte du terrain enneige (cuvette douce autour du Sceau Bifrost et plat sous le Hangar).
    @param x Coordonnee X monde Blender.
    @param y Coordonnee Y monde Blender.
    @return Hauteur Z correspondante.
    """
    r_seal = math.hypot(x, y - 0.5)
    r_hangar = math.hypot(x * 0.8, y - 6.2)
    flat = max(math.exp(-(r_seal * r_seal) / 42.0), math.exp(-(r_hangar * r_hangar) / 36.0))
    hills = (
        0.52 * math.sin(x * 0.24 + 0.4) * math.cos(y * 0.19)
        + 0.38 * math.sin(x * 0.14 - y * 0.18)
        + 0.018 * max(0.0, r_seal - 6.5) ** 1.42
    )
    rear_rise = max(0.0, (y - 10.5) * 0.08)
    distant_ridge = 0.0
    if y > 14.0:
        distant_ridge = 0.85 * math.sin(x * 0.16 + 1.1) + 0.45 * math.cos(x * 0.31)
    return (hills + rear_rise) * (1.0 - 0.92 * flat) + distant_ridge * min(1.0, max(0.0, (y - 14.0) / 8.0))


def apply_box_uvs(obj, uv_scale=0.65):
    """@brief Projette des UVs triplanaires propres (sans couture d'etirement) sur n'importe quel mesh Blender."""
    mesh = obj.data
    if not mesh.uv_layers:
        mesh.uv_layers.new(name="UVMap")
    uv_layer = mesh.uv_layers.active.data
    verts = mesh.vertices
    for poly in mesh.polygons:
        nx, ny, nz = abs(poly.normal.x), abs(poly.normal.y), abs(poly.normal.z)
        for li in poly.loop_indices:
            co = verts[mesh.loops[li].vertex_index].co
            if nz >= nx and nz >= ny:
                u, v = co.x * uv_scale, co.y * uv_scale
            elif nx >= ny:
                u, v = co.y * uv_scale, co.z * uv_scale
            else:
                u, v = co.x * uv_scale, co.z * uv_scale
            uv_layer[li].uv = (u, v)


def _load_tex_node(nt, filename, colorspace, loc):
    """@brief Charge une image de textures_env dans un ShaderNodeTexImage."""
    node = nt.nodes.new("ShaderNodeTexImage")
    node.location = loc
    path = os.path.join(TEX_ENV_DIR, filename)
    img = bpy.data.images.get(filename) or bpy.data.images.load(path)
    img.colorspace_settings.name = colorspace
    node.image = img
    return node


def _new_bsdf_material(name, base_color, roughness=0.72, metallic=0.0,
                       emission_color=None, emission_strength=0.0, coat=0.0,
                       albedo_tex=None, normal_tex=None, rough_tex=None, normal_strength=1.0, tint=None):
    """@brief Cree un materiau Principled BSDF PBR (couleur ou textures glTF 2.0 embarquees)."""
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    bsdf = nodes.get("Principled BSDF")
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

    if albedo_tex and os.path.isfile(os.path.join(TEX_ENV_DIR, albedo_tex)):
        alb_n = _load_tex_node(nt, albedo_tex, "sRGB", (-520, 260))
        if tint is not None:
            mix = nodes.new("ShaderNodeMix")
            mix.data_type = "RGBA"
            mix.blend_type = "MULTIPLY"
            mix.location = (-240, 260)
            mix.inputs["Factor"].default_value = 0.85
            mix.inputs[6].default_value = tint
            links.new(alb_n.outputs["Color"], mix.inputs[6])
            mix.inputs[7].default_value = tint
            links.new(mix.outputs[2], bsdf.inputs["Base Color"])
        else:
            links.new(alb_n.outputs["Color"], bsdf.inputs["Base Color"])

    if rough_tex and os.path.isfile(os.path.join(TEX_ENV_DIR, rough_tex)):
        rgh_n = _load_tex_node(nt, rough_tex, "Non-Color", (-520, 0))
        sep = nodes.new("ShaderNodeSeparateColor")
        sep.location = (-260, 0)
        links.new(rgh_n.outputs["Color"], sep.inputs["Color"])
        links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])

    if normal_tex and os.path.isfile(os.path.join(TEX_ENV_DIR, normal_tex)):
        nrm_img = _load_tex_node(nt, normal_tex, "Non-Color", (-520, -260))
        nrm_map = nodes.new("ShaderNodeNormalMap")
        nrm_map.location = (-240, -260)
        nrm_map.inputs["Strength"].default_value = normal_strength
        links.new(nrm_img.outputs["Color"], nrm_map.inputs["Color"])
        links.new(nrm_map.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


def build_materials():
    """@brief Construit l'ensemble des materiaux PBR haute fidelite pour l'environnement, les sapins, le hangar et les humains."""
    return {
        "snow": _new_bsdf_material(
            "Mat_Snow_Terrain", (0.44, 0.53, 0.68, 1.0), 0.72, 0.0, coat=0.18,
            normal_tex="snow_normal.png", rough_tex="snow_rough.png", normal_strength=0.95,
        ),
        "snow_cap": _new_bsdf_material(
            "Mat_Snow_Cap", (0.64, 0.73, 0.88, 1.0), 0.64, 0.0, coat=0.22,
            normal_tex="snow_normal.png", rough_tex="snow_rough.png", normal_strength=0.85,
        ),
        "path_stone": _new_bsdf_material(
            "Mat_Path_Stone", (0.20, 0.24, 0.30, 1.0), 0.84, 0.05,
            albedo_tex="stone_albedo.png", normal_tex="stone_normal.png", rough_tex="stone_rough.png", normal_strength=1.2,
        ),
        "pine_deep": _new_bsdf_material(
            "Mat_Pine_Deep", (0.04, 0.12, 0.09, 1.0), 0.80, 0.0,
            albedo_tex="foliage_albedo.png", normal_tex="foliage_normal.png", rough_tex="foliage_rough.png", normal_strength=1.25,
        ),
        "pine_mid": _new_bsdf_material(
            "Mat_Pine_Mid", (0.06, 0.16, 0.11, 1.0), 0.78, 0.0,
            albedo_tex="foliage_albedo.png", normal_tex="foliage_normal.png", rough_tex="foliage_rough.png", normal_strength=1.15,
        ),
        "bark": _new_bsdf_material(
            "Mat_Bark", (0.14, 0.09, 0.06, 1.0), 0.90, 0.0,
            albedo_tex="bark_albedo.png", normal_tex="bark_normal.png", normal_strength=1.35,
        ),
        "wood": _new_bsdf_material(
            "Mat_Hangar_Timber", (0.34, 0.20, 0.11, 1.0), 0.72, 0.0,
            albedo_tex="wood_albedo.png", normal_tex="wood_normal.png", rough_tex="wood_rough.png", normal_strength=1.30,
        ),
        "shingle": _new_bsdf_material(
            "Mat_Hangar_Shingles", (0.14, 0.17, 0.23, 1.0), 0.75, 0.08,
            albedo_tex="shingle_albedo.png", normal_tex="shingle_normal.png", rough_tex="shingle_rough.png", normal_strength=1.35,
        ),
        "metal_dark": _new_bsdf_material("Mat_Forged_Iron", (0.10, 0.12, 0.16, 1.0), 0.38, 0.84),
        "gold_trim": _new_bsdf_material(
            "Mat_Asgard_Gold", (0.86, 0.66, 0.28, 1.0), 0.26, 0.90,
            (1.0, 0.72, 0.24, 1.0), 0.85,
        ),
        "pavilion_glow": _new_bsdf_material(
            "Mat_Pavilion_Glow", (1.0, 0.84, 0.52, 1.0), 0.22, 0.0,
            (1.0, 0.74, 0.36, 1.0), 7.5,
        ),
        "garland_gold": _new_bsdf_material(
            "Mat_Garland_Gold", (1.0, 0.88, 0.60, 1.0), 0.20, 0.0,
            (1.0, 0.80, 0.42, 1.0), 8.2,
        ),
        "ruby_glow": _new_bsdf_material(
            "Mat_Lantern_Ruby", (0.95, 0.24, 0.30, 1.0), 0.25, 0.0,
            (0.95, 0.20, 0.26, 1.0), 6.0,
        ),
        "rock": _new_bsdf_material(
            "Mat_Rock", (0.16, 0.19, 0.25, 1.0), 0.86, 0.04,
            albedo_tex="stone_albedo.png", normal_tex="stone_normal.png", rough_tex="stone_rough.png", normal_strength=1.25,
        ),
        "skin_light": _new_bsdf_material("Mat_Skin_Light", (0.88, 0.64, 0.50, 1.0), 0.52, 0.0),
        "skin_warm": _new_bsdf_material("Mat_Skin_Warm", (0.62, 0.40, 0.27, 1.0), 0.54, 0.0),
        "skin_deep": _new_bsdf_material("Mat_Skin_Deep", (0.34, 0.21, 0.14, 1.0), 0.56, 0.0),
        "eye_dark": _new_bsdf_material("Mat_Eye_Dark", (0.05, 0.05, 0.06, 1.0), 0.12, 0.0, coat=0.9),
        "boots": _new_bsdf_material("Mat_Boots", (0.06, 0.05, 0.05, 1.0), 0.50, 0.08),
        "pants": _new_bsdf_material(
            "Mat_Pants", (0.07, 0.09, 0.14, 1.0), 0.84, 0.0,
            normal_tex="fabric_normal.png", normal_strength=0.75,
        ),
        "hair_dark": _new_bsdf_material("Mat_Hair_Dark", (0.045, 0.035, 0.03, 1.0), 0.68, 0.0),
        "coat_navy": _new_bsdf_material(
            "Mat_Coat_Navy", (0.06, 0.11, 0.22, 1.0), 0.80, 0.0,
            normal_tex="fabric_normal.png", normal_strength=0.95,
        ),
        "coat_ruby": _new_bsdf_material(
            "Mat_Coat_Ruby", (0.38, 0.11, 0.09, 1.0), 0.78, 0.0,
            normal_tex="fabric_normal.png", normal_strength=0.95,
        ),
        "coat_pine": _new_bsdf_material(
            "Mat_Coat_Pine", (0.08, 0.18, 0.14, 1.0), 0.80, 0.0,
            normal_tex="fabric_normal.png", normal_strength=0.95,
        ),
        "coat_cream": _new_bsdf_material(
            "Mat_Coat_Cream", (0.44, 0.34, 0.23, 1.0), 0.82, 0.0,
            normal_tex="fabric_normal.png", normal_strength=0.95,
        ),
        "coat_slate": _new_bsdf_material(
            "Mat_Coat_Slate", (0.12, 0.15, 0.21, 1.0), 0.78, 0.0,
            normal_tex="fabric_normal.png", normal_strength=0.95,
        ),
        "scarf_gold": _new_bsdf_material(
            "Mat_Scarf_Gold", (0.58, 0.42, 0.18, 1.0), 0.86, 0.0,
            normal_tex="fabric_normal.png", normal_strength=1.1,
        ),
        "scarf_white": _new_bsdf_material(
            "Mat_Scarf_White", (0.58, 0.62, 0.70, 1.0), 0.88, 0.0,
            normal_tex="fabric_normal.png", normal_strength=1.1,
        ),
        "scarf_ruby": _new_bsdf_material(
            "Mat_Scarf_Ruby", (0.46, 0.12, 0.14, 1.0), 0.85, 0.0,
            normal_tex="fabric_normal.png", normal_strength=1.1,
        ),
        "gift_ruby": _new_bsdf_material("Mat_Gift_Ruby", (0.58, 0.11, 0.16, 1.0), 0.42, 0.08, coat=0.35),
        "gift_emerald": _new_bsdf_material("Mat_Gift_Emerald", (0.07, 0.28, 0.20, 1.0), 0.44, 0.08, coat=0.35),
        "gift_frost": _new_bsdf_material("Mat_Gift_Frost", (0.68, 0.74, 0.84, 1.0), 0.38, 0.12, coat=0.4),
        "ribbon_gold": _new_bsdf_material("Mat_Ribbon_Gold", (0.90, 0.70, 0.30, 1.0), 0.28, 0.82),
        "num_frost": _new_bsdf_material("Mat_Num_Frost", (0.90, 0.94, 1.0, 1.0), 0.22, 0.68, (0.68, 0.82, 1.0, 1.0), 0.75),
        "num_six": _new_bsdf_material("Mat_Num_Six", (0.48, 0.56, 0.70, 1.0), 0.34, 0.65, (0.45, 0.58, 0.80, 1.0), 0.35),
        "num_seven": _new_bsdf_material("Mat_Num_Seven", (1.0, 0.80, 0.38, 1.0), 0.18, 0.82, (1.0, 0.36, 0.28, 1.0), 1.4),
    }


def _link_obj(obj, collection=None):
    """@brief Attache un objet exclusivement a la collection cible."""
    target = collection or bpy.context.scene.collection
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    if obj.name not in target.objects:
        target.objects.link(obj)
    return obj


def _smooth_mesh(mesh):
    """@brief Active le shading smooth sur toutes les faces."""
    for poly in mesh.polygons:
        poly.use_smooth = True


def build_terrain(mats, col):
    """@brief Cree la clairiere enneigee PBR haute definition, le chemin en pierres taillees et les rochers."""
    bm = bmesh.new()
    segs = 84
    size = 48.0
    half = size * 0.5
    uv_layer = bm.loops.layers.uv.new("UVMap")
    verts_grid = []
    for iy in range(segs + 1):
        row = []
        y = -half + (iy / segs) * size + 4.5
        for ix in range(segs + 1):
            x = -half + (ix / segs) * size
            row.append(bm.verts.new((x, y, terrain_height(x, y))))
        verts_grid.append(row)

    for iy in range(segs):
        for ix in range(segs):
            v1, v2, v3, v4 = verts_grid[iy][ix], verts_grid[iy][ix + 1], verts_grid[iy + 1][ix + 1], verts_grid[iy + 1][ix]
            f = bm.faces.new((v1, v2, v3, v4))
            for lp in f.loops:
                lp[uv_layer].uv = (lp.vert.co.x * 0.22, lp.vert.co.y * 0.22)

    mesh = bpy.data.meshes.new("Terrain_Snow_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    _smooth_mesh(mesh)
    terrain = bpy.data.objects.new("Terrain_Snow", mesh)
    terrain.data.materials.append(mats["snow"])
    _link_obj(terrain, col)

    # Dalles de pierre taillee menant de la zone d'atterrissage du Bifrost jusqu'aux marches du Hangar !
    for idx in range(6):
        py = -2.2 + idx * 1.15
        px = math.sin(idx * 0.52) * 0.35
        pz = terrain_height(px, py) + 0.035
        bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.46 + (idx % 2) * 0.07, depth=0.11, location=(px, py, pz))
        stone = bpy.context.active_object
        stone.name = f"Path_Stone_{idx}"
        stone.scale = (1.18, 0.84, 1.0)
        stone.rotation_euler = (0.0, 0.0, idx * 0.55)
        bpy.ops.object.transform_apply(scale=True)
        stone.data.materials.append(mats["path_stone"])
        apply_box_uvs(stone, 0.85)
        _smooth_mesh(stone.data)
        _link_obj(stone, col)

    rock_specs = [
        (-5.8, 1.4, 0.92, 0.68, 0.50),
        (5.6, 1.2, 0.84, 0.60, 0.46),
        (-4.5, 7.2, 1.08, 0.76, 0.58),
        (4.6, 7.4, 0.96, 0.72, 0.54),
    ]
    for i, (rx, ry, sx, sy, sz) in enumerate(rock_specs):
        rz = terrain_height(rx, ry) + sz * 0.32
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1.0, location=(rx, ry, rz))
        rock = bpy.context.active_object
        rock.name = f"Rock_{i}"
        rock.scale = (sx, sy, sz)
        bpy.ops.object.transform_apply(scale=True)
        for v in rock.data.vertices:
            n = math.sin(v.co.x * 3.1 + i) * math.cos(v.co.y * 2.7) * 0.12
            v.co.x += n
            v.co.y += n * 0.7
        rock.data.materials.append(mats["rock"])
        apply_box_uvs(rock, 0.75)
        _smooth_mesh(rock.data)
        _link_obj(rock, col)

    return terrain


def _add_beam_between(bm, p0, p1, half_w, half_h):
    """@brief Ajoute une poutre de charpente rectangulaire chanfreinee entre deux points 3D dans un BMesh."""
    vec = p1 - p0
    length = vec.length
    if length < 1e-4:
        return
    z_ax = vec.normalized()
    ref = Vector((0.0, 0.0, 1.0)) if abs(z_ax.z) < 0.94 else Vector((0.0, 1.0, 0.0))
    x_ax = ref.cross(z_ax).normalized()
    y_ax = z_ax.cross(x_ax).normalized()
    # Section octogonale chanfreinee (biseau 12% pour accrocher la lumiere sur les aretes du bois !)
    b = 0.86
    prof = [
        (-half_w, -half_h * b), (-half_w * b, -half_h),
        (half_w * b, -half_h), (half_w, -half_h * b),
        (half_w, half_h * b), (half_w * b, half_h),
        (-half_w * b, half_h), (-half_w, half_h * b),
    ]
    r0 = [bm.verts.new(p0 + x_ax * px + y_ax * py) for px, py in prof]
    r1 = [bm.verts.new(p1 + x_ax * px + y_ax * py) for px, py in prof]
    n = len(prof)
    for k in range(n):
        kn = (k + 1) % n
        bm.faces.new((r0[k], r0[kn], r1[kn], r1[k]))
    bm.faces.new(r0[::-1])
    bm.faces.new(r1)


def build_pavilion(mats, col, center=(0.0, 6.2)):
    """@brief Construit un vrai Hangar / Chalet Ouvert Nordique en charpente bois massif PBR (fermes, contrefiches,
              toiture a deux pans en bardeaux d'ardoise + manteau de neige sculpte, lanternes suspendues et Socle Asgardien du Gant).
    """
    cx, cy = center
    cz = terrain_height(cx, cy)
    objs = []

    def commit_bm(bm, mat, name, uv_sc=0.75, smooth=False):
        """@brief Finalise un BMesh en objet du Hangar avec UVs PBR."""
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        m = bpy.data.meshes.new(f"{name}_Mesh")
        bm.to_mesh(m)
        bm.free()
        for p in m.polygons:
            p.use_smooth = smooth
        o = bpy.data.objects.new(name, m)
        o.data.materials.append(mat)
        apply_box_uvs(o, uv_sc)
        _link_obj(o, col)
        objs.append(o)
        return o

    # Dimensions architecturales du Hangar en charpente (inspiré trait pour trait du concept art !)
    half_x = 3.15   # Largeur 6.30 m
    half_y = 2.15   # Profondeur 4.30 m
    deck_z = cz + 0.36
    eave_z = deck_z + 2.75
    ridge_z = eave_z + 1.65

    # 1. Soubassement en pierre taillee + marches d'acces frontales
    bm_stone = bmesh.new()
    _add_beam_between(bm_stone, Vector((cx, cy, cz - 0.15)), Vector((cx, cy, deck_z - 0.08)), half_x + 0.22, half_y + 0.22)
    # 2 larges marches en pierre & bois devant l'ouverture centrale (vers -Y)
    _add_beam_between(bm_stone, Vector((cx, cy - half_y - 0.32, cz - 0.10)), Vector((cx, cy - half_y - 0.32, cz + 0.16)), 1.55, 0.28)
    # Des de fondation en pierre sous les 6 poteaux
    post_xs = (-half_x + 0.22, 0.0, half_x - 0.22)
    post_ys = (cy - half_y + 0.22, cy + half_y - 0.22)
    for px in post_xs:
        for py in post_ys:
            if abs(px) < 0.1 and py < cy:
                continue  # Grande ouverture centrale libre devant pour voir le Gant sous le Hangar !
            _add_beam_between(bm_stone, Vector((cx + px, py, deck_z - 0.04)), Vector((cx + px, py, deck_z + 0.18)), 0.20, 0.20)
    commit_bm(bm_stone, mats["path_stone"], "Hangar_Stone_Foundation", uv_sc=0.72, smooth=False)

    # 2. Plancher en madriers de bois massif + charpente lourde (poteaux, sablieres, 3 fermes A-frame, contrefiches, chevrons, garde-corps)
    bm_wood = bmesh.new()
    # Plancher rainuré (14 madriers individuels pour de vraies jointures d'ombre 3D !)
    n_planks = 14
    plank_w = (half_x * 2.0) / n_planks
    for ip in range(n_planks):
        px = cx - half_x + (ip + 0.5) * plank_w
        _add_beam_between(
            bm_wood,
            Vector((px, cy - half_y - 0.06, deck_z - 0.04)),
            Vector((px, cy + half_y + 0.06, deck_z - 0.04)),
            plank_w * 0.47, 0.045,
        )

    # Poteaux verticaux 22x22cm (4 coins + poteau arriere central ; baie avant 6m grand ouverte !)
    active_posts = [
        (cx - half_x + 0.22, cy - half_y + 0.22),
        (cx + half_x - 0.22, cy - half_y + 0.22),
        (cx - half_x + 0.22, cy + half_y - 0.22),
        (cx, cy + half_y - 0.22),
        (cx + half_x - 0.22, cy + half_y - 0.22),
    ]
    for px, py in active_posts:
        _add_beam_between(bm_wood, Vector((px, py, deck_z + 0.16)), Vector((px, py, eave_z)), 0.115, 0.115)

    # Garde-corps / balustrades bois sur les cotes et le fond
    for side in (-1, 1):
        sx = cx + side * (half_x - 0.22)
        for rz in (deck_z + 0.52, deck_z + 0.96):
            _add_beam_between(bm_wood, Vector((sx, cy - half_y + 0.26, rz)), Vector((sx, cy + half_y - 0.26, rz)), 0.045, 0.055)
    for rz in (deck_z + 0.52, deck_z + 0.96):
        _add_beam_between(bm_wood, Vector((cx - half_x + 0.26, cy + half_y - 0.22, rz)), Vector((cx + half_x - 0.26, cy + half_y - 0.22, rz)), 0.055, 0.045)

    # Sablieres avant/arriere, pannes laterales et faitiere
    for py in (cy - half_y + 0.22, cy + half_y - 0.22):
        _add_beam_between(bm_wood, Vector((cx - half_x - 0.30, py, eave_z)), Vector((cx + half_x + 0.30, py, eave_z)), 0.12, 0.13)
    for side in (-1, 1):
        sx = cx + side * (half_x - 0.22)
        _add_beam_between(bm_wood, Vector((sx, cy - half_y - 0.35, eave_z)), Vector((sx, cy + half_y + 0.35, eave_z)), 0.12, 0.12)
    # Poutre faitiere centrale
    _add_beam_between(bm_wood, Vector((cx - half_x - 0.45, cy, ridge_z)), Vector((cx + half_x + 0.45, cy, ridge_z)), 0.11, 0.14)

    # Contrefiches obliques 45 degres sur la grande ouverture avant & les flancs (signature visuelle charpente !)
    for side in (-1, 1):
        px = cx + side * (half_x - 0.22)
        py_f = cy - half_y + 0.22
        _add_beam_between(bm_wood, Vector((px, py_f, eave_z - 0.85)), Vector((px - side * 0.88, py_f, eave_z - 0.04)), 0.075, 0.075)
        _add_beam_between(bm_wood, Vector((px, py_f, eave_z - 0.85)), Vector((px, py_f + 0.85, eave_z - 0.04)), 0.075, 0.075)

    # 3 Fermes de charpente King-Post (Gauche, Centre, Droite) : entrait, poincon central, arbaletriers et fiches !
    for tx in (cx - half_x + 0.22, cx, cx + half_x - 0.22):
        # Entrait transversal
        _add_beam_between(bm_wood, Vector((tx, cy - half_y - 0.25, eave_z + 0.04)), Vector((tx, cy + half_y + 0.25, eave_z + 0.04)), 0.10, 0.11)
        # Poincon vertical central
        _add_beam_between(bm_wood, Vector((tx, cy, eave_z + 0.08)), Vector((tx, cy, ridge_z - 0.04)), 0.095, 0.095)
        # 2 Arbaletriers + 2 Fiches obliques
        for y_dir in (-1, 1):
            eave_pt = Vector((tx, cy + y_dir * (half_y + 0.42), eave_z - 0.16))
            ridge_pt = Vector((tx, cy, ridge_z + 0.02))
            _add_beam_between(bm_wood, eave_pt, ridge_pt, 0.09, 0.105)
            strut_top = eave_pt.lerp(ridge_pt, 0.52)
            _add_beam_between(bm_wood, Vector((tx, cy, eave_z + 0.16)), strut_top, 0.065, 0.065)

    # 9 Chevrons apparents sous les deux pans de toiture
    for ir in range(9):
        rx = cx - half_x - 0.32 + (ir / 8.0) * (half_x * 2.0 + 0.64)
        for y_dir in (-1, 1):
            _add_beam_between(
                bm_wood,
                Vector((rx, cy + y_dir * (half_y + 0.48), eave_z - 0.20)),
                Vector((rx, cy, ridge_z + 0.06)),
                0.045, 0.065,
            )

    commit_bm(bm_wood, mats["wood"], "Hangar_Timber_Structure", uv_sc=0.85, smooth=False)

    # 3. Toiture a deux pans en bardeaux d'ardoise PBR + Manteau de neige organique sculpte au-dessus !
    bm_roof = bmesh.new()
    bm_rsnow = bmesh.new()
    overhang_x = half_x + 0.52
    overhang_y = half_y + 0.56
    for y_dir in (-1, 1):
        p_ridge_l = Vector((cx - overhang_x, cy, ridge_z + 0.14))
        p_ridge_r = Vector((cx + overhang_x, cy, ridge_z + 0.14))
        p_eave_l = Vector((cx - overhang_x, cy + y_dir * overhang_y, eave_z - 0.18))
        p_eave_r = Vector((cx + overhang_x, cy + y_dir * overhang_y, eave_z - 0.18))
        slope_n = Vector((0.0, y_dir * 0.52, 0.85)).normalized()

        # Dalle de bardeaux epaisse (8 cm)
        sub_x, sub_y = 16, 8
        grid_bot, grid_top = [], []
        sgrid_bot, sgrid_top = [], []
        for iy in range(sub_y + 1):
            ty = iy / float(sub_y)
            rb, rt, sb, st = [], [], [], []
            for ix in range(sub_x + 1):
                tx = ix / float(sub_x)
                base_pt = p_ridge_l.lerp(p_ridge_r, tx).lerp(p_eave_l.lerp(p_eave_r, tx), ty)
                rb.append(bm_roof.verts.new(base_pt))
                rt.append(bm_roof.verts.new(base_pt + slope_n * 0.085))
                # Couche de neige epaisse et ondulante par-dessus les bardeaux (gonflee au centre, bourrelet aux rives)
                drift = 0.13 + 0.07 * math.sin(tx * math.pi) * math.sin(ty * math.pi * 0.85 + 0.2) + 0.025 * math.sin(tx * 19.0 + ty * 11.0)
                sb.append(bm_rsnow.verts.new(base_pt + slope_n * 0.075))
                st.append(bm_rsnow.verts.new(base_pt + slope_n * (0.085 + drift)))
            grid_bot.append(rb)
            grid_top.append(rt)
            sgrid_bot.append(sb)
            sgrid_top.append(st)

        for grid_b, grid_t, target_bm in ((grid_bot, grid_top, bm_roof), (sgrid_bot, sgrid_top, bm_rsnow)):
            for iy in range(sub_y):
                for ix in range(sub_x):
                    target_bm.faces.new((grid_t[iy][ix], grid_t[iy][ix + 1], grid_t[iy + 1][ix + 1], grid_t[iy + 1][ix]))
                    target_bm.faces.new((grid_b[iy][ix], grid_b[iy + 1][ix], grid_b[iy + 1][ix + 1], grid_b[iy][ix + 1]))
            for ix in range(sub_x):
                target_bm.faces.new((grid_b[sub_y][ix], grid_t[sub_y][ix], grid_t[sub_y][ix + 1], grid_b[sub_y][ix + 1]))
            for iy in range(sub_y):
                target_bm.faces.new((grid_b[iy][0], grid_b[iy + 1][0], grid_t[iy + 1][0], grid_t[iy][0]))
                target_bm.faces.new((grid_b[iy][sub_x], grid_t[iy][sub_x], grid_t[iy + 1][sub_x], grid_b[iy + 1][sub_x]))

    commit_bm(bm_roof, mats["shingle"], "Hangar_Roof_Shingles", uv_sc=0.58, smooth=False)
    commit_bm(bm_rsnow, mats["snow_cap"], "Hangar_Roof_SnowDrift", uv_sc=0.35, smooth=True)

    # 4. SOCLE ASGARDIEN EN PIERRE & OR SOUS LE HANGAR (accueille le Gant de l'Infini qui flotte sous l'abri !)
    altar_y = cy - 0.35
    bm_altar = bmesh.new()
    bmesh.ops.create_cone(
        bm_altar, cap_ends=True, cap_tris=False, segments=8,
        radius1=0.68, radius2=0.56, depth=0.22,
        matrix=Matrix.Translation((cx, altar_y, deck_z + 0.11)),
    )
    bmesh.ops.create_cone(
        bm_altar, cap_ends=True, cap_tris=False, segments=8,
        radius1=0.44, radius2=0.38, depth=0.72,
        matrix=Matrix.Translation((cx, altar_y, deck_z + 0.56)),
    )
    bmesh.ops.create_cone(
        bm_altar, cap_ends=True, cap_tris=False, segments=8,
        radius1=0.48, radius2=0.54, depth=0.14,
        matrix=Matrix.Translation((cx, altar_y, deck_z + 0.98)),
    )
    commit_bm(bm_altar, mats["path_stone"], "Hangar_Gauntlet_Altar", uv_sc=1.1, smooth=False)

    # Anneaux runiques en or forge incrustes sur le socle + ferrures et 3 lanternes chaudes suspendues aux fermes !
    bm_iron = bmesh.new()
    bm_gold = bmesh.new()
    bm_glow = bmesh.new()
    bmesh.ops.create_cone(
        bm_gold, cap_ends=True, cap_tris=False, segments=16,
        radius1=0.52, radius2=0.52, depth=0.04,
        matrix=Matrix.Translation((cx, altar_y, deck_z + 1.06)),
    )
    for lx in (cx - 1.75, cx, cx + 1.75):
        ly = cy - 0.55 if abs(lx - cx) > 0.1 else cy - 1.15
        top_z = eave_z + 0.02
        lan_z = eave_z - 0.52
        _add_beam_between(bm_iron, Vector((lx, ly, top_z)), Vector((lx, ly, lan_z + 0.14)), 0.015, 0.015)
        _add_beam_between(bm_iron, Vector((lx, ly, lan_z + 0.12)), Vector((lx, ly, lan_z + 0.18)), 0.11, 0.11)
        _add_beam_between(bm_iron, Vector((lx, ly, lan_z - 0.16)), Vector((lx, ly, lan_z - 0.12)), 0.09, 0.09)
        bmesh.ops.create_icosphere(
            bm_glow, subdivisions=2, radius=1.0,
            matrix=Matrix.Translation((lx, ly, lan_z)) @ Matrix.Diagonal((0.085, 0.085, 0.12, 1.0)),
        )

    # Fine guirlande chaude le long de la sabliere avant du Hangar
    for ib in range(11):
        u = (ib + 0.5) / 11.0
        bx = cx - half_x + 0.35 + u * (half_x * 2.0 - 0.70)
        bz = eave_z - 0.10 - math.sin(u * math.pi) * 0.16
        bmesh.ops.create_icosphere(
            bm_glow, subdivisions=1, radius=0.048,
            matrix=Matrix.Translation((bx, cy - half_y + 0.18, bz)),
        )

    commit_bm(bm_iron, mats["metal_dark"], "Hangar_Iron_LanternFrames", uv_sc=1.0, smooth=False)
    commit_bm(bm_gold, mats["gold_trim"], "Hangar_Altar_GoldTrim", uv_sc=1.0, smooth=True)
    commit_bm(bm_glow, mats["pavilion_glow"], "Hangar_Warm_Lanterns", uv_sc=1.0, smooth=True)

    return objs
