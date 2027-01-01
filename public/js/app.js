/**
 * @file app.js
 * @brief Orchestrateur « Veillée au Lac · 2027 » :
 *        - Selecteur de rendu 3D / 2.5D / Leger avec detection automatique au demarrage,
 *        - Voeux & cartes base64url sans serveur (4 ambiances, pliage dans lanterne, WhatsApp, export 1080x1920),
 *        - Lanterne scellee entrante (#v=...) + feux d'artifice au prenom + « Repondre par un voeu »,
 *        - Playlist M4A des 8 vraies musiques + dock expandable + bouton admin STRICTEMENT reserve a ?admin=1.
 */

import { createSoundEngine } from './sound-engine.js';
import { createScene3D2027 } from './scene-3d-2027.js';
import { createRenderer2D5 } from './renderer-2d5.js';
import { initLoader2027 } from './loader-2027.js';
import { createCountdownParticles } from './countdown-particles.js';
import {
  DEFAULT_NEW_YEAR_TRACKS,
  createNewYearPlaylistController,
  createPlaylistMenuUi,
} from './audio-playlist.js';
import {
  buildWishShareLinks,
  decodeWishFromHash,
  exportWishCard1080x1920,
  normalizeWish,
  renderQrDataUrl,
} from './wish-link.js';
import { SPECIAL_CARDS_2027 } from './special-cards-data.js';

/**
 * @brief Calcule un score de capacite materielle/reseau pour choisir automatiquement 3d, 2d5 ou lite.
 * @return {'3d'|'2d5'|'lite'} Mode recommande sans blocage utilisateur.
 */
function detectBestRenderMode() {
  const saved = window.localStorage?.getItem('veillee-mode');
  if (saved === '3d' || saved === '2d5' || saved === 'lite') return saved;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return 'lite';

  const conn = /** @type {{saveData?: boolean, effectiveType?: string}|undefined} */ (navigator.connection);
  if (conn?.saveData || conn?.effectiveType === 'slow-2g' || conn?.effectiveType === '2g') return 'lite';

  const testCvs = document.createElement('canvas');
  const gl2 = testCvs.getContext('webgl2');
  const gl = gl2 || testCvs.getContext('webgl');
  if (!gl) return '2d5';

  let score = gl2 ? 40 : 24;
  const mem = Number(navigator.deviceMemory || 4);
  const cpu = Number(navigator.hardwareConcurrency || 4);
  score += mem >= 8 ? 25 : mem >= 4 ? 16 : 6;
  score += cpu >= 8 ? 25 : cpu >= 4 ? 16 : 6;
  if (conn?.effectiveType === '3g') score -= 18;
  if (window.innerWidth * (window.devicePixelRatio || 1) > 2200) score -= 6;

  try {
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (dbg) {
      const renderer = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '').toLowerCase();
      if (/swiftshader|llvmpipe|software|mesa offscreen/.test(renderer)) return '2d5';
    }
  } catch {
    // Extension WebGL optionnelle selon le navigateur.
  }

  if (score >= 62) return '3d';
  if (score >= 38) return '2d5';
  return 'lite';
}

/**
 * @brief Active le lisere laiton qui suit le curseur/doigt et l'onde doree sur tous les boutons.
 */
function bindBrassButtons() {
  document.querySelectorAll('[data-brass]').forEach((btn) => {
    btn.addEventListener('pointermove', (ev) => {
      const r = btn.getBoundingClientRect();
      btn.style.setProperty('--mx', `${(ev.clientX - r.left).toFixed(1)}px`);
      btn.style.setProperty('--my', `${(ev.clientY - r.top).toFixed(1)}px`);
    });
    btn.addEventListener('pointerdown', (ev) => {
      const r = btn.getBoundingClientRect();
      btn.style.setProperty('--mx', `${(ev.clientX - r.left).toFixed(1)}px`);
      btn.style.setProperty('--my', `${(ev.clientY - r.top).toFixed(1)}px`);
      btn.classList.remove('is-rippling');
      void btn.offsetWidth;
      btn.classList.add('is-rippling');
    });
  });
}

/**
 * @brief Anime le remplacement vertical des chiffres du decompte (tabular lining-nums).
 * @param {HTMLElement|null} el Conteneur.
 * @param {string} nextVal Chaine a 2 chiffres.
 * @param {boolean} reduced True si prefers-reduced-motion.
 */
function updateDigits(el, nextVal, reduced) {
  if (!el) return;
  const prev = el.getAttribute('data-value') || '';
  if (prev === nextVal && el.children.length === nextVal.length) return;
  el.setAttribute('data-value', nextVal);
  if (reduced || el.children.length !== nextVal.length) {
    el.replaceChildren();
    for (const ch of nextVal) {
      const slot = document.createElement('span');
      slot.className = 'digit-slot';
      const gl = document.createElement('span');
      gl.className = 'digit-glyph';
      gl.textContent = ch;
      slot.appendChild(gl);
      el.appendChild(slot);
    }
    return;
  }
  for (let i = 0; i < nextVal.length; i += 1) {
    if (prev[i] === nextVal[i]) continue;
    const slot = el.children[i];
    if (!slot) continue;
    const oldGl = slot.querySelector('.digit-glyph:not(.is-leaving)');
    if (oldGl) {
      oldGl.classList.remove('is-entering');
      oldGl.classList.add('is-leaving');
      window.setTimeout(() => oldGl.remove(), 360);
    }
    const nextGl = document.createElement('span');
    nextGl.className = 'digit-glyph is-entering';
    nextGl.textContent = nextVal[i];
    slot.appendChild(nextGl);
  }
}

/**
 * @brief Point d'entree applicatif de « Veillée au Lac · 2027 ».
 */
function bootstrap() {
  const isAdmin = new URLSearchParams(window.location.search).get('admin') === '1';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sound = createSoundEngine();
  bindBrassButtons();

  const cdHours = document.getElementById('cd-hours');
  const cdMins = document.getElementById('cd-mins');
  const cdSecs = document.getElementById('cd-secs');
  const soundBtn = document.getElementById('sound-btn');
  const dockToggleBtn = document.getElementById('dock-toggle-btn');
  const dockPanel = document.getElementById('dock-panel');
  const adminSection = document.getElementById('admin-section');
  const adminPreviewBtn = document.getElementById('admin-preview-midnight');
  const adminOpenLabBtn = document.getElementById('admin-open-lab-btn');
  const adminLabWrap = document.getElementById('admin-lab-fab-wrap');
  const adminLabFab = document.getElementById('admin-lab-fab');
  const adminLabPanel = document.getElementById('admin-lab-panel');
  const adminLabClose = document.getElementById('admin-lab-close');
  const markedLabelsEl = document.getElementById('marked-lantern-labels');
  const musicMiniBtn = document.getElementById('music-mini-btn');
  const musicMiniDot = document.getElementById('music-mini-dot');
  const musicMiniLabel = document.getElementById('music-mini-label');
  const musicMiniPop = document.getElementById('music-mini-pop');
  const musicMiniList = document.getElementById('music-mini-list');
  const musicMiniNext = document.getElementById('music-mini-next');
  const playlistTracksEl = document.getElementById('playlist-tracks');
  const playlistNextBtn = document.getElementById('playlist-next-btn');
  const trackToastEl = document.getElementById('track-toast');
  const gestureHint = document.getElementById('gesture-hint');
  const finalThreeStage = document.getElementById('final-three-stage');
  const finalThreeDigit = document.getElementById('final-three-digit');

  // Voeux & cartes
  const makeWishBtn = document.getElementById('make-wish-btn');
  const wishModal = document.getElementById('wish-composer-modal');
  const wishCloseBtn = document.getElementById('wish-close-btn');
  const wishFormView = document.getElementById('wish-form-view');
  const wishForm = document.getElementById('wish-form');
  const wishTo = /** @type {HTMLInputElement|null} */ (document.getElementById('wish-to'));
  const wishFrom = /** @type {HTMLInputElement|null} */ (document.getElementById('wish-from'));
  const wishMsg = /** @type {HTMLTextAreaElement|null} */ (document.getElementById('wish-msg'));
  const liveCard = document.getElementById('wish-live-card');
  const lwcTo = document.getElementById('lwc-to');
  const lwcMsg = document.getElementById('lwc-msg');
  const lwcFrom = document.getElementById('lwc-from');
  const wishShareView = document.getElementById('wish-share-view');
  const shareUrlInput = /** @type {HTMLInputElement|null} */ (document.getElementById('share-url-input'));
  const shareQrImg = /** @type {HTMLImageElement|null} */ (document.getElementById('share-qr-img'));
  const shareWaBtn = /** @type {HTMLAnchorElement|null} */ (document.getElementById('share-wa-btn'));
  const shareCopyBtn = document.getElementById('share-copy-btn');
  const sharePngBtn = document.getElementById('share-png-btn');
  const shareFeedback = document.getElementById('share-feedback');

  // Experience plein ecran en 3 etapes (chemin initiatique -> grande carte collector)
  const stoneSidePanel = document.getElementById('stone-side-panel');
  const stoneCardClose = document.getElementById('stone-card-close');
  const stoneCardTitle = document.getElementById('stone-card-title');
  const stoneCardKicker = document.getElementById('stone-card-kicker');
  const stoneCardRecipient = document.getElementById('stone-card-recipient');
  const stoneCardGem = /** @type {HTMLImageElement|null} */ (document.getElementById('stone-card-gem'));
  const stoneCardSticker = /** @type {HTMLImageElement|null} */ (document.getElementById('stone-card-sticker'));
  const stoneCardTheme = document.getElementById('stone-card-theme');
  const stoneCardBody = document.getElementById('stone-card-body');
  const stoneCardSign = document.getElementById('stone-card-sign');
  const stoneCardQr = /** @type {HTMLImageElement|null} */ (document.getElementById('stone-card-qr'));
  const stoneCardDlBtn = document.getElementById('stone-card-dl-btn');
  const stoneCardPageLink = /** @type {HTMLAnchorElement|null} */ (document.getElementById('stone-card-page-link'));
  const stonePrevBtn = document.getElementById('stone-prev-btn');
  const stoneNextBtn = document.getElementById('stone-next-btn');
  const stoneCounterEl = document.getElementById('stone-counter');
  const stoneStep1 = document.getElementById('stone-step-1');
  const stoneStep2 = document.getElementById('stone-step-2');
  const stoneStep3 = document.getElementById('stone-step-3');
  const stonePill1 = document.getElementById('stone-pill-1');
  const stonePill2 = document.getElementById('stone-pill-2');
  const stonePill3 = document.getElementById('stone-pill-3');
  const stoneJourneyImg1 = /** @type {HTMLImageElement|null} */ (document.getElementById('stone-journey-img-1'));
  const stoneJourneyImg2 = /** @type {HTMLImageElement|null} */ (document.getElementById('stone-journey-img-2'));
  const stoneJourneySticker2 = /** @type {HTMLImageElement|null} */ (document.getElementById('stone-journey-sticker-2'));
  const stoneStep1Label = document.getElementById('stone-step-1-label');
  const stoneStep1Title = document.getElementById('stone-step-1-title');
  const stoneStep2Label = document.getElementById('stone-step-2-label');
  const stoneStep2Title = document.getElementById('stone-step-2-title');
  const stoneToStep2 = document.getElementById('stone-to-step-2');
  const stoneToStep3 = document.getElementById('stone-to-step-3');
  const stoneBackStep1 = document.getElementById('stone-back-step-1');
  const stoneReplayPath = document.getElementById('stone-replay-path');

  // Lanterne recue
  const recModal = document.getElementById('received-lantern-modal');
  const recSealedView = document.getElementById('rec-sealed-view');
  const recUnfoldedView = document.getElementById('rec-unfolded-view');
  const recCountdown = document.getElementById('rec-countdown');
  const recOpenBtn = document.getElementById('rec-open-btn');
  const recCardDisplay = document.getElementById('rec-card-display');
  const recTo = document.getElementById('rec-to');
  const recMsg = document.getElementById('rec-msg');
  const recFrom = document.getElementById('rec-from');
  const recReplyBtn = document.getElementById('rec-reply-btn');
  const recPngBtn = document.getElementById('rec-png-btn');
  const recCloseBtn = document.getElementById('rec-close-btn');

  if (adminSection) adminSection.hidden = !isAdmin;
  if (adminLabWrap) adminLabWrap.hidden = !isAdmin;

  const MARKED_KEY = 'veillee-marked-lanterns';
  const loadSavedWishes = () => {
    try {
      const parsed = JSON.parse(window.localStorage?.getItem(MARKED_KEY) || '[]');
      return Array.isArray(parsed) ? parsed.map(normalizeWish).filter(Boolean).slice(-5) : [];
    } catch {
      return [];
    }
  };
  const saveMarkedWish = (w) => {
    const clean = normalizeWish(w);
    if (!clean) return;
    const prev = loadSavedWishes().filter((it) => !(it.to === clean.to && it.from === clean.from));
    prev.push(clean);
    window.localStorage?.setItem(MARKED_KEY, JSON.stringify(prev.slice(-5)));
  };

  let activeEngine = null;
  let currentMode = detectBestRenderMode();
  let selectedTheme = 'aurore';
  let lastCreatedWish = null;
  let incomingWish = decodeWishFromHash(window.location.hash);
  let hintDismissed = false;
  let activeWishInModal = null;

  const openWishCardView = (wish) => {
    const clean = normalizeWish(wish);
    if (!clean || !recModal) return;
    activeWishInModal = clean;
    if (recTo) recTo.textContent = clean.to;
    if (recMsg) recMsg.textContent = `« ${clean.msg} »`;
    if (recFrom) recFrom.textContent = `De la part de ${clean.from}`;
    recCardDisplay?.setAttribute('data-theme', clean.theme);
    if (recSealedView) recSealedView.hidden = true;
    if (recUnfoldedView) recUnfoldedView.hidden = false;
    recModal.hidden = false;
  };

  const renderMarkedLabels = (labels) => {
    if (!markedLabelsEl) return;
    const list = Array.isArray(labels) ? labels : [];
    const seen = new Set();
    for (const item of list) {
      const key = String(item.id);
      seen.add(key);
      let btn = markedLabelsEl.querySelector(`[data-lid="${key}"]`);
      if (!btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'lantern-tag';
        btn.dataset.lid = key;
        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const idx = Number(btn.dataset.lid);
          activeEngine?.focusMarkedLantern?.(idx);
          const payload = btn._wishData;
          if (payload) openWishCardView(payload);
        });
        markedLabelsEl.appendChild(btn);
      }
      btn._wishData = item.wish;
      const wanted = `✦ ${item.wish.to}`;
      if (btn.textContent !== wanted) btn.textContent = wanted;
      btn.style.left = `${Math.round(item.x)}px`;
      btn.style.top = `${Math.round(item.y)}px`;
    }
    markedLabelsEl.querySelectorAll('.lantern-tag').forEach((node) => {
      if (!seen.has(node.getAttribute('data-lid') || '')) node.remove();
    });
  };

  const dismissHint = () => {
    if (hintDismissed) return;
    hintDismissed = true;
    gestureHint?.classList.add('is-gone');
  };

  const applySoundState = (active) => {
    if (sound.isEnabled() !== active) sound.toggle();
    if (active) sound.unlock();
    playlist.setEnabled(active);
    soundBtn?.setAttribute('aria-pressed', String(active));
  };

  const playlist = createNewYearPlaylistController({
    baseVolume: 0.42,
    duckVolume: 0.08,
    onTrackChange: ({ index, track, playing }) => {
      playlistUi.setActiveIndex(index);
      miniPlaylistUi.setActiveIndex(index);
      if (musicMiniDot) musicMiniDot.classList.toggle('is-playing', Boolean(playing));
      if (musicMiniLabel) musicMiniLabel.textContent = playing ? track.title : 'Musique';
      activeEngine?.setActiveMusicTrack(index, playing);
      if (playing) playlistUi.showToast(track.title, track.artist || '');
    },
  });

  const playlistUi = createPlaylistMenuUi({
    toggleBtn: null,
    popover: null,
    trackListEl: playlistTracksEl,
    nextBtn: playlistNextBtn,
    toastEl: trackToastEl,
    onSelectTrack: (idx) => {
      applySoundState(true);
      playlist.playIndex(idx).catch(() => {});
    },
    onNextTrack: () => {
      applySoundState(true);
      playlist.nextTrack().catch(() => {});
    },
  });
  const miniPlaylistUi = createPlaylistMenuUi({
    toggleBtn: null,
    popover: null,
    trackListEl: musicMiniList,
    nextBtn: musicMiniNext,
    toastEl: null,
    onSelectTrack: (idx) => {
      applySoundState(true);
      playlist.playIndex(idx).catch(() => {});
      if (musicMiniPop) musicMiniPop.hidden = true;
      musicMiniBtn?.setAttribute('aria-expanded', 'false');
    },
    onNextTrack: () => {
      applySoundState(true);
      playlist.nextTrack().catch(() => {});
    },
  });
  playlistUi.renderTracks(DEFAULT_NEW_YEAR_TRACKS, 0);
  miniPlaylistUi.renderTracks(DEFAULT_NEW_YEAR_TRACKS, 0);

  // Chargement en 2 temps (12 lanternes SVG + modale choix musical)
  const loader = initLoader2027({
    tracks: DEFAULT_NEW_YEAR_TRACKS,
    onEnterWithTrack: (idx) => {
      applySoundState(true);
      playlist.playIndex(idx, { crossfadeMs: 650 }).then(() => {
        const list = playlist.getPlaylist();
        if (list.length > 0) playlistUi.renderTracks(list, playlist.getCurrentIndex());
      }).catch(() => {});
      if (incomingWish && recModal) recModal.hidden = false;
    },
    onEnterSilent: () => {
      applySoundState(false);
      if (incomingWish && recModal) recModal.hidden = false;
    },
  });

  /**
   * @brief Monte le moteur graphique choisi (3d, 2d5 ou lite) en remplacant proprement le canvas.
   * @param {'3d'|'2d5'|'lite'} mode Mode souhaite.
   */
  const mountEngine = (mode) => {
    activeEngine?.dispose();
    const oldCanvas = document.getElementById('scene-canvas');
    const freshCanvas = /** @type {HTMLCanvasElement} */ (oldCanvas.cloneNode(false));
    oldCanvas.replaceWith(freshCanvas);

    const commonOpts = {
      sound,
      reducedMotion,
      musicTrackCount: DEFAULT_NEW_YEAR_TRACKS.length,
      onLoadProgress: (r) => loader.setProgress(r),
      onReady: () => {
        loader.markSceneReady();
        // Restaure les lanternes marquees (voeux envoyes ou recus)
        const saved = loadSavedWishes();
        if (incomingWish && !saved.some((s) => s.to === incomingWish.to && s.from === incomingWish.from)) {
          saved.push(incomingWish);
        }
        saved.forEach((w) => activeEngine?.sendWishLantern?.(w, { silent: true }));
      },
      onLanternLabelsUpdate: renderMarkedLabels,
      onActChange: (act) => {
        if (finalThreeStage) finalThreeStage.hidden = act !== 'FINAL_THREE';
        if (act === 'FINAL_THREE') playlist.setDucking(true);
        else if (act === 'CELEBRATION') {
          playlist.transitionToFestive2027().catch(() => {});
          // Apres le bouquet final, ouvre doucement la premiere Pierre sous l'abri avec son QR code
          window.setTimeout(() => {
            if (SPECIAL_CARDS_2027[0]) openStoneCard(SPECIAL_CARDS_2027[0]);
          }, 6800);
        } else {
          playlist.setDucking(false);
        }
      },
      onFinalThreeTick: (secLeft) => {
        if (finalThreeDigit) finalThreeDigit.textContent = `0${secLeft}`;
        sound.playHeartbeat(secLeft);
      },
    };

    if (mode === '3d') {
      activeEngine = createScene3D2027(freshCanvas, { ...commonOpts, quality: '3d' });
      if (!activeEngine) {
        currentMode = '2d5';
        activeEngine = createRenderer2D5(freshCanvas, { ...commonOpts, quality: '2d5' });
      }
    } else if (mode === 'lite') {
      activeEngine = createRenderer2D5(freshCanvas, { ...commonOpts, quality: 'lite' });
    } else {
      activeEngine = createRenderer2D5(freshCanvas, { ...commonOpts, quality: '2d5' });
    }

    currentMode = mode;
    window.localStorage?.setItem('veillee-mode', mode);
    document.querySelectorAll('.mode-pill').forEach((btn) => {
      const active = btn.getAttribute('data-mode') === currentMode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', String(active));
    });

    // Interactions pointeur fluides : verrouille 'snow' ou 'look' au pointerdown (zéro accrochage mobile)
    let dragging = false;
    let dragMode = 'look';
    let dx0 = 0; let dy0 = 0; let lx = 0; let ly = 0; let dist = 0;
    freshCanvas.addEventListener('pointerdown', (ev) => {
      dismissHint();
      sound.unlock();
      dragging = true;
      dx0 = lx = ev.clientX;
      dy0 = ly = ev.clientY;
      dist = 0;
      dragMode = activeEngine?.isSnowAt?.(ev.clientX, ev.clientY) ? 'snow' : 'look';
    });
    freshCanvas.addEventListener('pointermove', (ev) => {
      if (!dragging) return;
      const dx = ev.clientX - lx;
      const dy = ev.clientY - ly;
      lx = ev.clientX;
      ly = ev.clientY;
      dist += Math.hypot(dx, dy);
      if (dragMode === 'snow') {
        if (!activeEngine?.interactSnowAt?.(ev.clientX, ev.clientY, dx, dy)) {
          activeEngine?.addDragLook(dx, dy);
        }
      } else {
        activeEngine?.addDragLook(dx, dy);
      }
    });
    freshCanvas.addEventListener('pointerup', (ev) => {
      if (!dragging) return;
      dragging = false;
      if (dragMode === 'snow' && activeEngine?.releaseSnowAt?.(ev.clientX, ev.clientY)) return;
      if (dist < 10 && Math.hypot(ev.clientX - dx0, ev.clientY - dy0) < 10) {
        activeEngine?.tapAt(ev.clientX, ev.clientY, {
          onStoneClick: (slug) => {
            const card = SPECIAL_CARDS_2027.find((c) => c.slug === slug);
            if (card) openStoneCard(card);
          },
          onMusicLanternClick: (tIdx) => {
            applySoundState(true);
            playlist.playIndex(tIdx, { crossfadeMs: 650 }).catch(() => {});
          },
          onWishLanternClick: (wishData) => openWishCardView(wishData),
        });
      }
    });
  };

  mountEngine(currentMode);

  // Decompte temps reel + billes lumineuses 2.5D style BYUNA
  const targetMidnight = new Date('2027-01-01T00:00:00').getTime();
  const countdownCanvas = /** @type {HTMLCanvasElement|null} */ (document.getElementById('countdown-particles-canvas'));
  createCountdownParticles(countdownCanvas, {
    targetMs: targetMidnight,
    reducedMotion,
  });
  const updateClocks = () => {
    const diffSec = Math.max(0, Math.floor((targetMidnight - Date.now()) / 1000));
    const hh = String(Math.floor(diffSec / 3600)).padStart(2, '0');
    const mm = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
    const ss = String(diffSec % 60).padStart(2, '0');
    updateDigits(cdHours, hh, reducedMotion);
    updateDigits(cdMins, mm, reducedMotion);
    updateDigits(cdSecs, ss, reducedMotion);
    if (recCountdown) recCountdown.textContent = `${hh}:${mm}:${ss}`;
    if (diffSec <= 3 && diffSec > 0 && activeEngine?.getAct() === 'COUNTDOWN') {
      activeEngine.startFinalThree();
    }
  };
  updateClocks();
  window.setInterval(updateClocks, 400);

  // Dock discret
  dockToggleBtn?.addEventListener('click', (ev) => {
    ev.stopPropagation();
    dismissHint();
    const willOpen = dockPanel.hidden;
    dockPanel.hidden = !willOpen;
    dockToggleBtn.setAttribute('aria-expanded', String(willOpen));
    if (willOpen) {
      playlist.ensureManifest().then((list) => {
        if (list.length > 0) playlistUi.renderTracks(list, playlist.getCurrentIndex());
      });
    }
  });
  document.addEventListener('click', (ev) => {
    if (!dockPanel || dockPanel.hidden) return;
    if (!dockPanel.contains(/** @type {Node} */ (ev.target)) && !dockToggleBtn?.contains(/** @type {Node} */ (ev.target))) {
      dockPanel.hidden = true;
      dockToggleBtn?.setAttribute('aria-expanded', 'false');
    }
  });

  document.querySelectorAll('.mode-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = /** @type {'3d'|'2d5'|'lite'} */ (btn.getAttribute('data-mode'));
      if (mode && mode !== currentMode) mountEngine(mode);
    });
  });

  soundBtn?.addEventListener('click', () => {
    dismissHint();
    applySoundState(!sound.isEnabled());
  });

  // Mini capsule musique flottante
  musicMiniBtn?.addEventListener('click', (ev) => {
    ev.stopPropagation();
    dismissHint();
    if (!musicMiniPop) return;
    const willOpen = musicMiniPop.hidden;
    musicMiniPop.hidden = !willOpen;
    musicMiniBtn.setAttribute('aria-expanded', String(willOpen));
    if (willOpen) {
      playlist.ensureManifest().then((list) => {
        if (list.length > 0) {
          playlistUi.renderTracks(list, playlist.getCurrentIndex());
          miniPlaylistUi.renderTracks(list, playlist.getCurrentIndex());
        }
      });
    }
  });

  // Bouton & Labo Admin STRICTEMENT reserves a ?admin=1
  const toggleAdminLab = (open) => {
    if (!adminLabPanel || !adminLabFab) return;
    adminLabPanel.hidden = !open;
    adminLabFab.setAttribute('aria-expanded', String(open));
  };
  adminPreviewBtn?.addEventListener('click', () => {
    dockPanel.hidden = true;
    dockToggleBtn?.setAttribute('aria-expanded', 'false');
    activeEngine?.startFinalThree();
  });
  adminOpenLabBtn?.addEventListener('click', () => {
    dockPanel.hidden = true;
    dockToggleBtn?.setAttribute('aria-expanded', 'false');
    toggleAdminLab(true);
  });
  adminLabFab?.addEventListener('click', (ev) => {
    ev.stopPropagation();
    if (adminLabPanel) toggleAdminLab(adminLabPanel.hidden);
  });
  adminLabClose?.addEventListener('click', () => toggleAdminLab(false));
  document.getElementById('lab-midnight-btn')?.addEventListener('click', () => { toggleAdminLab(false); activeEngine?.startFinalThree(); });
  document.getElementById('lab-wind-btn')?.addEventListener('click', () => activeEngine?.triggerWindGust?.());
  document.getElementById('lab-clear-snow-btn')?.addEventListener('click', () => activeEngine?.clearSnowTrails?.());
  document.getElementById('lab-clear-lanterns-btn')?.addEventListener('click', () => {
    window.localStorage?.removeItem(MARKED_KEY);
    activeEngine?.clearMarkedLanterns?.();
  });
  document.getElementById('lab-next-song-btn')?.addEventListener('click', () => { applySoundState(true); playlist.nextTrack().catch(() => {}); });
  document.getElementById('lab-wish-btn')?.addEventListener('click', () => {
    toggleAdminLab(false);
    incomingWish = normalizeWish({
      to: 'Maya',
      from: 'Uriel',
      msg: 'Que 2027 t’apporte des nuits calmes, de grandes joies et beaucoup de lumière.',
      theme: 'or',
    });
    if (incomingWish) {
      activeEngine?.sendWishLantern?.(incomingWish);
      if (recSealedView) recSealedView.hidden = false;
      if (recUnfoldedView) recUnfoldedView.hidden = true;
      if (recModal) recModal.hidden = false;
    }
  });
  document.querySelectorAll('#lab-fw-types [data-shell]').forEach((btn) => {
    btn.addEventListener('click', () => activeEngine?.launchShellType?.(btn.getAttribute('data-shell')));
  });
  const solarSlider = /** @type {HTMLInputElement|null} */ (document.getElementById('lab-solar-slider'));
  const solarReadout = document.getElementById('lab-solar-readout');
  solarSlider?.addEventListener('input', () => {
    const val = Number(solarSlider.value);
    const hh = String(Math.floor(val)).padStart(2, '0');
    const mm = String(Math.round((val % 1) * 60)).padStart(2, '0');
    if (solarReadout) solarReadout.textContent = `${hh}h${mm}`;
    activeEngine?.setSolarHour?.(val);
  });
  document.getElementById('lab-solar-reset')?.addEventListener('click', () => {
    if (solarReadout) solarReadout.textContent = 'Réel';
    activeEngine?.setSolarHour?.(null);
  });

  // Composition de carte de voeu
  const syncLivePreview = () => {
    if (lwcTo) lwcTo.textContent = (wishTo?.value || 'Maya').trim() || 'Maya';
    if (lwcMsg) lwcMsg.textContent = `« ${(wishMsg?.value || 'Que 2027 illumine chacun de tes pas…').trim()} »`;
    if (lwcFrom) lwcFrom.textContent = `De la part de ${(wishFrom?.value || 'Uriel').trim() || 'Uriel'}`;
    if (liveCard) liveCard.setAttribute('data-theme', selectedTheme);
  };
  [wishTo, wishFrom, wishMsg].forEach((inp) => inp?.addEventListener('input', syncLivePreview));
  document.querySelectorAll('.theme-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      selectedTheme = chip.getAttribute('data-theme') || 'aurore';
      document.querySelectorAll('.theme-chip').forEach((c) => {
        const active = c === chip;
        c.classList.toggle('is-active', active);
        c.setAttribute('aria-checked', String(active));
      });
      syncLivePreview();
    });
  });

  let activeStoneIdx = 0;
  let activeStoneCard = null;
  let activeStoneStep = 1;
  const SLUG_TO_WISH_THEME = { espace: 'neige', esprit: 'or', realite: 'feu', pouvoir: 'feu', temps: 'aurore', ame: 'or' };

  const setStoneJourneyStep = (step) => {
    activeStoneStep = Math.max(1, Math.min(3, step));
    const views = [stoneStep1, stoneStep2, stoneStep3];
    const pills = [stonePill1, stonePill2, stonePill3];
    views.forEach((v, i) => {
      if (!v) return;
      const on = i + 1 === activeStoneStep;
      v.hidden = !on;
      v.classList.toggle('is-active', on);
    });
    pills.forEach((p, i) => {
      if (!p) return;
      p.classList.toggle('is-active', i + 1 === activeStoneStep);
      p.classList.toggle('is-done', i + 1 < activeStoneStep);
    });
  };

  const openStoneCard = (card, startStep = 1) => {
    if (!card || !stoneSidePanel) return;
    const foundIdx = SPECIAL_CARDS_2027.findIndex((c) => c.slug === card.slug);
    activeStoneIdx = foundIdx >= 0 ? foundIdx : 0;
    activeStoneCard = card;
    const gemSrc = `./assets/stones/stone-${card.slug}.png`;
    const stickerSrc = `./assets/stickers/sticker-${card.slug}.png`;
    stoneSidePanel.style.setProperty('--active-gem', card.gemHex);
    stoneSidePanel.setAttribute('data-theme', card.theme);
    if (stoneJourneyImg1) { stoneJourneyImg1.src = gemSrc; stoneJourneyImg1.alt = card.stoneLabel; }
    if (stoneJourneyImg2) { stoneJourneyImg2.src = gemSrc; stoneJourneyImg2.alt = card.stoneLabel; }
    if (stoneJourneySticker2) { stoneJourneySticker2.src = stickerSrc; stoneJourneySticker2.alt = card.styleName; }
    if (stoneStep1Label) stoneStep1Label.textContent = card.chapters?.[0]?.label || '01 · Le souvenir';
    if (stoneStep1Title) stoneStep1Title.textContent = card.chapters?.[0]?.headline || card.title;
    if (stoneStep2Label) stoneStep2Label.textContent = card.chapters?.[1]?.label || '02 · Le passage';
    if (stoneStep2Title) stoneStep2Title.textContent = card.chapters?.[1]?.headline || card.stoneLabel;
    if (stoneCardKicker) stoneCardKicker.textContent = card.kicker || 'BONNE ANNÉE 2027 · MEILLEURS VŒUX';
    if (stoneCardRecipient) stoneCardRecipient.textContent = card.recipient || '';
    if (stoneCardTitle) stoneCardTitle.textContent = card.title;
    if (stoneCardGem) { stoneCardGem.src = gemSrc; stoneCardGem.alt = card.stoneLabel; }
    if (stoneCardSticker) { stoneCardSticker.src = stickerSrc; stoneCardSticker.alt = card.styleName; }
    if (stoneCardTheme) stoneCardTheme.textContent = `${card.stoneLabel} · ${card.styleName}`;
    if (stoneCardBody) stoneCardBody.textContent = `« ${card.body} »`;
    if (stoneCardSign) stoneCardSign.textContent = card.signature;
    if (stoneCounterEl) stoneCounterEl.textContent = `${activeStoneIdx + 1} / ${SPECIAL_CARDS_2027.length}`;
    const targetUrl = `https://site-nouvel-an-2026-sooty.vercel.app/carte.html?stone=${encodeURIComponent(card.slug)}`;
    if (stoneCardPageLink) stoneCardPageLink.href = `./carte.html?stone=${encodeURIComponent(card.slug)}`;
    if (stoneCardQr) stoneCardQr.src = renderQrDataUrl(targetUrl, 136);
    setStoneJourneyStep(startStep);
    stoneSidePanel.hidden = false;
  };

  stoneToStep2?.addEventListener('click', () => setStoneJourneyStep(2));
  stoneToStep3?.addEventListener('click', () => setStoneJourneyStep(3));
  stoneBackStep1?.addEventListener('click', () => setStoneJourneyStep(1));
  stoneReplayPath?.addEventListener('click', () => setStoneJourneyStep(1));
  [stonePill1, stonePill2, stonePill3].forEach((btn, i) => {
    btn?.addEventListener('click', () => setStoneJourneyStep(i + 1));
  });

  stonePrevBtn?.addEventListener('click', () => {
    const nextIdx = (activeStoneIdx - 1 + SPECIAL_CARDS_2027.length) % SPECIAL_CARDS_2027.length;
    openStoneCard(SPECIAL_CARDS_2027[nextIdx], 3);
  });
  stoneNextBtn?.addEventListener('click', () => {
    const nextIdx = (activeStoneIdx + 1) % SPECIAL_CARDS_2027.length;
    openStoneCard(SPECIAL_CARDS_2027[nextIdx], 3);
  });
  stoneCardClose?.addEventListener('click', () => {
    if (stoneSidePanel) stoneSidePanel.hidden = true;
    activeEngine?.resetCamera?.();
  });
  window.addEventListener('keydown', (ev) => {
    if (!stoneSidePanel || stoneSidePanel.hidden) return;
    if (ev.key === 'Escape') { stoneSidePanel.hidden = true; activeEngine?.resetCamera?.(); }
    if (ev.key === 'ArrowRight' && activeStoneStep < 3) setStoneJourneyStep(activeStoneStep + 1);
    else if (ev.key === 'ArrowRight') {
      const nextIdx = (activeStoneIdx + 1) % SPECIAL_CARDS_2027.length;
      openStoneCard(SPECIAL_CARDS_2027[nextIdx], 3);
    } else if (ev.key === 'ArrowLeft' && activeStoneStep === 3) {
      const prevIdx = (activeStoneIdx - 1 + SPECIAL_CARDS_2027.length) % SPECIAL_CARDS_2027.length;
      openStoneCard(SPECIAL_CARDS_2027[prevIdx], 3);
    }
  });
  stoneCardDlBtn?.addEventListener('click', () => {
    if (!activeStoneCard) return;
    exportWishCard1080x1920({
      to: activeStoneCard.recipient,
      from: 'VOUH',
      msg: `${activeStoneCard.body}`,
      theme: SLUG_TO_WISH_THEME[activeStoneCard.slug] || 'or',
    });
  });

  const openComposer = () => {
    dismissHint();
    sound.unlock();
    if (stoneSidePanel) stoneSidePanel.hidden = true;
    activeEngine?.focusPier();
    if (wishFormView) wishFormView.hidden = false;
    if (wishShareView) wishShareView.hidden = true;
    liveCard?.classList.remove('is-folding');
    document.body.classList.add('is-composing');
    if (wishModal) wishModal.hidden = false;
    window.setTimeout(() => wishTo?.focus(), 60);
  };
  makeWishBtn?.addEventListener('click', openComposer);
  wishCloseBtn?.addEventListener('click', () => {
    document.body.classList.remove('is-composing');
    if (wishModal) wishModal.hidden = true;
    activeEngine?.resetCamera();
  });

  wishForm?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const clean = normalizeWish({
      to: wishTo?.value,
      from: wishFrom?.value,
      msg: wishMsg?.value,
      theme: selectedTheme,
    });
    if (!clean) return;
    lastCreatedWish = clean;
    saveMarkedWish(clean);
    liveCard?.classList.add('is-folding');
    activeEngine?.sendWishLantern(clean);

    window.setTimeout(() => {
      const { url, whatsappUrl } = buildWishShareLinks(clean);
      if (shareUrlInput) shareUrlInput.value = url;
      if (shareQrImg) shareQrImg.src = renderQrDataUrl(url, 136);
      if (shareWaBtn) shareWaBtn.href = whatsappUrl;
      if (shareFeedback) shareFeedback.textContent = '';
      if (wishFormView) wishFormView.hidden = true;
      if (wishShareView) wishShareView.hidden = false;
    }, 520);
  });

  shareCopyBtn?.addEventListener('click', async () => {
    if (!shareUrlInput?.value) return;
    try {
      await navigator.clipboard.writeText(shareUrlInput.value);
      if (shareFeedback) shareFeedback.textContent = 'Lien copié — prêt à envoyer.';
    } catch {
      shareUrlInput.select();
      if (shareFeedback) shareFeedback.textContent = 'Sélectionné : appuie sur Copier.';
    }
  });

  sharePngBtn?.addEventListener('click', () => {
    if (lastCreatedWish) exportWishCard1080x1920(lastCreatedWish);
  });

  // Lanterne scellee recue via lien #v=...
  recOpenBtn?.addEventListener('click', () => {
    if (!incomingWish) return;
    sound.unlock();
    saveMarkedWish(incomingWish);
    activeEngine?.sendWishLantern?.(incomingWish, { silent: true });
    openWishCardView(incomingWish);
    activeEngine?.celebrateFriendWish(incomingWish.to);
  });

  recReplyBtn?.addEventListener('click', () => {
    if (recModal) recModal.hidden = true;
    const targetWish = activeWishInModal || incomingWish;
    if (wishTo && targetWish) wishTo.value = targetWish.from;
    syncLivePreview();
    openComposer();
  });

  recPngBtn?.addEventListener('click', () => {
    const targetWish = activeWishInModal || incomingWish;
    if (targetWish) exportWishCard1080x1920(targetWish);
  });

  recCloseBtn?.addEventListener('click', () => {
    if (recModal) recModal.hidden = true;
  });

  document.addEventListener('click', (ev) => {
    if (musicMiniPop && !musicMiniPop.hidden && !musicMiniPop.contains(/** @type {Node} */ (ev.target)) && !musicMiniBtn?.contains(/** @type {Node} */ (ev.target))) {
      musicMiniPop.hidden = true;
      musicMiniBtn?.setAttribute('aria-expanded', 'false');
    }
  });

  window.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') {
      if (stoneSidePanel && !stoneSidePanel.hidden) stoneSidePanel.hidden = true;
      if (wishModal && !wishModal.hidden) {
        document.body.classList.remove('is-composing');
        wishModal.hidden = true;
        activeEngine?.resetCamera();
      }
      if (dockPanel && !dockPanel.hidden) { dockPanel.hidden = true; dockToggleBtn?.setAttribute('aria-expanded', 'false'); }
      if (musicMiniPop && !musicMiniPop.hidden) { musicMiniPop.hidden = true; musicMiniBtn?.setAttribute('aria-expanded', 'false'); }
      if (adminLabPanel && !adminLabPanel.hidden) toggleAdminLab(false);
    }
  });
}

bootstrap();
