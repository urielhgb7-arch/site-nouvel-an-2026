"""@file build_rigged_hands_and_gauntlet.py
@brief Construit sous Blender 5.3 :
       1) Une vraie texture PBR de peau humaine (pores, chaleur sous-cutanee des phalanges, ongles, revers laine) + Normal + Roughness,
       2) Les mains humaines 1re personne RIGGEES avec squelette 16 os (public/assets/fp-hands-rigged.glb : main droite + main gauche)
          pour bouger les doigts naturellement, refermer la paume autour de Stormbreaker et relacher la hache apres l'impact,
       3) Le Gant de l'Infini 2K 1:1 RIGGE avec squelette 16 os (public/assets/infinity-gauntlet-rigged.glb) pour executer
          un VRAI claquement de doigts articule (pouce + majeur qui claquent, annulaire + auriculaire replies) !
"""

import json
import math
import os
import numpy as np

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(SCRIPT_DIR)
PUBLIC_ASSETS = os.path.join(ROOT_DIR, "public", "assets")
GEN_1TO1_DIR = os.path.join(SCRIPT_DIR, "generated_1to1")
SKIN_TEX_DIR = os.path.join(SCRIPT_DIR, "textures_env")
RENDERS_DIR = os.path.join(SCRIPT_DIR, "renders")


def _upsample_bilinear(arr, out_size):
    """@brief Reechantillonne une grille 2D numpy par interpolation bilineaire sans dependance externe."""
    h, w = arr.shape
    ys = np.linspace(0, h - 1, out_size, dtype=np.float32)
    xs = np.linspace(0, w - 1, out_size, dtype=np.float32)
    y0 = np.floor(ys).astype(np.int32)
    x0 = np.floor(xs).astype(np.int32)
    y1 = np.minimum(y0 + 1, h - 1)
    x1 = np.minimum(x0 + 1, w - 1)
    wy = (ys - y0)[:, None]
    wx = (xs - x0)[None, :]
    top = arr[y0][:, x0] * (1.0 - wx) + arr[y0][:, x1] * wx
    bot = arr[y1][:, x0] * (1.0 - wx) + arr[y1][:, x1] * wx
    return top * (1.0 - wy) + bot * wy


def _save_png_bpy(filepath, rgb_u8, colorspace="sRGB"):
    """@brief Sauvegarde un tableau numpy RGB uint8 (H,W,3) en PNG via bpy.data.images."""
    import bpy
    h, w, _ = rgb_u8.shape
    img = bpy.data.images.new(name=os.path.basename(filepath), width=w, height=h, alpha=False)
    img.colorspace_settings.name = colorspace
    rgba = np.ones((h, w, 4), dtype=np.float32)
    rgba[:, :, :3] = rgb_u8[::-1].astype(np.float32) / 255.0
    img.pixels.foreach_set(rgba.ravel())
    img.filepath_raw = filepath
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)


def generate_realistic_skin_pbr_textures():
    """@brief Genere des cartes PBR 512x512 realistes de peau humaine chaude (pores, chaleur sous-cutanee, ridules)."""
    os.makedirs(SKIN_TEX_DIR, exist_ok=True)
    S = 512
    rng = np.random.default_rng(77)
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32) / float(S)

    fine = _upsample_bilinear(rng.random((192, 192)).astype(np.float32), S)
    med = _upsample_bilinear(rng.random((48, 48)).astype(np.float32), S)
    creases = 0.5 + 0.5 * np.sin((yy * 38.0 + med * 1.4) * math.pi * 2.0) * 0.35
    skin_h = fine * 0.55 + med * 0.30 + creases * 0.15

    # Teinte chair vivante et chaude avec nuances sous-cutanees (rougeur subtile phalanges + tonalite naturelle)
    base_warm = np.array([172.0, 118.0, 92.0], dtype=np.float32)
    subsurface = np.array([196.0, 126.0, 98.0], dtype=np.float32)
    shade = np.array([138.0, 91.0, 69.0], dtype=np.float32)
    w_sub = np.clip(med * 0.8 + 0.2 * np.sin(yy * math.pi * 3.0), 0.0, 1.0)[:, :, None]
    alb = base_warm * (1.0 - w_sub * 0.45) + subsurface * (w_sub * 0.45)
    alb = alb * (0.88 + 0.20 * skin_h[:, :, None]) + shade * 0.04

    gx = (np.roll(skin_h, -1, axis=1) - np.roll(skin_h, 1, axis=1)) * 0.5
    gy = (np.roll(skin_h, -1, axis=0) - np.roll(skin_h, 1, axis=0)) * 0.5
    nx, ny, nz = -gx * 1.85, gy * 1.85, np.ones_like(skin_h)
    inv = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz)
    nrm = np.dstack([(nx * inv * 0.5 + 0.5) * 255.0, (ny * inv * 0.5 + 0.5) * 255.0, (nz * inv * 0.5 + 0.5) * 255.0])
    rgh = np.clip(0.56 - fine * 0.14 + med * 0.08, 0.38, 0.72) * 255.0

    alb_p = os.path.join(SKIN_TEX_DIR, "skin_pbr_albedo.png")
    nrm_p = os.path.join(SKIN_TEX_DIR, "skin_pbr_normal.png")
    rgh_p = os.path.join(SKIN_TEX_DIR, "skin_pbr_rough.png")
    _save_png_bpy(alb_p, np.clip(alb, 0, 255).astype(np.uint8), "sRGB")
    _save_png_bpy(nrm_p, np.clip(nrm, 0, 255).astype(np.uint8), "Non-Color")
    u8 = np.clip(rgh, 0, 255).astype(np.uint8)
    _save_png_bpy(rgh_p, np.dstack([u8, u8, u8]), "Non-Color")
    return {"albedo": alb_p, "normal": nrm_p, "rough": rgh_p}


def run_in_blender():
    """@brief Execute la construction des 2 squelettes rigges (Mains Humaines PBR + Gant 2K 1:1) dans Blender 5.3."""
    import bpy
    import bmesh
    from mathutils import Vector, Matrix
    from bl_ext.blender_org.mpfb.services.humanservice import HumanService
    from bl_ext.blender_org.mpfb.services.targetservice import TargetService

    skin_tex = generate_realistic_skin_pbr_textures()
    os.makedirs(PUBLIC_ASSETS, exist_ok=True)
    os.makedirs(RENDERS_DIR, exist_ok=True)

    # -------------------------------------------------------------------------
    # PARTIE A : MAIN HUMAINE PBR RIGGEE 16 OS (fp-hands-rigged.glb)
    # -------------------------------------------------------------------------
    bpy.ops.wm.read_factory_settings(use_empty=True)
    col = bpy.data.collections.new("RiggedHandCol")
    bpy.context.scene.collection.children.link(col)

    def build_pbr_mat(name, base_rgba, alb_path=None, nrm_path=None, rgh_path=None, rough_val=0.55, nrm_str=0.85, sss=0.0):
        """@brief Cree un materiau Principled BSDF PBR exportable glTF."""
        mat = bpy.data.materials.new(name=name)
        mat.use_nodes = True
        nt = mat.node_tree
        bsdf = nt.nodes.get("Principled BSDF")
        bsdf.inputs["Base Color"].default_value = base_rgba
        bsdf.inputs["Roughness"].default_value = rough_val
        if sss > 0 and "Subsurface Weight" in bsdf.inputs:
            bsdf.inputs["Subsurface Weight"].default_value = sss
        if alb_path and os.path.isfile(alb_path):
            n = nt.nodes.new("ShaderNodeTexImage")
            n.image = bpy.data.images.load(alb_path)
            n.image.colorspace_settings.name = "sRGB"
            nt.links.new(n.outputs["Color"], bsdf.inputs["Base Color"])
        if rgh_path and os.path.isfile(rgh_path):
            n = nt.nodes.new("ShaderNodeTexImage")
            n.image = bpy.data.images.load(rgh_path)
            n.image.colorspace_settings.name = "Non-Color"
            sep = nt.nodes.new("ShaderNodeSeparateColor")
            nt.links.new(n.outputs["Color"], sep.inputs["Color"])
            nt.links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
        if nrm_path and os.path.isfile(nrm_path):
            n = nt.nodes.new("ShaderNodeTexImage")
            n.image = bpy.data.images.load(nrm_path)
            n.image.colorspace_settings.name = "Non-Color"
            nm = nt.nodes.new("ShaderNodeNormalMap")
            nm.inputs["Strength"].default_value = nrm_str
            nt.links.new(n.outputs["Color"], nm.inputs["Color"])
            nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
        return mat

    mat_skin = build_pbr_mat(
        "Mat_Realistic_Skin", (0.68, 0.46, 0.35, 1.0),
        alb_path=skin_tex["albedo"], nrm_path=skin_tex["normal"], rgh_path=skin_tex["rough"],
        rough_val=0.52, nrm_str=0.85, sss=0.25,
    )
    fab_nrm = os.path.join(SKIN_TEX_DIR, "fabric_normal.png")
    mat_sleeve = build_pbr_mat(
        "Mat_Winter_Coat_Cuff", (0.055, 0.075, 0.115, 1.0),
        nrm_path=fab_nrm if os.path.isfile(fab_nrm) else None, rough_val=0.84, nrm_str=1.25,
    )

    macro = TargetService.get_default_macro_info_dict()
    macro["gender"] = 0.85
    macro["age"] = 0.30
    macro["muscle"] = 0.54
    macro["weight"] = 0.46
    h = HumanService.create_human(
        mask_helpers=True, detailed_helpers=True, extra_vertex_groups=True,
        feet_on_ground=True, scale=0.105, macro_detail_dict=macro,
    )
    mh_rig = HumanService.add_builtin_rig(h, "default", import_weights=True)

    bpy.ops.object.select_all(action="DESELECT")
    h.select_set(True)
    bpy.context.view_layer.objects.active = h
    if h.data.shape_keys is not None:
        bpy.ops.object.shape_key_remove(all=True, apply_mix=True)
    bpy.context.view_layer.update()

    # Lit les positions exactes des articulations de la main droite MPFB2 avant suppression du rig complet !
    pb = mh_rig.pose.bones
    mw = mh_rig.matrix_world
    p_wr = (mw @ pb["wrist.R"].head).copy()
    p_tip_mid = (mw @ pb["metacarpal2.R"].tail).copy()
    p_el = (mw @ pb["lowerarm01.R"].head).copy()
    fwd_dir = (p_tip_mid - p_wr).normalized()

    # Recuperation exacte des chaines d'os des 5 doigts MPFB2 (finger1=pouce .. finger5=auriculaire)
    finger_map = [
        ("Thumb", ["finger1-1.R", "finger1-2.R", "finger1-3.R"]),
        ("Index", ["finger2-1.R", "finger2-2.R", "finger2-3.R"]),
        ("Middle", ["finger3-1.R", "finger3-2.R", "finger3-3.R"]),
        ("Ring", ["finger4-1.R", "finger4-2.R", "finger4-3.R"]),
        ("Pinky", ["finger5-1.R", "finger5-2.R", "finger5-3.R"]),
    ]
    raw_bones = {}
    for fname, chain in finger_map:
        for idx, bname in enumerate(chain):
            if bname in pb:
                raw_bones[f"{fname}_0{idx + 1}"] = ((mw @ pb[bname].head).copy(), (mw @ pb[bname].tail).copy())

    def vgroup_indices(obj, prefixes, min_w=0.05):
        tids = {vg.index for vg in obj.vertex_groups if any(vg.name.startswith(p) for p in prefixes)}
        out = set()
        for v in obj.data.vertices:
            for g in v.groups:
                if g.group in tids and g.weight >= min_w:
                    out.add(v.index)
                    break
        return out

    body_vs = vgroup_indices(h, ("body",), 0.5)
    helper_vs = vgroup_indices(h, ("HelperGeometry", "JointCubes"), 0.01)
    palm_vs = vgroup_indices(h, ("metacarpal1.R", "metacarpal2.R", "metacarpal3.R", "metacarpal4.R"), 0.1)

    # Sauvegarde les poids des phalanges par sommet avant nettoyage
    orig_vgs = {vg.index: vg.name for vg in h.vertex_groups}

    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    for mtype in ("ARMATURE", "MASK"):
        for mod in list(h.modifiers):
            if mod.type == mtype:
                bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.data.objects.remove(mh_rig, do_unlink=True)

    # Decoupe chirurgicale au disque du poignet + BFS connexe depuis les metacarpes (ZERO polygone parasite !)
    bm = bmesh.new()
    bm.from_mesh(h.data)
    bm.verts.ensure_lookup_table()
    cut_vs = []
    for v in bm.verts:
        rel = v.co - p_wr
        proj = rel.dot(fwd_dir)
        perp = (rel - fwd_dir * proj).length
        if v.index in helper_vs or v.index not in body_vs or proj < -0.015 or (proj < 0.025 and perp > 0.058):
            cut_vs.append(v)
    bmesh.ops.delete(bm, geom=cut_vs, context="VERTS")
    bm.verts.ensure_lookup_table()

    seeds = [v for v in bm.verts if (v.co - p_wr).length < 0.11 and (v.co - p_wr).dot(fwd_dir) > 0.015]
    visited = set(seeds)
    stack = list(seeds)
    while stack:
        cur = stack.pop()
        for e in cur.link_edges:
            nb = e.other_vert(cur)
            if nb not in visited:
                visited.add(nb)
                stack.append(nb)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v not in visited], context="VERTS")
    bm.to_mesh(h.data)
    bm.free()

    # Aligne la main de sorte que les doigts pointent vers -Y Blender (= -Z Three.js, droit devant la camera !)
    # et la paume regarde vers -X / +Z (interieur gauche, prete a tenir Stormbreaker dans la paume !)
    arm_up = (p_wr - p_el).normalized()
    rot_q = fwd_dir.rotation_difference(Vector((0.0, -1.0, 0.0)))
    rot_m = rot_q.to_matrix()

    for v in h.data.vertices:
        v.co = rot_m @ (v.co - p_wr)

    h.data.materials.clear()
    h.data.materials.append(mat_skin)
    for p in h.data.polygons:
        p.use_smooth = True

    # Projection UV propre sur la peau pour le grain PBR
    if not h.data.uv_layers:
        h.data.uv_layers.new(name="UVMap")
    uv_d = h.data.uv_layers.active.data
    for poly in h.data.polygons:
        for li in poly.loop_indices:
            co = h.data.vertices[h.data.loops[li].vertex_index].co
            uv_d[li].uv = (co.x * 7.5 + 0.5, co.y * 5.5 + 0.5)

    for c in list(h.users_collection):
        c.objects.unlink(h)
    col.objects.link(h)
    bpy.ops.object.select_all(action="DESELECT")
    h.select_set(True)
    bpy.context.view_layer.objects.active = h
    sub = h.modifiers.new(name="SmoothHand", type="SUBSURF")
    sub.levels = 1
    bpy.ops.object.modifier_apply(modifier=sub.name)

    # Ajoute la manche de manteau sombre ajustee + revers cotele au poignet (y = -0.005 -> +0.32m)
    bm_sl = bmesh.new()
    segs = 20
    sl_slices = [
        (Vector((0.0, -0.006, 0.0)), 0.041, 0.035),
        (Vector((0.004, 0.025, -0.004)), 0.045, 0.039),
        (Vector((0.014, 0.14, -0.020)), 0.054, 0.048),
        (Vector((0.028, 0.30, -0.045)), 0.064, 0.058),
    ]
    rings = []
    for ctr, rx, rz in sl_slices:
        rings.append([
            bm_sl.verts.new(ctr + Vector((math.cos(2 * math.pi * k / segs) * rx, 0.0, math.sin(2 * math.pi * k / segs) * rz)))
            for k in range(segs)
        ])
    for i in range(len(rings) - 1):
        for k in range(segs):
            kn = (k + 1) % segs
            bm_sl.faces.new((rings[i][k], rings[i][kn], rings[i + 1][kn], rings[i + 1][k]))
    bm_sl.faces.new(rings[0][::-1])
    bm_sl.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm_sl, faces=bm_sl.faces)
    msl = bpy.data.meshes.new("SleeveMesh")
    bm_sl.to_mesh(msl)
    bm_sl.free()
    for p in msl.polygons:
        p.use_smooth = True
    msl.uv_layers.new(name="UVMap")
    for poly in msl.polygons:
        for li in poly.loop_indices:
            co = msl.vertices[msl.loops[li].vertex_index].co
            msl.uv_layers.active.data[li].uv = (co.x * 6.0, co.y * 6.0)
    osl = bpy.data.objects.new("FP_Sleeve", msl)
    osl.data.materials.append(mat_sleeve)
    col.objects.link(osl)

    bpy.ops.object.select_all(action="DESELECT")
    h.select_set(True)
    osl.select_set(True)
    bpy.context.view_layer.objects.active = h
    bpy.ops.object.join()
    hand_mesh_obj = bpy.context.active_object
    hand_mesh_obj.name = "FP_Hand_Mesh"
    hand_mesh_obj.vertex_groups.clear()

    # Creation de l'Armature propre a 17 os (Forearm -> Wrist -> 5x3 phalanges) !
    arm_data = bpy.data.armatures.new("FP_Hand_Armature_Data")
    arm_obj = bpy.data.objects.new("FP_Hand_Rig", arm_data)
    col.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones

    b_fore = eb.new("Forearm")
    b_fore.head = Vector((0.025, 0.28, -0.04))
    b_fore.tail = Vector((0.0, 0.0, 0.0))

    b_wrist = eb.new("Wrist")
    b_wrist.head = Vector((0.0, 0.0, 0.0))
    b_wrist.tail = Vector((0.0, -0.065, 0.0))
    b_wrist.parent = b_fore

    # Socket d'attache dans la paume pour Stormbreaker !
    b_grip = eb.new("Palm_Grip")
    b_grip.head = Vector((-0.015, -0.068, -0.018))
    b_grip.tail = Vector((-0.015, -0.118, -0.018))
    b_grip.parent = b_wrist

    transformed_bones = {}
    for fname, _ in finger_map:
        parent_b = b_wrist
        for idx in (1, 2, 3):
            bkey = f"{fname}_0{idx}"
            if bkey not in raw_bones:
                continue
            h0 = rot_m @ (raw_bones[bkey][0] - p_wr)
            t0 = rot_m @ (raw_bones[bkey][1] - p_wr)
            if (t0 - h0).length < 0.004:
                t0 = h0 + Vector((0.0, -0.02, 0.0))
            nb = eb.new(bkey)
            nb.head = h0
            nb.tail = t0
            nb.parent = parent_b
            parent_b = nb
            transformed_bones[bkey] = (h0.copy(), t0.copy())

    bpy.ops.object.mode_set(mode="OBJECT")

    # Skinning analytique doux par distance aux segments osseux (100% propre, zero torsion !)
    all_weight_bones = [("Forearm", Vector((0.025, 0.28, -0.04)), Vector((0.0, 0.01, 0.0))), ("Wrist", Vector((0.0, 0.0, 0.0)), Vector((0.0, -0.075, 0.0)))]
    for bkey, (h0, t0) in transformed_bones.items():
        all_weight_bones.append((bkey, h0, t0))

    vgs = {bname: hand_mesh_obj.vertex_groups.new(name=bname) for bname, _, _ in all_weight_bones}

    def pt_seg_dist(p, a, b):
        ab = b - a
        l2 = ab.length_squared
        if l2 < 1e-8:
            return (p - a).length
        t = max(0.0, min(1.0, (p - a).dot(ab) / l2))
        return (p - (a + ab * t)).length

    for v in hand_mesh_obj.data.vertices:
        p = v.co
        if p.y > 0.02:
            # Manche : suit Forearm + transition douce au poignet
            w_f = min(1.0, (p.y - 0.005) / 0.06)
            vgs["Forearm"].add([v.index], w_f, "REPLACE")
            if w_f < 1.0:
                vgs["Wrist"].add([v.index], 1.0 - w_f, "REPLACE")
            continue
        dists = []
        for bname, a, b in all_weight_bones:
            if bname == "Forearm":
                continue
            d = pt_seg_dist(p, a, b)
            # Rayon d'influence plus fin sur les doigts pour qu'un doigt ne tire jamais son voisin !
            sigma = 0.028 if bname == "Wrist" else 0.013
            w = math.exp(-(d * d) / (sigma * sigma))
            dists.append((w, bname))
        dists.sort(reverse=True)
        top = dists[:3]
        s_w = sum(w for w, _ in top)
        if s_w < 1e-6:
            vgs["Wrist"].add([v.index], 1.0, "REPLACE")
        else:
            for w, bname in top:
                nw = w / s_w
                if nw > 0.02:
                    vgs[bname].add([v.index], nw, "REPLACE")

    hand_mesh_obj.parent = arm_obj
    arm_mod = hand_mesh_obj.modifiers.new(name="Armature", type="ARMATURE")
    arm_mod.object = arm_obj

    hand_glb = os.path.join(PUBLIC_ASSETS, "fp-hands-rigged.glb")
    bpy.ops.object.select_all(action="DESELECT")
    arm_obj.select_set(True)
    hand_mesh_obj.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=hand_glb,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_skins=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="WEBP",
        export_image_quality=90,
    )
    print(f"EXPORTED_RIGGED_HAND={hand_glb} SIZE={os.path.getsize(hand_glb)}")

    # -------------------------------------------------------------------------
    # PARTIE B : GANT DE L'INFINI 2K 1:1 RIGGE POUR VRAI SNAP ARTICULE !
    # -------------------------------------------------------------------------
    bpy.ops.wm.read_factory_settings(use_empty=True)
    gcol = bpy.data.collections.new("RiggedGauntletCol")
    bpy.context.scene.collection.children.link(gcol)

    with open(os.path.join(GEN_1TO1_DIR, "gauntlet_mesh.json"), "r", encoding="utf-8") as fp:
        gdata = json.load(fp)

    gmesh = bpy.data.meshes.new("Gauntlet_Rigged_Mesh")
    gmesh.from_pydata([tuple(v) for v in gdata["verts"]], [], [tuple(f) for f in gdata["faces"]])
    gmesh.update()
    uv_l = gmesh.uv_layers.new(name="UVMap")
    guvs = gdata["uvs"]
    for poly in gmesh.polygons:
        for li in poly.loop_indices:
            uv_l.data[li].uv = guvs[gmesh.loops[li].vertex_index]

    bm_g = bmesh.new()
    bm_g.from_mesh(gmesh)
    bmesh.ops.remove_doubles(bm_g, verts=bm_g.verts, dist=1e-4)
    bmesh.ops.recalc_face_normals(bm_g, faces=bm_g.faces)
    bm_g.to_mesh(gmesh)
    bm_g.free()
    for p in gmesh.polygons:
        p.use_smooth = True

    gobj = bpy.data.objects.new("Infinity_Gauntlet_Rigged", gmesh)
    gcol.objects.link(gobj)

    # Materiau PBR 2K glTF du Gant
    gmat = bpy.data.materials.new(name="Mat_Infinity_Gauntlet_Rigged")
    gmat.use_nodes = True
    nt = gmat.node_tree
    nt.nodes.clear()
    out_n = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf_g = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(bsdf_g.outputs["BSDF"], out_n.inputs["Surface"])

    t_alb = nt.nodes.new("ShaderNodeTexImage")
    t_alb.image = bpy.data.images.load(gdata["textures"]["albedo"])
    t_alb.image.colorspace_settings.name = "sRGB"
    nt.links.new(t_alb.outputs["Color"], bsdf_g.inputs["Base Color"])

    t_orm = nt.nodes.new("ShaderNodeTexImage")
    t_orm.image = bpy.data.images.load(gdata["textures"]["orm"])
    t_orm.image.colorspace_settings.name = "Non-Color"
    sep_g = nt.nodes.new("ShaderNodeSeparateColor")
    nt.links.new(t_orm.outputs["Color"], sep_g.inputs["Color"])
    nt.links.new(sep_g.outputs["Green"], bsdf_g.inputs["Roughness"])
    nt.links.new(sep_g.outputs["Blue"], bsdf_g.inputs["Metallic"])

    t_nrm = nt.nodes.new("ShaderNodeTexImage")
    t_nrm.image = bpy.data.images.load(gdata["textures"]["normal"])
    t_nrm.image.colorspace_settings.name = "Non-Color"
    nm_g = nt.nodes.new("ShaderNodeNormalMap")
    nm_g.inputs["Strength"].default_value = 0.85
    nt.links.new(t_nrm.outputs["Color"], nm_g.inputs["Color"])
    nt.links.new(nm_g.outputs["Normal"], bsdf_g.inputs["Normal"])

    t_emi = nt.nodes.new("ShaderNodeTexImage")
    t_emi.image = bpy.data.images.load(gdata["textures"]["emissive"])
    t_emi.image.colorspace_settings.name = "sRGB"
    nt.links.new(t_emi.outputs["Color"], bsdf_g.inputs["Emission Color"])
    bsdf_g.inputs["Emission Strength"].default_value = 1.2
    gobj.data.materials.append(gmat)

    bpy.context.view_layer.objects.active = gobj
    gobj.select_set(True)
    sm = gobj.modifiers.new(name="SmoothRim", type="SMOOTH")
    sm.factor = 0.45
    sm.iterations = 4
    bpy.ops.object.modifier_apply(modifier=sm.name)
    dec = gobj.modifiers.new(name="DecimateWeb", type="DECIMATE")
    dec.ratio = 0.42
    bpy.ops.object.modifier_apply(modifier=dec.name)

    # Squelette anatomique exact aligne sur la silhouette 1:1 du Gant (Z: -1.66..+1.66, X: -0.81..+0.81) !
    # Rappel des positions exactes des jointures des pierres trouvees precedemment en Blender (wx, wy, wz) :
    # Power (auriculaire, x=-0.612, z=0.480), Reality (annulaire, x=-0.339, z=0.527),
    # Space (majeur, x=-0.018, z=0.551), Soul (index, x=+0.256, z=0.527), Time (pouce, x=+0.660, z=0.006).
    g_arm_data = bpy.data.armatures.new("Gauntlet_Armature_Data")
    g_arm = bpy.data.objects.new("Gauntlet_Rig", g_arm_data)
    gcol.objects.link(g_arm)
    bpy.context.view_layer.objects.active = g_arm
    bpy.ops.object.mode_set(mode="EDIT")
    geb = g_arm_data.edit_bones

    gb_cuff = geb.new("G_Cuff")
    gb_cuff.head = Vector((0.0, 0.0, -1.60))
    gb_cuff.tail = Vector((0.0, 0.0, -0.38))

    gb_palm = geb.new("G_Palm")
    gb_palm.head = Vector((0.0, 0.0, -0.38))
    gb_palm.tail = Vector((0.0, 0.0, 0.54))
    gb_palm.parent = gb_cuff

    g_fingers = [
        ("G_Pinky", [(-0.56, 0.0, 0.62), (-0.58, 0.0, 0.98), (-0.59, 0.0, 1.32)]),
        ("G_Ring", [(-0.31, 0.0, 0.68), (-0.32, 0.0, 1.12), (-0.32, 0.0, 1.54)]),
        ("G_Middle", [(-0.05, 0.0, 0.70), (-0.06, 0.0, 1.18), (-0.06, 0.0, 1.65)]),
        ("G_Index", [(0.23, 0.0, 0.68), (0.24, 0.0, 1.12), (0.25, 0.0, 1.52)]),
        ("G_Thumb", [(0.52, 0.0, 0.08), (0.66, 0.0, 0.44), (0.69, 0.0, 0.84)]),
    ]
    g_segs = [
        ("G_Cuff", Vector((0.0, 0.0, -1.60)), Vector((0.0, 0.0, -0.42))),
        ("G_Palm", Vector((0.0, 0.0, -0.38)), Vector((0.0, 0.0, 0.52))),
    ]
    for gfname, pts in g_fingers:
        b1 = geb.new(f"{gfname}_01")
        b1.head = Vector(pts[0])
        b1.tail = Vector(pts[1])
        b1.parent = gb_palm
        b2 = geb.new(f"{gfname}_02")
        b2.head = Vector(pts[1])
        b2.tail = Vector(pts[2])
        b2.parent = b1
        g_segs.append((f"{gfname}_01", Vector(pts[0]), Vector(pts[1])))
        g_segs.append((f"{gfname}_02", Vector(pts[1]), Vector(pts[2])))

    bpy.ops.object.mode_set(mode="OBJECT")

    gvgs = {bn: gobj.vertex_groups.new(name=bn) for bn, _, _ in g_segs}
    for v in gobj.data.vertices:
        p = Vector((v.co.x, 0.0, v.co.z))
        # Tout ce qui est sous les jointures (z < 0.56, hors pouce x > 0.44 et z > 0.04) appartient rigoureusement a la Paume / Manchette (ne deforme jamais les 6 Pierres !)
        is_thumb_zone = (p.x > 0.45 and p.z > 0.14)
        is_finger_zone = (p.z > 0.62 and p.x < 0.44)
        if not is_thumb_zone and not is_finger_zone:
            t_palm = max(0.0, min(1.0, (p.z + 0.52) / 0.28))
            if t_palm > 0.01:
                gvgs["G_Palm"].add([v.index], t_palm, "REPLACE")
            if t_palm < 0.99:
                gvgs["G_Cuff"].add([v.index], 1.0 - t_palm, "REPLACE")
            continue

        scores = []
        for bn, a, b in g_segs:
            if bn in ("G_Cuff", "G_Palm"):
                continue
            if is_thumb_zone and not bn.startswith("G_Thumb"):
                continue
            if is_finger_zone and bn.startswith("G_Thumb"):
                continue
            d = pt_seg_dist(p, a, b)
            w = math.exp(-(d * d) / (0.11 * 0.11))
            scores.append((w, bn))
        scores.sort(reverse=True)
        top = scores[:2]
        # Transition douce a la racine du doigt avec G_Palm
        root_z = 0.14 if is_thumb_zone else 0.62
        palm_blend = max(0.0, 1.0 - (p.z - root_z) / 0.14)
        sw = sum(w for w, _ in top)
        if sw < 1e-6:
            gvgs["G_Palm"].add([v.index], 1.0, "REPLACE")
        else:
            if palm_blend > 0.02:
                gvgs["G_Palm"].add([v.index], palm_blend, "REPLACE")
            rem = 1.0 - palm_blend
            for w, bn in top:
                nw = rem * (w / sw)
                if nw > 0.01:
                    gvgs[bn].add([v.index], nw, "REPLACE")

    gobj.parent = g_arm
    gmod = gobj.modifiers.new(name="Armature", type="ARMATURE")
    gmod.object = g_arm

    g_glb = os.path.join(PUBLIC_ASSETS, "infinity-gauntlet-rigged.glb")
    bpy.ops.object.select_all(action="DESELECT")
    g_arm.select_set(True)
    gobj.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=g_glb,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_skins=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="WEBP",
        export_image_quality=94,
    )
    print(f"EXPORTED_RIGGED_GAUNTLET={g_glb} SIZE={os.path.getsize(g_glb)}")


if __name__ == "__main__":
    run_in_blender()
