/**
 * @file personal-slug.js
 * @brief Detecte une route personnelle /<prenom> sur le Lac 3D, verifie l'existence de
 *        public/cards/p-<sha256>.enc (zero PII en clair), propose le deverrouillage par
 *        code secret (PBKDF2 -> AES-256-GCM) et relie le lac a la carte 3D (/carte?p=<slug>).
 */

import {
  computeSlugFileId,
  computeWrappedTheme,
  decryptCardV3,
  decryptCardWithPasscode,
  normalizeSlug,
  parseShortTokenHash,
} from './crypto.mjs';

const SESSION_KEY = 'vouh-unlocked-card';
const RESERVED_PATHS = new Set([
  '',
  'index',
  'index.html',
  'carte',
  'carte.html',
  'cartes-preview',
  'cartes-preview.html',
  'preview-boutons',
  'preview-boutons.html',
  'preview-logo-vouh',
  'preview-logo-vouh.html',
]);

/**
 * @brief Extrait le slug personnel eventuel depuis window.location.pathname.
 * @param {string} pathname Chemin URL courant.
 * @return {string|null} Slug normalise ou null si route publique/reservee.
 */
export function extractPersonalSlug(pathname) {
  const clean = String(pathname || '').replace(/^\/+|\/+$/g, '').toLowerCase();
  if (!clean || clean.includes('/') || RESERVED_PATHS.has(clean)) return null;
  const slug = normalizeSlug(clean);
  return slug && !RESERVED_PATHS.has(slug) ? slug : null;
}

/**
 * @brief Lit une carte deja deverrouillee dans la session de l'onglet courant.
 * @param {string} slug Slug attendu.
 * @return {{slug: string, payload: object}|null} Donnees session ou null.
 */
export function readUnlockedSession(slug) {
  try {
    const raw = window.sessionStorage?.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.slug === slug && parsed.payload && typeof parsed.payload === 'object') {
      return parsed;
    }
  } catch {
    // Session indisponible ou JSON invalide : on redemandera simplement le code.
  }
  return null;
}

/**
 * @brief Sauvegarde la carte deverrouillee uniquement pour l'onglet courant (sessionStorage).
 * @param {string} slug Slug personnel.
 * @param {object} payload Charge utile JSON dechiffree.
 * @param {string} [qrUrl] URL complete 1-clic a encoder dans le QR code.
 */
export function saveUnlockedSession(slug, payload, qrUrl = '') {
  try {
    window.sessionStorage?.setItem(SESSION_KEY, JSON.stringify({ slug, payload, qrUrl }));
  } catch {
    // Stockage optionnel selon la politique du navigateur.
  }
}

function applyPersonalAura(payload) {
  const theme = computeWrappedTheme(payload?.style || 'unedy-emeraude');
  document.body.setAttribute('data-personal-aura', 'true');
  document.documentElement.style.setProperty('--personal-accent', theme.accent);
  document.documentElement.style.setProperty('--personal-glow', `${theme.accent}3D`);
}

function buildUnlockModal(slug, slugId, encBytes, onUnlocked) {
  const modal = document.createElement('div');
  modal.className = 'glass-modal';
  modal.hidden = true;
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-labelledby', 'personal-unlock-title');

  const sheet = document.createElement('div');
  sheet.className = 'glass-sheet sealed-sheet';

  const eyebrow = document.createElement('p');
  eyebrow.className = 'eyebrow';
  eyebrow.textContent = 'ACCÈS PRIVÉ · 2027';

  const title = document.createElement('h2');
  title.id = 'personal-unlock-title';
  title.className = 'sheet-title';
  title.textContent = 'Entre ton code secret';

  const sub = document.createElement('p');
  sub.className = 'sheet-sub';
  sub.textContent = 'Ce code déverrouille ton ambiance sur le lac et ta carte 3D personnelle.';

  const form = document.createElement('form');
  form.className = 'personal-unlock-form';

  const input = document.createElement('input');
  input.type = 'password';
  input.className = 'personal-code-input';
  input.placeholder = 'XXXXX-XXXXX';
  input.autocomplete = 'off';
  input.setAttribute('aria-label', 'Code secret personnel');
  input.required = true;

  const errorEl = document.createElement('p');
  errorEl.className = 'personal-unlock-error';
  errorEl.setAttribute('aria-live', 'polite');

  const submitBtn = document.createElement('button');
  submitBtn.type = 'submit';
  submitBtn.className = 'brass-btn brass-btn--primary';
  submitBtn.textContent = 'Déverrouiller ma carte';

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'ghost-link-btn';
  closeBtn.textContent = 'Retour au lac';
  closeBtn.addEventListener('click', () => { modal.hidden = true; });

  form.append(input, errorEl, submitBtn, closeBtn);
  sheet.append(eyebrow, title, sub, form);
  modal.appendChild(sheet);

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    errorEl.textContent = '';
    submitBtn.disabled = true;
    submitBtn.textContent = 'Vérification…';
    try {
      const payload = await decryptCardWithPasscode(encBytes, slugId, input.value);
      saveUnlockedSession(slug, payload);
      modal.hidden = true;
      onUnlocked(payload);
    } catch {
      // Erreur volontairement neutre sans fuite technique.
      errorEl.textContent = 'Code incorrect. Vérifie les caractères reçus.';
      input.focus();
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Déverrouiller ma carte';
    }
  });

  modal.addEventListener('click', (ev) => {
    if (ev.target === modal) modal.hidden = true;
  });
  window.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && !modal.hidden) modal.hidden = true;
  });

  document.body.appendChild(modal);
  return {
    open: () => {
      modal.hidden = false;
      window.setTimeout(() => input.focus(), 40);
    },
  };
}

function mountPersonalControls(slug, unlockModal, initialPayload) {
  const hudBottom = document.querySelector('.hud-bottom');
  const wishBtn = document.getElementById('make-wish-btn');
  if (!hudBottom || !wishBtn) return;

  document.body.setAttribute('data-has-personal', 'true');
  const welcomePill = document.createElement('span');
  welcomePill.className = 'personal-welcome-pill';
  welcomePill.hidden = true;

  const stack = document.createElement('div');
  stack.className = 'personal-cta-stack';
  wishBtn.before(welcomePill, stack);
  stack.appendChild(wishBtn);

  const actionBtn = document.createElement('button');
  actionBtn.type = 'button';
  actionBtn.className = 'personal-lock-btn';
  actionBtn.textContent = 'Ouvrir ma carte privée';
  stack.appendChild(actionBtn);

  const cardLink = document.createElement('a');
  cardLink.className = 'personal-lock-btn';
  cardLink.href = `./carte?p=${encodeURIComponent(slug)}`;
  cardLink.textContent = 'Ouvrir ma carte 3D →';
  cardLink.hidden = true;
  stack.appendChild(cardLink);

  const activateUnlocked = (payload) => {
    applyPersonalAura(payload);
    welcomePill.textContent = `Pour ${payload.recipient || 'toi'} · 2027`;
    welcomePill.hidden = false;
    actionBtn.hidden = true;
    cardLink.hidden = false;
  };

  actionBtn.addEventListener('click', () => unlockModal.open());
  if (initialPayload) activateUnlocked(initialPayload);
  return activateUnlocked;
}

async function initPersonalSlug() {
  const slug = extractPersonalSlug(window.location.pathname);
  if (!slug) return;

  const slugId = await computeSlugFileId(slug);
  let encBytes;
  try {
    const res = await fetch(`./cards/${encodeURIComponent(slugId)}.enc`, { cache: 'no-store' });
    if (!res.ok) return;
    encBytes = new Uint8Array(await res.arrayBuffer());
  } catch {
    // Route inconnue ou reseau coupe : maintien du lac public sans erreur visible.
    return;
  }

  // Mode v3 (1 clic sans code) : /<prenom>#<16car>
  const shortToken = parseShortTokenHash(window.location.hash);
  if (shortToken && encBytes[0] === 3) {
    try {
      const payload = await decryptCardV3(encBytes, slugId, shortToken);
      const qrUrl = `${window.location.origin}/${encodeURIComponent(slug)}#${shortToken}`;
      saveUnlockedSession(slug, payload, qrUrl);
      // Nettoie la cle de la barre d'adresse pour laisser uniquement /<prenom> visible.
      window.history.replaceState(null, '', window.location.pathname);
      mountPersonalControls(slug, { open: () => {} }, payload);
      return;
    } catch {
      // Jeton invalide : bascule sur le repli code ou lac public sans fuite.
    }
  }

  const saved = readUnlockedSession(slug);
  if (encBytes[0] === 3 && !saved?.payload) {
    // Lien v3 sans cle valide : on garde le lac public sans ouvrir de modale de code inutile.
    return;
  }
  let activateFn = null;
  const modal = buildUnlockModal(slug, slugId, encBytes, (payload) => {
    if (activateFn) activateFn(payload);
  });
  activateFn = mountPersonalControls(slug, modal, saved?.payload || null);
}

initPersonalSlug();
