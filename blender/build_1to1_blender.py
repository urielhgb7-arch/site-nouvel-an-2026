"""@file build_1to1_blender.py
@brief Assemble dans Blender 5.3 les maillages 3D 1:1 reconstruits depuis les concept arts (Albedo + Normal Map + ORM + Emissive),
       applique un lissage Laplacien doux des flancs + decimation propre pour WebGL (< 800 Ko Draco GLB),
       cree egalement un vrai Tunnel Cylindrique du Bifrost (cristallin arc-en-ciel astral / violet / cyan / or),
       et genere les rendus studio multi-angles (face, paume/dos, 3/4) pour verification trait pour trait !
"""

import json
import math
import os
import bpy
import bmesh
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(SCRIPT_DIR)
GEN_DIR = os.path.join(SCRIPT_DIR, "generated_1to1")
PUBLIC_ASSETS = os.path.join(ROOT_DIR, "public", "assets")
RENDERS_DIR = os.path.join(SCRIPT_DIR, "renders")


def _build_gltf_pbr_material(name, tex_dict, emissive_strength=1.45, normal_strength=0.72):
    """@brief Construit un shader Principled BSDF complet 100% compatible export glTF 2.0 (BaseColor, ORM, Normal, Emissive)."""
    mat = bpy.data.materials.new(name=name)
    if mat.node_tree is None:
        mat.use_nodes = True
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    out.location = (620, 0)
    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (280, 0)
    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    # 1. Base Color (sRGB)
    tex_alb = nodes.new("ShaderNodeTexImage")
    tex_alb.location = (-420, 320)
    tex_alb.image = bpy.data.images.load(tex_dict["albedo"])
    tex_alb.image.colorspace_settings.name = "sRGB"
    links.new(tex_alb.outputs["Color"], bsdf.inputs["Base Color"])

    # 2. ORM (Non-Color : G=Roughness, B=Metallic)
    tex_orm = nodes.new("ShaderNodeTexImage")
    tex_orm.location = (-420, 40)
    tex_orm.image = bpy.data.images.load(tex_dict["orm"])
    tex_orm.image.colorspace_settings.name = "Non-Color"
    sep = nodes.new("ShaderNodeSeparateColor")
    sep.location = (-120, 40)
    links.new(tex_orm.outputs["Color"], sep.inputs["Color"])
    links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
    links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])

    # 3. Normal Map tangentielle (Non-Color)
    tex_nrm = nodes.new("ShaderNodeTexImage")
    tex_nrm.location = (-420, -240)
    tex_nrm.image = bpy.data.images.load(tex_dict["normal"])
    tex_nrm.image.colorspace_settings.name = "Non-Color"
    nrm_node = nodes.new("ShaderNodeNormalMap")
    nrm_node.location = (-80, -240)
    nrm_node.inputs["Strength"].default_value = normal_strength
    links.new(tex_nrm.outputs["Color"], nrm_node.inputs["Color"])
    links.new(nrm_node.outputs["Normal"], bsdf.inputs["Normal"])

    # 4. Emissive Map (6 Pierres d'Infini / Runes Bifrost)
    tex_emi = nodes.new("ShaderNodeTexImage")
    tex_emi.location = (-420, -520)
    tex_emi.image = bpy.data.images.load(tex_dict["emissive"])
    tex_emi.image.colorspace_settings.name = "sRGB"
    links.new(tex_emi.outputs["Color"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = emissive_strength

    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.25

    return mat


def _import_json_mesh(json_path, obj_name, mat_name, col, smooth_iters=10, decimate_ratio=0.32, emissive_strength=2.6):
    """@brief Cree un objet Blender depuis le maillage 1:1 reconstruit, soude la couture front/back en 3D, lisse le galbe et optimise."""
    with open(json_path, "r", encoding="utf-8") as fp:
        data = json.load(fp)

    verts = [tuple(v) for v in data["verts"]]
    uvs = data["uvs"]
    faces = [tuple(f) for f in data["faces"]]

    mesh = bpy.data.meshes.new(f"{obj_name}_Mesh")
    mesh.from_pydata(verts, [], faces)
    mesh.update()

    # Assigne la couche UV exacte par sommet (avant toute soudure des sommets de bordure qui ont des UVs distincts 0..0.5 vs 0.5..1.0 !)
    uv_layer = mesh.uv_layers.new(name="UVMap")
    for poly in mesh.polygons:
        for loop_idx in poly.loop_indices:
            v_idx = mesh.loops[loop_idx].vertex_index
            uv_layer.data[loop_idx].uv = uvs[v_idx]

    # Soude geometriquement les sommets de couture (meme position 3D (wx, 0, wz)) tout en preservant leurs 2 ilots UV !
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    for poly in mesh.polygons:
        poly.use_smooth = True

    obj = bpy.data.objects.new(obj_name, mesh)
    col.objects.link(obj)

    mat = _build_gltf_pbr_material(mat_name, data["textures"], emissive_strength=emissive_strength)
    obj.data.materials.append(mat)

    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj

    # Lissage doux pour arrondir parfaitement la tranche entre l'avant et l'arriere sans ecraser la silhouette !
    if smooth_iters > 0:
        sm = obj.modifiers.new(name="SmoothRim", type="SMOOTH")
        sm.factor = 0.45
        sm.iterations = smooth_iters
        bpy.ops.object.modifier_apply(modifier=sm.name)

    # Decimation preservant les UVs pour un fichier GLB WebGL ultra-rapide
    if decimate_ratio < 0.99:
        dec = obj.modifiers.new(name="DecimateWeb", type="DECIMATE")
        dec.ratio = decimate_ratio
        bpy.ops.object.modifier_apply(modifier=dec.name)

    return obj


def _build_bifrost_preview_tunnel(col):
    """@brief Cree le vrai Tunnel Cylindrique du Bifrost (stries cristallines longitudinales violet/cyan/or sur cosmos profond + portail final + cadres souvenirs 2026)."""
    bifrost_tex_path = os.path.join(GEN_DIR, "bifrost_tunnel_emissive.png")
    mat = bpy.data.materials.new(name="Mat_Bifrost_Vortex")
    if mat.node_tree is None:
        mat.use_nodes = True
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    emis = nodes.new("ShaderNodeEmission")
    emis.inputs["Strength"].default_value = 2.35
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = bpy.data.images.load(bifrost_tex_path)
    tex.image.colorspace_settings.name = "sRGB"
    links.new(tex.outputs["Color"], emis.inputs["Color"])
    links.new(emis.outputs["Emission"], out.inputs["Surface"])

    mesh = bpy.data.meshes.new("Bifrost_Tunnel_Mesh")
    bm = bmesh.new()
    segs = 56
    rings_n = 48
    length = 34.0
    radius = 2.85
    grid = []
    for ir in range(rings_n + 1):
        t = ir / rings_n
        y = 1.5 - t * length
        r_cur = radius * (1.0 - 0.35 * (t ** 1.3))
        cx = math.sin(t * math.pi * 1.15) * 0.55
        cz = math.cos(t * math.pi * 0.95) * 0.28 - 0.28
        ring = [bm.verts.new((cx + math.cos(2 * math.pi * k / segs) * r_cur, y, cz + math.sin(2 * math.pi * k / segs) * r_cur)) for k in range(segs)]
        grid.append(ring)

    uv_layer = bm.loops.layers.uv.new("UVMap")
    for ir in range(rings_n):
        v0, v1 = ir / rings_n, (ir + 1) / rings_n
        for k in range(segs):
            kn = (k + 1) % segs
            u0, u1 = k / segs, (k + 1) / segs
            f = bm.faces.new((grid[ir][k], grid[ir][kn], grid[ir + 1][kn], grid[ir + 1][k]))
            f.loops[0][uv_layer].uv = (u0, v0)
            f.loops[1][uv_layer].uv = (u1, v0)
            f.loops[2][uv_layer].uv = (u1, v1)
            f.loops[3][uv_layer].uv = (u0, v1)

    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True
    tunnel = bpy.data.objects.new("Bifrost_Tunnel", mesh)
    tunnel.data.materials.append(mat)
    col.objects.link(tunnel)

    # Etoile / Portail lumineux d'arrivee au bout du tunnel (elimine tout cercle noir !)
    mat_core = bpy.data.materials.new(name="Mat_Bifrost_PortalCore")
    if mat_core.node_tree is None:
        mat_core.use_nodes = True
    bsdf_c = mat_core.node_tree.nodes.get("Principled BSDF")
    if bsdf_c:
        bsdf_c.inputs["Base Color"].default_value = (0.85, 0.92, 1.0, 1.0)
        bsdf_c.inputs["Emission Color"].default_value = (0.58, 0.78, 1.0, 1.0)
        bsdf_c.inputs["Emission Strength"].default_value = 7.5
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=2.1, location=(0.2, -32.2, -0.5))
    core = bpy.context.active_object
    core.name = "Bifrost_EndPortal"
    core.data.materials.append(mat_core)
    for c in list(core.users_collection):
        c.objects.unlink(core)
    col.objects.link(core)

    # 3 Cadres holographiques flottants avec vraies textures Souvenirs 2026 !
    for idx, (fx, fy, fz, rz) in enumerate(((-1.25, -6.5, 0.38, 0.26), (1.30, -11.0, -0.22, -0.24), (-1.05, -16.2, -0.42, 0.18))):
        mat_frame = bpy.data.materials.new(name=f"Mat_Memory_Frame_{idx}")
        if mat_frame.node_tree is None:
            mat_frame.use_nodes = True
        fnodes = mat_frame.node_tree.nodes
        flinks = mat_frame.node_tree.links
        fnodes.clear()
        fout = fnodes.new("ShaderNodeOutputMaterial")
        femis = fnodes.new("ShaderNodeEmission")
        femis.inputs["Strength"].default_value = 1.65
        ftex = fnodes.new("ShaderNodeTexImage")
        ftex.image = bpy.data.images.load(os.path.join(GEN_DIR, f"memory_card_{idx}.png"))
        flinks.new(ftex.outputs["Color"], femis.inputs["Color"])
        flinks.new(femis.outputs["Emission"], fout.inputs["Surface"])

        bpy.ops.mesh.primitive_plane_add(size=1.0, location=(fx, fy, fz))
        card = bpy.context.active_object
        card.name = f"Memory_2026_Card_{idx}"
        card.scale = (1.35, 0.85, 1.0)
        card.rotation_euler = (math.pi * 0.5, 0.0, rz)
        card.data.materials.append(mat_frame)
        for c in list(card.users_collection):
            c.objects.unlink(card)
        col.objects.link(card)

    return tunnel


def _aim_cam(cam, pos, target, lens=45.0):
    """@brief Oriente la camera vers un point cible."""
    cam.location = Vector(pos)
    cam.rotation_euler = (Vector(target) - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = lens


def _render_png(scene, cam, path, w=1280, h=800, samples=32):
    """@brief Rend une vue PNG studio."""
    scene.camera = cam
    scene.render.resolution_x = w
    scene.render.resolution_y = h
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = path
    if hasattr(scene, "eevee") and hasattr(scene.eevee, "taa_render_samples"):
        scene.eevee.taa_render_samples = samples
    bpy.ops.render.render(write_still=True)


def _export_glb(obj, filepath):
    """@brief Exporte l'objet 3D avec textures WebP haute fidelite (qualite 96) sans bavure JPEG."""
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="WEBP",
        export_image_quality=95,
    )
    print(f"EXPORTED_1TO1={filepath} SIZE={os.path.getsize(filepath)}")


def main():
    """@brief Assemble, exporte en GLB et rend les vues de comparaison 1:1 + Tunnel du Bifrost."""
    os.makedirs(PUBLIC_ASSETS, exist_ok=True)
    os.makedirs(RENDERS_DIR, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)

    scene = bpy.context.scene
    for eng in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE", "CYCLES"):
        try:
            scene.render.engine = eng
            break
        except TypeError:
            continue

    world = bpy.data.worlds.new("Studio_Dark")
    scene.world = world
    if world.node_tree is None:
        world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.009, 0.015, 0.036, 1.0)
        bg.inputs["Strength"].default_value = 0.8

    col_g = bpy.data.collections.new("Gauntlet_1to1")
    col_s = bpy.data.collections.new("Stormbreaker_1to1")
    col_b = bpy.data.collections.new("Bifrost_1to1")
    col_l = bpy.data.collections.new("Studio_Lights")
    for c in (col_g, col_s, col_b, col_l):
        scene.collection.children.link(c)

    gauntlet = _import_json_mesh(
        os.path.join(GEN_DIR, "gauntlet_mesh.json"),
        "Infinity_Gauntlet_1to1",
        "Mat_Infinity_Gauntlet_1to1",
        col_g,
        smooth_iters=4,
        decimate_ratio=0.45,
        emissive_strength=1.45,
    )
    stormbreaker = _import_json_mesh(
        os.path.join(GEN_DIR, "stormbreaker_mesh.json"),
        "Stormbreaker_1to1",
        "Mat_Stormbreaker_1to1",
        col_s,
        smooth_iters=4,
        decimate_ratio=0.50,
        emissive_strength=1.95,
    )

    _export_glb(gauntlet, os.path.join(PUBLIC_ASSETS, "infinity-gauntlet.glb"))
    _export_glb(stormbreaker, os.path.join(PUBLIC_ASSETS, "stormbreaker.glb"))

    # Eclairage studio ample et equilibré (zero tache sombre sur l'acier Uru poli !)
    lights = [
        ("Key_Light", "AREA", (-3.2, 6.2, 3.2), 520.0, (1.0, 0.95, 0.88), 5.5),
        ("Fill_Light", "AREA", (3.8, 6.0, 1.4), 380.0, (0.80, 0.88, 1.0), 6.0),
        ("Front_Soft", "AREA", (0.0, 7.2, -1.2), 240.0, (0.92, 0.95, 1.0), 6.5),
        ("Back_Rim_Left", "POINT", (-2.8, -3.4, 2.8), 520.0, (1.0, 0.80, 0.48), 0.9),
        ("Back_Rim_Right", "POINT", (2.8, -3.4, 2.8), 520.0, (0.38, 0.80, 1.0), 0.9),
    ]
    for lname, ltype, lpos, energy, color, sz in lights:
        ld = bpy.data.lights.new(lname, type=ltype)
        ld.energy = energy
        ld.color = color
        if ltype == "AREA":
            ld.size = sz
        else:
            ld.shadow_soft_size = sz
        lo = bpy.data.objects.new(lname, ld)
        lo.location = lpos
        if ltype == "AREA":
            lo.rotation_euler = (Vector((0.0, 0.0, 0.0)) - Vector(lpos)).to_track_quat("-Z", "Y").to_euler()
        col_l.objects.link(lo)

    cam_data = bpy.data.cameras.new("Cam_1to1")
    cam = bpy.data.objects.new("Cam_1to1", cam_data)
    col_l.objects.link(cam)

    # 1. Turnaround 3 vues du Gant 3D (Paume / Dos 6 Pierres / 3-4) — exactement comme la planche concept !
    col_s.hide_render = True
    col_b.hide_render = True
    g_palm = gauntlet.copy()
    g_palm.data = gauntlet.data
    col_g.objects.link(g_palm)
    g_34 = gauntlet.copy()
    g_34.data = gauntlet.data
    col_g.objects.link(g_34)

    g_palm.location = (-1.95, 0.0, 0.0)
    g_palm.rotation_euler = (0.0, 0.0, math.pi)  # Montre la paume ciselée (-Y tourne vers +Y)
    gauntlet.location = (0.0, 0.0, 0.0)
    gauntlet.rotation_euler = (0.0, 0.0, 0.0)     # Montre le dos et les 6 Pierres (+Y)
    g_34.location = (1.95, 0.0, 0.0)
    g_34.rotation_euler = (0.06, -0.04, 0.58)     # Vue 3/4 montrant le vrai volume 3D et le pouce/Pierre du Temps

    _aim_cam(cam, (0.0, 7.6, 0.15), (0.0, 0.0, 0.0), lens=46.0)
    _render_png(scene, cam, os.path.join(RENDERS_DIR, "gauntlet-1to1-turnaround.png"), 1440, 810, samples=36)

    col_g.objects.unlink(g_palm)
    col_g.objects.unlink(g_34)
    col_g.hide_render = True

    # 2. Turnaround 3 vues de Stormbreaker 3D (Face / Dos / 3-4 volume) — exactement comme la planche concept !
    col_s.hide_render = False
    s_back = stormbreaker.copy()
    s_back.data = stormbreaker.data
    col_s.objects.link(s_back)
    s_34 = stormbreaker.copy()
    s_34.data = stormbreaker.data
    col_s.objects.link(s_34)

    stormbreaker.location = (-2.05, 0.0, 0.0)
    stormbreaker.rotation_euler = (0.0, 0.0, 0.0)
    s_back.location = (0.0, 0.0, 0.0)
    s_back.rotation_euler = (0.0, 0.0, math.pi)
    s_34.location = (2.05, 0.0, 0.0)
    s_34.rotation_euler = (0.08, -0.05, -0.62)

    _aim_cam(cam, (0.0, 8.2, 0.15), (0.0, 0.0, 0.0), lens=45.0)
    _render_png(scene, cam, os.path.join(RENDERS_DIR, "stormbreaker-1to1-turnaround.png"), 1440, 810, samples=36)

    col_s.objects.unlink(s_back)
    col_s.objects.unlink(s_34)
    col_s.hide_render = True

    # 3. Apercu 3D du Tunnel Cylindrique du Bifrost avec Stormbreaker au premier plan !
    col_b.hide_render = False
    col_s.hide_render = False
    _build_bifrost_preview_tunnel(col_b)
    stormbreaker.location = (0.55, -3.2, -0.45)
    stormbreaker.rotation_euler = (0.22, -0.18, -0.48)
    stormbreaker.scale = (0.55, 0.55, 0.55)
    _aim_cam(cam, (0.0, 0.4, 0.0), (0.15, -18.0, -0.25), lens=24.0)
    _render_png(scene, cam, os.path.join(RENDERS_DIR, "bifrost-tunnel-preview.png"), 1440, 810, samples=32)

    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(SCRIPT_DIR, "marvel-1to1-2027.blend"))
    print("DONE_1TO1_BLENDER")


if __name__ == "__main__":
    main()
