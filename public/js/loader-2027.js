/**
 * @file loader-2027.js
 * @brief Chargement en 2 temps (facon Minuit a l'Abri) adapte a « Minuit 2027 · Le Lac » :
 *        1) Scene SVG illustree du lac alpin ou 12 lanternes s'allument une par une sur l'eau de 0% a 95%
 *           puis une etoile d'or eclot au sommet des montagnes a 100%,
 *        2) Modale de choix direct de la musique sur le lac 3D floute avant d'entrer.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

const LANTERN_PATH_POINTS = [
  { x: 54, y: 176, sc: 1.08 },
  { x: 96, y: 172, sc: 1.02 },
  { x: 142, y: 168, sc: 0.98 },
  { x: 192, y: 164, sc: 0.94 },
  { x: 238, y: 158, sc: 0.88 },
  { x: 212, y: 146, sc: 0.82 },
  { x: 168, y: 142, sc: 0.78 },
  { x: 124, y: 137, sc: 0.74 },
  { x: 98, y: 129, sc: 0.68 },
  { x: 136, y: 123, sc: 0.63 },
  { x: 176, y: 118, sc: 0.58 },
  { x: 158, y: 111, sc: 0.52 },
];

/**
 * @brief Construit les 12 lanternes SVG et leurs reflets sur l'eau via createElementNS.
 * @param {SVGSVGElement|null} svgEl Element SVG cible.
 * @return {SVGGElement[]} Groupes SVG des 12 lanternes ordonnes du rivage vers l'horizon.
 */
function buildLakeLoaderLanterns(svgEl) {
  if (!svgEl) return [];
  const host = svgEl.querySelector('#ny-loader-lanterns');
  if (!host) return [];
  host.replaceChildren();

  return LANTERN_PATH_POINTS.map((pt) => {
    const g = document.createElementNS(SVG_NS, 'g');
    g.setAttribute('class', 'ny-svg-lantern');
    g.setAttribute('data-lit', 'false');
    g.setAttribute('transform', `translate(${pt.x}, ${pt.y}) scale(${pt.sc})`);

    const halo = document.createElementNS(SVG_NS, 'circle');
    halo.setAttribute('class', 'ny-lan-halo');
    halo.setAttribute('cx', '0');
    halo.setAttribute('cy', '-4');
    halo.setAttribute('r', '13');

    const refl = document.createElementNS(SVG_NS, 'ellipse');
    refl.setAttribute('class', 'ny-lan-refl');
    refl.setAttribute('cx', '0');
    refl.setAttribute('cy', '5.5');
    refl.setAttribute('rx', '6.5');
    refl.setAttribute('ry', '2.1');

    const body = document.createElementNS(SVG_NS, 'rect');
    body.setAttribute('class', 'ny-lan-body');
    body.setAttribute('x', '-3.6');
    body.setAttribute('y', '-9.5');
    body.setAttribute('width', '7.2');
    body.setAttribute('height', '9.5');
    body.setAttribute('rx', '1.6');

    const flame = document.createElementNS(SVG_NS, 'circle');
    flame.setAttribute('class', 'ny-lan-flame');
    flame.setAttribute('cx', '0');
    flame.setAttribute('cy', '-4.4');
    flame.setAttribute('r', '1.8');

    g.append(halo, refl, body, flame);
    host.appendChild(g);
    return g;
  });
}

/**
 * @brief Initialise l'ecran de chargement SVG du lac et la modale de choix musical.
 * @param {object} options Configuration, tracks et callbacks d'entree audio/silencieuse.
 * @return {object} API setProgress, markSceneReady, setTracks.
 */
export function initLoader2027(options) {
  const loaderEl = document.getElementById('ny-loader');
  const svgEl = /** @type {SVGSVGElement|null} */ (document.getElementById('ny-lake-svg'));
  const starEl = document.getElementById('ny-summit-star');
  const pctEl = document.getElementById('ny-loader-pct');
  const statusEl = document.getElementById('ny-loader-status');
  const barFill = document.getElementById('ny-loader-bar');

  const choiceModal = document.getElementById('music-choice-modal');
  const choiceList = document.getElementById('loader-track-list');
  const enterSoundBtn = document.getElementById('ny-enter-sound');
  const enterSilentBtn = document.getElementById('ny-enter-silent');

  let selectedIdx = 0;
  let currentTracks = Array.isArray(options?.tracks) ? options.tracks : [];

  const renderChoiceTracks = (tracks) => {
    currentTracks = tracks;
    if (!choiceList) return;
    choiceList.replaceChildren();
    tracks.forEach((tr, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'music-choice-item';
      btn.setAttribute('role', 'radio');
      btn.setAttribute('data-choice-idx', String(idx));
      const active = idx === selectedIdx;
      btn.setAttribute('aria-checked', String(active));
      if (active) btn.classList.add('is-selected');

      const flame = document.createElement('span');
      flame.className = 'music-choice-flame';
      flame.setAttribute('aria-hidden', 'true');

      const textWrap = document.createElement('span');
      textWrap.className = 'music-choice-text';

      const tTitle = document.createElement('strong');
      tTitle.className = 'music-choice-song';
      tTitle.textContent = tr.title;
      textWrap.appendChild(tTitle);

      if (tr.artist) {
        const tArt = document.createElement('span');
        tArt.className = 'music-choice-artist';
        tArt.textContent = tr.artist;
        textWrap.appendChild(tArt);
      }

      const playHint = document.createElement('span');
      playHint.className = 'music-choice-badge';
      playHint.textContent = active ? 'Sélectionné' : 'Choisir';

      btn.append(flame, textWrap, playHint);
      btn.addEventListener('click', () => {
        selectedIdx = idx;
        choiceList.querySelectorAll('.music-choice-item').forEach((el, j) => {
          const isSel = j === selectedIdx;
          el.classList.toggle('is-selected', isSel);
          el.setAttribute('aria-checked', String(isSel));
          const b = el.querySelector('.music-choice-badge');
          if (b) b.textContent = isSel ? 'Sélectionné' : 'Choisir';
        });
      });
      btn.addEventListener('dblclick', () => closeChoiceModal(true));
      choiceList.appendChild(btn);
    });
  };

  renderChoiceTracks(currentTracks);

  if (!loaderEl) {
    return {
      setProgress: () => {},
      markSceneReady: () => {},
      setTracks: renderChoiceTracks,
    };
  }

  const lanterns = buildLakeLoaderLanterns(svgEl);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const minDurationMs = options?.fastMode || reducedMotion ? 220 : 1250;
  const starHoldMs = options?.fastMode || reducedMotion ? 90 : 420;
  const startMs = performance.now();

  let targetRatio = 0.08;
  let displayedRatio = 0;
  let sceneReady = false;
  let loaderFinished = false;
  let modalClosed = false;
  let rafId = 0;

  const updateLoaderView = (r) => {
    const clamped = Math.max(0, Math.min(1, r));
    const pct = Math.round(clamped * 100);
    if (pctEl) pctEl.textContent = `${pct}%`;
    if (barFill) barFill.style.transform = `scaleX(${clamped.toFixed(4)})`;

    const lanRatio = Math.min(1, clamped / 0.95);
    const litCount = Math.round(lanRatio * lanterns.length);
    for (let i = 0; i < lanterns.length; i += 1) {
      lanterns[i].setAttribute('data-lit', i < litCount ? 'true' : 'false');
    }
    if (starEl) {
      starEl.setAttribute('data-lit', pct >= 100 ? 'true' : 'false');
    }

    if (statusEl) {
      statusEl.textContent =
        pct >= 100
          ? 'Bienvenue au bord du lac'
          : pct >= 70
            ? 'Reflets d’étoiles sur l’eau'
            : pct >= 35
              ? 'Allumage des lanternes'
              : 'Éveil de la vallée alpine';
    }
  };

  const openChoiceModal = () => {
    if (!choiceModal) {
      options?.onEnterSilent?.();
      return;
    }
    choiceModal.hidden = false;
    window.setTimeout(() => enterSoundBtn?.focus({ preventScroll: true }), 40);
  };

  function closeChoiceModal(withAudio) {
    if (modalClosed) return;
    modalClosed = true;
    if (withAudio) {
      options?.onEnterWithTrack?.(selectedIdx);
    } else {
      options?.onEnterSilent?.();
    }
    if (choiceModal) {
      choiceModal.classList.add('is-closing');
      choiceModal.setAttribute('aria-hidden', 'true');
      window.setTimeout(() => {
        choiceModal.hidden = true;
      }, reducedMotion ? 30 : 280);
    }
  }

  enterSoundBtn?.addEventListener('click', () => closeChoiceModal(true));
  enterSilentBtn?.addEventListener('click', () => closeChoiceModal(false));

  choiceModal?.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') {
      ev.preventDefault();
      closeChoiceModal(false);
    } else if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
      const items = Array.from(choiceList?.querySelectorAll('.music-choice-item') || []);
      if (items.length === 0) return;
      ev.preventDefault();
      const step = ev.key === 'ArrowDown' ? 1 : -1;
      selectedIdx = (selectedIdx + step + items.length) % items.length;
      /** @type {HTMLButtonElement} */ (items[selectedIdx])?.click();
      /** @type {HTMLButtonElement} */ (items[selectedIdx])?.focus();
    }
  });

  const finishLoaderStage = () => {
    if (loaderFinished) return;
    loaderFinished = true;
    if (rafId) window.cancelAnimationFrame(rafId);
    updateLoaderView(1);
    window.setTimeout(() => {
      loaderEl.classList.add('is-done');
      loaderEl.setAttribute('aria-hidden', 'true');
      window.setTimeout(() => {
        loaderEl.hidden = true;
        openChoiceModal();
      }, reducedMotion ? 50 : 380);
    }, starHoldMs);
  };

  const safetyTimer = window.setTimeout(() => {
    sceneReady = true;
    targetRatio = 1;
    finishLoaderStage();
  }, 3600);

  const tick = (now) => {
    if (loaderFinished) return;
    const elapsed = now - startMs;
    const timeCap = Math.min(1, elapsed / minDurationMs);
    const goal = sceneReady ? timeCap : Math.min(0.92, Math.max(targetRatio * 0.92, timeCap * 0.8));
    displayedRatio += (goal - displayedRatio) * (reducedMotion ? 0.5 : 0.16);
    if (Math.abs(goal - displayedRatio) < 0.005) displayedRatio = goal;
    updateLoaderView(displayedRatio);

    if (sceneReady && elapsed >= minDurationMs && displayedRatio >= 0.995) {
      window.clearTimeout(safetyTimer);
      finishLoaderStage();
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
    setTracks: renderChoiceTracks,
  };
}
