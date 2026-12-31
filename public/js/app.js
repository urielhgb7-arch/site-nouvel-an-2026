/**
 * @file app.js
 * @brief Controleur minimal de l'experience « Minuit 2027 · L'Abri sous les Etoiles » :
 *        orchestre les 3 actes (Attente -> Minuit & Voeux -> Epilogue & Cartes Amis),
 *        les controles discrets (Son, Neige, Rejouer) et le ciel 100% interactif.
 */

import { FRIENDS_CARDS_2027 } from './events-2026.js';
import { createSoundEngine } from './sound-engine.js';
import { createSkyEngine } from './sky-engine.js';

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
 * @brief Initialise l'application apres le chargement du DOM.
 */
function bootstrap() {
  const canvas = document.getElementById('sky-canvas');
  const heroOverlay = document.getElementById('hero-overlay');
  const launchBtn = document.getElementById('launch-btn');
  const countdownEl = document.getElementById('countdown-display');
  const wishLiveEl = document.getElementById('wish-live');
  const epilogueBar = document.getElementById('epilogue-bar');
  const openCardsBtn = document.getElementById('open-cards-btn');
  const cardsModal = document.getElementById('cards-modal');
  const cardsGrid = document.getElementById('cards-grid');
  const cardsCloseBtn = document.getElementById('cards-close-btn');
  const cardDetail = document.getElementById('card-detail');
  const detailRecipient = document.getElementById('detail-recipient');
  const detailTitle = document.getElementById('detail-title');
  const detailMessage = document.getElementById('detail-message');
  const detailBackBtn = document.getElementById('detail-back-btn');
  const snowBtn = document.getElementById('snow-btn');
  const soundBtn = document.getElementById('sound-btn');
  const replayBtn = document.getElementById('replay-btn');

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sound = createSoundEngine();

  /**
   * @brief Ouvre une carte de voeux en grand dans la modale.
   * @param {object} card Carte selectionnee.
   */
  const openCardDetail = (card) => {
    sound.playCardTone();
    detailRecipient.textContent = card.recipient || 'Pour toi';
    detailTitle.textContent = card.title || 'Bonne année 2027';
    detailMessage.textContent = card.message || '';
    cardsGrid.hidden = true;
    cardDetail.hidden = false;
  };

  /**
   * @brief Revient a la grille des 6 cartes.
   */
  const showCardsGrid = () => {
    cardDetail.hidden = true;
    cardsGrid.hidden = false;
  };

  if (cardsGrid) {
    for (const card of FRIENDS_CARDS_2027) {
      cardsGrid.appendChild(buildFriendCard(card, openCardDetail));
    }
  }

  /**
   * @brief Met a jour l'interface minimaliste selon l'acte actif.
   * @param {string} act Acte courant ('WAITING' | 'COUNTDOWN' | 'MIDNIGHT' | 'EPILOGUE').
   */
  const syncActUi = (act) => {
    heroOverlay.hidden = act !== 'WAITING';
    countdownEl.hidden = act !== 'COUNTDOWN';
    wishLiveEl.hidden = act !== 'MIDNIGHT';
    epilogueBar.hidden = act !== 'EPILOGUE';
    if (act === 'WAITING') {
      wishLiveEl.textContent = '';
      cardsModal.hidden = true;
    }
  };

  const sky = createSkyEngine(canvas, {
    sound,
    reducedMotion,
    onActChange: syncActUi,
    onCountdown: (sec) => {
      countdownEl.textContent = String(sec);
    },
    onWishChange: (label, color) => {
      wishLiveEl.textContent = label;
      wishLiveEl.style.color = color;
    },
  });

  syncActUi(reducedMotion ? 'EPILOGUE' : 'WAITING');

  launchBtn?.addEventListener('click', () => {
    sky?.startCountdown();
  });

  snowBtn?.addEventListener('click', () => {
    const active = sky?.toggleSnow();
    snowBtn.setAttribute('aria-pressed', String(Boolean(active)));
    snowBtn.textContent = active ? 'Neige : ON' : 'Neige : OFF';
  });

  soundBtn?.addEventListener('click', () => {
    const active = sound.toggle();
    soundBtn.setAttribute('aria-pressed', String(active));
    soundBtn.textContent = active ? 'Son : ON' : 'Son : OFF';
  });

  replayBtn?.addEventListener('click', () => {
    sky?.replay();
  });

  openCardsBtn?.addEventListener('click', () => {
    sound.unlock();
    sound.playCardTone();
    showCardsGrid();
    cardsModal.hidden = false;
  });

  cardsCloseBtn?.addEventListener('click', () => {
    cardsModal.hidden = true;
  });

  detailBackBtn?.addEventListener('click', showCardsGrid);

  cardsModal?.addEventListener('click', (ev) => {
    if (ev.target === cardsModal) cardsModal.hidden = true;
  });

  canvas?.addEventListener('pointermove', (ev) => {
    sky?.movePointer(ev.clientX, ev.clientY);
  });

  canvas?.addEventListener('pointerdown', (ev) => {
    sky?.movePointer(ev.clientX, ev.clientY);
    sky?.tapSky(ev.clientX, ev.clientY);
  });

  window.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && !cardsModal.hidden) {
      cardsModal.hidden = true;
    } else if (ev.code === 'Space' && sky?.getAct() === 'WAITING') {
      ev.preventDefault();
      sky.startCountdown();
    }
  });
}

bootstrap();
