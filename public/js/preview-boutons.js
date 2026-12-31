/**
 * @file preview-boutons.js
 * @brief Interaction de selection visuelle sur la planche comparative des 3 styles de boutons (conforme CSP script-src 'self').
 */

function initPreviewBoard() {
  const banner = document.getElementById('picked-banner');
  const cards = document.querySelectorAll('[data-style-card]');
  cards.forEach((card) => {
    const code = card.getAttribute('data-style-card');
    const btn = card.querySelector('button');
    btn?.addEventListener('click', () => {
      cards.forEach((c) => c.classList.remove('is-selected'));
      card.classList.add('is-selected');
      if (banner) {
        banner.textContent = `Style ${code} sélectionné — dis-moi « Style ${code} » dans le chat pour l'appliquer sur tout le site.`;
      }
    });
  });
}

initPreviewBoard();
