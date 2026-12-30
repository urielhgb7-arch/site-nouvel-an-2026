/**
 * @file sky-vfx.js
 * @brief VFX Canvas 2D : fissure, lanternes, cadeaux lumineux, voeux, bouquet final et etincelles.
 */
import { WISHES, FIREWORK_PALETTE, PERF_LIMITS, STAGE_TIMINGS } from './config.js';
import {
  getRiftProgress, getWishIndexForTime, getSixFadeProgress, getSevenDropProgress,
  getFinaleMetrics, getFinaleFlashAlpha, TIMELINE_BOUNDS,
} from './timeline.js';
import { sampleTextTargets } from './text-sampler.js';

/**
 * @brief Trace un disque rempli sur le contexte 2D.
 * @param {CanvasRenderingContext2D} ctx Contexte.
 * @param {number} x X.
 * @param {number} y Y.
 * @param {number} r Rayon.
 * @return {void}
 */
function dot(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 6.2832);
  ctx.fill();
}

/**
 * @brief Initialise les flocons legers.
 * @param {number} w Largeur.
 * @param {number} h Hauteur.
 * @param {number} n Nombre.
 * @return {Array<object>} Flocons.
 */
function buildSnow(w, h, n) {
  return Array.from({ length: n }, () => ({
    x: Math.random() * w, y: Math.random() * h, r: 0.9 + Math.random() * 1.9,
    vy: 16 + Math.random() * 28, vx: (Math.random() - 0.5) * 14, a: 0.28 + Math.random() * 0.5,
  }));
}

/**
 * @brief Cree la surcouche VFX synchronisee avec la timeline 5 actes.
 * @param {HTMLCanvasElement|null} canvas Canvas 2D.
 * @param {{onImpact?: (strength: number) => void}} [hooks] Callbacks.
 * @return {{resize: Function, update: Function, burstAt: Function, reset: Function, setPointer: Function}} Controleur VFX.
 */
export function createSkyVfx(canvas, hooks = {}) {
  const ctx = canvas ? canvas.getContext('2d') : null;
  let w = window.innerWidth;
  let h = window.innerHeight;
  let mob = w < PERF_LIMITS.mobileBreakpoint;
  let snow = buildSnow(w, h, mob ? PERF_LIMITS.mobileSnow : PERF_LIMITS.desktopSnow);
  const sparks = [], lanterns = [], gifts = [];
  let finalePts = [], wishPts = [], activeWish = -1;
  let sevenDone = false, finaleDone = false, epiTimer = 0, px = -999, py = -999;

  const capP = () => (mob ? PERF_LIMITS.mobileMaxParticles : PERF_LIMITS.desktopMaxParticles);
  const buildFinale = () => {
    const raw = sampleTextTargets(['Heureuse Année'], w, h, {
      cy: h * (mob ? 0.15 : 0.115), size: w < 380 ? 32 : Math.min(w * 0.072, 58),
      maxW: mob ? 0.88 : 0.64, step: w < 420 ? 3 : 4, max: mob ? 480 : 880,
      seed: 2027, fam: '"Cormorant Garamond", Georgia, serif',
    });
    finalePts = raw.map((pt, i) => ({
      x: pt.x + (Math.random() - 0.5) * 140, y: pt.y + (Math.random() - 0.5) * 90,
      tx: pt.x, ty: pt.y, phase: (i * 0.73) % 6.2832, r: 0.85 + (i % 5) * 0.34,
      cross: i % 7 === 0, color: i % 4 === 0 ? '#F5CF76' : i % 9 === 0 ? '#F0525E' : '#F4F7FC',
    }));
  };

  const burst = (cx, cy, color, count, spdScale = 1) => {
    const maxP = capP();
    for (let i = 0; i < count; i += 1) {
      if (sparks.length >= maxP) sparks.shift();
      const a = (6.2832 * i) / count + (Math.random() - 0.5) * 0.25;
      const s = (55 + Math.random() * 195) * spdScale;
      sparks.push({ x: cx, y: cy, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: 0, maxLife: 1.05 + Math.random() * 0.95, r: 1.2 + Math.random() * 2.1,
        color: i % 5 === 0 ? '#FFFFFF' : color });
    }
  };

  const spawnLantern = () => {
    if (lanterns.length <= 18) lanterns.push({
      x: w * (0.28 + Math.random() * 0.44), y: h * (0.68 + Math.random() * 0.08),
      vy: 26 + Math.random() * 24, sway: Math.random() * 6.2832, r: 3.5 + Math.random() * 2.8,
    });
  };

  const spawnWish = (idx) => {
    const wish = WISHES[idx];
    if (!wish) return;
    const cx = w * 0.5, cy = h * (mob ? 0.16 : 0.125);
    const raw = sampleTextTargets([wish.label], w, h, {
      cy, size: Math.min(w * (mob ? 0.14 : 0.078), 64),
      maxW: mob ? 0.84 : 0.62, step: w < 420 ? 3 : 4, max: mob ? 360 : 620,
      seed: 100 + idx * 31, fam: '"Cormorant Garamond", Georgia, serif',
    });
    wishPts = raw.map((pt) => ({
      x: cx + (Math.random() - 0.5) * 32, y: cy + (Math.random() - 0.5) * 26,
      tx: pt.x, ty: pt.y, color: wish.color, phase: Math.random() * 6.2832,
    }));
    burst(cx, cy, wish.color, mob ? 42 : 72, 1.05);
    spawnLantern();
    if (gifts.length <= 14) gifts.push({
      x: cx, y: h * 0.22, vx: (Math.random() - 0.5) * 180, vy: -20 + Math.random() * 120,
      life: 0, maxLife: 2.2 + Math.random() * 1.1, size: 6 + Math.random() * 5,
      color: Math.random() > 0.5 ? '#F0525E' : '#F5CF76',
    });
  };

  const drawRift = (p, t) => {
    if (p <= 0.01) return;
    const cx = w * 0.5, cy = h * (mob ? 0.16 : 0.125), span = (mob ? w * 0.36 : w * 0.26) * p;
    const R = Math.max(90, span * 1.15);
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, R);
    g.addColorStop(0, `rgba(244,247,252,${0.42 * p})`);
    g.addColorStop(0.32, `rgba(240,82,94,${0.26 * p})`);
    g.addColorStop(0.68, `rgba(42,127,98,${0.14 * p})`);
    g.addColorStop(1, 'rgba(6,11,24,0)');
    ctx.fillStyle = g;
    dot(ctx, cx, cy, R);
    ctx.strokeStyle = `rgba(255,246,224,${0.88 * p})`;
    ctx.lineWidth = 1.6 + Math.sin(t * 7) * 0.4;
    ctx.beginPath();
    ctx.moveTo(cx - span, cy + 16);
    ctx.quadraticCurveTo(cx - span * 0.3, cy - 18, cx, cy - 4);
    ctx.quadraticCurveTo(cx + span * 0.3, cy + 14, cx + span, cy - 22);
    ctx.stroke();
  };

  const resize = (nw, nh) => {
    w = Math.max(1, nw);
    h = Math.max(1, nh);
    mob = w < PERF_LIMITS.mobileBreakpoint;
    if (!canvas || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, PERF_LIMITS.maxDpr);
    canvas.width = Math.max(1, Math.floor(w * dpr));
    canvas.height = Math.max(1, Math.floor(h * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    snow = buildSnow(w, h, mob ? PERF_LIMITS.mobileSnow : PERF_LIMITS.desktopSnow);
    buildFinale();
    if (activeWish >= 0) spawnWish(activeWish);
  };

  const reset = () => {
    sparks.length = 0; lanterns.length = 0; gifts.length = 0;
    wishPts = []; activeWish = -1; sevenDone = false; finaleDone = false; epiTimer = 0;
    buildFinale();
  };

  const burstAt = (x, y) => {
    burst(x, y, FIREWORK_PALETTE[Math.floor(Math.random() * FIREWORK_PALETTE.length)], mob ? 42 : 76, 1);
  };

  const update = (dt, pb, sec) => {
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    const tMs = pb.elapsedMs, rm = pb.reducedMotion;
    if (pb.snowEnabled) {
      for (const s of snow) {
        if (!rm) {
          s.y += s.vy * dt; s.x += (s.vx + Math.sin(sec + s.r) * 8) * dt;
          if (s.y > h + 6) { s.y = -6; s.x = Math.random() * w; }
          if (s.x < -6) s.x = w + 6; if (s.x > w + 6) s.x = -6;
        }
        ctx.fillStyle = `rgba(244,247,252,${s.a})`;
        dot(ctx, s.x, s.y, s.r);
      }
    }
    for (let i = lanterns.length - 1; i >= 0; i -= 1) {
      const l = lanterns[i];
      if (!rm) { l.y -= l.vy * dt; l.x += Math.sin(sec * 1.3 + l.sway) * 14 * dt; }
      if (l.y < -24) { lanterns.splice(i, 1); continue; }
      const g = ctx.createRadialGradient(l.x, l.y, 1, l.x, l.y, l.r * 3);
      g.addColorStop(0, 'rgba(255,232,168,0.92)');
      g.addColorStop(0.45, 'rgba(240,128,72,0.35)');
      g.addColorStop(1, 'rgba(240,128,72,0)');
      ctx.fillStyle = g;
      dot(ctx, l.x, l.y, l.r * 3);
    }
    drawRift(getRiftProgress(tMs), sec);

    const wIdx = getWishIndexForTime(tMs);
    if (wIdx !== activeWish) {
      activeWish = wIdx;
      if (wIdx >= 0) spawnWish(wIdx); else wishPts = [];
    }
    if (wIdx >= 0 && wishPts.length) {
      const local = (tMs - TIMELINE_BOUNDS.S1_END) % STAGE_TIMINGS.WISH_DURATION_MS;
      const al = local > STAGE_TIMINGS.WISH_DURATION_MS - 350 ? Math.max(0, (STAGE_TIMINGS.WISH_DURATION_MS - local) / 350) : 1;
      for (const p of wishPts) {
        p.x += (p.tx - p.x) * Math.min(1, dt * 8.5);
        p.y += (p.ty - p.y) * Math.min(1, dt * 8.5);
        ctx.globalAlpha = al * (0.68 + 0.32 * Math.sin(sec * 9 + p.phase));
        ctx.fillStyle = p.color;
        dot(ctx, p.x, p.y, 1.9);
      }
      ctx.globalAlpha = 1;
    }
    for (let i = gifts.length - 1; i >= 0; i -= 1) {
      const g = gifts[i]; g.life += dt;
      if (g.life >= g.maxLife) { gifts.splice(i, 1); continue; }
      g.vy += 120 * dt; g.x += g.vx * dt; g.y += g.vy * dt;
      ctx.globalAlpha = 1 - g.life / g.maxLife;
      ctx.fillStyle = g.color;
      ctx.fillRect(g.x - g.size * 0.5, g.y - g.size * 0.5, g.size, g.size);
      ctx.fillStyle = '#F5CF76';
      ctx.fillRect(g.x - 1, g.y - g.size * 0.5, 2, g.size);
      ctx.fillRect(g.x - g.size * 0.5, g.y - 1, g.size, 2);
    }
    ctx.globalAlpha = 1;

    const sixFade = getSixFadeProgress(tMs), sevenDrop = getSevenDropProgress(tMs);
    if (pb.stage === 'S3_DROP_SEVEN' && sevenDrop > 0.9 && !sevenDone && !rm) {
      sevenDone = true;
      burst(w * 0.61, h * 0.34, '#F5CF76', mob ? 60 : 108, 1.35);
      burst(w * 0.61, h * 0.34, '#F0525E', mob ? 28 : 48, 0.95);
    }
    if (pb.stage === 'S3_DROP_SEVEN' && sixFade > 0.15 && sixFade < 0.95 && Math.random() < 0.35) {
      burst(w * 0.61, h * 0.38, '#9AD0FF', 5, 0.45);
    }

    const { shellProgress, burstProgress } = getFinaleMetrics(tMs);
    if (pb.stage === 'S4_GRAND_FINALE' && !rm) {
      if (shellProgress > 0 && shellProgress < 1) {
        const sy = h * 0.58 - shellProgress * h * 0.38;
        const sg = ctx.createRadialGradient(w * 0.5, sy, 2, w * 0.5, sy, 26 + shellProgress * 22);
        sg.addColorStop(0, '#FFFFFF'); sg.addColorStop(0.35, '#F5CF76');
        sg.addColorStop(0.7, 'rgba(240,82,94,0.45)'); sg.addColorStop(1, 'rgba(240,82,94,0)');
        ctx.fillStyle = sg;
        dot(ctx, w * 0.5, sy, 26 + shellProgress * 22);
      }
      if (burstProgress > 0 && !finaleDone) {
        finaleDone = true;
        burst(w * 0.5, h * 0.21, '#F5CF76', mob ? 96 : 165, 1.85);
        burst(w * 0.5, h * 0.21, '#F4F7FC', mob ? 64 : 110, 1.35);
        burst(w * 0.5, h * 0.21, '#F0525E', mob ? 54 : 96, 1.55);
        spawnLantern(); spawnLantern();
        if (hooks.onImpact) hooks.onImpact(0.72);
      }
    }

    if (pb.stage === 'S5_EPILOGUE') {
      if (!rm) {
        epiTimer += dt;
        if (epiTimer > 1.85) {
          epiTimer = 0;
          burstAt(w * (0.14 + Math.random() * 0.72), h * (0.14 + Math.random() * 0.28));
          if (Math.random() > 0.55) spawnLantern();
        }
      }
      if (!rm) {
        for (const p of finalePts) {
          let tx = p.tx, ty = p.ty;
          const dx = p.x - px, dy = p.y - py, d2 = dx * dx + dy * dy;
          if (d2 < 3600 && d2 > 4) {
            const d = Math.sqrt(d2), push = (1 - d / 60) * 14;
            tx += (dx / d) * push; ty += (dy / d) * push;
          }
          p.x += (tx - p.x) * Math.min(1, dt * 6.5); p.y += (ty - p.y) * Math.min(1, dt * 6.5);
          const tw = 0.62 + 0.38 * Math.sin(sec * 4.5 + p.phase);
          ctx.globalAlpha = tw * 0.36; ctx.fillStyle = p.color; dot(ctx, p.x, p.y, p.r * 2.1);
          ctx.globalAlpha = tw; ctx.fillStyle = '#FFFDF6'; dot(ctx, p.x, p.y, p.r * 0.85);
          if (p.cross && tw > 0.82) {
            ctx.strokeStyle = p.color; ctx.lineWidth = 0.8;
            ctx.beginPath(); ctx.moveTo(p.x - 4.2, p.y); ctx.lineTo(p.x + 4.2, p.y);
            ctx.moveTo(p.x, p.y - 4.2); ctx.lineTo(p.x, p.y + 4.2); ctx.stroke();
          }
        }
      }
      ctx.globalAlpha = 1;
    }

    for (let i = sparks.length - 1; i >= 0; i -= 1) {
      const s = sparks[i]; s.life += dt;
      if (s.life >= s.maxLife) { sparks.splice(i, 1); continue; }
      s.vy += 108 * dt; s.vx *= 0.985; s.x += s.vx * dt; s.y += s.vy * dt;
      const ratio = 1 - s.life / s.maxLife;
      ctx.globalAlpha = ratio; ctx.fillStyle = s.color; dot(ctx, s.x, s.y, s.r * (0.4 + 0.6 * ratio));
    }
    ctx.globalAlpha = 1;

    const flash = getFinaleFlashAlpha(tMs, rm);
    if (flash > 0.01) {
      const fg = ctx.createRadialGradient(w * 0.5, h * 0.22, 10, w * 0.5, h * 0.22, Math.max(w, h) * 0.88);
      fg.addColorStop(0, `rgba(255,250,236,${flash})`);
      fg.addColorStop(0.55, `rgba(245,207,118,${flash * 0.72})`);
      fg.addColorStop(1, `rgba(240,82,94,${flash * 0.35})`);
      ctx.fillStyle = fg; ctx.fillRect(0, 0, w, h);
    }
  };

  resize(w, h);
  return { resize, update, burstAt, reset, setPointer: (x, y) => { px = x; py = y; } };
}
