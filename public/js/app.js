/**
 * @file app.js
 * @brief Controleur principal v18 de « Minuit 2027 · Le Lac & Le Sanctuaire » :
 *        - Chargement en 2 temps (12 lanternes SVG + modale de choix musical direct),
 *        - Playlist M4A des 7 vraies pistes liee aux lanternes du lac (fondu croise, ducking 3s, bascule festive 2027),
 *        - Rotation libre de la tete 360° au glisser + parallaxe douce + sillages sur l'eau,
 *        - Decompte Haute-Horlogerie aligne & cycle Soleil couchant -> Lune montante.
 */

import { FRIENDS_CARDS_2027 } from './events-2026.js';
import { createSoundEngine } from './sound-engine.js';
import { createScene3D2027 } from './scene-3d-2027.js';
import { initLoader2027 } from './loader-2027.js';
import {
  DEFAULT_NEW_YEAR_TRACKS,
  createNewYearPlaylistController,
  createPlaylistMenuUi,
} from './audio-playlist.js';

const PROMISES_2027 = [
  '365 aubes neuves, mille projets à bâtir, des promesses qui deviennent réelles.',
  'Des ponts lancés, des audaces assumées et chaque seconde vécue pleinement.',
  'Autant d’élans que d’étoiles sur le lac : 2027 ne fait que commencer.',
  'Créer, aimer, protéger et transformer chaque rêve en matière vive.',
];

/**
 * @brief Active l'attraction magnetique et le reflet curseur sur les boutons interactifs.
 */
function bindMagneticButtons() {
  document.querySelectorAll('[data-magnetic]').forEach((btn) => {
    btn.addEventListener('pointermove', (ev) => {
      const r = btn.getBoundingClientRect();
      const x = ev.clientX - r.left;
      const y = ev.clientY - r.top;
      btn.style.setProperty('--mx', `${x.toFixed(1)}px`);
      btn.style.setProperty('--my', `${y.toFixed(1)}px`);
      btn.style.setProperty('--tx', `${((x - r.width * 0.5) * 0.16).toFixed(1)}px`);
      btn.style.setProperty('--ty', `${((y - r.height * 0.5) * 0.22).toFixed(1)}px`);
    });
    btn.addEventListener('pointerleave', () => {
      btn.style.setProperty('--tx', '0px');
      btn.style.setProperty('--ty', '0px');
    });
  });
}

/**
 * @brief Met a jour un compteur numerique (HH, MM, SS) avec animation par chiffre dans sa fenetre optique.
 * @param {HTMLElement|null} el Conteneur du nombre.
 * @param {string} nextVal Nouvelle chaine a 2 chiffres.
 * @param {boolean} reducedMotion True si prefers-reduced-motion est actif.
 */
function updateSlidingNumber(el, nextVal, reducedMotion) {
  if (!el) return;
  const prevVal = el.getAttribute('data-value') || '';
  if (prevVal === nextVal && el.children.length === nextVal.length) return;
  el.setAttribute('data-value', nextVal);

  if (reducedMotion || el.children.length !== nextVal.length) {
    el.replaceChildren();
    for (const ch of nextVal) {
      const slot = document.createElement('span');
      slot.className = 'digit-slot';
      const glyph = document.createElement('span');
      glyph.className = 'digit-glyph';
      glyph.textContent = ch;
      slot.appendChild(glyph);
      el.appendChild(slot);
    }
    return;
  }

  for (let i = 0; i < nextVal.length; i += 1) {
    if (prevVal[i] === nextVal[i]) continue;
    const slot = el.children[i];
    if (!slot) continue;
    const oldGlyph = slot.querySelector('.digit-glyph:not(.is-leaving)');
    if (oldGlyph) {
      oldGlyph.classList.remove('is-entering');
      oldGlyph.classList.add('is-leaving');
      window.setTimeout(() => oldGlyph.remove(), 440);
    }
    const incoming = document.createElement('span');
    incoming.className = 'digit-glyph is-entering';
    incoming.textContent = nextVal[i];
    slot.appendChild(incoming);
  }
}

/**
 * @brief Construit une carte-bouton DOM pure pour la modale des 6 Pierres.
 * @param {object} card Donnees de la carte.
 * @param {(c: object) => void} onSelect Callback de selection.
 * @return {HTMLButtonElement} Bouton DOM.
 */
function buildFriendCard(card, onSelect) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'wish-card';
  btn.style.setProperty('--card-accent', card.stoneColor || '#FFD06A');

  const tag = document.createElement('span');
  tag.className = 'wish-card-tag';
  tag.textContent = card.recipient || 'Pour toi';

  const title = document.createElement('strong');
  title.className = 'wish-card-title';
  title.textContent = card.title || 'Bonne année 2027';

  btn.append(tag, title);
  btn.addEventListener('click', () => onSelect(card));
  return btn;
}

/**
 * @brief Point d'entree principal de l'experience Minuit 2027.
 */
function bootstrap() {
  const canvas = document.getElementById('sky-canvas');
  const phaseIndicator = document.getElementById('phase-indicator');
  const arrivalOverlay = document.getElementById('arrival-overlay');
  const cdHours = document.getElementById('cd-hours');
  const cdMins = document.getElementById('cd-mins');
  const cdSecs = document.getElementById('cd-secs');
  const celestialLabel = document.getElementById('celestial-label');
  const launchBtn = document.getElementById('launch-btn');
  const openWishBtn = document.getElementById('open-wish-btn');
  const sanctuaryWishBtn = document.getElementById('sanctuary-wish-btn');
  const wishModal = document.getElementById('wish-modal');
  const wishCloseBtn = document.getElementById('wish-close-btn');
  const personalWishForm = document.getElementById('personal-wish-form');
  const personalWishInput = /** @type {HTMLInputElement|null} */ (document.getElementById('personal-wish-input'));
  const finalThreeStage = document.getElementById('final-three-stage');
  const finalThreeDigit = document.getElementById('final-three-digit');
  const yearStrokeStage = document.getElementById('year-stroke-stage');
  const yearStrokeText = document.getElementById('year-stroke-text');
  const wishFloat = document.getElementById('wish-float');
  const sanctuaryBar = document.getElementById('sanctuary-bar');
  const sinceClock = document.getElementById('since-clock');
  const sincePromise = document.getElementById('since-promise');
  const openCardsBtn = document.getElementById('open-cards-btn');
  const exploreBtn = document.getElementById('explore-btn');
  const cardsModal = document.getElementById('cards-modal');
  const cardsGrid = document.getElementById('cards-grid');
  const cardsCloseBtn = document.getElementById('cards-close-btn');
  const cardDetail = document.getElementById('card-detail');
  const detailRecipient = document.getElementById('detail-recipient');
  const detailTitle = document.getElementById('detail-title');
  const detailMessage = document.getElementById('detail-message');
  const detailSpecialLink = /** @type {HTMLAnchorElement|null} */ (document.getElementById('detail-special-link'));
  const detailBackBtn = document.getElementById('detail-back-btn');
  const soundBtn = document.getElementById('sound-btn');
  const playlistMenuBtn = document.getElementById('playlist-menu-btn');
  const playlistPopover = document.getElementById('playlist-popover');
  const playlistTracksEl = document.getElementById('playlist-tracks');
  const playlistNextBtn = document.getElementById('playlist-next-btn');
  const trackToastEl = document.getElementById('track-toast');
  const twilightBtn = document.getElementById('twilight-btn');
  const replayBtn = document.getElementById('replay-btn');

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sound = createSoundEngine();
  bindMagneticButtons();

  let scene3d = null;
  let wishTimer = 0;
  let simulatedMidnightEpoch = 0;
  let promiseIdx = 0;
  let manualTwilightOverride = null;
  const bootEpoch = Date.now();

  /**
   * @brief Synchronise l'etat sonore global (effets proceduraux + playlist M4A + bouton ARIA).
   * @param {boolean} active True pour son actif, false pour muet.
   */
  const applyGlobalSoundState = (active) => {
    if (sound.isEnabled() !== active) {
      sound.toggle();
    }
    if (active) {
      sound.unlock();
    }
    playlist.setEnabled(active);
    soundBtn?.setAttribute('aria-pressed', String(active));
  };

  const playlist = createNewYearPlaylistController({
    baseVolume: 0.44,
    duckVolume: 0.08,
    onTrackChange: ({ index, track, playing }) => {
      playlistUi.setActiveIndex(index);
      scene3d?.setActiveMusicTrack(index, playing);
      if (playing) {
        playlistUi.showToast(track.title, track.artist || '');
      }
    },
  });

  const playlistUi = createPlaylistMenuUi({
    toggleBtn: playlistMenuBtn,
    popover: playlistPopover,
    trackListEl: playlistTracksEl,
    nextBtn: playlistNextBtn,
    toastEl: trackToastEl,
    onSelectTrack: (idx) => {
      applyGlobalSoundState(true);
      playlist.playIndex(idx).catch(() => {
        // Lecture differee si le navigateur bloque encore l'audio.
      });
    },
    onNextTrack: () => {
      applyGlobalSoundState(true);
      playlist.nextTrack().catch(() => {
        // Lecture differee si le navigateur bloque encore l'audio.
      });
    },
  });
  playlistUi.renderTracks(DEFAULT_NEW_YEAR_TRACKS, 0);

  playlistMenuBtn?.addEventListener('click', () => {
    playlist.ensureManifest().then((list) => {
      if (list.length > 0) {
        playlistUi.renderTracks(list, playlist.getCurrentIndex());
      }
    });
  }, { once: true });

  // Chargement en 2 temps (12 lanternes SVG -> Modale de choix direct de la musique !)
  const loader = initLoader2027({
    tracks: DEFAULT_NEW_YEAR_TRACKS,
    onEnterWithTrack: (chosenTrackIdx) => {
      applyGlobalSoundState(true);
      playlist.playIndex(chosenTrackIdx, { crossfadeMs: 650 }).then(() => {
        const list = playlist.getPlaylist();
        if (list.length > 0) {
          playlistUi.renderTracks(list, playlist.getCurrentIndex());
        }
      }).catch(() => {
        // Lecture differee si flux interrompu.
      });
    },
    onEnterSilent: () => {
      applyGlobalSoundState(false);
    },
  });

  const slugByCardId = {
    'card-space': 'espace',
    'card-mind': 'esprit',
    'card-reality': 'realite',
    'card-power': 'pouvoir',
    'card-time': 'temps',
    'card-soul': 'ame',
  };

  /**
   * @brief Joue la calligraphie vectorielle en traits de lumiere (2026 puis 2027).
   * @param {string} yearLabel Annee a tracer ('2026' ou '2027').
   */
  const drawYearInStrokes = (yearLabel) => {
    if (!yearStrokeStage || !yearStrokeText) return;
    yearStrokeText.textContent = yearLabel;
    yearStrokeStage.hidden = false;
    yearStrokeStage.classList.remove('is-drawing');
    void yearStrokeStage.offsetWidth;
    yearStrokeStage.classList.add('is-drawing');
  };

  const openCardDetail = (card) => {
    sound.unlock();
    sound.playCardTone();
    scene3d?.setStoneRemoved(card.id || 'active');
    if (detailRecipient) detailRecipient.textContent = card.recipient || 'Pour toi';
    if (detailTitle) detailTitle.textContent = card.title || 'Bonne année 2027';
    if (detailMessage) detailMessage.textContent = card.message || '';
    if (detailSpecialLink) {
      const slug = slugByCardId[card.id] || 'espace';
      detailSpecialLink.href = `./carte?pierre=${encodeURIComponent(slug)}#${encodeURIComponent(slug)}`;
    }
    if (cardsGrid) cardsGrid.hidden = true;
    if (cardDetail) cardDetail.hidden = false;
    if (cardsModal) cardsModal.hidden = false;
  };

  const openStoneById = (stoneId) => {
    const match = FRIENDS_CARDS_2027.find((c) => c.id === stoneId);
    if (match) openCardDetail(match);
  };

  const showCardsGrid = () => {
    scene3d?.setStoneRemoved(null);
    if (cardDetail) cardDetail.hidden = true;
    if (cardsGrid) cardsGrid.hidden = false;
  };

  const openCardsModal = () => {
    sound.unlock();
    sound.playCardTone();
    showCardsGrid();
    if (cardsModal) cardsModal.hidden = false;
  };

  const openWishModal = () => {
    sound.unlock();
    if (wishModal) {
      wishModal.hidden = false;
      window.setTimeout(() => personalWishInput?.focus(), 40);
    }
  };

  if (cardsGrid) {
    for (const card of FRIENDS_CARDS_2027) {
      cardsGrid.appendChild(buildFriendCard(card, openCardDetail));
    }
  }

  const syncActUi = (act) => {
    if (arrivalOverlay) arrivalOverlay.hidden = act !== 'COUNTDOWN';
    if (finalThreeStage) finalThreeStage.hidden = act !== 'FINAL_THREE';
    if (sanctuaryBar) sanctuaryBar.hidden = act !== 'SANCTUARY' && act !== 'EXPLORE';
    if (replayBtn) replayBtn.hidden = act === 'COUNTDOWN';

    if (phaseIndicator) {
      const labels = {
        COUNTDOWN: 'Veillée au Lac',
        FINAL_THREE: 'Les 3 Dernières Secondes',
        CELEBRATION: 'Minuit · 2027',
        SANCTUARY: 'An I · Les 6 Pierres',
        EXPLORE: 'Exploration Libre',
      };
      phaseIndicator.textContent = labels[act] || 'Minuit 2027';
    }

    if (act === 'FINAL_THREE') {
      playlist.setDucking(true);
    } else if (act === 'CELEBRATION') {
      simulatedMidnightEpoch = Date.now();
      playlist.transitionToFestive2027().catch(() => {
        // Transition musicale ignoree si muet.
      });
    } else {
      playlist.setDucking(false);
      if (yearStrokeStage) yearStrokeStage.hidden = true;
      wishFloat?.classList.remove('is-visible');
    }

    if (act === 'COUNTDOWN' && cardsModal) {
      cardsModal.hidden = true;
    }
  };

  scene3d = createScene3D2027(canvas, {
    sound,
    reducedMotion,
    musicTrackCount: DEFAULT_NEW_YEAR_TRACKS.length,
    onLoadProgress: (ratio) => loader.setProgress(ratio),
    onReady: () => loader.markSceneReady(),
    onActChange: syncActUi,
    onFinalThreeTick: (secLeft) => {
      if (finalThreeDigit) finalThreeDigit.textContent = `0${secLeft}`;
      sound.playHeartbeat(secLeft);
    },
    onYearStroke: (yr) => {
      if (!yr) {
        if (yearStrokeStage) yearStrokeStage.hidden = true;
      } else {
        drawYearInStrokes(yr);
      }
    },
    onWishChange: (label, color, xPct, yPct) => {
      if (!wishFloat) return;
      wishFloat.textContent = label;
      wishFloat.style.color = color || '#FFE4A8';
      wishFloat.style.left = `${xPct}%`;
      wishFloat.style.top = `${yPct}%`;
      wishFloat.classList.add('is-visible');
      window.clearTimeout(wishTimer);
      wishTimer = window.setTimeout(() => {
        wishFloat.classList.remove('is-visible');
      }, 2100);
    },
  });

  // Mise a jour temps reel du decompte aligne & cycle Soleil couchant -> Lune montante
  const targetMidnight = new Date('2027-01-01T00:00:00').getTime();
  const updateClocks = () => {
    const now = Date.now();
    const act = scene3d?.getAct();
    if (act === 'COUNTDOWN') {
      const diffSec = Math.max(0, Math.floor((targetMidnight - now) / 1000));
      const hh = String(Math.floor(diffSec / 3600)).padStart(2, '0');
      const mm = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
      const ss = String(diffSec % 60).padStart(2, '0');

      updateSlidingNumber(cdHours, hh, reducedMotion);
      updateSlidingNumber(cdMins, mm, reducedMotion);
      updateSlidingNumber(cdSecs, ss, reducedMotion);

      const realProgress = 1 - Math.min(1, diffSec / (8 * 3600));
      const sessionDrift = Math.min(0.65, (now - bootEpoch) / 95000);
      const twilightU = manualTwilightOverride !== null
        ? manualTwilightOverride
        : Math.min(1, Math.max(0.22, realProgress * 0.65 + sessionDrift));
      scene3d?.setTwilightProgress(twilightU);

      if (celestialLabel) {
        if (twilightU < 0.45) {
          celestialLabel.textContent = 'CRÉPUSCULE ALPIN · PASSAGE EN 2027';
        } else if (twilightU < 0.78) {
          celestialLabel.textContent = 'NUIT ÉTOILÉE · PASSAGE EN 2027';
        } else {
          celestialLabel.textContent = 'CLAIR DE LUNE · PASSAGE EN 2027';
        }
      }

      if (diffSec <= 3 && diffSec > 0) {
        scene3d?.startFinalThree();
      }
    } else if (act === 'SANCTUARY' || act === 'EXPLORE') {
      const anchor = now >= targetMidnight ? targetMidnight : (simulatedMidnightEpoch || now);
      const elapsedSec = Math.max(1, Math.floor((now - anchor) / 1000));
      const hh = String(Math.floor(elapsedSec / 3600)).padStart(2, '0');
      const mm = String(Math.floor((elapsedSec % 3600) / 60)).padStart(2, '0');
      const ss = String(elapsedSec % 60).padStart(2, '0');
      if (sinceClock) sinceClock.textContent = `+${hh}:${mm}:${ss}`;
    }
  };
  updateClocks();
  window.setInterval(updateClocks, 350);

  window.setInterval(() => {
    if (sincePromise && sanctuaryBar && !sanctuaryBar.hidden) {
      promiseIdx = (promiseIdx + 1) % PROMISES_2027.length;
      sincePromise.textContent = PROMISES_2027[promiseIdx];
    }
  }, 5500);

  syncActUi(reducedMotion ? 'SANCTUARY' : 'COUNTDOWN');

  twilightBtn?.addEventListener('click', () => {
    if (manualTwilightOverride === null || manualTwilightOverride > 0.6) {
      manualTwilightOverride = 0.16;
    } else if (manualTwilightOverride < 0.4) {
      manualTwilightOverride = 0.58;
    } else {
      manualTwilightOverride = 0.96;
    }
    updateClocks();
  });

  launchBtn?.addEventListener('click', () => {
    sound.unlock();
    if (!playlist.isMuted()) {
      playlist.unlockAndStart().catch(() => {
        // Lecture differee si la politique navigateur bloque encore le flux.
      });
    }
    scene3d?.startFinalThree();
  });

  openWishBtn?.addEventListener('click', openWishModal);
  sanctuaryWishBtn?.addEventListener('click', openWishModal);
  wishCloseBtn?.addEventListener('click', () => {
    if (wishModal) wishModal.hidden = true;
  });
  wishModal?.addEventListener('click', (ev) => {
    if (ev.target === wishModal) wishModal.hidden = true;
  });

  personalWishForm?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const val = (personalWishInput?.value || '').trim();
    if (!val) return;
    if (wishModal) wishModal.hidden = true;
    if (personalWishInput) personalWishInput.value = '';
    sound.unlock();
    scene3d?.releasePersonalWishLantern(val);
  });

  openCardsBtn?.addEventListener('click', openCardsModal);
  exploreBtn?.addEventListener('click', () => scene3d?.enterExplore());
  cardsCloseBtn?.addEventListener('click', () => {
    scene3d?.setStoneRemoved(null);
    if (cardsModal) cardsModal.hidden = true;
  });
  detailBackBtn?.addEventListener('click', showCardsGrid);
  cardsModal?.addEventListener('click', (ev) => {
    if (ev.target === cardsModal) {
      scene3d?.setStoneRemoved(null);
      cardsModal.hidden = true;
    }
  });

  soundBtn?.addEventListener('click', () => {
    const nextActive = !sound.isEnabled();
    applyGlobalSoundState(nextActive);
    if (nextActive) {
      playlist.unlockAndStart().catch(() => {
        // Reprise au prochain geste utilisateur.
      });
    }
  });

  replayBtn?.addEventListener('click', () => {
    manualTwilightOverride = null;
    scene3d?.replay();
  });

  // Rotation naturelle de la tete (glisser souris/doigt = tourner librement autour du lac ; tap court = interaction)
  let isDraggingLook = false;
  let downX = 0;
  let downY = 0;
  let lastDragX = 0;
  let lastDragY = 0;
  let movedDist = 0;

  canvas?.addEventListener('pointerdown', (ev) => {
    isDraggingLook = true;
    downX = ev.clientX;
    downY = ev.clientY;
    lastDragX = ev.clientX;
    lastDragY = ev.clientY;
    movedDist = 0;
    try {
      canvas.setPointerCapture(ev.pointerId);
    } catch {
      // Capture pointeur optionnelle selon peripherique.
    }
  });

  canvas?.addEventListener('pointermove', (ev) => {
    const nx = (ev.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    const ny = (ev.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
    if (isDraggingLook) {
      const dx = ev.clientX - lastDragX;
      const dy = ev.clientY - lastDragY;
      lastDragX = ev.clientX;
      lastDragY = ev.clientY;
      movedDist += Math.hypot(dx, dy);
      scene3d?.addDragLook(dx, dy);
    }
    scene3d?.setPointerLook(nx, ny, ev.clientX, ev.clientY);
  });

  const endPointer = (ev) => {
    if (!isDraggingLook) return;
    isDraggingLook = false;
    try {
      canvas?.releasePointerCapture(ev.pointerId);
    } catch {
      // Relachement optionnel.
    }
    if (movedDist < 7 && Math.hypot(ev.clientX - downX, ev.clientY - downY) < 7) {
      if (!playlist.isMuted()) {
        playlist.unlockAndStart().catch(() => {
          // Lecture differee au prochain geste valide.
        });
      }
      scene3d?.tapAt(ev.clientX, ev.clientY, {
        onStoneClick: openStoneById,
        onShoreRitualClick: openWishModal,
        onMusicLanternClick: (trackIdx) => {
          if (playlist.isMuted()) {
            applyGlobalSoundState(true);
          }
          playlist.playIndex(trackIdx, { crossfadeMs: 650 }).catch(() => {
            // Transition ignoree si flux audio interrompu.
          });
        },
      });
    }
  };

  canvas?.addEventListener('pointerup', endPointer);
  canvas?.addEventListener('pointercancel', () => {
    isDraggingLook = false;
  });

  canvas?.addEventListener('wheel', (ev) => {
    if (scene3d?.getAct() === 'EXPLORE' || scene3d?.getAct() === 'SANCTUARY') {
      scene3d?.zoomBy(ev.deltaY);
    }
  }, { passive: true });

  window.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') {
      if (cardsModal && !cardsModal.hidden) {
        scene3d?.setStoneRemoved(null);
        cardsModal.hidden = true;
      }
      if (wishModal && !wishModal.hidden) {
        wishModal.hidden = true;
      }
    }
  });
}

bootstrap();
