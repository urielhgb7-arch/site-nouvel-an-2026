/**
 * @file solar-cycle.js
 * @brief Cycle solaire et lunaire continu synchronise sur l'heure locale reelle du visiteur :
 *        - Aube (05h30-08h00) : horizon rose/ambre, soleil bas a l'est,
 *        - Jour d'hiver (08h00-16h30) : ciel bleu alpin lumineux, arc solaire haut, etoiles masquees,
 *        - Coucher de soleil (16h30-19h15) : horizon or/corail, soleil descendant derriere les sommets,
 *        - Crepuscule (19h15-20h30) : heure bleue cobalt, etoiles progressives,
 *        - Nuit (20h30-05h30) : ciel nocturne etoile, arc lunaire au-dessus du lac.
 */

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;
const lerpRgb = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const rgbHex = (c) => {
  const toH = (v) => Math.round(clamp01(v) * 255).toString(16).padStart(2, '0');
  return `#${toH(c[0])}${toH(c[1])}${toH(c[2])}`;
};

const KEYFRAMES = [
  { h: 0.0,  zenith: [0.014, 0.028, 0.064], horizon: [0.065, 0.115, 0.195], fog: [0.027, 0.058, 0.118], sunInt: 0.0,  hemiInt: 0.52, starAlpha: 0.85, twilight: 0.94, lightCol: [0.70, 0.80, 0.94] },
  { h: 5.5,  zenith: [0.022, 0.038, 0.090], horizon: [0.160, 0.180, 0.280], fog: [0.055, 0.085, 0.165], sunInt: 0.10, hemiInt: 0.58, starAlpha: 0.65, twilight: 0.82, lightCol: [0.78, 0.80, 0.96] },
  { h: 7.0,  zenith: [0.160, 0.290, 0.520], horizon: [0.920, 0.560, 0.420], fog: [0.460, 0.370, 0.420], sunInt: 1.05, hemiInt: 0.92, starAlpha: 0.10, twilight: 0.35, lightCol: [1.00, 0.78, 0.56] },
  { h: 9.0,  zenith: [0.220, 0.490, 0.850], horizon: [0.780, 0.890, 0.980], fog: [0.660, 0.780, 0.910], sunInt: 2.25, hemiInt: 1.52, starAlpha: 0.00, twilight: 0.00, lightCol: [1.00, 0.95, 0.84] },
  { h: 12.5, zenith: [0.200, 0.480, 0.860], horizon: [0.800, 0.910, 0.990], fog: [0.680, 0.800, 0.920], sunInt: 2.45, hemiInt: 1.62, starAlpha: 0.00, twilight: 0.00, lightCol: [1.00, 0.97, 0.90] },
  { h: 16.5, zenith: [0.190, 0.360, 0.640], horizon: [0.840, 0.660, 0.520], fog: [0.520, 0.480, 0.500], sunInt: 1.40, hemiInt: 1.08, starAlpha: 0.00, twilight: 0.18, lightCol: [1.00, 0.86, 0.64] },
  { h: 18.0, zenith: [0.100, 0.160, 0.340], horizon: [0.940, 0.440, 0.280], fog: [0.360, 0.220, 0.260], sunInt: 0.75, hemiInt: 0.76, starAlpha: 0.18, twilight: 0.52, lightCol: [1.00, 0.64, 0.42] },
  { h: 19.5, zenith: [0.036, 0.068, 0.175], horizon: [0.220, 0.240, 0.380], fog: [0.095, 0.120, 0.220], sunInt: 0.14, hemiInt: 0.60, starAlpha: 0.56, twilight: 0.78, lightCol: [0.74, 0.78, 0.94] },
  { h: 21.0, zenith: [0.014, 0.028, 0.064], horizon: [0.065, 0.115, 0.195], fog: [0.027, 0.058, 0.118], sunInt: 0.0,  hemiInt: 0.54, starAlpha: 0.85, twilight: 0.94, lightCol: [0.70, 0.80, 0.94] },
  { h: 24.0, zenith: [0.014, 0.028, 0.064], horizon: [0.065, 0.115, 0.195], fog: [0.027, 0.058, 0.118], sunInt: 0.0,  hemiInt: 0.52, starAlpha: 0.85, twilight: 0.94, lightCol: [0.70, 0.80, 0.94] },
];

/**
 * @brief Retourne l'heure decimale courante (0..24) ou une heure forcee.
 * @param {number|null|undefined} overrideHour Heure forcee (optionnelle, Labo Admin).
 * @return {number} Heure decimale [0, 24).
 */
export function resolveSolarHour(overrideHour) {
  if (typeof overrideHour === 'number' && Number.isFinite(overrideHour)) {
    return ((overrideHour % 24) + 24) % 24;
  }
  const now = new Date();
  return now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
}

/**
 * @brief Calcule l'etat solaire/lunaire complet (couleurs ciel, positions soleil/lune, etoiles, intensites).
 * @param {number|null|undefined} overrideHour Heure forcee (optionnelle).
 * @return {object} Etat atmospherique continu pret pour WebGL & Canvas 2D.
 */
export function computeSolarState(overrideHour = null) {
  const hour = resolveSolarHour(overrideHour);
  let a = KEYFRAMES[0];
  let b = KEYFRAMES[KEYFRAMES.length - 1];
  for (let i = 0; i < KEYFRAMES.length - 1; i += 1) {
    if (hour >= KEYFRAMES[i].h && hour <= KEYFRAMES[i + 1].h) {
      a = KEYFRAMES[i];
      b = KEYFRAMES[i + 1];
      break;
    }
  }
  const span = Math.max(0.0001, b.h - a.h);
  const t = clamp01((hour - a.h) / span);
  const st = t * t * (3 - 2 * t);

  const zenith = lerpRgb(a.zenith, b.zenith, st);
  const horizon = lerpRgb(a.horizon, b.horizon, st);
  const fog = lerpRgb(a.fog, b.fog, st);
  const lightCol = lerpRgb(a.lightCol, b.lightCol, st);
  const sunInt = lerp(a.sunInt, b.sunInt, st);
  const hemiInt = lerp(a.hemiInt, b.hemiInt, st);
  const starAlpha = lerp(a.starAlpha, b.starAlpha, st);
  const twilight = lerp(a.twilight, b.twilight, st);

  // Arc solaire reel : lever ~06h30 (est, droite), zenit ~12h30, coucher ~18h30 (ouest, gauche)
  const dayT = (hour - 6.5) / 12.0; // 0 lever -> 0.5 midi -> 1 coucher
  const sunAngle = Math.PI * clamp01(dayT);
  const sunVisible = hour >= 5.7 && hour <= 19.3;
  const sunX = 36 - Math.cos(Math.PI * dayT) * -42;
  const sunElev = Math.sin(sunAngle);
  const sunPos = {
    x: 4 + Math.cos(sunAngle) * 44,
    y: -6 + Math.sin(Math.max(-0.18, Math.min(Math.PI + 0.18, Math.PI * dayT))) * 34,
    z: -62,
  };
  if (hour < 6.5) sunPos.y = -4 + (hour - 5.7) * 5.2;
  else if (hour > 18.5) sunPos.y = -4 + (19.3 - hour) * 5.2;
  else sunPos.y = 4.0 + sunElev * 24.5;

  // Arc lunaire nocturne (oppose au soleil)
  const nightHour = hour < 12 ? hour + 24 : hour;
  const nightT = clamp01((nightHour - 18.5) / 12.0);
  const moonAngle = Math.PI * nightT;
  const moonPos = {
    x: 4 - Math.cos(moonAngle) * 32,
    y: Math.max(-4, 4.5 + Math.sin(moonAngle) * 20.0),
    z: -64,
  };

  const label = hour >= 6.0 && hour < 8.5
    ? 'Aube'
    : hour >= 8.5 && hour < 16.5
      ? 'Jour'
      : hour >= 16.5 && hour < 19.5
        ? 'Coucher'
        : hour >= 19.5 && hour < 20.8
          ? 'Crépuscule'
          : 'Nuit';

  return {
    hour,
    label,
    zenith,
    horizon,
    fog,
    lightCol,
    zenithHex: rgbHex(zenith),
    horizonHex: rgbHex(horizon),
    fogHex: rgbHex(fog),
    sunInt,
    hemiInt,
    starAlpha,
    twilight,
    sunVisible,
    sunPos,
    moonPos,
    moonAlpha: clamp01((twilight - 0.35) / 0.45),
    sunX,
  };
}
