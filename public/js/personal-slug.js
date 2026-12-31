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
  submitBtn.className = 'brass-btn brass-btn--primary personal-brass-btn';
  const submitLabel = document.createElement('span');
  submitLabel.textContent = 'Déverrouiller ma carte';
  submitBtn.appendChild(submitLabel);
  enhanceBrassButton(submitBtn, 'lock');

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

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * @brief Cree une icone SVG filaire minimale et sure (zero innerHTML, CSP compatible).
 * @param {'card'|'lock'|'spark'|'download'|'back'} kind Type d'icone.
 * @return {SVGSVGElement} Element SVG pret a inserer.
 */
function createUiIcon(kind) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'ui-icon');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '16');
  svg.setAttribute('height', '16');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '1.7');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  const paths = {
    card: 'M4 7.5A2.5 2.5 0 0 1 6.5 5h11A2.5 2.5 0 0 1 20 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5v-9Zm0 3h16M8 15h4',
    lock: 'M7 11V8a5 5 0 0 1 10 0v3m-11 0h12a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2Z',
    spark: 'M12 3l1.9 5.6L19.5 10.5l-5.6 1.9L12 18l-1.9-5.6L4.5 10.5l5.6-1.9L12 3Z',
    download: 'M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19h14',
    back: 'M15 6l-6 6 6 6',
  };
  path.setAttribute('d', Object.hasOwn(paths, kind) ? paths[kind] : paths.card);
  svg.appendChild(path);
  return svg;
}

/**
 * @brief Applique l'effet signature laiton/verre du site principal (halo curseur + onde au clic).
 * @param {HTMLElement|null} el Bouton ou lien a enrichir.
 * @param {'card'|'lock'|'spark'|'download'|'back'} [iconKind] Icone optionnelle si absente.
 * @return {void}
 */
export function enhanceBrassButton(el, iconKind) {
  if (!el || el.dataset.brassBound === 'true') return;
  el.dataset.brassBound = 'true';
  el.setAttribute('data-brass', '');
  if (!el.querySelector('.brass-rim')) {
    const rim = document.createElement('span');
    rim.className = 'brass-rim';
    rim.setAttribute('aria-hidden', 'true');
    el.prepend(rim);
  }
  if (!el.querySelector('.brass-ripple')) {
    const ripple = document.createElement('span');
    ripple.className = 'brass-ripple';
    ripple.setAttribute('aria-hidden', 'true');
    el.prepend(ripple);
  }
  if (iconKind && !el.querySelector('.ui-icon')) {
    const icon = createUiIcon(iconKind);
    el.insertBefore(icon, el.querySelector('.brass-ripple')?.nextSibling || el.firstChild);
  }
  const updateSpot = (ev) => {
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${(ev.clientX - r.left).toFixed(1)}px`);
    el.style.setProperty('--my', `${(ev.clientY - r.top).toFixed(1)}px`);
  };
  el.addEventListener('pointermove', updateSpot);
  el.addEventListener('pointerdown', (ev) => {
    updateSpot(ev);
    el.classList.remove('is-rippling');
    void el.offsetWidth;
    el.classList.add('is-rippling');
  });
}

export const TARGET_MIDNIGHT_MS = new Date('2027-01-01T00:00:00').getTime();

/**
 * @brief Verifie si les cartes 3D privees sont accessibles (apres minuit local ou ?admin=1).
 * @param {number} [nowMs] Horodatage courant en millisecondes.
 * @param {string} [search] Chaine de requete URL courante.
 * @param {number} [targetMs] Horodatage cible de minuit 2027.
 * @return {boolean} True si la carte 3D peut s'ouvrir.
 */
export function isCardOpenTime(nowMs = Date.now(), search = '', targetMs = TARGET_MIDNIGHT_MS) {
  if (nowMs >= targetMs) return true;
  return new URLSearchParams(search).get('admin') === '1';
}

/**
 * @brief Formate un delai en millisecondes au format HH:MM:SS.
 * @param {number} msLeft Duree restante en millisecondes.
 * @return {string} Horloge formatee HH:MM:SS.
 */
export function formatCountdownClock(msLeft) {
  const totalSec = Math.max(0, Math.ceil(msLeft / 1000));
  const hh = String(Math.floor(totalSec / 3600)).padStart(2, '0');
  const mm = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
  const ss = String(totalSec % 60).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

function mountPersonalControls(slug, unlockModal, initialPayload) {
  const hudBottom = document.querySelector('.hud-bottom');
  const wishBtn = document.getElementById('make-wish-btn');
  if (!hudBottom || !wishBtn) return;

  const isAdmin = new URLSearchParams(window.location.search).get('admin') === '1';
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
  actionBtn.className = 'brass-btn brass-btn--primary personal-lock-btn personal-brass-btn';
  const actionLabel = document.createElement('span');
  actionLabel.textContent = 'Ouvrir ma carte privée';
  actionBtn.appendChild(actionLabel);
  enhanceBrassButton(actionBtn, 'lock');
  stack.appendChild(actionBtn);

  const lockedCardBtn = document.createElement('button');
  lockedCardBtn.type = 'button';
  lockedCardBtn.disabled = true;
  lockedCardBtn.setAttribute('aria-disabled', 'true');
  lockedCardBtn.className = 'brass-btn personal-lock-btn personal-brass-btn personal-brass-btn--locked';
  lockedCardBtn.title = 'Ta carte 3D s’ouvrira automatiquement à minuit';
  const lockedLabel = document.createElement('span');
  lockedLabel.textContent = 'Carte 3D dès minuit';
  lockedCardBtn.appendChild(lockedLabel);
  enhanceBrassButton(lockedCardBtn, 'lock');
  lockedCardBtn.hidden = true;
  stack.appendChild(lockedCardBtn);

  const cardLink = document.createElement('a');
  cardLink.className = 'brass-btn brass-btn--primary personal-lock-btn personal-brass-btn';
  cardLink.href = `./carte?p=${encodeURIComponent(slug)}${isAdmin ? '&admin=1' : ''}`;
  const cardLabel = document.createElement('span');
  cardLabel.textContent = 'Ouvrir ma carte 3D →';
  cardLink.appendChild(cardLabel);
  enhanceBrassButton(cardLink, 'card');
  cardLink.hidden = true;
  stack.appendChild(cardLink);

  let gateTimer = null;
  const syncMidnightGate = () => {
    if (isCardOpenTime(Date.now(), window.location.search)) {
      if (gateTimer !== null) {
        window.clearInterval(gateTimer);
        gateTimer = null;
      }
      lockedCardBtn.hidden = true;
      cardLink.hidden = false;
      cardLink.classList.add('is-revealing');
      return;
    }
    const clock = formatCountdownClock(TARGET_MIDNIGHT_MS - Date.now());
    lockedLabel.textContent = `Carte 3D dès minuit · ${clock}`;
    lockedCardBtn.hidden = false;
    cardLink.hidden = true;
  };

  const activateUnlocked = (payload) => {
    applyPersonalAura(payload);
    welcomePill.textContent = `Pour ${payload.recipient || 'toi'} · 2027`;
    welcomePill.hidden = false;
    actionBtn.hidden = true;
    syncMidnightGate();
    if (cardLink.hidden && gateTimer === null) {
      gateTimer = window.setInterval(syncMidnightGate, 1000);
    }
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
      // Nettoie la cle de la barre d'adresse en conservant ?admin=1 si present.
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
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

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  initPersonalSlug();
}
