/**
 * @file countdown-particles.js
 * @brief Decompte en billes/particules 2.5D lumineuses sur canvas (style BYUNA),
 *        flottant directement dans le ciel etoile sans cadre lourd :
 *        - Chiffres echantillonnes en Cormorant Garamond (ivoire nacre + or champagne scintillant sur les secondes),
 *        - Ondulation metallique subtile, contour de profondeur 2.5D et ressort tactile au survol/doigt,
 *        - Respect strict de prefers-reduced-motion et adaptation automatique mobile (320px -> 1366px+).
 */

const IVORY_RGB = [246, 242, 234];
const GOLD_RGB = [242, 200, 112];
const SCATTER_RGB = [255, 224, 152];

/**
 * @brief Calcule la mise en page compacte du decompte dans le ciel superieur.
 * @param {number} targetMs Horodatage cible (minuit 2027).
 * @param {number} width Largeur logique du canvas.
 * @param {number} height Hauteur logique du canvas.
 * @return {{ parts: Array<{ val: string, lbl: string, isSec: boolean }>, centers: Array<{ x: number, y: number }>, fontSize: number, step: number }}
 */
function computeLayout(targetMs, width, height) {
  const diffMs = Math.max(0, targetMs - Date.now());
  const totalSec = Math.ceil(diffMs / 1000);
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const pad = (n) => String(Math.max(0, n)).padStart(2, '0');

  const parts = [
    { val: pad(hours), lbl: 'Heures', isSec: false },
    { val: pad(minutes), lbl: 'Minutes', isSec: false },
    { val: pad(seconds), lbl: 'Secondes', isSec: true },
  ];

  const isMob = width < 380;
  const step = isMob ? 2.4 : 2.5;
  const fontSize = Math.min(isMob ? 54 : 80, Math.max(40, width * (isMob ? 0.175 : 0.165)), height * 0.64);
  // Leger decalage vertical poetique facon BYUNA (alternance subtile)
  const centers = [
    { x: width * 0.19, y: height * 0.42 },
    { x: width * 0.50, y: height * 0.46 },
    { x: width * 0.81, y: height * 0.42 },
  ];
  return { parts, centers, fontSize, step };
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
  offCtx.font = `700 ${fontSize}px "Cormorant Garamond", Georgia, serif`;
  offCtx.textAlign = 'center';
  offCtx.textBaseline = 'middle';
  offCtx.fillStyle = '#FFFFFF';
  offCtx.fillText(part.val, center.x, center.y);

  const bw = Math.ceil(fontSize * 1.9);
  const bh = Math.ceil(fontSize * 1.35);
  const x0 = Math.max(0, Math.floor(center.x - bw / 2));
  const y0 = Math.max(0, Math.floor(center.y - bh / 2));
  const x1 = Math.min(w, Math.ceil(center.x + bw / 2));
  const y1 = Math.min(h, Math.ceil(center.y + bh / 2));
  if (x1 <= x0 || y1 <= y0) return [];

  const data = offCtx.getImageData(x0, y0, x1 - x0, y1 - y0).data;
  const rw = x1 - x0;
  const baseR = w < 360 ? 0.96 : 1.18;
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
        out.push({
          ox, oy,
          x: reduceMotion ? ox : ox + (Math.random() - 0.5) * 10,
          y: reduceMotion ? oy : oy + (Math.random() - 0.5) * 10,
          vx: 0, vy: 0, z: 0.45 + Math.random() * 0.85,
          cr: rgb[0], cg: rgb[1], cb: rgb[2],
          tr: rgb[0], tg: rgb[1], tb: rgb[2],
          metal: part.isSec, slot,
          r: baseR + Math.random() * 0.24,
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
  state.particles = next;
  const labelGap = Math.min(44, layout.fontSize * 0.56);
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

  const radius = w < 380 ? 48 : 68;
  const damp = Math.pow(0.58, stepScale);
  const spring = 0.42 * stepScale;
  const colStep = Math.min(1, 0.30 * stepScale);
  const parX = !reduceMotion && pointer.active ? (pointer.x / w - 0.5) * 3.5 : 0;
  const parY = !reduceMotion && pointer.active ? (pointer.y / h - 0.5) * 2.5 : 0;

  // Separateurs fins entre Heures / Minutes / Secondes
  ctx.fillStyle = 'rgba(242, 200, 112, 0.45)';
  for (const sx of [w * 0.345, w * 0.655]) {
    ctx.beginPath();
    ctx.arc(sx, h * 0.38, 1.4, 0, Math.PI * 2);
    ctx.arc(sx, h * 0.50, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < state.particles.length; i += 1) {
    const p = state.particles[i];
    if (!reduceMotion && pointer.active) {
      const dx = p.x - pointer.x;
      const dy = p.y - pointer.y;
      const dist = Math.hypot(dx, dy);
      if (dist < radius && dist > 0.1) {
        const ratio = 1 - dist / radius;
        const push = ratio * ratio * 12;
        p.vx += (dx / dist) * push + pointer.vx * ratio * 0.2;
        p.vy += (dy / dist) * push + pointer.vy * ratio * 0.2;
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

    const px = p.x + parX;
    const py = p.y + parY;
    let rC = Math.round(p.cr);
    let gC = Math.round(p.cg);
    let bC = Math.round(p.cb);
    if (p.metal && !reduceMotion) {
      const glint = Math.sin(time * 0.0046 + px * 0.055 + py * 0.03) * 28;
      rC = Math.max(0, Math.min(255, Math.round(rC + glint)));
      gC = Math.max(0, Math.min(255, Math.round(gC + glint)));
      bC = Math.max(0, Math.min(255, Math.round(bC + glint * 0.72)));
    }
    if (Math.hypot(p.x - p.ox, p.y - p.oy) > 10) [rC, gC, bC] = SCATTER_RGB;

    ctx.beginPath();
    ctx.arc(px, py, p.r * (0.86 + p.z * 0.16), 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(4, 8, 16, 0.76)';
    ctx.lineWidth = 0.85;
    ctx.stroke();
    ctx.fillStyle = `rgb(${rC},${gC},${bC})`;
    ctx.fill();
  }

  ctx.font = `500 ${w < 380 ? 8.5 : 9.5}px "JetBrains Mono", ui-monospace, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const l of state.labels) {
    ctx.fillStyle = l.isSec ? 'rgba(255, 218, 128, 0.92)' : 'rgba(220, 228, 240, 0.72)';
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
    const secKey = String(Math.ceil(Math.max(0, state.targetMs - Date.now()) / 1000));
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
