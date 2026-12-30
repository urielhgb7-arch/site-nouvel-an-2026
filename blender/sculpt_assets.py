"""@file sculpt_assets.py
@brief Sculpture procedurale de sapins enneiges, personnages hivernaux, cadeaux et chiffres 3D (2026->2027).
"""

import math
import random
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler
from materials_and_env import terrain_height


def _link_clean(obj, col):
    """@brief Place un objet exclusivement dans la collection cible et active le lissage."""
    for poly in obj.data.polygons:
        poly.use_smooth = True
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    if obj.name not in col.objects:
        col.objects.link(obj)
    return obj


def _join_objects(objs, name, col):
    """@brief Fusionne une liste de meshes en un seul objet proprement nomme.
    @param objs Objets mesh a fusionner.
    @param name Nom de l'objet final.
    @param col Collection cible.
    @return Objet fusionne.
    """
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    joined = bpy.context.active_object
    joined.name = name
    for c in list(joined.users_collection):
        c.objects.unlink(joined)
    col.objects.link(joined)
    return joined


def _add_branch_frond(bm_foliage, bm_snow, origin, angle, length, width, droop, seed):
    """@brief Ajoute une branche de sapin dense avec touffes laterales et coiffe de neige organique."""
    rng = random.Random(seed)
    dir_xy = Vector((math.cos(angle), math.sin(angle), 0.0))
    perp_xy = Vector((-math.sin(angle), math.cos(angle), 0.0))

    def build_tuft(start_pt, d_vec, p_vec, t_len, t_w, t_droop, snow_ratio):
        """@brief Genere une touffe de branche de sapin et sa coiffe de neige."""
        rings = []
        snow_rings = []
        steps = 3
        for s in range(steps + 1):
            t = s / steps
            dist = t_len * t
            z_curve = start_pt.z - t_droop * (t ** 1.38) + math.sin(t * math.pi) * 0.09 * t_len
            if s == steps:
                z_curve += 0.04 * t_len  # pointe legerement relevee
            half_w = t_w * math.sin(max(0.10, 1.0 - t * 0.88) * math.pi * 0.56) * (1.0 - t * 0.28)
            thick = (0.16 + 0.11 * (1.0 - t)) * max(0.30, t_len * 0.36)
            twist = rng.uniform(-0.03, 0.03)
            center = Vector((start_pt.x, start_pt.y, z_curve)) + d_vec * dist
            rings.append([
                bm_foliage.verts.new(center + p_vec * half_w + Vector((0.0, 0.0, -thick * 0.28 + twist))),
                bm_foliage.verts.new(center + Vector((0.0, 0.0, thick * 0.62))),
                bm_foliage.verts.new(center - p_vec * half_w + Vector((0.0, 0.0, -thick * 0.28 - twist))),
                bm_foliage.verts.new(center + Vector((0.0, 0.0, -thick * 0.68))),
            ])
            if s < steps and snow_ratio > 0.0:
                sw = half_w * snow_ratio
                sh = thick * 0.42
                snow_rings.append([
                    bm_snow.verts.new(center + p_vec * sw + Vector((0.0, 0.0, thick * 0.30))),
                    bm_snow.verts.new(center + Vector((0.0, 0.0, thick * 0.62 + sh * 0.48))),
                    bm_snow.verts.new(center - p_vec * sw + Vector((0.0, 0.0, thick * 0.30))),
                    bm_snow.verts.new(center + Vector((0.0, 0.0, thick * 0.20))),
                ])
        for s in range(steps):
            r0, r1 = rings[s], rings[s + 1]
            for k in range(4):
                kn = (k + 1) % 4
                bm_foliage.faces.new((r0[k], r0[kn], r1[kn], r1[k]))
        bm_foliage.faces.new(rings[0][::-1])
        bm_foliage.faces.new(rings[-1])
        for s in range(len(snow_rings) - 1):
            r0, r1 = snow_rings[s], snow_rings[s + 1]
            for k in range(4):
                kn = (k + 1) % 4
                bm_snow.faces.new((r0[k], r0[kn], r1[kn], r1[k]))
        if snow_rings:
            bm_snow.faces.new(snow_rings[0][::-1])
            bm_snow.faces.new(snow_rings[-1])

    build_tuft(origin, dir_xy, perp_xy, length, width, droop, 0.56)
    # Deux rameaux lateraux pour un feuillage riche et sculpte
    if length > 0.75:
        for side in (-1, 1):
            sub_ang = angle + side * rng.uniform(0.42, 0.62)
            sub_dir = Vector((math.cos(sub_ang), math.sin(sub_ang), 0.0))
            sub_perp = Vector((-math.sin(sub_ang), math.cos(sub_ang), 0.0))
            anchor = origin + dir_xy * (length * rng.uniform(0.32, 0.48))
            anchor.z -= droop * 0.28
            build_tuft(anchor, sub_dir, sub_perp, length * 0.56, width * 0.64, droop * 0.48, 0.44)


def create_pine_tree(name, location, scale_factor, mats, col, seed=1):
    """@brief Sculpt un sapin realiste compose d'un tronc courbe et de couronnes de branches enneigees.
    @param name Nom de l'objet final.
    @param location Tuple (x, y) monde.
    @param scale_factor Facteur d'echelle globale.
    @param mats Dictionnaire materiaux.
    @param col Collection cible.
    @param seed Graine aleatoire pour unicite organique.
    @return Objet sapin fusionne.
    """
    rng = random.Random(seed)
    tx, ty = location
    tz = terrain_height(tx, ty) - 0.12
    parts = []
    height = 5.4 * scale_factor

    # Tronc legerement courbe avec empatement racinaire
    bm_t = bmesh.new()
    trunk_rings = []
    for s in range(7):
        t = s / 6.0
        z = t * height * 0.92
        bend_x = math.sin(t * math.pi) * rng.uniform(-0.14, 0.14) * scale_factor
        bend_y = math.sin(t * math.pi * 0.9) * rng.uniform(-0.10, 0.10) * scale_factor
        rad = (0.30 * (1.0 - t * 0.85) + (0.14 if s == 0 else 0.0)) * scale_factor
        ring = []
        for k in range(8):
            a = (math.pi * 2.0 * k) / 8.0
            r_j = rad * (1.0 + (0.16 * math.sin(a * 3.0) if s == 0 else 0.0))
            ring.append(bm_t.verts.new((bend_x + math.cos(a) * r_j, bend_y + math.sin(a) * r_j, z)))
        trunk_rings.append(ring)
    for s in range(6):
        for k in range(8):
            kn = (k + 1) % 8
            bm_t.faces.new((trunk_rings[s][k], trunk_rings[s][kn], trunk_rings[s + 1][kn], trunk_rings[s + 1][k]))
    bm_t.faces.new(trunk_rings[-1])
    mesh_t = bpy.data.meshes.new(f"{name}_TrunkMesh")
    bm_t.to_mesh(mesh_t)
    bm_t.free()
    trunk = bpy.data.objects.new(f"{name}_Trunk", mesh_t)
    trunk.data.materials.append(mats["bark"])
    _link_clean(trunk, col)
    parts.append(trunk)

    # 8 couronnes de branches individuelles tombantes + neige
    bm_f = bmesh.new()
    bm_s = bmesh.new()
    tiers = 8
    for tier in range(tiers):
        frac = tier / (tiers - 1)
        z_tier = (0.95 + frac * (height * 0.82 - 0.65)) * (1.0 if scale_factor >= 0.8 else 0.96)
        tier_len = (2.15 * (1.0 - frac * 0.72) + 0.24) * scale_factor
        tier_w = (0.64 * (1.0 - frac * 0.56) + 0.14) * scale_factor
        droop = (0.68 * (1.0 - frac * 0.58) + 0.12) * scale_factor
        count = 9 if tier < 3 else (7 if tier < 6 else 5)
        offset_a = tier * 0.58 + rng.uniform(-0.18, 0.18)
        for b in range(count):
            ang = offset_a + (math.pi * 2.0 * b) / count + rng.uniform(-0.14, 0.14)
            blen = tier_len * rng.uniform(0.86, 1.12)
            _add_branch_frond(
                bm_f, bm_s,
                Vector((0.0, 0.0, z_tier)), ang, blen, tier_w, droop,
                seed * 100 + tier * 17 + b
            )

    # Flèche terminale
    bmesh.ops.create_cone(
        bm_f, cap_ends=True, cap_tris=False, segments=7,
        radius1=0.22 * scale_factor, radius2=0.02 * scale_factor,
        depth=0.92 * scale_factor,
        matrix=Matrix.Translation((0.0, 0.0, height * 0.92))
    )

    mesh_f = bpy.data.meshes.new(f"{name}_FoliageMesh")
    bm_f.to_mesh(mesh_f)
    bm_f.free()
    foliage = bpy.data.objects.new(f"{name}_Foliage", mesh_f)
    foliage.data.materials.append(mats["pine_deep"] if seed % 2 == 0 else mats["pine_mid"])
    _link_clean(foliage, col)
    parts.append(foliage)

    mesh_s = bpy.data.meshes.new(f"{name}_SnowMesh")
    bm_s.to_mesh(mesh_s)
    bm_s.free()
    snow = bpy.data.objects.new(f"{name}_Snow", mesh_s)
    snow.data.materials.append(mats["snow_cap"])
    _link_clean(snow, col)
    parts.append(snow)

    tree = _join_objects(parts, name, col)
    tree.location = (tx, ty, tz)
    tree.rotation_euler = (0.0, 0.0, rng.uniform(0.0, math.pi * 2.0))
    return tree


def _add_limb(bm, p0, p1, r0, r1, segs=10):
    """@brief Cree un segment organique entre deux points 3D dans un BMesh."""
    vec = p1 - p0
    length = vec.length
    if length < 1e-4:
        return
    z_axis = vec.normalized()
    up = Vector((0.0, 0.0, 1.0)) if abs(z_axis.z) < 0.95 else Vector((1.0, 0.0, 0.0))
    x_axis = up.cross(z_axis).normalized()
    y_axis = z_axis.cross(x_axis).normalized()
    rings = []
    for s in range(4):
        t = s / 3.0
        bulge = 1.0 + 0.14 * math.sin(t * math.pi)
        rad = (r0 + (r1 - r0) * t) * bulge
        center = p0.lerp(p1, t)
        ring = []
        for k in range(segs):
            a = (math.pi * 2.0 * k) / segs
            pt = center + (x_axis * math.cos(a) + y_axis * math.sin(a)) * rad
            ring.append(bm.verts.new(pt))
        rings.append(ring)
    for s in range(3):
        for k in range(segs):
            kn = (k + 1) % segs
            bm.faces.new((rings[s][k], rings[s][kn], rings[s + 1][kn], rings[s + 1][k]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])


def _add_smooth_arm(bm, shoulder, elbow, hand, r_sh=0.084, r_el=0.068, r_wr=0.052, segs=12):
    """@brief Cree un bras continu sans inversion de normales entre epaule, coude et poignet."""
    anchor = shoulder.lerp(Vector((0.0, shoulder.y, shoulder.z - 0.04)), 0.30)
    pts = [anchor, shoulder, shoulder.lerp(elbow, 0.5), elbow, elbow.lerp(hand, 0.55), hand]
    radii = [r_sh * 1.10, r_sh * 1.02, (r_sh + r_el) * 0.50, r_el, (r_el + r_wr) * 0.50, r_wr]
    rings = []
    prev_x = None
    for i, pt in enumerate(pts):
        tan = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        if prev_x is None:
            up = Vector((0.0, 0.0, 1.0)) if abs(tan.z) < 0.92 else Vector((1.0, 0.0, 0.0))
            x_ax = up.cross(tan).normalized()
        else:
            # Parallel transport : evite toute torsion ou pincement au coude/epaule
            x_ax = prev_x - tan * prev_x.dot(tan)
            if x_ax.length < 1e-4:
                x_ax = prev_x
            x_ax.normalize()
        prev_x = x_ax
        y_ax = tan.cross(x_ax).normalized()
        ring = []
        for k in range(segs):
            a = (math.pi * 2.0 * k) / segs
            ring.append(bm.verts.new(pt + (x_ax * math.cos(a) + y_ax * math.sin(a)) * radii[i]))
        rings.append(ring)
    for i in range(len(rings) - 1):
        for k in range(segs):
            kn = (k + 1) % segs
            bm.faces.new((rings[i][k], rings[i][kn], rings[i + 1][kn], rings[i + 1][k]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])


def create_character(name, location, yaw, pose, coat_mat, scarf_mat, skin_mat,
                     scale_factor, mats, col, has_beanie=True):
    """@brief Sculpt un personnage hivernal expressif (manteau evase, echarpe, bonnet, bras articules).
    @param name Nom de l'objet final.
    @param location Tuple (x, y) monde.
    @param yaw Rotation Z en radians (direction du regard).
    @param pose Posture ('cheer_both', 'point_sky', 'hold_lantern', 'wave_high', 'watch_calm').
    @param coat_mat Materiau manteau.
    @param scarf_mat Materiau echarpe/bonnet.
    @param skin_mat Materiau peau.
    @param scale_factor Echelle globale (ex: 0.72 enfant, 1.0 adulte).
    @param mats Dictionnaire materiaux.
    @param col Collection cible.
    @param has_beanie Si True ajoute un bonnet a pompon, sinon cheveux sculptes.
    @return Objet personnage fusionne ancre sur le terrain.
    """
    parts = []

    def make_obj(bm, mat, label):
        """@brief Convertit un BMesh en objet personnage avec materiau assigne."""
        mesh = bpy.data.meshes.new(f"{name}_{label}_Mesh")
        bm.to_mesh(mesh)
        bm.free()
        obj = bpy.data.objects.new(f"{name}_{label}", mesh)
        obj.data.materials.append(mat)
        _link_clean(obj, col)
        parts.append(obj)
        return obj

    # Bottes et jambes (leger ecartement naturel)
    bm_boots = bmesh.new()
    bm_legs = bmesh.new()
    for side in (-1, 1):
        hip_x = side * 0.115
        foot_x = side * 0.135
        foot_y = 0.04 if side > 0 else -0.02
        _add_limb(bm_legs, Vector((foot_x, foot_y, 0.16)), Vector((hip_x, 0.0, 0.76)), 0.072, 0.095)
        bmesh.ops.create_icosphere(
            bm_boots, subdivisions=2, radius=1.0,
            matrix=Matrix.Translation((foot_x, foot_y + 0.06, 0.085))
            @ Matrix.Diagonal((0.088, 0.145, 0.085, 1.0))
        )
    make_obj(bm_boots, mats["boots"], "Boots")
    make_obj(bm_legs, mats["pants"], "Legs")

    # Manteau d'hiver evase et sculpte (taille marquee + plis doux)
    bm_coat = bmesh.new()
    coat_profile = [
        (0.46, 0.34, 0.25),
        (0.68, 0.28, 0.21),
        (0.92, 0.21, 0.16),
        (1.16, 0.23, 0.165),
        (1.34, 0.245, 0.155),
        (1.42, 0.135, 0.12),
    ]
    c_rings = []
    segs = 14
    for z, rx, ry in coat_profile:
        ring = []
        for k in range(segs):
            a = (math.pi * 2.0 * k) / segs
            pleat = 1.0 + (0.045 * math.sin(a * 5.0) if z < 0.78 else 0.0)
            ring.append(bm_coat.verts.new((math.cos(a) * rx * pleat, math.sin(a) * ry * pleat, z)))
        c_rings.append(ring)
    for i in range(len(c_rings) - 1):
        for k in range(segs):
            kn = (k + 1) % segs
            bm_coat.faces.new((c_rings[i][k], c_rings[i][kn], c_rings[i + 1][kn], c_rings[i + 1][k]))
    bm_coat.faces.new(c_rings[0][::-1])
    bm_coat.faces.new(c_rings[-1])

    # Col et epaules arrondies
    bmesh.ops.create_icosphere(
        bm_coat, subdivisions=2, radius=1.0,
        matrix=Matrix.Translation((0.0, 0.0, 1.32)) @ Matrix.Diagonal((0.255, 0.155, 0.115, 1.0))
    )

    # Bras selon posture expressive
    poses = {
        "cheer_both": (
            Vector((-0.24, 0.0, 1.31)), Vector((-0.38, 0.12, 1.62)), Vector((-0.34, 0.20, 1.92)),
            Vector((0.24, 0.0, 1.31)), Vector((0.39, 0.10, 1.64)), Vector((0.33, 0.22, 1.95)),
        ),
        "point_sky": (
            Vector((-0.24, 0.0, 1.31)), Vector((-0.28, 0.06, 1.06)), Vector((-0.18, 0.15, 0.94)),
            Vector((0.24, 0.0, 1.31)), Vector((0.34, 0.18, 1.62)), Vector((0.26, 0.34, 1.96)),
        ),
        "hold_lantern": (
            Vector((-0.24, 0.0, 1.31)), Vector((-0.29, 0.05, 1.05)), Vector((-0.22, 0.10, 0.90)),
            Vector((0.24, 0.0, 1.31)), Vector((0.31, 0.22, 1.18)), Vector((0.24, 0.44, 1.34)),
        ),
        "wave_high": (
            Vector((-0.24, 0.0, 1.31)), Vector((-0.33, 0.16, 1.62)), Vector((-0.44, 0.18, 1.88)),
            Vector((0.24, 0.0, 1.31)), Vector((0.28, 0.04, 1.05)), Vector((0.22, 0.12, 0.90)),
        ),
        "watch_calm": (
            Vector((-0.24, 0.0, 1.31)), Vector((-0.29, 0.04, 1.04)), Vector((-0.20, 0.16, 0.92)),
            Vector((0.24, 0.0, 1.31)), Vector((0.29, 0.04, 1.04)), Vector((0.20, 0.16, 0.92)),
        ),
    }
    ls, le, lh, rs, re, rh = poses.get(pose, poses["watch_calm"])
    _add_smooth_arm(bm_coat, ls, le, lh)
    _add_smooth_arm(bm_coat, rs, re, rh)
    bmesh.ops.recalc_face_normals(bm_coat, faces=bm_coat.faces)
    make_obj(bm_coat, coat_mat, "Coat")

    # Moufles arrondies avec petit poignet revers
    bm_mitts = bmesh.new()
    for hand in (lh, rh):
        bmesh.ops.create_icosphere(bm_mitts, subdivisions=2, radius=0.064, matrix=Matrix.Translation(hand))
    make_obj(bm_mitts, scarf_mat, "Mittens")

    # Cou, oreilles subtiles et tete legèrement relevee vers le ciel
    bm_skin = bmesh.new()
    _add_limb(bm_skin, Vector((0.0, 0.0, 1.38)), Vector((0.0, -0.01, 1.52)), 0.062, 0.058, segs=10)
    head_pos = Vector((0.0, 0.0, 1.63))
    bmesh.ops.create_icosphere(
        bm_skin, subdivisions=2, radius=1.0,
        matrix=Matrix.Translation(head_pos) @ Euler((-0.26, 0.0, 0.0)).to_matrix().to_4x4()
        @ Matrix.Diagonal((0.124, 0.132, 0.148, 1.0))
    )
    for eside in (-1, 1):
        bmesh.ops.create_icosphere(
            bm_skin, subdivisions=1, radius=0.026,
            matrix=Matrix.Translation((eside * 0.122, -0.01, 1.61))
        )
    make_obj(bm_skin, skin_mat, "Head")

    # Echarpe enroulée volumineuse avec deux pans drapes
    bm_scarf = bmesh.new()
    bmesh.ops.create_icosphere(
        bm_scarf, subdivisions=2, radius=1.0,
        matrix=Matrix.Translation((0.0, 0.0, 1.43)) @ Matrix.Diagonal((0.185, 0.165, 0.082, 1.0))
    )
    _add_limb(bm_scarf, Vector((0.08, 0.11, 1.41)), Vector((0.14, 0.19, 1.09)), 0.056, 0.044, segs=8)
    _add_limb(bm_scarf, Vector((-0.07, 0.11, 1.40)), Vector((-0.12, 0.18, 1.18)), 0.050, 0.040, segs=8)

    # Nuque couverte par cheveux courts ou bonnet descendant pour un rendu soigne de dos
    if has_beanie:
        beanie_mat = Matrix.Translation((0.0, -0.032, 1.675)) @ Euler((-0.22, 0.0, 0.0)).to_matrix().to_4x4()
        bmesh.ops.create_icosphere(
            bm_scarf, subdivisions=2, radius=1.0,
            matrix=beanie_mat @ Matrix.Diagonal((0.142, 0.150, 0.138, 1.0))
        )
        bmesh.ops.create_icosphere(
            bm_scarf, subdivisions=2, radius=1.0,
            matrix=Matrix.Translation((0.0, -0.022, 1.622)) @ Euler((-0.22, 0.0, 0.0)).to_matrix().to_4x4()
            @ Matrix.Diagonal((0.152, 0.158, 0.052, 1.0))
        )
        bmesh.ops.create_icosphere(
            bm_scarf, subdivisions=2, radius=0.054,
            matrix=Matrix.Translation((0.0, -0.088, 1.812))
        )
        bm_hair = bmesh.new()
        bmesh.ops.create_icosphere(
            bm_hair, subdivisions=2, radius=1.0,
            matrix=Matrix.Translation((0.0, -0.052, 1.565)) @ Matrix.Diagonal((0.112, 0.105, 0.072, 1.0))
        )
        make_obj(bm_hair, mats["hair_dark"], "NapeHair")
    else:
        bm_hair = bmesh.new()
        bmesh.ops.create_icosphere(
            bm_hair, subdivisions=2, radius=1.0,
            matrix=Matrix.Translation((0.0, -0.042, 1.648)) @ Euler((-0.18, 0.0, 0.0)).to_matrix().to_4x4()
            @ Matrix.Diagonal((0.140, 0.152, 0.148, 1.0))
        )
        bmesh.ops.create_icosphere(
            bm_hair, subdivisions=2, radius=1.0,
            matrix=Matrix.Translation((0.0, -0.075, 1.545)) @ Matrix.Diagonal((0.118, 0.102, 0.085, 1.0))
        )
        make_obj(bm_hair, mats["hair_dark"], "Hair")

    make_obj(bm_scarf, scarf_mat, "ScarfHat")

    # Lanterne rubis/dorée pour le personnage porteur
    if pose == "hold_lantern":
        bm_lframe = bmesh.new()
        bm_lglow = bmesh.new()
        lpos = rh + Vector((0.0, 0.04, -0.15))
        _add_limb(bm_lframe, rh, lpos + Vector((0.0, 0.0, 0.09)), 0.012, 0.012, 6)
        bmesh.ops.create_cone(
            bm_lframe, cap_ends=True, cap_tris=False, segments=8,
            radius1=0.085, radius2=0.04, depth=0.06,
            matrix=Matrix.Translation(lpos + Vector((0.0, 0.0, 0.08)))
        )
        bmesh.ops.create_cone(
            bm_lframe, cap_ends=True, cap_tris=False, segments=8,
            radius1=0.075, radius2=0.065, depth=0.04,
            matrix=Matrix.Translation(lpos + Vector((0.0, 0.0, -0.09)))
        )
        bmesh.ops.create_icosphere(
            bm_lglow, subdivisions=2, radius=0.068,
            matrix=Matrix.Translation(lpos) @ Matrix.Diagonal((1.0, 1.0, 1.32, 1.0))
        )
        make_obj(bm_lframe, mats["metal_dark"], "LanternFrame")
        make_obj(bm_lglow, mats["garland_gold"], "LanternGlow")

    char_obj = _join_objects(parts, name, col)
    tx, ty = location
    char_obj.scale = (scale_factor, scale_factor, scale_factor)
    bpy.ops.object.transform_apply(scale=True)
    char_obj.location = (tx, ty, terrain_height(tx, ty) - 0.02)
    char_obj.rotation_euler = (0.0, 0.0, yaw)
    return char_obj


def create_gift_boxes(mats, col, center=(0.0, 4.8)):
    """@brief Ajoute un petit groupe de cadeaux festifs avec rubans au pied du pavillon."""
    cx, cy = center
    specs = [
        (cx - 2.3, cy - 2.4, 0.52, 0.42, 0.46, mats["gift_ruby"], 0.35),
        (cx - 1.7, cy - 2.65, 0.38, 0.38, 0.34, mats["gift_emerald"], -0.25),
        (cx + 2.25, cy - 2.35, 0.48, 0.44, 0.40, mats["gift_frost"], -0.45),
        (cx + 1.65, cy - 2.75, 0.36, 0.34, 0.30, mats["gift_ruby"], 0.55),
    ]
    for i, (gx, gy, sx, sy, sz, box_mat, rot) in enumerate(specs):
        gz = terrain_height(gx, gy) + sz * 0.5
        parts = []
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.0, 0.0))
        box = bpy.context.active_object
        box.scale = (sx, sy, sz)
        box.data.materials.append(box_mat)
        bpy.ops.object.modifier_add(type="BEVEL")
        box.modifiers["Bevel"].width = 0.03
        box.modifiers["Bevel"].segments = 2
        bpy.ops.object.modifier_apply(modifier="Bevel")
        bpy.ops.object.transform_apply(scale=True)
        parts.append(box)

        for rscale in ((sx + 0.025, 0.075, sz + 0.025), (0.075, sy + 0.025, sz + 0.025)):
            bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.0, 0.0))
            rib = bpy.context.active_object
            rib.scale = rscale
            rib.data.materials.append(mats["ribbon_gold"])
            bpy.ops.object.transform_apply(scale=True)
            parts.append(rib)

        for side in (-1, 1):
            bpy.ops.mesh.primitive_torus_add(
                major_radius=0.075, minor_radius=0.022,
                location=(side * 0.06, 0.0, sz * 0.5 + 0.035),
                rotation=(0.35, side * 0.65, 0.0)
            )
            bow = bpy.context.active_object
            bow.data.materials.append(mats["ribbon_gold"])
            parts.append(bow)

        gift = _join_objects(parts, f"Gift_Box_{i}", col)
        gift.location = (gx, gy, gz)
        gift.rotation_euler = (0.0, 0.0, rot)


def create_numerals(mats, col):
    """@brief Cree les chiffres 3D biseautes separes : Num_2a, Num_0, Num_2b, Num_6 et Num_7.
    @param mats Dictionnaire materiaux.
    @param col Collection cible.
    @return Dictionnaire nom -> objet chiffre.
    """
    specs = [
        ("Num_2a", "2", -2.65, 5.2, 8.85, mats["num_frost"]),
        ("Num_0", "0", -0.88, 5.2, 8.85, mats["num_frost"]),
        ("Num_2b", "2", 0.88, 5.2, 8.85, mats["num_frost"]),
        ("Num_6", "6", 2.65, 5.2, 8.85, mats["num_six"]),
        ("Num_7", "7", 2.65, 5.2, 8.85, mats["num_seven"]),
    ]
    out = {}
    for name, char, x, y, z, mat in specs:
        curve = bpy.data.curves.new(type="FONT", name=f"{name}_Curve")
        curve.body = char
        curve.size = 2.65
        curve.extrude = 0.24
        curve.bevel_depth = 0.06
        curve.bevel_resolution = 3
        curve.align_x = "CENTER"
        curve.align_y = "CENTER"
        txt_obj = bpy.data.objects.new(f"{name}_Tmp", curve)
        col.objects.link(txt_obj)
        bpy.ops.object.select_all(action="DESELECT")
        txt_obj.select_set(True)
        bpy.context.view_layer.objects.active = txt_obj
        bpy.ops.object.convert(target="MESH")
        mesh_obj = bpy.context.active_object
        mesh_obj.name = name
        mesh_obj.location = (x, y, z)
        mesh_obj.rotation_euler = (math.pi * 0.5, 0.0, 0.0)
        mesh_obj.data.materials.append(mat)
        for poly in mesh_obj.data.polygons:
            poly.use_smooth = True
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        out[name] = mesh_obj
    return out
