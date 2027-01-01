/**
 * @file scene-3d-2027.js
 * @brief Moteur 3D WebGL niveau Awwwards « Veillée au Lac 2027 » :
 *        - Eau de nuit quasi-noire par REFLEXION PLANAIRE REELLE (WebGLRenderTarget miroir) + Fresnel rasant,
 *          3 cartes de normales multi-echelles non orthogonales, rides fines pres de la rive courbe organique,
 *          neige mouillee assombrie, lisere de glace fine, trainées verticales brisees des lanternes,
 *          sillage en V, anneaux d'interference au toucher, brume basse et flash complet des feux d'artifice,
 *        - Lanternes en papier de riz (armature bambou visible, flamme interne vacillante) + 220 points lointains,
 *        - Ponton bois + 3 personnages animes proches (2 adultes + 1 enfant, gestuelle complete + buee de respiration),
 *        - Nettoyage strict objet par objet de scene-nouvel-an.glb (zéro cadeau flottant, zéro pierre sur l'eau),
 *        - Feux d'artifice physiques 7 types + fumee + flash + ecriture en etincelles (« 2026 -> 2027 » & prenom).
 */

import * as THREE from '../vendor/three/three.module.min.js';
import { GLTFLoader } from '../vendor/three/loaders/GLTFLoader.js';
import { createFireworksPhysics } from './fireworks-engine.js';
import { computeSolarState } from './solar-cycle.js';

const LAKE_Y = -0.14;
// Coordonnee X exacte ou s'arrete la derniere planche du ponton (-0.35 + (-2.2 + 13*0.36) + 0.16)
const PIER_END_X = 2.29;

/**
 * @brief Texture granite/neige alpine tileable (strates rocheuses, couloirs enneiges et micro-relief).
 * @return {THREE.CanvasTexture} Texture albedo + bumpMap haute definition pour le massif alpin.
 */
function createAlpineRockTexture() {
  const size = 512;
  const cvs = document.createElement('canvas');
  cvs.width = size;
  cvs.height = size;
  const ctx = cvs.getContext('2d');
  ctx.fillStyle = '#5a687c';
  ctx.fillRect(0, 0, size, size);

  // Strates diagonales de granit & schiste alpin
  for (let i = 0; i < 48; i += 1) {
    const y = (i / 48) * size;
    const h = 4 + (i % 5) * 4;
    const shade = 68 + ((i * 37) % 52);
    ctx.fillStyle = `rgba(${shade - 10}, ${shade}, ${shade + 14}, 0.42)`;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y + ((i % 2 === 0 ? 1 : -1) * 18));
    ctx.lineTo(size, y + h + ((i % 2 === 0 ? 1 : -1) * 18));
    ctx.lineTo(0, y + h);
    ctx.closePath();
    ctx.fill();
  }
  // Failles verticales / couloirs rocheux sombres + aretes givrees
  for (let i = 0; i < 95; i += 1) {
    const x = (i * 83) % size;
    const y = (i * 41) % size;
    const w = 3 + (i % 7) * 3;
    const h = 36 + (i % 5) * 28;
    const isSnow = i % 3 === 0;
    ctx.fillStyle = isSnow
      ? 'rgba(232, 242, 255, 0.36)'
      : 'rgba(18, 24, 34, 0.48)';
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(((i % 7) - 3) * 0.08);
    ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
    ctx.restore();
  }
  // Micro-grain mineral de roche
  for (let i = 0; i < 1600; i += 1) {
    const px = (i * 97 + (i * i) % 53) % size;
    const py = (i * 61 + (i * 19) % 47) % size;
    const bright = i % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(10,14,22,0.22)';
    ctx.fillStyle = bright;
    ctx.fillRect(px, py, 2, 2);
  }
  const tex = new THREE.CanvasTexture(cvs);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 2.6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * @brief Micro-texture de laine tissee ultra-mate pour supprimer tout reflet plastique sur les manteaux.
 * @return {THREE.CanvasTexture} BumpMap de tissu hivernal.
 */
function createWoolFabricTexture() {
  const size = 128;
  const cvs = document.createElement('canvas');
  cvs.width = size;
  cvs.height = size;
  const ctx = cvs.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const weave = ((x + y) % 4 === 0) ? 18 : -16;
      const g = Math.max(0, Math.min(255, 128 + weave + (((x * 13 + y * 29) % 15) - 7)));
      ctx.fillStyle = `rgb(${g},${g},${g})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(cvs);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

/**
 * @brief Texture organique d'une petite flaque humide + plaque de glace fine craquelee sur le lac.
 * @return {THREE.CanvasTexture} Texture transparente d'impact de boule de neige.
 */
function createIcePatchTexture() {
  const size = 256;
  const cvs = document.createElement('canvas');
  cvs.width = size;
  cvs.height = size;
  const ctx = cvs.getContext('2d');
  const mid = size * 0.5;

  // Flaque foncee humide (cercle externe irise)
  const puddle = ctx.createRadialGradient(mid, mid, size * 0.14, mid, mid, size * 0.48);
  puddle.addColorStop(0.0, 'rgba(195, 224, 248, 0.72)');
  puddle.addColorStop(0.42, 'rgba(155, 198, 232, 0.52)');
  puddle.addColorStop(0.70, 'rgba(34, 58, 86, 0.34)');
  puddle.addColorStop(1.0, 'rgba(12, 24, 38, 0)');
  ctx.fillStyle = puddle;
  ctx.beginPath();
  ctx.arc(mid, mid, size * 0.48, 0, Math.PI * 2);
  ctx.fill();

  // Plaque de glace irreguliere (polygone givre translucide)
  ctx.save();
  ctx.beginPath();
  const lobes = 14;
  for (let i = 0; i <= lobes; i += 1) {
    const a = (i / lobes) * Math.PI * 2;
    const r = size * (0.22 + 0.08 * Math.sin(a * 3.0 + 0.5) + 0.04 * Math.cos(a * 5.0));
    const px = mid + Math.cos(a) * r;
    const py = mid + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  const iceGrad = ctx.createRadialGradient(mid - 14, mid - 12, 6, mid, mid, size * 0.32);
  iceGrad.addColorStop(0, 'rgba(244, 250, 255, 0.88)');
  iceGrad.addColorStop(0.55, 'rgba(196, 226, 248, 0.68)');
  iceGrad.addColorStop(1, 'rgba(122, 166, 206, 0.44)');
  ctx.fillStyle = iceGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(235, 246, 255, 0.76)';
  ctx.lineWidth = 2.0;
  ctx.stroke();

  // Fines craquelures cristallines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 1.2;
  for (let k = 0; k < 7; k += 1) {
    const ang = k * 0.92 + 0.25;
    ctx.beginPath();
    ctx.moveTo(mid + Math.cos(ang) * 4, mid + Math.sin(ang) * 4);
    ctx.lineTo(mid + Math.cos(ang + 0.14) * 28, mid + Math.sin(ang + 0.14) * 28);
    ctx.lineTo(mid + Math.cos(ang - 0.1) * 52, mid + Math.sin(ang - 0.1) * 52);
    ctx.stroke();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * @brief Genere une texture Canvas procedurale (nuage/brume, etincelle, halo lanterne, astre, starburst optique).
 * @param {'mist'|'spark'|'lantern'|'celestial'|'smoke'|'flare'} kind Type de sprite.
 * @return {THREE.CanvasTexture} Texture Three.js.
 */
function createSoftSprite(kind) {
  const size = kind === 'flare' ? 256 : (kind === 'mist' || kind === 'celestial' || kind === 'smoke' ? 128 : 64);
  const cvs = document.createElement('canvas');
  cvs.width = size;
  cvs.height = size;
  const ctx = cvs.getContext('2d');
  const mid = size * 0.5;
  const grad = ctx.createRadialGradient(mid, mid, 2, mid, mid, mid);

  if (kind === 'flare') {
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.14, 'rgba(255, 252, 240, 0.85)');
    grad.addColorStop(0.36, 'rgba(255, 244, 214, 0.28)');
    grad.addColorStop(1, 'rgba(255, 244, 214, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    // 6 rayons optiques de diffraction comme sur les videos de feux d'artifice
    ctx.save();
    ctx.translate(mid, mid);
    for (let k = 0; k < 3; k += 1) {
      ctx.save();
      ctx.rotate((k * Math.PI) / 3 + 0.18);
      const sg = ctx.createLinearGradient(-mid * 0.96, 0, mid * 0.96, 0);
      sg.addColorStop(0, 'rgba(255,255,255,0)');
      sg.addColorStop(0.38, 'rgba(255,255,255,0.22)');
      sg.addColorStop(0.5, 'rgba(255,255,255,0.96)');
      sg.addColorStop(0.62, 'rgba(255,255,255,0.22)');
      sg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(-mid * 0.96, -2.4, mid * 1.92, 4.8);
      ctx.restore();
    }
    ctx.restore();
    const flareTex = new THREE.CanvasTexture(cvs);
    flareTex.colorSpace = THREE.SRGBColorSpace;
    return flareTex;
  }

  if (kind === 'mist') {
    grad.addColorStop(0, 'rgba(182, 204, 228, 0.34)');
    grad.addColorStop(0.55, 'rgba(128, 152, 184, 0.14)');
    grad.addColorStop(1, 'rgba(8, 16, 28, 0)');
  } else if (kind === 'smoke') {
    grad.addColorStop(0, 'rgba(195, 205, 222, 0.32)');
    grad.addColorStop(0.5, 'rgba(110, 122, 146, 0.14)');
    grad.addColorStop(1, 'rgba(20, 26, 38, 0)');
  } else if (kind === 'lantern') {
    grad.addColorStop(0, 'rgba(255, 245, 210, 0.96)');
    grad.addColorStop(0.28, 'rgba(255, 178, 72, 0.46)');
    grad.addColorStop(1, 'rgba(255, 110, 24, 0)');
  } else if (kind === 'celestial') {
    grad.addColorStop(0, 'rgba(255, 255, 248, 0.96)');
    grad.addColorStop(0.32, 'rgba(220, 236, 255, 0.45)');
    grad.addColorStop(1, 'rgba(140, 180, 240, 0)');
  } else {
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.3, 'rgba(255, 235, 185, 0.72)');
    grad.addColorStop(1, 'rgba(255, 170, 68, 0)');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * @brief Texture botanique alpha-cutout ultra-mate de rameau d'epicea enneige.
 * @return {THREE.CanvasTexture} Texture transparente d'aiguilles.
 */
function createPineFrondTexture() {
  const S = 256;
  const cvs = document.createElement('canvas');
  cvs.width = S;
  cvs.height = S;
  const ctx = cvs.getContext('2d');
  ctx.strokeStyle = '#2a1d14';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(S * 0.5, S * 0.98);
  ctx.lineTo(S * 0.5, S * 0.08);
  ctx.stroke();

  const colors = ['#0c2018', '#143326', '#1c4634', '#245842', '#173c2c'];
  let seed = 7319;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let row = 0; row < 17; row += 1) {
    const u = row / 16;
    const baseY = S * (0.91 - u * 0.80);
    const span = S * (0.45 * Math.pow(1 - u * 0.78, 0.70) + 0.06);
    for (const side of [-1, 1]) {
      const tipX = S * 0.5 + side * span * (0.86 + rnd() * 0.18);
      const tipY = baseY - (12 + rnd() * 14) * (1 - u * 0.42);
      for (let n = 0; n < 20; n += 1) {
        const nu = n / 19;
        const ax = S * 0.5 + (tipX - S * 0.5) * nu;
        const ay = baseY + (tipY - baseY) * nu;
        for (const ns of [-1, 1]) {
          const len = (11 + rnd() * 13) * (1 - nu * 0.34);
          const ang = Math.atan2(tipY - baseY, tipX - S * 0.5) + ns * (0.50 + rnd() * 0.44);
          ctx.strokeStyle = colors[Math.floor(rnd() * colors.length)];
          ctx.lineWidth = 2.1 + rnd() * 0.9;
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(ax + Math.cos(ang) * len, ay + Math.sin(ang) * len);
          ctx.stroke();
          // Coussins de neige blanc-glacier poses sur le dessus des rameaux (reference photo)
          if (rnd() > 0.38 && nu < 0.92) {
            ctx.strokeStyle = `rgba(232, 241, 252, ${(0.56 + rnd() * 0.40).toFixed(2)})`;
            ctx.lineWidth = 1.9 + rnd() * 1.1;
            ctx.beginPath();
            ctx.moveTo(ax + Math.cos(ang) * len * 0.2, ay + Math.sin(ang) * len * 0.2 - 1.2);
            ctx.lineTo(ax + Math.cos(ang) * len * 0.92, ay + Math.sin(ang) * len * 0.92 - 1.2);
            ctx.stroke();
          }
        }
      }
    }
  }
  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * @brief Genere la silhouette courbe organique de la rive X(z) entre neige et lac (zero arête droite !).
 * @param {number} z Coordonnee Z monde.
 * @return {number} Coordonnee X du bord de l'eau.
 */
export function shorelineXAtZ(z) {
  return -0.55
    + Math.sin(z * 0.24 + 0.6) * 1.15
    + Math.cos(z * 0.53 - 0.8) * 0.58
    + Math.sin(z * 1.07 + 1.4) * 0.24
    + Math.max(0, (-z - 16) * -0.14);
}

/**
 * @brief Source unique de verite altimetrique de la berge neigeuse gauche (incluant la plateforme de l'abri).
 * @param {number} wx Coordonnee X monde.
 * @param {number} z Coordonnee Z monde.
 * @return {number} Hauteur Y exacte du sol enneige ou du fond proche.
 */
function shoreYAt(wx, z) {
  const bankX = shorelineXAtZ(z);
  const d = wx - bankX;
  let wy;
  if (d < -1.2) {
    wy = LAKE_Y + 0.22 + Math.sin(wx * 0.25 + z * 0.18) * 0.18 + Math.min(1.8, (-d - 1.2) * 0.08);
  } else if (d < 0.08) {
    const k = (d + 1.2) / 1.28;
    wy = LAKE_Y + 0.22 + (0.012 - 0.22) * k * k;
  } else if (d < 0.34) {
    wy = LAKE_Y + 0.008;
  } else {
    wy = LAKE_Y - (d - 0.34) * 0.48;
  }
  // Plateforme nivelee sous l'abri bois (-4.35, -2.5) et depart du ponton : zero neige dans le plancher !
  const pdx = Math.max(0, Math.abs(wx - (-4.35)) - 2.6);
  const pdz = Math.max(0, Math.abs(z - (-2.5)) - 2.35);
  const pDist = Math.hypot(pdx, pdz);
  if (pDist < 1.5 && d < 0.1) {
    const blend = Math.max(0, Math.min(1, pDist / 1.5));
    const smooth = blend * blend * (3 - 2 * blend);
    wy = 0.08 + (wy - 0.08) * smooth;
  }
  return wy;
}

/**
 * @brief Cree un epicea boreal botanique ultra-mat.
 * @param {THREE.Material} frondMat Materiau aiguilles alpha-cutout.
 * @param {THREE.Material} barkMat Materiau ecorce mate.
 * @param {number} seed Graine deterministe.
 * @return {THREE.Group} Arbre.
 */
function buildBotanicalSpruce(frondMat, barkMat, seed) {
  let s = seed;
  const rnd = () => {
    s = (s * 48271) % 2147483647;
    return (s - 1) / 2147483646;
  };
  const g = new THREE.Group();
  const h = 6.2 + rnd() * 2.3;
  // Tronc legerement courbe et incline par le vent dominant (jamais un baton droit !)
  const leanX = 0.28 + rnd() * 0.48;
  const leanZ = (rnd() - 0.5) * 0.34;
  const curvePts = [
    new THREE.Vector3(0, -0.85, 0),
    new THREE.Vector3(leanX * 0.14 + (rnd() - 0.5) * 0.16, h * 0.28, leanZ * 0.25),
    new THREE.Vector3(leanX * 0.48 + (rnd() - 0.5) * 0.22, h * 0.62, leanZ * 0.62),
    new THREE.Vector3(leanX, h, leanZ),
  ];
  const trunkCurve = new THREE.CatmullRomCurve3(curvePts);
  const trunkGeo = new THREE.TubeGeometry(trunkCurve, 12, 0.18, 7, false);
  // Effiler le tronc vers la cime
  const tp = trunkGeo.attributes.position;
  for (let i = 0; i < tp.count; i += 1) {
    const ty = tp.getY(i);
    const u = Math.min(1, Math.max(0, ty / h));
    const ctr = trunkCurve.getPoint(u);
    const taper = 1.38 * (1 - u * 0.72);
    tp.setXYZ(i, ctr.x + (tp.getX(i) - ctr.x) * taper, ty, ctr.z + (tp.getZ(i) - ctr.z) * taper);
  }
  trunkGeo.computeVertexNormals();
  g.add(new THREE.Mesh(trunkGeo, barkMat));

  const boughs = [];
  const boughGeo = new THREE.PlaneGeometry(1.0, 1.0, 2, 4);
  boughGeo.translate(0, 0.46, 0);
  // Courbure 3D naturelle vers le bas sous le poids de la neige (plus jamais de planches plates)
  const bp = boughGeo.attributes.position;
  for (let i = 0; i < bp.count; i += 1) {
    const bu = Math.max(0, bp.getY(i));
    const bx = bp.getX(i);
    bp.setZ(i, -bu * bu * 0.26 - Math.abs(bx) * 0.06);
  }
  boughGeo.computeVertexNormals();
  for (let t = 0; t < 16; t += 1) {
    const u = t / 15;
    const pt = trunkCurve.getPoint(Math.min(0.985, 0.08 + u * 0.90));
    const reach = (2.38 * Math.pow(1 - u * 0.80, 0.72) + 0.38) * (0.88 + rnd() * 0.24);
    const count = Math.max(5, Math.round(9 - u * 3.8));
    const phase = t * 2.39996 + rnd() * 0.4;
    for (let k = 0; k < count; k += 1) {
      const m = new THREE.Mesh(boughGeo, frondMat);
      m.position.set(pt.x, pt.y, pt.z);
      m.scale.set(reach * 0.96, reach, reach * 0.78);
      m.rotation.order = 'YXZ';
      const az = phase + (k / count) * Math.PI * 2 + (rnd() - 0.5) * 0.28;
      const baseRotX = Math.PI * 0.64 + (1 - u) * 0.14 + (rnd() - 0.5) * 0.08;
      const baseRotZ = (rnd() - 0.5) * 0.08;
      m.rotation.set(baseRotX, az, baseRotZ);
      g.add(m);
      boughs.push({
        mesh: m,
        baseRotX,
        baseRotY: az,
        baseRotZ,
        u,
        az,
        phase: rnd() * Math.PI * 2,
      });
    }
  }
  g.userData = {
    baseLeanZ: -(0.008 + rnd() * 0.012),
    baseLeanX: (rnd() - 0.5) * 0.010,
    windPhase: rnd() * Math.PI * 2,
    stiffness: 0.75 + rnd() * 0.55,
    boughs,
  };
  return g;
}

/**
 * @brief Construit la rive organique courbe + toile de neige interactive qu'on peut pousser/rassembler.
 * @return {{ group: THREE.Group, snowMesh: THREE.Mesh, pushSnowAt: (wx: number, wz: number, dx: number, dz: number) => void, clearSnow: () => void }}
 */
function buildOrganicShoreline() {
  const group = new THREE.Group();

  // Toile interactive de deplacement de neige (creux sombre + bourrelets clairs rassembles)
  const snowCvs = document.createElement('canvas');
  snowCvs.width = 512;
  snowCvs.height = 512;
  const sCtx = snowCvs.getContext('2d');
  sCtx.fillStyle = '#808080';
  sCtx.fillRect(0, 0, 512, 512);
  const snowOverlayTex = new THREE.CanvasTexture(snowCvs);
  snowOverlayTex.colorSpace = THREE.SRGBColorSpace;

  // Terrain neige courbe qui descend doucement sous l'eau (evite toute arête droite !)
  const geo = new THREE.PlaneGeometry(24, 58, 36, 84);
  geo.rotateX(-Math.PI * 0.5);
  const pos = geo.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const drySnow = new THREE.Color('#7f93aa');
  const wetSnow = new THREE.Color('#1d2836');
  const iceRim = new THREE.Color('#88aac4');
  const darkBank = new THREE.Color('#0c121a');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i += 1) {
    const lx = pos.getX(i); // [-12..12]
    const z = pos.getZ(i) - 10;
    const bankX = shorelineXAtZ(z);
    // Remap horizontal so lx = +12 extends gently beneath water near bankX + 1.8
    const u = (lx + 12) / 24;
    const wx = THREE.MathUtils.lerp(bankX - 15.5, bankX + 2.0, u);
    const distFromBank = wx - bankX;
    const wy = shoreYAt(wx, z);
    if (distFromBank < -1.2) {
      tmp.copy(drySnow);
    } else if (distFromBank < 0.08) {
      const k = (distFromBank + 1.2) / 1.28;
      tmp.copy(drySnow).lerp(wetSnow, k * 0.92);
    } else if (distFromBank < 0.34) {
      tmp.copy(wetSnow).lerp(iceRim, 0.52);
    } else {
      tmp.copy(darkBank);
    }
    pos.setXYZ(i, wx, wy, z);
    cols[i * 3] = tmp.r;
    cols[i * 3 + 1] = tmp.g;
    cols[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.computeVertexNormals();

  const bankMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.04,
    envMapIntensity: 0.16,
  });
  // Overlay tres subtil pour les sillons creuses dans la neige (zero tache blanche opaque !)
  const snowOverlayMat = new THREE.MeshBasicMaterial({
    map: snowOverlayTex,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  sCtx.clearRect(0, 0, 512, 512);
  snowOverlayTex.needsUpdate = true;

  const snowMesh = new THREE.Mesh(geo, bankMat);
  const snowOverlayMesh = new THREE.Mesh(geo, snowOverlayMat);
  snowOverlayMesh.position.y = 0.012;
  group.add(snowMesh, snowOverlayMesh);

  let snowFadeTick = 0;
  const pushSnowAt = (wx, wz) => {
    const bankX = shorelineXAtZ(wz);
    const u = (wx - (bankX - 15.5)) / 17.5;
    const v = (wz + 39) / 58;
    if (u < 0 || u > 1 || v < 0 || v > 1) return;
    const cx = u * 512;
    const cy = v * 512;
    // Sillon realiste bleu-gris creuse dans la poudre (pas de tache blanche plate !)
    const groove = sCtx.createRadialGradient(cx, cy, 1, cx, cy, 8);
    groove.addColorStop(0, 'rgba(18, 30, 50, 0.36)');
    groove.addColorStop(0.55, 'rgba(28, 46, 72, 0.16)');
    groove.addColorStop(1, 'rgba(28, 46, 72, 0)');
    sCtx.fillStyle = groove;
    sCtx.beginPath();
    sCtx.arc(cx, cy, 8, 0, Math.PI * 2);
    sCtx.fill();
    snowOverlayTex.needsUpdate = true;
  };

  const fadeSnowTrails = () => {
    snowFadeTick += 1;
    if (snowFadeTick % 12 !== 0) return;
    sCtx.save();
    sCtx.globalCompositeOperation = 'destination-out';
    sCtx.fillStyle = 'rgba(0, 0, 0, 0.025)';
    sCtx.fillRect(0, 0, 512, 512);
    sCtx.restore();
    snowOverlayTex.needsUpdate = true;
  };

  const clearSnow = () => {
    sCtx.clearRect(0, 0, 512, 512);
    snowOverlayTex.needsUpdate = true;
  };

  // Rochers sombres mouilles strictement ancres sur la ligne de berge + galets immerges visibles sous l'eau claire !
  const rockMat = new THREE.MeshStandardMaterial({ color: '#1b222c', roughness: 0.68, metalness: 0.05, envMapIntensity: 0.22 });
  const wetPebbleMat = new THREE.MeshStandardMaterial({ color: '#19202a', roughness: 0.34, metalness: 0.08, envMapIntensity: 0.36 });
  const warmStoneMat = new THREE.MeshStandardMaterial({ color: '#2b2926', roughness: 0.42, metalness: 0.06, envMapIntensity: 0.30 });
  const snowCapMat = new THREE.MeshStandardMaterial({ color: '#8ea4bd', roughness: 0.94, metalness: 0.0, envMapIntensity: 0.12 });
  const rockGeo = new THREE.DodecahedronGeometry(0.42, 1);
  const pebbleGeo = new THREE.IcosahedronGeometry(0.22, 1);

  const rockZs = [-16.2, -14.2, -12.1, -9.8, -7.8, -5.6, -4.1, -1.6, 0.4, 2.1, 3.6, 5.2, 6.4];
  rockZs.forEach((rz, idx) => {
    const bx = shorelineXAtZ(rz) - 0.34 - (idx % 3) * 0.36;
    const sc = 0.62 + (idx % 4) * 0.24;
    const by = Math.max(LAKE_Y - 0.02, shoreYAt(bx, rz) - 0.06);
    const rMesh = new THREE.Mesh(rockGeo, idx % 3 === 0 ? warmStoneMat : rockMat);
    rMesh.scale.set(sc * 1.28, sc * 0.56, sc * 0.96);
    rMesh.position.set(bx, by, rz);
    rMesh.rotation.set(idx * 0.4, idx * 1.2, 0.1);
    group.add(rMesh);

    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.46), snowCapMat);
    cap.scale.set(sc * 1.16, sc * 0.34, sc * 0.86);
    cap.position.set(bx - 0.04, by + 0.12 * sc, rz);
    group.add(cap);
  });

  // 48 galets de riviere sombres & lisses strictement immerges sous les hauts-fonds pres de la rive
  let pSeed = 4099;
  const pRnd = () => {
    pSeed = (pSeed * 16807) % 2147483647;
    return (pSeed - 1) / 2147483646;
  };
  for (let i = 0; i < 48; i += 1) {
    const pz = -16.5 + pRnd() * 24.5;
    const distOut = -0.15 + pRnd() * 1.15;
    const px = shorelineXAtZ(pz) + distOut;
    const sx = 0.28 + pRnd() * 0.52;
    const sy = 0.10 + pRnd() * 0.14;
    const sz = 0.26 + pRnd() * 0.48;
    const pm = new THREE.Mesh(pebbleGeo, i % 3 === 0 ? warmStoneMat : wetPebbleMat);
    pm.scale.set(sx, sy, sz);
    const depth = Math.max(0.08, distOut * 0.16 + 0.06);
    pm.position.set(px, LAKE_Y - depth, pz);
    pm.rotation.set(pRnd() * 0.35, pRnd() * Math.PI * 2, pRnd() * 0.35);
    group.add(pm);
  }

  return { group, snowMesh, pushSnowAt, fadeSnowTrails, clearSnow };
}

/**
 * @brief Genere une texture procedurale de bois alpin patine (veines, noeuds et variations naturelles).
 * @return {THREE.CanvasTexture} Texture bois mat realiste.
 */
function createWeatheredWoodTexture() {
  const cvs = document.createElement('canvas');
  cvs.width = 256;
  cvs.height = 256;
  const ctx = cvs.getContext('2d');
  ctx.fillStyle = '#5c4635';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const tone = 68 + Math.sin(y * 0.17) * 10 + Math.cos(y * 0.53) * 6;
    ctx.fillStyle = `rgb(${Math.round(tone + 18)}, ${Math.round(tone + 2)}, ${Math.round(tone - 14)})`;
    ctx.fillRect(0, y, 256, 2);
  }
  ctx.strokeStyle = 'rgba(30, 20, 12, 0.35)';
  ctx.lineWidth = 1;
  for (let k = 0; k < 28; k += 1) {
    const gy = (k * 9.7) % 256;
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.bezierCurveTo(80, gy + Math.sin(k) * 5, 175, gy - Math.cos(k) * 4, 256, gy);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(cvs);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * @brief Construit le pavillon/abri alpin en rondins et charpente apparente fidele a l'image de reference :
 *        6 poteaux ronds sur socles pierre, fermes triangulees (poincon + contrefiches),
 *        garde-corps en croix de Saint-Andre, banc bois et toit a deux pans enneige.
 * @return {THREE.Group} Abri alpin 3D detaille.
 */
function buildAlpineTimberShelter() {
  const g = new THREE.Group();
  const woodTex = createWeatheredWoodTexture();
  const timberMat = new THREE.MeshStandardMaterial({ map: woodTex, color: '#ab8d6c', roughness: 0.88, metalness: 0.02, envMapIntensity: 0.24 });
  const darkBeamMat = new THREE.MeshStandardMaterial({ map: woodTex, color: '#8f755b', roughness: 0.92, metalness: 0.0, envMapIntensity: 0.20 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#4c545e', roughness: 0.86, metalness: 0.02 });
  const snowMat = new THREE.MeshStandardMaterial({ color: '#e8f1fa', emissive: '#1e2c3e', emissiveIntensity: 0.22, roughness: 0.92, metalness: 0.0, envMapIntensity: 0.28 });

  const W = 4.2; // profondeur X (rive -> lac)
  const D = 3.8; // largeur Z
  const floorY = 0.28;
  const eaveY = 2.48;
  const ridgeY = 3.68;

  // Plancher en planches propres (leger givre peripherique sans ensevelir le banc ni le bois)
  const deck = new THREE.Mesh(new THREE.BoxGeometry(W + 0.35, 0.14, D + 0.35), darkBeamMat);
  deck.position.y = floorY;
  g.add(deck);

  // 6 poteaux ronds en bois massif sur socles de pierre
  const postXs = [-W * 0.45, 0, W * 0.45];
  const postZs = [-D * 0.44, D * 0.44];
  postXs.forEach((px) => {
    postZs.forEach((pz) => {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.42, 8), stoneMat);
      base.position.set(px, floorY - 0.14, pz);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.135, eaveY - floorY, 12), timberMat);
      post.position.set(px, floorY + (eaveY - floorY) * 0.5, pz);
      g.add(base, post);
    });
  });

  // Sablieres superieures & poutre faitiere
  postZs.forEach((pz) => {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(W + 0.5, 0.16, 0.18), timberMat);
    plate.position.set(0, eaveY, pz);
    g.add(plate);
  });
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(W + 1.0, 0.18, 0.16), timberMat);
  ridge.position.set(0, ridgeY, 0);
  g.add(ridge);

  // Garde-corps rustiques en croix de Saint-Andre (gauche, fond et droite)
  const addXRail = (x1, z1, x2, z2) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const ang = Math.atan2(z2 - z1, x2 - x1);
    const railGrp = new THREE.Group();
    railGrp.position.set((x1 + x2) * 0.5, floorY + 0.46, (z1 + z2) * 0.5);
    railGrp.rotation.y = -ang;
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.09), timberMat);
    topBar.position.y = 0.34;
    const botBar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.07, 0.08), timberMat);
    botBar.position.y = -0.34;
    const dLen = Math.hypot(len - 0.12, 0.66);
    const dAng = Math.atan2(0.66, len - 0.12);
    const diagA = new THREE.Mesh(new THREE.BoxGeometry(dLen, 0.065, 0.07), timberMat);
    diagA.rotation.z = dAng;
    const diagB = new THREE.Mesh(new THREE.BoxGeometry(dLen, 0.065, 0.07), timberMat);
    diagB.rotation.z = -dAng;
    railGrp.add(topBar, botBar, diagA, diagB);
    g.add(railGrp);
  };
  addXRail(-W * 0.45, -D * 0.44, 0, -D * 0.44);
  addXRail(0, -D * 0.44, W * 0.45, -D * 0.44);
  addXRail(-W * 0.45, D * 0.44, 0, D * 0.44);
  addXRail(-W * 0.45, -D * 0.44, -W * 0.45, D * 0.44);

  // Fermes triangulees apparentes (arbaletriers + poincon + contrefiches) sur facade lac & fond
  [-W * 0.45, W * 0.45].forEach((tx) => {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, D + 0.1), timberMat);
    tie.position.set(tx, eaveY + 0.04, 0);
    const king = new THREE.Mesh(new THREE.BoxGeometry(0.15, ridgeY - eaveY, 0.15), timberMat);
    king.position.set(tx, eaveY + (ridgeY - eaveY) * 0.5, 0);
    g.add(tie, king);
    [-1, 1].forEach((side) => {
      const span = Math.hypot(D * 0.56, ridgeY - eaveY + 0.18);
      const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, span), timberMat);
      rafter.position.set(tx, (eaveY + ridgeY) * 0.5 - 0.06, side * D * 0.28);
      rafter.rotation.x = side * Math.atan2(ridgeY - eaveY + 0.18, D * 0.56);
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.92), timberMat);
      brace.position.set(tx, eaveY + 0.36, side * 0.38);
      brace.rotation.x = side * -0.68;
      // Jambe de force sous sabliere
      const knee = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.72), timberMat);
      knee.position.set(tx, eaveY - 0.28, side * (D * 0.44 - 0.28));
      knee.rotation.x = side * 0.76;
      g.add(rafter, brace, knee);
    });
  });

  // Pentes de toit en bois debordantes + epaisse couche de neige moulee
  const slopeSpan = Math.hypot(D * 0.68, ridgeY - eaveY + 0.34);
  const slopeAng = Math.atan2(ridgeY - eaveY + 0.34, D * 0.68);
  [-1, 1].forEach((side) => {
    const roofBoard = new THREE.Mesh(new THREE.BoxGeometry(W + 1.05, 0.10, slopeSpan), darkBeamMat);
    roofBoard.position.set(0, (eaveY + ridgeY) * 0.5 - 0.02, side * D * 0.32);
    roofBoard.rotation.x = side * slopeAng;
    const roofSnow = new THREE.Mesh(new THREE.BoxGeometry(W + 1.08, 0.18, slopeSpan + 0.08), snowMat);
    roofSnow.position.set(0, (eaveY + ridgeY) * 0.5 + 0.10, side * D * 0.32);
    roofSnow.rotation.x = side * slopeAng;
    g.add(roofBoard, roofSnow);
  });

  // Banc rustique a l'interieur
  const benchTop = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.07, 0.48), timberMat);
  benchTop.position.set(-0.5, floorY + 0.46, -0.78);
  [-1.25, 0.25].forEach((bx) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.42), darkBeamMat);
    leg.position.set(bx, floorY + 0.22, -0.78);
    g.add(leg);
  });
  g.add(benchTop);

  // Eclairage interieur local doux et rebond de neige frais sur le toit (sans eclabousser le massif)
  const roofRim = new THREE.PointLight('#dcebff', 1.6, 9.5, 2.0);
  roofRim.position.set(1.6, 4.9, 2.6);
  const woodFill = new THREE.PointLight('#ffd6a1', 3.8, 7.5, 1.8);
  woodFill.position.set(0.4, 1.95, 0.35);
  g.add(roofRim, woodFill);

  g.position.set(-4.35, -0.02, -2.5);
  return g;
}

/**
 * @brief Construit un ponton bois vieilli qui avance logiquement depuis le pavillon sur le lac.
 * @return {THREE.Group} Ponton en bois + pilotis enfonces sous l'eau.
 */
function buildWoodenPier() {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: '#2b2019', roughness: 0.92, metalness: 0.02, envMapIntensity: 0.12 });
  const wetPostMat = new THREE.MeshStandardMaterial({ color: '#141110', roughness: 0.72, metalness: 0.04, envMapIntensity: 0.16 });
  const frostMat = new THREE.MeshStandardMaterial({ color: '#94a8be', roughness: 0.94, metalness: 0.0, envMapIntensity: 0.1 });

  // 14 planches legerement espacees + givre sur les bords
  for (let i = 0; i < 14; i += 1) {
    const px = -2.2 + i * 0.36;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.075, 2.08), woodMat);
    plank.position.set(px, 0.24, (i % 2) * 0.015);
    g.add(plank);
    if (i < 11) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.02, 0.34), frostMat);
      f.position.set(px, 0.286, -0.78 + (i % 2) * 0.08);
      g.add(f);
    }
  }
  // Longerons
  for (const lz of [-0.78, 0.78]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.12, 0.14), woodMat);
    beam.position.set(0.2, 0.16, lz);
    g.add(beam);
  }
  // Pilotis enfonces profondement dans l'eau
  for (const px of [-1.8, 0.2, 2.35]) {
    for (const lz of [-0.88, 0.88]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 1.85, 8), wetPostMat);
      post.position.set(px, -0.35, lz);
      g.add(post);
    }
  }
  g.position.set(-0.35, 0, -2.5);
  return g;
}

/**
 * @brief Sculpt une lanterne japonaise/chinoise en papier de riz (armature bambou + lumiere traversante + flamme).
 * @param {string} hexTint Teinte papier chaude.
 * @param {number} scale Echelle.
 * @return {{ group: THREE.Group, flame: THREE.Mesh, paperMat: THREE.ShaderMaterial, halo: THREE.Sprite }}
 */
function buildPaperLantern(hexTint, scale, lanternTex) {
  const group = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: '#2b1c12', roughness: 0.9, metalness: 0.05 });
  const woodBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * scale, 0.19 * scale, 0.04 * scale, 8), baseMat);
  woodBase.position.y = 0.02 * scale;
  group.add(woodBase);

  // Papier de riz translucide avec gradient de chaleur interne & nervures horizontales
  const paperMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(hexTint) },
      uFlicker: { value: 1.0 },
    },
    transparent: true,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uFlicker;
      varying vec2 vUv;
      void main() {
        float ribH = smoothstep(0.06, 0.0, abs(fract(vUv.y * 5.0) - 0.5));
        float ribV = smoothstep(0.04, 0.0, abs(fract(vUv.x * 8.0) - 0.5));
        float core = exp(-pow((vUv.y - 0.34) * 2.4, 2.0));
        vec3 col = mix(uColor * 0.72, vec3(1.0, 0.94, 0.76), core * 0.78) * uFlicker;
        col *= (1.0 - max(ribH, ribV * 0.65) * 0.42);
        gl_FragColor = vec4(col, 0.94);
      }
    `,
  });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * scale, 0.145 * scale, 0.36 * scale, 12, 1, false), paperMat);
  body.position.y = 0.22 * scale;
  group.add(body);

  // Armature fine du haut
  const topRim = new THREE.Mesh(new THREE.TorusGeometry(0.158 * scale, 0.011 * scale, 6, 16), baseMat);
  topRim.rotation.x = Math.PI * 0.5;
  topRim.position.y = 0.40 * scale;
  group.add(topRim);

  // Flamme interne vacillante
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.036 * scale, 0.095 * scale, 7),
    new THREE.MeshBasicMaterial({ color: '#fff8dc' }),
  );
  flame.position.y = 0.11 * scale;
  group.add(flame);

  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: lanternTex, color: hexTint, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  halo.scale.set(1.55 * scale, 1.45 * scale, 1);
  halo.position.y = 0.22 * scale;
  group.add(halo);

  return { group, flame, paperMat, halo };
}

/**
 * @brief Construit un personnage hivernal articule ultra-mat (manteau laine, echarpe, bonnet, vraies mains sculptees).
 * @param {{ id: number, coat: string, beanie: string, scarf: string, scale: number, x: number, z: number }} cfg
 * @param {THREE.CanvasTexture} lanternTex Halo de la lanterne portee.
 * @param {THREE.CanvasTexture} mistTex Texture de buee.
 * @param {THREE.CanvasTexture} woolTex Micro-texture de laine mate anti-plastique.
 * @return {object} Structure animee du personnage.
 */
function buildAnimatedCharacter(cfg, lanternTex, mistTex, woolTex) {
  const root = new THREE.Group();
  root.position.set(cfg.x, 0.28, cfg.z);
  const sc = cfg.scale;

  const coatMat = new THREE.MeshStandardMaterial({
    color: cfg.coat,
    roughness: 0.96,
    metalness: 0.0,
    envMapIntensity: 0.04,
    bumpMap: woolTex,
    bumpScale: 0.014,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: '#181e28',
    roughness: 0.97,
    metalness: 0.0,
    envMapIntensity: 0.03,
    bumpMap: woolTex,
    bumpScale: 0.01,
  });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#c48d6c', roughness: 0.86, metalness: 0.0, envMapIntensity: 0.06 });
  const knitMat = new THREE.MeshStandardMaterial({
    color: cfg.beanie,
    roughness: 0.98,
    metalness: 0.0,
    envMapIntensity: 0.04,
    bumpMap: woolTex,
    bumpScale: 0.02,
  });
  const scarfMat = new THREE.MeshStandardMaterial({
    color: cfg.scarf,
    roughness: 0.97,
    metalness: 0.0,
    envMapIntensity: 0.04,
    bumpMap: woolTex,
    bumpScale: 0.018,
  });
  const bootMat = new THREE.MeshStandardMaterial({ color: '#141210', roughness: 0.88, metalness: 0.0, envMapIntensity: 0.06 });

  // Jambes humaines galbees + bottes d'hiver posees sur le ponton
  const hip = new THREE.Group();
  hip.position.y = 0.80 * sc;
  root.add(hip);

  const buildLeg = (side) => {
    const lg = new THREE.Group();
    lg.position.set(side * 0.105 * sc, 0, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.082 * sc, 0.066 * sc, 0.40 * sc, 12), pantsMat);
    thigh.position.y = -0.20 * sc;
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.065 * sc, 10, 8), pantsMat);
    knee.position.y = -0.40 * sc;
    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.062 * sc, 0.048 * sc, 0.34 * sc, 12), pantsMat);
    calf.position.y = -0.57 * sc;
    const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.056 * sc, 0.058 * sc, 0.12 * sc, 10), bootMat);
    bootShaft.position.y = -0.74 * sc;
    const bootFoot = new THREE.Mesh(new THREE.BoxGeometry(0.095 * sc, 0.068 * sc, 0.21 * sc), bootMat);
    bootFoot.position.set(0, -0.77 * sc, 0.045 * sc);
    lg.add(thigh, knee, calf, bootShaft, bootFoot);
    return lg;
  };
  const legL = buildLeg(-1);
  const legR = buildLeg(1);
  hip.add(legL, legR);

  // Torse sculpte au tour (LatheGeometry) : manteau cintré + epaules arrondies + col + echarpe pendante
  const torso = new THREE.Group();
  hip.add(torso);

  const coatProfile = [
    new THREE.Vector2(0.01, -0.10 * sc),
    new THREE.Vector2(0.26 * sc, -0.09 * sc),
    new THREE.Vector2(0.23 * sc, 0.08 * sc),
    new THREE.Vector2(0.185 * sc, 0.28 * sc),
    new THREE.Vector2(0.215 * sc, 0.48 * sc),
    new THREE.Vector2(0.225 * sc, 0.60 * sc),
    new THREE.Vector2(0.155 * sc, 0.68 * sc),
    new THREE.Vector2(0.075 * sc, 0.72 * sc),
  ];
  const coatGeo = new THREE.LatheGeometry(coatProfile, 18);
  coatGeo.scale(1.06, 1.0, 0.80);
  const coat = new THREE.Mesh(coatGeo, coatMat);

  // Epaules douces + cou + echarpe tricotee avec pan avant
  const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.21 * sc, 14, 10), coatMat);
  shoulderCap.scale.set(1.18, 0.52, 0.76);
  shoulderCap.position.y = 0.62 * sc;

  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.098 * sc, 0.036 * sc, 10, 18), scarfMat);
  scarf.rotation.x = Math.PI * 0.52;
  scarf.position.y = 0.70 * sc;
  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.064 * sc, 0.25 * sc, 0.024 * sc), scarfMat);
  scarfTail.position.set(0.052 * sc, 0.54 * sc, 0.155 * sc);
  scarfTail.rotation.x = -0.14;
  scarfTail.rotation.z = 0.08;

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052 * sc, 0.060 * sc, 0.11 * sc, 10), skinMat);
  neck.position.y = 0.74 * sc;

  // Tete ovale proportionnee + nez discret + bonnet en laine a revers
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.110 * sc, 16, 14), skinMat);
  head.scale.set(0.92, 1.08, 0.98);
  head.position.y = 0.875 * sc;
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.016 * sc, 0.038 * sc, 6), skinMat);
  nose.rotation.x = Math.PI * 0.45;
  nose.position.set(0, 0.865 * sc, 0.108 * sc);
  const beanie = new THREE.Mesh(new THREE.SphereGeometry(0.116 * sc, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), knitMat);
  beanie.scale.set(0.96, 1.06, 1.02);
  beanie.position.set(0, 0.898 * sc, -0.008 * sc);
  const beanieCuff = new THREE.Mesh(new THREE.TorusGeometry(0.110 * sc, 0.020 * sc, 8, 18), knitMat);
  beanieCuff.rotation.x = Math.PI * 0.48;
  beanieCuff.position.set(0, 0.905 * sc, -0.005 * sc);
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.032 * sc, 10, 8), knitMat);
  pom.position.set(0, 1.028 * sc, -0.032 * sc);

  // Bras articules (epaule + coude flechi + avant-bras + poignet tricote + vraie main avec doigts et pouce)
  const buildArm = (side) => {
    const sh = new THREE.Group();
    sh.position.set(side * 0.22 * sc, 0.61 * sc, 0.01 * sc);
    const shCap = new THREE.Mesh(new THREE.SphereGeometry(0.062 * sc, 10, 8), coatMat);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.056 * sc, 0.048 * sc, 0.28 * sc, 10), coatMat);
    upper.position.y = -0.14 * sc;
    const elbow = new THREE.Group();
    elbow.position.y = -0.28 * sc;
    elbow.rotation.x = -0.58;
    elbow.rotation.z = side * -0.12;
    const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.048 * sc, 10, 8), coatMat);
    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.048 * sc, 0.040 * sc, 0.22 * sc, 10), coatMat);
    fore.position.y = -0.11 * sc;
    // Poignet tricote + vraie main humaine (paume, pouce oppose et 4 doigts replies autour de l'anse)
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.042 * sc, 0.036 * sc, 0.048 * sc, 10), knitMat);
    cuff.position.y = -0.22 * sc;
    const handGroup = new THREE.Group();
    handGroup.position.set(0, -0.27 * sc, 0.006 * sc);
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.052 * sc, 0.062 * sc, 0.026 * sc), skinMat);
    handGroup.add(palm);
    const thumb = new THREE.Mesh(new THREE.CylinderGeometry(0.0085 * sc, 0.010 * sc, 0.044 * sc, 6), skinMat);
    thumb.position.set(-side * 0.030 * sc, -0.004 * sc, 0.014 * sc);
    thumb.rotation.z = side * 0.65;
    thumb.rotation.x = 0.45;
    handGroup.add(thumb);
    for (let f = 0; f < 4; f += 1) {
      const fx = (-0.018 + f * 0.012) * sc;
      const fh = (0.042 + (f === 1 || f === 2 ? 0.009 : 0)) * sc;
      const finger = new THREE.Mesh(new THREE.CylinderGeometry(0.0065 * sc, 0.0075 * sc, fh, 6), skinMat);
      finger.position.set(fx, -0.042 * sc, 0.010 * sc);
      finger.rotation.x = 0.42;
      handGroup.add(finger);
    }
    elbow.add(elbowJoint, fore, cuff, handGroup);
    sh.add(shCap, upper, elbow);
    return sh;
  };
  const armL = buildArm(-1);
  const armR = buildArm(1);

  // Lanterne portee + lumiere chaude qui eclaire les mains, l'echarpe et le visage
  const heldLantern = buildPaperLantern('#ffcb70', 0.78 * sc, lanternTex);
  heldLantern.group.position.set(0, -0.02 * sc, 0.44 * sc);
  const faceGlow = new THREE.PointLight('#ffb14f', 3.4, 4.2, 1.7);
  faceGlow.position.set(0, 0.54 * sc, 0.44 * sc);

  // Buee de respiration visible dans le froid
  const breath = new THREE.Sprite(new THREE.SpriteMaterial({
    map: mistTex, color: '#dce8f6', transparent: true, opacity: 0.0, depthWrite: false,
  }));
  breath.position.set(0, 0.86 * sc, 0.22 * sc);
  breath.scale.set(0.30 * sc, 0.20 * sc, 1);

  torso.add(coat, shoulderCap, scarf, scarfTail, neck, head, nose, beanie, beanieCuff, pom, armL, armR, heldLantern.group, faceGlow, breath);

  root.traverse((o) => {
    o.userData = { characterId: cfg.id };
  });

  return {
    id: cfg.id,
    root,
    hip,
    torso,
    armL,
    armR,
    legL,
    legR,
    heldLantern,
    faceGlow,
    breath,
    baseX: cfg.x,
    baseZ: cfg.z,
    scale: sc,
    cyclePhase: cfg.id * 4.7,
    releasedThisCycle: false,
  };
}

/**
 * @brief Cree le lac nocturne avec REFLEXION PLANAIRE REELLE + Fresnel + 3 normales + sillages + flash feux.
 * @param {number} reflectTex RenderTarget miroir.
 * @param {number} lanternCount Nombre de lanternes suivies (max 20).
 * @return {{ mesh: THREE.Mesh, uniforms: Record<string, { value: any }> }} Plan d'eau.
 */
function createPlanarLakeMesh(reflectTex, lanternCount) {
  const lanternVecs = Array.from({ length: 20 }, () => new THREE.Vector4(999, 99, 999, 0));
  const wakeVecs = Array.from({ length: 10 }, () => new THREE.Vector4(999, 999, 99, 0));

  const uniforms = {
    uReflectMap: { value: reflectTex },
    uTexMatrix: { value: new THREE.Matrix4() },
    uTime: { value: 0 },
    uCamPos: { value: new THREE.Vector3() },
    uTwilight: { value: 0.92 },
    uMoonDir: { value: new THREE.Vector3(0.28, 0.26, -0.92).normalize() },
    uLanternCount: { value: Math.min(20, lanternCount) },
    uLanterns: { value: lanternVecs },
    uWake: { value: wakeVecs },
    uFlashColor: { value: new THREE.Color('#ffcb74') },
    uFlashStrength: { value: 0 },
    uMistGain: { value: 1.0 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    vertexShader: `
      uniform mat4 uTexMatrix;
      uniform float uTime;
      uniform vec4 uWake[10];
      varying vec4 vReflCoord;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        // Houle tres douce imperceptible
        wp.y += sin(wp.x * 0.26 + uTime * 0.55) * 0.016 + cos(wp.z * 0.31 - uTime * 0.42) * 0.014;
        for (int i = 0; i < 10; i++) {
          vec4 wk = uWake[i];
          if (wk.w > 0.001) {
            float d = length(wp.xz - wk.xy);
            float rad = wk.z * 2.8;
            wp.y += sin((d - rad) * 9.0) * exp(-pow((d - rad) * 2.3, 2.0)) * wk.w * 0.032;
          }
        }
        vWorldPos = wp.xyz;
        vReflCoord = uTexMatrix * wp;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D uReflectMap;
      uniform float uTime;
      uniform vec3 uCamPos;
      uniform float uTwilight;
      uniform vec3 uMoonDir;
      uniform int uLanternCount;
      uniform vec4 uLanterns[20];
      uniform vec4 uWake[10];
      uniform vec3 uFlashColor;
      uniform float uFlashStrength;
      uniform float uMistGain;
      varying vec4 vReflCoord;
      varying vec3 vWorldPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.53);
        return fract(p.x * p.y);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      float fbm3(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 r = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 3; i++) {
          v += a * vnoise(p);
          p = r * p * 2.07 + vec2(9.2, 5.7);
          a *= 0.5;
        }
        return v;
      }

      // 3 cartes de normales procedurales a echelles/directions distinctes (zero repetition !)
      float waveHeight(vec2 p, float nearShore) {
        float t = uTime;
        float n1 = fbm3(p * 0.38 + vec2(t * 0.06, -t * 0.04));
        float n2 = fbm3(p * 1.15 + vec2(-t * 0.14, t * 0.09) + n1 * 0.45);
        float n3 = vnoise(vec2(p.x * 3.1, p.y * 5.8 - t * 0.42));
        float rippleBoost = mix(0.26, 1.0, nearShore);
        return n1 * 0.45 + n2 * 0.34 * rippleBoost + n3 * 0.21 * rippleBoost;
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float distCam = length(p - uCamPos.xz);
        // Rive proche = rides fines ; large = presque miroir !
        float shoreX = -0.55 + sin(p.y * 0.24 + 0.6) * 1.15 + cos(p.y * 0.53 - 0.8) * 0.58;
        float distShore = max(0.0, p.x - shoreX);
        float nearShore = exp(-distShore * 0.28);

        float eps = 0.14;
        float hc = waveHeight(p, nearShore);
        float hx = waveHeight(p + vec2(eps, 0.0), nearShore);
        float hz = waveHeight(p + vec2(0.0, eps), nearShore);
        float amp = mix(0.55, 1.45, nearShore) * clamp(1.0 - distCam / 68.0, 0.18, 1.0);
        float nx = (hc - hx) * amp;
        float nz = (hc - hz) * amp * 1.35;

        // Anneaux d'interference + sillage au toucher & a la pose des lanternes
        float wakeHighlight = 0.0;
        for (int i = 0; i < 10; i++) {
          vec4 wk = uWake[i];
          if (wk.w > 0.001) {
            vec2 diff = p - wk.xy;
            float d = length(diff) + 0.0001;
            float rad = wk.z * 2.8;
            float env = exp(-pow((d - rad) * 2.3, 2.0)) * wk.w;
            float slope = cos((d - rad) * 10.5) * env * 0.36;
            nx += (diff.x / d) * slope;
            nz += (diff.y / d) * slope;
            wakeHighlight += env * max(0.0, sin((d - rad) * 11.5));
          }
        }

        // Sillage en V derriere les lanternes mobiles
        float vWake = 0.0;
        for (int i = 0; i < 20; i++) {
          if (i >= uLanternCount) break;
          vec4 L = uLanterns[i];
          float behind = L.z - p.y;
          if (behind > 0.0 && behind < 2.2) {
            float arm = abs(abs(p.x - L.x) - behind * 0.34);
            vWake += exp(-arm * 10.0) * exp(-behind * 1.3) * 0.16;
          }
        }
        nz += vWake * 0.45;

        vec3 N = normalize(vec3(-nx, 1.0, -nz));
        vec3 V = normalize(uCamPos - vWorldPos);
        float cosT = clamp(dot(N, V), 0.0, 1.0);
        // Fresnel reel : sombre et profond au premier plan, tres reflechissant au loin
        float fresnel = 0.04 + 0.96 * pow(1.0 - cosT, 3.8);

        // Coordonnees du vrai reflet planaire perturbees par les normales
        vec2 rUv = vReflCoord.xy / max(0.0001, vReflCoord.w);
        vec2 distort = vec2(nx * 0.055, nz * 0.085);
        rUv = clamp(rUv + distort, vec2(0.004), vec2(0.996));
        vec3 reflCol = texture2D(uReflectMap, rUv).rgb;

        // Corps d'eau nocturne quasi noir en profondeur (jamais bleu plastique !)
        vec3 deepWater = mix(vec3(0.025, 0.032, 0.045), vec3(0.012, 0.020, 0.032), uTwilight);
        vec3 shoreTint = vec3(0.035, 0.048, 0.062) * nearShore;
        vec3 waterCol = mix(deepWater + shoreTint, reflCol * 1.06, clamp(fresnel * 0.92 + 0.12, 0.0, 0.95));

        // Longue trainee verticale brisee par les rides sous chaque lanterne (s'allonge avec la distance)
        vec3 streaks = vec3(0.0);
        for (int i = 0; i < 20; i++) {
          if (i >= uLanternCount) break;
          vec4 L = uLanterns[i];
          float stretch = mix(0.28, 0.09, clamp(distCam / 36.0, 0.0, 1.0));
          float dx = (p.x - L.x) + N.x * 1.45;
          float dz = (p.y - L.z);
          float inFront = smoothstep(-0.3, 0.4, dz);
          float colD = sqrt(dx * dx * 8.5 + dz * dz * stretch * stretch);
          float broken = smoothstep(0.18, 0.85, fbm3(vec2(p.x * 2.2, p.y * 4.2 - uTime * 1.3 + float(i))));
          float glow = exp(-colD * 2.4) * inFront * broken * max(0.35, L.w);
          float nearPool = exp(-length(p - L.xz) * 1.65) * 0.34;
          streaks += vec3(1.0, 0.68, 0.25) * (glow * 1.15 + nearPool);
        }

        // Leger eclat lunaire anisotrope
        vec3 H = normalize(uMoonDir + V);
        float moonSpec = pow(max(0.0, dot(N, H)), 140.0) * 0.38;
        waterCol += vec3(0.75, 0.86, 1.0) * moonSpec;

        // Coloration de TOUTE l'eau au flash d'un feu d'artifice
        waterCol += uFlashColor * uFlashStrength * (0.20 + fresnel * 0.48);

        // Eclat des ondes tactiles / sillages
        waterCol += vec3(0.62, 0.78, 0.94) * clamp(wakeHighlight + vWake, 0.0, 1.0) * 0.34;

        // Brume basse glissant sur la surface au loin qui fond l'eau dans les montagnes
        float mistBand = smoothstep(20.0, 56.0, distCam) * uMistGain;
        float mistNoise = 0.65 + 0.35 * fbm3(p * 0.09 + vec2(uTime * 0.05, 0.0));
        waterCol = mix(waterCol, vec3(0.055, 0.082, 0.125), clamp(mistBand * mistNoise * 0.78, 0.0, 0.78));

        // Transparence cristalline pres des galets du bord -> miroir noir opaque au large (exact effet photo OG !)
        float edgeAlpha = clamp(mix(0.32, 1.0, smoothstep(0.0, 2.75, distShore)) + fresnel * 0.48, 0.32, 1.0);
        gl_FragColor = vec4(waterCol, edgeAlpha);
      }
    `,
  });

  const geo = new THREE.CircleGeometry(72, 96);
  geo.rotateX(-Math.PI * 0.5);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(4.0, LAKE_Y, -16.0);
  return { mesh, uniforms };
}

/**
 * @brief Initialise le moteur 3D WebGL complet avec reflexion planaire reelle.
 * @param {HTMLCanvasElement|null} canvas Canvas WebGL.
 * @param {object} options Callbacks UI, audio, tracks et mode ('3d' | 'lite').
 * @return {object|null} API unifiee compatible 3D / 2.5D / Leger.
 */
export function createScene3D2027(canvas, options = {}) {
  if (!canvas) return null;
  const isLite = options.quality === 'lite';
  const sound = options.sound || null;
  const reducedMotion = Boolean(options.reducedMotion);
  const musicTrackCount = Math.min(10, Math.max(1, Number(options.musicTrackCount) || 8));

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !isLite, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  let dayEnvRT = null;
  let nightEnvRT = null;
  let activeEnvMode = '';

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#040812');
  scene.fog = new THREE.FogExp2('#070f1e', 0.0115);

  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 260);
  camera.rotation.order = 'YXZ';
  const defaultCamPos = new THREE.Vector3(2.4, 2.08, 7.85);
  camera.position.copy(defaultCamPos);

  // Camera miroir & RenderTarget de REFLEXION PLANAIRE REELLE
  const mirrorCam = camera.clone();
  const reflSize = isLite ? 256 : 512;
  const reflectRT = new THREE.WebGLRenderTarget(reflSize, reflSize, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: true,
  });
  const texBias = new THREE.Matrix4().set(
    0.5, 0, 0, 0.5,
    0, 0.5, 0, 0.5,
    0, 0, 0.5, 0.5,
    0, 0, 0, 1,
  );
  const texMat = new THREE.Matrix4();

  // Eclairages de nuit cineastes (la lune + abri chaud + flash feux d'artifice)
  const hemi = new THREE.HemisphereLight('#7898c0', '#0a101a', 0.55);
  const moonLight = new THREE.DirectionalLight('#b4ccf0', 0.72);
  moonLight.position.set(16, 20, -40);
  moonLight.castShadow = true;
  const shadowSz = isLite ? 1024 : 2048;
  moonLight.shadow.mapSize.set(shadowSz, shadowSz);
  moonLight.shadow.camera.left = -12;
  moonLight.shadow.camera.right = 10;
  moonLight.shadow.camera.top = 10;
  moonLight.shadow.camera.bottom = -10;
  moonLight.shadow.camera.near = 8;
  moonLight.shadow.camera.far = 96;
  moonLight.shadow.bias = -0.0005;
  moonLight.shadow.normalBias = 0.03;
  const shelterGlow = new THREE.PointLight('#ffa94b', 11.5, 16, 1.4);
  shelterGlow.position.set(-3.4, 2.4, -3.5);
  const flashLight = new THREE.PointLight('#ffcf78', 0, 95, 1.0);
  flashLight.position.set(4, 13, -18);
  scene.add(hemi, moonLight, shelterGlow, flashLight);

  const mistTex = createSoftSprite('mist');
  const smokeTex = createSoftSprite('smoke');
  const sparkTex = createSoftSprite('spark');
  const flareTex = createSoftSprite('flare');
  const lanternTex = createSoftSprite('lantern');
  const celestialTex = createSoftSprite('celestial');

  // DOME PANORAMIQUE HYBRIDE 360° (v34 Option A) : Dolomites photo-realistes Jour <-> Nuit sans couture !
  const panoLoader = new THREE.TextureLoader();
  const dayPanoTex = panoLoader.load('/assets/pano-day-360.jpg', (tex) => {
    dayEnvRT = pmrem.fromEquirectangular(tex);
    if (activeEnvMode !== 'night') scene.environment = dayEnvRT.texture;
  });
  dayPanoTex.colorSpace = THREE.SRGBColorSpace;
  dayPanoTex.wrapS = THREE.MirroredRepeatWrapping;
  dayPanoTex.wrapT = THREE.ClampToEdgeWrapping;
  const nightPanoTex = panoLoader.load('/assets/pano-night-360.jpg', (tex) => {
    nightEnvRT = pmrem.fromEquirectangular(tex);
    if (activeEnvMode === 'night') scene.environment = nightEnvRT.texture;
  });
  nightPanoTex.colorSpace = THREE.SRGBColorSpace;
  nightPanoTex.wrapS = THREE.MirroredRepeatWrapping;
  nightPanoTex.wrapT = THREE.ClampToEdgeWrapping;

  const skyUniforms = {
    uHorizon: { value: new THREE.Color('#c8ddf2') },
    uZenith: { value: new THREE.Color('#3a78c4') },
    uNight: { value: 0.0 },
    uSunset: { value: 0.0 },
    uDayTex: { value: dayPanoTex },
    uNightTex: { value: nightPanoTex },
  };
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(160, 48, 32),
    new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `
        uniform vec3 uHorizon;
        uniform vec3 uZenith;
        uniform float uNight;
        uniform float uSunset;
        uniform sampler2D uDayTex;
        uniform sampler2D uNightTex;
        varying vec3 vP;
        const float PI = 3.14159265359;
        void main() {
          vec3 d = normalize(vP);
          // Panorama 180° complet de face (-Z) + miroir continu 360° sans aucune couture verticale
          float az = atan(d.x, -d.z);
          float u = 0.5 + az / PI;
          float elev = asin(clamp(d.y, -1.0, 1.0));
          float v = clamp(0.388 + elev * 0.72, 0.01, 0.99);
          vec3 dayCol = texture2D(uDayTex, vec2(u, v)).rgb;
          vec3 nightCol = texture2D(uNightTex, vec2(u, v)).rgb;
          float nightMix = smoothstep(0.18, 0.85, uNight);
          vec3 sky = mix(dayCol, nightCol, nightMix);
          // Chaleur doree du coucher de soleil (~17h-19h)
          float glowBand = exp(-abs(d.y - 0.08) * 6.5);
          sky = mix(sky, sky * vec3(1.18, 0.86, 0.68) + vec3(0.18, 0.07, 0.02) * glowBand, uSunset * 0.72);
          // Fondu zenital doux tout en haut pour eviter l'etirement polaire
          float topCap = smoothstep(0.72, 0.98, d.y);
          sky = mix(sky, mix(uZenith, vec3(0.02, 0.04, 0.09), nightMix), topCap * 0.55);
          gl_FragColor = vec4(sky, 1.0);
        }
      `,
    }),
  );
  scene.add(skyDome);

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 999, 0]), 3));
  const starMat = new THREE.PointsMaterial({ color: '#e6f0ff', size: 0.01, transparent: true, opacity: 0.0 });

  // Halos solaire & lunaire discrets (les astres photo sont deja dans le panorama 360°)
  const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: celestialTex, color: '#fff2cf', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  sunSprite.scale.set(16.0, 16.0, 1);
  scene.add(sunSprite);
  const moonSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: celestialTex, color: '#e2eeff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  moonSprite.scale.set(8.0, 8.0, 1);
  scene.add(moonSprite);

  const alpineRockTex = createAlpineRockTexture();

  // Abri alpin, rive et ponton : remplaces des le chargement par les vrais GLB Blender 5.3 !
  const shelterObj = buildAlpineTimberShelter();
  const shoreObj = buildOrganicShoreline();
  const pier = buildWoodenPier();
  scene.add(shelterObj, shoreObj.group, pier);

  // Helper triplanaire UV (echelle monde) pour afficher finement bois/pierre/laine sur les GLB Blender
  const applyBoxUVs = (geo, scale = 0.85) => {
    const pos = geo.attributes.position;
    const nrm = geo.attributes.normal;
    if (!pos || !nrm) return;
    const uvs = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i += 1) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const pz = pos.getZ(i);
      const nx = Math.abs(nrm.getX(i));
      const ny = Math.abs(nrm.getY(i));
      const nz = Math.abs(nrm.getZ(i));
      if (nx >= ny && nx >= nz) { uvs[i * 2] = pz * scale; uvs[i * 2 + 1] = py * scale; }
      else if (ny >= nx && ny >= nz) { uvs[i * 2] = px * scale; uvs[i * 2 + 1] = pz * scale; }
      else { uvs[i * 2] = px * scale; uvs[i * 2 + 1] = py * scale; }
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  };

  // Charge les 6 sets photo PBR CC0 Poly Haven (512px optimise mobile : Diffuse + Normal GL + Roughness)
  const loadPbrSet = (prefix, rx = 1, ry = 1) => {
    const mk = (suffix, srgb) => {
      const t = panoLoader.load(`/assets/pbr/${prefix}_${suffix}.jpg`);
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(rx, ry);
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    return { map: mk('diff', true), normalMap: mk('norm', false), roughnessMap: mk('rough', false) };
  };
  const pbrWood = loadPbrSet('wood', 1.2, 1.2);
  const pbrBark = loadPbrSet('bark', 1.4, 1.4);
  const pbrStone = loadPbrSet('stone', 1.2, 1.2);
  const pbrSnow = loadPbrSet('snow', 2.0, 2.0);
  const pbrWool = loadPbrSet('wool', 1.0, 1.0);
  const pbrKnit = loadPbrSet('knit', 1.2, 1.2);
  const contactShadowTex = createSoftSprite('smoke');

  // Applique la neige photo PBR sur la berge enneigee du premier plan
  if (shoreObj.snowMesh?.material) {
    shoreObj.snowMesh.material.normalMap = pbrSnow.normalMap;
    shoreObj.snowMesh.material.normalScale = new THREE.Vector2(0.55, 0.55);
    shoreObj.snowMesh.material.roughnessMap = pbrSnow.roughnessMap;
    shoreObj.snowMesh.receiveShadow = true;
    shoreObj.snowMesh.material.needsUpdate = true;
  }

  let blenderShelterRoot = null;
  let blenderPierRoot = null;
  let inShelterView = false;
  let shelterShowcaseBlend = 0;

  const assetLoader = new GLTFLoader();
  // 1) Hangar/Abri Blender habille en vraies textures photo PBR CC0 (bois, ecorce, pierre granit, neige) + ombres portees
  assetLoader.load('/assets/blender-shelter.glb', (gltf) => {
    const root = gltf.scene;
    root.position.set(-3.45, 0.0, -2.5);
    blenderShelterRoot = root;
    root.traverse((o) => {
      if (!o.isMesh || !o.geometry) return;
      const n = (o.name || '').toLowerCase();
      applyBoxUVs(o.geometry, n.includes('snow') ? 0.55 : 0.72);
      o.castShadow = true;
      o.receiveShadow = true;
      if (n.includes('darkwood')) {
        o.material = new THREE.MeshStandardMaterial({
          color: '#d8c4b0', map: pbrBark.map, normalMap: pbrBark.normalMap, normalScale: new THREE.Vector2(1.1, 1.1),
          roughnessMap: pbrBark.roughnessMap, roughness: 0.94, metalness: 0.0, envMapIntensity: 0.42,
        });
      } else if (n.includes('timber')) {
        o.material = new THREE.MeshStandardMaterial({
          color: '#efe0ce', map: pbrWood.map, normalMap: pbrWood.normalMap, normalScale: new THREE.Vector2(0.95, 0.95),
          roughnessMap: pbrWood.roughnessMap, roughness: 0.90, metalness: 0.0, envMapIntensity: 0.46,
        });
      } else if (n.includes('stone')) {
        o.material = new THREE.MeshStandardMaterial({
          color: '#dce2ec', map: pbrStone.map, normalMap: pbrStone.normalMap, normalScale: new THREE.Vector2(1.25, 1.25),
          roughnessMap: pbrStone.roughnessMap, roughness: 0.94, metalness: 0.0, envMapIntensity: 0.36,
        });
      } else if (n.includes('snow')) {
        o.material = new THREE.MeshStandardMaterial({
          color: '#f4f8fd', map: pbrSnow.map, normalMap: pbrSnow.normalMap, normalScale: new THREE.Vector2(0.55, 0.55),
          roughnessMap: pbrSnow.roughnessMap, roughness: 0.85, metalness: 0.0, envMapIntensity: 0.55,
        });
      }
    });
    const trussLight = new THREE.PointLight('#ffb15a', 11.0, 12.0, 1.4);
    trussLight.position.set(0, 2.55, 0);
    root.add(trussLight);
    scene.add(root);
    shelterObj.visible = false;
  }, undefined, () => { /* repli silencieux */ });

  // 2) Ponton Blender habille en vraies textures photo PBR CC0 (planches bois, pilotis ecorce, neige)
  assetLoader.load('/assets/blender-pier.glb', (gltf) => {
    const root = gltf.scene;
    root.position.set(-0.35, 0.0, -2.5);
    blenderPierRoot = root;
    root.traverse((o) => {
      if (!o.isMesh || !o.geometry) return;
      const n = (o.name || '').toLowerCase();
      applyBoxUVs(o.geometry, 0.85);
      o.castShadow = true;
      o.receiveShadow = true;
      if (n.includes('planks')) {
        o.material = new THREE.MeshStandardMaterial({
          color: '#e6d4c2', map: pbrWood.map, normalMap: pbrWood.normalMap, normalScale: new THREE.Vector2(1.0, 1.0),
          roughnessMap: pbrWood.roughnessMap, roughness: 0.90, metalness: 0.0, envMapIntensity: 0.44,
        });
      } else if (n.includes('posts')) {
        o.material = new THREE.MeshStandardMaterial({
          color: '#b8a28e', map: pbrBark.map, normalMap: pbrBark.normalMap, normalScale: new THREE.Vector2(1.05, 1.05),
          roughnessMap: pbrBark.roughnessMap, roughness: 0.82, metalness: 0.0, envMapIntensity: 0.42,
        });
      } else if (n.includes('snow')) {
        o.material = new THREE.MeshStandardMaterial({
          color: '#eef4fc', map: pbrSnow.map, normalMap: pbrSnow.normalMap, normalScale: new THREE.Vector2(0.45, 0.45),
          roughnessMap: pbrSnow.roughnessMap, roughness: 0.86, metalness: 0.0, envMapIntensity: 0.52,
        });
      }
    });
    scene.add(root);
    pier.visible = false;
  }, undefined, () => { /* repli silencieux */ });

  // 3) Rochers Blender habilles en granit CC0 & neige photo sur la berge gauche uniquement
  assetLoader.load('/assets/blender-shore-rocks.glb', (gltf) => {
    const rocks = [];
    for (let i = 0; i < 6; i += 1) {
      const r = gltf.scene.getObjectByName(`Rock_${i}`);
      if (r) rocks.push(r);
    }
    const placements = [
      [-5.4, 2.2, 1.05], [-3.8, 4.1, 0.92], [-2.2, 5.8, 0.78],
      [-6.8, -5.6, 1.12], [-4.6, -7.8, 0.85], [-2.8, -11.4, 0.96],
    ];
    placements.forEach(([rx, rz, sc], idx) => {
      const src = rocks[idx % rocks.length];
      if (!src) return;
      const clone = src.clone(true);
      clone.traverse((m) => {
        if (!m.isMesh || !m.geometry) return;
        const mn = (m.name || '').toLowerCase();
        applyBoxUVs(m.geometry, 0.9);
        m.castShadow = true;
        m.receiveShadow = true;
        m.material = mn.includes('snow')
          ? new THREE.MeshStandardMaterial({ color: '#f0f6fc', map: pbrSnow.map, normalMap: pbrSnow.normalMap, roughness: 0.86, envMapIntensity: 0.5 })
          : new THREE.MeshStandardMaterial({ color: '#cad2de', map: pbrStone.map, normalMap: pbrStone.normalMap, normalScale: new THREE.Vector2(1.2, 1.2), roughnessMap: pbrStone.roughnessMap, roughness: 0.9, envMapIntensity: 0.35 });
      });
      const sx = Math.min(rx, shorelineXAtZ(rz) - 0.55);
      clone.position.set(sx, shoreYAt(sx, rz) - 0.06, rz);
      clone.scale.setScalar(sc);
      clone.rotation.y = idx * 1.3;
      scene.add(clone);
    });
  }, undefined, () => { /* repli silencieux */ });

  // Particules de poudre de neige soulevees quand on glisse/rassemble la neige
  const puffCount = isLite ? 40 : 90;
  const puffPos = new Float32Array(puffCount * 3);
  const puffVel = Array.from({ length: puffCount }, () => ({ vx: 0, vy: 0, vz: 0, life: 0 }));
  for (let i = 0; i < puffCount; i += 1) puffPos[i * 3 + 1] = -999;
  const puffGeo = new THREE.BufferGeometry();
  puffGeo.setAttribute('position', new THREE.BufferAttribute(puffPos, 3));
  scene.add(new THREE.Points(puffGeo, new THREE.PointsMaterial({
    map: sparkTex, color: '#eef5ff', size: 0.16, transparent: true, opacity: 0.85, depthWrite: false,
  })));
  let puffCursor = 0;
  const emitSnowPuff = (wx, wy, wz, count = 4) => {
    for (let k = 0; k < count; k += 1) {
      const idx = puffCursor % puffCount;
      puffCursor += 1;
      puffPos[idx * 3] = wx + (Math.random() - 0.5) * 0.25;
      puffPos[idx * 3 + 1] = wy + 0.08 + Math.random() * 0.1;
      puffPos[idx * 3 + 2] = wz + (Math.random() - 0.5) * 0.25;
      puffVel[idx].vx = (Math.random() - 0.5) * 0.9;
      puffVel[idx].vy = 0.55 + Math.random() * 0.95;
      puffVel[idx].vz = (Math.random() - 0.5) * 0.9;
      puffVel[idx].life = 0.65 + Math.random() * 0.45;
    }
  };

  // Boules de neige 3D reelles (roulent, grossissent, partent en parabole et font plouf dans le lac !)
  const snowBallGeo = new THREE.SphereGeometry(1, 14, 12);
  const snowBallMat = new THREE.MeshStandardMaterial({
    color: '#dce8f6',
    roughness: 0.88,
    metalness: 0.0,
    envMapIntensity: 0.25,
  });
  const activeBall = {
    mesh: new THREE.Mesh(snowBallGeo, snowBallMat),
    rolling: false,
    radius: 0.06,
    wx: 0,
    wy: 0,
    wz: 0,
    vx: 0,
    vz: 0,
  };
  activeBall.mesh.visible = false;
  scene.add(activeBall.mesh);
  const travelRingMat = new THREE.MeshBasicMaterial({
    color: '#f1f4f8',
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const travelRing = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.36, 36), travelRingMat);
  travelRing.rotation.x = -Math.PI * 0.5;
  travelRing.visible = false;
  scene.add(travelRing);
  let travelRingAge = 99;
  const showTravelMarker = (wx, wy, wz) => {
    travelRing.position.set(wx, wy + 0.04, wz);
    travelRing.scale.setScalar(0.5);
    travelRing.visible = true;
    travelRingAge = 0;
  };
  const thrownBalls = [];
  const icePatchTex = createIcePatchTexture();
  const icePatchGeo = new THREE.PlaneGeometry(1, 1);
  const icePatches = [];
  const spawnIcePatch = (wx, wz, sizeScale = 1.0) => {
    const mat = new THREE.MeshBasicMaterial({
      map: icePatchTex,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const patch = new THREE.Mesh(icePatchGeo, mat);
    patch.rotation.x = -Math.PI * 0.5;
    patch.rotation.z = Math.random() * Math.PI * 2;
    patch.position.set(wx, LAKE_Y + 0.015, wz);
    const sz = Math.max(0.55, Math.min(1.45, 0.72 * sizeScale));
    patch.scale.set(sz, sz, 1);
    scene.add(patch);
    icePatches.push({ mesh: patch, mat, baseSz: sz, life: 0, phase: Math.random() * Math.PI * 2 });
    if (icePatches.length > 10) {
      const oldest = icePatches.shift();
      scene.remove(oldest.mesh);
      oldest.mat.dispose();
    }
  };
  let solarOverrideHour = null;
  let lastSolarSync = -999;

  const applySolarAtmosphere = (force = false) => {
    if (!force && elapsed - lastSolarSync < 0.8) return;
    lastSolarSync = elapsed;
    const st = computeSolarState(solarOverrideHour);
    skyUniforms.uHorizon.value.setRGB(st.horizon[0], st.horizon[1], st.horizon[2]);
    skyUniforms.uZenith.value.setRGB(st.zenith[0], st.zenith[1], st.zenith[2]);
    skyUniforms.uNight.value = st.twilight;
    skyUniforms.uSunset.value = st.label === 'Coucher' ? 0.9 : (st.label === 'Aube' ? 0.55 : 0.0);
    scene.background.setRGB(st.fog[0], st.fog[1], st.fog[2]);
    scene.fog.color.setRGB(st.fog[0], st.fog[1], st.fog[2]);
    hemi.intensity = st.hemiInt;
    hemi.groundColor.setRGB(
      0.06 + (1 - st.twilight) * 0.48,
      0.09 + (1 - st.twilight) * 0.54,
      0.14 + (1 - st.twilight) * 0.62,
    );
    moonLight.color.setRGB(st.lightCol[0], st.lightCol[1], st.lightCol[2]);
    moonLight.intensity = st.sunInt > 0.15 ? st.sunInt : 0.72;
    shelterGlow.intensity = 11.5 * (0.28 + st.twilight * 0.72);
    const primaryPos = st.sunInt > 0.2 ? st.sunPos : st.moonPos;
    moonLight.position.set(primaryPos.x, Math.max(4, primaryPos.y), primaryPos.z);
    sunSprite.position.set(st.sunPos.x, st.sunPos.y, st.sunPos.z);
    sunSprite.material.opacity = st.sunVisible ? Math.min(0.42, st.sunInt * 0.22) : 0;
    moonSprite.position.set(st.moonPos.x, st.moonPos.y, st.moonPos.z);
    moonSprite.material.opacity = 0;
    starMat.opacity = 0;
    lake.uniforms.uTwilight.value = st.twilight;
    const wantNightEnv = st.twilight > 0.5;
    if ((wantNightEnv ? 'night' : 'day') !== activeEnvMode) {
      activeEnvMode = wantNightEnv ? 'night' : 'day';
      const targetRT = wantNightEnv ? nightEnvRT : dayEnvRT;
      if (targetRT) scene.environment = targetRT.texture;
    }
    lake.uniforms.uMoonDir.value.set(primaryPos.x, Math.max(4, primaryPos.y), primaryPos.z).normalize();
    options.onSolarStateChange?.(st);
  };

  // Premier plan gauche uniquement : 9 vrais epiceas Blender (realistic-spruce.glb) encadrant l'abri
  // Le fond 360° (milliers de sapins + Dolomites) est porte par le panorama photo haute resolution !
  const leftBankSpecs = [
    [-10.6, -3.4, 1.24, 11],
    [-10.2, 2.4, 1.16, 55],
    [-10.8, -8.2, 1.32, 29],
    [-7.4, -10.4, 1.20, 22],
    [-12.2, -13.6, 1.40, 33],
    [-6.6, -15.2, 1.18, 44],
    [-9.2, -19.2, 1.26, 66],
    [-12.4, -19.8, 1.38, 17],
    [-10.8, 6.4, 1.18, 15],
  ];
  const forestSpecs = leftBankSpecs.map(([fx, fz, sc, sd]) => {
    const safeX = Math.min(fx, shorelineXAtZ(fz) - 1.85);
    return [safeX, shoreYAt(safeX, fz) - 0.14, fz, sc, sd];
  });
  const allSpruceSpecs = [...forestSpecs];
  const swayingTrees = [];

  // Charge le vrai epicea 3D sculpte dans Blender 5.3 (realistic-spruce.glb) en 3 draw calls !
  const spruceInstGroup = new THREE.Group();
  scene.add(spruceInstGroup);
  const spruceLoader = new GLTFLoader();
  spruceLoader.load('/assets/realistic-spruce.glb', (gltf) => {
    const parts = { bark: null, needles: null, snow: null };
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      const n = (o.name || '').toLowerCase();
      if (n.includes('bark')) parts.bark = o;
      else if (n.includes('needle')) parts.needles = o;
      else if (n.includes('snow')) parts.snow = o;
    });
    if (!parts.bark || !parts.needles || !parts.snow) return;

    const barkInstMat = new THREE.MeshStandardMaterial({
      color: '#34271e',
      bumpMap: alpineRockTex,
      bumpScale: 0.14,
      roughness: 0.96,
      metalness: 0.0,
      envMapIntensity: 0.04,
    });
    const needleInstMat = new THREE.MeshStandardMaterial({
      color: '#173b26',
      roughness: 0.92,
      metalness: 0.0,
      envMapIntensity: 0.14,
      side: THREE.DoubleSide,
    });
    const snowInstMat = new THREE.MeshStandardMaterial({
      color: '#e9f1fa',
      roughness: 0.85,
      metalness: 0.0,
      envMapIntensity: 0.24,
    });

    const count = allSpruceSpecs.length;
    const bInst = new THREE.InstancedMesh(parts.bark.geometry, barkInstMat, count);
    const nInst = new THREE.InstancedMesh(parts.needles.geometry, needleInstMat, count);
    const sInst = new THREE.InstancedMesh(parts.snow.geometry, snowInstMat, count);
    const dummy = new THREE.Object3D();
    allSpruceSpecs.forEach(([fx, fy, fz, sc, sd], i) => {
      dummy.position.set(fx, fy, fz);
      dummy.rotation.set(Math.sin(sd) * 0.03, (sd * 2.39996) % (Math.PI * 2), Math.cos(sd) * 0.03);
      const hStretch = 0.92 + (sd % 7) * 0.045;
      dummy.scale.set(sc * 0.92, sc * hStretch, sc * 0.92);
      dummy.updateMatrix();
      bInst.setMatrixAt(i, dummy.matrix);
      nInst.setMatrixAt(i, dummy.matrix);
      sInst.setMatrixAt(i, dummy.matrix);
    });
    bInst.instanceMatrix.needsUpdate = true;
    nInst.instanceMatrix.needsUpdate = true;
    sInst.instanceMatrix.needsUpdate = true;
    spruceInstGroup.add(bInst, nInst, sInst);
  }, undefined, () => {
    // Repli silencieux si offline
  });

  // Charge les VRAIES 6 Pierres 3D (infinity-stones.glb) habillees avec tes photos detourees (stone-*.png) — SANS halo flou !
  const STONE_SPECS = [
    { slug: 'espace', nodeName: 'Stone_Space', color: '#2a9bff' },
    { slug: 'esprit', nodeName: 'Stone_Mind', color: '#e5a91a' },
    { slug: 'realite', nodeName: 'Stone_Reality', color: '#ff3355' },
    { slug: 'pouvoir', nodeName: 'Stone_Power', color: '#9e4bff' },
    { slug: 'temps', nodeName: 'Stone_Time', color: '#18d96e' },
    { slug: 'ame', nodeName: 'Stone_Soul', color: '#ff8c28' },
  ];
  const shelterStonesGroup = new THREE.Group();
  shelterStonesGroup.position.set(-3.35, 1.85, -2.42);
  const ringMatA = new THREE.MeshBasicMaterial({ color: '#d8e4f2', transparent: true, opacity: 0.42 });
  const ringMatB = new THREE.MeshBasicMaterial({ color: '#9fb4cc', transparent: true, opacity: 0.24 });
  const lifeRing1 = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.006, 6, 72), ringMatA);
  lifeRing1.rotation.x = Math.PI * 0.5;
  const lifeRing2 = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.004, 6, 72), ringMatB);
  lifeRing2.rotation.x = Math.PI * 0.44;
  const lifeRing3 = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.004, 6, 56), ringMatA);
  lifeRing3.rotation.x = Math.PI * 0.5;
  shelterStonesGroup.add(lifeRing1, lifeRing2, lifeRing3);

  const stoneOrbitMeshes = [];
  const texLoader = new THREE.TextureLoader();
  const stoneHitGeo = new THREE.SphereGeometry(0.44, 8, 8);
  const stoneHitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const stoneHoldersByNode = new Map();

  STONE_SPECS.forEach((sp, idx) => {
    const holder = new THREE.Group();
    const ang = (idx / STONE_SPECS.length) * Math.PI * 2;
    holder.position.set(Math.cos(ang) * 0.92, 0, Math.sin(ang) * 0.92);

    // Carte photo detouree fidele (chargee immediatement en cristal 3D net + remplacee par le mesh GLB quand pret)
    const tex = texLoader.load(`/assets/stones/stone-${sp.slug}.png`);
    tex.colorSpace = THREE.SRGBColorSpace;
    const gem = new THREE.Mesh(
      new THREE.PlaneGeometry(0.36, 0.42),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide }),
    );
    const hit = new THREE.Mesh(stoneHitGeo, stoneHitMat);
    hit.userData = { stoneSlug: sp.slug };
    gem.userData = { stoneSlug: sp.slug };
    holder.add(gem, hit);
    shelterStonesGroup.add(holder);
    const entry = { holder, gem, ang, slug: sp.slug, color: sp.color, tex };
    stoneOrbitMeshes.push(entry);
    stoneHoldersByNode.set(sp.nodeName, entry);
  });
  scene.add(shelterStonesGroup);

  const stoneGlbLoader = new GLTFLoader();
  stoneGlbLoader.load('/assets/infinity-stones.glb', (gltf) => {
    gltf.scene.traverse((obj) => {
      const entry = stoneHoldersByNode.get(obj.name);
      if (!entry) return;
      obj.traverse((child) => {
        if (!child.isMesh) return;
        const m = new THREE.Mesh(
          child.geometry.clone(),
          new THREE.MeshPhysicalMaterial({
            map: entry.tex,
            color: entry.color,
            emissive: entry.color,
            emissiveIntensity: 0.42,
            roughness: 0.16,
            metalness: 0.08,
            clearcoat: 1.0,
            clearcoatRoughness: 0.12,
          }),
        );
        m.geometry.center();
        m.scale.setScalar(1.15);
        m.userData = { stoneSlug: entry.slug };
        entry.holder.remove(entry.gem);
        entry.holder.add(m);
        entry.gem = m;
      });
    });
  }, undefined, () => {
    // Repli automatique sur les photos detourees stone-*.png deja affichees.
  });

  // 3 personnages hivernaux bien separes devant l'arete exacte du ponton (PIER_END_X = 2.29)
  const woolTex = createWoolFabricTexture();
  const characters = [
    buildAnimatedCharacter({ id: 0, coat: '#341f24', beanie: '#231e1c', scarf: '#b89460', scale: 1.02, x: 1.78, z: -2.14 }, lanternTex, mistTex, woolTex),
    buildAnimatedCharacter({ id: 1, coat: '#1e2e3f', beanie: '#6e5845', scarf: '#cbd5e1', scale: 0.96, x: 1.08, z: -2.86 }, lanternTex, mistTex, woolTex),
    buildAnimatedCharacter({ id: 2, coat: '#4f3728', beanie: '#8c3f3b', scarf: '#ded2ba', scale: 0.70, x: 0.36, z: -2.12 }, lanternTex, mistTex, woolTex),
  ];
  characters.forEach((c) => scene.add(c.root));

  // Remplace les 3 personnages proceduraux par public/assets/blender-winter-humans.glb (Armatures 18 os + 3 actions Blender + PBR laine CC0)
  assetLoader.load('/assets/blender-winter-humans.glb', (gltf) => {
    const specs = [
      { name: 'Human_Adult_A', clipName: 'PlaceLantern', yaw: Math.PI * 0.50, holdsLantern: true },
      { name: 'Human_Adult_B', clipName: 'WatchLakeIdle', yaw: Math.PI * 0.42, holdsLantern: false },
      { name: 'Human_Child',   clipName: 'ChildWonder', yaw: Math.PI * 0.46, holdsLantern: true },
    ];
    specs.forEach(({ name, clipName, yaw, holdsLantern }, idx) => {
      const ch = characters[idx];
      const src = gltf.scene.getObjectByName(name);
      if (!ch || !src) return;
      const keep = new Set([ch.heldLantern.group, ch.faceGlow, ch.breath]);
      ch.torso.children.slice().forEach((child) => {
        if (!keep.has(child)) ch.torso.remove(child);
      });
      ch.hip.remove(ch.legL, ch.legR);
      ch.hip.position.y = 0;
      ch.torso.rotation.set(0, 0, 0);
      ch.root.rotation.y = yaw;
      ch.baseYaw = yaw;
      ch.holdsLantern = holdsLantern;

      // Ne pas cloner un SkinnedMesh : deplace directement l'armature unique dans ch.torso
      src.traverse((m) => {
        if (!m.isMesh || !m.geometry) return;
        const mn = (m.name || '').toLowerCase();
        applyBoxUVs(m.geometry, mn.includes('knit') || mn.includes('scarf') ? 3.8 : 2.8);
        m.castShadow = true;
        m.receiveShadow = true;
        m.frustumCulled = false;
        const origCol = m.material?.color?.clone() || new THREE.Color('#2a2a30');
        if (mn.includes('skin')) {
          m.material = new THREE.MeshStandardMaterial({
            color: origCol, roughness: 0.78, metalness: 0.0, envMapIntensity: 0.35,
          });
        } else if (mn.includes('boots')) {
          m.material = new THREE.MeshStandardMaterial({
            color: origCol, normalMap: pbrBark.normalMap, normalScale: new THREE.Vector2(0.45, 0.45),
            roughness: 0.72, metalness: 0.04, envMapIntensity: 0.38,
          });
        } else if (mn.includes('knit') || mn.includes('scarf')) {
          m.material = new THREE.MeshStandardMaterial({
            color: origCol, normalMap: pbrKnit.normalMap, normalScale: new THREE.Vector2(1.15, 1.15),
            roughnessMap: pbrKnit.roughnessMap, roughness: 0.96, metalness: 0.0, envMapIntensity: 0.38,
          });
        } else {
          m.material = new THREE.MeshStandardMaterial({
            color: origCol, normalMap: pbrWool.normalMap, normalScale: new THREE.Vector2(1.05, 1.05),
            roughnessMap: pbrWool.roughnessMap, roughness: 0.95, metalness: 0.0, envMapIntensity: 0.36,
          });
        }
        m.userData = { characterId: ch.id };
      });

      // Ombre de contact douce sous les bottes (pieds ancres strictement sur les planches)
      const footShadow = new THREE.Mesh(
        new THREE.PlaneGeometry(0.68 * ch.scale, 0.56 * ch.scale),
        new THREE.MeshBasicMaterial({ map: contactShadowTex, color: '#05080f', transparent: true, opacity: 0.55, depthWrite: false }),
      );
      footShadow.rotation.x = -Math.PI * 0.5;
      footShadow.position.set(0, 0.012, 0.04 * ch.scale);
      ch.root.add(footShadow);
      ch.torso.add(src);
      ch.isBlenderHuman = true;

      // Memorise l'os Lantern_Socket pour suivre la position des mains TOUT en gardant la lanterne verticale (gravite!)
      const sock = src.getObjectByName('Lantern_Socket');
      ch.lanternSocket = sock || null;
      if (!holdsLantern) {
        ch.heldLantern.group.visible = false;
      } else {
        ch.root.add(ch.heldLantern.group);
        ch.heldLantern.group.rotation.set(0, 0, 0);
      }

      // AnimationMixer Three.js pilotant la vraie animation squelettique exportee par Blender
      const clip = (gltf.animations || []).find((a) => a.name === clipName) || gltf.animations?.[idx];
      if (clip) {
        const mixer = new THREE.AnimationMixer(src);
        const action = mixer.clipAction(clip);
        action.play();
        ch.mixer = mixer;
        ch.action = action;
        ch.clipDuration = clip.duration || 10.0;
      }
    });
  }, undefined, () => { /* repli silencieux */ });

  // Brume basse derivant sur le lac au loin
  const mistSprites = [];
  for (let i = 0; i < (isLite ? 5 : 9); i += 1) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: mistTex, color: '#9ab4cc', transparent: true, opacity: 0.24, depthWrite: false,
    }));
    sp.position.set(-4 + i * 5.2, 0.65 + (i % 2) * 0.4, -26 - (i % 3) * 6.5);
    sp.scale.set(16 + (i % 3) * 5, 3.6, 1);
    scene.add(sp);
    mistSprites.push({ sp, vx: 0.22 + (i % 3) * 0.12 });
  }

  // Lanternes proches/moyennes en papier de riz (8 musicales + 12 derivantes)
  const nearLanternCount = isLite ? 14 : 20;
  const lake = createPlanarLakeMesh(reflectRT.texture, nearLanternCount);
  scene.add(lake.mesh);
  const lakeHitPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -LAKE_Y);

  const lanternTints = ['#ffcf72', '#ffb85c', '#ffe0a3', '#ffa852', '#ffd382'];
  const lanterns = [];
  const lanternGroup = new THREE.Group();
  for (let i = 0; i < nearLanternCount; i += 1) {
    const isMusical = i < musicTrackCount;
    const sc = isMusical ? 1.05 : (0.72 + (i % 4) * 0.18);
    const lObj = buildPaperLantern(lanternTints[i % lanternTints.length], sc, lanternTex);
    lObj.group.traverse((o) => {
      o.userData = { lanternIdx: i, musicTrackIdx: isMusical ? i : -1 };
    });
    const frac = isMusical ? (i / Math.max(1, musicTrackCount - 1)) : Math.random();
    const x = isMusical ? (3.05 + frac * 6.5) : (3.15 + Math.random() * 13.5);
    const z = isMusical ? (-1.85 - frac * 11.5 - Math.sin(frac * Math.PI) * 1.6) : (-4.5 - Math.random() * 26.0);
    lObj.group.position.set(x, LAKE_Y, z);
    lanternGroup.add(lObj.group);
    lanterns.push({
      ...lObj,
      isMusical,
      musicTrackIdx: isMusical ? i : -1,
      x,
      z,
      speed: 0.34 + (i % 5) * 0.08,
      phase: Math.random() * 12,
      scale: sc,
      wishData: null,
    });
  }
  scene.add(lanternGroup);

  // Lanternes volantes qui s'elevent doucement dans la Voie lactee comme sur l'image OG !
  const skyLanternCount = isLite ? 8 : 16;
  const skyLanterns = [];
  for (let i = 0; i < skyLanternCount; i += 1) {
    const sc = 0.56 + (i % 4) * 0.14;
    const sl = buildPaperLantern(lanternTints[(i + 1) % lanternTints.length], sc, lanternTex);
    const sx = -1.2 + ((i * 2.27) % 14.5);
    const sy = 1.6 + (i / skyLanternCount) * 8.6;
    const sz = -14.0 - (i % 6) * 4.4;
    sl.group.position.set(sx, sy, sz);
    scene.add(sl.group);
    skyLanterns.push({ ...sl, x: sx, y: sy, z: sz, vy: 0.20 + (i % 4) * 0.06, ph: i * 1.9 });
  }

  // Centaines de points lumineux lointains derivant jusqu'a l'horizon
  const farCount = isLite ? 95 : 220;
  const farPos = new Float32Array(farCount * 3);
  const farSpeed = Float32Array.from({ length: farCount }, () => 0.16 + Math.random() * 0.28);
  for (let i = 0; i < farCount; i += 1) {
    farPos[i * 3] = 2.0 + Math.random() * 44.0;
    farPos[i * 3 + 1] = LAKE_Y + 0.08 + Math.random() * 0.05;
    farPos[i * 3 + 2] = -14.0 - Math.random() * 48.0;
  }
  const farGeo = new THREE.BufferGeometry();
  farGeo.setAttribute('position', new THREE.BufferAttribute(farPos, 3));
  scene.add(new THREE.Points(farGeo, new THREE.PointsMaterial({
    map: lanternTex, color: '#ffc96e', size: 0.62, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false,
  })));

  // Neige fine
  const snowCount = isLite ? 120 : 320;
  const snowPos = new Float32Array(snowCount * 3);
  for (let i = 0; i < snowCount; i += 1) {
    snowPos[i * 3] = -12 + Math.random() * 34;
    snowPos[i * 3 + 1] = Math.random() * 15;
    snowPos[i * 3 + 2] = -20 + Math.random() * 28;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  scene.add(new THREE.Points(snowGeo, new THREE.PointsMaterial({
    map: sparkTex, color: '#dce8f8', size: 0.12, transparent: true, opacity: 0.56, depthWrite: false,
  })));

  // Feux d'artifice physiques partages (7 types + starburst optiques + longues trainees brocade + halo colore)
  const fw = createFireworksPhysics({
    maxStars: isLite ? 1100 : 3200,
    maxSmoke: isLite ? 24 : 58,
    sound,
    onFlash: (rgb, strength, pos) => {
      flashLight.color.setRGB(rgb[0], rgb[1], rgb[2]);
      flashLight.intensity = 225 * strength;
      flashLight.position.set(pos.x, pos.y, pos.z);
    },
  });

  const maxFwStars = isLite ? 1100 : 3200;
  const fwStarPos = new Float32Array(maxFwStars * 3);
  const fwStarCol = new Float32Array(maxFwStars * 3);
  // 2 segments chaines par etoile (tx->px et px->x) pour les longues aiguilles dorees de la video
  const fwLinePos = new Float32Array(maxFwStars * 12);
  const fwLineCol = new Float32Array(maxFwStars * 12);

  const fwPointsGeo = new THREE.BufferGeometry();
  fwPointsGeo.setAttribute('position', new THREE.BufferAttribute(fwStarPos, 3));
  fwPointsGeo.setAttribute('color', new THREE.BufferAttribute(fwStarCol, 3));
  const fwPoints = new THREE.Points(fwPointsGeo, new THREE.PointsMaterial({
    map: sparkTex, size: 0.62, vertexColors: true, transparent: true, opacity: 1.0, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  fwPoints.frustumCulled = false;

  const fwLinesGeo = new THREE.BufferGeometry();
  fwLinesGeo.setAttribute('position', new THREE.BufferAttribute(fwLinePos, 3));
  fwLinesGeo.setAttribute('color', new THREE.BufferAttribute(fwLineCol, 3));
  const fwLines = new THREE.LineSegments(fwLinesGeo, new THREE.LineBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0.94, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  fwLines.frustumCulled = false;

  const fwSmokeGroup = new THREE.Group();
  const smokePool = Array.from({ length: isLite ? 18 : 42 }, () => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: smokeTex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    sp.visible = false;
    fwSmokeGroup.add(sp);
    return sp;
  });
  const fwFlareGroup = new THREE.Group();
  const flarePool = Array.from({ length: isLite ? 14 : 30 }, () => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: flareTex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    sp.visible = false;
    fwFlareGroup.add(sp);
    return sp;
  });
  scene.add(fwPoints, fwLines, fwSmokeGroup, fwFlareGroup);

  // Chargement nettoye de scene-nouvel-an.glb (suppression stricte de tous les objets illogiques !)
  const removedObjectsLog = [
    'Gift_Box_0..3 (cadeaux de Noël mal placés / flottants)',
    'Path_Stone_0..5 (pas japonais menant dans le vide/lac)',
    'Rock_0..3 (rochers posés sur l’eau ou mal ancrés)',
    'Num_0, Num_2a, Num_2b, Num_6, Num_7 (anciens chiffres flottants)',
    'Pine_Tree_00..17 (anciens sapins coniques plastiques)',
    'Hangar_Altar_GoldTrim & Hangar_Gauntlet_Altar (ancien socle Marvel hors-sujet)',
  ];
  const loadingMgr = new THREE.LoadingManager();
  loadingMgr.onProgress = (_u, l, t) => { if (t > 0) options.onLoadProgress?.(l / t); };
  loadingMgr.onLoad = () => options.onReady?.();
  const loader = new GLTFLoader(loadingMgr);

  // Masque l'ancien GLB (abri remplace par notre charpente alpine procedurale fidele a la photo !)
  loader.load('/assets/scene-nouvel-an.glb', () => {
    options.onLoadProgress?.(1);
    options.onReady?.();
  });

  // Anneaux d'onde tactiles (10 slots)
  const wakes = Array.from({ length: 10 }, () => ({ x: 999, z: 999, age: 99, strength: 0 }));
  let wakeCursor = 0;
  const addWake = (x, z, strength = 1.0) => {
    const w = wakes[wakeCursor % wakes.length];
    wakeCursor += 1;
    w.x = x; w.z = z; w.age = 0.01; w.strength = strength;
  };

  // Etat global & camera fluide (si minuit est deja passe, demarre directement en fete AMBIENT !)
  let act = (reducedMotion || Date.now() >= new Date('2027-01-01T00:00:00').getTime()) ? 'AMBIENT' : 'COUNTDOWN';
  let actTime = 0;
  let elapsed = 0;
  let lastTs = 0;
  let rafId = 0;
  let disposed = false;
  let activeMusicIdx = 0;
  let musicPlaying = false;
  let width = window.innerWidth;
  let height = window.innerHeight;

  let camGoalPos = defaultCamPos.clone();
  let lookBiasYaw = 0.08;
  let lookBiasPitch = 0.06;
  let dragYaw = 0;
  let dragPitch = 0;
  let camYaw = lookBiasYaw;
  let camPitch = lookBiasPitch;
  let lastFinalSec = 0;
  let scheduled = [];
  let ambientFwTimer = 3.2;
  let ambientBurstCount = 0;
  const AMBIENT_WISH_WORDS = ['PAIX', 'BONHEUR', 'SANTÉ', 'AMOUR', 'JOIE', 'ESPOIR', 'RÉUSSITE'];

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  const focusPier = () => {
    // Decale la camera pour placer le ponton et la lanterne flottante nettement a cote du cadre de voeu.
    if (width <= 720) {
      camGoalPos.set(3.4, 1.72, 3.35);
      lookBiasYaw = 0.02;
      lookBiasPitch = -0.22;
    } else {
      camGoalPos.set(3.85, 1.52, 2.35);
      lookBiasYaw = 0.08;
      lookBiasPitch = -0.11;
    }
    dragYaw = 0;
    dragPitch = 0;
  };

  const focusShelter = () => {
    inShelterView = true;
    // Entre droit devant l'ouverture de l'abri, face aux 6 pierres alignees devant le regard
    camGoalPos.set(-1.12, 1.84, -1.12);
    lookBiasYaw = 1.04;
    lookBiasPitch = -0.02;
    dragYaw = 0;
    dragPitch = 0;
  };

  const resetCamera = () => {
    inShelterView = false;
    camGoalPos.copy(defaultCamPos);
    lookBiasYaw = 0.08;
    lookBiasPitch = 0.06;
    dragYaw = 0;
    dragPitch = 0;
  };

  const focusCharacter = (charId) => {
    const c = characters.find((ch) => ch.id === charId);
    if (!c) return;
    camGoalPos.set(c.root.position.x + 1.85, 1.48, c.root.position.z + 2.35);
    lookBiasYaw = 0.62;
    lookBiasPitch = -0.04;
    dragYaw = 0;
    dragPitch = 0;
  };

  const sendWishLantern = (wishData, optionsLocal = {}) => {
    if (!optionsLocal.silent) sound?.playWaterPlop(1.05);
    const slotBase = musicTrackCount;
    const markedExisting = lanterns.findIndex((ln, idx) => idx >= slotBase && ln.wishData && ln.wishData.to === wishData.to && ln.wishData.from === wishData.from);
    const targetIdx = markedExisting >= 0 ? markedExisting : (slotBase + (markedLanternsCount % Math.max(1, lanterns.length - slotBase)));
    if (markedExisting < 0) markedLanternsCount += 1;

    const lObj = lanterns[targetIdx];
    if (lObj) {
      const slotOffset = (targetIdx - slotBase);
      lObj.x = 2.45 + (slotOffset % 3) * 1.15;
      lObj.z = -2.25 - Math.floor(slotOffset / 3) * 1.45 - (slotOffset % 2) * 0.45;
      lObj.speed = 0.06;
      lObj.isMarked = true;
      lObj.wishData = wishData;
      lObj.group.position.set(lObj.x, LAKE_Y, lObj.z);
      if (!lObj.sealRing) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.28 * lObj.scale, 0.018 * lObj.scale, 8, 24),
          new THREE.MeshBasicMaterial({ color: '#ffe08a', transparent: true, opacity: 0.9 }),
        );
        ring.rotation.x = Math.PI * 0.5;
        ring.position.y = 0.03 * lObj.scale;
        lObj.group.add(ring);
        lObj.sealRing = ring;
      }
      lObj.sealRing.visible = true;
      addWake(lObj.x, lObj.z, 1.65);
      // Glissement lateral vers la lanterne marquee pour montrer le voeu juste a cote
      if (!optionsLocal.silent) {
        camGoalPos.set(lObj.x + 1.55, 1.42, lObj.z + 3.25);
        lookBiasYaw = 0.44;
        lookBiasPitch = -0.14;
        dragYaw = 0;
        dragPitch = 0;
        fw.launchShell(6.2, 16.8, -24, { type: 'willow', palette: 0, scale: 1.15 });
      }
    }
    return targetIdx;
  };

  const clearMarkedLanterns = () => {
    markedLanternsCount = 0;
    lanterns.forEach((l) => {
      l.isMarked = false;
      l.wishData = null;
      if (l.sealRing) l.sealRing.visible = false;
    });
    options.onLanternLabelsUpdate?.([]);
  };

  const focusMarkedLantern = (lanternIdx) => {
    const lObj = lanterns[lanternIdx];
    if (!lObj) return;
    camGoalPos.set(lObj.x + 1.55, 1.42, lObj.z + 3.25);
    lookBiasYaw = 0.44;
    lookBiasPitch = -0.14;
    dragYaw = 0;
    dragPitch = 0;
  };

  const triggerWindGust = () => {
    windGustBoost = 1.0;
  };

  let windGustBoost = 0;
  let markedLanternsCount = 0;
  const projVec = new THREE.Vector3();

  const celebrateFriendWish = (friendName) => {
    fw.launchShell(2.5, 16.8, -23, { type: 'chrysanthemum', palette: 1, scale: 1.28 });
    window.setTimeout(() => fw.spawnSparkText(friendName, { x: 2.8, y: 16.0, z: -24, palette: 0, holdSec: 4.5 }), 850);
  };

  const startFinalThree = () => {
    sound?.unlock();
    if (act === 'FINAL_THREE' || act === 'CELEBRATION') return;
    resetCamera();
    act = 'FINAL_THREE';
    actTime = 0;
    lastFinalSec = 4;
    options.onActChange?.('FINAL_THREE');
  };

  const startCelebration = () => {
    sound?.unlock();
    act = 'CELEBRATION';
    actTime = 0;
    scheduled = [];
    options.onActChange?.('CELEBRATION');
    sound?.playChime();

    // Ouverture -> montee en intensite -> bouquet final -> 2026 s'efface puis 2027 eclot nettement en etincelles !
    scheduled.push({ at: 0.1, fn: () => fw.spawnSparkText('2026', { x: 4.2, y: 16.0, z: -24, palette: 1, holdSec: 1.35, maxPoints: 240 }) });
    scheduled.push({ at: 0.4, fn: () => fw.launchShell(-3.0, 16.2, -23, { type: 'peony', palette: 0, scale: 1.08 }) });
    scheduled.push({ at: 1.4, fn: () => fw.launchShell(10.8, 17.0, -25, { type: 'ring', palette: 2, scale: 1.2 }) });
    scheduled.push({ at: 3.1, fn: () => fw.spawnSparkText('2027', { x: 4.2, y: 16.8, z: -23, palette: 0, holdSec: 5.5, maxPoints: 340 }) });
    scheduled.push({ at: 3.4, fn: () => fw.launchShell(-1.2, 18.8, -25, { type: 'willow', palette: 0, scale: 1.42 }) });
    scheduled.push({ at: 4.0, fn: () => fw.launchShell(10.2, 17.8, -24, { type: 'palm', palette: 5, scale: 1.3 }) });
    scheduled.push({ at: 4.8, fn: () => fw.launchShell(-1.6, 18.0, -24, { type: 'double', palette: 1, scale: 1.32 }) });
    scheduled.push({ at: 5.8, fn: () => fw.launchShell(6.8, 19.8, -25, { type: 'crackle', palette: 3, scale: 1.45 }) });
    scheduled.push({ at: 7.0, fn: () => fw.launchShell(3.6, 18.6, -26, { type: 'chrysanthemum', palette: 2, scale: 1.48 }) });
    scheduled.push({
      at: 9.8,
      fn: () => {
        act = 'AMBIENT';
        actTime = 0;
        options.onActChange?.('AMBIENT');
      },
    });
  };

  const resize = () => {
    width = Math.max(320, window.innerWidth);
    height = Math.max(320, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isLite ? 1.25 : 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = width < 560 ? 60 : 50;
    camera.updateProjectionMatrix();
  };

  const tick = (ts) => {
    if (disposed) return;
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    elapsed += dt;
    actTime += dt;

    if (act === 'COUNTDOWN' && Date.now() >= new Date('2027-01-01T00:00:00').getTime()) {
      startCelebration();
    } else if (act === 'FINAL_THREE') {
      const secLeft = Math.max(1, Math.ceil(3.0 - actTime));
      if (secLeft !== lastFinalSec && actTime < 3.0) {
        lastFinalSec = secLeft;
        options.onFinalThreeTick?.(secLeft);
      }
      if (actTime >= 3.0) startCelebration();
    } else if (act === 'CELEBRATION') {
      for (let i = scheduled.length - 1; i >= 0; i -= 1) {
        if (actTime >= scheduled[i].at) {
          const item = scheduled[i];
          scheduled.splice(i, 1);
          item.fn();
        }
      }
    } else if (act === 'AMBIENT' && !reducedMotion && lake.uniforms.uTwilight.value > 0.36) {
      ambientFwTimer += dt;
      if (ambientFwTimer >= 4.4) {
        ambientFwTimer = 0;
        ambientBurstCount += 1;
        if (ambientBurstCount % 2 === 0) {
          // Feu d'artifice qui ecrit un voeu en etincelles vivantes (Paix, Bonheur, Sante, Amour, Joie, Espoir, Reussite)
          const wishLabel = AMBIENT_WISH_WORDS[Math.floor(ambientBurstCount / 2) % AMBIENT_WISH_WORDS.length];
          fw.spawnSparkText(wishLabel, {
            x: 3.4 + (Math.random() - 0.5) * 4.0,
            y: 16.0 + Math.random() * 1.6,
            z: -22,
            palette: (ambientBurstCount / 2) % 6,
            holdSec: 2.8,
            maxPoints: 260,
          });
        } else {
          fw.launchShell(1.5 + Math.random() * 11, 16.4 + Math.random() * 3.6, -23 - Math.random() * 5, { scale: 1.42 });
        }
      }
    }

    // Smooth camera
    camera.position.lerp(camGoalPos, Math.min(1, dt * 2.8));
    camYaw = THREE.MathUtils.lerp(camYaw, lookBiasYaw + dragYaw, Math.min(1, dt * 6.5));
    camPitch = THREE.MathUtils.lerp(camPitch, lookBiasPitch + dragPitch, Math.min(1, dt * 6.5));
    camera.rotation.set(camPitch, camYaw, 0);

    // Transition fluide des 6 Pierres : orbite calme au loin <-> plan face a l'utilisateur dans l'abri !
    const distToShelter = camera.position.distanceTo(shelterStonesGroup.position);
    const wantShowcase = inShelterView || distToShelter < 4.6;
    shelterShowcaseBlend = THREE.MathUtils.lerp(shelterShowcaseBlend, wantShowcase ? 1 : 0, Math.min(1, dt * 4.2));
    lifeRing1.rotation.z = elapsed * 0.14;
    lifeRing2.rotation.z = -elapsed * 0.10;
    lifeRing3.rotation.z = elapsed * 0.20;
    ringMatA.opacity = 0.42 * (1 - shelterShowcaseBlend * 0.78);
    ringMatB.opacity = 0.24 * (1 - shelterShowcaseBlend * 0.78);
    // Plan face a la camera (perpendiculaire au rayon de vue shelter -> camera)
    const dirToCam = new THREE.Vector3(
      camera.position.x - shelterStonesGroup.position.x,
      0,
      camera.position.z - shelterStonesGroup.position.z,
    ).normalize();
    const rightAxis = new THREE.Vector3(-dirToCam.z, 0, dirToCam.x);
    stoneOrbitMeshes.forEach((st, idx) => {
      const a = st.ang + elapsed * 0.22;
      const orbX = Math.cos(a) * 0.92;
      const orbY = Math.sin(elapsed * 1.4 + idx * 1.1) * 0.08;
      const orbZ = Math.sin(a) * 0.92;
      // Disposition claire en 2 rangees de 3 pierres face au regard (zero rotation fuyante)
      const col = (idx % 3) - 1; // -1, 0, +1
      const row = idx < 3 ? 0.5 : -0.5;
      const spreadX = col * 0.62;
      const faceX = rightAxis.x * spreadX + dirToCam.x * 0.18;
      const faceY = row * 0.50 + Math.sin(elapsed * 1.5 + idx * 0.9) * 0.035;
      const faceZ = rightAxis.z * spreadX + dirToCam.z * 0.18;
      st.holder.position.set(
        THREE.MathUtils.lerp(orbX, faceX, shelterShowcaseBlend),
        THREE.MathUtils.lerp(orbY, faceY, shelterShowcaseBlend),
        THREE.MathUtils.lerp(orbZ, faceZ, shelterShowcaseBlend),
      );
      const spinSpeed = THREE.MathUtils.lerp(0.85, 0.28, shelterShowcaseBlend);
      st.gem.rotation.y = elapsed * spinSpeed + idx;
      st.gem.rotation.x = Math.sin(elapsed * 0.6 + idx) * 0.12;
    });

    const sockWorld = new THREE.Vector3();
    // Animation squelettique Blender (AnimationMixer) : pieds strictement fixes au sol, zero glissement, vrais genoux/bras/tete !
    characters.forEach((ch) => {
      const br = (Math.sin(elapsed * 1.4 + ch.id * 2.1) * 0.5 + 0.5);
      if (ch.isBlenderHuman) {
        ch.root.position.set(ch.baseX, 0.28, ch.baseZ);
        ch.root.rotation.y = ch.baseYaw ?? Math.PI * 0.5;
        ch.hip.position.y = 0;
        ch.torso.rotation.set(0, 0, 0);
        if (ch.mixer && !reducedMotion) ch.mixer.update(dt);
        if (ch.lanternSocket && ch.holdsLantern) {
          ch.lanternSocket.getWorldPosition(sockWorld);
          ch.root.worldToLocal(sockWorld);
          ch.heldLantern.group.position.set(sockWorld.x, sockWorld.y - 0.14 * ch.scale, sockWorld.z);
          ch.heldLantern.group.rotation.set(0, 0, 0);
        }
        if (ch.id === 0 && ch.action) {
          const frac = (ch.action.time % (ch.clipDuration || 10.0)) / (ch.clipDuration || 10.0);
          ch.heldLantern.group.visible = frac < 0.56 || frac > 0.90;
          if (frac >= 0.55 && frac < 0.62 && !ch.releasedThisCycle) {
            ch.releasedThisCycle = true;
            addWake(PIER_END_X + 0.34, ch.baseZ, 1.35);
          } else if (frac < 0.15) {
            ch.releasedThisCycle = false;
          }
        }
        ch.faceGlow.position.set(0, 1.35 * ch.scale, 0.44 * ch.scale);
        ch.faceGlow.intensity = ch.heldLantern.group.visible ? 2.6 : 0.85;
        ch.breath.material.opacity = br * 0.34;
        ch.breath.position.set(0, 1.62 * ch.scale + br * 0.06 * ch.scale, (0.24 + br * 0.26) * ch.scale);
      } else {
        const cycle = ((elapsed + ch.cyclePhase) % 14.0) / 14.0;
        const kneel = ch.id === 0 && cycle > 0.22 && cycle < 0.72 ? Math.sin(((cycle - 0.22) / 0.5) * Math.PI) : 0;
        ch.root.rotation.y = Math.PI * 0.5;
        ch.root.position.set(ch.baseX, 0.28, ch.baseZ);
        ch.hip.position.y = (0.80 - kneel * 0.14) * ch.scale;
        ch.legL.rotation.x = kneel * 0.18;
        ch.legR.rotation.x = -kneel * 0.18;
        ch.torso.rotation.x = kneel * 0.58;
        ch.armL.rotation.x = -0.58 - kneel * 0.82;
        ch.armR.rotation.x = -0.58 - kneel * 0.82;
        ch.breath.material.opacity = br * 0.34;
        ch.breath.position.set(0, 0.86 * ch.scale + br * 0.06 * ch.scale, (0.24 + br * 0.26) * ch.scale);
      }
    });

    // Branches flexibles sous le vent : le tronc reste droit et enracine, il ne flechit legerement que par FORT vent !
    windGustBoost *= Math.pow(0.66, dt);
    const baseBreeze = 0.22 + 0.42 * Math.pow(0.5 + 0.5 * Math.sin(elapsed * 0.42), 2.4);
    const gustEnv = baseBreeze + windGustBoost * 2.15;
    const strongGust = Math.max(0, gustEnv - 0.88);
    swayingTrees.forEach((tr) => {
      const ud = tr.userData;
      const trunkWave = Math.sin(elapsed * 1.15 * ud.stiffness + ud.windPhase);
      // Tronc quasi immobile en brise normale ; legerement incline uniquement en forte rafale
      tr.rotation.z = ud.baseLeanZ - strongGust * (0.042 + 0.022 * trunkWave);
      tr.rotation.x = ud.baseLeanX + strongGust * Math.cos(elapsed * 0.9 + ud.windPhase) * 0.018;
      // Chaque branche plie et se couche independamment dans le sens du vent
      for (const b of ud.boughs) {
        const flex = 0.45 + b.u * 0.95;
        const flutter = Math.sin(elapsed * (1.7 + b.u * 1.5) * ud.stiffness + b.phase)
          + 0.45 * Math.sin(elapsed * 3.8 + b.phase * 1.7);
        const windAlign = Math.cos(b.az);
        const leewardBend = (0.055 + 0.048 * flutter) * gustEnv * flex;
        b.mesh.rotation.x = b.baseRotX + leewardBend * (0.45 + 0.55 * windAlign);
        b.mesh.rotation.z = b.baseRotZ - leewardBend * 0.65 * Math.sin(b.az);
        b.mesh.rotation.y = b.baseRotY + flutter * 0.028 * gustEnv * flex;
      }
    });

    // Cycle solaire/lunaire reel synchronise sur l'horloge locale
    applySolarAtmosphere(false);
    shoreObj.fadeSnowTrails();

    if (travelRingAge < 1.1) {
      travelRingAge += dt;
      const p = Math.min(1, travelRingAge / 1.1);
      travelRing.scale.setScalar(0.55 + p * 1.45);
      travelRingMat.opacity = (1 - p) * 0.72;
      if (p >= 1) travelRing.visible = false;
    }

    // Boules de neige lancees (gravite, rebond neige ou plouf dans le lac !)
    for (let i = thrownBalls.length - 1; i >= 0; i -= 1) {
      const tb = thrownBalls[i];
      tb.life += dt;
      tb.vy -= 9.8 * dt;
      tb.mesh.position.x += tb.vx * dt;
      tb.mesh.position.y += tb.vy * dt;
      tb.mesh.position.z += tb.vz * dt;
      const bx = tb.mesh.position.x;
      const by = tb.mesh.position.y;
      const bz = tb.mesh.position.z;
      const bankX = shorelineXAtZ(bz);
      if (bx > bankX && by <= LAKE_Y + tb.radius) {
        addWake(bx, bz, 1.65 + tb.radius * 3.0);
        spawnIcePatch(bx, bz, 0.9 + tb.radius * 3.4);
        sound?.playWaterPlop(0.95 + tb.radius);
        emitSnowPuff(bx, LAKE_Y + 0.08, bz, 10);
        scene.remove(tb.mesh);
        thrownBalls.splice(i, 1);
        continue;
      }
      if (bx <= bankX && by <= LAKE_Y + 0.22 + tb.radius) {
        tb.mesh.position.y = LAKE_Y + 0.22 + tb.radius;
        tb.vy = Math.abs(tb.vy) * 0.32;
        tb.vx *= 0.65;
        tb.vz *= 0.65;
        emitSnowPuff(bx, by, bz, 6);
      }
      if (tb.life > 3.2) {
        emitSnowPuff(bx, by, bz, 10);
        scene.remove(tb.mesh);
        thrownBalls.splice(i, 1);
      }
    }

    // Plaques de glace et flaques flottantes formees par les boules de neige (ondulent + fondent doucement)
    for (let i = icePatches.length - 1; i >= 0; i -= 1) {
      const ip = icePatches[i];
      ip.life += dt;
      ip.mesh.position.y = LAKE_Y + 0.014 + Math.sin(elapsed * 1.45 + ip.phase) * 0.006;
      ip.mesh.rotation.z += Math.sin(elapsed * 0.4 + ip.phase) * 0.0005;
      const grow = Math.min(1, ip.life / 0.42);
      const melt = ip.life > 45 ? Math.max(0, 1 - (ip.life - 45) / 14) : 1;
      ip.mesh.scale.setScalar(ip.baseSz * (0.35 + 0.65 * grow) * Math.max(0.25, melt));
      ip.mat.opacity = 0.92 * melt;
      if (melt <= 0.01) {
        scene.remove(ip.mesh);
        ip.mat.dispose();
        icePatches.splice(i, 1);
      }
    }

    // Poudre de neige interactive qui retombe
    const pfArr = puffGeo.attributes.position.array;
    let pfDirty = false;
    for (let i = 0; i < puffCount; i += 1) {
      const pv = puffVel[i];
      if (pv.life > 0) {
        pv.life -= dt;
        pfArr[i * 3] += pv.vx * dt;
        pfArr[i * 3 + 1] += pv.vy * dt;
        pfArr[i * 3 + 2] += pv.vz * dt;
        pv.vy -= 2.4 * dt;
        if (pv.life <= 0) pfArr[i * 3 + 1] = -999;
        pfDirty = true;
      }
    }
    if (pfDirty) puffGeo.attributes.position.needsUpdate = true;

    // Lanternes en papier & 220 points lointains (+ etiquettes projetees des lanternes marquees)
    const uLant = lake.uniforms.uLanterns.value;
    const markedLabels = [];
    lanterns.forEach((l, i) => {
      if (!l.isMusical && !l.isMarked) {
        l.z -= l.speed * dt;
        l.x += Math.sin(elapsed * 0.45 + l.phase) * 0.08 * dt;
        if (l.z < -42) {
          l.z = -3.8 - Math.random() * 2.5;
          l.x = 2.6 + Math.random() * 3.8;
        }
      } else {
        l.z = l.z + Math.sin(elapsed * 0.5 + l.phase) * 0.015 * dt;
      }
      const markBoost = l.isMarked ? 0.34 + 0.14 * Math.sin(elapsed * 3.2 + l.phase) : 0;
      const flick = 0.86 + 0.14 * Math.sin(elapsed * 7.2 + l.phase)
        + (l.isMusical && musicPlaying && l.musicTrackIdx === activeMusicIdx ? 0.28 : 0)
        + markBoost;
      l.paperMat.uniforms.uFlicker.value = flick;
      l.flame.scale.setScalar(0.88 + 0.22 * Math.sin(elapsed * 11 + l.phase));
      l.group.position.set(l.x, LAKE_Y + Math.sin(elapsed * 1.9 + l.phase) * 0.015, l.z);
      l.group.rotation.z = Math.sin(elapsed * 1.2 + l.phase) * 0.035;
      if (l.sealRing && l.isMarked) {
        l.sealRing.scale.setScalar(1.0 + 0.08 * Math.sin(elapsed * 2.8 + l.phase));
      }
      uLant[i].set(l.x, LAKE_Y, l.z, flick * (l.isMarked ? 1.45 : (l.isMusical && musicPlaying && l.musicTrackIdx === activeMusicIdx ? 1.55 : 1.0)));

      if (l.isMarked && l.wishData) {
        projVec.set(l.x, LAKE_Y + 0.62 * l.scale, l.z).project(camera);
        if (projVec.z < 1 && projVec.z > -1) {
          markedLabels.push({
            id: i,
            x: (projVec.x * 0.5 + 0.5) * width,
            y: (-projVec.y * 0.5 + 0.5) * height,
            wish: l.wishData,
          });
        }
      }
    });
    if (options.onLanternLabelsUpdate) options.onLanternLabelsUpdate(markedLabels);

    // Ascension douce des lanternes volantes (reste sous le grand decompte 3D)
    for (const sl of skyLanterns) {
      sl.y += sl.vy * dt;
      if (sl.y > 10.6) sl.y = 1.6;
      sl.group.position.set(sl.x + Math.sin(elapsed * 0.55 + sl.ph) * 0.55, sl.y, sl.z);
      sl.group.rotation.z = Math.sin(elapsed * 0.8 + sl.ph) * 0.08;
      sl.paperMat.uniforms.uFlicker.value = 0.86 + 0.16 * Math.sin(elapsed * 6.5 + sl.ph);
    }

    const fArr = farGeo.attributes.position.array;
    for (let i = 0; i < farCount; i += 1) {
      fArr[i * 3 + 2] -= farSpeed[i] * dt;
      if (fArr[i * 3 + 2] < -64) fArr[i * 3 + 2] = -14;
    }
    farGeo.attributes.position.needsUpdate = true;

    // Brume derivante
    for (const ms of mistSprites) {
      ms.sp.position.x += ms.vx * dt;
      if (ms.sp.position.x > 40) ms.sp.position.x = -8;
    }

    // Neige entrainee par les rafales de vent
    const sArr = snowGeo.attributes.position.array;
    for (let i = 0; i < snowCount; i += 1) {
      sArr[i * 3] += (0.28 + gustEnv * 1.65) * dt;
      if (sArr[i * 3] > 22) sArr[i * 3] = -12;
      sArr[i * 3 + 1] -= (0.45 + (i % 4) * 0.15) * dt;
      if (sArr[i * 3 + 1] < 0) sArr[i * 3 + 1] = 14.5;
    }
    snowGeo.attributes.position.needsUpdate = true;

    // Feux d'artifice physiques (starburst optiques + longues aiguilles + nuage colore interne)
    fw.step(dt);
    const fl = fw.getFlash();
    flashLight.intensity = 225 * fl.strength;
    lake.uniforms.uFlashColor.value.setRGB(fl.color[0], fl.color[1], fl.color[2]);
    lake.uniforms.uFlashStrength.value = fl.strength;

    for (let i = 0; i < maxFwStars; i += 1) {
      const pi = i * 3;
      const li = i * 12;
      if (i < fw.stars.length) {
        const s = fw.stars[i];
        const [r, g, b, a] = fw.starColor(s);
        const tailStretch = s.trail ? 2.6 : 1.1;
        const tx = s.tx ?? s.px;
        const ty = s.ty ?? s.py;
        const tz = s.tz ?? s.pz;
        const ex = s.x + (tx - s.x) * tailStretch;
        const ey = s.y + (ty - s.y) * tailStretch;
        const ez = s.z + (tz - s.z) * tailStretch;
        fwStarPos[pi] = s.x; fwStarPos[pi + 1] = s.y; fwStarPos[pi + 2] = s.z;
        fwStarCol[pi] = r * a; fwStarCol[pi + 1] = g * a; fwStarCol[pi + 2] = b * a;

        // Segment de tete incandescent (px -> x)
        fwLinePos[li] = s.px; fwLinePos[li + 1] = s.py; fwLinePos[li + 2] = s.pz;
        fwLinePos[li + 3] = s.x; fwLinePos[li + 4] = s.y; fwLinePos[li + 5] = s.z;
        fwLineCol[li] = r * a * 0.55; fwLineCol[li + 1] = g * a * 0.55; fwLineCol[li + 2] = b * a * 0.55;
        fwLineCol[li + 3] = r * a; fwLineCol[li + 4] = g * a; fwLineCol[li + 5] = b * a;

        // Segment de trainee longue effilee (ex -> px)
        fwLinePos[li + 6] = ex; fwLinePos[li + 7] = ey; fwLinePos[li + 8] = ez;
        fwLinePos[li + 9] = s.px; fwLinePos[li + 10] = s.py; fwLinePos[li + 11] = s.pz;
        fwLineCol[li + 6] = r * a * 0.04; fwLineCol[li + 7] = g * a * 0.04; fwLineCol[li + 8] = b * a * 0.04;
        fwLineCol[li + 9] = r * a * 0.55; fwLineCol[li + 10] = g * a * 0.55; fwLineCol[li + 11] = b * a * 0.55;
      } else {
        fwStarPos[pi + 1] = -999;
        fwLinePos[li + 1] = -999;
        fwLinePos[li + 4] = -999;
        fwLinePos[li + 7] = -999;
        fwLinePos[li + 10] = -999;
      }
    }
    fwPointsGeo.attributes.position.needsUpdate = true;
    fwPointsGeo.attributes.color.needsUpdate = true;
    fwLinesGeo.attributes.position.needsUpdate = true;
    fwLinesGeo.attributes.color.needsUpdate = true;

    for (let i = 0; i < smokePool.length; i += 1) {
      const sp = smokePool[i];
      if (i < fw.smoke.length) {
        const m = fw.smoke[i];
        const ageU = m.life / m.maxLife;
        sp.visible = true;
        sp.position.set(m.x, m.y, m.z);
        sp.scale.setScalar(m.size * 1.35);
        sp.material.color.setRGB(m.r * 0.92 + 0.08, m.g * 0.92 + 0.08, m.b * 0.92 + 0.08);
        sp.material.opacity = Math.max(0, Math.pow(1 - ageU, 1.55) * 0.52);
      } else {
        sp.visible = false;
      }
    }

    // Halos starburst optiques (eclats principaux + tete des fusees montantes)
    let flareCursor = 0;
    for (let i = 0; i < fw.flares.length && flareCursor < flarePool.length; i += 1) {
      const f = fw.flares[i];
      const sp = flarePool[flareCursor];
      flareCursor += 1;
      const u = f.life / f.maxLife;
      sp.visible = true;
      sp.position.set(f.x, f.y, f.z);
      sp.scale.setScalar(f.size * (0.7 + u * 0.85));
      sp.material.color.setRGB(f.r * 0.85 + 0.15, f.g * 0.85 + 0.15, f.b * 0.85 + 0.15);
      sp.material.opacity = Math.max(0, Math.pow(1 - u, 1.7) * 0.95);
    }
    for (let i = 0; i < fw.rockets.length && flareCursor < flarePool.length; i += 1) {
      const r = fw.rockets[i];
      if (typeof r.x !== 'number') continue;
      const sp = flarePool[flareCursor];
      flareCursor += 1;
      sp.visible = true;
      sp.position.set(r.x, r.y, r.z);
      sp.scale.setScalar(2.4 * (r.scale || 1));
      sp.material.color.setRGB(1.0, 0.84, 0.52);
      sp.material.opacity = 0.85;
    }
    for (let i = flareCursor; i < flarePool.length; i += 1) {
      flarePool[i].visible = false;
    }

    // Wake uniforms
    const uWk = lake.uniforms.uWake.value;
    for (let i = 0; i < wakes.length; i += 1) {
      const w = wakes[i];
      if (w.strength > 0.002) {
        w.age += dt;
        w.strength *= Math.pow(0.28, dt);
      } else {
        w.strength = 0;
      }
      uWk[i].set(w.x, w.z, w.age, w.strength);
    }

    // PASSE 1 : REFLEXION PLANAIRE REELLE (montagnes, cabane, arbres, personnages, lanternes, etoiles, feux !)
    lake.uniforms.uTime.value = elapsed;
    lake.uniforms.uCamPos.value.copy(camera.position);
    lake.mesh.visible = false;

    mirrorCam.position.set(camera.position.x, 2 * LAKE_Y - camera.position.y, camera.position.z);
    mirrorCam.rotation.set(-camera.rotation.x, camera.rotation.y, 0);
    mirrorCam.fov = camera.fov;
    mirrorCam.aspect = camera.aspect;
    mirrorCam.updateProjectionMatrix();
    mirrorCam.updateMatrixWorld();

    texMat.copy(texBias).multiply(mirrorCam.projectionMatrix).multiply(mirrorCam.matrixWorldInverse);
    lake.uniforms.uTexMatrix.value.copy(texMat);

    renderer.setRenderTarget(reflectRT);
    renderer.clear();
    renderer.render(scene, mirrorCam);
    renderer.setRenderTarget(null);

    // PASSE 2 : SCENE PRINCIPALE AVEC LE VRAI REFLET
    lake.mesh.visible = true;
    renderer.render(scene, camera);
    rafId = window.requestAnimationFrame(tick);
  };

  applySolarAtmosphere(true);
  resize();
  window.addEventListener('resize', resize);
  rafId = window.requestAnimationFrame(tick);

  return {
    mode: isLite ? 'lite' : '3d',
    getRemovedObjects: () => [...removedObjectsLog],
    startFinalThree,
    startCelebration,
    focusPier,
    resetCamera,
    focusCharacter,
    sendWishLantern,
    clearMarkedLanterns,
    focusMarkedLantern,
    triggerWindGust,
    clearSnowTrails: () => shoreObj.clearSnow(),
    setSolarHour: (h) => {
      solarOverrideHour = typeof h === 'number' && Number.isFinite(h) ? h : null;
      applySolarAtmosphere(true);
    },
    launchShellType: (type) => {
      fw.launchShell(2.5 + Math.random() * 6, 16.8 + Math.random() * 3.0, -24, { type, scale: 1.48 });
    },
    isSnowAt: (cx, cy) => {
      ndc.x = (cx / width) * 2 - 1;
      ndc.y = -(cy / height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObject(shoreObj.snowMesh, false);
      if (hits.length === 0) return false;
      const pt = hits[0].point;
      return pt.x < shorelineXAtZ(pt.z) + 0.08 && pt.z > -18 && pt.z < 12;
    },
    interactSnowAt: (cx, cy, dx, dy) => {
      ndc.x = (cx / width) * 2 - 1;
      ndc.y = -(cy / height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObject(shoreObj.snowMesh, false);
      if (hits.length > 0) {
        const pt = hits[0].point;
        if (pt.x < shorelineXAtZ(pt.z) + 0.08) {
          shoreObj.pushSnowAt(pt.x, pt.z);
          if (!activeBall.rolling) {
            activeBall.rolling = true;
            activeBall.radius = 0.08;
            activeBall.mesh.visible = true;
          } else {
            activeBall.radius = Math.min(0.24, activeBall.radius + Math.hypot(dx, dy) * 0.0014);
          }
          activeBall.vx = pt.x - (activeBall.wx || pt.x);
          activeBall.vz = pt.z - (activeBall.wz || pt.z);
          activeBall.wx = pt.x;
          activeBall.wy = pt.y + activeBall.radius * 0.85;
          activeBall.wz = pt.z;
          activeBall.mesh.scale.setScalar(activeBall.radius);
          activeBall.mesh.position.set(activeBall.wx, activeBall.wy, activeBall.wz);
          emitSnowPuff(pt.x, pt.y, pt.z, 2);
          return true;
        }
      }
      return false;
    },
    releaseSnowAt: (cx, cy) => {
      if (!activeBall.rolling) return false;
      activeBall.rolling = false;
      activeBall.mesh.visible = false;
      const proj = new THREE.Mesh(snowBallGeo, snowBallMat);
      proj.scale.setScalar(activeBall.radius);
      proj.position.set(activeBall.wx, activeBall.wy, activeBall.wz);
      scene.add(proj);
      // Vise la direction exacte du lancer (ou vers le point du lac pointe par le curseur apres rotation !)
      let vx = activeBall.vx * 24;
      let vz = activeBall.vz * 24;
      const spd = Math.hypot(vx, vz);
      if (typeof cx === 'number' && typeof cy === 'number') {
        ndc.x = (cx / width) * 2 - 1;
        ndc.y = -(cy / height) * 2 + 1;
        raycaster.setFromCamera(ndc, camera);
        const target = new THREE.Vector3();
        if (raycaster.ray.intersectPlane(lakeHitPlane, target)) {
          const dx = target.x - activeBall.wx;
          const dz = target.z - activeBall.wz;
          const dist = Math.hypot(dx, dz);
          if (dist > 0.8 && target.x > shorelineXAtZ(target.z) - 0.5) {
            const airT = 0.72 + Math.min(0.45, dist * 0.032);
            vx = dx / airT;
            vz = dz / airT;
          }
        }
      }
      if (spd < 0.25 && Math.hypot(vx, vz) < 0.5) {
        const fwd = new THREE.Vector3();
        camera.getWorldDirection(fwd);
        vx = fwd.x * 8.2;
        vz = fwd.z * 8.2;
      }
      vx = Math.max(-14, Math.min(14, vx));
      vz = Math.max(-14, Math.min(14, vz));
      thrownBalls.push({
        mesh: proj,
        radius: activeBall.radius,
        vx,
        vy: 3.9 + activeBall.radius * 6.0,
        vz,
        life: 0,
      });
      return true;
    },
    celebrateFriendWish,
    setActiveMusicTrack(idx, playing) {
      activeMusicIdx = idx;
      musicPlaying = Boolean(playing);
    },
    addDragLook(dx, dy) {
      dragYaw += dx * 0.0055;
      dragPitch = Math.max(-0.28, Math.min(0.62, dragPitch + dy * 0.0042));
    },
    tapAt(cx, cy, handlers = {}) {
      sound?.unlock();
      ndc.x = (cx / width) * 2 - 1;
      ndc.y = -(cy / height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);

      // 0) Appui sur une Pierre d'Infinite 3D sous l'abri -> entre face aux pierres & ouvre sa grande carte
      const stoneHits = raycaster.intersectObjects(shelterStonesGroup.children, true);
      const stoneFound = stoneHits.find((h) => typeof h.object.userData?.stoneSlug === 'string');
      if (stoneFound && handlers.onStoneClick) {
        focusShelter();
        handlers.onStoneClick(stoneFound.object.userData.stoneSlug);
        return;
      }

      // 0B) Appui sur le hangar/abri Blender -> entre proprement devant l'abri face aux 6 pierres (jamais derriere !)
      const shelterTargets = blenderShelterRoot ? [blenderShelterRoot] : [shelterObj];
      const shelterHits = raycaster.intersectObjects(shelterTargets, true);
      if (shelterHits.length > 0) {
        focusShelter();
        return;
      }

      // 1) Appui sur un personnage -> rapproche la camera de son geste
      const charHits = raycaster.intersectObjects(characters.map((c) => c.root), true);
      if (charHits.length > 0 && typeof charHits[0].object.userData?.characterId === 'number') {
        inShelterView = false;
        focusCharacter(charHits[0].object.userData.characterId);
        return;
      }

      // 2) Appui sur une lanterne musicale ou de voeu marquee
      const lHits = raycaster.intersectObjects(lanternGroup.children, true);
      const found = lHits.find((h) => typeof h.object.userData?.lanternIdx === 'number');
      if (found) {
        const lObj = lanterns[found.object.userData.lanternIdx];
        addWake(lObj.x, lObj.z, 1.45);
        sound?.playWaterPlop(0.9);
        if (lObj.isMarked && lObj.wishData && handlers.onWishLanternClick) {
          focusMarkedLantern(found.object.userData.lanternIdx);
          handlers.onWishLanternClick(lObj.wishData);
        } else if (lObj.isMusical && handlers.onMusicLanternClick) {
          handlers.onMusicLanternClick(lObj.musicTrackIdx);
        } else {
          fw.launchShell(lObj.x, 16.6, lObj.z - 6, { type: 'chrysanthemum', scale: 1.12 });
        }
        return;
      }

      // 3) Clic sur le ponton ou la berge enneigee -> deplacement fluide vers l'endroit choisi !
      const pierTarget = blenderPierRoot || pier;
      const walkHits = raycaster.intersectObjects([pierTarget, shoreObj.snowMesh], true);
      const validWalk = walkHits.find((h) => {
        const pt = h.point;
        if (pt.y > 0.9 || pt.y < LAKE_Y - 0.1) return false;
        const isGroundSnow = h.object === shoreObj.snowMesh;
        return !isGroundSnow || pt.x < shorelineXAtZ(pt.z) + 0.08;
      });
      if (validWalk) {
        const sp = validWalk.point;
        // Si le clic est tout pres de l'abri, entre proprement dans l'abri face aux 6 pierres
        if (Math.hypot(sp.x + 3.45, sp.z + 2.5) < 2.65) {
          focusShelter();
          return;
        }
        inShelterView = false;
        const gx = Math.max(-7.8, Math.min(4.2, sp.x));
        const gz = Math.max(-14.0, Math.min(10.5, sp.z));
        const gy = Math.max(1.58, sp.y + 1.56);
        camGoalPos.set(gx, gy, gz);
        showTravelMarker(sp.x, Math.max(LAKE_Y + 0.04, sp.y), sp.z);
        if (validWalk.object === shoreObj.snowMesh) {
          shoreObj.pushSnowAt(sp.x, sp.z, 0, -1);
          emitSnowPuff(sp.x, sp.y, sp.z, 5);
        }
        return;
      }

      // 3) Toucher l'eau -> onde + ploc
      const hitW = new THREE.Vector3();
      if (raycaster.ray.intersectPlane(lakeHitPlane, hitW) && hitW.x > shorelineXAtZ(hitW.z) - 0.2) {
        addWake(hitW.x, hitW.z, 1.55);
        sound?.playWaterPlop(0.95);
        return;
      }

      // 4) Toucher le ciel -> lance une fusee realiste vers cet endroit exact !
      const dir = raycaster.ray.direction.clone();
      const pt = raycaster.ray.origin.clone().addScaledVector(dir, 26);
      fw.launchShell(pt.x, Math.max(13.8, pt.y + 3.2), Math.min(-18, pt.z), { scale: 1.18 });
    },
    getAct: () => act,
    dispose() {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      dayEnvRT?.dispose();
      nightEnvRT?.dispose();
      pmrem.dispose();
      reflectRT.dispose();
      renderer.dispose();
    },
  };
}
