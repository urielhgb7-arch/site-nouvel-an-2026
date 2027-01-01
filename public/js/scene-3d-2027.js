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

/**
 * @brief Genere une texture Canvas procedurale (nuage/brume, etincelle, halo lanterne, astre).
 * @param {'mist'|'spark'|'lantern'|'celestial'|'smoke'} kind Type de sprite.
 * @return {THREE.CanvasTexture} Texture Three.js.
 */
function createSoftSprite(kind) {
  const size = kind === 'mist' || kind === 'celestial' || kind === 'smoke' ? 128 : 64;
  const cvs = document.createElement('canvas');
  cvs.width = size;
  cvs.height = size;
  const ctx = cvs.getContext('2d');
  const mid = size * 0.5;
  const grad = ctx.createRadialGradient(mid, mid, 2, mid, mid, mid);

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

  const colors = ['#091712', '#0e2119', '#142d22', '#1a382b', '#10261d'];
  let seed = 7319;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let row = 0; row < 15; row += 1) {
    const u = row / 14;
    const baseY = S * (0.90 - u * 0.78);
    const span = S * (0.43 * Math.pow(1 - u * 0.78, 0.72) + 0.06);
    for (const side of [-1, 1]) {
      const tipX = S * 0.5 + side * span * (0.85 + rnd() * 0.2);
      const tipY = baseY - (14 + rnd() * 14) * (1 - u * 0.45);
      for (let n = 0; n < 18; n += 1) {
        const nu = n / 17;
        const ax = S * 0.5 + (tipX - S * 0.5) * nu;
        const ay = baseY + (tipY - baseY) * nu;
        for (const ns of [-1, 1]) {
          const len = (10 + rnd() * 12) * (1 - nu * 0.35);
          const ang = Math.atan2(tipY - baseY, tipX - S * 0.5) + ns * (0.52 + rnd() * 0.45);
          ctx.strokeStyle = colors[Math.floor(rnd() * colors.length)];
          ctx.lineWidth = 1.9 + rnd() * 0.9;
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(ax + Math.cos(ang) * len, ay + Math.sin(ang) * len);
          ctx.stroke();
          if (rnd() > 0.64 && nu < 0.8) {
            ctx.strokeStyle = `rgba(205, 222, 240, ${(0.34 + rnd() * 0.44).toFixed(2)})`;
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(ax + Math.cos(ang) * len * 0.3, ay + Math.sin(ang) * len * 0.3);
            ctx.lineTo(ax + Math.cos(ang) * len * 0.86, ay + Math.sin(ang) * len * 0.86);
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
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(leanX * 0.14 + (rnd() - 0.5) * 0.16, h * 0.28, leanZ * 0.25),
    new THREE.Vector3(leanX * 0.48 + (rnd() - 0.5) * 0.22, h * 0.62, leanZ * 0.62),
    new THREE.Vector3(leanX, h, leanZ),
  ];
  const trunkCurve = new THREE.CatmullRomCurve3(curvePts);
  const trunkGeo = new THREE.TubeGeometry(trunkCurve, 12, 0.14, 7, false);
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

  const boughGeo = new THREE.PlaneGeometry(1.0, 1.0);
  boughGeo.translate(0, 0.45, 0);
  for (let t = 0; t < 13; t += 1) {
    const u = t / 12;
    const pt = trunkCurve.getPoint(Math.min(0.98, 0.12 + u * 0.85));
    const reach = (2.25 * Math.pow(1 - u * 0.82, 0.76) + 0.34) * (0.88 + rnd() * 0.24);
    const count = Math.max(4, Math.round(9 - u * 4.5));
    const phase = t * 2.39996 + rnd() * 0.4;
    for (let k = 0; k < count; k += 1) {
      const m = new THREE.Mesh(boughGeo, frondMat);
      m.position.set(pt.x, pt.y, pt.z);
      m.scale.set(reach * 0.92, reach, 1);
      m.rotation.order = 'YXZ';
      const az = phase + (k / count) * Math.PI * 2 + (rnd() - 0.5) * 0.28;
      m.rotation.y = az;
      // Branches basses alourdies par la neige, legerement asymetriques sous le vent
      const windDroop = Math.cos(az) * 0.11;
      m.rotation.x = Math.PI * 0.56 + (1 - u) * 0.24 + windDroop + (rnd() - 0.5) * 0.12;
      g.add(m);
    }
  }
  g.userData = {
    baseLeanZ: -(0.025 + rnd() * 0.035),
    baseLeanX: (rnd() - 0.5) * 0.025,
    windPhase: rnd() * Math.PI * 2,
    stiffness: 0.75 + rnd() * 0.55,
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
    let wy = LAKE_Y + 0.22;
    if (distFromBank < -1.2) {
      wy = LAKE_Y + 0.22 + Math.sin(wx * 0.25 + z * 0.18) * 0.18 + Math.min(1.8, (-distFromBank - 1.2) * 0.08);
      tmp.copy(drySnow);
    } else if (distFromBank < 0.08) {
      const k = (distFromBank + 1.2) / 1.28;
      wy = THREE.MathUtils.lerp(LAKE_Y + 0.22, LAKE_Y + 0.012, k * k);
      tmp.copy(drySnow).lerp(wetSnow, k * 0.92);
    } else if (distFromBank < 0.34) {
      wy = LAKE_Y + 0.008;
      tmp.copy(wetSnow).lerp(iceRim, 0.52);
    } else {
      wy = LAKE_Y - (distFromBank - 0.34) * 0.48;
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
    const bx = shorelineXAtZ(rz) - 0.24 - (idx % 3) * 0.36;
    const sc = 0.62 + (idx % 4) * 0.28;
    const rMesh = new THREE.Mesh(rockGeo, idx % 3 === 0 ? warmStoneMat : rockMat);
    rMesh.scale.set(sc * 1.28, sc * 0.56, sc * 0.96);
    rMesh.position.set(bx, LAKE_Y + 0.015, rz);
    rMesh.rotation.set(idx * 0.4, idx * 1.2, 0.1);
    group.add(rMesh);

    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.46), snowCapMat);
    cap.scale.set(sc * 1.16, sc * 0.34, sc * 0.86);
    cap.position.set(bx - 0.04, LAKE_Y + 0.13 * sc, rz);
    group.add(cap);
  });

  // 64 galets de riviere sombres & lisses immerges dans les hauts-fonds transparents (effet photo OG !)
  let pSeed = 4099;
  const pRnd = () => {
    pSeed = (pSeed * 16807) % 2147483647;
    return (pSeed - 1) / 2147483646;
  };
  for (let i = 0; i < 64; i += 1) {
    const pz = -16.5 + pRnd() * 24.5;
    const distOut = -0.35 + pRnd() * 2.95;
    const px = shorelineXAtZ(pz) + distOut;
    const sx = 0.42 + pRnd() * 0.95;
    const sy = 0.18 + pRnd() * 0.24;
    const sz = 0.38 + pRnd() * 0.82;
    const pm = new THREE.Mesh(pebbleGeo, i % 3 === 0 ? warmStoneMat : wetPebbleMat);
    pm.scale.set(sx, sy, sz);
    const depth = Math.max(0.02, distOut * 0.12);
    pm.position.set(px, LAKE_Y - depth + sy * 0.14, pz);
    pm.rotation.set(pRnd() * 0.5, pRnd() * Math.PI * 2, pRnd() * 0.4);
    group.add(pm);
  }

  return { group, snowMesh, pushSnowAt, fadeSnowTrails, clearSnow };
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
 * @brief Construit un personnage hivernal articule (adulte ou enfant, manteau, echarpe, bonnet, bras mobiles + buee).
 * @param {{ id: number, coat: string, beanie: string, scarf: string, scale: number, x: number, z: number }} cfg
 * @param {THREE.CanvasTexture} lanternTex Halo de la lanterne portee.
 * @param {THREE.CanvasTexture} mistTex Texture de buee.
 * @return {object} Structure animee du personnage.
 */
function buildAnimatedCharacter(cfg, lanternTex, mistTex) {
  const root = new THREE.Group();
  root.position.set(cfg.x, 0.28, cfg.z);
  const sc = cfg.scale;

  const coatMat = new THREE.MeshStandardMaterial({ color: cfg.coat, roughness: 0.90, metalness: 0.0, envMapIntensity: 0.16 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: '#1b2029', roughness: 0.92, metalness: 0.0, envMapIntensity: 0.1 });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#bd8565', roughness: 0.72, metalness: 0.0, envMapIntensity: 0.18 });
  const knitMat = new THREE.MeshStandardMaterial({ color: cfg.beanie, roughness: 0.96, metalness: 0.0, envMapIntensity: 0.08 });
  const scarfMat = new THREE.MeshStandardMaterial({ color: cfg.scarf, roughness: 0.94, metalness: 0.0 });
  const bootMat = new THREE.MeshStandardMaterial({ color: '#141312', roughness: 0.78 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: '#2b2420', roughness: 0.9 });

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

  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.115 * sc, 0.042 * sc, 10, 18), scarfMat);
  scarf.rotation.x = Math.PI * 0.52;
  scarf.position.y = 0.71 * sc;
  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.068 * sc, 0.28 * sc, 0.026 * sc), scarfMat);
  scarfTail.position.set(0.055 * sc, 0.54 * sc, 0.165 * sc);
  scarfTail.rotation.x = -0.14;
  scarfTail.rotation.z = 0.08;

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.056 * sc, 0.064 * sc, 0.12 * sc, 10), skinMat);
  neck.position.y = 0.75 * sc;

  // Tete ovale proportionnee + nez discret + bonnet en laine a revers
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.118 * sc, 16, 14), skinMat);
  head.scale.set(0.92, 1.08, 0.98);
  head.position.y = 0.89 * sc;
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018 * sc, 0.042 * sc, 6), skinMat);
  nose.rotation.x = Math.PI * 0.45;
  nose.position.set(0, 0.88 * sc, 0.118 * sc);
  const beanie = new THREE.Mesh(new THREE.SphereGeometry(0.124 * sc, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), knitMat);
  beanie.scale.set(0.96, 1.08, 1.02);
  beanie.position.set(0, 0.915 * sc, -0.008 * sc);
  const beanieCuff = new THREE.Mesh(new THREE.TorusGeometry(0.118 * sc, 0.022 * sc, 8, 18), knitMat);
  beanieCuff.rotation.x = Math.PI * 0.48;
  beanieCuff.position.set(0, 0.925 * sc, -0.005 * sc);
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.036 * sc, 10, 8), knitMat);
  pom.position.set(0, 1.06 * sc, -0.035 * sc);

  // Bras articules (epaule + coude flechi + avant-bras + moufle chaude)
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
    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.048 * sc, 0.040 * sc, 0.24 * sc, 10), coatMat);
    fore.position.y = -0.12 * sc;
    const mitten = new THREE.Mesh(new THREE.SphereGeometry(0.044 * sc, 10, 8), gloveMat);
    mitten.scale.set(0.95, 1.18, 0.85);
    mitten.position.y = -0.26 * sc;
    elbow.add(elbowJoint, fore, mitten);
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

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#040812');
  scene.fog = new THREE.FogExp2('#070f1e', 0.0115);

  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 260);
  camera.rotation.order = 'YXZ';
  const defaultCamPos = new THREE.Vector3(1.5, 2.05, 6.85);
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
  const shelterGlow = new THREE.PointLight('#ffa94b', 11.5, 16, 1.4);
  shelterGlow.position.set(-3.4, 2.4, -3.5);
  const flashLight = new THREE.PointLight('#ffcf78', 0, 95, 1.0);
  flashLight.position.set(4, 13, -18);
  scene.add(hemi, moonLight, shelterGlow, flashLight);

  const mistTex = createSoftSprite('mist');
  const smokeTex = createSoftSprite('smoke');
  const sparkTex = createSoftSprite('spark');
  const lanternTex = createSoftSprite('lantern');
  const celestialTex = createSoftSprite('celestial');

  // Ciel dynamique synchronise sur l'heure solaire reelle + voile subtil de Voie lactee la nuit
  const skyUniforms = {
    uHorizon: { value: new THREE.Color('#101d32') },
    uZenith: { value: new THREE.Color('#040812') },
    uNight: { value: 0.92 },
  };
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(160, 32, 22),
    new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `
        uniform vec3 uHorizon;
        uniform vec3 uZenith;
        uniform float uNight;
        varying vec3 vP;
        float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise2(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        void main() {
          vec3 d = normalize(vP);
          float h = clamp(d.y * 1.45, 0.0, 1.0);
          vec3 sky = mix(uHorizon, uZenith, pow(h, 0.65));
          // Bande inclinee de la Voie lactee comme sur la photo OG (visible la nuit uniquement)
          float mwDist = abs(d.x * 0.72 + d.y * 0.54 - 0.14);
          float mwBand = exp(-mwDist * mwDist * 28.0) * smoothstep(0.05, 0.38, d.y) * smoothstep(-0.15, -0.55, d.z);
          float mwDust = noise2(d.xy * 12.0 + d.z * 7.0) * 0.6 + noise2(d.xy * 26.0) * 0.4;
          sky += vec3(0.18, 0.24, 0.36) * mwBand * mwDust * clamp((uNight - 0.35) / 0.5, 0.0, 1.0) * 0.55;
          gl_FragColor = vec4(sky, 1.0);
        }
      `,
    }),
  );
  scene.add(skyDome);

  const starCount = isLite ? 550 : 1400;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i += 1) {
    const r = 74 + Math.random() * 68;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    starPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    starPos[i * 3 + 1] = Math.abs(r * Math.cos(ph)) * 0.84 + 3.0;
    starPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: '#e6f0ff', size: 0.34, transparent: true, opacity: 0.82 });
  scene.add(new THREE.Points(starGeo, starMat));

  // Disque solaire reel + halo (suit l'heure locale)
  const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: celestialTex, color: '#ffe5a8', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  sunSprite.scale.set(16.0, 16.0, 1);
  scene.add(sunSprite);

  // Lune douce derriere les sommets
  const moonSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: celestialTex, color: '#e2eeff', transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  moonSprite.position.set(18, 17, -64);
  moonSprite.scale.set(9.5, 9.5, 1);
  scene.add(moonSprite);

  // Massif alpin 3D sculpte (arêtes glaciaires FBM, falaises rocheuses, neiges & base forestiere comme l'image OG !)
  const ridgeNoise = (x, z) => {
    const n1 = 1.0 - Math.abs(Math.sin(x * 0.14 + Math.cos(z * 0.09) * 1.6));
    const n2 = 1.0 - Math.abs(Math.sin(x * 0.31 - z * 0.22 + n1 * 1.2));
    const n3 = Math.abs(Math.cos(x * 0.62 + z * 0.48));
    return n1 * 0.56 + n2 * 0.30 + n3 * 0.14;
  };
  const aSegs = 200;
  const rSegs = 14;
  const mtnVerts = [];
  const mtnCols = [];
  const mtnIdx = [];
  const cForest = new THREE.Color('#081216');
  const cRock = new THREE.Color('#141c28');
  const cSnow = new THREE.Color('#cfe1f5');
  const cPeak = new THREE.Color('#eef5ff');
  const cTmp = new THREE.Color();

  for (let ri = 0; ri <= rSegs; ri += 1) {
    const v = ri / rSegs; // 0 = pied dans le lac -> 1 = crete eloignee
    const radius = 50 + v * 36;
    for (let ai = 0; ai <= aSegs; ai += 1) {
      const ang = (ai / aSegs) * Math.PI * 2;
      const wx = 4 + Math.cos(ang) * radius;
      const wz = -14 + Math.sin(ang) * radius;
      // Grand sommet alpin escarpe a droite/nord-est fidele a la photo OG + chaines arriere
      const heroAz = Math.exp(-Math.pow(((ang - 5.22 + Math.PI * 3) % (Math.PI * 2)) - Math.PI, 2) * 3.8);
      const secAz = Math.exp(-Math.pow(((ang - 4.48 + Math.PI * 3) % (Math.PI * 2)) - Math.PI, 2) * 4.5);
      const profile = Math.pow(v, 0.85) * Math.sin(v * Math.PI * 0.88 + 0.12);
      const crag = ridgeNoise(wx * 0.52, wz * 0.52);
      const macro = 9.5 + heroAz * 19.5 + secAz * 12.5 + Math.sin(ang * 5.0 + 0.4) * 4.6 + Math.cos(ang * 9.0 - 0.8) * 2.8;
      const wy = -1.6 + profile * macro * (0.45 + crag * 0.92);
      mtnVerts.push(wx, wy, wz);

      // Coloration realiste : sapins sombres en bas -> granit -> couloirs enneiges lumineux
      const alt = Math.max(0, (wy - 0.5) / 22.0);
      const snowMix = Math.max(0, Math.min(1, (alt - 0.18) * 1.45 + (crag - 0.56) * 0.85));
      if (alt < 0.16) cTmp.copy(cForest).lerp(cRock, alt / 0.16);
      else cTmp.copy(cRock).lerp(cSnow, snowMix * 0.86).lerp(cPeak, Math.pow(Math.max(0, alt - 0.45), 1.4) * 0.72);
      mtnCols.push(cTmp.r, cTmp.g, cTmp.b);
    }
  }
  const stride = aSegs + 1;
  for (let ri = 0; ri < rSegs; ri += 1) {
    for (let ai = 0; ai < aSegs; ai += 1) {
      const a = ri * stride + ai;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      mtnIdx.push(a, c, b, b, c, d);
    }
  }
  const mtnGeo = new THREE.BufferGeometry();
  mtnGeo.setAttribute('position', new THREE.Float32BufferAttribute(mtnVerts, 3));
  mtnGeo.setAttribute('color', new THREE.Float32BufferAttribute(mtnCols, 3));
  mtnGeo.setIndex(mtnIdx);
  mtnGeo.computeVertexNormals();
  const mtnMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.90,
    metalness: 0.02,
    envMapIntensity: 0.24,
    side: THREE.DoubleSide,
  });
  scene.add(new THREE.Mesh(mtnGeo, mtnMat));

  // Berge organique courbe (avec neige interactive) + ponton bois propre
  const shoreObj = buildOrganicShoreline();
  const pier = buildWoodenPier();
  scene.add(shoreObj.group, pier);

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
  const thrownBalls = [];
  let solarOverrideHour = null;
  let lastSolarSync = -999;

  const applySolarAtmosphere = (force = false) => {
    if (!force && elapsed - lastSolarSync < 0.8) return;
    lastSolarSync = elapsed;
    const st = computeSolarState(solarOverrideHour);
    skyUniforms.uHorizon.value.setRGB(st.horizon[0], st.horizon[1], st.horizon[2]);
    skyUniforms.uZenith.value.setRGB(st.zenith[0], st.zenith[1], st.zenith[2]);
    skyUniforms.uNight.value = st.twilight;
    scene.background.setRGB(st.fog[0], st.fog[1], st.fog[2]);
    scene.fog.color.setRGB(st.fog[0], st.fog[1], st.fog[2]);
    hemi.intensity = st.hemiInt;
    moonLight.color.setRGB(st.lightCol[0], st.lightCol[1], st.lightCol[2]);
    moonLight.intensity = st.sunInt > 0.15 ? st.sunInt : 0.72;
    const primaryPos = st.sunInt > 0.2 ? st.sunPos : st.moonPos;
    moonLight.position.set(primaryPos.x, Math.max(4, primaryPos.y), primaryPos.z);
    sunSprite.position.set(st.sunPos.x, st.sunPos.y, st.sunPos.z);
    sunSprite.material.opacity = st.sunVisible ? Math.min(0.95, st.sunInt * 0.62) : 0;
    moonSprite.position.set(st.moonPos.x, st.moonPos.y, st.moonPos.z);
    moonSprite.material.opacity = st.moonAlpha * 0.78;
    starMat.opacity = st.starAlpha;
    lake.uniforms.uTwilight.value = st.twilight;
    lake.uniforms.uMoonDir.value.set(primaryPos.x, Math.max(4, primaryPos.y), primaryPos.z).normalize();
    options.onSolarStateChange?.(st);
  };

  // Sapins botaniques ultra-mats courbes par le vent sur la berge gauche + foret lointaine
  const frondMat = new THREE.MeshStandardMaterial({
    map: createPineFrondTexture(),
    alphaTest: 0.34,
    side: THREE.DoubleSide,
    roughness: 0.96,
    metalness: 0.0,
    envMapIntensity: 0.06,
  });
  const barkMat = new THREE.MeshStandardMaterial({ color: '#1e1611', roughness: 0.95, metalness: 0.0 });
  const forestSpecs = [
    [-7.6, 0.25, -4.4, 1.12, 11],
    [-6.2, 0.3, -9.2, 1.24, 22],
    [-9.8, 0.4, -10.8, 1.32, 33],
    [-4.2, 0.22, -14.2, 1.18, 44],
    [-8.6, 0.2, 1.8, 1.05, 55],
    [-6.0, 0.22, -17.5, 1.22, 66],
    // Bosquets naturels asymetriques sur la berge lointaine
    [-3.5, 0.0, -44.0, 1.25, 71],
    [-0.8, 0.0, -47.5, 1.48, 77],
    [1.6, 0.0, -45.2, 1.05, 83],
    [4.4, 0.0, -49.0, 1.32, 88],
    [6.1, 0.0, -46.5, 0.92, 91],
    [22.5, 0.0, -45.5, 1.38, 95],
    [25.2, 0.0, -48.0, 1.16, 99],
  ];
  const swayingTrees = [];
  forestSpecs.forEach(([fx, fy, fz, sc, sd]) => {
    const tr = buildBotanicalSpruce(frondMat, barkMat, sd);
    tr.position.set(fx, fy, fz);
    tr.scale.setScalar(sc);
    scene.add(tr);
    swayingTrees.push(tr);
  });

  // 6 Pierres d'Infinite en 3D SOUS L'ABRI (orbite horizontale sur lignes de vie dorees !)
  const STONE_SPECS = [
    { slug: 'espace', color: '#2a9bff' },
    { slug: 'esprit', color: '#e5a91a' },
    { slug: 'realite', color: '#ff3355' },
    { slug: 'pouvoir', color: '#9e4bff' },
    { slug: 'temps', color: '#18d96e' },
    { slug: 'ame', color: '#ff8c28' },
  ];
  const shelterStonesGroup = new THREE.Group();
  shelterStonesGroup.position.set(-1.95, 1.56, -2.15);
  const ringMatA = new THREE.MeshBasicMaterial({ color: '#ffd984', transparent: true, opacity: 0.58 });
  const ringMatB = new THREE.MeshBasicMaterial({ color: '#8cc4ff', transparent: true, opacity: 0.36 });
  const lifeRing1 = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.011, 8, 64), ringMatA);
  lifeRing1.rotation.x = Math.PI * 0.5;
  const lifeRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.008, 6, 64), ringMatB);
  lifeRing2.rotation.x = Math.PI * 0.44;
  const lifeRing3 = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.008, 6, 48), ringMatA);
  lifeRing3.rotation.x = Math.PI * 0.5;
  shelterStonesGroup.add(lifeRing1, lifeRing2, lifeRing3);

  const stoneOrbitMeshes = [];
  const stoneGeo = new THREE.OctahedronGeometry(0.16, 1);
  const stoneHitGeo = new THREE.SphereGeometry(0.36, 8, 8);
  const stoneHitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  STONE_SPECS.forEach((sp, idx) => {
    const holder = new THREE.Group();
    const ang = (idx / STONE_SPECS.length) * Math.PI * 2;
    holder.position.set(Math.cos(ang) * 0.68, 0, Math.sin(ang) * 0.68);
    const gemMat = new THREE.MeshStandardMaterial({
      color: sp.color,
      emissive: sp.color,
      emissiveIntensity: 2.1,
      roughness: 0.16,
      metalness: 0.2,
    });
    const gem = new THREE.Mesh(stoneGeo, gemMat);
    gem.scale.set(0.82, 1.32, 0.72);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: sparkTex, color: sp.color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    halo.scale.set(0.82, 0.82, 1);
    const hit = new THREE.Mesh(stoneHitGeo, stoneHitMat);
    hit.userData = { stoneSlug: sp.slug };
    gem.userData = { stoneSlug: sp.slug };
    holder.add(gem, halo, hit);
    shelterStonesGroup.add(holder);
    stoneOrbitMeshes.push({ holder, gem, halo, ang, slug: sp.slug });
  });
  scene.add(shelterStonesGroup);

  // 3 personnages hivernaux proches sur le ponton (2 adultes + 1 enfant) avec gestuelle complete
  const characters = [
    buildAnimatedCharacter({ id: 0, coat: '#46262a', beanie: '#2b2420', scarf: '#c48f48', scale: 1.02, x: 0.55, z: -2.05 }, lanternTex, mistTex),
    buildAnimatedCharacter({ id: 1, coat: '#243547', beanie: '#8c694a', scarf: '#cbd5e1', scale: 0.96, x: 1.35, z: -2.75 }, lanternTex, mistTex),
    buildAnimatedCharacter({ id: 2, coat: '#70492e', beanie: '#b44d47', scarf: '#e5d4b6', scale: 0.68, x: -0.25, z: -2.85 }, lanternTex, mistTex),
  ];
  characters.forEach((c) => scene.add(c.root));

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
    const x = isMusical ? (2.3 + frac * 6.8) : (2.4 + Math.random() * 14.0);
    const z = isMusical ? (-1.8 - frac * 11.5 - Math.sin(frac * Math.PI) * 1.6) : (-4.5 - Math.random() * 28.0);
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

  // Feux d'artifice physiques partages (7 types + fumee + flash + texte en etincelles)
  const fw = createFireworksPhysics({
    maxStars: isLite ? 900 : 2800,
    maxSmoke: isLite ? 24 : 58,
    sound,
    onFlash: (rgb, strength, pos) => {
      flashLight.color.setRGB(rgb[0], rgb[1], rgb[2]);
      flashLight.intensity = 185 * strength;
      flashLight.position.set(pos.x, pos.y, pos.z);
    },
  });

  const maxFwStars = isLite ? 900 : 2800;
  const fwStarPos = new Float32Array(maxFwStars * 3);
  const fwStarCol = new Float32Array(maxFwStars * 3);
  const fwLinePos = new Float32Array(maxFwStars * 6);
  const fwLineCol = new Float32Array(maxFwStars * 6);

  const fwPointsGeo = new THREE.BufferGeometry();
  fwPointsGeo.setAttribute('position', new THREE.BufferAttribute(fwStarPos, 3));
  fwPointsGeo.setAttribute('color', new THREE.BufferAttribute(fwStarCol, 3));
  const fwPoints = new THREE.Points(fwPointsGeo, new THREE.PointsMaterial({
    map: sparkTex, size: 0.56, vertexColors: true, transparent: true, opacity: 0.98, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  fwPoints.frustumCulled = false;

  const fwLinesGeo = new THREE.BufferGeometry();
  fwLinesGeo.setAttribute('position', new THREE.BufferAttribute(fwLinePos, 3));
  fwLinesGeo.setAttribute('color', new THREE.BufferAttribute(fwLineCol, 3));
  const fwLines = new THREE.LineSegments(fwLinesGeo, new THREE.LineBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  fwLines.frustumCulled = false;

  const fwSmokeGroup = new THREE.Group();
  const smokePool = Array.from({ length: isLite ? 18 : 40 }, () => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, opacity: 0, depthWrite: false }));
    sp.visible = false;
    fwSmokeGroup.add(sp);
    return sp;
  });
  scene.add(fwPoints, fwLines, fwSmokeGroup);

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

  loader.load('/assets/scene-nouvel-an.glb', (gltf) => {
    gltf.scene.position.set(-4.2, 0.08, -2.5);
    gltf.scene.traverse((obj) => {
      const n = obj.name || '';
      if (
        n.startsWith('Gift_Box')
        || n.startsWith('Path_Stone')
        || n.startsWith('Rock_')
        || n.startsWith('Num_')
        || n.startsWith('Pine_Tree')
        || n.includes('Terrain_Snow')
        || n.includes('Altar')
      ) {
        obj.visible = false;
        return;
      }
      if (obj.isMesh && obj.material) {
        obj.material.envMapIntensity = 0.14;
        if (typeof obj.material.roughness === 'number') obj.material.roughness = Math.max(0.86, obj.material.roughness);
      }
    });
    scene.add(gltf.scene);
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
  let lookBiasYaw = -0.05;
  let lookBiasPitch = 0.06;
  let dragYaw = 0;
  let dragPitch = 0;
  let camYaw = lookBiasYaw;
  let camPitch = lookBiasPitch;
  let lastFinalSec = 0;
  let scheduled = [];
  let ambientFwTimer = 0;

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

  const resetCamera = () => {
    camGoalPos.copy(defaultCamPos);
    lookBiasYaw = -0.05;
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
        fw.launchShell(6.2, 11.4, -22, { type: 'willow', palette: 0, scale: 1.05 });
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
    fw.launchShell(2.5, 11.5, -21, { type: 'chrysanthemum', palette: 1, scale: 1.25 });
    window.setTimeout(() => fw.spawnSparkText(friendName, { x: 2.8, y: 10.6, z: -22, palette: 0, holdSec: 4.5 }), 850);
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
    scheduled.push({ at: 0.1, fn: () => fw.spawnSparkText('2026', { x: 4.2, y: 10.6, z: -22, palette: 1, holdSec: 1.35, maxPoints: 240 }) });
    scheduled.push({ at: 0.4, fn: () => fw.launchShell(-3.0, 10.5, -20, { type: 'peony', palette: 0, scale: 1.0 }) });
    scheduled.push({ at: 1.4, fn: () => fw.launchShell(10.8, 11.2, -23, { type: 'ring', palette: 2, scale: 1.15 }) });
    scheduled.push({ at: 3.1, fn: () => fw.spawnSparkText('2027', { x: 4.2, y: 11.2, z: -21, palette: 0, holdSec: 5.5, maxPoints: 340 }) });
    scheduled.push({ at: 3.4, fn: () => fw.launchShell(-1.2, 13.0, -24, { type: 'willow', palette: 0, scale: 1.38 }) });
    scheduled.push({ at: 4.0, fn: () => fw.launchShell(10.2, 12.2, -22, { type: 'palm', palette: 5, scale: 1.25 }) });
    scheduled.push({ at: 4.8, fn: () => fw.launchShell(-1.6, 12.4, -22, { type: 'double', palette: 1, scale: 1.28 }) });
    scheduled.push({ at: 5.8, fn: () => fw.launchShell(6.8, 14.0, -23, { type: 'crackle', palette: 3, scale: 1.42 }) });
    scheduled.push({ at: 7.0, fn: () => fw.launchShell(3.6, 13.0, -24, { type: 'chrysanthemum', palette: 2, scale: 1.45 }) });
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
    } else if (act === 'AMBIENT' && !reducedMotion) {
      ambientFwTimer += dt;
      if (ambientFwTimer >= 5.2) {
        ambientFwTimer = 0;
        fw.launchShell(1.5 + Math.random() * 11, 10.5 + Math.random() * 3.5, -21 - Math.random() * 5);
      }
    }

    // Smooth camera
    camera.position.lerp(camGoalPos, Math.min(1, dt * 2.8));
    camYaw = THREE.MathUtils.lerp(camYaw, lookBiasYaw + dragYaw, Math.min(1, dt * 6.5));
    camPitch = THREE.MathUtils.lerp(camPitch, lookBiasPitch + dragPitch, Math.min(1, dt * 6.5));
    camera.rotation.set(camPitch, camYaw, 0);

    // Orbite horizontale des 6 Pierres d'Infinite sous l'abri sur leurs lignes de vie
    lifeRing1.rotation.z = elapsed * 0.18;
    lifeRing2.rotation.z = -elapsed * 0.14;
    lifeRing3.rotation.z = elapsed * 0.28;
    stoneOrbitMeshes.forEach((st, idx) => {
      const a = st.ang + elapsed * 0.34;
      st.holder.position.set(
        Math.cos(a) * 0.68,
        Math.sin(elapsed * 1.6 + idx * 1.1) * 0.07,
        Math.sin(a) * 0.68,
      );
      st.gem.rotation.y = elapsed * 1.1 + idx;
      const pulse = 0.76 + 0.18 * Math.sin(elapsed * 2.8 + idx);
      st.halo.scale.set(pulse, pulse, 1);
    });

    // Animation complete des 3 personnages sur le ponton
    characters.forEach((ch) => {
      const cycle = ((elapsed + ch.cyclePhase) % 14.0) / 14.0;
      const walkOff = cycle < 0.2 ? Math.sin(cycle / 0.2 * Math.PI * 0.5) * 0.22 : (cycle > 0.85 ? (1 - (cycle - 0.85) / 0.15) * 0.22 : 0.22);
      const kneel = cycle > 0.22 && cycle < 0.72 ? Math.sin(((cycle - 0.22) / 0.5) * Math.PI) : 0;
      ch.root.position.set(ch.baseX + walkOff, 0.28 - kneel * 0.26 * ch.scale, ch.baseZ);
      ch.root.rotation.y = Math.PI * 0.42;
      ch.torso.rotation.x = kneel * 0.52;
      ch.armL.rotation.x = -0.55 - kneel * 0.78;
      ch.armR.rotation.x = -0.55 - kneel * 0.78;
      ch.heldLantern.group.visible = cycle < 0.5;
      ch.faceGlow.intensity = ch.heldLantern.group.visible ? 3.2 : 0.9;
      if (cycle >= 0.48 && !ch.releasedThisCycle) {
        ch.releasedThisCycle = true;
        addWake(ch.root.position.x + 0.55, ch.root.position.z, 1.15);
      } else if (cycle < 0.1) {
        ch.releasedThisCycle = false;
      }
      // Buee de respiration periodique
      const br = (Math.sin(elapsed * 1.4 + ch.id * 2.1) * 0.5 + 0.5);
      ch.breath.material.opacity = br * 0.34;
      ch.breath.position.z = (0.24 + br * 0.26) * ch.scale;
      ch.breath.position.y = (0.86 + br * 0.08) * ch.scale;
    });

    // Balancement organique des sapins sous les coups de vent (enracines au sol)
    windGustBoost *= Math.pow(0.68, dt);
    const gustEnv = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(elapsed * 0.42), 2.2) + windGustBoost * 1.9;
    swayingTrees.forEach((tr) => {
      const ud = tr.userData;
      const wave = Math.sin(elapsed * 1.35 * ud.stiffness + ud.windPhase)
        + 0.45 * Math.sin(elapsed * 3.1 + ud.windPhase * 1.7);
      tr.rotation.z = ud.baseLeanZ - (0.022 + 0.032 * wave) * gustEnv;
      tr.rotation.x = ud.baseLeanX + Math.cos(elapsed * 0.9 + ud.windPhase) * 0.018 * gustEnv;
    });

    // Cycle solaire/lunaire reel synchronise sur l'horloge locale
    applySolarAtmosphere(false);
    shoreObj.fadeSnowTrails();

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
        addWake(bx, bz, 1.45 + tb.radius * 2.8);
        sound?.playWaterPlop(0.95 + tb.radius);
        emitSnowPuff(bx, LAKE_Y + 0.08, bz, 8);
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

    // Neige
    const sArr = snowGeo.attributes.position.array;
    for (let i = 0; i < snowCount; i += 1) {
      sArr[i * 3 + 1] -= (0.45 + (i % 4) * 0.15) * dt;
      if (sArr[i * 3 + 1] < 0) sArr[i * 3 + 1] = 14.5;
    }
    snowGeo.attributes.position.needsUpdate = true;

    // Feux d'artifice physiques
    fw.step(dt);
    const fl = fw.getFlash();
    flashLight.intensity = 185 * fl.strength;
    lake.uniforms.uFlashColor.value.setRGB(fl.color[0], fl.color[1], fl.color[2]);
    lake.uniforms.uFlashStrength.value = fl.strength;

    for (let i = 0; i < maxFwStars; i += 1) {
      const pi = i * 3;
      const li = i * 6;
      if (i < fw.stars.length) {
        const s = fw.stars[i];
        const [r, g, b, a] = fw.starColor(s);
        fwStarPos[pi] = s.x; fwStarPos[pi + 1] = s.y; fwStarPos[pi + 2] = s.z;
        fwStarCol[pi] = r * a; fwStarCol[pi + 1] = g * a; fwStarCol[pi + 2] = b * a;

        fwLinePos[li] = s.px; fwLinePos[li + 1] = s.py; fwLinePos[li + 2] = s.pz;
        fwLinePos[li + 3] = s.x; fwLinePos[li + 4] = s.y; fwLinePos[li + 5] = s.z;
        fwLineCol[li] = r * a * 0.35; fwLineCol[li + 1] = g * a * 0.35; fwLineCol[li + 2] = b * a * 0.35;
        fwLineCol[li + 3] = r * a; fwLineCol[li + 4] = g * a; fwLineCol[li + 5] = b * a;
      } else {
        fwStarPos[pi + 1] = -999;
        fwLinePos[li + 1] = -999;
        fwLinePos[li + 4] = -999;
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
        sp.visible = true;
        sp.position.set(m.x, m.y, m.z);
        sp.scale.setScalar(m.size);
        sp.material.color.setRGB(m.r * 0.55 + 0.3, m.g * 0.55 + 0.3, m.b * 0.55 + 0.35);
        sp.material.opacity = Math.max(0, (1 - m.life / m.maxLife) * 0.32);
      } else {
        sp.visible = false;
      }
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
      fw.launchShell(2.5 + Math.random() * 6, 11.4 + Math.random() * 2.4, -22, { type, scale: 1.48 });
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
    releaseSnowAt: () => {
      if (!activeBall.rolling) return false;
      activeBall.rolling = false;
      activeBall.mesh.visible = false;
      const proj = new THREE.Mesh(snowBallGeo, snowBallMat);
      proj.scale.setScalar(activeBall.radius);
      proj.position.set(activeBall.wx, activeBall.wy, activeBall.wz);
      scene.add(proj);
      const spd = Math.hypot(activeBall.vx, activeBall.vz);
      const vx = spd > 0.008 ? Math.max(-7.5, Math.min(9.5, activeBall.vx * 26)) : 4.2;
      const vz = spd > 0.008 ? Math.max(-8.0, Math.min(6.0, activeBall.vz * 26)) : -1.2;
      thrownBalls.push({
        mesh: proj,
        radius: activeBall.radius,
        vx: Math.max(2.2, vx),
        vy: 3.8 + activeBall.radius * 6.0,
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

      // 0) Appui sur une Pierre d'Infinite 3D sous l'abri -> glisse vers l'abri & ouvre sa carte
      const stoneHits = raycaster.intersectObjects(shelterStonesGroup.children, true);
      const stoneFound = stoneHits.find((h) => typeof h.object.userData?.stoneSlug === 'string');
      if (stoneFound && handlers.onStoneClick) {
        camGoalPos.set(-0.2, 1.85, 2.2);
        lookBiasYaw = 0.54;
        lookBiasPitch = -0.06;
        dragYaw = 0;
        dragPitch = 0;
        handlers.onStoneClick(stoneFound.object.userData.stoneSlug);
        return;
      }

      // 1) Appui sur un personnage -> rapproche la camera de son geste
      const charHits = raycaster.intersectObjects(characters.map((c) => c.root), true);
      if (charHits.length > 0 && typeof charHits[0].object.userData?.characterId === 'number') {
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
          fw.launchShell(lObj.x, 11.2, lObj.z - 5, { type: 'chrysanthemum', scale: 1.05 });
        }
        return;
      }

      // 3) Appui sur la neige -> rassemble un peu de neige et projette quelques flocons
      const snowHits = raycaster.intersectObject(shoreObj.snowMesh, false);
      if (snowHits.length > 0 && snowHits[0].point.x < shorelineXAtZ(snowHits[0].point.z) + 0.08) {
        const sp = snowHits[0].point;
        shoreObj.pushSnowAt(sp.x, sp.z, 0, -1);
        emitSnowPuff(sp.x, sp.y, sp.z, 7);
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
      fw.launchShell(pt.x, Math.max(7.2, pt.y), Math.min(-14, pt.z), { scale: 1.1 });
    },
    getAct: () => act,
    dispose() {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      reflectRT.dispose();
      renderer.dispose();
    },
  };
}
