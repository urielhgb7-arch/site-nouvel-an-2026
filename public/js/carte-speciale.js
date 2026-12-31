/**
 * @file carte-speciale.js
 * @brief Page speciale dediee par Pierre / destinataire (carte.html?pierre=espace|esprit|realite|pouvoir|temps|ame) :
 *        parcours Wrapped en 2 chapitres + revelation de la Carte Collector Shadowbox 3D + fond etoile teinte.
 */

import {
  SPECIAL_CARDS_2027,
  buildShadowboxCardElement,
  downloadCardAsPng,
} from './special-cards-data.js';
import {
  computeSlugFileId,
  computeWrappedTheme,
  decryptCardPayload,
  decryptCardWithPasscode,
  normalizeSlug,
  parseFragmentLink,
} from './crypto.mjs';
import {
  TARGET_MIDNIGHT_MS,
  enhanceBrassButton,
  formatCountdownClock,
  isCardOpenTime,
  readUnlockedSession,
  saveUnlockedSession,
} from './personal-slug.js';
import {
  CARD_THEMES_2027,
  buildVipShadowboxCard,
  downloadVipCardAsPng,
  mountWrappedStepper,
} from './card-themes-2027.js';

/**
 * @brief Anime un fond atmospherique unique selon le style de chaque carte personnelle.
 * @param {HTMLCanvasElement|null} cvs Canvas d'arriere-plan.
 * @param {string} hex Couleur principale de la Pierre.
 * @param {string} [styleId] Identifiant neutre du style pour personnaliser l'effet.
 */
function startAmbientCanvas(cvs, hex, styleId = 'default') {
  if (!cvs || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const ctx = cvs.getContext('2d');
  if (!ctx) return;
  let w = window.innerWidth;
  let h = window.innerHeight;
  const resize = () => {
    w = window.innerWidth;
    h = window.innerHeight;
    cvs.width = w;
    cvs.height = h;
  };
  resize();
  window.addEventListener('resize', resize);

  const count = styleId === 'multivers-doux' ? 84 : 58;
  const dots = Array.from({ length: count }, (_, idx) => ({
    x: Math.random() * w,
    y: Math.random() * h,
    r: styleId === 'multivers-doux' ? 0.6 + Math.random() * 1.8 : 0.9 + Math.random() * 2.2,
    vx: styleId === 'bleu-wave' ? -0.9 - Math.random() * 1.1 : (Math.random() - 0.5) * 0.45,
    vy: styleId === 'unedy-emeraude' ? 0.65 + Math.random() * 0.9 : -0.35 - Math.random() * 0.6,
    ph: Math.random() * Math.PI * 2,
    alt: idx % 2 === 0,
  }));

  const drawDot = (d, ts) => {
    const pulse = 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(ts * 0.0022 + d.ph));
    ctx.globalAlpha = pulse;
    if (styleId === 'rouge-bleu') {
      ctx.fillStyle = d.alt ? '#FF4769' : '#4C8BFF';
    } else if (styleId === 'rose-violet-vip') {
      ctx.fillStyle = d.alt ? '#F472B6' : '#C084FC';
    } else if (styleId === 'bleu-cyber') {
      ctx.fillStyle = d.alt ? '#38BDF8' : '#1D4ED8';
    } else {
      ctx.fillStyle = hex;
    }

    if (styleId === 'bleu-wave') {
      ctx.fillRect(d.x, d.y, d.r * 5.2, 1.4);
      return;
    }
    if (styleId === 'unedy-emeraude') {
      ctx.fillRect(d.x, d.y, 1.8, d.r * 6.5);
      return;
    }
    if (styleId === 'bleu-cyber') {
      ctx.fillRect(d.x, d.y, d.r * 2.4, d.r * 2.4);
      return;
    }
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  };

  const loop = (ts) => {
    ctx.clearRect(0, 0, w, h);
    for (const d of dots) {
      d.x += d.vx;
      d.y += d.vy;
      if (d.y < -16) { d.y = h + 12; d.x = Math.random() * w; }
      if (d.y > h + 16) { d.y = -12; d.x = Math.random() * w; }
      if (d.x < -20) d.x = w + 12;
      if (d.x > w + 20) d.x = -12;
      drawDot(d, ts);
    }
    window.requestAnimationFrame(loop);
  };
  window.requestAnimationFrame(loop);
}

function showPrivateError(chapterPanel, chapterNum, chapterHeadline, nextBtn, dotsWrap) {
  if (dotsWrap) dotsWrap.hidden = true;
  if (chapterNum) chapterNum.textContent = 'CARTE PRIVEE 2027';
  if (chapterHeadline) chapterHeadline.textContent = 'Ce lien privé est invalide ou expiré.';
  if (nextBtn) nextBtn.hidden = true;
  if (chapterPanel) chapterPanel.hidden = false;
}

function showSlugUnlockPrompt(slug, slugId, encBytes) {
  const dotsWrap = document.getElementById('wrapped-dots');
  const numEl = document.getElementById('chapter-num');
  const headEl = document.getElementById('chapter-headline');
  const nextBtn = document.getElementById('chapter-next-btn');
  const panel = document.getElementById('chapter-panel');
  if (dotsWrap) dotsWrap.hidden = true;
  if (nextBtn) nextBtn.hidden = true;
  if (numEl) numEl.textContent = 'ACCÈS PRIVÉ · 2027';
  if (headEl) headEl.textContent = 'Entre ton code secret';
  if (!panel) return;

  const form = document.createElement('form');
  form.className = 'personal-unlock-form';
  const input = document.createElement('input');
  input.type = 'password';
  input.className = 'personal-code-input';
  input.placeholder = 'XXXXX-XXXXX';
  input.autocomplete = 'off';
  input.setAttribute('aria-label', 'Code secret personnel');
  input.required = true;
  const errEl = document.createElement('p');
  errEl.className = 'personal-unlock-error';
  errEl.setAttribute('aria-live', 'polite');
  const submitBtn = document.createElement('button');
  submitBtn.type = 'submit';
  submitBtn.className = 'da-btn brass-btn brass-btn--primary';
  const submitLabel = document.createElement('span');
  submitLabel.textContent = 'Ouvrir ma carte →';
  submitBtn.appendChild(submitLabel);
  enhanceBrassButton(submitBtn, 'lock');
  form.append(input, errEl, submitBtn);
  panel.appendChild(form);
  panel.hidden = false;

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    errEl.textContent = '';
    submitBtn.disabled = true;
    try {
      const payload = await decryptCardWithPasscode(encBytes, slugId, input.value);
      saveUnlockedSession(slug, payload);
      window.location.reload();
    } catch {
      errEl.textContent = 'Code incorrect. Vérifie les caractères reçus.';
      input.focus();
    } finally {
      submitBtn.disabled = false;
    }
  });
}

async function resolveCardState() {
  const hash = window.location.hash || '';
  const params = new URLSearchParams(window.location.search);
  const slugParam = params.get('p');

  if (slugParam) {
    const slug = normalizeSlug(slugParam);
    if (!slug) return { error: true };
    const returnLink = document.getElementById('return-lake-link');
    if (returnLink) returnLink.setAttribute('href', `./${encodeURIComponent(slug)}`);
    const daLink = document.getElementById('da-gallery-link');
    if (daLink) daLink.hidden = true;
    const saved = readUnlockedSession(slug);
    if (saved?.payload) {
      const payload = saved.payload;
      const theme = Object.hasOwn(CARD_THEMES_2027, payload.style)
        ? CARD_THEMES_2027[payload.style]
        : CARD_THEMES_2027['unedy-emeraude'];
      const wrapped = computeWrappedTheme(theme.id);
      return {
        isPrivate: true,
        card: payload,
        theme,
        accent: wrapped.accent,
        qrUrl: saved.qrUrl || `${window.location.origin}/${encodeURIComponent(slug)}`,
      };
    }
    try {
      const slugId = await computeSlugFileId(slug);
      const res = await fetch(`./cards/${encodeURIComponent(slugId)}.enc`, { cache: 'no-store' });
      if (!res.ok) return { error: true };
      const encBytes = new Uint8Array(await res.arrayBuffer());
      return { needsUnlock: true, slug, slugId, encBytes };
    } catch {
      return { error: true };
    }
  }

  if (hash.startsWith('#c=')) {
    const parsed = parseFragmentLink(hash);
    if (!parsed) return { error: true };
    const returnLink = document.getElementById('return-lake-link');
    if (returnLink) returnLink.setAttribute('href', `./index.html${hash}`);
    const daLink = document.getElementById('da-gallery-link');
    if (daLink) daLink.hidden = true;
    try {
      const res = await fetch(`./cards/${encodeURIComponent(parsed.cardId)}.enc`, { cache: 'no-store' });
      if (!res.ok) return { error: true };
      const buf = await res.arrayBuffer();
      const payload = await decryptCardPayload(buf, parsed.cardId, parsed.keyBytes);
      const theme = Object.hasOwn(CARD_THEMES_2027, payload.style)
        ? CARD_THEMES_2027[payload.style]
        : CARD_THEMES_2027['unedy-emeraude'];
      const wrapped = computeWrappedTheme(theme.id);
      return { isPrivate: true, card: payload, theme, accent: wrapped.accent };
    } catch {
      // Echec de lecture ou dechiffrement : message neutre sans fuite technique.
      return { error: true };
    }
  }
  const hashSlug = hash.replace(/^#/, '').trim().toLowerCase();
  const slug = (params.get('pierre') || hashSlug || 'espace').toLowerCase();
  const card = SPECIAL_CARDS_2027.find((c) => c.slug === slug) || SPECIAL_CARDS_2027[0];
  return { isPrivate: false, card, theme: null, accent: card.gemHex };
}

function showMidnightSeal(card, accent, theme) {
  const dotsWrap = document.getElementById('wrapped-dots');
  const numEl = document.getElementById('chapter-num');
  const headEl = document.getElementById('chapter-headline');
  const nextBtn = document.getElementById('chapter-next-btn');
  const panel = document.getElementById('chapter-panel');
  const holder = document.getElementById('card-holder');
  const dlBtn = document.getElementById('download-card-btn');
  if (accent) document.documentElement.style.setProperty('--stone-accent', accent);
  if (theme) document.body.setAttribute('data-scene', theme.isLight ? 'day' : 'night');
  if (dotsWrap) dotsWrap.hidden = true;
  if (nextBtn) nextBtn.hidden = true;
  if (holder) holder.hidden = true;
  if (dlBtn) dlBtn.hidden = true;
  if (numEl) numEl.textContent = `SCELLÉE JUSQU’À MINUIT · ${card?.recipient || '2027'}`;
  if (headEl) headEl.textContent = 'Ta carte 3D s’ouvrira à minuit pile';
  if (!panel) return;

  const clockEl = document.createElement('p');
  clockEl.className = 'midnight-seal-clock';
  clockEl.setAttribute('aria-live', 'off');
  const subEl = document.createElement('p');
  subEl.className = 'midnight-seal-sub';
  subEl.textContent = 'Profite des feux d’artifice sur le lac : la carte se déverrouillera automatiquement dès 00:00.';
  panel.append(clockEl, subEl);
  panel.hidden = false;

  const tick = () => {
    const left = TARGET_MIDNIGHT_MS - Date.now();
    if (left <= 0) {
      window.location.reload();
      return;
    }
    clockEl.textContent = formatCountdownClock(left);
  };
  tick();
  window.setInterval(tick, 1000);
}

async function initSpecialPage() {
  const state = await resolveCardState();
  document.querySelectorAll('[data-brass]').forEach((btn) => enhanceBrassButton(btn));
  if (state.needsUnlock) {
    if (!isCardOpenTime(Date.now(), window.location.search)) {
      document.title = 'Scellée jusqu’à minuit · VOUH 2027';
      showMidnightSeal(null, null, null);
      startAmbientCanvas(document.getElementById('special-bg-canvas'), '#d8b56c', 'default');
      return;
    }
    showSlugUnlockPrompt(state.slug, state.slugId, state.encBytes);
    return;
  }
  if (state.error) {
    showPrivateError(
      document.getElementById('chapter-panel'),
      document.getElementById('chapter-num'),
      document.getElementById('chapter-headline'),
      document.getElementById('chapter-next-btn'),
      document.getElementById('wrapped-dots'),
    );
    return;
  }

  const { isPrivate, card, theme, accent, qrUrl } = state;
  if (isPrivate && !isCardOpenTime(Date.now(), window.location.search)) {
    document.title = 'Scellée jusqu’à minuit · VOUH 2027';
    showMidnightSeal(card, accent, theme);
    startAmbientCanvas(document.getElementById('special-bg-canvas'), accent, theme?.id || card?.style || 'default');
    return;
  }
  const effectiveQrUrl = qrUrl || window.location.href;
  document.title = isPrivate
    ? `${card.title || 'Carte Privée 2027'} · VOUH`
    : `${card.stoneLabel} · ${card.title}`;
  if (theme) {
    document.body.setAttribute('data-scene', theme.isLight ? 'day' : 'night');
  }

  const cardEl = isPrivate
    ? buildVipShadowboxCard(card, theme, { qrUrl: effectiveQrUrl })
    : buildShadowboxCardElement(card, { showPageLink: false });

  const dlBtn = document.getElementById('download-card-btn');
  if (dlBtn) {
    dlBtn.addEventListener('click', () => {
      if (isPrivate) {
        downloadVipCardAsPng(card, theme, effectiveQrUrl);
      } else {
        downloadCardAsPng(card);
      }
    });
  }

  document.querySelectorAll('[data-brass]').forEach((btn) => enhanceBrassButton(btn));
  mountWrappedStepper({
    card,
    accent,
    cardEl,
    onStepChange: (stepIdx) => {
      if (dlBtn) dlBtn.hidden = stepIdx !== 2;
    },
  });
  startAmbientCanvas(document.getElementById('special-bg-canvas'), accent, theme?.id || card?.style || 'default');
}

initSpecialPage();
window.addEventListener('hashchange', () => window.location.reload());
