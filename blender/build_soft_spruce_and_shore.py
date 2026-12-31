"""@file build_soft_spruce_and_shore.py
@brief Sculpte sous Blender 5.3 :
       1) public/assets/nordic-spruce-hq.glb : epicea boreal PBR realiste (textures foliage_albedo/normal/rough,
          bark_albedo/normal, snow_normal/rough), rameaux plumeux souples et organiques (ni triangles piquants,
          ni boules plastiques !) avec neige naturelle posee sur le dessus et cime touffue couvrant le tronc,
       2) public/assets/shore-lantern-ritual.glb : ponton de rive opposee avec 2 silhouettes humaines accroupies
          qui deposent et soufflent une lanterne chaude sur l'eau.
"""

import math
import os
import random
import bpy
import bmesh
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(SCRIPT_DIR)
PUBLIC_ASSETS = os.path.join(ROOT_DIR, "public", "assets")
TEX_DIR = os.path.join(SCRIPT_DIR, "textures_env")
RENDERS_DIR = os.path.join(SCRIPT_DIR, "renders")


def _mk_pbr_mat(name, rgba, alb=None, nrm=None, rgh=None, rough=0.75, metal=0.0, nrm_str=1.25, emit_rgba=None, emit_str=0.0):
    """@brief Cree un materiau Principled BSDF complet avec textures PBR embarquees."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.16
    if emit_rgba is not None and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = emit_rgba
        bsdf.inputs["Emission Strength"].default_value = emit_str

    if alb and os.path.isfile(alb):
        n = nt.nodes.new("ShaderNodeTexImage")
        n.image = bpy.data.images.load(alb)
        n.image.colorspace_settings.name = "sRGB"
        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.blend_type = "MULTIPLY"
        mix.inputs["Factor"].default_value = 0.65
        mix.inputs[6].default_value = rgba
        nt.links.new(n.outputs["Color"], mix.inputs[7])
        nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])
    if rgh and os.path.isfile(rgh):
        n = nt.nodes.new("ShaderNodeTexImage")
        n.image = bpy.data.images.load(rgh)
        n.image.colorspace_settings.name = "Non-Color"
        nt.links.new(n.outputs["Color"], bsdf.inputs["Roughness"])
    if nrm and os.path.isfile(nrm):
        n = nt.nodes.new("ShaderNodeTexImage")
        n.image = bpy.data.images.load(nrm)
        n.image.colorspace_settings.name = "Non-Color"
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nm.inputs["Strength"].default_value = nrm_str
        nt.links.new(n.outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def _apply_box_uv(mesh, scale=2.2):
    """@brief Projette des coordonnees UV tri-planaires propres pour les textures PBR d'aiguilles et de neige."""
    if not mesh.uv_layers:
        mesh.uv_layers.new(name="UVMap")
    uv_layer = mesh.uv_layers.active.data
    for poly in mesh.polygons:
        n = poly.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for li in poly.loop_indices:
            v = mesh.vertices[mesh.loops[li].vertex_index].co
            if az >= ax and az >= ay:
                uv_layer[li].uv = (v.x * scale, v.y * scale)
            elif ax >= ay:
                uv_layer[li].uv = (v.y * scale, v.z * scale)
            else:
                uv_layer[li].uv = (v.x * scale, v.z * scale)


def _add_feathery_bough(bm_fol, bm_snow, origin, angle, length, width, droop, rng):
    """@brief Construit une branche d'epicea naturelle : grappes d'aiguilles souples multi-rameaux + manteau de neige."""
    dx, dy = math.cos(angle), math.sin(angle)
    px, py = -dy, dx

    def add_tuft(anc, t_ang, t_len, t_w, t_droop, snow_cap):
        """@brief Ajoute une grappe d'aiguilles bombee a bords festonnes doux (ni pointe raide, ni ballon lisse)."""
        tdx, tdy = math.cos(t_ang), math.sin(t_ang)
        tpx, tpy = -tdy, tdx
        segs = 3
        rings_f = []
        rings_s = []
        for s in range(segs + 1):
            u = s / float(segs)
            # Enveloppe organique festonnee (imite les bouquets d'aiguilles le long du rameau)
            scallop = 1.0 + 0.22 * math.sin(u * math.pi * 3.0)
            env = (math.sin(max(0.10, min(0.94, u)) * math.pi) ** 0.62) * scallop
            hw = t_w * env
            th = max(0.035, t_w * 0.30 * (1.0 - u * 0.45))
            arc = -t_droop * (u ** 1.35) + math.sin(u * math.pi) * (th * 0.18)
            cx = anc.x + tdx * (t_len * u)
            cy = anc.y + tdy * (t_len * u)
            cz = anc.z + arc

            rings_f.append([
                bm_fol.verts.new((cx + tpx * hw, cy + tpy * hw, cz - th * 0.55)),
                bm_fol.verts.new((cx + tpx * (hw * 0.62), cy + tpy * (hw * 0.62), cz + th * 0.36)),
                bm_fol.verts.new((cx, cy, cz + th * 0.62)),
                bm_fol.verts.new((cx - tpx * (hw * 0.62), cy - tpy * (hw * 0.62), cz + th * 0.36)),
                bm_fol.verts.new((cx - tpx * hw, cy - tpy * hw, cz - th * 0.55)),
                bm_fol.verts.new((cx, cy, cz - th * 0.34)),
            ])
            if snow_cap and 0 < s < segs:
                sw = hw * 0.76
                sth = th * 0.48
                rings_s.append([
                    bm_snow.verts.new((cx + tpx * sw, cy + tpy * sw, cz + th * 0.12)),
                    bm_snow.verts.new((cx + tpx * (sw * 0.5), cy + tpy * (sw * 0.5), cz + th * 0.62 + sth)),
                    bm_snow.verts.new((cx - tpx * (sw * 0.5), cy - tpy * (sw * 0.5), cz + th * 0.62 + sth)),
                    bm_snow.verts.new((cx - tpx * sw, cy - tpy * sw, cz + th * 0.12)),
                    bm_snow.verts.new((cx, cy, cz + th * 0.24)),
                ])

        for s in range(segs):
            a, b = rings_f[s], rings_f[s + 1]
            for k in range(6):
                kn = (k + 1) % 6
                bm_fol.faces.new((a[k], a[kn], b[kn], b[k]))
        bm_fol.faces.new(rings_f[0][::-1])
        bm_fol.faces.new(rings_f[-1])

        if len(rings_s) >= 2:
            for s in range(len(rings_s) - 1):
                a, b = rings_s[s], rings_s[s + 1]
                for k in range(5):
                    kn = (k + 1) % 5
                    bm_snow.faces.new((a[k], a[kn], b[kn], b[k]))
            bm_snow.faces.new(rings_s[0][::-1])
            bm_snow.faces.new(rings_s[-1])

    # Rameau central + 8 rameaux secondaires fins en chevrons d'aiguilles d'epicea (aspect botanique plumeux meme de pres !)
    add_tuft(origin, angle, length, width * 0.58, droop, snow_cap=True)
    for u_pos, spread, l_mul in ((0.16, 0.62, 0.62), (0.34, 0.56, 0.54), (0.54, 0.50, 0.44), (0.74, 0.44, 0.32)):
        sub_anc = Vector((
            origin.x + dx * (length * u_pos),
            origin.y + dy * (length * u_pos),
            origin.z - droop * (u_pos ** 1.35),
        ))
        for side in (-1.0, 1.0):
            add_tuft(
                sub_anc,
                angle + side * spread * rng.uniform(0.88, 1.12),
                length * l_mul,
                width * 0.46,
                droop * 0.48,
                snow_cap=(u_pos < 0.42 and rng.random() > 0.30),
            )


def build_soft_nordic_spruce():
    """@brief Sculpte et exporte l'epicea boreal PBR haute qualite."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    rng = random.Random(202712)

    mat_bark = _mk_pbr_mat(
        "PBR_Spruce_Bark", (0.28, 0.19, 0.13, 1.0),
        alb=os.path.join(TEX_DIR, "bark_albedo.png"),
        nrm=os.path.join(TEX_DIR, "bark_normal.png"),
        rough=0.90,
    )
    mat_fol = _mk_pbr_mat(
        "PBR_Spruce_Needles", (0.11, 0.27, 0.17, 1.0),
        alb=os.path.join(TEX_DIR, "foliage_albedo.png"),
        nrm=os.path.join(TEX_DIR, "foliage_normal.png"),
        rough=0.94, nrm_str=1.85,
    )
    mat_snow = _mk_pbr_mat(
        "PBR_Spruce_Snow", (0.89, 0.94, 1.0, 1.0),
        nrm=os.path.join(TEX_DIR, "snow_normal.png"),
        rough=0.82, nrm_str=0.95,
    )

    # Tronc plus court que la cime (5.8m) pour qu'aucun pic brun ne depasse en haut !
    bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=0.26, radius2=0.04, depth=5.8, location=(0, 0, 2.9))
    trunk = bpy.context.active_object
    trunk.name = "Spruce_Trunk"
    trunk.data.materials.append(mat_bark)
    for p in trunk.data.polygons:
        p.use_smooth = True
    _apply_box_uv(trunk.data, scale=1.4)

    bm_fol = bmesh.new()
    bm_snow = bmesh.new()

    n_tiers = 15
    for t_idx in range(n_tiers):
        u = t_idx / float(n_tiers - 1)
        z_base = 0.68 + u * 5.32
        tier_r = (2.42 * ((1.0 - u * 0.86) ** 0.80) + 0.28) * rng.uniform(0.92, 1.08)
        b_count = max(6, int(round(13 - u * 6)))
        b_scale = 1.05 - u * 0.52
        phase = t_idx * 2.39996 + rng.uniform(-0.15, 0.15)

        # Coeur dense d'aiguilles pres du tronc pour eviter tout trou visuel a travers l'arbre
        core_r = tier_r * 0.42
        for c_i in range(2):
            ca = phase + (c_i / 2.0) * math.pi * 2.0 + 0.38
            _add_feathery_bough(bm_fol, bm_snow, Vector((0, 0, z_base - 0.06)), ca, core_r, 0.36 * b_scale, 0.16 * b_scale, rng)

        for b in range(b_count):
            ang = phase + (b / float(b_count)) * math.pi * 2.0 + rng.uniform(-0.18, 0.18)
            blen = tier_r * rng.uniform(0.86, 1.12)
            droop = (0.42 * b_scale + 0.07) * rng.uniform(0.88, 1.12)
            anc = Vector((math.cos(ang) * 0.08, math.sin(ang) * 0.08, z_base))
            _add_feathery_bough(bm_fol, bm_snow, anc, ang, blen, 0.36 * b_scale, droop, rng)

    # Couronne sommitale dense de 6 petites branches montantes qui coiffent totalement le sommet du tronc
    for k in range(6):
        ka = (k / 6.0) * math.pi * 2.0 + 0.4
        _add_feathery_bough(bm_fol, bm_snow, Vector((0, 0, 6.06)), ka, 0.52, 0.21, 0.10, rng)

    bmesh.ops.recalc_face_normals(bm_fol, faces=bm_fol.faces)
    bmesh.ops.recalc_face_normals(bm_snow, faces=bm_snow.faces)

    fol_m = bpy.data.meshes.new("PBR_Spruce_Foliage_Mesh")
    bm_fol.to_mesh(fol_m)
    bm_fol.free()
    for p in fol_m.polygons:
        p.use_smooth = True
    _apply_box_uv(fol_m, scale=2.6)
    fol_o = bpy.data.objects.new("Spruce_Foliage", fol_m)
    fol_o.data.materials.append(mat_fol)
    bpy.context.scene.collection.objects.link(fol_o)

    sn_m = bpy.data.meshes.new("PBR_Spruce_Snow_Mesh")
    bm_snow.to_mesh(sn_m)
    bm_snow.free()
    for p in sn_m.polygons:
        p.use_smooth = True
    _apply_box_uv(sn_m, scale=2.0)
    sn_o = bpy.data.objects.new("Spruce_Snow", sn_m)
    sn_o.data.materials.append(mat_snow)
    bpy.context.scene.collection.objects.link(sn_o)

    bpy.ops.object.select_all(action="DESELECT")
    for o in (trunk, fol_o, sn_o):
        o.select_set(True)
    out = os.path.join(PUBLIC_ASSETS, "nordic-spruce-hq.glb")
    bpy.ops.export_scene.gltf(
        filepath=out,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="WEBP",
        export_image_quality=86,
    )
    print(f"EXPORTED_PBR_SPRUCE={out} SIZE={os.path.getsize(out)}")

    os.makedirs(RENDERS_DIR, exist_ok=True)
    world = bpy.data.worlds.new("SpruceWorld")
    bpy.context.scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.02, 0.04, 0.09, 1.0)
    sun_d = bpy.data.lights.new("Sun", type="SUN")
    sun_d.energy = 2.8
    sun_d.color = (0.85, 0.92, 1.0)
    sun_o = bpy.data.objects.new("Sun", sun_d)
    sun_o.rotation_euler = (math.radians(52), 0, math.radians(32))
    bpy.context.scene.collection.objects.link(sun_o)

    cd = bpy.data.cameras.new("Cam")
    co = bpy.data.objects.new("Cam", cd)
    co.location = Vector((0.0, -9.2, 3.4))
    co.rotation_euler = (Vector((0, 0, 3.2)) - co.location).to_track_quat("-Z", "Y").to_euler()
    cd.lens = 38.0
    bpy.context.scene.collection.objects.link(co)
    bpy.context.scene.camera = co
    scene = bpy.context.scene
    for eng in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE", "CYCLES"):
        try:
            scene.render.engine = eng
            break
        except TypeError:
            continue
    scene.render.resolution_x = 720
    scene.render.resolution_y = 900
    scene.render.filepath = os.path.join(RENDERS_DIR, "soft-spruce-verify.png")
    bpy.ops.render.render(write_still=True)


def build_shore_lantern_ritual():
    """@brief Sculpte un ponton de rive opposee + 2 silhouettes poetiques accroupies deposant une lanterne sur l'eau."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mat_wood = _mk_pbr_mat("Jetty_Wood", (0.18, 0.11, 0.07, 1.0), rough=0.86)
    mat_sil = _mk_pbr_mat("Silhouette_Coat", (0.045, 0.065, 0.11, 1.0), rough=0.78)
    mat_glow = _mk_pbr_mat("Ritual_Lantern_Glow", (1.0, 0.80, 0.38, 1.0), rough=0.2, emit_rgba=(1.0, 0.68, 0.22, 1.0), emit_str=6.5)

    objs = []
    for i in range(6):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, -i * 0.42, 0.08))
        pl = bpy.context.active_object
        pl.scale = (1.35, 0.18, 0.04)
        pl.data.materials.append(mat_wood)
        objs.append(pl)

    def add_kneeling_silhouette(name_prefix, x_off, yaw_sign, scale_h=1.0):
        """@brief Construit une silhouette humaine anatomique en manteau d'hiver, agenouillee pres de l'eau, mains en coupe."""
        # Jambes repliees sur le ponton (cuisses + tibias)
        for s in (-1, 1):
            bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.075 * scale_h, depth=0.44 * scale_h, location=(x_off + s * 0.09, -0.46, 0.16))
            shin = bpy.context.active_object
            shin.rotation_euler = (math.radians(84), 0, s * 0.08)
            shin.data.materials.append(mat_sil)
            objs.append(shin)

            bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.082 * scale_h, depth=0.42 * scale_h, location=(x_off + s * 0.09, -0.34, 0.28 * scale_h))
            thigh = bpy.context.active_object
            thigh.rotation_euler = (math.radians(-42), 0, 0)
            thigh.data.materials.append(mat_sil)
            objs.append(thigh)

        # Manteau d'hiver cintré (bassin + buste/epaules + col/capuche)
        bpy.ops.mesh.primitive_cone_add(vertices=16, radius1=0.22 * scale_h, radius2=0.16 * scale_h, depth=0.58 * scale_h, location=(x_off, -0.30, 0.50 * scale_h))
        coat = bpy.context.active_object
        coat.name = f"{name_prefix}_Coat"
        coat.scale = (1.06, 0.76, 1.0)
        coat.rotation_euler = (math.radians(-24), 0, yaw_sign * 0.16)
        coat.data.materials.append(mat_sil)
        objs.append(coat)

        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.17 * scale_h, location=(x_off, -0.20, 0.74 * scale_h))
        shoulders = bpy.context.active_object
        shoulders.scale = (1.22, 0.72, 0.68)
        shoulders.rotation_euler = (math.radians(-20), 0, yaw_sign * 0.16)
        shoulders.data.materials.append(mat_sil)
        objs.append(shoulders)

        bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.052 * scale_h, depth=0.12 * scale_h, location=(x_off - yaw_sign * 0.02, -0.14, 0.86 * scale_h))
        neck = bpy.context.active_object
        neck.rotation_euler = (math.radians(-18), 0, 0)
        neck.data.materials.append(mat_sil)
        objs.append(neck)

        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.105 * scale_h, location=(x_off - yaw_sign * 0.03, -0.09, 0.97 * scale_h))
        head = bpy.context.active_object
        head.name = f"{name_prefix}_Head"
        head.scale = (0.92, 1.02, 1.10)
        head.rotation_euler = (math.radians(-22), 0, yaw_sign * 0.18)
        head.data.materials.append(mat_sil)
        objs.append(head)

        # Bras + avant-bras tendus vers la lanterne posee sur l'eau
        for s in (-1, 1):
            bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.048 * scale_h, depth=0.34 * scale_h, location=(x_off + s * 0.17 * scale_h, -0.08, 0.62 * scale_h))
            u_arm = bpy.context.active_object
            u_arm.rotation_euler = (math.radians(-48), 0, -s * 0.18)
            u_arm.data.materials.append(mat_sil)
            objs.append(u_arm)

            bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.038 * scale_h, depth=0.32 * scale_h, location=(x_off + s * 0.11 * scale_h, 0.14, 0.42 * scale_h))
            f_arm = bpy.context.active_object
            f_arm.rotation_euler = (math.radians(-70), 0, -s * 0.28)
            f_arm.data.materials.append(mat_sil)
            objs.append(f_arm)

        bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.10, depth=0.22, location=(x_off - yaw_sign * 0.04, 0.34, 0.20))
        lant = bpy.context.active_object
        lant.data.materials.append(mat_glow)
        objs.append(lant)

    add_kneeling_silhouette("Sil_Left", -0.48, -1.0, 1.02)
    add_kneeling_silhouette("Sil_Right", 0.44, 1.0, 0.94)

    for o in objs:
        for p in o.data.polygons:
            p.use_smooth = True

    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    out = os.path.join(PUBLIC_ASSETS, "shore-lantern-ritual.glb")
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", use_selection=True, export_yup=True, export_normals=True, export_materials="EXPORT")
    print(f"EXPORTED_RITUAL={out} SIZE={os.path.getsize(out)}")


if __name__ == "__main__":
    os.makedirs(PUBLIC_ASSETS, exist_ok=True)
    build_soft_nordic_spruce()
    build_shore_lantern_ritual()
