/**
 * @file countdown-particles.js
 * @brief Decompte et « 2027 » en veritables billes/spheres metalliques 3D sur canvas :
 *        - Sprites 64x64 pre-rendus (speculaire chaud, degrade spherique champagne/nacre, ombre propre, reflet Fresnel),
 *        - Profondeur Z sculptee, rotation orbitale Y en perspective et tri back-to-front pour un vrai volume 3D,
 *        - Respect strict de prefers-reduced-motion et adaptation automatique mobile (320px -> 1366px+).
 */

const IVORY_RGB = [246, 242, 234];
const GOLD_RGB = [242, 200, 112];
const SCATTER_RGB = [255, 224, 152];

/**
 * @brief Pre-rend une sphere 3D metallique ou nacree avec speculaire, ombre hemispherique et rebond Fresnel.
 * @param {{ hi: string, mid: string, shade: string, core: string, rim: string }} pal Palette de la bille.
 * @return {HTMLCanvasElement} Sprite 64x64 pret pour drawImage.
 */
function buildSphereSprite(pal) {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (!g) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.44;

  // Base spherique eclairee depuis haut-gauche
  const body = g.createRadialGradient(cx - r * 0.34, cy - r * 0.34, r * 0.08, cx, cy, r);
  body.addColorStop(0.0, pal.hi);
  body.addColorStop(0.32, pal.mid);
  body.addColorStop(0.76, pal.shade);
  body.addColorStop(1.0, pal.core);
  g.fillStyle = body;
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fill();

  // Rebond Fresnel subtil en bas a droite (donne un volume de verre/metal 3D)
  const rim = g.createRadialGradient(cx + r * 0.44, cy + r * 0.46, r * 0.04, cx + r * 0.25, cy + r * 0.28, r * 0.72);
  rim.addColorStop(0.0, pal.rim);
  rim.addColorStop(0.55, 'rgba(255, 255, 255, 0)');
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = rim;
  g.beginPath();
  g.arc(cx, cy, r * 0.96, 0, Math.PI * 2);
  g.fill();

  // Reflet speculaire net haut-gauche
  const spec = g.createRadialGradient(cx - r * 0.36, cy - r * 0.36, 0.5, cx - r * 0.32, cy - r * 0.32, r * 0.30);
  spec.addColorStop(0.0, 'rgba(255, 255, 255, 0.98)');
  spec.addColorStop(0.45, 'rgba(255, 252, 236, 0.58)');
  spec.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
  g.fillStyle = spec;
  g.beginPath();
  g.arc(cx - r * 0.32, cy - r * 0.32, r * 0.30, 0, Math.PI * 2);
  g.fill();

  // Micro contour sombre pour separer proprement chaque bille en 3D
  g.globalCompositeOperation = 'source-over';
  g.strokeStyle = 'rgba(4, 8, 16, 0.48)';
  g.lineWidth = 1.6;
  g.beginPath();
  g.arc(cx, cy, r - 0.8, 0, Math.PI * 2);
  g.stroke();
  return c;
}

/**
 * @brief Cree les sprites 3D pre-calcules (or champagne, or scintillant, perle nacree, ombre AO).
 * @return {{ gold: HTMLCanvasElement, goldHi: HTMLCanvasElement, ivory: HTMLCanvasElement, ao: HTMLCanvasElement }}
 */
function createBeadSprites() {
  const ao = document.createElement('canvas');
  ao.width = 48;
  ao.height = 48;
  const ag = ao.getContext('2d');
  if (ag) {
    const gr = ag.createRadialGradient(24, 24, 2, 24, 24, 22);
    gr.addColorStop(0, 'rgba(3, 6, 12, 0.62)');
    gr.addColorStop(0.6, 'rgba(3, 6, 12, 0.24)');
    gr.addColorStop(1, 'rgba(3, 6, 12, 0)');
    ag.fillStyle = gr;
    ag.fillRect(0, 0, 48, 48);
  }
  return {
    gold: buildSphereSprite({
      hi: '#fff5d1',
      mid: '#ebc267',
      shade: '#8c5f1f',
      core: '#2e1b06',
      rim: 'rgba(182, 206, 242, 0.30)',
    }),
    goldHi: buildSphereSprite({
      hi: '#ffffff',
      mid: '#ffdf8c',
      shade: '#b98229',
      core: '#452809',
      rim: 'rgba(255, 244, 210, 0.42)',
    }),
    ivory: buildSphereSprite({
      hi: '#ffffff',
      mid: '#e6ebf4',
      shade: '#7c8ca6',
      core: '#222b3d',
      rim: 'rgba(255, 226, 168, 0.26)',
    }),
    ao,
  };
}

/**
 * @brief Calcule la mise en page compacte du decompte ou de « 2027 » apres minuit.
 * @param {number} targetMs Horodatage cible (minuit 2027).
 * @param {number} width Largeur logique du canvas.
 * @param {number} height Hauteur logique du canvas.
 * @return {{ mode: 'countdown'|'year', parts: Array<{ val: string, lbl: string, isSec: boolean }>, centers: Array<{ x: number, y: number }>, fontSize: number, step: number }}
 */
function computeLayout(targetMs, width, height) {
  const diffMs = targetMs - Date.now();
  const isMob = width < 420;
  const step = isMob ? 3.9 : 4.8;

  if (diffMs <= 0) {
    // Minuit passe : grand « 2027 » monumental en perles 3D tournantes + voeux
    const fontSize = Math.min(isMob ? 110 : 204, Math.max(82, width * 0.33), height * 0.82);
    return {
      mode: 'year',
      parts: [{ val: '2027', lbl: 'Paix · Bonheur · Santé · Réussite', isSec: true }],
      centers: [{ x: width * 0.5, y: height * 0.43 }],
      fontSize,
      step,
    };
  }

  const totalSec = Math.floor(diffMs / 1000);
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const pad = (n) => String(Math.max(0, n)).padStart(2, '0');

  const parts = [
    { val: pad(hours), lbl: 'Heures', isSec: false },
    { val: pad(minutes), lbl: 'Minutes', isSec: false },
    { val: pad(seconds), lbl: 'Secondes', isSec: true },
  ];

  const fontSize = Math.min(isMob ? 64 : 114, Math.max(48, width * (isMob ? 0.19 : 0.185)), height * 0.66);
  const centers = [
    { x: width * 0.185, y: height * 0.42 },
    { x: width * 0.50,  y: height * 0.47 },
    { x: width * 0.815, y: height * 0.42 },
  ];
  return { mode: 'countdown', parts, centers, fontSize, step };
}

/**
 * @brief Echantillonne les glyphes d'un bloc numerique en billes 2.5D recyclees.
 * @param {CanvasRenderingContext2D} offCtx Contexte de lecture hors-ecran.
 * @param {object} cfg Geometrie et materiau du bloc.
 * @param {Array<object>} pool Particules precedentes pour transition fluide.
 * @param {boolean} reduceMotion Desactive la dispersion initiale.
 * @return {Array<object>} Particules du bloc.
 */
function sampleBlock(offCtx, cfg, pool, reduceMotion) {
  const { part, center, fontSize, step, slot, w, h, rgb } = cfg;
  offCtx.clearRect(0, 0, w, h);
  offCtx.font = `600 ${fontSize}px "Fraunces", Georgia, serif`;
  offCtx.textAlign = 'center';
  offCtx.textBaseline = 'middle';
  offCtx.fillStyle = '#FFFFFF';
  offCtx.fillText(part.val, center.x, center.y);

  const bw = Math.ceil(fontSize * (part.val.length > 2 ? 4.4 : 2.1));
  const bh = Math.ceil(fontSize * 1.4);
  const x0 = Math.max(0, Math.floor(center.x - bw / 2));
  const y0 = Math.max(0, Math.floor(center.y - bh / 2));
  const x1 = Math.min(w, Math.ceil(center.x + bw / 2));
  const y1 = Math.min(h, Math.ceil(center.y + bh / 2));
  if (x1 <= x0 || y1 <= y0) return [];

  const data = offCtx.getImageData(x0, y0, x1 - x0, y1 - y0).data;
  const rw = x1 - x0;
  const baseR = w < 420 ? 1.88 : 2.52;
  const out = [];
  let cursor = 0;

  for (let y = 0; y < y1 - y0; y += step) {
    for (let x = 0; x < rw; x += step) {
      const ix = Math.round(x);
      const iy = Math.round(y);
      if (data[(iy * rw + ix) * 4 + 3] <= 112) continue;
      const ox = x0 + ix;
      const oy = y0 + iy;
      const prev = pool[cursor++];
      if (prev) {
        prev.ox = ox;
        prev.oy = oy;
        prev.tr = rgb[0];
        prev.tg = rgb[1];
        prev.tb = rgb[2];
        prev.metal = part.isSec;
        out.push(prev);
      } else {
        // Profondeur sculptee (-1..+1) pour un vrai volume de grappe 3D en rotation
        const sculptZ = (Math.random() - 0.45) * 18;
        out.push({
          ox, oy,
          x: ox,
          y: oy,
          vx: 0, vy: 0, z: 0.72 + Math.random() * 0.46,
          sz: sculptZ,
          cr: rgb[0], cg: rgb[1], cb: rgb[2],
          tr: rgb[0], tg: rgb[1], tb: rgb[2],
          metal: part.isSec, slot,
          r: baseR + Math.random() * 0.34,
        });
      }
    }
  }
  return out;
}

/**
 * @brief Reevalue les positions cibles de tous les chiffres et libelles.
 * @param {object} state Etat mutable du decompte.
 */
function sampleAll(state) {
  if (state.w <= 0 || state.h <= 0) return;
  const layout = computeLayout(state.targetMs, state.w, state.h);
  state.offscreen.width = state.w;
  state.offscreen.height = state.h;
  const pools = new Map();
  for (const p of state.particles) {
    const arr = pools.get(p.slot) || [];
    arr.push(p);
    pools.set(p.slot, arr);
  }
  const next = [];
  layout.parts.forEach((part, idx) => {
    const slot = `u${idx}`;
    const rgb = part.isSec ? GOLD_RGB : IVORY_RGB;
    const list = sampleBlock(
      state.offCtx,
      { part, center: layout.centers[idx], fontSize: layout.fontSize, step: layout.step, slot, w: state.w, h: state.h, rgb },
      pools.get(slot) || [],
      state.reduceMotion,
    );
    next.push(...list);
  });
  state.mode = layout.mode;
  state.particles = next;
  const labelGap = layout.mode === 'year'
    ? Math.min(68, layout.fontSize * 0.52)
    : Math.min(64, layout.fontSize * 0.58);
  state.labels = layout.parts.map((p, i) => ({
    x: layout.centers[i].x,
    y: Math.min(state.h - 10, layout.centers[i].y + labelGap),
    text: p.lbl.toUpperCase(),
    isSec: p.isSec,
  }));
}

/**
 * @brief Dessine une frame complete des billes 2.5D, reflets or et libelles.
 * @param {object} state Etat mutable.
 * @param {number} time Temps animation ms.
 * @param {number} stepScale Facteur de delta normalise 60 fps.
 */
function drawFrame(state, time, stepScale) {
  const { ctx, w, h, pointer, reduceMotion } = state;
  ctx.clearRect(0, 0, w, h);

  const radius = w < 400 ? 50 : 70;
  const damp = Math.pow(0.50, stepScale);
  const spring = 0.52 * stepScale;
  const colStep = Math.min(1, 0.30 * stepScale);
  const parNormX = !reduceMotion && pointer.active ? (pointer.x / w - 0.5) : Math.sin(time * 0.00055) * 0.14;
  const parNormY = !reduceMotion && pointer.active ? (pointer.y / h - 0.5) : Math.cos(time * 0.00042) * 0.10;
  // Rotation orbitale 3D en perspective autour de l'axe Y pour la sculpture « 2027 »
  const spinAng = state.mode === 'year' && !reduceMotion ? Math.sin(time * 0.00078) * 0.25 : 0;
  const spinCos = Math.cos(spinAng);
  const spinSin = Math.sin(spinAng);
  const midX = w * 0.5;
  const midY = h * 0.43;
  const fov = 760;
  const { sprites } = state;

  // Separateurs fins en billes 3D or uniquement en mode decompte (masques pour « 2027 »)
  if (state.mode !== 'year') {
    for (const sx of [w * 0.34, w * 0.66]) {
      ctx.drawImage(sprites.ao, sx - 5, h * 0.38 - 4, 12, 12);
      ctx.drawImage(sprites.goldHi, sx - 3.5, h * 0.38 - 3.5, 7, 7);
      ctx.drawImage(sprites.ao, sx - 5, h * 0.52 - 4, 12, 12);
      ctx.drawImage(sprites.goldHi, sx - 3.5, h * 0.52 - 3.5, 7, 7);
    }
  }

  const drawList = [];
  for (let i = 0; i < state.particles.length; i += 1) {
    const p = state.particles[i];
    if (!reduceMotion && pointer.active) {
      const dx = p.x - pointer.x;
      const dy = p.y - pointer.y;
      const dist = Math.hypot(dx, dy);
      if (dist < radius && dist > 0.1) {
        const ratio = 1 - dist / radius;
        const push = ratio * ratio * 15;
        p.vx += (dx / dist) * push + pointer.vx * ratio * 0.22;
        p.vy += (dy / dist) * push + pointer.vy * ratio * 0.22;
      }
    }
    p.vx = (p.vx + (p.ox - p.x) * spring) * damp;
    p.vy = (p.vy + (p.oy - p.y) * spring) * damp;
    p.x += p.vx * stepScale;
    p.y += p.vy * stepScale;
    if (!pointer.active && Math.abs(p.ox - p.x) < 0.3 && Math.abs(p.oy - p.y) < 0.3) {
      p.x = p.ox;
      p.y = p.oy;
      p.vx = 0;
      p.vy = 0;
    }
    p.cr += (p.tr - p.cr) * colStep;
    p.cg += (p.tg - p.cg) * colStep;
    p.cb += (p.tb - p.cb) * colStep;

    const relX = p.x - midX;
    const relY = p.y - midY;
    const localZ = (p.sz || 0) + (state.mode === 'year' && !reduceMotion ? Math.sin(time * 0.0012 + relX * 0.018) * 3.5 : 0);
    const rx = relX * spinCos + localZ * spinSin;
    const rz = -relX * spinSin + localZ * spinCos;
    const persp = fov / Math.max(180, fov - rz);
    const px = midX + rx * persp + parNormX * 6 * persp;
    const py = midY + relY * persp + parNormY * 4 * persp;
    const pr = Math.max(1.2, p.r * persp * (0.90 + p.z * 0.14));
    const scatter = Math.hypot(p.x - p.ox, p.y - p.oy) > 12;
    const glint = p.metal && !reduceMotion ? Math.sin(time * 0.0044 + px * 0.045 + py * 0.032) : 0;
    const spr = scatter || glint > 0.62 ? sprites.goldHi : (p.metal ? sprites.gold : sprites.ivory);
    drawList.push({ px, py, pr, pz: rz, spr });
  }

  // Tri back-to-front : les billes du premier plan recouvrent naturellement celles en arriere-plan
  drawList.sort((a, b) => a.pz - b.pz);
  for (let i = 0; i < drawList.length; i += 1) {
    const d = drawList[i];
    const sz = d.pr * 2.28;
    const half = sz * 0.5;
    ctx.drawImage(sprites.ao, d.px - half + 1.4, d.py - half + 2.0, sz * 1.12, sz * 1.12);
    ctx.drawImage(d.spr, d.px - half, d.py - half, sz, sz);
  }

  ctx.font = `600 ${w < 400 ? 9.5 : 11}px "JetBrains Mono", ui-monospace, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const l of state.labels) {
    ctx.fillStyle = l.isSec ? 'rgba(255, 220, 134, 0.96)' : 'rgba(226, 234, 246, 0.82)';
    ctx.fillText(l.text, l.x, l.y);
  }
  pointer.vx *= 0.84;
  pointer.vy *= 0.84;
}

/**
 * @brief Initialise le decompte lumineux 2.5D en billes facon BYUNA dans l'entete.
 * @param {HTMLCanvasElement|null} canvas Canvas cible.
 * @param {{ targetMs: number, reducedMotion?: boolean }} opts Options de cible.
 * @return {{ refresh: () => void, destroy: () => void }} Controleur.
 */
export function createCountdownParticles(canvas, opts) {
  if (!canvas) return { refresh: () => {}, destroy: () => {} };
  const ctx = canvas.getContext('2d');
  const offscreen = document.createElement('canvas');
  const offCtx = offscreen.getContext('2d', { willReadFrequently: true });
  if (!ctx || !offCtx) return { refresh: () => {}, destroy: () => {} };

  const state = {
    ctx, offscreen, offCtx,
    sprites: createBeadSprites(),
    reduceMotion: Boolean(opts.reducedMotion),
    targetMs: opts.targetMs,
    pointer: { x: -9999, y: -9999, vx: 0, vy: 0, active: false },
    w: 0, h: 0, dpr: 1,
    particles: [], labels: [],
    lastSecKey: '', lastTime: 0, rafId: 0, disposed: false,
  };

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    state.w = Math.max(1, Math.round(rect.width));
    state.h = Math.max(1, Math.round(rect.height));
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = state.w * state.dpr;
    canvas.height = state.h * state.dpr;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    sampleAll(state);
  };

  const tick = (time) => {
    if (state.disposed) return;
    if (document.hidden) {
      state.lastTime = 0;
      state.rafId = window.requestAnimationFrame(tick);
      return;
    }
    const dt = state.lastTime ? Math.min(0.05, (time - state.lastTime) / 1000) : 0.016;
    state.lastTime = time;
    const remMs = state.targetMs - Date.now();
    const secKey = remMs <= 0 ? 'YEAR_2027' : String(Math.floor(remMs / 1000));
    if (secKey !== state.lastSecKey) {
      state.lastSecKey = secKey;
      sampleAll(state);
    }
    drawFrame(state, time, Math.min(2.4, dt * 60));
    state.rafId = window.requestAnimationFrame(tick);
  };

  const updatePointer = (ev) => {
    const rect = canvas.getBoundingClientRect();
    const nx = ev.clientX - rect.left;
    const ny = ev.clientY - rect.top;
    if (state.pointer.active) {
      state.pointer.vx = Math.max(-22, Math.min(22, nx - state.pointer.x));
      state.pointer.vy = Math.max(-22, Math.min(22, ny - state.pointer.y));
    }
    state.pointer.x = nx;
    state.pointer.y = ny;
    state.pointer.active = true;
  };
  const clearPointer = () => {
    state.pointer.active = false;
    state.pointer.vx = 0;
    state.pointer.vy = 0;
  };

  canvas.addEventListener('pointerdown', updatePointer);
  canvas.addEventListener('pointermove', updatePointer);
  canvas.addEventListener('pointerup', clearPointer);
  canvas.addEventListener('pointercancel', clearPointer);
  canvas.addEventListener('pointerleave', clearPointer);
  window.addEventListener('resize', resize, { passive: true });

  resize();
  state.rafId = window.requestAnimationFrame(tick);
  if (document.fonts?.ready) {
    document.fonts.ready.then(() => {
      if (!state.disposed) sampleAll(state);
    }).catch(() => {}); // Police systeme de repli conservee.
  }

  return {
    refresh: () => sampleAll(state),
    destroy() {
      state.disposed = true;
      if (state.rafId) window.cancelAnimationFrame(state.rafId);
      canvas.removeEventListener('pointerdown', updatePointer);
      canvas.removeEventListener('pointermove', updatePointer);
      canvas.removeEventListener('pointerup', clearPointer);
      canvas.removeEventListener('pointercancel', clearPointer);
      canvas.removeEventListener('pointerleave', clearPointer);
      window.removeEventListener('resize', resize);
    },
  };
}
