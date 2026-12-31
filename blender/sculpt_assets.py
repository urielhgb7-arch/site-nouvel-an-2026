"""@file sculpt_assets.py
@brief Sculpture procedurale de sapins enneiges, personnages hivernaux, cadeaux et chiffres 3D (2026->2027).
"""

import math
import random
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler
from materials_and_env import terrain_height, apply_box_uvs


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


def _add_spruce_bough(bm_bark, bm_foliage, bm_snow, origin, angle, length, width, droop, seed):
    """@brief Sculpt une vraie branche d'epicea nordique : rameau central boise, éventails d'aiguilles superposes et coussins de neige."""
    rng = random.Random(seed)
    dir_xy = Vector((math.cos(angle), math.sin(angle), 0.0))
    perp_xy = Vector((-math.sin(angle), math.cos(angle), 0.0))

    # 1. Rameau boise fin central qui ploie sous le poids de la neige
    spine_pts = []
    steps = 5
    for s in range(steps + 1):
        t = s / float(steps)
        z_c = origin.z - droop * (t ** 1.32) + (0.035 * length if s == steps else 0.0)
        pt = Vector((origin.x, origin.y, z_c)) + dir_xy * (length * t) + perp_xy * (math.sin(t * 3.1) * 0.03 * length)
        spine_pts.append(pt)

    for s in range(steps):
        p0, p1 = spine_pts[s], spine_pts[s + 1]
        r0 = max(0.012, 0.038 * (1.0 - s / float(steps)) * min(1.3, length * 0.5))
        r1 = max(0.008, r0 * 0.72)
        seg_v0 = [
            bm_bark.verts.new(p0 + perp_xy * (math.cos(a) * r0) + Vector((0.0, 0.0, math.sin(a) * r0)))
            for a in (0.0, 1.57, 3.14, 4.71)
        ]
        seg_v1 = [
            bm_bark.verts.new(p1 + perp_xy * (math.cos(a) * r1) + Vector((0.0, 0.0, math.sin(a) * r1)))
            for a in (0.0, 1.57, 3.14, 4.71)
        ]
        for k in range(4):
            kn = (k + 1) % 4
            bm_bark.faces.new((seg_v0[k], seg_v0[kn], seg_v1[kn], seg_v1[k]))

    def add_needle_cluster(anchor, c_dir, c_perp, c_len, c_w, c_droop, with_snow=True):
        """@brief Ajoute une grappe d'aiguilles d'epicea effilee a profil en V inverse + neige sur l'arete superieure."""
        n_seg = 4
        rings = []
        s_rings = []
        for i in range(n_seg + 1):
            u = i / float(n_seg)
            envelope = math.sin(max(0.08, (1.0 - u * 0.86)) * math.pi * 0.62) * (0.55 + 0.65 * math.sin(u * math.pi * 0.82 + 0.25))
            hw = c_w * envelope
            th = max(0.025, c_w * 0.26 * (1.0 - u * 0.55))
            ctr = anchor + c_dir * (c_len * u) + Vector((0.0, 0.0, -c_droop * (u ** 1.25)))
            # Profil en chevron (crete centrale haute + deux ailes d'aiguilles tombantes) -> silhouette tres realiste !
            rings.append([
                bm_foliage.verts.new(ctr + c_perp * hw + Vector((0.0, 0.0, -th * 0.95))),
                bm_foliage.verts.new(ctr + c_perp * (hw * 0.45) + Vector((0.0, 0.0, th * 0.35))),
                bm_foliage.verts.new(ctr + Vector((0.0, 0.0, th * 0.72))),
                bm_foliage.verts.new(ctr - c_perp * (hw * 0.45) + Vector((0.0, 0.0, th * 0.35))),
                bm_foliage.verts.new(ctr - c_perp * hw + Vector((0.0, 0.0, -th * 0.95))),
                bm_foliage.verts.new(ctr + Vector((0.0, 0.0, -th * 0.32))),
            ])
            if with_snow and 0 < i < n_seg and hw > 0.06:
                sw = hw * rng.uniform(0.46, 0.64)
                sh = th * 0.62
                s_rings.append([
                    bm_snow.verts.new(ctr + c_perp * sw + Vector((0.0, 0.0, th * 0.08))),
                    bm_snow.verts.new(ctr + Vector((0.0, 0.0, th * 0.72 + sh))),
                    bm_snow.verts.new(ctr - c_perp * sw + Vector((0.0, 0.0, th * 0.08))),
                    bm_snow.verts.new(ctr + Vector((0.0, 0.0, th * 0.25))),
                ])

        for i in range(n_seg):
            r0, r1 = rings[i], rings[i + 1]
            for k in range(6):
                kn = (k + 1) % 6
                bm_foliage.faces.new((r0[k], r0[kn], r1[kn], r1[k]))
        bm_foliage.faces.new(rings[0][::-1])
        bm_foliage.faces.new(rings[-1])

        if len(s_rings) >= 2:
            for i in range(len(s_rings) - 1):
                r0, r1 = s_rings[i], s_rings[i + 1]
                for k in range(4):
                    kn = (k + 1) % 4
                    bm_snow.faces.new((r0[k], r0[kn], r1[kn], r1[k]))
            bm_snow.faces.new(s_rings[0][::-1])
            bm_snow.faces.new(s_rings[-1])

    # Grappe principale le long du rameau
    add_needle_cluster(origin + dir_xy * (length * 0.12), dir_xy, perp_xy, length * 0.90, width * 0.75, droop * 0.92, with_snow=True)

    # Sous-rameaux secondaires en chevrons lateraux (cassent completement l'aspect cone lisse !)
    n_pairs = 3 if length > 1.15 else (2 if length > 0.65 else 1)
    for ip in range(n_pairs):
        u_anc = 0.24 + (ip / max(1, n_pairs)) * 0.52
        anc = spine_pts[min(steps, int(round(u_anc * steps)))]
        for side in (-1, 1):
            sa = angle + side * rng.uniform(0.46, 0.74)
            sd = Vector((math.cos(sa), math.sin(sa), 0.0))
            sp = Vector((-math.sin(sa), math.cos(sa), 0.0))
            sub_l = length * (0.56 - u_anc * 0.26) * rng.uniform(0.82, 1.14)
            add_needle_cluster(anc, sd, sp, sub_l, width * 0.54, droop * 0.44, with_snow=(ip < 2 and rng.random() > 0.22))


def create_pine_tree(name, location, scale_factor, mats, col, seed=1):
    """@brief Sculpt un grand epicea boreale realiste PBR (14 couronnes asymetriques, aiguilles sombres texturees et neige)."""
    rng = random.Random(seed)
    tx, ty = location
    tz = terrain_height(tx, ty) - 0.10
    parts = []
    height = 6.35 * scale_factor

    bm_t = bmesh.new()
    trunk_rings = []
    for s in range(9):
        t = s / 8.0
        z = t * height * 0.95
        bend_x = math.sin(t * math.pi) * rng.uniform(-0.12, 0.12) * scale_factor
        bend_y = math.sin(t * math.pi * 0.9) * rng.uniform(-0.10, 0.10) * scale_factor
        rad = (0.24 * (1.0 - t * 0.88) + (0.11 if s == 0 else 0.0)) * scale_factor
        ring = []
        for k in range(10):
            a = (math.pi * 2.0 * k) / 10.0
            r_j = rad * (1.0 + (0.18 * math.sin(a * 3.0) if s == 0 else 0.03 * math.cos(a * 4.0 + s)))
            ring.append(bm_t.verts.new((bend_x + math.cos(a) * r_j, bend_y + math.sin(a) * r_j, z)))
        trunk_rings.append(ring)
    for s in range(8):
        for k in range(10):
            kn = (k + 1) % 10
            bm_t.faces.new((trunk_rings[s][k], trunk_rings[s][kn], trunk_rings[s + 1][kn], trunk_rings[s + 1][k]))
    bm_t.faces.new(trunk_rings[-1])

    bm_f = bmesh.new()
    bm_s = bmesh.new()
    tiers = 14
    for tier in range(tiers):
        frac = tier / float(tiers - 1)
        z_tier = 0.55 + frac * (height * 0.93 - 0.55)
        profile = ((1.0 - frac * 0.90) ** 0.85) * (0.92 + 0.12 * math.sin(tier * 2.1))
        tier_len = (2.25 * profile + 0.16) * scale_factor
        tier_w = (0.50 * profile + 0.10) * scale_factor
        droop = (0.72 * profile + 0.08) * scale_factor
        count = 8 if tier < 4 else (7 if tier < 9 else (5 if tier < 12 else 4))
        offset_a = tier * 0.77 + rng.uniform(-0.22, 0.22)
        for b in range(count):
            if tier < 11 and rng.random() < 0.08:
                continue
            ang = offset_a + (math.pi * 2.0 * b) / count + rng.uniform(-0.18, 0.18)
            blen = tier_len * rng.uniform(0.82, 1.16)
            _add_spruce_bough(
                bm_t, bm_f, bm_s,
                Vector((0.0, 0.0, z_tier + rng.uniform(-0.04, 0.04) * scale_factor)),
                ang, blen, tier_w, droop,
                seed * 131 + tier * 19 + b,
            )

    # Fleche sommitale dense sans aucun espace vide avec la derniere couronne !
    for tip_z, tip_r in ((height * 0.89, 0.34), (height * 0.94, 0.22)):
        bmesh.ops.create_cone(
            bm_f, cap_ends=True, cap_tris=False, segments=7,
            radius1=tip_r * scale_factor, radius2=0.02 * scale_factor,
            depth=0.62 * scale_factor,
            matrix=Matrix.Translation((0.0, 0.0, tip_z)),
        )

    for bm_cur, mat_cur, lbl, uv_sc in (
        (bm_t, mats["bark"], "Trunk", 1.35),
        (bm_f, mats["pine_deep"] if seed % 2 == 0 else mats["pine_mid"], "Foliage", 1.85),
        (bm_s, mats["snow_cap"], "Snow", 0.75),
    ):
        bmesh.ops.remove_doubles(bm_cur, verts=bm_cur.verts, dist=0.004)
        bmesh.ops.recalc_face_normals(bm_cur, faces=bm_cur.faces)
        m = bpy.data.meshes.new(f"{name}_{lbl}Mesh")
        bm_cur.to_mesh(m)
        bm_cur.free()
        o = bpy.data.objects.new(f"{name}_{lbl}", m)
        o.data.materials.append(mat_cur)
        apply_box_uvs(o, uv_sc)
        _link_clean(o, col)
        parts.append(o)

    tree = _join_objects(parts, name, col)
    dec = tree.modifiers.new(name="DecimatePine", type="DECIMATE")
    dec.ratio = 0.42
    dec.delimit = {"MATERIAL"}
    bpy.context.view_layer.objects.active = tree
    bpy.ops.object.modifier_apply(modifier=dec.name)
    tree.data.validate(clean_customdata=False)
    tree.location = (tx, ty, tz)
    tree.rotation_euler = (rng.uniform(-0.02, 0.02), rng.uniform(-0.02, 0.02), rng.uniform(0.0, math.pi * 2.0))
    return tree


def _add_anatomical_tube(bm, points, radii_xy, segs=14):
    """@brief Extrude un membre anatomique continu (transport parallele sans torsion) a section elliptique (rx, ry)."""
    rings = []
    prev_x = None
    for i, pt in enumerate(points):
        tan = (points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]).normalized()
        if prev_x is None:
            up = Vector((0.0, 1.0, 0.0)) if abs(tan.z) > 0.92 else Vector((0.0, 0.0, 1.0))
            x_ax = up.cross(tan).normalized()
        else:
            x_ax = prev_x - tan * prev_x.dot(tan)
            x_ax = prev_x if x_ax.length < 1e-4 else x_ax.normalized()
        prev_x = x_ax
        y_ax = tan.cross(x_ax).normalized()
        rx, ry = radii_xy[i]
        ring = [
            bm.verts.new(pt + x_ax * (math.cos(2.0 * math.pi * k / segs) * rx) + y_ax * (math.sin(2.0 * math.pi * k / segs) * ry))
            for k in range(segs)
        ]
        rings.append(ring)
    for i in range(len(rings) - 1):
        for k in range(segs):
            kn = (k + 1) % segs
            bm.faces.new((rings[i][k], rings[i][kn], rings[i + 1][kn], rings[i + 1][k]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])


def _add_sculpted_hand(bm, wrist, forearm_dir, side, scale=1.0):
    """@brief Sculpt une vraie main humaine (paume, pouce ecarte et bloc de doigts legerement flechis)."""
    fwd = forearm_dir.normalized()
    up_ref = Vector((0.0, 1.0, 0.0)) if abs(fwd.z) > 0.9 else Vector((0.0, 0.0, 1.0))
    lat = fwd.cross(up_ref).normalized() * side
    nrm = lat.cross(fwd).normalized()
    palm_c = wrist + fwd * (0.048 * scale)
    rot = Matrix((lat, nrm, fwd)).transposed().to_4x4()
    bmesh.ops.create_icosphere(
        bm, subdivisions=2, radius=1.0,
        matrix=Matrix.Translation(palm_c) @ rot @ Matrix.Diagonal((0.038 * scale, 0.020 * scale, 0.052 * scale, 1.0)),
    )
    f_tip = wrist + fwd * (0.125 * scale) - nrm * (0.012 * scale)
    _add_anatomical_tube(bm, [palm_c + fwd * (0.02 * scale), f_tip], [(0.033 * scale, 0.017 * scale), (0.024 * scale, 0.012 * scale)], segs=10)
    t_base = wrist + fwd * (0.028 * scale) + lat * (0.026 * scale)
    t_tip = t_base + (fwd * 0.72 + lat * 0.55 - nrm * 0.15).normalized() * (0.055 * scale)
    _add_anatomical_tube(bm, [t_base, t_tip], [(0.015 * scale, 0.014 * scale), (0.010 * scale, 0.010 * scale)], segs=8)


def _build_human_head_bmesh(skin_bm, hair_bm, head_pitch=-0.16, has_beanie=False, scarf_bm=None):
    """@brief Construit un cou anatomique, une machoire/crane humain proportionne (7,5 tetes) et une coiffure ou bonnet."""
    _add_anatomical_tube(
        skin_bm,
        [Vector((0.0, -0.005, 1.42)), Vector((0.0, 0.0, 1.49)), Vector((0.0, 0.008, 1.55))],
        [(0.058, 0.054), (0.050, 0.048), (0.048, 0.046)],
        segs=12,
    )
    h_rot = Euler((head_pitch, 0.0, 0.0)).to_matrix().to_4x4()
    bmesh.ops.create_icosphere(
        skin_bm, subdivisions=3, radius=1.0,
        matrix=Matrix.Translation((0.0, -0.005, 1.635)) @ h_rot @ Matrix.Diagonal((0.092, 0.108, 0.118, 1.0)),
    )
    bmesh.ops.create_icosphere(
        skin_bm, subdivisions=2, radius=1.0,
        matrix=Matrix.Translation((0.0, 0.028, 1.565)) @ h_rot @ Matrix.Diagonal((0.068, 0.078, 0.062, 1.0)),
    )
    for eside in (-1, 1):
        bmesh.ops.create_icosphere(
            skin_bm, subdivisions=1, radius=1.0,
            matrix=Matrix.Translation((eside * 0.094, -0.004, 1.622)) @ Matrix.Diagonal((0.014, 0.022, 0.030, 1.0)),
        )
    if has_beanie and scarf_bm is not None:
        bmesh.ops.create_icosphere(
            scarf_bm, subdivisions=2, radius=1.0,
            matrix=Matrix.Translation((0.0, -0.018, 1.675)) @ h_rot @ Matrix.Diagonal((0.102, 0.116, 0.104, 1.0)),
        )
        bmesh.ops.create_icosphere(
            scarf_bm, subdivisions=2, radius=1.0,
            matrix=Matrix.Translation((0.0, -0.012, 1.635)) @ h_rot @ Matrix.Diagonal((0.108, 0.120, 0.038, 1.0)),
        )
    else:
        bmesh.ops.create_icosphere(
            hair_bm, subdivisions=3, radius=1.0,
            matrix=Matrix.Translation((0.0, -0.018, 1.658)) @ h_rot @ Matrix.Diagonal((0.099, 0.116, 0.112, 1.0)),
        )
        bmesh.ops.create_icosphere(
            hair_bm, subdivisions=2, radius=1.0,
            matrix=Matrix.Translation((0.0, -0.056, 1.575)) @ h_rot @ Matrix.Diagonal((0.082, 0.072, 0.068, 1.0)),
        )


def _build_human_lower_body(bm_boots, bm_legs, stance_spread=0.105):
    """@brief Sculpt des bottes fines, chevilles, mollets, genoux, cuisses et bassin humain realiste."""
    bmesh.ops.create_icosphere(
        bm_legs, subdivisions=2, radius=1.0,
        matrix=Matrix.Translation((0.0, -0.006, 0.90)) @ Matrix.Diagonal((0.156, 0.106, 0.095, 1.0)),
    )
    for side in (-1, 1):
        hx = side * stance_spread
        fx = side * (stance_spread + 0.018)
        fy = 0.025 if side > 0 else -0.015
        leg_pts = [
            Vector((fx, fy, 0.09)),
            Vector((fx * 0.98, fy * 0.8, 0.20)),
            Vector((fx * 0.96, fy * 0.5 - 0.012, 0.34)),
            Vector((hx * 1.03, 0.018, 0.50)),
            Vector((hx * 1.01, 0.006, 0.71)),
            Vector((hx * 0.92, -0.004, 0.89)),
        ]
        leg_r = [(0.048, 0.052), (0.046, 0.048), (0.062, 0.066), (0.056, 0.058), (0.078, 0.084), (0.086, 0.092)]
        _add_anatomical_tube(bm_legs, leg_pts, leg_r, segs=14)
        bmesh.ops.create_icosphere(
            bm_boots, subdivisions=2, radius=1.0,
            matrix=Matrix.Translation((fx, fy + 0.045, 0.052)) @ Matrix.Diagonal((0.056, 0.118, 0.052, 1.0)),
        )
        _add_anatomical_tube(
            bm_boots, [Vector((fx, fy, 0.04)), Vector((fx, fy * 0.9, 0.15))], [(0.054, 0.058), (0.052, 0.055)], segs=12
        )


def _build_tailored_jacket(bm_coat, jacket_len=0.82):
    """@brief Sculpt une veste/parka humaine cintree (hanches, taille, cage thoracique, epaules deltoides et capuche/col)."""
    profile = [
        (jacket_len, 0.168, 0.116, 0.0),
        (0.95, 0.156, 0.108, 0.0),
        (1.07, 0.148, 0.102, 0.004),
        (1.22, 0.178, 0.116, 0.008),
        (1.36, 0.212, 0.114, 0.002),
        (1.43, 0.132, 0.096, -0.004),
        (1.47, 0.088, 0.082, -0.006),
    ]
    rings = []
    segs = 18
    for z, rx, ry, y_off in profile:
        ring = []
        for k in range(segs):
            a = (2.0 * math.pi * k) / segs
            back_curve = -0.012 * math.sin(a) if math.sin(a) < 0 and 1.05 < z < 1.38 else 0.0
            fold = 1.0 + 0.022 * math.cos(a * 4.0)
            ring.append(bm_coat.verts.new((math.cos(a) * rx * fold, y_off + math.sin(a) * ry * fold + back_curve, z)))
        rings.append(ring)
    for i in range(len(rings) - 1):
        for k in range(segs):
            kn = (k + 1) % segs
            bm_coat.faces.new((rings[i][k], rings[i][kn], rings[i + 1][kn], rings[i + 1][k]))
    bm_coat.faces.new(rings[0][::-1])
    bm_coat.faces.new(rings[-1])
    bmesh.ops.create_icosphere(
        bm_coat, subdivisions=2, radius=1.0,
        matrix=Matrix.Translation((0.0, -0.055, 1.435)) @ Euler((0.35, 0.0, 0.0)).to_matrix().to_4x4()
        @ Matrix.Diagonal((0.125, 0.095, 0.058, 1.0)),
    )


def create_character(name, location, yaw, pose, coat_mat, scarf_mat, skin_mat,
                     scale_factor, mats, col, has_beanie=True):
    """@brief Sculpt un personnage humain realiste (anatomie 7,5 tetes, jambes fines, veste ajustee, mains et coiffure)."""
    parts = []

    def make_obj(bm, mat, label):
        """@brief Convertit un BMesh en objet personnage lisse."""
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        mesh = bpy.data.meshes.new(f"{name}_{label}_Mesh")
        bm.to_mesh(mesh)
        bm.free()
        obj = bpy.data.objects.new(f"{name}_{label}", mesh)
        obj.data.materials.append(mat)
        _link_clean(obj, col)
        parts.append(obj)
        return obj

    bm_boots, bm_legs = bmesh.new(), bmesh.new()
    _build_human_lower_body(bm_boots, bm_legs, stance_spread=0.102)
    make_obj(bm_boots, mats["boots"], "Boots")
    make_obj(bm_legs, mats["pants"], "Legs")

    bm_coat = bmesh.new()
    _build_tailored_jacket(bm_coat, jacket_len=0.78 if pose in ("watch_calm", "hold_lantern") else 0.83)
    poses = {
        "cheer_both": (
            Vector((-0.205, 0.0, 1.35)), Vector((-0.31, 0.10, 1.56)), Vector((-0.27, 0.16, 1.82)),
            Vector((0.205, 0.0, 1.35)), Vector((0.31, 0.09, 1.57)), Vector((0.26, 0.17, 1.84)),
        ),
        "point_sky": (
            Vector((-0.205, 0.0, 1.35)), Vector((-0.24, -0.01, 1.11)), Vector((-0.21, 0.05, 0.88)),
            Vector((0.205, 0.0, 1.35)), Vector((0.28, 0.16, 1.55)), Vector((0.22, 0.30, 1.83)),
        ),
        "hold_lantern": (
            Vector((-0.205, 0.0, 1.35)), Vector((-0.24, 0.01, 1.10)), Vector((-0.20, 0.06, 0.88)),
            Vector((0.205, 0.0, 1.35)), Vector((0.26, 0.16, 1.14)), Vector((0.20, 0.34, 1.24)),
        ),
        "wave_high": (
            Vector((-0.205, 0.0, 1.35)), Vector((-0.30, 0.12, 1.56)), Vector((-0.36, 0.15, 1.80)),
            Vector((0.205, 0.0, 1.35)), Vector((0.24, 0.0, 1.10)), Vector((0.21, 0.05, 0.87)),
        ),
        "watch_calm": (
            Vector((-0.205, 0.0, 1.35)), Vector((-0.245, -0.01, 1.10)), Vector((-0.215, 0.04, 0.86)),
            Vector((0.205, 0.0, 1.35)), Vector((0.245, -0.01, 1.10)), Vector((0.215, 0.04, 0.86)),
        ),
    }
    ls, le, lh, rs, re, rh = poses.get(pose, poses["watch_calm"])
    arm_r = [(0.064, 0.060), (0.054, 0.051), (0.048, 0.046), (0.039, 0.036)]
    _add_anatomical_tube(bm_coat, [ls, ls.lerp(le, 0.55), le, lh], arm_r, segs=12)
    _add_anatomical_tube(bm_coat, [rs, rs.lerp(re, 0.55), re, rh], arm_r, segs=12)
    make_obj(bm_coat, coat_mat, "Coat")

    bm_skin, bm_hair, bm_scarf = bmesh.new(), bmesh.new(), bmesh.new()
    _add_sculpted_hand(bm_skin, lh, lh - le, -1.0)
    _add_sculpted_hand(bm_skin, rh, rh - re, 1.0)
    _build_human_head_bmesh(bm_skin, bm_hair, head_pitch=-0.18, has_beanie=has_beanie, scarf_bm=bm_scarf)
    make_obj(bm_skin, skin_mat, "Skin")
    if len(bm_hair.verts) > 0:
        make_obj(bm_hair, mats["hair_dark"], "Hair")
    else:
        bm_hair.free()

    bmesh.ops.create_icosphere(
        bm_scarf, subdivisions=2, radius=1.0,
        matrix=Matrix.Translation((0.0, 0.0, 1.445)) @ Matrix.Diagonal((0.132, 0.118, 0.046, 1.0)),
    )
    make_obj(bm_scarf, scarf_mat, "ScarfHat")

    if pose == "hold_lantern":
        bm_lf, bm_lg = bmesh.new(), bmesh.new()
        lpos = rh + Vector((0.0, 0.03, -0.14))
        _add_anatomical_tube(bm_lf, [rh, lpos + Vector((0.0, 0.0, 0.08))], [(0.010, 0.010), (0.010, 0.010)], 6)
        bmesh.ops.create_icosphere(bm_lg, subdivisions=2, radius=0.058, matrix=Matrix.Translation(lpos))
        make_obj(bm_lf, mats["metal_dark"], "LanternFrame")
        make_obj(bm_lg, mats["garland_gold"], "LanternGlow")

    char_obj = _join_objects(parts, name, col)
    tx, ty = location
    char_obj.scale = (scale_factor, scale_factor, scale_factor)
    bpy.ops.object.transform_apply(scale=True)
    char_obj.location = (tx, ty, terrain_height(tx, ty) - 0.01)
    char_obj.rotation_euler = (0.0, 0.0, yaw)
    return char_obj


def create_human_observer_glb(mats, col, glb_filepath):
    """@brief Sculpt et exporte l'observateur humain haute fidelite (Observer_Body + Observer_Head) pour le Pont Bifrost."""
    obs_jacket = mats.get("obs_jacket") or mats["coat_slate"]
    body_parts = []
    head_parts = []

    def to_part(bm, mat, pname, target_list):
        """@brief Convertit un BMesh en sous-objet lisse Catmull-Clark pour l'observateur."""
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        m = bpy.data.meshes.new(f"{pname}_Mesh")
        bm.to_mesh(m)
        bm.free()
        o = bpy.data.objects.new(pname, m)
        o.data.materials.append(mat)
        _link_clean(o, col)
        sub = o.modifiers.new(name="Subsurf", type="SUBSURF")
        sub.levels = 1
        sub.render_levels = 1
        bpy.ops.object.select_all(action="DESELECT")
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.modifier_apply(modifier=sub.name)
        target_list.append(o)

    bm_b, bm_l, bm_c, bm_hands = bmesh.new(), bmesh.new(), bmesh.new(), bmesh.new()
    _build_human_lower_body(bm_b, bm_l, stance_spread=0.108)
    _build_tailored_jacket(bm_c, jacket_len=0.85)
    ls, le, lh = Vector((-0.208, 0.0, 1.355)), Vector((-0.252, -0.012, 1.11)), Vector((-0.238, 0.024, 0.865))
    rs, re, rh = Vector((0.208, 0.0, 1.355)), Vector((0.252, -0.012, 1.11)), Vector((0.238, 0.024, 0.865))
    arm_r = [(0.062, 0.058), (0.052, 0.049), (0.045, 0.043), (0.036, 0.033)]
    _add_anatomical_tube(bm_c, [ls, ls.lerp(le, 0.52), le, lh], arm_r, segs=14)
    _add_anatomical_tube(bm_c, [rs, rs.lerp(re, 0.52), re, rh], arm_r, segs=14)
    _add_sculpted_hand(bm_hands, lh, lh - le, -1.0, scale=0.95)
    _add_sculpted_hand(bm_hands, rh, rh - re, 1.0, scale=0.95)

    to_part(bm_b, mats["boots"], "Obs_Boots", body_parts)
    to_part(bm_l, mats["pants"], "Obs_Legs", body_parts)
    to_part(bm_c, obs_jacket, "Obs_Jacket", body_parts)
    to_part(bm_hands, mats["skin_light"], "Obs_Hands", body_parts)
    body_obj = _join_objects(body_parts, "Observer_Body", col)

    bm_sk, bm_hr = bmesh.new(), bmesh.new()
    _build_human_head_bmesh(bm_sk, bm_hr, head_pitch=-0.04, has_beanie=False)
    to_part(bm_sk, mats["skin_light"], "Obs_HeadSkin", head_parts)
    to_part(bm_hr, mats["hair_dark"], "Obs_Hair", head_parts)
    head_obj = _join_objects(head_parts, "Observer_Head", col)

    for v in head_obj.data.vertices:
        v.co.z -= 1.46
    head_obj.location = (0.0, 0.0, 1.46)
    head_obj.parent = body_obj

    bpy.ops.object.select_all(action="DESELECT")
    body_obj.select_set(True)
    head_obj.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=glb_filepath,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_normals=True,
        export_materials="EXPORT",
    )
    return body_obj, head_obj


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
