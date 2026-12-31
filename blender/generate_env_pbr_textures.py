"""@file generate_env_pbr_textures.py
@brief Genere des textures PBR tileables (Albedo, Normal Map OpenGL, Roughness) pour rendre photorealistes
       le hangar en charpente bois, les bardeaux du toit, la pierre taillee, la neige, les sapins nordiques et les manteaux.
"""

import os
import numpy as np
from PIL import Image, ImageFilter

OUT_DIR = r"d:\projet\site-nouvel-an-2026\blender\textures_env"
os.makedirs(OUT_DIR, exist_ok=True)


def _tileable_fbm(size, octaves=(4, 8, 16, 32, 64), weights=(0.38, 0.26, 0.18, 0.11, 0.07), seed=42, stretch_x=1, stretch_y=1):
    """@brief Genere un bruit multi-octave 100% tileable (periodique X/Y) par interpolation bicubique."""
    rng = np.random.default_rng(seed)
    acc = np.zeros((size, size), dtype=np.float32)
    for freq, w in zip(octaves, weights):
        fx = max(2, int(freq * stretch_x))
        fy = max(2, int(freq * stretch_y))
        grid = rng.random((fy, fx), dtype=np.float32)
        # Rend la grille periodique en la repetant 3x3 avant redimensionnement et decoupe centrale
        tiled = np.tile(grid, (3, 3))
        im = Image.fromarray((tiled * 255).astype(np.uint8)).resize((size * 3, size * 3), Image.BICUBIC)
        crop = np.asarray(im, dtype=np.float32)[size:2 * size, size:2 * size] / 255.0
        acc += crop * w
    mn, mx = float(acc.min()), float(acc.max())
    return (acc - mn) / max(mx - mn, 1e-5)


def _height_to_normal_tileable(h, strength=2.6):
    """@brief Convertit une carte de hauteur periodique [0..1] en Tangent-Space Normal Map RGB sans couture."""
    gx = (np.roll(h, -1, axis=1) - np.roll(h, 1, axis=1)) * 0.5
    gy = (np.roll(h, -1, axis=0) - np.roll(h, 1, axis=0)) * 0.5
    nx = -gx * strength
    ny = gy * strength
    nz = np.ones_like(h)
    inv = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz)
    rgb = np.dstack([(nx * inv * 0.5 + 0.5) * 255.0, (ny * inv * 0.5 + 0.5) * 255.0, (nz * inv * 0.5 + 0.5) * 255.0])
    return np.clip(rgb, 0, 255).astype(np.uint8)


def _save_rgb(name, arr):
    """@brief Sauvegarde un tableau uint8 RGB dans OUT_DIR."""
    p = os.path.join(OUT_DIR, name)
    Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), mode="RGB").save(p)
    return p


def _save_gray(name, arr01):
    """@brief Sauvegarde une carte scalaire [0..1] en niveaux de gris 8 bits."""
    p = os.path.join(OUT_DIR, name)
    u8 = np.clip(arr01 * 255.0, 0, 255).astype(np.uint8)
    Image.fromarray(np.dstack([u8, u8, u8]), mode="RGB").save(p)
    return p


def generate_all_env_textures():
    """@brief Produit les 6 familles de materiaux PBR de l'environnement hivernal."""
    S = 512
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32) / float(S)

    # 1. CHARPENTE & PLANCHES EN BOIS MASSIF NORDIQUE (Hangar / Abri)
    grain = _tileable_fbm(S, octaves=(6, 14, 32, 64), weights=(0.35, 0.30, 0.22, 0.13), seed=11, stretch_x=4, stretch_y=1)
    warp = _tileable_fbm(S, octaves=(3, 7, 15), weights=(0.5, 0.3, 0.2), seed=12)
    rings = 0.5 + 0.5 * np.sin((xx * 18.0 + warp * 4.2) * np.pi * 2.0)
    plank_seams = np.minimum(np.abs(np.mod(xx * 6.0, 1.0) - 0.5) * 2.0, 1.0)
    seam_groove = np.clip(plank_seams / 0.06, 0.0, 1.0)
    wood_h = (grain * 0.52 + rings * 0.30) * seam_groove + 0.18 * seam_groove

    c_dark = np.array([58.0, 34.0, 19.0], dtype=np.float32)
    c_warm = np.array([128.0, 79.0, 43.0], dtype=np.float32)
    t_wood = np.clip(wood_h * 1.12, 0.0, 1.0)[:, :, None]
    wood_alb = (c_dark * (1.0 - t_wood) + c_warm * t_wood) * (0.45 + 0.55 * seam_groove[:, :, None])
    _save_rgb("wood_albedo.png", wood_alb)
    _save_rgb("wood_normal.png", _height_to_normal_tileable(wood_h, strength=3.4))
    _save_gray("wood_rough.png", np.clip(0.84 - wood_h * 0.26, 0.42, 0.92))

    # 2. BARDEAUX D'ARDOISE & BOIS GIVRE (Toiture du Hangar)
    rows = 10.0
    row_id = np.floor(yy * rows)
    row_v = np.mod(yy * rows, 1.0)
    col_u = np.mod(xx * 8.0 + (row_id % 2.0) * 0.5, 1.0)
    tile_noise = _tileable_fbm(S, octaves=(8, 16, 32), weights=(0.5, 0.3, 0.2), seed=21)
    gap_x = np.clip(np.minimum(col_u, 1.0 - col_u) / 0.045, 0.0, 1.0)
    overlap_y = np.clip(row_v / 0.10, 0.0, 1.0)
    shingle_h = (0.25 + 0.55 * row_v + 0.20 * tile_noise) * gap_x * overlap_y
    frost = np.clip((tile_noise - 0.58) * 2.4 * (1.0 - row_v * 0.6), 0.0, 1.0)[:, :, None]
    slate_base = (np.array([28.0, 34.0, 46.0]) + tile_noise[:, :, None] * np.array([24.0, 28.0, 36.0])) * (0.4 + 0.6 * gap_x[:, :, None] * overlap_y[:, :, None])
    shingle_alb = slate_base * (1.0 - frost * 0.65) + np.array([175.0, 194.0, 222.0]) * (frost * 0.65)
    _save_rgb("shingle_albedo.png", shingle_alb)
    _save_rgb("shingle_normal.png", _height_to_normal_tileable(shingle_h, strength=4.2))
    _save_gray("shingle_rough.png", np.clip(0.76 - shingle_h * 0.20 + frost[:, :, 0] * 0.12, 0.45, 0.94))

    # 3. PIERRE TAILLEE NORDIQUE (Piliers du Hangar, Chemin & Socle Asgardien du Gant)
    st_f1 = _tileable_fbm(S, octaves=(5, 12, 28, 56), weights=(0.4, 0.3, 0.2, 0.1), seed=31)
    st_f2 = _tileable_fbm(S, octaves=(10, 24, 48), weights=(0.45, 0.35, 0.20), seed=32)
    cracks = np.clip(np.abs(st_f1 - 0.5) * 8.0, 0.18, 1.0)
    stone_h = (st_f1 * 0.6 + st_f2 * 0.4) * cracks
    stone_alb = np.array([44.0, 50.0, 62.0]) + stone_h[:, :, None] * np.array([56.0, 62.0, 74.0])
    _save_rgb("stone_albedo.png", stone_alb)
    _save_rgb("stone_normal.png", _height_to_normal_tileable(stone_h, strength=3.6))
    _save_gray("stone_rough.png", np.clip(0.88 - stone_h * 0.22, 0.52, 0.95))

    # 4. NEIGE NOCTURNE SCULPTEE PAR LE VENT + MICRO-CRISTAUX
    sn_drift = _tileable_fbm(S, octaves=(3, 7, 16), weights=(0.55, 0.30, 0.15), seed=41, stretch_x=2, stretch_y=1)
    sn_spark = _tileable_fbm(S, octaves=(32, 64, 96), weights=(0.4, 0.35, 0.25), seed=42)
    snow_h = sn_drift * 0.78 + sn_spark * 0.22
    _save_rgb("snow_normal.png", _height_to_normal_tileable(snow_h, strength=1.85))
    _save_gray("snow_rough.png", np.clip(0.78 - sn_spark * 0.30, 0.42, 0.88))

    # 5. ECORCE D'EPICEA & AIGUILLES DE SAPIN NORDIQUE SOMBRE GIVREES
    bk_n = _tileable_fbm(S, octaves=(6, 16, 36, 72), weights=(0.35, 0.30, 0.22, 0.13), seed=51, stretch_x=3, stretch_y=1)
    bark_alb = np.array([28.0, 19.0, 14.0]) + bk_n[:, :, None] * np.array([44.0, 31.0, 22.0])
    _save_rgb("bark_albedo.png", bark_alb)
    _save_rgb("bark_normal.png", _height_to_normal_tileable(bk_n, strength=4.0))

    nd_coarse = _tileable_fbm(S, octaves=(12, 24, 48), weights=(0.45, 0.35, 0.20), seed=53)
    nd_fine = 0.5 + 0.5 * np.sin((xx * 68.0 + np.sin(yy * 28.0) * 1.6) * np.pi * 2.0) * np.cos((yy * 54.0) * np.pi * 2.0)
    needle_h = nd_coarse * 0.58 + nd_fine * 0.42
    needle_frost = np.clip((nd_coarse - 0.66) * 2.8, 0.0, 1.0)[:, :, None]
    spruce_deep = np.array([10.0, 31.0, 23.0]) + needle_h[:, :, None] * np.array([20.0, 52.0, 37.0])
    foliage_alb = spruce_deep * (1.0 - needle_frost * 0.72) + np.array([168.0, 190.0, 218.0]) * (needle_frost * 0.72)
    _save_rgb("foliage_albedo.png", foliage_alb)
    _save_rgb("foliage_normal.png", _height_to_normal_tileable(needle_h, strength=3.8))
    _save_gray("foliage_rough.png", np.clip(0.84 - needle_h * 0.18, 0.55, 0.92))

    # 6. DRAP DE LAINE / PARKA D'HIVER (Vetements des humains MPFB2)
    weave = 0.5 + 0.25 * np.sin(xx * 120.0 * np.pi * 2.0) + 0.25 * np.sin(yy * 120.0 * np.pi * 2.0)
    folds = _tileable_fbm(S, octaves=(4, 10, 22), weights=(0.5, 0.3, 0.2), seed=61)
    fab_h = folds * 0.72 + weave * 0.28
    _save_rgb("fabric_normal.png", _height_to_normal_tileable(fab_h, strength=1.65))
    print("GENERATED_ENV_PBR_TEXTURES in", OUT_DIR)


if __name__ == "__main__":
    generate_all_env_textures()
