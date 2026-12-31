/**
 * @file carte-speciale.js
 * @brief Page speciale dediee par Pierre / destinataire (carte.html?pierre=espace|esprit|realite|pouvoir|temps|ame) :
 *        parcours Wrapped en 2 chapitres + revelation de la Carte Collector Shadowbox 3D + fond etoile teinte.
 */

import { SPECIAL_CARDS_2027, buildShadowboxCardElement } from './special-cards-data.js';

/**
 * @brief Anime de fines braises et etoiles aux couleurs de la Pierre choisie.
 * @param {HTMLCanvasElement|null} cvs Canvas d'arriere-plan.
 * @param {string} hex Couleur de la Pierre.
 */
function startAmbientCanvas(cvs, hex) {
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

  const dots = Array.from({ length: 56 }, () => ({
    x: Math.random() * w,
    y: Math.random() * h,
    r: 0.8 + Math.random() * 2.0,
    vy: -0.25 - Math.random() * 0.45,
    ph: Math.random() * Math.PI * 2,
  }));

  const loop = (ts) => {
    ctx.clearRect(0, 0, w, h);
    for (const d of dots) {
      d.y += d.vy;
      if (d.y < -6) {
        d.y = h + 6;
        d.x = Math.random() * w;
      }
      ctx.globalAlpha = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(ts * 0.002 + d.ph));
      ctx.fillStyle = hex;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    window.requestAnimationFrame(loop);
  };
  window.requestAnimationFrame(loop);
}

function initSpecialPage() {
  const params = new URLSearchParams(window.location.search);
  const hashSlug = window.location.hash.replace(/^#/, '').trim().toLowerCase();
  const slug = (params.get('pierre') || hashSlug || 'espace').toLowerCase();
  const card = SPECIAL_CARDS_2027.find((c) => c.slug === slug) || SPECIAL_CARDS_2027[0];

  document.title = `${card.stoneLabel} · ${card.title}`;
  document.documentElement.style.setProperty('--stone-accent', card.gemHex);

  const dotsWrap = document.getElementById('wrapped-dots');
  const chapterPanel = document.getElementById('chapter-panel');
  const chapterNum = document.getElementById('chapter-num');
  const chapterHeadline = document.getElementById('chapter-headline');
  const nextBtn = document.getElementById('chapter-next-btn');
  const cardHolder = document.getElementById('card-holder');

  cardHolder?.appendChild(buildShadowboxCardElement(card, { showPageLink: false }));

  let stepIdx = 0; // 0, 1 = chapitres ; 2 = carte finale
  const stepButtons = [];

  const renderStep = (idx) => {
    stepIdx = Math.max(0, Math.min(2, idx));
    stepButtons.forEach((b, i) => b.classList.toggle('is-active', i === stepIdx));
    if (stepIdx < 2) {
      const ch = card.chapters[stepIdx];
      chapterNum.textContent = `Chapitre ${ch.step} · ${ch.label}`;
      chapterHeadline.textContent = ch.headline;
      nextBtn.textContent = stepIdx === 1 ? 'Révéler la carte 3D →' : 'Continuer →';
      chapterPanel.hidden = false;
      cardHolder.hidden = true;
    } else {
      chapterPanel.hidden = true;
      cardHolder.hidden = false;
    }
  };

  ['01 · Souvenir', '02 · Passage', '03 · La Carte'].forEach((lbl, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'wrapped-step-btn';
    const track = document.createElement('span');
    track.className = 'wrapped-track';
    const txt = document.createElement('span');
    txt.textContent = lbl;
    btn.append(track, txt);
    btn.addEventListener('click', () => renderStep(idx));
    dotsWrap?.appendChild(btn);
    stepButtons.push(btn);
  });

  nextBtn?.addEventListener('click', () => renderStep(stepIdx + 1));
  renderStep(0);
  startAmbientCanvas(document.getElementById('special-bg-canvas'), card.gemHex);
}

initSpecialPage();
