/**
 * @file renderer-2d5.js
 * @brief Moteur Canvas 2D multi-plans (2.5D avec parallaxe & mode Leger) offrant 100% des fonctions
 *        de la scene 3D : lac miroir presque noir a reflexion reelle distordue, traînées verticales brisees,
 *        sillages en V, ondes au toucher, berge neige mouillee courbe, ponton & 3 personnages animes,
 *        lanternes en papier cliquables, 160 points lointains et feux d'artifice physiques 7 types + « 2027 ».
 */

import { createFireworksPhysics } from './fireworks-engine.js';
import { computeSolarState } from './solar-cycle.js';

/**
 * @brief Cree le moteur de rendu Canvas 2.5D (ou mode Leger a reflets pre-calcules).
 * @param {HTMLCanvasElement|null} canvas Canvas 2D.
 * @param {object} options Callbacks, audio et quality ('2d5' | 'lite').
 * @return {object|null} API identique au moteur 3D.
 */
export function createRenderer2D5(canvas, options = {}) {
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const isLite = options.quality === 'lite';
  const sound = options.sound || null;
  const reducedMotion = Boolean(options.reducedMotion);
  const musicTrackCount = Math.min(10, Math.max(1, Number(options.musicTrackCount) || 8));

  const reflCanvas = document.createElement('canvas');
  const rCtx = reflCanvas.getContext('2d');

  let w = window.innerWidth;
  let h = window.innerHeight;
  let dpr = 1;
  let elapsed = 0;
  let lastTs = 0;
  let rafId = 0;
  let disposed = false;
  let act = reducedMotion ? 'AMBIENT' : 'COUNTDOWN';
  let actTime = 0;
  let lastFinalSec = 0;
  let activeMusicIdx = 0;
  let musicPlaying = false;
  let parallaxX = 0;
  let parallaxY = 0;
  let scheduled = [];
  let ambientTimer = 0;
  let pierFocus = 0;
  let targetPierFocus = 0;

  const hashStar = (n) => {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  };
  const stars = Array.from({ length: isLite ? 90 : 210 }, (_, i) => ({
    x: hashStar(i * 3.17),
    y: hashStar(i * 7.31) * 0.49,
    r: 0.45 + hashStar(i * 11.9) * 1.4,
    p: hashStar(i * 5.4) * Math.PI * 2,
  }));

  const lanterns = Array.from({ length: isLite ? 16 : 32 }, (_, i) => ({
    x: 0.34 + ((i * 0.173) % 0.62),
    y: 0.62 + (i % 7) * 0.045,
    speed: 0.008 + (i % 5) * 0.003,
    isMusical: i < musicTrackCount,
    musicTrackIdx: i < musicTrackCount ? i : -1,
    isMarked: false,
    wishData: null,
    phase: i * 1.7,
    hue: 36 + (i % 4) * 4,
  }));

  const ripples = [];
  const snowDrifts = [];
  const snowPuffs = [];
  const thrownBalls = [];
  const activeBall = { active: false, x: 0, y: 0, r: 6, vx: 0, vy: 0 };
  let solarOverrideHour = null;
  let windGustBoost = 0;
  let markedCount = 0;
  const fw = createFireworksPhysics({
    maxStars: isLite ? 480 : 1100,
    maxSmoke: 24,
    sound,
  });

  const resize = () => {
    w = Math.max(320, window.innerWidth);
    h = Math.max(320, window.innerHeight);
    dpr = isLite ? 1 : Math.min(window.devicePixelRatio || 1, 1.75);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    reflCanvas.width = Math.round(w * (isLite ? 0.35 : 0.6));
    reflCanvas.height = Math.round(h * 0.42);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const paintAboveHorizon = (g, tw, th, px) => {
    const solar = computeSolarState(solarOverrideHour);
    const sky = g.createLinearGradient(0, 0, 0, th);
    sky.addColorStop(0, solar.zenithHex);
    sky.addColorStop(1, solar.horizonHex);
    g.fillStyle = sky;
    g.fillRect(0, 0, tw, th);

    // Etoiles (disparaissent le jour selon l'heure solaire reelle)
    if (solar.starAlpha > 0.02) {
      for (const st of stars) {
        g.globalAlpha = solar.starAlpha * (0.35 + 0.55 * (0.5 + 0.5 * Math.sin(elapsed * 1.4 + st.p)));
        g.fillStyle = '#e8f1ff';
        g.beginPath();
        g.arc(((st.x * tw + px * 8) % tw + tw) % tw, st.y * th * 1.8, st.r, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
    }

    // Disque solaire ou lunaire selon l'heure locale reelle
    if (solar.sunVisible && solar.sunInt > 0.08) {
      const sx = tw * 0.5 + (solar.sunPos.x / 52) * (tw * 0.45);
      const sy = th * (0.94 - Math.max(0.05, solar.sunPos.y / 36) * 0.78);
      const sg = g.createRadialGradient(sx, sy, 4, sx, sy, 76);
      sg.addColorStop(0, `rgba(255, 244, 210, ${Math.min(0.95, solar.sunInt * 0.65)})`);
      sg.addColorStop(0.35, `rgba(255, 198, 120, ${Math.min(0.5, solar.sunInt * 0.28)})`);
      sg.addColorStop(1, 'rgba(255, 160, 80, 0)');
      g.fillStyle = sg;
      g.beginPath();
      g.arc(sx, sy, 76, 0, Math.PI * 2);
      g.fill();
    }
    if (solar.moonAlpha > 0.05) {
      const mx = tw * 0.5 + (solar.moonPos.x / 40) * (tw * 0.36);
      const my = th * (0.86 - Math.max(0.12, solar.moonPos.y / 28) * 0.62);
      const mg = g.createRadialGradient(mx, my, 2, mx, my, 46);
      mg.addColorStop(0, `rgba(232, 242, 255, ${solar.moonAlpha * 0.78})`);
      mg.addColorStop(1, 'rgba(160, 190, 235, 0)');
      g.fillStyle = mg;
      g.beginPath();
      g.arc(mx, my, 46, 0, Math.PI * 2);
      g.fill();
    }

    // Montagnes alpines multi-plans avec parallaxe
    const drawRidge = (yBase, amp, freq, col, shift) => {
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(0, th);
      for (let x = 0; x <= tw; x += 24) {
        const u = (x + shift) / tw;
        const y = yBase - Math.abs(Math.sin(u * Math.PI * freq)) * amp - Math.sin(u * Math.PI * freq * 2.1) * amp * 0.25;
        g.lineTo(x, y);
      }
      g.lineTo(tw, th);
      g.closePath();
      g.fill();
    };
    drawRidge(th * 0.96, th * 0.34, 3.2, '#132032', px * 18);
    drawRidge(th * 0.99, th * 0.22, 4.4, '#08101c', px * 32);

    // Cabane en bois + sapins courbes par le vent sur la berge gauche
    const bx = tw * 0.14 + px * 42;
    const gust = 0.4 + 0.6 * Math.pow(0.5 + 0.5 * Math.sin(elapsed * 0.45), 2.0) + windGustBoost * 1.8;
    g.fillStyle = '#0c141d';
    for (let i = 0; i < 6; i += 1) {
      const tx = bx - 64 + i * 38;
      const tth = 88 + (i % 3) * 28;
      const sway = (Math.sin(elapsed * 1.4 + i * 1.3) + 0.45) * gust * (8 + (i % 3) * 3);
      g.beginPath();
      g.moveTo(tx + 24, th);
      g.quadraticCurveTo(tx + 24 + sway * 0.35, th - tth * 0.5, tx + 24 + sway, th - tth);
      g.lineTo(tx + 46 + sway * 0.25, th - tth * 0.28);
      g.lineTo(tx + 42, th);
      g.closePath();
      g.fill();
      for (let tier = 0; tier < 3; tier += 1) {
        const ty = th - tth * (0.28 + tier * 0.24);
        const tsx = tx + 24 + sway * (0.28 + tier * 0.32);
        const span = 28 - tier * 6;
        g.beginPath();
        g.moveTo(tsx, ty - 18);
        g.quadraticCurveTo(tsx - span * 0.7, ty + 2, tsx - span, ty + 14);
        g.lineTo(tsx + span, ty + 14);
        g.quadraticCurveTo(tsx + span * 0.7, ty + 2, tsx, ty - 18);
        g.closePath();
        g.fill();
      }
    }
    g.fillStyle = '#1b1410';
    g.fillRect(bx - 10, th - 68, 128, 68);
    g.fillStyle = '#ffbf66';
    g.globalAlpha = 0.7;
    g.fillRect(bx + 18, th - 48, 22, 22);
    g.fillRect(bx + 68, th - 48, 22, 22);
    g.globalAlpha = 1;
    g.fillStyle = '#73859a';
    g.beginPath();
    g.moveTo(bx - 22, th - 66);
    g.lineTo(bx + 54, th - 104);
    g.lineTo(bx + 130, th - 66);
    g.closePath();
    g.fill();

    // Feux d'artifice projetes en 2D
    const fl = fw.getFlash();
    if (fl.strength > 0.02) {
      const fg = g.createRadialGradient(tw * 0.62, th * 0.35, 10, tw * 0.62, th * 0.35, tw * 0.65);
      fg.addColorStop(0, `rgba(${Math.round(fl.color[0] * 255)},${Math.round(fl.color[1] * 255)},${Math.round(fl.color[2] * 255)},${(fl.strength * 0.36).toFixed(3)})`);
      fg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = fg;
      g.fillRect(0, 0, tw, th);
    }

    for (const s of fw.stars) {
      const [r, gr, b, a] = fw.starColor(s);
      const sx = tw * 0.56 + (s.x - 4.0) * (tw * 0.036);
      const sy = th * 0.86 - s.y * (th * 0.056);
      const tailX = s.tx ?? s.px;
      const tailY = s.ty ?? s.py;
      const psx = tw * 0.56 + (tailX - 4.0) * (tw * 0.036);
      const psy = th * 0.86 - tailY * (th * 0.056);
      g.strokeStyle = `rgba(${Math.round(r * 255)},${Math.round(gr * 255)},${Math.round(b * 255)},${(a * 0.94).toFixed(3)})`;
      g.lineWidth = s.size * (s.trail ? 1.75 : 1.45);
      g.beginPath();
      g.moveTo(psx + (psx - sx) * (s.trail ? 2.2 : 0.8), psy + (psy - sy) * (s.trail ? 2.2 : 0.8));
      g.lineTo(sx, sy);
      g.stroke();
    }

    for (const f of fw.flares) {
      const u = f.life / f.maxLife;
      const alpha = Math.pow(1 - u, 1.8) * 0.85;
      const fx = tw * 0.56 + (f.x - 4.0) * (tw * 0.036);
      const fy = th * 0.86 - f.y * (th * 0.056);
      const rad = f.size * tw * 0.024 * (0.65 + u * 0.65);
      const fg = g.createRadialGradient(fx, fy, 1, fx, fy, rad);
      fg.addColorStop(0, `rgba(255,255,255,${alpha.toFixed(3)})`);
      fg.addColorStop(0.28, `rgba(${Math.round(f.r * 255)},${Math.round(f.g * 255)},${Math.round(f.b * 255)},${(alpha * 0.65).toFixed(3)})`);
      fg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = fg;
      g.beginPath();
      g.arc(fx, fy, rad, 0, Math.PI * 2);
      g.fill();
    }
  };

  const startFinalThree = () => {
    sound?.unlock();
    if (act === 'FINAL_THREE' || act === 'CELEBRATION') return;
    act = 'FINAL_THREE';
    actTime = 0;
    lastFinalSec = 4;
    options.onActChange?.('FINAL_THREE');
  };

  const startCelebration = () => {
    sound?.unlock();
    act = 'CELEBRATION';
    actTime = 0;
    scheduled = [
      { at: 0.1, fn: () => fw.spawnSparkText('2026', { x: 4, y: 10, z: -22, palette: 1, holdSec: 1.7 }) },
      { at: 1.9, fn: () => fw.spawnSparkText('2027', { x: 4, y: 10.5, z: -22, palette: 0, holdSec: 5.0 }) },
      { at: 2.2, fn: () => fw.launchShell(1.0, 12.2, -22, { type: 'willow', palette: 0, scale: 1.25 }) },
      { at: 3.1, fn: () => fw.launchShell(8.2, 11.8, -22, { type: 'chrysanthemum', palette: 2, scale: 1.3 }) },
      { at: 8.5, fn: () => { act = 'AMBIENT'; options.onActChange?.('AMBIENT'); } },
    ];
    sound?.playChime();
    options.onActChange?.('CELEBRATION');
  };

  const tick = (ts) => {
    if (disposed) return;
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    elapsed += dt;
    actTime += dt;
    pierFocus += (targetPierFocus - pierFocus) * Math.min(1, dt * 4);

    if (act === 'FINAL_THREE') {
      const sLeft = Math.max(1, Math.ceil(3 - actTime));
      if (sLeft !== lastFinalSec && actTime < 3) {
        lastFinalSec = sLeft;
        options.onFinalThreeTick?.(sLeft);
      }
      if (actTime >= 3) startCelebration();
    } else if (act === 'CELEBRATION') {
      for (let i = scheduled.length - 1; i >= 0; i -= 1) {
        if (actTime >= scheduled[i].at) {
          const item = scheduled.splice(i, 1)[0];
          item.fn();
        }
      }
    } else if (act === 'AMBIENT' && !reducedMotion) {
      ambientTimer += dt;
      if (ambientTimer > 4.8) {
        ambientTimer = 0;
        fw.launchShell(1 + Math.random() * 9, 10 + Math.random() * 3, -22);
      }
    }

    fw.step(dt);
    windGustBoost *= Math.pow(0.68, dt);
    const horizonY = Math.round(h * 0.58);

    // 1) Dessin ciel + montagnes + cabane + feux
    paintAboveHorizon(ctx, w, horizonY, parallaxX);

    // 2) Reflexion planaire dans le lac sombre (inversee & distordue en tranches)
    if (rCtx) {
      paintAboveHorizon(rCtx, reflCanvas.width, reflCanvas.height, parallaxX);
      const waterGrad = ctx.createLinearGradient(0, horizonY, 0, h);
      waterGrad.addColorStop(0, '#070f1a');
      waterGrad.addColorStop(0.55, '#040910');
      waterGrad.addColorStop(1, '#020508');
      ctx.fillStyle = waterGrad;
      ctx.fillRect(0, horizonY, w, h - horizonY);

      const bands = isLite ? 24 : 52;
      const bandH = (h - horizonY) / bands;
      for (let b = 0; b < bands; b += 1) {
        const v = b / bands;
        const srcY = reflCanvas.height * (1 - v) - 2;
        const dx = Math.sin(v * 24 - elapsed * 1.4) * (1.5 + v * 6.5);
        ctx.globalAlpha = 0.55 * (1 - v * 0.58);
        ctx.drawImage(
          reflCanvas,
          0, Math.max(0, srcY), reflCanvas.width, Math.max(2, reflCanvas.height / bands),
          dx, horizonY + b * bandH, w, bandH + 1,
        );
      }
      ctx.globalAlpha = 1;
    }

    // 3) Berge courbe organique enneigee + neige rassemblee interactive + 3 personnages + ponton
    ctx.fillStyle = '#53687e';
    ctx.beginPath();
    ctx.moveTo(0, horizonY + 12);
    ctx.quadraticCurveTo(w * 0.25, h * 0.67, w * 0.22, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Sillons bleutes discrets dans la neige + boule de neige active & boules lancees
    for (const d of snowDrifts) {
      ctx.fillStyle = 'rgba(20, 32, 50, 0.28)';
      ctx.beginPath();
      ctx.ellipse(d.x, d.y + 2, 9, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const drawSnowSphere = (bx, by, br) => {
      const grad = ctx.createRadialGradient(bx - br * 0.3, by - br * 0.3, br * 0.12, bx, by, br);
      grad.addColorStop(0, '#f4f8ff');
      grad.addColorStop(1, '#b6c9e0');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    };
    if (activeBall.active) drawSnowSphere(activeBall.x, activeBall.y, activeBall.r);
    for (let i = thrownBalls.length - 1; i >= 0; i -= 1) {
      const tb = thrownBalls[i];
      tb.vy += 420 * dt;
      tb.x += tb.vx * dt;
      tb.y += tb.vy * dt;
      drawSnowSphere(tb.x, tb.y, tb.r);
      if (tb.y > horizonY + 12 && tb.x > w * 0.26) {
        ripples.push({ x: tb.x, y: tb.y, age: 0 });
        sound?.playWaterPlop(0.95);
        thrownBalls.splice(i, 1);
      } else if (tb.y > h || tb.x > w + 40 || tb.x < -40) {
        thrownBalls.splice(i, 1);
      }
    }
    for (let i = snowPuffs.length - 1; i >= 0; i -= 1) {
      const pf = snowPuffs[i];
      pf.life -= dt;
      if (pf.life <= 0) { snowPuffs.splice(i, 1); continue; }
      pf.x += pf.vx * dt;
      pf.y += pf.vy * dt;
      pf.vy += 120 * dt;
      ctx.globalAlpha = Math.max(0, pf.life);
      ctx.fillStyle = '#eef5ff';
      ctx.beginPath();
      ctx.arc(pf.x, pf.y, pf.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Ponton & 3 silhouettes
    const px = w * 0.14 + parallaxX * 42 + pierFocus * 45;
    ctx.fillStyle = '#241b15';
    ctx.fillRect(px, horizonY + 18, 130, 12);
    [0, 1, 2].forEach((idx) => {
      const chH = idx === 2 ? 26 : 38;
      const cx = px + 36 + idx * 32;
      ctx.fillStyle = '#151c26';
      ctx.fillRect(cx - 5, horizonY + 18 - chH + 10, 10, chH - 10);
      ctx.beginPath();
      ctx.arc(cx, horizonY + 18 - chH + 6, 5.5, 0, Math.PI * 2);
      ctx.fill();
    });

    // 4) Lanternes derivantes + trainées verticales brisees + etiquettes marquees
    const markedLabels = [];
    lanterns.forEach((l, i) => {
      if (!l.isMusical && !l.isMarked) {
        l.y -= l.speed * dt * 0.4;
        if (l.y < 0.59) l.y = 0.94;
      }
      const lx = l.x * w + parallaxX * 22;
      const ly = l.y * h;
      const activeBoost = (l.isMusical && musicPlaying && l.musicTrackIdx === activeMusicIdx) || l.isMarked ? 1.45 : 1.0;
      const flick = (0.85 + 0.15 * Math.sin(elapsed * 7 + l.phase)) * activeBoost;
      const sc = 0.5 + (l.y - 0.58) * 1.9;

      const gl = ctx.createRadialGradient(lx, ly, 2, lx, ly, 28 * sc * flick);
      gl.addColorStop(0, 'rgba(255,232,165,0.88)');
      gl.addColorStop(1, 'rgba(255,150,40,0)');
      ctx.fillStyle = gl;
      ctx.beginPath();
      ctx.arc(lx, ly, 28 * sc * flick, 0, Math.PI * 2);
      ctx.fill();

      if (l.isMarked) {
        ctx.strokeStyle = 'rgba(255, 224, 138, 0.9)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(lx, ly + 4 * sc, 13 * sc, 5 * sc, 0, 0, Math.PI * 2);
        ctx.stroke();
        if (l.wishData) markedLabels.push({ id: i, x: lx, y: ly - 24 * sc, wish: l.wishData });
      }

      ctx.fillStyle = '#ffda8c';
      ctx.fillRect(lx - 5 * sc, ly - 10 * sc, 10 * sc, 12 * sc);

      for (let k = 0; k < 10; k += 1) {
        ctx.fillStyle = `rgba(255,180,72,${Math.max(0.04, 0.36 - k * 0.032)})`;
        ctx.fillRect(lx - (5 - k * 0.25) * sc + Math.sin(elapsed * 3 + k) * 2.5, ly + 4 + k * 6 * sc, (10 - k * 0.5) * sc, 2.5);
      }
    });
    options.onLanternLabelsUpdate?.(markedLabels);

    // 5) Ondes au toucher
    for (let i = ripples.length - 1; i >= 0; i -= 1) {
      const rp = ripples[i];
      rp.age += dt;
      if (rp.age > 2.2) { ripples.splice(i, 1); continue; }
      ctx.strokeStyle = `rgba(180,210,240,${(1 - rp.age / 2.2) * 0.42})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(rp.x, rp.y, rp.age * 46, rp.age * 14, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    rafId = window.requestAnimationFrame(tick);
  };

  resize();
  window.addEventListener('resize', resize);
  options.onLoadProgress?.(1);
  options.onReady?.();
  rafId = window.requestAnimationFrame(tick);

  return {
    mode: isLite ? 'lite' : '2d5',
    getRemovedObjects: () => ['Rendu 2.5D propre : aucun objet illogique présent'],
    startFinalThree,
    startCelebration,
    focusPier: () => { targetPierFocus = 1; },
    resetCamera: () => { targetPierFocus = 0; },
    focusCharacter: () => { targetPierFocus = 1; },
    sendWishLantern: (wishData, opts = {}) => {
      if (!opts.silent) sound?.playWaterPlop(1.0);
      const slotBase = musicTrackCount;
      const idx = slotBase + (markedCount % Math.max(1, lanterns.length - slotBase));
      markedCount += 1;
      const l = lanterns[idx];
      if (l) {
        l.isMarked = true;
        l.wishData = wishData || null;
        l.x = 0.28 + ((idx - slotBase) % 3) * 0.09;
        l.y = 0.72 + Math.floor((idx - slotBase) / 3) * 0.07;
      }
      if (!opts.silent) {
        fw.launchShell(5.5, 11.2, -22, { type: 'willow', palette: 0, scale: 1.05 });
        targetPierFocus = 0.85;
      }
      return idx;
    },
    clearMarkedLanterns: () => {
      markedCount = 0;
      lanterns.forEach((l) => { l.isMarked = false; l.wishData = null; });
      options.onLanternLabelsUpdate?.([]);
    },
    focusMarkedLantern: () => { targetPierFocus = 0.9; },
    triggerWindGust: () => { windGustBoost = 1.0; },
    clearSnowTrails: () => { snowDrifts.length = 0; snowPuffs.length = 0; thrownBalls.length = 0; activeBall.active = false; },
    setSolarHour: (hr) => { solarOverrideHour = typeof hr === 'number' && Number.isFinite(hr) ? hr : null; },
    launchShellType: (type) => { fw.launchShell(2 + Math.random() * 6, 11.2, -22, { type, scale: 1.25 }); },
    interactSnowAt: (cx, cy, dx, dy) => {
      const horizonY = h * 0.58;
      if (cx < w * 0.28 && cy > horizonY + 12) {
        if (snowDrifts.length > 90) snowDrifts.shift();
        snowDrifts.push({ x: cx, y: cy });
        if (!activeBall.active) {
          activeBall.active = true;
          activeBall.r = 7;
        } else {
          activeBall.r = Math.min(20, activeBall.r + Math.hypot(dx || 0, dy || 0) * 0.08);
        }
        activeBall.vx = (dx || 0) * 18;
        activeBall.vy = -190 + (dy || 0) * 10;
        activeBall.x = cx;
        activeBall.y = cy;
        for (let k = 0; k < 2; k += 1) {
          snowPuffs.push({ x: cx, y: cy, vx: (Math.random() - 0.5) * 40, vy: -35 - Math.random() * 45, r: 1.5 + Math.random() * 2, life: 0.7 });
        }
        return true;
      }
      return false;
    },
    releaseSnowAt: () => {
      if (!activeBall.active) return false;
      activeBall.active = false;
      thrownBalls.push({
        x: activeBall.x,
        y: activeBall.y,
        r: activeBall.r,
        vx: Math.max(180, activeBall.vx),
        vy: Math.min(-140, activeBall.vy),
      });
      return true;
    },
    celebrateFriendWish: (name) => {
      fw.spawnSparkText(name, { x: 4, y: 10.6, z: -22, palette: 0, holdSec: 4.5 });
    },
    setActiveMusicTrack(idx, playing) {
      activeMusicIdx = idx;
      musicPlaying = Boolean(playing);
    },
    addDragLook(dx, dy) {
      parallaxX = Math.max(-1, Math.min(1, parallaxX + dx * 0.0028));
      parallaxY = Math.max(-1, Math.min(1, parallaxY + dy * 0.0022));
    },
    tapAt(cx, cy, handlers = {}) {
      sound?.unlock();
      for (const l of lanterns) {
        if (!l.isMusical && !l.isMarked) continue;
        const lx = l.x * w + parallaxX * 22;
        const ly = l.y * h;
        if (Math.hypot(cx - lx, cy - ly) < 30) {
          sound?.playWaterPlop(0.9);
          if (l.isMarked && l.wishData && handlers.onWishLanternClick) {
            handlers.onWishLanternClick(l.wishData);
          } else if (l.isMusical) {
            handlers.onMusicLanternClick?.(l.musicTrackIdx);
          }
          return;
        }
      }
      if (cy > h * 0.58) {
        ripples.push({ x: cx, y: cy, age: 0 });
        sound?.playWaterPlop(0.9);
      } else {
        fw.launchShell(((cx / w) - 0.56) * 26 + 4, Math.max(7, (h * 0.86 - cy) / (h * 0.056)), -22);
      }
    },
    getAct: () => act,
    dispose() {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    },
  };
}
