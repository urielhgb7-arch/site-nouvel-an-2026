/**
 * @file cartes-preview.js
 * @brief Planche DA interactive des 6 Cartes Collector Shadowbox 3D (facon Minuit a l'Abri, 100 % DOM pur & CSP strict).
 */

import { SPECIAL_CARDS_2027, buildShadowboxCardElement } from './special-cards-data.js';

function initCardsPreviewBoard() {
  const grid = document.getElementById('board-grid');
  const nightBtn = document.getElementById('scene-night-btn');
  const dayBtn = document.getElementById('scene-day-btn');

  if (grid) {
    for (const card of SPECIAL_CARDS_2027) {
      const cell = document.createElement('section');
      cell.className = 'board-cell';

      const meta = document.createElement('div');
      meta.className = 'cell-meta';
      const left = document.createElement('span');
      left.textContent = card.stoneLabel;
      const right = document.createElement('span');
      right.textContent = card.styleName;
      meta.append(left, right);

      cell.append(meta, buildShadowboxCardElement(card, { showPageLink: true }));
      grid.appendChild(cell);
    }
  }

  const setScene = (mode) => {
    document.body.setAttribute('data-scene', mode);
    nightBtn?.setAttribute('aria-pressed', String(mode === 'night'));
    dayBtn?.setAttribute('aria-pressed', String(mode === 'day'));
  };

  nightBtn?.addEventListener('click', () => setScene('night'));
  dayBtn?.addEventListener('click', () => setScene('day'));
}

initCardsPreviewBoard();
