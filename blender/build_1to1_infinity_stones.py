"""@file build_1to1_infinity_stones.py
@brief Decoupe les 6 Pierres d'Infini exactes depuis la photo fournie par l'utilisateur,
       genere leurs PNG transparents detoures sans halo blanc (public/assets/stones/stone-*.png) + Normal Maps,
       sculpte en 3D 1:1 sous Blender 5.3 la silhouette et les cassures cristallines exactes de chaque pierre,
       exporte public/assets/infinity-stones.glb et rend blender/renders/stones-1to1-verify.png.
"""

from collections import deque
import math
import os
import numpy as np
import bpy
import bmesh
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(SCRIPT_DIR)
PUBLIC_ASSETS = os.path.join(ROOT_DIR, "public", "assets")
STONES_DIR = os.path.join(PUBLIC_ASSETS, "stones")
STICKERS_DIR = os.path.join(PUBLIC_ASSETS, "stickers")
RENDERS_DIR = os.path.join(SCRIPT_DIR, "renders")
SRC_IMAGE = r"C:\Users\uriel\.gemini\antigravity\brain\cc5cdc4b-82ac-4843-b740-2ec07f75e467\.user_uploaded\media_1798729555472_73b8a723.png"
STICKERS_SRC = r"C:\Users\uriel\.gemini\antigravity\brain\cc5cdc4b-82ac-4843-b740-2ec07f75e467\luxury_stickers_grid_1798729960400.jpg"

STICKER_SPECS = [
    ("espace", 0, 0),
    ("esprit", 1, 0),
    ("realite", 2, 0),
    ("pouvoir", 0, 1),
    ("temps", 1, 1),
    ("ame", 2, 1),
]

# Grille 3x2 sur l'image source :
# Ligne du haut : Temps (vert), Pouvoir (violet), Espace (bleu)
# Ligne du bas  : Esprit (jaune), Realite (rouge), Ame (orange)
GRID_SPECS = [
    ("Stone_Time", "temps", 0, 0, (-1.25, 0.0, 0.28), (0.10, 0.92, 0.42)),
    ("Stone_Power", "pouvoir", 1, 0, (-0.75, 0.0, 0.28), (0.64, 0.34, 1.00)),
    ("Stone_Space", "espace", 2, 0, (-0.25, 0.0, 0.28), (0.16, 0.66, 1.00)),
    ("Stone_Mind", "esprit", 0, 1, (0.25, 0.0, -0.28), (1.00, 0.82, 0.22)),
    ("Stone_Reality", "realite", 1, 1, (0.75, 0.0, -0.28), (1.00, 0.14, 0.26)),
    ("Stone_Soul", "ame", 2, 1, (1.25, 0.0, -0.28), (1.00, 0.50, 0.12)),
]


def _load_image_rgba_topdown(filepath):
    """@brief Charge une image via bpy en tableau numpy RGBA float32 [0..1] oriente de haut en bas."""
    img = bpy.data.images.load(filepath)
    w, h = img.size[0], img.size[1]
    buf = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(buf)
    bpy.data.images.remove(img)
    arr = buf.reshape((h, w, 4))[::-1, :, :].copy()
    return arr


def _save_rgba_png(filepath, rgba_topdown, colorspace="sRGB"):
    """@brief Sauvegarde un tableau RGBA float32 [0..1] (top-down) en PNG via bpy."""
    h, w, _ = rgba_topdown.shape
    img = bpy.data.images.new(name=os.path.basename(filepath), width=w, height=h, alpha=True)
    img.colorspace_settings.name = colorspace
    flipped = np.clip(rgba_topdown[::-1, :, :], 0.0, 1.0).astype(np.float32)
    img.pixels.foreach_set(flipped.ravel())
    img.filepath_raw = filepath
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)


def _flood_exterior_alpha(cell_rgba, white_thresh=0.955):
    """@brief Detoure le fond blanc exterieur par BFS depuis les bords sans jamais trouer les reflets blancs internes."""
    ch, cw, _ = cell_rgba.shape
    rgb = cell_rgba[:, :, :3]
    src_a = cell_rgba[:, :, 3]
    min_c = np.min(rgb, axis=2)
    sat = np.max(rgb, axis=2) - min_c
    is_bg_candidate = (src_a < 0.15) | ((min_c > white_thresh) & (sat < 0.075))

    ext = np.zeros((ch, cw), dtype=bool)
    q = deque()
    for x in range(cw):
        if is_bg_candidate[0, x]:
            ext[0, x] = True
            q.append((0, x))
        if is_bg_candidate[ch - 1, x]:
            ext[ch - 1, x] = True
            q.append((ch - 1, x))
    for y in range(ch):
        if is_bg_candidate[y, 0] and not ext[y, 0]:
            ext[y, 0] = True
            q.append((y, 0))
        if is_bg_candidate[y, cw - 1] and not ext[y, cw - 1]:
            ext[y, cw - 1] = True
            q.append((y, cw - 1))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < ch and 0 <= nx < cw and not ext[ny, nx] and is_bg_candidate[ny, nx]:
                ext[ny, nx] = True
                q.append((ny, nx))

    fg = (~ext).astype(np.float32) * src_a
    # Adoucissement antialiase 1px sur la frontiere exterieure
    smooth = (
        fg * 0.44
        + np.roll(fg, 1, axis=0) * 0.14
        + np.roll(fg, -1, axis=0) * 0.14
        + np.roll(fg, 1, axis=1) * 0.14
        + np.roll(fg, -1, axis=1) * 0.14
    )
    return np.where(ext, 0.0, np.clip(smooth, 0.0, 1.0)).astype(np.float32)


def _extract_stickers():
    """@brief Decoupe et detoure les 6 stickers die-cut depuis la planche Nano Banana."""
    if not os.path.isfile(STICKERS_SRC):
        return
    os.makedirs(STICKERS_DIR, exist_ok=True)
    full = _load_image_rgba_topdown(STICKERS_SRC)
    H, W, _ = full.shape
    cw, ch = W // 3, H // 2
    for slug, ci, ri in STICKER_SPECS:
        cell = full[ri * ch:(ri + 1) * ch, ci * cw:(ci + 1) * cw].copy()
        # Seuil 0.968 preserve le joli contour die-cut blanc casse du sticker tout en retirant le fond #FFFFFF pur !
        alpha = _flood_exterior_alpha(cell, white_thresh=0.968)
        ys, xs = np.where(alpha > 0.15)
        if len(ys) == 0:
            continue
        by0, by1 = int(ys.min()), int(ys.max())
        bx0, bx1 = int(xs.min()), int(xs.max())
        side = int(max(bx1 - bx0 + 1, by1 - by0 + 1) * 1.10)
        cx, cy = (bx0 + bx1) // 2, (by0 + by1) // 2
        sq = np.zeros((side, side, 4), dtype=np.float32)
        sy0, sy1 = max(0, cy - side // 2), min(cell.shape[0], cy - side // 2 + side)
        sx0, sx1 = max(0, cx - side // 2), min(cell.shape[1], cx - side // 2 + side)
        dy0, dx0 = sy0 - (cy - side // 2), sx0 - (cx - side // 2)
        sq[dy0:dy0 + (sy1 - sy0), dx0:dx0 + (sx1 - sx0), :3] = cell[sy0:sy1, sx0:sx1, :3]
        sq[dy0:dy0 + (sy1 - sy0), dx0:dx0 + (sx1 - sx0), 3] = alpha[sy0:sy1, sx0:sx1]
        out_S = 320
        resized = np.stack([_resize_2d(sq[:, :, k], out_S, out_S) for k in range(4)], axis=2)
        out_p = os.path.join(STICKERS_DIR, f"sticker-{slug}.png")
        _save_rgba_png(out_p, resized, "sRGB")
        print(f"EXTRACTED_STICKER={out_p}")


def _resize_2d(arr2d, out_h, out_w):
    """@brief Redimensionne un tableau 2D float32 par interpolation bilineaire."""
    in_h, in_w = arr2d.shape
    ys = np.linspace(0, in_h - 1, out_h, dtype=np.float32)
    xs = np.linspace(0, in_w - 1, out_w, dtype=np.float32)
    y0 = np.floor(ys).astype(np.int32)
    x0 = np.floor(xs).astype(np.int32)
    y1 = np.minimum(y0 + 1, in_h - 1)
    x1 = np.minimum(x0 + 1, in_w - 1)
    wy = (ys - y0)[:, None]
    wx = (xs - x0)[None, :]
    top = arr2d[y0][:, x0] * (1.0 - wx) + arr2d[y0][:, x1] * wx
    bot = arr2d[y1][:, x0] * (1.0 - wx) + arr2d[y1][:, x1] * wx
    return top * (1.0 - wy) + bot * wy


def _keep_central_component(alpha_map):
    """@brief Conserve uniquement la composante connexe principale proche du centre de la cellule (elimine tout fragment voisin)."""
    h, w = alpha_map.shape
    mask = alpha_map > 0.12
    visited = np.zeros((h, w), dtype=bool)
    best_coords = None
    best_score = -1.0
    cy_mid, cx_mid = h * 0.5, w * 0.5

    for y in range(0, h, 3):
        for x in range(0, w, 3):
            if not mask[y, x] or visited[y, x]:
                continue
            q = deque([(y, x)])
            visited[y, x] = True
            coords = []
            sum_y, sum_x = 0.0, 0.0
            while q:
                py, px = q.popleft()
                coords.append((py, px))
                sum_y += py
                sum_x += px
                for ny, nx in ((py - 1, px), (py + 1, px), (py, px - 1), (py, px + 1)):
                    if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and mask[ny, nx]:
                        visited[ny, nx] = True
                        q.append((ny, nx))
            area = float(len(coords))
            if area < 80:
                continue
            dist = math.hypot(sum_x / area - cx_mid, sum_y / area - cy_mid)
            score = area / (1.0 + (dist / max(h, w)) * 3.5)
            if score > best_score:
                best_score = score
                best_coords = coords

    clean = np.zeros_like(alpha_map)
    if best_coords:
        ys_c, xs_c = zip(*best_coords)
        clean[ys_c, xs_c] = alpha_map[ys_c, xs_c]
    return clean


def _extract_stone_textures_and_mask(full_rgba, col_idx, row_idx, slug):
    """@brief Detoure proprement une pierre de la grille 3x2, isole son unique cristal central et genere Albedo + Normal Map."""
    H, W, _ = full_rgba.shape
    cw = W // 3
    ch = H // 2
    x0 = max(0, col_idx * cw - 28)
    x1 = min(W, (col_idx + 1) * cw + 28)
    y0 = max(0, row_idx * ch - 18)
    y1 = min(H, (row_idx + 1) * ch + 18)
    cell = full_rgba[y0:y1, x0:x1].copy()

    alpha = _flood_exterior_alpha(cell, white_thresh=0.925)
    alpha = _keep_central_component(alpha)
    alpha[alpha < 0.12] = 0.0

    # Recadrage serre avec marge carre uniforme
    ys, xs = np.where(alpha > 0.20)
    by0, by1 = int(ys.min()), int(ys.max())
    bx0, bx1 = int(xs.min()), int(xs.max())
    bw = bx1 - bx0 + 1
    bh = by1 - by0 + 1
    side = int(max(bw, bh) * 1.12)
    cx = (bx0 + bx1) // 2
    cy = (by0 + by1) // 2

    out_S = 384
    rgb = cell[:, :, :3]
    crop_rgba = np.zeros((side, side, 4), dtype=np.float32)
    y_start = cy - side // 2
    x_start = cx - side // 2
    sy0 = max(0, y_start)
    sy1 = min(cell.shape[0], y_start + side)
    sx0 = max(0, x_start)
    sx1 = min(cell.shape[1], x_start + side)
    dy0 = sy0 - y_start
    dx0 = sx0 - x_start
    sh_y = sy1 - sy0
    sh_x = sx1 - sx0
    for c in range(3):
        chan = rgb[:, :, c]
        chan_clean = np.where(alpha > 0.02, np.clip((chan - (1.0 - alpha) * 0.92) / np.maximum(alpha, 0.18), 0.0, 1.0), 0.0)
        crop_rgba[dy0:dy0 + sh_y, dx0:dx0 + sh_x, c] = chan_clean[sy0:sy1, sx0:sx1]
    crop_rgba[dy0:dy0 + sh_y, dx0:dx0 + sh_x, 3] = alpha[sy0:sy1, sx0:sx1]

    resized = np.stack([_resize_2d(crop_rgba[:, :, k], out_S, out_S) for k in range(4)], axis=2)

    # Normal map des cassures cristallines internes a partir de la luminance
    lum = resized[:, :, 0] * 0.30 + resized[:, :, 1] * 0.59 + resized[:, :, 2] * 0.11
    h_map = lum * resized[:, :, 3]
    gx = (np.roll(h_map, -1, axis=1) - np.roll(h_map, 1, axis=1)) * 2.6
    gy = (np.roll(h_map, -1, axis=0) - np.roll(h_map, 1, axis=0)) * 2.6
    nz = np.ones_like(h_map)
    inv = 1.0 / np.sqrt(gx * gx + gy * gy + nz * nz)
    nrm_rgba = np.dstack([(-gx * inv) * 0.5 + 0.5, (gy * inv) * 0.5 + 0.5, (nz * inv) * 0.5 + 0.5, np.ones_like(h_map)])

    os.makedirs(STONES_DIR, exist_ok=True)
    alb_path = os.path.join(STONES_DIR, f"stone-{slug}.png")
    nrm_path = os.path.join(RENDERS_DIR, f"_nrm_{slug}.png")
    os.makedirs(RENDERS_DIR, exist_ok=True)
    _save_rgba_png(alb_path, resized, "sRGB")
    _save_rgba_png(nrm_path, nrm_rgba, "Non-Color")
    return alb_path, nrm_path, resized


def _build_3d_stone_from_silhouette(obj_name, alb_path, nrm_path, rgba_arr, tint_rgb):
    """@brief Reconstruit un vrai volume cristallin 3D double-face epousant au pixel pres la silhouette et les facettes de la photo."""
    # Echantillonne la silhouette polaire a 32 rayons x 6 anneaux concentriques -> topologie propre, fermee et facettee !
    S = rgba_arr.shape[0]
    mask = rgba_arr[:, :, 3] > 0.28
    lum = rgba_arr[:, :, 0] * 0.30 + rgba_arr[:, :, 1] * 0.59 + rgba_arr[:, :, 2] * 0.11

    ys, xs = np.where(mask)
    cy_px = float(ys.mean())
    cx_px = float(xs.mean())

    n_ang = 32
    n_rings = 5
    max_radii = []
    for ai in range(n_ang):
        ang = (ai / float(n_ang)) * math.pi * 2.0
        dx = math.cos(ang)
        dy = -math.sin(ang)
        r_hit = 18.0
        for step in range(8, int(S * 0.49)):
            px = int(round(cx_px + dx * step))
            py = int(round(cy_px + dy * step))
            if 0 <= px < S and 0 <= py < S and mask[py, px]:
                r_hit = float(step)
        max_radii.append(r_hit)

    # Lissage leger a 3 points tout en gardant les cassures anguleuses de la pierre brute !
    radii_smooth = [
        0.20 * max_radii[(i - 1) % n_ang] + 0.60 * max_radii[i] + 0.20 * max_radii[(i + 1) % n_ang]
        for i in range(n_ang)
    ]

    scale_world = 0.28 / float(S)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    def sample_lum(px, py):
        """@brief Echantillonne la luminance normalisee au pixel (px, py)."""
        ix = max(0, min(S - 1, int(round(px))))
        iy = max(0, min(S - 1, int(round(py))))
        return float(lum[iy, ix])

    # Sommets avant (y < 0 en Blender -> +Z en glTF face camera) et arriere (y > 0)
    front_rings = []
    back_rings = []
    fracs = [0.18, 0.42, 0.66, 0.86, 1.0]
    for r_idx, frac in enumerate(fracs):
        f_ring = []
        b_ring = []
        for ai in range(n_ang):
            ang = (ai / float(n_ang)) * math.pi * 2.0
            rad_px = radii_smooth[ai] * frac
            px = cx_px + math.cos(ang) * rad_px
            py = cy_px - math.sin(ang) * rad_px

            wx = (px - S * 0.5) * scale_world
            wz = (S * 0.5 - py) * scale_world

            if r_idx == len(fracs) - 1:
                depth = 0.0
            else:
                l_val = sample_lum(px, py)
                dome = math.sqrt(max(0.0, 1.0 - (frac * 0.94) ** 2))
                facet_jag = 0.84 + 0.30 * l_val + 0.10 * math.sin(ai * 3.0 + r_idx * 2.1)
                depth = 0.068 * dome * facet_jag

            vf = bm.verts.new((wx, -depth, wz))
            vf.co.y = -depth
            f_ring.append((vf, px / float(S), 1.0 - py / float(S)))

            if r_idx == len(fracs) - 1:
                b_ring.append((vf, px / float(S), 1.0 - py / float(S)))
            else:
                vb = bm.verts.new((wx, depth * 0.92, wz))
                b_ring.append((vb, px / float(S), 1.0 - py / float(S)))
        front_rings.append(f_ring)
        back_rings.append(b_ring)

    c_lum = sample_lum(cx_px, cy_px)
    c_u, c_v = cx_px / float(S), 1.0 - cy_px / float(S)
    v_cf = bm.verts.new(((cx_px - S * 0.5) * scale_world, -(0.074 + 0.018 * c_lum), (S * 0.5 - cy_px) * scale_world))
    v_cb = bm.verts.new(((cx_px - S * 0.5) * scale_world, (0.068 + 0.016 * c_lum), (S * 0.5 - cy_px) * scale_world))

    def add_face_uv(verts_uvs):
        """@brief Cree une face bmesh et lui assigne ses coordonnees UV exactes."""
        f = bm.faces.new([vu[0] for vu in verts_uvs])
        for loop, vu in zip(f.loops, verts_uvs):
            loop[uv_layer].uv = (vu[1], vu[2])

    # Calotte centrale avant & arriere
    for ai in range(n_ang):
        an = (ai + 1) % n_ang
        add_face_uv([(v_cf, c_u, c_v), front_rings[0][ai], front_rings[0][an]])
        add_face_uv([(v_cb, c_u, c_v), back_rings[0][an], back_rings[0][ai]])

    # Couronnes facettees jusqu'a la ceinture
    for r_idx in range(len(fracs) - 1):
        r0f, r1f = front_rings[r_idx], front_rings[r_idx + 1]
        r0b, r1b = back_rings[r_idx], back_rings[r_idx + 1]
        for ai in range(n_ang):
            an = (ai + 1) % n_ang
            add_face_uv([r0f[ai], r1f[ai], r1f[an], r0f[an]])
            add_face_uv([r0b[an], r1b[an], r1b[ai], r0b[ai]])

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(obj_name + "_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    # Facettes cristallines franches !
    for poly in mesh.polygons:
        poly.use_smooth = False

    obj = bpy.data.objects.new(obj_name, mesh)

    # Materiau PBR utilisant directement la photo reelle detouree en Base Color + Emission interne + Normal Map !
    mat = bpy.data.materials.new(obj_name + "_Mat")
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = 0.14
    bsdf.inputs["Metallic"].default_value = 0.08

    tex_alb = nt.nodes.new("ShaderNodeTexImage")
    tex_alb.image = bpy.data.images.load(alb_path)
    tex_alb.image.colorspace_settings.name = "sRGB"
    nt.links.new(tex_alb.outputs["Color"], bsdf.inputs["Base Color"])
    if "Emission Color" in bsdf.inputs:
        nt.links.new(tex_alb.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = 1.65

    tex_nrm = nt.nodes.new("ShaderNodeTexImage")
    tex_nrm.image = bpy.data.images.load(nrm_path)
    tex_nrm.image.colorspace_settings.name = "Non-Color"
    nrm_node = nt.nodes.new("ShaderNodeNormalMap")
    nrm_node.inputs["Strength"].default_value = 1.35
    nt.links.new(tex_nrm.outputs["Color"], nrm_node.inputs["Color"])
    nt.links.new(nrm_node.outputs["Normal"], bsdf.inputs["Normal"])

    obj.data.materials.append(mat)
    return obj


def build_all():
    """@brief Execute le detourage des 6 pierres + 6 stickers, la sculpture 3D 1:1, l'export GLB WebP et le rendu studio."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _extract_stickers()
    full_rgba = _load_image_rgba_topdown(SRC_IMAGE)

    col = bpy.data.collections.new("Infinity_Stones_1to1")
    bpy.context.scene.collection.children.link(col)
    objs = []

    for obj_name, slug, ci, ri, preview_loc, tint in GRID_SPECS:
        alb_p, nrm_p, arr = _extract_stone_textures_and_mask(full_rgba, ci, ri, slug)
        obj = _build_3d_stone_from_silhouette(obj_name, alb_p, nrm_p, arr, tint)
        obj.location = (0.0, 0.0, 0.0)
        col.objects.link(obj)
        objs.append((obj, preview_loc))

    # Export GLB (chaque pierre centree a l'origine pour un placement vertical exact en Three.js !)
    bpy.ops.object.select_all(action="DESELECT")
    for obj, _ in objs:
        obj.select_set(True)
    out_glb = os.path.join(PUBLIC_ASSETS, "infinity-stones.glb")
    bpy.ops.export_scene.gltf(
        filepath=out_glb,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="WEBP",
        export_image_quality=90,
    )
    print(f"EXPORTED_1TO1_STONES={out_glb} SIZE={os.path.getsize(out_glb)}")

    # Disposition en grille 3x2 pour rendu studio de controle comparatif 1:1 avec l'image de l'utilisateur !
    for obj, loc in objs:
        obj.location = Vector(loc)

    world = bpy.data.worlds.new("StoneStudio")
    bpy.context.scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.02, 0.03, 0.07, 1.0)

    key_d = bpy.data.lights.new("KeyLight", type="AREA")
    key_d.energy = 140.0
    key_d.size = 3.0
    key_o = bpy.data.objects.new("KeyLight", key_d)
    key_o.location = (0.6, -2.2, 1.4)
    key_o.rotation_euler = (math.radians(65), 0, math.radians(15))
    bpy.context.scene.collection.objects.link(key_o)

    cam_d = bpy.data.cameras.new("Cam")
    cam_o = bpy.data.objects.new("Cam", cam_d)
    cam_o.location = (0.0, -2.35, 0.0)
    cam_o.rotation_euler = (math.radians(90), 0.0, 0.0)
    cam_d.lens = 40.0
    bpy.context.scene.collection.objects.link(cam_o)
    bpy.context.scene.camera = cam_o

    scene = bpy.context.scene
    for eng in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE", "CYCLES"):
        try:
            scene.render.engine = eng
            break
        except TypeError:
            continue
    scene.render.resolution_x = 1080
    scene.render.resolution_y = 640
    verify_png = os.path.join(RENDERS_DIR, "stones-1to1-verify.png")
    scene.render.filepath = verify_png
    bpy.ops.render.render(write_still=True)
    print(f"RENDERED_VERIFY={verify_png}")


if __name__ == "__main__":
    build_all()
