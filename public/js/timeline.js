/**
 * @file timeline.js
 * @brief Machine a etats pure de la sequence 3D Nouvel An 2027 (5 actes S1 -> S5).
 */

import { WISHES, STAGE_TIMINGS } from './config.js';

const S1_END = STAGE_TIMINGS.S1_GATHERING_MS;
const S2_END = S1_END + STAGE_TIMINGS.S2_RIFT_WISHES_MS;
const S3_END = S2_END + STAGE_TIMINGS.S3_DROP_SEVEN_MS;
const S4_END = S3_END + STAGE_TIMINGS.S4_GRAND_FINALE_MS;

/**
 * @brief Borne une valeur numerique entre min et max.
 * @param {number} v Valeur brute.
 * @param {number} min Borne inferieure.
 * @param {number} max Borne superieure.
 * @return {number} Valeur bornee.
 */
export function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

/**
 * @brief Determine l'acte courant selon le temps ecoule en millisecondes.
 * @param {number} elapsedMs Temps ecoule depuis le lancement.
 * @return {'S1_GATHERING'|'S2_RIFT_WISHES'|'S3_DROP_SEVEN'|'S4_GRAND_FINALE'|'S5_EPILOGUE'} Identifiant d'acte.
 */
export function getStageForTime(elapsedMs) {
  const t = Math.max(0, elapsedMs);
  if (t < S1_END) return 'S1_GATHERING';
  if (t < S2_END) return 'S2_RIFT_WISHES';
  if (t < S3_END) return 'S3_DROP_SEVEN';
  if (t < S4_END) return 'S4_GRAND_FINALE';
  return 'S5_EPILOGUE';
}

/**
 * @brief Retourne l'index du voeu actif pendant S2_RIFT_WISHES (-1 hors acte 2).
 * @param {number} elapsedMs Temps ecoule en millisecondes.
 * @return {number} Index 0..WISHES.length-1 ou -1.
 */
export function getWishIndexForTime(elapsedMs) {
  if (getStageForTime(elapsedMs) !== 'S2_RIFT_WISHES') return -1;
  const idx = Math.floor((elapsedMs - S1_END) / STAGE_TIMINGS.WISH_DURATION_MS);
  return Math.min(WISHES.length - 1, Math.max(0, idx));
}

/**
 * @brief Calcule l'ouverture [0, 1] de la fissure spatio-temporelle (ouverte en S2, refermee fin S3).
 * @param {number} elapsedMs Temps ecoule en millisecondes.
 * @return {number} Intensite d'ouverture [0, 1].
 */
export function getRiftProgress(elapsedMs) {
  if (elapsedMs < S1_END || elapsedMs >= S4_END) return 0;
  if (elapsedMs < S2_END) {
    const u = clamp((elapsedMs - S1_END) / 1400, 0, 1);
    return u * u * (3 - 2 * u);
  }
  if (elapsedMs < S3_END) {
    const u = clamp((elapsedMs - S2_END) / STAGE_TIMINGS.S3_DROP_SEVEN_MS, 0, 1);
    return 1 - u * 0.72;
  }
  return Math.max(0, 0.28 * (1 - clamp((elapsedMs - S3_END) / 1800, 0, 1)));
}

/**
 * @brief Progression [0, 1] de l'effacement du chiffre 6 lors de l'Acte 3.
 * @param {number} elapsedMs Temps ecoule en millisecondes.
 * @return {number} 0 avant S3, 1 apres effacement.
 */
export function getSixFadeProgress(elapsedMs) {
  if (elapsedMs <= S2_END) return 0;
  return clamp((elapsedMs - S2_END) / (STAGE_TIMINGS.S3_DROP_SEVEN_MS * 0.52), 0, 1);
}

/**
 * @brief Progression [0, 1] de la chute celeste du chiffre 7 lors de l'Acte 3.
 * @param {number} elapsedMs Temps ecoule en millisecondes.
 * @return {number} 0 avant S3, 1 une fois emboite dans 2027.
 */
export function getSevenDropProgress(elapsedMs) {
  if (elapsedMs <= S2_END) return 0;
  return clamp((elapsedMs - S2_END - 350) / (STAGE_TIMINGS.S3_DROP_SEVEN_MS * 0.62), 0, 1);
}

/**
 * @brief Calcule l'opacite [0, 0.88] du flash blanc chaud lors du grand bouquet final (S4).
 * @param {number} elapsedMs Temps ecoule en millisecondes.
 * @param {boolean} reducedMotion Si true, coupe totalement le flash lumineux.
 * @return {number} Opacite du flash [0, 0.88].
 */
export function getFinaleFlashAlpha(elapsedMs, reducedMotion) {
  if (reducedMotion || elapsedMs < S3_END || elapsedMs >= S4_END) return 0;
  const local = elapsedMs - S3_END;
  // Montee de la grosse boule : 0..2700ms, explosion aveuglante : 2700..6200ms
  const peakAt = 2900;
  if (local < 2650) return 0;
  if (local < peakAt) {
    const u = clamp((local - 2650) / (peakAt - 2650), 0, 1);
    return u * u * 0.86;
  }
  const decay = clamp((local - peakAt) / 2600, 0, 1);
  return 0.86 * Math.pow(1 - decay, 2.2);
}

/**
 * @brief Retourne la progression locale [0, 1] dans la sequence finale (S4) pour la grosse boule.
 * @param {number} elapsedMs Temps ecoule en millisecondes.
 * @return {{shellProgress: number, burstProgress: number}} Progression montee et explosion.
 */
export function getFinaleMetrics(elapsedMs) {
  if (elapsedMs < S3_END) return { shellProgress: 0, burstProgress: 0 };
  const local = elapsedMs - S3_END;
  return {
    shellProgress: clamp((local - 900) / 1750, 0, 1),
    burstProgress: clamp((local - 2650) / 3400, 0, 1),
  };
}

/**
 * @brief Cree l'etat initial de lecture.
 * @param {{snowEnabled?: boolean, reducedMotion?: boolean}} [opts] Options initiales.
 * @return {{stage: string, elapsedMs: number, snowEnabled: boolean, reducedMotion: boolean}} Etat initial.
 */
export function createPlaybackState(opts = {}) {
  const reducedMotion = Boolean(opts.reducedMotion);
  return {
    stage: reducedMotion ? 'S5_EPILOGUE' : 'S1_GATHERING',
    elapsedMs: reducedMotion ? S4_END : 0,
    snowEnabled: opts.snowEnabled !== false,
    reducedMotion,
  };
}

/**
 * @brief Inverse l'etat d'affichage de la neige sans perturber la timeline.
 * @param {{stage: string, elapsedMs: number, snowEnabled: boolean, reducedMotion: boolean}} state Etat courant.
 * @return {{stage: string, elapsedMs: number, snowEnabled: boolean, reducedMotion: boolean}} Nouvel etat.
 */
export function toggleSnow(state) {
  return { ...state, snowEnabled: !state.snowEnabled };
}

/**
 * @brief Reinitialise proprement la sequence vers S1_GATHERING (ou S5_EPILOGUE en mouvement reduit).
 * @param {{snowEnabled: boolean, reducedMotion: boolean}} state Etat courant.
 * @return {{stage: string, elapsedMs: number, snowEnabled: boolean, reducedMotion: boolean}} Etat reinitialise.
 */
export function replayState(state) {
  const reduced = Boolean(state.reducedMotion);
  return {
    stage: reduced ? 'S5_EPILOGUE' : 'S1_GATHERING',
    elapsedMs: reduced ? S4_END : 0,
    snowEnabled: Boolean(state.snowEnabled),
    reducedMotion: reduced,
  };
}

export const TIMELINE_BOUNDS = Object.freeze({ S1_END, S2_END, S3_END, S4_END });
