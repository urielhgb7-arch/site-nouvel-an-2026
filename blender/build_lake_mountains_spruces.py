"""@file build_lake_mountains_spruces.py
@brief Sculpte sous Blender 5.3 d'apres les concept arts Nano Banana et la video Endgame :
       1) public/assets/infinity-stones.glb : les 6 Pierres d'Infini brutes organiques (pepites cristallines irregulieres),
       2) public/assets/nordic-spruce-hq.glb : epicea boreal dense a 13 couronnes asymetriques (fidele au concept art sapin),
       3) public/assets/alpine-mountains.glb : chaine de montagnes alpines rocheuses & cretes enneigees de l'autre cote du lac,
       4) blender/renders/lantern-closeup.png : rendu studio gros plan de la lanterne 3D et d'une lanterne celeste flottante.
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
RENDERS_DIR = os.path.join(SCRIPT_DIR, "renders")


def _mk_mat(name, rgba, rough=0.5, metal=0.0, emit_rgba=None, emit_str=0.0):
    """@brief Cree un materiau Principled BSDF."""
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
    """@brief Reinitialise la scene Blender."""
    bpy.ops.wm.read_factory_settings(use_empty=True)


def build_raw_infinity_stones():
    """@brief Sculpte 6 diamants simples et nets (table octogonale, couronne facettee, ceinture vive et pavillon en pointe)."""
    _clear()
    specs = [
        ("Stone_Space", (-0.75, 0, 0), (0.16, 0.62, 1.0, 1.0)),
        ("Stone_Mind", (-0.45, 0, 0), (1.0, 0.80, 0.16, 1.0)),
        ("Stone_Reality", (-0.15, 0, 0), (1.0, 0.16, 0.28, 1.0)),
        ("Stone_Power", (0.15, 0, 0), (0.68, 0.28, 1.0, 1.0)),
        ("Stone_Time", (0.45, 0, 0), (0.10, 0.94, 0.45, 1.0)),
        ("Stone_Soul", (0.75, 0, 0), (1.0, 0.48, 0.12, 1.0)),
    ]
    objs = []
    sides = 8
    for name, loc, rgba in specs:
        bm = bmesh.new()
        r_table = 0.052
        r_upper = 0.088
        r_girdle = 0.096
        z_top = 0.115
        z_up = 0.045
        z_gir = 0.010
        z_tip = -0.135

        ring_top = [bm.verts.new((math.cos(i * 2 * math.pi / sides) * r_table, math.sin(i * 2 * math.pi / sides) * r_table, z_top)) for i in range(sides)]
        ring_up = [bm.verts.new((math.cos((i + 0.5) * 2 * math.pi / sides) * r_upper, math.sin((i + 0.5) * 2 * math.pi / sides) * r_upper, z_up)) for i in range(sides)]
        ring_gir = [bm.verts.new((math.cos(i * 2 * math.pi / sides) * r_girdle, math.sin(i * 2 * math.pi / sides) * r_girdle, z_gir)) for i in range(sides)]
        v_tip = bm.verts.new((0.0, 0.0, z_tip))

        bm.faces.new(ring_top)
        for i in range(sides):
            inext = (i + 1) % sides
            bm.faces.new((ring_top[i], ring_up[i], ring_top[inext]))
            bm.faces.new((ring_top[inext], ring_up[i], ring_gir[inext]))
            bm.faces.new((ring_top[i], ring_gir[i], ring_up[i]))
            bm.faces.new((ring_gir[i], v_tip, ring_gir[inext]))

        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        mesh = bpy.data.meshes.new(name + "_Mesh")
        bm.to_mesh(mesh)
        bm.free()
        for poly in mesh.polygons:
            poly.use_smooth = False
        obj = bpy.data.objects.new(name, mesh)
        obj.location = Vector(loc)
        mat = _mk_mat(name + "_Mat", rgba, rough=0.06, metal=0.14, emit_rgba=rgba, emit_str=2.8)
        obj.data.materials.append(mat)
        bpy.context.scene.collection.objects.link(obj)
        objs.append(obj)

    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    out = os.path.join(PUBLIC_ASSETS, "infinity-stones.glb")
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", use_selection=True, export_yup=True, export_normals=True, export_materials="EXPORT")
    print(f"EXPORTED_DIAMOND_STONES={out} SIZE={os.path.getsize(out)}")


def build_concept_spruce():
    """@brief Sculpte un epicea boreal a 13 couronnes denses et asymetriques fidele au concept art Nano Banana."""
    _clear()
    rng = random.Random(202701)
    mat_bark = _mk_mat("Spruce_Bark_V2", (0.13, 0.085, 0.055, 1.0), rough=0.94)
    mat_fol = _mk_mat("Spruce_Needles_V2", (0.032, 0.115, 0.072, 1.0), rough=0.76)
    mat_snow = _mk_mat("Spruce_Snow_V2", (0.84, 0.90, 0.98, 1.0), rough=0.58)

    bpy.ops.mesh.primitive_cone_add(vertices=10, radius1=0.26, radius2=0.025, depth=7.4, location=(0, 0, 3.7))
    trunk = bpy.context.active_object
    trunk.name = "Spruce_Trunk"
    trunk.data.materials.append(mat_bark)

    bm_fol = bmesh.new()
    bm_snow = bmesh.new()

    n_tiers = 13
    for t_idx in range(n_tiers):
        u = t_idx / float(n_tiers - 1)
        z_base = 0.85 + u * 6.05
        # Silhouette conique elancee avec branches basses amples et cime tres fine (exactement comme le concept art !)
        max_r = (2.45 * ((1.0 - u) ** 0.86) + 0.16) * rng.uniform(0.92, 1.08)
        b_count = max(5, int(round(13 - u * 7)))
        b_scale = 1.0 - u * 0.62
        phase = rng.random() * math.pi * 2.0

        for b in range(b_count):
            ang = phase + (b / float(b_count)) * math.pi * 2.0 + rng.uniform(-0.22, 0.22)
            blen = max_r * rng.uniform(0.78, 1.16)
            droop = (0.42 * b_scale + 0.08) * rng.uniform(0.85, 1.2)

            # Rameau central + 5 sous-frondes plumeuses en chevrons (donne le grain d'aiguilles denses !)
            fronds = [
                (0.0, 1.0, 0.30 * b_scale, True),
                (-0.34, 0.78, 0.22 * b_scale, True),
                (0.34, 0.78, 0.22 * b_scale, True),
                (-0.62, 0.54, 0.17 * b_scale, False),
                (0.62, 0.54, 0.17 * b_scale, False),
            ]
            for f_off, l_mul, w_sub, has_snow in fronds:
                fa = ang + f_off * 0.55
                dx, dy = math.cos(fa), math.sin(fa)
                px, py = -dy, dx
                fl = blen * l_mul
                anc_r = 0.10 + (0.22 * blen if abs(f_off) > 0.4 else 0.06)
                ax, ay = math.cos(ang) * anc_r, math.sin(ang) * anc_r
                az = z_base - (0.08 if abs(f_off) > 0.4 else 0.0)
                zt = az - droop * l_mul

                v0 = bm_fol.verts.new((ax, ay, az + 0.13 * b_scale))
                v1 = bm_fol.verts.new((ax + dx * fl * 0.52 + px * w_sub, ay + dy * fl * 0.52 + py * w_sub, az - droop * 0.38))
                v2 = bm_fol.verts.new((ax + dx * fl, ay + dy * fl, zt))
                v3 = bm_fol.verts.new((ax + dx * fl * 0.52 - px * w_sub, ay + dy * fl * 0.52 - py * w_sub, az - droop * 0.38))
                vb = bm_fol.verts.new((ax + dx * fl * 0.46, ay + dy * fl * 0.46, zt - 0.14 * b_scale))
                bm_fol.faces.new((v0, v1, v2, v3))
                bm_fol.faces.new((v1, vb, v2))
                bm_fol.faces.new((v2, vb, v3))
                bm_fol.faces.new((v3, vb, v0))
                bm_fol.faces.new((v0, vb, v1))

                if has_snow and rng.random() > 0.14:
                    so = 0.055 * b_scale + 0.015
                    ws = w_sub * 0.74
                    s0 = bm_snow.verts.new((ax + dx * 0.12, ay + dy * 0.12, az + 0.13 * b_scale + so))
                    s1 = bm_snow.verts.new((ax + dx * fl * 0.54 + px * ws, ay + dy * fl * 0.54 + py * ws, az - droop * 0.36 + so))
                    s2 = bm_snow.verts.new((ax + dx * fl * 0.93, ay + dy * fl * 0.93, zt + so * 0.7))
                    s3 = bm_snow.verts.new((ax + dx * fl * 0.54 - px * ws, ay + dy * fl * 0.54 - py * ws, az - droop * 0.36 + so))
                    bm_snow.faces.new((s0, s1, s2, s3))

    bmesh.ops.create_cone(bm_fol, cap_ends=True, segments=6, radius1=0.18, radius2=0.01, depth=0.95, matrix=Matrix.Translation((0, 0, 7.25)))
    bmesh.ops.recalc_face_normals(bm_fol, faces=bm_fol.faces)
    bmesh.ops.recalc_face_normals(bm_snow, faces=bm_snow.faces)

    fol_m = bpy.data.meshes.new("Spruce_Foliage_V2")
    bm_fol.to_mesh(fol_m)
    bm_fol.free()
    fol_o = bpy.data.objects.new("Spruce_Foliage", fol_m)
    fol_o.data.materials.append(mat_fol)
    bpy.context.scene.collection.objects.link(fol_o)

    sn_m = bpy.data.meshes.new("Spruce_Snow_V2")
    bm_snow.to_mesh(sn_m)
    bm_snow.free()
    sn_o = bpy.data.objects.new("Spruce_Snow", sn_m)
    sn_o.data.materials.append(mat_snow)
    bpy.context.scene.collection.objects.link(sn_o)

    bpy.ops.object.select_all(action="DESELECT")
    for o in (trunk, fol_o, sn_o):
        o.select_set(True)
    out = os.path.join(PUBLIC_ASSETS, "nordic-spruce-hq.glb")
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", use_selection=True, export_yup=True, export_normals=True, export_materials="EXPORT")
    print(f"EXPORTED_CONCEPT_SPRUCE={out} SIZE={os.path.getsize(out)}")


def build_alpine_mountains():
    """@brief Sculpte une chaine de montagnes alpines enneigees pour l'autre rive du lac."""
    _clear()
    mat_rock = _mk_mat("Alpine_Slate_Rock", (0.06, 0.085, 0.14, 1.0), rough=0.88)
    mat_snow = _mk_mat("Alpine_Peak_Snow", (0.78, 0.86, 0.98, 1.0), rough=0.54)

    bm_rock = bmesh.new()
    bm_snow = bmesh.new()
    nx, ny = 64, 18
    width_x, depth_y = 110.0, 26.0
    grid = []
    peaks = [(-38.0, 14.5, 13.0), (-19.0, 19.2, 11.5), (-3.0, 15.8, 10.0), (14.5, 21.5, 13.5), (34.0, 16.4, 12.0)]

    for iy in range(ny + 1):
        vy = (iy / float(ny)) * depth_y
        env_y = math.sin((iy / float(ny)) * math.pi) ** 0.75
        row = []
        for ix in range(nx + 1):
            vx = -width_x * 0.5 + (ix / float(nx)) * width_x
            h = 0.0
            for px, ph, pw in peaks:
                d = abs(vx - px)
                h += ph * math.exp(-((d / pw) ** 1.65))
            ridge = 1.6 * math.sin(vx * 0.35 + vy * 0.22) * math.cos(vx * 0.18 - vy * 0.31)
            jag = 0.85 * abs(math.sin(vx * 0.75 + vy * 0.5))
            z = max(0.0, (h + ridge + jag) * env_y)
            rv = bm_rock.verts.new((vx, vy, z))
            snow_Floor = 7.2 + 1.1 * math.sin(vx * 0.45)
            sz = z + 0.14 if z > snow_Floor else (z - (snow_Floor - z) * 0.35 - 0.05)
            sv = bm_snow.verts.new((vx, vy, sz)) if z > snow_Floor - 2.6 else None
            row.append((rv, sv, z))
        grid.append(row)

    for iy in range(ny):
        for ix in range(nx):
            a, b = grid[iy][ix], grid[iy][ix + 1]
            c, d = grid[iy + 1][ix + 1], grid[iy + 1][ix]
            bm_rock.faces.new((a[0], b[0], c[0], d[0]))
            if a[1] and b[1] and c[1] and d[1]:
                bm_snow.faces.new((a[1], b[1], c[1], d[1]))

    bmesh.ops.recalc_face_normals(bm_rock, faces=bm_rock.faces)
    bmesh.ops.recalc_face_normals(bm_snow, faces=bm_snow.faces)

    rm = bpy.data.meshes.new("Alpine_Rock_Mesh")
    bm_rock.to_mesh(rm)
    bm_rock.free()
    ro = bpy.data.objects.new("Alpine_Mountains_Rock", rm)
    ro.data.materials.append(mat_rock)
    bpy.context.scene.collection.objects.link(ro)

    sm = bpy.data.meshes.new("Alpine_Snow_Mesh")
    bm_snow.to_mesh(sm)
    bm_snow.free()
    so = bpy.data.objects.new("Alpine_Mountains_Snow", sm)
    so.data.materials.append(mat_snow)
    bpy.context.scene.collection.objects.link(so)

    bpy.ops.object.select_all(action="DESELECT")
    ro.select_set(True)
    so.select_set(True)
    out = os.path.join(PUBLIC_ASSETS, "alpine-mountains.glb")
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", use_selection=True, export_yup=True, export_normals=True, export_materials="EXPORT")
    print(f"EXPORTED_MOUNTAINS={out} SIZE={os.path.getsize(out)}")


def build_floating_water_lantern_and_render():
    """@brief Sculpte une lanterne flottante de lac (socle bois + papier/verre chaud + flamme) et rend une planche studio."""
    _clear()
    os.makedirs(RENDERS_DIR, exist_ok=True)
    mat_wood = _mk_mat("Float_Wood", (0.22, 0.12, 0.06, 1.0), rough=0.78)
    mat_paper = _mk_mat("Float_Paper", (1.0, 0.78, 0.36, 1.0), rough=0.35, emit_rgba=(1.0, 0.64, 0.20, 1.0), emit_str=3.4)
    mat_flame = _mk_mat("Float_Flame", (1.0, 0.96, 0.82, 1.0), rough=0.1, emit_rgba=(1.0, 0.92, 0.68, 1.0), emit_str=14.0)
    mat_trim = _mk_mat("Float_Trim", (0.12, 0.09, 0.07, 1.0), rough=0.5, metal=0.6)

    objs = []
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.22, depth=0.035, location=(0, 0, 0.018))
    base = bpy.context.active_object
    base.data.materials.append(mat_wood)
    objs.append(base)

    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.155, depth=0.34, location=(0, 0, 0.20))
    body = bpy.context.active_object
    body.scale = (1.0, 1.0, 1.05)
    body.data.materials.append(mat_paper)
    objs.append(body)

    for i in range(4):
        ang = (i / 4.0) * math.pi * 2.0 + math.pi * 0.25
        bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.009, depth=0.35, location=(math.cos(ang) * 0.158, math.sin(ang) * 0.158, 0.20))
        rib = bpy.context.active_object
        rib.data.materials.append(mat_trim)
        objs.append(rib)

    bpy.ops.mesh.primitive_torus_add(major_radius=0.155, minor_radius=0.010, location=(0, 0, 0.37))
    top_r = bpy.context.active_object
    top_r.data.materials.append(mat_trim)
    objs.append(top_r)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.042, location=(0, 0, 0.14))
    fl = bpy.context.active_object
    fl.scale = (0.8, 0.8, 1.35)
    fl.data.materials.append(mat_flame)
    objs.append(fl)

    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    out = os.path.join(PUBLIC_ASSETS, "lake-lantern.glb")
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", use_selection=True, export_yup=True, export_normals=True, export_materials="EXPORT")
    print(f"EXPORTED_LAKE_LANTERN={out} SIZE={os.path.getsize(out)}")

    # Rendu studio des 2 lanternes 3D (suspendue + flottante de lac) pour les montrer directement a l'utilisateur !
    bpy.ops.import_scene.gltf(filepath=os.path.join(PUBLIC_ASSETS, "lantern-3d.glb"))
    for o in bpy.context.selected_objects:
        o.location.x -= 0.55
        o.location.z += 0.42
    for o in objs:
        o.location.x += 0.42

    world = bpy.data.worlds.new("W")
    bpy.context.scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.012, 0.022, 0.055, 1.0)

    ld = bpy.data.lights.new("Key", type="POINT")
    ld.energy = 120.0
    ld.color = (1.0, 0.78, 0.46)
    lo = bpy.data.objects.new("Key", ld)
    lo.location = (0.8, -1.4, 1.1)
    bpy.context.scene.collection.objects.link(lo)

    cd = bpy.data.cameras.new("Cam")
    co = bpy.data.objects.new("Cam", cd)
    co.location = Vector((0.0, -1.95, 0.42))
    co.rotation_euler = (Vector((-0.05, 0.0, 0.25)) - co.location).to_track_quat("-Z", "Y").to_euler()
    cd.lens = 42.0
    bpy.context.scene.collection.objects.link(co)
    bpy.context.scene.camera = co

    scene = bpy.context.scene
    for eng in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE", "CYCLES"):
        try:
            scene.render.engine = eng
            break
        except TypeError:
            continue
    scene.render.resolution_x = 960
    scene.render.resolution_y = 540
    scene.render.filepath = os.path.join(RENDERS_DIR, "lanterns-3d-showcase.png")
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    os.makedirs(PUBLIC_ASSETS, exist_ok=True)
    build_raw_infinity_stones()
    build_concept_spruce()
    build_alpine_mountains()
    build_floating_water_lantern_and_render()
