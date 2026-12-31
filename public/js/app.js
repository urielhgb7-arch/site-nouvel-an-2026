/**
 * @file app.js
 * @brief Controleur de « Minuit 2027 · Le Sanctuaire Cache » :
 *        decompte automatique des l'arrivee, bouton Tester/Explorer, zoom libre 3D,
 *        clic direct sur chacune des 6 Pierres d'Infini et effet noir/bleu.
 */

import { FRIENDS_CARDS_2027 } from './events-2026.js';
import { createSoundEngine } from './sound-engine.js';
import { createScene3D2027 } from './scene-3d-2027.js';

/**
 * @brief Cree un bouton de carte ami sans innerHTML (securite DOM stricte).
 * @param {object} card Donnees de la carte.
 * @param {(c: object) => void} onSelect Callback d'ouverture.
 * @return {HTMLButtonElement} Element carte.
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
 * @brief Initialise l'experience 3D et les controles discrets.
 */
function bootstrap() {
  const canvas = document.getElementById('sky-canvas');
  const arrivalOverlay = document.getElementById('arrival-overlay');
  const countdownEl = document.getElementById('auto-countdown');
  const launchBtn = document.getElementById('launch-btn');
  const wishFloat = document.getElementById('wish-float');
  const sanctuaryBar = document.getElementById('sanctuary-bar');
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
  const snowBtn = document.getElementById('snow-btn');
  const soundBtn = document.getElementById('sound-btn');
  const replayBtn = document.getElementById('replay-btn');

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sound = createSoundEngine();
  let wishTimer = 0;

  const slugByCardId = {
    'card-space': 'espace',
    'card-mind': 'esprit',
    'card-reality': 'realite',
    'card-power': 'pouvoir',
    'card-time': 'temps',
    'card-soul': 'ame',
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
    if (match) {
      openCardDetail(match);
    } else {
      openCardsModal();
    }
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
    sanctuaryBar.hidden = act !== 'SANCTUARY' && act !== 'EXPLORE';
    if (act !== 'CELEBRATION') {
      wishFloat.classList.remove('is-visible');
    }
    if (act === 'COUNTDOWN') {
      cardsModal.hidden = true;
    }
  };

  // Horloge reelle en direct jusqu'au 1er janvier 2027 00:00:00 (ou 00:00:00 si depasse)
  const targetMidnight = new Date('2027-01-01T00:00:00').getTime();
  const formatRemaining = () => {
    const diffMs = Math.max(0, targetMidnight - Date.now());
    const totalSec = Math.floor(diffMs / 1000);
    const hh = String(Math.floor(totalSec / 3600)).padStart(2, '0');
    const mm = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
    const ss = String(totalSec % 60).padStart(2, '0');
    return `${hh}:${mm}:${ss}`;
  };
  if (countdownEl) countdownEl.textContent = formatRemaining();
  window.setInterval(() => {
    if (countdownEl && scene3d?.getAct() === 'COUNTDOWN') {
      countdownEl.textContent = formatRemaining();
    }
  }, 500);

  const scene3d = createScene3D2027(canvas, {
    sound,
    reducedMotion,
    onActChange: syncActUi,
    onCountdown: () => {
      if (countdownEl) countdownEl.textContent = formatRemaining();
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

  syncActUi(reducedMotion ? 'SANCTUARY' : 'COUNTDOWN');

  launchBtn?.addEventListener('click', () => scene3d?.startCelebration());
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

  snowBtn?.addEventListener('click', () => {
    const active = scene3d?.toggleSnow();
    snowBtn.setAttribute('aria-pressed', String(Boolean(active)));
    snowBtn.textContent = active ? 'Neige' : 'Neige off';
  });

  soundBtn?.addEventListener('click', () => {
    const active = sound.toggle();
    soundBtn.setAttribute('aria-pressed', String(active));
    soundBtn.textContent = active ? 'Son' : 'Muet';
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
