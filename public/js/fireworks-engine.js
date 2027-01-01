/**
 * @file fireworks-engine.js
 * @brief Moteur physique de feux d'artifice haute fidelite partage par les rendus 3D, 2.5D et Leger :
 *        - 7 types authentiques : peony, chrysanthemum, willow, palm, crackle, ring, double,
 *        - Physique : fusee courbee avec trainee d'etincelles, trainees de freinage aerodynamique, gravite,
 *          transition thermique de couleur (blanc incandescent -> couleur -> braise), scintillement,
 *        - Fumee persistante derivante, flash lumineux d'ambiance et texte en etincelles (2026 -> 2027, prenom ami).
 */

export const SHELL_TYPES = Object.freeze([
  'peony',
  'chrysanthemum',
  'willow',
  'palm',
  'crackle',
  'ring',
  'double',
]);

const SHELL_PALETTES = Object.freeze([
  { hot: [1.0, 0.98, 0.88], mid: [1.0, 0.78, 0.30], cool: [0.88, 0.38, 0.08] }, // Or brocade champagne
  { hot: [0.94, 1.0, 0.96], mid: [0.16, 1.0, 0.44], cool: [0.05, 0.55, 0.22] }, // Emeraude intense (video)
  { hot: [1.0, 0.92, 0.94], mid: [1.0, 0.16, 0.28], cool: [0.68, 0.05, 0.12] }, // Rubis cramoisi (video)
  { hot: [0.96, 0.97, 1.0], mid: [0.46, 0.74, 1.0], cool: [0.16, 0.34, 0.88] }, // Bleu glacier
  { hot: [1.0, 0.94, 1.0], mid: [0.82, 0.42, 1.0], cool: [0.42, 0.10, 0.74] }, // Violet electrique (video)
  { hot: [1.0, 0.96, 0.86], mid: [1.0, 0.58, 0.18], cool: [0.78, 0.22, 0.06] }, // Ambre braise (video)
]);

/**
 * @brief Echantillonne les points 2D d'un texte (ex. "2027" ou prenom d'ami) pour l'ecrire en etincelles.
 * @param {string} label Texte a tracer.
 * @param {number} maxPoints Plafond de particules.
 * @return {Array<{x: number, y: number}>} Coordonnees normalisees centrees.
 */
export function sampleSparkTextPoints(label, maxPoints = 220) {
  if (typeof document === 'undefined' || !label) return [];
  const cvs = document.createElement('canvas');
  cvs.width = 560;
  cvs.height = 150;
  const ctx = cvs.getContext('2d');
  if (!ctx) return [];
  ctx.clearRect(0, 0, cvs.width, cvs.height);
  const clean = String(label).trim().slice(0, 18);
  let fontSize = clean.length <= 4 ? 118 : (clean.length <= 9 ? 84 : 58);
  ctx.font = `700 ${fontSize}px "Cormorant Garamond", Georgia, serif`;
  while (ctx.measureText(clean).width > 500 && fontSize > 32) {
    fontSize -= 4;
    ctx.font = `700 ${fontSize}px "Cormorant Garamond", Georgia, serif`;
  }
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(clean, cvs.width * 0.5, cvs.height * 0.52);

  const data = ctx.getImageData(0, 0, cvs.width, cvs.height).data;
  const pts = [];
  const step = clean.length <= 5 ? 4 : 5;
  for (let y = 0; y < cvs.height; y += step) {
    for (let x = 0; x < cvs.width; x += step) {
      if (data[(y * cvs.width + x) * 4 + 3] > 140) {
        pts.push({
          x: (x - cvs.width * 0.5) / 56,
          y: -(y - cvs.height * 0.52) / 56,
        });
      }
    }
  }
  // Melange deterministe leger et plafonnement
  for (let i = pts.length - 1; i > 0; i -= 1) {
    const k = Math.floor(((i * 9301 + 49297) % 233280) / 233280 * (i + 1));
    [pts[i], pts[k]] = [pts[k], pts[i]];
  }
  if (pts.length > maxPoints) pts.length = maxPoints;
  return pts;
}

/**
 * @brief Cree la simulation physique de feux d'artifice (shells, etoiles, trainees, fumee, eclairs).
 * @param {{
 *   maxStars?: number,
 *   maxSmoke?: number,
 *   sound?: object|null,
 *   onFlash?: (rgb: [number, number, number], strength: number, pos: {x: number, y: number, z: number}) => void
 * }} [options] Options de budget et callbacks son/lumiere.
 * @return {object} API de simulation.
 */
export function createFireworksPhysics(options = {}) {
  const maxStars = options.maxStars || 2200;
  const maxSmoke = options.maxSmoke || 64;
  const sound = options.sound || null;
  const onFlash = options.onFlash || (() => {});

  const rockets = [];
  const stars = [];
  const smoke = [];
  const flares = [];
  let flashStrength = 0;
  let flashColor = [1.0, 0.82, 0.48];
  let flashPos = { x: 4, y: 12, z: -20 };
  let shellCounter = 0;

  const pushFlare = (x, y, z, col, size, maxLife = 0.55) => {
    if (flares.length >= 24) flares.shift();
    flares.push({ x, y, z, r: col[0], g: col[1], b: col[2], size, life: 0, maxLife });
  };

  const pushStar = (st) => {
    if (stars.length >= maxStars) stars.shift();
    stars.push(st);
  };

  const pushSmoke = (x, y, z, col, size) => {
    if (smoke.length >= maxSmoke) smoke.shift();
    smoke.push({
      x, y, z,
      vx: 0.42 + (Math.random() - 0.5) * 0.35,
      vy: 0.25 + Math.random() * 0.22,
      vz: (Math.random() - 0.5) * 0.2,
      r: col[0], g: col[1], b: col[2],
      life: 0,
      maxLife: 4.8 + Math.random() * 2.8,
      size,
    });
  };

  const spawnBurst = (origin, type, palIdx, scale = 1.0) => {
    const pal = SHELL_PALETTES[palIdx % SHELL_PALETTES.length];
    const goldPal = SHELL_PALETTES[0];
    const isHeavy = type === 'willow' || type === 'chrysanthemum' || type === 'double';
    const baseCount = Math.round((type === 'palm' ? 68 : (type === 'ring' ? 104 : (isHeavy ? 196 : 148))) * scale);
    const tiltX = (Math.random() - 0.5) * 1.1;
    const tiltZ = (Math.random() - 0.5) * 0.9;

    // Flash lumineux puissant + starburst optique type video de reference
    flashStrength = Math.min(1.0, 1.0 * scale);
    flashColor = [...pal.mid];
    flashPos = { ...origin };
    pushFlare(origin.x, origin.y, origin.z, pal.mid, (isHeavy ? 9.5 : 7.8) * scale, isHeavy ? 0.68 : 0.54);
    onFlash(flashColor, flashStrength, flashPos);

    // Delai acoustique vitesse du son (distance ~25-45m)
    const dist = Math.hypot(origin.x - 1, origin.y - 2, origin.z - 8);
    sound?.playBurst(0.88 * scale, isHeavy || scale >= 1.2, {
      delayMs: Math.round(Math.min(460, Math.max(150, dist * 7.5))),
      crackle: type === 'crackle' || type === 'chrysanthemum',
    });

    // Halo volumetrique colore illumine de l'interieur (emeraude / rubis / or)
    for (let s = 0; s < 4; s += 1) {
      pushSmoke(
        origin.x + (Math.random() - 0.5) * 2.1,
        origin.y + (Math.random() - 0.5) * 1.6,
        origin.z + (Math.random() - 0.5) * 1.2,
        pal.mid,
        (3.4 + Math.random() * 2.4) * scale,
      );
    }

    const emitShellRing = (count, speedMul, usePal, trailLen, dragVal, gravVal, lifeMul, crackleChild = false) => {
      for (let i = 0; i < count; i += 1) {
        let vx = 0;
        let vy = 0;
        let vz = 0;
        if (type === 'ring') {
          const a = (i / count) * Math.PI * 2;
          const sp = (11.2 + Math.random() * 0.9) * scale * speedMul;
          const rx = Math.cos(a) * sp;
          const ry = Math.sin(a) * sp;
          vx = rx;
          vy = ry * Math.cos(tiltX);
          vz = ry * Math.sin(tiltX) + rx * Math.sin(tiltZ) * 0.25;
        } else {
          const u = Math.random();
          const v = Math.random();
          const theta = 2 * Math.PI * u;
          const phi = Math.acos(2 * v - 1);
          const jitter = type === 'peony' || type === 'chrysanthemum' ? (0.86 + Math.random() * 0.24) : (0.52 + Math.random() * 0.64);
          const sp = (type === 'willow' ? 11.4 : (type === 'palm' ? 13.0 : 12.2)) * jitter * scale * speedMul;
          vx = Math.sin(phi) * Math.cos(theta) * sp;
          vy = Math.cos(phi) * sp * (type === 'palm' ? 1.22 : 1.0);
          vz = Math.sin(phi) * Math.sin(theta) * sp;
        }
        pushStar({
          x: origin.x, y: origin.y, z: origin.z,
          px: origin.x, py: origin.y, pz: origin.z,
          tx: origin.x, ty: origin.y, tz: origin.z,
          vx, vy, vz,
          drag: dragVal * 0.86,
          grav: gravVal,
          pal: usePal,
          trail: trailLen,
          crackle: crackleChild,
          crackleDone: false,
          life: 0,
          maxLife: (2.05 + Math.random() * 1.2) * lifeMul,
          size: (type === 'palm' ? 2.25 : 1.55) * scale,
          twinkle: Math.random() * 12,
        });
      }
    };

    if (type === 'willow') {
      emitShellRing(baseCount, 0.98, goldPal, true, 1.48, 3.65, 1.7, false);
      emitShellRing(Math.round(baseCount * 0.22), 0.42, goldPal, false, 2.2, 1.6, 1.2, true);
    } else if (type === 'palm') {
      emitShellRing(baseCount, 1.08, goldPal, true, 1.12, 4.4, 1.28, true);
    } else if (type === 'chrysanthemum') {
      emitShellRing(baseCount, 1.06, pal, true, 1.68, 2.95, 1.42, false);
      emitShellRing(Math.round(baseCount * 0.2), 0.52, goldPal, false, 2.1, 2.4, 1.0, false);
    } else if (type === 'crackle') {
      emitShellRing(baseCount, 0.96, pal, true, 1.85, 3.0, 1.05, true);
    } else if (type === 'double') {
      emitShellRing(Math.round(baseCount * 0.72), 1.08, pal, true, 1.72, 3.0, 1.32, false);
      emitShellRing(Math.round(baseCount * 0.5), 0.58, goldPal, true, 1.9, 2.7, 1.18, true);
    } else {
      emitShellRing(baseCount, 1.02, pal, type === 'ring' || type === 'peony', 1.8, 3.0, 1.12, type === 'peony');
    }
  };

  /**
   * @brief Lance une fusee courbe vers (tx, ty, tz) avec trainee d'etincelles.
   * @param {number} tx Cible X.
   * @param {number} ty Cible Y.
   * @param {number} tz Cible Z.
   * @param {{ type?: string, palette?: number, scale?: number, launchX?: number }} [opts] Options de bombe.
   */
  const launchShell = (tx, ty, tz, opts = {}) => {
    const type = opts.type || SHELL_TYPES[shellCounter % SHELL_TYPES.length];
    const palette = typeof opts.palette === 'number' ? opts.palette : (shellCounter % SHELL_PALETTES.length);
    shellCounter += 1;
    const scale = opts.scale || 1.0;
    const startX = typeof opts.launchX === 'number' ? opts.launchX : (tx + (Math.random() - 0.5) * 4.5);
    const start = { x: startX, y: 0.4, z: tz + 2.5 };
    const curveOffset = (Math.random() - 0.5) * 3.2;
    rockets.push({
      start,
      ctrl: { x: (startX + tx) * 0.5 + curveOffset, y: ty * 0.65, z: tz + 1.0 },
      end: { x: tx, y: ty, z: tz },
      t: 0,
      dur: 0.85 + Math.random() * 0.25,
      type,
      palette,
      scale,
    });
    sound?.playWhoosh();
  };

  /**
   * @brief Ecrit un mot ou une annee (ex. "2027" ou prenom d'ami) en etincelles vivantes dans le ciel !
   * @param {string} label Texte court a former.
   * @param {{ x?: number, y?: number, z?: number, palette?: number, holdSec?: number, maxPoints?: number }} [opts]
   */
  const spawnSparkText = (label, opts = {}) => {
    const pts = sampleSparkTextPoints(label, opts.maxPoints || 240);
    const cx = opts.x ?? 2.8;
    const cy = opts.y ?? 10.6;
    const cz = opts.z ?? -22.0;
    const pal = SHELL_PALETTES[(opts.palette ?? 0) % SHELL_PALETTES.length];
    const hold = opts.holdSec ?? 3.6;

    flashStrength = 0.85;
    flashColor = [...pal.mid];
    flashPos = { x: cx, y: cy, z: cz };
    onFlash(flashColor, flashStrength, flashPos);
    sound?.playBurst(1.15, true, { delayMs: 140, crackle: true });

    for (const pt of pts) {
      pushStar({
        x: cx + pt.x * 0.4,
        y: cy + pt.y * 0.4,
        z: cz,
        px: cx + pt.x * 0.4,
        py: cy + pt.y * 0.4,
        pz: cz,
        targetX: cx + pt.x * 1.48,
        targetY: cy + pt.y * 1.48,
        targetZ: cz,
        vx: (Math.random() - 0.5) * 0.35,
        vy: (Math.random() - 0.5) * 0.35,
        vz: 0,
        drag: 1.4,
        grav: 0.42,
        pal,
        trail: false,
        textStar: true,
        holdTime: hold * (0.85 + Math.random() * 0.25),
        life: 0,
        maxLife: hold + 1.4 + Math.random() * 0.6,
        size: 1.35,
        twinkle: Math.random() * 14,
      });
    }
  };

  /**
   * @brief Avance d'un pas de simulation deterministe dt.
   * @param {number} dt Delta temps en secondes.
   */
  const step = (dt) => {
    flashStrength *= Math.pow(0.11, dt);

    // 1) Fusees ascendantes courbes + trainee de braises
    for (let i = rockets.length - 1; i >= 0; i -= 1) {
      const r = rockets[i];
      r.t += dt;
      const u = Math.min(1, r.t / r.dur);
      const inv = 1 - u;
      const x = inv * inv * r.start.x + 2 * inv * u * r.ctrl.x + u * u * r.end.x;
      const y = inv * inv * r.start.y + 2 * inv * u * r.ctrl.y + u * u * r.end.y;
      const z = inv * inv * r.start.z + 2 * inv * u * r.ctrl.z + u * u * r.end.z;
      r.x = x;
      r.y = y;
      r.z = z;

      // Etincelles chaudes dans le sillage
      for (let k = 0; k < 2; k += 1) {
        pushStar({
          x: x + (Math.random() - 0.5) * 0.14,
          y: y + (Math.random() - 0.5) * 0.14,
          z,
          px: x, py: y, pz: z,
          vx: (Math.random() - 0.5) * 0.7,
          vy: -1.1 - Math.random() * 0.8,
          vz: (Math.random() - 0.5) * 0.6,
          drag: 2.2,
          grav: 2.4,
          pal: SHELL_PALETTES[0],
          trail: false,
          life: 0,
          maxLife: 0.34 + Math.random() * 0.22,
          size: 0.78,
          twinkle: Math.random() * 10,
        });
      }

      if (u >= 1) {
        spawnBurst(r.end, r.type, r.palette, r.scale);
        rockets.splice(i, 1);
      }
    }

    // 2) Etoiles pyrotechniques + trainee + crepitement secondaire
    for (let i = stars.length - 1; i >= 0; i -= 1) {
      const s = stars[i];
      s.life += dt;
      if (s.life >= s.maxLife) {
        stars.splice(i, 1);
        continue;
      }
      s.tx = s.px;
      s.ty = s.py;
      s.tz = s.pz;
      s.px = s.x;
      s.py = s.y;
      s.pz = s.z;

      if (s.textStar) {
        if (s.life < s.holdTime) {
          s.x += (s.targetX - s.x) * Math.min(1, dt * 5.2);
          s.y += (s.targetY - s.y) * Math.min(1, dt * 5.2);
        } else {
          s.vy -= s.grav * dt * 2.2;
          s.x += (Math.random() - 0.5) * 0.01;
          s.y += s.vy * dt;
        }
        continue;
      }

      const damping = Math.exp(-s.drag * dt);
      s.vx *= damping;
      s.vy = s.vy * damping - s.grav * dt;
      s.vz *= damping;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;

      if (s.trail && Math.random() < 0.38 && stars.length < maxStars - 10) {
        stars.push({
          x: s.x, y: s.y, z: s.z,
          px: s.px, py: s.py, pz: s.pz,
          vx: s.vx * 0.08, vy: s.vy * 0.08, vz: s.vz * 0.08,
          drag: 3.0, grav: 0.6,
          pal: s.pal,
          trail: false,
          life: 0,
          maxLife: 0.28 + Math.random() * 0.14,
          size: s.size * 0.55,
          twinkle: s.twinkle,
        });
      }

      if (s.crackle && !s.crackleDone && s.life > s.maxLife * 0.56) {
        s.crackleDone = true;
        pushFlare(s.x, s.y, s.z, s.pal.hot, 2.4, 0.24);
        for (let c = 0; c < 6; c += 1) {
          pushStar({
            x: s.x, y: s.y, z: s.z,
            px: s.x, py: s.y, pz: s.z,
            tx: s.x, ty: s.y, tz: s.z,
            vx: (Math.random() - 0.5) * 5.6,
            vy: (Math.random() - 0.5) * 5.2,
            vz: (Math.random() - 0.5) * 4.4,
            drag: 2.9, grav: 2.1,
            pal: SHELL_PALETTES[0],
            trail: false,
            life: 0,
            maxLife: 0.42 + Math.random() * 0.28,
            size: 1.05,
            twinkle: Math.random() * 18,
          });
        }
      }
    }

    // 3) Fumee derivante et halos optiques starburst
    for (let i = smoke.length - 1; i >= 0; i -= 1) {
      const m = smoke[i];
      m.life += dt;
      if (m.life >= m.maxLife) {
        smoke.splice(i, 1);
        continue;
      }
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.z += m.vz * dt;
      m.size += dt * 0.85;
    }

    for (let i = flares.length - 1; i >= 0; i -= 1) {
      const f = flares[i];
      f.life += dt;
      if (f.life >= f.maxLife) {
        flares.splice(i, 1);
      }
    }
  };

  /**
   * @brief Calcule la couleur thermique (blanc incandescent -> couleur vive -> braise sombre) d'une etoile.
   * @param {object} s Etoile.
   * @return {[number, number, number, number]} [r, g, b, alpha].
   */
  const starColor = (s) => {
    const u = Math.min(1, s.life / s.maxLife);
    const flicker = 0.78 + 0.22 * Math.sin(s.life * 28 + s.twinkle);
    let r; let g; let b;
    if (u < 0.2) {
      const k = u / 0.2;
      r = s.pal.hot[0] + (s.pal.mid[0] - s.pal.hot[0]) * k;
      g = s.pal.hot[1] + (s.pal.mid[1] - s.pal.hot[1]) * k;
      b = s.pal.hot[2] + (s.pal.mid[2] - s.pal.hot[2]) * k;
    } else {
      const k = (u - 0.2) / 0.8;
      r = s.pal.mid[0] + (s.pal.cool[0] - s.pal.mid[0]) * k;
      g = s.pal.mid[1] + (s.pal.cool[1] - s.pal.mid[1]) * k;
      b = s.pal.mid[2] + (s.pal.cool[2] - s.pal.mid[2]) * k;
    }
    const alpha = Math.max(0, Math.pow(1 - u, 1.35)) * flicker;
    return [r, g, b, alpha];
  };

  return {
    rockets,
    stars,
    smoke,
    flares,
    launchShell,
    spawnBurst,
    spawnSparkText,
    step,
    starColor,
    getFlash: () => ({ strength: flashStrength, color: flashColor, pos: flashPos }),
    reset() {
      rockets.length = 0;
      stars.length = 0;
      smoke.length = 0;
      flares.length = 0;
      flashStrength = 0;
    },
  };
}
