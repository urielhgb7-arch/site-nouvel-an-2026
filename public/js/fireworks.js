/**
 * @file fireworks.js
 * @brief Orchestrateur principal Nouvel An 2027 (Blender 3D/Three.js + VFX 2D + accessibilite).
 */

import { createPlaybackState, getStageForTime, toggleSnow, replayState } from './timeline.js';
import { createScene3D } from './scene-3d.js';
import { createSkyVfx } from './sky-vfx.js';

const STAGE_LABELS = Object.freeze({
  S1_GATHERING: 'Clairière hivernale illuminée : le rassemblement attend minuit sous 2026.',
  S2_RIFT_WISHES: 'Une fissure lumineuse s ouvre dans le ciel et libère les vœux.',
  S3_DROP_SEVEN: 'Le 6 s efface et le 7 tombe du ciel pour former 2027.',
  S4_GRAND_FINALE: 'Bouquet final dans le ciel.',
  S5_EPILOGUE: 'Heureuse Année 2027.',
});

/**
 * @brief Demarre la scene 3D Blender et la surcouche VFX en boucle rAF unique.
 * @return {void}
 */
export function startNewYearShow() {
  const glCanvas = document.getElementById('scene-3d');
  const vfxCanvas = document.getElementById('vfx-canvas');
  const snowBtn = document.getElementById('snow-toggle');
  const replayBtn = document.getElementById('replay-btn');
  const announcer = document.getElementById('live-announcer');
  const wishCard = document.getElementById('epilogue-card');
  const statusBadge = document.getElementById('stage-label');
  const mqReduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  let pb = createPlaybackState({ snowEnabled: true, reducedMotion: mqReduced.matches });
  let lastStage = '';
  let lastTs = performance.now();
  let clockSec = 0;
  let rafId = 0;
  let usingFallback = false;

  const updateSnowUi = () => {
    if (!snowBtn) return;
    snowBtn.setAttribute('aria-pressed', String(pb.snowEnabled));
    snowBtn.textContent = pb.snowEnabled ? 'Neige : ON' : 'Neige : OFF';
  };

  const announceStage = (stage) => {
    if (stage === lastStage) return;
    lastStage = stage;
    const msg = STAGE_LABELS[stage] || '';
    if (announcer) announcer.textContent = msg;
    if (statusBadge) {
      const shortNames = {
        S1_GATHERING: '2026 · Le rassemblement',
        S2_RIFT_WISHES: 'Fissure & vœux',
        S3_DROP_SEVEN: 'Chute du 7 → 2027',
        S4_GRAND_FINALE: 'Bouquet final',
        S5_EPILOGUE: 'Heureuse Année 2027',
      };
      statusBadge.textContent = shortNames[stage] || '';
    }
    if (wishCard) {
      wishCard.classList.toggle('is-visible', stage === 'S5_EPILOGUE');
    }
  };

  const markFallback = () => {
    if (usingFallback) return;
    usingFallback = true;
    document.documentElement.classList.add('webgl-fallback');
  };

  const vfx = createSkyVfx(vfxCanvas, {
    onImpact: (amount) => {
      if (scene3d) scene3d.triggerShake(amount);
    },
  });

  const scene3d = mqReduced.matches
    ? null
    : createScene3D(
      glCanvas,
      () => {
        document.documentElement.classList.add('scene-ready');
      },
      () => {
        markFallback();
      },
    );

  if (mqReduced.matches || !scene3d) {
    markFallback();
  }

  const handleResize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (scene3d) scene3d.resize(w, h);
    vfx.resize(w, h);
  };

  const handlePointerMove = (ev) => {
    const nx = (ev.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    const ny = (ev.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
    if (scene3d) scene3d.setPointer(nx, ny);
    vfx.setPointer(ev.clientX, ev.clientY);
  };

  const handleSkyClick = (ev) => {
    if (pb.reducedMotion) return;
    vfx.burstAt(ev.clientX, ev.clientY);
    if (scene3d) scene3d.triggerShake(0.14);
  };

  const handleReplay = () => {
    pb = replayState(pb);
    vfx.reset();
    lastStage = '';
    announceStage(pb.stage);
  };

  const handleSnowToggle = () => {
    pb = toggleSnow(pb);
    updateSnowUi();
  };

  if (snowBtn) snowBtn.addEventListener('click', handleSnowToggle);
  if (replayBtn) replayBtn.addEventListener('click', handleReplay);
  if (vfxCanvas) vfxCanvas.addEventListener('pointerdown', handleSkyClick);
  window.addEventListener('pointermove', handlePointerMove, { passive: true });
  window.addEventListener('resize', handleResize, { passive: true });

  mqReduced.addEventListener('change', (ev) => {
    pb = { ...pb, reducedMotion: ev.matches };
    if (ev.matches) {
      pb = createPlaybackState({ snowEnabled: pb.snowEnabled, reducedMotion: true });
      markFallback();
    } else if (usingFallback && scene3d) {
      usingFallback = false;
      document.documentElement.classList.remove('webgl-fallback');
    }
    announceStage(pb.stage);
  });

  updateSnowUi();
  announceStage(pb.stage);

  const tick = (now) => {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;
    clockSec += dt;

    if (!pb.reducedMotion) {
      pb.elapsedMs += dt * 1000;
      pb.stage = getStageForTime(pb.elapsedMs);
      announceStage(pb.stage);
    }

    if (scene3d && !usingFallback) scene3d.update(dt, pb, clockSec);
    vfx.update(dt, pb, clockSec);
    rafId = window.requestAnimationFrame(tick);
  };

  rafId = window.requestAnimationFrame(tick);

  window.addEventListener('pagehide', () => {
    if (rafId) window.cancelAnimationFrame(rafId);
    if (scene3d) scene3d.dispose();
  }, { once: true });
}

startNewYearShow();
