"""@brief Genere un epicea d'hiver realiste (Picea abies) en vraie 3D fidele a la planche Nano Banana v33 (tronc fissure + branches tombantes + aiguilles 3D pendantes + coussins de neige sculptes sur le dessus) et exporte public/assets/realistic-spruce.glb."""
import math
import os
import random
import bpy
import bmesh
from mathutils import Vector, Matrix


def add_tapered_tube(bm, points, radii, sides=8):
    """@brief Extrude un tube organique conique le long d'une courbe 3D."""
    rings = []
    n = len(points)
    for i, (pt, rad) in enumerate(zip(points, radii)):
        if i == 0:
            tan = (points[1] - points[0]).normalized()
        elif i == n - 1:
            tan = (points[-1] - points[-2]).normalized()
        else:
            tan = (points[i + 1] - points[i - 1]).normalized()
        up = Vector((0, 0, 1)) if abs(tan.z) < 0.92 else Vector((1, 0, 0))
        binorm = tan.cross(up).normalized()
        norm = binorm.cross(tan).normalized()
        ring = []
        for s in range(sides):
            ang = (s / sides) * math.tau
            offset = (binorm * math.cos(ang) + norm * math.sin(ang)) * rad
            ring.append(bm.verts.new(pt + offset))
        rings.append(ring)

    for i in range(n - 1):
        r0, r1 = rings[i], rings[i + 1]
        for s in range(sides):
            sn = (s + 1) % sides
            bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))
    bm.faces.new(rings[-1])


def add_drooping_needle_cluster(bm, base, forward, right, up, length, width, droop, rng):
    """@brief Ajoute un rameau d'epicea 3D en ailettes pliees en V qui pendent naturellement sous la branche."""
    tip = base + forward * length - up * droop
    mid = base + forward * (length * 0.52) - up * (droop * 0.42)
    fold = 0.08 * width

    # Ailette centrale en V (3D volumetrique sous tous les angles)
    v0 = bm.verts.new(base - right * (width * 0.22))
    v1 = bm.verts.new(base + right * (width * 0.22))
    v2 = bm.verts.new(mid - right * (width * 0.62) - up * (fold * 1.4))
    v3 = bm.verts.new(mid + up * fold)
    v4 = bm.verts.new(mid + right * (width * 0.62) - up * (fold * 1.4))
    v5 = bm.verts.new(tip - up * (fold * 0.8))
    bm.faces.new((v0, v2, v3))
    bm.faces.new((v0, v3, v1))
    bm.faces.new((v1, v3, v4))
    bm.faces.new((v2, v5, v3))
    bm.faces.new((v3, v5, v4))

    # Petites pousses secondaires pendantes (aspect plumeux fidele a la planche v33)
    for side in (-1.0, 1.0):
        s_len = length * (0.48 + rng.random() * 0.22)
        s_dir = (forward * 0.62 + right * (side * 0.68) - up * 0.52).normalized()
        s_root = base + forward * (length * (0.28 + rng.random() * 0.28)) + right * (side * width * 0.22)
        s_tip = s_root + s_dir * s_len
        s_mid = (s_root + s_tip) * 0.5 + right * (side * width * 0.08)
        s_lat = s_dir.cross(up).normalized()
        sw = width * 0.26
        a = bm.verts.new(s_root)
        b = bm.verts.new(s_mid - s_lat * sw)
        c = bm.verts.new(s_mid + s_lat * sw)
        d = bm.verts.new(s_tip - up * (sw * 0.35))
        bm.faces.new((a, b, d))
        bm.faces.new((a, d, c))


def add_snow_pillow(bm, p0, p1, right, up, width, height):
    """@brief Ajoute un coussin de neige 3D bombe pose sur le dessus d'une branche d'epicea."""
    seg_w = width * 0.52
    seg_h = height
    # 5 sommets base + 2 cretes bombees = coussin doux organique
    pts = [
        p0 - right * (seg_w * 0.85),
        p0 + right * (seg_w * 0.85),
        p1 + right * (seg_w * 0.58),
        p1 - right * (seg_w * 0.58),
        p0 + up * seg_h,
        p1 + up * (seg_h * 0.72),
    ]
    vs = [bm.verts.new(p) for p in pts]
    bm.faces.new((vs[0], vs[1], vs[4]))
    bm.faces.new((vs[1], vs[2], vs[5], vs[4]))
    bm.faces.new((vs[2], vs[3], vs[5]))
    bm.faces.new((vs[3], vs[0], vs[4], vs[5]))


def make_pbr_mat(name, color, roughness, metalness=0.0):
    """@brief Cree un materiau Principled BSDF propre et ultra-mat."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (*color, 1.0)
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metalness
    return mat


def build_mesh_obj(name, bm, mat, smooth=True):
    """@brief Convertit un BMesh en objet Blender pret pour export GLB."""
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    bpy.context.collection.objects.link(obj)
    if smooth:
        for p in mesh.polygons:
            p.use_smooth = True
    return obj


def main():
    """@brief Point d'entree Blender generant public/assets/realistic-spruce.glb."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    rng = random.Random(202733)

    bm_bark = bmesh.new()
    bm_needles = bmesh.new()
    bm_snow = bmesh.new()

    tree_h = 8.4
    trunk_pts = []
    trunk_rad = []
    steps = 12
    for i in range(steps):
        u = i / (steps - 1)
        sway_x = math.sin(u * 4.2 + 0.3) * 0.08 * u
        sway_y = math.cos(u * 3.1 - 0.4) * 0.06 * u
        z = u * tree_h
        # Empattement racinaire naturel a la base (z=0), puis fût elance
        flare = 0.085 * ((1.0 - min(1.0, u * 6.5)) ** 2)
        r = 0.025 + 0.215 * ((1.0 - u) ** 0.88) + flare
        trunk_pts.append(Vector((sway_x, sway_y, z)))
        trunk_rad.append(r)
    add_tapered_tube(bm_bark, trunk_pts, trunk_rad, sides=10)

    # 5 chicots de branches mortes a la base (detail cle de la planche Nano Banana !)
    for k in range(5):
        u = 0.08 + k * 0.026 + rng.uniform(-0.006, 0.006)
        ang = k * 2.15 + rng.uniform(-0.4, 0.4)
        base = Vector((0, 0, u * tree_h))
        d = Vector((math.cos(ang), math.sin(ang), rng.uniform(-0.28, -0.05))).normalized()
        s_len = rng.uniform(0.32, 0.68)
        mid = base + d * (s_len * 0.55) + Vector((0, 0, -0.05))
        tip = base + d * s_len + Vector((0, 0, rng.uniform(-0.14, 0.06)))
        add_tapered_tube(bm_bark, [base, mid, tip], [0.036, 0.020, 0.007], sides=5)

    # 13 verticilles asymetriques de branches arquees et tombantes avec aiguilles 3D + coussins de neige
    whorls = 13
    world_up = Vector((0, 0, 1))
    for w in range(whorls):
        u = 0.16 + (w / (whorls - 1)) * 0.80
        z = u * tree_h
        # Profil elance naturel de l'epicea alpin (Picea abies) avec asymetrie organique
        max_len = (2.15 * ((1.0 - u) ** 0.72) + 0.34)
        count = max(4, int(round(7.5 - u * 3.8)))
        phase = w * 2.39996 + rng.uniform(-0.2, 0.2)
        for b in range(count):
            az = phase + (b / count) * math.tau + rng.uniform(-0.24, 0.24)
            blen = max_len * rng.uniform(0.76, 1.18)
            fwd = Vector((math.cos(az), math.sin(az), 0.0))
            right = Vector((-math.sin(az), math.cos(az), 0.0))
            b_start = Vector((math.sin(u * 4.2 + 0.3) * 0.08 * u, math.cos(u * 3.1 - 0.4) * 0.06 * u, z))
            # Arc descendant naturel sous le poids de la neige
            droop_amt = (0.34 + 0.52 * (1.0 - u)) * (blen / 1.8)
            p1 = b_start + fwd * (blen * 0.42) - world_up * (droop_amt * 0.32)
            p2 = b_start + fwd * (blen * 0.78) - world_up * (droop_amt * 0.78)
            p3 = b_start + fwd * blen - world_up * (droop_amt * 0.92 - 0.08 * u)
            r0 = 0.036 * (1.0 - u * 0.6) + 0.012
            add_tapered_tube(bm_bark, [b_start, p1, p2, p3], [r0, r0 * 0.72, r0 * 0.45, 0.008], sides=5)

            # Rameaux d'aiguilles 3D denses pendant tout le long de la branche
            seg_pts = [b_start + (p1 - b_start) * 0.5, p1, p2, p3]
            for si in range(len(seg_pts) - 1):
                a_pt, b_pt = seg_pts[si], seg_pts[si + 1]
                mid_pt = (a_pt + b_pt) * 0.5
                f_len = (0.58 - u * 0.22) * (1.0 - si * 0.16) * rng.uniform(0.88, 1.18)
                f_w = (0.48 - u * 0.18) * (1.0 - si * 0.14)
                add_drooping_needle_cluster(bm_needles, a_pt, fwd, right, world_up, f_len, f_w, f_len * 0.42, rng)
                # Rameaux lateraux inclines pour un houppier riche sans vide plat
                for side in (-1.0, 1.0):
                    lat_dir = (fwd * 0.58 + right * (side * 0.80)).normalized()
                    lat_r = Vector((-lat_dir.y, lat_dir.x, 0.0))
                    add_drooping_needle_cluster(bm_needles, mid_pt, lat_dir, lat_r, world_up, f_len * 0.78, f_w * 0.76, f_len * 0.36, rng)
                # Coussin de neige poudreuse pose sur le dessus de chaque troncon
                sw = f_w * 0.74
                sh = (0.14 - u * 0.05) * (1.0 - si * 0.12) * rng.uniform(0.82, 1.25)
                add_snow_pillow(bm_snow, a_pt + world_up * 0.025, b_pt + world_up * 0.015, right, world_up, sw, sh)

    # Fleche sommitale dense garnie d'aiguilles et d'un chapeau de neige
    apex = trunk_pts[-1]
    for k in range(5):
        az = k * (math.tau / 5.0)
        fd = Vector((math.cos(az), math.sin(az), 0.35)).normalized()
        rd = Vector((-math.sin(az), math.cos(az), 0.0))
        add_drooping_needle_cluster(bm_needles, apex - world_up * 0.38, fd, rd, world_up, 0.48, 0.30, 0.12, rng)
    add_snow_pillow(bm_snow, apex - world_up * 0.18, apex + world_up * 0.18, Vector((1, 0, 0)), world_up, 0.16, 0.12)

    bark_mat = make_pbr_mat("Spruce_Bark_Mat", (0.15, 0.11, 0.08), roughness=0.96)
    needles_mat = make_pbr_mat("Spruce_Needles_Mat", (0.045, 0.115, 0.068), roughness=0.92)
    snow_mat = make_pbr_mat("Spruce_Snow_Mat", (0.86, 0.90, 0.95), roughness=0.86)

    obj_bark = build_mesh_obj("Spruce_Bark", bm_bark, bark_mat)
    obj_needles = build_mesh_obj("Spruce_Needles", bm_needles, needles_mat)
    obj_snow = build_mesh_obj("Spruce_Snow", bm_snow, snow_mat)

    out_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "public", "assets", "realistic-spruce.glb"))
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    for o in (obj_bark, obj_needles, obj_snow):
        o.select_set(True)
    bpy.context.view_layer.objects.active = obj_bark

    total_tris = sum(len(o.data.polygons) for o in (obj_bark, obj_needles, obj_snow))
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        use_selection=True,
        export_format='GLB',
        export_yup=True,
    )
    print(f"EXPORTED {out_path} ({os.path.getsize(out_path)} bytes, ~{total_tris} polys)")


if __name__ == "__main__":
    main()
