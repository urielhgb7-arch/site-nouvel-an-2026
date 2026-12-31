/**
 * @file app.js
 * @brief Controleur de « Minuit 2027 · Le Lac & Le Sanctuaire » :
 *        - Header architectural & boutons diegetiques magnetiques contextuels (zero dock en bas),
 *        - Cadran astronomique HH:MM:SS + Climax des 3 dernieres secondes (03 -> 02 -> 01) avec battement sub-grave,
 *        - Calligraphie vectorielle en traits de lumiere « 2026 -> 2027 » (zero billes),
 *        - Compteur vivant post-minuit (« Deja en 2027 ») et promesses d'action.
 */

import { FRIENDS_CARDS_2027 } from './events-2026.js';
import { createSoundEngine } from './sound-engine.js';
import { createScene3D2027 } from './scene-3d-2027.js';

const PROMISES_2027 = [
  '365 aubes neuves, mille projets à bâtir, des promesses qui deviennent réelles.',
  'Des ponts lancés, des audaces assumées et chaque seconde vécue pleinement.',
  'Autant d’élans que d’étoiles sur le lac : 2027 ne fait que commencer.',
  'Créer, aimer, protéger et transformer chaque rêve en matière vive.',
];

/**
 * @brief Active l'attraction magnetique et le reflet curseur sur les boutons diegetiques.
 */
function bindMagneticButtons() {
  document.querySelectorAll('[data-magnetic]').forEach((btn) => {
    btn.addEventListener('pointermove', (ev) => {
      const r = btn.getBoundingClientRect();
      const x = ev.clientX - r.left;
      const y = ev.clientY - r.top;
      btn.style.setProperty('--mx', `${x.toFixed(1)}px`);
      btn.style.setProperty('--my', `${y.toFixed(1)}px`);
      btn.style.setProperty('--tx', `${((x - r.width * 0.5) * 0.18).toFixed(1)}px`);
      btn.style.setProperty('--ty', `${((y - r.height * 0.5) * 0.24).toFixed(1)}px`);
    });
    btn.addEventListener('pointerleave', () => {
      btn.style.setProperty('--tx', '0px');
      btn.style.setProperty('--ty', '0px');
    });
  });
}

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

function bootstrap() {
  const canvas = document.getElementById('sky-canvas');
  const phaseIndicator = document.getElementById('phase-indicator');
  const arrivalOverlay = document.getElementById('arrival-overlay');
  const cdHours = document.getElementById('cd-hours');
  const cdMins = document.getElementById('cd-mins');
  const cdSecs = document.getElementById('cd-secs');
  const dialArc = document.getElementById('dial-arc-progress');
  const launchBtn = document.getElementById('launch-btn');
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
  const detailSpecialLink = document.getElementById('detail-special-link');
  const detailBackBtn = document.getElementById('detail-back-btn');
  const soundBtn = document.getElementById('sound-btn');
  const replayBtn = document.getElementById('replay-btn');

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sound = createSoundEngine();
  bindMagneticButtons();

  let wishTimer = 0;
  let simulatedMidnightEpoch = 0;
  let promiseIdx = 0;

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
    detailRecipient.textContent = card.recipient || 'Pour toi';
    detailTitle.textContent = card.title || 'Bonne année 2027';
    detailMessage.textContent = card.message || '';
    if (detailSpecialLink) {
      const slug = slugByCardId[card.id] || 'espace';
      detailSpecialLink.href = `./carte?pierre=${encodeURIComponent(slug)}#${encodeURIComponent(slug)}`;
    }
    cardsGrid.hidden = true;
    cardDetail.hidden = false;
    cardsModal.hidden = false;
  };

  const openStoneById = (stoneId) => {
    const match = FRIENDS_CARDS_2027.find((c) => c.id === stoneId);
    if (match) openCardDetail(match);
  };

  const showCardsGrid = () => {
    scene3d?.setStoneRemoved(null);
    cardDetail.hidden = true;
    cardsGrid.hidden = false;
  };

  const openCardsModal = () => {
    sound.unlock();
    sound.playCardTone();
    showCardsGrid();
    cardsModal.hidden = false;
  };

  if (cardsGrid) {
    for (const card of FRIENDS_CARDS_2027) {
      cardsGrid.appendChild(buildFriendCard(card, openCardDetail));
    }
  }

  const syncActUi = (act) => {
    arrivalOverlay.hidden = act !== 'COUNTDOWN';
    finalThreeStage.hidden = act !== 'FINAL_THREE';
    sanctuaryBar.hidden = act !== 'SANCTUARY' && act !== 'EXPLORE';
    if (replayBtn) replayBtn.hidden = act === 'COUNTDOWN';

    if (phaseIndicator) {
      const labels = {
        COUNTDOWN: 'Veillée au Lac',
        FINAL_THREE: 'Les 3 Dernières Secondes',
        CELEBRATION: 'Passage en 2027',
        SANCTUARY: 'An I · Le Sanctuaire',
        EXPLORE: 'Exploration du Lac',
      };
      phaseIndicator.textContent = labels[act] || 'Minuit 2027';
    }

    if (act === 'CELEBRATION') {
      simulatedMidnightEpoch = Date.now();
    } else {
      yearStrokeStage.hidden = true;
      wishFloat.classList.remove('is-visible');
    }
    if (act === 'COUNTDOWN') {
      cardsModal.hidden = true;
    }
  };

  const scene3d = createScene3D2027(canvas, {
    sound,
    reducedMotion,
    onActChange: syncActUi,
    onFinalThreeTick: (secLeft) => {
      if (finalThreeDigit) finalThreeDigit.textContent = `0${secLeft}`;
      sound.playHeartbeat(secLeft);
    },
    onYearStroke: (yr) => {
      if (! yr) {
        yearStrokeStage.hidden = true;
      } else {
        drawYearInStrokes(yr);
      }
    },
    onWishChange: (label, color, xPct, yPct) => {
      wishFloat.textContent = label;
      wishFloat.style.color = color || '#FFE4A8';
      wishFloat.style.left = `${xPct}%`;
      wishFloat.style.top = `${yPct}%`;
      wishFloat.classList.add('is-visible');
      window.clearTimeout(wishTimer);
      wishTimer = window.setTimeout(() => {
        wishFloat.classList.remove('is-visible');
      }, 1750);
    },
  });

  // Mise a jour temps reel du cadran avant minuit ET du compteur vivant apres minuit
  const targetMidnight = new Date('2027-01-01T00:00:00').getTime();
  const updateClocks = () => {
    const now = Date.now();
    const act = scene3d?.getAct();
    if (act === 'COUNTDOWN') {
      const diffSec = Math.max(0, Math.floor((targetMidnight - now) / 1000));
      const hh = Math.floor(diffSec / 3600);
      const mm = Math.floor((diffSec % 3600) / 60);
      const ss = diffSec % 60;
      if (cdHours) cdHours.textContent = String(hh).padStart(2, '0');
      if (cdMins) cdMins.textContent = String(mm).padStart(2, '0');
      if (cdSecs) cdSecs.textContent = String(ss).padStart(2, '0');
      if (dialArc) {
        const arcLen = 534;
        dialArc.style.strokeDashoffset = String((arcLen * (1 - ss / 60)).toFixed(1));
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
  window.setInterval(updateClocks, 400);

  window.setInterval(() => {
    if (sincePromise && !sanctuaryBar.hidden) {
      promiseIdx = (promiseIdx + 1) % PROMISES_2027.length;
      sincePromise.textContent = PROMISES_2027[promiseIdx];
    }
  }, 5500);

  syncActUi(reducedMotion ? 'SANCTUARY' : 'COUNTDOWN');

  launchBtn?.addEventListener('click', () => {
    sound.unlock();
    scene3d?.startFinalThree();
  });
  openCardsBtn?.addEventListener('click', openCardsModal);
  exploreBtn?.addEventListener('click', () => scene3d?.enterExplore());
  cardsCloseBtn?.addEventListener('click', () => {
    scene3d?.setStoneRemoved(null);
    cardsModal.hidden = true;
  });
  detailBackBtn?.addEventListener('click', showCardsGrid);
  cardsModal?.addEventListener('click', (ev) => {
    if (ev.target === cardsModal) {
      scene3d?.setStoneRemoved(null);
      cardsModal.hidden = true;
    }
  });

  soundBtn?.addEventListener('click', () => {
    const active = sound.toggle();
    soundBtn.setAttribute('aria-pressed', String(active));
  });

  replayBtn?.addEventListener('click', () => scene3d?.replay());

  canvas?.addEventListener('pointermove', (ev) => {
    const nx = (ev.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    const ny = (ev.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
    scene3d?.setPointerLook(nx, ny);
  });

  canvas?.addEventListener('pointerdown', (ev) => {
    scene3d?.tapAt(ev.clientX, ev.clientY, openStoneById);
  });

  canvas?.addEventListener('wheel', (ev) => {
    if (scene3d?.getAct() === 'EXPLORE' || scene3d?.getAct() === 'SANCTUARY') {
      scene3d?.zoomBy(ev.deltaY);
    }
  }, { passive: true });

  window.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && !cardsModal.hidden) {
      scene3d?.setStoneRemoved(null);
      cardsModal.hidden = true;
    }
  });
}

bootstrap();
