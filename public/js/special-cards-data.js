/**
 * @file special-cards-data.js
 * @brief Registre des 6 Cartes Collector Shadowbox 3D & Pages Speciales de « Minuit 2027 »
 *        (inspirees de l'architecture VIP Shadowbox 3D + Chapitres Wrapped de Minuit a l'Abri).
 */

export const SPECIAL_CARDS_2027 = Object.freeze([
  Object.freeze({
    slug: 'espace',
    cardId: 'card-space',
    stoneLabel: "Pierre de l'Espace",
    styleName: 'Saphir Astral',
    theme: 'sapphire',
    gemHex: '#2A9BFF',
    edgeHex: '#0C254A',
    recipient: 'Le Cercle Proche',
    kicker: 'POUR TOI · CAP 2027',
    title: 'Sans Frontières',
    body: "Que chaque horizon s'ouvre devant toi cette année. Voyages, audace, projets vastes et liberté totale là où personne ne t'attend.",
    signature: 'Sous les étoiles du lac',
    chapters: [
      { step: '01', label: 'Ce que 2026 a tracé', headline: 'On a traversé les tempêtes sans jamais perdre le nord.' },
      { step: '02', label: "L'ouverture de minuit", headline: "Devant le lac immobile, un nouvel espace s'allume pour toi." },
    ],
  }),
  Object.freeze({
    slug: 'esprit',
    cardId: 'card-mind',
    stoneLabel: "Pierre de l'Esprit",
    styleName: 'Atelier Or & Coton',
    theme: 'atelier',
    gemHex: '#E5A91A',
    edgeHex: '#D8CEBE',
    recipient: 'Les Stratèges',
    kicker: 'ATELIER · VISION',
    title: 'Clarté & Prospérité',
    body: "Les bonnes décisions au bon instant, l'esprit léger, la paix intérieure et de vraies victoires concrètes tout au long de l'année.",
    signature: 'Avec toute ma confiance',
    chapters: [
      { step: '01', label: "L'essentiel gardé", headline: 'Au milieu du bruit, tu as toujours su garder la tête froide.' },
      { step: '02', label: "L'étincelle claire", headline: "Que cette nouvelle année t'apporte justesse, calme et abondance." },
    ],
  }),
  Object.freeze({
    slug: 'realite',
    cardId: 'card-reality',
    stoneLabel: 'Pierre de la Réalité',
    styleName: 'Velours Cramoisi',
    theme: 'velvet',
    gemHex: '#FF3355',
    edgeHex: '#460814',
    recipient: 'Les Créatifs & Rêveurs',
    kicker: 'NOCTURNE · CRÉATION',
    title: 'Du Rêve au Concret',
    body: "Tout ce qui n'était encore qu'une esquisse prend forme. Crée sans retenue, signe des œuvres qui te ressemblent et fais plier le réel.",
    signature: 'À nos prochaines créations',
    chapters: [
      { step: '01', label: 'Les esquisses de la nuit', headline: "Combien d'idées folles ont commencé par une simple conversation ?" },
      { step: '02', label: 'La matière vive', headline: 'Il est temps de transformer chaque promesse en réalité tangible.' },
    ],
  }),
  Object.freeze({
    slug: 'pouvoir',
    cardId: 'card-power',
    stoneLabel: 'Pierre du Pouvoir',
    styleName: 'Améthyste Céleste',
    theme: 'amethyst',
    gemHex: '#9E4BFF',
    edgeHex: '#8E6BC4',
    recipient: 'Les Bâtisseurs',
    kicker: 'FORCE TRANQUILLE',
    title: 'Énergie & Victoires',
    body: "Une santé solide, un élan que rien n'épuise et la fierté tranquille de bâtir pierre après pierre ce qui compte vraiment.",
    signature: 'Force et lumière',
    chapters: [
      { step: '01', label: 'Tenir la distance', headline: "La vraie force ne fait pas de bruit, elle avance chaque jour." },
      { step: '02', label: "L'élan nouveau", headline: 'Que rien ne freine ton énergie ni la hauteur de tes projets.' },
    ],
  }),
  Object.freeze({
    slug: 'temps',
    cardId: 'card-time',
    stoneLabel: 'Pierre du Temps',
    styleName: 'Émeraude Horlogère',
    theme: 'emerald',
    gemHex: '#18D96E',
    edgeHex: '#0A3322',
    recipient: 'Les Amis de Toujours',
    kicker: "L'INSTANT PRÉCIEUX",
    title: 'Moments Inoubliables',
    body: "Du temps choisi, de vrais éclats de rire autour d'une table chaude et une amitié fidèle que les saisons ne font que renforcer.",
    signature: 'À chaque instant partagé',
    chapters: [
      { step: '01', label: 'Les heures qui comptent', headline: 'Les plus beaux souvenirs ne se mesurent jamais en secondes.' },
      { step: '02', label: 'Le cadran neuf', headline: 'Douze nouveaux mois pour rire, se retrouver et savourer.' },
    ],
  }),
  Object.freeze({
    slug: 'ame',
    cardId: 'card-soul',
    stoneLabel: "Pierre de l'Âme",
    styleName: "Lanterne d'Ambre",
    theme: 'amber',
    gemHex: '#FF7D24',
    edgeHex: '#63290B',
    recipient: 'La Famille & les Vrais',
    kicker: 'CHALEUR & ABRI',
    title: 'Amour & Protection',
    body: 'Que la chaleur des lanternes veille sur toi et sur tous ceux que tu aimes, chaque soir et chaque matin de cette nouvelle année.',
    signature: 'De tout cœur',
    chapters: [
      { step: '01', label: "La flamme sur l'eau", headline: 'Comme une lanterne posée sur le lac, certaines présences éclairent tout.' },
      { step: '02', label: 'Le sanctuaire ouvert', headline: 'Voici un vœu de douceur, de paix et de protection sincère.' },
    ],
  }),
]);

/**
 * @briefConstruit en DOM/SVG pur (zero innerHTML) l'ornement diamant facette + filigrane en relief 3D.
 * @param {string} gemHex Couleur principale du diamant.
 * @return {SVGSVGElement} Element SVG vectoriel.
 */
export function createDiamondOrnamentSvg(gemHex) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 120 120');
  svg.setAttribute('class', 'sb-diamond-svg');
  svg.setAttribute('aria-hidden', 'true');

  const mk = (tag, attrs) => {
    const el = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    return el;
  };

  // Halo orbital fin
  svg.appendChild(mk('circle', { cx: '60', cy: '60', r: '46', fill: 'none', stroke: gemHex, 'stroke-width': '1', 'stroke-dasharray': '3 6', opacity: '0.55' }));
  // Diamant simple facette (couronne + table + pavillon en pointe)
  svg.appendChild(mk('polygon', { points: '60,14 90,44 60,106 30,44', fill: gemHex, 'fill-opacity': '0.20', stroke: gemHex, 'stroke-width': '1.8' }));
  svg.appendChild(mk('polygon', { points: '44,28 76,28 90,44 30,44', fill: gemHex, 'fill-opacity': '0.36', stroke: gemHex, 'stroke-width': '1.3' }));
  svg.appendChild(mk('polyline', { points: '44,28 60,44 76,28', fill: 'none', stroke: '#FFFFFF', 'stroke-width': '1.1', opacity: '0.75' }));
  svg.appendChild(mk('line', { x1: '60', y1: '44', x2: '60', y2: '106', stroke: '#FFFFFF', 'stroke-width': '1.1', opacity: '0.65' }));
  svg.appendChild(mk('circle', { cx: '60', cy: '14', r: '2.2', fill: '#FFFFFF' }));
  return svg;
}

/**
 * @brief Charge une image HTML de maniere asynchrone pour le rendu Canvas 1080x1440.
 * @param {string} src URL de l'image.
 * @return {Promise<HTMLImageElement|null>} Image chargee ou null.
 */
function loadCanvasImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * @brief Decoupe un paragraphe en lignes adaptees a une largeur maximale Canvas 2D.
 * @param {CanvasRenderingContext2D} ctx Contexte Canvas.
 * @param {string} text Texte source.
 * @param {number} maxWidth Largeur maximale en pixels.
 * @return {string[]} Lignes decoupees.
 */
function wrapCanvasLines(ctx, text, maxWidth) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const w of words) {
    const probe = line ? `${line} ${w}` : w;
    if (ctx.measureText(probe).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = probe;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * @brief Exporte et telecharge la carte Shadowbox en PNG haute definition 1080x1440 (avec vraie Pierre & Sticker).
 * @param {object} card Specification issue de SPECIAL_CARDS_2027.
 * @return {Promise<void>}
 */
export async function downloadCardAsPng(card) {
  const W = 1080;
  const H = 1440;
  const cvs = document.createElement('canvas');
  cvs.width = W;
  cvs.height = H;
  const ctx = cvs.getContext('2d');
  if (!ctx) return;

  const palettes = {
    sapphire: { bg0: '#0b1b3a', bg1: '#071228', bg2: '#0e2854', ink: '#f2f7ff', rec: card.gemHex },
    atelier: { bg0: '#faf7f0', bg1: '#f5efe3', bg2: '#efe7d6', ink: '#222226', rec: '#8f6308' },
    velvet: { bg0: '#6e0d1d', bg1: '#440712', bg2: '#2a050c', ink: '#faf2ec', rec: card.gemHex },
    amethyst: { bg0: '#f5eefc', bg1: '#efe4fa', bg2: '#eadcf9', ink: '#2a1640', rec: '#6732a8' },
    emerald: { bg0: '#0a2b1e', bg1: '#061c14', bg2: '#0f3b29', ink: '#eefaf3', rec: card.gemHex },
    amber: { bg0: '#3b1908', bg1: '#240e04', bg2: '#4f220b', ink: '#fff4e8', rec: card.gemHex },
  };
  const pal = palettes[card.theme] || palettes.sapphire;

  const grad = ctx.createLinearGradient(0, 0, W * 0.4, H);
  grad.addColorStop(0, pal.bg0);
  grad.addColorStop(0.6, pal.bg1);
  grad.addColorStop(1, pal.bg2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Double filet interieur
  ctx.strokeStyle = pal.ink;
  ctx.globalAlpha = 0.24;
  ctx.lineWidth = 3;
  ctx.strokeRect(48, 48, W - 96, H - 96);
  ctx.globalAlpha = 1;

  const [stoneImg, stickerImg] = await Promise.all([
    loadCanvasImage(`./assets/stones/stone-${card.slug}.png`),
    loadCanvasImage(`./assets/stickers/sticker-${card.slug}.png`),
  ]);

  // Halo + Vraie Pierre d'Infini au centre haut
  const glow = ctx.createRadialGradient(W * 0.5, 250, 16, W * 0.5, 250, 175);
  glow.addColorStop(0, `${card.gemHex}66`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(W * 0.5, 250, 175, 0, Math.PI * 2);
  ctx.fill();

  if (stoneImg) {
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 18;
    ctx.drawImage(stoneImg, W * 0.5 - 135, 115, 270, 270);
    ctx.restore();
  }

  if (stickerImg) {
    ctx.save();
    ctx.translate(W - 155, 145);
    ctx.rotate((11 * Math.PI) / 180);
    ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 12;
    ctx.drawImage(stickerImg, -110, -110, 220, 220);
    ctx.restore();
  }

  // Typographie editoriale centree
  ctx.textAlign = 'center';
  ctx.fillStyle = pal.ink;
  ctx.globalAlpha = 0.78;
  ctx.font = '600 24px "DM Sans", sans-serif';
  ctx.fillText(card.kicker, W * 0.5, 455);

  ctx.globalAlpha = 1;
  ctx.fillStyle = pal.rec;
  ctx.font = '600 30px "DM Sans", sans-serif';
  ctx.fillText(card.recipient, W * 0.5, 508);

  ctx.fillStyle = pal.ink;
  ctx.font = '600 84px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(card.title, W * 0.5, 610);

  ctx.globalAlpha = 0.92;
  ctx.font = '400 36px "DM Sans", sans-serif';
  const lines = wrapCanvasLines(ctx, card.body, W - 240);
  lines.forEach((ln, idx) => {
    ctx.fillText(ln, W * 0.5, 710 + idx * 58);
  });

  // Ligne de signature en pied de carte
  ctx.globalAlpha = 0.24;
  ctx.beginPath();
  ctx.moveTo(120, H - 190);
  ctx.lineTo(W - 120, H - 190);
  ctx.stroke();

  ctx.globalAlpha = 1;
  ctx.font = 'italic 42px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(card.signature, W * 0.5, H - 118);

  cvs.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `carte-2027-${card.slug}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }, 'image/png');
}

/**
 * @brief Construit en DOM pur une carte collector Shadowbox 3D avec relief preserve-3d (translateZ 34px).
 * @param {object} card Specification issue de SPECIAL_CARDS_2027.
 * @param {{showPageLink?: boolean}} opts Options d'affichage.
 * @return {HTMLElement} Conteneur 3D interactif.
 */
export function buildShadowboxCardElement(card, opts = {}) {
  const stage = document.createElement('div');
  stage.className = `sb-stage sb-theme-${card.theme}`;
  stage.style.setProperty('--gem-color', card.gemHex);
  stage.style.setProperty('--edge-color', card.edgeHex);

  const tilt = document.createElement('article');
  tilt.className = 'sb-card';

  // Tranche materielle visible a translateZ(-7px)
  const edge = document.createElement('div');
  edge.className = 'sb-edge';
  edge.setAttribute('aria-hidden', 'true');

  // Surface papier / velours avec overflow:hidden separe pour ne pas aplatir preserve-3d !
  const surface = document.createElement('div');
  surface.className = 'sb-surface';

  const frame = document.createElement('div');
  frame.className = 'sb-inner-frame';
  surface.appendChild(frame);

  // Calque 3D principal (translateZ 42px) : la VRAIE photo detouree de la Pierre d'Infini !
  const floatGem = document.createElement('div');
  floatGem.className = 'sb-float-gem';
  const stoneImg = document.createElement('img');
  stoneImg.className = 'sb-real-stone-img';
  stoneImg.src = `./assets/stones/stone-${card.slug}.png`;
  stoneImg.alt = card.stoneLabel;
  stoneImg.loading = 'lazy';
  floatGem.appendChild(stoneImg);

  // Sticker die-cut Nano Banana en relief 3D (translateZ 34px) en coin superieur droit !
  const topSticker = document.createElement('img');
  topSticker.className = 'sb-sticker sb-sticker-top';
  topSticker.src = `./assets/stickers/sticker-${card.slug}.png`;
  topSticker.alt = '';
  topSticker.setAttribute('aria-hidden', 'true');
  topSticker.loading = 'lazy';

  // Micro-sticker sceau d'angle en relief intermediaire (translateZ 28px) en bas a gauche !
  const botSticker = document.createElement('div');
  botSticker.className = 'sb-sticker sb-sticker-badge';
  botSticker.setAttribute('aria-hidden', 'true');
  botSticker.appendChild(createDiamondOrnamentSvg(card.gemHex));

  // Contenu typographique en relief intermediaire (translateZ 18px)
  const content = document.createElement('div');
  content.className = 'sb-content';

  const kicker = document.createElement('p');
  kicker.className = 'sb-kicker';
  kicker.textContent = card.kicker;

  const recipient = document.createElement('p');
  recipient.className = 'sb-recipient';
  recipient.textContent = card.recipient;

  const title = document.createElement('h3');
  title.className = 'sb-title';
  title.textContent = card.title;

  const body = document.createElement('p');
  body.className = 'sb-body';
  body.textContent = card.body;

  const footer = document.createElement('div');
  footer.className = 'sb-footer';

  const sig = document.createElement('span');
  sig.className = 'sb-sig';
  sig.textContent = card.signature;

  const actions = document.createElement('div');
  actions.className = 'sb-actions';

  const dlBtn = document.createElement('button');
  dlBtn.type = 'button';
  dlBtn.className = 'sb-dl-btn';
  dlBtn.textContent = 'Télécharger ↓';
  dlBtn.addEventListener('click', (ev) => {
    ev.stopPropagation();
    downloadCardAsPng(card);
  });
  actions.appendChild(dlBtn);

  if (opts.showPageLink) {
    const link = document.createElement('a');
    link.className = 'sb-page-link';
    link.href = `./carte?pierre=${encodeURIComponent(card.slug)}#${encodeURIComponent(card.slug)}`;
    link.textContent = 'Page spéciale →';
    actions.appendChild(link);
  }
  footer.append(sig, actions);

  content.append(kicker, recipient, title, body, footer);
  tilt.append(edge, surface, topSticker, botSticker, floatGem, content);
  stage.appendChild(tilt);

  // Inclinaison 3D douce au survol souris / tactile
  stage.addEventListener('pointermove', (ev) => {
    const rect = stage.getBoundingClientRect();
    const nx = ((ev.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ny = ((ev.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
    tilt.style.setProperty('--rx', `${(-ny * 8.5).toFixed(2)}deg`);
    tilt.style.setProperty('--ry', `${(nx * 10.5).toFixed(2)}deg`);
    tilt.style.setProperty('--px', nx.toFixed(2));
    tilt.style.setProperty('--py', ny.toFixed(2));
    stage.classList.add('is-tilting');
  });
  stage.addEventListener('pointerleave', () => {
    tilt.style.setProperty('--rx', '0deg');
    tilt.style.setProperty('--ry', '0deg');
    stage.classList.remove('is-tilting');
  });

  return stage;
}
