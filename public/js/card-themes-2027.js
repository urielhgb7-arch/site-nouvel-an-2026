/**
 * @file card-themes-2027.js
 * @brief Catalogue des 9 themes neutres Collector Shadowbox 3D (1 seule Pierre dediee par carte),
 *        QR code scannable integre (qrcode.mjs MIT), patches CODM/Cyber/Unedy, nuee de papillons
 *        et export PNG haute definition 1080x1440.
 */

import { computeWrappedTheme } from './crypto.mjs';
import { qrcode } from './vendor/qrcode.mjs';

function makeTheme(spec) {
  const palette = computeWrappedTheme(spec.id);
  return Object.freeze({
    ...spec,
    bg: palette.bg,
    surface: palette.surface,
    text: palette.text,
    accent: palette.accent,
    stickers: Object.freeze([...spec.stickers]),
    tags: Object.freeze([...(spec.tags || [])]),
    swarm: Object.freeze([...(spec.swarm || [])]),
  });
}

/**
 * @brief Registre des 9 themes VIP neutres indexes par identifiant de style.
 */
export const CARD_THEMES_2027 = Object.freeze({
  'violet-papillon': makeTheme({
    id: 'violet-papillon',
    styleName: 'Violet Papillon',
    stoneSlug: 'pouvoir',
    edgeHex: '#8E6BC4',
    kicker: 'PAPILLONS & ROSES · 2027',
    isLight: true,
    tags: [],
    stickers: [
      'assets/vip/bow-lilac.webp',
      'assets/vip/roses.webp',
      'assets/vip/rose.webp',
      'assets/vip/bf-amethyst.webp',
    ],
    swarm: [
      'assets/vip/bf-royal-l.webp',
      'assets/vip/bf-crystal-r.webp',
      'assets/vip/bf-hearts-l.webp',
      'assets/vip/bf-amethyst-r.webp',
      'assets/vip/bf-crystal-l.webp',
      'assets/vip/bf-royal-r.webp',
    ],
    frameClass: 'vip-theme-violet-papillon vip-card-light',
  }),
  'love-clair': makeTheme({
    id: 'love-clair',
    styleName: 'Aurore Tendre',
    stoneSlug: 'ame',
    edgeHex: '#E2BFB9',
    kicker: 'COEUR & LUMIERE · 2027',
    isLight: true,
    tags: [],
    stickers: [
      'assets/vip/heart-balloon.webp',
      'assets/vip/sun-morning.webp',
      'assets/vip/bow-pink.webp',
      'assets/vip/wildflowers.webp',
    ],
    frameClass: 'vip-theme-love-clair vip-card-light',
  }),
  'rouge-bleu': makeTheme({
    id: 'rouge-bleu',
    styleName: 'Rubis & Saphir',
    stoneSlug: 'realite',
    edgeHex: '#4A0E22',
    kicker: 'ECLAT DUAL · 2027',
    isLight: false,
    tags: [],
    stickers: [
      'assets/vip/bow-crimson.webp',
      'assets/vip/bow-sky.webp',
      'assets/vip/bf-sapphire-l.webp',
      'assets/vip/bf-sapphire-r.webp',
      'assets/vip/roses.webp',
    ],
    frameClass: 'vip-theme-rouge-bleu',
  }),
  'rose-violet-vip': makeTheme({
    id: 'rose-violet-vip',
    styleName: 'Velours Amethyste VIP',
    stoneSlug: 'pouvoir',
    edgeHex: '#5C1B4E',
    kicker: 'EDITION ROYALE · 2027',
    isLight: false,
    tags: [],
    stickers: [
      'assets/vip/bow-amethyst.webp',
      'assets/vip/bow-pink.webp',
      'assets/vip/bf-pink.webp',
      'assets/vip/crown-cushion.webp',
      'assets/vip/gift-lavender.webp',
      'assets/vip/kitten-lavender.webp',
    ],
    frameClass: 'vip-theme-rose-violet-vip',
  }),
  'unedy-emeraude': makeTheme({
    id: 'unedy-emeraude',
    styleName: 'Emeraude Boreale',
    stoneSlug: 'temps',
    edgeHex: '#083529',
    kicker: 'UNEDY · CAP 2027',
    isLight: false,
    hasVouhSeal: true,
    tags: [],
    stickers: [
      'assets/vip/sticker-rocket-emerald.webp',
      'assets/vip/sticker-pine-emerald.webp',
      'assets/vip/compass-gold.webp',
    ],
    frameClass: 'vip-theme-unedy-emeraude vip-unedy-seal',
  }),
  'multivers-doux': makeTheme({
    id: 'multivers-doux',
    styleName: 'Multivers Astral',
    stoneSlug: 'espace',
    edgeHex: '#3B2870',
    kicker: 'MULTIVERS · 2027',
    isLight: false,
    tags: [],
    stickers: [
      'assets/vip/heart-galaxy.webp',
      'assets/vip/bf-watercolor.webp',
      'assets/vip/bf-pastel-l.webp',
      'assets/vip/bf-pastel-r.webp',
      'assets/vip/wildflowers.webp',
    ],
    frameClass: 'vip-theme-multivers-doux',
  }),
  'bleu-wave': makeTheme({
    id: 'bleu-wave',
    styleName: 'Saphir Astral',
    stoneSlug: 'espace',
    edgeHex: '#0A2654',
    kicker: 'HORIZON BLEU · 2027',
    isLight: false,
    illustration: 'assets/vip/bg-wave-blue.webp',
    tags: [],
    stickers: [
      'assets/vip/sticker-fps-scope.webp',
      'assets/vip/sticker-katana-crest.webp',
      'assets/vip/sticker-controller.webp',
      'assets/vip/sticker-trophy-blue.webp',
    ],
    frameClass: 'vip-theme-bleu-wave',
  }),
  'bleu-ete': makeTheme({
    id: 'bleu-ete',
    styleName: 'Azur d Ete',
    stoneSlug: 'esprit',
    edgeHex: '#083058',
    kicker: 'BRISE D AZUR · 2027',
    isLight: false,
    illustration: 'assets/vip/bg-summer-blue.webp',
    tags: [],
    stickers: [
      'assets/vip/sticker-shades-wave.webp',
      'assets/vip/sticker-fps-scope.webp',
      'assets/vip/sticker-controller.webp',
      'assets/vip/compass-gold.webp',
    ],
    frameClass: 'vip-theme-bleu-ete',
  }),
  'bleu-cyber': makeTheme({
    id: 'bleu-cyber',
    styleName: 'Cyber Saphir',
    stoneSlug: 'esprit',
    edgeHex: '#0D2B59',
    kicker: 'SYSTEM · CAP 2027',
    isLight: false,
    illustration: 'assets/vip/bg-cyber-blue.webp',
    tags: [],
    stickers: [
      'assets/vip/sticker-cyber-laptop.webp',
      'assets/vip/sticker-cpu-chip.webp',
      'assets/vip/sticker-trophy-blue.webp',
      'assets/vip/compass-gold.webp',
    ],
    frameClass: 'vip-theme-bleu-cyber vip-cyber-frame',
  }),
});

function resolveTheme(card, theme) {
  if (theme && typeof theme === 'object' && theme.stoneSlug) return theme;
  if (typeof theme === 'string' && Object.hasOwn(CARD_THEMES_2027, theme)) return CARD_THEMES_2027[theme];
  const cardStyle = card && typeof card.style === 'string' ? card.style : '';
  return Object.hasOwn(CARD_THEMES_2027, cardStyle) ? CARD_THEMES_2027[cardStyle] : CARD_THEMES_2027['unedy-emeraude'];
}

/**
 * @brief Dessine un code QR haute lisibilite sur un canvas 2D via qrcode.mjs (MIT).
 * @param {HTMLCanvasElement|null} canvas Canvas cible.
 * @param {string} targetUrl URL complete vers la carte (#c=<id>.<cle>).
 * @param {string} fgHex Couleur des modules sombres.
 * @return {void}
 */
export function drawCardQrCode(canvas, targetUrl, fgHex = '#0D1321') {
  if (!canvas || !targetUrl) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const qr = qrcode(0, 'M');
  qr.addData(targetUrl);
  qr.make();
  const count = qr.getModuleCount();
  const size = Math.min(canvas.width, canvas.height);
  const margin = Math.round(size * 0.08);
  const cell = (size - margin * 2) / count;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = fgHex;
  for (let r = 0; r < count; r += 1) {
    for (let c = 0; c < count; c += 1) {
      if (qr.isDark(r, c)) {
        ctx.fillRect(
          Math.floor(margin + c * cell),
          Math.floor(margin + r * cell),
          Math.ceil(cell),
          Math.ceil(cell),
        );
      }
    }
  }
}

function createStickerImg(src, className) {
  const img = document.createElement('img');
  const patchCls = src.endsWith('.svg') ? ' vip-patch-badge' : '';
  img.className = `sb-sticker ${className}${patchCls}`;
  img.src = `./${src}`;
  img.alt = '';
  img.setAttribute('aria-hidden', 'true');
  img.loading = 'lazy';
  return img;
}

function appendVipStickers(tilt, stickers, swarm) {
  const cornerSlots = ['vip-pos-tr', 'vip-pos-tl', 'vip-pos-bl', 'vip-pos-mr'];
  let slotIdx = 0;
  for (let i = 0; i < stickers.length; i += 1) {
    const src = stickers[i];
    const nextSrc = stickers[i + 1] || '';
    if (src.includes('-l.webp') && nextSrc.includes('-r.webp')) {
      const pair = document.createElement('div');
      pair.className = 'vip-bf-pair';
      pair.setAttribute('aria-hidden', 'true');
      pair.append(createStickerImg(src, 'vip-bf-left'), createStickerImg(nextSrc, 'vip-bf-right'));
      tilt.appendChild(pair);
      i += 1;
      continue;
    }
    if (slotIdx < cornerSlots.length) {
      tilt.appendChild(createStickerImg(src, `vip-sticker-corner ${cornerSlots[slotIdx]}`));
      slotIdx += 1;
    }
  }

  if (Array.isArray(swarm) && swarm.length > 0) {
    const layer = document.createElement('div');
    layer.className = 'vip-swarm-layer';
    layer.setAttribute('aria-hidden', 'true');
    swarm.forEach((src, idx) => {
      layer.appendChild(createStickerImg(src, `vip-swarm-item vip-sw-${idx + 1}`));
    });
    tilt.appendChild(layer);
  }
}

function appendParagraphs(container, rawText) {
  const blocks = String(rawText || '').split(/\r?\n/);
  for (const line of blocks) {
    const p = document.createElement('p');
    p.className = line.trim() ? 'vip-msg-line' : 'vip-msg-gap';
    p.textContent = line;
    container.appendChild(p);
  }
}

function bindCardTilt(stage, tilt) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  stage.addEventListener('pointermove', (ev) => {
    const rect = stage.getBoundingClientRect();
    const nx = ((ev.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ny = ((ev.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
    tilt.style.setProperty('--rx', `${(-ny * 8).toFixed(2)}deg`);
    tilt.style.setProperty('--ry', `${(nx * 10).toFixed(2)}deg`);
    tilt.style.setProperty('--px', nx.toFixed(2));
    tilt.style.setProperty('--py', ny.toFixed(2));
    stage.classList.add('is-tilting');
  });
  stage.addEventListener('pointerleave', () => {
    tilt.style.setProperty('--rx', '0deg');
    tilt.style.setProperty('--ry', '0deg');
    stage.classList.remove('is-tilting');
  });
}

function buildCardContent(card, resolved, qrUrl) {
  const content = document.createElement('div');
  content.className = 'sb-content';

  const kicker = document.createElement('p');
  kicker.className = 'sb-kicker';
  kicker.textContent = card?.kicker || resolved.kicker;

  const recipient = document.createElement('p');
  recipient.className = 'sb-recipient';
  recipient.textContent = card?.recipient || 'Pour toi';

  const title = document.createElement('h3');
  title.className = 'sb-title';
  title.textContent = card?.title || 'Bonne annee 2027';

  const body = document.createElement('div');
  body.className = 'sb-body';
  appendParagraphs(body, card?.message || card?.body || '');

  const footer = document.createElement('div');
  footer.className = 'sb-footer vip-card-footer-qr';

  const sigStack = document.createElement('div');
  sigStack.className = 'vip-sig-stack';
  const sig = document.createElement('span');
  sig.className = 'sb-sig';
  sig.textContent = card?.signature || 'VOUH · 2027';
  const seal = document.createElement('span');
  seal.className = 'vip-vouh-seal-badge';
  seal.textContent = 'VOUH S1';
  sigStack.append(sig, seal);

  const qrBlock = document.createElement('figure');
  qrBlock.className = 'vip-qr-block';
  const qrCanvas = document.createElement('canvas');
  qrCanvas.className = 'vip-qr-canvas';
  qrCanvas.width = 240;
  qrCanvas.height = 240;
  qrCanvas.setAttribute('aria-label', 'Code QR pour ouvrir directement cette carte');
  drawCardQrCode(qrCanvas, qrUrl || window.location.href, '#0C1222');
  const qrHint = document.createElement('figcaption');
  qrHint.className = 'vip-qr-hint';
  qrHint.textContent = 'Scan -> carte';
  qrBlock.append(qrCanvas, qrHint);

  footer.append(sigStack, qrBlock);
  content.append(kicker, recipient, title, body, footer);
  return content;
}

/**
 * @brief Construit la carte Collector Shadowbox 3D personnalisee a 1 seule Pierre dediee + QR code.
 * @param {object} card Charge utile dechiffree de la carte.
 * @param {object|string} theme Theme issu de CARD_THEMES_2027 ou identifiant neutre.
 * @param {{qrUrl?: string}} opts Options facultatives (URL directe pour le QR code).
 * @return {HTMLElement} Conteneur DOM 3D pret a inserer.
 */
export function buildVipShadowboxCard(card, theme, opts = {}) {
  const resolved = resolveTheme(card, theme);
  const stage = document.createElement('div');
  stage.className = `sb-stage vip-stage ${resolved.frameClass}`;

  const tilt = document.createElement('article');
  tilt.className = 'sb-card vip-card';

  const edge = document.createElement('div');
  edge.className = 'sb-edge';
  edge.setAttribute('aria-hidden', 'true');

  const surface = document.createElement('div');
  surface.className = 'sb-surface';
  if (resolved.illustration) {
    const backdrop = document.createElement('img');
    backdrop.className = 'vip-surface-backdrop';
    backdrop.src = `./${resolved.illustration}`;
    backdrop.alt = '';
    backdrop.setAttribute('aria-hidden', 'true');
    const scrim = document.createElement('div');
    scrim.className = 'vip-backdrop-scrim';
    scrim.setAttribute('aria-hidden', 'true');
    surface.append(backdrop, scrim);
  }
  const frame = document.createElement('div');
  frame.className = 'sb-inner-frame';
  surface.appendChild(frame);

  const floatGem = document.createElement('div');
  floatGem.className = 'sb-float-gem';
  const stoneImg = document.createElement('img');
  stoneImg.className = 'sb-real-stone-img';
  stoneImg.src = `./assets/stones/stone-${resolved.stoneSlug}.png`;
  stoneImg.alt = `Pierre ${resolved.stoneSlug}`;
  stoneImg.loading = 'lazy';
  floatGem.appendChild(stoneImg);

  const content = buildCardContent(card, resolved, opts.qrUrl);
  tilt.append(edge, surface);
  appendVipStickers(tilt, resolved.stickers, resolved.swarm);
  tilt.append(floatGem, content);
  stage.appendChild(tilt);
  bindCardTilt(stage, tilt);
  return stage;
}

function loadImg(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawCoverImage(ctx, img, w, h) {
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, (w - dw) * 0.5, (h - dh) * 0.5, dw, dh);
}

function wrapTextParagraphs(ctx, rawText, maxWidth) {
  const paragraphs = String(rawText || '').split(/\r?\n/);
  const out = [];
  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      out.push('');
      continue;
    }
    let line = '';
    for (const word of words) {
      const probe = line ? `${line} ${word}` : word;
      if (ctx.measureText(probe).width > maxWidth && line) {
        out.push(line);
        line = word;
      } else {
        line = probe;
      }
    }
    if (line) out.push(line);
  }
  return out;
}

function drawCanvasBackground(ctx, resolved, illImg, w, h) {
  const grad = ctx.createLinearGradient(0, 0, w * 0.35, h);
  grad.addColorStop(0, resolved.bg);
  grad.addColorStop(0.6, resolved.surface);
  grad.addColorStop(1, resolved.bg);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  if (illImg) {
    ctx.save();
    ctx.globalAlpha = 0.44;
    drawCoverImage(ctx, illImg, w, h);
    ctx.restore();
    const scrim = ctx.createLinearGradient(0, 0, 0, h);
    scrim.addColorStop(0, 'rgba(5, 11, 24, 0.45)');
    scrim.addColorStop(0.5, 'rgba(5, 11, 24, 0.62)');
    scrim.addColorStop(1, 'rgba(5, 11, 24, 0.78)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, w, h);
  }

  ctx.strokeStyle = resolved.text;
  ctx.globalAlpha = 0.24;
  ctx.lineWidth = 3;
  ctx.strokeRect(46, 46, w - 92, h - 92);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(62, 62, w - 124, h - 124);
  ctx.globalAlpha = 1;
}

function drawCanvasVisuals(ctx, resolved, stoneImg, cornerImgs, w, h) {
  const positions = [
    [w - 150, 145, 0.14],
    [150, 145, -0.14],
    [145, h - 155, 0.10],
    [w - 285, 210, -0.12],
  ];
  cornerImgs.forEach((img, idx) => {
    if (!img || idx >= positions.length) return;
    const [cx, cy, rot] = positions[idx];
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.globalAlpha = 0.92;
    ctx.drawImage(img, -74, -74, 148, 148);
    ctx.restore();
  });

  const glow = ctx.createRadialGradient(w * 0.5, 220, 14, w * 0.5, 220, 160);
  glow.addColorStop(0, `${resolved.accent}66`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(w * 0.5, 220, 160, 0, Math.PI * 2);
  ctx.fill();

  if (stoneImg) {
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 16;
    ctx.drawImage(stoneImg, w * 0.5 - 120, 98, 240, 240);
    ctx.restore();
  }
}

function drawCanvasTextAndQr(ctx, card, resolved, w, h, qrUrl) {
  ctx.textAlign = 'center';
  ctx.fillStyle = resolved.text;
  ctx.globalAlpha = 0.78;
  ctx.font = '600 22px "DM Sans", sans-serif';
  ctx.fillText(card?.kicker || resolved.kicker, w * 0.5, 405);

  ctx.globalAlpha = 1;
  ctx.fillStyle = resolved.accent;
  ctx.font = '600 30px "DM Sans", sans-serif';
  ctx.fillText(card?.recipient || 'Pour toi', w * 0.5, 456);

  ctx.fillStyle = resolved.text;
  ctx.font = '600 72px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(card?.title || 'Bonne annee 2027', w * 0.5, 548);

  ctx.font = '400 30px "DM Sans", sans-serif';
  const lines = wrapTextParagraphs(ctx, card?.message || card?.body || '', w - 220);
  const step = lines.length > 10 ? 44 : 52;
  ctx.globalAlpha = 0.94;
  lines.slice(0, 12).forEach((ln, idx) => {
    ctx.fillText(ln, w * 0.5, 636 + idx * step);
  });

  ctx.globalAlpha = 0.24;
  ctx.beginPath();
  ctx.moveTo(120, h - 228);
  ctx.lineTo(w - 120, h - 228);
  ctx.stroke();

  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
  ctx.font = 'italic 40px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(card?.signature || 'VOUH · 2027', 124, h - 144);
  ctx.globalAlpha = 0.72;
  ctx.font = '600 18px "DM Sans", sans-serif';
  ctx.fillText('VOUH S1 · 2027', 124, h - 102);

  if (qrUrl) {
    const qrCvs = document.createElement('canvas');
    qrCvs.width = 160;
    qrCvs.height = 160;
    drawCardQrCode(qrCvs, qrUrl, '#0C1222');
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(w - 270, h - 210, 150, 150);
    ctx.drawImage(qrCvs, w - 264, h - 204, 138, 138);
  }
}

/**
 * @brief Genere et telecharge la carte personnalisee en PNG 1080x1440 avec QR code scannable.
 * @param {object} card Charge utile de la carte.
 * @param {object|string} theme Theme issu de CARD_THEMES_2027 ou identifiant neutre.
 * @param {string} [qrUrl] URL directe cible du QR code.
 * @return {Promise<void>}
 */
export async function downloadVipCardAsPng(card, theme, qrUrl = window.location.href) {
  const resolved = resolveTheme(card, theme);
  const w = 1080;
  const h = 1440;
  const cvs = document.createElement('canvas');
  cvs.width = w;
  cvs.height = h;
  const ctx = cvs.getContext('2d');
  if (!ctx) return;

  const stickerSlice = resolved.stickers.slice(0, 4);
  const [stoneImg, illImg, ...cornerImgs] = await Promise.all([
    loadImg(`./assets/stones/stone-${resolved.stoneSlug}.png`),
    resolved.illustration ? loadImg(`./${resolved.illustration}`) : Promise.resolve(null),
    ...stickerSlice.map((s) => loadImg(`./${s}`)),
  ]);

  drawCanvasBackground(ctx, resolved, illImg, w, h);
  drawCanvasVisuals(ctx, resolved, stoneImg, cornerImgs, w, h);
  drawCanvasTextAndQr(ctx, card, resolved, w, h, qrUrl);

  cvs.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `carte-2027-${resolved.stoneSlug}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }, 'image/png');
}

/**
 * @brief Monte la navigation Wrapped en 2 chapitres + revelation de la carte 3D et bouton Telecharger externe.
 * @param {{card: object, accent: string, cardEl: HTMLElement, onStepChange?: Function}} config Configuration d'affichage.
 * @return {void}
 */
export function mountWrappedStepper({ card, accent, cardEl, onStepChange }) {
  const dotsWrap = document.getElementById('wrapped-dots');
  const panel = document.getElementById('chapter-panel');
  const numEl = document.getElementById('chapter-num');
  const headEl = document.getElementById('chapter-headline');
  const nextBtn = document.getElementById('chapter-next-btn');
  const holder = document.getElementById('card-holder');
  document.documentElement.style.setProperty('--stone-accent', accent);
  holder?.appendChild(cardEl);

  const chapters = Array.isArray(card?.chapters) && card.chapters.length >= 2
    ? card.chapters
    : [
      { step: '01', label: 'Souvenir', headline: 'Une nouvelle année s’ouvre devant toi.' },
      { step: '02', label: 'Passage', headline: 'Voici ta carte personnelle pour 2027.' },
    ];
  let stepIdx = 0;
  const btns = [];
  const render = (idx) => {
    stepIdx = Math.max(0, Math.min(2, idx));
    btns.forEach((b, i) => b.classList.toggle('is-active', i === stepIdx));
    if (stepIdx < 2) {
      const ch = chapters[stepIdx];
      if (numEl) numEl.textContent = `Chapitre ${ch?.step ?? ''} · ${ch?.label ?? ''}`;
      if (headEl) headEl.textContent = ch?.headline ?? '';
      if (nextBtn) {
        const labelText = stepIdx === 1 ? 'Révéler la carte 3D →' : 'Continuer →';
        const labelEl = nextBtn.querySelector('span:not(.brass-rim):not(.brass-ripple)');
        if (labelEl) labelEl.textContent = labelText;
        else nextBtn.textContent = labelText;
      }
      if (panel) panel.hidden = false;
      if (holder) holder.hidden = true;
    } else {
      if (panel) panel.hidden = true;
      if (holder) holder.hidden = false;
    }
    if (typeof onStepChange === 'function') onStepChange(stepIdx);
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
    btn.addEventListener('click', () => render(idx));
    dotsWrap?.appendChild(btn);
    btns.push(btn);
  });
  nextBtn?.addEventListener('click', () => render(stepIdx + 1));
  render(0);
}
