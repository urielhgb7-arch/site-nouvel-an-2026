/**
 * @file config.js
 * @brief Constantes du storyboard 3D Nouvel An 2027 (palette 60/28/9/3, voeux, timings et budgets).
 */

/**
 * @brief Liste des 7 voeux projetes en feux d'artifice lors de l'Acte 2 (S2_RIFT_WISHES).
 * @type {ReadonlyArray<{label: string, color: string}>}
 */
export const WISHES = Object.freeze([
  Object.freeze({ label: 'Heureuse Année', color: '#F4F7FC' }),
  Object.freeze({ label: 'Paix', color: '#9AD0FF' }),
  Object.freeze({ label: 'Santé', color: '#6AD4A4' }),
  Object.freeze({ label: 'Amour', color: '#F0525E' }),
  Object.freeze({ label: 'Joie', color: '#F5CF76' }),
  Object.freeze({ label: 'Espoir', color: '#C6D4F2' }),
  Object.freeze({ label: 'Réussite', color: '#FF9F68' }),
]);

/**
 * @brief Palette principale des salves (blanc givre, rouge rubis, vert sapin, bleu ciel, champagne).
 * @type {ReadonlyArray<string>}
 */
export const FIREWORK_PALETTE = Object.freeze([
  '#F4F7FC',
  '#F0525E',
  '#2A7F62',
  '#9AD0FF',
  '#F5CF76',
  '#D93848',
]);

/**
 * @brief Durees en millisecondes de la sequence narrative en 5 actes.
 * @type {Readonly<{S1_GATHERING_MS: number, S2_RIFT_WISHES_MS: number, S3_DROP_SEVEN_MS: number, S4_GRAND_FINALE_MS: number, WISH_DURATION_MS: number}>}
 */
export const STAGE_TIMINGS = Object.freeze({
  S1_GATHERING_MS: 5200,
  S2_RIFT_WISHES_MS: 14700,
  S3_DROP_SEVEN_MS: 4600,
  S4_GRAND_FINALE_MS: 6200,
  WISH_DURATION_MS: 2100,
});

/**
 * @brief Plafonds de performance adaptatifs PC et mobile.
 * @type {Readonly<{maxDpr: number, mobileBreakpoint: number, mobileMaxParticles: number, desktopMaxParticles: number, mobileSnow: number, desktopSnow: number}>}
 */
export const PERF_LIMITS = Object.freeze({
  maxDpr: 2,
  mobileBreakpoint: 640,
  mobileMaxParticles: 820,
  desktopMaxParticles: 1550,
  mobileSnow: 42,
  desktopSnow: 88,
});

/**
 * @brief Couleurs de reference conformes a la doctrine chromatique 60/28/9/3.
 */
export const SCENE_COLORS = Object.freeze({
  nightDeep: '#060B18',
  nightMid: '#0E1A35',
  frostWhite: '#F4F7FC',
  frostMist: '#D6E0F0',
  pineDeep: '#144A39',
  pineLight: '#2A7F62',
  rubyDeep: '#D93848',
  rubyBright: '#F0525E',
  champagne: '#F5CF76',
});
