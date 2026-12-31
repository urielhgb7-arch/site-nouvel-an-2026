/**
 * @file sky-engine.js
 * @brief Moteur Canvas 2D haute fluidite (60 fps PC & mobile) pour « Minuit 2027 · L'Abri sous les Etoiles » :
 *        - Ciel nocturne et nuages illumines dynamiquement par chaque explosion de feu d'artifice,
 *        - Silhouette de l'abri chaleureux, sapins qui ondulent et neige qui reagit physiquement au curseur/doigt,
 *        - Cierge magique dore sur le mouvement du pointeur,
 *        - Transition 2026 -> 2027 en braises + 7 voeux ecrits en etincelles + lanternes celestes.
 */

import { WISHES, FIREWORK_PALETTE } from './config.js';
import { samplePointsFromPixels } from './text-sampler.js';

/**
 * @brief Convertit une couleur hexadecimale (#RRGGBB) en composantes RGB entieres.
 * @param {string} hex Couleur hexadecimale.
 * @return {{r: number, g: number, b: number}} Composantes RGB.
 */
function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

/**
 * @brief Echantillonne un texte sur un canvas hors-ecran en points normalises pour feu d'artifice.
 * @param {string} text Texte a tracer.
 * @param {number} targetW Largeur de reference ecran.
 * @param {number} targetH Hauteur de reference ecran.
 * @param {number} maxPoints Nombre maximal de points.
 * @param {boolean} isMobile Ajuste la taille de police sur petit ecran.
 * @return {Array<{x: number, y: number}>} Nuage de points centres autour de (0, 0).
 */
function sampleTextPoints(text, targetW, targetH, maxPoints, isMobile) {
  const off = document.createElement('canvas');
  const w = isMobile ? 420 : 720;
  const h = isMobile ? 160 : 210;
  off.width = w;
  off.height = h;
  const octx = off.getContext('2d', { willReadFrequently: true });
  if (!octx) return [];
  octx.clearRect(0, 0, w, h);
  const scale = Math.min(targetW / (isMobile ? 430 : 960), targetH / 640);
  const fontSize = Math.max(28, Math.round((isMobile ? 48 : 82) * Math.min(1.12, Math.max(0.75, scale))));
  octx.fillStyle = '#FFFFFF';
  octx.textAlign = 'center';
  octx.textBaseline = 'middle';
  octx.font = `700 ${fontSize}px "Cormorant Garamond", Georgia, serif`;
  octx.fillText(text, w * 0.5, h * 0.5);
  const img = octx.getImageData(0, 0, w, h);
  const step = isMobile ? 3 : 4;
  const raw = samplePointsFromPixels(img.data, w, h, { step, alphaThreshold: 140, maxPoints, seed: 2027 });
  const fit = Math.min((targetW * (isMobile ? 0.86 : 0.68)) / w, 1.05);
  return raw.map((pt) => ({ x: (pt.x - w * 0.5) * fit, y: (pt.y - h * 0.5) * fit }));
}

/**
 * @brief Cree et anime le ciel interactif plein ecran de Minuit 2027.
 * @param {HTMLCanvasElement|null} canvas Element canvas plein ecran.
 * @param {{sound?: object, onActChange?: (act: string) => void, onWishChange?: (label: string, color: string) => void, onCountdown?: (sec: number) => void, reducedMotion?: boolean}} options Options d'initialisation.
 * @return {object|null} API de pilotage du spectacle.
 */
export function createSkyEngine(canvas, options = {}) {
  if (!canvas) return null;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return null;

  const sound = options.sound || null;
  const reducedMotion = Boolean(options.reducedMotion);
  let width = 1280;
  let height = 720;
  let dpr = 1;
  let isMobile = false;

  // Etats : 'WAITING' | 'COUNTDOWN' | 'MIDNIGHT' | 'EPILOGUE'
  let act = reducedMotion ? 'EPILOGUE' : 'WAITING';
  let actTime = 0;
  let snowEnabled = true;
  let rafId = 0;
  let lastTs = 0;
  let elapsed = 0;
  let disposed = false;

  // Pointeur (cierge magique dore + vent physique sur la neige)
  const pointer = { x: -999, y: -999, vx: 0, vy: 0, active: false, down: false };

  // Eclairage dynamique du ciel & de la neige par les feux d'artifice
  const skyGlow = { r: 255, g: 200, b: 102, intensity: 0, x: 0.5, y: 0.32 };
  let flashAlpha = 0;

  // Collections visuelles
  let stars = [];
  let clouds = [];
  let snowFlakes = [];
  let pines = [];
  let smoke = [];
  let lanterns = [];
  let rockets = [];
  let particles = [];
  let morphPoints = [];
  let epiloguePoints = [];
  let lastCountdownSec = -1;
  let wishCursor = -1;
  let scheduled = [];
  let autoFireTimer = 0;

  /**
   * @brief Genere les etoiles, nuages doux, flocons physiques et silhouettes de sapins.
   */
  const rebuildBackdrop = () => {
    const starCount = isMobile ? 75 : 155;
    stars = Array.from({ length: starCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height * 0.72,
      r: 0.6 + Math.random() * 1.45,
      tw: Math.random() * Math.PI * 2,
      spd: 0.8 + Math.random() * 1.9,
    }));

    clouds = Array.from({ length: isMobile ? 4 : 6 }, (_, i) => ({
      x: (i / (isMobile ? 4 : 6)) * width * 1.15 - width * 0.08,
      y: height * (0.18 + Math.random() * 0.30),
      w: 180 + Math.random() * 220,
      h: 48 + Math.random() * 44,
      vx: 4 + Math.random() * 7,
    }));

    const snowCount = isMobile ? 75 : 150;
    snowFlakes = Array.from({ length: snowCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1.0 + Math.random() * 2.4,
      vy: 18 + Math.random() * 34,
      vx: (Math.random() - 0.5) * 14,
      pushX: 0,
      pushY: 0,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.32 + Math.random() * 0.55,
    }));

    pines = [];
    const horizonY = height * 0.84;
    const treeCount = isMobile ? 11 : 19;
    for (let i = 0; i < treeCount; i += 1) {
      const frac = i / Math.max(1, treeCount - 1);
      // Laisse un couloir degage au centre pour l'abri lumineux
      if (frac > 0.39 && frac < 0.61) continue;
      pines.push({
        x: frac * width + (Math.random() - 0.5) * 28,
        y: horizonY + 8 + Math.random() * 14,
        h: (isMobile ? 48 : 74) + Math.random() * (isMobile ? 34 : 56),
        w: (isMobile ? 22 : 34) + Math.random() * 16,
        swayOffset: Math.random() * Math.PI * 2,
      });
    }

    epiloguePoints = sampleTextPoints('Bonne année 2027', width, height, isMobile ? 280 : 520, isMobile);
    morphPoints = sampleTextPoints('2027', width, height, isMobile ? 220 : 380, isMobile);
  };

  /**
   * @brief Redimensionne le canvas avec DPR plafonne a 2.
   */
  const resize = () => {
    width = Math.max(320, window.innerWidth);
    height = Math.max(320, window.innerHeight);
    isMobile = width < 640;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    rebuildBackdrop();
  };

  /**
   * @brief Ajoute une impulsion lumineuse qui teinte le ciel, les nuages et la neige.
   * @param {string} hex Couleur du feu d'artifice.
   * @param {number} x Position X.
   * @param {number} y Position Y.
   * @param {number} power Force de l'eclair [0..1].
   */
  const impulseSkyGlow = (hex, x, y, power) => {
    const rgb = hexToRgb(hex);
    skyGlow.r = rgb.r;
    skyGlow.g = rgb.g;
    skyGlow.b = rgb.b;
    skyGlow.x = x / Math.max(1, width);
    skyGlow.y = y / Math.max(1, height);
    skyGlow.intensity = Math.min(1.0, Math.max(skyGlow.intensity, power));
  };

  /**
   * @brief Cree une explosion de particules (chrysantheme, saule dore ou anneau).
   * @param {number} x Position X.
   * @param {number} y Position Y.
   * @param {string} color Couleur principale hex.
   * @param {'chrysanthemum'|'willow'|'ring'} style Style pyrotechnique.
   * @param {number} scale Multiplicateur de puissance.
   */
  const spawnBurst = (x, y, color, style = 'chrysanthemum', scale = 1.0) => {
    const budget = isMobile ? 360 : 880;
    if (particles.length > budget) return;
    const count = Math.round((isMobile ? 42 : 76) * scale);
    const rgb = hexToRgb(color);
    impulseSkyGlow(color, x, y, 0.55 * scale);
    sound?.playBurst(0.65 * scale, scale >= 1.25);

    for (let i = 0; i < count; i += 1) {
      const ang = style === 'ring'
        ? (i / count) * Math.PI * 2
        : Math.random() * Math.PI * 2;
      const spdBase = style === 'ring'
        ? 145 * scale
        : (style === 'willow' ? 65 + Math.random() * 145 : 70 + Math.random() * 185) * scale;
      const useGold = style === 'willow' || Math.random() < 0.18;
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spdBase,
        vy: Math.sin(ang) * spdBase,
        r: useGold ? 255 : rgb.r,
        g: useGold ? 214 : rgb.g,
        b: useGold ? 128 : rgb.b,
        life: 0,
        maxLife: (style === 'willow' ? 1.85 : 1.15) + Math.random() * 0.75,
        size: (style === 'willow' ? 2.1 : 1.65) + Math.random() * 1.4,
        gravity: style === 'willow' ? 132 : 96,
        drag: style === 'willow' ? 0.968 : 0.958,
        twinkle: Math.random() < 0.35,
      });
    }
  };

  /**
   * @brief Projette un mot ou un chiffre en etincelles de feu d'artifice qui scintillent puis retombent.
   * @param {string} label Texte a dessiner dans le ciel.
   * @param {string} color Couleur hex.
   * @param {number} centerY Position verticale relative [0..1].
   * @param {number} holdSec Duree de maintien avant dispersion douce.
   */
  const spawnTextBurst = (label, color, centerY = 0.34, holdSec = 1.65) => {
    const pts = sampleTextPoints(label, width, height, isMobile ? 210 : 390, isMobile);
    const rgb = hexToRgb(color);
    const cx = width * 0.5;
    const cy = height * centerY;
    impulseSkyGlow(color, cx, cy, 0.78);
    sound?.playBurst(0.9, false);

    for (const pt of pts) {
      particles.push({
        x: cx + pt.x * 0.12,
        y: cy + pt.y * 0.12,
        tx: cx + pt.x,
        ty: cy + pt.y,
        vx: (Math.random() - 0.5) * 30,
        vy: (Math.random() - 0.5) * 30,
        r: rgb.r,
        g: rgb.g,
        b: rgb.b,
        life: 0,
        maxLife: holdSec + 0.95 + Math.random() * 0.65,
        hold: holdSec,
        size: isMobile ? 1.85 : 2.15,
        gravity: 42,
        drag: 0.93,
        twinkle: true,
        isText: true,
      });
    }
  };

  /**
   * @brief Lance une fusee qui grimpe depuis la ligne d'horizon jusqu'a (tx, ty) puis explose.
   * @param {number} tx Cible X.
   * @param {number} ty Cible Y.
   * @param {string} [color] Couleur hex optionnelle.
   * @param {'chrysanthemum'|'willow'|'ring'} [style] Style d'explosion.
   * @param {number} [scale] Puissance de l'explosion.
   */
  const launchRocket = (tx, ty, color, style = 'chrysanthemum', scale = 1.0) => {
    const chosen = color || FIREWORK_PALETTE[Math.floor(Math.random() * FIREWORK_PALETTE.length)];
    const startX = tx + (Math.random() - 0.5) * 140;
    const startY = height * 0.86;
    const dur = 0.55 + Math.random() * 0.25;
    rockets.push({
      x: startX,
      y: startY,
      sx: startX,
      sy: startY,
      tx: Math.max(48, Math.min(width - 48, tx)),
      ty: Math.max(58, Math.min(height * 0.62, ty)),
      t: 0,
      dur,
      color: chosen,
      style,
      scale,
      trail: [],
    });
    sound?.playWhoosh();
  };

  /**
   * @brief Fait apparaitre des lanternes celestes chaleureuses qui montent lentement vers les etoiles.
   */
  const seedLanterns = () => {
    lanterns = Array.from({ length: isMobile ? 7 : 12 }, (_, i) => ({
      x: width * (0.10 + (i / (isMobile ? 7 : 12)) * 0.80) + (Math.random() - 0.5) * 40,
      y: height * (0.52 + Math.random() * 0.36),
      vy: 11 + Math.random() * 14,
      wobble: Math.random() * Math.PI * 2,
      scale: 0.72 + Math.random() * 0.55,
    }));
  };

  /**
   * @brief Programme la choregraphie fluide du passage a minuit (2026 -> 2027 + 7 voeux + bouquet final).
   */
  const startMidnightShow = () => {
    act = 'MIDNIGHT';
    actTime = 0;
    wishCursor = -1;
    scheduled = [];
    options.onActChange?.('MIDNIGHT');
    sound?.playChime();

    // 0.0s -> 2.8s : 2026 s'allume puis 2027 prend place en etincelles d'or
    spawnTextBurst('2026', '#FFE1A3', 0.34, 1.15);
    scheduled.push({ at: 1.55, fn: () => spawnTextBurst('2027', '#FFD06A', 0.34, 2.05) });
    scheduled.push({ at: 1.70, fn: () => { flashAlpha = 0.38; } });
    scheduled.push({ at: 1.75, fn: () => launchRocket(width * 0.24, height * 0.26, '#72D6FF', 'ring', 1.05) });
    scheduled.push({ at: 2.05, fn: () => launchRocket(width * 0.76, height * 0.25, '#FF9AB0', 'willow', 1.1) });

    // 3.9s -> 15.8s : 7 voeux ecrits dans le ciel accompagnes de fusees colorees
    WISHES.forEach((wish, idx) => {
      const t = 4.0 + idx * 1.9;
      scheduled.push({
        at: t,
        fn: () => {
          wishCursor = idx;
          options.onWishChange?.(wish.label, wish.color);
          spawnTextBurst(wish.label, wish.color, 0.33, 1.15);
          launchRocket(
            width * (idx % 2 === 0 ? 0.18 : 0.82),
            height * (0.22 + (idx % 3) * 0.06),
            wish.color,
            idx % 2 === 0 ? 'chrysanthemum' : 'willow',
            0.95,
          );
        },
      });
    });

    // Bouquet final chaleureux + entree en Epilogue
    scheduled.push({
      at: 17.6,
      fn: () => {
        flashAlpha = 0.45;
        launchRocket(width * 0.5, height * 0.24, '#FFD06A', 'willow', 1.38);
        launchRocket(width * 0.28, height * 0.28, '#72D6FF', 'chrysanthemum', 1.2);
        launchRocket(width * 0.72, height * 0.28, '#8FF0C4', 'ring', 1.2);
      },
    });
    scheduled.push({
      at: 19.3,
      fn: () => {
        act = 'EPILOGUE';
        actTime = 0;
        seedLanterns();
        options.onActChange?.('EPILOGUE');
        sound?.playChime();
      },
    });
  };

  /**
   * @brief Lance le court decompte 3..2..1 avant minuit.
   */
  const startCountdown = () => {
    sound?.unlock();
    if (act === 'MIDNIGHT') return;
    if (reducedMotion) {
      act = 'EPILOGUE';
      options.onActChange?.('EPILOGUE');
      return;
    }
    act = 'COUNTDOWN';
    actTime = 0;
    lastCountdownSec = 4;
    options.onActChange?.('COUNTDOWN');
    launchRocket(width * 0.5, height * 0.32, '#FFD06A', 'ring', 0.85);
  };

  /**
   * @brief Reinitialise l'experience au calme de 23:59.
   */
  const replay = () => {
    scheduled = [];
    rockets = [];
    particles = [];
    lanterns = [];
    wishCursor = -1;
    lastCountdownSec = -1;
    if (reducedMotion) {
      act = 'EPILOGUE';
      options.onActChange?.('EPILOGUE');
      return;
    }
    act = 'WAITING';
    actTime = 0;
    options.onActChange?.('WAITING');
  };

  /**
   * @brief Dessine le ciel nocturne, les etoiles scintillantes et les nuages eclaires par les feux.
   * @param {number} dt Pas de temps en secondes.
   */
  const drawSkyAndClouds = (dt) => {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, '#040814');
    grad.addColorStop(0.58, '#0A152C');
    grad.addColorStop(1, '#132444');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Halo dynamique cree par l'explosion la plus recente
    if (skyGlow.intensity > 0.01) {
      const gx = skyGlow.x * width;
      const gy = skyGlow.y * height;
      const rad = ctx.createRadialGradient(gx, gy, 10, gx, gy, Math.max(width, height) * 0.62);
      rad.addColorStop(0, `rgba(${skyGlow.r}, ${skyGlow.g}, ${skyGlow.b}, ${skyGlow.intensity * 0.28})`);
      rad.addColorStop(0.55, `rgba(${skyGlow.r}, ${skyGlow.g}, ${skyGlow.b}, ${skyGlow.intensity * 0.08})`);
      rad.addColorStop(1, 'rgba(6, 11, 24, 0)');
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, width, height);
      skyGlow.intensity *= Math.pow(0.24, dt);
    }

    // Etoiles douces
    for (const s of stars) {
      const alpha = 0.42 + 0.55 * (0.5 + 0.5 * Math.sin(elapsed * s.spd + s.tw));
      ctx.fillStyle = `rgba(244, 248, 255, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Nuages translucides qui reflètent la couleur des explosions
    for (const c of clouds) {
      c.x += c.vx * dt;
      if (c.x - c.w > width + 60) c.x = -c.w - 40;
      const cr = Math.round(28 + skyGlow.r * skyGlow.intensity * 0.42);
      const cg = Math.round(44 + skyGlow.g * skyGlow.intensity * 0.36);
      const cb = Math.round(78 + skyGlow.b * skyGlow.intensity * 0.40);
      const cgRad = ctx.createRadialGradient(c.x, c.y, 10, c.x, c.y, c.w * 0.58);
      cgRad.addColorStop(0, `rgba(${cr}, ${cg}, ${cb}, 0.24)`);
      cgRad.addColorStop(1, 'rgba(10, 20, 42, 0)');
      ctx.fillStyle = cgRad;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, c.w * 0.58, c.h * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  /**
   * @brief Dessine la colline enneigee, les sapins ondulants et l'abri chaleureux eclaire a la bougie.
   * @param {number} dt Pas de temps.
   */
  const drawHorizonAndShelter = (dt) => {
    const horizonY = height * 0.84;

    // Dunes de neige reflechissant la lumiere des feux d'artifice
    const snowTintR = Math.round(20 + skyGlow.r * skyGlow.intensity * 0.30);
    const snowTintG = Math.round(34 + skyGlow.g * skyGlow.intensity * 0.26);
    const snowTintB = Math.round(58 + skyGlow.b * skyGlow.intensity * 0.32);

    ctx.beginPath();
    ctx.moveTo(0, height);
    ctx.lineTo(0, horizonY + 12);
    ctx.quadraticCurveTo(width * 0.24, horizonY - 22, width * 0.5, horizonY + 6);
    ctx.quadraticCurveTo(width * 0.78, horizonY + 26, width, horizonY - 12);
    ctx.lineTo(width, height);
    ctx.closePath();
    const snowGrad = ctx.createLinearGradient(0, horizonY - 18, 0, height);
    snowGrad.addColorStop(0, `rgb(${snowTintR + 28}, ${snowTintG + 34}, ${snowTintB + 48})`);
    snowGrad.addColorStop(1, '#081020');
    ctx.fillStyle = snowGrad;
    ctx.fill();

    // Sapins bordant la clairiere (legerement animes par le vent)
    for (const p of pines) {
      const sway = Math.sin(elapsed * 0.9 + p.swayOffset) * 2.4;
      ctx.fillStyle = '#071122';
      for (let tier = 0; tier < 3; tier += 1) {
        const ty = p.y - tier * (p.h * 0.26);
        const tw = p.w * (1 - tier * 0.22);
        const th = p.h * 0.48;
        ctx.beginPath();
        ctx.moveTo(p.x + sway * (tier + 1) * 0.45, ty - th);
        ctx.lineTo(p.x - tw * 0.5, ty);
        ctx.lineTo(p.x + tw * 0.5, ty);
        ctx.closePath();
        ctx.fill();
      }
    }

    // L'Abri chaleureux au centre (echo direct a Minuit a l'Abri)
    const cx = width * 0.5;
    const baseY = horizonY + 10;
    const cabinW = isMobile ? 74 : 108;
    const cabinH = isMobile ? 44 : 60;

    // Reflet chaud projete sur la neige devant l'abri
    const warmFloor = ctx.createRadialGradient(cx, baseY + 6, 4, cx, baseY + 10, cabinW * 1.45);
    warmFloor.addColorStop(0, 'rgba(255, 196, 98, 0.36)');
    warmFloor.addColorStop(1, 'rgba(255, 180, 72, 0)');
    ctx.fillStyle = warmFloor;
    ctx.beginPath();
    ctx.ellipse(cx, baseY + 8, cabinW * 1.45, isMobile ? 18 : 26, 0, 0, Math.PI * 2);
    ctx.fill();

    // Corps de l'abri
    ctx.fillStyle = '#181421';
    ctx.fillRect(cx - cabinW * 0.5, baseY - cabinH, cabinW, cabinH);
    // Toit enneige
    ctx.beginPath();
    ctx.moveTo(cx - cabinW * 0.62, baseY - cabinH + 4);
    ctx.lineTo(cx, baseY - cabinH - (isMobile ? 28 : 38));
    ctx.lineTo(cx + cabinW * 0.62, baseY - cabinH + 4);
    ctx.closePath();
    ctx.fillStyle = '#0E172A';
    ctx.fill();
    ctx.strokeStyle = 'rgba(220, 234, 255, 0.48)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(cx - cabinW * 0.62, baseY - cabinH + 4);
    ctx.lineTo(cx, baseY - cabinH - (isMobile ? 28 : 38));
    ctx.lineTo(cx + cabinW * 0.62, baseY - cabinH + 4);
    ctx.stroke();

    // Cheminee et fumee douce
    const chimX = cx + cabinW * 0.24;
    const chimY = baseY - cabinH - (isMobile ? 22 : 30);
    ctx.fillStyle = '#12192A';
    ctx.fillRect(chimX, chimY, 10, 18);
    if (Math.random() < dt * 7.5 && smoke.length < 22) {
      smoke.push({ x: chimX + 5, y: chimY, vx: 8 + Math.random() * 10, vy: -18 - Math.random() * 10, r: 4, life: 0, maxLife: 2.8 });
    }
    for (let i = smoke.length - 1; i >= 0; i -= 1) {
      const sm = smoke[i];
      sm.life += dt;
      if (sm.life >= sm.maxLife) {
        smoke.splice(i, 1);
        continue;
      }
      sm.x += sm.vx * dt;
      sm.y += sm.vy * dt;
      sm.r += dt * 7;
      const a = (1 - sm.life / sm.maxLife) * 0.14;
      ctx.fillStyle = `rgba(218, 228, 248, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sm.x, sm.y, sm.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fenetres dorees chaleureuses
    const pulse = 0.88 + 0.12 * Math.sin(elapsed * 3.1);
    ctx.fillStyle = `rgba(255, 210, 118, ${pulse.toFixed(3)})`;
    const winW = isMobile ? 14 : 20;
    const winH = isMobile ? 16 : 22;
    ctx.fillRect(cx - cabinW * 0.34, baseY - cabinH * 0.62, winW, winH);
    ctx.fillRect(cx + cabinW * 0.34 - winW, baseY - cabinH * 0.62, winW, winH);
    // Porte
    ctx.fillStyle = '#2A1B16';
    ctx.fillRect(cx - 7, baseY - 22, 14, 22);
  };

  /**
   * @brief Met a jour et dessine la neige physique reactive au curseur / doigt.
   * @param {number} dt Pas de temps.
   */
  const drawSnow = (dt) => {
    if (!snowEnabled) return;
    for (const f of snowFlakes) {
      if (pointer.active) {
        const dx = f.x - pointer.x;
        const dy = f.y - pointer.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 115 && dist > 1) {
          const force = (1 - dist / 115) * 420 * dt;
          f.pushX += (dx / dist) * force * 0.45 + pointer.vx * dt * 0.04;
          f.pushY += (dy / dist) * force * 0.25;
        }
      }
      f.pushX *= Math.pow(0.08, dt);
      f.pushY *= Math.pow(0.08, dt);
      f.x += (f.vx + Math.sin(elapsed + f.phase) * 9 + f.pushX) * dt;
      f.y += (f.vy + f.pushY) * dt;
      if (f.y > height + 8) {
        f.y = -6;
        f.x = Math.random() * width;
      }
      if (f.x < -10) f.x = width + 8;
      if (f.x > width + 10) f.x = -8;
      ctx.fillStyle = `rgba(235, 244, 255, ${f.alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  /**
   * @brief Dessine les lanternes celestes de l'acte final qui s'elevent doucement.
   * @param {number} dt Pas de temps.
   */
  const drawLanterns = (dt) => {
    if (act !== 'EPILOGUE') return;
    for (const l of lanterns) {
      l.y -= l.vy * dt;
      l.x += Math.sin(elapsed * 0.8 + l.wobble) * 9 * dt;
      if (l.y < -40) {
        l.y = height * 0.88;
        l.x = width * (0.08 + Math.random() * 0.84);
      }
      const w = 12 * l.scale;
      const h = 16 * l.scale;
      const g = ctx.createRadialGradient(l.x, l.y, 1, l.x, l.y, 26 * l.scale);
      g.addColorStop(0, 'rgba(255, 212, 118, 0.55)');
      g.addColorStop(1, 'rgba(255, 168, 66, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(l.x, l.y, 26 * l.scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFD782';
      ctx.fillRect(l.x - w * 0.5, l.y - h * 0.5, w, h);
    }
  };

  /**
   * @brief Dessine le message final « Bonne annee 2027 » en etincelles vivantes.
   */
  const drawEpilogueSparks = () => {
    if (act !== 'EPILOGUE') return;
    const pts = epiloguePoints.length > 0 ? epiloguePoints : morphPoints;
    const cx = width * 0.5;
    const cy = height * 0.30;
    const fadeIn = reducedMotion ? 1 : Math.min(1, actTime / 1.4);
    for (let i = 0; i < pts.length; i += 1) {
      const p = pts[i];
      const shimmer = 0.55 + 0.45 * Math.sin(elapsed * 3.6 + i * 0.57);
      ctx.fillStyle = i % 5 === 0
        ? `rgba(255, 248, 224, ${(fadeIn * shimmer).toFixed(3)})`
        : `rgba(255, 208, 106, ${(fadeIn * shimmer * 0.92).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(cx + p.x, cy + p.y, isMobile ? 1.55 : 1.85, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  /**
   * @brief Met a jour et affiche les fusees et etincelles de feu d'artifice.
   * @param {number} dt Pas de temps.
   */
  const drawFireworks = (dt) => {
    // Fusees en vol
    for (let i = rockets.length - 1; i >= 0; i -= 1) {
      const rk = rockets[i];
      rk.t += dt;
      const u = Math.min(1, rk.t / rk.dur);
      const ease = 1 - (1 - u) * (1 - u);
      rk.x = rk.sx + (rk.tx - rk.sx) * u;
      rk.y = rk.sy + (rk.ty - rk.sy) * ease;
      rk.trail.push({ x: rk.x, y: rk.y });
      if (rk.trail.length > 10) rk.trail.shift();

      for (let j = 0; j < rk.trail.length; j += 1) {
        const pt = rk.trail[j];
        const a = (j / rk.trail.length) * 0.72;
        ctx.fillStyle = `rgba(255, 224, 152, ${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 1.3 + (j / rk.trail.length) * 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
      if (u >= 1) {
        spawnBurst(rk.tx, rk.ty, rk.color, rk.style, rk.scale);
        rockets.splice(i, 1);
      }
    }

    // Etincelles / particules
    ctx.globalCompositeOperation = 'lighter';
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const pt = particles[i];
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        particles.splice(i, 1);
        continue;
      }
      if (pt.isText && pt.life < pt.hold) {
        pt.x += (pt.tx - pt.x) * Math.min(1, dt * 8.5);
        pt.y += (pt.ty - pt.y) * Math.min(1, dt * 8.5);
      } else {
        pt.vx *= Math.pow(pt.drag, dt * 60);
        pt.vy = pt.vy * Math.pow(pt.drag, dt * 60) + pt.gravity * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
      }
      const rem = 1 - pt.life / pt.maxLife;
      const tw = pt.twinkle ? 0.65 + 0.35 * Math.sin(elapsed * 18 + i) : 1;
      const a = Math.max(0, rem * tw);
      ctx.fillStyle = `rgba(${pt.r}, ${pt.g}, ${pt.b}, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (0.45 + rem * 0.55), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  };

  /**
   * @brief Boucle principale 60 fps.
   * @param {number} ts Horodatage requestAnimationFrame.
   */
  const tick = (ts) => {
    if (disposed) return;
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    elapsed += dt;
    actTime += dt;

    if (act === 'COUNTDOWN') {
      const left = Math.max(0, Math.ceil(3.0 - actTime));
      if (left !== lastCountdownSec && left > 0) {
        lastCountdownSec = left;
        options.onCountdown?.(left);
      }
      if (actTime >= 3.0) {
        startMidnightShow();
      }
    } else if (act === 'MIDNIGHT') {
      for (let i = scheduled.length - 1; i >= 0; i -= 1) {
        if (actTime >= scheduled[i].at) {
          const item = scheduled[i];
          scheduled.splice(i, 1);
          item.fn();
        }
      }
    } else if (act === 'EPILOGUE' && !reducedMotion) {
      autoFireTimer += dt;
      if (autoFireTimer >= 2.8) {
        autoFireTimer = 0;
        launchRocket(
          width * (0.14 + Math.random() * 0.72),
          height * (0.18 + Math.random() * 0.28),
          undefined,
          Math.random() < 0.4 ? 'willow' : 'chrysanthemum',
          0.85,
        );
      }
    }

    drawSkyAndClouds(dt);
    drawLanterns(dt);
    drawHorizonAndShelter(dt);
    drawEpilogueSparks();
    drawFireworks(dt);
    drawSnow(dt);

    if (flashAlpha > 0.005) {
      ctx.fillStyle = `rgba(255, 244, 214, ${flashAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);
      flashAlpha *= Math.pow(0.08, dt);
    }

    pointer.vx *= Math.pow(0.05, dt);
    pointer.vy *= Math.pow(0.05, dt);
    rafId = window.requestAnimationFrame(tick);
  };

  /**
   * @brief Met a jour la position du pointeur et depose des etincelles de cierge magique.
   * @param {number} x Position X.
   * @param {number} y Position Y.
   */
  const movePointer = (x, y) => {
    if (pointer.active) {
      pointer.vx = (x - pointer.x) * 18;
      pointer.vy = (y - pointer.y) * 18;
    }
    pointer.x = x;
    pointer.y = y;
    pointer.active = true;
    if (!reducedMotion && particles.length < (isMobile ? 280 : 720)) {
      particles.push({
        x: x + (Math.random() - 0.5) * 6,
        y: y + (Math.random() - 0.5) * 6,
        vx: (Math.random() - 0.5) * 42 + pointer.vx * 0.06,
        vy: (Math.random() - 0.5) * 42 - 14,
        r: 255,
        g: 214,
        b: 120,
        life: 0,
        maxLife: 0.42 + Math.random() * 0.28,
        size: 1.5 + Math.random() * 1.1,
        gravity: 85,
        drag: 0.94,
        twinkle: true,
      });
    }
  };

  /**
   * @brief Declenche un feu d'artifice manuel a l'endroit clique ou touche.
   * @param {number} x Position X.
   * @param {number} y Position Y.
   */
  const tapSky = (x, y) => {
    sound?.unlock();
    if (y > height * 0.78) return;
    launchRocket(x, y, undefined, Math.random() < 0.35 ? 'willow' : 'chrysanthemum', 1.0);
  };

  resize();
  window.addEventListener('resize', resize);
  if (reducedMotion) {
    drawSkyAndClouds(0.016);
    drawHorizonAndShelter(0.016);
    drawEpilogueSparks();
  }
  rafId = window.requestAnimationFrame(tick);

  return {
    startCountdown,
    replay,
    tapSky,
    movePointer,
    toggleSnow() {
      snowEnabled = !snowEnabled;
      return snowEnabled;
    },
    isSnowEnabled: () => snowEnabled,
    getAct: () => act,
    dispose() {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    },
  };
}
