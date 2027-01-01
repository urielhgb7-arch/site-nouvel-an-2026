"""@brief Sculpt en vraie 3D dans Blender 5.3 tous les assets du premier plan de « Veillee au Lac 2027 » :
    - public/assets/blender-shelter.glb (pavillon alpin charpente bois, poincon, croix de Saint-Andre, banc et toit neige sculpte),
    - public/assets/blender-pier.glb (ponton bois chanfreine 14 planches, longerons, pilotis et congeres de neige),
    - public/assets/blender-shore-rocks.glb (6 rochers granitiques facettes avec chapeaux de neige),
    - public/assets/blender-winter-humans.glb (3 personnages hivernaux entierement habilles avec vraies mains a 5 doigts et membres nommes).
"""
import math
import os
import random
import bpy
import bmesh
from mathutils import Vector, Matrix

OUT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "public", "assets"))


def clear_scene():
    """@brief Vide completement la scene Blender avant chaque export GLB."""
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, color, roughness=0.9, metallic=0.0):
    """@brief Cree un materiau Principled BSDF propre."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (*color, 1.0)
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
    return mat


def add_box(bm, center, size, bevel_w=0.012, rot_euler=None):
    """@brief Ajoute un parallelepipede chanfreine dans un BMesh."""
    res = bmesh.ops.create_cube(bm, size=1.0)
    verts = res["verts"]
    mat_scale = Matrix.Diagonal((size[0], size[1], size[2], 1.0))
    mat_rot = Matrix.Identity(4)
    if rot_euler:
        from mathutils import Euler
        mat_rot = Euler(rot_euler, 'XYZ').to_matrix().to_4x4()
    mat_tr = Matrix.Translation(Vector(center))
    xform = mat_tr @ mat_rot @ mat_scale
    bmesh.ops.transform(bm, matrix=xform, verts=verts)
    if bevel_w > 0:
        edges = list({e for v in verts for e in v.link_edges})
        bmesh.ops.bevel(bm, geom=edges, offset=bevel_w, segments=1, affect='EDGES', clamp_overlap=True)


def add_cyl(bm, center, r_bot, r_top, height, segs=12, rot_euler=None):
    """@brief Ajoute un cylindre/tronc conique oriente dans un BMesh."""
    res = bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segs,
        radius1=r_bot,
        radius2=r_top,
        depth=height,
    )
    verts = res["verts"]
    mat_rot = Matrix.Identity(4)
    if rot_euler:
        from mathutils import Euler
        mat_rot = Euler(rot_euler, 'XYZ').to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=Matrix.Translation(Vector(center)) @ mat_rot, verts=verts)


def add_beam_between(bm, p0, p1, thickness=0.095, bevel_w=0.008):
    """@brief Relie deux points 3D par une poutre bois chanfreinee."""
    v0, v1 = Vector(p0), Vector(p1)
    delta = v1 - v0
    length = delta.length
    if length < 0.001:
        return
    mid = (v0 + v1) * 0.5
    quat = Vector((0, 0, 1)).rotation_difference(delta.normalized())
    res = bmesh.ops.create_cube(bm, size=1.0)
    verts = res["verts"]
    xform = Matrix.Translation(mid) @ quat.to_matrix().to_4x4() @ Matrix.Diagonal((thickness, thickness, length, 1.0))
    bmesh.ops.transform(bm, matrix=xform, verts=verts)
    edges = list({e for v in verts for e in v.link_edges})
    bmesh.ops.bevel(bm, geom=edges, offset=bevel_w, segments=1, affect='EDGES', clamp_overlap=True)


def finalize_mesh(name, bm, mat, smooth=True, parent=None):
    """@brief Convertit un BMesh en objet Blender et l'ajoute a la scene."""
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    bpy.context.collection.objects.link(obj)
    if smooth:
        for p in mesh.polygons:
            p.use_smooth = True
    if parent:
        obj.parent = parent
    return obj


def export_glb(filename, objs):
    """@brief Exporte la selection en GLB Y-up optimise pour Three.js."""
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format='GLB', export_yup=True)
    print(f"EXPORTED {path} ({os.path.getsize(path)} bytes)")


def build_shelter():
    """@brief Sculpt le pavillon/abri alpin en bois massif + toit enneige sculpte (Z-up Blender)."""
    clear_scene()
    bm_wood = bmesh.new()
    bm_dark = bmesh.new()
    bm_stone = bmesh.new()
    bm_snow = bmesh.new()

    W, D = 3.9, 3.2
    floor_z = 0.28
    eave_z = 2.48
    ridge_z = 3.74

    # Plancher bois + bandeaux de rive
    for i in range(10):
        py = -D * 0.5 + 0.16 + i * (D / 10.0)
        add_box(bm_wood, (0, py, floor_z), (W + 0.18, D / 10.0 - 0.02, 0.09), bevel_w=0.01)
    #Fine congere de neige interieure legere sur le bord
    add_box(bm_snow, (0, -D * 0.5 + 0.25, floor_z + 0.055), (W + 0.06, 0.48, 0.03), bevel_w=0.012)
    add_box(bm_snow, (0, D * 0.5 - 0.25, floor_z + 0.055), (W + 0.06, 0.48, 0.03), bevel_w=0.012)

    # 6 poteaux ronds chanfreines sur socles de pierre sculptes
    xs = [-W * 0.46, 0.0, W * 0.46]
    ys = [-D * 0.45, D * 0.45]
    for px in xs:
        for py in ys:
            add_cyl(bm_stone, (px, py, floor_z - 0.18), 0.22, 0.18, 0.44, segs=8)
            add_cyl(bm_dark, (px, py, (floor_z + eave_z) * 0.5), 0.115, 0.105, eave_z - floor_z, segs=12)

    # Sablieres & pannes longitudinales
    for py in ys:
        add_beam_between(bm_wood, (-W * 0.52, py, eave_z), (W * 0.52, py, eave_z), 0.15)
        add_beam_between(bm_wood, (-W * 0.52, py, floor_z + 0.08), (W * 0.52, py, floor_z + 0.08), 0.12)
    add_beam_between(bm_wood, (-W * 0.56, 0, ridge_z), (W * 0.56, 0, ridge_z), 0.17)

    # Garde-corps en croix de Saint-Andre (fidele au pavillon de l'image de reference !)
    def add_x_panel(p_a, p_b):
        """@brief Ajoute un panneau de garde-corps en croix de Saint-Andre entre deux poteaux."""
        z0, z1 = floor_z + 0.20, floor_z + 0.96
        add_beam_between(bm_wood, (p_a[0], p_a[1], z1), (p_b[0], p_b[1], z1), 0.095)
        add_beam_between(bm_wood, (p_a[0], p_a[1], z0), (p_b[0], p_b[1], z0), 0.08)
        add_beam_between(bm_wood, (p_a[0], p_a[1], z0), (p_b[0], p_b[1], z1), 0.072)
        add_beam_between(bm_wood, (p_b[0], p_b[1], z0), (p_a[0], p_a[1], z1), 0.072)

    add_x_panel((-W * 0.46, -D * 0.45), (0.0, -D * 0.45))
    add_x_panel((0.0, -D * 0.45), (W * 0.46, -D * 0.45))
    add_x_panel((-W * 0.46, D * 0.45), (0.0, D * 0.45))
    add_x_panel((-W * 0.46, -D * 0.45), (-W * 0.46, D * 0.45))

    # Banc interieur adosse au fond
    add_box(bm_wood, (-0.15, -D * 0.30, floor_z + 0.46), (2.7, 0.42, 0.065), bevel_w=0.012)
    for bx in (-1.15, 0.85):
        add_box(bm_dark, (bx, -D * 0.30, floor_z + 0.24), (0.10, 0.34, 0.42), bevel_w=0.01)

    # 3 fermes triangulees (entrait + poincon + contrefiches + chevrons)
    for px in xs:
        add_beam_between(bm_wood, (px, -D * 0.45, eave_z), (px, D * 0.45, eave_z), 0.13)
        add_beam_between(bm_wood, (px, 0, eave_z), (px, 0, ridge_z), 0.125)
        add_beam_between(bm_wood, (px, 0, eave_z + 0.12), (px, -D * 0.24, eave_z + 0.72), 0.092)
        add_beam_between(bm_wood, (px, 0, eave_z + 0.12), (px, D * 0.24, eave_z + 0.72), 0.092)
        # Jambes de force d'angle sur poteaux
        for py in ys:
            sgn = 1.0 if py < 0 else -1.0
            add_beam_between(bm_dark, (px, py, eave_z - 0.52), (px, py + sgn * 0.48, eave_z), 0.082)

    # Versants de toiture bois + chevrons + manteau de neige epais et sculpte
    roof_len = W + 1.06
    slope_dy = D * 0.5 + 0.58
    slope_dz = ridge_z - eave_z + 0.16
    slope_l = math.hypot(slope_dy, slope_dz)
    slope_ang = math.atan2(slope_dz, slope_dy)
    for side in (-1.0, 1.0):
        my = side * slope_dy * 0.5
        mz = ridge_z + 0.04 - slope_dz * 0.5
        add_box(bm_dark, (0, my, mz), (roof_len, slope_l, 0.11), bevel_w=0.015, rot_euler=(-side * slope_ang, 0, 0))
        # Chevrons apparents sous l'avant-toit
        for ri in range(7):
            rx = -W * 0.52 + ri * (W * 1.04 / 6.0)
            add_beam_between(bm_wood, (rx, 0, ridge_z + 0.01), (rx, side * slope_dy, eave_z - 0.16), 0.08)

        # Couverture neigeuse epaisse sculptee (bords arrondis naturels)
        res = bmesh.ops.create_cube(bm_snow, size=1.0)
        sv = res["verts"]
        xform = (
            Matrix.Translation(Vector((0, my * 1.01, mz + 0.16)))
            @ Matrix.Rotation(-side * slope_ang, 4, 'X')
            @ Matrix.Diagonal((roof_len + 0.14, slope_l + 0.12, 0.24, 1.0))
        )
        bmesh.ops.transform(bm_snow, matrix=xform, verts=sv)
        bmesh.ops.subdivide_edges(bm_snow, edges=list({e for v in sv for e in v.link_edges}), cuts=3, use_grid_fill=True)
    # Arrondi doux de la neige sommitale + vaguelettes naturelles
    rng = random.Random(77)
    for v in bm_snow.verts:
        if v.co.z > eave_z:
            v.co.z += 0.045 * math.sin(v.co.x * 1.9 + v.co.y * 1.3) + rng.uniform(-0.015, 0.018)

    o_wood = finalize_mesh("Shelter_Timber", bm_wood, make_mat("Timber_Mat", (0.28, 0.19, 0.12), 0.90))
    o_dark = finalize_mesh("Shelter_DarkWood", bm_dark, make_mat("DarkWood_Mat", (0.14, 0.095, 0.065), 0.92))
    o_stone = finalize_mesh("Shelter_Stone", bm_stone, make_mat("Stone_Mat", (0.30, 0.33, 0.37), 0.88))
    o_snow = finalize_mesh("Shelter_Snow", bm_snow, make_mat("Snow_Mat", (0.90, 0.94, 0.98), 0.84))
    export_glb("blender-shelter.glb", [o_wood, o_dark, o_stone, o_snow])


def build_pier():
    """@brief Sculpt le ponton bois vieilli (14 planches chanfreinees + pilotis + congeres de neige)."""
    clear_scene()
    bm_wood = bmesh.new()
    bm_wet = bmesh.new()
    bm_snow = bmesh.new()
    rng = random.Random(2027)

    for i in range(14):
        px = -2.2 + i * 0.36
        tilt = rng.uniform(-0.012, 0.012)
        dy = rng.uniform(-0.025, 0.025)
        add_box(bm_wood, (px, dy, 0.24), (0.32, 2.08, 0.075), bevel_w=0.01, rot_euler=(0, tilt, 0))
        if i < 12:
            sw = rng.uniform(0.24, 0.42)
            add_box(bm_snow, (px, -0.78 + rng.uniform(-0.04, 0.06), 0.295), (0.31, sw, 0.042), bevel_w=0.015)

    for ly in (-0.78, 0.78):
        add_box(bm_wet, (0.2, ly, 0.16), (5.1, 0.14, 0.12), bevel_w=0.01)

    for px in (-1.8, 0.2, 2.35):
        for ly in (-0.88, 0.88):
            add_cyl(bm_wet, (px, ly, -0.25), 0.095, 0.088, 1.98, segs=10)
            add_cyl(bm_snow, (px, ly, 0.76), 0.092, 0.055, 0.075, segs=10)

    o_w = finalize_mesh("Pier_Planks", bm_wood, make_mat("PierWood_Mat", (0.22, 0.16, 0.12), 0.92))
    o_p = finalize_mesh("Pier_Posts", bm_wet, make_mat("PierWet_Mat", (0.10, 0.08, 0.07), 0.78))
    o_s = finalize_mesh("Pier_Snow", bm_snow, make_mat("PierSnow_Mat", (0.88, 0.92, 0.97), 0.86))
    export_glb("blender-pier.glb", [o_w, o_p, o_s])


def build_shore_rocks():
    """@brief Sculpt 6 rochers granitiques facettes avec calottes de neige pour la berge gauche uniquement."""
    clear_scene()
    rock_mat = make_mat("ShoreRock_Mat", (0.18, 0.21, 0.26), 0.82)
    snow_mat = make_mat("ShoreSnow_Mat", (0.88, 0.93, 0.98), 0.86)
    objs = []
    for idx in range(6):
        rng = random.Random(500 + idx * 17)
        bm_r = bmesh.new()
        bmesh.ops.create_icosphere(bm_r, subdivisions=2, radius=0.45)
        for v in bm_r.verts:
            v.co.x *= 1.25 + rng.uniform(-0.18, 0.22)
            v.co.y *= 0.95 + rng.uniform(-0.15, 0.18)
            v.co.z *= 0.54 + rng.uniform(-0.08, 0.10)
            if v.co.z < -0.18:
                v.co.z = -0.18
        bm_s = bmesh.new()
        bmesh.ops.create_icosphere(bm_s, subdivisions=2, radius=0.38)
        for v in bm_s.verts:
            v.co.x *= 1.15 + rng.uniform(-0.12, 0.12)
            v.co.y *= 0.88 + rng.uniform(-0.10, 0.10)
            v.co.z = max(0.08, v.co.z * 0.42 + 0.17)
        grp = bpy.data.objects.new(f"Rock_{idx}", None)
        bpy.context.collection.objects.link(grp)
        grp.location.x = idx * 1.8
        r_obj = finalize_mesh(f"Rock_{idx}_Stone", bm_r, rock_mat, smooth=True, parent=grp)
        s_obj = finalize_mesh(f"Rock_{idx}_Snow", bm_s, snow_mat, smooth=True, parent=grp)
        objs.extend([grp, r_obj, s_obj])
    export_glb("blender-shore-rocks.glb", objs)


def build_single_human(name, coat_col, beanie_col, scarf_col, scale):
    """@brief Sculpt un personnage hivernal entierement habille (manteau, echarpe, bonnet, jambes, bottes et vraies mains 5 doigts)."""
    root = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(root)

    coat_mat = make_mat(f"{name}_Coat", coat_col, 0.95)
    pants_mat = make_mat(f"{name}_Pants", (0.09, 0.11, 0.15), 0.96)
    boot_mat = make_mat(f"{name}_Boots", (0.06, 0.055, 0.05), 0.86)
    skin_mat = make_mat(f"{name}_Skin", (0.68, 0.44, 0.31), 0.82)
    knit_mat = make_mat(f"{name}_Knit", beanie_col, 0.97)
    scarf_mat = make_mat(f"{name}_Scarf", scarf_col, 0.96)

    sc = scale
    # Jambes & bottes (ancres strictement a Z = 0)
    bm_legs = bmesh.new()
    bm_boots = bmesh.new()
    for side in (-1.0, 1.0):
        lx = side * 0.105 * sc
        add_cyl(bm_legs, (lx, 0, 0.42 * sc), 0.052 * sc, 0.082 * sc, 0.68 * sc, segs=12)
        add_cyl(bm_boots, (lx, 0, 0.08 * sc), 0.058 * sc, 0.054 * sc, 0.14 * sc, segs=10)
        add_box(bm_boots, (lx, 0.052 * sc, 0.036 * sc), (0.095 * sc, 0.215 * sc, 0.072 * sc), bevel_w=0.014 * sc)
    o_legs = finalize_mesh(f"{name}_Legs", bm_legs, pants_mat, parent=root)
    o_boots = finalize_mesh(f"{name}_Boots", bm_boots, boot_mat, parent=root)

    # Torse manteau cintré (profil organique sculpte)
    bm_coat = bmesh.new()
    profile = [
        (0.255 * sc, 0.68 * sc), (0.235 * sc, 0.86 * sc), (0.188 * sc, 1.06 * sc),
        (0.218 * sc, 1.28 * sc), (0.228 * sc, 1.40 * sc), (0.165 * sc, 1.47 * sc), (0.08 * sc, 1.51 * sc),
    ]
    rings = []
    segs = 18
    for rad, pz in profile:
        ring = []
        for s in range(segs):
            a = (s / segs) * math.tau
            ring.append(bm_coat.verts.new((math.cos(a) * rad * 1.06, math.sin(a) * rad * 0.78, pz)))
        rings.append(ring)
    for i in range(len(rings) - 1):
        for s in range(segs):
            sn = (s + 1) % segs
            bm_coat.faces.new((rings[i][s], rings[i][sn], rings[i + 1][sn], rings[i + 1][s]))
    bm_coat.faces.new(rings[0][::-1])
    bm_coat.faces.new(rings[-1])

    # Echarpe enroulée + pan avant drapé
    bm_scarf = bmesh.new()
    add_cyl(bm_scarf, (0, 0, 1.49 * sc), 0.125 * sc, 0.118 * sc, 0.11 * sc, segs=16)
    add_box(bm_scarf, (0.048 * sc, 0.155 * sc, 1.32 * sc), (0.068 * sc, 0.026 * sc, 0.28 * sc), bevel_w=0.008 * sc, rot_euler=(0.14, 0, -0.06))
    o_scarf = finalize_mesh(f"{name}_ScarfMesh", bm_scarf, scarf_mat, parent=root)

    # Tete + nez + bonnet tricote a revers + pompon
    bm_skin = bmesh.new()
    add_cyl(bm_skin, (0, 0, 1.53 * sc), 0.056 * sc, 0.052 * sc, 0.11 * sc, segs=10)
    res_h = bmesh.ops.create_icosphere(bm_skin, subdivisions=2, radius=0.110 * sc)
    bmesh.ops.transform(bm_skin, matrix=Matrix.Translation((0, 0, 1.66 * sc)) @ Matrix.Diagonal((0.92, 0.98, 1.08, 1.0)), verts=res_h["verts"])
    add_cyl(bm_skin, (0, 0.105 * sc, 1.655 * sc), 0.016 * sc, 0.005 * sc, 0.036 * sc, segs=6, rot_euler=(-math.pi * 0.48, 0, 0))

    bm_knit = bmesh.new()
    res_b = bmesh.ops.create_icosphere(bm_knit, subdivisions=2, radius=0.118 * sc)
    for v in res_b["verts"]:
        if v.co.z < -0.01 * sc:
            v.co.z = -0.01 * sc
    bmesh.ops.transform(bm_knit, matrix=Matrix.Translation((0, -0.006 * sc, 1.685 * sc)) @ Matrix.Diagonal((0.98, 1.04, 1.08, 1.0)), verts=res_b["verts"])
    add_cyl(bm_knit, (0, -0.004 * sc, 1.692 * sc), 0.120 * sc, 0.120 * sc, 0.042 * sc, segs=16)
    res_p = bmesh.ops.create_icosphere(bm_knit, subdivisions=1, radius=0.034 * sc)
    bmesh.ops.transform(bm_knit, matrix=Matrix.Translation((0, -0.032 * sc, 1.815 * sc)), verts=res_p["verts"])

    # Bras flechis vers l'avant + poignets tricotes + vraies mains 5 doigts
    for side in (-1.0, 1.0):
        sx = side * 0.215 * sc
        sh_pt = Vector((sx, 0.01 * sc, 1.40 * sc))
        el_pt = Vector((sx * 1.02, 0.15 * sc, 1.18 * sc))
        wr_pt = Vector((side * 0.135 * sc, 0.36 * sc, 1.15 * sc))
        add_beam_between(bm_coat, sh_pt, el_pt, 0.098 * sc, bevel_w=0.018 * sc)
        add_beam_between(bm_coat, el_pt, wr_pt, 0.084 * sc, bevel_w=0.016 * sc)
        add_cyl(bm_knit, wr_pt + Vector((0, 0.018 * sc, 0)), 0.042 * sc, 0.036 * sc, 0.048 * sc, segs=10, rot_euler=(math.pi * 0.48, 0, 0))
        palm_c = wr_pt + Vector((0, 0.068 * sc, -0.006 * sc))
        add_box(bm_skin, palm_c, (0.056 * sc, 0.064 * sc, 0.026 * sc), bevel_w=0.006 * sc)
        add_cyl(bm_skin, palm_c + Vector((-side * 0.032 * sc, 0.008 * sc, 0.010 * sc)), 0.009 * sc, 0.007 * sc, 0.042 * sc, segs=6, rot_euler=(0.9, side * 0.6, 0))
        for f in range(4):
            fx = (-0.019 + f * 0.0126) * sc
            fh = (0.044 + (0.008 if f in (1, 2) else 0)) * sc
            add_cyl(bm_skin, palm_c + Vector((fx, 0.048 * sc, -0.008 * sc)), 0.007 * sc, 0.0055 * sc, fh, segs=6, rot_euler=(math.pi * 0.42, 0, 0))

    o_coat = finalize_mesh(f"{name}_CoatMesh", bm_coat, coat_mat, parent=root)
    o_skin = finalize_mesh(f"{name}_SkinMesh", bm_skin, skin_mat, parent=root)
    o_knit = finalize_mesh(f"{name}_KnitMesh", bm_knit, knit_mat, parent=root)
    return [root, o_legs, o_boots, o_coat, o_scarf, o_skin, o_knit]


def build_humans():
    """@brief Sculpt et exporte les 3 personnages hivernaux dans public/assets/blender-winter-humans.glb."""
    clear_scene()
    objs = []
    objs.extend(build_single_human("Human_Adult_A", (0.20, 0.12, 0.14), (0.14, 0.12, 0.11), (0.72, 0.58, 0.37), 1.02))
    objs.extend(build_single_human("Human_Adult_B", (0.12, 0.18, 0.25), (0.43, 0.34, 0.27), (0.78, 0.82, 0.88), 0.96))
    objs.extend(build_single_human("Human_Child",   (0.31, 0.21, 0.15), (0.55, 0.24, 0.22), (0.86, 0.82, 0.72), 0.70))
    export_glb("blender-winter-humans.glb", objs)


def main():
    """@brief Execute les 4 exports Blender 5.3."""
    os.makedirs(OUT_DIR, exist_ok=True)
    build_shelter()
    build_pier()
    build_shore_rocks()
    build_humans()


if __name__ == "__main__":
    main()
