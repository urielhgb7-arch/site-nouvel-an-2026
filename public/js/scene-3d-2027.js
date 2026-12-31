/**
 * @file scene-3d-2027.js
 * @brief Experience 3D Three.js pour « Minuit 2027 · Le Sanctuaire Cache » :
 *        - Decompte automatique des l'arrivee + bouton Tester / Explorer librement (zoom + rotation + retour),
 *        - Lanternes en verre et filament ambre realistes suspendues sous la charpente bois (balancement doux),
 *        - Flux temporel dore de L'Ancien (ruban energetique + particules + 6 Pierres d'Infini facettees cliquables en 3D) :
 *          retirer une Pierre plonge le sanctuaire dans le noir et revele sa carte ; la remettre rallume le flux bleu & or,
 *        - Explosion pyrotechnique 3D qui se reforme en pointilles lumineux « 2026 -> 2027 » et voeux dans les nuages.
 */

import * as THREE from '../vendor/three/three.module.min.js';
import { GLTFLoader } from '../vendor/three/loaders/GLTFLoader.js';
import { WISHES, FIREWORK_PALETTE } from './config.js';
import { buildCinematicNightEnv } from './bifrost-shaders.js';
import { samplePointsFromPixels } from './text-sampler.js';

/**
 * @brief Genere une texture douce en Canvas pour nuages, halos, etincelles et petales.
 * @param {'cloud'|'spark'|'petal'|'lantern'} kind Type de sprite.
 * @return {THREE.CanvasTexture} Texture Three.js.
 */
function createSoftSprite(kind) {
  const size = kind === 'cloud' ? 128 : 64;
  const cvs = document.createElement('canvas');
  cvs.width = size;
  cvs.height = size;
  const ctx = cvs.getContext('2d');
  const mid = size * 0.5;

  if (kind === 'petal') {
    ctx.save();
    ctx.translate(mid, mid);
    ctx.fillStyle = '#FFF3D6';
    ctx.beginPath();
    ctx.ellipse(0, 0, size * 0.16, size * 0.36, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else {
    const grad = ctx.createRadialGradient(mid, mid, kind === 'cloud' ? 4 : 1, mid, mid, mid);
    if (kind === 'cloud') {
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
      grad.addColorStop(0.45, 'rgba(195, 218, 255, 0.22)');
      grad.addColorStop(1, 'rgba(12, 22, 46, 0)');
    } else if (kind === 'lantern') {
      grad.addColorStop(0, 'rgba(255, 248, 214, 0.96)');
      grad.addColorStop(0.28, 'rgba(255, 186, 78, 0.52)');
      grad.addColorStop(1, 'rgba(255, 128, 28, 0)');
    } else {
      grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
      grad.addColorStop(0.32, 'rgba(255, 232, 168, 0.72)');
      grad.addColorStop(1, 'rgba(255, 180, 72, 0)');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * @brief Echantillonne une chaine (ex. '2026', '2027') en nuage de points 3D pointilles.
 * @param {string} text Texte a former dans le ciel.
 * @param {number} maxPts Nombre maximal de points.
 * @return {Array<{x: number, y: number}>} Points locaux centres.
 */
function sampleSkyText3D(text, maxPts = 260) {
  const cvs = document.createElement('canvas');
  cvs.width = 480;
  cvs.height = 140;
  const ctx = cvs.getContext('2d', { willReadFrequently: true });
  if (!ctx) return [];
  ctx.clearRect(0, 0, 480, 140);
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 108px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(text, 240, 72);
  const data = ctx.getImageData(0, 0, 480, 140).data;
  const pts = samplePointsFromPixels(data, 480, 140, { step: 5, alphaThreshold: 140, maxPoints: maxPts, seed: 2027 });
  return pts.map((p) => ({ x: (p.x - 240) * 0.032, y: (72 - p.y) * 0.032 }));
}

/**
 * @brief Construit une lanterne realiste en verre ambre avec monture en fer forge, filament et halo volumetrique.
 * @param {THREE.CanvasTexture} haloTex Texture du halo chaud.
 * @param {number} px Position X.
 * @param {number} py Position Y d'accroche.
 * @param {number} pz Position Z.
 * @return {{group: THREE.Group, phase: number, light: THREE.PointLight|null}} Objet lanterne.
 */
function buildRealisticLantern(haloTex, px, py, pz, withLight = false) {
  const group = new THREE.Group();
  group.position.set(px, py, pz);

  const ironMat = new THREE.MeshStandardMaterial({ color: '#1B1E24', metalness: 0.85, roughness: 0.42 });
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 6), ironMat);
  chain.position.y = -0.21;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.1, 6), ironMat);
  cap.position.y = -0.45;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.05, 6), ironMat);
  base.position.y = -0.78;
  const glass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.095, 0.088, 0.28, 12),
    new THREE.MeshBasicMaterial({ color: '#FFE0A3', transparent: true, opacity: 0.82 }),
  );
  glass.position.y = -0.62;
  const filament = new THREE.Mesh(
    new THREE.SphereGeometry(0.042, 8, 8),
    new THREE.MeshBasicMaterial({ color: '#FFFDF0' }),
  );
  filament.position.y = -0.62;
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: haloTex,
    color: '#FFB652',
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
  halo.scale.set(1.45, 1.45, 1);
  halo.position.y = -0.62;

  group.add(chain, cap, base, glass, filament, halo);
  let light = null;
  if (withLight) {
    light = new THREE.PointLight('#FFAE48', 11.5, 9.5, 1.45);
    light.position.y = -0.62;
    group.add(light);
  }
  return { group, phase: Math.random() * Math.PI * 2, light, halo };
}

/**
 * @brief Initialise le monde 3D complet de « Minuit 2027 · Le Sanctuaire Cache ».
 * @param {HTMLCanvasElement|null} canvas Canvas WebGL plein ecran.
 * @param {object} options Callbacks UI & audio.
 * @return {object|null} API de pilotage.
 */
export function createScene3D2027(canvas, options = {}) {
  if (!canvas) return null;
  const sound = options.sound || null;
  const reducedMotion = Boolean(options.reducedMotion);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const pmrem = new THREE.PMREMGenerator(renderer);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#040814');
  scene.environment = buildCinematicNightEnv(THREE, pmrem);
  scene.fog = new THREE.FogExp2('#050A18', 0.026);

  const camera = new THREE.PerspectiveCamera(56, 1, 0.1, 220);
  camera.rotation.order = 'YXZ';
  camera.position.set(0, 1.9, 8.2);

  // Eclairages PBR
  const hemi = new THREE.HemisphereLight('#7AA8F0', '#0B162E', 0.65);
  const moon = new THREE.DirectionalLight('#CCE0FF', 1.12);
  moon.position.set(8, 18, 10);
  const pineRim = new THREE.DirectionalLight('#52A8FF', 0.68);
  pineRim.position.set(-10, 8, -12);
  const sanctuaryWarm = new THREE.PointLight('#FFB04E', 6.0, 22, 1.3);
  sanctuaryWarm.position.set(0, 2.75, -6.0);
  const altarGlow = new THREE.PointLight('#48B8FF', 1.2, 12.0, 1.35);
  altarGlow.position.set(0, 2.35, -5.85);
  const burstLight = new THREE.PointLight('#FFD06A', 0, 58, 1.1);
  burstLight.position.set(0, 10, -4);
  scene.add(hemi, moon, pineRim, sanctuaryWarm, altarGlow, burstLight);

  const cloudTex = createSoftSprite('cloud');
  const sparkTex = createSoftSprite('spark');
  const petalTex = createSoftSprite('petal');
  const lanternTex = createSoftSprite('lantern');
  const isMobileInit = window.innerWidth < 640;

  // Lanternes realistes suspendues sous la charpente du hangar
  // --- LAC NOCTURNE REFLECHISSANT + MONTAGNES AU LOIN (de l'autre cote du lac) ---
  const lakeUni = {
    uTime: { value: 0 },
    uGlowColor: { value: new THREE.Color('#FFD06A') },
    uGlowPower: { value: 0 },
  };
  const lakeMat = new THREE.ShaderMaterial({
    uniforms: lakeUni,
    transparent: true,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorld;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uGlowColor;
      uniform float uGlowPower;
      varying vec2 vUv;
      varying vec3 vWorld;
      void main() {
        float w1 = sin(vWorld.x * 1.15 + uTime * 1.35) * cos(vWorld.z * 0.85 - uTime * 0.9);
        float w2 = sin(vWorld.x * 2.4 - vWorld.z * 1.6 + uTime * 1.9);
        float ripple = 0.5 + 0.5 * (w1 * 0.65 + w2 * 0.35);
        vec3 deepWater = vec3(0.015, 0.038, 0.088);
        vec3 moonSheen = vec3(0.24, 0.42, 0.68) * pow(ripple, 3.0) * 0.42;
        vec3 fireRef = uGlowColor * pow(ripple, 2.2) * uGlowPower * 0.38;
        float warmLane = exp(-pow(vWorld.x * 0.14, 2.0)) * (0.28 + 0.18 * ripple);
        vec3 lanternGlow = vec3(1.0, 0.72, 0.32) * warmLane * 0.32;
        float edge = smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.86, vUv.y);
        gl_FragColor = vec4(deepWater + moonSheen + fireRef + lanternGlow, 0.92 * edge);
      }
    `,
  });
  const lakeMesh = new THREE.Mesh(new THREE.PlaneGeometry(110, 56, 32, 32), lakeMat);
  lakeMesh.rotation.x = -Math.PI * 0.5;
  lakeMesh.position.set(0, -0.04, -38);
  scene.add(lakeMesh);

  // Chaine de montagnes lointaines de l'autre cote du lac
  const mtnGroup = new THREE.Group();
  const mtnMat = new THREE.MeshStandardMaterial({ color: '#0B162C', roughness: 0.95, metalness: 0.05 });
  const peaks = [
    [-36, 0, -64, 18, 19],
    [-20, 0, -68, 22, 26],
    [-2, 0, -70, 20, 22],
    [16, 0, -66, 24, 28],
    [36, 0, -62, 19, 18],
  ];
  for (const [mx, my, mz, mr, mh] of peaks) {
    const peak = new THREE.Mesh(new THREE.ConeGeometry(mr, mh, 6), mtnMat);
    peak.position.set(mx, my + mh * 0.45, mz);
    peak.rotation.y = mx * 0.1;
    mtnGroup.add(peak);
  }
  scene.add(mtnGroup);

  // Lanternes celestes flottantes INTERACTIVES (se posent / descendent au-dessus du lac avec reflet dore !)
  const skyLanternGroup = new THREE.Group();
  const skyLanterns = [];
  const skyLanternCount = isMobileInit ? 9 : 16;
  const slGeo = new THREE.CylinderGeometry(0.16, 0.13, 0.28, 8);
  for (let i = 0; i < skyLanternCount; i += 1) {
    const slMat = new THREE.MeshBasicMaterial({ color: '#FFCF70', transparent: true, opacity: 0.90 });
    const mesh = new THREE.Mesh(slGeo, slMat);
    const lx = (Math.random() - 0.5) * 26;
    const lz = -16 - Math.random() * 28;
    const ly = 0.45 + Math.random() * 7.2;
    mesh.position.set(lx, ly, lz);
    mesh.userData = { skyLanternIndex: i };
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: lanternTex,
      color: '#FFB44C',
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    halo.scale.set(1.35, 1.35, 1);
    halo.userData = { skyLanternIndex: i };
    mesh.add(halo);
    // Reflet dore projete sur la surface du lac directement sous chaque lanterne
    const refl = new THREE.Sprite(new THREE.SpriteMaterial({
      map: lanternTex,
      color: '#FFAE42',
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    refl.position.set(lx, 0.08, lz);
    refl.scale.set(1.1, 2.2, 1);
    scene.add(refl);
    skyLanternGroup.add(mesh);
    skyLanterns.push({ mesh, refl, vy: -(0.16 + Math.random() * 0.22), phase: Math.random() * Math.PI * 2 });
  }
  scene.add(skyLanternGroup);

  const lanterns = [
    buildRealisticLantern(lanternTex, -1.95, 3.65, -5.1, true),
    buildRealisticLantern(lanternTex, 0.0, 3.72, -5.1, false),
    buildRealisticLantern(lanternTex, 1.95, 3.65, -5.1, true),
    buildRealisticLantern(lanternTex, -1.5, 3.62, -6.9, false),
    buildRealisticLantern(lanternTex, 1.5, 3.62, -6.9, false),
  ];
  lanterns.forEach((l) => scene.add(l.group));

  // Ciel etoile 3D
  const starCount = isMobileInit ? 520 : 1200;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i += 1) {
    const r = 46 + Math.random() * 58;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    starPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    starPos[i * 3 + 1] = Math.abs(r * Math.cos(ph)) * 0.82 + 2.5;
    starPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: '#EEF5FF', size: 0.30, transparent: true, opacity: 0.9 })));

  // Nuages 3D volumetriques
  const clouds = [];
  const cloudMatBase = new THREE.Color('#283C66');
  for (let i = 0; i < (isMobileInit ? 7 : 12); i += 1) {
    const cx = (Math.random() - 0.5) * 44;
    const cy = 9.5 + Math.random() * 7.5;
    const cz = -14 - Math.random() * 18;
    for (let j = 0; j < (isMobileInit ? 3 : 4); j += 1) {
      const mat = new THREE.SpriteMaterial({
        map: cloudTex,
        color: cloudMatBase.clone(),
        transparent: true,
        opacity: 0.36 + Math.random() * 0.16,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      const sc = 8.5 + Math.random() * 7.0;
      sp.scale.set(sc * 1.45, sc * 0.72, 1);
      sp.position.set(cx + (Math.random() - 0.5) * 6.5, cy + (Math.random() - 0.5) * 1.8, cz + (Math.random() - 0.5) * 3.5);
      scene.add(sp);
      clouds.push({ sp, mat, vx: 0.25 + Math.random() * 0.45 });
    }
  }

  // Neige 3D
  const snowCount = isMobileInit ? 220 : 480;
  const snowPos = new Float32Array(snowCount * 3);
  const snowVel = new Float32Array(snowCount);
  for (let i = 0; i < snowCount; i += 1) {
    snowPos[i * 3] = (Math.random() - 0.5) * 32;
    snowPos[i * 3 + 1] = Math.random() * 16;
    snowPos[i * 3 + 2] = -12 + Math.random() * 24;
    snowVel[i] = 0.7 + Math.random() * 1.25;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snowPoints = new THREE.Points(
    snowGeo,
    new THREE.PointsMaterial({ map: sparkTex, color: '#E8F2FF', size: 0.15, transparent: true, opacity: 0.78, depthWrite: false }),
  );
  scene.add(snowPoints);

  // Petales lumineux flottants
  const petalCount = isMobileInit ? 120 : 260;
  const petalPos = new Float32Array(petalCount * 3);
  const petalVel = new Float32Array(petalCount * 3);
  const petalGeo = new THREE.BufferGeometry();
  petalGeo.setAttribute('position', new THREE.BufferAttribute(petalPos, 3));
  const petalMat = new THREE.PointsMaterial({
    map: petalTex,
    color: '#FFE3A8',
    size: 0.34,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  scene.add(new THREE.Points(petalGeo, petalMat));
  let petalsActive = false;

  // Flux Temporel Dore de L'Ancien + 6 Pierres d'Infini facettees cliquables en 3D
  const sanctuaryCore = new THREE.Group();
  sanctuaryCore.position.set(0, 2.38, -6.05);
  sanctuaryCore.visible = false;

  const streamPts = [];
  for (let i = 0; i <= 40; i += 1) {
    const t = i / 40;
    const x = -2.6 + t * 5.2;
    const y = Math.sin(t * Math.PI * 2) * 0.24;
    const z = Math.cos(t * Math.PI * 2) * 0.22;
    streamPts.push(new THREE.Vector3(x, y, z));
  }
  const streamCurve = new THREE.CatmullRomCurve3(streamPts);
  const streamMat = new THREE.MeshBasicMaterial({
    color: '#FFCE5C',
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const streamTube = new THREE.Mesh(new THREE.TubeGeometry(streamCurve, 64, 0.036, 8, false), streamMat);
  const streamGlowMat = new THREE.MeshBasicMaterial({
    color: '#4CC0FF',
    transparent: true,
    opacity: 0.32,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const streamGlow = new THREE.Mesh(new THREE.TubeGeometry(streamCurve, 64, 0.095, 8, false), streamGlowMat);
  sanctuaryCore.add(streamTube, streamGlow);

  const flowCount = 90;
  const flowPos = new Float32Array(flowCount * 3);
  const flowU = new Float32Array(flowCount);
  for (let i = 0; i < flowCount; i += 1) flowU[i] = Math.random();
  const flowGeo = new THREE.BufferGeometry();
  flowGeo.setAttribute('position', new THREE.BufferAttribute(flowPos, 3));
  const flowMat = new THREE.PointsMaterial({
    map: sparkTex,
    color: '#FFE08A',
    size: 0.16,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  sanctuaryCore.add(new THREE.Points(flowGeo, flowMat));

  const timelineRings = [];
  for (const spec of [
    { r: 1.05, tiltX: Math.PI * 0.48, tiltZ: 0.14, col: '#FFD46E', op: 0.52 },
    { r: 1.24, tiltX: Math.PI * 0.55, tiltZ: -0.22, col: '#58C4FF', op: 0.40 },
  ]) {
    const rMat = new THREE.MeshBasicMaterial({
      color: spec.col,
      transparent: true,
      opacity: spec.op,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const rMesh = new THREE.Mesh(new THREE.TorusGeometry(spec.r, 0.012, 8, 72), rMat);
    rMesh.rotation.set(spec.tiltX, 0, spec.tiltZ);
    sanctuaryCore.add(rMesh);
    timelineRings.push({ mesh: rMesh, mat: rMat, baseOp: spec.op });
  }

  const stoneDefs = [
    { id: 'card-space', color: '#2998FF', geo: new THREE.OctahedronGeometry(0.15, 0) },
    { id: 'card-power', color: '#A845FF', geo: new THREE.OctahedronGeometry(0.14, 1) },
    { id: 'card-reality', color: '#FF2E4C', geo: new THREE.DodecahedronGeometry(0.135, 0) },
    { id: 'card-time', color: '#1CF06A', geo: new THREE.OctahedronGeometry(0.145, 0) },
    { id: 'card-mind', color: '#FFD22E', geo: new THREE.OctahedronGeometry(0.16, 1) },
    { id: 'card-soul', color: '#FF7B1C', geo: new THREE.DodecahedronGeometry(0.135, 0) },
  ];
  const stoneOrbs = [];
  for (let i = 0; i < stoneDefs.length; i += 1) {
    const sd = stoneDefs[i];
    const holder = new THREE.Group();
    const crystal = new THREE.Mesh(
      sd.geo,
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(sd.color),
        emissive: new THREE.Color(sd.color),
        emissiveIntensity: 1.45,
        metalness: 0.2,
        roughness: 0.1,
      }),
    );
    crystal.scale.set(0.85, 1.38, 0.72);
    crystal.userData = { stoneId: sd.id };
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: sparkTex,
      color: sd.color,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    halo.scale.set(0.82, 0.82, 1);
    halo.userData = { stoneId: sd.id };
    holder.userData = { stoneId: sd.id };
    holder.add(crystal, halo);
    sanctuaryCore.add(holder);
    stoneOrbs.push({ id: sd.id, holder, halo, crystal, angle: (i / stoneDefs.length) * Math.PI * 2, index: i });
  }
  scene.add(sanctuaryCore);

  // Formation pointillee 3D « 2026 -> 2027 »
  const pts2026 = sampleSkyText3D('2026', isMobileInit ? 150 : 250);
  const pts2027 = sampleSkyText3D('2027', isMobileInit ? 150 : 250);
  const maxDotCount = Math.max(pts2026.length, pts2027.length, 1);
  const dotPos = new Float32Array(maxDotCount * 3);
  const dotGeo = new THREE.BufferGeometry();
  dotGeo.setAttribute('position', new THREE.BufferAttribute(dotPos, 3));
  const dotMat = new THREE.PointsMaterial({
    map: sparkTex,
    color: '#FFE08A',
    size: 0.28,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const dotTextCloud = new THREE.Points(dotGeo, dotMat);
  dotTextCloud.position.set(0, 7.6, -10.5);
  scene.add(dotTextCloud);

  // Feux d'artifice 3D
  const sparks = [];
  const sparkGeo = new THREE.BufferGeometry();
  const maxSparks = isMobileInit ? 750 : 1600;
  const spPos = new Float32Array(maxSparks * 3);
  const spCol = new Float32Array(maxSparks * 3);
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
  sparkGeo.setAttribute('color', new THREE.BufferAttribute(spCol, 3));
  const sparkCloud = new THREE.Points(sparkGeo, new THREE.PointsMaterial({
    map: sparkTex,
    size: 0.36,
    vertexColors: true,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
  sparkCloud.frustumCulled = false;
  scene.add(sparkCloud);

  const rockets = [];
  const rocketGeo = new THREE.SphereGeometry(0.11, 8, 8);
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  // Chargement PBR 3D (clairiere + hangar + sapins) + remplacement des sapins par nordic-spruce-hq.glb !
  const gltfLoader = new GLTFLoader();
  gltfLoader.load('/assets/scene-nouvel-an.glb', (gltf) => {
    gltf.scene.traverse((obj) => {
      if (obj.name.startsWith('Num_')) obj.visible = false;
      if (obj.isMesh && obj.material) {
        const isPine = obj.name.toLowerCase().includes('pine') || (obj.material.name || '').toLowerCase().includes('needle');
        obj.material.envMapIntensity = isPine ? 0.55 : 0.32;
        if (isPine) {
          obj.material.roughness = 0.68;
          if (obj.material.normalScale) obj.material.normalScale.set(1.85, 1.85);
        }
        for (const k of ['map', 'normalMap', 'roughnessMap']) {
          if (obj.material[k]) {
            obj.material[k].anisotropy = maxAniso;
            obj.material[k].needsUpdate = true;
          }
        }
      }
    });
    scene.add(gltf.scene);
    options.onReady?.();
  });

  // Charge le modele Blender sculpte des lanternes hexagonales (lantern-3d.glb)
  gltfLoader.load('/assets/lantern-3d.glb', (gltf) => {
    const lanternTpl = gltf.scene;
    const spots = [
      [-1.95, 3.32, -5.1],
      [0.0, 3.38, -5.1],
      [1.95, 3.32, -5.1],
      [-1.5, 3.28, -6.9],
      [1.5, 3.28, -6.9],
    ];
    lanterns.forEach((l, idx) => {
      const clone = lanternTpl.clone(true);
      clone.scale.setScalar(0.86);
      clone.position.set(0, -0.58, 0);
      l.group.add(clone);
      if (spots[idx]) l.group.position.set(spots[idx][0], spots[idx][1] + 0.35, spots[idx][2]);
    });
  });

  // Ajoute les epiceas boreaux sculptes haute qualite (nordic-spruce-hq.glb) en premier plan !
  gltfLoader.load('/assets/nordic-spruce-hq.glb', (gltf) => {
    const spruceTpl = gltf.scene;
    const placements = [
      [-6.8, -0.1, -3.8, 1.15, 0.4],
      [6.9, -0.1, -3.6, 1.18, 1.8],
      [-8.4, -0.1, -8.8, 1.32, 2.5],
      [8.2, -0.1, -9.2, 1.28, 0.9],
    ];
    for (const [px, py, pz, sc, ry] of placements) {
      const tree = spruceTpl.clone(true);
      tree.position.set(px, py, pz);
      tree.scale.setScalar(sc);
      tree.rotation.y = ry;
      scene.add(tree);
    }
  });

  // Charge les 6 Pierres d'Infini taille emeraude sculptees sous Blender (infinity-stones.glb)
  gltfLoader.load('/assets/infinity-stones.glb', (gltf) => {
    const nameToId = {
      Stone_Space: 'card-space',
      Stone_Power: 'card-power',
      Stone_Reality: 'card-reality',
      Stone_Time: 'card-time',
      Stone_Mind: 'card-mind',
      Stone_Soul: 'card-soul',
    };
    gltf.scene.traverse((obj) => {
      const id = nameToId[obj.name];
      if (!id) return;
      const orb = stoneOrbs.find((s) => s.id === id);
      if (orb && obj.isMesh) {
        orb.crystal.geometry = obj.geometry;
        orb.crystal.scale.setScalar(0.92);
      }
    });
  });

  // Etat : 'COUNTDOWN' (auto des l'arrivee!) | 'CELEBRATION' | 'SANCTUARY' | 'EXPLORE'
  let act = reducedMotion ? 'SANCTUARY' : 'COUNTDOWN';
  let actTime = 0;
  let elapsed = 0;
  let lastTs = 0;
  let rafId = 0;
  let disposed = false;
  let snowEnabled = true;
  let removedStoneId = null;
  let lastCount = 6;
  let width = window.innerWidth;
  let height = window.innerHeight;
  let targetYaw = 0;
  let targetPitch = 0.14;
  let camYaw = 0;
  let camPitch = 0.14;
  let lookBiasYaw = 0;
  let lookBiasPitch = 0.12;
  let exploreZoomZ = 6.2;
  let burstColor = new THREE.Color('#FFD06A');
  let burstPower = 0;
  let scheduled = [];
  let autoTimer = 0;
  let dotMode = 'NONE'; // 'NONE' | '2026' | '2027' | 'FADE'

  const setStoneRemoved = (stoneId) => {
    removedStoneId = stoneId || null;
  };

  const releasePetals = () => {
    petalsActive = true;
    for (let i = 0; i < petalCount; i += 1) {
      petalPos[i * 3] = (Math.random() - 0.5) * 16;
      petalPos[i * 3 + 1] = 2.5 + Math.random() * 8.5;
      petalPos[i * 3 + 2] = -6 + Math.random() * 14;
      petalVel[i * 3] = (Math.random() - 0.5) * 0.9;
      petalVel[i * 3 + 1] = -0.35 - Math.random() * 0.55;
      petalVel[i * 3 + 2] = (Math.random() - 0.5) * 0.8;
    }
    petalGeo.attributes.position.needsUpdate = true;
  };

  const explodeAt = (origin, hex, power = 1.0, wishLabel = null) => {
    const c = new THREE.Color(hex);
    const gold = new THREE.Color('#FFE099');
    burstColor.copy(c);
    burstPower = Math.min(1.0, 0.72 * power);
    burstLight.position.copy(origin);
    burstLight.color.copy(c);
    burstLight.intensity = 68 * power;
    sound?.playBurst(0.75 * power, power >= 1.25);

    if (act === 'CELEBRATION') {
      lookBiasYaw = Math.max(-0.48, Math.min(0.48, -origin.x * 0.03));
      lookBiasPitch = Math.max(0.14, Math.min(0.46, (origin.y - 4.0) * 0.032));
    }

    const count = Math.round((isMobileInit ? 56 : 108) * power);
    for (let i = 0; i < count; i += 1) {
      if (sparks.length >= maxSparks) sparks.shift();
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      const spd = (3.6 + Math.random() * 6.0) * power;
      const mix = Math.random() < 0.28 ? gold : c;
      sparks.push({
        x: origin.x, y: origin.y, z: origin.z,
        vx: Math.sin(ph) * Math.cos(th) * spd,
        vy: Math.cos(ph) * spd,
        vz: Math.sin(ph) * Math.sin(th) * spd,
        r: mix.r, g: mix.g, b: mix.b,
        life: 0, maxLife: 1.55 + Math.random() * 1.1,
      });
    }

    if (wishLabel) {
      const projected = origin.clone().project(camera);
      options.onWishChange?.(
        wishLabel,
        hex,
        Math.max(20, Math.min(80, (projected.x * 0.5 + 0.5) * 100)),
        Math.max(16, Math.min(52, (-projected.y * 0.5 + 0.5) * 100)),
      );
    }
  };

  const launch3D = (tx, ty, tz, hex, power = 1.0, wishLabel = null) => {
    const color = hex || FIREWORK_PALETTE[Math.floor(Math.random() * FIREWORK_PALETTE.length)];
    const mesh = new THREE.Mesh(rocketGeo, new THREE.MeshBasicMaterial({ color: '#FFF0C2' }));
    const sx = tx + (Math.random() - 0.5) * 2.5;
    mesh.position.set(sx, 0.2, tz + (Math.random() - 0.5) * 1.5);
    scene.add(mesh);
    rockets.push({ mesh, sx, sy: 0.2, sz: mesh.position.z, tx, ty, tz, t: 0, dur: 0.72 + Math.random() * 0.24, color, power, wishLabel });
    sound?.playWhoosh();
  };

  const startCelebration = () => {
    sound?.unlock();
    act = 'CELEBRATION';
    actTime = 0;
    scheduled = [];
    dotMode = '2026';
    sanctuaryCore.visible = false;
    removedStoneId = null;
    options.onActChange?.('CELEBRATION');
    sound?.playChime();
    releasePetals();

    scheduled.push({ at: 0.2, fn: () => explodeAt(new THREE.Vector3(0, 7.6, -10.5), '#FFD06A', 1.25, null) });
    scheduled.push({ at: 2.1, fn: () => { dotMode = '2027'; explodeAt(new THREE.Vector3(0, 7.6, -10.5), '#58C4FF', 1.32, null); } });
    WISHES.slice(0, 5).forEach((wish, i) => {
      const side = i % 2 === 0 ? -1 : 1;
      scheduled.push({
        at: 4.3 + i * 2.05,
        fn: () => launch3D(side * (3.4 + (i % 3) * 1.9), 8.8 + (i % 2) * 1.8, -11.5, wish.color, 1.08, wish.label),
      });
    });
    scheduled.push({
      at: 15.2,
      fn: () => {
        dotMode = 'FADE';
        act = 'SANCTUARY';
        actTime = 0;
        lookBiasYaw = 0;
        lookBiasPitch = 0.04;
        sanctuaryCore.visible = true;
        options.onActChange?.('SANCTUARY');
        sound?.playChime();
      },
    });
  };

  const enterExplore = () => {
    act = 'EXPLORE';
    actTime = 0;
    sanctuaryCore.visible = true;
    exploreZoomZ = 5.6;
    options.onActChange?.('EXPLORE');
  };

  const replay = () => {
    scheduled = [];
    petalsActive = false;
    petalMat.opacity = 0;
    sanctuaryCore.visible = false;
    removedStoneId = null;
    dotMode = 'NONE';
    lastCount = 6;
    act = reducedMotion ? 'SANCTUARY' : 'COUNTDOWN';
    actTime = 0;
    if (act === 'SANCTUARY') sanctuaryCore.visible = true;
    options.onActChange?.(act);
  };

  const resize = () => {
    width = Math.max(320, window.innerWidth);
    height = Math.max(320, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = width < 560 ? 64 : 55;
    camera.updateProjectionMatrix();
  };

  const setPointerLook = (normX, normY) => {
    targetYaw = -normX * 0.56;
    targetPitch = -normY * 0.30;
  };

  const zoomBy = (deltaY) => {
    exploreZoomZ = Math.max(-1.6, Math.min(9.6, exploreZoomZ + deltaY * 0.004));
  };

  const tapAt = (clientX, clientY, onStoneClick) => {
    sound?.unlock();
    ndc.x = (clientX / width) * 2 - 1;
    ndc.y = -(clientY / height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);

    if (sanctuaryCore.visible) {
      const hits = raycaster.intersectObjects(sanctuaryCore.children, true);
      const found = hits.find((h) => h.object.userData?.stoneId);
      if (found) {
        onStoneClick?.(found.object.userData.stoneId);
        return;
      }
    }
    const slHits = raycaster.intersectObjects(skyLanternGroup.children, true);
    const slFound = slHits.find((h) => typeof h.object.userData?.skyLanternIndex === 'number');
    if (slFound) {
      const sl = skyLanterns[slFound.object.userData.skyLanternIndex];
      const wish = WISHES[slFound.object.userData.skyLanternIndex % WISHES.length];
      explodeAt(sl.mesh.position.clone(), '#FFD06A', 1.15, wish.label);
      sl.mesh.position.set((Math.random() - 0.5) * 16, 1.8, -6 - Math.random() * 10);
      return;
    }
    const dir = raycaster.ray.direction.clone();
    const hitPt = raycaster.ray.origin.clone().addScaledVector(dir, 16);
    launch3D(hitPt.x, Math.max(6.0, hitPt.y), Math.min(-6, hitPt.z), undefined, 1.0, null);
  };

  const tick = (ts) => {
    if (disposed) return;
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    elapsed += dt;
    actTime += dt;

    if (act === 'COUNTDOWN') {
      // Reste sur le decompte reel HH:MM:SS jusqu'au clic sur « Tester minuit » (ou minuit reel !)
      if (Date.now() >= new Date('2027-01-01T00:00:00').getTime()) {
        startCelebration();
      }
    } else if (act === 'CELEBRATION') {
      for (let i = scheduled.length - 1; i >= 0; i -= 1) {
        if (actTime >= scheduled[i].at) {
          const item = scheduled[i];
          scheduled.splice(i, 1);
          item.fn();
        }
      }
    } else if (act === 'SANCTUARY' && !reducedMotion) {
      autoTimer += dt;
      if (autoTimer >= 3.8) {
        autoTimer = 0;
        launch3D((Math.random() - 0.5) * 14, 9.5 + Math.random() * 4.5, -11.5, undefined, 0.88, null);
      }
    }

    // Effet L'Ancien : Pierre retiree => noir cosmique ; remise => flux bleu/or
    const isDarkVoid = Boolean(removedStoneId);
    const revealed = (act === 'SANCTUARY' || act === 'EXPLORE') ? 1 : (act === 'CELEBRATION' ? Math.min(0.65, actTime / 14) : 0.15);
    scene.background.lerp(new THREE.Color(isDarkVoid ? '#000000' : (revealed > 0.8 ? '#061329' : '#040814')), Math.min(1, dt * 3.8));
    scene.fog.color.copy(scene.background);
    scene.fog.density = THREE.MathUtils.lerp(scene.fog.density, isDarkVoid ? 0.055 : (revealed > 0.8 ? 0.015 : 0.026), dt * 2.2);
    sanctuaryWarm.intensity = THREE.MathUtils.lerp(sanctuaryWarm.intensity, isDarkVoid ? 0.5 : (5.0 + revealed * 36.0), dt * 2.6);
    altarGlow.intensity = THREE.MathUtils.lerp(altarGlow.intensity, isDarkVoid ? 0.0 : (1.2 + revealed * 22.0), dt * 2.6);
    hemi.intensity = THREE.MathUtils.lerp(hemi.intensity, isDarkVoid ? 0.08 : 0.65, dt * 2.6);

    // Lanternes realistes qui se balancent + lanternes celestes flottantes
    for (const l of lanterns) {
      l.group.rotation.z = Math.sin(elapsed * 0.9 + l.phase) * 0.045;
      const flicker = 0.88 + 0.12 * Math.sin(elapsed * 5.2 + l.phase);
      l.halo.material.opacity = isDarkVoid ? 0.08 : 0.72 * flicker;
      if (l.light) l.light.intensity = isDarkVoid ? 0.4 : 11.5 * flicker;
    }
    for (const sl of skyLanterns) {
      sl.mesh.position.y += sl.vy * dt;
      sl.mesh.position.x += Math.sin(elapsed * 0.65 + sl.phase) * 0.18 * dt;
      sl.mesh.visible = !isDarkVoid;
      // Quand la lanterne descend sur le lac, elle flotte juste au-dessus de l'eau avec son reflet lumineux !
      if (sl.mesh.position.y < 0.28) {
        sl.mesh.position.y = 0.28;
        sl.vy = Math.abs(sl.vy) * 0.35;
      } else if (sl.mesh.position.y > 9.5) {
        sl.vy = -Math.abs(sl.vy);
      }
      sl.refl.position.set(sl.mesh.position.x, 0.08, sl.mesh.position.z);
      const heightFade = Math.max(0.06, 1.0 - sl.mesh.position.y / 8.0);
      sl.refl.material.opacity = isDarkVoid ? 0.0 : 0.42 * heightFade;
      sl.refl.scale.set(0.95 + heightFade * 0.55, 1.6 + heightFade * 1.4, 1);
    }
    lakeUni.uTime.value = elapsed;
    lakeUni.uGlowColor.value.copy(burstColor);
    lakeUni.uGlowPower.value = isDarkVoid ? 0.0 : burstPower;

    // Camera fluide + mode exploration libre
    const goalZ = act === 'EXPLORE' ? exploreZoomZ : (act === 'SANCTUARY' ? -0.35 : (act === 'CELEBRATION' ? 5.2 : 8.2));
    camera.position.lerp(new THREE.Vector3(0, 1.92, goalZ), Math.min(1, dt * 1.6));
    camYaw = THREE.MathUtils.lerp(camYaw, lookBiasYaw + targetYaw, Math.min(1, dt * 4.0));
    camPitch = THREE.MathUtils.lerp(camPitch, lookBiasPitch + targetPitch, Math.min(1, dt * 4.0));
    camera.rotation.set(camPitch, camYaw, 0);

    // Flux temporel dore + 6 Pierres d'Infini
    if (sanctuaryCore.visible) {
      streamMat.opacity = THREE.MathUtils.lerp(streamMat.opacity, isDarkVoid ? 0.04 : 0.72, Math.min(1, dt * 3.8));
      streamGlowMat.opacity = THREE.MathUtils.lerp(streamGlowMat.opacity, isDarkVoid ? 0.02 : 0.34, Math.min(1, dt * 3.8));
      flowMat.opacity = THREE.MathUtils.lerp(flowMat.opacity, isDarkVoid ? 0.05 : 0.85, Math.min(1, dt * 3.8));
      const fArr = flowGeo.attributes.position.array;
      for (let i = 0; i < flowCount; i += 1) {
        flowU[i] = (flowU[i] + dt * 0.18) % 1;
        const pt = streamCurve.getPoint(flowU[i]);
        fArr[i * 3] = pt.x;
        fArr[i * 3 + 1] = pt.y + Math.sin(elapsed * 2 + i) * 0.04;
        fArr[i * 3 + 2] = pt.z;
      }
      flowGeo.attributes.position.needsUpdate = true;

      for (let i = 0; i < timelineRings.length; i += 1) {
        timelineRings[i].mesh.rotation.z += (i % 2 === 0 ? 0.30 : -0.22) * dt;
        timelineRings[i].mat.opacity = THREE.MathUtils.lerp(timelineRings[i].mat.opacity, isDarkVoid ? 0.05 : timelineRings[i].baseOp, Math.min(1, dt * 3.5));
      }
      for (const g of stoneOrbs) {
        const isRemoved = removedStoneId === g.id;
        const ang = g.angle + elapsed * 0.48;
        const rad = isRemoved ? 0.0 : 1.02;
        const yTgt = isRemoved ? 0.55 : Math.sin(elapsed * 1.8 + g.index) * 0.16;
        g.holder.position.lerp(new THREE.Vector3(Math.cos(ang) * rad, yTgt, Math.sin(ang) * rad), Math.min(1, dt * 5.0));
        g.crystal.rotation.y = elapsed * 1.2 + g.index;
        g.crystal.scale.set(0.85, 1.38, 0.72).multiplyScalar(isRemoved ? 1.58 : 1.0);
        g.halo.material.opacity = THREE.MathUtils.lerp(g.halo.material.opacity, isRemoved ? 1.0 : (isDarkVoid ? 0.18 : 0.88), Math.min(1, dt * 4.0));
      }
    }

    // Nuages & eclairage dynamique
    burstPower *= Math.pow(0.20, dt);
    burstLight.intensity *= Math.pow(0.18, dt);
    for (const c of clouds) {
      c.sp.position.x += c.vx * dt;
      if (c.sp.position.x > 26) c.sp.position.x = -26;
      c.mat.color.copy(cloudMatBase).lerp(burstColor, burstPower * 0.72);
    }

    // Neige & Petales
    snowPoints.visible = snowEnabled;
    if (snowEnabled) {
      const sArr = snowGeo.attributes.position.array;
      for (let i = 0; i < snowCount; i += 1) {
        sArr[i * 3 + 1] -= snowVel[i] * dt;
        sArr[i * 3] += Math.sin(elapsed * 0.7 + i) * 0.18 * dt;
        if (sArr[i * 3 + 1] < 0) sArr[i * 3 + 1] = 15.5;
      }
      snowGeo.attributes.position.needsUpdate = true;
    }
    if (petalsActive) {
      petalMat.opacity = Math.min(0.88, petalMat.opacity + dt * 0.65);
      const pArr = petalGeo.attributes.position.array;
      for (let i = 0; i < petalCount; i += 1) {
        pArr[i * 3] += (petalVel[i * 3] + Math.sin(elapsed * 1.3 + i) * 0.35) * dt;
        pArr[i * 3 + 1] += petalVel[i * 3 + 1] * dt;
        pArr[i * 3 + 2] += petalVel[i * 3 + 2] * dt;
        if (pArr[i * 3 + 1] < 0.2) pArr[i * 3 + 1] = 10.5;
      }
      petalGeo.attributes.position.needsUpdate = true;
    }

    // Pointilles 2026 -> 2027
    if (dotMode === '2026' || dotMode === '2027') {
      dotMat.opacity = Math.min(0.95, dotMat.opacity + dt * 2.2);
      const tgt = dotMode === '2026' ? pts2026 : pts2027;
      const dArr = dotGeo.attributes.position.array;
      for (let i = 0; i < maxDotCount; i += 1) {
        const p = tgt[i % tgt.length];
        dArr[i * 3] += (p.x - dArr[i * 3]) * Math.min(1, dt * 6.0);
        dArr[i * 3 + 1] += (p.y - dArr[i * 3 + 1]) * Math.min(1, dt * 6.0);
        dArr[i * 3 + 2] += (Math.sin(elapsed * 2 + i) * 0.1 - dArr[i * 3 + 2]) * Math.min(1, dt * 4.0);
      }
      dotGeo.attributes.position.needsUpdate = true;
    } else if (dotMat.opacity > 0.01) {
      dotMat.opacity = Math.max(0, dotMat.opacity - dt * 1.4);
    }

    // Fusees & Etincelles 3D
    for (let i = rockets.length - 1; i >= 0; i -= 1) {
      const rk = rockets[i];
      rk.t += dt;
      const u = Math.min(1, rk.t / rk.dur);
      rk.mesh.position.set(
        THREE.MathUtils.lerp(rk.sx, rk.tx, u),
        THREE.MathUtils.lerp(rk.sy, rk.ty, 1 - (1 - u) * (1 - u)),
        THREE.MathUtils.lerp(rk.sz, rk.tz, u),
      );
      if (u >= 1) {
        scene.remove(rk.mesh);
        rk.mesh.geometry?.dispose?.();
        explodeAt(new THREE.Vector3(rk.tx, rk.ty, rk.tz), rk.color, rk.power, rk.wishLabel);
        rockets.splice(i, 1);
      }
    }
    for (let i = sparks.length - 1; i >= 0; i -= 1) {
      const sp = sparks[i];
      sp.life += dt;
      if (sp.life >= sp.maxLife) { sparks.splice(i, 1); continue; }
      sp.vx *= Math.pow(0.28, dt);
      sp.vy = sp.vy * Math.pow(0.32, dt) - 3.6 * dt;
      sp.vz *= Math.pow(0.28, dt);
      sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.z += sp.vz * dt;
    }
    for (let i = 0; i < maxSparks; i += 1) {
      const idx = i * 3;
      if (i < sparks.length) {
        const sp = sparks[i];
        const fade = Math.max(0, 1 - sp.life / sp.maxLife);
        spPos[idx] = sp.x; spPos[idx + 1] = sp.y; spPos[idx + 2] = sp.z;
        spCol[idx] = sp.r * fade; spCol[idx + 1] = sp.g * fade; spCol[idx + 2] = sp.b * fade;
      } else {
        spPos[idx] = 0; spPos[idx + 1] = -999; spPos[idx + 2] = 0;
      }
    }
    sparkGeo.attributes.position.needsUpdate = true;
    sparkGeo.attributes.color.needsUpdate = true;

    renderer.render(scene, camera);
    rafId = window.requestAnimationFrame(tick);
  };

  resize();
  window.addEventListener('resize', resize);
  if (reducedMotion) sanctuaryCore.visible = true;
  rafId = window.requestAnimationFrame(tick);

  return {
    startCelebration,
    enterExplore,
    replay,
    tapAt,
    zoomBy,
    setPointerLook,
    setStoneRemoved,
    toggleSnow() {
      snowEnabled = !snowEnabled;
      return snowEnabled;
    },
    getAct: () => act,
    dispose() {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      renderer.dispose();
    },
  };
}
