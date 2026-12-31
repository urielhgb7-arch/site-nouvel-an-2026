/**
 * @file scene-3d-2027.js
 * @brief Scene 3D Three.js + GLSL photorealiste « Minuit 2027 · Le Lac & Le Sanctuaire » :
 *        - Rive gauche : Sanctuaire bois eclaire aux lanternes 3D + Sapins boreaux 13 couronnes (nordic-spruce-hq.glb),
 *        - Rive droite & fond : Lac alpin miroir GLSL (vagues + colonnes de reflets dores + ondes d'impact) & Montagnes enneigees (alpine-mountains.glb),
 *        - Lanternes 3D (lake-lantern.glb) qui descendent du ciel et se posent sur le lac avec reflets reels et ondes dorees (cliquables !),
 *        - Ligne de vie ambre-feu de L'Ancien + 6 Pierres brutes organiques (infinity-stones.glb) + Branche de fumee NOIRE (comme Endgame) quand on retire une Pierre.
 */

import * as THREE from '../vendor/three/three.module.min.js';
import { GLTFLoader } from '../vendor/three/loaders/GLTFLoader.js';
import { WISHES, FIREWORK_PALETTE } from './config.js';
import { buildCinematicNightEnv } from './bifrost-shaders.js';
import { samplePointsFromPixels } from './text-sampler.js';

/**
 * @brief Genere une texture Canvas douce (nuage, etincelle, petale, halo lanterne ou mandala mystique).
 * @param {'cloud'|'spark'|'petal'|'lantern'|'mandala'} kind Type de texture.
 * @return {THREE.CanvasTexture} Texture Three.js.
 */
function createSoftSprite(kind) {
  const size = (kind === 'cloud' || kind === 'mandala') ? 128 : 64;
  const cvs = document.createElement('canvas');
  cvs.width = size;
  cvs.height = size;
  const ctx = cvs.getContext('2d');
  const mid = size * 0.5;

  if (kind === 'mandala') {
    ctx.strokeStyle = 'rgba(255, 168, 62, 0.88)';
    ctx.lineWidth = 2;
    for (const r of [54, 42, 24]) {
      ctx.beginPath();
      ctx.arc(mid, mid, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let k = 0; k < 2; k += 1) {
      ctx.save();
      ctx.translate(mid, mid);
      ctx.rotate((k * Math.PI) / 4);
      ctx.strokeRect(-29, -29, 58, 58);
      ctx.restore();
    }
  } else if (kind === 'petal') {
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
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.52)');
      grad.addColorStop(0.45, 'rgba(195, 218, 255, 0.20)');
      grad.addColorStop(1, 'rgba(12, 22, 46, 0)');
    } else if (kind === 'lantern') {
      grad.addColorStop(0, 'rgba(255, 248, 214, 0.96)');
      grad.addColorStop(0.28, 'rgba(255, 178, 68, 0.54)');
      grad.addColorStop(1, 'rgba(255, 118, 22, 0)');
    } else {
      grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
      grad.addColorStop(0.32, 'rgba(255, 228, 162, 0.75)');
      grad.addColorStop(1, 'rgba(255, 168, 64, 0)');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * @brief Echantillonne un texte ('2026', '2027') en constellation de points 3D pointilles.
 * @param {string} text Texte cible.
 * @param {number} maxPts Nombre maximal de points.
 * @return {Array<{x: number, y: number}>} Points centres.
 */
function sampleSkyText3D(text, maxPts = 260) {
  const cvs = document.createElement('canvas');
  cvs.width = 480;
  cvs.height = 140;
  const ctx = cvs.getContext('2d', { willReadFrequently: true });
  if (!ctx) return [];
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
 * @brief Cree le shader GLSL du Lac Alpin nocturne avec micro-vagues, colonnes de reflets dores des lanternes,
 *        ondes circulaires quand une lanterne touche l'eau et reflet des feux d'artifice.
 * @param {number} lanternCount Nombre de lanternes suivies par le shader (max 12).
 * @return {{mesh: THREE.Mesh, uniforms: Record<string, {value: unknown}>}} Plan d'eau GLSL.
 */
function createAlpineLakeMesh(lanternCount) {
  const lanternVecs = Array.from({ length: 12 }, () => new THREE.Vector4(999, 99, 999, 0));
  const uniforms = {
    uTime: { value: 0 },
    uLanternCount: { value: Math.min(12, lanternCount) },
    uLanterns: { value: lanternVecs },
    uBurstPos: { value: new THREE.Vector3(0, 10, -14) },
    uBurstColor: { value: new THREE.Color('#FFD06A') },
    uBurstPower: { value: 0 },
    uDarkVoid: { value: 0 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform int uLanternCount;
      uniform vec4 uLanterns[12];
      uniform vec3 uBurstPos;
      uniform vec3 uBurstColor;
      uniform float uBurstPower;
      uniform float uDarkVoid;
      varying vec3 vWorldPos;

      void main() {
        // Micro-ondulations croisees realistes a la surface du lac
        float w1 = sin(vWorldPos.x * 2.8 + uTime * 1.45) * cos(vWorldPos.z * 3.4 - uTime * 1.15);
        float w2 = sin(vWorldPos.x * 6.4 - vWorldPos.z * 5.2 + uTime * 2.3) * 0.5;
        float ripple = (w1 + w2) * 0.5;

        // Couleur profonde du lac alpin nocturne + reflet bleute des montagnes au loin
        float distFactor = clamp((-vWorldPos.z - 2.0) / 42.0, 0.0, 1.0);
        vec3 deepWater = mix(vec3(0.018, 0.036, 0.072), vec3(0.045, 0.088, 0.165), distFactor);
        deepWater += vec3(0.025, 0.052, 0.095) * max(0.0, ripple) * (1.0 - distFactor * 0.4);

        // Colonnes de reflets ambre-or sous chaque lanterne qui descend ou flotte sur l'eau !
        vec3 lanternGlow = vec3(0.0);
        for (int i = 0; i < 12; i++) {
          if (i >= uLanternCount) break;
          vec4 L = uLanterns[i];
          float dx = (vWorldPos.x - L.x) + ripple * 0.22;
          float dz = vWorldPos.z - L.z;
          // Colonne de reflet etiree vers la camera (+Z) comme sur un vrai lac la nuit
          float stretchZ = dz > -0.6 ? dz * 0.26 : dz * 0.75;
          float colDist = sqrt(dx * dx * 3.4 + stretchZ * stretchZ * 0.45);
          float heightAtten = exp(-max(0.0, L.y + 0.14) * 0.42);
          float shimmer = 0.70 + 0.30 * sin(vWorldPos.z * 16.0 - uTime * 5.5 + float(i) * 1.7);
          float streak = exp(-colDist * 2.25) * heightAtten * shimmer;

          // Ondes concentriques dorees quand la lanterne repose sur le lac (L.w > 0)
          float r2d = length(vec2(vWorldPos.x - L.x, vWorldPos.z - L.z));
          float ringWave = sin(r2d * 14.0 - uTime * 4.6) * exp(-r2d * 1.35) * L.w;
          lanternGlow += vec3(1.0, 0.66, 0.22) * (streak * 1.18 + max(0.0, ringWave) * 0.55);
        }

        // Reflet large du dernier feu d'artifice sur le lac
        float bDx = (vWorldPos.x - uBurstPos.x) * 0.18 + ripple * 0.16;
        float bDz = (vWorldPos.z - uBurstPos.z) * 0.08;
        float bStreak = exp(-(bDx * bDx + bDz * bDz) * 1.8) * uBurstPower;
        vec3 fireworkRefl = uBurstColor * bStreak * 0.85;

        vec3 col = (deepWater + lanternGlow + fireworkRefl) * (1.0 - uDarkVoid * 0.86);
        // Rive douce cote neige (x < -1.2)
        float shoreAlpha = smoothstep(-2.6, -0.4, vWorldPos.x);
        gl_FragColor = vec4(col, shoreAlpha * 0.97);
      }
    `,
  });

  const geo = new THREE.PlaneGeometry(66, 58, 1, 1);
  geo.rotateX(-Math.PI * 0.5);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(16.0, -0.14, -22.0);
  return { mesh, uniforms };
}

/**
 * @brief Cree le flux temporel ambre-feu de L'Ancien + la branche de fumee NOIRE (comme dans la video Endgame) !
 * @return {{group: THREE.Group, curve: THREE.CatmullRomCurve3, update: (t: number, dt: number, splitX: number|null) => void}} Flux de L'Ancien.
 */
function createAncientOneTimeline(mandalaTex, sparkTex) {
  const group = new THREE.Group();

  // Courbe VERTICALE compacte (100% visible entre le dessus de l'autel et la poutre du toit !)
  const pts = [];
  for (let i = 0; i <= 44; i += 1) {
    const u = i / 44;
    const y = -0.62 + u * 1.48;
    const x = Math.sin(u * Math.PI * 1.8) * 0.11;
    const z = Math.cos(u * Math.PI * 1.6) * 0.08;
    pts.push(new THREE.Vector3(x, y, z));
  }
  const curve = new THREE.CatmullRomCurve3(pts);

  // Shader plasma ambre-feu incandescent (fidele a vid_0.jpg / vid_stone_0.jpg !)
  const streamUni = { uTime: { value: 0 }, uDim: { value: 1.0 } };
  const plasmaMat = new THREE.ShaderMaterial({
    uniforms: streamUni,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uDim;
      varying vec2 vUv;
      void main() {
        float flow = vUv.x * 14.0 - uTime * 3.8;
        float wisp = 0.55 + 0.45 * sin(flow + sin(vUv.y * 12.566 + uTime * 2.4) * 1.8);
        float core = pow(sin(vUv.y * 3.14159), 1.6);
        float ends = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.90, vUv.x);
        vec3 outerAmber = vec3(1.0, 0.40, 0.06);
        vec3 hotGold = vec3(1.0, 0.84, 0.42);
        vec3 col = mix(outerAmber, hotGold, core * wisp);
        gl_FragColor = vec4(col * (0.85 + 0.65 * wisp) * uDim, core * ends * 0.90 * uDim);
      }
    `,
  });

  const innerCore = new THREE.Mesh(new THREE.TubeGeometry(curve, 72, 0.042, 10, false), plasmaMat);
  const outerAuraMat = plasmaMat.clone();
  outerAuraMat.uniforms = streamUni;
  const outerAura = new THREE.Mesh(new THREE.TubeGeometry(curve, 72, 0.115, 10, false), outerAuraMat);
  group.add(innerCore, outerAura);

  // Mandala mystique de L'Ancien a l'origine gauche du flux (comme vid_1.jpg !)
  const mandala = new THREE.Mesh(
    new THREE.PlaneGeometry(0.68, 0.68),
    new THREE.MeshBasicMaterial({
      map: mandalaTex,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  mandala.position.copy(pts[0]);
  mandala.rotation.x = Math.PI * 0.5;
  group.add(mandala);

  // Poussieres d'or dérivant le long du courant
  const emberCount = 130;
  const emberPos = new Float32Array(emberCount * 3);
  const emberU = Float32Array.from({ length: emberCount }, () => Math.random());
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  const emberMat = new THREE.PointsMaterial({
    map: sparkTex,
    color: '#FFBA48',
    size: 0.11,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  group.add(new THREE.Points(emberGeo, emberMat));

  // BRANCHE DE FUMEE NOIRE (exactement comme vid_3.jpg & vid_stone_2.jpg quand une Pierre est retiree !)
  const blackPts = [];
  for (let i = 0; i <= 28; i += 1) {
    const u = i / 28;
    blackPts.push(new THREE.Vector3(u * 2.35, Math.pow(u, 1.25) * 1.15, -u * 0.35));
  }
  const blackCurve = new THREE.CatmullRomCurve3(blackPts);
  const blackUni = { uTime: { value: 0 }, uReveal: { value: 0 } };
  const blackMat = new THREE.ShaderMaterial({
    uniforms: blackUni,
    transparent: true,
    blending: THREE.NormalBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uReveal;
      varying vec2 vUv;
      void main() {
        if (vUv.x > uReveal || uReveal <= 0.01) discard;
        float turb = 0.6 + 0.4 * sin(vUv.x * 18.0 - uTime * 4.2 + cos(vUv.y * 9.0 + uTime * 2.5));
        float body = pow(sin(vUv.y * 3.14159), 1.2);
        float tipFade = smoothstep(uReveal, max(0.0, uReveal - 0.18), vUv.x);
        vec3 inkyBlack = vec3(0.015, 0.008, 0.018);
        gl_FragColor = vec4(inkyBlack, clamp(body * turb * tipFade * 0.96, 0.0, 0.95));
      }
    `,
  });
  const blackBranch = new THREE.Mesh(new THREE.TubeGeometry(blackCurve, 40, 0.085, 10, false), blackMat);
  blackBranch.visible = false;
  group.add(blackBranch);

  return {
    group,
    curve,
    update(t, dt, splitU) {
      streamUni.uTime.value = t;
      blackUni.uTime.value = t;
      mandala.rotation.z = t * 0.45;

      const hasSplit = splitU !== null;
      streamUni.uDim.value = THREE.MathUtils.lerp(streamUni.uDim.value, hasSplit ? 0.52 : 1.0, Math.min(1, dt * 4));
      blackUni.uReveal.value = THREE.MathUtils.lerp(blackUni.uReveal.value, hasSplit ? 1.0 : 0.0, Math.min(1, dt * 3.6));
      blackBranch.visible = blackUni.uReveal.value > 0.02;
      if (hasSplit) {
        const originPt = curve.getPoint(Math.max(0.05, Math.min(0.85, splitU)));
        blackBranch.position.copy(originPt);
      }

      const arr = emberGeo.attributes.position.array;
      for (let i = 0; i < emberCount; i += 1) {
        emberU[i] = (emberU[i] + dt * 0.14) % 1;
        const p = curve.getPoint(emberU[i]);
        arr[i * 3] = p.x;
        arr[i * 3 + 1] = p.y + Math.sin(t * 2.2 + i) * 0.08;
        arr[i * 3 + 2] = p.z + Math.cos(t * 1.9 + i) * 0.08;
      }
      emberGeo.attributes.position.needsUpdate = true;
    },
  };
}

/**
 * @brief Initialise le monde 3D complet de « Minuit 2027 · Le Lac & Le Sanctuaire ».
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
  scene.background = new THREE.Color('#040918');
  scene.environment = buildCinematicNightEnv(THREE, pmrem);
  scene.fog = new THREE.FogExp2('#050B1C', 0.015);

  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 240);
  camera.rotation.order = 'YXZ';
  camera.position.set(1.2, 1.95, 8.6);

  const hemi = new THREE.HemisphereLight('#7AA8F0', '#0A152B', 0.68);
  const moon = new THREE.DirectionalLight('#D2E4FF', 1.15);
  moon.position.set(12, 20, 8);
  const pineRim = new THREE.DirectionalLight('#58AFFF', 0.72);
  pineRim.position.set(-12, 9, -14);
  const sanctuaryWarm = new THREE.PointLight('#FFA844', 12.0, 22, 1.3);
  sanctuaryWarm.position.set(-3.8, 2.75, -6.0);
  const burstLight = new THREE.PointLight('#FFD06A', 0, 62, 1.1);
  burstLight.position.set(4, 11, -14);
  scene.add(hemi, moon, pineRim, sanctuaryWarm, burstLight);

  const cloudTex = createSoftSprite('cloud');
  const sparkTex = createSoftSprite('spark');
  const petalTex = createSoftSprite('petal');
  const lanternTex = createSoftSprite('lantern');
  const mandalaTex = createSoftSprite('mandala');
  const isMobileInit = window.innerWidth < 640;

  // Lac alpin miroir sur la moitie droite & l'arriere-plan !
  const lakeCount = isMobileInit ? 8 : 12;
  const alpineLake = createAlpineLakeMesh(lakeCount);
  scene.add(alpineLake.mesh);

  // Ciel etoile 3D
  const starCount = isMobileInit ? 550 : 1300;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i += 1) {
    const r = 54 + Math.random() * 64;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    starPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    starPos[i * 3 + 1] = Math.abs(r * Math.cos(ph)) * 0.84 + 2.5;
    starPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: '#F0F6FF', size: 0.30, transparent: true, opacity: 0.92 })));

  // Nuages 3D volumetriques au-dessus du lac et des montagnes
  const clouds = [];
  const cloudMatBase = new THREE.Color('#243860');
  for (let i = 0; i < (isMobileInit ? 6 : 11); i += 1) {
    const cx = -12 + Math.random() * 38;
    const cy = 11.0 + Math.random() * 7.5;
    const cz = -18 - Math.random() * 20;
    for (let j = 0; j < 3; j += 1) {
      const mat = new THREE.SpriteMaterial({ map: cloudTex, color: cloudMatBase.clone(), transparent: true, opacity: 0.32, depthWrite: false });
      const sp = new THREE.Sprite(mat);
      const sc = 9.0 + Math.random() * 7.0;
      sp.scale.set(sc * 1.5, sc * 0.7, 1);
      sp.position.set(cx + (Math.random() - 0.5) * 6, cy + (Math.random() - 0.5) * 1.6, cz);
      scene.add(sp);
      clouds.push({ sp, mat, vx: 0.22 + Math.random() * 0.38 });
    }
  }

  // Lanternes 3D qui descendent du ciel et se posent sur le lac (avec reflets + ondes !)
  const waterLanternGroup = new THREE.Group();
  const waterLanterns = [];
  for (let i = 0; i < lakeCount; i += 1) {
    const holder = new THREE.Group();
    const fallback = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.14, 0.32, 8),
      new THREE.MeshBasicMaterial({ color: '#FFC864' }),
    );
    fallback.name = 'Fallback_Body';
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: lanternTex,
      color: '#FFB246',
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    halo.scale.set(1.55, 1.55, 1);
    holder.add(fallback, halo);
    holder.traverse((o) => { o.userData = { lakeLanternIdx: i }; });

    const startFloating = i < Math.floor(lakeCount * 0.55);
    const lx = 0.8 + (i / lakeCount) * 15.5 + (Math.random() - 0.5) * 2.4;
    const lz = -3.2 - (i % 5) * 3.8 - Math.random() * 3.0;
    const ly = startFloating ? -0.12 : (1.8 + Math.random() * 7.5);
    holder.position.set(lx, ly, lz);
    waterLanternGroup.add(holder);
    waterLanterns.push({
      holder,
      halo,
      vy: 0.36 + Math.random() * 0.26,
      driftX: (Math.random() - 0.35) * 0.14,
      driftZ: -0.06 - Math.random() * 0.10,
      onWater: startFloating,
      rippleStrength: startFloating ? 1.0 : 0.0,
      phase: Math.random() * Math.PI * 2,
    });
  }
  scene.add(waterLanternGroup);

  // Lanternes suspendues encadrant l'axe central (sans masquer la colonne verticale des 6 diamants !)
  const hangingSpots = [
    [-5.65, 3.32, -5.1],
    [-4.75, 3.34, -5.9],
    [-1.95, 3.32, -5.1],
    [-5.20, 3.28, -6.9],
    [-2.40, 3.28, -6.9],
  ];
  const hangingLanterns = hangingSpots.map(([px, py, pz]) => {
    const g = new THREE.Group();
    g.position.set(px, py + 0.32, pz);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: lanternTex, color: '#FFB652', transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    halo.scale.set(1.35, 1.35, 1);
    halo.position.y = -0.58;
    g.add(halo);
    scene.add(g);
    return { group: g, halo, phase: Math.random() * Math.PI * 2 };
  });

  // Ligne de vie ambre-feu de L'Ancien + 6 Pierres brutes organiques sous le sanctuaire (x = -3.8, z = -6.05)
  const sanctuaryCore = new THREE.Group();
  sanctuaryCore.position.set(-3.8, 2.12, -6.05);
  sanctuaryCore.visible = false;
  const ancientTimeline = createAncientOneTimeline(mandalaTex, sparkTex);
  sanctuaryCore.add(ancientTimeline.group);

  const stoneDefs = [
    { id: 'card-space', slug: 'espace', color: '#2998FF', u: 0.12 },
    { id: 'card-mind', slug: 'esprit', color: '#FFD22E', u: 0.27 },
    { id: 'card-reality', slug: 'realite', color: '#FF2E4C', u: 0.42 },
    { id: 'card-power', slug: 'pouvoir', color: '#A845FF', u: 0.57 },
    { id: 'card-time', slug: 'temps', color: '#1CF06A', u: 0.72 },
    { id: 'card-soul', slug: 'ame', color: '#FF7B1C', u: 0.87 },
  ];
  const stoneOrbs = stoneDefs.map((sd, i) => {
    const holder = new THREE.Group();
    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.10, 0),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(sd.color),
        emissive: new THREE.Color(sd.color),
        emissiveIntensity: 1.75,
        roughness: 0.08,
        metalness: 0.16,
      }),
    );
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: sparkTex, color: sd.color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    halo.scale.set(0.52, 0.52, 1);
    crystal.userData = { stoneId: sd.id, stoneSlug: sd.slug };
    halo.userData = { stoneId: sd.id, stoneSlug: sd.slug };
    holder.userData = { stoneId: sd.id, stoneSlug: sd.slug };
    holder.add(crystal, halo);
    sanctuaryCore.add(holder);
    return { id: sd.id, slug: sd.slug, u: sd.u, holder, crystal, halo, index: i };
  });
  scene.add(sanctuaryCore);

  // Neige & Petales 3D
  const snowCount = isMobileInit ? 220 : 460;
  const snowPos = new Float32Array(snowCount * 3);
  const snowVel = Float32Array.from({ length: snowCount }, () => 0.65 + Math.random() * 1.15);
  for (let i = 0; i < snowCount; i += 1) {
    snowPos[i * 3] = -14 + Math.random() * 34;
    snowPos[i * 3 + 1] = Math.random() * 16;
    snowPos[i * 3 + 2] = -16 + Math.random() * 26;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snowPoints = new THREE.Points(snowGeo, new THREE.PointsMaterial({
    map: sparkTex, color: '#E8F2FF', size: 0.15, transparent: true, opacity: 0.78, depthWrite: false,
  }));
  scene.add(snowPoints);

  const petalCount = isMobileInit ? 110 : 240;
  const petalPos = new Float32Array(petalCount * 3);
  const petalVel = new Float32Array(petalCount * 3);
  const petalGeo = new THREE.BufferGeometry();
  petalGeo.setAttribute('position', new THREE.BufferAttribute(petalPos, 3));
  const petalMat = new THREE.PointsMaterial({
    map: petalTex, color: '#FFE3A8', size: 0.32, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  scene.add(new THREE.Points(petalGeo, petalMat));
  let petalsActive = false;

  // Pointilles 3D « 2026 -> 2027 » au-dessus du lac et des montagnes
  const pts2026 = sampleSkyText3D('2026', isMobileInit ? 150 : 250);
  const pts2027 = sampleSkyText3D('2027', isMobileInit ? 150 : 250);
  const maxDotCount = Math.max(pts2026.length, pts2027.length, 1);
  const dotPos = new Float32Array(maxDotCount * 3);
  const dotGeo = new THREE.BufferGeometry();
  dotGeo.setAttribute('position', new THREE.BufferAttribute(dotPos, 3));
  const dotMat = new THREE.PointsMaterial({
    map: sparkTex, color: '#FFE08A', size: 0.30, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const dotTextCloud = new THREE.Points(dotGeo, dotMat);
  dotTextCloud.position.set(3.2, 8.2, -13.5);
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
    map: sparkTex, size: 0.36, vertexColors: true, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  sparkCloud.frustumCulled = false;
  scene.add(sparkCloud);

  const rockets = [];
  const rocketGeo = new THREE.SphereGeometry(0.11, 8, 8);
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  // --- CHARGEMENT DES 5 ASSETS BLENDER 5.3 ---
  const gltfLoader = new GLTFLoader();

  // 1) Clairiere & Sanctuaire bois sur la rive gauche : creuse la berge droite sous le niveau du lac alpin (y < -0.14) !
  gltfLoader.load('/assets/scene-nouvel-an.glb', (gltf) => {
    gltf.scene.position.x = -3.8;
    gltf.scene.traverse((obj) => {
      if (obj.name.startsWith('Num_') || obj.name.startsWith('Pine_Tree')) {
        obj.visible = false;
      }
      if (obj.isMesh && obj.name.includes('Terrain_Snow') && obj.geometry?.attributes?.position) {
        const pos = obj.geometry.attributes.position;
        const arr = pos.array;
        for (let i = 0; i < arr.length; i += 3) {
          const worldX = arr[i] - 3.8;
          if (worldX > -1.4) {
            const t = Math.min(1, (worldX + 1.4) / 2.2);
            arr[i + 1] = THREE.MathUtils.lerp(arr[i + 1], -0.95, t * t);
          }
        }
        pos.needsUpdate = true;
        obj.geometry.computeVertexNormals();
      }
      if (obj.isMesh && obj.material) {
        obj.material.envMapIntensity = 0.32;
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

  // 2) Sapins boreaux 13 couronnes haute qualite (nordic-spruce-hq.glb) encadrant la rive gauche !
  gltfLoader.load('/assets/nordic-spruce-hq.glb', (gltf) => {
    const tpl = gltf.scene;
    const forest = [
      [-9.8, -0.1, -1.5, 1.18, 0.3],
      [-8.6, -0.1, -5.8, 1.28, 1.4],
      [-11.2, -0.1, -9.2, 1.38, 2.2],
      [-6.8, -0.1, -11.4, 1.24, 0.8],
      [-3.4, -0.1, -12.6, 1.22, 1.9],
      [-0.8, -0.1, -11.8, 1.05, 2.7],
      [-10.6, -0.1, 2.8, 1.08, 1.1],
    ];
    for (const [px, py, pz, sc, ry] of forest) {
      const tr = tpl.clone(true);
      tr.position.set(px, py, pz);
      tr.scale.setScalar(sc);
      tr.rotation.y = ry;
      scene.add(tr);
    }
  });

  // 3) Montagnes alpines enneigees sur la rive opposee du lac (alpine-mountains.glb)
  gltfLoader.load('/assets/alpine-mountains.glb', (gltf) => {
    gltf.scene.position.set(10.0, -0.35, -45.0);
    scene.add(gltf.scene);
  });

  // 4) Lanternes suspendues en fer forge (lantern-3d.glb) + Lanternes flottantes de lac (lake-lantern.glb)
  gltfLoader.load('/assets/lantern-3d.glb', (gltf) => {
    hangingLanterns.forEach((hl) => {
      const cl = gltf.scene.clone(true);
      cl.scale.setScalar(0.85);
      cl.position.y = -0.56;
      hl.group.add(cl);
    });
  });

  gltfLoader.load('/assets/lake-lantern.glb', (gltf) => {
    waterLanterns.forEach((wl, idx) => {
      const fb = wl.holder.getObjectByName('Fallback_Body');
      if (fb) fb.visible = false;
      const cl = gltf.scene.clone(true);
      cl.scale.setScalar(0.95);
      cl.traverse((o) => { o.userData = { lakeLanternIdx: idx }; });
      wl.holder.add(cl);
    });
  });

  // 5) Les 6 Pierres d'Infini brutes organiques (infinity-stones.glb)
  gltfLoader.load('/assets/infinity-stones.glb', (gltf) => {
    const mapId = {
      Stone_Space: 'card-space',
      Stone_Mind: 'card-mind',
      Stone_Reality: 'card-reality',
      Stone_Power: 'card-power',
      Stone_Time: 'card-time',
      Stone_Soul: 'card-soul',
    };
    gltf.scene.traverse((obj) => {
      const id = mapId[obj.name];
      if (!id || !obj.isMesh) return;
      const orb = stoneOrbs.find((s) => s.id === id);
      if (orb) orb.crystal.geometry = obj.geometry;
    });
  });

  // Etat global
  let act = reducedMotion ? 'SANCTUARY' : 'COUNTDOWN';
  let actTime = 0;
  let elapsed = 0;
  let lastTs = 0;
  let rafId = 0;
  let disposed = false;
  let snowEnabled = true;
  let removedStoneId = null;
  let width = window.innerWidth;
  let height = window.innerHeight;
  let targetYaw = -0.10;
  let targetPitch = 0.08;
  let camYaw = -0.10;
  let camPitch = 0.08;
  let lookBiasYaw = -0.12;
  let lookBiasPitch = 0.08;
  let exploreZoomZ = 6.2;
  let burstColor = new THREE.Color('#FFD06A');
  let burstPower = 0;
  let scheduled = [];
  let autoTimer = 0;
  let dotMode = 'NONE';

  const setStoneRemoved = (stoneId) => {
    removedStoneId = stoneId || null;
  };

  const releasePetals = () => {
    petalsActive = true;
    for (let i = 0; i < petalCount; i += 1) {
      petalPos[i * 3] = -10 + Math.random() * 24;
      petalPos[i * 3 + 1] = 2.0 + Math.random() * 8.5;
      petalPos[i * 3 + 2] = -8 + Math.random() * 14;
      petalVel[i * 3] = (Math.random() - 0.5) * 0.8;
      petalVel[i * 3 + 1] = -0.32 - Math.random() * 0.5;
      petalVel[i * 3 + 2] = (Math.random() - 0.5) * 0.7;
    }
    petalGeo.attributes.position.needsUpdate = true;
  };

  const explodeAt = (origin, hex, power = 1.0, wishLabel = null) => {
    const c = new THREE.Color(hex);
    const gold = new THREE.Color('#FFE099');
    burstColor.copy(c);
    burstPower = Math.min(1.0, 0.78 * power);
    burstLight.position.copy(origin);
    burstLight.color.copy(c);
    burstLight.intensity = 72 * power;
    alpineLake.uniforms.uBurstPos.value.copy(origin);
    alpineLake.uniforms.uBurstColor.value.copy(c);
    alpineLake.uniforms.uBurstPower.value = burstPower;
    sound?.playBurst(0.75 * power, power >= 1.25);

    if (act === 'CELEBRATION') {
      lookBiasYaw = Math.max(-0.48, Math.min(0.36, -(origin.x - 1.5) * 0.026));
      lookBiasPitch = Math.max(0.10, Math.min(0.42, (origin.y - 4.2) * 0.03));
    }

    const count = Math.round((isMobileInit ? 56 : 110) * power);
    for (let i = 0; i < count; i += 1) {
      if (sparks.length >= maxSparks) sparks.shift();
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      const spd = (3.6 + Math.random() * 6.2) * power;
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
    mesh.position.set(sx, 0.1, tz + (Math.random() - 0.5) * 1.5);
    scene.add(mesh);
    rockets.push({ mesh, sx, sy: 0.1, sz: mesh.position.z, tx, ty, tz, t: 0, dur: 0.72 + Math.random() * 0.24, color, power, wishLabel });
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

    scheduled.push({ at: 0.2, fn: () => explodeAt(new THREE.Vector3(3.2, 8.2, -13.5), '#FFD06A', 1.28, null) });
    scheduled.push({ at: 2.1, fn: () => { dotMode = '2027'; explodeAt(new THREE.Vector3(3.2, 8.2, -13.5), '#58C4FF', 1.35, null); } });
    WISHES.slice(0, 5).forEach((wish, i) => {
      const tx = 1.0 + (i % 2 === 0 ? -4.2 : 6.4) + (i % 3) * 1.4;
      scheduled.push({
        at: 4.3 + i * 2.0,
        fn: () => launch3D(tx, 9.0 + (i % 2) * 1.8, -14.0, wish.color, 1.1, wish.label),
      });
    });
    scheduled.push({
      at: 15.0,
      fn: () => {
        dotMode = 'FADE';
        act = 'SANCTUARY';
        actTime = 0;
        lookBiasYaw = 0.04;
        lookBiasPitch = 0.02;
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
    exploreZoomZ = 5.2;
    options.onActChange?.('EXPLORE');
  };

  const replay = () => {
    scheduled = [];
    petalsActive = false;
    petalMat.opacity = 0;
    sanctuaryCore.visible = false;
    removedStoneId = null;
    dotMode = 'NONE';
    lookBiasYaw = -0.12;
    lookBiasPitch = 0.08;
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
    camera.fov = width < 560 ? 64 : 54;
    camera.updateProjectionMatrix();
  };

  const setPointerLook = (normX, normY) => {
    targetYaw = -normX * 0.56;
    targetPitch = -normY * 0.28;
  };

  const zoomBy = (deltaY) => {
    exploreZoomZ = Math.max(-2.2, Math.min(10.5, exploreZoomZ + deltaY * 0.0045));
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
    // Clic sur une lanterne qui descend ou flotte sur le lac -> voeu + gerbe d'or qui s'eleve de l'eau !
    const wlHits = raycaster.intersectObjects(waterLanternGroup.children, true);
    const wlFound = wlHits.find((h) => typeof h.object.userData?.lakeLanternIdx === 'number');
    if (wlFound) {
      const idx = wlFound.object.userData.lakeLanternIdx;
      const wl = waterLanterns[idx];
      const wish = WISHES[idx % WISHES.length];
      wl.rippleStrength = 1.8;
      launch3D(wl.holder.position.x, 8.8 + Math.random() * 2.5, wl.holder.position.z - 2, '#FFD06A', 1.15, wish.label);
      return;
    }

    const dir = raycaster.ray.direction.clone();
    const hitPt = raycaster.ray.origin.clone().addScaledVector(dir, 17);
    launch3D(hitPt.x, Math.max(6.2, hitPt.y), Math.min(-7, hitPt.z), undefined, 1.0, null);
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
      if (autoTimer >= 4.0) {
        autoTimer = 0;
        launch3D(2.0 + (Math.random() - 0.5) * 14, 9.5 + Math.random() * 4.0, -14.5, undefined, 0.9, null);
      }
    }

    const isDarkVoid = Boolean(removedStoneId);
    const revealed = (act === 'SANCTUARY' || act === 'EXPLORE') ? 1 : (act === 'CELEBRATION' ? Math.min(0.65, actTime / 14) : 0.35);
    scene.background.lerp(new THREE.Color(isDarkVoid ? '#010206' : '#040B1A'), Math.min(1, dt * 3.5));
    scene.fog.color.copy(scene.background);
    sanctuaryWarm.intensity = THREE.MathUtils.lerp(sanctuaryWarm.intensity, isDarkVoid ? 1.2 : (8.0 + revealed * 30.0), dt * 2.4);
    hemi.intensity = THREE.MathUtils.lerp(hemi.intensity, isDarkVoid ? 0.14 : 0.68, dt * 2.4);

    // Camera : vue panoramique Lac + Montagnes + Sanctuaire au depart, puis approche du Sanctuaire en fin de spectacle
    const goalPos = act === 'EXPLORE'
      ? new THREE.Vector3(-1.6, 1.95, exploreZoomZ)
      : (act === 'SANCTUARY' ? new THREE.Vector3(-3.35, 2.02, -1.15) : new THREE.Vector3(1.15, 1.95, 8.2));
    camera.position.lerp(goalPos, Math.min(1, dt * 1.45));
    camYaw = THREE.MathUtils.lerp(camYaw, lookBiasYaw + targetYaw, Math.min(1, dt * 3.8));
    camPitch = THREE.MathUtils.lerp(camPitch, lookBiasPitch + targetPitch, Math.min(1, dt * 3.8));
    camera.rotation.set(camPitch, camYaw, 0);

    // Lanternes qui tombent du ciel et flottent sur le lac alpin + mise a jour des reflets GLSL !
    alpineLake.uniforms.uTime.value = elapsed;
    alpineLake.uniforms.uBurstPower.value *= Math.pow(0.22, dt);
    alpineLake.uniforms.uDarkVoid.value = THREE.MathUtils.lerp(alpineLake.uniforms.uDarkVoid.value, isDarkVoid ? 1.0 : 0.0, Math.min(1, dt * 3));
    const uLanterns = alpineLake.uniforms.uLanterns.value;
    for (let i = 0; i < waterLanterns.length; i += 1) {
      const wl = waterLanterns[i];
      if (!wl.onWater) {
        wl.holder.position.y -= wl.vy * dt;
        wl.holder.position.x += Math.sin(elapsed * 0.8 + wl.phase) * 0.18 * dt;
        if (wl.holder.position.y <= -0.12) {
          wl.holder.position.y = -0.12;
          wl.onWater = true;
          wl.rippleStrength = 1.35;
        }
      } else {
        wl.holder.position.y = -0.12 + Math.sin(elapsed * 1.9 + wl.phase) * 0.022;
        wl.holder.position.x += wl.driftX * dt;
        wl.holder.position.z += wl.driftZ * dt;
        wl.rippleStrength = Math.max(0.35, wl.rippleStrength * Math.pow(0.65, dt));
        if (wl.holder.position.z < -26 || wl.holder.position.x > 22) {
          wl.onWater = false;
          wl.rippleStrength = 0;
          wl.holder.position.set(0.6 + Math.random() * 14.0, 7.5 + Math.random() * 4.5, -3.2 - Math.random() * 12.0);
        }
      }
      uLanterns[i].set(wl.holder.position.x, wl.holder.position.y, wl.holder.position.z, wl.rippleStrength);
    }

    for (const hl of hangingLanterns) {
      hl.group.rotation.z = Math.sin(elapsed * 0.9 + hl.phase) * 0.042;
    }

    // Ligne de vie ambre-feu de L'Ancien + 6 Pierres brutes + Branche de fumee noire !
    if (sanctuaryCore.visible) {
      const removedOrb = stoneOrbs.find((s) => s.id === removedStoneId) || null;
      ancientTimeline.update(elapsed, dt, removedOrb ? removedOrb.u : null);
      for (const s of stoneOrbs) {
        const isRem = removedStoneId === s.id;
        const basePt = ancientTimeline.curve.getPoint(s.u);
        const gentleX = Math.sin(elapsed * 1.8 + s.index * 1.1) * 0.055;
        const gentleZ = Math.cos(elapsed * 1.8 + s.index * 1.1) * 0.055;
        const targetPos = isRem
          ? new THREE.Vector3(basePt.x + 0.36, basePt.y, basePt.z + 0.24)
          : new THREE.Vector3(basePt.x + gentleX, basePt.y, basePt.z + gentleZ);
        s.holder.position.lerp(targetPos, Math.min(1, dt * 5.2));
        // Chaque diamant tourne verticalement autour de son axe Y (pointe en bas, table en haut) !
        s.crystal.rotation.set(0, elapsed * 1.35 + s.index, 0);
        s.crystal.scale.setScalar(isRem ? 1.45 : 1.0);
      }
    }

    burstPower *= Math.pow(0.20, dt);
    burstLight.intensity *= Math.pow(0.18, dt);
    for (const c of clouds) {
      c.sp.position.x += c.vx * dt;
      if (c.sp.position.x > 30) c.sp.position.x = -18;
      c.mat.color.copy(cloudMatBase).lerp(burstColor, burstPower * 0.72);
    }

    snowPoints.visible = snowEnabled;
    if (snowEnabled) {
      const sArr = snowGeo.attributes.position.array;
      for (let i = 0; i < snowCount; i += 1) {
        sArr[i * 3 + 1] -= snowVel[i] * dt;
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
