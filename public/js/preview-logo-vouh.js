/**
 * @file preview-logo-vouh.js
 * @brief Planche finale du systeme Duo VOUH (S1 Interlock + S9 Quadrant VO/UH)
 *        avec moteur vectoriel 2.5D oblique filaire et 6 palettes signature non-IKEA.
 *        100 % DOM natif (createElement / createElementNS), 0 innerHTML, 0 style inline (CSP stricte).
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

const PALETTES = {
  'p1-carbon-ivory': {
    code: 'P1',
    label: 'Carbone & Ivoire Titane',
    badge: 'Par défaut · Universel',
    night: {
      primary: '#F4F6FA',
      accent: '#8B97AD',
      faviconBg: '#0B0E14',
      winterHat: '#E11D48',
      winterTrim: '#F8FAFC',
    },
    day: {
      primary: '#141821',
      accent: '#64748B',
      faviconBg: '#0B0E14',
      winterHat: '#BE123C',
      winterTrim: '#F8FAFC',
    },
  },
  'p2-ivory-carmine': {
    code: 'P2',
    label: 'Ivoire & Carmin Chirurgical',
    badge: 'Contraste franc',
    night: {
      primary: '#F4F6FA',
      accent: '#E11D48',
      faviconBg: '#0D0E12',
      winterHat: '#E11D48',
      winterTrim: '#F8FAFC',
    },
    day: {
      primary: '#141821',
      accent: '#BE123C',
      faviconBg: '#0D0E12',
      winterHat: '#BE123C',
      winterTrim: '#F8FAFC',
    },
  },
  'p3-ivory-emerald': {
    code: 'P3',
    label: 'Ivoire & Émeraude Boréale',
    badge: 'Serein & précis',
    night: {
      primary: '#F4F6FA',
      accent: '#10B981',
      faviconBg: '#07120F',
      winterHat: '#E11D48',
      winterTrim: '#F8FAFC',
    },
    day: {
      primary: '#141821',
      accent: '#047857',
      faviconBg: '#07120F',
      winterHat: '#BE123C',
      winterTrim: '#F8FAFC',
    },
  },
  'p4-obsidian-copper': {
    code: 'P4',
    label: 'Obsidienne & Cuivre Brûlé',
    badge: 'Atelier orfèvre',
    night: {
      primary: '#F5EFE6',
      accent: '#D97742',
      faviconBg: '#120E0C',
      winterHat: '#E11D48',
      winterTrim: '#F8FAFC',
    },
    day: {
      primary: '#1C1917',
      accent: '#B85420',
      faviconBg: '#120E0C',
      winterHat: '#BE123C',
      winterTrim: '#F8FAFC',
    },
  },
  'p5-platinum-amethyst': {
    code: 'P5',
    label: 'Platine & Améthyste Nocturne',
    badge: 'Studio créatif',
    night: {
      primary: '#F4F6FA',
      accent: '#9D5CFF',
      faviconBg: '#0D0A17',
      winterHat: '#E11D48',
      winterTrim: '#F8FAFC',
    },
    day: {
      primary: '#141821',
      accent: '#7C3AED',
      faviconBg: '#0D0A17',
      winterHat: '#BE123C',
      winterTrim: '#F8FAFC',
    },
  },
  'p6-glacier-cyan': {
    code: 'P6',
    label: 'Glacier & Cyan Polaire',
    badge: 'Froid cristallin',
    night: {
      primary: '#F8FAFC',
      accent: '#38BDF8',
      faviconBg: '#07111E',
      winterHat: '#E11D48',
      winterTrim: '#F8FAFC',
    },
    day: {
      primary: '#0F172A',
      accent: '#0284C7',
      faviconBg: '#07111E',
      winterHat: '#BE123C',
      winterTrim: '#F8FAFC',
    },
  },
};

const PROPOSALS = [
  {
    id: 'S1',
    name: 'VOUH Interlock',
    role: 'Symbole Compact & Favicon (16px / 32px)',
    desc: 'Deux blocs bicolores imbriqués autour d un canal régulier : lisibilité immédiate dans les onglets navigateur et barres d outils, avec bonnet facetté en hiver.',
    extrudeDx: 11,
    extrudeDy: 11,
    groupA: [
      [[12, 28], [36, 28], [56, 82], [89, 82], [76, 114], [44, 114]],
    ],
    groupB: [
      [[48, 28], [112, 28], [94, 72], [70, 72], [80, 48], [56, 48]],
    ],
    winterGroupA: [],
    winterGroupB: [
      { role: 'winterHat', points: [[82, 22], [94, 11], [108, 13], [113, 25]] },
      { role: 'winterTrim', points: [[79, 21], [114, 24], [112, 32], [77, 29]] },
      { role: 'winterTrim', points: [[102, 4], [108, 8], [102, 12], [96, 8]] },
    ],
  },
  {
    id: 'S9',
    name: 'VOUH Quadrant VO/UH',
    role: 'Sceau Signature 4 Lettres (64px à 256px+)',
    desc: 'Grille carrée 2x2 avec gouttière élargie à 14 unités et extrusion calibrée (dx +9, dy +9) : zéro chevauchement entre les 4 glyphes V, O, U et H.',
    extrudeDx: 9,
    extrudeDy: 9,
    groupA: [
      [[10, 22], [23, 22], [29, 43], [35, 22], [48, 22], [36, 58], [22, 58]],
      [[62, 72], [75, 72], [75, 84], [87, 84], [87, 72], [100, 72], [100, 108], [87, 108], [87, 96], [75, 96], [75, 108], [62, 108]],
    ],
    groupB: [
      [[62, 22], [100, 22], [100, 38], [86, 38], [86, 34], [76, 34], [76, 46], [62, 46]],
      [[86, 40], [100, 40], [100, 58], [62, 58], [62, 48], [86, 48]],
      [[10, 72], [23, 72], [23, 95], [35, 95], [35, 72], [48, 72], [48, 108], [10, 108]],
    ],
    winterGroupA: [],
    winterGroupB: [
      { role: 'winterHat', points: [[78, 17], [89, 7], [101, 9], [105, 19]] },
      { role: 'winterTrim', points: [[76, 16], [107, 18], [105, 25], [74, 23]] },
      { role: 'winterTrim', points: [[96, 2], [102, 6], [96, 10], [90, 6]] },
    ],
  },
];

const STATE = {
  render: '25d',
  winter: false,
  palette: 'p1-carbon-ivory',
  theme: 'night',
  uiState: 'ideal',
  activeTabId: 'S1',
};

/**
 * @brief Cree un element SVG avec attributs natifs sans style inline.
 * @param {string} tag Nom de balise SVG.
 * @param {Record<string, string | number>} attrs Dictionnaire d'attributs SVG.
 * @return {SVGElement} Element SVG configure.
 */
function createSvgNode(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, val] of Object.entries(attrs)) {
    node.setAttribute(key, String(val));
  }
  return node;
}

/**
 * @brief Formate une liste de points 2D en chaine SVG points.
 * @param {Array<[number, number]>} pts Liste des sommets.
 * @return {string} Chaine formatee "x,y x,y ...".
 */
function formatPoints(pts) {
  return pts.map(([x, y]) => `${x},${y}`).join(' ');
}

/**
 * @brief Garantit un enroulement horaire en coordonnees ecran (Y vers le bas)
 *        afin que la normale exterieure (dy_seg, -dx_seg) soit exacte.
 * @param {Array<[number, number]>} pts Polygone ferme.
 * @return {Array<[number, number]>} Polygone oriente sens horaire.
 */
function ensureClockwise(pts) {
  let area2 = 0;
  for (let i = 0; i < pts.length; i += 1) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    area2 += x1 * y2 - x2 * y1;
  }
  return area2 >= 0 ? pts : [...pts].reverse();
}

/**
 * @brief Genere les calques SVG d'un polygone extrude en 2.5D oblique filaire
 *        (face arriere, quads visibles selon normale, puis face avant).
 * @param {SVGElement} parent Conteneur SVG cible.
 * @param {Array<[number, number]>} rawPoints Sommets du polygone.
 * @param {string} color Couleur hexadecimale de remplissage.
 * @param {number} dx Decalage X d'extrusion.
 * @param {number} dy Decalage Y d'extrusion.
 * @param {string} [strokeColor] Couleur de contour optionnelle.
 * @return {void}
 */
function appendExtrudedPolygon(parent, rawPoints, color, dx, dy, strokeColor = color) {
  const pts = ensureClockwise(rawPoints);

  if (dx !== 0 || dy !== 0) {
    const rearPts = pts.map(([x, y]) => [x + dx, y + dy]);
    parent.appendChild(
      createSvgNode('polygon', {
        class: 'vouh-rear',
        points: formatPoints(rearPts),
        fill: 'none',
        stroke: strokeColor,
        'stroke-width': '0.65',
        'stroke-opacity': '0.40',
        'stroke-linejoin': 'round',
      }),
    );

    for (let i = 0; i < pts.length; i += 1) {
      const p1 = pts[i];
      const p2 = pts[(i + 1) % pts.length];
      const nx = p2[1] - p1[1];
      const ny = -(p2[0] - p1[0]);
      if (nx * dx + ny * dy <= 0) continue;

      const opacity = ny >= nx ? '0.22' : '0.11';
      const quadPts = [p1, p2, [p2[0] + dx, p2[1] + dy], [p1[0] + dx, p1[1] + dy]];
      parent.appendChild(
        createSvgNode('polygon', {
          class: 'vouh-quad',
          points: formatPoints(quadPts),
          fill: color,
          'fill-opacity': opacity,
          stroke: strokeColor,
          'stroke-width': '0.8',
          'stroke-linejoin': 'round',
        }),
      );
    }
  }

  parent.appendChild(
    createSvgNode('polygon', {
      class: 'vouh-face-front',
      points: formatPoints(pts),
      fill: color,
      'fill-opacity': '1',
      stroke: strokeColor,
      'stroke-width': '0.8',
      'stroke-linejoin': 'round',
    }),
  );
}

/**
 * @brief Resout la palette active en tenant compte du theme (Nuit/Clair)
 *        et de l'etat Edge monochrome si active.
 * @param {string} paletteId Identifiant de palette.
 * @param {string} theme Theme courant ('night' ou 'day').
 * @param {string} uiState Etat UI courant.
 * @return {Record<string, string>} Jeu de couleurs resolu.
 */
export function resolveActiveColors(paletteId, theme, uiState) {
  const entry = PALETTES[paletteId] ?? PALETTES['p1-carbon-ivory'];
  const base = theme === 'day' ? entry.day : entry.night;
  if (uiState !== 'edge') return base;

  const monoPrimary = theme === 'day' ? '#141821' : '#F4F6FA';
  const monoAccent = theme === 'day' ? '#64748B' : '#94A3B8';
  return {
    primary: monoPrimary,
    accent: monoAccent,
    faviconBg: '#0B0E14',
    winterHat: monoAccent,
    winterTrim: monoPrimary,
  };
}

/**
 * @brief Ajoute une grille de construction architecturale SVG pour l'etat Empty.
 * @param {SVGElement} svg Element SVG parent (viewBox 0 0 128 136).
 * @param {object} proposal Definition geometrique S1 ou S9.
 * @return {void}
 */
function appendBlueprintGuides(svg, proposal) {
  const guide = createSvgNode('g', { class: 'blueprint-guide', 'aria-hidden': 'true' });
  guide.appendChild(createSvgNode('rect', { class: 'blueprint-box', x: '6', y: '6', width: '116', height: '124', rx: '8' }));
  guide.appendChild(createSvgNode('line', { class: 'blueprint-axis', x1: '55', y1: '4', x2: '55', y2: '132' }));
  guide.appendChild(createSvgNode('line', { class: 'blueprint-axis', x1: '4', y1: '65', x2: '124', y2: '65' }));

  const label = createSvgNode('text', { class: 'blueprint-text', x: '10', y: '15' });
  label.textContent = `${proposal.id} · dx+${proposal.extrudeDx} dy+${proposal.extrudeDy}`;
  guide.appendChild(label);
  svg.appendChild(guide);
}

/**
 * @brief Construit le SVG principal d'une proposition VOUH (2.5D ou 2D plat).
 * @param {object} proposal Definition geometrique S1 ou S9.
 * @param {object} options Options de rendu (render, winter, theme, colors, animated, includeGuides, className).
 * @return {SVGElement} SVG complet pret a monter dans le DOM.
 */
export function buildVouhLogoSvg(proposal, options) {
  const is25d = options.render === '25d';
  const dx = is25d ? proposal.extrudeDx : 0;
  const dy = is25d ? proposal.extrudeDy : 0;
  const shiftAttr = is25d ? 'translate(0, 0)' : 'translate(5, 5)';

  const svg = createSvgNode('svg', {
    class: `${options.className ?? 'showcase-svg'} vouh-svg${options.animated ? ' vouh-svg--animated' : ''}`,
    viewBox: '0 0 128 136',
    role: 'img',
    'aria-label': `Emblème ${proposal.id} ${proposal.name}`,
  });

  if (options.includeGuides) {
    appendBlueprintGuides(svg, proposal);
  }

  const gA = createSvgNode('g', { class: 'vouh-group-a', transform: shiftAttr });
  for (const poly of proposal.groupA) {
    appendExtrudedPolygon(gA, poly, options.colors.primary, dx, dy);
  }
  if (options.winter) {
    for (const acc of proposal.winterGroupA) {
      appendExtrudedPolygon(gA, acc.points, options.colors[acc.role], dx, dy);
    }
  }

  const gB = createSvgNode('g', { class: 'vouh-group-b', transform: shiftAttr });
  for (const poly of proposal.groupB) {
    appendExtrudedPolygon(gB, poly, options.colors.accent, dx, dy);
  }
  if (options.winter) {
    for (const acc of proposal.winterGroupB) {
      const accStroke = options.theme === 'day' && acc.role === 'winterTrim' ? '#334155' : options.colors[acc.role];
      appendExtrudedPolygon(gB, acc.points, options.colors[acc.role], dx, dy, accStroke);
    }
  }

  svg.append(gA, gB);
  return svg;
}

/**
 * @brief Genere la version Favicon 2D plate ultra-nette dans un carre arrondi rx=22 (100x100).
 * @param {object} proposal Definition geometrique S1 ou S9.
 * @param {Record<string, string>} colors Couleurs resolues.
 * @param {boolean} winterEnabled Indique si les accessoires hiver sont actifs.
 * @param {string} className Classe CSS de taille (ex: 'tab-favicon-16', 'icon-32').
 * @param {boolean} isMonochrome Force le rendu monochrome haute lisibilite si vrai.
 * @return {SVGElement} Element SVG favicon 100x100.
 */
export function buildFaviconSvg(proposal, colors, winterEnabled, className, isMonochrome = false) {
  const bgFill = isMonochrome ? '#000000' : colors.faviconBg;
  const primaryFill = isMonochrome ? '#FFFFFF' : colors.primary;
  const accentFill = isMonochrome ? '#CBD5E1' : colors.accent;

  const svg = createSvgNode('svg', {
    xmlns: SVG_NS,
    class: className,
    viewBox: '0 0 100 100',
    'aria-hidden': 'true',
  });

  svg.appendChild(createSvgNode('rect', { x: '0', y: '0', width: '100', height: '100', rx: '22', fill: bgFill }));
  const content = createSvgNode('g', { transform: 'translate(8, 5) scale(0.72)' });

  for (const poly of proposal.groupA) {
    appendExtrudedPolygon(content, poly, primaryFill, 0, 0);
  }
  for (const poly of proposal.groupB) {
    appendExtrudedPolygon(content, poly, accentFill, 0, 0);
  }
  if (winterEnabled) {
    for (const acc of [...proposal.winterGroupA, ...proposal.winterGroupB]) {
      const accFill = isMonochrome ? '#FFFFFF' : colors[acc.role];
      appendExtrudedPolygon(content, acc.points, accFill, 0, 0);
    }
  }

  svg.appendChild(content);
  return svg;
}

/**
 * @brief Met a jour la vraie icone <link id="live-favicon"> de l'onglet navigateur.
 * @param {object} proposal Proposition selectionnee.
 * @param {Record<string, string>} colors Couleurs actives.
 * @param {boolean} winterEnabled Mode Hiver actif ou non.
 * @return {void}
 */
export function applyLiveFavicon(proposal, colors, winterEnabled) {
  const link = document.getElementById('live-favicon');
  if (!link) return;

  const faviconColors = STATE.theme === 'day' && STATE.uiState !== 'edge'
    ? PALETTES[STATE.palette].night
    : colors;
  const faviconSvg = buildFaviconSvg(proposal, faviconColors, winterEnabled, 'live-export-svg', STATE.uiState === 'edge');
  const serialized = new XMLSerializer().serializeToString(faviconSvg);
  link.setAttribute('href', `data:image/svg+xml;charset=utf-8,${encodeURIComponent(serialized)}`);
}

/**
 * @brief Construit le badge SVG coche animee pour l'etat Success.
 * @return {HTMLElement} Element badge avec icone SVG.
 */
function buildSuccessBadge() {
  const badge = document.createElement('span');
  badge.className = 'success-badge';
  const svg = createSvgNode('svg', { width: '14', height: '14', viewBox: '0 0 16 16', 'aria-hidden': 'true' });
  svg.appendChild(createSvgNode('path', { class: 'success-check-path', d: 'M3 8.5 L6.5 12 L13 4.5' }));
  const txt = document.createElement('span');
  txt.textContent = 'Onglet actif';
  badge.append(svg, txt);
  return badge;
}

/**
 * @brief Construit le panneau de stress-test 16px et monochrome pour l'etat Edge.
 * @param {object} proposal Proposition en cours.
 * @param {Record<string, string>} colors Couleurs actives.
 * @return {HTMLElement} Panneau Edge responsive.
 */
function buildEdgeStressPanel(proposal, colors) {
  const panel = document.createElement('div');
  panel.className = 'edge-stress-panel';

  const title = document.createElement('p');
  title.className = 'edge-panel-title';
  title.textContent = 'Stress-test Monochrome & Micro-tailles';
  panel.appendChild(title);

  const row = document.createElement('div');
  row.className = 'edge-sizes-row';

  for (const px of [16, 24, 32, 48]) {
    const item = document.createElement('div');
    item.className = 'edge-size-item';
    const icon = buildFaviconSvg(proposal, colors, STATE.winter, 'edge-icon', true);
    icon.setAttribute('width', String(px));
    icon.setAttribute('height', String(px));
    const cap = document.createElement('span');
    cap.textContent = `${px}px`;
    item.append(icon, cap);
    row.appendChild(item);
  }

  const overflowTxt = document.createElement('p');
  overflowTxt.className = 'edge-overflow-label';
  overflowTxt.textContent = `Minuit 2027 · ${proposal.name} Architecture Studio International`;

  panel.append(row, overflowTxt);
  return panel;
}

/**
 * @brief Construit la barre d'onglet navigateur simulee avec favicon 16x16.
 * @param {object} proposal Proposition en cours.
 * @param {Record<string, string>} colors Couleurs actives.
 * @return {HTMLElement} Composant barre d'onglet.
 */
function buildBrowserTabSim(proposal, colors) {
  const tab = document.createElement('div');
  tab.className = 'browser-tab-sim';
  const faviconColors = STATE.theme === 'day' && STATE.uiState !== 'edge'
    ? PALETTES[STATE.palette].night
    : colors;
  const icon16 = buildFaviconSvg(proposal, faviconColors, STATE.winter, 'tab-favicon-16', STATE.uiState === 'edge');
  const title = document.createElement('span');
  title.className = 'tab-title';
  title.textContent = 'Minuit 2027 · VOUH';
  const closeDot = document.createElement('span');
  closeDot.className = 'tab-close-dot';
  closeDot.setAttribute('aria-hidden', 'true');
  closeDot.textContent = '×';
  tab.append(icon16, title, closeDot);
  return tab;
}

/**
 * @brief Construit une carte du duo principal ([S1] ou [S9]).
 * @param {object} proposal Definition de la proposition.
 * @param {Record<string, string>} colors Couleurs resolues.
 * @return {HTMLElement} Article HTML complet de la carte.
 */
function buildProposalCard(proposal, colors) {
  const isApplied = STATE.activeTabId === proposal.id;
  const card = document.createElement('article');
  card.className = `proposal-card${isApplied ? ' is-live-tab' : ''}`;

  const header = document.createElement('div');
  header.className = 'card-header';
  const kickerRow = document.createElement('div');
  kickerRow.className = 'card-kicker-row';
  const code = document.createElement('span');
  code.className = 'card-code';
  code.textContent = `[${proposal.id}]`;
  const roleTag = document.createElement('span');
  roleTag.className = 'card-role-tag';
  roleTag.textContent = proposal.role;
  kickerRow.append(code, roleTag);

  const title = document.createElement('h3');
  title.className = 'card-title';
  title.textContent = proposal.name;
  const desc = document.createElement('p');
  desc.className = 'card-desc';
  desc.textContent = proposal.desc;
  header.append(kickerRow, title, desc);

  const stage = document.createElement('div');
  stage.className = 'showcase-stage';
  stage.appendChild(buildSuccessBadge());
  stage.appendChild(
    buildVouhLogoSvg(proposal, {
      render: STATE.render,
      winter: STATE.winter,
      theme: STATE.theme,
      colors,
      animated: STATE.render === '25d' && STATE.uiState !== 'loading',
      includeGuides: true,
    }),
  );

  const skeleton = document.createElement('div');
  skeleton.className = 'skeleton-bars';
  skeleton.setAttribute('aria-hidden', 'true');
  const sLine1 = document.createElement('div');
  sLine1.className = 'skeleton-line';
  const sLine2 = document.createElement('div');
  sLine2.className = 'skeleton-line skeleton-line-short';
  skeleton.append(sLine1, sLine2);

  const faviconColors = STATE.theme === 'day' && STATE.uiState !== 'edge'
    ? PALETTES[STATE.palette].night
    : colors;

  const specimens = document.createElement('div');
  specimens.className = 'specimen-strip';
  for (const [cls, labelTxt] of [['icon-32', 'Favicon 32px'], ['icon-64', 'Avatar 64px']]) {
    const item = document.createElement('div');
    item.className = 'specimen-item';
    item.appendChild(buildFaviconSvg(proposal, faviconColors, STATE.winter, cls, STATE.uiState === 'edge'));
    const cap = document.createElement('span');
    cap.className = 'specimen-cap';
    cap.textContent = labelTxt;
    item.appendChild(cap);
    specimens.appendChild(item);
  }

  const lockup = document.createElement('div');
  lockup.className = 'lockup-box';
  lockup.appendChild(
    buildVouhLogoSvg(proposal, {
      render: STATE.render,
      winter: STATE.winter,
      theme: STATE.theme,
      colors,
      animated: false,
      includeGuides: false,
      className: 'lockup-icon-40',
    }),
  );
  const lockupText = document.createElement('div');
  lockupText.className = 'lockup-text';
  const wordmark = document.createElement('span');
  wordmark.className = 'lockup-wordmark';
  wordmark.textContent = 'VOUH';
  const sub = document.createElement('span');
  sub.className = 'lockup-sub';
  sub.textContent = `${proposal.name} · 2027`;
  lockupText.append(wordmark, sub);
  lockup.appendChild(lockupText);

  const actions = document.createElement('div');
  actions.className = 'card-actions';
  const applyBtn = document.createElement('button');
  applyBtn.type = 'button';
  applyBtn.className = 'da-btn apply-tab-btn';
  applyBtn.setAttribute('aria-pressed', String(isApplied));
  applyBtn.textContent = isApplied
    ? `Actif dans l'onglet (${proposal.id})`
    : `Tester ${proposal.id} dans l'onglet réel`;
  applyBtn.addEventListener('click', () => {
    STATE.activeTabId = proposal.id;
    STATE.uiState = 'success';
    renderBoard(`Favicon [${proposal.id}] ${proposal.name} appliqué à l'onglet navigateur.`);
  });
  actions.appendChild(applyBtn);

  card.append(header, stage, skeleton, buildEdgeStressPanel(proposal, colors), buildBrowserTabSim(proposal, colors), specimens, lockup, actions);
  return card;
}

/**
 * @brief Cree une pastille SVG ronde sans style inline pour afficher un code couleur hex.
 * @param {string} hex Couleur hexadecimale.
 * @return {SVGElement} Puce SVG 11x11.
 */
function createSwatchDotSvg(hex) {
  const svg = createSvgNode('svg', { class: 'swatch-dot', viewBox: '0 0 12 12', 'aria-hidden': 'true' });
  svg.appendChild(createSvgNode('circle', { cx: '6', cy: '6', r: '5', fill: hex, stroke: '#475569', 'stroke-width': '1' }));
  return svg;
}

/**
 * @brief Construit la carte de comparaison rapide d'une des 6 palettes sur le duo S1 + S9.
 * @param {string} paletteId Identifiant P1..P6.
 * @param {object} paletteEntry Definition de la palette.
 * @return {HTMLElement} Carte comparative de palette.
 */
function buildPaletteComparisonCard(paletteId, paletteEntry) {
  const isSelected = STATE.palette === paletteId;
  const nightColors = paletteEntry.night;
  const card = document.createElement('article');
  card.className = `palette-card${isSelected ? ' is-selected' : ''}`;

  const head = document.createElement('div');
  head.className = 'palette-card-head';
  const code = document.createElement('span');
  code.className = 'palette-code';
  code.textContent = paletteEntry.code;
  const tag = document.createElement('span');
  tag.className = 'palette-tag';
  tag.textContent = paletteEntry.badge;
  head.append(code, tag);

  const name = document.createElement('h3');
  name.className = 'palette-name';
  name.textContent = paletteEntry.label;

  const swatches = document.createElement('div');
  swatches.className = 'palette-swatches';
  for (const hex of [nightColors.primary, nightColors.accent, nightColors.faviconBg]) {
    const chip = document.createElement('span');
    chip.className = 'swatch-chip';
    chip.append(createSwatchDotSvg(hex));
    const txt = document.createElement('span');
    txt.textContent = hex;
    chip.appendChild(txt);
    swatches.appendChild(chip);
  }

  const stage = document.createElement('div');
  stage.className = 'palette-stage';
  stage.setAttribute('data-pal', paletteId);

  for (const proposal of PROPOSALS) {
    const wrap = document.createElement('div');
    wrap.className = 'palette-mini-wrap';
    wrap.appendChild(
      buildVouhLogoSvg(proposal, {
        render: STATE.render,
        winter: STATE.winter,
        theme: 'night',
        colors: nightColors,
        animated: false,
        includeGuides: false,
        className: 'palette-mini-svg',
      }),
    );
    const cap = document.createElement('span');
    cap.className = 'palette-mini-cap';
    cap.textContent = proposal.id;
    wrap.appendChild(cap);
    stage.appendChild(wrap);
  }

  const favWrap = document.createElement('div');
  favWrap.className = 'palette-mini-wrap';
  favWrap.appendChild(buildFaviconSvg(PROPOSALS[0], nightColors, STATE.winter, 'icon-32', false));
  const favCap = document.createElement('span');
  favCap.className = 'palette-mini-cap';
  favCap.textContent = '16/32';
  favWrap.appendChild(favCap);
  stage.appendChild(favWrap);

  const selectBtn = document.createElement('button');
  selectBtn.type = 'button';
  selectBtn.className = 'da-btn palette-select-btn';
  selectBtn.setAttribute('aria-pressed', String(isSelected));
  selectBtn.textContent = isSelected ? `Palette ${paletteEntry.code} active` : `Activer ${paletteEntry.code}`;
  selectBtn.addEventListener('click', () => {
    STATE.palette = paletteId;
    renderBoard(`Palette ${paletteEntry.code} (${paletteEntry.label}) activée sur le duo S1 + S9.`);
  });

  card.append(head, name, swatches, stage, selectBtn);
  return card;
}

/**
 * @brief Met a jour les attributs data-* du document, le duo S1+S9, le comparatif 6 palettes et le favicon live.
 * @param {string} [announcement] Message optionnel a annoncer en aria-live.
 * @return {void}
 */
function renderBoard(announcement) {
  document.body.setAttribute('data-theme', STATE.theme);
  document.body.setAttribute('data-render', STATE.render);
  document.body.setAttribute('data-winter', STATE.winter ? 'on' : 'off');
  document.body.setAttribute('data-palette', STATE.palette);
  document.body.setAttribute('data-ui-state', STATE.uiState);

  syncControlButtons();

  const colors = resolveActiveColors(STATE.palette, STATE.theme, STATE.uiState);
  const grid = document.getElementById('proposals-grid');
  if (grid) {
    grid.replaceChildren(...PROPOSALS.map((proposal) => buildProposalCard(proposal, colors)));
  }

  const palettesGrid = document.getElementById('palettes-compare-grid');
  if (palettesGrid) {
    palettesGrid.replaceChildren(
      ...Object.entries(PALETTES).map(([id, entry]) => buildPaletteComparisonCard(id, entry)),
    );
  }

  const activeProposal = PROPOSALS.find((p) => p.id === STATE.activeTabId) ?? PROPOSALS[0];
  applyLiveFavicon(activeProposal, colors, STATE.winter);

  const statusEl = document.getElementById('live-status');
  if (statusEl) {
    const pal = PALETTES[STATE.palette] ?? PALETTES['p1-carbon-ivory'];
    const renderLabel = STATE.render === '25d' ? '2.5D Extrudé' : '2D Plat';
    const winterLabel = STATE.winter ? 'ON' : 'OFF';
    statusEl.textContent = announcement ?? `Rendu actif : ${renderLabel} · Saison Hiver ${winterLabel} · Palette ${pal.code} ${pal.label} · État ${STATE.uiState}.`;
  }
}

/**
 * @brief Synchronise l'etat aria-pressed de tous les boutons de controle.
 * @return {void}
 */
function syncControlButtons() {
  for (const btn of document.querySelectorAll('[data-render-btn]')) {
    btn.setAttribute('aria-pressed', String(btn.getAttribute('data-render-btn') === STATE.render));
  }
  for (const btn of document.querySelectorAll('[data-palette-btn]')) {
    btn.setAttribute('aria-pressed', String(btn.getAttribute('data-palette-btn') === STATE.palette));
  }
  for (const btn of document.querySelectorAll('[data-theme-btn]')) {
    btn.setAttribute('aria-pressed', String(btn.getAttribute('data-theme-btn') === STATE.theme));
  }
  for (const btn of document.querySelectorAll('[data-state-btn]')) {
    btn.setAttribute('aria-pressed', String(btn.getAttribute('data-state-btn') === STATE.uiState));
  }

  const winterBtn = document.getElementById('winter-toggle-btn');
  const winterText = document.getElementById('winter-state-text');
  if (winterBtn) winterBtn.setAttribute('aria-pressed', String(STATE.winter));
  if (winterText) winterText.textContent = STATE.winter ? 'ON' : 'OFF';
}

/**
 * @brief Initialise les ecouteurs sur la barre de commande DA et lance le premier rendu.
 * @return {void}
 */
export function initVouhLogoPreview() {
  for (const btn of document.querySelectorAll('[data-render-btn]')) {
    btn.addEventListener('click', () => {
      STATE.render = btn.getAttribute('data-render-btn') ?? '25d';
      renderBoard();
    });
  }
  for (const btn of document.querySelectorAll('[data-palette-btn]')) {
    btn.addEventListener('click', () => {
      STATE.palette = btn.getAttribute('data-palette-btn') ?? 'p1-carbon-ivory';
      renderBoard();
    });
  }
  for (const btn of document.querySelectorAll('[data-theme-btn]')) {
    btn.addEventListener('click', () => {
      STATE.theme = btn.getAttribute('data-theme-btn') ?? 'night';
      renderBoard();
    });
  }
  for (const btn of document.querySelectorAll('[data-state-btn]')) {
    btn.addEventListener('click', () => {
      STATE.uiState = btn.getAttribute('data-state-btn') ?? 'ideal';
      renderBoard();
    });
  }

  const winterBtn = document.getElementById('winter-toggle-btn');
  winterBtn?.addEventListener('click', () => {
    STATE.winter = !STATE.winter;
    renderBoard();
  });

  renderBoard();
}

initVouhLogoPreview();
