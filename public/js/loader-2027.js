/**
 * @file loader-2027.js
 * @brief Ecran de chargement « Minuit 2027 » :
 *        suit la progression reelle des assets 3D (0% -> 100%) autour d'un cadran solaire-lunaire
 *        a 6 joyaux orbitaux, puis propose d'activer la musique des lanternes du lac (lazy audio).
 */

/**
 * @brief Initialise et pilote l'ecran de chargement + l'invitation sonore initiale.
 * @param {{
 *   onEnableAudio?: () => void,
 *   onMuteAudio?: () => void,
 *   fastMode?: boolean
 * }} [options] Callbacks d'activation audio.
 * @return {{ setProgress: (ratio: number) => void, markSceneReady: () => void }} API de progression.
 */
export function initLoader2027(options = {}) {
  const loaderEl = document.getElementById('ny-loader');
  const ringFill = document.getElementById('ny-loader-ring');
  const pctEl = document.getElementById('ny-loader-pct');
  const statusEl = document.getElementById('ny-loader-status');
  const barFill = document.getElementById('ny-loader-bar');
  const actionsEl = document.getElementById('ny-loader-actions');
  const enterSoundBtn = document.getElementById('ny-enter-sound');
  const enterSilentBtn = document.getElementById('ny-enter-silent');
  const gems = loaderEl ? Array.from(loaderEl.querySelectorAll('[data-loader-gem]')) : [];

  if (!loaderEl) {
    return {
      setProgress: () => {},
      markSceneReady: () => {},
    };
  }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const minDurationMs = options.fastMode || reducedMotion ? 240 : 1150;
  const circumference = 565.48; // 2 * PI * 90
  const startMs = performance.now();

  let targetRatio = 0.08;
  let displayedRatio = 0;
  let sceneReady = false;
  let readyRevealed = false;
  let dismissed = false;
  let rafId = 0;

  const renderProgress = (r) => {
    const clamped = Math.max(0, Math.min(1, r));
    const pct = Math.round(clamped * 100);
    if (pctEl) pctEl.textContent = `${pct}%`;
    if (barFill) barFill.style.transform = `scaleX(${clamped.toFixed(4)})`;
    if (ringFill) {
      ringFill.style.strokeDashoffset = String((circumference * (1 - clamped)).toFixed(2));
    }

    const litGems = Math.round(clamped * gems.length);
    gems.forEach((g, idx) => {
      g.setAttribute('data-lit', idx < litGems ? 'true' : 'false');
    });

    if (statusEl && !readyRevealed) {
      if (pct < 32) {
        statusEl.textContent = 'Éveil du lac alpin & des montagnes…';
      } else if (pct < 68) {
        statusEl.textContent = 'Allumage des lanternes sur la rive…';
      } else if (pct < 98) {
        statusEl.textContent = 'Alignement du cercle des 6 Pierres…';
      } else {
        statusEl.textContent = 'Le sanctuaire est prêt';
      }
    }
  };

  const revealEnterActions = () => {
    if (readyRevealed || dismissed) return;
    readyRevealed = true;
    renderProgress(1);
    if (statusEl) statusEl.textContent = 'Le lac et les lanternes t’attendent';
    if (actionsEl) {
      actionsEl.hidden = false;
      window.setTimeout(() => enterSoundBtn?.focus({ preventScroll: true }), 40);
    }
  };

  const closeLoader = (withAudio) => {
    if (dismissed) return;
    dismissed = true;
    if (rafId) window.cancelAnimationFrame(rafId);
    if (withAudio) {
      options.onEnableAudio?.();
    } else {
      options.onMuteAudio?.();
    }
    loaderEl.classList.add('is-hidden');
    loaderEl.setAttribute('aria-hidden', 'true');
    window.setTimeout(() => {
      loaderEl.hidden = true;
    }, reducedMotion ? 40 : 520);
  };

  enterSoundBtn?.addEventListener('click', () => closeLoader(true));
  enterSilentBtn?.addEventListener('click', () => closeLoader(false));

  // Garde-fou : ne bloque jamais l'utilisateur plus de 3.8s meme sur reseau lent
  const safetyTimer = window.setTimeout(() => {
    sceneReady = true;
    targetRatio = 1;
  }, 3800);

  const tick = (now) => {
    if (dismissed) return;
    const elapsed = now - startMs;
    const timeCap = Math.min(1, elapsed / minDurationMs);
    const goal = sceneReady ? timeCap : Math.min(0.92, Math.max(targetRatio, timeCap * 0.78));
    displayedRatio += (goal - displayedRatio) * (reducedMotion ? 0.5 : 0.16);
    if (Math.abs(goal - displayedRatio) < 0.005) displayedRatio = goal;
    renderProgress(displayedRatio);

    if (sceneReady && elapsed >= minDurationMs && displayedRatio >= 0.995) {
      window.clearTimeout(safetyTimer);
      revealEnterActions();
      return;
    }
    rafId = window.requestAnimationFrame(tick);
  };

  rafId = window.requestAnimationFrame(tick);

  return {
    setProgress(ratio) {
      targetRatio = Math.max(targetRatio, Math.min(1, Number(ratio) || 0));
    },
    markSceneReady() {
      sceneReady = true;
      targetRatio = 1;
    },
  };
}
