/**
 * @file vouh-brand.js
 * @brief Monte le logo personnel officiel VOUH S1 (P5 Platine & Amethyste) avec bonnet de Noel
 *        anime dans les emplacements [data-vouh-brand] (100 % createElementNS, zero innerHTML).
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * @brief Cree un noeud SVG type avec attributs.
 * @param {string} tag Nom de balise SVG.
 * @param {Record<string, string>} attrs Attributs a appliquer.
 * @return {SVGElement} Element SVG cree.
 */
function mkSvg(tag, attrs) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, v);
  }
  return el;
}

/**
 * @brief Construit le SVG vectoriel VOUH S1 P5 avec groupe bonnet anime (.vouh-santa-hat).
 * @return {SVGSVGElement} Embleme SVG pret a monter.
 */
export function createVouhWinterSvg() {
  const svg = mkSvg('svg', {
    viewBox: '0 0 100 100',
    class: 'vouh-mark-svg',
    role: 'img',
    'aria-label': 'VOUH',
  });

  svg.appendChild(mkSvg('rect', { width: '100', height: '100', rx: '22', fill: '#0D0A17' }));
  svg.appendChild(mkSvg('rect', {
    x: '3',
    y: '3',
    width: '94',
    height: '94',
    rx: '19',
    fill: 'none',
    stroke: '#9D5CFF',
    'stroke-opacity': '0.45',
    'stroke-width': '2',
  }));

  const mark = mkSvg('g', { transform: 'translate(8 14) scale(0.72)' });
  mark.appendChild(mkSvg('polygon', {
    points: '12,28 36,28 56,82 89,82 76,114 44,114',
    fill: '#F4F6FA',
  }));
  mark.appendChild(mkSvg('polygon', {
    points: '48,28 112,28 94,72 70,72 80,48 56,48',
    fill: '#9D5CFF',
  }));

  const hatGroup = mkSvg('g', { class: 'vouh-santa-hat' });
  hatGroup.appendChild(mkSvg('path', {
    d: 'M52,22 C60,0 89,-6 114,17 L106,25 C94,15 78,16 65,24 Z',
    fill: '#E11D48',
  }));
  hatGroup.appendChild(mkSvg('rect', {
    x: '47',
    y: '18',
    width: '60',
    height: '12',
    rx: '6',
    transform: 'rotate(8 77 24)',
    fill: '#F8FAFC',
  }));
  hatGroup.appendChild(mkSvg('circle', {
    class: 'vouh-hat-pom',
    cx: '114',
    cy: '21',
    r: '7.5',
    fill: '#F8FAFC',
  }));
  mark.appendChild(hatGroup);

  // Micro-etincelle doree de Noel pres du pompon
  mark.appendChild(mkSvg('path', {
    class: 'vouh-sparkle',
    d: 'M122,-4 L124,2 L130,4 L124,6 L122,12 L120,6 L114,4 L120,2 Z',
    fill: '#FFE29A',
  }));

  svg.appendChild(mark);
  return svg;
}

/**
 * @brief Hydrate tous les emplacements [data-vouh-brand] presents sur la page.
 * @return {void}
 */
export function mountVouhBrands() {
  document.querySelectorAll('[data-vouh-brand]').forEach((host) => {
    const variant = host.getAttribute('data-vouh-brand') || 'pill';
    host.replaceChildren();
    if (variant === 'icon') {
      host.className = 'vouh-brand-icon-only';
      host.appendChild(createVouhWinterSvg());
      return;
    }
    if (variant === 'center') {
      host.className = 'vouh-brand-center vouh-brand-lg';
      host.appendChild(createVouhWinterSvg());
      return;
    }
    host.className = 'vouh-brand-pill';
    const label = document.createElement('span');
    label.className = 'vouh-mark-label';
    label.textContent = 'VOUH';
    host.append(createVouhWinterSvg(), label);
  });
}

mountVouhBrands();
