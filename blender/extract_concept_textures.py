"""@file extract_concept_textures.py
@brief Extraction haute definition sans perte des silhouettes exactes, restauration chromatique des 6 Pierres,
       correction du tranchant Uru de Stormbreaker et generation de bump maps multi-echelles fines.
"""

import os
from collections import deque
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter

ART_DIR = r"C:\Users\uriel\.gemini\antigravity\brain\cc5cdc4b-82ac-4843-b740-2ec07f75e467"
OUT_DIR = r"d:\projet\site-nouvel-an-2026\blender\textures"
os.makedirs(OUT_DIR, exist_ok=True)

GAUNTLET_SRC = os.path.join(ART_DIR, "concept_gauntlet_1798664455862.jpg")
STORMBREAKER_SRC = os.path.join(ART_DIR, "concept_stormbreaker_1798664437932.jpg")


def _extract_solid_silhouette_mask(sub_rgb, bg_color, bg_tol=15.5, lum_max=28.0, close_size=5):
    """@brief Flood-fill strict depuis les bords exterieurs pour ne JAMAIS mordre sur le tranchant Uru sombre ni trouer le bois."""
    h, w, _ = sub_rgb.shape
    rgb_f = sub_rgb.astype(np.float32)
    dist = np.linalg.norm(rgb_f - bg_color[None, None, :], axis=-1)
    lum = 0.299 * rgb_f[:, :, 0] + 0.587 * rgb_f[:, :, 1] + 0.114 * rgb_f[:, :, 2]
    can_be_bg = (dist < bg_tol) & (lum < lum_max)

    visited_bg = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        for y_edge in (0, h - 1):
            if can_be_bg[y_edge, x] and not visited_bg[y_edge, x]:
                visited_bg[y_edge, x] = True
                q.append((y_edge, x))
    for y in range(h):
        for x_edge in (0, w - 1):
            if can_be_bg[y, x_edge] and not visited_bg[y, x_edge]:
                visited_bg[y, x_edge] = True
                q.append((y, x_edge))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited_bg[ny, nx] and can_be_bg[ny, nx]:
                visited_bg[ny, nx] = True
                q.append((ny, nx))

    fg = (~visited_bg).astype(np.uint8) * 255
    fg_im = Image.fromarray(fg)
    if close_size >= 3:
        fg_im = fg_im.filter(ImageFilter.MaxFilter(close_size)).filter(ImageFilter.MinFilter(close_size))
    fg_smooth = fg_im.filter(ImageFilter.GaussianBlur(radius=0.75))
    return np.asarray(fg_smooth, dtype=np.float32) / 255.0


def _enhance_albedo_details(crop_rgb, mode="gauntlet"):
    """@brief Restaure la micro-nettete des gravures ciselées (UnsharpMask) et enrichit la couleur profonde des 6 Pierres."""
    pil_im = Image.fromarray(crop_rgb)
    # Upscale x2 Lanczos + UnsharpMask fin pour des ciselures ultra-nettes !
    w, h = pil_im.size
    up = pil_im.resize((w * 2, h * 2), Image.LANCZOS)
    up = up.filter(ImageFilter.UnsharpMask(radius=1.4, percent=135, threshold=2))
    up = ImageEnhance.Contrast(up).enhance(1.06)
    arr = np.asarray(up, dtype=np.float32)

    if mode == "gauntlet":
        # Redonne une vraie teinte riche aux coeurs brulés des pierres au lieu d'un blanc plat
        uh, uw, _ = arr.shape
        yy, xx = np.mgrid[0:uh, 0:uw]
        yn = yy / float(uh)
        xn = xx / float(uw)
        # Zones approximatives des 6 pierres sur le dos du gant (vue centrale de la planche : Pouvoir/Rouge/Bleu/Orange + Esprit Jaune + Temps Vert)
        gem_tints = [
            (0.16, 0.45, 0.08, (185, 55, 255)),   # Violet Power (gauche)
            (0.35, 0.44, 0.08, (255, 42, 68)),    # Rouge Reality
            (0.55, 0.44, 0.08, (45, 155, 255)),   # Bleu Space
            (0.75, 0.45, 0.08, (255, 135, 30)),   # Orange Soul
            (0.46, 0.56, 0.13, (255, 208, 45)),   # Jaune Mind (centre)
            (0.91, 0.56, 0.08, (35, 245, 95)),    # Vert Time (pouce droite)
        ]
        lum = (0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]) / 255.0
        for gx, gy, gr, tint in gem_tints:
            d2 = ((xn - gx) / gr) ** 2 + ((yn - gy) / (gr * 0.7)) ** 2
            # Uniquement sur les pixels tres clairs (coeur surexpose > 0.80) a l'interieur de la pierre
            w_tint = np.exp(-d2 * 1.8) * np.clip((lum - 0.72) * 3.2, 0.0, 0.65)
            for c in range(3):
                arr[:, :, c] = arr[:, :, c] * (1.0 - w_tint) + tint[c] * w_tint

    return np.clip(arr, 0, 255).astype(np.uint8)


def _make_multiscale_height_and_emission(up_rgb, up_mask, mode="gauntlet"):
    """@brief Bump map bi-frequence (micro-gravures fines + relief des plaques d'armure) sans bruit granuleux."""
    rgb_f = up_rgb.astype(np.float32) / 255.0
    lum = 0.299 * rgb_f[:, :, 0] + 0.587 * rgb_f[:, :, 1] + 0.114 * rgb_f[:, :, 2]
    lum_pil = Image.fromarray((np.clip(lum, 0, 1) * 255).astype(np.uint8))

    blur_fine = np.asarray(lum_pil.filter(ImageFilter.GaussianBlur(radius=1.2)), dtype=np.float32) / 255.0
    blur_mid = np.asarray(lum_pil.filter(ImageFilter.GaussianBlur(radius=6.0)), dtype=np.float32) / 255.0
    blur_macro = np.asarray(lum_pil.filter(ImageFilter.GaussianBlur(radius=22.0)), dtype=np.float32) / 255.0

    # Micro-ciselures (filigranes, stries bois, coutures paume) + Macro-plaques
    detail_fine = (blur_fine - blur_mid) * 2.1
    detail_macro = (blur_mid - blur_macro) * 1.35
    height = np.clip((0.52 + detail_fine + detail_macro) * up_mask, 0.0, 1.0)

    max_c = np.max(rgb_f, axis=-1)
    min_c = np.min(rgb_f, axis=-1)
    sat = (max_c - min_c) / np.maximum(max_c, 1e-4)
    r, g, b = rgb_f[:, :, 0], rgb_f[:, :, 1], rgb_f[:, :, 2]

    if mode == "gauntlet":
        is_bronze = (r > g * 0.94) & (g > b * 0.92) & (sat < 0.70) & ((r - g) < 0.35) & (max_c < 0.90)
        gem_seed = ((~is_bronze) & (sat > 0.34) & (max_c > 0.44)) | ((r > 0.88) & (g > 0.74) & (b < 0.52))
        gem_pil = Image.fromarray((gem_seed.astype(np.uint8) * 255))
        gem_filled = gem_pil.filter(ImageFilter.MaxFilter(13)).filter(ImageFilter.MinFilter(9)).filter(ImageFilter.GaussianBlur(radius=3.0))
        emissive = (np.asarray(gem_filled, dtype=np.float32) / 255.0) * up_mask
    else:
        blue_dom = b - 0.5 * (r + g * 0.35)
        rune_seed = (blue_dom > 0.11) & (max_c > 0.36)
        rune_pil = Image.fromarray((rune_seed.astype(np.uint8) * 255)).filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.GaussianBlur(radius=2.2))
        emissive = (np.asarray(rune_pil, dtype=np.float32) / 255.0) * up_mask

    return (height * 255).astype(np.uint8), (emissive * 255).astype(np.uint8)


def _crop_and_save(full_arr, bg_col, x0, x1, tag, mode, bg_tol=15.5, lum_max=28.0, close_size=5):
    """@brief Extrait, upscale x2 et sauvegarde Albedo RGBA net, Bump multi-echelle et Emissive."""
    sub = full_arr[:, x0:x1, :]
    mask = _extract_solid_silhouette_mask(sub, bg_col, bg_tol=bg_tol, lum_max=lum_max, close_size=close_size)
    ys, xs = np.where(mask > 0.22)
    y0, y1 = max(0, int(ys.min()) - 8), min(sub.shape[0], int(ys.max()) + 8)
    sx0, sx1 = max(0, int(xs.min()) - 8), min(sub.shape[1], int(xs.max()) + 8)
    crop_rgb = sub[y0:y1, sx0:sx1]
    crop_m = mask[y0:y1, sx0:sx1]

    up_rgb = _enhance_albedo_details(crop_rgb, mode=mode if tag == "gauntlet_back" else ("palm" if tag == "gauntlet_palm" else mode))
    up_m_pil = Image.fromarray((crop_m * 255).astype(np.uint8)).resize((up_rgb.shape[1], up_rgb.shape[0]), Image.LANCZOS)
    up_m = np.asarray(up_m_pil, dtype=np.float32) / 255.0

    rgba = np.dstack([up_rgb, (up_m * 255).astype(np.uint8)])
    Image.fromarray(rgba, mode="RGBA").save(os.path.join(OUT_DIR, f"{tag}_albedo.png"))
    h_map, e_map = _make_multiscale_height_and_emission(up_rgb, up_m, mode="gauntlet" if "gauntlet" in tag else "stormbreaker")
    if tag == "gauntlet_palm":
        # Zero emission parasite sur la paume
        e_map = np.zeros_like(e_map)
    Image.fromarray(h_map).save(os.path.join(OUT_DIR, f"{tag}_bump.png"))
    Image.fromarray(e_map).save(os.path.join(OUT_DIR, f"{tag}_emissive.png"))
    print(f"SAVED 2K {tag}: {up_rgb.shape[1]}x{up_rgb.shape[0]}")


def process_sheets():
    """@brief Extrait en haute definition 2K le Gant (dos + paume) et Stormbreaker (tranchant Uru intact)."""
    g_arr = np.asarray(Image.open(GAUNTLET_SRC).convert("RGB"))
    gw = g_arr.shape[1]
    g_bg = np.median(g_arr[:10, :, :].reshape(-1, 3), axis=0)
    _crop_and_save(g_arr, g_bg, int(gw * 0.02), int(gw * 0.345), "gauntlet_palm", "gauntlet", bg_tol=20.0, lum_max=30.0, close_size=5)
    _crop_and_save(g_arr, g_bg, int(gw * 0.345), int(gw * 0.675), "gauntlet_back", "gauntlet", bg_tol=20.0, lum_max=30.0, close_size=5)

    s_arr = np.asarray(Image.open(STORMBREAKER_SRC).convert("RGB"))
    sw = s_arr.shape[1]
    s_bg = np.median(s_arr[:10, :, :].reshape(-1, 3), axis=0)
    # Seuil tres fin (bg_tol=12.5, lum_max=22.0, close_size=7) pour preserver 100% du biseau métallique du tranchant !
    _crop_and_save(s_arr, s_bg, int(sw * 0.015), int(sw * 0.288), "stormbreaker_front", "stormbreaker", bg_tol=12.5, lum_max=22.0, close_size=7)
    _crop_and_save(s_arr, s_bg, int(sw * 0.290), int(sw * 0.560), "stormbreaker_back", "stormbreaker", bg_tol=12.5, lum_max=22.0, close_size=7)


if __name__ == "__main__":
    process_sheets()
