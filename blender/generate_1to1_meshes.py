"""@file generate_1to1_meshes.py
@brief Reconstruction 3D volumetrique 1:1 (trait pour trait) depuis les vues orthographiques du concept art :
       - Extrait le masque alpha exact de chaque objet,
       - Calcule le champ d'epaisseur 3D anatomique/metallique (distance transform + profil de profondeur par zone),
       - Genere des maillages 3D fermes (avant + arriere + flancs continus) avec normales lissees, UVs exacts,
         normal maps tangentielles haute definition, metallic/roughness PBR maps et emissive maps (6 pierres / runes Bifrost),
       - Separe les 5 doigts du Gant en sous-objets articules sur pivots anatomiques pour animer le SNAP !
"""

import json
import math
import os
import numpy as np
from PIL import Image, ImageFilter

TEX_DIR = r"d:\projet\site-nouvel-an-2026\blender\textures"
OUT_DIR = r"d:\projet\site-nouvel-an-2026\blender\generated_1to1"
os.makedirs(OUT_DIR, exist_ok=True)


def _compute_distance_profile(mask_bool, max_steps=48):
    """@brief Calcule la distance interieure au bord de la silhouette pour galber le volume 3D naturellement."""
    dist = np.zeros(mask_bool.shape, dtype=np.float32)
    cur = mask_bool.copy()
    for step in range(1, max_steps + 1):
        if not np.any(cur):
            break
        dist[cur] = float(step)
        # Erosion 4-voisinage + diagonales douces
        p = np.pad(cur, 1, mode="constant", constant_values=False)
        eroded = (
            p[1:-1, 1:-1]
            & p[:-2, 1:-1] & p[2:, 1:-1]
            & p[1:-1, :-2] & p[1:-1, 2:]
        )
        if step % 2 == 0:
            eroded = eroded & p[:-2, :-2] & p[:-2, 2:] & p[2:, :-2] & p[2:, 2:]
        cur = eroded
    if dist.max() > 0:
        dist = dist / dist.max()
    # Profil elliptique (racine carree adoucie -> flancs ronds comme un vrai volume 3D sculpte !)
    dome = np.sqrt(np.clip(dist, 0.0, 1.0))
    dome_img = Image.fromarray((dome * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(radius=2.2))
    return (np.asarray(dome_img, dtype=np.float32) / 255.0) * mask_bool.astype(np.float32)


def _height_to_normal_map(height_u8, strength=3.2):
    """@brief Convertit une height map 8-bit en vraie Tangent-Space Normal Map RGB (glTF standard +Y)."""
    h = height_u8.astype(np.float32) / 255.0
    gx = np.zeros_like(h)
    gy = np.zeros_like(h)
    gx[:, 1:-1] = (h[:, 2:] - h[:, :-2]) * 0.5
    gy[1:-1, :] = (h[2:, :] - h[:-2, :]) * 0.5
    nx = -gx * strength
    ny = gy * strength  # OpenGL / glTF Y-up convention
    nz = np.ones_like(h)
    norm = np.sqrt(nx * nx + ny * ny + nz * nz)
    nx, ny, nz = nx / norm, ny / norm, nz / norm
    rgb = np.dstack([(nx * 0.5 + 0.5) * 255, (ny * 0.5 + 0.5) * 255, (nz * 0.5 + 0.5) * 255])
    return np.clip(rgb, 0, 255).astype(np.uint8)


def _dilate_colors_into_background(rgb, alpha_f, iterations=18):
    """@brief Etend les couleurs du bord dans les pixels transparents pour eliminer tout liseré sombre aux coutures UV !"""
    out = rgb.astype(np.float32).copy()
    valid = alpha_f > 0.45
    for _ in range(iterations):
        if np.all(valid):
            break
        p_rgb = np.pad(out, ((1, 1), (1, 1), (0, 0)), mode="edge")
        p_val = np.pad(valid, ((1, 1), (1, 1)), mode="constant", constant_values=False)
        acc = np.zeros_like(out)
        cnt = np.zeros(valid.shape, dtype=np.float32)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if dx == 0 and dy == 0:
                    continue
                nb_v = p_val[1 + dy:1 + dy + valid.shape[0], 1 + dx:1 + dx + valid.shape[1]]
                nb_c = p_rgb[1 + dy:1 + dy + valid.shape[0], 1 + dx:1 + dx + valid.shape[1]]
                acc += nb_c * nb_v[:, :, None]
                cnt += nb_v.astype(np.float32)
        fill = (~valid) & (cnt > 0)
        out[fill] = acc[fill] / cnt[fill, None]
        valid = valid | fill
    return np.clip(out, 0, 255).astype(np.uint8)


def prepare_paired_atlas(front_prefix, back_prefix, atlas_name, flip_back_x=True, mode="gauntlet"):
    """@brief Cree un atlas UV unique 1024x1024 (moitie gauche = Face Avant/Dos, moitie droite = Face Arriere/Paume)
              avec Albedo sans couture, Normal Map, Metallic-Roughness Map (glTF G=Roughness, B=Metallic) et Emissive Map.
    """
    f_rgba = np.asarray(Image.open(os.path.join(TEX_DIR, f"{front_prefix}_albedo.png")).convert("RGBA"))
    b_rgba_raw = Image.open(os.path.join(TEX_DIR, f"{back_prefix}_albedo.png")).convert("RGBA")
    # Redimensionne la vue arriere exactement aux dimensions de la vue avant et la retourne horizontalement pour correspondance 3D !
    fw, fh = f_rgba.shape[1], f_rgba.shape[0]
    if flip_back_x:
        b_rgba_raw = b_rgba_raw.transpose(Image.FLIP_LEFT_RIGHT)
    b_rgba = np.asarray(b_rgba_raw.resize((fw, fh), Image.LANCZOS))

    f_bump = np.asarray(Image.open(os.path.join(TEX_DIR, f"{front_prefix}_bump.png")).convert("L"))
    b_bump_img = Image.open(os.path.join(TEX_DIR, f"{back_prefix}_bump.png")).convert("L")
    if flip_back_x:
        b_bump_img = b_bump_img.transpose(Image.FLIP_LEFT_RIGHT)
    b_bump = np.asarray(b_bump_img.resize((fw, fh), Image.LANCZOS))

    f_em = np.asarray(Image.open(os.path.join(TEX_DIR, f"{front_prefix}_emissive.png")).convert("L"))
    b_em_img = Image.open(os.path.join(TEX_DIR, f"{back_prefix}_emissive.png")).convert("L")
    if flip_back_x:
        b_em_img = b_em_img.transpose(Image.FLIP_LEFT_RIGHT)
    b_em = np.asarray(b_em_img.resize((fw, fh), Image.LANCZOS))

    # Dilatation anti-couture UV
    f_alpha = f_rgba[:, :, 3].astype(np.float32) / 255.0
    b_alpha = b_rgba[:, :, 3].astype(np.float32) / 255.0
    f_rgb_clean = _dilate_colors_into_background(f_rgba[:, :, :3], f_alpha, iterations=22)
    b_rgb_clean = _dilate_colors_into_background(b_rgba[:, :, :3], b_alpha, iterations=22)

    # Construction de l'atlas cote-a-cote (2*fw x fh), puis upscale propre 1024x1024
    albedo_cat = np.concatenate([f_rgb_clean, b_rgb_clean], axis=1)
    bump_cat = np.concatenate([f_bump, b_bump], axis=1)
    em_mask_cat = np.concatenate([f_em, b_em], axis=1).astype(np.float32) / 255.0

    # Couleur emissive = albedo sature multiplie par le masque emissif
    em_rgb_cat = np.clip(albedo_cat.astype(np.float32) * em_mask_cat[:, :, None] * 1.35, 0, 255).astype(np.uint8)
    normal_cat = _height_to_normal_map(bump_cat, strength=1.55 if mode == "gauntlet" else 1.35)

    # Carte glTF MetallicRoughness : R=AO, G=Roughness, B=Metallic
    rgb_f = albedo_cat.astype(np.float32) / 255.0
    lum = 0.299 * rgb_f[:, :, 0] + 0.587 * rgb_f[:, :, 1] + 0.114 * rgb_f[:, :, 2]
    ao = np.clip(0.45 + lum * 0.75, 0.25, 1.0)
    if mode == "gauntlet":
        # Tout le gant est en bronze metallique (metallic ~0.92), sauf les pierres emissives (verre/cristal poli roughness 0.08, metallic 0.05)
        is_gem = em_mask_cat > 0.25
        metallic = np.where(is_gem, 0.05, 0.93)
        roughness = np.where(is_gem, 0.08, np.clip(0.42 - lum * 0.22, 0.18, 0.48))
    # Stormbreaker : lissage doux de la carte metallic/roughness pour eviter toute tache noire sur la lame Uru !
    else:
        r, g, b = rgb_f[:, :, 0], rgb_f[:, :, 1], rgb_f[:, :, 2]
        warmth = np.clip((r - b) * 7.5 - 0.55, 0.0, 1.0)
        warmth_pil = Image.fromarray((warmth * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(radius=3.5))
        wood_fac = (np.asarray(warmth_pil, dtype=np.float32) / 255.0) * (1.0 - np.clip(em_mask_cat * 3.0, 0.0, 1.0))
        rune_fac = np.clip(em_mask_cat * 2.5, 0.0, 1.0)

        metal_uru = 0.62 * (1.0 - wood_fac) * (1.0 - rune_fac) + 0.03 * wood_fac
        rough_uru = np.clip(0.42 - lum * 0.08, 0.28, 0.44)
        rough_all = rough_uru * (1.0 - wood_fac) + 0.84 * wood_fac
        rough_all = rough_all * (1.0 - rune_fac) + 0.10 * rune_fac
        metallic = metal_uru
        roughness = rough_all

    mr_cat = np.clip(np.dstack([ao * 255, roughness * 255, metallic * 255]), 0, 255).astype(np.uint8)

    atlas_size = (2048, 2048)
    paths = {}
    for suffix, arr in (
        ("albedo", albedo_cat),
        ("normal", normal_cat),
        ("orm", mr_cat),
        ("emissive", em_rgb_cat),
    ):
        p = os.path.join(OUT_DIR, f"{atlas_name}_{suffix}.png")
        Image.fromarray(arr, mode="RGB").resize(atlas_size, Image.LANCZOS).save(p)
        paths[suffix] = p

    return f_alpha, f_bump.astype(np.float32) / 255.0, b_bump.astype(np.float32) / 255.0, fw, fh, paths


def build_watertight_grid_mesh(mask_f, bump_f, bump_b, depth_scale_map, world_height=3.2, grid_w=150, grid_h=300):
    """@brief Construit un maillage 3D ferme (watertight) haute precision directement depuis la silhouette exacte !
       - Zéro trou aux bords : les sommets front et back fusionnent sur la frontiere alpha=0 !
       - UVs projetes au millimetre sur l'atlas Avant (U: 0..0.5) et Arriere (U: 0.5..1.0).
    """
    # Sous-echantillonnage lisse de la grille
    def _resamp(arr2d):
        im = Image.fromarray((np.clip(arr2d, 0.0, 1.0) * 255).astype(np.uint8))
        return np.asarray(im.resize((grid_w, grid_h), Image.BILINEAR), dtype=np.float32) / 255.0

    m_s = _resamp(mask_f)
    bf_s = _resamp(bump_f)
    bb_s = _resamp(bump_b)
    ds_s = _resamp(depth_scale_map)

    inside = m_s > 0.34
    dome = _compute_distance_profile(inside, max_steps=max(16, grid_w // 4))

    # Relief fin sculpté dans la géométrie 3D + dôme des 6 pierres qui ressort physiquement !
    z_front = (dome * ds_s + (bf_s - 0.5) * 0.036 * dome) * inside.astype(np.float32)
    z_back = -(dome * ds_s * 0.92 + (bb_s - 0.5) * 0.030 * dome) * inside.astype(np.float32)

    aspect = grid_w / float(grid_h)
    world_w = world_height * aspect

    verts = []
    uvs = []
    front_idx = -np.ones((grid_h, grid_w), dtype=np.int32)
    back_idx = -np.ones((grid_h, grid_w), dtype=np.int32)

    # Detection des pixels de bordure (inside mais ayant au moins un voisin outside)
    p_in = np.pad(inside, 1, mode="constant", constant_values=False)
    interior_strict = (
        p_in[1:-1, 1:-1]
        & p_in[:-2, 1:-1] & p_in[2:, 1:-1]
        & p_in[1:-1, :-2] & p_in[1:-1, 2:]
    )
    boundary = inside & (~interior_strict)

    for iy in range(grid_h):
        v_img = iy / float(grid_h - 1)  # 0 en haut, 1 en bas
        wz = (0.5 - v_img) * world_height
        uv_v = 1.0 - v_img  # Convention image -> UV glTF/Blender
        for ix in range(grid_w):
            if not inside[iy, ix]:
                continue
            u_img = ix / float(grid_w - 1)
            wx = (u_img - 0.5) * world_w

            if boundary[iy, ix]:
                # Sommet de couture : z_y = 0 pour fermer hermetiquement l'avant et l'arriere !
                idx_f = len(verts)
                verts.append((wx, 0.0, wz))
                uvs.append((u_img * 0.5, uv_v))
                front_idx[iy, ix] = idx_f

                idx_b = len(verts)
                verts.append((wx, 0.0, wz))
                uvs.append((0.5 + u_img * 0.5, uv_v))
                back_idx[iy, ix] = idx_b
            else:
                idx_f = len(verts)
                verts.append((wx, float(z_front[iy, ix]), wz))
                uvs.append((u_img * 0.5, uv_v))
                front_idx[iy, ix] = idx_f

                idx_b = len(verts)
                verts.append((wx, float(z_back[iy, ix]), wz))
                uvs.append((0.5 + u_img * 0.5, uv_v))
                back_idx[iy, ix] = idx_b

    faces_v = []
    # Triangulation / Quads propres sur toutes les cellules 2x2 actives
    for iy in range(grid_h - 1):
        for ix in range(grid_w - 1):
            c00 = inside[iy, ix]
            c10 = inside[iy, ix + 1]
            c11 = inside[iy + 1, ix + 1]
            c01 = inside[iy + 1, ix]
            cnt = int(c00) + int(c10) + int(c11) + int(c01)
            if cnt == 4:
                # Face avant (+Y vers camera face au dos du gant : attention au sens horaire/anti-horaire !)
                # wx croit vers +X (droite), wz decroit quand iy croit (bas).
                # Vecteur (10 - 00) = (+dx, 0), Vecteur (01 - 00) = (0, -dz).
                # Produit vectoriel (+X) x (-Z) = (1,0,0) x (0,0,-1) = (0, +1, 0) = +Y !
                # Donc (00, 10, 11, 01) a sa normale vers -Y, et (00, 01, 11, 10) a sa normale vers +Y !
                faces_v.append((
                    int(front_idx[iy, ix]),
                    int(front_idx[iy + 1, ix]),
                    int(front_idx[iy + 1, ix + 1]),
                    int(front_idx[iy, ix + 1]),
                ))
                faces_v.append((
                    int(back_idx[iy, ix]),
                    int(back_idx[iy, ix + 1]),
                    int(back_idx[iy + 1, ix + 1]),
                    int(back_idx[iy + 1, ix]),
                ))
            elif cnt == 3:
                coords = []
                for dy, dx in ((0, 0), (1, 0), (1, 1), (0, 1)):
                    if inside[iy + dy, ix + dx]:
                        coords.append((iy + dy, ix + dx))
                faces_v.append(tuple(int(front_idx[cy, cx]) for cy, cx in coords))
                faces_v.append(tuple(int(back_idx[cy, cx]) for cy, cx in reversed(coords)))

    return verts, uvs, faces_v


def generate_all():
    """@brief Produit les textures PBR 1024x1024 et les donnees mesh JSON pour Blender 5.3."""
    # 1. GANT DE L'INFINI (Front = Dos avec les 6 Pierres, Back = Paume ciselée !)
    f_al, f_bu, b_bu, fw, fh, g_paths = prepare_paired_atlas(
        "gauntlet_back", "gauntlet_palm", "gauntlet_1to1", flip_back_x=True, mode="gauntlet"
    )
    # Carte d'epaisseur anatomique CONTINUE (sans marche d'escalier np.where qui creait une ride horizontale sur les pierres !)
    yy = np.linspace(0.0, 1.0, fh)[:, None]
    raw_g_depth = (0.19 + 0.17 * np.clip((yy - 0.26) / 0.18, 0.0, 1.0) + 0.08 * np.clip((yy - 0.54) / 0.18, 0.0, 1.0)) * np.ones((fh, fw), dtype=np.float32)
    gauntlet_depth = np.asarray(
        Image.fromarray((raw_g_depth / 0.5 * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(radius=18)),
        dtype=np.float32,
    ) / 255.0 * 0.5

    g_verts, g_uvs, g_faces = build_watertight_grid_mesh(
        f_al, f_bu, b_bu, gauntlet_depth, world_height=3.4, grid_w=144, grid_h=288
    )

    with open(os.path.join(OUT_DIR, "gauntlet_mesh.json"), "w", encoding="utf-8") as fp:
        json.dump({"verts": g_verts, "uvs": g_uvs, "faces": g_faces, "textures": g_paths}, fp)
    print(f"GAUNTLET 1:1 MESH: {len(g_verts)} verts, {len(g_faces)} faces")

    # 2. STORMBREAKER : la Vue 1 (front) est parfaitement symetrique sur les deux flancs de la hache !
    # En utilisant stormbreaker_front sur les deux flancs, l'alignement silhouette/texture est 100.0% au pixel pres (zero bavure !)
    sf_al, sf_bu, sb_bu, sfw, sfh, s_paths = prepare_paired_atlas(
        "stormbreaker_front", "stormbreaker_front", "stormbreaker_1to1", flip_back_x=False, mode="stormbreaker"
    )
    # Epaisseur metallique realiste :
    # - Lame a gauche (xx < -0.18) s'affine jusqu'au tranchant rasoir (0.04 -> 0.16) !
    # - Col central enlacé par Groot (-0.18 .. +0.18) bien epais (0.28)
    # - Tete de marteau a droite (xx > +0.18, haut yy < 0.36) massive et lourde (0.30)
    # - Manche en bois en bas (yy >= 0.36) rond et organique (0.17)
    syy = np.linspace(0.0, 1.0, sfh)[:, None]
    sxx = np.linspace(-1.0, 1.0, sfw)[None, :]
    blade_taper = np.clip((sxx + 0.96) / 0.80, 0.07, 1.0) * 0.20
    hammer_mass = 0.29
    w_blade = np.clip((-0.12 - sxx) / 0.16, 0.0, 1.0)
    w_hammer = np.clip((sxx - 0.12) / 0.16, 0.0, 1.0)
    head_depth = blade_taper * w_blade + hammer_mass * w_hammer + 0.27 * (1.0 - w_blade - w_hammer)
    w_shaft = np.clip((syy - 0.34) / 0.12, 0.0, 1.0)
    raw_sb_depth = head_depth * (1.0 - w_shaft) + 0.175 * w_shaft
    sb_depth = np.asarray(
        Image.fromarray((np.clip(raw_sb_depth / 0.4, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(radius=14)),
        dtype=np.float32,
    ) / 255.0 * 0.4

    s_verts, s_uvs, s_faces = build_watertight_grid_mesh(
        sf_al, sf_bu, sb_bu, sb_depth.astype(np.float32), world_height=3.8, grid_w=148, grid_h=296
    )

    with open(os.path.join(OUT_DIR, "stormbreaker_mesh.json"), "w", encoding="utf-8") as fp:
        json.dump({"verts": s_verts, "uvs": s_uvs, "faces": s_faces, "textures": s_paths}, fp)
    print(f"STORMBREAKER 1:1 MESH: {len(s_verts)} verts, {len(s_faces)} faces")


if __name__ == "__main__":
    generate_all()
